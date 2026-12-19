/**
 * Cumbre Estelar models: every prop and find model the island needs exists, builds without NaN,
 * stays in its triangle budget, and every model id any island places is registered.
 */
import { describe, expect, it } from 'vitest';
import { rng } from '../../src/engine/kit/geo';
import { buildModel, hasModel, type Model } from '../../src/engine/models';
import { FIND_MODELS } from '../../src/data/modelKit';
import { ISLAND_DEFS } from '../../src/data/islands';

const PROPS = [
  'big_telescope', 'star_deck', 'star_lantern', 'pine_snowy', 'snow_bush', 'crag_spire', 'ice_crystal', 'cloud_puff',
  'estela_cabin', 'hotspring_rim', 'hotspring_steam', 'campfire', 'log_seat', 'snowman', 'sled', 'snowball_pile',
  'lookout_rail', 'lookout_arch', 'star_pennants', 'cairn', 'welcome_sign_cumbre', 'alpine_flowers', 'snow_tuft',
];
const FINDS = ['star_fragment', 'ice_crystal_item', 'snow_flower', 'firefly'];
/** Hero and one-off props may use up to about 4.4k triangles, the rest about 1.5k (static parts only). */
const HERO = new Set(['big_telescope', 'crag_spire', 'estela_cabin', 'star_deck', 'hotspring_rim']);

const tris = (m: Model): number => (m.hard?.triCount ?? 0) + (m.soft?.triCount ?? 0);
const finite = (m: Model): boolean => [m.hard, m.soft].every(g => !g || (g.pos.every(Number.isFinite) && g.nor.every(Number.isFinite) && g.colr.every(Number.isFinite)));

describe('Cumbre Estelar models', () => {
  it('every prop and find model is registered and builds cleanly with several seeds and params', () => {
    for (const id of [...PROPS, ...FINDS]) {
      expect(hasModel(id), id).toBe(true);
      for (const seed of [1, 7, 42]) {
        for (const p of [{}, { snow: 0 }, { snow: 1, n: 2 }, { n: 4, r: 1.6 }]) {
          const m = buildModel(id, p, rng(seed));
          expect(finite(m), `${id} ${seed} ${JSON.stringify(p)}`).toBe(true);
          const limit = HERO.has(id) ? 4400 : FINDS.includes(id) ? 2000 : 1600;
          expect(tris(m), `${id} triangles`).toBeLessThanOrEqual(limit);
          if (m.dyn) {
            const d = m.dyn();
            d.update?.(0.016, 3.3);
            expect(d.obj, id).toBeDefined();
          }
        }
      }
    }
  });

  it('the new find models are listed in the model kit', () => {
    const kit = new Set(FIND_MODELS.map(m => m.id));
    for (const id of FINDS) expect(kit.has(id), id).toBe(true);
  });

  it('the star deck is flat enough to walk on and the telescope blocks walking', () => {
    const deck = buildModel('star_deck');
    // the walking surface (the mosaic) stays under the feet and their ground shadow (0.025 up, the
    // placement sits 0.01 under the ground); only the low stone curb round its edge rises a few cm
    expect(deck.hard!.bounds().max.y).toBeLessThanOrEqual(0.1);
    const pos = deck.hard!.pos;
    let inner = -1, innerCount = 0;
    for (let i = 0; i < pos.length; i += 3) {
      if (Math.hypot(pos[i], pos[i + 2]) < 2.34) { inner = Math.max(inner, pos[i + 1]); innerCount++; }
    }
    expect(innerCount).toBeGreaterThan(100);
    expect(inner).toBeLessThanOrEqual(0.034);
    expect(inner).toBeGreaterThan(0.012);
    expect(deck.radius ?? 0).toBe(0);
    expect(buildModel('big_telescope').radius).toBeGreaterThan(0.7);
  });

  it('every model any island places or scatters is registered', () => {
    const missing: string[] = [];
    for (const def of Object.values(ISLAND_DEFS)) {
      for (const p of [...def.props, ...(def.festive ?? [])]) if (!hasModel(p.model)) missing.push(`${def.id}: ${p.model}`);
      for (const s of def.scatter ?? []) for (const m of s.models) if (!hasModel(m)) missing.push(`${def.id}: ${m}`);
    }
    expect(missing).toEqual([]);
  });
});
