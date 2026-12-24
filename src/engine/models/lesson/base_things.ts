/** Clothes, bathroom, toys and journeys of the basics of English: one word, one thing, named at a glance. Ids: wo_*. */
import * as THREE from 'three';
import { Geo, type Paint, type Part, type V3 } from '../../kit/geo';
import { colorP } from '../props/common';
import { defineModels, type Model, type Params } from '../types';
import {
  CREAM, G, GOLD, Gf, INK, PI, TAU, WHITE, WOOD, band, blob, cord, drop, egg, gloss, grip, hi, lo, loft, metal, mix, pillow, poly, rbox, rr, sized, skin, slab, stand, type P2,
} from './cosas_parts';

const main = (p: Params, d: string): string => colorP(p, 'c0', d);
const GLASS = '#BDE9FA', LEAF = '#7FD494';
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** One level of a tube of cloth: height, middle, half width and half depth. */
interface Level { y: number; x?: number; z?: number; w: number; d: number }
/** Smooth upright body through its levels (from below), each an oval. `wob` moves the edge in and out. */
function oval(g: Geo, lv: Level[], o: Part, n = 32, steps = 4, wob: (a: number, t: number) => number = () => 1): void {
  const c1 = new THREE.CatmullRomCurve3(lv.map(l => new THREE.Vector3(l.w, l.y, l.d)), false, 'centripetal');
  const c2 = new THREE.CatmullRomCurve3(lv.map(l => new THREE.Vector3(l.x ?? 0, l.y, l.z ?? 0)), false, 'centripetal');
  const m = (lv.length - 1) * steps, rows: V3[][] = [];
  for (let i = 0; i <= m; i++) {
    const t = i / m, s = c1.getPoint(t), c = c2.getPoint(t);
    rows.push(Array.from({ length: n }, (_, j) => { const a = (j / n) * TAU, k = wob(a, t); return [c.x + Math.sin(a) * Math.max(0.001, s.x) * k, s.y, c.z + Math.cos(a) * Math.max(0.001, s.z) * k] as V3; }));
  }
  skin(g, rows, o);
}
/** Short stitches along a path. */
function stitches(g: Geo, path: V3[], n: number, r: number, c: string): void {
  const cv = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p)));
  for (let i = 0; i < n; i++) {
    const a = cv.getPointAt((i + 0.2) / n), b = cv.getPointAt((i + 0.8) / n), m = a.clone().lerp(b, 0.5);
    g.ball(1, { at: [m.x, m.y, m.z], s: [r * 1.15, a.distanceTo(b) * 0.56, r * 1.15], q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()), c }, 7);
  }
}
/** Turned about its own axis and set down. */
const turned = (yaw: number, h: Geo, s: Geo): Model => { const [a, b] = stand([0, yaw, 0], h, s); return { hard: a, soft: b }; };

// ───────────────────────────── clothes ─────────────────────────────

function pants(p: Params): Model {
  const c = main(p, '#5B8FD9'), s = new Geo(), h = new Geo(), thread = '#FFE3A6', light = hi(c, 0.42), denim: Paint = { fn: q => lo(c, 0.2).lerp(hi(c, 0.12), q.y / 0.57) };
  // the two legs, apart, and the hips over them
  for (const k of [-1, 1]) {
    oval(s, [{ y: 0.05, x: k * 0.155, w: 0.088, d: 0.082 }, { y: 0.2, x: k * 0.138, w: 0.092, d: 0.088 }, { y: 0.34, x: k * 0.106, w: 0.106, d: 0.102 }, { y: 0.41, x: k * 0.092, w: 0.106, d: 0.111 }, { y: 0.48, x: k * 0.08, w: 0.1, d: 0.104 }], { c: denim }, 28);
    // the rolled hem
    oval(s, [{ y: 0.004, x: k * 0.157, w: 0.08, d: 0.074 }, { y: 0, x: k * 0.157, w: 0.093, d: 0.087 }, { y: 0.02, x: k * 0.157, w: 0.104, d: 0.098 }, { y: 0.06, x: k * 0.155, w: 0.103, d: 0.097 }, { y: 0.077, x: k * 0.153, w: 0.094, d: 0.089 }, { y: 0.074, x: k * 0.153, w: 0.08, d: 0.078 }], { c: { y: [lo(light, 0.14), light] } }, 28, 3);
    stitches(h, [[k * 0.242, 0.09, 0.03], [k * 0.225, 0.2, 0.034], [k * 0.21, 0.32, 0.04], [k * 0.198, 0.4, 0.045]], 11, 0.0045, thread);
  }
  const hip: Level[] = [{ y: 0.33, w: 0.02, d: 0.03 }, { y: 0.337, w: 0.06, d: 0.055 }, { y: 0.375, w: 0.14, d: 0.092 }, { y: 0.42, w: 0.192, d: 0.113 }, { y: 0.46, w: 0.194, d: 0.117 }, { y: 0.53, w: 0.172, d: 0.107 }, { y: 0.57, w: 0.165, d: 0.104 }];
  oval(s, hip, { c: denim }, 36);
  const W = (y: number): number => lerp(0.197, 0.166, Math.max(0, (y - 0.42) / 0.14)), D = (y: number): number => lerp(0.117, 0.104, Math.max(0, (y - 0.42) / 0.14));
  const on = (x: number, y: number, e = 0.003): V3 => [x, y, D(y) * Math.sqrt(Math.max(0, 1 - (x / W(y)) ** 2)) + e];
  // the waistband, open at the top, its loops and its button
  oval(s, [{ y: 0.555, w: 0.166, d: 0.105 }, { y: 0.556, w: 0.18, d: 0.118 }, { y: 0.585, w: 0.182, d: 0.12 }, { y: 0.612, w: 0.178, d: 0.116 }, { y: 0.617, w: 0.168, d: 0.107 }, { y: 0.6, w: 0.157, d: 0.096 }, { y: 0.57, w: 0.155, d: 0.094 }], { c: { y: [hi(c, 0.02), hi(c, 0.24)] } }, 36, 3);
  s.disc(1, { at: [0, 0.575, 0], s: [0.158, 1, 0.097], c: lo(c, 0.45) }, 28);
  for (const x of [-0.115, 0.115]) rbox(h, 0.024, 0.076, 0.016, { at: [x, 0.586, 0.12 * Math.sqrt(1 - (x / 0.182) ** 2) + 0.004], rot: [0, x * 3.4, 0], c: light }, 0.007, 2);
  egg(h, [0, 0.586, 0.12], [0.026, 0.026, 0.013], G(GOLD, 0.2, 0.3), 16);
  egg(h, [-0.006, 0.593, 0.131], [0.008, 0.007, 0.004], WHITE, 8);
  // the fly and two round pockets
  stitches(h, [on(0.034, 0.545), on(0.036, 0.48), on(0.026, 0.43), on(0, 0.4)], 7, 0.0045, thread);
  s.tube([on(0, 0.55), on(0, 0.47), on(0, 0.4), on(0, 0.35, -0.012)], 0.0045, { c: lo(c, 0.34) }, 8, 6);
  for (const k of [-1, 1]) {
    s.tube([on(k * 0.078, 0.55), on(k * 0.088, 0.5), on(k * 0.115, 0.468), on(k * 0.162, 0.46)], 0.0062, { c: lo(c, 0.38) }, 10, 6);
    stitches(h, [on(k * 0.062, 0.545), on(k * 0.073, 0.49), on(k * 0.11, 0.452), on(k * 0.172, 0.438)], 8, 0.0045, thread);
  }
  // (drawn short, then the legs grow)
  for (const g of [h, s]) for (let i = 1; i < g.pos.length; i += 3) { const y = g.pos[i]!; g.pos[i] = y + 0.1 * Math.min(1, Math.max(0, (y - 0.12) / 0.2)); }
  return { hard: h, soft: s };
}

function skirt(p: Params): Model {
  const c = main(p, '#F58FB2'), s = new Geo(), h = new Geo(), N = 13, H = 0.36;
  // pleats: each one a round fold that opens towards the hem; the hem itself goes up and down with them
  const fold = (a: number): number => { const u = ((a / TAU) * N + 0.5) % 1; return Math.pow(Math.sin(u * PI), 0.7); };
  const R = (t: number): number => 0.135 + 0.205 * Math.pow(1 - t, 0.8);
  const row = (t: number, off = 0): V3[] => Array.from({ length: N * 8 }, (_, j) => {
    const a = (j / (N * 8)) * TAU, f = fold(a), k = R(t) * (1 + (f - 0.6) * 0.2 * Math.pow(1 - t, 0.7)) + off, sw = 0.03 * (1 - t);
    return [Math.sin(a) * k + sw, 0.02 + t * H - (1 - t) * 0.018 * f, Math.cos(a) * k * 0.84];
  });
  const shadeOf = (light: string): Paint => ({ fn: q => { const a = Math.atan2(q.x, q.z / 0.84), f = fold((a + TAU) % TAU), t = q.y / (H + 0.02); return lo(light, 0.3).lerp(hi(light, 0.16), Math.min(1, 0.12 + f * 0.75 + t * 0.2)); } });
  const strip = (t0: number, t1: number, paint: string, off = 0, n = 6): void => skin(s, Array.from({ length: n + 1 }, (_, i) => row(lerp(t0, t1, i / n), off)), { c: shadeOf(paint) });
  strip(0.2, 1, c, 0, 9); strip(0.07, 0.2, '#FFF4DC', 0.003, 2); strip(0, 0.07, c, 0, 1);
  // its inside, and the thickness of the hem
  skin(s, [row(0.0, -0.012), row(0.5, -0.012)], { c: lo(c, 0.45) }, true, false);
  skin(s, [row(0, -0.012), row(0, 0)], { c: lo(c, 0.2) });
  // the waistband, a bow at its side and the opening
  oval(s, [{ y: 0.36, w: 0.128, d: 0.107 }, { y: 0.358, w: 0.146, d: 0.124 }, { y: 0.39, w: 0.15, d: 0.128 }, { y: 0.424, w: 0.146, d: 0.124 }, { y: 0.43, w: 0.136, d: 0.114 }, { y: 0.415, w: 0.126, d: 0.104 }, { y: 0.39, w: 0.125, d: 0.103 }], { c: G('#E86A9E', 0.14, 0.16) }, 36, 3);
  s.disc(1, { at: [0, 0.396, 0], s: [0.128, 1, 0.106], c: lo(c, 0.5) }, 28);
  const b = new Geo();
  for (const k of [-1, 1]) {
    pillow(b, blob([[0, 0.008], [k * 0.05, 0.04], [k * 0.088, 0.036], [k * 0.092, 0], [k * 0.088, -0.034], [k * 0.05, -0.036], [0, -0.008]], 30), 0.044, { c: G('#FFF4DC', 0.14, 0.4) }, [k * 0.055, 0], 1, 4);
    slab(b, poly([[0, 0], [k * 0.026, -0.012], [k * 0.066, -0.098], [k * 0.04, -0.092], [k * 0.02, -0.104]], 0.008), 0.018, { c: G('#FFF4DC', 0.2, 0.1) }, 0.007, 3, 2);
  }
  rbox(b, 0.036, 0.044, 0.044, { c: G('#FFF4DC', 0.1, 0.5) }, 0.016, 3);
  h.merge(b, { at: [0.07, 0.394, 0.124], rot: [0, 0.5, 0] });
  return { hard: h, soft: s };
}

function gloves(p: Params): Model {
  const c = main(p, '#EF6F6C'), s = new Geo(), tip = '#FFF1D2';
  const one = (k: number): Geo => {
    const g = new Geo(), P = (a: number): Paint => G(c, a, 0.16);
    // cuff of thick ribs
    oval(g, [{ y: 0.006, w: 0.07, d: 0.046 }, { y: 0, w: 0.086, d: 0.06 }, { y: 0.03, w: 0.094, d: 0.066 }, { y: 0.085, w: 0.09, d: 0.062 }, { y: 0.105, w: 0.078, d: 0.05 }], { c: { fn: (q, _n, t) => { const a = Math.atan2(q.x, q.z), f = 0.5 + 0.5 * Math.cos(a * 14); return lo(tip, 0.24).lerp(hi(tip, 0.6), f * 0.75 + t * 0.2); } } }, 56, 2, a => 1 + 0.05 * Math.cos(a * 14));
    // palm
    pillow(g, blob([[-0.07, 0.09], [0.07, 0.09], [0.093, 0.15], [0.094, 0.225], [0.06, 0.258], [-0.06, 0.258], [-0.094, 0.225], [-0.093, 0.15]], 34), 0.105, { c: P(0.18) }, [0, 0.17], 1, 7, 0.6);
    // four fingers, a little open, and the thumb
    const F: [number, number, number][] = [[-0.069, 0.12, 0.2], [-0.024, 0.158, 0.07], [0.024, 0.15, -0.06], [0.069, 0.108, -0.2]];
    for (const [x, len, lean] of F) {
      const at = (d: number): V3 => [x - Math.sin(lean) * d * 1, 0.225 + Math.cos(lean) * d, 0];
      cord(g, [at(-0.03), at(len * 0.5), at(len)], 0.0268, { c: { y: [hi(c, 0.0), hi(c, 0.16)] } }, 6, 12);
      cord(g, [at(len * 0.72), at(len * 0.86), at(len + 0.002)], 0.0282, { c: G(tip, 0.1, 0.4) }, 3, 12);
    }
    cord(g, [[-0.055, 0.135, 0.008], [-0.105, 0.165, 0.016], [-0.138, 0.225, 0.018]], t => 0.036 - t * 0.006, { c: P(0.14) }, 7, 12);
    cord(g, [[-0.128, 0.203, 0.018], [-0.1395, 0.228, 0.018]], 0.0315, { c: G(tip, 0.1, 0.4) }, 2, 12);
    // a little heart knitted on the back of the hand
    g.heart(0.07, 0.02, { at: [0.004, 0.172, 0.05], c: G(tip, 0.06, 0.5) });
    const out = new Geo();
    out.merge(g, { s: [1, 1, 1] });
    if (k > 0) {
      // the other hand: mirrored
      for (let i = 0; i < out.pos.length; i += 3) { out.pos[i]! *= -1; out.nor[i]! *= -1; }
      for (let i = 0; i < out.idx.length; i += 3) { const t = out.idx[i]!; out.idx[i] = out.idx[i + 1]!; out.idx[i + 1] = t; }
    }
    return out;
  };
  // the thumbs look at each other
  s.merge(one(1), { at: [-0.165, 0.008, 0], rot: [-0.05, 0.1, 0.1] });
  s.merge(one(-1), { at: [0.165, 0.008, 0], rot: [-0.05, -0.1, -0.1] });
  return { soft: drop(s)[0] };
}

/** A long knitted scarf round a neck that is not there: two turns, a knot, and two tails with stripes and a fringe. */
function scarf(p: Params): Model {
  const c = main(p, '#EF6F6C'), trim = colorP(p, 'c1', '#FFF1D2'), s = new Geo();
  // each turn hangs lower at the front
  const turn = (y: number, rx: number, rz: number, r: number, drop: number): void => {
    const path = Array.from({ length: 18 }, (_, i): V3 => { const a = (i / 18) * TAU; return [Math.sin(a) * rx, y - Math.cos(a) * drop, Math.cos(a) * rz]; });
    cord(s, path, r, { c: Gf(c, q => (q.y - y + drop + r) / (2 * (drop + r)), 0.2, 0.2) }, 60, 14, true);
    for (const k of [-0.34, 0.34]) cord(s, path.map(([x, h, z]): V3 => { const l = Math.hypot(x, z) || 1; return [x + (x / l) * r * 0.93, h + k * r, z + (z / l) * r * 0.93]; }), r * 0.085, { c: lo(c, 0.24) }, 60, 5, true);
  };
  turn(0.66, 0.168, 0.14, 0.062, 0.035); turn(0.575, 0.2, 0.17, 0.07, 0.06);
  // a tail: flat, a little wavy, two stripes and the fringe
  const tail = (path: V3[]): void => {
    const cv = new THREE.CatmullRomCurve3(path.map(q => new THREE.Vector3(...q))), part = (a: number, b: number): V3[] => Array.from({ length: 6 }, (_, i): V3 => { const q = cv.getPointAt(a + ((b - a) * i) / 5); return [q.x, q.y, q.z]; });
    band(s, part(0, 1), t => 0.12 + 0.05 * Math.min(1, t * 2.2), 0.046, [1, 0, 0.12], { c: G(c, 0.16, 0.14) }, 22);
    for (const [a, b] of [[0.66, 0.73], [0.8, 0.87]] as const) band(s, part(a, b), 0.176, 0.054, [1, 0, 0.12], { c: G(trim, 0.08, 0.4) }, 4);
    const e = cv.getPointAt(1);
    for (let i = -3; i <= 3; i++) cord(s, [[e.x + i * 0.0235, e.y + 0.012, e.z + i * 0.003], [e.x + i * 0.0255, e.y - 0.035, e.z + 0.006], [e.x + i * 0.029, e.y - 0.075 - (i % 2 ? 0.008 : 0), e.z]], 0.0098, { c: G(i % 2 ? trim : c, 0.1, 0.2) }, 5, 7);
  };
  tail([[0.03, 0.5, 0.215], [0.085, 0.36, 0.255], [0.115, 0.2, 0.235], [0.1, 0.06, 0.25]]);
  tail([[-0.02, 0.5, 0.235], [-0.075, 0.33, 0.29], [-0.11, 0.12, 0.262], [-0.085, -0.13, 0.285]]);
  // the knot over them
  egg(s, [0.004, 0.52, 0.243], [0.092, 0.08, 0.062], Gf(c, q => (q.y + 1) / 2, 0.14, 0.24), 18, [0.2, 0, 0.16]);
  for (const k of [-1, 1]) cord(s, [[k * 0.03 + 0.004, 0.582, 0.272], [k * 0.05 + 0.004, 0.525, 0.302], [k * 0.026 + 0.004, 0.462, 0.29]], 0.0055, { c: lo(c, 0.24) }, 8, 5);
  return { soft: drop(s)[0], thumb: { yaw: 0.16 } };
}

/** A pair of sandals: thick soles that lean towards who looks, straps that cross and one round the heel. */
function sandals(p: Params): Model {
  const c = main(p, '#E07A5F'), s = new Geo(), sole = '#B9794E', inner = '#F3CFA0';
  const one = (k: number): Geo => {
    const g = new Geo(), foot = (d: number): THREE.Shape => blob(([[-0.05, -0.205], [0.05, -0.205], [0.078, -0.11], [0.068, 0], [0.1, 0.115], [0.074, 0.2], [0.008, 0.226], [-0.068, 0.19], [-0.088, 0.1], [-0.06, 0]] as P2[]).map(([x, y]): P2 => { const l = Math.hypot(x, y); return [(x - (x / l) * d) * k, y - (y / l) * d]; }), 44);
    slab(g, foot(0), 0.05, { at: [0, 0.025, 0], rot: [PI / 2, 0, 0], c: sole }, 0.016, 6, 3);
    slab(g, foot(0.013), 0.022, { at: [0, 0.052, 0], rot: [PI / 2, 0, 0], c: inner }, 0.008, 6, 2);
    // where the toes and the heel go
    egg(g, [k * 0.008, 0.061, 0.125], [0.056, 0.004, 0.06], lo(inner, 0.1), 14); egg(g, [0, 0.061, -0.14], [0.038, 0.004, 0.044], lo(inner, 0.1), 14);
    const strap = G(c, 0.16, 0.2);
    band(g, [[-0.094, 0.038, 0.13], [-0.075, 0.09, 0.115], [0, 0.128, 0.07], [0.06, 0.1, 0.03], [0.076, 0.038, 0.016]], 0.042, 0.014, [0.42, 0, 0.9], { c: strap }, 16);
    band(g, [[0.1, 0.038, 0.13], [0.08, 0.096, 0.115], [0, 0.138, 0.07], [-0.056, 0.104, 0.03], [-0.07, 0.038, 0.016]], 0.042, 0.014, [-0.42, 0, 0.9], { c: strap }, 16);
    band(g, [[-0.07, 0.045, -0.03], [-0.072, 0.115, -0.1], [-0.045, 0.142, -0.178], [0, 0.146, -0.2], [0.045, 0.142, -0.178], [0.075, 0.115, -0.1], [0.073, 0.045, -0.03]], 0.034, 0.014, [0, 0.9, 0.35], { c: strap }, 22);
    egg(g, [0, 0.146, 0.07], [0.026, 0.014, 0.026], G(GOLD, 0.16, 0.4), 14);
    egg(g, [k * 0.08, 0.1, -0.082], [0.008, 0.017, 0.017], G(GOLD, 0.16, 0.4), 10);
    return g;
  };
  s.merge(one(1), { at: [0.128, 0, 0], rot: [0, 0.14, 0] }); s.merge(one(-1), { at: [-0.128, 0, 0.012], rot: [0, -0.14, 0] });
  return { soft: stand([0.62, 0, 0], s)[0], thumb: { yaw: 0.2 } };
}

function watch(p: Params): Model {
  const c = main(p, '#4FB9C9'), h = new Geo(), s = new Geo(), A = 0.215, B = 0.165, W = 0.118;
  // the strap: a ring that stands up, the face on its front
  const ring = (a: number, k = 0): V3 => [0, Math.sin(a) * (A + k), Math.cos(a) * (B + k)];
  const strap = (a0: number, a1: number, w: (t: number) => number, th: number, k: number, paint: Paint, n: number): void => {
    const rows: V3[][] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = lerp(a0, a1, t), hw = w(t) / 2, e = th / 2;
      rows.push(([[1, 0], [0.93, 0.8], [0.82, 1], [0, 1], [-0.82, 1], [-0.93, 0.8], [-1, 0], [-0.93, -0.8], [-0.82, -1], [0, -1], [0.82, -1], [0.93, -0.8]] as P2[]).map(([x, r]) => { const q = ring(a, k + r * e); return [x * hw, q[1], q[2]]; }));
    }
    skin(s, rows, { c: paint }, true, true);
  };
  strap(0, TAU, () => W, 0.036, 0, { fn: (q, n) => { const out = n.y * q.y + n.z * q.z > 0; return (out ? lo(c, 0.12) : lo(c, 0.34)).lerp(out ? hi(c, 0.2) : lo(c, 0.18), Math.min(1, Math.max(0, 0.5 + q.y / 0.4))); } }, 56);
  // the loose end with its holes, and the buckle at the back
  for (const a of [1.0, 1.2, 1.4]) { const q = ring(a, 0.0155); egg(h, q, [0.0105, 0.0105, 0.005], lo(c, 0.5), 10, [-a, 0, 0]); }
  for (const a of [1.72]) { const q = ring(a, 0.004); h.merge(((): Geo => { const g = new Geo(); for (const x of [-1, 1]) rbox(g, 0.02, 0.064, 0.036, { at: [x * 0.066, 0, 0], c: G(GOLD, 0.2, 0.3) }, 0.008, 2); for (const y of [-1, 1]) rbox(g, 0.15, 0.018, 0.03, { at: [0, y * 0.03, 0.006], c: G(GOLD, 0.2, 0.3) }, 0.008, 2); return g; })(), { at: q, rot: [-a, 0, 0] }); }
  // the case, the dial, four big dots and small ones, two hands
  const f = new Geo(), R = 0.126, Z: Part = { rot: [PI / 2, 0, 0], c: WHITE };
  f.turned([[0, -0.026], [R * 0.9, -0.026], [R * 1.02, -0.01], [R * 1.02, 0.014], [R * 0.94, 0.03], [R * 0.86, 0.03], [R * 0.84, 0.018]], { ...Z, c: { fn: q => mix(lo(GOLD, 0.2), hi(GOLD, 0.35), 0.5 - q.z / (R * 2)) } }, 40, 4);
  f.cyl(R * 0.87, R * 0.87, 0.012, { ...Z, at: [0, 0, 0.014], c: '#FFFBF0' }, 40);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, big = i % 3 === 0; egg(f, [Math.sin(a) * R * 0.7, Math.cos(a) * R * 0.7, 0.021], big ? [0.0125, 0.0125, 0.005] : [0.0065, 0.0065, 0.004], big ? '#EF6F6C' : '#A79BCB', big ? 12 : 8); }
  const hand = (a: number, l: number, w: number, z: number, cc: string): void => { const g = new Geo(); slab(g, blob([[0, -0.018], [w, -0.008], [w * 0.95, l * 0.6], [0, l], [-w * 0.95, l * 0.6], [-w, -0.008]], 24), 0.009, { c: cc }, 0.004, 2, 2); f.merge(g, { at: [0, 0, z], rot: [0, 0, -a] }); };
  hand(-1.05, 0.056, 0.0105, 0.026, INK); hand(0.95, 0.078, 0.0085, 0.032, INK);
  egg(f, [0, 0, 0.036], [0.0135, 0.0135, 0.008], '#EF6F6C', 12);
  egg(f, [R * 1.07, 0, 0], [0.02, 0.022, 0.018], G(GOLD, 0.2, 0.3), 12);
  h.merge(f, { at: [0, 0, B + 0.026] });
  const [a, b] = stand([-0.12, 0, 0], h, s);
  return turned(-0.68, a!, b!);
}

// ───────────────────────────── the bathroom ─────────────────────────────

/** A small yellow duck of rubber that looks to +z. */
function duckling(g: Geo, at: V3, k: number, yaw: number): void {
  const d = new Geo(), Y = '#FFD65C';
  oval(d, [{ y: 0, w: 0.03, d: 0.04 }, { y: 0.02, w: 0.086, d: 0.11 }, { y: 0.07, w: 0.1, d: 0.125, z: -0.005 }, { y: 0.115, w: 0.066, d: 0.08, z: 0 }, { y: 0.135, w: 0.01, d: 0.012, z: 0.02 }], { c: G(Y, 0.16, 0.2) }, 20);
  egg(d, [0, 0.105, -0.115], [0.045, 0.028, 0.045], G(Y, 0.1, 0.2), 10, [0.7, 0, 0]);
  egg(d, [0, 0.19, 0.045], [0.078, 0.076, 0.076], G(Y, 0.1, 0.3), 16);
  egg(d, [0, 0.172, 0.125], [0.036, 0.015, 0.032], '#FF9A4D', 12);
  for (const x of [-1, 1]) { egg(d, [x * 0.034, 0.21, 0.108], [0.0125, 0.016, 0.009], INK, 8); egg(d, [x * 0.095, 0.075, -0.01], [0.022, 0.034, 0.058], hi(Y, 0.12), 10); }
  g.merge(d, { at, s: k, rot: [0, yaw, 0] });
}

function bathtub(p: Params): Model {
  const c = main(p, '#FFFDF8'), h = new Geo(), s = new Geo(), W = 1.24, D = 0.66, H = 0.5;
  // outside, over the round lip and down inside
  loft(h, [
    { y: 0.1, w: 0.72, d: 0.34, r: 0.17 }, { y: 0.112, w: 0.86, d: 0.42, r: 0.2 }, { y: 0.16, w: 0.99, d: 0.5, r: 0.24 }, { y: 0.26, w: 1.08, d: 0.555, r: 0.27 }, { y: 0.38, w: 1.13, d: 0.585, r: 0.285 }, { y: 0.448, w: 1.15, d: 0.595, r: 0.29 },
    { y: 0.456, w: W - 0.02, d: D - 0.02, r: 0.32 }, { y: H - 0.022, w: W + 0.01, d: D + 0.01, r: 0.33 }, { y: H, w: W - 0.03, d: D - 0.03, r: 0.31 }, { y: H + 0.004, w: W - 0.08, d: D - 0.08, r: 0.285 }, { y: H - 0.02, w: W - 0.13, d: D - 0.13, r: 0.26 }, { y: H - 0.1, w: W - 0.16, d: D - 0.16, r: 0.25 },
  ], { c: { fn: (q, n) => mix('#CFC6EC', c, Math.min(1, Math.max(0, 0.32 + q.y * 1.1 + n.y * 0.35))) } }, 9, 'first');
  // a band of colour round it
  for (const [y0, y1, w0, w1] of [[0.3, 0.345, 1.107, 1.122]] as const) loft(h, [{ y: y0 - 0.004, w: w0 - 0.01, d: w0 - 0.535, r: 0.272 }, { y: y0, w: w0 + 0.006, d: w0 - 0.518, r: 0.28 }, { y: y1, w: w1 + 0.01, d: w1 - 0.52, r: 0.286 }, { y: y1 + 0.004, w: w1 - 0.008, d: w1 - 0.54, r: 0.28 }], { c: '#8FD6E8' }, 9, 'none');
  // four little feet of gold
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    egg(h, [x * 0.36, 0.04, z * 0.2], [0.058, 0.04, 0.062], G(GOLD, 0.24, 0.26), 14);
    cord(h, [[x * 0.355, 0.05, z * 0.195], [x * 0.385, 0.1, z * 0.2], [x * 0.36, 0.16, z * 0.18]], t => 0.036 + t * 0.022, { c: G(GOLD, 0.2, 0.2) }, 5, 10);
  }
  // water, foam in it and over the edge
  s.disc(1, { at: [0, H - 0.06, 0], s: [0.53, 1, 0.255], c: '#9ADCF0' }, 28);
  const foam: Paint = { fn: (_q, n) => mix('#C9DDF6', '#FFFFFF', Math.min(1, Math.max(0, 0.55 + n.y * 0.6))) };
  for (const [x, y, z, r] of [[-0.42, 0.47, 0.06, 0.11], [-0.27, 0.5, 0.12, 0.125], [-0.3, 0.52, -0.08, 0.13], [-0.12, 0.48, -0.1, 0.115], [-0.11, 0.49, 0.13, 0.11], [0.05, 0.46, 0.15, 0.09], [0.06, 0.47, -0.13, 0.1], [0.24, 0.47, -0.12, 0.09], [0.4, 0.45, -0.07, 0.08], [0.39, 0.45, 0.09, 0.08],
    // over the edge
    [-0.33, 0.51, 0.25, 0.085], [-0.21, 0.52, 0.27, 0.09], [-0.27, 0.45, 0.315, 0.08], [-0.17, 0.44, 0.32, 0.062], [-0.225, 0.375, 0.31, 0.055], [-0.1, 0.505, 0.27, 0.06], [-0.41, 0.5, 0.2, 0.06]] as const) s.ball(r, { at: [x, y, z], c: foam }, r > 0.1 ? 13 : 10);
  // bubbles
  for (const [x, y, z, r] of [[-0.42, 0.68, 0.05, 0.045], [-0.2, 0.72, 0.02, 0.032], [-0.32, 0.79, 0, 0.026]] as const) { s.ball(r, { at: [x, y, z], c: { y: ['#A9D9F5', '#E9F6FF'] }, glow: 0.2 }, 14); gloss(s, [x - r * 0.35, y + r * 0.4, z + r * 0.8], [r * 0.24, r * 0.2, r * 0.12]); }
  duckling(s, [0.2, 0.455, 0.07], 0.95, -0.35);
  // the tap at one end
  h.cyl(0.05, 0.058, 0.03, { at: [0.555, 0.515, 0], c: metal(0.4) }, 18);
  cord(h, [[0.555, 0.5, 0], [0.56, 0.64, 0], [0.525, 0.735, 0], [0.45, 0.745, 0], [0.405, 0.7, 0], [0.4, 0.655, 0]], 0.03, { c: metal(0.4) }, 18, 12);
  h.cyl(0.036, 0.036, 0.03, { at: [0.4, 0.655, 0], c: metal(0.4) }, 14);
  for (const [z, cc] of [[-0.12, '#EF6F6C'], [0.12, '#5DA9E9']] as const) { h.cyl(0.02, 0.024, 0.06, { at: [0.555, 0.53, z], c: metal(0.4) }, 12); egg(h, [0.555, 0.575, z], [0.042, 0.03, 0.042], G(cc, 0.16, 0.25), 14); }
  return { hard: h, soft: s };
}

function toilet(p: Params): Model {
  const c = main(p, '#6CCFC0'), h = new Geo(), s = new Geo(), white: Paint = { fn: (q, n) => mix('#CCC3EA', '#FFFFFF', Math.min(1, Math.max(0, 0.45 + q.y * 0.9 + n.y * 0.3))) };
  // foot and bowl in one piece
  oval(h, [{ y: 0, w: 0.13, d: 0.18, z: -0.02 }, { y: 0.02, w: 0.142, d: 0.195, z: -0.02 }, { y: 0.09, w: 0.108, d: 0.165, z: -0.03 }, { y: 0.17, w: 0.115, d: 0.17, z: -0.01 }, { y: 0.26, w: 0.172, d: 0.215, z: 0.035 }, { y: 0.325, w: 0.19, d: 0.232, z: 0.045 }, { y: 0.35, w: 0.188, d: 0.23, z: 0.045 }], { c: white }, 40, 4);
  // the seat: a fat oval ring, with the water inside
  oval(s, [{ y: 0.345, z: 0.045, w: 0.13, d: 0.165 }, { y: 0.343, z: 0.045, w: 0.2, d: 0.242 }, { y: 0.362, z: 0.045, w: 0.212, d: 0.254 }, { y: 0.382, z: 0.045, w: 0.2, d: 0.242 }, { y: 0.386, z: 0.045, w: 0.166, d: 0.206 }, { y: 0.376, z: 0.045, w: 0.135, d: 0.172 }, { y: 0.35, z: 0.045, w: 0.126, d: 0.16 }], { c: G(WHITE, 0.08, 0) }, 44, 3);
  oval(h, [{ y: 0.31, z: 0.045, w: 0.08, d: 0.1 }, { y: 0.35, z: 0.045, w: 0.13, d: 0.168 }], { c: '#D9E6F6' }, 32, 1);
  h.disc(1, { at: [0, 0.352, 0.045], s: [0.128, 1, 0.164], c: '#E3EAF8' }, 32);
  h.disc(1, { at: [0, 0.354, 0.055], s: [0.094, 1, 0.12], c: '#8ED8F2' }, 32);
  egg(h, [-0.035, 0.355, 0.08], [0.026, 0.002, 0.014], WHITE, 10);
  // the tank with its lid and its button
  rbox(h, 0.42, 0.3, 0.16, { at: [0, 0.525, -0.255], c: white }, 0.05, 4);
  loft(h, [{ y: 0, w: 0.2, d: 0.2, r: 0.06, z: -0.2 }, { y: 0.03, w: 0.21, d: 0.21, r: 0.065, z: -0.205 }, { y: 0.2, w: 0.18, d: 0.2, r: 0.06, z: -0.215 }, { y: 0.32, w: 0.24, d: 0.21, r: 0.06, z: -0.21 }, { y: 0.4, w: 0.34, d: 0.16, r: 0.05, z: -0.245 }], { c: white }, 5, 'first');
  rbox(h, 0.462, 0.056, 0.2, { at: [0, 0.696, -0.255], c: { y: ['#DCD4F0', '#FFFFFF'] } }, 0.026, 4);
  h.cyl(0.044, 0.05, 0.022, { at: [0, 0.732, -0.25], c: metal(0.4) }, 20);
  egg(h, [0, 0.743, -0.25], [0.034, 0.013, 0.034], G('#FFD65C', 0.1, 0.25), 14);
  // the coloured lid, up
  const lid = new Geo();
  slab(lid, blob([[-0.12, 0], [0, -0.012], [0.12, 0], [0.18, 0.07], [0.19, 0.17], [0.13, 0.275], [0, 0.32], [-0.13, 0.275], [-0.19, 0.17], [-0.18, 0.07]], 48), 0.036, { c: G(c, 0.16, 0.14) }, 0.016, 2, 4);
  slab(lid, blob([[-0.09, 0.04], [0, 0.03], [0.09, 0.04], [0.132, 0.09], [0.14, 0.17], [0.095, 0.245], [0, 0.275], [-0.095, 0.245], [-0.14, 0.17], [-0.132, 0.09]], 40), 0.012, { at: [0, 0, 0.018], c: G(hi(c, 0.35), 0.06, 0.1) }, 0.005, 2, 2);
  s.merge(lid, { at: [0, 0.385, -0.142], rot: [-0.07, 0, 0] });
  for (const x of [-0.08, 0.08]) h.capsule(0.017, 0.04, { at: [x, 0.388, -0.142], rot: [0, 0, PI / 2], c: G(GOLD, 0.2, 0.3) }, 10);
  return turned(0.5, h, s);
}

function towel(p: Params): Model {
  const c = main(p, '#FFF3DC'), stripe = '#F2828E', h = new Geo(), s = new Geo(), Y = 0.68, W = 0.44, th = 0.05, r = 0.052;
  // the rail
  for (const k of [-1, 1]) {
    cord(h, [[k * 0.31, 0.03, 0], [k * 0.31, 0.3, 0], [k * 0.31, Y + 0.03, 0]], 0.024, { c: G(WOOD, 0.22, 0.25) }, 4, 12);
    cord(h, [[k * 0.31, 0.026, -0.17], [k * 0.31, 0.04, 0], [k * 0.31, 0.026, 0.17]], 0.027, { c: G(WOOD, 0.25, 0.12) }, 6, 12);
    egg(h, [k * 0.31, Y + 0.055, 0], 0.038, G(GOLD, 0.2, 0.3), 14);
  }
  cord(h, [[-0.3, Y, 0], [0, Y, 0], [0.3, Y, 0]], 0.022, { c: Gf(WOOD, q => 0.5 + (q.y - Y) / 0.044, 0.2, 0.25) }, 2, 12);
  cord(h, [[-0.3, 0.075, 0], [0, 0.075, 0], [0.3, 0.075, 0]], 0.017, { c: Gf(WOOD, q => 0.5 + (q.y - 0.075) / 0.04, 0.2, 0.25) }, 2, 10);
  // the towel hangs over it, longer in front, with soft waves
  const front = 0.47, back = 0.36, arc = PI * r, L = front + arc + back;
  const row = (d: number, e = 0): V3[] => {
    let y: number, z: number, ny: number, nz: number, hang = 0;
    if (d < front) { y = Y - (front - d); z = r; ny = 0; nz = 1; hang = (front - d) / front; }
    else if (d < front + arc) { const a = (d - front) / r; y = Y + Math.sin(a) * r; z = Math.cos(a) * r; ny = Math.sin(a); nz = Math.cos(a); }
    else { y = Y - (d - front - arc); z = -r; ny = 0; nz = -1; hang = (d - front - arc) / front; }
    const n = 22, side = (sg: number): V3[] => Array.from({ length: n + 1 }, (_, i) => {
      const u = sg > 0 ? 1 - (i / n) * 2 : -1 + (i / n) * 2, w = W * (1 + hang * 0.07) / 2 + e, wave = Math.cos(u * 7.5 + 0.6) * 0.027 * hang ** 0.8, k = (th / 2 + e) * Math.pow(Math.max(0, 1 - Math.abs(u) ** 9), 0.5);
      return [u * w, y + ny * k * sg, z + nz * (k * sg) + wave * (nz >= 0 ? 1 : -1) + nz * hang * 0.012];
    });
    return [...side(1), ...side(-1).slice(1, -1)];
  };
  const cut = (d0: number, d1: number, paint: Paint, n: number, e = 0): void => skin(s, Array.from({ length: n + 1 }, (_, i) => row(lerp(d0, d1, i / n), e)), { c: paint }, true, false);
  const T: Paint = { fn: (q, n) => lo(c, 0.2).lerp(hi(c, 0.5), Math.min(1, Math.max(0, 0.2 + q.y * 0.95 + n.x * 0.2))) }, S: Paint = { fn: (q, n) => lo(stripe, 0.12).lerp(hi(stripe, 0.1), Math.min(1, Math.max(0, q.y + n.x * 0.25))) };
  cut(0, 0.07, T, 2); cut(0.07, 0.125, S, 2, 0.004); cut(0.125, 0.16, T, 1); cut(0.16, 0.215, S, 2, 0.004); cut(0.215, L, T, 26);
  const e = row(0), m: V3 = [0, e[0]![1], r]; skin(s, [e.map(() => m), e], { c: lo(c, 0.2) }, true, false);
  // the fringe
  for (let i = 0; i < 13; i++) { const j = 1 + i * (20 / 12), a0 = e[Math.floor(j)]!, a1 = e[Math.floor(j) + 1]!, a: V3 = [0, 1, 2].map(q => lerp(a0[q]!, a1[q]!, j % 1)) as V3, x = a[0]; cord(s, [[x, a[1] + 0.012, a[2] - 0.022], [x, a[1] - 0.022, a[2] - 0.02], [x + (i % 2 ? 0.004 : -0.004), a[1] - 0.05, a[2] - 0.02]], 0.0125, { c: G(stripe, 0.12, 0.12) }, 3, 8); }
  return { hard: h, soft: s };
}

function tooth(p: Params): Model {
  const c = main(p, '#FFFFFF'), s = new Geo();
  // crown with two hills above, two round roots below
  const shape = blob([[-0.1, 0.018], [-0.055, 0.045], [-0.032, 0.115], [0, 0.158], [0.032, 0.115], [0.055, 0.045], [0.1, 0.018], [0.137, 0.07], [0.152, 0.17], [0.19, 0.265], [0.196, 0.355], [0.15, 0.425], [0.08, 0.425], [0, 0.392], [-0.08, 0.425], [-0.15, 0.425], [-0.196, 0.355], [-0.19, 0.265], [-0.152, 0.17], [-0.137, 0.07]], 90);
  pillow(s, shape, 0.25, { c: { fn: (q, n) => mix('#C3BCE8', c, Math.min(1, Math.max(0, 0.3 + q.y * 1.35 + n.y * 0.22))) } }, [0, 0.265], 1, 12, 0.62);
  // its shine
  egg(s, [-0.115, 0.335, 0.108], [0.024, 0.052, 0.012], '#CFEBFB', 14, [-0.1, -0.35, -0.25]);
  egg(s, [-0.132, 0.25, 0.101], [0.015, 0.017, 0.009], '#CFEBFB', 10, [0, -0.35, 0]);
  const spark = (x: number, y: number, r: number): void => { const pts: P2[] = []; for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + PI / 2, k = i % 2 ? r * 0.36 : r; pts.push([Math.cos(a) * k, Math.sin(a) * k]); } slab(s, poly(pts, r * 0.14), r * 0.5, { at: [x, y, 0.06], c: G('#FFD65C', 0.04, 0.3), glow: 0.4 }, r * 0.16, 3, 2); };
  spark(0.232, 0.43, 0.058); spark(0.272, 0.335, 0.032);
  return { soft: drop(s)[0] };
}

function bone(p: Params): Model {
  const c = main(p, '#FFF1D6'), s = new Geo(), L = 0.17;
  const paint: Paint = { fn: (q, n) => lo(c, 0.24).lerp(hi(c, 0.6), Math.min(1, Math.max(0, 0.45 + n.y * 0.4 + n.z * 0.12 + q.y * 0.2))) };
  s.taper([[-L - 0.042, 0, 0], [0, 0, 0], [L + 0.042, 0, 0]], t => 0.05 + 0.02 * Math.pow(Math.abs(t - 0.5) * 2, 3), { c: paint }, 24, 28, false);
  for (const x of [-1, 1]) egg(s, [x * (L + 0.042), 0, 0], [0.06, 0.07, 0.07], paint, 28);
  for (const x of [-1, 1]) for (const y of [-1, 1]) egg(s, [x * (L + 0.042), y * 0.066, 0], [0.084, 0.08, 0.076], paint, 32);
  gloss(s, [-0.24, 0.112, 0.045], [0.026, 0.012, 0.01], [-0.5, 0, 0.35]); gloss(s, [0.186, 0.114, 0.044], [0.02, 0.01, 0.008], [-0.5, 0, 0.1]);
  return { soft: stand([-0.12, 0, 0.5], s)[0] };
}

// ───────────────────────────── toys, school, kitchen ─────────────────────────────

/** Six colours that meet in the middle of its round edges. */
function cube(): Model {
  const h = new Geo(), H = 0.2, r = 0.062, steps: number[] = [];
  for (let i = 0; i <= 4; i++) steps.push(-H - 0 + (H - (H - r)) * (i / 4) * 0.999); // the round edge
  const line = [...steps, ...steps.map(x => -x).reverse()];
  const face = (n: V3, u: V3, v: V3, c: string): void => {
    const rows = line.map(b => line.map(a => {
      const q = [0, 1, 2].map(i => n[i]! * H + u[i]! * a + v[i]! * b), k = q.map(x => Math.max(-(H - r), Math.min(H - r, x))), d = q.map((x, i) => x - k[i]!), l = Math.hypot(...d) || 1;
      return [k[0]! + (d[0]! / l) * r, k[1]! + (d[1]! / l) * r, k[2]! + (d[2]! / l) * r] as V3;
    }));
    skin(h, rows, { c: n[1] ? hi(c, 0.12) : { fn: q => lo(c, 0.16).lerp(hi(c, 0.1), q.y / (H * 2) + 0.5) } }, false, true);
  };
  face([0, 0, 1], [1, 0, 0], [0, 1, 0], '#F2606A'); face([0, 0, -1], [-1, 0, 0], [0, 1, 0], '#FF9F45');
  face([1, 0, 0], [0, 0, -1], [0, 1, 0], '#4FA3EA'); face([-1, 0, 0], [0, 0, 1], [0, 1, 0], '#9B7BE0');
  face([0, 1, 0], [1, 0, 0], [0, 0, -1], '#FFD23F'); face([0, -1, 0], [1, 0, 0], [0, 0, 1], '#5CC97E');
  return { hard: stand([0, -0.7, 0], h)[0] };
}

function pen(p: Params): Model {
  const c = main(p, '#4C7BE0'), h = new Geo();
  // the button, the barrel with its clip, the soft grip and the long metal tip
  h.turned([[0, 0], [0.02, 0], [0.025, 0.01], [0.025, 0.05]], { c: G(GOLD, 0.16, 0.3) }, 18, 3);
  h.turned([[0.028, 0.036], [0.042, 0.04], [0.047, 0.054], [0.048, 0.2], [0.048, 0.33]], { c: { y: [lo(c, 0.2), hi(c, 0.06)] } }, 28, 4);
  h.turned([[0.048, 0.246], [0.0535, 0.25], [0.0535, 0.27], [0.048, 0.274]], { c: G(GOLD, 0.16, 0.3) }, 28, 3);
  h.turned([[0.048, 0.33], [0.053, 0.334], [0.051, 0.38], [0.046, 0.43], [0.042, 0.44]], { c: G('#8FD6E8', 0.2, 0.2) }, 28, 4);
  for (const y of [0.352, 0.378, 0.404]) h.ring(0.0525 - (y - 0.352) * 0.07, 0.005, { at: [0, y, 0], c: lo('#8FD6E8', 0.24) }, 26, 6);
  h.turned([[0.043, 0.436], [0.041, 0.446], [0.027, 0.495], [0.013, 0.535], [0.0085, 0.545], [0.0075, 0.572]], { c: { y: ['#A79BCB', '#F1EDFB'] } }, 24, 4);
  egg(h, [0, 0.574, 0], [0.0095, 0.011, 0.0095], lo(c, 0.35), 10);
  // the clip stands off the barrel
  const k = new Geo();
  cord(k, [[0, 0.062, 0.044], [0, 0.066, 0.07], [0, 0.1, 0.078], [0, 0.2, 0.074], [0, 0.262, 0.064]], t => 0.013 + 0.003 * t, { c: G(GOLD, 0.12, 0.4) }, 14, 10);
  egg(k, [0, 0.268, 0.064], 0.0185, G(GOLD, 0.1, 0.4), 12);
  h.merge(k, { rot: [0, 0.75, 0] });
  gloss(h, [-0.026, 0.16, 0.0405], [0.006, 0.045, 0.004], [0, -0.6, 0]);
  return { hard: grip([0, 0, 0.16], h)[0] };
}

/** One crayon in its paper: a label, two dark bands and the waxy point. */
function crayon(p: Params): Model {
  const c = main(p, '#F2706B'), h = new Geo(), R = 0.056, y0 = 0.045, y1 = 0.36;
  h.turned([[0, 0], [0.042, 0], [0.049, 0.008], [0.05, 0.06]], { c: G(c, 0.2, 0.05) }, 30, 4);
  h.turned([[0.05, y0], [R, y0 + 0.004], [R, y1 - 0.004], [0.05, y1]], { c: { y: [hi(c, 0.16), hi(c, 0.34)] } }, 30, 4);
  for (const y of [y0 + 0.026, y1 - 0.026]) h.turned([[R - 0.002, y - 0.009], [R + 0.0024, y - 0.006], [R + 0.0024, y + 0.006], [R - 0.002, y + 0.009]], { c: lo(c, 0.42) }, 30, 2);
  // the label on two sides, with a star
  for (const a of [0, PI]) { egg(h, [Math.sin(a) * (R - 0.004), (y0 + y1) / 2, Math.cos(a) * (R - 0.004)], [0.034, 0.082, 0.0095], '#FFF8EA', 22); h.star(0.021, 0.006, { at: [Math.sin(a) * (R + 0.0035), (y0 + y1) / 2, Math.cos(a) * (R + 0.0035)], rot: [0, a, 0], c }); }
  h.turned([[0.05, y1 - 0.004], [0.05, y1 + 0.022], [0.045, y1 + 0.034], [0.031, y1 + 0.075], [0.021, y1 + 0.104], [0.016, y1 + 0.113], [0, y1 + 0.116]], { c: { y: [lo(c, 0.12), hi(c, 0.1)] } }, 30, 4);
  return { hard: grip([0, 0, 0.14], h)[0] };
}

/** A magnifying glass: a wooden handle, a golden hoop and the clear glass with its shine. */
function magnifier(p: Params): Model {
  const c = main(p, '#C98B5A'), h = new Geo(), s = new Geo(), Y = 0.36, R = 0.135;
  h.turned([[0, 0], [0.022, 0], [0.031, 0.01], [0.033, 0.05], [0.026, 0.11], [0.0255, 0.15], [0.022, 0.158]], { c: G(c, 0.26, 0.1) }, 26, 4);
  h.turned([[0.0235, 0.152], [0.0285, 0.157], [0.0285, 0.176], [0.02, 0.182], [0.0165, 0.215], [0.02, 0.232]], { c: G(GOLD, 0.16, 0.3) }, 24, 3);
  h.ring(R, 0.0185, { at: [0, Y, 0], rot: [PI / 2, 0, 0], c: Gf(GOLD, q => 0.5 + q.y / 0.32, 0.14, 0.32) }, 44, 12);
  s.cyl(R, R, 0.012, { at: [0, Y, 0], rot: [PI / 2, 0, 0], c: { y: ['#BDE9FA', '#EAFAFF'] } }, 40);
  gloss(s, [-0.045, Y + 0.05, 0.0085], [0.016, 0.052, 0.003], [0, 0, -0.75]); gloss(s, [-0.012, Y + 0.078, 0.0085], [0.008, 0.02, 0.003], [0, 0, -0.85]);
  return { hard: h, soft: s, thumb: { yaw: 0.3 } };
}

function pot(p: Params): Model {
  const c = main(p, '#F0655F'), h = new Geo(), s = new Geo(), R = 0.25, H = 0.27;
  h.turned([[0, 0], [R - 0.05, 0], [R - 0.012, 0.012], [R, 0.05], [R, 0.16], [R, H - 0.01]], { c: G(c, 0.26, 0.1) }, 44, 4);
  h.turned([[R - 0.004, H - 0.022], [R + 0.018, H - 0.02], [R + 0.022, H - 0.004], [R + 0.008, H + 0.01], [R - 0.022, H + 0.004], [R - 0.028, H - 0.03], [R - 0.03, H - 0.08]], { c: G('#FFF1DC', 0.1, 0.4) }, 44, 4);
  // the soup, with something good in it
  s.disc(R - 0.024, { at: [0, H - 0.045, 0], c: '#FFB455' }, 36);
  for (const [x, z, cc] of [[-0.12, 0.09, '#FF8A3D'], [-0.02, 0.13, LEAF], [-0.16, -0.03, LEAF], [0.09, 0.14, '#FF8A3D'], [-0.07, 0.02, '#FFE27A']] as const) egg(s, [x, H - 0.042, z], [0.034, 0.018, 0.034], G(cc, 0.05, 0.2), 12);
  // two handles
  for (const k of [-1, 1]) {
    cord(h, [[k * (R - 0.01), 0.2, -0.075], [k * (R + 0.07), 0.212, -0.07], [k * (R + 0.095), 0.215, 0], [k * (R + 0.07), 0.212, 0.07], [k * (R - 0.01), 0.2, 0.075]], 0.023, { c: Gf(INK, q => (q.y - 0.18) / 0.06, 0, 0.32) }, 16, 12);
  }
  // the lid, half on
  const l = new Geo();
  l.turned([[R - 0.03, -0.006], [R + 0.012, -0.004], [R + 0.02, 0.01], [R + 0.004, 0.022], [R * 0.8, 0.05], [R * 0.45, 0.083], [0, 0.094]], { c: G(c, 0.14, 0.22) }, 44, 4);
  l.turned([[R - 0.02, -0.005], [R * 0.5, 0.03], [0, 0.045]], { c: { y: [lo(c, 0.42), lo(c, 0.3)] } }, 32, 2);
  l.disc(R, { at: [0, 0.0, 0], rot: [PI, 0, 0], c: lo(c, 0.32) }, 32);
  l.cyl(0.024, 0.03, 0.04, { at: [0, 0.105, 0], c: metal(0.4) }, 14);
  egg(l, [0, 0.142, 0], [0.05, 0.032, 0.05], Gf(INK, q => q.y * 0.5 + 0.5, 0, 0.32), 18);
  h.merge(l, { at: [0.1, H + 0.062, -0.075], rot: [0.2, 0, 0.2] });
  gloss(h, [-0.13, 0.19, 0.216], [0.012, 0.045, 0.006], [0, -0.54, 0]);
  gloss(h, [-0.13, 0.115, 0.216], [0.011, 0.012, 0.006], [0, -0.54, 0]);
  return { hard: h, soft: s };
}

function map(p: Params): Model {
  const c = main(p, '#FFEFC9'), h = new Geo(), W = 0.6, H = 0.42, N = 4, pw = W / N, dz = 0.05;
  // folds: the paper goes to the front and to the back, panel by panel
  const zAt = (x: number): number => { const u = (x + W / 2) / pw, i = Math.floor(u), f = u - i; return (i % 2 ? 1 - f : f) * dz; };
  /** A drawing laid on the folded paper: cut at the folds, so it bends with it. */
  const ink = (pts: P2[], up: number, paint: Paint): void => {
    for (let i = 0; i < N; i++) {
      let q = pts;
      for (const [x, k] of [[-W / 2 + i * pw, 1], [-W / 2 + (i + 1) * pw, -1]] as const) {
        const out: P2[] = [];
        q.forEach((a, j) => { const b = q[(j + 1) % q.length]!, da = (a[0] - x) * k, db = (b[0] - x) * k; if (da >= 0) out.push(a); if (da * db < 0) { const t = da / (da - db); out.push([x, lerp(a[1], b[1], t)]); } });
        q = out;
      }
      if (q.length < 3) continue;
      const v = q.map(a => new THREE.Vector2(...a)); if (THREE.ShapeUtils.isClockWise(v)) v.reverse();
      const sl = (i % 2 ? -dz : dz) / pw, g = new THREE.BufferGeometry(), z0 = i % 2 ? dz : 0, x0 = -W / 2 + i * pw;
      g.setAttribute('position', new THREE.Float32BufferAttribute(v.flatMap(a => [a.x, a.y, z0 + (a.x - x0) * sl + up]), 3));
      g.setIndex(THREE.ShapeUtils.triangulateShape(v, []).flat()); g.computeVertexNormals();
      h.add(g, { c: paint });
    }
  };
  // the sheet itself, thick, of old paper
  for (let i = 0; i < N; i++) {
    const g = new Geo(), a = Math.atan2(dz, pw) * (i % 2 ? 1 : -1);
    rbox(g, Math.hypot(pw, dz) + 0.006, H, 0.016, { c: { y: [lo(c, 0.14 + (i % 2) * 0.05), hi(c, 0.2 - (i % 2) * 0.1)] } }, 0.007, 2);
    h.merge(g, { at: [-W / 2 + (i + 0.5) * pw, 0, dz / 2], rot: [0, a, 0] });
  }
  const rect = (w: number, hh: number): P2[] => rr(w, hh, 0.02).getPoints(3).map(q => [q.x, q.y]);
  const pan = (a: string, k = 0.12): Paint => ({ fn: q => { const i = Math.floor((q.x + W / 2) / pw - 1e-4); return i % 2 ? lo(a, k) : hi(a, 0.08); } });
  // (each panel has one light of its own: colour by its middle)
  const lay = (pts: P2[], up: number, a: string): void => ink(pts, up, pan(a, 0.05));
  lay(rect(W - 0.05, H - 0.05), 0.0095, '#6CC3E8');
  // the island: sand, grass, two hills
  const isle: P2[] = blob([[-0.2, 0.02], [-0.17, 0.115], [-0.07, 0.135], [0.02, 0.1], [0.12, 0.13], [0.21, 0.08], [0.215, -0.03], [0.13, -0.095], [0.03, -0.085], [-0.06, -0.135], [-0.17, -0.1]], 60).getPoints().map(q => [q.x, q.y]);
  lay(isle.map(q => [q[0] * 1.09, q[1] * 1.13]), 0.0115, '#D3F3F8');
  lay(isle, 0.0135, '#FFE09A');
  lay(isle.map(q => [q[0] * 0.8, q[1] * 0.74 + 0.004]), 0.0155, '#7FD08A');
  // a dashed path to the cross
  const way = new THREE.CatmullRomCurve3([[-0.165, -0.07, 0], [-0.1, -0.02, 0], [-0.075, 0.055, 0], [-0.005, 0.06, 0], [0.03, 0.0, 0], [0.085, -0.02, 0]].map(q => new THREE.Vector3(...q as V3)));
  for (let i = 0; i < 7; i++) {
    const a = way.getPointAt((i + 0.1) / 7), b = way.getPointAt((i + 0.68) / 7), d = b.clone().sub(a).normalize().multiplyScalar(0.0095), n = new THREE.Vector3(-d.y, d.x, 0);
    lay(poly([[a.x + n.x, a.y + n.y], [a.x - n.x, a.y - n.y], [b.x - n.x, b.y - n.y], [b.x + n.x, b.y + n.y]], 0.006).getPoints(3).map(q => [q.x, q.y]), 0.0185, '#FFFDF4');
  }
  for (const k of [-1, 1]) { const g = new Geo(); rbox(g, 0.125, 0.032, 0.014, { c: G('#EF4F5C', 0.06, 0.1) }, 0.0065, 2); h.merge(g, { at: [0.135, 0.022, zAt(0.135) + 0.02], rot: [0, -Math.atan2(dz, pw) * (Math.floor((0.135 + W / 2) / pw) % 2 ? -1 : 1), k * 0.78] }); }
  // small waves
  for (const [x, y] of [[-0.235, 0.155], [0.225, 0.155], [0.235, -0.135], [0.02, -0.155], [-0.24, -0.15]] as const) for (const k of [-1, 1]) lay(blob([[x + k * 0.014 - 0.014, y + 0.001], [x + k * 0.014, y + 0.012], [x + k * 0.014 + 0.014, y + 0.001], [x + k * 0.014, y + 0.0045]], 16).getPoints().map(q => [q.x, q.y]), 0.0125, '#FFFFFF');
  // (the fist holds it a little to one side, so that the map does not cover a face)
  const m = grip([-0.12, 0, 0.05], h)[0]!;
  for (let i = 0; i < m.pos.length; i += 3) m.pos[i]! -= 0.1;
  return { hard: m };
}

function web(p: Params): Model {
  const c = main(p, '#E4E0F6'), h = new Geo(), s = new Geo(), C: P2 = [0.01, 0.44], silk: Paint = { y: [mix(c, '#A79FD6', 0.25), WHITE] };
  // two twigs that open like a Y, each on its little mound of grass
  const L: V3[] = [[-0.36, 0.036, 0], [-0.4, 0.22, 0], [-0.41, 0.45, 0], [-0.37, 0.68, 0], [-0.4, 0.88, 0]], R: V3[] = [[0.38, 0.036, 0], [0.4, 0.2, 0], [0.38, 0.45, 0], [0.41, 0.66, 0], [0.38, 0.86, 0]];
  for (const [t, k] of [[L, -1], [R, 1]] as const) {
    h.taper(t, q => 0.036 - q * 0.017, { c: G('#A9764F', 0.25, 0.2) }, 14, 10);
    oval(s, [{ y: 0, w: 0.118, d: 0.098 }, { y: 0.014, w: 0.12, d: 0.1 }, { y: 0.04, w: 0.085, d: 0.072 }, { y: 0.056, w: 0.01, d: 0.01 }].map(l => ({ ...l, x: t[0]![0] })), { c: G(LEAF, 0.22, 0.2) }, 20, 2);
    const leaf = (at: V3, a: number, r: number): void => { const g = new Geo(); pillow(g, blob([[0, 0], [r * 0.4, r * 0.34], [r, 0], [r * 0.4, -r * 0.34]], 24), r * 0.22, { c: G(LEAF, 0.18, 0.24) }, [r * 0.45, 0], 1, 4); s.merge(g, { at, rot: [0, 0, a] }); };
    leaf([t[3]![0], 0.7, 0], k > 0 ? 0.35 : PI - 0.35, 0.115); leaf([t[1]![0], 0.24, 0], k > 0 ? 0.6 : PI - 0.6, 0.1);
    const tip: V3 = [t[4]![0] - k * 0.16, 0.95, 0];
    h.taper([[t[3]![0], 0.68, 0], [t[3]![0] - k * 0.05, 0.84, 0], tip], q => 0.021 - q * 0.007, { c: G('#A9764F', 0.1, 0.25) }, 8, 8);
    leaf([tip[0], tip[1] - 0.01, 0], k > 0 ? PI - 0.5 : 0.5, 0.1);
  }
  // spokes to the twigs, and threads that hang from spoke to spoke
  const ends: P2[] = [[-0.395, 0.45], [-0.375, 0.68], [-0.235, 0.915], [0, 0.86], [0.235, 0.915], [0.395, 0.64], [0.385, 0.42], [0.39, 0.16], [0.18, 0.1], [-0.02, 0.07], [-0.2, 0.095], [-0.385, 0.18]];
  const bridge = (a: P2, b: P2, sag: number, r: number): void => cord(h, [[a[0], a[1], 0], [(a[0] + b[0]) / 2 + (C[0] - (a[0] + b[0]) / 2) * sag, (a[1] + b[1]) / 2 + (C[1] - (a[1] + b[1]) / 2) * sag, 0], [b[0], b[1], 0]], r, { c: silk }, 3, 5);
  bridge(ends[2]!, ends[4]!, 0.12, 0.011); bridge(ends[11]!, ends[7]!, 0.24, 0.011);
  const n = ends.length, top = C[1] + (0.915 - C[1]) * 0.88;
  ends[3] = [0, top]; ends[8] = [0.18, 0.206]; ends[9] = [0, 0.238]; ends[10] = [-0.18, 0.214];
  for (const e of ends) cord(h, [[C[0], C[1], 0], [e[0], e[1], 0]], 0.0098, { c: silk }, 1, 6);
  const at = (i: number, k: number): P2 => { const e = ends[(i + n) % n]!; return [C[0] + (e[0] - C[0]) * k, C[1] + (e[1] - C[1]) * k]; };
  const K = [0.2, 0.4, 0.61, 0.83];
  K.forEach((k, j) => { for (let i = 0; i < n; i++) bridge(at(i, k), at(i + 1, k), 0.12, j ? 0.0092 : 0.0075); });
  egg(h, [C[0], C[1], 0], [0.017, 0.017, 0.012], WHITE, 10);
  // drops of dew where the threads meet
  for (const [i, j, r] of [[0, 2, 0.021], [1, 3, 0.017], [2, 2, 0.02], [3, 3, 0.016], [4, 3, 0.022], [5, 1, 0.016], [6, 3, 0.02], [7, 2, 0.022], [8, 3, 0.018], [10, 3, 0.022], [11, 2, 0.017], [9, 1, 0.015], [2, 0, 0.013]] as const) {
    const q = at(i, K[j]!); egg(s, [q[0], q[1] - r * 0.4, 0.006], [r, r * 1.12, r], { y: ['#6FC3EE', '#D6F2FF'] }, 12); egg(s, [q[0] - r * 0.3, q[1] + r * 0.05, r * 0.85], [r * 0.3, r * 0.3, r * 0.2], { y: [WHITE, WHITE] }, 7);
  }
  return { hard: h, soft: s };
}

// ───────────────────────────── far away ─────────────────────────────

/** Round window on a side that looks to `k` along x. */
function porthole(g: Geo, at: V3, r: number, k: number, big = false): void {
  g.cyl(r * 1.36, r * 1.36, 0.03, { at, rot: [0, 0, PI / 2], c: GOLD }, big ? 18 : 14);
  g.cyl(r, r, 0.044, { at: [at[0] + k * 0.001, at[1], at[2]], rot: [0, 0, PI / 2], c: { fn: q => mix('#6FBCE8', '#D9F4FF', 0.5 + q.x / r / 2) } }, big ? 14 : 12);
}

/** An ocean ship that sails to +z. */
function ship(p: Params): Model {
  const c = main(p, '#EF5F63'), h = new Geo(), s = new Geo(), L = 1.12, T = 24;
  const half = (t: number): number => 0.36 * Math.pow(Math.max(0, Math.min(1, t < 0.5 ? 0.62 + t * 1.6 : 1 - ((t - 0.5) / 0.5) ** 2.6)), 0.55), top = (t: number): number => 0.52 + 0.17 * Math.pow(Math.max(0, (t - 0.45) / 0.55), 2) + 0.05 * Math.pow(Math.max(0, (0.3 - t) / 0.3), 2);
  // the hull in three clean colours: red in the water, a cream line, blue above
  const P = (t: number, k: number, sg: number, out = 0): V3 => { const rake = 0.8 + 0.2 * k, z = t < 0.5 ? -L + t * 2 * L + (1 - k) * 0.1 * (1 - t * 2) : -L + t * 2 * L - (1 - k) * 0.26 * ((t - 0.5) * 2); return [sg * (half(t) * (0.55 + 0.45 * Math.pow(k, 0.5)) * rake + out), k * top(t), z]; };
  const strip = (k0: number, k1: number, n: number, paint: Paint, out = 0): void => {
    const rows = Array.from({ length: n + 1 }, (_, i) => { const k = lerp(k0, k1, i / n), r: V3[] = []; for (let j = 0; j <= T; j++) r.push(P(j / T, k, 1, out)); for (let j = T; j >= 0; j--) r.push(P(j / T, k, -1, out)); return r; });
    skin(h, rows, { c: paint }, true, false);
  };
  strip(0, 0.36, 5, { y: [lo(c, 0.26), hi(c, 0.02)] }); strip(0.36, 0.43, 1, CREAM); strip(0.43, 0.9, 4, { y: ['#3F78BE', '#6BA8E5'] }); strip(0.9, 1, 1, CREAM);
  // the floor of the deck, and its rail
  const deck: V3[][] = Array.from({ length: T + 1 }, (_, j) => { const a = P(j / T, 1, -1), b = P(j / T, 1, 1); return [[a[0], a[1] - 0.02, a[2]], [b[0], b[1] - 0.02, b[2]]] as V3[]; });
  skin(h, deck, { c: '#EBC595' }, false, false);
  const rim: V3[] = []; for (let j = 0; j <= 16; j++) rim.push(P(j / 16, 1, 1)); for (let j = 16; j >= 0; j--) rim.push(P(j / 16, 1, -1));
  h.tube(rim, 0.022, { c: WHITE }, 48, 6, true);
  // portholes along the hull
  for (const k of [-1, 1]) for (const t of [0.12, 0.24, 0.36, 0.48, 0.6, 0.71]) { const q = P(t, 0.67, k); porthole(h, [q[0] + k * 0.002, q[1], q[2]], 0.046, k, true); }
  // three white decks, each one smaller, with round windows
  const tier = (y: number, hh: number, w: number, z0: number, z1: number, n: number): void => {
    const g = new Geo(); rbox(g, w, hh, z1 - z0, { c: { y: ['#DDD6F1', '#FFFFFF'] } }, 0.06, 4); h.merge(g, { at: [0, y + hh / 2, (z0 + z1) / 2] });
    rbox(h, w + 0.05, 0.034, z1 - z0 + 0.05, { at: [0, y + hh, (z0 + z1) / 2], c: G('#FFFFFF', 0.06, 0) }, 0.016, 2);
    for (let i = 0; i < n; i++) for (const k of [-1, 1]) porthole(h, [k * w / 2, y + hh * 0.5, lerp(z0 + 0.11, z1 - 0.11, n > 1 ? i / (n - 1) : 0.5)], 0.04, k);
  };
  tier(0.5, 0.2, 0.52, -0.84, 0.56, 6); tier(0.7, 0.18, 0.44, -0.66, 0.42, 5); tier(0.88, 0.17, 0.36, -0.02, 0.3, 1);
  // the bridge looks ahead
  for (const x of [-0.095, 0, 0.095]) rbox(h, 0.076, 0.082, 0.03, { at: [x, 0.968, 0.297], c: { y: ['#7CC4EC', '#D9F4FF'] } }, 0.014, 2);
  for (const x of [-0.13, 0, 0.13]) { h.cyl(0.05, 0.05, 0.03, { at: [x, 0.79, 0.42], rot: [PI / 2, 0, 0], c: GOLD }, 14); h.cyl(0.037, 0.037, 0.044, { at: [x, 0.79, 0.42], rot: [PI / 2, 0, 0], c: GLASS }, 14); }
  // two funnels and their puffs
  for (const [z, k] of [[-0.18, 1], [-0.5, 0.92]] as const) {
    const g = new Geo();
    g.cyl(0.098, 0.108, 0.18, { at: [0, 0.09, 0], c: G(c, 0.2, 0.04) }, 24, true); g.cyl(0.096, 0.098, 0.075, { at: [0, 0.216, 0], c: CREAM }, 24, true); g.cyl(0.094, 0.096, 0.075, { at: [0, 0.29, 0], c: G('#4C7FC4', 0.05, 0.05) }, 24, true);
    g.ring(0.09, 0.015, { at: [0, 0.327, 0], c: G('#4C7FC4', 0, 0.2) }, 24, 7); g.disc(0.085, { at: [0, 0.322, 0], c: lo('#4C7FC4', 0.4) }, 20);
    h.merge(g, { at: [0, 0.875, z], s: [k, k, k * 1.15], rot: [-0.13, 0, 0] });
    for (const [dy, dz, r] of [[0.43, -0.09, 0.075], [0.52, -0.19, 0.1], [0.6, -0.33, 0.082]] as const) s.ball(r * k, { at: [0, 0.875 + dy * k, z + dz], c: { y: ['#D5CCF0', '#FFFFFF'] } }, 12);
  }
  // a flag behind, a mast ahead, an anchor's eye
  cord(h, [[0, 0.56, -1.04], [0, 0.86, -1.1]], 0.013, { c: G(GOLD, 0.1, 0.2) }, 1, 7);
  slab(h, blob([[0, 0], [0.09, 0.02], [0.18, 0], [0.18, -0.12], [0.09, -0.1], [0, -0.12]], 28), 0.02, { at: [0, 0.855, -1.1], rot: [0, PI / 2, 0], c: G('#FFD65C', 0.1, 0.2) }, 0.008, 3, 2);
  cord(h, [[0, 0.62, 0.72], [0, 0.94, 0.7]], 0.015, { c: G(CREAM, 0.15, 0.2) }, 1, 8); egg(h, [0, 0.95, 0.7], 0.028, G(GOLD, 0.1, 0.3), 10);
  return { hard: h, soft: s, radius: 0.9 };
}

/** It looks to +z, its tail behind. */
function helicopter(p: Params): Model {
  const c = main(p, '#FFC83D'), h = new Geo(), Y = 0.44, acc = '#EF6F6C';
  // the tail first, then the round cabin over it
  h.taper([[0, Y + 0.05, -0.15], [0, Y + 0.09, -0.45], [0, Y + 0.12, -0.86]], t => 0.135 - 0.085 * Math.pow(t, 0.7), { c: { fn: (_q, n) => lo(c, 0.18).lerp(hi(c, 0.12), 0.5 + n.y * 0.5) } }, 12, 16);
  h.ring(0.07, 0.02, { at: [0, Y + 0.105, -0.66], rot: [PI / 2 - 0.08, 0, 0], c: acc }, 20, 8);
  egg(h, [0, Y, 0.06], [0.285, 0.275, 0.35], { fn: (_q, n) => lo(c, 0.24).lerp(hi(c, 0.14), 0.5 + n.y * 0.5) }, 32);
  // the great window: a second skin over the nose, with a frame between
  const pane = (a0: number, a1: number, out: number, paint: Paint, b0: number, b1: number): void => {
    const rows: V3[][] = [];
    for (let i = 0; i <= 10; i++) { const e = lerp(b0, b1, i / 10); rows.push(Array.from({ length: 21 }, (_, j) => { const a = lerp(a0, a1, j / 20); return [Math.sin(a) * Math.cos(e) * (0.285 + out), Y + Math.sin(e) * (0.275 + out), 0.06 + Math.cos(a) * Math.cos(e) * (0.35 + out)] as V3; })); }
    skin(h, rows, { c: paint }, false, true);
  };
  const sky: Paint = { y: ['#7CC8EE', '#DDF5FF'] };
  pane(-1.28, 1.28, 0.006, WHITE, -0.3, 0.98); pane(-1.2, -0.05, 0.012, sky, -0.23, 0.9); pane(0.05, 1.2, 0.012, sky, -0.23, 0.9);
  for (const [a, e, w] of [[-0.75, 0.52, 0.06], [-0.92, 0.36, 0.03]] as const) egg(h, [Math.sin(a) * Math.cos(e) * 0.3, Y + Math.sin(e) * 0.289, 0.06 + Math.cos(a) * Math.cos(e) * 0.364], [0.014, w, 0.006], WHITE, 10, [-0.5, a, 0.35]);
  egg(h, [0, Y - 0.14, 0.385], [0.042, 0.036, 0.02], G('#FFF3B0', 0.06, 0.3), 14);
  // a door window on each side and a belt
  for (const k of [-1, 1]) { h.cyl(0.078, 0.078, 0.03, { at: [k * 0.262, Y + 0.05, -0.05], rot: [0, 0, PI / 2 + k * 0.14], c: WHITE }, 22); h.cyl(0.058, 0.058, 0.038, { at: [k * 0.262, Y + 0.05, -0.05], rot: [0, 0, PI / 2 + k * 0.14], c: GLASS }, 22); }
  // its rotor
  h.cyl(0.075, 0.105, 0.07, { at: [0, Y + 0.285, 0.02], c: G(acc, 0.16, 0.12) }, 20); h.cyl(0.026, 0.026, 0.1, { at: [0, Y + 0.35, 0.02], c: metal(0.5) }, 12);
  for (let i = 0; i < 4; i++) { const g = new Geo(); slab(g, poly([[0.03, -0.026], [0.3, -0.05], [0.7, -0.054], [0.7, 0.054], [0.3, 0.05], [0.03, 0.026]], [0.01, 0.05, 0.05, 0.05, 0.05, 0.01]), 0.026, { rot: [-PI / 2, 0, 0], c: G('#8E84C9', 0.05, 0.25) }, 0.011, 4, 2); slab(g, poly([[0.6, -0.053], [0.704, -0.056], [0.704, 0.056], [0.6, 0.053]], [0.004, 0.05, 0.05, 0.004]), 0.031, { rot: [-PI / 2, 0, 0], c: '#FFF1D2' }, 0.011, 4, 2); h.merge(g, { at: [0, Y + 0.405, 0.02], rot: [0, 0.42 + (i / 4) * TAU, 0] }); }
  egg(h, [0, Y + 0.415, 0.02], [0.062, 0.042, 0.062], G(acc, 0.14, 0.25), 16);
  // fin and small rotor of the tail
  slab(h, poly([[-0.08, 0], [0.09, 0], [0.0, 0.24], [-0.1, 0.24]], 0.035), 0.05, { at: [0, Y + 0.13, -0.84], rot: [0, -PI / 2, 0], c: G(acc, 0.12, 0.14) }, 0.02, 5, 3);
  slab(h, poly([[-0.2, -0.045], [0.2, -0.045], [0.2, 0.045], [-0.2, 0.045]], 0.04), 0.034, { at: [0, Y + 0.12, -0.74], rot: [PI / 2, 0, 0], c: acc }, 0.014, 4, 2);
  const small = new Geo();
  for (let i = 0; i < 3; i++) { const g = new Geo(); slab(g, poly([[-0.014, 0], [0.014, 0], [0.034, 0.155], [-0.034, 0.155]], 0.018), 0.018, { c: hi('#8E84C9', 0.1) }, 0.007, 4, 2); small.merge(g, { rot: [0, 0, (i / 3) * TAU + 0.3] }); }
  h.merge(small, { at: [0.062, Y + 0.25, -0.87], rot: [0, PI / 2, 0] });
  egg(h, [0.07, Y + 0.25, -0.87], [0.02, 0.028, 0.028], GOLD, 10);
  // skids
  for (const k of [-1, 1]) {
    cord(h, [[k * 0.24, 0.028, -0.3], [k * 0.24, 0.026, 0], [k * 0.24, 0.026, 0.3], [k * 0.24, 0.06, 0.4], [k * 0.24, 0.115, 0.44]], 0.026, { c: G('#8E84C9', 0.1, 0.25) }, 16, 10);
    for (const z of [-0.12, 0.2]) cord(h, [[k * 0.14, Y - 0.2, z], [k * 0.21, 0.12, z], [k * 0.24, 0.035, z]], 0.018, { c: G('#8E84C9', 0.1, 0.25) }, 5, 8);
  }
  // (its middle, tail and all, on the origin)
  for (let i = 2; i < h.pos.length; i += 3) h.pos[i]! += 0.17;
  return { hard: h, radius: 0.5 };
}

function rocket(p: Params): Model {
  const c = main(p, '#EF5A5F'), h = new Geo(), s = new Geo(), Y = 0.24;
  // body: red foot, white middle, red nose
  const pr: P2[] = [[0.125, 0], [0.165, 0.1], [0.195, 0.24], [0.205, 0.38], [0.19, 0.55], [0.145, 0.7], [0.08, 0.81], [0, 0.865]], cv = new THREE.SplineCurve(pr.map(q => new THREE.Vector2(...q))).getPoints(84);
  const R = (y: number): number => cv.reduce((a, b) => (Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a)).x;
  const part = (y0: number, y1: number, paint: Paint, out = 0): void => { const q = Array.from({ length: 9 }, (_, i) => { const y = lerp(y0, y1, i / 8); return [y1 > 0.86 && i === 8 ? 0 : R(y) + out, y + Y] as P2; }); h.lathe(q, { c: paint }, 36); };
  part(0, 0.13, { y: [lo(c, 0.24), c] }); part(0.13, 0.6, { y: ['#DAD2F0', '#FFFFFF'] }); part(0.6, 0.865, { y: [c, hi(c, 0.22)] });
  for (const y of [0.13, 0.6]) h.ring(R(y) + 0.002, 0.014, { at: [0, Y + y, 0], c: G(GOLD, 0.16, 0.25) }, 36, 8);
  egg(h, [0, Y + 0.875, 0], 0.026, G(GOLD, 0.1, 0.3), 12);
  h.turned([[0, -0.028], [0.09, -0.03], [0.108, -0.018], [0.1, 0.004], [0, 0.006]], { at: [0, Y, 0], c: metal(0.6) }, 26, 3);
  // three fins: two that we see to the sides, one behind
  for (const a of [PI / 2 - 0.35, -PI / 2 + 0.35, PI]) {
    const f = new Geo();
    slab(f, blob([[0.0, 0.3], [0.09, 0.23], [0.17, 0.1], [0.185, -0.06], [0.155, -0.09], [0.11, -0.035], [0.05, 0.02], [0, 0.03]], 30), 0.058, { at: [0.12, 0, 0], c: G(c, 0.22, 0.14) }, 0.026, 2, 4);
    h.merge(f, { at: [0, Y + 0.0, 0], rot: [0, a - PI / 2, 0] });
  }
  // the round window
  const zw = R(0.4), w = new Geo();
  w.cyl(0.104, 0.112, 0.05, { rot: [PI / 2, 0, 0], c: Gf(GOLD, q => 0.5 - q.z / 0.22, 0.14, 0.3) }, 32);
  egg(w, [0, 0, 0.02], [0.08, 0.08, 0.026], { y: ['#5FB4E6', '#C9EEFF'] }, 24);
  gloss(w, [-0.03, 0.034, 0.041], [0.021, 0.011, 0.005], [0, 0, 0.7]);
  h.merge(w, { at: [0, Y + 0.4, zw - 0.008], rot: [0.02, 0, 0] });
  // the flame, soft and round, over two puffs of smoke
  const flame = (r: number, l: number, z: number, a: string, b: string): void => { s.turned([[0.0, Y - 0.02 - l], [r * 0.36, Y - 0.02 - l * 0.84], [r, Y - 0.02 - l * 0.4], [r * 0.86, Y - 0.02 - l * 0.12], [r * 0.6, Y - 0.02]], { at: [0, 0, z], c: { y: [a, b] }, glow: 0.5 }, 22, 4); };
  flame(0.105, 0.218, 0, '#FF7A3D', '#FFA63D'); flame(0.066, 0.16, 0.06, '#FFD23F', '#FFF0A0');
  for (const [x, z, r] of [[-0.15, 0.03, 0.07], [0.16, 0.02, 0.066], [-0.08, -0.1, 0.066], [0.075, -0.11, 0.07], [-0.24, -0.01, 0.045], [0.245, -0.02, 0.042]] as const) s.ball(r, { at: [x, r * 0.86, z], s: [1.1, 0.86, 1], c: { y: ['#D3C9EF', '#FFFFFF'] } }, 13);
  return { hard: h, soft: s, radius: 0.3 };
}

defineModels({
  wo_pants: pants, wo_skirt: skirt, wo_gloves: gloves, wo_scarf: scarf, wo_sandals: sandals, wo_watch: watch,
  wo_bathtub: bathtub, wo_toilet: toilet, wo_towel: towel, wo_tooth: tooth,
  wo_bone: bone, wo_cube: cube, wo_pen: sized(0.85, pen), wo_pot: pot, wo_map: sized(0.8, map), wo_web: web,
  wo_crayon: sized(0.9, crayon), wo_magnifier: magnifier,
  wo_ship: sized(1.2, ship), wo_helicopter: helicopter, wo_rocket: rocket,
});
