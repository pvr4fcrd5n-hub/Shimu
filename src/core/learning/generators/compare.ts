/**
 * compare: a fixed selection of LEARNING_CONFIG.generators.compareFacts pairs "A-B" with A, B ≤ max,
 * chosen with a seed made from `max` (stable while `max` stays the same). The selection mixes
 * tricky pairs (swapped digits 47/74, same first digit, different number of digits) and a couple
 * of equal pairs. Forms: pick the sign (<, >, =) or pick the bigger / smaller number.
 */
import type { GeneratorSpec, Question } from '../../types';
import { createRng, seedFrom } from '../../util/rng';
import { LEARNING_CONFIG } from '../config';
import { formatNumber } from '../words';
import { mcqFrom, parseIntStrict, type Generator } from './common';

export type CompareSpec = Extract<GeneratorSpec, { kind: 'compare' }>;

function parse(factId: string): [number, number] {
  const m = /^(\d+)-(\d+)$/.exec(factId);
  if (!m) throw new Error(`compare: bad fact id ${factId}`);
  return [parseIntStrict(m[1]), parseIntStrict(m[2])];
}

const cache = new Map<number, { id: string }[]>();

function selectPairs(max: number): { id: string }[] {
  const hit = cache.get(max);
  if (hit) return hit;
  const rng = createRng(seedFrom('compare', max));
  const want = LEARNING_CONFIG.generators.compareFacts;
  const ids = new Set<string>();
  const out: { id: string }[] = [];
  const add = (a: number, b: number) => {
    if (a < 0 || b < 0 || a > max || b > max) return;
    const id = `${a}-${b}`;
    if (ids.has(id)) return;
    ids.add(id);
    out.push({ id });
  };
  const equal = Math.max(1, Math.round(want / 15));
  for (let guard = 0; out.length < want && guard < 10000; guard++) {
    const kind = guard < equal ? 0 : rng.int(1, 4);
    const a = rng.int(1, max);
    if (kind === 0) { add(a, a); continue; }
    if (kind === 1 && a >= 12) {
      // swapped digits: 47 / 74, 305 / 503
      const s = String(a);
      const rev = Number(s.split('').reverse().join(''));
      if (rev !== a && String(rev).length === s.length) { add(a, rev); continue; }
    }
    if (kind === 2 && a >= 10) {
      // same first digit
      const p = 10 ** (String(a).length - 1);
      const b = Math.floor(a / p) * p + rng.int(0, p - 1);
      if (b !== a) { add(a, b); continue; }
    }
    if (kind === 3 && a >= 10) {
      // fewer digits but bigger first digit: 9 / 41, 87 / 120
      const p = 10 ** (String(a).length - 1);
      const b = rng.int(Math.max(1, Math.floor(p / 10)), p - 1);
      if (b !== a) { add(b, a); continue; }
    }
    const b = rng.int(1, max);
    if (b !== a) add(a, b);
  }
  cache.set(max, out);
  return out;
}

export const compare: Generator<CompareSpec> = {
  facts(spec) {
    return selectPairs(spec.max).slice();
  },

  label(_spec, factId) {
    const [a, b] = parse(factId);
    return `${formatNumber(a)} y ${formatNumber(b)}`;
  },

  make(spec, factId, rng): Question {
    const [a, b] = parse(factId);
    const id = `${spec.id}:${factId}`;
    const sign = a < b ? '<' : a > b ? '>' : '=';
    // numbers are shown the Mexican way (19,704), like the authored items of the same skill
    const A = formatNumber(a), B = formatNumber(b);
    const hi = formatNumber(Math.max(a, b)), lo = formatNumber(Math.min(a, b));
    const explain = a === b ? `${A} = ${B}: son iguales.` : `${A} ${sign} ${B}: ${hi} es mayor que ${lo}.`;
    const tags = ['comparar'];
    if (a === b || rng.chance(0.5)) {
      const signs = ['<', '>', '='];
      return mcqFrom({
        answer: sign, mistakes: signs.filter(s => s !== sign), fallback: () => null,
        key: String, toChoice: String, rng, count: 3,
        base: { id, prompt: `¿Qué signo va en el espacio? ${A} ___ ${B}`, lang: 'es', explain, tags },
      });
    }
    const bigger = rng.chance(0.5);
    const answer = bigger ? Math.max(a, b) : Math.min(a, b);
    const other = bigger ? Math.min(a, b) : Math.max(a, b);
    return mcqFrom({
      answer, mistakes: [other], fallback: () => null, key: String, toChoice: (v: number) => formatNumber(v), rng, count: 2,
      base: { id, prompt: bigger ? '¿Cuál número es mayor?' : '¿Cuál número es menor?', lang: 'es', explain, tags },
    });
  },
};
