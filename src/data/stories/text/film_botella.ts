import { it, on, place } from '../stage';
import type { StoryBody } from '../types';

/** Cine Luciérnaga: one bottle and two endings; the film is wound back so that the second one can happen. */
const street = place('town');
const sea = place('sea');
const deep = place('underwater');
const plant = place('reciclaje');
const home = place('patio');
const bottle = (x: number, z: number, as: string, o: { y?: number; size?: number; with?: Record<string, string | number | boolean> } = {}) =>
  it('pet_bottle', x, z, { ...o, with: { as, ...o.with } });

export const film_botella: StoryBody = {
  id: 'film_botella',
  theatre: true,
  pages: [
    {
      text: 'Tito se tomó toda el agua. La [botella|bottle] ya está vacía. ¿Y ahora qué?',
      scene: street([on('tito', -0.4, 0.2, { look: 'right', does: 'think' })], [bottle(0.25, 0.35, 'empty', { size: 1.15 })]),
      shot: { x: 0, y: 0.25, zoom: 1.3 },
    },
    {
      text: 'Si se queda tirada en la calle, la [lluvia|rain] la arrastra. Rueda y rueda…',
      scene: street([], [bottle(0.15, 0.4, 'dirty', { with: { roll: true } })], 'rain'),
      shot: { x: 0.05, y: 0.2, zoom: 1.4 },
    },
    {
      text: '…y puede llegar a un río. Y muchos ríos van a dar al [mar|sea].',
      scene: sea([], [bottle(0.1, 0.1, 'dirty', { y: 0.3, size: 1.3, with: { float: true } })]),
      shot: { x: 0.05, y: 0.3, zoom: 1.25 },
    },
    {
      text: 'Ahí estorba. Los [peces|fish] pueden confundir el plástico con comida, y les hace daño.',
      scene: deep([], [bottle(0, 0.1, 'dirty', { y: 0.45, size: 1.1, with: { float: true } }), it('fish', -0.72, 0.25, { y: 0.95 }), it('fish', 0.62, 0.0, { y: 1.1, turn: 180 }), it('coral', 0.75, -0.4)], 'bubbles'),
    },
    {
      text: 'Podría durar cientos de [años|years]. Se rompe en pedacitos cada vez más chiquitos, pero siguen ahí.',
      scene: deep([], [bottle(0, 0.15, 'old', { size: 1.3 }), it('coral', 0.75, -0.4)]),
      shot: { x: 0, y: 0.35, zoom: 1.4 },
    },
    {
      text: '¡Alto! Regresemos la película. Esta historia puede tener otro [final|ending].',
      scene: street([on('lumi', 0, 0.35, { does: 'wave', size: 1.1 })], [bottle(0.45, 0.1, 'empty')], 'sparkles'),
      shot: { x: 0.1, y: 0.3, zoom: 1.3 },
    },
    {
      text: 'Tito la vacía, la aplasta y la pone en el bote [azul|blue], el de lo que se recicla.',
      scene: street([on('tito', -0.66, 0.35, { look: 'right', does: 'give' }), on('lumi', 0.72, 0.4, { size: 0.65, look: 'left', does: 'cheer' })], [it('bins', 0.08, -0.15, { with: { open: true } }), bottle(0.08, -0.15, 'flat', { size: 0.85, with: { toss: true } })]),
      shot: { x: 0, y: 0.25, zoom: 1.2 },
    },
    {
      text: 'Un camión la lleva a la planta de reciclaje. Ahí separan el [plástico|plastic] de las latas.',
      scene: plant([on('lumi', -0.66, 0.5, { size: 0.65, look: 'right', does: 'surprise' })], [it('sort_belt', 0.02, 0.0, { size: 1.15 })]),
    },
    {
      text: 'Luego, un buen baño. La [lavan|wash] hasta que no queda ni una manchita.',
      scene: plant([], [it('washer', -0.12, -0.1), bottle(0.58, 0.4, 'clean', { size: 0.95 })]),
      shot: { x: 0.08, y: 0.35, zoom: 1.2 },
    },
    {
      text: 'Después, ¡crac, crac! Un molino la corta en hojuelas [transparentes|clear], como confeti.',
      scene: plant([on('lumi', -0.66, 0.4, { size: 0.65, look: 'right', does: 'surprise' })], [it('bottle_mill', 0, -0.05), bottle(0.62, 0.45, 'flakes', { size: 0.75 })]),
    },
    {
      text: 'Con mucho [calor|heat], las hojuelas se derriten. Y de ahí salen hilos largos, largos.',
      scene: plant([], [it('thread_maker', -0.1, -0.05, { size: 1.1 }), bottle(0.64, 0.45, 'thread', { size: 0.75 })]),
      shot: { x: 0.03, y: 0.4, zoom: 1.2 },
    },
    {
      text: '¿Y qué se teje con esos hilos? ¡Una [cobija|blanket] calientita! Se hizo con muchas botellas.',
      scene: home([on('tito', -0.6, 0.1, { look: 'right', does: 'cheer' })], [bottle(0.15, 0.2, 'cloth', { size: 1.4 })], 'sparkles'),
      shot: { x: -0.05, y: 0.3, zoom: 1.25 },
    },
    {
      text: 'Reciclar ayuda, pero hay algo mejor: usar [menos|less]. Una botella que se rellena sirve muchísimas veces.',
      scene: home([on('you', -0.5, 0.2, { look: 'right', does: 'nod' })], [it('flask', 0.14, 0.3, { size: 1.15, with: { fill: true } })]),
      shot: { x: -0.05, y: 0.35, zoom: 1.3 },
    },
    {
      text: 'Recuerda el orden: primero reduce, luego reutiliza, y al final [recicla|recycle]. ¡Tú decides el final!',
      scene: home([on('tito', -0.74, 0.45, { look: 'right', does: 'cheer', size: 0.9 }), on('lumi', 0.74, 0.45, { look: 'left', does: 'cheer', size: 0.75 })], [it('three_steps', 0, -0.05, { size: 1.05 })]),
    },
  ],
  quiz: [
    { ask: '¿Cuánto podría durar una botella tirada?', right: 'Cientos de años', wrong: ['Una semana', 'Un día'], page: 5 },
    { ask: '¿En qué se convirtió la botella?', right: 'En una cobija', wrong: ['En un pez', 'En una maceta'], page: 12 },
    { ask: '¿Qué es todavía mejor que reciclar?', right: 'Usar menos', wrong: ['Usar más botellas', 'Tirarlas al río'], page: 13 },
  ],
};
