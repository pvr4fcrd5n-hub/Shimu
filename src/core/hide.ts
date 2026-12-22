/**
 * Escondidas (docs/GAME_DESIGN.md "Escondidas"): hide-and-seek with the friends of Isla Shimu. The
 * player counts to ten in English, then finds everybody with hints that teach the place words.
 *
 * This module deals a game (pure, from an rng). Levels and rewards are those of the thinking games:
 * a won game is `winGame(…, 'hide', level)` in src/core/games.ts. Nothing about a game in progress
 * is saved; one that is left half-way was never told to core.
 */
import { CONFIG } from './config';
import type { Rng } from './ctx';

/** What the hints teach: where something is. */
export const PLACE_WORDS = ['behind', 'under', 'next to', 'between', 'in front of', 'on', 'in'] as const;
export type PlaceWord = (typeof PLACE_WORDS)[number];

/** What dealing needs to know about a hiding place (the catalog is src/data/hide.ts). */
export interface HidingPlace {
  id: string;
  word: PlaceWord;
  /** 1 close to the base and easy to see … 3 across the island, with little showing. */
  near: 1 | 2 | 3;
  /** Friends who would not fit there. */
  not?: readonly string[];
}

export interface Hidden<P extends HidingPlace = HidingPlace> { friend: string; place: P }

const at = <T>(table: readonly T[], level: number): T => table[Math.min(table.length, Math.max(1, Math.floor(level) || 1)) - 1];

/** How many friends hide at `level`. */
export const hideCount = (level: number): number => at(CONFIG.hide.friends, level);

/**
 * Who hides where in one game. Places come from the level's distances (its first one is the most
 * common), with as many different place words as possible, and those of the last game (`last`) only
 * when there is no other. Every friend and every place at most once.
 */
export function dealHide<P extends HidingPlace>(level: number, rng: Rng, places: readonly P[], friends: readonly string[], last: readonly string[] = []): Hidden<P>[] {
  const tiers = at(CONFIG.hide.near, level);
  const want = Math.min(hideCount(level), friends.length);
  const pool = rng.shuffle(places.filter(p => tiers.includes(p.near)));
  const picked: P[] = [];
  while (picked.length < want && pool.length) {
    let best = 0, bestCost = Infinity;
    pool.forEach((p, i) => {
      const same = picked.filter(q => q.word === p.word).length;
      const cost = same * 2 + (last.includes(p.id) ? 5 : 0) + (p.near === tiers[0] ? 0 : 1);
      if (cost < bestCost) { best = i; bestCost = cost; }
    });
    picked.push(pool.splice(best, 1)[0]);
  }
  // the places somebody does not fit in choose first
  const left = rng.shuffle(friends);
  const who = new Map<string, string>();
  for (const p of picked.slice().sort((a, b) => (b.not?.length ?? 0) - (a.not?.length ?? 0))) {
    const i = left.findIndex(f => !p.not?.includes(f));
    if (i >= 0) who.set(p.id, left.splice(i, 1)[0]);
  }
  return picked.filter(p => who.has(p.id)).map(place => ({ friend: who.get(place.id)!, place }));
}
