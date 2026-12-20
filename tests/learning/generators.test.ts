/**
 * Every generator, exhaustively: all facts × many seeds. The right answer is checked against an
 * independent computation; distractors are unique, never right, and the option count is kept.
 * Each generated question is also run through validatePack (as a one-item pack).
 */
import { describe, expect, it } from 'vitest';
import type { Choice, GeneratorSpec, McqQuestion, Question } from '../../src/core/types';
import {
  checkAnswer, clockPhrase, generatorFacts, makeFactQuestion, numberWord, validatePack, factLabel, normalizeChoice, type GenContext,
} from '../../src/core/learning';
import { createRng } from '../../src/core/util/rng';
import { shippedPacks } from './fixtures';

const CTX: GenContext = { promptLang: 'es', targetLang: 'es', audience: 'all' };
const SEEDS = 12;

function asPack(q: Question): unknown {
  return {
    id: 'g', version: 1, title: 'G', subject: 'mate', promptLang: 'es', targetLang: 'es', audience: 'grande',
    units: [{ id: 'u', title: 'U', skills: [{ id: 's', title: 'S', items: [{ ...q, id: 'x' }, ...['y1', 'y2', 'y3'].map(id => ({ id, type: 'tf', prompt: 'p', answer: true }))] }] }],
  };
}

function expectValid(q: Question) {
  const r = validatePack(asPack(q));
  if (!r.ok) throw new Error(`invalid generated question ${q.id}: ${r.errors.join('; ')}\n${JSON.stringify(q)}`);
}

const text = (c: Choice) => c.text ?? '';

/**
 * Run a generator over every fact and seed. `isRight(q, value)` says whether an answer value
 * (a choice for mcq, a number/string otherwise) is a right answer of `q`.
 */
function exhaust(spec: GeneratorSpec, isRight: (q: Question, factId: string, value: unknown) => boolean, opts: { options?: number[]; ctx?: GenContext; seeds?: number } = {}) {
  const facts = generatorFacts(spec);
  expect(facts.length).toBeGreaterThan(0);
  expect(new Set(facts.map(f => f.id)).size).toBe(facts.length);
  const counts = { mcq: 0, other: 0 };
  for (const f of facts) {
    for (let seed = 0; seed < (opts.seeds ?? SEEDS); seed++) {
      const q = makeFactQuestion(spec, f.id, createRng(`${spec.id}|${f.id}|${seed}`), opts.ctx ?? CTX);
      expect(q.id).toBe(`${spec.id}:${f.id}`);
      expectValid(q);
      if (q.type === 'mcq') {
        counts.mcq++;
        const choices = q.options.map(normalizeChoice);
        expect(opts.options ?? [4], `option count of ${q.id}`).toContain(choices.length);
        const keys = choices.map(c => JSON.stringify(c.text ?? c.visual));
        expect(new Set(keys).size, `duplicate options in ${JSON.stringify(q)}`).toBe(keys.length);
        choices.forEach((c, i) => {
          expect(isRight(q, f.id, c), `option ${i} of ${JSON.stringify(q)}`).toBe(i === q.answer);
        });
        expect(checkAnswer(q, q.answer).ok).toBe(true);
      } else {
        counts.other++;
        const value = q.type === 'number' ? q.answer : q.type === 'spell' ? q.word : undefined;
        expect(isRight(q, f.id, value), JSON.stringify(q)).toBe(true);
        expect(checkAnswer(q, value).ok).toBe(true);
      }
    }
  }
  return counts;
}

// ───────────── independent answer keys ─────────────

function timesRight(q: Question, factId: string, value: unknown): boolean {
  const [a, b] = factId.split('x').map(Number);
  const v = typeof value === 'object' && value ? text(value as Choice) : String(value);
  if (q.visual?.kind === 'dots' && /multiplica/.test(q.prompt)) {
    const m = /^(\d+) × (\d+)$/.exec(v);
    return !!m && Number(m[1]) * Number(m[2]) === q.visual.rows * q.visual.cols;
  }
  if (q.visual?.kind === 'dots') return Number(v) === q.visual.rows * q.visual.cols;
  const eq = /(___|\d+) × (___|\d+) = (\d+)/.exec(q.prompt);
  if (eq) {
    const x = eq[1] === '___' ? Number(v) : Number(eq[1]);
    const y = eq[2] === '___' ? Number(v) : Number(eq[2]);
    return x * y === Number(eq[3]);
  }
  return Number(v) === a * b;
}

function addSubRight(q: Question, factId: string, value: unknown): boolean {
  const m = /^(\d+)([+-])(\d+)$/.exec(factId)!;
  const a = Number(m[1]), b = Number(m[3]);
  const r = m[2] === '+' ? a + b : a - b;
  const v = Number(typeof value === 'object' && value ? text(value as Choice) : value);
  if (q.prompt.includes('___')) return v === b;
  return v === r;
}

describe('times_table', () => {
  it('facts are "AxB" in teaching order', () => {
    expect(generatorFacts({ kind: 'times_table', id: 't', tables: [3], max: 4 }).map(f => f.id)).toEqual(['3x1', '3x2', '3x3', '3x4']);
    expect(generatorFacts({ kind: 'times_table', id: 't', tables: [2, 5] }).length).toBe(20);
    expect(factLabel({ kind: 'times_table', id: 't', tables: [7] }, '7x8')).toBe('7 × 8');
  });
  it('tables 1-12 up to × 12: right answers, distinct plausible distractors, 4 options', () => {
    const c = exhaust({ kind: 'times_table', id: 't', tables: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], max: 12 }, timesRight, { seeds: 6 });
    expect(c.mcq).toBeGreaterThan(0);
    expect(c.other).toBeGreaterThan(0);
  });
  it('each form alone works, also with English prompts', () => {
    for (const form of ['product', 'missing', 'groups'] as const) {
      exhaust({ kind: 'times_table', id: `t${form}`, tables: [2, 7, 9], max: 10, forms: [form] }, timesRight, { seeds: 8 });
    }
    exhaust({ kind: 'times_table', id: 'ten', tables: [4], max: 10 }, timesRight, { ctx: { ...CTX, promptLang: 'en' } });
  });
  it('distractors come from common mistakes (neighbour facts)', () => {
    const spec: GeneratorSpec = { kind: 'times_table', id: 't', tables: [7], forms: ['product'] };
    let neighbour = 0, total = 0;
    for (let s = 0; s < 60; s++) {
      const q = makeFactQuestion(spec, '7x8', createRng(s), CTX);
      if (q.type !== 'mcq') continue;
      total++;
      const vals = q.options.map(o => Number(normalizeChoice(o).text));
      if (vals.includes(49) || vals.includes(63)) neighbour++;
    }
    expect(total).toBeGreaterThan(10);
    expect(neighbour).toBe(total);
  });
  it('word problems use simple Spanish with the right agreement', () => {
    const spec: GeneratorSpec = { kind: 'times_table', id: 't', tables: [4], forms: ['product'] };
    const seen: string[] = [];
    for (let s = 0; s < 200; s++) {
      const q = makeFactQuestion(spec, '4x6', createRng(s), CTX);
      if (q.type === 'number' && q.tags?.includes('problema')) seen.push(q.prompt);
    }
    expect(seen.length).toBeGreaterThan(5);
    for (const p of seen) {
      expect(p).toMatch(/tiene 4 \w+\. En cada \w+ hay 6 [\p{L} ]+\. ¿Cuánt[oa]s [\p{L} ]+ hay en total\?/u);
      if (p.includes('mangos') || p.includes('peces')) expect(p).toContain('¿Cuántos');
      else expect(p).toContain('¿Cuántas');
    }
  });
});

describe('add_sub', () => {
  it('facts: sums up to max, differences without negatives, carry rules', () => {
    const add = generatorFacts({ kind: 'add_sub', id: 'a', op: 'add', max: 5 }).map(f => f.id);
    expect(add).toEqual(['1+1', '1+2', '2+1', '1+3', '2+2', '3+1', '1+4', '2+3', '3+2', '4+1']);
    const sub = generatorFacts({ kind: 'add_sub', id: 's', op: 'sub', max: 3 }).map(f => f.id);
    expect(sub).toEqual(['2-1', '2-2', '3-1', '3-2', '3-3']);
    const noCarry = generatorFacts({ kind: 'add_sub', id: 'n', op: 'add', max: 30, carry: false }).map(f => f.id);
    expect(noCarry).toContain('12+13');
    expect(noCarry).not.toContain('8+5');
    const noBorrow = generatorFacts({ kind: 'add_sub', id: 'n', op: 'sub', max: 30, carry: false }).map(f => f.id);
    expect(noBorrow).toContain('28-15');
    expect(noBorrow).not.toContain('23-8');
  });
  it('every fact, every presentation is right', () => {
    exhaust({ kind: 'add_sub', id: 'a', op: 'mixed', max: 20 }, addSubRight, { seeds: 6 });
    exhaust({ kind: 'add_sub', id: 'b', op: 'add', max: 100, carry: false }, addSubRight, { seeds: 1 });
  });
});

describe('clock', () => {
  const clockRight = (lang: 'en' | 'es') => (q: Question, factId: string, value: unknown): boolean => {
    const [h, m] = factId.split('-').map(Number);
    const c = value as Choice;
    if (c.visual?.kind === 'clock') return c.visual.h === h && c.visual.m === m;
    return c.text === clockPhrase(h, m, lang);
  };
  it('facts by step, o\'clock first', () => {
    expect(generatorFacts({ kind: 'clock', id: 'c', lang: 'en', step: 60 }).map(f => f.id)).toEqual(
      ['1-00', '2-00', '3-00', '4-00', '5-00', '6-00', '7-00', '8-00', '9-00', '10-00', '11-00', '12-00']);
    expect(generatorFacts({ kind: 'clock', id: 'c', lang: 'en', step: 30 }).length).toBe(24);
    expect(generatorFacts({ kind: 'clock', id: 'c', lang: 'en', step: 15 }).length).toBe(48);
    expect(generatorFacts({ kind: 'clock', id: 'c', lang: 'en', step: 5 }).length).toBe(144);
    expect(generatorFacts({ kind: 'clock', id: 'c', lang: 'en', step: 30 })[12].id).toBe('1-30');
  });
  for (const lang of ['en', 'es'] as const) {
    for (const step of [60, 30, 15, 5] as const) {
      it(`${lang} step ${step}: right phrase / clock, distinct options from the same step`, () => {
        exhaust({ kind: 'clock', id: 'c', lang, step }, (q, f, v) => {
          const c = v as Choice;
          if (c.visual?.kind === 'clock') expect(c.visual.m % step).toBe(0);
          return clockRight(lang)(q, f, v);
        }, { seeds: step === 5 ? 4 : 10 });
      });
    }
  }
  it('reading questions are asked in the clock\'s language and every option can be heard', () => {
    const q = makeFactQuestion({ kind: 'clock', id: 'c', lang: 'en', step: 15, ask: ['read'] }, '4-45', createRng(1), CTX) as McqQuestion;
    expect(q.prompt).toBe('What time is it?');
    expect(q.lang).toBe('en');
    expect(q.visual).toEqual({ kind: 'clock', h: 4, m: 45 });
    for (const o of q.options) expect(normalizeChoice(o).say?.lang).toBe('en');
    expect(normalizeChoice(q.options[q.answer]).text).toBe('quarter to five');
  });
  it('choose_clock says the phrase aloud', () => {
    const q = makeFactQuestion({ kind: 'clock', id: 'c', lang: 'en', step: 30, ask: ['choose_clock'] }, '3-30', createRng(2), CTX) as McqQuestion;
    expect(q.say).toEqual({ text: 'half past three', lang: 'en' });
    expect(q.autoSay).toBe(true);
    expect(q.lang).toBe('es');
  });
});

describe('fraction', () => {
  const fracRight = (q: Question, factId: string, value: unknown): boolean => {
    const [n, d] = factId.split('-').map(Number);
    const c = value as Choice;
    if (c.visual?.kind === 'fraction') return c.visual.filled * d === n * c.visual.parts;
    const m = /^(\d+)\/(\d+)$/.exec(c.text ?? '');
    return !!m && Number(m[1]) * d === n * Number(m[2]);
  };
  it('facts n/d with 1 <= n < d', () => {
    expect(generatorFacts({ kind: 'fraction', id: 'f', denominators: [2, 4] }).map(f => f.id)).toEqual(['1-2', '1-4', '2-4', '3-4']);
  });
  it('every fact: right fraction, never an equal-valued distractor', () => {
    exhaust({ kind: 'fraction', id: 'f', denominators: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], shapes: ['circle', 'bar', 'square'] }, fracRight, { seeds: 10 });
  });
});

describe('number_words', () => {
  const nwRight = (lang: 'en' | 'es') => (q: Question, factId: string, value: unknown): boolean => {
    const n = Number(factId);
    if (q.type === 'number') return value === n;
    if (q.type === 'spell') return value === numberWord(n, lang);
    const c = value as Choice;
    if (q.visual?.kind === 'text' || q.autoSay) return c.text === String(n);
    return c.text === numberWord(n, lang);
  };
  it('facts min..max', () => {
    expect(generatorFacts({ kind: 'number_words', id: 'n', lang: 'en', min: 1, max: 5 }).map(f => f.id)).toEqual(['1', '2', '3', '4', '5']);
  });
  it('English 0-1000 (all facts)', () => exhaust({ kind: 'number_words', id: 'n', lang: 'en', min: 0, max: 1000 }, nwRight('en'), { seeds: 3 }));
  it('Spanish 0-1000 (all facts)', () => exhaust({ kind: 'number_words', id: 'n', lang: 'es', min: 0, max: 1000 }, nwRight('es'), { seeds: 3 }));
  it('small ranges still find enough distractors', () => {
    exhaust({ kind: 'number_words', id: 'n', lang: 'en', min: 1, max: 3 }, nwRight('en'), { seeds: 30, ctx: { ...CTX, targetLang: 'en' } });
    exhaust({ kind: 'number_words', id: 'n', lang: 'en', min: 1000, max: 1000 }, nwRight('en'), { seeds: 30 });
  });
  it('teen/ty confusions are offered as distractors', () => {
    let hits = 0;
    for (let s = 0; s < 40; s++) {
      const q = makeFactQuestion({ kind: 'number_words', id: 'n', lang: 'en', min: 11, max: 20 }, '16', createRng(s), CTX);
      if (q.type === 'mcq' && q.options.some(o => ['60', 'sixty'].includes(normalizeChoice(o).text ?? ''))) hits++;
    }
    expect(hits).toBeGreaterThan(10);
  });
});

describe('compare', () => {
  const cmpRight = (q: Question, factId: string, value: unknown): boolean => {
    const [a, b] = factId.split('-').map(Number);
    const t = (value as Choice).text;
    if (q.prompt.startsWith('¿Qué signo')) return t === (a < b ? '<' : a > b ? '>' : '=');
    // numbers are written the Mexican way: "19,704"
    if (t !== undefined && Number(t.replace(/,/g, '')) >= 1000) expect(t).toMatch(/^\d{1,3}(,\d{3})+$/);
    if (q.prompt.includes('mayor')) return Number(t!.replace(/,/g, '')) === Math.max(a, b);
    return Number(t!.replace(/,/g, '')) === Math.min(a, b);
  };
  it('a stable selection of pairs within max', () => {
    for (const max of [10, 100, 1000, 100000]) {
      const f1 = generatorFacts({ kind: 'compare', id: 'c', max }).map(f => f.id);
      const f2 = generatorFacts({ kind: 'compare', id: 'other', max }).map(f => f.id);
      expect(f1).toEqual(f2);
      expect(f1.length).toBe(30);
      for (const id of f1) for (const v of id.split('-').map(Number)) expect(v).toBeLessThanOrEqual(max);
      expect(f1.some(id => { const [a, b] = id.split('-'); return a === b; })).toBe(true);
    }
  });
  it('every fact: right sign / number, 3 or 2 options', () => {
    for (const max of [10, 1000, 100000]) exhaust({ kind: 'compare', id: 'c', max }, cmpRight, { options: [2, 3], seeds: 10 });
  });
});

describe('column_op', () => {
  const d = (n: number, p: number) => Math.floor(n / 10 ** p) % 10;
  /** Independent count of the columns that carry (add) or borrow (sub), worked digit by digit. */
  const regroupCols = (op: string, a: number, b: number): { u: boolean; t: boolean } => {
    if (op === '+') {
      const u = d(a, 0) + d(b, 0) > 9;
      return { u, t: d(a, 1) + d(b, 1) + Number(u) > 9 };
    }
    const u = d(b, 0) > d(a, 0);
    return { u, t: d(b, 1) > d(a, 1) - Number(u) };
  };
  const parse = (id: string) => {
    const m = /^(\d+)([+-])(\d+)$/.exec(id)!;
    return { a: Number(m[1]), op: m[2], b: Number(m[3]) };
  };
  const colRight = (q: Question, factId: string, value: unknown): boolean => {
    const { a, op, b } = parse(factId);
    expect(q.visual).toEqual({ kind: 'column', op: op === '+' ? 'add' : 'sub', a, b });
    expect(q.tags).toEqual(['cuentas']);
    expect(q.lang).toBe('es');
    expect(q.hint).toBeTruthy();
    if (q.type === 'mcq') for (const o of q.options) expect(Number(normalizeChoice(o).text)).toBeGreaterThanOrEqual(0);
    const v = Number(typeof value === 'object' && value ? text(value as Choice) : value);
    return v === (op === '+' ? a + b : a - b);
  };
  for (const op of ['add', 'sub'] as const) {
    for (const digits of [2, 3] as const) {
      for (const regroup of [true, false]) {
        const spec: GeneratorSpec = { kind: 'column_op', id: 'col', op, digits, regroup };
        it(`${op} ${digits} digits regroup ${regroup}: a fixed selection that obeys every rule`, () => {
          const ids = generatorFacts(spec).map(f => f.id);
          expect(generatorFacts({ ...spec, id: 'other' }).map(f => f.id)).toEqual(ids);
          expect(ids.length).toBe(40);
          expect(new Set(ids).size).toBe(40);
          const pairs = new Set<string>();
          const facts = ids.map(parse);
          for (const { a, op: o, b } of facts) {
            expect(o).toBe(op === 'add' ? '+' : '-');
            expect(String(a).length).toBe(digits);
            expect(String(b).length).toBe(digits);
            expect(b % 10).not.toBe(0);
            if (op === 'add') expect(a % 10).not.toBe(0);
            expect(a).not.toBe(b);
            if (op === 'add') expect(a + b).toBeLessThanOrEqual(digits === 2 ? 99 : 999);
            else expect(a - b).toBeGreaterThanOrEqual(1);
            const g = regroupCols(o, a, b);
            expect(g.u || g.t, `${a}${o}${b}`).toBe(regroup);
            const k = op === 'add' ? [a, b].sort().join('+') : `${a}-${b}`;
            expect(pairs.has(k), `repeated ${k}`).toBe(false);
            pairs.add(k);
          }
          if (digits === 3 && regroup) {
            // stages: units only, then tens only, then both
            const stage = facts.map(({ a, op: o, b }) => { const g = regroupCols(o, a, b); return g.u && g.t ? 2 : g.t ? 1 : 0; });
            expect(stage).toEqual([...stage].sort());
            expect(new Set(stage).size).toBe(3);
          }
          if (digits === 3 && op === 'sub') {
            // a 0 in the tens of A only in the last quarter (and there, with regrouping)
            const zero = facts.map(({ a }) => d(a, 1) === 0);
            expect(zero.slice(0, 30).some(Boolean)).toBe(false);
            if (regroup) expect(zero.slice(30).some(Boolean)).toBe(true);
          }
          if (digits === 2 || !regroup) {
            // small numbers first: every quarter is no bigger than the next one
            const size = facts.map(({ a, b }) => (op === 'add' ? a + b : a));
            for (let i = 0; i < 3; i++) {
              expect(Math.max(...size.slice(i * 10, i * 10 + 10))).toBeLessThanOrEqual(Math.min(...size.slice(i * 10 + 10, i * 10 + 20)));
            }
          }
        });
        it(`${op} ${digits} digits regroup ${regroup}: every fact, both forms, right answer`, () => {
          const c = exhaust(spec, colRight, { seeds: 10 });
          expect(c.mcq).toBeGreaterThan(0);
          expect(c.other).toBeGreaterThan(c.mcq);
        });
      }
    }
  }
  it('add never has both 38+47 and 47+38', () => {
    for (const digits of [2, 3] as const) {
      const ids = generatorFacts({ kind: 'column_op', id: 'c', op: 'add', digits }).map(f => f.id);
      for (const id of ids) expect(ids).not.toContain(id.split('+').reverse().join('+'));
    }
  });
  it('regroup defaults to true; labels, prompts, hints and explain', () => {
    expect(generatorFacts({ kind: 'column_op', id: 'c', op: 'add', digits: 3 })).toEqual(generatorFacts({ kind: 'column_op', id: 'c', op: 'add', digits: 3, regroup: true }));
    const add: GeneratorSpec = { kind: 'column_op', id: 'c', op: 'add', digits: 3 };
    const sub: GeneratorSpec = { kind: 'column_op', id: 'c', op: 'sub', digits: 3 };
    expect(factLabel(add, '156+278')).toBe('156 + 278');
    expect(factLabel(sub, '503-247')).toBe('503 − 247');
    const prompts = new Set<string>();
    for (let s = 0; s < 40; s++) {
      const q = makeFactQuestion(add, '156+278', createRng(s), CTX);
      prompts.add(q.prompt);
      expect(q.explain).toBe('156 + 278 = 434');
      expect(q.hint).toBe('Empieza por las unidades. Si juntas 10 o más, lleva 1 a la columna de al lado.');
      const r = makeFactQuestion(sub, '503-247', createRng(s), CTX);
      expect(r.explain).toBe('503 − 247 = 256');
      expect(r.hint).toBe('Empieza por las unidades. Si no alcanza, pide 1 prestado a la columna de al lado.');
      expect(['Resuelve la resta.', '¿Cuál es el resultado?']).toContain(r.prompt);
    }
    expect([...prompts].sort()).toEqual(['Resuelve la suma.', '¿Cuál es el resultado?']);
    const plain = makeFactQuestion({ kind: 'column_op', id: 'c', op: 'add', digits: 2, regroup: false }, '23+14', createRng(1), CTX);
    expect(plain.hint).toBe('Empieza por las unidades y sigue con las decenas.');
  });
  it('choices start with the real mistakes: no carrying, smaller digit from the bigger', () => {
    let addHits = 0, subHits = 0, total = 0;
    for (let s = 0; s < 80; s++) {
      const a = makeFactQuestion({ kind: 'column_op', id: 'c', op: 'add', digits: 3 }, '156+278', createRng(s), CTX);
      const b = makeFactQuestion({ kind: 'column_op', id: 'c', op: 'sub', digits: 3 }, '503-247', createRng(s), CTX);
      if (a.type !== 'mcq' || b.type !== 'mcq') continue;
      total++;
      if (a.options.map(o => normalizeChoice(o).text).includes('324')) addHits++; // 6+8=14→4, 5+7=12→2, 1+2=3
      if (b.options.map(o => normalizeChoice(o).text).includes('344')) subHits++; // 7-3, 4-0, 5-2
    }
    expect(total).toBeGreaterThan(5);
    expect(addHits).toBe(total);
    expect(subHits).toBe(total);
  });
});

describe('series', () => {
  const seriesRight = (spec: { step: number; max: number }) => (q: Question, factId: string, value: unknown): boolean => {
    const s = Number(factId);
    const terms = [0, 1, 2, 3].map(i => s + i * spec.step);
    expect(terms[3]).toBeLessThanOrEqual(spec.max);
    expect(q.tags).toEqual(['series']);
    expect(q.explain).toBe(`${terms.join(', ')}: avanza de ${spec.step} en ${spec.step}.`);
    const shown = q.visual?.kind === 'text' ? q.visual.value : '';
    const v = typeof value === 'object' && value ? text(value as Choice) : String(value);
    if (q.prompt === '¿De cuánto en cuánto avanza?') {
      expect(shown).toBe(terms.join(', '));
      return v === `De ${spec.step} en ${spec.step}`;
    }
    if (q.type === 'mcq') for (const o of q.options) expect(Number(normalizeChoice(o).text)).toBeGreaterThanOrEqual(0);
    const parts = shown.split(', ');
    expect(parts.length).toBe(4);
    const blank = parts.indexOf('___');
    if (q.prompt.endsWith('¿Qué número sigue?')) expect(blank).toBe(3);
    else expect([1, 2]).toContain(blank);
    parts.forEach((p, i) => { if (i !== blank) expect(Number(p)).toBe(terms[i]); });
    return Number(v) === terms[blank];
  };
  for (const step of [2, 5, 7, 10]) {
    const spec: GeneratorSpec = { kind: 'series', id: 'ser', step, max: 200 };
    it(`step ${step}, max 200: a fixed selection, first third on multiples, then spread`, () => {
      const ids = generatorFacts(spec).map(f => f.id);
      expect(generatorFacts({ ...spec, id: 'other' }).map(f => f.id)).toEqual(ids);
      expect(ids.length).toBe(24);
      expect(new Set(ids).size).toBe(24);
      const starts = ids.map(Number);
      expect(starts[0]).toBe(0);
      for (const s of starts) expect(s + 3 * step).toBeLessThanOrEqual(200);
      starts.slice(0, 8).forEach(s => expect(s % step).toBe(0));
      starts.slice(8).forEach(s => expect(s % step).not.toBe(0));
      // spread: some in the lower half, some in the upper half of the range
      expect(starts.slice(8).some(s => s < 100 - 3 * step)).toBe(true);
      expect(starts.slice(8).some(s => s > 100)).toBe(true);
    });
    it(`step ${step}, max 200: every fact, every form, right answer`, () => {
      exhaust(spec, seriesRight({ step, max: 200 }), { seeds: 24 });
    });
  }
  it('every form shows up', () => {
    const spec: GeneratorSpec = { kind: 'series', id: 'ser', step: 5, max: 200 };
    const seen = new Set<string>();
    for (let s = 0; s < 60; s++) {
      const q = makeFactQuestion(spec, '45', createRng(s), CTX);
      seen.add(`${q.type}|${q.prompt}`);
    }
    expect([...seen].sort()).toEqual([
      'mcq|Cuenta de 5 en 5. ¿Qué número sigue?', 'mcq|¿De cuánto en cuánto avanza?', 'mcq|¿Qué número falta?',
      'number|Cuenta de 5 en 5. ¿Qué número sigue?', 'number|¿Qué número falta?',
    ]);
  });
  it('few possible starts: all of them, multiples first', () => {
    const ids = generatorFacts({ kind: 'series', id: 's', step: 2, max: 12 }).map(f => f.id);
    expect(ids[0]).toBe('0');
    expect([...ids].sort((a, b) => Number(a) - Number(b))).toEqual(['0', '1', '2', '3', '4', '5', '6']);
    expect(ids.slice(0, 4).map(Number).every(n => n % 2 === 0)).toBe(true);
    exhaust({ kind: 'series', id: 's', step: 2, max: 12 }, seriesRight({ step: 2, max: 12 }), { seeds: 30 });
    exhaust({ kind: 'series', id: 's', step: 100, max: 1000 }, seriesRight({ step: 100, max: 1000 }), { seeds: 6 });
  });
  it('label, hints, never the right step twice', () => {
    const spec: GeneratorSpec = { kind: 'series', id: 's', step: 2, max: 200 };
    expect(factLabel(spec, '45')).toBe('de 2 en 2 desde 45');
    for (let s = 0; s < 60; s++) {
      const q = makeFactQuestion(spec, '45', createRng(s), CTX);
      if (q.prompt.endsWith('sigue?')) expect(q.hint).toBe('Suma 2 al último número.');
      else expect(q.hint).toBe('Mira cuánto aumenta de un número al siguiente.');
      if (q.type === 'mcq' && q.prompt.startsWith('¿De cuánto')) {
        const texts = q.options.map(o => normalizeChoice(o).text);
        expect(texts.filter(t => t === 'De 2 en 2').length).toBe(1);
      }
    }
  });
});

describe('the shipped generators', () => {
  it('every generator in the shipped packs makes valid questions for every fact', () => {
    for (const pack of shippedPacks()) {
      const ctx: GenContext = { promptLang: pack.promptLang, targetLang: pack.targetLang, audience: pack.audience ?? 'all' };
      for (const u of pack.units) for (const s of u.skills) for (const g of s.generators ?? []) {
        for (const f of generatorFacts(g)) {
          for (let seed = 0; seed < 3; seed++) expectValid(makeFactQuestion(g, f.id, createRng(seed), ctx));
        }
      }
    }
  });
});
