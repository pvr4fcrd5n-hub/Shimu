import type { StoryBody } from '../types';

/**
 * Level 1. Sounds n and nk; there is, there are; in, on, under, behind. The tree, an egg and the table
 * all say the same thing with Mora's voice, and at the end everybody plays.
 */
export const en_skunk: StoryBody = {
  id: 'en_skunk',
  cast: {
    pink_mora: { critter: 'zorrillo', fur: '#FF7FB6', belly: '#FFF0F6', accent: '#E8407E', eyes: 'sparkle', outfit: { head: 'o_friend_mora_hat', neck: 'o_friend_mora_shawl' }, es: 'zorrillita rosa', en: 'pink skunk' },
    /** Her reflection; and without her hat, under a table and at home. */
    in_mirror: { critter: 'zorrillo', fur: '#FF7FB6', belly: '#FFF0F6', accent: '#E8407E', eyes: 'sparkle', outfit: { head: 'o_friend_mora_hat', neck: 'o_friend_mora_shawl' }, es: 'zorrillita rosa', en: 'pink skunk' },
    no_hat: { critter: 'zorrillo', fur: '#FF7FB6', belly: '#FFF0F6', accent: '#E8407E', eyes: 'sparkle', outfit: { neck: 'o_friend_mora_shawl' }, es: 'zorrillita rosa', en: 'pink skunk' },
    pink_tito: { critter: 'mapache', fur: '#FF9CC4', belly: '#FFF0F6', accent: '#C2467E', eyes: 'oval', outfit: { neck: 'o_friend_tito_bowtie' }, es: 'mapache rosa', en: 'pink raccoon' },
    pink_castor: { critter: 'castor', fur: '#F26BA8', belly: '#FFF0F6', accent: '#FFC2DA', eyes: 'dot', outfit: { head: 'o_friend_castor_cap' }, es: 'castor rosa', en: 'pink beaver' },
    penguin: { critter: 'pinguinito', fur: '#FF7FB6', belly: '#FFF0F6', accent: '#FFB25E', eyes: 'dot', es: 'pingüino rosa', en: 'pink penguin' },
    pink_nana: { critter: 'capibara', fur: '#FFB3C9', belly: '#FFF0F6', accent: '#D9608F', eyes: 'sleepy', outfit: { body: 'o_friend_coco_apron' }, es: 'capibara rosa', en: 'pink capybara' },
  },
  pages: [
    {
      text: 'Mora has a new [drink|bebida]. It is pink. "I think it is good!" says Mora. Drink, drink… PLINK!',
      es: 'Mora tiene una bebida nueva. Es rosa. —¡Creo que quedó muy rica! —dice Mora. Glu, glu… ¡PLIN!',
      scene: { set: 'forest', time: 'day', cast: [{ who: 'mora', x: -0.3, z: 0.25, does: 'eat', size: 1.25 }], props: [{ is: 'cauldron', x: 0.62, z: -0.3, color: '#FF8FBC' }, { is: 'drink', x: 0.24, z: 0.5, color: '#FF7FB6' }] },
    },
    {
      text: 'Plink! Her nose is pink. Plink! Her knees are pink. There is a pink [skunk|zorrillita] in the [mirror|espejo]!',
      es: '¡Plin! Su nariz es rosa. ¡Plin! Sus rodillas son rosas. ¡Hay una zorrillita rosa en el espejo!',
      scene: { set: 'room', time: 'day', fx: 'sparkles', cast: [{ who: 'pink_mora', x: -0.42, z: 0.3, does: 'surprise', size: 1.25 }, { who: 'in_mirror', x: 0.42, z: -0.1, y: 0.35, size: 0.62, does: 'surprise' }], props: [{ is: 'mirror', x: 0.42, z: -0.2, size: 1.8 }] },
    },
    {
      text: 'Mora hides. "There is a pink skunk behind the [tree|árbol]!" says Nana. "No, there isn\'t," says the tree.',
      es: 'Mora se esconde. —¡Hay una zorrillita rosa detrás del árbol! —dice Nana. —No, no hay —dice el árbol.',
      scene: { set: 'meadow', time: 'day', cast: [{ who: 'pink_mora', x: 0.7, z: -0.1, size: 1.05 }, { who: 'coco', x: -0.5, z: 0.35, look: 'right', does: 'talk', size: 1.1 }], props: [{ is: 'tree', x: 0.32, z: 0.15, size: 1.05 }] },
    },
    {
      text: 'There are three eggs in the [nest|nido]. There is a pink skunk, too! "No, there isn\'t," says an [egg|huevo].',
      es: 'Hay tres huevos en el nido. ¡Y también hay una zorrillita rosa! —No, no hay —dice un huevo.',
      scene: { set: 'mountain', time: 'day', cast: [{ who: 'pink_mora', x: 0.1, z: -0.12, y: 0.32 }, { who: 'brisa', x: -0.65, z: 0.3, look: 'right', does: 'surprise' }], props: [{ is: 'egg_nest', x: 0.1, z: 0.2, size: 1.8, turn: 180 }] },
    },
    {
      text: 'There are [nuts|nueces] on the [table|mesa]. There is a pink skunk under the table! "No, there isn\'t," says the table.',
      es: 'Hay nueces en la mesa. ¡Hay una zorrillita rosa debajo de la mesa! —No, no hay —dice la mesa.',
      scene: { set: 'room', time: 'day', cast: [{ who: 'no_hat', x: 0.18, z: 0.45, size: 0.72, does: 'sit' }, { who: 'castor', x: -0.68, z: 0.4, look: 'right', does: 'think', size: 1.05 }], props: [{ is: 'table', x: 0.18, z: 0.1, size: 1.8 }, { is: 'nuts', x: 0.18, z: 0.1, y: 0.97 }] },
    },
    {
      text: 'Mora runs home. "I don\'t like pink," she thinks. Knock, knock! Who is behind the [door|puerta]?',
      es: 'Mora corre a su casa. —No me gusta el rosa —piensa. ¡Toc, toc! ¿Quién está detrás de la puerta?',
      scene: { set: 'room', time: 'sunset', cast: [{ who: 'no_hat', x: -0.4, z: 0.3, does: 'sad', size: 1.25 }], props: [{ is: 'door', x: 0.5, z: -0.2, size: 1.15 }, { is: 'rug', x: -0.4, z: 0.3 }] },
    },
    {
      text: 'There is a pink [raccoon|mapache]! There is a pink [beaver|castor]! There is a pink Nana! "We like your drink!" they say.',
      es: '¡Hay un mapache rosa! ¡Hay un castor rosa! ¡Hay una Nana rosa! —¡Nos gusta tu bebida! —dicen.',
      scene: { set: 'town', time: 'sunset', fx: 'hearts', cast: [{ who: 'pink_nana', x: 0, z: -0.1, does: 'cheer', size: 1.2 }, { who: 'pink_tito', x: -0.6, z: 0.15, does: 'cheer', size: 1.15 }, { who: 'pink_castor', x: 0.6, z: 0.15, does: 'cheer', size: 1.15 }], props: [{ is: 'drink', x: -0.3, z: 0.8, size: 0.62, color: '#FF7FB6' }, { is: 'drink', x: 0, z: 0.9, size: 0.62, color: '#FF7FB6' }, { is: 'drink', x: 0.3, z: 0.8, size: 0.62, color: '#FF7FB6' }] },
    },
    {
      text: 'Now her friends hide. "There is a pink raccoon behind the [tree|árbol]!" says Mora. "No, there isn\'t," says Tito.',
      es: 'Ahora se esconden sus amigos. —¡Hay un mapache rosa detrás del árbol! —dice Mora. —No, no hay —dice Tito.',
      scene: { set: 'meadow', time: 'sunset', cast: [{ who: 'pink_mora', x: -0.22, z: 0.5, look: 'right', does: 'cheer', size: 1.05 }, { who: 'pink_tito', x: 0.68, z: -0.2, size: 1.05 }, { who: 'pink_nana', x: -0.7, z: -0.6 }], props: [{ is: 'tree', x: 0.38, z: 0.1, size: 1.05 }, { is: 'bush', x: -0.72, z: -0.25, size: 0.9 }] },
    },
    {
      text: 'Splash! Now the water is pink. There is a pink [penguin|pingüino] in the [tub|tina]! "No, there isn\'t," says the penguin.',
      es: '¡Splash! Ahora el agua es rosa. ¡Hay un pingüino rosa en la tina! —No, no hay —dice el pingüino.',
      scene: { set: 'room', time: 'night', fx: 'bubbles', cast: [{ who: 'mora', x: -0.2, z: 0, y: 0.42, size: 1 }, { who: 'penguin', x: 0.21, z: 0.05, y: 0.5, does: 'talk' }], props: [{ is: 'bathtub', x: 0, z: 0.15, size: 1.8, with: { pink: true } }] },
    },
  ],
  quiz: [
    { ask: 'Where does Mora hide first?', es: '¿Dónde se esconde Mora primero?', right: 'Behind the tree', wrong: ['Under the table', 'In the nest'], page: 3 },
    { ask: 'What is on the table?', es: '¿Qué hay en la mesa?', right: 'Nuts', wrong: ['Eggs', 'A drink'], page: 5 },
    { ask: 'Who is in the tub with Mora?', es: '¿Quién está en la tina con Mora?', right: 'The penguin', wrong: ['The raccoon', 'Nana Coco'], page: 9 },
  ],
};
