/**
 * column_op: sums or subtractions of two numbers with `digits` digits, written in columns
 * ("sumas y restas de transformación"). A fixed selection of LEARNING_CONFIG.generators.columnFacts
 * facts "A+B" / "A-B", seeded from (op, digits, regroup) only, in teaching order:
 * 3 digits with regrouping: regrouping only in the units, then only in the tens, then both (for
 * subtraction the last quarter also brings a 0 in the tens of A, like 503 − 247);
 * otherwise small numbers first, growing. Forms: number pad (3 in 5) or choose (2 in 5).
 */
import type { GeneratorSpec, Question } from '../../types';
import type { Rng } from '../../ctx';
import { createRng, seedFrom } from '../../util/rng';
import { LEARNING_CONFIG } from '../config';
import { mcqFrom, nearInts, parseIntStrict, type Generator } from './common';

export type ColumnOpSpec = Extract<GeneratorSpec, { kind: 'column_op' }>;
type Op = ColumnOpSpec['op'];

function parse(factId: string): { a: number; b: number; op: Op } {
  const m = /^(\d+)([+-])(\d+)$/.exec(factId);
  if (!m) throw new Error(`column_op: bad fact id ${factId}`);
  return { a: parseIntStrict(m[1]), b: parseIntStrict(m[3]), op: m[2] === '+' ? 'add' : 'sub' };
}

const digit = (n: number, place: number) => Math.floor(n / 10 ** place) % 10;

/** Which columns need carrying (add) or borrowing (sub). Hundreds never do within the rules. */
function regroups(op: Op, a: number, b: number): { units: boolean; tens: boolean } {
  if (op === 'add') {
    const units = digit(a, 0) + digit(b, 0) >= 10;
    return { units, tens: digit(a, 1) + digit(b, 1) + (units ? 1 : 0) >= 10 };
  }
  const units = digit(a, 0) < digit(b, 0);
  return { units, tens: digit(a, 1) - (units ? 1 : 0) < digit(b, 1) };
}

type Pred = (a: number, b: number) => boolean;

const cache = new Map<string, { id: string }[]>();

function selectFacts(op: Op, digits: 2 | 3, regroup: boolean): { id: string }[] {
  const key = `${op}|${digits}|${regroup}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const rng = createRng(seedFrom('column_op', op, digits, regroup));
  const want = LEARNING_CONFIG.generators.columnFacts;
  const lo = 10 ** (digits - 1), hi = 10 ** digits - 1;
  const seen = new Set<string>();
  const sym = op === 'add' ? '+' : '-';
  const base: Pred = (a, b) => {
    // "+ 10" sums are dull either way round, so for add neither number is a multiple of 10
    if (b % 10 === 0 || (op === 'add' && a % 10 === 0) || a === b) return false;
    if (op === 'add' ? a + b > hi : a <= b) return false;
    const g = regroups(op, a, b);
    return regroup ? g.units || g.tens : !g.units && !g.tens;
  };
  // n new facts that obey the rules and `ok`, in random (seeded) order
  const draw = (n: number, ok: Pred): [number, number][] => {
    const out: [number, number][] = [];
    for (let guard = 0; out.length < n && guard < 200000; guard++) {
      const a = rng.int(lo, op === 'add' ? hi - lo : hi);
      const b = rng.int(lo, op === 'add' ? hi - a : a - 1);
      if (!base(a, b) || !ok(a, b)) continue;
      const k = op === 'add' ? `${Math.min(a, b)}+${Math.max(a, b)}` : `${a}-${b}`;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push([a, b]);
    }
    return out;
  };
  let pairs: [number, number][];
  if (digits === 3 && regroup) {
    const only = (units: boolean, tens: boolean): Pred => (a, b) => {
      const g = regroups(op, a, b);
      return g.units === units && g.tens === tens;
    };
    // a 0 in the tens of A (borrowing across a zero) waits for the last quarter
    const noZero: Pred = a => op === 'add' || digit(a, 1) !== 0;
    const and = (p: Pred, q: Pred): Pred => (a, b) => p(a, b) && q(a, b);
    const nUnits = Math.ceil(want / 3), nTens = Math.ceil((want - nUnits) / 2), nBoth = want - nUnits - nTens;
    pairs = [...draw(nUnits, and(only(true, false), noZero)), ...draw(nTens, and(only(false, true), noZero))];
    if (op === 'add') pairs.push(...draw(nBoth, only(true, true)));
    else {
      const last = Math.min(nBoth, Math.floor(want / 4));
      const zeros = Math.floor(last / 2);
      pairs.push(...draw(nBoth - last, and(only(true, true), noZero)));
      pairs.push(...rng.shuffle([
        ...draw(zeros, and(only(true, true), a => digit(a, 1) === 0)),
        ...draw(last - zeros, and(only(true, true), noZero)),
      ]));
    }
  } else {
    // small numbers first: sorted by size, in four stages shuffled inside
    const sorted = draw(want, a => digits === 2 || op === 'add' || digit(a, 1) !== 0)
      .sort((x, y) => (op === 'add' ? x[0] + x[1] - y[0] - y[1] : x[0] - y[0]));
    pairs = [];
    const stage = Math.ceil(sorted.length / 4);
    for (let i = 0; i < sorted.length; i += stage) pairs.push(...rng.shuffle(sorted.slice(i, i + stage)));
  }
  const out = pairs.map(([a, b]) => ({ id: `${a}${sym}${b}` }));
  cache.set(key, out);
  return out;
}

/** The answer written without carrying (add) or taking the smaller digit from the bigger (sub). */
function columnMistake(op: Op, a: number, b: number): number {
  let v = 0;
  for (let p = 0; p < 4; p++) {
    const d = op === 'add' ? (digit(a, p) + digit(b, p)) % 10 : Math.abs(digit(a, p) - digit(b, p));
    v += d * 10 ** p;
  }
  return v;
}

export const columnOp: Generator<ColumnOpSpec> = {
  facts(spec) {
    return selectFacts(spec.op, spec.digits, spec.regroup !== false).slice();
  },

  label(_spec, factId) {
    const { a, b, op } = parse(factId);
    return `${a} ${op === 'add' ? '+' : '−'} ${b}`;
  },

  make(spec, factId, rng: Rng): Question {
    const { a, b, op } = parse(factId);
    const r = op === 'add' ? a + b : a - b;
    const id = `${spec.id}:${factId}`;
    const explain = `${a} ${op === 'add' ? '+' : '−'} ${b} = ${r}`;
    const hint = spec.regroup === false
      ? 'Empieza por las unidades y sigue con las decenas.'
      : op === 'add'
        ? 'Empieza por las unidades. Si juntas 10 o más, lleva 1 a la columna de al lado.'
        : 'Empieza por las unidades. Si no alcanza, pide 1 prestado a la columna de al lado.';
    const base = { id, lang: 'es' as const, visual: { kind: 'column' as const, op, a, b }, explain, hint, tags: ['cuentas'] };
    if (rng.int(0, 4) < 3) {
      return { ...base, type: 'number', prompt: op === 'add' ? 'Resuelve la suma.' : 'Resuelve la resta.', answer: r };
    }
    const mistakes = op === 'add'
      ? [columnMistake(op, a, b), r + 10, r - 10, r + 1, r - 1, r + 100, r - 100]
      : [columnMistake(op, a, b), r + 10, r + 100, r + 1, r - 1];
    return mcqFrom({
      answer: r,
      mistakes: mistakes.filter(v => v >= 0 && v !== r),
      fallback: i => nearInts(r, i, 0),
      key: String, toChoice: String, rng,
      base: { ...base, prompt: '¿Cuál es el resultado?' },
    });
  },
};
