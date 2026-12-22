/** Laguna Cristal's small things: every find, fish and the lamp builds without NaN, about as heavy as those of the other islands, and is in the model kit. */
import { describe, expect, it } from 'vitest';
import { CATALOGS, itemModel } from '../../src/data';
import { ISLAND_DEFS } from '../../src/data/islands';
import { FIND_MODELS } from '../../src/data/modelKit';
import { rng } from '../../src/engine/kit/geo';
import { buildModel, hasModel, type Model } from '../../src/engine/models';

const FINDS = ['water_lily', 'crystal_flower', 'crystal_dragonfly', 'light_butterfly', 'shiny_snail', 'pitaya', 'tuna_fruit', 'smooth_pebble', 'crystal_point', 'mini_geode', 'moon_drop'];
const FISH = ['fish_neon', 'fish_glass', 'fish_discus', 'fish_betta', 'fish_gar', 'fish_diamond'];
const tris = (m: Model): number => (m.hard?.triCount ?? 0) + (m.soft?.triCount ?? 0);
const finite = (m: Model): boolean => [m.hard, m.soft].every(g => !g || (g.pos.every(Number.isFinite) && g.nor.every(Number.isFinite) && g.colr.every(Number.isFinite)));

describe('Laguna Cristal models', () => {
  it('finds, fish and the lamp are registered, build cleanly and stay light', () => {
    const kit = new Set(FIND_MODELS.map(m => m.id));
    for (const id of [...FINDS, ...FISH, 'fu_lamp_geode']) {
      expect(hasModel(id), id).toBe(true);
      const item = CATALOGS.itemList.find(i => itemModel(i.id) === id)!;
      expect(item, `${id} has an item`).toBeDefined();
      if (item.kind === 'find') expect(kit.has(id), id).toBe(true);
      for (const seed of [1, 42]) { const m = buildModel(id, {}, rng(seed)); expect(finite(m), id).toBe(true); expect(tris(m), `${id} triangles`).toBeLessThanOrEqual(FISH.includes(id) ? 7000 : id === 'fu_lamp_geode' ? 4400 : 3700); expect(tris(m), id).toBeGreaterThan(20); }
    }
  });

  it('every model the island places exists', () => {
    const def = ISLAND_DEFS.numeros!;
    for (const p of [...def.props, ...(def.festive ?? [])]) expect(hasModel(p.model), p.model).toBe(true);
  });
});
