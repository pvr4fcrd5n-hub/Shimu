/** Food, the kitchen, the bathroom and the parts of a house, for the 3D pictures of the study packs. Ids: wo_*. */
import * as THREE from 'three';
import { Geo, heartShape, rng, starShape, type V3 } from '../../kit/geo';
import { softMaterial } from '../../kit/material';
import { colorP } from '../props/common';
import { defineModels, type Model, type Params } from '../types';
import {
  CREAM, G, GOLD, Gf, HANDLE, INK, METAL, PI, TAU, WHITE, WOOD, blob, citrus, cord, dot, drop, egg, gloss, grip, handle, hi, hole, lo, loft, metal, mix, poly, rbox, rr, sized, skin, slab, straw, type P2,
} from './cosas_parts';

const main = (p: Params, d: string): string => colorP(p, 'c0', d);
const WHITEWARE = { y: ['#DCD3EA', '#FFFFFF'] as [string, string] };

// ───────────────────────────── on the table ─────────────────────────────

function cup(p: Params): Model {
  const c = main(p, '#F58FB2'), h = new Geo(), s = new Geo(), R = 0.125, H = 0.215;
  h.turned([[0, 0], [R * 0.68, 0], [R * 0.84, 0.012], [R * 0.98, 0.05], [R, 0.12], [R * 1.02, H - 0.01], [R * 0.985, H]], { c: G(c, 0.2, 0.18) }, 40, 4);
  h.turned([[R * 0.97, H - 0.004], [R * 0.92, 0.12], [R * 0.8, 0.046], [0, 0.036]], { c: WHITEWARE }, 36, 3);
  // (its lining looks up)
  h.ring(R * 1.0, 0.0105, { at: [0, H - 0.003, 0], c: hi(c, 0.55) }, 40, 8);
  cord(h, Array.from({ length: 9 }, (_, i) => { const a = PI * (0.62 - (i / 8) * 1.24); return [R * 1.06 + Math.cos(a) * 0.068, 0.115 + Math.sin(a) * 0.066, 0] as V3; }), 0.0185, { c: G(c, 0.16, 0.2) }, 28, 11);
  // a white heart, hugging the round side
  const Hh = new Geo(); slab(Hh, heartShape(0.105), 0.018, { c: '#FFFFFF' }, 0.007, 10, 3);
  for (let i = 0; i < Hh.pos.length; i += 3) { const x = Hh.pos[i]!, z = Hh.pos[i + 2]!, a = x / R; Hh.pos[i] = Math.sin(a) * (R + z); Hh.pos[i + 2] = Math.cos(a) * (R + z); }
  s.merge(Hh, { at: [0, 0.112, 0.0] });
  return { hard: h, soft: s };
}

/** The only thing here that is not painted solid: glass, pale and seen through. */
let clear: THREE.Material | undefined;
/** A drinking glass with something in it (or nothing). Its thin side is `dyn`: `sheer` puts it on the model. */
interface Tumbler { at: V3; R: number; H: number; from: number }
function tumbler(h: Geo, R: number, H: number, fill: string | null, level: number): Omit<Tumbler, 'at'> {
  const w = (y: number): number => R * (0.8 + 0.2 * (y / H)), y0 = H * 0.09, yl = H * level;
  h.turned([[0, 0], [w(0) * 0.94, 0], [w(0), 0.01], [w(y0) + 0.001, y0], [w(y0) * 0.9, y0 + 0.012], [0, y0 + 0.008]], { c: { y: ['#8CC8EA', '#D3F0FB'] } }, 40, 4);
  if (fill) {
    h.lathe([[w(y0) - 0.004, y0], [w(yl) - 0.005, yl]], { c: G(fill, 0.12, 0.12) }, 40);
    h.turned([[w(yl) - 0.005, yl], [w(yl) * 0.6, yl + 0.002], [0, yl + 0.002]], { c: hi(fill, 0.28) }, 36, 2);
  }
  h.ring(w(H) - 0.003, 0.0085, { at: [0, H, 0], c: '#EAF8FF' }, 44, 8);
  return { R, H, from: fill ? yl : y0 };
}
function sheer({ at, R, H, from }: Tumbler): NonNullable<Model['dyn']> {
  return () => {
    clear ??= softMaterial({ transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, wrap: 0.42 });
    const g = new Geo();
    g.lathe([[R * (0.8 + 0.2 * (from / H)), from], [R, H]], { at, c: { y: ['#8FD0F0', '#C9ECFA'] } }, 44);
    const obj = new THREE.Mesh(g.build(), clear);
    obj.renderOrder = 2;
    return { obj };
  };
}
function lights(s: Geo, R: number, H: number): void {
  const w = (y: number): number => R * (0.8 + 0.2 * (y / H)) + 0.0025;
  for (const [a, y0, y1, r] of [[-0.62, 0.32, 0.84, 0.0085], [-0.36, 0.55, 0.8, 0.0055], [0.95, 0.25, 0.7, 0.006]] as const) cord(s, [[Math.sin(a) * w(y0 * H), y0 * H, Math.cos(a) * w(y0 * H)], [Math.sin(a) * w(y1 * H), y1 * H, Math.cos(a) * w(y1 * H)]], r, { c: '#FFFFFF', glow: 0.2 }, 2, 7);
}
function glass(): Model {
  const h = new Geo(), s = new Geo(), R = 0.12, H = 0.33;
  const t = tumbler(h, R, H, null, 0);
  lights(s, R, H);
  return { hard: h, soft: s, dyn: sheer({ ...t, at: [0, 0, 0] }) };
}

function plate(p: Params): Model {
  const c = main(p, '#7CC0EE'), h = new Geo(), s = new Geo(), R = 0.24;
  h.turned([[0, 0], [R * 0.5, 0], [R * 0.56, 0.008], [R * 0.7, 0.016], [R * 0.97, 0.043], [R, 0.05], [R * 0.985, 0.058], [R * 0.95, 0.057]], { c: { y: ['#C9BFE0', '#FFFFFF'] } }, 56, 4);
  h.turned([[R * 0.97, 0.0575], [R * 0.8, 0.045], [R * 0.7, 0.0395]], { c: G(c, 0.02, 0.1) }, 56, 3);
  h.turned([[R * 0.705, 0.04], [R * 0.64, 0.031], [R * 0.56, 0.0215], [R * 0.4, 0.019], [0, 0.0185]], { c: { y: ['#F6EEF6', '#FFFFFF'] } }, 56, 4);
  for (const [r, w, c2] of [[0.985, 0.006, '#FFFFFF'], [0.7, 0.0042, lo(c, 0.12)]] as const) h.ring(R * r, w, { at: [0, r > 0.9 ? 0.056 : 0.0405, 0], c: c2 }, 56, 6);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, r = R * 0.838; egg(s, [Math.sin(a) * r, 0.0482, Math.cos(a) * r], [0.0135, 0.0042, 0.0135], '#FFFFFF', 9); }
  return { hard: h, soft: s };
}

/** A deep bowl; returns nothing in it. */
function bowlOf(h: Geo, s: Geo, c: string, R = 0.2, H = 0.19): void {
  h.turned([[0, 0], [R * 0.44, 0], [R * 0.48, 0.008], [R * 0.47, 0.022], [R * 0.74, 0.055], [R * 0.94, H * 0.62], [R, H - 0.008], [R * 0.985, H], [R * 0.94, H - 0.008]], { c: G(c, 0.22, 0.16) }, 48, 4);
  h.turned([[R * 0.95, H - 0.006], [R * 0.82, H * 0.6], [R * 0.5, 0.058], [0, 0.045]], { c: { y: ['#EBDDE6', '#FFFDF8'] } }, 48, 5);
  h.ring(R * 0.978, 0.0095, { at: [0, H - 0.002, 0], c: hi(c, 0.6) }, 52, 8);
  for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU + 0.15, r = R * 0.948; dot(s, [Math.sin(a) * r, H * 0.63, Math.cos(a) * r], [0.0235, 0.0235, 0.007], hi(c, 0.75), a, 0.36, 12); }
}
function bowl(p: Params): Model { const h = new Geo(), s = new Geo(); bowlOf(h, s, main(p, '#F4867A')); return { hard: h, soft: s }; }

function spoon(p: Params): Model {
  const h = new Geo();
  handle(h, main(p, HANDLE));
  cord(h, [[0, 0.24, 0], [0, 0.3, 0.0], [0, 0.345, -0.012]], t => 0.0165 - t * 0.003, { c: metal(0.3) }, 8, 12);
  // the hollow looks at you
  const B = new Geo(), rows: V3[][] = [], N = 40, out = (f: number, z: number): V3[] => Array.from({ length: N }, (_, i) => { const a = (i / N) * TAU, k = 1 - 0.12 * Math.sin(a); return [Math.cos(a) * 0.069 * f * k, Math.sin(a) * 0.093 * f, z] as V3; });
  for (const [f, z] of [[0.001, -0.026], [0.4, -0.0245], [0.75, -0.016], [0.96, 0.002], [1, 0.012], [0.985, 0.0175], [0.94, 0.0165]] as const) rows.push(out(f, z));
  skin(B, rows, { c: metal(0.2) }, true, false);
  const inn: V3[][] = [[0.95, 0.0168], [0.82, 0.004], [0.5, -0.0095], [0.001, -0.0145]].map(([f, z]) => out(f!, z!));
  skin(B, inn, { c: { y: [mix(METAL, '#FFFFFF', 0.85), mix(METAL, '#8A7DB8', 0.12)] } }, true, false);
  gloss(B, [-0.026, 0.028, 0.003], [0.008, 0.026, 0.004], [0, 0.3, -0.35]);
  h.merge(B, { at: [0, 0.432, 0.004], rot: [-0.06, 0, 0] });
  return { hard: grip([0, 0, 0.12], h)[0] };
}
function fork(p: Params): Model {
  const h = new Geo();
  handle(h, main(p, HANDLE));
  const x = 0.066, top = 0.55, y0 = 0.345, pts: P2[] = [[-0.0165, 0.24], [0.0165, 0.24], [0.0165, 0.285], [x * 0.75, 0.318], [x, y0 + 0.02], [x, top]];
  const w = 0.0245, gap = (2 * x - 4 * w) / 3;
  for (let i = 3; i >= 0; i--) { const a = -x + i * (w + gap); pts.push([a, top]); if (i) pts.push([a, 0.4], [a - gap, 0.4], [a - gap, top]); }
  pts.push([-x, y0 + 0.02], [-x * 0.75, 0.318], [-0.0165, 0.285]);
  slab(h, poly(pts, pts.map(q => (q[1] === top ? 0.012 : q[1] === 0.4 ? 0.0065 : 0.014))), 0.026, { c: metal(0.3) }, 0.0095, 4, 3);
  return { hard: grip([0, 0, 0.12], h)[0] };
}

/** A milk carton with the spots of a cow, and a full glass beside it. */
function milk(p: Params): Model {
  const c = main(p, '#6FA6EE'), h = new Geo(), s = new Geo(), C = new Geo(), W = 0.2, H = 0.28;
  loft(C, [{ y: 0, w: W - 0.01, d: W - 0.01, r: 0.016 }, { y: 0.008, w: W, d: W, r: 0.02 }, { y: H, w: W, d: W, r: 0.02 }, { y: H + 0.004, w: W - 0.004, d: W - 0.006, r: 0.018 }, { y: H + 0.085, w: W - 0.004, d: 0.034, r: 0.012 }], { c: { y: ['#DDD6EC', '#FFFFFF'] } }, 4);
  loft(C, [{ y: 0.0, w: W + 0.001, d: W + 0.001, r: 0.02 }, { y: 0.075, w: W + 0.005, d: W + 0.005, r: 0.021 }], { c: G(c, 0.14, 0.06) }, 4);
  for (let i = 0; i < 5; i++) for (const [ry, k] of [[0, 1], [PI / 2, 1]] as const) { const F = new Geo(); egg(F, [(i - 2) * 0.042, 0.073, W / 2 - 0.001], [0.0255, 0.0155, 0.005], hi(c, 0.05), 10); C.merge(F, { rot: [0, ry * k, 0] }); }
  loft(C, [{ y: H - 0.018, w: W + 0.004, d: W + 0.004, r: 0.021 }, { y: H + 0.003, w: W + 0.004, d: W + 0.004, r: 0.021 }], { c: G(c, 0.1, 0.1) }, 4, 'none');
  rbox(C, W + 0.006, 0.058, 0.032, { at: [0, H + 0.107, 0], c: G(c, 0.12, 0.14) }, 0.01, 2);
  // cow spots, and a big drop
  const spot = (pts: P2[], ry: number): void => { const F = new Geo(); slab(F, blob(pts, 30), 0.01, { at: [0, 0, W / 2], c: '#54467A' }, 0.004, 2, 1); C.merge(F, { rot: [0, ry, 0] }); };
  spot([[-0.098, 0.255], [-0.045, 0.256], [-0.032, 0.22], [-0.06, 0.196], [-0.098, 0.205]], 0);
  spot([[0.058, 0.115], [0.066, 0.092], [0.098, 0.09], [0.099, 0.142], [0.08, 0.142]], 0); spot([[0.04, 0.262], [0.036, 0.236], [0.066, 0.222], [0.099, 0.236], [0.098, 0.262]], 0);
  spot([[-0.05, 0.24], [0.0, 0.25], [0.04, 0.215], [0.02, 0.17], [-0.03, 0.175], [-0.06, 0.2]], PI / 2);
  C.cyl(0.052, 0.052, 0.012, { at: [0.0, 0.158, W / 2 + 0.001], rot: [PI / 2, 0, 0], c: Gf(c, q => 0.5 - q.z / 0.1, 0.08, 0.1) }, 30);
  slab(C, blob([[0, 0.196], [0.013, 0.172], [0.0255, 0.15], [0.018, 0.128], [0, 0.121], [-0.018, 0.128], [-0.0255, 0.15], [-0.013, 0.172]], 36), 0.014, { at: [0, 0, W / 2 + 0.008], c: '#FFFFFF' }, 0.005, 2, 2);
  h.merge(C, { at: [-0.095, 0, -0.03], rot: [0, 0.12, 0] });
  const T = new Geo(), L = new Geo();
  const t = tumbler(T, 0.085, 0.215, '#FFFBF3', 0.76); lights(L, 0.085, 0.215);
  const at: V3 = [0.125, 0, 0.01];
  h.merge(T, { at }); s.merge(L, { at });
  return { hard: h, soft: s, dyn: sheer({ ...t, at }) };
}

function juice(p: Params): Model {
  const c = main(p, '#FFA63E'), h = new Geo(), s = new Geo(), T = new Geo(), L = new Geo();
  const t = tumbler(T, 0.125, 0.33, c, 0.8), at: V3 = [-0.045, 0, -0.03]; lights(L, 0.125, 0.33);
  straw(T, [[0.02, 0.24, -0.02], [0.045, 0.4, -0.02], [0.062, 0.47, -0.02], [0.095, 0.5, -0.02], [0.14, 0.51, -0.02]], 0.0145, '#F2707E');
  citrus(L, [-0.112, 0.335, 0.02], 0.078, '#FF9A2E', '#FFB64F', [0, 0.25, 0.2]);
  h.merge(T, { at }); s.merge(L, { at });
  // half an orange beside it
  const O = new Geo();
  O.add(new THREE.SphereGeometry(0.092, 30, 12, 0, TAU, 0, PI / 2), { rot: [-PI / 2, 0, 0], c: Gf('#FF9A2E', q => 0.5 - q.z / 0.18, 0.16, 0.16) });
  citrus(O, [0, 0, 0.002], 0.093, '#FF9A2E', '#FFB64F');
  s.merge(O, { at: [0.17, 0.0885, 0.07], rot: [-0.32, -0.1, 0] });
  return { hard: h, soft: s, dyn: sheer({ ...t, at }) };
}

const EGG: P2[] = [[0, -0.066], [0.036, -0.058], [0.0585, -0.016], [0.053, 0.03], [0.031, 0.068], [0, 0.082]];
function eggs(p: Params): Model {
  const c = main(p, '#B9AEDB'), h = new Geo(), s = new Geo(), W = 0.47, D = 0.31;
  // the tray: a cup for each, and the lid open behind
  loft(h, [{ y: 0, w: W - 0.06, d: D - 0.06, r: 0.05 }, { y: 0.012, w: W - 0.035, d: D - 0.035, r: 0.06 }, { y: 0.085, w: W - 0.004, d: D - 0.004, r: 0.065 }, { y: 0.095, w: W + 0.012, d: D + 0.012, r: 0.068 }, { y: 0.106, w: W + 0.004, d: D + 0.004, r: 0.064 }, { y: 0.106, w: W - 0.03, d: D - 0.03, r: 0.055 }, { y: 0.07, w: W - 0.045, d: D - 0.045, r: 0.05 }], { c: G(c, 0.2, 0.2) }, 6);
  const L = new Geo();
  loft(L, [{ y: 0, w: W + 0.01, d: D, r: 0.06 }, { y: 0.03, w: W, d: D - 0.01, r: 0.06 }, { y: 0.085, w: W - 0.04, d: D - 0.05, r: 0.055 }, { y: 0.095, w: W - 0.07, d: D - 0.08, r: 0.045 }], { c: G(c, 0.05, 0.2) }, 6, 'last');
  loft(L, [{ y: 0.085, w: W - 0.08, d: D - 0.09, r: 0.045 }, { y: 0.03, w: W - 0.025, d: D - 0.035, r: 0.055 }, { y: 0, w: W + 0.004, d: D - 0.006, r: 0.06 }], { c: { y: [hi(c, 0.05), lo(c, 0.22)] } }, 6, 'first');
  h.merge(L, { at: [0, 0.232, -0.2], rot: [-PI / 2 - 0.2 + PI, 0, 0] });
  const tones = ['#FFF3E2', '#F2C79B', '#FFFAF0', '#EDBB8B', '#FFF3E2', '#F6D3AC'];
  for (let i = 0; i < 6; i++) {
    const x = (i % 3 - 1) * 0.142, z = i < 3 ? 0.066 : -0.07;
    h.turned([[0.064, 0.085], [0.069, 0.103], [0.063, 0.112], [0.055, 0.1]], { at: [x, 0, z], c: G(c, 0.08, 0.25) }, 22, 3);
    s.turned(EGG, { at: [x, 0.135, z], rot: [i % 2 ? 0.08 : -0.06, 0, (i % 3 - 1) * -0.07], c: G(tones[i]!, 0.16, 0.35) }, 24, 5);
    gloss(s, [x - 0.02, 0.172, z + 0.0405], [0.0085, 0.0125, 0.004], [-0.4, -0.4, -0.3]);
  }
  return { hard: drop(h, s)[0], soft: s };
}

/** A thick wedge with holes. */
function cheese(p: Params): Model {
  const c = main(p, '#FFCF4A'), h = new Geo(), s = new Geo(), H = 0.2, tri = new Geo();
  // seen from above it is a slice of a round cheese
  const A: P2 = [-0.25, 0.005], A2: P2 = [-0.243, -0.035], B: P2 = [0.2, -0.16], C: P2 = [0.24, 0.13];
  slab(tri, poly([A, A2, B, [0.265, -0.02], C], [0.03, 0.03, 0.07, 0.12, 0.07]), H, { c: { fn: q => lo(c, 0.18).lerp(hi(c, 0.24), Math.min(1, Math.max(0, 0.5 + q.z / H))) } }, 0.018, 7, 4);
  h.merge(tri, { at: [0, H / 2, 0], rot: [-PI / 2, 0, 0] });
  // holes: a darker hollow with a light lip below
  const hole3 = (x: number, y: number, f: 'front' | 'top', r: number, e = 1): void => {
    const g = new Geo();
    g.cyl(r, r, 0.006, { rot: [PI / 2, 0, 0], s: [1, 1, e], c: Gf('#DE9A2C', q => 0.5 - q.z / (2 * r), 0.16, 0.2) }, 24);
    g.hoop(r, r * 0.13, { s: [1, e, 1], c: hi(c, 0.26) }, 26, 7);
    // the front face goes from the point (left) to the wide end (right)
    if (f === 'front') { const z = 0.035 + 0.125 * ((x + 0.243) / 0.443); h.merge(g, { at: [x, y, z + 0.0005], rot: [0, Math.atan2(-0.125, 0.443), 0] }); } else h.merge(g, { at: [x, H + 0.0005, y], rot: [-PI / 2, 0, 0] });
  };
  hole3(-0.1, 0.125, 'front', 0.031); hole3(0.0, 0.066, 'front', 0.041); hole3(0.1, 0.135, 'front', 0.038); hole3(0.15, 0.052, 'front', 0.022); hole3(-0.155, 0.055, 'front', 0.018);
  hole3(0.07, 0.03, 'top', 0.033); hole3(0.165, -0.045, 'top', 0.026); hole3(-0.07, 0.0, 'top', 0.022); hole3(0.17, 0.065, 'top', 0.019);
  return { hard: drop(h, s)[0] };
}

/** Half a sandwich cut across, showing what is in it. */
function sandwich(p: Params): Model {
  const crust = main(p, '#D7985A'), h = new Geo(), s = new Geo();
  // the outline seen from above, the cut in front
  const tri = (k: number): THREE.Shape => poly([[-0.27 * k, -0.105], [0.27 * k, -0.105], [0, 0.175 * k]], [0.03, 0.03, 0.06]);
  const lay = (g: Geo, sh: THREE.Shape, y: number, th: number, c: Parameters<Geo['ball']>[1]['c'], b: number, tilt = 0): void => { const q = new Geo(); slab(q, sh, th, { c }, b, 6, 3); g.merge(q, { at: [0, y, 0], rot: [-PI / 2, 0, tilt] }); };
  const flatC = (c: string, a: number, b: number, th: number): Parameters<Geo['ball']>[1]['c'] => Gf(c, q => 0.5 + q.z / th, a, b);
  // bread: brown outside, white where it was cut
  const bread = (y: number): void => {
    lay(h, tri(1), y, 0.07, flatC(crust, 0.16, 0.16, 0.07), 0.022);
    const w = new Geo(); slab(w, rr(0.475, 0.052, 0.02), 0.012, { at: [0, y, 0.105], c: { y: ['#F3DDBB', '#FFF6E2'] } }, 0.005, 6, 2);
    h.merge(w);
    const t = new Geo(); slab(t, poly([[-0.215, -0.092], [0.215, -0.092], [0, 0.128]], [0.03, 0.03, 0.05]), 0.01, { c: '#F6DEB6' }, 0.004, 6, 2);
    if (y > 0.1) h.merge(t, { at: [0, y + 0.0345, 0], rot: [-PI / 2, 0, 0] });
  };
  bread(0.036); bread(0.238);
  // salad with a wavy edge, cheese, tomato, ham
  const frill = (y: number, c: string, amp: number, ph: number): void => {
    const rows: V3[][] = [], N = 90, base = tri(1.06).getSpacedPoints(N).slice(0, N);
    for (const [f, k] of [[0.55, 0], [0.9, 0.4], [1.0, 1], [1.045, 1], [1.0, 1], [0.9, 0.4], [0.55, 0]] as const) rows.push(base.map((q, i) => [q.x * f, y + Math.sin(i * 0.82 + ph) * amp * k + (rows.length < 3 ? 0.0095 : rows.length === 3 ? 0 : -0.0095), -q.y * f - (q.y < -0.08 ? -0.0 : 0)] as V3));
    skin(s, rows, { c: { fn: (_q, n) => mix(lo(c, 0.12), hi(c, 0.2), 0.5 + 0.5 * n.y) } }, true, true);
  };
  frill(0.09, '#74CC6E', 0.014, 0);
  lay(h, tri(1.03), 0.115, 0.024, flatC('#FFCB45', 0.08, 0.12, 0.024), 0.008);
  for (const x of [-0.055, 0.055]) slab(h, poly([[x - 0.05, 0.106], [x + 0.045, 0.106], [x, 0.066]], 0.009), 0.012, { at: [0, 0, 0.108], c: G('#FFCB45', 0.05, 0.05) }, 0.005, 3, 2);
  for (const [x, w] of [[-0.12, 0.2], [0.115, 0.215]] as const) { rbox(s, w, 0.038, 0.1, { at: [x, 0.147, 0.064], c: G('#F0635C', 0.12, 0.12) }, 0.017, 3); for (const d of [-0.05, 0, 0.05]) egg(s, [x + d, 0.147, 0.1145], [0.0115, 0.0085, 0.004], '#FFC9A0', 8); }
  lay(s, tri(0.9), 0.147, 0.036, '#E85F5A', 0.012);
  lay(h, tri(1.02), 0.178, 0.022, flatC('#F9A9B4', 0.1, 0.1, 0.022), 0.009);
  frill(0.196, '#8FDB7E', 0.0125, 2);
  // a stick with an olive holds it together
  h.cyl(0.007, 0.007, 0.13, { at: [0, 0.325, 0.0], c: '#E9C08A' }, 9);
  egg(s, [0, 0.335, 0], [0.034, 0.04, 0.034], G('#8DBB4C', 0.18, 0.2), 16); egg(s, [0, 0.374, 0], [0.0135, 0.007, 0.0135], '#F0635C', 10);
  return { hard: drop(h, s)[0], soft: s };
}

/** A whole pizza on its board, leaning back, one slice pulled out. */
function pizza(p: Params): Model {
  const h = new Geo(), s = new Geo(), R = 0.27, crust = '#E2A765', sauce = '#E8694F', chz = main(p, '#FFD567'), B = new Geo(), T = new Geo();
  B.cyl(R + 0.045, R + 0.045, 0.034, { at: [0, 0, 0], c: '#9AD4EA' }, 48); B.ring(R + 0.045, 0.019, { c: G('#C9EBF7', 0.1, 0.2) }, 48, 8);
  const cut = TAU / 7, a0 = -PI / 2 - cut * 0.02; // the slice in front, to the right
  const part = (from: number, to: number, dx: number, dz: number, dy: number): void => {
    const n = Math.max(6, Math.round(((to - from) / TAU) * 52)), at = (r: number, a: number, y: number): V3 => [Math.cos(a) * r + dx, y + dy, -Math.sin(a) * r + dz];
    const sector = (r: number, y: number, th: number, c: string, b: number, wob = 0): void => {
      const pts: P2[] = [[0, 0]]; for (let i = 0; i <= n; i++) { const a = from + ((to - from) * i) / n, q = r + wob * Math.sin(a * 23) + wob * 0.7 * Math.sin(a * 11); pts.push([Math.cos(a) * q, Math.sin(a) * q]); }
      const g = new Geo(); slab(g, pts, th, { c: Gf(c, q => 0.5 + q.z / th, 0.12, 0.12) }, b, 2, 2); T.merge(g, { at: [dx, y + dy, dz], rot: [-PI / 2, 0, 0] });
    };
    sector(R * 0.95, 0.03, 0.03, crust, 0.01);
    sector(R * 0.86, 0.045, 0.014, sauce, 0.005, 0.0012);
    sector(R * 0.815, 0.053, 0.018, chz, 0.007, 0.0065);
    cord(T, Array.from({ length: n + 1 }, (_, i) => at(R * 0.93, from + 0.05 + ((to - from - 0.1) * i) / n, 0.047)), t => 0.0265 + 0.002 * Math.sin(t * n * 2.1), { c: G(crust, 0.2, 0.18) }, n, 9);
  };
  part(a0 + cut, a0 + TAU, 0, 0, 0);
  const sa = a0 + cut / 2, dx = Math.cos(sa) * 0.075, dz = -Math.sin(sa) * 0.075;
  part(a0, a0 + cut, dx, dz, 0.012);
  // salami, leaves and olives
  const salami = (r: number, a: number, k = 0.045, ox = 0, oz = 0, up = 0): void => {
    const x = Math.cos(a) * r + ox, z = -Math.sin(a) * r + oz;
    T.turned([[k * 0.98, 0.0], [k, 0.006], [k * 0.94, 0.0125], [k * 0.8, 0.0105], [0, 0.0095]], { at: [x, 0.0605 + up, z], c: G('#E4584F', 0.1, 0.06) }, 18, 2);
    for (const [u, v] of [[0.35, 0.2], [-0.4, 0.25], [0.05, -0.45], [-0.15, 0.6]] as const) egg(T, [x + u * k, 0.071 + up, z + v * k], [k * 0.13, 0.0025, k * 0.13], '#F9A088', 7);
  };
  const rs: [number, number][] = [[0.17, 0.15], [0.165, 0.95], [0.17, 1.75], [0.165, 2.55], [0.17, 3.4], [0.165, 4.15], [0.075, 0.6], [0.07, 2.7], [0.08, 4.35]];
  for (const [r, a] of rs) salami(r, a);
  salami(0.165, sa, 0.044, dx, dz, 0.012);
  for (const [r, a, t] of [[0.12, 0.35, 0.4], [0.115, 1.6, 2], [0.115, 3.35, 1], [0.205, 2.15, 0.2], [0.205, 0.55, 1.4], [0.21, 3.78, 2.6], [0.015, 1.4, 0.9]] as const) for (const d of [-0.5, 0.5]) egg(T, [Math.cos(a) * r + Math.cos(t + d) * 0.012, 0.0665, -Math.sin(a) * r + Math.sin(t + d) * 0.012], [0.019, 0.005, 0.0105], G('#5DB95F', 0.12, 0.16), 9, [0, -(t + d), 0]);
  h.merge(B, { rot: [0.62, 0, 0], at: [0, 0.215, 0] });
  s.merge(T, { rot: [0.62, 0, 0], at: [0, 0.215, 0] });
  loft(h, [{ y: 0, w: 0.26, d: 0.2, r: 0.03, z: -0.09 }, { y: 0.25, w: 0.2, d: 0.05, r: 0.02, z: -0.11 }], { c: G(WOOD, 0.2, 0.05) }, 4);
  return { hard: drop(h, s)[0], soft: s };
}

function strawberry(g: Geo, at: V3, r: number, rot: V3 = [0, 0, 0]): void {
  const w = new Geo();
  w.turned([[0, 0], [r * 0.85, r * 0.12], [r, r * 0.55], [r * 0.62, r * 1.3], [r * 0.2, r * 1.75], [0, r * 1.8]], { c: G('#F0566A', 0.16, 0.12) }, 12, 2);
  for (let i = 0; i < 7; i++) { const a = i * 2.4, y = r * (0.45 + (i % 4) * 0.28), q = r * (1.0 - ((i % 4) * 0.28) ** 1.6 * 0.62); egg(w, [Math.sin(a) * q, y, Math.cos(a) * q], [r * 0.07, r * 0.1, r * 0.05], '#FFE08A', 5, [0, a, 0]); }
  g.merge(w, { at, rot });
}
function candle(g: Geo, s: Geo, at: V3, c: string): void {
  const n = 18, rows: V3[][] = [], H = 0.12;
  for (let i = 0; i <= n; i++) rows.push(Array.from({ length: 10 }, (_, j) => { const a = (j / 10) * TAU; return [Math.sin(a) * 0.0165, (i / n) * H, Math.cos(a) * 0.0165] as V3; }));
  const A = hi(c, 0.05), B = hi('#FFFFFF', 0);
  skin(g, rows, { at, c: { fn: q => (Math.sin(Math.atan2(q.x, q.z) + q.y * 95) > 0.1 ? A : B) } });
  egg(g, [at[0], at[1] + H, at[2]], [0.0165, 0.007, 0.0165], '#FFFFFF', 10);
  g.cyl(0.003, 0.003, 0.02, { at: [at[0], at[1] + H + 0.012, at[2]], c: INK }, 6);
  s.turned([[0, 0], [0.0175, 0.014], [0.0135, 0.036], [0.004, 0.058], [0, 0.062]], { at: [at[0], at[1] + H + 0.013, at[2]], c: { y: ['#FF9A3C', '#FFE27A'] }, glow: 0.8 }, 12, 2);
  egg(s, [at[0], at[1] + H + 0.029, at[2] + 0.009], [0.0075, 0.012, 0.0065], '#FFF7C9', 8);
}
/** Birthday cake of two floors with icing that runs down, strawberries and candles. */
function cake(p: Params): Model {
  const ice = main(p, '#F9A6C6'), h = new Geo(), s = new Geo();
  h.turned([[0, 0], [0.1, 0], [0.11, 0.012], [0.09, 0.028], [0.26, 0.04], [0.29, 0.048], [0.285, 0.058], [0.25, 0.056], [0, 0.056]], { c: WHITEWARE }, 40, 1);
  const floor = (R: number, y0: number, H: number, c: string, drip: string, n: number, ph: number): void => {
    h.turned([[R - 0.01, y0], [R, y0 + 0.012], [R, y0 + H - 0.02], [R - 0.014, y0 + H], [0, y0 + H]], { c: G(c, 0.14, 0.12) }, 40, 1);
    const rows: V3[][] = [], N = 68, low = (a: number): number => { const k = 0.5 + 0.5 * Math.sin(a * n + ph + 0.7 * Math.sin(a * 3)); return 0.022 + 0.052 * k * k; };
    const ring = (f: (a: number) => [number, number]): V3[] => Array.from({ length: N }, (_, i) => { const a = (i / N) * TAU, [r, y] = f(a); return [Math.sin(a) * r, y, Math.cos(a) * r] as V3; });
    rows.push(ring(a => [R - 0.004, y0 + H - low(a) - 0.006]), ring(a => [R + 0.0085, y0 + H - low(a)]), ring(a => [R + 0.013, y0 + H - low(a) + 0.014]), ring(a => [R + 0.013, y0 + H - low(a) * 0.35]), ring(() => [R + 0.008, y0 + H + 0.005]), ring(() => [R - 0.008, y0 + H + 0.013]), ring(() => [R * 0.6, y0 + H + 0.014]), ring(() => [0.001, y0 + H + 0.014]));
    skin(s, rows, { c: G(drip, 0.1, 0.16) }, true, true);
  };
  floor(0.215, 0.054, 0.155, '#FFF3DC', ice, 9, 0);
  floor(0.135, 0.216, 0.125, '#FFF3DC', '#FFFFFF', 7, 1);
  // pearls of cream round the foot, strawberries on the step
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU; egg(s, [Math.sin(a) * 0.222, 0.069, Math.cos(a) * 0.222], [0.0255, 0.019, 0.0255], G(hi(ice, 0.35), 0.1, 0.2), 8); }
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + 0.3; strawberry(s, [Math.sin(a) * 0.178, 0.222, Math.cos(a) * 0.178], 0.029, [0.1 * Math.cos(a), 0, -0.1 * Math.sin(a)]); }
  const cs = ['#62C9B4', '#8E72D8', '#FFB04D', '#5AA5EC'];
  for (let i = 0; i < 22; i++) { const a = i * 2.4, y = 0.095 + ((i * 7) % 5) * 0.0115; egg(s, [Math.sin(a) * 0.2165, y + 0.004, Math.cos(a) * 0.2165], [0.0075, 0.0075, 0.004], cs[i % 4]!, 5, [0, a, 0]); }
  for (const [x, z, c] of [[-0.068, 0.02, '#5AA5EC'], [0.0, 0.052, '#F2707E'], [0.068, 0.02, '#62C9B4']] as const) candle(h, s, [x, 0.352, z], c);
  return { hard: drop(h, s)[0], soft: s };
}

function soup(p: Params): Model {
  const h = new Geo(), s = new Geo(), R = 0.23, H = 0.18, c = main(p, '#5FBFC4'), broth = '#F59A4C';
  h.turned([[0, 0], [0.1, 0], [0.11, 0.008], [0.108, 0.02], [R * 0.74, 0.05], [R * 0.95, H * 0.62], [R, H - 0.008], [R * 0.985, H], [R * 0.93, H - 0.006], [R * 0.9, H - 0.04]], { c: G(c, 0.22, 0.16) }, 50, 4);
  h.ring(R * 0.975, 0.011, { at: [0, H - 0.002, 0], c: hi(c, 0.6) }, 52, 8);
  s.turned([[R * 0.92, H - 0.034], [R * 0.6, H - 0.029], [0, H - 0.028]], { c: { fn: q => mix(broth, '#FFC27C', Math.max(0, 1 - Math.hypot(q.x, q.z) / (R * 0.95)) * 0.6) } }, 46, 3);
  for (const k of [-1, 1]) cord(h, [[k * R * 0.93, H * 0.78, 0.045], [k * (R + 0.05), H * 0.86, 0.03], [k * (R + 0.05), H * 0.86, -0.03], [k * R * 0.93, H * 0.78, -0.045]], 0.0165, { c: G(c, 0.14, 0.16) }, 14, 9);
  // carrot rounds, peas, little stars of pasta
  const y = H - 0.026;
  for (const [x, z, r] of [[-0.09, 0.07, 0.034], [0.045, 0.115, 0.03], [0.1, -0.035, 0.034], [-0.04, -0.085, 0.031]] as const) { h.turned([[r, -0.004], [r, 0.008], [r * 0.85, 0.013], [0, 0.0135]], { at: [x, y, z], rot: [0.05, 0, 0.06], c: G('#FF7F3A', 0.08, 0.1) }, 20, 2); egg(s, [x, y + 0.0135, z], [r * 0.38, 0.003, r * 0.38], '#FFB26B', 9); }
  for (const [x, z] of [[-0.012, 0.055], [0.022, 0.03], [-0.135, 0.005], [0.12, 0.05], [0.055, -0.1], [-0.095, -0.05], [0.14, -0.0]] as const) egg(s, [x, y + 0.004, z], 0.0165, G('#7CCB5B', 0.12, 0.2), 10);
  for (const [x, z, t] of [[-0.045, 0.115, 0.3], [0.05, 0.065, 1], [-0.055, 0.005, 2], [0.04, -0.045, 0.6], [-0.13, -0.075, 1.4], [0.115, 0.095, 0]] as const) { const g = new Geo(); slab(g, starShape(0.0265, 5, 0.55, 0.2), 0.012, { c: '#FFF1C9' }, 0.004, 3, 1); s.merge(g, { at: [x, y + 0.005, z], rot: [-PI / 2, 0, t] }); }
  // a spoon in it, and the steam
  const S = new Geo(); cord(S, [[0, 0, 0], [0, 0.12, 0], [0, 0.26, 0.004], [0, 0.31, 0.012]], t => 0.0125 + 0.006 * t, { c: metal(0.3) }, 14, 10);
  h.merge(S, { at: [0.1, H - 0.03, -0.09], rot: [-0.45, 0, -0.75] });
  for (const [x, z, k] of [[-0.09, -0.01, 0.9], [0.0, 0.0, 1.15], [0.085, -0.005, 0.85]] as const) cord(s, Array.from({ length: 8 }, (_, i) => [x + Math.sin(i * 1.25 + x * 9) * 0.0185, H + 0.045 + i * 0.026 * k, z] as V3), t => 0.0035 + 0.0115 * Math.sin(PI * Math.min(1, t * 0.95 + 0.05)), { c: '#FFFFFF', glow: 0.15 }, 24, 8);
  return { hard: drop(h, s)[0], soft: s };
}

function pancakes(p: Params): Model {
  const syr = main(p, '#B5622E'), h = new Geo(), s = new Geo();
  h.turned([[0, 0], [0.13, 0], [0.14, 0.008], [0.26, 0.034], [0.268, 0.042], [0.262, 0.05], [0.15, 0.026], [0, 0.024]], { c: { y: ['#A9C9EE', '#EAF5FF'] } }, 50, 4);
  let y = 0.026;
  const top: number[] = [];
  [[0.195, 0.004, 0], [0.19, -0.008, 0.008], [0.193, 0.007, -0.004], [0.184, -0.003, 0.004]].forEach(([R, x, z]) => {
    const g = new Geo();
    g.turned([[0, 0], [R! * 0.84, 0], [R! * 0.97, 0.011], [R!, 0.024], [R! * 0.96, 0.038], [R! * 0.84, 0.0475], [0, 0.049]], { c: { fn: (q, n) => mix(mix('#FFE0A0', '#F3C077', 0.4), n.y > 0.4 || n.y < -0.4 ? '#D6883F' : '#FFE6AE', Math.min(1, Math.abs(n.y) > 0.4 ? 0.8 : 0.7 * (1 - Math.abs(q.y - 0.024) / 0.024))) } }, 40, 3);
    s.merge(g, { at: [x!, y, z!], rot: [0, x! * 90, 0] });
    y += 0.0475; top.push(y);
  });
  // syrup: a pool on top that runs down the sides
  const N = 120, run: [number, number, number][] = [[0.35, 0.12, 0.26], [-0.45, 0.075, 0.24], [1.35, 0.1, 0.24], [2.5, 0.07, 0.3], [-1.4, 0.115, 0.26], [-2.4, 0.08, 0.26], [0.95, 0.045, 0.2]];
  const len = (a: number): number => run.reduce((m, [c, L, w]) => { let d = Math.abs(a - c); d = Math.min(d, TAU - d); return Math.max(m, d < w ? L * Math.cos((d / w) * PI / 2) ** 0.85 : 0); }, 0);
  const pool = (a: number): number => 0.142 + 0.02 * Math.sin(a * 4 + 1) + 0.036 * THREE.MathUtils.smoothstep(len(a), 0, 0.045);
  const ring = (f: (a: number) => [number, number]): V3[] => Array.from({ length: N }, (_, i) => { const a = (i / N) * TAU - PI, [r, yy] = f(a); return [Math.sin(a) * r, yy, Math.cos(a) * r] as V3; });
  const Y = y + 0.001, on = (a: number): number => THREE.MathUtils.smoothstep(len(a), 0.004, 0.04);
  skin(s, [ring(a => [pool(a) + 0.008 * on(a), Y - 0.006 - len(a)]), ring(a => [pool(a) + 0.021 * on(a), Y - len(a) * 0.98]), ring(a => [pool(a) + 0.021 * on(a), Y + 0.004 - len(a) * 0.72]), ring(a => [pool(a) + 0.013 * on(a), Y + 0.006 - len(a) * 0.14]), ring(a => [pool(a) * 0.93, Y + 0.0085]), ring(() => [0.001, Y + 0.0085])], { c: G(syr, 0.14, 0.12) }, true, true);
  for (const [a, k] of [[0.29, 0.035], [-1.4, 0.05]] as const) gloss(s, [Math.sin(a) * 0.1825, Y - k, Math.cos(a) * 0.1825], [0.005, 0.017, 0.004], [0, a, 0], '#E3A070');
  // butter that begins to melt
  egg(s, [0.0, Y + 0.0085, 0.0], [0.082, 0.007, 0.072], '#FFE38A', 18);
  const b = new Geo(); rbox(b, 0.094, 0.036, 0.08, { c: G('#FFE27A', 0.1, 0.35) }, 0.012, 3); s.merge(b, { at: [0, Y + 0.0275, 0], rot: [0.04, 0.4, 0.03] });
  strawberry(s, [0.205, 0.046, 0.115], 0.032, [0.3, 0, -0.5]);
  return { hard: drop(h, s)[0], soft: s };
}

function popcorn(p: Params): Model {
  const c = main(p, '#F0606A'), h = new Geo(), s = new Geo(), H = 0.33, rnd = rng(4);
  // a striped tub: each stripe is its own strip, so its edges are clean
  const N = 18, rB = 0.115, rT = 0.17;
  for (let i = 0; i < N; i++) {
    const rows: V3[][] = [];
    for (let k = 0; k <= 1; k++) rows.push(Array.from({ length: 5 }, (_, j) => { const a = ((i + j / 4) / N) * TAU, r = (k ? rT : rB) + 0.004 * Math.sin((j / 4) * PI); return [Math.sin(a) * r, 0.006 + k * (H - 0.006 + 0.014 * Math.sin((j / 4) * PI)), Math.cos(a) * r] as V3; }));
    skin(h, rows, { c: i % 2 ? { y: ['#E2D6E6', '#FFFFFF'] } : G(c, 0.18, 0.06) }, false, true);
  }
  h.disc(rT - 0.006, { at: [0, H - 0.02, 0], c: '#F3C860' }, 24); h.disc(rB, { at: [0, 0.006, 0], rot: [PI, 0, 0], c: lo(c, 0.3) }, 24); h.ring(rB, 0.0075, { at: [0, 0.0075, 0], c: lo(c, 0.12) }, 40, 6);
  slab(h, starShape(0.062, 5, 0.54, 0.2), 0.024, { at: [0, 0.165, 0.147], rot: [-0.16, 0, 0], c: G('#FFD23F', 0.1, 0.2) }, 0.009, 5, 2);
  // popped corn: four or five round lobes and a golden heart
  const pop = (x: number, y: number, z: number, k: number, seed: number): void => {
    const n = 4, t = seed * 1.7;
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + t; egg(s, [x + Math.cos(a) * 0.0215 * k, y + (i % 2 ? 0.008 : -0.004) * k, z + Math.sin(a) * 0.0215 * k], [0.0245 * k, 0.0215 * k, 0.0235 * k], { y: ['#F7DE9C', '#FFFDF2'] }, 7); }
    egg(s, [x + 0.004, y + 0.0165 * k, z + 0.006], [0.0225 * k, 0.018 * k, 0.0215 * k], { y: ['#FBE7AE', '#FFFFFF'] }, 8);
    egg(s, [x + Math.sin(t) * 0.017 * k, y + 0.021 * k, z + 0.0205 * k], [0.0095 * k, 0.007 * k, 0.0075 * k], '#F5B93F', 6);
  };
  for (const [r, n, y] of [[0.158, 13, 0.0], [0.105, 9, 0.042], [0.05, 5, 0.078], [0, 1, 0.105]] as const) for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r * 20; pop(Math.sin(a) * r, H + 0.014 + y + rnd() * 0.012, Math.cos(a) * r, 1.05 + rnd() * 0.2, rnd() * 9); }
  for (const [x, z] of [[0.235, 0.09], [-0.2, 0.15]] as const) pop(x, 0.026, z, 1.15, x * 20);
  return { hard: drop(h, s)[0], soft: s };
}

// ───────────────────────────── in the house ─────────────────────────────

/** Wicker: strips that go over and under the ribs. Empty, so that things can be put in it. */
function basket(p: Params): Model {
  const c = main(p, '#E0A768'), h = new Geo(), rows: V3[][] = [], N = 80, K = 7, H = 0.21, R = (y: number): number => 0.2 + 0.065 * (y / H), e = 0.78;
  const at = (a: number, r: number, y: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r * e];
  for (let j = 0; j < K; j++) {
    rows.length = 0;
    const y0 = 0.012 + (j * (H - 0.012)) / K, th = (H - 0.012) / K;
    for (const [f, o] of [[0.0, -0.006], [0.2, 0.004], [0.5, 0.0085], [0.8, 0.004], [1, -0.006]] as const) rows.push(Array.from({ length: N }, (_, i) => { const a = (i / N) * TAU, y = y0 + f * th; return at(a, R(y) + o + 0.0085 * Math.sin(a * 16 + (j % 2) * PI), y); }));
    skin(h, rows, { c: { fn: q => { const w = Math.sin(Math.atan2(q.x, q.z / e) * 16 + (j % 2) * PI) * 0.5 + 0.5; return mix(lo(c, 0.32), hi(c, 0.18), 0.15 + 0.85 * w * (0.7 + 0.3 * (q.y / H))); } } }, true, true);
  }
  // inside: the same, darker
  skin(h, [H, H * 0.5, 0.03].map(y => Array.from({ length: 48 }, (_, i) => at((i / 48) * TAU, R(y) - 0.012, y))), { c: { y: [lo(c, 0.42), lo(c, 0.12)] } }, true, true);
  h.disc(1, { at: [0, 0.031, 0], s: [0.2, 1, 0.2 * e], c: lo(c, 0.36) }, 36);
  h.disc(1, { at: [0, 0.004, 0], rot: [PI, 0, 0], s: [0.2, 1, 0.2 * e], c: lo(c, 0.4) }, 36);
  // rim and foot: two cords twisted together
  for (const [y, r, k] of [[H + 0.004, R(H), 0.0135], [0.014, R(0) + 0.002, 0.0115]] as const) for (const ph of [0, PI]) h.tube(Array.from({ length: 96 }, (_, i) => { const a = (i / 96) * TAU, w = a * 17 + ph; return at(a, r + Math.cos(w) * k * 0.62, y + Math.sin(w) * k * 0.62); }), k, { c: ph ? hi(c, 0.16) : lo(c, 0.06) }, 110, 5, true);
  // the handle, from one side to the other
  for (const ph of [0, PI]) h.tube(Array.from({ length: 50 }, (_, i) => { const t = i / 49, a = PI * t, w = t * TAU * 8 + ph; return [-Math.cos(a) * (0.252 - 0.0 * t) + Math.cos(w) * 0.0085 * Math.cos(a), H - 0.03 + Math.sin(a) * 0.275 + Math.cos(w) * 0.0085 * Math.sin(a), Math.sin(w) * 0.0085] as V3; }), 0.0125, { c: ph ? hi(c, 0.16) : lo(c, 0.06) }, 72, 6);
  for (const k of [-1, 1]) for (const d of [-0.012, 0.012]) h.hoop(0.0275, 0.0065, { at: [k * 0.252, H - 0.002 + d, 0], rot: [PI / 2, 0, 0], c: '#F2707E' }, 16, 6);
  return { hard: drop(h)[0] };
}

function box(p: Params): Model {
  const c = main(p, '#DDAE78'), h = new Geo(), W = 0.44, D = 0.34, H = 0.28, t = 0.022;
  loft(h, [{ y: 0, w: W - 0.012, d: D - 0.012, r: 0.01 }, { y: 0.007, w: W, d: D, r: 0.014 }, { y: H, w: W, d: D, r: 0.014 }, { y: H, w: W - t * 2, d: D - t * 2, r: 0.006 }], { c: G(c, 0.18, 0.12) }, 3, 'first');
  loft(h, [{ y: H, w: W - t * 2, d: D - t * 2, r: 0.006 }, { y: 0.03, w: W - t * 2, d: D - t * 2, r: 0.006 }], { c: { y: [lo(c, 0.5), lo(c, 0.2)] } }, 3, 'last');
  // four flaps, folded out
  for (const [ry, L, off, a] of [[0, W, D / 2, 0.75], [PI, W, D / 2, 2.35], [PI / 2, D, W / 2, 0.95], [-PI / 2, D, W / 2, 0.95]] as const) {
    const F = new Geo(), g = new Geo();
    slab(g, poly([[-L / 2 + 0.006, 0], [L / 2 - 0.006, 0], [L / 2 - 0.018, 0.145], [-L / 2 + 0.018, 0.145]], 0.012), 0.018, { c: G(hi(c, 0.14), 0.02, 0.12) }, 0.006, 4, 2);
    F.merge(g, { rot: [a === 2.35 ? 0.42 : PI - a - 1.05, 0, 0], at: [0, H - 0.004, off - 0.008] });
    h.merge(F, { rot: [0, ry, 0] });
  }
  // tape down the front, and an arrow up
  slab(h, rr(0.075, 0.12, 0.004), 0.008, { at: [0, H - 0.062, D / 2 + 0.001], c: G('#F6DFAE', 0.04, 0.14) }, 0.003, 2, 1);
  for (const x of [0.115, 0.165]) slab(h, poly([[x - 0.0065, 0.045], [x + 0.0065, 0.045], [x + 0.0065, 0.077], [x + 0.0185, 0.077], [x, 0.104], [x - 0.0185, 0.077], [x - 0.0065, 0.077]], 0.003), 0.008, { at: [0, 0, D / 2 + 0.002], c: lo(c, 0.42) }, 0.003, 2, 1);
  return { hard: drop(h)[0] };
}

/** A tap on its post, a drop on its way down to a little puddle. */
function tap(p: Params): Model {
  const c = main(p, '#5AA5EC'), h = new Geo(), s = new Geo(), M = metal(0.42);
  h.turned([[0, 0], [0.088, 0], [0.094, 0.012], [0.078, 0.03], [0.05, 0.04], [0.04, 0.06], [0.038, 0.2], [0.05, 0.225], [0.056, 0.26], [0.05, 0.295], [0.034, 0.31], [0.026, 0.345], [0, 0.35]], { at: [-0.12, 0, 0], c: M }, 32, 4);
  // the spout: over and down
  cord(h, [[-0.12, 0.245, 0], [-0.03, 0.262, 0], [0.06, 0.29, 0], [0.13, 0.283, 0], [0.156, 0.235, 0], [0.157, 0.195, 0]], t => 0.0375 - t * 0.004, { c: M }, 30, 16);
  h.turned([[0.03, 0], [0.042, 0.002], [0.046, 0.014], [0.042, 0.03], [0.03, 0.032]], { at: [0.157, 0.172, 0], c: metal(0.2) }, 26, 3);
  h.disc(0.031, { at: [0.157, 0.1735, 0], rot: [PI, 0, 0], c: '#8A7DB8' }, 20);
  // the handle: a cross with round ends
  h.cyl(0.018, 0.018, 0.05, { at: [-0.12, 0.365, 0], c: M }, 16);
  for (const [dx, dz] of [[1, 0.35], [-1, -0.35], [-0.35, 1], [0.35, -1]] as const) { const l = Math.hypot(dx, dz), x = dx / l, z = dz / l; cord(h, [[-0.12, 0.392, 0], [-0.12 + x * 0.05, 0.394, z * 0.05], [-0.12 + x * 0.09, 0.392, z * 0.09]], u => 0.0165 + 0.0085 * u, { c: G(c, 0.18, 0.18) }, 8, 12); }
  egg(h, [-0.12, 0.398, 0], [0.034, 0.024, 0.034], G(hi(c, 0.2), 0.12, 0.3), 16);
  gloss(h, [-0.146, 0.2, 0.029], [0.005, 0.04, 0.004], [0, -0.7, 0]);
  gloss(h, [0.05, 0.31, 0.022], [0.034, 0.006, 0.006], [0, 0, 0.08]);
  // the drop and the water below
  s.turned([[0, -0.034], [0.021, -0.028], [0.031, -0.006], [0.021, 0.024], [0.007, 0.052], [0, 0.06]], { at: [0.157, 0.094, 0], c: { y: ['#4FA4E8', '#A9E0FA'] } }, 22, 5);
  gloss(s, [0.147, 0.092, 0.0265], [0.0055, 0.01, 0.004], [0, -0.3, -0.2]);
  egg(s, [0.13, 0.006, 0], [0.13, 0.011, 0.085], { y: ['#5CB2EC', '#9ADBF8'] }, 28);
  s.ring(0.062, 0.0075, { at: [0.157, 0.013, 0], s: [1, 0.7, 0.75], c: '#DFF6FF' }, 34, 6);
  return { hard: drop(h, s)[0], soft: s };
}

/** The foot and the body of a kitchen piece, `H` tall. */
const cabinet = (h: Geo, W: number, H: number, D: number, c: string): void => {
  rbox(h, W - 0.05, 0.08, D - 0.08, { at: [0, 0.04, -0.01], c: lo(c, 0.42) }, 0.015, 2);
  rbox(h, W, H - 0.06, D, { at: [0, 0.06 + (H - 0.06) / 2, 0], c: G(c, 0.18, 0.14) }, 0.045, 4);
};

function stove(p: Params): Model {
  const c = main(p, '#F4867A'), h = new Geo(), s = new Geo(), W = 0.76, D = 0.6, H = 0.8;
  cabinet(h, W, H, D, c);
  // oven: a door with a window where something is being baked
  slab(h, rr(0.64, 0.44, 0.05), 0.04, { at: [0, 0.345, D / 2 + 0.004], c: G(hi(c, 0.24), 0.16, 0.14) }, 0.016, 7, 3);
  slab(h, rr(0.44, 0.24, 0.05), 0.02, { at: [0, 0.32, D / 2 + 0.022], c: G('#FFF3DC', 0.12, 0.2) }, 0.007, 7, 2);
  slab(s, rr(0.385, 0.188, 0.034), 0.014, { at: [0, 0.32, D / 2 + 0.028], c: { y: ['#FF9F4A', '#8A4B4E'] }, glow: 0.35 }, 0.004, 6, 1);
  cord(h, [[-0.17, 0.272, D / 2 + 0.036], [0.17, 0.272, D / 2 + 0.036]], 0.0065, { c: '#FFE3B8' }, 2, 7);
  for (const x of [-0.085, 0.02, 0.105]) { slab(s, poly([[x - 0.026, 0.276], [x + 0.026, 0.276], [x + 0.034, 0.312], [x - 0.034, 0.312]], 0.005), 0.012, { at: [0, 0, D / 2 + 0.036], c: '#7CC8E8' }, 0.004, 2, 1); egg(s, [x, 0.318, D / 2 + 0.038], [0.04, 0.025, 0.008], G('#FFD9A0', 0.1, 0.1), 9); }
  cord(h, [[-0.23, 0.505, D / 2 + 0.02], [-0.225, 0.505, D / 2 + 0.07], [0, 0.505, D / 2 + 0.076], [0.225, 0.505, D / 2 + 0.07], [0.23, 0.505, D / 2 + 0.02]], 0.0185, { c: metal(0.4) }, 28, 10, false, 0.2);
  // knobs
  for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.13; h.turned([[0, 0], [0.037, 0], [0.04, 0.01], [0.034, 0.032], [0, 0.036]], { at: [x, 0.66, D / 2 - 0.004], rot: [PI / 2, 0, 0], c: Gf(CREAM, q => 0.5 - q.z / 0.08, 0.14, 0.4) }, 18, 1); rbox(h, 0.0095, 0.032, 0.008, { at: [x, 0.665, D / 2 + 0.034], rot: [0, 0, (i - 2) * 0.35], c: '#F2707E' }, 0.003, 1); }
  // the top with its four burners
  rbox(h, W + 0.02, 0.05, D + 0.02, { at: [0, H, 0], c: G('#FFF6E9', 0.16, 0.4) }, 0.022, 3);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const q: V3 = [x * 0.19, H + 0.026, z * 0.145];
    h.cyl(0.115, 0.118, 0.01, { at: q, c: '#6B5C8E' }, 30);
    h.ring(0.098, 0.0105, { at: [q[0], q[1] + 0.012, q[2]], c: '#4F4272' }, 22, 4); h.ring(0.055, 0.0105, { at: [q[0], q[1] + 0.012, q[2]], c: '#4F4272' }, 14, 4);
    for (let k = 0; k < 4; k++) { const a = k * PI / 2 + PI / 4; h.capsule(0.0088, 0.075, { at: [q[0] + Math.cos(a) * 0.066, q[1] + 0.015, q[2] + Math.sin(a) * 0.066], rot: [PI / 2, 0, a + PI / 2], c: '#4F4272' }, 5); }
  }
  // the back with a clock
  rbox(h, W, 0.17, 0.07, { at: [0, H + 0.1, -D / 2 + 0.03], c: G(c, 0.12, 0.18) }, 0.028, 3);
  h.cyl(0.05, 0.05, 0.012, { at: [0, H + 0.11, -D / 2 + 0.068], rot: [PI / 2, 0, 0], c: WHITE }, 26); h.hoop(0.05, 0.0075, { at: [0, H + 0.11, -D / 2 + 0.073], c: '#FFD65C' }, 28, 7);
  for (const [a, L] of [[0.4, 0.034], [2.0, 0.026]] as const) rbox(h, 0.0075, L, 0.005, { at: [Math.sin(a) * L / 2, H + 0.11 + Math.cos(a) * L / 2, -D / 2 + 0.077], rot: [0, 0, -a], c: INK }, 0.002, 1);
  // a pot on the fire
  const y = H + 0.05, px = 0.19, pz = 0.145, pc = '#5FBFC4';
  h.turned([[0, y], [0.1, y], [0.118, y + 0.014], [0.122, y + 0.12], [0.129, y + 0.127], [0.122, y + 0.135]], { at: [px, 0, pz], c: G(pc, 0.2, 0.12) }, 32, 2);
  h.turned([[0.126, y + 0.132], [0.12, y + 0.148], [0.06, y + 0.172], [0, y + 0.178]], { at: [px, 0, pz], c: G(hi(pc, 0.15), 0.1, 0.24) }, 32, 2);
  egg(h, [px, y + 0.193, pz], [0.025, 0.021, 0.025], G('#F2707E', 0.12, 0.2), 14);
  for (const k of [-1, 1]) cord(h, [[px + k * 0.118, y + 0.092, pz + 0.032], [px + k * 0.16, y + 0.1, pz + 0.022], [px + k * 0.16, y + 0.1, pz - 0.022], [px + k * 0.118, y + 0.092, pz - 0.032]], 0.0115, { c: '#F2707E' }, 12, 8);
  return { hard: drop(h, s)[0], soft: s };
}

function fridge(p: Params): Model {
  const c = main(p, '#A9DCEB'), h = new Geo(), s = new Geo(), W = 0.74, D = 0.6, H = 1.42;
  rbox(h, W - 0.08, 0.07, D - 0.1, { at: [0, 0.035, -0.02], c: lo(c, 0.45) }, 0.015, 2);
  rbox(h, W, H - 0.05, D - 0.06, { at: [0, 0.05 + (H - 0.05) / 2, -0.03], c: G(c, 0.2, 0.12) }, 0.07, 5);
  // two doors with a gap between
  rbox(h, W - 0.01, 0.82, 0.09, { at: [0, 0.49, D / 2 - 0.035], c: G(hi(c, 0.2), 0.16, 0.16) }, 0.042, 5);
  rbox(h, W - 0.01, 0.46, 0.09, { at: [0, 1.15, D / 2 - 0.035], c: G(hi(c, 0.24), 0.08, 0.24) }, 0.042, 5);
  for (const [y0, y1] of [[0.6, 0.83], [0.99, 1.15]] as const) cord(h, [[-0.28, y0, D / 2 + 0.005], [-0.28, y0 + 0.02, D / 2 + 0.05], [-0.28, y1 - 0.02, D / 2 + 0.05], [-0.28, y1, D / 2 + 0.005]], 0.0195, { c: metal(0.35) }, 18, 10, false, 0.25);
  // magnets, and a drawing held by one
  const z = D / 2 + 0.012;
  const P = new Geo(), Q = new Geo();
  slab(P, rr(0.21, 0.25, 0.01), 0.008, { c: { y: ['#F7ECE2', '#FFFFFF'] } }, 0.003, 3, 1);
  Q.hoop(0.072, 0.0085, { at: [0, -0.055, 0.005], c: '#F2707E' }, 18, 6, PI); Q.hoop(0.053, 0.0085, { at: [0, -0.055, 0.005], c: '#FFC93C' }, 16, 6, PI); Q.hoop(0.034, 0.0085, { at: [0, -0.055, 0.005], c: '#5AA5EC' }, 14, 6, PI);
  egg(Q, [0.055, 0.06, 0.004], [0.023, 0.023, 0.006], '#FFC93C', 12);
  h.merge(P, { at: [0.12, 0.62, z], rot: [0, 0, -0.06] }); s.merge(Q, { at: [0.12, 0.62, z], rot: [0, 0, -0.06] });
  egg(s, [0.115, 0.735, z + 0.008], [0.023, 0.023, 0.014], G('#F2707E', 0.1, 0.2), 12);
  slab(s, starShape(0.05, 5, 0.54, 0.2), 0.024, { at: [0.0, 1.22, z + 0.004], rot: [0, 0, 0.2], c: G('#FFC93C', 0.1, 0.2) }, 0.009, 5, 2);
  slab(s, heartShape(0.09), 0.024, { at: [0.2, 1.1, z + 0.004], rot: [0, 0, -0.15], c: G('#F2607C', 0.1, 0.15) }, 0.009, 7, 2);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; egg(s, [0.06 + Math.cos(a) * 0.024, 0.34 + Math.sin(a) * 0.024, z + 0.004], [0.019, 0.016, 0.009], G('#8E72D8', 0.05, 0.2), 9, [0, 0, a]); }
  egg(s, [0.06, 0.34, z + 0.01], [0.014, 0.014, 0.008], '#FFE27A', 9);
  return { hard: drop(h, s)[0], soft: s };
}

function sink(p: Params): Model {
  const c = main(p, '#8FD3B8'), h = new Geo(), s = new Geo(), W = 0.78, D = 0.6, H = 0.76;
  cabinet(h, W, H, D, c);
  for (const k of [-1, 1]) {
    slab(h, rr(0.325, 0.5, 0.04), 0.034, { at: [k * 0.178, 0.4, D / 2 + 0.002], c: G(hi(c, 0.28), 0.14, 0.14) }, 0.013, 7, 3);
    slab(h, rr(0.22, 0.38, 0.03), 0.014, { at: [k * 0.178, 0.4, D / 2 + 0.017], c: G(hi(c, 0.1), 0.1, 0.12) }, 0.005, 6, 2);
    egg(h, [k * 0.055, 0.5, D / 2 + 0.034], 0.0195, G(GOLD, 0.16, 0.25), 13);
  }
  // the worktop with a hole, and the basin in it
  const top = hole(rr(W + 0.03, D + 0.03, 0.045), rr(0.5, 0.35, 0.09)), T = new Geo();
  slab(T, top, 0.055, { c: Gf('#FFF3E2', q => 0.5 + q.z / 0.055, 0.14, 0.4) }, 0.018, 8, 3);
  h.merge(T, { at: [0, H + 0.012, 0], rot: [-PI / 2, 0, 0] });
  const zb = -0.0;
  loft(h, [{ y: H + 0.044, w: 0.54, d: 0.39, r: 0.105, z: zb }, { y: H + 0.05, w: 0.52, d: 0.37, r: 0.1, z: zb }, { y: H + 0.044, w: 0.485, d: 0.335, r: 0.09, z: zb }, { y: H - 0.08, w: 0.44, d: 0.29, r: 0.08, z: zb }, { y: H - 0.11, w: 0.36, d: 0.22, r: 0.07, z: zb }], { c: { y: ['#B9AED8', '#F7F4FF'] } }, 7, 'last');
  // water with bubbles, and a plate that sticks out
  loft(s, [{ y: H + 0.002, w: 0.466, d: 0.316, r: 0.085, z: zb }, { y: H + 0.012, w: 0.468, d: 0.318, r: 0.085, z: zb }], { c: { y: ['#7CC8EE', '#8FD6F7'] } }, 6, 'last');
  for (const [x, z, r] of [[-0.14, 0.07, 0.045], [-0.09, 0.1, 0.034], [-0.17, 0.02, 0.032], [-0.055, 0.075, 0.027], [-0.115, 0.03, 0.036], [0.15, 0.1, 0.03], [0.11, 0.11, 0.021]] as const) { egg(s, [x, H + 0.02, z], [r, r * 0.85, r], { y: ['#CFEAFA', '#FFFFFF'] }, 12); }
  // the tap
  const M = metal(0.42);
  h.turned([[0, 0], [0.047, 0], [0.05, 0.01], [0.032, 0.026], [0.027, 0.05], [0.027, 0.08]], { at: [0, H + 0.038, -0.235], c: M }, 24, 3);
  cord(h, [[0, H + 0.09, -0.235], [0, H + 0.19, -0.235], [0, H + 0.262, -0.19], [0, H + 0.262, -0.11], [0, H + 0.2, -0.075], [0, H + 0.175, -0.073]], 0.0235, { c: M }, 28, 13);
  for (const k of [-1, 1]) { h.turned([[0, 0], [0.032, 0], [0.034, 0.008], [0.02, 0.02], [0.018, 0.04]], { at: [k * 0.135, H + 0.038, -0.235], c: M }, 18, 3); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; egg(h, [k * 0.135 + Math.cos(a) * 0.026, H + 0.084, -0.235 + Math.sin(a) * 0.026], [0.02, 0.0135, 0.02], G(k < 0 ? '#F2707E' : '#5AA5EC', 0.12, 0.2), 10); } }
  // a bottle of soap
  h.turned([[0, 0], [0.04, 0], [0.044, 0.012], [0.042, 0.085], [0.018, 0.105], [0.016, 0.125]], { at: [0.29, H + 0.038, -0.2], c: G('#FFC54A', 0.16, 0.2) }, 22, 3);
  rbox(h, 0.055, 0.02, 0.026, { at: [0.278, H + 0.172, -0.2], c: '#FFF6E9' }, 0.008, 2);
  return { hard: drop(h, s)[0], soft: s };
}

function toothbrush(p: Params): Model {
  const c = main(p, '#5FC4B8'), h = new Geo(), s = new Geo();
  slab(h, blob([[0, 0], [0.03, 0.008], [0.04, 0.05], [0.036, 0.13], [0.026, 0.2], [0.028, 0.26], [0.018, 0.33], [0.018, 0.375], [0.036, 0.405], [0.038, 0.52], [0.024, 0.552], [0, 0.558], [-0.024, 0.552], [-0.038, 0.52], [-0.036, 0.405], [-0.018, 0.375], [-0.018, 0.33], [-0.028, 0.26], [-0.026, 0.2], [-0.036, 0.13], [-0.04, 0.05], [-0.03, 0.008]], 90), 0.042, { c: G(c, 0.2, 0.18) }, 0.018, 2, 4);
  slab(h, blob([[0, 0.05], [0.017, 0.06], [0.02, 0.11], [0.015, 0.18], [0, 0.195], [-0.015, 0.18], [-0.02, 0.11], [-0.017, 0.06]], 40), 0.008, { at: [0, 0, 0.021], c: '#FFFFFF' }, 0.003, 2, 1);
  // tufts, in rows that alternate in colour, and a curl of paste on them
  for (let i = 0; i < 5; i++) for (const x of [-0.0185, 0.0, 0.0185]) rbox(s, 0.0165, 0.0235, 0.066, { at: [x, 0.42 + i * 0.0265, 0.051], c: i % 2 ? '#FFFFFF' : '#A9E0F6' }, 0.005, 2);
  const paste: V3[] = Array.from({ length: 11 }, (_, i) => [Math.sin(i * 1.25) * 0.0095, 0.408 + i * 0.0128, 0.098 + Math.sin(i * 1.3 + 1) * 0.004] as V3);
  cord(s, paste, t => 0.0225 - 0.006 * t, { c: G('#FFFFFF', 0.06, 0.5) }, 26, 12);
  cord(s, paste.map(q => [q[0] - 0.003, q[1], q[2] + 0.0165] as V3), t => 0.0065 - 0.002 * t, { c: '#F2707E' }, 26, 7);
  egg(s, [-0.004, 0.545, 0.108], [0.013, 0.02, 0.013], '#FFFFFF', 11, [0.5, 0, 0]);
  const [a, b] = grip([0, 0, 0.12], ...grip([0, -0.75, 0], h, s));
  return { hard: a, soft: b };
}

function soap(p: Params): Model {
  const c = main(p, '#F9A6C6'), h = new Geo(), s = new Geo();
  h.turned([[0, 0], [0.12, 0], [0.13, 0.008], [0.22, 0.034], [0.245, 0.052], [0.24, 0.062], [0.215, 0.05], [0.12, 0.028], [0, 0.026]], { s: [1, 1, 0.72], c: G('#7CC8E8', 0.2, 0.2) }, 48, 4);
  const B = new Geo();
  rbox(B, 0.3, 0.115, 0.19, { c: G(c, 0.18, 0.2) }, 0.054, 6);
  slab(B, hole(rr(0.2, 0.1, 0.04), rr(0.182, 0.082, 0.033)), 0.01, { at: [0, 0.057, 0], rot: [-PI / 2, 0, 0], c: lo(c, 0.12) }, 0.004, 6, 2);
  const f = new Geo(); slab(f, heartShape(0.056), 0.016, { c: hi(c, 0.45) }, 0.006, 7, 2); B.merge(f, { at: [0, 0.056, 0.002], rot: [-PI / 2, 0, 0] });
  gloss(B, [-0.105, 0.036, 0.07], [0.03, 0.01, 0.007], [-0.7, -0.2, 0.05]);
  s.merge(B, { at: [0, 0.092, 0], rot: [0.05, -0.12, 0.03] });
  // foam and bubbles
  const W2 = { y: ['#D9ECFA', '#FFFFFF'] as [string, string] };
  for (const [x, y, z, r] of [[0.135, 0.145, 0.05, 0.042], [0.175, 0.105, 0.075, 0.036], [0.105, 0.168, 0.02, 0.032], [0.18, 0.13, 0.02, 0.034], [0.125, 0.115, 0.1, 0.027], [-0.15, 0.066, 0.1, 0.034], [-0.11, 0.06, 0.125, 0.027], [-0.185, 0.066, 0.065, 0.025]] as const) egg(s, [x, y, z], r, W2, 14);
  for (const [x, y, z, r, cc] of [[0.07, 0.27, 0.01, 0.045, '#A9E0F6'], [0.17, 0.235, 0.0, 0.028, '#F9C6DE'], [-0.03, 0.225, 0.03, 0.024, '#D3C6F5'], [0.135, 0.345, -0.01, 0.024, '#FFE9A8']] as const) { egg(s, [x, y, z], r, G(cc, 0.05, 0.5), 18); gloss(s, [x - r * 0.38, y + r * 0.42, z + r * 0.78], [r * 0.24, r * 0.15, r * 0.08], [-0.5, -0.4, 0.6]); }
  return { hard: drop(h, s)[0], soft: s };
}

function door(p: Params): Model {
  const c = main(p, '#F4867A'), h = new Geo(), leaf = new Geo(), W = 0.78, H = 1.56, fr = '#FFF1DA';
  // a thick frame with a round top
  const arch = (w: number, hh: number, r: number): THREE.Shape => { const s = new THREE.Shape(), x = w / 2; s.moveTo(-x, 0); s.lineTo(x, 0); s.lineTo(x, hh - r); s.absellipse(0, hh - r, x, r, 0, PI, false, 0); s.lineTo(-x, 0); return s; };
  const turn = (w: number, hh: number, r: number): P2[] => [[w / 2, 0], ...Array.from({ length: 25 }, (_, i): P2 => [Math.cos((i / 24) * PI) * w / 2, hh - r + Math.sin((i / 24) * PI) * r]), [-w / 2, 0]];
  const F = [...turn(W + 0.2, H + 0.1, 0.36), ...turn(W, H, 0.3).reverse()];
  slab(h, F, 0.17, { at: [0, 0.03, 0], c: G(fr, 0.16, 0.2) }, 0.03, 14, 3);
  rbox(h, W + 0.26, 0.05, 0.3, { at: [0, 0.025, 0.04], c: G('#D9A06B', 0.16, 0.12) }, 0.02, 3);
  // the door itself, with two panels and a round window
  slab(leaf, arch(W - 0.02, H - 0.03, 0.3), 0.09, { at: [0, 0.055, 0], c: G(c, 0.18, 0.12) }, 0.02, 14, 3);
  const panel = (y: number, w: number, hh: number, x: number): void => { slab(leaf, rr(w, hh, 0.045), 0.022, { at: [x, y, 0.046], c: G(lo(c, 0.12), 0.1, 0.04) }, 0.007, 6, 2); slab(leaf, rr(w - 0.055, hh - 0.055, 0.032), 0.026, { at: [x, y, 0.05], c: G(hi(c, 0.16), 0.1, 0.12) }, 0.01, 6, 2); };
  for (const k of [-1, 1]) { panel(0.36, 0.29, 0.42, k * 0.165); panel(0.82, 0.29, 0.34, k * 0.165); }
  leaf.cyl(0.148, 0.148, 0.02, { at: [0, 1.26, 0.046], rot: [PI / 2, 0, 0], c: Gf('#B9E6F7', q => 0.5 - q.z / 0.3, 0.02, 0.5), glow: 0.4 }, 36);
  leaf.hoop(0.148, 0.026, { at: [0, 1.26, 0.052], c: G(fr, 0.12, 0.25) }, 40, 10);
  for (const rot of [0, PI / 2]) rbox(leaf, 0.026, 0.28, 0.024, { at: [0, 1.26, 0.056], rot: [0, 0, rot], c: fr }, 0.008, 2);
  // the knob
  leaf.turned([[0, 0], [0.046, 0], [0.048, 0.01], [0.02, 0.018], [0.018, 0.035], [0.046, 0.055], [0.05, 0.075], [0.036, 0.095], [0, 0.1]], { at: [0.315, 0.615, 0.044], rot: [PI / 2, 0, 0], c: Gf(GOLD, q => 0.5 - q.z / 0.1, 0.22, 0.35) }, 24, 4);
  if (p.open) {
    // on its hinges, and the light of the room behind it
    const x = -W / 2 + 0.02, t = 1.12;
    h.merge(leaf, { at: [x - x * Math.cos(t), 0, x * Math.sin(-t)], rot: [0, -t, 0] });
    slab(h, arch(W - 0.01, H - 0.02, 0.3), 0.02, { at: [0, 0.05, -0.06], c: { y: ['#FFD98A', '#FFF6D8'] }, glow: 0.55 }, 0.004, 14, 1);
  } else h.merge(leaf);
  return { hard: drop(h)[0] };
}

/** The clouds of a rainy window, and the drops on its glass: x, y, radius. */
const CLOUDS = [[-0.3, 0.21, 0.075], [-0.2, 0.25, 0.09], [-0.09, 0.225, 0.08], [0.02, 0.26, 0.085], [0.13, 0.225, 0.08], [0.23, 0.25, 0.09], [0.32, 0.21, 0.07]] as const;
const DROPS = [[-0.31, 0.1, 0.021], [-0.2, -0.05, 0.026], [-0.1, 0.12, 0.018], [-0.27, -0.2, 0.017], [-0.075, -0.17, 0.022], [0.09, 0.09, 0.024], [0.2, -0.09, 0.021], [0.31, 0.1, 0.019], [0.12, -0.21, 0.018], [0.3, -0.2, 0.024], [0.225, 0.14, 0.015]] as const;

/** On the wall: y = 0 is its middle, its back at z = 0. Two panes, the sky outside and curtains. `rain`: a grey sky, and drops on the glass. */
function windowOf(p: Params): Model {
  const cur = main(p, '#F9A6C6'), h = new Geo(), s = new Geo(), W = 0.86, H = 0.74, fr = '#FFF6E9', rain = !!p.rain;
  slab(s, rr(W - 0.08, H - 0.08, 0.02), 0.014, { at: [0, 0, 0.012], c: { y: rain ? ['#C3CDDF', '#7F8FB2'] : ['#DDF5FC', '#7CC6F1'] }, glow: rain ? 0.1 : 0.35 }, 0.003, 4, 1);
  // outside: hills, a cloud and the sun
  const hill = (pts: P2[], c: string, z: number): void => slab(s, blob(pts, 40), 0.012, { at: [0, 0, z], c: G(c, 0.05, 0.12) }, 0.004, 2, 1);
  const y0 = -H / 2 + 0.045;
  hill([[-0.385, y0], [-0.38, -0.17], [-0.24, -0.1], [-0.08, -0.16], [0.08, y0]], rain ? '#7FAF9A' : '#8FDB9A', 0.02);
  hill([[-0.1, y0], [0.02, -0.21], [0.2, -0.15], [0.375, -0.19], [0.385, y0]], rain ? '#6A9F8E' : '#6CC98A', 0.025);
  if (!rain) egg(s, [0.17, 0.17, 0.022], [0.056, 0.056, 0.009], G('#FFD65C', 0.04, 0.3), 20);
  for (const [x, y, r] of rain ? CLOUDS : [[-0.17, 0.08, 0.045], [-0.115, 0.1, 0.055], [-0.06, 0.08, 0.043]] as const) egg(s, [x, y, 0.024], [r, r * 0.78, 0.01], rain ? G('#8E9ABA', 0.12, 0.34) : '#FFFFFF', 14);
  if (rain) {
    // it falls slantwise outside, and runs down the panes
    for (let i = 0; i < 34; i++) { const x = -0.36 + ((i * 0.137) % 0.72), y = -0.27 + ((i * 0.219) % 0.42); s.capsule(0.0036, 0.05, { at: [x, y, 0.036], rot: [0, 0, -0.24], c: '#E9F2FC', glow: 0.15 }, 5); }
    for (const [x, y, r] of DROPS) {
      egg(s, [x, y, 0.047], [r * 0.82, r, 0.009], G('#D8ECFB', 0.2, 0.7), 12); s.ball(r * 0.26, { at: [x - r * 0.28, y + r * 0.34, 0.056], c: '#FFFFFF', glow: 0.3 }, 6);
      if (r > 0.019) s.capsule(r * 0.3, 0.085, { at: [x + 0.002, y + 0.06, 0.044], c: '#CFE4F6' }, 5);
    }
  }
  slab(h, hole(rr(W, H, 0.05), rr(W - 0.13, H - 0.13, 0.025)), 0.075, { at: [0, 0, 0.0375], c: G(fr, 0.16, 0.3) }, 0.018, 7, 3);
  rbox(h, 0.042, H - 0.1, 0.05, { at: [0, 0, 0.04], c: G(fr, 0.12, 0.3) }, 0.013, 2); rbox(h, W - 0.1, 0.042, 0.05, { at: [0, 0.03, 0.04], c: G(fr, 0.14, 0.3) }, 0.013, 2);
  rbox(h, W + 0.1, 0.06, 0.15, { at: [0, -H / 2 - 0.005, 0.075], c: G('#E6BE8E', 0.18, 0.2) }, 0.022, 3);
  // curtains tied to each side, on a rail
  const ry = H / 2 + 0.05, z0 = 0.125;
  cord(h, [[-W / 2 - 0.05, ry, z0], [W / 2 + 0.05, ry, z0]], 0.0165, { c: G(WOOD, 0.14, 0.14) }, 3, 12);
  for (const k of [-1, 1]) {
    h.ball(0.034, { at: [k * (W / 2 + 0.07), ry, z0], c: G(GOLD, 0.18, 0.25) }, 14);
    const rows: V3[][] = [], n = 40, m = 14;
    for (let j = 0; j <= m; j++) {
      const t = j / m, y = ry - 0.005 - t * (H + 0.02), pinch = Math.exp(-(((t - 0.62) / 0.2) ** 2)), w = 0.33 * (1 - 0.68 * pinch) * (t > 0.62 ? 0.62 + 0.0 * t : 1 - 0.38 * Math.max(0, (t - 0.25) / 0.37));
      const row: V3[] = [], x0 = k * (W / 2 + 0.035);
      const amp = 0.019 * (1 - 0.35 * pinch);
      for (let i = 0; i <= n; i++) { const u = i / n; row.push([x0 - k * u * w, y, z0 + Math.sin(u * TAU * 4.5) * amp + 0.004]); }
      rows.push(row);
    }
    const paint = Gf(cur, q => (q.y + H / 2) / H, 0.14, 0.18), dark = lo(cur, 0.25);
    const shadeF = { fn: (q: THREE.Vector3, _n: THREE.Vector3, t: number): THREE.Color => (paint as { fn: (a: THREE.Vector3, b: THREE.Vector3, c: number) => THREE.Color }).fn(q, _n, t).lerp(dark, Math.min(0.6, Math.max(0, (z0 + 0.004 - q.z) * 26))) };
    skin(s, rows, { c: shadeF }, false, k > 0); skin(s, rows, { c: dark }, false, k < 0);
    const ty = ry - 0.005 - 0.62 * (H + 0.02);
    rbox(s, 0.115, 0.038, 0.066, { at: [k * (W / 2 + 0.0), ty, z0], rot: [0, 0, k * 0.15], c: G('#FFD65C', 0.12, 0.2) }, 0.016, 3);
  }
  rbox(s, W + 0.05, 0.085, 0.034, { at: [0, ry + 0.012, z0 + 0.03], c: G(hi(cur, 0.12), 0.12, 0.2) }, 0.015, 3);
  for (let i = 0; i < 11; i++) egg(s, [(i - 5) * 0.082, ry - 0.03, z0 + 0.03], [0.041, 0.03, 0.0165], G(hi(cur, 0.12), 0.16, 0.05), 12);
  return { hard: h, soft: s };
}

/** A television on its low cabinet: knobs, feelers, and a cartoon rocket on the screen. */
function tv(p: Params): Model {
  const c = main(p, '#5FBFC4'), h = new Geo(), s = new Geo(), Y = 0.33;
  // the cabinet
  for (const k of [-1, 1]) for (const z of [-0.12, 0.12]) h.cyl(0.026, 0.019, 0.09, { at: [k * 0.36, 0.045, z], rot: [0, 0, k * 0.12], c: lo(WOOD, 0.3) }, 12);
  rbox(h, 0.92, 0.23, 0.38, { at: [0, 0.2, 0], c: G('#E2AE78', 0.2, 0.18) }, 0.035, 4);
  for (const k of [-1, 1]) { slab(h, rr(0.41, 0.155, 0.024), 0.024, { at: [k * 0.215, 0.2, 0.192], c: G(CREAM, 0.12, 0.2) }, 0.009, 5, 2); egg(h, [k * 0.215, 0.2, 0.211], 0.0175, G(GOLD, 0.14, 0.25), 12); }
  // the set
  rbox(h, 0.78, 0.54, 0.26, { at: [0, Y + 0.275, -0.01], c: G(c, 0.2, 0.16) }, 0.075, 5);
  slab(h, rr(0.56, 0.42, 0.075), 0.03, { at: [-0.075, Y + 0.275, 0.12], c: G(CREAM, 0.1, 0.3) }, 0.012, 8, 3);
  slab(s, rr(0.49, 0.35, 0.06), 0.016, { at: [-0.075, Y + 0.275, 0.133], c: { y: ['#8E7BE0', '#4F55B8'] }, glow: 0.35 }, 0.005, 8, 2);
  // on the screen: a rocket, a planet and stars
  const S = new Geo();
  slab(S, blob([[0, 0.125], [0.042, 0.06], [0.047, -0.02], [0.03, -0.07], [-0.03, -0.07], [-0.047, -0.02], [-0.042, 0.06]], 40), 0.016, { c: { y: ['#DCD6F2', '#FFFFFF'] } }, 0.006, 2, 2);
  slab(S, blob([[0, 0.127], [0.022, 0.1], [0.036, 0.072], [0, 0.064], [-0.036, 0.072], [-0.022, 0.1]], 30), 0.02, { c: '#F2707E' }, 0.007, 2, 2);
  for (const k of [-1, 1]) slab(S, poly([[k * 0.04, -0.02], [k * 0.078, -0.082], [k * 0.026, -0.066]], 0.012), 0.014, { c: '#F2707E' }, 0.005, 3, 2);
  egg(S, [0, 0.018, 0.0085], [0.021, 0.021, 0.006], '#7CC8E8', 14); S.hoop(0.0215, 0.0055, { at: [0, 0.018, 0.0095], c: '#FFC93C' }, 20, 6);
  slab(S, blob([[-0.022, -0.074], [0.022, -0.074], [0.017, -0.105], [0, -0.135], [-0.017, -0.105]], 24), 0.012, { c: { y: ['#FF9A3C', '#FFE27A'] }, glow: 0.4 }, 0.005, 2, 1);
  s.merge(S, { at: [-0.095, Y + 0.275, 0.145], rot: [0, 0, -0.5] });
  egg(s, [0.09, Y + 0.2, 0.141], [0.042, 0.042, 0.008], G('#FFB04D', 0.08, 0.12), 16); cord(s, [[0.025, Y + 0.18, 0.15], [0.09, Y + 0.195, 0.153], [0.155, Y + 0.222, 0.15]], 0.006, { c: '#FFE9A8' }, 8, 7);
  for (const [x, y, r] of [[-0.25, 0.37, 0.018], [0.07, 0.38, 0.022], [-0.24, 0.18, 0.015], [0.0, 0.14, 0.014]] as const) slab(s, starShape(r, 5, 0.5, 0.2), 0.01, { at: [x, Y + y, 0.142], c: '#FFF3B8' }, 0.003, 3, 1);
  // knobs, a grille and feelers
  for (const y of [0.4, 0.29]) { h.turned([[0, 0], [0.04, 0], [0.043, 0.01], [0.034, 0.03], [0, 0.034]], { at: [0.29, Y + y, 0.116], rot: [PI / 2, 0, 0], c: Gf('#FFC54A', q => 0.5 - q.z / 0.086, 0.15, 0.25) }, 22, 3); rbox(h, 0.01, 0.042, 0.009, { at: [0.29, Y + y, 0.151], rot: [0, 0, y * 3], c: '#FFF6E4' }, 0.004, 1); }
  for (let i = 0; i < 4; i++) rbox(h, 0.095, 0.0125, 0.012, { at: [0.29, Y + 0.125 + i * 0.026, 0.12], c: lo(c, 0.4) }, 0.005, 1);
  for (const k of [-1, 1]) { cord(h, [[k * 0.02, Y + 0.53, -0.02], [k * 0.12, Y + 0.7, -0.02]], 0.0095, { c: metal(0.5) }, 2, 8); s.ball(0.0265, { at: [k * 0.124, Y + 0.71, -0.02], c: G('#F2707E', 0.15, 0.2) }, 13); }
  h.dome(0.05, { at: [0, Y + 0.535, -0.02], s: [1, 0.6, 1], c: G(c, 0.05, 0.2) }, 18);
  return { hard: drop(h, s)[0], soft: s };
}

defineModels({
  wo_cup: sized(0.75, cup), wo_glass: sized(0.78, glass), wo_plate: sized(0.85, plate), wo_bowl: sized(0.85, bowl), wo_spoon: sized(0.82, spoon), wo_fork: sized(0.8, fork), wo_milk: sized(0.88, milk), wo_juice: sized(0.72, juice), wo_eggs: sized(0.8, eggs), wo_cheese: sized(0.78, cheese), wo_sandwich: sized(0.68, sandwich), wo_pizza: sized(0.66, pizza), wo_cake: sized(0.72, cake), wo_soup: sized(0.78, soup),
  wo_pancakes: sized(0.75, pancakes), wo_popcorn: sized(0.78, popcorn), wo_basket: sized(0.9, basket), wo_box: sized(0.9, box), wo_tap: tap, wo_stove: stove, wo_fridge: fridge, wo_sink: sink, wo_toothbrush: sized(0.8, toothbrush), wo_soap: sized(0.72, soap), wo_door: door, wo_window: windowOf, wo_tv: tv,
});
