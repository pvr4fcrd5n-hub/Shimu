/**
 * Brothers and sisters (docs/GAME_DESIGN.md §8): 1 to 4 players on a device, each with a casita on
 * its own lot. This module holds the rules that are about "the other players" and about the older
 * players' play style:
 *  - Mis metas: a 'grande' player's own goals (tasks with `source: 'self'`, only for that player).
 *  - Read-aloud per player (device voice setting + play style + the player's own choice).
 *  - Visitar: a sibling's casita and their "Su avance" card (`VisitCard`), the first visit of the
 *    day pays the visitor a little XP and leaves the owner a short note.
 * Text never assumes how many siblings there are or their gender: always the sibling's name.
 */
import { CONFIG } from './config';
import { fail, ok, okVoid, type Ctx, type Result } from './ctx';
import type {
  AvatarSpec, DayKey, EquippedOutfit, Hex, Letter, LifeQuest, Ms, Profile, ProfileId, ProfileStage, RoomState, SaveFile,
  TaskDef, TaskId,
} from './types';
import { PROFILE_STAGES } from './types';
import { bumpDaily, bumpStat, clone, cleanText, dailyCount, getProfile } from './common';
import { dressed } from './dye';
import { grantReward } from './economy';
import { carinitoPairKey, deliverLetter } from './mail';
import { dayCompleteStatus, refreshLifeQuests, sortTasks } from './quests';
import { collectionProgress } from './wardrobe';
import { roomView } from './home';
import { sanitizeTask } from './save/validate';
import { uid } from './util/id';
import { ctxFor } from './cloud/state';

// ───────────── play style ─────────────

export const isStage = (v: unknown): v is ProfileStage => PROFILE_STAGES.includes(v as ProfileStage);

/** A profile's play style ('peque' when missing or unknown). */
export function stageOf(p: Profile | undefined | null): ProfileStage {
  return p && isStage(p.stage) ? p.stage : 'peque';
}

/**
 * `world.flags` key of a player's own read-aloud choice (boolean). Absent = the play style's
 * default: on for 'peque', off for 'grande'. Changing the play style clears it.
 */
export const READ_ALOUD_FLAG = 'readAloud';

/**
 * Should the game read text aloud to this player? Only when the device's `voice` setting is on, and
 * then: the player's own choice if they made one (`setReadAloud`), else on for 'peque' and off for
 * 'grande'.
 */
export function readAloudFor(save: SaveFile, profileId: ProfileId): boolean {
  if (!save.settings.voice) return false;
  const p = getProfile(save, profileId);
  if (!p) return false;
  const own = p.world.flags[READ_ALOUD_FLAG];
  if (typeof own === 'boolean') return own;
  return stageOf(p) === 'peque';
}

/** The player's own read-aloud choice (kept per player; the device `voice` setting still rules). */
export function setReadAloud(save: SaveFile, _ctx: Ctx, profileId: ProfileId, on: boolean): Result {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  if (typeof on !== 'boolean') return fail('invalid');
  p.world.flags[READ_ALOUD_FLAG] = on;
  return okVoid;
}

// ───────────── Mis metas ─────────────

/** How often a goal repeats: "solo hoy" or "todos los días". */
export type OwnTaskRepeat = 'today' | 'daily';

export interface OwnTaskInput {
  title: string;
  effort: 1 | 2 | 3;
  repeat: OwnTaskRepeat;
  icon?: string;
  note?: string;
  timeOfDay?: 'manana' | 'tarde' | 'noche';
  /** Default 'otro'. */
  category?: TaskDef['category'];
}

/** Daily counter (`world.flags`) of goals a player added today. Removing one does not give it back. */
export const OWN_TASKS_KEY = 'ownTasks';

/** A goal this player added for themself (`source: 'self'`, assigned to them). */
export function isOwnTaskOf(t: TaskDef, profileId: ProfileId): boolean {
  return t.source === 'self' && Array.isArray(t.assignees) && t.assignees.includes(profileId);
}

/** The task can still produce a quest on `day` or later ("solo hoy" goals of past days are over). */
export function taskLive(t: TaskDef, day: DayKey): boolean {
  if (t.schedule.kind === 'once' && t.schedule.day < day) return false;
  if (t.endDay && t.endDay < day) return false;
  return true;
}

/** This player's goals that have not run out (paused ones included), in quest order. */
export function ownTasksOf(save: SaveFile, profileId: ProfileId, day: DayKey): TaskDef[] {
  return sortTasks(Object.values(save.family.tasks).filter(t => isOwnTaskOf(t, profileId) && taskLive(t, day)));
}

/** Goals that count toward the "active at once" limit: not paused and not run out. */
export function activeOwnTasks(save: SaveFile, profileId: ProfileId, day: DayKey): number {
  return ownTasksOf(save, profileId, day).filter(t => t.active).length;
}

export function ownTasksAddedToday(save: SaveFile, profileId: ProfileId, day: DayKey): number {
  const p = getProfile(save, profileId);
  return p ? dailyCount(p, OWN_TASKS_KEY, day) : 0;
}

/**
 * Can this player add a goal right now? 'not_allowed' for a 'peque' player (or an unknown one),
 * 'limit_reached' at `CONFIG.siblings.selfTasksMaxActive` active goals or
 * `selfTasksMaxNewPerDay` goals added today.
 */
export function canAddOwnTask(save: SaveFile, ctx: Ctx, profileId: ProfileId): Result {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  if (stageOf(p) !== 'grande') return fail('not_allowed');
  const c = CONFIG.siblings;
  if (activeOwnTasks(save, profileId, ctx.day) >= c.selfTasksMaxActive) return fail('limit_reached');
  if (ownTasksAddedToday(save, profileId, ctx.day) >= c.selfTasksMaxNewPerDay) return fail('limit_reached');
  return okVoid;
}

/**
 * "Solo hoy" goals of this player whose day is over are tidied away (their quests keep their own
 * copy of everything, so done and waiting ones are not affected), so the parents' task list does
 * not fill up with old one-day goals.
 */
function pruneOldOwnTasks(save: SaveFile, profileId: ProfileId, day: DayKey): void {
  for (const t of Object.values(save.family.tasks)) {
    if (isOwnTaskOf(t, profileId) && t.assignees !== 'all' && t.assignees.length === 1 &&
      t.schedule.kind === 'once' && t.schedule.day < day) {
      delete save.family.tasks[t.id];
    }
  }
}

/**
 * Mis metas: a 'grande' player adds a goal for themself. It is a normal life task for that player
 * only (`source: 'self'`), waiting for a parent's OK when the family option
 * `selfTasksNeedApproval` is on, and today's list gains its quest at once.
 */
export function addOwnTask(save: SaveFile, ctx: Ctx, profileId: ProfileId, input: OwnTaskInput): Result<TaskDef> {
  const can = canAddOwnTask(save, ctx, profileId);
  if (!can.ok) return fail(can.error);
  const r = (input && typeof input === 'object' ? input : {}) as Partial<OwnTaskInput>;
  if (r.effort !== 1 && r.effort !== 2 && r.effort !== 3) return fail('invalid');
  if (r.repeat !== 'today' && r.repeat !== 'daily') return fail('invalid');
  if (!cleanText(r.title, CONFIG.limits.taskTitleMax)) return fail('invalid');
  let id = uid('meta', ctx.rng);
  while (save.family.tasks[id]) id = uid('meta', ctx.rng);
  const t = sanitizeTask(
    {
      title: r.title,
      effort: r.effort,
      icon: r.icon,
      note: r.note,
      timeOfDay: r.timeOfDay,
      category: r.category ?? 'otro',
      assignees: [profileId],
      schedule: r.repeat === 'today' ? { kind: 'once', day: ctx.day } : { kind: 'daily' },
      needsApproval: save.family.options.selfTasksNeedApproval,
      active: true,
    },
    { id, createdAt: ctx.now, source: 'self' },
    [profileId],
    save.family.options.selfTasksNeedApproval,
  );
  if (!t) return fail('invalid');
  pruneOldOwnTasks(save, profileId, ctx.day);
  save.family.tasks[id] = t;
  bumpDaily(save.profiles[profileId], OWN_TASKS_KEY, ctx.day);
  refreshLifeQuests(save, ctx, profileId);
  return ok(clone(t));
}

/**
 * Remove one of the player's own goals. Today's open quest for it disappears; a done one stays
 * paid and a waiting one still waits for the parents. Only 'grande' players, only their own goals.
 */
export function removeOwnTask(save: SaveFile, ctx: Ctx, profileId: ProfileId, taskId: TaskId): Result {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  if (stageOf(p) !== 'grande') return fail('not_allowed');
  const t = Object.prototype.hasOwnProperty.call(save.family.tasks, taskId) ? save.family.tasks[taskId] : undefined;
  if (!t) return fail('not_found');
  if (!isOwnTaskOf(t, profileId)) return fail('not_allowed');
  delete save.family.tasks[taskId];
  refreshLifeQuests(save, ctx, profileId);
  return okVoid;
}

/** The family option changed: every goal of every player follows it (today's open quests too). */
export function applySelfApproval(save: SaveFile, ctx: Ctx): void {
  const want = save.family.options.selfTasksNeedApproval;
  let changed = false;
  for (const t of Object.values(save.family.tasks)) {
    if (t.source === 'self' && t.needsApproval !== want) { t.needsApproval = want; changed = true; }
  }
  if (!changed) return;
  for (const pid of save.order) if (save.profiles[pid]) refreshLifeQuests(save, ctx, pid);
}

export interface OwnTaskRow {
  task: TaskDef;
  /** 'today' = "solo hoy", 'daily' = "todos los días", 'other' = a parent changed the schedule. */
  repeat: OwnTaskRepeat | 'other';
  /** Today's quest for it (any status), if it is on today's list. */
  quest: LifeQuest | null;
}

export interface OwnTasksInfo {
  /** The player may have goals at all (play style 'grande'). */
  allowed: boolean;
  /** Their goals that have not run out, paused ones included, in quest order. */
  tasks: OwnTaskRow[];
  /** A goal can be added now (allowed and both limits have room). */
  canAdd: boolean;
  /** Goals counting toward the limit (not paused, not run out). */
  active: number;
  maxActive: number;
  addedToday: number;
  maxPerDay: number;
  /** New goals wait for a parent's OK (family option). */
  needsApproval: boolean;
}

export function ownTasksInfo(save: SaveFile, ctx: Ctx, profileId: ProfileId): OwnTasksInfo {
  const p = getProfile(save, profileId);
  const c = CONFIG.siblings;
  const tasks = p ? ownTasksOf(save, profileId, ctx.day) : [];
  const today = p && p.day.day === ctx.day ? p.day.quests : [];
  const allowed = !!p && stageOf(p) === 'grande';
  const active = tasks.filter(t => t.active).length;
  const addedToday = p ? dailyCount(p, OWN_TASKS_KEY, ctx.day) : 0;
  return {
    allowed,
    tasks: tasks.map(task => ({
      task: clone(task),
      repeat: task.schedule.kind === 'once' ? 'today' : task.schedule.kind === 'daily' ? 'daily' : 'other',
      quest: (today.find(q => q.kind === 'life' && q.day === ctx.day && q.taskId === task.id) as LifeQuest | undefined) ?? null,
    })),
    canAdd: allowed && active < c.selfTasksMaxActive && addedToday < c.selfTasksMaxNewPerDay,
    active,
    maxActive: c.selfTasksMaxActive,
    addedToday,
    maxPerDay: c.selfTasksMaxNewPerDay,
    needsApproval: save.family.options.selfTasksNeedApproval,
  };
}

// ───────────── casitas and visits ─────────────

/** A casita's roof colour: its owner's accent colour. */
export const roofOf = (p: Profile): Hex => p.avatar.accent;

/** The owner's day is ¡Día completo! today (claimed, or every real quest of today settled). */
export function dayCompleteToday(save: SaveFile, ctx: Ctx, profileId: ProfileId): boolean {
  const st = dayCompleteStatus(save, ctx, profileId);
  return st.claimed || st.complete;
}

/**
 * Everything a visitor sees of a sibling: their look, their room exactly as they left it and a small
 * "Su avance" card. Plain JSON with nothing device-specific, so one day it can travel between
 * devices. Not live: it is the owner's last saved state.
 */
export interface VisitCard {
  id: ProfileId;
  name: string;
  stage: ProfileStage;
  avatar: AvatarSpec;
  outfit: EquippedOutfit;
  level: number;
  /** Lifetime stars. */
  stars: number;
  /** Current Racha. */
  streak: number;
  /** Roof colour of their casita (their accent colour). */
  roof: Hex;
  /** A copy of their room, made valid for the current catalog (core/room.normalizeRoom): pieces of deleted items or that no longer fit are left out. */
  room: RoomState;
  /** A copy of their garden ("Mi jardín"), made valid the same way. */
  garden: RoomState;
  stats: {
    /** Find types in their Álbum, and how many the catalog has. */
    finds: number;
    findsTotal: number;
    stickers: number;
    /** Colecciones complete, and how many there are. */
    collections: number;
    collectionsTotal: number;
    /** Sum of the heart levels with every friend. */
    friendHearts: number;
    /** Islands unlocked. */
    islands: number;
    /** Different outfit pieces owned. */
    outfitPieces: number;
    /** Different furniture pieces owned (in the Mochila or standing in the room or the garden). */
    furniturePieces: number;
    /** Days that were ¡Día completo!. */
    daysComplete: number;
  };
  /** Their real-life day today (life and study quests). */
  today: { done: number; total: number; complete: boolean };
  /** When their state was last saved. */
  updatedAt: Ms;
}

const kindOf = (ctx: Ctx, id: string): string | undefined =>
  Object.prototype.hasOwnProperty.call(ctx.data.items, id) ? ctx.data.items[id].kind : undefined;

export function buildVisitCard(save: SaveFile, ctx: Ctx, ownerId: ProfileId): VisitCard | null {
  const p = getProfile(save, ownerId);
  if (!p) return null;
  const findDefs = ctx.data.itemList.filter(i => i.kind === 'find');
  const finds = findDefs.filter(i => (p.album.finds[i.id] ?? 0) > 0).length;
  const owned = Object.entries(p.inventory).filter(([, n]) => n > 0).map(([id]) => id);
  const furniture = new Set(owned.filter(id => kindOf(ctx, id) === 'furniture'));
  const room = roomView(p, ctx);
  const garden = roomView(p, ctx, 'garden');
  for (const piece of [...room.placed, ...garden.placed]) furniture.add(piece.item);
  const cols = collectionProgress(save, ctx, ownerId);
  const st = dayCompleteStatus(save, ctx, ownerId);
  const historyComplete = Object.values(p.history).filter(s => s.complete).length;
  return {
    id: p.id,
    name: p.name,
    stage: stageOf(p),
    avatar: clone(p.avatar),
    outfit: clone(dressed(save, p.id)),
    level: p.level,
    stars: p.wallet.stars,
    streak: p.streak.current,
    roof: roofOf(p),
    room,
    garden,
    stats: {
      finds,
      findsTotal: findDefs.length,
      stickers: p.album.stickers.length,
      collections: cols.filter(c => c.complete).length,
      collectionsTotal: cols.length,
      friendHearts: Object.values(p.friends).reduce((n, f) => n + Math.max(0, f.level), 0),
      islands: p.islands.unlocked.length,
      outfitPieces: owned.filter(id => kindOf(ctx, id) === 'outfit').length,
      furniturePieces: furniture.size,
      daysComplete: Math.max(p.stats.daysComplete ?? 0, historyComplete),
    },
    today: { done: st.done, total: st.total, complete: st.claimed || st.complete },
    updatedAt: save.updatedAt,
  };
}

/** Daily counter key (on the visitor) of visits to one owner. */
export const visitKey = (ownerId: ProfileId): string => `visit:${ownerId}`;

/** The visitor already visited this owner today (the visit XP and the note were given). */
export function visitedToday(save: SaveFile, ctx: Ctx, visitorId: ProfileId, ownerId: ProfileId): boolean {
  const v = getProfile(save, visitorId);
  return !!v && dailyCount(v, visitKey(ownerId), ctx.day) > 0;
}

/**
 * Walk into a sibling's casita. The first visit of the day to each sibling pays the visitor
 * `CONFIG.siblings.visitXp` XP and leaves the owner a short note in their Buzón (no gift); later
 * visits that day are just visits. Nothing of the owner's changes besides that note.
 */
export function visitSibling(
  save: SaveFile, ctx: Ctx, visitorId: ProfileId, ownerId: ProfileId, onNote?: (note: Letter) => void,
): Result<{ first: boolean }> {
  const v = getProfile(save, visitorId);
  const o = getProfile(save, ownerId);
  if (!v || !o) return fail('not_found');
  if (visitorId === ownerId) return fail('not_allowed');
  if (dailyCount(v, visitKey(ownerId), ctx.day) > 0) return ok({ first: false });
  bumpDaily(v, visitKey(ownerId), ctx.day);
  bumpStat(v, 'visits');
  grantReward(save, ctx, v.id, { xp: CONFIG.siblings.visitXp }, 'other', 'Visita');
  // the owner's note: shown silently on a copy (the visitor's action queues it for the owner's device)
  const note = deliverLetter(save, ctxFor(save, ctx, o.id), o.id, {
    from: { kind: 'twin', id: v.id, name: v.name },
    title: '¡Tuviste visita!',
    body: `${v.name} visitó tu casita.`,
  });
  if (note.ok && onNote) onNote(note.value);
  return ok({ first: true });
}

/**
 * Daily-counter flags on other players that name a profile (Cariñito pairs, visits). Removed when
 * that profile is deleted so nothing points at it any more.
 */
export function forgetProfileFlags(save: SaveFile, profileId: ProfileId): void {
  const keys = [visitKey(profileId), carinitoPairKey(profileId)];
  for (const p of Object.values(save.profiles)) {
    for (const k of keys) { delete p.world.flags[`${k}@day`]; delete p.world.flags[`${k}@n`]; }
  }
}
