/**
 * Aventura templates against the world they send the kid into. The catalog-level checks run now;
 * the checks against an island's layout (spots, placed friends, find spawns, trees) run as soon as
 * that island's IslandDef has them (Isla Shimu's layout is being built; Cayo Coral and Bosque
 * Susurro have no IslandDef yet).
 */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { BOSQUE } from '../../src/data/islands/bosque';
import { CORAL } from '../../src/data/islands/coral';
import { CUMBRE } from '../../src/data/islands/cumbre';
import { LAGUNA } from '../../src/data/islands/laguna';
import { SHIMU } from '../../src/data/islands/shimu';
import type { IslandDef } from '../../src/data/islandDef';
import { Nav, type Collider } from '../../src/engine/world/nav';
import { heightFromField, landField } from '../../src/engine/world/terrain';
import type { IslandQuestTemplate } from '../../src/data/schema';
import { CONFIG } from '../../src/core/config';

const data = CATALOGS;

/** NPCs a template needs to meet on its island. */
function npcsOf(t: IslandQuestTemplate): string[] {
  const g = t.goal;
  const out = t.npc ? [t.npc] : [];
  if (g.type === 'talk') out.push(...g.npcs);
  if (g.type === 'deliver' || g.type === 'emote') out.push(g.npc);
  return [...new Set(out)];
}

describe('Aventura templates against the catalogs', () => {
  it('every friend an Aventura needs lives on that Aventura\'s island', () => {
    const wrong = data.questTemplates.flatMap(t => npcsOf(t)
      .filter(n => data.npcs[n]?.island !== t.island)
      .map(n => `${t.id}: ${n} (${data.npcs[n]?.island ?? 'unknown'})`));
    expect(wrong).toEqual([]);
  });

  it('every item a "deliver" Aventura asks for can be got: Tiendita, a find, a tree treasure or a harvest', () => {
    const grown = new Set(data.itemList.filter(i => i.seed && data.tiendita.includes(i.id)).map(i => i.seed!.grows));
    const missing = data.questTemplates.filter(t => t.goal.type === 'deliver').filter(t => {
      const item = (t.goal as { item: string }).item;
      const def = data.items[item];
      return !def || !(data.tiendita.includes(item) || def.find || data.treeTreasures.includes(item) || grown.has(item));
    }).map(t => t.id);
    expect(missing).toEqual([]);
  });

  it('every "collect" tag has finds on the Aventura\'s island (or a source that feeds collect quests: trees, harvests)', () => {
    const empty = data.questTemplates.filter(t => t.goal.type === 'collect').filter(t => {
      const tag = (t.goal as { tag: string }).tag;
      return !data.itemList.some(i => i.find?.tag === tag && i.find.islands.includes(t.island));
    }).map(t => t.id);
    expect(empty).toEqual([]);
  });
});

const LAYOUTS: IslandDef[] = [SHIMU, CORAL, BOSQUE, CUMBRE, LAGUNA];

/** Fishing catches a day on `island` and on every island that opens no later than it. */
function fishingSlotsBy(island: string): number {
  const stars = (id: string) => data.islands.find(i => i.id === id)?.stars ?? Infinity;
  return LAYOUTS.filter(d => stars(d.id) <= stars(island))
    .reduce((n, d) => n + d.spots.filter(s => s.service === 'fishing').length * CONFIG.fishing.perSpot, 0);
}

/** Checks an island layout must pass once it is filled in. */
function checkLayout(def: IslandDef): string[] {
  const problems: string[] = [];
  const spots = new Set(def.spots.map(s => s.id));
  const placed = new Set(def.npcs.map(n => n.npc));
  const trees = def.spots.filter(s => s.service === 'tree').length;
  const plots = def.spots.filter(s => s.service === 'plot').length;
  for (const t of data.questTemplates.filter(x => x.island === def.id)) {
    const g = t.goal;
    if (g.type === 'visit' && !spots.has(g.spot)) problems.push(`${t.id}: no spot "${g.spot}"`);
    for (const n of npcsOf(t)) if (!placed.has(n)) problems.push(`${t.id}: ${n} is not placed`);
    if (g.type === 'shake' && g.count > trees) problems.push(`${t.id}: ${g.count} trees wanted, ${trees} on the island`);
    if (g.type === 'water' && g.count > plots) problems.push(`${t.id}: ${g.count} plots wanted, ${plots} on the island`);
    if (g.type === 'collect') {
      // spawns that are always there count fully; a spawn with chance < 1 may be empty on a given day
      const sure = def.finds.filter(f => f.tag === g.tag && (f.chance ?? 1) >= 1).length;
      const maybe = def.finds.filter(f => f.tag === g.tag && (f.chance ?? 1) < 1).length;
      // a shaken tree usually drops fruit; fish only come from fishing spots (on this island and on
      // the islands that open before it: a 'pez' catch counts wherever it was fished)
      const extra = g.tag === 'fruta' ? trees : g.tag === 'pez' ? fishingSlotsBy(def.id) : 0;
      if (sure + maybe + extra < g.count) problems.push(`${t.id}: ${g.count} ${g.tag} wanted, ${sure + maybe + extra} sources`);
    }
  }
  return problems;
}

describe('Aventura templates against the island layouts', () => {
  const filled = (d: IslandDef) => d.spots.length > 0 && d.npcs.length > 0 && d.finds.length > 0;

  it.skipIf(!filled(SHIMU))('Isla Shimu has every spot, friend, tree and find its Aventuras need', () => {
    expect(checkLayout(SHIMU)).toEqual([]);
  });

  it('the layout check itself catches a missing spot, friend and too few spawns', () => {
    const fake: IslandDef = { ...SHIMU, spots: [{ id: 'pier', service: 'none', x: 0, z: 0, label: 'Muelle' }], npcs: [], finds: [] };
    const problems = checkLayout(fake);
    expect(problems.some(p => p.includes('no spot "lighthouse"'))).toBe(true);
    expect(problems.some(p => p.includes('coco is not placed'))).toBe(true);
    expect(problems.some(p => p.startsWith('q_shells3:'))).toBe(true);
    expect(problems.some(p => p.startsWith('q_visit_pier:'))).toBe(false);
  });

  it.skipIf(!filled(CORAL))('Cayo Coral has every spot, friend, tree and find its Aventuras need', () => {
    expect(checkLayout(CORAL)).toEqual([]);
  });

  it.skipIf(!filled(BOSQUE))('Bosque Susurro has every spot, friend, tree and find its Aventuras need', () => {
    expect(checkLayout(BOSQUE)).toEqual([]);
  });

  it('Laguna Cristal has every spot, friend, tree and find its Aventuras need', () => {
    expect(checkLayout(LAGUNA)).toEqual([]);
  });
  it.skipIf(!filled(CUMBRE))('Cumbre Estelar has every spot, friend, tree and find its Aventuras need', () => {
    expect(checkLayout(CUMBRE)).toEqual([]);
  });

  it('find spawns and spot ids are unique across islands (the save keys collected finds and shaken trees by id)', () => {
    const all = [SHIMU, CORAL, BOSQUE, CUMBRE, LAGUNA];
    const ids = all.flatMap(d => [...d.finds.map(f => f.id), ...d.spots.filter(s => s.service === 'tree' || s.service === 'plot').map(s => s.id)]);
    const twice = ids.filter((id, i) => ids.indexOf(id) !== i);
    expect(twice).toEqual([]);
  });

  it('every find a spawn can give exists and lives on that island; every tree gives a real item', () => {
    const wrong: string[] = [];
    for (const d of [SHIMU, CORAL, BOSQUE, CUMBRE, LAGUNA]) {
      for (const f of d.finds) for (const item of f.items) {
        const def = data.items[item];
        if (!def?.find) wrong.push(`${d.id}/${f.id}: ${item} is not a find`);
        else if (!def.find.islands.includes(d.id)) wrong.push(`${d.id}/${f.id}: ${item} does not live here`);
        else if (def.find.tag !== f.tag) wrong.push(`${d.id}/${f.id}: ${item} is a ${def.find.tag}, the spawn says ${f.tag}`);
      }
      for (const s of d.spots.filter(x => x.service === 'tree')) if (!s.item || !data.items[s.item]) wrong.push(`${d.id}/${s.id}: no fruit item`);
      for (const n of d.npcs) if (data.npcs[n.npc]?.island !== d.id) wrong.push(`${d.id}: ${n.npc} lives on ${data.npcs[n.npc]?.island}`);
    }
    expect(wrong).toEqual([]);
  });
});

/** The four casita lots of Isla Shimu (docs/GAME_DESIGN.md §8 "Casitas"). */
describe('Isla Shimu: the four casita lots', () => {
  const LOT_IDS = ['home', 'home_twin', 'home_3', 'home_4'];
  /** Collision radii of the props that matter for walking (the engine takes them from the models). */
  const RADIUS: Record<string, number> = { casita: 2.2, mailbox: 0.4, planter: 0.5, tree_round: 0.6, tree_puff: 0.6, tree_pine: 0.6, tree_fruit: 0.6, palm: 0.5, rock_big: 1.0, bush: 0.7, lamp_post: 0.3 };
  const colliders = (def: IslandDef, skip: string[] = []): Collider[] =>
    def.props.filter(p => !skip.includes(p.id ?? '') && (p.solid ?? RADIUS[p.model] ?? 0) > 0).map(p => ({ x: p.x, z: p.z, r: p.solid ?? RADIUS[p.model] }));
  const navFor = (def: IslandDef, skip: string[] = []): Nav => new Nav({
    half: def.half,
    ground: (x, z) => heightFromField(def, landField(def, x, z), x, z) >= 0.15 && !(def.ponds ?? []).some(p => Math.hypot(x - p.x, z - p.z) < p.r + 0.3),
  }, colliders(def, skip), 0.3);

  it('has one casita prop and one "home" spot per lot, with unique ids, in front (south) of the door', () => {
    const casitas = SHIMU.props.filter(p => p.model === 'casita');
    expect(casitas.map(p => p.id)).toEqual(LOT_IDS);
    const homes = SHIMU.spots.filter(s => s.service === 'home');
    expect(homes.map(s => s.id)).toEqual(LOT_IDS);
    for (const id of LOT_IDS) {
      const prop = casitas.find(p => p.id === id)!, spot = homes.find(s => s.id === id)!;
      expect(spot.prop).toBe(id);
      expect(spot.label).toBe('Mi casita');
      expect(spot.z - prop.z).toBeGreaterThan(1.8);   // south of the house
      expect(spot.z - prop.z).toBeLessThan(2.6);
      expect(Math.abs(spot.x - prop.x)).toBeLessThan(1);   // on the door's side
      expect(spot.r ?? 1.6).toBeGreaterThanOrEqual(1.6);
    }
    const spotIds = SHIMU.spots.map(s => s.id), propIds = SHIMU.props.map(p => p.id).filter(Boolean);
    expect(new Set(spotIds).size).toBe(spotIds.length);
    expect(new Set(propIds).size).toBe(propIds.length);
  });

  it('every lot looks different and the casitas keep a lane between them', () => {
    const casitas = SHIMU.props.filter(p => p.model === 'casita');
    const looks = casitas.map(p => JSON.stringify([p.params?.roof ?? 'default', p.params?.door ?? 'default']));
    expect(new Set(looks).size).toBe(4);
    for (const p of casitas) expect([undefined, 0, 1]).toContain(p.params?.variant);
    for (let i = 0; i < casitas.length; i++) for (let j = i + 1; j < casitas.length; j++) {
      const d = Math.hypot(casitas[i].x - casitas[j].x, casitas[i].z - casitas[j].z);
      // two collision circles (the first two casitas, 5.0 apart, were there first) and room for a kid between the new ones
      expect(d, `${casitas[i].id} / ${casitas[j].id}`).toBeGreaterThan(j < 2 ? 4.4 : 4.4 + 0.7);
    }
  });

  it('the garden of a lot lives in props whose id starts with the lot id, near the lot', () => {
    for (const id of ['home_3', 'home_4']) {
      const lot = SHIMU.props.find(p => p.id === id)!;
      const mine = SHIMU.props.filter(p => p.id?.startsWith(id + '_'));
      expect(mine.length).toBeGreaterThan(0);
      for (const p of mine) expect(Math.hypot(p.x - lot.x, p.z - lot.z), p.id).toBeLessThan(6.5);
    }
    // nothing else hangs on a lot that may be hidden: no prop of another lot sits inside its collision circle
    for (const lot of SHIMU.props.filter(p => p.model === 'casita')) {
      const inside = SHIMU.props.filter(p => p !== lot && !p.id?.startsWith(lot.id + '_') && (p.solid ?? 1) > 0 && Math.hypot(p.x - lot.x, p.z - lot.z) < 2.2 && !['grass_tuft'].includes(p.model));
      expect(inside.map(p => p.id ?? p.model), lot.id).toEqual([]);
    }
  });

  it('nothing solid, no find and no friend inside a casita, and no solid prop within 1.6 of a home spot', () => {
    const casitas = SHIMU.props.filter(p => p.model === 'casita');
    for (const c of casitas) {
      for (const f of SHIMU.finds) expect(Math.hypot(f.x - c.x, f.z - c.z), `find ${f.id} vs ${c.id}`).toBeGreaterThan(2.4);
      for (const n of SHIMU.npcs) expect(Math.hypot(n.x - c.x, n.z - c.z), `${n.npc} vs ${c.id}`).toBeGreaterThan(3);
    }
    for (const s of SHIMU.spots.filter(x => x.service === 'home')) {
      const near = colliders(SHIMU).filter(c => !casitas.some(k => k.x === c.x && k.z === c.z) && Math.hypot(c.x - s.x, c.z - s.z) < c.r + 1.6);
      expect(near, s.id).toEqual([]);
    }
  });

  it('every home spot can be reached on foot from the spawn, with any one lot taken away or all present', () => {
    for (const hidden of [[], ...LOT_IDS.map(id => [id])]) {
      const nav = navFor(SHIMU, hidden);
      for (const s of SHIMU.spots.filter(x => x.service === 'home' && !hidden.includes(x.id))) {
        const p = nav.path(SHIMU.spawn.x, SHIMU.spawn.z, s.x, s.z);
        expect(p, `${s.id} (without ${hidden.join(',') || 'nothing'})`).not.toBeNull();
        const end = p![p!.length - 1];
        expect(Math.hypot(end[0] - s.x, end[1] - s.z), s.id).toBeLessThan(s.r ?? 1.6);
      }
    }
  });

  it('the old finds and the mailbox are still reachable', () => {
    const nav = navFor(SHIMU);
    for (const f of SHIMU.finds) {
      const p = nav.path(SHIMU.spawn.x, SHIMU.spawn.z, f.x, f.z);
      expect(p, f.id).not.toBeNull();
    }
    const mail = SHIMU.spots.find(s => s.id === 'mailbox')!;
    expect(nav.path(SHIMU.spawn.x, SHIMU.spawn.z, mail.x, mail.z)).not.toBeNull();
  });
});
