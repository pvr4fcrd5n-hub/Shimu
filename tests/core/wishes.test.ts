/** Deseos: three hearts, tomorrow on the shelf, and the rest of the shelf untouched. */
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/core/config';
import { catalogue, pearlsAway, wishes } from '../../src/core/catalogue';
import { furnitureShopStock, gardenShopStock } from '../../src/core/home';
import { boutiqueStock, buyItem } from '../../src/core/shop';
import { setWish, wishKey } from '../../src/core/wishes';
import { CATALOGS } from '../../src/data';
import { createHarness, type Harness } from './fixtures';

const sold = CATALOGS.itemList.filter(i => i.kind === 'outfit' && i.outfit!.slot !== 'ride' && i.sources.includes('shop') && i.price && i.rarity <= 3 && !i.season);
const easy = sold.filter(i => (i.minLevel ?? 1) === 1), hard = sold.find(i => (i.minLevel ?? 1) >= 9)!;

function game(): Harness {
  const h = createHarness({ data: CATALOGS, profiles: 2 });
  h.run(s => { for (const id of s.order) s.profiles[id]!.wallet.pearls = 5000; });
  return h;
}
const wish = (h: Harness, item: string, on = true, who = 0) => h.run((s, ctx) => setWish(s, ctx, h.pid(who), item, on));
const shelf = (h: Harness, who = 0) => boutiqueStock(h.save, h.ctx(), h.pid(who));
const ids = (h: Harness, who = 0) => shelf(h, who).map(e => e.item);
const buy = (h: Harness, item: string) => h.run((s, ctx) => buyItem(s, ctx, h.pid(), item));
/** Pieces for level 1 that are not on the shelf today nor on the next days. */
function away(h: Harness, n: number, days = 4): string[] {
  const seen = new Set<string>(), now = h.now;
  for (let i = 0; i < days; i++) { ids(h).forEach(x => seen.add(x)); h.advanceDays(1); }
  h.now = now;
  return easy.map(i => i.id).filter(i => !seen.has(i)).slice(0, n);
}

describe('wishes', () => {
  it('comes the next day, first and marked, and stays until it is bought; the rest is the day\'s rotation', () => {
    const h = game();
    const [a] = away(h, 1);
    const plain = ids(h);
    expect(wish(h, a!).ok).toBe(true);
    expect(ids(h)).toEqual(plain);
    expect(wishes(h.save, h.ctx(), h.pid())[0]).toMatchObject({ item: a, when: { when: 'tomorrow' } });
    for (let d = 0; d < 3; d++) {
      h.advanceDays(1);
      expect(shelf(h)[0]).toMatchObject({ item: a, asked: true });
      expect(ids(h).slice(1)).toEqual(ids(h, 1)); // the sibling did not wish: same rotation
    }
    expect(buy(h, a!).ok).toBe(true);
    // the rest of the day it stays there, as theirs
    expect(shelf(h)[0]).toMatchObject({ item: a, asked: true, owned: 1 });
    expect(wishes(h.save, h.ctx(), h.pid())).toEqual([]);
    h.advanceDays(1);
    expect(ids(h)).toEqual(ids(h, 1));
  });

  it('three at most, clothes and furniture together; taking one off makes room and leaves the shelf', () => {
    const h = game();
    const [a, b] = away(h, 2);
    const sofa = CATALOGS.itemList.find(i => i.kind === 'furniture' && !i.furniture?.outdoor && i.sources.includes('shop') && i.price && i.rarity <= 3 && !i.season && (i.minLevel ?? 1) === 1)!.id;
    for (const x of [a!, b!, sofa]) expect(wish(h, x).ok).toBe(true);
    expect(wish(h, hard.id)).toEqual({ ok: false, error: 'limit_reached' });
    expect(wish(h, a!).ok).toBe(true); // again on the same one: nothing changes
    expect(wishes(h.save, h.ctx(), h.pid()).map(w => w.item)).toEqual([a, b, sofa]);
    h.advanceDays(1);
    expect(ids(h)[0]).toBe(a);
    expect(ids(h)).not.toContain(b); // one a day: b waits its turn
    expect(wishes(h.save, h.ctx(), h.pid())[1]!.when).toMatchObject({ when: 'queue', after: { id: a } });
    expect(furnitureShopStock(h.save, h.ctx(), h.pid())[0]).toMatchObject({ item: sofa, asked: true });
    expect(gardenShopStock(h.save, h.ctx(), h.pid()).some(e => e.asked)).toBe(false);
    expect(wish(h, a!, false).ok).toBe(true);
    expect(wishKey(a!) in h.save.profiles[h.pid()]!.stats).toBe(false);
    expect(ids(h)[0]).toBe(b);
    expect(wish(h, hard.id).ok).toBe(true);
  });

  it('a piece above the player\'s level can be wished, and comes only from that level on', () => {
    const h = game();
    expect(wish(h, hard.id).ok).toBe(true);
    h.advanceDays(1);
    expect(ids(h)).toEqual(ids(h, 1));
    expect(wishes(h.save, h.ctx(), h.pid())[0]).toMatchObject({ when: { when: 'level' }, level: hard.minLevel });
    expect(buy(h, hard.id).ok).toBe(false);
    h.run(s => { s.profiles[h.pid()]!.level = hard.minLevel!; });
    expect(shelf(h)[0]).toMatchObject({ item: hard.id, asked: true });
  });

  it('bought today, the next wish waits for tomorrow; a piece that is theirs is no wish', () => {
    const h = game();
    const [a, b] = away(h, 2);
    wish(h, a!); wish(h, b!);
    h.advanceDays(1);
    buy(h, a!);
    expect(ids(h)).not.toContain(b);
    h.advanceDays(1);
    expect(ids(h)[0]).toBe(b);
    expect(wish(h, a!)).toEqual({ ok: false, error: 'already_done' });
    // it can also come out of a box
    h.run(s => { s.profiles[h.pid()]!.inventory[b!] = 1; });
    expect(ids(h)).toEqual(ids(h, 1));
    expect(wishes(h.save, h.ctx(), h.pid())).toEqual([]);
  });

  it('a wished piece that was on the shelf anyway comes first, once', () => {
    const h = game();
    const x = ids(h)[4]!;
    wish(h, x);
    const e = shelf(h);
    expect(e.filter(s => s.item === x)).toHaveLength(1);
    h.run(s => { s.profiles[h.pid()]!.stats[wishKey(x)] = 1; }); // a plain 1 is an old wish
    expect(shelf(h)[0]).toMatchObject({ item: x, asked: true });
    expect(ids(h).slice().sort()).toEqual(ids(h, 1).slice().sort());
  });

  it('buying another wish that the day brought by luck does not take the asked one away', () => {
    const h = game();
    const [a] = away(h, 1);
    wish(h, a!);
    h.advanceDays(1);
    const luck = ids(h)[3]!;
    wish(h, luck);
    // it is there already: the words say so, not "tomorrow"
    expect(wishes(h.save, h.ctx(), h.pid()).map(w => w.when)).toEqual([{ when: 'here' }, { when: 'here' }]);
    const before = ids(h);
    expect(buy(h, luck).ok).toBe(true);
    expect(ids(h)).toEqual(before);
    expect(shelf(h)[0]).toMatchObject({ item: a, asked: true, owned: 0 });
    expect(buy(h, a!).ok).toBe(true);
    expect(shelf(h)[0]).toMatchObject({ item: a, asked: true, owned: 1 });
  });

  it('only what the shops sell, and any number in a bad save is harmless', () => {
    const h = game();
    const prize = CATALOGS.itemList.find(i => i.kind === 'outfit' && !i.sources.includes('shop'))!;
    expect(wish(h, prize.id)).toEqual({ ok: false, error: 'not_allowed' });
    expect(wish(h, 'nope')).toEqual({ ok: false, error: 'not_found' });
    h.run(s => { Object.assign(s.profiles[h.pid()]!.stats, { 'wish:nope': 5, [`wish:${prize.id}`]: 3, [`wish:${easy[0]!.id}`]: -4, [`wish:${easy[1]!.id}`]: 1e300, 'wish:': 2 }); });
    expect(wishes(h.save, h.ctx(), h.pid()).length).toBeLessThanOrEqual(CONFIG.wishes.max);
    expect(ids(h).length).toBeGreaterThan(0);
  });
});

describe('the catalogue', () => {
  it('leaves out the things to ride: they are always on their own shelf', () => {
    const h = game();
    expect(catalogue(h.save, h.ctx(), h.pid()).flatMap(g => g.rows).filter(r => r.slot === 'ride')).toEqual([]);
  });

  it('every piece the shop sells, once, with what is owned, wished, locked and on sale today', () => {
    const h = game();
    const today = new Set(ids(h));
    const rows = catalogue(h.save, h.ctx(), h.pid()).flatMap(g => g.rows);
    expect(new Set(rows.map(r => r.item)).size).toBe(rows.length);
    for (const i of sold) expect(rows.some(r => r.item === i.id), i.id).toBe(true);
    for (const r of rows) { expect(r.today).toBe(today.has(r.item)); expect(r.locked).toBe(r.level > 1); expect(r.price).toBeGreaterThan(0); }
  });

  it('how far a price is: tasks, then days', () => {
    expect(pearlsAway(1)).toEqual({ tasks: 1 });
    expect(pearlsAway(80)).toEqual({ tasks: 5 });
    expect(pearlsAway(600)).toEqual({ days: 3 });
  });
});
