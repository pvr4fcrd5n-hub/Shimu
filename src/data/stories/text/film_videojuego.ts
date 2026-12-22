import { it, on, place } from '../stage';
import type { StoryBody } from '../types';

/** Cine Luciérnaga: a game from its first drawing to its first jump, with a rabbit of squares and the bug that everyone who programs knows. */
const lab = place('gamelab');
const game = place('pixeland');

export const film_videojuego: StoryBody = {
  id: 'film_videojuego',
  theatre: true,
  pages: [
    {
      text: '¿Quién hace los videojuegos? Personas que un día tuvieron una [idea|idea].',
      scene: lab([on('castor', -0.6, 0.3, { look: 'right', does: 'think' }), on('lumi', 0.74, 0.6, { size: 0.65, look: 'left', does: 'surprise' })], [it('sketch_pad', 0.06, -0.05, { with: { draw: 'idea' } })]),
    },
    {
      text: 'Todo empieza con lápiz y [papel|paper]. ¿Y si un conejo saltara de nube en nube?',
      scene: lab([on('castor', -0.66, 0.4, { look: 'right', does: 'nod' })], [it('sketch_pad', 0.06, 0.0, { size: 1.1, with: { draw: 'jump' } })]),
      shot: { x: 0, y: 0.35, zoom: 1.28 },
    },
    {
      text: 'Mira de muy cerca una [pantalla|screen]: está hecha de cuadritos de luz. Se llaman píxeles.',
      scene: lab([on('lumi', -0.66, 0.45, { size: 0.65, look: 'right', does: 'surprise' })], [it('pixel_lens', 0, 0.05, { size: 1.05, with: { lens: true } })]),
      shot: { x: 0, y: 0.35, zoom: 1.35 },
    },
    {
      text: 'Cada píxel tiene tres [luces|lights] chiquititas: roja, verde y azul. Mezcladas forman millones de colores.',
      scene: lab([on('lumi', -0.68, 0.45, { size: 0.65, look: 'right', does: 'cheer' })], [it('rgb_lights', 0.04, 0.0)]),
      shot: { x: 0, y: 0.38, zoom: 1.35 },
    },
    {
      text: 'Cuadrito por cuadrito, alguien dibuja al personaje. ¡Hola, Cuadritos! Es un [conejo|rabbit].',
      scene: lab([on('lumi', -0.64, 0.4, { size: 0.65, look: 'right', does: 'wave' })], [it('pixel_rabbit', 0.05, 0.0, { size: 1.15, with: { build: true } })]),
      shot: { x: 0, y: 0.38, zoom: 1.3 },
    },
    {
      text: 'Otros personajes se hacen en 3D: muchos [triángulos|triangles] juntos, como papel doblado. ¡Así está hecho el tuyo!',
      scene: lab([on('you', -0.5, 0.3, { look: 'right', does: 'surprise' })], [it('poly_head', 0.32, 0.05, { size: 1.05 })]),
      shot: { x: 0, y: 0.35, zoom: 1.25 },
    },
    {
      text: '¿Cómo se mueve? Son muchos [dibujos|drawings] seguidos. Muchas pantallas cambian sesenta veces cada segundo.',
      scene: lab([], [it('flip_strip', 0, 0.1, { size: 1.1 })]),
      shot: { x: 0, y: 0.4, zoom: 1 },
    },
    {
      text: 'Lo más importante es el [código|code]: instrucciones para la computadora, paso a paso.',
      scene: lab([on('castor', -0.66, 0.45, { look: 'right', does: 'talk' })], [it('code_cards', 0.12, 0.05)]),
      shot: { x: 0, y: 0.32, zoom: 1.2 },
    },
    {
      text: 'Este código dice: si alguien toca el [botón|button], el conejo salta. ¿Probamos?',
      scene: game([], [it('big_button', 0, 0.2)]),
      shot: { x: 0, y: 0.42, zoom: 1 },
    },
    {
      text: '¡Oh, no! El [conejo|rabbit] saltó… ¡y no baja! ¡Ya va entre las nubes!',
      scene: game([], [it('pixel_rabbit', 0, 0.05, { size: 0.95, y: 0.7, with: { act: 'fly' } })]),
      shot: { x: 0, y: 0.6, zoom: 1.2 },
    },
    {
      text: 'La computadora solo hace lo que dice el [código|code]. Y a este le faltaba una tarjeta: bajar.',
      scene: lab([on('castor', -0.7, 0.5, { size: 0.9, look: 'right', does: 'think' })], [it('code_cards', 0.08, 0.0, { size: 0.95, with: { hole: true, bug: true } })]),
      shot: { x: 0.02, y: 0.32, zoom: 1.12 },
    },
    {
      text: 'A un error así se le dice bug: en inglés, [bicho|bug]. Quienes programan encuentran muchos, casi todos los días.',
      scene: lab([on('castor', -0.56, 0.2, { look: 'right', does: 'wave' })], [it('code_bug', 0.26, 0.2, { size: 1.15 })]),
      shot: { x: 0, y: 0.32, zoom: 1.35 },
    },
    {
      text: 'Lo buscas, lo arreglas y pruebas otra vez. ¡Mira el [juego|game]! Ahora el conejo salta… ¡y baja!',
      scene: game([], [it('code_cards', 0, -0.45, { y: 1.4, size: 0.62, with: { fix: true } }), it('cloud_run', 0, 0.05, { size: 1.05, y: 0.12 })], 'sparkles'),
      shot: { x: 0, y: 0.45, zoom: 1 },
    },
    {
      text: 'Un juego lo hace mucha gente: alguien escribe, alguien dibuja, alguien hace la [música|music] y alguien lo prueba.',
      scene: lab(
        [on('castor', -0.72, -0.1, { does: 'nod', size: 0.92 }), on('luna', -0.24, -0.1, { does: 'talk', size: 0.92 }), on('estela', 0.25, -0.1, { does: 'dance', size: 0.92 }), on('mimi', 0.72, -0.1, { does: 'cheer', size: 0.92 })],
        [it('code_screen', -0.74, 0.5, { size: 0.5 }), it('sketch_pad', -0.25, 0.5, { size: 0.4, with: { draw: 'jump' } }), it('guitar', 0.27, 0.45, { size: 0.62 }), it('pixel_lens', 0.74, 0.5, { size: 0.42 })], 'notes'),
    },
    {
      text: '¿Y tú? Inventa un personaje y tres [reglas|rules] con papel y lápiz: ¡ya tienes tu primer juego! Shimu también empezó con una idea.',
      scene: lab([on('you', -0.62, 0.3, { look: 'right', does: 'cheer' })], [it('sketch_pad', 0.02, -0.15, { size: 1.05, with: { draw: 'rules' } }), it('pixel_rabbit', 0.62, 0.5, { size: 0.72, with: { act: 'jump' } })], 'sparkles'),
      shot: { x: 0, y: 0.35, zoom: 1.15 },
    },
  ],
  quiz: [
    { ask: '¿De qué están hechas las imágenes de una pantalla?', right: 'De cuadritos de luz', wrong: ['De gotas de pintura', 'De granitos de arena'], page: 3 },
    { ask: '¿Qué es el código de un juego?', right: 'Instrucciones para la computadora', wrong: ['Un dibujo hecho con lápiz', 'La música del juego'], page: 8 },
    { ask: '¿Por qué el conejo se fue volando?', right: 'Faltaba la tarjeta de bajar', wrong: ['Porque le salieron alas', 'Porque el botón estaba roto'], page: 11 },
  ],
};
