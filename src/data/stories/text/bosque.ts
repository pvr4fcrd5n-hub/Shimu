import type { StoryBody } from '../types';

/** Level 2: sound by sound, to find who snores. */
export const bosque: StoryBody = {
  id: 'bosque',
  cast: {
    rana: { critter: 'ranita', es: 'rana', en: 'frog', size: 0.85 },
  },
  pages: [
    {
      text: 'Era de [noche|night] y nadie podía dormir. El bosque roncaba: —Rrrrr… fiuuu… Rrrrr… ¡fiuuu!',
      scene: { set: 'forest', time: 'night', fx: 'zzz', cast: [{ who: 'castor', x: -0.5, z: 0.15, does: 'sad', mood: 'sleepy', size: 1.1 }, { who: 'robin', x: 0.1, z: 0.3, mood: 'surprise', does: 'surprise' }, { who: 'mimi', x: 0.62, z: 0, y: 0.8, mood: 'sleepy' }] },
    },
    {
      text: 'Castor encendió una [linterna|lantern]. —Vamos paso a pasito. —Let’s go! —dijo Miss Robin. —Yo voy atrás —dijo Mimi—. Muy atrás.',
      scene: { set: 'forest', time: 'night', fx: 'fireflies', cast: [{ who: 'castor', x: 0.45, z: 0.2, look: 'right', does: 'talk', size: 1.1 }, { who: 'robin', x: -0.1, z: 0.1, look: 'right', does: 'cheer' }, { who: 'mimi', x: -0.75, z: -0.1, y: 0.8, look: 'right' }], props: [{ is: 'lantern', x: 0.82, z: 0.5, size: 1.3 }] },
    },
    {
      text: '¿Será el [río|river]? Pegaron la oreja al agua. Glu, glu, glu. —El río hace gárgaras —dijo Castor—, pero no ronca.',
      scene: { set: 'forest', time: 'night', fx: 'bubbles', cast: [{ who: 'castor', x: -0.45, z: -0.05, look: 'right', does: 'think', size: 1.15 }, { who: 'robin', x: 0.55, z: -0.15, look: 'left' }], props: [{ is: 'waves', x: 0, z: 0.55, size: 1.4 }, { is: 'fish', x: 0.4, z: 0.75, y: 0.15, turn: -30 }, { is: 'lantern', x: -0.85, z: 0.3 }] },
    },
    {
      text: '¡Croac! Mimi dio un brinco. ¿Será la [rana|frog]? —Yo no ronco —dijo la rana—. ¡Yo ni siquiera puedo dormir!',
      scene: { set: 'forest', time: 'night', fx: 'fireflies', cast: [{ who: 'rana', x: 0.3, z: 0.3, look: 'left', does: 'talk', mood: 'angry', size: 1.3 }, { who: 'mimi', x: -0.45, z: 0, y: 1, look: 'right', does: 'surprise' }], props: [{ is: 'rock', x: 0.75, z: -0.3 }, { is: 'mushrooms', x: -0.6, z: 0.5 }] },
    },
    {
      text: '—¡Uuuuuh! Miss Robin se puso como pompón. Pero era el [viento|wind], que soplaba dentro de un tronco hueco.',
      scene: { set: 'forest', time: 'night', fx: 'leaves', cast: [{ who: 'robin', x: -0.45, z: 0.25, look: 'right', does: 'surprise', mood: 'surprise', size: 1.35 }, { who: 'castor', x: -0.8, z: -0.45, look: 'right', does: 'surprise' }], props: [{ is: 'log', x: 0.45, z: 0.1, size: 1.4, turn: 30 }, { is: 'lantern', x: 0, z: 0.7 }] },
    },
    {
      text: '¡RRRRR… FIUUU! Temblaron hasta los [hongos|mushrooms]. Venía de atrás de un arbusto. Contaron: uno, dos… dos y medio… ¡tres!',
      scene: { set: 'forest', time: 'night', fx: 'zzz', cast: [{ who: 'castor', x: -0.6, z: 0.3, look: 'right', does: 'surprise' }, { who: 'robin', x: -0.15, z: 0.5, look: 'right', does: 'think' }, { who: 'mimi', x: -0.8, z: -0.1, y: 1.1, look: 'right', mood: 'surprise' }], props: [{ is: 'bush', x: 0.55, z: 0, size: 1.6 }, { is: 'mushrooms', x: 0.4, z: 0.65, size: 1.3 }] },
    },
    {
      text: 'Era Pino, el [osito|bear], dormido encima de su libro de cuentos. Con cada ronquido, ¡fiuuu!, pasaba una hoja.',
      scene: { set: 'forest', time: 'night', fx: 'zzz', cast: [{ who: 'pino', x: 0, z: 0.15, does: 'sleep', mood: 'sleepy', size: 1.4 }], props: [{ is: 'books', x: 0.55, z: 0.5, size: 1.3 }, { is: 'bush', x: -0.75, z: -0.4 }, { is: 'lantern', x: -0.6, z: 0.6 }] },
    },
    {
      text: 'Lo taparon con una [cobija|blanket]. Pino abrió un ojo. —¿Yo, roncar? Shhh… Es el bosque, que susurra.',
      scene: { set: 'forest', time: 'night', fx: 'fireflies', cast: [{ who: 'pino', x: 0.1, z: 0, does: 'talk', mood: 'sleepy', size: 1.3 }, { who: 'castor', x: -0.65, z: 0.1, look: 'right', does: 'give' }, { who: 'robin', x: 0.7, z: 0.1, look: 'left' }], props: [{ is: 'blanket', x: 0.1, z: 0.6, size: 1.2 }] },
    },
    {
      text: '—Pues vamos a oírlo un momentito —dijo Castor. Se acostaron… y ahora todo el [bosque|forest] hacía: ¡Rrrr, pío, zzzum, fiuuu!',
      scene: { set: 'forest', time: 'night', fx: 'zzz', cast: [{ who: 'castor', x: -0.6, z: 0.1, does: 'sleep' }, { who: 'pino', x: 0, z: -0.25, does: 'sleep' }, { who: 'robin', x: 0.55, z: 0.25, does: 'sleep' }, { who: 'mimi', x: 0.3, z: 0.1, y: 1.3, does: 'sleep', size: 0.9 }], props: [{ is: 'blanket', x: -0.45, z: 0.65 }] },
    },
    {
      text: 'Todo el bosque… menos la rana. Se puso una hoja en cada oreja y suspiró: —¡Croac! Qué [noche|night] tan larga.',
      scene: { set: 'forest', time: 'night', fx: 'zzz', cast: [{ who: 'rana', x: 0.05, z: 0.35, does: 'sad', mood: 'angry', size: 1.4 }, { who: 'pino', x: -0.65, z: -0.45, does: 'sleep' }, { who: 'castor', x: 0.7, z: -0.35, does: 'sleep' }], props: [{ is: 'moon', x: 0.55, z: -0.85, y: 1.7 }] },
    },
  ],
  quiz: [
    { ask: '¿Qué hacía el río?', right: 'Glu, glu, glu', wrong: ['Croac, croac', 'Uuuuuh'], page: 3 },
    { ask: '¿Qué sonaba dentro del tronco hueco?', right: 'El viento', wrong: ['Un búho', 'La rana'], page: 5 },
    { ask: '¿Sobre qué estaba dormido Pino?', right: 'Sobre su libro de cuentos', wrong: ['Sobre una piedra', 'Sobre la cola de Castor'], page: 7 },
  ],
};
