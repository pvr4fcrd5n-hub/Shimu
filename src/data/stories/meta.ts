/**
 * The library's catalogue: every story's cover, in the order the shelf shows them. Always loaded
 * (small); the texts are in ./text and come when the library opens. Ids are forever.
 */
import type { ShelfMeta, StoryMeta } from './types';

export const SHELVES: ShelfMeta[] = [
  { id: 'isla', name: 'Cuentos de la isla', prize: 'fu_book_lamp' },
  { id: 'noche', name: 'Cuentos para soñar', prize: 'o_wings_story' },
  { id: 'lunaria', name: 'Cuentos de Lunaria', prize: 'fu_moon_mirror' },
  { id: 'ingles', name: 'Cuentos en inglés', prize: 'fu_reading_nest', lang: 'en' },
  { id: 'cine', name: 'Cine Luciérnaga', prize: 'fu_projector', film: true },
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
  // ── Cuentos de Lunaria: written by a family for their girls; the people in them are the players (./family.ts) ──
  { id: 'lu_espejo', title: 'El Espejo de Luna', english: 'The Moon Mirror', shelf: 'lunaria', level: 4, parts: 5, starring: 'Con {a} y {b}', cover: { color: '#6E56B8', trim: '#E9E4FF', emblem: 'moon' } },
  { id: 'lu_tercera', title: 'La Tercera Luna', english: 'The Third Moon', shelf: 'lunaria', level: 4, parts: 6, starring: 'Con {a}, {b} y {c}', cover: { color: '#4C5FB0', trim: '#DCE6FF', emblem: 'heart' } },
  { id: 'lu_traganombres', title: 'El Traganombres', english: 'The Name Swallower', shelf: 'lunaria', level: 4, parts: 6, starring: 'Con {a}, {b}, {c}, su hermano mayor {bro}, {papa}, {mama}… y {fox}', cover: { color: '#6C6A86', trim: '#F1F0FA', emblem: 'cloud' } },
  { id: 'lu_zorra', title: 'La Zorra que Esperaba', english: 'The Fox Who Waited', shelf: 'lunaria', level: 4, parts: 6, starring: 'Con {a}, {b}, {c}, {bro}, {papa}, {mama}, {fox}… y la abuela', cover: { color: '#C27A54', trim: '#FFF0D2', emblem: 'paw' } },
  { id: 'lu_espejos_rotos', title: 'El Chico que Rompía Espejos', english: 'The Boy Who Broke Mirrors', shelf: 'lunaria', level: 4, parts: 7, starring: 'Con {c}, {a}, {b} y {fox}', cover: { color: '#2F5E86', trim: '#D3F0FA', emblem: 'snow' } },
  { id: 'lu_estrella', title: 'La Estrella que se Caía', english: 'The Star That Kept Falling', shelf: 'lunaria', level: 4, parts: 6, starring: 'Con {a}, {b}, {c}, {fox}, la abuela, {papa}, {mama}… y Chispa', cover: { color: '#3A3F7E', trim: '#FFDE82', emblem: 'star' } },
  // ── Cuentos en inglés: one for each unit of the English packs (ingles2-repaso, ingles2-nuevo), with its sounds and its grammar ──
  { id: 'en_drum', title: 'Ten Little Taps', english: 'Ten Little Taps', spanish: 'Diez golpecitos', lang: 'en', shelf: 'ingles', level: 1, cover: { color: '#E0785C', trim: '#FFE6A8', emblem: 'star' } },
  { id: 'en_skunk', title: 'The Pink Skunk', english: 'The Pink Skunk', spanish: 'La zorrillita rosa', lang: 'en', shelf: 'ingles', level: 1, cover: { color: '#E583B4', trim: '#FFF3FA', emblem: 'paw' } },
  { id: 'en_wave', title: 'Six Big Splashes', english: 'Six Big Splashes', spanish: 'Seis chapuzones', lang: 'en', shelf: 'ingles', level: 1, wild: true, cover: { color: '#3E9CC9', trim: '#FFE9C0', emblem: 'shell' } },
  { id: 'en_van', title: 'The Van That Went Up', english: 'The Van That Went Up', spanish: 'La camioneta que subió', lang: 'en', shelf: 'ingles', level: 2, cover: { color: '#5E8FD6', trim: '#FFD98A', emblem: 'cloud' } },
  { id: 'en_sneeze', title: "Don't Sneeze, Olita!", english: "Don't Sneeze, Olita!", spanish: '¡No estornudes, Olita!', lang: 'en', shelf: 'ingles', level: 2, cover: { color: '#8A6FCB', trim: '#C9F2DE', emblem: 'key' } },
  { id: 'en_blue', title: 'Somebody Small and Blue', english: 'Somebody Small and Blue', spanish: 'Alguien pequeño y azul', lang: 'en', shelf: 'ingles', level: 2, wild: true, cover: { color: '#2F9C9C', trim: '#FFF0C8', emblem: 'bottle' } },
  { id: 'en_eggs', title: 'Whose Eggs Are These?', english: 'Whose Eggs Are These?', spanish: '¿De quién son estos huevos?', lang: 'en', shelf: 'ingles', level: 2, cover: { color: '#6BAE5C', trim: '#FFF6D6', emblem: 'flower' } },
  { id: 'en_hat', title: 'The Best Bad Day', english: 'The Best Bad Day', spanish: 'El mejor día malo', lang: 'en', shelf: 'ingles', level: 2, wild: true, cover: { color: '#C98A3E', trim: '#FFF1CE', emblem: 'sun' } },
  // ── Cine Luciérnaga: short films, one premiere a day in this order ──
  { id: 'film_dia_noche', title: '¿Por qué hay día y noche?', english: 'Why Is There Day and Night?', shelf: 'cine', level: 2, cover: { color: '#3F62B8', trim: '#FFE27A', emblem: 'sun' } },
  { id: 'film_dinosaurios', title: '¿Qué pasó con los dinosaurios?', english: 'What Happened to the Dinosaurs?', shelf: 'cine', level: 2, cover: { color: '#3E8E6B', trim: '#FFE08A', emblem: 'print' } },
  { id: 'film_abejas', title: 'Las abejas y las flores', english: 'Bees and Flowers', shelf: 'cine', level: 2, cover: { color: '#E0A03C', trim: '#FFF6DC', emblem: 'flower' } },
  { id: 'film_videojuego', title: '¿Cómo se hace un videojuego?', english: 'How Is a Video Game Made?', shelf: 'cine', level: 2, cover: { color: '#5B4FC4', trim: '#9DF2E0', emblem: 'pixel' } },
  { id: 'film_gota', title: 'El viaje de una gota', english: 'The Journey of a Drop', shelf: 'cine', level: 2, cover: { color: '#3F93C4', trim: '#D6F4FF', emblem: 'drop' } },
  { id: 'film_volcan', title: 'El volcán que respira', english: 'The Breathing Volcano', shelf: 'cine', level: 2, cover: { color: '#9A4A3C', trim: '#FFC86E', emblem: 'volcano' } },
  { id: 'film_monarca', title: 'El gran viaje de la mariposa monarca', english: 'The Great Journey of the Monarch', shelf: 'cine', level: 2, cover: { color: '#D9743A', trim: '#FFF0D2', emblem: 'butterfly' } },
  { id: 'film_luna', title: 'Las caras de la Luna', english: 'The Faces of the Moon', shelf: 'cine', level: 2, cover: { color: '#3F3F88', trim: '#FFF1C6', emblem: 'moon' } },
  { id: 'film_cacao', title: 'Del cacao al chocolate', english: 'From Cacao to Chocolate', shelf: 'cine', level: 2, cover: { color: '#7E4A34', trim: '#FFE3B8', emblem: 'cup' } },
  { id: 'film_corazon', title: 'Tu corazón nunca descansa', english: 'Your Heart Never Rests', shelf: 'cine', level: 2, cover: { color: '#C9486A', trim: '#FFE3EA', emblem: 'heart' } },
  { id: 'film_planetas', title: 'Ocho planetas y un Sol', english: 'Eight Planets and One Sun', shelf: 'cine', level: 2, cover: { color: '#4A3A8E', trim: '#FFD25E', emblem: 'planet' } },
  { id: 'film_botella', title: 'La segunda vida de una botella', english: 'The Second Life of a Bottle', shelf: 'cine', level: 2, cover: { color: '#3F8E6E', trim: '#DDF6DA', emblem: 'bottle' } },
];
