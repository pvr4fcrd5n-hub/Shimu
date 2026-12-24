/**
 * Tiendita stock (seeds and treats), the piñata candy and milestone stickers.
 * Prices (docs/GAME_DESIGN.md §10): seeds 10–20, treats 12–30 pearls.
 * Garden: flowers ripen after 2 watered days, fruit/vegetables after 3; harvest gives 2–3 produce,
 * so every seed pays back a little more than it costs (produce sells at its find rarity).
 *
 * Item ids are saved in profiles: never rename or reuse one.
 */
import type { Hex, ItemDef, ItemId, Rarity } from '../../core/types';
import { P, X } from '../palette';
import { FIESTA_SEASON } from './outfits';

export const MISC_COLORS: Record<ItemId, Hex[]> = {};

export const FLOWER_DAYS = 2;
export const PRODUCE_DAYS = 3;

function seed(id: string, name: string, grows: ItemId, days: number, price: number, colors: Hex[]): ItemDef {
  MISC_COLORS[id] = colors;
  return {
    id, kind: 'seed', name, rarity: 1, price, sources: ['shop'], minLevel: 1,
    seed: { grows, days, model: 'seed_bag' }, model: 'seed_bag',
  };
}

export const SEEDS: ItemDef[] = [
  seed('seed_strawberry', 'Semillas de fresa', 'f_strawberry', PRODUCE_DAYS, 12, [P.mint, X.cherry]),
  seed('seed_carrot', 'Semillas de zanahoria', 'f_carrot', PRODUCE_DAYS, 10, [P.vanilla, X.tangerine]),
  seed('seed_pumpkin', 'Semillas de calabaza', 'f_pumpkin', PRODUCE_DAYS, 20, [P.sand, X.tangerine]),
  seed('seed_daisy', 'Semillas de margarita', 'f_daisy', FLOWER_DAYS, 10, [P.sky, P.cream]),
  seed('seed_tulip', 'Semillas de tulipán', 'f_tulip', FLOWER_DAYS, 12, [P.cream, P.rose]),
  seed('seed_sunflower', 'Semillas de girasol', 'f_sunflower', FLOWER_DAYS, 16, [P.sky, P.lemon]),
  seed('seed_dahlia', 'Semillas de dalia', 'f_dahlia', FLOWER_DAYS, 18, [P.lilac, P.berry]),
];

interface TreatOpts { colors?: Hex[]; season?: { from: string; to: string }; desc?: string; price?: number; sources?: ItemDef['sources'] }

function treat(id: string, name: string, model: string, rarity: Rarity, opts: TreatOpts): ItemDef {
  if (opts.colors) MISC_COLORS[id] = opts.colors;
  const def: ItemDef = { id, kind: 'gift', name, rarity, sources: opts.sources ?? ['shop'], model };
  if (opts.price !== undefined) { def.price = opts.price; def.minLevel = 1; }
  if (opts.season) def.season = opts.season;
  if (opts.desc) def.desc = opts.desc;
  return def;
}

/** Gifts for friends, sold at the Tiendita. */
export const TREATS: ItemDef[] = [
  treat('t_cupcake', 'Pastelito de fresa', 'cupcake', 1, { price: 18, colors: [P.rose, P.cream] }),
  treat('t_cupcake_vanilla', 'Pastelito de vainilla', 'cupcake', 1, { price: 18, colors: [P.cream, P.sky] }),
  treat('t_cookie', 'Galleta de nuez', 'cookie', 1, { price: 12 }),
  treat('t_concha', 'Pan de concha', 'pan_dulce', 1, { price: 14, colors: [P.vanilla], desc: 'Pan dulce recién horneado.' }),
  treat('t_concha_choco', 'Pan de concha de chocolate', 'pan_dulce', 1, { price: 14, colors: [P.cocoa], desc: 'Pan dulce recién horneado.' }),
  treat('t_tamal', 'Tamal calientito', 'tamal', 2, { price: 22 }),
  treat('t_hot_chocolate', 'Chocolate caliente', 'hot_chocolate', 1, { price: 16, colors: [P.rose] }),
  treat('t_tea', 'Tecito de manzanilla', 'tea', 1, { price: 14, colors: [P.mint] }),
  treat('t_honey', 'Frasco de miel', 'honey_jar', 2, { price: 24 }),
  treat('t_bouquet', 'Ramito de flores', 'bouquet', 2, { price: 28, colors: [P.rose, P.cream] }),
  treat('t_ponche', 'Ponche de frutas', 'ponche', 2,
    { price: 20, season: FIESTA_SEASON, desc: 'Calientito, con guayaba, caña y canela.' }),
  treat('t_rosca', 'Rebanada de rosca', 'rosca_slice', 2,
    { price: 26, season: { from: '01-01', to: '01-10' }, desc: 'Para compartir en Día de Reyes.' }),
];

/** Paid by the piñata every fiesta day. Can be given to friends. */
export const CANDY: ItemDef = treat('t_candy', 'Dulce de piñata', 'candy', 1,
  { sources: ['event'], colors: [P.lemon, X.rosaMexicano], desc: '¡Salió volando de la piñata!' });

function sticker(id: string, name: string, colors: Hex[], desc: string, sources: ItemDef['sources']): ItemDef {
  MISC_COLORS[id] = colors;
  return { id, kind: 'sticker', name, rarity: 3, sources, model: 'sticker', desc };
}

/** Keys: 'streak14', 'faro', 'faro_oro', 'constelaciones' and `friend:<npcId>` (see Catalogs.stickers). */
export const STICKERS: Record<string, ItemDef> = {
  streak14: sticker('st_streak14', 'Calcomanía Racha de 14', [P.lemon, P.coral], '¡14 días seguidos!', ['event']),
  faro: sticker('st_faro', 'Calcomanía Faro encendido', [P.violet, P.lemon], 'Entre toda la familia encendieron el faro.', ['event']),
  faro_oro: sticker('st_faro_oro', 'Calcomanía Faro dorado', [P.lemon, P.honey], 'Entre toda la familia juntaron 1600 estrellas.', ['event']),
  constelaciones: sticker('st_constelaciones', 'Calcomanía Cuentaestrellas', [X.night, P.lemon], '¡Encontraste las 12 constelaciones!', ['event']),
  uvas: sticker('st_uvas', 'Calcomanía Doce Uvas', [P.leaf, P.lilac], '¡Te comiste las doce uvas de Año Nuevo!', ['event']),
  rosca: sticker('st_rosca', 'Calcomanía Rosca de Reyes', [P.honey, P.rose], '¡Partiste la Rosca en pedazos iguales!', ['event']),
  fotos: sticker('st_fotos', 'Calcomanía Cámara', [P.aqua, P.rose], '¡Guardaste 20 fotos en tu Álbum!', ['event']),
  'friend:tula': sticker('st_friend_tula', 'Calcomanía de Tula', [P.leaf, P.honey], '¡Cinco corazones de amistad con Tula!', ['friend']),
  'friend:robin': sticker('st_friend_robin', 'Calcomanía de Miss Robin', [P.sky, P.coral], 'Best friends: ¡cinco corazones con Miss Robin!', ['friend']),
  'friend:castor': sticker('st_friend_castor', 'Calcomanía de Castor', [P.honey, P.cocoa], '¡Cinco corazones de amistad con Castor!', ['friend']),
  'friend:luna': sticker('st_friend_luna', 'Calcomanía de la Doctora Luna', [P.violet, P.rose], '¡Cinco corazones de amistad con la Doctora Luna!', ['friend']),
  'friend:coco': sticker('st_friend_coco', 'Calcomanía de Nana Coco', [P.peach, P.cocoa], '¡Cinco corazones de amistad con Nana Coco!', ['friend']),
  'friend:tito': sticker('st_friend_tito', 'Calcomanía de Tito', [P.teal, P.lilac], '¡Cinco corazones de amistad con Tito!', ['friend']),
  'friend:brisa': sticker('st_friend_brisa', 'Calcomanía del Capitán Brisa', [P.sky, P.cloud], '¡Cinco corazones de amistad con el Capitán Brisa!', ['friend']),
  'friend:mimi': sticker('st_friend_mimi', 'Calcomanía de Mimi', [P.mint, P.berry], '¡Cinco corazones de amistad con Mimi!', ['friend']),
  'friend:olita': sticker('st_friend_olita', 'Calcomanía de Olita', [P.aqua, P.sand], '¡Cinco corazones de amistad con Olita!', ['friend']),
  'friend:pino': sticker('st_friend_pino', 'Calcomanía de Pino', [P.moss, P.lemon], '¡Cinco corazones de amistad con Pino!', ['friend']),
  'friend:estela': sticker('st_friend_estela', 'Calcomanía de Estela', [P.lilac, P.lemon], '¡Cinco corazones de amistad con Estela!', ['friend']),
  'friend:cuarzo': sticker('st_friend_cuarzo', 'Calcomanía de Cuarzo', ['#8E9BE4', '#FF9CC8'], '¡Cinco corazones de amistad con Cuarzo!', ['friend']),
  'friend:mora': sticker('st_friend_mora', 'Calcomanía de Mora', ['#8E7BEA', P.mint], '¡Cinco corazones de amistad con Mora!', ['friend']),
};

export const MISC: ItemDef[] = [...SEEDS, ...TREATS, CANDY, ...Object.values(STICKERS)];

/** Fixed stock of the Tiendita de Tito (seasonal treats appear only in their season). */
export const TIENDITA: ItemId[] = [...SEEDS, ...TREATS].map(i => i.id);
