import { describe, expect, it } from 'vitest';
import { grantReward, levelForXp, levelProgress, xpForLevel, xpToNext, normalizeReward } from '../../src/core/economy';
import { CONFIG } from '../../src/core/config';
import { spendPearls } from '../../src/core/common';
import { createHarness, prof } from './fixtures';

describe('level math', () => {
  it('follows 50 + 25·(L−1) per level', () => {
    expect(xpToNext(1)).toBe(50);
    expect(xpToNext(2)).toBe(75);
    expect(xpToNext(10)).toBe(275);
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(2)).toBe(50);
    expect(xpForLevel(3)).toBe(125);
    expect(xpForLevel(4)).toBe(225);
    let total = 0;
    for (let L = 1; L < 30; L++) { expect(xpForLevel(L)).toBe(total); total += xpToNext(L); }
  });

  it('levelForXp boundaries and the cap at 30', () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(49)).toBe(1);
    expect(levelForXp(50)).toBe(2);
    expect(levelForXp(124)).toBe(2);
    expect(levelForXp(125)).toBe(3);
    expect(levelForXp(xpForLevel(30))).toBe(30);
    expect(levelForXp(10_000_000)).toBe(30);
    expect(levelProgress(10_000_000)).toMatchObject({ level: 30, max: true, pct: 1 });
    expect(levelProgress(75)).toMatchObject({ level: 2, into: 25, needed: 75 });
  });
});

describe('grantReward', () => {
  it('adds pearls, stars and the day summary; ignores negative and broken amounts', () => {
    const h = createHarness({ profiles: 1 });
    const p0 = prof(h).wallet.pearls;
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { pearls: 10, stars: 2 }, 'parent'));
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { pearls: -500, stars: -3, xp: NaN } as never, 'other'));
    expect(prof(h).wallet).toEqual({ pearls: p0 + 10, stars: 2 });
    const sum = prof(h).history[h.ctx().day];
    expect(sum.pearls).toBe(10);
    expect(sum.stars).toBe(2);
    expect(normalizeReward({ items: [{ item: 'x', qty: 0 }], boxes: ['huge' as never] })).toEqual({});
  });

  it('crosses several levels at once and pays every level-up (big ones at 5, 10…)', () => {
    const h = createHarness({ profiles: 1 });
    const p0 = prof(h);
    const pearls0 = p0.wallet.pearls, boxes0 = p0.boxes.length;
    h.clearEvents();
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { xp: xpForLevel(6) + 3 }, 'other'));
    const p = prof(h);
    expect(p.level).toBe(6);
    const ups = h.eventsOf('level_up').map(e => e.level);
    expect(ups).toEqual([2, 3, 4, 5, 6]);
    // 4 normal level-ups (15 pearls + Cajita) and level 5 (40 pearls + Cajota)
    expect(p.wallet.pearls - pearls0).toBe(4 * 15 + 40);
    const newBoxes = p.boxes.slice(boxes0).map(b => b.tier).sort();
    expect(newBoxes).toEqual(['big', 'small', 'small', 'small', 'small']);
    // one generic reward toast (the XP), level rewards travel in level_up events
    expect(h.eventsOf('reward')).toHaveLength(1);
  });

  it('never goes past level 30 and pays nothing more there', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { xp: xpForLevel(30) + 5000 }, 'other'));
    expect(prof(h).level).toBe(30);
    const boxes = prof(h).boxes.length;
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { xp: 99999 }, 'other'));
    expect(prof(h).level).toBe(30);
    expect(prof(h).boxes.length).toBe(boxes);
  });

  it('marks newly owned items fresh once and records stickers', () => {
    const h = createHarness({ profiles: 1 });
    h.clearEvents();
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { items: [{ item: 'shell_a', qty: 2 }, { item: 'stk_faro', qty: 1 }] }, 'other'));
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { items: [{ item: 'shell_a', qty: 1 }] }, 'other'));
    const p = prof(h);
    expect(p.inventory.shell_a).toBe(3);
    expect(p.fresh.filter(f => f === 'shell_a')).toHaveLength(1);
    expect(p.album.stickers).toEqual(['stk_faro']);
    expect(h.eventsOf('item_new').map(e => e.item)).toEqual(['shell_a', 'stk_faro']);
  });

  it('unlocks islands by lifetime stars, never `soon` ones', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { stars: 11 }, 'parent'));
    expect(prof(h).islands.unlocked).toEqual(['shimu']);
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { stars: 1 }, 'parent'));
    expect(prof(h).islands.unlocked).toEqual(['shimu', 'coral']);
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { stars: 500 }, 'parent'));
    expect(prof(h).islands.unlocked).toEqual(['shimu', 'coral', 'bosque']);
    expect(h.eventsOf('island_unlocked').map(e => e.island)).toEqual(['coral', 'bosque']);
    // a letter from the balloon pilot announces each new island
    expect(prof(h).mailbox.filter(l => l.from.kind === 'system')).toHaveLength(2);
  });

  it('announces a team milestone when the family total crosses it', () => {
    const h = createHarness({ profiles: 2 });
    h.run((s, ctx) => grantReward(s, ctx, h.pid(0), { stars: 15 }, 'parent'));
    h.clearEvents();
    h.run((s, ctx) => grantReward(s, ctx, h.pid(1), { stars: 5 }, 'parent'));
    expect(h.eventsOf('toast').some(t => t.text.includes('Faro'))).toBe(true);
  });

  it('pearls can never go negative', () => {
    const h = createHarness({ profiles: 1 });
    const p = prof(h);
    const copy = JSON.parse(JSON.stringify(p));
    expect(spendPearls(copy, copy.wallet.pearls + 1)).toBe(false);
    const before = copy.wallet.pearls;
    expect(spendPearls(copy, -5)).toBe(false); // a negative "spend" must not add pearls
    expect(spendPearls(copy, NaN)).toBe(false);
    expect(copy.wallet.pearls).toBe(before);
    expect(spendPearls(copy, before)).toBe(true);
    expect(copy.wallet.pearls).toBe(0);
  });

  it('unknown profile is refused', () => {
    const h = createHarness({ profiles: 1 });
    expect(h.run((s, ctx) => grantReward(s, ctx, 'nope', { pearls: 5 }, 'other'))).toEqual({ ok: false, error: 'not_found' });
  });

  it('CONFIG mirrors the design numbers it is easy to get wrong', () => {
    expect(CONFIG.lifeReward[3]).toEqual({ pearls: 22, stars: 3, xp: 30 });
    expect(CONFIG.boxes.tiers.big.firstOdds).toEqual([0, 0, 85, 15]);
    expect(CONFIG.friendship.levels).toEqual([4, 12, 26, 46, 72]);
    expect(CONFIG.team.milestones.map(m => m.stars)).toEqual([20, 50, 100, 170, 260, 370, 500, 700, 950, 1250, 1600]);
  });
});
