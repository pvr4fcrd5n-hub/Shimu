import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/core/config';
import {
  canPlace, cellsOf, firstFreeSpot, footprint, freeCells, furnitureOf, movePiece, normalizeRoom, pieceUnder,
  placedCount, placePiece, removePiece, roomFeatures, seats, surfaceHeight,
  type ItemLookup, type Placement,
} from '../../src/core/room';
import type { FurnitureSpec, ItemDef, PlacedFurniture, RoomState } from '../../src/core/types';

// ── a small fixture catalog: one of each kind of piece ──
function fu(id: string, spec: Omit<FurnitureSpec, 'model'>): ItemDef {
  return { id, kind: 'furniture', name: id, rarity: 1, sources: ['shop'], furniture: { model: id, ...spec } };
}
const ITEMS: ItemLookup = Object.fromEntries(([
  fu('bed', { kind: 'floor', w: 2, d: 3, seat: true }),
  fu('table', { kind: 'floor', w: 2, d: 2, top: 0.5 }),
  fu('desk', { kind: 'floor', w: 3, d: 2, top: 0.58 }),
  fu('chair', { kind: 'floor', w: 1, d: 1, seat: true }),
  fu('stand', { kind: 'floor', w: 1, d: 1, top: 0.45 }),
  fu('shelf', { kind: 'floor', w: 2, d: 1 }),
  fu('rug', { kind: 'rug', w: 3, d: 3 }),
  fu('runner', { kind: 'rug', w: 4, d: 2 }),
  fu('plant', { kind: 'surface', w: 1, d: 1 }),
  fu('lamp', { kind: 'surface', w: 1, d: 1 }),
  fu('poster', { kind: 'wallhang', w: 2, d: 1 }),
  fu('clock', { kind: 'wallhang', w: 1, d: 1 }),
  fu('flags', { kind: 'wallhang', w: 4, d: 1 }),
  { id: 'shirt', kind: 'outfit', name: 'shirt', rarity: 1, sources: ['box'], outfit: { slot: 'body', model: 'shirt' } },
  { id: 'paper', kind: 'wall', name: 'paper', rarity: 1, sources: ['shop'], style: { pattern: 'dots', colors: ['#FFF6E4', '#FF9CC0'] } },
  { id: 'planks', kind: 'floor', name: 'planks', rarity: 1, sources: ['shop'], style: { pattern: 'planks', colors: ['#F6D9A0', '#D9B48A'] } },
] as ItemDef[]).map(d => [d.id, d]));

const SIZES = CONFIG.room.sizes;
const room = (size = 8, placed: PlacedFurniture[] = []): RoomState => ({ size, wall: null, floor: null, placed });
let uidN = 0;
const pc = (item: string, x: number, z: number, rot: 0 | 1 | 2 | 3 = 0, wall?: 0 | 1): PlacedFurniture =>
  ({ uid: `u${++uidN}`, item, x, z, rot, ...(wall !== undefined ? { wall } : {}) });
const at = (item: string, x: number, z: number, rot: 0 | 1 | 2 | 3 = 0, wall?: 0 | 1): Placement =>
  ({ item, x, z, rot, ...(wall !== undefined ? { wall } : {}) });
const ok = { ok: true };
const err = (error: string) => ({ ok: false, error });
const spec = (id: string) => furnitureOf(ITEMS, id)!;

describe('room geometry', () => {
  it('footprints swap on odd quarter turns; cellsOf lists every covered cell', () => {
    const bed = spec('bed');
    expect([0, 1, 2, 3].map(r => footprint(bed, r))).toEqual([
      { w: 2, d: 3 }, { w: 3, d: 2 }, { w: 2, d: 3 }, { w: 3, d: 2 },
    ]);
    expect(cellsOf(bed, { x: 1, z: 2, rot: 0 })).toEqual([
      { x: 1, z: 2 }, { x: 2, z: 2 }, { x: 1, z: 3 }, { x: 2, z: 3 }, { x: 1, z: 4 }, { x: 2, z: 4 },
    ]);
    expect(cellsOf(bed, { x: 1, z: 2, rot: 3 })).toEqual([
      { x: 1, z: 2 }, { x: 2, z: 2 }, { x: 3, z: 2 }, { x: 1, z: 3 }, { x: 2, z: 3 }, { x: 3, z: 3 },
    ]);
    expect(cellsOf(spec('poster'), { x: 0, z: 0, rot: 0 })).toEqual([]);
    expect(furnitureOf(ITEMS, 'shirt')).toBeNull();
    expect(furnitureOf(ITEMS, 'nope')).toBeNull();
  });

  it('features of every room size: window on wall 0, door on wall 1, the doorway below the door', () => {
    expect(roomFeatures(8)).toEqual({ window: { wall: 0, from: 3, to: 5 }, door: { wall: 1, from: 5, to: 7 }, entry: [{ x: 0, z: 5 }, { x: 0, z: 6 }] });
    expect(roomFeatures(10)).toEqual({ window: { wall: 0, from: 4, to: 6 }, door: { wall: 1, from: 7, to: 9 }, entry: [{ x: 0, z: 7 }, { x: 0, z: 8 }] });
    expect(roomFeatures(12)).toEqual({ window: { wall: 0, from: 5, to: 7 }, door: { wall: 1, from: 9, to: 11 }, entry: [{ x: 0, z: 9 }, { x: 0, z: 10 }] });
  });
});

describe('canPlace', () => {
  it('only furniture can be placed', () => {
    expect(canPlace(room(), ITEMS, at('shirt', 2, 2))).toEqual(err('not_furniture'));
    expect(canPlace(room(), ITEMS, at('paper', 2, 2))).toEqual(err('not_furniture'));
    expect(canPlace(room(), ITEMS, at('nope', 2, 2))).toEqual(err('not_furniture'));
  });

  it('keeps every kind inside the room on all four sides, for every size and turn', () => {
    for (const size of SIZES) {
      const r = room(size);
      for (const id of ['bed', 'rug', 'runner', 'plant', 'desk']) {
        for (const rot of [0, 1, 2, 3] as const) {
          const f = footprint(spec(id), rot);
          const mid = 2; // clear of the doorway
          expect(canPlace(r, ITEMS, at(id, size - f.w, mid, rot)), `${id} ${rot} right edge`).toEqual(ok);
          expect(canPlace(r, ITEMS, at(id, size - f.w + 1, mid, rot)), `${id} ${rot} past right`).toEqual(err('out_of_room'));
          expect(canPlace(r, ITEMS, at(id, -1, mid, rot)), `${id} ${rot} past left`).toEqual(err('out_of_room'));
          expect(canPlace(r, ITEMS, at(id, 2, 0, rot)), `${id} ${rot} back edge`).toEqual(ok);
          expect(canPlace(r, ITEMS, at(id, 2, -1, rot)), `${id} ${rot} past back`).toEqual(err('out_of_room'));
          expect(canPlace(r, ITEMS, at(id, 2, size - f.d, rot)), `${id} ${rot} front edge`).toEqual(ok);
          expect(canPlace(r, ITEMS, at(id, 2, size - f.d + 1, rot)), `${id} ${rot} past front`).toEqual(err('out_of_room'));
        }
      }
    }
  });

  it('rejects broken numbers as out of the room', () => {
    expect(canPlace(room(), ITEMS, at('chair', 1.5, 2))).toEqual(err('out_of_room'));
    expect(canPlace(room(), ITEMS, at('chair', 1, Number.NaN))).toEqual(err('out_of_room'));
    expect(canPlace(room(), ITEMS, { item: 'chair', x: 1, z: 1, rot: 4 as 0 })).toEqual(err('out_of_room'));
  });

  it('floor pieces never share a cell; neighbours are fine', () => {
    const r = room(8, [pc('bed', 2, 1)]); // covers x 2–3, z 1–3
    expect(canPlace(r, ITEMS, at('chair', 3, 3))).toEqual(err('blocked'));
    expect(canPlace(r, ITEMS, at('table', 1, 0))).toEqual(err('blocked'));
    expect(canPlace(r, ITEMS, at('bed', 3, 2, 1))).toEqual(err('blocked'));
    expect(canPlace(r, ITEMS, at('chair', 4, 3))).toEqual(ok);
    expect(canPlace(r, ITEMS, at('chair', 2, 4))).toEqual(ok);
    expect(canPlace(r, ITEMS, at('table', 0, 0))).toEqual(ok);
  });

  it('floor pieces keep the doorway free in every room size; rugs and small things may use it', () => {
    for (const size of SIZES) {
      const { entry } = roomFeatures(size);
      const r = room(size);
      for (const c of entry) {
        expect(canPlace(r, ITEMS, at('chair', c.x, c.z)), `${size} ${c.z}`).toEqual(err('door'));
        expect(canPlace(r, ITEMS, at('plant', c.x, c.z)), `${size} ${c.z}`).toEqual(ok);
        expect(canPlace(r, ITEMS, at('chair', c.x + 1, c.z)), `${size} ${c.z}`).toEqual(ok);
      }
      expect(canPlace(r, ITEMS, at('bed', 0, entry[0]!.z - 3))).toEqual(ok); // ends right before it
      expect(canPlace(r, ITEMS, at('bed', 0, entry[0]!.z - 2))).toEqual(err('door'));
      expect(canPlace(r, ITEMS, at('rug', 0, entry[0]!.z - 1))).toEqual(ok);
    }
  });

  it('rugs lie under everything but never on another rug', () => {
    const r = room(8, [pc('rug', 2, 2)]); // x 2–4, z 2–4
    expect(canPlace(r, ITEMS, at('table', 3, 3))).toEqual(ok);
    expect(canPlace(r, ITEMS, at('plant', 2, 2))).toEqual(ok);
    expect(canPlace(r, ITEMS, at('runner', 4, 4))).toEqual(err('blocked'));
    expect(canPlace(r, ITEMS, at('runner', 3, 0, 0))).toEqual(ok); // z 0–1, touches but no overlap
    expect(canPlace(r, ITEMS, at('rug', 5, 2))).toEqual(ok);
    // a rug can go under pieces already standing
    const r2 = room(8, [pc('bed', 2, 1), pc('plant', 5, 5)]);
    expect(canPlace(r2, ITEMS, at('rug', 2, 2))).toEqual(ok);
    expect(canPlace(r2, ITEMS, at('rug', 4, 4))).toEqual(ok);
  });

  it('small things: on the floor, on a top, never two on one cell, never on a piece without a top', () => {
    const r = room(8, [pc('table', 2, 2), pc('shelf', 5, 0), pc('plant', 6, 6)]);
    expect(canPlace(r, ITEMS, at('lamp', 1, 1))).toEqual(ok); // floor
    expect(canPlace(r, ITEMS, at('lamp', 3, 3))).toEqual(ok); // on the table
    expect(canPlace(r, ITEMS, at('lamp', 5, 0))).toEqual(err('blocked')); // shelf has no top
    expect(canPlace(r, ITEMS, at('lamp', 6, 6))).toEqual(err('blocked')); // plant already there
    const r2 = room(8, [pc('table', 2, 2), pc('plant', 3, 3)]);
    expect(canPlace(r2, ITEMS, at('lamp', 3, 3))).toEqual(err('blocked')); // two on one top cell
    expect(canPlace(r2, ITEMS, at('lamp', 2, 3))).toEqual(ok);
  });

  it('a piece without a top cannot go over a small thing; one with a top can', () => {
    const r = room(8, [pc('plant', 3, 3)]);
    expect(canPlace(r, ITEMS, at('chair', 3, 3))).toEqual(err('blocked'));
    expect(canPlace(r, ITEMS, at('bed', 2, 1))).toEqual(err('blocked'));
    expect(canPlace(r, ITEMS, at('table', 2, 2))).toEqual(ok);
    expect(canPlace(r, ITEMS, at('stand', 3, 3))).toEqual(ok);
    expect(canPlace(r, ITEMS, at('chair', 4, 3))).toEqual(ok);
  });

  it('wall pieces hang on both walls, off the window and the door, never overlapping', () => {
    for (const size of SIZES) {
      const { window, door } = roomFeatures(size);
      const r = room(size, [pc('poster', 0, 0, 0, 0)]);
      expect(canPlace(r, ITEMS, at('clock', window.from, 0, 0, 0))).toEqual(err('window'));
      expect(canPlace(r, ITEMS, at('clock', window.to - 1, 0, 0, 0))).toEqual(err('window'));
      expect(canPlace(r, ITEMS, at('poster', window.from - 1, 0, 0, 0))).toEqual(err('window'));
      expect(canPlace(r, ITEMS, at('clock', window.to, 0, 0, 0))).toEqual(ok);
      expect(canPlace(r, ITEMS, at('clock', window.from, 0, 0, 1))).toEqual(ok); // other wall, no window there
      expect(canPlace(r, ITEMS, at('clock', door.from, 0, 0, 1))).toEqual(err('door'));
      expect(canPlace(r, ITEMS, at('poster', door.from - 1, 0, 0, 1))).toEqual(err('door'));
      expect(canPlace(r, ITEMS, at('clock', door.to, 0, 0, 1))).toEqual(ok);
      expect(canPlace(r, ITEMS, at('poster', door.from - 2, 0, 0, 1))).toEqual(ok);
      expect(canPlace(r, ITEMS, at('clock', 1, 0, 0, 0))).toEqual(err('blocked')); // poster covers 0–1
      expect(canPlace(r, ITEMS, at('clock', 1, 0, 0, 1))).toEqual(ok); // same spot, other wall
      expect(canPlace(r, ITEMS, at('clock', 2, 0, 0, 0))).toEqual(window.from <= 2 ? err('window') : ok);
      for (const wall of [0, 1] as const) {
        expect(canPlace(r, ITEMS, at('clock', size - 1, 0, 0, wall))).toEqual(ok);
        expect(canPlace(r, ITEMS, at('clock', size, 0, 0, wall))).toEqual(err('out_of_room'));
        expect(canPlace(r, ITEMS, at('poster', size - 1, 0, 0, wall))).toEqual(err('out_of_room'));
      }
      expect(canPlace(r, ITEMS, at('clock', -1, 0, 0, 1))).toEqual(err('out_of_room'));
    }
    // wall pieces ignore what stands on the floor, and floor pieces ignore the walls
    const r = room(8, [pc('shelf', 0, 0)]);
    expect(canPlace(r, ITEMS, at('poster', 0, 0, 0, 0))).toEqual(ok);
    expect(canPlace(room(8, [pc('poster', 0, 0, 0, 0)]), ITEMS, at('shelf', 0, 0))).toEqual(ok);
  });

  it('wall pieces need a wall, z 0 and rot 0', () => {
    expect(canPlace(room(), ITEMS, at('clock', 1, 0))).toEqual(err('out_of_room'));
    expect(canPlace(room(), ITEMS, at('clock', 1, 1, 0, 0))).toEqual(err('out_of_room'));
    expect(canPlace(room(), ITEMS, at('clock', 1, 0, 1, 1))).toEqual(err('out_of_room'));
    expect(canPlace(room(), ITEMS, { item: 'clock', x: 1, z: 0, rot: 0, wall: 2 as 0 })).toEqual(err('out_of_room'));
  });

  it('a new piece fails at the cap; a moved one does not', () => {
    const placed: PlacedFurniture[] = [];
    for (let i = 0; i < CONFIG.room.maxPlaced; i++) placed.push(pc('plant', i % 12, Math.floor(i / 12)));
    const r = room(12, placed);
    expect(canPlace(r, ITEMS, at('plant', 11, 11))).toEqual(err('full'));
    expect(canPlace(r, ITEMS, at('rug', 8, 8))).toEqual(err('full'));
    expect(canPlace(r, ITEMS, at('plant', 11, 11), placed[0]!.uid)).toEqual(ok);
    expect(firstFreeSpot(r, ITEMS, 'plant')).toBeNull();
    expect(firstFreeSpot(r, ITEMS, 'plant', undefined, placed[0]!.uid)).not.toBeNull();
    expect(placePiece(r, ITEMS, at('plant', 11, 11), 'more')).toEqual(err('full'));
  });

  it('ignores pieces of unknown items and leaves out the piece being moved', () => {
    const bed = pc('bed', 2, 1);
    const r = room(8, [bed, pc('gone', 5, 5)]);
    expect(canPlace(r, ITEMS, at('chair', 5, 5))).toEqual(ok);
    expect(canPlace(r, ITEMS, at('bed', 2, 2), bed.uid)).toEqual(ok);
    expect(canPlace(r, ITEMS, at('bed', 2, 2))).toEqual(err('blocked'));
  });
});

describe('firstFreeSpot', () => {
  /** Squared distance (doubled units) of a placement's centre from a target, as the search measures it. */
  function dist(p: Placement, size: number, near?: { x: number; z: number }): number {
    const f = footprint(spec(p.item), p.rot);
    const tx = near ? 2 * near.x + 1 : size, tz = near ? 2 * near.z + 1 : size;
    return (2 * p.x + f.w - tx) ** 2 + (2 * p.z + f.d - tz) ** 2;
  }
  function bruteBest(r: RoomState, item: string, near?: { x: number; z: number }): number {
    let best = Infinity;
    for (const rot of [0, 1, 2, 3] as const) for (let z = 0; z < r.size; z++) for (let x = 0; x < r.size; x++) {
      if (canPlace(r, ITEMS, at(item, x, z, rot)).ok) best = Math.min(best, dist(at(item, x, z, rot), r.size, near));
    }
    return best;
  }

  it('in an empty room: the middle, rot 0, deterministic ties', () => {
    expect(firstFreeSpot(room(8), ITEMS, 'table')).toEqual(at('table', 3, 3));
    expect(firstFreeSpot(room(8), ITEMS, 'chair')).toEqual(at('chair', 3, 3));
    expect(firstFreeSpot(room(8), ITEMS, 'bed')).toEqual(at('bed', 3, 2));
    expect(firstFreeSpot(room(10), ITEMS, 'rug')).toEqual(at('rug', 3, 3));
    expect(firstFreeSpot(room(8), ITEMS, 'chair', { x: 0, z: 0 })).toEqual(at('chair', 0, 0));
    expect(firstFreeSpot(room(8), ITEMS, 'bed', { x: 7, z: 7 })).toEqual(at('bed', 6, 5));
    expect(firstFreeSpot(room(8), ITEMS, 'shirt')).toBeNull();
    expect(firstFreeSpot(room(8), ITEMS, 'bed')).toEqual(firstFreeSpot(room(8), ITEMS, 'bed'));
  });

  it('turns the piece when only the turned one fits', () => {
    // a 3-wide gap, 2 deep, at the front: the bed (2×3) only fits turned
    const r = room(8);
    for (let x = 0; x < 8; x++) for (let z = 0; z < 6; z++) {
      if (x === 0 && (z === 5)) continue; // doorway
      r.placed.push(pc('chair', x, z));
    }
    for (const x of [0, 1, 2, 3, 4]) { r.placed.push(pc('chair', x, 6)); r.placed.push(pc('chair', x, 7)); }
    const spot = firstFreeSpot(r, ITEMS, 'bed');
    expect(spot).toEqual(at('bed', 5, 6, 1));
  });

  it('in a crowded room: a valid spot, as near as any valid spot can be', () => {
    const r = room(8, [pc('bed', 0, 0), pc('table', 3, 3), pc('shelf', 6, 0), pc('rug', 2, 2), pc('plant', 4, 4), pc('chair', 5, 3)]);
    for (const item of ['bed', 'table', 'chair', 'shelf', 'rug', 'runner', 'plant', 'lamp']) {
      for (const near of [undefined, { x: 0, z: 0 }, { x: 7, z: 2 }, { x: 4, z: 6 }]) {
        const spot = firstFreeSpot(r, ITEMS, item, near);
        expect(spot, item).not.toBeNull();
        expect(canPlace(r, ITEMS, spot!), item).toEqual(ok);
        expect(dist(spot!, 8, near), `${item} near ${JSON.stringify(near)}`).toBe(bruteBest(r, item, near));
      }
    }
    // small things prefer a free top cell when it is nearest
    expect(firstFreeSpot(r, ITEMS, 'lamp')).toEqual(at('lamp', 3, 3));
  });

  it('in a full room: null for floor pieces, the doorway for small things, rugs still fit', () => {
    const r = room(8);
    const { entry } = roomFeatures(8);
    for (let z = 0; z < 8; z++) for (let x = 0; x < 8; x++) {
      if (!entry.some(c => c.x === x && c.z === z)) r.placed.push(pc('chair', x, z));
    }
    expect(firstFreeSpot(r, ITEMS, 'chair')).toBeNull();
    expect(firstFreeSpot(r, ITEMS, 'bed')).toBeNull();
    const spot = firstFreeSpot(r, ITEMS, 'plant')!;
    expect(entry).toContainEqual({ x: spot.x, z: spot.z });
    expect(firstFreeSpot(r, ITEMS, 'rug')).not.toBeNull();
  });

  it('wall pieces: wall 0 nearest the middle, off the window; then wall 1', () => {
    expect(firstFreeSpot(room(8), ITEMS, 'poster')).toEqual(at('poster', 1, 0, 0, 0));
    expect(firstFreeSpot(room(8), ITEMS, 'clock')).toEqual(at('clock', 2, 0, 0, 0));
    expect(firstFreeSpot(room(8), ITEMS, 'clock', { x: 7, z: 0 })).toEqual(at('clock', 7, 0, 0, 0));
    const r = room(8, [pc('flags', 0, 0, 0, 0), pc('poster', 5, 0, 0, 0), pc('clock', 7, 0, 0, 0)]);
    // wall 0 is full (0–3 flags, 3–5 window, 5–7 poster, 7 clock): wall 1, nearest the middle (3 and 4 tie: the smaller)
    expect(firstFreeSpot(r, ITEMS, 'clock')).toEqual(at('clock', 3, 0, 0, 1));
    expect(firstFreeSpot(r, ITEMS, 'poster', { x: 0, z: 0 })).toEqual(at('poster', 0, 0, 0, 1));
    r.placed.push(pc('flags', 0, 0, 0, 1), pc('clock', 4, 0, 0, 1), pc('clock', 7, 0, 0, 1));
    // wall 1 now: 0–3 flags, 4 clock, 5–6 door, 7 clock
    expect(firstFreeSpot(r, ITEMS, 'clock')).toBeNull();
  });
});

describe('heights, free cells and seats', () => {
  it('surfaceHeight is the top of the piece under a cell, else 0', () => {
    const r = room(8, [pc('table', 2, 2), pc('shelf', 5, 0), pc('rug', 4, 4), pc('desk', 4, 0, 1)]);
    expect(surfaceHeight(r, ITEMS, 2, 2)).toBe(0.5);
    expect(surfaceHeight(r, ITEMS, 3, 3)).toBe(0.5);
    expect(surfaceHeight(r, ITEMS, 4, 2)).toBe(0.58); // turned desk covers x 4–5, z 0–2
    expect(surfaceHeight(r, ITEMS, 1, 1)).toBe(0);
    expect(surfaceHeight(r, ITEMS, 6, 0)).toBe(0); // shelf: no top
    expect(surfaceHeight(r, ITEMS, 5, 5)).toBe(0); // rug
    expect(pieceUnder(r, ITEMS, 3, 2)?.item).toBe('table');
    expect(pieceUnder(r, ITEMS, 5, 5)).toBeNull();
  });

  it('freeCells: everything but floor pieces (doorway and rugs included)', () => {
    const r = room(8, [pc('bed', 2, 1), pc('rug', 4, 4), pc('plant', 6, 6), pc('poster', 0, 0, 0, 0), pc('gone', 0, 0)]);
    const cells = freeCells(r, ITEMS);
    expect(cells).toHaveLength(64 - 6);
    expect(cells).toContainEqual({ x: 4, z: 4 });
    expect(cells).toContainEqual({ x: 0, z: 5 });
    expect(cells).toContainEqual({ x: 6, z: 6 });
    expect(cells).not.toContainEqual({ x: 3, z: 3 });
    expect(cells[0]).toEqual({ x: 0, z: 0 });
    expect(freeCells(room(10), ITEMS)).toHaveLength(100);
  });

  it('seats lists the pieces to sit or lie on with their cells', () => {
    const bed = pc('bed', 2, 1);
    const chair = pc('chair', 6, 6);
    const r = room(8, [pc('table', 0, 0), bed, chair, pc('plant', 4, 4)]);
    expect(seats(r, ITEMS)).toEqual([
      { piece: bed, cells: cellsOf(spec('bed'), bed) },
      { piece: chair, cells: [{ x: 6, z: 6 }] },
    ]);
  });
});

describe('placing, moving and putting away', () => {
  it('placePiece adds a piece with its uid; wall pieces keep their wall, others never carry one', () => {
    const r = room();
    expect(placePiece(r, ITEMS, at('table', 2, 2), 'a')).toEqual(ok);
    expect(placePiece(r, ITEMS, at('chair', 2, 2), 'b')).toEqual(err('blocked'));
    expect(placePiece(r, ITEMS, at('chair', 4, 2), 'a')).toEqual(err('blocked')); // uid taken
    expect(placePiece(r, ITEMS, { ...at('chair', 4, 2), wall: 1 }, 'c')).toEqual(ok);
    expect(placePiece(r, ITEMS, at('poster', 0, 0, 0, 1), 'd')).toEqual(ok);
    expect(r.placed).toEqual([
      { uid: 'a', item: 'table', x: 2, z: 2, rot: 0 },
      { uid: 'c', item: 'chair', x: 4, z: 2, rot: 0 },
      { uid: 'd', item: 'poster', x: 0, z: 0, rot: 0, wall: 1 },
    ]);
    expect(placedCount(r, 'chair')).toBe(1);
    expect(placedCount(r, 'bed')).toBe(0);
  });

  it('movePiece keeps the uid and the order, validates without the piece itself', () => {
    const r = room(8, [pc('bed', 2, 1), pc('chair', 5, 6)]);
    const uid = r.placed[0]!.uid;
    expect(movePiece(r, ITEMS, uid, { x: 2, z: 2, rot: 0 })).toEqual(ok); // overlaps its old spot
    expect(movePiece(r, ITEMS, uid, { x: 3, z: 4, rot: 1 })).toEqual(ok);
    expect(r.placed[0]).toEqual({ uid, item: 'bed', x: 3, z: 4, rot: 1 });
    expect(movePiece(r, ITEMS, uid, { x: 4, z: 4, rot: 0 })).toEqual(err('blocked')); // the chair
    expect(movePiece(r, ITEMS, uid, { x: 7, z: 4, rot: 0 })).toEqual(err('out_of_room'));
    expect(r.placed[0]).toEqual({ uid, item: 'bed', x: 3, z: 4, rot: 1 }); // unchanged after a failure
    expect(movePiece(r, ITEMS, 'nope', { x: 0, z: 0, rot: 0 })).toEqual(err('blocked'));
  });

  it('movePiece works with a full room and moves wall pieces between walls', () => {
    const placed: PlacedFurniture[] = [];
    for (let i = 0; i < CONFIG.room.maxPlaced - 1; i++) placed.push(pc('plant', i % 12, Math.floor(i / 12)));
    placed.push(pc('clock', 0, 0, 0, 0));
    const r = room(12, placed);
    const clock = placed[placed.length - 1]!;
    expect(movePiece(r, ITEMS, clock.uid, { x: 3, z: 0, rot: 0, wall: 1 })).toEqual(ok);
    expect(r.placed[r.placed.length - 1]).toEqual({ uid: clock.uid, item: 'clock', x: 3, z: 0, rot: 0, wall: 1 });
    expect(movePiece(r, ITEMS, clock.uid, { x: 3, z: 0, rot: 0 })).toEqual(err('out_of_room'));
  });

  it('moving a table leaves its small things on their cells; a top-less piece cannot move over them', () => {
    const table = pc('table', 2, 2);
    const plant = pc('plant', 3, 3);
    const r = room(8, [table, plant]);
    expect(surfaceHeight(r, ITEMS, 3, 3)).toBe(0.5);
    expect(movePiece(r, ITEMS, table.uid, { x: 5, z: 2, rot: 0 })).toEqual(ok);
    expect(r.placed[1]).toEqual(plant);
    expect(surfaceHeight(r, ITEMS, 3, 3)).toBe(0); // now on the floor
    expect(movePiece(r, ITEMS, table.uid, { x: 3, z: 3, rot: 0 })).toEqual(ok); // back over it: fine
    const chair = pc('chair', 0, 0);
    r.placed.push(chair);
    expect(movePiece(r, ITEMS, chair.uid, { x: 3, z: 3, rot: 0 })).toEqual(err('blocked'));
    expect(movePiece(r, ITEMS, chair.uid, { x: 1, z: 1, rot: 2 })).toEqual(ok);
  });

  it('removePiece returns a copy of the piece; things on top stay where they were', () => {
    const table = pc('table', 2, 2);
    const plant = pc('plant', 2, 2);
    const r = room(8, [table, plant]);
    expect(removePiece(r, table.uid)).toEqual(table);
    expect(r.placed).toEqual([plant]);
    expect(surfaceHeight(r, ITEMS, 2, 2)).toBe(0);
    expect(removePiece(r, table.uid)).toBeNull();
  });
});

describe('normalizeRoom', () => {
  it('keeps a valid room as it is, without touching the input', () => {
    const input = room(10, [pc('bed', 0, 0), pc('table', 4, 4), pc('plant', 4, 4), pc('poster', 0, 0, 0, 1)]);
    input.wall = 'paper';
    input.floor = 'planks';
    const copy = JSON.parse(JSON.stringify(input));
    const { room: out, removed } = normalizeRoom(input, ITEMS);
    expect(out).toEqual(copy);
    expect(removed).toEqual([]);
    expect(input).toEqual(copy);
    expect(out).not.toBe(input);
  });

  it('never throws on garbage', () => {
    for (const junk of [null, undefined, 3, 'x', [], {}, { size: 'big', placed: 'nope' }, { placed: [null, 5, 'a', {}, { item: 7 }] }]) {
      const { room: out, removed } = normalizeRoom(junk as unknown as RoomState, ITEMS);
      expect(out).toEqual({ size: SIZES[0], wall: null, floor: null, placed: [] });
      expect(removed).toEqual([]);
    }
  });

  it('drops pieces of unknown items, bad numbers, repeated uids and overlaps, in saved order', () => {
    const input = {
      size: 8,
      wall: 'bed', // not a wallpaper
      floor: 'nope',
      placed: [
        { uid: 'a', item: 'bed', x: 0, z: 0, rot: 0 },
        { uid: 'b', item: 'chair', x: 1, z: 1, rot: 0 }, // on the bed
        { uid: 'c', item: 'gone', x: 5, z: 5, rot: 0 }, // unknown item
        { uid: 'a', item: 'chair', x: 6, z: 6, rot: 0 }, // repeated uid
        { uid: 'd', item: 'chair', x: 'x', z: 1, rot: 0 }, // bad number
        { uid: 'e', item: 'chair', x: 6, z: 1, rot: 7 }, // bad turn
        { item: 'chair', x: 6, z: 2, rot: 0 }, // no uid
        { uid: 'f', item: 'clock', x: 1, z: 0, rot: 0 }, // wall piece without a wall
        { uid: 'g', item: 'clock', x: 1, z: 0, rot: 0, wall: 1 },
        { uid: 'h', item: 'chair', x: 9, z: 1, rot: 0 }, // outside
        { uid: 'i', item: 'chair', x: 0, z: 5, rot: 0 }, // doorway
        { uid: 'j', item: 'plant', x: 3, z: 3, rot: 0, wall: 0 }, // stray wall dropped
        { uid: 'k', item: 'shelf', x: 3, z: 3, rot: 0 }, // top-less over the plant
        { uid: 'l', item: 'shirt', x: 4, z: 4, rot: 0 }, // not furniture
        null,
      ],
    } as unknown as RoomState;
    const { room: out, removed } = normalizeRoom(input, ITEMS);
    expect(out.size).toBe(8);
    expect(out.wall).toBeNull();
    expect(out.floor).toBeNull();
    expect(out.placed).toEqual([
      { uid: 'a', item: 'bed', x: 0, z: 0, rot: 0 },
      { uid: 'g', item: 'clock', x: 1, z: 0, rot: 0, wall: 1 },
      { uid: 'j', item: 'plant', x: 3, z: 3, rot: 0 },
    ]);
    expect(removed.map(p => `${p.uid}:${p.item}`)).toEqual([
      'b:chair', 'c:gone', 'a:chair', 'd:chair', 'e:chair', ':chair', 'f:clock', 'h:chair', 'i:chair', 'k:shelf', 'l:shirt',
    ]);
    for (const p of removed) expect(JSON.parse(JSON.stringify(p))).toEqual(p);
    // what normalizeRoom returns is itself normal
    expect(normalizeRoom(out, ITEMS)).toEqual({ room: out, removed: [] });
  });

  it('an unknown size becomes the smallest size that holds every piece', () => {
    const base = (size: unknown, placed: PlacedFurniture[]) => ({ size, wall: null, floor: null, placed }) as unknown as RoomState;
    expect(normalizeRoom(base(9, [pc('bed', 0, 0)]), ITEMS).room.size).toBe(8);
    expect(normalizeRoom(base(undefined, [pc('bed', 6, 0)]), ITEMS).room.size).toBe(8);
    expect(normalizeRoom(base(-4, [pc('bed', 7, 0)]), ITEMS).room.size).toBe(10);
    expect(normalizeRoom(base('12', [pc('bed', 2, 9, 1)]), ITEMS).room.size).toBe(12);
    expect(normalizeRoom(base(0, [pc('flags', 7, 0, 0, 0)]), ITEMS).room.size).toBe(12);
    expect(normalizeRoom(base(11, [pc('gone', 11, 11)]), ITEMS).room.size).toBe(8); // unknown items do not count
    const huge = normalizeRoom(base(99, [pc('chair', 1, 1), pc('chair', 30, 1)]), ITEMS);
    expect(huge.room.size).toBe(12);
    expect(huge.room.placed).toHaveLength(1);
    expect(huge.removed).toHaveLength(1);
    // a known size never shrinks or grows: pieces outside it go back to the Mochila
    const known = normalizeRoom(base(8, [pc('chair', 9, 1)]), ITEMS);
    expect(known.room.size).toBe(8);
    expect(known.removed).toHaveLength(1);
  });

  it('pieces past the cap go back to the Mochila', () => {
    const placed: PlacedFurniture[] = [];
    for (let i = 0; i < CONFIG.room.maxPlaced + 3; i++) placed.push(pc('plant', i % 12, Math.floor(i / 12)));
    const { room: out, removed } = normalizeRoom(room(12, placed), ITEMS);
    expect(out.placed).toHaveLength(CONFIG.room.maxPlaced);
    expect(removed).toEqual(placed.slice(CONFIG.room.maxPlaced));
  });
});
