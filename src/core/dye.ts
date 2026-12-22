/**
 * Taller de color: painting the clothes a player owns (docs/GAME_DESIGN.md "Taller de color").
 *
 * Nothing new in the save's shape: `profile.stats['dye:<itemId>']` is one whole number with a colour
 * per part, two digits each, the first part in the last two (0 = the original colour; missing = never
 * painted). The colours are the catalog's `dyes`; a colour never changes its number. A number no
 * version could have written gives the original colours, never an error, and a colour this version
 * does not know yet shows as the original one.
 *
 * How the paint reaches a picture: whatever draws clothes takes an outfit of item ids. `dressed`
 * (and `drawnOutfit`, `drawId`) turn a painted piece's id into a DRAWING id, `o_cap_mint~1204`, that
 * only `itemDef` / `itemModel` / `itemColors` of src/data understand. Drawing ids never go into the
 * save and no rule accepts them.
 */
import { CONFIG } from './config';
import { fail, ok, type Ctx, type Result } from './ctx';
import type { EquippedOutfit, Hex, ItemDef, ItemId, OutfitSlot, Profile, ProfileId, SaveFile } from './types';
import type { DyeDef } from '../data/schema';
import { bumpStat, getProfile, itemDef, owned, spendPearls } from './common';

/** Between the item id and its paint in a drawing id. No item id has it. */
const MARK = '~';

export const dyeKey = (item: ItemId): string => `dye:${item}`;

/** One number for a colour per part (0 = original). */
export function packDye(parts: readonly number[]): number {
  let n = 0;
  for (let i = Math.min(parts.length, CONFIG.dye.maxParts) - 1; i >= 0; i--) {
    const c = parts[i]!;
    n = n * CONFIG.dye.base + (Number.isInteger(c) && c > 0 && c < CONFIG.dye.base ? c : 0);
  }
  return n;
}

/** The colour of each of `count` parts. Always `count` whole numbers from 0 to 99, whatever `packed` holds. */
export function unpackDye(packed: unknown, count: number): number[] {
  let n = typeof packed === 'number' && Number.isSafeInteger(packed) && packed > 0 ? packed : 0;
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    out.push(i < CONFIG.dye.maxParts ? n % CONFIG.dye.base : 0);
    n = Math.floor(n / CONFIG.dye.base);
  }
  return out;
}

const sameHex = (a: Hex | undefined, b: Hex | undefined): boolean => !!a && !!b && a.toLowerCase() === b.toLowerCase();

/** What each part looks like: its own colour, or the dye put on it. */
export function dyedColors(base: readonly Hex[], packed: unknown, dyes: readonly DyeDef[] | undefined): Hex[] {
  const parts = unpackDye(packed, base.length);
  return base.map((c, i) => (parts[i] ? dyes?.find(d => d.n === parts[i])?.hex ?? c : c));
}

/** The paint a player put on a piece, as saved (0 = none). */
export function dyeOf(p: Pick<Profile, 'stats'>, item: ItemId): number {
  const key = dyeKey(item);
  const n = Object.prototype.hasOwnProperty.call(p.stats, key) ? p.stats[key] : 0;
  return typeof n === 'number' && Number.isSafeInteger(n) && n > 0 ? n : 0;
}

// ───────────── drawing ids ─────────────

/** The id to draw a piece with this paint (the plain id when it has none). */
export const paintedId = (item: ItemId, packed: number): ItemId => (packed > 0 ? `${item}${MARK}${packed}` : item);

/** A drawing id back into the item and its paint. */
export function splitId(id: ItemId): { item: ItemId; packed: number } {
  const at = id.indexOf(MARK);
  return at < 0 ? { item: id, packed: 0 } : { item: id.slice(0, at), packed: Number(id.slice(at + 1)) || 0 };
}

/** The id to draw one of a player's pieces. */
export const drawId = (p: Pick<Profile, 'stats'>, item: ItemId): ItemId => paintedId(item, dyeOf(p, item));

/** Any outfit (a saved look, what the pet wears, a piece tried on) as this player's pieces look. Same object when nothing is painted. */
export function drawnOutfit(p: Pick<Profile, 'stats'>, outfit: EquippedOutfit): EquippedOutfit {
  let out: EquippedOutfit | null = null;
  for (const [slot, item] of Object.entries(outfit) as [OutfitSlot, ItemId | undefined][]) {
    if (!item) continue;
    const id = drawId(p, item);
    if (id !== item) (out ??= { ...outfit })[slot] = id;
  }
  return out ?? outfit;
}

/** What a player wears, ready to draw: THE outfit to give the world and every picture of them. */
export function dressed(save: SaveFile, pid: ProfileId): EquippedOutfit {
  const p = getProfile(save, pid);
  return p ? drawnOutfit(p, p.outfit) : {};
}

// ───────────── painting ─────────────

/** How many parts of a piece can be painted (0 = not a piece of clothing, or its colours are fixed). */
export const dyeParts = (def: ItemDef | undefined): number =>
  (def?.kind === 'outfit' ? Math.min(def.outfit?.colors?.length ?? 0, CONFIG.dye.maxParts) : 0);

/**
 * The colours asked for, as they would be saved (a dye that is the part's own colour is no paint at all),
 * or null when one does not exist. A part that keeps what it has (`from`) is always fine, also when this
 * version does not know that colour yet: the other parts can still be painted.
 */
export function cleanDye(def: ItemDef, parts: readonly number[], dyes: readonly DyeDef[] | undefined, from: readonly number[] = []): number[] | null {
  const n = dyeParts(def);
  if (!Array.isArray(parts) || parts.length !== n) return null;
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const c = parts[i]!;
    const dye = dyes?.find(d => d.n === c);
    if (c !== 0 && !dye && c !== from[i]) return null;
    out.push(dye && sameHex(dye.hex, def.outfit!.colors![i]) ? 0 : c);
  }
  return out;
}

/** Pearls to go from one paint to another: each part that gets a new colour; back to the original is free. */
export function dyeCost(from: readonly number[], to: readonly number[]): number {
  return to.reduce((sum, c, i) => sum + (c !== 0 && c !== (from[i] ?? 0) ? CONFIG.dye.perPart : 0), 0);
}

/** Paint an owned piece: `parts` = a colour number per part (0 = original). All zeros: back to the original, free. */
export function dyeItem(save: SaveFile, ctx: Ctx, profileId: ProfileId, item: ItemId, parts: readonly number[]): Result<{ spent: number; parts: number[] }> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const def = itemDef(ctx, item);
  if (!def || !dyeParts(def)) return fail('invalid');
  if (owned(p, item) <= 0) return fail('not_owned');
  const was = dyeOf(p, item);
  const to = cleanDye(def, parts, ctx.data.dyes, unpackDye(was, dyeParts(def)));
  if (!to) return fail('invalid');
  const packed = packDye(to);
  if (packed === was) return fail('already_done');
  const cost = dyeCost(unpackDye(was, to.length), to);
  if (!spendPearls(p, cost)) return fail('not_enough_pearls');
  if (packed) p.stats[dyeKey(item)] = packed; else delete p.stats[dyeKey(item)];
  if (cost) bumpStat(p, 'pearlsSpent', cost);
  return ok({ spent: cost, parts: to });
}
