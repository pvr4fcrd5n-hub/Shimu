import type { StoryBody } from '../types';

/** Level 1: a few short sentences a page. */
export const farolito: StoryBody = {
  id: 'farolito',
  cast: {
    faro: { cutout: 'lighthouse', color: '#F58F86', es: 'faro', en: 'lighthouse' },
    barquito: { cutout: 'boat', color: '#6FB7E8', es: 'barco', en: 'boat' },
  },
  pages: [
    {
      text: 'En medio del mar vivía un [faro|lighthouse] muy chiquito. Todos le decían Farolito.',
      scene: { set: 'sea', time: 'sunset', cast: [{ who: 'faro', x: 0, z: -0.1, size: 1.25, mood: 'happy' }], props: [{ is: 'cloud', x: -0.72, z: -0.8, y: 1.7, size: 0.8 }, { is: 'fish', x: 0.62, z: 0.35, y: 0.12, turn: -30 }] },
    },
    {
      text: 'De noche encendía su [luz|light]. Así, los [barcos|boats] llegaban a casa.',
      scene: { set: 'sea', time: 'night', fx: 'stars', cast: [{ who: 'faro', x: -0.45, z: -0.25, size: 1.2, mood: 'happy' }, { who: 'barquito', x: 0.5, z: 0.25, look: 'left', mood: 'happy', does: 'dance' }], props: [{ is: 'moon', x: 0.62, z: -0.85, y: 1.6 }] },
    },
    {
      text: 'Una noche, Farolito bostezó. —¡Aaah! Qué sueño tengo… Y se quedó [dormido|asleep].',
      scene: { set: 'sea', time: 'night', fx: 'zzz', cast: [{ who: 'faro', x: 0, z: -0.1, size: 1.3, does: 'sleep' }], props: [{ is: 'moon', x: 0.66, z: -0.85, y: 1.6 }] },
    },
    {
      text: '¡Ay, no! Sin luz, todo estaba muy [oscuro|dark]. Un barquito se perdió.',
      scene: { set: 'sea', time: 'night', fx: 'rain', cast: [{ who: 'faro', x: -0.62, z: -0.4, does: 'sleep' }, { who: 'barquito', x: 0.36, z: 0.2, does: 'sad', size: 1.15 }] },
    },
    {
      text: 'Lumi lo vio desde el [cielo|sky]. —¡Despierta, Farolito! ¡Te necesitan!',
      scene: { set: 'sea', time: 'night', fx: 'stars', cast: [{ who: 'lumi', x: 0.4, z: 0, y: 1, does: 'talk', size: 0.95 }, { who: 'faro', x: -0.4, z: -0.1, size: 1.2, does: 'surprise' }] },
    },
    {
      text: 'Farolito abrió los [ojos|eyes]. ¡Pin! ¡Su luz brilló más que nunca!',
      scene: { set: 'sea', time: 'night', fx: 'sparkles', cast: [{ who: 'faro', x: -0.3, z: -0.15, size: 1.3, does: 'cheer' }, { who: 'lumi', x: 0.34, z: -0.3, y: 1.2, does: 'spin', size: 0.8 }, { who: 'barquito', x: 0.62, z: 0.42, does: 'cheer', size: 0.9 }] },
    },
    {
      text: 'El barquito llegó a la [playa|beach]. —¡Gracias, Farolito! —gritó muy contento.',
      scene: { set: 'beach', time: 'sunset', fx: 'hearts', cast: [{ who: 'barquito', x: 0.05, z: -0.15, does: 'cheer', size: 1.2 }], props: [{ is: 'palm', x: -0.82, z: -0.3 }, { is: 'sandcastle', x: 0.72, z: 0.35 }, { is: 'starfish', x: -0.4, z: 0.7 }] },
    },
    {
      text: 'Ahora Farolito duerme de [día|day] y brilla de [noche|night]. ¡Y nadie se pierde!',
      scene: { set: 'sea', time: 'day', fx: 'zzz', cast: [{ who: 'faro', x: -0.1, z: -0.1, size: 1.3, does: 'sleep' }], props: [{ is: 'sun', x: 0.66, z: -0.85, y: 1.5 }, { is: 'paper_boat', x: 0.55, z: 0.35 }] },
    },
  ],
  quiz: [
    { ask: '¿Dónde vivía Farolito?', right: 'En medio del mar', wrong: ['En el bosque', 'En la montaña'], page: 1 },
    { ask: '¿Por qué se perdió el barquito?', right: 'Porque no había luz', wrong: ['Porque iba muy rápido', 'Porque no tenía vela'], page: 4 },
    { ask: '¿Cuándo duerme ahora Farolito?', right: 'De día', wrong: ['De noche', 'Nunca'], page: 8 },
  ],
};
