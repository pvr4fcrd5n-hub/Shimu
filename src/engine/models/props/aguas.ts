/**
 * El Puesto de Aguas Frescas de Nana Coco, on the beach of Cayo Coral: the stand, its little tables under slices of fruit
 * and its fountain. What has been bought for it comes as params (`papel`, `macetas`, `letrero`, `luces`, `toldo`,
 * `azulejos`). Its game (world/aguas.ts) builds the same stand from the same pieces, and moves the jars.
 */
import * as THREE from 'three';
import { Geo, starShape, type Paint, type Part, type V3 } from '../../kit/geo';
import { softMaterial } from '../../kit/material';
import { lerp } from '../../kit/math';
import type { ColorLike } from '../../kit/palette';
import { surface } from '../../critter/sculpt';
import { CLEAR, HANDLE_AT, JAR, JAR_WATER, SLICE_KINDS, clayPig, fruitFigure, jar, littlePot, streamMaterial, stool, tapHandle } from '../aguaKit';
import { defineModels, type Dyn, type Model, type Params } from '../types';
import { CREAM, GOLD, ROPE, TAU, WOOD, WOOD_L, bead, blossom, bush, flip, grad, grad2, lbox, lighten, mix, pbox, shade, twoSided } from './common';

/** Where things are on the stand, in its own space: +z looks to the customers. */
export const STAND = { half: 1.58, top: 0.56, step: 0.84, stepZ: -0.56, pig: [-0.36, 0, 1.0] as V3, pigH: 0.34, /** Where a glass is emptied: over these flowers. */ pot: [0.3, 0, 1.0] as V3, potS: 1.5, bottom: -0.02 } as const;
/** The waters it has when nobody plays. */
const USUAL: [string, string, string][] = [['sandia', '#FF5D6E', '#FF9AA0'], ['limon', '#A9DE58', '#DDF7A0'], ['mango', '#FFAA28', '#FFD36B'], ['horchata', '#FBEBCB', '#FFF9EA']];

const TURQ = '#6CCBC3', HONEY = '#EDBB78', CORAL = '#FF8F80', ROSA = '#F2628F', BAMBOO = '#EBCB82', BLUE = '#3C7FC4';
const PAPER = ['#FF6FA5', '#FFC23E', '#3FC4BD', '#A885EA', '#FF8A4C', '#7CCB6A'];
const BULBS = ['#FF7F9E', '#FFD35C', '#6FD8D0', '#B79BF2', '#FFA25E', '#9BE07E'];

// ───────────────────────── pieces ─────────────────────────

/** A cane of bamboo from one point to another, with its knots. */
function cane(g: Geo, a: V3, b: V3, r: number): void {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(2, Math.round(len / 0.36)), w = new Geo();
  w.cyl(r * 0.94, r, len, { at: [0, len / 2, 0], c: { y: [shade(BAMBOO, 0.16), lighten(BAMBOO, 0.16)] } }, 10);
  for (let i = 1; i < n; i++) w.ring(r * 0.99, r * 0.17, { at: [0, (len * i) / n, 0], c: '#C99C52' }, 10, 5);
  g.merge(w, { at: a, q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()) });
}

const TILE = 0.215;
/** A painted tile, facing +z: four of them make a flower where their corners meet. */
function tile(g: Geo, x: number, y: number, z: number, kind: number): void {
  const w = new Geo(), t = TILE, q = t / 2;
  lbox(w, t * 0.985, t * 0.985, 0.022, { at: [0, 0, 0], c: '#FFFBF1' }, 0.006);
  const at = 0.0118, corner = (sx: number, sy: number, r: number, c: ColorLike, d: number): void => { const s = new THREE.Shape(); s.moveTo(0, 0); s.absarc(0, 0, r, 0, Math.PI / 2, false); s.closePath(); w.add(new THREE.ShapeGeometry(s, 5), { at: [sx * q * 0.97, sy * q * 0.97, at + d], rot: [0, 0, sx > 0 ? (sy > 0 ? Math.PI : Math.PI / 2) : sy > 0 ? -Math.PI / 2 : 0], c }); };
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) { corner(sx, sy, t * 0.3, kind ? '#FFC23E' : BLUE, 0); corner(sx, sy, t * 0.2, kind ? '#FF7F6B' : '#FFFBF1', 0.0008); corner(sx, sy, t * 0.1, kind ? '#FFFBF1' : '#FFC23E', 0.0016); }
  if (kind) {
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, s = new THREE.Shape(); s.moveTo(0, t * 0.05); s.quadraticCurveTo(t * 0.075, t * 0.16, 0, t * 0.27); s.quadraticCurveTo(-t * 0.075, t * 0.16, 0, t * 0.05); w.add(new THREE.ShapeGeometry(s, 4), { at: [0, 0, at + 0.001], rot: [0, 0, a], c: i % 2 ? '#3FB9B2' : BLUE }); }
    w.add(new THREE.CircleGeometry(t * 0.07, 10), { at: [0, 0, at + 0.002], c: '#FF7F6B' });
  } else {
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU, s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(t * 0.17, t * 0.1, t * 0.13, t * 0.3, 0, t * 0.33); s.bezierCurveTo(-t * 0.13, t * 0.3, -t * 0.17, t * 0.1, 0, 0); w.add(new THREE.ShapeGeometry(s, 5), { at: [0, 0, at + 0.001], rot: [0, 0, a], c: '#FF8F6E' }); w.add(new THREE.CircleGeometry(t * 0.035, 7), { at: [Math.sin(a) * t * -0.2, Math.cos(a) * t * 0.2, at + 0.0018], c: '#FFFBF1' }); }
    w.add(new THREE.CircleGeometry(t * 0.085, 10), { at: [0, 0, at + 0.0024], c: '#FFC23E' });
  }
  g.merge(w, { at: [x, y, z] });
}

/** Cut paper: scallops below, a flower of holes in the middle. The top edge is at y = 0. */
function picado(w: number, h: number, kind: number): THREE.Shape {
  const s = new THREE.Shape(), n = 3; s.moveTo(-w / 2, 0); s.lineTo(-w / 2, -h * 0.86);
  for (let i = 0; i < n; i++) { const a = -w / 2 + (w * i) / n, b = -w / 2 + (w * (i + 1)) / n; s.quadraticCurveTo((a + b) / 2, -h * 1.16, b, -h * 0.86); }
  s.lineTo(w / 2, 0); s.closePath();
  const hole = (x: number, y: number, r: number, k: number): void => { const p = new THREE.Path(); for (let i = 0; i <= k; i++) { const a = -(i / k) * TAU + 0.3; if (i) p.lineTo(x + Math.sin(a) * r, y + Math.cos(a) * r); else p.moveTo(x + Math.sin(a) * r, y + Math.cos(a) * r); } s.holes.push(p); };
  const cy = -h * 0.47; if (kind % 2) { hole(0, cy, h * 0.085, 6); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; hole(Math.sin(a) * h * 0.22, cy + Math.cos(a) * h * 0.22, h * 0.07, 5); } }
  else { const p = new THREE.Path(), pts = starShape(h * 0.24, 5, 0.5, 0).getPoints(1).reverse(); pts.forEach((v, i) => { if (i) p.lineTo(v.x, v.y + cy); else p.moveTo(v.x, v.y + cy); }); s.holes.push(p); for (const k of [-1, 1]) hole(k * w * 0.36, -h * 0.72, h * 0.055, 5); }
  for (const k of [-1, 1]) hole(k * w * 0.36, -h * 0.17, h * 0.05, 5);
  return s;
}

// ───────────────────────── the awning ─────────────────────────

const ROOF = { back: -0.98, front: 0.42, top: 3.0, low: 2.62 } as const;
const roofY = (z: number): number => { const v = (z - ROOF.back) / (ROOF.front - ROOF.back); return ROOF.top - 0.08 * v - 0.3 * v * v; };
function awning(h: Geo, s: Geo, rich: boolean): void {
  const half = rich ? 1.96 : 1.84, n = rich ? 13 : 11, w = (half * 2) / n, tone = (k: number): ColorLike => (rich ? ['#2FB3AE', CREAM, '#FF7F6B', CREAM, '#FFC04A', CREAM][k % 6]! : k % 2 ? '#FFF7E8' : CORAL);
  for (let k = 0; k < n; k++) {
    const c = tone(k), rows = (down: number): V3[][] => Array.from({ length: 7 }, (_, j) => { const z = lerp(ROOF.back, ROOF.front, j / 6); return [0, 1, 2, 3].map(i => [-half + (k + i / 3) * w, roofY(z) + Math.sin((i / 3) * Math.PI) * 0.022 - down, z] as V3); });
    s.add(surface(rows(0), false), { c: { fn: p => mix(shade(c, 0.05), lighten(c, 0.12), (ROOF.front - p.z) / 1.4) } }); s.add(flip(surface(rows(0.016), false)), { c: shade(c, 0.2) });
    // the scallop in front, and a smaller one behind
    const deep = rich ? 0.2 : 0.17, sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.bezierCurveTo(-w / 2, -deep * 1.32, w / 2, -deep * 1.32, w / 2, 0); sh.closePath();
    const x = -half + (k + 0.5) * w, at: V3 = [x, ROOF.low + 0.008, ROOF.front + 0.012], hem = rich ? GOLD : '#FFFDF6';
    s.extrude(sh, 0.014, { at, c: { y: [shade(c, 0.08), c] }, sway: [0.22, 0] }, 0.004, 7);
    s.tube([[-w / 2, 0, 0], [-w * 0.4, -deep * 0.62, 0], [0, -deep * 0.985, 0], [w * 0.4, -deep * 0.62, 0], [w / 2, 0, 0]].map(q => [q[0]! + x, q[1]! + at[1], at[2] + 0.004] as V3), 0.0095, { c: hem, sway: [0.22, 0] }, 12, 5);
    s.add(new THREE.ShapeGeometry(sh, 6), { at: [x, ROOF.top, ROOF.back - 0.01], rot: [0, Math.PI, 0], c: shade(c, 0.08) }); s.add(new THREE.ShapeGeometry(sh, 6), { at: [x, ROOF.top, ROOF.back - 0.004], c: shade(c, 0.24) });
    if (rich) { const b = new Geo(); blossom(b, [0, 0, 0], k % 2 ? ROSA : '#FFFDF6', 0.036); s.merge(b, { at: [x, at[1] - deep * 0.5, at[2] + 0.012], rot: [Math.PI / 2, 0, 0] }); }
    if (rich && k) { const tx = -half + k * w; s.ball(0.021, { at: [tx, at[1] - 0.03, at[2] + 0.012], c: GOLD, sway: 0.08 }, 7); s.cone(0.026, 0.085, { at: [tx, at[1] - 0.085, at[2] + 0.012], c: { y: [ROSA, '#FF9CBD'] }, sway: [0.2, 0.08] }, 7); }
  }
  const hem = rich ? GOLD : '#FFFDF6'; h.cyl(0.021, 0.021, half * 2, { at: [0, ROOF.low + 0.012, ROOF.front + 0.006], rot: [0, 0, Math.PI / 2], c: hem }, 8); h.cyl(0.019, 0.019, half * 2, { at: [0, ROOF.top + 0.004, ROOF.back], rot: [0, 0, Math.PI / 2], c: hem }, 8);
  for (const k of [-1, 1]) s.tube(Array.from({ length: 6 }, (_, j) => { const z = lerp(ROOF.back, ROOF.front, j / 5); return [k * half, roofY(z), z] as V3; }), 0.016, { c: hem }, 10, 5);
  // canes: four posts, two beams, two rafters
  for (const k of [-1, 1]) {
    const x = k * 1.69; cane(h, [x, 0, 0.36], [x, roofY(0.36) - 0.05, 0.36], 0.046); cane(h, [x, 0, -0.9], [x, roofY(-0.9) - 0.05, -0.9], 0.046); cane(h, [x, roofY(-0.92) - 0.055, -0.95], [x, ROOF.low - 0.03, ROOF.front - 0.02], 0.03);
    for (const [y, z] of [[ROOF.low - 0.09, 0.36], [ROOF.top - 0.1, -0.9]] as const) h.ring(0.05, 0.014, { at: [x, y, z], c: ROPE }, 10, 5);
    h.ball(rich ? 0.062 : 0.05, { at: [k * (half - 0.005), ROOF.low + 0.02, ROOF.front + 0.01], c: grad2(rich ? GOLD : HONEY) }, 10); h.ball(rich ? 0.062 : 0.05, { at: [k * (half - 0.005), ROOF.top + 0.01, ROOF.back], c: grad2(rich ? GOLD : HONEY) }, 10);
  }
  cane(h, [-1.72, ROOF.low - 0.055, ROOF.front - 0.045], [1.72, ROOF.low - 0.055, ROOF.front - 0.045], 0.027); cane(h, [-1.72, ROOF.top - 0.05, -0.93], [1.72, ROOF.top - 0.05, -0.93], 0.027);
}
/** The curve things hang from, in front of the awning. */
const lineY = (x: number): number => ROOF.low - 0.075 + 0.1 * (x / 1.86) ** 2, LINE_Z = ROOF.front + 0.075;
const hangLine = (n: number): V3[] => Array.from({ length: n }, (_, i) => { const x = -1.86 + (3.72 * i) / (n - 1); return [x, lineY(x), LINE_Z] as V3; });

// ───────────────────────── the stand ─────────────────────────

/** A pot painted with flowers, and what grows in it. Its base at y = 0; about 0.36 tall without the plant. */
function bigPot(g: Geo, s: Geo, at: V3, c: ColorLike, petals: ColorLike, seed: number): void {
  const w = new Geo(), dark = shade(c, 0.24);
  w.turned([[0, 0], [0.14, 0], [0.155, 0.02], [0.2, 0.14], [0.222, 0.25], [0.21, 0.29], [0.24, 0.3], [0.246, 0.345], [0.228, 0.362], [0.2, 0.34], [0, 0.33]], { c: { y: [dark, lighten(c, 0.1)] } }, 18, 1); w.disc(0.2, { at: [0, 0.338, 0], c: '#8A5E45' }, 18);
  w.ring(0.244, 0.011, { at: [0, 0.322, 0], c: CREAM }, 18, 4); w.ring(0.162, 0.009, { at: [0, 0.035, 0], c: CREAM }, 16, 4);
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + seed, b = new Geo(); blossom(b, [0, 0, 0], i % 2 ? '#FFD75E' : CREAM, 0.04); w.merge(b, { at: [Math.sin(a) * 0.2, 0.17, Math.cos(a) * 0.2], q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(a), -0.32, Math.cos(a)).normalize()) }); }
  g.merge(w, { at });
  // a full plant: round clumps of leaves, some leaves that stick out, and flowers all over the side that is seen
  const f = new Geo(), clumps: [number, number, number, number][] = [[0, 0.44, 0, 0.2], [-0.15, 0.39, 0.06, 0.145], [0.155, 0.4, 0.05, 0.15], [0.02, 0.37, 0.14, 0.14], [-0.06, 0.58, 0.02, 0.13], [0.09, 0.56, -0.03, 0.12]], out = (v: V3): THREE.Quaternion => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...v).normalize());
  clumps.forEach(([x, y, z, r], i) => f.ball(r, { at: [x, y, z], s: [1, 0.88, 1], c: { y: [shade('#4FA868', 0.12), i % 2 ? '#8ED98B' : '#79CC82'] }, sway: [0, 0.08] }, i ? 8 : 10));
  for (let i = 0; i < 9; i++) { const a = -1.9 + i * 0.46 + Math.sin(i * 5.1 + seed) * 0.12, el = 0.15 + ((i * 0.618) % 1) * 1.0, n: V3 = [Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el)]; f.blade([[0, 0, 0], [0, 0.07, 0.012], [0, 0.13, 0.04]], k => 0.026 * Math.sin(Math.PI * Math.min(1, k * 0.9 + 0.08)), 0.004, { at: [n[0] * 0.23, 0.42 + n[1] * 0.2, n[2] * 0.21], q: out(n), c: { y: ['#5DB873', '#A6E59A'] }, sway: [0.04, 0.12] }, 3); }
  const spots: [number, number, number][] = [[-0.62, 0.3, 1], [0.1, 0.12, 1.1], [0.78, 0.36, 0.95], [-0.2, 0.68, 1.05], [0.42, 0.82, 0.9], [-1.15, 0.72, 0.85], [1.25, 0.78, 0.8], [-0.72, 1.12, 0.95], [0.12, 1.26, 1], [0.95, 1.2, 0.8], [-1.75, 0.35, 0.8], [1.85, 0.3, 0.8]];
  spots.forEach(([a, el, k], i) => { const n: V3 = [Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el)], b = new Geo(); blossom(b, [0, 0, 0], i % 4 === 3 ? '#FFFDF6' : i % 5 === 4 ? lighten(petals, 0.22) : petals, 0.066 * k); f.merge(b, { at: [n[0] * 0.27, 0.43 + n[1] * 0.262, n[2] * 0.255], q: out(n) }); });
  s.merge(f, { at });
}

export interface StandGeo { hard: Geo; soft: Geo }
/** All of the stand but its jars, the pig and what is painted with letters. */
export function standBody(p: Params): StandGeo {
  const h = new Geo(), s = new Geo(), side = (fn: (k: -1 | 1) => void): void => { fn(-1); fn(1); };
  // ── the front: planks, or painted tiles ──
  pbox(h, 3.1, 0.5, 0.03, { at: [0, 0.25, 0.555], c: shade(TURQ, 0.5) });
  if (p.azulejos) {
    const n = 14, x0 = -((n - 1) / 2) * TILE;
    for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) tile(h, x0 + i * TILE, 0.066 + TILE * (j + 0.5), 0.592, (i + j) % 2);
    side(k => lbox(h, 0.085, 0.5, 0.07, { at: [k * 1.545, 0.26, 0.585], c: grad2(HONEY) }, 0.018)); lbox(h, 3.17, 0.05, 0.075, { at: [0, 0.032, 0.59], c: grad(HONEY) }, 0.014);
  } else {
    for (let i = 0; i < 12; i++) { const c = mix(TURQ, i % 3 === 1 ? '#8FDCD2' : '#57BDB7', i % 2 ? 0.32 : 0.12); lbox(h, 0.25, 0.46, 0.045, { at: [-1.43 + i * 0.26, 0.272, 0.585], c: { y: [shade(c, 0.16), lighten(c, 0.1)] } }, 0.013); for (const y of [0.1, 0.44]) bead(h, { at: [-1.43 + i * 0.26, y, 0.609], s: [0.012, 0.012, 0.006], c: '#F7E3B8' }, 5, 3); }
    lbox(h, 3.17, 0.055, 0.075, { at: [0, 0.03, 0.59], c: grad(HONEY) }, 0.014);
  }
  side(k => { for (let i = 0; i < 4; i++) { const c = mix(TURQ, '#57BDB7', i % 2 ? 0.3 : 0.1); lbox(h, 0.045, 0.49, 0.25, { at: [k * 1.545, 0.26, 0.43 - i * 0.26], c: { y: [shade(c, 0.18), c] } }, 0.013); } pbox(h, 1.1, 0.48, 0.03, { at: [k * 1.0, 0.26, -0.44], c: grad(HONEY) }); });
  // ── the counter ──
  for (let i = 0; i < 4; i++) lbox(h, 3.32, 0.066, 0.216, { at: [0, 0.527, 0.585 - i * 0.2225], c: { y: [shade(HONEY, 0.14), mix(HONEY, i % 2 ? '#FFD59B' : '#E2A964', 0.35)] } }, 0.018);
  side(k => lbox(h, 1.2, 0.066, 0.24, { at: [k * 1.06, 0.527, -0.32], c: { y: [shade(HONEY, 0.14), HONEY] } }, 0.018));
  // a woven runner where the glass waits, hanging over the edge
  const cloth = (x: number): ColorLike => { const a = Math.abs(x) / 0.27; return a > 0.9 ? '#FF7F9E' : a > 0.8 ? '#FFD35C' : a > 0.7 ? '#3FC4BD' : a > 0.62 ? '#FFF6E4' : a > 0.54 ? '#FF9A6B' : '#FFF9EC'; };
  const strip = Array.from({ length: 9 }, (_, i) => 0.02 + (i / 8) * 0.68), xs = [-1, -0.9, -0.899, -0.8, -0.799, -0.7, -0.699, -0.62, -0.619, -0.54, -0.539, 0, 0.539, 0.54, 0.619, 0.62, 0.699, 0.7, 0.799, 0.8, 0.899, 0.9, 1].map(k => k * 0.27);
  const run: V3[][] = [...strip.map(z => xs.map(x => [x, 0.5635, z] as V3)), ...[[0.555, 0.714], [0.5, 0.721], [0.43, 0.7225], [0.36, 0.722]].map(([y, z]) => xs.map(x => [x, y!, z!] as V3))]; s.add(surface(run, false), { c: { fn: q => new THREE.Color(cloth(q.x + 0.0001) as string) } });
  for (let i = 0; i < 14; i++) { const x = -0.255 + (i / 13) * 0.51; s.cyl(0.0085, 0.006, 0.05, { at: [x, 0.338, 0.723], c: cloth(x), sway: [0.12, 0] }, 5); }
  // ── what the jars stand on: two chests with a cream front, a quiet place for the glass to be seen against ──
  side(k => {
    const x = k * 0.945, y = 0.92; lbox(h, 1.09, 0.73, 0.45, { at: [x, 0.927, -0.185], c: grad2(HONEY, 0.18, 0.06) }, 0.03); lbox(h, 0.97, 0.61, 0.03, { at: [x, y, 0.038], c: { y: ['#F7E6CB', '#FFF8EA'] } }, 0.012); lbox(h, 1.15, 0.042, 0.52, { at: [x, 1.309, -0.18], c: { y: [shade(HONEY, 0.12), '#FFD79E'] } }, 0.014);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) { bead(h, { at: [x + a * 0.43, y + b * 0.25, 0.055], s: [0.02, 0.02, 0.006], c: ROSA }, 7, 4); for (const [u, v, t] of [[-0.05, 0, 0], [0, -0.05, 1]] as const) h.ball(1, { at: [x + a * (0.43 + u), y + b * (0.25 + v), 0.055], rot: [0, 0, t * 1.57], s: [0.026, 0.0115, 0.005], c: '#6FC27E' }, 7); }
  });
  // ── behind: the fruit crate the one who serves stands on ──
  const top = STAND.step, cz0 = STAND.stepZ; pbox(h, 0.66, top - 0.06, 0.4, { at: [0, (top - 0.06) / 2, cz0], c: shade(WOOD, 0.28) });
  for (let i = 0; i < 4; i++) lbox(h, 0.74, 0.135, 0.03, { at: [0, 0.09 + i * 0.158, cz0 + 0.225], c: { y: [shade(WOOD, 0.06), mix(WOOD_L, '#FFE3B4', i % 2 ? 0.35 : 0.15)] } }, 0.01);
  side(k => lbox(h, 0.075, top - 0.03, 0.035, { at: [k * 0.325, (top - 0.03) / 2, cz0 + 0.247], c: grad(WOOD_L) }, 0.01)); for (let i = 0; i < 3; i++) lbox(h, 0.78, 0.036, 0.158, { at: [0, top - 0.018, cz0 - 0.165 + i * 0.165], c: { y: [WOOD, mix(WOOD_L, '#FFE3B4', i % 2 ? 0.4 : 0.2)] } }, 0.01);
  h.add(new THREE.CircleGeometry(0.115, 26), { at: [0, 0.45, cz0 + 0.243], s: [1.45, 1, 1], c: '#FFF6E4' }); h.add(new THREE.RingGeometry(0.098, 0.108, 26), { at: [0, 0.45, cz0 + 0.2445], s: [1.45, 1, 1], c: '#FF8F6E' });
  h.add(new THREE.CircleGeometry(0.068, 20), { at: [0, 0.445, cz0 + 0.2455], c: '#FFA23E' }); h.add(new THREE.CircleGeometry(0.054, 20), { at: [0, 0.445, cz0 + 0.2462], c: '#FFD98A' }); for (let i = 0; i < 6; i++) { const q = (i / 6) * TAU; h.add(new THREE.CircleGeometry(0.0195, 6), { at: [Math.sin(q) * 0.031, 0.445 + Math.cos(q) * 0.031, cz0 + 0.247], c: '#FFA23E' }); }
  // ── at the ends of the counter: a basket of limes and oranges, straws in a jar ──
  const bx = -1.45, bz = 0.36; h.turned([[0, 0], [0.095, 0], [0.105, 0.012], [0.128, 0.075], [0.135, 0.085], [0.122, 0.088], [0.1, 0.03], [0, 0.026]], { at: [bx, STAND.top, bz], c: { y: ['#C98F52', '#EDBE7C'] } }, 16, 2); h.ring(0.131, 0.0125, { at: [bx, STAND.top + 0.084, bz], c: '#F4CE92' }, 18, 6);
  for (const [x, y, z, c] of [[-0.045, 0.085, 0.035, '#FFA23E'], [0.045, 0.085, 0.03, '#8FD258'], [0, 0.085, -0.05, '#8FD258'], [0.005, 0.145, 0.0, '#FFA23E']] as const) s.ball(0.052, { at: [bx + x, STAND.top + y, bz + z], c: grad2(c, 0.16, 0.2) }, 9);
  const cx = 1.47, cz = 0.36; h.turned([[0, 0], [0.058, 0], [0.066, 0.01], [0.07, 0.12], [0.074, 0.128], [0.062, 0.13], [0.056, 0.02], [0, 0.02]], { at: [cx, STAND.top, cz], c: { y: ['#4FB9D6', '#BFEBF2'] } }, 14, 2); h.ring(0.07, 0.007, { at: [cx, STAND.top + 0.07, cz], c: CREAM }, 14, 5);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, c = BULBS[i]!; h.cyl(0.0125, 0.0125, 0.27, { at: [cx + Math.sin(a) * 0.036, STAND.top + 0.165, cz + Math.cos(a) * 0.036], rot: [Math.cos(a) * 0.16, 0, -Math.sin(a) * 0.16], c: { fn: q => (Math.floor(q.y * 26 + 20) % 2 ? mix(c, '#FFFFFF', 0.05) : mix('#FFFFFF', c, 0.06)) } }, 6); }
  awning(h, s, !!p.toldo);
  // ── what may have been bought ──
  if (p.papel) {
    s.tube(hangLine(11), 0.0065, { c: '#FFFDF6' }, 40, 4); const n = 11, w = 0.292;
    for (let i = 0; i < n; i++) { const x = -1.6 + (3.2 * i) / (n - 1), c = PAPER[i % PAPER.length]!, sh = picado(w, 0.215, i), slope = Math.atan(0.2 * x / (1.86 * 1.86)); for (const back of [false, true]) { const f = new THREE.ShapeGeometry(sh, 4); s.add(back ? flip(f) : f, { at: [x, lineY(x) - 0.002, LINE_Z + (back ? -0.002 : 0.002)], rot: [0, 0, slope], c: { y: back ? [shade(c, 0.2), shade(c, 0.1)] : [shade(c, 0.06), lighten(c, 0.08)] }, sway: [0.5, 0.02] }); } }
  }
  if (p.luces) {
    const at = p.papel ? 0.05 : 0; s.tube(hangLine(11).map(q => [q[0], q[1] + at + 0.012, q[2] + 0.02] as V3), 0.0075, { c: '#5C7F8E' }, 40, 4);
    for (let i = 0; i < 12; i++) { const x = -1.7 + (3.4 * i) / 11, y = lineY(x) + at, c = BULBS[i % BULBS.length]!; h.cyl(0.015, 0.018, 0.034, { at: [x, y - 0.004, LINE_Z + 0.02], c: '#5C7F8E' }, 6); s.ball(0.032, { at: [x, y - 0.045, LINE_Z + 0.02], s: [1, 1.24, 1], c: { y: [c, lighten(c, 0.42)] }, glow: 1.3, sway: 0.03 }, 9); }
  }
  if (p.macetas) {
    bigPot(h, s, [-1.98, 0, 0.62], '#3FA9B8', ROSA, 0.4); bigPot(h, s, [1.98, 0, 0.62], '#FF9A6B', '#FFB52E', 2.1);
    side(k => { const x = k * 1.69, z = 0.5, y = 2.02; for (const a of [0.5, 2.6, 4.7]) h.tube([[x + Math.sin(a) * 0.1, y + 0.1, z + Math.cos(a) * 0.1], [x, y + 0.4, z - 0.05]], 0.0055, { c: ROPE }, 3, 4); h.turned([[0, 0], [0.05, 0.005], [0.095, 0.05], [0.112, 0.1], [0.098, 0.104], [0, 0.1]], { at: [x, y, z], c: { y: ['#C97A52', '#EFA57C'] } }, 14, 2); h.ring(0.108, 0.009, { at: [x, y + 0.098, z], c: CREAM }, 16, 5); bush(s, [x, y + 0.07, z], 0.105, '#74C77F', k < 0 ? '#FF8FB4' : '#FFFDF6', 7, k + 2); for (let i = 0; i < 5; i++) { const a = -1.5 + i * 0.75, l = 0.2 + ((i * 0.618) % 1) * 0.14, at = (t: number): V3 => [x + Math.sin(a) * (0.1 + 0.035 * Math.sin(t * 2.6)), y + 0.11 - t * l, z + Math.cos(a) * (0.1 + 0.035 * Math.sin(t * 2.6))]; s.tube([at(0), at(0.5), at(1)], 0.005, { c: '#6FC27E', sway: [0.2, 0] }, 5, 4); for (let q = 1; q <= 5; q++) { const o = at(q / 5); s.ball(1, { at: [o[0] + (q % 2 ? 0.018 : -0.018), o[1], o[2] + 0.004], rot: [0, a, q % 2 ? -0.7 : 0.7], s: [0.021, 0.013, 0.006], c: q % 2 ? '#7ED08A' : '#A2E39A', sway: 0.04 * q }, 6); } } });
  }
  if (p.letrero) {
    const w = 1.22, q = 0.27, sh = new THREE.Shape(); sh.moveTo(-w, 0); sh.bezierCurveTo(-w - 0.13, q * 0.2, -w - 0.1, q * 0.9, -w + 0.1, q * 0.86); sh.bezierCurveTo(-w * 0.62, q * 0.82, -w * 0.4, q * 1.3, 0, q * 1.34); sh.bezierCurveTo(w * 0.4, q * 1.3, w * 0.62, q * 0.82, w - 0.1, q * 0.86); sh.bezierCurveTo(w + 0.1, q * 0.9, w + 0.13, q * 0.2, w, 0); sh.bezierCurveTo(w + 0.13, -q * 0.2, w + 0.1, -q * 0.9, w - 0.1, -q * 0.86); sh.bezierCurveTo(w * 0.62, -q * 0.82, w * 0.4, -q * 0.98, 0, -q); sh.bezierCurveTo(-w * 0.4, -q * 0.98, -w * 0.62, -q * 0.82, -w + 0.1, -q * 0.86); sh.bezierCurveTo(-w - 0.1, -q * 0.9, -w - 0.13, -q * 0.2, -w, 0);
    const b = new Geo(); b.extrude(sh, 0.07, { c: { y: ['#F2B23E', '#FFE08A'] } }, 0.022, 10); b.extrude(sh, 0.05, { at: [0, 0.004, 0.022], s: [0.955, 0.86, 1], c: { y: ['#DE4A80', '#FF7FA8'] } }, 0.01, 10);
    side(k => { const f = new Geo(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; f.ball(1, { at: [Math.sin(a) * 0.058, Math.cos(a) * 0.058, 0], rot: [0, 0, -a], s: [0.038, 0.052, 0.016], c: { y: ['#FFD35C', '#FFF3B8'] } }, 8); } f.ball(0.03, { at: [0, 0, 0.012], s: [1, 1, 0.6], c: '#FF8A4C' }, 8); b.merge(f, { at: [k * 1.13, 0.01, 0.058] }); });
    h.merge(b, { at: SIGN.at, rot: [SIGN.lean, 0, 0] }); side(k => cane(h, [k * 0.86, ROOF.top - 0.06, -0.72], [k * 0.86, SIGN.at[1] - 0.12, SIGN.at[2] - 0.04], 0.032));
  }
  return { hard: h, soft: s };
}
const SIGN = { at: [0, 3.33, -0.6] as V3, lean: -0.14 };

// ───────────────────────── what is painted with letters ─────────────────────────

const FONT = "'DynaPuff Variable', 'DynaPuff', ui-rounded, 'Trebuchet MS', sans-serif";
type Brush = (x: CanvasRenderingContext2D, w: number, h: number) => void;
/** A flat picture painted with a brush, once its letters have arrived. Looks to +z. */
function painted(w: number, h: number, px: number, paint: Brush): THREE.Mesh {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round((px * h) / w);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const go = (): void => { const x = c.getContext('2d'); if (!x) return; x.clearRect(0, 0, c.width, c.height); x.save(); paint(x, c.width, c.height); x.restore(); tex.needsUpdate = true; };
  go(); void document.fonts?.load(`700 64px ${FONT}`).then(go, () => undefined);
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), softMaterial({ map: tex, vertexColors: false, transparent: true, depthWrite: false, wrap: 0.4 }));
}
const signFace: Brush = (x, w, h) => {
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.font = `800 ${h * 0.56}px ${FONT}`;
  const text = 'Aguas frescas', y = h * 0.54, fill = x.createLinearGradient(0, h * 0.2, 0, h * 0.85); fill.addColorStop(0, '#FFFEF6'); fill.addColorStop(0.55, '#FFF3C4'); fill.addColorStop(1, '#FFCE4F');
  x.lineWidth = h * 0.15; x.strokeStyle = '#8E2B62'; x.strokeText(text, w / 2 + h * 0.03, y + h * 0.045); x.strokeText(text, w / 2, y); x.fillStyle = fill; x.fillText(text, w / 2, y);
};
const chalkFace: Brush = (x, w, h) => {
  const chalk = (c: string, l: number): void => { x.strokeStyle = c; x.lineWidth = l; x.lineCap = 'round'; x.lineJoin = 'round'; };
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#FFF6DC'; x.font = `700 ${w * 0.235}px ${FONT}`; x.fillText('AGUAS', w / 2, h * 0.17);
  // a glass with its straw, and what is in it
  const gx = w * 0.5, top = h * 0.4, bot = h * 0.82; x.fillStyle = 'rgba(255,125,140,0.75)'; x.beginPath(); x.moveTo(gx - w * 0.165, top + h * 0.1); x.lineTo(gx + w * 0.165, top + h * 0.1); x.lineTo(gx + w * 0.135, bot); x.lineTo(gx - w * 0.135, bot); x.closePath(); x.fill();
  chalk('#FFFDF2', w * 0.022); x.beginPath(); x.moveTo(gx - w * 0.19, top); x.lineTo(gx - w * 0.14, bot); x.lineTo(gx + w * 0.14, bot); x.lineTo(gx + w * 0.19, top); x.stroke(); x.beginPath(); x.ellipse(gx, top, w * 0.19, h * 0.022, 0, 0, TAU); x.stroke();
  chalk('#FFD35C', w * 0.03); x.beginPath(); x.moveTo(gx + w * 0.02, top + h * 0.2); x.lineTo(gx + w * 0.11, top - h * 0.1); x.lineTo(gx + w * 0.23, top - h * 0.14); x.stroke();
  chalk('#A9E06A', w * 0.022); x.beginPath(); x.arc(gx - w * 0.2, top - h * 0.01, w * 0.105, 0, TAU); x.stroke(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; x.beginPath(); x.moveTo(gx - w * 0.2, top - h * 0.01); x.lineTo(gx - w * 0.2 + Math.cos(a) * w * 0.075, top - h * 0.01 + Math.sin(a) * w * 0.075); x.stroke(); }
  x.fillStyle = '#9BE0F2'; for (const [a, b, r] of [[0.17, 0.62, 0.03], [0.84, 0.56, 0.036], [0.8, 0.75, 0.024], [0.2, 0.8, 0.026]] as const) { x.beginPath(); x.moveTo(w * a, h * b - w * r * 1.9); x.quadraticCurveTo(w * (a + r * 1.3), h * b, w * a, h * b + w * r * 0.6); x.quadraticCurveTo(w * (a - r * 1.3), h * b, w * a, h * b - w * r * 1.9); x.fill(); }
};
/** The slate that stands in the sand, and the painted sign over the awning. */
export function standLetters(p: Params): THREE.Object3D {
  const g = new THREE.Group(), slate = painted(0.4, 0.52, 256, chalkFace); slate.position.set(SLATE.at[0], 0.36, SLATE.at[2]); slate.rotation.set(-0.16, SLATE.yaw, 0, 'YXZ'); slate.translateZ(0.034); g.add(slate);
  if (p.letrero) { const s = painted(2.12, 0.46, 1024, signFace); s.position.set(...SIGN.at); s.rotation.x = SIGN.lean; s.translateZ(0.056); s.translateY(0.012); g.add(s); }
  return g;
}
const SLATE = { at: [1.3, 0, 1.02] as V3, yaw: -0.22 };
function slateBoard(g: Geo): void {
  const w = new Geo(), f = new Geo(); lbox(f, 0.42, 0.54, 0.02, { c: '#2E5552' }, 0.006); for (const k of [-1, 1]) { lbox(f, 0.05, 0.64, 0.045, { at: [k * 0.225, 0, 0], c: grad2(HONEY) }, 0.012); lbox(f, 0.49, 0.05, 0.045, { at: [0, k * 0.285, 0], c: grad2(HONEY) }, 0.012); }
  w.merge(f, { at: [0, 0.36, 0], rot: [-0.16, 0, 0] }); for (const k of [-1, 1]) w.taper([[k * 0.2, 0.62, -0.05], [k * 0.21, 0, -0.26]], () => 0.018, { c: WOOD }, 2, 6); g.merge(w, { at: SLATE.at, rot: [0, SLATE.yaw, 0] });
}
/** The pig on its stool and the slate: what stands in the sand in front. */
export function standFront(): { pig: Geo; rest: Geo } {
  const rest = new Geo(); rest.merge(stool(STAND.pigH), { at: STAND.pig }); slateBoard(rest); return { pig: clayPig(), rest };
}

// ───────────────────────── props ─────────────────────────

function aguasStand(p: Params): Model {
  const { hard, soft } = standBody(p), front = standFront(), water = new Geo(), glass = new Geo();
  const pot = littlePot(); hard.merge(pot.pot, { at: STAND.pot, s: STAND.potS }); soft.merge(pot.plant, { at: [STAND.pot[0], 0.12 * STAND.potS, STAND.pot[2]], s: STAND.potS });
  hard.merge(front.rest); soft.merge(front.pig, { at: [STAND.pig[0], STAND.pigH, STAND.pig[2]], rot: [0, 0.35, 0] });
  USUAL.forEach(([id, c, light], i) => { const j = jar(id, c, light, i), at: V3 = [JAR.x[i]!, JAR.y, JAR.z]; soft.merge(j.solid, { at }); water.merge(j.water, { at }); glass.merge(j.glass, { at }); soft.merge(tapHandle(c), { at: [at[0] + HANDLE_AT[0], at[1] + HANDLE_AT[1], at[2] + HANDLE_AT[2]] }); });
  return {
    hard, soft, colliders: [[-1.25, 0.1, 0.52], [-0.62, 0.1, 0.55], [0, 0.05, 0.6], [0.62, 0.1, 0.55], [1.25, 0.1, 0.52], [STAND.pig[0], STAND.pig[2], 0.2], [STAND.pot[0], STAND.pot[2], 0.2], [SLATE.at[0], SLATE.at[2], 0.2], ...(p.macetas ? [[-1.98, 0.62, 0.24], [1.98, 0.62, 0.24]] as [number, number, number][] : [])], thumb: { y: 1.5, zoom: 1.05 },
    dyn: (): Dyn => { const g = new THREE.Group(), w = new THREE.Mesh(water.build(), JAR_WATER), c = new THREE.Mesh(glass.build(), CLEAR); c.renderOrder = 2; g.add(w, c); if (typeof document !== 'undefined') g.add(standLetters(p)); return { obj: g }; },
  };
}

/** A parasol that is a slice of fruit, on its cane. The top at `h`. */
function parasol(g: Geo, s: Geo, at: V3, r: number, h: number, k: (typeof SLICE_KINDS)[number], lean: number): void {
  const w = new Geo(), n = 10, drop = r * 0.36, ring = (a: number, b: number, c: ColorLike, seg = 40): void => { const y = (q: number): number => -drop * (q / r) ** 1.7; twoSided(w, () => surface([a, (a + b) / 2, b].map(q => Array.from({ length: seg }, (_, i) => { const t = (i / seg) * TAU; return [Math.sin(t) * q, y(q), Math.cos(t) * q] as V3; })), true), { c }, shade(c, 0.22)); };
  ring(0.004, r * 0.86, k.pith); ring(r * 0.86, r * 0.915, k.pith); ring(r * 0.915, r, k.rind);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, half = TAU / n / 2 - 0.045, rows: V3[][] = []; for (let j = 0; j <= 4; j++) { const q = r * lerp(0.12, 0.84, j / 4); rows.push([-1, -0.5, 0, 0.5, 1].map(u => { const t = a + u * half * Math.min(1, 0.55 + j * 0.2); return [Math.sin(t) * q, -drop * (q / r) ** 1.7 + 0.014 + 0.012 * (1 - u * u), Math.cos(t) * q] as V3; })); } w.add(surface(rows, false), { c: { fn: p => mix(lighten(k.pulp, 0.35), k.pulp, Math.hypot(p.x, p.z) / r) } }); }
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; bead(w, { at: [Math.sin(a) * r * 1.0, -drop - 0.028, Math.cos(a) * r * 1.0], s: [0.017, 0.03, 0.017], c: CREAM, sway: 0.08 }, 5, 4); }
  w.ball(0.03, { at: [0, 0.03, 0], c: GOLD }, 8); const top: V3 = [at[0] + Math.sin(lean) * -h * 0.12, at[1] + h, at[2]]; s.merge(w, { at: top, rot: [0.05, 0.3, lean] }); cane(g, at, top, 0.026);
}
function smallTable(g: Geo, at: V3, r: number, h: number, c: ColorLike): void {
  const w = new Geo(); w.turned([[0, h - 0.045], [r * 0.96, h - 0.045], [r, h - 0.028], [r * 0.985, h], [0, h]], { c: { y: [shade(c, 0.12), lighten(c, 0.1)] } }, 28, 2); w.ring(r * 0.99, 0.013, { at: [0, h - 0.02, 0], c: HONEY }, 28, 6);
  w.turned([[0.03, 0.05], [0.036, h * 0.5], [0.07, h - 0.05]], { c: grad2(BAMBOO) }, 10, 3); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; w.taper([[Math.sin(a) * 0.02, 0.13, Math.cos(a) * 0.02], [Math.sin(a) * r * 0.45, 0.07, Math.cos(a) * r * 0.45], [Math.sin(a) * r * 0.72, 0.015, Math.cos(a) * r * 0.72]], () => 0.022, { c: BAMBOO }, 5, 6); }
  g.merge(w, { at });
}
/** A glass somebody left on a table. */
function lefty(g: Geo, at: V3, c: ColorLike, k: (typeof SLICE_KINDS)[number]): void {
  g.turned([[0, 0], [0.04, 0], [0.046, 0.01], [0.052, 0.1], [0, 0.1]], { at, c: { y: [c, lighten(c, 0.25)] } }, 14, 2); g.ring(0.054, 0.006, { at: [at[0], at[1] + 0.128, at[2]], c: '#FFFFFF' }, 16, 5); g.turned([[0.05, 0.09], [0.054, 0.128]], { at, c: '#E9F7FF' }, 14, 1);
  g.cyl(0.034, 0.034, 0.011, { at: [at[0] + 0.05, at[1] + 0.135, at[2] + 0.018], rot: [Math.PI / 2, 0, 0.3], c: k.pulp }, 12); g.cyl(0.007, 0.007, 0.13, { at: [at[0] - 0.012, at[1] + 0.14, at[2]], rot: [0, 0, -0.35], c: ROSA }, 5);
}
function aguasTables(): Model {
  const g = new Geo(), s = new Geo();
  smallTable(g, [-0.4, 0, -0.16], 0.3, 0.42, '#7FD6CD'); parasol(g, s, [-0.4, 0.4, -0.16], 0.6, 1.02, SLICE_KINDS[1], 0.09); lefty(s, [-0.53, 0.42, -0.02], '#FF5D6E', SLICE_KINDS[0]); lefty(s, [-0.24, 0.42, -0.02], '#FFAA28', SLICE_KINDS[2]);
  smallTable(g, [0.52, 0, 0.3], 0.26, 0.36, '#FFB3A6'); parasol(g, s, [0.52, 0.34, 0.3], 0.5, 0.86, SLICE_KINDS[0], -0.12); lefty(s, [0.44, 0.36, 0.43], '#A9DE58', SLICE_KINDS[1]);
  for (const [x, z, c] of [[-0.86, 0.12, '#FF9E8A'], [-0.12, 0.36, '#FFD27A'], [0.86, 0.68, '#7FD6CD']] as const) { const h = 0.23, r = 0.135; g.turned([[0, h - 0.04], [r * 0.92, h - 0.04], [r, h - 0.026], [r * 0.96, h], [0, h + 0.006]], { at: [x, 0, z], c: grad2(c) }, 18, 2); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.3; g.taper([[x + Math.sin(a) * r * 0.55, h - 0.04, z + Math.cos(a) * r * 0.55], [x + Math.sin(a) * r * 0.9, 0, z + Math.cos(a) * r * 0.9]], () => 0.016, { c: BAMBOO }, 2, 6); } }
  return { hard: g, soft: s, colliders: [[-0.4, -0.16, 0.32], [0.52, 0.3, 0.28], [-0.86, 0.12, 0.14], [-0.12, 0.36, 0.14], [0.86, 0.68, 0.14]], thumb: { y: 0.8 } };
}

const FLOW = streamMaterial('#FF8FA0');
/** A little fountain of agua fresca: a tiled basin, a bowl, a pineapple on top and eight threads of water. */
function aguasFountain(): Model {
  const g = new Geo(), s = new Geo(), R = 0.5;
  g.turned([[0, 0], [R + 0.05, 0], [R + 0.06, 0.02], [R + 0.05, 0.05], [R + 0.015, 0.06]], { c: grad('#F2D9B0') }, 30, 2); g.cyl(R, R, 0.27, { at: [0, 0.18, 0], c: '#FFF8EA' }, 40, true);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, w = new Geo(); const k = i % 2; w.add(new THREE.CircleGeometry(0.066, 14), { c: k ? '#FFC23E' : BLUE }); w.add(new THREE.CircleGeometry(0.048, 12), { at: [0, 0, 0.001], c: '#FFFBF1' }); for (let j = 0; j < 5; j++) { const b = (j / 5) * TAU; w.ball(1, { at: [Math.sin(b) * 0.021, Math.cos(b) * 0.021, 0.002], s: [0.0135, 0.0135, 0.003], c: k ? '#FF7F6B' : '#3FB9B2' }, 6); } g.merge(w, { at: [Math.sin(a) * (R + 0.002), 0.185, Math.cos(a) * (R + 0.002)], rot: [0, a, 0] }); }
  for (const y of [0.075, 0.295]) g.ring(R + 0.003, 0.0125, { at: [0, y, 0], c: BLUE }, 36, 5); g.turned([[R - 0.055, 0.2], [R - 0.05, 0.31], [R - 0.03, 0.335], [R + 0.02, 0.338], [R + 0.032, 0.32], [R + 0.01, 0.3]], { c: { y: ['#E9C68E', '#FFE3B0'] } }, 34, 2);
  g.turned([[0.13, 0.1], [0.1, 0.24], [0.062, 0.42], [0.075, 0.56], [0.12, 0.64], [0.24, 0.7], [0.292, 0.765], [0.3, 0.79], [0.275, 0.79], [0.22, 0.735], [0, 0.72]], { c: { y: ['#E9C68E', '#FFF1D2'] } }, 28, 3); g.ring(0.288, 0.011, { at: [0, 0.772, 0], c: BLUE }, 28, 5); g.ring(0.073, 0.013, { at: [0, 0.5, 0], c: BLUE }, 16, 5);
  g.turned([[0.06, 0.73], [0.05, 0.8], [0.075, 0.86], [0, 0.87]], { c: '#FFF1D2' }, 14, 2); s.merge(fruitFigure('pina'), { at: [0, 0.855, 0], s: 0.92 });
  const slices: [number, number, number, number][] = [[0.5, 0.33, 0, 0.2], [2.3, 0.3, 1, 1.0], [4.1, 0.34, 2, 0.5], [5.4, 0.27, 0, 2.2]]; for (const [a, d, k, t] of slices) { const w = SLICE_KINDS[k]!, f = new Geo(); f.cyl(0.062, 0.062, 0.012, { c: w.rind }, 16); f.disc(0.055, { at: [0, 0.0068, 0], c: w.pith }, 16); for (let i = 0; i < 6; i++) { const q = (i / 6) * TAU; f.ball(1, { at: [Math.sin(q) * 0.028, 0.007, Math.cos(q) * 0.028], rot: [0, q, 0], s: [0.0115, 0.002, 0.018], c: w.pulp }, 6); } s.merge(f, { at: [Math.sin(a) * d, 0.262, Math.cos(a) * d], rot: [0.04, t, 0] }); }
  return {
    hard: g, soft: s, radius: 0.55, thumb: { y: 0.6 },
    dyn: (): Dyn => {
      const w = new Geo(), f = new Geo(), pool = { c: { fn: (p: THREE.Vector3) => mix('#FF6E82', '#FFB9C0', Math.hypot(p.x, p.z) * 1.7) } as Paint };
      w.add(new THREE.RingGeometry(0.0001, R - 0.05, 32, 6).rotateX(-Math.PI / 2), { at: [0, 0.258, 0], ...pool }); w.add(new THREE.RingGeometry(0.0001, 0.262, 26, 4).rotateX(-Math.PI / 2), { at: [0, 0.768, 0], ...pool });
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2, d = (r: number, y: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r]; f.taper([d(0.285, 0.8), d(0.335, 0.79), d(0.375, 0.66), d(0.395, 0.46), d(0.4, 0.255)], t => 0.0135 + t * 0.004, { c: '#FF9AA8' }, 12, 6, false); }
      const obj = new THREE.Group(), pm = new THREE.Mesh(w.build(), JAR_WATER), fm = new THREE.Mesh(f.build(), FLOW); obj.add(pm, fm); const rings: THREE.Mesh[] = [], rg = new THREE.RingGeometry(0.8, 1, 20).rotateX(-Math.PI / 2);
      for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: '#FFE3E6', transparent: true, opacity: 0, depthWrite: false })); obj.add(m); rings.push(m); }
      return { obj, update: (_dt, t) => { rings.forEach((m, i) => { const k = (t * 0.7 + i / 4) % 1, a = ((i * 2 + Math.floor(t * 0.7 + i / 4)) % 8 / 8) * TAU + 0.2; m.position.set(Math.sin(a) * 0.4, 0.263, Math.cos(a) * 0.4); m.scale.setScalar(0.015 + k * 0.075); (m.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - k); }); } };
    },
  };
}

defineModels({ aguas_stand: aguasStand, aguas_tables: aguasTables, aguas_fountain: aguasFountain });
export type { Part };
