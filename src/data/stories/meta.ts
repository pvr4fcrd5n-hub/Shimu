/**
 * The library's catalogue: every story's cover, in the order the shelf shows them. Always loaded
 * (small); the texts are in ./text and come when the library opens. Ids are forever.
 */
import type { ShelfMeta, StoryMeta } from './types';

export const SHELVES: ShelfMeta[] = [
  { id: 'isla', name: 'Cuentos de la isla', prize: 'fu_book_lamp' },
  { id: 'noche', name: 'Cuentos para soñar', prize: 'o_wings_story' },
];

export const STORIES: StoryMeta[] = [
  // ── Cuentos de la isla ──
  { id: 'farolito', title: 'El farolito que tenía sueño', english: 'The Sleepy Little Lighthouse', shelf: 'isla', level: 1, cover: { color: '#4F7FC4', trim: '#FFE27A', emblem: 'moon' } },
  { id: 'moneda', title: 'Tito y la moneda que rodaba', english: 'Tito and the Rolling Coin', shelf: 'isla', level: 1, cover: { color: '#E07A5A', trim: '#FFE9B0', emblem: 'sun' } },
  { id: 'semilla', title: 'La semilla impaciente', english: 'The Impatient Seed', shelf: 'isla', level: 1, cover: { color: '#5BA870', trim: '#FFF0B8', emblem: 'leaf' } },
  { id: 'calcetin', title: 'Mora y la poción que olía a calcetín', english: 'Mora and the Smelly Potion', shelf: 'isla', level: 2, cover: { color: '#8E6BC4', trim: '#B6ECC4', emblem: 'drop' } },
  { id: 'castillo', title: 'El castillo sin puerta', english: 'The Castle with No Door', shelf: 'isla', level: 2, cover: { color: '#D9954A', trim: '#FFF3D0', emblem: 'crown' } },
  { id: 'pulpo', title: 'Olita y el pulpo que se escondía', english: 'Olita and the Hiding Octopus', shelf: 'isla', level: 2, wild: true, cover: { color: '#2F9FA8', trim: '#FFD0C2', emblem: 'shell' } },
  { id: 'carta', title: 'La carta que se perdió', english: 'The Lost Letter', shelf: 'isla', level: 2, wild: true, cover: { color: '#D8607C', trim: '#FFE3EA', emblem: 'letter' } },
  { id: 'bosque', title: 'El bosque que roncaba', english: 'The Snoring Forest', shelf: 'isla', level: 2, wild: true, cover: { color: '#3E7F63', trim: '#E9F3B0', emblem: 'paw' } },
  // ── Cuentos para soñar ──
  { id: 'nube', title: 'La nube que guardaba su agua', english: 'The Cloud That Kept Its Water', shelf: 'noche', level: 1, cover: { color: '#6FA9DE', trim: '#FFFFFF', emblem: 'cloud' } },
  { id: 'luna', title: 'La luna quiere jugar', english: 'The Moon Wants to Play', shelf: 'noche', level: 1, cover: { color: '#5A55B0', trim: '#FFE9A6', emblem: 'moon' } },
  { id: 'mil', title: 'Estela cuenta hasta mil', english: 'Estela Counts to One Thousand', shelf: 'noche', level: 2, cover: { color: '#C06FB0', trim: '#FFF2B8', emblem: 'star' } },
  { id: 'dragon', title: 'El dragoncito que estornudaba estrellas', english: 'The Dragon Who Sneezed Stars', shelf: 'noche', level: 2, wild: true, cover: { color: '#C9584E', trim: '#FFD978', emblem: 'star' } },
  { id: 'telescopio', title: 'El secreto del Gran Telescopio', english: 'The Secret of the Great Telescope', shelf: 'noche', level: 3, wild: true, cover: { color: '#37508F', trim: '#9FE0F0', emblem: 'key' } },
  { id: 'viajera', title: 'La isla que viajaba', english: 'The Traveling Island', shelf: 'noche', level: 3, wild: true, cover: { color: '#2E8C8C', trim: '#FFE0A0', emblem: 'heart' } },
];
