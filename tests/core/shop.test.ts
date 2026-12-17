import { describe, expect, it } from 'vitest';
import { boutiqueStock, buyCoupon, buyItem, couponList, deliverCoupon, pendingCoupons, sellItem, tienditaStock } from '../../src/core/shop';
import { addCoupon } from '../../src/core/family';
import { grantReward, xpForLevel } from '../../src/core/economy';
import { createHarness, localMs, prof } from './fixtures';

describe('Boutique', () => {
  it('8 pieces, deterministic per day, the same for both twins at the same level, changes by day', () => {
    const h = createHarness({ profiles: 2 });
    const a = h.run((s, ctx) => boutiqueStock(s, ctx, h.pid(0))).map(e => e.item);
    const b = h.run((s, ctx) => boutiqueStock(s, ctx, h.pid(1))).map(e => e.item);
    expect(a).toHaveLength(8);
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
    expect(h.run((s, ctx) => sellItem(s, ctx, h.pid(), 'shell_b', 2))).toEqual({ ok: true, value: { pearls: 12 } });
    expect(h.run((s, ctx) => sellItem(s, ctx, h.pid(), 'coin'))).toEqual({ ok: true, value: { pearls: 9 } });
    expect(prof(h).wallet.pearls).toBe(p0 + 21);
    expect(prof(h).inventory.shell_b).toBeUndefined();
    expect(h.run((s, ctx) => sellItem(s, ctx, h.pid(), 'shell_b'))).toEqual({ ok: false, error: 'not_owned' });
    expect(h.run((s, ctx) => sellItem(s, ctx, h.pid(), 'st_shirt'))).toEqual({ ok: false, error: 'not_allowed' });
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
