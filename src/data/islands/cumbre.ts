/**
 * Cumbre Estelar — a gentle mountain above the clouds. x east, z south (toward the camera).
 *
 * Plan (the kid lands at the south-east foot, then climbs north along the pale stone path):
 *   SE   the balloon on its wooden pad, the welcome sign, star pennants over the start of the path
 *   S    the foot meadow: Estela's round cabin west of the path (door to the camera), alpine flowers
 *   W    the warm spring (the mountain pond, dressed with a stone rim and steam) and a bench facing it
 *   E    the plum orchard on the gentle slope, then the wooden lookout on the east shoulder
 *   C    the climb: lilac rock, star lanterns and cairns at the bends
 *   1st  the first snowy terrace: the campfire with log seats (west), the snowman and sled (east),
 *        the crystal garden at the west edge
 *   N    THE GOAL: the summit, the star mosaic deck with the Gran Telescopio and Estela, the rock
 *        spires in an arc behind it, then the sea of clouds
 * Tall things stand north of the walkways (fronts toward the camera); the south side of every path
 * and spot stays low (flowers, bushes, cairns), so the camera never loses the player.
 * Spot, prop, tree and find ids are saved or used by Aventuras: never rename them.
 */
import type { IslandDef, PropPlacement, SpotDef } from '../islandDef';

const L = (es: string, en: string): { es: string; en: string } => ({ es, en });

/** Rotation that turns a prop's front toward a point. */
const facing = (x: number, z: number, to: [number, number]): number => Math.atan2(to[0] - x, to[1] - z);

/** Star lantern (the lamp glows at night). */
const lantern = (x: number, z: number, c0?: string): PropPlacement =>
  ({ model: 'star_lantern', x, z, rot: x * 1.7, ...(c0 ? { params: { c0 } } : {}), label: L('farol de estrella', 'lantern') });
/** Pines: green at the foot of the mountain (snow 0), snowier the higher they stand. */
const pine = (x: number, z: number, s = 1, snow = 0): PropPlacement =>
  ({ model: 'pine_snowy', x, z, s, rot: x * 3.7 + z, params: { snow }, label: L('pino', 'pine tree') });
const bush = (x: number, z: number, s = 1): PropPlacement => ({ model: 'snow_bush', x, z, s, rot: x * 2.3 + z });
const cairn = (x: number, z: number, snow = 0): PropPlacement =>
  ({ model: 'cairn', x, z, rot: x + z, params: { snow }, label: L('montoncito de piedras', 'stones') });
const crag = (x: number, z: number, n: number, s = 1): PropPlacement =>
  ({ model: 'crag_spire', x, z, s, rot: x * 0.7 + z * 0.3, params: { n, snow: 1 }, label: L('pico de roca', 'rock') });
/** Clouds floating on the sea around the island (walk-through, all of it moves). */
const cloud = (x: number, z: number, y: number, s = 1): PropPlacement => ({ model: 'cloud_puff', x, z, y, s, rot: x * 0.4 + z, solid: 0 });

/** The stone path from the balloon up to the summit (the lead's route). */
const MAIN: [number, number][] = [
  [3.6, 12.6], [2.6, 9.2], [0.6, 5.6], [-2.6, 2.6], [-5.6, -0.4], [-6.6, -3.8], [-4.6, -6.8], [-1, -7.7], [2.6, -7.5], [4.7, -9], [3.7, -10.8], [1.3, -11.6],
];

/** The summit: the deck's centre, the telescope a little north of it, the kid stands south of it. */
const DECK: [number, number] = [0, -11.6];
const SCOPE: [number, number] = [0, -12.2];

/** The warm spring (the pond) and the lookout deck. */
const SPRING: [number, number] = [-12, 4.5];
const LOOK: [number, number] = [12.8, 2.8];

/** The campfire on the first terrace, with three log seats around its north half. */
const FIRE: [number, number] = [-3.5, -3.5];
const SEATS = [180, 270, 0].map(deg => {
  const a = (deg * Math.PI) / 180, r = 1.3;
  const x = FIRE[0] + Math.cos(a) * r, z = FIRE[1] + Math.sin(a) * r;
  // a log can be sat on from its outer side (the kid walks up to it facing the fire)
  return { id: `cu_log_${deg === 180 ? 'w' : deg === 270 ? 'n' : 'e'}`, x, z, rot: -a - Math.PI / 2, sx: FIRE[0] + Math.cos(a) * 2.05, sz: FIRE[1] + Math.sin(a) * 2.05 };
});

/** Lookout railing: 2-unit sections round the far (north to south-east) side of the deck. */
const RAILS = [-75, -20, 35].map(deg => {
  const a = (deg * Math.PI) / 180, r = 2.15;
  return { x: LOOK[0] + Math.cos(a) * r, z: LOOK[1] + Math.sin(a) * r, rot: -a - Math.PI / 2 };
});

/** The plum orchard on the slope north of the lookout path: each tree can be shaken once a day. */
const TREES: { id: string; x: number; z: number }[] = [
  { id: 'cu_tree_1', x: 4.6, z: 2.4 },
  { id: 'cu_tree_2', x: 7.3, z: 1.2 },
  { id: 'cu_tree_3', x: 9.8, z: 0.2 },
];

const BENCH_SPRING = { x: -8.3, z: 3.1, rot: facing(-8.3, 3.1, SPRING) };
const BENCH_LOOK = { x: 12.3, z: 1.3, rot: 0.8 };
/** A bench on the south-west shore looking out over the sea of clouds (its back to the island). */
const BENCH_CLOUDS = { x: -19.6, z: 11.4, rot: facing(-19.6, 11.4, [-25, 16]) };
const front = (b: { x: number; z: number; rot: number }, d = 0.85): [number, number] => [b.x + Math.sin(b.rot) * d, b.z + Math.cos(b.rot) * d];

export const CUMBRE: IslandDef = {
  id: 'cumbre',
  half: 32,
  seed: 29,
  land: [
    { x: 0, z: -4, r: 15.5 },
    { x: 1.5, z: 10.5, r: 8.5 },
    { x: -11.5, z: 3, r: 8.5 },
    { x: 12, z: 2.5, r: 8.5 },
    { x: -18.5, z: 9, r: 3.2 }, { x: -21, z: 12.5, r: 2.4 },
    { x: 19, z: 9, r: 3.4 }, { x: 22, z: 12, r: 2.4 },
    { x: 8, z: 17, r: 3.5 }, { x: -6, z: 17.5, r: 3.2 },
    { x: -9, z: -15, r: 4 }, { x: 9, z: -15, r: 4 },
    // (layout) widen the green foot meadow a little: room for the cabin (west) and the meadow east of the path
    { x: -5, z: 8.5, r: 5.5 }, { x: 7.5, z: 8, r: 5 },
  ],
  hills: [
    { x: 0, z: -6.5, r: 17, h: 2.3, soft: 0.85 },
    { x: 0, z: -8, r: 10.5, h: 1.4, soft: 0.1, flat: 0.72 },
    { x: 0, z: -11, r: 5.4, h: 1.3, soft: 0.1, flat: 0.6 },
    { x: 12.5, z: 3, r: 5, h: 0.45, soft: 0.6 },
  ],
  ponds: [{ x: SPRING[0], z: SPRING[1], r: 1.7 }],
  beach: 3.2,
  colors: {
    grass: '#C4E8C2', grass2: '#A8DCCB', sand: '#E9E3F5', path: '#DDD2F0', cliff: '#B9A8E0',
    // the sea around the island is a sea of clouds (billow tops, lavender hollows); the warm spring is turquoise
    shallow: '#FFFFFF', deep: '#DAD0F4', sea: 'clouds', pond: { shallow: '#A8F0E0', deep: '#4FC8C2' }, plaza: '#F4EFFF',
    high: { rockAt: 3.0, rock: '#C3B4E6', snowAt: 4.3, snow: '#FBFAFF' },
  },
  paths: [
    { kind: 'stone', w: 2.2, pts: MAIN },
    { kind: 'stone', w: 1.9, pts: [[-0.6, 4.4], [-4.6, 4.2], [-8.5, 4.8]] },                    // → warm spring
    { kind: 'stone', w: 1.9, pts: [[1.2, 6.6], [5.5, 5.2], [9.2, 4.3], [11.0, 3.4]] },         // → lookout
    { kind: 'stone', w: 1.5, pts: [[2.3, 9.0], [-1.2, 10.0], [-4.6, 10.3]] },                 // → Estela's door
    { kind: 'stone', w: 1.8, pts: [[-6.2, -2.0], [-2.6, -1.3], [1.4, -1.9], [4.5, -3.0]] },    // across the first terrace
  ],
  pads: [
    { x: 5.8, z: 13.2, r: 2.8, kind: 'wood' },
    { x: DECK[0], z: DECK[1], r: 2.6, kind: 'stone', level: true },   // the star deck stands level on the summit
    { x: LOOK[0], z: LOOK[1], r: 2.3, kind: 'wood' },
  ],

  props: [
    // ── the summit: star deck, Gran Telescopio, the rock crown behind ──
    { model: 'star_deck', x: DECK[0], z: DECK[1], solid: 0 },
    { id: 'cu_telescope', model: 'big_telescope', x: SCOPE[0], z: SCOPE[1], label: L('telescopio', 'telescope') },
    // (no lantern north-east of the deck: in a conversation with Estela it stood right behind her head)
    lantern(-3.4, -13.7), lantern(3.5, -9.8),
    crag(0.4, -16.4, 3, 1.05), crag(-5.6, -15.0, 3), crag(5.8, -14.8, 3), crag(-9.8, -12.4, 2, 0.85), crag(10.0, -11.6, 2, 0.85),

    // ── landing ──
    // at the pad's south-east side: further north its envelope filled the bottom of the phone screen while
    // the kid walked the orchard and lookout path
    { model: 'balloon', x: 7.0, z: 14.5, label: L('globo', 'balloon') },
    { model: 'welcome_sign_cumbre', x: 1.2, z: 12.0, rot: 0.35, label: L('letrero', 'sign') },
    { model: 'star_pennants', x: 3.0, z: 10.6, rot: 0.28, label: L('banderitas', 'flags') },
    lantern(2.1, 13.7), lantern(5.3, 11.1),
    cairn(0.4, 13.6),

    // ── Estela's cabin ──
    { model: 'estela_cabin', x: -4.8, z: 8.6, label: L('cabaña', 'cabin') },
    { model: 'alpine_flowers', x: -2.6, z: 9.0, solid: 0 },
    { model: 'alpine_flowers', x: -7.0, z: 9.6, solid: 0 },
    { model: 'sled', x: -2.9, z: 7.4, rot: 0.6, solid: 0, label: L('trineo', 'sled') },

    // ── the warm spring ──
    { model: 'hotspring_rim', x: SPRING[0], z: SPRING[1], y: 0.9, label: L('poza tibia', 'hot spring') },
    { model: 'hotspring_steam', x: SPRING[0], z: SPRING[1], y: 0.84 },   // at the water surface (POND_Y)
    { id: 'cu_bench_spring', model: 'bench', ...BENCH_SPRING, params: { c0: '#C9B4F4' }, label: L('banca', 'bench') },
    lantern(-9.0, 1.6),

    // ── the plum orchard ──
    ...TREES.map((t): PropPlacement => ({ id: t.id, model: 'tree_fruit', x: t.x, z: t.z, params: { fruit: 'plum' }, label: L('ciruelo', 'plum tree') })),

    // ── the lookout ──
    ...RAILS.map((r): PropPlacement => ({ model: 'lookout_rail', ...r, label: L('barandal', 'railing') })),
    { model: 'lookout_arch', x: 10.7, z: 3.4, rot: -1.1, label: L('mirador', 'lookout') },
    { id: 'cu_bench_look', model: 'bench', ...BENCH_LOOK, params: { c0: '#FFD36B' }, label: L('banca', 'bench') },
    { model: 'star_pennants', x: 12.9, z: -0.3, rot: 0.05, label: L('banderitas', 'flags') },

    // ── the climb: lanterns and cairns at the bends ──
    lantern(1.9, 5.0), lantern(-1.4, 1.6), lantern(-7.5, 0.4), lantern(-8.3, -4.3), lantern(-5.2, -8.4), lantern(6.2, -9.5),
    cairn(-3.4, 0.4), cairn(-8.0, -1.8, 0.6), cairn(2.8, -6.2, 1), cairn(5.6, -11.0, 1),

    // ── the first terrace: campfire (west), snowman and snowballs (east), crystal garden (west edge) ──
    { model: 'campfire', x: FIRE[0], z: FIRE[1], label: L('fogata', 'campfire') },
    ...SEATS.map((s): PropPlacement => ({ id: s.id, model: 'log_seat', x: s.x, z: s.z, rot: s.rot, params: { snow: 0.6 }, label: L('tronco', 'log') })),
    { model: 'snowman', x: 4.5, z: -4.6, rot: -0.2, params: { bare: true }, label: L('muñeco de nieve', 'snowman') },
    { model: 'sled', x: 5.9, z: -3.6, rot: -0.9, solid: 0.3, label: L('trineo', 'sled') },
    { model: 'snowball_pile', x: 3.0, z: -4.9, solid: 0, label: L('bolas de nieve', 'snowballs') },
    { model: 'ice_crystal', x: -6.6, z: -9.6, s: 1.5, rot: 0.3, label: L('cristal de hielo', 'ice') },
    { model: 'ice_crystal', x: -7.9, z: -8.7, s: 1.25, rot: 1.9, label: L('cristal de hielo', 'ice') },
    { model: 'ice_crystal', x: -5.5, z: -10.6, s: 1.2, rot: 3.1 },
    { model: 'ice_crystal', x: -7.7, z: -10.4, s: 1.35, rot: 4.4 },

    // ── bushes and rocks ──
    bush(-0.9, 0.6), bush(1.8, -0.4, 0.9), bush(-9.0, -1.2), bush(-9.2, -6.0), bush(0.6, -4.9, 0.85),
    bush(7.2, -3.4), bush(8.2, -6.4, 0.9), bush(-2.4, -9.6, 0.9), bush(5.9, -12.4), bush(-3.6, -13.4, 0.9),
    bush(-4.4, -5.8, 0.8),
    { model: 'rock_big', x: -11.8, z: -8.8, s: 0.8, rot: 0.6, label: L('piedra', 'rock') },
    { model: 'rock_big', x: 11.6, z: -6.2, s: 0.85, rot: 2.1, label: L('piedra', 'rock') },
    { model: 'rock_big', x: 15.4, z: -3.2, s: 0.7, rot: 4 },

    // ── the wide shore (south-west and south-east): only low things, in loose groups, so the long
    //    sandy walk has something to find; a bench looks out over the sea of clouds ──
    { id: 'cu_bench_clouds', model: 'bench', ...BENCH_CLOUDS, params: { c0: '#A8C8F4' }, label: L('banca', 'bench') },
    cairn(-12.5, 10.2), cairn(15.5, 9.6), cairn(-3.6, 17.6),
    { model: 'rock', x: -18.6, z: 7.4, s: 1.1, rot: 0.4 }, { model: 'rock', x: -17.7, z: 7.9, s: 0.7, rot: 2.2 },
    { model: 'rock', x: -10.4, z: 10.6, s: 0.9, rot: 1.3 },
    { model: 'rock', x: 19.8, z: 11.2, s: 1.1, rot: 3.3 }, { model: 'rock', x: 20.6, z: 11.9, s: 0.75, rot: 0.9 },
    { model: 'rock', x: 8.4, z: 15.8, s: 0.9, rot: 5.1 }, { model: 'rock', x: 0.8, z: 18.2, s: 0.85, rot: 2.6 },
    { model: 'snow_tuft', x: -20.5, z: 13.2, solid: 0 }, { model: 'snow_tuft', x: -19.6, z: 10.6, solid: 0 },
    { model: 'snow_tuft', x: 21.0, z: 12.8, solid: 0 }, { model: 'snow_tuft', x: 12.6, z: 10.4, solid: 0 },

    // ── pines: green at the foot (loose groups at the edges), snowy up the mountain ──
    pine(-15.6, 2.2, 1.1), pine(-16.4, -1.4), pine(-13.6, -2.8, 0.95), pine(-17.4, 5.8, 0.9), pine(-16.6, 9.0, 0.95),
    pine(-9.6, 11.6, 0.9), pine(-1.8, 14.8, 0.95),
    pine(16.4, -0.8), pine(14.4, -4.2, 1.05), pine(17.4, 3.4, 0.9), pine(11.4, 8.6, 0.95), pine(15.2, 8.4, 1.05), pine(9.8, 11.4, 0.9),
    pine(-12.2, -6.4, 1, 0.3), pine(12.6, -8.6, 1, 0.4),
    pine(-10.2, -3.6, 1, 0.6), pine(-10.8, -8.0, 1.05, 0.8), pine(-8.6, -11.8, 1.1, 1), pine(-5.0, -12.9, 1, 1),
    pine(7.8, -5.6, 0.95, 0.6), pine(8.8, -9.0, 1.05, 0.9), pine(7.0, -12.6, 1.05, 1),

    // ── the sea of clouds (the sea itself is a cloud floor): low swells that sit on it in loose
    //    overlapping banks off the shore, at the sides and far behind; none straight behind the crags
    //    (they would look stuck on the spire tops) and none over the landing ──
    cloud(-16.5, -20, 0.15, 1.25), cloud(-20.5, -17, 0.1, 1.05), cloud(16, -20.5, 0.15, 1.2), cloud(20.5, -16, 0.05, 1.0),
    cloud(-26.5, -6, 0.1, 1.2), cloud(-27.5, -1, 0.0, 0.95), cloud(26.5, -4.5, 0.1, 1.2), cloud(27.5, 1, 0.0, 0.95),
    cloud(-27.5, 8, 0.05, 1.05), cloud(28, 9.5, 0.05, 1.1), cloud(-21, 22, 0.0, 0.9), cloud(20, 23, 0.0, 0.9),
  ],

  // fiesta season: a little festive tree and presents at the cabin, the landing and the summit deck
  festive: [
    { model: 'pine_festive', x: -7.4, z: 9.9, s: 0.85, label: L('árbol de Navidad', 'Christmas tree') },
    { model: 'gift_pile', x: -2.7, z: 8.0, rot: 0.4, label: L('regalos', 'gifts') },
    { model: 'gift_pile', x: 8.6, z: 10.8, rot: -0.5, label: L('regalos', 'gifts') },
    { model: 'pine_festive', x: -3.9, z: -11.6, s: 0.75, label: L('árbol de Navidad', 'Christmas tree') },
    { model: 'gift_pile', x: -2.2, z: -13.1, rot: 0.8, label: L('regalos', 'gifts') },
  ],

  scatter: [
    // grass and alpine flowers only on the green meadows at the foot
    { models: ['grass_tuft'], count: 40, area: { x: 1, z: 10, r: 6.5 }, minDist: 1.1, s: [0.8, 1.2], seed: 1 },
    { models: ['grass_tuft'], count: 26, area: { x: -12, z: 3, r: 5.5 }, minDist: 1.1, s: [0.8, 1.2], seed: 2 },
    { models: ['grass_tuft'], count: 26, area: { x: 11.5, z: 4.5, r: 5.5 }, minDist: 1.1, s: [0.8, 1.2], seed: 3 },
    { models: ['alpine_flowers'], count: 8, area: { x: 0, z: 9.5, r: 6.5 }, minDist: 2.2, seed: 4 },
    { models: ['alpine_flowers'], count: 6, area: { x: -11.5, z: 2.5, r: 5.5 }, minDist: 2.2, seed: 5 },
    { models: ['alpine_flowers'], count: 6, area: { x: 9, z: 5, r: 5.5 }, minDist: 2.2, seed: 6 },
    // snow and small rocks higher up
    { models: ['snow_tuft'], count: 22, area: { x: 0, z: -6, r: 8.5 }, minDist: 1.6, seed: 7 },
    { models: ['snow_tuft'], count: 8, area: { x: 0, z: -12, r: 4.5 }, minDist: 1.4, seed: 8 },
    { models: ['rock'], count: 10, area: { x: 0, z: -3, r: 11 }, minDist: 3.2, seed: 9 },
    { models: ['rock'], count: 6, area: 'beach', minDist: 4, seed: 10 },
  ],

  spots: [
    { id: 'balloon_deck', service: 'balloon', x: 5.4, z: 14.4, r: 1.8, label: 'Globo', top: 2.6 },
    { id: 'cu_telescope', service: 'telescope', x: DECK[0], z: DECK[1] + 1.2, r: 1.8, label: 'Gran Telescopio', prop: 'cu_telescope' },
    ...TREES.map((t): SpotDef => ({ id: t.id, service: 'tree', x: t.x, z: t.z, r: 1.5, label: 'Árbol frutal', prop: t.id, item: 'f_plum' })),
    { id: 'cu_bench_spring', service: 'bench', x: front(BENCH_SPRING)[0], z: front(BENCH_SPRING)[1], r: 1.2, label: 'Banca', prop: 'cu_bench_spring' },
    { id: 'cu_bench_look', service: 'bench', x: front(BENCH_LOOK)[0], z: front(BENCH_LOOK)[1], r: 1.2, label: 'Banca', prop: 'cu_bench_look' },
    { id: 'cu_bench_clouds', service: 'bench', x: front(BENCH_CLOUDS)[0], z: front(BENCH_CLOUDS)[1], r: 1.2, label: 'Banca', prop: 'cu_bench_clouds' },
    ...SEATS.map((s): SpotDef => ({ id: s.id, service: 'bench', x: s.sx, z: s.sz, r: 0.95, label: 'Tronco', prop: s.id })),
    // places to visit
    { id: 'cu_cabin', service: 'none', x: -4.7, z: 10.5, r: 1.9, label: 'Cabaña de Estela', top: 2.4 },
    { id: 'cu_hotspring', service: 'none', x: SPRING[0], z: SPRING[1], r: 3.4, label: 'Poza tibia' },
    { id: 'cu_lookout', service: 'none', x: LOOK[0], z: LOOK[1], r: 2.3, label: 'Mirador' },
    { id: 'cu_campfire', service: 'none', x: FIRE[0], z: FIRE[1], r: 2.3, label: 'Fogata' },
    { id: 'cu_snowman', service: 'none', x: 4.5, z: -4.6, r: 2.1, label: 'Muñeco de nieve', top: 2 },
    { id: 'cu_crystals', service: 'none', x: -6.7, z: -9.6, r: 2.4, label: 'Jardín de cristales', top: 1.9 },
  ],

  npcs: [{ npc: 'estela', x: 1.8, z: -10.6, face: 0, wander: 0.6 }],

  finds: [
    // flowers: on the meadows and beside the climb (snow flowers higher up)
    { id: 'cu_f1', x: -1.6, z: 12.6, tag: 'flor', items: ['f_bellflower_lilac', 'f_snowflower'] },
    { id: 'cu_f2', x: -7.8, z: 7.6, tag: 'flor', items: ['f_bellflower_lilac', 'f_snowflower'] },
    { id: 'cu_f3', x: 6.4, z: 8.2, tag: 'flor', items: ['f_bellflower_lilac', 'f_snowflower'] },
    { id: 'cu_f4', x: -10.0, z: 0.6, tag: 'flor', items: ['f_bellflower_lilac', 'f_snowflower'] },
    { id: 'cu_f5', x: 2.6, z: 2.0, tag: 'flor', items: ['f_snowflower', 'f_bellflower_lilac'] },
    { id: 'cu_f6', x: -8.8, z: -2.8, tag: 'flor', items: ['f_snowflower'] },
    { id: 'cu_f7', x: 0.8, z: -5.6, tag: 'flor', items: ['f_snowflower'] },
    { id: 'cu_f8', x: 15.6, z: 6.0, tag: 'flor', items: ['f_bellflower_lilac', 'f_snowflower'], chance: 0.7 },
    // bugs: fireflies by the warm spring and the cabin, snow butterflies higher up
    { id: 'cu_f9', x: -14.6, z: 2.0, tag: 'bicho', kind: 'air', items: ['f_firefly'] },
    { id: 'cu_f10', x: -10.0, z: 7.4, tag: 'bicho', kind: 'air', items: ['f_firefly', 'f_butterfly_snow'] },
    { id: 'cu_f11', x: -7.2, z: 11.4, tag: 'bicho', kind: 'air', items: ['f_firefly', 'f_firefly', 'f_butterfly_snow'] },
    { id: 'cu_f12', x: 3.8, z: -2.6, tag: 'bicho', kind: 'air', items: ['f_butterfly_snow'] },
    { id: 'cu_f13', x: -8.6, z: -6.4, tag: 'bicho', kind: 'air', items: ['f_butterfly_snow'] },
    { id: 'cu_f14', x: 6.6, z: -8.0, tag: 'bicho', kind: 'air', items: ['f_butterfly_snow'], chance: 0.7 },
    { id: 'cu_f15', x: 14.8, z: 0.6, tag: 'bicho', kind: 'air', items: ['f_butterfly_snow', 'f_firefly'] },
    // fruit on the ground (and the three plum trees)
    { id: 'cu_f16', x: 6.0, z: 3.4, tag: 'fruta', items: ['f_plum', 'f_blueberry'] },
    { id: 'cu_f17', x: -6.8, z: 11.6, tag: 'fruta', items: ['f_blueberry'], chance: 0.8 },
    { id: 'cu_f18', x: 10.4, z: 7.2, tag: 'fruta', items: ['f_blueberry', 'f_plum'], chance: 0.7 },
    // treasures: ice crystals in and near the crystal garden, quartz and moonstone on the rock band,
    // a star fragment (rarely) at the summit and at the lookout
    { id: 'cu_f19', x: -8.8, z: -9.8, tag: 'tesoro', items: ['f_ice_crystal'] },
    { id: 'cu_f20', x: -6.4, z: -11.6, tag: 'tesoro', items: ['f_ice_crystal', 'f_quartz_lilac'] },
    { id: 'cu_f21', x: -4.2, z: -9.0, tag: 'tesoro', items: ['f_ice_crystal', 'f_moonstone'], chance: 0.8 },
    { id: 'cu_f22', x: 9.4, z: -4.4, tag: 'tesoro', items: ['f_quartz_lilac', 'f_moonstone'] },
    { id: 'cu_f23', x: -11.0, z: -5.0, tag: 'tesoro', items: ['f_quartz_lilac', 'f_ice_crystal'] },
    { id: 'cu_f24', x: -2.8, z: -12.4, tag: 'tesoro', items: ['f_star_fragment', 'f_moonstone', 'f_moonstone'], chance: 0.6 },
    { id: 'cu_f25', x: 13.8, z: 4.0, tag: 'tesoro', items: ['f_star_fragment', 'f_quartz_lilac', 'f_ice_crystal'], chance: 0.4 },
    { id: 'cu_f26', x: 3.4, z: -13.6, tag: 'tesoro', items: ['f_ice_crystal', 'f_quartz_lilac'] },
    { id: 'cu_f27', x: -17.4, z: 10.8, tag: 'tesoro', items: ['f_quartz_lilac', 'f_moonstone'], chance: 0.6 },
    // a few more out of the way
    { id: 'cu_f28', x: 8.6, z: -1.8, tag: 'flor', items: ['f_snowflower', 'f_bellflower_lilac'] },
    { id: 'cu_f29', x: -4.2, z: 6.0, tag: 'bicho', kind: 'air', items: ['f_firefly', 'f_butterfly_snow'], chance: 0.7 },
    { id: 'cu_f30', x: 18.6, z: 9.8, tag: 'flor', items: ['f_bellflower_lilac'], chance: 0.6 },
    // on the wide shore, now and then
    { id: 'cu_f31', x: -14.0, z: 9.4, tag: 'tesoro', items: ['f_quartz_lilac', 'f_moonstone'], chance: 0.45 },
    { id: 'cu_f32', x: 13.2, z: 9.8, tag: 'tesoro', items: ['f_moonstone', 'f_quartz_lilac'], chance: 0.45 },
  ],

  spawn: { x: 3.6, z: 12.4, face: Math.PI },
  ambient: { music: { day: 'cumbre', evening: 'cumbre', night: 'cumbre' }, butterflies: 2, birds: 3, fireflies: false, snow: true },
};
