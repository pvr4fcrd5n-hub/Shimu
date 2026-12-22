import type { StoryBody } from '../types';

/** Level 1: a coin that rolls away, and the place words it goes through. */
export const moneda: StoryBody = {
  id: 'moneda',
  cast: {
    ranita: { critter: 'ranita', fur: '#8FD36B', belly: '#FFF6C9', accent: '#FF9CC0', eyes: 'sparkle', es: 'ranita', en: 'frog' },
  },
  pages: [
    {
      text: 'Tito tenía una [moneda|coin] favorita. Brillaba tanto que la llamaba Solecito. —¡Buenos días, Solecito! ¡Muac!',
      scene: { set: 'town', time: 'day', fx: 'sparkles', cast: [{ who: 'tito', x: -0.22, z: 0.1, look: 'right', does: 'cheer', size: 1.2 }], props: [{ is: 'coin', x: 0.38, z: 0.35, y: 0.5, size: 1.8 }] },
    },
    {
      text: '¡Ups! Se le resbaló de la pata. Rin, rin, rin… ¡Solecito salió [rodando|rolling]!',
      scene: { set: 'town', time: 'day', cast: [{ who: 'tito', x: -0.55, z: 0, look: 'right', does: 'surprise', size: 1.15 }], props: [{ is: 'coin', x: 0.5, z: 0.45, y: 0.05, size: 1.7, turn: 30 }] },
    },
    {
      text: 'Rin, rin, rin, pasó [debajo|under] de la mesa. Tito también pasó… ¡con la mesa de sombrero!',
      scene: { set: 'room', time: 'day', cast: [{ who: 'tito', x: -0.42, z: -0.1, look: 'right', does: 'surprise', size: 1.05 }], props: [{ is: 'table', x: -0.42, z: -0.1, y: 0.5, size: 1.15, turn: 12 }, { is: 'coin', x: 0.55, z: 0.5, size: 1.6 }, { is: 'chair', x: 0.68, z: -0.4 }] },
    },
    {
      text: 'Rin, rin, rin, brincó [sobre|over] el puente. —¡Espérame! —gritó Tito—. ¡Todavía no desayuno!',
      scene: { set: 'meadow', time: 'day', cast: [{ who: 'tito', x: -0.58, z: 0.3, look: 'right', does: 'hop', size: 1.1 }], props: [{ is: 'bridge', x: 0.3, z: -0.15, size: 1.1 }, { is: 'coin', x: 0.32, z: 0.1, y: 0.75, size: 1.6 }] },
    },
    {
      text: 'Rin, rin, rin, zigzag [entre|between] las flores. —¡Aquí no se corre! —zumbó una abeja.',
      scene: { set: 'meadow', time: 'day', fx: 'petals', cast: [{ who: 'tito', x: -0.45, z: -0.25, look: 'right', does: 'hop', size: 1.1 }], props: [{ is: 'tulips', x: -0.2, z: 0.55 }, { is: 'coin', x: 0.22, z: 0.6, size: 1.6 }, { is: 'tulips', x: 0.7, z: 0.45 }, { is: 'bee', x: 0.45, z: 0, y: 0.95, size: 1.5 }] },
    },
    {
      text: '¡Cloc! Se metió [dentro|inside] de una bota vieja. Y la bota dijo: —¡Croac!',
      scene: { set: 'forest', time: 'day', cast: [{ who: 'tito', x: -0.5, z: 0.1, look: 'right', does: 'think', size: 1.15 }], props: [{ is: 'boot', x: 0.4, z: 0.25, size: 1.8 }, { is: 'coin', x: 0.36, z: 0.25, y: 0.75, size: 1.3 }] },
    },
    {
      text: 'Era una [ranita|frog] que contaba monedas: —Siete, ocho, nueve… ¡Ay! Me falta una para la galleta de mi abuelita.',
      scene: { set: 'forest', time: 'sunset', cast: [{ who: 'ranita', x: 0.25, z: 0.15, does: 'sad', mood: 'sad', size: 1.3 }, { who: 'tito', x: -0.6, z: -0.1, look: 'right', size: 1.05 }], props: [{ is: 'boot', x: 0.78, z: -0.3, size: 1.3 }, { is: 'coin', x: -0.18, z: 0.7, size: 0.7 }, { is: 'coin', x: 0.72, z: 0.65, size: 0.7 }] },
    },
    {
      text: 'Tito miró su moneda. Miró a la ranita… —¡Ups! Qué pata tan resbalosa. Rin, rin… ¡[para ti|for you]!',
      scene: { set: 'forest', time: 'sunset', fx: 'hearts', cast: [{ who: 'tito', x: -0.5, z: 0.1, look: 'right', does: 'give', size: 1.15 }, { who: 'ranita', x: 0.5, z: 0.15, look: 'left', does: 'surprise', size: 1.2 }], props: [{ is: 'coin', x: 0.04, z: 0.5, y: 0.1, size: 1.15 }] },
    },
    {
      text: 'La abuelita le dio media [galleta|cookie]. No brillaba nada. —¡Mmm! Solecito nunca supo así. ¡Y eso que una vez lo lamí!',
      scene: { set: 'town', time: 'sunset', fx: 'hearts', cast: [{ who: 'tito', x: -0.35, z: 0.15, does: 'eat', size: 1.2 }, { who: 'ranita', x: 0.45, z: 0, look: 'left', does: 'cheer', size: 1.1 }], props: [{ is: 'cookie', x: 0.02, z: 0.6, y: 0.25, size: 1.5 }] },
    },
  ],
  quiz: [
    { ask: '¿Cómo llamaba Tito a su moneda favorita?', right: 'Solecito', wrong: ['Lunita', 'Rueditas'], page: 1 },
    { ask: '¿Para qué le faltaba una moneda a la ranita?', right: 'Para la galleta de su abuelita', wrong: ['Para un sombrero nuevo', 'Para una bota nueva'], page: 7 },
    { ask: '¿Qué recibió Tito al final?', right: 'Media galleta', wrong: ['Dos monedas', 'Una bota vieja'], page: 9 },
  ],
};
