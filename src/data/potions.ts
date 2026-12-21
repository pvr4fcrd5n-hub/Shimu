/**
 * Pociones de Mora: the twelve potions, what goes into each and Mora's recipe book
 * (docs/GAME_DESIGN.md "Pociones"). Rules in src/core/potions.ts, numbers in CONFIG.potions, what a
 * potion looks like on the player in src/engine/world/potion.ts.
 *
 * A recipe never asks for an animal (bugs, fish, starfish): Mora does not cook her friends. Every page
 * can be brewed with finds that turn up daily on its island and the ones before it.
 *
 * Item ids are saved in profiles: never rename or reuse one.
 */
import type { Hex, ItemDef, ItemId, PotionEffect, Rarity } from '../core/types';
import type { PotionCatalog } from './schema';

function potion(id: ItemId, name: string, effect: PotionEffect, page: 0 | 1 | 2 | 3, rarity: Rarity, english: string, colors: [Hex, Hex, Hex], desc: string): ItemDef {
  return { id, kind: 'potion', name, desc, rarity, sources: ['friend'], model: `potion_${page}`, potion: { effect, english, colors } };
}

/** One bottle shape per page (`potion_0` … `potion_3`). */
export const POTIONS: ItemDef[] = [
  // Para empezar
  potion('po_burbujas', 'Poción Burbujas', 'bubbles', 0, 1, 'bubble potion', ['#5FC6E8', '#C6F1FF', '#FFFFFF'], 'Salen burbujas de colores a tu paso.'),
  potion('po_chiquita', 'Poción Chiquita', 'tiny', 0, 1, 'tiny potion', ['#8ACF5E', '#DDF6B4', '#FFF6B0'], '¡Te encoges hasta quedar como un ratoncito!'),
  potion('po_veloz', 'Poción Pies Ligeros', 'swift', 0, 1, 'speedy potion', ['#FF9A4D', '#FFE08A', '#FFFFFF'], 'Tus pies corren más rápido que el viento.'),
  // Del mar
  potion('po_grandota', 'Poción Grandota', 'giant', 1, 2, 'giant potion', ['#E8627F', '#FFC3C9', '#FFE9A8'], '¡Creces y creces hasta ver por encima de las casas!'),
  potion('po_arcoiris', 'Poción Arcoíris', 'rainbow', 1, 2, 'rainbow potion', ['#8E7BEA', '#FFB3D9', '#FFE27A'], 'Dejas un arcoíris por donde caminas.'),
  potion('po_flores', 'Poción Pasitos de Flor', 'flowers', 1, 2, 'flower potion', ['#F27FB2', '#FFDCEB', '#FFE27A'], 'Donde pisas, nace una flor.'),
  // Del bosque
  potion('po_mariposas', 'Poción Mariposas', 'butterflies', 2, 2, 'butterfly potion', ['#5B8DEF', '#BFE0FF', '#FFD3E8'], 'Las mariposas te siguen a todos lados.'),
  potion('po_luciernaga', 'Poción Luciérnaga', 'glow', 2, 2, 'glowing potion', ['#A8C93A', '#F6FF9E', '#FFFBD0'], 'Brillas suavecito, sobre todo de noche.'),
  potion('po_nube', 'Poción Nubecita', 'cloud', 2, 3, 'cloud potion', ['#8FB4F2', '#FFFFFF', '#FFE3F1'], 'Vuelas bajito encima de una nube.'),
  // De la cumbre
  potion('po_nieve', 'Poción Nevadita', 'snow', 3, 2, 'snow potion', ['#6FA8E8', '#EAF6FF', '#FFFFFF'], 'Una nubecita te sigue y deja caer nieve.'),
  potion('po_colores', 'Poción de Colores', 'colors', 3, 3, 'color potion', ['#C65BD6', '#8FE8D8', '#FFE27A'], 'Tu pelito cambia de color poquito a poco.'),
  potion('po_estrellas', 'Poción Polvo de Estrellas', 'stars', 3, 3, 'stardust potion', ['#4B4AA8', '#B9A4F0', '#FFE27A'], 'Te acompañan estrellitas que brillan.'),
];

export const POTION_CATALOG: PotionCatalog = {
  parts: [
    { id: 'concha', one: 'concha', many: 'conchas', english: ['shell', 'shells'], items: ['f_shell_fan', 'f_shell_spiral', 'f_sand_dollar', 'f_shell_fan_lilac', 'f_shell_spiral_pink', 'f_shell_cone', 'f_oyster_pearl', 'f_oyster_pink', 'f_shell_cone_gold'] },
    { id: 'flor', one: 'flor', many: 'flores', english: ['flower', 'flowers'], items: ['f_daisy_lemon', 'f_daisy', 'f_tulip', 'f_rose', 'f_bluebell', 'f_snowflower', 'f_bluebell_sky', 'f_bellflower_lilac', 'f_sunflower', 'f_dahlia', 'f_tulip_violet', 'f_rose_peach', 'f_dahlia_lilac'] },
    { id: 'fruta', one: 'fruta', many: 'frutas', english: ['fruit', 'fruits'], items: ['f_apple', 'f_orange', 'f_mango', 'f_strawberry', 'f_banana', 'f_coconut', 'f_plum', 'f_apple_green', 'f_cherry', 'f_blueberry', 'f_pumpkin'] },
    { id: 'pluma', one: 'pluma', many: 'plumas', english: ['feather', 'feathers'], items: ['f_feather', 'f_feather_rose', 'f_feather_blue'] },
    { id: 'coco', one: 'coco', many: 'cocos', english: ['coconut', 'coconuts'], items: ['f_coconut'] },
    { id: 'hongo', one: 'honguito', many: 'honguitos', english: ['mushroom', 'mushrooms'], items: ['f_mushroom', 'f_mushroom_blue', 'f_mushroom_glow'] },
    { id: 'pina', one: 'piña de pino', many: 'piñas de pino', english: ['pinecone', 'pinecones'], items: ['f_pinecone'] },
    { id: 'hielo', one: 'cristal de hielo', many: 'cristales de hielo', english: ['ice crystal', 'ice crystals'], items: ['f_ice_crystal'] },
  ],
  pages: [
    { name: 'Para empezar', island: 'shimu', prize: 'fu_cauldron' },
    { name: 'Del mar', island: 'coral', prize: 'o_potion_wand' },
    { name: 'Del bosque', island: 'bosque', prize: 'fu_potions' },
    { name: 'De la cumbre', island: 'cumbre', prize: 'o_potion_broom' },
  ],
  recipes: [
    { item: 'po_burbujas', page: 0, parts: [{ part: 'concha', n: 2 }, { part: 'flor', n: 1 }], stir: { turns: 2, dir: 'right' },
      word: { en: 'bubble', es: 'burbuja', others: [{ en: 'apple', es: 'manzana' }, { en: 'shoe', es: 'zapato' }] } },
    { item: 'po_chiquita', page: 0, parts: [{ part: 'fruta', n: 2 }, { part: 'flor', n: 1 }], stir: { turns: 2, dir: 'left' },
      word: { en: 'small', es: 'pequeño', others: [{ en: 'big', es: 'grande' }, { en: 'tall', es: 'alto' }] } },
    { item: 'po_veloz', page: 0, parts: [{ part: 'fruta', n: 1 }, { part: 'concha', n: 1 }, { part: 'pluma', n: 1 }], stir: { turns: 3, dir: 'right' },
      word: { en: 'fast', es: 'rápido', others: [{ en: 'slow', es: 'lento' }, { en: 'sleepy', es: 'con sueño' }] } },

    { item: 'po_grandota', page: 1, parts: [{ part: 'coco', n: 1 }, { part: 'fruta', n: 2 }, { part: 'concha', n: 2 }], stir: { turns: 3, dir: 'left' },
      word: { en: 'big', es: 'grande', others: [{ en: 'small', es: 'pequeño' }, { en: 'short', es: 'bajito' }] } },
    { item: 'po_arcoiris', page: 1, parts: [{ part: 'concha', n: 3 }, { part: 'flor', n: 3 }], stir: { turns: 3, dir: 'right' },
      word: { en: 'rainbow', es: 'arcoíris', others: [{ en: 'rain', es: 'lluvia' }, { en: 'window', es: 'ventana' }] } },
    { item: 'po_flores', page: 1, parts: [{ part: 'flor', n: 3 }, { part: 'fruta', n: 1 }, { part: 'concha', n: 1 }], stir: { turns: 2, dir: 'left' },
      word: { en: 'flower', es: 'flor', others: [{ en: 'tree', es: 'árbol' }, { en: 'leaf', es: 'hoja' }] } },

    { item: 'po_mariposas', page: 2, parts: [{ part: 'flor', n: 4 }, { part: 'hongo', n: 1 }], stir: { turns: 3, dir: 'left' },
      word: { en: 'butterfly', es: 'mariposa', others: [{ en: 'bird', es: 'pájaro' }, { en: 'bee', es: 'abeja' }] } },
    { item: 'po_luciernaga', page: 2, parts: [{ part: 'hongo', n: 2 }, { part: 'pina', n: 2 }, { part: 'fruta', n: 1 }], stir: { turns: 4, dir: 'right' },
      word: { en: 'light', es: 'luz', others: [{ en: 'dark', es: 'oscuro' }, { en: 'night', es: 'noche' }] } },
    { item: 'po_nube', page: 2, parts: [{ part: 'pluma', n: 2 }, { part: 'flor', n: 2 }, { part: 'hongo', n: 1 }], stir: { turns: 4, dir: 'left' },
      word: { en: 'cloud', es: 'nube', others: [{ en: 'sun', es: 'sol' }, { en: 'moon', es: 'luna' }] } },

    { item: 'po_nieve', page: 3, parts: [{ part: 'hielo', n: 2 }, { part: 'pluma', n: 1 }, { part: 'fruta', n: 2 }], stir: { turns: 4, dir: 'right' },
      word: { en: 'snow', es: 'nieve', others: [{ en: 'sand', es: 'arena' }, { en: 'water', es: 'agua' }] } },
    { item: 'po_colores', page: 3, parts: [{ part: 'flor', n: 3 }, { part: 'concha', n: 2 }, { part: 'hielo', n: 1 }], stir: { turns: 4, dir: 'left' },
      word: { en: 'colors', es: 'colores', others: [{ en: 'numbers', es: 'números' }, { en: 'letters', es: 'letras' }] } },
    { item: 'po_estrellas', page: 3, parts: [{ part: 'hielo', n: 3 }, { part: 'flor', n: 2 }, { part: 'hongo', n: 1 }], stir: { turns: 5, dir: 'right' },
      word: { en: 'star', es: 'estrella', others: [{ en: 'moon', es: 'luna' }, { en: 'cloud', es: 'nube' }] } },
  ],
};
