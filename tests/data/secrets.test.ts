/** Secretos: every hidden duck and every place of a secret stands where a player can get to it, and nothing stands on a duck. */
import { describe, expect, it } from 'vitest';
import { DUCKS, PLACES } from '../../src/data/secrets';
import { islandLayout } from '../../src/data/islands';
import type { IslandDef, PropPlacement } from '../../src/data/islandDef';
import { rng } from '../../src/engine/kit/geo';
import { buildModel, hasModel } from '../../src/engine/models';
import { heightFromField, landField } from '../../src/engine/world/terrain';
import { Nav, type Collider } from '../../src/engine/world/nav';

function collidersOf(props: PropPlacement[]): Collider[] {
  const out: Collider[] = [];
  for (const p of props) {
    const m = buildModel(p.model, p.params ?? {}, rng(1));
    const s = p.s ?? 1, rot = p.rot ?? 0, cos = Math.cos(rot), sin = Math.sin(rot);
    const solid = p.solid ?? (m.radius ?? 0) * s;
    if (solid > 0) out.push({ x: p.x, z: p.z, r: solid });
    if (p.solid !== 0) for (const [cx, cz, cr] of m.colliders ?? []) out.push({ x: p.x + (cx * cos + cz * sin) * s, z: p.z + (-cx * sin + cz * cos) * s, r: cr * s });
  }
  return out;
}

const worlds = new Map<string, { def: IslandDef; nav: Nav; solid: Collider[]; land(x: number, z: number): number; pond(x: number, z: number): boolean }>();
function world(id: string) {
  let w = worlds.get(id);
  if (w) return w;
  const def = islandLayout(id)!;
  const solid = collidersOf(def.props);
  const land = (x: number, z: number) => heightFromField(def, landField(def, x, z), x, z);
  const pond = (x: number, z: number) => (def.ponds ?? []).some(p => Math.hypot(x - p.x, z - p.z) < p.r + 0.3);
  const deck = (x: number, z: number) => (def.decks ?? []).some(d => { const c = Math.cos(d.rot ?? 0), s = Math.sin(d.rot ?? 0), dx = x - d.x, dz = z - d.z; return Math.abs(dx * c - dz * s) <= d.w / 2 - 0.2 && Math.abs(dx * s + dz * c) <= d.d / 2 - 0.2; });
  const nav = new Nav({ half: def.half, ground: (x, z) => deck(x, z) || (Math.abs(x) <= def.half - 1 && Math.abs(z) <= def.half - 1 && land(x, z) >= 0.15 && !pond(x, z)) }, solid, 0.3);
  w = { def, nav, solid, land, pond };
  worlds.set(id, w);
  return w;
}
/** How near the player can get to a point, walking from where the island starts. */
function reach(id: string, x: number, z: number): number {
  const { def, nav } = world(id);
  const path = nav.path(def.spawn.x, def.spawn.z, x, z);
  if (!path) return Infinity;
  const end = path[path.length - 1] ?? [def.spawn.x, def.spawn.z];
  return Math.hypot(end[0] - x, end[1] - z);
}

describe('the ducks\' hiding places', () => {
  it.each(DUCKS)('$id: on land, inside nothing, and near enough to walk up to', d => {
    const w = world(d.island);
    expect(w.land(d.x, d.z)).toBeGreaterThanOrEqual(0.15);
    expect(w.pond(d.x, d.z)).toBe(false);
    for (const c of w.solid) expect(Math.hypot(c.x - d.x, c.z - d.z) - c.r, `thing at ${c.x},${c.z}`).toBeGreaterThan(0.08);
    // a duck is found from 1.7 away: the player gets well inside of it
    expect(reach(d.island, d.x, d.z)).toBeLessThan(1.2);
    // half behind something: a prop of some size stands close by
    expect(w.def.props.some(p => Math.hypot(p.x - d.x, p.z - d.z) < 4.2)).toBe(true);
    for (const s of w.def.spots) if (s.service !== 'none') expect(Math.hypot(s.x - d.x, s.z - d.z), s.id).toBeGreaterThan(1.2);
    for (const n of w.def.npcs) expect(Math.hypot(n.x - d.x, n.z - d.z), n.npc).toBeGreaterThan(1.6);
    expect(hasModel(`duck_${d.id}`)).toBe(true);
  });
});

describe('the places of the secrets', () => {
  const walk = Object.entries(PLACES).filter(([k]) => !['moon', 'octopus', 'bigDuck', 'pond'].includes(k)) as [string, { island: string; x: number; z: number; r: number }][];
  it.each(walk)('%s can be reached', (_k, q) => { expect(reach(q.island, q.x, q.z)).toBeLessThan(q.r - 0.3); });
  it('what floats is on open water', () => {
    for (const q of [PLACES.moon, PLACES.octopus, PLACES.bigDuck]) expect(world('shimu').land(q.x, q.z)).toBeLessThan(0);
  });
  it('the pond of the ducks is the real one', () => {
    expect(world('shimu').def.ponds!.some(p => p.x === PLACES.pond.x && p.z === PLACES.pond.z && p.r > PLACES.pond.r)).toBe(true);
  });
});
