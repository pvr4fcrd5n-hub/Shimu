/** What only the films about living things and us have: their places, their things and who has a face. Drawn in src/engine/library/films/life.ts. */
import { p, type PropDef } from '../propDef';

export type LifeSetId = 'bloom' | 'hive' | 'patio' | 'prairie' | 'oyamel' | 'cacaotal' | 'ancient' | 'cocina' | 'insides' | 'vessel' | 'reciclaje';
export type LifeCutoutId = never;

export const LIFE_DEFS = {
  // ── Las abejas y las flores ──
  film_bee: p('film_bee', 'abeja', 'bee', 1.1),
  squash_flower: p('squash_flower', 'flor de calabaza', 'squash flower', 1.7, 'calm'),
  bee_dance: p('bee_dance', 'baile de la abeja', 'bee dance', 1.4, 'calm'),
  bee_map: p('bee_map', 'camino a las flores', 'the way to the flowers', 1.15),
  honeycomb: p('honeycomb', 'panal', 'honeycomb', 1.35),
  flower_pot: p('flower_pot', 'maceta', 'flower pot', 1.05),
  // ── El gran viaje de la mariposa monarca ──
  milkweed: p('milkweed', 'algodoncillo', 'milkweed plant', 1.5, 'calm'),
  monarch: p('monarch', 'mariposa monarca', 'monarch butterfly', 0.95),
  monarch_flock: p('monarch_flock', 'mariposas', 'monarch butterflies', 1.4),
  monarch_map: p('monarch_map', 'mapa', 'map of the trip', 1.6, 'calm'),
  oyamel_tree: p('oyamel_tree', 'oyamel', 'fir tree', 1.45, 'calm'),
  ofrenda: p('ofrenda', 'ofrenda', 'ofrenda', 1.2),
  // ── Del cacao al chocolate ──
  cacao_tree: p('cacao_tree', 'árbol de cacao', 'cacao tree', 1.45, 'calm'),
  cacao_pod: p('cacao_pod', 'mazorca de cacao', 'cacao pod', 1.15),
  cacao_pour: p('cacao_pour', 'vasos con cacao', 'cups of cacao', 1.25),
  cacao_spices: p('cacao_spices', 'cacao con maíz y chile', 'cacao with corn and chili', 1.15),
  cacao_market: p('cacao_market', 'mercado', 'market', 1.35),
  cacao_box: p('cacao_box', 'caja de semillas', 'box of seeds', 1.15),
  cacao_petate: p('cacao_petate', 'petate con semillas', 'seeds on a mat', 1.15),
  comal: p('comal', 'comal', 'griddle', 1.2),
  metate: p('metate', 'metate', 'grinding stone', 1.25),
  chocolate_tablets: p('chocolate_tablets', 'tablillas de chocolate', 'chocolate', 1.1),
  molinillo: p('molinillo', 'molinillo', 'chocolate whisk', 1.1),
  clay_mug: p('clay_mug', 'taza de chocolate', 'cup of chocolate', 0.95),
  // ── Tu corazón nunca descansa ──
  heart_pump: p('heart_pump', 'corazón', 'heart', 1.35, 'calm'),
  fist: p('fist', 'puño', 'fist', 1.35),
  body_map: p('body_map', 'cuerpo', 'body', 1.6),
  red_cell: p('red_cell', 'glóbulo rojo', 'red blood cell', 1),
  muscle: p('muscle', 'músculo', 'muscle', 1.15),
  pulse: p('pulse', 'pulso', 'pulse', 1.35),
  // ── La segunda vida de una botella ──
  pet_bottle: p('pet_bottle', 'botella', 'bottle', 1.05),
  bins: p('bins', 'botes de basura', 'recycling bins', 1.25),
  sort_belt: p('sort_belt', 'banda', 'conveyor belt', 1.25),
  washer: p('washer', 'lavadora', 'washing machine', 1.3),
  bottle_mill: p('bottle_mill', 'molino', 'mill', 1.4),
  thread_maker: p('thread_maker', 'máquina de hilos', 'thread machine', 1.35),
  flask: p('flask', 'botella para rellenar', 'refillable bottle', 1.15),
  three_steps: p('three_steps', 'reduce, reutiliza, recicla', 'reduce, reuse, recycle', 1.2),
} satisfies Record<string, PropDef>;
