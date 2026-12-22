import { it, on, place } from '../stage';
import type { StoryBody } from '../types';

/** Cine Luciérnaga: a trip with one red blood cell, from the heart to the lungs, to a leg that runs, and home. */
const field = place('meadow');
const inside = place('insides');
const river = place('vessel');
const lungs = place('vessel', [], { time: 'sunset' });
const night = place('room', [], { time: 'night' });

export const film_corazon: StoryBody = {
  id: 'film_corazon',
  theatre: true,
  pages: [
    {
      text: 'Pon una mano en tu pecho y quédate en silencio. Pum-pum, pum-pum. ¡Es tu [corazón|heart]!',
      scene: field([on('luna', 0, 0.3, { does: 'nod', size: 1.15 })], [it('heart_pump', 0, -0.5, { y: 0.98, size: 0.7 })], 'hearts'),
      shot: { x: 0, y: 0.42, zoom: 1.02 },
    },
    {
      text: 'Cierra la mano. Tu corazón es más o menos del tamaño de tu [puño|fist].',
      scene: inside([on('lumi', 0, 0.65, { size: 0.6, does: 'surprise' })], [it('heart_pump', -0.42, 0.0, { size: 0.92 }), it('fist', 0.44, 0.0, { size: 1.42 })]),
    },
    {
      text: 'Es un músculo que trabaja como una bomba: se aprieta, ¡y empuja la [sangre|blood]!',
      scene: inside([on('lumi', -0.66, 0.35, { size: 0.65, look: 'right' })], [it('heart_pump', 0, -0.1, { size: 1.25, with: { flow: true } })]),
      shot: { x: 0, y: 0.45, zoom: 1.35 },
    },
    {
      text: 'La sangre viaja por tubitos a todo tu [cuerpo|body]: a la cabeza, a las manos, a los pies. Y siempre regresa.',
      scene: inside([on('lumi', -0.68, 0.35, { size: 0.65, look: 'right', does: 'talk' })], [it('body_map', 0.05, -0.1, { size: 0.88 })]),
    },
    {
      text: 'Mira de cerca: aquí va un glóbulo [rojo|red]. Su trabajo es repartir oxígeno.',
      scene: river([], [it('red_cell', 0, 0.15, { size: 1.4 }), it('red_cell', -0.62, -0.3, { y: 0.55, size: 0.75 }), it('red_cell', 0.64, -0.25, { y: 0.3, size: 0.8 })]),
      shot: { x: 0, y: 0.35, zoom: 1.2 },
    },
    {
      text: 'El corazón tiene [dos|two] lados. Este lado manda la sangre a los pulmones.',
      scene: inside([on('lumi', -0.68, 0.35, { size: 0.65, look: 'right', does: 'talk' })], [it('heart_pump', 0, -0.1, { size: 1.25, with: { cut: true, side: 1 } })]),
      shot: { x: 0, y: 0.45, zoom: 1.4 },
    },
    {
      text: 'Tú respiras, y en los pulmones la sangre recoge [oxígeno|oxygen] del aire. ¡Mira qué roja se pone!',
      scene: lungs([], [it('red_cell', 0, 0.2, { size: 1.45, with: { air: true, fresh: true, mood: 'glad' } })], 'bubbles'),
      shot: { x: 0, y: 0.42, zoom: 1.15 },
    },
    {
      text: 'Luego vuelve al corazón, y el [otro|other] lado la empuja con mucha fuerza hacia todo el cuerpo.',
      scene: inside([on('lumi', 0.68, 0.35, { size: 0.65, look: 'left', does: 'cheer' })], [it('heart_pump', 0, -0.1, { size: 1.25, with: { cut: true, side: 2 } })]),
      shot: { x: 0, y: 0.45, zoom: 1.4 },
    },
    {
      text: '¡Entrega especial! El [músculo|muscle] de una pierna recibe su oxígeno y ya tiene energía para saltar.',
      scene: river([], [it('red_cell', -0.52, 0.0, { y: 0.4, size: 1.15, with: { air: true, mood: 'glad' } }), it('muscle', 0.34, 0.15, { size: 1.15, with: { fed: true } })]),
      shot: { x: 0, y: 0.35, zoom: 1.2 },
    },
    {
      text: 'Cuando corres, tus piernas piden más oxígeno. Entonces tu corazón late más [rápido|fast]: ¡pumpumpum!',
      scene: field([on('luna', -0.45, 0.25, { does: 'hop', look: 'right' }), on('you', 0.42, 0.3, { does: 'hop', look: 'right' })], [it('heart_pump', 0, -0.5, { y: 1.05, size: 0.8, with: { bpm: 150 } })]),
    },
    {
      text: '¿Quieres sentirlo? Pon [dos|two] dedos en tu muñeca, debajo del pulgar. Ese golpecito es tu pulso.',
      scene: field([], [it('pulse', 0, 0.1, { size: 1.3 })]),
      shot: { x: 0, y: 0.35, zoom: 1.4 },
    },
    {
      text: 'De noche late más despacio, pero no se detiene. Trabaja hasta cuando [duermes|sleep].',
      scene: night([on('luna', -0.42, 0.25, { does: 'sleep' })], [it('heart_pump', 0.3, -0.1, { size: 0.95, with: { bpm: 56, mood: 'sleep' } })], 'zzz'),
    },
    {
      text: '¿Cómo lo cuidas tú? Juega y muévete, duerme bien, y come verduras y frutas, como una [manzana|apple].',
      scene: field([on('luna', 0, 0.0, { does: 'cheer', size: 1.1 })], [it('ball', -0.62, 0.3), it('apple', 0.36, 0.45), it('banana', 0.6, 0.2), it('carrot', 0.78, 0.5)]),
    },
    {
      text: 'Hoy tu corazón latirá alrededor de cien mil veces. ¡Gracias, [corazón|heart]!',
      scene: field([on('luna', -0.55, 0.3, { does: 'cheer', look: 'right' }), on('lumi', 0.55, 0.35, { size: 0.7, does: 'cheer', look: 'left' })], [it('heart_pump', 0, -0.1, { size: 1.1 })], 'hearts'),
      shot: { x: 0, y: 0.4, zoom: 1.2 },
    },
  ],
  quiz: [
    { ask: '¿De qué tamaño es tu corazón?', right: 'Como tu puño', wrong: ['Como una uva', 'Como una sandía'], page: 2 },
    { ask: '¿Qué recoge la sangre en los pulmones?', right: 'Oxígeno del aire', wrong: ['Agua', 'Comida'], page: 7 },
    { ask: '¿Qué hace tu corazón cuando corres?', right: 'Late más rápido', wrong: ['Se detiene', 'Late más despacio'], page: 10 },
  ],
};
