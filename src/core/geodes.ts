/**
 * Geodas (docs/GAME_DESIGN.md "Laguna Cristal"): Cuarzo's stones open with an exact number of blows, and each
 * hammer counts a different one (10, 5, 1; 100, 10, 1 for big numbers). Place value with something precious inside.
 *
 *  - `dealGeodes` deals a round of three stones (pure, from an rng): by level and play style, never one that needs
 *    more than `maxBlows`, and always one where the biggest hammer alone would go too far.
 *  - Levels, the daily prize and the boxes are those of the thinking games (`winGame`, core/games.ts). A round that is
 *    left half-way was never told to core: nothing is lost and nothing is counted.
 *  - The twelve gems never depend on luck. The third stone, the big one, holds one the player does not have yet in the
 *    first round won of a game day and whenever a level is cleared for the first time; which one comes next is fixed
 *    for each player (`gemOrder`). Every other stone holds a gem already found.
 *
 * No save field of its own. `Profile.stats` (a missing number is 0; an older version ignores them):
 *   'game:geodes'          highest level cleared        'geodes'      rounds won
 *   'geode:star:<level>'   best stars there (0-3)       'gem:<id>'    how many of that gem
 */
import { CONFIG, type GeodeKind } from './config';
import { fail, ok, type Ctx, type Result, type Rng } from './ctx';
import type { DayKey, ItemId, Profile, ProfileId, ProfileStage, SaveFile } from './types';
import { bumpStat, getProfile, itemDef, owned } from './common';
import { grantReward } from './economy';
import { GEODES_GAME, gameInfo, winGame, type GameResult } from './games';
import { stageOf } from './siblings';
import { createRng, seedFrom } from './util/rng';

const C = CONFIG.geodes;

export type GemId = (typeof C.gems)[number];
export const GEMS: readonly GemId[] = C.gems;
export const isGem = (v: unknown): v is GemId => (GEMS as readonly unknown[]).includes(v);

/** Saved keys. Never change their shape: saves hold them. */
export const gemKey = (id: GemId): string => `gem:${id}`;
export const geodeStarKey = (level: number): string => `geode:star:${level}`;

// ───────────────────────────── the blows ─────────────────────────────

/** How a stone tells its number: as figures, in English words, as a sum, or in Spanish words ("la mitad de 180"). */
export interface GeodeSay { kind: 'number' | 'english' | 'sum' | 'words'; text: string; /** What a voice reads, when it is not `text`. */ read?: string }

export interface GeodeStone {
  /** Blows it opens with, and those it already has (0 unless the level says). */
  target: number;
  from: number;
  /** What each hammer counts, the largest first (the order of the rail). */
  tools: number[];
  say: GeodeSay;
  gem: GemId;
  /** This gem is not the player's yet. */
  fresh: boolean;
}

/** The blows that open `n` with as few as possible, the largest first. (Greedy is right for these hammers: each one is a multiple of the next.) */
export function fewest(n: number, tools: readonly number[]): number[] {
  const out: number[] = [];
  for (const t of [...tools].sort((a, b) => b - a)) while (n >= t) { out.push(t); n -= t; }
  return n === 0 ? out : [];
}

/** The hammers of a number: 10, 5 and 1; 100, 10 and 1; 1000, 100 and 10. */
export const toolsFor = (n: number): number[] => [...(n <= 100 ? C.tools.small : n < 1000 ? C.tools.big : C.tools.huge)];

/** 4350 → "4,350". */
export const figures = (n: number): string => (n >= 1000 ? `${Math.floor(n / 1000)},${String(n % 1000).padStart(3, '0')}` : String(n));

const EN = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const EN_TENS = '- - twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
/** 32 → "thirty-two" (0 … 100). */
export const englishNumber = (n: number): string => (n === 100 ? 'one hundred' : n < 20 ? EN[n]! : EN_TENS[Math.floor(n / 10)]! + (n % 10 ? `-${EN[n % 10]}` : ''));

// ───────────────────────────── dealing ─────────────────────────────

/** A stone before its gem. */
type Bare = Omit<GeodeStone, 'gem' | 'fresh'>;
type Span = readonly [number, number];

const stone = (target: number, say: GeodeSay, from = 0, tools: readonly number[] = toolsFor(target)): Bare => ({ target, from, tools: [...tools], say });
const sum = (target: number, text: string): Bare => stone(target, { kind: 'sum', text });
const words = (target: number, text: string): Bare => stone(target, { kind: 'words', text });
const within = (rng: Rng, [a, b]: Span): number => rng.int(a, b);

/** One stone of a kind, its number inside `to` when the kind has a range (null: these numbers did not suit). */
function make(kind: GeodeKind, to: Span, tools: readonly number[] | undefined, rng: Rng): Bare | null {
  switch (kind) {
    case 'plain': { const n = within(rng, to); return stone(n, { kind: 'number', text: figures(n) }, 0, tools); }
    case 'tens': { const n = 10 * rng.int(Math.ceil(to[0] / 10), Math.floor(to[1] / 10)); return stone(n, { kind: 'number', text: figures(n) }); }
    case 'part': {
      const step = to[1] > 100 ? 5 : 1, n = step * rng.int(Math.ceil(to[0] / step), Math.floor(to[1] / step)), room = to[1] > 100 ? 100 : 6;
      const from = step * rng.int(Math.ceil(C.partFrom / step), Math.floor((n - room) / step));
      return from >= C.partFrom && n - from >= room ? stone(n, { kind: 'number', text: figures(n) }, from) : null;
    }
    case 'english': { const n = within(rng, to); return stone(n, { kind: 'english', text: englishNumber(n) }); }
    case 'plus': {
      // the units go over ten: there is something to carry
      const a = rng.int(12, to[1] - 12), b = rng.int(4, 29);
      return a % 10 + b % 10 >= 10 && a + b >= to[0] && a + b <= to[1] && b <= a ? sum(a + b, `${a} + ${b}`) : null;
    }
    case 'minus': {
      const a = rng.int(201, 950), b = rng.int(104, a - 45);
      return a - b >= to[0] && a - b <= to[1] && a % 10 < b % 10 ? sum(a - b, `${a} − ${b}`) : null;
    }
    case 'times': { const a = rng.int(3, 9), b = rng.int(3, 9); return a * b >= to[0] ? sum(a * b, `${a} × ${b}`) : null; }
    case 'bigTimes': { const a = rng.int(11, 12), b = rng.int(4, 12); return sum(a * b, rng.chance(0.5) ? `${a} × ${b}` : `${b} × ${a}`); }
    case 'over': { const a = rng.int(3, 9), b = rng.int(12, 45); return a * b <= 300 ? sum(b, `${a * b} ÷ ${a}`) : null; }
    case 'half': { const n = 10 * rng.int(6, 50); return words(n / 2, `la mitad de ${n}`); }
    case 'double': { const n = 5 * rng.int(5, 90); return n % 10 ? words(n * 2, `el doble de ${n}`) : null; }
    case 'quarter': { const v = 5 * rng.int(4, 50); return words(v, `un cuarto de ${v * 4}`); }
    case 'percent': {
      const p = rng.pick(C.percents), n = p.step * rng.int(2, Math.floor(C.percentOf / p.step)), v = (n * p.of) / 100;
      return Number.isInteger(v) && v >= to[0] ? stone(v, { kind: 'words', text: `${p.of} % de ${n}`, read: `el ${p.of} por ciento de ${n}` }) : null;
    }
  }
}

const lift = (s: Bare): number => s.target - s.from;
/** A stone is good to play: it can be opened, in two blows at least and not in too many. */
function plays(s: Bare): boolean {
  const n = fewest(lift(s), s.tools).length;
  return n >= C.minBlows && n <= C.maxBlows;
}

/** Three stones without their gems: different numbers (and none of `last` while there are others), from the smallest to the biggest. */
function dealStones(stage: ProfileStage, level: number, rng: Rng, last: readonly number[]): Bare[] {
  const list = C.levels[stage], def = list[Math.min(list.length, Math.max(1, Math.floor(level) || 1)) - 1]!;
  const mixed = def.deal.length > C.stones;
  for (let round = 0; ; round++) {
    // a level with more kinds than stones: always its first one, and others by turns
    const kinds: GeodeKind[] = mixed ? [def.deal[0]!, ...rng.shuffle(def.deal.slice(1)).slice(0, C.stones - 1)] : rng.shuffle(def.deal);
    const out: Bare[] = [];
    for (let i = 0; out.length < C.stones && i < 400; i++) {
      const kind = kinds[out.length % kinds.length]!, english = kind === 'english' ? def.english : undefined;
      const s = make(kind, english ?? def.to, def.tools, rng);
      if (s && plays(s) && !out.some(q => q.target === s.target) && (round > 20 || !last.includes(s.target))) out.push(s);
    }
    if (out.length === C.stones && out.some(s => lift(s) % s.tools[0]! !== 0)) return out.sort((a, b) => a.target - b.target);
  }
}

/** A round of `level` for this player. `last`: the numbers of the round before (they do not come back at once). */
export function dealGeodes(p: Profile, level: number, rng: Rng, day: DayKey, last: readonly number[] = []): GeodeStone[] {
  const found = gemsFound(p), old = found.length ? rng.shuffle(found) : rng.shuffle(C.firstGems);
  const small = [0, 1].map(i => old[i % old.length]!);
  const fresh = gemDue(p, day, level) ? nextGem(p, small) : null;
  const big = fresh ?? old[Math.min(2, old.length - 1)]!;
  return dealStones(stageOf(p), level, rng, last).map((s, i) => {
    const gem = i < 2 ? small[i]! : big;
    return { ...s, gem, fresh: !found.includes(gem) };
  });
}

/** The round when its big stone comes: dealt before the day changed, it holds the gem that is due now. */
export function bigGem(p: Profile, level: number, day: DayKey, stones: GeodeStone[]): GeodeStone[] {
  const big = stones[C.stones - 1];
  if (!big || big.fresh || !gemDue(p, day, level)) return stones;
  const gem = nextGem(p, stones.map(s => s.gem));
  return gem ? [...stones.slice(0, -1), { ...big, gem, fresh: true }] : stones;
}

// ───────────────────────────── the gems ─────────────────────────────

const whole = (v: unknown, max = Infinity): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);

export const gemCount = (p: Profile, id: GemId): number => whole(p.stats[gemKey(id)]);
/** The gems the player has, in the order of the list. */
export const gemsFound = (p: Profile): GemId[] => GEMS.filter(id => gemCount(p, id) > 0);
/** The order in which the gems come to this player: always the same, and another one for each player. */
export const gemOrder = (p: Pick<Profile, 'id'>): GemId[] => createRng(seedFrom('gems', p.id)).shuffle(GEMS);
/** The next gem they do not have (null: they have them all). */
export const nextGem = (p: Profile, not: readonly GemId[] = []): GemId | null => gemOrder(p).find(id => gemCount(p, id) === 0 && !not.includes(id)) ?? null;
/** The big stone of a round at `level` holds a gem they do not have yet: today's first round won, or a level never cleared before. */
export function gemDue(p: Profile, day: DayKey, level: number): boolean {
  const info = gameInfo(p, day, GEODES_GAME);
  return gemsFound(p).length < GEMS.length && (level > info.best || !info.paidToday);
}
export const geodeStars = (p: Profile, level: number): number => whole(p.stats[geodeStarKey(level)], C.stones);

// ───────────────────────────── a round won ─────────────────────────────

export interface GeodeRound { level: number; /** The gems of its three stones, in order. */ gems: readonly GemId[]; /** Stones opened with the fewest blows (0-3). */ stars: number }
export interface GeodesResult extends GameResult<'geodes'> {
  /** The gems that are new for the player, in order. */
  fresh: GemId[];
  /** How many different gems they have now. */
  found: number;
  /** The twelfth came with this round. */
  all: boolean;
  /** The prize for the twelve, when it was given now. */
  prize: ItemId | null;
  /** Stars of this round, and the best of the level before it. */
  stars: number;
  before: number;
}

/** The three stones of a round are open: its gems are counted, and it pays like any small game. */
export function winGeodes(save: SaveFile, ctx: Ctx, profileId: ProfileId, round: GeodeRound): Result<GeodesResult> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const { level, gems, stars } = round;
  if (!Array.isArray(gems) || gems.length !== C.stones || !gems.every(isGem) || !Number.isInteger(stars) || stars < 0 || stars > C.stones) return fail('invalid');
  const had = gemsFound(p), due = gemDue(p, ctx.day, level), before = geodeStars(p, level);
  const won = winGame(save, ctx, p.id, GEODES_GAME, level);
  if (!won.ok) return won;
  // a gem that is not theirs yet counts only where the rules put one: the big stone when it is due, and the very first round
  const fresh: GemId[] = [];
  gems.forEach((id, i) => {
    const mine = had.includes(id) || fresh.includes(id);
    if (!mine && !(i === C.stones - 1 ? due : !had.length && (C.firstGems as readonly GemId[]).includes(id))) return;
    if (!mine) fresh.push(id);
    bumpStat(p, gemKey(id));
  });
  if (stars > before) p.stats[geodeStarKey(level)] = stars;
  const found = had.length + fresh.length;
  let prize: ItemId | null = null;
  if (found === GEMS.length && itemDef(ctx, C.prize) && owned(p, C.prize) <= 0) {
    prize = C.prize;
    grantReward(save, ctx, p.id, { items: [{ item: prize, qty: 1 }] }, 'other', 'Las doce gemas');
  }
  return ok({ ...won.value, fresh, found, all: fresh.length > 0 && found === GEMS.length, prize, stars, before });
}
