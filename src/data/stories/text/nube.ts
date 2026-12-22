import type { StoryBody } from '../types';

/** Level 1: the water cycle, told by a drop that has made the trip many times. */
export const nube: StoryBody = {
  id: 'nube',
  cast: {
    pompon: { cutout: 'cloud', color: '#FFFFFF', es: 'nube', en: 'cloud' },
    gorda: { cutout: 'cloud', color: '#AAB4C8', es: 'nube', en: 'cloud' },
    tina: { cutout: 'drop', color: '#6FC3F0', es: 'gota', en: 'drop' },
    otra: { cutout: 'drop', color: '#9AD8F7', es: 'gota', en: 'drop' },
  },
  pages: [
    {
      text: 'Pompón era una [nube|cloud] chiquita y llena de [agua|water]. —¡Es mía! —decía—. ¡Toda mía!',
      scene: { set: 'meadow', time: 'day', cast: [{ who: 'pompon', x: 0, z: 0, y: 0.8, size: 1.1, mood: 'happy' }], props: [{ is: 'sun', x: 0.68, z: -0.85, y: 1.5 }, { is: 'flowers', x: -0.6, z: 0.55 }] },
    },
    {
      text: '—Si la regalo, ¿voy a desaparecer? Mejor la aprieto en la [panza|tummy]. ¡Mmmmf!',
      scene: { set: 'meadow', time: 'day', cast: [{ who: 'pompon', x: 0, z: 0, y: 0.6, size: 1.3, mood: 'surprise', does: 'think' }], props: [{ is: 'butterfly', x: 0.6, z: 0.4, y: 1.1 }] },
    },
    {
      text: 'Se puso redonda, pesada y [gris|gray]. Ya casi no podía flotar. ¡Uf, uf, uf!',
      scene: { set: 'meadow', time: 'day', cast: [{ who: 'gorda', x: 0, z: 0, y: 0.15, size: 1.5, mood: 'sad' }], props: [{ is: 'butterfly', x: -0.75, z: 0.3, y: 1.6 }, { is: 'grass', x: 0.6, z: 0.6 }] },
    },
    {
      text: 'Abajo, un [caracol|snail] miraba arriba. —Tengo sed. ¡Se me secó hasta la baba!',
      scene: { set: 'meadow', time: 'day', cast: [{ who: 'gorda', x: -0.2, z: -0.5, y: 1.2, size: 1.05, look: 'right', mood: 'surprise' }], props: [{ is: 'sun', x: 0.7, z: -0.85, y: 1.5 }, { is: 'snail', x: -0.15, z: 0.4, size: 1.4, turn: 30 }, { is: 'sprout', x: 0.55, z: 0.35, size: 0.9 }] },
    },
    {
      text: 'Llegó Tina, una [gota|drop] viajera. —¿Desaparecer? ¡Yo me he caído mil veces!',
      scene: { set: 'sea', time: 'day', fx: 'sparkles', cast: [{ who: 'gorda', x: -0.45, z: -0.2, y: 0.8, size: 1.1, look: 'right', mood: 'surprise' }, { who: 'tina', x: 0.45, z: 0.25, y: 0.4, look: 'left', does: 'hop', mood: 'happy' }] },
    },
    {
      text: '—Caes, corres por el [río|river] y llegas al mar. El [sol|sun] te calienta… ¡y subes!',
      scene: { set: 'sea', time: 'day', cast: [{ who: 'tina', x: 0, z: 0.25, y: 0.5, size: 1.2, does: 'hop', mood: 'happy' }], props: [{ is: 'sun', x: 0.62, z: -0.7, y: 1.4, size: 1.2 }, { is: 'cloud', x: -0.62, z: -0.7, y: 1.5 }, { is: 'fish', x: -0.6, z: 0.45, y: 0.15 }] },
    },
    {
      text: 'Pompón respiró hondo… y soltó su [lluvia|rain]. ¡Plin, plin, plan! El caracol hasta hizo gárgaras.',
      scene: { set: 'meadow', time: 'day', fx: 'rain', cast: [{ who: 'gorda', x: 0, z: -0.35, y: 1.15, size: 1.1, mood: 'happy' }], props: [{ is: 'snail', x: -0.35, z: 0.4, size: 1.4, turn: 30 }, { is: 'sprout', x: 0.4, z: 0.3, size: 1.2 }, { is: 'flowers', x: 0.72, z: -0.1 }] },
    },
    {
      text: 'Quedó ligerita, chiquita y blanca. Cerró los [ojos|eyes] y se durmió. Fiuuu…',
      scene: { set: 'meadow', time: 'night', fx: 'zzz', cast: [{ who: 'pompon', x: 0, z: 0, y: 0.9, size: 0.75, does: 'sleep' }], props: [{ is: 'moon', x: 0.65, z: -0.85, y: 1.5 }, { is: 'rainbow', x: -0.1, z: -0.95, size: 0.9 }] },
    },
    {
      text: 'En la mañana subió una gota: —¡Hola! Y otra: —¡Hola! Y Tina: —¡Perdón, saludé a un [pez|fish]!',
      scene: { set: 'meadow', time: 'day', fx: 'sparkles', cast: [{ who: 'pompon', x: -0.3, z: -0.2, y: 0.85, size: 1.1, look: 'right', mood: 'happy', does: 'cheer' }, { who: 'otra', x: 0.45, z: -0.1, y: 1.15, size: 0.65, look: 'left', mood: 'happy' }, { who: 'tina', x: 0.25, z: 0.35, y: 0.15, look: 'left', mood: 'happy', does: 'hop' }], props: [{ is: 'fish', x: 0.75, z: 0.5, y: 0.1, turn: -40 }, { is: 'sun', x: -0.72, z: -0.9, y: 1.6 }] },
    },
  ],
  quiz: [
    { ask: '¿Por qué Pompón no quería soltar su agua?', right: 'Creía que iba a desaparecer', wrong: ['Quería hacer una alberca', 'Le daba miedo el caracol'], page: 2 },
    { ask: '¿Qué hace el sol con la gota que llega al mar?', right: 'La calienta y sube', wrong: ['La pinta de gris', 'La convierte en pez'], page: 6 },
    { ask: '¿Qué salió cuando Pompón soltó?', right: 'Lluvia', wrong: ['Nieve', 'Flores'], page: 7 },
  ],
};
