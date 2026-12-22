/**
 * El secreto del Faro (docs/GAME_DESIGN.md): the story in chapters that goes through every island and
 * every activity. The text is data (`ctx.data.campaign`), the saved numbers are in ./campaignStep.ts.
 *
 *  - A chapter opens when the one before is finished, the islands it goes to are open for the player and
 *    it has its light: `CONFIG.campaign.light` quests since the last chapter ended, counted as the egg
 *    counts them (what waits for a grown-up counts at once, a whole day finished is enough), and always
 *    when nothing is left to do today. The first one needs no light.
 *  - A step is something to do and the scene that follows. Reaching the goal is saved (`met`); only the
 *    scene seen to its end closes the step, so an app closed in the middle plays it again and nothing is
 *    given twice.
 *  - No step ever waits for tomorrow, and what a step needs is given again if the player no longer has it.
 */
import { CONFIG } from './config';
import { fail, ok, type Ctx, type Result } from './ctx';
import type { AfterLine, Beat, Catalogs, Chapter, Clue, LightId, Place, SparkId, StepDoor, StoryGoal } from '../data/schema';
import type { DayKey, GameEvent, IslandId, Profile, ProfileId, Reward, SaveFile, Vec2 } from './types';
import { addItem, getProfile, itemDef, owned } from './common';
import { grantReward } from './economy';
import { wholeDaySince } from './pet';
import { recipeReady } from './potions';
import { dayStatusOf, QUESTS_DONE_STAT } from './quests';
import { placedCount } from './room';
import { islandViews } from './world';
import { addDays, diffDays } from './util/time';
import { CAMP, goalHave, goalNeed, openGoal, stat, storyAt, storyKit, type StoryAt } from './campaignStep';

export { storyAt, storyWants, type StoryAt } from './campaignStep';

const EPOCH: DayKey = '2000-01-01';
/** Days since the last chapter ended (0 the same day, and with a clock that went back). */
const daysSince = (p: Profile, today: DayKey): number => Math.max(0, diffDays(EPOCH, today) - stat(p, CAMP.day));

// ───────────── opening a chapter ─────────────

export interface StoryLight { have: number; need: number }

/** The light the next chapter has got, or null when it needs none (the first one). */
export function storyLight(p: Profile, at: StoryAt): StoryLight | null {
  if (at.ch === 0) return null;
  const need = CONFIG.campaign.light;
  const today = dayStatusOf(p, p.day.day);
  const enough = today.neededOpen === 0 || wholeDaySince(p, addDays(EPOCH, stat(p, CAMP.day)));
  return { have: enough ? need : Math.min(need, Math.max(0, lit(p) - stat(p, CAMP.from))), need };
}
/** Quests that count for the light: done, or waiting for a grown-up (so the same one never counts for two chapters). */
const lit = (p: Profile): number => stat(p, QUESTS_DONE_STAT) + p.day.quests.filter(q => q.status === 'pending').length;

/** The island that still keeps a chapter closed (the one that asks for most stars), or null. */
function closedIsland(save: SaveFile, ctx: Ctx, pid: ProfileId, c: Chapter): { id: IslandId; name: string; stars: number } | null {
  const ids = new Set([c.island, ...c.steps.flatMap(s => s.island ?? [])]);
  const shut = islandViews(save, ctx, pid).filter(v => ids.has(v.id) && v.state !== 'open').sort((a, b) => b.stars - a.stars)[0];
  return shut ? { id: shut.id, name: shut.name, stars: shut.stars } : null;
}

export type StoryState = 'going' | 'ready' | 'light' | 'island' | 'over';

/** What the story waits for now. */
function stateOf(save: SaveFile, ctx: Ctx, p: Profile, at: StoryAt): StoryState {
  if (!at.chapter) return 'over';
  if (at.on) return 'going';
  if (closedIsland(save, ctx, p.id, at.chapter)) return 'island';
  const light = storyLight(p, at);
  return light && light.have < light.need ? 'light' : 'ready';
}

/** Lumi told how it starts: the chapter begins with its first step. */
export function startChapter(save: SaveFile, ctx: Ctx, pid: ProfileId): Result<{ chapter: number }> {
  const p = getProfile(save, pid);
  const at = p && storyAt(ctx.data, p);
  if (!p || !at) return fail('not_found');
  const state = stateOf(save, ctx, p, at);
  if (state === 'over' || state === 'going') return fail('already_done');
  if (state !== 'ready') return fail('locked');
  p.stats[CAMP.on] = 1;
  beginStep(save, ctx, p, at.chapter!, 0);
  return ok({ chapter: at.ch });
}

// ───────────── steps ─────────────

function beginStep(save: SaveFile, ctx: Ctx, p: Profile, chapter: Chapter, i: number): void {
  const step = chapter.steps[i]!;
  p.stats[CAMP.step] = i;
  p.stats[CAMP.n] = 0;
  p.stats[CAMP.met] = 0;
  p.stats[CAMP.from] = step.goal.type === 'count' ? stat(p, step.goal.stat) : 0;
  if (step.start) grantReward(save, ctx, p.id, step.start, 'other', chapter.title, { silent: true });
  settleStory(save, ctx, p);
}

/**
 * Looks at the step after anything the player did: what may be true already when it begins (the hat is
 * on, the lamp is in the house) or is counted somewhere else, and what it needs and is no longer there.
 */
export function settleStory(save: SaveFile, ctx: Ctx, p: Profile): void {
  const g = openGoal(ctx.data, p);
  if (!g) return;
  if (g.type === 'wear' || g.type === 'decorate') {
    if (owned(p, g.item) <= 0 && itemDef(ctx, g.item)) addItem(ctx, p, g.item);
    const there = g.type === 'wear' ? Object.values(p.outfit).includes(g.item)
      : placedCount(p.world.room, g.item) + (p.world.garden ? placedCount(p.world.garden, g.item) : 0) > 0;
    if (there) p.stats[CAMP.met] = 1;
  } else if (g.type === 'count') {
    if (stat(p, CAMP.from) > stat(p, g.stat)) p.stats[CAMP.from] = stat(p, g.stat);
    if (goalHave(p, g, false) >= goalNeed(g)) p.stats[CAMP.met] = 1;
  } else if (g.type === 'event' && g.event === 'brew' && !canBrew(ctx.data, p)) {
    const items = storyKit(ctx.data, p).map(x => ({ item: x.item, qty: x.qty - owned(p, x.item) })).filter(x => x.qty > 0);
    if (items.length) grantReward(save, ctx, p.id, { items }, 'other', storyAt(ctx.data, p)!.chapter!.title, { silent: true });
  }
}

const canBrew = (data: Catalogs, p: Profile): boolean => !!data.potions?.recipes.some(r => recipeReady(p, data, r));

/** The goals only the island sees: the app says when they are reached. */
export type StoryReach = Extract<StoryGoal['type'], 'meet' | 'go' | 'home' | 'still' | 'follow' | 'catch'>;

export function storyReach(save: SaveFile, ctx: Ctx, pid: ProfileId, what: StoryReach): Result {
  const p = getProfile(save, pid);
  if (!p) return fail('not_found');
  if (openGoal(ctx.data, p)?.type !== what) return fail('invalid');
  p.stats[CAMP.met] = 1;
  return ok(undefined);
}

/** Picked up the thing number `i` of a `find` step. */
export function storyPick(save: SaveFile, ctx: Ctx, pid: ProfileId, i: number): Result<{ have: number; need: number }> {
  const p = getProfile(save, pid);
  if (!p) return fail('not_found');
  const g = openGoal(ctx.data, p);
  if (g?.type !== 'find' || !Number.isInteger(i) || i < 0 || i >= g.at.length) return fail('invalid');
  const had = stat(p, CAMP.n);
  if (had & (1 << i)) return fail('already_done');
  p.stats[CAMP.n] = had | (1 << i);
  const have = goalHave(p, g, false), need = goalNeed(g);
  if (have >= need) p.stats[CAMP.met] = 1;
  return ok({ have, need });
}

/**
 * The scene of a step was seen to its end: gives what it gives and begins the next step, or ends the
 * chapter and pays it. `at` says which scene, so one told twice (a double tap) changes nothing.
 */
export function sceneSeen(save: SaveFile, ctx: Ctx, pid: ProfileId, at: { chapter: number; step: number }): Result<{ ended: boolean }> {
  const p = getProfile(save, pid);
  const now = p && storyAt(ctx.data, p);
  if (!p || !now) return fail('not_found');
  if (!now.step || now.ch !== at?.chapter || now.st !== at.step) return fail('already_done');
  if (!now.met) return fail('not_ready');
  const chapter = now.chapter!;
  if (now.step.gift) grantReward(save, ctx, p.id, now.step.gift, 'other', chapter.title, { silent: true });
  if (now.st + 1 < chapter.steps.length) {
    beginStep(save, ctx, p, chapter, now.st + 1);
    return ok({ ended: false });
  }
  p.stats[CAMP.chapter] = now.ch + 1;
  for (const k of [CAMP.step, CAMP.on, CAMP.n, CAMP.met]) p.stats[k] = 0;
  p.stats[CAMP.from] = lit(p);
  p.stats[CAMP.day] = diffDays(EPOCH, ctx.day);
  // the chapter is told first, and then what its prize brings (a new level)
  const after: GameEvent[] = [];
  const paid = grantReward(save, { ...ctx, emit: e => after.push(e) }, p.id, chapter.reward, 'other', chapter.title, { silent: true });
  ctx.emit({ type: 'story_chapter', profile: p.id, chapter: now.ch, reward: paid.ok ? paid.value : {} });
  after.forEach(ctx.emit);
  return ok({ ended: true });
}

// ───────────── what it looks like now ─────────────

/** The ids of the clues said in some lines (answers included), in order. */
export function cluesIn(beats: readonly Beat[]): string[] {
  return beats.flatMap(b => 'ask' in b ? b.options.flatMap(o => cluesIn(o.reply)) : 'clue' in b && b.clue ? [b.clue] : []);
}

export interface StoryNow {
  state: StoryState;
  /** The chapter going on or to come: its place in the story, and its title. */
  chapter: number;
  title: string;
  /** The step (its place in the chapter) and what to do; '' while no chapter is open. */
  step: number;
  todo: string;
  goal: StoryGoal['type'] | null;
  have: number;
  need: number;
  /** The goal was reached: the scene waits to be seen. */
  scene: boolean;
  /** Where to go for it (null when it is done in a screen: `door`, or between chapters). */
  island: IslandId;
  place: Place | null;
  door: StepDoor | null;
  /** The colours at home, in the order of the rainbow. */
  lamp: boolean[];
  /** The Faro shines again and Bruma lives there: true from the end of chapter `lit` on, whatever is still to be told. */
  lit: boolean;
  /** The one nobody sees is home too. */
  hidden: boolean;
  /** Who goes along with the player now. */
  along: LightId | null;
  /** Where the guest of the chapter goes about unseen, on its island (null = she does not). */
  haunts: Vec2[] | null;
}

const lampOf = (at: StoryAt): boolean[] => at.story.sparks.map(s => at.story.chapters.slice(0, at.ch).some(c => c.spark === s.id));

export function storyNow(save: SaveFile, ctx: Ctx, pid: ProfileId): StoryNow | null {
  const p = getProfile(save, pid);
  const at = p && storyAt(ctx.data, p);
  if (!p || !at) return null;
  const { step, chapter } = at;
  return {
    state: stateOf(save, ctx, p, at),
    chapter: at.ch, title: chapter?.title ?? at.story.title, step: at.st,
    todo: step?.todo ?? '', goal: step?.goal.type ?? null,
    have: step ? goalHave(p, step.goal, at.met) : 0, need: step ? goalNeed(step.goal) : 0,
    scene: at.met,
    island: step?.island ?? chapter?.island ?? at.story.chapters[0]!.island,
    place: step?.place ?? null, door: step?.door ?? null,
    lamp: lampOf(at), lit: at.ch >= at.story.lit, hidden: at.story.chapters.slice(0, at.ch).some(c => c.guest),
    along: step?.goal.type === 'home' ? chapter!.spark ?? chapter!.guest ?? 'bruma' : null,
    haunts: at.on && chapter!.haunts && at.st < chapter!.haunts.steps ? chapter!.haunts.at : null,
  };
}

/** The things of a `find` step still lying there (their place in the list); empty on any other step. */
export function thingsLeft(data: Catalogs, p: Profile): number[] {
  const g = openGoal(data, p);
  if (g?.type !== 'find') return [];
  const n = stat(p, CAMP.n);
  return g.at.map((_, i) => i).filter(i => !(n & (1 << i)));
}

export interface ChapterView {
  id: string;
  number: number;
  /** `hidden`: after the next one. Its title is '???', and nothing else is told. */
  state: 'done' | StoryState | 'hidden';
  title: string;
  teaser: string;
  /** What the notebook says of it once finished; '' before. */
  recap: string;
  spark: SparkId | null;
  /** Only what is done and what comes now: the rest would tell too much. */
  steps: { todo: string; done: boolean }[];
  stepsLeft: number;
}

export interface StoryBook {
  title: string;
  now: StoryNow;
  chapters: ChapterView[];
  clues: Clue[];
  /** What the next chapter waits for. */
  light: StoryLight | null;
  island: { name: string; stars: number; missing: number } | null;
}

export function storyBook(save: SaveFile, ctx: Ctx, pid: ProfileId): StoryBook | null {
  const p = getProfile(save, pid);
  const at = p && storyAt(ctx.data, p);
  const now = storyNow(save, ctx, pid);
  if (!p || !at || !now) return null;
  const shut = at.chapter && !at.on ? closedIsland(save, ctx, pid, at.chapter) : null;
  const found = new Set(at.chapter ? at.chapter.steps.slice(0, at.st).flatMap(s => cluesIn(s.scene)) : []);
  return {
    title: at.story.title,
    now,
    chapters: at.story.chapters.map((c, i): ChapterView => {
      const state = i < at.ch ? 'done' : i === at.ch ? now.state : 'hidden';
      if (state === 'hidden') return { id: c.id, number: i + 1, state, title: '???', teaser: '', recap: '', spark: null, steps: [], stepsLeft: 0 };
      const steps = state === 'going' ? c.steps.slice(0, at.st + 1).map((s, k) => ({ todo: s.todo, done: k < at.st })) : [];
      return {
        id: c.id, number: i + 1, state, title: c.title, teaser: c.teaser, recap: state === 'done' ? c.recap : '',
        spark: state === 'done' ? c.spark ?? null : null, steps, stepsLeft: state === 'going' ? c.steps.length - steps.length : 0,
      };
    }),
    clues: at.story.chapters.flatMap((c, i) => c.clues.filter(x => i < at.ch || (i === at.ch && found.has(x.id)))),
    light: at.chapter && !at.on ? storyLight(p, at) : null,
    island: shut ? { name: shut.name, stars: shut.stars, missing: Math.max(0, shut.stars - p.wallet.stars) } : null,
  };
}

/** What is said at the Faro today, once Bruma lives there: a line a day, in order, round and round; the newest ones first when all is told. */
export function faroLine(data: Catalogs, p: Profile, today: DayKey): AfterLine | null {
  const at = storyAt(data, p);
  if (!at || at.ch < at.story.lit) return null;
  const old = at.story.after.map((say): AfterLine => ({ who: 'bruma', say })), all = at.chapter ? old : [...at.story.last, ...old];
  return all[daysSince(p, today) % Math.max(1, all.length)] ?? null;
}
