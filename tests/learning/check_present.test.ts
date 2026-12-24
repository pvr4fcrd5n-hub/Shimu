import { describe, expect, it } from 'vitest';
import type { Question } from '../../src/core/types';
import {
  checkAnswer, correctAnswer, fillAnswer, matchAnswer, mcqAnswer, memoryMatch, normalizeChoice, orderAnswer, presentQuestion,
  sortAnswer, speakOf, spellAnswer, type Presentation,
} from '../../src/core/learning';
import { createRng } from '../../src/core/util/rng';

const Q = {
  mcq: { id: 'm', type: 'mcq', prompt: '¿Cuál?', options: ['rojo', 'azul', 'verde'], answer: 1 },
  tf: { id: 't', type: 'tf', prompt: '¿Sí?', answer: false },
  match: { id: 'ma', type: 'match', prompt: 'Une', pairs: [{ left: 'cat', right: 'gato' }, { left: 'dog', right: 'perro' }, { left: 'fish', right: 'pez' }] },
  order: { id: 'o', type: 'order', prompt: 'Ordena', tokens: ['I', 'am', 'happy'], distractors: ['sad'] },
  fillBank: { id: 'fb', type: 'fill', prompt: 'Completa', text: 'I ___ happy and you ___ sad.', answers: [['am'], ['are']], bank: ['am', 'are', 'is'] },
  fillTyped: { id: 'ft', type: 'fill', prompt: 'Escribe', text: 'It ___ blue.', answers: [["it's", 'is']] },
  spell: { id: 's', type: 'spell', prompt: 'Escribe', word: "o'clock", extraLetters: 3 },
  spellAccent: { id: 'sa', type: 'spell', prompt: 'Escribe', word: 'canción', tags: ['acentos'] },
  spellNoTag: { id: 'sn', type: 'spell', prompt: 'Escribe', word: 'canción' },
  number: { id: 'n', type: 'number', prompt: '¿Cuántos?', answer: 1000 },
  sort: { id: 'so', type: 'sort', prompt: 'Ordena', groups: [{ label: 'A', items: ['a1', 'a2'] }, { label: 'B', items: ['b1'] }] },
  memory: { id: 'me', type: 'memory', prompt: 'Memoria', pairs: [{ a: 'red', b: '🔴' }, { a: 'blue', b: '🔵' }] },
  fillAccent: { id: 'fa', type: 'fill', prompt: 'Escribe', text: 'El ___ da sombra.', answers: [['árbol']], tags: ['acentos'] },
} satisfies Record<string, Question>;

describe('checkAnswer: every type, right and wrong', () => {
  it('mcq: exact index', () => {
    expect(checkAnswer(Q.mcq, 1)).toEqual({ ok: true, correct: 1 });
    expect(checkAnswer(Q.mcq, 0).ok).toBe(false);
    expect(checkAnswer(Q.mcq, '1').ok).toBe(false);
  });
  it('tf: exact boolean', () => {
    expect(checkAnswer(Q.tf, false).ok).toBe(true);
    expect(checkAnswer(Q.tf, true).ok).toBe(false);
    expect(checkAnswer(Q.tf, 'false').ok).toBe(false);
  });
  it('match: identity mapping', () => {
    expect(checkAnswer(Q.match, [0, 1, 2]).ok).toBe(true);
    expect(checkAnswer(Q.match, [1, 0, 2]).ok).toBe(false);
    expect(checkAnswer(Q.match, [0, 1]).ok).toBe(false);
    expect(checkAnswer(Q.match, [0, 1, 2]).correct).toEqual([0, 1, 2]);
  });
  it('order: tokens in order, distractors left out', () => {
    expect(checkAnswer(Q.order, ['I', 'am', 'happy']).ok).toBe(true);
    expect(checkAnswer(Q.order, ['I', 'am', 'sad']).ok).toBe(false);
    expect(checkAnswer(Q.order, ['am', 'I', 'happy']).ok).toBe(false);
    expect(checkAnswer(Q.order, ['I', 'am', 'happy', 'sad']).ok).toBe(false);
  });
  it('fill with bank and typed, with forgiving text', () => {
    expect(checkAnswer(Q.fillBank, ['am', 'are']).ok).toBe(true);
    expect(checkAnswer(Q.fillBank, ['are', 'am']).ok).toBe(false);
    expect(checkAnswer(Q.fillTyped, ['  IT’S. ']).ok).toBe(true);
    expect(checkAnswer(Q.fillTyped, ['is']).ok).toBe(true);
    expect(checkAnswer(Q.fillTyped, ['was']).ok).toBe(false);
    expect(checkAnswer(Q.fillBank, ['am', 'are']).correct).toEqual(['am', 'are']);
  });
  it('spell: case-insensitive, apostrophes, spaces collapsed', () => {
    expect(checkAnswer(Q.spell, "O'CLOCK").ok).toBe(true);
    expect(checkAnswer(Q.spell, 'o’clock').ok).toBe(true);
    expect(checkAnswer(Q.spell, 'oclock').ok).toBe(false);
  });
  it('accents: optional unless tagged "acentos", and then the feedback says so', () => {
    expect(checkAnswer(Q.spellNoTag, 'cancion').ok).toBe(true);
    const r = checkAnswer(Q.spellAccent, 'cancion');
    expect(r.ok).toBe(false);
    expect(r.accentMiss).toBe(true);
    expect(r.feedback).toContain('acentos');
    expect(r.feedback).toContain('canción');
    expect(checkAnswer(Q.spellAccent, 'Canción').ok).toBe(true);
    expect(checkAnswer(Q.spellAccent, 'canciones').accentMiss).toBeUndefined();
    const f = checkAnswer(Q.fillAccent, ['arbol']);
    expect(f.ok).toBe(false);
    expect(f.accentMiss).toBe(true);
    expect(checkAnswer(Q.fillAccent, ['Árbol.']).ok).toBe(true);
  });
  it('number: digits, separators and number words', () => {
    for (const a of [1000, '1000', '1,000', '1 000', ' 1000. ', 'one thousand', 'mil']) expect(checkAnswer(Q.number, a).ok, String(a)).toBe(true);
    for (const a of [999, '10,00', 'thousand', '', null]) expect(checkAnswer(Q.number, a).ok, String(a)).toBe(false);
  });
  it('sort: group per flattened item', () => {
    expect(checkAnswer(Q.sort, [0, 0, 1]).ok).toBe(true);
    expect(checkAnswer(Q.sort, [0, 1, 1]).ok).toBe(false);
    expect(checkAnswer(Q.sort, [0, 0, 1]).correct).toEqual([0, 0, 1]);
  });
  it('memory: true when completed', () => {
    expect(checkAnswer(Q.memory, true).ok).toBe(true);
    expect(checkAnswer(Q.memory, false).ok).toBe(false);
  });
  it('wrong shapes return ok:false and never throw', () => {
    const junk: unknown[] = [undefined, null, {}, [], 'x', 3, NaN, [null], { length: 3 }, () => 1, Symbol('s')];
    for (const q of Object.values(Q)) for (const a of junk) {
      const r = checkAnswer(q, a);
      if (q.type === 'number' && a === 3) continue;
      expect(r.ok, `${q.type} ${String(a)}`).toBe(false);
      expect(r.correct).toEqual(correctAnswer(q));
    }
    // a broken question object
    expect(checkAnswer({ id: 'x', type: 'mcq', prompt: 'p' } as unknown as Question, 0).ok).toBe(false);
  });
});

describe('presentQuestion + the mapping back', () => {
  const seeds = Array.from({ length: 30 }, (_, i) => i);

  it('mcq: the option tapped maps back to the original index', () => {
    for (const s of seeds) {
      const p = presentQuestion(Q.mcq, createRng(s)) as Extract<Presentation, { type: 'mcq' }>;
      expect(p.options.map(o => o.text).sort()).toEqual(['azul', 'rojo', 'verde']);
      const d = p.options.findIndex(o => o.text === 'azul');
      expect(checkAnswer(Q.mcq, mcqAnswer(p, d)).ok).toBe(true);
    }
  });
  it('mcq: shuffle:false keeps the order', () => {
    const p = presentQuestion({ ...Q.mcq, shuffle: false }, createRng(3)) as Extract<Presentation, { type: 'mcq' }>;
    expect(p.order).toEqual([0, 1, 2]);
  });
  it('match: right column shuffled (not in order), mapping back is right', () => {
    for (const s of seeds) {
      const p = presentQuestion(Q.match, createRng(s)) as Extract<Presentation, { type: 'match' }>;
      expect(p.rightOrder).not.toEqual([0, 1, 2]);
      const chosen = p.left.map(l => p.right.findIndex(r => r.text === { cat: 'gato', dog: 'perro', fish: 'pez' }[l.text!]));
      expect(checkAnswer(Q.match, matchAnswer(p, chosen)).ok).toBe(true);
    }
  });
  it('order: tokens and distractors mixed, not already solved', () => {
    for (const s of seeds) {
      const p = presentQuestion(Q.order, createRng(s)) as Extract<Presentation, { type: 'order' }>;
      expect([...p.tokens].sort()).toEqual(['I', 'am', 'happy', 'sad'].sort());
      expect(p.tokens.slice(0, 3)).not.toEqual(['I', 'am', 'happy']);
      expect(p.needed).toBe(3);
      const tapped = ['I', 'am', 'happy'].map(t => p.tokens.indexOf(t));
      expect(checkAnswer(Q.order, orderAnswer(p, tapped)).ok).toBe(true);
    }
  });
  it('fill: parts around the blanks and a shuffled bank', () => {
    const p = presentQuestion(Q.fillBank, createRng(1)) as Extract<Presentation, { type: 'fill' }>;
    expect(p.parts).toEqual(['I ', ' happy and you ', ' sad.']);
    expect([...p.bank!].sort()).toEqual(['am', 'are', 'is']);
    expect(checkAnswer(Q.fillBank, fillAnswer(p, [p.bank!.indexOf('am'), p.bank!.indexOf('are')])).ok).toBe(true);
    const t = presentQuestion(Q.fillTyped, createRng(1)) as Extract<Presentation, { type: 'fill' }>;
    expect(t.bank).toBeUndefined();
  });
  it('spell: letter tiles plus extra letters; fixed apostrophe slot; tiles spell the word back', () => {
    for (const s of seeds) {
      const p = presentQuestion(Q.spell, createRng(s)) as Extract<Presentation, { type: 'spell' }>;
      expect(p.slots).toEqual([null, "'", null, null, null, null, null]);
      expect(p.tiles.length).toBe(6 + 3);
      const extra = p.tiles.filter(t => !'oclock'.includes(t));
      expect(extra.length).toBe(3);
      const used = new Set<number>();
      const tapped = [...'oclock'].map(ch => { const i = p.tiles.findIndex((t, k) => t === ch && !used.has(k)); used.add(i); return i; });
      expect(checkAnswer(Q.spell, spellAnswer(p, tapped)).ok).toBe(true);
      expect(p.typing).toBe(false);
    }
    expect((presentQuestion(Q.spell, createRng(1), { typing: true }) as { typing: boolean }).typing).toBe(true);
  });
  it('spell: accented letters are tiles too, with their plain twin so the tiles do not give the accent away', () => {
    for (const seed of seeds) {
      const p = presentQuestion(Q.spellAccent, createRng(seed)) as Extract<Presentation, { type: 'spell' }>;
      expect([...p.tiles].sort()).toEqual([...'canción', 'o'].sort());
      // both spellings can be built; only the accented one is right (tagged "acentos")
      const build = (word: string) => {
        const used = new Set<number>();
        return spellAnswer(p, [...word].map(ch => { const i = p.tiles.findIndex((t, k) => t === ch && !used.has(k)); used.add(i); return i; }));
      };
      expect(checkAnswer(Q.spellAccent, build('canción')).ok).toBe(true);
      expect(checkAnswer(Q.spellAccent, build('cancion')).accentMiss).toBe(true);
    }
    // a word without accents gets no twins; extraLetters adds letters that are not in the word
    const plain = presentQuestion({ id: 'x', type: 'spell', prompt: 'p', word: 'cat', extraLetters: 2 }, createRng(1)) as Extract<Presentation, { type: 'spell' }>;
    expect(plain.tiles.length).toBe(5);
  });
  it('sort: items shuffled, mapping back by group', () => {
    for (const s of seeds) {
      const p = presentQuestion(Q.sort, createRng(s)) as Extract<Presentation, { type: 'sort' }>;
      expect(p.labels).toEqual(['A', 'B']);
      const groups = p.items.map(it => (it.text!.startsWith('a') ? 0 : 1));
      expect(checkAnswer(Q.sort, sortAnswer(p, groups)).ok).toBe(true);
    }
  });
  it('memory: all cards, two per pair', () => {
    const p = presentQuestion(Q.memory, createRng(2)) as Extract<Presentation, { type: 'memory' }>;
    expect(p.cards.length).toBe(4);
    const red = p.cards.findIndex(c => c.choice.text === 'red');
    const dot = p.cards.findIndex(c => c.choice.text === '🔴');
    expect(memoryMatch(p, red, dot)).toBe(true);
    expect(memoryMatch(p, red, red)).toBe(false);
  });
  it('presentations are deterministic for a seed and plain JSON', () => {
    for (const q of Object.values(Q)) {
      const a = presentQuestion(q, createRng('x'));
      const b = presentQuestion(q, createRng('x'));
      expect(a).toEqual(b);
      expect(JSON.parse(JSON.stringify(a))).toEqual(a);
    }
  });
});

describe('normalizeChoice and speakOf', () => {
  const langs = { promptLang: 'es' as const, targetLang: 'en' as const };
  it('normalizeChoice', () => {
    expect(normalizeChoice('red')).toEqual({ text: 'red' });
    const c = { text: 'red', say: { text: 'red', lang: 'en' as const } };
    expect(normalizeChoice(c)).toEqual(c);
    expect(normalizeChoice(c)).not.toBe(c);
  });
  it('prompt in question.lang ?? promptLang, then the stimulus', () => {
    const q: Question = { id: 'x', type: 'mcq', prompt: 'Escucha y elige el color.', say: { text: 'red', lang: 'en' }, options: ['a', 'b'], answer: 0 };
    expect(speakOf({ prompt: q }, langs)).toEqual([{ text: 'Escucha y elige el color.', lang: 'es' }, { text: 'red', lang: 'en' }]);
    expect(speakOf({ prompt: { ...q, lang: 'en', prompt: 'What time is it?', say: undefined } }, langs)).toEqual([{ text: 'What time is it?', lang: 'en' }]);
  });
  it('fill sentences are read in the target language', () => {
    expect(speakOf({ prompt: Q.fillTyped }, langs)).toEqual([{ text: 'Escribe', lang: 'es' }, { text: 'It … blue.', lang: 'en' }]);
  });
  it('options: their say, else their text in targetLang, pictures alone say nothing', () => {
    expect(speakOf({ option: 'blue' }, langs)).toEqual([{ text: 'blue', lang: 'en' }]);
    expect(speakOf({ option: { text: 'Hola', say: { text: 'Hola', lang: 'es' } } }, langs)).toEqual([{ text: 'Hola', lang: 'es' }]);
    expect(speakOf({ option: { visual: { kind: 'emoji', value: '🐱' } } }, langs)).toEqual([]);
  });
  it('passages in passage.lang ?? targetLang; teach cards in card.lang ?? promptLang with the example in targetLang', () => {
    expect(speakOf({ passage: { id: 'p', title: 'Day', text: 'I wake up.' } }, langs)).toEqual([{ text: 'Day', lang: 'en' }, { text: 'I wake up.', lang: 'en' }]);
    expect(speakOf({ passage: { id: 'p', text: 'Hola.', lang: 'es' } }, langs)).toEqual([{ text: 'Hola.', lang: 'es' }]);
    expect(speakOf({ passage: { id: 'p', title: '¿Qué comemos?', text: 'Soup.', lang: 'en' } }, langs)[0]).toEqual({ text: '¿Qué comemos?', lang: 'es' });
    expect(speakOf({ teach: { title: 'Mira', text: 'Así.', say: { text: 'red', lang: 'en' }, example: 'red car' } }, langs)).toEqual([
      { text: 'Mira', lang: 'es' }, { text: 'Así.', lang: 'es' }, { text: 'red', lang: 'en' }, { text: 'red car', lang: 'en' },
    ]);
  });
});
