/**
 * A page's text, ready to show and to say. `[luna|moon]` marks a word to tap (Spanish on the page,
 * English in the ear); `{nombre}` is the player's name and the Cuentos de Lunaria have the family's
 * (`familyNames`, ./family.ts); a line break is a new paragraph; `*…*` is said in a whisper.
 */
import type { FamilyNames } from './family';

/** A run of text: plain, or a marked word with its English; `soft` when it is whispered. */
export interface TextSeg { text: string; en?: string; soft?: true }

const TOKEN = /\[([^\]|]+)\|([^\]]+)\]|\*/g;

/** The text with everybody's name in its place (a name nobody knows stays in braces, so a test sees it). */
export const storyText = (text: string, names: FamilyNames): string => text.replace(/\{(\w+)\}/g, (all, k: string) => names[k] ?? all);

export function textSegs(text: string, names: FamilyNames): TextSeg[] {
  const src = storyText(text, names), out: TextSeg[] = [];
  let at = 0, soft = false;
  const push = (t: string, en?: string): void => { if (t) out.push({ text: t, ...(en ? { en } : {}), ...(soft ? { soft: true as const } : {}) }); };
  for (const m of src.matchAll(TOKEN)) {
    push(src.slice(at, m.index));
    if (m[0] === '*') soft = !soft; else push(m[1]!, m[2]!);
    at = m.index + m[0].length;
  }
  push(src.slice(at));
  return out;
}

/** The runs of every paragraph of a page. */
export const paragraphs = (text: string, names: FamilyNames): TextSeg[][] => text.split('\n').map(p => textSegs(p, names));

/**
 * The same runs with the signs that touch a marked word handed to it (`pre` "¡", `post` "."), so a line
 * never starts with a lonely full stop.
 */
export function joinSigns(segs: TextSeg[]): (TextSeg & { pre?: string; post?: string })[] {
  const out: (TextSeg & { pre?: string; post?: string })[] = segs.map(s => ({ ...s }));
  out.forEach((s, i) => {
    if (!s.en) return;
    const a = out[i - 1], b = out[i + 1];
    if (b && !b.en) b.text = b.text.replace(/^[^\s\p{L}\p{N}]+/u, m => { s.post = m; return ''; });
    if (a && !a.en) a.text = a.text.replace(/[^\s\p{L}\p{N}]+$/u, m => { s.pre = m; return ''; });
  });
  return out.filter(s => s.text);
}

/** The page as it is read aloud (paragraphs stay on their own lines: the voice rests between them). */
export const plainText = (text: string, names: FamilyNames): string => textSegs(text, names).map(s => s.text).join('');

/**
 * The page as it can be recorded, when the player's name can be left out and the rest is still said the same:
 *   they are called by it      "¡Eres tú, {nombre}!" → "¡Eres tú!"
 *   something is theirs        "la linterna de {nombre} apuntó" → "la linterna apuntó"
 *   they do something          "{nombre} tocó tres veces" → "Tocó tres veces" (Spanish needs no subject)
 * Names are never recorded (docs/VOICES.md). undefined = it has no name, or it cannot be said without it.
 */
export function unnamedText(text: string): string | undefined {
  if (!text.includes('{nombre}')) return undefined;
  const up = (_: string, a: string, sign: string, c: string): string => a + sign + c.toLocaleUpperCase('es-MX');
  const t = text.replace(/,\s*\{nombre\}(?=[!?.…,])/g, '')
    .replace(/ de \{nombre\}(?=[\s!?.…,;:—])/g, '')
    .replace(/(^|[.!?…»]\s+|—)\{nombre\},\s*([¡¿]?)(\p{L})/gu, up)
    // ("{nombre} y Tula fueron" cannot: whoever follows an "y" would be left alone)
    .replace(/(^|[.!?…»]\s+)()\{nombre\} (?!(?:y|e|o|u|ni)\s)(\p{Ll})/gu, up)
    .replace(/(, )\{nombre\} (?=(?!(?:y|e|o|u|ni)\s)\p{Ll})/gu, '$1')
    .replace(/( —\p{Ll}+) \{nombre\}(?=—)/gu, '$1');
  return /\{\w+\}/.test(t) ? undefined : plainText(t, {});
}

/** Splits a run into words and what is between them; words are runs of letters and digits (as the voice counts them). */
export const splitWords = (text: string): { t: string; word: boolean }[] =>
  (text.match(/[\p{L}\p{N}]+|[^\p{L}\p{N}]+/gu) ?? []).map(t => ({ t, word: /^[\p{L}\p{N}]/u.test(t) }));
