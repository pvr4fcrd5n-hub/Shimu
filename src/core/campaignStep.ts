/**
 * El secreto del Faro: where a player is in the story, and the step they are on (core/campaign.ts has
 * the rest). Apart from it because what happens on the island (core/quests.ts, world.ts, potions.ts)
 * counts for the story, and the story reads the quests.
 *
 * Saved as plain numbers in `Profile.stats`, so an older version of the game keeps them without knowing
 * what they are. Whatever is missing or damaged reads as 0, and as a place the story really has.
 */
import type { Campaign, Catalogs, Chapter, Step, StoryGoal } from '../data/schema';
import type { ItemId, Profile } from './types';

export const CAMP = {
  /** Chapters finished; steps finished in the one going on; 1 once that one was begun. */
  chapter: 'camp:ch', step: 'camp:st', on: 'camp:on',
  /** How far the step is (a bit per thing found); 1 when it is done and its scene is still to be seen. */
  n: 'camp:n', met: 'camp:met',
  /** What the step counts from; between chapters, the quests done or waiting for a grown-up when the last one ended. */
  from: 'camp:from',
  /** The day the last chapter ended, as a number. */
  day: 'camp:day',
} as const;

/** A counter of the player: never negative, never half a step. */
export function stat(p: Profile, key: string): number {
  const v = p.stats[key];
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
}

export interface StoryAt {
  story: Campaign;
  /** Chapters finished (the index of the one that comes now). */
  ch: number;
  /** The chapter going on or to come; null once the story is over. */
  chapter: Chapter | null;
  /** It was begun: `step` is the one to do. */
  on: boolean;
  st: number;
  step: Step | null;
  /** The step's goal was reached: its scene waits. */
  met: boolean;
}

export function storyAt(data: Catalogs, p: Profile): StoryAt | null {
  const story = data.campaign;
  if (!story?.chapters.length) return null;
  const ch = Math.min(stat(p, CAMP.chapter), story.chapters.length);
  const chapter = story.chapters[ch] ?? null;
  const on = !!chapter && stat(p, CAMP.on) > 0;
  const st = on ? Math.min(stat(p, CAMP.step), chapter!.steps.length - 1) : 0;
  return { story, ch, chapter, on, st, step: on ? chapter!.steps[st]! : null, met: on && stat(p, CAMP.met) > 0 };
}

const bits = (n: number, of: number): number => {
  let k = 0;
  for (let i = 0; i < of; i++) if (n & (1 << i)) k++;
  return k;
};

/** How many times something has to happen for a goal. */
export function goalNeed(g: StoryGoal): number {
  return g.type === 'find' ? g.at.length : g.type === 'shake' || g.type === 'event' || g.type === 'count' ? Math.max(1, g.n) : 1;
}

/** How far the player is with a goal (whole things, never above what it needs). */
export function goalHave(p: Profile, g: StoryGoal, met: boolean): number {
  const need = goalNeed(g);
  if (met) return need;
  const n = g.type === 'find' ? bits(stat(p, CAMP.n), need)
    : g.type === 'count' ? Math.max(0, stat(p, g.stat) - stat(p, CAMP.from))
    : g.type === 'shake' || g.type === 'event' ? stat(p, CAMP.n) : 0;
  return Math.min(n, need);
}

/** The step open now, if its goal is still to be reached. */
export function openGoal(data: Catalogs, p: Profile): StoryGoal | null {
  const at = storyAt(data, p);
  return at?.step && !at.met ? at.step.goal : null;
}

/** The finds the open `brew` step was given, and gets back when they are gone: Tito never buys those, or they would be pearls without end. */
export function storyKit(data: Catalogs, p: Profile): readonly { item: ItemId; qty: number }[] {
  const g = openGoal(data, p);
  if (g?.type !== 'event' || g.event !== 'brew') return [];
  const at = storyAt(data, p)!;
  return at.chapter!.steps.slice(0, at.st).reverse().find(s => s.gift?.items)?.gift?.items ?? [];
}

const answers = (g: StoryGoal | null, what: string): boolean => !!g && (g.type === 'event' ? g.event === what : g.type === 'shake' && what === 'shake');

/** Does the story wait for this now? */
export const storyWants = (data: Catalogs, p: Profile, what: 'shake' | 'story' | 'film' | 'brew'): boolean => answers(openGoal(data, p), what);

/** Something happened on the island: true when the story was waiting for it. */
export function storyEvent(data: Catalogs, p: Profile, what: string): boolean {
  const g = openGoal(data, p);
  if (!g || !answers(g, what)) return false;
  p.stats[CAMP.n] = stat(p, CAMP.n) + 1;
  if (goalHave(p, g, false) >= goalNeed(g)) p.stats[CAMP.met] = 1;
  return true;
}
