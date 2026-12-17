/**
 * Collections: sets of 4 outfit pieces (each in a different slot). Completing one pays its bonus
 * once. The pieces are defined in items/outfits.ts (each piece carries `outfit.collection`).
 *
 * The design does not fix collection bonuses; they are set here: 20 pearls + 10 per rarity point
 * of the four pieces, and 25 XP (a set of four Común pieces pays 60 pearls, a fancy set ~120).
 * The team and fiesta sets add a box because they take many days to finish.
 */
import type { CollectionDef, ItemDef, Reward } from '../core/types';
import { FIESTA, POOL_SETS, TEAM } from './items/outfits';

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
];

const PIECES: Record<string, ItemDef[]> = { ...POOL_SETS, col_team: TEAM, col_fiesta: FIESTA };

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
