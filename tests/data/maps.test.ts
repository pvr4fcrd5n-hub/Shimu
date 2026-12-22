/**
 * Mapas del tesoro on Isla Shimu: every treasure lies on ground that can be dug and walked to, and
 * every clue is true and leads to one place only. The real island is built (its bushes and festive
 * things too), with a canvas that draws nothing.
 */
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/core/config';
import { cellAt, dealMap, DIRS, heatOf, mapsOf, parseLegs, walk, type Spot2, type TreasureMap } from '../../src/core/maps';
import { createRng } from '../../src/core/util/rng';
import { CATALOGS } from '../../src/data';
import { HIDE_BASE, HIDE_PLACES } from '../../src/data/hide';
import { SHIMU } from '../../src/data/islands/shimu';
import { HEAT_WORDS, MAPS, MAPS_HELLO, MAPS_SAY, MAP_PLACES, SILLY_FINDS, allClues, clueHelp, clueShort, clueText, mapPlace } from '../../src/data/maps';
import { hasModel } from '../../src/engine/models';
import { Island } from '../../src/engine/world/island';

const def = SHIMU;
const LEVELS = Array.from({ length: CONFIG.games.maxLevel }, (_, i) => i + 1);
const dist = (a: Spot2, b: Spot2) => Math.hypot(a.x - b.x, a.z - b.z);

/** The island in both seasons, with every casita grown to its last size: what hides most (terrain painting needs a canvas; what it draws does not matter here). */
function build(season: 'none' | 'fiesta'): Island {
  const nothing: unknown = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : nothing), apply: () => nothing, set: () => true });
  const g = globalThis as unknown as { document?: unknown }, before = g.document;
  g.document = { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => nothing }) };
  try { const isl = new Island(def, { texSize: 16 }); isl.setState({ season }); for (const l of def.spots.filter(s => s.service === 'home')) isl.setPropParams(l.prop!, { roof: '#FF9CC0', stage: CONFIG.room.sizes.length - 1, hidden: false }); return isl; } finally { g.document = before; }
}
const islands = [build('none'), build('fiesta')];
const start = def.spots.find(s => s.id === 'sh_maps')!;
const every = LEVELS.flatMap(l => mapsOf(l, MAPS));
const name = (m: TreasureMap) => `${m.level} ${clueText(m.clue).es} (${m.at.x}, ${m.at.z})`;

describe('every place of the catalog', () => {
  it('can be dug, with room round it, and walked to from the captain\'s table', () => {
    for (const isl of islands) for (const m of every) {
      for (const [dx, dz] of [[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]]) expect(isl.canDig(m.at.x + dx, m.at.z + dz), name(m)).toBe(true);
      const path = isl.nav.path(start.x, start.z, m.at.x, m.at.z);
      expect(path && dist({ x: path[path.length - 1][0], z: path[path.length - 1][1] }, m.at), name(m)).toBeLessThan(0.05);
    }
  });

  it('leaves room for the hole and the chest at one side of the player, not in front or behind', () => {
    for (const isl of islands) for (const m of every) expect([1, -1, 0.5, -0.5].some(a => isl.canDig(m.at.x + Math.sin(a * Math.PI / 2) * 0.86, m.at.z + Math.cos(a * Math.PI / 2) * 0.86)), name(m)).toBe(true);
  });

  it('is in sight while one walks: no roof or tree in front of an X, a flag or a counted step, not even with mansions', () => {
    // the camera of the walk, far and near (src/engine/world.ts)
    const isl = islands[0], open = (p: Spot2): boolean => [13, 16, 19].every(d => { const y = isl.heightAt(p.x, p.z), a = 0.68; return isl.blockedView(p.x, y + 0.6 + Math.sin(a) * d, p.z + Math.cos(a) * d, p.x, y + 0.58, p.z, true) < 0.2; });
    for (const m of every) {
      // (by the yellow umbrella only the tips of two palms cross the view: looked at, all of it shows)
      if (!(m.clue.kind === 'near' && m.clue.place === 'sombrilla_amarilla')) expect(open(m.at), name(m)).toBe(true);
      if (m.clue.kind !== 'steps') continue;
      let from = m.flag!;
      expect(open(from), name(m)).toBe(true);
      for (const l of m.clue.legs) for (let i = 1; i <= l.n; i++) { from = walk(from, [{ dir: l.dir, n: 1 }]); expect(open(from), `${name(m)}: ${l.dir} ${i}`).toBe(true); }
    }
  });

  it('is not at a hiding place, a spot or where a friend stands', () => {
    for (const m of every) {
      for (const p of HIDE_PLACES) expect(dist(p.at, m.at), `${name(m)} – ${p.id}`).toBeGreaterThanOrEqual(1);
      for (const s of def.spots) if (s.service !== 'none') expect(dist(s, m.at), `${name(m)} – ${s.id}`).toBeGreaterThan(1.15);
      for (const n of def.npcs) expect(dist(n, m.at), `${name(m)} – ${n.npc}`).toBeGreaterThan(1.15);
    }
  });

  it('paths, plazas, decks, water and things cannot be dug', () => {
    const isl = islands[0];
    for (const [x, z] of [[0, -2], [21.5, 6.2], [0, 26], [0, 10], [0, 17], [17, -10.5], [-10.4, -13.4], [34, 0], [-10.8, -0.2]]) expect(isl.canDig(x, z), `${x}, ${z}`).toBe(false);
  });
});

describe('every clue is true, and leads to one place only', () => {
  it('the places it names are there, one of each, and "next to" is next to', () => {
    for (const p of MAP_PLACES) if (p.model && p.model !== 'parasol') expect(def.props.filter(q => q.model === p.model), p.id).toHaveLength(1);
    expect(def.props.filter(q => q.model === 'parasol').map(q => q.params?.c0)).toEqual([undefined, '#FF9CC0']);
    expect(new Set(MAPS.near.map(n => n.place)).size).toBe(MAPS.near.length);
    for (const n of MAPS.near) {
      const p = mapPlace(n.place);
      expect(dist(n, p)).toBe(0);
      expect(dist(n.at, p), n.place).toBeLessThan(n.r - 0.3);
      // as far as the thing itself reaches, and two steps more
      const wide = Math.max(p.model ? 0 : def.ponds![0].r, ...islands[0].colliders.filter(c => dist(c, p) < 0.1).map(c => c.r), p.id === 'globo' ? 2 : 0, p.id === 'cine' ? 1.6 : 0);
      expect(n.r - wide, n.place).toBeGreaterThanOrEqual(1);
      expect(n.r - wide, n.place).toBeLessThanOrEqual(2.1);
    }
  });

  it('"between" is in the middle of both, and nothing else with a name is nearer', () => {
    for (const b of MAPS.between) {
      const p = mapPlace(b.a), q = mapPlace(b.b), mid = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }, id = `${b.a}–${b.b}`;
      expect(dist(b.at, mid), id).toBeLessThan(1.3);
      for (const o of MAP_PLACES) if (o !== p && o !== q) expect(dist(o, b.at), `${id}: ${o.id}`).toBeGreaterThan(Math.max(2.2, dist(p, q) / 2 - 2.6));
      expect(MAPS.between.filter(o => (o.a === b.a && o.b === b.b) || (o.a === b.b && o.b === b.a))).toHaveLength(1);
    }
  });

  it('the counted steps end exactly at the treasure, and can be walked straight', () => {
    for (const isl of islands) for (const f of MAPS.flags) {
      expect(isl.nav.free(f.x, f.z) && isl.terrain.kindAt(f.x, f.z) !== 'pad', f.place).toBe(true);
      expect(dist(f, mapPlace(f.place)), f.place).toBeLessThan(6.2);
      for (const way of [...f.one, ...f.two]) {
        let from: Spot2 = f;
        const legs = parseLegs(way);
        expect(legs.map(l => l.dir + l.n).join('')).toBe(way);
        for (const l of legs) { const to = walk(from, [l]); expect(isl.nav.clear(from.x, from.z, to.x, to.z), `${f.place} ${way}`).toBe(true); from = to; }
        // a step more or less in any direction is a different sentence: never dealt with another end
        expect(dist(from, f), `${f.place} ${way}`).toBeGreaterThan(CONFIG.maps.reach + 0.5);
      }
    }
    // flags are far enough apart that nobody stands at the wrong one
    MAPS.flags.forEach((f, i) => MAPS.flags.slice(i + 1).forEach(g => expect(dist(f, g)).toBeGreaterThan(4)));
  });

  it('a square of the map holds its whole treasure', () => {
    const r = CONFIG.maps.reach;
    for (const g of MAPS.grid) for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) expect(cellAt(g.at.x + dx, g.at.z + dz), g.cell).toBe(g.cell);
    expect(new Set(MAPS.grid.map(g => g.cell)).size).toBeGreaterThanOrEqual(20);
  });

  it('every deal of 500 seeds, on every level, holds all of it', () => {
    const ok = new Set(every.map(m => JSON.stringify(m)));
    for (const level of LEVELS) {
      let from: Spot2 = start, last: Spot2 | null = null;
      for (let seed = 1; seed <= 500; seed++) {
        const m = dealMap(level, createRng(seed * 97 + level), MAPS, from, last);
        expect(ok.has(JSON.stringify(m)), name(m)).toBe(true);
        expect(heatOf(m, m.at.x, m.at.z)).toBe('here');
        if (m.clue.kind === 'steps') { expect(walk(m.flag!, m.clue.legs)).toEqual(m.at); expect(m.clue.english).toBe(level === 8); expect(!!m.clue.place).toBe(level === 10); if (m.clue.place) expect(dist(m.flag!, mapPlace(m.clue.place))).toBeLessThan(6.2); }
        if (m.clue.kind === 'grid') expect(cellAt(m.at.x, m.at.z)).toBe(m.clue.cell);
        if (last) expect(dist(last, m.at)).toBeGreaterThan(5);
        from = last = m.at;
      }
    }
  });
});

describe('the words', () => {
  it('short sentences, well contracted, that never tell the player\'s gender', () => {
    const said = allClues().flatMap(c => [clueText(c).es, clueText(c).en ?? '', clueShort(c), clueHelp(c)]).concat(MAPS_HELLO.first, MAPS_HELLO.next, MAPS_HELLO.done, Object.values(MAPS_SAY), SILLY_FINDS.map(s => s.es));
    for (const t of said) {
      expect(t).not.toMatch(/\b(a|de) el\b|undefined|  |\b(listo|lista|amigo|amiga|solo|sola|niño|niña)\b/i);
      expect(t.length, t).toBeLessThanOrEqual(90);
    }
    for (const c of allClues()) expect(clueShort(c).length, clueShort(c)).toBeLessThanOrEqual(46);
    expect(clueText({ kind: 'near', place: 'faro' }).es).toBe('Cava junto al faro.');
    expect(clueText({ kind: 'steps', legs: parseLegs('N5O3'), english: true }).en).toBe('Go to the flag. Walk 5 steps north. Then walk 3 steps west.');
    expect(clueText({ kind: 'steps', legs: parseLegs('S4O2'), english: false, place: 'biblioteca' }).es).toBe('Ve a la biblioteca. Desde el banderín, camina 4 pasos al sur y 2 al oeste.');
  });
  it('north is up on the screen', () => {
    expect(DIRS.N.z).toBeLessThan(0); expect(DIRS.E.x).toBeGreaterThan(0);
    expect(clueHelp({ kind: 'steps', legs: parseLegs('N3E2'), english: false })).toContain('3 pasos hacia arriba y 2 pasos a la derecha');
  });
  it('at least eight silly things, each with its model and its English word', () => {
    expect(SILLY_FINDS.length).toBeGreaterThanOrEqual(8);
    for (const s of SILLY_FINDS) { expect(hasModel(s.model), s.model).toBe(true); expect(s.en).toBeTruthy(); }
    expect(Object.keys(HEAT_WORDS)).toEqual(['cold', 'warm', 'hot']);
  });
});

describe('the captain\'s table', () => {
  const prop = def.props.find(p => p.id === start.prop)!;
  it('one spot, by Capitán Brisa, clear of paths, spots and the places of Escondidas', () => {
    expect(def.spots.filter(s => s.service === 'maps').map(s => s.id)).toEqual(['sh_maps']);
    expect(start.label).toBe('Mesa de mapas');
    expect(hasModel(prop.model)).toBe(true);
    expect(dist(start, def.npcs.find(n => n.npc === 'brisa')!)).toBeLessThan(3);
    for (const s of def.spots) if (s !== start && s.service !== 'none') expect(dist(s, start), s.id).toBeGreaterThan((s.r ?? 1.6) + 1);
    for (const p of HIDE_PLACES) expect(dist(p.at, prop), p.id).toBeGreaterThan(1.6);
    expect(dist(HIDE_BASE.party, prop)).toBeGreaterThan(1.8);
    for (const isl of islands) { expect(isl.terrain.pathDist(prop.x, prop.z)).toBeGreaterThan(0.6); expect(isl.nav.free(start.x, start.z + 0.35)).toBe(true); }
  });
  it('two Aventuras send the player there, with Capitán Brisa, who talks about it on some days', () => {
    const q = CATALOGS.questTemplates.filter(t => t.goal.type === 'visit' && t.goal.spot === 'sh_maps');
    expect(q).toHaveLength(2);
    for (const t of q) { expect(t.island).toBe('shimu'); expect(t.npc).toBe('brisa'); }
    expect(CATALOGS.dialogue.brisa.daily.filter(d => /tesoro/i.test(d.join(' ')))).toHaveLength(3);
  });
});
