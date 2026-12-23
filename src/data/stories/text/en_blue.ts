import type { CastLook, StoryBody } from '../types';

/**
 * Level 2: questions (who, what, where, how many, can you, do you), adjectives before the noun. Whoever looks well
 * finds the blue cup behind the rock from the first page on; the friends never look down.
 */
const crab: CastLook = { cutout: 'cupcrab', color: '#4F9BE0', es: 'cangrejito', en: 'crab' };
/** As long as nobody knows, a tap on it only says "cup": one more clue. */
const cup: CastLook = { ...crab, es: 'taza', en: 'cup' };

export const en_blue: StoryBody = {
  id: 'en_blue',
  cast: {
    crab,
    cup,
    whale: { cutout: 'whale', color: '#5FA8E8', es: 'ballena', en: 'whale' },
    octopus: { cutout: 'octopus', color: '#82BCF6', es: 'pulpo', en: 'octopus' },
    dragon: { critter: 'dragoncito', fur: '#6FB1F0', belly: '#FFF6E0', accent: '#FFC46A', eyes: 'sparkle', es: 'dragoncito', en: 'dragon' },
  },
  pages: [
    {
      text: 'What is in the small [bottle|botella]? A [note|mensaje]! "Hello. Do you like tea? Can you guess who I am?" reads Olita.',
      es: '¿Qué hay en la botellita? ¡Un mensaje! —«Hola. ¿Te gusta el té? ¿Adivinas quién soy?» —lee Olita.',
      scene: { set: 'beach', time: 'day', cast: [{ who: 'olita', x: -0.1, z: 0.05, size: 1.3, does: 'surprise' }, { who: 'cup', x: 0.7, z: -0.4, size: 0.7 }], props: [{ is: 'note', x: -0.62, z: 0.3, size: 1.25, with: { by: 'cup' } }, { is: 'bottle', x: 0.3, z: 0.6 }, { is: 'rock', x: 0.7, z: -0.1, size: 1.2 }] },
    },
    {
      text: 'The friends write a [note|mensaje], too. "Yes, we do! Are you big? What color are you?" Splash! The [bottle|botella] goes back to the sea.',
      es: 'Los amigos también escriben un mensaje. «¡Sí nos gusta! ¿Eres grande? ¿De qué color eres?». ¡Splash! La botella regresa al mar.',
      scene: { set: 'beach', time: 'day', cast: [{ who: 'estela', x: -0.68, z: 0.15, does: 'wave', size: 1.05 }, { who: 'brisa', x: -0.18, z: -0.05, look: 'right', size: 1.05 }, { who: 'cup', x: 0.76, z: 0.15, size: 0.7 }], props: [{ is: 'splash', x: 0.4, z: -0.6, size: 0.9 }, { is: 'bottle', x: 0.4, z: -0.55, y: 0.4 }, { is: 'rock', x: 0.76, z: 0.48, size: 1.1 }, { is: 'note', x: -0.4, z: 0.62, size: 0.8, with: { by: 'question' } }] },
    },
    {
      text: 'A new note comes. "I am small and blue," it says. "A small blue [whale|ballena]!" says Captain Brisa. "Can a whale drink [tea|té]?"',
      es: 'Llega otro mensaje. «Soy pequeño y azul». —¡Una ballenita azul! —dice el Capitán Brisa—. ¿Las ballenas toman té?',
      scene: { set: 'clouds', time: 'day', fx: 'sparkles', cast: [{ who: 'whale', x: 0.3, z: -0.05, y: 0.08, size: 1.1 }, { who: 'brisa', x: -0.55, z: 0.15, does: 'think', size: 1.15 }], props: [{ is: 'tea', x: 0.2, z: 0.6, size: 1.1 }] },
    },
    {
      text: '"How many legs do you have?" "Ten," says the next note. "Eight and two!" says Estela. "Is it a blue [octopus|pulpo] with a [bird|pájaro] on its head?"',
      es: '—¿Cuántas patas tienes? «Diez», dice el siguiente mensaje. —¡Ocho y dos! —dice Estela—. ¿Será un pulpo azul con un pájaro en la cabeza?',
      scene: { set: 'clouds', time: 'night', fx: 'stars', cast: [{ who: 'octopus', x: 0.28, z: 0, size: 1.3 }, { who: 'estela', x: -0.55, z: 0.15, does: 'think', size: 1.15 }], props: [{ is: 'bird', x: 0.28, z: 0, y: 1.12, size: 1.3 }] },
    },
    {
      text: '"I have one round [handle|asa]," says the next note. "That is a tail!" says Olita. "Is it a little blue [dragon|dragoncito] with a big wet nose?"',
      es: '«Tengo un asa redonda», dice el siguiente mensaje. —¡Eso es una cola! —dice Olita—. ¿Será un dragoncito azul de nariz grande y mojada?',
      scene: { set: 'clouds', time: 'sunset', fx: 'sparkles', cast: [{ who: 'dragon', x: 0.3, z: 0.05, size: 1.35, look: 'left', does: 'hop', mood: 'happy' }, { who: 'olita', x: -0.5, z: 0.15, does: 'think', size: 1.15 }], props: [{ is: 'cup', x: -0.08, z: 0.65 }] },
    },
    {
      text: '"Can you come for [tea|té]? Where are you?" write the friends. The answer comes fast. "Yes, I can. I am very near you. But I am very [shy|tímido]."',
      es: '«¿Puedes venir a tomar el té? ¿Dónde estás?», escriben los amigos. La respuesta llega rápido. «Sí puedo. Estoy muy cerca. Pero soy muy tímido».',
      scene: { set: 'beach', time: 'day', cast: [{ who: 'olita', x: -0.62, z: 0.1, does: 'hop', size: 1.1 }, { who: 'coco', x: 0, z: -0.1, mood: 'happy', size: 1.15 }, { who: 'cup', x: 0.72, z: -0.4, size: 0.75 }], props: [{ is: 'note', x: -0.28, z: 0.55, with: { by: 'heart' } }, { is: 'tea', x: 0.3, z: 0.6, size: 1.1 }, { is: 'rock', x: 0.72, z: -0.1, size: 1.2 }] },
    },
    {
      text: 'The tea is hot. The friends look left. They look right. Olita is [sad|triste]. "Where is our new friend?" They don\'t look [down|abajo].',
      es: 'El té está caliente. Los amigos miran a un lado. Miran al otro. Olita está triste. —¿Dónde está nuestro nuevo amigo? Nadie mira abajo.',
      scene: { set: 'beach', time: 'sunset', cast: [{ who: 'olita', x: -0.6, z: -0.05, look: 'left', does: 'sad', size: 1.1 }, { who: 'brisa', x: 0.6, z: -0.05, look: 'right', size: 1.1 }, { who: 'cup', x: 0, z: 0.5, size: 0.9, mood: 'happy' }], props: [{ is: 'table', x: 0, z: -0.45 }, { is: 'tea', x: 0, z: -0.45, y: 0.52 }] },
    },
    {
      text: 'Nana Coco takes a pretty blue cup. "Who wants tea in this [cup|taza]?" "No, thank you," says the cup. "This cup is my [house|casa]!"',
      es: 'Nana Coco toma una linda taza azul. —¿Quién quiere té en esta taza? —No, gracias —dice la taza—. ¡Esta taza es mi casa!',
      scene: { set: 'beach', time: 'sunset', fx: 'sparkles', cast: [{ who: 'coco', x: -0.42, z: 0, does: 'surprise', size: 1.3 }, { who: 'cup', x: 0.35, z: 0.05, y: 0.52, size: 1.15, mood: 'surprise' }], props: [{ is: 'table', x: 0.35, z: 0 }, { is: 'tea', x: -0.02, z: 0.62, size: 1.1 }] },
    },
    {
      text: 'It is a small [crab|cangrejito]! Ten legs, one handle, one happy face. "Why do you write notes?" asks Estela. "Because [tea|té] for one isn\'t fun," says the crab.',
      es: '¡Es un cangrejito! Diez patas, un asa y una cara feliz. —¿Por qué escribes mensajes? —pregunta Estela. —Porque tomar té solito no es divertido —dice el cangrejito.',
      scene: { set: 'beach', time: 'night', fx: 'hearts', cast: [{ who: 'crab', x: 0, z: 0.3, size: 1.1, mood: 'happy' }, { who: 'olita', x: -0.66, z: 0.05, does: 'cheer', size: 1.1 }, { who: 'estela', x: 0.66, z: 0.05, does: 'cheer', size: 1.1 }], props: [{ is: 'tea', x: -0.42, z: 0.68 }, { is: 'tea', x: 0.42, z: 0.68 }, { is: 'lantern', x: 0, z: -0.45, size: 1.2 }] },
    },
    {
      text: 'The next day, a very big [bottle|botella] comes. "Do you like tea? I am big and blue. I have a big wet [nose|nariz]. Who am I?"',
      es: 'Al día siguiente llega una botella muy grande. «¿Te gusta el té? Soy grande y azul. Tengo una nariz grande y mojada. ¿Quién soy?».',
      scene: { set: 'beach', time: 'day', cast: [{ who: 'whale', x: 0.28, z: -0.75, y: 0.14, size: 1.8 }, { who: 'crab', x: -0.58, z: 0.15, size: 0.95, mood: 'surprise' }], props: [{ is: 'bottle', x: 0.12, z: 0.6, size: 1.7 }] },
    },
  ],
  quiz: [
    { ask: 'How many legs does the new friend have?', es: '¿Cuántas patas tiene el nuevo amigo?', right: 'Ten', wrong: ['Four', 'Two'], page: 4 },
    { ask: 'What is the blue cup?', es: '¿Qué es la taza azul?', right: 'It is the crab\'s house', wrong: ['It is Olita\'s hat', 'It is a small boat'], page: 8 },
    { ask: 'Why does the crab write notes?', es: '¿Por qué escribe mensajes el cangrejito?', right: 'Tea for one isn\'t fun', wrong: ['He can\'t find his cup', 'He wants to be a dragon'], page: 9 },
  ],
};
