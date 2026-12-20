/**
 * Family cloud text formats (docs/FAMILY_CLOUD.md §3). Every text carries the save version `v`:
 *  - a NEWER version than this build knows is never used nor overwritten ('update');
 *  - an OLDER one is run through the save migrations first (the same code that loads old saves);
 *  - every text read from the server is validated the same way, so a malformed one never breaks
 *    the game ('invalid').
 * Pure: no DOM, no clock.
 */
import type {
  AvatarSpec, CouponDef, CouponId, EquippedOutfit, FamilyOptions, Profile, ProfileId, ProfileStage, SaveFile, TaskDef,
  TaskId, TeamState,
} from '../types';
import { SAVE_VERSION } from '../types';
import { CONFIG } from '../config';
import { migrate } from '../save/migrations';
import { isObj } from '../save/validate';
import { packText, unpackText } from '../util/codec';
import { hashString } from '../util/rng';
import { isCloudId } from './state';
import { cleanText, emptySummary } from '../common';

/** Why a text could not be used. */
export type TextProblem = 'update' | 'invalid';
export type TextResult<T> = { ok: true; value: T } | { ok: false; why: TextProblem };

const bad = <T>(why: TextProblem): TextResult<T> => ({ ok: false, why });

// ───────────── stable JSON and fingerprints ─────────────

/** JSON with object keys sorted at every level (the same data always gives the same text). */
export function stableStringify(v: unknown): string {
  if (v === null || typeof v !== 'object') {
    const s = JSON.stringify(v);
    return s === undefined ? 'null' : s;
  }
  if (Array.isArray(v)) return `[${v.map(x => (x === undefined ? 'null' : stableStringify(x))).join(',')}]`;
  const o = v as Record<string, unknown>;
  const keys = Object.keys(o).filter(k => o[k] !== undefined).sort();
  return `{${keys.map(k => `${JSON.stringify(k)}:${stableStringify(o[k])}`).join(',')}}`;
}

/** A short fingerprint of any text (two independent 32-bit hashes and the length). */
export function textSum(s: string): string {
  return `${hashString(s).toString(36)}.${hashString(`~${s}`).toString(36)}.${s.length.toString(36)}`;
}

/**
 * "Did this player change since the last upload?": the same player always gives the same
 * fingerprint, whatever order its keys were written in (a reload rebuilds objects in another order).
 */
export function profileSum(p: Profile): string {
  return textSum(stableStringify(p));
}

/**
 * The fingerprint of a player without its play-time bookkeeping (`stats.playSeconds`,
 * `stats.playCarry`, the minutes of each day; a day that holds nothing else counts as absent).
 * Those counters change every half minute while a child plays, so they alone are never "progress
 * that was not uploaded" (pull.ts: a player moved to another device is parked only when this
 * differs). Uploads still go by `profileSum`: play time is uploaded as before.
 */
export function progressSum(p: Profile): string {
  const c = JSON.parse(JSON.stringify(p)) as Profile;
  if (isObj(c.stats)) { delete (c.stats as { playSeconds?: number }).playSeconds; delete (c.stats as { playCarry?: number }).playCarry; }
  if (isObj(c.history)) {
    const empty = stableStringify(emptySummary());
    for (const [day, d] of Object.entries(c.history)) {
      if (!isObj(d)) continue;
      d.minutes = 0;
      if (stableStringify(d) === empty) delete c.history[day];
    }
  }
  return textSum(stableStringify(c));
}

/** Reads `{ v, … }` JSON and checks its version. */
function readVersioned(text: unknown): TextResult<Record<string, unknown> & { v: number }> {
  if (typeof text !== 'string' || !text) return bad('invalid');
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return bad('invalid'); }
  if (!isObj(raw) || typeof raw.v !== 'number' || !Number.isInteger(raw.v) || raw.v < 0) return bad('invalid');
  if (raw.v > SAVE_VERSION) return bad('update');
  return { ok: true, value: raw as Record<string, unknown> & { v: number } };
}

// ───────────── the family document ─────────────

/** The shared family settings (`family.remote.lastFetchAt`, `settings`, `activeProfile` stay on the device). */
export interface FamilyDoc {
  pin: string | null;
  setupDone: boolean;
  options: FamilyOptions;
  tasks: Record<TaskId, TaskDef>;
  coupons: Record<CouponId, CouponDef>;
  team: TeamState;
  /** `family.remote.applied`: remote-feed ids already imported by the family. */
  feed: string[];
  /** Roster order. */
  order: ProfileId[];
}

/** The text of a family document (stable key order). */
export function packDocText(doc: FamilyDoc): string {
  return stableStringify({ v: SAVE_VERSION, ...doc });
}

/**
 * Read a family document. '' (nobody wrote one yet) → `{ ok: true, value: null }`. Older versions
 * are migrated and every version is validated like a saved family (bad tasks or Premios dropped).
 */
export function unpackDoc(text: unknown): TextResult<FamilyDoc | null> {
  if (text === '') return { ok: true, value: null };
  const r = readVersioned(text);
  if (!r.ok) return r;
  const raw = r.value;
  // player ids are cloud ids (never `constructor`, `toString`… that every object answers to)
  const order = Array.isArray(raw.order) ? [...new Set(raw.order.filter(isCloudId))].slice(0, CONFIG.cloud.docIdsMax) : [];
  // stand-in players for every id the document names, so validation keeps their tasks and claims
  const ids = new Set<string>(order);
  if (isObj(raw.tasks)) {
    for (const t of Object.values(raw.tasks)) {
      if (isObj(t) && Array.isArray(t.assignees)) for (const a of t.assignees) if (typeof a === 'string') ids.add(a);
    }
  }
  if (isObj(raw.team) && isObj(raw.team.claimed)) for (const k of Object.keys(raw.team.claimed)) ids.add(k);
  // (a real family names a handful; a broken or hostile text naming thousands would freeze the game)
  const profiles: Record<string, unknown> = {};
  for (const id of ids) {
    if (Object.keys(profiles).length >= CONFIG.cloud.docIdsMax) break;
    if (isCloudId(id)) profiles[id] = {};
  }
  // tasks name only those players (validation of thousands of names would freeze the game)
  let tasks: unknown = raw.tasks;
  if (isObj(raw.tasks)) {
    const out: Record<string, unknown> = {};
    for (const [k, t] of Object.entries(raw.tasks)) {
      out[k] = isObj(t) && Array.isArray(t.assignees) && t.assignees.length > CONFIG.cloud.docIdsMax
        ? { ...t, assignees: t.assignees.filter(a => typeof a === 'string' && Object.prototype.hasOwnProperty.call(profiles, a)) }
        : t;
    }
    tasks = out;
  }
  const save = migrate({
    v: raw.v,
    family: {
      pin: raw.pin, setupDone: raw.setupDone, options: raw.options, tasks, coupons: raw.coupons, team: raw.team,
      remote: { applied: raw.feed, lastFetchAt: null },
    },
    profiles,
    order,
  }, 0);
  if (!save) return bad('invalid');
  const doc = docOfFamily(save.family, [...new Set(order)]);
  for (const k of Object.keys(doc.team.claimed)) if (!isCloudId(k)) delete doc.team.claimed[k];
  return { ok: true, value: doc };
}

/** The document part of a family (deep copy). */
export function docOfFamily(f: SaveFile['family'], order: ProfileId[]): FamilyDoc {
  return JSON.parse(JSON.stringify({
    pin: f.pin, setupDone: f.setupDone, options: f.options, tasks: f.tasks, coupons: f.coupons, team: { claimed: f.team.claimed },
    feed: f.remote.applied, order,
  })) as FamilyDoc;
}

// ───────────── player data and card ─────────────

/** A player's saved data: `packText(JSON.stringify({ v, profile }))`. */
export function packPlayer(p: Profile): string {
  return packText(JSON.stringify({ v: SAVE_VERSION, profile: p }));
}

/** Read a player's data (row id `id` wins over the id inside). Older versions are migrated; everything is validated. */
export function unpackPlayer(text: unknown, id: ProfileId): TextResult<Profile> {
  if (typeof text !== 'string' || !text) return bad('invalid');
  let json: string | null;
  try { json = unpackText(text); } catch { json = null; }
  if (json === null) return bad('invalid');
  const r = readVersioned(json);
  if (!r.ok) return r;
  if (!isObj(r.value.profile)) return bad('invalid');
  const save = migrate({ v: r.value.v, family: {}, profiles: { [id]: r.value.profile }, order: [id] }, 0);
  const p = save?.profiles[id];
  if (p) p.name = cleanText(p.name, CONFIG.limits.nameMax) || 'Perfil'; // as in unpackPlayerObject
  return p ? { ok: true, value: p } : bad('invalid');
}

/** The save version a player's text was written with, or null when the text cannot be read. */
export function playerTextVersion(text: unknown): number | null {
  if (typeof text !== 'string' || !text) return null;
  let json: string | null;
  try { json = unpackText(text); } catch { json = null; }
  if (json === null) return null;
  try {
    const raw: unknown = JSON.parse(json);
    return isObj(raw) && typeof raw.v === 'number' && Number.isInteger(raw.v) && raw.v >= 0 ? raw.v : null;
  } catch { return null; }
}

/** What brothers and sisters see before the data arrives. */
export interface PlayerCard { name: string; stage: ProfileStage; avatar: AvatarSpec; outfit: EquippedOutfit; level: number }

export function packCard(p: Profile): string {
  return JSON.stringify({ v: SAVE_VERSION, name: p.name, stage: p.stage, avatar: p.avatar, outfit: p.outfit, level: p.level });
}

export function unpackCard(text: unknown): TextResult<PlayerCard> {
  const r = readVersioned(text);
  if (!r.ok) return r;
  const c = r.value;
  const p = unpackPlayerObject({ name: c.name, stage: c.stage, avatar: c.avatar, outfit: c.outfit, level: c.level }, c.v);
  return p ? { ok: true, value: { name: p.name, stage: p.stage, avatar: p.avatar, outfit: p.outfit, level: p.level } } : bad('invalid');
}

function unpackPlayerObject(raw: Record<string, unknown>, v: number): Profile | null {
  const save = migrate({ v, family: {}, profiles: { card: raw }, order: ['card'] }, 0);
  const p = save?.profiles.card ?? null;
  // a name from another device is cleaned like one typed here (no direction overrides or
  // invisible marks: '\u202EanuL' must not show as a second "Luna")
  if (p) p.name = cleanText(p.name, CONFIG.limits.nameMax) || 'Perfil';
  return p;
}
