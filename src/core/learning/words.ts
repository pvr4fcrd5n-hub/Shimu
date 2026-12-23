/**
 * Language helpers of the study layer: lenient text normalisation for typed answers, number words
 * (Spanish of Mexico and school English, 0-1000) and clock phrases. Pure functions.
 */
import type { Lang } from '../types';

// ───────────── normalisation ─────────────

/** The accented letters of Spanish and their plain twins (ñ is a letter of its own and stays). */
const SPANISH_ACCENTS: Record<string, string> = {
  á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ü: 'u', Á: 'A', É: 'E', Í: 'I', Ó: 'O', Ú: 'U', Ü: 'U',
};
const SPANISH_ACCENT_RE = /[áéíóúüÁÉÍÓÚÜ]/g;

/** Remove Spanish accents (á é í ó ú ü → a e i o u); ñ stays ñ and other marks (è, ï…) are kept. */
export function stripAccents(s: string): string {
  return String(s ?? '').normalize('NFC').replace(SPANISH_ACCENT_RE, ch => SPANISH_ACCENTS[ch] ?? ch);
}

/** The plain twin of a Spanish accented letter ("ó" → "o"), or null. */
export function plainTwin(ch: string): string | null {
  return Object.prototype.hasOwnProperty.call(SPANISH_ACCENTS, ch) ? SPANISH_ACCENTS[ch] : null;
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

/**
 * Does a typed answer match an accepted one? Both are normalised (keeping accents); then every
 * letter must be the same, except that a Spanish accent of the accepted answer may be left out
 * ("cancion" for "canción"). Accents that are not in the accepted answer are not forgiven
 * ("rábbit" is not "rabbit", "cáncion" is not "canción"). With `keepAccents` (items tagged
 * "acentos") the accents must be exactly right.
 */
export function typedMatches(input: string, accepted: string, keepAccents = false): boolean {
  const a = [...normalizeText(accepted, true)];
  const b = [...normalizeText(input, true)];
  if (a.length !== b.length) return false;
  return a.every((ca, i) => ca === b[i] || (!keepAccents && plainTwin(ca) === b[i]));
}

// ───────────── letters ─────────────

/** How a voice is asked for the name of a letter in English (a lone letter is easily misread). They are recorded like this. */
export const ENGLISH_LETTERS: Readonly<Record<string, string>> = {
  a: 'A', b: 'bee', c: 'see', d: 'dee', e: 'E', f: 'eff', g: 'gee', h: 'aitch', i: 'eye', j: 'jay', k: 'kay', l: 'ell', m: 'em',
  n: 'en', o: 'oh', p: 'pea', q: 'cue', r: 'are', s: 'ess', t: 'tea', u: 'you', v: 'vee', w: 'double you', x: 'ex', y: 'wye', z: 'zee',
};
export const isLetter = (t: unknown): boolean => typeof t === 'string' && /^[A-Za-z]$/.test(t);
export const letterName = (letter: string, lang: Lang): string => (lang === 'en' ? ENGLISH_LETTERS[letter.toLowerCase()] : undefined) ?? letter;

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

/**
 * Key used to look up a typed number word: accents off, hyphens as spaces, and the British
 * "and" after "hundred" dropped ("one hundred and one" = "one hundred one"; "and" anywhere else
 * is not part of a number).
 */
function wordKey(s: string): string {
  return normalizeText(s)
    .replace(/[-‐‑–]/g, ' ')
    .replace(/[,.!?¡¿]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\bhundred and (?=\S)/g, 'hundred ');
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
 * A typed number: digits, with thousands written "1,000" or "1 000" (groups of three only),
 * a decimal ("2.5", "2,5"), a leading minus ("-5" or "−5"), or a number word in Spanish or
 * English. Returns null when it is not a number ("1 01" is not 101).
 */
export function parseNumberAnswer(input: unknown): number | null {
  if (typeof input === 'number') return Number.isFinite(input) ? input : null;
  if (typeof input !== 'string') return null;
  const raw = input.normalize('NFC').replace(/[\u2212\u2012\u2013\uFE63\uFF0D]/g, '-').trim().replace(/\.$/, '').trim();
  if (!raw) return null;
  const n = raw.replace(/^-\s+(?=\d)/, '-');
  if (/^-?\d{1,3}([ \u00A0\u202F]\d{3})+$/.test(n)) return Number(n.replace(/[ \u00A0\u202F]/g, ''));
  if (/^-?\d{1,3}(,\d{3})+$/.test(n)) return Number(n.replace(/,/g, ''));
  if (/^-?\d+(\.\d+)?$/.test(n)) return Number(n);
  if (/^-?\d+,\d{1,2}$/.test(n)) return Number(n.replace(',', '.'));
  return parseNumberWords(raw);
}

/** A whole number written the Mexican way, with thousands commas: 19704 → "19,704", 999 → "999". */
export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return String(n);
  const neg = n < 0;
  const [int, dec] = String(Math.abs(n)).split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (neg ? '-' : '') + grouped + (dec ? '.' + dec : '');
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

const ES_FRACTION = ['', '', 'medio', 'tercio', 'cuarto', 'quinto', 'sexto', 'séptimo', 'octavo', 'noveno', 'décimo', 'onceavo', 'doceavo'];
const EN_FRACTION = ['', '', 'half', 'third', 'quarter', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];

/** "3/4" read aloud: "tres cuartos" / "three quarters"; other fractions "n sobre d" / "n over d". */
export function fractionWords(n: number, d: number, lang: Lang): string {
  if (Number.isInteger(n) && Number.isInteger(d) && n >= 1 && n <= 100 && d >= 2 && d <= 12) {
    if (lang === 'en') {
      const name = EN_FRACTION[d];
      return `${enWord(n)} ${n === 1 ? name : d === 2 ? 'halves' : name + 's'}`;
    }
    return `${n === 1 ? 'un' : esWord(n)} ${ES_FRACTION[d]}${n === 1 ? '' : 's'}`;
  }
  return lang === 'en' ? `${n} over ${d}` : `${n} sobre ${d}`;
}

/**
 * A teach card's text without the stars that mark the letters to notice (`*d*rum` → `drum`). A lone star, or
 * one with a space inside it (`2 * 3 * 4`), stays.
 */
export const unstar = (text: string): string => text.replace(/\*([^*\s](?:[^*]*[^*\s])?)\*/g, '$1');

/**
 * Text made friendlier for a speech voice: math signs as words (× ÷ + − = < >), fractions as
 * words ("3/4" → "tres cuartos"), thousands commas dropped ("19,704" → "19704", so the voice does
 * not say "coma"), blanks as a short pause, "·" and "→" as a comma, emoji removed.
 */
export function speechText(text: string, lang: Lang): string {
  const en = lang === 'en';
  let s = String(text ?? '');
  s = s.replace(/_{2,}/g, ' … ');
  for (let i = 0; i < 3; i++) s = s.replace(/(\d),(\d{3})(?!\d)/g, '$1$2');
  s = s.replace(/(\d+)\s*\/\s*(\d+)/g, (_, a: string, b: string) => fractionWords(Number(a), Number(b), lang));
  s = s.replace(/…\s*\/\s*(\d+)/g, en ? '… over $1' : '… sobre $1');
  s = s.replace(/\s×\s|×/g, en ? ' times ' : ' por ');
  s = s.replace(/\s÷\s|÷/g, en ? ' divided by ' : ' entre ');
  // (no lookbehind: older Safari on tablets cannot parse it)
  s = s.replace(/([\d…])\s*\+\s*(?=[\d…])/g, en ? '$1 plus ' : '$1 más ');
  s = s.replace(/([\d…])\s*-\s*(?=[\d…])/g, en ? '$1 minus ' : '$1 menos ');
  s = s.replace(/\s*\u2212\s*/g, en ? ' minus ' : ' menos ');
  s = s.replace(/\s=\s/g, en ? ' equals ' : ' es igual a ');
  s = s.replace(/(\d)\s*<\s*(\d)/g, en ? '$1 is less than $2' : '$1 es menor que $2');
  s = s.replace(/(\d)\s*>\s*(\d)/g, en ? '$1 is greater than $2' : '$1 es mayor que $2');
  s = s.replace(/\s*[·→]\s*/g, ', ');
  s = s.replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}]/gu, '');
  return s.replace(/\s+/g, ' ').replace(/\s+([,.;:!?])/g, '$1').trim();
}
