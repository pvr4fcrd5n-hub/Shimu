/**
 * Mapas del tesoro (docs/GAME_DESIGN.md "Mapas del tesoro"): with Capitán Brisa, read a hand-drawn
 * map of Isla Shimu, follow its clue and dig up the chest.
 *
 * This module deals a map (pure, from an rng) and says how near a hole is. A clue is data: its
 * sentences are made in src/data/maps.ts. Levels and rewards are those of the thinking games:
 * a found treasure is `winGame(…, 'maps', level)` in src/core/games.ts. A hunt in progress is not
 * saved; one that is left half-way was never told to core.
 */
import { CONFIG } from './config';
import type { Rng } from './ctx';

export interface Spot2 { x: number; z: number }

/** North is up on the map and away from the camera (−z); O is "oeste". */
export type MapDir = 'N' | 'S' | 'E' | 'O';
export const DIRS: Record<MapDir, Spot2> = { N: { x: 0, z: -1 }, S: { x: 0, z: 1 }, E: { x: 1, z: 0 }, O: { x: -1, z: 0 } };
export interface Leg { dir: MapDir; n: number }

export type MapClue =
  /** The X is drawn on the map (`me`: and so is the player). */
  | { kind: 'x'; me: boolean }
  /** Dig next to a place, or between two. */
  | { kind: 'near'; place: string }
  | { kind: 'between'; a: string; b: string }
  /** Steps counted from the little flag, which the map shows unless the clue names the `place` it stands by. */
  | { kind: 'steps'; legs: Leg[]; english: boolean; place?: string }
  /** A square of the map: a letter and a number. */
  | { kind: 'grid'; cell: string };

/** One map to solve. */
export interface TreasureMap {
  level: number;
  clue: MapClue;
  /** Where the counted steps start. */
  flag?: Spot2;
  /** Where the X is. */
  at: Spot2;
  /** Every hole inside this circle finds the chest (next to a place is anywhere next to it). */
  zone: Spot2 & { r: number };
}

/** What dealing needs to know about the island (the catalog is src/data/maps.ts). */
export interface MapCatalog {
  /** Good places for an X. */
  dig: readonly Spot2[];
  /** Next to a place: its middle, how far "next to it" reaches, and a good spot there. */
  near: readonly { place: string; x: number; z: number; r: number; at: Spot2 }[];
  between: readonly { a: string; b: string; at: Spot2 }[];
  /** Flags, the place each one stands by, and the ways from it that end on free ground ('N4', 'E3S5'). */
  flags: readonly { place: string; x: number; z: number; one: readonly string[]; two: readonly string[] }[];
  grid: readonly { cell: string; at: Spot2 }[];
}

export const MAP_LEVELS = CONFIG.games.maxLevel;
const dist = (a: Spot2, b: Spot2): number => Math.hypot(a.x - b.x, a.z - b.z);

/** 'E3S5' → three steps east, five south. */
export const parseLegs = (way: string): Leg[] => [...way.matchAll(/([NSEO])(\d+)/g)].map(m => ({ dir: m[1] as MapDir, n: Number(m[2]) }));
export function walk(from: Spot2, legs: readonly Leg[]): Spot2 {
  const s = CONFIG.maps.step;
  return legs.reduce((p, l) => ({ x: p.x + DIRS[l.dir].x * l.n * s, z: p.z + DIRS[l.dir].z * l.n * s }), { x: from.x, z: from.z });
}

/** The square of the map a point is in ('C4'), or null outside of it. */
export function cellAt(x: number, z: number): string | null {
  const { cell, side } = CONFIG.maps.grid, half = (cell * side) / 2;
  const c = Math.floor((x + half) / cell), r = Math.floor((z + half) / cell);
  return c < 0 || r < 0 || c >= side || r >= side ? null : 'ABCDEF'[c]! + (r + 1);
}

const round = (at: Spot2, r: number): Spot2 & { r: number } => ({ x: at.x, z: at.z, r });

/** Every map a level can deal. */
export function mapsOf(level: number, cat: MapCatalog): TreasureMap[] {
  const reach = CONFIG.maps.reach;
  const make = (clue: MapClue, at: Spot2, zone = round(at, reach), flag?: Spot2): TreasureMap => ({ level, clue, at, zone, ...(flag ? { flag } : {}) });
  if (level <= 3) return cat.dig.map(at => make({ kind: 'x', me: level < 3 }, at));
  if (level === 4) return cat.near.map(n => make({ kind: 'near', place: n.place }, n.at, round(n, n.r)));
  if (level === 5) return cat.between.map(b => make({ kind: 'between', a: b.a, b: b.b }, b.at, round(b.at, CONFIG.maps.between)));
  if (level === 9) return cat.grid.map(g => make({ kind: 'grid', cell: g.cell }, g.at));
  return cat.flags.flatMap(f => (level === 6 ? f.one : f.two).map(way => {
    const legs = parseLegs(way);
    return make({ kind: 'steps', legs, english: level === 8, ...(level === 10 ? { place: f.place } : {}) }, walk(f, legs), undefined, { x: f.x, z: f.z });
  }));
}

/**
 * Deal one map of `level` for a player who stands at `from`: at the level's distance when there is
 * one, and away from the `last` treasure. A flag is dealt first and then its way, so a flag with
 * many ways is not dealt more often.
 */
export function dealMap(level: number, rng: Rng, cat: MapCatalog, from: Spot2, last?: Spot2 | null): TreasureMap {
  const [d0, d1] = CONFIG.maps.away[Math.min(CONFIG.maps.away.length, Math.max(1, level)) - 1]!;
  const go = (m: TreasureMap): number => dist(m.flag ?? m.at, from);
  const all = mapsOf(level, cat);
  const fresh = all.filter(m => !last || dist(m.at, last) > 5);
  const right = fresh.filter(m => go(m) >= d0 && go(m) <= d1);
  const pool = right.length ? right : fresh;
  const starts = [...new Map(pool.map(m => [`${m.flag?.x},${m.flag?.z}`, m.flag])).values()];
  const flag = rng.pick(starts);
  return rng.pick(pool.filter(m => m.flag?.x === flag?.x && m.flag?.z === flag?.z));
}

/** The level of a surprise map, once all ten are solved. */
export const surpriseLevel = (rng: Rng): number => rng.int(CONFIG.maps.surprise[0], CONFIG.maps.surprise[1]);

export type Heat = 'here' | 'hot' | 'warm' | 'cold';
/** How near the treasure a hole at (x, z) is. */
export function heatOf(m: TreasureMap, x: number, z: number): Heat {
  const d = dist(m.zone, { x, z }) - m.zone.r;
  return d <= 0 ? 'here' : d <= CONFIG.maps.hot ? 'hot' : d <= CONFIG.maps.warm ? 'warm' : 'cold';
}

/** What has been walked from the flag, as whole steps: "Norte 3 · Este 1" (nothing before the first step). */
export function stepsFrom(flag: Spot2, x: number, z: number): Leg[] {
  const s = CONFIG.maps.step, ns = Math.round((flag.z - z) / s), eo = Math.round((x - flag.x) / s);
  return [...(ns ? [{ dir: ns > 0 ? 'N' : 'S', n: Math.abs(ns) } as Leg] : []), ...(eo ? [{ dir: eo > 0 ? 'E' : 'O', n: Math.abs(eo) } as Leg] : [])];
}
