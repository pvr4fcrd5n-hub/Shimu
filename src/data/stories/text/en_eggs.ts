import type { StoryBody } from '../types';

/** The coats of paint, and the shell of somebody who sleeps rolled up. */
const BLUE = '#6DB4F2', PINK = '#FF9CC2', GREEN = '#86D27C', SHELL = '#8E9BE4';
const BROWN = '#D09A6B', WHITE = '#FFFDF6', SPECKLED = '#DDF0C2';

/** Level 2, unit: one and many (babies, boxes, feet, geese, mice, sheep); this, that, these, those; am, is, are. */
export const en_eggs: StoryBody = {
  id: 'en_eggs',
  cast: { nube: { cutout: 'cloud', color: '#DCEBFA', es: 'nube', en: 'cloud' } },
  pages: [
    {
      text: 'There are four [eggs|huevos] near the [hay|paja]! One is blue, one is pink, one is green… and that one is very big. "Whose eggs are these?" asks Nana Coco.',
      es: '¡Hay cuatro huevos junto a la paja! Uno es azul, uno es rosa, uno es verde… y ese es grandísimo. —¿De quién son estos huevos? —pregunta Nana Coco.',
      scene: { set: 'meadow', time: 'day', cast: [{ who: 'coco', x: -0.62, z: 0, look: 'right', does: 'surprise', size: 1.15 }], props: [{ is: 'haystack', x: 0.34, z: -0.6, size: 1.4 }, { is: 'egg', x: -0.12, z: 0.45, color: BLUE, size: 0.7 }, { is: 'egg', x: 0.2, z: 0.6, color: PINK, size: 0.7 }, { is: 'egg', x: 0.52, z: 0.45, color: GREEN, size: 0.7 }, { is: 'egg', x: 0.72, z: -0.05, color: SHELL, with: { ball: true }, size: 1.6 }] },
    },
    {
      text: '"Are these your eggs?" she asks the [hen|gallina]. "No, they aren\'t," says the hen. "My eggs are [brown|cafés]. Those eggs are blue, pink, and green!"',
      es: '—¿Estos huevos son tuyos? —le pregunta a la gallina. —No, no son míos —dice la gallina—. Mis huevos son cafés. ¡Esos son de colores: azul, rosa y verde!',
      scene: { set: 'meadow', time: 'day', cast: [{ who: 'coco', x: -0.58, z: 0, look: 'right', does: 'talk', size: 1.1 }], props: [{ is: 'farm_hen', x: 0.6, z: 0, turn: -40, size: 1.5 }, { is: 'egg', x: -0.2, z: 0.55, color: BLUE, size: 0.7 }, { is: 'egg', x: 0.05, z: 0.7, color: PINK, size: 0.7 }, { is: 'egg', x: 0.3, z: 0.55, color: GREEN, size: 0.7 }, { is: 'barn', x: 0.05, z: -0.85, size: 1.2 }] },
    },
    {
      text: '"Are these your eggs?" she asks the [geese|gansas]. "No, they aren\'t," say the geese. "Our eggs are [white|blancos]. Those eggs are very silly!"',
      es: '—¿Estos huevos son suyos? —les pregunta a las gansas. —No, no son nuestros —dicen las gansas—. Los nuestros son blancos. ¡Esos huevos están muy chistosos!',
      scene: { set: 'patio', time: 'day', cast: [{ who: 'coco', x: -0.6, z: 0, look: 'right', does: 'talk', size: 1.1 }], props: [{ is: 'goose', x: 0.28, z: -0.3, turn: -35, size: 1.3 }, { is: 'goose', x: 0.76, z: 0.05, turn: -45, size: 1.3 }, { is: 'egg', x: -0.2, z: 0.6, color: BLUE, size: 0.7 }, { is: 'egg', x: 0.05, z: 0.72, color: PINK, size: 0.7 }, { is: 'egg', x: 0.3, z: 0.6, color: GREEN, size: 0.7 }] },
    },
    {
      text: '"Look! That egg has feet!" say two [mice|ratones]. "No, it doesn\'t," says Nana Coco. "Those are [sheep|ovejas]. Sheep have feet. Eggs don\'t have feet!"',
      es: '—¡Mira! ¡Ese huevo tiene patas! —dicen dos ratones. —Claro que no —dice Nana Coco—. Esas son ovejas. Las ovejas tienen patas. ¡Los huevos no tienen patas!',
      scene: { set: 'meadow', time: 'day', cast: [{ who: 'coco', x: -0.5, z: -0.2, look: 'left', does: 'talk', size: 1.1 }], props: [{ is: 'egg', x: 0.06, z: 0.45, color: SHELL, with: { ball: true, feet: true }, size: 1.7 }, { is: 'sheep', x: 0.46, z: -0.55, size: 1.05 }, { is: 'sheep', x: 0.92, z: -0.1, size: 1.05, turn: -15 }, { is: 'mouse', x: -0.82, z: 0.45, size: 1.4, turn: 60 }, { is: 'mouse', x: -0.5, z: 0.75, size: 1.4, turn: 60 }] },
    },
    {
      text: 'Plop! Rain! Now the blue egg is brown. The pink egg is white. It is paint! "That is my [egg|huevo]!" says the [hen|gallina]. "That is my egg!" says a goose.',
      es: '¡Plop, plop! ¡Lluvia! El huevo azul ahora es café. El huevo rosa es blanco. ¡Era pintura! —¡Ese es mi huevo! —dice la gallina. —¡Ese es el mío! —dice una gansa.',
      scene: { set: 'meadow', time: 'day', fx: 'rain', cast: [{ who: 'coco', x: 0, z: -0.45, does: 'surprise', size: 1.05 }, { who: 'nube', x: 0.05, z: -0.7, y: 1.55, size: 1, mood: 'happy' }], props: [{ is: 'farm_hen', x: -0.72, z: 0.1, turn: 40, size: 1.4 }, { is: 'goose', x: 0.74, z: 0.1, turn: -40, size: 1.3 }, { is: 'egg', x: -0.32, z: 0.55, color: BROWN, size: 0.9 }, { is: 'egg', x: 0.3, z: 0.55, color: WHITE, size: 0.9 }, { is: 'egg', x: 0, z: 0.7, color: SPECKLED, with: { dots: true }, size: 0.9 }] },
    },
    {
      text: 'Crack, crack, crack! These are [babies|bebés]! This one is a chick. This one is a goose. And that one is a… [turtle|tortuga]! "I\'m… coming!" says Mom Turtle.',
      es: '¡Crac, crac, crac! ¡Son bebés! Este es un pollito. Este es un gansito. Y ese es una… ¡tortuga! —Ya… voy… —dice Mamá Tortuga.',
      scene: { set: 'meadow', time: 'day', fx: 'sparkles', cast: [{ who: 'coco', x: -0.25, z: -0.4, does: 'cheer', size: 1.15 }], props: [{ is: 'chick', x: -0.66, z: 0.4, size: 1.8 }, { is: 'goose', x: 0.02, z: 0.5, size: 0.9, color: '#FFE58F' }, { is: 'turtle', x: 0.6, z: 0.5, size: 1.15, turn: -10 }, { is: 'turtle', x: 0.72, z: -0.85, size: 1.5, turn: -40 }, { is: 'egg', x: -0.34, z: 0.85, color: BROWN, with: { open: true }, size: 0.8 }] },
    },
    {
      text: 'That big egg is wet. Is it a baby, too? "Achoo!" says the big [egg|huevo]. "Eggs don\'t say achoo!" says Nana Coco.',
      es: 'Ese huevo grande está mojado. ¿También es un bebé? —¡Achú! —dice el huevo grande. —¡Los huevos no dicen achú! —dice Nana Coco.',
      scene: { set: 'meadow', time: 'sunset', cast: [{ who: 'coco', x: -0.58, z: 0, look: 'right', does: 'surprise', size: 1.15 }], props: [{ is: 'egg', x: 0.26, z: 0.1, color: SHELL, with: { ball: true, feet: true, ear: true }, size: 1.8 }, { is: 'turtle', x: 0.88, z: -0.55, size: 1.4, turn: -25 }, { is: 'turtle', x: 0.86, z: 0.5, size: 0.9, turn: -35 }] },
    },
    {
      text: '"I\'m not an egg!" it says. "I\'m Cuarzo! I\'m an [armadillo|armadillo]. These are my feet. Those are my [paints|pinturas]. And those eggs are my art!"',
      es: '—¡No soy un huevo! —dice—. ¡Soy Cuarzo! Soy un armadillo. Estas son mis patas. Esas son mis pinturas. ¡Y esos huevos son mis obras de arte!',
      scene: { set: 'meadow', time: 'sunset', fx: 'sparkles', cast: [{ who: 'cuarzo', x: 0.12, z: 0.1, does: 'wave', size: 1.35 }, { who: 'coco', x: -0.64, z: -0.2, look: 'right', does: 'surprise', size: 1.05 }], props: [{ is: 'paints', x: 0.74, z: 0.3, size: 1.1 }, { is: 'egg', x: -0.42, z: 0.62, color: BLUE, size: 0.7 }, { is: 'egg', x: -0.18, z: 0.76, color: PINK, size: 0.7 }, { is: 'egg', x: 0.38, z: 0.76, color: GREEN, size: 0.7 }] },
    },
    {
      text: 'It is night. Nana Coco is asleep. Cuarzo is asleep, too. But these three [babies|bebés] aren\'t asleep. And those [paints|pinturas] are open…',
      es: 'Es de noche. Nana Coco está dormida. Cuarzo también está dormido. Pero estos tres bebés no están dormidos. Y esas pinturas están abiertas…',
      scene: { set: 'meadow', time: 'night', fx: 'zzz', cast: [{ who: 'coco', x: -0.4, z: -0.65, does: 'sleep', size: 1.1 }], props: [{ is: 'egg', x: 0.55, z: -0.5, color: SHELL, with: { ball: true, ear: true }, size: 1.7 }, { is: 'paints', x: 0.05, z: 0.4, size: 1.1 }, { is: 'chick', x: -0.72, z: 0.3, size: 1.8, turn: 55 }, { is: 'goose', x: 0.6, z: 0.45, size: 0.8, turn: -50, color: '#FFE58F' }, { is: 'turtle', x: -0.3, z: 0.85, size: 1, turn: 50 }] },
    },
    {
      text: 'Good morning! This [sheep|oveja] is blue. This sheep is pink. And that sheep is green! "Whose sheep are these?" asks Nana Coco. "Peep!" say the [babies|bebés].',
      es: '¡Buenos días! Esta oveja es azul. Esta oveja es rosa. ¡Y esa oveja es verde! —¿De quién son estas ovejas? —pregunta Nana Coco. —¡Pío! —dicen los bebés.',
      scene: { set: 'meadow', time: 'day', fx: 'petals', cast: [{ who: 'coco', x: -0.74, z: -0.25, look: 'right', does: 'surprise', size: 1.05 }], props: [{ is: 'sheep', x: -0.18, z: -0.1, color: BLUE, size: 1.15 }, { is: 'sheep', x: 0.32, z: -0.35, color: PINK, size: 1.15 }, { is: 'sheep', x: 0.82, z: -0.1, color: GREEN, size: 1.15 }, { is: 'chick', x: 0.1, z: 0.65, color: PINK, size: 1.8 }, { is: 'goose', x: 0.52, z: 0.65, color: BLUE, size: 0.8 }] },
    },
  ],
  quiz: [
    { ask: 'Who says that the big egg has feet?', es: '¿Quién dice que el huevo grande tiene patas?', right: 'Two mice', wrong: ['The hen', 'The geese'], page: 4 },
    { ask: 'Who is the big egg?', es: '¿Quién es el huevo grande?', right: 'Cuarzo, the armadillo', wrong: ['A baby goose', 'A very big turtle'], page: 8 },
    { ask: 'What color are the sheep in the morning?', es: '¿De qué color son las ovejas en la mañana?', right: 'Blue, pink, and green', wrong: ['Brown and white', 'Purple and yellow'], page: 10 },
  ],
};
