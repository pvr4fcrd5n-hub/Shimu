/**
 * The world of the Cuentos de Lunaria, in paper: the attic with the Moon Mirror, the violet land where the
 * rivers run up, the forest that whispers, the bridge of mist, the tower of jars… and who lives there.
 * ./kit.ts has the tools and materials, ./sets.ts the places, ./props.ts the things, ./mirror.ts the Moon Mirror, ./people.ts who has a
 * face. ../paper.ts puts them next to the rest of the library's.
 */
import type { PaperThing, PropPainter } from '../paperKit';
import { moonMirror } from './mirror';
import { LUNARIA_PROPS as THINGS } from './props';

export { CLOUDED, CRYSTAL } from './kit';
export { LUNARIA_CUTOUTS } from './people';
export { LUNARIA_SETS } from './sets';

export const LUNARIA_PROPS: Record<string, PropPainter | PaperThing> = { ...THINGS, moon_mirror: moonMirror };
