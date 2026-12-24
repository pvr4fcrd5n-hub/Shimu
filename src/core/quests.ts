/**
 * Mi día: daily rollover, life quests (Tareas de hoy), approvals, passes, island quests
 * (Aventuras) driven by world events, study reward plumbing, Día completo and the Regalo del día.
 */
import { CONFIG } from './config';
import { fail, ok, okVoid, type Ctx, type Result } from './ctx';
import type {
  DayKey, IslandGoal, IslandQuest, ItemId, LifeQuest, Ms, NpcId, OutfitSlot, PackId, Profile, ProfileId, Quest, QuestId,
  QuestStatus, Reward, SaveFile, SessionResult, StudyQuest, SubjectId, TaskDef,
} from './types';
import type { Catalogs, IslandQuestTemplate, StoryMeta } from '../data/schema';
import { BOOST_ID, BOOST_NEXT_STAT, bumpStat, CLOCK_BEHIND_FLAG, clone, getProfile, isBoostQuest, summaryFor, syncDaySummary, wornKey } from './common';
import { grantReward } from './economy';
import { storyEvent } from './campaignStep';
import { emptyDay } from './save/defaults';
import { grapesLetters } from './grapes';
import { roscaLetters } from './rosca';
import { startNowKey } from './learning/wait';
import { boostCount, boostWish, cleanBoost, cleanBoostLessons } from './learning/boost';
import { answeredOn } from './learning/session';
import { ensureStarterGarden, ensureStarterRoom } from './home';
import { ctxFor } from './cloud/state';
import { arriveLetters } from './arrive';
import { scheduledTasks, settleMissedDays, touchStreak } from './streak';
import { createRng, seedFrom } from './util/rng';
import { addDays, dayKey, diffDays, inSeason, isDayKey } from './util/time';

// ───────────── building blocks ─────────────

const TIME_RANK: Record<string, number> = { manana: 0, tarde: 1, noche: 2 };
const timeRank = (t: TaskDef): number => (t.timeOfDay ? TIME_RANK[t.timeOfDay] ?? 3 : 3);

export function sortTasks(tasks: TaskDef[]): TaskDef[] {
  return tasks.slice().sort((a, b) => timeRank(a) - timeRank(b) || a.createdAt - b.createdAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export function lifeReward(effort: 1 | 2 | 3): Reward {
  const r = CONFIG.lifeReward[effort] ?? CONFIG.lifeReward[1];
  return { pearls: r.pearls, stars: r.stars, xp: r.xp };
}

export const lifeQuestId = (day: DayKey, taskId: string): QuestId => `${day}:life:${taskId}`;

export function lifeQuestFromTask(t: TaskDef, day: DayKey, order: number): LifeQuest {
  return {
    id: lifeQuestId(day, t.id),
    day,
    kind: 'life',
    title: t.title,
    ...(t.note ? { subtitle: t.note } : {}),
    icon: t.icon,
    status: 'open',
    reward: lifeReward(t.effort),
    order,
    taskId: t.id,
    category: t.category,
    effort: t.effort,
    needsApproval: t.needsApproval,
    ...(t.source === 'self' ? { self: true as const } : {}),
  };
}

export function islandQuestCount(level: number): number {
  const c = CONFIG.islandQuest;
  return level >= c.boostLevel ? c.perDayBoosted : c.perDay;
}

export function islandQuestReward(npc?: NpcId): Reward {
  const c = CONFIG.islandQuest;
  return { pearls: c.pearls, xp: c.xp, ...(npc ? { friendship: { npc, points: c.friendship } } : {}) };
}

/**
 * Aventuras about Mi casita (docs/GAME_DESIGN.md §8b): the goals `decorate` (put any piece of
 * furniture in your room, placeFurniture) and `visit_home` (visit a sibling's casita, visitSibling;
 * only offered when there is a sibling) are part of `IslandGoal`. The aliases stay for old imports.
 */
export type RoomGoal = Extract<IslandGoal, { type: 'decorate' | 'visit_home' }>;
export type AnyIslandGoal = IslandGoal;

function goalTarget(t: IslandQuestTemplate): number {
  const g = t.goal;
  switch (g.type) {
    case 'collect': case 'water': case 'shake': case 'brew': case 'story': case 'book': case 'film': return Math.max(1, Math.floor(g.count));
    case 'talk': return Math.max(1, g.npcs.length);
    default: return 1;
  }
}

function islandOpenFor(ctx: Ctx, p: Profile, island: string, day: DayKey): boolean {
  const meta = ctx.data.islands.find(i => i.id === island);
  if (!meta || meta.soon) return false;
  if (meta.season && !inSeason(day, meta.season)) return false;
  return p.islands.unlocked.includes(island);
}

// ───────────── outfit pieces worn before ("estrena algo nuevo") ─────────────

export { wornKey };

export function hasWorn(p: Profile, item: ItemId): boolean {
  return (p.stats[wornKey(item)] ?? 0) > 0;
}

/** Remember that a piece was worn. Returns true the first time. */
export function markWorn(p: Profile, item: ItemId): boolean {
  if (hasWorn(p, item)) return false;
  p.stats[wornKey(item)] = 1;
  return true;
}

/** The profile owns an outfit piece (for `slot`, or any slot) it has never worn. */
export function hasUnwornPiece(ctx: Ctx, p: Profile, slot?: OutfitSlot): boolean {
  for (const [id, qty] of Object.entries(p.inventory)) {
    if (qty <= 0 || hasWorn(p, id)) continue;
    const def = Object.prototype.hasOwnProperty.call(ctx.data.items, id) ? ctx.data.items[id] : undefined;
    if (def?.kind === 'outfit' && def.outfit && (!slot || def.outfit.slot === slot)) return true;
  }
  return false;
}

/** Who a photo Aventura asks for can be there: a friend already met, the pet out of its egg, a sibling (Lumi always comes). */
function canPhoto(p: Profile, g: Extract<IslandGoal, { type: 'photo' }>, siblings: boolean): boolean {
  const friends = Object.values(p.friends).filter(f => f.met).length, pet = p.pet?.stage === 'pet';
  switch (g.with) {
    case 'friend': return friends > 0;
    case 'group': return friends + Number(pet) + Number(siblings) + 1 >= CONFIG.photo.group;
    case 'pet': return pet;
    case 'sibling': return siblings;
    default: return true;
  }
}

type PhotoEvent = Extract<IslandWorldEvent, { type: 'photo' }>;
/** The photo that was kept is the one the Aventura asks for. */
function isPhoto(g: Extract<IslandGoal, { type: 'photo' }>, ev: PhotoEvent): boolean {
  const N = CONFIG.photo.night;
  if (g.island && g.island !== ev.island) return false;
  if (g.night && ev.hour < N.from && ev.hour >= N.to) return false;
  switch (g.with) {
    case 'friend': return ev.npcs > 0;
    case 'group': return ev.npcs + ev.siblings + Number(ev.pet) + Number(ev.lumi) >= CONFIG.photo.group;
    case 'pet': return ev.pet;
    case 'sibling': return ev.siblings > 0;
    default: return true;
  }
}

/** The player owns at least one furniture piece, for the room or the garden (a "decorate" Aventura makes sense). */
function hasFurniture(ctx: Ctx, p: Profile): boolean {
  for (const [id, qty] of Object.entries(p.inventory)) {
    if (qty > 0 && Object.prototype.hasOwnProperty.call(ctx.data.items, id) && ctx.data.items[id].kind === 'furniture') return true;
  }
  return false;
}

/**
 * A "brew" Aventura makes sense when the player can brew something now: a recipe whose finds it
 * owns, or at least the book's first page is open (Mora's cauldron is there to be visited).
 * (Kept apart from core/potions to avoid an import cycle: potions feeds events back here.)
 */
function canBrewSomething(ctx: Ctx, p: Profile): boolean {
  const book = ctx.data.potions;
  if (!book || !book.recipes.length) return false;
  const first = book.pages[0];
  return !!first && p.islands.unlocked.includes(first.island);
}

/** A film: a story whose shelf is the cinema's. It is never on the library's shelves. */
export const isFilm = (data: Catalogs, story: StoryMeta): boolean => !!data.library?.shelves.find(s => s.id === story.shelf)?.film;
/** Every film, in catalogue order. */
export const filmsOf = (data: Catalogs): StoryMeta[] => data.library?.stories.filter(s => isFilm(data, s)) ?? [];
const storyRead = (p: Profile, id: string): boolean => !!p.library && Object.prototype.hasOwnProperty.call(p.library.read, id);

/**
 * Today's film: the first one in the catalogue not seen yet, or null (none left, or a new one was
 * already seen today). Here for the same reason as `wildBook`: core/cinema re-exports it.
 */
export function premiereFilm(p: Profile, data: Catalogs, day: DayKey): StoryMeta | null {
  return p.library?.premiere?.day === day ? null : filmsOf(data).find(s => !storyRead(p, s.id)) ?? null;
}

/** How many different films the player can watch on `day`: the ones seen and today's. */
function filmsToWatch(ctx: Ctx, p: Profile, day: DayKey): number {
  return filmsOf(ctx.data).filter(s => storyRead(p, s.id)).length + (premiereFilm(p, ctx.data, day) ? 1 : 0);
}

/**
 * The runaway book flying around today: none before the first finished story (a film is not one), none for the rest of a
 * day one was caught, else the first wild one neither caught nor read.
 * (Lives here to avoid an import cycle: core/library feeds events back here; it re-exports this.)
 */
export function wildBook(p: Profile, data: Catalogs, day: DayKey): StoryMeta | null {
  const st = p.library;
  if (!st || st.caughtDay === day) return null;
  const films = new Set(filmsOf(data).map(s => s.id));
  if (!Object.keys(st.read).some(id => !films.has(id))) return null;
  return data.library?.stories.find(s => s.wild && !films.has(s.id) && !st.caught.includes(s.id) && !storyRead(p, s.id)) ?? null;
}

/**
 * Two goals that one action could advance together ("visit the fountain" twice, a talk round that
 * includes the same friend, two wear goals…): the day's Aventuras should not repeat themselves.
 */
export function goalsOverlap(a: IslandGoal, b: IslandGoal): boolean {
  if (a.type !== b.type) return false;
  switch (a.type) {
    case 'collect': return a.tag === (b as typeof a).tag;
    case 'deliver': return a.item === (b as typeof a).item && a.npc === (b as typeof a).npc;
    case 'talk': return a.npcs.some(n => (b as typeof a).npcs.includes(n));
    case 'visit': return a.spot === (b as typeof a).spot;
    case 'emote': return a.npc === (b as typeof a).npc;
    case 'wear': { const bs = (b as typeof a).slot; return !a.slot || !bs || a.slot === bs; }
    default: return true; // water, shake, photo…: one action can feed both
  }
}

/**
 * Today's Aventuras: deterministic for (day, profile), only on unlocked islands, the least recently
 * offered first (`Profile.questSeen`; never offered before comes first, ties in seeded random
 * order), never repeating yesterday's templates unless there are not enough others, and never two
 * that one action would finish together (unless there are not enough others). "Wear" ones only
 * when the profile owns a piece it has not worn yet. Pure: `recordQuestSeen` remembers the offer.
 */
export function pickIslandQuests(
  ctx: Ctx, p: Profile, day: DayKey, avoid: readonly string[], startOrder = 0, opts: { siblings?: boolean } = {},
): IslandQuest[] {
  const roomOk = (g: AnyIslandGoal): boolean =>
    g.type === 'visit_home' ? !!opts.siblings
    : g.type === 'decorate' ? hasFurniture(ctx, p)
    : g.type === 'brew' ? canBrewSomething(ctx, p)
    : g.type === 'story' ? !!ctx.data.library?.stories.some(s => !isFilm(ctx.data, s))
    : g.type === 'film' ? filmsToWatch(ctx, p, day) >= Math.max(1, g.count)
    : g.type === 'book' ? wildBook(p, ctx.data, day) !== null
    : g.type === 'photo' ? canPhoto(p, g, !!opts.siblings)
    : true;
  const eligible = ctx.data.questTemplates.filter(t =>
    islandOpenFor(ctx, p, t.island, day) &&
    roomOk(t.goal) &&
    (t.minLevel ?? 1) <= p.level &&
    (!t.season || inSeason(day, t.season)) &&
    (t.goal.type !== 'talk' || t.goal.npcs.length > 0) &&
    (t.goal.type !== 'wear' || hasUnwornPiece(ctx, p, t.goal.slot)));
  const count = islandQuestCount(p.level);
  const rng = createRng(seedFrom('aventuras', day, p.id));
  const seen = p.questSeen ?? {};
  // last offered day ('' = never); a day not before `day` (clock trouble) counts as today
  const lastOffered = (t: IslandQuestTemplate): string => {
    const d = Object.prototype.hasOwnProperty.call(seen, t.id) ? seen[t.id] : undefined;
    return !d ? '' : d < day ? d : day;
  };
  const byAge = (a: IslandQuestTemplate, b: IslandQuestTemplate): number => {
    const x = lastOffered(a), y = lastOffered(b);
    return x < y ? -1 : x > y ? 1 : 0;
  };
  // the shuffle breaks ties (Array.prototype.sort is stable)
  const fresh = rng.shuffle(eligible.filter(t => !avoid.includes(t.id))).sort(byAge);
  const repeat = rng.shuffle(eligible.filter(t => avoid.includes(t.id))).sort(byAge);
  const ordered = [...fresh, ...repeat];
  const chosen: IslandQuestTemplate[] = [];
  for (const t of ordered) {
    if (chosen.length >= count) break;
    if (!chosen.some(c => goalsOverlap(c.goal, t.goal))) chosen.push(t);
  }
  for (const t of ordered) {
    if (chosen.length >= count) break;
    if (!chosen.includes(t)) chosen.push(t);
  }
  return chosen.map((t, i) => ({
    id: `${day}:island:${t.id}`,
    day,
    kind: 'island',
    title: t.title,
    ...(t.subtitle ? { subtitle: t.subtitle } : {}),
    icon: t.icon,
    status: 'open',
    reward: islandQuestReward(t.npc),
    order: startOrder + i,
    template: t.id,
    island: t.island,
    goal: clone(t.goal),
    progress: 0,
    target: goalTarget(t),
    ...(t.npc ? { npc: t.npc } : {}),
  }));
}

/**
 * Remember the day's Aventuras as offered on `day` (`Profile.questSeen`), and forget templates the
 * catalog no longer has; a stored day later than `day` becomes `day`. Called once, when a day's
 * quests are built.
 */
export function recordQuestSeen(ctx: Ctx, p: Profile, day: DayKey, quests: readonly IslandQuest[]): void {
  const known = new Set(ctx.data.questTemplates.map(t => t.id));
  const next: Record<string, DayKey> = {};
  // a day after `day` (the clock was ahead) is stored as `day`, so the quest ages from here
  // instead of waiting at the back of the line until that far day comes
  for (const [id, d] of Object.entries(p.questSeen ?? {})) if (known.has(id)) next[id] = d > day ? day : d;
  for (const q of quests) next[q.template] = day;
  p.questSeen = next;
}

function teacherFor(ctx: Ctx, subject: string): NpcId {
  return ctx.data.npcList.find(n => n.subject === subject)?.id ?? ctx.data.npcList[0]?.id ?? '';
}

/** How many study quests the plan gives a player today: their sessions, capped by the family rule (the "Refuerzo" comes on top). */
export function studyQuestCount(save: SaveFile, p: Profile): number {
  return Math.max(0, Math.min(save.family.options.maxStudyQuestsPerDay, p.study.sessionsPerDay));
}

const takenOf = (q: StudyQuest) => ({ packId: q.packId, skills: Array.isArray(q.skills) ? q.skills.slice() : [], mode: q.mode });

type PlannedTarget = ReturnType<Ctx['learning']['planStudyTargets']>[number];

/**
 * The learning engine's targets for today (seeded by day and player: the same plan gives the same
 * quests). `taken`: study quests of today that stay as they are; the targets returned are new ones.
 */
function planTargets(ctx: Ctx, p: Profile, day: DayKey, count: number, taken: readonly StudyQuest[] = []): PlannedTarget[] {
  if (count <= 0) return [];
  try {
    const t = ctx.learning.planStudyTargets(
      p, day, createRng(seedFrom('study', day, p.id)), count,
      taken.map(q => ({ ...takenOf(q), ...(isBoostQuest(q) ? { extra: true } : {}) })),
    );
    return Array.isArray(t) ? t : [];
  } catch {
    return [];
  }
}

/** The questions a lesson planned now has: the plan's number, inside the allowed range. */
function lessonQuestions(p: Profile): number {
  const c = CONFIG.study;
  const n = Math.floor(Number(p.study?.questionsPerSession));
  return Number.isFinite(n) ? Math.max(c.questionsMin, Math.min(c.questionsMax, n)) : c.defaultQuestionsPerSession;
}

/** Is this study quest still part of the player's study plan (its pack on, its units chosen)? */
function inStudyPlan(p: Profile, q: StudyQuest): boolean {
  const packs = p.study?.packs;
  if (!packs || typeof packs !== 'object' || !Object.prototype.hasOwnProperty.call(packs, q.packId)) return false;
  const sel = packs[q.packId];
  if (sel === 'all') return true;
  if (!Array.isArray(sel)) return false;
  return Array.isArray(q.skills) && q.skills.length > 0 && q.skills.every(ref => sel.includes(String(ref).split('/')[1] ?? ''));
}

/**
 * Can this lesson still be built from the content on the device? No when its pack is no longer in
 * the library, or none of its skills is in that pack (a pack taken out of the index, or rebuilt with
 * other units). Yes, without looking further, when the library is empty (the content has not arrived
 * or could not be read) or when its pack is listed by the index but could not be loaded this time
 * (`lib.missing`: a failed request is not a pack taken away): the lesson waits for its content.
 */
export function lessonPlayable(learning: Pick<Ctx['learning'], 'lib'>, q: Pick<StudyQuest, 'packId' | 'skills'>): boolean {
  try {
    const lib = learning.lib;
    if (!lib.packs().length) return true;
    if (typeof lib.missing === 'function' && lib.missing(q.packId)) return true;
    if (!lib.pack(q.packId)) return false;
    return Array.isArray(q.skills) && q.skills.some(ref => lib.skill(ref)?.pack.id === q.packId);
  } catch {
    return true;
  }
}

/** Run-time facts of a content offer (never saved). */
export interface OfferOptions {
  /**
   * Study quests of today a child is playing right now (an open lesson screen): kept even when their
   * content is gone, because the lesson was already built on that device. Still only while they are
   * in the study plan.
   */
  inUse?: readonly QuestId[];
}

const inUseSet = (opts: OfferOptions | undefined): Set<QuestId> =>
  new Set(Array.isArray(opts?.inUse) ? opts!.inUse.filter((id): id is QuestId => typeof id === 'string') : []);

function studyQuestOf(ctx: Ctx, t: PlannedTarget, day: DayKey, id: QuestId, order: number): StudyQuest {
  const c = CONFIG.study;
  return {
    id,
    day,
    kind: 'study',
    title: t.title,
    subtitle: t.subtitle,
    icon: `subject_${t.subject}`,
    status: 'open',
    reward: { pearls: c.pearls, stars: c.stars, xp: c.xp },
    order,
    subject: t.subject,
    packId: t.packId,
    skills: t.skills.slice(),
    mode: t.mode,
    questions: t.questions,
    npc: teacherFor(ctx, t.subject),
  };
}

function studyQuests(ctx: Ctx, save: SaveFile, p: Profile, day: DayKey, startOrder: number): StudyQuest[] {
  const count = studyQuestCount(save, p);
  const plan = planTargets(ctx, p, day, count).slice(0, count).map((t, i) => studyQuestOf(ctx, t, day, `${day}:study:${i}`, startOrder + i));
  return [...plan, ...boostQuests(ctx, save, p, day, plan)];
}

/**
 * The lessons of the "Refuerzo" that `day` still misses (0 to 2), after the lessons of the plan. `lessons`: all of the
 * day, finished or not, with the "Refuerzo" ones it already has. `n`: the number of the first new id.
 */
function boostQuests(ctx: Ctx, save: SaveFile, p: Profile, day: DayKey, lessons: readonly StudyQuest[], n = 0): StudyQuest[] {
  if (studyQuestCount(save, p) <= 0) return [];
  try {
    const list = ctx.learning.planBoostTargets?.(p, day, lessons.map(q => ({ ...takenOf(q), ...(isBoostQuest(q) ? { extra: true } : {}) }))) ?? [];
    // the free places after the plan, first the one that goes on
    const free = [0, 1].map(i => CONFIG.study.boostOrder + i).filter(o => !lessons.some(q => isBoostQuest(q) && q.order === o));
    // two reviews of one unit would have one name, and the second one would look as if it had not counted
    const names = new Set(lessons.map(q => q.title));
    return list.map((t, i) => {
      const own = names.has(t.title) ? ctx.learning.lib?.skill(t.skills[0] ?? '')?.skill.title : undefined;
      const title = own ? t.title.replace(/: .*$/, `: ${own}`) : t.title;
      names.add(title);
      return studyQuestOf(ctx, { ...t, title }, day, `${day}${BOOST_ID}${n + i}`, free[i] ?? CONFIG.study.boostOrder + i);
    });
  } catch {
    return [];
  }
}

const boostNumber = (q: StudyQuest): number => Number(q.id.split(BOOST_ID)[1]) || 0;
const statDay = (day: DayKey): number => diffDays('2000-01-01', day) * 1000;
/** The number of the next "Refuerzo" id of `day`: after every one it has or had. */
function nextBoost(p: Profile, day: DayKey, boosts: readonly StudyQuest[]): number {
  const said = (p.stats[BOOST_NEXT_STAT] ?? 0) - statDay(day);
  return Math.max(said > 0 && said < 1000 ? said : 0, ...boosts.map(q => boostNumber(q) + 1));
}

/** An open lesson with answers of today that no finished lesson holds: a child is in the middle of it, on this device or another. */
function begun(ctx: Ctx, save: SaveFile, p: Profile, q: StudyQuest): boolean {
  try {
    const done = answeredOn(p.learning, q.day);
    return q.skills.some(ref => ctx.learning.lib.itemKeys(ref).some(k => {
      const m = p.learning.items[k];
      return !!m && m.last > 0 && !done.has(k) && dayKey(m.last, save.family.options.dayStartHour) === q.day;
    }));
  } catch {
    return false;
  }
}

/**
 * The "Refuerzo" lessons of today that stay in a re-plan. A finished one always does, and counts. An open one while the
 * plan asks for its subject and there is room (finished + open = `boostCount`). With more open than places: the one on
 * screen (`inUse`) first, then one already begun, then the kind the plan would deal now, then their order.
 */
function boostsToKeep(ctx: Ctx, save: SaveFile, p: Profile, boosts: readonly StudyQuest[], lessons: readonly StudyQuest[], inUse: ReadonlySet<QuestId>, stays: (q: StudyQuest) => boolean): StudyQuest[] {
  const finished = boosts.filter(q => q.status !== 'open');
  const room = studyQuestCount(save, p) > 0 ? Math.max(0, boostCount(p) - finished.length) : 0;
  let open = boosts.filter(q => q.status === 'open' && boostWish(p) === q.subject && stays(q)).sort((a, b) => a.order - b.order);
  if (open.length > room && room > 0) {
    const kind = boostQuests(ctx, save, p, p.day.day, [...lessons, ...finished])[0]?.mode;
    const rank = new Map(open.map(q => [q, inUse.has(q.id) ? 0 : begun(ctx, save, p, q) ? 1 : q.mode === kind ? 2 : 3]));
    open = open.sort((a, b) => rank.get(a)! - rank.get(b)!);
  }
  return [...finished, ...open.slice(0, room)];
}

const sameTarget = (q: StudyQuest, t: PlannedTarget): boolean =>
  q.packId === t.packId && q.mode === t.mode && q.questions === t.questions &&
  q.skills.length === t.skills.length && q.skills.every((s, i) => s === t.skills[i]);

/**
 * Re-plan today's study quests of a player (content arrived after the day was built, or a parent
 * changed the study plan), so that finished + open = `studyQuestCount`. Nothing is taken back and
 * nothing a child may be in the middle of is swapped:
 *  - finished ones (done, passed) stay as they are;
 *  - an open one stays (same id, same pack, skills and kind of lesson; only its number of
 *    questions follows the plan) while its pack and units are still in the plan, whatever the
 *    planner would deal now: the first ones in order, as many as are still needed (a parent who
 *    lowers the lessons a day removes the last ones);
 *  - an open one whose content is gone from the library (`lessonPlayable`) cannot be played by anyone:
 *    it goes; another takes its place when the plan has one to give, otherwise the day has one lesson
 *    less (and Día completo counts the lessons that are left). A pack the index still lists but that
 *    could not be loaded is not gone: its lessons wait. One in `opts.inUse` (a lesson screen open on
 *    this device) stays while it is in the plan, whatever the library holds;
 *  - lessons still missing are new ones, dealt in the turns after the ones kept; a new quest never
 *    takes the id of one removed in the same call.
 *  - the "Refuerzo" (0 to 2 lessons) is apart: it takes no place among the lessons of the plan. See `boostsToKeep`; what
 *    is missing is dealt last, and an id is never used twice in the day (`BOOST_NEXT_STAT`).
 * Deterministic for the same day and plan.
 */
export function replanStudyQuests(save: SaveFile, ctxIn: Ctx, profileId: ProfileId, opts?: OfferOptions): Result<{ added: number; removed: number; kept: number }> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const ctx = ctxFor(save, ctxIn, profileId);
  ensureDay(save, ctx, profileId);
  const today = ctx.day;
  if (p.day.day !== today) return ok({ added: 0, removed: 0, kept: 0 });
  const all = p.day.quests.filter((q): q is StudyQuest => q.kind === 'study' && q.day === today);
  const study = all.filter(q => !isBoostQuest(q));
  const finished = study.filter(q => q.status !== 'open');
  const open = study.filter(q => q.status === 'open').sort((a, b) => a.order - b.order);
  const total = studyQuestCount(save, p);
  const need = Math.max(0, total - finished.length);
  const inUse = inUseSet(opts);
  const stays = (q: StudyQuest): boolean => inStudyPlan(p, q) && (inUse.has(q.id) || lessonPlayable(ctx.learning, q));
  const keep = open.filter(stays).slice(0, need);
  const boosts = all.filter(isBoostQuest);
  const boostKept = boostsToKeep(ctx, save, p, boosts, [...finished, ...keep], inUse, stays);
  // a kept lesson takes the plan's number of questions; one already begun on a device goes on with
  // the questions it was built with (its draft holds them, and `studyQuestKey` does not carry the number)
  const questions = lessonQuestions(p);
  for (const q of [...keep, ...boostKept]) if (q.status === 'open') q.questions = questions;
  // the planner reads today's finished lessons from the history; one it cannot see there (passed
  // by a parent, or its result was not kept) is handed over with the open ones
  const inHistory = new Set((Array.isArray(p.learning?.sessions) ? p.learning.sessions : []).map(x => x?.id));
  const unseen = finished.filter(q => !q.result || !inHistory.has(q.result.id));
  const existing = [...finished, ...keep];
  const targets = planTargets(ctx, p, today, need - keep.length, [...unseen, ...keep, ...boostKept])
    .filter(t => !existing.some(q => sameTarget(q, t)))
    .slice(0, need - keep.length);

  const usedIds = new Set(study.map(q => q.id));
  let nextIndex = 0;
  const freshId = (): QuestId => {
    let id = `${today}:study:${nextIndex++}`;
    while (usedIds.has(id)) id = `${today}:study:${nextIndex++}`;
    usedIds.add(id);
    return id;
  };
  const lifeCount = p.day.quests.filter(q => q.kind === 'life' && q.day === today).length;
  let order = Math.max(lifeCount, ...existing.map(q => q.order + 1));
  const fresh = targets.map(t => studyQuestOf(ctx, t, today, freshId(), order++));
  const boostNext = nextBoost(p, today, boosts);
  fresh.push(...boostQuests(ctx, save, p, today, [...existing, ...fresh, ...boostKept], boostNext));
  if (boostKept.length < boosts.length) p.stats[BOOST_NEXT_STAT] = statDay(today) + boostNext;
  const kept = [...keep, ...boostKept.filter(q => q.status === 'open')];
  const removed = all.filter(q => q.status === 'open').length - kept.length;
  if (removed === 0 && fresh.length === 0) return ok({ added: 0, removed: 0, kept: kept.length });
  const keepSet = new Set(kept);
  p.day.quests = p.day.quests.filter(q => !(q.kind === 'study' && q.day === today && q.status === 'open' && !keepSet.has(q)));
  for (const q of fresh) p.day.quests.push(q);
  syncDaySummary(p);
  return ok({ added: fresh.length, removed, kept: kept.length });
}

/** Does the player have any study quest of today (open or finished)? */
export function hasStudyToday(p: Profile, day: DayKey): boolean {
  return p.day.day === day && p.day.quests.some(q => q.kind === 'study' && q.day === day);
}

/**
 * Offer the default packs that fit a player (never re-adding one a parent turned off), then, when
 * today's quests hold no study quest at all, plan today's study quests now (the content arrived
 * after the day was built). A study quest that exists is not touched, with one exception: an open
 * lesson whose content is gone from the library (`lessonPlayable`) goes, because nobody could ever
 * finish it; another takes its place when the plan has one to give, otherwise the day has one lesson
 * less. Not a lesson in `opts.inUse` (on screen right now: the child finishes it as a normal lesson),
 * nor one whose pack the index still lists but could not be loaded (it waits). Safe to call often.
 */
export function offerAndPlan(save: SaveFile, ctxIn: Ctx, profileId: ProfileId, opts?: OfferOptions): Result<{ added: PackId[]; planned: boolean }> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const ctx = ctxFor(save, ctxIn, profileId);
  let added: PackId[] = [];
  try { added = ctx.learning.offerPacks(p) ?? []; } catch { added = []; }
  ensureDay(save, ctx, profileId);
  let planned = false;
  const inUse = inUseSet(opts);
  const stuck = (): boolean => p.day.quests.some(q => q.kind === 'study' && q.day === ctx.day && q.status === 'open' && !inUse.has(q.id) && !lessonPlayable(ctx.learning, q));
  if (p.day.day === ctx.day && (!hasStudyToday(p, ctx.day) || stuck())) {
    const r = replanStudyQuests(save, ctx, profileId, opts);
    planned = r.ok && r.value.added > 0;
  }
  return ok({ added: added.slice(), planned });
}

/** What `setStudyPlan` accepts (parent pages). */
export interface StudyPlanPatch {
  /** Merged per pack id: 'all', some unit ids, or [] (known but turned off). */
  packs?: Record<PackId, 'all' | string[]>;
  sessionsPerDay?: number;
  questionsPerSession?: number;
  /** Packs that wait for another one (`ContentPack.after`): true starts them now, false lets them wait again. */
  now?: Record<PackId, boolean>;
  /** "Refuerzo": the subject of the lessons more a day, or 'none'. */
  boost?: SubjectId | 'none';
  /** How many lessons more a day. */
  boostLessons?: 1 | 2;
}

const PLAN_ID_RE = /^[a-z0-9_-]{1,40}$/;
const planId = (v: unknown): v is string => typeof v === 'string' && PLAN_ID_RE.test(v) && !(v in Object.prototype);

/** A patch made safe (unknown keys and malformed values dropped), or null when nothing usable is left. */
export function cleanStudyPlanPatch(raw: unknown): StudyPlanPatch | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const v = raw as Record<string, unknown>;
  const c = CONFIG.study;
  const out: StudyPlanPatch = {};
  if (v.packs && typeof v.packs === 'object' && !Array.isArray(v.packs)) {
    const packs: Record<PackId, 'all' | string[]> = {};
    let n = 0;
    for (const [id, units] of Object.entries(v.packs as Record<string, unknown>)) {
      if (n >= c.planPacksMax || !planId(id)) continue;
      if (units === 'all') packs[id] = 'all';
      else if (Array.isArray(units)) packs[id] = [...new Set(units.filter(planId))].slice(0, c.planUnitsMax);
      else continue;
      n++;
    }
    if (n) out.packs = packs;
  }
  const int = (x: unknown, min: number, max: number): number | undefined =>
    typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(min, Math.round(x))) : undefined;
  const spd = int(v.sessionsPerDay, c.sessionsPerDayMin, c.sessionsPerDayMax);
  if (spd !== undefined) out.sessionsPerDay = spd;
  const qps = int(v.questionsPerSession, c.questionsMin, c.questionsMax);
  if (qps !== undefined) out.questionsPerSession = qps;
  if (v.now && typeof v.now === 'object' && !Array.isArray(v.now)) {
    const now = Object.entries(v.now as Record<string, unknown>).filter((e): e is [PackId, boolean] => planId(e[0]) && typeof e[1] === 'boolean').slice(0, c.planPacksMax);
    if (now.length) out.now = Object.fromEntries(now);
  }
  const boost = cleanBoost(v.boost);
  if (boost) out.boost = boost;
  const boostLessons = cleanBoostLessons(v.boostLessons);
  if (boostLessons) out.boostLessons = boostLessons;
  return out.packs || out.now || out.boost || out.boostLessons || out.sessionsPerDay !== undefined || out.questionsPerSession !== undefined ? out : null;
}

/**
 * Parent: change a player's study plan (merged per pack id; numbers clamped to CONFIG.study), then
 * re-plan today's study quests (`replanStudyQuests`). `invalid` when the patch has nothing usable.
 */
export function setStudyPlan(save: SaveFile, ctx: Ctx, profileId: ProfileId, raw: unknown): Result<StudyPlanPatch> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const patch = cleanStudyPlanPatch(raw);
  if (!patch) return fail('invalid');
  if (!p.study.packs || typeof p.study.packs !== 'object') p.study.packs = {};
  if (patch.packs) for (const [id, units] of Object.entries(patch.packs)) p.study.packs[id] = units === 'all' ? 'all' : units.slice();
  if (patch.sessionsPerDay !== undefined) p.study.sessionsPerDay = patch.sessionsPerDay;
  if (patch.questionsPerSession !== undefined) p.study.questionsPerSession = patch.questionsPerSession;
  if (patch.boost) p.study.boost = patch.boost;
  if (patch.boostLessons) p.study.boostLessons = patch.boostLessons;
  for (const [id, on] of Object.entries(patch.now ?? {})) { if (on) p.stats[startNowKey(id)] = 1; else delete p.stats[startNowKey(id)]; }
  const r = replanStudyQuests(save, ctx, profileId);
  if (!r.ok) return fail(r.error);
  return ok(patch);
}

export function findQuest(p: Profile, questId: QuestId): Quest | undefined {
  return p.day.quests.find(q => q.id === questId);
}

const isRealQuest = (q: Quest): boolean => q.kind === 'life' || q.kind === 'study';

// ───────────── clock errors ─────────────

export { CLOCK_BEHIND_FLAG, isBoostQuest };

/** The device clock's own game day (no clamping to days already reached). */
export function clockDay(save: SaveFile, now: Ms): DayKey {
  return dayKey(now, save.family.options.dayStartHour);
}

/** The profile's built day is further ahead of the clock than `futureDayToleranceDays`. */
function farAhead(save: SaveFile, p: Profile, now: Ms): boolean {
  return isDayKey(p.day.day) && diffDays(clockDay(save, now), p.day.day) > CONFIG.limits.futureDayToleranceDays;
}

/**
 * Is the profile's built day still the game day, even though the clock may be behind it? Yes when
 * it is at most `futureDayToleranceDays` ahead of the clock, or the clock has been behind it for
 * less than `clockBackGraceMs` (a short glitch: nothing replays, nothing pays twice). Past the
 * grace the built day is a clock error (the clock had jumped forward and was corrected): the game
 * goes back to the clock's day instead of freezing until the calendar catches up.
 */
export function storedDayTrusted(save: SaveFile, p: Profile, now: Ms): boolean {
  if (!farAhead(save, p, now)) return true;
  const since = p.world.flags[CLOCK_BEHIND_FLAG];
  return typeof since !== 'number' || now < since || now - since < CONFIG.limits.clockBackGraceMs;
}

/** Start (or clear) the clock-behind timer of a profile. */
function trackClockBehind(save: SaveFile, p: Profile, now: Ms): void {
  const since = p.world.flags[CLOCK_BEHIND_FLAG];
  if (!farAhead(save, p, now)) {
    if (since !== undefined) delete p.world.flags[CLOCK_BEHIND_FLAG];
  } else if (typeof since !== 'number' || now < since) {
    p.world.flags[CLOCK_BEHIND_FLAG] = now;
  }
}

/**
 * Leaving a day that only existed because of a clock error: the per-day log of days after `today`
 * goes (wallet, items and XP earned stay: no clawbacks), and streak dates are clamped so today can
 * still count. Pending approvals are kept (the parents still see them).
 */
function undoFutureDay(p: Profile, today: DayKey): void {
  delete p.world.flags[CLOCK_BEHIND_FLAG];
  for (const d of Object.keys(p.history)) if (d > today) delete p.history[d];
  const s = p.streak;
  if (s.lastDay && s.lastDay > today) s.lastDay = null;
  if (s.lastFreezeGrant && s.lastFreezeGrant > today) s.lastFreezeGrant = today;
}

// ───────────── rollover ─────────────

/**
 * Make sure the profile's day is today. On a new day: archive the old day into history, settle the
 * streak (Comodín), carry pending approvals over (auto-approving old ones), build today's life,
 * study and island quests. Idempotent. If the clock went backwards the existing day is kept.
 */
export function ensureDay(save: SaveFile, ctxIn: Ctx, profileId: ProfileId): Result<{ rolled: boolean }> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  // a copy (a player of another device) is rolled silently: its own device celebrates for real
  const ctx = ctxFor(save, ctxIn, profileId);
  const today = ctx.day;
  // a player from an older save gets the starter furniture once (cheap no-op after that)
  ensureStarterRoom(save, ctx, profileId);
  // the same for the welcome garden (and a garden as big as the house)
  ensureStarterGarden(save, ctx, profileId);
  trackClockBehind(save, p, ctx.now);
  // a parent's present whose day has come (core/surprise.ts)
  arriveLetters(ctx, p);
  if (p.day.day === today) return ok({ rolled: false });
  let clockError = false;
  if (isDayKey(p.day.day) && p.day.day > today) {
    // the clock is behind the built day: stay on it, unless it was a clock error (see storedDayTrusted)
    if (storedDayTrusted(save, p, ctx.now)) return ok({ rolled: false });
    clockError = true;
    undoFutureDay(p, today);
  }

  const old = p.day;
  const hadOld = isDayKey(old.day) && !clockError;
  if (hadOld) {
    syncDaySummary(p);
    settleMissedDays(save, ctx, p, old.day, old.quests, today);
  }

  const carried = old.quests.filter(q => q.status === 'pending');
  const yesterdayTemplates = hadOld && old.day === addDays(today, -1)
    ? old.quests.filter((q): q is IslandQuest => q.kind === 'island').map(q => q.template)
    : [];

  p.day = emptyDay(today);
  p.day.quests = carried;
  for (const q of carried) {
    // a player's own goal (Mis metas) keeps waiting until a parent answers
    if (!(q.kind === 'life' && q.self) && diffDays(q.day, today) >= CONFIG.approvalAutoDays) settleApproval(save, ctx, p, q.id, true);
  }
  // auto-approved quests belong to old days: they leave today's list
  p.day.quests = p.day.quests.filter(q => q.status === 'pending');

  const life = sortTasks(scheduledTasks(save, p.id, today)).map((t, i) => lifeQuestFromTask(t, today, i));
  const study = studyQuests(ctx, save, p, today, life.length);
  const siblings = save.order.some(id => id !== p.id && !!getProfile(save, id));
  const island = pickIslandQuests(ctx, p, today, yesterdayTemplates, life.length + study.length, { siblings });
  recordQuestSeen(ctx, p, today, island);
  p.day.quests.push(...life, ...study, ...island);
  syncDaySummary(p);
  ctx.emit({ type: 'new_day', profile: p.id, day: today });
  grapesLetters(save, ctx, p.id);
  roscaLetters(save, ctx, p.id);
  return ok({ rolled: true });
}

/** Re-sync today's life quests after the parent edited tasks. done/pending/passed quests are never touched. */
export function refreshLifeQuests(save: SaveFile, ctx: Ctx, profileId: ProfileId): Result<{ added: number; updated: number; removed: number }> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const r = ensureDay(save, ctx, profileId);
  if (!r.ok) return fail(r.error);
  if (r.value.rolled || p.day.day !== ctx.day) return ok({ added: 0, updated: 0, removed: 0 });
  const today = p.day.day;
  const wanted = sortTasks(scheduledTasks(save, p.id, today));
  const wantedIds = new Set(wanted.map(t => t.id));
  let added = 0, updated = 0, removed = 0;

  const before = p.day.quests.length;
  p.day.quests = p.day.quests.filter(q => {
    if (q.kind !== 'life' || q.day !== today || q.status !== 'open') return true;
    return wantedIds.has(q.taskId);
  });
  removed = before - p.day.quests.length;

  wanted.forEach((t, i) => {
    const existing = p.day.quests.find((q): q is LifeQuest => q.kind === 'life' && q.day === today && q.taskId === t.id);
    if (!existing) {
      p.day.quests.push(lifeQuestFromTask(t, today, i));
      added++;
      return;
    }
    if (existing.status !== 'open') return;
    const fresh = lifeQuestFromTask(t, today, existing.order);
    const changed = existing.title !== fresh.title || existing.icon !== fresh.icon || existing.category !== fresh.category ||
      existing.effort !== fresh.effort || existing.needsApproval !== fresh.needsApproval || existing.subtitle !== fresh.subtitle;
    if (changed) {
      existing.title = fresh.title;
      existing.icon = fresh.icon;
      existing.category = fresh.category;
      existing.effort = fresh.effort;
      existing.needsApproval = fresh.needsApproval;
      existing.reward = fresh.reward;
      if (fresh.subtitle) existing.subtitle = fresh.subtitle; else delete existing.subtitle;
      updated++;
    }
  });

  // life quest order follows the task order; quests whose task is gone keep their place after
  const rank = new Map(wanted.map((t, i) => [t.id, i]));
  let next = wanted.length;
  for (const q of p.day.quests) {
    if (q.kind === 'life' && q.day === today) q.order = rank.get(q.taskId) ?? next++;
  }
  syncDaySummary(p);
  return ok({ added, updated, removed });
}

export function refreshAllLifeQuests(save: SaveFile, ctx: Ctx): void {
  for (const pid of save.order) if (save.profiles[pid]) refreshLifeQuests(save, ctx, pid);
}

/**
 * `Profile.stats` key: quests of any kind completed ever (Tareas when done or approved, Estudio,
 * Aventuras). Mi mascota's egg hatches some quests after it was chosen (core/pet.ts).
 */
export const QUESTS_DONE_STAT = 'questsDone';

// ───────────── life quests ─────────────

export interface CompleteResult { status: QuestStatus; /** Día completo can be claimed now. */ dayCompleteReady: boolean }

/** "¡Ya lo hice!" */
export function completeLifeQuest(save: SaveFile, ctx: Ctx, profileId: ProfileId, questId: QuestId): Result<CompleteResult> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  ensureDay(save, ctx, profileId);
  const q = findQuest(p, questId);
  if (!q) return fail('not_found');
  if (q.kind !== 'life') return fail('not_allowed');
  if (q.status !== 'open') return fail('already_done');
  if (q.day !== ctx.day) return fail('not_allowed');
  q.doneAt = ctx.now;
  if (q.needsApproval) {
    q.status = 'pending';
    ctx.emit({ type: 'quest_pending', profile: p.id, quest: clone(q) });
  } else {
    q.status = 'done';
    bumpStat(p, QUESTS_DONE_STAT);
    grantReward(save, ctx, p.id, clone(q.reward), 'quest_life', q.title);
    ctx.emit({ type: 'quest_done', profile: p.id, quest: clone(q) });
  }
  touchStreak(save, ctx, p.id, q.day);
  syncDaySummary(p);
  const st = dayCompleteStatus(save, ctx, profileId);
  return ok({ status: q.status, dayCompleteReady: st.ready });
}

function settleApproval(save: SaveFile, ctx: Ctx, p: Profile, questId: QuestId, approve: boolean): Result<QuestStatus> {
  const q = findQuest(p, questId);
  if (!q) return fail('not_found');
  if (q.status !== 'pending') return fail('already_done');
  const today = p.day.day;
  if (approve) {
    q.status = 'done';
    bumpStat(p, QUESTS_DONE_STAT);
    grantReward(save, ctx, p.id, clone(q.reward), q.kind === 'study' ? 'quest_study' : 'quest_life', q.title, { day: q.day });
    if (q.day !== today) {
      const s = summaryFor(p, q.day);
      if (q.kind === 'life') s.lifeDone += 1;
      else if (q.kind === 'study') s.studyDone += 1;
    }
    ctx.emit({ type: 'quest_done', profile: p.id, quest: clone(q) });
  } else if (q.day === today) {
    q.status = 'open';
    delete q.doneAt;
  } else {
    q.status = 'rejected';
  }
  syncDaySummary(p);
  return ok(q.status);
}

/** Parent approves (pays, also for older days) or says "aún no" (no reward; back to open if still its day). */
export function approveQuest(save: SaveFile, ctx: Ctx, profileId: ProfileId, questId: QuestId, approve: boolean): Result<QuestStatus> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  ensureDay(save, ctx, profileId);
  return settleApproval(save, ctx, p, questId, approve);
}

export function passesLeft(save: SaveFile, ctx: Ctx, profileId: ProfileId): number {
  const p = getProfile(save, profileId);
  if (!p) return 0;
  const used = p.day.day === ctx.day ? p.day.passesUsed : 0;
  return Math.max(0, save.family.options.dailyPasses - used);
}

/** "Hoy no": the quest is not required today. Limited per day. */
export function passQuest(save: SaveFile, ctx: Ctx, profileId: ProfileId, questId: QuestId): Result {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  ensureDay(save, ctx, profileId);
  const q = findQuest(p, questId);
  if (!q) return fail('not_found');
  if (!isRealQuest(q) || q.day !== ctx.day) return fail('not_allowed');
  if (q.status !== 'open') return fail('already_done');
  if (p.day.passesUsed >= save.family.options.dailyPasses) return fail('no_passes');
  p.day.passesUsed += 1;
  q.status = 'passed';
  syncDaySummary(p);
  return okVoid;
}

// ───────────── island quests ─────────────

export type IslandWorldEvent =
  | { type: 'collect'; tag: string; item?: ItemId; /** How many were collected at once (default 1). */ qty?: number }
  | { type: 'deliver'; item: ItemId; npc: NpcId }
  | { type: 'talk'; npc: NpcId }
  | { type: 'water' }
  | { type: 'shake' }
  | { type: 'visit'; spot: string }
  | { type: 'emote'; npc: NpcId }
  | { type: 'wear'; slot: OutfitSlot; item: ItemId }
  /** A piece of furniture was put in the room or the garden. */
  | { type: 'decorate'; item: ItemId }
  /** The player walked into a sibling's casita. */
  | { type: 'visit_home'; owner: ProfileId }
  /** A potion was brewed at Mora's cauldron. */
  | { type: 'brew'; item: ItemId }
  /** A story was finished in the Biblioteca Mágica. */
  | { type: 'story'; story: string }
  /** A runaway book was caught. */
  | { type: 'book'; story: string }
  /** A film was watched to the end at the Cine Luciérnaga. */
  | { type: 'film'; film: string }
  /** A race was finished, with this many right answers. */
  | { type: 'race'; right: number }
  /** A photo was kept in the Álbum: where, how many friends and siblings, who else, and the hour of its light. */
  | { type: 'photo'; island: string; npcs: number; siblings: number; pet: boolean; lumi: boolean; hour: number };

/**
 * Feed a world event to today's open Aventuras. Quests that reach their target complete and pay.
 * Returns the ids of the quests completed by this event.
 */
export function islandEvent(save: SaveFile, ctx: Ctx, profileId: ProfileId, ev: IslandWorldEvent): QuestId[] {
  const p = getProfile(save, profileId);
  if (!p) return [];
  storyEvent(ctx.data, p, ev.type);
  ensureDay(save, ctx, profileId);
  if (p.day.day !== ctx.day) return [];
  const completed: QuestId[] = [];
  for (const q of p.day.quests) {
    if (q.kind !== 'island' || q.status !== 'open' || q.day !== ctx.day) continue;
    const g = q.goal;
    let progress = q.progress;
    switch (g.type) {
      case 'collect':
        if (ev.type === 'collect' && ev.tag === g.tag) progress += Math.max(1, Math.floor(ev.qty ?? 1));
        break;
      case 'deliver': if (ev.type === 'deliver' && ev.item === g.item && ev.npc === g.npc) progress = q.target; break;
      case 'talk':
        if (ev.type === 'talk' && g.npcs.includes(ev.npc)) {
          progress = g.npcs.filter(n => p.friends[n]?.lastTalkDay === ctx.day).length;
        }
        break;
      case 'water': if (ev.type === 'water') progress += 1; break;
      case 'shake': if (ev.type === 'shake') progress += 1; break;
      case 'visit': if (ev.type === 'visit' && ev.spot === g.spot) progress = q.target; break;
      case 'emote': if (ev.type === 'emote' && ev.npc === g.npc) progress = q.target; break;
      case 'wear': if (ev.type === 'wear' && (!g.slot || g.slot === ev.slot)) progress = q.target; break;
      case 'decorate': if (ev.type === 'decorate') progress = q.target; break;
      case 'visit_home': if (ev.type === 'visit_home') progress = q.target; break;
      case 'brew': if (ev.type === 'brew') progress += 1; break;
      case 'story': if (ev.type === 'story') progress += 1; break;
      case 'book': if (ev.type === 'book') progress += 1; break;
      case 'film': if (ev.type === 'film') progress += 1; break;
      case 'race': if (ev.type === 'race' && ev.right >= g.right) progress = q.target; break;
      case 'photo': if (ev.type === 'photo' && isPhoto(g, ev)) progress = q.target; break;
    }
    if (progress === q.progress) continue;
    q.progress = Math.min(progress, q.target);
    if (q.progress >= q.target) {
      q.status = 'done';
      q.doneAt = ctx.now;
      bumpStat(p, QUESTS_DONE_STAT);
      grantReward(save, ctx, p.id, clone(q.reward), 'quest_island', q.title);
      ctx.emit({ type: 'quest_done', profile: p.id, quest: clone(q) });
      completed.push(q.id);
      if (ev.type === 'deliver') break; // one item delivers one quest
    }
  }
  if (completed.length) syncDaySummary(p);
  return completed;
}

// ───────────── study (reward plumbing for the later layer) ─────────────

export function studyReward(result: Pick<SessionResult, 'stars' | 'mode'>): Reward {
  const c = CONFIG.study;
  const extraStars = Math.max(0, Math.min(3, result.stars) - 1);
  return {
    pearls: c.pearls + c.pearlsPerExtraStar * extraStars,
    stars: c.stars + (result.mode === 'exam' ? c.examBonusStars : 0),
    xp: c.xp,
  };
}

/**
 * A study session ended. With a quest id: that study quest is done and pays (stars capped by
 * `maxStudyQuestsPerDay`). Without one (or over the cap): extra practice, pearls + XP for the
 * first few per day. The "Refuerzo" is on top of that cap: it always pays and takes nobody's place.
 * The learning state stores the result either way.
 */
export function finishStudy(
  save: SaveFile, ctx: Ctx, profileId: ProfileId, questId: QuestId | null, result: SessionResult,
): Result<{ reward: Reward; extra: boolean }> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  ensureDay(save, ctx, profileId);
  let q: StudyQuest | undefined;
  if (questId) {
    const found = findQuest(p, questId);
    if (!found) return fail('not_found');
    if (found.kind !== 'study' || found.day !== ctx.day) return fail('not_allowed');
    if (found.status !== 'open') return fail('already_done');
    q = found;
  }
  // without a quest it is extra practice, and the "Refuerzo" is on top of the plan: kept apart, so they never change tomorrow's turns between packs
  const boost = !!q && isBoostQuest(q);
  try { ctx.learning.storeResult(p.learning, clone(result), !q || boost); } catch { /* learning layer errors never block rewards */ }
  const minutes = Math.max(0, Math.round((result.endedAt - result.startedAt) / 60000));
  summaryFor(p, ctx.day).minutes += minutes;

  const paidToday = p.day.quests.filter(x => x.kind === 'study' && x.day === ctx.day && x.status === 'done' && !isBoostQuest(x)).length;
  if (q && (boost || paidToday < save.family.options.maxStudyQuestsPerDay)) {
    const reward = studyReward(result);
    q.status = 'done';
    q.doneAt = ctx.now;
    q.result = clone(result);
    q.reward = reward;
    bumpStat(p, QUESTS_DONE_STAT);
    grantReward(save, ctx, p.id, reward, 'quest_study', q.title);
    ctx.emit({ type: 'quest_done', profile: p.id, quest: clone(q) });
    touchStreak(save, ctx, p.id, q.day);
    syncDaySummary(p);
    return ok({ reward, extra: false });
  }
  if (q) {
    q.status = 'done';
    q.doneAt = ctx.now;
    q.result = clone(result);
    q.reward = {};
    bumpStat(p, QUESTS_DONE_STAT);
    touchStreak(save, ctx, p.id, q.day);
    syncDaySummary(p);
  }
  if (p.day.extraSessions >= CONFIG.study.maxPaidExtraPerDay) return ok({ reward: {}, extra: true });
  p.day.extraSessions += 1;
  const reward: Reward = { pearls: CONFIG.study.extraPearls, xp: CONFIG.study.extraXp };
  grantReward(save, ctx, p.id, reward, 'quest_study', 'Práctica extra');
  return ok({ reward, extra: true });
}

// ───────────── Día completo ─────────────

export interface DayCompleteStatus {
  /** Life/study quests of today (own goals included: the ring and "N de M" count everything). */
  total: number;
  done: number;
  pending: number;
  passed: number;
  open: number;
  /** Lessons of the "Refuerzo" of today still open (never needed: Día completo is as hard as the parent chose). */
  extraOpen: number;
  /** "Needed" quests: today's real quests that are not the player's own goals ("Mis metas") nor the "Refuerzo". */
  needed: number;
  /** Needed quests still open (own goals never block Día completo). */
  neededOpen: number;
  /** All conditions met (regardless of claim). */
  complete: boolean;
  claimed: boolean;
  /** complete && !claimed. */
  ready: boolean;
}

const isOwnGoal = (q: Quest): boolean => q.kind === 'life' && q.self === true;

/**
 * Día completo. With at least one needed quest (not an own goal): every needed quest is done,
 * pending or passed and at least one real quest is done or pending. With only own goals: every
 * own goal is settled the same way. Own goals, or the "Refuerzo", left open never cost the day's prize.
 */
export function dayCompleteStatus(save: SaveFile, ctx: Ctx, profileId: ProfileId): DayCompleteStatus {
  return dayStatusOf(getProfile(save, profileId), ctx.day);
}

/** The same for a player whose list of quests is the one of `day` (nothing done when it is another day's). */
export function dayStatusOf(p: Profile | undefined, day: DayKey): DayCompleteStatus {
  const own = p && p.day.day === day ? p.day.quests.filter(q => q.day === day && isRealQuest(q)) : [];
  const count = (s: QuestStatus) => own.filter(q => q.status === s).length;
  const done = count('done'), pending = count('pending'), passed = count('passed');
  const open = own.length - done - pending - passed;
  const neededList = own.filter(q => !isOwnGoal(q) && !isBoostQuest(q));
  const neededOpen = neededList.filter(q => q.status !== 'done' && q.status !== 'pending' && q.status !== 'passed').length;
  const complete = neededList.length > 0
    ? neededOpen === 0 && done + pending > 0
    : own.length > 0 && open === 0 && done + pending > 0;
  const claimed = !!p && p.day.day === day && p.day.completeClaimed;
  return {
    total: own.length, done, pending, passed, open, extraOpen: own.filter(q => q.status === 'open' && isBoostQuest(q)).length, needed: neededList.length, neededOpen,
    complete, claimed, ready: complete && !claimed,
  };
}

export function dayCompleteReward(): Reward {
  const c = CONFIG.dayComplete;
  return { boxes: c.boxes.slice(), pearls: c.pearls, stars: c.stars, xp: c.xp };
}

export function claimDayComplete(save: SaveFile, ctx: Ctx, profileId: ProfileId): Result<Reward> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  ensureDay(save, ctx, profileId);
  const st = dayCompleteStatus(save, ctx, profileId);
  if (st.claimed) return fail('already_done');
  if (!st.complete) return fail('not_allowed');
  p.day.completeClaimed = true;
  const reward = dayCompleteReward();
  ctx.emit({ type: 'day_complete', profile: p.id, reward: clone(reward) });
  grantReward(save, ctx, p.id, reward, 'day_complete', '¡Día completo!', { silent: true, boxSource: 'day_complete' });
  bumpStat(p, 'daysComplete');
  syncDaySummary(p);
  return ok(reward);
}

// ───────────── Regalo del día ─────────────

export const DAILY_GIFT_STAT = 'dailyGifts';

export function dailyGiftPreview(save: SaveFile, profileId: ProfileId): Reward {
  const p = getProfile(save, profileId);
  const n = p?.stats[DAILY_GIFT_STAT] ?? 0;
  return clone(CONFIG.dailyGift[n % CONFIG.dailyGift.length]);
}

export function claimDailyGift(save: SaveFile, ctx: Ctx, profileId: ProfileId): Result<Reward> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  ensureDay(save, ctx, profileId);
  if (p.day.day !== ctx.day) return fail('not_allowed');
  if (p.day.dailyGiftClaimed) return fail('already_done');
  const reward = dailyGiftPreview(save, profileId);
  p.day.dailyGiftClaimed = true;
  bumpStat(p, DAILY_GIFT_STAT);
  return grantReward(save, ctx, p.id, reward, 'daily_gift', 'Regalo del día', { boxSource: 'daily_gift' });
}
