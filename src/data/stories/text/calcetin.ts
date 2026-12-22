import type { StoryBody } from '../types';

/** Level 2: two to four sentences a page, with dialogue. */
export const calcetin: StoryBody = {
  id: 'calcetin',
  pages: [
    {
      text: 'Mora quería hacer una poción especial. —Olerá a [flores|flowers] —dijo—. ¡Será mi regalo para la fiesta de la isla!',
      scene: { set: 'forest', time: 'day', fx: 'sparkles', cast: [{ who: 'mora', x: -0.1, z: 0.15, does: 'talk', size: 1.15 }], props: [{ is: 'cauldron', x: 0.52, z: -0.1 }, { is: 'mushroom', x: -0.78, z: -0.5 }, { is: 'flowers', x: -0.5, z: 0.6 }] },
    },
    {
      text: 'Puso tres rosas en el [caldero|cauldron]. Luego echó miel y una pizca de brillo. —¡Blup, blup, magia! —cantó.',
      scene: { set: 'forest', time: 'day', fx: 'petals', cast: [{ who: 'mora', x: -0.42, z: 0.1, look: 'right', does: 'cheer', size: 1.1 }], props: [{ is: 'cauldron', x: 0.32, z: -0.05, size: 1.15 }, { is: 'honey', x: 0.86, z: 0.45 }] },
    },
    {
      text: 'Pero algo salió mal. Una nube [verde|green] salió del caldero. ¡Olía a calcetín!',
      scene: { set: 'forest', time: 'day', fx: 'bubbles', cast: [{ who: 'mora', x: -0.5, z: 0.2, does: 'surprise', size: 1.1 }], props: [{ is: 'cauldron', x: 0.3, z: 0 }, { is: 'cloud', x: 0.3, z: -0.05, y: 1.1, size: 0.9, color: '#B9E88F' }] },
    },
    {
      text: 'Tito se tapó la [nariz|nose]. —¡Qué peste! —dijo riendo—. Yo la compro… ¡pero para espantar mosquitos!',
      scene: { set: 'forest', time: 'day', cast: [{ who: 'tito', x: 0.36, z: 0.2, look: 'left', does: 'talk', size: 1.05 }, { who: 'mora', x: -0.4, z: 0.1, look: 'right', does: 'sad', size: 1.05 }], props: [{ is: 'cloud', x: 0, z: -0.45, y: 1.25, size: 0.8, color: '#B9E88F' }] },
    },
    {
      text: 'Mora se puso triste. Entonces llegó Nana Coco. —Mi cielo, vamos a mirar en el [fondo|bottom] del caldero.',
      scene: { set: 'forest', time: 'sunset', cast: [{ who: 'coco', x: -0.46, z: 0, look: 'right', does: 'talk', size: 1.05 }, { who: 'mora', x: 0.04, z: 0.32, does: 'sad' }], props: [{ is: 'cauldron', x: 0.62, z: -0.15 }] },
    },
    {
      text: 'Metieron una cuchara muy larga. ¡Plop! Salió una [bota|boot] vieja… ¡con un calcetín adentro!',
      scene: { set: 'forest', time: 'sunset', fx: 'bubbles', cast: [{ who: 'mora', x: -0.4, z: 0.2, look: 'right', does: 'surprise', size: 1.05 }, { who: 'coco', x: 0.68, z: 0, look: 'left', does: 'surprise' }], props: [{ is: 'cauldron', x: 0.14, z: -0.2 }, { is: 'boot', x: 0.14, z: -0.2, y: 1.15, size: 1.2, turn: 25 }] },
    },
    {
      text: 'Todos se rieron mucho. Mora lavó el caldero con [agua|water] y empezó otra vez, paso a pasito.',
      scene: { set: 'forest', time: 'sunset', fx: 'bubbles', cast: [{ who: 'mora', x: 0.12, z: 0.2, does: 'dance', size: 1.05 }, { who: 'coco', x: -0.55, z: 0, does: 'cheer' }, { who: 'tito', x: 0.68, z: 0, does: 'cheer' }] },
    },
    {
      text: 'En la [fiesta|party], toda la isla olía a rosas. —Equivocarse también es parte de la magia —dijo Mora.',
      scene: { set: 'town', time: 'night', fx: 'petals', cast: [{ who: 'mora', x: 0, z: 0.25, does: 'cheer', size: 1.15 }, { who: 'tito', x: -0.6, z: 0, does: 'dance' }, { who: 'you', x: 0.6, z: 0, does: 'dance' }], props: [{ is: 'lantern', x: -0.86, z: 0.6, size: 0.9 }, { is: 'potion', x: 0.42, z: 0.75 }] },
    },
  ],
  quiz: [
    { ask: '¿A qué quería Mora que oliera su poción?', right: 'A flores', wrong: ['A chocolate', 'A mar'], page: 1 },
    { ask: '¿Qué salió del fondo del caldero?', right: 'Una bota con un calcetín', wrong: ['Un pez dorado', 'La cuchara de Nana Coco'], page: 6 },
    { ask: '¿Qué hizo Mora cuando la poción salió mal?', right: 'Lavó el caldero y empezó otra vez', wrong: ['Se fue a dormir', 'Le vendió la poción a Tito'], page: 7 },
  ],
};
