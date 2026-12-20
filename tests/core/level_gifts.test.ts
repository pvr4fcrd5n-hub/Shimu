/**
 * The high levels (15 and up) with the real catalogs:
 *  - a gift piece at levels 15, 20, 25 and 30 ("Luces de Aurora"): given once with the level-up,
 *    caught up for a player whose level was reached on a version without the gift;
 *  - "lo nuevo primero": the three level-filtered shops put unowned pieces of the player's newest
 *    shop tier in the first places;
 *  - what the menu and the level-up card read about it.
 */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { CONFIG } from '../../src/core/config';
import type { ItemDef, Profile } from '../../src/core/types';
import { createHarness, fixtureCatalogs, localMs, prof, type Harness } from './fixtures';
import { checkLevelGifts, grantReward, levelGiftItem, levelUpReward, xpForLevel } from '../../src/core/economy';
import { setActiveProfile } from '../../src/core/family';
import { shelfFor, shopTierOf } from '../../src/core/common';
import { boutiqueRotation, boutiqueStock, buyItem } from '../../src/core/shop';
import { furnitureRotation, furnitureShopStock, styleRotation, styleShopStock } from '../../src/core/home';
import { claimCollection } from '../../src/core/wardrobe';
import { boutique, furnitureStock, levelNews, nextLevelGift, styleStock, tiendita } from '../../src/core/selectors';

const data = CATALOGS;
const GIFTS = data.levelGifts!;
const [WINGS, WAND, PONCHO, CROWN] = GIFTS as [string, string, string, string];
// June: no season on, so the shelves hold only the regular rotation
const make = (profiles = 1, now = localMs(2027, 6, 10, 10)) => createHarness({ data, profiles, now });
const toLevel = (h: Harness, level: number, i = 0) =>
  h.run((s, ctx) => grantReward(s, ctx, h.pid(i), { xp: xpForLevel(level) - s.profiles[h.pid(i)]!.xp }, 'other'));
const tierOf = (id: string) => data.items[id]!.minLevel ?? 1;
const letters = (h: Harness, i = 0) => prof(h, i).mailbox.filter(l => l.title.startsWith('¡Tu regalo del nivel'));

describe('level gifts', () => {
  it('the reward of a gift level carries its piece; other levels and catalogs without gifts do not', () => {
    expect(levelGiftItem(data, 15)).toBe(WINGS);
    expect(levelGiftItem(data, 20)).toBe(WAND);
    expect(levelGiftItem(data, 25)).toBe(PONCHO);
    expect(levelGiftItem(data, 30)).toBe(CROWN);
    expect(levelGiftItem(data, 14)).toBeNull();
    expect(levelGiftItem(data, 16)).toBeNull();
    expect(levelUpReward(15, data)).toEqual({ pearls: CONFIG.levels.bigReward.pearls, boxes: ['big'], items: [{ item: WINGS, qty: 1 }] });
    expect(levelUpReward(14, data)).toEqual({ pearls: CONFIG.levels.reward.pearls, boxes: ['small'] });
    // without catalogs (the pacing tools) and with catalogs that have no gifts: the plain reward
    expect(levelUpReward(15)).toEqual({ pearls: CONFIG.levels.bigReward.pearls, boxes: ['big'] });
    const plain = fixtureCatalogs();
    expect(levelGiftItem(plain, 15)).toBeNull();
    expect(levelUpReward(15, plain).items).toBeUndefined();
    // a gift list that names a piece the catalog does not have gives nothing (never an unknown id)
    expect(levelGiftItem({ items: plain.items, levelGifts: ['nope', 'st_cap'] }, 15)).toBeNull();
    expect(levelGiftItem({ items: plain.items, levelGifts: ['nope', 'st_cap'] }, 20)).toBe('st_cap');
  });

  it('reaching level 15 gives the piece once, on the level-up card, marked new', () => {
    const h = make();
    toLevel(h, 14);
    expect(prof(h).inventory[WINGS]).toBeUndefined();
    h.clearEvents();
    toLevel(h, 15);
    const p = prof(h);
    expect(p.level).toBe(15);
    expect(p.inventory[WINGS]).toBe(1);
    expect(p.fresh).toContain(WINGS);
    const up = h.eventsOf('level_up');
    expect(up.map(e => e.level)).toEqual([15]);
    expect(up[0]!.reward.items).toEqual([{ item: WINGS, qty: 1 }]);
    expect(up[0]!.reward.boxes).toEqual(['big']);
    // the level-up itself is the announcement: no catch-up letter
    expect(letters(h)).toHaveLength(0);
    // the next levels give nothing more of it
    toLevel(h, 19);
    expect(prof(h).inventory[WINGS]).toBe(1);
    expect(Object.keys(prof(h).inventory).filter(id => GIFTS.includes(id))).toEqual([WINGS]);
  });

  it('several levels at once: every gift level on the way pays its piece; the set can be claimed', () => {
    const h = make();
    h.clearEvents();
    toLevel(h, 30);
    const p = prof(h);
    expect(p.level).toBe(30);
    for (const id of GIFTS) expect(p.inventory[id], id).toBe(1);
    const gifts = h.eventsOf('level_up').filter(e => e.reward.items?.length).map(e => [e.level, e.reward.items![0]!.item]);
    expect(gifts).toEqual([[15, WINGS], [20, WAND], [25, PONCHO], [30, CROWN]]);
    expect(h.eventsOf('collection_complete').map(e => e.collection)).toContain('col_aurora');
    const boxes = p.boxes.length;
    expect(h.run((s, ctx) => claimCollection(s, ctx, h.pid(), 'col_aurora')).ok).toBe(true);
    expect(prof(h).boxes.length).toBe(boxes + 1);
    expect(h.run((s, ctx) => claimCollection(s, ctx, h.pid(), 'col_aurora'))).toEqual({ ok: false, error: 'already_done' });
  });

  it('a level reached before the gift existed: the piece arrives on coming in, once, with a letter from Lumi', () => {
    const h = make();
    // a player who reached level 16 on a version without the gift
    h.run(s => { const p = s.profiles[h.pid()]!; p.level = 16; p.xp = xpForLevel(16) + 10; });
    expect(prof(h).inventory[WINGS]).toBeUndefined();
    h.clearEvents();
    expect(h.run((s, ctx) => setActiveProfile(s, ctx, h.pid())).ok).toBe(true);
    const p = prof(h);
    expect(p.inventory[WINGS]).toBe(1);
    expect(p.fresh).toContain(WINGS);
    expect(p.inventory[WAND]).toBeUndefined();
    const mail = letters(h);
    expect(mail).toHaveLength(1);
    expect(mail[0]!.title).toBe('¡Tu regalo del nivel 15!');
    expect(mail[0]!.body).toContain(data.items[WINGS]!.name);
    expect(mail[0]!.body.endsWith('¡Con cariño, Lumi!')).toBe(true);
    expect(mail[0]!.from).toEqual({ kind: 'system', name: 'Lumi' });
    // the letter carries no second copy: the piece is already in Ropa
    expect(mail[0]!.gift).toBeUndefined();
    // coming in again (every launch) changes nothing
    const before = JSON.stringify(h.save);
    h.run((s, ctx) => setActiveProfile(s, ctx, h.pid()));
    expect(h.run((s, ctx) => checkLevelGifts(s, ctx, h.pid()))).toEqual([]);
    expect(JSON.stringify(h.save)).toBe(before);
    // and the level-up that follows gives only what is still missing
    h.clearEvents();
    toLevel(h, 20);
    expect(prof(h).inventory[WINGS]).toBe(1);
    expect(prof(h).inventory[WAND]).toBe(1);
    expect(h.eventsOf('level_up').find(e => e.level === 20)!.reward.items).toEqual([{ item: WAND, qty: 1 }]);
    expect(letters(h)).toHaveLength(1);
  });

  it('catch-up gives every missed piece, nothing below level 15, nothing with catalogs that have no gifts', () => {
    const h = make(2);
    h.run(s => { s.profiles[h.pid(0)]!.level = 26; s.profiles[h.pid(1)]!.level = 14; });
    expect(h.run((s, ctx) => checkLevelGifts(s, ctx, h.pid(0)))).toEqual([WINGS, WAND, PONCHO]);
    expect(letters(h, 0).map(l => l.title)).toEqual(['¡Tu regalo del nivel 15!', '¡Tu regalo del nivel 20!', '¡Tu regalo del nivel 25!']);
    expect(h.run((s, ctx) => checkLevelGifts(s, ctx, h.pid(1)))).toEqual([]);
    expect(letters(h, 1)).toHaveLength(0);
    expect(h.run((s, ctx) => checkLevelGifts(s, ctx, 'nobody'))).toEqual([]);
    // a piece the level-up already gave is not sent again when the level-up comes after the catch-up
    h.clearEvents();
    toLevel(h, 30, 0);
    expect(prof(h, 0).inventory[PONCHO]).toBe(1);
    expect(h.eventsOf('level_up').filter(e => e.reward.items?.length).map(e => e.level)).toEqual([30]);

    const plain = createHarness({ profiles: 1 });
    plain.run(s => { s.profiles[plain.pid()]!.level = 30; });
    const before = JSON.stringify(plain.save.profiles[plain.pid()]!.inventory);
    expect(plain.run((s, ctx) => checkLevelGifts(s, ctx, plain.pid()))).toEqual([]);
    expect(JSON.stringify(plain.save.profiles[plain.pid()]!.inventory)).toBe(before);
  });

  it('the menu looks forward to the next gift; the level-up card says what really opened', () => {
    const h = make();
    const env = { data };
    expect(nextLevelGift(h.save, env, h.pid())).toEqual({ level: 15, item: WINGS, name: data.items[WINGS]!.name });
    toLevel(h, 15);
    expect(nextLevelGift(h.save, env, h.pid())).toEqual({ level: 20, item: WAND, name: data.items[WAND]!.name });
    toLevel(h, 29);
    expect(nextLevelGift(h.save, env, h.pid())!.level).toBe(30);
    toLevel(h, 30);
    expect(nextLevelGift(h.save, env, h.pid())).toBeNull();
    expect(nextLevelGift(h.save, env, 'nobody')).toBeNull();
    expect(nextLevelGift(h.save, { data: fixtureCatalogs() }, h.pid())).toBeNull();

    expect(levelNews(1)).toEqual({ shops: false, room: false });
    expect(levelNews(2)).toEqual({ shops: false, room: false });
    expect(levelNews(3)).toEqual({ shops: true, room: false });
    for (const e of CONFIG.room.expansions) expect(levelNews(e.level).room, `level ${e.level}`).toBe(true);
    for (const t of CONFIG.levels.shopTiers.filter(x => x > 1)) expect(levelNews(t).shops, `tier ${t}`).toBe(true);
    expect(levelNews(15).shops).toBe(true);
    expect(levelNews(20).shops).toBe(true);
    expect(levelNews(25)).toEqual({ shops: false, room: false });
  });
});

describe('"lo nuevo primero" on the shelves', () => {
  const item = (id: string, minLevel?: number): ItemDef =>
    ({ id, kind: 'outfit', name: id, rarity: 1, sources: ['shop'], price: 40, ...(minLevel ? { minLevel } : {}) });
  const player = (level: number, inventory: Record<string, number> = {}) => ({ level, inventory }) as unknown as Profile;
  const ids = (xs: ItemDef[]) => xs.map(x => x.id);

  it('shop tier of a level', () => {
    const want: [number, number][] = [[1, 1], [2, 1], [3, 3], [5, 3], [6, 6], [11, 9], [12, 12], [14, 12], [15, 15], [19, 15], [20, 20], [30, 20]];
    for (const [level, tier] of want) expect(shopTierOf(level), `level ${level}`).toBe(tier);
  });

  it('the first places go to unowned pieces of the newest tier, the rest follows the rotation', () => {
    const rotation = [item('a'), item('b', 3), item('c', 6), item('d'), item('e', 6), item('f', 3), item('g'), item('h', 6), item('i')];
    // tier 1: the rotation as it comes
    expect(ids(shelfFor(rotation, player(1), 4, 2))).toEqual(['a', 'd', 'g', 'i']);
    expect(ids(shelfFor(rotation, player(2), 3, 2))).toEqual(['a', 'd', 'g']);
    // level 3: two tier-3 pieces first, then the rotation without them
    expect(ids(shelfFor(rotation, player(3), 4, 2))).toEqual(['b', 'f', 'a', 'd']);
    // level 6: the newest tier is 6 now; tier 3 is ordinary rotation
    expect(ids(shelfFor(rotation, player(6), 5, 2))).toEqual(['c', 'e', 'a', 'b', 'd']);
    expect(ids(shelfFor(rotation, player(8), 5, 2))).toEqual(['c', 'e', 'a', 'b', 'd']);
    // owned pieces of the tier give their place to the next unowned one, and come back by rotation
    expect(ids(shelfFor(rotation, player(6, { c: 1 }), 5, 2))).toEqual(['e', 'h', 'a', 'b', 'c']);
    // all owned: the plain rotation
    expect(ids(shelfFor(rotation, player(6, { c: 1, e: 1, h: 2 }), 5, 2))).toEqual(['a', 'b', 'c', 'd', 'e']);
    // fewer new pieces than places for them, and never more than the shelf holds
    expect(ids(shelfFor(rotation, player(6, { c: 1, e: 1 }), 4, 2))).toEqual(['h', 'a', 'b', 'c']);
    expect(ids(shelfFor(rotation, player(6), 1, 2))).toEqual(['c']);
    expect(ids(shelfFor(rotation, player(6), 4, 0))).toEqual(['a', 'b', 'c', 'd']);
    expect(shelfFor(rotation, player(6), 0, 2)).toEqual([]);
    // never a piece twice, never one above the level
    const shelf = ids(shelfFor(rotation, player(3), 9, 2));
    expect(new Set(shelf).size).toBe(shelf.length);
    expect(shelf).not.toContain('c');
  });

  it('level 14 sees no piece of the high tiers; level 15 has two new ones first in every shop, every day', () => {
    const h = make(2);
    const [a, b] = [h.pid(0), h.pid(1)];
    toLevel(h, 14, 0);
    toLevel(h, 15, 1);
    for (let d = 0; d < 12; d++) {
      const low = {
        ropa: h.run((s, ctx) => boutiqueStock(s, ctx, a)).map(e => e.item),
        muebles: h.run((s, ctx) => furnitureShopStock(s, ctx, a)).map(e => e.item),
        estilos: h.run((s, ctx) => styleShopStock(s, ctx, a)).map(e => e.item),
      };
      for (const id of [...low.ropa, ...low.muebles, ...low.estilos]) expect(tierOf(id), id).toBeLessThanOrEqual(12);
      expect(low.ropa).toHaveLength(CONFIG.prices.boutiqueSize);
      expect(low.muebles).toHaveLength(CONFIG.room.shopSize);
      expect(low.estilos).toHaveLength(CONFIG.room.styleShopSize);

      const ropa = h.run((s, ctx) => boutiqueStock(s, ctx, b)).map(e => e.item);
      const muebles = h.run((s, ctx) => furnitureShopStock(s, ctx, b)).map(e => e.item);
      const estilos = h.run((s, ctx) => styleShopStock(s, ctx, b)).map(e => e.item);
      expect(ropa).toHaveLength(CONFIG.prices.boutiqueSize);
      expect(muebles).toHaveLength(CONFIG.room.shopSize);
      expect(estilos).toHaveLength(CONFIG.room.styleShopSize);
      expect(ropa.slice(0, CONFIG.prices.boutiqueNewFirst).map(tierOf), `ropa day ${d}`).toEqual([15, 15]);
      expect(muebles.slice(0, CONFIG.room.shopNewFirst).map(tierOf), `muebles day ${d}`).toEqual([15, 15]);
      expect(estilos.slice(0, CONFIG.room.styleShopNewFirst).map(tierOf), `estilos day ${d}`).toEqual([15]);
      for (const shelf of [ropa, muebles, estilos]) expect(new Set(shelf).size).toBe(shelf.length);
      // the new pieces come in the day's own order, so they change from day to day
      const rot = h.run((_s, ctx) => ({
        ropa: boutiqueRotation(ctx).filter(x => x.minLevel === 15).map(x => x.id),
        muebles: furnitureRotation(ctx).regular.filter(x => x.minLevel === 15).map(x => x.id),
        estilos: styleRotation(ctx).filter(x => x.minLevel === 15).map(x => x.id),
      }));
      expect(ropa.slice(0, 2)).toEqual(rot.ropa.slice(0, 2));
      expect(muebles.slice(0, 2)).toEqual(rot.muebles.slice(0, 2));
      expect(estilos.slice(0, 1)).toEqual(rot.estilos.slice(0, 1));
      h.advanceDays(1);
    }
  });

  it('level 20: the tier-20 pieces lead; bought pieces give their place away', () => {
    const h = make();
    const pid = h.pid();
    toLevel(h, 20);
    h.run((s, ctx) => grantReward(s, ctx, pid, { pearls: 20000 }, 'other'));
    const ropa = () => h.run((s, ctx) => boutiqueStock(s, ctx, pid)).map(e => e.item);
    const muebles = () => h.run((s, ctx) => furnitureShopStock(s, ctx, pid)).map(e => e.item);
    expect(ropa().slice(0, 2).map(tierOf)).toEqual([20, 20]);
    expect(muebles().slice(0, 2).map(tierOf)).toEqual([20, 20]);
    expect(h.run((s, ctx) => styleShopStock(s, ctx, pid)).map(e => e.item).slice(0, 1).map(tierOf)).toEqual([20]);

    // buy the tier's clothes one shelf at a time: each bought piece leaves the front for the next
    const tier20 = data.itemList.filter(i => i.kind === 'outfit' && i.minLevel === 20).map(i => i.id);
    expect(tier20.length).toBeGreaterThanOrEqual(3);
    const bought = new Set<string>();
    for (let guard = 0; guard < 6 && bought.size < tier20.length; guard++) {
      for (const id of ropa().slice(0, 2).filter(x => tierOf(x) === 20)) {
        expect(h.run((s, ctx) => buyItem(s, ctx, pid, id)).ok, id).toBe(true);
        bought.add(id);
      }
    }
    expect([...bought].sort()).toEqual([...tier20].sort());
    // nothing new left in the Boutique: the day's plain rotation, where the owned pieces may still show
    const plain = h.run((_s, ctx) => boutiqueRotation(ctx)).map(x => x.id).slice(0, CONFIG.prices.boutiqueSize);
    expect(ropa()).toEqual(plain);
    // furniture can be bought again, but only an unowned piece counts as new
    const first = muebles()[0]!;
    expect(h.run((s, ctx) => buyItem(s, ctx, pid, first)).ok).toBe(true);
    expect(muebles().slice(0, 2)).not.toContain(first);
  });

  it('the "Nuevo" ribbon: unowned pieces of the newest tier above the first, in the three shops', () => {
    const h = make();
    const pid = h.pid();
    const env = () => ({ data: h.data, day: h.ctx().day });
    const rows = () => [...boutique(h.save, env(), pid), ...furnitureStock(h.save, env(), pid), ...styleStock(h.save, env(), pid)];
    // level 1: the first tier is nobody's news
    expect(rows().some(e => e.newTier)).toBe(false);
    expect(tiendita(h.save, env(), pid).some(e => e.newTier)).toBe(false);
    toLevel(h, 15);
    h.run((s, ctx) => grantReward(s, ctx, pid, { pearls: 20000 }, 'other'));
    const marked = rows().filter(e => e.newTier);
    // two clothes, two pieces of furniture and one wallpaper or floor lead the shelves, all of tier 15
    expect(marked).toHaveLength(CONFIG.prices.boutiqueNewFirst + CONFIG.room.shopNewFirst + CONFIG.room.styleShopNewFirst);
    for (const e of marked) expect(tierOf(e.item), e.item).toBe(15);
    for (const e of rows()) if (tierOf(e.item) !== 15) expect(e.newTier, e.item).toBe(false);
    // once bought it is no longer news
    const first = marked[0]!;
    expect(h.run((s, ctx) => buyItem(s, ctx, pid, first.item)).ok).toBe(true);
    expect(rows().find(e => e.item === first.item)?.newTier ?? false).toBe(false);
    // the Tiendita (seeds and treats) has no tiers to announce
    expect(tiendita(h.save, env(), pid).some(e => e.newTier)).toBe(false);
  });

  it('twins at the same level see the same shelves until one of them owns a new piece', () => {
    const h = make(2);
    const [a, b] = [h.pid(0), h.pid(1)];
    toLevel(h, 15, 0);
    toLevel(h, 15, 1);
    const shelf = (pid: string) => h.run((s, ctx) => boutiqueStock(s, ctx, pid)).map(e => e.item);
    expect(shelf(a)).toEqual(shelf(b));
    h.run((s, ctx) => grantReward(s, ctx, a, { pearls: 1000 }, 'other'));
    const first = shelf(a)[0]!;
    expect(h.run((s, ctx) => buyItem(s, ctx, a, first)).ok).toBe(true);
    expect(shelf(a)[0]).not.toBe(first);
    expect(shelf(b)[0]).toBe(first);
  });
});
