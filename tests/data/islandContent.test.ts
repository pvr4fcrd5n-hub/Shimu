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
import { SHIMU } from '../../src/data/islands/shimu';
import type { IslandDef } from '../../src/data/islandDef';
import type { IslandQuestTemplate } from '../../src/data/schema';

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
      const extra = g.tag === 'fruta' ? trees : 0; // a shaken tree usually drops fruit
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

  it('find spawns and spot ids are unique across islands (the save keys collected finds and shaken trees by id)', () => {
    const all = [SHIMU, CORAL, BOSQUE];
    const ids = all.flatMap(d => [...d.finds.map(f => f.id), ...d.spots.filter(s => s.service === 'tree' || s.service === 'plot').map(s => s.id)]);
    const twice = ids.filter((id, i) => ids.indexOf(id) !== i);
    expect(twice).toEqual([]);
  });

  it('every find a spawn can give exists and lives on that island; every tree gives a real item', () => {
    const wrong: string[] = [];
    for (const d of [SHIMU, CORAL, BOSQUE]) {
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
