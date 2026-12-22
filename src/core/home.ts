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
import type { HomePlace, ItemDef, ItemId, NpcId, PlacedFurniture, Profile, ProfileId, RoomState, SaveFile } from './types';
import { askedToday, isIndoor, isOutdoor, withAsked } from './wishes';
import {
  bumpStat, clone, freeCopies, gardenSizeFor, getProfile, itemDef, itemInSeason, owned, shelfFor, sizeStage, spendPearls,
} from './common';
import { sendSystemLetter } from './mail';
import { islandEvent } from './quests';
import {
  canPlace, firstFreeSpot, furnitureOf, movePiece, normalizeRoom, placeMax, placePiece, removePiece,
  type PlaceCheck, type PlaceError, type Placement,
} from './room';
import { emptyGarden, furnishStarterGarden, furnishStarterRoom, newPieceUid } from './save/defaults';
import type { StockEntry } from './shop';
import { createRng, seedFrom } from './util/rng';

export { GARDEN_STARTER_FLAG, ROOM_STARTER_FLAG } from './save/defaults';
export { freeCopies };

// ───────────── reading a room ─────────────

/** Where to put a piece: a cell (floor kinds) or a wall spot (`wall` 0/1, `z` and `rot` 0). */
export interface FurnitureSpot { x: number; z: number; rot: 0 | 1 | 2 | 3; wall?: 0 | 1 }

/** `where` from untrusted input: undefined = the house; anything but 'house' / 'garden' = null. */
function placeOf(where: unknown): HomePlace | null {
  return where === undefined || where === 'house' ? 'house' : where === 'garden' ? 'garden' : null;
}

/** The stored room of a place (a profile that has no garden yet reads as an empty one). */
function stored(p: Profile, where: HomePlace): RoomState {
  return where === 'garden' ? (p.world.garden ?? emptyGarden(p.world.room.size)) : p.world.room;
}

/**
 * A player's room (or garden) made safe for display and for the rules: a known size, wallpaper/floor
 * (fence/ground) that exist, pieces whose item still exists and still fits (core/room.normalizeRoom).
 * Never mutates the save.
 */
export function roomView(p: Profile, ctx: Pick<Ctx, 'data'>, where: HomePlace = 'house'): RoomState {
  const raw = stored(p, where);
  return normalizeRoom(where === 'garden' ? { ...raw, outdoor: true } : raw, ctx.data.items).room;
}

/**
 * Before a room action: if the stored room has something the catalog no longer understands (an
 * unknown size, a deleted item, a piece that no longer fits), store the cleaned room. Pieces left
 * out keep their copies in the inventory (the Mochila), so nothing is lost.
 */
function tidyRoom(p: Profile, ctx: Ctx, where: HomePlace = 'house'): RoomState {
  const raw = stored(p, where);
  const { room, removed } = normalizeRoom(where === 'garden' ? { ...raw, outdoor: true } : raw, ctx.data.items);
  if (removed.length || room.size !== raw.size || room.wall !== raw.wall || room.floor !== raw.floor ||
    room.placed.length !== raw.placed.length || (where === 'garden' && !p.world.garden)) {
    if (where === 'garden') p.world.garden = room; else p.world.room = room;
  }
  return where === 'garden' ? p.world.garden : p.world.room;
}

/** A standing piece by uid, in whichever place it is (both places are tidied first). */
function findPiece(p: Profile, ctx: Ctx, uid: unknown): { room: RoomState; piece: PlacedFurniture } | null {
  if (typeof uid !== 'string') return null;
  for (const where of ['house', 'garden'] as const) {
    const room = tidyRoom(p, ctx, where);
    const piece = room.placed.find(o => o.uid === uid);
    if (piece) return { room, piece };
  }
  return null;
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
  full: 'Ya no cabe nada más. Guarda algo primero.',
  outdoor: 'Eso va en tu jardín.',
  indoor: 'Eso se cuelga en una pared de tu casita.',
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

/** Would `item` fit at `at` in this player's room or garden (ignoring the piece `ignoreUid`)? For drag feedback. */
export function checkSpot(p: Profile, ctx: Pick<Ctx, 'data'>, item: ItemId, at: FurnitureSpot, ignoreUid?: string, where: HomePlace = 'house'): PlaceCheck {
  const spot = spotOf(item, at);
  if (!spot || placeOf(where) === null) return { ok: false, error: 'out_of_room' };
  return canPlace(roomView(p, ctx, where), ctx.data.items, spot, ignoreUid);
}

// ───────────── Decorar ─────────────

/**
 * Put an owned piece in the room (`where` 'house', the default) or the garden. Needs a copy that
 * stands in neither place (`not_owned` otherwise). Without `at` the piece goes to the free spot
 * nearest the middle (a tap in the tray). Fails `not_allowed` when it does not fit there (or
 * anywhere: outdoor pieces do not go in the house, wall pieces not in the garden), `limit_reached`
 * at the place's `placeMax`, `invalid` for an item that is not furniture, bad numbers or a `where`
 * that is neither place. Clears the item's "nuevo" mark and feeds the "decorate" Aventura.
 */
export function placeFurniture(save: SaveFile, ctx: Ctx, profileId: ProfileId, item: ItemId, at?: FurnitureSpot, where?: HomePlace): Result<PlacedFurniture> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const place = placeOf(where);
  if (!place) return fail('invalid');
  if (typeof item !== 'string' || !furnitureOf(ctx.data.items, item)) return fail('invalid');
  const room = tidyRoom(p, ctx, place);
  if (freeCopies(p, item) <= 0) return fail('not_owned');
  if (room.placed.length >= placeMax(room)) return fail('limit_reached');
  let spot: Placement | null;
  if (at === undefined || at === null) {
    spot = firstFreeSpot(room, ctx.data.items, item);
    if (!spot) return fail('not_allowed');
  } else {
    spot = spotOf(item, at);
    if (!spot) return fail('invalid');
  }
  const r = placePiece(room, ctx.data.items, spot, newPieceUid(p, ctx));
  if (!r.ok) return fail(placeErrorCode(r.error));
  p.fresh = p.fresh.filter(f => f !== item);
  bumpStat(p, 'furniturePlaced');
  islandEvent(save, ctx, p.id, { type: 'decorate', item });
  return ok(clone(room.placed[room.placed.length - 1]!));
}

/**
 * Move or turn a standing piece, in whichever place it stands. `to.z`, `to.rot` and `to.wall`
 * default to the piece's own. Fails `not_found` for an unknown uid, `not_allowed` when it does not
 * fit there (the piece stays put).
 */
export function moveFurniture(save: SaveFile, ctx: Ctx, profileId: ProfileId, pieceUid: string, to: Partial<FurnitureSpot> & { x: number }): Result<PlacedFurniture> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const found = findPiece(p, ctx, pieceUid);
  if (!found) return fail('not_found');
  const { room, piece } = found;
  const spot = spotOf(piece.item, to, piece);
  if (!spot) return fail('invalid');
  const r = movePiece(room, ctx.data.items, piece.uid, { x: spot.x, z: spot.z, rot: spot.rot, ...(spot.wall !== undefined ? { wall: spot.wall } : {}) });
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
  const found = findPiece(p, ctx, pieceUid);
  if (!found) return fail('not_found');
  const { room, piece } = found;
  const spec = furnitureOf(ctx.data.items, piece.item);
  if (!spec || spec.kind === 'wallhang') return fail('not_allowed');
  for (let k = 1; k <= 3; k++) {
    const rot = ((piece.rot + k) % 4) as 0 | 1 | 2 | 3;
    if (movePiece(room, ctx.data.items, piece.uid, { x: piece.x, z: piece.z, rot }).ok) return ok(clone(piece));
  }
  return fail('not_allowed');
}

/** Guardar: a standing piece (in either place) goes back to the Mochila (its copy stays owned). */
export function storeFurniture(save: SaveFile, ctx: Ctx, profileId: ProfileId, pieceUid: string): Result<PlacedFurniture> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const found = findPiece(p, ctx, pieceUid);
  const piece = found ? removePiece(found.room, pieceUid) : null;
  return piece ? ok(piece) : fail('not_found');
}

/** Guardar todo: every standing piece of the room (or of the garden) goes back to the Mochila. Returns how many. */
export function storeAllFurniture(save: SaveFile, ctx: Ctx, profileId: ProfileId, where?: HomePlace): Result<{ stored: number }> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const place = placeOf(where);
  if (!place) return fail('invalid');
  const room = tidyRoom(p, ctx, place);
  const stored = room.placed.length;
  room.placed = [];
  return ok({ stored });
}

/**
 * Papel tapiz y Piso: `wall` / `floor` = an owned item of that kind, or null for the plain default.
 * In the garden the same two keys hold the fence (kind 'fence') and the ground (kind 'ground'). A key
 * left out keeps its current look. `invalid` for an item of the wrong kind (or a bad `where`),
 * `not_owned` for one the player does not have.
 */
export function setRoomStyle(save: SaveFile, ctx: Ctx, profileId: ProfileId, patch: { wall?: ItemId | null; floor?: ItemId | null }, where?: HomePlace): Result<{ wall: ItemId | null; floor: ItemId | null }> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const place = placeOf(where);
  if (!place) return fail('invalid');
  if (!patch || typeof patch !== 'object') return fail('invalid');
  const room = tidyRoom(p, ctx, place);
  const kinds = place === 'garden' ? { wall: 'fence', floor: 'ground' } as const : { wall: 'wall', floor: 'floor' } as const;
  for (const key of ['wall', 'floor'] as const) {
    if (!(key in patch) || patch[key] === undefined) continue;
    const id = patch[key];
    if (id === null) continue;
    if (typeof id !== 'string' || itemDef(ctx, id)?.kind !== kinds[key]) return fail('invalid');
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
export function houseStage(size: number): number { return sizeStage(size); }

/** The name of a house whose room has this size ("Casa grande"). */
export function houseName(size: number): string { return HOUSE_NAMES[Math.min(sizeStage(size), HOUSE_NAMES.length - 1)]!; }

export function expansionInfo(p: Profile, ctx: Pick<Ctx, 'data'>): ExpansionInfo {
  const size = roomView(p, ctx).size;
  const idx = sizeStage(size);
  const next = CONFIG.room.sizes[idx + 1];
  const exp = CONFIG.room.expansions[idx];
  if (next === undefined || !exp || next <= size) return { next: null, pearls: 0, level: 0, levelOk: false, canAfford: false };
  return { next, pearls: exp.pearls, level: exp.level, levelOk: p.level >= exp.level, canAfford: p.wallet.pearls >= exp.pearls };
}

/**
 * A place grown (or set) to `size` (mutates nothing, returns the new room): cells are anchored at the
 * back corner, so pieces keep their cells; whatever the new size no longer allows (in the house the
 * window and the door move with the new walls) moves to the nearest free spot, or goes back to the
 * Mochila if there is none. Used for the house and for the garden alike.
 */
function growPlace(room: RoomState, size: number, ctx: Ctx): { room: RoomState; moved: number; stored: number } {
  const grown: RoomState = { ...room, size, placed: room.placed.map(o => ({ ...o })) };
  const { room: kept, removed } = normalizeRoom(grown, ctx.data.items);
  let moved = 0, stored = 0;
  for (const piece of removed) {
    const spot = firstFreeSpot(kept, ctx.data.items, piece.item, { x: piece.x, z: piece.z });
    if (spot && placePiece(kept, ctx.data.items, spot, piece.uid).ok) moved++;
    else stored++;
  }
  return { room: kept, moved, stored };
}

/**
 * Ampliar mi casita (at Castor's): the room grows to the next size for its pearls, and the garden
 * grows with it for free (`moved` and `stored` count both places). Cells are anchored at the back
 * corner and the garden's door never moves, so normally only the room moves anything. `already_done`
 * at the biggest size, `locked` below the level, `not_enough_pearls`. Emits `room_expanded`.
 */
export function expandRoom(save: SaveFile, ctx: Ctx, profileId: ProfileId): Result<{ size: number; spent: number; moved: number; stored: number }> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const room = tidyRoom(p, ctx);
  const garden = tidyRoom(p, ctx, 'garden');
  const info = expansionInfo(p, ctx);
  if (info.next === null) return fail('already_done');
  if (!info.levelOk) return fail('locked');
  if (!spendPearls(p, info.pearls)) return fail('not_enough_pearls');
  p.stats.pearlsSpent = (p.stats.pearlsSpent ?? 0) + info.pearls;
  const house = growPlace(room, info.next, ctx);
  const yard = growPlace(garden, gardenSizeFor(info.next), ctx);
  p.world.room = house.room;
  p.world.garden = yard.room;
  bumpStat(p, 'roomExpansions');
  ctx.emit({ type: 'room_expanded', profile: p.id, size: info.next });
  return ok({ size: info.next, spent: info.pearls, moved: house.moved + yard.moved, stored: house.stored + yard.stored });
}

/**
 * The garden always has the size that goes with the house (an older save whose house is already
 * bigger, a garden from a cleaned-up save). Cheap no-op when it does. Called by `ensureDay`.
 */
export function ensureGardenSize(p: Profile, ctx: Ctx): boolean {
  const want = gardenSizeFor(roomView(p, ctx).size);
  const garden = p.world.garden;
  if (garden && garden.size === want && garden.outdoor === true) return false;
  const base = garden ? { ...garden, outdoor: true as const } : emptyGarden(p.world.room.size);
  p.world.garden = growPlace(base, want, ctx).room;
  return true;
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

/**
 * The welcome garden, once per player: a new player gets it with the profile; a player from an
 * older save gets it the next time their day is ensured, with a short letter from Castor. A garden
 * that already has pieces is left alone (no letter). See save/defaults.furnishStarterGarden.
 */
export function ensureStarterGarden(save: SaveFile, ctx: Ctx, profileId: ProfileId): boolean {
  const p = getProfile(save, profileId);
  if (!p) return false;
  ensureGardenSize(p, ctx);
  if (!furnishStarterGarden(p, ctx)) return false;
  sendSystemLetter(save, ctx, p.id, '¡Tienes un jardín!',
    'Junto a tu casita hay un jardín solo para ti. Te dejé un manzano, una banca, tulipanes, un farol y un caminito. ' +
    'Entra a tu casita y toca "Jardín". ¡Con cariño, Castor!', undefined, 'Castor');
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
  const pool = ctx.data.itemList.filter(d => d.kind === 'furniture' && !d.furniture?.outdoor && sold(d) && itemInSeason(d, ctx.day)).sort(byId);
  const rng = createRng(seedFrom('muebles', ctx.day));
  return { seasonal: rng.shuffle(pool.filter(d => d.season)), regular: rng.shuffle(pool.filter(d => !d.season)) };
}

/**
 * Tito's Muebles (indoor pieces only) today for a player: CONFIG.room.shopSize pieces of the shared rotation that the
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
  const asked = askedToday(p, ctx, isIndoor);
  return withAsked([...seasonal, ...regular], asked).map(d => ({ item: d.id, price: d.price!, owned: owned(p, d.id), ...(d === asked ? { asked: true } : {}) }));
}

/** The day's order of garden pieces (before the level filter), the same for every player; seasonal ones first, as with the furniture. */
export function gardenRotation(ctx: Pick<Ctx, 'data' | 'day'>): { seasonal: ItemDef[]; regular: ItemDef[] } {
  const pool = ctx.data.itemList.filter(d => d.kind === 'furniture' && d.furniture?.outdoor && sold(d) && itemInSeason(d, ctx.day)).sort(byId);
  const rng = createRng(seedFrom('jardin', ctx.day));
  return { seasonal: rng.shuffle(pool.filter(d => d.season)), regular: rng.shuffle(pool.filter(d => !d.season)) };
}

/**
 * Tito's "Para tu jardín" today for a player: CONFIG.garden.shopSize pieces of the shared rotation
 * that the player's level allows, the newest tier first (common.shelfFor), with the in-season
 * seasonal ones (if any) first. Garden pieces can be bought again when owned.
 */
export function gardenShopStock(save: SaveFile, ctx: Ctx, profileId: ProfileId): StockEntry[] {
  const p = getProfile(save, profileId);
  if (!p) return [];
  const lvl = (d: ItemDef) => (d.minLevel ?? 1) <= p.level;
  const rot = gardenRotation(ctx);
  const seasonal = rot.seasonal.filter(lvl).slice(0, CONFIG.room.shopSeasonMax);
  const regular = shelfFor(rot.regular, p, CONFIG.garden.shopSize, CONFIG.garden.shopNewFirst);
  const asked = askedToday(p, ctx, isOutdoor);
  return withAsked([...seasonal, ...regular], asked).map(d => ({ item: d.id, price: d.price!, owned: owned(p, d.id), ...(d === asked ? { asked: true } : {}) }));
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

/** The day's fence/ground order (before the level filter), the same for every player. */
export function gardenStyleRotation(ctx: Pick<Ctx, 'data' | 'day'>): ItemDef[] {
  const pool = ctx.data.itemList.filter(d => (d.kind === 'fence' || d.kind === 'ground') && sold(d) && itemInSeason(d, ctx.day)).sort(byId);
  return createRng(seedFrom('cercas', ctx.day)).shuffle(pool);
}

/** Castor's fences and grounds today for a player (CONFIG.garden.styleShopSize, by level, the newest tier first). Owned once. */
export function gardenStyleShopStock(save: SaveFile, ctx: Ctx, profileId: ProfileId): StockEntry[] {
  const p = getProfile(save, profileId);
  if (!p) return [];
  return shelfFor(gardenStyleRotation(ctx), p, CONFIG.garden.styleShopSize, CONFIG.garden.styleShopNewFirst)
    .map(d => ({ item: d.id, price: d.price!, owned: owned(p, d.id) }));
}

// ───────────── what a friend offers ─────────────

/**
 * Services a friend offers in the talk screen, in order:
 *   shop       Tiendita (seeds, treats, selling finds)   furniture  Muebles (Tito's furniture of the day)
 *   boutique   Boutique                                   balloon    Volar
 *   mail       Buzón                                      cafe       Premios
 *   quests     Misiones
 *   potions    Caldero (Mora's cauldron)                  library    Cuentos (Tula's Biblioteca Mágica)
 *   cinema     Cine Luciérnaga
 *   geodes     Cuarzo's workbench (Laguna Cristal)
 *   expand     Ampliar mi casita (the builder, Castor)     styles     Papel tapiz y pisos (the builder)
 */
export type NpcServiceId = 'shop' | 'furniture' | 'boutique' | 'balloon' | 'mail' | 'cafe' | 'quests' | 'expand' | 'styles' | 'potions' | 'library' | 'cinema' | 'geodes';

export interface NpcService {
  id: NpcServiceId;
  /** Button text (Spanish). */
  label: string;
  /** false = shown but not usable now (e.g. the room is already as big as it gets). */
  available: boolean;
}

const SERVICE_LABEL: Record<NpcServiceId, string> = {
  shop: 'Tiendita', furniture: 'Muebles', boutique: 'Boutique', balloon: 'Volar', mail: 'Buzón', cafe: 'Premios',
  quests: 'Misiones', expand: 'Ampliar mi casita', styles: 'Papel tapiz y pisos', potions: 'Caldero', library: 'Cuentos',
  cinema: 'Cine Luciérnaga', geodes: 'Geodas',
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
