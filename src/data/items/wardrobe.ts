/**
 * The big wardrobe: nine sets made of new shapes, a recolour or two of every new shape, and three toys
 * for the paw. Same rules as items/outfits.ts (pools, price bands, shop tiers, ids are forever).
 *
 * Everything in a set can be bought AND found in a box, so a set a child falls in love with can always
 * be saved for. The recolours of tiers 15 and 20 are only sold; three legendary ones only come in boxes.
 */
import type { ItemDef } from '../../core/types';
import { P, X } from '../palette';
import { piece, set } from './outfits';

export const WARDROBE_SETS: Record<string, ItemDef[]> = {
  col_dino: set('col_dino', [
    piece('o_hood_dino', 'Capucha de Dinosaurio', 'hood_dino', [P.leaf, X.tangerine, P.cream], 3,
      { shop: [220, 6], desc: 'Con ojitos dormilones y dientes de fieltro que no muerden.' }),
    piece('o_onesie_dino', 'Pijama de Dinosaurio', 'onesie', [P.leaf, P.vanilla, X.tangerine], 2,
      { shop: [110, 3], desc: 'De una sola pieza y con panza acolchada.' }),
    piece('o_tail_dino', 'Cola con Picos', 'tail_dino', [P.leaf, X.tangerine, P.vanilla], 2,
      { shop: [95, 3], desc: 'Rellena de algodón. Se mueve cuando caminas.' }),
    piece('o_slippers_claw', 'Pantuflas con Garritas', 'slippers_claw', [P.leaf, P.cream], 1, { shop: [45, 1] }),
  ]),
  col_shark: set('col_shark', [
    piece('o_hood_shark', 'Capucha de Tiburón', 'hood_shark', ['#8FB4E8', P.cloud, '#6E93D2'], 3,
      { shop: [230, 9], desc: 'Un tiburón que solo come galletas.' }),
    piece('o_onesie_shark', 'Pijama de Tiburón', 'onesie', ['#8FB4E8', P.cloud, '#6E93D2'], 2, { shop: [115, 6] }),
    piece('o_surfboard', 'Tabla de Surf', 'surfboard', ['#FFF3D6', P.aqua, P.coral], 2,
      { shop: [120, 6], desc: 'Con una ola pintada a mano.' }),
    piece('o_flippers', 'Aletas', 'flippers', [P.lemon, P.aqua], 1, { shop: [45, 3] }),
  ]),
  col_folklor: set('col_folklor', [
    piece('o_hair_ribbons', 'Trenzas con Listones', 'hair_ribbons', [X.rosaMexicano, P.lemon, P.aqua], 2,
      { shop: [130, 6], desc: 'Flores de papel y dos trenzas de tres colores.' }),
    piece('o_dress_folk', 'Vestido de Listones', 'dress_folk', ['#FFFDF4', X.rosaMexicano, P.aqua, P.lemon], 3,
      { shop: [250, 9], desc: 'Da una vuelta y se abre como una flor.' }),
    piece('o_rebozo', 'Rebozo', 'rebozo', [P.violet, P.peach, P.cream], 2, { shop: [105, 6] }),
    piece('o_shoes_dance', 'Zapatos de Baile', 'shoes_dance', [X.rosaMexicano, P.lemon], 1, { shop: [55, 3] }),
  ]),
  col_gala: set('col_gala', [
    piece('o_hat_moon', 'Diadema de Luna', 'hat_moon', ['#FFD36A', P.sky], 3,
      { shop: [200, 12], desc: 'Una lunita con gotas que tiemblan al andar.' }),
    piece('o_gown', 'Vestido de Gala', 'gown', [X.plum, '#E7D9FF', '#FFE9A8'], 3,
      { shop: [260, 12], desc: 'Pétalos del color de la noche con estrellitas entre ellos.' }),
    piece('o_fan', 'Abanico', 'fan', [P.lilac, '#FFD36A', P.cream], 2, { shop: [125, 9] }),
    piece('o_shoes_glass', 'Zapatillas de Cristal', 'shoes_glass', ['#BFE9F7', P.rose], 2, { shop: [140, 12] }),
  ]),
  col_super: set('col_super', [
    piece('o_mask_hero', 'Antifaz', 'mask_hero', ['#EC6A5C', '#FFD36A'], 1, { shop: [40, 1] }),
    piece('o_suit_hero', 'Traje de Súper Brinco', 'suit_hero', ['#6FA8F0', '#EC6A5C', P.lemon], 2,
      { shop: [125, 6], desc: 'Con la estrella que brinca en el pecho.' }),
    piece('o_cape_hero', 'Capa Voladora', 'cape_hero', ['#EC6A5C', '#FFD36A'], 3,
      { shop: [220, 9], desc: 'Siempre trae su propio viento.' }),
    piece('o_boots_hero', 'Botas de Súper Brinco', 'boots_hero', ['#EC6A5C', '#FFD36A'], 1, { shop: [50, 3] }),
  ]),
  col_bee: set('col_bee', [
    piece('o_antennae_bee', 'Antenitas de Abeja', 'hat_antennae', ['#FFD36A', '#8A6350'], 1, { shop: [35, 1] }),
    piece('o_dress_bubble', 'Vestido Panal', 'dress_bubble', ['#FFD36A', '#8A6350', P.cream], 2,
      { shop: [130, 6], desc: 'Redondito y a rayas, como una abeja contenta.' }),
    piece('o_wings_bee', 'Alitas de Abeja', 'wings_bee', ['#D3F0FA', '#F2B24A'], 3,
      { shop: [210, 9], desc: 'Zumban solitas: bzzz.' }),
    piece('o_honey_pot', 'Tarrito de Miel', 'honey_pot', ['#E8B07A', '#FFB938', P.cream], 1, { shop: [45, 3] }),
  ]),
  col_rock: set('col_rock', [
    piece('o_hat_beret', 'Boina con Estrella', 'hat_beret', [X.rosaMexicano, P.lemon], 1, { shop: [45, 3] }),
    piece('o_jacket', 'Chamarra de Estrellas', 'jacket', [X.plum, '#FFFDF4', P.lemon], 2,
      { shop: [135, 9], desc: 'La estrella grande va en la espalda.' }),
    piece('o_guitar_star', 'Guitarra Eléctrica Estrella', 'guitar_star', ['#EC6A5C', P.cream, '#C08A5E'], 3,
      { shop: [240, 12], desc: 'Suena fuerte, pero en tu imaginación.' }),
    piece('o_sneakers_high', 'Botines con Plataforma', 'sneakers_high', [X.plum, '#FFFDF4', P.lemon], 2, { shop: [110, 6] }),
  ]),
  col_ranch: set('col_ranch', [
    piece('o_hat_cowboy', 'Sombrero Vaquero', 'hat_cowboy', ['#D9A06B', '#EC6A5C', P.lemon], 2, { shop: [105, 3] }),
    piece('o_paliacate_ranch', 'Paliacate del Rancho', 'paliacate', ['#EC6A5C', P.cream], 1, { shop: [35, 1] }),
    piece('o_vest_fringe', 'Chaleco con Flecos', 'vest_fringe', ['#C98B5E', '#8FC5F0', '#FFF1D6'], 2,
      { shop: [120, 6], desc: 'Los flecos bailan contigo.' }),
    piece('o_boots_cowboy', 'Botas Vaqueras', 'boots_cowboy', ['#B5714A', P.lemon, '#8A5640'], 1, { shop: [60, 3] }),
  ]),
  col_skate: set('col_skate', [
    piece('o_earmuffs', 'Orejeras', 'earmuffs', ['#7FC4EA', '#FFFDFB'], 1, { shop: [45, 1] }),
    piece('o_coat_fluffy', 'Abrigo Esponjoso', 'coat_fluffy', ['#F29CB7', '#FFFDFB', '#C9698C'], 2,
      { shop: [140, 9], desc: 'Como traer puesta una nube tibia.' }),
    piece('o_cocoa_mug', 'Taza de Chocolate', 'cocoa_mug', ['#EC6A5C', '#FFFDF4'], 1, { shop: [40, 1] }),
    piece('o_ice_skates', 'Patines de Hielo', 'ice_skates', ['#FFFDFB', '#A9D9F2', '#F29CB7'], 2, { shop: [120, 9] }),
  ]),
};

/** Every new shape in another mood, and the three toys. */
export const WARDROBE_LOOSE: ItemDef[] = [
  // pyjama party
  piece('o_hood_frog', 'Capucha de Ranita', 'hood_dino', [P.mint, P.leaf, P.rose], 3, { shop: [200, 9] }),
  piece('o_hood_dragon', 'Capucha de Dragón de Luna', 'hood_dino', [P.lilac, P.violet, P.lemon], 4,
    { desc: 'Dicen que sueña en colores.' }),
  piece('o_onesie_frog', 'Pijama de Ranita', 'onesie', [P.mint, P.cream, P.rose], 2, { shop: [105, 9] }),
  piece('o_onesie_dragon', 'Pijama de Dragoncito', 'onesie', [P.lilac, P.cream, P.lemon], 2),
  piece('o_tail_dragon', 'Cola de Dragoncito', 'tail_dino', [P.lilac, P.violet, P.cream], 3, { shop: [220, 15], sources: ['shop'] }),
  piece('o_slippers_monster', 'Pantuflas de Monstruito', 'slippers_claw', [X.bubblegum, P.lemon], 1, { shop: [40, 1] }),
  piece('o_hood_shark_rose', 'Capucha de Tiburón Rosa', 'hood_shark', [X.bubblegum, P.cloud, P.rose], 3, { shop: [250, 15], sources: ['shop'] }),
  piece('o_surfboard_sunset', 'Tabla Atardecer', 'surfboard', [P.peach, P.berry, P.lemon], 2),
  piece('o_flippers_frog', 'Aletas de Ranita', 'flippers', [P.leaf, P.rose], 1, { shop: [35, 1] }),
  // the two big parties
  piece('o_hair_ribbons_spring', 'Trenzas de Primavera', 'hair_ribbons', [P.coral, P.mint, P.lilac], 2),
  piece('o_dress_folk_night', 'Vestido de Listones Azul', 'dress_folk', ['#7FA7E0', P.lemon, P.rose, P.cream], 3, { shop: [260, 15], sources: ['shop'] }),
  piece('o_dress_folk_rose', 'Vestido de Listones Rosa', 'dress_folk', [X.rosaMexicano, P.lemon, P.aqua, P.cream], 3),
  piece('o_rebozo_sea', 'Rebozo de Mar', 'rebozo', [P.teal, P.cream, P.lemon], 1, { shop: [55, 3] }),
  piece('o_shoes_dance_mint', 'Zapatos de Baile Menta', 'shoes_dance', [X.jade, P.cream], 1),
  piece('o_hat_moon_rose', 'Diadema de Luna Rosa', 'hat_moon', ['#F7B8C8', P.lemon], 2, { shop: [140, 9] }),
  piece('o_gown_aurora', 'Vestido de Gala de Aurora', 'gown', [P.teal, '#D8F7E8', '#FFB8DA'], 3,
    { shop: [260, 20], sources: ['shop'], desc: 'Verde y turquesa, como las luces del cielo del norte.' }),
  piece('o_gown_roses', 'Vestido de Gala de Rosas', 'gown', [P.berry, '#FFE3EC', '#FFE9A8'], 3),
  piece('o_fan_sea', 'Abanico de Pavorreal', 'fan', [P.teal, X.gold, P.mint], 1, { shop: [60, 3] }),
  piece('o_shoes_glass_rose', 'Zapatillas de Cristal Rosa', 'shoes_glass', ['#FFC9DC', P.lemon], 2),
  // to jump and to fly
  piece('o_mask_night', 'Antifaz de Medianoche', 'mask_hero', [X.night, P.aqua], 1),
  piece('o_suit_thunder', 'Traje de Trueno', 'suit_hero', [X.plum, P.lemon, P.aqua], 3, { shop: [240, 20], sources: ['shop'] }),
  piece('o_cape_thunder', 'Capa Voladora de Trueno', 'cape_hero', [P.violet, P.lemon], 4,
    { desc: 'Se escucha un truenito cada vez que brincas.' }),
  piece('o_cape_mint', 'Capa Voladora Menta', 'cape_hero', [X.jade, P.cream], 2, { shop: [140, 15], sources: ['shop'] }),
  piece('o_boots_hero_mint', 'Botas de Brinco Menta', 'boots_hero', [X.jade, P.cream], 1, { shop: [50, 3] }),
  piece('o_dress_bubble_berry', 'Vestido Fresota', 'dress_bubble', [P.rose, P.cream, P.leaf], 2, { shop: [120, 9] }),
  piece('o_wings_dragonfly', 'Alitas de Libélula', 'wings_bee', ['#D5F7E6', P.aqua], 3, { shop: [200, 12] }),
  piece('o_honey_jam', 'Tarrito de Mermelada', 'honey_pot', ['#C9B4F4', '#F2706B', P.cream], 1),
  // the stage and the ranch
  piece('o_beret_mint', 'Boina Menta', 'hat_beret', [P.mint, P.coral], 1, { shop: [40, 1] }),
  piece('o_jacket_rose', 'Chamarra Chicle', 'jacket', [P.rose, P.cream, P.aqua], 2, { shop: [130, 12] }),
  piece('o_guitar_comet', 'Guitarra Cometa', 'guitar_star', [P.violet, P.lemon, P.aqua], 4,
    { desc: 'Cada cuerda es la cola de un cometa.' }),
  piece('o_sneakers_high_rose', 'Botines Chicle', 'sneakers_high', [P.rose, P.cream, P.aqua], 2),
  piece('o_hat_cowboy_rose', 'Sombrero Vaquero Rosa', 'hat_cowboy', [P.rose, P.cream, P.lemon], 2, { shop: [110, 6] }),
  piece('o_vest_fringe_cream', 'Chaleco de Flecos Crema', 'vest_fringe', [P.sand, P.coral, '#B5714A'], 2),
  piece('o_boots_cowboy_rose', 'Botas Vaqueras Rosas', 'boots_cowboy', [P.berry, P.cream, '#A5486F'], 2, { shop: [100, 12] }),
  // the ice rink
  piece('o_earmuffs_berry', 'Orejeras Fresa', 'earmuffs', [P.berry, '#FFE3EC'], 1),
  piece('o_coat_sky', 'Abrigo de Nube', 'coat_fluffy', ['#8FC5F0', '#FFFDFB', '#6E93D2'], 3, { shop: [230, 20], sources: ['shop'] }),
  piece('o_mug_mint', 'Taza con Menta', 'cocoa_mug', [X.jade, P.cream], 1, { shop: [35, 1] }),
  piece('o_skates_lilac', 'Patines Lila', 'ice_skates', [P.lilac, P.lemon, P.violet], 2),
  // toys for the paw
  piece('o_kite', 'Papalote', 'kite', ['#EC6A5C', P.lemon, P.aqua], 2, { shop: [90, 3], desc: 'Vuela detrás de ti con su cola de moños.' }),
  piece('o_kite_sky', 'Papalote de Dulce', 'kite', [P.rose, P.lilac, P.mint], 2, { shop: [110, 12] }),
  piece('o_flower_bunch', 'Ramo de Flores', 'flower_bunch', [P.rose, P.lemon, P.mint], 1, { shop: [50, 1] }),
  piece('o_flower_bunch_violet', 'Ramo de Violetas', 'flower_bunch', [P.violet, P.peach, P.vanilla], 1),
  piece('o_camera_toy', 'Cámara de Juguete', 'camera_toy', ['#7FC4EA', P.cream, P.coral], 1, { shop: [50, 3] }),
  piece('o_camera_rose', 'Cámara Fresa', 'camera_toy', [P.rose, P.cream, P.aqua], 2),
];

export const WARDROBE: ItemDef[] = [...Object.values(WARDROBE_SETS).flat(), ...WARDROBE_LOOSE];
