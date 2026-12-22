import { it, on, place } from '../stage';
import type { CastAt, PropAt } from '../types';
import type { StoryBody } from '../types';

const space = place('cosmos'), night = place('pueblo', [], { time: 'night' });
/** The rocket, and the player in it. */
const fly = (x: number, y: number, o: { does?: CastAt['does']; look?: CastAt['look'] } = {}): { you: CastAt; ship: PropAt } =>
  ({ you: on('you', x - 0.03, 0.5, { y: y + 0.3, size: 0.66, does: o.does ?? 'wave', look: o.look ?? 'right' }), ship: it('rocket', x, 0.5, { y, size: 0.95 }) });
const big = { y: 0.5, size: 1.3 };

export default {
  id: 'film_planetas',
  theatre: true,
  pages: [
    {
      text: 'El Sol es una [estrella|star]. Se ve más grande que las otras porque está mucho más cerca.',
      scene: space([on('lumi', 0.66, 0.4, { y: 0.25, look: 'left', does: 'wave', size: 0.85 })], [it('film_sun', -0.08, -0.3, { y: 0.15, size: 1.35 })]),
      shot: { y: 0.45, zoom: 1.1 },
    },
    {
      text: 'A su alrededor viajan ocho planetas. ¡Súbete al [cohete|rocket]! Vamos a conocerlos.',
      scene: (({ you, ship }) => space([you], [it('solar_system', 0.02, -0.1, { y: 0.42, size: 0.75 }), ship]))(fly(-0.5, 0.0, { does: 'cheer' })),
      shot: { zoom: 1 },
    },
    {
      text: 'Un aviso: aquí van juntitos, y no tienen su tamaño de verdad. En el espacio están muy, muy [lejos|far].',
      scene: (({ you, ship }) => space([you, on('lumi', 0.74, 0.6, { y: 0.02, look: 'left', does: 'talk', size: 0.75 })], [it('solar_system', 0.02, -0.1, { y: 0.42, size: 0.75 }), ship]))(fly(-0.4, 0.02)),
      shot: { zoom: 1.05 },
    },
    {
      text: 'Mercurio es el más [pequeño|small] y el más cercano al Sol. Está lleno de hoyos, como una galleta.',
      scene: (({ you, ship }) => space([you], [it('film_sun', -0.84, -0.6, { y: 0.7, size: 0.95 }), it('mercury', 0.36, -0.2, { y: 0.55, size: 1.25 }), ship]))(fly(-0.3, 0.05)),
      shot: { x: 0.1, y: 0.4, zoom: 1.15 },
    },
    {
      text: 'Venus es el más [caliente|hot]. Su aire espeso guarda el calor, como una cobija muy, muy gruesa.',
      scene: (({ you, ship }) => space([you], [it('mercury', -0.74, -0.85, { y: 1.35, size: 0.5 }), it('venus', 0.34, -0.2, big), ship]))(fly(-0.42, 0.12, { does: 'surprise' })),
      shot: { x: 0.1, y: 0.4, zoom: 1.15 },
    },
    {
      text: 'El tercero es la [Tierra|Earth]. Tiene mares, árboles, perritos… ¡y te tiene a ti!',
      scene: (({ you, ship }) => space([you], [it('venus', -0.74, -0.85, { y: 1.35, size: 0.5 }), it('film_earth', 0.34, -0.2, { y: 0.4, size: 1.25, with: { lon: -84, night: 0.55 } }), ship]))(fly(-0.36, 0.04, { does: 'cheer' })),
      shot: { x: 0.1, y: 0.4, zoom: 1.15 },
    },
    {
      text: 'Marte es [rojo|red] porque su polvo está oxidado, como un clavo viejo. ¡Ahí trabajan robots exploradores!',
      scene: (({ you, ship }) => space([you], [it('film_earth', -0.74, -0.85, { y: 1.35, size: 0.45, with: { lon: -84, night: 0.55 } }), it('mars', 0.36, -0.2, { y: 0.15, size: 1.45 }), it('rover', 0.36, -0.2, { y: 1.7, size: 0.62 }), ship]))(fly(-0.42, 0.14)),
      shot: { x: 0.15, y: 0.45, zoom: 1.15 },
    },
    {
      text: 'Júpiter es el gigante. Esa canica [azul|blue] es la Tierra: ¡adentro de Júpiter cabrían más de mil!',
      scene: (({ you, ship }) => space([you], [it('mars', -0.78, -0.85, { y: 1.4, size: 0.42 }), it('jupiter', 0.12, -0.3, { y: 0.5, size: 1.0, with: { beside: true } }), ship]))(fly(-0.5, 0.02, { does: 'surprise' })),
      shot: { x: 0.1, y: 0.45, zoom: 1.1 },
    },
    {
      text: '¿Ves su mancha roja? Es una [tormenta|storm] más grande que toda la Tierra.',
      scene: (({ you, ship }) => space([you], [it('jupiter', 0.2, -0.3, { y: 0.3, size: 1.12, with: { lon: -92 } }), ship]))(fly(-0.56, 0.0)),
      shot: { x: 0.2, y: 0.4, zoom: 1.6 },
    },
    {
      text: 'Saturno tiene los [anillos|rings] más brillantes. Son millones de pedazos de hielo y roca.',
      scene: (({ you, ship }) => space([you], [it('jupiter', -0.76, -0.85, { y: 1.5, size: 0.4 }), it('saturn', 0.26, -0.2, { y: 0.72, size: 0.95 }), ship], 'sparkles'))(fly(-0.42, 0.0, { does: 'cheer' })),
      shot: { x: 0.1, y: 0.4, zoom: 1.15 },
    },
    {
      text: 'Urano gira acostado. Parece una [pelota|ball] que va rodando.',
      scene: (({ you, ship }) => space([you], [it('saturn', -0.7, -0.85, { y: 1.35, size: 0.42 }), it('uranus', 0.34, -0.2, { y: 0.45, size: 1.25 }), ship]))(fly(-0.4, 0.1)),
      shot: { x: 0.15, y: 0.4, zoom: 1.15 },
    },
    {
      text: 'Neptuno es el más lejano. Ahí soplan vientos más rápidos que un [avión|plane].',
      scene: (({ you, ship }) => space([you], [it('uranus', -0.74, -0.85, { y: 1.35, size: 0.42 }), it('neptune', 0.34, -0.2, big), ship]))(fly(-0.44, 0.04, { does: 'surprise' })),
      shot: { x: 0.15, y: 0.4, zoom: 1.15 },
    },
    {
      text: '¡Los ocho [planetas|planets] juntos! Mercurio, Venus, Tierra, Marte, Júpiter, Saturno, Urano y Neptuno.',
      scene: (({ you, ship }) => space([you, on('lumi', 0.4, 0.55, { y: 0.05, does: 'dance', size: 0.7 })], [it('planet_row', 0, -0.3, { y: 0.5, size: 0.86 }), ship], 'stars'))(fly(-0.42, 0.0, { does: 'cheer', look: 'front' })),
      shot: { zoom: 1 },
    },
    {
      text: '¿Y Plutón? Vive más allá. Es un planeta [enano|dwarf], y por eso no va en la lista de los ocho.',
      scene: (({ you, ship }) => space([you], [it('neptune', -0.72, -0.85, { y: 1.3, size: 0.5 }), it('pluto', 0.36, -0.1, { y: 0.6, size: 1.05 }), ship], 'hearts'))(fly(-0.4, 0.06)),
      shot: { x: 0.15, y: 0.4, zoom: 1.2 },
    },
    {
      text: 'Algunas noches se ven planetas sin telescopio. Parecen [estrellas|stars] que casi no parpadean. ¡Búscalos!',
      scene: night([on('you', -0.38, 0.3, { look: 'right', does: 'cheer', size: 1.1 }), on('estela', 0.72, 0.2, { look: 'left', does: 'wave' })], [it('telescope', 0.22, -0.05, { size: 1.3 }), it('big_star', -0.2, -0.95, { y: 1.55, size: 0.4, color: '#FFE9B0' }), it('big_star', 0.5, -0.95, { y: 1.75, size: 0.42, color: '#FFC9A3' })]),
      shot: { y: 0.45, zoom: 1.1 },
    },
  ],
  quiz: [
    { ask: '¿Qué es el Sol?', right: 'Una estrella', wrong: ['Un planeta', 'Una luna'], page: 1 },
    { ask: '¿Cuál es el planeta gigante?', right: 'Júpiter', wrong: ['Mercurio', 'Marte'], page: 8 },
    { ask: '¿De qué son los anillos de Saturno?', right: 'De hielo y roca', wrong: ['De oro', 'De nubes'], page: 10 },
  ],
} satisfies StoryBody;
