/** Shared pieces of the exercise generators. */
import type { ChoiceLike, Lang, McqQuestion, ProfileStage, Question } from '../../types';
import type { Rng } from '../../ctx';
import { LEARNING_CONFIG } from '../config';

/** What a generator knows about the pack it lives in. */
export interface GenContext {
  promptLang: Lang;
  targetLang: Lang;
  audience: ProfileStage | 'all';
}

export interface Fact { id: string }

/** One family of procedural exercises (see docs/LEARNING.md § Generators). */
export interface Generator<S> {
  /** Every fact, in teaching order. Finite and stable: ids are mastery keys. */
  facts(spec: S): Fact[];
  /** A concrete question for one fact (presentation varies with `rng`). Question id = "genId:factId". */
  make(spec: S, factId: string, rng: Rng, ctx: GenContext): Question;
  /** Short readable form for parents ("7 × 8", "3:45", "3/4"). */
  label(spec: S, factId: string): string;
}

/**
 * Build a multiple-choice question: the answer plus `count - 1` distractors taken first from
 * `mistakes` (in order, as common errors are the useful ones), then from `fallback()` until the
 * count is reached. Distractors are never equal to the answer nor to each other (compared by `key`).
 * Options are shuffled with `rng`.
 */
export function mcqFrom<T>(args: {
  answer: T;
  mistakes: T[];
  fallback: (attempt: number) => T | null;
  key: (v: T) => string;
  toChoice: (v: T) => ChoiceLike;
  rng: Rng;
  count?: number;
  /** Every other field of the question (id, prompt, visual, say…). */
  base: Omit<McqQuestion, 'type' | 'options' | 'answer'>;
}): McqQuestion {
  const count = args.count ?? LEARNING_CONFIG.generators.mcqOptions;
  const seen = new Set<string>([args.key(args.answer)]);
  const picked: T[] = [];
  // the two most typical mistakes first, the rest in random order
  const typical = args.mistakes.slice(0, 2);
  const others = args.rng.shuffle(args.mistakes.slice(2));
  for (const m of [...typical, ...others]) {
    if (picked.length >= count - 1) break;
    const k = args.key(m);
    if (seen.has(k)) continue;
    seen.add(k);
    picked.push(m);
  }
  for (let attempt = 0; picked.length < count - 1 && attempt < 500; attempt++) {
    const m = args.fallback(attempt);
    if (m === null) continue;
    const k = args.key(m);
    if (seen.has(k)) continue;
    seen.add(k);
    picked.push(m);
  }
  if (picked.length < count - 1) throw new Error(`generator could not find ${count - 1} distractors for ${args.base.id}`);
  const all = args.rng.shuffle([args.answer, ...picked]);
  const answer = all.findIndex(v => args.key(v) === args.key(args.answer));
  return { ...args.base, type: 'mcq', options: all.map(args.toChoice), answer };
}

/** Positive integers near `n`, for fallbacks: n±1, n±2, … (never n, never < min). */
export function nearInts(n: number, attempt: number, min = 0): number | null {
  const step = Math.floor(attempt / 2) + 1;
  const v = attempt % 2 === 0 ? n + step : n - step;
  return v >= min && v !== n ? v : null;
}

/** "47" → "74" (only when different and the same number of digits). */
export function swapDigits(n: number): number | null {
  const s = String(n);
  if (s.length !== 2 || s[0] === s[1]) return null;
  const v = Number(s[1] + s[0]);
  return s[1] === '0' ? null : v;
}

export function parseIntStrict(s: string): number {
  return /^-?\d+$/.test(s) ? Number(s) : NaN;
}

/** Invented names for tiny word problems (common, neutral). */
export const NAMES = ['Ana', 'Leo', 'Mía', 'Tomás', 'Dani', 'Beto', 'Lupe', 'Nico'];
