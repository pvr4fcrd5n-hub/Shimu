/** Small shared helpers for the logic modules (profile lookup, inventory, summaries, counters). */
import { CONFIG } from './config';
import type { Ctx } from './ctx';
import type { DayKey, DaySummary, ItemDef, ItemId, Profile, ProfileId, Quest, SaveFile } from './types';
import { placedCount } from './room';
import { inSeason } from './util/time';

/** `world.flags` key: when the device clock was first seen far behind the profile's built day (see quests.storedDayTrusted). */
export const CLOCK_BEHIND_FLAG = 'clockBehindSince';

/** `Profile.stats` key marking an outfit piece the profile has worn at least once ("estrena algo nuevo"). */
export const wornKey = (item: ItemId): string => `worn:${item}`;

/** Deep plain copy (works on immer drafts too). Use for anything put into events or reused elsewhere in the tree. */
export function clone<T>(v: T): T {
  return v === undefined ? v : JSON.parse(JSON.stringify(v)) as T;
}

export function getProfile(save: SaveFile, pid: ProfileId): Profile | undefined {
  return Object.prototype.hasOwnProperty.call(save.profiles, pid) ? save.profiles[pid] : undefined;
}

export function emptySummary(): DaySummary {
  return { lifeDone: 0, lifeTotal: 0, studyDone: 0, studyTotal: 0, islandDone: 0, stars: 0, pearls: 0, minutes: 0, complete: false };
}

/** The (live) summary of a day, created on demand. */
export function summaryFor(p: Profile, day: DayKey): DaySummary {
  let s = p.history[day];
  if (!s) { s = emptySummary(); p.history[day] = s; }
  return s;
}

export const BOOST_ID = ':refuerzo:';
/**
 * Is this a "Refuerzo" of its day (a lesson more of one subject, on top of the plan)? Its id says so: nothing new
 * is saved, and to an older version it is a lesson like the others. It pays like them; Día completo never needs it.
 */
export const isBoostQuest = (q: Pick<Quest, 'id' | 'kind'>): boolean => q.kind === 'study' && q.id.includes(BOOST_ID);

/**
 * `Profile.stats` key: the number the next "Refuerzo" of a day may use, so an id is never used twice in the day even after
 * its lesson was removed: the day (days since 2000) × 1000 + the number.
 */
export const BOOST_NEXT_STAT = 'study:refuerzo:next';

/** Recompute today's quest counts in the history summary from the day's quest list. */
export function syncDaySummary(p: Profile): void {
  if (!p.day.day) return;
  const s = summaryFor(p, p.day.day);
  const own = p.day.quests.filter(q => q.day === p.day.day);
  s.lifeTotal = own.filter(q => q.kind === 'life').length;
  s.lifeDone = own.filter(q => q.kind === 'life' && q.status === 'done').length;
  // the "Refuerzo" counts once it is done: left open, it never makes the day less whole
  s.studyTotal = own.filter(q => q.kind === 'study' && (q.status === 'done' || !isBoostQuest(q))).length;
  s.studyDone = own.filter(q => q.kind === 'study' && q.status === 'done').length;
  s.islandDone = own.filter(q => q.kind === 'island' && q.status === 'done').length;
  s.complete = p.day.completeClaimed;
}

export function itemDef(ctx: Ctx, id: ItemId): ItemDef | undefined {
  return Object.prototype.hasOwnProperty.call(ctx.data.items, id) ? ctx.data.items[id] : undefined;
}

/** Seasonal items are only obtainable in their window. */
export function itemInSeason(def: ItemDef, day: DayKey): boolean {
  return !def.season || inSeason(day, def.season);
}

/** How far a house has grown: the index in CONFIG.room.sizes of its room size (an unknown size counts as the largest one below it). */
export function sizeStage(size: number): number {
  const sizes = CONFIG.room.sizes;
  let idx = 0;
  for (let i = 0; i < sizes.length; i++) if (sizes[i]! <= size) idx = i;
  return idx;
}

/** Cells per side of the garden that goes with a house whose room has this size (it grows for free with the house). */
export function gardenSizeFor(houseSize: number): number {
  const g = CONFIG.garden.sizes;
  return g[Math.min(sizeStage(houseSize), g.length - 1)]!;
}

/** Copies owned (0 for an unknown id, also one like 'constructor' that names an Object prototype member). */
export function owned(p: Profile, id: ItemId): number {
  const n = Object.prototype.hasOwnProperty.call(p.inventory, id) ? p.inventory[id] : 0;
  return typeof n === 'number' && Number.isFinite(n) ? n : 0;
}

/** Does this piece count for a collection? Clothes and furniture while owned; a find once it is in the Álbum (it may be sold or given away). */
export function collectedPiece(ctx: Pick<Ctx, 'data'>, p: Profile, id: ItemId): boolean {
  return owned(p, id) > 0 || (ctx.data.items[id]?.kind === 'find' && (p.album.finds[id] ?? 0) > 0);
}

/** Copies of `id` the player owns that stand in neither place (the house or "Mi jardín"). */
export function freeCopies(p: Profile, id: ItemId): number {
  const w = p.world;
  return Math.max(0, owned(p, id) - placedCount(w.room, id) - (w.garden ? placedCount(w.garden, id) : 0));
}

/** The highest shop tier (CONFIG.levels.shopTiers) a level has reached: 1 for a new player. */
export function shopTierOf(level: number): number {
  let tier = 1;
  for (const t of CONFIG.levels.shopTiers) if (t <= level && t > tier) tier = t;
  return tier;
}

/**
 * A level-filtered shop's shelf for a player: `size` pieces of the day's `rotation` that the
 * player's level allows. "Lo nuevo primero": the first `newFirst` places go to pieces of the
 * player's newest shop tier (above tier 1) that the player does not own yet, in the day's order;
 * the rest follows the rotation as always. So a tier that just opened is on the shelf the same day,
 * and stays there (changing daily) until its pieces are owned.
 */
export function shelfFor(rotation: ItemDef[], p: Profile, size: number, newFirst: number): ItemDef[] {
  const allowed = rotation.filter(d => (d.minLevel ?? 1) <= p.level);
  const tier = shopTierOf(p.level);
  const fresh = tier > 1 && newFirst > 0
    ? allowed.filter(d => (d.minLevel ?? 1) === tier && owned(p, d.id) <= 0).slice(0, Math.min(newFirst, size))
    : [];
  const rest = allowed.filter(d => !fresh.includes(d)).slice(0, Math.max(0, size - fresh.length));
  return [...fresh, ...rest];
}

/**
 * Add items to the inventory. Marks newly owned items "fresh", records stickers in the album,
 * emits `item_new`. Returns true when the profile did not own the item before.
 */
export function addItem(ctx: Ctx, p: Profile, id: ItemId, qty = 1): boolean {
  const n = Math.max(0, Math.floor(qty));
  if (n <= 0) return false;
  const had = owned(p, id);
  p.inventory[id] = had + n;
  const def = itemDef(ctx, id);
  if (def?.kind === 'sticker' && !p.album.stickers.includes(id)) p.album.stickers.push(id);
  if (had === 0) {
    if (!p.fresh.includes(id)) p.fresh.push(id);
    ctx.emit({ type: 'item_new', profile: p.id, item: id });
    return true;
  }
  return false;
}

export function removeItem(p: Profile, id: ItemId, qty = 1): boolean {
  const have = owned(p, id);
  if (qty <= 0 || have < qty) return false;
  if (have === qty) {
    delete p.inventory[id];
    p.fresh = p.fresh.filter(f => f !== id);
  } else p.inventory[id] = have - qty;
  return true;
}

export function spendPearls(p: Profile, amount: number): boolean {
  const n = Math.floor(amount);
  if (!(n >= 0) || p.wallet.pearls < n) return false;
  p.wallet.pearls -= n;
  return true;
}

/** Per-day counters kept in `world.flags` (`<key>@day` + `<key>@n`). */
export function dailyCount(p: Profile, key: string, day: DayKey): number {
  return p.world.flags[`${key}@day`] === day ? Number(p.world.flags[`${key}@n`]) || 0 : 0;
}

export function bumpDaily(p: Profile, key: string, day: DayKey, by = 1): number {
  const n = dailyCount(p, key, day) + by;
  p.world.flags[`${key}@day`] = day;
  p.world.flags[`${key}@n`] = n;
  return n;
}

export function bumpStat(p: Profile, key: string, by = 1): number {
  const n = (p.stats[key] ?? 0) + by;
  p.stats[key] = n;
  return n;
}

export const clampInt = (v: unknown, min: number, max: number, fallback: number): number => {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : fallback;
  return Math.min(max, Math.max(min, n));
};

/**
 * Control characters and invisible formatting marks: direction overrides (a name written backwards
 * between U+202E and U+202C shows as another child's name), zero-width spaces and marks, the byte
 * order mark. The zero-width joiner (U+200D) stays: emoji such as 👩‍👧 are built with it.
 */
const INVISIBLE = /[\u0000-\u0008\u000E-\u001F\u007F-\u009F\u00AD\u061C\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/g;

/** Trim, drop invisible characters, collapse spaces, cut to max length. */
export function cleanText(v: unknown, max: number): string {
  if (typeof v !== 'string') return '';
  return v.replace(INVISIBLE, '').replace(/\s+/g, ' ').trim().slice(0, max);
}
