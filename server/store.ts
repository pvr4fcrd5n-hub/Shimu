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
  /** New families one address may start per day. */
  createsPerDay: 10,
  /** Wrong codes one address may try per hour. */
  missesPerHour: 20,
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

export type RateKind = 'create' | 'miss';
const RATE: Record<RateKind, { windowMs: number; max: number }> = {
  create: { windowMs: DAY_MS, max: LIMITS.createsPerDay },
  miss: { windowMs: HOUR_MS, max: LIMITS.missesPerHour },
};
const rateKey = (kind: RateKind, who: string): string => `${kind}:${who}`;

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

/** Forgets families nobody has written to for a long time (called when a new one is made). */
export async function purgeIdle(db: D1Like, now: number): Promise<number> {
  const cutoff = now - LIMITS.idleDays * DAY_MS;
  const stale = rows<{ id: string }>(await db.prepare('SELECT id FROM family WHERE touched_at < ? LIMIT 5').bind(cutoff).all());
  for (const s of stale) await deleteFamily(db, s.id);
  return stale.length;
}

const touch = (db: D1Like, id: string, now: number): D1Stmt => db.prepare('UPDATE family SET touched_at = ? WHERE id = ?').bind(now, id);

// ───────────────────────────── family document ─────────────────────────────

export type PutDoc = { ok: true; rev: number } | { ok: false; rev: number; doc: string };

/** Replaces the family document if `baseRev` is still the current revision. */
export async function putDoc(db: D1Like, id: string, baseRev: number, doc: string, now: number): Promise<PutDoc> {
  const r = await db.prepare('UPDATE family SET doc = ?, doc_rev = doc_rev + 1, touched_at = ? WHERE id = ? AND doc_rev = ?').bind(doc, now, id, baseRev).run();
  if (changes(r) === 1) return { ok: true, rev: baseRev + 1 };
  const cur = await db.prepare('SELECT doc, doc_rev FROM family WHERE id = ?').bind(id).first<{ doc: string; doc_rev: number }>();
  return { ok: false, rev: cur?.doc_rev ?? 0, doc: cur?.doc ?? '' };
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
  | { ok: false; reason: 'gone' | 'full' };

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
  const cur = await db.prepare('SELECT rev, updated_at, device, deleted FROM profile WHERE family = ? AND id = ?')
    .bind(family, id).first<{ rev: number; updated_at: number; device: string; deleted: number }>();
  if (!cur) {
    const count = await db.prepare('SELECT COUNT(*) AS n FROM profile WHERE family = ? AND deleted = 0').bind(family).first<{ n: number }>();
    if ((count?.n ?? 0) >= LIMITS.profilesPerFamily) return { ok: false, reason: 'full' };
    const [ins] = await db.batch([
      db.prepare('INSERT OR IGNORE INTO profile (family, id, rev, updated_at, device, card, data) VALUES (?, ?, 1, ?, ?, ?, ?)').bind(family, id, now, up.device, up.card, up.data),
      touch(db, family, now),
    ]);
    if (changes(ins) === 1) return { ok: true, rev: 1 };
    return putProfile(db, family, id, up, now); // another device added it at the same moment
  }
  if (cur.deleted) return { ok: false, reason: 'gone' };
  const [upd] = await db.batch([
    db.prepare(
      `UPDATE profile SET rev = rev + 1, updated_at = ?, card = ?,
         prev = CASE WHEN device <> ? THEN data ELSE prev END, data = ?, device = ?
       WHERE family = ? AND id = ? AND deleted = 0 AND (rev = ? OR ? = 1)`,
    ).bind(now, up.card, up.device, up.data, up.device, family, id, up.baseRev, up.force ? 1 : 0),
    touch(db, family, now),
  ]);
  if (changes(upd) === 1) {
    const after = await db.prepare('SELECT rev FROM profile WHERE family = ? AND id = ?').bind(family, id).first<{ rev: number }>();
    return { ok: true, rev: after?.rev ?? cur.rev + 1 };
  }
  const latest = await db.prepare('SELECT rev, updated_at, device, deleted FROM profile WHERE family = ? AND id = ?')
    .bind(family, id).first<{ rev: number; updated_at: number; device: string; deleted: number }>();
  if (!latest || latest.deleted) return { ok: false, reason: 'gone' };
  return { ok: false, reason: 'conflict', rev: latest.rev, at: latest.updated_at, device: latest.device };
}

/** A parent removed this player: the row stays as a marker so every device lets go of its copy. */
export async function deleteProfile(db: D1Like, family: string, id: string, now: number): Promise<boolean> {
  const [r] = await db.batch([
    db.prepare("UPDATE profile SET deleted = 1, rev = rev + 1, updated_at = ?, card = '', data = '', prev = NULL WHERE family = ? AND id = ? AND deleted = 0").bind(now, family, id),
    db.prepare('DELETE FROM command WHERE family = ? AND target = ?').bind(family, id),
    touch(db, family, now),
  ]);
  return changes(r) === 1;
}

// ───────────────────────────── messages between devices ─────────────────────────────

export type AddCommands = { ok: true; added: number } | { ok: false; reason: 'full' };

/** Adds messages (ones already there are left alone, so a retry is harmless). */
export async function addCommands(db: D1Like, family: string, list: { id: string; to: string; body: string }[], now: number): Promise<AddCommands> {
  await db.prepare('DELETE FROM command WHERE family = ? AND created_at < ?').bind(family, now - LIMITS.commandDays * DAY_MS).run();
  const count = await db.prepare('SELECT COUNT(*) AS n FROM command WHERE family = ?').bind(family).first<{ n: number }>();
  if ((count?.n ?? 0) + list.length > LIMITS.commandsPerFamily) return { ok: false, reason: 'full' };
  const res = await db.batch([
    ...list.map(c => db.prepare('INSERT OR IGNORE INTO command (family, id, target, created_at, body) VALUES (?, ?, ?, ?, ?)').bind(family, c.id, c.to, now, c.body)),
    touch(db, family, now),
  ]);
  return { ok: true, added: res.slice(0, list.length).reduce((n, r) => n + changes(r), 0) };
}

/** The receiving device has acted on these messages: forget them. */
export async function ackCommands(db: D1Like, family: string, ids: string[]): Promise<number> {
  if (!ids.length) return 0;
  const res = await db.batch(ids.map(id => db.prepare('DELETE FROM command WHERE family = ? AND id = ?').bind(family, id)));
  return res.reduce((n, r) => n + changes(r), 0);
}
