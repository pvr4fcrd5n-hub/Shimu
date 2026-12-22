import { it, on, place } from '../stage';
import type { StoryBody } from '../types';

const valley = place('altiplano'), dusk = place('altiplano', [], { time: 'sunset' });
const cut = (state: { magma: number; bubbles?: number; ash?: number; lava?: number }) => it('volcano_cut', 0, -0.62, { size: 0.87, with: state });

export default {
  id: 'film_volcan',
  theatre: true,
  pages: [
    {
      text: 'Mira ese [volcán|volcano]. Se llama Popocatépetl, que en náhuatl quiere decir «cerro que humea».',
      scene: valley([on('castor', -0.55, 0.5, { look: 'right', does: 'wave' }), on('mimi', 0.66, 0.5, { y: 0.2, look: 'left', size: 0.9 })], [it('popo', 0.04, -1, { with: { smoke: 0.15 } })]),
      shot: { zoom: 1 },
    },
    {
      text: 'A veces echa nubecitas de vapor y ceniza. ¡Parece que [respira|breathes]!',
      scene: valley([on('castor', -0.55, 0.5, { look: 'right', does: 'surprise' }), on('mimi', 0.66, 0.5, { y: 0.4, look: 'left', does: 'talk', size: 0.9 })], [it('popo', 0.04, -1, { with: { smoke: 0.75 } })]),
      shot: { y: 0.6, zoom: 1.2 },
    },
    {
      text: '¿Qué habrá adentro? Vamos a ver uno por dentro, como si fuera un [pastel|cake].',
      scene: valley([on('luna', -0.62, 0.6, { look: 'right', does: 'give' }), on('castor', 0.62, 0.6, { look: 'left', does: 'surprise' })], [cut({ magma: 0 })]),
      shot: { zoom: 1 },
    },
    {
      text: 'Muy abajo hace muchísimo calor. Hay roca tan [caliente|hot] que se derritió: se llama magma.',
      scene: valley([on('luna', -0.62, 0.6, { look: 'right', does: 'talk', size: 0.95 })], [cut({ magma: 0.06 })]),
      shot: { x: -0.06, y: 0.12, zoom: 1.36 },
    },
    {
      text: 'El magma tiene gases adentro, como las [burbujas|bubbles] de un refresco.',
      scene: valley([on('luna', -0.62, 0.6, { look: 'right', does: 'nod', size: 0.95 })], [cut({ magma: 0.2, bubbles: 1 })]),
      shot: { x: -0.06, y: 0.12, zoom: 1.42 },
    },
    {
      text: 'Las burbujas crecen y empujan. Y el magma [sube|goes up], sube, sube…',
      scene: valley([on('luna', -0.62, 0.6, { look: 'right', does: 'surprise', size: 0.95 })], [cut({ magma: 0.86, bubbles: 1 })]),
      shot: { x: -0.05, y: 0.35, zoom: 1.28 },
    },
    {
      text: '¡Y sale! Eso es una [erupción|eruption]. Primero, una gran nube de ceniza.',
      scene: valley([on('luna', -0.62, 0.6, { look: 'right', does: 'cheer', size: 0.95 })], [cut({ magma: 1, bubbles: 1, ash: 1 })]),
      shot: { y: 0.6, zoom: 1.15 },
    },
    {
      text: 'La ceniza no es como la de una fogata: es [roca|rock] hecha polvito. El viento se la lleva lejos.',
      scene: valley([on('luna', -0.62, 0.6, { look: 'right', does: 'talk', size: 0.95 }), on('castor', 0.7, 0.62, { look: 'left', does: 'think', size: 0.95 })], [cut({ magma: 1, bubbles: 0.5, ash: 0.85 })], 'dust'),
      shot: { x: 0.02, y: 0.55, zoom: 1.15 },
    },
    {
      text: 'Cuando el magma sale, se llama [lava|lava]. Casi siempre baja despacito, y al enfriarse se vuelve roca.',
      scene: valley([on('luna', -0.62, 0.6, { look: 'right', does: 'talk', size: 0.95 })], [cut({ magma: 1, bubbles: 1, ash: 0.35, lava: 1 })]),
      shot: { x: -0.03, y: 0.46, zoom: 1.08 },
    },
    {
      text: '¿Sabías que uno nació en una [milpa|cornfield]? Es el Paricutín, en Michoacán. Apareció en 1943.',
      scene: valley([on('tito', -0.7, 0.55, { look: 'right', does: 'surprise' }), on('coco', 0.7, 0.55, { look: 'left', does: 'think' })], [it('newborn_volcano', 0, -0.3, { size: 1.15, with: { grow: 1 } })]),
      shot: { y: 0.35, zoom: 1.2 },
    },
    {
      text: 'Al Popocatépetl lo cuidan día y noche. Hay [cámaras|cameras], y aparatos que sienten hasta sus temblores chiquitos.',
      scene: valley([on('luna', -0.5, 0.45, { look: 'right', does: 'think' }), on('castor', 0.58, 0.5, { look: 'left', does: 'nod' })], [it('popo', 0.04, -1, { with: { smoke: 0.4 } }), it('seismograph', 0.05, 0.42, { with: { shake: 0.7 } })]),
      shot: { y: 0.25, zoom: 1.3 },
    },
    {
      text: 'También tiene un [semáforo|traffic light]. Verde: todo tranquilo. Amarillo: atentos. Rojo: hay que irse a un lugar seguro.',
      scene: valley([on('luna', -0.55, 0.45, { look: 'right', does: 'give' }), on('pino', 0.6, 0.45, { look: 'left', does: 'nod' })], [it('popo', 0.04, -1, { with: { smoke: 0.3 } }), it('alert_light', 0.04, 0.1, { size: 1.05, with: { on: 'all' } })]),
      shot: { y: 0.35, zoom: 1.2 },
    },
    {
      text: 'Si cae ceniza, Protección Civil nos dice qué hacer. Casi siempre es entrar a la [casa|house] y tapar el agua.',
      scene: valley([on('pino', -0.3, 0.42, { look: 'left', does: 'hop' }), on('mora', 0.36, 0.5, { look: 'left', does: 'talk' })], [it('popo', 0.04, -1, { with: { smoke: 0.85, ash: 0.7 } }), it('house', -0.72, -0.35, { size: 0.62 }), it('house', 0.74, -0.35, { size: 0.58, color: '#6FA8D8' })], 'dust'),
      shot: { zoom: 1.05 },
    },
    {
      text: 'Con los años, la ceniza hace muy buena la tierra. ¡Mira qué [maíz|corn] tan alto!',
      scene: valley([on('you', -0.02, 0.5, { does: 'cheer', size: 1.05 }), on('coco', 0.6, 0.5, { look: 'left', does: 'eat' })], [it('popo', 0.04, -1, { with: { smoke: 0.2 } }), it('milpa', -0.62, 0.1, { size: 1.1, with: { grow: 1 } }), it('milpa', 0.5, -0.25, { size: 1.05, with: { grow: 1 } })]),
      shot: { y: 0.3, zoom: 1.15 },
    },
    {
      text: 'Así que, si un [volcán|volcano] echa su nubecita, ya sabes qué pasa allá abajo. ¡Buenas noches, Popo!',
      scene: dusk([on('you', -0.3, 0.45, { look: 'right', does: 'wave', size: 1.05 }), on('luna', 0.32, 0.5, { look: 'left', does: 'wave' })], [it('popo', 0.04, -1, { with: { smoke: 0.6 } })], 'fireflies'),
      shot: { y: 0.4, zoom: 1.05 },
    },
  ],
  quiz: [
    { ask: '¿Cómo se llama la roca derretida que está muy abajo?', right: 'Magma', wrong: ['Nieve', 'Arena'], page: 4 },
    { ask: '¿Qué quiere decir la luz roja del semáforo?', right: 'Hay que irse a un lugar seguro', wrong: ['Todo está tranquilo', 'Es hora de cenar'], page: 12 },
    { ask: '¿Por qué crece tan bien el maíz cerca del volcán?', right: 'La ceniza hace muy buena la tierra', wrong: ['La lava riega las plantas', 'Ahí nunca sale el Sol'], page: 14 },
  ],
} satisfies StoryBody;
