/**
 * Juegos de pensar in the world: Isla Shimu's games table (the 'games' spot and its prop), where it
 * stands, and the Aventuras that send the player to a spot.
 */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { BOSQUE } from '../../src/data/islands/bosque';
import { CORAL } from '../../src/data/islands/coral';
import { CUMBRE } from '../../src/data/islands/cumbre';
import { LAGUNA } from '../../src/data/islands/laguna';
import { SHIMU } from '../../src/data/islands/shimu';
import type { IslandDef, PropPlacement } from '../../src/data/islandDef';
import { rng } from '../../src/engine/kit/geo';
import { buildModel, hasModel } from '../../src/engine/models';
import { heightFromField, landField } from '../../src/engine/world/terrain';
import { Nav, type Collider } from '../../src/engine/world/nav';

const def = SHIMU;
const LAYOUTS: IslandDef[] = [SHIMU, CORAL, BOSQUE, CUMBRE, LAGUNA];

/** Colliders as the engine builds them (src/engine/world/island.ts `place`), tagged with their prop. */
function collidersOf(props: PropPlacement[]): (Collider & { prop: PropPlacement })[] {
  const out: (Collider & { prop: PropPlacement })[] = [];
  for (const p of props) {
    const m = buildModel(p.model, p.params ?? {}, rng(1));
    const s = p.s ?? 1, rot = p.rot ?? 0, cos = Math.cos(rot), sin = Math.sin(rot);
    const solid = p.solid ?? (m.radius ?? 0) * s;
    if (solid > 0) out.push({ x: p.x, z: p.z, r: solid, prop: p });
    if (p.solid !== 0) for (const [cx, cz, cr] of m.colliders ?? []) out.push({ x: p.x + (cx * cos + cz * sin) * s, z: p.z + (-cx * sin + cz * cos) * s, r: cr * s, prop: p });
  }
  return out;
}

const land = (x: number, z: number) => heightFromField(def, landField(def, x, z), x, z);
const inPond = (x: number, z: number, pad = 0) => (def.ponds ?? []).some(p => Math.hypot(x - p.x, z - p.z) < p.r + pad);

describe('Isla Shimu: the games table', () => {
  const spots = def.spots.filter(s => s.service === 'games');
  const spot = spots[0];
  const prop = def.props.find(p => p.id === spot?.prop);

  it('has exactly one "games" spot, on a prop with a registered model', () => {
    expect(spots.map(s => s.id)).toEqual(['sh_games']);
    expect(spot.label).toBe('Mesa de juegos');
    expect(prop, 'games spot prop').toBeDefined();
    expect(prop!.model).toBe('games_table');
    expect(hasModel(prop!.model)).toBe(true);
    expect(() => buildModel(prop!.model, prop!.params ?? {}, rng(1))).not.toThrow();
    // spot ids are unique on the island
    const ids = def.spots.map(s => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    // it is no seasonal spot: the table is there all year
    expect(spot.season).toBeUndefined();
  });

  it('stands on land, outside the ponds, and no other solid prop sits on the table or its spot', () => {
    expect(land(prop!.x, prop!.z)).toBeGreaterThanOrEqual(0.15);
    expect(land(spot.x, spot.z)).toBeGreaterThanOrEqual(0.15);
    expect(inPond(prop!.x, prop!.z, 1.5)).toBe(false);
    expect(inPond(spot.x, spot.z, 0.5)).toBe(false);
    const others = collidersOf(def.props.filter(p => p !== prop));
    const tableR = Math.max(1, ...collidersOf([prop!]).map(c => Math.hypot(c.x - prop!.x, c.z - prop!.z) + c.r));
    const onTable = others.filter(c => Math.hypot(c.x - prop!.x, c.z - prop!.z) < c.r + tableR);
    expect(onTable.map(c => c.prop.id ?? c.prop.model)).toEqual([]);
    // the friends do not stand inside it either
    for (const n of def.npcs) expect(Math.hypot(n.x - prop!.x, n.z - prop!.z), n.npc).toBeGreaterThan(tableR);
  });

  it('can be walked to from the spawn', () => {
    const nav = new Nav({
      half: def.half,
      ground: (x, z) => Math.abs(x) <= def.half - 1 && Math.abs(z) <= def.half - 1 && land(x, z) >= 0.15 && !inPond(x, z, 0.3),
    }, collidersOf(def.props), 0.3);
    const from = nav.nearestOpen(def.spawn.x, def.spawn.z, 2)!;
    expect(from).toBeTruthy();
    const r = spot.r ?? 1.6;
    let reached = false;
    for (let a = 0; a < 16 && !reached; a++) for (const d of [r * 0.5, r * 0.8]) {
      const tx = spot.x + Math.cos((a / 16) * Math.PI * 2) * d, tz = spot.z + Math.sin((a / 16) * Math.PI * 2) * d;
      if (!nav.free(tx, tz)) continue;
      const path = nav.path(from[0], from[1], tx, tz);
      if (path && path.length) { reached = true; break; }
    }
    expect(reached).toBe(true);
  });
});

describe('Aventuras that send the player to a spot', () => {
  it('every visit goal names a spot that exists on its island', () => {
    const byIsland = new Map(LAYOUTS.map(d => [d.id, new Set(d.spots.map(s => s.id))]));
    const wrong = CATALOGS.questTemplates.filter(t => t.goal.type === 'visit').filter(t => {
      const ids = byIsland.get(t.island);
      return !ids || !ids.has((t.goal as { spot: string }).spot);
    }).map(t => `${t.id} → ${(t.goal as { spot: string }).spot}`);
    expect(wrong).toEqual([]);
  });

  it('at least one Aventura sends the player to the games table, with Doctora Luna', () => {
    const toTable = CATALOGS.questTemplates.filter(t => t.goal.type === 'visit' && t.goal.spot === 'sh_games');
    expect(toTable.length).toBeGreaterThanOrEqual(1);
    for (const t of toTable) {
      expect(t.island, t.id).toBe('shimu');
      expect(t.npc, t.id).toBe('luna');
    }
  });
});
