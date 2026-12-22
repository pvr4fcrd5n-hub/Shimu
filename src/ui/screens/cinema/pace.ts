/** How a film goes on by itself, and what the ticket card shows. Pure: tests/ui/cinema.test.ts. */
import type { CinemaInfo } from '../../../core/selectors';

/** Enough time to read a caption: four seconds at least, and a little for each word. */
export const READ_MIN_MS = 4000, WORD_MS = 420;
/** The picture stays this long after the voice. */
export const REST_MS = 900;
/** A voice cannot say a word in less than this: if it "ended" sooner, there was no voice. */
const VOICE_WORD_MS = 90;
/** A voice that has not ended after this long never will. */
const GIVE_UP_X = 2.6, GIVE_UP_MS = 5000;

export const wordCount = (text: string): number => (text.match(/[\p{L}\p{N}]+/gu) ?? []).length;
export const readMs = (text: string): number => Math.max(READ_MIN_MS, wordCount(text) * WORD_MS);
/** When to go on without the voice's word that it ended. */
export const giveUpMs = (text: string): number => Math.round(readMs(text) * GIVE_UP_X) + GIVE_UP_MS;

/**
 * How long this scene still stays, once the voice says that it ended `elapsed` ms after it began (or once
 * the reading time is over: `voice` false). A voice that never sounded leaves the whole reading time.
 */
export function stayMs(text: string, elapsed: number, voice: boolean): number {
  const heard = voice && elapsed >= Math.max(500, wordCount(text) * VOICE_WORD_MS);
  return heard ? REST_MS : Math.max(0, readMs(text) - elapsed);
}

/** One hole of the ticket card: `new` was punched just now. */
export interface Hole { id: string; title: string; state: 'seen' | 'new' | 'today' | 'later' }
/** The card's holes in the order of the programme; `punched` = the film that just ended for the first time. */
export function holes(info: Pick<CinemaInfo, 'films'>, punched: string | null = null): Hole[] {
  return info.films.map(f => ({ id: f.id, title: f.title, state: f.state === 'seen' && f.id === punched ? 'new' : f.state }));
}
/** The film the next premiere will be when there is none today; null when all were seen. */
export const nextFilm = (info: Pick<CinemaInfo, 'films' | 'today'>): string | null => (info.today ? null : info.films.find(f => f.state === 'later')?.id ?? null);
