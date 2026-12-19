/**
 * The Gran Telescopio (Cumbre Estelar): the "Constelación del día" (docs/GAME_DESIGN.md "Gran Telescopio").
 *
 *  - One constellation a day per player: the first one not yet discovered, in catalog order.
 *  - Joining its stars DISCOVERS it: Álbum `album.finds[item] += 1` (never the Mochila), pearls + XP,
 *    a box on the 4th / 8th / 12th, the Cuentaestrellas sticker with the 12th. Never stars.
 *  - Once every constellation is discovered, each day brings one back as a "repaso" (seeded by day and
 *    player, never yesterday's): it pays a few pearls and nothing else.
 *
 * No save field of its own: "done today" is the per-day marker `world.collected[TELESCOPE_KEY]`
 * (the same record that remembers collected finds and shaken trees; the save normaliser keeps any key
 * whose value is a day, and a new day frees it like a find). `world.collected[TELESCOPE_NEW_KEY]` is the
 * day of the latest NEW discovery, so the screen knows which one was today's after a reload. Which
 * constellations are discovered is read from the Álbum.
 */
import { CONFIG } from './config';
import { fail, ok, type Ctx, type Result } from './ctx';
import type { Catalogs, ConstellationDef } from '../data/schema';
import type { DayKey, ItemId, Profile, ProfileId, Reward, SaveFile } from './types';
import { getProfile, itemDef } from './common';
import { grantReward } from './economy';
import { createRng, seedFrom } from './util/rng';
import { addDays, diffDays } from './util/time';

/**
 * Per-day marker key in `world.collected` (reserved: no find spawn uses it). The spot of the same
 * name is never stored in `world.collected`; never rename the key: saves hold it.
 */
export const TELESCOPE_KEY = 'cu_telescope';
/** Day of the latest NEW discovery, in `world.collected`. */
export const TELESCOPE_NEW_KEY = 'cu_telescope:new';

/** Any fixed day: the repaso rotation counts days from it. */
const ROTATION_EPOCH: DayKey = '2026-01-01';

export function constellationList(data: Catalogs): ConstellationDef[] {
  return data.constellations ?? [];
}

export function isDiscovered(p: Profile, c: ConstellationDef): boolean {
  return (p.album.finds[c.item] ?? 0) > 0;
}

/** The discovered constellations, in catalog order. */
export function discoveredList(p: Profile, data: Catalogs): ConstellationDef[] {
  return constellationList(data).filter(c => isDiscovered(p, c));
}

export function discoveredCount(p: Profile, data: Catalogs): number {
  return discoveredList(p, data).length;
}

export function telescopeDoneToday(p: Profile, day: DayKey): boolean {
  return p.world.collected[TELESCOPE_KEY] === day;
}

/**
 * The repaso of a day once all are discovered: a fixed shuffle of the list per player, walked one step
 * a day (so two days in a row never repeat and every one comes back), skipping the one discovered
 * yesterday when the last discovery was yesterday.
 */
export function repasoFor(p: Profile, data: Catalogs, day: DayKey): ConstellationDef | null {
  const list = constellationList(data);
  if (!list.length) return null;
  const rng = createRng(seedFrom('telescope', p.id));
  const order = list.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [order[i], order[j]] = [order[j], order[i]];
  }
  const n = order.length;
  const step = ((diffDays(ROTATION_EPOCH, day) % n) + n) % n;
  let pick = list[order[step]];
  if (n > 1 && p.world.collected[TELESCOPE_NEW_KEY] === addDays(day, -1)) {
    const yesterdays = lastDiscovered(p, data);
    if (yesterdays && pick.id === yesterdays.id) pick = list[order[(step + 1) % n]];
  }
  return pick;
}

/** The discovered constellation latest in catalog order (discovery goes in order). */
function lastDiscovered(p: Profile, data: Catalogs): ConstellationDef | null {
  const found = discoveredList(p, data);
  return found.length ? found[found.length - 1] : null;
}

export interface TelescopeToday {
  constellation: ConstellationDef;
  /** Index in the catalog list (0-based). */
  index: number;
  /** A new discovery (false = a repaso). */
  isNew: boolean;
  /** Already joined today. */
  done: boolean;
}

/** What the telescope shows today for this player (null: no constellations in the catalog). */
export function telescopeToday(p: Profile, data: Catalogs, day: DayKey): TelescopeToday | null {
  const list = constellationList(data);
  if (!list.length) return null;
  const done = telescopeDoneToday(p, day);
  const at = (c: ConstellationDef, isNew: boolean): TelescopeToday => ({ constellation: c, index: list.indexOf(c), isNew, done });
  if (done) {
    if (p.world.collected[TELESCOPE_NEW_KEY] === day) {
      const last = lastDiscovered(p, data);
      if (last) return at(last, true);
    }
    const r = repasoFor(p, data, day);
    return r ? at(r, false) : null;
  }
  const next = list.find(c => !isDiscovered(p, c));
  if (next) return at(next, true);
  const r = repasoFor(p, data, day);
  return r ? at(r, false) : null;
}

/** What joining today's constellation pays: `count` = how many are discovered once this one is. */
export function telescopeReward(data: Catalogs, isNew: boolean, count: number): Reward {
  const t = CONFIG.telescope;
  if (!isNew) return { pearls: t.repeatPearls };
  const r: Reward = { pearls: t.discoverPearls, xp: t.discoverXp };
  const boxes = t.milestoneBoxes[count];
  if (boxes?.length) r.boxes = boxes.slice();
  const total = constellationList(data).length;
  const sticker = data.stickers[t.allSticker];
  if (total > 0 && count === total && sticker) r.items = [{ item: sticker, qty: 1 }];
  return r;
}

export interface TelescopeResult {
  id: string;
  item: ItemId;
  isNew: boolean;
  /** Constellations discovered after this one. */
  discovered: number;
  total: number;
  /** What was paid (exactly what `grantReward` applied). */
  reward: Reward;
}

/**
 * The child joined every star of today's constellation `id`. Pays once a day; `already_done` after
 * that, `invalid` when `id` is not today's constellation.
 */
export function observeConstellation(save: SaveFile, ctx: Ctx, profileId: ProfileId, id: string): Result<TelescopeResult> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  if (typeof id !== 'string' || !id) return fail('invalid');
  if (telescopeDoneToday(p, ctx.day)) return fail('already_done');
  const today = telescopeToday(p, ctx.data, ctx.day);
  if (!today) return fail('empty');
  const c = today.constellation;
  if (c.id !== id) return fail('invalid');
  // every check before the first write: a failed action must leave the save as it was
  if (today.isNew && !itemDef(ctx, c.item)) return fail('not_found');
  const total = constellationList(ctx.data).length;
  p.world.collected[TELESCOPE_KEY] = ctx.day;
  if (!today.isNew) {
    const reward = telescopeReward(ctx.data, false, total);
    const r = grantReward(save, ctx, p.id, reward, 'other', 'Gran Telescopio');
    return ok({ id: c.id, item: c.item, isNew: false, discovered: discoveredCount(p, ctx.data), total, reward: r.ok ? r.value : reward });
  }
  p.album.finds[c.item] = (p.album.finds[c.item] ?? 0) + 1;
  p.world.collected[TELESCOPE_NEW_KEY] = ctx.day;
  const count = discoveredCount(p, ctx.data);
  const reward = telescopeReward(ctx.data, true, count);
  const r = grantReward(save, ctx, p.id, reward, 'other', 'Gran Telescopio', { boxSource: 'telescope' });
  return ok({ id: c.id, item: c.item, isNew: true, discovered: count, total, reward: r.ok ? r.value : reward });
}
