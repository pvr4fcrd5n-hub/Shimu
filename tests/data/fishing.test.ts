/**
 * Pesca catalog: the pools of src/data/fishing.ts against the items and the island layouts, and the
 * rule that catches come only from fishing (never from a ground spawn, a tree or a box).
 */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { FISHING } from '../../src/data/fishing';
import { BOSQUE } from '../../src/data/islands/bosque';
import { CORAL } from '../../src/data/islands/coral';
import { CUMBRE } from '../../src/data/islands/cumbre';
import { LAGUNA } from '../../src/data/islands/laguna';
import { SHIMU } from '../../src/data/islands/shimu';
import { CONFIG } from '../../src/core/config';
import type { IslandDef } from '../../src/data/islandDef';
import type { ItemDef } from '../../src/core/types';

const C = CATALOGS;
const LAYOUTS: Record<string, IslandDef> = { shimu: SHIMU, coral: CORAL, bosque: BOSQUE, cumbre: CUMBRE, numeros: LAGUNA };

/** A catch of the Pesca activity: a find with a shadow size (every fish, and the old boot). */
const isCatch = (def: ItemDef | undefined): boolean => def?.find?.size !== undefined;
const catches = C.itemList.filter(isCatch);

describe('fishing pools', () => {
  it('are the catalog\'s, one per spot, with unique spot ids', () => {
    expect(C.fishing).toBe(FISHING);
    expect(new Set(FISHING.map(f => f.spot)).size).toBe(FISHING.length);
  });

  it('hold real items with positive weights that add up to 100, at least perSpot of them, no repeats', () => {
    for (const f of FISHING) {
      for (const e of f.pool) {
        expect(C.items[e.item], `${f.spot} ${e.item}`).toBeDefined();
        expect(C.items[e.item].kind, `${f.spot} ${e.item}`).toBe('find');
        expect(e.weight, `${f.spot} ${e.item}`).toBeGreaterThan(0);
      }
      expect(f.pool.reduce((n, e) => n + e.weight, 0), f.spot).toBe(100);
      expect(f.pool.length, f.spot).toBeGreaterThanOrEqual(CONFIG.fishing.perSpot);
      expect(new Set(f.pool.map(e => e.item)).size, f.spot).toBe(f.pool.length);
      expect(f.label.length, f.spot).toBeGreaterThan(0);
    }
  });

  it('every pool is a "fishing" spot with a cast point on its island, and every fishing spot has a pool', () => {
    for (const f of FISHING) {
      const layout = LAYOUTS[f.island];
      expect(layout, f.island).toBeDefined();
      const spot = layout.spots.find(s => s.id === f.spot);
      expect(spot, `${f.island}/${f.spot}`).toBeDefined();
      expect(spot!.service, f.spot).toBe('fishing');
      expect(spot!.cast, f.spot).toBeDefined();
      expect(Number.isFinite(spot!.cast!.x) && Number.isFinite(spot!.cast!.z), f.spot).toBe(true);
    }
    for (const [island, layout] of Object.entries(LAYOUTS)) {
      for (const s of layout.spots.filter(x => x.service === 'fishing')) {
        expect(FISHING.some(f => f.spot === s.id && f.island === island), `${island}/${s.id} has no pool`).toBe(true);
      }
    }
  });
});

describe('catches (fish and the old boot)', () => {
  it('are every fish plus f_boot, with unique ids', () => {
    const fish = C.itemList.filter(i => i.find?.tag === 'pez');
    expect(fish.length).toBeGreaterThanOrEqual(15);
    expect(catches.map(i => i.id).sort()).toEqual([...fish.map(i => i.id), 'f_boot'].sort());
    const ids = C.itemList.map(i => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('have a shadow size 1..3, an English word and a short true fact', () => {
    for (const def of catches) {
      expect([1, 2, 3], def.id).toContain(def.find!.size);
      expect(def.find!.english?.trim().length ?? 0, def.id).toBeGreaterThan(0);
      expect(def.desc?.trim().length ?? 0, def.id).toBeGreaterThan(0);
      expect([...def.desc!].length, def.id).toBeLessThanOrEqual(90);
      expect(def.sell ?? 0, `${def.id} can be sold`).toBeGreaterThan(0);
    }
  });

  it('are in a pool on one of the islands they live on', () => {
    for (const def of catches) {
      const pools = FISHING.filter(f => f.pool.some(e => e.item === def.id));
      expect(pools.length, `${def.id} is in no pool`).toBeGreaterThan(0);
      expect(pools.some(f => def.find!.islands.includes(f.island)), def.id).toBe(true);
    }
  });

  it('only come from fishing: no ground spawn, tree, box or shop gives one', () => {
    const leaks: string[] = [];
    for (const [island, layout] of Object.entries(LAYOUTS)) {
      for (const f of layout.finds) for (const item of f.items) if (isCatch(C.items[item])) leaks.push(`${island}/${f.id}: ${item}`);
      for (const s of layout.spots) if (s.item && isCatch(C.items[s.item])) leaks.push(`${island}/${s.id}: ${s.item}`);
    }
    for (const id of C.treeTreasures) if (isCatch(C.items[id])) leaks.push(`treeTreasures: ${id}`);
    for (const id of C.tiendita) if (isCatch(C.items[id])) leaks.push(`tiendita: ${id}`);
    for (const def of catches) {
      if (def.price !== undefined) leaks.push(`${def.id} has a price`);
      if (def.sources.some(s => s !== 'find')) leaks.push(`${def.id} sources ${def.sources.join(',')}`);
    }
    // deliver Aventuras would ask for a catch that might not swim anywhere that day
    for (const t of C.questTemplates) if (t.goal.type === 'deliver' && isCatch(C.items[t.goal.item])) leaks.push(`${t.id} asks for ${t.goal.item}`);
    expect(leaks).toEqual([]);
  });
});
