import { describe, expect, it } from 'vitest';
import {
  clockPhrase, normalizeText, numberWord, parseNumberAnswer, parseNumberWords, speechText, stripAccents,
} from '../../src/core/learning';

describe('clock phrases (hand-written table)', () => {
  const EN: [number, number, string][] = [
    [1, 0, "one o'clock"], [7, 0, "seven o'clock"], [12, 0, "twelve o'clock"],
    [3, 5, 'five past three'], [3, 10, 'ten past three'], [3, 15, 'quarter past three'], [3, 20, 'twenty past three'],
    [3, 25, 'twenty-five past three'], [3, 30, 'half past three'], [3, 35, 'twenty-five to four'], [3, 40, 'twenty to four'],
    [3, 45, 'quarter to four'], [3, 50, 'ten to four'], [3, 55, 'five to four'],
    [12, 45, 'quarter to one'], [11, 50, 'ten to twelve'], [12, 30, 'half past twelve'], [6, 30, 'half past six'], [9, 15, 'quarter past nine'],
  ];
  const ES: [number, number, string][] = [
    [1, 0, 'la una'], [3, 0, 'las tres'], [12, 0, 'las doce'],
    [3, 30, 'las tres y media'], [2, 15, 'las dos y cuarto'], [3, 45, 'cuarto para las cuatro'], [5, 40, 'veinte para las seis'],
    [12, 45, 'cuarto para la una'], [1, 10, 'la una y diez'], [1, 30, 'la una y media'], [12, 30, 'las doce y media'],
    [4, 5, 'las cuatro y cinco'], [4, 20, 'las cuatro y veinte'], [4, 25, 'las cuatro y veinticinco'], [4, 35, 'veinticinco para las cinco'],
    [4, 50, 'diez para las cinco'], [4, 55, 'cinco para las cinco'], [12, 50, 'diez para la una'], [11, 20, 'las once y veinte'],
    [12, 55, 'cinco para la una'],
  ];
  it.each(EN)('en %i:%i → %s', (h, m, s) => expect(clockPhrase(h, m, 'en')).toBe(s));
  it.each(ES)('es %i:%i → %s', (h, m, s) => expect(clockPhrase(h, m, 'es')).toBe(s));
  it('rejects impossible times', () => {
    expect(() => clockPhrase(0, 0, 'en')).toThrow();
    expect(() => clockPhrase(13, 0, 'es')).toThrow();
    expect(() => clockPhrase(3, 60, 'en')).toThrow();
  });
  it('every 5-minute time has a different phrase in each language', () => {
    for (const lang of ['en', 'es'] as const) {
      const seen = new Set<string>();
      for (let h = 1; h <= 12; h++) for (let m = 0; m < 60; m += 5) seen.add(clockPhrase(h, m, lang));
      expect(seen.size).toBe(144);
    }
  });
});

describe('number words (hand-written table)', () => {
  const ES: [number, string][] = [
    [0, 'cero'], [1, 'uno'], [10, 'diez'], [11, 'once'], [15, 'quince'], [16, 'dieciséis'], [19, 'diecinueve'], [20, 'veinte'],
    [21, 'veintiuno'], [22, 'veintidós'], [23, 'veintitrés'], [26, 'veintiséis'], [30, 'treinta'], [31, 'treinta y uno'],
    [45, 'cuarenta y cinco'], [99, 'noventa y nueve'], [100, 'cien'], [101, 'ciento uno'], [115, 'ciento quince'],
    [122, 'ciento veintidós'], [200, 'doscientos'], [365, 'trescientos sesenta y cinco'], [500, 'quinientos'],
    [555, 'quinientos cincuenta y cinco'], [700, 'setecientos'], [900, 'novecientos'], [999, 'novecientos noventa y nueve'], [1000, 'mil'],
  ];
  const EN: [number, string][] = [
    [0, 'zero'], [1, 'one'], [12, 'twelve'], [13, 'thirteen'], [15, 'fifteen'], [18, 'eighteen'], [20, 'twenty'], [21, 'twenty-one'],
    [40, 'forty'], [44, 'forty-four'], [50, 'fifty'], [80, 'eighty'], [99, 'ninety-nine'], [100, 'one hundred'], [101, 'one hundred one'],
    [110, 'one hundred ten'], [342, 'three hundred forty-two'], [999, 'nine hundred ninety-nine'], [1000, 'one thousand'],
  ];
  it.each(ES)('es %i → %s', (n, s) => expect(numberWord(n, 'es')).toBe(s));
  it.each(EN)('en %i → %s', (n, s) => expect(numberWord(n, 'en')).toBe(s));
  it('rejects numbers out of range', () => {
    expect(() => numberWord(-1, 'en')).toThrow();
    expect(() => numberWord(1001, 'es')).toThrow();
    expect(() => numberWord(2.5, 'es')).toThrow();
  });
  it('parses every word back, in both languages, with and without accents', () => {
    for (let n = 0; n <= 1000; n++) {
      expect(parseNumberWords(numberWord(n, 'en'))).toBe(n);
      expect(parseNumberWords(numberWord(n, 'es'))).toBe(n);
      expect(parseNumberWords(stripAccents(numberWord(n, 'es')).toUpperCase())).toBe(n);
    }
  });
  it('accepts the British "and" and spaces instead of hyphens', () => {
    expect(parseNumberWords('one hundred and one')).toBe(101);
    expect(parseNumberWords('Two hundred and forty-five')).toBe(245);
    expect(parseNumberWords('forty two')).toBe(42);
    expect(parseNumberWords('a hundred')).toBe(100);
    expect(parseNumberWords('dieciseis')).toBe(16);
    expect(parseNumberWords('fourty')).toBeNull();
  });
});

describe('parseNumberAnswer', () => {
  it.each([
    [42, 42], ['42', 42], [' 42 ', 42], ['1,000', 1000], ['1 000', 1000], ['12,345', 12345], ['10000', 10000],
    ['2.5', 2.5], ['2,5', 2.5], ['-3', -3], ['7.', 7], ['seven', 7], ['ochenta y dos', 82], ['one hundred and one', 101],
  ])('%j → %j', (input, n) => expect(parseNumberAnswer(input)).toBe(n));
  it.each([[''], ['abc'], ['1,00,0'], [null], [undefined], [NaN], [Infinity], [{}], [[3]]])('%j → null', input =>
    expect(parseNumberAnswer(input)).toBeNull());
});

describe('normalizeText', () => {
  it('trims, lowercases, collapses spaces, straightens apostrophes, drops trailing periods', () => {
    expect(normalizeText('  Good   Morning. ')).toBe('good morning');
    expect(normalizeText('I’m fine')).toBe("i'm fine");
    expect(normalizeText('o‘clock')).toBe("o'clock");
  });
  it('drops accents unless asked to keep them, and keeps ñ', () => {
    expect(normalizeText('Canción')).toBe('cancion');
    expect(normalizeText('Canción', true)).toBe('canción');
    expect(normalizeText('niño')).toBe('niño');
    expect(normalizeText('pingüino')).toBe('pinguino');
  });
});

describe('speechText', () => {
  it('reads math signs and blanks as words and drops emoji', () => {
    expect(speechText('¿Cuánto es 4 × 7?', 'es')).toBe('¿Cuánto es 4 por 7?');
    expect(speechText('What is 4 × 7?', 'en')).toBe('What is 4 times 7?');
    // a blank is a short pause, not the word "espacio"
    expect(speechText('I ___ happy 😀', 'en')).toBe('I … happy');
    expect(speechText('47 ___ 74', 'es')).toBe('47 … 74');
  });
  it('reads +, - and − as words, but not the hyphen of a word', () => {
    expect(speechText('¿Cuánto es 5 - 2?', 'es')).toBe('¿Cuánto es 5 menos 2?');
    expect(speechText('¿Cuánto es 5 − 2?', 'es')).toBe('¿Cuánto es 5 menos 2?');
    expect(speechText('¿Cuánto es 5 + 2?', 'es')).toBe('¿Cuánto es 5 más 2?');
    expect(speechText('What is 5 + 2?', 'en')).toBe('What is 5 plus 2?');
    expect(speechText('¿Qué número falta? 7 − ___ = 3', 'es')).toBe('¿Qué número falta? 7 menos … es igual a 3');
    expect(speechText('9 × 6 = 60 − 6 = 54', 'es')).toBe('9 por 6 es igual a 60 menos 6 es igual a 54');
    expect(speechText('twenty-one', 'en')).toBe('twenty-one');
  });
  it('reads fractions and big numbers the way a teacher says them', () => {
    expect(speechText('¿Qué dibujo muestra 3/4?', 'es')).toBe('¿Qué dibujo muestra tres cuartos?');
    expect(speechText('1/2 de 10 = 5 · 1/4 de 12 = 3', 'es')).toBe('un medio de 10 es igual a 5, un cuarto de 12 es igual a 3');
    expect(speechText('2/3 and 5/2', 'en')).toBe('two thirds and five halves');
    expect(speechText('1/12', 'es')).toBe('un doceavo');
    expect(speechText('7/20', 'es')).toBe('7 sobre 20');
    expect(speechText('¿Qué signo va en el espacio? 19,704 ___ 14,908', 'es')).toBe('¿Qué signo va en el espacio? 19704 … 14908');
    expect(speechText('4,732 > 4,723', 'es')).toBe('4732 es mayor que 4723');
    expect(speechText('1/2 = ___/8', 'es')).toBe('un medio es igual a … sobre 8');
    expect(speechText('I wake up → He wakes up.', 'en')).toBe('I wake up, He wakes up.');
  });
});
