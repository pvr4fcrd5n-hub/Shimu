/** Defensive validators shared by migrations, the parent area and the remote feed. Never throw. */
import { CONFIG } from '../config';
import type {
  AvatarSpec, CouponDef, Hex, Heroine, Ms, StoryFamily, TaskCategory, TaskDef, TaskSchedule,
} from '../types';
import { SPECIES } from '../types';
import { cleanText } from '../common';
import { isDayKey } from '../util/time';
import { DEFAULT_AVATAR } from './defaults';

export const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
export const isHex = (v: unknown): v is Hex => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
export const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
export const bool = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);
export const str = (v: unknown, fallback: string): string => (typeof v === 'string' ? v : fallback);

export const TASK_CATEGORIES: readonly TaskCategory[] = ['hogar', 'estudio', 'lectura', 'cuerpo', 'familia', 'creatividad', 'habito', 'otro'];
const EYES = ['dot', 'oval', 'sparkle', 'sleepy'] as const;
const TIMES = ['manana', 'tarde', 'noche'] as const;

export function sanitizeAvatar(raw: unknown, fallback: AvatarSpec = DEFAULT_AVATAR): AvatarSpec {
  const r = isObj(raw) ? raw : {};
  const out: AvatarSpec = {
    species: SPECIES.includes(r.species as never) ? (r.species as AvatarSpec['species']) : fallback.species,
    fur: isHex(r.fur) ? r.fur : fallback.fur,
    belly: isHex(r.belly) ? r.belly : fallback.belly,
    accent: isHex(r.accent) ? r.accent : fallback.accent,
    eyes: EYES.includes(r.eyes as never) ? (r.eyes as AvatarSpec['eyes']) : fallback.eyes,
  };
  if (typeof r.marking === 'string' && r.marking.length <= 24) out.marking = r.marking;
  return out;
}

/**
 * Who is who in the Cuentos de Lunaria, cleaned: names as any typed name, parts with nothing in them
 * left out, and undefined when nobody was chosen. A heroine whose player this device does not have is
 * kept (another device of the family may have it; the selector skips it).
 */
export function cleanStoryFamily(raw: unknown): StoryFamily | undefined {
  const r = isObj(raw) ? raw : {};
  const text = (v: unknown): string => cleanText(v, CONFIG.limits.storyNameMax).trim(); // the cut may leave a space at the end
  const heroine = (v: unknown): Heroine | null => {
    if (!isObj(v)) return null;
    if (typeof v.id === 'string' && v.id !== '' && v.id.length <= 64) return { id: v.id };
    const name = text(v.name);
    return name ? { name } : null;
  };
  const out: StoryFamily = {};
  for (const k of ['a', 'b', 'c'] as const) { const h = heroine(r[k]); if (h) out[k] = h; }
  for (const k of ['bro', 'pa', 'ma', 'fox', 'boy'] as const) { const name = text(r[k]); if (name) out[k] = name; }
  return Object.keys(out).length ? out : undefined;
}

export function sanitizeSchedule(raw: unknown): TaskSchedule | null {
  if (!isObj(raw)) return null;
  if (raw.kind === 'daily') return { kind: 'daily' };
  if (raw.kind === 'once') return isDayKey(raw.day) ? { kind: 'once', day: raw.day } : null;
  if (raw.kind === 'weekly' && Array.isArray(raw.weekdays)) {
    const days = [...new Set(raw.weekdays.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6))].sort();
    return days.length ? { kind: 'weekly', weekdays: days } : null;
  }
  return null;
}

/**
 * Validate task fields. `base` supplies defaults (for patches and remote tasks).
 * Returns null when the result would be unusable (no title or no schedule).
 */
export function sanitizeTask(raw: unknown, base: Partial<TaskDef> & { id: string; createdAt: Ms; source: TaskDef['source'] }, profileIds: readonly string[], approvalDefault: boolean): TaskDef | null {
  const r = isObj(raw) ? raw : {};
  const title = cleanText(r.title ?? base.title, CONFIG.limits.taskTitleMax);
  const schedule = sanitizeSchedule(r.schedule ?? base.schedule ?? { kind: 'daily' });
  if (!title || !schedule) return null;
  const effortRaw = r.effort ?? base.effort ?? 1;
  const effort = (effortRaw === 1 || effortRaw === 2 || effortRaw === 3 ? effortRaw : 1) as 1 | 2 | 3;
  const cat = r.category ?? base.category;
  let assignees: TaskDef['assignees'] = 'all';
  const a = r.assignees ?? base.assignees ?? 'all';
  if (Array.isArray(a)) {
    const ids = [...new Set(a.filter((x): x is string => typeof x === 'string' && profileIds.includes(x)))];
    assignees = ids.length ? ids : 'all';
  }
  const t: TaskDef = {
    id: base.id,
    title,
    icon: typeof (r.icon ?? base.icon) === 'string' && String(r.icon ?? base.icon).length <= 40 ? String(r.icon ?? base.icon) : 'star',
    category: TASK_CATEGORIES.includes(cat as TaskCategory) ? (cat as TaskCategory) : 'otro',
    assignees,
    schedule,
    effort,
    needsApproval: bool(r.needsApproval, bool(base.needsApproval, approvalDefault)),
    active: bool(r.active, bool(base.active, true)),
    createdAt: base.createdAt,
    source: base.source,
  };
  const note = cleanText(r.note ?? base.note, CONFIG.limits.taskTitleMax * 2);
  if (note) t.note = note;
  const tod = 'timeOfDay' in r ? r.timeOfDay : base.timeOfDay;
  if (TIMES.includes(tod as never)) t.timeOfDay = tod as TaskDef['timeOfDay'];
  const start = 'startDay' in r ? r.startDay : base.startDay;
  const end = 'endDay' in r ? r.endDay : base.endDay;
  if (isDayKey(start)) t.startDay = start;
  if (isDayKey(end)) t.endDay = end;
  return t;
}

export function sanitizeCoupon(raw: unknown, id: string): CouponDef | null {
  if (!isObj(raw)) return null;
  const title = cleanText(raw.title, CONFIG.limits.taskTitleMax);
  const price = Math.round(num(raw.price, NaN));
  if (!title || !(price >= 1)) return null;
  return {
    id,
    title,
    icon: typeof raw.icon === 'string' ? raw.icon : 'gift',
    price: Math.min(price, 100000),
    active: bool(raw.active, false),
    weeklyLimit: Math.max(0, Math.min(99, Math.round(num(raw.weeklyLimit, CONFIG.couponWeeklyLimit)))),
  };
}
