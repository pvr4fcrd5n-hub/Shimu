/**
 * La abejita que deletrea (docs/GAME_DESIGN.md): with Abecé, the bee, the player spells English words by choosing
 * flowers, and five words fill a jar of honey. Ten jars, one for each level, and then the Gran Concurso.
 *
 *  - `dealBee` deals a round (pure, from an rng). Each flower has another letter: those of the word, and wrong ones,
 *    first the letters that this level mixes up and then those that look or sound like one of the word's.
 *  - Some jars bring a thing to wear the first time they are full (`CONFIG.bee.prizes`), beside what the level pays.
 *  - Levels, the daily prize and the boxes are those of the thinking games (`winGame`, core/games.ts). A round left
 *    half-way was never told to core. The contest opens with the ten jars full and pays like a round of the last one.
 *
 * No save field of its own. `Profile.stats` (a missing number is 0; an older version ignores them):
 *   'game:bee'            highest level cleared        'bee'          rounds won, the contest's too
 *   'bee:star:<level>'    best stars there (0-3)       'bee:contest'  best stars of the contest
 */
import { CONFIG } from './config';
import { fail, ok, type Ctx, type Result, type Rng } from './ctx';
import type { BeeLevel, BeeWord } from '../data/schema';
import type { DayKey, ItemId, Profile, ProfileId, SaveFile } from './types';
import { getProfile, itemDef, owned } from './common';
import { grantReward } from './economy';
import { BEE_GAME, gameInfo, winGame, type GameResult } from './games';

const C = CONFIG.bee;

/** A jar, or the contest of all of them. */
export type BeeRound = number | 'concurso';

/** Saved keys. Never change their shape: saves hold them. */
export const beeStarKey = (level: number): string => `bee:star:${level}`;
export const BEE_CONTEST_STAT = 'bee:contest';

// ───────────────────────────── dealing ─────────────────────────────

export interface BeeTurn {
  word: BeeWord;
  /** One letter on each flower, no repeats, already in their places. */
  petals: string[];
  ghost: boolean;
  /** The picture waits until the word is done. */
  hidden: boolean;
}

/** The flowers of a word: every different letter of it, and wrong ones up to `want` flowers (two at least, ten flowers at most). */
function petalsFor(word: string, near: string, want: number, rng: Rng): string[] {
  const right = [...new Set(word)], out = [...right];
  const total = Math.min(C.maxPetals, Math.max(want, right.length + C.minWrong));
  const alike = rng.shuffle(right.flatMap(l => [...(C.alike[l] ?? '')]));
  for (const l of [...near, ...alike, ...rng.shuffle(Object.keys(C.alike))]) if (out.length < total && !out.includes(l)) out.push(l);
  return rng.shuffle(out);
}

/** `n` of these words, by chance: those of `last` only when there are not enough others, the ones seen longest ago first. */
function pickWords(words: readonly BeeWord[], n: number, rng: Rng, last: readonly string[]): BeeWord[] {
  const old = (w: BeeWord): number => last.lastIndexOf(w.w);
  return rng.shuffle(words).sort((a, b) => old(a) - old(b)).slice(0, n);
}

/**
 * A round: five words of a jar, or eight for the contest, each from another jar and one of them always from the last.
 * The shortest first. `last`: words of the rounds before, the latest at the end. `levels`: `BEE_LEVELS` (core never
 * imports a catalogue, so whoever asks hands it over).
 */
export function dealBee(level: BeeRound, rng: Rng, last: readonly string[], levels: readonly BeeLevel[]): BeeTurn[] {
  const contest = level === 'concurso', end = levels.length;
  const jar = (n: number): BeeLevel => levels[Math.min(end, Math.max(1, Math.floor(n) || 1)) - 1]!;
  const dealt = contest
    ? [jar(end), ...rng.shuffle(levels.slice(0, -1)).slice(0, C.contestWords - 1)].map(l => ({ l, word: pickWords(l.words, 1, rng, last)[0]! }))
    : pickWords(jar(level).words, C.words, rng, last).map(word => ({ l: jar(level), word }));
  return dealt.sort((a, b) => a.word.w.length - b.word.w.length).map(({ l, word }) => ({
    word, petals: petalsFor(word.w, l.near, contest ? C.contestPetals : C.petals[l.level - 1]!, rng), ghost: !contest && !!l.ghost, hidden: contest,
  }));
}

/** Three stars with hardly a miss, two with some, and one for filling the jar at all. `misses`: wrong flowers of the whole round. */
export const beeStars = (misses: number, words: number): 1 | 2 | 3 => (misses <= words * C.stars.three ? 3 : misses <= words * C.stars.two ? 2 : 1);

// ───────────────────────────── what the player has ─────────────────────────────

const starsAt = (p: Profile, key: string): number => { const v = p.stats[key]; return typeof v === 'number' && v > 0 ? Math.min(3, Math.floor(v)) : 0; };

export interface BeeInfo {
  /** Highest level cleared, the one a new round plays, and how many there are. */
  best: number;
  level: number;
  max: number;
  paidToday: boolean;
  /** Best stars of each jar (0: not full yet), level 1 first. */
  stars: number[];
  /** Jars on the shelf. */
  jars: number;
  /** All ten jars are full: the Gran Concurso is open. */
  contest: boolean;
  /** Best stars of the contest (0: not won yet). */
  contestStars: number;
}

export function beeInfo(p: Profile, day: DayKey): BeeInfo {
  const { best, level, max, paidToday } = gameInfo(p, day, BEE_GAME);
  return {
    best, level, max, paidToday, jars: best, contest: best >= max, contestStars: starsAt(p, BEE_CONTEST_STAT),
    // a full jar always has a star
    stars: Array.from({ length: max }, (_, i) => (i < best ? Math.max(1, starsAt(p, beeStarKey(i + 1))) : 0)),
  };
}

// ───────────────────────────── a round won ─────────────────────────────

export interface BeeResult extends GameResult<typeof BEE_GAME> {
  /** It was the contest (`level` is then the last one). */
  contest: boolean;
  /** Stars of this round, and the best there before it. */
  stars: 1 | 2 | 3;
  before: number;
  /** The tenth jar was filled now: the contest opens. */
  opened: boolean;
  /** The thing this jar brought, when it was given now (it is not in `reward`). */
  prize: ItemId | null;
}

/** Every word of the round was spelled: the jar is full. It pays like any small game. */
export function winBee(save: SaveFile, ctx: Ctx, profileId: ProfileId, level: BeeRound, misses: number): Result<BeeResult> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const contest = level === 'concurso', info = beeInfo(p, ctx.day);
  if (!Number.isInteger(misses) || misses < 0 || (contest && !info.contest)) return fail('invalid');
  const won = winGame(save, ctx, p.id, BEE_GAME, contest ? info.max : level);
  if (!won.ok) return won;
  const stars = beeStars(misses, contest ? C.contestWords : C.words), key = contest ? BEE_CONTEST_STAT : beeStarKey(level);
  const before = contest ? info.contestStars : info.stars[level - 1]!;
  if (stars > before) p.stats[key] = stars;
  // only a jar that was never full before brings its thing: `levelUp` is true once for each
  const due = won.value.levelUp ? C.prizes[won.value.level] : undefined, prize = due && itemDef(ctx, due) && owned(p, due) <= 0 ? due : null;
  if (prize) grantReward(save, ctx, p.id, { items: [{ item: prize, qty: 1 }] }, 'other', 'La abejita que deletrea');
  return ok({ ...won.value, contest, stars, before, opened: won.value.levelUp && won.value.best === info.max, prize });
}
