/**
 * Mi jardín: what stands outdoors, the fences and the grounds (docs/GAME_DESIGN.md §8c). Same rules
 * as items/furniture.ts: every piece copies its shape from GARDEN_MODELS (src/data/modelKit.ts), ids
 * are forever, prices stay inside CONFIG.prices.furniture / roomStyle for their rarity and
 * `minLevel` is a shop tier. Each piece is `kind: 'furniture'` with `furniture.outdoor`, so boxes,
 * the Mochila and Colecciones treat it like any other piece; it can only stand in the garden.
 *
 * Sold by Tito ("Para tu jardín"); fences and grounds by Castor.
 */
import type { Hex, ItemDef, ItemId, ItemSource, Rarity } from '../../core/types';
import { FENCE_PATTERNS, GARDEN_MODELS, GROUND_PATTERNS, type FurnitureModel } from '../modelKit';
import { P, X } from '../palette';

const SHAPES = new Map<string, FurnitureModel>(GARDEN_MODELS.map(m => [m.id, m]));

interface Opts {
  /** Sold by Tito: [price, minLevel]. Absent = only from gift boxes (Legendario). */
  shop?: [number, number];
  /** Overrides the default sources (['shop', 'box'] when sold, else ['box']). */
  sources?: ItemSource[];
  desc?: string;
}

function ga(id: string, shape: string, name: string, colors: Hex[], rarity: Rarity, opts: Opts = {}): ItemDef {
  const m = SHAPES.get(shape);
  if (!m) throw new Error(`garden ${id}: unknown shape ${shape}`);
  if (colors.length !== m.colors.length) throw new Error(`garden ${id}: ${m.colors.length} colours expected`);
  const def: ItemDef = {
    id, kind: 'furniture', name, rarity,
    sources: opts.sources ?? (opts.shop ? ['shop', 'box'] : ['box']),
    model: shape,
    furniture: {
      model: shape, kind: m.kind, w: m.w, d: m.d, colors, outdoor: true,
      ...(m.top !== undefined ? { top: m.top } : {}),
      ...(m.glow ? { glow: true } : {}),
      ...(m.seat ? { seat: true } : {}),
    },
  };
  if (opts.desc) def.desc = opts.desc;
  if (opts.shop) { def.price = opts.shop[0]; def.minLevel = opts.shop[1]; }
  return def;
}

const STARTER_SRC: ItemSource[] = ['starter', 'shop'];
/** Pieces of shop tiers 15 and 20: bought at their level, never found in a box before it. */
const HIGH_SRC: ItemSource[] = ['shop'];

// ───────────────────────── the welcome garden (also sold, for a second copy) ─────────────────────────

const STARTER_PIECES: ItemDef[] = [
  ga('ga_tree', 'ga_tree', 'Manzano', [P.leaf, X.chestnut, X.cherry], 1,
    { shop: [60, 1], sources: STARTER_SRC, desc: 'Da una sombra muy rica.' }),
  ga('ga_bench', 'ga_bench', 'Banca de Jardín', [X.tan, X.chestnut, P.mint], 1, { shop: [45, 1], sources: STARTER_SRC }),
  ga('ga_tulips', 'ga_tulips', 'Jardinera de Tulipanes', [X.tan, P.rose, P.lemon], 1, { shop: [40, 1], sources: STARTER_SRC }),
  ga('ga_lamp', 'ga_lamp', 'Farol de Jardín', [P.teal, P.vanilla], 1, { shop: [55, 1], sources: STARTER_SRC }),
  ga('ga_path_stone', 'ga_path_stone', 'Camino de Piedras', [X.stone, X.slate], 1, { shop: [20, 1], sources: STARTER_SRC }),
];

// ───────────────────────── two garden sets (Colecciones) ─────────────────────────

/** Garden sets: collection id → pieces. Registered in src/data/collections.ts. */
export const GARDEN_SETS: Record<string, ItemDef[]> = {
  // Roses, cream stone and gold.
  col_garden_cuento: [
    ga('ga_arch', 'ga_arch', 'Arco de Rosas', [P.cloud, P.moss, P.rose], 3, { shop: [200, 9], desc: 'La entrada a un cuento.' }),
    ga('ga_fountain', 'ga_fountain', 'Fuente Cantarina', [P.cream, P.aqua, X.gold], 3, { shop: [300, 12], desc: 'El agua canta bajito.' }),
    ga('ga_rosebush', 'ga_rosebush', 'Rosal', [P.moss, P.rose], 1, { shop: [40, 1] }),
    ga('ga_petals', 'ga_petals', 'Alfombra de Pétalos', [P.rose, X.bubblegum], 1, { shop: [35, 1] }),
    ga('ga_topiary', 'ga_topiary', 'Arbusto Conejito', [P.leaf, P.rose, X.brick], 2, { shop: [140, 6] }),
  ],
  // A playground in bright crayon colours.
  col_garden_juegos: [
    ga('ga_swing', 'ga_swing', 'Columpio', [X.tan, P.coral, P.rose], 3, { shop: [240, 6], desc: '¡Más alto, más alto!' }),
    ga('ga_slide', 'ga_slide', 'Resbaladilla', [P.lemon, P.sky, P.coral], 3, { shop: [250, 9] }),
    ga('ga_sandbox', 'ga_sandbox', 'Arenero', [X.tan, P.sand, X.cherry], 2, { shop: [120, 3] }),
    ga('ga_trampoline', 'ga_trampoline', 'Brincolín', [P.violet, P.aqua, P.lemon], 3, { shop: [260, 12], desc: 'Para brincar hasta las nubes.' }),
    ga('ga_blanket', 'ga_blanket', 'Mantel de Picnic', [P.cloud, X.cherry], 2, { shop: [80, 3] }),
  ],
};
for (const [set, list] of Object.entries(GARDEN_SETS)) for (const d of list) d.furniture!.collection = set;

// ───────────────────────── everything else ─────────────────────────

const MORE: ItemDef[] = [
  // ── tier 1 ──
  ga('ga_veggies', 'ga_veggies', 'Huertito', [X.tan, X.tangerine, P.leaf], 1, { shop: [45, 1] }),
  ga('ga_watering_can', 'ga_watering_can', 'Regadera', [P.sky, P.rose], 1, { shop: [30, 1] }),
  ga('ga_snail', 'ga_snail', 'Caracolito de Barro', [P.peach, P.cream], 1, { shop: [25, 1] }),
  ga('ga_pinwheel', 'ga_pinwheel', 'Rehilete', [P.coral, P.lemon, P.cloud], 1, { shop: [35, 1] }),
  ga('ga_tulips_lila', 'ga_tulips', 'Jardinera Lila', [P.cloud, P.lilac, X.bubblegum], 1, { shop: [45, 1] }),
  // ── tier 3 ──
  ga('ga_sunflowers', 'ga_sunflowers', 'Girasoles', [P.lemon, P.cocoa, X.brick], 2, { shop: [95, 3], desc: 'Siempre miran al sol.' }),
  ga('ga_birdbath', 'ga_birdbath', 'Bebedero de Pajaritos', [X.stone, P.aqua, P.coral], 2, { shop: [110, 3] }),
  ga('ga_gnome', 'ga_gnome', 'Duendecito', [X.cherry, P.sky, P.cloud], 2, { shop: [90, 3], desc: 'Cuida tu jardín cuando no estás.' }),
  ga('ga_tree_naranjo', 'ga_tree', 'Naranjo', [P.moss, X.chestnut, X.tangerine], 2, { shop: [100, 3] }),
  ga('ga_path_brick', 'ga_path_brick', 'Camino de Ladrillo', [X.brick, P.peach], 1, { shop: [25, 3] }),
  ga('ga_rosebush_sol', 'ga_rosebush', 'Rosal Amarillo', [P.leaf, P.lemon], 1, { shop: [45, 3] }),
  // ── tier 6 ──
  ga('ga_picnic', 'ga_picnic', 'Mesa de Picnic', [X.tan, P.cloud, P.coral], 2, { shop: [150, 6] }),
  ga('ga_pethouse', 'ga_pethouse', 'Casita para tu Mascota', [P.cream, P.coral, X.chestnut], 3, { shop: [220, 6], desc: 'Con su huella en la puerta.' }),
  ga('ga_blossom', 'ga_blossom', 'Cerezo en Flor', [X.bubblegum, X.chestnut, P.rose], 3, { shop: [230, 6], desc: 'Suelta pétalos todo el día.' }),
  ga('ga_mushrooms', 'ga_mushrooms', 'Honguitos de Luz', [P.coral, P.cream], 2, { shop: [110, 6] }),
  ga('ga_wheelbarrow', 'ga_wheelbarrow', 'Carretilla de Flores', [P.teal, P.rose, P.lemon], 2, { shop: [120, 6] }),
  ga('ga_gnome_menta', 'ga_gnome', 'Duendecita Menta', [P.moss, P.lemon, P.cream], 2, { shop: [95, 6] }),
  // ── tier 9 ──
  ga('ga_pond', 'ga_pond', 'Estanque del Patito', [P.aqua, X.stone, P.rose], 3, { shop: [280, 9], desc: 'El patito da vueltas y vueltas.' }),
  ga('ga_beehive', 'ga_beehive', 'Colmena de Abejitas', [P.honey, P.coral, X.tan], 2, { shop: [140, 9] }),
  ga('ga_scarecrow', 'ga_scarecrow', 'Espantapájaros', [X.cherry, P.honey, X.denim], 2, { shop: [130, 9], desc: 'No espanta a nadie: sonríe mucho.' }),
  ga('ga_campfire', 'ga_campfire', 'Fogata con Bombones', [X.slate, X.chestnut, X.tangerine], 3, { shop: [210, 9] }),
  // ── tier 12 ──
  ga('ga_well', 'ga_well', 'Pozo de los Deseos', [X.stone, P.coral, X.chestnut], 3, { shop: [280, 12], desc: 'Pide un deseo en voz bajita.' }),
  ga('ga_jacaranda', 'ga_blossom', 'Jacaranda', [P.lilac, X.chestnut, P.violet], 3, { shop: [260, 12] }),
  ga('ga_bench_rosa', 'ga_bench', 'Banca Rosa', [P.rose, P.cloud, P.lemon], 2, { shop: [120, 12] }),
  // ── tier 15 (sold only) ──
  ga('ga_treehouse', 'ga_treehouse', 'Casita del Árbol', [X.tan, P.coral, P.leaf], 3,
    { shop: [320, 15], sources: HIGH_SRC, desc: 'Tu escondite entre las hojas.' }),
  ga('ga_windmill', 'ga_windmill', 'Molinito de Viento', [P.cream, P.cloud, X.cherry], 3, { shop: [300, 15], sources: HIGH_SRC }),
  ga('ga_lamp_luna', 'ga_lamp', 'Farol de Luna', [X.night, P.lilac], 2, { shop: [150, 15], sources: HIGH_SRC }),
  // ── tier 20 (sold only) ──
  ga('ga_kiosk', 'ga_kiosk', 'Kiosco de Fiesta', [X.rosaMexicano, P.cloud, P.vanilla], 3,
    { shop: [320, 20], sources: HIGH_SRC, desc: 'Como el de la plaza, pero tuyo.' }),
  ga('ga_swing_nube', 'ga_swing', 'Columpio de Nube', [P.cloud, P.lilac, X.bubblegum], 3, { shop: [300, 20], sources: HIGH_SRC }),
  // ── Legendario: only in gift boxes ──
  ga('ga_blossom_oro', 'ga_blossom', 'Árbol de Oro', [X.gold, P.cocoa, P.lemon], 4, { desc: 'Dicen que nace una vez cada cien años.' }),
  ga('ga_fountain_estrella', 'ga_fountain', 'Fuente de Estrellas', [P.lilac, P.sky, P.lemon], 4, { desc: 'Guarda la luz del Faro.' }),
];

/** Every garden piece, the welcome garden first. */
export const GARDEN_PIECES: ItemDef[] = [...STARTER_PIECES, ...Object.values(GARDEN_SETS).flat(), ...MORE];

/** What every player owns from the start (three stretches of path). */
export const STARTER_GARDEN: ItemId[] = ['ga_tree', 'ga_bench', 'ga_tulips', 'ga_lamp', 'ga_path_stone', 'ga_path_stone', 'ga_path_stone'];

/**
 * The welcome garden, standing in the first 10×10 plot (checked piece by piece with canPlace in the
 * tests): the apple tree at the back with the bench beside it, tulips under the window of the house,
 * the lamp by its door and three stretches of path that wander from the door to the middle.
 */
export const STARTER_GARDEN_SPOTS: { item: ItemId; x: number; z: number; rot: 0 | 1 | 2 | 3 }[] = [
  { item: 'ga_tree', x: 7, z: 0, rot: 0 },
  { item: 'ga_bench', x: 4, z: 0, rot: 0 },
  { item: 'ga_tulips', x: 0, z: 1, rot: 1 },
  { item: 'ga_lamp', x: 0, z: 6, rot: 0 },
  { item: 'ga_path_stone', x: 0, z: 5, rot: 0 },
  { item: 'ga_path_stone', x: 2, z: 4, rot: 0 },
  { item: 'ga_path_stone', x: 4, z: 5, rot: 0 },
];

// ───────────────────────── fences and grounds (Castor) ─────────────────────────

function style(id: string, kind: 'fence' | 'ground', name: string, pattern: string, colors: Hex[], rarity: 1 | 2, price: number, minLevel: number): ItemDef {
  const known = kind === 'fence' ? FENCE_PATTERNS : GROUND_PATTERNS;
  if (!known.includes(pattern)) throw new Error(`${id}: unknown ${kind} pattern ${pattern}`);
  return { id, kind, name, rarity, price, minLevel, sources: ['shop'], style: { pattern, colors } };
}

export const FENCES: ItemDef[] = [
  style('fe_rosa', 'fence', 'Cerquita Rosa', 'picket', [X.bubblegum, P.rose], 1, 60, 1),
  style('fe_seto', 'fence', 'Seto con Florecitas', 'hedge', [P.leaf, P.rose], 1, 80, 3),
  style('fe_bambu', 'fence', 'Cerca de Bambú', 'bamboo', ['#C9D88A', X.tan], 1, 90, 6),
  style('fe_piedra', 'fence', 'Murito de Piedra', 'stone', [X.stone, P.leaf], 2, 120, 6),
  style('fe_lapices', 'fence', 'Cerca de Lápices', 'pencils', [P.coral, P.lemon, P.sky], 2, 140, 9),
  style('fe_rosas', 'fence', 'Enrejado de Rosas', 'trellis', [P.cloud, P.moss, P.rose], 2, 160, 12),
  style('fe_luces', 'fence', 'Cerca con Lucecitas', 'lights', [X.tan, P.lemon], 2, 180, 15),
];

export const GROUNDS: ItemDef[] = [
  style('gr_margaritas', 'ground', 'Pradera de Margaritas', 'meadow', ['#A9DE93', P.cloud, P.lemon], 1, 70, 1),
  style('gr_trebol', 'ground', 'Tréboles', 'clover', ['#8ED6A0', P.moss], 1, 70, 3),
  style('gr_arena', 'ground', 'Arena con Conchitas', 'sand', [P.sand, P.vanilla, P.rose], 1, 80, 3),
  style('gr_tarima', 'ground', 'Tarima de Madera', 'deck', [X.tan, X.chestnut], 1, 90, 6),
  style('gr_piedritas', 'ground', 'Piedritas de Río', 'pebbles', [X.stone, X.slate, P.cream], 2, 120, 6),
  style('gr_lajas', 'ground', 'Lajas con Pasto', 'flagstone', [X.stone, P.leaf], 2, 140, 9),
  style('gr_hojas', 'ground', 'Hojas de Otoño', 'leaves', ['#E9C27C', P.coral, X.tangerine], 2, 130, 9),
  style('gr_petalos', 'ground', 'Pasto con Pétalos', 'meadow', ['#A9DE93', X.bubblegum, P.rose], 2, 130, 12),
  style('gr_luna', 'ground', 'Pasto de Luna', 'stardust', [X.plum, P.lilac, P.lemon], 2, 170, 15),
];

/** Every fence and ground. */
export const GARDEN_STYLES: ItemDef[] = [...FENCES, ...GROUNDS];
