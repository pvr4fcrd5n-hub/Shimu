import type { StoryBody } from '../types';

/**
 * Level 1. Sounds d and t; a, an, the; the days of the week. One tap on Monday, two on Tuesday, three, four:
 * ten little taps in all, and on Friday they come together.
 */
export const en_drum: StoryBody = {
  id: 'en_drum',
  cast: { medalist: { friend: 'tito', costume: { tail_medal: ['#FFC94A', '#5E8FE0'] }, es: 'la medalla de la cola', en: 'medal' } },
  pages: [
    {
      text: 'The talent [show|función] is on Friday. "I don\'t have a talent," says Tito. "I only have a [tail|cola]."',
      es: 'El viernes es la función de talentos. —Yo no tengo ningún talento —dice Tito—. Solo tengo una cola.',
      scene: { set: 'town', time: 'day', cast: [{ who: 'tito', x: 0.05, z: 0.35, look: 'right', does: 'sad', size: 1.2 }], props: [{ is: 'stage', x: 0, z: -0.45, size: 1.3, with: { closed: true } }] },
    },
    {
      text: 'On Monday, Tito plays a [drum|tambor]. Dum, dum, POP! He is in the drum! "Tap!" goes his tail. "Not now, tail!"',
      es: 'El lunes, Tito toca un tambor. Dum, dum, ¡POP! ¡Está adentro del tambor! —¡Tap! —hace su cola. —¡Ahora no, cola!',
      scene: { set: 'meadow', time: 'day', cast: [{ who: 'tito', x: 0, z: 0, y: 0.35, look: 'right', does: 'surprise', size: 1.1, taps: 1 }], props: [{ is: 'drum', x: 0, z: 0.1, size: 1.6 }] },
    },
    {
      text: 'On Tuesday, he plays a [trumpet|trompeta]. Toot… POP! A [donut|dona] comes out! "Tap, tap!" goes his tail. "Not now, tail!"',
      es: 'El martes toca una trompeta. Tuuut… ¡POP! ¡Sale una dona! —¡Tap, tap! —hace su cola. —¡Ahora no, cola!',
      scene: { set: 'beach', time: 'day', cast: [{ who: 'tito', x: -0.42, z: 0.15, look: 'right', does: 'surprise', size: 1.25, taps: 2 }], props: [{ is: 'trumpet', x: -0.03, z: 0.2, y: 0.42, size: 1.1 }, { is: 'donut', x: 0.6, z: 0.1, y: 0.75, size: 1.1 }] },
    },
    {
      text: 'On Wednesday, he dances. Turn, turn… SPLASH! "Tap, tap, tap!" goes his tail. "Not now, tail!" says a [duck|pato] in the [tub|tina].',
      es: 'El miércoles baila. Vuelta, vuelta… ¡SPLASH! —¡Tap, tap, tap! —hace su cola. —¡Ahora no, cola! —dice un pato en la tina.',
      scene: { set: 'room', time: 'day', fx: 'bubbles', cast: [{ who: 'tito', x: -0.16, z: 0, y: 0.42, look: 'right', does: 'surprise', size: 1.05, taps: 3 }], props: [{ is: 'bathtub', x: 0, z: 0.15, size: 1.8 }, { is: 'splash', x: 0, z: -0.35, y: 0.45, size: 1.3, with: { big: true } }, { is: 'duck', x: 0.21, z: 0.15, y: 0.52, size: 1.25, turn: -25 }] },
    },
    {
      text: 'On Thursday, he does a trick. "I am not here!" says Tito. "Tap, tap, tap, tap!" goes the [box|caja]. "Oh, tail!"',
      es: 'El jueves hace un truco. —¡Yo no estoy aquí! —dice Tito. —¡Tap, tap, tap, tap! —hace la caja. —¡Ay, cola!',
      scene: { set: 'forest', time: 'day', cast: [{ who: 'tito', x: 0.3, z: 0.1, look: 'right', size: 0.95, taps: 4 }, { who: 'castor', x: -0.55, z: 0.1, look: 'right', does: 'think', size: 1.1 }], props: [{ is: 'box', x: 0.3, z: 0.2, size: 1.8 }] },
    },
    {
      text: 'It is Friday. Tito is on the [stage|escenario]. No drum, no trumpet, no dance, no trick. "Oh, no!"',
      es: 'Es viernes. Tito está en el escenario. Sin tambor, sin trompeta, sin baile, sin truco. —¡Ay, no!',
      scene: { set: 'town', time: 'night', cast: [{ who: 'tito', x: 0, z: -0.3, y: 0.2, does: 'sad', size: 1.25 }, { who: 'you', x: -0.55, z: 0.65, look: 'back', size: 0.9 }, { who: 'luna', x: 0.55, z: 0.65, look: 'back', size: 0.9 }], props: [{ is: 'stage', x: 0, z: -0.5, size: 1.6 }] },
    },
    {
      text: 'There is an empty [tin can|lata] behind him. His tail goes… TAP! "Oh!" says Tito. "NOW, tail!"',
      es: 'Hay una lata vacía detrás de él. Su cola hace… ¡TAP! —¡Oh! —dice Tito—. ¡AHORA sí, cola!',
      scene: { set: 'town', time: 'night', fx: 'sparkles', cast: [{ who: 'tito', x: 0.25, z: 0.2, look: 'right', does: 'surprise', size: 1.5, taps: 1 }], props: [{ is: 'stage', x: 0, z: -0.5, size: 1.8 }, { is: 'tins', x: -0.14, z: 0.12, size: 1.5, with: { n: 1 } }] },
    },
    {
      text: 'Tap, tap… ten little taps! The doctor dances. The [duck|pato] dances. The [donut|dona] dances. You dance, too!',
      es: 'Tap, tap… ¡diez golpecitos! Baila la doctora. Baila el pato. Baila la dona. ¡Y tú también bailas!',
      scene: { set: 'town', time: 'night', fx: 'lights', cast: [{ who: 'tito', x: -0.12, z: -0.25, y: 0.2, does: 'dance', mood: 'happy', size: 1.1 }, { who: 'you', x: -0.62, z: 0.4, does: 'dance' }, { who: 'luna', x: 0.62, z: 0.4, does: 'dance' }], props: [{ is: 'stage', x: 0, z: -0.5, size: 1.6 }, { is: 'tins', x: 0.3, z: -0.35, y: 0.2 }, { is: 'duck', x: 0, z: 0.6, size: 1.15 }, { is: 'donut', x: 0, z: -0.3, y: 1.6, size: 1.1 }] },
    },
    {
      text: 'The [medal|medalla] is for the tail! "Good night, tail," says Tito. "Tap!" goes his tail.',
      es: '¡La medalla es para la cola! —Buenas noches, cola —dice Tito. —¡Tap! —hace su cola.',
      scene: { set: 'room', time: 'night', fx: 'zzz', cast: [{ who: 'medalist', x: -0.05, z: 0.25, look: 'left', does: 'sleep', size: 1.35, taps: 1 }], props: [{ is: 'rug', x: 0, z: 0.25, size: 1.2 }, { is: 'floor_lamp', x: -0.72, z: -0.4 }] },
    },
  ],
  quiz: [
    { ask: 'What comes out of the trumpet?', es: '¿Qué sale de la trompeta?', right: 'A donut', wrong: ['A duck', 'A tin can'], page: 3 },
    { ask: 'When is Tito in a box?', es: '¿Cuándo está Tito en una caja?', right: 'On Thursday', wrong: ['On Monday', 'On Friday'], page: 5 },
    { ask: 'Who gets the medal?', es: '¿A quién le dan la medalla?', right: 'The tail', wrong: ['The duck', 'The doctor'], page: 9 },
  ],
};
