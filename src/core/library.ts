/**
 * Biblioteca Mágica (docs/GAME_DESIGN.md): the child reads short illustrated stories.
 *
 *  - Finishing a story pays once by its level; re-reading pays a little, a few times a day.
 *  - Some stories are `wild`: the book flew away and must be caught on the island (one a day)
 *    before it can be read.
 *  - Reading every story of a shelf pays the shelf's prize once.
 */
import { CONFIG } from './config';
import { fail, ok, type Ctx, type Result } from './ctx';
import type { Catalogs, ShelfMeta, StoryMeta } from '../data/schema';
import type { DayKey, ItemId, LibraryState, Profile, ProfileId, Reward, SaveFile } from './types';
import { bumpStat, getProfile, owned } from './common';
import { grantReward } from './economy';
import { islandEvent, wildBook } from './quests';

export { wildBook };

const has = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);

export const STORIES_STAT = 'stories';

export function storyOf(data: Catalogs, id: string): StoryMeta | null {
  return data.library?.stories.find(s => s.id === id) ?? null;
}

/** The shelf a story lives on. */
export function shelfOf(data: Catalogs, id: string): ShelfMeta | null {
  const story = storyOf(data, id);
  return (story && data.library?.shelves.find(s => s.id === story.shelf)) || null;
}

export const newLibraryState = (): LibraryState => ({ read: {}, caught: [], caughtDay: null, prizes: [], again: null });

export const timesRead = (p: Profile, id: string): number => (p.library && has(p.library.read, id) ? p.library.read[id].n : 0);

/** On the shelf: every story but a wild one that was neither caught nor read. */
export function storyOpen(p: Profile, data: Catalogs, id: string): boolean {
  const story = storyOf(data, id);
  return !!story && (!story.wild || timesRead(p, id) > 0 || !!p.library?.caught.includes(id));
}

/** What finishing `story` on `day` pays, without the perfect bonus (empty: read again already today). */
export function payFor(p: Profile, story: StoryMeta, day: DayKey): Reward {
  const C = CONFIG.library;
  if (timesRead(p, story.id) === 0) return { ...C.first[story.level] };
  const again = p.library?.again;
  const paid = again && again.day === day ? again.ids : [];
  return paid.includes(story.id) || paid.length >= C.againPerDay ? {} : { ...C.again };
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
 * is still flying around) and `invalid` (`right`/`of` are not a possible quiz result).
 */
export function finishStory(save: SaveFile, ctx: Ctx, profileId: ProfileId, id: string, right: number, of: number): Result<StoryResult> {
  const C = CONFIG.library;
  const p = getProfile(save, profileId);
  const story = storyOf(ctx.data, id);
  if (!p || !story) return fail('not_found');
  if (!storyOpen(p, ctx.data, id)) return fail('locked');
  if (!Number.isInteger(right) || !Number.isInteger(of) || right < 0 || right > of || of > C.maxQuestions) return fail('invalid');

  const first = timesRead(p, id) === 0;
  const perfect = of > 0 && right === of;
  const reward = payFor(p, story, ctx.day);
  if (first && perfect) reward.pearls = (reward.pearls ?? 0) + C.perfect.pearls;

  const st = p.library ?? (p.library = newLibraryState());
  if (!first && reward.pearls) {
    if (st.again?.day !== ctx.day) st.again = { day: ctx.day, ids: [] };
    st.again.ids.push(id);
  }
  const times = Math.min(C.maxCount, timesRead(p, id) + 1);
  st.read[id] = { n: times, last: ctx.day, right, of };

  const shelf = shelfOf(ctx.data, id);
  let shelfDone: string | null = null;
  let prize: ItemId | null = null;
  if (shelf && !st.prizes.includes(shelf.id) && ctx.data.library!.stories.every(s => s.shelf !== shelf.id || timesRead(p, s.id) > 0)) {
    shelfDone = shelf.id;
    st.prizes.push(shelf.id);
    if (has(ctx.data.items, shelf.prize) && owned(p, shelf.prize) <= 0) { prize = shelf.prize; reward.items = [{ item: prize, qty: 1 }]; }
    reward.boxes = C.shelfBoxes.slice();
  }

  const granted = grantReward(save, ctx, p.id, reward, 'friend', story.title);
  bumpStat(p, STORIES_STAT);
  islandEvent(save, ctx, p.id, { type: 'story', story: id });
  return ok({ story: id, first, times, perfect, reward: granted.ok ? granted.value : reward, shelfDone, prize });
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
