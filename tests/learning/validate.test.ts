import { describe, expect, it } from 'vitest';
import { validateIndex, validatePack } from '../../src/core/learning';
import { testPack } from './fixtures';

type AnyObj = Record<string, any>;
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

/** Mutate a copy of the good pack and expect one error containing `msg` (and naming `path` when given). */
function expectError(mutate: (p: AnyObj) => void, msg: string | RegExp, path?: string) {
  const p = clone(testPack()) as AnyObj;
  mutate(p);
  const r = validatePack(p);
  expect(r.ok, `expected an error matching ${msg}`).toBe(false);
  if (r.ok) return;
  const hit = r.errors.find(e => (typeof msg === 'string' ? e.includes(msg) : msg.test(e)));
  expect(hit, `errors were:\n${r.errors.join('\n')}`).toBeTruthy();
  if (path) expect(hit!.startsWith(path), `path of "${hit}"`).toBe(true);
}

function expectWarning(mutate: (p: AnyObj) => void, msg: string) {
  const p = clone(testPack()) as AnyObj;
  mutate(p);
  const r = validatePack(p);
  expect(r.ok).toBe(true);
  expect(r.warnings.some(w => w.includes(msg)), `warnings were:\n${r.warnings.join('\n')}`).toBe(true);
}

const item = (p: AnyObj, i = 0) => p.units[0].skills[0].items[i];
const setItem = (p: AnyObj, q: AnyObj, i = 0) => { p.units[0].skills[0].items[i] = { id: `q${i}`, prompt: 'Pregunta', ...q }; };
const gen = (p: AnyObj) => p.units[0].skills[1].generators[0];

describe('validatePack: a good pack', () => {
  it('accepts the fixture with no errors or warnings and returns a copy', () => {
    const src = testPack();
    const r = validatePack(src);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.warnings).toEqual([]);
    expect(r.pack).toEqual(src);
    expect(r.pack).not.toBe(src);
  });
  it('rejects things that are not objects', () => {
    expect(validatePack(null).ok).toBe(false);
    expect(validatePack([]).ok).toBe(false);
    expect(validatePack('pack').ok).toBe(false);
  });
});

describe('validatePack: pack level', () => {
  it('id missing', () => expectError(p => { delete p.id; }, 'pack id is missing', 'pack'));
  it('id with bad characters', () => expectError(p => { p.id = 'Mate Tablas'; }, 'may only use lowercase'));
  it('id too long', () => expectError(p => { p.id = 'a'.repeat(41); }, 'longer than 40'));
  it('version not a positive integer', () => {
    expectError(p => { p.version = 0; }, 'version must be a positive whole number');
    expectError(p => { p.version = 1.5; }, 'version must be a positive whole number');
    expectError(p => { p.version = '1'; }, 'version must be a positive whole number');
  });
  it('empty title', () => expectError(p => { p.title = '  '; }, 'title is empty', 'pack'));
  it('bad subject', () => expectError(p => { p.subject = 'math'; }, 'subject must be one of'));
  it('bad promptLang / targetLang', () => {
    expectError(p => { p.promptLang = 'fr'; }, 'promptLang must be "es" or "en"');
    expectError(p => { delete p.targetLang; }, 'targetLang must be "es" or "en" (missing)');
  });
  it('bad audience', () => expectError(p => { p.audience = 'kids'; }, 'audience must be'));
  it('default not boolean', () => expectError(p => { p.default = 'yes'; }, 'default must be true or false'));
  it('bad color', () => expectError(p => { p.color = 'red'; }, 'color must be "#RRGGBB"'));
  it('no units', () => {
    expectError(p => { p.units = []; }, 'units must be a non-empty list');
    expectError(p => { delete p.units; }, 'units must be a non-empty list');
  });
  it('warns about unknown fields (typos)', () => expectWarning(p => { p.titel = 'x'; }, 'unknown field "titel"'));
});

describe('validatePack: units, skills, ids', () => {
  it('duplicate unit id', () => expectError(p => { p.units[1].id = 'u1'; }, 'unit id "u1" is used twice', 'units[1]'));
  it('unit without title', () => expectError(p => { p.units[0].title = ''; }, 'title is empty', 'units[0]'));
  it('unit without skills', () => expectError(p => { p.units[1].skills = []; }, 'skills must be a non-empty list'));
  it('duplicate skill id in a unit', () => expectError(p => { p.units[1].skills[1].id = 's4'; }, 'skill id "s4" is used twice'));
  it('skill with nothing to practise', () => expectError(p => { p.units[1].skills[0].items = []; }, 'no items and no generators'));
  it('skill id charset', () => expectError(p => { p.units[1].skills[0].id = 's 4'; }, 'skill id "s 4" may only use'));
  it('duplicate item id in the whole pack', () =>
    expectError(p => { p.units[1].skills[0].items[0].id = 'a1'; }, 'id "a1" is already used by units[0].skills[0].items[0]', 'units[1].skills[0].items[0] (id "a1")'));
  it('generator id clashing with an item id', () =>
    expectError(p => { gen(p).id = 'a2'; }, 'id "a2" is already used'));
  it('question id missing', () => expectError(p => { delete item(p).id; }, 'question id is missing'));
  it('teach card without text', () => expectError(p => { p.units[0].skills[0].teach[0].text = ''; }, 'text is empty', 'units[0].skills[0].teach[0]'));
  it('warns when a skill has few items and no generator', () =>
    expectWarning(p => { p.units[1].skills[0].items = p.units[1].skills[0].items.slice(0, 2); }, 'only 2 item(s) and no generator'));
});

describe('validatePack: questions', () => {
  it('unknown type', () => expectError(p => { item(p).type = 'essay'; }, 'type must be one of'));
  it('empty prompt', () => expectError(p => { item(p).prompt = ''; }, 'prompt is empty', 'units[0].skills[0].items[0] (id "a1")'));
  it('bad lang', () => expectError(p => { item(p).lang = 'de'; }, 'lang must be "es" or "en"'));
  it('bad say', () => {
    expectError(p => { item(p).say = 'hola'; }, 'say must be an object');
    expectError(p => { item(p).say = { text: '', lang: 'en' }; }, 'say.text is empty');
    expectError(p => { item(p).say = { text: 'hi', lang: 'xx' }; }, 'say.lang must be');
  });
  it('bad level', () => expectError(p => { item(p).level = 4; }, 'level must be 1, 2 or 3'));
  it('bad tags', () => expectError(p => { item(p).tags = ['ok', '']; }, 'tags must be a list'));
  it('empty hint / explain', () => {
    expectError(p => { item(p).hint = ''; }, 'hint is empty');
    expectError(p => { item(p).explain = ' '; }, 'explain is empty');
  });
  it('passage that does not exist', () => expectError(p => { p.units[0].skills[2].items[0].passage = 'nope'; }, 'passage "nope" does not exist'));

  it('mcq: answer out of range', () => expectError(p => { item(p).answer = 3; }, 'answer must be the index of the right option, 0-2'));
  it('mcq: answer not an integer', () => expectError(p => { item(p).answer = 'uno'; }, 'answer must be the index'));
  it('mcq: too few / too many options', () => {
    expectError(p => { item(p).options = ['solo']; item(p).answer = 0; }, 'mcq needs 2-6 options');
    expectError(p => { item(p).options = ['1', '2', '3', '4', '5', '6', '7']; }, 'mcq needs 2-6 options');
  });
  it('mcq: duplicate options', () => expectError(p => { item(p).options = ['uno', 'dos', 'uno']; }, 'same option as', 'units[0].skills[0].items[0] (id "a1").options[2]'));
  it('mcq: duplicate picture options', () =>
    expectError(p => { item(p).options = [{ visual: { kind: 'emoji', value: '🐱' } }, { visual: { kind: 'emoji', value: '🐱' } }]; }, 'same option as'));
  it('mcq: options that differ only in capitals are allowed', () => {
    const p = clone(testPack()) as AnyObj;
    item(p).options = ['Leo vive aquí.', 'leo vive aquí.'];
    expect(validatePack(p).ok).toBe(true);
  });
  it('mcq: an empty option', () => expectError(p => { item(p).options = ['uno', '']; }, 'is an empty text'));
  it('mcq: option object without text or visual', () => expectError(p => { item(p).options = ['uno', { say: { text: 'x', lang: 'es' } }]; }, 'needs a "text" or a "visual"'));
  it('tf: answer must be boolean', () => expectError(p => setItem(p, { type: 'tf', answer: 'true' }), 'tf answer must be true or false'));
  it('match: pair count', () => {
    expectError(p => setItem(p, { type: 'match', pairs: [{ left: 'a', right: 'b' }] }), 'match needs 2-8 pairs');
    expectError(p => setItem(p, { type: 'match', pairs: Array.from({ length: 9 }, (_, i) => ({ left: `l${i}`, right: `r${i}` })) }), 'match needs 2-8 pairs');
  });
  it('match: sides must be distinct', () =>
    expectError(p => setItem(p, { type: 'match', pairs: [{ left: 'a', right: 'x' }, { left: 'b', right: 'x' }] }), 'the sides must be distinct'));
  it('match: missing side', () => expectError(p => setItem(p, { type: 'match', pairs: [{ left: 'a' }, { left: 'b', right: 'y' }] }), '"right" is missing'));
  it('memory: all cards distinct', () =>
    expectError(p => setItem(p, { type: 'memory', pairs: [{ a: 'cat', b: '🐱' }, { a: '🐱', b: 'gato' }] }), 'the sides must be distinct'));
  it('memory: pair count', () => expectError(p => setItem(p, { type: 'memory', pairs: [] }), 'memory needs 2-8 pairs'));
  it('order: at least 2 tokens', () => expectError(p => setItem(p, { type: 'order', tokens: ['solo'] }), 'order needs at least 2 tokens'));
  it('order: empty token', () => expectError(p => setItem(p, { type: 'order', tokens: ['a', ''] }), 'is empty', 'units[0].skills[0].items[0] (id "q0").tokens[1]'));
  it('order: a distractor equal to a token', () =>
    expectError(p => setItem(p, { type: 'order', tokens: ['I', 'am'], distractors: ['am'] }), 'is also a token'));
  it('fill: blanks and answers must match', () => {
    expectError(p => setItem(p, { type: 'fill', text: 'I ___ ___.', answers: [['am']] }), 'text has 2 blank(s) but answers has 1 entry');
    expectError(p => setItem(p, { type: 'fill', text: 'No blank here.', answers: [] }), 'text has no "___" blank');
  });
  it('fill: every blank needs an accepted answer', () =>
    expectError(p => setItem(p, { type: 'fill', text: 'I ___ happy.', answers: [[]], bank: ['am', 'is'] }), 'must be a non-empty list of accepted answers'));
  it('fill: the first accepted answer must be in the bank', () =>
    expectError(p => setItem(p, { type: 'fill', text: 'I ___ happy.', answers: [['am']], bank: ['is', 'are'] }), 'first accepted answer "am" is not in the bank'));
  it('fill: bank words twice', () =>
    expectError(p => setItem(p, { type: 'fill', text: 'I ___ happy.', answers: [['am']], bank: ['am', 'Am'] }), 'appears twice'));
  it('fill: warns without a bank for peque', () =>
    expectWarning(p => setItem(p, { type: 'fill', text: 'I ___ happy.', answers: [['am']] }), 'fill without a bank'));
  it('fill: no warning without a bank for grande', () => {
    const p = clone(testPack({ audience: 'grande' })) as AnyObj;
    setItem(p, { type: 'fill', text: 'I ___ happy.', answers: [['am']] });
    const r = validatePack(p);
    expect(r.ok && r.warnings.length).toBe(0);
  });
  it('spell: word of letters only', () => {
    expectError(p => setItem(p, { type: 'spell', word: '' }), 'spell needs a non-empty "word"');
    expectError(p => setItem(p, { type: 'spell', word: 'abc1' }), 'may only contain letters');
    expectError(p => setItem(p, { type: 'spell', word: ' cat' }), 'may only contain letters');
  });
  it('spell: spaces, apostrophes and accents are fine', () => {
    for (const word of ["ice cream", "o'clock", 'canción', 'niño']) {
      const p = clone(testPack()) as AnyObj;
      setItem(p, { type: 'spell', word });
      expect(validatePack(p).ok, word).toBe(true);
    }
  });
  it('spell: extraLetters range', () => expectError(p => setItem(p, { type: 'spell', word: 'cat', extraLetters: 9 }), 'extraLetters must be'));
  it('number: finite answer', () => {
    expectError(p => setItem(p, { type: 'number', answer: '7' }), 'number answer must be a finite number');
    expectError(p => setItem(p, { type: 'number', answer: null }), 'number answer must be a finite number');
  });
  it('sort: group count', () => {
    expectError(p => setItem(p, { type: 'sort', groups: [{ label: 'A', items: ['x'] }] }), 'sort needs 2-4 groups');
    expectError(p => setItem(p, { type: 'sort', groups: 'AB'.repeat(3).split('').map((l, i) => ({ label: l + i, items: [`i${i}`] })) }), 'sort needs 2-4 groups');
  });
  it('sort: labels distinct, items present and distinct', () => {
    expectError(p => setItem(p, { type: 'sort', groups: [{ label: 'A', items: ['x'] }, { label: 'a', items: ['y'] }] }), 'is the same as groups[0]');
    expectError(p => setItem(p, { type: 'sort', groups: [{ label: 'A', items: [] }, { label: 'B', items: ['y'] }] }), 'needs at least one item');
    expectError(p => setItem(p, { type: 'sort', groups: [{ label: 'A', items: ['x'] }, { label: 'B', items: ['x'] }] }), 'same item as');
    expectError(p => setItem(p, { type: 'sort', groups: [{ label: '', items: ['x'] }, { label: 'B', items: ['y'] }] }), 'label is empty');
  });
  it('warns about long prompts and options for peque', () => {
    expectWarning(p => { item(p).prompt = 'x'.repeat(141); }, 'over 140 is long');
    expectWarning(p => { item(p).options = ['y'.repeat(61), 'dos']; }, 'over 60 is long');
  });
});

describe('validatePack: visuals', () => {
  const vis = (v: unknown) => (p: AnyObj) => { item(p).visual = v; };
  it('unknown kind', () => expectError(vis({ kind: 'photo' }), 'visual.kind must be one of'));
  it('emoji/text need a value', () => {
    expectError(vis({ kind: 'emoji', value: '' }), 'visual emoji needs');
    expectError(vis({ kind: 'text' }), 'visual text needs');
  });
  it('clock h 1-12, m 0-59', () => {
    expectError(vis({ kind: 'clock', h: 0, m: 0 }), 'clock visual: h must be');
    expectError(vis({ kind: 'clock', h: 13, m: 0 }), 'clock visual: h must be');
    expectError(vis({ kind: 'clock', h: 3, m: 60 }), 'clock visual: m must be');
    expectError(vis({ kind: 'clock', h: 3, m: 7.5 }), 'clock visual: m must be');
  });
  it('fraction filled <= parts, parts 1-12, shape', () => {
    expectError(vis({ kind: 'fraction', shape: 'circle', parts: 4, filled: 5 }), 'not more than parts');
    expectError(vis({ kind: 'fraction', shape: 'circle', parts: 13, filled: 1 }), 'parts must be 1-12');
    expectError(vis({ kind: 'fraction', shape: 'star', parts: 4, filled: 1 }), 'shape must be');
  });
  it('dots within 1-12', () => {
    expectError(vis({ kind: 'dots', rows: 0, cols: 3 }), 'rows must be 1-12');
    expectError(vis({ kind: 'dots', rows: 3, cols: 13 }), 'cols must be 1-12');
  });
  it('numberline sane', () => {
    expectError(vis({ kind: 'numberline', min: 5, max: 5, step: 1 }), 'min < max');
    expectError(vis({ kind: 'numberline', min: 0, max: 10, step: 0 }), 'step must be a positive');
    expectError(vis({ kind: 'numberline', min: 0, max: 100, step: 1 }), 'at most 20 steps');
    expectError(vis({ kind: 'numberline', min: 0, max: 10, step: 1, mark: 11 }), 'mark must be between');
  });
  it('icon needs an id', () => expectError(vis({ kind: 'icon' }), 'visual icon needs'));
  it('column: op, whole numbers 0-9999, a >= b for sub, solved boolean, unknown keys', () => {
    for (const ok of [{ kind: 'column', op: 'add', a: 156, b: 278 }, { kind: 'column', op: 'sub', a: 503, b: 247, solved: true }, { kind: 'column', op: 'sub', a: 0, b: 0 }]) {
      const p = clone(testPack()) as AnyObj;
      item(p).visual = ok;
      expect(validatePack(p)).toMatchObject({ ok: true, warnings: [] });
    }
    expectError(vis({ kind: 'column', op: 'mul', a: 1, b: 2 }), 'column visual: op must be');
    expectError(vis({ kind: 'column', op: 'add', a: 10000, b: 2 }), 'column visual: a must be a whole number 0-9999');
    expectError(vis({ kind: 'column', op: 'add', a: 12, b: -1 }), 'column visual: b must be');
    expectError(vis({ kind: 'column', op: 'add', a: 1.5, b: 2 }), 'column visual: a must be');
    expectError(vis({ kind: 'column', op: 'sub', a: 247, b: 503 }), 'for "sub" a (247) may not be smaller than b (503)');
    expectError(vis({ kind: 'column', op: 'add', a: 1, b: 2, solved: 'yes' }), 'solved must be true or false');
    expectWarning(vis({ kind: 'column', op: 'add', a: 1, b: 2, answer: 3 }), 'unknown field "answer"');
  });
  it('visual inside an option is checked too', () =>
    expectError(p => { item(p).options = ['uno', { visual: { kind: 'clock', h: 25, m: 0 } }]; }, 'clock visual: h must be', 'units[0].skills[0].items[0] (id "a1").options[1]'));
});

describe('validatePack: passages', () => {
  it('passage without text', () => expectError(p => { p.passages[0].text = ''; }, 'text is empty', 'passages[0] (id "story")'));
  it('duplicate passage id', () => expectError(p => { p.passages.push({ id: 'story', text: 'Otra.' }); }, 'passage id "story" is used twice'));
  it('passages not a list', () => expectError(p => { p.passages = {}; }, 'passages must be a list'));
  it('warns about an unused passage', () => expectWarning(p => { p.passages.push({ id: 'extra', text: 'Nadie me usa.' }); }, 'no question uses this passage'));
  it('warns about a long passage for peque (over 120 words)', () =>
    expectWarning(p => { p.passages[0].text = 'palabra '.repeat(121); }, '121 words (over 120'));
  it('allows up to 350 words for grande, then warns', () => {
    const p = clone(testPack({ audience: 'grande' })) as AnyObj;
    p.passages[0].text = 'palabra '.repeat(200);
    expect(validatePack(p)).toMatchObject({ ok: true, warnings: [] });
    p.passages[0].text = 'palabra '.repeat(351);
    const r = validatePack(p);
    expect(r.ok && r.warnings.some(w => w.includes('351 words'))).toBe(true);
  });
});

describe('validatePack: generators', () => {
  it('unknown kind', () => expectError(p => { gen(p).kind = 'division'; }, 'kind must be one of'));
  it('times_table: tables 1-12, unique, non-empty', () => {
    expectError(p => { gen(p).tables = []; }, 'tables must be a non-empty list');
    expectError(p => { gen(p).tables = [13]; }, 'tables must be a non-empty list of different whole numbers 1-12');
    expectError(p => { gen(p).tables = [3, 3]; }, 'tables must be');
  });
  it('times_table: max and forms', () => {
    expectError(p => { gen(p).max = 13; }, 'max must be a whole number 1-12');
    expectError(p => { gen(p).forms = ['product', 'division']; }, 'forms must be');
    expectError(p => { gen(p).forms = []; }, 'forms must be');
  });
  it('add_sub', () => {
    expectError(p => { p.units[0].skills[1].generators[0] = { kind: 'add_sub', id: 'g', op: 'times', max: 20 }; }, 'op must be');
    expectError(p => { p.units[0].skills[1].generators[0] = { kind: 'add_sub', id: 'g', op: 'add', max: 1000 }; }, 'max must be a whole number 2-100');
    expectError(p => { p.units[0].skills[1].generators[0] = { kind: 'add_sub', id: 'g', op: 'add', max: 20, carry: 'no' }; }, 'carry must be');
  });
  it('clock', () => {
    expectError(p => { p.units[0].skills[1].generators[0] = { kind: 'clock', id: 'g', lang: 'en', step: 10 }; }, 'step must be 60, 30, 15 or 5');
    expectError(p => { p.units[0].skills[1].generators[0] = { kind: 'clock', id: 'g', step: 30 }; }, 'lang must be');
    expectError(p => { p.units[0].skills[1].generators[0] = { kind: 'clock', id: 'g', lang: 'en', step: 30, ask: ['write'] }; }, 'ask must be');
  });
  it('fraction', () => {
    expectError(p => { p.units[0].skills[1].generators[0] = { kind: 'fraction', id: 'g', denominators: [1, 2] }; }, 'denominators must be a non-empty list of different whole numbers 2-12');
    expectError(p => { p.units[0].skills[1].generators[0] = { kind: 'fraction', id: 'g', denominators: [2], shapes: ['star'] }; }, 'shapes must be');
  });
  it('number_words', () => {
    expectError(p => { p.units[0].skills[1].generators[0] = { kind: 'number_words', id: 'g', lang: 'en', min: 20, max: 10 }; }, 'min (20) is greater than max (10)');
    expectError(p => { p.units[0].skills[1].generators[0] = { kind: 'number_words', id: 'g', lang: 'en', min: 0, max: 1001 }; }, 'max must be a whole number 0-1000');
    expectError(p => { p.units[0].skills[1].generators[0] = { kind: 'number_words', id: 'g', lang: 'en', min: -1, max: 10 }; }, 'min must be');
  });
  it('compare', () => {
    expectError(p => { p.units[0].skills[1].generators[0] = { kind: 'compare', id: 'g', max: 5 }; }, 'max must be a whole number 10-100000');
  });
  it('column_op', () => {
    const set = (g: AnyObj) => (p: AnyObj) => { p.units[0].skills[1].generators[0] = g; };
    for (const g of [{ kind: 'column_op', id: 'g', op: 'add', digits: 2 }, { kind: 'column_op', id: 'g', op: 'sub', digits: 3, regroup: false }]) {
      const p = clone(testPack()) as AnyObj;
      set(g)(p);
      expect(validatePack(p)).toMatchObject({ ok: true, warnings: [] });
    }
    expectError(set({ kind: 'column_op', id: 'g', op: 'mixed', digits: 2 }), 'op must be "add" or "sub"');
    expectError(set({ kind: 'column_op', id: 'g', op: 'add', digits: 4 }), 'digits must be 2 or 3, not 4');
    expectError(set({ kind: 'column_op', id: 'g', op: 'add' }), 'digits must be 2 or 3');
    expectError(set({ kind: 'column_op', id: 'g', op: 'add', digits: 2, regroup: 'si' }), 'regroup must be true or false');
    expectWarning(set({ kind: 'column_op', id: 'g', op: 'add', digits: 2, carry: true }), 'unknown field "carry"');
  });
  it('series', () => {
    const set = (g: AnyObj) => (p: AnyObj) => { p.units[0].skills[1].generators[0] = g; };
    for (const g of [{ kind: 'series', id: 'g', step: 5, max: 200 }, { kind: 'series', id: 'g', step: 100, max: 1000 }, { kind: 'series', id: 'g', step: 2, max: 12 }]) {
      const p = clone(testPack()) as AnyObj;
      set(g)(p);
      expect(validatePack(p)).toMatchObject({ ok: true, warnings: [] });
    }
    expectError(set({ kind: 'series', id: 'g', step: 1, max: 100 }), 'step must be a whole number 2-100');
    expectError(set({ kind: 'series', id: 'g', step: 101, max: 1000 }), 'step must be a whole number 2-100');
    expectError(set({ kind: 'series', id: 'g', step: 2.5, max: 100 }), 'step must be');
    expectError(set({ kind: 'series', id: 'g', step: 10, max: 50 }), 'max (50) must be at least 6 × step (60)');
    expectError(set({ kind: 'series', id: 'g', step: 10, max: 1001 }), 'max must be a whole number 1-1000');
    expectError(set({ kind: 'series', id: 'g', step: 10 }), 'max must be');
    expectWarning(set({ kind: 'series', id: 'g', step: 5, max: 100, start: 3 }), 'unknown field "start"');
  });
  it('generator id charset', () => expectError(p => { gen(p).id = 'T3'; }, 'generator id "T3" may only use'));
});

describe('validateIndex', () => {
  const good = () => ({
    updated: '2026-12-18',
    packs: [{ id: 'tp', file: 'packs/tp.json', version: 1, title: 'Pack', subject: 'mate', default: true, audience: 'peque' }],
  });
  it('accepts a good index', () => expect(validateIndex(good()).ok).toBe(true));
  it('rejects a pack listed twice', () => {
    const i = good(); i.packs.push({ ...i.packs[0], file: 'packs/other.json' });
    const r = validateIndex(i);
    expect(!r.ok && r.errors.some(e => e.includes('listed twice'))).toBe(true);
  });
  it('rejects a file listed twice', () => {
    const i = good(); i.packs.push({ ...i.packs[0], id: 'other' });
    const r = validateIndex(i);
    expect(!r.ok && r.errors.some(e => e.includes('file "packs/tp.json" is listed twice'))).toBe(true);
  });
  it('rejects bad files, versions, subjects, audiences and dates', () => {
    const cases: [(i: AnyObj) => void, string][] = [
      [i => { i.packs[0].file = '../secret.json'; }, 'file must be a relative path'],
      [i => { i.packs[0].file = '/abs.json'; }, 'file must be a relative path'],
      [i => { i.packs[0].version = 0; }, 'version must be'],
      [i => { i.packs[0].subject = 'art'; }, 'subject must be'],
      [i => { i.packs[0].audience = 'kids'; }, 'audience must be'],
      [i => { i.updated = 'yesterday'; }, 'updated must be a real date'],
      [i => { i.updated = '2026-13-45'; }, 'updated must be a real date'],
      [i => { i.updated = '2026-01-01garbage'; }, 'updated must be a real date'],
      [i => { i.packs[0].file = 'packs//a.json'; }, 'file must be a relative path'],
      [i => { i.packs[0].file = 'packs/.hidden.json'; }, 'file must be a relative path'],
      [i => { i.packs = 'none'; }, 'packs must be a list'],
    ];
    for (const [mut, msg] of cases) {
      const i = good() as AnyObj; mut(i);
      const r = validateIndex(i);
      expect(!r.ok && r.errors.some(e => e.includes(msg)), msg).toBe(true);
    }
  });
});
