import type { StoryBody } from '../types';

export const telescopio: StoryBody = {
  id: 'telescopio',
  cast: {
    titila: { cutout: 'star', color: '#FFD45E', size: 0.8, es: 'estrella', en: 'star' },
  },
  pages: [
    {
      text: 'En la cumbre nevada, Estela contaba estrellas. —Noventa y ocho, noventa y nueve… Toc, toc, toc. Alguien tocaba desde adentro del Gran [Telescopio|Telescope]. ¡Y ella perdió la cuenta!',
      scene: { set: 'mountain', time: 'night', fx: 'snow', cast: [{ who: 'estela', x: -0.45, z: 0.2, look: 'right', does: 'surprise', size: 1.15 }], props: [{ is: 'telescope', x: 0.38, z: -0.05, size: 1.5 }, { is: 'snow_pine', x: -0.8, z: -0.6 }] },
    },
    {
      text: 'Estela se asomó. Todo se veía borroso y dorado. —La [luna|moon] parece un pan dulce con miel —dijo—. Y eso, aunque suena rico, no es normal.',
      scene: { set: 'mountain', time: 'night', fx: 'sparkles', cast: [{ who: 'estela', x: -0.38, z: 0.25, look: 'right', does: 'think', size: 1.15 }], props: [{ is: 'telescope', x: 0.3, z: 0, size: 1.4 }, { is: 'moon', x: -0.35, z: -0.7, y: 1.4, size: 1.4, color: '#FFC65C' }, { is: 'sweet_bread', x: 0.65, z: -0.4, y: 1.25, size: 1.3 }] },
    },
    {
      text: '{nombre} subió con Doctora Luna. —¡Dato curioso! Los telescopios no hacen toc —dijo ella—. Primero vamos a mirar. Y vieron una [luz|light] tibia que subía y bajaba, como alguien que respira.',
      scene: { set: 'mountain', time: 'night', fx: 'fireflies', cast: [{ who: 'luna', x: -0.62, z: 0.1, look: 'right', does: 'think' }, { who: 'you', x: -0.1, z: 0.4, look: 'right', does: 'surprise' }], props: [{ is: 'telescope', x: 0.45, z: -0.05, size: 1.5 }, { is: 'big_star', x: 0.62, z: 0.2, y: 1.1, size: 0.5, color: '#FFE9B0' }] },
    },
    {
      text: '{nombre} tocó [tres|three] veces: toc, toc, toc. Adentro contestaron: toc, toc, toc. Estela tocó una cancioncita muy complicada. Adentro hubo un silencio… y luego: —Toc… ¿puedes repetirla?',
      scene: { set: 'mountain', time: 'night', fx: 'notes', cast: [{ who: 'you', x: -0.08, z: 0.3, look: 'right', does: 'push' }, { who: 'estela', x: -0.62, z: -0.05, look: 'right', does: 'cheer' }], props: [{ is: 'telescope', x: 0.48, z: 0, size: 1.5 }, { is: 'snow_pine', x: -0.85, z: -0.7 }] },
    },
    {
      text: 'La tercera pista estaba en la [nieve|snow]: un caminito de polvo dorado. Empezaba en un hoyito redondo, del tamaño de una galleta, y terminaba justo en el telescopio.',
      scene: { set: 'mountain', time: 'night', fx: 'snow', cast: [{ who: 'luna', x: -0.6, z: -0.15, look: 'right', does: 'think', size: 1.05 }], props: [{ is: 'telescope', x: 0.58, z: -0.35, size: 1.3 }, { is: 'star', x: -0.3, z: 0.75, size: 0.55, color: '#FFD45E' }, { is: 'star', x: 0, z: 0.55, size: 0.55, color: '#FFD45E' }, { is: 'star', x: 0.25, z: 0.3, size: 0.55, color: '#FFD45E' }, { is: 'star', x: 0.45, z: 0.1, size: 0.55, color: '#FFD45E' }] },
    },
    {
      text: '—Respira, contesta y deja polvo. ¿Qué será? Vamos a probar —dijo Doctora Luna, y apagó la [linterna|lantern]. ¡TOCTOCTOCTOC! —Ya sé —dijo {nombre}—. ¡Le da miedo la oscuridad!',
      scene: { set: 'mountain', time: 'night', fx: 'stars', cast: [{ who: 'luna', x: -0.58, z: 0, look: 'right', does: 'talk' }, { who: 'you', x: 0, z: 0.3, does: 'cheer' }], props: [{ is: 'telescope', x: 0.55, z: -0.15, size: 1.4 }, { is: 'lantern', x: -0.4, z: 0.7, size: 1.2 }] },
    },
    {
      text: 'Abrieron la tapita con mucho cuidado. Adentro había una [estrella|star] chiquitita. —Me llamo Titila —susurró—. Me asomé tanto para ver su isla que… ¡fiuuu! Me caí.',
      scene: { set: 'mountain', time: 'night', fx: 'sparkles', cast: [{ who: 'titila', x: 0, z: 0.35, y: 0.75, size: 1.3, mood: 'surprise' }, { who: 'estela', x: -0.65, z: 0, look: 'right', does: 'surprise' }, { who: 'you', x: 0.65, z: 0, look: 'left', does: 'surprise' }], props: [{ is: 'telescope', x: 0.05, z: -0.45, size: 1.4 }] },
    },
    {
      text: '—¿Y por qué no regresas? —preguntó Estela. Titila miró hacia arriba y bajó sus puntitas. —El camino de vuelta está muy [oscuro|dark]. Yo solita no me animo.',
      scene: { set: 'mountain', time: 'night', cast: [{ who: 'titila', x: 0.25, z: 0.25, y: 0.1, size: 1.3, mood: 'sad', does: 'sad' }, { who: 'estela', x: -0.45, z: 0.1, look: 'right', does: 'talk', size: 1.1 }], props: [{ is: 'snow_pine', x: 0.82, z: -0.55 }, { is: 'rock', x: -0.82, z: 0.5 }] },
    },
    {
      text: '—Entonces haremos un camino de luz —dijo Doctora Luna. Ella puso un [espejo|mirror]. Estela puso un farol. {nombre} puso una linterna y la apuntó hacia arriba.',
      scene: { set: 'mountain', time: 'night', fx: 'sparkles', cast: [{ who: 'luna', x: -0.62, z: 0, look: 'right', does: 'give' }, { who: 'you', x: 0.55, z: 0.1, does: 'give' }, { who: 'titila', x: 0, z: -0.2, y: 1, does: 'hop' }], props: [{ is: 'mirror', x: -0.3, z: 0.55, size: 0.62, turn: 15 }, { is: 'lamp_post', x: 0.86, z: -0.5 }, { is: 'lantern', x: 0.3, z: 0.65, size: 1.2 }] },
    },
    {
      text: 'Llegaron Nana Coco, Tito, Mimi y medio mundo. Un amigo tras otro, cada quien encendió su luz. Estela contó: —¡Una, dos, tres… cien [luces|lights], desde la nieve hasta el cielo!',
      scene: { set: 'mountain', time: 'night', fx: 'stars', cast: [{ who: 'coco', x: -0.62, z: 0.2, does: 'cheer' }, { who: 'tito', x: 0, z: 0.4, does: 'wave' }, { who: 'mimi', x: 0.62, z: 0.1, y: 0.5, does: 'cheer' }], props: [{ is: 'lantern', x: -0.55, z: -0.2, y: 0.95 }, { is: 'lantern', x: -0.15, z: -0.4, y: 1.25, size: 0.9 }, { is: 'lantern', x: 0.2, z: -0.6, y: 1.55, size: 0.8 }, { is: 'lantern', x: 0.48, z: -0.8, y: 1.85, size: 0.7 }, { is: 'lantern', x: 0.35, z: 0.7 }] },
    },
    {
      text: 'Antes de subir, Titila les contó un [secreto|secret] al oído: —Allá arriba también tenemos telescopio. Ustedes nos miran a nosotras… ¡y nosotras los miramos a ustedes!',
      scene: { set: 'mountain', time: 'night', fx: 'hearts', cast: [{ who: 'titila', x: 0, z: 0.35, y: 0.7, size: 1.25, does: 'talk' }, { who: 'estela', x: -0.6, z: 0.1, look: 'right', does: 'surprise' }, { who: 'you', x: 0.6, z: 0.1, look: 'left', does: 'surprise' }], props: [{ is: 'lantern', x: -0.3, z: 0.75 }, { is: 'telescope', x: 0.1, z: -0.55 }] },
    },
    {
      text: 'Esa noche, {nombre} miró por el Gran Telescopio. Ya todo se veía clarito. Y allá arriba, muy lejos, alguien chiquito movía una puntita para [saludar|wave].',
      scene: { set: 'mountain', time: 'night', fx: 'stars', cast: [{ who: 'you', x: -0.42, z: 0.3, look: 'right', does: 'wave', size: 1.15 }, { who: 'titila', x: 0.5, z: -0.5, y: 1.55, size: 0.7, does: 'wave' }], props: [{ is: 'telescope', x: 0.25, z: 0.05, size: 1.4 }] },
    },
  ],
  quiz: [
    { ask: '¿Qué contestaban desde adentro del telescopio?', right: 'Toc, toc, toc', wrong: ['Miau, miau', 'Buenas noches'], page: 4 },
    { ask: '¿Por qué Titila no regresaba al cielo?', right: 'Porque el camino estaba muy oscuro', wrong: ['Porque quería comer galletas', 'Porque le dolía una puntita'], page: 8 },
    { ask: '¿Cuál era el secreto de Titila?', right: 'Las estrellas también nos miran', wrong: ['La luna es de pan dulce', 'La nieve es polvo de estrellas'], page: 11 },
  ],
};
