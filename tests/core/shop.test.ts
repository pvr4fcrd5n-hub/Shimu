import { describe, expect, it } from 'vitest';
import { boutiqueStock, buyCoupon, buyItem, couponList, deliverCoupon, pendingCoupons, sellBasket, sellItem, sellMany, sellPreview, tienditaStock } from '../../src/core/shop';
import { addCoupon } from '../../src/core/family';
import { grantReward, xpForLevel } from '../../src/core/economy';
import { createHarness, localMs, prof } from './fixtures';
import { CONFIG } from '../../src/core/config';

describe('Boutique', () => {
  it('10 pieces, deterministic per day, the same for both twins at the same level, changes by day', () => {
    const h = createHarness({ profiles: 2 });
    const a = h.run((s, ctx) => boutiqueStock(s, ctx, h.pid(0))).map(e => e.item);
    const b = h.run((s, ctx) => boutiqueStock(s, ctx, h.pid(1))).map(e => e.item);
    expect(a).toHaveLength(10);
    expect(b).toEqual(a);
    expect(h.run((s, ctx) => boutiqueStock(s, ctx, h.pid(0))).map(e => e.item)).toEqual(a);
    h.advanceDays(1);
    expect(h.run((s, ctx) => boutiqueStock(s, ctx, h.pid(0))).map(e => e.item)).not.toEqual(a);
  });

  it('filters by level, never sells Legendario or non-shop pieces', () => {
    const h = createHarness({ profiles: 2 });
    h.run((s, ctx) => grantReward(s, ctx, h.pid(1), { xp: xpForLevel(6) }, 'other'));
    let highSawLeveled = false;
    for (let d = 0; d < 20; d++) {
      const low = h.run((s, ctx) => boutiqueStock(s, ctx, h.pid(0)));
      const high = h.run((s, ctx) => boutiqueStock(s, ctx, h.pid(1)));
      for (const e of low) {
        const def = h.data.items[e.item];
        expect(def.minLevel ?? 1).toBeLessThanOrEqual(1);
        expect(def.rarity).toBeLessThan(4);
        expect(def.sources).toContain('shop');
      }
      if (high.some(e => (h.data.items[e.item].minLevel ?? 1) > 1)) highSawLeveled = true;
      // the level filter only removes: the higher level sees the lower level's pieces that fit its 8 slots first
      const lowSet = new Set(low.map(e => e.item));
      expect(high.filter(e => (h.data.items[e.item].minLevel ?? 1) <= 1).every(e => lowSet.has(e.item))).toBe(true);
      h.advanceDays(1);
    }
    expect(highSawLeveled).toBe(true);
  });

  it('buying: costs pearls, outfit once only, never below zero', () => {
    const h = createHarness({ profiles: 1 });
    const item = h.run((s, ctx) => boutiqueStock(s, ctx, h.pid()))[0];
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { pearls: 1000 }, 'other'));
    const p0 = prof(h).wallet.pearls;
    expect(h.run((s, ctx) => buyItem(s, ctx, h.pid(), item.item))).toEqual({ ok: true, value: { spent: item.price } });
    expect(prof(h).wallet.pearls).toBe(p0 - item.price);
    expect(prof(h).fresh).toContain(item.item);
    expect(h.run((s, ctx) => buyItem(s, ctx, h.pid(), item.item))).toEqual({ ok: false, error: 'already_done' });
    expect(h.run((s, ctx) => buyItem(s, ctx, h.pid(), 'o_r4_0'))).toEqual({ ok: false, error: 'not_found' });
    h.run(s => { s.profiles[h.pid()].wallet.pearls = 5; });
    expect(h.run((s, ctx) => buyItem(s, ctx, h.pid(), 'cupcake'))).toEqual({ ok: false, error: 'not_enough_pearls' });
    expect(prof(h).wallet.pearls).toBe(5);
  });

  it('Tiendita sells seeds and treats in any quantity', () => {
    const h = createHarness({ profiles: 1 });
    expect(h.run((s, ctx) => tienditaStock(s, ctx, h.pid())).map(e => e.item)).toEqual(['seed_daisy', 'seed_carrot', 'cupcake']);
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { pearls: 100 }, 'other'));
    expect(h.run((s, ctx) => buyItem(s, ctx, h.pid(), 'seed_daisy', 3)).ok).toBe(true);
    expect(h.run((s, ctx) => buyItem(s, ctx, h.pid(), 'seed_daisy', 0))).toEqual({ ok: false, error: 'invalid' });
    expect(prof(h).inventory.seed_daisy).toBe(3);
  });
});

describe('selling finds', () => {
  it('only finds, by rarity or own sell price; outfits never', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { items: [{ item: 'shell_b', qty: 2 }, { item: 'coin', qty: 1 }] }, 'other'));
    const p0 = prof(h).wallet.pearls;
    expect(h.run((s, ctx) => sellItem(s, ctx, h.pid(), 'shell_b', 2))).toEqual({ ok: true, value: { pearls: 12, sold: 2, capped: false } });
    expect(h.run((s, ctx) => sellItem(s, ctx, h.pid(), 'coin'))).toEqual({ ok: true, value: { pearls: 9, sold: 1, capped: false } });
    expect(prof(h).wallet.pearls).toBe(p0 + 21);
    expect(prof(h).inventory.shell_b).toBeUndefined();
    expect(h.run((s, ctx) => sellItem(s, ctx, h.pid(), 'shell_b'))).toEqual({ ok: false, error: 'not_owned' });
    expect(h.run((s, ctx) => sellItem(s, ctx, h.pid(), 'st_shirt'))).toEqual({ ok: false, error: 'not_allowed' });
  });
});

describe("Tito's daily basket", () => {
  const give = (h: ReturnType<typeof createHarness>, items: { item: string; qty: number }[]) =>
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { items }, 'other'));

  it('the cap is 120 pearls a day and starts empty', () => {
    const h = createHarness({ profiles: 1 });
    expect(CONFIG.prices.sellPearlsPerDay).toBe(120);
    expect(h.run((s, ctx) => sellBasket(s, ctx, h.pid()))).toEqual({ cap: 120, sold: 0, left: 120 });
  });

  it('sells only the whole units that fit, then refuses with limit_reached; nothing is lost', () => {
    const h = createHarness({ profiles: 1 });
    give(h, [{ item: 'gem', qty: 12 }, { item: 'shell_a', qty: 3 }]); // gem 12 each, shell_a 3
    const p0 = prof(h).wallet.pearls;
    // 12 gems = 144 > 120: 10 fit
    expect(h.run((s, ctx) => sellItem(s, ctx, h.pid(), 'gem', 12))).toEqual({ ok: true, value: { pearls: 120, sold: 10, capped: true } });
    expect(prof(h).inventory.gem).toBe(2);
    expect(prof(h).day.soldPearls).toBe(120);
    expect(h.run((s, ctx) => sellItem(s, ctx, h.pid(), 'gem'))).toEqual({ ok: false, error: 'limit_reached' });
    expect(h.run((s, ctx) => sellItem(s, ctx, h.pid(), 'shell_a'))).toEqual({ ok: false, error: 'limit_reached' });
    expect(prof(h).inventory.gem).toBe(2);
    expect(prof(h).inventory.shell_a).toBe(3);
    expect(prof(h).wallet.pearls).toBe(p0 + 120);
    expect(h.run((s, ctx) => sellBasket(s, ctx, h.pid()))).toEqual({ cap: 120, sold: 120, left: 0 });
  });

  it('a cheaper find still fits when a dearer one does not', () => {
    const h = createHarness({ profiles: 1 });
    give(h, [{ item: 'gem', qty: 10 }, { item: 'coin', qty: 1 }, { item: 'shell_a', qty: 5 }]);
    expect(h.run((s, ctx) => sellItem(s, ctx, h.pid(), 'gem', 9)).ok).toBe(true); // 108, 12 left
    expect(h.run((s, ctx) => sellItem(s, ctx, h.pid(), 'coin')).ok).toBe(true); // 9, 3 left
    expect(h.run((s, ctx) => sellItem(s, ctx, h.pid(), 'gem'))).toEqual({ ok: false, error: 'limit_reached' });
    expect(h.run((s, ctx) => sellItem(s, ctx, h.pid(), 'shell_a', 5))).toEqual({ ok: true, value: { pearls: 3, sold: 1, capped: true } });
  });

  it('the basket empties with the new day', () => {
    const h = createHarness({ profiles: 1 });
    give(h, [{ item: 'gem', qty: 20 }]);
    expect(h.run((s, ctx) => sellItem(s, ctx, h.pid(), 'gem', 20)).ok).toBe(true);
    expect(prof(h).inventory.gem).toBe(10);
    h.advanceDays(1);
    expect(h.run((s, ctx) => sellBasket(s, ctx, h.pid())).left).toBe(120);
    expect(h.run((s, ctx) => sellItem(s, ctx, h.pid(), 'gem', 10))).toEqual({ ok: true, value: { pearls: 120, sold: 10, capped: false } });
    expect(prof(h).day.soldPearls).toBe(120);
  });

  it('sellMany sells in the given order until full and reports what is left; the preview agrees', () => {
    const h = createHarness({ profiles: 1 });
    give(h, [{ item: 'coin', qty: 10 }, { item: 'shell_a', qty: 10 }]); // 90 + 30 = 120 exactly
    give(h, [{ item: 'shell_b', qty: 4 }]); // 24 more
    const list = [{ item: 'coin', qty: 10 }, { item: 'shell_b', qty: 4 }, { item: 'shell_a', qty: 10 }];
    const preview = h.run((s, ctx) => sellPreview(s, ctx, h.pid(), list));
    // coin 90 → 30 left; shell_b 6 each: 4 fit (24) → 6 left; shell_a 3 each: 2 fit
    expect(preview).toEqual({ pearls: 120, sold: 16, left: 8, capped: true });
    const r = h.run((s, ctx) => sellMany(s, ctx, h.pid(), list));
    expect(r).toEqual({ ok: true, value: preview });
    expect(prof(h).inventory.shell_a).toBe(8);
    expect(h.run((s, ctx) => sellMany(s, ctx, h.pid(), [{ item: 'shell_a', qty: 8 }]))).toEqual({ ok: false, error: 'limit_reached' });
    expect(h.run((s, ctx) => sellMany(s, ctx, h.pid(), [{ item: 'st_shirt', qty: 1 }]))).toEqual({ ok: false, error: 'empty' });
  });

  it('everything that fits sells normally (not capped)', () => {
    const h = createHarness({ profiles: 1 });
    give(h, [{ item: 'shell_a', qty: 5 }, { item: 'coin', qty: 2 }]);
    expect(h.run((s, ctx) => sellMany(s, ctx, h.pid(), [{ item: 'shell_a', qty: 5 }, { item: 'coin', qty: 2 }])))
      .toEqual({ ok: true, value: { pearls: 33, sold: 7, left: 0, capped: false } });
    expect(h.run((s, ctx) => sellBasket(s, ctx, h.pid()))).toEqual({ cap: 120, sold: 33, left: 87 });
  });
});

describe('Premios', () => {
  it('weekly limit per profile (Monday–Sunday), pearls spent, parent delivers', () => {
    const h = createHarness({ profiles: 2, now: localMs(2026, 12, 21, 10) }); // Monday
    const c = h.run((s, ctx) => addCoupon(s, ctx, { title: 'Película', icon: 'movie', price: 50, active: true, weeklyLimit: 2 }));
    if (!c.ok) throw new Error(c.error);
    h.run((s, ctx) => grantReward(s, ctx, h.pid(0), { pearls: 1000 }, 'other'));
    expect(h.run((s, ctx) => buyCoupon(s, ctx, h.pid(0), c.value.id)).ok).toBe(true);
    h.advanceDays(3);
    expect(h.run((s, ctx) => buyCoupon(s, ctx, h.pid(0), c.value.id)).ok).toBe(true);
    h.advanceDays(2); // Saturday
    expect(h.run((s, ctx) => buyCoupon(s, ctx, h.pid(0), c.value.id))).toEqual({ ok: false, error: 'limit_reached' });
    expect(h.run((s, ctx) => couponList(s, ctx, h.pid(0)))[0]).toMatchObject({ boughtThisWeek: 2, canBuy: false });
    h.advanceDays(2); // next Monday
    expect(h.run((s, ctx) => buyCoupon(s, ctx, h.pid(0), c.value.id)).ok).toBe(true);
    // the other twin has no pearls for it
    h.run(s => { s.profiles[h.pid(1)].wallet.pearls = 10; });
    expect(h.run((s, ctx) => buyCoupon(s, ctx, h.pid(1), c.value.id))).toEqual({ ok: false, error: 'not_enough_pearls' });
    const pending = pendingCoupons(h.save);
    expect(pending).toHaveLength(3);
    expect(h.run((s, ctx) => deliverCoupon(s, ctx, h.pid(0), pending[0].coupon.id)).ok).toBe(true);
    expect(h.run((s, ctx) => deliverCoupon(s, ctx, h.pid(0), pending[0].coupon.id))).toEqual({ ok: false, error: 'already_done' });
    expect(pendingCoupons(h.save)).toHaveLength(2);
  });

  it('inactive coupons cannot be bought', () => {
    const h = createHarness({ profiles: 1 });
    const c = h.run((s, ctx) => addCoupon(s, ctx, { title: 'Parque', icon: 'park', price: 10, active: false, weeklyLimit: 2 }));
    if (!c.ok) throw new Error(c.error);
    expect(h.run((s, ctx) => buyCoupon(s, ctx, h.pid(), c.value.id))).toEqual({ ok: false, error: 'not_allowed' });
  });
});
