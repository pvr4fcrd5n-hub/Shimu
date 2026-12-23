/**
 * Juegos de pensar (docs/GAME_DESIGN.md "Juegos de pensar"): three short thinking games with
 * Doctora Luna at her games table (Mesa de juegos), down the lane from the Observatorio.
 *
 *   parejas  memory: find the pairs (two pictures; on some levels a picture and its English word)
 *   luces    working memory: repeat the lanterns in the order they lit up
 *   patron   reasoning: "¿Qué sigue?", choose what completes the pattern
 *
 *  - Every game has `CONFIG.games.maxLevel` levels. A win at level N opens N + 1; a lost round
 *    costs nothing and is never told to core.
 *  - The first win of each game on a game day pays `CONFIG.games.daily`; clearing some levels for
 *    the first time pays a box. After that, playing is for the fun and the levels.
 *  - The rounds themselves live in the UI. This module deals them (pure, from an rng) and keeps
 *    the levels, so the puzzles can be tested: one right answer, never two.
 *
 * No save field of its own: the highest level cleared is `stats['game:<id>']`, the wins ever are
 * `stats.games` (`stats.hides` for Escondidas, `stats.maps` for Mapas del tesoro and `stats.geodes` for Geodas, which share
 * levels and rewards but not the table), and "paid today" is the per-day marker
 * `world.collected['game:<id>']`.
 */
import { CONFIG } from './config';
import { fail, ok, type Ctx, type Result, type Rng } from './ctx';
import type { Catalogs } from '../data/schema';
import type { DayKey, ItemId, Profile, ProfileId, Reward, SaveFile } from './types';
import { getProfile } from './common';
import { grantReward } from './economy';

export const GAME_IDS = ['parejas', 'luces', 'patron'] as const;
export type GameId = (typeof GAME_IDS)[number];
export const isGameId = (v: unknown): v is GameId => typeof v === 'string' && (GAME_IDS as readonly string[]).includes(v);

/** Escondidas (src/core/hide.ts) keeps its levels and its daily prize exactly like the thinking games. */
export const HIDE_GAME = 'hide';
/** So does Mapas del tesoro (src/core/maps.ts), whose levels also give a treasure the first time. */
export const MAPS_GAME = 'maps';
/** And Geodas (src/core/geodes.ts), which also counts gems and stars: it is won through `winGeodes`. */
export const GEODES_GAME = 'geodes';
/** And the Boliche de Cuarzo (src/core/bowling.ts). */
export const BOWL_GAME = 'bowling';
/** And the Puesto de Aguas Frescas (src/core/aguas.ts). */
export const AGUAS_GAME = 'aguas';
/** And la abejita que deletrea (src/core/bee.ts), which also counts stars: it is won through `winBee`. */
export const BEE_GAME = 'bee';
export type LevelGameId = GameId | typeof HIDE_GAME | typeof MAPS_GAME | typeof GEODES_GAME | typeof BOWL_GAME | typeof AGUAS_GAME | typeof BEE_GAME;
export const isLevelGameId = (v: unknown): v is LevelGameId => v === HIDE_GAME || v === MAPS_GAME || v === GEODES_GAME || v === BOWL_GAME || v === AGUAS_GAME || v === BEE_GAME || isGameId(v);

/** Saved keys. Never change their shape: saves hold them. */
export const gameKey = (id: LevelGameId): string => `game:${id}`;
export const GAMES_WON_STAT = 'games';
export const HIDES_WON_STAT = 'hides';
export const MAPS_WON_STAT = 'maps';
export const GEODES_WON_STAT = 'geodes';
export const BOWLS_WON_STAT = 'bowls';
export const AGUAS_WON_STAT = 'aguas';
export const BEES_WON_STAT = 'bee';

/** The level games that are not "Juegos de pensar": how each counts its wins and what it is called. */
const OTHER_GAMES: Partial<Record<LevelGameId, { won: string; name: string }>> = {
  [HIDE_GAME]: { won: HIDES_WON_STAT, name: 'Escondidas' },
  [MAPS_GAME]: { won: MAPS_WON_STAT, name: 'Mapas del tesoro' },
  [GEODES_GAME]: { won: GEODES_WON_STAT, name: 'Geodas' },
  [BOWL_GAME]: { won: BOWLS_WON_STAT, name: 'Boliche de Cuarzo' },
  [AGUAS_GAME]: { won: AGUAS_WON_STAT, name: 'Puesto de Aguas Frescas' },
  [BEE_GAME]: { won: BEES_WON_STAT, name: 'La abejita que deletrea' },
};

const clampLevel = (level: number): number => Math.min(CONFIG.games.maxLevel, Math.max(1, Math.floor(level) || 1));
const byLevel = <T>(table: readonly T[], level: number): T => table[Math.min(table.length, clampLevel(level)) - 1];

// ───────────────────────────── levels and rewards ─────────────────────────────

export interface GameInfo<I extends LevelGameId = GameId> {
  id: I;
  /** Highest level cleared (0: none yet). */
  best: number;
  /** The level a new round plays: the next one to clear, or the last one once all are cleared. */
  level: number;
  max: number;
  /** Today's reward of this game is already paid. */
  paidToday: boolean;
}

export function gameInfo<I extends LevelGameId>(p: Profile, day: DayKey, id: I): GameInfo<I> {
  const max = CONFIG.games.maxLevel;
  const raw = p.stats[gameKey(id)];
  const best = Math.min(max, Math.max(0, Math.floor(typeof raw === 'number' && Number.isFinite(raw) ? raw : 0)));
  return { id, best, level: Math.min(max, best + 1), max, paidToday: p.world.collected[gameKey(id)] === day };
}

export interface GameResult<I extends LevelGameId = GameId> {
  id: I;
  level: number;
  /** Highest level cleared after this win. */
  best: number;
  /** This level was cleared for the first time. */
  levelUp: boolean;
  /** The level a new round plays now. */
  next: number;
  /** Exactly what was paid (empty when today's reward was already paid and no box was due). */
  reward: Reward;
}

/**
 * A round of `id` at `level` was won. `invalid` for an unknown game or a level the player has not
 * reached (only levels 1 … best + 1 can be played). Replaying a cleared level is fine: it pays
 * today's reward if it is still due, never a second box.
 */
export function winGame<I extends LevelGameId>(save: SaveFile, ctx: Ctx, profileId: ProfileId, id: I, level: number): Result<GameResult<I>> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  if (!isLevelGameId(id)) return fail('invalid');
  const info = gameInfo(p, ctx.day, id);
  if (!Number.isInteger(level) || level < 1 || level > info.level) return fail('invalid');
  // every check before the first write: a failed action must leave the save as it was
  const levelUp = level > info.best;
  const reward: Reward = {};
  if (!info.paidToday) {
    reward.pearls = CONFIG.games.daily.pearls;
    reward.xp = CONFIG.games.daily.xp;
  }
  if (levelUp) {
    const boxes = CONFIG.games.levelBoxes[level];
    if (boxes?.length) reward.boxes = boxes.slice();
    const treasure = id === MAPS_GAME ? CONFIG.maps.treasures[level - 1] : undefined;
    if (treasure) reward.items = [{ item: treasure, qty: 1 }];
  }
  if (levelUp) p.stats[gameKey(id)] = level;
  p.world.collected[gameKey(id)] = ctx.day;
  const other = OTHER_GAMES[id as LevelGameId], won = other?.won ?? GAMES_WON_STAT;
  p.stats[won] = (p.stats[won] ?? 0) + 1;
  const paid = Object.keys(reward).length ? grantReward(save, ctx, p.id, reward, 'other', other?.name ?? 'Juegos de pensar') : null;
  const best = Math.max(info.best, level);
  return ok({
    id, level, best, levelUp, next: Math.min(CONFIG.games.maxLevel, best + 1),
    reward: paid ? (paid.ok ? paid.value : reward) : {},
  });
}

// ───────────────────────────── Parejas (memory) ─────────────────────────────

export interface ParejasCard {
  /** Cards with the same `pair` go together. */
  pair: number;
  item: ItemId;
  /** What the card shows: the item's picture, or its English word. */
  face: 'pic' | 'word';
}

export interface ParejasDeck {
  pairs: number;
  /** Every pair is a picture and its English word (otherwise two pictures). */
  words: boolean;
  /** Shuffled: `pairs` × 2 cards. */
  cards: ParejasCard[];
}

/**
 * The finds a deck can use (things the player meets on the islands, each with its English word),
 * in a stable order. With `words`, only short words and never two finds with the same word.
 */
export function parejasPool(data: Catalogs, words: boolean): ItemId[] {
  const seen = new Set<string>();
  const out: ItemId[] = [];
  for (const id of Object.keys(data.items).sort()) {
    const f = data.items[id]?.find;
    if (!f || !f.english || f.tag === 'constelacion') continue;
    if (words) {
      const w = f.english.trim().toLowerCase();
      if (w.length > CONFIG.games.parejas.wordMax || seen.has(w)) continue;
      seen.add(w);
    }
    out.push(id);
  }
  return out;
}

export function parejasDeck(level: number, rng: Rng, data: Catalogs): ParejasDeck {
  const want = byLevel(CONFIG.games.parejas.pairs, level);
  const words = byLevel(CONFIG.games.parejas.words, level);
  const picked = rng.shuffle(parejasPool(data, words)).slice(0, want);
  const cards: ParejasCard[] = [];
  picked.forEach((item: ItemId, pair: number) => {
    cards.push({ pair, item, face: 'pic' }, { pair, item, face: words ? 'word' : 'pic' });
  });
  return { pairs: picked.length, words, cards: rng.shuffle(cards) };
}

// ───────────────────────────── Luces de Lumi (sequence) ─────────────────────────────

export interface LucesRound {
  /** Lanterns on screen (their indices are 0 … lamps - 1). */
  lamps: number;
  /** The whole sequence. */
  sequence: number[];
  /** How many lights each part of the round shows, growing; the last part is the whole sequence. */
  steps: number[];
  /** Pace of the show: ms per light. */
  stepMs: number;
  /** Mistakes forgiven in the round. */
  lives: number;
}

export function lucesRound(level: number, rng: Rng): LucesRound {
  const c = CONFIG.games.luces;
  const lamps = byLevel(c.lamps, level);
  const length = byLevel(c.length, level);
  const sequence: number[] = [];
  while (sequence.length < length) {
    const n = rng.int(0, lamps - 1);
    const k = sequence.length;
    // the same lantern twice in a row is rare, three times never
    if (k >= 1 && sequence[k - 1] === n && ((k >= 2 && sequence[k - 2] === n) || rng.chance(0.65))) continue;
    sequence.push(n);
  }
  const steps: number[] = [];
  for (let n = Math.max(2, length - c.grow); n <= length; n++) steps.push(n);
  return { lamps, sequence, steps, stepMs: byLevel(c.stepMs, level), lives: c.lives };
}

// ───────────────────────────── ¿Qué sigue? (patterns) ─────────────────────────────

export const SHAPES = ['circle', 'square', 'triangle', 'star', 'heart', 'moon', 'drop', 'leaf'] as const;
export type ShapeId = (typeof SHAPES)[number];
export const TOKEN_COLORS = ['berry', 'honey', 'leaf', 'teal', 'violet', 'coral'] as const;
export type TokenColor = (typeof TOKEN_COLORS)[number];

/** One piece of a pattern row: a coloured shape (size 1 small, 2 normal, 3 big) or a number. */
export type Token =
  | { kind: 'shape'; shape: ShapeId; color: TokenColor; size: 1 | 2 | 3 }
  | { kind: 'num'; n: number };

export const tokenKey = (t: Token): string => (t.kind === 'num' ? `n${t.n}` : `${t.shape}-${t.color}-${t.size}`);

/**
 * The rule behind a puzzle:
 *   repeat  a unit of shapes repeats (AB, AAB, ABAC…)       size    one shape, its sizes repeat
 *   two     shapes repeat every 2, colours every 3           step    add (or take away) the same number
 *   double  each number is twice the one before              grow    the jump grows by one each time
 *   weave   two rows of numbers, taking turns                updown  up by one number, down by another
 *   square  1, 4, 9, 16… (the jumps are the odd numbers)
 */
export type PatternRule = 'repeat' | 'size' | 'two' | 'step' | 'double' | 'grow' | 'weave' | 'updown' | 'square';

export interface PatternPuzzle {
  rule: PatternRule;
  /** The row in order; `null` is the hole (exactly one). */
  row: (Token | null)[];
  answer: Token;
  /** Shuffled, all different, with `answer` among them exactly once. */
  options: Token[];
}

const shape = (s: ShapeId, color: TokenColor, size: 1 | 2 | 3 = 2): Token => ({ kind: 'shape', shape: s, color, size });
const num = (n: number): Token => ({ kind: 'num', n });

/** `k` shapes that differ in shape AND colour (so colour is never the only clue). */
function palette(rng: Rng, k: number): Token[] {
  const shapes = rng.shuffle(SHAPES);
  const colors = rng.shuffle(TOKEN_COLORS);
  return Array.from({ length: k }, (_, i) => shape(shapes[i % shapes.length], colors[i % colors.length]));
}

/** Cut the hole and deal the choices: the answer, then `wrong` in order, then `spare(i)` until there are `count`. */
function puzzle(rule: PatternRule, full: Token[], hole: number, wrong: Token[], count: number, rng: Rng, spare: (i: number) => Token): PatternPuzzle {
  const answer = full[hole];
  const seen = new Set([tokenKey(answer)]);
  const options: Token[] = [answer];
  const add = (t: Token): void => {
    if (options.length >= count || (t.kind === 'num' && t.n < 0)) return;
    const k = tokenKey(t);
    if (seen.has(k)) return;
    seen.add(k);
    options.push(t);
  };
  wrong.forEach(add);
  for (let i = 0; options.length < count && i < 64; i++) add(spare(i));
  return { rule, row: full.map((t, i) => (i === hole ? null : t)), answer, options: rng.shuffle(options) };
}

const NEAR = [1, -1, 2, -2, 3, 10, -3, 4, 5, -10, 6, 7];
const nearNumber = (n: number) => (i: number): Token => num(n + NEAR[i % NEAR.length] + Math.floor(i / NEAR.length) * 11);

/** Where the hole goes in a row of `len` built from a unit of `k`: the end, or inside (never in the first unit, never last). */
type Hole = 'end' | 'mid';

/** A row made of `unit` again and again, long enough to show the unit at least twice besides the hole. */
function unitRow(unit: Token[], where: Hole, rng: Rng): { full: Token[]; hole: number } {
  const k = unit.length;
  if (where === 'end') {
    const len = Math.min(10, k * (k <= 2 ? 3 : 2) + rng.int(1, k));
    return { full: Array.from({ length: len }, (_, i) => unit[i % k]), hole: len - 1 };
  }
  const len = Math.min(10, k * 3);
  return { full: Array.from({ length: len }, (_, i) => unit[i % k]), hole: rng.int(k, len - 2) };
}

/** `template` spells the unit: 'AB', 'AAB', 'ABAC'… (each letter a different shape). */
function repeatPuzzle(template: string, where: Hole, count: number, rng: Rng): PatternPuzzle {
  const letters = [...new Set(template)];
  const pal = palette(rng, letters.length + 2);
  const unit = [...template].map(ch => pal[letters.indexOf(ch)]);
  const { full, hole } = unitRow(unit, where, rng);
  const others = pal.filter(t => tokenKey(t) !== tokenKey(full[hole]));
  return puzzle('repeat', full, hole, others, count, rng, i => others[i % others.length]);
}

/** One shape whose sizes repeat: [1, 3] small big small big, [1, 2, 3] growing again and again. */
function sizePuzzle(sizes: (1 | 2 | 3)[], where: Hole, count: number, rng: Rng): PatternPuzzle {
  const [base, other] = palette(rng, 2) as Extract<Token, { kind: 'shape' }>[];
  const unit = sizes.map(s => shape(base.shape, base.color, s));
  const { full, hole } = unitRow(unit, where, rng);
  const all = ([1, 2, 3] as const).map(s => shape(base.shape, base.color, s));
  const answer = full[hole] as Extract<Token, { kind: 'shape' }>;
  return puzzle('size', full, hole, all, count, rng, () => shape(other.shape, other.color, answer.size));
}

/** Colours that are easy to tell apart, for the puzzles where colour is the clue. */
const CLEAR_COLORS: readonly TokenColor[] = ['honey', 'leaf', 'teal', 'berry'];

/** Two rules at once: the shapes repeat every 2, the colours every 3. */
function twoPuzzle(where: Hole, count: number, rng: Rng): PatternPuzzle {
  const shapes = rng.shuffle(SHAPES).slice(0, 2);
  const colors = rng.shuffle(CLEAR_COLORS).slice(0, 3);
  const len = where === 'end' ? 7 : 8;
  const full = Array.from({ length: len }, (_, i) => shape(shapes[i % 2], colors[i % 3]));
  const hole = where === 'end' ? len - 1 : rng.int(3, len - 2);
  const s = shapes[hole % 2], s2 = shapes[(hole + 1) % 2];
  const c = colors[hole % 3], c2 = colors[(hole + 1) % 3], c3 = colors[(hole + 2) % 3];
  return puzzle('two', full, hole, [shape(s, c2), shape(s2, c), shape(s2, c3), shape(s, c3), shape(s2, c2)], count, rng, () => shape(s2, c2));
}

/** A row of numbers from a rule; the hole is the last one, or (with `anywhere`) any but the first two. */
function numberPuzzle(rule: PatternRule, values: number[], wrong: number[], anywhere: boolean, count: number, rng: Rng): PatternPuzzle {
  const hole = anywhere ? rng.int(2, values.length - 1) : values.length - 1;
  const answer = values[hole];
  return puzzle(rule, values.map(num), hole, wrong.map(num), count, rng, nearNumber(answer));
}

function stepPuzzle(start: number, d: number, anywhere: boolean, count: number, rng: Rng): PatternPuzzle {
  const values = Array.from({ length: 5 }, (_, i) => start + i * d);
  const hole = anywhere ? rng.int(2, 4) : 4;
  const a = values[hole];
  // the usual slips: one step too many, the number before again, off by one
  return puzzle('step', values.map(num), hole, [a + d, a - d, a + 1, a - 1].map(num), count, rng, nearNumber(a));
}

function doublePuzzle(a: number, count: number, rng: Rng): PatternPuzzle {
  const v = Array.from({ length: 6 }, (_, i) => a * 2 ** i);
  // the slip: adding the last jump again instead of doubling
  return numberPuzzle('double', v, [v[4] + (v[4] - v[3]), v[5] - 2 * a, v[5] + 2 * a], false, count, rng);
}

function growPuzzle(start: number, firstJump: number, count: number, rng: Rng): PatternPuzzle {
  const v = [start];
  for (let i = 0; i < 5; i++) v.push(v[i] + firstJump + i);
  // the slip: the last jump again
  return numberPuzzle('grow', v, [v[4] + (v[4] - v[3]), v[5] + 1, v[5] - 1], false, count, rng);
}

/** a, b, a+da, b+db, a+2da, b+2db… (`len` numbers; the hole is the last). */
function weavePuzzle(a: number, da: number, b: number, db: number, len: number, count: number, rng: Rng): PatternPuzzle {
  const v = Array.from({ length: len }, (_, i) => (i % 2 === 0 ? a + (i / 2) * da : b + ((i - 1) / 2) * db));
  const last = len - 1;
  const mine = last % 2 === 0 ? da : db;
  // the slips: going on with the other row, or stepping from the number just before
  const other = last % 2 === 0 ? b + (last / 2) * db : a + ((last + 1) / 2) * da;
  return numberPuzzle('weave', v, [other, v[last - 1] + mine, v[last] + 1, v[last] - 1], false, count, rng);
}

/** Up by `u`, down by `d`, again and again (u > d, so the row climbs). */
function updownPuzzle(start: number, u: number, d: number, count: number, rng: Rng): PatternPuzzle {
  const v = [start];
  for (let i = 0; i < 6; i++) v.push(v[i] + (i % 2 === 0 ? u : -d));
  // six jumps: the last one goes down; the slip is going up again
  return numberPuzzle('updown', v, [v[5] + u, v[6] + 1, v[6] - 1], false, count, rng);
}

function squarePuzzle(from: number, count: number, rng: Rng): PatternPuzzle {
  const v = Array.from({ length: 5 }, (_, i) => (from + i) ** 2);
  return numberPuzzle('square', v, [v[3] + (v[3] - v[2]), v[4] + 1, v[4] - 1, v[4] + 2], false, count, rng);
}

type Maker = (count: number, rng: Rng) => PatternPuzzle;
const oneOf = <T>(rng: Rng, ...xs: T[]): T => rng.pick(xs);

/** What each level asks. Levels 1–4 are shapes; from 5 on, numbers come in (and stay within second-grade sums until 7). */
const LEVELS: Maker[][] = [
  /* 1 */ [(n, r) => repeatPuzzle('AB', 'end', n, r)],
  /* 2 */ [(n, r) => repeatPuzzle('ABC', 'end', n, r), (n, r) => repeatPuzzle('AAB', 'end', n, r)],
  /* 3 */ [
    (n, r) => repeatPuzzle(oneOf(r, 'ABB', 'AABB', 'ABAC'), 'end', n, r),
    (n, r) => sizePuzzle([1, 3], 'end', n, r),
    (n, r) => repeatPuzzle('ABC', 'mid', n, r),
  ],
  /* 4 */ [
    (n, r) => repeatPuzzle(oneOf(r, 'AAB', 'ABB', 'ABCD'), 'mid', n, r),
    (n, r) => sizePuzzle([1, 2, 3], 'end', n, r),
    (n, r) => twoPuzzle('end', n, r),
  ],
  /* 5 */ [
    (n, r) => stepPuzzle(r.int(1, 9), oneOf(r, 1, 2), false, n, r),
    (n, r) => stepPuzzle(r.int(1, 9), 2, false, n, r),
    (n, r) => twoPuzzle('mid', n, r),
  ],
  /* 6 */ [
    (n, r) => stepPuzzle(5 * r.int(1, 4), 5, false, n, r),
    (n, r) => stepPuzzle(10 * r.int(1, 4), 10, false, n, r),
    (n, r) => stepPuzzle(r.int(12, 30), oneOf(r, -1, -2), false, n, r),
  ],
  /* 7 */ [
    (n, r) => stepPuzzle(r.int(1, 10), oneOf(r, 3, 4), true, n, r),
    (n, r) => stepPuzzle(10 * r.int(6, 10), oneOf(r, -5, -10), true, n, r),
    (n, r) => stepPuzzle(r.int(2, 20), oneOf(r, 2, 5, 10), true, n, r),
  ],
  /* 8 */ [
    (n, r) => doublePuzzle(oneOf(r, 1, 2), n, r),
    (n, r) => weavePuzzle(r.int(1, 3), 1, 10, 10, oneOf(r, 6, 7), n, r),
    (n, r) => stepPuzzle(r.int(1, 9), oneOf(r, 6, 7, 8, 9), false, n, r),
  ],
  /* 9 */ [
    (n, r) => growPuzzle(r.int(1, 3), 1, n, r),
    (n, r) => updownPuzzle(r.int(1, 9), oneOf(r, 3, 4), oneOf(r, 1, 2), n, r),
    (n, r) => stepPuzzle(r.int(1, 9), oneOf(r, 11, 12, 15, 25), true, n, r),
  ],
  /* 10 */ [
    (n, r) => squarePuzzle(oneOf(r, 1, 2), n, r),
    (n, r) => weavePuzzle(2 * r.int(1, 3), oneOf(r, 2, 3), r.int(18, 24), oneOf(r, -1, -2), 7, n, r),
    (n, r) => growPuzzle(r.int(2, 9), 2, n, r),
    (n, r) => doublePuzzle(oneOf(r, 3, 5), n, r),
  ],
];

const rowKey = (p: PatternPuzzle): string => p.row.map(t => (t ? tokenKey(t) : '?')).join(' ');

/** The puzzles of one round at `level`: every kind the level has takes its turn, and no row comes twice. */
export function patronRound(level: number, rng: Rng): PatternPuzzle[] {
  const makers = byLevel(LEVELS, level);
  const count = byLevel(CONFIG.games.patron.options, level);
  const out: PatternPuzzle[] = [];
  const seen = new Set<string>();
  let order: Maker[] = [];
  for (let tries = 0; out.length < CONFIG.games.patron.puzzles && tries < 200; tries++) {
    if (!order.length) order = rng.shuffle(makers);
    const p = (order.pop() as Maker)(count, rng);
    const k = rowKey(p);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(p);
  }
  return out;
}
