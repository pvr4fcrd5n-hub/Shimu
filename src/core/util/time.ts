/**
 * Calendar helpers. Day keys are local calendar days "YYYY-MM-DD"; a day starts at
 * `dayStartHour` local time. Day arithmetic is pure calendar math on the key (never ±24 h in ms),
 * so it is DST-safe and timezone-independent.
 */
import type { DayKey, Ms } from '../types';

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

const pad2 = (n: number): string => (n < 10 ? '0' : '') + n;

export function formatDay(y: number, m: number, d: number): DayKey {
  return `${String(y).padStart(4, '0')}-${pad2(m)}-${pad2(d)}`;
}

/** Real days met so far and their number (`ordinal`): a study plan asks about the same few days thousands of times. */
const known = new Map<string, number>();
const KNOWN_MAX = 2000;

/** True for a well-formed, real calendar day key. */
export function isDayKey(v: unknown): v is DayKey {
  if (typeof v !== 'string') return false;
  if (known.has(v)) return true;
  const m = DAY_RE.exec(v);
  if (!m) return false;
  const y = +m[1], mo = +m[2], d = +m[3];
  if (mo < 1 || mo > 12 || d < 1) return false;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return false;
  if (known.size >= KNOWN_MAX) known.clear();
  known.set(v, Math.round(dt.getTime() / MS_PER_DAY));
  return true;
}

function parse(day: DayKey): [number, number, number] {
  const m = DAY_RE.exec(day);
  if (!m) throw new Error(`bad day key: ${day}`);
  return [+m[1], +m[2], +m[3]];
}

/** Days since epoch for a day key (calendar count, UTC-based so no DST). */
function ordinal(day: DayKey): number {
  const n = known.get(day);
  if (n !== undefined) return n;
  const [y, m, d] = parse(day);
  return Math.round(Date.UTC(y, m - 1, d) / MS_PER_DAY);
}

function fromOrdinal(n: number): DayKey {
  const dt = new Date(n * MS_PER_DAY);
  return formatDay(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/**
 * The game day a moment belongs to: the local calendar date, except that hours before
 * `dayStartHour` still belong to the previous day.
 */
export function dayKey(ms: Ms, dayStartHour = 0): DayKey {
  const dt = new Date(ms);
  const key = formatDay(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
  return dt.getHours() < dayStartHour ? addDays(key, -1) : key;
}

export function addDays(day: DayKey, n: number): DayKey {
  return fromOrdinal(ordinal(day) + Math.trunc(n));
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function diffDays(from: DayKey, to: DayKey): number {
  return ordinal(to) - ordinal(from);
}

/** 0 = Sunday … 6 = Saturday. */
export function weekdayOf(day: DayKey): number {
  const [y, m, d] = parse(day);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Monday of the day's week (weeks run Monday–Sunday). */
export function weekStart(day: DayKey): DayKey {
  return addDays(day, -((weekdayOf(day) + 6) % 7));
}

/** "MM-DD" of a day key. */
export function monthDay(day: DayKey): string {
  return day.slice(5, 10);
}

/** Inclusive MM-DD window; wraps the year when `from` > `to` (e.g. 12-16 → 01-06). */
export function inSeason(day: DayKey, season: { from: string; to: string }): boolean {
  const md = monthDay(day);
  const { from, to } = season;
  return from <= to ? md >= from && md <= to : md >= from || md <= to;
}

/** Year in which the season containing `day` started (for per-season counters). */
export function seasonYear(day: DayKey, season: { from: string; to: string }): number {
  const y = +day.slice(0, 4);
  if (season.from <= season.to) return y;
  return monthDay(day) >= season.from ? y : y - 1;
}

/** Local hour of day with fraction (18.5 = 18:30). */
export function hourOfDay(ms: Ms): number {
  const dt = new Date(ms);
  return dt.getHours() + dt.getMinutes() / 60 + dt.getSeconds() / 3600;
}

/** "HH:MM" → minutes after midnight, or null if malformed. */
export function parseHm(hm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hm ?? '');
  if (!m) return null;
  const h = +m[1], mi = +m[2];
  if (h > 23 || mi > 59) return null;
  return h * 60 + mi;
}

/** Inside quiet hours ([from, to), wrapping midnight when from > to). */
export function isQuietHour(ms: Ms, quiet: { enabled: boolean; from: string; to: string }): boolean {
  if (!quiet?.enabled) return false;
  const from = parseHm(quiet.from);
  const to = parseHm(quiet.to);
  if (from === null || to === null || from === to) return false;
  const dt = new Date(ms);
  const now = dt.getHours() * 60 + dt.getMinutes();
  return from < to ? now >= from && now < to : now >= from || now < to;
}
