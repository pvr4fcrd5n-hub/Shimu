/**
 * Zona de papás: PIN, tasks, routines, options, Premios, letters, bonus stars, approvals,
 * profiles, device settings and the remote feed.
 */
import { CONFIG } from './config';
import { fail, ok, okVoid, type Ctx, type Result } from './ctx';
import type {
  AvatarSpec, CouponDef, DeviceSettings, FamilyOptions, Letter, ProfileId, ProfileStage, Quest, Reward, SaveFile,
  TaskDef, TaskId,
} from './types';
import type { TaskTemplate } from '../data/schema';
import { bumpDaily, clampInt, clone, cleanText, dailyCount, getProfile } from './common';
import { checkLevelGifts, grantReward } from './economy';
import { deliverLetter } from './mail';
import { returnDoorPresents } from './gifts';
import { approveQuest, ensureDay, refreshAllLifeQuests } from './quests';
import { newProfile } from './save/defaults';
import { applySelfApproval, forgetProfileFlags, isStage, READ_ALOUD_FLAG } from './siblings';
import { bool, cleanStoryFamily, isObj, num, sanitizeAvatar, sanitizeCoupon, sanitizeTask, str } from './save/validate';
import { uid } from './util/id';
import { addReceived, ctxFor, isCopy, isLocal, markFeedLettersReceived, normalizeCode } from './cloud/state';
import { dayKey, parseHm } from './util/time';
import { checkIslandUnlocks } from './world';

// ───────────── PIN ─────────────

export function setPin(save: SaveFile, _ctx: Ctx, pin: string): Result {
  if (typeof pin !== 'string' || !/^\d{4}$/.test(pin)) return fail('invalid');
  save.family.pin = pin;
  return okVoid;
}

export function checkPin(save: SaveFile, pin: string): boolean {
  return save.family.pin !== null && save.family.pin === pin;
}

export interface PinChallenge { a: number; b: number }

/** "Forgot the PIN": a two-digit × two-digit multiplication. */
export function pinChallenge(ctx: Ctx): PinChallenge {
  return { a: ctx.rng.int(12, 99), b: ctx.rng.int(12, 99) };
}

/**
 * "Forgot the PIN" with the multiplication. Without `newPin`: only checks the answer (nothing
 * changes). With `newPin`: a right answer replaces the PIN with it in one step, so there is never a
 * moment without a PIN (a parent who closes the screen half-way keeps the old one).
 * Only on a device that is not in a family cloud: there the PIN is the whole family's (it syncs),
 * and a multiplication a child can solve must not open the parent area on every device. A linked
 * device resets with the family code instead (`resetPinWithCode`), or leaves the family first.
 */
export function resetPin(save: SaveFile, ctx: Ctx, challenge: PinChallenge, answer: number, newPin?: string): Result {
  if (save.cloud) return fail('not_allowed');
  if (!challenge || !Number.isInteger(challenge.a) || !Number.isInteger(challenge.b)) return fail('invalid');
  if (challenge.a < 10 || challenge.a > 99 || challenge.b < 10 || challenge.b > 99) return fail('invalid');
  if (Number(answer) !== challenge.a * challenge.b) return fail('wrong_pin');
  return newPin === undefined ? okVoid : setPin(save, ctx, newPin);
}

/**
 * "Forgot the PIN" on a device in a family cloud: the family code (only parents have it), compared
 * here and sent nowhere. Without `newPin`: only checks the code. With `newPin`: the right code
 * replaces the PIN with it in one step (never an empty PIN to sync to the other devices).
 */
export function resetPinWithCode(save: SaveFile, ctx: Ctx, code: string, newPin?: string): Result {
  if (!save.cloud) return fail('not_found');
  if (typeof code !== 'string' || normalizeCode(code) !== save.cloud.code) return fail('wrong_pin');
  return newPin === undefined ? okVoid : setPin(save, ctx, newPin);
}

export function completeSetup(save: SaveFile): void {
  save.family.setupDone = true;
}

// ───────────── tasks ─────────────

export type TaskInput = Partial<Omit<TaskDef, 'id' | 'createdAt' | 'source'>> & { title: string };

export function addTask(save: SaveFile, ctx: Ctx, input: TaskInput, source: TaskDef['source'] = 'parent'): Result<TaskDef> {
  const id = uid('task', ctx.rng);
  const t = sanitizeTask(input, { id, createdAt: ctx.now, source }, save.order, save.family.options.approvalDefault);
  if (!t) return fail('invalid');
  save.family.tasks[id] = t;
  refreshAllLifeQuests(save, ctx);
  return ok(clone(t));
}

export function updateTask(save: SaveFile, ctx: Ctx, id: TaskId, patch: Partial<TaskInput>): Result<TaskDef> {
  const cur = save.family.tasks[id];
  if (!cur) return fail('not_found');
  const t = sanitizeTask(patch, clone(cur), save.order, save.family.options.approvalDefault);
  if (!t) return fail('invalid');
  save.family.tasks[id] = t;
  refreshAllLifeQuests(save, ctx);
  return ok(clone(t));
}

export function setTaskActive(save: SaveFile, ctx: Ctx, id: TaskId, active: boolean): Result {
  const t = save.family.tasks[id];
  if (!t) return fail('not_found');
  t.active = !!active;
  refreshAllLifeQuests(save, ctx);
  return okVoid;
}

export function deleteTask(save: SaveFile, ctx: Ctx, id: TaskId): Result {
  if (!save.family.tasks[id]) return fail('not_found');
  delete save.family.tasks[id];
  refreshAllLifeQuests(save, ctx);
  return okVoid;
}

function taskFromTemplate(save: SaveFile, ctx: Ctx, tpl: TaskTemplate, assignees: TaskDef['assignees'], i = 0): TaskDef | null {
  return sanitizeTask(
    { ...tpl, assignees },
    { id: uid('task', ctx.rng), createdAt: ctx.now + i, source: 'template' },
    save.order,
    save.family.options.approvalDefault,
  );
}

const sameTask = (a: TaskDef, tpl: TaskTemplate): boolean =>
  a.title.toLowerCase() === tpl.title.trim().toLowerCase() && (a.timeOfDay ?? null) === (tpl.timeOfDay ?? null);

/** Add a starter routine in one tap. Tasks already present (same title and time of day) are skipped. */
export function addRoutine(save: SaveFile, ctx: Ctx, routineId: string, assignees: TaskDef['assignees'] = 'all'): Result<number> {
  const routine = ctx.data.routines.find(r => r.id === routineId);
  if (!routine) return fail('not_found');
  let added = 0;
  routine.tasks.forEach((tpl, i) => {
    if (Object.values(save.family.tasks).some(t => sameTask(t, tpl))) return;
    const t = taskFromTemplate(save, ctx, tpl, assignees, i);
    if (!t) return;
    save.family.tasks[t.id] = t;
    added++;
  });
  if (added) refreshAllLifeQuests(save, ctx);
  return ok(added);
}

/** Add one suggested task (from `ctx.data.taskSuggestions` or any template). */
export function addSuggestion(save: SaveFile, ctx: Ctx, tpl: TaskTemplate, assignees: TaskDef['assignees'] = 'all'): Result<TaskDef> {
  const t = taskFromTemplate(save, ctx, tpl, assignees);
  if (!t) return fail('invalid');
  save.family.tasks[t.id] = t;
  refreshAllLifeQuests(save, ctx);
  return ok(clone(t));
}

// ───────────── options and settings ─────────────

export function setOptions(save: SaveFile, ctx: Ctx, patch: Partial<FamilyOptions>): Result<FamilyOptions> {
  const o = save.family.options;
  const p = isObj(patch) ? patch : {};
  if ('approvalDefault' in p) o.approvalDefault = bool(p.approvalDefault, o.approvalDefault);
  if ('dailyPasses' in p) o.dailyPasses = clampInt(p.dailyPasses, CONFIG.passes.min, CONFIG.passes.max, o.dailyPasses);
  if ('dayStartHour' in p) o.dayStartHour = clampInt(p.dayStartHour, 0, CONFIG.limits.dayStartHourMax, o.dayStartHour);
  if ('showGradeToChild' in p) o.showGradeToChild = bool(p.showGradeToChild, o.showGradeToChild);
  if ('maxStudyQuestsPerDay' in p) o.maxStudyQuestsPerDay = clampInt(p.maxStudyQuestsPerDay, 0, CONFIG.limits.maxStudyQuestsPerDayMax, o.maxStudyQuestsPerDay);
  if ('selfTasksNeedApproval' in p) {
    o.selfTasksNeedApproval = bool(p.selfTasksNeedApproval, o.selfTasksNeedApproval);
    // every Mis metas goal follows the option (today's open quests too)
    applySelfApproval(save, ctx);
  }
  if ('quietHours' in p && isObj(p.quietHours)) {
    const q = p.quietHours as Partial<FamilyOptions['quietHours']>;
    o.quietHours = {
      enabled: bool(q.enabled, o.quietHours.enabled),
      from: typeof q.from === 'string' && parseHm(q.from) !== null ? q.from : o.quietHours.from,
      to: typeof q.to === 'string' && parseHm(q.to) !== null ? q.to : o.quietHours.to,
    };
  }
  // the whole cast at once; nothing chosen (undefined, null, {}) goes back to the book's own names
  if ('storyFamily' in p && (p.storyFamily == null || isObj(p.storyFamily))) {
    const cast = cleanStoryFamily(p.storyFamily);
    if (cast) o.storyFamily = cast; else delete o.storyFamily;
  }
  return ok(clone(o));
}

export function updateSettings(save: SaveFile, patch: Partial<DeviceSettings>): DeviceSettings {
  const s = save.settings;
  const p = isObj(patch) ? patch : {};
  const unit = (v: unknown, f: number) => Math.min(1, Math.max(0, num(v, f)));
  if ('sfxVolume' in p) s.sfxVolume = unit(p.sfxVolume, s.sfxVolume);
  if ('musicVolume' in p) s.musicVolume = unit(p.musicVolume, s.musicVolume);
  if ('voice' in p) s.voice = bool(p.voice, s.voice);
  if ('voiceRate' in p) {
    const [lo, hi] = CONFIG.limits.voiceRate;
    s.voiceRate = Math.min(hi, Math.max(lo, num(p.voiceRate, s.voiceRate)));
  }
  if ('quality' in p && ['auto', 'low', 'medium', 'high'].includes(p.quality as string)) s.quality = p.quality as DeviceSettings['quality'];
  if ('reducedMotion' in p) s.reducedMotion = bool(p.reducedMotion, s.reducedMotion);
  if ('haptics' in p) s.haptics = bool(p.haptics, s.haptics);
  if ('seenTips' in p && isObj(p.seenTips)) {
    for (const [k, v] of Object.entries(p.seenTips)) if (v === true) s.seenTips[k] = true;
  }
  return clone(s);
}

export function markTipSeen(save: SaveFile, tip: string): void {
  save.settings.seenTips[tip] = true;
}

// ───────────── Premios ─────────────

/** Create the suggested Premios (inactive) during first setup (before `completeSetup`), if there are none. */
export function seedCoupons(save: SaveFile, ctx: Ctx): number {
  if (save.family.setupDone || Object.keys(save.family.coupons).length > 0) return 0;
  let n = 0;
  for (const c of ctx.data.coupons) {
    const id = uid('cp', ctx.rng);
    const def = sanitizeCoupon({ ...c, active: false }, id);
    if (def) { save.family.coupons[id] = def; n++; }
  }
  return n;
}

export function addCoupon(save: SaveFile, ctx: Ctx, input: Omit<CouponDef, 'id'>): Result<CouponDef> {
  const id = uid('cp', ctx.rng);
  const def = sanitizeCoupon({ ...input, active: input.active ?? true }, id);
  if (!def) return fail('invalid');
  save.family.coupons[id] = def;
  return ok(clone(def));
}

export function updateCoupon(save: SaveFile, _ctx: Ctx, id: string, patch: Partial<Omit<CouponDef, 'id'>>): Result<CouponDef> {
  const cur = save.family.coupons[id];
  if (!cur) return fail('not_found');
  const def = sanitizeCoupon({ ...clone(cur), ...(isObj(patch) ? patch : {}) }, id);
  if (!def) return fail('invalid');
  save.family.coupons[id] = def;
  return ok(clone(def));
}

export function deleteCoupon(save: SaveFile, _ctx: Ctx, id: string): Result {
  if (!save.family.coupons[id]) return fail('not_found');
  delete save.family.coupons[id];
  return okVoid;
}

// ───────────── letters and bonus stars ─────────────

export interface ParentLetterInput {
  title: string;
  body: string;
  /** Pearls gift (0–100). */
  pearls?: number;
  /** Include one Cajita. */
  box?: boolean;
  /** Signature shown as the sender ("Mamá", "Papá"…). */
  from?: string;
}

export function parentGift(pearls?: number, box?: boolean): Reward | undefined {
  const r: Reward = {};
  const pl = clampInt(pearls ?? 0, 0, CONFIG.parentLetter.maxPearls, 0);
  if (pl > 0) r.pearls = pl;
  if (box) r.boxes = [CONFIG.parentLetter.boxTier];
  return r.pearls || r.boxes ? r : undefined;
}

/** A letter from the parents, optionally with a gift (up to 100 pearls and/or one Cajita). */
export function sendParentLetter(
  save: SaveFile, ctx: Ctx, to: ProfileId | 'all', input: ParentLetterInput, after?: (pid: ProfileId, letter: Letter) => void,
): Result<Letter[]> {
  const title = cleanText(input?.title, CONFIG.limits.letterTitleMax);
  const body = typeof input?.body === 'string' ? input.body.trim() : '';
  if (!title || !body) return fail('invalid');
  const targets = to === 'all' ? save.order.slice() : [to];
  if (!targets.length || targets.some(id => !getProfile(save, id))) return fail('not_found');
  const gift = parentGift(input.pearls, input.box);
  const out: Letter[] = [];
  for (const pid of targets) {
    // a copy's letter is shown here silently (the caller queues it for that player's device)
    const r = deliverLetter(save, ctxFor(save, ctx, pid), pid, { from: { kind: 'parent', name: cleanText(input.from, 24) || 'Papás' }, title, body, gift });
    if (r.ok) { out.push(r.value); if (after) after(pid, r.value); }
  }
  return ok(out);
}

export const BONUS_KEY = 'bonusStars';

export function bonusStarsLeft(save: SaveFile, ctx: Ctx, profileId: ProfileId): number {
  const p = getProfile(save, profileId);
  return p ? Math.max(0, CONFIG.parentBonus.maxPerDay - dailyCount(p, BONUS_KEY, ctx.day)) : 0;
}

/** Bonus stars with a note: 1–5 per grant, at most 10 per profile per day; each star also pays XP. */
export function grantBonusStars(save: SaveFile, ctx: Ctx, profileId: ProfileId, stars: number, note?: string): Result<number> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const c = CONFIG.parentBonus;
  if (!Number.isFinite(stars) || Math.floor(stars) < c.minStars) return fail('invalid');
  const want = Math.min(c.maxStars, Math.floor(stars));
  const n = Math.min(want, bonusStarsLeft(save, ctx, profileId));
  if (n <= 0) return fail('limit_reached');
  bumpDaily(p, BONUS_KEY, ctx.day, n);
  const label = cleanText(note, CONFIG.limits.letterTitleMax) || 'Estrellas de papás';
  grantReward(save, ctx, p.id, { stars: n, xp: n * c.xpPerStar }, 'parent', label);
  return ok(n);
}

// ───────────── approvals ─────────────

export interface ApprovalItem { profileId: ProfileId; profileName: string; quest: Quest }

/** Pending quests across profiles, oldest first. */
export function pendingApprovals(save: SaveFile): ApprovalItem[] {
  const out: ApprovalItem[] = [];
  for (const pid of save.order) {
    const p = save.profiles[pid];
    if (!p) continue;
    for (const q of p.day.quests) if (q.status === 'pending') out.push({ profileId: pid, profileName: p.name, quest: clone(q) });
  }
  return out.sort((a, b) => (a.quest.day < b.quest.day ? -1 : a.quest.day > b.quest.day ? 1 : (a.quest.doneAt ?? 0) - (b.quest.doneAt ?? 0)));
}

export function approveAll(save: SaveFile, ctx: Ctx): number {
  let n = 0;
  for (const item of pendingApprovals(save)) {
    if (approveQuest(save, ctx, item.profileId, item.quest.id, true).ok) n++;
  }
  return n;
}

// ───────────── profiles ─────────────

/** A new player. `stage` is the play style ('peque' when left out); an unknown one is refused. */
export function createProfile(save: SaveFile, ctx: Ctx, input: { name: string; avatar: AvatarSpec; stage?: ProfileStage }): Result<ProfileId> {
  if (save.order.length >= CONFIG.limits.maxProfiles) return fail('limit_reached');
  const name = cleanText(input?.name, CONFIG.limits.nameMax);
  if (!name) return fail('invalid');
  if (input.stage !== undefined && !isStage(input.stage)) return fail('invalid');
  let id = uid('p', ctx.rng);
  while (save.profiles[id]) id = uid('p', ctx.rng);
  save.profiles[id] = newProfile({ id, name, avatar: sanitizeAvatar(input.avatar), stage: input.stage ?? 'peque' }, ctx);
  save.order.push(id);
  if (save.cloud) {
    // linked: a new player is played here; feed letters the family already had are not theirs
    save.cloud.local.push(id);
    markFeedLettersReceived(save, save.profiles[id]);
  }
  if (!save.activeProfile) save.activeProfile = id;
  ensureDay(save, ctx, id);
  return ok(id);
}

export function renameProfile(save: SaveFile, _ctx: Ctx, profileId: ProfileId, name: string): Result {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const n = cleanText(name, CONFIG.limits.nameMax);
  if (!n) return fail('invalid');
  p.name = n;
  return okVoid;
}

export function relookProfile(save: SaveFile, _ctx: Ctx, profileId: ProfileId, avatar: AvatarSpec): Result {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  p.avatar = sanitizeAvatar(avatar, p.avatar);
  return okVoid;
}

/**
 * Parent: change a player's play style. Their own read-aloud choice is cleared, so the new style's
 * default applies. Their Mis metas stay (a parent can edit or delete them in Tareas); a 'peque'
 * player cannot add or remove goals.
 */
export function setProfileStage(save: SaveFile, _ctx: Ctx, profileId: ProfileId, stage: ProfileStage): Result {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  if (!isStage(stage)) return fail('invalid');
  if (p.stage === stage) return okVoid;
  p.stage = stage;
  delete p.world.flags[READ_ALOUD_FLAG];
  return okVoid;
}

/**
 * Delete a profile (the UI confirms first). A task assigned only to it is paused and falls back to
 * everyone ('all', the same thing a reload makes of an empty list), so if the parent turns it on
 * again it goes to every profile, before and after a reload alike. The player's own goals (Mis
 * metas, `source: 'self'`) that were only theirs are deleted with them.
 */
export function deleteProfile(save: SaveFile, ctx: Ctx, profileId: ProfileId): Result {
  if (!getProfile(save, profileId)) return fail('not_found');
  returnDoorPresents(save, ctx, profileId);
  removePlayer(save, profileId);
  const cloud = save.cloud;
  if (cloud) {
    // the server still has to hear it (the parent is told it is deleted on every device)
    if (!cloud.removed.includes(profileId)) cloud.removed.push(profileId);
  }
  return okVoid;
}

/**
 * A player leaves this save: their profile, their claims, tasks only for them (paused and set back
 * to everyone; their own goals deleted), other players' daily marks for them and, on a linked save,
 * everything the cloud kept about them (seen, messages for them, parked progress, local mark).
 * Used by `deleteProfile`, by the sync when another device deleted the player, and to drop copies.
 */
export function removePlayer(save: SaveFile, profileId: ProfileId): void {
  if (!getProfile(save, profileId)) return;
  delete save.profiles[profileId];
  save.order = save.order.filter(id => id !== profileId);
  forgetInFamily(save, profileId);
  forgetProfileFlags(save, profileId);
  const cloud = save.cloud;
  if (cloud) {
    cloud.local = cloud.local.filter(id => id !== profileId);
    delete cloud.seen[profileId];
    delete cloud.parked[profileId];
    cloud.outbox = cloud.outbox.filter(c => c.to !== profileId);
  }
  if (save.activeProfile === profileId) save.activeProfile = save.order.find(id => isLocal(save, id)) ?? null;
}

/**
 * The family settings stop naming a player: their claims go; a task only for them is paused and set
 * back to everyone; their own goals (Mis metas) are deleted. Also used by the family cloud for
 * players another device deleted, after a merged family document still named them.
 */
export function forgetInFamily(save: SaveFile, profileId: ProfileId): void {
  delete save.family.team.claimed[profileId];
  for (const t of Object.values(save.family.tasks)) {
    if (t.assignees === 'all') continue;
    t.assignees = t.assignees.filter(id => id !== profileId);
    if (t.assignees.length === 0) {
      if (t.source === 'self') { delete save.family.tasks[t.id]; continue; }
      t.assignees = 'all';
      t.active = false;
    }
  }
}

export function setActiveProfile(save: SaveFile, ctx: Ctx, profileId: ProfileId | null): Result {
  if (profileId === null) { save.activeProfile = null; return okVoid; }
  if (!getProfile(save, profileId)) return fail('not_found');
  // a player of another device is only shown here ("Ese jugador juega en otro dispositivo.")
  if (isCopy(save, profileId)) return fail('not_allowed');
  save.activeProfile = profileId;
  ensureDay(save, ctx, profileId);
  // an island that arrived in an update, whose price this player's lifetime stars already reach,
  // opens as they come in (otherwise it would wait, locked at "0 to go", for their next star)
  checkIslandUnlocks(save, ctx, profileId);
  // the same for a level gift: a level reached on a version without the gift still gets its piece
  checkLevelGifts(save, ctx, profileId);
  return okVoid;
}

// ───────────── remote feed ─────────────

/** Remote assignees: numbers are positions in the profile order (0 = first profile). */
function mapAssignees(save: SaveFile, raw: unknown): ProfileId[] | 'all' | null {
  if (raw === undefined || raw === 'all') return 'all';
  if (!Array.isArray(raw)) return null;
  const ids = raw.filter((n): n is number => Number.isInteger(n)).map(n => save.order[n]).filter((x): x is string => !!x);
  return ids.length ? [...new Set(ids)] : null;
}

function remoteGift(raw: unknown): Reward | undefined {
  if (!isObj(raw)) return undefined;
  const boxes = Array.isArray(raw.boxes) && raw.boxes.length > 0;
  return parentGift(num(raw.pearls, 0), boxes);
}

/**
 * Import tasks and letters published in `remote/tasks.json`. Idempotent by id: an id once
 * applied is never applied again (even if the parent later deleted the task). Items that cannot
 * be applied yet (e.g. they name a profile that does not exist) are retried on the next feed.
 */
export function applyRemoteFeed(save: SaveFile, ctx: Ctx, feed: unknown): Result<{ tasks: number; letters: number }> {
  if (!isObj(feed)) return fail('invalid');
  const applied = save.family.remote.applied;
  let tasks = 0, letters = 0;

  if (Array.isArray(feed.tasks)) {
    feed.tasks.forEach((raw, i) => {
      if (!isObj(raw) || typeof raw.id !== 'string' || !raw.id) return;
      const key = `task:${raw.id}`;
      if (applied.includes(key)) return;
      const assignees = mapAssignees(save, raw.assignees);
      if (assignees === null) return;
      const id = `remote_${raw.id}`.slice(0, 64);
      if (save.family.tasks[id]) { applied.push(key); return; }
      const t = sanitizeTask({ ...raw, assignees, active: true }, { id, createdAt: ctx.now + i, source: 'remote' }, save.order, save.family.options.approvalDefault);
      if (!t) return;
      save.family.tasks[id] = t;
      applied.push(key);
      tasks++;
    });
  }

  if (Array.isArray(feed.letters)) {
    for (const raw of feed.letters) {
      if (!isObj(raw) || typeof raw.id !== 'string' || !raw.id) continue;
      const key = `letter:${raw.id}`;
      if (save.cloud) {
        if (feedLetterLinked(save, ctx, raw, key)) letters++;
        continue;
      }
      if (applied.includes(key)) continue;
      const to = mapAssignees(save, raw.to);
      if (to === null) continue;
      const targets = to === 'all' ? save.order.slice() : to;
      if (!targets.length || targets.some(pid => newsWaits(save, ctx, pid, raw.id as string))) continue;
      const title = cleanText(raw.title, CONFIG.limits.letterTitleMax);
      const body = str(raw.body, '').trim();
      if (!title || !body) { applied.push(key); continue; }
      for (const pid of targets) {
        deliverLetter(save, ctx, pid, {
          id: `remote_${raw.id}`,
          from: { kind: 'parent', name: cleanText(raw.from, 24) || 'Papás' },
          title, body, gift: remoteGift(raw.gift),
        });
      }
      applied.push(key);
      letters++;
    }
  }

  save.family.remote.lastFetchAt = ctx.now;
  if (tasks) refreshAllLifeQuests(save, ctx);
  return ok({ tasks, letters });
}

/** The game's own news come little by little: a new player would find a dozen letters at once. */
function newsWaits(save: SaveFile, ctx: Ctx, pid: ProfileId, id: string): boolean {
  if (!id.startsWith('novedades-')) return false;
  const start = save.family.options.dayStartHour;
  const today = save.profiles[pid]?.mailbox.filter(l => l.id.startsWith('remote_novedades-') && dayKey(l.sentAt, start) === ctx.day) ?? [];
  return today.length >= CONFIG.limits.newsPerDay && !today.some(l => l.id === `remote_${id}`);
}

/**
 * A feed letter on a linked device: it must reach every player once, on the device that plays them.
 * So it goes only to the target players played here, each one remembering it in `received`
 * (`feed:letter:<id>`, which travels with the player); copies get it on their own device. The family
 * list (`remote.applied`, shared) also records it, so players created later do not get old letters.
 * Returns true when at least one player here got it.
 */
function feedLetterLinked(save: SaveFile, ctx: Ctx, raw: Record<string, unknown>, key: string): boolean {
  const to = mapAssignees(save, raw.to);
  if (to === null) return false;
  const targets = (to === 'all' ? save.order.slice() : to).filter(pid => getProfile(save, pid) && isLocal(save, pid));
  const title = cleanText(raw.title, CONFIG.limits.letterTitleMax);
  const body = str(raw.body, '').trim();
  if (!save.family.remote.applied.includes(key)) save.family.remote.applied.push(key);
  if (!title || !body) return false;
  let any = false;
  for (const pid of targets) {
    const p = save.profiles[pid];
    if (newsWaits(save, ctx, pid, raw.id as string) || !addReceived(p, `feed:${key}`)) continue;
    if (p.mailbox.some(l => l.id === `remote_${raw.id}`)) continue;
    const r = deliverLetter(save, ctx, pid, {
      id: `remote_${raw.id}`,
      from: { kind: 'parent', name: cleanText(raw.from, 24) || 'Papás' },
      title, body, gift: remoteGift(raw.gift),
    });
    if (r.ok) any = true;
  }
  return any;
}
