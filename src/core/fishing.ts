/**
 * Pesca (docs/GAME_DESIGN.md "Pesca"): fishing at the islands' fishing spots.
 *
 *  - Every fishing spot holds a small school a day: `CONFIG.fishing.perSpot` catches drawn from the
 *    spot's pool by a seed of (day, spot), so they are the same for every player, like finds.
 *  - The mini-game itself lives in the UI and can never lose a fish for good: a missed bite only means
 *    casting again. Core is told when a catch is out of the water (`catchFish`).
 *  - A catch is a find: it goes to the Mochila and the Álbum (first-time XP as any find), pays a little
 *    XP, counts for "collect" Aventuras with its tag, and can be sold or given like any other find.
 *
 * No save field of its own: "caught today" is the per-day marker `world.collected['fish:<spot>:<slot>']`
 * (the record that remembers collected finds and shaken trees; a new day frees it).
 */
import { CONFIG } from './config';
import { fail, ok, type Ctx, type Result } from './ctx';
import type { Catalogs, FishingSpotDef } from '../data/schema';
import type { DayKey, ItemId, Profile, ProfileId, Reward, SaveFile } from './types';
import { getProfile, itemDef } from './common';
import { grantReward } from './economy';
import { islandEvent } from './quests';
import { recordFind } from './world';
import { createRng, seedFrom } from './util/rng';

/** Per-day marker key in `world.collected`. Never change its shape: saves hold it. */
export const fishKey = (spot: string, slot: number): string => `fish:${spot}:${slot}`;

export function fishingSpot(data: Catalogs, spot: string): FishingSpotDef | null {
  return (data.fishing ?? []).find(f => f.spot === spot) ?? null;
}

/**
 * The catches of a spot on a day, slot by slot: drawn from the pool without repeats (while the pool
 * allows), the same for every player. At most one of them is not a fish (the old boot, a treasure):
 * a "pesca N peces" Aventura can always count on the rest.
 */
export function schoolOf(data: Catalogs, day: DayKey, spot: string): ItemId[] {
  const def = fishingSpot(data, spot);
  if (!def) return [];
  const pool = def.pool.filter(e => e.weight > 0 && !!data.items[e.item]);
  if (!pool.length) return [];
  const isFish = (item: ItemId): boolean => data.items[item]?.find?.tag === 'pez';
  const rng = createRng(seedFrom('fishing', day, spot));
  let left = pool.slice();
  const out: ItemId[] = [];
  for (let i = 0; i < CONFIG.fishing.perSpot; i++) {
    const from = left.length ? left : pool;
    const pick = rng.weighted(from, e => e.weight);
    out.push(pick.item);
    const at = left.indexOf(pick);
    if (at >= 0) left.splice(at, 1);
    // after something that is not a fish, only fish (while the pool has any left)
    if (!isFish(pick.item) && left.some(e => isFish(e.item))) left = left.filter(e => isFish(e.item));
  }
  return out;
}

export interface FishSlot { slot: number; item: ItemId; caught: boolean }

/** Today's school of a spot for a player: what swims there and what is already caught. */
export function fishingToday(p: Profile, data: Catalogs, day: DayKey, spot: string): FishSlot[] {
  return schoolOf(data, day, spot).map((item, slot) => ({ slot, item, caught: p.world.collected[fishKey(spot, slot)] === day }));
}

/** Catches still in the water of a spot today. */
export function fishLeft(p: Profile, data: Catalogs, day: DayKey, spot: string): number {
  return fishingToday(p, data, day, spot).filter(s => !s.caught).length;
}

/** How many different fish (finds with tag 'pez') the player has in the Álbum. */
export function fishSpecies(p: Profile, data: Catalogs): number {
  let n = 0;
  for (const id of Object.keys(p.album.finds)) if ((p.album.finds[id] ?? 0) > 0 && data.items[id]?.find?.tag === 'pez') n++;
  return n;
}

export interface CatchResult {
  spot: string;
  slot: number;
  item: ItemId;
  /** First time this find enters the Álbum. */
  first: boolean;
  english?: string;
  /** Catches still in the water here today. */
  left: number;
  /** Different fish in the Álbum after this catch. */
  species: number;
  /** What was paid on top of the item itself (exactly what `grantReward` applied). */
  reward: Reward;
}

/**
 * The catch in `slot` of `spot` is out of the water. Once a day per slot: `already_done` after that;
 * `invalid` for a slot the spot does not have; `not_found` for an unknown spot.
 */
export function catchFish(save: SaveFile, ctx: Ctx, profileId: ProfileId, spot: string, slot: number): Result<CatchResult> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  if (typeof spot !== 'string' || !fishingSpot(ctx.data, spot)) return fail('not_found');
  const school = schoolOf(ctx.data, ctx.day, spot);
  if (!Number.isInteger(slot) || slot < 0 || slot >= school.length) return fail('invalid');
  const key = fishKey(spot, slot);
  if (p.world.collected[key] === ctx.day) return fail('already_done');
  const item = school[slot];
  const def = itemDef(ctx, item);
  // every check before the first write: a failed action must leave the save as it was
  if (!def) return fail('not_found');
  p.world.collected[key] = ctx.day;
  const isFish = def.find?.tag === 'pez';
  const before = isFish ? fishSpecies(p, ctx.data) : 0;
  grantReward(save, ctx, p.id, { items: [{ item, qty: 1 }] }, 'find', def.name);
  const first = recordFind(save, ctx, p, item);
  const extra: Reward = { xp: CONFIG.fishing.catchXp };
  const species = fishSpecies(p, ctx.data);
  if (isFish && species > before) {
    const boxes = CONFIG.fishing.milestoneBoxes[species];
    if (boxes?.length) extra.boxes = boxes.slice();
  }
  const r = grantReward(save, ctx, p.id, extra, 'find', def.name);
  p.stats.finds = (p.stats.finds ?? 0) + 1;
  islandEvent(save, ctx, p.id, { type: 'collect', tag: def.find?.tag ?? '', item });
  return ok({
    spot, slot, item, first, ...(def.find?.english ? { english: def.find.english } : {}),
    left: fishLeft(p, ctx.data, ctx.day, spot), species, reward: r.ok ? r.value : extra,
  });
}
