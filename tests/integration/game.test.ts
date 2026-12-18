/**
 * End-to-end through `createGame` with the real catalogs, in-memory storage and a manual clock:
 * a scripted first day for twins, save → reload → continue, clock jumps (asleep, backwards,
 * rollover while open) and the persistence contract (debounce, important saves, failures).
 */
// a zone with DST, so day math is exercised for real (see tests/core/time.test.ts)
(globalThis as unknown as { process: { env: Record<string, string> } }).process.env.TZ = 'America/New_York';

import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { CONFIG } from '../../src/core/config';
import { createGame, createManualClock, type Scheduler } from '../../src/core/game';
import * as sel from '../../src/core/selectors';
import type { GameEvent, LifeQuest, ProfileId } from '../../src/core/types';
import { exportCode } from '../../src/core/save/persist';
import { expectOk, islandSpawns, localMs, makeGame, MemoryStorage, moveDays, SHIMU_TREES, type TestGame } from './helpers';

const data = CATALOGS;
const AV = { species: 'gatito', fur: '#F2B880', belly: '#FFF3E2', accent: '#F49AC1', eyes: 'dot' } as const;
const SPAWNS = islandSpawns(data, 'shimu');
const types = (events: GameEvent[]) => events.map(e => e.type);

function twins(t: TestGame): [ProfileId, ProfileId] {
  const a = expectOk(t.game.actions.createProfile({ name: 'Uno', avatar: AV }));
  const b = expectOk(t.game.actions.createProfile({ name: 'Dos', avatar: { ...AV, species: 'panda' } }));
  return [a, b];
}

const lifeOpen = (t: TestGame, pid: ProfileId) =>
  sel.questLog(t.game.store.get(), t.game.env(), pid)!.life.filter(r => !r.carried && r.quest.status === 'open').map(r => r.quest);

// ───────────── (a) first day ─────────────

describe('a scripted first day for two profiles', () => {
  it('goes from an empty device to two kids with a complete day', () => {
    const t = makeGame({ start: localMs(2026, 12, 19, 8, 30), data });
    const { game, events, storage } = t;
    const a = game.actions;
    expect(game.status).toBe('new');
    expect(game.store.get().order).toEqual([]);
    expect(expectOk(a.tick()).rolled).toEqual([]);
    expect(storage.writes).toBe(0); // nothing to save yet

    // parent setup
    expectOk(a.setPin('2580'));
    expect(a.checkPin('2580')).toBe(true);
    expect(a.checkPin('0000')).toBe(false);
    const [uno, dos] = twins(t);
    expect(game.store.get().activeProfile).toBe(uno);
    expectOk(a.completeSetup());
    expect(Object.values(game.store.get().family.coupons)).toHaveLength(data.coupons.length);
    expect(Object.values(game.store.get().family.coupons).every(c => !c.active)).toBe(true);
    expect(expectOk(a.addRoutine('vacaciones'))).toBe(6);
    expect(storage.getItem(CONFIG.persist.mainKey)).not.toBeNull(); // parent actions save at once

    // new profile: 30 pearls, a welcome Cajita, starter outfit worn, 6 Tareas + 2 Aventuras
    const p0 = game.store.get().profiles[uno];
    expect(p0.wallet.pearls).toBe(CONFIG.newProfile.pearls);
    expect(p0.boxes.map(b => b.source)).toEqual(['welcome']);
    expect(Object.values(p0.outfit).sort()).toEqual([...data.starterOutfit].sort());
    const log0 = sel.questLog(game.store.get(), game.env(), uno)!;
    expect(log0.life).toHaveLength(6);
    expect(log0.life.map(r => r.timeOfDay)).toEqual(['manana', 'manana', 'tarde', 'tarde', 'tarde', 'noche']);
    expect(log0.island).toHaveLength(CONFIG.islandQuest.perDay);

    // ── Uno plays ──
    events.length = 0;
    expect(sel.nextStep(game.store.get(), game.env(), uno)).toEqual({ kind: 'daily_gift' });
    expect(expectOk(a.claimDailyGift())).toEqual({ pearls: 8 });
    expect(a.claimDailyGift()).toEqual({ ok: false, error: 'already_done' });
    const next = sel.nextStep(game.store.get(), game.env(), uno);
    expect(next.kind === 'quest' && next.quest.kind === 'life').toBe(true);

    const quests = lifeOpen(t, uno);
    let ready = false;
    for (const q of quests) ready = expectOk(a.completeQuest(q.id)).dayCompleteReady;
    expect(ready).toBe(true);
    expect(types(events).filter(x => x === 'quest_done')).toHaveLength(6);
    expect(events.filter(e => e.type === 'streak')).toEqual([{ type: 'streak', profile: uno, days: 1, milestone: false }]);
    expect(sel.nextStep(game.store.get(), game.env(), uno)).toEqual({ kind: 'day_complete' });
    expect(expectOk(a.claimDayComplete())).toEqual({ boxes: ['small'], pearls: 10, stars: 1, xp: 20 });
    expect(a.claimDayComplete()).toEqual({ ok: false, error: 'already_done' });
    const p1 = game.store.get().profiles[uno];
    expect(p1.wallet.stars).toBe(8 + 1);
    expect(p1.history[game.env().day]).toMatchObject({ lifeDone: 6, lifeTotal: 6, stars: 9, complete: true });

    // boxes, finds, friends
    // welcome Cajita + Día completo Cajita + level 2 Cajita
    expect(game.store.get().profiles[uno].level).toBe(2);
    expect(sel.badges(game.store.get(), game.env(), uno)!.boxes).toBe(3);
    while (game.store.get().profiles[uno].boxes.length) expectOk(a.openBox(game.store.get().profiles[uno].boxes[0].id));
    expect(types(events).filter(x => x === 'box_opened')).toHaveLength(3);
    // box pieces are outfit pieces or furniture: new ones show in Ropa or in Decorar
    const fresh = sel.badges(game.store.get(), game.env(), uno)!;
    expect(fresh.wardrobe + fresh.room).toBeGreaterThanOrEqual(2);
    const firstTalk = expectOk(a.talk('tula'));
    expect(firstTalk.kind).toBe('first');
    expect(firstTalk.paid).toBe(true);
    expect(expectOk(a.talk('tula')).paid).toBe(false);
    const found = SPAWNS.map(s => a.collectFind(s)).filter(r => r.ok);
    expect(found.length).toBeGreaterThan(5);
    expect(sel.hiddenSpawns(game.store.get(), game.env(), uno, SPAWNS)).toHaveLength(SPAWNS.length);
    for (const tree of SHIMU_TREES) expectOk(a.shakeTree(tree.spot, tree.fruit));
    expect(a.shakeTree(SHIMU_TREES[0].spot, SHIMU_TREES[0].fruit)).toEqual({ ok: false, error: 'already_done' });
    const pearlsBefore = game.store.get().profiles[uno].wallet.pearls;
    const sold = expectOk(a.sellMany(sel.sellable(game.store.get(), game.env(), uno).map(e => ({ item: e.item, qty: e.qty }))));
    expect(game.store.get().profiles[uno].wallet.pearls).toBe(pearlsBefore + sold.pearls);
    expect(sel.inventory(game.store.get(), game.env(), uno).finds).toEqual([]);

    // ── the parent asks for approval on a new task for Dos ──
    expectOk(a.setOptions({ approvalDefault: true }));
    const mate = expectOk(a.addTask({ title: 'Repasar las tablas', icon: 'book', category: 'estudio', effort: 2, schedule: { kind: 'daily' }, assignees: [dos] }));
    expect(mate.needsApproval).toBe(true);
    expect(game.store.get().profiles[uno].day.quests.some(q => q.kind === 'life' && q.taskId === mate.id)).toBe(false);

    // ── Dos plays ──
    expectOk(a.selectProfile(dos));
    expectOk(a.claimDailyGift());
    const dosQuests = lifeOpen(t, dos);
    expect(dosQuests).toHaveLength(7);
    events.length = 0;
    const mateQuest = dosQuests.find(q => (q as LifeQuest).taskId === mate.id)!;
    expect(expectOk(a.completeQuest(mateQuest.id)).status).toBe('pending');
    expect(types(events)).toContain('quest_pending');
    expect(expectOk(a.passQuest(dosQuests[0].id))).toBeUndefined();
    expect(a.passQuest(dosQuests[1].id)).toEqual({ ok: false, error: 'no_passes' });
    for (const q of lifeOpen(t, dos)) expectOk(a.completeQuest(q.id));
    expect(sel.dayProgress(game.store.get(), game.env(), dos)!.ready).toBe(true); // pending + passed count as settled
    expectOk(a.claimDayComplete());
    const starsBefore = game.store.get().profiles[dos].wallet.stars;
    expect(sel.approvals(game.store.get())).toHaveLength(1);
    expect(sel.parentOverview(game.store.get(), game.env()).map(c => c.pendingApprovals)).toEqual([0, 1]);
    expect(expectOk(a.approveQuest(dos, mateQuest.id, true))).toBe('done');
    expect(game.store.get().profiles[dos].wallet.stars).toBe(starsBefore + 2);
    expect(sel.approvals(game.store.get())).toHaveLength(0);

    // Cariñito: Dos → Uno (letter with pearls), once a day
    expectOk(a.sendCarinito(undefined, 2));
    expect(a.sendCarinito()).toEqual({ ok: false, error: 'limit_reached' });
    expectOk(a.selectProfile(uno));
    const mail = sel.mailbox(game.store.get(), uno);
    const letter = mail.letters.find(l => l.from.kind === 'twin')!;
    expect(letter.gift).toEqual({ pearls: CONFIG.carinito.receiverPearls, xp: CONFIG.carinito.receiverXp });
    expect(sel.badges(game.store.get(), game.env(), uno)!.mail).toBeGreaterThanOrEqual(1);
    expect(expectOk(a.claimLetter(letter.id))).toEqual(letter.gift);

    // Premios: the parent turns one on and sets a price; Uno buys it; the parent delivers it
    const movie = Object.values(game.store.get().family.coupons).find(c => c.title === 'Elegir la película')!;
    expectOk(a.updateCoupon(movie.id, { active: true, price: 50 }));
    const offer = sel.premios(game.store.get(), game.env(), uno).offers[0];
    expect(offer).toMatchObject({ id: movie.id, canBuy: true, boughtThisWeek: 0 });
    const bought = expectOk(a.buyCoupon(movie.id));
    expect(sel.premiosToDeliver(game.store.get())).toEqual([{ profileId: uno, profileName: 'Uno', coupon: bought }]);
    expectOk(a.deliverCoupon(uno, bought.id));
    expect(sel.premiosToDeliver(game.store.get())).toEqual([]);

    // the save on disk is the state in memory
    game.flush();
    const reloaded = makeGame({ start: t.clock.now(), data, storage: storage.copy() });
    expect(reloaded.game.status).toBe('loaded');
    expect(reloaded.game.store.get()).toEqual(game.store.get());
  });
});

// ───────────── (c) save → reload → continue ─────────────

/** A deterministic day of play for every profile (uses rng-driven actions: boxes, trees, finds). */
function scriptedDay(t: TestGame): void {
  const a = t.game.actions;
  expectOk(a.tick());
  for (const pid of t.game.store.get().order) {
    expectOk(a.selectProfile(pid));
    a.claimDailyGift();
    for (const q of lifeOpen(t, pid)) expectOk(a.completeQuest(q.id));
    a.claimDayComplete();
    for (const s of SPAWNS) a.collectFind(s);
    for (const tree of SHIMU_TREES) a.shakeTree(tree.spot, tree.fruit);
    a.talk('coco');
    a.talk('tito');
    a.sendCarinito();
    a.hitPinata();
    const p = () => t.game.store.get().profiles[pid];
    for (const l of p().mailbox.filter(x => !x.claimed)) a.claimLetter(l.id);
    for (const id of sel.lighthouse(t.game.store.get(), t.game.env(), pid).claimable) a.claimTeamMilestone(id);
    while (p().boxes.length) expectOk(a.openBox(p().boxes[0].id));
    const buy = sel.boutique(t.game.store.get(), t.game.env(), pid).find(e => e.canBuy);
    if (buy) expectOk(a.buy(buy.item));
    t.clock.advance(60_000);
  }
}

function setupTwins(t: TestGame): void {
  twins(t);
  expectOk(t.game.actions.completeSetup());
  expectOk(t.game.actions.addRoutine('vacaciones'));
}

describe('save → reload → continue', () => {
  it('a game reloaded from storage continues exactly like the one that kept running', () => {
    const A = makeGame({ start: localMs(2026, 12, 19, 9), data });
    setupTwins(A);
    for (let d = 0; d < 3; d++) { scriptedDay(A); moveDays(A.clock, 1, 9); }
    A.game.flush();
    const disk = A.storage.copy();

    // B boots from what A saved, at the same moment
    const B = makeGame({ start: A.clock.now(), data, storage: disk });
    expect(B.game.status).toBe('loaded');
    A.events.length = 0;
    expectOk(A.game.actions.tick()); // B ticked at boot (it is a new day); the running game ticks too
    expect(B.game.store.get()).toEqual(A.game.store.get());
    // B's listener, attached after createGame returned, still got the boot rollover's events
    expect(B.events).toEqual(A.events);
    expect(types(B.events).filter(t => t === 'new_day')).toHaveLength(2);
    A.events.length = 0;
    B.events.length = 0;
    for (let d = 0; d < 3; d++) {
      scriptedDay(A); moveDays(A.clock, 1, 9);
      scriptedDay(B); moveDays(B.clock, 1, 9);
    }
    expect(B.game.store.get()).toEqual(A.game.store.get());
    expect(B.events).toEqual(A.events);
    // and boxes really were opened after the reload (the rng path was exercised)
    expect(A.events.filter(e => e.type === 'box_opened').length).toBeGreaterThan(4);
  });

  it('a backup code restores the same game on another device', () => {
    const A = makeGame({ start: localMs(2026, 12, 19, 9), data });
    setupTwins(A);
    scriptedDay(A);
    const code = A.game.actions.exportCode();
    expect(code.startsWith(`${CONFIG.persist.codePrefix}.`)).toBe(true);
    const B = makeGame({ start: A.clock.now(), data });
    expect(B.game.actions.importCode(code.slice(0, -3) + 'zzz')).toEqual({ ok: false, error: 'invalid' });
    expectOk(B.game.actions.importCode(code));
    expect(B.game.store.get()).toEqual(A.game.store.get());
    expect(B.storage.getItem(CONFIG.persist.mainKey)).not.toBeNull();
    expectOk(B.game.actions.resetGame());
    expect(B.game.store.get().order).toEqual([]);
    expect(JSON.parse(B.storage.getItem(CONFIG.persist.mainKey)!).order).toEqual([]);
  });
});

// ───────────── (d) clock jumps ─────────────

function oneKid(start: number, tasks = 2): TestGame & { pid: ProfileId } {
  const t = makeGame({ start, data });
  const pid = expectOk(t.game.actions.createProfile({ name: 'Uno', avatar: AV }));
  for (let i = 0; i < tasks; i++) {
    expectOk(t.game.actions.addTask({ title: `Tarea ${i + 1}`, icon: 'star', category: 'hogar', effort: 1, schedule: { kind: 'daily' }, timeOfDay: 'manana' }));
  }
  return Object.assign(t, { pid });
}

describe('clock jumps', () => {
  it('device asleep 3 days: missed days settle the streak, old approvals auto-pay into their own day, nothing pays twice', () => {
    const t = oneKid(localMs(2026, 12, 20, 18));
    const a = t.game.actions;
    expectOk(a.updateTask(Object.keys(t.game.store.get().family.tasks)[0], { needsApproval: true }));
    const day0 = t.game.env().day;
    const [q1, q2] = lifeOpen(t, t.pid);
    expect(expectOk(a.completeQuest(q1.id)).status).toBe('pending');
    expectOk(a.completeQuest(q2.id));
    expectOk(a.claimDayComplete());
    expectOk(a.claimDailyGift());
    const before = t.game.store.get().profiles[t.pid];
    expect(before.streak).toMatchObject({ current: 1, freezes: 1 });

    moveDays(t.clock, 3, 7);
    t.events.length = 0;
    expect(expectOk(a.tick()).rolled).toEqual([t.pid]);
    const p = t.game.store.get().profiles[t.pid];
    // two missed days, one Comodín: the gap is not covered, so none is spent and the streak rests
    // (a streak of 1 gets no toast)
    expect(p.streak).toMatchObject({ current: 0, freezes: 1, best: 1 });
    expect(t.events.filter(e => e.type === 'toast')).toEqual([]);
    // the pending quest auto-approved after 3 days, paid into its own day
    expect(p.wallet.stars).toBe(before.wallet.stars + 1);
    expect(p.history[day0]).toMatchObject({ lifeDone: 2, stars: before.history[day0].stars + 1 });
    expect(p.day.quests.filter(q => q.status === 'pending')).toEqual([]);
    expect(Object.keys(p.history).sort()).toEqual([day0, t.game.env().day]);
    // a fresh day: gift once, tasks again
    expectOk(a.claimDailyGift());
    expect(a.claimDailyGift()).toEqual({ ok: false, error: 'already_done' });
    expect(lifeOpen(t, t.pid)).toHaveLength(2);
    expect(expectOk(a.tick()).rolled).toEqual([]); // idempotent
  });

  it('asleep 2 days with a Comodín: the streak survives and the kid is told', () => {
    const t = oneKid(localMs(2026, 12, 20, 18));
    for (const q of lifeOpen(t, t.pid)) expectOk(t.game.actions.completeQuest(q.id));
    moveDays(t.clock, 2, 9);
    t.events.length = 0;
    expectOk(t.game.actions.tick());
    expect(t.game.store.get().profiles[t.pid].streak).toMatchObject({ current: 1, freezes: 0 });
    expect(t.events.filter(e => e.type === 'toast').map(e => e.type === 'toast' && e.text)).toEqual(['¡Un Comodín cuidó tu racha!']);
    for (const q of lifeOpen(t, t.pid)) expectOk(t.game.actions.completeQuest(q.id));
    expect(t.game.store.get().profiles[t.pid].streak.current).toBe(2);
  });

  it('clock moved backwards: the game stays on the latest day and nothing pays twice', () => {
    const t = oneKid(localMs(2026, 12, 24, 17)); // fiesta season
    const a = t.game.actions;
    const today = t.game.env().day;
    expectOk(a.claimDailyGift());
    for (const q of lifeOpen(t, t.pid)) expectOk(a.completeQuest(q.id));
    expectOk(a.claimDayComplete());
    expectOk(a.shakeTree('tree_0', 'f_apple'));
    const spawn = SPAWNS.find(s => a.collectFind(s).ok)!;
    expectOk(a.hitPinata());
    expect(expectOk(a.talk('mimi')).paid).toBe(true);
    const snap = t.game.store.get().profiles[t.pid];
    const replay = () => {
      expect(a.claimDailyGift()).toEqual({ ok: false, error: 'already_done' });
      expect(a.claimDayComplete()).toEqual({ ok: false, error: 'already_done' });
      expect(a.shakeTree('tree_0', 'f_apple')).toEqual({ ok: false, error: 'already_done' });
      expect(a.collectFind(spawn)).toEqual({ ok: false, error: 'already_done' });
      expect(a.hitPinata()).toEqual({ ok: false, error: 'already_done' });
      expect(expectOk(a.talk('mimi')).paid).toBe(false);
      expect(expectOk(a.tick()).rolled).toEqual([]);
    };

    t.events.length = 0;
    moveDays(t.clock, -1, 20); // yesterday evening
    expect(t.game.env().day).toBe(today);
    replay();
    t.clock.set(localMs(2026, 12, 1, 10)); // weeks back
    replay();
    moveDays(t.clock, 23, 21); // the real day again, later
    replay();
    const after = t.game.store.get().profiles[t.pid];
    expect(after.wallet).toEqual(snap.wallet);
    expect(after.xp).toBe(snap.xp);
    expect(after.inventory).toEqual(snap.inventory);
    expect(after.day.day).toBe(today);
    expect(t.events.filter(e => e.type === 'new_day' || e.type === 'reward')).toEqual([]);

    // the next real day works normally
    moveDays(t.clock, 1, 9);
    expect(expectOk(a.tick()).rolled).toEqual([t.pid]);
    expectOk(a.claimDailyGift());
    expectOk(a.shakeTree('tree_0', 'f_apple'));
    expectOk(a.hitPinata());
  });

  it('rollover while the app is open happens at dayStartHour, with or without tick()', () => {
    const t = oneKid(localMs(2026, 12, 20, 23, 50));
    const a = t.game.actions;
    const d0 = t.game.env().day;
    expectOk(a.claimDailyGift());
    t.clock.set(localMs(2026, 12, 21, 3, 59)); // before the 4:00 day start: still the same game day
    expect(t.game.env().day).toBe(d0);
    expect(a.claimDailyGift()).toEqual({ ok: false, error: 'already_done' });
    t.clock.set(localMs(2026, 12, 21, 4, 1));
    expect(t.game.env().day).not.toBe(d0);
    t.events.length = 0;
    // no tick: the action itself rolls the day first
    expectOk(a.claimDailyGift());
    expect(types(t.events)[0]).toBe('new_day');
    expect(t.game.store.get().profiles[t.pid].day.day).toBe(t.game.env().day);
    // an Aventura event right after the rollover counts for the new day's quests
    const visit = sel.questLog(t.game.store.get(), t.game.env(), t.pid)!.island.find(q => q.goal.type === 'visit');
    if (visit && visit.goal.type === 'visit') expect(expectOk(a.visitSpot(visit.goal.spot))).toEqual([visit.id]);
  });

  it('changing dayStartHour never sends the game back a day', () => {
    const t = oneKid(localMs(2026, 12, 21, 2)); // 2:00 with the default 4:00 start → still Dec 20
    expect(t.game.env().day).toBe('2026-12-20');
    expectOk(t.game.actions.setOptions({ dayStartHour: 0 }));
    expect(t.game.env().day).toBe('2026-12-21');
    expectOk(t.game.actions.tick());
    expectOk(t.game.actions.setOptions({ dayStartHour: 4 }));
    expect(t.game.env().day).toBe('2026-12-21'); // clamped: the profile already reached Dec 21
  });
});

// ───────────── persistence contract ─────────────

function fakeScheduler() {
  const timers = new Map<number, () => void>();
  let n = 0;
  const s: Scheduler & { run(): void; pending(): number } = {
    set: (fn, ms) => { expect(ms).toBe(CONFIG.persist.saveDebounceMs); timers.set(++n, fn); return n; },
    clear: h => { timers.delete(h as number); },
    run: () => { const fns = [...timers.values()]; timers.clear(); for (const fn of fns) fn(); },
    pending: () => timers.size,
  };
  return s;
}

describe('persistence', () => {
  it('debounces small changes, saves important ones at once, and flush() writes the rest', () => {
    const storage = new MemoryStorage();
    const clock = createManualClock(localMs(2026, 12, 20, 10));
    const scheduler = fakeScheduler();
    const game = createGame({ storage, data, clock, scheduler, strict: true });
    const pid = expectOk(game.actions.createProfile({ name: 'Uno', avatar: AV }));
    const w0 = storage.writes;
    expect(w0).toBeGreaterThan(0); // profile creation is important
    expectOk(game.actions.savePosition({ x: 3, z: 4 }));
    expect(storage.writes).toBe(w0);
    expect(scheduler.pending()).toBe(1);
    expectOk(game.actions.savePosition({ x: 5, z: 4 }));
    expect(scheduler.pending()).toBe(1); // one timer for a burst of changes
    scheduler.run();
    expect(storage.writes).toBe(w0 + 1);
    expect(JSON.parse(storage.getItem(CONFIG.persist.mainKey)!).profiles[pid].world.pos).toEqual({ x: 5, z: 4 });
    expectOk(game.actions.claimDailyGift()); // important
    expect(storage.writes).toBe(w0 + 2);
    expectOk(game.actions.playTick(60));
    game.flush();
    expect(storage.writes).toBe(w0 + 3);
    game.flush(); // nothing changed: no write
    expect(storage.writes).toBe(w0 + 3);
    expect(game.actions.markSeen('all').ok).toBe(true);
    game.dispose();
    expect(storage.writes).toBe(w0 + 4);
  });

  it('a failing storage keeps the game running and reports once', () => {
    const t = makeGame({ start: localMs(2026, 12, 20, 10), data });
    expectOk(t.game.actions.createProfile({ name: 'Uno', avatar: AV }));
    t.storage.failing = true;
    t.events.length = 0;
    expectOk(t.game.actions.claimDailyGift());
    expectOk(t.game.actions.talk('coco'));
    expect(t.events.filter(e => e.type === 'save_error')).toHaveLength(1);
    t.storage.failing = false;
    t.game.flush();
    expect(JSON.parse(t.storage.getItem(CONFIG.persist.mainKey)!).profiles).toEqual(t.game.store.get().profiles);
  });

  it('loads from the backup when the main save is corrupt, and plays in memory without storage', () => {
    const t = makeGame({ start: localMs(2026, 12, 20, 10), data });
    expectOk(t.game.actions.createProfile({ name: 'Uno', avatar: AV }));
    t.clock.advance(CONFIG.persist.backupEveryMs + 1);
    expectOk(t.game.actions.claimDailyGift()); // rotates the previous main into the backup
    const disk = t.storage.copy();
    disk.map.set(CONFIG.persist.mainKey, '{"v":1,"profiles":');
    const r = makeGame({ start: t.clock.now(), data, storage: disk });
    expect(r.game.status).toBe('recovered');
    expect(r.game.store.get().order).toHaveLength(1);
    expect(disk.getItem(CONFIG.persist.corruptKey)).toBe('{"v":1,"profiles":');

    const mem = createGame({ storage: null, data, clock: createManualClock(localMs(2026, 12, 20, 10)), scheduler: null });
    expect(mem.status).toBe('memory');
    expectOk(mem.actions.createProfile({ name: 'Uno', avatar: AV }));
    expectOk(mem.actions.claimDailyGift());
    mem.flush();
  });

  it('actions refuse bad input with a Result instead of throwing (non-strict game)', () => {
    const game = createGame({ storage: null, data, clock: createManualClock(localMs(2026, 12, 20, 10)), scheduler: null });
    expect(game.actions.completeQuest('x')).toEqual({ ok: false, error: 'not_found' }); // no active profile
    expectOk(game.actions.createProfile({ name: 'Uno', avatar: AV }));
    expect(game.actions.collectFind(null as never)).toEqual({ ok: false, error: 'invalid' });
    expect(game.actions.sellMany('x' as never)).toEqual({ ok: false, error: 'invalid' });
    expect(game.actions.travel('cumbre')).toEqual({ ok: false, error: 'locked' });
    expect(game.actions.equip('nope')).toEqual({ ok: false, error: 'invalid' });
    expect(game.actions.importCode('hola')).toEqual({ ok: false, error: 'invalid' });
    expect(game.actions.markTipSeen('')).toEqual({ ok: false, error: 'invalid' });
    expect(game.actions.createProfile({ name: '   ', avatar: AV })).toEqual({ ok: false, error: 'invalid' });
  });

  it('every action leaves plain JSON behind and bumps updatedAt monotonically', () => {
    const t = makeGame({ start: localMs(2026, 12, 20, 10), data });
    setupTwins(t);
    const stamps: number[] = [];
    t.game.store.subscribe(s => { stamps.push(s.updatedAt); });
    scriptedDay(t);
    t.clock.advance(-3_600_000); // clock back an hour
    scriptedDay(t);
    expect(stamps.length).toBeGreaterThan(20);
    expect(stamps.every((v, i) => i === 0 || v > stamps[i - 1])).toBe(true);
    expect(JSON.parse(JSON.stringify(t.game.store.get()))).toEqual(t.game.store.get());
    expect(exportCode(t.game.store.get())).toBe(t.game.actions.exportCode());
  });
});
