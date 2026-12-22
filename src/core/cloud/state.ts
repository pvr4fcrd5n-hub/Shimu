/**
 * Family cloud: the words of docs/FAMILY_CLOUD.md §2 as small pure helpers.
 *  - linked: the save has `cloud`; not linked = today's game, untouched (no network).
 *  - local: a player played on this device (`cloud.local`); only this device uploads them.
 *  - copy: a player of the family who plays on another device; read-only here.
 * No imports from game modules (quests, family…) so every module can use these.
 */
import { CONFIG } from '../config';
import type { Ctx } from '../ctx';
import type { CloudCommand, CloudState, GameEvent, Ms, Profile, ProfileId, SaveFile } from '../types';

// ───────────── family code ─────────────

/** Letters and digits that cannot be mistaken for one another (the server's alphabet). */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
export const CODE_LENGTH = 10;

/** "abcde-fghjk" → "ABCDEFGHJK"; null when it cannot be a family code. */
export function normalizeCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const s = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (s.length !== CODE_LENGTH) return null;
  for (const ch of s) if (!CODE_ALPHABET.includes(ch)) return null;
  return s;
}

/** "ABCDEFGHJK" → "ABCDE-FGHJK" (how the parent area shows it). */
export function formatCode(code: string): string {
  return code.length === CODE_LENGTH ? `${code.slice(0, 5)}-${code.slice(5)}` : code;
}

/**
 * Player and command ids the server accepts, and that are safe as object keys here: never a name
 * every object already answers to (`constructor`, `toString`, `__proto__`…), which would make
 * `save.profiles[id]` look like a player that is not there.
 */
const ID_RE = /^[A-Za-z0-9_-]{1,48}$/;
export function isCloudId(v: unknown): v is string {
  return typeof v === 'string' && ID_RE.test(v) && !(v in Object.prototype) && v !== 'prototype';
}

/** Words shown to the family about the cloud (Spanish, Mexico). */
export const CLOUD_TEXT = {
  /** `selectProfile` on a copy. */
  playsElsewhere: 'Ese jugador juega en otro dispositivo.',
  /** The `cloud_moved` event, for the title screen. */
  moved: (name: string): string => `${name} ahora juega en otro dispositivo.`,
  /** The `cloud_removed` event. */
  removed: (name: string): string => `${name} ya no está en la familia.`,
} as const;

// ───────────── linked, local, copy ─────────────

export function isLinked(save: SaveFile): boolean {
  return !!save.cloud;
}

/** Played on this device: every player of an unlinked save, or one in `cloud.local`. */
export function isLocal(save: SaveFile, pid: ProfileId): boolean {
  return !save.cloud || save.cloud.local.includes(pid);
}

/** A player of the family who plays on another device (exists here, linked, not local). */
export function isCopy(save: SaveFile, pid: ProfileId): boolean {
  return !!save.cloud && Object.prototype.hasOwnProperty.call(save.profiles, pid) && !save.cloud.local.includes(pid);
}

/** This device's id for the family cloud (the `device` of its uploads). */
export function cloudDevice(save: SaveFile): string {
  return save.cloud?.device ?? save.deviceId;
}

/** The local players that exist, in display order. */
export function localIds(save: SaveFile): ProfileId[] {
  return save.order.filter(id => save.profiles[id] && isLocal(save, id));
}

/** A fresh cloud state (nothing seen, nothing sent). */
export function emptyCloud(code: string, local: ProfileId[]): CloudState {
  return { code, local: [...local], docRev: 0, docBase: '', seen: {}, outbox: [], removed: [], parked: {}, lastSyncAt: null, problem: null };
}

/**
 * Feed letters the family already imported (`family.remote.applied`, `letter:<id>`) count as
 * received by this player (`feed:letter:<id>`), so linking or creating a player never brings an old
 * feed letter back.
 */
export function markFeedLettersReceived(save: SaveFile, p: Profile, keys: readonly string[] = save.family.remote.applied): void {
  for (const key of keys) if (key.startsWith('letter:')) addReceived(p, `feed:${key}`);
}

// ───────────── events about copies ─────────────

/** Events that are about the cloud itself and pass even when they name a copy. */
const CLOUD_EVENTS = new Set<GameEvent['type']>(['cloud_moved', 'cloud_removed']);

/** True for a game event about a copy (a new day, a reward, a letter… of a player on another device). */
export function aboutCopy(save: SaveFile, e: GameEvent): boolean {
  if (!save.cloud || CLOUD_EVENTS.has(e.type)) return false;
  const pid = (e as { profile?: unknown }).profile;
  return typeof pid === 'string' && isCopy(save, pid);
}

/** The same ctx with every event dropped (copies are rolled and overlaid silently). */
export function mutedCtx(ctx: Ctx): Ctx {
  return { ...ctx, emit: () => {} };
}

/** `ctx` for work on `pid`: muted when that player is a copy. */
export function ctxFor(save: SaveFile, ctx: Ctx, pid: ProfileId): Ctx {
  return isCopy(save, pid) ? mutedCtx(ctx) : ctx;
}

// ───────────── small upkeep ─────────────

/**
 * Remember a command id on a player (at most once; newest last; capped). Returns false if it was
 * there. `keep`: ids the server still lists; they are never the ones forgotten to make room (a
 * forgotten id that is listed again would be applied a second time), so with a long queue the list
 * may hold more than CONFIG.cloud.receivedMax for a while (the server keeps at most 400 messages).
 */
export function addReceived(p: Profile, id: string, keep?: ReadonlySet<string>): boolean {
  if (!Array.isArray(p.received)) p.received = [];
  if (p.received.includes(id)) return false;
  p.received.push(id);
  let extra = p.received.length - CONFIG.cloud.receivedMax;
  if (extra <= 0) return true;
  if (!keep) { p.received.splice(0, extra); return true; }
  const out: string[] = [];
  for (const x of p.received) {
    if (extra > 0 && x !== id && !keep.has(x)) { extra--; continue; }
    out.push(x);
  }
  // never more than the server could still list on top of the usual memory
  p.received = out.slice(-(CONFIG.cloud.receivedMax + CONFIG.cloud.serverWaitingMax));
  return true;
}

const DAY_MS = 86_400_000;

/** A message that carries a wrapped present: a player paid for it, so it is never thrown away before it arrives. */
export const carriesPresent = (c: CloudCommand): boolean => c.body.t === 'letter' && !!c.body.letter?.wrap;

/**
 * Drop outbox entries older than CONFIG.cloud.commandDays (only when `byAge`: the device clock is
 * trusted, see `clockAgrees`), then the oldest beyond outboxMax. Never a present.
 */
export function pruneOutbox(outbox: CloudCommand[], now: Ms, byAge = true): CloudCommand[] {
  const fresh = byAge ? outbox.filter(c => !(now - c.at > CONFIG.cloud.commandDays * DAY_MS) || carriesPresent(c)) : outbox;
  let extra = fresh.length - CONFIG.cloud.outboxMax;
  return extra > 0 ? fresh.filter(c => carriesPresent(c) || extra-- <= 0) : fresh;
}

/**
 * The outbox after a listing: an entry already sent that the server no longer lists was confirmed.
 * Except a present as old as the server keeps messages: it may have been swept because its player was
 * away that long, so it is sent again with the same id (applied at most once, `received`). A device
 * clock that jumped only makes it go once more.
 */
export function settleOutbox(outbox: CloudCommand[], listed: ReadonlySet<string>, now: Ms): CloudCommand[] {
  const swept = (c: CloudCommand): boolean => carriesPresent(c) && Math.abs(now - c.at) > (CONFIG.cloud.commandDays - 1) * DAY_MS;
  return outbox.flatMap(c => (!c.sent || listed.has(c.id) ? [c] : swept(c) ? [{ ...c, sent: false, at: now }] : []));
}

/**
 * The device clock agrees with the server's (`now` of a listing) within CONFIG.cloud.clockSkewMaxMs.
 * Ages that throw something away (parked progress, queued messages) are only counted then: a child
 * who sets the tablet's date months ahead to grow plants must not make the parent's choices expire.
 */
export function clockAgrees(deviceNow: Ms, serverNow: Ms): boolean {
  return Number.isFinite(serverNow) && Math.abs(deviceNow - serverNow) <= CONFIG.cloud.clockSkewMaxMs;
}

/** Drop parked progress older than CONFIG.cloud.parkedDays (call only when `clockAgrees`). */
export function pruneParked(cloud: CloudState, now: Ms): void {
  for (const [id, p] of Object.entries(cloud.parked)) {
    if (now - p.at > CONFIG.cloud.parkedDays * DAY_MS) delete cloud.parked[id];
  }
}
