import type { StoryBody } from '../types';

export const viajera: StoryBody = {
  id: 'viajera',
  cast: {
    isla: { cutout: 'island', color: '#6FC97C', es: 'isla', en: 'island' },
    hermana: { cutout: 'island', color: '#B79AE8', es: 'isla', en: 'island' },
    pingu: { critter: 'pinguinito', fur: '#5F79B8', belly: '#FFFFFF', accent: '#FFB04A', eyes: 'dot', es: 'pingüinito', en: 'penguin' },
  },
  pages: [
    {
      text: 'Una mañana, la brújula de Capitán Brisa giraba como trompo. Miró a un lado. Miró al otro. —¡Rayos y vientos! ¡La [isla|island] no está donde la dejé!',
      scene: { set: 'beach', time: 'day', cast: [{ who: 'brisa', x: -0.1, z: 0.2, does: 'spin', mood: 'surprise', size: 1.2 }], props: [{ is: 'compass', x: 0.48, z: 0.5, size: 0.95 }, { is: 'sign', x: 0.72, z: -0.35 }, { is: 'palm', x: -0.82, z: -0.45 }] },
    },
    {
      text: 'El mar era de otro color. En la playa, un [pingüinito|penguin] desayunaba muy tranquilo. —Buenos días —dijo sin dejar de masticar—. Ustedes son nuevos por aquí, ¿verdad?',
      scene: { set: 'beach', time: 'day', fx: 'snow', cast: [{ who: 'pingu', x: 0.2, z: 0.3, does: 'eat', size: 1.15 }, { who: 'you', x: -0.55, z: 0, look: 'right', does: 'surprise' }], props: [{ is: 'ice', x: 0.72, z: -0.4, size: 1.4 }, { is: 'fish', x: 0.55, z: 0.65, y: 0.05 }, { is: 'umbrella', x: -0.8, z: -0.55 }] },
    },
    {
      text: 'Castor midió paso a pasito. —Ayer, del muelle al [hielo|ice] había como un millón de pasos. Hoy hay [doce|twelve]. ¡O el hielo camina, o caminamos nosotros!',
      scene: { set: 'beach', time: 'day', cast: [{ who: 'castor', x: -0.3, z: 0.25, look: 'right', does: 'think', size: 1.15 }], props: [{ is: 'ice', x: 0.62, z: 0, size: 1.2 }, { is: 'snowman', x: 0.12, z: -0.6 }, { is: 'sign', x: -0.75, z: -0.3 }] },
    },
    {
      text: 'De noche, Doctora Luna miró las [estrellas|stars]. —¡Dato curioso! Ayer esa estaba arriba de la panadería. Hoy está arriba de mi sombrero. Las estrellas no corrieron tanto. ¡Fuimos nosotros!',
      scene: { set: 'meadow', time: 'night', fx: 'stars', cast: [{ who: 'luna', x: -0.1, z: 0.2, does: 'think', size: 1.15 }], props: [{ is: 'telescope', x: 0.55, z: -0.05 }, { is: 'big_star', x: -0.1, z: -0.3, y: 1.5, size: 0.7 }, { is: 'house', x: -0.6, z: -0.75, size: 0.85 }] },
    },
    {
      text: 'Tito puso un puesto. —¡Mapas fresquecitos, recién dibujados! —gritaba. Pero cuando acababa de dibujar un [mapa|map], la isla ya estaba en otro lado. —Bueno… ¡mapas de recuerdo!',
      scene: { set: 'town', time: 'day', cast: [{ who: 'tito', x: -0.2, z: -0.05, does: 'talk', size: 1.15 }], props: [{ is: 'table', x: 0.35, z: 0.35 }, { is: 'map', x: 0.35, z: 0.42, y: 0.52, size: 0.95 }, { is: 'map', x: 0.74, z: 0.7, turn: -20, size: 0.7 }, { is: 'map', x: -0.68, z: 0.5, turn: 22, size: 0.85 }] },
    },
    {
      text: '{nombre} puso la oreja en la [arena|sand]. Muy abajo sonaba una canción grave: «Mmm… mmmm… mm». —El suelo está tarareando —susurró—. ¡Y desafina un poquito!',
      scene: { set: 'beach', time: 'sunset', fx: 'notes', cast: [{ who: 'you', x: 0, z: 0.35, does: 'sleep', size: 1.3 }], props: [{ is: 'starfish', x: -0.5, z: 0.65 }, { is: 'shell', x: 0.55, z: 0.55 }, { is: 'palm', x: 0.8, z: -0.4 }] },
    },
    {
      text: 'Entonces el suelo abrió los [ojos|eyes]. ¡La [isla|island] estaba despierta! Se puso un poco colorada. —Perdón —dijo—. Camino de noche, muy despacito, de puntitas, para no despertarlos.',
      scene: { set: 'sea', time: 'night', fx: 'stars', cast: [{ who: 'isla', x: 0, z: 0.1, size: 1.8, mood: 'surprise', does: 'talk' }], props: [{ is: 'moon', x: 0.66, z: -0.85, y: 1.7 }] },
    },
    {
      text: '—Una noche oí mi misma canción, muy lejos. Es mi [hermana|sister]. ¡Hace cien años que no la veo! —¿Cien? —dijo Castor—. Pues rápido, rápido: ¡ayudemos a remar!',
      scene: { set: 'sea', time: 'sunset', fx: 'notes', cast: [{ who: 'isla', x: -0.25, z: -0.15, size: 1.6, mood: 'sad' }, { who: 'castor', x: 0.66, z: 0.65, look: 'left', does: 'cheer' }], props: [{ is: 'boat', x: 0.66, z: 0.6, size: 0.7 }] },
    },
    {
      text: 'Por fin apareció otra [isla|island], color [morado|purple]. Las dos se miraron un buen rato. —¡Cómo has crecido! —dijo una. —No —dijo la otra—. Es que me salió otra palmera.',
      scene: { set: 'sea', time: 'day', fx: 'hearts', cast: [{ who: 'isla', x: -0.5, z: 0.1, size: 1.4, look: 'right', does: 'cheer' }, { who: 'hermana', x: 0.5, z: 0.1, size: 1.4, look: 'left', does: 'talk' }] },
    },
    {
      text: 'Castor tendió un [puente|bridge] de una a la otra. Cruzaron todos los amigos, con linternas y pan dulce. El pingüinito cruzó [dos|two] veces, para que le tocara doble pan.',
      scene: { set: 'sea', time: 'night', fx: 'fireflies', cast: [{ who: 'coco', x: -0.55, z: 0.25, look: 'right', does: 'give' }, { who: 'pingu', x: 0, z: 0.3, does: 'hop', y: 0.15 }, { who: 'you', x: 0.55, z: 0.25, look: 'right', does: 'wave' }], props: [{ is: 'bridge', x: 0, z: -0.45, size: 0.9 }, { is: 'sweet_bread', x: -0.28, z: 0.7, y: 0.3 }, { is: 'lantern', x: 0.3, z: 0.7, y: 0.25 }] },
    },
    {
      text: 'Las hermanas platicaron toda la noche: cien años de chismes de gaviotas. Al amanecer se dieron un abrazo de olas, ¡splash!, y cada una volvió a su lugar en el [mar|sea].',
      scene: { set: 'sea', time: 'sunset', fx: 'bubbles', cast: [{ who: 'isla', x: -0.55, z: 0.2, size: 1.3, look: 'right', does: 'wave' }, { who: 'hermana', x: 0.55, z: -0.4, size: 1.05, look: 'left', does: 'wave' }], props: [{ is: 'sun', x: 0, z: -0.85, y: 1.1 }] },
    },
    {
      text: 'Ahora, cada noche, se cantan bajito de un lado al otro del mar. Si pones la oreja en la arena, puedes [oírlas|hear]: «Mmm… mmmm… mm».',
      scene: { set: 'beach', time: 'night', fx: 'notes', cast: [{ who: 'you', x: -0.35, z: 0.35, does: 'sleep', size: 1.25 }, { who: 'pet', x: 0.35, z: 0.45, does: 'sleep' }], props: [{ is: 'moon', x: 0.62, z: -0.8, y: 1.55 }, { is: 'shell', x: 0, z: 0.75 }, { is: 'palm', x: -0.82, z: -0.45 }] },
    },
  ],
  quiz: [
    { ask: '¿Quién desayunaba en la playa?', right: 'Un pingüinito', wrong: ['Un cangrejo', 'Una ballena'], page: 2 },
    { ask: '¿Por qué viajaba la isla?', right: 'Porque oyó a su hermana cantar', wrong: ['Porque buscaba pan dulce', 'Porque el viento la empujó'], page: 8 },
    { ask: '¿Cómo puedes oír a las islas?', right: 'Poniendo la oreja en la arena', wrong: ['Soplando una concha', 'Subiendo a una palmera'], page: 12 },
  ],
};
