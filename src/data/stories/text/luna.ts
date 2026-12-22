import type { StoryBody } from '../types';

/** Level 1: the Moon comes down to play, and why it looks different every night. */
export const luna: StoryBody = {
  id: 'luna',
  cast: {
    lunita: { cutout: 'moon', color: '#FFE9A6', es: 'luna', en: 'moon' },
    barquito: { cutout: 'boat', color: '#6FB7E8', es: 'barco', en: 'boat' },
  },
  pages: [
    {
      text: '{nombre} miraba la [luna|moon] por la ventana. —Buenas [noches|night], Luna.',
      scene: { set: 'room', time: 'night', cast: [{ who: 'you', x: -0.45, z: 0.15, does: 'wave', look: 'back' }, { who: 'pet', x: 0.45, z: 0.3, look: 'back' }, { who: 'lunita', x: 0.0, z: -0.86, y: 1.62, size: 0.62, mood: 'happy' }] },
    },
    {
      text: '—¿Buenas noches? ¡Yo quiero [jugar|play]! —dijo la Luna. Y bajó de un salto. ¡Boing!',
      scene: { set: 'room', time: 'night', fx: 'sparkles', cast: [{ who: 'lunita', x: 0.05, z: 0, y: 0.45, size: 1.15, mood: 'happy', does: 'cheer' }, { who: 'you', x: -0.65, z: 0.1, look: 'right', does: 'surprise' }, { who: 'pet', x: 0.65, z: 0.35, look: 'left', does: 'surprise' }] },
    },
    {
      text: 'Jugaron a las escondidas. La Luna se metió detrás de un [arbusto|bush]… ¡y el arbusto brillaba!',
      scene: { set: 'meadow', time: 'night', fx: 'sparkles', cast: [{ who: 'lunita', x: 0.3, z: -0.4, y: 0.45, size: 1.1, mood: 'happy' }, { who: 'you', x: -0.55, z: 0.2, look: 'right', does: 'cheer' }], props: [{ is: 'bush', x: 0.3, z: 0.05, size: 1.25 }] },
    },
    {
      text: 'Probó la [resbaladilla|slide]. Se sentó… y se atoró. —¡Jalen! ¡Una, dos, tres! ¡Plop!',
      scene: { set: 'meadow', time: 'night', cast: [{ who: 'lunita', x: 0.12, z: 0.25, y: 0.65, size: 0.95, mood: 'surprise' }, { who: 'you', x: -0.62, z: 0.35, look: 'right', does: 'push' }, { who: 'pet', x: 0.7, z: 0.45, look: 'left', does: 'hop' }], props: [{ is: 'slide', x: 0.1, z: -0.25, turn: 40 }] },
    },
    {
      text: 'Luego rodó como [pelota|ball]. ¡Ruedo que te ruedo! Todos se reían a carcajadas.',
      scene: { set: 'meadow', time: 'night', fx: 'notes', cast: [{ who: 'lunita', x: 0.05, z: 0.3, size: 1.05, mood: 'happy', does: 'spin' }, { who: 'you', x: -0.65, z: -0.1, look: 'right', does: 'dance' }, { who: 'pet', x: 0.68, z: 0, look: 'left', does: 'hop' }], props: [{ is: 'ball', x: 0.45, z: 0.6, size: 0.8 }] },
    },
    {
      text: 'Pero el cielo se quedó muy [oscuro|dark]. —¿Y el puerto? —decía un barquito—. ¡No veo ni mi vela!',
      scene: { set: 'sea', time: 'night', fx: 'rain', cast: [{ who: 'barquito', x: 0, z: 0.15, size: 1.25, mood: 'sad', does: 'sad' }], props: [{ is: 'cloud', x: -0.6, z: -0.75, y: 1.4, color: '#8A8FB5' }] },
    },
    {
      text: '—Tengo que volver al [trabajo|work] —dijo la Luna—. Pero vamos a seguir jugando desde el cielo.',
      scene: { set: 'sea', time: 'night', fx: 'stars', cast: [{ who: 'lunita', x: -0.15, z: -0.2, y: 1.05, size: 1.1, mood: 'happy', does: 'wave' }, { who: 'barquito', x: 0.5, z: 0.3, size: 0.95, look: 'left', mood: 'happy', does: 'cheer' }] },
    },
    {
      text: '—Unas noches me escondo un poquito y me ves flaquita. Otras salgo [toda|whole]. ¡Búscame!',
      scene: { set: 'clouds', time: 'night', fx: 'stars', cast: [{ who: 'lunita', x: 0.35, z: 0.1, y: 0.6, size: 1.15, mood: 'happy' }], props: [{ is: 'moon', x: -0.55, z: -0.2, y: 0.9, size: 1.1 }] },
    },
    {
      text: 'Una noche, {nombre} miró arriba. La luna estaba [delgada|thin] como una uña. —¡Te veo!',
      scene: { set: 'meadow', time: 'night', fx: 'stars', cast: [{ who: 'you', x: -0.3, z: 0.25, size: 1.15, does: 'wave', mood: 'happy' }, { who: 'pet', x: 0.3, z: 0.4, does: 'hop' }], props: [{ is: 'moon', x: 0.3, z: -0.6, y: 1.35, size: 1.25 }] },
    },
  ],
  quiz: [
    { ask: '¿Por qué la Luna perdía a las escondidas?', right: 'Porque brillaba mucho', wrong: ['Porque se reía muy fuerte', 'Porque contaba muy rápido'], page: 3 },
    { ask: '¿Dónde se atoró la Luna?', right: 'En la resbaladilla', wrong: ['En la ventana', 'En el columpio'], page: 4 },
    { ask: '¿Cómo se ve la Luna si se esconde un poquito?', right: 'Flaquita', wrong: ['Verde', 'Cuadrada'], page: 8 },
  ],
};
