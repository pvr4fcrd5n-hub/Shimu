import { describe, expect, it } from 'vitest';
import { completeLifeQuest, ensureDay, passQuest } from '../../src/core/quests';
import { addTask, deleteTask, type TaskInput } from '../../src/core/family';
import type { LifeQuest } from '../../src/core/types';
import { createHarness, prof, type Harness } from './fixtures';

const daily = (title: string, extra: Partial<TaskInput> = {}): TaskInput => ({ title, icon: 'star', category: 'hogar', effort: 1, schedule: { kind: 'daily' }, ...extra });

function doToday(h: Harness): void {
  h.run((s, ctx) => ensureDay(s, ctx, h.pid()));
  const p = prof(h);
  const q = p.day.quests.find((x): x is LifeQuest => x.kind === 'life' && x.day === p.day.day && x.status === 'open');
  if (!q) throw new Error('no open life quest');
  const r = h.run((s, ctx) => completeLifeQuest(s, ctx, h.pid(), q.id));
  if (!r.ok) throw new Error(r.error);
}
const open = (h: Harness) => h.run((s, ctx) => ensureDay(s, ctx, h.pid()));
const streak = (h: Harness) => prof(h).streak;

describe('streak (Racha)', () => {
  it('counts the moment a quest is done, once per day', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => addTask(s, ctx, daily('a')));
    h.run((s, ctx) => addTask(s, ctx, daily('b')));
    doToday(h);
    doToday(h);
    expect(streak(h)).toMatchObject({ current: 1, best: 1, lastDay: '2026-12-20' });
    h.advanceDays(1);
    doToday(h);
    expect(streak(h).current).toBe(2);
  });

  it('pays the milestones 3, 7, 14 (+sticker), 21, 30 and every 10 days after', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => addTask(s, ctx, daily('a')));
    const milestones: number[] = [];
    for (let d = 1; d <= 50; d++) {
      h.clearEvents();
      doToday(h);
      if (h.eventsOf('streak').some(e => e.milestone)) milestones.push(d);
      h.advanceDays(1);
    }
    expect(milestones).toEqual([3, 7, 14, 21, 30, 40, 50]);
    expect(prof(h).inventory.stk_streak14).toBe(1);
    const streakBoxes = prof(h).boxes.filter(b => b.source === 'streak').map(b => b.tier);
    expect(streakBoxes).toEqual(['small', 'medium', 'medium', 'big', 'big', 'medium', 'medium']);
  });

  it('a missed day (app not opened, tasks scheduled) uses a Comodín; with none left the streak rests with a kind word', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => addTask(s, ctx, daily('a')));
    doToday(h); h.advanceDays(1);
    doToday(h); h.advanceDays(1);
    expect(streak(h)).toMatchObject({ current: 2, freezes: 1 });
    h.advanceDays(1); // skip one whole day
    h.clearEvents();
    doToday(h);
    expect(streak(h)).toMatchObject({ current: 3, freezes: 0 });
    expect(h.eventsOf('toast').some(t => t.text.includes('Comodín'))).toBe(true);
    h.advanceDays(2); // skip another day, no Comodín left
    h.clearEvents();
    doToday(h);
    expect(streak(h)).toMatchObject({ current: 1, best: 3 });
    expect(h.eventsOf('toast').filter(t => t.text === 'Tu racha descansó. ¡Hoy empieza una nueva!')).toEqual([
      { type: 'toast', text: 'Tu racha descansó. ¡Hoy empieza una nueva!', icon: 'streak', tone: 'info' },
    ]);
  });

  it('a gap covered exactly by the Comodines spends them all and keeps the streak', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => addTask(s, ctx, daily('a')));
    for (let d = 0; d < 8; d++) { doToday(h); h.advanceDays(1); }
    expect(streak(h)).toMatchObject({ current: 8, freezes: 2 });
    h.advanceDays(2); // two missed days
    h.clearEvents();
    doToday(h);
    expect(streak(h)).toMatchObject({ current: 9, freezes: 0 });
    expect(h.eventsOf('toast').map(t => t.text)).toContain('¡2 Comodines cuidaron tu racha!');
  });

  it('a gap one day longer than the Comodines spends none: the streak rests, best is kept', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => addTask(s, ctx, daily('a')));
    for (let d = 0; d < 8; d++) { doToday(h); h.advanceDays(1); }
    expect(streak(h)).toMatchObject({ current: 8, best: 8, freezes: 2 });
    h.advanceDays(3); // three missed days, two Comodines
    h.clearEvents();
    open(h);
    expect(streak(h)).toMatchObject({ current: 0, best: 8, freezes: 2 });
    const toasts = h.eventsOf('toast');
    expect(toasts.some(t => t.text.includes('Comodín') || t.text.includes('Comodines'))).toBe(false);
    expect(toasts.filter(t => t.text === 'Tu racha descansó. ¡Hoy empieza una nueva!')).toHaveLength(1);
    doToday(h);
    expect(streak(h)).toMatchObject({ current: 1, best: 8, freezes: 2 });
  });

  it('a streak of 1 that ends gets no toast', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => addTask(s, ctx, daily('a')));
    doToday(h);
    h.run(s => { s.profiles[h.pid()].streak.freezes = 0; });
    h.advanceDays(2);
    h.clearEvents();
    open(h);
    expect(streak(h)).toMatchObject({ current: 0, best: 1 });
    expect(h.eventsOf('toast').some(t => t.text.includes('racha'))).toBe(false);
  });

  it('days without scheduled work inside a gap are not missed days (only the scheduled ones count)', () => {
    const h = createHarness({ profiles: 1 }); // Sunday 2026-12-20
    // only Sundays and Wednesdays
    h.run((s, ctx) => addTask(s, ctx, daily('a', { schedule: { kind: 'weekly', weekdays: [0, 3] } })));
    doToday(h); // Sunday
    expect(streak(h)).toMatchObject({ current: 1, freezes: 1 });
    h.advanceDays(7); // Mon–Sat away: only Wednesday had work → one missed day, one Comodín
    h.clearEvents();
    doToday(h);
    expect(streak(h)).toMatchObject({ current: 2 });
    expect(h.eventsOf('toast').map(t => t.text)).toContain('¡Un Comodín cuidó tu racha!');
  });

  it('a day opened with tasks but nothing done is a missed day; all passed too', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => addTask(s, ctx, daily('a')));
    doToday(h);
    h.advanceDays(1);
    open(h); // looked, did nothing
    const q = prof(h).day.quests.find(x => x.kind === 'life')!;
    h.run((s, ctx) => passQuest(s, ctx, h.pid(), q.id));
    h.advanceDays(1);
    doToday(h);
    expect(streak(h)).toMatchObject({ current: 2, freezes: 0 });
  });

  it('a pending (awaiting approval) quest counts', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => addTask(s, ctx, daily('a', { needsApproval: true })));
    doToday(h);
    expect(streak(h).current).toBe(1);
  });

  it('days without any life quest neither count nor break it (and keep the Comodín)', () => {
    const h = createHarness({ profiles: 1 }); // Sunday 2026-12-20
    h.run((s, ctx) => addTask(s, ctx, daily('domingo', { schedule: { kind: 'weekly', weekdays: [0] } })));
    doToday(h);
    h.advanceDays(7); // the next Sunday; Mon–Sat had nothing scheduled
    doToday(h);
    // none used; a week passed since the last grant, so one more was earned
    expect(streak(h)).toMatchObject({ current: 2, freezes: 2 });
  });

  it('a family with no tasks at all never breaks the streak', () => {
    const h = createHarness({ profiles: 1 });
    const t = h.run((s, ctx) => addTask(s, ctx, daily('a')));
    doToday(h);
    if (t.ok) h.run((s, ctx) => deleteTask(s, ctx, t.value.id));
    h.advanceDays(5);
    open(h);
    expect(streak(h)).toMatchObject({ current: 1, freezes: 1 });
  });

  it('tasks created after a gap do not turn the gap into missed days', () => {
    const h = createHarness({ profiles: 1 });
    const t = h.run((s, ctx) => addTask(s, ctx, daily('a', { schedule: { kind: 'once', day: '2026-12-20' } })));
    expect(t.ok).toBe(true);
    doToday(h);
    h.advanceDays(4);
    h.run((s, ctx) => addTask(s, ctx, daily('nueva')));
    doToday(h);
    expect(streak(h)).toMatchObject({ current: 2, freezes: 1 });
  });

  it('earns a Comodín every 7 days, holding at most 2', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => addTask(s, ctx, daily('a')));
    const freezes: number[] = [];
    for (let d = 0; d <= 21; d++) { doToday(h); freezes.push(streak(h).freezes); h.advanceDays(1); }
    expect(freezes[0]).toBe(1);
    expect(freezes[6]).toBe(1);
    expect(freezes[7]).toBe(2);
    expect(freezes[14]).toBe(2);
    expect(freezes[21]).toBe(2);
  });

  it('after the day start hour boundary, 2 am still counts for the evening before', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => addTask(s, ctx, daily('a')));
    h.at(2026, 12, 21, 2, 0); // still game day 12-20
    doToday(h);
    expect(streak(h).lastDay).toBe('2026-12-20');
    h.at(2026, 12, 21, 9, 0);
    doToday(h);
    expect(streak(h).current).toBe(2);
  });

  it('a very long absence resets the streak without looping forever and spends no Comodín', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => addTask(s, ctx, daily('a')));
    doToday(h); h.advanceDays(1);
    doToday(h);
    h.advanceDays(800);
    h.clearEvents();
    open(h);
    expect(streak(h)).toMatchObject({ current: 0, best: 2, freezes: 1 });
    expect(h.eventsOf('toast').filter(t => t.text === 'Tu racha descansó. ¡Hoy empieza una nueva!')).toHaveLength(1);
  });
});
