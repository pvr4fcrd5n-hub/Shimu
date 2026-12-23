/** Progress for the kid screens and the parent report (pure, read-only). */
import type { DayKey, ItemMastery, Profile, SessionResult } from '../types';
import type { ItemKey, ParentReport, SkillProgress, SkillRef } from './api';
import type { Library } from './library';
import { LEARNING_CONFIG } from './config';
import { isDue, isNew, masteryLevel } from './srs';
import { isFirstTry } from './results';
import { packWaitsFor } from './wait';
import { dayKey, diffDays } from '../util/time';
import { CONFIG } from '../config';

const itemsOf = (p: Profile): Record<string, ItemMastery> => (p?.learning?.items && typeof p.learning.items === 'object' ? p.learning.items : {});

export function skillProgress(lib: Library, profile: Profile, ref: SkillRef, day: DayKey): SkillProgress | undefined {
  const s = lib.skill(ref);
  if (!s) return undefined;
  const items = itemsOf(profile);
  const byLevel: [number, number, number, number] = [0, 0, 0, 0];
  let due = 0, seen = 0, levels = 0;
  const keys = lib.itemKeys(ref);
  for (const k of keys) {
    const m = items[k];
    const lv = masteryLevel(m);
    byLevel[lv]++;
    levels += lv;
    if (!isNew(m)) seen++;
    if (isDue(m, day)) due++;
  }
  const total = keys.length;
  return { ref, title: s.skill.title, total, byLevel, pct: total > 0 ? levels / (3 * total) : 0, due, seen };
}

/**
 * Game days from the session's end to `day` (0 = today), or null when unreadable. The game day
 * rolls over at `dayStartHour` (a session at 02:00 still belongs to the day before).
 */
function ageOf(s: SessionResult, day: DayKey, dayStartHour: number): number | null {
  if (!s || typeof s.endedAt !== 'number' || !Number.isFinite(s.endedAt)) return null;
  try { return diffDays(dayKey(s.endedAt, dayStartHour), day); } catch { return null; }
}

/**
 * The parent page's report. `day` is the game day; `dayStartHour` must be the family's
 * `save.family.options.dayStartHour` (default: the game's default) so sessions played after
 * midnight count for the right game day.
 */
export function parentReport(
  lib: Library, profile: Profile, day: DayKey, dayStartHour: number = CONFIG.familyOptions.dayStartHour,
): ParentReport {
  const dsh = typeof dayStartHour === 'number' && Number.isFinite(dayStartHour) ? Math.max(0, Math.min(23, Math.floor(dayStartHour))) : 0;
  const items = itemsOf(profile);
  const plan = profile?.study?.packs ?? {};
  const seenPacks = new Set(Object.keys(items).filter(k => !isNew(items[k])).map(k => k.slice(0, k.indexOf('/'))));

  const packs: ParentReport['packs'] = [];
  for (const pack of lib.packs()) {
    const sel = plan[pack.id];
    const active = sel === 'all' || (Array.isArray(sel) && sel.length > 0);
    if (!active && !seenPacks.has(pack.id)) continue;
    let packLevels = 0, packTotal = 0;
    const units = pack.units.map(u => {
      let lv = 0, tot = 0;
      const skills = u.skills.map(s => {
        const sp = skillProgress(lib, profile, `${pack.id}/${u.id}/${s.id}`, day)!;
        lv += sp.pct * 3 * sp.total;
        tot += sp.total;
        return sp;
      });
      packLevels += lv;
      packTotal += tot;
      return { id: u.id, title: u.title, pct: tot > 0 ? lv / (3 * tot) : 0, skills };
    });
    const before = lib.pack(packWaitsFor(lib, profile, pack.id) ?? '');
    packs.push({
      packId: pack.id, title: pack.title, subject: pack.subject, pct: packTotal > 0 ? packLevels / (3 * packTotal) : 0, units,
      ...(before ? { waits: { packId: before.id, title: before.title } } : {}),
    });
  }

  const sessions = Array.isArray(profile?.learning?.sessions) ? profile.learning.sessions : [];
  const R = LEARNING_CONFIG.report;
  const tally = new Map<ItemKey, { wrong: number; right: number }>();
  let ms = 0, count = 0;
  for (const s of sessions) {
    const age = ageOf(s, day, dsh);
    if (age === null || age < 0) continue;
    if (age < R.windowDays) {
      count++;
      ms += Math.max(0, s.endedAt - s.startedAt);
    }
    if (age < R.troubleDays) {
      for (const a of Array.isArray(s.answers) ? s.answers : []) {
        const t = tally.get(a.key) ?? { wrong: 0, right: 0 };
        if (isFirstTry(a)) t.right++; else t.wrong++;
        tally.set(a.key, t);
      }
    }
  }
  const trouble = [...tally.entries()]
    .filter(([, t]) => t.wrong >= R.troubleMinWrong && t.wrong > t.right)
    .sort((a, b) => b[1].wrong - a[1].wrong || a[1].right - b[1].right || (a[0] < b[0] ? -1 : 1))
    .slice(0, R.troubleMax)
    .map(([key, t]) => ({ key, prompt: lib.describe(key), wrong: t.wrong, right: t.right }));

  const recent = sessions.slice(-R.recentSessions).reverse().map(s => JSON.parse(JSON.stringify(s)) as SessionResult);
  return { packs, trouble, recent, minutesLast7Days: Math.round(ms / 60000), sessionsLast7Days: count };
}
