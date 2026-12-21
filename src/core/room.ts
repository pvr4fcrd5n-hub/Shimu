/**
 * Mi casita, the inside: pure room geometry and placement rules (docs/GAME_DESIGN.md §8b).
 * No game state besides the `RoomState` passed in, no catalog imports: item definitions arrive as
 * `items` (`ctx.data.items`). The rules layer (actions), the 3D room (drag validity, where the
 * window and door are) and the tests all use these same functions, so they never disagree.
 *
 * Coordinates: a room is `size` × `size` cells. Cell (0,0) is the back corner where the two walls
 * meet; wall 0 runs along +x (at z = 0), wall 1 runs along +z (at x = 0). See `PlacedFurniture`.
 *
 * "Mi jardín" is the same thing with `outdoor: true` in its RoomState: no window, nothing hangs,
 * the door of the house stays in the same cells at every size, and the pieces marked `outdoor` in
 * the catalog stand there and only there.
 */
import { CONFIG } from './config';
import type { FurnitureSpec, ItemDef, ItemId, PlacedFurniture, RoomState } from './types';

export type ItemLookup = Record<ItemId, ItemDef>;

export interface Cell { x: number; z: number }

/** Where a piece would stand: a `PlacedFurniture` without its uid. */
export interface Placement { item: ItemId; x: number; z: number; rot: 0 | 1 | 2 | 3; wall?: 0 | 1 }

/**
 * Why a piece cannot stand somewhere:
 *  not_furniture  the item is not a furniture item
 *  out_of_room    part of it is outside the floor / the wall
 *  blocked        something is already there
 *  door           it would block the doorway (floor) or cover the door (wall)
 *  window         it would cover the window (wall)
 *  full           the room already holds CONFIG.room.maxPlaced pieces (the garden: CONFIG.garden.maxPlaced)
 *  outdoor        it lives in the garden and this is the inside of the house
 *  indoor         it hangs on a wall and this is the garden
 */
export type PlaceError = 'not_furniture' | 'out_of_room' | 'blocked' | 'door' | 'window' | 'full' | 'outdoor' | 'indoor';

export type PlaceCheck = { ok: true } | { ok: false; error: PlaceError };

/** The fixed parts of a room of `size` cells. */
export interface RoomFeatures {
  /** The window: cells [from, to) along wall 0. Nothing hangs over it. (The garden has none: from = to.) */
  window: { wall: 0; from: number; to: number };
  /** The door: cells [from, to) along wall 1. Nothing hangs over it. */
  door: { wall: 1; from: number; to: number };
  /** The doorway: floor cells that stay free of 'floor' pieces (rugs and characters are fine). */
  entry: Cell[];
}

export function roomFeatures(size: number, outdoor = false): RoomFeatures {
  const wFrom = Math.floor(size / 2) - 1;
  const dFrom = outdoor ? CONFIG.garden.doorFrom : size - 3;
  return {
    window: { wall: 0, from: outdoor ? 0 : wFrom, to: outdoor ? 0 : wFrom + 2 },
    door: { wall: 1, from: dFrom, to: dFrom + 2 },
    entry: [{ x: 0, z: dFrom }, { x: 0, z: dFrom + 1 }],
  };
}

/** Sizes this kind of place can have, smallest first. */
export const placeSizes = (outdoor: boolean): number[] => [...(outdoor ? CONFIG.garden.sizes : CONFIG.room.sizes)].sort((a, b) => a - b);

/** Most pieces that can stand in this place. */
export const placeMax = (room: Pick<RoomState, 'outdoor'>): number => (room.outdoor ? CONFIG.garden.maxPlaced : CONFIG.room.maxPlaced);

/** The furniture spec of an item, or null when the item is not furniture. */
export function furnitureOf(items: ItemLookup, id: ItemId): FurnitureSpec | null {
  const def = items[id];
  return def && def.kind === 'furniture' && def.furniture ? def.furniture : null;
}

/** Footprint in cells after turning: `w`×`d` swap on odd quarter turns. */
export function footprint(def: FurnitureSpec, rot: number): { w: number; d: number } {
  return rot % 2 ? { w: def.d, d: def.w } : { w: def.w, d: def.d };
}

/** Floor cells a piece covers (empty for wall pieces). */
export function cellsOf(def: FurnitureSpec, p: { x: number; z: number; rot: number }): Cell[] {
  if (def.kind === 'wallhang') return [];
  const f = footprint(def, p.rot);
  const out: Cell[] = [];
  for (let dz = 0; dz < f.d; dz++) for (let dx = 0; dx < f.w; dx++) out.push({ x: p.x + dx, z: p.z + dz });
  return out;
}

// ───────────────────────── internals ─────────────────────────
// Everything below works on plain numbers: these functions run on every step of a finger drag.

const NO = (error: PlaceError): PlaceCheck => ({ ok: false, error });
const OK: PlaceCheck = { ok: true };

const isRot = (r: unknown): r is 0 | 1 | 2 | 3 => r === 0 || r === 1 || r === 2 || r === 3;
const isInt = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n);

/** Do [a0, a1) × [b0, b1) and the piece `o` (a floor-kind piece) share a cell? */
function overlapsPiece(o: PlacedFurniture, os: FurnitureSpec, x0: number, z0: number, x1: number, z1: number): boolean {
  const odd = o.rot % 2 === 1;
  const ow = odd ? os.d : os.w;
  const od = odd ? os.w : os.d;
  return o.x < x1 && o.x + ow > x0 && o.z < z1 && o.z + od > z0;
}

/** Does the floor-kind piece `o` cover cell (x, z)? */
function coversCell(o: PlacedFurniture, os: FurnitureSpec, x: number, z: number): boolean {
  return overlapsPiece(o, os, x, z, x + 1, z + 1);
}

/** The 'floor' piece covering cell (x, z), leaving out `ignoreUid`. */
function floorPieceAt(room: RoomState, items: ItemLookup, x: number, z: number, ignoreUid?: string): { piece: PlacedFurniture; spec: FurnitureSpec } | null {
  for (const o of room.placed) {
    if (ignoreUid != null && o.uid === ignoreUid) continue;
    const os = furnitureOf(items, o.item);
    if (!os || os.kind !== 'floor') continue;
    if (coversCell(o, os, x, z)) return { piece: o, spec: os };
  }
  return null;
}

/** canPlace with the room's features already worked out (firstFreeSpot reuses them). */
function check(room: RoomState, items: ItemLookup, spec: FurnitureSpec, p: Placement, ignoreUid: string | undefined, feats: RoomFeatures): PlaceCheck {
  const size = room.size;
  if (!isInt(p.x) || !isInt(p.z) || !isRot(p.rot)) return NO('out_of_room');
  if (room.outdoor ? spec.kind === 'wallhang' : spec.outdoor) return NO(room.outdoor ? 'indoor' : 'outdoor');

  if (spec.kind === 'wallhang') {
    const wall = p.wall;
    if (wall !== 0 && wall !== 1) return NO('out_of_room');
    if (p.z !== 0 || p.rot !== 0) return NO('out_of_room');
    const x0 = p.x, x1 = p.x + spec.w;
    if (x0 < 0 || x1 > size) return NO('out_of_room');
    const win = feats.window; // (named so: the purity test greps core for browser globals)
    if (wall === 0 && x0 < win.to && x1 > win.from) return NO('window');
    if (wall === 1 && x0 < feats.door.to && x1 > feats.door.from) return NO('door');
    for (const o of room.placed) {
      if (ignoreUid != null && o.uid === ignoreUid) continue;
      if (o.wall !== wall) continue;
      const os = furnitureOf(items, o.item);
      if (!os || os.kind !== 'wallhang') continue;
      if (o.x < x1 && o.x + os.w > x0) return NO('blocked');
    }
    return OK;
  }

  const f = footprint(spec, p.rot);
  const x0 = p.x, z0 = p.z, x1 = x0 + f.w, z1 = z0 + f.d;
  if (x0 < 0 || z0 < 0 || x1 > size || z1 > size) return NO('out_of_room');

  if (spec.kind === 'floor') {
    for (const c of feats.entry) if (c.x >= x0 && c.x < x1 && c.z >= z0 && c.z < z1) return NO('door');
    for (const o of room.placed) {
      if (ignoreUid != null && o.uid === ignoreUid) continue;
      const os = furnitureOf(items, o.item);
      if (!os) continue;
      if (os.kind === 'floor' || (os.kind === 'surface' && !spec.top)) {
        if (overlapsPiece(o, os, x0, z0, x1, z1)) return NO('blocked');
      }
    }
    return OK;
  }

  if (spec.kind === 'rug') {
    for (const o of room.placed) {
      if (ignoreUid != null && o.uid === ignoreUid) continue;
      const os = furnitureOf(items, o.item);
      if (os && os.kind === 'rug' && overlapsPiece(o, os, x0, z0, x1, z1)) return NO('blocked');
    }
    return OK;
  }

  // 'surface': one small thing per cell, on free floor or on a top. A (hypothetical) wider small
  // thing must stand wholly on one support: the floor or a single piece with a top.
  for (const o of room.placed) {
    if (ignoreUid != null && o.uid === ignoreUid) continue;
    const os = furnitureOf(items, o.item);
    if (os && os.kind === 'surface' && overlapsPiece(o, os, x0, z0, x1, z1)) return NO('blocked');
  }
  let support: string | null | undefined;
  for (let z = z0; z < z1; z++) {
    for (let x = x0; x < x1; x++) {
      const under = floorPieceAt(room, items, x, z, ignoreUid);
      if (under && !under.spec.top) return NO('blocked');
      const id = under ? under.piece.uid : null;
      if (support === undefined) support = id;
      else if (support !== id) return NO('blocked');
    }
  }
  return OK;
}

// ───────────────────────── rules ─────────────────────────

/**
 * Can `p` stand in the room? `ignoreUid` = a piece to leave out of the check (the one being moved).
 * Rules:
 *  - 'floor': every cell inside the room; no cell shared with another 'floor' piece; none of the
 *    doorway cells; a 'floor' piece WITHOUT `top` cannot cover a cell where a 'surface' piece stands
 *    (one with `top` can: the small things end up standing on it).
 *  - 'rug': every cell inside the room; no cell shared with another rug.
 *  - 'surface': its cell inside the room; no other 'surface' piece on that cell; the cell is free
 *    floor (the doorway is fine) or covered by a 'floor' piece that has `top`.
 *  - 'wallhang': `wall` 0 or 1, cells [x, x + w) inside the wall, not over the window (wall 0) or
 *    the door (wall 1), no overlap with another wall piece on that wall; `z` and `rot` must be 0.
 *  - a new piece (no `ignoreUid`) fails with 'full' at CONFIG.room.maxPlaced pieces.
 * Order of the checks: not_furniture, full, out_of_room, window/door, blocked. Non-integer cells or
 * a bad `rot` / `wall` count as out_of_room. Pieces of unknown items in the room are ignored.
 */
export function canPlace(room: RoomState, items: ItemLookup, p: Placement, ignoreUid?: string): PlaceCheck {
  const spec = furnitureOf(items, p.item);
  if (!spec) return NO('not_furniture');
  if (ignoreUid == null && room.placed.length >= placeMax(room)) return NO('full');
  return check(room, items, spec, p, ignoreUid, roomFeatures(room.size, !!room.outdoor));
}

/**
 * The valid placement of `item` nearest to `near` (default: the middle of the room), trying every
 * quarter turn (`rot` 0 first) and, for wall pieces, both walls. null = it fits nowhere.
 *
 * Floor kinds: the candidate whose footprint centre is nearest to the centre of `near` (squared
 * distance); ties go to rot 0, then the smaller z, then the smaller x. Only rot 0 and 1 are tried
 * (2 and 3 cover the same cells), and only rot 0 for square footprints.
 * Wall pieces: wall 0 first, from the spot nearest `near.x` outward (ties: the smaller x); if wall 0
 * is full, wall 1 the same way from `near.z`.
 */
export function firstFreeSpot(room: RoomState, items: ItemLookup, item: ItemId, near?: Cell, ignoreUid?: string): Placement | null {
  const spec = furnitureOf(items, item);
  if (!spec) return null;
  if (ignoreUid == null && room.placed.length >= placeMax(room)) return null;
  const size = room.size;
  if (!isInt(size) || size <= 0) return null;
  const feats = roomFeatures(size, !!room.outdoor);
  // Doubled coordinates keep every distance an integer.
  const tx = near && Number.isFinite(near.x) ? 2 * near.x + 1 : size;
  const tz = near && Number.isFinite(near.z) ? 2 * near.z + 1 : size;

  if (spec.kind === 'wallhang') {
    for (const wall of [0, 1] as const) {
      const t = wall === 0 ? tx : tz;
      let bestX = -1, bestD = Infinity;
      for (let x = 0; x + spec.w <= size; x++) {
        const d = Math.abs(2 * x + spec.w - t);
        if (d >= bestD) continue;
        if (check(room, items, spec, { item, x, z: 0, rot: 0, wall }, ignoreUid, feats).ok) { bestX = x; bestD = d; }
      }
      if (bestX >= 0) return { item, x: bestX, z: 0, rot: 0, wall };
    }
    return null;
  }

  let best: Placement | null = null;
  let bestD = Infinity;
  const rots: (0 | 1)[] = spec.w === spec.d ? [0] : [0, 1];
  for (const rot of rots) {
    const f = footprint(spec, rot);
    for (let z = 0; z + f.d <= size; z++) {
      for (let x = 0; x + f.w <= size; x++) {
        const dx = 2 * x + f.w - tx, dz = 2 * z + f.d - tz;
        const d = dx * dx + dz * dz;
        if (d >= bestD) continue;
        const p: Placement = { item, x, z, rot };
        if (check(room, items, spec, p, ignoreUid, feats).ok) { best = p; bestD = d; }
      }
    }
  }
  return best;
}

/** Height (world units) small things stand at over a cell: the `top` of the 'floor' piece covering it, else 0. */
export function surfaceHeight(room: RoomState, items: ItemLookup, x: number, z: number): number {
  const under = floorPieceAt(room, items, x, z);
  return under?.spec.top ?? 0;
}

/** The 'floor' piece covering cell (x, z), if any (what a small thing there stands on). */
export function pieceUnder(room: RoomState, items: ItemLookup, x: number, z: number): PlacedFurniture | null {
  return floorPieceAt(room, items, x, z)?.piece ?? null;
}

/** Cells a character can stand on: inside the room and not covered by a 'floor' piece (z, then x order). */
export function freeCells(room: RoomState, items: ItemLookup): Cell[] {
  const size = isInt(room.size) && room.size > 0 ? room.size : 0;
  const taken = new Uint8Array(size * size);
  for (const o of room.placed) {
    const os = furnitureOf(items, o.item);
    if (!os || os.kind !== 'floor') continue;
    const f = footprint(os, o.rot);
    for (let z = Math.max(0, o.z); z < Math.min(size, o.z + f.d); z++) {
      for (let x = Math.max(0, o.x); x < Math.min(size, o.x + f.w); x++) taken[z * size + x] = 1;
    }
  }
  const out: Cell[] = [];
  for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) if (!taken[z * size + x]) out.push({ x, z });
  return out;
}

/** Pieces a character can sit or lie on (`seat`), with the cells they cover. */
export function seats(room: RoomState, items: ItemLookup): { piece: PlacedFurniture; cells: Cell[] }[] {
  const out: { piece: PlacedFurniture; cells: Cell[] }[] = [];
  for (const o of room.placed) {
    const os = furnitureOf(items, o.item);
    if (os?.seat) out.push({ piece: o, cells: cellsOf(os, o) });
  }
  return out;
}

/** How many copies of `item` stand in the room. */
export function placedCount(room: RoomState, item: ItemId): number {
  let n = 0;
  for (const p of room.placed) if (p.item === item) n++;
  return n;
}

/**
 * Put a new piece in the room (mutates `room`). A wall piece is stored with `z` 0, `rot` 0 and its
 * `wall`; other pieces never carry `wall`. A `uid` already in the room fails with 'blocked'.
 */
export function placePiece(room: RoomState, items: ItemLookup, p: Placement, uid: string): PlaceCheck {
  const c = canPlace(room, items, p);
  if (!c.ok) return c;
  for (const o of room.placed) if (o.uid === uid) return NO('blocked');
  const spec = furnitureOf(items, p.item)!;
  room.placed.push(spec.kind === 'wallhang'
    ? { uid, item: p.item, x: p.x, z: 0, rot: 0, wall: p.wall }
    : { uid, item: p.item, x: p.x, z: p.z, rot: p.rot });
  return OK;
}

/**
 * Move or turn a standing piece (mutates `room`). `error: 'blocked'` also when `uid` is unknown.
 * The piece keeps its uid and its place in the list. Small things on a moved table stay on their
 * cells (they then stand on the floor, or on whatever top is there now).
 */
export function movePiece(room: RoomState, items: ItemLookup, uid: string, to: Omit<Placement, 'item'>): PlaceCheck {
  const piece = room.placed.find(o => o.uid === uid);
  if (!piece) return NO('blocked');
  const spec = furnitureOf(items, piece.item);
  if (!spec) return NO('not_furniture');
  const c = check(room, items, spec, { ...to, item: piece.item }, uid, roomFeatures(room.size, !!room.outdoor));
  if (!c.ok) return c;
  piece.x = to.x;
  if (spec.kind === 'wallhang') {
    piece.z = 0;
    piece.rot = 0;
    piece.wall = to.wall;
  } else {
    piece.z = to.z;
    piece.rot = to.rot;
    if ('wall' in piece) delete piece.wall;
  }
  return OK;
}

/** Take a piece out of the room (mutates `room`); small things that stood on it stay on their cells. */
export function removePiece(room: RoomState, uid: string): PlacedFurniture | null {
  const i = room.placed.findIndex(o => o.uid === uid);
  if (i < 0) return null;
  const [piece] = room.placed.splice(i, 1);
  return { ...piece! };
}

/** A plain copy of whatever a saved piece holds, plus whether its fields are usable at all. */
function cleanPiece(raw: unknown): { piece: PlacedFurniture; valid: boolean } | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.item !== 'string' || !r.item) return null;
  const valid = typeof r.uid === 'string' && r.uid.length > 0 && isInt(r.x) && isInt(r.z) && isRot(r.rot) &&
    (r.wall === undefined || r.wall === 0 || r.wall === 1);
  const piece: PlacedFurniture = {
    uid: typeof r.uid === 'string' ? r.uid : '',
    item: r.item,
    x: isInt(r.x) ? r.x : 0,
    z: isInt(r.z) ? r.z : 0,
    rot: isRot(r.rot) ? r.rot : 0,
  };
  if (r.wall === 0 || r.wall === 1) piece.wall = r.wall;
  return { piece, valid };
}

/** Cells per side a piece needs (its far edge), or 0 when it has no usable spot. */
function extentOf(spec: FurnitureSpec, p: PlacedFurniture): number {
  if (p.x < 0 || p.z < 0) return 0;
  if (spec.kind === 'wallhang') return p.x + spec.w;
  const f = footprint(spec, p.rot);
  return Math.max(p.x + f.w, p.z + f.d);
}

/**
 * A room made valid for the current catalog: a known size, pieces whose item no longer exists or no
 * longer fits are left out (returned in `removed`, so their items stay in the Mochila). Never throws.
 *
 * Details: the input is never mutated; a size that is not one of CONFIG.room.sizes becomes the
 * smallest known size that holds every usable piece (the biggest if none does); a wallpaper or
 * floor that is not a 'wall' / 'floor' item (outdoors: 'fence' / 'ground') becomes null; pieces are re-placed in their saved
 * order with canPlace, so the first of two overlapping pieces stays; pieces with a missing or
 * repeated uid, bad numbers, an unknown item or no room left go to `removed` (entries without an
 * item id are dropped: there is nothing to give back).
 */
export function normalizeRoom(room: RoomState, items: ItemLookup): { room: RoomState; removed: PlacedFurniture[] } {
  const r = (room && typeof room === 'object' ? room : {}) as Partial<Record<keyof RoomState, unknown>>;
  const outdoor = r.outdoor === true;
  const sizes = placeSizes(outdoor);
  const rawPlaced = Array.isArray(r.placed) ? r.placed : [];
  const pieces: { piece: PlacedFurniture; valid: boolean }[] = [];
  for (const raw of rawPlaced) {
    const c = cleanPiece(raw);
    if (c) pieces.push(c);
  }

  let size: number;
  if (typeof r.size === 'number' && sizes.includes(r.size)) size = r.size;
  else {
    let need = 0;
    for (const { piece, valid } of pieces) {
      const spec = valid ? furnitureOf(items, piece.item) : null;
      if (spec) need = Math.max(need, extentOf(spec, piece));
    }
    size = sizes.find(s => s >= need) ?? sizes[sizes.length - 1]!;
  }

  const styleOk = (id: unknown, kind: 'wall' | 'floor' | 'fence' | 'ground'): ItemId | null =>
    typeof id === 'string' && items[id]?.kind === kind ? id : null;

  const out: RoomState = {
    size, wall: styleOk(r.wall, outdoor ? 'fence' : 'wall'), floor: styleOk(r.floor, outdoor ? 'ground' : 'floor'), placed: [],
    ...(outdoor ? { outdoor: true as const } : {}),
  };
  const removed: PlacedFurniture[] = [];
  const uids = new Set<string>();
  for (const { piece, valid } of pieces) {
    if (!valid || uids.has(piece.uid)) { removed.push(piece); continue; }
    const spec = furnitureOf(items, piece.item);
    // A floor piece's stray `wall` is dropped; a wall piece needs its wall.
    if (spec && spec.kind !== 'wallhang') delete piece.wall;
    if (!spec || !canPlace(out, items, piece).ok) { removed.push(piece); continue; }
    uids.add(piece.uid);
    out.placed.push(piece);
  }
  return { room: out, removed };
}
