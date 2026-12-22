import { it, on, place } from '../stage';
import type { StoryBody } from '../types';

/** Cine Luciérnaga: a bee, two squash flowers, and why there are squashes at all. */
const A = -0.5, B = 0.5, Z = -0.25;
const garden = place('bloom');
const hive = place('hive');
const patio = place('patio', [it('flower_pot', -0.72, -0.15, { with: { kind: 0 } }), it('flower_pot', 0.76, -0.25, { with: { kind: 2 } })]);
const one = (w: Record<string, string | number | boolean> = {}) => it('squash_flower', A, Z, { with: { kind: 'pollen', ...w } });
const two = (w: Record<string, string | number | boolean> = {}) => it('squash_flower', B, Z, { with: { kind: 'seed', ...w } });

export const film_abejas: StoryBody = {
  id: 'film_abejas',
  theatre: true,
  pages: [
    {
      text: 'Es de mañana en el jardín. ¿Quién sale tan temprano a trabajar? ¡Una [abeja|bee]!',
      scene: garden([], [one(), two(), it('film_bee', 0, 0.2, { y: 1.45, size: 1.25, turn: 20 })]),
    },
    {
      text: 'La [flor|flower] le guarda un regalo muy al fondo: el néctar, un juguito dulce.',
      scene: garden([], [one({ nectar: true }), two(), it('film_bee', 0.12, 0.1, { y: 1.35, turn: -42, with: { mood: 'wow' } })]),
      shot: { x: -0.35, y: 0.5, zoom: 1.45 },
    },
    {
      text: 'La abeja estira la [lengua|tongue], que es larga como un popote, y bebe. ¡Slurp!',
      scene: garden([], [one({ nectar: true }), two(), it('film_bee', A, 0.12, { y: 1.2, with: { sip: true } })]),
      shot: { x: -0.5, y: 0.55, zoom: 1.7 },
    },
    {
      text: 'Y mira: un polvo [amarillo|yellow] se le pega a los pelitos. Se llama polen.',
      scene: garden([], [one(), two(), it('film_bee', -0.1, 0.3, { y: 1.05, size: 1.4, turn: 24, with: { pollen: 2, mood: 'wow' } })], 'sparkles'),
      shot: { x: -0.15, y: 0.45, zoom: 1.6 },
    },
    {
      text: 'La abeja [vuela|flies] a otra flor. ¡Y el polen viaja con ella!',
      scene: garden([], [one(), two(), it('film_bee', 0.28, 0.25, { y: 1.55, size: 1.1, turn: 58, with: { pollen: 2 } })]),
    },
    {
      text: 'Mientras bebe, unos granitos caen en el centro de la segunda [flor|flower]. Eso es polinizar.',
      scene: garden([], [one(), two({ got: true }), it('film_bee', B, 0.12, { y: 1.27, with: { pollen: 1, sip: true } })]),
      shot: { x: 0.5, y: 0.55, zoom: 1.7 },
    },
    {
      text: 'Ahora pasa algo maravilloso. Los pétalos se secan y crece… ¡una [calabaza|pumpkin]!',
      scene: garden([on('lumi', -0.12, 0.3, { size: 0.7, does: 'surprise' })], [one(), two({ grow: true })]),
      shot: { x: 0.35, y: 0.35, zoom: 1.35 },
    },
    {
      text: 'Adentro hay [semillas|seeds], y de cada una puede nacer otra planta. ¡Gracias, abeja!',
      scene: garden([on('lumi', -0.12, 0.3, { size: 0.7, does: 'cheer' })], [one(), two({ open: true }), it('film_bee', 0.36, 0.3, { y: 1.35, size: 0.9, turn: -20 })]),
      shot: { x: 0.35, y: 0.35, zoom: 1.35 },
    },
    {
      text: 'La abeja lleva el néctar a su colmena. Allí, entre todas, lo convierten en [miel|honey].',
      scene: hive([], [it('honeycomb', 0, -0.35), it('film_bee', -0.55, 0.25, { y: 0.35, turn: 40, with: { pollen: 2 } }), it('film_bee', 0.55, 0.2, { y: 0.7, size: 0.85, turn: -40 })]),
    },
    {
      text: '¿Cómo les cuenta a sus hermanas dónde hay flores? ¡Con un [baile|dance]! Camina meneando la colita y da la vuelta.',
      scene: hive([], [it('bee_dance', 0, -0.2), it('film_bee', -0.7, 0.4, { size: 0.8, turn: 45, y: 0.05, with: { mood: 'wow' } }), it('film_bee', 0.72, 0.45, { size: 0.8, turn: -45, y: 0.05, with: { mood: 'wow' } })]),
      shot: { x: 0, y: 0.45, zoom: 1.4 },
    },
    {
      text: 'El baile dice hacia dónde volar y qué tan lejos. Es como un [mapa|map] que se mueve.',
      scene: hive([], [it('bee_dance', -0.48, -0.15, { size: 0.86, with: { arrow: true } }), it('bee_map', 0.5, -0.1)]),
      shot: { x: 0, y: 0.45, zoom: 1.2 },
    },
    {
      text: '¿Quieres ayudar a las abejas? Siembra [flores|flowers]. Con una maceta basta para empezar.',
      scene: patio([on('you', -0.22, 0.25, { does: 'give', look: 'right' })], [it('flower_pot', 0.24, 0.3, { size: 1.15, with: { kind: 3, grow: true } })]),
    },
    {
      text: 'Si una abeja pasa cerca, quédate con [calma|calm] y no la golpees. Ella solo busca flores.',
      scene: patio([on('you', -0.22, 0.25, { mood: 'happy' })], [it('flower_pot', 0.24, 0.3, { size: 1.15, with: { kind: 3 } }), it('film_bee', 0.1, 0.5, { y: 1.05, turn: -30, size: 0.8 })]),
      shot: { x: 0, y: 0.3, zoom: 1.3 },
    },
    {
      text: 'Cada flor que siembras es una mesa servida. ¡Buen provecho, [abejas|bees]!',
      scene: patio([on('you', -0.22, 0.25, { does: 'cheer' }), on('mimi', -0.72, 0.5, { does: 'wave', size: 0.85, look: 'right', from: 'left' })], [it('flower_pot', 0.24, 0.3, { size: 1.15, with: { kind: 3 } }), it('film_bee', 0.14, 0.5, { y: 1.35, turn: -25, size: 0.75 }), it('film_bee', -0.4, 0.1, { y: 1.75, turn: 35, size: 0.7 }), it('film_bee', 0.68, -0.1, { y: 1.35, turn: -40, size: 0.65, with: { pollen: 1 } })], 'petals'),
    },
  ],
  quiz: [
    { ask: '¿Qué busca la abeja en el fondo de la flor?', right: 'Néctar dulce', wrong: ['Agua de lluvia', 'Hojas verdes'], page: 2 },
    { ask: '¿Qué viaja pegado a la abeja de una flor a otra?', right: 'El polen', wrong: ['La miel', 'Un pétalo'], page: 5 },
    { ask: '¿Cómo les dice a sus hermanas dónde hay flores?', right: 'Con un baile', wrong: ['Con una canción', 'Con un dibujo'], page: 10 },
  ],
};
