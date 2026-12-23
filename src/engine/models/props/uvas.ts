/**
 * Las doce uvas (Dec 31 – Jan 6): the round table on the beach with its bowl of grapes, two star lanterns behind it,
 * and the paper moon tied to it. The party itself (world/uvas.ts) is played with the same pieces.
 */
import * as THREE from 'three';
import { Geo, sg, type V3 } from '../../kit/geo';
import { MOON, PaperMoon } from '../paperMoon';
import { defineModels, type Dyn, type Model, type Params } from '../types';
import { GOLD, TAU, bead, grad, grad2, lighten, shade } from './common';

export const TABLE = { r: 0.62, y: 0.78 } as const;
const NIGHT = '#4B50A8', GRAPES = ['#A5DE72', '#9C74E4', '#8FD06A', '#B58BF2', '#C6EE8A', '#7F5BD0'];

/** The cloth: it lies on the table and falls in soft folds, with a gold hem and stars. */
function cloth(g: Geo): void {
  const U = sg(72, 40), rows: [number, number][] = [[0.0, TABLE.y], [0.5, TABLE.y], [0.6, TABLE.y - 0.008], [0.632, TABLE.y - 0.045], [0.65, TABLE.y - 0.16], [0.675, TABLE.y - 0.34], [0.7, TABLE.y - 0.52], [0.72, 0.13]], pos: number[] = [], ix: number[] = [];
  const fold = (f: number, k: number): number => 1 + k * (0.05 * Math.sin(f * 11) + 0.02 * Math.sin(f * 5 + 1));
  rows.forEach(([r, y], j) => { const k = Math.max(0, (j - 3) / 4); for (let u = 0; u < U; u++) { const f = (u / U) * TAU, q = r * fold(f, k); pos.push(Math.sin(f) * q, j === rows.length - 1 ? y + 0.035 * Math.sin(f * 11 + 1.2) : y, Math.cos(f) * q); } });
  for (let j = 0; j < rows.length - 1; j++) for (let u = 0; u < U; u++) { const a = j * U + u, b = j * U + ((u + 1) % U); ix.push(a, a + U, b, b, a + U, b + U); }
  const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); c.setIndex(ix); c.computeVertexNormals();
  g.add(c, { c: { y: [shade(NIGHT, 0.12), lighten(NIGHT, 0.24)] }, glow: 0.06 });
  const hem: V3[] = Array.from({ length: U }, (_, u) => { const f = (u / U) * TAU, q = 0.722 * fold(f, 1); return [Math.sin(f) * q, 0.13 + 0.035 * Math.sin(f * 11 + 1.2), Math.cos(f) * q] as V3; });
  g.tube(hem, 0.0135, { c: GOLD, glow: 0.2 }, U, 5, true);
  // gold stars sewn to it, in three rows
  for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) {
    const f = ((i + row * 0.5) / 9) * TAU + 0.12 * Math.sin(i * 5 + row), y = 0.255 + row * 0.175 + 0.022 * Math.sin(i * 3.3 + row * 2), k = (TABLE.y - y) / 0.65, r = (0.643 + 0.078 * k) * fold(f, k * 0.9) + 0.006;
    g.star([0.05, 0.036, 0.026][row]!, 0.012, { at: [Math.sin(f) * r, y, Math.cos(f) * r], rot: [-0.1, f, 0.32 * Math.sin(i * 7 + row)], c: { y: ['#FFC63E', '#FFF0AE'] }, glow: 0.6 }, 5, 0.5, 0.2);
  }
}

/** The grapes in the bowl; `bunch` hangs over its rim. Its foot is the middle of the bowl. */
export function grapeHeap(): Geo {
  const s = new Geo(), one = (x: number, y: number, z: number, i: number, r = 0.066): void => {
    const c = GRAPES[i % GRAPES.length]!;
    bead(s, { at: [x, y, z], s: r, c: { y: [shade(c, 0.2), lighten(c, 0.2)] }, glow: 0.12 }, 11, 8);
    bead(s, { at: [x - r * 0.38, y + r * 0.62, z + r * 0.5], s: [r * 0.26, r * 0.2, r * 0.2], c: '#FFFFFF', glow: 0.5 }, 5, 4);
  };
  let n = 0;
  for (const [r, y, k] of [[0.2, 0.0, 10], [0.115, 0.07, 7], [0.11, 0.0, 5], [0.05, 0.125, 3]] as const) for (let i = 0; i < k; i++) { const a = (i / k) * TAU + y * 9; one(Math.sin(a) * r, y, Math.cos(a) * r, n++); }
  one(0, 0.165, 0, 4);
  // a bunch over the rim, with its stem and a leaf
  ([[0.2, 0.0, 0.17], [0.27, -0.05, 0.16], [0.21, -0.06, 0.22], [0.27, -0.12, 0.2], [0.215, -0.125, 0.25], [0.25, -0.19, 0.235]] as V3[]).forEach(([x, y, z], i) => one(x, y + 0.02, z, i % 2 ? 1 : 3, 0.057));
  s.tube([[0.02, 0.17, 0.03], [0.03, 0.24, 0.05], [0.075, 0.28, 0.05]], 0.012, { c: '#A97C4E' }, 6, 5);
  for (const [a, k] of [[0.5, 1], [-0.7, 0.8]] as const) s.blade([[0.03, 0.225, 0.04], [0.03 + Math.sin(a) * 0.08 * k, 0.262, 0.04 + Math.cos(a) * 0.08 * k], [0.03 + Math.sin(a) * 0.17 * k, 0.225, 0.04 + Math.cos(a) * 0.17 * k]], t => 0.06 * k * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)), 0.01, { c: { y: ['#4FAF62', '#9BE38B'] } }, 7);
  return s;
}
export const HEAP: V3 = [0, 1.0, 0];

/** The table without its grapes. */
export function uvasTable(): { hard: Geo; soft: Geo } {
  const g = new Geo(), s = new Geo();
  g.cyl(0.13, 0.3, 0.12, { at: [0, 0.06, 0], c: grad('#C98F5F', 0.16) }, 16);
  cloth(g);
  // a bowl of cut glass on a foot
  g.turned([[0.13, TABLE.y], [0.125, TABLE.y + 0.02], [0.045, TABLE.y + 0.04], [0.04, TABLE.y + 0.07], [0.14, TABLE.y + 0.1], [0.24, TABLE.y + 0.16], [0.285, TABLE.y + 0.245]], { c: '#BFE4FF', gem: 2, glow: 0.3 }, 20, 2);
  g.ring(0.284, 0.014, { at: [0, TABLE.y + 0.245, 0], c: '#EAF7FF', glow: 0.25 }, 32, 6);
  g.disc(0.27, { at: [0, TABLE.y + 0.2, 0], c: '#7E7ACB' }, 18);
  // four little glasses of apple juice
  for (const [x, z] of [[-0.36, 0.28], [0.36, 0.28], [-0.42, -0.16], [0.42, -0.16]] as const) {
    g.turned([[0.052, TABLE.y], [0.05, TABLE.y + 0.01], [0.011, TABLE.y + 0.022], [0.011, TABLE.y + 0.085], [0.034, TABLE.y + 0.105], [0.05, TABLE.y + 0.15], [0.047, TABLE.y + 0.2]], { at: [x, 0, z], c: { y: ['#F2FAFF', '#FFD777'], pow: 0.6 }, glow: 0.2 }, 14, 2);
    g.disc(0.045, { at: [x, TABLE.y + 0.188, z], c: '#FFC95C', glow: 0.35 }, 12);
    bead(s, { at: [x + 0.012, TABLE.y + 0.194, z + 0.01], s: 0.009, c: '#FFFFFF', glow: 0.4 }, 5, 4);
  }
  // paper curls and gold bits on the cloth
  ([[-0.16, 0.42, '#FF9CC0'], [0.2, 0.45, '#8FE0C8'], [0.0, -0.45, '#FFE27A']] as [number, number, string][]).forEach(([x, z, c], k) => s.tube(Array.from({ length: 15 }, (_, i): V3 => { const a = i * 0.95 + k; return [x + (i - 7) * 0.018, TABLE.y + 0.026 + Math.sin(a) * 0.018, z + Math.cos(a) * 0.022]; }), 0.0075, { c, glow: 0.1 }, 28, 4));
  for (let i = 0; i < 9; i++) { const a = i * 2.4 + 0.5, r = 0.37 + ((i * 5) % 4) * 0.045; s.star(0.017, 0.006, { at: [Math.sin(a) * r, TABLE.y + 0.006, Math.cos(a) * r], rot: [-Math.PI / 2, 0, a], c: GOLD, glow: 0.5 }, 5, 0.5, 0.1); }
  // where the moon's ribbons are tied: two bows whose tails fall over the cloth
  for (const k of [-1, 1]) {
    const at: V3 = [k * 0.46, 0.81, 0.42], turn: V3 = [-0.25, k * 0.62, 0];
    for (const q of [-1, 1]) {
      s.taper([[0, 0, 0], [q * 0.045, 0.022, 0.006], [q * 0.095, 0.036, 0.006], [q * 0.128, 0.026, 0]], t => 0.012 + 0.036 * Math.sin(Math.PI * Math.min(1, t * 0.86)), { at, rot: turn, s: [1, 1, 0.62], c: grad2('#FF7FB0', 0.2, 0.2), glow: 0.16 }, 8, 8);
      s.blade([[0, -0.004, 0.004], [q * 0.034, -0.06, 0.05], [q * 0.05, -0.15, 0.058], [q * 0.075, -0.235, 0.062]], t => 0.017 + t * 0.008, 0.005, { at, rot: [0, k * 0.62, 0], c: { y: ['#E85C95', '#FF8DBA'] }, glow: 0.12 }, 7, [0, 0, 1]);
    }
    bead(s, { at: [at[0], at[1] + 0.004, at[2] + 0.018], s: 0.026, c: '#FFA3C8', glow: 0.16 }, 9, 7);
  }
  return { hard: g, soft: s };
}

/** A paper star on a stick, with a light inside. */
function lantern(g: Geo, s: Geo, x: number, z: number, c: string, turn: number): void {
  g.cyl(0.02, 0.026, 1.0, { at: [x, 0.5, z], c: grad('#C98F5F', 0.14) }, 7);
  g.cyl(0.15, 0.2, 0.07, { at: [x, 0.03, z], c: '#E7CE9A' }, 14);
  s.star(0.235, 0.15, { at: [x, 1.18, z], rot: [0, turn, 0.12 * Math.sign(turn)], c: { y: [c, lighten(c, 0.35)] }, glow: 0.95 }, 5, 0.52, 0.12);
  for (const q of [-1, 1]) s.tube([[x + q * 0.07, 1.0, z + 0.02], [x + q * 0.09, 0.9, z + 0.03], [x + q * 0.07, 0.8, z + 0.02]], 0.011, { c: q > 0 ? '#FF9CC0' : '#A8DDF5' }, 6, 4);
}

function table(): Model {
  const { hard, soft } = uvasTable();
  lanterns(hard, soft);
  soft.merge(grapeHeap(), { at: HEAP });
  return { hard, soft, radius: 0.8, colliders: LANTERNS.map(([x, z]) => [x, z, 0.2]) };
}
const LANTERNS = [[-1.3, -0.72], [1.3, -0.72]] as const;
export function lanterns(g: Geo, s: Geo): void { lantern(g, s, LANTERNS[0][0], LANTERNS[0][1], '#FFB14E', 0.22); lantern(g, s, LANTERNS[1][0], LANTERNS[1][1], '#FF8FB4', -0.22); }

/** The moon as it hangs there while nobody plays: asleep, or awake for the rest of the day once the grapes were eaten. */
function moon(p: Params): Model {
  return {
    radius: 0,
    dyn: (): Dyn => { const m = new PaperMoon(0.7); m.reset(!!p.awake); return { obj: m.group, update: (dt, t) => m.update(dt, t) }; },
    viewRings: [{ bottom: MOON.y - 1.1, top: MOON.y + 1.1, r: 1.0 }],
    thumb: { y: MOON.y, zoom: 1.2 },
  };
}
defineModels({ uvas_table: table, uvas_moon: moon });
