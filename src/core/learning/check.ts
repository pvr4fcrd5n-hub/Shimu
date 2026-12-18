/**
 * Answer checking. Answers always come in the question's ORIGINAL order (use the helpers of
 * present.ts to map what the child tapped back to it). Choices are exact; typed text is forgiving
 * (see words.normalizeText); a wrong-shaped answer is simply not right, never an exception.
 *
 * Answer shapes by type:
 *  mcq: number (option index) · tf: boolean · match: number[] (for each left index, the right index) ·
 *  order: string[] (tokens in the chosen order) · fill: string[] (one per blank) · spell: string ·
 *  number: number (or a typed string: digits, "1,000", number words) ·
 *  sort: number[] (for each item in groups-flattened order, the chosen group index) · memory: true.
 */
import type { Question } from '../types';
import type { Checked } from './api';
import { accentsCount } from './validate';
import { normalizeText, parseNumberAnswer, typedMatches } from './words';

export interface CheckResult extends Checked {
  /** Right letters but missing or wrong Spanish accents on an item tagged "acentos". */
  accentMiss?: boolean;
  /** Short Spanish feedback beyond right/wrong (e.g. about accents), when there is something to say. */
  feedback?: string;
}

const isIntArray = (v: unknown, len: number): v is number[] =>
  Array.isArray(v) && v.length === len && v.every(x => Number.isInteger(x));

/**
 * Compare a typed text with accepted answers (see words.typedMatches: case, spaces, apostrophes and
 * a trailing period never matter; Spanish accents may be left out unless `keepAccents`).
 */
export function matchTyped(input: unknown, accepted: readonly string[], keepAccents: boolean): { ok: boolean; accentMiss: boolean } {
  if (typeof input !== 'string' && typeof input !== 'number') return { ok: false, accentMiss: false };
  const s = String(input);
  if (accepted.some(a => typedMatches(s, a, keepAccents))) return { ok: true, accentMiss: false };
  // the letters are right and only the accents differ (said only where accents count)
  const loose = keepAccents && accepted.some(a => normalizeText(a) === normalizeText(s));
  return { ok: false, accentMiss: loose };
}

/** The canonical right answer of a question, in the same shape checkAnswer takes. */
export function correctAnswer(q: Question): unknown {
  switch (q.type) {
    case 'mcq': return q.answer;
    case 'tf': return q.answer;
    case 'match': return q.pairs.map((_, i) => i);
    case 'order': return q.tokens.slice();
    case 'fill': return q.answers.map(a => a[0]);
    case 'spell': return q.word;
    case 'number': return q.answer;
    case 'sort': return q.groups.flatMap((g, gi) => g.items.map(() => gi));
    case 'memory': return true;
  }
}

export function checkAnswer(q: Question, answer: unknown): CheckResult {
  try {
    return check(q, answer);
  } catch {
    return { ok: false, correct: safeCorrect(q) };
  }
}

function safeCorrect(q: Question): unknown {
  try { return correctAnswer(q); } catch { return null; }
}

function check(q: Question, answer: unknown): CheckResult {
  const correct = correctAnswer(q);
  const keep = accentsCount(q.tags);
  switch (q.type) {
    case 'mcq':
      return { ok: Number.isInteger(answer) && answer === q.answer, correct };
    case 'tf':
      return { ok: typeof answer === 'boolean' && answer === q.answer, correct };
    case 'match':
      return { ok: isIntArray(answer, q.pairs.length) && answer.every((v, i) => v === i), correct };
    case 'order': {
      if (!Array.isArray(answer) || answer.length !== q.tokens.length || !answer.every(t => typeof t === 'string')) return { ok: false, correct };
      return { ok: answer.every((t, i) => normalizeText(t, true) === normalizeText(q.tokens[i], true)), correct };
    }
    case 'fill': {
      if (!Array.isArray(answer) || answer.length !== q.answers.length) return { ok: false, correct };
      let ok = true, accentMiss = false;
      answer.forEach((a, i) => {
        const r = matchTyped(a, q.answers[i], keep);
        if (!r.ok) ok = false;
        if (r.accentMiss) accentMiss = true;
      });
      return withAccent({ ok, correct }, !ok && accentMiss, correct);
    }
    case 'spell': {
      const r = matchTyped(answer, [q.word], keep);
      return withAccent({ ok: r.ok, correct }, r.accentMiss, correct);
    }
    case 'number': {
      const n = parseNumberAnswer(answer);
      return { ok: n !== null && Math.abs(n - q.answer) < 1e-9, correct };
    }
    case 'sort': {
      const want = correct as number[];
      return { ok: isIntArray(answer, want.length) && answer.every((v, i) => v === want[i]), correct };
    }
    case 'memory':
      return { ok: answer === true, correct };
  }
}

function withAccent(r: CheckResult, accentMiss: boolean, correct: unknown): CheckResult {
  if (!accentMiss) return r;
  const shown = Array.isArray(correct) ? correct.join(', ') : String(correct);
  return { ...r, accentMiss: true, feedback: `¡Casi! Fíjate en los acentos: se escribe «${shown}».` };
}
