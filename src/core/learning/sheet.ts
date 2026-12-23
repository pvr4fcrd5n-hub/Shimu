/**
 * The texts of a pack that are more than a reading. Sheets with gaps: a passage whose text has `{1}`,
 * `{2}`… and one mcq question per gap (`Question.gap`); what every gap shows while a lesson goes through
 * the sheet (docs/LEARNING.md §4). Chats: one line per message.
 */
import type { Passage, Question, SessionPlan } from '../types';

const GAP = /\{(\d{1,2})\}/g;

/** The numbers of the gaps of a text, in the order they are read. */
export const gapsOf = (text: string | undefined): number[] => [...String(text ?? '').matchAll(GAP)].map(m => Number(m[1]));

/** One gap of the sheet on screen. */
export interface SheetGap {
  n: number;
  /**
   * 'now': the question on screen asks for it · 'done': asked before in this lesson · 'open': comes later ·
   * 'given': this lesson does not ask it, so it is filled from the start.
   */
  state: 'now' | 'done' | 'open' | 'given';
  /**
   * What is written in it: the right word ('done' in an exam: the word that was chosen, nothing is given away).
   * '' while there is nothing to show: 'open', and 'now' until it is answered.
   */
  word: string;
}

/** The word of option `i` of a gap's question ('' when there is no such option). */
function wordOf(q: Question, i: unknown): string {
  const o = q.type === 'mcq' && typeof i === 'number' ? q.options[i] : undefined;
  return typeof o === 'string' ? o : o?.text ?? '';
}

/** The right word of a gap's question. */
export const gapWord = (q: Question): string => (q.type === 'mcq' ? wordOf(q, q.answer) : '');

/**
 * Every gap of the text the question `plan.items[index]` is about, in the order they are read ([] when that
 * text has none). `answers`: plan item index → the answer it was given last, in the question's own order (what
 * `run.answer` takes), for the questions answered so far. Leave the question on screen out until it is answered,
 * also when it was missed before and comes back: with its answer in, its gap ('now') shows the word too.
 */
export function sheetOf(plan: SessionPlan, index: number, answers: ReadonlyMap<number, unknown>): SheetGap[] {
  const id = plan.items[index]?.question.passage;
  const gaps = id ? gapsOf(plan.passages?.find(p => p.id === id)?.text) : [];
  return gaps.map((n): SheetGap => {
    const at = plan.items.findIndex(it => it.question.passage === id && it.question.gap === n);
    if (at < 0) return { n, state: 'given', word: plan.gaps?.[id!]?.[n] ?? '' };
    const q = plan.items[at]!.question;
    const word = !answers.has(at) ? '' : plan.mode === 'exam' ? wordOf(q, answers.get(at)) : gapWord(q);
    return { n, state: at === index ? 'now' : answers.has(at) ? 'done' : 'open', word };
  });
}

/** The text of a passage with its gaps written: their word, or `blank` where there is none to show. */
export function sheetText(p: Pick<Passage, 'text'>, sheet: readonly SheetGap[] = [], blank = '…'): string {
  return p.text.replace(GAP, (_, n: string) => sheet.find(g => g.n === Number(n))?.word || blank);
}

/** One line of a chat: who says it and what (null: not `Name: words`). */
export function chatLine(line: string): { who: string; text: string } | null {
  const m = /^\s*(\p{L}[\p{L} .'’-]{0,23}):\s*(\S.*?)\s*$/u.exec(line);
  return m ? { who: m[1]!.trim(), text: m[2]! } : null;
}
