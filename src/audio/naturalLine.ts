/**
 * A line for the natural voice: the pieces it is made in, in words the voice reads well, and when each word is
 * said in the sound that comes back (the voice does not tell). Pure.
 */
import { chunkText, countWords, numberEn, numberEs, sayLine } from './say';
import { englishFor } from './spellEnglish';
import type { VoiceLang } from './voices';

/** `from`: which word of the line each word of `text` stands for (−1: a word of a sign). `rest`: the line from here on. */
export interface Piece { readonly text: string; readonly from: readonly number[]; readonly rest: string; readonly words: number }

// ───────────── what a parent types ─────────────

const MONTHS = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');
const PLACES = ' primer segund tercer cuart quint sext séptim octav noven décim'.split(' ');
const PLACES_EN: Record<string, string> = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };
const before = (m: RegExpMatchArray): string => m.input!.slice(0, m.index), after = (m: RegExpMatchArray): string => m.input!.slice(m.index! + m[0].length);

/**
 * Figures and signs as they are typed in a letter or a task ("7+5=12", "5pm", "2do", "<3"), written the way ./say.ts
 * knows. In this order, and each one takes whole words (what follows is counted in words).
 */
type Typed = [RegExp, (m: RegExpMatchArray) => string];
const typedRules = (es: boolean): Typed[] => [
  // hearts and faces are not read ("5 <3" is a sum)
  [/<+3+(?!\d)/g, m => (/\d\s*$/.test(before(m)) ? m[0] : ' ')],
  [/(^|\s)(?:[:;][-']?[()DPp3]+|=[()D]+|[xX]D+)(?=[\s.,!?]|$)/g, m => m[1]],
  [/[\p{Extended_Pictographic}\u{FE0F}]+(?=[\p{L}\p{N}])/gu, () => ' '],
  [/[^\S\n]*[-=]+>[^\S\n]*/g, () => ' → '],
  ...(es ? [
    [/(\d+)\s?°\s?C(?!\p{L})/gu, m => `${m[1]} grados`],
    [/(^|[^\p{L}\p{N}])(10|[1-9])(er|[rdtmvn]?[oaºª°])(?![\p{L}\p{N}])/gu, m => {
      const end = m[3] === 'er' || (/^[13]$/.test(m[2]) && /[oº°]$/.test(m[3]) && /^ (?:lugar|grado|día|año|premio)/.test(after(m))) ? '' : /[aª]$/.test(m[3]) ? 'a' : 'o';
      return m[1] + PLACES[+m[2]] + end;
    }],
    [/(\d+)\s?°/g, m => `${m[1]} grados`],
  ] satisfies Typed[] : [
    [/(^|[^\p{L}\p{N}])(\d{1,3})(?:st|nd|rd|th)(?![\p{L}\p{N}])/giu, m => m[1] + numberEn(+m[2]).replace(/[a-z]+$/, w => PLACES_EN[w] ?? `${w.replace(/y$/, 'ie')}th`)],
  ] satisfies Typed[]),
  // "5pm", "20min", "3x4"
  [/[\p{L}\p{N}]*(?:\d\p{L}|\p{L}\d)[\p{L}\p{N}]*/gu, m => m[0].replace(/\d(?=\p{L})|\p{L}(?=\d)/gu, '$& ')],
  ...(es ? [
    [/(\d+)\/(\d+)(?:\/(\d{4}|\d\d))?(?![\d/])/g, m => {
      const [all, d, mo, y] = m, month = MONTHS[+mo - 1];
      if (all === '10/10') return '10 de 10';
      // ("el 3/4" and "7/4" are parts; "el 24/6", "24/12" and "05/03" are days)
      const day = month && +d > 0 && +d < 32 && (y || /^0/.test(mo) || (+d > 12 && (+mo > 9 || /\b(?:el|del|día) $/i.test(before(m)))));
      return day ? `${+d} de ${month}${y ? ` de ${y.length < 4 ? `20${y}` : y}` : ''}` : all;
    }],
  ] satisfies Typed[] : []),
  [/#\s?(\d+)/g, m => `${es ? 'número' : 'number'} ${m[1]}`],
  [/\$\s?(\d+(?:,\d{3})*)(?:\.(\d\d?)(?!\d))?(?:\s?(?:pesos|dollars)(?!\p{L}))?/gu, m => {
    const cents = +(m[2] ?? '').padEnd(2, '0'), one = m[1] === '1' ? '' : 's';
    return `${m[1]} ${es ? 'peso' : 'dollar'}${one}${cents ? (es ? ` con ${cents} centavos` : ` and ${cents} cents`) : ''}`;
  }],
  // ("uno punto cinco": "un punto" is another thing)
  [/\d+(?:,\d{3})*(?:\.\d+)+/g, m => m[0].split('.').map((n, i) => (es && !i && /(?:^|[^1])1$/.test(n) ? numberEs(+n.replace(/,/g, '')) : n.replace(/^0(?=\d)/, '0 '))).join(es ? ' punto ' : ' point ')],
  [/(\d+)\s?%/g, m => `${m[1]} ${es ? 'por ciento' : 'percent'}`],
  [/\d+(?:,\d{3})*(?:\s?[x*]\s?\d+(?:,\d{3})*)+/g, m => m[0].replace(/\s?[x*]\s?/g, ' × ')],
  // a sum, some pages ("14-16"), or figures in a row (a telephone)
  [/\d+(?:,\d{3})*(?:[^\S\n]*[-–−][^\S\n]*\d+(?:,\d{3})*)+/g, m => {
    const n = m[0].split(/\s*[-–−]\s*/), [a, b] = n.map(x => +x.replace(/,/g, ''));
    const sum = m[0].includes('−') || /^\s*=/.test(after(m)) || /[+×÷=]\s*$/.test(before(m));
    return n.join(sum || (n.length === 2 && a >= b) ? ' − ' : n.length === 2 ? (es ? ' a ' : ' to ') : ', ');
  }],
  [/[^\S\n]*([+×÷=<>−])[^\S\n]*/g, m => ` ${m[1]} `],
];
const TYPED: Record<VoiceLang, Typed[]> = { es: typedRules(true), en: typedRules(false) };

const wordsOf = (s: string): string[] => s.match(/[\p{L}\p{N}]+/gu) ?? [];
/** The line after those rules, and which word of the line each of its words stands for. */
function written(line: string, lang: VoiceLang): { text: string; map: number[] } {
  let text = line, map = wordsOf(line).map((_, i) => i);
  for (const [re, say] of TYPED[lang]) {
    const next: number[] = [];
    let out = '', done = 0, w = 0;
    const pass = (to: number): void => { const s = text.slice(done, to), n = countWords(s); out += s; next.push(...map.slice(w, w += n)); done = to; };
    for (const m of text.matchAll(re)) {
      pass(m.index);
      const was = wordsOf(m[0]), said = say(m);
      let k = 0;
      wordsOf(said).forEach((x, i) => { const same = was.indexOf(x, k); if (same >= 0) k = same + 1; next.push(map[w + (same >= 0 ? same : Math.max(0, Math.min(i, was.length - 1)))]); });
      out += said; w += was.length; done = m.index + m[0].length;
    }
    pass(text.length);
    text = out; map = next;
  }
  return { text, map };
}

/**
 * What the voice stumbles on, out: brackets and dashes are a comma's rest, a gap to fill (___) is a silence,
 * capitals are spelled out, quotes and decoration do nothing. No word is added or taken away.
 */
export function readable(text: string): string {
  const s = /\p{Ll}/u.test(text) ? text : text.toLowerCase();
  return s
    .replace(/\p{Lu}{4,}/gu, w => w.toLowerCase())
    .replace(/_{2,}|\.{2,}/g, '…')
    .replace(/(\p{L})['’](?=\p{L})/gu, '$1\u0001')
    .replace(/\s*[()[\]{}/|—–]\s*|\s+-\s+/g, ', ')
    // (a space: without it "mamá&papá" would be one word)
    .replace(/[^\p{L}\p{M}\p{N}\s.,:;!?¿¡…\u0001-]/gu, ' ')
    .replace(/\u0001/g, "'")
    .replace(/\s+/g, ' ')
    .replace(/(?:\s*,)+/g, ',')
    .replace(/,\s*(?=[.:;!?…])/g, '')
    .replace(/(^|[¿¡.:;!?…])\s*,\s*/g, (_, before: string) => (before && !/[¿¡]/.test(before) ? `${before} ` : before))
    .replace(/\s+([.,:;!?…])/g, '$1')
    .replace(/([¿¡])\s+/g, '$1')
    .replace(/,?\s*$/, '')
    .trim();
}

/** Where a long first sentence can rest: after a sign, or before a word that joins. */
const REST = /[,;:]\s|\s(?=(?:y|o|pero|que|porque|para|con|and|or|but|that|because|with)\s)/gi;
/** A piece of more than `max` letters is cut at its last good rest before that (`anywhere`: or between two words), so it can sound soon. */
function shorten(piece: string, max: number, anywhere: boolean): string[] {
  if (piece.length <= max) return [piece];
  let cut = 0;
  for (const m of piece.matchAll(REST)) { const end = m.index + m[0].length; if (end > max) break; if (end > 12) cut = end; }
  if (!cut && anywhere) cut = piece.lastIndexOf(' ', max) + 1;
  return cut ? [piece.slice(0, cut).trim(), piece.slice(cut).trim()] : [piece];
}

/** The line in pieces, one or two sentences each. Empty: there is nothing to say, or it cannot be said well.
 * `pace`: seconds of voice made while one is heard. Slow, and each piece has to be made while the one before sounds. */
export function piecesOf(line: string, lang: VoiceLang, firstMax: number, pace = 100): Piece[] {
  const typed = written(line, lang);
  // (a title or a list in lines of their own: each line is a sentence)
  const { said, from } = sayLine(typed.text.replace(/([^\s.,:;!?…])[^\S\n]*\n\s*/gu, '$1. '), lang);
  const map = from.map(i => (i < 0 ? i : typed.map[i])), starts = [...line.matchAll(/[\p{L}\p{N}]+/gu)].map(m => m.index), plain = readable(said);
  // two words became one: it would be read as nonsense, and the light would be on another word
  if (countWords(plain) !== from.length || countWords(typed.text) !== typed.map.length) return [];
  const left = chunkText(plain), pieces: string[] = [];
  for (let max = firstMax; left.length;) {
    const [piece, rest] = shorten(left.shift()!, max, pieces.length > 0);
    pieces.push(piece);
    if (rest) left.unshift(rest);
    // (about 14 letters are a second of voice: a rest of a second at most between two pieces)
    max = Math.max(40, pace * (piece.length + 14));
  }
  let at = 0;
  return pieces.flatMap(text => {
    const n = countWords(text), of = map.slice(at, at += n), words = at === n ? 0 : of.find(i => i >= 0) ?? starts.length;
    if (!n) return [];
    // (with the ¿, ¡ or « that opens it)
    const open = words ? line.slice(0, starts[words]).match(/[^\s\p{L}\p{N}.,;:!?…]*$/u)![0].length : 0;
    return [{ text: lang === 'en' ? englishFor(text) : text, from: of, words, rest: words ? line.slice((starts[words] ?? line.length) - open) : line }];
  });
}

// ───────────── the sound ─────────────

const FRAME = 0.02;
/** A silence this long inside a piece is a rest between words; a shorter one may be inside a word. */
const PAUSE = 0.18;

/** Where there is voice, in seconds: from the first sound to the last one, cut at every rest. */
export function voiced(pcm: Float32Array, rate: number): [number, number][] {
  const n = Math.round(rate * FRAME), loud: number[] = [];
  for (let i = 0; i + n <= pcm.length; i += n) {
    let s = 0;
    for (let k = i; k < i + n; k++) s += pcm[k] * pcm[k];
    loud.push(Math.sqrt(s / n));
  }
  const floor = Math.max(0.004, ([...loud].sort((a, b) => a - b)[Math.floor(loud.length * 0.95)] ?? 0) * 0.06), out: [number, number][] = [];
  loud.forEach((v, i) => {
    if (v < floor) return;
    const t = i * FRAME, last = out.at(-1);
    if (last && t - last[1] < PAUSE) last[1] = t + FRAME; else out.push([t, t + FRAME]);
  });
  return out;
}

/**
 * When each word of `text` starts, by its length. The rests in the sound are matched with the signs of the text
 * when there are as many of both; if not, the words are spread over the voice alone.
 */
export function wordStarts(text: string, sound: readonly [number, number][]): number[] {
  if (!sound.length) return [];
  const groups: string[][] = [[]];
  for (const m of text.matchAll(/([\p{L}\p{N}]+)|[.,:;!?…]+/gu)) if (m[1]) groups.at(-1)!.push(m[1]); else if (groups.at(-1)!.length) groups.push([]);
  if (!groups.at(-1)!.length) groups.pop();
  const each = groups.length === sound.length;
  const spread = (words: string[], parts: readonly (readonly [number, number])[]): number[] => {
    const weight = (w: string): number => w.length + 1.5, all = words.reduce((a, w) => a + weight(w), 0), long = parts.reduce((a, [s, e]) => a + e - s, 0);
    let done = 0;
    return words.map(w => {
      let t = (done / all) * long;
      done += weight(w);
      for (const [s, e] of parts) { if (t < e - s) return s + t; t -= e - s; }
      return parts.at(-1)![1];
    });
  };
  return each ? groups.flatMap((g, i) => spread(g, [sound[i]])) : spread(groups.flat(), sound);
}
