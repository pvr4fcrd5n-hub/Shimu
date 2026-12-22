/**
 * Where a runaway book of the Biblioteca Mágica can be on Isla Shimu: a place with a name (what Tula
 * says) and the spots it hops to there, the first one where it waits. Each place is one for the day.
 */
import { seedFrom } from '../../core/util/rng';

export interface Perch { near: string; at: { x: number; z: number }[] }

export const PERCHES: Perch[] = [
  { near: 'la Huerta de frutas', at: [{ x: -16.4, z: -8.6 }, { x: -19.4, z: -4.4 }, { x: -14.4, z: -5.2 }] },
  { near: 'el Huerto', at: [{ x: -14.6, z: 3.4 }, { x: -16.4, z: 7.6 }, { x: -13.4, z: 10.6 }] },
  { near: 'la playa', at: [{ x: -4.6, z: 16.8 }, { x: 2.8, z: 19.4 }, { x: 8.6, z: 17.2 }] },
  { near: 'la escuela El Nido', at: [{ x: 16.0, z: -4.6 }, { x: 20.4, z: 1.6 }, { x: 17.2, z: 0.4 }] },
  { near: 'el Observatorio', at: [{ x: 18.6, z: -13.4 }, { x: 11.4, z: -11.6 }, { x: 19.4, z: -15.4 }] },
  { near: 'el rincón de Mora', at: [{ x: -9.4, z: -17.6 }, { x: -5.6, z: -18.2 }, { x: -7.2, z: -14.8 }] },
  { near: 'la plaza', at: [{ x: 6.0, z: -5.4 }, { x: 8.0, z: 0.4 }, { x: 3.6, z: 6.2 }] },
];

/** Where the book `id` waits on `day`. */
export const perchOf = (id: string, day: string): Perch => PERCHES[seedFrom('runaway', id, day) % PERCHES.length];
