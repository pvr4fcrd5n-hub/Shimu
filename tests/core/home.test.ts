/**
 * Mi casita rules (core/home.ts) with the real catalogs: the starter room for new and old players,
 * Decorar (place, move, turn, store), wallpaper and floor, Ampliar mi casita, Tito's Muebles and
 * Castor's styles, furniture in gift boxes and furniture sets, the room Aventuras and the selectors
 * the Decorar screen reads.
 */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { CONFIG } from '../../src/core/config';
import { createHarness, localMs, prof, type Harness } from './fixtures';
import type { SaveFile } from '../../src/core/types';
import * as sel from '../../src/core/selectors';
import * as home from '../../src/core/home';
import { ensureDay, islandEvent, pickIslandQuests } from '../../src/core/quests';
import { buyItem } from '../../src/core/shop';
import { boxPool, rollBox } from '../../src/core/boxes';
import { claimCollection } from '../../src/core/wardrobe';
import { grantReward } from '../../src/core/economy';
import { canPlace, normalizeRoom } from '../../src/core/room';
import { ROOM_STARTER_FLAG } from '../../src/core/save/defaults';
import { setFlag } from '../../src/core/world';
import { visitSibling } from '../../src/core/siblings';

const data = CATALOGS;
const env = (h: Harness) => ({ data: h.data, day: h.ctx().day });
const make = (profiles = 1, now = localMs(2026, 12, 20, 10)) => createHarness({ data, profiles, now });
const STARTER = data.starterFurniture!;

/** Give the active test player items directly (as a reward). */
const give = (h: Harness, items: Record<string, number>, i = 0) =>
  h.run((s, ctx) => grantReward(s, ctx, h.pid(i), { items: Object.entries(items).map(([item, qty]) => ({ item, qty })) }, 'other'));

/** Make an older-save player: no starter furniture and no flag. */
function asOldPlayer(s: SaveFile, pid: string): void {
  const p = s.profiles[pid];
  for (const id of STARTER) delete p.inventory[id];
  p.world.room = { size: 8, wall: null, floor: null, placed: [] };
  delete p.world.flags[ROOM_STARTER_FLAG];
}

describe('the starter room', () => {
  it('a new player owns the five starter pieces and they stand as the catalog says', () => {
    const h = make();
    const p = prof(h);
    expect(STARTER).toHaveLength(5);
    for (const id of STARTER) expect(p.inventory[id]).toBe(1);
    expect(p.world.room.placed.map(x => ({ item: x.item, x: x.x, z: x.z, rot: x.rot }))).toEqual(data.starterRoom!.map(x => ({ item: x.item, x: x.x, z: x.z, rot: x.rot })));
    expect(new Set(p.world.room.placed.map(x => x.uid)).size).toBe(5);
    expect(p.world.flags[ROOM_STARTER_FLAG]).toBe(true);
    expect(normalizeRoom(p.world.room, data.items).removed).toEqual([]);
    // not "nuevo" and no letter: it is simply their room
    for (const id of STARTER) expect(p.fresh).not.toContain(id);
    expect(p.mailbox.filter(l => l.from.name === 'Castor')).toEqual([]);
    const r = sel.room(h.save, env(h), h.pid())!;
    expect(r.tray.every(t => t.free === 0 && t.placed === 1)).toBe(true);
  });

  it('a player from an older save gets the same welcome once, with a letter from Castor', () => {
    const h = make();
    h.run((s) => asOldPlayer(s, h.pid()));
    h.advanceDays(1);
    h.run((s, ctx) => ensureDay(s, ctx, h.pid()));
    const p = prof(h);
    for (const id of STARTER) expect(p.inventory[id]).toBe(1);
    expect(p.world.room.placed).toHaveLength(5);
    const letters = p.mailbox.filter(l => l.from.name === 'Castor');
    expect(letters).toHaveLength(1);
    expect(letters[0]!.title).toBe('¡Muebles para tu casita!');
    // never twice: the same day, the next day, a store-all and a new day
    h.run((s, ctx) => ensureDay(s, ctx, h.pid()));
    h.run((s, ctx) => home.storeAllFurniture(s, ctx, h.pid()));
    h.advanceDays(1);
    h.run((s, ctx) => ensureDay(s, ctx, h.pid()));
    expect(prof(h).world.room.placed).toEqual([]);
    for (const id of STARTER) expect(prof(h).inventory[id]).toBe(1);
    expect(prof(h).mailbox.filter(l => l.from.name === 'Castor')).toHaveLength(1);
  });

  it('never duplicates a starter piece the player already owns, and never touches a room that has pieces', () => {
    const h = make(2);
    h.run(s => {
      asOldPlayer(s, h.pid(0));
      s.profiles[h.pid(0)].inventory.fu_bed = 2; // bought two beds before
      asOldPlayer(s, h.pid(1));
      s.profiles[h.pid(1)].inventory.fu_sofa = 1;
      s.profiles[h.pid(1)].world.room.placed = [{ uid: 'mine', item: 'fu_sofa', x: 3, z: 3, rot: 0 }];
    });
    h.advanceDays(1);
    h.run((s, ctx) => { ensureDay(s, ctx, h.pid(0)); ensureDay(s, ctx, h.pid(1)); });
    const a = prof(h, 0), b = prof(h, 1);
    expect(a.inventory.fu_bed).toBe(2);
    expect(a.world.room.placed.filter(x => x.item === 'fu_bed')).toHaveLength(1);
    expect(b.world.room.placed).toEqual([{ uid: 'mine', item: 'fu_sofa', x: 3, z: 3, rot: 0 }]);
    for (const id of STARTER) expect(b.inventory[id]).toBeUndefined();
    expect(b.world.flags[ROOM_STARTER_FLAG]).toBe(true);
    // the flag is the game's own: the app cannot clear it
    h.run((s, ctx) => { s.activeProfile = h.pid(1); expect(setFlag(s, ctx, h.pid(1), ROOM_STARTER_FLAG, null)).toEqual({ ok: false, error: 'not_allowed' }); });
  });
});

describe('Decorar', () => {
  it('places an owned free copy, at a spot or the nearest free one, and refuses what does not fit', () => {
    const h = make();
    const pid = h.pid();
    expect(h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'fu_bed'))).toEqual({ ok: false, error: 'not_owned' });
    expect(h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'f_apple'))).toEqual({ ok: false, error: 'invalid' });
    give(h, { fu_bed: 1, fu_clock: 1, fu_books: 1, fu_sofa: 1 });
    expect(prof(h).fresh).toContain('fu_clock');
    // the doorway (0,5)-(0,6) of an 8×8 room stays free of floor pieces
    expect(h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'fu_sofa', { x: 0, z: 4, rot: 0 }))).toEqual({ ok: false, error: 'not_allowed' });
    expect(sel.placeCheck(h.save, env(h), pid, 'fu_sofa', { x: 0, z: 4, rot: 0 })).toEqual({ ok: false, error: 'door', text: home.PLACE_ERROR_TEXT.door });
    expect(sel.placeCheck(h.save, env(h), pid, 'fu_clock', { x: 3, z: 0, rot: 0, wall: 0 })).toMatchObject({ ok: false, error: 'window' });
    expect(sel.placeCheck(h.save, env(h), pid, 'fu_sofa', { x: 0, z: 0, rot: 0 })).toMatchObject({ ok: false, error: 'blocked' });
    expect(sel.placeCheck(h.save, env(h), pid, 'fu_sofa', { x: 7, z: 7, rot: 0 })).toMatchObject({ ok: false, error: 'out_of_room' });
    // an explicit spot
    const clock = h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'fu_clock', { x: 0, z: 0, rot: 0, wall: 1 }));
    expect(clock).toMatchObject({ ok: true, value: { item: 'fu_clock', x: 0, z: 0, rot: 0, wall: 1 } });
    expect(prof(h).fresh).not.toContain('fu_clock');
    // no spot = the free spot nearest the middle
    const bed = h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'fu_bed'));
    expect(bed.ok).toBe(true);
    expect(canPlace({ ...prof(h).world.room, placed: prof(h).world.room.placed.filter(x => bed.ok && x.uid !== bed.value.uid) }, data.items, bed.ok ? bed.value : (null as never)).ok).toBe(true);
    // the copies: two beds owned, two standing → no more
    expect(prof(h).inventory.fu_bed).toBe(2);
    expect(sel.freeFurniture(h.save, pid, 'fu_bed')).toBe(0);
    expect(h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'fu_bed'))).toEqual({ ok: false, error: 'not_owned' });
    // a small thing on top of the starter table
    expect(h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'fu_books', { x: 7, z: 1, rot: 0 })).ok).toBe(true);
    expect(prof(h).stats.furniturePlaced).toBe(3);
  });

  it('a full room says limit_reached', () => {
    const h = make();
    const pid = h.pid();
    give(h, { fu_books: CONFIG.room.maxPlaced });
    h.run(s => {
      const room = s.profiles[pid].world.room;
      room.size = 12;
      let n = room.placed.length;
      for (let z = 0; z < 12 && n < CONFIG.room.maxPlaced; z++) {
        for (let x = 0; x < 12 && n < CONFIG.room.maxPlaced; x++) {
          const at = { item: 'fu_books', x, z, rot: 0 as const };
          if (canPlace(room, data.items, at).ok) { room.placed.push({ uid: `b${n}`, ...at }); n++; }
        }
      }
    });
    expect(prof(h).world.room.placed).toHaveLength(CONFIG.room.maxPlaced);
    give(h, { fu_clock: 1 });
    expect(h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'fu_clock'))).toEqual({ ok: false, error: 'limit_reached' });
    expect(sel.room(h.save, env(h), pid)).toMatchObject({ count: CONFIG.room.maxPlaced, max: CONFIG.room.maxPlaced });
  });

  it('moves and turns a piece; a piece that does not fit stays where it was', () => {
    const h = make();
    const pid = h.pid();
    const lamp = prof(h).world.room.placed.find(x => x.item === 'fu_lamp_floor')!;
    expect(h.run((s, ctx) => home.moveFurniture(s, ctx, pid, lamp.uid, { x: 3, z: 6 }))).toMatchObject({ ok: true, value: { uid: lamp.uid, x: 3, z: 6, rot: 0 } });
    expect(h.run((s, ctx) => home.moveFurniture(s, ctx, pid, lamp.uid, { x: 0, z: 0 }))).toEqual({ ok: false, error: 'not_allowed' });
    expect(prof(h).world.room.placed.find(x => x.uid === lamp.uid)).toMatchObject({ x: 3, z: 6 });
    expect(h.run((s, ctx) => home.moveFurniture(s, ctx, pid, 'ghost', { x: 1, z: 1 }))).toEqual({ ok: false, error: 'not_found' });
    expect(h.run((s, ctx) => home.moveFurniture(s, ctx, pid, lamp.uid, { x: 1.5, z: 1 }))).toEqual({ ok: false, error: 'invalid' });
    // the uid and the place in the list stay
    const order = prof(h).world.room.placed.map(x => x.uid);
    // turning the bed (2×3) in its corner: sideways fits there (3×2 at 0,0 is free? no: the lamp moved away, so yes)
    const bed = prof(h).world.room.placed.find(x => x.item === 'fu_bed')!;
    const t1 = h.run((s, ctx) => home.turnFurniture(s, ctx, pid, bed.uid));
    expect(t1).toMatchObject({ ok: true, value: { rot: 1 } });
    expect(prof(h).world.room.placed.map(x => x.uid)).toEqual(order);
    // a long piece that cannot turn sideways where it stands turns around instead
    give(h, { fu_bookshelf: 1 });
    const shelf = h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'fu_bookshelf', { x: 6, z: 7, rot: 0 }));
    expect(shelf.ok).toBe(true);
    const turned = h.run((s, ctx) => home.turnFurniture(s, ctx, pid, shelf.ok ? shelf.value.uid : ''));
    expect(turned).toMatchObject({ ok: true, value: { x: 6, z: 7, rot: 2 } });
    // wall pieces do not turn; they move along and between the walls
    give(h, { fu_poster_rainbow: 1 });
    const poster = h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'fu_poster_rainbow', { x: 0, z: 0, rot: 0, wall: 0 }));
    const puid = poster.ok ? poster.value.uid : '';
    expect(h.run((s, ctx) => home.turnFurniture(s, ctx, pid, puid))).toEqual({ ok: false, error: 'not_allowed' });
    expect(h.run((s, ctx) => home.moveFurniture(s, ctx, pid, puid, { x: 1 }))).toMatchObject({ ok: true, value: { x: 1, z: 0, rot: 0, wall: 0 } });
    expect(h.run((s, ctx) => home.moveFurniture(s, ctx, pid, puid, { x: 1, wall: 1 }))).toMatchObject({ ok: true, value: { x: 1, wall: 1 } });
    expect(h.run((s, ctx) => home.moveFurniture(s, ctx, pid, puid, { x: 3, wall: 0 }))).toEqual({ ok: false, error: 'not_allowed' }); // the window
  });

  it('Guardar puts pieces back in the Mochila: nothing is ever lost', () => {
    const h = make();
    const pid = h.pid();
    const inv = { ...prof(h).inventory };
    const plant = prof(h).world.room.placed.find(x => x.item === 'fu_plant')!;
    expect(h.run((s, ctx) => home.storeFurniture(s, ctx, pid, plant.uid))).toEqual({ ok: true, value: plant });
    expect(h.run((s, ctx) => home.storeFurniture(s, ctx, pid, plant.uid))).toEqual({ ok: false, error: 'not_found' });
    expect(sel.freeFurniture(h.save, pid, 'fu_plant')).toBe(1);
    expect(h.run((s, ctx) => home.storeAllFurniture(s, ctx, pid))).toEqual({ ok: true, value: { stored: 4 } });
    expect(prof(h).world.room.placed).toEqual([]);
    expect(prof(h).inventory).toEqual(inv);
    const bag = sel.inventory(h.save, env(h), pid);
    // the welcome garden's pieces stand in the garden (not in this room) and stay put
    expect(bag.furniture.filter(f => !f.outdoor).map(f => [f.item, f.qty, f.placed, f.free]).sort()).toEqual(STARTER.map(id => [id, 1, 0, 1]).sort());
    expect(bag.other.some(x => x.kind === 'furniture')).toBe(false);
  });

  it('wallpaper and floor: owned ones, or null for the plain default', () => {
    const h = make();
    const pid = h.pid();
    expect(h.run((s, ctx) => home.setRoomStyle(s, ctx, pid, { wall: 'rw_nubes' }))).toEqual({ ok: false, error: 'not_owned' });
    expect(h.run((s, ctx) => home.setRoomStyle(s, ctx, pid, { wall: 'rf_duela' }))).toEqual({ ok: false, error: 'invalid' });
    expect(h.run((s, ctx) => home.setRoomStyle(s, ctx, pid, { floor: 'fu_bed' }))).toEqual({ ok: false, error: 'invalid' });
    give(h, { rw_nubes: 1, rf_duela: 1 });
    expect(h.run((s, ctx) => home.setRoomStyle(s, ctx, pid, { wall: 'rw_nubes', floor: 'rf_duela' }))).toEqual({ ok: true, value: { wall: 'rw_nubes', floor: 'rf_duela' } });
    expect(prof(h).fresh).not.toContain('rw_nubes');
    expect(h.run((s, ctx) => home.setRoomStyle(s, ctx, pid, { wall: null }))).toEqual({ ok: true, value: { wall: null, floor: 'rf_duela' } });
    const r = sel.room(h.save, env(h), pid)!;
    expect(r.walls.map(w => [w.item, w.on])).toEqual([[null, true], ['rw_nubes', false]]);
    expect(r.walls[0]!.name).toBe(sel.PLAIN_STYLE_NAME.wall);
    expect(r.floors.map(w => [w.item, w.on])).toEqual([[null, false], ['rf_duela', true]]);
    expect(r.floors[1]).toMatchObject({ pattern: 'planks', owned: true });
    expect(sel.inventory(h.save, env(h), pid).styles.map(x => [x.item, x.on]).sort()).toEqual([['rf_duela', true], ['rw_nubes', false]]);
  });
});

describe('Ampliar mi casita', () => {
  it('needs the level and the pearls, grows anchored at the back corner and keeps every piece', () => {
    const h = make();
    const pid = h.pid();
    const [first, second] = CONFIG.room.expansions;
    expect(sel.room(h.save, env(h), pid)!.expansion).toEqual({ next: 10, pearls: first!.pearls, level: first!.level, levelOk: false, canAfford: false, can: false, name: 'Casita amplia' });
    expect(h.run((s, ctx) => home.expandRoom(s, ctx, pid))).toEqual({ ok: false, error: 'locked' });
    h.run(s => { s.profiles[pid].level = first!.level; });
    expect(h.run((s, ctx) => home.expandRoom(s, ctx, pid))).toEqual({ ok: false, error: 'not_enough_pearls' });
    // a clock beside the 8×8 window and a lamp at (0,7): the 10×10 window and doorway move onto them
    give(h, { fu_clock: 1, fu_lamp_floor: 1 });
    const clock = h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'fu_clock', { x: 5, z: 0, rot: 0, wall: 0 }));
    const lamp = h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'fu_lamp_floor', { x: 0, z: 7, rot: 0 }));
    expect(clock.ok && lamp.ok).toBe(true);
    const before = prof(h).world.room.placed.filter(x => x.item !== 'fu_clock' && !(x.item === 'fu_lamp_floor' && x.z === 7));
    h.run(s => { s.profiles[pid].wallet.pearls = first!.pearls + 5; });
    h.clearEvents();
    const r = h.run((s, ctx) => home.expandRoom(s, ctx, pid));
    expect(r).toEqual({ ok: true, value: { size: 10, spent: first!.pearls, moved: 2, stored: 0 } });
    expect(h.eventsOf('room_expanded')).toEqual([{ type: 'room_expanded', profile: pid, size: 10 }]);
    const room = prof(h).world.room;
    expect(room.size).toBe(10);
    expect(prof(h).wallet.pearls).toBe(5);
    for (const x of before) expect(room.placed).toContainEqual(x);
    expect(room.placed).toHaveLength(before.length + 2);
    expect(normalizeRoom(room, data.items).removed).toEqual([]);
    // the second upgrade (the other two are tested below)
    expect(sel.room(h.save, env(h), pid)!.expansion).toMatchObject({ next: 12, pearls: second!.pearls, level: second!.level, levelOk: false });
    h.run(s => { s.profiles[pid].level = second!.level; s.profiles[pid].wallet.pearls = second!.pearls; });
    expect(h.run((s, ctx) => home.expandRoom(s, ctx, pid))).toMatchObject({ ok: true, value: { size: 12 } });
    expect(sel.room(h.save, env(h), pid)!.expansion).toMatchObject({ next: 14, name: 'Casa grande' });
    expect(prof(h).stats.roomExpansions).toBe(2);
  });

  it('the two big upgrades: 12 → 14 at level 12 for 2000 pearls, 14 → 16 at level 17 for 4000, then already_done', () => {
    const h = make();
    const pid = h.pid();
    const [, , third, fourth] = CONFIG.room.expansions;
    expect([third, fourth]).toEqual([{ pearls: 2000, level: 12 }, { pearls: 4000, level: 17 }]);
    h.run(s => { s.profiles[pid].world.room.size = 12; s.profiles[pid].wallet.pearls = 10000; s.profiles[pid].level = 11; });
    give(h, { fu_clock: 1, fu_lamp_floor: 1 });
    expect(h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'fu_lamp_floor', { x: 3, z: 3, rot: 0 })).ok).toBe(true);
    const before = prof(h).world.room.placed.map(x => ({ ...x }));
    expect(h.run((s, ctx) => home.expandRoom(s, ctx, pid))).toEqual({ ok: false, error: 'locked' });
    h.run(s => { s.profiles[pid].level = 12; });
    expect(h.run((s, ctx) => home.expandRoom(s, ctx, pid))).toMatchObject({ ok: true, value: { size: 14, spent: 2000 } });
    expect(prof(h).world.room.size).toBe(14);
    expect(prof(h).wallet.pearls).toBe(8000);
    for (const x of before) expect(prof(h).world.room.placed).toContainEqual(x);
    h.run(s => { s.profiles[pid].level = 16; });
    expect(h.run((s, ctx) => home.expandRoom(s, ctx, pid))).toEqual({ ok: false, error: 'locked' });
    h.run(s => { s.profiles[pid].level = 17; });
    expect(h.run((s, ctx) => home.expandRoom(s, ctx, pid))).toMatchObject({ ok: true, value: { size: 16, spent: 4000 } });
    expect(prof(h).world.room.size).toBe(16);
    expect(prof(h).wallet.pearls).toBe(4000);
    for (const x of before) expect(prof(h).world.room.placed).toContainEqual(x);
    expect(h.run((s, ctx) => home.expandRoom(s, ctx, pid))).toEqual({ ok: false, error: 'already_done' });
    expect(sel.room(h.save, env(h), pid)!.expansion).toEqual({ next: null, pearls: 0, level: 0, levelOk: false, canAfford: false, can: false, name: null });
    expect(prof(h).stats.roomExpansions).toBe(2);
  });

  it('houseStage and houseName: one stage and one name per size, unknown sizes count as the size below', () => {
    expect(home.HOUSE_NAMES).toHaveLength(CONFIG.room.sizes.length);
    expect(CONFIG.room.expansions).toHaveLength(CONFIG.room.sizes.length - 1);
    const names = ['Casita', 'Casita amplia', 'Casa', 'Casa grande', 'Mansión'];
    expect([...home.HOUSE_NAMES]).toEqual(names);
    CONFIG.room.sizes.forEach((size, i) => {
      expect(home.houseStage(size)).toBe(i);
      expect(home.houseName(size)).toBe(names[i]);
    });
    expect([home.houseStage(11), home.houseName(11)]).toEqual([1, 'Casita amplia']);
    expect([home.houseStage(99), home.houseName(99)]).toEqual([4, 'Mansión']);
  });

  it('the room info names the house and the next one', () => {
    const h = make();
    const pid = h.pid();
    h.run(s => { s.profiles[pid].world.room.size = 14; });
    const at14 = sel.room(h.save, env(h), pid)!;
    expect(at14.house).toBe('Casa grande');
    expect(at14.expansion).toMatchObject({ next: 16, name: 'Mansión' });
    h.run(s => { s.profiles[pid].world.room.size = 16; });
    const at16 = sel.room(h.save, env(h), pid)!;
    expect(at16.house).toBe('Mansión');
    expect(at16.expansion).toMatchObject({ next: null, name: null });
  });

  it('houses(): stage 0 for an empty lot and a small house, 3 for a room of size 14', () => {
    const h = make(2);
    const [a, b] = [h.pid(0), h.pid(1)];
    h.run(s => { s.profiles[a].world.room.size = 14; });
    const list = sel.houses(h.save, env(h), b);
    expect(list.map(x => x.stage)).toEqual([3, 0, 0, 0]);
    expect(list[1]!.profile?.id).toBe(b);
    expect(list[2]!.profile).toBeNull();
  });
});

describe('Tito\'s Muebles and Castor\'s wallpapers and floors', () => {
  it('Muebles: 6 a day, the same rotation for everyone, by level, every seasonal piece first in season', () => {
    const h = make(2);
    const [a, b] = [h.pid(0), h.pid(1)];
    const stock = sel.furnitureStock(h.save, env(h), a);
    const seasonal = stock.filter(e => data.items[e.item]!.season);
    const regular = stock.filter(e => !data.items[e.item]!.season);
    expect(regular).toHaveLength(CONFIG.room.shopSize);
    expect(sel.furnitureStock(h.save, env(h), b)).toEqual(stock);
    for (const e of stock) {
      const d = data.items[e.item]!;
      expect(d.kind).toBe('furniture');
      expect(d.minLevel ?? 1).toBeLessThanOrEqual(1);
      expect(e.price).toBe(d.price);
    }
    // Dec 20 is fiesta season: every in-season piece this level allows comes first (at most 8)
    const allowed = data.itemList.filter(d => d.kind === 'furniture' && d.season && d.price && (d.minLevel ?? 1) <= 1);
    expect(seasonal.length).toBe(Math.min(allowed.length, CONFIG.room.shopSeasonMax));
    expect(seasonal.length).toBeGreaterThan(1);
    expect(stock.slice(0, seasonal.length)).toEqual(seasonal);
    // a higher level sees more of the rotation; out of season there are no seasonal pieces
    h.run(s => { s.profiles[b].level = 12; });
    expect(sel.furnitureStock(h.save, env(h), b)).not.toEqual(stock);
    const june = make(1, localMs(2027, 6, 10, 10));
    const js = sel.furnitureStock(june.save, env(june), june.pid());
    expect(js).toHaveLength(CONFIG.room.shopSize);
    expect(js.every(e => !data.items[e.item]!.season)).toBe(true);
    // another day, another rotation
    h.advanceDays(1);
    expect(sel.furnitureStock(h.save, env(h), a)).not.toEqual(stock);
  });

  it('furniture can be bought again; a wallpaper or floor only once', () => {
    const h = make();
    const pid = h.pid();
    h.run(s => { s.profiles[pid].wallet.pearls = 5000; });
    const piece = sel.furnitureStock(h.save, env(h), pid)[1]!;
    expect(h.run((s, ctx) => buyItem(s, ctx, pid, piece.item, 2))).toEqual({ ok: true, value: { spent: piece.price * 2 } });
    expect(h.run((s, ctx) => buyItem(s, ctx, pid, piece.item))).toEqual({ ok: true, value: { spent: piece.price } });
    expect(prof(h).inventory[piece.item]).toBe(3);
    expect(sel.furnitureStock(h.save, env(h), pid)[1]).toMatchObject({ owned: 3, canBuy: true });
    const styles = sel.styleStock(h.save, env(h), pid);
    expect(styles).toHaveLength(CONFIG.room.styleShopSize);
    expect(styles.every(e => ['wall', 'floor'].includes(data.items[e.item]!.kind))).toBe(true);
    expect(sel.styleStock(h.save, env(h), pid)).toEqual(styles); // stable
    const st = styles[0]!;
    expect(h.run((s, ctx) => buyItem(s, ctx, pid, st.item, 2))).toEqual({ ok: false, error: 'already_done' });
    expect(h.run((s, ctx) => buyItem(s, ctx, pid, st.item)).ok).toBe(true);
    expect(h.run((s, ctx) => buyItem(s, ctx, pid, st.item))).toEqual({ ok: false, error: 'already_done' });
    expect(sel.styleStock(h.save, env(h), pid)[0]).toMatchObject({ owned: 1, canBuy: false });
    // not in today's stock
    const notToday = data.itemList.find(d => d.kind === 'furniture' && d.price && !sel.furnitureStock(h.save, env(h), pid).some(e => e.item === d.id))!;
    expect(h.run((s, ctx) => buyItem(s, ctx, pid, notToday.id))).toEqual({ ok: false, error: 'not_found' });
    expect(sel.errorText('already_done', 'buy')).toBe('¡Ya lo tienes! Escoge otra cosa.');
  });

  it('services: Tito offers Tiendita and Muebles; Castor Ampliar mi casita and Papel tapiz y pisos', () => {
    const h = make();
    const pid = h.pid();
    expect(sel.npcServices(h.save, env(h), pid, 'tito')).toEqual([
      { id: 'shop', label: 'Tiendita', available: true }, { id: 'furniture', label: 'Muebles', available: true },
    ]);
    expect(sel.npcServices(h.save, env(h), pid, 'castor')).toEqual([
      { id: 'expand', label: 'Ampliar mi casita', available: true }, { id: 'styles', label: 'Papel tapiz y pisos', available: true },
    ]);
    expect(sel.npcServices(h.save, env(h), pid, 'brisa')).toEqual([{ id: 'balloon', label: 'Volar', available: true }]);
    expect(sel.npcServices(h.save, env(h), pid, 'tula').map(s => s.id)).toEqual(['library']);
    expect(sel.npcServices(h.save, env(h), pid, 'olita')).toEqual([]);
    expect(sel.npcServices(h.save, env(h), pid, 'ghost')).toEqual([]);
    h.run(s => { s.profiles[pid].world.room.size = 16; });
    expect(sel.npcServices(h.save, env(h), pid, 'castor')[0]).toMatchObject({ id: 'expand', available: false });
  });
});

describe('gift boxes and furniture sets', () => {
  it('the box pool holds outfit pieces and box furniture; furniture is "owned" with one copy', () => {
    const h = make();
    const pool = boxPool(h.ctx(), h.ctx().day);
    const furniture = pool.filter(d => d.kind === 'furniture');
    expect(furniture.length).toBeGreaterThan(50);
    expect(pool.filter(d => d.kind === 'outfit').length).toBeGreaterThan(50);
    expect(pool.length).toBeGreaterThanOrEqual(CONFIG.pacing.boxPoolMin);
    expect(furniture.every(d => d.sources.includes('box') && !d.season)).toBe(true);
    // owning every outfit piece and every furniture piece but one: boxes give that one
    const inv: Record<string, number> = {};
    for (const d of pool) inv[d.id] = 1;
    const last = furniture.find(d => d.rarity === 1)!;
    delete inv[last.id];
    const { loot } = rollBox(h.ctx(), 'small', inv, false, h.ctx().day);
    expect(loot.items).toEqual([{ item: last.id, qty: 1 }]);
    // and a standing copy counts as owned: nothing left → pearls
    inv[last.id] = 1;
    const all = rollBox(h.ctx(), 'small', inv, false, h.ctx().day).loot;
    expect(all.items).toEqual([]);
    expect(all.duplicatesConverted).toHaveLength(1);
  });

  it('a furniture set completes with pieces standing in the room and pays like any Colección', () => {
    const h = make();
    const pid = h.pid();
    const set = data.collections.find(c => c.id === 'col_room_bosque')!;
    const [lastPiece, ...rest] = [...set.pieces].reverse();
    give(h, Object.fromEntries(rest.map(id => [id, 1])));
    for (const id of rest) expect(h.run((s, ctx) => home.placeFurniture(s, ctx, pid, id)).ok).toBe(true);
    expect(sel.collections(h.save, env(h), pid).find(c => c.id === set.id)).toMatchObject({ kind: 'furniture', complete: false, owned: rest.length });
    h.clearEvents();
    give(h, { [lastPiece!]: 1 });
    expect(h.eventsOf('collection_complete')).toEqual([{ type: 'collection_complete', profile: pid, collection: set.id }]);
    const info = sel.collections(h.save, env(h), pid)[0]!;
    expect(info).toMatchObject({ id: set.id, kind: 'furniture', complete: true, claimable: true });
    const pearls = prof(h).wallet.pearls;
    expect(h.run((s, ctx) => claimCollection(s, ctx, pid, set.id))).toMatchObject({ ok: true });
    expect(prof(h).wallet.pearls).toBe(pearls + set.bonus.pearls!);
    expect(sel.collections(h.save, env(h), pid).find(c => c.id === 'col_room_nubes')!.kind).toBe('furniture');
    expect(sel.collections(h.save, env(h), pid).some(c => c.kind === 'outfit')).toBe(true);
  });
});

describe('room Aventuras', () => {
  const ids = (qs: { template: string }[]) => qs.map(q => q.template);

  it('"decorate" is offered to anyone with furniture and done by placing a piece; "visit_home" only with a sibling', () => {
    const solo = make();
    const two = make(2);
    const offered = (h: Harness, siblings: boolean) => {
      const out = new Set<string>();
      for (let d = 0; d < 84; d++) { // 84 distinct days: the Aventura catalog keeps growing
        const day = `2027-0${1 + Math.floor(d / 28)}-${String(1 + (d % 28)).padStart(2, '0')}`;
        for (const q of pickIslandQuests(h.ctx(), prof(h), day, [], 0, { siblings })) out.add(q.template);
      }
      return out;
    };
    expect(offered(solo, false).has('q_home_visit')).toBe(false);
    expect(offered(solo, false).has('q_home_decorate')).toBe(true);
    expect(offered(two, true).has('q_home_visit')).toBe(true);
    // without furniture there is nothing to decorate with
    solo.run(s => { s.profiles[solo.pid()].inventory = {}; });
    expect(offered(solo, false).has('q_home_decorate')).toBe(false);

    // progress: force the two quests into today's list
    const h = two;
    const pid = h.pid(0);
    h.run((s, ctx) => {
      const p = s.profiles[pid];
      const pick = (id: string) => ctx.data.questTemplates.find(t => t.id === id)!;
      p.day.quests = p.day.quests.filter(q => q.kind !== 'island');
      for (const t of [pick('q_home_decorate'), pick('q_home_visit')]) {
        p.day.quests.push({
          id: `${ctx.day}:island:${t.id}`, day: ctx.day, kind: 'island', title: t.title, icon: t.icon, status: 'open',
          reward: { pearls: 10, xp: 12 }, order: 9, template: t.id, island: t.island, goal: t.goal, progress: 0, target: 1,
        });
      }
    });
    expect(ids(sel.questLog(h.save, env(h), pid)!.island)).toEqual(['q_home_decorate', 'q_home_visit']);
    const plant = prof(h).world.room.placed.find(x => x.item === 'fu_plant')!;
    h.run((s, ctx) => home.storeFurniture(s, ctx, pid, plant.uid));
    h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'fu_plant'));
    expect(sel.questLog(h.save, env(h), pid)!.island.map(q => q.status)).toEqual(['done', 'open']);
    h.run((s, ctx) => { visitSibling(s, ctx, pid, h.pid(1)); islandEvent(s, ctx, pid, { type: 'visit_home', owner: h.pid(1) }); });
    expect(sel.questLog(h.save, env(h), pid)!.island.map(q => q.status)).toEqual(['done', 'done']);
  });
});

describe('selectors stay safe with odd saves', () => {
  it('unknown items, a deleted wallpaper and a bad size never break the room, the Mochila or the visit card', () => {
    const h = make(2);
    const [a, b] = [h.pid(0), h.pid(1)];
    h.run(s => {
      const room = s.profiles[b].world.room;
      room.wall = 'rw_gone';
      room.floor = 'fu_bed'; // not a floor item
      room.size = 9;
      room.placed.push({ uid: 'x1', item: 'fu_gone', x: 4, z: 4, rot: 0 });
      room.placed.push({ uid: 'x2', item: 'shell_gone', x: 1, z: 1, rot: 0 });
      s.profiles[b].inventory.fu_gone = 1;
      s.profiles[b].inventory.rw_gone = 1;
    });
    const r = sel.room(h.save, env(h), b)!;
    expect(r.size).toBe(8);
    expect(r.wall).toBeNull();
    expect(r.floor).toBeNull();
    expect(r.placed.map(x => x.item).sort()).toEqual([...STARTER].sort());
    expect(r.placed.every(x => typeof x.name === 'string' && x.model)).toBe(true);
    expect(sel.roomState(h.save, env(h), b)).toMatchObject({ size: 8, wall: null, floor: null });
    expect(sel.inventory(h.save, env(h), b).furniture.filter(f => !f.outdoor)).toHaveLength(5);
    const card = sel.visitCard(h.save, env(h), b)!;
    expect(card.room.placed).toHaveLength(5);
    expect(card.room).toEqual(sel.roomState(h.save, env(h), b));
    expect(card.stats.furniturePieces).toBe(5 + 5); // the five indoor starters and the five different pieces of the welcome garden
    expect(JSON.parse(JSON.stringify(card))).toEqual(card);
    expect(sel.room(h.save, env(h), 'ghost')).toBeNull();
    expect(sel.roomState(h.save, env(h), 'ghost')).toBeNull();
    // the next room action stores the cleaned room; the odd items stay in the Mochila
    h.run((s, ctx) => { s.activeProfile = b; home.storeAllFurniture(s, ctx, b); });
    expect(prof(h, 1).world.room).toEqual({ size: 8, wall: null, floor: null, placed: [] });
    expect(prof(h, 1).inventory.fu_gone).toBe(1);
    void a;
  });

  it('the room selector: pieces with what the 3D room needs, the tray, badges', () => {
    const h = make();
    const pid = h.pid();
    give(h, { fu_sofa: 2, fu_clock: 1, rw_nubes: 1 });
    const r = sel.room(h.save, env(h), pid)!;
    expect(r).toMatchObject({ size: 8, count: 5, max: CONFIG.room.maxPlaced, features: { door: { wall: 1, from: 5, to: 7 } } });
    expect(r.placed.find(x => x.item === 'fu_bed')).toMatchObject({ kind: 'floor', name: 'Cama Calientita', model: 'fu_bed', w: 2, d: 3, seat: true, top: null });
    expect(r.placed.find(x => x.item === 'fu_table')).toMatchObject({ top: 0.5 });
    expect(r.placed.find(x => x.item === 'fu_lamp_floor')).toMatchObject({ glow: true });
    expect(r.tray.map(t => t.kind)).toEqual([...r.tray.map(t => t.kind)].sort((x, y) => ['floor', 'rug', 'surface', 'wallhang'].indexOf(x) - ['floor', 'rug', 'surface', 'wallhang'].indexOf(y)));
    expect(r.tray[0]).toMatchObject({ item: 'fu_sofa', owned: 2, placed: 0, free: 2, fresh: true });
    expect(r.walls.map(w => w.item)).toEqual([null, 'rw_nubes']);
    const b = sel.badges(h.save, env(h), pid)!;
    expect(b.room).toBe(3);
    expect(b.bag).toBeGreaterThanOrEqual(3);
  });
});
