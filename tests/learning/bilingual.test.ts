// An English lesson explained in Spanish is read by two voices, and its English words stand out (src/core/learning/bilingual.ts).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bilingual, createLearning, speakOf, targetWords, textSpans, unstar } from '../../src/core/learning';
import type { ContentPack } from '../../src/core/types';

const load = (id: string): ContentPack => JSON.parse(readFileSync(`public/content/packs/${id}.json`, 'utf8'));
const PACKS = ['ingles-inicio', 'ingles2-repaso', 'ingles2-nuevo', 'ingles-grande'].map(load);
const tw = targetWords(PACKS, 'en')!;
/** English pieces between brackets, in the order they are read. */
const read = (text: string): string => bilingual(text, 'es', 'en', tw).map(s => (s.lang === 'en' ? `[${s.text}]` : s.text)).join(' ');
/** Every text in Spanish that a lesson of English shows or reads. */
const explained = PACKS.flatMap(p => p.units.flatMap(u => u.skills.flatMap(k => [
  ...(k.teach ?? []).flatMap(t => [t.title, t.text]),
  ...(k.items ?? []).flatMap(q => [q.explain, q.hint, q.lang === 'en' ? undefined : q.prompt]),
]))).filter((t): t is string => !!t);

describe('two languages in one text', () => {
  it('reads a pair as its two sides, without the sign', () => {
    expect(read('red = rojo · blue = azul · yellow = amarillo')).toBe('[red] rojo [blue] azul [yellow] amarillo');
    expect(read('six = 6 · seven = 7')).toBe('[six] 6 [seven] 7');
    expect(read("How are you? = ¿Cómo estás? · I'm fine, thank you. = Bien, gracias.")).toBe("[How are you?] ¿Cómo estás? [I'm fine, thank you] Bien, gracias.");
  });

  it('finds the English words inside a sentence', () => {
    expect(read('Pen es pluma, pero hen es gallina.')).toBe('[pen] es pluma, pero [hen] es gallina.');
    expect(read('Para decir TH, asoma la punta de la lengua.')).toBe('Para decir TH, asoma la punta de la lengua.');
    expect(read("Contestas Yes, it is o No, it isn't.")).toBe("Contestas [Yes, it is] o [No, it isn't]");
    expect(read('Si es una, preguntas What is it? y contestas It is a.')).toBe('Si es una, preguntas [What is it?] y contestas [It is a]');
    expect(read('El texto dice: Leo plays the drum. La que canta es Ana.')).toBe('El texto dice: [Leo plays the drum] La que canta es Ana.');
    expect(read('Se escribe I have a cat (tengo un gato).')).toBe('Se escribe [I have a cat] (tengo un gato).');
  });

  it('leaves in Spanish what is Spanish there', () => {
    expect(read('Hay seis patos. No me gusta la sopa. ¿De qué color son?')).toBe('Hay seis patos. No me gusta la sopa. ¿De qué color son?');
    expect(read('Caro y Leo van a la casa de Ana.')).toBe('Caro y Leo van a la casa de Ana.');
    expect(read('Cuando I am cambia a I was, she is cambia a she was.')).toBe('Cuando [I am] cambia a [I was, she is] cambia a [she was]');
    expect(read('Una persona, un animal o una cosa: son nombres.')).toBe('Una persona, un animal o una cosa: son nombres.');
  });

  it('knows the words of both languages by the ones beside them', () => {
    expect(read('Red es rojo, map es mapa y net es red.')).toBe('[red] es rojo, [map] es mapa y [net] es red.');
    expect(read('Van, vase y video empiezan con V.')).toBe('[Van, vase] y [video] empiezan con V.');
    expect(read('El robot es de Beto: I have a robot.')).toBe('El robot es de Beto: [I have a robot]');
  });

  it('spells a word with the English names of its letters, as they were recorded', () => {
    expect(read('Beach (playa) se escribe b-e-a-c-h.')).toBe('[beach] (playa) se escribe [bee] [E] [A] [see] [aitch]');
    expect(read('Gato se escribe cat: c, a, t.')).toBe('Gato se escribe [cat] [see] [A] [tea]');
    expect(read('Si termina en x, s, sh o ch, agregamos es.')).toBe('Si termina en x, s, sh o ch, agregamos es.');
  });

  it('never loses a letter of what is drawn, and never reads an empty piece', () => {
    for (const t of explained) {
      expect(textSpans(t, tw).map(s => s.text).join(''), t).toBe(unstar(t));
      expect(textSpans(t, null).some(s => s.target)).toBe(false);
      for (const s of bilingual(t, 'es', 'en', tw)) expect(/[\p{L}\d]/u.test(s.text) && !/^[\s,.;:)»]|[\s(«]$/.test(s.text), `${t} → ${s.text}`).toBe(true);
    }
    expect(textSpans('*d*rum es tambor', tw)).toEqual([
      { text: 'd', mark: true, target: true }, { text: 'rum', mark: false, target: true }, { text: ' es tambor', mark: false, target: false },
    ]);
    // the sign that closes an English phrase has its colour, a Spanish full stop has not
    expect(textSpans('How are you? = ¿Cómo estás?', tw).filter(s => s.target).map(s => s.text)).toEqual(['How are you?']);
    expect(textSpans('Gato es cat.', tw).filter(s => s.target).map(s => s.text)).toEqual(['cat']);
  });

  it('no Spanish word with an accent is ever read in English', () => {
    for (const t of explained) for (const s of bilingual(t, 'es', 'en', tw)) if (s.lang === 'en') expect(s.text, t).not.toMatch(/[áéíóúñü¿¡]/i);
  });
});

describe('in a lesson', () => {
  const L = createLearning(PACKS), langs = { promptLang: 'es' as const, targetLang: 'en' as const, lexicon: L.targetWords('en') };
  it('a card, a question and an explanation change voice where the language changes', () => {
    expect(speakOf({ teach: { title: 'Los colores', text: 'red = rojo', say: { text: 'red', lang: 'en' } } }, langs))
      .toEqual([{ text: 'Los colores', lang: 'es' }, { text: 'red', lang: 'en' }, { text: 'rojo', lang: 'es' }, { text: 'red', lang: 'en' }]);
    expect(speakOf({ note: 'Cow es vaca.' }, langs)).toEqual([{ text: 'cow', lang: 'en' }, { text: 'es vaca.', lang: 'es' }]);
  });
  it('a word at the end of the question that is said again is said once', () => {
    const q = { id: 'x', type: 'mcq', prompt: '¿Cuál rima con box?', say: { text: 'box', lang: 'en' }, options: ['fox', 'dog'], answer: 0 } as never;
    expect(speakOf({ prompt: q }, langs)).toEqual([{ text: '¿Cuál rima con', lang: 'es' }, { text: 'box', lang: 'en' }]);
  });
  it('the other subjects, and a lesson without the words, are read as before', () => {
    const plain = { promptLang: 'es' as const, targetLang: 'en' as const };
    expect(speakOf({ note: 'Cow es vaca.' }, plain)).toEqual([{ text: 'Cow es vaca.', lang: 'es' }]);
    expect(speakOf({ note: '3 × 4 = 12' }, { promptLang: 'es', targetLang: 'es', lexicon: L.targetWords('en') })).toEqual([{ text: '3 por 4 es igual a 12', lang: 'es' }]);
    expect(createLearning([load('mate2-sumas-restas')]).targetWords('en')).toBeNull();
  });
  it('is known again after the packs change', () => {
    const M = createLearning([]);
    expect(M.targetWords('en')).toBeNull();
    M.setPacks(PACKS);
    expect(M.targetWords('en')!.words.has('hen')).toBe(true);
  });
});
