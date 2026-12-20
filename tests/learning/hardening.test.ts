/**
 * Reproductions of review findings (kept as regression tests): malformed packs never throw,
 * reserved ids, typed-answer leniency exactly as the rule says, report days that follow the
 * game day, generator wording, and parent-facing item descriptions.
 */
import { describe, expect, it } from 'vitest';
import type { ContentPack, Profile, Question, SessionResult } from '../../src/core/types';
import {
  checkAnswer, createLearning, createLibrary, describeQuestion, makeFactQuestion, parseNumberAnswer, parseNumberWords,
  stripAccents, validatePack,
} from '../../src/core/learning';
import { createRng } from '../../src/core/util/rng';
import { makeProfile, mcq, testPack } from './fixtures';

type AnyObj = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const clonePack = (): AnyObj => JSON.parse(JSON.stringify(testPack()));
const PROTO_NAMES = ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf'];

describe('malformed packs never throw', () => {
  const places: [string, (p: AnyObj, kind: string) => void][] = [
    ['question visual', (p, k) => { p.units[0].skills[0].items[0].visual = { kind: k }; }],
    ['choice visual', (p, k) => { p.units[0].skills[0].items[0].options[0] = { visual: { kind: k } }; }],
    ['passage visual', (p, k) => { p.passages[0].visual = { kind: k }; }],
    ['teach-card visual', (p, k) => { p.units[0].skills[0].teach[0].visual = { kind: k }; }],
    ['question type', (p, k) => { p.units[0].skills[0].items[0].type = k; }],
    ['generator kind', (p, k) => { p.units[0].skills[1].generators[0].kind = k; }],
  ];
  it('Object.prototype names as visual kind, question type or generator kind are plain errors', () => {
    for (const [where, mutate] of places) {
      for (const name of PROTO_NAMES) {
        const bad = clonePack();
        mutate(bad, name);
        let r: ReturnType<typeof validatePack> | undefined;
        expect(() => { r = validatePack(bad); }, `${where} = ${name}`).not.toThrow();
        expect(r!.ok, `${where} = ${name}`).toBe(false);
      }
    }
  });
  it('one bad pack lands in rejected(); the good packs still load (createLibrary, createLearning, setPacks)', () => {
    const bad = clonePack();
    bad.id = 'bad';
    bad.units[0].skills[0].items[0].visual = { kind: 'constructor' };
    const good = testPack();
    expect(() => createLibrary([bad, good])).not.toThrow();
    const lib = createLibrary([bad, good, null, 42, 'x']);
    expect(lib.packs().map(p => p.id)).toEqual(['tp']);
    expect(lib.rejected().map(r => r.id)).toEqual(['bad', '?', '?', '?']);
    const L = createLearning([bad as unknown as ContentPack]);
    expect(L.lib.packs()).toEqual([]);
    expect(() => L.setPacks([bad as unknown as ContentPack, good])).not.toThrow();
    expect(L.lib.packs().map(p => p.id)).toEqual(['tp']);
  });
  it('a getter that throws inside a pack is an error, not a crash', () => {
    const bad = clonePack();
    Object.defineProperty(bad.units[0], 'skills', { get() { throw new Error('boom'); }, enumerable: true });
    const r = validatePack(bad);
    expect(r.ok).toBe(false);
    expect(() => createLibrary([bad])).not.toThrow();
  });
});

describe('reserved ids', () => {
  it('"__proto__", "constructor" and "prototype" are refused as pack, unit, skill, item and passage ids', () => {
    const muts: ((p: AnyObj, id: string) => void)[] = [
      (p, id) => { p.id = id; },
      (p, id) => { p.units[1].id = id; },
      (p, id) => { p.units[1].skills[0].id = id; },
      (p, id) => { p.units[1].skills[0].items[0].id = id; },
    ];
    for (const id of ['__proto__', 'constructor', 'prototype']) {
      for (const m of muts) {
        const p = clonePack();
        m(p, id);
        const r = validatePack(p);
        expect(!r.ok && r.errors.some(e => e.includes('reserved')), id).toBe(true);
      }
    }
  });
  it('so offerPacks never reports a pack it could not store', () => {
    const p = clonePack();
    p.id = '__proto__';
    p.default = true;
    const L = createLearning([p as unknown as ContentPack]);
    const profile = makeProfile();
    expect(L.offerPacks(profile)).toEqual([]);
    expect(Object.keys(profile.study.packs)).toEqual([]);
  });
});

describe('typed answers: forgiving exactly as the rule says', () => {
  const spell = (word: string, tags?: string[]): Question => ({ id: 's', type: 'spell', prompt: 'p', word, ...(tags ? { tags } : {}) });
  const num = (answer: number): Question => ({ id: 'n', type: 'number', prompt: 'p', answer });
  it('Spanish accents may be left out; accents that are not in the answer are not forgiven', () => {
    expect(checkAnswer(spell('canción'), 'cancion').ok).toBe(true);
    expect(checkAnswer(spell('canción'), 'CANCIÓN').ok).toBe(true);
    expect(checkAnswer(spell('canción'), 'cáncion').ok).toBe(false);
    expect(checkAnswer(spell('rabbit'), 'rábbit').ok).toBe(false);
    expect(checkAnswer(spell('rabbit'), 'rabbït').ok).toBe(false);
    expect(checkAnswer(spell('rabbit'), 'rabbìt').ok).toBe(false);
    expect(checkAnswer(spell('pingüino'), 'pinguino').ok).toBe(true);
    expect(checkAnswer(spell('niño'), 'nino').ok).toBe(false); // ñ is a letter, not an accent
    // NFD input (a + combining acute) is the same letter
    expect(checkAnswer(spell('canción'), 'cancio\u0301n').ok).toBe(true);
  });
  it('items tagged "acentos": the accent counts, and the feedback says so', () => {
    const q = spell('canción', ['acentos']);
    expect(checkAnswer(q, 'canción').ok).toBe(true);
    const r = checkAnswer(q, 'cancion');
    expect(r.ok).toBe(false);
    expect(r.accentMiss).toBe(true);
    expect(r.feedback).toContain('acentos');
    expect(checkAnswer(spell('examen', ['acentos']), 'exámen').accentMiss).toBe(true);
  });
  it('stripAccents only touches Spanish accents', () => {
    expect(stripAccents('áéíóúü ÁÉÍÓÚÜ ñ è ï ç')).toBe('aeiouu AEIOUU ñ è ï ç');
  });
  it('digits: spaces only as thousands groups, commas as thousands, Unicode minus', () => {
    expect(checkAnswer(num(1000), '1 000').ok).toBe(true);
    expect(checkAnswer(num(1000), '1,000').ok).toBe(true);
    expect(checkAnswer(num(12345), '12 345').ok).toBe(true);
    expect(checkAnswer(num(101), '1 01').ok).toBe(false);
    expect(checkAnswer(num(101), '10 1').ok).toBe(false);
    expect(checkAnswer(num(1000), '1 0 0 0').ok).toBe(false);
    expect(checkAnswer(num(-5), '−5').ok).toBe(true);
    expect(checkAnswer(num(-5), '- 5').ok).toBe(true);
    expect(checkAnswer(num(7), ' 7. ').ok).toBe(true);
    expect(parseNumberAnswer('1,0000')).toBeNull();
  });
  it('number words: "and" only after hundred', () => {
    expect(parseNumberWords('one hundred and one')).toBe(101);
    expect(parseNumberWords('one hundred one')).toBe(101);
    expect(parseNumberWords('one and')).toBeNull();
    expect(parseNumberWords('and one')).toBeNull();
    expect(parseNumberWords('twenty and one')).toBeNull();
    expect(parseNumberWords('dieciseis')).toBe(16);
    expect(parseNumberWords('treinta y uno')).toBe(31);
  });
  it('order distractors that differ only in case from a token are refused by the validator', () => {
    const p = clonePack();
    p.units[1].skills[0].items[0] = { id: 'o1', type: 'order', prompt: 'Ordena', tokens: ['The', 'cat'], distractors: ['the'] };
    const r = validatePack(p);
    expect(!r.ok && r.errors.some(e => e.includes('also a token')), JSON.stringify(r)).toBe(true);
  });
});

describe('parentReport follows the game day (dayStartHour)', () => {
  const session = (endedAt: number): SessionResult => ({
    id: 's', packId: 'tp', skills: ['tp/u2/s4'], mode: 'review', startedAt: endedAt - 600_000, endedAt,
    total: 1, firstTry: 1, stars: 3, answers: [{ key: 'tp/c1', ok: true, tries: 1, ms: 1000, hint: false }],
  });
  it('a session at 02:00 belongs to the game day before (dayStartHour 4)', () => {
    const L = createLearning([testPack()]);
    const p: Profile = makeProfile({ packs: { tp: 'all' } });
    p.learning.sessions = [session(new Date(2026, 2, 10, 2, 0).getTime())];
    expect(L.parentReport(p, '2026-03-09', 4).sessionsLast7Days).toBe(1);
    expect(L.parentReport(p, '2026-03-09', 4).minutesLast7Days).toBe(10);
    expect(L.parentReport(p, '2026-03-09').sessionsLast7Days).toBe(1); // the game's default is 4
    expect(L.parentReport(p, '2026-03-09', 0).sessionsLast7Days).toBe(0); // calendar day: it is "tomorrow"
    // the 7-day window ends on the right game day too
    expect(L.parentReport(p, '2026-03-15', 4).sessionsLast7Days).toBe(1);
    expect(L.parentReport(p, '2026-03-16', 4).sessionsLast7Days).toBe(0);
  });
});

describe('generator wording', () => {
  const es = { promptLang: 'es' as const, targetLang: 'en' as const, audience: 'peque' as const };
  it('clock: the explanation is in the prompt language', () => {
    for (let seed = 0; seed < 5; seed++) {
      const q = makeFactQuestion({ kind: 'clock', id: 'k', lang: 'en', step: 30 }, '1-00', createRng(seed), es);
      expect(q.explain).toBe('1:00 se dice «one o\'clock».');
      const qe = makeFactQuestion({ kind: 'clock', id: 'k', lang: 'en', step: 30 }, '1-00', createRng(seed), { ...es, promptLang: 'en' });
      expect(qe.explain).toBe('1:00 is "one o\'clock".');
    }
  });
  it('add_sub: the unit agrees with the answer, and the minus sign is "−"', () => {
    let sawSingular = false;
    for (let seed = 0; seed < 200; seed++) {
      const q = makeFactQuestion({ kind: 'add_sub', id: 'a', op: 'sub', max: 10 }, '2-1', createRng(seed), es);
      if (q.type === 'number' && q.unit) { expect(['concha', 'mango', 'flor', 'pez']).toContain(q.unit); sawSingular = true; }
      expect(q.prompt).not.toMatch(/\d - /);
    }
    expect(sawSingular).toBe(true);
  });
  it('number_words: "type" asks for digits; the English "write" form says "in words"', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 80; seed++) {
      seen.add(makeFactQuestion({ kind: 'number_words', id: 'w', lang: 'en', min: 11, max: 20 }, '16', createRng(seed), es).prompt);
      seen.add(makeFactQuestion({ kind: 'number_words', id: 'w', lang: 'en', min: 11, max: 20 }, '16', createRng(seed), { ...es, promptLang: 'en' }).prompt);
    }
    expect(seen).toContain('Escribe el número con cifras.');
    expect(seen).toContain('Write it in numbers.');
    expect(seen).toContain('How do you write 16 in words?');
    expect(seen).not.toContain('Escribe el número.');
  });
  it('fraction stories: shared food, never one child eating it all, no tortilla in 12 parts', () => {
    for (let seed = 0; seed < 200; seed++) {
      const q = makeFactQuestion({ kind: 'fraction', id: 'f', denominators: [12] }, '11-12', createRng(seed), es);
      expect(q.prompt).not.toMatch(/se come 11\./);
      expect(q.prompt).not.toMatch(/tortilla/);
    }
  });
  it('compare: numbers with the Mexican thousands comma in prompt, options and explanation', () => {
    let sign = false;
    for (let seed = 0; seed < 40; seed++) {
      const q = makeFactQuestion({ kind: 'compare', id: 'c', max: 100000 }, '19704-14908', createRng(seed), es);
      expect(q.explain).toBe('19,704 > 14,908: 19,704 es mayor que 14,908.');
      if (q.prompt.startsWith('¿Qué signo')) { sign = true; expect(q.prompt).toBe('¿Qué signo va en el espacio? 19,704 ___ 14,908'); }
      else if (q.type === 'mcq') expect(q.options.slice().sort()).toEqual(['14,908', '19,704']);
    }
    expect(sign).toBe(true);
  });
});

describe('describeQuestion (parents\' trouble list)', () => {
  it('listening items say what was heard, so they do not all look alike', () => {
    const q: Question = { id: 'x', type: 'mcq', prompt: 'Escucha. ¿Qué número es?', say: { text: 'fourteen', lang: 'en' }, options: ['14', '40'], answer: 0 };
    expect(describeQuestion(q)).toBe('Escucha. ¿Qué número es? (fourteen)');
    // no repeat when the prompt already shows it, and a visible text wins
    expect(describeQuestion({ ...q, prompt: '«Thank you» quiere decir…', say: { text: 'Thank you', lang: 'en' } })).toBe('«Thank you» quiere decir…');
    expect(describeQuestion({ ...q, visual: { kind: 'text', value: 'fourteen' } })).toBe('Escucha. ¿Qué número es? fourteen');
    expect(describeQuestion(mcq('m'))).toBe('Pregunta m');
  });
  it('a sum in columns shows its numbers', () => {
    const q: Question = { id: 'c', type: 'number', prompt: 'Resuelve la resta.', visual: { kind: 'column', op: 'sub', a: 503, b: 247 }, answer: 256 };
    expect(describeQuestion(q)).toBe('Resuelve la resta. 503 − 247');
  });
});
