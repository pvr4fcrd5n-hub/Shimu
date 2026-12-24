/** What a chat in English needs before it is drawn (pure): names in their place, the options shuffled, and words put in order. */
import type { Rng } from '../../../core/ctx';
import type { ChatDef, ChatTurn } from '../../../data/schema';

export type BuildTurn = Extract<ChatTurn, { kind: 'build' }>;

export const withName = (text: string, name: string): string => text.replace(/\{you\}/g, name);

/**
 * The line as it can be recorded, when somebody is only called by the name ("Hello, {you}!" → "Hello!", "{you}, look!" → "Look!",
 * "my dear {you}" → "my dear", "and {you}" → "and you").
 * Names are never recorded (docs/VOICES.md). undefined = there is no name in it, or it can not be said without it.
 */
export function unnamed(text: string): string | undefined {
  if (!text.includes('{you}')) return undefined;
  const t = text.replace(/\b(my dear|Teacher) \{you\}/g, '$1').replace(/\band \{you\}/g, 'and you').replace(/,\s*\{you\}(?=[!?.…,])/g, '').replace(/(^|[.!?…]\s+|["«¡¿])\{you\},\s*(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());
  return t.includes('{you}') ? undefined : t;
}

/** The words of a sentence with its last sign. */
export const sentence = (words: readonly string[], end: string): string => words.join(' ') + end;

/** Every order that is right. */
export const rightOrders = (t: BuildTurn): readonly (readonly string[])[] => [t.words, ...(t.also ?? [])];

/** How many words from the first one on are where they belong, in the order that is nearest. */
export const goodStart = (t: BuildTurn, put: readonly string[]): number =>
  Math.max(...rightOrders(t).map(o => { let n = 0; while (n < put.length && put[n] === o[n]) n++; return n; }));

/** The word that goes next after what is well put (null: something in the way must go back first, or nothing is missing). */
export function nextWord(t: BuildTurn, put: readonly string[]): string | null {
  const n = goodStart(t, put);
  if (n < put.length || n >= t.words.length) return null;
  return rightOrders(t).find(o => put.every((w, i) => o[i] === w))?.[n] ?? null;
}

/** For each turn the order in which its options are shown (`build`: its tiles, never in a right order already). The same while the chat lasts. */
export function dealChat(chat: ChatDef, rng: Rng): number[][] {
  return chat.turns.map(t => {
    const all = (t.kind === 'build' ? t.words : t.options).map((_, i) => i);
    let out = rng.shuffle(all);
    if (t.kind !== 'build') return out;
    const right = (o: readonly number[]): boolean => goodStart(t, o.map(i => t.words[i]!)) === t.words.length;
    for (let k = 0; k < 12 && right(out); k++) out = rng.shuffle(all);
    if (right(out)) out = all.map((_, i) => all[(i + 1) % all.length]!);
    return out;
  });
}
