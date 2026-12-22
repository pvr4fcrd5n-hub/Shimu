/**
 * Cayo Coral — a sunny cay: warm sand, tide pools, a palm grove and the giant shell
 * (unlocks at 12 stars). x east, z south (toward the camera). See `shimu.ts` for a complete
 * island and `tools/island.mjs` for the layout tools.
 *
 * Plan (the kid arrives by balloon in the south-east and walks north):
 *   S/SE the balloon deck, a few umbrellas and the sandcastle
 *   N    the giant shell on its green knoll, at the end of the long sand path with tiki lamps
 *   C    the palm grove around a lawn, a hammock between palms
 *   W    the tide pools and two real ponds around a knoll where Olita stands; Olita's hut beside it
 *   E    the pier with the rowboat; between it and the deck, Nana Coco's drinks stand
 *   rim  sand spits curving out into the shallows, coral and sea rocks in the wet sand
 * Buildings stand north of their path (doors toward the camera); nothing tall stands just south
 * of a walkway.
 */
import type { IslandDef, PropPlacement } from '../islandDef';

const L = (es: string, en: string): { es: string; en: string } => ({ es, en });

/** The kid-friendly trees: each can be shaken once a day. */
const TREES: { id: string; model: string; x: number; z: number; params?: PropPlacement['params']; item: string; es: string; en: string; s?: number; rot?: number }[] = [
  { id: 'c_tree_1', model: 'palm', x: -3.8, z: -0.8, rot: 3.1, item: 'f_coconut', es: 'palmera', en: 'palm tree' },
  { id: 'c_tree_2', model: 'palm', x: 4.6, z: -4.9, rot: 1.2, item: 'f_coconut', es: 'palmera', en: 'palm tree', s: 1.1 },
  { id: 'c_tree_3', model: 'palm', x: 13.6, z: -6.2, rot: 5.0, item: 'f_coconut', es: 'palmera', en: 'palm tree' },
  { id: 'c_tree_4', model: 'tree_fruit', x: -4.6, z: -9.8, params: { fruit: 'mango' }, item: 'f_mango', es: 'árbol de mango', en: 'mango tree' },
  { id: 'c_tree_5', model: 'tree_fruit', x: 11.8, z: -4.0, params: { fruit: 'mango' }, item: 'f_mango', es: 'árbol de mango', en: 'mango tree' },
  { id: 'c_tree_6', model: 'banana_plant', x: -4.0, z: 9.4, item: 'f_banana', es: 'platanera', en: 'banana tree' },
  { id: 'c_tree_7', model: 'banana_plant', x: -14.4, z: -6.8, item: 'f_banana', es: 'platanera', en: 'banana tree' },
];

/** Nana Coco's drinks stand, by the hammock: it looks at whoever comes from the balloon. */
const AGUAS_AT = { id: 'co_aguas', x: 6.8, z: 0.9, rot: -0.35 };
/** A place beside the stand: `x` to the right of whoever looks at it, `z` towards them. */
const beside = (x: number, z: number): { x: number; z: number; rot: number } => {
  const s = Math.sin(AGUAS_AT.rot), c = Math.cos(AGUAS_AT.rot);
  return { x: Math.round((AGUAS_AT.x + x * c + z * s) * 100) / 100, z: Math.round((AGUAS_AT.z - x * s + z * c) * 100) / 100, rot: AGUAS_AT.rot };
};
const AGUAS_FRONT = beside(0, 1.95);

export const CORAL: IslandDef = {
  id: 'coral',
  half: 29,
  seed: 11,
  land: [
    { x: 0, z: -1, r: 10.5 },
    { x: 0, z: -10.5, r: 8.5 },
    { x: 3, z: 9.5, r: 7.5 },
    { x: 8, z: 10, r: 4.5 },
    { x: -12.5, z: -1.5, r: 9 },
    { x: 11.5, z: 0, r: 7.5 },
    // sand spits curving out into the sea
    { x: 12.5, z: 7, r: 3.4 }, { x: 15.5, z: 8.5, r: 3.2 }, { x: 18.5, z: 11.5, r: 2.6 }, { x: 20, z: 15.5, r: 2.2 },
    { x: -9, z: -8, r: 4 }, { x: -14, z: -11, r: 3.2 }, { x: -18, z: -14.5, r: 2.6 },
    // a curling arm round the north-east lagoon, and a short spit in the south-west
    { x: 14.5, z: -6, r: 3.4 }, { x: 17.4, z: -9.8, r: 2.8 }, { x: 18, z: -14, r: 2.5 }, { x: 15.4, z: -17.4, r: 2.3 },
    { x: -8.5, z: 8.2, r: 3 }, { x: -12.4, z: 10.4, r: 2.6 }, { x: -16, z: 10.6, r: 2.2 },
  ],
  hills: [
    { x: 0, z: -14.6, r: 5.2, h: 0.65, soft: 1 },
    { x: -12, z: -1.5, r: 5.5, h: 0.55, soft: 0.5 },
  ],
  ponds: [{ x: -12.6, z: -2.6, r: 1.0 }, { x: -9.9, z: -0.4, r: 0.8 }],
  beach: 5.5,
  colors: {
    grass: '#B4E58A', grass2: '#98DC8C', sand: '#FADDA4', path: '#F2CF94', cliff: '#8ED188',
    shallow: '#A2F3E6', deep: '#46BDE6', plaza: '#FFEFD8',
  },
  paths: [
    { kind: 'sand', w: 2.4, pts: [[5.4, 8.6], [3, 8.2], [1.2, 5.6], [0.3, 1.8], [-0.2, -2.5], [0.2, -7], [0, -10.5], [0.05, -11.9]] }, // arrival → giant shell
    { kind: 'sand', w: 2.0, pts: [[0.1, -5.4], [-3.5, -5.8], [-7.5, -6.3], [-10.7, -6.9]] },                                       // → Olita's hut
    { kind: 'sand', w: 2.0, pts: [[0.4, 2.6], [-3.5, 3.6], [-7.5, 3.4], [-11, 2.6]] },                                            // → tide pools
    { kind: 'sand', w: 2.1, pts: [[0.2, -1.2], [3.5, -2.0], [7.5, -1.5], [11.5, -0.8], [15.6, -1]] },                              // → pier
  ],
  pads: [{ x: 7.8, z: 8.6, r: 2.8, kind: 'wood' }],
  decks: [{ x: 20, z: -1, w: 2, d: 7, rot: Math.PI / 2, y: 0.55 }],

  props: [
    // ── landmarks ──
    { model: 'shell_big', x: 0, z: -14.4, label: L('concha gigante', 'giant shell') },
    { model: 'balloon', x: 8.8, z: 7.9, label: L('globo', 'balloon') },
    { model: 'beach_hut', x: -11, z: -8.6, label: L('cabaña', 'hut') },
    { model: 'pier', x: 16.5, z: -1, y: 0.45, rot: Math.PI / 2, label: L('muelle', 'pier') },
    { model: 'rowboat', x: 21.6, z: 1.7, y: 0, rot: 0.1, solid: 0, label: L('bote', 'boat') },
    { model: 'fishing_sign', x: 15.9, z: -2.5, label: L('pesca', 'fishing') },
    { model: 'hammock', x: 7, z: -4.6, rot: 0.05, label: L('hamaca', 'hammock') },

    // ── tide pools around the knoll where Olita stands ──
    { model: 'tide_pool', x: -16.2, z: -1.2, label: L('poza', 'pool') },
    { model: 'tide_pool', x: -15.6, z: 2.4, rot: 1, label: L('poza', 'pool') },
    { model: 'tide_pool', x: -12.6, z: 4.6, rot: 2, label: L('poza', 'pool') },
    { model: 'tide_pool', x: -7.4, z: -2.0, rot: 0.5, label: L('poza', 'pool') },
    { model: 'tide_pool', x: -15.2, z: -4.8, rot: 1.4, label: L('poza', 'pool') },

    // ── surfboards by the hut ──
    { model: 'surfboard', x: -8.3, z: -8.4, rot: 0.3, label: L('tabla de surf', 'surfboard') },
    { model: 'surfboard', x: -7.6, z: -8.0, rot: -0.2, params: { c0: '#FFE27A', c1: '#FF9E8A' } },
    { model: 'surfboard', x: -14.3, z: -8.8, rot: 0.2, params: { c0: '#FF9E8A', c1: '#FFFFFF' } },

    // ── tiki lamps along the paths ──
    ...([[3.9, 6.4], [-0.7, 4.6], [2.2, 0.2], [-1.8, -3.4], [1.9, -6.8], [-1.8, -9.2], [1.9, -10.8], [-1.9, -11.6]] as [number, number][])
      .map(([x, z]): PropPlacement => ({ model: 'tiki_lamp', x, z, label: L('lámpara', 'lamp') })),
    { model: 'tiki_lamp', x: -9.2, z: -4.2 }, { model: 'tiki_lamp', x: -4.2, z: 4.9 }, { model: 'tiki_lamp', x: 9.4, z: -2.8 }, { model: 'tiki_lamp', x: 15.2, z: 0.7 },

    // ── fruit trees (shake once a day) ──
    ...TREES.map((t): PropPlacement => ({ id: t.id, model: t.model, x: t.x, z: t.z, ...(t.params ? { params: t.params } : {}), ...(t.s ? { s: t.s } : {}), ...(t.rot ? { rot: t.rot } : {}), label: L(t.es, t.en) })),

    // ── palm grove ──
    { model: 'palm', x: -5.4, z: 0.6, rot: 0.13, s: 0.95 }, { model: 'palm', x: 9.2, z: -4.6, rot: 2.41, s: 1.05 },
    { model: 'palm', x: 3.0, z: -8.2, rot: 2.22, s: 1.05 }, { model: 'palm', x: 6.2, z: -9.8, rot: 1.69 }, { model: 'palm', x: -3.4, z: -12.4, rot: 4.95, s: 1.05 },
    { model: 'palm', x: 9.8, z: -8.2, rot: 1.66 }, { model: 'palm', x: 12.2, z: -8.6, rot: 2.46, s: 0.95 }, { model: 'palm', x: -3.2, z: -8.0, rot: 1.51, s: 0.9 },

    // ── palms along the shores and out on the spits ──
    // (a palm hides whatever stands up to ~4.5 units north of it, so these stand where nothing is fetched behind them)
    { model: 'palm', x: -2.4, z: 14.4, rot: 3.56, s: 1.05 }, { model: 'palm', x: 13.2, z: 10.2, rot: 3.17, s: 1.1 },
    { model: 'palm', x: 19.6, z: 10.0, rot: 1.44 }, { model: 'palm', x: -10.4, z: 10.2, rot: 0.29, s: 1.05 }, { model: 'palm', x: -15.4, z: 10.8, rot: 3.34, s: 0.95 },
    { model: 'palm', x: 16.0, z: -16.4, rot: 5.24, s: 1.05 }, { model: 'palm', x: -18.4, z: -4.0, rot: 3.61, s: 1.1 }, { model: 'palm', x: -19.2, z: -16.0, rot: 1.99, s: 0.95 },

    // ── around the giant shell ──
    { model: 'palm', x: -6.0, z: -14.0, rot: 6.01, s: 1.15 }, { model: 'palm', x: 6.0, z: -14.6, rot: 3.86, s: 1.1 },
    { model: 'coral_fan', label: L('coral', 'coral'), x: -3.2, z: -13.0, params: { c0: '#FF9CC0' } }, { model: 'coral_fan', label: L('coral', 'coral'), x: 3.3, z: -12.8, params: { c0: '#C9B4F4' } },
    { model: 'crab_deco', x: 2.4, z: -11.2, rot: 0.7, label: L('cangrejo', 'crab') }, { model: 'starfish_deco', x: -2.3, z: -11.0, label: L('estrella de mar', 'starfish') },


    // ── coral, fans and sea rocks along the waterline and in the shallows ──
    { model: 'coral_branch', label: L('coral', 'coral'), x: 18.1, z: 1.8, params: { c0: '#FF9CC0' } }, { model: 'sea_rock', x: 19.9, z: 2.6, rot: 0.8, label: L('roca', 'rock') },
    { model: 'coral_fan', label: L('coral', 'coral'), x: 18.8, z: 6.4, rot: 0.6, params: { c0: '#C9B4F4' } }, { model: 'sea_rock', x: 21.2, z: 7.4, rot: 2.1 },
    { model: 'coral_branch', label: L('coral', 'coral'), x: 21.7, z: 13.8, params: { c0: '#FFB37A' } }, { model: 'sea_rock', x: 23.2, z: 14.9, rot: 1.2 },
    { model: 'coral_branch', label: L('coral', 'coral'), x: 9.7, z: 14.7, rot: 2 }, { model: 'coral_fan', label: L('coral', 'coral'), x: 6.0, z: 16.5, rot: 3, params: { c0: '#FF9CC0' } },
    { model: 'sea_rock', x: 2.2, z: 17.6, rot: 0.4, label: L('roca', 'rock') }, { model: 'coral_branch', label: L('coral', 'coral'), x: 0.4, z: 16.2, rot: 1, params: { c0: '#C9B4F4' } },
    { model: 'coral_fan', label: L('coral', 'coral'), x: -4.4, z: 11.5, rot: 2.6, params: { c0: '#FFB37A' } }, { model: 'coral_branch', label: L('coral', 'coral'), x: -7.0, z: 11.4, rot: 1.5 },
    { model: 'coral_branch', label: L('coral', 'coral'), x: -12.5, z: 13.2, rot: 0.3 }, { model: 'coral_fan', label: L('coral', 'coral'), x: -15.2, z: 13.2, rot: 3.4, params: { c0: '#FF9CC0' } },
    { model: 'sea_rock', x: -17.6, z: 13.3, rot: 2.8 }, { model: 'coral_branch', label: L('coral', 'coral'), x: -17.9, z: 11.6, rot: 1.6, params: { c0: '#FFB37A' } },
    { model: 'coral_fan', label: L('coral', 'coral'), x: -19.6, z: 2.2, rot: 4.4 }, { model: 'coral_fan', label: L('coral', 'coral'), x: -18.2, z: 10.2, rot: 4.1, params: { c0: '#FFB37A' } }, { model: 'coral_branch', label: L('coral', 'coral'), x: -20.9, z: -2.0, rot: 0.9, params: { c0: '#FF9CC0' } },
    { model: 'sea_rock', x: -22.3, z: -1.6, rot: 0.2, label: L('roca', 'rock') }, { model: 'coral_fan', label: L('coral', 'coral'), x: -20.1, z: -6.3, rot: 4.8, params: { c0: '#C9B4F4' } },
    { model: 'coral_branch', label: L('coral', 'coral'), x: -18.4, z: -10.2, rot: 2.4 }, { model: 'sea_rock', x: -20.9, z: -17.2, rot: 1.1 },
    { model: 'coral_branch', label: L('coral', 'coral'), x: -9.6, z: -12.7, rot: 0.5, params: { c0: '#C9B4F4' } }, { model: 'coral_fan', label: L('coral', 'coral'), x: -7.3, z: -14.6, rot: 3.9 },
    { model: 'coral_fan', label: L('coral', 'coral'), x: -4.9, z: -17.2, rot: 3.2, params: { c0: '#FF9CC0' } }, { model: 'sea_rock', x: -2.4, z: -20.3, rot: 0.7 },
    { model: 'coral_branch', label: L('coral', 'coral'), x: -1.7, z: -19.0, rot: 2.2 }, { model: 'coral_branch', label: L('coral', 'coral'), x: 1.9, z: -19.1, rot: 0.4, params: { c0: '#FFB37A' } },
    { model: 'sea_rock', x: 2.6, z: -20.8, rot: 2.9 }, { model: 'coral_fan', label: L('coral', 'coral'), x: 5.0, z: -17.3, rot: 3.0, params: { c0: '#C9B4F4' } },
    { model: 'coral_branch', label: L('coral', 'coral'), x: 7.3, z: -14.6, rot: 1.3 }, { model: 'coral_fan', label: L('coral', 'coral'), x: 10.8, z: -14.0, rot: 3.6, params: { c0: '#FF9CC0' } },
    { model: 'sea_rock', x: 15.6, z: -13.2, rot: 0.9 }, { model: 'coral_branch', label: L('coral', 'coral'), x: 13.2, z: -10.8, rot: 2.7 },
    { model: 'sea_rock', x: 18.9, z: -5.9, rot: 1.9 },

    // ── arrival deck ──
    { model: 'rope_post', x: 5.6, z: 11.2 }, { model: 'rope_post', x: 8.4, z: 11.6 }, { model: 'windsock', x: 11.0, z: 10.6 },
    { model: 'crate_stack', x: 11.4, z: 7.6, rot: -0.5, s: 0.85, label: L('cajas', 'boxes') },
    { model: 'signpost', x: 5.4, z: 6.2, rot: 0.3, label: L('letrero', 'sign') },

    // ── beach life ──
    { model: 'parasol', x: -1.6, z: 12.8, rot: 0.4, label: L('sombrilla', 'umbrella') },
    { model: 'parasol', x: 14.8, z: 4.4, rot: -0.5, params: { c0: '#FF9CC0', c1: '#FFE27A' }, label: L('sombrilla', 'umbrella') },
    { model: 'sandcastle', x: 1.6, z: 13.4, label: L('castillo de arena', 'sandcastle') },
    { model: 'beach_ball', x: 4.2, z: 13.8, label: L('pelota', 'ball') },
    { model: 'crab_deco', x: 7.4, z: 12.4, rot: 0.4, label: L('cangrejo', 'crab') },
    { model: 'crab_deco', x: -8.4, z: 5.6, rot: 2.2, params: { c0: '#FFB37A' }, label: L('cangrejo', 'crab') },
    { model: 'starfish_deco', x: 3.2, z: 11.6, label: L('estrella de mar', 'starfish') },

    // ── Puesto de Aguas Frescas: the app says what this player has bought for it (`co_aguas_…` = what stands beside it) ──
    { id: AGUAS_AT.id, model: 'aguas_stand', x: AGUAS_AT.x, z: AGUAS_AT.z, rot: AGUAS_AT.rot, late: 2.3, label: L('puesto de aguas', 'drinks stand') },
    { id: 'co_aguas_mesitas', model: 'aguas_tables', ...beside(3.15, 0.35), late: 1.0, label: L('mesita', 'little table') },
    { id: 'co_aguas_fuente', model: 'aguas_fountain', ...beside(2.35, -0.95), late: 0.7, label: L('fuente', 'fountain') },
  ],

  scatter: [
    { models: ['grass_tuft'], count: 90, area: 'grass', minDist: 1.1, s: [0.8, 1.25], seed: 1 },
    { models: ['flower_patch'], count: 14, area: 'grass', minDist: 2.6, seed: 2 },
    { models: ['starfish_deco', 'crab_deco'], count: 8, area: 'beach', minDist: 5, seed: 3 },
    { models: ['rock'], count: 8, area: 'beach', minDist: 4, seed: 5 },
    { models: ['grass_tuft'], count: 46, area: 'beach', minDist: 2.6, s: [0.9, 1.5], seed: 6 },
  ],

  spots: [
    { id: 'balloon_deck', service: 'balloon', x: 7.4, z: 9.3, r: 1.8, label: 'Globo', top: 2.6 },
    { id: 'giant_shell', service: 'none', x: 0, z: -11.6, r: 2.4, label: 'Concha gigante' },
    { id: 'olita_hut', service: 'none', x: -11, z: -6.2, r: 1.8, label: 'Cabaña de Olita' },
    { id: 'tide_pools', service: 'none', x: -11.5, z: 0.8, r: 4.2, label: 'Pozas de marea' },
    { id: 'pier', service: 'none', x: 22.6, z: -1, r: 1.8, label: 'Muelle' },
    // Pesca: the open end of the pier (clear of its corner posts, seen from the east), casting north (the rowboat floats on the south side)
    { id: 'co_fish_pier', service: 'fishing', x: 21.7, z: -1.5, r: 1.3, label: 'Lugar de pesca', cast: { x: 21.9, z: -5.3 }, top: 1.5 },
    // in front of the counter
    { id: AGUAS_AT.id, service: 'aguas', x: AGUAS_FRONT.x, z: AGUAS_FRONT.z, r: 1.5, label: 'Aguas frescas', prop: AGUAS_AT.id, top: 2.7, late: true },
    ...TREES.map(t => ({ id: t.id, service: 'tree' as const, x: t.x, z: t.z, r: 1.5, label: 'Árbol frutal', prop: t.id, item: t.item })),
  ],

  npcs: [{ npc: 'olita', x: -12.2, z: 1.4, face: 0.3, wander: 1.2 }],

  finds: [
    // shells and starfish along every beach, the spits and the tide pools
    { id: 'c_s1', x: -17, z: -2.5, tag: 'concha', items: ['f_shell_spiral', 'f_shell_fan'] },
    { id: 'c_s2', x: -16.4, z: 3.4, tag: 'concha', items: ['f_shell_fan', 'f_starfish', 'f_shell_spiral_pink'] },
    { id: 'c_s3', x: -9, z: 5.6, tag: 'concha', items: ['f_starfish', 'f_shell_spiral', 'f_starfish_blue'] },
    { id: 'c_s4', x: 5.2, z: 14.6, tag: 'concha', items: ['f_sand_dollar', 'f_shell_spiral', 'f_shell_fan_lilac'] },
    { id: 'c_s5', x: 11.5, z: 5, tag: 'concha', items: ['f_shell_fan', 'f_starfish', 'f_sand_dollar'] },
    { id: 'c_s6', x: 16.8, z: 7.8, tag: 'concha', items: ['f_shell_spiral', 'f_shell_cone'] },
    { id: 'c_s7', x: 19.2, z: 13.8, tag: 'concha', items: ['f_starfish_blue', 'f_shell_fan_lilac', 'f_sand_dollar'] },
    { id: 'c_s8', x: -17.4, z: -15.2, tag: 'concha', items: ['f_shell_spiral_pink', 'f_shell_cone', 'f_starfish'] },
    { id: 'c_s9', x: 17.6, z: -11.5, tag: 'concha', items: ['f_shell_fan', 'f_shell_fan_lilac', 'f_starfish'] },
    { id: 'c_s10', x: -7.4, z: -11.8, tag: 'concha', items: ['f_sand_dollar', 'f_shell_cone', 'f_shell_spiral'] },
    { id: 'c_s11', x: 14, z: 5.6, tag: 'concha', items: ['f_shell_spiral', 'f_shell_fan'] },
    { id: 'c_s12', x: 9.2, z: 13.2, tag: 'concha', items: ['f_starfish', 'f_shell_fan', 'f_shell_spiral'] },
    // oysters with pearls near the tide pools; the rare ones turn up only some days
    { id: 'c_o1', x: -14.2, z: 3.8, tag: 'concha', items: ['f_oyster_pearl'], chance: 0.55 },
    { id: 'c_o2', x: -16.6, z: -3.8, tag: 'concha', items: ['f_oyster_pearl', 'f_oyster_pearl', 'f_oyster_pink'], chance: 0.5 },
    { id: 'c_o3', x: -8.4, z: -3.2, tag: 'concha', items: ['f_oyster_pearl', 'f_oyster_pink'], chance: 0.3 },
    { id: 'c_g1', x: -18, z: -14.2, tag: 'concha', items: ['f_shell_cone_gold'], chance: 0.14 },
    // fruit that fell from the trees
    { id: 'c_f1', x: 2.4, z: -3.8, tag: 'fruta', items: ['f_coconut', 'f_banana'] },
    { id: 'c_f2', x: -6.5, z: -3, tag: 'fruta', items: ['f_mango', 'f_banana', 'f_coconut'] },
    { id: 'c_f3', x: 11.2, z: 2.2, tag: 'fruta', items: ['f_coconut', 'f_mango'] },
    { id: 'c_f4', x: -1.0, z: 8.6, tag: 'fruta', items: ['f_banana', 'f_mango'], chance: 0.7 },
    // sea treasures in out-of-the-way corners
    { id: 'c_t1', x: 20, z: 15.8, tag: 'tesoro', items: ['f_bottle', 'f_coin'] },
    { id: 'c_t2', x: -14.2, z: 12.0, tag: 'tesoro', items: ['f_gem_pink', 'f_gem_blue', 'f_coin'] },
    { id: 'c_t3', x: -17.6, z: -13, tag: 'tesoro', items: ['f_fossil', 'f_feather_blue'] },
    { id: 'c_t4', x: 18, z: -14, tag: 'tesoro', items: ['f_feather_blue', 'f_coin', 'f_gem_blue'] },
    { id: 'c_t5', x: -14.5, z: 5.4, tag: 'tesoro', items: ['f_coin', 'f_bottle'] },
    { id: 'c_t6', x: 6.6, z: -6.6, tag: 'tesoro', items: ['f_gem_blue', 'f_gem_pink', 'f_fossil', 'f_coin'], chance: 0.6 },
  ],

  spawn: { x: 4.2, z: 8.5 },
  ambient: { music: { day: 'coral', evening: 'coral', night: 'coral' }, butterflies: 4, birds: 3, fireflies: false },
};
