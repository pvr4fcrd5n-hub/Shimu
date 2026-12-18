/**
 * Language helpers of the study layer: lenient text normalisation for typed answers, number words
 * (Spanish of Mexico and school English, 0-1000) and clock phrases. Pure functions.
 */
import type { Lang } from '../types';

// ───────────── normalisation ─────────────

const ACCENT_MARKS = /[\u0300\u0301\u0308]/g; // grave, acute, diaeresis (the tilde of ñ is kept)

/** Remove Spanish accents (á é í ó ú ü → a e i o u); ñ stays ñ. */
export function stripAccents(s: string): string {
  return s.normalize('NFD').replace(ACCENT_MARKS, '').normalize('NFC');
}

/**
 * Normalise a typed answer for a forgiving comparison: trim, lower case, inner spaces collapsed,
 * typographic apostrophes and quotes made straight, trailing periods dropped; Spanish accents
 * dropped too unless `keepAccents`.
 */
export function normalizeText(input: string, keepAccents = false): string {
  let s = String(input ?? '').normalize('NFC');
  s = s.replace(/[\u2018\u2019\u201B\u02BC\u0060\u00B4]/g, "'").replace(/[\u201C\u201D\u00AB\u00BB]/g, '"');
  s = s.toLowerCase().replace(/\s+/g, ' ').trim();
  s = s.replace(/(\s*\.)+$/, '').trim();
  if (!keepAccents) s = stripAccents(s);
  return s;
}

// ───────────── number words ─────────────

const EN_ONES = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
];
const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

const ES_UNDER_30 = [
  'cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez',
  'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve',
  'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis',
  'veintisiete', 'veintiocho', 'veintinueve',
];
const ES_TENS = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const ES_HUNDREDS = [
  '', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos',
  'setecientos', 'ochocientos', 'novecientos',
];

/** Largest number `numberWord` spells. */
export const NUMBER_WORDS_MAX = 1000;

function enWord(n: number): string {
  if (n < 20) return EN_ONES[n];
  if (n < 100) {
    const t = Math.floor(n / 10), u = n % 10;
    return EN_TENS[t] + (u ? '-' + EN_ONES[u] : '');
  }
  if (n < 1000) {
    const h = Math.floor(n / 100), rest = n % 100;
    // shown without "and" (one hundred one); "one hundred and one" is accepted when typed
    return EN_ONES[h] + ' hundred' + (rest ? ' ' + enWord(rest) : '');
  }
  return 'one thousand';
}

function esWord(n: number): string {
  if (n < 30) return ES_UNDER_30[n];
  if (n < 100) {
    const t = Math.floor(n / 10), u = n % 10;
    return ES_TENS[t] + (u ? ' y ' + ES_UNDER_30[u] : '');
  }
  if (n === 100) return 'cien';
  if (n < 1000) {
    const h = Math.floor(n / 100), rest = n % 100;
    return ES_HUNDREDS[h] + (rest ? ' ' + esWord(rest) : '');
  }
  return 'mil';
}

/** The number in words, 0-1000: 16 → "dieciséis" / "sixteen", 101 → "ciento uno" / "one hundred one". */
export function numberWord(n: number, lang: Lang): string {
  if (!Number.isInteger(n) || n < 0 || n > NUMBER_WORDS_MAX) throw new RangeError(`numberWord: ${n} out of 0-${NUMBER_WORDS_MAX}`);
  return lang === 'en' ? enWord(n) : esWord(n);
}

/** Key used to look up a typed number word: accents off, hyphens as spaces, English "and" dropped. */
function wordKey(s: string): string {
  return normalizeText(s)
    .replace(/[-‐‑–]/g, ' ')
    .replace(/[,.!?¡¿]/g, ' ')
    .replace(/\band\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

let WORD_TABLE: Map<string, number> | null = null;

function wordTable(): Map<string, number> {
  if (WORD_TABLE) return WORD_TABLE;
  const t = new Map<string, number>();
  for (let n = 0; n <= NUMBER_WORDS_MAX; n++) {
    t.set(wordKey(enWord(n)), n);
    t.set(wordKey(esWord(n)), n);
  }
  // common variants children type
  t.set('a hundred', 100);
  t.set('a thousand', 1000);
  t.set('un', 1);
  t.set('una', 1);
  t.set('veintiun', 21);
  t.set('un mil', 1000);
  t.set('ciento', 100);
  WORD_TABLE = t;
  return t;
}

/** A typed number word in Spanish or English → its value (0-1000), or null. */
export function parseNumberWords(input: string): number | null {
  const k = wordKey(input);
  if (!k) return null;
  const v = wordTable().get(k);
  return v === undefined ? null : v;
}

/**
 * A typed number: digits (spaces inside and thousands commas allowed: "1 000", "1,000"),
 * a decimal ("2.5", "2,5"), a leading minus, or a number word in Spanish or English.
 * Returns null when it is not a number.
 */
export function parseNumberAnswer(input: unknown): number | null {
  if (typeof input === 'number') return Number.isFinite(input) ? input : null;
  if (typeof input !== 'string') return null;
  const raw = input.trim().replace(/\.$/, '').trim();
  if (!raw) return null;
  const compact = raw.replace(/[\s\u00A0]+/g, '');
  if (/^-?\d{1,3}(,\d{3})+$/.test(compact)) return Number(compact.replace(/,/g, ''));
  if (/^-?\d+(\.\d+)?$/.test(compact)) return Number(compact);
  if (/^-?\d+,\d{1,2}$/.test(compact)) return Number(compact.replace(',', '.'));
  return parseNumberWords(raw);
}

// ───────────── clock phrases ─────────────

const nextHour = (h: number): number => (h % 12) + 1;

function enMinutes(m: number): string {
  if (m === 15) return 'quarter';
  if (m === 30) return 'half';
  if (m % 5 === 0) return enWord(m);
  return `${enWord(m)} minute${m === 1 ? '' : 's'}`;
}

/** "la una", "las tres". */
export function esHour(h: number): string {
  return h === 1 ? 'la una' : `las ${esWord(h)}`;
}

/**
 * How a child says a clock time (h 1-12, m 0-59).
 *  en: "three o'clock", "half past three", "quarter past three", "quarter to four", "five past three", "twenty to four".
 *  es (México): "las tres", "las tres y media", "las dos y cuarto", "cuarto para las cuatro", "la una y diez",
 *      "veinte para las seis".
 */
export function clockPhrase(h: number, m: number, lang: Lang): string {
  if (!Number.isInteger(h) || h < 1 || h > 12 || !Number.isInteger(m) || m < 0 || m > 59) {
    throw new RangeError(`clockPhrase: ${h}:${m}`);
  }
  if (lang === 'en') {
    if (m === 0) return `${enWord(h)} o'clock`;
    if (m <= 30) return `${enMinutes(m)} past ${enWord(h)}`;
    return `${enMinutes(60 - m)} to ${enWord(nextHour(h))}`;
  }
  if (m === 0) return esHour(h);
  if (m === 15) return `${esHour(h)} y cuarto`;
  if (m === 30) return `${esHour(h)} y media`;
  if (m === 45) return `cuarto para ${esHour(nextHour(h))}`;
  if (m < 30) return `${esHour(h)} y ${esWord(m)}`;
  return `${esWord(60 - m)} para ${esHour(nextHour(h))}`;
}

/** "3:05" */
export function digitalTime(h: number, m: number): string {
  return `${h}:${m < 10 ? '0' : ''}${m}`;
}

// ───────────── speech ─────────────

/** Text made friendlier for a speech voice: math signs as words, blanks as a pause, emoji removed. */
export function speechText(text: string, lang: Lang): string {
  let s = String(text ?? '');
  s = s.replace(/_{2,}/g, lang === 'en' ? ' blank ' : ' espacio ');
  s = s.replace(/\s×\s|×/g, lang === 'en' ? ' times ' : ' por ');
  s = s.replace(/\s÷\s|÷/g, lang === 'en' ? ' divided by ' : ' entre ');
  s = s.replace(/\s=\s/g, lang === 'en' ? ' equals ' : ' es igual a ');
  s = s.replace(/(\d)\s*<\s*(\d)/g, lang === 'en' ? '$1 is less than $2' : '$1 es menor que $2');
  s = s.replace(/(\d)\s*>\s*(\d)/g, lang === 'en' ? '$1 is greater than $2' : '$1 es mayor que $2');
  s = s.replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}]/gu, '');
  return s.replace(/\s+/g, ' ').trim();
}
