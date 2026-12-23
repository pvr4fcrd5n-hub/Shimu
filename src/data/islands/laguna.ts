/**
 * Laguna Cristal — a half moon of peach sand round a lagoon that shines at night. x east, z south (toward the camera).
 *
 * Plan (the kid lands at the south-east tip and follows the path round the water; two bridges cross it):
 *   SE   the balloon on its wooden pad, the board, two crystals that lean over the path
 *   E    Cuarzo's house inside a geode, his giant abacus; north of it his workbench (the geodes)
 *   N    the shining cave with a crown of crystals, the cart on its bit of track
 *   NW   the willows with strands of glass, a bench under them
 *   W    the crystals that sing, in a row by height; then the alley where Cuarzo rolls
 *   SW   a quiet beach with the best view of the islet
 *   C    the lagoon and its islet: the Great Crystal that floats, twelve places for twelve gems
 * Tall things stand north of the walkways (fronts toward the camera); what stands south of a path is low.
 * Spot, prop, tree and find ids are saved or used by Aventuras: never rename them.
 */
import type { IslandDef, PropPlacement, SpotDef } from '../islandDef';

const L = (es: string, en: string): { es: string; en: string } => ({ es, en });
const facing = (x: number, z: number, to: [number, number]): number => Math.atan2(to[0] - x, to[1] - z);

const gem = (x: number, z: number, kind: string, h: number, s = 1): PropPlacement => ({ model: 'crystal_bunch', x, z, s, rot: x * 1.3 + z, params: { gem: kind, h }, label: L('cristales', 'crystals') });
const great = (x: number, z: number, kind: string, h: number, r: number, o: Partial<PropPlacement> = {}): PropPlacement => ({ model: 'crystal_great', x, z, rot: x * 0.7 - z * 0.4, params: { gem: kind, h, r }, label: L('cristal gigante', 'giant crystal'), ...o });
const lamp = (x: number, z: number, kind: string, rot = x * 1.1): PropPlacement => ({ model: 'gem_lantern', x, z, rot, params: { gem: kind }, label: L('farol de cristal', 'lantern') });
const willow = (x: number, z: number, s = 1, lo?: string, hi?: string): PropPlacement => ({ model: 'crystal_willow', x, z, s, rot: x * 2.1 + z, ...(lo ? { params: { lo, hi: hi! } } : {}), label: L('sauce de cristal', 'willow') });
const puff = (x: number, z: number, lo: string, hi: string, s = 1): PropPlacement => ({ model: 'tree_puff', x, z, s, rot: x * 1.7 + z * 0.9, params: { lo, hi, glow: GLOW }, label: L('árbol', 'tree') });
const rock = (x: number, z: number, s = 1, kind = 'none'): PropPlacement => ({ model: 'laguna_rock', x, z, s, rot: x + z * 1.9, params: { gem: kind }, label: L('piedra', 'rock') });
/** The trees of this island keep a little light at night. */
const GLOW = 0.3;
const MINT: [string, string] = ['#7FD3B4', '#C9F3DA'], PEACH: [string, string] = ['#F6A98C', '#FFDCC4'], LILAC: [string, string] = ['#B99BE4', '#E9DBFB'];

/** The path round the lagoon, from the balloon to the quiet beach. */
const ROUND: [number, number][] = [
  [10.0, 11.4], [13.4, 7.4], [15.2, 1.6], [14.6, -4.6], [11.6, -9.8], [6.4, -13.4], [0, -14.6], [-6.4, -13.4], [-11.6, -9.8], [-14.4, -4.6], [-15.0, 1.4], [-13.4, 7.0], [-10.4, 11.2],
];

export const HOUSE: [number, number] = [20.0, -4.4];
export const BENCH: [number, number] = [16.6, -9.6];
export const CAVE: [number, number] = [0, -20.6];
export const ISLET: [number, number] = [0, -1];
export const CHIMES: [number, number] = [-18.9, -5.0];
export const ALLEY: [number, number] = [-19.7, 4.4];

/** The four puff trees that give fruit when shaken (once a day each). */
const TREES = [
  { id: 'la_tree1', x: 17.9, z: 5.8, look: PEACH, s: 1, item: 'f_pitaya' },
  { id: 'la_tree2', x: 13.8, z: -14.6, look: LILAC, s: 1.05, item: 'f_tuna' },
  { id: 'la_tree3', x: -20.4, z: -10.4, look: PEACH, s: 0.95, item: 'f_pitaya' },
  { id: 'la_tree4', x: -18.0, z: 12.2, look: LILAC, s: 0.95, item: 'f_tuna' },
];
/** Pesca: a small pier on the inner shore of the west arm. The float lands in the mouth of the lagoon, the islet behind it. */
const PIER = { x: -6.2, z: 8.8, len: 4.6 };

const BENCH_WILLOW = { x: -12.6, z: -13.2, rot: 0.55 };
const BENCH_BEACH = { x: -13.0, z: 12.6, rot: facing(-13.0, 12.6, [-2, 4]) };

export const LAGUNA: IslandDef = {
  id: 'numeros',
  half: 34,
  seed: 41,
  land: [
    { x: 10.6, z: 11.6, r: 5.6 }, { x: 14.7, z: 6.5, r: 6.0 }, { x: 16.5, z: -0.4, r: 6.4 }, { x: 15.1, z: -7.7, r: 6.6 },
    { x: 10.6, z: -13.6, r: 6.2 }, { x: 4.0, z: -17.0, r: 6.2 }, { x: -4.0, z: -17.0, r: 6.2 }, { x: -10.6, z: -13.6, r: 6.4 },
    { x: -15.1, z: -7.7, r: 6.6 }, { x: -16.5, z: -0.4, r: 6.6 }, { x: -14.7, z: 6.5, r: 6.2 }, { x: -10.6, z: 11.6, r: 5.4 },
    { x: 20.2, z: -3.6, r: 4.6 }, { x: 0, z: -20.8, r: 6.0 }, { x: -20.0, z: 4.0, r: 4.8 }, { x: -19.0, z: -5.6, r: 4.8 },
    { x: ISLET[0], z: ISLET[1], r: 4.9 },
  ],
  hills: [
    { x: -12.4, z: -15.4, r: 6, h: 0.9, soft: 0.8 },
    { x: 11.6, z: -16.0, r: 5.6, h: 0.9, soft: 0.8 },
    { x: 21.6, z: -7.4, r: 5, h: 0.7, soft: 0.8 },
  ],
  beach: 2.3,
  colors: {
    grass: '#CDF1C2', grass2: '#A5E3BC', sand: '#FFE4CB', path: '#EFDCEF', cliff: '#D6B9D8',
    shallow: '#8DF3E2', deep: '#46B4DE', glow: '#2FE6D8', plaza: '#F4E8F8',
  },
  paths: [
    { kind: 'stone', w: 2.1, pts: ROUND },
    { kind: 'stone', w: 1.8, pts: [[14.8, -3.2], [16.8, -2.6], [18.8, -2.6]] },          // → Cuarzo's door
    { kind: 'stone', w: 1.8, pts: [[13.0, -7.4], [14.6, -8.0], [16.0, -8.2]] },          // → the workbench
    { kind: 'stone', w: 2.2, pts: [[0, -14.6], [0, -16.6], [0, -18.8]] },                // → the cave
    { kind: 'stone', w: 1.8, pts: [[-14.8, -2.6], [-16.8, -2.9], [-18.6, -3.0]] },       // → the crystals that sing
    { kind: 'stone', w: 1.8, pts: [[15.2, 0.2], [13.0, -0.8], [11.2, -1.0]] },           // → east bridge
    { kind: 'stone', w: 1.8, pts: [[-15.0, 0.4], [-13.0, -0.8], [-11.2, -1.0]] },        // → west bridge
    { kind: 'stone', w: 1.7, pts: [[-14.6, 4.0], [-16.4, 5.8], [-17.9, 7.0]] },          // → the alley
  ],
  pads: [
    { x: 10.4, z: 11.8, r: 2.8, kind: 'wood' },
    { x: ISLET[0], z: ISLET[1], r: 3.1, kind: 'stone', level: true },
  ],
  decks: [
    { x: 7.5, z: -1, w: 8.6, d: 1.75, y: 0.62 },
    { x: -7.5, z: -1, w: 8.6, d: 1.75, y: 0.62 },
    { x: PIER.x, z: PIER.z, w: PIER.len, d: 1.75, y: 0.62 },
  ],

  props: [
    // ── the islet ──
    { id: 'la_great', model: 'great_crystal', x: ISLET[0], z: ISLET[1], label: L('Gran Cristal', 'Great Crystal') },
    { model: 'laguna_bridge', x: 7.5, z: -1, y: 0.62, params: { len: 8.6 }, solid: 0, label: L('puente', 'bridge') },
    { model: 'laguna_bridge', x: -7.5, z: -1, y: 0.62, params: { len: 8.6 }, solid: 0, label: L('puente', 'bridge') },
    gem(-2.6, -4.1, 'rosa+lila', 0.8), gem(2.8, -4.0, 'cielo+menta', 0.7), gem(3.4, 2.0, 'miel', 0.45), gem(-3.3, 2.1, 'cielo', 0.4),

    // ── landing ──
    { model: 'balloon', x: 11.9, z: 13.0, label: L('globo', 'balloon') },
    { model: 'welcome_sign_laguna', x: 7.7, z: 10.0, rot: 0.2, label: L('letrero', 'sign') },
    { model: 'crystal_gate', x: 13.6, z: 7.3, rot: 0.5, params: { gem: 'rosa+cielo' }, label: L('arco de cristal', 'arch') },
    lamp(12.6, 10.0, 'miel', 2.6),

    // ── Cuarzo's yard ──
    { id: 'la_house', model: 'geode_house', x: HOUSE[0], z: HOUSE[1], rot: -0.42, label: L('casa de Cuarzo', 'house') },
    { model: 'crystal_abacus', x: 18.9, z: 1.6, rot: -0.5, label: L('ábaco', 'abacus') },
    { id: 'la_bench', model: 'geode_bench', x: BENCH[0], z: BENCH[1], rot: -0.25, label: L('mesa de geodas', 'workbench') },
    { model: 'geode_rock', x: 18.7, z: -9.4, rot: -0.5, params: { gem: 'rosa', r: 0.62 }, label: L('geoda', 'geode') },
    { model: 'geode_rock', x: 19.8, z: -10.4, rot: -0.2, params: { gem: 'cielo', r: 0.5 }, label: L('geoda', 'geode') },
    lamp(17.2, -4.2, 'lila', 0.4), lamp(13.1, -10.4, 'cielo', 0.8),

    // ── the shining cave ──
    { model: 'crystal_cave', x: CAVE[0], z: CAVE[1], label: L('cueva brillante', 'cave') },
    { model: 'gem_cart', x: 5.0, z: -17.6, rot: 0.24, label: L('carrito', 'cart') },
    great(-5.6, -22.0, 'rosa', 3.4, 0.62), great(5.8, -22.4, 'lila', 3.8, 0.66), great(9.6, -19.0, 'menta', 2.6, 0.5), great(-9.4, -19.4, 'cielo', 2.9, 0.54),
    lamp(-1.9, -16.4, 'rosa', 2.9), lamp(1.9, -16.4, 'menta', 0.2),
    { model: 'geode_rock', x: -4.6, z: -17.4, rot: 0.3, params: { gem: 'miel', r: 0.6 }, label: L('geoda', 'geode') },

    // ── the willows ──
    willow(-9.2, -16.8, 1.1), willow(-13.8, -15.2, 1.15, '#A9A2E8', '#E4E0FF'), willow(-17.2, -11.4, 1.05), willow(-6.0, -17.6, 0.9, '#8FCFE0', '#D8F6F4'),
    { id: 'la_bench_willow', model: 'bench', ...BENCH_WILLOW, params: { c0: '#C9B4F4' }, label: L('banca', 'bench') },
    lamp(-9.8, -12.8, 'miel', 2.2),

    // ── west ──
    { id: 'la_chimes', model: 'crystal_chimes', x: CHIMES[0], z: CHIMES[1], label: L('cristales que cantan', 'chimes') },
    { id: 'la_lane', model: 'crystal_lane', x: ALLEY[0], z: ALLEY[1], label: L('pista de boliche', 'bowling lane') },
    great(-22.4, -8.2, 'miel', 2.4, 0.48), great(-23.0, -2.6, 'lila', 2.0, 0.42),
    lamp(-16.6, -5.0, 'rosa', 0.4),

    // ── the quiet beach ──
    { id: 'la_bench_beach', model: 'bench', ...BENCH_BEACH, params: { c0: '#FFD36B' }, label: L('banca', 'bench') },
    { model: 'parasol', x: -14.6, z: 11.6, rot: -1.7, label: L('sombrilla', 'umbrella') },
    lamp(-11.9, 9.4, 'cielo', 0.6),

    // ── the fishing pier ──
    { model: 'laguna_bridge', x: PIER.x, z: PIER.z, y: 0.62, params: { len: PIER.len }, solid: 0, label: L('muelle', 'pier') },
    { model: 'fishing_sign', x: -8.9, z: 7.4, rot: 0.15, params: { c0: '#FF8FC4', c1: '#8FD8FF' }, label: L('pesca', 'fishing') },
    { model: 'lily_pads', x: -7.2, z: 3.4, y: 0.05, rot: 1.0, solid: 0, label: L('nenúfares', 'lily pads') },
    { model: 'lily_pads', x: 8.0, z: 4.6, y: 0.05, rot: 3.1, solid: 0, label: L('nenúfares', 'lily pads') },
    { model: 'lily_pads', x: -2.6, z: -9.4, y: 0.05, rot: 5.0, solid: 0, label: L('nenúfares', 'lily pads') },

    // ── crystals that grow in the lagoon and in the sea around ──
    great(5.6, 6.6, 'cielo', 1.7, 0.4, { y: -0.5 }), great(-6.0, 6.0, 'rosa', 1.9, 0.42, { y: -0.5 }), great(-5.0, -8.8, 'menta', 1.3, 0.34, { y: -0.4 }), great(6.2, -8.6, 'lila', 1.5, 0.36, { y: -0.4 }),
    great(-26.4, -13, 'cielo', 3.0, 0.62, { y: -0.6 }), great(26.8, -12.4, 'rosa', 3.2, 0.64, { y: -0.6 }), great(17.6, -21.6, 'miel', 2.6, 0.54, { y: -0.6 }), great(-18.6, -21.4, 'lila', 3.0, 0.6, { y: -0.6 }),
    great(26.6, 8.0, 'menta', 1.8, 0.44, { y: -0.6 }), great(-26.8, 9.0, 'rosa', 1.9, 0.44, { y: -0.6 }),

    // ── trees, rocks and bunches ──
    ...TREES.map((t): PropPlacement => ({ ...puff(t.x, t.z, ...t.look, t.s), id: t.id, params: { lo: t.look[0], hi: t.look[1], fruit: t.item.slice(2), glow: GLOW }, label: L('árbol frutal', 'fruit tree') })),
    puff(19.6, 8.4, ...LILAC, 0.9), puff(7.0, -18.8, ...PEACH, 0.9), puff(20.8, -12.6, ...PEACH), puff(23.4, -1.0, ...LILAC, 0.95), puff(22.8, -9.2, ...MINT),
    puff(-22.6, 1.4, ...MINT, 1.0), puff(-23.0, 6.6, ...PEACH, 0.9),
    gem(10.2, 7.8, 'cielo+menta', 0.7), gem(17.4, 4.0, 'miel+rosa', 0.8), gem(12.0, -12.6, 'rosa', 0.9), gem(8.2, -15.6, 'cielo+lila', 1.1), gem(-3.6, -13.0, 'menta', 0.5), gem(-7.8, -11.2, 'lila', 0.55),
    gem(-17.6, -8.6, 'cielo', 0.9), gem(-11.2, -6.2, 'miel', 0.5), gem(-12.2, 3.4, 'rosa', 0.6), gem(-16.6, 9.4, 'cielo+rosa', 0.8), gem(12.2, 3.4, 'lila', 0.5), gem(11.4, -5.6, 'menta', 0.5),
    rock(21.4, 4.6, 1.0, 'lila'), rock(8.4, 14.8, 0.8), rock(14.6, 13.6, 0.9, 'rosa'), rock(-8.0, 14.6, 0.8, 'menta'), rock(-15.6, 14.0, 0.9), rock(-21.2, 9.6, 0.9, 'miel'), rock(3.0, -12.0, 0.6), rock(-20.6, -13.2, 0.9, 'rosa'),
  ],

  festive: [
    { model: 'pine_festive', x: 22.6, z: -5.6, s: 0.9, label: L('árbol de Navidad', 'Christmas tree') },
    { model: 'gift_pile', x: 17.4, z: -6.0, rot: 0.4, label: L('regalos', 'gifts') },
    { model: 'gift_pile', x: 8.0, z: 12.6, rot: -0.5, label: L('regalos', 'gifts') },
  ],

  scatter: [
    { models: ['grass_tuft'], count: 90, area: 'grass', minDist: 1.1, s: [0.8, 1.2], seed: 1 },
    { models: ['glass_flower'], count: 70, area: 'grass', minDist: 1.3, s: [1.2, 1.8], seed: 2 },
    { models: ['gem_pebbles'], count: 60, area: 'beach', minDist: 1.6, s: [0.9, 1.7], seed: 3 },
  ],

  spots: [
    { id: 'balloon_deck', service: 'balloon', x: 10.4, z: 12.4, r: 1.8, label: 'Globo', top: 2.6 },
    { id: 'la_cave', service: 'none', x: CAVE[0], z: CAVE[1] + 2.4, r: 2.2, label: 'Cueva Brillante' },
    { id: 'la_bench', service: 'geodes', x: BENCH[0], z: BENCH[1] + 1.5, r: 1.7, label: 'Las geodas', prop: 'la_bench', top: 1.9 },
    { id: 'la_chimes', service: 'chimes', x: CHIMES[0], z: CHIMES[1] + 1.4, r: 1.7, label: 'Cristales que cantan', prop: 'la_chimes', top: 2.0 },
    { id: 'la_lane', service: 'bowling', x: ALLEY[0] + 1.5, z: ALLEY[1] + 3.3, r: 1.8, label: 'Boliche de Cuarzo', prop: 'la_lane', top: 1.6 },
    { id: 'la_islet', service: 'none', x: ISLET[0], z: ISLET[1], r: 3.2, label: 'Gran Cristal' },
    { id: 'la_fish', service: 'fishing', x: PIER.x + PIER.len / 2 - 0.75, z: PIER.z, r: 1.3, label: 'Lugar de pesca', cast: { x: -1.2, z: 8.0 }, top: 1.5 },
    ...TREES.map((t): SpotDef => ({ id: t.id, service: 'tree', x: t.x, z: t.z, r: 1.5, label: 'Árbol frutal', prop: t.id, item: t.item })),
  ],
  npcs: [{ npc: 'cuarzo', x: BENCH[0] - 2.4, z: BENCH[1] + 2.2, face: 0.5, wander: 0.8 }],
  finds: [
    // flowers: water lilies that float at the edge of the lagoon (picked from the sand), crystal flowers in the grass
    { id: 'la_f1', x: -9.12, z: 2.37, tag: 'flor', items: ['f_water_lily'] },
    { id: 'la_f2', x: 8.7, z: 4.0, tag: 'flor', items: ['f_water_lily'] },
    { id: 'la_f3', x: 8.55, z: -5.9, tag: 'flor', items: ['f_water_lily'] },
    { id: 'la_f4', x: -4.0, z: -9.72, tag: 'flor', items: ['f_water_lily'] },
    { id: 'la_f5', x: -16.8, z: 1.0, tag: 'flor', items: ['f_crystal_flower'] },
    { id: 'la_f6', x: 17.6, z: -0.6, tag: 'flor', items: ['f_crystal_flower'] },
    { id: 'la_f7', x: 9.4, z: -16.8, tag: 'flor', items: ['f_crystal_flower'], chance: 0.8 },
    { id: 'la_f8', x: -7.6, z: -15.0, tag: 'flor', items: ['f_crystal_flower'], chance: 0.8 },
    // small animals: dragonflies over the shore, snails among the stones, and the butterflies that wait for the evening
    { id: 'la_f9', x: 10.2, z: 2.4, tag: 'bicho', kind: 'air', items: ['f_crystal_dragonfly'] },
    { id: 'la_f10', x: -10.4, z: -4.4, tag: 'bicho', kind: 'air', items: ['f_crystal_dragonfly'] },
    { id: 'la_f11', x: -8.8, z: 10.8, tag: 'bicho', kind: 'air', items: ['f_crystal_dragonfly'], chance: 0.8 },
    { id: 'la_f12', x: 16.2, z: 8.8, tag: 'bicho', items: ['f_shiny_snail'] },
    { id: 'la_f13', x: -19.0, z: -8.8, tag: 'bicho', items: ['f_shiny_snail'] },
    { id: 'la_f14', x: 6.6, z: 13.6, tag: 'bicho', items: ['f_shiny_snail'], chance: 0.8 },
    { id: 'la_f15', x: 1.7, z: 2.1, tag: 'bicho', kind: 'air', items: ['f_light_butterfly'], hours: [17, 7] },
    { id: 'la_f16', x: -15.6, z: -12.6, tag: 'bicho', kind: 'air', items: ['f_light_butterfly'], hours: [17, 7] },
    { id: 'la_f17', x: 11.4, z: -16.4, tag: 'bicho', kind: 'air', items: ['f_light_butterfly'], hours: [17, 7] },
    // fruit that fell from the four trees
    { id: 'la_f18', x: 19.0, z: 7.0, tag: 'fruta', items: ['f_pitaya'] },
    { id: 'la_f19', x: 14.2, z: -12.9, tag: 'fruta', items: ['f_tuna'], chance: 0.8 },
    { id: 'la_f20', x: -18.9, z: -11.6, tag: 'fruta', items: ['f_pitaya'], chance: 0.8 },
    { id: 'la_f21', x: -16.4, z: 13.0, tag: 'fruta', items: ['f_tuna', 'f_pitaya'], chance: 0.8 },
    // treasures: polished stones on the beaches, crystals near the cave and the workbench; the moon drop is rare
    { id: 'la_f22', x: -11.4, z: 14.6, tag: 'tesoro', items: ['f_smooth_pebble'] },
    { id: 'la_f23', x: 22.2, z: 1.8, tag: 'tesoro', items: ['f_smooth_pebble'] },
    { id: 'la_f24', x: 5.4, z: -11.6, tag: 'tesoro', items: ['f_smooth_pebble', 'f_crystal_point'] },
    { id: 'la_f25', x: 3.3, z: -16.6, tag: 'tesoro', items: ['f_crystal_point'] },
    { id: 'la_f26', x: 21.4, z: -7.6, tag: 'tesoro', items: ['f_mini_geode', 'f_crystal_point'] },
    { id: 'la_f27', x: -11.6, z: -17.2, tag: 'tesoro', items: ['f_mini_geode', 'f_smooth_pebble'], chance: 0.8 },
    { id: 'la_f28', x: 17.2, z: 10.4, tag: 'tesoro', items: ['f_crystal_point'], chance: 0.8 },
    { id: 'la_f29', x: -1.8, z: 2.2, tag: 'tesoro', items: ['f_moon_drop', 'f_crystal_point', 'f_smooth_pebble'], chance: 0.6 },
    { id: 'la_f30', x: -9.6, z: 13.6, tag: 'tesoro', items: ['f_moon_drop', 'f_mini_geode', 'f_crystal_point'], chance: 0.6 },
  ],
  spawn: { x: 9.8, z: 11.2, face: Math.PI },
  ambient: { music: { day: 'laguna', evening: 'laguna', night: 'laguna_night' }, butterflies: 3, birds: 2, fireflies: true },
};
