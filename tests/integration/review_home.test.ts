/**
 * Review of the siblings / play style / Mi casita rules through the façade with the real catalogs:
 * attempts to break them (exploits, lost items, old saves, garbage input) plus the rules of
 * docs/GAME_DESIGN.md §8 / §8b / §10 that had no test yet. Each "fix:" test pins a defect found in
 * the review.
 */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { CONFIG } from '../../src/core/config';
import * as sel from '../../src/core/selectors';
import { migrate } from '../../src/core/save/migrations';
import { ROOM_STARTER_FLAG } from '../../src/core/save/defaults';
import { SAVE_VERSION, type AvatarSpec, type IslandQuest, type SaveFile } from '../../src/core/types';
import { allSelectors, expectOk, localMs, makeGame, MemoryStorage, moveDays } from './helpers';

const data = CATALOGS;
const LOOK: AvatarSpec = { species: 'gatito', fur: '#FFD9A8', belly: '#FFF6E4', accent: '#FF9CC0', eyes: 'dot' };
const START = localMs(2026, 12, 21, 9);
const NAMES = ['Luna', 'Sol', 'Mar', 'Brisa'];

function newGame(players = 1, stages: ('peque' | 'grande')[] = [], storage?: MemoryStorage) {
  const t = makeGame({ start: START, data, storage });
  const ids: string[] = [];
  for (let i = 0; i < players; i++) {
    ids.push(expectOk(t.game.actions.createProfile({ name: NAMES[i]!, avatar: LOOK, stage: stages[i] ?? 'peque' })));
  }
  expectOk(t.game.actions.completeSetup());
  return { ...t, ids, s: () => t.game.store.get(), env: () => t.game.env(), a: t.game.actions };
}

type G = ReturnType<typeof newGame>;
const p = (t: G, pid: string) => t.s().profiles[pid]!;
/** Pearls + XP + stars + item copies of a player: anything an exploit could create. */
const worth = (t: G, pid: string) => {
  const x = p(t, pid);
  return { pearls: x.wallet.pearls, stars: x.wallet.stars, xp: x.xp, items: { ...x.inventory }, boxes: x.boxes.length };
};
const reload = (t: G) => {
  t.game.flush();
  const t2 = makeGame({ start: t.clock.now(), data, storage: t.storage });
  return { ...t2, ids: t.ids, s: () => t2.game.store.get(), env: () => t2.game.env(), a: t2.game.actions };
};

describe('fix: the Mi casita Aventuras survive a reload', () => {
  it("a saved 'decorate' or 'visit_home' Aventura (open or done) is kept by the loader", () => {
    const t = newGame(2);
    const s = JSON.parse(JSON.stringify(t.s())) as SaveFile;
    const q0 = s.profiles[t.ids[0]!]!.day.quests.find(q => q.kind === 'island') as IslandQuest;
    const day = q0.day;
    s.profiles[t.ids[0]!]!.day.quests.push(
      { ...q0, id: `${day}:island:q_home_decorate`, template: 'q_home_decorate', goal: { type: 'decorate' } as never, status: 'done', progress: 1, target: 1 },
      { ...q0, id: `${day}:island:q_home_visit`, template: 'q_home_visit', goal: { type: 'visit_home' } as never, status: 'open', progress: 0, target: 1 },
    );
    const m = migrate(JSON.parse(JSON.stringify(s)), t.clock.now())!;
    const ids = m.profiles[t.ids[0]!]!.day.quests.map(q => q.id);
    expect(ids).toContain(`${day}:island:q_home_decorate`);
    expect(ids).toContain(`${day}:island:q_home_visit`);
  });

  it('through the game: the visit Aventura is offered, reloaded, and still completes', () => {
    const t = newGame(2);
    const [a, b] = t.ids as [string, string];
    let owner: string | null = null;
    for (let d = 0; d < 40 && !owner; d++) {
      moveDays(t.clock, 1, 9);
      expectOk(t.a.tick());
      for (const pid of [a, b]) if (p(t, pid).day.quests.some(q => q.kind === 'island' && q.template === 'q_home_visit')) owner = pid;
    }
    expect(owner).not.toBeNull();
    const t2 = reload(t);
    const q = () => t2.s().profiles[owner!]!.day.quests.find(x => x.kind === 'island' && x.template === 'q_home_visit');
    expect(q()?.status).toBe('open');
    expectOk(t2.a.selectProfile(owner!));
    expectOk(t2.a.visitSibling(owner === a ? b : a));
    expect(q()?.status).toBe('done');
    const t3 = reload(t2);
    expect(t3.s().profiles[owner!]!.day.quests.find(x => x.kind === 'island' && x.template === 'q_home_visit')?.status).toBe('done');
  });
});

describe('fix: moving a piece with only x keeps its row', () => {
  it('moveFurniture(uid, {x}) keeps z, rot and wall', () => {
    const t = newGame(1);
    const [pid] = t.ids as [string];
    const rug = sel.room(t.s(), t.env(), pid)!.placed.find(x => x.kind === 'rug')!;
    expect(rug.z).toBeGreaterThan(0);
    const moved = expectOk(t.a.moveFurniture(rug.uid, { x: rug.x + 1 }));
    expect(moved).toMatchObject({ x: rug.x + 1, z: rug.z, rot: rug.rot });
  });
});

describe('exploits: nothing is created by repeating an action', () => {
  it('place / store / turn / move loops create no pearls, XP, stars or copies, and the decorate Aventura pays once', () => {
    const t = newGame(1);
    const [pid] = t.ids as [string];
    // the first placement of the day may complete a "decorate" Aventura: do it once, then measure
    const bed = sel.room(t.s(), t.env(), pid)!.placed.find(x => x.item === 'fu_bed')!;
    expectOk(t.a.storeFurniture(bed.uid));
    expectOk(t.a.placeFurniture('fu_bed'));
    const before = worth(t, pid);
    for (let i = 0; i < 30; i++) {
      const uid = sel.room(t.s(), t.env(), pid)!.placed.find(x => x.item === 'fu_bed')!.uid;
      expectOk(t.a.storeFurniture(uid));
      expect(t.a.storeFurniture(uid)).toEqual({ ok: false, error: 'not_found' });
      const again = expectOk(t.a.placeFurniture('fu_bed'));
      t.a.turnFurniture(again.uid);
      expectOk(t.a.storeAllFurniture());
      for (const id of data.starterFurniture!) expectOk(t.a.placeFurniture(id));
      expect(t.a.placeFurniture('fu_bed')).toEqual({ ok: false, error: 'not_owned' });
    }
    expect(worth(t, pid)).toEqual(before);
    expect(sel.room(t.s(), t.env(), pid)!.tray.every(x => x.free === 0 && x.owned === 1)).toBe(true);
  });

  it('expandRoom twice in a row charges each upgrade once; a fifth says already_done', () => {
    const t = newGame(1);
    const [pid] = t.ids as [string];
    const [e1, e2, e3, e4] = CONFIG.room.expansions as [{ pearls: number; level: number }, { pearls: number; level: number }, { pearls: number; level: number }, { pearls: number; level: number }];
    expectOk(t.a.devGrant({ xp: 20000 }));
    expect(p(t, pid).level).toBeGreaterThanOrEqual(e4.level);
    const pearls = e1.pearls + e2.pearls + e3.pearls + e4.pearls + 7;
    expectOk(t.a.devGrant({ pearls: pearls - p(t, pid).wallet.pearls }));
    expect(p(t, pid).wallet.pearls).toBe(pearls);
    expect(expectOk(t.a.expandRoom())).toMatchObject({ size: 10, spent: e1.pearls });
    expect(expectOk(t.a.expandRoom())).toMatchObject({ size: 12, spent: e2.pearls });
    expect(expectOk(t.a.expandRoom())).toMatchObject({ size: 14, spent: e3.pearls });
    expect(expectOk(t.a.expandRoom())).toMatchObject({ size: 16, spent: e4.pearls });
    expect(t.a.expandRoom()).toEqual({ ok: false, error: 'already_done' });
    expect(p(t, pid).wallet.pearls).toBe(7);
    expect(p(t, pid).world.room.size).toBe(16);
    // the pieces are all still there
    expect(sel.room(t.s(), t.env(), pid)!.placed).toHaveLength(5);
  });

  it('a visit loop across midnight and with the clock moved back pays the visit XP once a day per sibling', () => {
    const t = newGame(2);
    const [a, b] = t.ids as [string, string];
    expectOk(t.a.selectProfile(a));
    const xp0 = p(t, a).xp;
    expect(expectOk(t.a.visitSibling(b)).first).toBe(true);
    for (let i = 0; i < 5; i++) expect(expectOk(t.a.visitSibling(b)).first).toBe(false);
    expect(p(t, a).xp).toBe(xp0 + CONFIG.siblings.visitXp);
    // the next day: once more
    moveDays(t.clock, 1, 9);
    expect(expectOk(t.a.visitSibling(b)).first).toBe(true);
    const xp1 = p(t, a).xp;
    // the clock goes back to yesterday (the game stays on today) and forward again: nothing more
    moveDays(t.clock, -1, 20);
    expect(expectOk(t.a.visitSibling(b)).first).toBe(false);
    moveDays(t.clock, 1, 9);
    expect(expectOk(t.a.visitSibling(b)).first).toBe(false);
    expect(p(t, a).xp).toBe(xp1);
    expect(p(t, b).mailbox.filter(l => l.title === '¡Tuviste visita!')).toHaveLength(2);
  });

  it('Cariñito with 2, 3 and 4 players: one per sender → receiver pair a day, nothing leaves the sender', () => {
    for (const n of [2, 3, 4]) {
      const t = newGame(n);
      const pearls0 = t.ids.map(id => p(t, id).wallet.pearls);
      for (const from of t.ids) {
        expectOk(t.a.selectProfile(from));
        for (const to of t.ids) {
          if (to === from) { expect(t.a.sendCarinito(to).ok).toBe(false); continue; }
          expectOk(t.a.sendCarinito(to));
          expect(t.a.sendCarinito(to)).toEqual({ ok: false, error: 'limit_reached' });
        }
        expect(sel.carinito(t.s(), t.env(), from).canSend).toBe(false);
      }
      for (const [i, id] of t.ids.entries()) {
        // nothing left anyone's wallet; each received exactly one letter from every sibling
        expect(p(t, id).wallet.pearls).toBe(pearls0[i]);
        const got = p(t, id).mailbox.filter(l => l.from.kind === 'twin');
        expect(got.map(l => l.from.id).sort()).toEqual(t.ids.filter(x => x !== id).sort());
      }
      // the letters pay once each
      const r = t.ids[0]!;
      expectOk(t.a.selectProfile(r));
      for (const l of p(t, r).mailbox.filter(x => x.from.kind === 'twin')) {
        expectOk(t.a.claimLetter(l.id));
        expect(t.a.claimLetter(l.id).ok).toBe(false);
      }
      expect(p(t, r).wallet.pearls).toBe(pearls0[0]! + (n - 1) * CONFIG.carinito.receiverPearls);
      // tomorrow everyone can send again
      moveDays(t.clock, 1, 9);
      expectOk(t.a.tick());
      for (const id of t.ids) expect(sel.carinito(t.s(), t.env(), id).targets).toHaveLength(n - 1);
    }
  });

  it('Mis metas added, removed and re-added: at most 3 a day pay, approval on and off changes nothing paid', () => {
    const t = newGame(1, ['grande']);
    const [pid] = t.ids as [string];
    expectOk(t.a.setOptions({ selfTasksNeedApproval: false }));
    const quest = (taskId: string) => p(t, pid).day.quests.find(q => q.kind === 'life' && q.taskId === taskId)!;
    let paid = 0;
    for (let i = 0; i < 6; i++) {
      const r = t.a.addOwnTask({ title: `Meta ${i}`, effort: 3, repeat: 'today' });
      if (!r.ok) { expect(r.error).toBe('limit_reached'); continue; }
      const before = p(t, pid).wallet.pearls;
      expectOk(t.a.completeQuest(quest(r.value.id).id));
      if (p(t, pid).wallet.pearls > before) paid++;
      expect(t.a.completeQuest(quest(r.value.id).id).ok).toBe(false);
      expectOk(t.a.removeOwnTask(r.value.id));
      // toggling the option back and forth never pays or un-pays a settled quest
      const w = worth(t, pid);
      expectOk(t.a.setOptions({ selfTasksNeedApproval: true }));
      expectOk(t.a.setOptions({ selfTasksNeedApproval: false }));
      expect(worth(t, pid)).toEqual(w);
    }
    expect(paid).toBe(CONFIG.siblings.selfTasksMaxNewPerDay);
    // a waiting goal pays once, whether the option changes or not
    expectOk(t.a.setOptions({ selfTasksNeedApproval: true }));
    moveDays(t.clock, 1, 9);
    const g = expectOk(t.a.addOwnTask({ title: 'Leer', effort: 2, repeat: 'daily' }));
    expect(expectOk(t.a.completeQuest(quest(g.id).id)).status).toBe('pending');
    expectOk(t.a.setOptions({ selfTasksNeedApproval: false }));
    expect(quest(g.id).status).toBe('pending');
    const w = worth(t, pid);
    expectOk(t.a.approveQuest(pid, quest(g.id).id, true));
    expect(p(t, pid).wallet.pearls).toBeGreaterThan(w.pearls);
    expect(t.a.approveQuest(pid, quest(g.id).id, true).ok).toBe(false);
  });

  it('switching the active player mid-flow acts on the new player only', () => {
    const t = newGame(2);
    const [a, b] = t.ids as [string, string];
    expectOk(t.a.selectProfile(a));
    const uidA = p(t, a).world.room.placed[0]!.uid;
    expectOk(t.a.selectProfile(b));
    // b cannot touch a's pieces
    expect(t.a.storeFurniture(uidA)).toEqual({ ok: false, error: 'not_found' });
    expect(t.a.moveFurniture(uidA, { x: 1 })).toEqual({ ok: false, error: 'not_found' });
    expect(t.a.turnFurniture(uidA)).toEqual({ ok: false, error: 'not_found' });
    expect(p(t, a).world.room).toEqual(t.s().profiles[a]!.world.room);
    expect(p(t, a).world.room.placed).toHaveLength(5);
  });
});

describe('nothing is lost', () => {
  it('a furniture copy can never leave the inventory: not sold, not given, not used for a delivery', () => {
    const t = newGame(1);
    const [pid] = t.ids as [string];
    const items = { ...p(t, pid).inventory };
    expect(t.a.sell('fu_bed').ok).toBe(false);
    expect(t.a.sellMany([{ item: 'fu_bed', qty: 1 }]).ok).toBe(false);
    expect(t.a.giveGift('tito', 'fu_bed').ok).toBe(false);
    expect(t.a.giveGift('castor', 'fu_plant').ok).toBe(false);
    expect(p(t, pid).inventory).toEqual(items);
  });

  it('pieces of an item the catalog lost stay owned; the room tidies them away and everything else keeps working', () => {
    const t = newGame(1);
    const [pid] = t.ids as [string];
    t.game.flush();
    const raw = JSON.parse(t.storage.getItem(CONFIG.persist.mainKey)!);
    raw.profiles[pid].inventory.fu_gone = 2;
    raw.profiles[pid].world.room.placed.push({ uid: 'fu_x1', item: 'fu_gone', x: 7, z: 7, rot: 0 }, { uid: 'fu_x2', item: 'fu_gone', x: 7, z: 6, rot: 0 });
    const disk = new MemoryStorage();
    disk.map.set(CONFIG.persist.mainKey, JSON.stringify(raw));
    const t2 = makeGame({ start: t.clock.now(), data, storage: disk });
    const s = () => t2.game.store.get();
    expect(sel.room(s(), t2.game.env(), pid)!.placed).toHaveLength(5);
    expectOk(t2.game.actions.storeAllFurniture());
    expect(s().profiles[pid]!.inventory.fu_gone).toBe(2);
    for (const id of data.starterFurniture!) expect(s().profiles[pid]!.inventory[id]).toBe(1);
    JSON.stringify(allSelectors(t2.game, pid));
  });

  it('deleting a player leaves every other player untouched (room, items, wallet)', () => {
    const t = newGame(3);
    const [a, b, c] = t.ids as [string, string, string];
    expectOk(t.a.selectProfile(a));
    expectOk(t.a.visitSibling(b));
    expectOk(t.a.sendCarinito(b));
    const keep = JSON.parse(JSON.stringify([p(t, a), p(t, c)]));
    expectOk(t.a.deleteProfile(b));
    const after = [p(t, a), p(t, c)].map(x => JSON.parse(JSON.stringify(x)));
    // only the daily marks that named b go
    for (const x of keep) for (const k of Object.keys(x.world.flags)) if (k.includes(b)) delete x.world.flags[k];
    expect(after).toEqual(keep);
    expect(sel.houses(t.s(), t.env(), a).map(h => h.profile?.id ?? null)).toEqual([a, c, null, null]);
  });
});

describe('old saves and backups', () => {
  /** A version-1 save written by hand: three players with real progress and today's quests. */
  function v1Save(now: number): Record<string, unknown> {
    const t = newGame(3);
    const [a, b, c] = t.ids as [string, string, string];
    expectOk(t.a.addTask({ title: 'Tender la cama', icon: 'bed', category: 'hogar', effort: 1, assignees: 'all', schedule: { kind: 'daily' }, needsApproval: false, active: true }));
    expectOk(t.a.addTask({ title: 'Leer 20 minutos', icon: 'book', category: 'lectura', effort: 2, assignees: [b], schedule: { kind: 'daily' }, needsApproval: true, active: true }));
    for (const pid of [a, b]) {
      expectOk(t.a.selectProfile(pid));
      for (const q of p(t, pid).day.quests.filter(x => x.kind === 'life')) expectOk(t.a.completeQuest(q.id));
    }
    expectOk(t.a.selectProfile(c));
    expectOk(t.a.devGrant({ pearls: 321, xp: 400, stars: 9 }));
    expectOk(t.a.sendCarinito(a));
    const s = JSON.parse(JSON.stringify(t.s()));
    s.v = 1;
    delete s.family.options.selfTasksNeedApproval;
    for (const id of t.ids) {
      const x = s.profiles[id];
      delete x.stage;
      x.world.room = { wall: null, floor: null, placed: [] };
      delete x.world.flags[ROOM_STARTER_FLAG];
      for (const f of data.starterFurniture!) delete x.inventory[f];
      x.streak = { current: 4, best: 6, lastDay: x.day.day, freezes: 1, lastFreezeGrant: null };
    }
    void now;
    return s;
  }

  it('a hand-written version-1 save with today\'s quests, items and a streak loads with nothing lost', () => {
    const old = v1Save(START);
    const disk = new MemoryStorage();
    disk.map.set(CONFIG.persist.mainKey, JSON.stringify(old));
    const t = makeGame({ start: START + 60_000, data, storage: disk });
    const s = t.game.store.get();
    expect(s.v).toBe(SAVE_VERSION);
    const oldP = old.profiles as Record<string, SaveFile['profiles'][string]>;
    for (const id of s.order) {
      const before = oldP[id]!;
      const after = s.profiles[id]!;
      expect(after.wallet).toEqual(before.wallet);
      expect(after.xp).toBe(before.xp);
      expect(after.level).toBe(before.level);
      expect(after.streak).toEqual(before.streak);
      expect(after.day.quests).toEqual(before.day.quests);
      expect(after.history).toEqual(before.history);
      expect(after.boxes).toEqual(before.boxes);
      // every item kept, the starter furniture added
      for (const [item, n] of Object.entries(before.inventory)) expect(after.inventory[item]).toBe(n);
      for (const f of data.starterFurniture!) expect(after.inventory[f]).toBe(1);
      expect(after.world.room.placed).toHaveLength(data.starterRoom!.length);
      // the old mail is all there, plus Castor's letter
      expect(after.mailbox.length).toBe(before.mailbox.length + 1);
      expect(after.stage).toBe('peque');
    }
    // the pending quest still waits and pays when approved
    const b = s.order[1]!;
    const pend = s.profiles[b]!.day.quests.find(q => q.status === 'pending')!;
    expect(pend).toBeTruthy();
    expectOk(t.game.actions.approveQuest(b, pend.id, true));
  });

  it('a version-2 backup code round-trips every new field, and importing it never duplicates the starter room', () => {
    const t = newGame(2, ['peque', 'grande']);
    const [a, b] = t.ids as [string, string];
    expectOk(t.a.selectProfile(b));
    expectOk(t.a.addOwnTask({ title: 'Practicar piano', effort: 2, repeat: 'daily' }));
    expectOk(t.a.devGrant({ pearls: 2000, xp: 3000 }));
    expectOk(t.a.expandRoom());
    const bed = p(t, b).world.room.placed.find(x => x.item === 'fu_bed')!;
    expectOk(t.a.moveFurniture(bed.uid, { x: 4, z: 4 }));
    expectOk(t.a.setOptions({ selfTasksNeedApproval: false }));
    expectOk(t.a.selectProfile(a));
    expectOk(t.a.visitSibling(b));
    const code = t.a.exportCode();
    const before = JSON.parse(JSON.stringify(t.s()));
    const t2 = makeGame({ start: t.clock.now(), data });
    expectOk(t2.game.actions.importCode(code));
    const s = t2.game.store.get();
    for (const id of [a, b]) {
      expect(s.profiles[id]!.world.room).toEqual(before.profiles[id].world.room);
      expect(s.profiles[id]!.inventory).toEqual(before.profiles[id].inventory);
      expect(s.profiles[id]!.stage).toBe(before.profiles[id].stage);
      expect(s.profiles[id]!.mailbox).toHaveLength(before.profiles[id].mailbox.length);
    }
    expect(s.family.options.selfTasksNeedApproval).toBe(false);
    expect(s.family.tasks).toEqual(before.family.tasks);
    // the visit of today is remembered: no second XP
    t2.game.actions.selectProfile(a);
    expect(expectOk(t2.game.actions.visitSibling(b)).first).toBe(false);
  });

  it('garbage in every new field loads, never throws and loses nothing else', () => {
    const t = newGame(2, ['grande', 'peque']);
    const [a, b] = t.ids as [string, string];
    expectOk(t.a.addOwnTask({ title: 'Meta', effort: 1, repeat: 'daily' }));
    t.game.flush();
    const good = JSON.parse(t.storage.getItem(CONFIG.persist.mainKey)!);
    const junk: unknown[] = [null, 7, -1, 'x', true, [], {}, [1, 2], { a: 1 }, 1e308, '__proto__'];
    for (const [i, j] of junk.entries()) {
      const raw = JSON.parse(JSON.stringify(good));
      raw.profiles[a].stage = j;
      raw.profiles[b].world.room = i % 2 ? j : { size: j, wall: j, floor: j, placed: j };
      raw.profiles[a].world.room.placed = [j, { uid: j, item: 'fu_bed', x: j, z: j, rot: j, wall: j }, { uid: 'ok', item: j }];
      raw.profiles[a].world.room.size = j;
      raw.family.options.selfTasksNeedApproval = j;
      raw.profiles[a].world.flags[ROOM_STARTER_FLAG] = j;
      raw.profiles[a].world.flags.readAloud = j;
      raw.profiles[a].world.flags['ownTasks@n'] = j;
      raw.profiles[a].world.flags[`visit:${b}@day`] = j;
      for (const task of Object.values(raw.family.tasks) as Record<string, unknown>[]) task.assignees = i % 3 ? j : task.assignees;
      const disk = new MemoryStorage();
      disk.map.set(CONFIG.persist.mainKey, JSON.stringify(raw));
      const t2 = makeGame({ start: t.clock.now(), data, storage: disk });
      expect(t2.game.status).not.toBe('new');
      const s = t2.game.store.get();
      for (const id of [a, b]) {
        expect(s.profiles[id]!.wallet).toEqual(good.profiles[id].wallet);
        expect(s.profiles[id]!.xp).toBe(good.profiles[id].xp);
        for (const [item, n] of Object.entries(good.profiles[id].inventory as Record<string, number>)) {
          expect(s.profiles[id]!.inventory[item]).toBeGreaterThanOrEqual(n);
        }
        expect(CONFIG.room.sizes).toContain(s.profiles[id]!.world.room.size);
        expect(['peque', 'grande']).toContain(s.profiles[id]!.stage);
        JSON.stringify(allSelectors(t2.game, id));
      }
      // every action still works
      expectOk(t2.game.actions.selectProfile(a));
      expect(t2.game.actions.placeFurniture('fu_bed').ok).toBeDefined();
      expectOk(t2.game.actions.storeAllFurniture());
      expectOk(t2.game.actions.visitSibling(b));
    }
  });
});

describe('bad input never throws', () => {
  it('every new action with garbage arguments returns a Result', () => {
    const t = newGame(2, ['grande', 'peque']);
    const a = t.a as unknown as Record<string, (...args: unknown[]) => unknown>;
    const other = t.ids[1]!;
    const otherUid = p(t, other).world.room.placed[0]!.uid;
    const junk: unknown[] = [
      undefined, null, 0, -1, NaN, Infinity, 1e308, '', 'x'.repeat(100000), '__proto__', 'constructor', 'toString',
      {}, [], { x: NaN }, { x: 1.5, z: 0, rot: 0 }, { x: -1, z: -1, rot: 7 }, { x: 1e9, z: 1e9, rot: 0, wall: 1 },
      { wall: '__proto__' }, { floor: 'constructor' }, other, otherUid, true, { title: 'x'.repeat(100000), effort: 3, repeat: 'daily' },
    ];
    const names = [
      'placeFurniture', 'moveFurniture', 'turnFurniture', 'storeFurniture', 'storeAllFurniture', 'setRoomStyle', 'expandRoom',
      'visitSibling', 'addOwnTask', 'removeOwnTask', 'setReadAloud', 'setProfileStage', 'sendCarinito', 'buy',
    ];
    const before = JSON.parse(JSON.stringify(p(t, other)));
    for (const n of names) for (const x of junk) for (const y of junk.slice(0, 10)) {
      const r = a[n]!(x, y) as { ok: boolean };
      expect(typeof r?.ok).toBe('boolean');
    }
    // nothing of the other player's room changed by the active player's calls
    expect(p(t, other).world.room).toEqual(before.world.room);
    for (const pid of t.ids) JSON.stringify(allSelectors(t.game, pid));
    // a Mis metas title is cut to the limit
    const own = sel.ownTasks(t.s(), t.env(), t.ids[0]!).tasks;
    for (const r of own) expect(r.task.title.length).toBeLessThanOrEqual(CONFIG.limits.taskTitleMax);
  });

  it('selectors with unknown players, items and spots return empty answers', () => {
    const t = newGame(1);
    const s = t.s(), env = t.env();
    for (const pid of ['nope', '__proto__', 'constructor', '']) {
      expect(sel.room(s, env, pid)).toBeNull();
      expect(sel.roomState(s, env, pid)).toBeNull();
      expect(sel.furnitureStock(s, env, pid)).toEqual([]);
      expect(sel.styleStock(s, env, pid)).toEqual([]);
      expect(sel.freeFurniture(s, pid, 'fu_bed')).toBe(0);
      expect(sel.placeCheck(s, env, pid, 'fu_bed', { x: 0, z: 0, rot: 0 }).ok).toBe(false);
      expect(sel.visitCard(s, env, pid)).toBeNull();
      expect(sel.ownTasks(s, env, pid).allowed).toBe(false);
      expect(sel.readAloud(s, pid)).toBe(false);
    }
    const pid = t.ids[0]!;
    for (const item of ['nope', '__proto__', 'constructor', 'toString']) {
      expect(sel.freeFurniture(s, pid, item)).toBe(0);
      expect(sel.placeCheck(s, env, pid, item, { x: 0, z: 0, rot: 0 })).toMatchObject({ ok: false, error: 'not_furniture' });
    }
    for (const npc of ['nope', '__proto__', 'constructor']) expect(sel.npcServices(s, env, pid, npc)).toEqual([]);
    expect(sel.placeCheck(s, env, pid, 'fu_bed', null as never)).toMatchObject({ ok: false, error: 'out_of_room' });
  });
});

describe('docs/GAME_DESIGN.md §8, §8b and §10, line by line', () => {
  it('CONFIG mirrors the numbers of §10 for siblings and Mi casita', () => {
    expect(CONFIG.limits.maxProfiles).toBe(4);
    expect(CONFIG.siblings).toEqual({ visitXp: 2, selfTasksMaxActive: 6, selfTasksMaxNewPerDay: 3 });
    expect(CONFIG.carinito).toEqual({ receiverPearls: 5, receiverXp: 2, senderXp: 2 });
    expect(CONFIG.familyOptions.selfTasksNeedApproval).toBe(true);
    expect(CONFIG.room.cell).toBe(0.5);
    expect(CONFIG.room.sizes).toEqual([8, 10, 12, 14, 16]);
    expect(CONFIG.room.expansions).toEqual([{ pearls: 400, level: 4 }, { pearls: 1200, level: 9 }, { pearls: 2000, level: 12 }, { pearls: 4000, level: 17 }]);
    expect(CONFIG.room.maxPlaced).toBe(70);
    expect(CONFIG.room.shopSize).toBe(6);
    expect(CONFIG.room.shopSeasonMax).toBe(8);
    expect(CONFIG.room.styleShopSize).toBe(4);
    expect(CONFIG.prices.furniture).toEqual({ 1: [20, 70], 2: [80, 160], 3: [180, 320] });
    expect(CONFIG.prices.roomStyle).toEqual([60, 180]);
  });

  it('the starter routine "Hermana o hermano mayor" exists and can go to the older player only', () => {
    const r = data.routines.find(x => x.name === 'Hermana o hermano mayor');
    expect(r).toBeDefined();
    const t = newGame(3, ['peque', 'peque', 'grande']);
    const [a, b, c] = t.ids as [string, string, string];
    const n = expectOk(t.a.addRoutine(r!.id, [c]));
    expect(n).toBe(r!.tasks.length);
    const titles = (pid: string) => p(t, pid).day.quests.filter(q => q.kind === 'life').map(q => q.title);
    expect(titles(c).length).toBe(n);
    for (const pid of [a, b]) for (const task of r!.tasks) expect(titles(pid)).not.toContain(task.title);
  });

  it('Ampliar: locked one level below, open at the level (4, 9, 12, 17)', () => {
    const t = newGame(1);
    const [pid] = t.ids as [string];
    expectOk(t.a.devGrant({ pearls: 8000 }));
    const toLevel = (lvl: number) => {
      while (p(t, pid).level < lvl) expectOk(t.a.devGrant({ xp: 5 }));
      expect(p(t, pid).level).toBe(lvl);
    };
    toLevel(3);
    expect(t.a.expandRoom()).toEqual({ ok: false, error: 'locked' });
    toLevel(4);
    expect(expectOk(t.a.expandRoom()).size).toBe(10);
    toLevel(8);
    expect(t.a.expandRoom()).toEqual({ ok: false, error: 'locked' });
    toLevel(9);
    expect(expectOk(t.a.expandRoom()).size).toBe(12);
    toLevel(11);
    expect(t.a.expandRoom()).toEqual({ ok: false, error: 'locked' });
    toLevel(12);
    expect(expectOk(t.a.expandRoom()).size).toBe(14);
    toLevel(16);
    expect(t.a.expandRoom()).toEqual({ ok: false, error: 'locked' });
    toLevel(17);
    expect(expectOk(t.a.expandRoom()).size).toBe(16);
    expect(sel.npcServices(t.s(), t.env(), pid, 'castor').find(x => x.id === 'expand')!.available).toBe(false);
  });

  it('fiesta pieces: every one is on sale at Tito\'s on some day of each fiesta, and never outside it', () => {
    const fiesta = data.itemList.filter(d => d.kind === 'furniture' && d.season);
    expect(fiesta.length).toBeGreaterThan(0);
    for (const year of [2026, 2027, 2028]) {
      const t = makeGame({ start: localMs(year, 12, 16, 9), data });
      const pid = expectOk(t.game.actions.createProfile({ name: 'Luna', avatar: LOOK }));
      const seen = new Set<string>();
      for (let d = 0; d < 22; d++) {
        for (const e of sel.furnitureStock(t.game.store.get(), t.game.env(), pid)) seen.add(e.item);
        moveDays(t.clock, 1, 9);
      }
      for (const f of fiesta) expect(seen.has(f.id), `${year}: ${f.id}`).toBe(true);
      // Jan 7: the season is over, nothing seasonal is sold and buying one fails
      expect(sel.furnitureStock(t.game.store.get(), t.game.env(), pid).some(e => data.items[e.item]!.season)).toBe(false);
      expectOk(t.game.actions.devGrant({ pearls: 1000 }));
      expect(t.game.actions.buy(fiesta[0]!.id)).toEqual({ ok: false, error: 'not_found' });
    }
  });

  it('a standing fiesta piece stays in the room and can be stored and placed again after the season', () => {
    const t = makeGame({ start: localMs(2026, 12, 20, 9), data });
    const pid = expectOk(t.game.actions.createProfile({ name: 'Luna', avatar: LOOK }));
    expectOk(t.game.actions.devGrant({ pearls: 1000 }));
    const piece = sel.furnitureStock(t.game.store.get(), t.game.env(), pid).find(e => data.items[e.item]!.season)!;
    expectOk(t.game.actions.buy(piece.item));
    const placed = expectOk(t.game.actions.placeFurniture(piece.item));
    t.clock.set(localMs(2027, 2, 1, 9));
    expectOk(t.game.actions.tick());
    expect(sel.room(t.game.store.get(), t.game.env(), pid)!.placed.some(x => x.uid === placed.uid)).toBe(true);
    expectOk(t.game.actions.storeFurniture(placed.uid));
    expectOk(t.game.actions.placeFurniture(piece.item));
  });
});

describe('fix: the turn button text', () => {
  it('in a crowded room every floor, rug and small piece turns; only wall pieces refuse, with a text that says why', () => {
    const t = newGame(1);
    const [pid] = t.ids as [string];
    const furniture = data.itemList.filter(d => d.kind === 'furniture');
    expectOk(t.a.devGrant({ items: furniture.map(d => ({ item: d.id, qty: 2 })) }));
    for (let round = 0; round < 2; round++) for (const d of furniture) t.a.placeFurniture(d.id);
    const placed = sel.room(t.s(), t.env(), pid)!.placed;
    expect(placed.length).toBeGreaterThan(30);
    let walls = 0;
    for (const piece of placed) {
      const r = t.a.turnFurniture(piece.uid);
      if (piece.kind === 'wallhang') {
        walls++;
        expect(r).toEqual({ ok: false, error: 'not_allowed' });
      } else {
        expect(r.ok, `${piece.item} at ${piece.x},${piece.z}`).toBe(true);
      }
    }
    expect(walls).toBeGreaterThan(0);
    expect(sel.errorText('not_allowed', 'turnFurniture')).toBe('Lo que cuelga en la pared no se puede girar.');
  });
});

describe('selectors never mutate', () => {
  const deepFreeze = <T>(o: T): T => {
    if (o && typeof o === 'object' && !Object.isFrozen(o)) {
      Object.freeze(o);
      for (const v of Object.values(o as Record<string, unknown>)) deepFreeze(v);
    }
    return o;
  };

  it('every sibling and room selector on a frozen save that needs tidying (old room, unknown items, bad style)', () => {
    const t = newGame(3, ['peque', 'grande', 'peque']);
    const [a, b, c] = t.ids as [string, string, string];
    expectOk(t.a.selectProfile(b));
    expectOk(t.a.addOwnTask({ title: 'Meta', effort: 1, repeat: 'daily' }));
    const raw = JSON.parse(JSON.stringify(t.s())) as SaveFile;
    const room = raw.profiles[a]!.world.room;
    room.size = 9;
    room.wall = 'fu_bed';
    room.floor = 'nope';
    room.placed.push({ uid: room.placed[0]!.uid, item: 'fu_bed', x: 5, z: 5, rot: 0 }, { uid: 'z', item: 'nope', x: 1, z: 1, rot: 0 });
    raw.profiles[a]!.inventory.nope = 3;
    const s = deepFreeze(raw);
    const before = JSON.stringify(s);
    const env = t.env();
    for (const pid of [a, b, c, 'nope']) {
      sel.room(s, env, pid);
      sel.roomState(s, env, pid);
      sel.inventory(s, env, pid);
      sel.badges(s, env, pid);
      sel.collections(s, env, pid);
      sel.furnitureStock(s, env, pid);
      sel.styleStock(s, env, pid);
      sel.freeFurniture(s, pid, 'fu_bed');
      sel.placeCheck(s, env, pid, 'fu_bed', { x: 3, z: 3, rot: 1 }, 'z');
      for (const n of env.data.npcList) sel.npcServices(s, env, pid, n.id);
      sel.ownTasks(s, env, pid);
      sel.readAloud(s, pid);
      sel.houses(s, env, pid);
      sel.visitCard(s, env, pid);
      sel.carinito(s, env, pid);
      sel.profileList(s);
    }
    expect(JSON.stringify(s)).toBe(before);
  });
});
