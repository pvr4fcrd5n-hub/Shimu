/**
 * Isla Shimu — the home island. x east, z south (toward the camera).
 *
 * Plan (walk it clockwise from the plaza):
 *   N   the lighthouse on its hill, at the end of the north path
 *   NE  Castor's workshop, Doctora Luna's observatory and the pond
 *   E   the Nest (Miss Robin's school)
 *   SE  Boutique, Tiendita, and the balloon deck at the far east
 *   S   the big beach, a boardwalk and the pier
 *   SW  the casita neighbourhood: casas 1 and 2 by the garden and the mailbox, casas 3 and 4 in the
 *       meadow south of them, fronts to the beach (see LOTS)
 *   W   Nana Coco's teapot café with its terrace
 *   NW  Tula's library and the orchard hill; behind them, in the woods, Mora's clearing with her cauldron
 * Buildings stand north of their path so their doors face the camera; nothing tall stands just
 * south of a walkway (it would hide the player).
 */
import type { IslandDef, PropPlacement } from '../islandDef';
import { HIDE_PLACES } from '../hide';

const L = (es: string, en: string): { es: string; en: string } => ({ es, en });

/** Height of the flat land (props that hang in the air are placed from here). */
const GROUND = 0.99;

/** Lamp posts around the plaza, clockwise from the east. Festive lines hang between them. */
const LAMPS: [number, number][] = [[5.64, -4.05], [2.54, -7.44], [-2.54, -7.44], [-5.64, -4.05], [-3.0, 3.2], [3.0, 3.2]];
const PLAZA: [number, number] = [0, -2];
/** La Rueda de la Fortuna: the middle of its wooden stage, over the water of the west shore (nothing stands north of it). */
const WHEEL_AT = { x: -28.6, z: -10.0 };
/** The Cine Luciérnaga: the middle of its screen, facing south. */
const CINE = { x: 11.4, z: 15.0 };
/** Las doce uvas: its table, on the open sand in front of the two southern casitas (no treasure, step or duck needs that ground). */
const UVAS_AT = { x: -9.6, z: 17.9 };
/** La Rosca de Reyes: its long table, on the open meadow across the path from the shops (flat, no treasure under it, and nothing before its camera, which looks east over it to the sea). */
const REYES_AT = { x: 10, z: 11 }, REYES_YAW = -1.6;
/** Abecé's hive: by the pond, between the games table and the school (away from every treasure of the maps, and in sight). */
const HIVE_AT = { x: 14.0, z: -8.5 };

/** A festive line (string lights and bunting are 6 long with ends at 2.5) hung between two posts. */
function span(model: string, a: [number, number], b: [number, number]): PropPlacement {
  const dx = b[0] - a[0], dz = b[1] - a[1], s = Math.hypot(dx, dz) / 6;
  return { model, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, y: GROUND + 2.45 - 2.5 * s, rot: Math.atan2(-dz, dx), s, solid: 0 };
}

/** Rotation that turns a prop's front toward a point. */
const facing = (x: number, z: number, to: [number, number]): number => Math.atan2(to[0] - x, to[1] - z);

const tree = (model: string, x: number, z: number, s = 1, params?: PropPlacement['params']): PropPlacement =>
  ({ model, x, z, s, ...(params ? { params } : {}) });

/** The orchard and a few lone fruit trees: each can be shaken once a day. */
const FRUIT_TREES: { id: string; x: number; z: number; fruit: string; item: string; es: string; en: string }[] = [
  { id: 'tree_1', x: -18.5, z: -13.5, fruit: 'apple', item: 'f_apple', es: 'manzano', en: 'apple tree' },
  { id: 'tree_2', x: -16.0, z: -15.6, fruit: 'orange', item: 'f_orange', es: 'naranjo', en: 'orange tree' },
  { id: 'tree_3', x: -14.9, z: -12.7, fruit: 'apple', item: 'f_apple', es: 'manzano', en: 'apple tree' },
  { id: 'tree_4', x: -18.7, z: -10.4, fruit: 'mango', item: 'f_mango', es: 'árbol de mango', en: 'mango tree' },
  { id: 'tree_5', x: -13.4, z: -16.9, fruit: 'orange', item: 'f_orange', es: 'naranjo', en: 'orange tree' },
  { id: 'tree_6', x: -18.8, z: 5.8, fruit: 'mango', item: 'f_mango', es: 'árbol de mango', en: 'mango tree' },
  { id: 'tree_7', x: 11.3, z: -5.7, fruit: 'apple', item: 'f_apple', es: 'manzano', en: 'apple tree' },
];

/** Garden plots: two rows of three between the west path and the casitas. */
const PLOTS: { id: string; x: number; z: number }[] = [
  { id: 'plot_1', x: -12.6, z: -0.2 }, { id: 'plot_2', x: -10.8, z: -0.2 }, { id: 'plot_3', x: -9.0, z: -0.2 },
  { id: 'plot_4', x: -12.6, z: 1.5 }, { id: 'plot_5', x: -10.8, z: 1.5 }, { id: 'plot_6', x: -9.0, z: 1.5 },
];

/**
 * The four casita lots (one per sibling, docs/GAME_DESIGN.md §8). Lot 0 is "Mi casita" for whoever
 * owns it; the app relabels the spots, hides the prop of an empty lot and everything whose id
 * starts with `<lot id>_` (the little garden of that lot). Fronts face south; the spot stands in
 * front of the door. Variant 1 mirrors the house (door on the right), so the two lots of the
 * southern row face their doors toward the lane between them.
 */
const LOTS: { id: string; x: number; z: number; params?: PropPlacement['params'] }[] = [
  { id: 'home', x: -11.6, z: 5.4 },
  { id: 'home_twin', x: -6.6, z: 5.1, params: { variant: 1, roof: '#8FD6DA', door: '#FF9CC0' } },
  { id: 'home_3', x: -15.2, z: 12.2, params: { variant: 1, roof: '#FFD76A', door: '#B7A5F2' } },
  { id: 'home_4', x: -5.4, z: 12.5, params: { variant: 0, roof: '#C9B4F4', door: '#FFB27A' } },
];
/** Where the front door is: the spot stands 2.2 south of the house, on the door's side (variant 1 mirrors). */
const doorSpot = (l: (typeof LOTS)[number]): { x: number; z: number } =>
  ({ x: Math.round((l.x + (l.params?.variant ? 0.62 : -0.62)) * 10) / 10, z: Math.round((l.z + 2.2) * 10) / 10 });

export const SHIMU: IslandDef = {
  id: 'shimu',
  half: 36,
  seed: 7,
  land: [
    { x: 0, z: -1, r: 18 },
    { x: -11, z: -10, r: 13 },
    { x: 11, z: -10, r: 13.5 },
    { x: 0, z: -19, r: 9.5 },
    { x: -14, z: 6, r: 11.5 },
    { x: 14, z: 6, r: 11.5 },
    { x: 0, z: 13, r: 11.5 },
    { x: -21, z: -2, r: 7.5 },
    { x: 22, z: 4, r: 6.5 },
    { x: 19.5, z: -4.5, r: 6.5 },
    { x: -9, z: 18, r: 6.5 },
    { x: 10, z: 18, r: 6.5 },
    { x: -8.8, z: -21.6, r: 6.8 },   // El Claro de Mora
  ],
  hills: [
    { x: 0, z: -20, r: 8, h: 1.35, soft: 0.75 },
    { x: -17, z: -12, r: 6, h: 0.5, soft: 1 },
  ],
  ponds: [{ x: 17, z: -10.5, r: 3 }],
  beach: 2.6,
  beachZones: [
    { x: 0, z: 19, r: 11 },
    { x: -9, z: 20, r: 8 },
    { x: 10, z: 20, r: 8 },
  ],
  colors: {
    grass: '#A5E28C',
    grass2: '#8AD88E',
    sand: '#F9E1AE',
    path: '#F3D6A2',
    cliff: '#7CCB86',
    shallow: '#86E6DD',
    deep: '#3FA9DA',
    plaza: '#FFEFD8',
  },
  paths: [
    // plaza spokes
    { kind: 'sand', w: 2.3, pts: [[0, -7], [0.4, -11], [-0.3, -15], [0, -18.5]] },                 // north → lighthouse
    { kind: 'sand', w: 2.1, pts: [[-4, -5.5], [-7.5, -8.5], [-10.2, -10.8]] },                      // NW → library
    { kind: 'sand', w: 2.1, pts: [[4, -5.5], [7, -8.6], [8.7, -10.9]] },                           // NE → workshop
    { kind: 'sand', w: 2.2, pts: [[5, -2], [9, -2.6], [13, -2], [16.5, -2.4], [18.8, -2.0]] },      // east → the Nest
    { kind: 'sand', w: 2.2, pts: [[-5, -2], [-9, -2.6], [-13, -2], [-17, -2.5], [-19.2, -2.3]] },   // west → café
    { kind: 'sand', w: 2.5, pts: [[0, 3], [0.3, 6.5], [0, 10], [0, 13.5]] },                       // south → beach
    { kind: 'sand', w: 2.1, pts: [[0, 8], [-4, 8.6], [-8, 8], [-12, 8.8]] },                       // → casitas
    { kind: 'sand', w: 2.1, pts: [[0, 8], [4, 8.6], [8, 8], [12, 8.6], [16, 7.5], [20, 6]] },       // → shops, balloon
    // the southern casita lots: a stepping-stone lane between them and a walk along their doors
    { kind: 'stone', w: 1.4, pts: [[-10.6, 9.2], [-10.4, 12.0], [-10.5, 15.0]] },
    { kind: 'stone', w: 1.3, pts: [[-14.6, 15.4], [-10.5, 15.2], [-6.0, 15.7]] },
    { kind: 'plank', w: 1.7, pts: [[0, 13.5], [0.2, 17], [0, 20], [0, 22.6]] },                    // boardwalk → pier
    { kind: 'stone', w: 1.4, pts: [[-19.4, -1.6], [-22.4, -1.3], [-24.4, -3.0], [-25.6, -5.4], [-26.2, -7.0]] }, // café → the Rueda
    // outer loop
    { kind: 'stone', w: 1.5, pts: [[-17.6, -2.4], [-17.6, 2], [-15, 6], [-12, 8.8]] },
    { kind: 'stone', w: 1.5, pts: [[16.8, -2.1], [17.5, 1], [16.5, 4.5], [16, 7.5]] },
    { kind: 'stone', w: 1.4, pts: [[8.7, -10.9], [11.4, -11.5], [13.4, -8], [16.2, -2.8]] },
    { kind: 'stone', w: 1.3, pts: [[11.4, -11.5], [13, -12.9]] },                                  // → observatory
    { kind: 'stone', w: 1.4, pts: [[-10.2, -10.8], [-13.6, -9.2], [-15.6, -6.4], [-17.4, -2.6]] },
    { kind: 'stone', w: 1.3, pts: [[-13.6, -9.2], [-15.6, -10.8], [-16.6, -12.6]] },               // → orchard hill
    { kind: 'stone', w: 1.4, pts: [[-0.3, -14.4], [-2.6, -16.3], [-5.2, -17.6], [-7.6, -18.9], [-8.1, -20.4]] }, // → Mora's clearing
  ],
  pads: [
    { x: 0, z: -2, r: 5.4, kind: 'plaza' },
    { x: 21.5, z: 5, r: 2.9, kind: 'wood' },
  ],
  decks: [
    { x: 0, z: 26.1, w: 2, d: 7, y: 0.55 },
    { x: WHEEL_AT.x, z: WHEEL_AT.z, w: 8.6, d: 6, y: 0.62 }, // the stage of the Rueda de la Fortuna
  ],

  props: [
    // ── landmarks ──
    { model: 'lighthouse', x: 0, z: -21.5, label: L('faro', 'lighthouse') },
    { model: 'fountain_star', x: 0, z: -2, label: L('fuente', 'fountain') },
    { id: 'quest_board', model: 'quest_board', x: 4.5, z: 0.6, rot: -0.6, label: L('tablón', 'board') },
    { model: 'library_books', x: -10.4, z: -13.4, label: L('biblioteca', 'library') },
    { model: 'workshop_castor', x: 8.6, z: -13.6, label: L('taller', 'workshop') },
    { model: 'observatory', x: 14.4, z: -16.4, rot: -0.3, label: L('observatorio', 'observatory') },
    { model: 'nest_school', x: 19.0, z: -5.0, label: L('escuela', 'school') },
    { model: 'cafe_teapot', x: -19.4, z: -5.4, label: L('café', 'café') },
    ...LOTS.map((l): PropPlacement => ({ id: l.id, model: 'casita', x: l.x, z: l.z, ...(l.params ? { params: l.params } : {}), label: L('casa', 'house') })),
    { model: 'boutique', x: 8.4, z: 5.0, label: L('tienda de ropa', 'clothes shop') },
    { model: 'market_stall', x: 13.4, z: 5.3, label: L('tienda', 'shop') },
    { model: 'balloon', x: 22.5, z: 4.3, label: L('globo', 'balloon') },
    { model: 'pier', x: 0, z: 22.6, y: 0.45, label: L('muelle', 'pier') },

    // ── plaza ──
    ...LAMPS.map(([x, z]): PropPlacement => ({ model: 'lamp_post', x, z, rot: facing(x, z, PLAZA), label: L('farol', 'lamp') })),
    { id: 'bench_plaza', model: 'bench', x: -3.81, z: -4.2, rot: facing(-3.81, -4.2, PLAZA), label: L('banca', 'bench') },
    { model: 'bench', x: 3.81, z: -4.2, rot: facing(3.81, -4.2, PLAZA), params: { c0: '#F58F86' }, label: L('banca', 'bench') },
    { model: 'planter', x: -2.0, z: 3.05 },
    { model: 'planter', x: 2.0, z: 3.05, params: { c0: '#FFE27A' } },
    { model: 'signpost', x: 1.75, z: 7.0, rot: -0.2, label: L('letrero', 'sign') },

    // ── casitas and garden ──
    { id: 'mailbox', model: 'mailbox', x: -9.1, z: 7.0, label: L('buzón', 'mailbox') },
    ...PLOTS.map((p): PropPlacement => ({ id: p.id, model: 'garden_plot', x: p.x, z: p.z, params: { stage: 0 }, solid: 0 })),
    { model: 'scarecrow_friend', x: -14.2, z: 0.7, rot: 0.5, label: L('espantapájaros', 'scarecrow') },
    { model: 'watering_can', x: -7.8, z: 1.4, rot: -0.7, label: L('regadera', 'watering can') },
    { model: 'bush', x: -9.1, z: 4.4 },

    // ── the little gardens of the southern lots (the app hides `<lot id>_*` with an empty lot) ──
    { id: 'home_3_planter', model: 'planter', x: -18.0, z: 14.2, params: { c0: '#FFE27A' } },
    { id: 'home_3_flowers', model: 'flower_patch', x: -12.2, z: 14.0, rot: 1.3, solid: 0 },
    { id: 'home_4_planter', model: 'planter', x: -9.0, z: 14.6, params: { c0: '#FF9CC0' } },
    { id: 'home_4_flowers', model: 'flower_patch', x: -3.2, z: 14.4, rot: 0.4, solid: 0 },

    // ── café terrace ──
    { model: 'cafe_table', x: -22.0, z: 0.4, label: L('mesa', 'table') },
    { model: 'cafe_table', x: -20.2, z: 2.6, rot: 1.1, params: { c0: '#A8DDF5' }, label: L('mesa', 'table') },
    { model: 'planter', x: -21.9, z: -2.9, params: { c0: '#FFE27A' } },

    // ── shops and balloon deck ──
    { model: 'mannequin', x: 10.2, z: 6.9, rot: -0.3, label: L('vestido', 'dress') },
    { id: 'hide_crates', model: 'crate_stack', x: 15.9, z: 4.2, rot: 0.4, label: L('cajas', 'boxes') },
    { model: 'windsock', x: 23.9, z: 6.6 },
    { model: 'rope_post', x: 20.3, z: 7.6 },
    { model: 'rope_post', x: 22.8, z: 7.5 },
    { model: 'crate_stack', x: 24.0, z: 3.5, rot: -0.5, s: 0.85 },
    // Mapas del tesoro: Capitán Brisa's chart table, on the grass between the stone lane and his deck
    { id: 'maps_table', model: 'maps_table', x: 18.35, z: 4.3, rot: 0.15, label: L('mesa de mapas', 'map table') },

    // ── the Nest and the pond ──
    // Escondidas: Miss Robin's base, on the grass between the Nest and the balloon
    { id: 'hide_base', model: 'hide_base', x: 20.0, z: 0.4, label: L('la base', 'home base') },
    // Abecé's hive, by the school (La abejita que deletrea)
    { id: 'abece_hive', model: 'abece_hive', x: HIVE_AT.x, z: HIVE_AT.z, rot: 0.12, label: L('colmena', 'beehive'), late: 1.5 },
    { model: 'bench', x: 21.2, z: -8.9, rot: -Math.PI / 2, params: { c0: '#A8DDF5' }, label: L('banca', 'bench') },
    { model: 'lily_pads', x: 16.2, z: -9.8, y: 0.85, solid: 0 },
    { model: 'lily_pads', x: 18.1, z: -11.5, y: 0.85, rot: 2, solid: 0 },
    { model: 'lamp_post', x: 16.3, z: -0.6, rot: Math.PI },
    { model: 'lamp_post', x: -15.7, z: -0.7, rot: Math.PI },
    { model: 'lamp_post', x: -1.8, z: 13.2, rot: 1.2 },
    { model: 'lamp_post', x: 1.9, z: -17.6, rot: -1.2 },

    // ── fruit trees (shake once a day) ──
    ...FRUIT_TREES.map((t): PropPlacement => ({ id: t.id, model: 'tree_fruit', x: t.x, z: t.z, params: { fruit: t.fruit }, label: L(t.es, t.en) })),

    // ── trees: the north rim is the backdrop ──
    tree('tree_pine', -4.0, -24.3, 1.1), tree('tree_pine', 4.7, -21.1, 1.05), tree('tree_pine', -12.3, -25.0, 1.05), tree('tree_round', 5.6, -18.6),
    tree('tree_puff', -14.4, -21.7), tree('tree_round', -6.0, -12.3, 0.9), tree('tree_round', -3.6, -11.2, 0.95),
    tree('tree_pine', 3.4, -16.0), tree('tree_round', 11.4, -18.0), tree('tree_pine', 17.5, -17.1, 0.95), tree('tree_round', 3.9, -12.2),
    { id: 'hide_tree_4', ...tree('tree_puff', -7.6, -5.3) }, tree('tree_round', 7.6, -5.3, 0.95), tree('tree_round', -11.6, -6.2),
    tree('tree_puff', 20.9, -10.7), tree('tree_round', 22.3, -6.6, 0.9),
    tree('tree_round', -19.4, 11.2, 0.95), tree('tree_puff', -19.4, 8.6, 0.95), tree('tree_puff', 10.9, 3.1), { id: 'hide_tree_1', ...tree('tree_round', 18.6, 10.9, 0.95) },
    tree('tree_round', 3.5, 12.0, 0.9), { id: 'hide_tree_3', ...tree('tree_round', -2.7, 10.6, 0.85) },
    { model: 'log', x: 5.2, z: -14.4, rot: 0.6, label: L('tronco', 'log') },
    { model: 'stump', x: 7.4, z: -17.9 },
    { model: 'rock_big', x: 9.1, z: -23.6, rot: 0.4, late: 1.1, label: L('piedra', 'rock') }, // (somebody hides behind it: engine/world/storyMoments.ts)
    { model: 'mushrooms', x: 6.4, z: -16.6, label: L('hongos', 'mushrooms') },

    // ── El Claro de Mora: the little witch's hut and her cauldron, in the northern woods ──
    { model: 'witch_hut', x: -8.6, z: -22.7, rot: 0.12, label: L('cabaña de Mora', "Mora's hut") },
    { id: 'mora_cauldron', model: 'cauldron_big', x: -4.9, z: -20.2, rot: 0.1, label: L('caldero', 'cauldron') },
    { model: 'potion_table', x: -11.9, z: -20.3, rot: 0.45, label: L('mesa de pociones', 'potion table') },
    { model: 'herb_rack', x: -12.6, z: -22.4, rot: 0.35, label: L('hierbas', 'herbs') },
    { model: 'potion_sign', x: -2.3, z: -14.9, rot: 0.1, label: L('pociones', 'potions') },
    { model: 'mushroom_small_glow', x: -6.3, z: -21.4 }, { model: 'mushroom_small_glow', x: -3.4, z: -18.6, s: 0.85 }, { model: 'mushroom_small_glow', x: -10.4, z: -18.6, s: 0.9 },
    { model: 'bush_berry', x: -6.2, z: -23.6, s: 1.1, label: L('zarzamoras', 'blackberries') }, { model: 'bush_berry', x: -9.9, z: -17.2, label: L('zarzamoras', 'blackberries') },

    // ── beach ──
    // (its own thing: it steps aside while they play at the table of the grapes, right behind it)
    { id: 'palm_beach', model: 'palm', x: -9.2, z: 20.8, label: L('palmera', 'palm tree') }, { model: 'palm', x: -16.2, z: 18.6, s: 1.1 },
    { model: 'palm', x: 7.4, z: 14.5, s: 1.05, label: L('palmera', 'palm tree') }, { model: 'palm', x: 15.9, z: 18.9 },
    { model: 'palm', x: -4.6, z: 21.2 }, { model: 'palm', x: 5.4, z: 21.4, s: 1.1 }, { model: 'palm', x: 17.2, z: 13.9, s: 0.95 }, { model: 'palm', x: -18.8, z: 14.8 },
    { model: 'parasol', x: -6.6, z: 17.6, rot: 0.4, label: L('sombrilla', 'umbrella') },
    { model: 'parasol', x: 7.4, z: 18.4, rot: -0.5, params: { c0: '#FF9CC0', c1: '#FFE27A' }, label: L('sombrilla', 'umbrella') },
    { model: 'sandcastle', x: 3.6, z: 17.0, label: L('castillo de arena', 'sandcastle') },
    { model: 'beach_ball', x: -2.8, z: 18.8, label: L('pelota', 'ball') },
    { model: 'rowboat', x: 2.15, z: 25.6, y: 0, rot: 1.05, solid: 0, label: L('bote', 'boat') },
    { model: 'fishing_sign', x: 1.75, z: 22.2, label: L('pesca', 'fishing') },
    // Juegos de pensar: Doctora Luna's games table, on the grass where the workshop lane meets the stone lane
    { id: 'games_table', model: 'games_table', x: 10.4, z: -9.4, rot: 0.1, s: 1.1, label: L('juegos', 'games') },
    { model: 'rock_big', x: -13.6, z: 18.0 }, { model: 'rock_big', x: 15.8, z: 17.2, rot: 2 },
    // ── Cine Luciérnaga: on the wide sand east of the boardwalk, its screen toward the sea ──
    { model: 'cinema_screen', x: CINE.x, z: CINE.z, label: L('cine', 'movies') },
    { model: 'cinema_lights', x: CINE.x, z: CINE.z, params: { dz: 3.9, px: 2.4 } },
    { model: 'cinema_seats', x: CINE.x, z: CINE.z + 2.25, solid: 0, label: L('cojines', 'cushions') },
    { model: 'cinema_projector', x: CINE.x + 1.25, z: CINE.z + 4.05, rot: facing(1.25, 4.05, [0, 0]), params: { len: 3.6 }, label: L('proyector', 'projector') },
    { model: 'cinema_popcorn', x: CINE.x - 2.75, z: CINE.z + 1.9, rot: 0.5, label: L('palomitas', 'popcorn') },
    { model: 'cinema_bench', x: CINE.x + 2.65, z: CINE.z + 2.3, rot: 2.6, label: L('tronco', 'log') },
    { model: 'cinema_posters', x: CINE.x + 2.75, z: CINE.z + 0.35, rot: -0.35, label: L('cartel', 'poster') },
    // ── la Rueda de la Fortuna (docs/GAME_DESIGN.md §7c): the app sets its stage ──
    { id: 'town_wheel', model: 'town_wheel', x: WHEEL_AT.x, z: WHEEL_AT.z, y: 0, solid: 0.01, label: L('rueda de la fortuna', 'Ferris wheel') },
    // Carrera de Planetitas: Castor's little planet, on the grass between the Faro's path and the workshop lane
    { id: 'race_globe', model: 'race_globe', x: 4.2, z: -9.7, rot: -0.16, late: 1.7, label: L('planetita', 'little planet') },
    // the flower bed at the foot of the Faro: in the finale of "Nadie vive en la cueva" its drawings are seen the closest
    // (treasures are dug at (-2, -18.5) and (-3.5, -18.5): nothing that lies flat within a step of them; and after the others that came later: each one throws the island's dice, and nothing may change its shape)
    { model: 'flower_patch', x: 2.55, z: -19.0, rot: 0.3, s: 1.25, solid: 0, late: 0.01, params: { n: 6 } },
    { model: 'flower_patch', x: 3.25, z: -18.55, rot: 1.7, s: 1.1, solid: 0, late: 0.01, params: { n: 5 } },
    { model: 'flower_patch', x: 3.5, z: -19.45, rot: 2.6, s: 1.2, solid: 0, late: 0.01, params: { n: 6 } },
    { model: 'flower_patch', x: 2.5, z: -20.1, rot: 4.1, s: 1.15, solid: 0, late: 0.01, params: { n: 5 } },
    { model: 'flower_patch', x: -2.62, z: -19.75, rot: 0.9, s: 1.25, solid: 0, late: 0.01, params: { n: 6 } },
    { model: 'flower_patch', x: -3.45, z: -20.1, rot: 3.0, s: 1.1, solid: 0, late: 0.01, params: { n: 5 } },
    { model: 'flower_patch', x: -2.6, z: -20.5, rot: 5.2, s: 1.2, solid: 0, late: 0.01, params: { n: 6 } },
    { model: 'flower_patch', x: -3.25, z: -21.0, rot: 2.1, s: 1.1, solid: 0, late: 0.01, params: { n: 5 } },
    // Las doce uvas (the app shows them from Dec 31 to Jan 6): the table, and the paper moon tied over it
    { id: 'uvas_table', model: 'uvas_table', x: UVAS_AT.x, z: UVAS_AT.z, late: 1.7, label: L('mesa', 'table') },
    { id: 'uvas_moon', model: 'uvas_moon', x: UVAS_AT.x, z: UVAS_AT.z, solid: 0, late: 0.01, label: L('luna de papel', 'paper moon') },
    // La Rosca de Reyes (the app shows it from Jan 5 to Jan 10, instead of the little table)
    { id: 'reyes_table', model: 'reyes_table', x: REYES_AT.x, z: REYES_AT.z, rot: REYES_YAW, late: 1.7, label: L('rosca', 'sweet bread') },
  ],

  festive: [
    { model: 'pine_festive', x: -5.7, z: 1.9, label: L('árbol de Navidad', 'Christmas tree') },
    span('string_lights', LAMPS[1], LAMPS[2]), span('string_lights', LAMPS[2], LAMPS[3]),
    span('string_lights', LAMPS[0], LAMPS[1]), span('string_lights', LAMPS[4], LAMPS[5]),
    span('bunting', LAMPS[3], LAMPS[4]), span('bunting', LAMPS[5], LAMPS[0]),
    { model: 'arch_post', x: 4.3, z: 5.2, params: { c0: '#FFE27A' } },
    { id: 'pinata', model: 'pinata_star', x: 4.3, z: 5.2, solid: 0, label: L('piñata', 'piñata') },
    { id: 'rosca_small', model: 'rosca_table', x: -4.4, z: 5.4, label: L('rosca', 'sweet bread') },
    { model: 'gift_pile', x: -7.0, z: 3.5, rot: 0.5, label: L('regalos', 'gifts') },
    { model: 'snowman_sand', x: -3.4, z: 15.6, rot: 0.3, label: L('muñeco de arena', 'sand snowman') },
  ],

  scatter: [
    { models: ['grass_tuft'], count: 150, area: 'grass', minDist: 1.1, s: [0.8, 1.25], seed: 1 },
    { models: ['flower_patch', 'flower_patch', 'tulips'], count: 32, area: 'grass', minDist: 2.6, seed: 2 },
    { models: ['bush', 'bush', 'bush_berry'], count: 14, area: 'grass', minDist: 4.2, solid: true, seed: 3 },
    { models: ['mushrooms'], count: 4, area: { x: 6, z: -16, r: 3.6 }, minDist: 1.4, seed: 4 },
    { models: ['rock'], count: 10, area: 'beach', minDist: 3, seed: 5 },
    { models: ['reeds'], count: 9, area: { x: 17, z: -10.5, r: 4.3 }, minDist: 1.2, seed: 7 },
    { models: ['flower_patch', 'tulips'], count: 12, area: { x: -11, z: 11.4, r: 6 }, minDist: 1.6, seed: 8 },
    { models: ['flower_patch', 'tulips'], count: 9, area: { x: 11, z: 11.4, r: 6 }, minDist: 1.6, seed: 9 },
  ],

  spots: [
    // places with something to do
    { id: 'quest_board', service: 'questboard', x: 3.8, z: 1.7, r: 1.7, label: 'Tablón de misiones', prop: 'quest_board' },
    { id: 'lighthouse', service: 'lighthouse', x: 0, z: -17.9, r: 2.3, label: 'Faro', top: 2.6 },
    ...LOTS.map(l => ({ id: l.id, service: 'home' as const, ...doorSpot(l), r: 1.7, label: 'Mi casita', prop: l.id, top: 2.5 })),
    { id: 'mailbox', service: 'mailbox', x: -9.1, z: 7.8, r: 1.4, label: 'Buzón', prop: 'mailbox' },
    { id: 'boutique', service: 'boutique', x: 7.6, z: 7.5, r: 1.7, label: 'Boutique', top: 2.5 },
    { id: 'tiendita', service: 'shop', x: 13.4, z: 7.7, r: 1.7, label: 'Tiendita', top: 2.5 },
    { id: 'balloon_deck', service: 'balloon', x: 21.2, z: 5.7, r: 1.8, label: 'Globo', top: 2.6 },
    { id: 'cafe', service: 'cafe', x: -19.3, z: -2.2, r: 1.9, label: 'Café de Nana Coco', top: 2.6 },
    { id: 'bench_plaza', service: 'bench', x: -3.2, z: -3.6, r: 1.2, label: 'Banca', prop: 'bench_plaza' },
    ...PLOTS.map((p, i) => ({ id: p.id, service: 'plot' as const, x: p.x, z: p.z, r: 1.05, label: `Huerto ${i + 1}`, prop: p.id, top: 1.0 })),
    ...FRUIT_TREES.map(t => ({ id: t.id, service: 'tree' as const, x: t.x, z: t.z, r: 1.5, label: 'Árbol frutal', prop: t.id, item: t.item })),
    // places to visit
    { id: 'fountain', service: 'none', x: 0, z: -2, r: 3.6, label: 'Fuente' },
    { id: 'library', service: 'library', x: -10.3, z: -10.7, r: 2.1, label: 'Biblioteca', top: 2.6 },
    { id: 'cinema', service: 'cinema', x: CINE.x, z: CINE.z + 2.35, r: 2.0, label: 'Cine Luciérnaga', top: 1.7 },
    { id: 'workshop', service: 'none', x: 8.7, z: -10.9, r: 2.1, label: 'Taller' },
    { id: 'observatory', service: 'none', x: 13.1, z: -13.1, r: 2.1, label: 'Observatorio' },
    { id: 'nest_school', service: 'none', x: 18.9, z: -2.0, r: 2.1, label: 'El Nido' },
    { id: 'garden', service: 'none', x: -10.8, z: 0.65, r: 3.0, label: 'Huerto' },
    { id: 'orchard', service: 'none', x: -16.6, z: -12.8, r: 3.2, label: 'Huerta de frutas' },
    { id: 'pier', service: 'none', x: 0, z: 27.6, r: 2.4, label: 'Muelle' },
    // Pesca: the open end of the pier (clear of its corner posts, seen from the south); the float lands east of it
    { id: 'sh_fish_pier', service: 'fishing', x: 0.5, z: 27.9, r: 1.3, label: 'Lugar de pesca', cast: { x: 4.3, z: 28.3 }, top: 1.5 },
    // Juegos de pensar: sit at the table to play (Parejas, Luces de Lumi, ¿Qué sigue?)
    { id: 'sh_games', service: 'games', x: 10.4, z: -9.4, r: 1.8, label: 'Mesa de juegos', prop: 'games_table', top: 2.2 },
    // Escondidas: hide-and-seek with Miss Robin
    { id: 'sh_hide', service: 'hide', x: 20.0, z: 0.9, r: 1.6, label: 'Escondidas', prop: 'hide_base', top: 1.9 },
    // Mapas del tesoro: read a map and dig up its treasure, with Capitán Brisa
    { id: 'sh_race', service: 'race', x: 4, z: -8.6, r: 1.4, label: 'Carreras', prop: 'race_globe', top: 2.3, late: true },
    { id: 'sh_maps', service: 'maps', x: 18.35, z: 4.85, r: 1.4, label: 'Mesa de mapas', prop: 'maps_table', top: 1.9 },
    // Pociones: Mora's cauldron
    { id: 'sh_cauldron', service: 'potions', x: -4.9, z: -18.75, r: 1.6, label: 'Caldero de Mora', prop: 'mora_cauldron', top: 2.2 },
    // la Rueda de la Fortuna
    { id: 'sh_wheel', service: 'wheel', x: WHEEL_AT.x + 0.3, z: WHEEL_AT.z + 1.5, r: 2.4, label: 'La Rueda', prop: 'town_wheel', top: 2.7 },
    // Las doce uvas (Dec 31 – Jan 6): the table on the beach, in front of the southern casitas
    { id: 'sh_uvas', service: 'uvas', x: UVAS_AT.x, z: UVAS_AT.z + 1.15, r: 1.7, label: 'Las doce uvas', prop: 'uvas_table', top: 1.5, late: true },
    // La abejita que deletrea: spelling with Abecé and Miss Robin
    { id: 'sh_bee', service: 'bee', x: HIVE_AT.x + 0.1, z: HIVE_AT.z + 1.3, r: 1.6, label: 'Abecé', prop: 'abece_hive', top: 2.5, late: true },
    // La Rosca de Reyes (Jan 5 – Jan 10)
    { id: 'sh_reyes', service: 'reyes', x: REYES_AT.x + 0.3, z: REYES_AT.z - 2, r: 1.5, label: 'Rosca de Reyes', prop: 'reyes_table', top: 1.5, late: true },
    // fiesta season
    { id: 'pinata', service: 'pinata', x: 4.3, z: 6.1, r: 1.5, label: 'Piñata', prop: 'pinata', season: 'fiesta' },
    { id: 'rosca', service: 'rosca', x: -4.4, z: 6.5, r: 1.5, label: 'Rosca de Reyes', season: 'fiesta', top: 1.5 },
  ],

  npcs: [
    { npc: 'mimi', x: -2.6, z: 1.2, face: 0.4, wander: 2.2 },
    { npc: 'tula', x: -8.0, z: -10.9, face: 0.2 },
    { npc: 'castor', x: 6.5, z: -11.0, face: -0.2 },
    { npc: 'luna', x: 11.9, z: -13.4, face: 0.3 },
    { npc: 'robin', x: 21.2, z: -2.6, face: -0.3 },
    { npc: 'coco', x: -21.3, z: -2.5, face: 0.3 },
    { npc: 'tito', x: 15.7, z: 6.3, face: -0.3 },
    { npc: 'brisa', x: 20.3, z: 3.6, face: 0.3 },
    { npc: 'mora', x: -6.24, z: -20.7, face: 0.45 },
  ],

  // whoever hides must be seen: nothing grows on a hiding place or just in front of it
  keepClear: HIDE_PLACES.map(p => ({ x: p.at.x, z: p.at.z + 0.6, r: 1.3 })),

  finds: [
    // shells along the beach
    { id: 's1', x: -12.6, z: 16.4, tag: 'concha', items: ['f_shell_spiral', 'f_shell_fan'] },
    { id: 's2', x: -7.4, z: 20.4, tag: 'concha', items: ['f_shell_fan', 'f_starfish', 'f_shell_fan_lilac'] },
    { id: 's3', x: -2.8, z: 16.4, tag: 'concha', items: ['f_shell_spiral', 'f_starfish'] },
    { id: 's4', x: 3.4, z: 21.6, tag: 'concha', items: ['f_starfish', 'f_sand_dollar', 'f_shell_spiral'] },
    { id: 's5', x: 7.0, z: 16.4, tag: 'concha', items: ['f_shell_fan', 'f_shell_spiral'] },
    { id: 's6', x: 11.4, z: 20.2, tag: 'concha', items: ['f_shell_fan', 'f_shell_fan_lilac', 'f_starfish'] },
    { id: 's7', x: 15.6, z: 15.2, tag: 'concha', items: ['f_shell_spiral', 'f_sand_dollar'] },
    { id: 's8', x: -16.8, z: 14.4, tag: 'concha', items: ['f_starfish', 'f_sand_dollar'], chance: 0.7 },
    { id: 's9', x: -9.8, z: 22.2, tag: 'concha', items: ['f_shell_fan_lilac', 'f_sand_dollar', 'f_shell_fan'], chance: 0.6 },
    // bugs in the meadows, the garden, the pond and the woods
    { id: 'b1', x: -17.6, z: 9.8, tag: 'bicho', kind: 'air', items: ['f_butterfly', 'f_butterfly_pink'] },
    { id: 'b2', x: -9.6, z: 10.8, tag: 'bicho', kind: 'air', items: ['f_butterfly', 'f_butterfly_blue'] },
    { id: 'b3', x: 9.2, z: 11.6, aside: [6.5, 11.4], tag: 'bicho', kind: 'air', items: ['f_butterfly_pink', 'f_bee', 'f_butterfly_blue'] },
    { id: 'b4', x: -14.0, z: 2.2, tag: 'bicho', items: ['f_ladybug', 'f_snail'] },
    { id: 'b5', x: 14.9, z: -6.9, tag: 'bicho', kind: 'air', items: ['f_dragonfly', 'f_butterfly_blue'] },
    { id: 'b6', x: 5.6, z: -15.8, tag: 'bicho', items: ['f_beetle', 'f_snail'] },
    { id: 'b7', x: -17.2, z: -14.6, tag: 'bicho', items: ['f_ladybug', 'f_ladybug', 'f_beetle'] },
    { id: 'b8', x: -8.0, z: -3.9, tag: 'bicho', kind: 'air', items: ['f_bee', 'f_butterfly'], chance: 0.8 },
    // flowers
    { id: 'fl1', x: -12.2, z: 11.8, tag: 'flor', items: ['f_daisy_lemon', 'f_daisy'] },
    { id: 'fl2', x: -8.6, z: 13.2, tag: 'flor', items: ['f_tulip', 'f_daisy_lemon'] },
    { id: 'fl3', x: 10.6, z: 12.0, aside: [13.2, 11.3], tag: 'flor', items: ['f_daisy', 'f_rose'] },
    { id: 'fl4', x: 2.7, z: -13.9, tag: 'flor', items: ['f_rose', 'f_tulip'] },
    { id: 'fl5', x: 21.6, z: -0.9, tag: 'flor', items: ['f_tulip', 'f_daisy'] },
    { id: 'fl6', x: 15.4, z: 11.4, tag: 'flor', items: ['f_sunflower', 'f_daisy_lemon'], chance: 0.8 },
    { id: 'fl7', x: -13.0, z: -7.4, tag: 'flor', items: ['f_dahlia', 'f_daisy_lemon', 'f_daisy_lemon'], chance: 0.7 },
    // fruit on the ground
    { id: 'fr1', x: -7.0, z: 2.6, tag: 'fruta', items: ['f_strawberry', 'f_carrot'] },
    { id: 'fr2', x: -17.0, z: -11.3, tag: 'fruta', items: ['f_apple'], chance: 0.8 },
    { id: 'fr3', x: 12.3, z: 2.4, tag: 'fruta', items: ['f_strawberry'], chance: 0.7 },
    { id: 'fr4', x: -15.7, z: 0.6, tag: 'fruta', items: ['f_pumpkin', 'f_carrot', 'f_carrot'], chance: 0.6 },
    // treasures in out-of-the-way corners
    { id: 't1', x: 3.5, z: -22.5, tag: 'tesoro', items: ['f_coin', 'f_gem_pink', 'f_coin'] },
    { id: 't2', x: 9.6, z: -17.3, tag: 'tesoro', items: ['f_acorn', 'f_feather'] },
    { id: 't3', x: -19.0, z: 14.4, tag: 'tesoro', items: ['f_bottle', 'f_coin'], chance: 0.7 },
    { id: 't4', x: 21.4, z: -12.6, tag: 'tesoro', items: ['f_feather', 'f_gem_pink'], chance: 0.6 },
    { id: 't5', x: 0.2, z: 28.8, tag: 'tesoro', items: ['f_bottle'], chance: 0.5 },
  ],

  spawn: { x: 0, z: 5.5, face: Math.PI },
  ambient: { music: { day: 'home_day', evening: 'home_evening', night: 'home_night' }, butterflies: 8, birds: 3, fireflies: true },
};
