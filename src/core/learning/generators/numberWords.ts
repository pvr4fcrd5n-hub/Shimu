/**
 * number_words: facts "N" for every N in min…max (0-1000), in order. Forms:
 *  'write'   "¿Cómo se escribe 16 en inglés?" → pick the word (each option can be heard);
 *  'read'    the word (shown and said) → pick the numeral;
 *  'listen'  the word is only said → pick the numeral;
 *  'type'    the word → type the numeral on the number pad;
 *  'spell'   short one-word numbers only: build the word from letter tiles.
 * Distractors: neighbours, teen/ty swaps (16 ↔ 60), swapped digits (21 ↔ 12), ±10.
 */
import type { Choice, GeneratorSpec, Question } from '../../types';
import { numberWord } from '../words';
import { mcqFrom, nearInts, parseIntStrict, swapDigits, type Generator } from './common';

export type NumberWordsSpec = Extract<GeneratorSpec, { kind: 'number_words' }>;

function parse(factId: string): number {
  const n = parseIntStrict(factId);
  if (!Number.isInteger(n)) throw new Error(`number_words: bad fact id ${factId}`);
  return n;
}

function mistakesOf(n: number, min: number, max: number): number[] {
  const teenTy = n >= 13 && n <= 19 ? (n - 10) * 10 : n >= 30 && n <= 90 && n % 10 === 0 ? n / 10 + 10 : -1;
  // the teen/ty swap is the classic confusion, so it is offered even outside min..max
  const near = [n + 1, n - 1, swapDigits(n) ?? -1, n + 10, n - 10, n + 2, n - 2]
    .filter(v => v >= Math.max(0, min - 10) && v <= Math.min(1000, max + 10));
  return [teenTy, ...near].filter(v => v >= 0 && v <= 1000 && v !== n);
}

export const numberWords: Generator<NumberWordsSpec> = {
  facts(spec) {
    const out: { id: string }[] = [];
    for (let n = spec.min; n <= spec.max; n++) out.push({ id: String(n) });
    return out;
  },

  label(spec, factId) {
    const n = parse(factId);
    return `${n} → ${numberWord(n, spec.lang)}`;
  },

  make(spec, factId, rng, ctx): Question {
    const n = parse(factId);
    const lang = spec.lang;
    const word = numberWord(n, lang);
    const id = `${spec.id}:${factId}`;
    const inLang = lang === ctx.promptLang ? 'con letras' : lang === 'en' ? 'en inglés' : 'en español';
    const explain = `${n} = ${word}`;
    const mistakes = mistakesOf(n, spec.min, spec.max);
    const fallback = (i: number) => { const v = nearInts(n, i, 0); return v !== null && v <= 1000 ? v : null; };
    const say = { text: word, lang };
    const tags = ['numeros'];
    const forms: ('write' | 'read' | 'listen' | 'type' | 'spell')[] = ['write', 'read', 'listen', 'type'];
    if (/^[a-z]{3,8}$/.test(word)) forms.push('spell');
    const form = rng.pick(forms);
    const promptLang = ctx.promptLang;

    switch (form) {
      case 'write':
        return mcqFrom({
          answer: n, mistakes, fallback, key: String, rng,
          toChoice: (v): Choice => { const t = numberWord(v, lang); return { text: t, say: { text: t, lang } }; },
          base: {
            id, prompt: promptLang === 'en' ? `How do you write ${n} in words?` : `¿Cómo se escribe ${n} ${inLang}?`,
            lang: promptLang, explain, tags,
          },
        });
      case 'read':
        return mcqFrom({
          answer: n, mistakes, fallback, key: String, toChoice: String, rng,
          base: {
            id, prompt: promptLang === 'en' ? 'Which number is it?' : '¿Qué número es?', lang: promptLang,
            visual: { kind: 'text', value: word }, say, explain, tags,
          },
        });
      case 'listen':
        return mcqFrom({
          answer: n, mistakes, fallback, key: String, toChoice: String, rng,
          base: {
            id, prompt: promptLang === 'en' ? 'Listen. Which number is it?' : 'Escucha. ¿Qué número es?', lang: promptLang,
            say, autoSay: true, explain, tags,
          },
        });
      case 'type':
        return {
          id, type: 'number', prompt: promptLang === 'en' ? 'Write it in numbers.' : 'Escribe el número con cifras.', lang: promptLang,
          visual: { kind: 'text', value: word }, say, answer: n, explain, tags,
        };
      case 'spell':
        return {
          id, type: 'spell', prompt: promptLang === 'en' ? `Spell ${n}.` : `Escribe ${n} ${inLang}.`, lang: promptLang,
          visual: { kind: 'text', value: String(n) }, say, word, extraLetters: 2, explain, tags,
        };
    }
  },
};
