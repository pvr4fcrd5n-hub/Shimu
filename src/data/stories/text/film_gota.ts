import { it, on, place } from '../stage';
import type { StoryBody } from '../types';

const sea = place('sea'), home = place('sea', [], { time: 'sunset' }), sky = place('clouds'), land = place('riverland'), peak = place('mountain');

export default {
  id: 'film_gota',
  theatre: true,
  cast: {
    gota: { cutout: 'drop', color: '#4FB6EE', size: 0.95, es: 'gota', en: 'drop' },
    amiga: { cutout: 'drop', color: '#7FD4E8', size: 0.66, es: 'gota', en: 'drop' },
    otra: { cutout: 'drop', color: '#6FA4EE', size: 0.6, es: 'gota', en: 'drop' },
    vapor: { cutout: 'vapor_drop', color: '#BFE6FA', size: 0.95, es: 'vapor', en: 'vapor' },
    vapor2: { cutout: 'vapor_drop', color: '#CFEAFA', size: 0.62, es: 'vapor', en: 'vapor' },
    vapor3: { cutout: 'vapor_drop', color: '#C4DEFA', size: 0.56, es: 'vapor', en: 'vapor' },
    copo: { cutout: 'snowflake', color: '#BFE4FF', size: 0.95, es: 'copo de nieve', en: 'snowflake' },
    copito: { cutout: 'snowflake', color: '#D9EEFF', size: 0.55, es: 'copo de nieve', en: 'snowflake' },
  },
  pages: [
    {
      text: 'Te presento a Gota. Vive en el [mar|sea], con millones y millones de gotas más.',
      scene: sea([on('gota', 0, 0.25, { does: 'wave', size: 1.1 }), on('amiga', -0.55, 0.0), on('otra', 0.55, 0.05)], [it('waves', -0.35, 0.6, { size: 0.8 }), it('waves', 0.45, 0.62, { size: 0.8 })]),
      shot: { y: 0.3, zoom: 1.25 },
    },
    {
      text: 'El Sol calienta el agua. Gota siente cosquillas… ¡y empieza a [subir|go up]!',
      scene: sea([on('gota', 0, 0.2, { y: 0.55, does: 'surprise', size: 1.05 }), on('amiga', -0.55, 0.0), on('otra', 0.55, 0.05)], [it('film_sun', -0.62, -0.9, { y: 1.1, size: 0.8 }), it('waves', -0.35, 0.6, { size: 0.8 }), it('waves', 0.45, 0.62, { size: 0.8 })], 'sparkles'),
      shot: { y: 0.4, zoom: 1.1 },
    },
    {
      text: 'Se convierte en [vapor|vapor]: agua tan ligera que flota. De verdad no se ve; aquí la dibujamos para seguirla.',
      scene: sea([on('vapor', 0.05, 0.05, { y: 1.0 }), on('vapor2', 0.55, -0.2, { y: 0.55 }), on('vapor3', -0.4, -0.1, { y: 0.35 })], [it('film_sun', -0.62, -0.9, { y: 1.1, size: 0.8 }), it('waves', -0.35, 0.6, { size: 0.8 }), it('waves', 0.45, 0.62, { size: 0.8 })]),
      shot: { y: 0.55, zoom: 1.1 },
    },
    {
      text: 'Muy arriba hace [frío|cold]. ¡Brrr! El vapor vuelve a ser gotitas chiquititas.',
      scene: sky([on('gota', 0, 0.2, { y: 0.55, size: 0.75, does: 'surprise' }), on('amiga', -0.55, 0.0, { y: 0.9 }), on('otra', 0.55, 0.05, { y: 0.8 })]),
      shot: { y: 0.5, zoom: 1.15 },
    },
    {
      text: 'Se juntan muchísimas gotitas, y entre todas forman… ¡una [nube|cloud]!',
      scene: sky([on('gota', 0, 0.3, { y: 0.5, size: 0.75, does: 'cheer' }), on('amiga', -0.42, 0.2, { y: 0.78 }), on('otra', 0.42, 0.2, { y: 0.74 })], [it('rain_cloud', 0, -0.35, { y: 0.35, size: 1.6, with: { fill: 0.08 } })], 'sparkles'),
      shot: { y: 0.45, zoom: 1.2 },
    },
    {
      text: 'El [viento|wind] sopla y sopla. La nube deja el mar y viaja hacia la montaña.',
      scene: land([on('gota', -0.52, 0.0, { y: 1.42, size: 0.5, does: 'cheer', look: 'right' })], [it('rain_cloud', -0.5, -0.3, { y: 1.15, size: 0.95, with: { fill: 0.2 } })]),
      shot: { zoom: 1 },
    },
    {
      text: 'Las gotitas se juntan y pesan cada vez más. ¡Y cae la [lluvia|rain]!',
      scene: land([on('gota', 0.42, 0.05, { y: 0.75, size: 0.55, does: 'surprise' })], [it('rain_cloud', 0.4, -0.3, { y: 1.35, size: 1.05, with: { fill: 1 } })], 'rain'),
      shot: { x: 0.2, y: 0.5, zoom: 1.1 },
    },
    {
      text: 'Pero en la cima hace muchísimo frío. Ahí, Gota cae convertida en un copo de [nieve|snow].',
      scene: peak([on('copo', 0, 0.3, { from: 'above', does: 'dance', y: 0.2 }), on('copito', -0.55, -0.1, { y: 0.7, does: 'spin' })], [it('snow_pine', 0.75, -0.4), it('rain_cloud', -0.1, -0.85, { y: 1.45, size: 1.15, with: { fill: 0.7 } })], 'snow'),
      shot: { y: 0.4, zoom: 1.15 },
    },
    {
      text: 'Y ahí duerme, blanquita y quieta, hasta que el [Sol|Sun] vuelve a calentar.',
      scene: peak([on('copo', 0, 0.35, { does: 'sleep' }), on('copito', -0.5, 0.1, { does: 'sleep' })], [it('snow_pine', 0.75, -0.4), it('film_sun', -0.45, -0.95, { y: 1.2, size: 0.75 })], 'zzz'),
      shot: { y: 0.35, zoom: 1.2 },
    },
    {
      text: '¡Plop! La nieve se derrite. Gota es [agua|water] otra vez, y baja la montaña corriendo.',
      scene: land([on('gota', 0.24, -0.82, { size: 0.6, does: 'cheer' })], [it('film_sun', -0.62, -0.95, { y: 1.35, size: 0.6 })]),
      shot: { x: 0.25, y: 0.35, zoom: 1.35 },
    },
    {
      text: 'Primero va por un arroyito. Más abajo se juntan otros… ¡y ya es un gran [río|river]!',
      scene: land([on('gota', 0.06, -0.12, { size: 0.68, does: 'hop' }), on('amiga', 0.22, -0.72, { size: 0.8 })], [it('film_sun', -0.62, -0.95, { y: 1.35, size: 0.6 })]),
      shot: { x: 0.05, y: 0.25, zoom: 1.35 },
    },
    {
      text: 'El río riega el [maíz|corn] y les da casa a los peces. ¡Mira quién saluda!',
      scene: land([on('gota', -0.2, 0.32, { size: 0.72, does: 'wave', look: 'right' }), on('you', 0.36, 0.48, { does: 'wave', look: 'left', size: 0.95 })], [it('film_sun', -0.62, -0.95, { y: 1.35, size: 0.6 }), it('milpa', 0.64, -0.12, { size: 0.85, with: { grow: 1 } }), it('fish', 0.04, -0.2, { y: 0.12, size: 0.9, turn: -60 })]),
      shot: { x: 0.1, y: 0.3, zoom: 1.25 },
    },
    {
      text: 'Y al final del río… ¡el mar! Gota ya está en [casa|home]. ¡Cuánto tiene que contar!',
      scene: home([on('gota', 0, 0.25, { does: 'cheer', size: 1.1 }), on('amiga', -0.55, 0.0, { does: 'hop' }), on('otra', 0.55, 0.05, { does: 'dance' })], [it('waves', -0.35, 0.6, { size: 0.8 }), it('waves', 0.45, 0.62, { size: 0.8 })], 'hearts'),
      shot: { y: 0.3, zoom: 1.2 },
    },
    {
      text: 'Sube, vuela, cae y regresa. Ese viaje sin fin se llama el [ciclo|cycle] del agua.',
      scene: land([on('gota', 0, 0.2, { y: 0.55, size: 0.8, does: 'spin' })], [it('water_wheel', 0, -0.1, { y: 0.12, size: 0.93 })]),
      shot: { zoom: 1 },
    },
    {
      text: '¿Y el agua de tu [vaso|glass]? También fue mar, nube y lluvia, muchas veces. ¡Salud!',
      scene: { set: 'room', cast: [on('you', -0.4, 0.2, { does: 'cheer', look: 'right', size: 1.1 }), on('gota', 0.36, 0.35, { y: 0.16, size: 0.6, does: 'wave' })], props: [it('water_glass', 0.36, 0.35, { size: 1.25 })] },
      shot: { y: 0.3, zoom: 1.25 },
    },
  ],
  quiz: [
    { ask: '¿Qué hizo que Gota empezara a subir?', right: 'El calor del Sol', wrong: ['La sombra de un barco', 'El empujón de un pez'], page: 2 },
    { ask: '¿Qué forman muchísimas gotitas juntas allá arriba?', right: 'Una nube', wrong: ['Una montaña', 'Una estrella'], page: 5 },
    { ask: '¿A dónde llegó Gota al final del río?', right: 'Al mar', wrong: ['A la nieve', 'A la nube'], page: 13 },
  ],
} satisfies StoryBody;
