/**
 * series: counting on by `step` ("de 5 en 5"). A fact is a start s (id "45"); its series is
 * s, s+step, s+2·step, s+3·step, all ≤ max. A fixed selection of LEARNING_CONFIG.generators.seriesFacts
 * starts seeded from (step, max): the first third on multiples of the step (the very first at 0),
 * the rest on other numbers spread over the whole range. Forms: the next number, a missing number,
 * or "¿De cuánto en cuánto avanza?".
 */
import type { GeneratorSpec, Question } from '../../types';
import type { Rng } from '../../ctx';
import { createRng, seedFrom } from '../../util/rng';
import { LEARNING_CONFIG } from '../config';
import { mcqFrom, nearInts, parseIntStrict, type Generator } from './common';

export type SeriesSpec = Extract<GeneratorSpec, { kind: 'series' }>;

function parse(factId: string): number {
  const s = parseIntStrict(factId);
  if (!(s >= 0)) throw new Error(`series: bad fact id ${factId}`);
  return s;
}

const cache = new Map<string, { id: string }[]>();

function selectStarts(step: number, max: number): { id: string }[] {
  const key = `${step}|${max}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const rng = createRng(seedFrom('series', step, max));
  const want = LEARNING_CONFIG.generators.seriesFacts;
  const last = max - 3 * step;
  const mult: number[] = [], other: number[] = [];
  for (let s = 0; s <= last; s++) (s % step === 0 ? mult : other).push(s);
  let starts: number[];
  if (last + 1 <= want) {
    starts = [0, ...rng.shuffle(mult.slice(1)), ...rng.shuffle(other)];
  } else {
    const nMult = Math.min(mult.length, Math.ceil(want / 3));
    const nOther = want - nMult;
    // one start in each of nOther equal bands of 0..last, so they cover the whole range
    const used = new Set<number>();
    const rest: number[] = [];
    for (let i = 0; i < nOther; i++) {
      const from = Math.floor((i * (last + 1)) / nOther), to = Math.floor(((i + 1) * (last + 1)) / nOther) - 1;
      let pool = other.filter(s => s >= from && s <= to && !used.has(s));
      if (pool.length === 0) pool = other.filter(s => !used.has(s));
      const s = rng.pick(pool);
      used.add(s);
      rest.push(s);
    }
    starts = [0, ...rng.shuffle(mult.slice(1)).slice(0, nMult - 1), ...rng.shuffle(rest)];
  }
  const out = starts.map(s => ({ id: String(s) }));
  cache.set(key, out);
  return out;
}

export const series: Generator<SeriesSpec> = {
  facts(spec) {
    return selectStarts(spec.step, spec.max).slice();
  },

  label(spec, factId) {
    return `de ${spec.step} en ${spec.step} desde ${parse(factId)}`;
  },

  make(spec, factId, rng: Rng): Question {
    const step = spec.step;
    const s = parse(factId);
    const terms = [s, s + step, s + 2 * step, s + 3 * step];
    const id = `${spec.id}:${factId}`;
    const base = { id, lang: 'es' as const, explain: `${terms.join(', ')}: avanza de ${step} en ${step}.`, tags: ['series'] };
    const form = rng.int(0, 2);
    if (form === 2) {
      const hint = 'Mira cuánto aumenta de un número al siguiente.';
      return mcqFrom({
        answer: step,
        mistakes: [step + 1, step - 1, 2, 3, 4, 5, 10].filter(v => v >= 1 && v !== step),
        fallback: i => nearInts(step, i, 1),
        key: String, toChoice: (v: number) => `De ${v} en ${v}`, rng,
        base: { ...base, prompt: '¿De cuánto en cuánto avanza?', visual: { kind: 'text', value: terms.join(', ') }, hint },
      });
    }
    // the blank: the last number, or the 2nd or 3rd
    const pos = form === 0 ? 3 : rng.int(1, 2);
    const answer = terms[pos];
    const shown = terms.map((t, i) => (i === pos ? '___' : String(t))).join(', ');
    const q = form === 0
      ? { ...base, prompt: `Cuenta de ${step} en ${step}. ¿Qué número sigue?`, visual: { kind: 'text' as const, value: shown }, hint: `Suma ${step} al último número.` }
      : { ...base, prompt: '¿Qué número falta?', visual: { kind: 'text' as const, value: shown }, hint: 'Mira cuánto aumenta de un número al siguiente.' };
    if (rng.chance(0.5)) return { ...q, type: 'number', answer };
    const mistakes = [terms[pos - 1] + 1, answer + 1, answer - 1, ...(step !== 10 ? [answer + 10] : []), answer + step];
    return mcqFrom({
      answer,
      mistakes: mistakes.filter(v => v >= 0 && v !== answer),
      fallback: i => nearInts(answer, i, 0),
      key: String, toChoice: String, rng,
      base: q,
    });
  },
};
