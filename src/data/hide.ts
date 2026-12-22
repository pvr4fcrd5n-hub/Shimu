/**
 * Escondidas: where the friends hide on Isla Shimu, and what each one says when found.
 *
 * Every place is hand-made around something that really stands there (src/data/islands/shimu.ts), and
 * its hint says exactly what one sees. The camera looks from the south and from above (about 39°):
 *  - "behind" is north of the thing (a smaller z), and a thing `h` tall hides about 1.2 `h` of ground;
 *  - right behind a tree its crown hides everything, so the friend stands to one side of the trunk;
 *  - some part of the friend always shows (tools/scenarios/hide-places.mjs takes the pictures).
 * Moving a prop named here means moving its hiding place too (tests/data/hide.test.ts).
 */
import type { HidingPlace, PlaceWord } from '../core/hide';
import type { NpcId } from '../core/types';

export interface HidePlace extends HidingPlace {
  at: { x: number; z: number };
  /** Heading of the hidden friend (radians; 0 looks at the camera). */
  face: number;
  /** Feet this much over the ground (a bench, a rock)… */
  up?: number;
  /** …or at this height (a boat on the sea). */
  y?: number;
  sit?: boolean;
  /** What they hide in moves up and down a little (the balloon's basket). */
  bob?: boolean;
  /** They lean out this far to one side (+ east) every time they giggle. */
  peek?: number;
  /** Simple English, at most 8 words, and the same in Spanish. */
  en: string;
  es: string;
  /** What flies when the friend wiggles. */
  fx: 'leaves' | 'sand' | 'splash' | 'dust';
  /** Id of the prop that shakes with them. */
  prop?: string;
}

/** The island where it is played, and who waits at the base. */
export const HIDE_ISLAND = 'shimu';
export const HIDE_HOST: NpcId = 'robin';
/** Where Miss Robin waits during the game, where the player counts, and where the party is. */
export const HIDE_BASE = { host: { x: 21.15, z: 0.75, face: -0.35 }, player: { x: 20.0, z: 1.6 }, party: { x: 19.3, z: 2.6 } };

const place = (id: string, near: 1 | 2 | 3, word: PlaceWord, x: number, z: number, face: number, en: string, es: string, more: Partial<HidePlace> = {}): HidePlace =>
  ({ id, near, word, at: { x, z }, face, en, es, fx: 'leaves', ...more });

export const HIDE_PLACES: HidePlace[] = [
  // ── 1: close to the base, a lot showing ──
  place('crates', 1, 'behind', 15.9, 3.5, 0.2, 'Look behind the wooden boxes.', 'Mira detrás de las cajas de madera.', { fx: 'dust', prop: 'hide_crates' }),
  place('balloon', 1, 'in', 22.5, 4.3, 0, 'Look in the balloon basket.', 'Mira adentro de la canasta del globo.', { fx: 'dust', up: 0.6, bob: true }),
  place('pond', 1, 'next to', 13.5, -10.3, 0.3, 'Look next to the pond.', 'Mira junto al estanque.'),
  place('stall', 1, 'in front of', 12.3, 7.05, 0.2, 'Look in front of the market stall.', 'Mira enfrente del puesto del mercado.', { fx: 'dust' }),
  place('tree_balloon', 1, 'behind', 19.82, 9.4, -0.3, 'Look behind the tree near the balloon.', 'Mira detrás del árbol cerca del globo.', { peek: 0.35, prop: 'hide_tree_1' }),
  place('apple', 1, 'under', 11.4, -4.9, 0.2, 'Look under the apple tree.', 'Mira debajo del manzano.', { prop: 'tree_7' }),
  // ── 2: the plaza, the big beach and the north ──
  place('bench', 2, 'on', 3.81, -4.2, -0.3, 'Look on the pink bench.', 'Mira arriba de la banca rosa.', { fx: 'dust', up: 0.36, sit: true }),
  place('fountain', 2, 'in', -1.1, -2.5, 0.1, 'Look in the fountain.', 'Mira adentro de la fuente.', { fx: 'splash', up: 0.14 }),
  place('pots', 2, 'between', 0, 3.05, 0, 'Look between the two flower pots.', 'Mira entre las dos macetas.', { sit: true }),
  place('tree_beach', 2, 'behind', -1.45, 9.35, -0.3, 'Look behind the tree near the beach.', 'Mira detrás del árbol cerca de la playa.', { peek: 0.35, prop: 'hide_tree_3' }),
  place('cinema', 2, 'in front of', 10.6, 16.0, 0, 'Look in front of the movie screen.', 'Mira enfrente de la pantalla del cine.', { fx: 'sand' }),
  place('sandcastle', 2, 'in front of', 3.15, 17.85, 0.2, 'Look in front of the sandcastle.', 'Mira enfrente del castillo de arena.', { fx: 'sand', sit: true }),
  place('log', 2, 'on', 5.62, -14.68, 0.2, 'Look on the log.', 'Mira arriba del tronco.', { up: 0.44 }),
  place('umbrella', 2, 'under', -6.45, 17.75, 0.2, 'Look under the yellow beach umbrella.', 'Mira debajo de la sombrilla amarilla.', { fx: 'sand', sit: true }),
  // ── 3: across the island, little showing ──
  place('pink_tree', 3, 'behind', -9.05, -6.95, 0.3, 'Look behind the pink tree.', 'Mira detrás del árbol rosa.', { peek: -0.35, prop: 'hide_tree_4' }),
  place('boat', 3, 'in', 2.15, 25.6, -0.6, 'Look in the little boat.', 'Mira adentro del barquito.', { fx: 'splash', y: 0.03, sit: true }),
  place('scarecrow', 3, 'next to', -15.2, 0.95, 0.3, 'Look next to the scarecrow.', 'Mira junto al espantapájaros.'),
  place('apple_trees', 3, 'between', -16.75, -13.6, 0, 'Look between the apple trees.', 'Mira entre los manzanos.'),
  place('rock', 3, 'on', -13.6, 18.0, 0.3, 'Look on the big rock.', 'Mira arriba de la piedra grande.', { fx: 'sand', up: 0.95, sit: true }),
  place('cauldron', 3, 'behind', -4.7, -21.4, 0, 'Look behind the big cauldron.', 'Mira detrás del caldero grande.', { fx: 'dust' }),
  place('cafe', 3, 'under', -22.5, 0, 0.1, 'Look under the café umbrella.', 'Mira debajo de la sombrilla del café.', { fx: 'dust' }),
];

/** Said on being found: short, in each friend's own way, and never telling the player's gender. */
export const HIDE_LINES: Record<NpcId, string[]> = {
  mimi: ['¡Zum, zum! ¡Qué ojos tan rápidos!', '¡Me ganó la risa! Las alas me hacían cosquillas.', '¡Zum! ¡Y eso que no me moví ni tantito!'],
  tula: ['Mmm… ya casi me dormía aquí.', 'Mmm… me escondí despacito, pero me encontraste.', '¡Oh! Iba a meterme en mi caparazón.'],
  castor: ['¡Manos a la obra… a buscar a los demás!', '¡Fue mi cola! Siempre se me sale la cola.', '¡Medí mal el escondite! Me faltó un pedacito.'],
  luna: ['¡Dato curioso: me escondí con todo y branquias!', 'Mi cálculo decía que tardarías más. ¡Bravo!', '¡Descubrimiento del día: tú me descubriste!'],
  coco: ['¡Ay, mi cielo, qué buena vista tienes!', '¡Corazón, casi me quedo a tomar la siesta!', 'Mi cielo, olía a pan y por eso me hallaste.'],
  tito: ['¡Rayos y brillitos! ¡Me cachaste!', '¡Yo era una piedra! ¿A poco no parecía piedra?', '¡Fueron mis orejas! ¡Nunca me hacen caso!'],
  brisa: ['¡Viento a favor! ¡Llegaste volando!', '¡Tierra a la vista! Digo… ¡amistad a la vista!', '¡Me delató el pico! No cabe en ningún lado.'],
  mora: ['¡Blup, blup! ¡Mi hechizo de invisible falló!', '¡Abracada… ay! ¡Ya me viste!', '¡Magia pura! ¿Cómo supiste que estaba aquí?'],
};

/** Who can hide: everybody with something to say, who is on the island. */
export const HIDERS = Object.keys(HIDE_LINES);

/** The place words in Spanish, as the hints say them. */
export const PLACE_ES: Record<PlaceWord, string> = {
  behind: 'detrás de', under: 'debajo de', 'next to': 'junto a', between: 'entre', 'in front of': 'enfrente de', on: 'arriba de', in: 'adentro de',
};
