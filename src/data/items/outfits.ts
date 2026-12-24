/**
 * Outfit pieces. One shape from OUTFIT_MODELS recoloured makes several items; `colors` follow the
 * order of that model's colour slots (src/data/modelKit.ts).
 *
 * Pools (docs/GAME_DESIGN.md §6, §10):
 *  - box pool: source 'box' (every rarity; Legendario only ever comes from boxes).
 *  - boutique pool: source 'shop', priced inside its rarity band, `minLevel` one of the shop tiers
 *    (1/3/6/9/12 are also in the boxes; the pieces of tiers 15 and 20 are sold only).
 *  - special pieces never in those pools: starter, team ("Guardianes del Faro"), fiesta (piñata),
 *    the Reyes crown, each friend's two pieces and the level gifts ("Luces de Aurora").
 *
 * Item ids are saved in profiles: never rename or reuse one.
 */
import type { Hex, ItemDef, ItemSource, Rarity } from '../../core/types';
import { OUTFIT_MODELS } from '../modelKit';
import { P, X } from '../palette';

/** Boutique listing: [price, minLevel]. */
type Shop = readonly [number, 1 | 3 | 6 | 9 | 12 | 15 | 20];

interface PieceOpts {
  /** Also sold at the boutique. */
  shop?: Shop;
  /** Overrides the default sources (['box'] + 'shop' when listed). */
  sources?: ItemSource[];
  desc?: string;
  season?: { from: string; to: string };
}

const SLOT_OF = new Map(OUTFIT_MODELS.map(m => [m.id, m.slot]));

export function piece(id: string, name: string, model: string, colors: Hex[], rarity: Rarity, opts: PieceOpts = {}): ItemDef {
  const slot = SLOT_OF.get(model);
  if (!slot) throw new Error(`outfit ${id}: unknown model ${model}`);
  const sources: ItemSource[] = opts.sources ?? (opts.shop ? ['box', 'shop'] : ['box']);
  const def: ItemDef = {
    id,
    kind: 'outfit',
    name,
    rarity,
    sources,
    outfit: { slot, model, colors },
  };
  if (opts.desc) def.desc = opts.desc;
  if (opts.shop) { def.price = opts.shop[0]; def.minLevel = opts.shop[1]; }
  if (opts.season) def.season = opts.season;
  return def;
}

export function set(collection: string, pieces: ItemDef[]): ItemDef[] {
  for (const p of pieces) p.outfit!.collection = collection;
  return pieces;
}

export const FIESTA_SEASON = { from: '12-16', to: '01-06' } as const;

// ───────────────────────── starter (every new profile) ─────────────────────────

export const STARTER: ItemDef[] = [
  piece('o_cap_shimu', 'Gorra Shimu', 'hat_cap', [P.mint, P.cream, P.rose], 1,
    { sources: ['starter'], desc: 'Tu primera gorra de la isla.' }),
  piece('o_shirt_star', 'Playera Estrellita', 'shirt', [P.cream, P.rose, P.lemon], 1,
    { sources: ['starter'], desc: 'Suavecita, con una estrella al frente.' }),
  piece('o_sneakers_hop', 'Tenis Brinquitos', 'sneakers', [P.sky, P.cream], 1,
    { sources: ['starter'], desc: 'Para correr por toda la isla.' }),
];

// ───────────────────────── collections in the box / boutique pools ─────────────────────────

export const POOL_SETS: Record<string, ItemDef[]> = {
  col_cozy: set('col_cozy', [
    piece('o_beanie_marshmallow', 'Gorrito Malvavisco', 'hat_beanie', [P.cream, P.peach, P.rose], 1, { shop: [35, 1] }),
    piece('o_sweater_cookie', 'Suéter Galleta', 'sweater', [P.vanilla, X.chestnut], 1, { shop: [45, 1] }),
    piece('o_scarf_cinnamon', 'Bufanda Canela', 'scarf', [P.peach, P.cream], 2, { shop: [85, 3] }),
    piece('o_socks_comfy', 'Calcetas Acolchadas', 'socks', [P.lilac, P.cream], 1, { shop: [30, 1] }),
  ]),
  col_explorer: set('col_explorer', [
    piece('o_hat_expedition', 'Sombrero de Expedición', 'hat_explorer', [P.sand, P.cocoa], 2, { shop: [95, 3] }),
    piece('o_vest_explorer', 'Chaleco Explorador', 'vest', [X.tan, P.moss], 1, { shop: [50, 1] }),
    piece('o_backpack_maps', 'Mochila de Mapas', 'backpack', [P.moss, P.honey, P.cocoa], 2),
    piece('o_boots_trail', 'Botas de Sendero', 'boots', [P.cocoa, P.honey], 1),
  ]),
  col_beach: set('col_beach', [
    piece('o_straw_beach', 'Sombrero Playero', 'hat_straw', [P.vanilla, P.aqua], 1, { shop: [40, 1] }),
    piece('o_shades_sea', 'Lentes Sol de Mar', 'shades', [P.teal, P.sky], 2, { shop: [90, 3] }),
    piece('o_lei_tropical', 'Collar de Flores Playero', 'lei', [P.coral, P.lemon], 1),
    piece('o_sandals_sand', 'Huaraches de Arena', 'sandals', [P.sand], 1, { shop: [30, 1] }),
  ]),
  col_garden: set('col_garden', [
    piece('o_sprout', 'Brotecito', 'hat_sprout', [P.leaf, P.moss], 1, { shop: [35, 1] }),
    piece('o_overalls_garden', 'Overol de Jardín', 'overalls', [P.mint, P.cream, P.honey], 2, { shop: [100, 3] }),
    piece('o_can_droplet', 'Regadera Gotita', 'watering_can', [P.sky, P.cream], 1),
    piece('o_boots_mud', 'Botas de Lodo', 'boots', [P.lemon, P.moss], 1, { shop: [40, 1] }),
  ]),
  col_space: set('col_space', [
    piece('o_astro_comet', 'Casco Cometa', 'hat_astro', [P.cream, P.sky, P.lemon], 3, { shop: [220, 9] }),
    piece('o_spacesuit', 'Traje Espacial', 'spacesuit', [P.cream, P.lilac, P.aqua], 3),
    piece('o_jetpack', 'Mochila Cohete', 'jetpack', [P.rose, P.cream, P.honey], 4),
    piece('o_glasses_star', 'Lentes de Estrella', 'glasses_star', [P.lemon], 2, { shop: [85, 3] }),
  ]),
  col_bakery: set('col_bakery', [
    piece('o_chef_bakery', 'Gorro de Panadería', 'hat_chef', [P.cream, P.rose], 1, { shop: [40, 1] }),
    piece('o_apron_flour', 'Delantal de Harina', 'apron', [P.cream, P.peach], 1),
    piece('o_mustache_baker', 'Bigotito Panadero', 'mustache', [P.cocoa], 2, { shop: [80, 3] }),
    piece('o_bowtie_frosting', 'Moño de Betún', 'bowtie', [P.rose, P.berry], 2),
  ]),
  col_rain: set('col_rain', [
    piece('o_beanie_drizzle', 'Gorro Llovizna', 'hat_beanie', [P.sky, P.cloud, P.lemon], 1),
    piece('o_raincoat_drops', 'Impermeable Gotitas', 'raincoat', [P.lemon, P.sky], 2, { shop: [110, 3] }),
    piece('o_umbrella_cloud', 'Paraguas Nubecita', 'umbrella', [P.sky, P.cloud], 2, { shop: [95, 6] }),
    piece('o_boots_puddle', 'Botas Charquito', 'boots', [P.lemon, P.honey], 1),
  ]),
  col_sports: set('col_sports', [
    piece('o_cap_goal', 'Gorra Golazo', 'hat_cap', [P.sky, P.cream, P.lemon], 1, { shop: [35, 1] }),
    piece('o_shirt_team', 'Playera de Equipo', 'shirt', [P.berry, P.cream, P.lemon], 1),
    piece('o_medal_gold', 'Medalla Dorada', 'medal', [P.berry, X.gold], 3, { shop: [200, 6] }),
    piece('o_sneakers_bolt', 'Tenis Rayo', 'sneakers', [P.aqua, P.lemon], 2, { shop: [90, 3] }),
  ]),
  col_music: set('col_music', [
    piece('o_headphones_beat', 'Audífonos Ritmo', 'hat_headphones', [P.berry, P.lemon], 2, { shop: [100, 3] }),
    piece('o_guitar_little', 'Guitarrita', 'guitar', [P.honey, P.cocoa], 3, { shop: [240, 9] }),
    piece('o_tie_concert', 'Corbata de Concierto', 'tie', [P.violet, P.lemon], 1),
    piece('o_sneakers_dance', 'Tenis Bailarines', 'sneakers', [P.rose, P.cream], 1),
  ]),
  col_sleepover: set('col_sleepover', [
    piece('o_nightcap', 'Gorro de Dormir', 'hat_winter', [P.lilac, P.cream, P.lemon], 1, { shop: [40, 1] }),
    piece('o_pajama_stripes', 'Pijama de Rayas', 'sweater', [P.sky, P.cream], 1, { shop: [55, 1] }),
    piece('o_slippers_cloud', 'Pantuflas Nube', 'slippers', [P.cloud, P.rose], 2, { shop: [90, 3] }),
    piece('o_book_bedtime', 'Cuento para Dormir', 'book', [P.violet, P.lemon], 2),
  ]),
  col_fairytale: set('col_fairytale', [
    piece('o_crown_story', 'Corona de Cuento', 'hat_crown', [X.gold, P.rose], 4),
    piece('o_cape_castle', 'Capa de Castillo', 'cape', [P.berry, P.cream, X.gold], 3, { shop: [250, 12] }),
    piece('o_tutu_enchanted', 'Tutú Encantado', 'tutu', [P.rose, P.lilac], 2, { shop: [120, 6] }),
    piece('o_boots_castle', 'Botas del Castillo', 'boots', [P.lilac, P.honey], 2),
  ]),
  col_magic: set('col_magic', [
    piece('o_hat_wizard', 'Sombrero de Mago', 'hat_wizard', [P.violet, P.lilac, P.lemon], 3, { shop: [230, 9] }),
    piece('o_wand_star', 'Varita Estrella', 'wand_star', [P.lemon, P.lilac], 3),
    piece('o_wings_sparkle', 'Alas de Hada Brillante', 'wings_fairy', [P.lilac, P.lemon], 4),
    piece('o_slippers_magic', 'Pantuflas Mágicas', 'slippers', [P.violet, P.lemon], 2, { shop: [110, 6] }),
  ]),
  col_bugs: set('col_bugs', [
    piece('o_antennae_bug', 'Antenitas de Bichito', 'hat_antennae', [P.berry, P.lemon], 1, { shop: [35, 1] }),
    piece('o_wings_butterfly', 'Alas de Mariposa', 'wings_butterfly', [P.lemon, P.berry], 3, { shop: [210, 6] }),
    piece('o_net_walk', 'Red de Paseo', 'net', [P.honey, P.cloud], 1),
    piece('o_overalls_ladybug', 'Overol Catarina', 'overalls', [X.cherry, P.cream, P.ink], 2),
  ]),
  col_candy: set('col_candy', [
    piece('o_bow_caramel', 'Moño de Caramelo', 'hat_bow', [P.rose, P.berry], 1, { shop: [40, 1] }),
    piece('o_lollipop_swirl', 'Paleta Remolino', 'lollipop', [P.rose, P.cloud], 1),
    piece('o_dress_cotton', 'Vestido Algodón', 'dress', [X.bubblegum, P.lilac, P.cream], 2, { shop: [120, 3] }),
    piece('o_socks_candycane', 'Calcetas de Bastón', 'socks', [P.cream, P.berry], 1, { shop: [35, 1] }),
  ]),
  col_mexico: set('col_mexico', [
    piece('o_sombrero_feria', 'Sombrero de Feria', 'hat_sombrero', [P.vanilla, X.rosaMexicano, P.lemon], 3,
      { shop: [220, 6], desc: 'Ala ancha y bordado de colores, para bailar en la feria.' }),
    piece('o_jorongo_colors', 'Jorongo de Colores', 'poncho', [X.rosaMexicano, P.lemon, P.aqua], 3,
      { desc: 'Franjas tejidas con los colores del papel picado.' }),
    piece('o_paliacate_embroidered', 'Paliacate Bordado', 'paliacate', [P.coral, P.cream], 1, { shop: [40, 1] }),
    piece('o_huaraches_woven', 'Huaraches Tejidos', 'sandals', [P.cocoa], 2, { shop: [90, 3] }),
  ]),
  col_winter: set('col_winter', [
    piece('o_winter_snowflake', 'Gorro Copito', 'hat_winter', [P.sky, P.cream, P.cloud], 1, { shop: [45, 1] }),
    piece('o_nose_reindeer', 'Nariz de Reno', 'nose_red', [X.cherry], 2),
    piece('o_scarf_snowy', 'Bufanda Nevada', 'scarf', [P.sky, P.cream], 1),
    piece('o_boots_snow', 'Botas de Nieve', 'boots', [P.cream, P.sky], 2, { shop: [100, 6] }),
  ]),
  col_rainbow: set('col_rainbow', [
    piece('o_glasses_rainbow', 'Lentes Corazón Arcoíris', 'glasses_heart', [P.lemon], 1),
    piece('o_pinwheel_rainbow', 'Rehilete Arcoíris', 'pinwheel', [P.aqua, P.rose], 1, { shop: [35, 1] }),
    piece('o_dress_rainbow', 'Vestido Arcoíris', 'dress', [P.rose, P.lemon, P.aqua], 3),
    piece('o_socks_rainbow', 'Calcetas Arcoíris', 'socks', [P.lemon, P.violet], 2, { shop: [85, 3] }),
  ]),
  col_picnic: set('col_picnic', [
    piece('o_straw_picnic', 'Sombrero de Picnic', 'hat_straw', [P.vanilla, P.rose], 1),
    piece('o_icecream_double', 'Helado Doble', 'ice_cream', [P.rose, P.mint], 1, { shop: [40, 1] }),
    piece('o_dress_gingham', 'Vestido de Cuadritos', 'dress', [P.peach, P.cream, P.coral], 2),
    piece('o_backpack_picnic', 'Mochila de Picnic', 'backpack', [P.coral, P.cream, P.honey], 2, { shop: [95, 3] }),
  ]),
  col_birthday: set('col_birthday', [
    piece('o_party_birthday', 'Gorrito de Cumpleaños', 'hat_party', [P.aqua, P.lemon, P.rose], 1, { shop: [40, 1] }),
    piece('o_balloon_birthday', 'Globo de Cumpleaños', 'balloon', [P.berry], 1),
    piece('o_shirt_confetti', 'Playera Confeti', 'shirt', [P.cream, P.aqua, P.rose], 1),
    piece('o_bowtie_party', 'Moño de Fiesta', 'bowtie', [P.lemon, P.aqua], 2, { shop: [80, 3] }),
  ]),
  col_reading: set('col_reading', [
    piece('o_glasses_reading', 'Lentes de Lectura', 'glasses_round', [P.berry], 1, { shop: [35, 1] }),
    piece('o_book_adventure', 'Libro de Aventuras', 'book', [P.aqua, P.lemon], 2, { shop: [100, 3] }),
    piece('o_sweater_library', 'Suéter de Biblioteca', 'sweater', [P.moss, P.cream], 2),
    piece('o_slippers_reading', 'Pantuflas de Lectura', 'slippers', [P.peach, P.cream], 1),
  ]),
  // Island collections.
  col_coral: set('col_coral', [
    piece('o_tiara_coral', 'Tiara de Coral', 'hat_tiara', [P.coral, P.cream], 4,
      { desc: 'Hecha con conchitas que trajo la marea.' }),
    piece('o_necklace_pearls', 'Collar de Perlitas', 'necklace', [P.cream, P.rose], 2, { shop: [130, 6] }),
    piece('o_dress_tide', 'Vestido Marea', 'dress', [P.aqua, P.cloud, P.coral], 3, { shop: [190, 6] }),
    piece('o_shell_conch', 'Caparazón de Caracola', 'shell', [P.rose, P.peach], 3),
  ]),
  col_bosque: set('col_bosque', [
    piece('o_mushroom_cap', 'Gorro Honguito', 'hat_mushroom', [X.cherry, P.cream], 2, { shop: [110, 9] }),
    piece('o_cape_moss', 'Capa de Musgo', 'cape', [P.moss, P.mint, P.honey], 3, { shop: [200, 9] }),
    piece('o_necklace_acorns', 'Collar de Bellotas', 'necklace', [P.cocoa, P.honey], 2),
    piece('o_boots_leaves', 'Botas de Hojarasca', 'boots', [X.chestnut, P.honey], 4,
      { desc: 'Crujen como hojas secas cuando caminas.' }),
  ]),
};

// ───────────────────────── loose pieces (recolours) in the pools ─────────────────────────

export const LOOSE: ItemDef[] = [
  // head
  piece('o_cap_sunny', 'Gorra Solecito', 'hat_cap', [P.lemon, P.honey, P.cream], 1, { shop: [30, 1] }),
  piece('o_cap_mint', 'Gorra Menta', 'hat_cap', [P.mint, P.moss, P.rose], 1),
  piece('o_straw_classic', 'Sombrero de Paja', 'hat_straw', [P.vanilla, P.berry], 1, { shop: [35, 1] }),
  piece('o_beanie_berry', 'Gorrito Moras', 'hat_beanie', [P.violet, P.lilac, P.rose], 1),
  piece('o_bow_peach', 'Moño Durazno', 'hat_bow', [P.peach, P.coral], 1, { shop: [30, 1] }),
  piece('o_bow_lilac', 'Moño Gigante Lila', 'hat_bow', [P.lilac, P.violet], 2),
  piece('o_flowercrown_daisy', 'Corona de Margaritas', 'hat_flower_crown', [P.cream, P.lemon, P.leaf], 2, { shop: [95, 3] }),
  piece('o_flowercrown_rose', 'Corona de Rosas', 'hat_flower_crown', [P.rose, P.berry, P.moss], 3),
  piece('o_headphones_mint', 'Audífonos Menta', 'hat_headphones', [P.mint, P.cream], 2),
  piece('o_mushroom_blue', 'Gorro Honguito Azul', 'hat_mushroom', [P.sky, P.cream], 2),
  piece('o_wizard_night', 'Sombrero Cielo Nocturno', 'hat_wizard', [X.night, P.violet, P.lemon], 4),
  piece('o_crown_stars', 'Corona de Estrellas', 'hat_crown', [P.lemon, P.aqua], 4),
  piece('o_sprout_bloom', 'Brotecito Florido', 'hat_sprout', [P.rose, P.leaf], 2, { shop: [90, 3] }),
  piece('o_astro_lilac', 'Casco Lunar', 'hat_astro', [P.lilac, P.sky, P.rose], 3),
  piece('o_antennae_glow', 'Antenitas Luciérnaga', 'hat_antennae', [P.violet, P.lemon], 2),
  piece('o_chef_mint', 'Gorro de Chef Menta', 'hat_chef', [P.cream, P.mint], 1),
  piece('o_party_stars', 'Gorrito de Estrellas', 'hat_party', [P.violet, P.lemon, P.lemon], 2),
  piece('o_tiara_sea', 'Tiara de Espuma', 'hat_tiara', [P.aqua, P.cloud], 3, { shop: [180, 9] }),
  piece('o_explorer_jungle', 'Sombrero de Selva', 'hat_explorer', [P.moss, P.honey], 2),
  piece('o_sombrero_sky', 'Sombrero de Feria Azul', 'hat_sombrero', [P.cream, P.teal, P.coral], 3),
  // face
  piece('o_glasses_mint', 'Lentes Redondos Menta', 'glasses_round', [P.mint], 1, { shop: [30, 1] }),
  piece('o_glasses_heart', 'Lentes Corazón', 'glasses_heart', [P.rose], 1, { shop: [35, 1] }),
  piece('o_shades_coral', 'Lentes de Sol Coral', 'shades', [P.coral, P.peach], 1),
  piece('o_glasses_star_rose', 'Lentes Estrella Rosa', 'glasses_star', [P.rose], 2),
  piece('o_mustache_funny', 'Bigote Chistoso', 'mustache', [P.honey], 2),
  piece('o_goggles_dive', 'Goggles de Buceo', 'goggles', [P.aqua, P.sky, P.teal], 2, { shop: [100, 6] }),
  // neck
  piece('o_tie_stripes', 'Corbata de Rayas', 'tie', [P.sky, P.cream], 1, { shop: [30, 1] }),
  piece('o_bowtie_elegant', 'Moño Elegante', 'bowtie', [P.violet, P.lemon], 1),
  piece('o_paliacate_sky', 'Paliacate Azul', 'paliacate', [X.denim, P.cream], 1),
  piece('o_necklace_candy', 'Collar de Caramelo', 'necklace', [P.rose, P.lemon], 2),
  piece('o_lei_lilac', 'Collar de Flores Lila', 'lei', [P.lilac, P.cream], 2),
  piece('o_scarf_rainbow', 'Bufanda Arcoíris', 'scarf', [P.rose, P.aqua], 2, { shop: [100, 6] }),
  piece('o_medal_star', 'Medalla de Estrella', 'medal', [P.aqua, P.lemon], 3),
  piece('o_bell_mint', 'Collar Cascabel Menta', 'bell', [P.mint, P.honey], 1),
  // body
  piece('o_shirt_strawberry', 'Playera Fresita', 'shirt', [P.rose, P.cream, X.cherry], 1, { shop: [35, 1] }),
  piece('o_shirt_wave', 'Playera Ola', 'shirt', [P.sky, P.cream, P.aqua], 1),
  piece('o_sweater_mint', 'Suéter Menta', 'sweater', [P.mint, P.cream], 1),
  piece('o_dress_sunflower', 'Vestido Girasol', 'dress', [P.lemon, P.honey, P.leaf], 2),
  piece('o_overalls_sky', 'Overol Azul Cielo', 'overalls', [X.denim, P.cream, P.lemon], 1, { shop: [55, 3] }),
  piece('o_poncho_sunset', 'Jorongo Atardecer', 'poncho', [P.peach, P.coral, P.lemon], 3, { shop: [200, 9] }),
  piece('o_raincoat_rose', 'Impermeable Rosa', 'raincoat', [P.rose, P.cream], 2),
  piece('o_tutu_cloud', 'Tutú Nube', 'tutu', [P.cloud, P.sky], 2),
  piece('o_spacesuit_galaxy', 'Traje Galaxia', 'spacesuit', [X.night, P.lilac, P.lemon], 4),
  piece('o_apron_painter', 'Mandil de Pintor', 'apron', [P.cream, P.aqua], 1, { shop: [45, 3] }),
  piece('o_vest_cozy', 'Chaleco Calientito', 'vest', [P.coral, P.cream], 2),
  // back
  piece('o_backpack_strawberry', 'Mochila Fresa', 'backpack', [P.rose, P.cream, X.cherry], 1, { shop: [50, 3] }),
  piece('o_wings_monarch', 'Alas Monarca', 'wings_butterfly', [X.tangerine, P.cocoa], 3,
    { desc: 'Como las mariposas que viajan cada invierno a los bosques de México.' }),
  piece('o_wings_rainbow', 'Alas Arcoíris', 'wings_butterfly', [P.aqua, P.rose], 4),
  piece('o_cape_storm', 'Capa de Tormenta', 'cape', [P.violet, P.lilac, P.lemon], 3, { shop: [260, 12] }),
  piece('o_cape_brave', 'Capa Valiente', 'cape', [P.berry, P.lemon, P.cream], 2, { shop: [140, 6] }),
  piece('o_guitar_rose', 'Guitarra Rosa', 'guitar', [P.rose, P.cream], 3),
  piece('o_jetpack_mint', 'Cohete Turbo', 'jetpack', [P.mint, P.cream, P.peach], 4),
  piece('o_shell_gold', 'Caparazón Dorado', 'shell', [P.honey, P.lemon], 4),
  piece('o_wings_dew', 'Alas de Rocío', 'wings_fairy', [X.seafoam, P.cloud], 3, { shop: [230, 12] }),
  // hand
  piece('o_flower_big', 'Flor Gigante', 'flower', [P.rose, P.lemon], 1, { shop: [30, 1] }),
  piece('o_flower_sunflower', 'Girasol de Mano', 'flower', [P.lemon, P.cocoa], 2),
  piece('o_maraca_feria', 'Maraca de Feria', 'maraca', [X.rosaMexicano, P.lemon], 1, { shop: [35, 1] }),
  piece('o_maraca_turquoise', 'Maraca Turquesa', 'maraca', [P.aqua, P.lemon], 2),
  piece('o_balloon_mint', 'Globo Menta', 'balloon', [P.mint], 1),
  piece('o_balloon_lilac', 'Globo Lila', 'balloon', [P.lilac], 1, { shop: [30, 1] }),
  piece('o_umbrella_dots', 'Paraguas de Lunares', 'umbrella', [P.rose, P.cloud], 2),
  piece('o_lollipop_rainbow', 'Paleta Arcoíris', 'lollipop', [P.lemon, P.aqua], 2, { shop: [85, 3] }),
  piece('o_icecream_strawberry', 'Helado de Fresa', 'ice_cream', [P.rose, P.cream], 1),
  piece('o_lantern_moon', 'Farolito de Luna', 'lantern', [P.lilac, P.lemon], 3, { shop: [180, 6] }),
  piece('o_wand_heart', 'Varita de Corazón', 'wand_star', [P.rose, P.cream], 3),
  piece('o_net_blue', 'Red Azul', 'net', [P.sky, P.cream], 1),
  piece('o_can_rose', 'Regadera Rosa', 'watering_can', [P.rose, P.cream], 1, { shop: [30, 1] }),
  piece('o_book_stars', 'Libro de Estrellas', 'book', [X.night, P.lemon], 3),
  // feet
  piece('o_sneakers_coral', 'Tenis Coral', 'sneakers', [P.coral, P.cream], 1, { shop: [40, 1] }),
  piece('o_sneakers_lilac', 'Tenis Lila', 'sneakers', [P.lilac, P.cream], 1),
  piece('o_boots_honey', 'Botas Miel', 'boots', [P.honey, P.cocoa], 2),
  piece('o_slippers_sponge', 'Pantuflas Esponja', 'slippers', [P.mint, P.cream], 1, { shop: [40, 1] }),
  piece('o_socks_stripes', 'Calcetas de Rayas', 'socks', [P.rose, P.cream], 1),
  piece('o_sandals_honey', 'Huaraches Miel', 'sandals', [P.honey], 1),
  piece('o_sneakers_galaxy', 'Tenis Galaxia', 'sneakers', [X.night, P.lemon], 4),
];

// ───────────────────────── team: "Guardianes del Faro" (team milestones only) ─────────────────────────

/** In milestone order (50, 170, 260, 370, 700, 1250, 1600 family stars). */
export const TEAM: ItemDef[] = set('col_team', [
  piece('o_team_lantern', 'Farol Guardián', 'lantern', [P.rose, P.lemon], 3,
    { sources: ['event'], desc: 'Lo ganaron juntos con las estrellas de toda la familia.' }),
  piece('o_team_beanie', 'Gorro del Faro', 'hat_beanie', [P.rose, P.cream, P.lemon], 3,
    { sources: ['event'], desc: 'Rayas rosas y crema, como el Faro de Estrellas.' }),
  piece('o_team_raincoat', 'Impermeable del Faro', 'raincoat', [P.cream, P.rose], 3,
    { sources: ['event'], desc: 'Para cuidar la luz del faro con lluvia o con sol.' }),
  piece('o_team_cape', 'Capa del Faro', 'cape', [P.violet, P.lemon, P.lemon], 3,
    { sources: ['event'], desc: 'Brilla como el faro cuando está encendido.' }),
  // Added after release: the long ladder (700, 1250, 1600 family stars).
  piece('o_team_scarf', 'Bufanda del Faro', 'scarf', [P.rose, P.cream], 3,
    { sources: ['event'], desc: 'Calientita, para las noches de cuidar el faro.' }),
  piece('o_team_boots', 'Botas del Faro', 'boots', [P.violet, P.lemon], 3,
    { sources: ['event'], desc: 'Para subir la escalera del faro de un brinco.' }),
  piece('o_team_crown', 'Corona del Faro', 'hat_crown', [P.lemon, P.violet], 4,
    { sources: ['event'], desc: 'La luz de toda la familia, hecha corona.' }),
]);

// ───────────────────────── fiesta: piñata pieces (Dec 16 – Jan 6) ─────────────────────────

/** In piñata hit-day order (1, 4, 8, 12). */
export const FIESTA: ItemDef[] = set('col_fiesta', [
  piece('o_fiesta_party', 'Gorrito Piñatero', 'hat_party', [X.rosaMexicano, P.lemon, P.aqua], 2,
    { sources: ['event'], season: FIESTA_SEASON, desc: 'Del primer golpe a la piñata.' }),
  piece('o_fiesta_bell', 'Collar Cascabelito', 'bell', [P.berry, X.gold], 2,
    { sources: ['event'], season: FIESTA_SEASON, desc: 'Suena tilín cuando bailas.' }),
  piece('o_fiesta_pinwheel', 'Rehilete de Posada', 'pinwheel', [P.lemon, X.rosaMexicano], 3,
    { sources: ['event'], season: FIESTA_SEASON, desc: 'Gira y gira con el viento de diciembre.' }),
  piece('o_fiesta_cape', 'Capa Piñata', 'cape', [X.rosaMexicano, P.lemon, P.aqua], 3,
    { sources: ['event'], season: FIESTA_SEASON, desc: 'Con picos de colores, como la piñata de estrella.' }),
]);

/** Given once, with the first Rosca de Reyes that is shared (Jan 5–10). */
export const REYES_CROWN: ItemDef = piece('o_reyes_crown', 'Corona de Reyes', 'hat_crown', [X.gold, P.berry], 3,
  { sources: ['event'], season: FIESTA_SEASON, desc: '¡Te salió en la rosca! Brilla como el 6 de enero.' });

/** Las doce uvas: given to whoever eats them (Dec 31 – Jan 6). */
export const MIDNIGHT_HAT: ItemDef = piece('o_midnight_hat', 'Sombrero de Medianoche', 'hat_midnight', [X.night, X.gold, P.lilac], 4,
  { sources: ['event'], desc: 'Con su reloj a las doce en punto. ¡Feliz Año Nuevo!' });

// ───────────────────────── level gifts: "Luces de Aurora" (levels 15, 20, 25, 30) ─────────────────────────

/** In CONFIG.levels.gifts order: one piece at each of the big levels 15, 20, 25 and 30. Never sold, never in boxes. */
export const LEVEL_GIFTS: ItemDef[] = set('col_aurora', [
  piece('o_aurora_wings', 'Alas de Aurora', 'wings_butterfly', [X.jade, P.lilac], 3,
    { sources: ['level'], desc: 'Tu regalo del nivel 15: verdes y lilas, como las luces del cielo.' }),
  piece('o_aurora_wand', 'Varita de Aurora', 'wand_star', [X.seafoam, P.violet], 3,
    { sources: ['level'], desc: 'Tu regalo del nivel 20: su estrella guarda un pedacito de aurora.' }),
  piece('o_aurora_poncho', 'Jorongo de Aurora', 'poncho', [X.jade, P.lilac, P.lemon], 3,
    { sources: ['level'], desc: 'Tu regalo del nivel 25: abriga como una noche de luces.' }),
  piece('o_aurora_crown', 'Corona de Aurora', 'hat_crown', [X.seafoam, P.violet], 3,
    { sources: ['level'], desc: 'Tu regalo del nivel 30: para quien llegó hasta arriba.' }),
]);

// ───────────────────────── boutique of the high levels (sold only, never in boxes) ─────────────────────────

/** Tier 15 goes with the aquarium (a little diver), tier 20 with the carousel (a day at the fair). */
export const HIGH_TIER: ItemDef[] = [
  piece('o_diver_helmet', 'Casco de Buzo', 'hat_astro', [X.seafoam, P.sky, X.tangerine], 3,
    { shop: [230, 15], sources: ['shop'], desc: 'Para saludar a los peces de cerca.' }),
  piece('o_diver_suit', 'Traje de Buzo', 'spacesuit', [X.seafoam, X.tangerine, P.lemon], 3, { shop: [250, 15], sources: ['shop'] }),
  piece('o_boots_reef', 'Botas de Arrecife', 'boots', [X.tangerine, X.seafoam], 2, { shop: [140, 15], sources: ['shop'] }),
  piece('o_tutu_carousel', 'Tutú de Carrusel', 'tutu', [P.rose, P.lemon], 3,
    { shop: [220, 20], sources: ['shop'], desc: 'Gira bonito, como los ponis del carrusel.' }),
  piece('o_umbrella_fair', 'Sombrilla de Feria', 'umbrella', [X.rosaMexicano, P.lemon], 3, { shop: [200, 20], sources: ['shop'] }),
  piece('o_bow_fair', 'Moño de Feria', 'hat_bow', [X.rosaMexicano, P.lemon], 2, { shop: [130, 20], sources: ['shop'] }),
];

// ───────────────────────── friends' pieces (heart levels 3 and 5) ─────────────────────────

export const FRIEND_PIECES: Record<string, { piece1: ItemDef; piece2: ItemDef }> = {
  tula: {
    piece1: piece('o_friend_tula_glasses', 'Lentes de Tula', 'glasses_round', [P.honey], 2,
      { sources: ['friend'], desc: 'Iguales a los de Tula, para leer despacito.' }),
    piece2: piece('o_friend_tula_shell', 'Caparazón de Biblioteca', 'shell', [P.moss, P.honey], 3,
      { sources: ['friend'], desc: 'Un caparazón con placas que parecen libros.' }),
  },
  robin: {
    piece1: piece('o_friend_robin_scarf', 'Bufanda Hello', 'scarf', [P.coral, P.cream], 2,
      { sources: ['friend'], desc: 'Naranja como el pecho de Miss Robin.' }),
    piece2: piece('o_friend_robin_backpack', 'Mochila ABC', 'backpack', [P.coral, P.sky, P.cream], 3,
      { sources: ['friend'], desc: 'Con letritas bordadas: A, B, C.' }),
  },
  castor: {
    piece1: piece('o_friend_castor_cap', 'Gorra de Constructor', 'hat_cap', [P.lemon, P.honey, P.cocoa], 2,
      { sources: ['friend'], desc: 'Para construir cosas grandes, paso a pasito.' }),
    piece2: piece('o_friend_castor_overalls', 'Overol del Taller', 'overalls', [P.honey, P.cream, P.cocoa], 3,
      { sources: ['friend'], desc: 'Tiene bolsas para tornillos y bellotas.' }),
  },
  luna: {
    piece1: piece('o_friend_luna_goggles', 'Goggles de Laboratorio', 'goggles', [P.rose, P.aqua, P.violet], 2,
      { sources: ['friend'], desc: 'Para mirar de cerca cosas muy curiosas.' }),
    piece2: piece('o_friend_luna_cape', 'Capa de Lunas', 'cape', [X.night, P.rose, P.lemon], 3,
      { sources: ['friend'], desc: 'Tiene todas las fases de la luna.' }),
  },
  coco: {
    piece1: piece('o_friend_coco_apron', 'Delantal de Nana Coco', 'apron', [P.peach, P.cream], 2,
      { sources: ['friend'], desc: 'Huele a chocolate caliente.' }),
    piece2: piece('o_friend_coco_crown', 'Corona de Naranjitas', 'hat_flower_crown', [X.tangerine, P.cream, P.leaf], 3,
      { sources: ['friend'], desc: 'Nana Coco dice que da mucha calma.' }),
  },
  tito: {
    piece1: piece('o_friend_tito_bowtie', 'Moño de Tendero', 'bowtie', [P.teal, P.honey], 2,
      { sources: ['friend'], desc: 'Tito lo usa los días de mucha venta.' }),
    piece2: piece('o_friend_tito_vest', 'Chaleco de Mil Bolsas', 'vest', [P.teal, P.honey], 3,
      { sources: ['friend'], desc: 'Caben cosas brillantes en cada bolsa.' }),
  },
  brisa: {
    piece1: piece('o_friend_brisa_goggles', 'Goggles de Piloto', 'goggles', [P.cocoa, P.sky, P.honey], 2,
      { sources: ['friend'], desc: 'Para volar entre las nubes.' }),
    piece2: piece('o_friend_brisa_scarf', 'Bufanda de Viento', 'scarf', [P.sky, P.cloud], 3,
      { sources: ['friend'], desc: 'Larga, larga, para que ondee en el globo.' }),
  },
  mimi: {
    piece1: piece('o_friend_mimi_bag', 'Bolsa de Cartas', 'backpack', [P.rose, P.lemon, P.mint], 2,
      { sources: ['friend'], desc: 'Para llevar cartas a toda la isla.' }),
    piece2: piece('o_friend_mimi_wings', 'Alas de Colibrí', 'wings_fairy', [P.aqua, P.mint], 3,
      { sources: ['friend'], desc: 'Brillan verde y turquesa, como las de Mimi.' }),
  },
  olita: {
    piece1: piece('o_friend_olita_shades', 'Lentes Ola', 'shades', [P.aqua, P.teal], 2,
      { sources: ['friend'], desc: 'Para ver el sol del cayo sin entrecerrar los ojos.' }),
    piece2: piece('o_friend_olita_necklace', 'Collar de Marea', 'necklace', [X.seafoam, P.coral], 3,
      { sources: ['friend'], desc: 'Cuentas de vidrio de mar y una conchita.' }),
  },
  pino: {
    piece1: piece('o_friend_pino_book', 'Libro de Cuentos de Pino', 'book', [P.moss, P.honey], 2,
      { sources: ['friend'], desc: 'Las páginas huelen a bosque.' }),
    piece2: piece('o_friend_pino_lantern', 'Farol de Cuentos', 'lantern', [P.moss, P.lemon], 3,
      { sources: ['friend'], desc: 'Su luz hace que los cuentos se oigan mejor.' }),
  },
  estela: {
    piece1: piece('o_friend_estela_cap', 'Gorro de Estrella', 'hat_beanie', ['#B9A4F0', P.cream, P.lemon], 2,
      { sources: ['friend'], desc: 'Suavecito y lila, con una estrella amarilla en la punta.' }),
    piece2: piece('o_friend_estela_scarf', 'Bufanda de Constelaciones', 'scarf', ['#3B3A7A', P.lemon], 3,
      { sources: ['friend'], desc: 'Azul de noche, con rayitas amarillas de estrella fugaz.' }),
  },
  mora: {
    piece1: piece('o_friend_mora_hat', 'Sombrero de Moritas', 'hat_mora', ['#B49CF2', '#74C98A', '#D9568A'], 2,
      { sources: ['friend'], desc: 'La punta se dobla solita cuando piensa.' }),
    piece2: piece('o_friend_mora_shawl', 'Chal de Hojas', 'leaf_shawl', ['#74C98A', '#B7E89A', '#D9568A'], 3,
      { sources: ['friend'], desc: 'Huele a bosque después de la lluvia.' }),
  },
  cuarzo: {
    piece1: piece('o_friend_cuarzo_pendant', 'Collar de Geoda', 'geode_pendant', ['#A88BEA', '#B9825A', P.honey], 2,
      { sources: ['friend'], desc: 'La mitad de una geoda. La otra mitad la trae Cuarzo.' }),
    piece2: piece('o_friend_cuarzo_shell', 'Caparazón de Cristal', 'shell_crystal', ['#8E9BE4', '#FF9CC8', '#8FD8F7'], 3,
      { sources: ['friend'], desc: 'Como el de Cuarzo, con cristales que brillan de noche.' }),
  },
};

/** Mora's prizes: a page of her recipe book brewed (src/data/potions.ts). Never sold, never in a box. */
export const POTION_PIECES: ItemDef[] = [
  piece('o_potion_wand', 'Varita de Burbujas', 'bubble_wand', [P.lilac, P.aqua], 3, { sources: ['friend'], desc: 'Regalo de Mora. Siempre tiene una burbuja lista.' }),
  piece('o_potion_broom', 'Escoba Estelar', 'broom', [X.chestnut, P.lemon, P.violet], 4, { sources: ['friend'], desc: 'Regalo de Mora. Barre las estrellas que se caen.' }),
];

/** Secretos: every secret found, and every duck (src/data/secrets.ts). Never sold, never in a box. */
export const SECRET_PIECES: ItemDef[] = [
  piece('o_glasses_secret', 'Lentes de Incógnito', 'glasses_secret', [P.ink, '#FFC2A8', P.cocoa], 4, { sources: ['event'], desc: 'Con nariz y bigote. Nadie sabrá quién eres.' }),
  piece('o_hat_duck', 'Patito en la Cabeza', 'hat_duck', ['#FFD84F', '#FF9A4D'], 4, { sources: ['event'], desc: 'Le gusta la vista desde allá arriba. ¡Cuac!' }),
];

/** Tula's prize: every story of "Cuentos para soñar" read (src/data/stories/meta.ts). Never sold, never in a box. */
export const LIBRARY_PIECES: ItemDef[] = [
  piece('o_wings_story', 'Alas de Cuento', 'wings_story', ['#7C62C8', '#FFF4DC', '#FFD36A'], 4, { sources: ['friend'], desc: 'Regalo de Tula. Cada pluma es una página que ya leíste.' }),
];

/** Geodas: the twelve gems found (CONFIG.geodes.prize). Never sold, never in a box. */
export const GEODE_PIECES: ItemDef[] = [
  piece('o_gem_crown', 'Corona de las Doce Gemas', 'gem_crown', [X.gold, P.cream], 4, { sources: ['friend'], desc: 'Regalo de Cuarzo. En cada pico brilla una gema que tú encontraste.' }),
];

/** La abejita que deletrea: the 4th, the 8th and the 10th jar (CONFIG.bee.prizes). Never sold, never in a box. */
export const BEE_PIECES: ItemDef[] = [
  piece('o_wand_honey', 'Palito de Miel', 'wand_honey', ['#D9A066', '#FFB938'], 3, { sources: ['friend'], desc: 'Regalo de Abecé, por tus primeros cuatro frascos de miel.' }),
  piece('o_pack_honeypot', 'Mochila de Miel', 'pack_honeypot', ['#FFE3A6', '#FFB938', P.cocoa], 3, { sources: ['friend'], desc: 'Regalo de Abecé. Huele a flores y a palabras nuevas.' }),
  piece('o_crown_comb', 'Corona de Panal', 'crown_comb', ['#FFC93C', '#FF9F2E'], 4, { sources: ['friend'], desc: 'Regalo de Abecé. Brilla por tus diez frascos llenos.' }),
];

/** Pasaporte de inglés: for the 5th, the 13th and the 26th stamp (src/data/chats/index.ts). Never sold, never in a box. */
export const PASSPORT_PIECES: ItemDef[] = [
  piece('o_pass_tag', 'Gafete de Viaje', 'tag_luggage', ['#5FC4DA', '#7C6BD6', X.gold], 2, { sources: ['friend'], desc: 'Por tus primeros sellos. Dice: aquí viaja alguien que habla inglés.' }),
  piece('o_pass_hat', 'Gorro de Aviador', 'hat_aviator', ['#B5714A', '#FFF1D9', '#8FD8F2'], 3, { sources: ['friend'], desc: 'Calientito por dentro, y con gafas para las nubes.' }),
  piece('o_pass_case', 'Maletita Viajera', 'pack_suitcase', ['#5FC9C4', '#B5714A', X.gold], 3, { sources: ['friend'], desc: 'Cada calcomanía es de una plática que tuviste.' }),
];

/** What "El secreto del Faro" gives (src/data/campaign). Never sold, never in a box. */
export const STORY_PIECES: ItemDef[] = [
  piece('o_camp_hat', 'Gorra de Detective', 'hat_detective', ['#D9B48A', '#A8744E', P.berry], 3, { sources: ['quest'], desc: 'Era de la tía Casilda de Tula. Resolvió el caso del queso perdido.' }),
  piece('o_camp_cape', 'Capa de Siete Colores', 'cape_rainbow', ['#DDE6FB', P.cloud, X.gold], 4, { sources: ['quest'], desc: 'La hizo Bruma, para cuando tengas frío.' }),
  piece('o_camp_specs', 'Lentes de Abeja', 'glasses_bee', ['#FFC93C', '#3A2A45', '#B7A2FF'], 3, { sources: ['quest'], desc: 'Un invento de la Doctora Luna. Con ellos se ven los dibujos secretos de las flores.' }),
];

export const OUTFITS: ItemDef[] = [
  ...STARTER,
  ...Object.values(POOL_SETS).flat(),
  ...LOOSE,
  ...HIGH_TIER,
  ...TEAM,
  ...FIESTA,
  REYES_CROWN,
  MIDNIGHT_HAT,
  ...LEVEL_GIFTS,
  ...Object.values(FRIEND_PIECES).flatMap(f => [f.piece1, f.piece2]),
  ...POTION_PIECES,
  ...LIBRARY_PIECES,
  ...SECRET_PIECES,
  ...GEODE_PIECES,
  ...BEE_PIECES,
  ...PASSPORT_PIECES,
  ...STORY_PIECES,
];
