/** What only the film about making games has: its workshop, the game itself and the rabbit made of squares. Drawn in src/engine/library/films/play.ts. */
import { p, type PropDef } from '../propDef';

export type PlaySetId = 'gamelab' | 'pixeland';

export const PLAY_DEFS = {
  sketch_pad: p('sketch_pad', 'cuaderno de dibujo', 'sketch pad and paper', 1.3, 'calm'), // { draw: 'idea' | 'jump' | 'rules' }
  pixel_lens: p('pixel_lens', 'pantalla', 'screen', 1.35, 'calm'), // { lens }
  rgb_lights: p('rgb_lights', 'luz roja, verde y azul', 'red, green and blue lights', 1.4),
  pixel_rabbit: p('pixel_rabbit', 'Cuadritos, el conejo', 'rabbit', 1.05), // { pose: 'stand' | 'crouch' | 'jump' | 'fall' | 'run', act: 'jump' | 'fly', build }
  poly_head: p('poly_head', 'cabeza de triángulos', 'head made of triangles', 1.25, 'calm'),
  flip_strip: p('flip_strip', 'dibujos seguidos', 'drawings in a row', 1.4),
  code_cards: p('code_cards', 'código', 'code', 1.45, 'calm'), // { hole, bug, fix }
  big_button: p('big_button', 'botón', 'button', 1.4),
  code_bug: p('code_bug', 'bicho', 'bug', 1.1),
  cloud_run: p('cloud_run', 'el juego', 'game', 1.5, 'calm'),
  code_screen: p('code_screen', 'computadora', 'computer', 0.8),
} satisfies Record<string, PropDef>;
