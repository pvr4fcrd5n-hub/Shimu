/**
 * Escondidas on Isla Shimu: every hiding place stands on the real island (land, reach, distances) and
 * its hint is a short sentence that says the place word; and the base, its Aventuras and its lines.
 */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { CONFIG } from '../../src/core/config';
import { PLACE_WORDS } from '../../src/core/hide';
import { HIDERS, HIDE_BASE, HIDE_HOST, HIDE_LINES, HIDE_PLACES, PLACE_ES } from '../../src/data/hide';
import { SHIMU } from '../../src/data/islands/shimu';
import type { PropPlacement } from '../../src/data/islandDef';
import { rng } from '../../src/engine/kit/geo';
import { buildModel, hasModel } from '../../src/engine/models';
import { heightFromField, landField } from '../../src/engine/world/terrain';
import { Nav, type Collider } from '../../src/engine/world/nav';

const def = SHIMU;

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
const land = (x: number, z: number) => heightFromField(def, landField(def, x, z), x, z);
const inPond = (x: number, z: number, pad = 0) => (def.ponds ?? []).some(p => Math.hypot(x - p.x, z - p.z) < p.r + pad);
const onDeck = (x: number, z: number, pad = 0) => (def.decks ?? []).some(d => Math.abs(x - d.x) <= d.w / 2 - pad && Math.abs(z - d.z) <= d.d / 2 - pad);
const nav = new Nav({
  half: def.half,
  ground: (x, z) => onDeck(x, z, 0.2) || (Math.abs(x) <= def.half - 1 && Math.abs(z) <= def.half - 1 && land(x, z) >= 0.15 && !inPond(x, z, 0.3)),
}, collidersOf(def.props), 0.3);
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe('the hiding places', () => {
  it('at least 18, with their own ids, and enough of them at every distance', () => {
    expect(HIDE_PLACES.length).toBeGreaterThanOrEqual(18);
    expect(new Set(HIDE_PLACES.map(p => p.id)).size).toBe(HIDE_PLACES.length);
    const by = (n: number) => HIDE_PLACES.filter(p => p.near === n).length;
    expect(by(1)).toBeGreaterThanOrEqual(CONFIG.hide.friends[0] * 2);
    expect(by(2) + by(3)).toBeGreaterThanOrEqual(CONFIG.hide.friends[9] * 2);
    // "close" is close: nobody of the first group is farther than anybody has to walk for the last one
    const far = (n: number) => HIDE_PLACES.filter(p => p.near === n).map(p => dist(p.at, HIDE_BASE.player));
    expect(Math.max(...far(1))).toBeLessThan(15);
    expect(Math.min(...far(3))).toBeGreaterThan(20);
  });

  it('every one is on land (or in the boat by the pier)', () => {
    for (const p of HIDE_PLACES) {
      if (p.y !== undefined) { expect(def.props.some(q => q.model === 'rowboat' && dist(q, p.at) < 0.5), p.id).toBe(true); continue; }
      expect(land(p.at.x, p.at.z), p.id).toBeGreaterThanOrEqual(0.15);
      expect(inPond(p.at.x, p.at.z, 0.1), p.id).toBe(false);
    }
  });

  it('the player can walk from the base to within finding distance', () => {
    for (const p of HIDE_PLACES) {
      const path = nav.path(HIDE_BASE.player.x, HIDE_BASE.player.z, p.at.x, p.at.z);
      expect(path, p.id).toBeTruthy();
      const [x, z] = path![path!.length - 1];
      expect(dist({ x, z }, p.at), p.id).toBeLessThan(CONFIG.hide.reach - 0.15);
    }
  });

  it('they are at least 5 units apart, and clear of spots and of where the friends usually stand', () => {
    HIDE_PLACES.forEach((p, i) => {
      for (const q of HIDE_PLACES.slice(i + 1)) expect(dist(p.at, q.at), `${p.id} – ${q.id}`).toBeGreaterThanOrEqual(5);
      // (a place to visit is a whole area; a fruit tree is what the friend hides under)
      for (const s of def.spots) if (s.service !== 'none' && s.service !== 'tree') expect(dist(p.at, s), `${p.id} – ${s.id}`).toBeGreaterThan(1);
      for (const n of def.npcs) expect(dist(p.at, n), `${p.id} – ${n.npc}`).toBeGreaterThan(1.2);
      for (const f of def.festive ?? []) if (!/lights|bunting/.test(f.model)) expect(dist(p.at, f), `${p.id} – ${f.model}`).toBeGreaterThan(1.2);
    });
  });

  it('the prop that shakes with them is right there', () => {
    for (const p of HIDE_PLACES) if (p.prop) expect(def.props.some(q => q.id === p.prop && dist(q, p.at) < 2.6), p.id).toBe(true);
  });

  it('"behind" is farther from the camera (north of the thing), "in front of" is nearer', () => {
    const thing: Record<string, string> = { sandcastle: 'sandcastle', cinema: 'cinema_screen', stall: 'market_stall', cauldron: 'cauldron_big', pink_tree: 'tree_puff' };
    for (const p of HIDE_PLACES) {
      if (p.word !== 'behind' && p.word !== 'in front of') continue;
      const near = def.props.filter(q => (p.prop ? q.id === p.prop : q.model === thing[p.id]));
      expect(near.length, p.id).toBeGreaterThan(0);
      const q = near.sort((a, b) => dist(a, p.at) - dist(b, p.at))[0];
      if (p.word === 'behind') expect(p.at.z, p.id).toBeLessThan(q.z - 0.5); else expect(p.at.z, p.id).toBeGreaterThan(q.z + 0.5);
    }
  });
});

describe('the hints', () => {
  it('every place word is taught by at least two places', () => {
    for (const w of PLACE_WORDS) expect(HIDE_PLACES.filter(p => p.word === w).length, w).toBeGreaterThanOrEqual(2);
  });
  it('short, whole sentences that say the place word, in both languages, never two alike', () => {
    for (const p of HIDE_PLACES) {
      expect(p.en, p.id).toMatch(/^Look [a-z].*\.$/);
      expect(p.es, p.id).toMatch(/^Mira [a-z].*\.$/);
      expect(p.en.split(' ').length, p.en).toBeLessThanOrEqual(8);
      expect(p.es.split(' ').length, p.es).toBeLessThanOrEqual(8);
      expect(p.en.startsWith(`Look ${p.word} `), p.en).toBe(true);
      // "detrás de la", "detrás del"
      expect(p.es.replace(/\bdel\b/, 'de el').replace(/\bal\b/, 'a el').startsWith(`Mira ${PLACE_ES[p.word]} `), p.es).toBe(true);
    }
    expect(new Set(HIDE_PLACES.map(p => p.en)).size).toBe(HIDE_PLACES.length);
    expect(new Set(HIDE_PLACES.map(p => p.es)).size).toBe(HIDE_PLACES.length);
  });
});

describe('who plays', () => {
  it('friends who live on the island, enough for the last level, never Miss Robin', () => {
    const here = new Set(def.npcs.map(n => n.npc));
    expect(HIDERS.length).toBeGreaterThanOrEqual(Math.max(...CONFIG.hide.friends));
    for (const id of HIDERS) expect(here.has(id), id).toBe(true);
    expect(HIDERS).not.toContain(HIDE_HOST);
  });
  it('each has at least three short lines that do not tell the player\'s gender', () => {
    for (const [id, lines] of Object.entries(HIDE_LINES)) {
      expect(lines.length, id).toBeGreaterThanOrEqual(3);
      for (const l of lines) { expect(l.length, l).toBeLessThanOrEqual(60); expect(l).not.toMatch(/\b(listo|lista|amiguito|amiguita|campeón|campeona|niño|niña|solito|solita)\b/i); }
    }
  });
});

describe('the base', () => {
  const spot = def.spots.find(s => s.service === 'hide')!, prop = def.props.find(p => p.id === spot?.prop)!;
  it('one spot, sh_hide, on its own prop near the Nest', () => {
    expect(def.spots.filter(s => s.service === 'hide').map(s => s.id)).toEqual(['sh_hide']);
    expect(spot.label).toBe('Escondidas');
    expect(hasModel(prop.model)).toBe(true);
    expect(dist(prop, def.spots.find(s => s.id === 'nest_school')!)).toBeLessThan(4);
  });
  it('off the paths, away from other spots, and everybody has room there', () => {
    for (const path of def.paths) path.pts.slice(1).forEach(([bx, bz], i) => {
      const [ax, az] = path.pts[i], dx = bx - ax, dz = bz - az;
      const k = Math.max(0, Math.min(1, ((prop.x - ax) * dx + (prop.z - az) * dz) / (dx * dx + dz * dz)));
      expect(Math.hypot(prop.x - ax - dx * k, prop.z - az - dz * k)).toBeGreaterThan(path.w / 2 + 0.5);
    });
    for (const s of def.spots) if (s !== spot && s.service !== 'none') expect(dist(s, spot), s.id).toBeGreaterThan((s.r ?? 1.6) + 1);
    for (const at of [HIDE_BASE.host, HIDE_BASE.player, HIDE_BASE.party]) expect(nav.open(at.x, at.z)).toBe(true);
  });
  it('two Aventuras send the player there, with Miss Robin', () => {
    const q = CATALOGS.questTemplates.filter(t => t.goal.type === 'visit' && t.goal.spot === 'sh_hide');
    expect(q).toHaveLength(2);
    for (const t of q) { expect(t.island).toBe('shimu'); expect(t.npc).toBe('robin'); }
  });
  it('Miss Robin talks about it on some days', () => {
    expect(CATALOGS.dialogue.robin.daily.filter(d => /escondidas/i.test(d.join(' ')))).toHaveLength(3);
  });
});
