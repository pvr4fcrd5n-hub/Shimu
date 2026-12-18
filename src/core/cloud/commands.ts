/**
 * Commands (docs/FAMILY_CLOUD.md §6): acting on a player who lives on another device.
 *  - The sender applies the action to its copy for display (no events) and queues a command.
 *  - The device that plays the target applies it for real, with its events, AT MOST ONCE: the
 *    command id goes into the player's `received` whether or not the action succeeded (a quest
 *    already approved, a Premio already delivered are fine). Unknown or malformed bodies are
 *    consumed and ignored. Applying never throws.
 */
import { CONFIG } from '../config';
import type { Ctx } from '../ctx';
import type { CloudCommand, CommandBody, GameEvent, ProfileId, SaveFile } from '../types';
import { clone, cleanText, getProfile } from '../common';
import { approveQuest } from '../quests';
import { deliverCoupon } from '../shop';
import { grantBonusStars, relookProfile, renameProfile, setProfileStage } from '../family';
import { receiveLetter } from '../mail';
import { isStage } from '../siblings';
import { isObj } from '../save/validate';
import { normalizeLetter } from '../save/migrations';
import { uid } from '../util/id';
import { addReceived, isCopy, mutedCtx, pruneOutbox } from './state';

const ID_RE = /^[A-Za-z0-9_-]{1,48}$/;

/** A command body made valid (a string is parsed as JSON), or null when it is not one we know. */
export function parseCommandBody(raw: unknown): CommandBody | null {
  let v: unknown = raw;
  if (typeof v === 'string') {
    try { v = JSON.parse(v); } catch { return null; }
  }
  if (!isObj(v)) return null;
  switch (v.t) {
    case 'approve': {
      if (!Array.isArray(v.quests) || typeof v.approve !== 'boolean') return null;
      const quests = [...new Set(v.quests.filter((q): q is string => typeof q === 'string' && !!q))].slice(0, CONFIG.cloud.approveMax);
      return quests.length ? { t: 'approve', quests, approve: v.approve } : null;
    }
    case 'coupon':
      return typeof v.instance === 'string' && v.instance ? { t: 'coupon', instance: v.instance } : null;
    case 'letter': {
      const letter = normalizeLetter(v.letter);
      return letter && letter.id ? { t: 'letter', letter } : null;
    }
    case 'bonus': {
      const stars = typeof v.stars === 'number' && Number.isFinite(v.stars) ? Math.floor(v.stars) : 0;
      if (stars < CONFIG.parentBonus.minStars) return null;
      const note = cleanText(v.note, CONFIG.limits.letterTitleMax);
      return { t: 'bonus', stars: Math.min(stars, CONFIG.parentBonus.maxStars), ...(note ? { note } : {}) };
    }
    case 'profile': {
      const out: Extract<CommandBody, { t: 'profile' }> = { t: 'profile' };
      if (typeof v.name === 'string' && cleanText(v.name, CONFIG.limits.nameMax)) out.name = cleanText(v.name, CONFIG.limits.nameMax);
      if (isObj(v.avatar)) out.avatar = clone(v.avatar) as never;
      if (isStage(v.stage)) out.stage = v.stage;
      return out.name !== undefined || out.avatar !== undefined || out.stage !== undefined ? out : null;
    }
    default:
      return null;
  }
}

/** Run a valid body on a player (the plain game functions: nothing is queued again). */
function runBody(save: SaveFile, ctx: Ctx, pid: ProfileId, body: CommandBody): void {
  switch (body.t) {
    case 'approve':
      for (const q of body.quests) approveQuest(save, ctx, pid, q, body.approve);
      return;
    case 'coupon':
      deliverCoupon(save, ctx, pid, body.instance);
      return;
    case 'letter':
      receiveLetter(save, ctx, pid, body.letter);
      return;
    case 'bonus':
      // the child's own daily cap applies (two parents' phones cannot give more than one day allows)
      grantBonusStars(save, ctx, pid, body.stars, body.note);
      return;
    case 'profile':
      if (body.name !== undefined) renameProfile(save, ctx, pid, body.name);
      if (body.avatar !== undefined) relookProfile(save, ctx, pid, body.avatar);
      if (body.stage !== undefined) setProfileStage(save, ctx, pid, body.stage);
      return;
  }
}

/**
 * Apply one command to a player at most once. Returns true when it was new here (applied, or
 * consumed because the body is unknown or malformed); false when it had been applied before or the
 * player does not exist. `keep`: ids the server still lists (never forgotten from `received`). Never throws: if the action fails half-way the player is put back as it was
 * (with the id remembered) and its events are dropped.
 */
export function applyCommand(save: SaveFile, ctx: Ctx, pid: ProfileId, id: string, rawBody: unknown, keep?: ReadonlySet<string>): boolean {
  const p = getProfile(save, pid);
  if (!p || typeof id !== 'string' || !id) return false;
  if (!addReceived(p, id, keep)) return false;
  const body = parseCommandBody(rawBody);
  if (!body) return true;
  const before = clone(save.profiles[pid]);
  const events: GameEvent[] = [];
  try {
    runBody(save, { ...ctx, emit: e => { events.push(e); } }, pid, body);
  } catch (err) {
    console.error('[cloud] a command could not be applied', err);
    save.profiles[pid] = before;
    return true;
  }
  for (const e of events) ctx.emit(e);
  return true;
}

/**
 * Queue a command for a copy (nothing for a local player or an unknown one). The action itself has
 * already been applied to the copy by the caller. Returns the command id, or null.
 */
export function queueCommand(save: SaveFile, ctx: Ctx, to: ProfileId, body: CommandBody): string | null {
  const cloud = save.cloud;
  if (!cloud || !isCopy(save, to)) return null;
  let id = uid('cmd', ctx.rng, 12);
  while (!ID_RE.test(id) || cloud.outbox.some(c => c.id === id)) id = uid('cmd', ctx.rng, 12);
  const cmd: CloudCommand = { id, to, at: ctx.now, sent: false, body: clone(body) };
  cloud.outbox.push(cmd);
  cloud.outbox = pruneOutbox(cloud.outbox, ctx.now, false); // ages only with the server's clock (cloudPull)
  return id;
}

/** After a copy was replaced by the server's version: our unconfirmed commands for it, on top, silently. */
export function overlayOutbox(save: SaveFile, ctx: Ctx, pid: ProfileId): number {
  const cloud = save.cloud;
  if (!cloud) return 0;
  const quiet = mutedCtx(ctx);
  let n = 0;
  for (const c of cloud.outbox) if (c.to === pid && applyCommand(save, quiet, pid, c.id, c.body)) n++;
  return n;
}
