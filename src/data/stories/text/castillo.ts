import type { StoryBody } from '../types';

/** Level 2: a castle built from the inside, shape words, and a very small door. */
export const castillo: StoryBody = {
  id: 'castillo',
  pages: [
    {
      text: '—Hoy haré el castillo más alto del mundo —dijo Castor—. ¡Manos a la obra! Y puso el primer [ladrillo|brick] justo a su alrededor.',
      scene: { set: 'meadow', time: 'day', cast: [{ who: 'castor', x: 0, z: -0.05, does: 'cheer', size: 1.1 }], props: [{ is: 'castle_row', x: 0, z: -0.05, size: 0.86 }, { is: 'brick', x: -0.72, z: 0.5 }, { is: 'brick', x: 0.74, z: 0.42, turn: 28 }, { is: 'wheelbarrow', x: 0.72, z: -0.5, size: 0.9 }] },
    },
    {
      text: 'Ponía bloques [cuadrados|squares], uno sobre otro. ¡Toc, toc, toc! —Paso a pasito —cantaba desde adentro. Y las paredes crecían y crecían.',
      scene: { set: 'meadow', time: 'day', fx: 'notes', cast: [{ who: 'castor', x: 0, z: -0.05, y: 0.12, does: 'push', size: 1.05 }], props: [{ is: 'castle_walls', x: 0, z: -0.05, size: 0.86 }, { is: 'brick', x: -0.74, z: 0.5 }, { is: 'brick', x: 0.7, z: 0.55, turn: 35 }] },
    },
    {
      text: 'Después puso techos de [triángulos|triangles] y ventanas en forma de [círculos|circles]. Eran unas ventanas muy bonitas… y muy, muy chiquitas.',
      scene: { set: 'meadow', time: 'day', fx: 'sparkles', cast: [{ who: 'castor', x: 0, z: -0.05, y: 0.4, does: 'wave', size: 1.08 }], props: [{ is: 'castle', x: 0, z: -0.05, size: 0.98 }, { is: 'brick', x: -0.62, z: 0.62, size: 0.8, turn: 20 }] },
    },
    {
      text: 'Al final puso la [bandera|flag]. —¡Terminé! Ahora salgo por la puerta y… ¿La puerta? ¡Uy! ¿Dónde dejé la puerta?',
      scene: { set: 'meadow', time: 'sunset', cast: [{ who: 'castor', x: 0, z: -0.05, y: 0.4, does: 'surprise', mood: 'surprise', size: 1.08 }], props: [{ is: 'castle', x: 0, z: -0.05, size: 0.98 }, { is: 'flags', x: 0, z: -0.75, y: 1.5, size: 0.8 }] },
    },
    {
      text: 'Tito trajo una [escalera|ladder] larguísima. Acostada era larguísima. Parada, no llegaba ni a la mitad. —Es que tu castillo está muy largo para arriba —dijo.',
      scene: { set: 'meadow', time: 'sunset', cast: [{ who: 'castor', x: 0.36, z: -0.15, y: 0.32, look: 'left', mood: 'sad', size: 0.86 }, { who: 'tito', x: -0.62, z: 0.35, look: 'right', does: 'think', size: 1 }], props: [{ is: 'castle', x: 0.36, z: -0.15, size: 0.74 }, { is: 'ladder', x: -0.17, z: 0.42, size: 0.62 }] },
    },
    {
      text: 'Nana Coco estiró una [cobija|blanket]. —Salta, mi cielo, que yo te cacho. Pero por la ventana solo le cabía la [nariz|nose].',
      scene: { set: 'meadow', time: 'sunset', cast: [{ who: 'castor', x: 0.36, z: -0.15, y: 0.32, look: 'left', does: 'sad', size: 0.86 }, { who: 'coco', x: -0.58, z: 0.2, look: 'right', does: 'talk', size: 1.02 }], props: [{ is: 'castle', x: 0.36, z: -0.15, size: 0.74 }, { is: 'blanket', x: -0.02, z: 0.72, size: 0.72 }] },
    },
    {
      text: 'Olita le habló a la [pared|wall] con muy buenos modales: —Doña Pared, ¿se hace a un ladito, por favor? La pared no dijo ni pío.',
      scene: { set: 'meadow', time: 'sunset', cast: [{ who: 'olita', x: -0.42, z: 0.35, look: 'right', does: 'talk', size: 1.05 }, { who: 'castor', x: 0.36, z: -0.15, y: 0.32, look: 'left', does: 'think', size: 0.86 }], props: [{ is: 'castle', x: 0.36, z: -0.15, size: 0.74 }] },
    },
    {
      text: 'Entonces llegó Nico, un [caracol|snail] que siempre trae su casa puesta. Miró, pensó y preguntó despacito: —¿Y si quitas un ladrillo?',
      scene: { set: 'meadow', time: 'sunset', fx: 'sparkles', cast: [{ who: 'castor', x: 0.36, z: -0.15, y: 0.32, look: 'left', does: 'surprise', size: 0.86 }], props: [{ is: 'castle', x: 0.36, z: -0.15, size: 0.74 }, { is: 'snail', x: -0.5, z: 0.45, size: 1.7 }] },
    },
    {
      text: 'Castor empujó un ladrillo. ¡Plop! Ahora el castillo tiene la [puerta|door] más chiquita del mundo. Todos entran agachados. Nico entra muy derechito.',
      scene: { set: 'meadow', time: 'day', fx: 'hearts', cast: [{ who: 'castor', x: 0, z: -0.2, y: 0.32, does: 'cheer', size: 0.86 }, { who: 'tito', x: -0.72, z: 0.3, look: 'right', does: 'cheer', size: 0.94 }, { who: 'coco', x: 0.72, z: 0.3, look: 'left', does: 'cheer', size: 0.94 }], props: [{ is: 'castle_door', x: 0, z: -0.2, size: 0.74 }, { is: 'brick', x: -0.22, z: 0.55, size: 0.7, turn: 24 }, { is: 'snail', x: 0.2, z: 0.62, size: 1.1 }] },
    },
    {
      text: '—La próxima vez, paso a pasito —dijo Castor, atorado a media puerta—. ¡Y la puerta va [primero|first]! ¿Alguien me jala, por [favor|please]?',
      scene: { set: 'meadow', time: 'sunset', cast: [{ who: 'castor', x: 0.3, z: 0.2, look: 'left', does: 'give', size: 0.86 }, { who: 'olita', x: -0.42, z: 0.35, look: 'right', does: 'push', size: 1 }], props: [{ is: 'castle_door', x: 0.34, z: -0.3, size: 0.86 }, { is: 'flags', x: 0, z: -0.75, y: 1.5, size: 0.8 }, { is: 'snail', x: 0.74, z: 0.6, size: 1.1 }] },
    },
  ],
  quiz: [
    { ask: '¿Qué se le olvidó a Castor?', right: 'La puerta', wrong: ['La bandera', 'Las ventanas'], page: 4 },
    { ask: '¿Qué trajo Tito para ayudar?', right: 'Una escalera', wrong: ['Una cobija', 'Un martillo'], page: 5 },
    { ask: '¿Qué idea tuvo Nico, el caracol?', right: 'Quitar un ladrillo', wrong: ['Romper la bandera', 'Hacer otro castillo'], page: 8 },
  ],
};
