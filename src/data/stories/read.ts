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

/** The page as it is read aloud. */
export const plainText = (text: string, name: string): string => textSegs(text, name).map(s => s.text).join('');

/** Splits a run into words and what is between them; words are runs of letters and digits (as the voice counts them). */
export const splitWords = (text: string): { t: string; word: boolean }[] =>
  (text.match(/[\p{L}\p{N}]+|[^\p{L}\p{N}]+/gu) ?? []).map(t => ({ t, word: /^[\p{L}\p{N}]/u.test(t) }));
