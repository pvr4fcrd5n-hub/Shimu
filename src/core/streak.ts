/**
 * Racha. A day counts when at least one life/study quest of that day was done (or is pending);
 * it counts the moment that happens. At day rollover every missed day (a day that had life/study
 * quests but none done) uses a Comodín if there is one, otherwise the streak restarts silently.
 * Days with no life/study quests at all neither count nor break it.
 */
import { CONFIG, type StreakMilestoneConfig } from './config';
import type { Ctx } from './ctx';
import type { DayKey, Profile, ProfileId, Quest, Reward, SaveFile, TaskDef } from './types';
import { getProfile } from './common';
import { grantReward } from './economy';
import { addDays, diffDays, isDayKey, weekdayOf, dayKey } from './util/time';

/** Life tasks scheduled for a profile on a day (active, assigned, schedule and range match). */
export function scheduledTasks(save: SaveFile, profileId: ProfileId, day: DayKey): TaskDef[] {
  const wd = weekdayOf(day);
  const out: TaskDef[] = [];
  for (const t of Object.values(save.family.tasks)) {
    if (!t.active) continue;
    if (t.assignees !== 'all' && !t.assignees.includes(profileId)) continue;
    if (t.startDay && isDayKey(t.startDay) && day < t.startDay) continue;
    if (t.endDay && isDayKey(t.endDay) && day > t.endDay) continue;
    const s = t.schedule;
    if (s.kind === 'once' && s.day !== day) continue;
    if (s.kind === 'weekly' && !s.weekdays.includes(wd)) continue;
    out.push(t);
  }
  return out;
}

export function streakMilestone(days: number): StreakMilestoneConfig | null {
  const list = CONFIG.streak.milestones;
  const exact = list.find(m => m.days === days);
  if (exact) return exact;
  const last = list[list.length - 1];
  if (last && days > last.days && (days - last.days) % CONFIG.streak.repeatEvery === 0) {
    return { days, boxes: CONFIG.streak.repeatBoxes.slice() };
  }
  return null;
}

export function streakMilestoneReward(ctx: Ctx, m: StreakMilestoneConfig): Reward {
  const r: Reward = { boxes: m.boxes.slice() };
  if (m.sticker) {
    const s = ctx.data.stickers[m.sticker];
    if (s) r.items = [{ item: s, qty: 1 }];
  }
  return r;
}

/** Count `day` for the streak (idempotent per day). Call when a life/study quest of `day` becomes done or pending. */
export function touchStreak(save: SaveFile, ctx: Ctx, profileId: ProfileId, day: DayKey): void {
  const p = getProfile(save, profileId);
  if (!p) return;
  const s = p.streak;
  if (s.lastDay === day || (s.lastDay && day < s.lastDay)) return;
  s.current += 1;
  s.best = Math.max(s.best, s.current);
  s.lastDay = day;
  if (s.lastFreezeGrant === null) s.lastFreezeGrant = day;
  else if (diffDays(s.lastFreezeGrant, day) >= CONFIG.streak.freezeEveryDays) {
    s.freezes = Math.min(CONFIG.streak.maxFreezes, s.freezes + 1);
    s.lastFreezeGrant = day;
  }
  const m = streakMilestone(s.current);
  ctx.emit({ type: 'streak', profile: p.id, days: s.current, milestone: !!m });
  if (m) grantReward(save, ctx, p.id, streakMilestoneReward(ctx, m), 'streak', `${s.current} días seguidos`, { boxSource: 'streak' });
}

/**
 * Settle the days from `oldDay` (the last built day, whose quests are `oldQuests`) up to the day
 * before `today`: each day that had life/study quests and did not count is a missed day.
 */
export function settleMissedDays(
  save: SaveFile, ctx: Ctx, p: Profile, oldDay: DayKey, oldQuests: readonly Quest[], today: DayKey,
): void {
  if (!isDayKey(oldDay) || !isDayKey(today)) return;
  const gap = diffDays(oldDay, today);
  if (gap <= 0) return;
  const s = p.streak;
  const steps = Math.min(gap, CONFIG.streak.maxGapDays);
  let freezesUsed = 0;
  for (let i = 0; i < steps; i++) {
    const d = addDays(oldDay, i);
    if (s.lastDay === d) continue;
    const had = i === 0
      ? oldQuests.some(q => q.day === d && (q.kind === 'life' || q.kind === 'study'))
      : scheduledTasks(save, p.id, d).some(t => dayKey(t.createdAt, save.family.options.dayStartHour) <= d);
    if (!had || s.current === 0) continue;
    if (s.freezes > 0) { s.freezes -= 1; freezesUsed++; } else s.current = 0;
  }
  if (gap > CONFIG.streak.maxGapDays) s.current = 0;
  if (freezesUsed > 0 && s.current > 0) {
    ctx.emit({ type: 'toast', text: freezesUsed === 1 ? '¡Un Comodín cuidó tu racha!' : `¡${freezesUsed} Comodines cuidaron tu racha!`, icon: 'comodin', tone: 'info' });
  }
}
