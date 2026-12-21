/**
 * Mi casita, the rules layer (docs/GAME_DESIGN.md §8b): the active player's room actions (Decorar,
 * Guardar, Papel tapiz y Piso, Ampliar mi casita), the starter furniture for older saves, Tito's daily
 * Muebles and Castor's daily wallpapers/floors, and the services a friend offers when talked to.
 * Geometry and placement validity live in core/room.ts (shared with the 3D room); this module only
 * decides who may do what and keeps the profile consistent.
 *
 * The Mochila rule: `Profile.inventory[item]` counts every copy the player owns, standing or not.
 * Placing a piece never changes the inventory; the copies "free" for the tray are
 * `owned − standing`. So Colecciones, the visit card and boxes see furniture in the room as owned,
 * and storing a piece (Guardar) can never lose it.
 */
import { CONFIG } from './config';
import { fail, ok, type Ctx, type ErrorCode, type Result } from './ctx';
import type { ItemDef, ItemId, NpcId, PlacedFurniture, Profile, ProfileId, RoomState, SaveFile } from './types';
import { bumpStat, clone, getProfile, itemDef, itemInSeason, owned, shelfFor, spendPearls } from './common';
import { sendSystemLetter } from './mail';
import { islandEvent } from './quests';
import {
  canPlace, firstFreeSpot, furnitureOf, movePiece, normalizeRoom, placedCount, placePiece, removePiece,
  type PlaceCheck, type PlaceError, type Placement,
} from './room';
import { furnishStarterRoom, newPieceUid } from './save/defaults';
import type { StockEntry } from './shop';
import { createRng, seedFrom } from './util/rng';

export { ROOM_STARTER_FLAG } from './save/defaults';

// ───────────── reading a room ─────────────

/** Where to put a piece: a cell (floor kinds) or a wall spot (`wall` 0/1, `z` and `rot` 0). */
export interface FurnitureSpot { x: number; z: number; rot: 0 | 1 | 2 | 3; wall?: 0 | 1 }

/**
 * A player's room made safe for display and for the rules: a known size, wallpaper/floor that exist,
 * pieces whose item still exists and still fits (core/room.normalizeRoom). Never mutates the save.
 */
export function roomView(p: Profile, ctx: Pick<Ctx, 'data'>): RoomState {
  return normalizeRoom(p.world.room, ctx.data.items).room;
}

/** Copies of `item` the player owns that are not standing in the room. */
export function freeCopies(p: Profile, item: ItemId): number {
  return Math.max(0, owned(p, item) - placedCount(p.world.room, item));
}

/**
 * Before a room action: if the stored room has something the catalog no longer understands (an
 * unknown size, a deleted item, a piece that no longer fits), store the cleaned room. Pieces left
 * out keep their copies in the inventory (the Mochila), so nothing is lost.
 */
function tidyRoom(p: Profile, ctx: Ctx): RoomState {
  const raw = p.world.room;
  const { room, removed } = normalizeRoom(raw, ctx.data.items);
  if (removed.length || room.size !== raw.size || room.wall !== raw.wall || room.floor !== raw.floor ||
    room.placed.length !== raw.placed.length) {
    p.world.room = room;
  }
  return p.world.room;
}

/** The error code an action returns for a placement that does not fit (see `PLACE_ERROR_TEXT` for the exact reason). */
export function placeErrorCode(e: PlaceError): ErrorCode {
  switch (e) {
    case 'not_furniture': return 'invalid';
    case 'full': return 'limit_reached';
    default: return 'not_allowed';
  }
}

/** Kind Spanish for why a piece does not fit (drag feedback in Decorar). */
export const PLACE_ERROR_TEXT: Readonly<Record<PlaceError, string>> = {
  not_furniture: 'Eso no es un mueble.',
  out_of_room: 'Ahí no cabe. Prueba más adentro.',
  blocked: 'Ahí ya hay algo. Busca un lugar libre.',
  door: 'Deja libre la puerta para poder pasar.',
  window: 'Ahí está la ventana. Prueba en otro lado.',
  full: 'Tu casita ya está llena. Guarda algo primero.',
};

const isRot = (r: unknown): r is 0 | 1 | 2 | 3 => r === 0 || r === 1 || r === 2 || r === 3;

/** A placement from untrusted input, or null when its numbers are unusable. */
function spotOf(item: ItemId, at: unknown, base?: PlacedFurniture): Placement | null {
  if (!at || typeof at !== 'object') return null;
  const a = at as Partial<FurnitureSpot>;
  const rot = a.rot === undefined && base ? base.rot : a.rot;
  // a move that leaves out z keeps the piece's own row (it used to jump to the back wall, z 0)
  const z = a.z === undefined && base ? base.z : a.z ?? 0;
  if (!Number.isInteger(a.x) || !Number.isInteger(z) || !isRot(rot)) return null;
  const wall = a.wall === undefined && base ? base.wall : a.wall;
  return { item, x: a.x!, z, rot, ...(wall === 0 || wall === 1 ? { wall } : {}) };
}

/** Would `item` fit at `at` in this player's room (ignoring the piece `ignoreUid`)? For drag feedback. */
export function checkSpot(p: Profile, ctx: Pick<Ctx, 'data'>, item: ItemId, at: FurnitureSpot, ignoreUid?: string): PlaceCheck {
  const spot = spotOf(item, at);
  if (!spot) return { ok: false, error: 'out_of_room' };
  return canPlace(roomView(p, ctx), ctx.data.items, spot, ignoreUid);
}

// ───────────── Decorar ─────────────

/**
 * Put an owned piece in the room. Needs a copy that is not standing yet (`not_owned` otherwise).
 * Without `at` the piece goes to the free spot nearest the middle of the room (a tap in the tray).
 * Fails `not_allowed` when it does not fit there (or anywhere), `limit_reached` at
 * CONFIG.room.maxPlaced pieces, `invalid` for an item that is not furniture or bad numbers.
 * Clears the item's "nuevo" mark and feeds the "decorate" Aventura.
 */
export function placeFurniture(save: SaveFile, ctx: Ctx, profileId: ProfileId, item: ItemId, at?: FurnitureSpot): Result<PlacedFurniture> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  if (typeof item !== 'string' || !furnitureOf(ctx.data.items, item)) return fail('invalid');
  const room = tidyRoom(p, ctx);
  if (freeCopies(p, item) <= 0) return fail('not_owned');
  if (room.placed.length >= CONFIG.room.maxPlaced) return fail('limit_reached');
  let spot: Placement | null;
  if (at === undefined || at === null) {
    spot = firstFreeSpot(room, ctx.data.items, item);
    if (!spot) return fail('not_allowed');
  } else {
    spot = spotOf(item, at);
    if (!spot) return fail('invalid');
  }
  const uid = newPieceUid(room, ctx);
  const r = placePiece(room, ctx.data.items, spot, uid);
  if (!r.ok) return fail(placeErrorCode(r.error));
  p.fresh = p.fresh.filter(f => f !== item);
  bumpStat(p, 'furniturePlaced');
  islandEvent(save, ctx, p.id, { type: 'decorate', item });
  return ok(clone(room.placed[room.placed.length - 1]!));
}

/**
 * Move or turn a standing piece. `to.z`, `to.rot` and `to.wall` default to the piece's own. Fails
 * `not_found` for an unknown uid, `not_allowed` when it does not fit there (the piece stays put).
 */
export function moveFurniture(save: SaveFile, ctx: Ctx, profileId: ProfileId, pieceUid: string, to: Partial<FurnitureSpot> & { x: number }): Result<PlacedFurniture> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const room = tidyRoom(p, ctx);
  const piece = room.placed.find(o => o.uid === pieceUid);
  if (!piece) return fail('not_found');
  const spot = spotOf(piece.item, to, piece);
  if (!spot) return fail('invalid');
  const r = movePiece(room, ctx.data.items, pieceUid, { x: spot.x, z: spot.z, rot: spot.rot, ...(spot.wall !== undefined ? { wall: spot.wall } : {}) });
  if (!r.ok) return fail(placeErrorCode(r.error));
  return ok(clone(piece));
}

/**
 * The turn button: the next quarter turn that fits where the piece stands (a long piece that cannot
 * turn sideways there turns around instead, which always fits). Wall pieces do not turn
 * (`not_allowed`).
 */
export function turnFurniture(save: SaveFile, ctx: Ctx, profileId: ProfileId, pieceUid: string): Result<PlacedFurniture> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const room = tidyRoom(p, ctx);
  const piece = room.placed.find(o => o.uid === pieceUid);
  if (!piece) return fail('not_found');
  const spec = furnitureOf(ctx.data.items, piece.item);
  if (!spec || spec.kind === 'wallhang') return fail('not_allowed');
  for (let k = 1; k <= 3; k++) {
    const rot = ((piece.rot + k) % 4) as 0 | 1 | 2 | 3;
    if (movePiece(room, ctx.data.items, pieceUid, { x: piece.x, z: piece.z, rot }).ok) return ok(clone(piece));
  }
  return fail('not_allowed');
}

/** Guardar: a standing piece goes back to the Mochila (its copy stays owned). */
export function storeFurniture(save: SaveFile, ctx: Ctx, profileId: ProfileId, pieceUid: string): Result<PlacedFurniture> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const room = tidyRoom(p, ctx);
  const piece = removePiece(room, pieceUid);
  return piece ? ok(piece) : fail('not_found');
}

/** Guardar todo: every standing piece goes back to the Mochila. Returns how many. */
export function storeAllFurniture(save: SaveFile, ctx: Ctx, profileId: ProfileId): Result<{ stored: number }> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const room = tidyRoom(p, ctx);
  const stored = room.placed.length;
  room.placed = [];
  return ok({ stored });
}

/**
 * Papel tapiz y Piso: `wall` / `floor` = an owned item of that kind, or null for the plain default.
 * A key left out keeps its current look. `invalid` for an item of the wrong kind, `not_owned` for one
 * the player does not have.
 */
export function setRoomStyle(save: SaveFile, ctx: Ctx, profileId: ProfileId, patch: { wall?: ItemId | null; floor?: ItemId | null }): Result<{ wall: ItemId | null; floor: ItemId | null }> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  if (!patch || typeof patch !== 'object') return fail('invalid');
  const room = tidyRoom(p, ctx);
  for (const key of ['wall', 'floor'] as const) {
    if (!(key in patch) || patch[key] === undefined) continue;
    const id = patch[key];
    if (id === null) continue;
    if (typeof id !== 'string' || itemDef(ctx, id)?.kind !== key) return fail('invalid');
    if (owned(p, id) <= 0) return fail('not_owned');
  }
  for (const key of ['wall', 'floor'] as const) {
    if (!(key in patch) || patch[key] === undefined) continue;
    const id = patch[key]!;
    room[key] = id;
    if (id) p.fresh = p.fresh.filter(f => f !== id);
  }
  return ok({ wall: room.wall, floor: room.floor });
}

// ───────────── Ampliar mi casita ─────────────

export interface ExpansionInfo {
  /** The size the next upgrade gives (null = the room is as big as it gets). */
  next: number | null;
  pearls: number;
  /** Level needed. */
  level: number;
  levelOk: boolean;
  canAfford: boolean;
}

/**
 * What a house of each size is called, in CONFIG.room.sizes order: it grows from a casita into a
 * mansion. ("Mi casita" stays the name of the place in menus and buttons, whatever its size.)
 */
export const HOUSE_NAMES: readonly string[] = ['Casita', 'Casita amplia', 'Casa', 'Casa grande', 'Mansión'];

/** How far a house has grown: 0 = the first casita … CONFIG.room.sizes.length - 1 = the mansion. */
export function houseStage(size: number): number { return sizeIndex(size); }

/** The name of a house whose room has this size ("Casa grande"). */
export function houseName(size: number): string { return HOUSE_NAMES[Math.min(sizeIndex(size), HOUSE_NAMES.length - 1)]!; }

/** Index in CONFIG.room.sizes of a room's size (an unknown size counts as the largest one below it). */
function sizeIndex(size: number): number {
  const sizes = CONFIG.room.sizes;
  let idx = 0;
  for (let i = 0; i < sizes.length; i++) if (sizes[i]! <= size) idx = i;
  return idx;
}

export function expansionInfo(p: Profile, ctx: Pick<Ctx, 'data'>): ExpansionInfo {
  const size = roomView(p, ctx).size;
  const idx = sizeIndex(size);
  const next = CONFIG.room.sizes[idx + 1];
  const exp = CONFIG.room.expansions[idx];
  if (next === undefined || !exp || next <= size) return { next: null, pearls: 0, level: 0, levelOk: false, canAfford: false };
  return { next, pearls: exp.pearls, level: exp.level, levelOk: p.level >= exp.level, canAfford: p.wallet.pearls >= exp.pearls };
}

/**
 * Ampliar mi casita (at Castor's): the room grows to the next size. Cells are anchored at the back
 * corner, so pieces keep their cells; the window and the door move with the new walls, and a piece
 * that would now cover them (or the doorway) moves to the nearest free spot, or back to the Mochila
 * if there is none. `already_done` at the biggest size, `locked` below the level,
 * `not_enough_pearls`. Emits `room_expanded`.
 */
export function expandRoom(save: SaveFile, ctx: Ctx, profileId: ProfileId): Result<{ size: number; spent: number; moved: number; stored: number }> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const room = tidyRoom(p, ctx);
  const info = expansionInfo(p, ctx);
  if (info.next === null) return fail('already_done');
  if (!info.levelOk) return fail('locked');
  if (!spendPearls(p, info.pearls)) return fail('not_enough_pearls');
  p.stats.pearlsSpent = (p.stats.pearlsSpent ?? 0) + info.pearls;
  const before = room.placed.map(o => ({ ...o }));
  const grown: RoomState = { ...room, size: info.next, placed: before.map(o => ({ ...o })) };
  const { room: kept, removed } = normalizeRoom(grown, ctx.data.items);
  let moved = 0, stored = 0;
  for (const piece of removed) {
    const spot = firstFreeSpot(kept, ctx.data.items, piece.item, { x: piece.x, z: piece.z });
    if (spot && placePiece(kept, ctx.data.items, spot, piece.uid).ok) moved++;
    else stored++;
  }
  // keep the saved order of the pieces that stayed (normalizeRoom keeps it; re-placed ones go last)
  p.world.room = kept;
  bumpStat(p, 'roomExpansions');
  ctx.emit({ type: 'room_expanded', profile: p.id, size: info.next });
  return ok({ size: info.next, spent: info.pearls, moved, stored });
}

// ───────────── the starter furniture for older saves ─────────────

/**
 * A player from an older save (no starter furniture yet) gets the same welcome as a new one, once:
 * the five pieces owned and standing, plus a short letter from Castor. Called by `ensureDay`; a room
 * that already has pieces is left alone. See save/defaults.furnishStarterRoom.
 */
export function ensureStarterRoom(save: SaveFile, ctx: Ctx, profileId: ProfileId): boolean {
  const p = getProfile(save, profileId);
  if (!p || !furnishStarterRoom(p, ctx)) return false;
  sendSystemLetter(save, ctx, p.id, '¡Muebles para tu casita!',
    'Te dejé una cama, un tapete, una mesita, una lámpara y una plantita en tu casita. ' +
    'Entra a verlos y decora a tu gusto. ¡Con cariño, Castor!', undefined, 'Castor');
  return true;
}

// ───────────── Tito's Muebles and Castor's Papel tapiz y Piso ─────────────

const byId = (a: ItemDef, b: ItemDef) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const sold = (d: ItemDef): boolean => d.sources.includes('shop') && typeof d.price === 'number' && d.price > 0 && d.rarity <= 3;

/**
 * The day's furniture order (before the level filter), the same for every player: seasonal pieces
 * in season first (their own rotation), then everything else.
 */
export function furnitureRotation(ctx: Pick<Ctx, 'data' | 'day'>): { seasonal: ItemDef[]; regular: ItemDef[] } {
  const pool = ctx.data.itemList.filter(d => d.kind === 'furniture' && sold(d) && itemInSeason(d, ctx.day)).sort(byId);
  const rng = createRng(seedFrom('muebles', ctx.day));
  return { seasonal: rng.shuffle(pool.filter(d => d.season)), regular: rng.shuffle(pool.filter(d => !d.season)) };
}

/**
 * Tito's Muebles today for a player: CONFIG.room.shopSize pieces of the shared rotation that the
 * player's level allows, unowned pieces of its newest shop tier first (common.shelfFor); while a season is on, every in-season seasonal piece the level allows
 * (at most CONFIG.room.shopSeasonMax) comes first, then the usual rotation. Furniture can be bought again when owned (`owned` shows how many).
 */
export function furnitureShopStock(save: SaveFile, ctx: Ctx, profileId: ProfileId): StockEntry[] {
  const p = getProfile(save, profileId);
  if (!p) return [];
  const lvl = (d: ItemDef) => (d.minLevel ?? 1) <= p.level;
  const rot = furnitureRotation(ctx);
  const seasonal = rot.seasonal.filter(lvl).slice(0, CONFIG.room.shopSeasonMax);
  const regular = shelfFor(rot.regular, p, CONFIG.room.shopSize, CONFIG.room.shopNewFirst);
  return [...seasonal, ...regular].map(d => ({ item: d.id, price: d.price!, owned: owned(p, d.id) }));
}

/** The day's wallpaper/floor order (before the level filter), the same for every player. */
export function styleRotation(ctx: Pick<Ctx, 'data' | 'day'>): ItemDef[] {
  const pool = ctx.data.itemList.filter(d => (d.kind === 'wall' || d.kind === 'floor') && sold(d) && itemInSeason(d, ctx.day)).sort(byId);
  return createRng(seedFrom('estilos', ctx.day)).shuffle(pool);
}

/** Castor's wallpapers and floors today for a player (CONFIG.room.styleShopSize, by level, the newest tier first). Owned once. */
export function styleShopStock(save: SaveFile, ctx: Ctx, profileId: ProfileId): StockEntry[] {
  const p = getProfile(save, profileId);
  if (!p) return [];
  return shelfFor(styleRotation(ctx), p, CONFIG.room.styleShopSize, CONFIG.room.styleShopNewFirst)
    .map(d => ({ item: d.id, price: d.price!, owned: owned(p, d.id) }));
}

// ───────────── what a friend offers ─────────────

/**
 * Services a friend offers in the talk screen, in order:
 *   shop       Tiendita (seeds, treats, selling finds)   furniture  Muebles (Tito's furniture of the day)
 *   boutique   Boutique                                   balloon    Volar
 *   mail       Buzón                                      cafe       Premios
 *   quests     Misiones
 *   expand     Ampliar mi casita (the builder, Castor)     styles     Papel tapiz y pisos (the builder)
 */
export type NpcServiceId = 'shop' | 'furniture' | 'boutique' | 'balloon' | 'mail' | 'cafe' | 'quests' | 'expand' | 'styles';

export interface NpcService {
  id: NpcServiceId;
  /** Button text (Spanish). */
  label: string;
  /** false = shown but not usable now (e.g. the room is already as big as it gets). */
  available: boolean;
}

const SERVICE_LABEL: Record<NpcServiceId, string> = {
  shop: 'Tiendita', furniture: 'Muebles', boutique: 'Boutique', balloon: 'Volar', mail: 'Buzón', cafe: 'Premios',
  quests: 'Misiones', expand: 'Ampliar mi casita', styles: 'Papel tapiz y pisos',
};

export function npcServices(save: SaveFile, ctx: Ctx, profileId: ProfileId, npc: NpcId): NpcService[] {
  const def = Object.prototype.hasOwnProperty.call(ctx.data.npcs, npc) ? ctx.data.npcs[npc] : undefined;
  if (!def) return [];
  const p = getProfile(save, profileId);
  const out: NpcService[] = [];
  const add = (id: NpcServiceId, available = true) => out.push({ id, label: SERVICE_LABEL[id], available });
  if (def.service) {
    add(def.service);
    if (def.service === 'shop') add('furniture');
  }
  if (npc === CONFIG.room.builderNpc) {
    add('expand', !!p && expansionInfo(p, ctx).next !== null);
    add('styles');
  }
  return out;
}
