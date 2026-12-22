import { it, on, place } from '../stage';
import type { StoryBody } from '../types';

/** The Sun shines from the left all the time; `lon` is the side of the Earth that looks at us, so Mexico (−102) goes from the light on the left to the dark on the right as it gets smaller. */
const town = place('pueblo'), dusk = place('pueblo', [], { time: 'sunset' }), evening = place('pueblo', [], { time: 'night' });
const space = place('cosmos', [], { time: 'night' });
const sun = it('film_sun', -0.94, -0.3, { y: 0.4, size: 1.12 });

export default {
  id: 'film_dia_noche',
  theatre: true,
  pages: [
    {
      text: 'Mira: aquí es de día. El Sol brilla y todos juegan con la [pelota|ball].',
      scene: town([on('olita', -0.38, 0.35, { does: 'hop', look: 'right' }), on('tito', 0.2, 0.2, { does: 'wave', look: 'left' }), on('pino', 0.68, 0.45)], [it('ball', -0.06, 0.6, { size: 0.8 })]),
      shot: { zoom: 1 },
    },
    {
      text: 'Luego la luz se pone [anaranjada|orange]… y parece que el Sol se esconde.',
      scene: dusk([on('olita', -0.42, 0.3, { look: 'right' }), on('tito', 0.02, 0.15, { look: 'right', does: 'think' }), on('pino', 0.5, 0.45, { mood: 'sleepy' })]),
      shot: { x: 0.3, y: 0.3, zoom: 1.15 },
    },
    {
      text: '¡Y ya es de [noche|night]! ¿Adónde se fue el Sol?',
      scene: evening([on('pino', -0.42, 0.3, { does: 'think', look: 'right', size: 1.1 }), on('lumi', 0.35, 0.2, { y: 0.55, from: 'above', does: 'wave', size: 0.95 })], [], 'stars'),
      shot: { y: 0.35, zoom: 1.2 },
    },
    {
      text: 'Lumi nos lleva a verlo desde el espacio. Esa bola azul es la [Tierra|Earth]. ¡Ahí vivimos!',
      scene: space([on('lumi', -0.62, 0.35, { y: 0.35, look: 'right', does: 'cheer', from: 'left' })], [it('film_earth', 0.18, -0.1, { y: 0.35, size: 1.3, with: { lon: -100, night: 0.25 } })], 'sparkles'),
      shot: { x: 0.1, y: 0.4, zoom: 1.1 },
    },
    {
      text: '¿Y el [Sol|Sun]? No se escondió. Ahí está, brillando como siempre.',
      scene: space([on('lumi', 0.1, 0.6, { y: 0.05, look: 'left', does: 'surprise' })], [sun, it('film_earth', 0.48, -0.1, { y: 0.5, size: 1.1, with: { lon: -100, night: 0.45 } })]),
      shot: { x: -0.3, y: 0.45, zoom: 1.1 },
    },
    {
      text: 'El Sol solo puede alumbrar la mitad que tiene enfrente. En esa mitad es de [día|day].',
      scene: space([on('lumi', -0.3, 0.62, { y: 0.05, look: 'right', does: 'give' })], [sun, it('film_earth', 0.4, -0.1, { y: 0.4, size: 1.3, with: { lon: -60, night: 1 } })]),
      shot: { x: 0.1, y: 0.45, zoom: 1.2 },
    },
    {
      text: 'A la otra mitad no le llega la luz. Ahí es de noche, y se encienden las [lámparas|lamps].',
      scene: space([on('lumi', 0.72, 0.62, { y: 0.05, look: 'left', does: 'talk' })], [sun, it('film_earth', 0.28, -0.05, { y: 0.35, size: 1.45, with: { lon: -60, night: 1 } })]),
      shot: { x: 0.45, y: 0.45, zoom: 1.6 },
    },
    {
      text: 'Y ahora, el secreto: ¡la [Tierra|Earth] gira! Gira sobre sí misma, como un trompo.',
      scene: space([on('lumi', -0.32, 0.62, { y: 0.05, does: 'spin' })], [sun, it('film_earth', 0.35, -0.08, { y: 0.4, size: 1.35, with: { spin: 26, night: 1, ring: true } })]),
      shot: { x: 0.1, y: 0.4, zoom: 1.1 },
    },
    {
      text: 'Busca a México, con su puntito amarillo. Ahora le da la [luz|light]: es de día.',
      scene: space([on('lumi', -0.3, 0.62, { y: 0.05, look: 'right', does: 'cheer' })], [sun, it('film_earth', 0.35, -0.05, { y: 0.35, size: 1.45, with: { lon: -66, night: 1, mx: true } })]),
      shot: { x: 0.25, y: 0.45, zoom: 1.45 },
    },
    {
      text: 'La Tierra sigue girando… y México llega a la orilla de la [sombra|shadow]. Está atardeciendo.',
      scene: space([on('lumi', -0.3, 0.62, { y: 0.05, look: 'right', does: 'think' })], [sun, it('film_earth', 0.35, -0.05, { y: 0.35, size: 1.45, with: { lon: -95, night: 1, mx: true, ring: true } })]),
      shot: { x: 0.3, y: 0.45, zoom: 1.45 },
    },
    {
      text: 'Gira otro poquito, y en México ya es de noche. ¡A [dormir|sleep], Pino!',
      scene: space([on('pino', -0.28, 0.62, { does: 'sleep', size: 0.95 })], [sun, it('film_earth', 0.35, -0.05, { y: 0.35, size: 1.45, with: { lon: -142, night: 1, mx: true } })], 'zzz'),
      shot: { x: 0.2, y: 0.4, zoom: 1.35 },
    },
    {
      text: 'Pero mira el puntito [rosa|pink]: es Japón. Allá, en ese mismo momento, ¡es de día!',
      scene: space([on('pino', -0.28, 0.62, { does: 'sleep', size: 0.95 }), on('lumi', 0.86, 0.55, { y: 0.1, look: 'left', does: 'cheer', size: 0.85 })], [sun, it('film_earth', 0.35, -0.05, { y: 0.35, size: 1.45, with: { lon: -160, night: 1, mx: true, jp: true } })]),
      shot: { x: 0.2, y: 0.45, zoom: 1.45 },
    },
    {
      text: 'En 24 horas la Tierra da una [vuelta|turn] completa. ¡Y otra vez sale el Sol en México!',
      scene: space([on('lumi', -0.3, 0.62, { y: 0.05, does: 'dance' })], [sun, it('film_earth', 0.35, -0.05, { y: 0.4, size: 1.35, with: { spin: 62, night: 1, mx: true, ring: true } })], 'sparkles'),
      shot: { x: 0, y: 0.45, zoom: 1 },
    },
    {
      text: 'Así que el [Sol|Sun] no se va a ningún lado. ¡Los que giramos somos nosotros!',
      scene: space([on('you', 0.27, -0.02, { y: 1.66, does: 'cheer', size: 0.72 }), on('lumi', -0.3, 0.55, { y: 0.4, look: 'right', does: 'wave' })], [sun, it('film_earth', 0.24, -0.05, { y: 0.0, size: 1.3, with: { spin: 20, night: 1 } })], 'stars'),
      shot: { x: 0.15, y: 0.6, zoom: 1.2 },
    },
    {
      text: 'Mañana, cuando veas la primera luz, dile: —¡Buenos días, [Sol|Sun]! Ya dimos otra vuelta.',
      scene: town([on('you', -0.12, 0.35, { does: 'wave', size: 1.15 }), on('pino', 0.42, 0.2, { does: 'cheer' }), on('lumi', -0.62, 0.15, { y: 0.5, look: 'right', does: 'hop', size: 0.8 })], [], 'petals'),
      shot: { zoom: 1 },
    },
  ],
  quiz: [
    { ask: '¿Qué hace la Tierra todo el tiempo?', right: 'Gira sobre sí misma', wrong: ['Se queda quieta', 'Se apaga y se prende'], page: 8 },
    { ask: '¿Cómo está Japón cuando en México es de noche?', right: 'En Japón es de día', wrong: ['En Japón también es de noche', 'En Japón nunca sale el Sol'], page: 12 },
    { ask: '¿Cuánto tarda la Tierra en dar una vuelta completa?', right: '24 horas', wrong: ['Un minuto', 'Una hora'], page: 13 },
  ],
} satisfies StoryBody;
