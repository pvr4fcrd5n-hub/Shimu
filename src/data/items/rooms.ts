/**
 * Two more rooms for the casita: Cuarto de Castillo and Cuarto de Dinosaurios. Six pieces each (a
 * collection), a few in other colours, and a wallpaper and a floor to go with them. Shapes in
 * src/engine/models/furniture/{castle,dino}.ts, patterns in src/engine/room/patterns.ts.
 * Same rules as src/data/items/furniture.ts: ids are forever, prices inside CONFIG.prices, the
 * Legendario piece only in boxes, shop tiers 15 and 20 only sold.
 */
import type { ItemDef, ItemSource } from '../../core/types';
import { P, X } from '../palette';
import { fu, style } from './furniture';

const HIGH_SRC: ItemSource[] = ['shop'];

/** Furniture sets: collection id → pieces. Registered in src/data/collections.ts. */
export const ROOM_SETS: Record<string, ItemDef[]> = {
  // Pale stone, lilac and rose, gold everywhere.
  col_room_castillo: [
    fu('fu_bed_castle', 'fu_bed_castle', 'Cama de Castillo', ['#E6DCEF', P.lilac, P.rose], 3,
      { shop: [300, 12], desc: 'Dos torres cuidan tus sueños.' }),
    fu('fu_throne', 'fu_throne', 'Trono de Cojines', [P.berry, P.lilac, P.aqua], 3, { shop: [240, 9], desc: 'El asiento más mullido del reino.' }),
    fu('fu_mirror_magic', 'fu_mirror_magic', 'Espejo Mágico', [X.gold, P.sky, P.rose], 4,
      { desc: 'Adentro guarda un pedacito de cielo.' }),
    fu('fu_candelabra', 'fu_candelabra', 'Candelabro de Estrellas', [X.gold, P.cream, P.lemon], 2, { shop: [130, 6], desc: 'Cinco velas que nunca se apagan.' }),
    fu('fu_shield', 'fu_shield', 'Escudo de la Isla', [P.sky, X.gold, P.rose], 1, { shop: [60, 1] }),
    fu('fu_dragon_plush', 'fu_dragon_plush', 'Dragón Guardián', ['#93DDB4', '#FFF1C9', P.lilac], 2,
      { shop: [160, 6], desc: 'Cuida el cuarto… cuando se despierta.' }),
  ],
  // Eggshell, fern greens and warm lava.
  col_room_dino: [
    fu('fu_bed_egg', 'fu_bed_egg', 'Cama Huevo', ['#FFF1D6', '#93DDB4', '#FFAA8A'], 3,
      { shop: [280, 9], desc: 'Calientita, como recién salida del nido.' }),
    fu('fu_lamp_volcano', 'fu_lamp_volcano', 'Lámpara Volcán', ['#C79AB0', '#FF9E5E', P.cream], 2, { shop: [120, 3], desc: 'Su lava solo da luz.' }),
    fu('fu_chair_print', 'fu_chair_print', 'Silla Huella', ['#93DDB4', P.lemon, P.cream], 2, { shop: [130, 6] }),
    fu('fu_fossil', 'fu_fossil', 'Fósil de Pared', [X.tan, P.cream], 1, { shop: [65, 1], desc: 'Lleva millones de años sonriendo.' }),
    fu('fu_plant_giant', 'fu_plant_giant', 'Planta Gigante', ['#FFF1D6', P.moss, P.coral], 3, { shop: [220, 12], desc: 'Alguien vive en la maceta.' }),
    fu('fu_table_roots', 'fu_table_roots', 'Mesa Tronco Antiguo', [X.chestnut, P.sand, P.sky], 2, { shop: [140, 3] }),
  ],
};

for (const [col, pieces] of Object.entries(ROOM_SETS)) for (const p of pieces) p.furniture!.collection = col;

/** The same shapes in other colours. */
const MORE: ItemDef[] = [
  fu('fu_dragon_plush_rosa', 'fu_dragon_plush', 'Dragón Algodón', [X.bubblegum, P.cream, P.aqua], 2, { shop: [150, 9] }),
  fu('fu_shield_noche', 'fu_shield', 'Escudo de Noche', ['#9FB0E8', '#E8D9F7', P.lemon], 1, { shop: [60, 6] }),
  fu('fu_chair_print_lila', 'fu_chair_print', 'Silla Huellita Lila', [P.lilac, P.peach, P.cream], 1, { shop: [70, 3] }),
  fu('fu_throne_mar', 'fu_throne', 'Trono de la Marea', [P.teal, P.vanilla, P.coral], 3, { shop: [260, 15], sources: HIGH_SRC }),
  fu('fu_bed_egg_lila', 'fu_bed_egg', 'Cama Huevo de Dragón', ['#E7DDFB', P.violet, P.aqua], 3, { shop: [300, 15], sources: HIGH_SRC }),
  fu('fu_bed_castle_menta', 'fu_bed_castle', 'Cama del Castillo de Hielo', ['#DDF1F5', P.sky, X.seafoam], 3, { shop: [320, 20], sources: HIGH_SRC }),
];

export const ROOM_FURNITURE: ItemDef[] = [...Object.values(ROOM_SETS).flat(), ...MORE];

/** Papel tapiz and Piso of the two rooms (Castor), each in a second mood. */
export const ROOM_LOOKS: ItemDef[] = [
  style('rw_muro_castillo', 'wall', 'Muro de Castillo', 'blocks', ['#F1E9F4', '#D9CDE6', '#F7B6CF'], 2, 160, 9),
  style('rw_muro_arena', 'wall', 'Muro de Arena', 'blocks', ['#FBEBCB', '#EBCF9F', '#8FD6CF'], 2, 150, 12),
  style('rw_selva', 'wall', 'Selva Prehistórica', 'jungle', ['#DFF8F1', '#9AE3B1', '#62BE8C'], 2, 160, 6),
  style('rw_selva_tarde', 'wall', 'Selva al Atardecer', 'jungle', ['#FFE3CF', '#F3AFA6', '#B98BC4'], 2, 180, 15),
  style('rf_alfombra_real', 'floor', 'Alfombra Real', 'royal', ['#F7C6DA', '#F6CF74', '#EDA3C2'], 2, 160, 9),
  style('rf_alfombra_reino', 'floor', 'Alfombra del Reino', 'royal', ['#CDC4F4', '#F8DB8C', '#AC9CE3'], 2, 180, 15),
  style('rf_huellas', 'floor', 'Piso de Huellas', 'tracks', ['#F4DBAA', '#DDB47E', '#93D79A'], 2, 130, 6),
];
