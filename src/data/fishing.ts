/**
 * Pesca: what can be caught at each fishing spot (docs/GAME_DESIGN.md "Pesca"). `spot` is the id of a
 * 'fishing' spot in the island layout; weights are relative and add up to 100 per pool.
 *
 * Every pool has the same shape, so the four places feel fair: two common catches, two uncommon,
 * one rare, one legendary, the old boot, and one small treasure that was already in the game.
 * A day holds `CONFIG.fishing.perSpot` draws without repeats (src/core/fishing.ts).
 */
import type { FishingSpotDef } from './schema';

export const FISHING: FishingSpotDef[] = [
  {
    spot: 'sh_fish_pier', island: 'shimu', label: 'Muelle de Isla Shimu',
    pool: [
      { item: 'f_fish_sardine', weight: 30 }, { item: 'f_fish_bream', weight: 26 },
      { item: 'f_fish_snapper', weight: 16 }, { item: 'f_fish_puffer', weight: 14 },
      { item: 'f_fish_flying', weight: 7 }, { item: 'f_fish_sail', weight: 2 },
      { item: 'f_boot', weight: 3 }, { item: 'f_bottle', weight: 2 },
    ],
  },
  {
    spot: 'co_fish_pier', island: 'coral', label: 'Muelle de Cayo Coral',
    pool: [
      { item: 'f_fish_clown', weight: 28 }, { item: 'f_fish_angel', weight: 24 },
      { item: 'f_fish_parrot', weight: 16 }, { item: 'f_fish_tang', weight: 16 },
      { item: 'f_fish_seahorse', weight: 8 }, { item: 'f_fish_manta', weight: 2 },
      { item: 'f_boot', weight: 3 }, { item: 'f_coin', weight: 3 },
    ],
  },
  {
    spot: 'bo_fish_pond', island: 'bosque', label: 'Estanque de Bosque Susurro',
    pool: [
      { item: 'f_fish_tadpole', weight: 28 }, { item: 'f_fish_gold', weight: 24 },
      { item: 'f_fish_trout', weight: 16 }, { item: 'f_fish_catfish', weight: 16 },
      { item: 'f_fish_koi', weight: 8 }, { item: 'f_fish_koi_gold', weight: 2 },
      { item: 'f_boot', weight: 4 }, { item: 'f_key', weight: 2 },
    ],
  },
  {
    spot: 'la_fish', island: 'numeros', label: 'Muelle de Laguna Cristal',
    pool: [
      { item: 'f_fish_neon', weight: 28 }, { item: 'f_fish_glass', weight: 24 },
      { item: 'f_fish_discus', weight: 16 }, { item: 'f_fish_betta', weight: 16 },
      { item: 'f_fish_gar', weight: 8 }, { item: 'f_fish_diamond', weight: 2 },
      { item: 'f_boot', weight: 3 }, { item: 'f_crystal_point', weight: 3 },
    ],
  },
];
