/**
 * Mi casita through the game façade with the real catalogs: a new player's room, Tito's Muebles →
 * Decorar → Guardar, Ampliar mi casita, Papel tapiz y Piso, gift boxes with furniture, a furniture
 * set, a version-1 save getting its starter room, and three players visiting each other.
 */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { CONFIG } from '../../src/core/config';
import * as sel from '../../src/core/selectors';
import { normalizeRoom } from '../../src/core/room';
import { ROOM_STARTER_FLAG } from '../../src/core/save/defaults';
import type { AvatarSpec, SaveFile } from '../../src/core/types';
import { allSelectors, expectOk, localMs, makeGame, MemoryStorage, moveDays } from './helpers';

const data = CATALOGS;
const LOOK: AvatarSpec = { species: 'gatito', fur: '#FFD9A8', belly: '#FFF6E4', accent: '#FF9CC0', eyes: 'dot' };
const START = localMs(2026, 12, 21, 9);

function newGame(players = 1, storage?: MemoryStorage) {
  const t = makeGame({ start: START, data, storage });
  const ids: string[] = [];
  for (let i = 0; i < players; i++) {
    ids.push(expectOk(t.game.actions.createProfile({ name: ['Luna', 'Sol', 'Mar'][i]!, avatar: { ...LOOK, accent: ['#FF9CC0', '#8FD3F4', '#B6ECC4'][i]! }, stage: i === 2 ? 'grande' : 'peque' })));
  }
  expectOk(t.game.actions.completeSetup());
  return { ...t, ids, s: () => t.game.store.get(), env: () => t.game.env(), a: t.game.actions };
}

describe('Mi casita through the game', () => {
  it('a new player\'s room is furnished and saved', () => {
    const t = newGame();
    const [pid] = t.ids;
    const r = sel.room(t.s(), t.env(), pid!)!;
    expect(r.size).toBe(8);
    expect(r.placed.map(x => x.item)).toEqual(data.starterRoom!.map(x => x.item));
    expect(r.tray.map(x => x.item).sort()).toEqual([...data.starterFurniture!].sort());
    expect(r.expansion).toMatchObject({ next: 10, can: false });
    const stored = JSON.parse(t.storage.getItem(CONFIG.persist.mainKey)!) as SaveFile;
    expect(stored.profiles[pid!]!.world.room.placed).toHaveLength(5);
    JSON.stringify(allSelectors(t.game, pid!));
  });

  it('buy at Tito\'s → place → move → turn → store → place again; every change is saved at once', () => {
    const t = newGame();
    const [pid] = t.ids;
    expectOk(t.a.devGrant({ pearls: 2000 }));
    const stock = sel.furnitureStock(t.s(), t.env(), pid!);
    const rotation = stock.filter(e => !data.items[e.item]!.season);
    expect(rotation).toHaveLength(CONFIG.room.shopSize);
    expect(stock.length - rotation.length).toBeLessThanOrEqual(CONFIG.room.shopSeasonMax);
    const pick = stock.find(e => data.items[e.item]!.furniture!.kind === 'floor') ?? stock[0]!;
    expect(expectOk(t.a.buy(pick.item))).toEqual({ spent: pick.price });
    expect(sel.badges(t.s(), t.env(), pid!)!.room).toBe(1);
    const placed = expectOk(t.a.placeFurniture(pick.item));
    expect(sel.badges(t.s(), t.env(), pid!)!.room).toBe(0);
    const disk = () => (JSON.parse(t.storage.getItem(CONFIG.persist.mainKey)!) as SaveFile).profiles[pid!]!.world.room;
    expect(disk().placed.find(x => x.uid === placed.uid)).toEqual(placed);
    expect(t.a.placeFurniture(pick.item)).toEqual({ ok: false, error: 'not_owned' });
    expect(sel.errorText('not_owned', 'placeFurniture')).toBe('Ya no tienes más de ese mueble.');

    // move it to another free spot (find one with the drag check)
    let to: { x: number; z: number; rot: 0 } | null = null;
    for (let z = 0; z < 8 && !to; z++) for (let x = 0; x < 8 && !to; x++) {
      if ((x !== placed.x || z !== placed.z) && sel.placeCheck(t.s(), t.env(), pid!, pick.item, { x, z, rot: 0 }, placed.uid).ok) to = { x, z, rot: 0 };
    }
    expect(to).not.toBeNull();
    expect(expectOk(t.a.moveFurniture(placed.uid, to!))).toMatchObject({ uid: placed.uid, ...to });
    expect(disk().placed.find(x => x.uid === placed.uid)).toMatchObject(to!);
    const turned = expectOk(t.a.turnFurniture(placed.uid));
    expect(turned.rot).not.toBe(0);
    expect(disk().placed.find(x => x.uid === placed.uid)!.rot).toBe(turned.rot);

    expect(expectOk(t.a.storeFurniture(placed.uid))).toMatchObject({ uid: placed.uid, item: pick.item });
    expect(disk().placed.some(x => x.uid === placed.uid)).toBe(false);
    expect(t.s().profiles[pid!]!.inventory[pick.item]).toBe((data.starterFurniture!.includes(pick.item) ? 1 : 0) + 1);
    const again = expectOk(t.a.placeFurniture(pick.item));
    expect(again.uid).not.toBe(placed.uid);
    expect(normalizeRoom(t.s().profiles[pid!]!.world.room, data.items).removed).toEqual([]);

    // Guardar todo, then the tray has everything free
    expect(expectOk(t.a.storeAllFurniture())).toEqual({ stored: 6 });
    expect(sel.room(t.s(), t.env(), pid!)!.tray.every(x => x.placed === 0 && x.free === x.owned)).toBe(true);
    // a reload keeps the room exactly
    const again2 = makeGame({ start: t.clock.now(), data, storage: t.storage });
    expect(again2.game.store.get().profiles[pid!]!.world.room).toEqual(t.s().profiles[pid!]!.world.room);
  });

  it('Ampliar mi casita: level and pearls, then the bigger room', () => {
    const t = newGame();
    const [pid] = t.ids;
    expect(t.a.expandRoom()).toEqual({ ok: false, error: 'locked' });
    expect(sel.errorText('locked', 'expandRoom')).toContain('Castor');
    const [first] = CONFIG.room.expansions;
    expectOk(t.a.devGrant({ xp: 400 }));
    expect(t.s().profiles[pid!]!.level).toBeGreaterThanOrEqual(first!.level);
    const pearls = t.s().profiles[pid!]!.wallet.pearls;
    if (pearls < first!.pearls) expect(t.a.expandRoom()).toEqual({ ok: false, error: 'not_enough_pearls' });
    expectOk(t.a.devGrant({ pearls: first!.pearls }));
    const before = t.s().profiles[pid!]!.wallet.pearls;
    t.events.length = 0;
    expect(expectOk(t.a.expandRoom())).toMatchObject({ size: 10, spent: first!.pearls });
    expect(t.events.filter(e => e.type === 'room_expanded')).toEqual([{ type: 'room_expanded', profile: pid, size: 10 }]);
    expect(t.s().profiles[pid!]!.wallet.pearls).toBe(before - first!.pearls);
    expect((JSON.parse(t.storage.getItem(CONFIG.persist.mainKey)!) as SaveFile).profiles[pid!]!.world.room.size).toBe(10);
    expect(sel.room(t.s(), t.env(), pid!)!.features.door).toEqual({ wall: 1, from: 7, to: 9 });
  });

  it('Castor\'s wallpapers and floors: buy once, put on, back to the plain one', () => {
    const t = newGame();
    const [pid] = t.ids;
    expectOk(t.a.devGrant({ pearls: 1000 }));
    const styles = sel.styleStock(t.s(), t.env(), pid!);
    expect(styles).toHaveLength(CONFIG.room.styleShopSize);
    const wall = styles.find(e => data.items[e.item]!.kind === 'wall');
    const floor = styles.find(e => data.items[e.item]!.kind === 'floor');
    for (const e of [wall, floor]) if (e) expectOk(t.a.buy(e.item));
    if (wall) {
      expect(t.a.buy(wall.item)).toEqual({ ok: false, error: 'already_done' });
      expectOk(t.a.setRoomStyle({ wall: wall.item }));
      expect(sel.room(t.s(), t.env(), pid!)!.wall).toBe(wall.item);
    }
    if (floor) expect(expectOk(t.a.setRoomStyle({ floor: floor.item })).floor).toBe(floor.item);
    expect(expectOk(t.a.setRoomStyle({ wall: null, floor: null }))).toEqual({ wall: null, floor: null });
    expect(t.a.setRoomStyle({ wall: 'rw_noche_lila' })).toEqual(
      styles.some(e => e.item === 'rw_noche_lila') ? { ok: true, value: expect.anything() } : { ok: false, error: 'not_owned' });
  });

  it('gift boxes give furniture too, and a furniture set completes and pays', () => {
    const t = newGame();
    const [pid] = t.ids;
    expectOk(t.a.devGrant({ boxes: Array(12).fill('medium') }));
    const got: string[] = [];
    while (t.s().profiles[pid!]!.boxes.length) got.push(...expectOk(t.a.openBox(t.s().profiles[pid!]!.boxes[0]!.id)).items.map(g => g.item));
    expect(got.some(id => data.items[id]!.kind === 'furniture')).toBe(true);
    expect(got.some(id => data.items[id]!.kind === 'outfit')).toBe(true);
    expect(new Set(got).size).toBe(got.length); // never a piece already owned
    const p = t.s().profiles[pid!]!;
    for (const id of got) expect(p.inventory[id]).toBe(1);

    const set = data.collections.find(c => c.id === 'col_room_marino')!;
    expectOk(t.a.devGrant({ items: set.pieces.map(item => ({ item, qty: 1 })) }));
    for (const id of set.pieces) expectOk(t.a.placeFurniture(id), `place ${id}`);
    const info = sel.collections(t.s(), t.env(), pid!).find(c => c.id === set.id)!;
    expect(info).toMatchObject({ kind: 'furniture', complete: true, claimable: true });
    expect(sel.nextStep(t.s(), t.env(), pid!).kind).not.toBe('done');
    expect(expectOk(t.a.claimCollection(set.id))).toMatchObject({ pearls: set.bonus.pearls });
    expect(t.a.claimCollection(set.id)).toEqual({ ok: false, error: 'already_done' });
  });

  it('a version-1 save gets its starter room the next time it loads, once, and keeps everything else', () => {
    const t = newGame(2);
    const [a, b] = t.ids;
    expectOk(t.a.devGrant({ pearls: 77, xp: 120 }));
    t.game.flush();
    const old = JSON.parse(t.storage.getItem(CONFIG.persist.mainKey)!);
    old.v = 1;
    delete old.family.options.selfTasksNeedApproval;
    for (const id of [a!, b!]) {
      const p = old.profiles[id];
      delete p.stage;
      delete p.world.room.size;
      p.world.room.placed = [];
      delete p.world.flags[ROOM_STARTER_FLAG];
      for (const f of data.starterFurniture!) delete p.inventory[f];
    }
    // b had already bought a bed before the update
    old.profiles[b!].inventory.fu_bed = 1;
    const disk = new MemoryStorage();
    disk.map.set(CONFIG.persist.mainKey, JSON.stringify(old));
    const t2 = makeGame({ start: t.clock.now(), data, storage: disk });
    const s = t2.game.store.get();
    for (const id of [a!, b!]) {
      const p = s.profiles[id]!;
      expect(p.world.room.placed.map(x => x.item)).toEqual(data.starterRoom!.map(x => x.item));
      for (const f of data.starterFurniture!) expect(p.inventory[f]).toBe(1);
      expect(p.mailbox.filter(l => l.from.name === 'Castor')).toHaveLength(1);
      expect(p.wallet).toEqual(t.s().profiles[id]!.wallet);
      expect(p.xp).toBe(t.s().profiles[id]!.xp);
      expect(p.stage).toBe('peque');
    }
    // the next day and a reload change nothing
    moveDays(t2.clock, 1, 9);
    expectOk(t2.game.actions.tick());
    t2.game.flush();
    const t3 = makeGame({ start: t2.clock.now(), data, storage: disk });
    for (const id of [a!, b!]) {
      const p = t3.game.store.get().profiles[id]!;
      expect(p.world.room.placed).toHaveLength(5);
      expect(p.mailbox.filter(l => l.from.name === 'Castor')).toHaveLength(1);
      for (const f of data.starterFurniture!) expect(p.inventory[f]).toBe(1);
    }
  });

  it('three players visit each other: their rooms, the notes and the visit Aventura', () => {
    const t = newGame(3);
    const [a, b, c] = t.ids;
    // b decorates before the visit
    expectOk(t.a.selectProfile(b!));
    const plant = t.s().profiles[b!]!.world.room.placed.find(x => x.item === 'fu_plant')!;
    expectOk(t.a.storeFurniture(plant.uid));
    expectOk(t.a.placeFurniture('fu_plant', { x: 7, z: 7, rot: 0 }));
    // the visitors look at b's room exactly as b left it
    for (const visitor of [a!, c!]) {
      expectOk(t.a.selectProfile(visitor));
      const card = sel.visitCard(t.s(), t.env(), b!)!;
      expect(card.room).toEqual(sel.roomState(t.s(), t.env(), b!));
      expect(card.room.placed.find(x => x.item === 'fu_plant')).toMatchObject({ x: 7, z: 7 });
      expect(card.stats.furniturePieces).toBe(5 + 5); // five indoor starters + the five different pieces of the welcome garden
      expect(expectOk(t.a.visitSibling(b!))).toEqual({ first: true });
      expect(expectOk(t.a.visitSibling(b!))).toEqual({ first: false });
    }
    // nothing of b's room changed; b got two notes
    expect(t.s().profiles[b!]!.world.room.placed.find(x => x.item === 'fu_plant')).toMatchObject({ x: 7, z: 7 });
    expect(t.s().profiles[b!]!.mailbox.filter(l => l.title === '¡Tuviste visita!').map(l => l.from.id).sort()).toEqual([a!, c!].sort());
    // b visits a and c
    expectOk(t.a.selectProfile(b!));
    for (const owner of [a!, c!]) expect(expectOk(t.a.visitSibling(owner)).first).toBe(true);
    expect(t.a.visitSibling(b!)).toEqual({ ok: false, error: 'not_allowed' });

    // the visit Aventura, when a day offers it, is done by a visit
    let found = false;
    for (let d = 0; d < 30 && !found; d++) {
      moveDays(t.clock, 1, 9);
      expectOk(t.a.tick());
      for (const pid of [a!, b!, c!]) {
        const q = sel.questLog(t.s(), t.env(), pid)!.island.find(x => x.template === 'q_home_visit');
        if (!q) continue;
        found = true;
        expectOk(t.a.selectProfile(pid));
        expectOk(t.a.visitSibling(pid === a ? b! : a!));
        expect(sel.questLog(t.s(), t.env(), pid)!.island.find(x => x.template === 'q_home_visit')!.status).toBe('done');
        break;
      }
    }
    expect(found).toBe(true);
    for (const pid of [a!, b!, c!]) JSON.stringify(allSelectors(t.game, pid));
  });
});
