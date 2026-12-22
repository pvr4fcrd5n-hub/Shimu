/** The silver of the Moon Mirror: its ring, feet, medallions and carved moons. Only shapes, so the casita's mirror (models/furniture/library.ts) can share them without the books. */
import * as THREE from 'three';
import type { Geo, V3 } from '../../kit/geo';
import { TAU } from '../../kit/math';
import { lighten, shade, type ColorLike } from '../../kit/palette';

/** Middle of the glass, its half width and half height, and how far out the ring runs. */
export const CY = 0.76, RX = 0.35, RY = 0.49, RIM = 0.055;
const DARK = '#A19FCB', LIGHT = '#FBFBFF';
const oval = (a: number, k = 0): [number, number] => [Math.cos(a) * (RX + k), CY + Math.sin(a) * (RY + k)];
const silver = (c?: ColorLike): { y: [ColorLike, ColorLike] } => c ? { y: [shade(c, 0.14), lighten(c, 0.62)] } : { y: ['#B4B3DA', '#F4F4FF'] };

export function frame(g: Geo, c?: ColorLike): void {
  const metal = silver(c);
  const path = (k: number, z: number, n = 40): V3[] => Array.from({ length: n }, (_, i): V3 => { const [x, y] = oval((i / n) * TAU, k); return [x, y, z]; });
  // the ring, with a bright inner lip and a string of beads
  g.tube(path(RIM, 0), 0.05, { c: metal }, 72, 10, true);
  g.tube(path(0.01, 0.03), 0.014, { c: LIGHT }, 64, 6, true);
  for (let i = 0; i < 40; i++) { const [x, y] = oval(((i + 0.5) / 40) * TAU, RIM + 0.052); g.ball(0.0125, { at: [x, y, 0.012], c: LIGHT }, 6); }
  // a back, so the glass has something behind it
  g.ball(1, { at: [0, CY, -0.02], s: [RX + 0.05, RY + 0.05, 0.02], c: DARK }, 30);
  // curls of leaves at the shoulders and at the hips
  for (const s of [-1, 1]) for (const [a, d, k] of [[0.95, 1, 1], [-0.95, -1, 0.9]] as const) {
    const [x, y] = oval(a, RIM + 0.03);
    for (const [u, l] of [[0.2, 0.13], [0.75, 0.16], [1.3, 0.12]] as const) { const A = a + d * (u - 0.75) * 0.9; g.blade([[s * x, y, 0.01], [s * (x + Math.cos(A) * l * 0.6 * k), y + Math.sin(A) * l * 0.6 * k, 0.03], [s * (x + Math.cos(A + d * 0.5) * l * k), y + Math.sin(A + d * 0.5) * l * k, 0.02]], t => 0.036 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.2)), 0.016, { c: metal }, 8, [0, 0, 1]); }
  }
  // two curved feet and a bar between them
  for (const s of [-1, 1]) {
    g.taper([[s * 0.2, 0.33, -0.01], [s * 0.27, 0.2, 0.0], [s * 0.25, 0.09, 0.03], [s * 0.36, 0.035, 0.07]], t => 0.045 - t * 0.012, { c: metal }, 14, 9);
    g.ball(1, { at: [s * 0.37, 0.032, 0.075], s: [0.05, 0.034, 0.05], c: metal }, 12);
    g.taper([[s * 0.25, 0.12, 0], [s * 0.28, 0.07, -0.08], [s * 0.3, 0.02, -0.15]], () => 0.026, { c: DARK }, 8, 7);
  }
  g.taper([[-0.25, 0.12, 0.02], [0, 0.17, 0.03], [0.25, 0.12, 0.02]], t => 0.02 + 0.012 * Math.sin(t * Math.PI), { c: metal }, 12, 8);
}

/** Where the moons are: two look at each other; then the third over them; then all in a ring. */
const places = (n: number): number[] => n <= 2 ? [Math.PI, 0] : n === 3 ? [Math.PI, 0, Math.PI / 2] : Array.from({ length: n }, (_, i) => Math.PI / 2 + (i / n) * TAU);

/** A slim old moon, open to the right. */
function slim(r: number): THREE.Shape {
  const s = new THREE.Shape(), k = 0.32, q = 0.8, x = (1 + k * k - q * q) / (2 * k), y = Math.sqrt(1 - x * x), a = Math.atan2(y, x), b = Math.atan2(y, x - k);
  s.absarc(0, 0, r, a, TAU - a, false);
  s.absarc(k * r, 0, q * r, -b, b, true);
  return s;
}
const sizeOf = (n: number, last: boolean): number => n <= 2 ? 0.092 : n === 3 ? (last ? 0.07 : 0.09) : 0.076;
/** The night-blue medallions where the moons are carved. */
export function plates(g: Geo, n: number, c?: ColorLike): void {
  const all = places(n), metal = silver(c);
  all.forEach((a, i) => {
    const r = sizeOf(n, i === all.length - 1), [x, y] = oval(a, RIM);
    g.extrude(new THREE.Shape().absarc(0, 0, r * 1.26, 0, TAU, false), 0.02, { at: [x, y, 0.058], c: { y: ['#4B47A0', '#7A72CE'] } }, 0.006, 22);
    g.add(new THREE.TorusGeometry(r * 1.28, 0.0125, 7, 28), { at: [x, y, 0.066], c: metal });
  });
  if (n === 2) g.star(0.058, 0.022, { at: [0, CY + RY + RIM, 0.055], c: '#F0C35E' });
}

/** The moons themselves; `half`: the last one is only half carved; `foxes`: two little prints under the ring. */
export function moons(g: Geo, n: number, o: { half?: boolean; foxes?: boolean } = {}): void {
  const all = places(n);
  all.forEach((a, i) => {
    const last = i === all.length - 1, r = sizeOf(n, last), [x, y] = oval(a, RIM), half = last && !!o.half;
    // each one looks at the middle of the glass
    const turn = Math.atan2(CY - y, -x), gold = { y: ['#D08E2C', '#F0C868'] as [string, string] };
    if (!half) g.extrude(slim(r), 0.024, { at: [x, y, 0.078], rot: [0, 0, turn], c: gold, glow: 0.3 }, 0.005, 22);
    else for (let k = 0; k < 9; k++) { const b = 0.75 + (k / 8) * (TAU - 1.5); g.ball(0.0095, { at: [x + Math.cos(turn + b) * r, y + Math.sin(turn + b) * r, 0.074], c: '#F0C868', glow: 0.4 }, 6); }
  });
  if (o.foxes) for (const s of [-1, 1]) { const x = s * 0.045, y = CY - RY - RIM, z = 0.062; g.ball(1, { at: [x, y - 0.012, z], s: [0.02, 0.017, 0.007], c: '#F0C868', glow: 0.4 }, 10); for (const [dx, dy] of [[-0.02, 0.012], [-0.007, 0.022], [0.007, 0.022], [0.02, 0.012]] as const) g.ball(1, { at: [x + dx, y + dy, z], s: [0.0075, 0.0095, 0.006], c: '#F0C868', glow: 0.4 }, 8); }
}
