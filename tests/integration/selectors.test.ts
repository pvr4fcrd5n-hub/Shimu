/**
 * Selectors through a real `createGame` with the small fixture catalogs: what the HUD suggests,
 * how Mi día is grouped, badges, friends, islands, the parent overview, memoization — plus a guard
 * that core stays pure (no clock/random/DOM/catalog imports outside the façade's system clock).
 */
import { describe, expect, it } from 'vitest';
import { fixtureCatalogs } from '../core/fixtures';
import * as sel from '../../src/core/selectors';
import { CONFIG } from '../../src/core/config';
import type { IslandQuest, ProfileId } from '../../src/core/types';
import { expectOk, localMs, makeGame, moveDays, type TestGame } from './helpers';

const data = fixtureCatalogs();
const AV = { species: 'gatito', fur: '#F2B880', belly: '#FFF3E2', accent: '#F49AC1', eyes: 'dot' } as const;
const SHELLS = [0, 1, 2, 3].map(i => ({ id: `shell_${i}`, items: ['shell_a', 'shell_b'] }));

function setup(start = localMs(2026, 12, 20, 10)): TestGame & { pid: ProfileId } {
  const t = makeGame({ start, data });
  const pid = expectOk(t.game.actions.createProfile({ name: 'Uno', avatar: AV }));
  const add = (title: string, timeOfDay?: 'manana' | 'tarde' | 'noche') =>
    expectOk(t.game.actions.addTask({ title, icon: 'star', category: 'hogar', effort: 1, schedule: { kind: 'daily' }, ...(timeOfDay ? { timeOfDay } : {}) }));
  add('Leer un rato');          // any time
  add('Cenar', 'noche');
  add('Tender la cama', 'manana');
  return Object.assign(t, { pid });
}

const S = (t: TestGame) => [t.game.store.get(), t.game.env()] as const;

function finishAventura(t: TestGame, q: IslandQuest): void {
  const a = t.game.actions;
  const g = q.goal;
  switch (g.type) {
    case 'visit': expectOk(a.visitSpot(g.spot)); break;
    case 'emote': expectOk(a.emoteNear(g.npc)); break;
    case 'talk': for (const n of g.npcs) expectOk(a.talk(n)); break;
    case 'wear': {
      expectOk(a.devGrant({ items: [{ item: 'o_r1_0', qty: 1 }, { item: 'o_r1_1', qty: 1 }] }));
      expectOk(a.equip(data.items.o_r1_0.outfit!.slot === (g.slot ?? 'head') || !g.slot ? 'o_r1_0' : 'o_r1_1'));
      break;
    }
    case 'deliver': expectOk(a.buy(g.item)); expectOk(a.giveGift(g.npc, g.item)); break;
    case 'collect': for (const s of SHELLS) a.collectFind(s); break;
    case 'water': expectOk(a.buy('seed_daisy')); expectOk(a.plantSeed('p0', 'seed_daisy')); expectOk(a.waterPlot('p0')); break;
    case 'shake': for (let i = 0; i < g.count; i++) expectOk(a.shakeTree(`tree_${i}`, 'apple')); break;
  }
}

describe('Mi día selectors', () => {
  it('groups Tareas de hoy by time of day and puts carried-over approvals last', () => {
    const t = setup();
    const [s, env] = S(t);
    const log = sel.questLog(s, env, t.pid)!;
    expect(log.life.map(r => [r.quest.title, r.timeOfDay, r.carried])).toEqual([
      ['Tender la cama', 'manana', false], ['Cenar', 'noche', false], ['Leer un rato', null, false],
    ]);
    expect(log.stale).toBe(false);
    expect(log.passesLeft).toBe(1);
    expect(log.allDone).toBe(false);

    // a pending approval from yesterday shows after today's tasks
    expectOk(t.game.actions.setOptions({ approvalDefault: true }));
    t.clock.advance(1000); // created later than the others (same-ms ties break by id)
    expectOk(t.game.actions.addTask({ title: 'Tarea de mate', icon: 'book', category: 'estudio', effort: 2, schedule: { kind: 'daily' } }));
    const mate = sel.questLog(...S(t), t.pid)!.life.find(r => r.quest.title === 'Tarea de mate')!;
    expectOk(t.game.actions.completeQuest(mate.quest.id));
    moveDays(t.clock, 1, 9);
    expectOk(t.game.actions.tick());
    const next = sel.questLog(...S(t), t.pid)!;
    expect(next.life.map(r => [r.quest.title, r.carried, r.quest.status])).toEqual([
      ['Tender la cama', false, 'open'], ['Cenar', false, 'open'], ['Leer un rato', false, 'open'],
      ['Tarea de mate', false, 'open'], ['Tarea de mate', true, 'pending'],
    ]);
  });

  it('the HUD suggests: Regalo del día → Tareas → Día completo → Aventuras → boxes → claims → done', () => {
    const t = setup();
    const a = t.game.actions;
    const next = () => sel.nextStep(...S(t), t.pid);
    expect(next()).toEqual({ kind: 'daily_gift' });
    expect(sel.badges(...S(t), t.pid)).toMatchObject({ dailyGift: true, quests: 3, adventures: 2, boxes: 1, dayComplete: false });
    expectOk(a.claimDailyGift());
    for (const title of ['Tender la cama', 'Cenar', 'Leer un rato']) {
      const n = next();
      expect(n.kind === 'quest' && n.quest.title).toBe(title);
      expectOk(a.completeQuest(n.kind === 'quest' ? n.quest.id : ''));
    }
    expect(next()).toEqual({ kind: 'day_complete' });
    expect(sel.dayProgress(...S(t), t.pid)).toMatchObject({ settled: 3, total: 3, pct: 1, ready: true, claimed: false });
    expectOk(a.claimDayComplete());
    for (let i = 0; i < 2; i++) {
      const n = next();
      expect(n.kind === 'quest' && n.quest.kind).toBe('island');
      if (n.kind === 'quest') finishAventura(t, n.quest as IslandQuest);
    }
    expect(sel.questLog(...S(t), t.pid)!.allDone).toBe(true);
    const boxes = next();
    expect(boxes.kind).toBe('boxes');
    const p = () => t.game.store.get().profiles[t.pid];
    while (p().boxes.length) expectOk(a.openBox(p().boxes[0].id));
    for (let guard = 0; guard < 20; guard++) {
      const n = next();
      if (n.kind !== 'claim') break;
      if (n.what === 'letter') expectOk(a.claimLetter(n.id));
      if (n.what === 'collection') expectOk(a.claimCollection(n.id));
      if (n.what === 'lighthouse') expectOk(a.claimTeamMilestone(n.id));
      while (p().boxes.length) expectOk(a.openBox(p().boxes[0].id));
    }
    expect(next()).toEqual({ kind: 'done' });
    expect(sel.badges(...S(t), t.pid)).toMatchObject({ quests: 0, adventures: 0, boxes: 0, dailyGift: false, dayComplete: false, lighthouse: 0 });
  });

  it('daily gift info walks the 7-step cycle', () => {
    const t = setup();
    for (let d = 0; d < 8; d++) {
      const g = sel.dailyGift(...S(t), t.pid)!;
      expect(g.step).toBe(d % 7);
      expect(g.claimed).toBe(false);
      expect(expectOk(t.game.actions.claimDailyGift())).toEqual(g.preview);
      expect(sel.dailyGift(...S(t), t.pid)!.claimed).toBe(true);
      moveDays(t.clock, 1);
      expectOk(t.game.actions.tick());
    }
  });
});

describe('world, friends and progress selectors', () => {
  it('friends: hearts, today flags and discovered loves', () => {
    const t = setup();
    const before = sel.friendInfo(...S(t), t.pid, 'tula')!;
    expect(before).toMatchObject({ met: false, hearts: 0, talkedToday: false, canGift: true, knownLoves: [], reachable: true });
    expectOk(t.game.actions.talk('tula'));
    expectOk(t.game.actions.buy('cupcake'));
    expect(expectOk(t.game.actions.giveGift('tula', 'cupcake')).loved).toBe(true);
    const after = sel.friendInfo(...S(t), t.pid, 'tula')!;
    expect(after).toMatchObject({ met: true, hearts: 1, talkedToday: true, canGift: false, knownLoves: ['cupcake'] });
    expect(after.progress).toMatchObject({ points: 10, level: 1 }); // first talk +4 (below 3 hearts), loved gift +6
    expect(sel.friendList(...S(t), t.pid).map(f => f.npc)).toEqual(['tula', 'tito', 'robin']);
    expect(sel.friendInfo(...S(t), t.pid, 'nobody')).toBeNull();
  });

  it('islands: stars missing, current island, soon and out of reach', () => {
    const t = setup();
    const view = () => Object.fromEntries(sel.islandList(...S(t), t.pid).map(i => [i.id, [i.state, i.starsMissing, i.current]]));
    expect(view()).toEqual({
      shimu: ['open', 0, true], coral: ['locked', 12, false], bosque: ['locked', 40, false],
      cumbre: ['soon', 0, false], numeros: ['soon', 0, false],
    });
    expectOk(t.game.actions.devGrant({ stars: 15 }));
    expectOk(t.game.actions.travel('coral'));
    expect(view()).toMatchObject({ shimu: ['open', 0, false], coral: ['open', 0, true], bosque: ['locked', 25, false] });
  });

  it('streak, level, fiesta and finds', () => {
    const t = setup(localMs(2026, 12, 18, 10));
    expect(sel.streakInfo(...S(t), t.pid)).toMatchObject({ current: 0, freezes: 1, countedToday: false, next: { days: 3, boxes: ['small'] } });
    expectOk(t.game.actions.completeQuest(sel.questLog(...S(t), t.pid)!.life[0].quest.id));
    expect(sel.streakInfo(...S(t), t.pid)).toMatchObject({ current: 1, countedToday: true });
    const lvl = sel.levelInfo(t.game.store.get().profiles[t.pid]);
    expect(lvl).toMatchObject({ level: 1, xp: 10, into: 10, needed: 50, max: false });

    expect(sel.fiesta(...S(t), t.pid)).toMatchObject({ active: true, canHitPinata: true, hits: 0, nextPieceAt: 1, rosca: false });
    expectOk(t.game.actions.hitPinata());
    expect(sel.fiesta(...S(t), t.pid)).toMatchObject({ canHitPinata: false, hits: 1, nextPieceAt: 4 });
    expect(sel.worldState(...S(t))).toMatchObject({ season: 'fiesta' });

    const spawns = [{ id: 'a', items: ['shell_a'] }, { id: 'never', items: ['shell_a'], chance: 0 }];
    expect(sel.hiddenSpawns(...S(t), t.pid, spawns)).toEqual(['never']);
    expectOk(t.game.actions.collectFind(spawns[0]));
    expect(sel.hiddenSpawns(...S(t), t.pid, spawns)).toEqual(['a', 'never']);
    const album = sel.album(...S(t), t.pid);
    expect(album.sections.map(s => s.tag)).toEqual(['concha', 'bicho', 'fruta', 'flor', 'tesoro']);
    expect(album.total).toBe(data.itemList.filter(i => i.kind === 'find').length);
    expect(album.found).toBe(1);
    expect(sel.inventory(...S(t), t.pid).finds).toEqual([{ item: 'shell_a', name: 'shell_a', kind: 'find', rarity: 1, qty: 1, fresh: true, sell: 3 }]);
    expectOk(t.game.actions.shakeTree('t1', 'apple'));
    expect(sel.treesShaken(...S(t), t.pid)).toEqual(['t1']);
  });

  it('boutique and Tiendita rows say what the kid can buy', () => {
    const t = setup();
    const rows = sel.boutique(...S(t), t.pid);
    expect(rows).toHaveLength(10);
    expect(rows.every(r => r.affordable === r.price <= 30 && r.canBuy === r.affordable)).toBe(true);
    const cheap = sel.tiendita(...S(t), t.pid).find(r => r.item === 'seed_daisy')!;
    expect(cheap).toMatchObject({ price: 10, owned: 0, canBuy: true, kind: 'seed' });
  });

  it('parent overview: 7 days oldest first, stars of the week, what waits for the parents', () => {
    const t = setup();
    for (let d = 0; d < 3; d++) {
      for (const r of sel.questLog(...S(t), t.pid)!.life) if (r.quest.status === 'open') expectOk(t.game.actions.completeQuest(r.quest.id));
      expectOk(t.game.actions.claimDayComplete());
      moveDays(t.clock, 1);
      expectOk(t.game.actions.tick());
    }
    const [card] = sel.parentOverview(...S(t));
    expect(card.last7.map(x => x.day)).toEqual(['2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23']);
    expect(card.last7.map(x => x.summary?.stars ?? null)).toEqual([null, null, null, 4, 4, 4, 0]);
    expect(card).toMatchObject({ stars7: 12, streak: 3, pendingApprovals: 0, bonusStarsLeft: 10, today: { total: 3, open: 3 } });
    expect(sel.taskList(...S(t)).map(r => [r.task.title, r.who, r.today])).toEqual([
      ['Tender la cama', ['Todos'], true], ['Cenar', ['Todos'], true], ['Leer un rato', ['Todos'], true],
    ]);
  });
});

describe('environment and memoization', () => {
  it('gameDay never goes back before a day a profile reached', () => {
    const t = setup(localMs(2026, 12, 20, 10));
    const s = t.game.store.get();
    expect(sel.gameDay(s, localMs(2026, 12, 20, 10))).toBe('2026-12-20');
    expect(sel.gameDay(s, localMs(2026, 12, 19, 10))).toBe('2026-12-20');
    expect(sel.gameDay(s, localMs(2026, 12, 21, 3))).toBe('2026-12-20'); // before the 4:00 day start
    expect(sel.gameDay(s, localMs(2026, 12, 21, 5))).toBe('2026-12-21');
  });

  it('game.env() keeps its identity within a day and a clock step; memoLast reuses results for the same inputs', () => {
    const t = setup();
    t.clock.set(Math.floor(t.clock.now() / CONFIG.pet.clockStepMs) * CONFIG.pet.clockStepMs);
    const e1 = t.game.env();
    expect(e1.now).toBe(t.clock.now());
    t.clock.advance(CONFIG.pet.clockStepMs - 1);
    expect(t.game.env()).toBe(e1);
    // the time moves on (Mi mascota's needs go down with it): a new env, the same day
    t.clock.advance(3600_000);
    const e2 = t.game.env();
    expect(e2).not.toBe(e1);
    expect(e2.day).toBe(e1.day);
    moveDays(t.clock, 1);
    expect(t.game.env()).not.toBe(e2);
    let calls = 0;
    const hud = sel.memoLast((s: Parameters<typeof sel.hud>[0], env: sel.SelectorEnv, pid: string) => { calls++; return sel.hud(s, env, pid); });
    const s = t.game.store.get();
    const env = t.game.env();
    expect(hud(s, env, t.pid)).toBe(hud(s, env, t.pid));
    expect(calls).toBe(1);
    expectOk(t.game.actions.claimDailyGift());
    hud(t.game.store.get(), env, t.pid);
    expect(calls).toBe(2);
  });

  it('every error code has kind Spanish text', () => {
    const codes = ['not_found', 'not_allowed', 'not_enough_pearls', 'not_owned', 'already_done', 'no_passes', 'locked',
      'limit_reached', 'invalid', 'wrong_pin', 'out_of_season', 'empty'] as const;
    for (const c of codes) expect(sel.errorText(c).length).toBeGreaterThan(5);
    expect(sel.errorText('no_passes')).toContain('Hoy no');
  });

  it('unknown profiles give empty answers, never throw', () => {
    const t = setup();
    const [s, env] = S(t);
    expect(sel.questLog(s, env, 'x')).toBeNull();
    expect(sel.hud(s, env, 'x')).toBeNull();
    expect(sel.nextStep(s, env, 'x')).toEqual({ kind: 'done' });
    expect(sel.wardrobe(s, env, 'x')).toEqual([]);
    expect(sel.boutique(s, env, 'x')).toEqual([]);
    expect(sel.mailbox(s, 'x')).toEqual({ letters: [], unread: 0 });
    expect(sel.lighthouse(s, env, 'x').milestones).toEqual([]);
  });
});

describe('core stays pure', () => {
  // every core source file as text (Vite raw import: no Node types needed)
  const core = Object.entries(import.meta.glob('../../src/core/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)
    .map(([file, text]) => ({ file, src: text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '') }));

  it('finds the core sources', () => {
    expect(core.length).toBeGreaterThan(20);
    expect(core.some(c => c.file.endsWith('/core/game.ts'))).toBe(true);
  });

  it('no real clock or Math.random outside the façade\'s system clock', () => {
    for (const { file, src } of core) {
      const hits = (src.match(/Date\.now\(|Math\.random\(|new Date\(\)/g) ?? []).length;
      expect(hits, file).toBe(file.endsWith('/core/game.ts') ? 1 : 0);
    }
  });

  it('no DOM, three, preact, or catalog imports (catalog types only via data/schema)', () => {
    for (const { file, src } of core) {
      for (const m of src.matchAll(/from\s+'([^']+)'/g)) {
        expect(m[1], file).not.toMatch(/^(three|preact)/);
        if (m[1].includes('/data/')) expect(m[1], file).toMatch(/\/data\/schema$/);
      }
      expect(src, file).not.toMatch(/\b(document|window|localStorage)\./);
    }
  });
});

describe('sellToday: the Vender tab', () => {
  it('open, partial, and closed when the basket has room but no find fits; the error texts name the basket', () => {
    const t = setup();
    const a = t.game.actions;
    expectOk(a.devGrant({ items: [{ item: 'gem', qty: 10 }, { item: 'coin', qty: 1 }] })); // gem 12, coin 9
    let v = sel.sellToday(...S(t), t.pid);
    expect(v).toMatchObject({ total: 129, count: 11, closed: false, partial: true });
    expect(v.today.pearls).toBeLessThanOrEqual(120);
    expect(v.today.sold).toBeGreaterThan(0);
    expectOk(a.sell('gem', 9)); // 108 sold, 12 left
    v = sel.sellToday(...S(t), t.pid);
    expect(v).toMatchObject({ closed: false, partial: true, total: 21 });
    expect(v.today.sold).toBe(1); // the coin or the gem, whichever comes first
    expectOk(a.sell('coin', 1)); // 117 sold, 3 left; the last gem (12) no longer fits
    v = sel.sellToday(...S(t), t.pid);
    expect(v.basket.left).toBe(3);
    expect(v.today.sold).toBe(0);
    expect(v).toMatchObject({ closed: true, partial: false, total: 12, count: 1 });
    const r = a.sellMany([{ item: 'gem', qty: 1 }]);
    expect(r).toEqual({ ok: false, error: 'limit_reached' });
    expect(sel.errorText('limit_reached', 'sellMany')).toMatch(/canasta de Tito/);
    expect(sel.errorText('limit_reached', 'sell')).toMatch(/canasta de Tito/);
    // a new day: open again
    moveDays(t.clock, 1);
    expect(sel.sellToday(...S(t), t.pid)).toMatchObject({ closed: false, partial: false, today: { sold: 1, pearls: 12 } });
  });

  it('no finds: not closed while the basket has room', () => {
    const t = setup();
    expect(sel.sellToday(...S(t), t.pid)).toMatchObject({ total: 0, count: 0, closed: false, partial: false });
  });
});
