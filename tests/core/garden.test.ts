/**
 * Mi jardín rules (core/home.ts, core/room.ts, save/) with the real catalogs: the welcome garden for
 * new players and older saves, the copies shared between the room and the garden, placement errors in
 * both directions, move/turn/store by uid, growth with the house, saves from before the garden,
 * fences and grounds, Tito's and Castor's garden shelves, badges, trays and the visit card.
 */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { CONFIG } from '../../src/core/config';
import { createHarness, localMs, prof, type Harness } from './fixtures';
import type { PlacedFurniture, SaveFile } from '../../src/core/types';
import * as sel from '../../src/core/selectors';
import * as home from '../../src/core/home';
import { ensureDay, islandEvent, pickIslandQuests } from '../../src/core/quests';
import { buyItem } from '../../src/core/shop';
import { grantReward } from '../../src/core/economy';
import { canPlace, normalizeRoom } from '../../src/core/room';
import { GARDEN_STARTER_FLAG, ROOM_STARTER_FLAG } from '../../src/core/save/defaults';
import { gardenSizeFor } from '../../src/core/common';
import { migrate, normalizeStoredRoom } from '../../src/core/save/migrations';
import { buildVisitCard } from '../../src/core/siblings';
import releaseJson from '../fixtures/save-release-1.json';

const data = CATALOGS;
const env = (h: Harness) => ({ data: h.data, day: h.ctx().day });
const make = (profiles = 1, now = localMs(2026, 12, 20, 10)) => createHarness({ data, profiles, now });
const STARTER_GARDEN = data.starterGarden!;
const GARDEN_IDS = [...new Set(STARTER_GARDEN)];
const sizes = CONFIG.garden.sizes;

const give = (h: Harness, items: Record<string, number>, i = 0) =>
  h.run((s, ctx) => grantReward(s, ctx, h.pid(i), { items: Object.entries(items).map(([item, qty]) => ({ item, qty })) }, 'other'));

/** An older-save player: no welcome garden yet (and none of its pieces owned). */
function asNoGardenPlayer(s: SaveFile, pid: string): void {
  const p = s.profiles[pid];
  for (const id of GARDEN_IDS) delete p.inventory[id];
  p.world.garden = { size: 10, wall: null, floor: null, placed: [], outdoor: true };
  delete p.world.flags[GARDEN_STARTER_FLAG];
}

const gardenLetters = (h: Harness, i = 0) => prof(h, i).mailbox.filter(l => l.title === '¡Tienes un jardín!');
const garden = (h: Harness, i = 0) => prof(h, i).world.garden;

describe('the welcome garden', () => {
  it('a new player owns the seven starter pieces (three paths) and they stand as the catalog says', () => {
    const h = make();
    const p = prof(h);
    expect(STARTER_GARDEN.filter(id => id === 'ga_path_stone')).toHaveLength(3);
    for (const id of GARDEN_IDS) expect(p.inventory[id]).toBe(STARTER_GARDEN.filter(x => x === id).length);
    expect(p.world.garden).toMatchObject({ size: sizes[0], wall: null, floor: null, outdoor: true });
    expect(p.world.garden.placed.map(x => ({ item: x.item, x: x.x, z: x.z, rot: x.rot })))
      .toEqual(data.starterGardenSpots!.map(x => ({ item: x.item, x: x.x, z: x.z, rot: x.rot })));
    expect(new Set(p.world.garden.placed.map(x => x.uid)).size).toBe(7);
    expect(p.world.flags[GARDEN_STARTER_FLAG]).toBe(true);
    expect(normalizeRoom(p.world.garden, data.items).removed).toEqual([]);
    // not "nuevo", no letter, and not in the house
    for (const id of GARDEN_IDS) expect(p.fresh).not.toContain(id);
    expect(gardenLetters(h)).toEqual([]);
    expect(p.world.room.placed.some(x => data.items[x.item]!.furniture!.outdoor)).toBe(false);
    // uids are unique across both places
    const all = [...p.world.room.placed, ...p.world.garden.placed].map(x => x.uid);
    expect(new Set(all).size).toBe(all.length);
    expect(sel.room(h.save, env(h), h.pid(), 'garden')!.tray.filter(t => t.outdoor).every(t => t.free === 0 && t.placed >= 1)).toBe(true);
  });

  it('a player from an older save gets it once, with a letter from Castor, and it is never given again', () => {
    const h = make();
    h.run(s => asNoGardenPlayer(s, h.pid()));
    h.advanceDays(1);
    h.run((s, ctx) => ensureDay(s, ctx, h.pid()));
    const p = prof(h);
    for (const id of GARDEN_IDS) expect(p.inventory[id]).toBe(STARTER_GARDEN.filter(x => x === id).length);
    expect(p.world.garden.placed).toHaveLength(7);
    const letters = gardenLetters(h);
    expect(letters).toHaveLength(1);
    expect(letters[0]!.from.name).toBe('Castor');
    expect(letters[0]!.body).toBe('Junto a tu casita hay un jardín solo para ti. Te dejé un manzano, una banca, tulipanes, un farol y un caminito. Entra a tu casita y toca "Jardín". ¡Con cariño, Castor!');
    h.run((s, ctx) => ensureDay(s, ctx, h.pid()));
    h.run((s, ctx) => home.storeAllFurniture(s, ctx, h.pid(), 'garden'));
    h.advanceDays(1);
    h.run((s, ctx) => ensureDay(s, ctx, h.pid()));
    expect(garden(h).placed).toEqual([]);
    expect(prof(h).inventory.ga_tree).toBe(1);
    expect(prof(h).inventory.ga_path_stone).toBe(3);
    expect(gardenLetters(h)).toHaveLength(1);
  });

  it('never duplicates a starter piece that is owned and free, and never touches a garden that has pieces', () => {
    const h = make(2);
    h.run(s => {
      asNoGardenPlayer(s, h.pid(0));
      s.profiles[h.pid(0)].inventory.ga_tree = 2; // bought two trees before
      s.profiles[h.pid(0)].inventory.ga_bench = 1; // and one is already free
      asNoGardenPlayer(s, h.pid(1));
      s.profiles[h.pid(1)].inventory.ga_sunflowers = 1;
      s.profiles[h.pid(1)].world.garden.placed = [{ uid: 'mine', item: 'ga_sunflowers', x: 3, z: 3, rot: 0 }];
    });
    h.advanceDays(1);
    h.run((s, ctx) => { ensureDay(s, ctx, h.pid(0)); ensureDay(s, ctx, h.pid(1)); });
    const a = prof(h, 0), b = prof(h, 1);
    expect(a.inventory.ga_tree).toBe(2);
    expect(a.inventory.ga_bench).toBe(1);
    expect(a.world.garden.placed.filter(x => x.item === 'ga_tree')).toHaveLength(1);
    expect(a.world.garden.placed).toHaveLength(7);
    expect(b.world.garden.placed).toEqual([{ uid: 'mine', item: 'ga_sunflowers', x: 3, z: 3, rot: 0 }]);
    for (const id of GARDEN_IDS) expect(b.inventory[id]).toBeUndefined();
    expect(b.world.flags[GARDEN_STARTER_FLAG]).toBe(true);
    expect(gardenLetters(h, 1)).toEqual([]);
  });

  it('a starter piece owned but standing in the house is given again for the garden (copies are shared)', () => {
    const h = make();
    h.run(s => asNoGardenPlayer(s, h.pid()));
    // an indoor-capable piece is not in the list, so stage it: the house holds the only path stone
    h.run((s, ctx) => {
      s.profiles[h.pid()].inventory.ga_path_stone = 1;
      expect(canPlace(s.profiles[h.pid()].world.room, ctx.data.items, { item: 'ga_path_stone', x: 0, z: 0, rot: 0 })).toEqual({ ok: false, error: 'outdoor' });
    });
    h.advanceDays(1);
    h.run((s, ctx) => ensureDay(s, ctx, h.pid()));
    expect(prof(h).inventory.ga_path_stone).toBe(3);
    expect(garden(h).placed.filter(x => x.item === 'ga_path_stone')).toHaveLength(3);
  });
});

describe('placing in both places', () => {
  it('outdoor pieces do not go in the house and wall pieces do not go in the garden, with kind texts', () => {
    const h = make();
    const pid = h.pid();
    give(h, { ga_swing: 1, fu_clock: 1 });
    expect(h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'ga_swing'))).toEqual({ ok: false, error: 'not_allowed' });
    expect(h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'ga_swing', { x: 4, z: 4, rot: 0 }))).toEqual({ ok: false, error: 'not_allowed' });
    expect(sel.placeCheck(h.save, env(h), pid, 'ga_swing', { x: 4, z: 4, rot: 0 })).toEqual({ ok: false, error: 'outdoor', text: 'Eso va en tu jardín.' });
    expect(h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'fu_clock', { x: 4, z: 0, rot: 0, wall: 0 }, 'garden'))).toEqual({ ok: false, error: 'not_allowed' });
    expect(h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'fu_clock', undefined, 'garden'))).toEqual({ ok: false, error: 'not_allowed' });
    expect(sel.placeCheck(h.save, env(h), pid, 'fu_clock', { x: 4, z: 0, rot: 0, wall: 0 }, undefined, 'garden'))
      .toEqual({ ok: false, error: 'indoor', text: 'Eso se cuelga en una pared de tu casita.' });
    expect(home.placeErrorCode('outdoor')).toBe('not_allowed');
    expect(home.placeErrorCode('indoor')).toBe('not_allowed');
    expect(home.PLACE_ERROR_TEXT.full).toBe('Ya no cabe nada más. Guarda algo primero.');
    // the swing goes to the garden, anywhere free, by hand or by tap
    expect(sel.placeCheck(h.save, env(h), pid, 'ga_swing', { x: 6, z: 6, rot: 0 }, undefined, 'garden')).toEqual({ ok: true });
    const swing = h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'ga_swing', undefined, 'garden'));
    expect(swing).toMatchObject({ ok: true, value: { item: 'ga_swing' } });
    expect(prof(h).fresh).not.toContain('ga_swing');
    expect(garden(h).placed).toHaveLength(8);
    // garden cells: the doorway of the house is cells 4..5 of wall 1 and stays free of floor pieces
    expect(sel.placeCheck(h.save, env(h), pid, 'ga_bench', { x: 0, z: 4, rot: 0 }, undefined, 'garden')).toMatchObject({ ok: false });
    expect(sel.placeCheck(h.save, env(h), pid, 'ga_swing', { x: 9, z: 9, rot: 0 }, undefined, 'garden')).toMatchObject({ ok: false, error: 'out_of_room' });
    expect(sel.placeCheck(h.save, env(h), pid, 'ga_swing', { x: 6, z: 6, rot: 0 }, undefined, 'nowhere' as never)).toMatchObject({ ok: false });
  });

  it('a bad `where` is invalid everywhere', () => {
    const h = make();
    const pid = h.pid();
    give(h, { fu_books: 1 });
    const bad = 'cellar' as never;
    expect(h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'fu_books', undefined, bad))).toEqual({ ok: false, error: 'invalid' });
    expect(h.run((s, ctx) => home.storeAllFurniture(s, ctx, pid, bad))).toEqual({ ok: false, error: 'invalid' });
    expect(h.run((s, ctx) => home.setRoomStyle(s, ctx, pid, { wall: null }, bad))).toEqual({ ok: false, error: 'invalid' });
    expect(prof(h).world.garden.placed).toHaveLength(7);
    expect(prof(h).world.room.placed).toHaveLength(5);
  });

  it('indoor floor, rug and small pieces may stand in the garden, and one owner count covers both places', () => {
    const h = make();
    const pid = h.pid();
    // the starter rug stands in the house: no free copy for the garden
    expect(sel.freeFurniture(h.save, pid, 'fu_rug_round')).toBe(0);
    expect(h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'fu_rug_round', undefined, 'garden'))).toEqual({ ok: false, error: 'not_owned' });
    give(h, { fu_rug_round: 1, fu_stool: 0 });
    expect(sel.freeFurniture(h.save, pid, 'fu_rug_round')).toBe(1);
    const rug = h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'fu_rug_round', { x: 6, z: 6, rot: 0 }, 'garden'));
    expect(rug.ok).toBe(true);
    expect(prof(h).inventory.fu_rug_round).toBe(2);
    expect(sel.freeFurniture(h.save, pid, 'fu_rug_round')).toBe(0);
    expect(h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'fu_rug_round'))).toEqual({ ok: false, error: 'not_owned' });
    // the trays of both places tell where the copies are
    const houseTray = sel.room(h.save, env(h), pid)!.tray.find(t => t.item === 'fu_rug_round')!;
    const gardenTray = sel.room(h.save, env(h), pid, 'garden')!.tray.find(t => t.item === 'fu_rug_round')!;
    expect(houseTray).toMatchObject({ owned: 2, placed: 1, elsewhere: 1, free: 0, outdoor: false });
    expect(gardenTray).toMatchObject({ owned: 2, placed: 1, elsewhere: 1, free: 0, outdoor: false });
    const bag = sel.inventory(h.save, env(h), pid).furniture.find(f => f.item === 'fu_rug_round')!;
    expect(bag).toMatchObject({ qty: 2, placed: 2, free: 0, outdoor: false });
    // the uid never repeats across places
    const uids = [...prof(h).world.room.placed, ...prof(h).world.garden.placed].map(x => x.uid);
    expect(new Set(uids).size).toBe(uids.length);
    // store the garden's copy: free again for either place
    h.run((s, ctx) => home.storeFurniture(s, ctx, pid, rug.ok ? rug.value.uid : ''));
    expect(sel.freeFurniture(h.save, pid, 'fu_rug_round')).toBe(1);
  });

  it('a full garden says limit_reached (the garden has its own most)', () => {
    const h = make();
    const pid = h.pid();
    give(h, { ga_path_brick: CONFIG.garden.maxPlaced });
    h.run(s => {
      const g = s.profiles[pid].world.garden;
      g.size = 18;
      let n = g.placed.length;
      for (let z = 0; z < 18 && n < CONFIG.garden.maxPlaced; z++) {
        for (let x = 0; x + 1 < 18 && n < CONFIG.garden.maxPlaced; x += 2) {
          if (canPlace(g, data.items, { item: 'ga_path_brick', x, z, rot: 0 }).ok) { g.placed.push({ uid: `b${n}`, item: 'ga_path_brick', x, z, rot: 0 }); n++; }
        }
      }
      expect(n).toBe(CONFIG.garden.maxPlaced);
      s.profiles[pid].inventory.ga_path_brick = n;
    });
    give(h, { ga_snail: 1 });
    expect(h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'ga_snail', undefined, 'garden'))).toEqual({ ok: false, error: 'limit_reached' });
    expect(sel.room(h.save, env(h), pid, 'garden')).toMatchObject({ count: CONFIG.garden.maxPlaced, max: CONFIG.garden.maxPlaced });
    // the house still has room
    expect(sel.room(h.save, env(h), pid)!.max).toBe(CONFIG.room.maxPlaced);
  });
});

describe('moving, turning and storing by uid', () => {
  it('find the piece in either place', () => {
    const h = make();
    const pid = h.pid();
    const tree = garden(h).placed.find(x => x.item === 'ga_tree')!;
    const bed = prof(h).world.room.placed.find(x => x.item === 'fu_bed')!;
    // move in the garden (a new cell; z and rot default to its own)
    const moved = h.run((s, ctx) => home.moveFurniture(s, ctx, pid, tree.uid, { x: 5, z: 6 }));
    expect(moved).toMatchObject({ ok: true, value: { uid: tree.uid, x: 5, z: 6, rot: 0 } });
    expect(garden(h).placed.find(x => x.uid === tree.uid)).toMatchObject({ x: 5, z: 6 });
    // blocked / outside: stays put
    expect(h.run((s, ctx) => home.moveFurniture(s, ctx, pid, tree.uid, { x: 9, z: 9 }))).toEqual({ ok: false, error: 'not_allowed' });
    expect(garden(h).placed.find(x => x.uid === tree.uid)).toMatchObject({ x: 5, z: 6 });
    // an outdoor piece cannot be dragged into... its own place only: the house moves keep the house rules
    expect(h.run((s, ctx) => home.moveFurniture(s, ctx, pid, bed.uid, { x: 5, z: 4 }))).toMatchObject({ ok: true });
    expect(prof(h).world.room.placed.find(x => x.uid === bed.uid)).toMatchObject({ x: 5, z: 4 });
    // turn: the bench is 2×1, turning in the open garden works; a wall piece in the house does not turn
    const bench = garden(h).placed.find(x => x.item === 'ga_bench')!;
    expect(h.run((s, ctx) => home.turnFurniture(s, ctx, pid, bench.uid))).toMatchObject({ ok: true, value: { rot: 1 } });
    give(h, { fu_clock: 1 });
    const clock = h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'fu_clock'));
    expect(clock.ok).toBe(true);
    expect(h.run((s, ctx) => home.turnFurniture(s, ctx, pid, clock.ok ? clock.value.uid : ''))).toEqual({ ok: false, error: 'not_allowed' });
    // the garden's door is where the garden says: a floor piece cannot cover its doorway cells
    const feats = sel.room(h.save, env(h), pid, 'garden')!.features;
    expect(feats).toMatchObject({ door: { wall: 1, from: CONFIG.garden.doorFrom }, window: { from: 0, to: 0 } });
    expect(h.run((s, ctx) => home.moveFurniture(s, ctx, pid, bench.uid, { x: 0, z: CONFIG.garden.doorFrom }))).toEqual({ ok: false, error: 'not_allowed' });
    // store by uid, in either place; unknown uid
    expect(h.run((s, ctx) => home.storeFurniture(s, ctx, pid, tree.uid))).toMatchObject({ ok: true, value: { uid: tree.uid } });
    expect(h.run((s, ctx) => home.storeFurniture(s, ctx, pid, tree.uid))).toEqual({ ok: false, error: 'not_found' });
    expect(h.run((s, ctx) => home.storeFurniture(s, ctx, pid, bed.uid))).toMatchObject({ ok: true });
    expect(h.run((s, ctx) => home.moveFurniture(s, ctx, pid, 'nope', { x: 1 }))).toEqual({ ok: false, error: 'not_found' });
    expect(garden(h).placed.some(x => x.uid === tree.uid)).toBe(false);
    expect(prof(h).inventory.ga_tree).toBe(1);
    expect(sel.freeFurniture(h.save, pid, 'ga_tree')).toBe(1);
  });

  it('Guardar todo is per place and loses nothing', () => {
    const h = make();
    const pid = h.pid();
    const inv = { ...prof(h).inventory };
    expect(h.run((s, ctx) => home.storeAllFurniture(s, ctx, pid, 'garden'))).toEqual({ ok: true, value: { stored: 7 } });
    expect(garden(h).placed).toEqual([]);
    expect(prof(h).world.room.placed).toHaveLength(5);
    expect(h.run((s, ctx) => home.storeAllFurniture(s, ctx, pid))).toEqual({ ok: true, value: { stored: 5 } });
    expect(prof(h).inventory).toEqual(inv);
    for (const id of GARDEN_IDS) expect(sel.freeFurniture(h.save, pid, id)).toBe(inv[id]);
  });
});

describe('the garden grows with the house', () => {
  it('Ampliar mi casita grows both places, the door never moves and nothing is lost', () => {
    const h = make();
    const pid = h.pid();
    const before = garden(h).placed.map(x => ({ ...x }));
    expect(sel.room(h.save, env(h), pid, 'garden')!.size).toBe(sizes[0]);
    for (let i = 0; i < CONFIG.room.sizes.length - 1; i++) {
      const exp = CONFIG.room.expansions[i]!;
      h.run(s => { s.profiles[pid].level = exp.level; s.profiles[pid].wallet.pearls = exp.pearls; });
      const r = h.run((s, ctx) => home.expandRoom(s, ctx, pid));
      expect(r).toMatchObject({ ok: true, value: { size: CONFIG.room.sizes[i + 1] } });
      expect(garden(h).size).toBe(sizes[i + 1]);
      expect(garden(h).outdoor).toBe(true);
      expect(garden(h).placed).toEqual(before);
      expect(sel.room(h.save, env(h), pid, 'garden')!.features.door).toEqual({ wall: 1, from: CONFIG.garden.doorFrom, to: CONFIG.garden.doorFrom + 2 });
      expect(sel.room(h.save, env(h), pid, 'garden')!.house).toBe(home.houseName(CONFIG.room.sizes[i + 1]!));
    }
    expect(garden(h).size).toBe(sizes[sizes.length - 1]);
  });

  it('`moved` and `stored` count both places; the garden itself never displaces a piece', () => {
    const h = make();
    const pid = h.pid();
    const exp = CONFIG.room.expansions[0]!;
    h.run(s => { s.profiles[pid].level = exp.level; s.profiles[pid].wallet.pearls = exp.pearls + 5; });
    // a clock beside the 8×8 window and a lamp at (0,7): the 10×10 window and doorway move onto them
    give(h, { fu_clock: 1, fu_lamp_floor: 1 });
    expect(h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'fu_clock', { x: 5, z: 0, rot: 0, wall: 0 })).ok).toBe(true);
    expect(h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'fu_lamp_floor', { x: 0, z: 7, rot: 0 })).ok).toBe(true);
    const gardenBefore = garden(h).placed.map(x => ({ ...x }));
    const r = h.run((s, ctx) => home.expandRoom(s, ctx, pid));
    expect(r).toEqual({ ok: true, value: { size: 10, spent: exp.pearls, moved: 2, stored: 0 } });
    expect(garden(h).placed).toEqual(gardenBefore);
    expect(garden(h).size).toBe(sizes[1]);
  });

  it('ensureDay gives an older save whose house is already bigger the matching garden', () => {
    const h = make();
    const pid = h.pid();
    h.run(s => { s.profiles[pid].world.room.size = 14; });
    expect(garden(h).size).toBe(sizes[0]);
    h.run((s, ctx) => ensureDay(s, ctx, pid));
    expect(garden(h).size).toBe(gardenSizeFor(14));
    expect(garden(h).size).toBe(sizes[3]);
    expect(garden(h).placed).toHaveLength(7);
    // a cheap no-op afterwards: the same object
    const same = garden(h);
    h.run((s, ctx) => ensureDay(s, ctx, pid));
    expect(garden(h)).toEqual(same);
  });
});

describe('saves from before the garden', () => {
  const fresh = (): Record<string, any> => JSON.parse(JSON.stringify(releaseJson));
  const asV6 = (): Record<string, any> => {
    const raw = fresh();
    raw.v = 6;
    for (const p of Object.values(raw.profiles) as any[]) delete p.world.garden;
    return raw;
  };

  it('a version-6 save without a garden keeps every piece and every copy and gets an empty garden of the right size', () => {
    const raw = asV6();
    const out = migrate(raw, 1_000)!;
    expect(out).not.toBeNull();
    for (const id of raw.order as string[]) {
      const src = raw.profiles[id];
      const p = out.profiles[id]!;
      expect(p.inventory).toEqual(src.inventory);
      expect(p.world.room.placed).toEqual(src.world.room.placed);
      expect(p.world.room.outdoor).toBeUndefined();
      expect(p.world.garden).toEqual({ size: gardenSizeFor(p.world.room.size), wall: null, floor: null, placed: [], outdoor: true });
    }
  });

  it('a bigger house gets the matching garden', () => {
    const raw = asV6();
    const first = raw.order[0] as string;
    raw.profiles[first].world.room.size = 14;
    const out = migrate(raw, 1_000)!;
    expect(out.profiles[first]!.world.garden.size).toBe(sizes[3]);
  });

  it('a broken garden becomes an empty one; a stray `outdoor` never stays in the house room', () => {
    for (const bad of [null, 7, 'x', [], { size: 'big', placed: 'no' }]) {
      const raw = fresh();
      const first = raw.order[0] as string;
      raw.profiles[first].world.garden = bad;
      raw.profiles[first].world.room.outdoor = true;
      const p = migrate(raw, 1_000)!.profiles[first]!;
      expect(p.world.room.outdoor, JSON.stringify(bad)).toBeUndefined();
      expect(p.world.garden.outdoor).toBe(true);
      expect(sizes).toContain(p.world.garden.size);
      expect(p.world.garden.placed).toEqual([]);
      expect(p.world.garden.wall).toBeNull();
    }
  });

  it('a present garden gets the same tolerant cleaning as the room', () => {
    const raw = fresh();
    const first = raw.order[0] as string;
    const room = raw.profiles[first].world.room;
    const houseUid = room.placed[0]?.uid ?? 'h1';
    raw.profiles[first].world.garden = {
      size: 12, wall: 'fe_rosa', floor: 7,
      placed: [
        { uid: 'g1', item: 'ga_tree', x: 1.4, z: 2, rot: 9 },
        { uid: 'g1', item: 'ga_bench', x: 5, z: 5, rot: 0 }, // repeated uid inside the garden: dropped
        { item: 'ga_bench', x: 5, z: 5 },                      // no uid: dropped
        { uid: 'g2', item: 'ga_bench', x: 5, z: 5, rot: 1 },
        { uid: houseUid, item: 'ga_swing', x: 8, z: 8, rot: 0 }, // shares a uid with a house piece but is another piece: kept
      ],
      outdoor: false,
    };
    const p = migrate(raw, 1_000)!.profiles[first]!;
    expect(p.world.garden).toMatchObject({ size: 12, wall: 'fe_rosa', floor: null, outdoor: true });
    expect(p.world.garden.placed.map(x => x.item)).toEqual(['ga_tree', 'ga_bench', 'ga_swing']);
    expect(p.world.garden.placed[0]).toEqual({ uid: 'g1', item: 'ga_tree', x: 1, z: 2, rot: 0 });
    const uids = [...p.world.room.placed, ...p.world.garden.placed].map(x => x.uid);
    expect(new Set(uids).size).toBe(uids.length);
    expect(p.world.garden.placed[2]!.uid).not.toBe(houseUid);
  });

  it('a garden piece that repeats a house piece exactly is the same piece twice and is dropped', () => {
    const raw = fresh();
    const first = raw.order[0] as string;
    const room = raw.profiles[first].world.room;
    room.placed = [{ uid: 'same', item: 'fu_rug_round', x: 2, z: 2, rot: 0 }];
    raw.profiles[first].world.garden = { size: 10, wall: null, floor: null, outdoor: true, placed: [{ uid: 'same', item: 'fu_rug_round', x: 2, z: 2, rot: 0 }] };
    const p = migrate(raw, 1_000)!.profiles[first]!;
    expect(p.world.garden.placed).toEqual([]);
    expect(p.world.room.placed).toHaveLength(1);
  });

  it('a piece that cannot stand anywhere simply counts as free (its copy stays owned)', () => {
    const h = make();
    const pid = h.pid();
    h.run(s => {
      const g = s.profiles[pid].world.garden;
      g.placed.push({ uid: 'gone', item: 'ga_gone', x: 1, z: 1, rot: 0 }); // deleted item
      g.placed.push({ uid: 'off', item: 'ga_swing', x: 9, z: 9, rot: 0 }); // does not fit
      s.profiles[pid].inventory.ga_swing = 1;
      s.profiles[pid].inventory.ga_gone = 1;
    });
    const view = home.roomView(prof(h), h.ctx(), 'garden');
    expect(view.placed).toHaveLength(7);
    // the next action stores the cleaned garden (any action does); the unfit piece is then simply free
    h.run((s, ctx) => home.storeFurniture(s, ctx, pid, 'nope'));
    expect(garden(h).placed).toHaveLength(7);
    expect(sel.freeFurniture(h.save, pid, 'ga_swing')).toBe(1);
    h.run((s, ctx) => home.storeAllFurniture(s, ctx, pid, 'garden'));
    expect(prof(h).inventory.ga_gone).toBe(1);
    expect(prof(h).inventory.ga_swing).toBe(1);
    expect(garden(h).placed).toEqual([]);
  });

  it('normalizeStoredRoom: garden sizes for the garden, room sizes for the room', () => {
    expect(normalizeStoredRoom({ size: 12 }, true).size).toBe(12);
    expect(normalizeStoredRoom({ size: 8 }, true).size).toBe(sizes[0]);
    expect(normalizeStoredRoom({ size: 18, outdoor: true }).outdoor).toBeUndefined();
    expect(normalizeStoredRoom({ size: 8 }, true).outdoor).toBe(true);
  });

  it('the whole save loads and plays on: ensureDay gives each player the welcome garden and one letter', () => {
    const out = migrate(asV6(), 1_000)!;
    const h = createHarness({ data, now: localMs(2026, 12, 20, 10) });
    h.save = out;
    for (const id of out.order) h.run((s, ctx) => { ensureDay(s, ctx, id); ensureDay(s, ctx, id); });
    for (const id of out.order) {
      const p = h.save.profiles[id]!;
      expect(p.world.garden.placed).toHaveLength(7);
      expect(p.mailbox.filter(l => l.title === '¡Tienes un jardín!')).toHaveLength(1);
      expect(p.world.garden.size).toBe(gardenSizeFor(p.world.room.size));
    }
  });
});

describe('fences and grounds', () => {
  it('the garden has its own wall and floor: owned fences and grounds, or null for the plain default', () => {
    const h = make();
    const pid = h.pid();
    expect(h.run((s, ctx) => home.setRoomStyle(s, ctx, pid, { wall: 'fe_rosa' }, 'garden'))).toEqual({ ok: false, error: 'not_owned' });
    expect(h.run((s, ctx) => home.setRoomStyle(s, ctx, pid, { wall: 'rw_nubes' }, 'garden'))).toEqual({ ok: false, error: 'invalid' });
    expect(h.run((s, ctx) => home.setRoomStyle(s, ctx, pid, { floor: 'fe_rosa' }, 'garden'))).toEqual({ ok: false, error: 'invalid' });
    expect(h.run((s, ctx) => home.setRoomStyle(s, ctx, pid, { wall: 'gr_trebol' }, 'garden'))).toEqual({ ok: false, error: 'invalid' });
    // and the house does not take them
    expect(h.run((s, ctx) => home.setRoomStyle(s, ctx, pid, { wall: 'fe_rosa' }))).toEqual({ ok: false, error: 'invalid' });
    give(h, { fe_rosa: 1, gr_trebol: 1 });
    expect(prof(h).fresh).toContain('fe_rosa');
    expect(h.run((s, ctx) => home.setRoomStyle(s, ctx, pid, { wall: 'fe_rosa', floor: 'gr_trebol' }, 'garden')))
      .toEqual({ ok: true, value: { wall: 'fe_rosa', floor: 'gr_trebol' } });
    expect(prof(h).fresh).not.toContain('fe_rosa');
    expect(prof(h).world.room).toMatchObject({ wall: null, floor: null });
    expect(h.run((s, ctx) => home.setRoomStyle(s, ctx, pid, { wall: null }, 'garden'))).toEqual({ ok: true, value: { wall: null, floor: 'gr_trebol' } });
    const r = sel.room(h.save, env(h), pid, 'garden')!;
    expect(r.walls.map(w => [w.item, w.on])).toEqual([[null, true], ['fe_rosa', false]]);
    expect(r.floors.map(w => [w.item, w.on])).toEqual([[null, false], ['gr_trebol', true]]);
    expect(r.walls[0]!.name).toBe('Cerquita blanca');
    expect(r.floors[0]!.name).toBe('Pasto');
    expect(sel.PLAIN_STYLE_NAME).toMatchObject({ fence: 'Cerquita blanca', ground: 'Pasto' });
    expect(r.floors[1]).toMatchObject({ pattern: 'clover', owned: true });
    // the house's lists never show them
    expect(sel.room(h.save, env(h), pid)!.walls.map(w => w.item)).toEqual([null]);
    expect(sel.inventory(h.save, env(h), pid).styles.map(x => [x.item, x.on]).sort()).toEqual([['fe_rosa', false], ['gr_trebol', true]]);
    expect(sel.roomState(h.save, env(h), pid, 'garden')).toMatchObject({ outdoor: true, floor: 'gr_trebol' });
    expect(sel.roomState(h.save, env(h), pid)!.outdoor).toBeUndefined();
  });

  it('error texts read well for fences and grounds', () => {
    expect(sel.errorText('not_owned', 'setRoomStyle')).toBe('Todavía no lo tienes.');
    expect(sel.errorText('invalid', 'setRoomStyle')).toBe('Eso no va ahí.');
    expect(sel.errorText('limit_reached', 'placeFurniture')).toBe('Ya no cabe nada más. Guarda algo primero.');
  });
});

describe("Tito's garden shelf and Castor's fences", () => {
  it('Tito furniture is indoor only; the garden shelf is outdoor only, by level, and everything can be bought', () => {
    const h = make();
    const pid = h.pid();
    for (let d = 0; d < 20; d++) {
      const ctx = { data, day: `2027-02-${String(1 + d).padStart(2, '0')}` };
      const rot = home.furnitureRotation(ctx);
      for (const x of [...rot.seasonal, ...rot.regular]) expect(x.furniture!.outdoor, x.id).toBeUndefined();
      const grot = home.gardenRotation(ctx);
      for (const x of [...grot.seasonal, ...grot.regular]) expect(x.furniture!.outdoor, x.id).toBe(true);
    }
    expect(home.gardenRotation(env(h)).regular.length).toBeGreaterThan(CONFIG.garden.shopSize);
    for (const e of sel.furnitureStock(h.save, env(h), pid)) expect(data.items[e.item]!.furniture!.outdoor).toBeUndefined();
    const stock = sel.gardenStock(h.save, env(h), pid);
    expect(stock).toHaveLength(CONFIG.garden.shopSize);
    for (const e of stock) {
      const d = data.items[e.item]!;
      expect(d.furniture!.outdoor, e.item).toBe(true);
      expect(d.minLevel ?? 1, e.item).toBeLessThanOrEqual(1);
      expect(e.canBuy || !e.affordable, e.item).toBe(true);
    }
    // the same for every player on a day; level 1 has no tier above 1 on the shelf
    expect(home.gardenShopStock(h.save, h.ctx(), pid).map(x => x.item)).toEqual(stock.map(x => x.item));
    // buy a piece twice (garden pieces can be bought again); the second copy is free for the tray
    h.run(s => { s.profiles[pid].wallet.pearls = 5000; });
    const item = stock[0]!.item;
    expect(h.run((s, ctx) => buyItem(s, ctx, pid, item))).toMatchObject({ ok: true });
    expect(h.run((s, ctx) => buyItem(s, ctx, pid, item))).toMatchObject({ ok: true });
    expect(prof(h).inventory[item]).toBe((data.starterGarden!.filter(x => x === item).length) + 2);
    // a piece that is not on today's shelves is not for sale
    expect(h.run((s, ctx) => buyItem(s, ctx, pid, 'ga_kiosk'))).toEqual({ ok: false, error: 'not_found' });
  });

  it('a new tier is on the garden shelf the day it opens ("lo nuevo primero")', () => {
    const h = make();
    const pid = h.pid();
    h.run(s => { s.profiles[pid].level = 6; });
    const stock = sel.gardenStock(h.save, env(h), pid);
    expect(stock).toHaveLength(CONFIG.garden.shopSize);
    expect(stock.some(e => e.newTier)).toBe(true);
    for (const e of stock) expect(data.items[e.item]!.minLevel ?? 1).toBeLessThanOrEqual(6);
    const styles = sel.gardenStyleStock(h.save, env(h), pid);
    expect(styles).toHaveLength(CONFIG.garden.styleShopSize);
    expect(styles.some(e => e.newTier)).toBe(true);
  });

  it("Castor's fences and grounds: owned once, level-filtered, the wallpapers stay separate", () => {
    const h = make();
    const pid = h.pid();
    const rot = home.gardenStyleRotation(env(h));
    expect(rot.every(d => d.kind === 'fence' || d.kind === 'ground')).toBe(true);
    for (const d of home.styleRotation(env(h))) expect(['wall', 'floor']).toContain(d.kind);
    const styles = sel.gardenStyleStock(h.save, env(h), pid);
    expect(styles.length).toBe(CONFIG.garden.styleShopSize);
    expect(sel.styleStock(h.save, env(h), pid).every(e => ['wall', 'floor'].includes(e.kind))).toBe(true);
    h.run(s => { s.profiles[pid].wallet.pearls = 5000; });
    const item = styles[0]!.item;
    expect(h.run((s, ctx) => buyItem(s, ctx, pid, item))).toMatchObject({ ok: true });
    expect(h.run((s, ctx) => buyItem(s, ctx, pid, item))).toEqual({ ok: false, error: 'already_done' });
    expect(h.run((s, ctx) => buyItem(s, ctx, pid, item, 2))).toEqual({ ok: false, error: 'already_done' });
    expect(sel.gardenStyleStock(h.save, env(h), pid).find(e => e.item === item)).toMatchObject({ owned: 1, canBuy: false });
    expect(prof(h).fresh).toContain(item);
  });
});

describe('badges, trays and the bag', () => {
  it('room counts unseen indoor things, garden unseen outdoor ones; both stay in bag', () => {
    const h = make();
    const pid = h.pid();
    expect(sel.badges(h.save, env(h), pid)).toMatchObject({ room: 0, garden: 0, bag: 0 });
    give(h, { fu_sofa: 1, rw_nubes: 1, ga_swing: 1, fe_rosa: 1, gr_trebol: 1, ga_snail: 1, fu_rug_wave: 1 });
    const b = sel.badges(h.save, env(h), pid)!;
    expect(b.garden).toBe(4 - 0);
    expect(b.room).toBe(prof(h).fresh.filter(id => ['fu_sofa', 'rw_nubes', 'fu_rug_wave'].includes(id)).length);
    expect(b.bag).toBe(b.room + b.garden);
    // looking at them (placing, styling) clears them
    h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'ga_swing', undefined, 'garden'));
    h.run((s, ctx) => home.setRoomStyle(s, ctx, pid, { wall: 'fe_rosa' }, 'garden'));
    expect(sel.badges(h.save, env(h), pid)!.garden).toBe(2);
  });

  it('the house tray leaves outdoor pieces out; the garden tray leaves wall pieces out and puts outdoor ones first', () => {
    const h = make();
    const pid = h.pid();
    give(h, { fu_clock: 1, fu_sofa: 1, ga_swing: 1, fu_rug_wave: 1 });
    const house = sel.room(h.save, env(h), pid)!;
    expect(house.where).toBe('house');
    expect(house.tray.some(t => t.outdoor)).toBe(false);
    expect(house.tray.some(t => t.item === 'ga_swing')).toBe(false);
    expect(house.tray.some(t => t.item === 'fu_clock')).toBe(true);
    const gr = sel.room(h.save, env(h), pid, 'garden')!;
    expect(gr.where).toBe('garden');
    expect(gr.size).toBe(sizes[0]);
    expect(gr.max).toBe(CONFIG.garden.maxPlaced);
    expect(gr.tray.some(t => t.kind === 'wallhang')).toBe(false);
    expect(gr.tray.some(t => t.item === 'fu_clock')).toBe(false);
    const firstIndoor = gr.tray.findIndex(t => !t.outdoor);
    expect(firstIndoor).toBeGreaterThan(0);
    expect(gr.tray.slice(0, firstIndoor).every(t => t.outdoor)).toBe(true);
    expect(gr.tray.slice(firstIndoor).every(t => !t.outdoor)).toBe(true);
    expect(gr.tray.find(t => t.item === 'fu_sofa')).toMatchObject({ owned: 1, placed: 0, elsewhere: 0, free: 1, outdoor: false });
    expect(gr.placed.every(x => x.outdoor)).toBe(true);
    expect(gr.placed.find(x => x.item === 'ga_lamp')).toMatchObject({ glow: true, name: 'Farol de Jardín', outdoor: true });
    expect(house.placed.every(x => !x.outdoor)).toBe(true);
    // the window is only a house thing
    expect(gr.features.window.from).toBe(gr.features.window.to);
    expect(house.features.window.to).toBeGreaterThan(house.features.window.from);
    // the expansion is about the house, from either place
    expect(gr.expansion).toEqual(house.expansion);
    expect(gr.house).toBe(house.house);
    expect(sel.room(h.save, env(h), 'ghost', 'garden')).toBeNull();
  });

  it('the Mochila lists the garden pieces with `outdoor`, counts both places in `placed`', () => {
    const h = make();
    const pid = h.pid();
    const bag = sel.inventory(h.save, env(h), pid);
    expect(bag.furniture.filter(f => f.outdoor).map(f => f.item).sort()).toEqual([...GARDEN_IDS].sort());
    expect(bag.furniture.find(f => f.item === 'ga_path_stone')).toMatchObject({ qty: 3, placed: 3, free: 0, outdoor: true });
    expect(bag.other.some(x => x.kind === 'furniture')).toBe(false);
  });
});

describe('visiting', () => {
  it('the visit card carries the garden, and counts pieces standing in either place', () => {
    const h = make(2);
    const [a, b] = [h.pid(0), h.pid(1)];
    h.run(s => {
      // a piece standing in the garden that is no longer in the inventory still counts
      s.profiles[b].world.garden.placed.push({ uid: 'extra', item: 'ga_sunflowers', x: 6, z: 6, rot: 0 });
    });
    const card = sel.visitCard(h.save, env(h), b)!;
    expect(card.garden).toEqual(sel.roomState(h.save, env(h), b, 'garden'));
    expect(card.garden.outdoor).toBe(true);
    expect(card.garden.placed).toHaveLength(8);
    expect(card.stats.furniturePieces).toBe(5 + 5 + 1);
    expect(JSON.parse(JSON.stringify(card))).toEqual(card);
    expect(buildVisitCard(h.save, h.ctx(), a)!.garden.placed).toHaveLength(7);
  });
});

describe('Aventuras', () => {
  it('"decorate" is done by placing a piece in the garden too', () => {
    const h = make(2);
    const pid = h.pid(0);
    // a player whose only furniture is for the garden can still be asked to decorate
    const solo = make();
    solo.run(s => { s.profiles[solo.pid()].inventory = { ga_swing: 1 }; });
    const offered = new Set<string>();
    for (let d = 0; d < 84; d++) { // 84 distinct days: the Aventura catalog keeps growing
      const day = `2027-0${1 + Math.floor(d / 28)}-${String(1 + (d % 28)).padStart(2, '0')}`;
      for (const q of pickIslandQuests(solo.ctx(), prof(solo), day, [], 0, { siblings: false })) offered.add(q.template);
    }
    expect(offered.has('q_home_decorate')).toBe(true);
    h.run((s, ctx) => {
      const p = s.profiles[pid];
      const t = ctx.data.questTemplates.find(x => x.id === 'q_home_decorate')!;
      p.day.quests = p.day.quests.filter(q => q.kind !== 'island');
      p.day.quests.push({
        id: `${ctx.day}:island:${t.id}`, day: ctx.day, kind: 'island', title: t.title, icon: t.icon, status: 'open',
        reward: { pearls: 10, xp: 12 }, order: 9, template: t.id, island: t.island, goal: t.goal, progress: 0, target: 1,
      });
    });
    expect(sel.questLog(h.save, env(h), pid)!.island.map(q => q.status)).toEqual(['open']);
    const tree = garden(h).placed.find(x => x.item === 'ga_tree')!;
    h.run((s, ctx) => home.storeFurniture(s, ctx, pid, tree.uid));
    expect(sel.questLog(h.save, env(h), pid)!.island.map(q => q.status)).toEqual(['open']);
    h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'ga_tree', undefined, 'garden'));
    expect(sel.questLog(h.save, env(h), pid)!.island.map(q => q.status)).toEqual(['done']);
    void islandEvent;
  });
});

describe('PlacedFurniture uids', () => {
  it('stay unique across both places over many placements', () => {
    const h = make();
    const pid = h.pid();
    give(h, { fu_books: 6, ga_snail: 6 });
    const all: PlacedFurniture[] = [];
    for (let i = 0; i < 6; i++) {
      h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'fu_books'));
      h.run((s, ctx) => home.placeFurniture(s, ctx, pid, 'ga_snail', undefined, 'garden'));
    }
    all.push(...prof(h).world.room.placed, ...prof(h).world.garden.placed);
    expect(new Set(all.map(x => x.uid)).size).toBe(all.length);
    expect(ROOM_STARTER_FLAG).toBe('roomStarter');
    expect(GARDEN_STARTER_FLAG).toBe('gardenStarter');
  });
});
