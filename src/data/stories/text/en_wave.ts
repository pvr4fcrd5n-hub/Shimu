import type { PropAt, StoryBody } from '../types';

/** The hour, up in the sky; and a judge's card. */
const clock = (h: number, x = 0.74): PropAt => ({ is: 'clock', x, z: -0.72, y: 1.28, size: 0.86, with: { h, cloud: true } });
const card = (n: number, x: number, z: number, y: number, size = 0.8): PropAt => ({ is: 'score', x, z, y, size, with: { n } });

/**
 * Level 1: s and f, isn't / don't / can't / doesn't, the time. The fish think that falling IS the show: they
 * give points for every splash and none for the best second of the day. Every fall is another picture, and at
 * twelve o'clock her sunglasses fly away: from then on a fish wears them.
 */
export const en_wave: StoryBody = {
  id: 'en_wave',
  cast: { olita2: { friend: 'olita', wear: {} } },
  pages: [
    {
      text: 'It is a sunny [Friday|viernes]. Olita has a new [surfboard|tabla de surf]. "I can surf!" she says. She can\'t. Not yet!',
      es: 'Es un viernes de mucho sol. Olita tiene una tabla nueva. —¡Yo sé surfear! —dice. No sabe. ¡Todavía no!',
      scene: { set: 'beach', time: 'day', cast: [{ who: 'olita', x: -0.12, z: 0.25, size: 1.3, does: 'cheer', mood: 'happy' }], props: [{ is: 'surf', x: 0.45, z: 0, size: 1.45, turn: -8 }, { is: 'sun', x: -0.62, z: -0.7, y: 0.95 }, { is: 'starfish', x: -0.65, z: 0.55 }] },
    },
    {
      text: 'It is ten o\'clock. One [foot|pie]… two feet… She can\'t stand! Splash! [Splash|chapuzón] number one.',
      es: 'Son las diez. Un pie… dos pies… ¡No logra quedarse de pie! ¡Splash! Chapuzón número uno.',
      scene: { set: 'sea', time: 'day', cast: [{ who: 'olita', x: -0.02, z: 0.05, y: 0.42, size: 1.25, tilt: 62, does: 'surprise', mood: 'surprise' }], props: [{ is: 'splash', x: 0.24, z: -0.1, size: 1.15 }, { is: 'surf', x: -0.58, z: 0.2, y: 0.34, size: 1.15, tilt: -28, with: { flat: true } }, clock(10)] },
    },
    {
      text: 'It is eleven o\'clock. Splash! [Splash|chapuzón] number two. Three [fish|peces] come to see. "Fantastic!" they say. "Five points!"',
      es: 'Son las once. ¡Splash! Chapuzón número dos. Tres peces vienen a ver. —¡Fantástico! —dicen—. ¡Cinco puntos!',
      scene: { set: 'sea', time: 'day', cast: [{ who: 'olita', x: -0.42, z: 0, y: -0.78, size: 1.45, tilt: 180 }], props: [{ is: 'splash', x: -0.42, z: 0.1, size: 1.35 }, { is: 'fish', x: 0.2, z: 0.4, y: 0.2, size: 1.5, turn: -20 }, { is: 'clownfish', x: 0.48, z: -0.15, y: 0.5, size: 1.6, turn: -20 }, card(5, 0.34, -0.25, 0.92), clock(11, -0.7)] },
    },
    {
      text: 'It is twelve o\'clock. Olita [sits|se sienta]. "I can\'t fall now!" Splash! [Splash|chapuzón] number three. "Six points!" say the fish.',
      es: 'Son las doce. Olita se sienta. —¡Así no me caigo! ¡Splash! Chapuzón número tres. —¡Seis puntos! —dicen los peces.',
      scene: { set: 'sea', time: 'day', cast: [{ who: 'olita2', x: -0.05, z: 0, y: 0.7, size: 1.2, tilt: -18, does: 'sit', mood: 'surprise' }], props: [{ is: 'splash', x: -0.05, z: 0.05, size: 1.4, with: { big: true } }, { is: 'surf', x: -0.02, z: 0.02, y: 1.72, size: 1, tilt: 14, with: { flat: true } }, { is: 'shades', x: 0.42, z: 0.1, y: 1.1, size: 1.1, tilt: 28 }, { is: 'clownfish', x: 0.62, z: 0.35, y: 0.2, size: 1.6, turn: -30 }, clock(12)] },
    },
    {
      text: 'It is one o\'clock. A small [crab|cangrejo] can surf! It doesn\'t fall. Olita does. Splash! [Splash|chapuzón] number four. "Seven points!"',
      es: 'Es la una. ¡Un cangrejito sabe surfear! No se cae. Olita sí. ¡Splash! Chapuzón número cuatro. —¡Siete puntos!',
      scene: { set: 'sea', time: 'day', cast: [{ who: 'olita2', x: -0.45, z: -0.05, y: -0.22, size: 1.25, tilt: -80, mood: 'surprise' }], props: [{ is: 'splash', x: -0.78, z: -0.05, y: 0.3, size: 0.8 }, { is: 'surf', x: 0.36, z: 0.3, y: 0.12, size: 1.6, with: { flat: true } }, { is: 'crab', x: 0.36, z: 0.3, y: 0.27, size: 1.8 }, { is: 'cool_fish', x: 0.74, z: -0.05, y: 0.5, size: 1.4, turn: -20 }, card(7, 0.7, -0.3, 0.86, 0.9), clock(1, -0.1)] },
    },
    {
      text: 'It is two o\'clock. A [friend|amigo] says hello. Olita [waves|saluda] at her friend. Splash! Splash number five. "Eight points!"',
      es: 'Son las dos. Un amigo dice hola. Olita levanta la patita para saludar. ¡Splash! Chapuzón número cinco. —¡Ocho puntos!',
      scene: { set: 'sea', time: 'day', cast: [{ who: 'brisa', x: 0.5, z: -0.35, y: 0.2, does: 'wave', size: 1.05 }, { who: 'olita2', x: -0.36, z: 0.1, y: 0.35, does: 'wave', size: 1.2, tilt: -38 }], props: [{ is: 'boat', x: 0.5, z: -0.3, size: 1.05 }, { is: 'surf', x: -0.34, z: 0.1, y: 0.26, size: 1.3, tilt: -20, with: { flat: true } }, { is: 'splash', x: -0.72, z: 0.1, size: 0.95 }, card(8, 0.1, 0.55, 0, 0.85), clock(2, -0.66)] },
    },
    {
      text: 'It is five o\'clock. One foot… two feet… Olita [stands|está de pie]! She doesn\'t fall! One fantastic [second|segundo].',
      es: 'Son las cinco. Un pie… dos pies… ¡Olita está de pie! ¡No se cae! Un segundo fantástico.',
      scene: { set: 'sea', time: 'day', fx: 'sparkles', cast: [{ who: 'olita2', x: 0, z: 0, y: 0.66, size: 1.3, does: 'cheer', mood: 'happy' }], props: [{ is: 'rainbow', x: 0, z: -1, y: 0.2, size: 1.8 }, { is: 'big_wave', x: 0, z: 0, size: 1.15 }, { is: 'surf', x: 0, z: 0.04, y: 0.6, size: 1.45, with: { flat: true } }, { is: 'cool_fish', x: 0.72, z: 0.55, y: 0.05, size: 1.5, turn: -30 }, clock(5, -0.72)] },
    },
    {
      text: 'The fish aren\'t happy. "Where is the [splash|chapuzón]?" they ask. "No splash, no points!" [Zero|cero]!',
      es: 'Los peces no están contentos. —¿Y el chapuzón? —preguntan—. ¡Sin chapuzón no hay puntos! ¡Cero!',
      scene: { set: 'sea', time: 'sunset', cast: [{ who: 'olita2', x: 0.5, z: 0, y: 0.12, does: 'think', size: 1.3 }], props: [{ is: 'surf', x: 0.5, z: 0, y: 0, size: 1.4, with: { flat: true } }, { is: 'fish', x: -0.68, z: 0.35, y: 0.12, size: 1.6, turn: 150 }, { is: 'cool_fish', x: -0.2, z: 0.3, y: 0.3, size: 1.7, turn: 150 }, card(0, -0.74, 0.1, 0.72), card(0, -0.2, 0.05, 0.92)] },
    },
    {
      text: 'It is six o\'clock. This isn\'t a fall. It is a [jump|salto]! Splash! [Splash|chapuzón] number six. "Ten points!"',
      es: 'Son las seis. Esto no es una caída. ¡Es un salto! ¡Splash! Chapuzón número seis. —¡DIEZ puntos!',
      scene: { set: 'sea', time: 'sunset', fx: 'sparkles', cast: [{ who: 'olita2', x: 0, z: 0, y: 1.02, size: 1.3, does: 'cheer', mood: 'happy' }], props: [{ is: 'splash', x: 0, z: 0.05, size: 1.75, with: { big: true } }, { is: 'cool_fish', x: 0.56, z: 0.35, y: 0.3, size: 1.7, turn: -30 }, { is: 'fish', x: -0.6, z: 0.35, y: 0.2, size: 1.6, turn: 150 }, card(10, 0.6, 0.05, 0.98, 0.95), clock(6, -0.72)] },
    },
  ],
  quiz: [
    { ask: 'What time is splash number one?', es: '¿A qué hora es el chapuzón número uno?', right: 'Ten o\'clock', wrong: ['One o\'clock', 'Five o\'clock'], page: 2 },
    { ask: 'Who can surf and doesn\'t fall?', es: '¿Quién sabe surfear y no se cae?', right: 'A small crab', wrong: ['A fish', 'A friend'], page: 5 },
    { ask: 'Why do the fish give zero points?', es: '¿Por qué los peces dan cero puntos?', right: 'There is no splash', wrong: ['There is no sun', 'There is no surfboard'], page: 8 },
  ],
};
