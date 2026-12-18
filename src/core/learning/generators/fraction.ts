/**
 * fraction: facts "N-D" (the fraction N/D, D from `denominators`, N = 1 … D-1), in teaching order
 * (by denominator, then numerator). Forms: a shape picture → pick the fraction; a fraction →
 * pick the picture; a tiny story ("una pizza en 8 partes; su familia se come 3") → pick the fraction.
 * Distractors come from typical mistakes (counting the white parts, part-to-part, upside-down)
 * and are never equal in value to the answer (2/4 is never offered against 1/2).
 */
import type { Choice, GeneratorSpec, Question } from '../../types';
import { mcqFrom, NAMES, parseIntStrict, type Generator } from './common';

export type FractionSpec = Extract<GeneratorSpec, { kind: 'fraction' }>;

function parse(factId: string): [number, number] {
  const m = /^(\d+)-(\d+)$/.exec(factId);
  if (!m) throw new Error(`fraction: bad fact id ${factId}`);
  return [parseIntStrict(m[1]), parseIntStrict(m[2])];
}

type Frac = [number, number];

// things that are naturally cut into equal parts and shared
const FOODS = [
  { sg: 'pizza', f: true }, { sg: 'pastel', f: false }, { sg: 'sandía', f: true }, { sg: 'barra de chocolate', f: true },
];

export const fraction: Generator<FractionSpec> = {
  facts(spec) {
    const out: { id: string }[] = [];
    for (const d of spec.denominators) for (let n = 1; n < d; n++) out.push({ id: `${n}-${d}` });
    return out;
  },

  label(_spec, factId) {
    const [n, d] = parse(factId);
    return `${n}/${d}`;
  },

  make(spec, factId, rng): Question {
    const [n, d] = parse(factId);
    const id = `${spec.id}:${factId}`;
    const shapes = spec.shapes && spec.shapes.length ? spec.shapes : (['circle', 'bar'] as const);
    const shape = rng.pick(shapes);
    const sameValue = ([a, b]: Frac) => a * d === n * b;
    const valid = ([a, b]: Frac) => b >= 2 && b <= 12 && a >= 1 && a < b && !sameValue([a, b]);
    const mistakes: Frac[] = ([
      [d - n, d], [n, d - n], [n + 1, d], [n - 1, d], [n, d + 1], [n, d - 1], [n + 2, d], [n - 2, d],
    ] as Frac[]).filter(valid);
    const fallback = (i: number): Frac | null => {
      const b = 2 + (i % 11);
      const a = 1 + Math.floor(i / 11);
      const f: Frac = [a, b];
      return valid(f) ? f : null;
    };
    const key = ([a, b]: Frac) => `${a}/${b}`;
    const explain = `${n}/${d}: ${n} de ${d} partes iguales.`;
    const form = rng.int(0, 2);

    if (form === 1) {
      return mcqFrom<Frac>({
        answer: [n, d], mistakes, fallback, key, rng,
        toChoice: ([a, b]): Choice => ({ visual: { kind: 'fraction', shape, parts: b, filled: a } }),
        base: { id, prompt: `¿Qué dibujo muestra ${n}/${d}?`, lang: 'es', explain, tags: ['fracciones'] },
      });
    }
    if (form === 2) {
      const food = rng.pick(FOODS);
      const name = rng.pick(NAMES);
      const una = food.f ? 'una' : 'un';
      // the family shares it: nobody eats 11 of 12 pieces alone
      const prompt = `${name} parte ${una} ${food.sg} en ${d} partes iguales. Su familia se come ${n} ${n === 1 ? 'parte' : 'partes'}. ¿Qué fracción se comieron?`;
      return mcqFrom<Frac>({
        answer: [n, d], mistakes, fallback, key, rng, toChoice: key,
        base: { id, prompt, lang: 'es', explain, tags: ['fracciones', 'problema'] },
      });
    }
    return mcqFrom<Frac>({
      answer: [n, d], mistakes, fallback, key, rng, toChoice: key,
      base: {
        id, prompt: '¿Qué fracción está pintada?', lang: 'es',
        visual: { kind: 'fraction', shape, parts: d, filled: n }, explain, tags: ['fracciones'],
      },
    });
  },
};
