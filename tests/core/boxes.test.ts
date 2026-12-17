import { describe, expect, it } from 'vitest';
import { boxPool, openBox, rollBox, PITY_STAT } from '../../src/core/boxes';
import { CONFIG } from '../../src/core/config';
import type { Ctx } from '../../src/core/ctx';
import type { BoxTier } from '../../src/core/types';
import { createRng } from '../../src/core/util/rng';
import { createNullLearning } from '../../src/core/learning';
import { createHarness, fixtureCatalogs, localMs, prof, type Harness } from './fixtures';

const MARCH = localMs(2027, 3, 10, 10);
const data = fixtureCatalogs();
const rarityOf = (id: string) => data.items[id].rarity;

function bareCtx(seed: number, day = '2027-03-10'): Ctx {
  return { now: MARCH, day, rng: createRng(seed), data, learning: createNullLearning(), emit: () => {} };
}

function giveBoxes(h: Harness, tier: BoxTier, n: number): void {
  h.run(s => {
    const p = s.profiles[h.pid()];
    for (let i = 0; i < n; i++) p.boxes.push({ id: `b${p.boxes.length}_${i}`, tier, source: 'test', at: 0 });
  });
}

function openAll(h: Harness): void {
  while (prof(h).boxes.length) {
    const id = prof(h).boxes[0].id;
    const r = h.run((s, ctx) => openBox(s, ctx, h.pid(), id));
    if (!r.ok) throw new Error(r.error);
  }
}

describe('boxes', () => {
  it('rarity odds follow the tier table (no pity)', () => {
    const ctx = bareCtx(42);
    const counts = [0, 0, 0, 0];
    const N = 20000;
    for (let i = 0; i < N; i++) {
      const { loot } = rollBox(ctx, 'small', {}, false, ctx.day);
      counts[rarityOf(loot.items[0].item) - 1]++;
    }
    expect(counts[0] / N).toBeCloseTo(0.72, 1);
    expect(counts[1] / N).toBeCloseTo(0.24, 1);
    expect(counts[2] / N).toBeGreaterThan(0.025);
    expect(counts[2] / N).toBeLessThan(0.055);
    expect(counts[3]).toBe(0);
  });

  it('a Cajota always starts with Raro or Legendario; pearls stay in the tier range', () => {
    const ctx = bareCtx(7);
    for (let i = 0; i < 3000; i++) {
      const { loot } = rollBox(ctx, 'big', {}, false, ctx.day);
      expect(loot.items).toHaveLength(3);
      expect(rarityOf(loot.items[0].item)).toBeGreaterThanOrEqual(3);
      expect(new Set(loot.items.map(x => x.item)).size).toBe(3);
      expect(loot.pearls).toBeGreaterThanOrEqual(35);
      expect(loot.pearls).toBeLessThanOrEqual(50);
    }
  });

  it('never gives a piece the profile owns while unowned pieces remain; then converts to pearls', () => {
    const h = createHarness({ profiles: 1, now: MARCH });
    const pool = boxPool(h.ctx(), '2027-03-10').map(d => d.id);
    expect(pool.length).toBe(40);
    const seen = new Set<string>();
    let opened = 0;
    while (seen.size < pool.length) {
      giveBoxes(h, 'medium', 1);
      const id = prof(h).boxes[prof(h).boxes.length - 1].id;
      const r = h.run((s, ctx) => openBox(s, ctx, h.pid(), id));
      if (!r.ok) throw new Error(r.error);
      for (const g of r.value.items) {
        expect(seen.has(g.item)).toBe(false);
        seen.add(g.item);
      }
      expect(r.value.duplicatesConverted).toEqual([]);
      opened++;
      expect(opened).toBeLessThan(40);
    }
    // everything owned: pearls instead, by rolled rarity
    for (let i = 0; i < 50; i++) {
      giveBoxes(h, 'small', 1);
      const pearls0 = prof(h).wallet.pearls;
      const id = prof(h).boxes[prof(h).boxes.length - 1].id;
      const r = h.run((s, ctx) => openBox(s, ctx, h.pid(), id));
      if (!r.ok) throw new Error(r.error);
      expect(r.value.items).toEqual([]);
      expect(r.value.duplicatesConverted).toHaveLength(1);
      const conv = CONFIG.boxes.ownedAllPearls[rarityOf(r.value.duplicatesConverted[0].item) - 1];
      expect([10, 20, 40]).toContain(conv); // a Cajita never rolls Legendario
      expect(r.value.pearls - conv).toBeGreaterThanOrEqual(6);
      expect(r.value.pearls - conv).toBeLessThanOrEqual(12);
      expect(prof(h).wallet.pearls).toBe(pearls0 + r.value.pearls);
    }
  });

  it('pity: never more than 8 boxes in a row without a Raro or better (thousands of seeded opens)', () => {
    for (const seed of [1, 2, 3]) {
      const h = createHarness({ profiles: 1, now: MARCH, seed });
      let drought = 0, maxDrought = 0, forcedHits = 0;
      for (let i = 0; i < 800; i++) {
        // keep the pool full so rarity, not exhaustion, decides
        h.run(s => { const p = s.profiles[h.pid()]; for (const k of Object.keys(p.inventory)) if (k.startsWith('o_')) delete p.inventory[k]; });
        const pityBefore = (prof(h).stats[PITY_STAT] ?? 0) >= CONFIG.boxes.pityBoxes;
        giveBoxes(h, 'small', 1);
        const id = prof(h).boxes[prof(h).boxes.length - 1].id;
        const r = h.run((s, ctx) => openBox(s, ctx, h.pid(), id));
        if (!r.ok) throw new Error(r.error);
        const rare = r.value.items.some(g => rarityOf(g.item) >= 3);
        if (pityBefore) { expect(rare).toBe(true); forcedHits++; }
        drought = rare ? 0 : drought + 1;
        maxDrought = Math.max(maxDrought, drought);
      }
      expect(maxDrought).toBeLessThanOrEqual(CONFIG.boxes.pityBoxes);
      expect(forcedHits).toBeGreaterThan(10); // pity really kicked in
    }
  });

  it('is deterministic under the same rng seed', () => {
    const a = rollBox(bareCtx(99), 'big', {}, false, '2027-03-10').loot;
    const b = rollBox(bareCtx(99), 'big', {}, false, '2027-03-10').loot;
    expect(a).toEqual(b);
  });

  it('seasonal pieces only drop in season', () => {
    const inSeason = boxPool(bareCtx(1), '2026-12-20').map(d => d.id);
    const offSeason = boxPool(bareCtx(1), '2027-03-10').map(d => d.id);
    expect(inSeason).toContain('o_fiesta_box');
    expect(offSeason).not.toContain('o_fiesta_box');
  });

  it('opening removes the box, emits box_opened and grants once; unknown box is refused', () => {
    const h = createHarness({ profiles: 1, now: MARCH });
    const welcome = prof(h).boxes[0];
    expect(welcome.source).toBe('welcome');
    h.clearEvents();
    const r = h.run((s, ctx) => openBox(s, ctx, h.pid(), welcome.id));
    expect(r.ok).toBe(true);
    expect(prof(h).boxes).toHaveLength(0);
    expect(h.eventsOf('box_opened')).toHaveLength(1);
    expect(h.eventsOf('reward')).toHaveLength(0);
    expect(h.run((s, ctx) => openBox(s, ctx, h.pid(), welcome.id))).toEqual({ ok: false, error: 'not_found' });
    openAll(h);
  });
});
