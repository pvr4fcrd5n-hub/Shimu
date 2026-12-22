/**
 * "El secreto del Faro" stands on the real islands: every place, friend, thing and icon it names is
 * there, and everything it asks to walk to can be walked to.
 */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import type { Beat, Place, Step } from '../../src/data/campaign/types';
import { ISLAND_DEFS } from '../../src/data/islands';
import type { IslandDef, PropPlacement } from '../../src/data/islandDef';
import { rng } from '../../src/engine/kit/geo';
import { buildModel, hasModel } from '../../src/engine/models';
import { heightFromField, landField } from '../../src/engine/world/terrain';
import { Nav, type Collider } from '../../src/engine/world/nav';
import { isIconName } from '../../src/ui/icons';

const STORY = CATALOGS.campaign!;
const steps = STORY.chapters.flatMap(c => c.steps.map(s => ({ step: s, island: s.island ?? c.island, id: `${c.id}: ${s.todo}` })));
/** The table of the treasure maps comes with its own game (docs/GAME_DESIGN.md "El secreto del Faro"). */
const LATER = ['sh_maps'];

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
const navs = new Map<string, Nav>();
function navOf(def: IslandDef): Nav {
  let nav = navs.get(def.id);
  if (!nav) {
    const onDeck = (x: number, z: number): boolean => (def.decks ?? []).some(d => Math.abs(x - d.x) <= d.w / 2 - 0.2 && Math.abs(z - d.z) <= d.d / 2 - 0.2);
    const wet = (x: number, z: number): boolean => (def.ponds ?? []).some(p => Math.hypot(x - p.x, z - p.z) < p.r + 0.3);
    nav = new Nav({
      half: def.half,
      ground: (x, z) => onDeck(x, z) || (Math.abs(x) <= def.half - 1 && Math.abs(z) <= def.half - 1 && heightFromField(def, landField(def, x, z), x, z) >= 0.15 && !wet(x, z)),
    }, collidersOf(def.props), 0.3);
    navs.set(def.id, nav);
  }
  return nav;
}
/** How near the player can get to a point, walking from where they land. */
function nearest(def: IslandDef, at: { x: number; z: number }): number {
  const path = navOf(def).path(def.spawn.x, def.spawn.z, at.x, at.z);
  if (!path?.length) return Infinity;
  const [x, z] = path[path.length - 1]!;
  return Math.hypot(x - at.x, z - at.z);
}
const pointOf = (def: IslandDef, p: Place): { x: number; z: number } | undefined =>
  'npc' in p ? def.npcs.find(n => n.npc === p.npc) : 'spot' in p ? def.spots.find(s => s.id === p.spot) : p.at;

describe('the story on the islands', () => {
  it('every place is there', () => {
    for (const { step, island, id } of steps) {
      const def = ISLAND_DEFS[island];
      expect(def, id).toBeTruthy();
      if (!step.place || ('spot' in step.place && LATER.includes(step.place.spot))) continue;
      expect(pointOf(def!, step.place), id).toBeTruthy();
    }
  });

  it('every step says where it happens, or which door opens it', () => {
    for (const { step, id } of steps) if (step.goal.type !== 'find' && step.goal.type !== 'follow') expect(!!step.place || !!step.door, id).toBe(true);
  });

  it('what is on the ground, and every stop of Bruma, can be walked to', () => {
    for (const { step, island, id } of steps) {
      if (step.goal.type !== 'find' && step.goal.type !== 'follow') continue;
      for (const at of step.goal.at) expect(nearest(ISLAND_DEFS[island]!, at), `${id} ${at.x},${at.z}`).toBeLessThan(0.9);
    }
  });

  it('every voice, item, icon and thing exists', () => {
    const voices = new Set(['lumi', 'bruma', STORY.hidden.id, ...STORY.sparks.map(s => s.id), ...Object.keys(CATALOGS.npcs)]);
    const walk = (beats: readonly Beat[], id: string): void => {
      for (const b of beats) {
        if ('who' in b) expect(voices.has(b.who), `${id}: ${b.who}`).toBe(true);
        if ('ask' in b) { expect(b.options.some(o => !o.again), id).toBe(true); b.options.forEach(o => walk(o.reply, id)); }
      }
    };
    const items = (s: Step): string[] => [...(s.start?.items ?? []), ...(s.gift?.items ?? [])].map(i => i.item).concat('item' in s.goal ? s.goal.item : []);
    for (const c of STORY.chapters) {
      walk(c.opening, c.id);
      for (const s of c.steps) walk(s.scene, `${c.id}: ${s.todo}`);
      for (const it of [...c.steps.flatMap(items), ...(c.reward.items ?? []).map(i => i.item)]) expect(CATALOGS.items[it], it).toBeTruthy();
      for (const k of c.clues) expect(isIconName(k.icon), `${k.id}: ${k.icon}`).toBe(true);
    }
    for (const { step, id } of steps) if (step.goal.type === 'find') expect(hasModel(step.goal.model), id).toBe(true);
  });

  it('a gift is given in its scene, and the seven colours come home once each', () => {
    for (const { step, id } of steps) if (step.gift) expect(step.scene.some(b => 'cue' in b && b.cue === 'gift'), id).toBe(true);
    expect(STORY.chapters.flatMap(c => c.spark ?? []).sort()).toEqual(STORY.sparks.map(s => s.id).sort());
  });

  it('what only the story gives is never sold nor in a box', () => {
    const own = CATALOGS.itemList.filter(i => /^(o|fu)_camp_|^fu_farol_/.test(i.id));
    expect(own).toHaveLength(13);
    for (const i of own) expect([i.sources, i.price], i.id).toEqual([['quest'], undefined]);
  });
});
