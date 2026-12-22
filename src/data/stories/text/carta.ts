import type { StoryBody } from '../types';

/** Level 2: a small mystery; each friend rules out one clue. */
export const carta: StoryBody = {
  id: 'carta',
  pages: [
    {
      text: '¡Zum, zum! Mimi repartía el correo a toda velocidad. De pronto, frenó. —¡Una [carta|letter] sin nombre! ¿De quién será?',
      scene: { set: 'town', time: 'day', cast: [{ who: 'mimi', x: -0.3, z: 0.15, y: 0.4, does: 'surprise', size: 1.2 }], props: [{ is: 'letter', x: 0.4, z: 0.3, y: 0.3, size: 1.5 }, { is: 'mailbox', x: 0.8, z: -0.3 }] },
    },
    {
      text: 'La olió: ¡snif, snif! —Huele a [miel|honey]. ¡Seguro es de Nana Coco! {nombre}, ¡corre, que yo vuelo!',
      scene: { set: 'town', time: 'day', fx: 'sparkles', cast: [{ who: 'mimi', x: -0.45, z: 0.1, y: 0.7, look: 'right', does: 'talk' }, { who: 'you', x: 0.45, z: 0.15, look: 'left', does: 'hop', size: 1.15 }], props: [{ is: 'letter', x: -0.05, z: 0.6, y: 0.4, size: 1.2 }, { is: 'honey', x: -0.6, z: 0.65 }] },
    },
    {
      text: '—No es mía, mi cielo —dijo Nana Coco—. Yo escribo con [chocolate|chocolate]. ¡Mis cartas se pueden lamer!',
      scene: { set: 'room', time: 'day', cast: [{ who: 'coco', x: -0.4, z: 0, look: 'right', does: 'talk', size: 1.1 }, { who: 'mimi', x: 0.5, z: 0.25, y: 0.6, look: 'left', does: 'think' }], props: [{ is: 'table', x: 0.2, z: -0.45 }, { is: 'hot_chocolate', x: 0.05, z: 0.6, size: 1.2 }, { is: 'cookie', x: 0.5, z: 0.65 }] },
    },
    {
      text: '—Tiene una [estrella|star] dibujada. ¡Es de Estela! Estela contó las puntas: —Una, dos, tres, cuatro, cinco. Las mías tienen seis.',
      scene: { set: 'mountain', time: 'night', fx: 'stars', cast: [{ who: 'estela', x: -0.45, z: 0.1, look: 'right', does: 'think', size: 1.15 }, { who: 'mimi', x: 0.55, z: 0.25, y: 0.35, look: 'left' }], props: [{ is: 'big_star', x: 0.15, z: -0.2, y: 1.2, size: 1.3 }, { is: 'telescope', x: 0.7, z: -0.5 }] },
    },
    {
      text: '—Una esquina está [mojada|wet]. ¡Fue Olita! —¡Qué ola! Yo no fui. Si fuera mía, estaría toda mojada… ¡y con arena!',
      scene: { set: 'beach', time: 'day', fx: 'bubbles', cast: [{ who: 'olita', x: -0.4, z: 0.15, look: 'right', does: 'hop', size: 1.15 }, { who: 'mimi', x: 0.45, z: 0.1, y: 0.7, look: 'left', does: 'surprise' }], props: [{ is: 'letter', x: 0.45, z: 0.6, y: 0.2, size: 1.2 }, { is: 'sandcastle', x: 0.8, z: -0.3 }, { is: 'starfish', x: -0.75, z: 0.6 }] },
    },
    {
      text: 'Mimi se sentó por primera vez en su vida. —Ni Coco, ni Estela, ni Olita. ¡Esta carta está [perdida|lost]!',
      scene: { set: 'beach', time: 'sunset', cast: [{ who: 'mimi', x: -0.25, z: 0.15, does: 'sad', mood: 'sad', size: 1.25 }, { who: 'you', x: 0.55, z: -0.1, look: 'left', does: 'think' }], props: [{ is: 'log', x: -0.65, z: -0.35 }, { is: 'letter', x: 0.15, z: 0.65, size: 1.1 }] },
    },
    {
      text: 'Entonces le dio la [vuelta|turn]. ¡Por atrás decía algo! «Para quien está leyendo este cuento».',
      scene: { set: 'beach', time: 'sunset', fx: 'sparkles', cast: [{ who: 'mimi', x: -0.55, z: -0.1, y: 0.9, look: 'right', does: 'surprise', size: 1.1 }], props: [{ is: 'letter', x: 0.2, z: 0.3, y: 0.55, size: 1.8, turn: 12 }] },
    },
    {
      text: '—¿Quién está leyendo? Coco, no. Estela, no. Olita, no… Mimi te miró a los [ojos|eyes]. —¡Eres tú, {nombre}!',
      scene: { set: 'meadow', time: 'day', fx: 'hearts', cast: [{ who: 'you', x: 0.15, z: 0.25, does: 'surprise', size: 1.3 }, { who: 'mimi', x: -0.6, z: 0.1, y: 0.7, look: 'right', does: 'cheer' }], props: [{ is: 'letter', x: 0.7, z: 0.4, y: 0.4, size: 1.3 }, { is: 'flowers', x: -0.55, z: 0.6 }] },
    },
    {
      text: '«Gracias por abrirme: ya me dolían las [páginas|pages] de estar cerrado. Perdón por la miel. Con cariño, tu cuento».',
      scene: { set: 'room', time: 'night', fx: 'sparkles', cast: [{ who: 'you', x: -0.35, z: 0.1, look: 'right', does: 'cheer', size: 1.2 }, { who: 'mimi', x: 0.6, z: 0, y: 1, look: 'left', does: 'dance' }], props: [{ is: 'books', x: 0.4, z: 0.25, size: 1.3 }, { is: 'honey', x: 0.75, z: 0.55 }, { is: 'floor_lamp', x: -0.85, z: -0.5 }] },
    },
  ],
  quiz: [
    { ask: '¿A qué olía la carta?', right: 'A miel', wrong: ['A flores', 'A pescado'], page: 2 },
    { ask: '¿Por qué la estrella no era de Estela?', right: 'Tenía cinco puntas y las suyas seis', wrong: ['Estaba pintada de azul', 'Estela no sabe dibujar'], page: 4 },
    { ask: '¿Para quién era la carta?', right: 'Para quien está leyendo el cuento', wrong: ['Para Nana Coco', 'Para Olita'], page: 7 },
  ],
};
