/**
 * Mapas del tesoro: the places of Isla Shimu that clues name, where its treasures may lie, and every
 * sentence Capitán Brisa and the map say.
 *
 * All of it stands on the real island: each point can be dug and walked to, "between" is between,
 * and each way from a flag ends on free ground. Moving a prop, a path or a spot may break one:
 * tests/data/maps.test.ts builds the island and says which.
 */
import type { MapCatalog, MapClue, MapDir, Leg, Spot2 } from '../core/maps';
import type { NpcId } from '../core/types';
import { SHIMU } from './islands/shimu';

export const MAPS_ISLAND = 'shimu';
export const MAPS_HOST: NpcId = 'brisa';

export interface MapPlace extends Spot2 { id: string; es: string; en: string; /** Its prop (none for the pond). */ model?: string }

/** Places a clue can name: there is only one of each on the island (which is why no clue says "la palmera"). */
const place = (id: string, es: string, en: string, model?: string, nth = 0): MapPlace => {
  const at = model ? SHIMU.props.filter(p => p.model === model)[nth]! : SHIMU.ponds![0]!;
  return { id, es, en, x: at.x, z: at.z, ...(model ? { model } : {}) };
};
export const MAP_PLACES: MapPlace[] = [
  place('faro', 'el faro', 'the lighthouse', 'lighthouse'),
  place('fuente', 'la fuente', 'the fountain', 'fountain_star'),
  place('tablon', 'el tablón', 'the board', 'quest_board'),
  place('biblioteca', 'la biblioteca', 'the library', 'library_books'),
  place('taller', 'el taller', 'the workshop', 'workshop_castor'),
  place('observatorio', 'el observatorio', 'the observatory', 'observatory'),
  place('escuela', 'la escuela', 'the school', 'nest_school'),
  place('cafe', 'el café', 'the café', 'cafe_teapot'),
  place('boutique', 'la boutique', 'the clothes shop', 'boutique'),
  place('tiendita', 'la tiendita', 'the shop', 'market_stall'),
  place('globo', 'el globo', 'the balloon', 'balloon'),
  place('muelle', 'el muelle', 'the pier', 'pier'),
  place('cine', 'el cine', 'the movie screen', 'cinema_screen'),
  place('espantapajaros', 'el espantapájaros', 'the scarecrow', 'scarecrow_friend'),
  place('castillo', 'el castillo de arena', 'the sandcastle', 'sandcastle'),
  place('pelota', 'la pelota', 'the ball', 'beach_ball'),
  place('sombrilla_amarilla', 'la sombrilla amarilla', 'the yellow umbrella', 'parasol', 0),
  place('sombrilla_rosa', 'la sombrilla rosa', 'the pink umbrella', 'parasol', 1),
  place('letrero', 'el letrero', 'the sign', 'signpost'),
  place('caldero', 'el caldero', 'the cauldron', 'cauldron_big'),
  place('cabana', 'la cabaña de Mora', 'Mora\'s hut', 'witch_hut'),
  place('juegos', 'la mesa de juegos', 'the games table', 'games_table'),
  place('estanque', 'el estanque', 'the pond'),
];
const BY_ID = new Map(MAP_PLACES.map(p => [p.id, p]));
export const mapPlace = (id: string): MapPlace => BY_ID.get(id)!;

const at = (x: number, z: number): Spot2 => ({ x, z });
/** Next to a place: how far from its middle still counts, and a good spot there. */
const near = (id: string, r: number, x: number, z: number): MapCatalog['near'][number] => ({ place: id, x: mapPlace(id).x, z: mapPlace(id).z, r, at: at(x, z) });
const between = (a: string, b: string, x: number, z: number): MapCatalog['between'][number] => ({ a, b, at: at(x, z) });
const flag = (id: string, x: number, z: number, one: string, two: string): MapCatalog['flags'][number] => ({ place: id, x, z, one: one.split(' ').filter(Boolean), two: two.split(' ') });

export const MAPS: MapCatalog = {
  dig: ([
    [19.5, -18.5], [-7, -17], [1.5, -16], [-22, -14], [2, -11.5], [-6.5, -10.5], [-23, -9.5], [25, -7], [-25.5, -6], [-15, -5],
    [-10, -5], [9, -4.5], [26, -1], [-25.5, 2], [27.5, 3], [-2.5, 4.5], [-24, 7], [25, 7], [-9, 10], [22, 10],
    [3.5, 14], [-1.5, 14.5], [1.5, 18], [10.5, 19], [-3, 20.5], [14.5, 20.5], [-12.5, 21], [7, 21.5], [3, 23], [-13.5, -12.5],
    [1.5, -14.5], [17, -15], [5, -17.5], [8, -23], [-15.5, -22], [11.5, 21],
    [8.5, -1], [12.5, -0.5], [16, 13.5], [18.5, -0.5], [18.5, 16], [19, 2], [20.5, 14.5], [24.5, 1.5], [25, -4],
  ] as [number, number][]).map(([x, z]) => at(x, z)),
  near: [
    near('faro', 4.4, -2, -18.5), near('biblioteca', 4.2, -13.5, -11.5), near('taller', 4.2, 5.5, -12), near('observatorio', 4, 14, -13),
    near('escuela', 4.1, 22.5, -5), near('cafe', 4.1, -22.5, -4), near('boutique', 3.8, 6, 6.5),
    near('globo', 3.4, 25, 5.5), near('tablon', 2.6, 5.5, 2), near('espantapajaros', 2, -14.5, 2), near('castillo', 2.2, 2, 17.5),
    near('pelota', 2, -2, 20), near('sombrilla_amarilla', 2, -6.5, 19), near('sombrilla_rosa', 2, 8, 19.5), near('caldero', 2.8, -3.5, -18.5),
    near('cabana', 3.4, -10, -20.5), near('estanque', 4.6, 15.5, -7), near('juegos', 2.6, 9.5, -7.5), near('cine', 2.6, 12, 16),
  ],
  between: [
    between('faro', 'taller', 5, -17.5), between('faro', 'cabana', -4.5, -22.5), between('biblioteca', 'caldero', -7, -17), between('biblioteca', 'cafe', -15.5, -9),
    between('taller', 'caldero', 1.5, -16.5), between('taller', 'estanque', 13, -11.5), between('fuente', 'taller', 4.5, -8.5), between('tablon', 'juegos', 7.5, -4), between('escuela', 'juegos', 15.5, -7),
    between('escuela', 'boutique', 13.5, 0), between('boutique', 'letrero', 5.5, 6), between('letrero', 'castillo', 2.5, 12.5), between('letrero', 'sombrilla_rosa', 4.5, 12.5),
    between('castillo', 'pelota', 1.5, 18), between('pelota', 'sombrilla_rosa', 2, 19), between('castillo', 'muelle', 2, 20),
    between('sombrilla_amarilla', 'muelle', -3.5, 21), between('sombrilla_rosa', 'muelle', 3.5, 20.5),
  ],
  flags: [
    flag('biblioteca', -7.5, -12.5, '', 'S2E2 S2E3'),
    flag('faro', 0.5, -16, '', 'N2O3 S5E2 S5O3 N2O4 S4E2 S5O2 S5E3'),
    flag('cafe', -24.5, -3, 'N3 S3 O3 N4 S4 N5', 'N2E2 N2O2 S5E2 S3O2 O2N2 O3S3 S5O2 O2S2'),
    flag('escuela', 14, -2.5, '', 'N2O4 O4N2 N2O5 O5N3 O4N3 O5N2'),
    flag('tablon', 9.5, -2, 'N3', 'N2E3 N2O2 E3N3 O2N2 N2E4 E4N3 E3N2 E3N4'),
    flag('espantapajaros', -17, -2.5, '', 'S2O2 S2O3 S3O2 O2S2 O2S3 O3S2'),
    flag('globo', 21.5, 8.5, 'S3 E4 S5 E3 S4 E5', 'S2E2 S5O2 E5N3 E3S2 S2E3 S5O3 E4N2 E2S2'),
    flag('letrero', 1.5, 12, 'S5 S4 S6 S3', 'S2E2 S2O3 S2E3 S3O3'),
    flag('pelota', -1, 17, 'E3', 'N2E3 S3E3 S4O2 E3N4 N3E4 S5O3 E3N2 N4E3'),
    flag('sombrilla_rosa', 11, 20.5, 'S3 E3 O3 E4', 'S2E2 S2O2 E4N2 E2S2 O2S2 S2O3 O2S3 S3O4'),
    flag('sombrilla_amarilla', -6, 23, 'E3 O3 O4', 'N2O2 E3N2 O5N2 O2N2'),
  ],
  grid: ([
    ['A2', -22, -14], ['A3', -25, -5], ['A3', -23.5, -7], ['A4', -25, 4.5], ['A4', -23.5, 6.5], ['A5', -22.5, 12], ['B1', -15.5, -22], ['B2', -13.5, -12.5], ['B2', -14.5, -11.5], ['B3', -15, -5], ['B3', -11.5, -5],
    ['B4', -15, 2], ['B5', -12, 16.5], ['C1', -5.5, -25.5], ['C2', -6.5, -17], ['C2', -1.5, -11.5], ['C3', -1.5, -8], ['C4', -2.5, 5],
    ['C6', -4, 23], ['D1', 8, -24], ['D2', 5, -17.5], ['D2', 1.5, -14.5], ['D3', 6.5, -4.5], ['D3', 8.5, -4.5], ['D4', 5.5, 6], ['D4', 3, 6.5], ['D6', 5, 23], ['D6', 7.5, 23],
    ['E2', 17.5, -15], ['E3', 14, -4], ['E6', 13, 22], ['F2', 23, -13.5],
    ['F3', 25, -5], ['F3', 25, -7.5], ['F4', 26.5, 3], ['F5', 22, 12],
  ] as [string, number, number][]).map(([cell, x, z]) => ({ cell, at: at(x, z) })),
};

// ───────────────────────────── the clues, in words ─────────────────────────────

export const DIR_ES: Record<MapDir, string> = { N: 'norte', S: 'sur', E: 'este', O: 'oeste' };
export const DIR_EN: Record<MapDir, string> = { N: 'north', S: 'south', E: 'east', O: 'west' };
/** The same way on the screen, for a clue said in a simpler way. */
const SIDE: Record<MapDir, string> = { N: 'hacia arriba', S: 'hacia abajo', E: 'a la derecha', O: 'a la izquierda' };

const a = (name: string): string => `a ${name}`.replace(/^a el /, 'al ');
const cap = (s: string): string => s[0]!.toUpperCase() + s.slice(1);
const then = (legs: Leg[], say: (l: Leg) => string): string => legs.map(say).join(' y ');

/** What the captain reads on the map (`en` when the clue comes in English; then `es` says the same). */
export function clueText(c: MapClue): { es: string; en?: string } {
  switch (c.kind) {
    case 'x': return { es: c.me ? 'Tú estás aquí. ¡Camina hasta la X y cava!' : 'Busca la X. ¿Qué cosas hay cerca?' };
    case 'near': return { es: `Cava junto ${a(mapPlace(c.place).es)}.` };
    case 'between': return { es: `Cava entre ${mapPlace(c.a).es} y ${mapPlace(c.b).es}.` };
    case 'grid': return { es: `El tesoro está en ${c.cell}.` };
    case 'steps': {
      const [p, q] = c.legs;
      if (c.place) return { es: `Ve ${a(mapPlace(c.place).es)}. Desde el banderín, camina ${p!.n} pasos al ${DIR_ES[p!.dir]}${q ? ` y ${q.n} al ${DIR_ES[q.dir]}` : ''}.` };
      const es = `Ve al banderín. Camina ${then(c.legs, l => `${l.n} pasos al ${DIR_ES[l.dir]}`)}.`;
      return c.english ? { es, en: `Go to the flag. Walk ${p!.n} steps ${DIR_EN[p!.dir]}.${q ? ` Then walk ${q.n} steps ${DIR_EN[q.dir]}.` : ''}` } : { es };
    }
  }
}

/** A few words of it, for the ribbon over the island. */
export function clueShort(c: MapClue): string {
  switch (c.kind) {
    case 'x': return 'Busca la X';
    case 'near': return `Junto ${a(mapPlace(c.place).es)}`;
    case 'between': return `Entre ${mapPlace(c.a).es} y ${mapPlace(c.b).es}`;
    case 'grid': return `Cuadro ${c.cell}`;
    case 'steps': return c.english ? cap(c.legs.map(l => `${l.n} ${DIR_EN[l.dir]}`).join(', ')) : `${c.place ? `${cap(mapPlace(c.place).es.replace(/^\S+ /, ''))}: ` : ''}${then(c.legs, l => `${l.n} al ${DIR_ES[l.dir]}`)}`;
  }
}

/** The same clue said in a simpler way, after a few wrong holes. */
export function clueHelp(c: MapClue): string {
  switch (c.kind) {
    case 'x': return 'En el mapa ya sales tú. Camina hacia la X.';
    case 'near': return `Busca ${mapPlace(c.place).es} en el mapa. Cava a su lado.`;
    case 'between': return `Busca ${mapPlace(c.a).es} y ${mapPlace(c.b).es}. Cava en medio.`;
    case 'grid': return `Busca la columna ${c.cell[0]} y la fila ${c.cell[1]}. ¡Ahí se juntan!`;
    case 'steps': return `Regresa al banderín. Da ${then(c.legs, l => `${l.n} pasos ${SIDE[l.dir]}`)}.`;
  }
}

/** Every clue that can be dealt, once each. */
export function allClues(): MapClue[] {
  const steps = (ways: readonly string[], more: { english: boolean; place?: string }): MapClue[] =>
    [...new Set(ways)].map(way => ({ kind: 'steps', legs: [...way.matchAll(/(\w)(\d)/g)].map(m => ({ dir: m[1] as MapDir, n: Number(m[2]) })), ...more }));
  return [
    { kind: 'x', me: true }, { kind: 'x', me: false },
    ...MAPS.near.map((n): MapClue => ({ kind: 'near', place: n.place })),
    ...MAPS.between.map((b): MapClue => ({ kind: 'between', a: b.a, b: b.b })),
    ...steps(MAPS.flags.flatMap(f => f.one), { english: false }),
    ...steps(MAPS.flags.flatMap(f => f.two), { english: false }),
    ...steps(MAPS.flags.flatMap(f => f.two), { english: true }),
    ...MAPS.flags.flatMap(f => steps(f.two, { english: false, place: f.place })),
    ...[...new Set(MAPS.grid.map(g => g.cell))].map((cell): MapClue => ({ kind: 'grid', cell })),
  ];
}

// ───────────────────────────── what else is said ─────────────────────────────

/** The captain, at his table (one line, by how far the player has come). */
export const MAPS_HELLO = {
  first: '¡Ahoy! Encontré unos mapas viejos en mi globo. ¿Me ayudas a buscar los tesoros?',
  next: ['¡Viento a favor! Este mapa sigue cerrado con su sello.', '¡Ahoy! El siguiente mapa ya quiere abrirse.', 'Traje la pala y la brújula. ¿Vamos por otro tesoro?'],
  done: '¡Encontraste los diez tesoros! Pero el viento siempre me trae otro mapa…',
};
/** Digging: at the flag, with something silly, and with the chest. */
export const MAPS_SAY = { flag: '¡Aquí empieza!', chest: '¡Encontraste el tesoro!', stars: '¡Sigue las estrellas!' };

/** What comes out of a wrong hole (models in src/engine/models/props/maps.ts). */
export const SILLY_FINDS: { model: string; es: string; en: string }[] = [
  { model: 'maps_sock', es: '¡Un calcetín!', en: 'a sock' },
  { model: 'maps_worm', es: '¡Una lombriz dormida!', en: 'a worm' },
  { model: 'maps_spoon', es: '¡Una cuchara!', en: 'a spoon' },
  { model: 'maps_boot', es: '¡Una bota vieja!', en: 'a boot' },
  { model: 'maps_duck', es: '¡Un patito de hule!', en: 'a rubber duck' },
  { model: 'maps_brush', es: '¡Un cepillo de dientes!', en: 'a toothbrush' },
  { model: 'maps_clock', es: '¡Un reloj despertador!', en: 'a clock' },
  { model: 'maps_cookie', es: '¡Una galleta mordida!', en: 'a cookie' },
  { model: 'maps_glasses', es: '¡Unos lentes!', en: 'glasses' },
  { model: 'maps_teapot', es: '¡Una tetera!', en: 'a teapot' },
];

/** How near a wrong hole was. */
export const HEAT_WORDS = {
  cold: { en: 'Cold', es: 'Frío' },
  warm: { en: 'Warm', es: 'Tibio' },
  hot: { en: 'Hot', es: '¡Caliente!' },
} as const;
