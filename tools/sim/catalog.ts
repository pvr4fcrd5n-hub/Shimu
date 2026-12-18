/**
 * Static numbers from the real catalogs and island layouts, for hand arithmetic next to the
 * simulation (expected finds and their sell value per island, shop counts by level, the box pool by
 * rarity, collections, dialogue lines per friend, island thresholds). Written to catalog.json.
 */
import { CATALOGS as D } from '../../src/data';
import { ISLAND_DEFS } from '../../src/data/islands';
import { sellPrice } from '../../src/core/shop';

const LEVELS = [1, 3, 6, 9, 12];

export function catalogNumbers(): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const isl of ['shimu', 'coral', 'bosque'] as const) {
    const ev = ISLAND_DEFS[isl].finds.map(s => ({
      id: s.id, chance: s.chance ?? 1, meanSell: s.items.reduce((a, i) => a + sellPrice(D.items[i]), 0) / s.items.length,
    }));
    out[`${isl}.spawns`] = ev.length;
    out[`${isl}.expectedPresent`] = ev.reduce((a, s) => a + s.chance, 0);
    out[`${isl}.expectedSellAll`] = ev.reduce((a, s) => a + s.chance * s.meanSell, 0);
    out[`${isl}.spawnDetail`] = ev.map(s => `${s.id}:${s.chance}:${s.meanSell.toFixed(1)}`).join(' ');
    out[`${isl}.trees`] = ISLAND_DEFS[isl].spots.filter(s => s.service === 'tree' && s.item).map(s => `${s.item}:${sellPrice(D.items[s.item!])}`).join(' ');
  }
  out.treeTreasures = D.treeTreasures.map(i => `${i}:${sellPrice(D.items[i])}`).join(' ');
  out.seeds = D.tiendita.map(i => D.items[i]).filter(d => d?.kind === 'seed')
    .map(d => `${d.id}:${d.price}->${d.seed!.grows}:${sellPrice(D.items[d.seed!.grows])}:days${d.seed!.days ?? ''}`).join(' ');
  const tmpl: Record<string, number> = {};
  for (const t of D.questTemplates) {
    const k = `${t.island}|L${t.minLevel ?? 1}|${t.season ? 'season' : ''}|${t.goal.type}`;
    tmpl[k] = (tmpl[k] ?? 0) + 1;
  }
  out.templates = tmpl;
  const sold = (kind: string) => D.itemList.filter(d => d.kind === kind && d.sources.includes('shop') && typeof d.price === 'number' && d.price > 0 && d.rarity <= 3);
  const furn = sold('furniture'), outf = sold('outfit');
  for (const L of LEVELS) out[`furnitureSold.minLevel<=${L}`] = furn.filter(d => (d.minLevel ?? 1) <= L && !d.season).length;
  out['furnitureSold.seasonal'] = furn.filter(d => d.season).length;
  for (const L of LEVELS) out[`outfitSold.minLevel<=${L}`] = outf.filter(d => (d.minLevel ?? 1) <= L && !d.season).length;
  const style = D.itemList.filter(d => (d.kind === 'wall' || d.kind === 'floor') && typeof d.price === 'number');
  for (const L of LEVELS) out[`styleSold.minLevel<=${L}`] = style.filter(d => (d.minLevel ?? 1) <= L).length;
  const pool = D.itemList.filter(d => (d.kind === 'outfit' || d.kind === 'furniture') && d.sources.includes('box'));
  out.boxPoolByRarity = [1, 2, 3, 4].map(r => pool.filter(d => d.rarity === r).length);
  out.boxPoolSeasonal = pool.filter(d => d.season).length;
  out.collections = D.collections.length;
  out.collectionSources = D.collections.map(c => c.pieces.map(p => D.items[p]?.sources.join('+')).join(','));
  out.dialogue = Object.fromEntries(D.npcList.map(n => [n.id, `${n.island} d${D.dialogue[n.id]?.daily?.length} f${D.dialogue[n.id]?.fiesta?.length}`]));
  out.islands = D.islands.map(i => `${i.id}:${i.stars}:${i.soon ? 'soon' : ''}`);
  return out;
}
