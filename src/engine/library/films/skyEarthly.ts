/** Water and fire: the cloud that fills, the wheel of the water, the volcano outside and inside, its instruments, and the corn that grows on its soil. */
import * as THREE from 'three';
import type { Geo, V3 } from '../../kit/geo';
import { clamp01, hash01, lerp, smoothstep } from '../../kit/math';
import { lighten, mix, type ColorLike } from '../../kit/palette';
import { MAT, softMaterial } from '../../kit/material';
import { HALO, LIT, VEIL, band } from '../lunaria/kit';
import { WHITE, ridge, type CutoutDef, type PaperThing } from '../paperKit';
import { glide, num, recall, shine } from './skyKit';

type Pts = [number, number][];
type Part = PaperThing['parts'][number];

// ───────────────────────────── water ─────────────────────────────

/** `fill` 0 … 1: how many drops are in it, from white to grey. */
const rainCloud: PaperThing = {
  parts: [
    { build: (g, _c, o) => {
      const k = num(o?.fill, 0), lo = mix('#C6DDF6', '#5F6FA6', k), hi = mix('#FFFFFF', '#A9B6DA', k);
      for (const [x, y, z, r] of [[0, 0.42, 0, 0.36], [-0.42, 0.32, 0.02, 0.27], [0.44, 0.32, 0.02, 0.28], [-0.2, 0.62, -0.05, 0.27], [0.2, 0.66, -0.06, 0.3], [-0.72, 0.24, 0, 0.17], [0.74, 0.24, 0, 0.18], [0.02, 0.28, 0.08, 0.27]] as const) g.ball(r, { at: [x, y, z], s: [1.06, 1, 0.55], c: { y: [lo, hi] } }, 18);
    }, mat: MAT.plush },
    ...Array.from({ length: 7 }, (_, i): Part => ({ build: g => { g.turned([[0, -0.05], [0.036, -0.03], [0.042, 0], [0.022, 0.045], [0, 0.085]], { c: { y: ['#4FA9E8', '#C4EDFC'] }, glow: 0.4 }, 10, 3); }, mat: LIT })),
  ],
  move(p, t, o) {
    const k = num(o.fill, 0);
    p[0]!.scale.set(1 + 0.012 * Math.sin(t * 1.1), 1 + 0.018 * Math.sin(t * 1.4), 1);
    for (let i = 0; i < 7; i++) { const m = p[i + 1]!; m.visible = i < 1 + k * 6.5; m.position.set((((i * 0.37) % 1) - 0.5) * 1.15, 0.26 + ((i * 0.53) % 1) * 0.3 + Math.sin(t * 1.6 + i * 2) * 0.03, 0.27 - Math.abs((((i * 0.37) % 1) - 0.5)) * 0.2); m.scale.setScalar(1.15); }
  },
};
/** The wheel of the water: up from the sea, over with the wind, down as rain, and home along the river. Each arrow shines in turn. */
const waterWheel: PaperThing = {
  parts: ([
    [[[-1.75, 0.62], [-1.86, 1.05], [-1.7, 1.5], [-1.45, 1.8]], '#FFE9A0', '#FFC24E'], [[[-0.98, 2.12], [-0.35, 2.3], [0.35, 2.3], [0.92, 2.14]], '#FFFFFF', '#D6E6FA'],
    [[[1.45, 1.8], [1.72, 1.5], [1.84, 1.1], [1.72, 0.72]], '#A8E2FA', '#4FA9E8'], [[[1.05, 0.34], [0.4, 0.16], [-0.35, 0.16], [-1.0, 0.36]], '#8FE0EE', '#2F9FD0'],
  ] as [Pts, string, string][]).map(([pts, a, b]): Part => ({ build: g => arrow(g, pts, 0.062, a, b), mat: LIT })),
  move(p, t) { const u = (t * 0.55) % 4; p.forEach((m, i) => { const d = Math.min(Math.abs(u - i - 0.5), 4 - Math.abs(u - i - 0.5)), k = smoothstep(0.75, 0.1, d); m.scale.setScalar(1 + 0.05 * k); m.position.set(0, -0.045 * k, 0.1 * k); }); },
};
function arrow(g: Geo, pts: Pts, w: number, a: ColorLike, b: ColorLike): void {
  const [p, q] = [pts[pts.length - 2]!, pts[pts.length - 1]!], l = Math.hypot(q[0] - p[0], q[1] - p[1]), dx = (q[0] - p[0]) / l, dy = (q[1] - p[1]) / l;
  const head = (e: number): Pts => [[q[0] - dx * (0.02 + e) - dy * (w * 2.5 + e * 1.5), q[1] - dy * (0.02 + e) + dx * (w * 2.5 + e * 1.5)], [q[0] + dx * (0.24 + e * 1.7), q[1] + dy * (0.24 + e * 1.7)], [q[0] - dx * (0.02 + e) + dy * (w * 2.5 + e * 1.5), q[1] - dy * (0.02 + e) - dx * (w * 2.5 + e * 1.5)]];
  g.extrude(band(pts, t => w * (0.55 + 0.45 * t) + 0.024, 24), 0.012, { at: [0, 0, -0.012], c: WHITE, glow: 0.5 }, 0); g.extrude(head(0.026), 0.012, { at: [0, 0, -0.012], c: WHITE, glow: 0.5 }, 0);
  g.extrude(band(pts, t => w * (0.55 + 0.45 * t), 24), 0.014, { c: b, glow: 0.4 }, 0); g.extrude(head(0), 0.014, { at: [0, 0, 0.002], c: b, glow: 0.4 }, 0);
  g.extrude(band(pts, t => w * 0.3 * (0.55 + 0.45 * t), 24), 0.008, { at: [0, 0, 0.012], c: a, glow: 0.6 }, 0);
}
const WATER = softMaterial({ wrap: 0.9, rim: 0.8, selfGlow: 0.3, transparent: true, opacity: 0.42, depthWrite: false });
/** A tall glass of water (somebody small can stand in it). */
const waterGlass: PaperThing = {
  parts: [
    { build: g => { g.cyl(0.33, 0.27, 0.64, { at: [0, 0.34, 0], c: { y: ['#3FA6E6', '#7FD6F6'] } }, 30); }, mat: WATER },
    { build: g => { g.cyl(0.29, 0.29, 0.035, { at: [0, 0.018, 0], c: WHITE }, 30); for (const [x, h] of [[-0.24, 0.5], [-0.17, 0.3]] as const) g.capsule(0.014, h, { at: [x, 0.55, 0.27], rot: [0, 0, 0.07], c: WHITE }, 6); g.cyl(0.395, 0.33, 0.29, { at: [0, 0.8, 0], c: '#DDF4FF' }, 30, true); }, mat: WATER },
    { build: g => { g.ring(0.386, 0.014, { at: [0, 0.95, 0], c: WHITE, glow: 0.5 }, 36, 6); g.ring(0.32, 0.01, { at: [0, 0.66, 0], c: '#E6FBFF', glow: 0.5 }, 36, 5); }, mat: LIT },
  ],
};
/** The drop when the Sun has made it so light that it floats: a curl of thin paper. (Real vapour cannot be seen; the film says so.) */
const vaporDrop: CutoutDef = {
  face: [0, 0.4, 0.26], fs: 0.86, h: 0.95, float: 0.16, mat: VEIL,
  build: (g, c) => {
    for (const [x, y, z, r] of [[0, 0.38, 0, 0.29], [-0.24, 0.26, -0.03, 0.17], [0.24, 0.27, -0.03, 0.18], [0.03, 0.66, -0.04, 0.17]] as const) g.ball(r, { at: [x, y, z], s: [1, 1, 0.8], c: { y: [c, lighten(c, 0.6)] } }, 18);
    g.taper([[0.03, 0.74, -0.03], [-0.06, 0.88, -0.02], [0.04, 0.99, 0], [0.13, 0.93, 0.02], [0.08, 0.87, 0.03]], t => 0.066 * (1 - t * 0.75), { c: lighten(c, 0.5) }, 18, 8);
  },
};

// ───────────────────────────── smoke and ash ─────────────────────────────

/** Puffs that come out of a crater, one after the other, grow and go with the wind. */
const puffs = (n: number, col: (o: Readonly<Record<string, string | number | boolean>>) => [ColorLike, ColorLike]): Part[] => Array.from({ length: n }, (_, i): Part => ({
  build: (g, _c, o) => {
    const [a, b] = col(o ?? {}), k = hash01(i * 3.7);
    for (const [x, y, r] of [[0, 0, 0.17], [-0.15, -0.03, 0.12], [0.15, -0.02, 0.13], [0.05 + k * 0.05, 0.12, 0.12], [-0.08, 0.1, 0.1]] as const) g.add(new THREE.CircleGeometry(r + 0.014, 16), { at: [x, y, -0.05], c: WHITE, glow: 0.2 });
    for (const [x, y, r] of [[0, 0, 0.17], [-0.15, -0.03, 0.12], [0.15, -0.02, 0.13], [0.05 + k * 0.05, 0.12, 0.12], [-0.08, 0.1, 0.1]] as const) g.ball(1, { at: [x, y, 0.012], s: [r, r, 0.05], c: { y: [a, b] } }, 8);
  }, mat: LIT,
}));
function blow(p: THREE.Object3D[], from: number, n: number, t: number, at: V3, k: number, o: { high: number; wind: number; size: number; pace: number }): void {
  for (let i = 0; i < n; i++) {
    const m = p[from + i]!, u = (t * o.pace + i / n) % 1, live = clamp01(k * 1.15);
    m.visible = live > 0.03;
    if (!m.visible) continue;
    const h = Math.pow(u, 0.72) * o.high * lerp(0.45, 1, k), s = o.size * lerp(0.28, 1.5, u) * lerp(0.6, 1, k) * smoothstep(0, 0.09, u) * smoothstep(1, 0.8, u);
    m.position.set(at[0] + o.wind * u * u + Math.sin(i * 2.4 + t * 0.6) * 0.05 * u, at[1] + h, at[2] + 0.02 + (i % 3) * 0.035);
    m.rotation.z = Math.sin(t * 0.5 + i) * 0.25; m.scale.setScalar(Math.max(0.001, s));
  }
}
const cloudColors = (o: Readonly<Record<string, string | number | boolean>>): [ColorLike, ColorLike] => { const k = num(o.ash, 0); return [mix('#C9D2EC', '#6E6684', k), mix('#FFFFFF', '#A9A0B8', k)]; };

// ───────────────────────────── the volcano from outside ─────────────────────────────

const PH = 1.62;
/** The outline of the mountain that smokes. */
const cone = (e: number): Pts => [[-1.78 - e, 0], [-1.3, PH * 0.2 + e * 0.6], [-0.86, PH * 0.5 + e * 0.8], [-0.5, PH * 0.79 + e], [-0.23 - e * 0.5, PH + e], [-0.1, PH * 0.965 + e], [0.08, PH * 0.955 + e], [0.2 + e * 0.5, PH * 0.985 + e], [0.46, PH * 0.77 + e], [0.84, PH * 0.47 + e * 0.8], [1.3, PH * 0.18 + e * 0.6], [1.78 + e, 0]];
/** Popocatépetl. `smoke` 0 … 1 = its little cloud; `ash` 0 … 1 = how grey it is. */
const popo: PaperThing = {
  parts: [
    { build: g => {
      g.extrude(cone(0.03), 0.014, { at: [0, 0, -0.02], c: WHITE }, 0); g.extrude(cone(0), 0.014, { c: { y: ['#7F92C8', '#A99CD0'] } }, 0);
      // folds down its sides
      for (const [x, y, dx, l, w] of [[-0.42, 0.8, -0.34, 0.5, 0.05], [0.36, 0.78, 0.34, 0.52, 0.055], [-0.12, 0.7, -0.1, 0.46, 0.04], [0.12, 0.62, 0.12, 0.4, 0.045], [-0.72, 0.5, -0.3, 0.3, 0.05], [0.74, 0.46, 0.34, 0.28, 0.05]] as const) g.extrude(band([[x, PH * y], [x + dx * 0.5, PH * y - l * 0.5], [x + dx, PH * y - l]], t => w * Math.sin(Math.PI * clamp01(t * 0.94 + 0.03)), 14), 0.006, { at: [0, 0, 0.012], c: '#8C86C4' }, 0);
      // snow that runs down in tongues
      const snow: Pts = [[-0.23, PH], [-0.1, PH * 0.965], [0.08, PH * 0.955], [0.2, PH * 0.985], [0.46, PH * 0.77], [0.53, PH * 0.68], [0.41, PH * 0.7], [0.33, PH * 0.55], [0.23, PH * 0.69], [0.1, PH * 0.6], [0.0, PH * 0.72], [-0.12, PH * 0.56], [-0.22, PH * 0.7], [-0.36, PH * 0.58], [-0.42, PH * 0.7], [-0.57, PH * 0.69], [-0.5, PH * 0.79]];
      g.extrude(snow, 0.01, { at: [0, 0, 0.016], c: { y: ['#DCE6FA', '#FFFFFF'] }, glow: 0.2 }, 0);
      g.ball(1, { at: [-0.01, PH * 0.972, 0.024], s: [0.19, 0.036, 0.006], c: '#6E5E92' }, 20);
      // the forest at its feet
      ridge(g, 1.86, x => 0.13 + 0.045 * Math.sin(x * 5.2) + 0.05 * Math.abs(Math.sin(x * 13)), { y: ['#4FA98A', '#8AD0A0'] }, 0.05, 80, 0.018);
    } },
    { build: g => shine(g, 0.4, [0, 0, 0], '#FF9C5A', 0.4), mat: HALO, at: [0, PH, 0.01] },
    ...puffs(7, cloudColors),
  ],
  move(p, t, o) {
    const { v, dt } = recall('popo', t, [num(o.smoke, 0.3)]); v[0] = glide(v[0]!, num(o.smoke, 0.3), 1.4, dt);
    p[1]!.visible = num(o.ash, 0) > 0.5;
    blow(p, 2, 7, t, [0, PH * 0.99, -0.03], v[0]!, { high: 1.05, wind: 0.75, size: 1.15, pace: 0.11 });
  },
};

// ───────────────────────────── the volcano, cut like a cake ─────────────────────────────

const G0 = 0.92, TOP = 2.2; // the ground outside and the crater
const slope = (y: number): number => 0.15 + 1.32 * Math.pow((TOP - y) / (TOP - G0), 1.25);
const side = (s: number, y0: number, y1: number, n = 10): Pts => Array.from({ length: n + 1 }, (_, i) => { const y = lerp(y0, y1, i / n); return [s * slope(y), y] as [number, number]; });
/**
 * `magma` 0 … 1 = how high it has come up; `bubbles` = the gas in it; `ash` 0 … 1 = the column that comes out;
 * `lava` 0 … 1 = how far it has run down.
 */
const volcanoCut: PaperThing = {
  parts: [
    { build: g => {
      const all = (e: number): Pts => [[-1.98 - e, -e * 0.0], [-1.98 - e, G0 + e * 0.6], ...side(-1, G0 + 0.02, TOP).map(([x, y]) => [x - e * 0.9, y + e * 0.7] as [number, number]), [-0.05, TOP - 0.1], [0.05, TOP - 0.1], ...side(1, TOP, G0 + 0.02).map(([x, y]) => [x + e * 0.9, y + e * 0.7] as [number, number]), [1.98 + e, G0 + e * 0.6], [1.98 + e, 0]];
      g.extrude(all(0.032), 0.05, { at: [0, 0, -0.06], c: WHITE }, 0); g.extrude(all(0), 0.03, { at: [0, 0, -0.03], c: '#B97F5C' }, 0);
      // skirts of ash and old lava, one over the other: every eruption left one
      [0, 0.17, 0.36, 0.55, 0.76, 0.98].forEach((d, i) => { const half = side(1, G0 + d, TOP - 0.01).map(([x, y]) => [x, y - d] as [number, number]); g.extrude([...half.map(([x, y]) => [-x, y] as [number, number]), ...half.reverse()], 0.008, { at: [0, 0, -0.008 + i * 0.006], c: { y: [['#8E5E4E', '#A87058'], ['#D39A6C', '#E2B083'], ['#9A6450', '#B27C5E'], ['#DBA678', '#E9BE92'], ['#A06A54', '#BC8466'], ['#E2B083', '#F0CBA0']][i] as [string, string] } }, 0); });
      // under the ground: beds of rock
      const bed = (y: number, c: [ColorLike, ColorLike], z: number, s: number): void => { const pts: Pts = [[-1.98, 0]]; for (let i = 0; i <= 40; i++) { const x = lerp(-1.98, 1.98, i / 40); pts.push([x, y + 0.028 * Math.sin(x * 2.6 + s) + 0.012 * Math.sin(x * 7 + s * 2)]); } pts.push([1.98, 0]); g.extrude(pts, 0.008, { at: [0, 0, z], c: { y: c } }, 0); };
      bed(G0 - 0.03, ['#C08A64', '#D9A67A'], 0.034, 0); bed(G0 * 0.74, ['#8E5A56', '#A86E5E'], 0.04, 1.4); bed(G0 * 0.47, ['#6A4256', '#84505A'], 0.046, 2.9); bed(G0 * 0.2, ['#4E3250', '#643E56'], 0.052, 4.1);
      for (let i = 0; i < 16; i++) { const x = (hash01(i * 3.3) * 2 - 1) * 1.85, y = 0.06 + hash01(i * 5.1) * 0.68; if (Math.abs(x) > 0.95) g.ball(1, { at: [x, y, 0.062], s: [0.03 + 0.04 * hash01(i), 0.022 + 0.022 * hash01(i + 9), 0.006], rot: [0, 0, hash01(i * 7) - 0.5], c: lighten(y > 0.45 ? '#A87468' : '#7E566A', 0.2) }, 7); }
      // the room of the magma and the chimney, still dark
      g.add(new THREE.CircleGeometry(1, 40), { at: [0, 0.36, 0.066], s: [0.86, 0.285, 1], c: '#F2D0A8' }); g.add(new THREE.CircleGeometry(1, 40), { at: [0, 0.36, 0.072], s: [0.825, 0.255, 1], c: { y: ['#3E2440', '#5E3448'] } });
      g.extrude([[-0.125, 0.5], [0.125, 0.5], [0.085, 1.1], [0.1, TOP - 0.02], [-0.1, TOP - 0.02], [-0.085, 1.1]], 0.01, { at: [0, 0, 0.055], c: '#F2D0A8' }, 0); g.extrude([[-0.1, 0.5], [0.1, 0.5], [0.062, 1.1], [0.078, TOP - 0.015], [-0.078, TOP - 0.015], [-0.062, 1.1]], 0.01, { at: [0, 0, 0.066], c: '#5E3448' }, 0);
      // grass outside, and pines on the slope
      for (const s of [-1, 1]) { g.extrude([[s * 1.46, G0 - 0.02], [s * 1.98, G0 - 0.02], [s * 1.98, G0 + 0.05], [s * 1.5, G0 + 0.06]], 0.05, { at: [0, 0, 0.02], c: { y: ['#5FB267', '#9BE08A'] } }, 0); for (const [x, h] of [[1.86, 0.24], [1.66, 0.3], [1.5, 0.2]] as const) for (const [k, w] of [[0, 1], [0.32, 0.72], [0.58, 0.46]] as const) g.extrude([[-0.1 * w * h * 3.4, 0], [0.1 * w * h * 3.4, 0], [0, h * 0.46]], 0.016, { at: [s * x, G0 + 0.05 + h * k, 0.05 + k * 0.02], c: { y: ['#3F9A78', '#7FD0A0'] } }, 0); }
    } },
    { build: g => { g.add(new THREE.RingGeometry(0, 1, 40, 5), { at: [0, 0, 0.01], s: [0.8, 0.232, 1], c: { fn: q => lerpFire(clamp01(1 - Math.hypot(q.x, q.y))) }, glow: 0.8 }); for (let i = 0; i < 9; i++) g.ball(1, { at: [Math.cos(i * 2.4) * 0.52 * Math.sqrt((i + 1) / 9), Math.sin(i * 2.4) * 0.15 * Math.sqrt((i + 1) / 9), 0.012], s: [0.09, 0.02, 0.003], c: '#FFE27A', glow: 0.9 }, 6); }, mat: LIT, at: [0, 0.36, 0.076] },
    { build: g => { g.extrude([[-0.086, 0], [0.086, 0], [0.05, 0.36], [0.05, 0.95], [0.056, 1], [0, 1.02], [-0.056, 1], [-0.05, 0.95], [-0.05, 0.36]], 0.012, { c: { y: ['#FF8A3A', '#FFD25E'] }, glow: 0.9 }, 0); g.extrude(band([[0, 0.02], [0.012, 0.5], [0, 0.97]], () => 0.016, 12), 0.006, { at: [0, 0, 0.01], c: '#FFF0A8', glow: 1 }, 0); }, mat: LIT, at: [0, 0.5, 0.08] },
    { build: g => shine(g, 0.62, [0, 0, 0], '#FF7A3A', 0.42), mat: HALO, at: [0, 0.56, 0.1] },
    ...[-1, 1].map((s): Part => ({ build: g => { const pts: Pts = Array.from({ length: 9 }, (_, i) => { const y = lerp(TOP, G0 + 0.05, i / 8); return [s * (slope(y) + 0.012) - s * 0.12, y - TOP] as [number, number]; }); g.extrude(band(pts, t => 0.052 + 0.03 * t + 0.012 * Math.sin(t * 19), 26), 0.02, { c: { y: ['#F0503A', '#FF9A3E'] }, glow: 0.9 }, 0); g.extrude(band(pts, t => 0.018 + 0.012 * t, 26), 0.01, { at: [0, 0, 0.016], c: '#FFE27A', glow: 1 }, 0); g.ball(1, { at: [pts[8]![0], pts[8]![1], 0.004], s: [0.15, 0.062, 0.02], c: '#F0503A', glow: 0.9 }, 16); }, mat: LIT, at: [s * 0.12, TOP, 0.07] })),
    ...Array.from({ length: 10 }, (_, i): Part => ({ build: g => { g.ball(1, { s: [0.034 + 0.016 * (i % 3), 0.034 + 0.016 * (i % 3), 0.01], c: '#FFF3C0', glow: 1 }, 9); g.ball(1, { at: [-0.01, 0.012, 0.008], s: [0.012, 0.012, 0.004], c: WHITE, glow: 1 }, 6); }, mat: LIT })),
    ...puffs(8, () => ['#7A7090', '#B9B0C6']),
    ...Array.from({ length: 6 }, (): Part => ({ build: g => { g.ball(0.034, { c: '#FFB648', glow: 1 }, 8); }, mat: LIT })),
  ],
  move(p, t, o) {
    const to = [num(o.magma, 0), num(o.ash, 0), num(o.lava, 0), num(o.bubbles, 0)], { v, dt } = recall('cut', t, to);
    v[0] = glide(v[0]!, to[0]!, 1.1, dt); v[1] = glide(v[1]!, to[1]!, 1.2, dt); v[2] = glide(v[2]!, to[2]!, 0.8, dt); v[3] = glide(v[3]!, to[3]!, 2, dt);
    const [m, ash, lava, gas] = v as [number, number, number, number], beat = Math.sin(t * 2.1) * 0.5 + 0.5;
    p[1]!.scale.set(1 + 0.012 * beat, 1 + 0.05 * beat, 1); p[2]!.scale.y = Math.max(0.001, m * (TOP - 0.5) * (1 + 0.012 * Math.sin(t * 5))); p[2]!.visible = m > 0.02;
    p[3]!.scale.setScalar(0.92 + 0.1 * beat);
    for (const i of [4, 5]) { p[i]!.visible = lava > 0.03; p[i]!.scale.setScalar(Math.max(0.001, lava)); }
    const h = m * (TOP - 0.5);
    for (let i = 0; i < 10; i++) { // from the room, through the chimney
      const q = p[6 + i]!, u = (t * (0.16 + 0.05 * (i % 3)) + i * 0.31) % 1, x0 = (hash01(i * 4.7) * 2 - 1) * 0.6, up = i % 2 === 0;
      q.visible = gas > 0.05 && (up || m < 2);
      const y = up ? lerp(0.3, 0.5 + h, u) : 0.22 + 0.28 * u, x = up ? lerp(x0, 0, smoothstep(0, 0.28, u)) + Math.sin(t * 3 + i) * 0.014 : x0 + Math.sin(t * 2 + i) * 0.02;
      q.position.set(x, y, 0.1); q.scale.setScalar(Math.max(0.001, gas * lerp(0.5, up ? 1.05 : 1.2, u) * smoothstep(0, 0.1, u) * smoothstep(1, 0.9, u)));
    }
    blow(p, 16, 8, t, [0, TOP - 0.02, -0.02], ash, { high: 0.98, wind: 0.6, size: 1.32, pace: 0.2 });
    for (let i = 0; i < 6; i++) { const q = p[24 + i]!, u = (t * 0.7 + i * 0.37) % 1, a = (hash01(i * 3.1 + Math.floor(t * 0.7 + i * 0.37)) - 0.5) * 1.5; q.visible = lava > 0.25; q.position.set(a * u * 0.9, TOP + 0.1 + 1.5 * u - 1.75 * u * u, 0.1); q.scale.setScalar(Math.max(0.001, (1 - u) * 1.1)); }
  },
};
const fire = [new THREE.Color('#E8452E'), new THREE.Color('#FF8A3A'), new THREE.Color('#FFD25E')];
const lerpFire = (t: number): THREE.Color => (t < 0.45 ? fire[0]!.clone().lerp(fire[1]!, t / 0.45) : fire[1]!.clone().lerp(fire[2]!, (t - 0.45) / 0.55));

// ───────────────────────────── corn ─────────────────────────────

function corn(g: Geo, x: number, z: number, h: number, k: number, ripe: boolean): void {
  g.taper([[x, 0, z], [x + 0.012, h * 0.5, z], [x, h, z]], t => 0.021 * (1 - t * 0.5), { c: { y: ['#5FA85A', '#8FD070'] }, sway: [0, 0.3] }, 6, 6);
  for (let i = 0; i < 5; i++) { const s = i % 2 ? 1 : -1, y = h * (0.2 + i * 0.15), l = h * (0.36 - i * 0.03); g.blade([[x, y, z], [x + s * l * 0.5, y + l * 0.5, z + 0.03 * k], [x + s * l, y + l * 0.12, z + 0.05 * k]], t => 0.034 * Math.sin(Math.PI * Math.min(0.98, t * 0.85 + 0.12)), 0.006, { c: { y: ['#5FB85E', '#A4DE7C'] }, sway: [0.1, 0.4] }, 4); }
  if (ripe) for (const s of [1, -1]) { const y = h * (s > 0 ? 0.52 : 0.38); g.ball(1, { at: [x + s * 0.05, y, z + 0.04], rot: [0, 0, -s * 0.4], s: [0.034, 0.086, 0.034], c: '#FFD04E' }, 8); g.ball(1, { at: [x + s * 0.045, y - 0.04, z + 0.036], rot: [0, 0, -s * 0.4], s: [0.04, 0.06, 0.04], c: '#8FD070' }, 8); }
  for (const s of [-1, 0, 1]) g.taper([[x, h, z], [x + s * 0.045, h + 0.08, z]], () => 0.007, { c: '#F2D58A' }, 3, 5);
}
/** A row of corn. `grow` 0 … 1. */
const milpa: PaperThing = {
  parts: [
    { build: g => { g.ball(1, { at: [0, 0.0, 0], s: [0.86, 0.075, 0.2], c: { y: ['#5A3E50', '#7A5460'] } }, 24); } },
    ...Array.from({ length: 6 }, (_, i): Part => ({ build: g => corn(g, 0, 0, 0.78 + 0.16 * hash01(i * 3.3), i % 2 ? 1 : -1, true), mat: MAT.soft, at: [-0.68 + i * 0.27, 0.04, (i % 2) * 0.1 - 0.05] })),
  ],
  move(p, t, o) {
    const { v, dt } = recall('milpa', t, [0]); v[0] = glide(v[0]!, num(o.grow, 1), 0.9, dt);
    for (let i = 0; i < 6; i++) { const k = clamp01(v[0]! * 1.4 - i * 0.07); p[i + 1]!.scale.set(0.3 + 0.7 * k, Math.max(0.001, k), 0.3 + 0.7 * k); p[i + 1]!.rotation.z = Math.sin(t * 1.3 + i * 0.9) * 0.03; }
  },
};
/** The volcano that was born in a cornfield: `grow` 0 … 1. */
const newborn: PaperThing = {
  parts: [
    { build: g => {
      const c = (e: number): Pts => [[-0.98 - e, 0], [-0.62, 0.42 + e], [-0.34, 0.82 + e], [-0.17 - e, 1.02 + e], [0, 0.97 + e], [0.17 + e, 1.02 + e], [0.35, 0.8 + e], [0.64, 0.4 + e], [0.98 + e, 0]];
      g.extrude(c(0.026), 0.014, { at: [0, 0, -0.016], c: WHITE }, 0); g.extrude(c(0), 0.014, { c: { y: ['#5E4A6E', '#8A6E88'] } }, 0);
      for (const [x, dx, l] of [[-0.12, -0.26, 0.56], [0.1, 0.24, 0.6], [0.0, -0.04, 0.5]] as const) g.extrude(band([[x, 0.88], [x + dx * 0.5, 0.88 - l * 0.5], [x + dx, 0.88 - l]], t => 0.036 * Math.sin(Math.PI * clamp01(t * 0.94 + 0.03)), 12), 0.006, { at: [0, 0, 0.012], c: '#4E3C62' }, 0);
      g.ball(1, { at: [0, 0.985, 0.016], s: [0.14, 0.03, 0.006], c: '#FF9A4E', glow: 0.8 }, 16);
    }, mat: LIT },
    ...puffs(6, () => ['#8A80A0', '#CFC8DA']),
    { build: g => { for (let i = 0; i < 9; i++) if (Math.abs(i - 4) > 1.5) corn(g, -1.12 + i * 0.28, 0.16 + (i % 2) * 0.08, 0.5 + 0.1 * hash01(i), 1, i % 2 === 0); g.ball(1, { at: [0, 0, 0.18], s: [1.3, 0.06, 0.2], c: { y: ['#6A4A56', '#94685E'] } }, 18); }, mat: MAT.soft },
  ],
  move(p, t, o) {
    const { v, dt } = recall('newborn', t, [0.02]); v[0] = glide(v[0]!, num(o.grow, 1), 0.55, dt);
    p[0]!.scale.set(0.35 + 0.65 * v[0]!, Math.max(0.01, v[0]!), 1);
    blow(p, 1, 6, t, [0, v[0]!, -0.03], 0.75, { high: 1.0, wind: 0.4, size: 0.95, pace: 0.15 });
  },
};

// ───────────────────────────── those who look after it ─────────────────────────────

/** The needle that draws every tremble of the mountain. `shake` 0 … 1. */
const seismograph: PaperThing = {
  parts: [
    { build: g => {
      g.box(1.02, 0.12, 0.5, { at: [0, 0.06, 0], c: { y: ['#8E5E44', '#C08A60'] } }, 0.03); for (const s of [-1, 1]) g.box(0.06, 0.4, 0.3, { at: [s * 0.46, 0.3, -0.04], c: '#E9B45E' }, 0.02);
      g.cyl(0.19, 0.19, 0.84, { at: [0, 0.36, -0.04], rot: [0, 0, Math.PI / 2], c: WHITE, glow: 0.2 }, 30); for (const s of [-1, 1]) g.cyl(0.205, 0.205, 0.03, { at: [s * 0.42, 0.36, -0.04], rot: [0, 0, Math.PI / 2], c: '#6E8FE0' }, 26);
      g.box(0.05, 0.6, 0.05, { at: [0.36, 0.36, 0.2], c: '#8E84B8' }, 0.012); g.ball(0.05, { at: [0.36, 0.67, 0.2], c: '#F0606A', glow: 0.5 }, 12);
    } },
    ...Array.from({ length: 26 }, (): Part => ({ build: g => { g.box(0.034, 0.013, 0.008, { c: '#E8456A', glow: 0.3 }, 0); }, mat: LIT })),
    { build: g => { g.taper([[0, 0, 0], [-0.24, -0.06, 0.02], [-0.46, -0.2, -0.02]], t => 0.022 * (1 - t * 0.75), { c: '#4A3B5C' }, 10, 7); }, at: [0.36, 0.6, 0.21] },
  ],
  move(p, t, o) {
    const { v, dt } = recall('needle', t, [num(o.shake, 0.4)]); v[0] = glide(v[0]!, num(o.shake, 0.4), 2, dt);
    const wave = (q: number): number => v[0]! * 0.085 * Math.sin(q * 9) * (0.35 + 0.65 * Math.abs(Math.sin(q * 1.7))) * (0.6 + 0.4 * Math.sin(q * 23));
    for (let i = 0; i < 26; i++) { const x = -0.38 + i * 0.0205 * 1.0, q = t - (0.14 - x) * 1.8, y = wave(q), m = p[i + 1]!, x2 = -0.38 + i * 0.0205; m.position.set(x2, 0.36 + 0.02 + y * 1.0, -0.04 + Math.sqrt(Math.max(0, 0.193 * 0.193 - (0.02 + y) ** 2)) + 0.004); m.rotation.z = Math.atan2(wave(q + 0.02) - y, 0.011); m.visible = x2 < 0.14; }
    p[27]!.rotation.z = wave(t) * 2.2;
  },
};
/** The traffic light of the volcano. `on`: 'green', 'yellow', 'red', or 'all' = one after the other. */
const alertLight: PaperThing = {
  parts: [
    { build: g => {
      g.box(0.5, 0.06, 0.36, { at: [0, 0.03, 0], c: '#6A5C9A' }, 0.02); g.cyl(0.045, 0.055, 0.4, { at: [0, 0.24, 0], c: '#8E84B8' }, 14);
      g.box(0.5, 1.2, 0.05, { at: [0, 1.02, -0.05], c: WHITE }, 0.02); g.box(0.44, 1.14, 0.16, { at: [0, 1.02, 0], c: { y: ['#4A3F7E', '#5E54A0'] } }, 0.05);
      for (const [y, c] of [[1.4, '#8A3E56'], [1.02, '#8A7040'], [0.64, '#3A7A5E']] as const) { g.cyl(0.158, 0.158, 0.03, { at: [0, y, 0.085], rot: [Math.PI / 2, 0, 0], c: '#2E2858' }, 26); g.ball(1, { at: [0, y, 0.09], s: [0.132, 0.132, 0.04], c }, 14); g.extrude(band([[-0.15, y + 0.08], [0, y + 0.175], [0.15, y + 0.08]], () => 0.016, 12), 0.13, { at: [0, 0, 0.12], c: '#3A3268' }, 0); }
    } },
    ...([[0.64, '#2FC46E'], [1.02, '#F5B010'], [1.4, '#EE3340']] as const).flatMap(([y, c]): Part[] => [{ build: g => { g.ball(1, { s: [0.136, 0.136, 0.05], c: { y: [c, lighten(c, 0.12)] } }, 16); g.ball(1, { at: [-0.04, 0.05, 0.045], s: [0.03, 0.022, 0.008], c: WHITE, glow: 1 }, 8); }, mat: LIT, at: [0, y, 0.095] }, { build: g => shine(g, 0.42, [0, 0, 0], c, 0.6, 0.13), mat: HALO, at: [0, y, 0.17] }]),
  ],
  move(p, t, o) { const on = o.on === 'green' ? 0 : o.on === 'yellow' ? 1 : o.on === 'red' ? 2 : Math.floor((t * 0.42) % 3); for (let i = 0; i < 3; i++) { p[1 + i * 2]!.visible = p[2 + i * 2]!.visible = i === on; p[2 + i * 2]!.scale.setScalar(1 + 0.08 * Math.sin(t * 3)); } },
};

export const EARTHLY_PROPS: Record<string, PaperThing> = {
  rain_cloud: rainCloud, water_wheel: waterWheel, water_glass: waterGlass, popo, volcano_cut: volcanoCut, milpa, newborn_volcano: newborn, seismograph, alert_light: alertLight,
};
export const EARTHLY_CUTOUTS = { vapor_drop: vaporDrop };
