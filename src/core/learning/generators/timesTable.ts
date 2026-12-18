/**
 * times_table: facts "AxB" (A from `tables`, B = 1…max, default 10), in teaching order.
 * Forms: 'product' (mcq, number pad or a tiny word problem), 'missing' (missing factor),
 * 'groups' (a dots picture: count the dots or pick the multiplication it shows).
 */
import type { GeneratorSpec, Question } from '../../types';
import type { Rng } from '../../ctx';
import { mcqFrom, nearInts, NAMES, parseIntStrict, swapDigits, type GenContext, type Generator } from './common';

export type TimesTableSpec = Extract<GeneratorSpec, { kind: 'times_table' }>;

export const TIMES_DEFAULT_MAX = 10;

function parse(factId: string): [number, number] {
  const m = /^(\d+)x(\d+)$/.exec(factId);
  if (!m) throw new Error(`times_table: bad fact id ${factId}`);
  return [parseIntStrict(m[1]), parseIntStrict(m[2])];
}

const THINGS = [
  { pl: 'conchas', f: true, emoji: '🐚' },
  { pl: 'mangos', f: false, emoji: '🥭' },
  { pl: 'flores', f: true, emoji: '🌸' },
  { pl: 'galletas', f: true, emoji: '🍪' },
  { pl: 'peces', f: false, emoji: '🐟' },
  { pl: 'fresas', f: true, emoji: '🍓' },
];
const BOXES = [
  { sg: 'canasta', pl: 'canastas' },
  { sg: 'caja', pl: 'cajas' },
  { sg: 'bolsa', pl: 'bolsas' },
  { sg: 'cubeta', pl: 'cubetas' },
];

/** Products that a child typically says instead of a × b. */
function productMistakes(a: number, b: number): number[] {
  const p = a * b;
  return [a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b, a + b, p + 1, p - 1, swapDigits(p) ?? -1, p + 10, p - 10, p + a, p - b]
    .filter(v => v > 0 && v !== p);
}

export const timesTable: Generator<TimesTableSpec> = {
  facts(spec) {
    const max = spec.max ?? TIMES_DEFAULT_MAX;
    const out: { id: string }[] = [];
    for (const t of spec.tables) for (let b = 1; b <= max; b++) out.push({ id: `${t}x${b}` });
    return out;
  },

  label(_spec, factId) {
    const [a, b] = parse(factId);
    return `${a} × ${b}`;
  },

  make(spec, factId, rng: Rng, ctx: GenContext): Question {
    const [a, b] = parse(factId);
    const p = a * b;
    const id = `${spec.id}:${factId}`;
    const en = ctx.promptLang === 'en';
    const forms = spec.forms && spec.forms.length ? spec.forms : (['product', 'missing', 'groups'] as const);
    const form = rng.pick(forms);
    const explain = en ? `${a} × ${b} = ${p}` : `${a} × ${b} = ${p}: son ${a} veces ${b}.`;
    const fallbackP = (i: number) => nearInts(p, i, 1);

    if (form === 'missing') {
      const leftMissing = rng.chance(0.5);
      const known = leftMissing ? b : a;
      const ans = leftMissing ? a : b;
      const text = leftMissing ? `___ × ${b} = ${p}` : `${a} × ___ = ${p}`;
      const prompt = en ? `Which number is missing? ${text}` : `¿Qué número falta? ${text}`;
      const base = { id, prompt, explain, lang: ctx.promptLang, tags: ['tablas'] };
      if (rng.chance(0.5)) return { ...base, type: 'number', answer: ans };
      return mcqFrom({
        answer: ans,
        mistakes: [ans + 1, ans - 1, p - known, known, ans + 2, ans - 2].filter(v => v > 0 && v !== ans),
        fallback: i => nearInts(ans, i, 1),
        key: String, toChoice: String, rng, base,
      });
    }

    if (form === 'groups' && a <= 12 && b <= 12) {
      const visual = { kind: 'dots' as const, rows: a, cols: b };
      if (rng.chance(0.5)) {
        const prompt = en
          ? `There are ${a} rows with ${b} dots each. How many dots are there?`
          : `Hay ${a} ${a === 1 ? 'fila' : 'filas'} de ${b} ${b === 1 ? 'punto' : 'puntos'}. ¿Cuántos puntos hay?`;
        return { id, type: 'number', prompt, lang: ctx.promptLang, visual, answer: p, explain, tags: ['tablas'] };
      }
      const prompt = en ? 'Which multiplication do the dots show?' : '¿Qué multiplicación muestran los puntos?';
      type Pair = [number, number, string];
      const mk = (x: number, y: number, op = '×'): Pair => [x, y, op];
      return mcqFrom<Pair>({
        answer: mk(a, b),
        mistakes: [mk(a, b, '+'), mk(a, b + 1), mk(a + 1, b), mk(a, b - 1), mk(a - 1, b)]
          .filter(([x, y, op]) => x > 0 && y > 0 && (op === '×' || x + y !== p)),
        fallback: i => mk(a, b + 2 + i),
        // 4 × 7 and 7 × 4 are the same option
        key: ([x, y, op]) => op === '×' ? `×${Math.min(x, y)}-${Math.max(x, y)}` : `+${x}-${y}`,
        toChoice: ([x, y, op]) => `${x} ${op} ${y}`,
        rng,
        base: { id, prompt, lang: ctx.promptLang, visual, explain, tags: ['tablas'] },
      });
    }

    // product
    const variant = rng.int(0, 2);
    if (variant === 2 && !en && a >= 2 && b >= 2) {
      const name = rng.pick(NAMES);
      const thing = rng.pick(THINGS);
      const box = rng.pick(BOXES);
      const cuantos = thing.f ? 'Cuántas' : 'Cuántos';
      const prompt = `${name} tiene ${a} ${box.pl}. En cada ${box.sg} hay ${b} ${thing.pl}. ¿${cuantos} ${thing.pl} hay en total?`;
      return {
        id, type: 'number', prompt, lang: 'es', answer: p, unit: thing.pl,
        visual: { kind: 'emoji', value: thing.emoji }, explain: `${a} × ${b} = ${p}`, tags: ['tablas', 'problema'],
      };
    }
    const prompt = en ? `What is ${a} × ${b}?` : `¿Cuánto es ${a} × ${b}?`;
    const base = { id, prompt, lang: ctx.promptLang, explain, tags: ['tablas'] };
    if (variant === 1) return { ...base, type: 'number', answer: p };
    return mcqFrom({ answer: p, mistakes: productMistakes(a, b), fallback: fallbackP, key: String, toChoice: String, rng, base });
  },
};
