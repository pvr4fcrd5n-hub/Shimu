/** The validator and the pieces of the English lessons: a pack that has them all passes, and each mistake is named. */
import { describe, expect, it } from 'vitest';
import { validatePack } from '../../src/core/learning';
import { PACK_NAMES } from '../../src/data/lessonNames';
import { LESSON_THINGS } from '../../src/data/lessonThings';
import { CATALOGS } from '../../src/data';
import { lessonsPack } from './lessons_en';

/* eslint-disable @typescript-eslint/no-explicit-any */
type P = any;
const check = (change: (p: P) => void, names: typeof PACK_NAMES | null = PACK_NAMES) => {
  const p = JSON.parse(JSON.stringify(lessonsPack())) as P;
  change(p);
  return validatePack(p, names ?? undefined);
};
const pic = (p: P) => p.pictures[0];
const sounds = (p: P) => p.units[0].skills[0].items;
const sheet = (p: P) => p.units[0].skills[1].items;

describe('a pack with every new piece', () => {
  it('passes with no errors and no warnings, with the names and without them', () => {
    for (const v of [check(() => {}), check(() => {}, null)]) expect([v.ok ? [] : v.errors, v.warnings]).toEqual([[], []]);
  });
  it('the names come from the catalogue; what is held or hangs is a thing of it', () => {
    for (const n of ['drum', 'cat', 'soccer_ball']) expect((PACK_NAMES.things as Set<string>).has(n)).toBe(true);
    for (const n of ['ana', 'grandma', 'tula', 'robin', 'mora', 'you']) expect((PACK_NAMES.people as Set<string>).has(n)).toBe(true);
    for (const n of [...PACK_NAMES.held, ...PACK_NAMES.walls]) expect((PACK_NAMES.things as Set<string>).has(n)).toBe(true);
    // an item behind a thing exists in the game
    for (const [id, t] of Object.entries(LESSON_THINGS)) if (t.item) expect(CATALOGS.items[t.item], id).toBeDefined();
  });
  it('without names an unknown one is let through (the engine loads what the loader already checked)', () => {
    expect(check(p => { pic(p).things[0].is = 'zebra'; }, null).ok).toBe(true);
  });
});

describe('errors', () => {
  const cases: [string, (p: P) => void, string][] = [
    ['unknown thing alone', p => { p.units[0].skills[0].teach[0].visual.is = 'zebra'; }, 'there is no thing called "zebra"'],
    ['a name every object has', p => { pic(p).things[0].is = 'constructor'; }, 'there is no thing called "constructor"'],
    ['unknown thing in a picture', p => { pic(p).things[0].is = 'zebra'; }, 'pictures[0] (id "park").things[0]: is: there is no thing called "zebra"'],
    ['unknown person', p => { pic(p).cast[0].who = 'pedro'; }, 'there is no person called "pedro"'],
    ['unknown place', p => { pic(p).place = 'moon'; }, 'there is no place called "moon"'],
    ['unknown act', p => { pic(p).cast[0].does = 'fly'; }, 'there is no act called "fly"'],
    ['holds something that is not for the hand', p => { pic(p).cast[0].holds = 'bed'; }, 'holds "bed" cannot be held'],
    ['on something that is not there', p => { pic(p).things[3].on = 'table'; }, 'there is no "table" among the things'],
    ['on the third bench of two', p => { pic(p).things[3].on = 'bench#3'; }, 'there is no "bench#3"'],
    ['on itself', p => { pic(p).things[1].on = 'bench'; }, 'stands on it, or is the same thing'],
    ['two things on each other', p => { pic(p).things[1].on = 'cat'; }, 'stands on it, or is the same thing'],
    ['a picture that does not exist', p => { sounds(p)[1].visual.id = 'zoo'; }, 'picture "zoo" does not exist in "pictures"'],
    ['picture id twice', p => { p.pictures[1].id = 'park'; }, 'picture id "park" is used twice'],
    ['no alt', p => { delete pic(p).alt; }, 'alt is missing'],
    ['a number missing', p => { delete pic(p).cast[0].x; }, 'x must be a number (missing)'],
    ['a number that is a text', p => { pic(p).things[0].z = '1'; }, 'z must be a number, not "1"'],
    ['how', p => { pic(p).things[3].how = 'fly'; }, 'how must be'],
    ['color', p => { pic(p).things[4].color = 'red'; }, 'color must be "#RRGGBB"'],
    ['time', p => { pic(p).time = 'noon'; }, 'time must be'],
    ['week day out of range', p => { sounds(p)[2].visual.on = [0, 7]; }, 'on must be a list of days 0-6'],
    ['week day twice', p => { sounds(p)[2].visual.on = [1, 1]; }, 'the same day twice'],
    ['week of an unknown thing', p => { sounds(p)[2].visual.is = 'karate'; }, 'there is no thing called "karate"'],
    ['gap without a passage', p => { sheet(p)[1].passage = undefined; }, 'needs a "passage"'],
    ['gap that is not in the text', p => { sheet(p)[1].gap = 9; }, 'there is no {9} in the text'],
    ['gap that is not a number', p => { sheet(p)[1].gap = '2'; }, 'gap must be the number'],
    ['gap that is not mcq', p => { sheet(p)[1] = { id: 'sh-2', type: 'fill', prompt: 'x', passage: 'park-day', gap: 2, text: '___', answers: [['a']], bank: ['a', 'b'] }; }, 'a gap is asked with an "mcq"'],
    ['gap asked twice', p => { sheet(p)[1].gap = 1; }, 'already asked by'],
    ['a gap nobody asks', p => { sheet(p).pop(); }, 'no question asks for gap {6}'],
    ['the same gap twice in the text', p => { p.passages[0].text += ' {1}'; }, 'the same gap is twice'],
    ['a gap whose answer is only a picture', p => { sheet(p)[1].options = [{ visual: { kind: 'thing', is: 'bed' } }, 'b']; sheet(p)[1].answer = 0; }, 'the right option of a gap needs a text'],
    ['words outside tf', p => { sounds(p)[0].words = 'yes'; }, 'words is only for "tf"'],
    ['other words', p => { sounds(p)[1].words = 'si'; }, 'words must be "yes"'],
    ['style', p => { p.passages[2].style = 'poem'; }, 'style must be "chat" or "note"'],
    ['a chat line without a name', p => { p.passages[1].text = 'Hi there!\nLeo: Yes, I {1}.'; }, 'line 1 of the chat'],
    ['an hour is not a name', p => { p.passages[1].text = 'Leo: Yes, I {1}.\nAt 3:30 at the park.'; }, 'line 2 of the chat'],
    ['after itself', p => { p.after = 'en-new'; }, 'after may not be the pack itself'],
    ['after with a bad id', p => { p.after = 'El otro'; }, 'after "El otro" may only use'],
  ];
  it.each(cases)('%s', (_n, change, msg) => {
    const v = check(change);
    expect(v.ok ? 'no error' : v.errors.join('\n')).toContain(msg);
  });
  it('never throws, whatever is in a picture, a gap or a week', () => {
    for (const bad of [null, 3, 'x', [], {}, [null], [{}], [[3]], { things: 3 }]) {
      for (const put of [(p: P) => { p.pictures = bad; }, (p: P) => { p.pictures[0] = bad; }, (p: P) => { pic(p).things = bad; }, (p: P) => { pic(p).cast = bad; }, (p: P) => { pic(p).view = bad; },
        (p: P) => { pic(p).things[3].on = bad; }, (p: P) => { sheet(p)[1].gap = bad; }, (p: P) => { sounds(p)[2].visual.on = bad; }, (p: P) => { p.passages[0].text = bad; }, (p: P) => { p.after = bad; }]) {
        const v = check(put);
        if (!v.ok) for (const e of v.errors) expect(e).not.toContain('could not be checked');
      }
    }
  });
});

describe('warnings', () => {
  const cases: [string, (p: P) => void, string][] = [
    ['a picture nobody uses', p => { delete sounds(p)[4].visual; }, 'nothing shows this picture'],
    ['too many things', p => { pic(p).things.push(...[0, 1, 2, 3, 4].map(i => ({ is: 'cloud', x: i / 2, z: 0, y: 2 }))); }, '15 things and people'],
    ['one inside the other', p => { pic(p).cast[1].x = 1.5; pic(p).cast[1].z = 0.5; }, '"tula" and "leo" (cast[0]) are one inside the other'],
    ['out of the picture', p => { pic(p).cast[1].x = -5; }, '"tula" is out of the picture'],
    ['a camera out of its range', p => { pic(p).view.high = 5; }, 'high goes from 12 to 70'],
    ['stars in a question', p => { sounds(p)[0].explain = 'Es *d*rum.'; }, 'they mark letters in teach cards only'],
    ['stars in an option', p => { sounds(p)[0].options[0] = '*D*'; }, 'they mark letters in teach cards only'],
    ['stars in a text', p => { p.passages[2].text = 'A *n*ote.'; }, 'they mark letters in teach cards only'],
    ['an odd star', p => { p.units[0].skills[0].teach[0].text = '*d*rum and *t'; }, 'has a star without its pair'],
    ['more than eight gaps', p => { for (const n of [7, 8, 9]) { p.passages[0].text += ` {${n}}`; sheet(p).push({ ...sheet(p)[1], id: `sh-${n}`, gap: n }); } }, '9 gaps (over 8'],
    ['gaps not numbered as they come', p => { p.passages[0].text = p.passages[0].text.replace('{1}', '{x}').replace('{2}', '{1}').replace('{x}', '{2}'); }, 'number the gaps'],
    ['a gap with spaces', p => { p.passages[2].text += ' { 1 }'; }, 'a brace that is not a gap'],
    ['a long sheet', p => { p.passages[0].text += ' word'.repeat(120); }, 'is long for new readers'],
  ];
  it.each(cases)('%s', (_n, change, msg) => {
    const v = check(change);
    expect(v.ok ? '' : v.errors.join('\n')).toBe('');
    expect(v.warnings.join('\n')).toContain(msg);
  });
  it('a map may be wider; eight gaps are fine', () => {
    expect(check(p => { pic(p).place = 'map'; pic(p).cast[1].x = -5; }).warnings).toEqual([]);
    expect(check(p => { for (const n of [7, 8]) { p.passages[0].text += ` {${n}}`; sheet(p).push({ ...sheet(p)[1], id: `sh-${n}`, gap: n }); } }).warnings).toEqual([]);
  });
});
