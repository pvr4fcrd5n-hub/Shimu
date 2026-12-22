import type { StoryBody } from '../types';

/** Level 1: the plant's steps, and a "¿Ya?" to say aloud. */
export const semilla: StoryBody = {
  id: 'semilla',
  cast: {
    semillita: { cutout: 'seed', color: '#DDA465', es: 'semilla', en: 'seed' },
    conraiz: { cutout: 'seed_root', color: '#DDA465', es: 'raíz', en: 'root' },
    conmano: { cutout: 'seedling', color: '#DDA465', es: 'hojita', en: 'leaf' },
    boton: { cutout: 'bud', color: '#8FDB82', es: 'botón', en: 'bud' },
    girasol: { cutout: 'sunflower', color: '#FFCB3D', es: 'girasol', en: 'sunflower' },
    sol: { cutout: 'sun', color: '#FFCF4D', es: 'sol', en: 'sun' },
    gota: { cutout: 'drop', color: '#6FC3F0', es: 'gota de agua', en: 'water drop' },
    s1: { cutout: 'seed', color: '#E8B478', es: 'semillita', en: 'little seed' },
    s2: { cutout: 'seed', color: '#C98F5E', es: 'semillita', en: 'little seed' },
  },
  pages: [
    {
      text: 'En la tierra, una [semilla|seed] chiquita abrió los ojos. —¿Ya? ¿Ya soy una flor?',
      scene: { set: 'meadow', time: 'day', cast: [{ who: 'semillita', x: 0, z: 0.3, size: 1.25, does: 'surprise' }], props: [{ is: 'garden_plot', x: 0, z: -0.45 }, { is: 'butterfly', x: 0.65, z: 0, y: 1.1 }] },
    },
    {
      text: '—Todavía no —dijo el [Sol|sun]—. Poquito a poquito. La semilla esperó un segundo entero. —¿Ya?',
      scene: { set: 'meadow', time: 'day', cast: [{ who: 'sol', x: -0.45, z: -0.2, y: 0.95, size: 1.15, does: 'talk', mood: 'happy' }, { who: 'semillita', x: 0.35, z: 0.3, size: 1.1, does: 'hop' }] },
    },
    {
      text: 'Llegó una gota: ¡plic! —Primero, toma [agua|water]. Glu, glu, glu… —¿Ya? ¿Ya? ¿Ya?',
      scene: { set: 'meadow', time: 'day', fx: 'rain', cast: [{ who: 'gota', x: -0.4, z: 0.1, y: 0.55, size: 1.1, does: 'talk' }, { who: 'semillita', x: 0.35, z: 0.3, size: 1.15, does: 'cheer' }], props: [{ is: 'watering_can', x: -0.65, z: -0.45 }] },
    },
    {
      text: 'Llegó la [noche|night]. Todos dormían. Bueno, casi todos… —Psst, Luna… ¿ya? La Luna se hizo la dormida.',
      scene: { set: 'meadow', time: 'night', fx: 'fireflies', cast: [{ who: 'semillita', x: -0.25, z: 0.3, size: 1.2, look: 'right', does: 'talk' }, { who: 'gota', x: 0.6, z: -0.2, does: 'sleep', size: 0.9 }], props: [{ is: 'moon', x: 0.35, z: -0.8, y: 1.55, size: 1.3 }] },
    },
    {
      text: '¡Ji, ji! Algo le hacía cosquillas abajo. ¡Era una [raíz|root]! —¿Ya soy flor? —No, pero ya tienes un pie.',
      scene: { set: 'cave', time: 'day', fx: 'sparkles', cast: [{ who: 'conraiz', x: -0.15, z: 0.15, size: 1.2, does: 'dance', mood: 'happy' }, { who: 'gota', x: 0.6, z: 0, look: 'left', does: 'talk', size: 0.9 }], props: [{ is: 'rock', x: -0.68, z: 0.45 }, { is: 'mushrooms', x: 0.6, z: -0.5 }] },
    },
    {
      text: 'Luego asomó una [hojita|leaf] verde. —¡Miren, una mano! ¡Hola, hola! ¿Ya?',
      scene: { set: 'meadow', time: 'day', cast: [{ who: 'conmano', x: -0.1, z: 0.2, size: 1.15, does: 'wave', mood: 'happy' }, { who: 'sol', x: 0.6, z: -0.4, y: 1.0, size: 0.9, does: 'cheer' }], props: [{ is: 'ladybug', x: -0.65, z: 0.5 }] },
    },
    {
      text: 'Creció un [tallo|stem] largo, largo, largo, con un botón bien cerrado. —Ya, ya, ya, ya… ¿ya?',
      scene: { set: 'meadow', time: 'sunset', cast: [{ who: 'boton', x: 0, z: 0, size: 1.02, does: 'think' }, { who: 'gota', x: -0.65, z: 0.3, look: 'right', does: 'nod', size: 0.85 }], props: [{ is: 'butterfly', x: 0.6, z: -0.2, y: 1.2 }] },
    },
    {
      text: 'Una mañana… ¡PUF! Se abrió un [girasol|sunflower] enorme. —¡YAAA! ¡Soy una flor!',
      scene: { set: 'meadow', time: 'day', fx: 'petals', cast: [{ who: 'girasol', x: 0.02, z: 0, size: 1.05, does: 'cheer', mood: 'happy' }, { who: 'sol', x: -0.68, z: -0.45, y: 1.15, size: 0.75, does: 'cheer' }, { who: 'gota', x: 0.68, z: 0.4, does: 'dance', size: 0.8 }] },
    },
    {
      text: 'Cien [semillas|seeds] preguntaron: —¿Ya? ¿Ya? ¿Ya? —Poquito a poquito —dijo ella—. Oye, Sol, ¿yo era así? —Uy… ¡peor!',
      scene: { set: 'meadow', time: 'sunset', cast: [{ who: 'girasol', x: 0.12, z: -0.3, size: 1, does: 'talk', mood: 'happy' }, { who: 's1', x: -0.55, z: 0.5, size: 0.72, does: 'hop' }, { who: 's2', x: 0.52, z: 0.5, size: 0.72, does: 'cheer' }, { who: 'sol', x: -0.68, z: -0.45, y: 1.1, size: 0.75, look: 'right', does: 'talk' }], props: [{ is: 'seed', x: -0.2, z: 0.7, turn: 14 }, { is: 'seed', x: 0.02, z: 0.5, size: 1.1 }, { is: 'seed', x: 0.24, z: 0.72, turn: -12 }, { is: 'seed', x: 0.8, z: 0.72, size: 0.9 }] },
    },
  ],
  quiz: [
    { ask: '¿Qué preguntaba la semilla a cada rato?', right: '¿Ya soy una flor?', wrong: ['¿Qué hora es?', '¿Dónde estoy?'], page: 1 },
    { ask: '¿Qué le salió primero a la semilla?', right: 'Una raíz', wrong: ['Una hojita', 'Un tallo'], page: 5 },
    { ask: '¿En qué flor se convirtió?', right: 'En un girasol', wrong: ['En una rosa', 'En un tulipán'], page: 8 },
  ],
};
