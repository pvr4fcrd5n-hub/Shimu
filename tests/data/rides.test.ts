import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/core/config';
import { OUTFIT_SLOTS } from '../../src/core/types';
import { CATALOGS, boxPool, itemColors, shopPool } from '../../src/data/index';
import { RIDE_MODELS } from '../../src/data/modelKit';

const rides = CATALOGS.itemList.filter(i => i.outfit?.slot === 'ride');

describe('Paseos: the catalog', () => {
  it('ten rides, one for each model, the slot last of all', () => {
    expect(rides).toHaveLength(10);
    expect(OUTFIT_SLOTS.at(-1)).toBe('ride');
    expect(rides.map(r => r.outfit!.model).sort()).toEqual(RIDE_MODELS.map(m => m.id).sort());
    for (const r of rides) {
      expect(r.id).toMatch(/^o_ride_/);
      expect(itemColors(r.id)).toHaveLength(RIDE_MODELS.find(m => m.id === r.outfit!.model)!.colors.length);
      for (const c of itemColors(r.id)) expect(c, r.id).toMatch(/^#[0-9A-F]{6}$/i);
      expect(r.desc?.length, r.id).toBeGreaterThan(5);
    }
  });

  it('priced by rarity, opening from level 2 to 15, only ever bought', () => {
    const [lo, hi] = CONFIG.ride.levels;
    for (const r of rides) {
      const [min, max] = CONFIG.ride.prices[r.rarity];
      expect(r.price, r.id).toBeGreaterThanOrEqual(min);
      expect(r.price, r.id).toBeLessThanOrEqual(max);
      expect(r.minLevel, r.id).toBeGreaterThanOrEqual(lo);
      expect(r.minLevel, r.id).toBeLessThanOrEqual(hi);
      expect(r.sources, r.id).toEqual(['shop']);
    }
    expect(Math.min(...rides.map(r => r.minLevel!))).toBe(lo);
    expect(Math.max(...rides.map(r => r.minLevel!))).toBe(hi);
    const ids = new Set(rides.map(r => r.id));
    expect([...shopPool(), ...boxPool()].some(i => ids.has(i.id))).toBe(false);
  });
});
