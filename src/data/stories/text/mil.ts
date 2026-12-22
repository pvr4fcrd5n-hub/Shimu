import type { StoryBody } from '../types';

/** Level 2: groups of ten. Lumi sits beside Estela all night: a clue in plain sight. */
export const mil: StoryBody = {
  id: 'mil',
  pages: [
    {
      text: 'Estela quería contar mil [estrellas|stars]. Se sentó en el pasto, junto a Lumi, y empezó: —¡Una, dos, tres…!',
      scene: { set: 'mountain', time: 'night', fx: 'stars', cast: [{ who: 'estela', x: -0.3, z: 0.2, size: 1.15, does: 'talk' }, { who: 'lumi', x: 0.4, z: 0.15, y: 0.25, size: 0.85, look: 'left' }] },
    },
    {
      text: '—…cuarenta y cinco, cuarenta y seis… ¡Ay, una [luciérnaga|firefly]! ¿En cuál iba? Una, dos, tres…',
      scene: { set: 'mountain', time: 'night', fx: 'fireflies', cast: [{ who: 'estela', x: -0.3, z: 0.2, size: 1.15, does: 'surprise' }, { who: 'lumi', x: 0.55, z: 0, y: 0.25, size: 0.85, look: 'left' }], props: [{ is: 'firefly', x: 0.15, z: 0.4, y: 1.25, size: 1.4 }] },
    },
    {
      text: 'Volvió a empezar. Pino estornudó: —¡Achís! Volvió a empezar. Entonces ella parpadeó. —¡Ay, mis [ojos|eyes]!',
      scene: { set: 'mountain', time: 'night', fx: 'stars', cast: [{ who: 'estela', x: -0.15, z: 0.2, size: 1.1, does: 'sad' }, { who: 'pino', x: -0.72, z: -0.2, does: 'surprise', look: 'right' }, { who: 'lumi', x: 0.55, z: 0.1, y: 0.25, size: 0.85, look: 'left' }] },
    },
    {
      text: '—¡Idea! —dijo Doctora Luna—. Cada [estrella|star] que cuentes bajará a tu [frasco|jar]. Junta diez en cada uno.',
      scene: { set: 'mountain', time: 'night', fx: 'sparkles', cast: [{ who: 'luna', x: -0.5, z: 0.1, look: 'right', does: 'talk', size: 1.05 }, { who: 'estela', x: 0.15, z: 0.2, look: 'left', does: 'nod' }, { who: 'lumi', x: 0.68, z: -0.15, y: 0.3, size: 0.75, look: 'left' }], props: [{ is: 'star_jar', x: -0.1, z: 0.65, size: 0.9 }, { is: 'star', x: 0.4, z: 0.65, y: 0.05, size: 0.45 }] },
    },
    {
      text: '—Diez frascos llenan una caja: ¡[cien|one hundred]! —Y diez cajas —dijo Estela— ¡son [mil|one thousand]!',
      scene: { set: 'mountain', time: 'night', fx: 'stars', cast: [{ who: 'estela', x: -0.45, z: 0, size: 1.15, does: 'cheer' }, { who: 'lumi', x: 0.7, z: -0.2, y: 1, size: 0.8, look: 'left' }], props: [{ is: 'star_box', x: 0.3, z: 0.3, size: 0.9 }, { is: 'star_jar', x: -0.05, z: 0.75, size: 0.75 }, { is: 'star_jar', x: 0.65, z: 0.75, size: 0.75 }] },
    },
    {
      text: 'Todos cargaron [estrellas|stars]. Tito llevó la primera caja: ¡cien! Castor, otra: ¡doscientas! Mimi, ¡zum, zum!, ¡trescientas!',
      scene: { set: 'mountain', time: 'night', fx: 'sparkles', cast: [{ who: 'tito', x: -0.6, z: 0, look: 'right', does: 'give' }, { who: 'castor', x: 0.05, z: 0.2, does: 'push' }, { who: 'mimi', x: 0.55, z: 0, y: 0.7, look: 'left', does: 'hop' }], props: [{ is: 'star_box', x: -0.4, z: 0.7, size: 0.6 }, { is: 'star_box', x: 0.45, z: 0.7, size: 0.6 }, { is: 'star', x: -0.02, z: 0.75, y: 0.05, size: 0.4 }] },
    },
    {
      text: 'Al final había nueve cajas, nueve frascos y nueve estrellas sueltas. —¡Novecientas noventa y [nueve|nine]!',
      scene: { set: 'mountain', time: 'night', cast: [{ who: 'estela', x: -0.45, z: 0.15, size: 1.15, does: 'cheer' }, { who: 'lumi', x: 0.2, z: -0.2, y: 0.9, size: 0.8, look: 'left' }], props: [{ is: 'star_box', x: 0.6, z: -0.1, size: 0.95 }, { is: 'star_jar', x: 0.15, z: 0.6, size: 0.85 }, { is: 'star', x: 0.6, z: 0.65, y: 0.05, size: 0.45 }, { is: 'star', x: -0.15, z: 0.75, y: 0.05, size: 0.45 }] },
    },
    {
      text: 'Faltaba una. Pero en el cielo no quedaba ni media. Estela buscó detrás del [árbol|tree] y hasta dentro de su lana.',
      scene: { set: 'mountain', time: 'night', cast: [{ who: 'estela', x: -0.1, z: 0.25, size: 1.2, does: 'think', mood: 'sad' }, { who: 'lumi', x: 0.62, z: 0, y: 0.25, size: 0.8, look: 'left' }], props: [{ is: 'pine', x: -0.7, z: -0.35 }] },
    },
    {
      text: 'Lumi, que llevaba toda la noche calladita a su lado, levantó la [mano|hand]. —Ejem… ¿y yo no cuento?',
      scene: { set: 'mountain', time: 'night', fx: 'sparkles', cast: [{ who: 'lumi', x: 0.2, z: 0.3, y: 0.35, size: 1.15, does: 'wave', look: 'left' }, { who: 'estela', x: -0.5, z: 0, look: 'right', does: 'surprise' }] },
    },
    {
      text: '—¡MIL! —gritó Estela, y la abrazó. Luego bostezó muy feliz. —Mañana voy a contar los copos de [nieve|snow].',
      scene: { set: 'mountain', time: 'night', fx: 'snow', cast: [{ who: 'estela', x: -0.25, z: 0.2, size: 1.2, does: 'cheer', mood: 'happy' }, { who: 'lumi', x: 0.3, z: 0.15, y: 0.4, does: 'cheer' }, { who: 'tito', x: 0.75, z: -0.4, does: 'surprise', look: 'left' }] },
    },
  ],
  quiz: [
    { ask: '¿Cuántas estrellas iban en cada frasco?', right: 'Diez', wrong: ['Dos', 'Cincuenta'], page: 4 },
    { ask: '¿Cuánto son diez cajas llenas?', right: 'Mil', wrong: ['Cien', 'Veinte'], page: 5 },
    { ask: '¿Quién era la estrella que faltaba?', right: 'Lumi', wrong: ['Una luciérnaga', 'Doctora Luna'], page: 9 },
  ],
};
