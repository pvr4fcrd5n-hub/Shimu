/**
 * Biblioteca Mágica (docs/GAME_DESIGN.md): the child reads short illustrated stories.
 *
 *  - Finishing a story pays once by its level; re-reading pays a little, a few times a day.
 *  - Some stories are `wild`: the book flew away and must be caught on the island (one a day)
 *    before it can be read.
 *  - A story in chapters keeps a mark: the page, and the chapters finished, each paid once.
 *  - Reading every story of a shelf pays the shelf's prize once.
 *  - Films (shelves with `film`) are not stories here: src/core/cinema.ts.
 */
import { CONFIG } from './config';
import { fail, ok, type Ctx, type Result } from './ctx';
import type { Catalogs, ShelfMeta, StoryMeta } from '../data/schema';
import type { DayKey, ItemId, LibraryState, Profile, ProfileId, Reward, SaveFile } from './types';
import { bumpStat, getProfile, owned } from './common';
import { grantReward } from './economy';
import { isFilm, islandEvent, wildBook } from './quests';

export { wildBook };

const has = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);

export const STORIES_STAT = 'stories';

/** A story of the library (never a film). */
export function storyOf(data: Catalogs, id: string): StoryMeta | null {
  return data.library?.stories.find(s => s.id === id && !isFilm(data, s)) ?? null;
}

/** The shelf a story lives on. */
export function shelfOf(data: Catalogs, id: string): ShelfMeta | null {
  const story = storyOf(data, id);
  return (story && data.library?.shelves.find(s => s.id === story.shelf)) || null;
}

export const newLibraryState = (): LibraryState => ({ read: {}, caught: [], caughtDay: null, prizes: [], again: null, marks: {}, premiere: null, rewatched: null });

/** Chapters finished in the reading left halfway (0 without a mark). */
export const chaptersDone = (p: Profile, id: string): number => (p.library && has(p.library.marks, id) ? p.library.marks[id].done : 0);
export const timesRead = (p: Profile, id: string): number => (p.library && has(p.library.read, id) ? p.library.read[id].n : 0);

/** On the shelf: every story but a wild one that was neither caught nor read. */
export function storyOpen(p: Profile, data: Catalogs, id: string): boolean {
  const story = storyOf(data, id);
  return !!story && (!story.wild || timesRead(p, id) > 0 || !!p.library?.caught.includes(id));
}

/** What was paid again on one day: stories (`again`) or films (`rewatched`). */
type PaidAgain = LibraryState['again'];
const paidOn = (a: PaidAgain | undefined, day: DayKey): string[] => (a && a.day === day ? a.ids : []);
/** Finishing `id` once more on `day` still pays: not paid yet today, and fewer than `perDay` were. */
export const paysAgain = (a: PaidAgain | undefined, day: DayKey, id: string, perDay: number): boolean => {
  const paid = paidOn(a, day);
  return !paid.includes(id) && paid.length < perDay;
};
export const noteAgain = (a: PaidAgain, day: DayKey, id: string): NonNullable<PaidAgain> => ({ day, ids: [...paidOn(a, day), id] });

/** `right` of `of` is a possible quiz result. */
export const quizOk = (right: number, of: number): boolean =>
  Number.isInteger(right) && Number.isInteger(of) && right >= 0 && right <= of && of <= CONFIG.library.maxQuestions;

/** What finishing `story` on `day` pays, without the perfect bonus (empty: read again already today). */
export function payFor(p: Profile, story: StoryMeta, day: DayKey): Reward {
  const C = CONFIG.library;
  if (timesRead(p, story.id) === 0) return { ...C.first[story.level] };
  return paysAgain(p.library?.again, day, story.id, C.againPerDay) ? { ...C.again } : {};
}

/** The shelf finished just now, if any: its prize (once) and its box are added to `reward`. */
export function shelfPrize(p: Profile, data: Catalogs, shelfId: string, reward: Reward): { shelfDone: string | null; prize: ItemId | null } {
  const shelf = data.library?.shelves.find(s => s.id === shelfId), st = p.library;
  if (!shelf || !st || st.prizes.includes(shelf.id) || !data.library!.stories.every(s => s.shelf !== shelf.id || timesRead(p, s.id) > 0)) return { shelfDone: null, prize: null };
  st.prizes.push(shelf.id);
  const prize = has(data.items, shelf.prize) && owned(p, shelf.prize) <= 0 ? shelf.prize : null;
  if (prize) reward.items = [{ item: prize, qty: 1 }];
  reward.boxes = CONFIG.library.shelfBoxes.slice();
  return { shelfDone: shelf.id, prize };
}

export interface StoryResult {
  story: string;
  /** First time it was finished. */
  first: boolean;
  /** Times finished, this one included. */
  times: number;
  /** Every question right at the first try (the bonus is only paid the first time). */
  perfect: boolean;
  /** What was really granted. */
  reward: Reward;
  /** The shelf this reading completed: its prize was paid now. */
  shelfDone: string | null;
  /** The prize item given now (null when none, already owned or not in the catalog: then only the box). */
  prize: ItemId | null;
}

/**
 * A story was read to the end. Fails with `not_found` (unknown player or story), `locked` (the book
 * is still flying around) and `invalid` (`right`/`of` are not a possible quiz result, or the first
 * reading of a story in chapters has not come to its last one).
 */
export function finishStory(save: SaveFile, ctx: Ctx, profileId: ProfileId, id: string, right: number, of: number): Result<StoryResult> {
  const C = CONFIG.library;
  const p = getProfile(save, profileId);
  const story = storyOf(ctx.data, id);
  if (!p || !story) return fail('not_found');
  if (!storyOpen(p, ctx.data, id)) return fail('locked');
  const first = timesRead(p, id) === 0;
  if (!quizOk(right, of) || (first && chaptersDone(p, id) < (story.parts ?? 0) - 1)) return fail('invalid');

  const perfect = of > 0 && right === of;
  const reward = payFor(p, story, ctx.day);
  if (first && perfect) reward.pearls = (reward.pearls ?? 0) + C.perfect.pearls;

  const st = p.library ?? (p.library = newLibraryState());
  if (!first && reward.pearls) st.again = noteAgain(st.again, ctx.day, id);
  const times = Math.min(C.maxCount, timesRead(p, id) + 1);
  st.read[id] = { n: times, last: ctx.day, right, of };
  delete st.marks[id];

  const { shelfDone, prize } = shelfPrize(p, ctx.data, story.shelf, reward);

  const granted = grantReward(save, ctx, p.id, reward, 'friend', story.title);
  bumpStat(p, STORIES_STAT);
  islandEvent(save, ctx, p.id, { type: 'story', story: id });
  return ok({ story: id, first, times, perfect, reward: granted.ok ? granted.value : reward, shelfDone, prize });
}

export interface MarkResult {
  story: string;
  /** Page to go on from. */
  page: number;
  /** Chapters finished so far, in this reading or an earlier one that was started over. */
  done: number;
  /** What the chapter just finished paid (empty: none, or read before). */
  reward: Reward;
}

/**
 * Where the player is in a story with chapters: on `page`, with `chapter` chapters finished in this
 * reading. The first time a chapter is finished in the first reading, it pays (once, even if the story is
 * started over); the last chapter is finished with `finishStory`. Fails with `not_found`, `locked` and
 * `invalid`: a story without chapters (it is read in one go and has no mark), a chapter skipped, the
 * last one, or numbers that cannot be.
 */
export function markStory(
  save: SaveFile, ctx: Ctx, profileId: ProfileId, id: string, at: { page: number; chapter: number; right: number; of: number },
): Result<MarkResult> {
  const C = CONFIG.library;
  const p = getProfile(save, profileId);
  const story = storyOf(ctx.data, id);
  if (!p || !story) return fail('not_found');
  if (!storyOpen(p, ctx.data, id)) return fail('locked');
  const whole = (n: number, min: number, max: number): boolean => Number.isInteger(n) && n >= min && n <= max;
  const before = chaptersDone(p, id);
  if (!whole(at.page, 1, C.maxPages) || !whole(at.chapter, 0, Math.min((story.parts ?? 0) - 1, before + 1)) || !quizOk(at.right, at.of)) return fail('invalid');
  const st = p.library ?? (p.library = newLibraryState());
  const done = Math.max(before, at.chapter);
  st.marks[id] = { page: at.page, done, right: at.right, of: at.of };
  let reward: Reward = {};
  if (done > before && timesRead(p, id) === 0) {
    const granted = grantReward(save, ctx, p.id, { ...C.chapter }, 'friend', story.title);
    reward = granted.ok ? granted.value : {};
  }
  return ok({ story: id, page: at.page, done, reward });
}

export interface CatchBookResult { story: string; reward: Reward }

/** Catch today's runaway book (`locked` for any other one): it moves to the shelf. */
export function catchBook(save: SaveFile, ctx: Ctx, profileId: ProfileId, id: string): Result<CatchBookResult> {
  const p = getProfile(save, profileId);
  const story = storyOf(ctx.data, id);
  if (!p || !story) return fail('not_found');
  if (wildBook(p, ctx.data, ctx.day)?.id !== id) return fail('locked');

  const st = p.library!; // a book only flies once a story was finished
  st.caught.push(id);
  st.caughtDay = ctx.day;
  const reward: Reward = { ...CONFIG.library.caught };
  const granted = grantReward(save, ctx, p.id, reward, 'friend', story.title);
  islandEvent(save, ctx, p.id, { type: 'book', story: id });
  return ok({ story: id, reward: granted.ok ? granted.value : reward });
}
