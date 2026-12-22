import type { StoryBody } from '../types';

/** Level 2: the octopus is one character in one cast entry per colour. */
const tinta = (color: `#${string}`): { cutout: 'octopus'; color: `#${string}`; es: string; en: string } => ({ cutout: 'octopus', color, es: 'pulpo', en: 'octopus' });

export const pulpo: StoryBody = {
  id: 'pulpo',
  cast: {
    pulpoGris: tinta('#AEB6C4'),
    pulpoRojo: tinta('#EE6A5F'),
    pulpoVerde: tinta('#6CC46F'),
    pulpoAmarillo: tinta('#FFD552'),
    pulpoAzul: tinta('#6C9BE8'),
    pulpoRosa: tinta('#F79AC0'),
  },
  pages: [
    {
      text: 'Olita saltaba entre las pozas cuando oyó: —¡Ji, ji, ji! —¿Quién se ríe? —preguntó—. Aquí solo hay una [piedra|stone].',
      scene: { set: 'beach', time: 'day', cast: [{ who: 'olita', x: -0.45, z: 0.25, look: 'right', does: 'surprise', size: 1.15 }, { who: 'pulpoGris', x: 0.6, z: -0.3, size: 0.85, mood: 'happy' }], props: [{ is: 'rock', x: 0.4, z: 0.15, size: 1.1 }, { is: 'shell', x: -0.75, z: 0.65 }] },
    },
    {
      text: 'Metió la nariz en el agua. Junto al [coral|coral] había un pulpo muy [rojo|red]. —¡Hola! —dijo Olita. ¡Fiu! Ya no estaba.',
      scene: { set: 'underwater', time: 'day', fx: 'bubbles', cast: [{ who: 'olita', x: -0.48, z: 0.2, look: 'right', does: 'wave', size: 1.1 }, { who: 'pulpoRojo', x: 0.3, z: -0.1, mood: 'surprise' }], props: [{ is: 'coral', x: 0.72, z: -0.25, size: 1.3 }, { is: 'coral_fan', x: 0.05, z: -0.6 }] },
    },
    {
      text: 'Buscó entre las algas. —No está, no está, no está… Un alga [verde|green] le guiñó un ojo. Olita ni cuenta se dio.',
      scene: { set: 'underwater', time: 'day', cast: [{ who: 'olita', x: -0.5, z: 0.2, look: 'left', does: 'think', size: 1.1 }, { who: 'pulpoVerde', x: 0.45, z: -0.15, mood: 'happy' }], props: [{ is: 'seaweed', x: 0.2, z: 0.1, size: 0.9 }, { is: 'seaweed', x: 0.75, z: 0.15, size: 0.9 }, { is: 'seaweed', x: -0.85, z: -0.2, size: 0.9 }] },
    },
    {
      text: 'Cansada de buscar, se sentó en un cojín [amarillo|yellow] muy blandito. —¡Ay! —dijo el cojín. Y salió corriendo.',
      scene: { set: 'beach', time: 'day', cast: [{ who: 'pulpoAmarillo', x: 0, z: 0, size: 1.3, mood: 'surprise' }, { who: 'olita', x: 0, z: -0.05, y: 0.85, does: 'sit', mood: 'surprise', size: 1 }], props: [{ is: 'starfish', x: -0.7, z: 0.5 }, { is: 'shell', x: 0.7, z: 0.4 }] },
    },
    {
      text: 'Entonces algo hizo ¡blup, blup, blup! Unas [burbujas|bubbles] salían de atrás de una roca. —¡Te veo! —cantó Olita.',
      scene: { set: 'underwater', time: 'day', fx: 'bubbles', cast: [{ who: 'olita', x: -0.5, z: 0.25, look: 'right', does: 'hop', size: 1.1 }, { who: 'pulpoGris', x: 0.42, z: -0.35, y: 0.3, size: 0.95, mood: 'surprise' }], props: [{ is: 'sea_rock', x: 0.42, z: 0.15, size: 1.25 }] },
    },
    {
      text: 'El [pulpo|octopus] se puso [azul|blue] de pena. —Me escondo porque soy muy tímido. ¿Quién va a querer jugar conmigo?',
      scene: { set: 'underwater', time: 'sunset', cast: [{ who: 'pulpoAzul', x: 0.25, z: 0.1, size: 1.3, mood: 'sad' }, { who: 'olita', x: -0.55, z: 0, look: 'right', does: 'idle', size: 1.05 }], props: [{ is: 'sea_rock', x: 0.8, z: -0.45 }] },
    },
    {
      text: '—¡Yo! ¡Eres el mejor escondiéndote de todo el [mar|sea]! El pulpo se puso rosa, rosa. Nunca había sido el mejor en algo.',
      scene: { set: 'underwater', time: 'day', fx: 'hearts', cast: [{ who: 'olita', x: -0.45, z: 0.2, look: 'right', does: 'cheer', size: 1.15 }, { who: 'pulpoRosa', x: 0.4, z: 0, size: 1.25, mood: 'happy' }], props: [{ is: 'crab', x: 0.75, z: 0.65 }] },
    },
    {
      text: 'Inventaron un [juego|game]: gana quien se esconde mejor. Pronto llegaron todos los [peces|fish]. ¡Una, dos, tres!',
      scene: { set: 'underwater', time: 'day', fx: 'sparkles', cast: [{ who: 'pulpoRojo', x: 0.05, z: -0.1, size: 1.1, mood: 'happy' }, { who: 'olita', x: -0.6, z: 0.2, does: 'dance' }], props: [{ is: 'clownfish', x: 0.65, z: 0, y: 0.9, size: 1.3, turn: -30 }, { is: 'fish', x: 0.55, z: 0.5, y: 0.25, size: 1.3, turn: -30 }, { is: 'fish', x: -0.3, z: -0.3, y: 1.2, size: 1.2, turn: 30 }] },
    },
    {
      text: 'Olita se escondió muy quietecita detrás de una roca. Nadie la veía. Pero algo hacía ¡flap, flap, flap! Era su [cola|tail].',
      scene: { set: 'underwater', time: 'day', cast: [{ who: 'olita', x: 0.45, z: -0.15, look: 'left', does: 'dance', size: 1.2 }, { who: 'pulpoVerde', x: -0.65, z: 0.3, look: 'right', size: 0.85, mood: 'happy' }], props: [{ is: 'sea_rock', x: 0.08, z: 0.25, size: 1.2 }, { is: 'seaweed', x: -0.7, z: 0.55, size: 0.9 }] },
    },
    {
      text: '—¡Te encontré! —rio el pulpo. Olita le pidió a su cola que se estuviera quieta. La [cola|tail] dijo que ¡no, no, no!',
      scene: { set: 'underwater', time: 'sunset', fx: 'hearts', cast: [{ who: 'olita', x: -0.25, z: 0.25, does: 'dance', size: 1.25 }, { who: 'pulpoRosa', x: 0.5, z: 0, look: 'left', does: 'cheer', size: 1.05, mood: 'happy' }], props: [{ is: 'fish', x: -0.7, z: -0.2, y: 1.1, turn: 30 }, { is: 'coral', x: 0.85, z: -0.5 }] },
    },
  ],
  quiz: [
    { ask: '¿De qué color se puso el pulpo junto al coral?', right: 'Rojo', wrong: ['Morado', 'Negro'], page: 2 },
    { ask: '¿Por qué se escondía el pulpo?', right: 'Porque es muy tímido', wrong: ['Porque estaba enojado', 'Porque tenía sueño'], page: 6 },
    { ask: '¿Qué delató a Olita cuando se escondió?', right: 'Su cola', wrong: ['Sus burbujas', 'Su risa'], page: 9 },
  ],
};
