/** The words of a teaching card: how they are read aloud, what the checker asks of them, and that the lessons use them well. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { speakOf, targetWords, validatePack, wordSpeak } from '../../src/core/learning';
import type { ContentPack, TeachCard } from '../../src/core/types';
import { PACK_NAMES } from '../../src/data/lessonNames';

const load = (id: string): ContentPack => JSON.parse(readFileSync(new URL(`../../public/content/packs/${id}.json`, import.meta.url), 'utf8')) as ContentPack;
const langs = { promptLang: 'es', targetLang: 'en' } as const;
const en = (text: string) => ({ text, lang: 'en' });

describe('the words of a card, aloud', () => {
  const card: TeachCard = { title: 'Dos animales', text: 'Tócalos.', words: [{ text: 'c*a*t', means: 'gato' }, { text: 'TV', means: 'tele', say: 'tee vee' }], example: 'A cat.' };
  it('come after the text and before the example, each with its place', () => {
    expect(speakOf({ teach: card }, langs)).toEqual([
      { text: 'Dos animales', lang: 'es' }, { text: 'Tócalos.', lang: 'es' }, { ...en('cat'), word: 0 }, { ...en('tee vee'), word: 1 }, en('A cat.'),
    ]);
  });
  it('a letter is called by its name', () => {
    expect(wordSpeak({ text: 'A' }, langs)).toEqual([en('A')]);
    expect(wordSpeak({ text: 'G', means: '«yi»' }, langs)).toEqual([en('gee')]);
    expect(wordSpeak({ text: 'I', means: 'yo', say: 'eye' }, langs)).toEqual([en('eye')]);
  });
});

describe('the words of a card, checked', () => {
  const check = (patch: Partial<TeachCard>) => {
    const pack = load('ingles-inicio');
    pack.units[0]!.skills[0]!.teach![0] = { title: 'Una', text: 'Mira.', ...patch };
    const r = validatePack(pack, PACK_NAMES), mine = (list: readonly string[]) => list.filter(e => e.includes('units[0].skills[0].teach[0]'));
    return { errors: r.ok ? [] : mine(r.errors), warnings: mine(r.warnings) };
  };
  it.each<[string, Partial<TeachCard>, string]>([
    ['a word without text', { words: [{ text: '' }] }, 'text is empty'],
    ['a picture that does not exist', { words: [{ text: 'zebra', visual: { kind: 'thing', is: 'zebra' } }] }, 'there is no thing called "zebra"'],
    ['the same word twice', { words: [{ text: 'cat', means: 'gato' }, { text: 'cat', means: 'gato' }] }, 'is there twice'],
    ['how many side by side, without words', { perRow: 2 }, 'perRow is 2, 3 or 4'],
    ['five side by side', { words: [{ text: 'cat', means: 'gato' }], perRow: 5 }, 'perRow is 2, 3 or 4'],
  ])('refuses %s', (_, patch, message) => { expect(check(patch).errors.join('\n')).toContain(message); });
  it('says when a star has no pair', () => {
    expect(check({ words: [{ text: 'c*at', means: 'gato' }] }).warnings.join('\n')).toContain('has a star without its pair');
  });
  it('one word may mean two things, and a letter needs nothing else', () => {
    expect(check({ words: [{ text: 'short', means: 'bajito' }, { text: 'short', means: 'corto' }], perRow: 2 })).toEqual({ errors: [], warnings: [] });
    expect(check({ words: [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(text => ({ text })) })).toEqual({ errors: [], warnings: [] });
    expect(check({ words: [{ text: 'cat' }] }).warnings.join()).toContain('has no meaning and no picture');
  });
});

describe('the cards of the English lessons', () => {
  const packs = ['ingles-inicio', 'ingles2-repaso', 'ingles2-nuevo'].map(load), cards = packs.flatMap(p => p.units.flatMap(u => u.skills.flatMap(k => (k.teach ?? []).map(c => ({ at: `${p.id}/${u.id}/${k.id} «${c.title}»`, c })))));
  it('fit a phone: few tiles and a short text over them', () => {
    const plain = (t = ''): number => [...t.replace(/\*/g, '')].length;
    const much = cards.filter(({ c }) => c.words && (plain(c.text) > 130 || (c.words.length > 9 && c.words.some(w => w.text.length > 1)) || (c.words.length > 6 && c.words.some(w => plain(w.text) > 16)))).map(x => x.at);
    expect(much).toEqual([]);
  });
  it('teach every word an explanation in Spanish will say in English', () => {
    const tw = targetWords([load('ingles-inicio')], 'en')!;
    for (const w of ['yellow', 'scarf', 'thirteen', 'wardrobe', 'dirty', 'breakfast']) expect(tw.words.has(w), w).toBe(true);
  });
});
