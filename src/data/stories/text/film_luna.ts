import { it, on, place } from '../stage';
import type { StoryBody } from '../types';

/** The small Moon goes round with the Sun on its left; the big one in the frame is what we see from Mexico at that moment. */
const night = place('pueblo', [], { time: 'night' }), space = place('cosmos', [], { time: 'night' });
const sun = it('film_sun', -1, -0.35, { y: 0.55, size: 0.72 });
const trip = (phase: number, go = false) => [
  sun, it('moon_orbit', 0.1, -0.02, { y: 0, size: 0.88, with: go ? { go: true } : { phase } }),
  it('film_moon', 0.64, -0.85, { y: 1.36, size: 0.76, with: go ? { go: true, frame: true } : { phase, frame: true } }),
];

export default {
  id: 'film_luna',
  theatre: true,
  pages: [
    {
      text: 'Mira la [Luna|Moon]. Esta noche está redonda, redonda y toda brillante.',
      scene: night([on('estela', -0.42, 0.3, { look: 'right', does: 'cheer', size: 1.05 }), on('tito', 0.35, 0.35, { look: 'left', does: 'wave' })], [it('film_moon', 0.05, -0.95, { y: 1.15, size: 0.95, with: { phase: 0.5 } })]),
      shot: { y: 0.45, zoom: 1.1 },
    },
    {
      text: 'Otras noches la vemos delgadita, como un [plátano|banana].',
      scene: night([on('estela', -0.42, 0.3, { look: 'right', does: 'think', size: 1.05 }), on('tito', 0.35, 0.35, { does: 'eat' })], [it('film_moon', 0.05, -0.95, { y: 1.15, size: 0.95, with: { phase: 0.86 } }), it('banana', 0.62, 0.5, { y: 0.1, size: 1.1 })]),
      shot: { y: 0.55, zoom: 1.25 },
    },
    {
      text: '¡Y hay [noches|nights] en que no se ve! ¿Quién se la comió?',
      scene: night([on('estela', -0.42, 0.3, { look: 'right', does: 'surprise', size: 1.05 }), on('tito', 0.35, 0.35, { does: 'surprise' }), on('lumi', 0, -0.1, { y: 1.1, from: 'above', does: 'wave', size: 0.8 })], [], 'stars'),
      shot: { y: 0.35, zoom: 1.2 },
    },
    {
      text: '¡Nadie! La [Luna|Moon] es una enorme bola de roca, y siempre está completa.',
      scene: space([on('lumi', -0.6, 0.35, { y: 0.4, look: 'right', does: 'talk', from: 'left' })], [it('film_moon', 0.2, -0.15, { y: 0.45, size: 1.5, with: { sun: 40 } })]),
      shot: { x: 0.1, y: 0.45, zoom: 1.15 },
    },
    {
      text: 'Pero no tiene luz propia. Solita, está [oscura|dark], como cualquier piedra.',
      scene: space([on('lumi', -0.6, 0.35, { y: 0.2, look: 'right', does: 'think' })], [it('film_moon', 0.2, -0.15, { y: 0.45, size: 1.5, with: { sun: 270 } })]),
      shot: { x: 0.1, y: 0.45, zoom: 1.25 },
    },
    {
      text: 'Brilla porque el [Sol|Sun] la alumbra. Siempre alumbra una mitad, y la otra queda oscura.',
      scene: space([on('lumi', -0.3, 0.6, { y: 0.05, look: 'left', does: 'cheer' })], [it('film_sun', -0.94, -0.3, { y: 0.4, size: 1.12 }), it('film_moon', 0.32, -0.15, { y: 0.5, size: 1.4, with: { sun: 180 } })]),
      shot: { x: 0, y: 0.45, zoom: 1.05 },
    },
    {
      text: 'Y la Luna no se queda quieta: viaja alrededor de la [Tierra|Earth], una vuelta y otra más.',
      scene: space([on('lumi', 0.74, 0.62, { y: 0.02, look: 'left', does: 'hop', size: 0.75 })], [sun, it('moon_orbit', 0.12, -0.02, { y: 0.15, size: 0.95, with: { go: true } })]),
      shot: { zoom: 1.05 },
    },
    {
      text: 'Aquí está del lado del Sol. Desde la Tierra vemos su mitad oscura: es la luna [nueva|new].',
      scene: space([on('lumi', 0.78, 0.62, { y: 0.02, look: 'left', does: 'talk', size: 0.75 })], trip(0)),
      shot: { zoom: 1 },
    },
    {
      text: 'Unos días después asoma una orillita de luz. ¡La vemos [crecer|grow]!',
      scene: space([on('lumi', 0.78, 0.62, { y: 0.02, look: 'left', does: 'surprise', size: 0.75 })], trip(0.13)),
      shot: { x: 0.15, y: 0.46, zoom: 1.05 },
    },
    {
      text: 'Una semana después de la luna nueva, vemos la [mitad|half] de su cara. Es el cuarto creciente.',
      scene: space([on('lumi', 0.78, 0.62, { y: 0.02, look: 'left', does: 'nod', size: 0.75 })], trip(0.25)),
      shot: { x: 0.15, y: 0.46, zoom: 1.05 },
    },
    {
      text: 'Y cuando está del otro lado, vemos toda su cara encendida. ¡Luna [llena|full]!',
      scene: space([on('lumi', -0.2, 0.68, { y: 0.02, look: 'right', does: 'dance', size: 0.75 })], trip(0.5), 'sparkles'),
      shot: { x: 0.15, y: 0.46, zoom: 1.05 },
    },
    {
      text: 'Luego vemos [menos|less] y menos. Es el cuarto menguante.',
      scene: space([on('lumi', 0.78, 0.62, { y: 0.02, look: 'left', does: 'sad', mood: 'sleepy', size: 0.75 })], trip(0.75)),
      shot: { x: 0.1, y: 0.5, zoom: 1.05 },
    },
    {
      text: 'De una luna nueva a la siguiente pasan 29 días y medio. ¡Casi un [mes|month]!',
      scene: space([on('lumi', 0.78, 0.62, { y: 0.02, look: 'left', does: 'spin', size: 0.75 })], trip(0, true)),
      shot: { zoom: 1 },
    },
    {
      text: 'Esta noche asómate a la [ventana|window]. ¿Qué cara tendrá la Luna?',
      scene: night([on('you', -0.2, 0.35, { does: 'wave', look: 'right', size: 1.12 }), on('estela', 0.42, 0.2, { look: 'left', does: 'cheer' })], [it('film_moon', -0.05, -0.95, { y: 1.2, size: 0.95, with: { phase: 0.17 } })], 'stars'),
      shot: { y: 0.45, zoom: 1.1 },
    },
  ],
  quiz: [
    { ask: '¿Por qué brilla la Luna?', right: 'Porque el Sol la alumbra', wrong: ['Porque tiene lámparas', 'Porque es de cristal'], page: 6 },
    { ask: '¿Cómo se llama cuando vemos toda su cara encendida?', right: 'Luna llena', wrong: ['Luna nueva', 'Cuarto creciente'], page: 11 },
    { ask: '¿Cuánto pasa de una luna nueva a la siguiente?', right: 'Casi un mes', wrong: ['Un día', 'Un año'], page: 13 },
  ],
} satisfies StoryBody;
