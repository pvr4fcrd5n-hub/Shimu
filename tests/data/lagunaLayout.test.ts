/**
 * Laguna Cristal layout: the spots Aventuras and saves use, enough finds of every kind and none of them in the way
 * (paths, the bowling alley, the stage of the crystals, inside a prop), and everything reachable on foot from the
 * balloon — over the bridges and the pier — in and out of the fiesta season, with the real model footprints.
 */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { LAGUNA as def } from '../../src/data/islands/laguna';
import type { PropPlacement } from '../../src/data/islandDef';
import { LAGUNA_SPOTS } from '../../src/data/questTemplates';
import { rng } from '../../src/engine/kit/geo';
import { buildModel } from '../../src/engine/models';
import { heightFromField, landField } from '../../src/engine/world/terrain';
import { Nav, type Collider } from '../../src/engine/world/nav';
import { Island } from '../../src/engine/world/island';
import { spawnItem } from '../../src/core/world';

const FIXED: Record<string, string> = {
  balloon_deck: 'balloon', la_cave: 'none', la_bench: 'geodes', la_chimes: 'chimes', la_lane: 'bowling', la_islet: 'none', la_fish: 'fishing',
};

/** Colliders as the engine builds them (src/engine/world/island.ts `place`). */
function collidersOf(props: PropPlacement[]): Collider[] {
  const out: Collider[] = [];
  for (const p of props) {
    const m = buildModel(p.model, p.params ?? {}, rng(1)), s = p.s ?? 1, rot = p.rot ?? 0, cos = Math.cos(rot), sin = Math.sin(rot);
    const solid = p.solid ?? (m.radius ?? 0) * s;
    if (solid > 0) out.push({ x: p.x, z: p.z, r: solid });
    if (p.solid !== 0) for (const [cx, cz, cr] of m.colliders ?? []) out.push({ x: p.x + (cx * cos + cz * sin) * s, z: p.z + (-cx * sin + cz * cos) * s, r: cr * s });
  }
  return out;
}
const height = (x: number, z: number): number => heightFromField(def, landField(def, x, z), x, z);
const onDeck = (x: number, z: number, inset = 0.32): boolean => (def.decks ?? []).some(d => Math.abs(x - d.x) <= d.w / 2 - inset && Math.abs(z - d.z) <= d.d / 2 - inset);
const navFor = (festive: boolean): Nav => new Nav({
  half: def.half, ground: (x, z) => Math.abs(x) <= def.half - 1 && Math.abs(z) <= def.half - 1 && (onDeck(x, z) || height(x, z) >= 0.15),
}, collidersOf(festive ? [...def.props, ...(def.festive ?? [])] : def.props), 0.3);
/** How far a point is from the edge of the nearest path (negative = on it). */
const offPath = (x: number, z: number): number => Math.min(...def.paths!.flatMap(p => p.pts.slice(1).map((b, i) => {
  const a = p.pts[i]!, dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) - p.w / 2;
})));

describe('Laguna Cristal layout', () => {
  it('has the fixed spots with their services, unique la_ ids, props that exist and four fruit trees', () => {
    for (const [id, service] of Object.entries(FIXED)) expect(def.spots.find(s => s.id === id)?.service, id).toBe(service);
    const spots = def.spots.map(s => s.id), props = def.props.map(p => p.id).filter(Boolean) as string[], finds = def.finds.map(f => f.id);
    for (const l of [spots, props, finds]) expect(new Set(l).size).toBe(l.length);
    for (const id of [...spots, ...props, ...finds]) if (id !== 'balloon_deck') expect(id.startsWith('la_'), id).toBe(true);
    for (const s of def.spots) if (s.prop) expect(props, s.id).toContain(s.prop);
    const trees = def.spots.filter(s => s.service === 'tree');
    expect(trees).toHaveLength(4);
    for (const t of trees) {
      expect(CATALOGS.items[t.item!]?.find?.tag, t.id).toBe('fruta');
      expect(def.props.find(p => p.id === t.prop)!.params!.fruit, 'the fruit seen is the fruit given').toBe(t.item!.slice(2));
    }
    for (const id of LAGUNA_SPOTS) expect(spots, id).toContain(id);
    expect(def.npcs.map(n => n.npc)).toEqual(['cuarzo']);
  });

  it('spreads 26–30 finds over every kind; every find of the island is somewhere, and the moon drop is rare', () => {
    const of = (tag: string) => def.finds.filter(f => f.tag === tag);
    expect(def.finds.length).toBeGreaterThanOrEqual(26); expect(def.finds.length).toBeLessThanOrEqual(30);
    expect(of('flor').length).toBeGreaterThanOrEqual(7); expect(of('bicho').length).toBeGreaterThanOrEqual(6);
    expect(of('fruta').length).toBeGreaterThanOrEqual(4); expect(of('tesoro').length).toBeGreaterThanOrEqual(7);
    const mine = CATALOGS.itemList.filter(i => i.find?.islands.includes('numeros') && i.find.size === undefined).map(i => i.id);
    const given = new Set([...def.finds.flatMap(f => f.items), ...def.spots.flatMap(s => (s.item ? [s.item] : []))]);
    expect(mine.length).toBe(11);
    expect(mine.filter(id => !given.has(id))).toEqual([]);
    for (const f of def.finds.filter(x => x.items.includes('f_moon_drop'))) { expect(f.chance ?? 1, f.id).toBeLessThan(1); expect(f.items.length, f.id).toBeGreaterThan(1); }
  });

  it('nothing an Aventura or the collection asks for waits for the night', () => {
    const night = new Set(def.finds.filter(f => f.hours).flatMap(f => f.items)), day = def.finds.filter(f => !f.hours);
    const set = CATALOGS.collections.find(c => c.id === 'col_laguna')!;
    expect(set.pieces.filter(id => !day.some(f => f.items.includes(id)))).toEqual([]);
    for (const t of CATALOGS.questTemplates.filter(q => q.island === 'numeros')) {
      if (t.goal.type === 'collect' && t.goal.tag !== 'pez') expect(day.filter(f => f.tag === (t.goal as { tag: string }).tag && (f.chance ?? 1) >= 1).length + (t.goal.tag === 'fruta' ? 4 : 0), t.id).toBeGreaterThanOrEqual(t.goal.count);
      if (t.goal.type === 'deliver') expect(night.has(t.goal.item), t.id).toBe(false);
    }
  });

  it('water lilies float at the edge of the water; no find lies on a path, in a prop, in the alley or on the stage of the crystals', () => {
    const solid = collidersOf([...def.props, ...(def.festive ?? [])]), bad: string[] = [];
    for (const f of def.finds) {
      if (offPath(f.x, f.z) < 0.25) bad.push(`${f.id} on a path`);
      if (solid.some(c => Math.hypot(c.x - f.x, c.z - f.z) < c.r + 0.3)) bad.push(`${f.id} in a prop`);
      if (f.x > -21.6 && f.x < -17.7 && f.z > -2.8 && f.z < 8.4) bad.push(`${f.id} in the alley`);
      if (f.x > -21.4 && f.x < -16.4 && f.z > -7.4 && f.z < -3.4) bad.push(`${f.id} on the stage`);
      const lily = f.items.includes('f_water_lily');
      if (!lily && height(f.x, f.z) < 0.15) bad.push(`${f.id} in the water`);
      if (lily && height(f.x, f.z) > 0.03) bad.push(`${f.id} on dry sand`);
      // picked by walking within 0.9 of it: the sand must come well inside that
      if (lily && !Array.from({ length: 32 }, (_, i) => i * 0.196).some(a => height(f.x + Math.cos(a) * 0.65, f.z + Math.sin(a) * 0.65) >= 0.16)) bad.push(`${f.id} too far out`);
    }
    expect(bad).toEqual([]);
    for (let i = 0; i < def.finds.length; i++) for (let j = i + 1; j < def.finds.length; j++) expect(Math.hypot(def.finds[i]!.x - def.finds[j]!.x, def.finds[i]!.z - def.finds[j]!.z), `${def.finds[i]!.id} ${def.finds[j]!.id}`).toBeGreaterThan(1.8);
  });

  it('the fishing place stands on its pier, over the water, and the float lands in open water', () => {
    const s = def.spots.find(q => q.id === 'la_fish')!;
    expect(onDeck(s.x, s.z)).toBe(true);
    expect(height(s.x, s.z)).toBeLessThan(0.1);
    for (const k of [0.6, 0.8, 1, 1.2]) { const x = s.x + (s.cast!.x - s.x) * k, z = s.z + (s.cast!.z - s.z) * k; expect(height(x, z), `${k}`).toBeLessThan(-0.3); expect(collidersOf(def.props).some(c => Math.hypot(c.x - x, c.z - z) < c.r + 0.6), `${k}`).toBe(false); }
  });

  it('every spot, find and friend can be walked to from the balloon, in and out of the fiesta season', () => {
    for (const festive of [false, true]) {
      const nav = navFor(festive), from = nav.nearestOpen(def.spawn.x, def.spawn.z, 2)!;
      expect(from, 'spawn').toBeTruthy();
      const reach = (x: number, z: number, r: number): boolean => {
        for (let a = 0; a < 16; a++) for (const d of [0, r * 0.5, r]) {
          const tx = x + Math.cos((a / 16) * Math.PI * 2) * d, tz = z + Math.sin((a / 16) * Math.PI * 2) * d;
          if (nav.free(tx, tz) && nav.path(from[0], from[1], tx, tz)?.length) return true;
        }
        return false;
      };
      const bad: string[] = [];
      for (const s of def.spots) if (!reach(s.x, s.z, (s.r ?? 1.6) * 0.8)) bad.push('spot ' + s.id);
      for (const f of def.finds) if (!reach(f.x, f.z, 0.8)) bad.push('find ' + f.id);
      for (const n of def.npcs) if (!reach(n.x, n.z, 1.6)) bad.push('npc ' + n.npc);
      expect(bad, festive ? 'fiesta' : 'normal').toEqual([]);
    }
  });

  it('what lies on the ground is what the rules give: same find, same empty places, every day', () => {
    const isl = { day: '', props: [], findGroup: { add: () => 0, remove: () => 0 }, finds: def.finds.map(f => ({ def: f, item: null as string | null, obj: null, x: f.x, y: 0, z: f.z, lift: 0, taken: false, pop: 0 })) };
    for (const day of ['2027-01-04', '2027-01-05', '2027-02-11', '2027-03-20']) {
      Island.prototype.setFinds.call(isl as never, day, []); // the engine's own method, on finds without the painted ground
      expect(isl.finds.map(f => f.item)).toEqual(def.finds.map(f => spawnItem(day, f.id, f.items, f.chance ?? 1)));
    }
  });

  it('names every tappable prop with a Spanish word and a lower-case English word', () => {
    for (const p of [...def.props, ...(def.festive ?? [])]) if (p.label) { expect(p.label.es.length, p.model).toBeGreaterThan(0); expect(p.label.en, p.model).toMatch(/^[a-z][a-z ]*$|^Christmas tree$|^Great Crystal$/); }
  });
});
