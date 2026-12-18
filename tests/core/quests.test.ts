import { describe, expect, it } from 'vitest';
import {
  approveQuest, claimDailyGift, claimDayComplete, completeLifeQuest, dayCompleteStatus, ensureDay, finishStudy,
  islandEvent, passQuest, pickIslandQuests, refreshLifeQuests,
} from '../../src/core/quests';
import { addTask, deleteTask, setOptions, updateTask, type TaskInput } from '../../src/core/family';
import { grantReward, xpForLevel } from '../../src/core/economy';
import { talk } from '../../src/core/friends';
import type { IslandQuest, LifeQuest, Quest, SessionResult } from '../../src/core/types';
import type { LearningApi } from '../../src/core/learning/api';
import { createNullLearning } from '../../src/core/learning';
import { addOwnTask } from '../../src/core/siblings';
import { setProfileStage } from '../../src/core/family';
import { migrate } from '../../src/core/save/migrations';
import { createHarness, prof, type Harness } from './fixtures';

const daily = (title: string, extra: Partial<TaskInput> = {}): TaskInput => ({ title, icon: 'star', category: 'hogar', effort: 1, schedule: { kind: 'daily' }, ...extra });

function life(h: Harness, i = 0): LifeQuest[] {
  const p = prof(h, i);
  return p.day.quests.filter((q): q is LifeQuest => q.kind === 'life' && q.day === p.day.day).sort((a, b) => a.order - b.order);
}
function lifeAll(h: Harness, i = 0): LifeQuest[] {
  return prof(h, i).day.quests.filter((q): q is LifeQuest => q.kind === 'life');
}
const island = (h: Harness, i = 0) => prof(h, i).day.quests.filter((q): q is IslandQuest => q.kind === 'island');
const ensure = (h: Harness, i = 0) => h.run((s, ctx) => ensureDay(s, ctx, h.pid(i)));
const complete = (h: Harness, q: Quest, i = 0) => h.run((s, ctx) => completeLifeQuest(s, ctx, h.pid(i), q.id));

describe('building life quests', () => {
  it('filters by schedule, assignee, active flag and date range; orders by time of day then creation', () => {
    const h = createHarness({ profiles: 2 }); // 2026-12-20 is a Sunday
    h.run((s, ctx) => addTask(s, ctx, daily('noche', { timeOfDay: 'noche' })));
    h.now += 1;
    h.run((s, ctx) => addTask(s, ctx, daily('sin hora')));
    h.now += 1;
    h.run((s, ctx) => addTask(s, ctx, daily('mañana B', { timeOfDay: 'manana' })));
    h.now += 1;
    h.run((s, ctx) => addTask(s, ctx, daily('tarde', { timeOfDay: 'tarde' })));
    h.now += 1;
    h.run((s, ctx) => addTask(s, ctx, daily('domingos', { schedule: { kind: 'weekly', weekdays: [0] } })));
    h.run((s, ctx) => addTask(s, ctx, daily('lunes', { schedule: { kind: 'weekly', weekdays: [1] } })));
    h.run((s, ctx) => addTask(s, ctx, daily('una vez hoy', { schedule: { kind: 'once', day: '2026-12-20' } })));
    h.run((s, ctx) => addTask(s, ctx, daily('una vez mañana', { schedule: { kind: 'once', day: '2026-12-21' } })));
    h.run((s, ctx) => addTask(s, ctx, daily('solo uno', { assignees: [h.pid(0)] })));
    h.run((s, ctx) => addTask(s, ctx, daily('pausada', { active: false })));
    h.run((s, ctx) => addTask(s, ctx, daily('empieza luego', { startDay: '2026-12-21' })));
    h.run((s, ctx) => addTask(s, ctx, daily('ya terminó', { endDay: '2026-12-19' })));
    h.run((s, ctx) => addTask(s, ctx, daily('último día', { endDay: '2026-12-20' })));

    const titles = life(h, 0).map(q => q.title);
    expect(titles.slice(0, 3)).toEqual(['mañana B', 'tarde', 'noche']);
    expect(new Set(titles)).toEqual(new Set(['mañana B', 'tarde', 'noche', 'sin hora', 'domingos', 'una vez hoy', 'solo uno', 'último día']));
    expect(life(h, 1).map(q => q.title)).not.toContain('solo uno');

    h.advanceDays(1);
    ensure(h, 0);
    const monday = life(h, 0).map(q => q.title);
    expect(monday).toContain('lunes');
    expect(monday).toContain('una vez mañana');
    expect(monday).toContain('empieza luego');
    expect(monday).not.toContain('domingos');
    expect(monday).not.toContain('último día');
  });

  it('a quest snapshots the task reward by effort', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => addTask(s, ctx, daily('grande', { effort: 3 })));
    expect(life(h)[0].reward).toEqual({ pearls: 22, stars: 3, xp: 30 });
  });
});

describe('day rollover', () => {
  it('rolls at dayStartHour, is idempotent, and undone quests simply disappear', () => {
    const h = createHarness({ profiles: 1 });
    h.at(2026, 12, 20, 10);
    h.run((s, ctx) => addTask(s, ctx, daily('cama')));
    const firstId = life(h)[0].id;
    h.at(2026, 12, 21, 3, 59);
    expect(ensure(h)).toEqual({ ok: true, value: { rolled: false } });
    expect(prof(h).day.day).toBe('2026-12-20');
    h.at(2026, 12, 21, 4, 0);
    h.clearEvents();
    expect(ensure(h)).toEqual({ ok: true, value: { rolled: true } });
    expect(prof(h).day.day).toBe('2026-12-21');
    expect(h.eventsOf('new_day')).toHaveLength(1);
    const snapshot = JSON.stringify(prof(h).day);
    expect(ensure(h)).toEqual({ ok: true, value: { rolled: false } });
    expect(JSON.stringify(prof(h).day)).toBe(snapshot);
    expect(life(h)).toHaveLength(1);
    expect(life(h)[0].id).not.toBe(firstId);
    expect(prof(h).history['2026-12-20']).toMatchObject({ lifeTotal: 1, lifeDone: 0, complete: false });
  });

  it('respects a changed dayStartHour', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => setOptions(s, ctx, { dayStartHour: 6 }));
    h.at(2026, 12, 21, 5, 0);
    ensure(h);
    expect(prof(h).day.day).toBe('2026-12-20');
    h.at(2026, 12, 21, 6, 0);
    ensure(h);
    expect(prof(h).day.day).toBe('2026-12-21');
  });

  it('crosses the year end and a gap of several days', () => {
    const h = createHarness({ profiles: 1, now: new Date(2026, 11, 30, 20).getTime() });
    h.run((s, ctx) => addTask(s, ctx, daily('leer')));
    h.at(2027, 1, 2, 9);
    ensure(h);
    expect(prof(h).day.day).toBe('2027-01-02');
    expect(life(h)).toHaveLength(1);
  });

  it('keeps the current day if the clock goes backwards', () => {
    const h = createHarness({ profiles: 1 });
    h.at(2026, 12, 22, 10);
    ensure(h);
    h.at(2026, 12, 21, 10);
    expect(ensure(h)).toEqual({ ok: true, value: { rolled: false } });
    expect(prof(h).day.day).toBe('2026-12-22');
  });
});

describe('completing and approving', () => {
  it('pays at once without approval; cannot be done twice', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => addTask(s, ctx, daily('cama', { effort: 2 })));
    const p0 = prof(h).wallet;
    const q = life(h)[0];
    expect(complete(h, q)).toMatchObject({ ok: true, value: { status: 'done', dayCompleteReady: true } });
    expect(prof(h).wallet).toEqual({ pearls: p0.pearls + 14, stars: p0.stars + 2 });
    expect(complete(h, q)).toEqual({ ok: false, error: 'already_done' });
    expect(prof(h).wallet.pearls).toBe(p0.pearls + 14);
    expect(prof(h).history[prof(h).day.day]).toMatchObject({ lifeDone: 1, lifeTotal: 1, stars: 2, pearls: 14 });
  });

  it('approval: pending pays nothing; approve pays; "aún no" the same day reopens', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => addTask(s, ctx, daily('cuarto', { needsApproval: true })));
    const q = life(h)[0];
    const pearls0 = prof(h).wallet.pearls;
    expect(complete(h, q)).toMatchObject({ ok: true, value: { status: 'pending' } });
    expect(prof(h).wallet.pearls).toBe(pearls0);
    expect(h.run((s, ctx) => approveQuest(s, ctx, h.pid(), q.id, false))).toEqual({ ok: true, value: 'open' });
    expect(prof(h).wallet.pearls).toBe(pearls0);
    complete(h, q);
    expect(h.run((s, ctx) => approveQuest(s, ctx, h.pid(), q.id, true))).toEqual({ ok: true, value: 'done' });
    expect(prof(h).wallet.pearls).toBe(pearls0 + 8);
    expect(h.run((s, ctx) => approveQuest(s, ctx, h.pid(), q.id, true))).toEqual({ ok: false, error: 'already_done' });
    expect(prof(h).wallet.pearls).toBe(pearls0 + 8);
  });

  it('pending survives rollover, is approved on a later day into its own day summary', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => addTask(s, ctx, daily('cuarto', { needsApproval: true })));
    const q = life(h)[0];
    complete(h, q);
    h.advanceDays(1);
    ensure(h);
    const carried = lifeAll(h).find(x => x.id === q.id)!;
    expect(carried.status).toBe('pending');
    expect(carried.day).toBe('2026-12-20');
    expect(life(h)).toHaveLength(1); // today's own quest for the same task
    expect(h.run((s, ctx) => approveQuest(s, ctx, h.pid(), q.id, true)).ok).toBe(true);
    expect(prof(h).history['2026-12-20']).toMatchObject({ lifeDone: 1, stars: 1, pearls: 8 });
    // today's summary is not credited with yesterday's stars
    expect(prof(h).history['2026-12-21'].stars).toBe(0);
  });

  it('"aún no" on a later day rejects (no reward, no clawback of anything else)', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => addTask(s, ctx, daily('cuarto', { needsApproval: true })));
    const q = life(h)[0];
    complete(h, q);
    h.advanceDays(1);
    const pearls = prof(h).wallet.pearls;
    expect(h.run((s, ctx) => approveQuest(s, ctx, h.pid(), q.id, false))).toEqual({ ok: true, value: 'rejected' });
    expect(prof(h).wallet.pearls).toBe(pearls);
  });

  it('auto-approves after approvalAutoDays (3) and pays once', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => addTask(s, ctx, daily('cuarto', { needsApproval: true })));
    const q = life(h)[0];
    complete(h, q);
    const pearls0 = prof(h).wallet.pearls;
    h.advanceDays(2);
    ensure(h);
    expect(lifeAll(h).find(x => x.id === q.id)?.status).toBe('pending');
    expect(prof(h).wallet.pearls).toBe(pearls0);
    h.advanceDays(1);
    h.clearEvents();
    ensure(h);
    expect(lifeAll(h).find(x => x.id === q.id)).toBeUndefined();
    expect(prof(h).wallet.pearls).toBe(pearls0 + 8);
    expect(h.eventsOf('quest_done').map(e => e.quest.id)).toEqual([q.id]);
    expect(prof(h).history['2026-12-20'].lifeDone).toBe(1);
    h.advanceDays(1);
    ensure(h);
    expect(prof(h).wallet.pearls).toBe(pearls0 + 8);
  });

  it('a long absence auto-approves on the first launch back', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => addTask(s, ctx, daily('cuarto', { needsApproval: true })));
    complete(h, life(h)[0]);
    const pearls0 = prof(h).wallet.pearls;
    h.advanceDays(10);
    ensure(h);
    expect(prof(h).wallet.pearls).toBe(pearls0 + 8);
  });

  it('island and carried-over quests cannot be completed with ¡Ya lo hice!', () => {
    const h = createHarness({ profiles: 1 });
    const iq = island(h)[0];
    expect(h.run((s, ctx) => completeLifeQuest(s, ctx, h.pid(), iq.id))).toEqual({ ok: false, error: 'not_allowed' });
    expect(h.run((s, ctx) => completeLifeQuest(s, ctx, h.pid(), 'missing'))).toEqual({ ok: false, error: 'not_found' });
  });
});

describe('passes (Hoy no)', () => {
  it('limited per day, reset the next day; 0 passes means none', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => addTask(s, ctx, daily('a')));
    h.run((s, ctx) => addTask(s, ctx, daily('b')));
    const [a, b] = life(h);
    expect(h.run((s, ctx) => passQuest(s, ctx, h.pid(), a.id)).ok).toBe(true);
    expect(h.run((s, ctx) => passQuest(s, ctx, h.pid(), b.id))).toEqual({ ok: false, error: 'no_passes' });
    expect(h.run((s, ctx) => passQuest(s, ctx, h.pid(), a.id))).toEqual({ ok: false, error: 'already_done' });
    h.advanceDays(1);
    ensure(h);
    const [a2] = life(h);
    expect(h.run((s, ctx) => passQuest(s, ctx, h.pid(), a2.id)).ok).toBe(true);
    h.run((s, ctx) => setOptions(s, ctx, { dailyPasses: 0 }));
    h.advanceDays(1);
    ensure(h);
    expect(h.run((s, ctx) => passQuest(s, ctx, h.pid(), life(h)[0].id))).toEqual({ ok: false, error: 'no_passes' });
  });

  it('island quests cannot be passed', () => {
    const h = createHarness({ profiles: 1 });
    expect(h.run((s, ctx) => passQuest(s, ctx, h.pid(), island(h)[0].id))).toEqual({ ok: false, error: 'not_allowed' });
  });
});

describe('Día completo', () => {
  it('needs at least one life quest; all passed is not complete', () => {
    const h = createHarness({ profiles: 1 });
    expect(h.run((s, ctx) => dayCompleteStatus(s, ctx, h.pid())).complete).toBe(false);
    expect(h.run((s, ctx) => claimDayComplete(s, ctx, h.pid()))).toEqual({ ok: false, error: 'not_allowed' });
    h.run((s, ctx) => addTask(s, ctx, daily('a')));
    h.run((s, ctx) => passQuest(s, ctx, h.pid(), life(h)[0].id));
    expect(h.run((s, ctx) => dayCompleteStatus(s, ctx, h.pid())).complete).toBe(false);
  });

  it('done + pending + passed completes; claimed once; pays box, pearls, star, XP', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => addTask(s, ctx, daily('a')));
    h.run((s, ctx) => addTask(s, ctx, daily('b', { needsApproval: true })));
    h.run((s, ctx) => addTask(s, ctx, daily('c')));
    const by = (t: string) => life(h).find(q => q.title === t)!;
    const [a, b, c] = [by('a'), by('b'), by('c')];
    complete(h, a);
    expect(h.run((s, ctx) => dayCompleteStatus(s, ctx, h.pid())).complete).toBe(false);
    complete(h, b);
    h.run((s, ctx) => passQuest(s, ctx, h.pid(), c.id));
    const st = h.run((s, ctx) => dayCompleteStatus(s, ctx, h.pid()));
    expect(st).toMatchObject({ total: 3, done: 1, pending: 1, passed: 1, open: 0, complete: true, ready: true });
    const before = { ...prof(h).wallet, boxes: prof(h).boxes.length };
    h.clearEvents();
    expect(h.run((s, ctx) => claimDayComplete(s, ctx, h.pid())).ok).toBe(true);
    expect(prof(h).wallet).toEqual({ pearls: before.pearls + 10, stars: before.stars + 1 });
    expect(prof(h).boxes.length).toBe(before.boxes + 1);
    expect(h.eventsOf('day_complete')).toHaveLength(1);
    expect(h.run((s, ctx) => claimDayComplete(s, ctx, h.pid()))).toEqual({ ok: false, error: 'already_done' });
    expect(prof(h).history[prof(h).day.day].complete).toBe(true);
  });

  describe('own goals ("Mis metas") never block it', () => {
    function grandeWith(goals: string[]): Harness {
      const h = createHarness({ profiles: 1 });
      h.run((s, ctx) => setOptions(s, ctx, { selfTasksNeedApproval: false }));
      h.run((s, ctx) => addTask(s, ctx, daily('casa')));
      expect(h.run((s, ctx) => setProfileStage(s, ctx, h.pid(), 'grande')).ok).toBe(true);
      ensure(h);
      for (const g of goals) expect(h.run((s, ctx) => addOwnTask(s, ctx, h.pid(), { title: g, effort: 2, repeat: 'today' })).ok).toBe(true);
      return h;
    }
    const st = (h: Harness) => h.run((s, ctx) => dayCompleteStatus(s, ctx, h.pid()));

    it('every parent task done + an own goal still open → complete; counts keep everything', () => {
      const h = grandeWith(['Leer un capítulo']);
      expect(st(h)).toMatchObject({ total: 2, needed: 1, neededOpen: 1, complete: false });
      complete(h, life(h).find(q => q.title === 'casa')!);
      expect(st(h)).toMatchObject({ total: 2, done: 1, open: 1, needed: 1, neededOpen: 0, complete: true, ready: true });
      expect(h.run((s, ctx) => claimDayComplete(s, ctx, h.pid())).ok).toBe(true);
      // the own goal stays doable after claiming and still pays
      const own = life(h).find(q => q.title === 'Leer un capítulo')!;
      expect(own.self).toBe(true);
      const r = complete(h, own);
      expect(r.ok).toBe(true);
      expect(st(h)).toMatchObject({ total: 2, done: 2, open: 0, claimed: true, ready: false });
    });

    it('a parent task still open keeps it incomplete even if the own goal is done', () => {
      const h = grandeWith(['Leer']);
      complete(h, life(h).find(q => q.title === 'Leer')!);
      expect(st(h)).toMatchObject({ needed: 1, neededOpen: 1, complete: false });
    });

    it('needed quests all passed: an own goal done is the "at least one done" that completes it', () => {
      const h = grandeWith(['Leer']);
      h.run((s, ctx) => passQuest(s, ctx, h.pid(), life(h).find(q => q.title === 'casa')!.id));
      expect(st(h).complete).toBe(false);
      complete(h, life(h).find(q => q.title === 'Leer')!);
      expect(st(h)).toMatchObject({ neededOpen: 0, complete: true });
    });

    it('only own goals: complete when every own goal is settled (as before)', () => {
      const h = createHarness({ profiles: 1 });
      h.run((s, ctx) => setOptions(s, ctx, { selfTasksNeedApproval: false }));
      expect(h.run((s, ctx) => setProfileStage(s, ctx, h.pid(), 'grande')).ok).toBe(true);
      ensure(h);
      for (const g of ['Uno', 'Dos']) expect(h.run((s, ctx) => addOwnTask(s, ctx, h.pid(), { title: g, effort: 1, repeat: 'today' })).ok).toBe(true);
      complete(h, life(h).find(q => q.title === 'Uno')!);
      expect(st(h)).toMatchObject({ total: 2, needed: 0, complete: false });
      complete(h, life(h).find(q => q.title === 'Dos')!);
      expect(st(h)).toMatchObject({ total: 2, needed: 0, complete: true });
    });
  });

  it('pending carried from yesterday does not count toward today', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => addTask(s, ctx, daily('a', { needsApproval: true, schedule: { kind: 'once', day: '2026-12-20' } })));
    complete(h, life(h)[0]);
    h.advanceDays(1);
    ensure(h);
    expect(h.run((s, ctx) => dayCompleteStatus(s, ctx, h.pid()))).toMatchObject({ total: 0, complete: false });
  });
});

describe('parent edits tasks mid-day', () => {
  it('adds missing, updates/removes open quests, never touches done/pending/passed, never duplicates', () => {
    const h = createHarness({ profiles: 1 });
    const t1 = h.run((s, ctx) => addTask(s, ctx, daily('uno'))); if (!t1.ok) throw 0;
    const t2 = h.run((s, ctx) => addTask(s, ctx, daily('dos'))); if (!t2.ok) throw 0;
    const t3 = h.run((s, ctx) => addTask(s, ctx, daily('tres'))); if (!t3.ok) throw 0;
    const q1 = life(h).find(q => q.taskId === t1.value.id)!;
    complete(h, q1);
    // edit a done task and an open one
    h.run((s, ctx) => updateTask(s, ctx, t1.value.id, { title: 'uno editado', effort: 3 }));
    h.run((s, ctx) => updateTask(s, ctx, t2.value.id, { title: 'dos editado', effort: 3 }));
    const after = life(h);
    expect(after.find(q => q.taskId === t1.value.id)).toMatchObject({ title: 'uno', status: 'done', effort: 1 });
    expect(after.find(q => q.taskId === t2.value.id)).toMatchObject({ title: 'dos editado', effort: 3, reward: { pearls: 22, stars: 3, xp: 30 } });
    // delete done and open tasks
    h.run((s, ctx) => deleteTask(s, ctx, t1.value.id));
    h.run((s, ctx) => deleteTask(s, ctx, t3.value.id));
    expect(life(h).map(q => q.taskId).sort()).toEqual([t1.value.id, t2.value.id].sort());
    // refresh again: nothing changes, nothing duplicated
    const snap = JSON.stringify(life(h));
    expect(h.run((s, ctx) => refreshLifeQuests(s, ctx, h.pid()))).toEqual({ ok: true, value: { added: 0, updated: 0, removed: 0 } });
    expect(JSON.stringify(life(h))).toBe(snap);
    // re-adding the done task's schedule does not duplicate it
    h.run((s, ctx) => addTask(s, ctx, daily('cuatro')));
    expect(life(h)).toHaveLength(3);
  });
});

describe('Aventuras (island quests)', () => {
  it('2 per day, 3 from level 5; deterministic per day and profile; only unlocked islands', () => {
    const h = createHarness({ profiles: 2 });
    expect(island(h, 0)).toHaveLength(2);
    expect(island(h, 0).every(q => q.island === 'shimu')).toBe(true);
    const ctx = h.ctx();
    const p = prof(h, 0);
    const again = pickIslandQuests(ctx, p, p.day.day, []);
    expect(again.map(q => q.template)).toEqual(pickIslandQuests(ctx, p, p.day.day, []).map(q => q.template));
    h.run((s, c) => grantReward(s, c, h.pid(0), { xp: xpForLevel(5) }, 'other'));
    h.advanceDays(1);
    ensure(h, 0);
    expect(island(h, 0)).toHaveLength(3);
  });

  it('never repeats yesterday when there are other choices; minLevel and season respected', () => {
    const h = createHarness({ profiles: 1, now: new Date(2027, 2, 1, 10).getTime() }); // March: no fiesta
    for (let d = 0; d < 30; d++) {
      const yesterday = island(h).map(q => q.template);
      h.advanceDays(1);
      ensure(h);
      const today = island(h).map(q => q.template);
      for (const t of today) expect(yesterday).not.toContain(t);
      expect(today).not.toContain('t_coral');
      expect(today).not.toContain('t_lvl8');
      expect(today).not.toContain('t_fiesta');
    }
  });

  it('progress from world events completes and pays automatically, never stars', () => {
    const h = createHarness({ profiles: 1 });
    const p = prof(h);
    const q: IslandQuest = {
      id: `${p.day.day}:island:x`, day: p.day.day, kind: 'island', title: 'Conchas', icon: 'shell', status: 'open',
      reward: { pearls: 10, xp: 12 }, order: 9, template: 't_shells', island: 'shimu',
      goal: { type: 'collect', tag: 'concha', count: 2 }, progress: 0, target: 2,
    };
    h.save = { ...h.save, profiles: { ...h.save.profiles, [p.id]: { ...p, day: { ...p.day, quests: [q] } } } };
    const w0 = prof(h).wallet;
    expect(h.run((s, ctx) => islandEvent(s, ctx, h.pid(), { type: 'collect', tag: 'bicho' }))).toEqual([]);
    expect(h.run((s, ctx) => islandEvent(s, ctx, h.pid(), { type: 'collect', tag: 'concha' }))).toEqual([]);
    expect(island(h)[0].progress).toBe(1);
    expect(h.run((s, ctx) => islandEvent(s, ctx, h.pid(), { type: 'collect', tag: 'concha' }))).toEqual([q.id]);
    expect(island(h)[0].status).toBe('done');
    expect(prof(h).wallet).toEqual({ pearls: w0.pearls + 10, stars: w0.stars });
    expect(h.run((s, ctx) => islandEvent(s, ctx, h.pid(), { type: 'collect', tag: 'concha' }))).toEqual([]);
    expect(prof(h).wallet.pearls).toBe(w0.pearls + 10);
  });

  it('talk goals count distinct friends talked to today', () => {
    const h = createHarness({ profiles: 1 });
    const p = prof(h);
    const q: IslandQuest = {
      id: `${p.day.day}:island:t`, day: p.day.day, kind: 'island', title: 'Saluda', icon: 'chat', status: 'open',
      reward: { pearls: 10, xp: 12 }, order: 9, template: 't_talk', island: 'shimu',
      goal: { type: 'talk', npcs: ['tula', 'tito'] }, progress: 0, target: 2,
    };
    h.save = { ...h.save, profiles: { ...h.save.profiles, [p.id]: { ...p, day: { ...p.day, quests: [q] } } } };
    h.run((s, ctx) => talk(s, ctx, h.pid(), 'tula'));
    h.run((s, ctx) => talk(s, ctx, h.pid(), 'tula'));
    expect(island(h)[0].progress).toBe(1);
    h.run((s, ctx) => talk(s, ctx, h.pid(), 'tito'));
    expect(island(h)[0].status).toBe('done');
  });
});

describe('Regalo del día', () => {
  it('once a day, cycling 8, 10, 12, Cajita, 12, 15, Caja', () => {
    const h = createHarness({ profiles: 1 });
    const got: string[] = [];
    for (let d = 0; d < 8; d++) {
      const r = h.run((s, ctx) => claimDailyGift(s, ctx, h.pid()));
      if (!r.ok) throw new Error(r.error);
      got.push(r.value.pearls ? String(r.value.pearls) : r.value.boxes![0]);
      expect(h.run((s, ctx) => claimDailyGift(s, ctx, h.pid()))).toEqual({ ok: false, error: 'already_done' });
      h.advanceDays(1);
    }
    expect(got).toEqual(['8', '10', '12', 'small', '12', '15', 'medium', '8']);
  });
});

describe('study plumbing', () => {
  const result = (stars: 1 | 2 | 3, mode: 'learn' | 'exam' = 'learn'): SessionResult => ({
    id: 's', packId: 'pk', skills: [], mode, startedAt: 0, endedAt: 10 * 60000, total: 8, firstTry: 8, stars, answers: [],
  });

  function withStudy(): Harness {
    const base = createNullLearning();
    const learning: LearningApi = {
      ...base,
      planStudyTargets: (_p, _d, _r, count) => Array.from({ length: count }, (_, i) => ({
        subject: 'ingles', packId: 'pk', skills: [`pk/u/s${i}`], mode: 'review', questions: 8, title: `Repasa ${i}`, subtitle: '',
      })),
    };
    return createHarness({ profiles: 1, learning });
  }

  it('study quests pay by session stars (+exam star), count for the day, extra practice is capped', () => {
    const h = withStudy();
    const study = prof(h).day.quests.filter(q => q.kind === 'study');
    expect(study).toHaveLength(3);
    expect(study[0].kind === 'study' && study[0].npc).toBe('robin');
    const w0 = prof(h).wallet;
    const r = h.run((s, ctx) => finishStudy(s, ctx, h.pid(), study[0].id, result(3, 'exam')));
    expect(r).toEqual({ ok: true, value: { reward: { pearls: 24, stars: 3, xp: 22 }, extra: false } });
    expect(prof(h).wallet).toEqual({ pearls: w0.pearls + 24, stars: w0.stars + 3 });
    expect(prof(h).history[prof(h).day.day].minutes).toBe(10);
    expect(h.run((s, ctx) => finishStudy(s, ctx, h.pid(), study[0].id, result(1)))).toEqual({ ok: false, error: 'already_done' });
    let paid = 0;
    for (let i = 0; i < 7; i++) {
      const x = h.run((s, ctx) => finishStudy(s, ctx, h.pid(), null, result(2)));
      if (x.ok && x.value.reward.pearls) paid++;
    }
    expect(paid).toBe(5);
    expect(prof(h).streak.current).toBe(1);
  });
});

describe('own goals never auto-approve', () => {
  const ownGoal = () => {
    const h = createHarness({ profiles: 1 });
    expect(h.run((s, ctx) => setProfileStage(s, ctx, h.pid(), 'grande')).ok).toBe(true);
    expect(h.run((s, ctx) => addOwnTask(s, ctx, h.pid(), { title: 'Leer', effort: 1, repeat: 'today' })).ok).toBe(true);
    const q = life(h)[0]!;
    expect(q.self).toBe(true);
    complete(h, q);
    expect(lifeAll(h).find(x => x.id === q.id)?.status).toBe('pending');
    return { h, q };
  };

  it('a pending own goal is still pending after 10 days, then the parent approves it and it pays once', () => {
    const { h, q } = ownGoal();
    const pearls0 = prof(h).wallet.pearls;
    for (let i = 0; i < 10; i++) { h.advanceDays(1); ensure(h); }
    expect(lifeAll(h).find(x => x.id === q.id)?.status).toBe('pending');
    expect(prof(h).wallet.pearls).toBe(pearls0);
    h.clearEvents();
    expect(h.run((s, ctx) => approveQuest(s, ctx, h.pid(), q.id, true)).ok).toBe(true);
    expect(prof(h).wallet.pearls).toBe(pearls0 + 8);
    expect(h.eventsOf('quest_done').map(e => e.quest.id)).toEqual([q.id]);
    h.advanceDays(1);
    ensure(h);
    expect(prof(h).wallet.pearls).toBe(pearls0 + 8);
  });

  it('a parent-made pending quest still auto-approves and has no self flag', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => addTask(s, ctx, daily('cuarto', { needsApproval: true })));
    const q = life(h)[0]!;
    expect(q.self).toBeUndefined();
    complete(h, q);
    h.advanceDays(3);
    ensure(h);
    expect(lifeAll(h).find(x => x.id === q.id)).toBeUndefined();
  });

  it('the self flag survives a save round trip', () => {
    const { h, q } = ownGoal();
    const m = migrate(JSON.parse(JSON.stringify(h.save)), h.now)!;
    expect(m.profiles[h.pid()]!.day.quests.find(x => x.id === q.id)).toMatchObject({ kind: 'life', self: true });
  });
});
