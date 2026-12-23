/**
 * Las doce uvas (docs/GAME_DESIGN.md "Las doce uvas"): from Dec 31 to Jan 6 a paper moon is tied over the beach and
 * a bowl of grapes waits under it, one for each month of the year that begins. The months are asked for in Spanish
 * and the grapes say them in English. Afterwards: three wishes, and all the fireworks one wants.
 *
 * Ids are forever: the wishes are saved by theirs.
 */
import type { GrapeMonth, GrapesCatalog, GrapeWish } from './schema';

/** January to December. `clues` never say the name; `clueEn` is what the older players hear. */
export const GRAPE_MONTHS: GrapeMonth[] = [
  { es: 'enero', en: 'January', clues: ['El primer mes del año.', 'El mes de los Reyes Magos.'], clueEn: 'The first month of the year.' },
  { es: 'febrero', en: 'February', clues: ['El mes más cortito del año.', 'El mes del amor y la amistad.'], clueEn: 'The shortest month of the year.' },
  { es: 'marzo', en: 'March', clues: ['El mes en que empieza la primavera.', 'El tercer mes del año.'], clueEn: 'Spring begins in this month.' },
  { es: 'abril', en: 'April', clues: ['El mes del Día de las Niñas y los Niños.', 'El mes que va después de marzo.'], clueEn: 'It comes right after March.' },
  { es: 'mayo', en: 'May', clues: ['El mes del Día de las Madres.', 'El mes que va antes de junio.'], clueEn: 'Its name has only three letters.' },
  { es: 'junio', en: 'June', clues: ['El mes en que empieza el verano.', 'El sexto mes del año.'], clueEn: 'Summer begins in this month.' },
  { es: 'julio', en: 'July', clues: ['El séptimo mes del año.', 'El mes que va antes de agosto.'], clueEn: 'It comes right before August.' },
  { es: 'agosto', en: 'August', clues: ['El mes en que regresamos a la escuela.', 'El octavo mes del año.'], clueEn: 'The eighth month of the year.' },
  { es: 'septiembre', en: 'September', clues: ['El mes del Grito de Independencia.', 'El mes en que empieza el otoño.'], clueEn: 'Mexico\'s Independence Day is in this month.' },
  { es: 'octubre', en: 'October', clues: ['El décimo mes del año.', 'El mes que va después de septiembre.'], clueEn: 'The tenth month of the year.' },
  { es: 'noviembre', en: 'November', clues: ['El mes del Día de Muertos.', 'El mes que va antes de diciembre.'], clueEn: 'Day of the Dead is in this month.' },
  { es: 'diciembre', en: 'December', clues: ['El mes de las posadas y la Navidad.', 'El último mes del año.'], clueEn: 'The last month of the year.' },
];

/** Wishes to choose from. `fire` is the shape in which each one bursts in the sky; `task` helps a parent to make it come true. */
export const WISHES: GrapeWish[] = [
  { id: 'leer', text: 'Leer más cuentos', icon: 'book', fire: 'book', task: { title: 'Leer un cuento', category: 'lectura' } },
  { id: 'bici', text: 'Andar mucho en bici', icon: 'bike', fire: 'bike', task: { title: 'Andar en bici', category: 'cuerpo' } },
  { id: 'nadar', text: 'Aprender a nadar', icon: 'water', fire: 'fish', task: { title: 'Practicar natación', category: 'cuerpo' } },
  { id: 'amistades', text: 'Hacer nuevas amistades', icon: 'heart', fire: 'smile', task: { title: 'Jugar con alguien nuevo', category: 'otro' } },
  { id: 'familia', text: 'Abrazar más a mi familia', icon: 'hug', fire: 'hearts', task: { title: 'Dar un abrazo a alguien de la familia', category: 'familia' } },
  { id: 'pintar', text: 'Dibujar y pintar', icon: 'paint', fire: 'palette', task: { title: 'Hacer un dibujo', category: 'creatividad' } },
  { id: 'musica', text: 'Aprender una canción', icon: 'note', fire: 'note', task: { title: 'Practicar una canción', category: 'creatividad' } },
  { id: 'cocinar', text: 'Cocinar algo rico', icon: 'bowl', fire: 'cake', task: { title: 'Ayudar a cocinar', category: 'hogar' } },
  { id: 'animales', text: 'Cuidar a los animales', icon: 'paw', fire: 'paw', task: { title: 'Cuidar a un animalito', category: 'hogar' } },
  { id: 'plantas', text: 'Sembrar una planta', icon: 'flower', fire: 'flower', task: { title: 'Regar las plantas', category: 'hogar' } },
  { id: 'jugar', text: 'Jugar más al aire libre', icon: 'ball', fire: 'ball', task: { title: 'Jugar al aire libre', category: 'cuerpo' } },
  { id: 'ayudar', text: 'Ayudar más en casa', icon: 'home', fire: 'house', task: { title: 'Ayudar en casa', category: 'hogar' } },
];

export const GRAPES: GrapesCatalog = {
  months: GRAPE_MONTHS, wishes: WISHES,
  hat: 'o_midnight_hat', clock: 'fu_moon_clock',
};

/** Who gives the party, and what Miss Robin says in it. One bubble each. */
export const GRAPES_HOST = 'robin' as const;
export const GRAPES_SAY = {
  /** The very first time, on the last night of the year and after it. */
  hello: 'Una uva por cada mes del año. ¡Las doce, y pides tres deseos!',
  how: 'Yo te digo el mes. Tú toca su uva en inglés.',
  /** The same for the older players, who get a clue instead of the name. */
  howClues: 'Yo te doy una pista. Tú toca la uva de ese mes.',
  again: '¿Otra vez las doce? ¡Ahora con pistas!',
  no: ['Esa uva es otro mes. ¡Busca otra vez!', '¡Casi! Escucha cómo se llama esa.', 'Mmm, esa no. ¡Prueba otra!'],
  half: '¡Medio año! Ya van seis.',
  last: '¡La última uva!',
  midnight: '¡Feliz Año Nuevo!',
  midnightEn: 'Happy New Year!',
  wish: 'Ahora pide tres deseos. ¡Cada uno sube al cielo!',
  wished: '¡Ahí van tus deseos! En febrero Mimi te los recuerda.',
  sky: 'Toca el cielo. ¡Los cohetes salen donde tú quieras!',
} as const;

/** What the fingers can launch once the grapes are eaten, in the order of the buttons. `null` = a surprise. */
export const SKY_SHAPES = [null, 'heart', 'star', 'flower', 'cat', 'smile', 'spiral', 'grapes', 'moon', 'butterfly'] as const;
export const SKY_NAMES: Record<string, { es: string; en: string }> = {
  heart: { es: 'corazón', en: 'heart' }, star: { es: 'estrella', en: 'star' }, flower: { es: 'flor', en: 'flower' }, cat: { es: 'gatito', en: 'cat' },
  smile: { es: 'carita feliz', en: 'smile' }, spiral: { es: 'espiral', en: 'spiral' }, grapes: { es: 'uvas', en: 'grapes' }, moon: { es: 'luna', en: 'moon' },
  butterfly: { es: 'mariposa', en: 'butterfly' },
  /** The button of `null`. */
  surprise: { es: 'sorpresa', en: 'surprise' },
};
