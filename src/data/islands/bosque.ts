/**
 * Bosque Susurro — a storybook forest that whispers. x east, z south (toward the camera).
 *
 * Plan (the kid lands at the south, then walks north along the moss path):
 *   S   the balloon deck on a wooden pad, stone lanterns lead the way
 *   SW  a flower meadow of bluebells, a green-apple tree and a cherry tree
 *   SE  the little fruit grove on a soft hill (cherries and green apples), birdhouses
 *   C   a round pond with lily pads and reeds, a bench to watch the dragonflies
 *   W   Casa Hongo (the mushroom house) in a mushroom clearing; further on, the hill of stones
 *   NE  the fairy-ring clearing: glowing mushrooms, fireflies, giant coloured caps
 *   N   THE LANDMARK: the giant tree with its glowing door, Pino at its roots and the story circle
 *       (a half ring of stump seats facing him)
 * Dense trees stand north, east and west of every clearing; the south side of each walkway stays low
 * (ferns, flowers, stumps) so the camera never hides the player.
 */
import type { IslandDef, PropPlacement, SpotDef } from '../islandDef';

const L = (es: string, en: string): { es: string; en: string } => ({ es, en });

/** Rotation that turns a prop's front toward a point. */
const facing = (x: number, z: number, to: [number, number]): number => Math.atan2(to[0] - x, to[1] - z);

const tree = (model: string, x: number, z: number, s = 1, rot = 0): PropPlacement => ({ model, x, z, s, rot });
const pine = (x: number, z: number, s = 1): PropPlacement => tree('tree_pine', x, z, s, x * 3.7);
const round = (x: number, z: number, s = 1): PropPlacement => tree('tree_round', x, z, s, z * 2.3);
const puff = (x: number, z: number, s = 1): PropPlacement => ({ model: 'tree_puff', x, z, s, rot: x, params: { lo: '#9C86E0', hi: '#D7C8FA' } });

/** Big mushroom caps (the cap colour is `c0`). */
const CAP = { coral: '#F58F86', lilac: '#C9B4F4', peach: '#FFC9A3', sky: '#8FD3EE', lemon: '#FFE27A', rose: '#FF9CC0' };
const cap = (x: number, z: number, c: string, s = 1): PropPlacement => ({ model: 'mushroom_big', x, z, s, rot: x * 1.3 + z, params: { c0: c }, label: L('hongo gigante', 'mushroom') });
const glow = (x: number, z: number, c0?: string, s = 1.7): PropPlacement =>
  ({ model: 'mushroom_small_glow', x, z, s, rot: x * 2.1, ...(c0 ? { params: { c0 } } : {}) });

/** The moss path from the balloon, north to the story circle. */
const MAIN: [number, number][] = [
  [-3.2, 16.6], [-1.2, 16.0], [1.0, 14.0], [2.8, 11.2], [2.6, 7.4], [1.0, 3.6], [-0.6, -0.4], [-0.3, -4.6], [0.6, -8.6], [1.2, -12.2], [1.4, -14.0],
];

/** Point at distance `d` along a polyline, pushed `off` to its right-hand side (east when walking north). */
function along(pts: [number, number][], d: number, off: number): [number, number] {
  let left = d;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    if (left <= len || i + 2 === pts.length) {
      const t = Math.min(1, left / len), dx = (bx - ax) / len, dz = (bz - az) / len;
      return [ax + (bx - ax) * t - dz * off, az + (bz - az) * t + dx * off];
    }
    left -= len;
  }
  return pts[0];
}

/** Stone lanterns along a path, alternating sides. */
const lanterns = (pts: [number, number][], ds: number[], off = 1.75): PropPlacement[] =>
  ds.map((d, i): PropPlacement => {
    const [x, z] = along(pts, d, i % 2 ? off : -off);
    return { model: 'stone_lantern', x, z, s: 1.3, rot: i * 1.9, label: L('farol de piedra', 'lantern') };
  });

/** The story circle: a half ring of stump seats around Pino, open to the south where the path arrives. */
const RING: [number, number] = [1.4, -15.9];
const SEAT_ANGLES = [-100, -70, -40, 40, 70, 100]; // degrees from south (+z), counter-clockwise on screen
const SEATS = SEAT_ANGLES.map((deg, i) => {
  const a = (deg * Math.PI) / 180, r = 3.7;
  const x = RING[0] + Math.sin(a) * r, z = RING[1] + Math.cos(a) * r;
  return { id: `seat_${i + 1}`, x, z, rot: facing(x, z, RING), c0: ['#C9B4F4', '#FFC9A3', '#8FD3EE'][i % 3] };
});

/** Fruit trees: each can be shaken once a day (ids are saved: never rename). `fruit` is the look on the tree ('pear' = round light-green fruit: the green apples). */
const FRUIT_TREES: { id: string; x: number; z: number; fruit: string; item: string; es: string; en: string }[] = [
  { id: 'b_tree_1', x: 12.6, z: 3.6, fruit: 'cherry', item: 'f_cherry', es: 'cerezo', en: 'cherry tree' },
  { id: 'b_tree_2', x: 17.4, z: 4.8, fruit: 'pear', item: 'f_apple_green', es: 'manzano', en: 'apple tree' },
  { id: 'b_tree_3', x: 15.4, z: 2.0, fruit: 'cherry', item: 'f_cherry', es: 'cerezo', en: 'cherry tree' },
  { id: 'b_tree_4', x: -13.4, z: 4.6, fruit: 'pear', item: 'f_apple_green', es: 'manzano', en: 'apple tree' },
  { id: 'b_tree_5', x: -9.4, z: 3.6, fruit: 'cherry', item: 'f_cherry', es: 'cerezo', en: 'cherry tree' },
  { id: 'b_tree_6', x: -9.0, z: 12.4, fruit: 'pear', item: 'f_apple_green', es: 'manzano', en: 'apple tree' },
];

/** Forest trees: [kind (p pine, r round, u purple puff), x, z, scale]. Dense on the rim, open around paths and clearings. */
const FOREST: ['p' | 'r' | 'u', number, number, number][] = [
  ['u', -1.6, -23.5, 1.03], ['p', -4.2, -23.4, 1.04], ['p', 2.7, -23.2, 1.08], ['r', 5.1, -23.1, 1.12],
  ['p', -3.4, -21.5, 0.93], ['p', 3.9, -21.3, 1.09], ['p', -14.4, -20.8, 1.08],
  ['p', -10.5, -20.5, 0.96], ['p', 6.0, -20.4, 1.06], ['p', -5.0, -20.1, 1.13], ['p', 15.1, -20.0, 0.95],
  ['p', 8.6, -19.9, 1.02], ['p', -8.3, -19.7, 0.98], ['r', -17.1, -19.3, 0.99], ['p', 3.6, -19.3, 0.96],
  ['p', 10.8, -19.1, 1.09], ['p', -11.9, -19.0, 1.02], ['p', -14.4, -18.8, 1.01], ['p', 16.9, -18.3, 1.07],
  ['p', -10.2, -17.5, 1.1], ['p', -7.8, -17.0, 1.04], ['p', -19.2, -16.2, 1.13], ['p', -9.2, -14.8, 1.08],
  ['p', 19.2, -13.2, 0.93], ['p', -18.6, -12.6, 1.01], ['p', 20.0, -10.5, 1.06], ['p', 12.9, -8.7, 1.08],
  ['p', -2.2, -8.4, 1.01], ['p', -19.1, -8.2, 1.12], ['p', 15.2, -7.8, 0.95], ['u', 20.6, -7.4, 1.1],
  ['r', -4.6, -6.7, 1.08], ['p', -20.3, -6.7, 1.04], ['p', 16.9, -5.6, 0.94], ['p', 19.6, -5.5, 1.05],
  ['p', -17.8, -5.1, 1.08], ['p', 14.8, -4.1, 0.92], ['p', 20.0, -3.2, 1.1], ['p', -18.9, -3.2, 1.07],
  ['p', 18.0, -2.3, 0.93], ['p', 18.4, -0.0, 1], ['p', -18.1, 0.0, 1.11], ['p', -12.4, 1.1, 1],
  ['p', -4.8, 1.4, 1.09], ['p', -7.5, 2.0, 0.96], ['p', 18.0, 2.3, 1.06], ['p', 20.1, 3.1, 0.97],
  ['p', -17.5, 3.5, 1.04], ['p', -6.5, 4.2, 1.02], ['p', -15.6, 4.9, 0.95], ['p', -18.9, 5.1, 0.96],
  ['p', 20.0, 6.1, 0.98], ['p', 20.2, 8.0, 1.02], ['p', -20.3, 8.6, 1.07], ['p', -1.0, 9.7, 0.96],
  ['p', -2.7, 10.9, 0.97], ['p', -17.5, 11.1, 1.12], ['p', -13.2, 13.5, 1.03], ['p', 9.4, 15.5, 1.09],
  ['p', -11.5, 16.4, 1.08], ['p', 2.1, 17.6, 1.06], ['p', -10.2, 17.8, 1], ['p', -0.1, 19.7, 0.97],
  // the north woods (on the land added behind the clearings): the tall back row
  ['p', -13.6, -22.2, 1.1], ['p', -10.4, -22.8, 1.15], ['p', -7.4, -22.6, 1.05], ['p', -16.0, -20.4, 1.0],
  ['p', 7.4, -22.4, 1.1], ['p', 10.4, -22.8, 1.05], ['p', 13.2, -22.0, 1.12],
];

/**
 * Trees north of the clearings stand taller, so the woods (not the sea) fill the top of the screen.
 * The ones right around the giant tree keep their size: nothing may rival the landmark.
 */
const rimScale = (x: number, z: number): number =>
  (Math.hypot(x, z + 19) < 7 ? 1 : z <= -17 ? 1.4 : Math.abs(x) >= 17.5 ? 1.15 : 1);

export const BOSQUE: IslandDef = {
  id: 'bosque',
  half: 30,
  seed: 23,
  land: [
    { x: 0, z: -2, r: 14 },
    { x: 0, z: -14, r: 11.5 },
    { x: -13, z: -5, r: 9.5 },
    { x: 13, z: -7, r: 10 },
    { x: 12, z: -15, r: 8 },
    { x: -13, z: -15, r: 8 },
    { x: -4, z: 13, r: 9.5 },
    { x: 7, z: 9, r: 8 },
    { x: -15, z: 8, r: 6.5 },
    { x: 16, z: 5, r: 6.5 },
    { x: -7, z: 5, r: 8 },
    // the north woods: a deep band of tall trees behind the clearings, so the forest (not the sea) fills the view
    { x: -10, z: -20, r: 6.5 },
    { x: 10, z: -20, r: 6.5 },
  ],
  hills: [
    { x: -15, z: -13, r: 5.5, h: 0.9, soft: 1 },
    { x: 15, z: 6, r: 4.5, h: 0.6, soft: 1 },
  ],
  ponds: [{ x: 10, z: -2, r: 3.4 }],
  beach: 1.0,
  colors: {
    grass: '#86D08A', grass2: '#6EC48C', sand: '#F2E3B4', path: '#C2D894', cliff: '#5FB07F',
    shallow: '#86E6DD', deep: '#3FA9DA', plaza: '#E8F0CC',
  },
  paths: [
    { kind: 'sand', w: 2.2, pts: MAIN },
    { kind: 'sand', w: 2.0, pts: [[-0.5, -2.0], [-3.5, -2.6], [-7.2, -3.6], [-10.0, -3.3], [-12.2, -3.8], [-12.8, -4.9]] },        // west → Casa Hongo
    { kind: 'sand', w: 1.9, pts: [[-6.8, -4.0], [-7.6, -8.4], [-9.6, -11.8], [-12.0, -13.6], [-14.4, -14.4]] },     // → hill of stones
    { kind: 'sand', w: 2.0, pts: [[0.8, 4.2], [-2.6, 5.6], [-6.4, 7.0], [-10.4, 8.4], [-13.8, 8.2]] },             // → flower meadow
    { kind: 'sand', w: 2.0, pts: [[2.7, 8.4], [5.4, 6.2], [7.6, 4.2], [9.4, 3.8]] },                               // → pond
    { kind: 'sand', w: 1.9, pts: [[7.6, 4.2], [5.0, 1.0], [4.8, -3.6], [6.0, -7.6], [8.0, -10.3]] },               // around the pond
    { kind: 'sand', w: 2.0, pts: [[0.8, -9.6], [4.2, -10.4], [8.0, -10.3], [11.0, -12.0], [13.2, -13.6]] },        // → fairy ring
    { kind: 'sand', w: 2.0, pts: [[3.0, 10.4], [6.4, 10.8], [10.0, 11.2], [13.0, 9.6], [15.4, 7.6]] },            // → fruit grove
  ],
  pads: [
    { x: -5.0, z: 15.6, r: 2.6, kind: 'wood' },
    { x: RING[0], z: RING[1] + 0.2, r: 3.0, kind: 'plaza' },
  ],
  props: [
    // ── landmarks ──
    { model: 'tree_giant', x: 0, z: -19.0, label: L('árbol gigante', 'giant tree') },
    { model: 'mushroom_house', x: -13.0, z: -7.6, rot: 0.15, label: L('casa de hongo', 'mushroom house') },
    { model: 'balloon', x: -5.3, z: 14.8, label: L('globo', 'balloon') },

    // ── story circle ──
    ...SEATS.map((s): PropPlacement => ({ id: s.id, model: 'stump_seat', x: s.x, z: s.z, rot: s.rot, params: { c0: s.c0 }, label: L('asiento', 'seat') })),
    glow(-2.9, -12.2, '#FFC9F0'), glow(5.6, -12.6, '#9FE8E0'), glow(-3.0, -19.2), glow(5.8, -18.8, '#FFE9A0'),

    // ── lanterns along the main path, and at each clearing ──
    ...lanterns(MAIN, [3.5, 7, 13.5, 18, 26.5], 2.0),
    { model: 'stone_lantern', s: 1.3, x: -10.2, z: -5.3, label: L('farol de piedra', 'lantern') },
    { model: 'stone_lantern', s: 1.3, x: 11.0, z: -14.4, label: L('farol de piedra', 'lantern') },
    { model: 'stone_lantern', s: 1.3, x: -1.0, z: 18.2, label: L('farol de piedra', 'lantern') },
    { model: 'birdhouse_post', x: -2.0, z: 14.0, rot: 0.4, label: L('casita de pájaros', 'birdhouse') },
    { model: 'birdhouse_post', x: -3.4, z: -18.2, rot: 0.2, params: { c0: '#FF9CC0' }, label: L('casita de pájaros', 'birdhouse') },
    { model: 'birdhouse_post', x: 10.0, z: -15.2, rot: -0.3, params: { c0: '#FFE27A' }, label: L('casita de pájaros', 'birdhouse') },
    { model: 'birdhouse_post', x: -3.6, z: -9.2, rot: -0.4, params: { c0: '#C9B4F4' }, label: L('casita de pájaros', 'birdhouse') },

    // ── mushroom clusters (different caps) ──
    cap(-10.4, -6.0, CAP.lemon, 0.85), cap(-15.8, -6.6, CAP.lilac, 0.7),
    cap(3.0, -5.6, CAP.peach, 1.1), cap(-2.8, -5.2, CAP.rose, 0.7),
    cap(-4.2, -13.6, CAP.sky, 0.9), cap(-5.6, -11.8, CAP.rose, 0.65),
    cap(11.8, -16.8, CAP.lilac, 1.2), cap(16.4, -16.2, CAP.sky, 1.0), cap(13.4, -19.0, CAP.coral, 0.8),
    cap(14.8, -2.0, CAP.peach, 1.0), cap(16.0, -0.2, CAP.lilac, 0.6),
    { model: 'mushrooms', x: -14.6, z: -9.2, label: L('hongos', 'mushrooms') },
    { model: 'mushrooms', x: -11.0, z: -10.8, params: { c: '#C9B4F4' } },
    { model: 'mushrooms', x: 6.4, z: -13.6 },

    // ── the fairy ring and the glowing mushrooms ──
    { model: 'fairy_ring', x: 14.6, z: -15.2, s: 1.6, label: L('anillo de hadas', 'fairy ring') },
    glow(13.0, -16.4), glow(16.2, -14.2, '#FFC9F0'), glow(12.2, -14.6, '#FFE9A0'), glow(15.6, -17.6, '#C9B4F4'), glow(10.6, -17.6, '#9FE8E0'),
    glow(17.2, -12.4, '#FFC9F0'), glow(13.4, -12.0, '#FFE9A0', 0.9),

    // ── pond ──
    { model: 'lily_pads', x: 9.6, z: -1.2, y: 0.85, solid: 0, label: L('nenúfares', 'lily pads') },
    { model: 'lily_pads', x: 11.2, z: -3.0, y: 0.85, rot: 2, solid: 0 },
    { model: 'lily_pads', x: 8.6, z: -3.0, y: 0.85, rot: 4, solid: 0 },
    { id: 'bench_pond', model: 'bench', x: 2.9, z: -1.4, rot: Math.PI / 2, params: { c0: '#A8DDF5' }, label: L('banca', 'bench') },
    { model: 'fishing_sign', x: 5.3, z: -3.5, params: { c0: '#F2A65A', c1: '#9AD4F5' }, label: L('pesca', 'fishing') },

    // ── bluebells and violet tulips in the shade ──
    { model: 'flower_patch', x: -10.6, z: 5.4, s: 1.2, params: { c: '#C9B4F4', n: 7 } },
    { model: 'flower_patch', x: -14.6, z: 7.4, s: 1.2, params: { c: '#A8DDF5', n: 7 } },
    { model: 'flower_patch', x: -15.4, z: 11.6, s: 1.2, params: { c: '#A8DDF5', n: 7 } },
    { model: 'tulips', x: -6.4, z: -9.6, s: 1.2, params: { c: '#9B84DC' } },
    { model: 'tulips', x: 5.2, z: -13.2, s: 1.2, params: { c: '#9B84DC' } },

    // ── the hill of stones ──
    { model: 'stone_lantern', s: 1.3, x: -15.8, z: -13.0, rot: 0.4, label: L('farol de piedra', 'lantern') },
    { model: 'stone_lantern', s: 1.3, x: -16.6, z: -13.6, rot: 1.2, label: L('farol de piedra', 'lantern') },

    // ── logs, stumps and rocks (moss on top) ──
    { model: 'log', x: -3.8, z: -0.4, rot: 0.5, label: L('tronco', 'log') },
    { model: 'log', x: 7.4, z: -15.2, rot: -0.4, label: L('tronco', 'log') },
    { model: 'log', x: -6.2, z: 10.6, rot: 1.2, label: L('tronco', 'log') },
    { model: 'log_bridge', x: -3.6, z: -16.8, rot: 0.2, label: L('tronco caído', 'log') },
    { model: 'stump', x: 9.4, z: 8.4 }, { model: 'stump', x: -7.8, z: -1.0 }, { model: 'stump', x: 5.6, z: -12.8 },
    { model: 'rock_big', x: -16.4, z: -11.2, rot: 0.6, label: L('piedra', 'rock') },
    { model: 'rock_big', x: -17.0, z: -15.6, rot: 2, s: 0.8 },
    { model: 'rock_big', x: -13.2, z: -16.4, rot: 4, s: 0.9 },
    { model: 'rock_big', x: 8.8, z: -16.6, rot: 1.4, s: 0.9 },
    { model: 'rock_big', x: 18.4, z: -8.0, rot: 0.2 },
    { model: 'rock_big', x: -17.4, z: 6.8, rot: 3, s: 0.9 },
    { model: 'rock_big', x: -9.4, z: 15.0, rot: 5, s: 0.8 },

    // ── fruit trees (shake once a day) ──
    ...FRUIT_TREES.map((t): PropPlacement => ({ id: t.id, model: 'tree_fruit', x: t.x, z: t.z, params: { fruit: t.fruit }, label: L(t.es, t.en) })),

    // ── the forest (see FOREST) ──
    ...FOREST.map(([k, x, z, sc]): PropPlacement => {
      const s = sc * rimScale(x, z);
      return k === 'p' ? pine(x, z, s) : k === 'r' ? round(x, z, s) : puff(x, z, s);
    }),
  ],

  scatter: [
    { models: ['fern'], count: 24, area: 'grass', minDist: 1.3, s: [0.9, 1.5], seed: 1 },
    { models: ['grass_tuft'], count: 70, area: 'grass', minDist: 1.3, s: [0.8, 1.2], seed: 2 },
    { models: ['flower_patch', 'tulips', 'flower_patch'], count: 5, area: 'grass', minDist: 2.8, seed: 3 },
    { models: ['mushrooms'], count: 4, area: 'grass', minDist: 4, seed: 4 },
    { models: ['mushroom_small_glow'], count: 4, area: 'grass', minDist: 5.5, s: [1.4, 1.9], seed: 5 },
    { models: ['bush'], count: 3, area: 'grass', minDist: 5, solid: true, seed: 6 },
    { models: ['reeds'], count: 9, area: { x: 10, z: -2, r: 4.4 }, minDist: 1.2, seed: 7 },
    { models: ['flower_patch', 'tulips'], count: 4, area: { x: -13, z: 8.6, r: 5.2 }, minDist: 1.5, seed: 8 },
    { models: ['mushroom_small_glow'], count: 3, area: { x: 14.6, z: -15, r: 4.6 }, minDist: 1.3, s: [1.5, 2.1], seed: 9 },
    { models: ['rock'], count: 8, area: 'beach', minDist: 3.5, seed: 10 },
  ],

  spots: [
    { id: 'balloon_deck', service: 'balloon', x: -4.7, z: 16.9, r: 1.8, label: 'Globo', top: 2.6 },
    ...FRUIT_TREES.map((t): SpotDef => ({ id: t.id, service: 'tree', x: t.x, z: t.z, r: 1.5, label: 'Árbol frutal', prop: t.id, item: t.item })),
    // seats: sit and listen to Pino
    ...[0, 2, 4].map((i): SpotDef => {
      const s = SEATS[i];
      return { id: s.id, service: 'bench', x: s.x + Math.sin(s.rot) * 0.8, z: s.z + Math.cos(s.rot) * 0.8, r: 1.1, label: 'Asiento de tronco', prop: s.id };
    }),
    { id: 'bench_pond', service: 'bench', x: 3.75, z: -1.4, r: 1.2, label: 'Banca', prop: 'bench_pond' },
    // places to visit
    { id: 'giant_tree', service: 'none', x: 0, z: -16.6, r: 2.4, label: 'Árbol gigante', top: 3 },
    { id: 'story_circle', service: 'none', x: RING[0], z: RING[1] + 1.2, r: 2.4, label: 'Círculo de cuentos' },
    { id: 'mushroom_house', service: 'none', x: -12.9, z: -4.9, r: 1.9, label: 'Casa de hongo', top: 2.6 },
    { id: 'fairy_ring', service: 'none', x: 14.6, z: -15.2, r: 2.2, label: 'Anillo de hadas' },
    { id: 'pond', service: 'none', x: 9.6, z: 3.4, r: 2.2, label: 'Estanque' },
    // Pesca: the west bank of the pond, casting to the open water between the lily pads
    { id: 'bo_fish_pond', service: 'fishing', x: 6.2, z: -1.9, r: 1.3, label: 'Lugar de pesca', cast: { x: 9.4, z: -2.1 }, top: 1.5 },
    { id: 'hill_stones', service: 'none', x: -14.4, z: -14.0, r: 2.4, label: 'Colina de piedras' },
    { id: 'meadow', service: 'none', x: -12.6, z: 8.0, r: 3.0, label: 'Prado de campanitas' },
  ],

  npcs: [
    { npc: 'pino', x: 1.6, z: -16.5, face: 0.1 },
  ],

  finds: [
    // bugs: butterflies and dragonflies fly, fireflies glow near the mushrooms, beetles and snails crawl
    { id: 'b_b1', x: 3.8, z: 12.6, tag: 'bicho', kind: 'air', items: ['f_butterfly', 'f_butterfly_blue'] },
    { id: 'b_b2', x: -10.2, z: 10.4, tag: 'bicho', kind: 'air', items: ['f_butterfly', 'f_butterfly_blue', 'f_butterfly_monarch'] },
    { id: 'b_b3', x: -3.2, z: 3.4, tag: 'bicho', items: ['f_ladybug', 'f_snail'] },
    { id: 'b_b4', x: 10.0, z: -6.8, tag: 'bicho', kind: 'air', items: ['f_dragonfly', 'f_dragonfly_rose', 'f_butterfly_blue'] },
    { id: 'b_b5', x: -10.8, z: -9.8, tag: 'bicho', items: ['f_beetle', 'f_snail_violet'] },
    { id: 'b_b6', x: -16.0, z: -8.4, tag: 'bicho', items: ['f_beetle', 'f_beetle_jewel', 'f_ladybug'] },
    { id: 'b_b7', x: 16.4, z: -13.4, tag: 'bicho', kind: 'air', items: ['f_firefly', 'f_firefly', 'f_butterfly_rainbow'] },
    { id: 'b_b8', x: 11.0, z: -15.4, tag: 'bicho', kind: 'air', items: ['f_firefly', 'f_butterfly_blue'] },
    { id: 'b_b9', x: 16.0, z: -2.8, tag: 'bicho', items: ['f_ladybug_gold', 'f_snail'], chance: 0.6 },
    { id: 'b_b10', x: -5.6, z: -14.6, tag: 'bicho', kind: 'air', items: ['f_butterfly_rainbow', 'f_butterfly_monarch', 'f_firefly'], chance: 0.6 },
    // flowers: bluebells in the shade, roses and daisies in the sun
    { id: 'b_fl1', x: -12.0, z: 6.6, tag: 'flor', items: ['f_bluebell', 'f_bluebell_sky'] },
    { id: 'b_fl2', x: -8.6, z: 5.6, tag: 'flor', items: ['f_bluebell', 'f_daisy'] },
    { id: 'b_fl3', x: -15.6, z: 10.2, tag: 'flor', items: ['f_bluebell_sky', 'f_tulip_violet'] },
    { id: 'b_fl4', x: -1.0, z: 12.2, tag: 'flor', items: ['f_daisy', 'f_rose'] },
    { id: 'b_fl5', x: 6.2, z: 12.6, tag: 'flor', items: ['f_rose', 'f_rose_peach'] },
    { id: 'b_fl6', x: -6.2, z: -10.4, tag: 'flor', items: ['f_bluebell', 'f_bluebell_sky'] },
    { id: 'b_fl7', x: 10.6, z: -8.4, tag: 'flor', items: ['f_tulip_violet', 'f_daisy'] },
    { id: 'b_fl8', x: -9.6, z: -1.2, tag: 'flor', items: ['f_daisy', 'f_bluebell'] },
    { id: 'b_fl9', x: 17.2, z: 8.8, tag: 'flor', items: ['f_dahlia_lilac', 'f_rose_peach'], chance: 0.7 },
    { id: 'b_fl10', x: -16.8, z: -4.0, tag: 'flor', items: ['f_dahlia_lilac', 'f_bluebell_sky'], chance: 0.6 },
    // fruit on the ground
    { id: 'b_fr1', x: 14.4, z: 10.4, tag: 'fruta', items: ['f_pumpkin'], chance: 0.6 },
    { id: 'b_fr2', x: -11.6, z: 10.9, tag: 'fruta', items: ['f_cherry', 'f_apple_green'], chance: 0.8 },
    // treasures in out-of-the-way corners
    { id: 'b_t1', x: -13.2, z: -13.2, tag: 'tesoro', items: ['f_crystal', 'f_crystal_violet', 'f_gem_blue'] },
    { id: 'b_t2', x: -15.4, z: -0.6, tag: 'tesoro', items: ['f_pinecone', 'f_acorn'] },
    { id: 'b_t3', x: 6.4, z: -16.6, tag: 'tesoro', items: ['f_acorn', 'f_pinecone', 'f_feather_rose'] },
    { id: 'b_t4', x: 12.8, z: -17.6, tag: 'tesoro', items: ['f_mushroom_glow', 'f_mushroom_blue', 'f_gem_pink'] },
    { id: 'b_t5', x: -11.6, z: -11.0, tag: 'tesoro', items: ['f_mushroom', 'f_mushroom_blue'] },
    { id: 'b_t6', x: 18.4, z: 6.8, tag: 'tesoro', items: ['f_key', 'f_gem_star'], chance: 0.5 },
    { id: 'b_t7', x: -5.0, z: -18.4, tag: 'tesoro', items: ['f_pinecone', 'f_acorn', 'f_feather_rose'] },
    { id: 'b_t8', x: -7.4, z: 18.4, tag: 'tesoro', items: ['f_gem_pink', 'f_acorn'], chance: 0.7 },
    { id: 'b_t9', x: -16.0, z: -14.2, tag: 'tesoro', items: ['f_key', 'f_crystal_violet'], chance: 0.6 },
  ],

  spawn: { x: -2.3, z: 16.4, face: Math.PI },
  ambient: { music: { day: 'bosque', evening: 'bosque', night: 'bosque' }, butterflies: 6, birds: 4, fireflies: true },
};
