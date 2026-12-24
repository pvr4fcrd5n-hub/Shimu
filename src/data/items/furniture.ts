/**
 * Muebles, Papel tapiz and Piso: the furniture catalog for the inside of the casita
 * (docs/GAME_DESIGN.md §8b). Every piece uses a shape from FURNITURE_MODELS (src/data/modelKit.ts)
 * and copies its kind, footprint, top, glow and seat; variety comes from colours.
 *
 * Ids are forever (they are saved in profiles and rooms): the plain version of a shape keeps the
 * shape's id, colour variants add a suffix. Never reuse an id for a different piece.
 *
 * Sources: most pieces are sold by Tito (price inside CONFIG.prices.furniture for their rarity,
 * `minLevel` one of the shop tiers) and are also in the gift-box pool. Legendario pieces come only
 * from boxes; the pieces of shop tiers 15 and 20 are sold only (a box never gives them early). The five starter pieces are owned from the start and can be bought again. Fiesta pieces
 * are sold only in the fiesta season. Wallpapers and floors are sold by Castor.
 */
import type { Hex, ItemDef, ItemId, ItemSource, Rarity } from '../../core/types';
import { FURNITURE_MODELS, FLOOR_PATTERNS, WALL_PATTERNS, type FurnitureModel } from '../modelKit';
import { P, X } from '../palette';

export const FURNITURE_SEASON = { from: '12-16', to: '01-06' } as const;

const SHAPES = new Map<string, FurnitureModel>(FURNITURE_MODELS.map(m => [m.id, m]));

interface Opts {
  /** Sold by Tito: [price, minLevel]. Absent = not sold (Legendario). */
  shop?: [number, number];
  /** Overrides the default sources (['shop', 'box'] when sold, else ['box']). */
  sources?: ItemSource[];
  desc?: string;
  fiesta?: boolean;
}

export function fu(id: string, shape: string, name: string, colors: Hex[], rarity: Rarity, opts: Opts = {}): ItemDef {
  const m = SHAPES.get(shape);
  if (!m) throw new Error(`furniture ${id}: unknown shape ${shape}`);
  if (colors.length !== m.colors.length) throw new Error(`furniture ${id}: ${m.colors.length} colours expected`);
  const sources: ItemSource[] = opts.sources ?? (opts.shop ? ['shop', 'box'] : ['box']);
  const def: ItemDef = {
    id,
    kind: 'furniture',
    name,
    rarity,
    sources,
    model: shape,
    furniture: {
      model: shape, kind: m.kind, w: m.w, d: m.d, colors,
      ...(m.top !== undefined ? { top: m.top } : {}),
      ...(m.glow ? { glow: true } : {}),
      ...(m.seat ? { seat: true } : {}),
    },
  };
  if (opts.desc) def.desc = opts.desc;
  if (opts.shop) { def.price = opts.shop[0]; def.minLevel = opts.shop[1]; }
  if (opts.fiesta) def.season = { ...FURNITURE_SEASON };
  return def;
}

const STARTER_SRC: ItemSource[] = ['starter', 'shop'];
const FIESTA_SRC: ItemSource[] = ['shop'];
/** Pieces of shop tiers 15 and 20: bought at their level, never found in a box before it. */
const HIGH_SRC: ItemSource[] = ['shop'];

// ───────────────────────── the five starter pieces (also sold, for a second copy) ─────────────────────────

const STARTER_PIECES: ItemDef[] = [
  fu('fu_bed', 'fu_bed', 'Cama Calientita', [X.chestnut, P.sky, P.cream], 1,
    { shop: [40, 1], sources: STARTER_SRC, desc: 'Tu primera cama: huele a sol.' }),
  fu('fu_rug_round', 'fu_rug_round', 'Tapete Redondo', [P.peach, P.cream], 1, { shop: [30, 1], sources: STARTER_SRC }),
  fu('fu_table', 'fu_table', 'Mesita de Casa', [X.tan, P.cream], 1, { shop: [30, 1], sources: STARTER_SRC }),
  fu('fu_lamp_floor', 'fu_lamp_floor', 'Lámpara de Pie', [X.tan, P.vanilla], 1, { shop: [35, 1], sources: STARTER_SRC }),
  fu('fu_plant', 'fu_plant', 'Plantita Feliz', [X.tangerine, P.leaf], 1, { shop: [20, 1], sources: STARTER_SRC }),
];

// ───────────────────────── the six furniture sets (Colecciones) ─────────────────────────

/** Furniture sets: collection id → pieces. Registered in src/data/collections.ts. */
export const FURNITURE_SETS: Record<string, ItemDef[]> = {
  // Cloud white, sky blue and lilac.
  col_room_nubes: [
    fu('fu_bed_cloud', 'fu_bed_cloud', 'Cama Nube', [P.sky, P.lilac, P.cloud], 3,
      { shop: [240, 6], desc: 'Para soñar entre nubes.' }),
    fu('fu_rug_cloud', 'fu_rug_cloud', 'Tapete Nube', [P.cloud, P.sky], 2, { shop: [110, 6] }),
    fu('fu_lamp_moon', 'fu_lamp_moon', 'Lámpara Luna', [P.lilac, P.vanilla], 2, { shop: [110, 3] }),
    fu('fu_mobile', 'fu_mobile', 'Móvil de Nubes', [P.cloud, P.lemon], 3, { shop: [190, 6] }),
    fu('fu_armchair_nube', 'fu_armchair', 'Sillón Nube', [P.cloud, P.sky, P.lilac], 2, { shop: [150, 6] }),
  ],
  // Sea blues, sand and coral.
  col_room_marino: [
    fu('fu_bed_shell', 'fu_bed_shell', 'Cama Concha', [P.peach, X.seafoam, P.cream], 4,
      { desc: 'Duerme como una perla.' }),
    fu('fu_rug_wave', 'fu_rug_wave', 'Tapete Ola', [P.aqua, P.cloud], 2, { shop: [95, 3] }),
    fu('fu_fishbowl', 'fu_fishbowl', 'Pecera con Pececito', [P.sky, X.tangerine, P.sand], 2, { shop: [100, 3] }),
    fu('fu_treasure_chest', 'fu_treasure_chest', 'Cofre del Tesoro', [P.cocoa, X.gold, P.lemon], 3, { shop: [220, 9] }),
    fu('fu_poster_boat', 'fu_poster_boat', 'Póster del Barquito', [P.sky, P.coral, P.sand], 1, { shop: [35, 1] }),
    fu('fu_hammock', 'fu_hammock', 'Hamaca de Playa', [X.chestnut, P.aqua, P.sand], 2, { shop: [120, 3] }),
  ],
  // Mushrooms, logs and leaves.
  col_room_bosque: [
    fu('fu_log_table', 'fu_log_table', 'Mesa de Tronco', [P.cocoa, P.sand], 2, { shop: [100, 6] }),
    fu('fu_mushroom_stool', 'fu_mushroom_stool', 'Banquito Hongo', [X.cherry, P.cream, P.vanilla], 1, { shop: [45, 3] }),
    fu('fu_lamp_mushroom', 'fu_lamp_mushroom', 'Lámpara Honguito', [X.cherry, P.cream, P.vanilla], 2, { shop: [90, 3] }),
    fu('fu_rug_leaf', 'fu_rug_leaf', 'Tapete Hoja', [P.leaf, P.mint], 1, { shop: [45, 3] }),
    fu('fu_plant_big', 'fu_plant_big', 'Planta Grandota', [P.sand, P.moss], 1, { shop: [60, 3] }),
    fu('fu_tree_pot', 'fu_tree_pot', 'Arbolito de Maceta', [P.sand, P.leaf, P.cocoa], 2, { shop: [95, 3] }),
  ],
  // Night blue and star yellow.
  col_room_estelar: [
    fu('fu_telescope', 'fu_telescope', 'Telescopio', [X.night, P.honey, P.sky], 4,
      { desc: 'Para saludar a las estrellas.' }),
    fu('fu_lamp_star', 'fu_lamp_star', 'Lámpara Estrella', [X.night, P.lemon], 2, { shop: [100, 3] }),
    fu('fu_rug_star', 'fu_rug_star', 'Tapete Estrella', [X.night, P.lemon], 2, { shop: [100, 6] }),
    fu('fu_wall_stars', 'fu_wall_stars', 'Estrellas que Brillan', [P.lemon, P.cloud], 3, { shop: [200, 9] }),
    fu('fu_star_jar', 'fu_star_jar', 'Frasco de Estrellas', [P.sky, P.lemon], 3,
      { shop: [190, 9], desc: 'Guarda la luz de muchas noches.' }),
    fu('fu_poster_star', 'fu_poster_star', 'Póster Estrellita', [X.night, P.lemon, P.cream], 1, { shop: [35, 1] }),
  ],
  // Bright primary toys.
  col_room_juegos: [
    fu('fu_tent', 'fu_tent', 'Casita de Cobijas', [P.lilac, P.cream, P.lemon], 3,
      { shop: [260, 9], desc: 'Un fuerte secreto para leer cuentos.' }),
    fu('fu_toy_chest', 'fu_toy_chest', 'Baúl de Juguetes', [P.sky, P.lemon, P.honey], 2, { shop: [90, 3] }),
    fu('fu_rocking_horse', 'fu_rocking_horse', 'Caballito Mecedor', [P.cream, P.honey, P.coral], 4),
    fu('fu_train', 'fu_train', 'Trenecito de Madera', [X.cherry, X.denim, P.lemon], 2, { shop: [100, 3] }),
    fu('fu_blocks', 'fu_blocks', 'Cubos de Colores', [X.cherry, P.sky, P.lemon], 1, { shop: [25, 1] }),
    fu('fu_teddy', 'fu_teddy', 'Osito Abrazos', [X.chestnut, P.sand, P.sky], 1, { shop: [40, 1] }),
  ],
  // Capitán Brisa's ten treasures: one for each level of Mapas del tesoro (CONFIG.maps.treasures), never sold.
  col_room_capitan: [
    fu('fu_cap_coin', 'fu_cap_coin', 'Moneda Gigante', [X.gold, X.chestnut], 2, { sources: ['friend'], desc: 'El primer tesoro del Capitán Brisa. ¡Tiene una patita!' }),
    fu('fu_cap_spyglass', 'fu_cap_spyglass', 'Catalejo del Capitán', [P.honey, '#E86A5E', P.cocoa], 2, { sources: ['friend'], desc: 'Con él, el capitán encuentra las islas.' }),
    fu('fu_cap_compass', 'fu_cap_compass', 'Brújula del Capitán', [P.honey, P.cream, '#E8574F'], 2, { sources: ['friend'], desc: 'Su aguja siempre busca el norte.' }),
    fu('fu_cap_bottle', 'fu_cap_bottle', 'Barco en Botella', ['#C9764F', P.cream, '#5FC3D6'], 2, { sources: ['friend'], desc: '¿Cómo entró el barquito? ¡Nadie lo sabe!' }),
    fu('fu_cap_globe', 'fu_cap_globe', 'Mapamundi Viajero', ['#BFE3DC', '#E9B872', '#A8704A'], 3, { sources: ['friend'], desc: 'Un globito le da la vuelta al mundo.' }),
    fu('fu_cap_music', 'fu_cap_music', 'Almeja Musical', ['#F58AB0', '#FFE3EC', '#7FC4D8'], 3, { sources: ['friend'], desc: 'Dos pececitos bailan alrededor de una perla.' }),
    fu('fu_cap_hourglass', 'fu_cap_hourglass', 'Reloj de Arena Rosa', ['#A8704A', '#F58AB0'], 3, { sources: ['friend'], desc: 'Su arena nunca se acaba.' }),
    fu('fu_cap_crown', 'fu_cap_crown', 'Corona de Coral', ['#FF7F72', '#8E7BEA'], 3, { sources: ['friend'], desc: 'La hizo el mar, ramita por ramita.' }),
    fu('fu_cap_lantern', 'fu_cap_lantern', 'Farol del Mar', [P.honey, '#8CEBE0', '#6F87B8'], 3, { sources: ['friend'], desc: 'Adentro nada una medusa de luz.' }),
    fu('fu_cap_chest', 'fu_cap_chest', 'Gran Cofre del Capitán', ['#FFD75E', '#F58AB0'], 3, { sources: ['friend'], desc: 'El último tesoro, y el más brillante de todos.' }),
  ],
  // Fiesta pieces (Dec 16 – Jan 6), sold only in season.
  col_room_posada: [
    fu('fu_fiesta_tree', 'fu_fiesta_tree', 'Arbolito de Posada', [P.moss, X.cherry, X.gold], 3,
      { shop: [280, 1], sources: FIESTA_SRC, fiesta: true, desc: 'Brilla todas las noches de fiesta.' }),
    fu('fu_gifts', 'fu_gifts', 'Regalitos', [X.cherry, X.gold, P.mint], 1, { shop: [45, 1], sources: FIESTA_SRC, fiesta: true }),
    fu('fu_nochebuena', 'fu_nochebuena', 'Nochebuena', [X.tan, X.cherry, P.moss], 1, { shop: [35, 1], sources: FIESTA_SRC, fiesta: true }),
    fu('fu_pinata', 'fu_pinata', 'Piñata de Estrella', [X.rosaMexicano, P.lemon, P.aqua], 2,
      { shop: [120, 1], sources: FIESTA_SRC, fiesta: true }),
    fu('fu_wreath', 'fu_wreath', 'Corona de Posada', [P.moss, X.cherry, X.gold], 2, { shop: [90, 1], sources: FIESTA_SRC, fiesta: true }),
    fu('fu_lantern_paper', 'fu_lantern_paper', 'Farolito de Posada', [X.rosaMexicano, P.lemon], 1,
      { shop: [40, 1], sources: FIESTA_SRC, fiesta: true }),
  ],
};

for (const [col, pieces] of Object.entries(FURNITURE_SETS)) for (const p of pieces) p.furniture!.collection = col;

// ───────────────────────── everything else ─────────────────────────

const MORE: ItemDef[] = [
  // beds
  fu('fu_bed_rosa', 'fu_bed', 'Cama Fresita', [P.sand, P.rose, P.cream], 1, { shop: [55, 1] }),
  fu('fu_bed_menta', 'fu_bed', 'Cama Menta', [X.tan, P.mint, P.cream], 1, { shop: [55, 3] }),
  fu('fu_bed_canopy', 'fu_bed_canopy', 'Cama con Dosel', [P.cream, P.rose, P.lilac], 3, { shop: [280, 9] }),
  fu('fu_bed_canopy_luna', 'fu_bed_canopy', 'Cama Dosel de Luna', [X.night, P.lilac, P.lemon], 4,
    { desc: 'Cortinas de noche y una cobija de luna.' }),
  // tables
  fu('fu_table_azul', 'fu_table', 'Mesita Azul Cielo', [P.cream, P.sky], 1, { shop: [35, 1] }),
  fu('fu_table_round', 'fu_table_round', 'Mesa Redonda', [X.chestnut, P.vanilla], 1, { shop: [45, 3] }),
  fu('fu_desk', 'fu_desk', 'Escritorio de Tareas', [X.tan, P.sky, P.honey], 2,
    { shop: [110, 3], desc: 'Para hacer la tarea con calma.' }),
  fu('fu_tea_table', 'fu_tea_table', 'Mesita de Té', [P.cream, P.rose], 2, { shop: [90, 3] }),
  fu('fu_nightstand', 'fu_nightstand', 'Buró Chiquito', [X.tan, P.mint], 1, { shop: [30, 1] }),
  // seats
  fu('fu_chair', 'fu_chair', 'Silla de Madera', [X.chestnut, P.coral], 1, { shop: [25, 1] }),
  fu('fu_chair_azul', 'fu_chair', 'Silla Azulita', [P.cream, X.denim], 1, { shop: [30, 1] }),
  fu('fu_pouf', 'fu_pouf', 'Puf Durazno', [P.peach, P.cream], 1, { shop: [25, 1] }),
  fu('fu_pouf_lila', 'fu_pouf', 'Puf Lavanda', [P.lilac, P.cream], 1, { shop: [25, 1] }),
  fu('fu_armchair', 'fu_armchair', 'Sillón Mullido', [P.coral, P.cream, X.chestnut], 2, { shop: [130, 3] }),
  fu('fu_armchair_hoja', 'fu_armchair', 'Sillón Hoja', [P.moss, P.vanilla, P.cocoa], 2, { shop: [130, 6] }),
  fu('fu_sofa', 'fu_sofa', 'Sofá Apapachador', [X.denim, P.cream, X.chestnut], 2, { shop: [150, 3] }),
  fu('fu_sofa_rosa', 'fu_sofa', 'Sofá Algodón de Azúcar', [X.bubblegum, P.cloud, P.sand], 3, { shop: [200, 6] }),
  fu('fu_sofa_miel', 'fu_sofa', 'Sofá Miel', [P.honey, P.cream, P.cocoa], 2, { shop: [160, 9] }),
  fu('fu_beanbag', 'fu_beanbag', 'Puf Gigante', [P.aqua], 1, { shop: [70, 3] }),
  fu('fu_rocker', 'fu_rocker', 'Mecedora Arrullo', [X.chestnut, P.rose], 3, { shop: [190, 9] }),
  fu('fu_cushion', 'fu_cushion', 'Cojín de Piso', [P.rose, P.cream], 1, { shop: [20, 1] }),
  fu('fu_cushion_ola', 'fu_cushion', 'Cojín Ola', [P.sky, P.cloud], 1, { shop: [20, 1] }),
  // storage
  fu('fu_bookshelf', 'fu_bookshelf', 'Librero de Cuentos', [X.tan, X.cherry, P.sky], 2, { shop: [100, 3] }),
  fu('fu_bookshelf_pastel', 'fu_bookshelf', 'Librero Pastel', [P.cream, P.rose, P.mint], 2, { shop: [110, 6] }),
  fu('fu_bookshelf_noche', 'fu_bookshelf', 'Librero de Noche', [X.night, P.lemon, P.lilac], 3, { shop: [180, 12] }),
  fu('fu_dresser', 'fu_dresser', 'Cómoda de Cajones', [X.tan, P.cream, P.honey], 1, { shop: [60, 1] }),
  fu('fu_dresser_rosa', 'fu_dresser', 'Cómoda Rosita', [P.rose, P.cream, P.lemon], 1, { shop: [65, 3] }),
  fu('fu_dresser_marinera', 'fu_dresser', 'Cómoda Marinera', [X.denim, P.cloud, P.lemon], 2, { shop: [85, 6] }),
  fu('fu_wardrobe', 'fu_wardrobe', 'Ropero de Corazones', [P.cream, P.rose, P.honey], 3, { shop: [210, 9] }),
  fu('fu_cube_shelf', 'fu_cube_shelf', 'Repisa de Cubos', [P.cream, P.mint], 1, { shop: [55, 1] }),
  // lamps
  fu('fu_lamp_floor_tulipan', 'fu_lamp_floor', 'Lámpara Tulipán', [P.cream, P.rose], 1, { shop: [40, 3] }),
  fu('fu_lamp_table', 'fu_lamp_table', 'Lamparita de Buró', [P.honey, P.cream], 1, { shop: [30, 1] }),
  fu('fu_lamp_table_azul', 'fu_lamp_table', 'Lamparita Azul', [P.sky, P.cloud], 1, { shop: [30, 3] }),
  fu('fu_lamp_geode', 'fu_lamp_geode', 'Lámpara Geoda', ['#C98F62', '#8A62DC'], 3, { sources: ['collection'], desc: 'Por fuera, una piedra. Por dentro, una noche llena de luz.' }),
  fu('fu_lamp_star_rosa', 'fu_lamp_star', 'Lámpara Estrella Rosa', [P.rose, P.lemon], 2, { shop: [100, 6] }),
  fu('fu_lamp_moon_miel', 'fu_lamp_moon', 'Lámpara Luna de Miel', [P.cocoa, P.honey], 3, { shop: [180, 9] }),
  // plants
  fu('fu_plant_azul', 'fu_plant', 'Plantita de Maceta Azul', [P.sky, P.moss], 1, { shop: [20, 1] }),
  fu('fu_plant_big_rosa', 'fu_plant_big', 'Planta de Maceta Rosa', [P.rose, P.leaf], 1, { shop: [60, 6] }),
  fu('fu_cactus', 'fu_cactus', 'Cactus Contento', [X.tangerine, P.leaf, P.rose], 1, { shop: [30, 1] }),
  fu('fu_vase', 'fu_vase', 'Florero de Margaritas', [P.sky, P.cloud, P.lemon], 1, { shop: [35, 1] }),
  fu('fu_vase_rosas', 'fu_vase', 'Florero de Rosas', [P.cream, P.rose, P.berry], 2, { shop: [85, 6] }),
  fu('fu_tree_pot_naranjo', 'fu_tree_pot', 'Naranjito de Maceta', [P.cream, P.moss, P.cocoa], 3, { shop: [200, 12] }),
  fu('fu_plant_hang', 'fu_plant_hang', 'Planta Colgante', [P.coral, P.leaf], 1, { shop: [40, 3] }),
  fu('fu_plant_hang_helecho', 'fu_plant_hang', 'Helecho Colgante', [P.cream, P.moss], 1, { shop: [45, 6] }),
  // rugs
  fu('fu_rug_round_lago', 'fu_rug_round', 'Tapete Lago', [P.sky, P.cloud], 1, { shop: [35, 1] }),
  fu('fu_rug_rect', 'fu_rug_rect', 'Tapete de Rayas', [P.cream, P.coral], 1, { shop: [50, 1] }),
  fu('fu_rug_rect_verde', 'fu_rug_rect', 'Tapete de Rayas Verdes', [P.vanilla, P.leaf], 1, { shop: [55, 6] }),
  fu('fu_rug_rect_sarape', 'fu_rug_rect', 'Tapete Sarape', [X.rosaMexicano, P.lemon], 3, { shop: [190, 12] }),
  fu('fu_rug_star_rosa', 'fu_rug_star', 'Tapete Estrella Rosa', [P.rose, P.lemon], 1, { shop: [55, 3] }),
  fu('fu_rug_heart', 'fu_rug_heart', 'Tapete Corazón', [P.rose, P.cloud], 1, { shop: [50, 1] }),
  fu('fu_rug_heart_lila', 'fu_rug_heart', 'Tapete Corazón Lila', [P.lilac, P.rose], 2, { shop: [80, 3] }),
  fu('fu_rug_flower', 'fu_rug_flower', 'Tapete Girasol', [P.lemon, P.honey], 1, { shop: [45, 3] }),
  fu('fu_rug_flower_cerezo', 'fu_rug_flower', 'Tapete Flor de Cerezo', [X.bubblegum, P.lemon], 2, { shop: [85, 6] }),
  fu('fu_doormat', 'fu_doormat', 'Tapetito de Bienvenida', [P.sand, P.rose], 1, { shop: [20, 1] }),
  // on the wall
  fu('fu_clock', 'fu_clock', 'Reloj de Pared', [P.honey, P.cream, P.ink], 1, { shop: [40, 1] }),
  fu('fu_poster_rainbow', 'fu_poster_rainbow', 'Póster Arcoíris', [P.sky, P.cloud, P.honey], 1, { shop: [35, 1] }),
  fu('fu_poster_rainbow_lila', 'fu_poster_rainbow', 'Póster Arcoíris Lila', [P.lilac, P.cloud, P.cream], 1, { shop: [40, 3] }),
  fu('fu_poster_boat_atardecer', 'fu_poster_boat', 'Póster Barquito al Atardecer', [P.peach, P.teal, P.cream], 2, { shop: [80, 6] }),
  fu('fu_frame', 'fu_frame', 'Cuadrito de Cerros', [X.chestnut, P.sky, P.leaf], 1, { shop: [30, 1] }),
  fu('fu_frame_atardecer', 'fu_frame', 'Cuadrito de Atardecer', [P.honey, P.peach, P.violet], 1, { shop: [35, 3] }),
  fu('fu_shelf_wall', 'fu_shelf_wall', 'Repisa de Pared', [X.tan, P.leaf, P.coral], 1, { shop: [40, 3] }),
  fu('fu_flags', 'fu_flags', 'Banderines de Papel Picado', [P.cream, X.rosaMexicano, P.aqua], 2, { shop: [90, 3] }),
  fu('fu_lights', 'fu_lights', 'Serie de Lucecitas', [P.moss, P.lemon, P.rose], 2, { shop: [120, 6] }),
  fu('fu_lights_arcoiris', 'fu_lights', 'Lucecitas Arcoíris', [P.lilac, P.lemon, P.aqua], 4,
    { desc: 'Cada foquito brilla de un color.' }),
  fu('fu_mirror', 'fu_mirror', 'Espejo Ovalado', [P.honey, P.sky], 1, { shop: [50, 3] }),
  fu('fu_wall_stars_rosa', 'fu_wall_stars', 'Estrellas de Algodón', [P.rose, P.lilac], 2, { shop: [140, 9] }),
  fu('fu_kite', 'fu_kite', 'Papalote de Pared', [P.coral, P.cream, P.sky], 2, { shop: [85, 3] }),
  fu('fu_mobile_estrellas', 'fu_mobile', 'Móvil de Estrellas', [P.lilac, P.lemon], 2, { shop: [100, 6] }),
  // toys and little things
  fu('fu_plush_star', 'fu_plush_star', 'Peluche Estrellita', [P.lemon, P.rose], 2, { shop: [85, 3] }),
  fu('fu_globe', 'fu_globe', 'Globo Terráqueo', [P.sky, P.leaf, X.gold], 3,
    { shop: [190, 9], desc: 'El mundo entero en tu mesa.' }),
  fu('fu_books', 'fu_books', 'Pila de Libros', [X.cherry, P.sky, P.lemon], 1, { shop: [25, 1] }),
  fu('fu_tea_set', 'fu_tea_set', 'Juego de Té', [P.cream, P.rose], 2, { shop: [90, 3] }),
  fu('fu_radio', 'fu_radio', 'Radio Cantarina', [P.mint, P.cream, P.coral], 2, { shop: [95, 6] }),
  fu('fu_ball', 'fu_ball', 'Pelota Brincona', [P.coral, P.cloud], 1, { shop: [20, 1] }),
  fu('fu_music_box', 'fu_music_box', 'Cajita de Música', [P.lilac, P.lemon], 3,
    { shop: [210, 9], desc: 'Toca una canción de cuna.' }),
  fu('fu_piggy', 'fu_piggy', 'Alcancía Concha', [P.rose, P.cream], 2, { shop: [80, 3] }),
  fu('fu_trophy', 'fu_trophy', 'Trofeo Estrella', [X.gold, P.lemon], 3,
    { shop: [250, 12], desc: 'Para quien nunca se rinde.' }),
  fu('fu_easel', 'fu_easel', 'Caballete de Arte', [X.tan, P.cloud, P.rose], 2, { shop: [100, 6] }),
  fu('fu_piano', 'fu_piano', 'Pianito Vertical', [X.chestnut, P.cream], 4, { desc: 'Suena bonito aunque sea chiquito.' }),
  fu('fu_snow_globe', 'fu_snow_globe', 'Esfera de Nieve', [X.cherry, P.sky], 3, { shop: [180, 1], sources: FIESTA_SRC, fiesta: true }),
  // ── Mora's prizes: a page of her recipe book brewed (never sold, never in a box) ──
  fu('fu_cauldron', 'fu_cauldron', 'Caldero Burbujeante', ['#5B4A86', '#8CE0B0', '#F6FF9E'], 3, { sources: ['friend'], desc: 'Regalo de Mora. Hace blup, blup, blup.' }),
  fu('fu_potions', 'fu_potions', 'Repisa de Pociones', [X.chestnut, '#8E7BEA', '#8CE0B0'], 3, { sources: ['friend'], desc: 'Los frascos brillan cuando se hace de noche.' }),
  // ── Tula's prize: every story of "Cuentos de la isla" read ──
  fu('fu_book_lamp', 'fu_book_lamp', 'Lámpara de Cuentos', ['#7C62C8', '#FFE9A0'], 4, { sources: ['friend'], desc: 'Regalo de Tula. Ábrela de noche: sale la luna.' }),
  // ── and the six Cuentos de Lunaria ──
  // El secreto del Faro: only the story gives them
  fu('fu_farol_rojo', 'fu_farol', 'Farolito rojo', ['#F3E3C8', '#F2636B'], 3, { sources: ['quest'], desc: 'Con la luz de Rojo. En inglés: red.' }),
  fu('fu_farol_naranja', 'fu_farol', 'Farolito naranja', ['#F3E3C8', '#FF9A4D'], 3, { sources: ['quest'], desc: 'Con la luz de Naranja. En inglés: orange.' }),
  fu('fu_farol_amarillo', 'fu_farol', 'Farolito amarillo', ['#F3E3C8', '#FFD54A'], 3, { sources: ['quest'], desc: 'Con la luz de Amarillo. En inglés: yellow.' }),
  fu('fu_farol_verde', 'fu_farol', 'Farolito verde', ['#F3E3C8', '#7BCB6B'], 3, { sources: ['quest'], desc: 'Con la luz de Verde. En inglés: green.' }),
  fu('fu_farol_azul', 'fu_farol', 'Farolito azul', ['#F3E3C8', '#4FA8E8'], 3, { sources: ['quest'], desc: 'Con la luz de Azul. En inglés: blue.' }),
  fu('fu_farol_anil', 'fu_farol', 'Farolito añil', ['#F3E3C8', '#5560C8'], 3, { sources: ['quest'], desc: 'Con la luz de Añil. En inglés: indigo.' }),
  fu('fu_farol_violeta', 'fu_farol', 'Farolito violeta', ['#F3E3C8', '#A673E0'], 3, { sources: ['quest'], desc: 'Con la luz de Violeta. En inglés: violet.' }),
  fu('fu_farol_ultra', 'fu_farol_ultra', 'Farolito secreto', ['#F3E3C8', '#E6DDFF', '#7A5CFF'], 3, { sources: ['quest'], desc: 'Con la luz de Ultravioleta. De noche enseña su dibujo. En inglés: ultraviolet.' }),
  fu('fu_camp_lamp', 'fu_camp_lamp', 'Lámpara Dormilona', ['#FFB26B', '#8E7BD0', '#FFF0D6'], 3, { sources: ['quest'], desc: 'La lámpara que ronca.' }),
  fu('fu_camp_faro', 'fu_camp_faro', 'Farito con Niebla', ['#FFF6E4', '#F08FB4', '#E6EEFC'], 4, { sources: ['quest'], desc: 'Su luz se ve porque hay niebla. ¡Gracias, Bruma!' }),
  fu('fu_moon_mirror', 'fu_moon_mirror', 'Espejo de Luna', ['#D9DAF0', '#8FB4EC'], 4, { sources: ['friend'], desc: 'A veces el cristal ondula. ¿Lo viste?' }),
  // ── and the eight Cuentos en inglés, with Miss Robin ──
  fu('fu_reading_nest', 'fu_reading_nest', 'Nido para Leer', ['#D9A86C', '#8CCBEE', '#FFB3CF'], 4, { sources: ['friend'], desc: 'Regalo de Miss Robin. Siéntate, prende la flor y lee otro.' }),
  // ── the prize of the Cine Luciérnaga: every film of the ticket seen ──
  fu('fu_projector', 'fu_projector', 'Proyector de Luciérnagas', ['#8E7FD2', '#FFE8A3'], 3, { sources: ['friend'], desc: 'Premio del Cine Luciérnaga. Llena tu piso de estrellas.' }),
  // ── Las doce uvas: the prize of the third day ──
  fu('fu_moon_clock', 'fu_moon_clock', 'Reloj de la Luna', ['#8E7FD2', '#FFF1C9', '#F7C85B'], 4, { sources: ['event'], desc: 'Sus manecillas marcan la hora de verdad.' }),
  // ── La Rosca de Reyes: the three little dolls that hide in it ──
  fu('fu_rosca_doll_sol', 'fu_rosca_doll', 'Muñequito Sol', ['#FFD86B', '#FF9F45', '#FFC93C'], 4, { sources: ['event'], desc: 'Te salió en la rosca. ¡Tú invitas los tamales!' }),
  fu('fu_rosca_doll_luna', 'fu_rosca_doll', 'Muñequito Luna', ['#A9B8FF', '#7C82E0', '#E8ECFF'], 4, { sources: ['event'], desc: 'Estaba bien escondido en la rosca, dormido como la luna.' }),
  fu('fu_rosca_doll_estrella', 'fu_rosca_doll', 'Muñequito Estrella', ['#FFB0CB', '#EE6F9C', '#FFE07A'], 4, { sources: ['event'], desc: 'El último de los tres. ¡Ya tienes a todos!' }),
  // ── a present from Migaja, the mouse of the tiny door (Secretos) ──
  fu('fu_mouse_chair', 'fu_mouse_chair', 'Sillita de Migaja', [X.tan, P.berry, P.lemon], 3, { sources: ['friend'], desc: 'Un carrete de hilo con cojín. Aquí se sienta un ratón muy educado.' }),
  // ── shop tier 15: the aquarium and a sea-at-night look (sold only) ──
  fu('fu_aquarium', 'fu_aquarium', 'Acuario de Arrecife', [P.cream, P.aqua, X.tangerine], 3,
    { shop: [300, 15], sources: HIGH_SRC, desc: 'Tres pececitos que nadan todo el día.' }),
  fu('fu_wardrobe_medianoche', 'fu_wardrobe', 'Ropero de Medianoche', [X.night, P.lilac, P.lemon], 3, { shop: [240, 15], sources: HIGH_SRC }),
  fu('fu_sofa_espuma', 'fu_sofa', 'Sofá Espuma de Mar', [X.seafoam, P.cloud, P.lilac], 3, { shop: [220, 15], sources: HIGH_SRC }),
  fu('fu_lamp_floor_aurora', 'fu_lamp_floor', 'Lámpara de Aurora', [X.night, X.seafoam], 2, { shop: [150, 15], sources: HIGH_SRC }),
  fu('fu_rug_cloud_aurora', 'fu_rug_cloud', 'Tapete Aurora', [X.seafoam, P.lilac], 2, { shop: [140, 15], sources: HIGH_SRC }),
  // ── shop tier 20: the carousel and a day at the fair (sold only) ──
  fu('fu_carousel', 'fu_carousel', 'Carrusel de Feria', [P.rose, P.sky, P.lemon], 3,
    { shop: [320, 20], sources: HIGH_SRC, desc: 'Da vueltas y vueltas, como en la feria.' }),
  fu('fu_tent_feria', 'fu_tent', 'Carpa de Feria', [X.rosaMexicano, P.lemon, P.aqua], 3, { shop: [300, 20], sources: HIGH_SRC }),
  fu('fu_lights_feria', 'fu_lights', 'Lucecitas de Feria', [X.rosaMexicano, P.lemon, P.aqua], 3, { shop: [220, 20], sources: HIGH_SRC }),
  fu('fu_toy_chest_feria', 'fu_toy_chest', 'Baúl de Feria', [X.rosaMexicano, P.lemon, P.aqua], 2, { shop: [150, 20], sources: HIGH_SRC }),
  fu('fu_rug_round_feria', 'fu_rug_round', 'Tapete de Feria', [X.rosaMexicano, P.lemon], 2, { shop: [130, 20], sources: HIGH_SRC }),
];

/** Every furniture item, starter pieces first. */
export const FURNITURE: ItemDef[] = [...STARTER_PIECES, ...Object.values(FURNITURE_SETS).flat(), ...MORE];

/** The five pieces every new profile owns and finds already placed. */
export const STARTER_FURNITURE: ItemId[] = STARTER_PIECES.map(p => p.id);

/**
 * The welcoming starter arrangement in the 8×8 room (checked piece by piece with canPlace in the
 * tests): the bed in the back corner, the floor lamp beside it, the round rug in the middle, the
 * little table against the window wall with the plant on top of it.
 */
export const STARTER_ROOM: { item: ItemId; x: number; z: number; rot: 0 | 1 | 2 | 3; wall?: 0 | 1 }[] = [
  { item: 'fu_bed', x: 0, z: 0, rot: 0 },
  { item: 'fu_lamp_floor', x: 2, z: 0, rot: 0 },
  { item: 'fu_rug_round', x: 3, z: 3, rot: 0 },
  { item: 'fu_table', x: 6, z: 0, rot: 0 },
  { item: 'fu_plant', x: 6, z: 0, rot: 0 },
];

// ───────────────────────── Papel tapiz and Piso (Castor) ─────────────────────────

export function style(id: string, kind: 'wall' | 'floor', name: string, pattern: string, colors: Hex[], rarity: 1 | 2, price: number, minLevel: number): ItemDef {
  const known = kind === 'wall' ? WALL_PATTERNS : FLOOR_PATTERNS;
  if (!known.includes(pattern)) throw new Error(`${id}: unknown ${kind} pattern ${pattern}`);
  return { id, kind, name, rarity, price, minLevel, sources: ['shop'], style: { pattern, colors } };
}

export const WALLPAPERS: ItemDef[] = [
  style('rw_vainilla', 'wall', 'Papel Vainilla', 'plain', [P.cream, P.vanilla], 1, 60, 1),
  style('rw_rayas_menta', 'wall', 'Rayas Menta', 'stripes', [P.cream, P.mint], 1, 70, 1),
  style('rw_puntos_rosa', 'wall', 'Puntitos Rosas', 'dots', [P.cream, P.rose], 1, 70, 1),
  style('rw_olitas', 'wall', 'Papel Olitas', 'waves', [X.seafoam, P.cloud, P.sky], 1, 80, 3),
  style('rw_nubes', 'wall', 'Papel de Nubes', 'clouds', [P.sky, P.cloud], 2, 110, 3),
  style('rw_estrellas', 'wall', 'Cielo de Estrellitas', 'stars', [P.sky, P.cloud, P.lemon], 2, 120, 3),
  style('rw_hojitas', 'wall', 'Papel de Hojitas', 'leaves', [P.mint, P.leaf, P.cream], 1, 80, 6),
  style('rw_cuadritos', 'wall', 'Cuadritos de Picnic', 'checks', [P.cream, P.peach], 1, 90, 6),
  style('rw_corazones', 'wall', 'Corazoncitos', 'hearts', [P.cream, P.rose, X.bubblegum], 2, 120, 6),
  style('rw_rayas_lavanda', 'wall', 'Rayas Lavanda', 'stripes', [P.lilac, P.cloud], 1, 80, 9),
  style('rw_arcoiris', 'wall', 'Arcoíris Suave', 'rainbow', [P.peach, P.lemon, P.mint], 2, 160, 9),
  style('rw_noche_lila', 'wall', 'Noche Lila', 'stars', [P.lilac, P.lemon, P.cloud], 2, 180, 12),
  style('rw_aurora', 'wall', 'Cielo de Aurora', 'waves', [X.night, X.seafoam, P.lilac], 2, 180, 15),
  style('rw_feria', 'wall', 'Rayas de Feria', 'stripes', [P.cream, P.coral], 2, 170, 20),
];

export const FLOORS: ItemDef[] = [
  style('rf_duela', 'floor', 'Duela de Madera', 'planks', [P.sand, X.tan], 1, 60, 1),
  style('rf_alfombra_durazno', 'floor', 'Alfombra Durazno', 'carpet', [P.peach, P.cream], 1, 80, 1),
  style('rf_duela_miel', 'floor', 'Duela Miel', 'planks', [P.vanilla, P.honey], 1, 80, 3),
  style('rf_petate', 'floor', 'Piso de Petate', 'petate', [P.sand, P.vanilla, X.tan], 1, 70, 3),
  style('rf_talavera', 'floor', 'Piso de Talavera', 'tiles', [P.cream, P.sky, X.denim], 2, 120, 3),
  style('rf_cuadros_menta', 'floor', 'Cuadros de Menta', 'checks', [P.cream, P.mint], 1, 90, 6),
  style('rf_arena', 'floor', 'Arena de Playa', 'sand', [P.sand, P.vanilla, P.cream], 2, 120, 6),
  style('rf_panal', 'floor', 'Panal de Miel', 'hex', [P.vanilla, P.lemon, P.honey], 2, 140, 9),
  style('rf_nubes', 'floor', 'Piso de Nubes', 'clouds', [P.sky, P.cloud], 2, 150, 12),
  style('rf_arrecife', 'floor', 'Piso de Arrecife', 'tiles', [X.seafoam, P.aqua, P.teal], 2, 170, 15),
  style('rf_feria', 'floor', 'Piso de Feria', 'checks', [P.vanilla, P.coral], 2, 170, 20),
];

export const ROOM_STYLES: ItemDef[] = [...WALLPAPERS, ...FLOORS];
