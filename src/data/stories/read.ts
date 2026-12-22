/**
 * A page's text, ready to show and to say. `[luna|moon]` marks a word to tap (Spanish on the page,
 * English in the ear); `{nombre}` is the player's name.
 */

/** A run of text: plain, or a marked word with its English. */
export interface TextSeg { text: string; en?: string }

const MARK = /\[([^\]|]+)\|([^\]]+)\]/g;

export const storyText = (text: string, name: string): string => text.replace(/\{nombre\}/g, name);

export function textSegs(text: string, name: string): TextSeg[] {
  const src = storyText(text, name), out: TextSeg[] = [];
  let at = 0;
  for (const m of src.matchAll(MARK)) {
    if (m.index > at) out.push({ text: src.slice(at, m.index) });
    out.push({ text: m[1]!, en: m[2]! });
    at = m.index + m[0].length;
  }
  if (at < src.length) out.push({ text: src.slice(at) });
  return out;
}

/** The page as it is read aloud. */
export const plainText = (text: string, name: string): string => textSegs(text, name).map(s => s.text).join('');

/** Splits a run into words and what is between them; words are runs of letters and digits (as the voice counts them). */
export const splitWords = (text: string): { t: string; word: boolean }[] =>
  (text.match(/[\p{L}\p{N}]+|[^\p{L}\p{N}]+/gu) ?? []).map(t => ({ t, word: /^[\p{L}\p{N}]/u.test(t) }));
