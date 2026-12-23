/**
 * Laguna Cristal: crystals of every size on an island where they sing, Cuarzo's house inside a geode,
 * his workbench, the shining cave, the floating crystal of the islet, willows with glass strands,
 * and the small things around them. Every crystal is `kit/gem.ts`: it shines by itself at night.
 * Fronts face +z.
 */
import * as THREE from 'three';
import { Geo, rng, type Part, type V3 } from '../../kit/geo';
import { cluster, crystal } from '../../kit/gem';
import { GEM_IDS, gemCut, type GemId } from '../../kit/cut';
import { MAT } from '../../kit/material';
import { col, type ColorLike } from '../../kit/palette';
import { surface } from '../../critter/sculpt';
import { defineModels, type Dyn, type Model, type Params } from '../types';
import { GOLD, ROPE, TAU, WOOD, WOOD_D, WOOD_L, bead, colorP, grad, grad2, lbox, lighten, mix, numP, pbox, shade, upTo } from './common';

/** The five crystals of the lagoon, root and tip. */
export const GEMS: Record<string, [ColorLike, ColorLike]> = {
  rosa: ['#E85C97', '#FFC2DC'], miel: ['#F29A2E', '#FFE79A'], menta: ['#2FB994', '#BDF6DC'], cielo: ['#3FA2E6', '#C2EEFF'], lila: ['#8A62DC', '#DCCBFF'],
};
const NAMES = Object.keys(GEMS);
const pick = (p: Params, rnd: () => number): string[] => { const one = typeof p.gem === 'string' ? p.gem : NAMES[Math.floor(rnd() * NAMES.length)]!; return one.split('+'); };
const pairs = (names: string[]): [ColorLike, ColorLike][] => names.map(k => GEMS[k] ?? GEMS.lila!);

// ── the rock of the island: a warm mauve, nearly white where the light falls ──
const ROCK_LO = '#B493BF', ROCK_HI = '#F6E8F2', CRUST = '#9C82AE';
const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** A slow bumpy number around 0, made of a few waves: lumps for rocks. */
const lump = (x: number, y: number, z: number, k: number): number => Math.sin(x * 2.1 + k) * Math.cos(y * 1.7 - k * 1.3) * 0.5 + Math.sin(z * 2.6 + x * 1.1 + k * 2.1) * 0.3 + Math.sin((x + y) * 4.3 + k) * 0.16 + Math.cos((z - y) * 5.1 + k * 0.7) * 0.12;

/** A sheet of points with its own colour at each one. */
function sheet(g: Geo, rows: V3[][], close: boolean, paint: ColorLike[], o: Omit<Part, 'c'> = {}): void {
  let i = 0; const cs = paint.map(c => col(c).clone());
  g.add(surface(rows, close), { ...o, c: { fn: () => cs[i++]! } });
}

// ───────────────────────── geodes ─────────────────────────

interface Cut { cx: number; cy: number; rx: number; ry: number; z: number; seed: number }
/** A point of the cut face: `s` 1 = its outline, 0 = its middle; the bands wander a little, as in real agate. */
const onCut = (k: Cut, a: number, s: number, z = 0): V3 => {
  const w = 1 + (0.022 * Math.sin(a * 3 + k.seed) + 0.014 * Math.sin(a * 5 - k.seed * 1.7) + 0.008 * Math.sin(a * 11 + k.seed * 2.3)) * (1.4 - s * 0.6);
  return [k.cx + Math.sin(a) * k.rx * s * w, k.cy + Math.cos(a) * k.ry * s * w, k.z + z];
};
const BANDS: [number, ColorLike][] = [[0.95, CRUST], [0.905, '#FFF7EC'], [0.875, '#F3B892'], [0.83, '#FFE9D2'], [0.805, '#D99AC4'], [0.765, '#FBE3F1'], [0.74, '#A884D8'], [0.7, '#EBDDFF']];

/** The cut face: bands of agate that get thinner, then a hollow whose crystals point at you. */
export function geodeFace(g: Geo, k: Cut, o: { gem: [ColorLike, ColorLike][]; bands?: [number, ColorLike][]; n?: number; depth?: number; size?: number; seg?: number; ring?: (a: number) => boolean; glow?: number; small?: 1 | 2 }): void {
  const N = o.seg ?? 44, bands = o.bands ?? BANDS, rows: V3[][] = [], paint: ColorLike[] = [], an = Array.from({ length: N }, (_, i) => (i / N) * TAU);
  let from = 1;
  for (const [to, c] of bands) { for (const s of [from, to]) { rows.push(an.map(a => onCut(k, a, s))); an.forEach(() => paint.push(c)); } from = to; }
  sheet(g, rows, true, paint);
  // the hollow
  const depth = o.depth ?? Math.min(k.rx, k.ry) * 0.5, deep = shade(o.gem[0]![0], 0.34), wall: V3[][] = [], wp: ColorLike[] = [];
  ([[from, 0, 0], [from * 0.97, -0.25, 0.25], [from * 0.86, -0.66, 0.6], [from * 0.55, -0.94, 0.9], [0.02, -1, 1]] as const).forEach(([s, z, d]) => { wall.push(an.map(a => onCut(k, a, s, z * depth))); an.forEach(() => wp.push(mix(o.gem[0]![1], deep, d))); });
  sheet(g, wall, true, wp, { glow: 0.35 });
  // crystals all round, from the wall to the middle and to the front
  const n = o.n ?? 20, rnd = rng(Math.round(k.seed * 91) + 5), size = o.size ?? Math.min(k.rx, k.ry) * 0.34;
  for (let i = 0; i < n * 2; i++) {
    const inner = i >= n, a = ((i + (inner ? 0.5 : 0) + rnd() * 0.5) / n) * TAU;
    if (o.ring && !o.ring(a)) continue;
    const s = from * (inner ? 0.74 : 0.95), at = onCut(k, a, s, -depth * (inner ? 0.62 : 0.2)), h = size * (0.62 + rnd() * 0.62) * (inner ? 0.8 : 1);
    const dir: V3 = [-Math.sin(a) * (inner ? 0.35 : 0.72) + (rnd() - 0.5) * 0.3, -Math.cos(a) * (inner ? 0.35 : 0.72) + (rnd() - 0.5) * 0.3, 0.8 + rnd() * 0.3];
    crystal(g, { h: h * 0.72, r: h * (0.2 + rnd() * 0.07), c: o.gem[i % o.gem.length]!, at, q: upTo(dir), seed: k.seed * 13 + i, gem: o.small ?? 1, glow: o.glow ?? 0.8 });
  }
}

/** The round back of a cut stone: from the rim of its face to its far end. */
export function geodeBack(g: Geo, k: Cut, back: number, o: { seg?: number; rough?: number; c?: [ColorLike, ColorLike] } = {}): void {
  const N = o.seg ?? 40, M = 12, rows: V3[][] = [], paint: ColorLike[] = [], [lo, hi] = o.c ?? [ROCK_LO, ROCK_HI];
  for (let j = 0; j <= M; j++) {
    const t = (j / M) * Math.PI / 2, s = j === 0 ? 1 : 1.035 * Math.pow(Math.cos(t), 0.72), z = -Math.sin(t) * back;
    rows.push(Array.from({ length: N }, (_, i) => {
      const a = -(i / N) * TAU, p = onCut(k, a, Math.max(0.002, s), z), w = j === 0 || j === M ? 0 : (o.rough ?? 0.07) * lump(p[0] / k.rx * 1.6, p[1] / k.ry * 1.6, z / back * 1.6, k.seed);
      p[0] += (p[0] - k.cx) * w; p[1] += (p[1] - k.cy) * w;
      const up = smooth(-0.5, 1.05, (p[1] - k.cy) / k.ry), spot = Math.max(0, lump(p[0] * 2.3 / k.rx, p[1] * 2.1 / k.ry, z * 2.2 / back, k.seed + 4)) * 0.4;
      paint.push(j === 0 ? CRUST : mix(mix(lo, hi, up), '#FFFFFF', spot * up));
      return p;
    }));
  }
  sheet(g, rows, true, paint);
}

/** A split stone that lies on the ground and looks up at you. `gem`, `r` = its size, `tilt` = how much it lies back. */
function geodeRock(p: Params, rnd: () => number): Model {
  const g = new Geo(), r = numP(p, 'r', 0.55 + rnd() * 0.2), gem = pairs(pick(p, rnd)), k: Cut = { cx: 0, cy: 0, rx: r, ry: r * 0.92, z: 0, seed: 1 + rnd() * 9 }, one = new Geo();
  geodeFace(one, k, { gem, n: 11, seg: 30, size: r * 0.4 }); geodeBack(one, k, r * 0.85, { seg: 26 });
  g.merge(one, { at: [0, r * 0.62, 0], rot: [-numP(p, 'tilt', 0.72), 0, 0] });
  crystal(g, { h: r * 0.34, r: r * 0.09, c: gem[0]!, at: [r * 0.95, -0.02, r * 0.45], rot: [0.3, 0, -0.5], seed: 3 }); crystal(g, { h: r * 0.24, r: r * 0.08, c: gem[0]!, at: [r * 0.72, -0.02, r * 0.75], rot: [0.5, 0, -0.1], seed: 8 });
  return { hard: g, radius: r * 0.95, thumb: { y: r * 0.6 } };
}

// ───────────────────────── crystals ─────────────────────────

/** A bunch of crystals. `gem` = rosa, miel… (or two: "rosa+lila"), `h` = how tall. */
function crystalBunch(p: Params, rnd: () => number): Model {
  const g = new Geo(), h = numP(p, 'h', 1.1), r = numP(p, 'r', 0.13 + h * 0.085);
  cluster(g, { h, r, c: pairs(pick(p, rnd)), n: numP(p, 'n', 5), small: numP(p, 'small', 5), seed: rnd() * 1000 });
  return { hard: g, radius: r * 2, thumb: { y: h * 0.6 } };
}

/** One great crystal with its two sisters. */
function crystalGreat(p: Params, rnd: () => number): Model {
  const g = new Geo(), h = numP(p, 'h', 3.2), r = numP(p, 'r', 0.62), k = pairs(pick(p, rnd))[0]!;
  crystal(g, { h, r, c: k, seed: rnd() * 1000, tip: 1.6, taper: 0.86, at: [0, -0.2, 0], rot: [0.04, 0, -0.05] });
  crystal(g, { h: h * 0.62, r: r * 0.62, c: k, seed: rnd() * 1000, tip: 1.8, at: [r * 1.05, -0.2, r * 0.1], rot: [0.06, 0, -0.26] });
  crystal(g, { h: h * 0.44, r: r * 0.52, c: k, seed: rnd() * 1000, tip: 1.8, at: [-r * 1.02, -0.15, r * 0.3], rot: [0.14, 0, 0.32] });
  cluster(g, { h: h * 0.2, r: r * 0.34, c: [k], n: 4, small: 4, seed: rnd() * 1000, at: [r * 0.35, 0, r * 1.15], lean: 0.6 });
  return { hard: g, radius: r * 1.7, thumb: { y: h * 0.5, zoom: 1.2 } };
}

/** Two crystals that lean on each other over the path: walk under them. */
function crystalGate(p: Params, rnd: () => number): Model {
  const g = new Geo(), k = pairs(typeof p.gem === 'string' ? p.gem.split('+') : ['rosa', 'cielo']);
  [-1, 1].forEach((s, i) => {
    const c = k[i % k.length]!;
    crystal(g, { h: 2.75, r: 0.36, c, seed: 21 + i, tip: 1.9, at: [s * 1.5, -0.2, 0], rot: [i ? 0.05 : -0.07, 0, s * 0.44] });
    cluster(g, { h: 0.95, r: 0.2, c: [c, k[(i + 1) % k.length]!], n: 4, small: 4, seed: rnd() * 1000, at: [s * 2.0, 0, 0.18], lean: 0.5 });
    crystal(g, { h: 0.62, r: 0.14, c, seed: 41 + i, at: [s * 1.42, -0.05, 0.42], rot: [0.32, 0, -s * 0.2] });
  });
  return { hard: g, colliders: [[-1.75, 0, 0.6], [1.75, 0, 0.6]], thumb: { y: 1.4, zoom: 1.2 } };
}

// ───────────────────────── Cuarzo's house ─────────────────────────

/** A house inside a great geode: the door is where its crystals are. About 3.7 wide and 3 tall. */
function geodeHouse(): Model {
  const g = new Geo(), k: Cut = { cx: 0, cy: 0.82, rx: 1.86, ry: 2.0, z: 0.55, seed: 2.6 };
  const above = (a: number): boolean => k.cy + Math.cos(a) * k.ry * 0.66 > 0.12;
  geodeBack(g, k, 2.25, { seg: 52, rough: 0.06 });
  geodeFace(g, k, { gem: [GEMS.lila!, GEMS.rosa!, GEMS.lila!, GEMS.cielo!], bands: [[0.955, CRUST], [0.915, '#FFF7EC'], [0.89, '#F3B892'], [0.85, '#FFE9D2'], [0.828, '#D99AC4'], [0.79, '#FBE3F1'], [0.768, '#A884D8'], [0.73, '#EBDDFF']], n: 21, depth: 0.62, size: 0.5, seg: 64, ring: above });
  // the round door, deep in it
  const z = 0.06, arch = (w: number, h: number): THREE.Shape => { const s = new THREE.Shape(); s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, h - w); s.absarc(0, h - w, w, 0, Math.PI, false); s.lineTo(-w, 0); return s; };
  g.extrude(arch(0.62, 1.52), 0.16, { at: [0, 0, z], c: grad2('#FFF1DC', 0.12, 0.04) }, 0.04, 14);
  g.extrude(arch(0.5, 1.38), 0.12, { at: [0, 0, z + 0.09], c: { fn: q => mix('#4FAF9F', '#8ADFC8', smooth(0, 1.3, q.y)) } }, 0.03, 14);
  for (const x of [-0.25, 0, 0.25]) pbox(g, 0.018, 1.0, 0.01, { at: [x, 0.52, z + 0.225], c: '#3E9688' });
  g.cyl(0.2, 0.2, 0.05, { at: [0, 0.98, z + 0.22], rot: [Math.PI / 2, 0, 0], c: '#FFF1DC' }, 18);
  g.disc(0.155, { at: [0, 0.98, z + 0.25], rot: [Math.PI / 2, 0, 0], c: '#FFE9A8', glow: 1.3 }, 18);
  pbox(g, 0.3, 0.02, 0.012, { at: [0, 0.98, z + 0.254], c: '#FFF1DC' }); pbox(g, 0.02, 0.3, 0.012, { at: [0, 0.98, z + 0.254], c: '#FFF1DC' });
  g.ball(0.05, { at: [0.36, 0.62, z + 0.25], c: { y: [shade(GOLD, 0.2), GOLD] } }, 10);
  // the step, a round mat, and stones at its feet
  g.cyl(0.98, 1.06, 0.12, { at: [0, 0.05, 0.62], s: [1, 1, 0.72], c: grad2('#E9DCF2', 0.12, 0.06) }, 28);
  g.cyl(0.5, 0.5, 0.025, { at: [0, 0.122, 0.78], s: [1, 1, 0.62], c: '#F79BB8' }, 24); g.cyl(0.36, 0.36, 0.03, { at: [0, 0.124, 0.78], s: [1, 1, 0.62], c: '#FFD9E6' }, 24);
  // crystals that broke through the roof, and a small round window that lights up
  cluster(g, { h: 0.95, r: 0.2, c: pairs(['cielo', 'lila', 'rosa']), n: 5, small: 4, seed: 31, at: [0.95, 2.28, -0.55], lean: 0.44 });
  cluster(g, { h: 0.55, r: 0.14, c: pairs(['miel', 'rosa']), n: 4, small: 3, seed: 12, at: [-1.18, 2.02, -0.5], lean: 0.5 });
  // his sign: he counts everything
  const sign = new Geo();
  lbox(sign, 0.6, 0.4, 0.06, { c: grad(WOOD_L, 0.12) }, 0.05); lbox(sign, 0.5, 0.3, 0.03, { at: [0, 0, 0.03], c: '#FFF6E4' }, 0.03);
  [[-0.14, '#E85C97'], [0, '#3FA2E6'], [0.14, '#F29A2E']].forEach(([x, c], i) => { for (let j = 0; j <= i; j++) sign.ball(0.034, { at: [x as number, -0.08 + j * 0.078, 0.05], c: c as string }, 8); });
  g.cyl(0.045, 0.055, 1.0, { at: [-2.15, 0.5, 1.0], c: grad(WOOD, 0.14) }, 8); g.merge(sign, { at: [-2.15, 0.98, 1.05], rot: [0, 0.2, 0.05] });
  return { hard: g, radius: 1.75, colliders: [[-2.15, 1.0, 0.18]], thumb: { y: 1.4, zoom: 1.2 } };
}

/** The hammers by how much they count: size and colour. */
export const HAMMERS: Record<number, { s: number; c: string }> = { 1000: { s: 1.54, c: '#21A68A' }, 100: { s: 1.42, c: '#8A62DC' }, 10: { s: 1.2, c: '#3FA2E6' }, 5: { s: 1, c: '#F29A2E' }, 1: { s: 0.78, c: '#E85C97' } };
/** Where the three hammers hang on the bench (x of each hook; the rail is at y 1.7, z -0.42). */
export const HOOKS = [-0.68, -0.02, 0.56];
/** The top of the cushion, and the middle of it. */
export const CUSHION: V3 = [0, 0.96, 0.06];

/** A hammer: its head at the origin (it strikes with the ends of the x axis), its handle down -y. */
export function hammer(by: number): Geo {
  const m = new Geo(), { s, c } = HAMMERS[by] ?? HAMMERS[1]!, k = new Geo();
  k.cyl(0.03, 0.037, 0.44, { at: [0, -0.24, 0], c: grad(WOOD_L, 0.12) }, 10); k.cyl(0.043, 0.043, 0.15, { at: [0, -0.42, 0], c }, 12); k.ball(0.046, { at: [0, -0.5, 0], c: shade(c, 0.12) }, 10);
  k.cyl(0.09, 0.09, 0.27, { at: [0, 0, 0], rot: [0, 0, Math.PI / 2], c: { y: ['#B2ABCB', '#F6F3FE'] } }, 18);
  for (const x of [-0.105, 0.105]) k.cyl(0.099, 0.099, 0.056, { at: [x, 0, 0], rot: [0, 0, Math.PI / 2], c: { y: [shade(c, 0.12), lighten(c, 0.18)] } }, 18);
  for (const x of [-0.14, 0.14]) k.ball(0.09, { at: [x, 0, 0], s: [0.22, 0.86, 0.86], c: '#F1EDFB' }, 12);
  m.merge(k, { s });
  return m;
}

/** A closed stone in two halves: this is one, its cut face looking at +z, its round back behind it. `r` = half its height. */
export function stoneHalf(r: number, gem: [ColorLike, ColorLike], seed: number): Geo {
  const g = new Geo(), k: Cut = { cx: 0, cy: 0, rx: r, ry: r * 0.94, z: 0, seed };
  geodeFace(g, k, { gem: [gem], n: 13, seg: 44, size: r * 0.42, small: 2 }); geodeBack(g, k, r * 0.92, { seg: 40, rough: 0.055 });
  return g;
}
/** A point on the outside of that half: `a` = around the cut (0 = up), `t` = from the cut (0) to the far end (1). */
export function stoneSkin(r: number, seed: number, a: number, t: number, out = 1): V3 {
  const k: Cut = { cx: 0, cy: 0, rx: r, ry: r * 0.94, z: 0, seed }, q = t * Math.PI / 2, s = t <= 0 ? 1.01 : 1.035 * Math.pow(Math.max(0, Math.cos(q)), 0.72), z = -Math.sin(q) * r * 0.92, p = onCut(k, a, Math.max(0.002, s), z);
  const w = 0.055 * lump(p[0] / k.rx * 1.6, p[1] / k.ry * 1.6, z / (r * 0.92) * 1.6, seed) * (t <= 0 || t >= 1 ? 0 : 1);
  return [p[0] * (1 + w) * out, p[1] * (1 + w) * out, p[2] * out];
}

/** His workbench without the stone and its hammers: the scene of the geodes puts its own on it. */
export function benchTable(wide = 0.38): Geo {
  const g = new Geo();
  lbox(g, 2.3, 0.14, 1.0, { at: [0, 0.78, 0], c: { y: [shade(WOOD, 0.1), WOOD_L] } }, 0.05);
  for (const x of [-0.7, 0, 0.7]) pbox(g, 0.014, 0.004, 0.94, { at: [x, 0.853, 0], c: shade(WOOD, 0.12) });
  for (const x of [-0.95, 0.95]) for (const z of [-0.36, 0.36]) lbox(g, 0.16, 0.74, 0.16, { at: [x, 0.37, z], c: grad(WOOD, 0.18) }, 0.04);
  lbox(g, 1.9, 0.1, 0.12, { at: [0, 0.24, -0.36], c: grad(WOOD, 0.16) }, 0.03); lbox(g, 1.9, 0.09, 0.8, { at: [0, 0.2, 0], c: grad(WOOD_D, 0.1) }, 0.03);
  // on the shelf: a crate of stones still closed
  for (const [x, r] of [[-0.5, 0.15], [-0.2, 0.17], [0.13, 0.14], [0.44, 0.17]] as const) g.ball(r, { at: [x, 0.25 + r * 0.8, 0.08], s: [1.05, 0.92, 1], c: { y: [ROCK_LO, ROCK_HI] } }, 10);
  // the cushion
  g.cyl(0.92, 1, 0.12, { at: [0, 0.9, 0.06], s: [wide, 1, 0.38], c: { y: ['#C9547F', '#F28BAE'] } }, 32);
  { const ring = new THREE.TorusGeometry(1, 0.06, 8, 40); ring.rotateX(Math.PI / 2); g.add(ring, { at: [0, 0.95, 0.06], s: [wide * 0.94, 0.5, 0.36], c: GOLD }); }
  // the rail at the back
  for (const x of [-1.02, 1.02]) lbox(g, 0.09, 0.95, 0.09, { at: [x, 1.28, -0.42], c: grad(WOOD, 0.14) }, 0.025);
  lbox(g, 2.2, 0.09, 0.09, { at: [0, 1.7, -0.42], c: grad(WOOD_L, 0.14) }, 0.03);
  for (const x of HOOKS) g.ball(0.028, { at: [x, 1.66, -0.35], c: GOLD }, 8);
  // two he has opened, and a loupe
  const half = (at: V3, r: number, gem: string, seed: number, yaw: number): void => { const h = new Geo(), k: Cut = { cx: 0, cy: 0, rx: r, ry: r, z: 0, seed }; geodeFace(h, k, { gem: [GEMS[gem]!], n: 9, seg: 24, size: r * 0.44 }); geodeBack(h, k, r * 0.8, { seg: 20 }); g.merge(h, { at, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.85, yaw, 0, 'YXZ')) }); };
  half([-0.78, 0.98, 0.12], 0.2, 'cielo', 4.2, 0.35); half([0.74, 1.0, 0.04], 0.23, 'rosa', 7.7, -0.3);
  g.ring(0.085, 0.016, { at: [0.42, 0.875, 0.33], c: GOLD }, 18, 6); g.disc(0.08, { at: [0.42, 0.872, 0.33], c: '#D8F4FF' }, 16); g.cyl(0.016, 0.02, 0.17, { at: [0.55, 0.873, 0.4], rot: [0, -0.55, Math.PI / 2], c: WOOD_D }, 7);
  return g;
}

/** His workbench: a stone on a cushion, three hammers (ten, five and one), and two he has already opened. */
function geodeBench(): Model {
  const g = benchTable();
  g.ball(0.3, { at: [0, 1.2, 0.06], s: [1.06, 0.94, 1], c: { fn: q => mix(mix(ROCK_LO, ROCK_HI, smooth(0.9, 1.4, q.y)), '#FFFFFF', Math.max(0, lump(q.x * 9, q.y * 9, q.z * 9, 2)) * 0.5) } }, 20);
  [10, 5, 1].forEach((by, i) => g.merge(hammer(by), { at: [HOOKS[i]!, 1.6, -0.31] }));
  return { hard: g, radius: 0.95, colliders: [[-0.8, 0, 0.5], [0.8, 0, 0.5]], thumb: { y: 0.95 } };
}

/** One of the twelve gems, standing up so that its face looks at you. `kind` = ruby, emerald… */
function gemModel(p: Params): Model {
  const g = new Geo(), id = (GEM_IDS as string[]).includes(String(p.kind)) ? p.kind as GemId : 'ruby', s = numP(p, 's', 0.5);
  gemCut(g, id, { at: [0, s * 0.55, 0], rot: id === 'amethyst' ? [0, 0, 0] : [0.95, 0, 0], s });
  return { hard: g, radius: s * 0.5, thumb: { y: s * 0.55 } };
}

// ───────────────────────── the shining cave ─────────────────────────

/** A hill of rock with a mouth full of light. About 7 wide and 4.2 tall. */
function crystalCave(): Model {
  const g = new Geo(), M: [number, number] = [1.22, 2.3];
  // the rock: three lumps grown together, with a hollow where the mouth is
  const lobe = (x: number, y: number, z: number, rx: number, ry: number, rz: number, seed: number): void => {
    const s = new THREE.IcosahedronGeometry(1, 7), P = s.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < P.count; i++) {
      const a = P.getX(i), b = P.getY(i), c = P.getZ(i), w = 1 + 0.1 * lump(a * 1.5, b * 1.5, c * 1.5, seed), shelf = 0.035 * Math.sin(b * 9 + seed + a);
      P.setXYZ(i, a * rx * (w + shelf), b * ry * w, c * rz * (w + shelf));
    }
    s.computeVertexNormals();
    g.add(s, { at: [x, y, z], c: { fn: q => { const t = smooth(-0.4, 4.0, q.y), band = 0.5 + 0.5 * Math.sin(q.y * 5.2 + Math.sin(q.x * 1.3) * 0.8 + seed); return mix(mix(ROCK_LO, ROCK_HI, t), band > 0.5 ? '#FFFFFF' : '#B98FC0', Math.abs(band - 0.5) * 0.26); } } });
  };
  lobe(-0.2, 1.15, -1.86, 2.9, 3.0, 1.72, 1.2); lobe(-2.35, 0.55, -0.85, 1.5, 1.75, 1.35, 3.4); lobe(2.35, 0.75, -1.0, 1.6, 2.15, 1.45, 5.1);
  // the mouth: a thick lip of stone, then a throat that gets brighter
  const N = 34, arch = (t: number, w: number, h: number): [number, number] => { const a = Math.PI * (1.16 - t * 1.32); return [Math.cos(a) * w, h * 0.42 + Math.sin(a) * h * 0.58]; };
  const rows: V3[][] = [], paint: ColorLike[] = [];
  ([[1.62, 1.34, 0.05, '#CBAFCF'], [1.5, 1.28, 0.72, '#EBD8E8'], [1.26, 1.14, 1.0, '#FFF6FB'], [1.03, 1.02, 0.92, '#E3C6E6'], [0.97, 0.98, 0.72, '#8F78D0']] as const).forEach(([w, h, z, c], j) => {
    rows.push(Array.from({ length: N }, (_, i) => { const [x, y] = arch(i / (N - 1), M[0] * w, M[1] * h), k = j < 4 ? 0.05 * lump(x * 2, y * 2, z, 7) : 0; return [x * (1 + k), Math.max(-0.25, y * (1 + k)), z] as V3; }));
    for (let i = 0; i < N; i++) paint.push(c);
  });
  sheet(g, rows, false, paint);
  // the throat has light of its own, day and night: brighter and brighter to its end
  const inner: V3[][] = [], ip: ColorLike[] = [];
  ([[0.97, 0.98, 0.72, '#7C66C6'], [0.9, 0.92, 0.5, '#5F8FDA'], [0.76, 0.8, 0.3, '#62C6EC'], [0.5, 0.56, 0.2, '#A9F4F1'], [0.02, 0.2, 0.18, '#FBFFFD']] as const).forEach(([w, h, z, c]) => { inner.push(Array.from({ length: N }, (_, i) => { const [x, y] = arch(i / (N - 1), M[0] * w, M[1] * h); return [x, Math.max(-0.25, y), z] as V3; })); for (let i = 0; i < N; i++) ip.push(c); });
  sheet(g, inner, false, ip, { glow: 1.15 });
  g.disc(1.2, { at: [0, 0.035, 0.75], s: [0.96, 1, 0.7], c: { fn: q => mix('#D6FBF6', '#D9C2E6', smooth(0.1, 1.5, q.z)) }, glow: 0.5 }, 24);
  // its crystals: a crown round the mouth, tall ones on the shoulders
  ([[-2.05, 0, 0.72, 1.3, 0.24, 'rosa+lila', 0.4], [2.1, 0, 0.7, 1.55, 0.27, 'cielo+menta', 0.42], [-3.3, 0, 0.42, 0.9, 0.19, 'miel+rosa', 0.5], [3.5, 0, 0.36, 0.85, 0.18, 'lila', 0.5]] as const).forEach(([x, y, z, h, r, gem, lean], i) => cluster(g, { h, r, c: pairs(gem.split('+')), n: 5, small: 5, seed: 50 + i, at: [x, y, z], lean }));
  crystal(g, { h: 2.1, r: 0.42, c: GEMS.lila!, at: [-1.35, 3.0, -1.3], rot: [0.12, 0, 0.42], seed: 61 }); crystal(g, { h: 2.7, r: 0.5, c: GEMS.cielo!, at: [0.25, 3.3, -1.5], rot: [0.06, 0, -0.06], seed: 62, tip: 1.6 }); crystal(g, { h: 1.7, r: 0.36, c: GEMS.rosa!, at: [1.55, 2.95, -1.2], rot: [0.14, 0, -0.5], seed: 63 });
  crystal(g, { h: 1.0, r: 0.24, c: GEMS.menta!, at: [0.95, 3.45, -0.75], rot: [0.44, 0, -0.24], seed: 64 }); crystal(g, { h: 0.9, r: 0.22, c: GEMS.miel!, at: [-0.55, 3.55, -0.7], rot: [0.5, 0, 0.16], seed: 65 });
  for (const [x, y, a] of [[-0.8, 2.36, 0.5], [0.05, 2.62, 0], [0.86, 2.32, -0.5]] as const) crystal(g, { h: 0.34, r: 0.1, c: GEMS.cielo!, at: [x, y - 0.02, 0.9], rot: [Math.PI - 0.12, 0, a], seed: 70 + x });
  return { hard: g, radius: 2.4, colliders: [[-2.4, -0.6, 1.5], [2.4, -0.7, 1.6], [0, -1.6, 2.2]], thumb: { y: 2, zoom: 1.3 } };
}

// ───────────────────────── the Great Crystal of the islet ─────────────────────────

/** It floats over a ring of stone and turns slowly; small ones go round it. */
function greatCrystal(): Model {
  const g = new Geo();
  g.turned([[1.75, -0.2], [1.8, 0.06], [1.7, 0.16], [1.2, 0.2], [1.05, 0.16], [0.98, 0.06], [0, 0.05]], { c: { fn: q => mix('#CDB6DE', '#F8F0FB', smooth(0.9, 1.8, Math.hypot(q.x, q.z))) } }, 48, 3);
  g.disc(1.0, { at: [0, 0.075, 0], c: { fn: q => mix('#F4FFFD', '#7FDDEB', Math.hypot(q.x, q.z)) }, glow: 1.2 }, 36);
  // twelve places in the ring, one for each gem of the island
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; g.cyl(0.1, 0.12, 0.05, { at: [Math.sin(a) * 1.44, 0.2, Math.cos(a) * 1.44], c: '#B79BCF' }, 12); g.cyl(0.07, 0.07, 0.02, { at: [Math.sin(a) * 1.44, 0.222, Math.cos(a) * 1.44], c: '#8D70AC' }, 12); }
  const dyn = (): Dyn => {
    const grp = new THREE.Group(), body = new Geo(), up: [ColorLike, ColorLike] = ['#79C6F4', '#F6CDFB'];
    crystal(body, { h: 1.75, r: 0.6, c: up, seed: 9, tip: 2.3, taper: 0.84, foot: 1.9, gem: 2, glow: 0.95 });
    const big = new THREE.Mesh(body.build(), MAT.solid); big.castShadow = true; grp.add(big);
    const bits = NAMES.map((k, i) => { const b = new Geo(); crystal(b, { h: 0.2, r: 0.09, c: GEMS[k]!, seed: 90 + i, tip: 1.7, foot: 1.6, gem: 2, glow: 1 }); const m = new THREE.Mesh(b.build(), MAT.solid); grp.add(m); return m; });
    return { obj: grp, update: (_dt, t) => {
      big.position.y = 1.5 + Math.sin(t * 0.8) * 0.09; big.rotation.y = t * 0.22; big.rotation.z = Math.sin(t * 0.5) * 0.03;
      bits.forEach((m, i) => { const a = t * 0.34 + (i / bits.length) * TAU; m.position.set(Math.sin(a) * 1.3, 1.95 + Math.sin(t * 1.1 + i * 1.9) * 0.26, Math.cos(a) * 1.3); m.rotation.set(0.3, -a * 1.6, 0.25); });
    } };
  };
  return { hard: g, radius: 1.75, dyn, viewRings: [{ bottom: 0.4, top: 4.6, r: 0.8 }], thumb: { y: 1.7, zoom: 1.35 } };
}

// ───────────────────────── the crystals that sing ─────────────────────────

/** do, re, mi … do: root and tip of each crystal, the tallest first. The game's screen wears the same colours. */
export const NOTES: [string, string][] = [
  ['#E2477F', '#FFB9D3'], ['#EE7434', '#FFD0A6'], ['#EDA520', '#FFEA9C'], ['#4DB95A', '#CFF6BC'],
  ['#1FB3AE', '#B2F5EB'], ['#3C86E6', '#BEDFFF'], ['#8357DA', '#DACAFF'], ['#EE6FB0', '#FFE2F1'],
];
/** Where crystal `i` (0 … 7) stands: a shallow arc whose ends come toward the camera. */
export const noteAt = (i: number): V3 => { const u = (i - 3.5) / 3.5; return [u * 1.44, 0.235, 0.26 * u * u - 0.06]; };
/** Its height without the tip, and half its width. */
export const noteSize = (i: number): [number, number] => [1.16 - i * 0.107, 0.152 - i * 0.0055];
/** The stage behind the small crystals: its outline seen from above, and how high it is. */
export const STAGE_Y = 0.31;
const STAGE: [number, number][] = Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * TAU, c = Math.cos(a), k = Math.sin(a), p = 0.6; return [0.98 + Math.sign(c) * Math.pow(Math.abs(c), p) * 1.06, -1.0 + Math.sign(k) * Math.pow(Math.abs(k), p) * 0.46]; });
export const noteTop = (i: number): number => { const [h, r] = noteSize(i); return h + r * 1.5; };
/** The little plaque in front of crystal `i`. */
export const PLAQUE = { dz: 0.27, y: 0.155, tilt: -0.62, size: 0.21 };

export function noteCrystal(i: number): Geo {
  const g = new Geo(), [h, r] = noteSize(i), c = NOTES[i]!;
  crystal(g, { h, r, c, seed: 31 + i * 3, tip: 1.5, taper: 0.93, gem: 2, glow: 0.85 });
  // it stands in a ring of gold, on a small cushion
  g.turned([[r * 1.0, 0], [r * 1.26, 0.012], [r * 1.36, 0.05], [r * 1.28, 0.088], [r * 1.02, 0.1]], { c: { y: ['#D99A2B', '#FFE08A'] } }, 22, 2);
  return g;
}
/** The two steps of stone it all stands on, with a plaque for each number. */
export function chimesBase(): Geo {
  const g = new Geo(), band = (d0: number, d1: number, over: number): [number, number][] => {
    const pts: [number, number][] = [], n = 24, z = (x: number): number => 0.26 * (x / 1.44) ** 2 - 0.06, W = 1.44 + over;
    for (let i = 0; i <= n; i++) { const x = -W + (i / n) * 2 * W; pts.push([x, -(z(x) + d1)]); }
    for (let i = 0; i <= n; i++) { const x = W - (i / n) * 2 * W; pts.push([x, -(z(x) - d0)]); }
    return pts;
  };
  // (these lie down: their height is z here)
  const tint = (a: ColorLike, b: ColorLike, y0: number, y1: number): Part['c'] => ({ fn: q => mix(mix(a, b, smooth(y0, y1, q.z)), '#FFFFFF', Math.max(0, lump(q.x * 3, q.z * 6, q.y * 5, 4)) * 0.2) });
  g.extrude(band(0.36, 0.44, 0.36), 0.09, { at: [0, 0.0, 0], rot: [-Math.PI / 2, 0, 0], c: tint(ROCK_LO, ROCK_HI, -0.05, 0.08) }, 0.045, 4);
  g.extrude(band(0.24, 0.22, 0.23), 0.1, { at: [0, 0.13, 0], rot: [-Math.PI / 2, 0, 0], c: tint('#D9BEDD', '#FFFAFC', -0.03, 0.08) }, 0.04, 4);
  // the stage behind the small ones, where the two dance
  g.extrude(STAGE.map(([x, z]) => [x, -z] as [number, number]), 0.24, { at: [0, 0.0, 0], rot: [-Math.PI / 2, 0, 0], c: tint(ROCK_LO, '#FFF6FA', -0.06, 0.24) }, 0.07, 5);
  for (let i = 0; i < 8; i++) {
    const [x, , z] = noteAt(i), [, r] = noteSize(i);
    g.cyl(r * 1.36, r * 1.44, 0.03, { at: [x, 0.226, z], c: mix(NOTES[i]![1], '#FFFFFF', 0.35) }, 20);
    lbox(g, 0.27, 0.22, 0.05, { at: [x, PLAQUE.y, z + PLAQUE.dz], rot: [PLAQUE.tilt, 0, 0], c: { y: [NOTES[i]![0], mix(NOTES[i]![0], NOTES[i]![1], 0.5)] } }, 0.035);
    lbox(g, 0.22, 0.17, 0.04, { at: [x, PLAQUE.y + 0.011, z + PLAQUE.dz + 0.016], rot: [PLAQUE.tilt, 0, 0], c: '#FFFAF0' }, 0.03);
  }
  // small ones that nobody planted
  ([[-1.98, 0.2, 0.24, 0.05, 0], [2.0, 0.16, 0.2, 0.045, 7], [-1.84, -0.18, 0.15, 0.04, 3], [2.2, -0.72, 0.3, 0.06, 5], [-0.3, -1.1, 0.34, 0.07, 2], [-0.46, -0.92, 0.18, 0.05, 6]] as const).forEach(([x, z, h, r, n], i) => crystal(g, { h, r, c: NOTES[n]!, at: [x, 0.04, z], rot: [i % 2 ? -0.2 : 0.2, 0, x > 0 ? -0.26 : 0.26], seed: 210 + i, glow: 0.8 }));
  return g;
}
function crystalChimes(): Model {
  const g = chimesBase();
  for (let i = 0; i < 8; i++) { const [x, y, z] = noteAt(i), c = noteCrystal(i); g.merge(c, { at: [x, y, z] }); }
  return { hard: g, radius: 0.5, colliders: [[-1.5, 0.12, 0.42], [-0.9, 0, 0.42], [-0.3, -0.02, 0.42], [0.3, -0.02, 0.42], [0.9, 0, 0.42], [1.5, 0.12, 0.42], [0.45, -1.0, 0.46], [1.5, -1.0, 0.46]], thumb: { y: 0.6, zoom: 1.1 } };
}

// ───────────────────────── Cuarzo's alley ─────────────────────────

/** Half its width inside, where he starts, where the first pin stands and where the cushion is (along z). */
export const LANE = { w: 0.86, from: 3.25, pins: -2.2, end: -3.75, y: 0.075 };
/** Where pin `i` stands (0 = the first one; rows of 1, 2, 3 and 4). */
export const pinAt = (i: number): [number, number] => { const r = i < 1 ? 0 : i < 3 ? 1 : i < 6 ? 2 : 3, k = i - (r * (r + 1)) / 2; return [(k - r / 2) * 0.36, LANE.pins - r * 0.31]; };
export const PIN_H = 0.6;
/** A pin cut out of crystal, with a white band at its neck. */
export function pinGeo(i: number): Geo {
  const g = new Geo(), c = [NOTES[0]!, NOTES[5]!, NOTES[2]!, NOTES[6]!, NOTES[4]!][i % 5]!;
  const pts = ([[0.001, 0], [0.066, 0.004], [0.098, 0.05], [0.12, 0.17], [0.112, 0.27], [0.062, 0.385], [0.056, 0.43], [0.08, 0.5], [0.07, 0.56], [0.03, PIN_H], [0.001, PIN_H]] as const).map(q => new THREE.Vector2(q[0], q[1]));
  g.add(new THREE.LatheGeometry(pts, 8), { c: { y: c }, flat: true, gem: 2, glow: 0.8 });
  g.ring(0.062, 0.018, { at: [0, 0.395, 0], c: '#FFFDF6' }, 18, 8); g.ring(0.06, 0.012, { at: [0, 0.432, 0], c: '#FFE08A' }, 18, 6);
  return g;
}
/** The lane without its pins or its cushion. */
export function laneBase(): Geo {
  const g = new Geo(), L0 = LANE.from + 0.75, L1 = LANE.end - 0.25, mid = (L0 + L1) / 2, len = L0 - L1, W = LANE.w;
  // a low step of stone, and long boards on it, pale like the inside of a shell
  lbox(g, W * 2 + 0.62, 0.1, len + 0.3, { at: [0, 0.01, mid], c: { fn: q => mix(ROCK_LO, ROCK_HI, smooth(-0.04, 0.07, q.y)) } }, 0.05);
  const boards = 6, bw = (W * 2) / boards, tone = ['#FFF3E4', '#FFE9DC', '#FFF7EC', '#FFEBE4', '#FFF1E0', '#FFE7DA'];
  for (let i = 0; i < boards; i++) for (let k = 0; k < 3; k++) { const z0 = L0 - (len / 3) * k - (i % 2 ? 0.5 : 0) * (k ? 1 : 0), z1 = k === 2 ? L1 : L0 - (len / 3) * (k + 1) - (i % 2 ? 0.5 : 0); lbox(g, bw - 0.012, 0.03, Math.abs(z0 - z1) - 0.012, { at: [-W + bw * (i + 0.5), LANE.y - 0.014, (z0 + z1) / 2], c: shade(tone[(i + k * 2) % 6]!, k % 2 ? 0.02 : 0) }, 0.008); }
  // the line where he starts, and small gems that show the way
  pbox(g, W * 2 - 0.03, 0.006, 0.05, { at: [0, LANE.y + 0.003, LANE.from - 0.55], c: '#F0699F' });
  ([[0, 0.9], [-0.22, 1.12], [0.22, 1.12], [-0.44, 1.34], [0.44, 1.34]] as const).forEach(([x, z], i) => g.add(new THREE.OctahedronGeometry(1, 0), { at: [x, LANE.y + 0.004, z], s: [0.05, 0.012, 0.1], c: ['#8A62DC', '#4FAAEA', '#4FAAEA', '#F0699F', '#F0699F'][i]!, flat: true }));
  // the edges: smooth logs of stone, with crystals on them
  for (const sd of [-1, 1]) {
    const x = sd * (W + 0.13); g.tube([[x, 0.13, L0 - 0.1], [x, 0.13, mid], [x, 0.13, L1 + 0.1]], 0.105, { c: { fn: q => mix('#C9A6D2', '#FFF4FB', smooth(0.05, 0.24, q.y)) } }, 20, 14);
    g.ball(0.125, { at: [x, 0.13, L0 - 0.08], c: { y: ['#C9A6D2', '#FFF4FB'] } }, 14);
    for (let i = 0; i < 6; i++) { const z = L0 - 0.7 - i * 1.16; crystal(g, { h: 0.15 + (i % 2) * 0.07, r: 0.058, c: NOTES[(i * 3 + (sd > 0 ? 1 : 4)) % 8]!, at: [x + sd * 0.03, 0.17, z], rot: [0, 0, -sd * 0.16], seed: 300 + i + sd * 11, glow: 0.9 }); }
  }
  // the end: an arch of two crystals with a garland, and rock behind the cushion
  const z = LANE.end - 0.42;
  for (const sd of [-1, 1]) { crystal(g, { h: 1.35, r: 0.19, c: sd < 0 ? NOTES[5]! : NOTES[0]!, at: [sd * (W + 0.3), -0.05, z + 0.12], rot: [0, 0, -sd * 0.07], seed: 320 + sd, glow: 0.85 }); crystal(g, { h: 0.62, r: 0.13, c: sd < 0 ? NOTES[7]! : NOTES[2]!, at: [sd * (W + 0.56), -0.05, z + 0.3], rot: [0.16, 0, -sd * 0.34], seed: 324 + sd, glow: 0.85 }); }
  const a: V3 = [-(W + 0.22), 1.42, z + 0.14], b: V3 = [W + 0.22, 1.42, z + 0.14], sag = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, 1.42 - 0.2 * Math.sin(Math.PI * t), z + 0.14];
  g.tube([a, sag(0.25), sag(0.5), sag(0.75), b], 0.014, { c: ROPE }, 20, 6);
  for (let i = 0; i < 7; i++) { const [px, py, pz] = sag((i + 0.75) / 7.5), t = 0.11; g.extrude(new THREE.Shape([new THREE.Vector2(-t, 0), new THREE.Vector2(t, 0), new THREE.Vector2(0, -0.2)]), 0.012, { at: [px, py - 0.01, pz], c: ['#FF9CC0', '#FFE27A', '#B6ECC4', '#A8DDF5', '#C9B4F4', '#FFB48C', '#FF9CC0'][i]! }, 0.004, 1); }
  return g;
}
/** The big cushion that stops him: its middle at the origin. */
export function laneCushion(): Geo {
  const g = new Geo(), W = LANE.w - 0.02, n = 5;
  for (let i = 0; i < n; i++) g.ball(1, { at: [-W + (W * 2) * ((i + 0.5) / n), 0, 0], s: [(W / n) * 1.16, 0.34, 0.2], c: { y: i % 2 ? ['#F07CA8', '#FFC4DA'] : ['#F593B8', '#FFD6E6'] } }, 20);
  for (let i = 1; i < n; i++) g.ball(0.03, { at: [-W + (W * 2) * (i / n), 0.02, 0.15], c: GOLD }, 10);
  return g;
}
function crystalLane(): Model {
  const g = laneBase();
  g.merge(laneCushion(), { at: [0, 0.36, LANE.end - 0.12] });
  for (let i = 0; i < 10; i++) { const [x, z] = pinAt(i); g.merge(pinGeo(i), { at: [x, LANE.y, z] }); }
  return { hard: g, radius: 0.9, colliders: [3.4, 2.4, 1.4, 0.4, -0.6, -1.6, -2.6, -3.6].map(z => [0, z, 0.86] as [number, number, number]), thumb: { y: 0.4, zoom: 1.2 } };
}
/** Cuarzo when he is a ball (0.3 in radius): the plates run from side to side, so one sees him roll. `shut` = nothing sticks out. */
export function cuarzoBall(accent: ColorLike, fur: ColorLike, r = 0.31, shut = false): Geo {
  const g = new Geo(), s = new THREE.SphereGeometry(1, 56, 72), P = s.getAttribute('position') as THREE.BufferAttribute, n = 11;
  const lo = col(shade(accent, 0.24)).clone(), hi = col(mix(accent, '#FFFFFF', 0.12)).clone(), rim = col(mix(accent, '#FFFFFF', 0.56)).clone(), skin = col(fur).clone(), paint: THREE.Color[] = [];
  for (let i = 0; i < P.count; i++) {
    // the poles are his sides (x)
    const x = P.getY(i), y = P.getX(i), z = P.getZ(i), side = Math.abs(x), a = (Math.atan2(y, z) / TAU + 0.5) * n, k = Math.floor(a), f = a - k, face = k === 0 || k === n - 1;
    const step = smooth(0, 0.1, f) * (1 - smooth(0.8, 1, f)), cap = smooth(0.82, 0.9, side), dots = Math.min(1, Math.abs(((x * 4.5 + (k % 2) * 0.5) % 1 + 1) % 1 - 0.5) * 5);
    const R = r * (1 + (1 - cap) * (0.05 * step - 0.02) + 0.03 * cap), c = lo.clone().lerp(hi, step * (0.55 + 0.45 * dots)).lerp(rim, (1 - cap) * smooth(0.62, 0.86, f) * (1 - smooth(0.94, 1, f)));
    if (cap > 0) c.lerp(rim, cap * (1 - smooth(0.93, 0.97, side))).lerp(hi, smooth(0.94, 0.98, side) * 0.8);
    P.setXYZ(i, x * R, y * R, z * R); paint.push(face ? c.lerp(skin, 0.5 * (1 - cap)) : c);
  }
  s.computeVertexNormals(); let i = 0; const idx = s.getIndex()!; if (idx) { const a = idx.array as Uint16Array; for (let k = 0; k < a.length; k += 3) { const t = a[k]!; a[k] = a[k + 1]!; a[k + 1] = t; } s.computeVertexNormals(); }
  g.add(s, { c: { fn: () => paint[i++]! } });
  if (shut) return g;
  // what does not fit inside: an ear, the tip of the tail, a crystal
  g.taper([[-0.12, r * 0.93, 0.1], [-0.15, r * 1.05, 0.14], [-0.16, r * 1.13, 0.2]], t => 0.034 * (1 - 0.55 * t), { c: skin }, 6, 8);
  g.taper([[0.1, r * 0.9, 0.12], [0.12, r * 1.03, 0.17], [0.1, r * 1.08, 0.25]], t => 0.03 * (1 - 0.6 * t), { c: { y: [accent, '#FFFFFF'] } }, 6, 8);
  return g;
}

// ───────────────────────── trees and small things ─────────────────────────

/** A drop of glass: eight faces. */
const drop = (g: Geo, at: V3, r: number, c: ColorLike, sway: number): void => { g.add(new THREE.OctahedronGeometry(1, 0), { at, s: [r, r * 1.5, r], c, flat: true, gem: 2, glow: 0.9, sway }); };

/** A willow whose branches are strands of glass: they tinkle when there is wind. `lo`, `hi` = its crown. */
function crystalWillow(p: Params, rnd: () => number): Model {
  const s = new Geo(), lo = colorP(p, 'lo', '#E79AC6'), hi = colorP(p, 'hi', '#FFE0EF'), h = 1.75 + rnd() * 0.25, lean = (rnd() - 0.5) * 0.3, top: V3 = [lean, h + 0.55, 0];
  s.taper([[0, -0.05, 0], [lean * 0.1 - 0.08, h * 0.45, 0.02], [lean, h + 0.3, 0]], t => 0.2 * (1.5 - 0.8 * t) * (t < 0.12 ? 1.35 - t * 2.9 : 1), { c: { y: ['#B79BCB', '#F3E6F4'] }, sway: [0, 0.25] }, 8, 10, false);
  for (const [dx, dz] of [[0.5, 0.2], [-0.5, 0.15], [0.05, -0.45]] as const) s.taper([[lean * 0.6, h * 0.72, 0], [lean + dx * 0.6, h + 0.2, dz * 0.6], [lean + dx, h + 0.55, dz]], t => 0.085 * (1 - 0.6 * t), { c: '#E7D3EA', sway: 0.25 }, 5, 7, false);
  // the crown: a low dome of puffs
  s.ball(1.02, { at: [top[0], top[1] + 0.05, top[2]], s: [1.16, 0.66, 1.08], c: { y: [lo, hi], pow: 0.8 }, sway: [0.3, 0.8] }, 18);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + rnd() * 0.4, d = 0.92 + rnd() * 0.14, r = 0.36 + rnd() * 0.12; s.ball(r, { at: [top[0] + Math.sin(a) * d, top[1] - 0.1 + rnd() * 0.16, top[2] + Math.cos(a) * d], s: [1.08, 0.84, 1.08], c: { y: [lo, hi], pow: 0.8 }, sway: [0.35, 0.8] }, 12); }
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + rnd() * 0.6, d = 0.46 + rnd() * 0.12, r = 0.34 + rnd() * 0.1; s.ball(r, { at: [top[0] + Math.sin(a) * d, top[1] + 0.48 + rnd() * 0.1, top[2] + Math.cos(a) * d], s: [1.1, 0.8, 1.1], c: { y: [mix(lo, hi, 0.6), mix(hi, '#FFFFFF', 0.45)] }, sway: 0.8 }, 12); }
  // the strands
  const n = 20, tones = ['#FF9CC8', '#9FDCFF', '#C9B0FF', '#FFE08A', '#A9F2DA'];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd() * 0.2, d = 1.18 + rnd() * 0.14, x = top[0] + Math.sin(a) * d, z = top[2] + Math.cos(a) * d * 0.96, y0 = top[1] - 0.2, len = 0.85 + rnd() * 0.65, k = 4 + Math.floor(rnd() * 2);
    s.cyl(0.0075, 0.0075, len, { at: [x, y0 - len / 2, z], c: '#FFF2FA', sway: 0.7 }, 4, true);
    for (let j = 0; j < k; j++) drop(s, [x, y0 - ((j + 0.7) / k) * len, z], 0.045 + 0.02 * ((j + i) % 2) + (j === k - 1 ? 0.02 : 0), tones[(i + j) % tones.length]!, 0.7);
  }
  return { soft: s, radius: 0.34, thumb: { y: 1.5, zoom: 1.15 } };
}

/** A lamp with a crystal in it: it hangs from a bent post. */
function gemLantern(p: Params, rnd: () => number): Model {
  const g = new Geo(), k = pairs(pick(p, rnd))[0]!;
  g.cyl(0.16, 0.2, 0.12, { at: [0, 0.05, 0], c: { y: [ROCK_LO, ROCK_HI] } }, 10);
  g.taper([[0, 0, 0], [0, 0.95, 0], [0.04, 1.36, 0], [0.24, 1.55, 0], [0.42, 1.48, 0]], t => 0.066 - 0.03 * t, { c: { y: [WOOD_D, WOOD_L] } }, 14, 8);
  g.ring(0.07, 0.022, { at: [0, 0.42, 0], c: ROPE }, 10, 5); g.ring(0.068, 0.022, { at: [0, 0.47, 0], c: ROPE }, 10, 5);
  g.cyl(0.012, 0.012, 0.14, { at: [0.4, 1.41, 0], c: GOLD }, 5); g.cyl(0.05, 0.1, 0.07, { at: [0.4, 1.32, 0], c: { y: [shade(GOLD, 0.2), GOLD] } }, 10);
  crystal(g, { h: 0.17, r: 0.12, c: k, seed: 17, tip: 1.5, gem: 2, glow: 1.6, at: [0.4, 1.3, 0], rot: [Math.PI, 0, 0] });
  return { hard: g, radius: 0.18, thumb: { y: 0.9 } };
}

/** The board at the landing: a gem carved in it. */
function welcomeSignLaguna(): Model {
  const g = new Geo();
  crystal(g, { h: 1.25, r: 0.16, c: GEMS.cielo!, at: [-0.72, -0.1, 0], rot: [0, 0, 0.07], seed: 5 }); crystal(g, { h: 1.4, r: 0.17, c: GEMS.rosa!, at: [0.72, -0.1, 0], rot: [0, 0, -0.06], seed: 6 });
  lbox(g, 1.5, 0.66, 0.12, { at: [0, 0.95, 0.06], rot: [-0.05, 0, 0.015], c: { y: [WOOD, WOOD_L] } }, 0.1); lbox(g, 1.32, 0.5, 0.05, { at: [0, 0.95, 0.125], rot: [-0.05, 0, 0.015], c: '#FFF6E4' }, 0.08);
  const gem = new THREE.Shape([[-0.2, 0.06], [-0.11, 0.16], [0.11, 0.16], [0.2, 0.06], [0, -0.17]].map(q => new THREE.Vector2(q[0], q[1])));
  g.extrude(gem, 0.03, { at: [0, 0.95, 0.15], c: '#8A62DC' }, 0.008, 1);
  ([[[-0.2, 0.06], [-0.11, 0.16], [-0.07, 0.06]], [[0.2, 0.06], [0.11, 0.16], [0.07, 0.06]], [[-0.07, 0.06], [0.07, 0.06], [0, -0.17]], [[-0.11, 0.16], [0.11, 0.16], [0, 0.06]]] as const).forEach((t, i) => g.extrude(new THREE.Shape(t.map(q => new THREE.Vector2(q[0], q[1]))), 0.004, { at: [0, 0.95, 0.188], c: ['#B695F2', '#A27BE8', '#C8AEFA', '#DCCBFF'][i]! }, 0, 1));
  for (const [x, y, c] of [[-0.46, 1.04, '#FFB0CE'], [-0.4, 0.84, '#9FDCFF'], [0.44, 0.88, '#FFD98A'], [0.47, 1.06, '#A9F2DA']] as const) g.add(new THREE.OctahedronGeometry(0.055, 0), { at: [x, y, 0.16], s: [1, 1.3, 0.5], c, flat: true });
  return { hard: g, radius: 0.5, colliders: [[-0.6, 0, 0.3], [0.6, 0, 0.3]], thumb: { y: 0.8 } };
}

/** An abacus as tall as a child: four rods, ten beads on each. */
function crystalAbacus(): Model {
  const g = new Geo(), W = 1.5, H = 1.25, tones = ['#F0699F', '#F7B23F', '#3FBF9B', '#4FAAEA'];
  for (const x of [-W / 2, W / 2]) { lbox(g, 0.12, H + 0.24, 0.12, { at: [x, H / 2 + 0.12, 0], c: { y: [WOOD_D, WOOD_L] } }, 0.035); g.ball(0.085, { at: [x, H + 0.27, 0], c: GOLD }, 10); lbox(g, 0.18, 0.1, 0.46, { at: [x, 0.05, 0], c: grad(WOOD_D, 0.1) }, 0.03); }
  lbox(g, W + 0.12, 0.11, 0.12, { at: [0, H + 0.12, 0], c: grad(WOOD_L, 0.12) }, 0.035); lbox(g, W + 0.12, 0.11, 0.12, { at: [0, 0.2, 0], c: grad(WOOD, 0.12) }, 0.035);
  tones.forEach((c, r) => {
    const y = 0.4 + r * 0.235; g.cyl(0.014, 0.014, W, { at: [0, y, 0], rot: [0, 0, Math.PI / 2], c: '#F3E3C2' }, 6);
    const left = [7, 4, 9, 6][r]!;
    for (let i = 0; i < 10; i++) { const x = i < left ? -W / 2 + 0.13 + i * 0.108 : W / 2 - 0.13 - (9 - i) * 0.108; g.add(new THREE.OctahedronGeometry(0.098, 1), { at: [x, y, 0], s: [0.55, 1, 1], c, flat: true, gem: 2, glow: 0.5 }); }
  });
  return { hard: g, radius: 0.5, colliders: [[-0.55, 0, 0.3], [0.55, 0, 0.3]], thumb: { y: 0.8 } };
}

/** A small cart full of crystals, on its bit of track. */
function gemCart(_p: Params, rnd: () => number): Model {
  const g = new Geo();
  for (const z of [-0.3, 0.3]) g.cyl(0.028, 0.028, 2.3, { at: [0, 0.1, z], rot: [0, 0, Math.PI / 2], c: '#B9B3CF' }, 6);
  for (let i = -2; i <= 2; i++) lbox(g, 0.13, 0.06, 0.86, { at: [i * 0.48, 0.03, 0], c: grad(WOOD_D, 0.1) }, 0.02);
  for (const x of [-0.34, 0.34]) for (const z of [-0.33, 0.33]) { g.cyl(0.13, 0.13, 0.06, { at: [x, 0.23, z], rot: [Math.PI / 2, 0, 0], c: '#8E86A8' }, 14); g.cyl(0.05, 0.05, 0.075, { at: [x, 0.23, z], rot: [Math.PI / 2, 0, 0], c: GOLD }, 10); }
  const tub = (w: number, d: number, y: number): V3[] => { const pts: V3[] = []; for (let i = 0; i < 28; i++) { const a = -(i / 28) * TAU, cs = Math.cos(a), sn = Math.sin(a), p = 0.55; pts.push([Math.sign(sn) * Math.pow(Math.abs(sn), p) * w, y, Math.sign(cs) * Math.pow(Math.abs(cs), p) * d]); } return pts; };
  const rows = [tub(0.02, 0.02, 0.3), tub(0.4, 0.27, 0.3), tub(0.46, 0.32, 0.4), tub(0.56, 0.4, 0.82), tub(0.6, 0.44, 0.84), tub(0.6, 0.44, 0.88), tub(0.52, 0.36, 0.88), tub(0.5, 0.34, 0.66), tub(0.02, 0.02, 0.66)];
  sheet(g, rows, true, rows.flatMap((r, j) => r.map(() => (j < 3 ? shade(WOOD, 0.14) : j < 4 ? WOOD_L : j < 7 ? '#C8C2DC' : '#6E5A86'))));
  for (const x of [-0.24, 0.24]) pbox(g, 0.05, 0.5, 0.86, { at: [x, 0.56, 0], c: '#A79FBE', s: [1, 1, 0.94] });
  for (let i = 0; i < 9; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * 0.34, lean = 0.15 + d * 1.6; crystal(g, { h: 0.18 + rnd() * 0.2, r: 0.07 + rnd() * 0.03, c: GEMS[NAMES[i % 5]!]!, at: [Math.sin(a) * d * 1.2, 0.72, Math.cos(a) * d * 0.8], rot: [Math.cos(a) * lean, 0, -Math.sin(a) * lean], seed: 100 + i, gem: 1 }); }
  return { hard: g, radius: 0.62, thumb: { y: 0.6 } };
}

/** A flower with petals of thin glass. `c0` = its colour. */
function glassFlower(p: Params, rnd: () => number): Model {
  const s = new Geo(), tones = ['#FF9CC8', '#9FDCFF', '#C9B0FF', '#FFD98A'], n = 1 + Math.floor(rnd() * 3), own = typeof p.c0 === 'string' ? p.c0 : null;
  for (let i = 0; i < n; i++) {
    const a = rnd() * TAU, d = i ? 0.1 + rnd() * 0.12 : 0, h = 0.24 + rnd() * 0.16, x = Math.sin(a) * d, z = Math.cos(a) * d, c = own ?? tones[Math.floor(rnd() * 4)]!, m = 5;
    s.taper([[x, 0, z], [x + 0.02, h * 0.6, z], [x, h, z]], () => 0.011, { c: '#6FC9A6', sway: [0, 0.5] }, 4, 5, false);
    for (let j = 0; j < m; j++) { const b = (j / m) * TAU; s.add(new THREE.OctahedronGeometry(1, 0), { at: [x + Math.sin(b) * 0.055, h + 0.022, z + Math.cos(b) * 0.055], rot: [0.6 * Math.cos(b), 0, -0.6 * Math.sin(b)], s: [0.034, 0.014, 0.034], c, flat: true, gem: 2, glow: 0.8, sway: 0.5 }); }
    s.ball(0.024, { at: [x, h + 0.02, z], c: '#FFF1B8', glow: 0.6, sway: 0.5 }, 6);
  }
  s.blade([[0.02, 0, 0], [0.08, 0.1, 0.03], [0.15, 0.13, 0.05]], t => 0.03 * Math.sin(Math.PI * Math.min(1, t + 0.1)), 0.004, { c: '#7FD6AE', sway: 0.2 }, 4);
  return { soft: s, thumb: { y: 0.2 } };
}

/** Bits of crystal in the sand. */
function gemPebbles(p: Params, rnd: () => number): Model {
  const g = new Geo(), names = typeof p.gem === 'string' ? p.gem.split('+') : NAMES;
  for (let i = 0; i < 4; i++) { const a = rnd() * TAU, d = rnd() * 0.32, r = 0.035 + rnd() * 0.04, k = GEMS[names[Math.floor(rnd() * names.length)]!]!; g.add(new THREE.OctahedronGeometry(1, 0), { at: [Math.sin(a) * d, r * 0.4, Math.cos(a) * d], rot: [rnd() * 3, rnd() * 3, rnd()], s: [r, r * 1.3, r * 0.85], c: mix(k[0], k[1], 0.35 + rnd() * 0.5), flat: true, gem: 1, glow: 0.7 }); }
  return { hard: g, thumb: { y: 0.05 } };
}

/** A rounded rock of the island, sometimes with a few crystals on it. */
function lagunaRock(p: Params, rnd: () => number): Model {
  const g = new Geo(), r = numP(p, 'r', 0.5 + rnd() * 0.3), seed = rnd() * 40, s = new THREE.IcosahedronGeometry(1, 4), P = s.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < P.count; i++) { const a = P.getX(i), b = P.getY(i), c = P.getZ(i), w = 1 + 0.13 * lump(a * 1.5, b * 1.5, c * 1.5, seed); P.setXYZ(i, a * r * 1.12 * w, b * r * 0.74 * w, c * r * w); }
  s.computeVertexNormals();
  g.add(s, { at: [0, r * 0.42, 0], c: { fn: q => mix(mix(ROCK_LO, ROCK_HI, smooth(-0.1, r * 1.1, q.y)), '#FFFFFF', Math.max(0, lump(q.x * 5 / r, q.y * 5 / r, q.z * 5 / r, seed)) * 0.2) } });
  if (p.gem !== 'none' && rnd() > 0.35) cluster(g, { h: r * 0.62, r: r * 0.13, c: pairs(pick(p, rnd)), n: 4, small: 3, seed, at: [r * 0.35 * (rnd() - 0.5), r * 0.98, r * 0.2], lean: 0.55 });
  return { hard: g, radius: r * 1.05, thumb: { y: r * 0.5 } };
}

/** The bridges to the islet: planks from x −half to +half (the walking surface is the deck's y), posts that are crystals. */
function lagunaBridge(p: Params): Model {
  const g = new Geo(), L = numP(p, 'len', 6), n = Math.round(L / 0.42), H = 0.62;
  for (let i = 0; i < n; i++) { const x = -L / 2 + (i + 0.5) * (L / n), arc = 0.0; lbox(g, L / n - 0.045, 0.09, 1.72 + (i % 3) * 0.04, { at: [x, arc - 0.045, 0], rot: [0, (i % 2 ? 1 : -1) * 0.012, 0], c: { y: [WOOD, i % 2 ? WOOD_L : lighten(WOOD_L, 0.12)] } }, 0.025); }
  for (const z of [-0.62, 0.62]) lbox(g, L, 0.13, 0.13, { at: [0, -0.15, z], c: grad(WOOD_D, 0.1) }, 0.03);
  const posts = Math.max(2, Math.round(L / 1.9) + 1);
  for (const side of [-1, 1]) {
    const tops: V3[] = [];
    for (let i = 0; i < posts; i++) {
      const x = -L / 2 + 0.16 + (i / (posts - 1)) * (L - 0.32), z = side * 0.93, k = GEMS[NAMES[(i + (side > 0 ? 2 : 0)) % 5]!]!;
      g.cyl(0.085, 0.1, 1.5, { at: [x, -0.72, z], c: { y: [WOOD_D, WOOD] } }, 8);
      crystal(g, { h: H * 0.72, r: 0.095, c: k, seed: 130 + i + side * 9, at: [x, 0, z], glow: 1.0 });
      tops.push([x, H * 0.66, z]);
    }
    for (let i = 0; i + 1 < tops.length; i++) { const a = tops[i]!, b = tops[i + 1]!; g.tube([a, [(a[0] + b[0]) / 2, a[1] - 0.14, a[2]], b], 0.024, { c: ROPE }, 8, 6); }
  }
  return { hard: g, thumb: { y: 0.3, zoom: 1.2 } };
}

defineModels({
  crystal_bunch: crystalBunch, crystal_great: crystalGreat, crystal_gate: crystalGate, geode_rock: geodeRock,
  gem: gemModel, geode_house: geodeHouse, geode_bench: geodeBench, crystal_cave: crystalCave, great_crystal: greatCrystal,
  crystal_willow: crystalWillow, gem_lantern: gemLantern, welcome_sign_laguna: welcomeSignLaguna, crystal_abacus: crystalAbacus, gem_cart: gemCart,
  glass_flower: glassFlower, gem_pebbles: gemPebbles, laguna_rock: lagunaRock, laguna_bridge: lagunaBridge, crystal_chimes: crystalChimes, crystal_lane: crystalLane,
});
void bead;
