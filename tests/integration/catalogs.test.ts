/**
 * The real CATALOGS through every code path, at volume: 300 boxes, buying everything over a year
 * of rotations, every friend to 5 hearts, every team milestone, the whole fiesta, every seed, every
 * island, every parent tool — through `createGame`, with no errors and no broken invariants.
 */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { CONFIG } from '../../src/core/config';
import { createGame, createManualClock, type Game, type ManualClock } from '../../src/core/game';
import { xpForLevel } from '../../src/core/economy';
import * as sel from '../../src/core/selectors';
import type { BoxTier, ProfileId, RoomState, SaveFile } from '../../src/core/types';
import { canPlace, firstFreeSpot, freeCells, normalizeRoom, placePiece, roomFeatures, seats, surfaceHeight } from '../../src/core/room';
import { allSelectors, expectOk, islandSpawns, localMs, moveDays, PLOTS } from './helpers';

const data = CATALOGS;
const AV = { species: 'osito', fur: '#C68B59', belly: '#F6E3C8', accent: '#7A4A2A', eyes: 'oval' } as const;

function newGame(start: number): { game: Game; clock: ManualClock } {
  const clock = createManualClock(start);
  return { game: createGame({ storage: null, data, clock, scheduler: null, strict: true, seed: 'stress' }), clock };
}

function addKid(game: Game, name: string): ProfileId {
  return expectOk(game.actions.createProfile({ name, avatar: AV }));
}

const outfitsOwned = (s: SaveFile, pid: ProfileId) =>
  Object.entries(s.profiles[pid].inventory).filter(([id]) => data.items[id]?.kind === 'outfit');

function noBrokenInvariants(game: Game): void {
  const s = game.store.get();
  for (const pid of s.order) {
    const p = s.profiles[pid];
    expect(p.wallet.pearls).toBeGreaterThanOrEqual(0);
    for (const [id, n] of Object.entries(p.inventory)) {
      expect(data.items[id], `unknown item ${id}`).toBeDefined();
      expect(n).toBeGreaterThan(0);
      if (data.items[id].kind === 'outfit') expect(n).toBe(1);
    }
    for (const [slot, id] of Object.entries(p.outfit)) expect(data.items[id!].outfit!.slot).toBe(slot);
    JSON.stringify(allSelectors(game, pid, islandSpawns(data, 'shimu')));
  }
  expect(JSON.parse(JSON.stringify(s))).toEqual(s);
}

describe('real catalogs at volume', () => {
  it('opens 300 boxes: every box piece once, then pearls by rarity, never a duplicate', () => {
    const { game } = newGame(localMs(2026, 12, 20, 10));
    const pid = addKid(game, 'Cajas');
    const tiers: BoxTier[] = [];
    for (let i = 0; i < 100; i++) tiers.push('small', 'medium', 'big');
    expectOk(game.actions.devGrant({ boxes: tiers }));
    let converted = 0, rareGap = 0, maxRareGap = 0;
    const p = () => game.store.get().profiles[pid];
    while (p().boxes.length) {
      const loot = expectOk(game.actions.openBox(p().boxes[0].id));
      converted += loot.duplicatesConverted.length;
      const rare = loot.items.some(g => data.items[g.item].rarity >= 3);
      rareGap = rare ? 0 : rareGap + 1;
      if (loot.items.length) maxRareGap = Math.max(maxRareGap, rareGap);
    }
    const pool = data.itemList.filter(d => d.kind === 'outfit' && d.sources.includes('box'));
    const owned = new Set(outfitsOwned(game.store.get(), pid).map(([id]) => id));
    // in fiesta season every box piece (seasonal ones too) ends up owned exactly once
    expect(pool.every(d => owned.has(d.id))).toBe(true);
    expect(converted).toBeGreaterThan(0);
    expect(maxRareGap).toBeLessThanOrEqual(CONFIG.boxes.pityBoxes);
    expect(p().stats.boxesOpened).toBeGreaterThanOrEqual(300);
    noBrokenInvariants(game);
  });

  it('buys everything the Boutique and the Tiendita ever offer over a year of rotations', () => {
    const { game, clock } = newGame(localMs(2026, 3, 1, 10));
    const pid = addKid(game, 'Compras');
    expectOk(game.actions.devGrant({ xp: xpForLevel(CONFIG.levels.max) }));
    expect(game.store.get().profiles[pid].level).toBe(CONFIG.levels.max);
    const shopPool = data.itemList.filter(d => d.kind === 'outfit' && d.sources.includes('shop') && d.price && d.rarity <= 3);
    const tienditaSeen = new Set<string>();
    let days = 0, boutiqueDays = 0;
    while (days < 400) {
      expectOk(game.actions.tick());
      expectOk(game.actions.devGrant({ pearls: 3000 }));
      for (const e of sel.boutique(game.store.get(), game.env(), pid)) {
        expect(e.price).toBeGreaterThan(0);
        expect(e.rarity).toBeLessThanOrEqual(3);
        if (e.canBuy) expectOk(game.actions.buy(e.item), `buy ${e.item}`);
        else expect(game.actions.buy(e.item)).toEqual({ ok: false, error: 'already_done' });
      }
      for (const e of sel.rides(game.store.get(), game.env(), pid)) if (e.canBuy) { expectOk(game.actions.devGrant({ pearls: e.price })); expectOk(game.actions.buy(e.item), `buy ${e.item}`); } // "Para pasear", its own shelf
      for (const e of sel.tiendita(game.store.get(), game.env(), pid)) {
        expectOk(game.actions.buy(e.item, 2), `buy ${e.item}`);
        tienditaSeen.add(e.item);
      }
      days++;
      const owned = new Set(outfitsOwned(game.store.get(), pid).map(([id]) => id));
      if (!boutiqueDays && shopPool.every(d => owned.has(d.id))) boutiqueDays = days;
      if (shopPool.every(d => owned.has(d.id)) && tienditaSeen.size === data.tiendita.length) break;
      moveDays(clock, 1, 10);
    }
    console.log(`level 30, unlimited pearls: whole boutique (${shopPool.length} pieces) seen and bought in ${boutiqueDays} days; every Tiendita item (seasonal ones too) in ${days} days`);
    expect(boutiqueDays).toBeGreaterThan(0);
    expect(tienditaSeen.size).toBe(data.tiendita.length);
    expect(days).toBeLessThan(400);
    expect(game.actions.buy('o_reyes_crown')).toEqual({ ok: false, error: 'not_found' }); // never sold
    noBrokenInvariants(game);
  }, 30_000);

  it('every friend to 5 hearts: pieces, stickers, letters and dialogue beats', () => {
    const { game, clock } = newGame(localMs(2026, 12, 20, 10));
    const pid = addKid(game, 'Amistad');
    expectOk(game.actions.devGrant({ stars: 40 }));
    expect(game.store.get().profiles[pid].islands.unlocked).toEqual(['shimu', 'coral', 'bosque']);
    const kinds = new Set<string>();
    for (let d = 0; d < 12; d++) {
      for (const npc of data.npcList) {
        const talked = expectOk(game.actions.talk(npc.id));
        kinds.add(talked.kind);
        expect(talked.lines.length).toBeGreaterThan(0);
        const loved = npc.loves[d % npc.loves.length];
        expectOk(game.actions.devGrant({ items: [{ item: loved, qty: 1 }] }));
        const g = expectOk(game.actions.giveGift(npc.id, loved));
        expect(g.loved).toBe(true);
        expect(game.actions.giveGift(npc.id, loved)).toEqual({ ok: false, error: data.items[loved] ? 'not_owned' : 'not_found' });
      }
      moveDays(clock, 1, 10);
      expectOk(game.actions.tick());
    }
    const s = game.store.get();
    const p = s.profiles[pid];
    // in fiesta season the fiesta chats mix with the everyday ones
    expect([...kinds].sort()).toEqual(['daily', 'fiesta', 'first', 'level']);
    for (const npc of data.npcList) {
      const info = sel.friendInfo(s, game.env(), pid, npc.id)!;
      expect(info.hearts).toBe(5);
      expect(info.progress.max).toBe(true);
      expect([...info.knownLoves].sort()).toEqual([...npc.loves].sort());
      const gifts = data.friendGifts[npc.id];
      expect(p.inventory[gifts.piece1]).toBe(1);
      expect(p.inventory[gifts.piece2]).toBe(1);
      expect(p.album.stickers).toContain(data.stickers[`friend:${npc.id}`]);
      expect(p.mailbox.some(l => l.from.kind === 'npc' && l.from.id === npc.id)).toBe(true);
    }
    noBrokenInvariants(game);
  });

  it('every team milestone, claimed once by each twin, completes the lighthouse collection', () => {
    const { game } = newGame(localMs(2026, 12, 20, 10));
    const a = addKid(game, 'Uno');
    const b = addKid(game, 'Dos');
    expectOk(game.actions.devGrant({ stars: 800 }, a));
    expectOk(game.actions.devGrant({ stars: 800 }, b));
    for (const pid of [a, b]) {
      expectOk(game.actions.selectProfile(pid));
      const light = sel.lighthouse(game.store.get(), game.env(), pid);
      expect(light.glow).toBe(1);
      expect(light.next).toBeNull();
      expect(light.claimable).toEqual(CONFIG.team.milestones.map(m => m.id));
      for (const id of light.claimable) expectOk(game.actions.claimTeamMilestone(id));
      expect(game.actions.claimTeamMilestone('team500')).toEqual({ ok: false, error: 'already_done' });
      const p = game.store.get().profiles[pid];
      for (const piece of data.teamPieces) expect(p.inventory[piece]).toBe(1);
      expect(p.album.stickers).toContain(data.stickers.faro);
      expect(p.album.stickers).toContain(data.stickers.faro_oro);
      const team = sel.collections(game.store.get(), game.env(), pid).find(c => c.pieces.every(x => data.teamPieces.includes(x.item)))!;
      expect(team.claimable).toBe(true);
      expectOk(game.actions.claimCollection(team.id));
      while (game.store.get().profiles[pid].boxes.length) expectOk(game.actions.openBox(game.store.get().profiles[pid].boxes[0].id));
    }
    noBrokenInvariants(game);
  });

  it('the whole fiesta: 12 piñata hits pay the 4 pieces, the Rosca gives the crown once, then the season ends', () => {
    const { game, clock } = newGame(localMs(2026, 12, 16, 10));
    const pid = addKid(game, 'Fiesta');
    const pieces: string[] = [];
    for (let d = 0; d < 22; d++) { // Dec 16 → Jan 6
      const f = sel.fiesta(game.store.get(), game.env(), pid);
      expect(f.active).toBe(true);
      if (d < 12) {
        const r = expectOk(game.actions.hitPinata());
        expect(r.hit).toBe(d + 1);
        pieces.push(...r.items.filter(i => i !== data.candy));
        expect(game.actions.hitPinata()).toEqual({ ok: false, error: 'already_done' });
      }
      const bread = sel.rosca(game.store.get(), game.env(), pid)!;
      expect(bread.open).toBe(d >= 20);
      if (bread.open) expect(expectOk(game.actions.shareRosca({ tops: [], found: bread.lucky })).crown).toBe(d === 20);
      moveDays(clock, 1, 10);
    }
    expect(pieces).toEqual(data.fiestaPieces);
    expect(game.store.get().profiles[pid].inventory[data.reyesCrown]).toBe(1);
    expect(game.store.get().profiles[pid].inventory[data.candy]).toBe(12);
    expect(sel.fiesta(game.store.get(), game.env(), pid)).toMatchObject({ active: false, canHitPinata: false });
    expect(game.actions.hitPinata()).toEqual({ ok: false, error: 'out_of_season' });
    const fiesta = sel.collections(game.store.get(), game.env(), pid).find(c => c.pieces.every(x => data.fiestaPieces.includes(x.item)))!;
    expect(fiesta.claimable).toBe(true);
    expectOk(game.actions.claimCollection(fiesta.id));
    // owned seasonal pieces stay wearable after the season
    expectOk(game.actions.equip(data.reyesCrown));
    noBrokenInvariants(game);
  });

  it('grows every seed, visits every island, finds on every island, and runs every parent tool', () => {
    const { game, clock } = newGame(localMs(2026, 12, 20, 10));
    const a = game.actions;
    const uno = addKid(game, 'Uno');
    const dos = addKid(game, 'Dos');
    const p = () => game.store.get().profiles[uno];

    // garden: every seed
    const seeds = data.itemList.filter(i => i.kind === 'seed');
    expectOk(a.devGrant({ items: seeds.map(s => ({ item: s.id, qty: 2 })) }));
    const harvested = new Set<string>();
    for (let round = 0; round < 2; round++) {
      seeds.slice(round * PLOTS.length, (round + 1) * PLOTS.length).forEach((s, i) => expectOk(a.plantSeed(PLOTS[i], s.id)));
      for (let d = 0; d < 4; d++) {
        for (const v of sel.garden(game.store.get(), game.env(), uno, PLOTS).plots) {
          if (v.ripe) harvested.add(expectOk(a.harvestPlot(v.plotId)).item);
          else if (v.plant && !v.wateredToday) expectOk(a.waterPlot(v.plotId));
        }
        moveDays(clock, 1, 10);
      }
    }
    expect([...harvested].sort()).toEqual(seeds.map(s => s.seed!.grows).sort());
    expect(Object.keys(p().world.plants)).toEqual([]);

    // islands: travel and collect everywhere
    expect(a.travel('coral')).toEqual({ ok: false, error: 'locked' });
    expectOk(a.devGrant({ stars: 40 }));
    for (const island of ['coral', 'bosque', 'shimu'] as const) {
      expectOk(a.travel(island));
      for (const s of islandSpawns(data, island)) a.collectFind(s);
      expect(sel.islandList(game.store.get(), game.env(), uno).find(i => i.id === island)!.current).toBe(true);
    }
    expect(sel.islandList(game.store.get(), game.env(), uno).filter(i => i.state === 'soon')).toEqual([]);
    expect(a.travel('cumbre')).toEqual({ ok: false, error: 'locked' }); // Cumbre Estelar wants more stars
    expectOk(a.devGrant({ stars: 90 })); // 130 in all
    expectOk(a.travel('cumbre'));
    for (const s of islandSpawns(data, 'cumbre')) a.collectFind(s);
    expect(sel.islandList(game.store.get(), game.env(), uno).find(i => i.id === 'cumbre')!.current).toBe(true);
    expect(a.travel('numeros')).toEqual({ ok: false, error: 'locked' }); // and Laguna Cristal more still
    expectOk(a.devGrant({ stars: 70 })); // 200 in all
    expectOk(a.travel('numeros'));
    for (const s of islandSpawns(data, 'numeros')) a.collectFind(s);
    expectOk(a.travel('shimu'));
    expect([...p().islands.visited].sort()).toEqual(['bosque', 'coral', 'cumbre', 'numeros', 'shimu']);
    // Aventuras now come from all five islands over a few days
    const islandsSeen = new Set<string>();
    for (let d = 0; d < 14; d++) {
      moveDays(clock, 1, 10);
      expectOk(a.tick());
      for (const q of sel.questLog(game.store.get(), game.env(), uno)!.island) islandsSeen.add(q.island);
    }
    expect([...islandsSeen].sort()).toEqual(['bosque', 'coral', 'cumbre', 'numeros', 'shimu']);

    // parent tools
    expectOk(a.setPin('1357'));
    const ch = a.pinChallenge();
    expect(a.resetPin(ch, ch.a * ch.b + 1)).toEqual({ ok: false, error: 'wrong_pin' });
    expectOk(a.resetPin(ch, ch.a * ch.b));
    expect(game.store.get().family.pin).toBe('1357'); // checked only: the PIN changes with the new one
    expectOk(a.resetPin(ch, ch.a * ch.b, '2468'));
    expect(game.store.get().family.pin).toBe('2468');
    expectOk(a.completeSetup());
    for (const r of data.routines) expectOk(a.addRoutine(r.id));
    for (const tpl of data.taskSuggestions) expectOk(a.addSuggestion(tpl, [dos]));
    expect(sel.taskList(game.store.get(), game.env()).length).toBeGreaterThan(data.taskSuggestions.length);
    const first = sel.taskList(game.store.get(), game.env())[0].task;
    expectOk(a.updateTask(first.id, { title: 'Tender la cama bonito', effort: 2 }));
    expectOk(a.setTaskActive(first.id, false));
    expectOk(a.deleteTask(first.id));
    const feed = {
      updated: '2026-12-30',
      tasks: [{ id: 'leer-cuento', title: 'Leer un cuento', icon: 'book', category: 'lectura', effort: 2, schedule: { kind: 'daily' }, needsApproval: false }],
      letters: [{ id: 'hola', to: 'all', from: 'Mamá', title: '¡Hola!', body: 'Los queremos mucho.', gift: { pearls: 500, boxes: ['big'] } }],
    };
    expect(expectOk(a.applyRemoteFeed(feed))).toEqual({ tasks: 1, letters: 1 });
    expect(expectOk(a.applyRemoteFeed(feed))).toEqual({ tasks: 0, letters: 0 });
    const remote = p().mailbox.find(l => l.id === 'remote_hola')!;
    expect(remote.gift).toEqual({ pearls: CONFIG.parentLetter.maxPearls, boxes: ['small'] }); // capped
    expect(expectOk(a.sendLetter('all', { title: 'Buen trabajo', body: '¡Qué orgullo!', pearls: 20, box: true, from: 'Papá' }))).toHaveLength(2);
    expect(expectOk(a.grantBonusStars(uno, 7, 'Ayudaste sin que te dijeran'))).toBe(5);
    expect(expectOk(a.grantBonusStars(uno, 7))).toBe(5);
    expect(a.grantBonusStars(uno, 1)).toEqual({ ok: false, error: 'limit_reached' });
    const cp = expectOk(a.addCoupon({ title: 'Ir por un helado', icon: 'icecream', price: 100, active: true, weeklyLimit: 1 }));
    expectOk(a.devGrant({ pearls: 500 }));
    expectOk(a.buyCoupon(cp.id));
    expect(a.buyCoupon(cp.id)).toEqual({ ok: false, error: 'limit_reached' });
    expectOk(a.deleteCoupon(cp.id));
    expectOk(a.setOptions({ dailyPasses: 3, quietHours: { enabled: true, from: '21:00', to: '07:00' } }));
    clock.set(localMs(2027, 1, 3, 22));
    expect(sel.isQuietTime(game.store.get(), clock.now())).toBe(true);
    expectOk(a.approveAll());

    // wardrobe and mail tools
    for (const l of p().mailbox.filter(x => !x.claimed)) expectOk(a.claimLetter(l.id));
    for (const l of p().mailbox.slice(0, 3)) expectOk(a.deleteLetter(l.id));
    expect(expectOk(a.saveOutfit('Playa'))).toBe(0);
    expectOk(a.unequip('head'));
    expectOk(a.wearOutfit(0));
    expectOk(a.saveOutfit('Playa 2', 0));
    expectOk(a.deleteOutfit(0));
    expectOk(a.markSeen('all'));
    expect(sel.badges(game.store.get(), game.env(), uno)!.wardrobe).toBe(0);

    // profiles and device
    expectOk(a.setBeat('intro'));
    expect(p().story.introDone).toBe(true);
    expectOk(a.setFlag('tutorialStep', 3));
    expect(a.setFlag('pinataHits', 99)).toEqual({ ok: false, error: 'not_allowed' });
    expectOk(a.renameProfile(dos, 'Dosita'));
    expectOk(a.relookProfile(dos, { ...AV, species: 'unicornio' }));
    expectOk(a.updateSettings({ sfxVolume: 0.3, quality: 'low' }));
    expectOk(a.markTipSeen('wardrobe'));
    expect(game.store.get().settings).toMatchObject({ sfxVolume: 0.3, quality: 'low', seenTips: { wardrobe: true } });
    noBrokenInvariants(game);
    expectOk(a.deleteProfile(dos));
    expect(game.store.get().order).toEqual([uno]);
    expect(sel.carinito(game.store.get(), game.env(), uno).canSend).toBe(false);
    noBrokenInvariants(game);
  });
});

describe('real furniture catalog in the room rules', () => {
  // the inside of the house; the garden's pieces have their own test below
  const furniture = data.itemList.filter(d => d.kind === 'furniture' && !d.furniture?.outdoor);
  const empty = (size: number): RoomState => ({ size, wall: null, floor: null, placed: [] });

  it('every piece finds a valid spot in an empty room of every size', () => {
    for (const size of CONFIG.room.sizes) {
      for (const f of furniture) {
        const spot = firstFreeSpot(empty(size), data.items, f.id);
        expect(spot, `${f.id} in ${size}`).not.toBeNull();
        expect(canPlace(empty(size), data.items, spot!), `${f.id} in ${size}`).toEqual({ ok: true });
      }
    }
  });

  it('filling rooms with the whole catalog: always valid, the doorway stays free, nothing lost on reload', () => {
    for (const size of CONFIG.room.sizes) {
      const room = empty(size);
      let n = 0, skipped = 0;
      for (let round = 0; round < 3 && room.placed.length < CONFIG.room.maxPlaced; round++) {
        for (const f of furniture) {
          const spot = firstFreeSpot(room, data.items, f.id, { x: n % size, z: (n * 3) % size });
          if (!spot) { skipped++; continue; }
          expect(placePiece(room, data.items, spot, `p${n++}`), f.id).toEqual({ ok: true });
        }
      }
      expect(room.placed.length, `size ${size}`).toBeGreaterThan(20);
      expect(room.placed.length).toBeLessThanOrEqual(CONFIG.room.maxPlaced);
      const free = freeCells(room, data.items);
      for (const c of roomFeatures(size).entry) expect(free, `doorway in ${size}`).toContainEqual(c);
      for (const s of seats(room, data.items)) expect(data.items[s.piece.item].furniture!.seat).toBe(true);
      for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) expect(surfaceHeight(room, data.items, x, z)).toBeLessThan(1);
      const again = normalizeRoom(JSON.parse(JSON.stringify(room)), data.items);
      expect(again.removed).toEqual([]);
      expect(again.room).toEqual(room);
      void skipped;
    }
  });

  it('the starter room normalizes to itself', () => {
    const room: RoomState = { ...empty(CONFIG.room.sizes[0]!), placed: data.starterRoom!.map((p, i) => ({ uid: `s${i}`, ...p })) };
    expect(normalizeRoom(room, data.items)).toEqual({ room, removed: [] });
  });
});

describe('real garden catalog in the garden rules', () => {
  const pieces = data.itemList.filter(d => d.kind === 'furniture' && d.furniture?.outdoor);
  const empty = (size: number): RoomState => ({ size, wall: null, floor: null, placed: [], outdoor: true });

  it('every garden piece finds a valid spot in an empty garden of every size, and none in a room', () => {
    for (const size of CONFIG.garden.sizes) {
      for (const f of pieces) {
        const spot = firstFreeSpot(empty(size), data.items, f.id);
        expect(spot, `${f.id} in ${size}`).not.toBeNull();
        expect(canPlace(empty(size), data.items, spot!), `${f.id} in ${size}`).toEqual({ ok: true });
      }
    }
    for (const size of CONFIG.room.sizes) {
      for (const f of pieces) {
        expect(firstFreeSpot({ size, wall: null, floor: null, placed: [] }, data.items, f.id), `${f.id} in a room of ${size}`).toBeNull();
      }
    }
  });

  it('no indoor piece hangs in the garden; the rest of the house furniture may stand there', () => {
    for (const f of data.itemList.filter(d => d.kind === 'furniture' && !d.furniture?.outdoor)) {
      const spot = firstFreeSpot(empty(10), data.items, f.id);
      if (f.furniture!.kind === 'wallhang') expect(spot, f.id).toBeNull();
      else expect(spot, f.id).not.toBeNull();
    }
  });

  it('filling gardens with the whole garden catalog: always valid, the doorway stays free, nothing lost on reload', () => {
    for (const size of CONFIG.garden.sizes) {
      const room = empty(size);
      let n = 0;
      for (let round = 0; round < 3 && room.placed.length < CONFIG.garden.maxPlaced; round++) {
        for (const f of pieces) {
          const spot = firstFreeSpot(room, data.items, f.id, { x: n % size, z: (n * 3) % size });
          if (!spot) continue;
          expect(placePiece(room, data.items, spot, `p${n++}`), f.id).toEqual({ ok: true });
        }
      }
      expect(room.placed.length, `size ${size}`).toBeGreaterThan(20);
      expect(room.placed.length).toBeLessThanOrEqual(CONFIG.garden.maxPlaced);
      const free = freeCells(room, data.items);
      for (const c of roomFeatures(size, true).entry) expect(free, `doorway in ${size}`).toContainEqual(c);
      const again = normalizeRoom(JSON.parse(JSON.stringify(room)), data.items);
      expect(again.removed).toEqual([]);
      expect(again.room).toEqual(room);
    }
  });

  it('the starter garden normalizes to itself', () => {
    const room: RoomState = { ...empty(CONFIG.garden.sizes[0]!), placed: data.starterGardenSpots!.map((p, i) => ({ uid: `s${i}`, ...p })) };
    expect(normalizeRoom(room, data.items)).toEqual({ room, removed: [] });
  });
});
