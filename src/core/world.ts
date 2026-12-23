/**
 * The island: daily finds (the same for every player), Álbum, fruit trees, the garden, island unlocks
 * and travel, position and flags, the fiesta piñata and the Rosca de Reyes.
 */
import { CONFIG } from './config';
import { fail, ok, okVoid, type Ctx, type Result } from './ctx';
import type { DayKey, IslandId, ItemId, PlantState, Profile, ProfileId, SaveFile, Vec2 } from './types';
import { CLOCK_BEHIND_FLAG, dailyCount, bumpDaily, getProfile, itemDef, removeItem } from './common';
import { GARDEN_STARTER_FLAG, ROOM_STARTER_FLAG } from './save/defaults';
import { GRAPES_FLAGS } from './grapes';
import { grantReward } from './economy';
import { sendSystemLetter } from './mail';
import { islandEvent } from './quests';
import { storyEvent } from './campaignStep';
import { createRng, seedFrom } from './util/rng';
import { inSeason, seasonYear } from './util/time';

// ───────────── finds and Álbum ─────────────

/** Today's content of a find spawn: the same for every profile (seed = day + spawn id). null = empty today. */
export function spawnItem(day: DayKey, spawnId: string, candidates: readonly ItemId[], chance = 1): ItemId | null {
  if (!candidates.length) return null;
  const rng = createRng(seedFrom('find', day, spawnId));
  const present = rng.next() < chance;
  const item = rng.pick(candidates);
  return present ? item : null;
}

export interface SpawnInput { id: string; items: readonly ItemId[]; chance?: number }
export interface SpawnView { id: string; item: ItemId | null; collected: boolean }

/** Which spawns hold something today and which the profile already collected. */
export function spawnsToday(save: SaveFile, ctx: Ctx, profileId: ProfileId, spawns: readonly SpawnInput[]): SpawnView[] {
  const p = getProfile(save, profileId);
  return spawns.map(s => ({
    id: s.id,
    item: spawnItem(ctx.day, s.id, s.items, s.chance ?? 1),
    collected: p?.world.collected[s.id] === ctx.day,
  }));
}

/** Record a find in the Álbum; the first time pays XP. Returns true on the first time. */
export function recordFind(save: SaveFile, ctx: Ctx, p: Profile, item: ItemId, qty = 1): boolean {
  const def = itemDef(ctx, item);
  if (!def || def.kind !== 'find') return false;
  const before = p.album.finds[item] ?? 0;
  p.album.finds[item] = before + qty;
  if (before === 0) {
    grantReward(save, ctx, p.id, { xp: CONFIG.world.firstFindXp }, 'find', def.find?.english ?? def.name);
    return true;
  }
  return false;
}

export interface CollectResult { item: ItemId; first: boolean; english?: string }

export function collectFind(
  save: SaveFile, ctx: Ctx, profileId: ProfileId, spawnId: string, candidateItems: readonly ItemId[], chance = 1,
): Result<CollectResult> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  if (p.world.collected[spawnId] === ctx.day) return fail('already_done');
  const item = spawnItem(ctx.day, spawnId, candidateItems, chance);
  if (!item) return fail('empty');
  const def = itemDef(ctx, item);
  if (!def) return fail('not_found');
  p.world.collected[spawnId] = ctx.day;
  grantReward(save, ctx, p.id, { items: [{ item, qty: 1 }] }, 'find', def.name);
  const first = recordFind(save, ctx, p, item);
  p.stats.finds = (p.stats.finds ?? 0) + 1;
  islandEvent(save, ctx, p.id, { type: 'collect', tag: def.find?.tag ?? '', item });
  return ok({ item, first, ...(def.find?.english ? { english: def.find.english } : {}) });
}

// ───────────── fruit trees ─────────────

export type ShakeResult =
  | { kind: 'fruit'; item: ItemId; qty: number }
  | { kind: 'pearls'; pearls: number }
  | { kind: 'treasure'; item: ItemId }
  /** Nothing but a leaf: it already gave today, and the story wanted it shaken. */
  | { kind: 'leaves' };

const treeKey = (spotId: string) => `tree:${spotId}`;

export function treeShakenToday(save: SaveFile, ctx: Ctx, profileId: ProfileId, spotId: string): boolean {
  return getProfile(save, profileId)?.world.collected[treeKey(spotId)] === ctx.day;
}

/** Shake a fruit tree (once a day per tree): mostly fruit, sometimes pearls or a small treasure. */
export function shakeTree(save: SaveFile, ctx: Ctx, profileId: ProfileId, spotId: string, fruitItem: ItemId): Result<ShakeResult> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  if (!itemDef(ctx, fruitItem)) return fail('not_found');
  const key = treeKey(spotId);
  if (p.world.collected[key] === ctx.day) {
    // the story asks to shake trees: one that already gave today still drops a leaf for it
    return storyEvent(ctx.data, p, 'shake') ? ok({ kind: 'leaves' }) : fail('already_done');
  }
  p.world.collected[key] = ctx.day;
  const t = CONFIG.world.tree;
  const roll = ctx.rng.weighted(['fruit', 'pearls', 'treasure'] as const, k => t[k]);
  let result: ShakeResult;
  if (roll === 'pearls') {
    result = { kind: 'pearls', pearls: t.pearlsAmount };
    grantReward(save, ctx, p.id, { pearls: t.pearlsAmount }, 'find', 'Árbol');
  } else if (roll === 'treasure' && ctx.data.treeTreasures.length) {
    const item = ctx.rng.pick(ctx.data.treeTreasures);
    result = { kind: 'treasure', item };
    grantReward(save, ctx, p.id, { items: [{ item, qty: 1 }] }, 'find', itemDef(ctx, item)?.name);
    recordFind(save, ctx, p, item);
  } else {
    const qty = ctx.rng.int(t.fruitQty[0], t.fruitQty[1]);
    result = { kind: 'fruit', item: fruitItem, qty };
    grantReward(save, ctx, p.id, { items: [{ item: fruitItem, qty }] }, 'find', itemDef(ctx, fruitItem)?.name);
    recordFind(save, ctx, p, fruitItem, qty);
  }
  islandEvent(save, ctx, p.id, { type: 'shake' });
  // fruit and treasure from a tree count for "collect" Aventuras like any other find
  if (result.kind === 'fruit') collectEvent(save, ctx, p.id, result.item, result.qty);
  else if (result.kind === 'treasure') collectEvent(save, ctx, p.id, result.item, 1);
  return ok(result);
}

/** Feed "collect" Aventuras with items that came from somewhere other than a spawn (trees, the garden). */
function collectEvent(save: SaveFile, ctx: Ctx, profileId: ProfileId, item: ItemId, qty: number): void {
  const tag = itemDef(ctx, item)?.find?.tag;
  if (tag) islandEvent(save, ctx, profileId, { type: 'collect', tag, item, qty });
}

// ───────────── garden ─────────────

/** Watered days a seed needs: the seed's own `days`, else flowers 2 / produce 3. */
export function daysToRipe(ctx: Ctx, seed: ItemId): number {
  const def = itemDef(ctx, seed);
  if (def?.seed?.days && def.seed.days > 0) return def.seed.days;
  const grows = def?.seed ? itemDef(ctx, def.seed.grows) : undefined;
  return grows?.find?.tag === 'flor' ? CONFIG.world.flowerDays : CONFIG.world.produceDays;
}

export interface PlotView { plotId: string; plant: PlantState | null; ripe: boolean; wateredToday: boolean; daysToRipe: number }

export function plotView(save: SaveFile, ctx: Ctx, profileId: ProfileId, plotId: string): PlotView {
  const plant = getProfile(save, profileId)?.world.plants[plotId] ?? null;
  const need = plant ? daysToRipe(ctx, plant.seed) : 0;
  return {
    plotId,
    plant: plant ? { ...plant } : null,
    ripe: !!plant && plant.stage >= need,
    wateredToday: !!plant && plant.wateredDay === ctx.day,
    daysToRipe: need,
  };
}

export function plantSeed(save: SaveFile, ctx: Ctx, profileId: ProfileId, plotId: string, seed: ItemId): Result {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const def = itemDef(ctx, seed);
  if (!def || def.kind !== 'seed' || !def.seed) return fail('invalid');
  if (p.world.plants[plotId]) return fail('already_done');
  if (Object.keys(p.world.plants).length >= CONFIG.world.plots) return fail('limit_reached');
  if (!removeItem(p, seed, 1)) return fail('not_owned');
  p.world.plants[plotId] = { seed, plantedDay: ctx.day, wateredDay: null, stage: 0 };
  return okVoid;
}

/** Water a plot once a day: each watered day advances one stage. Plants never die. */
export function waterPlot(save: SaveFile, ctx: Ctx, profileId: ProfileId, plotId: string): Result<{ stage: number; ripe: boolean }> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const plant = p.world.plants[plotId];
  if (!plant) return fail('empty');
  const need = daysToRipe(ctx, plant.seed);
  if (plant.wateredDay === ctx.day || plant.stage >= need) return fail('already_done');
  plant.wateredDay = ctx.day;
  plant.stage += 1;
  grantReward(save, ctx, p.id, { xp: CONFIG.world.waterXp }, 'other', 'Riego');
  islandEvent(save, ctx, p.id, { type: 'water' });
  return ok({ stage: plant.stage, ripe: plant.stage >= need });
}

export function harvestPlot(save: SaveFile, ctx: Ctx, profileId: ProfileId, plotId: string): Result<{ item: ItemId; qty: number }> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const plant = p.world.plants[plotId];
  if (!plant) return fail('empty');
  const seedDef = itemDef(ctx, plant.seed);
  if (!seedDef?.seed) return fail('invalid');
  if (plant.stage < daysToRipe(ctx, plant.seed)) return fail('not_allowed');
  const item = seedDef.seed.grows;
  const qty = ctx.rng.int(CONFIG.world.harvestQty[0], CONFIG.world.harvestQty[1]);
  delete p.world.plants[plotId];
  grantReward(save, ctx, p.id, { items: [{ item, qty }] }, 'find', itemDef(ctx, item)?.name);
  recordFind(save, ctx, p, item, qty);
  collectEvent(save, ctx, p.id, item, qty);
  return ok({ item, qty });
}

// ───────────── islands and travel ─────────────

export type IslandState = 'open' | 'locked' | 'soon' | 'out_of_season';

export interface IslandView { id: IslandId; name: string; state: IslandState; stars: number; unlocked: boolean }

export function islandViews(save: SaveFile, ctx: Ctx, profileId: ProfileId): IslandView[] {
  const p = getProfile(save, profileId);
  return ctx.data.islands.map(m => {
    const unlocked = !!p?.islands.unlocked.includes(m.id);
    const state: IslandState = m.soon ? 'soon'
      : !unlocked ? 'locked'
      : m.season && !inSeason(ctx.day, m.season) ? 'out_of_season'
      : 'open';
    return { id: m.id, name: m.name, state, stars: m.stars, unlocked };
  });
}

/** Unlock every island the profile's lifetime stars reach (never `soon` ones). Returns the new ids. */
export function checkIslandUnlocks(save: SaveFile, ctx: Ctx, profileId: ProfileId): IslandId[] {
  const p = getProfile(save, profileId);
  if (!p) return [];
  const added: IslandId[] = [];
  for (const m of ctx.data.islands) {
    if (m.soon || p.islands.unlocked.includes(m.id) || p.wallet.stars < m.stars) continue;
    p.islands.unlocked.push(m.id);
    added.push(m.id);
    ctx.emit({ type: 'island_unlocked', profile: p.id, island: m.id });
    if (m.stars > 0) {
      sendSystemLetter(save, ctx, p.id, `¡${m.name} te espera!`,
        `Tus estrellas abrieron ${m.name}. Habla con el Capitán Brisa en el globo para volar.`, undefined, 'Capitán Brisa');
    }
  }
  return added;
}

export function travel(save: SaveFile, ctx: Ctx, profileId: ProfileId, island: IslandId): Result {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const meta = ctx.data.islands.find(m => m.id === island);
  if (!meta) return fail('not_found');
  if (meta.soon) return fail('locked');
  if (!p.islands.unlocked.includes(island)) return fail('locked');
  if (meta.season && !inSeason(ctx.day, meta.season)) return fail('out_of_season');
  p.world.island = island;
  p.world.pos = { x: 0, z: 0 };
  if (!p.islands.visited.includes(island)) p.islands.visited.push(island);
  return okVoid;
}

export function setPosition(save: SaveFile, _ctx: Ctx, profileId: ProfileId, pos: Vec2): Result {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  if (!Number.isFinite(pos?.x) || !Number.isFinite(pos?.z)) return fail('invalid');
  p.world.pos = { x: Math.round(pos.x * 100) / 100, z: Math.round(pos.z * 100) / 100 };
  return okVoid;
}

/** Flags the game logic keeps itself (daily counters use "<key>@day"/"<key>@n"); the app cannot set them. */
const RESERVED_FLAGS = new Set(['pinataSeason', 'pinataHits', 'roscaDone', CLOCK_BEHIND_FLAG, ROOM_STARTER_FLAG, GARDEN_STARTER_FLAG]);
const reserved = (key: string): boolean => RESERVED_FLAGS.has(key) || (GRAPES_FLAGS as readonly string[]).includes(key);

export function setFlag(save: SaveFile, _ctx: Ctx, profileId: ProfileId, key: string, value: number | string | boolean | null): Result {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  if (typeof key !== 'string' || !key || key.includes('@') || reserved(key)) return fail('not_allowed');
  if (value === null) delete p.world.flags[key];
  else p.world.flags[key] = value;
  return okVoid;
}

export function setBeat(save: SaveFile, _ctx: Ctx, profileId: ProfileId, beat: string): Result {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  p.story.beats[beat] = true;
  if (beat === 'intro') p.story.introDone = true;
  return okVoid;
}

// ───────────── fiesta: piñata and rosca ─────────────

export const PINATA_KEY = 'pinata';

export function fiestaActive(ctx: Ctx): boolean {
  return inSeason(ctx.day, CONFIG.fiesta.season);
}

export function canHitPinata(save: SaveFile, ctx: Ctx, profileId: ProfileId): boolean {
  const p = getProfile(save, profileId);
  return !!p && fiestaActive(ctx) && dailyCount(p, PINATA_KEY, ctx.day) === 0;
}

export interface PinataResult { pearls: number; items: ItemId[]; hit: number }

/** Once a day in fiesta season: pearls + a candy; on fixed hit counts a fiesta collection piece. */
export function hitPinata(save: SaveFile, ctx: Ctx, profileId: ProfileId): Result<PinataResult> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  if (!fiestaActive(ctx)) return fail('out_of_season');
  if (dailyCount(p, PINATA_KEY, ctx.day) > 0) return fail('already_done');
  bumpDaily(p, PINATA_KEY, ctx.day);
  const season = String(seasonYear(ctx.day, CONFIG.fiesta.season));
  if (p.world.flags.pinataSeason !== season) { p.world.flags.pinataSeason = season; p.world.flags.pinataHits = 0; }
  const hit = (Number(p.world.flags.pinataHits) || 0) + 1;
  p.world.flags.pinataHits = hit;
  const items: ItemId[] = [ctx.data.candy];
  const idx = CONFIG.fiesta.pieceHitDays.indexOf(hit);
  const piece = idx >= 0 ? ctx.data.fiestaPieces[idx] : undefined;
  if (piece && (p.inventory[piece] ?? 0) <= 0) items.push(piece);
  const grants = items.map(item => ({ item, qty: item === ctx.data.candy ? CONFIG.fiesta.pinataCandy : 1 }));
  grantReward(save, ctx, p.id, { pearls: CONFIG.fiesta.pinataPearls, items: grants }, 'other', 'Piñata');
  return ok({ pearls: CONFIG.fiesta.pinataPearls, items, hit });
}

export function roscaAvailable(save: SaveFile, ctx: Ctx, profileId: ProfileId): boolean {
  const p = getProfile(save, profileId);
  return !!p && inSeason(ctx.day, CONFIG.fiesta.rosca) && (p.inventory[ctx.data.reyesCrown] ?? 0) <= 0 && !p.world.flags.roscaDone;
}

/** Jan 5–6: the Rosca de Reyes gives the Reyes crown, once. */
export function cutRosca(save: SaveFile, ctx: Ctx, profileId: ProfileId): Result<ItemId> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  if (!inSeason(ctx.day, CONFIG.fiesta.rosca)) return fail('out_of_season');
  if (p.world.flags.roscaDone || (p.inventory[ctx.data.reyesCrown] ?? 0) > 0) return fail('already_done');
  p.world.flags.roscaDone = true;
  grantReward(save, ctx, p.id, { items: [{ item: ctx.data.reyesCrown, qty: 1 }] }, 'other', 'Rosca de Reyes');
  return ok(ctx.data.reyesCrown);
}
