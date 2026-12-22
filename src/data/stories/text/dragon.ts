import type { CastLook, StoryBody } from '../types';

const brasita: CastLook = { critter: 'dragoncito', fur: '#F58A6E', belly: '#FFE9B8', accent: '#8F7BD8', eyes: 'sparkle', es: 'dragoncito', en: 'dragon' };

export const dragon: StoryBody = {
  id: 'dragon',
  cast: {
    brasita,
    tapado: { ...brasita, outfit: { neck: 'o_friend_mora_shawl' } },
    libro: { cutout: 'book', color: '#8E6BB8', es: 'libro', en: 'book' },
  },
  pages: [
    {
      text: 'Un [dragoncito|dragon] llamado Brasita entró a la biblioteca. —Quiero un cuento de dragones —pidió—. Pero de los que no dan miedo.',
      scene: { set: 'room', time: 'day', cast: [{ who: 'brasita', x: -0.3, z: 0.25, look: 'right', does: 'wave', size: 1.15 }, { who: 'tula', x: 0.45, z: 0, look: 'left', does: 'talk' }], props: [{ is: 'bookshelf', x: -0.75, z: -0.65 }, { is: 'books', x: 0.75, z: 0.6 }] },
    },
    {
      text: 'Tula sacó un [libro|book] viejísimo, lleno de polvo. Sopló: ¡fuuu! Toda la nube de polvo se fue derechito a la nariz de Brasita.',
      scene: { set: 'room', time: 'day', cast: [{ who: 'tula', x: -0.55, z: 0, look: 'right', does: 'talk' }, { who: 'libro', x: -0.05, z: 0.45, size: 0.7, mood: 'sleepy' }, { who: 'brasita', x: 0.55, z: 0.1, look: 'left', does: 'surprise', size: 1.15 }], props: [{ is: 'cloud', x: 0.22, z: 0.15, y: 0.8, size: 0.75, color: '#D9C3A0' }] },
    },
    {
      text: '—Aaa… —hizo Brasita—. Aaa… aaa… ¡CHISPAS! No salió fuego. ¡Salieron [estrellas|stars] por todos lados!',
      scene: { set: 'room', time: 'day', fx: 'sparkles', cast: [{ who: 'brasita', x: -0.25, z: 0.2, does: 'surprise', size: 1.3 }], props: [{ is: 'big_star', x: 0.5, z: 0, y: 0.45, size: 1.1 }, { is: 'big_star', x: 0.7, z: 0.3, y: 1.15, size: 0.7, turn: 15 }, { is: 'big_star', x: -0.65, z: -0.2, y: 1.2, size: 0.8 }, { is: 'big_star', x: 0.1, z: -0.5, y: 1.55, size: 0.6 }, { is: 'big_star', x: -0.72, z: 0.5, y: 0.15, size: 0.6 }] },
    },
    {
      text: 'Una estrella se pegó en los lentes de Tula. Otra cayó en el [pastelito|cupcake] de Nana Coco. —Mi cielo —dijo ella—, ¡ahora es de fiesta!',
      scene: { set: 'room', time: 'day', fx: 'sparkles', cast: [{ who: 'tula', x: -0.52, z: 0, look: 'right', does: 'surprise' }, { who: 'coco', x: 0.55, z: -0.05, look: 'left', does: 'cheer' }], props: [{ is: 'big_star', x: -0.46, z: 0.5, y: 0.68, size: 0.42 }, { is: 'table', x: 0.1, z: 0.4, size: 0.75 }, { is: 'cupcake', x: 0.1, z: 0.45, y: 0.5, size: 1.4 }, { is: 'big_star', x: 0.1, z: 0.45, y: 1.3, size: 0.6 }] },
    },
    {
      text: 'Brasita se puso rojo de pena. Se envolvió el cuello con un chal de [hojas|leaves], bien apretado. —No voy a estornudar nunca más —prometió. Y cada vez que le picaba la nariz, hacía: «¡mmf!».',
      scene: { set: 'room', time: 'sunset', cast: [{ who: 'tapado', x: 0, z: 0.3, does: 'idle', size: 1.5 }], props: [{ is: 'armchair', x: -0.65, z: -0.4 }, { is: 'big_star', x: 0.55, z: -0.6, y: 1.5, size: 0.55 }] },
    },
    {
      text: 'Esa noche, las [nubes|clouds] taparon todo el cielo. Capitán Brisa volaba de regreso, dando vueltas y vueltas. —¡Sin estrellas no encuentro la isla!',
      scene: { set: 'clouds', time: 'night', cast: [{ who: 'brisa', x: 0, z: 0.2, y: 0.55, does: 'surprise', size: 1.15 }], props: [{ is: 'cloud', x: -0.62, z: -0.2, y: 1.2, color: '#8C93B8' }, { is: 'cloud', x: 0.6, z: -0.35, y: 1.45, size: 1.2, color: '#7A82AA' }, { is: 'cloud', x: 0.65, z: 0.4, y: 0.2, size: 0.8, color: '#9AA0C2' }] },
    },
    {
      text: 'Tula corrió a buscar a Brasita. —Necesitamos el estornudo más grande del mundo. —¿El más grande? —preguntó él, y se quitó el chal de [hojas|leaves] despacito.',
      scene: { set: 'town', time: 'night', cast: [{ who: 'tula', x: -0.45, z: 0, look: 'right', does: 'talk' }, { who: 'tapado', x: 0.4, z: 0.2, look: 'left', does: 'surprise', size: 1.2 }], props: [{ is: 'lantern', x: 0, z: 0.65 }, { is: 'cloud', x: 0.1, z: -0.8, y: 1.6, size: 1.2, color: '#7A82AA' }] },
    },
    {
      text: '{nombre} le hizo cosquillas con una [pluma|feather]. —Aaa… aaa… ¡Nada! Tito le acercó una flor. —Aaa… aaa… ¡Nada de nada!',
      scene: { set: 'meadow', time: 'night', cast: [{ who: 'you', x: -0.62, z: 0, look: 'right', does: 'give' }, { who: 'brasita', x: 0, z: 0.25, does: 'think', size: 1.2 }, { who: 'tito', x: 0.64, z: 0, look: 'left', does: 'give' }], props: [{ is: 'feather', x: -0.34, z: 0.55, y: 0.45, size: 1.2, turn: -40 }, { is: 'tulips', x: 0.38, z: 0.6, y: 0.2, size: 0.7 }] },
    },
    {
      text: 'Entonces Tula abrió el [libro|book] viejo y sopló: ¡fuuu! —Aaa… aaa… aaaaaa… ¡CHIIIIISPAS!',
      scene: { set: 'meadow', time: 'night', fx: 'sparkles', cast: [{ who: 'tula', x: -0.66, z: -0.1, look: 'right', does: 'cheer' }, { who: 'libro', x: -0.15, z: 0.5, size: 0.75, mood: 'surprise' }, { who: 'brasita', x: 0.42, z: 0.05, does: 'surprise', size: 1.35 }], props: [{ is: 'cloud', x: -0.05, z: 0.1, y: 0.8, size: 0.75, color: '#D9C3A0' }, { is: 'big_star', x: 0.55, z: -0.1, y: 1.35, size: 0.9 }] },
    },
    {
      text: '¡El cielo se llenó de [estrellas|stars]! Brisa llegó a casa gritando «¡Viento a favor!». Y Tula nunca volvió a sacudir ese libro. Por si acaso.',
      scene: { set: 'meadow', time: 'night', fx: 'stars', cast: [{ who: 'brisa', x: -0.5, z: -0.1, does: 'cheer' }, { who: 'brasita', x: 0.08, z: 0.3, does: 'dance', size: 1.15 }, { who: 'tula', x: 0.64, z: -0.15, does: 'nod' }], props: [{ is: 'big_star', x: -0.55, z: -0.6, y: 1.4, size: 0.8 }, { is: 'big_star', x: 0.05, z: -0.7, y: 1.75, size: 1.1 }, { is: 'big_star', x: 0.62, z: -0.6, y: 1.35, size: 0.65 }, { is: 'books', x: 0.75, z: 0.65, size: 0.8 }] },
    },
  ],
  quiz: [
    { ask: '¿Qué salió cuando Brasita estornudó?', right: 'Estrellas', wrong: ['Fuego', 'Burbujas'], page: 3 },
    { ask: '¿Por qué Capitán Brisa no encontraba la isla?', right: 'Porque las nubes taparon el cielo', wrong: ['Porque se quedó dormido', 'Porque perdió sus lentes'], page: 6 },
    { ask: '¿Con qué libro logró el estornudo más grande?', right: 'Con el libro viejo', wrong: ['Con un libro de cocina', 'Con un libro mojado'], page: 9 },
  ],
};
