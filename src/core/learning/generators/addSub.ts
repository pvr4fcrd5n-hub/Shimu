/**
 * add_sub: facts "A+B" (A, B ≥ 1, A + B ≤ max) and/or "A-B" (A ≤ max, 1 ≤ B ≤ A).
 * `carry: false` keeps only facts without carrying / borrowing. Forms: mcq, number pad,
 * missing number, tiny word problem (Spanish prompts).
 */
import type { GeneratorSpec, Question } from '../../types';
import { mcqFrom, nearInts, NAMES, parseIntStrict, swapDigits, type Generator } from './common';

export type AddSubSpec = Extract<GeneratorSpec, { kind: 'add_sub' }>;

function parse(factId: string): { a: number; b: number; op: '+' | '-' } {
  const m = /^(\d+)([+-])(\d+)$/.exec(factId);
  if (!m) throw new Error(`add_sub: bad fact id ${factId}`);
  return { a: parseIntStrict(m[1]), b: parseIntStrict(m[3]), op: m[2] as '+' | '-' };
}

const THINGS = [
  { sg: 'concha', pl: 'conchas', f: true }, { sg: 'mango', pl: 'mangos', f: false },
  { sg: 'flor', pl: 'flores', f: true }, { sg: 'pez', pl: 'peces', f: false },
];

export const addSub: Generator<AddSubSpec> = {
  facts(spec) {
    const out: { id: string }[] = [];
    const noCarry = spec.carry === false;
    if (spec.op === 'add' || spec.op === 'mixed') {
      for (let s = 2; s <= spec.max; s++) {
        for (let a = 1; a < s; a++) {
          const b = s - a;
          if (noCarry && (a % 10) + (b % 10) >= 10) continue;
          out.push({ id: `${a}+${b}` });
        }
      }
    }
    if (spec.op === 'sub' || spec.op === 'mixed') {
      for (let a = 2; a <= spec.max; a++) {
        for (let b = 1; b <= a; b++) {
          if (noCarry && (a % 10) < (b % 10)) continue;
          out.push({ id: `${a}-${b}` });
        }
      }
    }
    return out;
  },

  label(_spec, factId) {
    const { a, b, op } = parse(factId);
    return `${a} ${op === '+' ? '+' : '−'} ${b}`;
  },

  make(spec, factId, rng): Question {
    const { a, b, op } = parse(factId);
    const r = op === '+' ? a + b : a - b;
    const id = `${spec.id}:${factId}`;
    // shown with the school minus sign "−" (speechText reads it "menos")
    const sym = op === '+' ? '+' : '−';
    const expr = `${a} ${sym} ${b}`;
    const explain = `${expr} = ${r}`;
    const base = { id, lang: 'es' as const, explain, tags: ['cuentas'] };
    const variant = rng.int(0, 3);
    if (variant === 3) {
      // missing number
      const text = `${a} ${sym} ___ = ${r}`;
      return { ...base, type: 'number', prompt: `¿Qué número falta? ${text}`, answer: b };
    }
    if (variant === 2 && a >= 2 && b >= 1) {
      const name = rng.pick(NAMES);
      const t = rng.pick(THINGS);
      const cuantos = t.f ? 'Cuántas' : 'Cuántos';
      const prompt = op === '+'
        ? `${name} tiene ${a} ${t.pl} y encuentra ${b} más. ¿${cuantos} ${t.pl} tiene ahora?`
        : `${name} tiene ${a} ${t.pl} y regala ${b}. ¿${cuantos} ${t.pl} le quedan?`;
      // the unit next to the answer box agrees with the answer: "1 concha", "0 conchas", "5 conchas"
      return { ...base, type: 'number', prompt, answer: r, unit: r === 1 ? t.sg : t.pl, tags: ['cuentas', 'problema'] };
    }
    const prompt = `¿Cuánto es ${expr}?`;
    if (variant === 1) return { ...base, type: 'number', prompt, answer: r };
    const other = op === '+' ? Math.abs(a - b) : a + b;
    return mcqFrom({
      answer: r,
      mistakes: [r + 1, r - 1, other, r + 10, r - 10, swapDigits(r) ?? -1, r + 2, r - 2].filter(v => v >= 0 && v !== r),
      fallback: i => nearInts(r, i, 0),
      key: String, toChoice: String, rng,
      base: { ...base, prompt },
    });
  },
};
