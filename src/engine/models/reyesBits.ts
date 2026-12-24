/**
 * The small things of the Rosca de Reyes, sculpted once and used in three places: its game (world/reyes.ts), the pictures
 * on the buttons, and the three little porcelain dolls that go home as keepsakes (furniture).
 */
import * as THREE from 'three';
import type { RoscaTop } from '../../data/schema';
import { Geo, type V3 } from '../kit/geo';
import { lighten, shade } from '../kit/palette';
import { TAU, bead, lbox } from './props/common';

/** A soft tablet with enough corners along x to be bent over the bread. */
function slab(w: number, h: number, d: number, r: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d, 14, 4, 8), P = g.getAttribute('position'), N = g.getAttribute('normal'), I = [w / 2 - r, h / 2 - r, d / 2 - r], v = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i); q.set(Math.max(-I[0]!, Math.min(I[0]!, v.x)), Math.max(-I[1]!, Math.min(I[1]!, v.y)), Math.max(-I[2]!, Math.min(I[2]!, v.z)));
    v.sub(q).normalize(); N.setXYZ(i, v.x, v.y, v.z); q.addScaledVector(v, r); P.setXYZ(i, q.x, q.y, q.z);
  }
  return g;
}

/** A topping lying on the bread: its foot at the origin, about 0.2 across; along x it goes over the ring. */
export function toppingGeo(what: RoscaTop): Geo {
  const g = new Geo();
  const strip = (c: string): void => { // a strip of ate: a soft bar with sugar on it
    g.capsule(0.032, 0.13, { at: [0, 0.028, 0], rot: [0, 0, Math.PI / 2], s: [0.78, 1, 1.25], c: { fn: (_p, n) => n.y > 0 ? lighten(c, 0.12 * n.y) : shade(c, 0.16) } }, 10);
    for (let i = 0; i < 9; i++) bead(g, { at: [-0.078 + i * 0.0195, 0.052 + 0.002 * (i % 2), ((i * 7) % 5 - 2) * 0.009], s: 0.0065, c: '#FFFFFF', glow: 0.15 }, 4, 3);
  };
  if (what === 'cherry') {
    bead(g, { at: [0, 0.05, 0], s: [0.062, 0.056, 0.062], c: { y: ['#C2234A', '#F4557A'] } }, 14, 10);
    bead(g, { at: [-0.02, 0.0885, 0.026], rot: [0.5, 0, 0.35], s: [0.0125, 0.006, 0.0095], c: '#FFF3F6', glow: 0.4 }, 12, 8);
    g.tube([[0.004, 0.1, 0], [0.012, 0.13, -0.004], [0.034, 0.158, -0.012]], 0.0055, { c: '#7FA64E' }, 6, 5);
    g.blade([[0.03, 0.15, -0.01], [0.062, 0.166, -0.012], [0.094, 0.15, -0.014]], t => 0.019 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08)), 0.005, { c: { y: ['#6FA94A', '#A5D66C'] } }, 5);
  } else if (what === 'red') strip('#EE5168');
  else if (what === 'green') strip('#6CC46E');
  else if (what === 'orange') { // half a slice of candied orange, its rind and its segments
    g.cyl(0.088, 0.088, 0.026, { at: [0, 0.022, 0], c: { y: ['#E8822E', '#FFA94A'] } }, 22);
    g.cyl(0.076, 0.076, 0.004, { at: [0, 0.0365, 0], c: '#FFE3B0' }, 20);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; g.blade([[Math.sin(a) * 0.012, 0.0395, Math.cos(a) * 0.012], [Math.sin(a) * 0.042, 0.043, Math.cos(a) * 0.042], [Math.sin(a) * 0.07, 0.0395, Math.cos(a) * 0.07]], t => 0.004 + 0.022 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.78)), 0.006, { c: { y: ['#FF9A3C', '#FFC36B'] }, glow: 0.1 }, 4); }
  } else if (what === 'fig') { // half a candied fig, its seeds up
    bead(g, { at: [0, 0.03, 0], s: [0.072, 0.034, 0.058], c: { y: ['#5E3B78', '#8E5FA8'] } }, 14, 8);
    bead(g, { at: [0, 0.05, 0], s: [0.058, 0.018, 0.045], c: '#F7D9C4' }, 14, 6);
    bead(g, { at: [0, 0.058, 0], s: [0.041, 0.014, 0.03], c: '#E8607E' }, 12, 6);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.007 + i * 0.0027; bead(g, { at: [Math.sin(a) * r * 1.2, 0.0715 - r * 0.12, Math.cos(a) * r * 0.85], s: 0.0036, c: '#FFE9A8' }, 4, 3); }
    g.taper([[0.064, 0.036, 0], [0.085, 0.043, 0], [0.098, 0.052, 0]], t => 0.016 - t * 0.007, { c: '#7B5A8E' }, 4, 6);
  } else if (what === 'sugar' || what === 'pink') { // sugar paste: a wide band over the ring with its cut lines
    const c = what === 'sugar' ? '#FFF6E2' : '#FFB3CC';
    g.add(slab(0.21, 0.028, 0.108, 0.013), { at: [0, 0.016, 0], c: { y: [shade(c, 0.12), lighten(c, 0.1)] } });
    for (let i = -2; i <= 2; i++) g.capsule(0.0038, 0.08, { at: [i * 0.038, 0.0302, 0], rot: [Math.PI / 2, 0, 0.1 * i], c: shade(c, 0.13) }, 6);
  } else { // half a walnut
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { const x = -0.045 + i * 0.03; bead(g, { at: [x, 0.03 + 0.012 * Math.sin((i + 0.5) * 0.8), k * 0.021], rot: [0, k * 0.25, 0.2 * (i - 1.5)], s: [0.024, 0.024, 0.024], c: { y: ['#A8703F', '#E0AC74'] } }, 8, 6); }
    g.capsule(0.009, 0.1, { at: [0, 0.046, 0], rot: [0, 0, Math.PI / 2], c: '#C98F58' }, 6);
  }
  return g;
}

/** The three porcelain dolls: what each one wears. */
export const DOLLS = [
  { id: 'sol', wrap: '#FFD86B', trim: '#FF9F45', crown: '#FFC93C' },
  { id: 'luna', wrap: '#A9B8FF', trim: '#7C82E0', crown: '#E8ECFF' },
  { id: 'estrella', wrap: '#FFB0CB', trim: '#EE6F9C', crown: '#FFE07A' },
] as const;

/** A little porcelain doll wrapped in its blanket, standing: 0.3 tall, its foot at the origin. */
export function dollGeo(n: 0 | 1 | 2): Geo {
  const g = new Geo(), d = DOLLS[n]!, SKIN = '#FFE9DA';
  // the blanket: a plump bean, one end folded over the other
  g.turned([[0.0, 0.0], [0.05, 0.004], [0.078, 0.03], [0.086, 0.075], [0.076, 0.125], [0.05, 0.158]], { c: { y: [shade(d.wrap, 0.14), lighten(d.wrap, 0.16)] } }, 24, 5);
  g.taper([[-0.062, 0.142, 0.03], [-0.022, 0.112, 0.078], [0.034, 0.072, 0.083], [0.066, 0.034, 0.05]], t => 0.0085 + 0.004 * Math.sin(t * Math.PI), { c: d.trim }, 14, 7);
  // the head, with a curl, rosy cheeks and a sleepy smile
  bead(g, { at: [0, 0.198, 0], s: [0.069, 0.064, 0.063], c: { y: [shade(SKIN, 0.07), '#FFFFFF'] } }, 20, 14);
  for (const k of [-1, 1]) {
    g.tube(arc(k * 0.027, 0.199, 0.011, 0.0575, Math.PI * 0.1, Math.PI * 0.9, -1), 0.0033, { c: '#6A4A63' }, 8, 5);
    bead(g, { at: [k * 0.042, 0.182, 0.048], rot: [0, k * 0.72, 0], s: [0.012, 0.0085, 0.004], c: '#FF9DB6' }, 8, 5);
  }
  g.tube(arc(0, 0.186, 0.0105, 0.0625, Math.PI * 1.15, Math.PI * 1.85, 1), 0.003, { c: '#D9647F' }, 8, 5);
  g.tube([[0, 0.252, 0.03], [0.012, 0.247, 0.05], [0.004, 0.236, 0.06], [-0.006, 0.241, 0.0605]], 0.0052, { c: '#B9825A' }, 10, 5);
  // the crown: a band and five points, each with its pearl
  g.ring(0.041, 0.0065, { at: [0, 0.254, -0.004], rot: [-0.08, 0, 0], c: shade(d.crown, 0.12), glow: 0.12 }, 22, 6);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, x = Math.sin(a) * 0.043, z = Math.cos(a) * 0.043 - 0.004; g.cone(0.0125, 0.034, { at: [x, 0.273, z], rot: [0.16 * Math.cos(a), 0, -0.16 * Math.sin(a)], c: { y: [d.crown, lighten(d.crown, 0.3)] }, glow: 0.16 }, 8); bead(g, { at: [x * 1.14, 0.293, z * 1.14], s: 0.0075, c: '#FFFFFF', glow: 0.35 }, 7, 5); }
  // what it wears on its blanket: a sun, a moon or a star
  const at: V3 = [0, 0.062, 0.0865], rot: V3 = [0.06, 0, 0];
  if (d.id === 'estrella') g.star(0.024, 0.008, { at, rot, c: '#FFF3B0', glow: 0.3 }, 5, 0.5);
  else if (d.id === 'luna') g.tube(Array.from({ length: 9 }, (_, i): V3 => { const a = -2.2 + (i / 8) * 3.6; return [at[0] + 0.003 - Math.cos(a) * 0.015, at[1] + Math.sin(a) * 0.017, at[2]]; }), 0.0058, { c: '#FFFDF0', glow: 0.3 }, 12, 6);
  else { bead(g, { at, s: [0.0145, 0.0145, 0.007], c: '#FFF7D2', glow: 0.3 }, 12, 8); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; bead(g, { at: [Math.sin(a) * 0.023, at[1] + Math.cos(a) * 0.023, at[2] - 0.001], s: 0.0048, c: '#FF8A3C' }, 6, 4); } }
  return g;
}

/** The keepsake: the doll in the middle of a tiny rosca. 0.36 tall. */
export function keepsake(n: 0 | 1 | 2): { hard: Geo; soft: Geo } {
  const g = dollGeo(n), s = new Geo(), base = new Geo();
  base.merge(g, { at: [0, 0.03, 0] });
  s.ring(0.118, 0.046, { at: [0, 0.042, 0], s: [1.06, 0.92, 1.06], c: { y: ['#C9762F', '#F7C883'] } }, 30, 10);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.2; s.merge(toppingGeo((['cherry', 'sugar', 'green'] as const)[i % 3]!), { at: [Math.sin(a) * 0.125, 0.08, Math.cos(a) * 0.125], rot: [0, a + Math.PI / 2, 0], s: i % 3 === 1 ? 0.42 : 0.4 }); }
  return { hard: base, soft: s };
}

/** Part of a circle in front of a face: an eye that sleeps (`up` −1 hangs, 1 stands) or a smile. */
function arc(x: number, y: number, r: number, z: number, from: number, to: number, up: 1 | -1): V3[] {
  return Array.from({ length: 9 }, (_, i): V3 => { const a = from + ((to - from) * i) / 8; return [x + Math.cos(a) * r, y + Math.sin(a) * r * 0.75 * up, z - Math.abs(x) * 0.16 - Math.abs(Math.cos(a)) * 0.0015]; });
}
