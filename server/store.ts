/**
 * The family cloud in a D1 (SQLite) database.
 *
 * A family is known only by its code, which is never stored: rows are keyed by a hash of it.
 * Everything a family keeps is opaque text to the server (the game packs and unpacks it):
 *   - `doc`: the shared family document (players, tasks, options…), replaced as a whole with a
 *     revision check so two devices can never silently overwrite each other;
 *   - one row per player: a small public `card` (what brothers and sisters see) and the full saved
 *     `data` (the cloud backup, and how a player moves to another device);
 *   - `command`: short messages from one device to the device where a player lives ("mum approved
 *     this task", "your sister sent a Cariñito"), kept until that device confirms them.
 */
import type { D1Like, D1Result, D1Stmt } from './types';

export const SCHEMA: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS family (
     id TEXT PRIMARY KEY,
     created_at INTEGER NOT NULL,
     touched_at INTEGER NOT NULL,
     doc TEXT NOT NULL DEFAULT '',
     doc_rev INTEGER NOT NULL DEFAULT 0
   )`,
  `CREATE TABLE IF NOT EXISTS profile (
     family TEXT NOT NULL,
     id TEXT NOT NULL,
     rev INTEGER NOT NULL,
     updated_at INTEGER NOT NULL,
     device TEXT NOT NULL,
     card TEXT NOT NULL,
     data TEXT NOT NULL,
     prev TEXT,
     deleted INTEGER NOT NULL DEFAULT 0,
     PRIMARY KEY (family, id)
   )`,
  `CREATE TABLE IF NOT EXISTS command (
     family TEXT NOT NULL,
     id TEXT NOT NULL,
     target TEXT NOT NULL,
     created_at INTEGER NOT NULL,
     body TEXT NOT NULL,
     PRIMARY KEY (family, id)
   )`,
  `CREATE TABLE IF NOT EXISTS rate (
     key TEXT PRIMARY KEY,
     win INTEGER NOT NULL,
     n INTEGER NOT NULL
   )`,
];

/** Sizes are counted in characters of the stored text. */
export const LIMITS = {
  doc: 200_000,
  card: 16_000,
  // a row also keeps the copy it replaced, and a database row may not pass 2 MB
  data: 900_000,
  commandBody: 4_000,
  // one request stays far below the platform's cap of 50 database queries per call
  commandsPerPost: 20,
  commandsPerFamily: 400,
  acksPerPost: 30,
  profilesPerFamily: 8,
  /**
   * Bytes one family may keep in all (document, players with their kept copies, messages). A real
   * family uses well under 1 MB (tests/integration/cloud_size.test.ts: a player after 60 days of
   * eager play packs to about 23 kB, 47 kB at worst).
   */
  familyBytes: 6_000_000,
  /**
   * Bytes all families together may ever claim: families × familyBytes stays under this, so the
   * one storage object (1 GB on the platform's free plan, 10 GB on the paid one) can never fill up
   * and stop the families already there. 100 families: this site is for one family.
   */
  storeBytes: 600_000_000,
  /** Deleted players a family keeps as markers; the oldest are dropped past this. */
  tombstonesPerFamily: 32,
  /** A family that never stored anything (the game uploads right after making it) is forgotten after this. */
  emptyDays: 7,
  /** New families one address may start per day (an IPv6 address counts by its /48). */
  createsPerDay: 10,
  /** New families everybody together may start per day (slows down anyone taking up the 100). */
  createsPerDayAll: 50,
  /**
   * Wrong codes one address may try per hour. A household behind a carrier's shared address never
   * mistypes this many; a guesser gets 120 tries an hour against 30^10 codes: hopeless.
   */
  missesPerHour: 120,
  /** Undelivered messages older than this are dropped. */
  commandDays: 60,
  /** A family nobody has written to for this long is forgotten. */
  idleDays: 400,
} as const;

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

export interface ProfileSummary { id: string; rev: number; at: number; device: string; card: string; deleted: boolean }
export interface ProfileFull extends ProfileSummary { data: string }
export interface Command { id: string; to: string; at: number; body: string }
export interface FamilyState { docRev: number; doc: string; profiles: ProfileSummary[]; commands: Command[] }

const changes = (r: D1Result | undefined): number => r?.meta?.changes ?? 0;
const rows = <T>(r: D1Result | undefined): T[] => (r?.results ?? []) as T[];

let ready: WeakSet<object> | null = null;

/** Creates the tables the first time this database is seen (cheap, and nothing to forget at deploy). */
export async function ensureSchema(db: D1Like): Promise<void> {
  ready ??= new WeakSet();
  if (ready.has(db)) return;
  await db.batch(SCHEMA.map(sql => db.prepare(sql)));
  ready.add(db);
}

// ───────────────────────────── rate limits ─────────────────────────────

/** `create` and `miss` count per address; `create_all` counts every new family (`who` = 'all'). */
export type RateKind = 'create' | 'create_all' | 'miss';
const RATE: Record<RateKind, { windowMs: number; max: number }> = {
  create: { windowMs: DAY_MS, max: LIMITS.createsPerDay },
  create_all: { windowMs: DAY_MS, max: LIMITS.createsPerDayAll },
  miss: { windowMs: HOUR_MS, max: LIMITS.missesPerHour },
};
const rateKey = (kind: RateKind, who: string): string => `${kind}:${who}`;
/** Marks the hour the counters were last swept (a key no address can produce). */
const SWEEP_KEY = 'sweep';

/** True while this address is over its limit. Reading costs no write, so being blocked is free for us. */
export async function rateBlocked(db: D1Like, kind: RateKind, who: string, now: number): Promise<boolean> {
  const { windowMs, max } = RATE[kind];
  const row = await db.prepare('SELECT win, n FROM rate WHERE key = ?').bind(rateKey(kind, who)).first<{ win: number; n: number }>();
  return !!row && row.win === Math.floor(now / windowMs) && row.n >= max;
}

export async function rateHit(db: D1Like, kind: RateKind, who: string, now: number): Promise<void> {
  const win = Math.floor(now / RATE[kind].windowMs);
  await db.prepare(
    `INSERT INTO rate (key, win, n) VALUES (?, ?, 1)
     ON CONFLICT(key) DO UPDATE SET n = CASE WHEN rate.win = excluded.win THEN rate.n + 1 ELSE 1 END, win = excluded.win`,
  ).bind(rateKey(kind, who), win).run();
}

/**
 * Forgets the counters whose window is over, at most once an hour (every address that ever missed
 * a code leaves a row; without this a scan from many addresses would grow the table for ever).
 */
export async function sweepRates(db: D1Like, now: number): Promise<number> {
  const hour = Math.floor(now / HOUR_MS);
  const mark = await db.prepare(
    `INSERT INTO rate (key, win, n) VALUES (?, ?, 0)
     ON CONFLICT(key) DO UPDATE SET win = excluded.win WHERE rate.win < excluded.win`,
  ).bind(SWEEP_KEY, hour).run();
  if (changes(mark) !== 1) return 0;
  const r = await db.prepare(
    `DELETE FROM rate WHERE key <> ? AND (
       (key LIKE 'miss:%' AND win < ?) OR ((key LIKE 'create:%' OR key LIKE 'create_all:%') AND win < ?))`,
  ).bind(SWEEP_KEY, hour, Math.floor(now / DAY_MS)).run();
  return changes(r);
}

// ───────────────────────────── space ─────────────────────────────

const B = (col: string): string => `length(CAST(${col} AS BLOB))`;

/** Bytes this family keeps now (see LIMITS.familyBytes). */
export async function familyBytes(db: D1Like, family: string): Promise<number> {
  const r = await db.prepare(
    `SELECT COALESCE((SELECT ${B('doc')} FROM family WHERE id = ?), 0)
          + COALESCE((SELECT SUM(${B('card')} + ${B('data')} + COALESCE(${B('prev')}, 0)) FROM profile WHERE family = ?), 0)
          + COALESCE((SELECT SUM(${B('body')}) FROM command WHERE family = ?), 0) AS n`,
  ).bind(family, family, family).first<{ n: number }>();
  return Number(r?.n ?? 0);
}

/** A write that brings the family from `before` to `after` bytes: allowed within the allowance, or when it frees space. */
const fits = (before: number, after: number): boolean => after <= LIMITS.familyBytes || after <= before;

/** May one more family be made without the families together claiming more than LIMITS.storeBytes? */
export async function roomForFamily(db: D1Like): Promise<boolean> {
  const r = await db.prepare('SELECT COUNT(*) AS n FROM family').first<{ n: number }>();
  return (Number(r?.n ?? 0) + 1) * LIMITS.familyBytes <= LIMITS.storeBytes;
}

const textBytes = (s: string): number => new TextEncoder().encode(s).length;

// ───────────────────────────── families ─────────────────────────────

/** Registers a new family id. False when that id is already taken. */
export async function createFamily(db: D1Like, id: string, now: number): Promise<boolean> {
  const r = await db.prepare('INSERT OR IGNORE INTO family (id, created_at, touched_at) VALUES (?, ?, ?)').bind(id, now, now).run();
  return changes(r) === 1;
}

export async function familyExists(db: D1Like, id: string): Promise<boolean> {
  return !!(await db.prepare('SELECT 1 AS one FROM family WHERE id = ?').bind(id).first());
}

export async function readFamily(db: D1Like, id: string): Promise<FamilyState | null> {
  const [fam, profiles, commands] = await db.batch([
    db.prepare('SELECT doc, doc_rev FROM family WHERE id = ?').bind(id),
    db.prepare('SELECT id, rev, updated_at, device, card, deleted FROM profile WHERE family = ? ORDER BY id').bind(id),
    db.prepare('SELECT id, target, created_at, body FROM command WHERE family = ? ORDER BY created_at, id').bind(id),
  ]);
  const f = rows<{ doc: string; doc_rev: number }>(fam)[0];
  if (!f) return null;
  return {
    docRev: f.doc_rev,
    doc: f.doc,
    profiles: rows<{ id: string; rev: number; updated_at: number; device: string; card: string; deleted: number }>(profiles)
      .map(p => ({ id: p.id, rev: p.rev, at: p.updated_at, device: p.device, card: p.card, deleted: !!p.deleted })),
    commands: rows<{ id: string; target: string; created_at: number; body: string }>(commands)
      .map(c => ({ id: c.id, to: c.target, at: c.created_at, body: c.body })),
  };
}

export async function deleteFamily(db: D1Like, id: string): Promise<void> {
  await db.batch([
    db.prepare('DELETE FROM command WHERE family = ?').bind(id),
    db.prepare('DELETE FROM profile WHERE family = ?').bind(id),
    db.prepare('DELETE FROM family WHERE id = ?').bind(id),
  ]);
}

/**
 * Forgets families nobody has written to for a long time, or that never stored anything at all
 * (called when a new one is made, before counting the room left), and any
 * player or message row whose family is gone (writes check that their family still exists, so
 * none should be left; this sweeps whatever an older version of the server left behind).
 */
export async function purgeIdle(db: D1Like, now: number): Promise<number> {
  const cutoff = now - LIMITS.idleDays * DAY_MS;
  const stale = rows<{ id: string }>(await db.prepare(
    `SELECT id FROM family WHERE touched_at < ?
       OR (created_at < ? AND doc_rev = 0 AND NOT EXISTS (SELECT 1 FROM profile WHERE profile.family = family.id)
           AND NOT EXISTS (SELECT 1 FROM command WHERE command.family = family.id))
     LIMIT 5`,
  ).bind(cutoff, now - LIMITS.emptyDays * DAY_MS).all());
  for (const s of stale) await deleteFamily(db, s.id);
  await db.batch([
    db.prepare('DELETE FROM profile WHERE NOT EXISTS (SELECT 1 FROM family WHERE family.id = profile.family)'),
    db.prepare('DELETE FROM command WHERE NOT EXISTS (SELECT 1 FROM family WHERE family.id = command.family)'),
  ]);
  return stale.length;
}

const touch = (db: D1Like, id: string, now: number): D1Stmt => db.prepare('UPDATE family SET touched_at = ? WHERE id = ?').bind(now, id);
/**
 * Read inside the same batch as a write: whether the family still exists at the moment the write
 * happens (a slow upload can start before another device deletes the family).
 */
const familyCheck = (db: D1Like, id: string): D1Stmt => db.prepare('SELECT 1 AS one FROM family WHERE id = ?').bind(id);
/** SQL condition for writes that must not outlive their family; binds the family id once. */
const FAMILY_ALIVE = 'EXISTS (SELECT 1 FROM family WHERE id = ?)';

// ───────────────────────────── family document ─────────────────────────────

export type PutDoc = { ok: true; rev: number } | { ok: false; rev: number; doc: string } | { ok: false; missing: true } | { ok: false; full: true };

/** Replaces the family document if `baseRev` is still the current revision. */
export async function putDoc(db: D1Like, id: string, baseRev: number, doc: string, now: number): Promise<PutDoc> {
  const old = await db.prepare(`SELECT ${B('doc')} AS n FROM family WHERE id = ? AND doc_rev = ?`).bind(id, baseRev).first<{ n: number }>();
  if (old) {
    const before = await familyBytes(db, id);
    if (!fits(before, before - Number(old.n) + textBytes(doc))) return { ok: false, full: true };
  }
  const r = await db.prepare('UPDATE family SET doc = ?, doc_rev = doc_rev + 1, touched_at = ? WHERE id = ? AND doc_rev = ?').bind(doc, now, id, baseRev).run();
  if (changes(r) === 1) return { ok: true, rev: baseRev + 1 };
  const cur = await db.prepare('SELECT doc, doc_rev FROM family WHERE id = ?').bind(id).first<{ doc: string; doc_rev: number }>();
  if (!cur) return { ok: false, missing: true }; // deleted while this upload was on its way
  return { ok: false, rev: cur.doc_rev, doc: cur.doc };
}

// ───────────────────────────── players ─────────────────────────────

export async function readProfile(db: D1Like, family: string, id: string, which: 'data' | 'prev' = 'data'): Promise<ProfileFull | null> {
  const col = which === 'prev' ? "COALESCE(prev, '')" : 'data';
  const p = await db.prepare(`SELECT id, rev, updated_at, device, card, deleted, ${col} AS data FROM profile WHERE family = ? AND id = ?`)
    .bind(family, id).first<{ id: string; rev: number; updated_at: number; device: string; card: string; deleted: number; data: string }>();
  if (!p) return null;
  return { id: p.id, rev: p.rev, at: p.updated_at, device: p.device, card: p.card, deleted: !!p.deleted, data: p.data };
}

export interface ProfileUpload { baseRev: number; device: string; card: string; data: string; force: boolean }
export type PutProfile =
  | { ok: true; rev: number }
  | { ok: false; reason: 'conflict'; rev: number; at: number; device: string }
  | { ok: false; reason: 'gone' | 'full' | 'no_family' };

/**
 * Stores a player's card and saved data.
 *  - a new player is simply added (up to the family limit);
 *  - an existing one is replaced only when `baseRev` is its current revision, unless `force` — the
 *    device has compared both copies and decided its own is the one to keep;
 *  - when a different device takes a player over, the copy it replaces is kept as `prev` (one step
 *    of undo, so a mix-up between two tablets can be put right);
 *  - a player a parent removed stays removed.
 */
export async function putProfile(db: D1Like, family: string, id: string, up: ProfileUpload, now: number): Promise<PutProfile> {
  const cur = await db.prepare(
    `SELECT rev, updated_at, device, deleted, ${B('card')} + ${B('data')} + COALESCE(${B('prev')}, 0) AS size,
            ${B('data')} AS data_size, COALESCE(${B('prev')}, 0) AS prev_size
     FROM profile WHERE family = ? AND id = ?`,
  ).bind(family, id).first<{ rev: number; updated_at: number; device: string; deleted: number; size: number; data_size: number; prev_size: number }>();
  const before = await familyBytes(db, family);
  const incoming = textBytes(up.card) + textBytes(up.data);
  if (!cur) {
    const count = await db.prepare('SELECT COUNT(*) AS n FROM profile WHERE family = ? AND deleted = 0').bind(family).first<{ n: number }>();
    if ((count?.n ?? 0) >= LIMITS.profilesPerFamily) return { ok: false, reason: 'full' };
    if (!fits(before, before + incoming)) return { ok: false, reason: 'full' };
    const [ins, , alive] = await db.batch([
      db.prepare(`INSERT OR IGNORE INTO profile (family, id, rev, updated_at, device, card, data) SELECT ?, ?, 1, ?, ?, ?, ? WHERE ${FAMILY_ALIVE}`)
        .bind(family, id, now, up.device, up.card, up.data, family),
      touch(db, family, now),
      familyCheck(db, family),
    ]);
    if (changes(ins) === 1) return { ok: true, rev: 1 };
    if (!rows(alive).length) return { ok: false, reason: 'no_family' };
    return putProfile(db, family, id, up, now); // another device added it at the same moment
  }
  if (cur.deleted) return { ok: false, reason: 'gone' };
  // a different device keeps the copy it replaces (`prev`): count that too
  const keptPrev = cur.device !== up.device ? Number(cur.data_size) : Number(cur.prev_size);
  if (!fits(before, before - Number(cur.size) + incoming + keptPrev)) return { ok: false, reason: 'full' };
  const [upd, , alive] = await db.batch([
    db.prepare(
      `UPDATE profile SET rev = rev + 1, updated_at = ?, card = ?,
         prev = CASE WHEN device <> ? THEN data ELSE prev END, data = ?, device = ?
       WHERE family = ? AND id = ? AND deleted = 0 AND (rev = ? OR ? = 1) AND ${FAMILY_ALIVE}`,
    ).bind(now, up.card, up.device, up.data, up.device, family, id, up.baseRev, up.force ? 1 : 0, family),
    touch(db, family, now),
    familyCheck(db, family),
  ]);
  if (!rows(alive).length) return { ok: false, reason: 'no_family' };
  if (changes(upd) === 1) {
    const after = await db.prepare('SELECT rev FROM profile WHERE family = ? AND id = ?').bind(family, id).first<{ rev: number }>();
    return { ok: true, rev: after?.rev ?? cur.rev + 1 };
  }
  const latest = await db.prepare('SELECT rev, updated_at, device, deleted FROM profile WHERE family = ? AND id = ?')
    .bind(family, id).first<{ rev: number; updated_at: number; device: string; deleted: number }>();
  if (!latest || latest.deleted) return { ok: false, reason: 'gone' };
  return { ok: false, reason: 'conflict', rev: latest.rev, at: latest.updated_at, device: latest.device };
}

/**
 * A parent removed this player: the row stays as a marker so every device lets go of its copy.
 * A family keeps at most LIMITS.tombstonesPerFamily markers (every device downloads them at every
 * round): the oldest go first, long after every device has seen them.
 */
export async function deleteProfile(db: D1Like, family: string, id: string, now: number): Promise<boolean> {
  const [r] = await db.batch([
    db.prepare("UPDATE profile SET deleted = 1, rev = rev + 1, updated_at = ?, card = '', data = '', prev = NULL WHERE family = ? AND id = ? AND deleted = 0").bind(now, family, id),
    db.prepare('DELETE FROM command WHERE family = ? AND target = ?').bind(family, id),
    touch(db, family, now),
    db.prepare(
      `DELETE FROM profile WHERE family = ? AND deleted = 1 AND id NOT IN (
         SELECT id FROM profile WHERE family = ? AND deleted = 1 ORDER BY updated_at DESC, id DESC LIMIT ?)`,
    ).bind(family, family, LIMITS.tombstonesPerFamily),
  ]);
  return changes(r) === 1;
}

// ───────────────────────────── messages between devices ─────────────────────────────

export type AddCommands = { ok: true; added: number } | { ok: false; reason: 'full' | 'no_family' };

/** Adds messages (ones already there are left alone, so a retry is harmless). */
export async function addCommands(db: D1Like, family: string, list: { id: string; to: string; body: string }[], now: number): Promise<AddCommands> {
  await db.prepare('DELETE FROM command WHERE family = ? AND created_at < ?').bind(family, now - LIMITS.commandDays * DAY_MS).run();
  const count = await db.prepare('SELECT COUNT(*) AS n FROM command WHERE family = ?').bind(family).first<{ n: number }>();
  if ((count?.n ?? 0) + list.length > LIMITS.commandsPerFamily) return { ok: false, reason: 'full' };
  const before = await familyBytes(db, family);
  if (!fits(before, before + list.reduce((n, c) => n + textBytes(c.body), 0))) return { ok: false, reason: 'full' };
  const res = await db.batch([
    ...list.map(c => db.prepare(`INSERT OR IGNORE INTO command (family, id, target, created_at, body) SELECT ?, ?, ?, ?, ? WHERE ${FAMILY_ALIVE}`)
      .bind(family, c.id, c.to, now, c.body, family)),
    touch(db, family, now),
    familyCheck(db, family),
  ]);
  if (!rows(res[res.length - 1]).length) return { ok: false, reason: 'no_family' };
  return { ok: true, added: res.slice(0, list.length).reduce((n, r) => n + changes(r), 0) };
}

/** The receiving device has acted on these messages: forget them. */
export async function ackCommands(db: D1Like, family: string, ids: string[]): Promise<number> {
  if (!ids.length) return 0;
  const res = await db.batch(ids.map(id => db.prepare('DELETE FROM command WHERE family = ? AND id = ?').bind(family, id)));
  return res.reduce((n, r) => n + changes(r), 0);
}
