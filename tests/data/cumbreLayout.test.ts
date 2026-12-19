/**
 * Cumbre Estelar layout: the fixed landmark spots, enough finds of every kind, prop ids within the
 * budget, labels for the learning words, and every spot, find and friend reachable on foot from the
 * balloon (in and out of the fiesta season), with the real model footprints.
 */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { CUMBRE } from '../../src/data/islands/cumbre';
import type { PropPlacement } from '../../src/data/islandDef';
import { rng } from '../../src/engine/kit/geo';
import { buildModel } from '../../src/engine/models';
import { heightFromField, landField } from '../../src/engine/world/terrain';
import { Nav, type Collider } from '../../src/engine/world/nav';

const def = CUMBRE;

/** The landmark spots quests and saves use (art direction): id → service. */
const FIXED: Record<string, string> = {
  balloon_deck: 'balloon', cu_cabin: 'none', cu_hotspring: 'none', cu_lookout: 'none', cu_campfire: 'none',
  cu_snowman: 'none', cu_crystals: 'none', cu_telescope: 'telescope',
};

/** Colliders as the engine builds them (src/engine/world/island.ts `place`). */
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

function navFor(festive: boolean): Nav {
  const ponds = def.ponds ?? [];
  return new Nav({
    half: def.half,
    ground: (x, z) => Math.abs(x) <= def.half - 1 && Math.abs(z) <= def.half - 1
      && heightFromField(def, landField(def, x, z), x, z) >= 0.15 && !ponds.some(p => Math.hypot(x - p.x, z - p.z) < p.r + 0.3),
  }, collidersOf(festive ? [...def.props, ...(def.festive ?? [])] : def.props), 0.3);
}

describe('Cumbre Estelar layout', () => {
  it('has the fixed landmark spots with their services, and the telescope spot is on the telescope', () => {
    for (const [id, service] of Object.entries(FIXED)) expect(def.spots.find(s => s.id === id)?.service, id).toBe(service);
    const scope = def.spots.find(s => s.id === 'cu_telescope')!;
    const prop = def.props.find(p => p.id === scope.prop)!;
    expect(prop.model).toBe('big_telescope');
    expect(scope.z).toBeGreaterThan(prop.z); // the kid stands south of it, facing the camera's way
    expect(def.npcs.map(n => n.npc)).toEqual(['estela']);
  });

  it('the summit star deck stands on level ground (the mosaic is a few mm thick: on a slope it was buried)', () => {
    const pad = def.pads!.find(p => p.x === 0 && p.kind === 'stone')!;
    expect(pad.level).toBe(true);
    const hs: number[] = [];
    for (let r = 0; r <= 2.6; r += 0.2) for (let a = 0; a < 24; a++) {
      const x = pad.x + Math.cos((a / 24) * Math.PI * 2) * r, z = pad.z + Math.sin((a / 24) * Math.PI * 2) * r;
      hs.push(heightFromField(def, landField(def, x, z), x, z));
    }
    expect(Math.max(...hs) - Math.min(...hs)).toBeLessThan(0.005);
  });

  it('uses unique cu_ ids, at most 20 props with an id, and every spot prop exists', () => {
    const spotIds = def.spots.map(s => s.id), propIds = def.props.map(p => p.id).filter(Boolean) as string[];
    expect(new Set(spotIds).size).toBe(spotIds.length);
    expect(new Set(propIds).size).toBe(propIds.length);
    expect(propIds.length).toBeLessThanOrEqual(20);
    for (const id of [...spotIds, ...propIds, ...def.finds.map(f => f.id)]) if (id !== 'balloon_deck') expect(id.startsWith('cu_'), id).toBe(true);
    for (const s of def.spots) if (s.prop) expect(propIds, s.id).toContain(s.prop);
    for (const s of def.spots.filter(x => x.service === 'tree')) expect(CATALOGS.items[s.item!]?.find?.tag, s.id).toBe('fruta');
    expect(def.spots.filter(s => s.service === 'tree')).toHaveLength(3);
    expect(def.spots.filter(s => s.service === 'bench').length).toBeGreaterThanOrEqual(2);
  });

  it('spreads at least 28 finds over every kind (bugs fly), all of them Cumbre items', () => {
    const n = (tag: string) => def.finds.filter(f => f.tag === tag).length;
    expect(def.finds.length).toBeGreaterThanOrEqual(28);
    expect(n('flor')).toBeGreaterThanOrEqual(7);
    expect(n('bicho')).toBeGreaterThanOrEqual(6);
    expect(n('fruta')).toBeGreaterThanOrEqual(3);
    expect(n('tesoro')).toBeGreaterThanOrEqual(7);
    for (const f of def.finds.filter(x => x.tag === 'bicho')) expect(f.kind, f.id).toBe('air');
    // the star fragment is rare: only on spawns that are not always there, among other items
    for (const f of def.finds.filter(x => x.items.includes('f_star_fragment'))) {
      expect(f.chance ?? 1, f.id).toBeLessThan(1);
      expect(f.items.length, f.id).toBeGreaterThan(1);
    }
  });

  it('names every tappable prop with a Spanish word and a lower-case English word', () => {
    for (const p of [...def.props, ...(def.festive ?? [])]) if (p.label) {
      expect(p.label.es.length, p.model).toBeGreaterThan(0);
      expect(p.label.en, p.model).toMatch(/^[a-z][a-z ]*$|^Christmas tree$/);
    }
    for (const m of ['big_telescope', 'estela_cabin', 'snowman', 'campfire', 'balloon']) expect(def.props.find(p => p.model === m)?.label, m).toBeDefined();
  });

  it('every spot, find and friend can be walked to from the balloon, in and out of the fiesta season', () => {
    for (const festive of [false, true]) {
      const nav = navFor(festive);
      const from = nav.nearestOpen(def.spawn.x, def.spawn.z, 2)!;
      expect(from, 'spawn').toBeTruthy();
      const reach = (x: number, z: number, r: number): boolean => {
        for (let a = 0; a < 16; a++) for (const d of [0, r * 0.5, r]) {
          const tx = x + Math.cos((a / 16) * Math.PI * 2) * d, tz = z + Math.sin((a / 16) * Math.PI * 2) * d;
          if (!nav.free(tx, tz)) continue;
          const path = nav.path(from[0], from[1], tx, tz);
          if (path && path.length) return true;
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
});
