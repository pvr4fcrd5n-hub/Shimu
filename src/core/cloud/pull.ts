/**
 * The family cloud actions that change the save (docs/FAMILY_CLOUD.md §4, §5). The network client
 * (src/app/cloud.ts) calls them through the façade with whatever the server answered. Each one is
 * atomic (one game action), safe in any order and any number of times, and never throws on a
 * malformed answer: what cannot be read is ignored ('invalid' when nothing could be used).
 *
 *   link    cloudLink(code)                after "create a family": every player is local
 *   join    cloudJoin(code, snapshot)      after reading a family with a code (§5.5)
 *   unlink  cloudUnlink(opts)              copies go, local players stay, `cloud` is deleted
 *   pull    cloudPull(snapshot)            one round's step 3: document, copies, deletes, moves, commands
 *   adopt   cloudAdopt(...)                a player the client claimed on the server becomes local here
 *   small   cloudPushed / cloudDocPushed / cloudMergeDoc / cloudSent / cloudRemoved / cloudProblem / cloudDropParked
 */
import { CONFIG } from '../config';
import { fail, ok, okVoid, type Ctx, type Result } from '../ctx';
import { SAVE_VERSION, type CloudState, type Ms, type Profile, type ProfileId, type SaveFile } from '../types';
import { getProfile } from '../common';
import { ensureDay, refreshAllLifeQuests } from '../quests';
import { forgetInFamily, removePlayer } from '../family';
import { returnDoorPresents, returnUnsentPresents } from '../gifts';
import { isObj } from '../save/validate';
import { uid } from '../util/id';
import { applyCommand, isNewerCommand, overlayOutbox, queueCommand } from './commands';
import { applyDoc, familyDoc, mergeDocs, mergeOrder } from './merge';
import {
  clockAgrees, cloudDevice, emptyCloud, isCloudId, markFeedLettersReceived, normalizeCode, pruneOutbox, pruneParked, settleOutbox,
} from './state';
import { packPlayer, playerTextVersion, profileSum, progressSum, stableStringify, unpackDoc, unpackPlayer, type FamilyDoc } from './text';

// ───────────── what the server answered ─────────────

/** One player row of the family listing, with `data` when the client fetched it (`GET …/p/<id>`). */
export interface CloudRow { id: ProfileId; rev: number; at: Ms; device: string; deleted: boolean; card?: string; data?: string }
/** One waiting command of the listing. */
export interface CloudListedCommand { id: string; to: ProfileId; at: Ms; body: string }
/**
 * The family listing (`GET /f/<code>`) plus the data the client fetched for some players:
 * `{ now, doc: { rev, body? }, profiles: [{ id, rev, at, device, deleted, card?, data? }], commands: [{ id, to, at, body }] }`.
 */
export interface CloudSnapshot {
  now: Ms;
  doc: { rev: number; body?: string };
  profiles: CloudRow[];
  commands: CloudListedCommand[];
  /** Ids of every listed command, also ones too malformed to use (they are still on the server). */
  listed: Set<string>;
}

const isRev = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 1e12;
const isTime = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
/** A device id as the server accepts it (every row it stores carries one). */
const DEVICE_RE = /^[A-Za-z0-9_.:-]{1,64}$/;
const isDevice = (v: unknown): v is string => typeof v === 'string' && DEVICE_RE.test(v);

/** A listing made safe to use, or null when it is not one (then nothing may be decided from it). */
export function parseSnapshot(raw: unknown): CloudSnapshot | null {
  if (!isObj(raw) || !isObj(raw.doc) || !isRev(raw.doc.rev) || !Array.isArray(raw.profiles) || !Array.isArray(raw.commands)) return null;
  const doc: CloudSnapshot['doc'] = { rev: raw.doc.rev };
  if (typeof raw.doc.body === 'string') doc.body = raw.doc.body;
  const profiles: CloudRow[] = [];
  const seenIds = new Set<string>();
  for (const r of raw.profiles) {
    if (!isObj(r) || !isCloudId(r.id) || !isRev(r.rev) || seenIds.has(r.id)) continue;
    // a living row without a real device id cannot say who plays it (it would look like a move)
    if (r.deleted !== true && !isDevice(r.device)) continue;
    seenIds.add(r.id);
    const row: CloudRow = {
      id: r.id, rev: r.rev, at: isTime(r.at) ? r.at : 0, device: isDevice(r.device) ? r.device : '', deleted: r.deleted === true,
    };
    if (typeof r.card === 'string') row.card = r.card;
    if (typeof r.data === 'string') row.data = r.data;
    profiles.push(row);
  }
  const commands: CloudListedCommand[] = [];
  const listed = new Set<string>();
  for (const c of raw.commands) {
    if (!isObj(c) || typeof c.id !== 'string') continue;
    listed.add(c.id);
    if (!isCloudId(c.id) || !isCloudId(c.to)) continue;
    commands.push({ id: c.id, to: c.to, at: isTime(c.at) ? c.at : 0, body: typeof c.body === 'string' ? c.body : '' });
  }
  commands.sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { now: isTime(raw.now) ? raw.now : NaN, doc, profiles, commands, listed };
}

/** Server time → this device's clock (`at + (device now − server now)`). */
const toDevice = (snap: CloudSnapshot, ctx: Ctx, at: Ms): Ms => (Number.isFinite(snap.now) ? at + (ctx.now - snap.now) : at);

// ───────────── shared pieces ─────────────

/** Put a player's data in the save as a copy (or a local player), keeping its place in the order. */
function putProfile(save: SaveFile, p: Profile): void {
  save.profiles[p.id] = p;
  if (!save.order.includes(p.id)) save.order.push(p.id);
  if (save.cloud?.pending) {
    save.cloud.pending = save.cloud.pending.filter(id => id !== p.id);
    if (!save.cloud.pending.length) delete save.cloud.pending;
  }
}

/** Every profile once in `order`, in `want`'s order first. */
function settleOrder(save: SaveFile, want: readonly ProfileId[]): void {
  const out: ProfileId[] = [];
  for (const id of [...want, ...save.order, ...Object.keys(save.profiles)]) if (getProfile(save, id) && !out.includes(id)) out.push(id);
  save.order = out;
}

/** The roster order of the last merged document first (players that just arrived take their place), then ours. */
function settleByDoc(save: SaveFile): void {
  let base: ProfileId[] = [];
  try {
    const raw = save.cloud?.docBase ? JSON.parse(save.cloud.docBase) as { order?: unknown } : null;
    if (raw && Array.isArray(raw.order)) base = raw.order.filter((x): x is string => typeof x === 'string');
  } catch { base = []; }
  settleOrder(save, mergeOrder(base, save.order, new Set(save.cloud?.removed ?? [])));
}

/** The active player stops being played here: back to the title screen. */
function leaveIfActive(save: SaveFile, pid: ProfileId): void {
  if (save.activeProfile === pid) save.activeProfile = null;
}

export type DocMerge = 'merged' | 'same' | 'update' | 'invalid';

/**
 * Three-way merge of the server's family document into the save (§5.1). Records the server text as
 * the next base. `gone` = players deleted (by another device, or here and not told yet).
 */
function mergeDocInto(save: SaveFile, ctx: Ctx, doc: { rev: number; body?: string }, gone: ReadonlySet<ProfileId>): DocMerge {
  const cloud = save.cloud!;
  if (doc.body === undefined) return 'same';
  const theirs = unpackDoc(doc.body);
  if (!theirs.ok) return theirs.why;
  if (theirs.value === null) {
    // nobody wrote one yet: ours is uploaded (step 5)
    cloud.docRev = doc.rev;
    cloud.docBase = '';
    return 'same';
  }
  const baseR = cloud.docBase ? unpackDoc(cloud.docBase) : null;
  const base = baseR && baseR.ok ? baseR.value : null;
  const mine = familyDoc(save);
  const merged = mergeDocs(base, mine, theirs.value, gone);
  const before = stableStringify(mine);
  writeDoc(save, merged, gone);
  cloud.docRev = doc.rev;
  cloud.docBase = doc.body;
  const changed = stableStringify(familyDoc(save)) !== before;
  if (changed) refreshAllLifeQuests(save, ctx);
  return changed ? 'merged' : 'same';
}

function writeDoc(save: SaveFile, doc: FamilyDoc, gone: ReadonlySet<ProfileId>): void {
  applyDoc(save, doc);
  settleOrder(save, doc.order);
  for (const id of gone) if (!getProfile(save, id)) forgetInFamily(save, id);
  // the document's place for players whose data has not arrived yet
  const cloud = save.cloud!;
  const pending = doc.order.filter(id => !getProfile(save, id) && !gone.has(id));
  if (pending.length) cloud.pending = [...new Set([...(cloud.pending ?? []), ...pending])];
}

// ───────────── link, join, unlink ─────────────

/**
 * "Crear código de familia": the server made a family (`POST /families` → `{ code }`). Every player
 * becomes local; the first round uploads the document and the players. Allowed when not linked, and
 * on a linked save whose code the server forgot (`problem: 'gone'`: "upload the family again"):
 * then copies leave (their own devices keep them) and parked progress stays.
 */
export function cloudLink(save: SaveFile, ctx: Ctx, rawCode: unknown): Result<{ code: string }> {
  const code = normalizeCode(rawCode);
  if (!code) return fail('invalid');
  const prev = save.cloud;
  if (prev && prev.problem !== 'gone') return fail('already_done');
  if (prev) {
    returnUnsentPresents(save, ctx);
    for (const id of save.order.slice()) if (!prev.local.includes(id)) removePlayer(save, id);
  }
  const local = save.order.filter(id => save.profiles[id]);
  const next = emptyCloud(code, local);
  next.device = newCloudDevice(ctx);
  if (prev) next.parked = prev.parked;
  else for (const id of local) markFeedLettersReceived(save, save.profiles[id]);
  save.cloud = next;
  return ok({ code });
}

/**
 * A fresh device id for the family, made by every link and join: a save copied to another device
 * (backup code, a second tablet) can never pass for this one, so moves are always noticed.
 */
function newCloudDevice(ctx: Ctx): string {
  return uid('dev', ctx.rng, 12);
}

export interface CloudJoinResult {
  /** Players played here now (ours that came along). */
  local: ProfileId[];
  /** Players of the family that play on other devices (copies here). */
  copies: ProfileId[];
  /** Ours that the family already had from another device: the server's version won, ours is parked. */
  parked: ProfileId[];
  /**
   * Ours whose id the family once deleted (old id → new id): they keep playing here under a fresh
   * id (else the first round would delete them). Only present when it happened.
   */
  renamed?: Record<ProfileId, ProfileId>;
}

/**
 * "Unirme con un código" (§5.5): `snapshot` is the family listing with `data` for every player that
 * is not deleted. Nothing changes when it fails:
 *  - `already_done` this device is already linked; `invalid` bad code, or a listing or player that
 *    cannot be read (fetch them all and try again);
 *  - `locked` the family uses a newer version of the game (reopen Shimu so it updates);
 *  - `limit_reached` together there would be more than CONFIG.limits.maxProfiles players.
 * The server document, when not empty, replaces the family settings here, except the own goals
 * (Mis metas) of players that come along. A player on both sides (same id): the server version
 * wins and becomes a copy here; ours is parked (§5.4, "Usar este avance") unless both are exactly
 * the same. (Every join makes a fresh device id, so no server row can carry this device's id yet.)
 */
export function cloudJoin(save: SaveFile, ctx: Ctx, rawCode: unknown, raw: unknown): Result<CloudJoinResult> {
  const code = normalizeCode(rawCode);
  if (!code) return fail('invalid');
  if (save.cloud) return fail('already_done');
  const snap = parseSnapshot(raw);
  if (!snap) return fail('invalid');
  const rows = snap.profiles.filter(r => !r.deleted);
  // read everything first: a refusal must change nothing
  const theirs = new Map<ProfileId, Profile>();
  for (const r of rows) {
    const u = unpackPlayer(r.data, r.id);
    if (!u.ok) return fail(u.why === 'update' ? 'locked' : 'invalid');
    theirs.set(r.id, u.value);
  }
  const docR = snap.doc.body === undefined ? ({ ok: true, value: null } as const) : unpackDoc(snap.doc.body);
  if (!docR.ok) return fail(docR.why === 'update' ? 'locked' : 'invalid');
  const all = new Set<ProfileId>([...save.order.filter(id => save.profiles[id]), ...theirs.keys()]);
  if (all.size > CONFIG.limits.maxProfiles) return fail('limit_reached');

  // a player of ours whose id the family once deleted (a tombstone: the id can never be uploaded,
  // and the first round would delete the player here) keeps playing under a fresh id
  const renamed: Record<ProfileId, ProfileId> = {};
  const tombs = new Set(snap.profiles.filter(r => r.deleted).map(r => r.id));
  const taken = new Set<string>([...Object.keys(save.profiles), ...snap.profiles.map(r => r.id)]);
  for (const id of save.order.slice()) {
    if (!tombs.has(id) || !getProfile(save, id)) continue;
    let fresh = uid('p', ctx.rng);
    while (taken.has(fresh) || !isCloudId(fresh)) fresh = uid('p', ctx.rng);
    taken.add(fresh);
    rekeyPlayer(save, id, fresh);
    renamed[id] = fresh;
  }

  const feedBefore = save.family.remote.applied.slice();
  const ours = save.order.filter(id => save.profiles[id]);
  const local: ProfileId[] = [];
  const parked: Record<ProfileId, { at: Ms; data: string }> = {};
  const parkedIds: ProfileId[] = [];
  const clashed: ProfileId[] = [];
  for (const id of ours) {
    if (!theirs.has(id)) { local.push(id); continue; }
    clashed.push(id);
    if (profileSum(save.profiles[id]) !== profileSum(theirs.get(id)!)) {
      parked[id] = { at: ctx.now, data: packPlayer(save.profiles[id]) };
      parkedIds.push(id);
    }
  }
  const cloud = emptyCloud(code, local);
  cloud.device = newCloudDevice(ctx);
  cloud.parked = parked;
  save.cloud = cloud;
  for (const id of local) markFeedLettersReceived(save, save.profiles[id], feedBefore);

  // the family document
  let wantOrder: ProfileId[] = ours;
  if (docR.value) {
    const doc = docR.value;
    const keptGoals = Object.values(save.family.tasks)
      .filter(t => t.source === 'self' && t.assignees !== 'all' && t.assignees.every(a => local.includes(a)));
    const claimed = { ...doc.team.claimed };
    for (const id of local) {
      const mineList = save.family.team.claimed[id] ?? [];
      claimed[id] = [...new Set([...(claimed[id] ?? []), ...mineList])];
    }
    const joined: FamilyDoc = {
      ...doc,
      pin: doc.pin || save.family.pin, // an empty PIN never replaces a set one (merge.ts mergePin)
      tasks: { ...doc.tasks },
      team: { claimed },
      feed: [...new Set([...doc.feed, ...feedBefore])],
      order: mergeOrder(doc.order, ours, new Set()),
    };
    for (const t of keptGoals) if (!joined.tasks[t.id]) joined.tasks[t.id] = JSON.parse(JSON.stringify(t));
    applyDoc(save, joined);
    wantOrder = joined.order;
    cloud.docRev = snap.doc.rev;
    cloud.docBase = snap.doc.body ?? '';
  } else {
    cloud.docRev = snap.doc.rev;
    cloud.docBase = '';
  }

  // the server's players become copies (ours that clashed are parked above)
  const copies: ProfileId[] = [];
  for (const r of rows) {
    cloud.seen[r.id] = { rev: r.rev, at: toDevice(snap, ctx, r.at), device: r.device };
    if (local.includes(r.id)) continue;
    putProfile(save, theirs.get(r.id)!);
    copies.push(r.id);
    leaveIfActive(save, r.id);
    if (clashed.includes(r.id)) ctx.emit({ type: 'cloud_moved', profile: r.id, name: save.profiles[r.id].name });
  }
  settleOrder(save, wantOrder);
  for (const id of copies) { ensureDay(save, ctx, id); overlayOutbox(save, ctx, id); }
  refreshAllLifeQuests(save, ctx);
  cloud.lastSyncAt = ctx.now;
  return ok({ local, copies, parked: parkedIds, ...(Object.keys(renamed).length ? { renamed } : {}) });
}

/**
 * Give a player of this save another id everywhere the save names it (the profile, the roster, the
 * active player, tasks, claims, other players' daily marks and letters). Only for `cloudJoin`, before
 * the save is linked.
 */
function rekeyPlayer(save: SaveFile, from: ProfileId, to: ProfileId): void {
  const p = save.profiles[from];
  delete save.profiles[from];
  p.id = to;
  save.profiles[to] = p;
  save.order = save.order.map(x => (x === from ? to : x));
  if (save.activeProfile === from) save.activeProfile = to;
  for (const t of Object.values(save.family.tasks)) {
    if (t.assignees !== 'all') t.assignees = t.assignees.map(x => (x === from ? to : x));
  }
  const claimed = save.family.team.claimed;
  if (Object.prototype.hasOwnProperty.call(claimed, from)) { claimed[to] = claimed[from]; delete claimed[from]; }
  for (const q of Object.values(save.profiles)) {
    for (const k of Object.keys(q.world.flags)) {
      if (!k.includes(from)) continue;
      q.world.flags[k.split(from).join(to)] = q.world.flags[k];
      delete q.world.flags[k];
    }
    for (const l of q.mailbox) if (l.from.id === from) l.from = { ...l.from, id: to };
  }
}

/**
 * "Desconectar este dispositivo": copies are removed, local players stay and keep working offline,
 * `cloud` is deleted (the server is not told). Refused with `not_allowed` while there is parked
 * progress, unless `discardParked` (the parent chose: it would be lost).
 */
export function cloudUnlink(save: SaveFile, ctx: Ctx, opts: { discardParked?: boolean } = {}): Result {
  const cloud = save.cloud;
  if (!cloud) return fail('not_found');
  if (Object.keys(cloud.parked).length && opts?.discardParked !== true) return fail('not_allowed');
  returnUnsentPresents(save, ctx);
  for (const id of save.order.slice()) if (!cloud.local.includes(id)) removePlayer(save, id);
  delete save.cloud;
  if (save.activeProfile && !save.profiles[save.activeProfile]) save.activeProfile = save.order[0] ?? null;
  return okVoid;
}

// ───────────── pull ─────────────

export interface CloudPullResult {
  /** Local players another device took over: they are copies now (`cloud_moved`). */
  moved: ProfileId[];
  /** Players deleted on another device: gone from this save (`cloud_removed`). */
  removed: ProfileId[];
  /** Copies replaced by the server's version. */
  refreshed: ProfileId[];
  /**
   * Copies whose row this device wrote: a claim whose answer was lost (the app closed between the
   * claim and the adopt). They are played here now, exactly as `cloudAdopt` would have made them.
   */
  adopted: ProfileId[];
  /** Commands for local players applied now (each at most once). */
  applied: number;
  /** Listed players whose data this pull needed and did not get: fetch them and pull again. */
  need: ProfileId[];
  /** The family document: merged into the save, already the same, or not usable. */
  doc: DocMerge;
  problem: CloudState['problem'];
  /** Another round is worth it now (`need` is not empty). */
  again: boolean;
}

/**
 * One round's pull (§4 step 3), atomic: merge the family document (§5.1), handle deleted players
 * (§5.3), moves and lost answers (§5.4), refresh copies (§5.2), apply waiting commands for local
 * players (§6) with their normal events, drop sent outbox entries the server no longer lists.
 * `invalid` (nothing changed) when the listing itself cannot be read.
 */
export function cloudPull(save: SaveFile, ctx: Ctx, raw: unknown): Result<CloudPullResult> {
  const cloud = save.cloud;
  if (!cloud) return fail('not_found');
  const snap = parseSnapshot(raw);
  if (!snap) return fail('invalid');
  let update = false;
  const res: CloudPullResult = { moved: [], removed: [], refreshed: [], adopted: [], applied: 0, need: [], doc: 'same', problem: null, again: false };

  // 1. deleted players (§5.3): any device, also when local here
  const gone = new Set<ProfileId>(cloud.removed);
  for (const r of snap.profiles) {
    if (!r.deleted) continue;
    gone.add(r.id);
    cloud.removed = cloud.removed.filter(id => id !== r.id);
    delete cloud.seen[r.id];
    delete cloud.parked[r.id];
    const p = getProfile(save, r.id);
    if (!p) continue;
    const name = p.name;
    const wasActive = save.activeProfile === r.id;
    returnDoorPresents(save, ctx, r.id);
    removePlayer(save, r.id);
    if (wasActive) save.activeProfile = null;
    res.removed.push(r.id);
    ctx.emit({ type: 'cloud_removed', profile: r.id, name });
  }
  if (cloud.pending) {
    cloud.pending = cloud.pending.filter(id => !gone.has(id));
    if (!cloud.pending.length) delete cloud.pending;
  }

  // 2. the family document
  res.doc = mergeDocInto(save, ctx, snap.doc, gone);
  if (res.doc === 'update') update = true;

  // 3. players
  const playedHere = new Set(cloud.local);
  for (const r of snap.profiles) {
    if (r.deleted || gone.has(r.id)) continue;
    const seen = cloud.seen[r.id];
    if (cloud.local.includes(r.id) && save.profiles[r.id]) {
      if (r.device === cloudDevice(save)) {
        // our own upload whose answer got lost: take the revision, forget the fingerprint
        if (!seen || seen.rev !== r.rev) cloud.seen[r.id] = { rev: r.rev, at: toDevice(snap, ctx, r.at), device: r.device };
        continue;
      }
      if (seen && seen.rev === r.rev && seen.device === r.device) continue;
      // moved away: never-uploaded changes are parked first, then the player becomes a copy
      const p = save.profiles[r.id];
      if (!seen || profileSum(p) !== seen.sum) {
        // …unless all that differs from the data the family has now is play-time bookkeeping
        // (it ticks every half minute while a child plays): nothing real to keep, no "Avance guardado"
        const there = r.data !== undefined ? unpackPlayer(r.data, r.id) : null;
        if (!there?.ok || progressSum(p) !== progressSum(there.value)) cloud.parked[r.id] = { at: ctx.now, data: packPlayer(p) };
      }
      cloud.local = cloud.local.filter(id => id !== r.id);
      forwardPresents(save, ctx, p, playedHere, seen?.at ?? 0);
      delete cloud.seen[r.id];
      leaveIfActive(save, r.id);
      res.moved.push(r.id);
      ctx.emit({ type: 'cloud_moved', profile: r.id, name: p.name });
    } else if (cloud.local.includes(r.id)) {
      continue; // a local id without a player (cannot happen after normalization)
    }
    // a copy, or a player we do not have yet
    const now = cloud.seen[r.id];
    if (r.data === undefined) {
      if (!save.profiles[r.id] || !now || now.rev !== r.rev) res.need.push(r.id);
      continue;
    }
    if (save.profiles[r.id] && now && now.rev === r.rev && now.device === r.device) continue; // nothing new
    const u = unpackPlayer(r.data, r.id);
    if (!u.ok) {
      if (u.why === 'update') update = true;
      continue; // keep what we show; never overwrite with what we cannot read
    }
    if (r.device === cloudDevice(save) && !cloud.removed.includes(r.id)) {
      // a row only this device writes (its id is fresh for every link): our own claim ("Traer
      // aquí", "Usar este avance") whose answer never arrived (the app closed in between)
      becomeLocal(save, ctx, r.id, r.rev, toDevice(snap, ctx, r.at), u.value, r.data);
      res.adopted.push(r.id);
      continue;
    }
    // A row written by an older version of the game cannot carry what that version does not know.
    // If it would take away the pet this device still holds of the player, that copy is kept aside
    // ("Avance guardado"): an out-of-date device must never be able to erase a pet for good.
    const had = save.profiles[r.id];
    if (had?.pet && !u.value.pet && !cloud.parked[r.id] && (playerTextVersion(r.data) ?? SAVE_VERSION) < SAVE_VERSION) {
      cloud.parked[r.id] = { at: ctx.now, data: packPlayer(had) };
    }
    putProfile(save, u.value);
    cloud.seen[r.id] = { rev: r.rev, at: toDevice(snap, ctx, r.at), device: r.device };
    ensureDay(save, ctx, r.id); // silent: it is a copy
    overlayOutbox(save, ctx, r.id);
    res.refreshed.push(r.id);
  }
  // players listed and not deleted whose data never arrived keep their place in the shared order
  const waiting = res.need.filter(id => !save.profiles[id]);
  if (waiting.length) cloud.pending = [...new Set([...(cloud.pending ?? []), ...waiting])];
  if (res.refreshed.length) settleByDoc(save);
  if (res.refreshed.length && res.doc !== 'merged') {
    // today's lists of the fresh copies follow this device's tasks (display only; never uploaded)
    refreshAllLifeQuests(save, ctx);
  }

  // 4. waiting commands for local players, each at most once, with their normal events
  // (ids still listed are never forgotten from `received` to make room: they would come back)
  for (const c of snap.commands) {
    if (!cloud.local.includes(c.to) || !save.profiles[c.to]) continue;
    if (isNewerCommand(c.body)) { update = true; continue; } // from a newer version: it waits
    if (applyCommand(save, ctx, c.to, c.id, c.body, snap.listed)) res.applied++;
  }

  // 5. outbox: entries already sent that the server no longer lists were confirmed (or expired)
  const clockOk = clockAgrees(ctx.now, snap.now);
  cloud.outbox = pruneOutbox(settleOutbox(cloud.outbox, snap.listed, ctx.now), ctx.now, clockOk);

  // 6. upkeep
  if (clockOk) pruneParked(cloud, ctx.now);
  cloud.problem = update ? 'update' : null;
  cloud.lastSyncAt = ctx.now;
  res.problem = cloud.problem;
  res.again = res.need.length > 0;
  return ok(res);
}

/**
 * A player moved away while this device did not know it: a present given to them here since their last
 * upload is only in the progress set aside, so it goes after them as a message (the same letter id: if
 * that progress is used later, it is not there twice).
 */
function forwardPresents(save: SaveFile, ctx: Ctx, p: Profile, givers: ReadonlySet<ProfileId>, uploadedAt: Ms): void {
  // (a parent's too, also one that has not arrived)
  for (const letter of p.mailbox) {
    if (!letter.wrap || letter.claimed || !letter.gift?.items?.length || letter.sentAt <= uploadedAt) continue;
    if (letter.from.kind === 'parent' || (letter.from.id && givers.has(letter.from.id))) queueCommand(save, ctx, p.id, { t: 'letter', letter });
  }
}

/**
 * A `409` on `PUT …/doc`: merge the server's text (`{ rev, body }` of the answer) and try again
 * with `cloudDocPush`. `locked` when it is from a newer version (problem 'update').
 */
export function cloudMergeDoc(save: SaveFile, ctx: Ctx, raw: unknown): Result<{ doc: DocMerge }> {
  const cloud = save.cloud;
  if (!cloud) return fail('not_found');
  if (!isObj(raw) || !isRev(raw.rev) || typeof raw.body !== 'string') return fail('invalid');
  const gone = new Set<ProfileId>(cloud.removed);
  const r = mergeDocInto(save, ctx, { rev: raw.rev, body: raw.body }, gone);
  if (r === 'update') { cloud.problem = 'update'; return fail('locked'); }
  if (r === 'invalid') return fail('invalid');
  return ok({ doc: r });
}

// ───────────── moves: adopt, parked ─────────────

export interface AdoptInput { id: ProfileId; rev: number; at?: Ms; data: string }

/**
 * The client claimed a player on the server for this device (§5.4 "Traer aquí": PUT the fetched
 * data with this device's id and the fetched revision; "Usar este avance": PUT the parked data with
 * `force`) and the server said yes with revision `rev`. The player becomes local here with that
 * data; parked progress that is exactly this data is used up. Our messages for it that were never
 * sent are applied here at once (they were meant for it); sent ones come back with the next listing.
 */
export function cloudAdopt(save: SaveFile, ctx: Ctx, input: AdoptInput): Result {
  const cloud = save.cloud;
  if (!cloud) return fail('not_found');
  if (!isObj(input) || !isCloudId(input.id) || !isRev(input.rev) || typeof input.data !== 'string') return fail('invalid');
  if (cloud.removed.includes(input.id)) return fail('not_found');
  const u = unpackPlayer(input.data, input.id);
  if (!u.ok) {
    if (u.why === 'update') { cloud.problem = 'update'; return fail('locked'); }
    return fail('invalid');
  }
  becomeLocal(save, ctx, input.id, input.rev, isTime(input.at) ? input.at : ctx.now, u.value, input.data);
  return okVoid;
}

/** A player claimed on the server for this device becomes local here with that data (§5.4). */
function becomeLocal(save: SaveFile, ctx: Ctx, id: ProfileId, rev: number, at: Ms, p: Profile, data: string): void {
  const cloud = save.cloud!;
  putProfile(save, p);
  if (!cloud.local.includes(id)) cloud.local.push(id);
  cloud.seen[id] = { rev, at, device: cloudDevice(save), sum: profileSum(p) };
  if (cloud.parked[id]?.data === data) delete cloud.parked[id];
  for (const c of cloud.outbox.filter(x => x.to === id)) applyCommand(save, ctx, id, c.id, c.body);
  cloud.outbox = cloud.outbox.filter(c => c.to !== id || c.sent);
  settleByDoc(save);
  ensureDay(save, ctx, id);
}

/** "Descartar" parked progress. */
export function cloudDropParked(save: SaveFile, _ctx: Ctx, id: ProfileId): Result {
  const cloud = save.cloud;
  if (!cloud || typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(cloud.parked, id)) return fail('not_found');
  delete cloud.parked[id];
  return okVoid;
}

// ───────────── small answers ─────────────

/** `PUT …/p/<id>` said `{ rev }`: record the revision and the fingerprint of what was uploaded. */
export function cloudPushed(save: SaveFile, ctx: Ctx, id: ProfileId, rev: number, sum: string): Result {
  const cloud = save.cloud;
  if (!cloud) return fail('not_found');
  if (!isRev(rev) || typeof sum !== 'string' || !sum) return fail('invalid');
  if (typeof id !== 'string' || !cloud.local.includes(id) || !save.profiles[id]) return fail('not_found');
  const seen = cloud.seen[id];
  if (seen && seen.rev > rev && seen.device === cloudDevice(save)) return fail('already_done'); // an older answer arriving late
  cloud.seen[id] = { rev, at: ctx.now, device: cloudDevice(save), sum };
  return okVoid;
}

/** `PUT …/doc` said `{ rev }`: `body` (what was sent) is the base of the next merge. */
export function cloudDocPushed(save: SaveFile, _ctx: Ctx, rev: number, body: string): Result {
  const cloud = save.cloud;
  if (!cloud) return fail('not_found');
  if (!isRev(rev) || typeof body !== 'string') return fail('invalid');
  if (rev < cloud.docRev) return fail('already_done');
  cloud.docRev = rev;
  cloud.docBase = body;
  return okVoid;
}

/** `POST …/commands` succeeded for these ids. */
export function cloudSent(save: SaveFile, _ctx: Ctx, ids: unknown): Result<number> {
  const cloud = save.cloud;
  if (!cloud) return fail('not_found');
  if (!Array.isArray(ids)) return fail('invalid');
  const set = new Set(ids.filter((x): x is string => typeof x === 'string'));
  let n = 0;
  for (const c of cloud.outbox) if (set.has(c.id) && !c.sent) { c.sent = true; n++; }
  return ok(n);
}

/** `DELETE …/p/<id>` succeeded: the server knows this player was deleted. */
export function cloudRemoved(save: SaveFile, _ctx: Ctx, id: ProfileId): Result {
  const cloud = save.cloud;
  if (!cloud) return fail('not_found');
  if (!cloud.removed.includes(id)) return fail('not_found');
  cloud.removed = cloud.removed.filter(x => x !== id);
  return okVoid;
}

/** The client learned something about the family: 'gone' (404 on the family code), 'update', or null (all good). */
export function cloudProblem(save: SaveFile, _ctx: Ctx, problem: unknown): Result {
  const cloud = save.cloud;
  if (!cloud) return fail('not_found');
  if (problem !== null && problem !== 'update' && problem !== 'gone') return fail('invalid');
  cloud.problem = problem;
  return okVoid;
}
