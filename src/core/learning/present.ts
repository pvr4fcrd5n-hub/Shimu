/**
 * How a question is shown: shuffled options, tiles and cards (pure, with an Rng), together with
 * the mapping back so the screen hands `checkAnswer` an answer in the question's ORIGINAL order.
 * Also `normalizeChoice` and `speakOf` (what to read aloud, in which language).
 *
 * A Presentation is plain JSON (it is kept in run snapshots).
 */
import type { Choice, ChoiceLike, Lang, Passage, Question, Speak, TeachCard, TeachWord } from '../types';
import type { Rng } from '../ctx';
import { BLANK } from './validate';
import { chatLine, sheetText, type SheetGap } from './sheet';
import { isLetter, letterName, plainTwin, speechText, unstar } from './words';
import { bilingual, type TargetWords } from './bilingual';

export type Presentation =
  /** `options` in display order; `order[d]` = original index of the option shown at position d. */
  | { type: 'mcq'; options: Choice[]; order: number[] }
  | { type: 'tf' }
  /** `left` in original order; `right` in display order; `rightOrder[d]` = original index of right card d. */
  | { type: 'match'; left: Choice[]; right: Choice[]; rightOrder: number[] }
  /** Shuffled tokens, distractors mixed in. The answer is the chosen tokens (texts) in order. */
  | { type: 'order'; tokens: string[]; needed: number }
  /** The text split at the blanks (parts.length = blanks + 1) and the shuffled bank (absent = typed). */
  | { type: 'fill'; parts: string[]; bank?: string[] }
  /**
   * `slots`: one per character of the word; null = a letter to place, a string = shown as is
   * (space, apostrophe). `tiles`: the word's letters plus distractor letters, shuffled: the plain
   * twin of every accented letter (ó → o, so the tiles do not give the accent away) and
   * `extraLetters` random letters that are not in the word.
   * `typing`: the child types instead of using tiles.
   */
  | { type: 'spell'; slots: (string | null)[]; tiles: string[]; typing: boolean }
  | { type: 'number'; unit?: string }
  /** `items` in display order; `itemOrder[d]` = index (groups-flattened, original) of item d. */
  | { type: 'sort'; labels: string[]; items: Choice[]; itemOrder: number[] }
  /** Shuffled cards; two cards with the same `pair` match. */
  | { type: 'memory'; cards: { choice: Choice; pair: number; side: 'a' | 'b' }[] };

export interface PresentOptions {
  /** Spell by typing instead of tiles (e.g. for 'grande' players). Default false. */
  typing?: boolean;
}

/** A string option becomes { text }; an object is copied. */
export function normalizeChoice(c: ChoiceLike): Choice {
  if (typeof c === 'string') return { text: c };
  const out: Choice = {};
  if (c && typeof c === 'object') {
    if (c.text !== undefined) out.text = c.text;
    if (c.visual !== undefined) out.visual = JSON.parse(JSON.stringify(c.visual));
    if (c.say !== undefined) out.say = { ...c.say };
  }
  return out;
}

const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
const isIdentity = (a: readonly number[]): boolean => a.every((v, i) => v === i);

/** Shuffle a permutation, trying a few times to avoid leaving it in the original order. */
function shuffledOrder(n: number, rng: Rng, avoidIdentity: boolean): number[] {
  let order = rng.shuffle(range(n));
  for (let i = 0; avoidIdentity && n > 1 && isIdentity(order) && i < 8; i++) order = rng.shuffle(range(n));
  return order;
}

const LETTERS = 'abcdefghijklmnopqrstuvwxyz'.split('');

/** Build the presentation of a question. */
export function presentQuestion(q: Question, rng: Rng, opts: PresentOptions = {}): Presentation {
  switch (q.type) {
    case 'mcq': {
      const order = q.shuffle === false ? range(q.options.length) : rng.shuffle(range(q.options.length));
      return { type: 'mcq', options: order.map(i => normalizeChoice(q.options[i])), order };
    }
    case 'tf':
      return { type: 'tf' };
    case 'match': {
      const rightOrder = shuffledOrder(q.pairs.length, rng, true);
      return {
        type: 'match',
        left: q.pairs.map(p => normalizeChoice(p.left)),
        right: rightOrder.map(i => normalizeChoice(q.pairs[i].right)),
        rightOrder,
      };
    }
    case 'order': {
      const all = [...q.tokens, ...(q.distractors ?? [])];
      let tokens = rng.shuffle(all);
      for (let i = 0; i < 8 && tokens.slice(0, q.tokens.length).join('\u0000') === q.tokens.join('\u0000') && all.length > 1; i++) {
        tokens = rng.shuffle(all);
      }
      return { type: 'order', tokens, needed: q.tokens.length };
    }
    case 'fill':
      return { type: 'fill', parts: q.text.split(BLANK), ...(q.bank ? { bank: rng.shuffle(q.bank) } : {}) };
    case 'spell': {
      const chars = [...q.word];
      const slots = chars.map(ch => (/\p{L}/u.test(ch) ? null : ch));
      const letters = chars.filter(ch => /\p{L}/u.test(ch));
      // an accented letter brings its plain twin (ó → o), so the tiles never give the accent away
      const twins = [...new Set(letters.map(l => plainTwin(l)).filter((t): t is string => !!t))];
      const lowerSet = new Set([...letters, ...twins].map(l => l.toLowerCase()));
      const pool = rng.shuffle(LETTERS.filter(l => !lowerSet.has(l)));
      const extra = pool.slice(0, Math.max(0, Math.min(q.extraLetters ?? 0, pool.length)));
      const all = [...letters, ...twins, ...extra];
      let tiles = rng.shuffle(all);
      for (let i = 0; i < 8 && tiles.join('') === letters.join('') && new Set(letters).size > 1; i++) tiles = rng.shuffle(all);
      return { type: 'spell', slots, tiles, typing: !!opts.typing };
    }
    case 'number':
      return { type: 'number', ...(q.unit ? { unit: q.unit } : {}) };
    case 'sort': {
      const flat = q.groups.flatMap(g => g.items);
      const itemOrder = shuffledOrder(flat.length, rng, false);
      return { type: 'sort', labels: q.groups.map(g => g.label), items: itemOrder.map(i => normalizeChoice(flat[i])), itemOrder };
    }
    case 'memory': {
      const cards = q.pairs.flatMap((p, i) => [
        { choice: normalizeChoice(p.a), pair: i, side: 'a' as const },
        { choice: normalizeChoice(p.b), pair: i, side: 'b' as const },
      ]);
      return { type: 'memory', cards: rng.shuffle(cards) };
    }
  }
}

// ───────────── mapping what the child did back to an answer (original order) ─────────────

/** mcq: the option tapped at display position `d` → original option index. */
export function mcqAnswer(p: Extract<Presentation, { type: 'mcq' }>, d: number): number {
  return p.order[d] ?? -1;
}

/** match: for each left index (original order), the display index of the right card chosen. */
export function matchAnswer(p: Extract<Presentation, { type: 'match' }>, rightDisplayByLeft: readonly number[]): number[] {
  return rightDisplayByLeft.map(d => p.rightOrder[d] ?? -1);
}

/** sort: for each displayed item, the chosen group index → groups-flattened answer. */
export function sortAnswer(p: Extract<Presentation, { type: 'sort' }>, groupByDisplayItem: readonly number[]): number[] {
  const out = new Array<number>(p.itemOrder.length).fill(-1);
  groupByDisplayItem.forEach((g, d) => { const i = p.itemOrder[d]; if (i !== undefined) out[i] = g; });
  return out;
}

/** order: the display indices of the tokens tapped, in order → the token texts. */
export function orderAnswer(p: Extract<Presentation, { type: 'order' }>, tappedDisplay: readonly number[]): string[] {
  return tappedDisplay.map(d => p.tokens[d] ?? '');
}

/** spell with tiles: the display indices of the tiles placed, in slot order → the word. */
export function spellAnswer(p: Extract<Presentation, { type: 'spell' }>, tappedTiles: readonly number[]): string {
  let k = 0;
  return p.slots.map(s => (s === null ? p.tiles[tappedTiles[k++]] ?? '' : s)).join('');
}

/** fill with a bank: the bank display index chosen for each blank → the words. */
export function fillAnswer(p: Extract<Presentation, { type: 'fill' }>, bankDisplayByBlank: readonly number[]): string[] {
  return bankDisplayByBlank.map(d => p.bank?.[d] ?? '');
}

/** memory: two displayed cards match when they share a pair (the answer is `true` once all pairs are found). */
export function memoryMatch(p: Extract<Presentation, { type: 'memory' }>, d1: number, d2: number): boolean {
  const a = p.cards[d1], b = p.cards[d2];
  return !!a && !!b && d1 !== d2 && a.pair === b.pair;
}

// ───────────── read aloud ─────────────

export interface Langs {
  promptLang: Lang; targetLang: Lang;
  /** The words of `targetLang` (`LearningEngine.targetWords`): inside a text in `promptLang` they are read in their own language. */
  lexicon?: TargetWords | null;
}

export type SpeakTarget =
  | { prompt: Question }
  | { option: ChoiceLike }
  /** `sheet`: what the gaps of the text show now (`RunStep.sheet`); without it every gap is a pause. */
  | { passage: Passage; sheet?: readonly SheetGap[] }
  | { teach: TeachCard }
  /** An explanation or a hint. */
  | { note: string };

const say = (text: string, lang: Lang): Speak[] => {
  const t = speechText(text, lang);
  return t ? [{ text: t, lang }] : [];
};

/** A text that may be in `promptLang` with words of `targetLang` in it. */
const mixed = (text: string, lang: Lang, langs: Langs): Speak[] => (langs.lexicon && lang === langs.promptLang && lang !== langs.targetLang
  ? bilingual(text, lang, langs.targetLang, langs.lexicon) : say(unstar(text), lang));
const bare = (s: Speak): string => `${s.lang}:${s.text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()}`;

/** What is read aloud, and which word of a teach card it is (`TeachCard.words`): that tile lights up meanwhile. */
export interface Spoken extends Speak { word?: number }

/** One word of a teach card, as its tile says it. */
export function wordSpeak(w: TeachWord, langs: Langs): Speak[] {
  const text = unstar(w.text);
  return say(w.say ?? (isLetter(text) ? letterName(text, langs.targetLang) : text), langs.targetLang);
}

/** The choices of a question that say something when they are touched (the ones with a `say` of their own). */
export function spokenChoices(q: Question): ChoiceLike[] {
  const all: ChoiceLike[] = q.type === 'mcq' ? q.options : q.type === 'match' ? q.pairs.flatMap(p => [p.left, p.right])
    : q.type === 'memory' ? q.pairs.flatMap(p => [p.a, p.b]) : q.type === 'sort' ? q.groups.flatMap(g => g.items) : [];
  return all.filter(c => !!normalizeChoice(c).say);
}

/**
 * What to read aloud, in order, and in which language:
 *  prompt  → the prompt in `question.lang ?? promptLang` (fill: then the sentence in targetLang),
 *            then `question.say` (the stimulus) if any;
 *  option  → `choice.say`, else its text in targetLang (pictures alone: nothing);
 *  passage → its title and text in `passage.lang ?? targetLang` (a chat: one piece per line, without the
 *            names; a gap of a sheet: its word once it shows one, else a short pause);
 *  teach   → title and text in `card.lang ?? promptLang`, its words one by one (each piece knows its `word`), `say`,
 *            then the example in targetLang;
 *  note    → the text in promptLang.
 * With `langs.lexicon`, a text in promptLang is cut where it changes language ("Pen es pluma": bilingual.ts).
 * Texts are cleaned for speech (a teach card's stars are not read; × → "por"/"times", blanks, emoji removed).
 */
export function speakOf(target: SpeakTarget, langs: Langs): Spoken[] {
  if ('prompt' in target) {
    const q = target.prompt;
    const out = mixed(q.prompt, q.lang ?? langs.promptLang, langs);
    if (q.type === 'fill') out.push(...say(q.text, langs.targetLang));
    const heard = q.say ? say(q.say.text, q.say.lang) : [];
    // "¿Cuál rima con box?" already ends with the word: it is said once
    if (heard.length === 1 && out.length > 1 && bare(out[out.length - 1]) === bare(heard[0])) out.pop();
    return [...out, ...heard];
  }
  if ('option' in target) {
    const c = normalizeChoice(target.option);
    if (c.say) return say(c.say.text, c.say.lang);
    return c.text ? say(c.text, langs.targetLang) : [];
  }
  if ('passage' in target) {
    const p = target.passage;
    const lang = p.lang ?? langs.targetLang;
    const text = sheetText(p, target.sheet, ' … ');
    const parts = p.style === 'chat' ? text.split('\n').map(l => chatLine(l)?.text ?? l) : [text];
    // (a title may be in Spanish over an English text: «¿Qué comemos?»)
    return [...(p.title ? say(p.title, /[¿¡]/.test(p.title) ? 'es' : lang) : []), ...parts.flatMap(t => say(t, lang))];
  }
  if ('note' in target) return mixed(target.note, langs.promptLang, langs);
  const t = target.teach;
  const lang = t.lang ?? langs.promptLang;
  return [
    ...(t.title ? mixed(t.title, lang, langs) : []),
    ...mixed(t.text, lang, langs),
    ...(t.words ?? []).flatMap((w, word) => wordSpeak(w, langs).map(s => ({ ...s, word }))),
    ...(t.say ? say(t.say.text, t.say.lang) : []),
    ...(t.example ? say(unstar(t.example), langs.targetLang) : []),
  ];
}
