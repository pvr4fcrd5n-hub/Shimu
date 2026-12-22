/**
 * Collections (Colecciones). Two kinds, both completed by owning every piece; completing one pays
 * its bonus once (a find counts once it is in the Álbum, even if it was sold or given away later):
 *  - outfit sets: 4 outfit pieces, each in a different slot. The pieces are defined in
 *    items/outfits.ts (each carries `outfit.collection`).
 *  - furniture sets (docs/GAME_DESIGN.md §8b): 5–6 furniture pieces of mixed kinds sharing a look.
 *    The pieces are defined in items/furniture.ts (each carries `furniture.collection`); sets hold
 *    furniture only, never wallpapers or floors.
 *
 *  - what an island hides (theme `finds:<island>`): eight finds, for a piece of furniture nobody sells.
 *
 * The design does not fix collection bonuses; they are set here: 20 pearls + 10 per rarity point
 * of the pieces, and 25 XP (a set of four Común pieces pays 60 pearls, a fancy set ~120; a furniture
 * set of six pays about 120–150). The team, fiesta and level-gift outfit sets add a box because they
 * take many days to finish.
 */
import type { CollectionDef, ItemDef, Reward } from '../core/types';
import { FINDS } from './items/finds';
import { FIESTA, LEVEL_GIFTS, POOL_SETS, TEAM } from './items/outfits';
import { WARDROBE_SETS } from './items/wardrobe';
import { FURNITURE_SETS } from './items/furniture';
import { ROOM_SETS } from './items/rooms';
import { GARDEN_SETS } from './items/garden';

interface Meta { id: string; name: string; theme: string; extra?: Partial<Reward> }

const META: Meta[] = [
  { id: 'col_cozy', name: 'Domingo Calientito', theme: 'cozy' },
  { id: 'col_explorer', name: 'Expedición', theme: 'explorer' },
  { id: 'col_beach', name: 'Día de Playa', theme: 'beach' },
  { id: 'col_garden', name: 'Jardín Feliz', theme: 'garden' },
  { id: 'col_space', name: 'Viaje a las Estrellas', theme: 'space' },
  { id: 'col_bakery', name: 'Panadería', theme: 'bakery' },
  { id: 'col_rain', name: 'Día de Lluvia', theme: 'rain' },
  { id: 'col_sports', name: 'Equipo Brinco', theme: 'sports' },
  { id: 'col_music', name: 'Banda Musical', theme: 'music' },
  { id: 'col_sleepover', name: 'Pijamada', theme: 'sleepover' },
  { id: 'col_fairytale', name: 'Érase una Vez', theme: 'fairytale' },
  { id: 'col_magic', name: 'Pequeña Magia', theme: 'magic' },
  { id: 'col_bugs', name: 'Bichos y Mariposas', theme: 'bugs' },
  { id: 'col_candy', name: 'Dulcería', theme: 'candy' },
  { id: 'col_mexico', name: 'Colores de México', theme: 'mexico' },
  { id: 'col_winter', name: 'Invierno de Nubes', theme: 'winter' },
  { id: 'col_rainbow', name: 'Arcoíris', theme: 'rainbow' },
  { id: 'col_picnic', name: 'Día de Picnic', theme: 'picnic' },
  { id: 'col_birthday', name: 'Cumpleaños Feliz', theme: 'birthday' },
  { id: 'col_reading', name: 'Club de Lectura', theme: 'reading' },
  { id: 'col_coral', name: 'Tesoros de Coral', theme: 'island:coral' },
  { id: 'col_bosque', name: 'Paseo entre Hongos', theme: 'island:bosque' },
  { id: 'col_team', name: 'Guardianes del Faro', theme: 'team', extra: { boxes: ['big'] } },
  { id: 'col_fiesta', name: 'Noches de Posada', theme: 'fiesta', extra: { boxes: ['medium'] } },
  { id: 'col_aurora', name: 'Luces de Aurora', theme: 'level', extra: { boxes: ['big'] } },
  // ── furniture sets (theme `room:<look>`) ──
  { id: 'col_room_nubes', name: 'Cuarto de Nubes', theme: 'room:nubes' },
  { id: 'col_room_marino', name: 'Cuarto Marino', theme: 'room:marino' },
  { id: 'col_room_bosque', name: 'Cuarto del Bosque', theme: 'room:bosque' },
  { id: 'col_room_estelar', name: 'Cuarto Estelar', theme: 'room:estelar' },
  { id: 'col_room_juegos', name: 'Cuarto de Juegos', theme: 'room:juegos' },
  { id: 'col_room_capitan', name: 'Tesoros del Capitán', theme: 'room:capitan' },
  { id: 'col_room_posada', name: 'Cuarto de Posada', theme: 'room:posada' },
  // ── garden sets (theme `garden:<look>`; furniture too, for the garden) ──
  { id: 'col_garden_cuento', name: 'Jardín de Cuento', theme: 'garden:cuento' },
  { id: 'col_garden_juegos', name: 'Patio de Juegos', theme: 'garden:juegos' },
  // ── the big wardrobe (items/wardrobe.ts) ──
  { id: 'col_dino', name: 'Dinosaurio Dormilón', theme: 'dino' },
  { id: 'col_shark', name: 'Tiburón Buena Onda', theme: 'shark' },
  { id: 'col_folklor', name: 'Baile de Listones', theme: 'folklor' },
  { id: 'col_gala', name: 'Noche de Gala', theme: 'gala' },
  { id: 'col_super', name: 'Súper Brinco', theme: 'super' },
  { id: 'col_bee', name: 'Abejita Trabajadora', theme: 'bee' },
  { id: 'col_rock', name: 'Banda de Garage', theme: 'rock' },
  { id: 'col_ranch', name: 'Rancho Feliz', theme: 'ranch' },
  { id: 'col_skate', name: 'Patinaje de Invierno', theme: 'skate' },
  // ── two more rooms (items/rooms.ts) ──
  { id: 'col_room_castillo', name: 'Cuarto de Castillo', theme: 'room:castillo' },
  { id: 'col_room_dino', name: 'Cuarto de Dinosaurios', theme: 'room:dino' },
  // ── what Laguna Cristal hides: nothing in it asks for an hour, luck in a box or pearls ──
  { id: 'col_laguna', name: 'Brillos de la Laguna', theme: 'finds:numeros', extra: { pearls: 60, items: [{ item: 'fu_lamp_geode', qty: 1 }] } },
];

/** The finds of an island that make a collection, easiest first. */
const LAGUNA = ['f_smooth_pebble', 'f_water_lily', 'f_shiny_snail', 'f_crystal_point', 'f_crystal_flower', 'f_crystal_dragonfly', 'f_mini_geode', 'f_moon_drop'];

const PIECES: Record<string, ItemDef[]> = { col_laguna: LAGUNA.map(id => FINDS.find(f => f.id === id)!), ...POOL_SETS, ...WARDROBE_SETS, col_team: TEAM, col_fiesta: FIESTA, col_aurora: LEVEL_GIFTS, ...FURNITURE_SETS, ...ROOM_SETS, ...GARDEN_SETS };

export const COLLECTION_BONUS = { base: 20, perRarity: 10, xp: 25 } as const;

function bonus(pieces: ItemDef[], extra?: Partial<Reward>): Reward {
  const sum = pieces.reduce((n, p) => n + p.rarity, 0);
  return { pearls: COLLECTION_BONUS.base + COLLECTION_BONUS.perRarity * sum, xp: COLLECTION_BONUS.xp, ...extra };
}

export const COLLECTIONS: CollectionDef[] = META.map(m => {
  const pieces = PIECES[m.id];
  if (!pieces) throw new Error(`collection ${m.id} has no pieces`);
  return { id: m.id, name: m.name, theme: m.theme, pieces: pieces.map(p => p.id), bonus: bonus(pieces, m.extra) };
});

/** Is this a furniture set (its pieces are furniture, not outfit pieces)? */
export const isFurnitureCollection = (c: CollectionDef): boolean => /^(room|garden):/.test(c.theme ?? '');

/** Is this one of finds (what an island hides)? */
export const isFindCollection = (c: CollectionDef): boolean => !!c.theme?.startsWith('finds:');
