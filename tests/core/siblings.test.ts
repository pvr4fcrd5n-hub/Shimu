import { describe, expect, it } from 'vitest';
import {
  addTask, createProfile, deleteProfile, setOptions, setProfileStage, setTaskActive, updateTask, deleteTask, updateSettings,
} from '../../src/core/family';
import {
  addOwnTask, removeOwnTask, setReadAloud, visitSibling, READ_ALOUD_FLAG, type OwnTaskInput,
} from '../../src/core/siblings';
import { sendCarinito } from '../../src/core/mail';
import { claimDayComplete, completeLifeQuest, ensureDay } from '../../src/core/quests';
import * as sel from '../../src/core/selectors';
import { CONFIG } from '../../src/core/config';
import { SAVE_VERSION, type LifeQuest, type ProfileId, type TaskDef } from '../../src/core/types';
import { AVATAR, createHarness, prof, type Harness } from './fixtures';
import { expectOk, localMs, makeGame } from '../integration/helpers';
import { fixtureCatalogs } from './fixtures';

const env = (h: Harness) => ({ data: h.data, day: h.ctx().day });

function grande(h: Harness, i = 0): ProfileId {
  const pid = h.pid(i);
  expect(h.run((s, ctx) => setProfileStage(s, ctx, pid, 'grande')).ok).toBe(true);
  return pid;
}

const goal = (title: string, extra: Partial<OwnTaskInput> = {}): OwnTaskInput => ({ title, effort: 2, repeat: 'daily', ...extra });

function addGoal(h: Harness, pid: ProfileId, input: OwnTaskInput) {
  return h.run((s, ctx) => { ensureDay(s, ctx, pid); return addOwnTask(s, ctx, pid, input); });
}

const lifeQuests = (h: Harness, i = 0) => prof(h, i).day.quests.filter((q): q is LifeQuest => q.kind === 'life');

describe('play style', () => {
  it('new players are peque unless told otherwise; an unknown style is refused', () => {
    const h = createHarness({ profiles: 1 });
    expect(prof(h).stage).toBe('peque');
    const r = h.run((s, ctx) => createProfile(s, ctx, { name: 'Mayor', avatar: AVATAR, stage: 'grande' }));
    expect(r.ok && h.save.profiles[r.value].stage).toBe('grande');
    expect(h.run((s, ctx) => createProfile(s, ctx, { name: 'X', avatar: AVATAR, stage: 'adulto' as never }))).toEqual({ ok: false, error: 'invalid' });
    expect(sel.profileList(h.save).map(c => c.stage)).toEqual(['peque', 'grande']);
    expect(sel.otherProfiles(h.save, h.pid(0)).map(c => c.stage)).toEqual(['grande']);
  });

  it('a parent changes the play style; unknown profile or style fails', () => {
    const h = createHarness({ profiles: 2 });
    expect(h.run((s, ctx) => setProfileStage(s, ctx, h.pid(1), 'grande')).ok).toBe(true);
    expect(prof(h, 1).stage).toBe('grande');
    expect(h.run((s, ctx) => setProfileStage(s, ctx, 'ghost', 'grande'))).toEqual({ ok: false, error: 'not_found' });
    expect(h.run((s, ctx) => setProfileStage(s, ctx, h.pid(1), 'mini' as never))).toEqual({ ok: false, error: 'invalid' });
    expect(prof(h, 1).stage).toBe('grande');
  });

  it('read-aloud: device voice AND (own choice, else on for peque / off for grande)', () => {
    const h = createHarness({ profiles: 2 });
    const [a, b] = h.save.order;
    grande(h, 1);
    expect(sel.readAloud(h.save, a)).toBe(true);
    expect(sel.readAloud(h.save, b)).toBe(false);
    expect(h.run((s, ctx) => setReadAloud(s, ctx, b, true)).ok).toBe(true);
    expect(sel.readAloud(h.save, b)).toBe(true);
    expect(h.run((s, ctx) => setReadAloud(s, ctx, a, false)).ok).toBe(true);
    expect(sel.readAloud(h.save, a)).toBe(false);
    expect(h.run((s, ctx) => setReadAloud(s, ctx, a, 'yes' as never))).toEqual({ ok: false, error: 'invalid' });
    // the device setting rules over everything
    h.run(s => updateSettings(s, { voice: false }));
    expect(sel.readAloud(h.save, b)).toBe(false);
    h.run(s => updateSettings(s, { voice: true }));
    // a new play style starts from its own default
    h.run((s, ctx) => setProfileStage(s, ctx, b, 'peque'));
    expect(prof(h, 1).world.flags[READ_ALOUD_FLAG]).toBeUndefined();
    expect(sel.readAloud(h.save, b)).toBe(true);
    expect(sel.readAloud(h.save, 'ghost')).toBe(false);
  });
});

describe('Mis metas', () => {
  it("only for 'grande' players", () => {
    const h = createHarness({ profiles: 1 });
    expect(addGoal(h, h.pid(), goal('Leer un capítulo'))).toEqual({ ok: false, error: 'not_allowed' });
    expect(sel.ownTasks(h.save, env(h), h.pid())).toMatchObject({ allowed: false, canAdd: false, tasks: [] });
  });

  it('a goal is a life task for that player only and shows up today at once', () => {
    const h = createHarness({ profiles: 2 });
    const pid = grande(h);
    const r = addGoal(h, pid, { title: '  Practicar   guitarra ', effort: 3, repeat: 'today', icon: 'piano', timeOfDay: 'tarde', note: 'Las escalas' });
    if (!r.ok) throw new Error(r.error);
    const today = h.ctx().day;
    expect(r.value).toMatchObject({
      title: 'Practicar guitarra', effort: 3, icon: 'piano', timeOfDay: 'tarde', note: 'Las escalas', category: 'otro',
      assignees: [pid], schedule: { kind: 'once', day: today }, needsApproval: true, active: true, source: 'self',
    });
    expect(lifeQuests(h, 0).map(q => q.title)).toEqual(['Practicar guitarra']);
    expect(lifeQuests(h, 0)[0]).toMatchObject({ needsApproval: true, reward: CONFIG.lifeReward[3] });
    expect(lifeQuests(h, 1)).toHaveLength(0);
    // the parents see it in Tareas
    expect(sel.taskList(h.save, env(h)).map(r => r.task.id)).toContain(r.value.id);
    // "solo hoy" does not come back tomorrow; "todos los días" does
    const daily = addGoal(h, pid, goal('Tender mi cama', { category: 'hogar', timeOfDay: 'manana' }));
    expect(daily.ok && daily.value.category).toBe('hogar');
    h.advanceDays(1);
    h.run((s, ctx) => ensureDay(s, ctx, pid));
    expect(lifeQuests(h, 0).map(q => q.title)).toEqual(['Tender mi cama']);
  });

  it('waits for a parent only when the family option says so, and the option updates every goal', () => {
    const h = createHarness({ profiles: 1 });
    const pid = grande(h);
    expect(h.save.family.options.selfTasksNeedApproval).toBe(true);
    const r = addGoal(h, pid, goal('Ejercicio 20 minutos'));
    expect(r.ok && r.value.needsApproval).toBe(true);
    // parents' own tasks follow approvalDefault, not this option
    const parentTask = h.run((s, ctx) => addTask(s, ctx, { title: 'Barrer' }));
    expect(parentTask.ok && parentTask.value.needsApproval).toBe(false);
    const o = h.run((s, ctx) => setOptions(s, ctx, { selfTasksNeedApproval: false }));
    expect(o.ok && o.value.selfTasksNeedApproval).toBe(false);
    expect(Object.values(h.save.family.tasks).find(t => t.source === 'self')!.needsApproval).toBe(false);
    expect(lifeQuests(h).find(q => q.title === 'Ejercicio 20 minutos')!.needsApproval).toBe(false);
    expect(sel.ownTasks(h.save, env(h), pid).needsApproval).toBe(false);
    const q = lifeQuests(h).find(x => x.title === 'Ejercicio 20 minutos')!;
    const done = h.run((s, ctx) => completeLifeQuest(s, ctx, pid, q.id));
    expect(done.ok && done.value.status).toBe('done');
    const next = addGoal(h, pid, goal('Leer un capítulo'));
    expect(next.ok && next.value.needsApproval).toBe(false);
  });

  it('refuses bad input', () => {
    const h = createHarness({ profiles: 1 });
    const pid = grande(h);
    expect(addGoal(h, pid, goal('  '))).toEqual({ ok: false, error: 'invalid' });
    expect(addGoal(h, pid, goal('x', { effort: 4 as never }))).toEqual({ ok: false, error: 'invalid' });
    expect(addGoal(h, pid, goal('x', { repeat: 'weekly' as never }))).toEqual({ ok: false, error: 'invalid' });
    expect(addGoal(h, pid, null as never)).toEqual({ ok: false, error: 'invalid' });
    const long = addGoal(h, pid, goal('a'.repeat(200)));
    expect(long.ok && long.value.title.length).toBe(CONFIG.limits.taskTitleMax);
    // refused attempts do not count toward the daily limit
    expect(sel.ownTasks(h.save, env(h), pid).addedToday).toBe(1);
  });

  it('at most 3 added per day (removing one does not give it back)', () => {
    const h = createHarness({ profiles: 1 });
    const pid = grande(h);
    const ids: string[] = [];
    for (let i = 0; i < CONFIG.siblings.selfTasksMaxNewPerDay; i++) {
      const r = addGoal(h, pid, goal(`Meta ${i}`));
      if (r.ok) ids.push(r.value.id);
    }
    expect(ids).toHaveLength(3);
    expect(sel.ownTasks(h.save, env(h), pid)).toMatchObject({ canAdd: false, addedToday: 3, maxPerDay: 3, active: 3 });
    expect(addGoal(h, pid, goal('Otra'))).toEqual({ ok: false, error: 'limit_reached' });
    expect(h.run((s, ctx) => removeOwnTask(s, ctx, pid, ids[0])).ok).toBe(true);
    expect(addGoal(h, pid, goal('Otra'))).toEqual({ ok: false, error: 'limit_reached' });
    h.advanceDays(1);
    expect(addGoal(h, pid, goal('Otra')).ok).toBe(true);
  });

  it('at most 6 active at once; paused and finished one-day goals do not count', () => {
    const h = createHarness({ profiles: 1 });
    const pid = grande(h);
    const ids: string[] = [];
    for (let d = 0; d < 2; d++) {
      for (let i = 0; i < 3; i++) {
        const r = addGoal(h, pid, goal(`Meta ${d}-${i}`));
        if (r.ok) ids.push(r.value.id);
      }
      h.advanceDays(1);
    }
    expect(ids).toHaveLength(CONFIG.siblings.selfTasksMaxActive);
    expect(addGoal(h, pid, goal('Séptima'))).toEqual({ ok: false, error: 'limit_reached' });
    expect(sel.ownTasks(h.save, env(h), pid)).toMatchObject({ active: 6, maxActive: 6, canAdd: false, addedToday: 0 });
    // a parent pauses one: there is room again
    expect(h.run((s, ctx) => setTaskActive(s, ctx, ids[0], false)).ok).toBe(true);
    expect(sel.ownTasks(h.save, env(h), pid)).toMatchObject({ active: 5, canAdd: true });
    const once = addGoal(h, pid, goal('Solo hoy', { repeat: 'today' }));
    expect(once.ok).toBe(true);
    expect(addGoal(h, pid, goal('Otra'))).toEqual({ ok: false, error: 'limit_reached' });
    // tomorrow the one-day goal has run out and no longer counts
    h.advanceDays(1);
    const info = sel.ownTasks(h.save, env(h), pid);
    expect(info.active).toBe(5);
    expect(info.tasks.map(r => r.task.title)).not.toContain('Solo hoy');
    expect(info.tasks).toHaveLength(6); // the paused one is listed too
    // adding a new goal tidies away finished one-day goals
    expect(once.ok && h.save.family.tasks[once.value.id]).toBeTruthy();
    expect(addGoal(h, pid, goal('Nueva')).ok).toBe(true);
    expect(once.ok && h.save.family.tasks[once.value.id]).toBeUndefined();
  });

  it('removing a goal: an open quest goes, a done one stays paid, only own goals', () => {
    const h = createHarness({ profiles: 2 });
    const pid = grande(h);
    const other = grande(h, 1);
    const g1 = addGoal(h, pid, goal('Leer un capítulo', { effort: 1 }));
    const g2 = addGoal(h, pid, goal('Practicar piano'));
    const theirs = addGoal(h, other, goal('Lavar los trastes'));
    if (!g1.ok || !g2.ok || !theirs.ok) throw new Error('setup');
    const parentTask = h.run((s, ctx) => addTask(s, ctx, { title: 'Barrer' }));
    if (!parentTask.ok) throw new Error('setup');
    h.run((s, ctx) => setOptions(s, ctx, { selfTasksNeedApproval: false }));
    const q1 = lifeQuests(h).find(q => q.taskId === g1.value.id)!;
    h.run((s, ctx) => completeLifeQuest(s, ctx, pid, q1.id));
    const pearls = prof(h).wallet.pearls;

    expect(h.run((s, ctx) => removeOwnTask(s, ctx, pid, theirs.value.id))).toEqual({ ok: false, error: 'not_allowed' });
    expect(h.run((s, ctx) => removeOwnTask(s, ctx, pid, parentTask.value.id))).toEqual({ ok: false, error: 'not_allowed' });
    expect(h.run((s, ctx) => removeOwnTask(s, ctx, pid, 'nope'))).toEqual({ ok: false, error: 'not_found' });
    expect(h.run((s, ctx) => removeOwnTask(s, ctx, pid, g1.value.id)).ok).toBe(true);
    expect(h.run((s, ctx) => removeOwnTask(s, ctx, pid, g2.value.id)).ok).toBe(true);
    const titles = lifeQuests(h).map(q => [q.title, q.status]);
    expect(titles).toContainEqual(['Leer un capítulo', 'done']);
    expect(titles.map(t => t[0])).not.toContain('Practicar piano');
    expect(prof(h).wallet.pearls).toBe(pearls);
    expect(h.save.family.tasks[theirs.value.id]).toBeDefined();
    // a 'peque' player cannot remove goals (a parent still can)
    h.run((s, ctx) => setProfileStage(s, ctx, other, 'peque'));
    expect(h.run((s, ctx) => removeOwnTask(s, ctx, other, theirs.value.id))).toEqual({ ok: false, error: 'not_allowed' });
  });

  it('parents keep full control with the normal task actions', () => {
    const h = createHarness({ profiles: 1 });
    const pid = grande(h);
    const g = addGoal(h, pid, goal('Leer un capítulo'));
    if (!g.ok) throw new Error(g.error);
    const edited = h.run((s, ctx) => updateTask(s, ctx, g.value.id, { title: 'Leer dos capítulos', effort: 3 }));
    expect(edited.ok && edited.value).toMatchObject({ title: 'Leer dos capítulos', effort: 3, source: 'self', assignees: [pid] });
    expect(lifeQuests(h)[0]).toMatchObject({ title: 'Leer dos capítulos', effort: 3 });
    expect(sel.ownTasks(h.save, env(h), pid).tasks[0]).toMatchObject({ repeat: 'daily', task: { title: 'Leer dos capítulos' } });
    expect(sel.ownTasks(h.save, env(h), pid).tasks[0].quest).toMatchObject({ title: 'Leer dos capítulos', status: 'open' });
    expect(h.run((s, ctx) => deleteTask(s, ctx, g.value.id)).ok).toBe(true);
    expect(lifeQuests(h)).toHaveLength(0);
  });

  it("deleting a player deletes their own goals (and nobody else's tasks)", () => {
    const h = createHarness({ profiles: 2 });
    const [a, b] = h.save.order;
    grande(h, 0);
    grande(h, 1);
    const ga = addGoal(h, a, goal('De A'));
    const gb = addGoal(h, b, goal('De B'));
    const shared = h.run((s, ctx) => addTask(s, ctx, { title: 'Solo de A', assignees: [a] }));
    if (!ga.ok || !gb.ok || !shared.ok) throw new Error('setup');
    expect(h.run((s, ctx) => deleteProfile(s, ctx, a)).ok).toBe(true);
    expect(h.save.family.tasks[ga.value.id]).toBeUndefined();
    expect(h.save.family.tasks[gb.value.id]).toBeDefined();
    expect(h.save.family.tasks[shared.value.id]).toMatchObject({ assignees: 'all', active: false });
  });

  it('ownTasks has the shape the UI needs', () => {
    const h = createHarness({ profiles: 1 });
    const pid = grande(h);
    expect(sel.ownTasks(h.save, env(h), pid)).toEqual({
      allowed: true, tasks: [], canAdd: true, active: 0, maxActive: 6, addedToday: 0, maxPerDay: 3, needsApproval: true,
    });
    addGoal(h, pid, goal('Hoy', { repeat: 'today' }));
    const info = sel.ownTasks(h.save, env(h), pid);
    expect(info.tasks.map(r => r.repeat)).toEqual(['today']);
    expect(JSON.parse(JSON.stringify(info))).toEqual(info);
    expect(sel.ownTasks(h.save, env(h), 'ghost')).toMatchObject({ allowed: false, tasks: [], canAdd: false });
  });
});

describe('Cariñito with three players', () => {
  it('one per sender → receiver pair a day', () => {
    const h = createHarness({ profiles: 3 });
    const [a, b, c] = h.save.order;
    expect(h.run((s, ctx) => sendCarinito(s, ctx, a, b)).ok).toBe(true);
    expect(h.run((s, ctx) => sendCarinito(s, ctx, a, c)).ok).toBe(true);
    expect(h.run((s, ctx) => sendCarinito(s, ctx, c, b)).ok).toBe(true);
    expect(h.run((s, ctx) => sendCarinito(s, ctx, a, b))).toEqual({ ok: false, error: 'limit_reached' });
    expect(prof(h, 1).mailbox.filter(l => l.from.kind === 'twin').map(l => l.from.id)).toEqual([a, c]);
    // XP for the sender each time, nothing from the wallet
    expect(prof(h, 0).xp).toBe(2 * CONFIG.carinito.senderXp);
    const infoA = sel.carinito(h.save, env(h), a);
    expect(infoA).toMatchObject({ canSend: false, targets: [] });
    expect(infoA.all.map(x => [x.id, x.sentToday])).toEqual([[b, true], [c, true]]);
    const infoB = sel.carinito(h.save, env(h), b);
    expect(infoB.canSend).toBe(true);
    expect(infoB.targets.map(x => x.id)).toEqual([a, c]);
    expect(infoB.all.every(x => !x.sentToday)).toBe(true);
    expect(sel.errorText('limit_reached', 'sendCarinito')).toMatch(/Mañana/);
  });
});

describe('casitas', () => {
  it('one entry per lot: owner by position, roof = accent, my house, día completo', () => {
    const h = createHarness({ profiles: 3 });
    const [a, b, c] = h.save.order;
    h.run((s, ctx) => addTask(s, ctx, { title: 'Tender la cama', assignees: [b] }));
    const q = lifeQuests(h, 1)[0];
    h.run((s, ctx) => completeLifeQuest(s, ctx, b, q.id));
    h.run((s, ctx) => claimDayComplete(s, ctx, b));
    const list = sel.houses(h.save, env(h), c);
    expect(list).toHaveLength(4);
    expect(list.map(x => x.lot)).toEqual([0, 1, 2, 3]);
    expect(list.map(x => x.profile?.id ?? null)).toEqual([a, b, c, null]);
    expect(list.map(x => x.mine)).toEqual([false, false, true, false]);
    expect(list.map(x => x.dayComplete)).toEqual([false, true, false, false]);
    expect(list[0].roof).toBe(AVATAR.accent);
    expect(list[3]).toEqual({ lot: 3, profile: null, mine: false, roof: null, dayComplete: false, stage: 0 });
    // the lot follows the player list: deleting the first player moves the others up
    h.run((s, ctx) => deleteProfile(s, ctx, a));
    expect(sel.houses(h.save, env(h), c).map(x => x.profile?.id ?? null)).toEqual([b, c, null, null]);
  });
});

describe('visits', () => {
  it('visitCard: their look, a copy of their room and their progress', () => {
    const h = createHarness({ profiles: 2 });
    const [, b] = h.save.order;
    h.run((s, ctx) => {
      const p = s.profiles[b];
      p.world.room.placed.push({ uid: 'u1', item: 'shell_a', x: 1, z: 1, rot: 0 });
      p.album.finds.shell_a = 3;
      p.album.finds.gem = 1;
      p.friends.tula = { points: 12, level: 2, met: true, lastTalkDay: null, lastGiftDay: null, seen: [], heard: [], heardDay: null };
      p.friends.tito = { points: 4, level: 1, met: true, lastTalkDay: null, lastGiftDay: null, seen: [], heard: [], heardDay: null };
      p.wallet.stars = 17;
      p.streak.current = 4;
      p.stats.daysComplete = 5;
      for (const id of ['o_r1_0', 'o_r1_1', 'o_r1_2', 'o_r1_3']) p.inventory[id] = 1;
      p.islands.unlocked.push('coral');
      void ctx;
    });
    h.run((s, ctx) => setProfileStage(s, ctx, b, 'grande'));
    const card = sel.visitCard(h.save, env(h), b)!;
    const data = h.data;
    expect(card).toMatchObject({
      id: b, name: 'Perfil 2', stage: 'grande', avatar: AVATAR, level: 1, stars: 17, streak: 4, roof: AVATAR.accent,
      today: { done: 0, total: 0, complete: false },
      updatedAt: h.save.updatedAt,
    });
    expect(card.outfit).toEqual(prof(h, 1).outfit);
    expect(card.stats).toEqual({
      finds: 2,
      findsTotal: data.itemList.filter(i => i.kind === 'find').length,
      stickers: 0,
      collections: 1,
      collectionsTotal: data.collections.length,
      friendHearts: 3,
      islands: 2,
      outfitPieces: 3 + 4,
      furniturePieces: 0,
      daysComplete: 5,
    });
    // the card's room is made valid for the catalog: 'shell_a' is not furniture, so it is not shown
    expect(card.room).toEqual({ ...prof(h, 1).world.room, placed: [] });
    expect(card.room).not.toBe(prof(h, 1).world.room);
    expect(JSON.parse(JSON.stringify(card))).toEqual(card);
    expect(sel.visitCard(h.save, env(h), 'ghost')).toBeNull();
  });

  it('the first visit of the day to each sibling pays XP and leaves one note', () => {
    const h = createHarness({ profiles: 3 });
    const [a, b, c] = h.save.order;
    expect(h.run((s, ctx) => visitSibling(s, ctx, a, a))).toEqual({ ok: false, error: 'not_allowed' });
    expect(h.run((s, ctx) => visitSibling(s, ctx, a, 'ghost'))).toEqual({ ok: false, error: 'not_found' });
    h.clearEvents();
    expect(h.run((s, ctx) => visitSibling(s, ctx, a, b))).toEqual({ ok: true, value: { first: true } });
    expect(prof(h, 0).xp).toBe(CONFIG.siblings.visitXp);
    expect(h.eventsOf('reward')[0]).toMatchObject({ profile: a, reward: { xp: CONFIG.siblings.visitXp }, reason: 'other', label: 'Visita' });
    const note = prof(h, 1).mailbox.at(-1)!;
    expect(note).toMatchObject({ from: { kind: 'twin', id: a, name: 'Uno' }, title: '¡Tuviste visita!', body: 'Uno visitó tu casita.', claimed: true });
    expect(note.gift).toBeUndefined();
    expect(h.eventsOf('letter')).toHaveLength(1);
    // again the same day: a visit, nothing more
    expect(h.run((s, ctx) => visitSibling(s, ctx, a, b))).toEqual({ ok: true, value: { first: false } });
    expect(prof(h, 0).xp).toBe(CONFIG.siblings.visitXp);
    expect(prof(h, 1).mailbox).toHaveLength(1);
    // another sibling, and the other way round, count on their own
    expect(h.run((s, ctx) => visitSibling(s, ctx, a, c)).ok && prof(h, 0).xp).toBe(2 * CONFIG.siblings.visitXp);
    expect(h.run((s, ctx) => visitSibling(s, ctx, b, a))).toEqual({ ok: true, value: { first: true } });
    // the owner's progress is not touched
    expect(prof(h, 1).xp).toBe(CONFIG.siblings.visitXp);
    h.advanceDays(1);
    expect(h.run((s, ctx) => visitSibling(s, ctx, a, b))).toEqual({ ok: true, value: { first: true } });
    expect(prof(h, 1).mailbox).toHaveLength(2);
  });

  it('deleting a player forgets the visits and Cariñitos that pointed at them', () => {
    const h = createHarness({ profiles: 2 });
    const [a, b] = h.save.order;
    h.run((s, ctx) => visitSibling(s, ctx, a, b));
    h.run((s, ctx) => sendCarinito(s, ctx, a, b));
    expect(Object.keys(prof(h, 0).world.flags).some(k => k.includes(b))).toBe(true);
    h.run((s, ctx) => deleteProfile(s, ctx, b));
    expect(Object.keys(prof(h, 0).world.flags).some(k => k.includes(b))).toBe(false);
  });
});

describe('through the game façade', () => {
  it('play style, Mis metas, visits and the new selectors work end to end and survive a reload', () => {
    const data = fixtureCatalogs();
    const t = makeGame({ start: localMs(2026, 12, 20, 10), data });
    const a = t.game.actions;
    const uno = expectOk(a.createProfile({ name: 'Uno', avatar: AVATAR }));
    const mayor = expectOk(a.createProfile({ name: 'Mayor', avatar: { ...AVATAR, accent: '#336699' }, stage: 'grande' }));
    const s = () => t.game.store.get();
    expect(a.addOwnTask({ title: 'Leer', effort: 1, repeat: 'daily' })).toEqual({ ok: false, error: 'not_allowed' });
    expectOk(a.selectProfile(mayor));
    const g: TaskDef = expectOk(a.addOwnTask({ title: 'Leer un capítulo', effort: 2, repeat: 'daily' }));
    expect(sel.questLog(s(), t.game.env(), mayor)!.life.map(r => r.quest.taskId)).toEqual([g.id]);
    expect(sel.ownTasks(s(), t.game.env(), mayor).active).toBe(1);
    expect(sel.readAloud(s(), mayor)).toBe(false);
    expectOk(a.setReadAloud(true));
    expect(sel.readAloud(s(), mayor)).toBe(true);
    expect(expectOk(a.visitSibling(uno))).toEqual({ first: true });
    expect(a.visitSibling(mayor)).toEqual({ ok: false, error: 'not_allowed' });
    expect(sel.houses(s(), t.game.env(), mayor).map(h => [h.profile?.name ?? null, h.mine, h.roof])).toEqual([
      ['Uno', false, AVATAR.accent], ['Mayor', true, '#336699'], [null, false, null], [null, false, null],
    ]);
    expect(sel.visitCard(s(), t.game.env(), uno)!.name).toBe('Uno');
    expectOk(a.setProfileStage(uno, 'grande'));
    expect(sel.profileList(s()).map(c => c.stage)).toEqual(['grande', 'grande']);
    expectOk(a.removeOwnTask(g.id));
    expect(sel.questLog(s(), t.game.env(), mayor)!.life).toHaveLength(0);
    expectOk(a.setOptions({ selfTasksNeedApproval: false }));
    // reload from storage: everything is there
    t.game.flush();
    const again = makeGame({ start: t.clock.now(), data, storage: t.storage });
    const s2 = again.game.store.get();
    expect(s2.v).toBe(SAVE_VERSION);
    expect(s2.profiles[mayor].stage).toBe('grande');
    expect(s2.family.options.selfTasksNeedApproval).toBe(false);
    expect(sel.readAloud(s2, mayor)).toBe(true);
    expect(again.game.actions.visitSibling(uno)).toEqual({ ok: true, value: { first: false } });
    expect(sel.errorText('limit_reached', 'addOwnTask')).toMatch(/metas/);
  });
});
