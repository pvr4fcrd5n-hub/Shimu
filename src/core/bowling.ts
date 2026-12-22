/**
 * Boliche de Cuarzo (docs/GAME_DESIGN.md "Boliche de Cuarzo"): Cuarzo rolls, ten pins, five turns. After the
 * rolls of a turn there is one question about what just happened on the lane, with three answers.
 *
 *  - A level is won with `CONFIG.bowling.pass` right answers; how many pins fall is only for joy. Ten levels for
 *    each style of play (`CONFIG.bowling.levels`): the small ones count, add and count by twos, fives and tens;
 *    the older one goes through the tables, fractions, decimals and percentages.
 *  - The wrong answers are the ones a child would give: one or two off, the ones that fell instead of the ones
 *    that stand, the neighbour in the table.
 *  - A question about what stands when nothing stands asks nothing (`easy`): the turn counts as right.
 *  - Levels, the daily prize and the boxes are those of the small games (`winGame`, id 'bowling').
 *
 * No save field of its own: `stats['game:bowling']` (level), `stats.bowls` (games won), `stats['bowl:ends']` (games
 * played to the end, won or not: what the story waits for), `stats['bowl:best']` (most pins in a game) and
 * `world.collected['game:bowling']` (the day the prize was paid).
 */
import { CONFIG } from './config';
import { fail, ok, type Ctx, type Result, type Rng } from './ctx';
import type { DayKey, Lang, Profile, ProfileId, ProfileStage, Reward, SaveFile } from './types';
import { getProfile } from './common';
import { BOWLS_WON_STAT, BOWL_GAME, gameInfo, winGame, type GameInfo, type GameResult } from './games';
import { stageOf } from './siblings';

const C = CONFIG.bowling;
export const PINS = 10;
export const BOWL_BEST_STAT = 'bowl:best', BOWL_ENDS_STAT = 'bowl:ends';

export type BowlLevel = (typeof C.levels)['peque'][number];
export type BowlKind = BowlLevel['ask'];
export const bowlLevel = (stage: ProfileStage, level: number): BowlLevel => { const l = C.levels[stage]; return l[Math.min(l.length, Math.max(1, Math.floor(level) || 1)) - 1]!; };

// ───────────────────────────── the questions ─────────────────────────────

/** What happened in a turn: how many fell with each roll, what a pin is worth, and the points of the turns before. */
export interface BowlTurn { fell: number[]; worth: number; before: number }
export const turnPins = (t: BowlTurn): number => Math.min(PINS, t.fell.reduce((a, b) => a + b, 0));
export const turnPoints = (t: BowlTurn): number => turnPins(t) * t.worth;

export interface BowlAsk {
  kind: BowlKind;
  /** What one has to know, over the question: "Cada bolo vale 2". */
  cap: string;
  prompt: string;
  lang: Lang;
  options: [string, string, string];
  right: 0 | 1 | 2;
  /** The question with its answer, for the list of what was missed: "10 − 7 = 3". */
  answer: string;
  /** How it is found, pin by pin: which pins, the number each one adds to, and what goes after it ("%"). Null: `help` says it. */
  count: { of: 'up' | 'down'; from: number; step: number; tail: string } | null;
  help: string;
  /** Nothing stands, and that is all it would ask: it counts as right. */
  easy: boolean;
}

const EN = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const pinsUpTo = (n: number): boolean => n >= 0 && n <= PINS;
const near = (n: number, by: readonly number[], keep: (n: number) => boolean): number[] => by.map(d => n + d).filter(keep);

/** "Cayeron 7", "Cayó 1", "No cayó ninguno". */
const fallen = (n: number): string => (n === 0 ? 'No cayó ninguno' : n === 1 ? 'Cayó 1' : `Cayeron ${n}`);
const go = (from: number, to: number): string => `De ${from} a ${to} ${to - from === 1 ? 'va' : 'van'} ${to - from}.`;
interface Draft { cap: string; prompt: string; lang?: Lang; good: string; bad: string[]; answer: string; count: BowlAsk['count']; help?: string; easy?: boolean }

const MAKERS: Record<BowlKind, (t: BowlTurn, rng: Rng, stage: ProfileStage) => Draft> = {
  left: t => {
    const n = turnPins(t), up = PINS - n;
    return { cap: 'Había 10 bolos', prompt: '¿Cuántos quedan de pie?', good: `${up}`, bad: [n, ...near(up, [1, -1, 2, -2, 3], pinsUpTo)].map(String), answer: `10 − ${n} = ${up}`, count: { of: 'up', from: 0, step: 1, tail: '' }, easy: up === 0 };
  },
  english: t => {
    const n = turnPins(t), up = PINS - n;
    return { cap: 'En inglés', prompt: 'How many are standing?', lang: 'en', good: EN[up]!, bad: [n, ...near(up, [1, -1, 2, -2, 3], pinsUpTo)].map(k => EN[k]!), answer: `${up} = ${EN[up]}`, count: { of: 'up', from: 0, step: 1, tail: '' }, easy: up === 0 };
  },
  sum: t => {
    const [a = 0, b = 0] = t.fell, n = turnPins(t);
    return { cap: t.fell.length > 1 ? `Primero ${a}, luego ${b}` : 'Un solo tiro', prompt: '¿Cuántos tiraste en total?', good: `${n}`, bad: [PINS - n, ...near(n, [1, -1, 2, -2, 3], pinsUpTo), Math.max(a, b)].map(String), answer: `${a} + ${b} = ${n}`, count: { of: 'down', from: 0, step: 1, tail: '' }, easy: n === PINS };
  },
  points: (t, _rng, stage) => {
    const n = turnPins(t), w = t.worth, v = n * w;
    const rows = near(n, [1, -1, 2, -2], pinsUpTo).map(k => k * w), cols = w === 10 || w === 5 ? [v + 5, v - 5] : [n * (w + 1), n * (w - 1)];
    return {
      cap: t.fell.length > 1 ? `Primero ${t.fell[0]}, luego ${t.fell[1]}. Cada bolo vale ${w}` : stage === 'peque' ? `Cada bolo vale ${w}` : n === 0 ? `${fallen(0)}. Cada bolo vale ${w}` : `${fallen(n)} y ${n === 1 ? 'vale' : 'cada uno vale'} ${w}`, prompt: '¿Cuántos puntos hiciste?', good: `${v}`,
      bad: [...rows.slice(0, 3), ...cols, n + w, (PINS - n) * w].filter(k => k >= 0).map(String), answer: `${n} × ${w} = ${v}`, count: { of: 'down', from: 0, step: w, tail: '' },
    };
  },
  so_far: t => {
    const v = turnPoints(t), sum = t.before + v, by = t.worth > 2 ? [t.worth, -t.worth, 10, -10, 2 * t.worth] : t.worth > 1 ? [2, -2, 10, -10, 4] : [1, -1, 2, -2, 10];
    return {
      cap: `Antes llevabas ${t.before}${t.worth > 1 ? `. Cada bolo vale ${t.worth}` : ''}`, prompt: '¿Cuántos puntos llevas ya?', good: `${sum}`,
      bad: near(sum, by, k => k >= 0).map(String), answer: `${t.before} + ${v} = ${sum}`, count: { of: 'down', from: t.before, step: t.worth, tail: '' },
    };
  },
  to_goal: t => {
    const sum = t.before + turnPoints(t), left = C.goal - sum, ten = Math.min(C.goal, Math.ceil(sum / 10) * 10);
    return {
      cap: `Ya llevas ${sum} ${sum === 1 ? 'punto' : 'puntos'}`, prompt: `¿Cuántos faltan para ${C.goal}?`, good: `${left}`, bad: near(left, [10, -10, 1, -1, 2, -2], k => k >= 0 && k <= C.goal).map(String), answer: `${C.goal} − ${sum} = ${left}`, count: null,
      help: ten > sum && ten < C.goal ? `${go(sum, ten)} ${go(ten, C.goal)}` : left ? go(sum, C.goal) : '¡Ya llegaste!',
    };
  },
  part: (t, rng) => {
    const n = turnPins(t), easy = n === PINS, ks = [PINS - n, ...near(n, [1, -1, 2, -2], k => k > 0 && k < PINS)].filter(k => k !== n);
    if (n > 0 && !easy && rng.chance(0.5)) {
      return { cap: `${fallen(n)} de 10`, prompt: '¿Cómo se escribe con punto decimal?', good: `0.${n}`, bad: [`0.0${n}`, `${n}.0`, ...ks.map(k => `0.${k}`)], answer: `${n}/10 = 0.${n}`, count: { of: 'down', from: 0, step: 0.1, tail: '' }, help: 'Cada bolo es un décimo: 0.1' };
    }
    return { cap: 'Son 10 bolos en total', prompt: '¿Qué fracción de los bolos cayó?', good: `${n}/10`, bad: [...(n > 0 && !easy ? [`10/${n}`, ...(n !== PINS - n ? [`${n}/${PINS - n}`] : [])] : []), ...ks.map(k => `${k}/10`)], answer: `${n} de 10 = ${n}/10${easy ? '' : ` = ${n ? `0.${n}` : 0}`}`, count: { of: 'down', from: 0, step: 1, tail: '/10' }, help: 'Cada bolo es 1/10', easy };
  },
  percent: (t, rng) => {
    const n = turnPins(t), up = PINS - n, what = rng.int(0, 2);
    if (what === 0) return MAKERS.points(t, rng, 'grande');
    const k = what === 1 ? n : up, other = PINS - k;
    return {
      cap: 'Los 10 bolos son el 100 %', prompt: what === 1 ? '¿Qué porcentaje cayó?' : '¿Qué porcentaje quedó de pie?', good: `${k * 10} %`,
      bad: [`${other * 10} %`, ...(k > 0 ? [`${k} %`] : []), ...near(k, [1, -1, 2, -2], pinsUpTo).map(q => `${q * 10} %`)], answer: `${k} de 10 = ${k * 10} %`, count: { of: what === 1 ? 'down' : 'up', from: 0, step: 10, tail: ' %' }, easy: up === 0,
    };
  },
};

/** The question of a turn. */
export function bowlAsk(stage: ProfileStage, level: number, turn: BowlTurn, rng: Rng): BowlAsk {
  const { ask } = bowlLevel(stage, level), d = MAKERS[ask](turn, rng, stage);
  const pool = [...new Set(d.bad)].filter(b => b !== d.good), bad = rng.shuffle(pool.slice(0, 5)).slice(0, 2);
  const right = rng.int(0, 2) as 0 | 1 | 2, options = [...bad];
  options.splice(right, 0, d.good);
  return { kind: ask, cap: d.cap, prompt: d.prompt, lang: d.lang ?? 'es', options: options as BowlAsk['options'], right, answer: d.answer, count: d.count, help: d.help ?? '', easy: !!d.easy };
}

/** What a pin is worth in each turn of a game: the level's own, or never the same twice in a row. */
export function bowlWorths(stage: ProfileStage, level: number, rng: Rng): number[] {
  const { worth } = bowlLevel(stage, level), out: number[] = [];
  while (out.length < C.turns) { const w = rng.pick(worth); if (worth.length === 1 || w !== out[out.length - 1]) out.push(w); }
  return out;
}

// ───────────────────────────── the prize ─────────────────────────────

export interface BowlingInfo {
  game: GameInfo<typeof BOWL_GAME>;
  stage: ProfileStage;
  daily: Reward;
  /** Games won ever, and the most pins of a game (0: none played). */
  wins: number;
  best: number;
}
const whole = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);

export function bowlingInfo(p: Profile, day: DayKey): BowlingInfo {
  return {
    game: gameInfo(p, day, BOWL_GAME), stage: stageOf(p), daily: { pearls: CONFIG.games.daily.pearls, xp: CONFIG.games.daily.xp },
    wins: whole(p.stats[BOWLS_WON_STAT]), best: Math.min(PINS * C.turns, whole(p.stats[BOWL_BEST_STAT])),
  };
}

export interface BowlEnd { level: number; /** Right answers of the five. */ right: number; /** Pins of the whole game. */ pins: number }
export interface BowlResult { won: boolean; /** Null when the level was not won. */ game: GameResult<typeof BOWL_GAME> | null; /** The most pins ever, and whether it is this game. */ best: number; record: boolean }

/** A game was played to its end. */
export function finishBowling(save: SaveFile, ctx: Ctx, profileId: ProfileId, end: BowlEnd): Result<BowlResult> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const { level, right, pins } = end, info = bowlingInfo(p, ctx.day), counts = (v: number, max: number): boolean => Number.isInteger(v) && v >= 0 && v <= max;
  if (!Number.isInteger(level) || level < 1 || level > info.game.level || !counts(right, C.turns) || !counts(pins, PINS * C.turns)) return fail('invalid');
  let game: BowlResult['game'] = null;
  if (right >= C.pass) {
    const r = winGame(save, ctx, profileId, BOWL_GAME, level);
    if (!r.ok) return r;
    game = r.value;
  }
  if (pins > info.best) p.stats[BOWL_BEST_STAT] = pins;
  p.stats[BOWL_ENDS_STAT] = (p.stats[BOWL_ENDS_STAT] ?? 0) + 1;
  return ok({ won: !!game, game, best: Math.max(info.best, pins), record: pins > info.best });
}
