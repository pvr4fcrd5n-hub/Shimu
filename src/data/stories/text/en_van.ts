import type { ActId, CastAt, StoryBody } from '../types';
import { it, on } from '../stage';

/** The four friends looking out through the roof of the van: `x` and `y` are the van's (its size 1.05, its z −0.3). Close together, because on a wide page the van takes less of it. */
const riders = (x: number, y: number, does?: ActId): CastAt[] => [
  on('estela', x - 0.27, -0.6, { y: y + 1.1, size: 0.58, does }), on('coco', x + 0.13, -0.6, { y: y + 1.12, size: 0.58, does }),
  on('tito', x - 0.09, 0, { y: y + 1.13, size: 0.56, does }), on('brisa', x + 0.31, 0, { y: y + 1.05, size: 0.62, does }),
];

/**
 * Level 2: b and v; always, usually, never; first, second, third; because, so. The van fills up with faces (whoever got in
 * looks out through its roof) and the captain is less sure each time that it is never full.
 */
export const en_van: StoryBody = {
  id: 'en_van',
  pages: [
    {
      text: 'On Saturdays, Captain Brisa always visits the mountain in his [balloon|globo]. But today it can\'t fly because there is no [wind|viento].',
      es: 'Los sábados, el Capitán Brisa siempre visita la montaña en su globo. Pero hoy el globo no puede volar, porque no hay nada de viento.',
      scene: { set: 'meadow', cast: [on('brisa', -0.42, 0.35, { size: 1.15, does: 'sad' })], props: [it('big_balloon', 0.34, -0.3, { y: 0.16, size: 1.6 })] },
    },
    {
      text: '"So let\'s go in my [van|camioneta]!" he says. It is a very, very old van. "Get in, everybody! My van is never full!"',
      es: '—¡Entonces vamos en mi camioneta! —dice. Es una camioneta viejísima. —¡Suban todos! ¡Mi camioneta nunca se llena!',
      scene: { set: 'town', cast: [on('brisa', -0.6, 0.45, { size: 1.15, does: 'wave' })], props: [it('van', 0.32, -0.1, { turn: -35, size: 1.1 }), it('van_patches', 0.32, -0.1, { turn: -35, size: 1.1 })] },
    },
    {
      text: 'First, Nana Coco gets in with a big basket of [vegetables|verduras]. Bump! "My van is never full!" says Captain Brisa.',
      es: 'Primero sube Nana Coco con una canasta grande de verduras. ¡Pum! —¡Mi camioneta nunca se llena! —dice el Capitán Brisa.',
      scene: { set: 'town', cast: [on('coco', -0.66, 0.3, { size: 1.1, look: 'right' }), on('brisa', 0.45, -0.3, { y: 1.08, size: 0.78, does: 'wave' })], props: [it('van', 0.24, -0.3, { turn: 90 }), it('van_patches', 0.24, -0.3, { turn: 90 }), it('fruit_basket', -0.15, 0.55, { size: 1.15 }), it('carrot', -0.22, 0.52, { y: 0.25 }), it('corn', -0.06, 0.52, { y: 0.2, size: 0.5 })] },
    },
    {
      text: 'Second, Tito gets in with a very big [box|caja]. "It\'s a surprise!" he says. Bump! Bump! "My van is… never full."',
      es: 'El segundo en subir es Tito, con una caja enorme. —¡Es una sorpresa! —dice. ¡Pum! ¡Pum! —Mi camioneta… nunca se llena.',
      scene: { set: 'town', cast: [on('tito', -0.68, 0.35, { size: 1.05, look: 'right' }), on('brisa', 0.47, -0.3, { y: 1.08, size: 0.76, does: 'think' }), on('coco', 0.07, -0.3, { y: 1.06, size: 0.74 })], props: [it('van', 0.24, -0.3, { turn: 90 }), it('van_patches', 0.24, -0.3, { turn: 90 }), it('box', -0.15, 0.5, { size: 1.7 })] },
    },
    {
      text: 'Third, Estela gets in with her [piano|piano]. A piano! Bump! Bump! BUMP! "My van is… very [full|llena]," says Captain Brisa.',
      es: 'La tercera en subir es Estela, con su piano. ¡Un piano! ¡Pum! ¡Pum! ¡PUM! —Mi camioneta está… muy llena —dice el Capitán Brisa.',
      scene: { set: 'town', cast: [on('estela', -0.7, 0.4, { does: 'cheer' }), on('brisa', 0.48, 0, { y: 1.07, size: 0.66, does: 'surprise' }), on('coco', 0.27, -0.62, { y: 1.1, size: 0.64 }), on('tito', 0.05, 0, { y: 1.12, size: 0.62 })], props: [it('van', 0.24, -0.3, { turn: 90 }), it('van_patches', 0.24, -0.3, { turn: 90 }), it('piano', -0.12, 0.45, { size: 0.95 })] },
    },
    {
      text: 'The balloon can\'t get in, so it goes on top. The van is very slow. First, a duck passes it. Second, a turtle. Third, a [snail|caracol]!',
      es: 'El globo ya no cabe, así que va arriba. La camioneta es lentísima. Primero la rebasa un pato. Después, una tortuga. ¡Y al final, un caracol!',
      scene: { set: 'meadow', cast: riders(-0.3, 0), props: [it('van', -0.3, -0.3, { size: 1.05, turn: 90 }), it('van_patches', -0.3, -0.3, { size: 1.05, turn: 90 }), it('big_balloon', -0.3, -0.7, { y: 1.55, size: 1.05 }), it('duck', 0.84, -0.3, { turn: 70 }), it('turtle', 0.58, 0.2, { turn: 70 }), it('snail', 0.24, 0.8, { size: 1.2, turn: 70 })] },
    },
    {
      text: 'Then… Whoosh! A very big wind! The van goes bump, bump, bump… and [up|arriba]! "Vans never fly!" says the [duck|pato].',
      es: 'De pronto… ¡Fuuush! ¡Llega un viento muy fuerte! La camioneta hace pum, pum, pum… ¡y sube! —¡Las camionetas nunca vuelan! —dice el pato.',
      scene: { set: 'meadow', fx: 'leaves', cast: riders(0.18, 0.42, 'surprise'), props: [it('van', 0.18, -0.3, { size: 1.05, y: 0.42, turn: 90 }), it('van_patches', 0.18, -0.3, { size: 1.05, y: 0.42, turn: 90 }), it('big_balloon', 0.18, -0.7, { y: 1.9, size: 0.95 }), it('duck', -0.6, 0.45, { size: 1.2, turn: 25 }), it('snail', 0.55, 0.65, { turn: -25 })] },
    },
    {
      text: 'Up they go, into the clouds! "Vans never fly!" says a small blue [bird|pájaro]. "Usually, they don\'t," says Captain Brisa.',
      es: '¡Suben y suben, hasta las nubes! —¡Las camionetas nunca vuelan! —dice un pajarito azul. —Casi nunca —dice el Capitán Brisa.',
      scene: { set: 'clouds', fx: 'notes', cast: riders(-0.08, 0.34, 'cheer'), props: [it('van', -0.08, -0.3, { size: 1.05, y: 0.34, turn: 90 }), it('van_patches', -0.08, -0.3, { size: 1.05, y: 0.34, turn: 90 }), it('big_balloon', -0.08, -0.7, { y: 1.8, size: 1 }), it('cloud', -0.6, 0.55, { y: 0.12, size: 0.8 }), it('cloud', 0.3, 0.75, { y: 0, size: 1 }), it('bird', 0.74, 0.4, { y: 0.95, turn: -60, size: 1.4 })] },
    },
    {
      text: 'Bump! They are on the mountain. What a [view|vista]! Tito opens his [box|caja], and it is empty! "It\'s for the view," he says. "I want to take it home."',
      es: '¡Pum! Ya están en la montaña. ¡Qué vista! Tito abre su caja… ¡y está vacía! —Es para la vista —dice—. Me la quiero llevar a casa.',
      scene: { set: 'mountain', time: 'sunset', cast: [on('tito', 0.2, 0.42, { does: 'cheer', size: 1.1 }), on('brisa', 0.84, 0.05, { does: 'surprise', look: 'left' })], props: [it('van', -0.55, -0.6, { turn: 40, size: 0.9 }), it('van_patches', -0.55, -0.6, { turn: 40, size: 0.9 }), it('box', -0.28, 0.55, { size: 1.5 }), it('bird', -0.55, -0.6, { y: 1.16, turn: 20, size: 1.2 })] },
    },
    {
      text: 'That night, Tito opens his [box|caja] again. A small blue [bird|pájaro] looks at him. "I usually fly," she says. "But vans are better!"',
      es: 'Esa noche, Tito vuelve a abrir su caja. Un pajarito azul lo mira. —Yo casi siempre vuelo —dice—. ¡Pero es mejor en camioneta!',
      scene: { set: 'room', time: 'night', cast: [on('tito', -0.5, 0.25, { size: 1.2, does: 'surprise', look: 'right' })], props: [it('box', 0.32, 0.3, { size: 1.8 }), it('bird', 0.32, 0.3, { y: 0.42, size: 1.5, turn: -20 })] },
    },
  ],
  quiz: [
    { ask: 'Why can\'t the balloon fly?', es: '¿Por qué no puede volar el globo?', right: 'Because there is no wind', wrong: ['Because it is very old', 'Because it is raining'], page: 1 },
    { ask: 'Who gets in third?', es: '¿Quién sube en tercer lugar?', right: 'Estela, with her piano', wrong: ['Tito, with his box', 'Nana Coco, with her basket'], page: 5 },
    { ask: 'What does Tito want to take home in his box?', es: '¿Qué quiere llevarse Tito a casa en su caja?', right: 'The view', wrong: ['The vegetables', 'The balloon'], page: 9 },
  ],
};
