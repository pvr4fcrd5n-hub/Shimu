/** The parts of lib.mjs that the tests use. */
export interface HeardWord { w: string; s: number; e: number }
export function asSaid(want: string[], heard: HeardWord[]): HeardWord[];
export function edgesByPauses(chars: number[], pauses: [number, number][], from: number, to: number): number[] | null;
