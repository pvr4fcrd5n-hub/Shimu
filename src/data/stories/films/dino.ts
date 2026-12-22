/** What only the film about the dinosaurs has: their valley, the dig where their bones are found, and all of them. Drawn in src/engine/library/films/dino*.ts. */
import { p, type PropDef } from '../propDef';

/** `cretaceous`: day = green and warm, sunset = the days of dust (a pale Sun), night = the cold ones, blue-grey. `dig`: the desert of Coahuila. */
export type DinoSetId = 'cretaceous' | 'dig';

export const DINO_DEFS = {
  // all of them look to the right; `flip` = to the left
  long_neck: p('long_neck', 'cuello largo', 'dinosaur', 1, 'calm'), // { up: 0 (stretched out) … 1, sky, flip }
  crest_dino: p('crest_dino', 'dinosaurio con cresta', 'dinosaur', 1, 'calm'), // { call, sky, flip }
  feather_dino: p('feather_dino', 'dinosaurio con plumas', 'dinosaur with feathers', 1, 'calm'), // { pose: 'stand' | 'run' | 'show', bird: 0 … 1, flip }
  dino_portrait: p('dino_portrait', 'retrato de un dinosaurio con plumas', 'picture of a dinosaur'),
  paper_bird: p('paper_bird', 'pájaro', 'bird', 1, 'calm'), // { fly, flip }
  hen: p('hen', 'gallina', 'hen'), // { flip }
  little_bus: p('little_bus', 'camión', 'buses'), // { row: three of them }
  turtle_paper: p('turtle_paper', 'tortuga', 'turtle'), // { flip }
  frog_paper: p('frog_paper', 'rana', 'frog'),
  burrow: p('burrow', 'madriguera', 'burrow'),
  tree_fern: p('tree_fern', 'helecho', 'fern', 1, 'calm'), // { droop: 0 … 1, low: without its trunk }
  new_flowers: p('new_flowers', 'flores', 'flowers', 1, 'calm'), // { grow: 0 … 1 }
  asteroid: p('asteroid', 'asteroide', 'asteroid'),
  impact_glow: p('impact_glow', 'luz', 'light'), // over `film_earth` at { lon: -89 }: same place, same size
  dust_veil: p('dust_veil', 'polvo', 'dust', 1, 'calm'), // { thick: 0 … 1 }
  footprints: p('footprints', 'huellas', 'footprints'),
  fossil_slab: p('fossil_slab', 'fósil', 'fossil', 1, 'calm'), // { shown: 0 … 1 }
  crater_map: p('crater_map', 'mapa de Yucatán', 'map of the edge of the crater', 1, 'calm'), // { ring: 0 … 1 }
} satisfies Record<string, PropDef>;
