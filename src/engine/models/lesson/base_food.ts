/** The first foods a child learns to name, for the 3D pictures of the study packs. Ids: wo_*. */
import * as THREE from 'three';
import { Geo, rng, type Paint, type Part, type V3 } from '../../kit/geo';
import { softMaterial } from '../../kit/material';
import { colorP } from '../props/common';
import { defineModels, type Model, type Params } from '../types';
import { G, Gf, PI, TAU, blob, citrus, cord, dot, drop, egg, hi, lo, loft, mix, poly, rbox, sized, skin, slab, type P2 } from './cosas_parts';

const main = (p: Params, d: string): string => colorP(p, 'c0', d);
/** A soft light on something small or shiny. */
const gloss = (g: Geo, at: V3, s: V3, rot: V3 = [0, 0, 0], c = '#FFFFFF', seg = 8): void => { g.ball(1, { at, s, rot, c, glow: 0.2 }, seg); };
const LEAF = '#6CBF5F', STEM = '#A67A4E';

// ───────────────────────────── shapes ─────────────────────────────

/** Closed rows of points, turned so that they always look outwards. */
function solid(g: Geo, rows: V3[][], o: Part): void {
  const c = new THREE.Vector3(), n = rows[0]!.length;
  for (const r of rows) for (const p of r) c.add(new THREE.Vector3(...p).divideScalar(rows.length * n));
  let vol = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n; j++) {
    const k = (j + 1) % n;
    a.set(...rows[i]![j]!).sub(c); b.set(...rows[i]![k]!).sub(c); d.set(...rows[i + 1]![j]!).sub(c); vol += a.dot(b.clone().cross(d));
    a.set(...rows[i + 1]![k]!).sub(c); vol += b.dot(a.clone().cross(d));
  }
  skin(g, rows, o, true, vol > 0);
}
/** A ball pulled into another shape: `f` says where each direction ends. */
function lump(g: Geo, f: (d: THREE.Vector3) => V3, o: Part, n = 28, m = 18): void {
  solid(g, Array.from({ length: m + 1 }, (_, i) => {
    const t = Math.min(PI - 0.012, Math.max(0.012, (i / m) * PI));
    return Array.from({ length: n }, (_, j) => { const a = (j / n) * TAU; return f(new THREE.Vector3(Math.sin(t) * Math.sin(a), -Math.cos(t), Math.sin(t) * Math.cos(a))); });
  }), o);
}
/** A thin thing (a leaf, a potato chip): `f` gives its middle surface from (r 0 … 1, angle), looking at +z. */
function thin(g: Geo, f: (r: number, a: number) => V3, th: number, o: Part, n = 32, rs: number[] = [0.02, 0.35, 0.65, 0.87, 0.97]): void {
  const at = (r: number, k: number): V3[] => Array.from({ length: n }, (_, j) => { const q = f(r, (j / n) * TAU); return [q[0], q[1], q[2] + (k * th) / 2]; });
  solid(g, [...rs.map(r => at(r, 1)), at(1, 0), ...[...rs].reverse().map(r => at(r, -1))], o);
}
/** A leaf that starts at the origin and goes up, a little folded along its vein. */
function leaf(g: Geo, len: number, w: number, o: { at?: V3; rot?: V3; c?: string } = {}): void {
  const c = o.c ?? LEAF, q = new Geo(), bend = (y: number): number => -0.32 * len * (y / len) ** 2;
  thin(q, (r, a) => { const y = len * (0.5 - 0.5 * Math.cos(a) * r), x = w * 0.5 * Math.sin(a) * r * (1 - 0.32 * Math.cos(PI - a)); return [x, y, bend(y) + Math.abs(x) * 0.42]; }, len * 0.055, { c: { fn: p => mix(lo(c, 0.14), hi(c, 0.2), p.y / len) } }, 26);
  cord(q, [0.02, 0.4, 0.86].map(k => [0, len * k, bend(len * k) + len * 0.026] as V3), t => len * 0.028 * (1.1 - t * 0.7), { c: hi(c, 0.45) }, 8, 6);
  g.merge(q, { at: o.at ?? [0, 0, 0], rot: o.rot ?? [0, 0, 0] });
}
/** A deep bowl with a border of `mark`. */
function bowlOf(h: Geo, s: Geo, c: string, R: number, H: number, mark: 'dots' | 'line' | 'none'): void {
  h.turned([[0, 0], [R * 0.46, 0], [R * 0.5, 0.008], [R * 0.49, 0.022], [R * 0.76, 0.055], [R * 0.95, H * 0.62], [R, H - 0.008], [R * 0.985, H], [R * 0.93, H - 0.01], [R * 0.88, H - 0.045]], { c: G(c, 0.22, 0.16) }, 42, 3);
  h.ring(R * 0.975, 0.011, { at: [0, H - 0.002, 0], c: hi(c, 0.55) }, 44, 7);
  if (mark === 'dots') for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU + 0.15, r = R * 0.955; dot(s, [Math.sin(a) * r, H * 0.63, Math.cos(a) * r], [0.0235, 0.0235, 0.007], hi(c, 0.75), a, 0.36, 10); }
  if (mark === 'line') for (const [y, r, w] of [[0.66, 0.968, 0.0075], [0.5, 0.905, 0.0055]] as const) h.ring(R * r, w, { at: [0, H * y, 0], c: hi(c, 0.5) }, 44, 5);
}
/** Turns a thing so that its +y looks along `n`, spun by `spin`. */
const along = (n: THREE.Vector3, spin: number): THREE.Quaternion => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n.clone().normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), spin));

// ───────────────────────────── to drink ─────────────────────────────

let clear: THREE.Material | undefined;
function water(p: Params): Model {
  const c = main(p, '#62BDF2'), h = new Geo(), s = new Geo(), R = 0.128, H = 0.34, yl = H * 0.74, y0 = H * 0.09, gx = -0.055, w = (y: number): number => R * (0.8 + 0.2 * (y / H));
  const T = new Geo(), L = new Geo();
  T.turned([[0, 0], [w(0) * 0.94, 0], [w(0), 0.01], [w(y0) + 0.001, y0], [w(y0) * 0.9, y0 + 0.012], [0, y0 + 0.008]], { c: { y: ['#8CC8EA', '#D3F0FB'] } }, 40, 4);
  T.lathe([[w(y0) - 0.004, y0], [w(yl) - 0.005, yl]], { c: { y: [lo(c, 0.02), hi(c, 0.3)] }, glow: 0.14 }, 40);
  T.turned([[w(yl) - 0.005, yl], [w(yl) * 0.6, yl + 0.002], [0, yl + 0.002]], { c: hi(c, 0.62) }, 36, 2);
  T.ring(w(yl) - 0.006, 0.0045, { at: [0, yl, 0], c: '#F2FBFF' }, 40, 6);
  T.ring(w(H) - 0.003, 0.0085, { at: [0, H, 0], c: '#EAF8FF' }, 44, 8);
  // ice, half in and half out
  for (const [x, y, z, r, k] of [[-0.042, 0.014, 0.03, [0.35, 0.4, 0.3], 0.082], [0.045, 0.018, -0.005, [-0.3, 0.9, -0.35], 0.088]] as const) {
    rbox(T, k, k, k, { at: [x, yl + y, z], rot: [...r] as V3, c: { y: ['#D8F2FF', '#FFFFFF'] }, glow: 0.22 }, 0.017, 3);
  }
  for (const [a, y0_, y1, r] of [[-0.62, 0.3, 0.86, 0.0095], [-0.34, 0.5, 0.8, 0.006], [0.95, 0.25, 0.7, 0.006]] as const) { const q = (y: number): V3 => [Math.sin(a) * (w(y * H) + 0.0025), y * H, Math.cos(a) * (w(y * H) + 0.0025)]; cord(L, [q(y0_), q(y1)], r, { c: '#FFFFFF', glow: 0.2 }, 2, 7); }
  for (const [a, y, r] of [[0.3, 0.3, 0.012], [0.52, 0.46, 0.0085], [0.12, 0.54, 0.007]] as const) egg(L, [Math.sin(a) * (w(y * H) - 0.003), y * H, Math.cos(a) * (w(y * H) - 0.003)], r, '#E3F6FF', 9);
  h.merge(T, { at: [gx, 0, 0] }); s.merge(L, { at: [gx, 0, 0] });
  // one big drop beside it
  const D = new Geo();
  D.turned([[0, 0], [0.042, 0.006], [0.063, 0.045], [0.052, 0.09], [0.024, 0.135], [0.006, 0.168], [0, 0.172]], { c: { y: [lo(c, 0.04), hi(c, 0.42)] }, glow: 0.1 }, 28, 5);
  gloss(D, [-0.026, 0.062, 0.0535], [0.009, 0.02, 0.005], [-0.12, -0.45, -0.18]);
  s.merge(D, { at: [0.155, 0, 0.055] });
  return { hard: h, soft: s, dyn: () => {
    clear ??= softMaterial({ transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false, wrap: 0.42 });
    const g = new Geo(); g.lathe([[w(yl), yl], [R, H]], { at: [gx, 0, 0], c: { y: ['#8FD0F0', '#C9ECFA'] } }, 44);
    const obj = new THREE.Mesh(g.build(), clear); obj.renderOrder = 2;
    return { obj };
  } };
}

// ───────────────────────────── bread and butter ─────────────────────────────

/** The outline of a slice: a square foot and a puffed head. */
const SLICE = (k = 1): THREE.Shape => blob(([[-0.1, 0.0], [0, -0.004], [0.1, 0.0], [0.118, 0.02], [0.116, 0.1], [0.12, 0.128], [0.148, 0.165], [0.135, 0.215], [0.075, 0.246], [0, 0.254], [-0.075, 0.246], [-0.135, 0.215], [-0.148, 0.165], [-0.12, 0.128], [-0.116, 0.1], [-0.118, 0.02]] as P2[]).map(([x, y]) => [x * k, 0.125 + (y - 0.125) * k]), 60);
function loaf(p: Params): Model {
  const crust = main(p, '#DD9A4E'), h = new Geo(), s = new Geo(), B = new Geo();
  const tone: Paint = { fn: q => mix(mix(hi(crust, 0.34), crust, Math.min(1, Math.max(0, q.y / 0.13))), lo(crust, 0.13), Math.max(0, (q.y - 0.16) / 0.1)) };
  slab(B, SLICE(), 0.5, { c: tone }, 0.034, 6, 5);
  h.merge(B, { at: [0, 0, 0], rot: [0, PI / 2, 0] });
  // three cuts on its back, where the crumb shows
  for (let i = 0; i < 3; i++) { const x = -0.145 + i * 0.14; cord(s, Array.from({ length: 7 }, (_, j) => { const u = j / 6 - 0.5; return [x + u * 0.06, 0.255 - u * u * 0.09, -u * 0.2] as V3; }), t => 0.004 + 0.0165 * Math.sin(PI * t), { c: G('#FFE3AE', 0.06, 0.2) }, 14, 8); }
  const slice = (x: number, z: number, rx: number, ry: number): void => {
    const q = new Geo();
    slab(q, SLICE(0.93), 0.05, { c: tone }, 0.016, 6, 4);
    slab(q, SLICE(0.79), 0.056, { c: { y: ['#FBE3B8', '#FFF4DB'] } }, 0.006, 6, 2);
    for (const [a, b, r] of [[-0.05, 0.17, 0.009], [0.045, 0.19, 0.0065], [0.02, 0.1, 0.0085], [-0.035, 0.07, 0.006], [0.065, 0.125, 0.006], [-0.075, 0.12, 0.0055], [0.055, 0.055, 0.0065], [-0.005, 0.14, 0.005]] as const) egg(q, [a, b, 0.0282], [r, r * 0.8, 0.0014], '#F0CD97', 8);
    h.merge(q, { at: [x, 0, z], rot: [rx, ry, 0] });
  };
  slice(0.075, 0.2, -0.24, 0.12); slice(-0.08, 0.275, -0.3, 0.1);
  drop(h, s);
  return { hard: h, soft: s };
}

function butter(p: Params): Model {
  const c = main(p, '#FFDB62'), dish = '#8CC4EE', h = new Geo(), s = new Geo();
  loft(h, [{ y: 0, w: 0.4, d: 0.2, r: 0.06 }, { y: 0.01, w: 0.42, d: 0.22, r: 0.07 }, { y: 0.026, w: 0.53, d: 0.31, r: 0.1 }, { y: 0.036, w: 0.55, d: 0.33, r: 0.11 }, { y: 0.044, w: 0.54, d: 0.32, r: 0.105 }, { y: 0.034, w: 0.48, d: 0.26, r: 0.08 }, { y: 0.026, w: 0.42, d: 0.21, r: 0.06 }], { c: { y: [lo(dish, 0.12), hi(dish, 0.6)] } }, 7);
  rbox(h, 0.29, 0.145, 0.165, { at: [-0.065, 0.1, -0.012], c: G(c, 0.14, 0.32) }, 0.02, 4);
  // one slice cut, leaning away
  rbox(h, 0.034, 0.142, 0.162, { at: [0.133, 0.098, -0.008], rot: [0, -0.06, -0.3], c: G(c, 0.12, 0.34) }, 0.0125, 3);
  gloss(s, [-0.15, 0.135, 0.071], [0.03, 0.0065, 0.003], [0, 0, 0]); gloss(s, [-0.105, 0.135, 0.071], [0.006, 0.006, 0.003]);
  return { hard: h, soft: s };
}

// ───────────────────────────── from the pot ─────────────────────────────

function chicken(p: Params): Model {
  const c = main(p, '#DE8A3C'), h = new Geo(), s = new Geo(), C = new Geo();
  h.turned([[0, 0], [0.2, 0], [0.21, 0.01], [0.33, 0.032], [0.345, 0.042], [0.335, 0.05], [0.21, 0.028], [0, 0.026]], { s: [1, 1, 0.8], c: { y: ['#B7CBEA', '#FFFFFF'] } }, 46, 2);
  h.ring(0.337, 0.0085, { at: [0, 0.047, 0], s: [1, 1, 0.8], c: '#7CC0EE' }, 46, 6);
  // lettuce under it
  for (let i = 0; i < 9; i++) { const a = -1.75 + i * 0.44, q = new Geo(); thin(q, (r, b) => [Math.sin(b) * r * 0.07, Math.cos(b) * r * 0.06, 0.013 * r * r * Math.sin(b * 5)], 0.012, { c: { fn: v => mix('#A9DD7C', '#5DB55A', Math.hypot(v.x, v.y) / 0.07) } }, 22, [0.02, 0.55, 0.92]); s.merge(q, { at: [Math.sin(a) * 0.235, 0.052, Math.cos(a) * 0.165], rot: [-1.15, 0, -a * 0.5] }); }
  const roast = (y0: number, y1: number): Paint => ({ fn: (q, n) => { const t = Math.min(1, Math.max(0, (q.y - y0) / (y1 - y0))); return mix(mix(lo(c, 0.16), hi(c, 0.16), t), '#C46A2C', 0.42 * Math.max(0, n.y) ** 3); } });
  // breast to the left, plump
  lump(C, d => { const k = 1 - 0.16 * d.x, br = 1 + 0.07 * Math.exp(-((d.z / 0.3) ** 2)) * Math.max(0, d.y); return [d.x * 0.215, d.y * 0.15 * k * br, d.z * 0.155 * k]; }, { at: [-0.03, 0.185, 0], c: roast(-0.15, 0.17) }, 34, 22);
  const leg = (z: number, side: number, k: number): void => {
    const L = new Geo();
    L.turned([[0, -0.1], [0.05, -0.094], [0.083, -0.045], [0.08, 0.015], [0.052, 0.08], [0.034, 0.12], [0.03, 0.135], [0, 0.138]], { c: roast(-0.1, 0.13) }, 24, 3);
    L.capsule(0.0195, 0.07, { at: [0, 0.155, 0], c: G('#FFF3DC', 0.12, 0.2) }, 12);
    for (const e of [-1, 1]) L.ball(0.0275, { at: [e * 0.018, 0.21, 0], c: G('#FFF3DC', 0.08, 0.25) }, 13);
    gloss(L, [-0.045, 0.012, side * 0.063], [0.008, 0.028, 0.006], [0, side > 0 ? -0.6 : 0.6, 0.12]);
    C.merge(L, { at: [0.105, 0.165, z], rot: [side * 0.16, 0, -0.98], s: k });
  };
  leg(0.115, 1, 1.06); leg(-0.1, -1, 1);
  // a folded wing
  const W = new Geo();
  lump(W, d => [d.x * 0.085, d.y * 0.052 * (1 + 0.35 * d.x), d.z * 0.034], { rot: [0, 0, 0.32], c: roast(-0.05, 0.06) }, 22, 14);
  lump(W, d => [d.x * 0.066, d.y * 0.03, d.z * 0.025], { at: [-0.02, -0.036, 0.012], rot: [0, 0, -0.38], c: roast(-0.03, 0.045) }, 18, 12);
  C.merge(W, { at: [-0.1, 0.18, 0.142], rot: [-0.08, -0.22, 0] });
  gloss(C, [-0.115, 0.287, 0.076], [0.042, 0.011, 0.01], [0.7, 0, 0.16], '#FFE9C4'); gloss(C, [-0.04, 0.305, 0.068], [0.011, 0.009, 0.008], [0.6, 0, 0], '#FFE9C4');
  s.merge(C, { at: [-0.01, -0.005, 0] });
  drop(h, s);
  return { hard: h, soft: s };
}

function rice(p: Params): Model {
  const c = main(p, '#5BA9EC'), h = new Geo(), s = new Geo(), R = 0.21, H = 0.17, r = rng(11);
  bowlOf(h, s, c, R, H, 'dots');
  const top = (a: number, k: number): V3 => [Math.sin(a) * R * 0.95 * k, H - 0.006 + 0.13 * Math.sqrt(Math.max(0, 1 - k * k)), Math.cos(a) * R * 0.95 * k];
  s.turned([[R * 0.93, H - 0.03], ...[0.97, 0.88, 0.7, 0.45, 0.2, 0].map(k => [R * 0.93 * k, top(0, k)[1] - 0.006] as [number, number])], { c: { y: ['#E9E1EE', '#F6F1F5'] } }, 32, 2);
  const N = 300;
  for (let i = 0; i < N; i++) {
    const rim = i >= 252, k = rim ? 0.985 : ((i + 0.5) / 252) ** 0.41 * 0.965, a = rim ? ((i - 252) / 48) * TAU : i * 2.39996, q = top(a, k), n = new THREE.Vector3(q[0] / 0.2, (q[1] - H + 0.006) / 0.13 + 0.15, q[2] / 0.2);
    if (k > 0.55 && Math.cos(a) < -0.45) continue;
    if (rim) q[1] = H + 0.006 + 0.004 * Math.sin(i * 2.3);
    const spin = along(n, r() * TAU).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (r() - 0.5) * 0.9));
    s.ball(1, { at: q, q: spin, s: [0.0118, 0.0112, 0.0245], c: { y: [mix('#E4DCEA', '#FFFFFF', r() * 0.5), '#FFFFFF'] } }, 6);
  }
  leaf(s, 0.12, 0.085, { at: [0.012, H + 0.108, 0.02], rot: [0.5, 0, -0.75] }); leaf(s, 0.105, 0.075, { at: [0.004, H + 0.108, 0.02], rot: [0.55, 0, 0.7], c: '#7FCB68' });
  return { hard: h, soft: s };
}

function beans(p: Params): Model {
  const c = main(p, '#E8925F'), h = new Geo(), s = new Geo(), R = 0.225, H = 0.165, r = rng(5), broth = '#6E3B2C';
  bowlOf(h, s, c, R, H, 'line');
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; dot(s, [Math.sin(a) * R * 0.945, H * 0.58, Math.cos(a) * R * 0.945], [0.011, 0.011, 0.005], '#FFE3B5', a, 0.4, 8); }
  s.turned([[R * 0.92, H - 0.03], [R * 0.9, H - 0.018], [R * 0.6, H + 0.002], [0, H + 0.014]], { c: { y: [lo(broth, 0.15), broth] } }, 40, 3);
  const bean = (at: V3, n: THREE.Vector3, spin: number, k: number, tone: string): void => {
    const B = new Geo();
    cord(B, [[-0.029, 0, 0.012], [0, 0, -0.008], [0.029, 0, 0.012]], u => 0.0245 - 0.0015 * Math.sin(u * PI), { c: { fn: q => mix(lo(tone, 0.5), mix(tone, '#D07A4C', 0.24), Math.min(1, Math.max(0, 0.5 + q.y / 0.054))) } }, 6, 9);
    gloss(B, [-0.012, 0.0235, -0.012], [0.0135, 0.0035, 0.0055], [-0.3, 0.35, 0], '#FFE6D6');
    s.merge(B, { at, q: along(n, spin), s: k });
  };
  const N = 29;
  for (let i = 0; i < N; i++) {
    const k = Math.sqrt((i + 0.4) / N) * 0.8, a = i * 2.39996 + 0.4, y = H + 0.002 + 0.066 * (1 - k * k);
    bean([Math.sin(a) * R * k, y + (r() - 0.5) * 0.01, Math.cos(a) * R * k], new THREE.Vector3(Math.sin(a) * k * 0.55 + (r() - 0.5) * 0.3, 1, Math.cos(a) * k * 0.55 + (r() - 0.5) * 0.3), r() * TAU, 1.08, ['#743425', '#854030', '#65291F'][i % 3]!);
  }
  return { hard: h, soft: s };
}

function tomatoSlice(g: Geo, r: number, x: { at: V3; rot: V3 }): void {
  const q = new Geo();
  q.cyl(r, r, 0.02, { rot: [PI / 2, 0, 0], c: '#E8504A' }, 28); q.hoop(r, 0.01, { c: G('#F0635A', 0.12, 0.12) }, 28, 7);
  for (let i = 0, k = 1; i < 5; i++) { const a = (i / 5) * TAU + 0.3; egg(q, [Math.sin(a) * r * 0.55, Math.cos(a) * r * 0.55, k * 0.0105], [r * 0.23, r * 0.3, 0.0035], '#FFB08A', 8, [0, 0, -a]); for (const d of [-0.2, 0.2]) egg(q, [Math.sin(a + d) * r * 0.56, Math.cos(a + d) * r * 0.56, k * 0.0135], [r * 0.05, r * 0.08, 0.002], '#FFE7A6', 5, [0, 0, -a]); }
  g.merge(q, x);
}
function cucumber(g: Geo, r: number, x: { at: V3; rot: V3 }): void {
  const q = new Geo();
  q.cyl(r, r, 0.02, { rot: [PI / 2, 0, 0], c: '#D8F2B0' }, 24); q.hoop(r, 0.0095, { c: G('#4FA65A', 0.1, 0.12) }, 26, 7);
  { const k = 1; egg(q, [0, 0, k * 0.0095], [r * 0.56, r * 0.56, 0.003], '#ECFACF', 10); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; egg(q, [Math.sin(a) * r * 0.42, Math.cos(a) * r * 0.42, k * 0.0125], [r * 0.055, r * 0.12, 0.002], '#A9D47E', 5, [0, 0, -a]); } }
  g.merge(q, x);
}
/** A big soft lettuce leaf with a ruffled edge, from the origin up. */
function lettuce(g: Geo, k: number, c: string, ph: number, x: { at: V3; rot: V3 }): void {
  const q = new Geo();
  thin(q, (r, a) => { const e = 1 + 0.06 * Math.sin(a * 7 + ph), y = 0.11 - Math.cos(a) * r * 0.11 * e, X = Math.sin(a) * r * 0.105 * e * (1 - 0.25 * Math.cos(a)); return [X, y, 0.4 * X * X / 0.1 - 1.4 * (y - 0.03) ** 2 + 0.02 * r ** 4 * Math.sin(a * 8 + ph)]; }, 0.012,
    { c: { fn: v => { const e = Math.min(1, Math.hypot(v.x / 0.11, (v.y - 0.09) / 0.12)); return mix(hi(c, 0.55), mix(c, lo(c, 0.14), Math.max(0, e - 0.7) * 2.5), e ** 1.3); } } }, 36, [0.02, 0.5, 0.92]);
  cord(q, [[0, 0.0, 0.009], [0, 0.07, 0.009], [0, 0.16, -0.012]], t => 0.0085 * (1 - 0.7 * t), { c: '#EEFAD2' }, 8, 6);
  for (const e of [-1, 1]) for (const y of [0.06, 0.1]) cord(q, [[0, y, 0.007], [e * 0.055, y + 0.045, 0.012]], t => 0.0045 * (1 - 0.6 * t), { c: '#DDF3B8' }, 4, 5);
  g.merge(q, { ...x, s: k });
}
function salad(p: Params): Model {
  const c = main(p, '#FFC64F'), h = new Geo(), s = new Geo(), R = 0.23, H = 0.17;
  bowlOf(h, s, c, R, H, 'none');
  s.turned([[R * 0.92, H - 0.03], [R * 0.7, H + 0.012], [0, H + 0.03]], { c: '#5FAE55' }, 30, 2);
  // the back row stands, the sides hang over the rim
  const A: [number, number, number, number, string][] = [[PI, 0.09, 0.12, 1.15, '#6CC35E'], [PI - 0.75, 0.1, 0.35, 1.1, '#86D06A'], [PI + 0.75, 0.1, 0.35, 1.1, '#7CCB64'], [PI / 2 + 0.05, 0.11, 0.85, 1.0, '#66BD5C'], [-PI / 2 - 0.05, 0.11, 0.85, 1.0, '#8AD36F'], [0.9, 0.12, 1.12, 0.86, '#7CCB64'], [-0.9, 0.12, 1.12, 0.86, '#66BD5C'], [0.0, 0.125, 1.22, 0.82, '#92D873']];
  for (const [a, r, lean, k, col2] of A) { const q = new Geo(); lettuce(q, k, col2, a * 3, { at: [0, 0, 0], rot: [0, PI, 0] }); const t = new Geo(); t.merge(q, { rot: [lean, 0, 0] }); s.merge(t, { at: [Math.sin(a) * r, H - 0.012, Math.cos(a) * r], rot: [0, a, 0] }); }
  tomatoSlice(s, 0.068, { at: [-0.075, H + 0.078, 0.085], rot: [-0.62, -0.25, 0] }); tomatoSlice(s, 0.064, { at: [0.105, H + 0.085, 0.03], rot: [-0.45, 0.45, 0] });
  cucumber(s, 0.052, { at: [0.028, H + 0.06, 0.135], rot: [-0.7, 0.15, 0] }); cucumber(s, 0.05, { at: [-0.0, H + 0.125, 0.015], rot: [-0.4, -0.1, 0] }); cucumber(s, 0.046, { at: [-0.135, H + 0.09, 0.005], rot: [-0.4, -0.55, 0] });
  return { hard: h, soft: s };
}

// ───────────────────────────── fruit and vegetables ─────────────────────────────

function tomato(p: Params): Model {
  const c = main(p, '#EF5A4C'), s = new Geo(), h = new Geo();
  lump(s, d => { const a = Math.atan2(d.x, d.z), e = Math.hypot(d.x, d.z), k = 1 + 0.035 * Math.cos(a * 5 + 0.6) * e + 0.2 * Math.max(0, -d.y), dip = 0.035 * Math.exp(-((e / 0.3) ** 2)) * (d.y > 0 ? 1 : 0); return [d.x * 0.172 * k, 0.128 + (d.y > 0 ? d.y : -((-d.y) ** 0.82)) * 0.128 - dip, d.z * 0.172 * k]; }, { c: G(c, 0.2, 0.16) }, 45, 24);
  const K = new Geo();
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.25, q = new Geo(); thin(q, (r, b) => { const y = 0.057 - Math.cos(b) * r * 0.057; return [Math.sin(b) * r * 0.025 * (1.2 + Math.cos(b) * 0.7), y, 0.034 * Math.sin(Math.min(1, y / 0.075) * PI * 0.5) - 7 * Math.max(0, y - 0.075) ** 2 + 0.002]; }, 0.013, { c: { y: ['#4F9E4C', '#7CC861'] } }, 18, [0.02, 0.55, 0.9]); K.merge(new Geo().merge(q, { rot: [-PI / 2, 0, 0] }), { rot: [0, a, 0] }); }
  h.merge(K, { at: [0, 0.227, 0], s: 1.12 });
  cord(h, [[0, 0.228, 0], [0.003, 0.262, 0], [0.02, 0.292, 0.004]], t => 0.0125 + 0.004 * t, { c: { y: ['#4F9E4C', '#8CCB66'] } }, 8, 9);
  gloss(s, [-0.082, 0.184, 0.13], [0.021, 0.029, 0.007], [-0.42, -0.55, -0.4]); gloss(s, [-0.108, 0.135, 0.13], [0.0085, 0.0095, 0.005], [-0.1, -0.7, 0]);
  return { hard: h, soft: s };
}

function potato(p: Params): Model {
  const c = main(p, '#E0AE60'), s = new Geo();
  const one = (k: number, seed: number, x: { at: V3; rot: V3 }, eyes: readonly (readonly [number, number])[]): void => {
    const q = new Geo(), r = rng(seed), f = (d: THREE.Vector3): V3 => {
      const w = 1 + 0.055 * Math.sin(d.x * 4.1 + seed) + 0.045 * Math.sin(d.y * 4.7 + d.x * 2 + seed * 2) + 0.03 * Math.cos(d.z * 5 + d.x * 3.3);
      return [d.x * 0.205 * w, d.y * 0.128 * w * (1 + 0.13 * d.x), d.z * 0.125 * w * (1 + 0.1 * d.x)];
    };
    lump(q, f, { c: G(c, 0.2, 0.24) }, 36, 24);
    const dir = (a: number, b: number): THREE.Vector3 => new THREE.Vector3(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b));
    for (const [a, b] of eyes) { const d = dir(a, b), at = f(d), n = new THREE.Vector3(d.x / 0.205, d.y / 0.128, d.z / 0.125), Q = along(n, a); q.ball(1, { at, q: Q, s: [0.019, 0.004, 0.0088], c: lo(c, 0.55) }, 9); q.ball(1, { at: [at[0], at[1] - 0.011, at[2]], q: Q, s: [0.0225, 0.0058, 0.0075], c: hi(c, 0.42) }, 10); }
    for (let i = 0; i < 26; i++) { const d = dir((r() - 0.5) * 3.4, (r() - 0.35) * 1.7); q.ball(1, { at: f(d), q: along(new THREE.Vector3(d.x / 0.205, d.y / 0.128, d.z / 0.125), 0), s: [0.0046, 0.0016, 0.0046], c: lo(c, 0.24) }, 5); }
    s.merge(q, { ...x, s: k });
  };
  one(1, 2, { at: [-0.03, 0.125, -0.02], rot: [0, 0.15, 0.13] }, [[-0.75, 0.3], [0.1, 0.05], [0.75, 0.42], [-0.15, 0.75], [0.85, -0.25]]);
  one(0.56, 5, { at: [0.17, 0.07, 0.125], rot: [0, -0.35, -0.08] }, [[-0.4, 0.25], [0.5, 0.35], [0.1, -0.2]]);
  return { soft: drop(s)[0]! };
}

function lemon(p: Params): Model {
  const c = main(p, '#FFD93B'), s = new Geo(), h = new Geo(), r = 0.105;
  const q = new Geo();
  q.turned([[0, -0.176], [0.017, -0.17], [0.03, -0.148], [0.07, -0.112], [0.108, -0.045], [0.111, 0.03], [0.083, 0.098], [0.036, 0.137], [0.021, 0.152], [0, 0.156]], { c: Gf(c, v => 0.5 + v.x / 0.22, 0.17, 0.24) }, 34, 5);
  const rn = rng(4);
  for (let i = 0; i < 44; i++) { const y = -0.1 + rn() * 0.19, a = rn() * TAU, R = 0.1125 * Math.sqrt(Math.max(0, 1 - (y / 0.158) ** 2)); if (Math.cos(a - 0.9) > -0.3) q.ball(1, { at: [Math.cos(a) * R, y, Math.sin(a) * R], s: [0.0042, 0.0018, 0.0042], q: along(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), 0), c: hi(c, 0.32) }, 5); }
  s.merge(q, { at: [-0.05, 0.111, -0.045], rot: [0, 0.12, PI / 2 - 0.1] });
  gloss(s, [-0.108, 0.187, 0.02], [0.034, 0.013, 0.007], [-0.7, 0, 0.08]);
  cord(h, [[-0.205, 0.125, -0.02], [-0.232, 0.138, -0.018]], 0.0115, { c: STEM }, 3, 8);
  leaf(h, 0.115, 0.065, { at: [-0.218, 0.138, -0.018], rot: [0.1, 0.25, 0.55 - PI / 4] });
  // the half that shows its segments
  const O = new Geo();
  lump(O, d => [d.x * r, d.y * r, d.z > 0 ? 0 : d.z * r * (1.12 + 0.25 * Math.max(0, -d.z - 0.9) * 10)], { c: Gf(c, v => 0.5 + v.y / 0.2, 0.17, 0.2) }, 30, 20);
  citrus(O, [0, 0, 0.004], r * 1.01, c, '#FFE468');
  for (const a of [0.4, 2.0, 3.5, 5.1]) egg(O, [Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3, 0.0285], [0.0125, 0.0068, 0.004], '#FFF8DC', 9, [0, 0, a]);
  s.merge(O, { at: [0.135, 0.099, 0.085], rot: [-0.26, 0.06, 0] });
  drop(h, s);
  return { hard: h, soft: s };
}

function grapes(p: Params): Model {
  const c = main(p, '#8E5FCB'), s = new Geo(), h = new Geo(), R = 0.05;
  const rows: [number, number, number][] = [[0.052, 1, 0], [0.115, 3, 0.036], [0.18, 6, 0.074], [0.245, 8, 0.1], [0.308, 9, 0.112], [0.36, 6, 0.07]];
  rows.forEach(([y, n, r], i) => {
    for (let j = 0; j < n; j++) {
      const a = (j / n) * TAU + i * 0.52, k = R * (1 + 0.07 * Math.sin(j * 5 + i)), tone = [c, mix(c, '#B06BD0', 0.45), mix(c, '#6E57C4', 0.4)][(j + i * 2) % 3]!, x = Math.sin(a) * r * 1.12, z = Math.cos(a) * r * 0.9;
      s.ball(k, { at: [x, y, z], s: [1, 1.05, 1], c: G(tone, 0.22, 0.24) }, 12);
      if (z > -0.02) gloss(s, [x - k * 0.36, y + k * 0.46, z + k * 0.8], [k * 0.15, k * 0.2, k * 0.08], [-0.45, -0.35, -0.4]);
    }
  });
  cord(h, [[0, 0.36, 0], [0.004, 0.43, 0], [0.03, 0.482, 0.0]], t => 0.0125 + 0.005 * t, { c: { y: ['#8C9A4E', STEM] } }, 8, 9);
  cord(h, [[0.004, 0.43, 0], [-0.05, 0.462, 0.02], [-0.078, 0.44, 0.04], [-0.1, 0.462, 0.045]], t => 0.0065 * (1.1 - 0.5 * t), { c: '#8DB65A' }, 16, 7);
  // a vine leaf of five points
  const L = new Geo(), sh = blob([[0, -0.012], [0.03, -0.035], [0.075, -0.02], [0.07, 0.022], [0.112, 0.055], [0.075, 0.075], [0.062, 0.108], [0.032, 0.1], [0, 0.155], [-0.032, 0.1], [-0.062, 0.108], [-0.075, 0.075], [-0.112, 0.055], [-0.07, 0.022], [-0.075, -0.02], [-0.03, -0.035]], 80);
  slab(L, sh, 0.018, { c: { y: [lo(LEAF, 0.1), hi(LEAF, 0.2)] } }, 0.007, 4, 3);
  for (const [x, y] of [[0, 0.115], [0.078, 0.053], [-0.078, 0.053], [0.048, -0.012], [-0.048, -0.012]] as const) cord(L, [[0, 0, 0.009], [x * 0.95, y * 0.95, 0.009]], t => 0.0036 * (1.1 - 0.7 * t), { c: hi(LEAF, 0.5) }, 3, 6);
  s.merge(L, { at: [0.055, 0.405, 0.085], rot: [-0.5, 0.3, -1.0], s: 1.12 });
  return { hard: h, soft: s };
}

function pear(p: Params): Model {
  const c = main(p, '#C5D44C'), s = new Geo(), h = new Geo();
  const P = new Geo();
  P.turned([[0, 0.012], [0.05, 0.0], [0.115, 0.03], [0.146, 0.1], [0.128, 0.175], [0.083, 0.238], [0.064, 0.29], [0.05, 0.328], [0.02, 0.345], [0, 0.34]], { c: { fn: q => mix(mix(lo(c, 0.18), hi(c, 0.14), Math.min(1, q.y / 0.3)), '#F2A65A', 0.42 * Math.max(0, Math.min(1, (q.x + 0.2 * q.z) / 0.14)) * Math.exp(-(((q.y - 0.12) / 0.09) ** 2))) } }, 38, 5);
  const rn = rng(9);
  for (let i = 0; i < 24; i++) { const a = -1.5 + rn() * 3, y = 0.05 + rn() * 0.12, R = 0.146 - Math.abs(y - 0.1) ** 1.6 * 1.1; egg(P, [Math.sin(a) * R, y, Math.cos(a) * R], [0.0042, 0.0042, 0.0025], lo(c, 0.24), 5, [0, a, 0]); }
  gloss(P, [-0.075, 0.148, 0.113], [0.0145, 0.032, 0.007], [-0.3, -0.55, -0.18]); gloss(P, [-0.04, 0.252, 0.0665], [0.0085, 0.016, 0.005], [-0.25, -0.5, 0]);
  s.merge(P, { rot: [0, 0, -0.06], at: [0, 0.008, 0] });
  cord(h, [[0.02, 0.335, 0], [0.024, 0.385, 0], [0.048, 0.425, 0]], t => 0.0095 + 0.0055 * t, { c: { y: [lo(STEM, 0.2), hi(STEM, 0.1)] } }, 8, 9);
  leaf(h, 0.145, 0.088, { at: [0.024, 0.368, 0.004], rot: [0.12, 0.1, 1.08] });
  drop(h, s);
  return { hard: h, soft: s };
}

function watermelon(p: Params): Model {
  const red = main(p, '#F2606A'), rind = '#4FA95C', s = new Geo(), R = 0.27;
  // the whole one behind, with its stripes
  const A = hi('#8FD07A', 0.1), B = lo('#3F9553', 0.05), W = new Geo();
  lump(W, d => [d.x * 0.235, d.y * 0.2, d.z * 0.2], { c: { fn: q => { const a = Math.atan2(q.z, q.y), k = Math.sin(a * 8 + 0.55 * Math.sin(q.x * 62) + 0.3 * Math.sin(q.x * 118 + 1)), t = Math.min(1, Math.max(0, 0.5 + k * 3.2)); const base = mix(A, B, t); return mix(lo(base, 0.2), hi(base, 0.1), 0.5 + q.y / 0.4); } } }, 80, 34);
  cord(W, [[0.228, 0.0, 0], [0.262, 0.012, 0], [0.285, 0.045, 0.004]], t => 0.0125 - 0.003 * t, { c: '#8DA553' }, 8, 8);
  s.merge(W, { at: [0.095, 0.2, -0.14], rot: [0, 0.2, 0.32] });
  // a big slice: half a round
  const S = new Geo(), half = (r: number, top: number): THREE.Shape => { const pts: P2[] = [], a0 = Math.asin(top / r); for (let i = 0; i <= 40; i++) { const a = PI - a0 + ((PI + 2 * a0) * i) / 40; pts.push([Math.cos(a) * r, Math.sin(a) * r]); } return new THREE.Shape(pts.map(q => new THREE.Vector2(...q))); };
  slab(S, half(R, 0.0), 0.1, { c: G(rind, 0.2, 0.12) }, 0.022, 4, 4);
  slab(S, half(R * 0.925, 0.0035), 0.106, { c: '#EAF7CE' }, 0.012, 4, 3);
  slab(S, half(R * 0.855, 0.008), 0.113, { c: { fn: q => mix(hi(red, 0.12), lo(red, 0.02), Math.max(0, 1 - Math.hypot(q.x, q.y) / R)) } }, 0.012, 4, 3);
  for (const [r, a] of [[0.165, 0.42], [0.18, 0.95], [0.165, 1.57], [0.18, 2.2], [0.165, 2.72], [0.095, 0.62], [0.09, 1.27], [0.09, 1.9], [0.095, 2.52]] as const) {
    S.ball(1, { at: [Math.cos(a) * r, -Math.sin(a) * r - 0.006, 0.0565], rot: [0, 0, PI / 2 - a], s: [0.0095, 0.0165, 0.005], c: '#4B3340' }, 9);
    gloss(S, [Math.cos(a) * r - 0.0025, -Math.sin(a) * r - 0.001, 0.0612], [0.0025, 0.0045, 0.001]);
  }
  s.merge(S, { at: [-0.075, R * 0.985, 0.115], rot: [-0.2, 0, 0.1] });
  drop(s);
  return { soft: s };
}

// ───────────────────────────── to eat with the hands ─────────────────────────────

/** A potato chip with waves, looking at +z. */
function chip(g: Geo, k: number, x: { at: V3; rot: V3 }, tone = '#FFCB52', bend = 1): void {
  const q = new Geo();
  const N = 30, M = 7, rows: V3[][] = [];
  for (let i = 0; i <= N; i++) {
    const u = Math.min(0.999, Math.max(-0.999, -Math.cos((i / N) * PI) * 0.45 + (i / N - 0.5) * 1.1)), X = u * 0.077, Y = 0.063 * Math.sqrt(1 - u * u) * (1 + 0.06 * Math.sin(u * 4 + 1));
    const p = (j: number, side: number): V3 => { const v = -Math.cos((j / (M - 1)) * PI), y = Y * v; return [X, y, bend * (5 * X * X - 3.2 * y * y) + 0.0042 * Math.cos(X * 190) + side * 0.0045 * Math.sqrt(Math.max(0, 1 - v * v)) * (1 - u ** 8)]; };
    rows.push([...Array.from({ length: M }, (_, j) => p(j, 1)), ...Array.from({ length: M - 2 }, (_, j) => p(M - 2 - j, -1))]);
  }
  solid(q, rows, { c: { fn: v => { const e = Math.hypot(v.x / 0.077, v.y / 0.063), w = Math.cos(v.x * 190); return mix(mix(tone, '#FFEBA6', 0.45 + 0.4 * w), '#E8A03C', Math.min(0.7, Math.max(0, e - 0.76) * 2.4)); } } });
  g.merge(q, { ...x, s: k });
}
function chips(p: Params): Model {
  const c = main(p, '#F0685F'), h = new Geo(), s = new Geo(), B = new Geo(), W = 0.34, H = 0.35;
  loft(B, [{ y: 0, w: W, d: 0.03, r: 0.012 }, { y: 0.026, w: W, d: 0.032, r: 0.013 }, { y: 0.034, w: W - 0.006, d: 0.05, r: 0.022 }, { y: 0.075, w: W - 0.014, d: 0.12, r: 0.055 }, { y: 0.16, w: W - 0.022, d: 0.158, r: 0.07 }, { y: 0.26, w: W - 0.014, d: 0.155, r: 0.07 }, { y: H - 0.02, w: W + 0.004, d: 0.146, r: 0.065 }, { y: H, w: W + 0.022, d: 0.156, r: 0.07 }, { y: H - 0.003, w: W + 0.008, d: 0.142, r: 0.064 }, { y: H - 0.09, w: W - 0.03, d: 0.12, r: 0.055 }], { c: G(c, 0.2, 0.18) }, 7);
  // the open edge goes up and down
  for (let i = 0; i < B.pos.length; i += 3) { const y = B.pos[i + 1]!; if (y > 0.26) B.pos[i + 1] = y + ((y - 0.26) / 0.11) * 0.013 * Math.sin(B.pos[i]! * 58 + (B.pos[i + 2]! > 0 ? 0 : 2)); }
  for (let i = 0; i < 9; i++) rbox(B, 0.0075, 0.024, 0.037, { at: [(i - 4) * 0.036, 0.014, 0], c: hi(c, 0.35) }, 0.003, 1);
  // a sun with a chip on it: no letters
  const E = new Geo();
  E.ball(1, { s: [0.098, 0.098, 0.014], c: '#FFF3D0' }, 28);
  chip(E, 1.12, { at: [0, 0, 0.02], rot: [0, 0, 0.35] }, '#FFC445', 0.5);
  B.merge(E, { at: [0, 0.19, 0.079], rot: [-0.02, 0, 0] });
  h.merge(B, { at: [-0.03, 0, -0.02], rot: [-0.05, 0.1, 0] });
  const T: [number, number, number, number, number, number, number][] = [[-0.115, 0.415, -0.045, -0.1, 0.2, 0.5, 1.4], [0.005, 0.44, -0.05, -0.1, -0.1, 1.5, 1.5], [0.125, 0.4, -0.035, -0.1, -0.3, -0.45, 1.4], [-0.07, 0.385, 0.02, -0.25, 0.2, 1.1, 1.35], [0.065, 0.383, 0.025, -0.25, -0.15, 0.15, 1.35]];
  for (const [x, y, z, a, b, d, k] of T) chip(s, k, { at: [x - 0.02, y, z - 0.02], rot: [a, b, d] });
  chip(s, 1.3, { at: [0.215, 0.078, 0.07], rot: [-0.4, -0.25, 0.12] }); chip(s, 1.25, { at: [0.1, 0.035, 0.17], rot: [-1.15, 0.0, 0.3] });
  drop(h, s);
  return { hard: h, soft: s };
}

function taco(p: Params): Model {
  const c = main(p, '#FBD468'), h = new Geo(), s = new Geo(), R = 0.27, b = 0.052, th = 0.019, r = rng(8), lean = 0.17, end = PI / 2 - lean;
  // half a round folded in two; the fold lifts at its ends
  const at = (x: number, v: number, off: number): V3 => {
    const e = Math.abs(v), f = Math.min(e / b, end), l = Math.max(0, e - b * end), q = Math.sign(v) || 1, y = b - b * Math.cos(f) + l * Math.sin(f), z = b * Math.sin(f) + l * Math.cos(f);
    return [x, y - Math.cos(f) * off + 0.42 * x * x, q * (z + Math.sin(f) * off)];
  };
  const N = 56, ring = (k: number, off: number): V3[] => Array.from({ length: N }, (_, i) => { const a = (i / N) * TAU, e = R * k * (1 + 0.014 * Math.sin(a * 9) * k), q = at(Math.cos(a) * e, Math.sin(a) * e * 0.86, off); q[2] += 0.006 * Math.sin(a * 8 + 1) * k ** 4; return q; });
  const ks = [0.01, 0.14, 0.27, 0.42, 0.6, 0.8, 0.965], spots: V3[] = [[-0.13, 0.1, 0.028], [0.04, 0.07, 0.034], [0.125, 0.115, 0.026], [-0.04, 0.145, 0.024], [-0.185, 0.055, 0.018], [0.175, 0.05, 0.018]];
  solid(h, [...ks.map(k => ring(k, th / 2)), ring(1.0, 0), ...[...ks].reverse().map(k => ring(k, -th / 2))], { c: { y: [lo(c, 0.12), hi(c, 0.24)] } });
  // toasted marks, laid on the outside
  for (const [x, y, k] of spots) for (const q of [-1, 1]) { const o = at(x, q * (y + 0.03), th / 2); h.ball(1, { at: o, rot: [q > 0 ? -lean * 1.0 : lean, 0, x * 3], s: [k, k * 0.72, 0.0024], c: mix(c, '#C9823C', 0.62) }, 12); }
  // meat, onion and coriander along the open edge
  const edge = (x: number): number => at(x, Math.sqrt(Math.max(0, R * R - x * x)) * 0.86, 0)[1];
  s.ball(1, { at: [0, 0.155, 0], s: [0.215, 0.085, 0.06], c: '#8F4B30' }, 20);
  for (let i = 0; i < 30; i++) { const x = -0.215 + (i / 29) * 0.43, z = ((i % 3) - 1) * 0.036, k = 0.034 + r() * 0.009; rbox(s, k * 1.35, k, k, { at: [x, edge(x) - 0.004 + (z === 0 ? 0.022 : 0.002) + r() * 0.012, z], rot: [r() * 2, r() * 3, r() * 2], c: G(['#A9593A', '#94492F', '#BB6A44'][i % 3]!, 0.16, 0.2) }, k * 0.33, 1); }
  for (let i = 0; i < 17; i++) { const x = -0.2 + (i / 16) * 0.4, z = [0.03, -0.012, 0.045, 0.008][i % 4]!; rbox(s, 0.022, 0.017, 0.022, { at: [x, edge(x) + 0.032 + (z < 0.02 ? 0.014 : -0.004), z], rot: [r() * 2, r() * 3, r()], c: { y: ['#EFE3EE', '#FFFFFF'] } }, 0.006, 1); }
  for (let i = 0; i < 9; i++) {
    const x = -0.185 + (i / 8) * 0.37, z = i % 2 ? 0.042 : 0.006, L = new Geo();
    slab(L, blob([[0, -0.03], [0.011, -0.008], [0.032, -0.006], [0.03, 0.014], [0.014, 0.018], [0.008, 0.035], [-0.008, 0.035], [-0.014, 0.018], [-0.03, 0.014], [-0.032, -0.006], [-0.011, -0.008]], 26), 0.01, { c: G(i % 3 ? '#5CB65A' : '#7ECB62', 0.12, 0.2) }, 0.004, 3, 1);
    s.merge(L, { at: [x, edge(x) + (i % 2 ? 0.03 : 0.055), z + 0.012], rot: [-0.55 + r() * 0.4, (r() - 0.5) * 0.8, (r() - 0.5) * 1.8] });
  }
  drop(h, s);
  // a little in front of the fist, or the cheek hides it while somebody eats it
  for (const g of [h, s]) for (let k = 2; k < g.pos.length; k += 3) g.pos[k]! += 0.135;
  return { hard: h, soft: s };
}

defineModels({
  wo_water: sized(0.78, water), wo_loaf: sized(0.72, loaf), wo_chicken: sized(0.6, chicken), wo_rice: sized(0.85, rice), wo_beans: sized(0.82, beans), wo_salad: sized(0.66, salad),
  wo_tomato: sized(0.8, tomato), wo_potato: sized(0.82, potato), wo_lemon: sized(0.78, lemon), wo_grapes: sized(0.75, grapes), wo_pear: sized(0.76, pear), wo_watermelon: sized(0.62, watermelon),
  wo_chips: sized(0.74, chips), wo_taco: sized(0.68, taco), wo_butter: sized(0.7, butter),
});
