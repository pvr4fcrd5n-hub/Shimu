/** Toys, music and school things of the lessons, for the 3D pictures of the study packs. Ids: wo_*. */
import * as THREE from 'three';
import { Geo, heartShape, rng, starShape, type V3 } from '../../kit/geo';
import { colorP } from '../props/common';
import { defineModels, type Model, type Params } from '../types';
import {
  CREAM, G, GOLD, Gf, HANDLE, INK, METAL, PI, RED, TAU, WHITE, WOOD, band, blob, citrus, cord, dot, drop, egg, gloss, grip, handle, hi, hole, lo, loft, metal, pillow, poly, rbox, rr, sized, skin, slab, stand, straw, type P2,
} from './cosas_parts';

const main = (p: Params, d: string): string => colorP(p, 'c0', d);

// ───────────────────────────── toys and music ─────────────────────────────

function drum(p: Params): Model {
  const c = main(p, RED), h = new Geo(), s = new Geo(), R = 0.25, y0 = 0.045, y1 = 0.3;
  h.cyl(R, R, y1 - y0, { at: [0, (y0 + y1) / 2, 0], c: G(c, 0.22, 0.1) }, 40, true);
  for (const [y, k] of [[y0, 1], [y1, 1]] as const) {
    h.turned([[R - 0.02, y - 0.034], [R + 0.022, y - 0.036], [R + 0.034, y], [R + 0.022, y + 0.036], [R - 0.02, y + 0.036]], { c: G(GOLD, 0.2 * k, 0.25) }, 40, 4);
  }
  h.disc(R, { at: [0, 0.012, 0], rot: [PI, 0, 0], c: lo(c, 0.4) }, 32);
  h.turned([[R - 0.01, y1 + 0.022], [R - 0.05, y1 + 0.03], [0.1, y1 + 0.036], [0, y1 + 0.037]], { c: { y: ['#F3E3CC', '#FFFBF2'] } }, 40, 3);
  // the cord goes up and down all the way round
  const N = 9, pts: V3[] = [];
  for (let i = 0; i < N * 2; i++) { const a = (i / (N * 2)) * TAU, r = R + 0.012; pts.push([Math.sin(a) * r, i % 2 ? y1 - 0.04 : y0 + 0.04, Math.cos(a) * r]); }
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!, b = pts[(i + 1) % pts.length]!, m: V3 = [(a[0] + b[0]) / 2 * 1.014, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 * 1.014];
    cord(h, [a, m, b], 0.0105, { c: CREAM }, 4, 6);
  }
  // two sticks resting on the skin
  for (const k of [-1, 1]) {
    const st = new Geo();
    st.taper([[0, 0, -0.21], [0, 0, 0], [0, 0, 0.23]], t => 0.021 - t * 0.007, { c: Gf(WOOD, q => (q.y + 0.02) / 0.04, 0.22, 0.25) }, 6, 12);
    egg(st, [0, 0, 0.235], [0.036, 0.034, 0.042], G('#FFE9C6', 0.16, 0.4), 14);
    s.merge(st, { at: [k * 0.045, y1 + 0.056 + (k > 0 ? 0.028 : 0), 0.02], rot: [k > 0 ? -0.03 : 0.0, k * -0.72, 0] });
  }
  return { hard: h, soft: s };
}

/** A cloth doll: round button eyes, wool plaits, a dotted dress, sitting with her legs out. */
function doll(p: Params): Model {
  const dress = main(p, '#F58FB2'), cloth = '#FFE3C7', wool = '#A86B45', bow = '#6FCFC0', s = new Geo();
  // legs with long socks and round shoes
  for (const k of [-1, 1]) {
    const L = new Geo();
    cord(L, [[0, 0, -0.02], [0, 0, 0.1], [0, 0.0, 0.2]], t => 0.047 + 0.004 * Math.sin(t * PI), { c: Gf(cloth, q => (q.y + 0.05) / 0.1, 0.2, 0.2) }, 5, 12);
    cord(L, [[0, 0, 0.12], [0, 0, 0.215]], 0.0525, { c: Gf(CREAM, q => (q.y + 0.05) / 0.1, 0.18, 0.4) }, 2, 14);
    L.hoop(0.053, 0.008, { at: [0, 0, 0.145], c: hi(bow, 0.05) }, 16, 5);
    egg(L, [0, 0.022, 0.25], [0.058, 0.082, 0.05], G(bow, 0.24, 0.2), 14);
    s.merge(L, { at: [k * 0.075, 0.057, 0.05], rot: [0, k * 0.24, 0] });
  }
  // the dress: a bell that spreads over the floor, with a frill
  const wave = (a: number, y: number): number => 1 + Math.sin(a * 9) * 0.045 * Math.max(0, 1 - y / 0.12);
  const prof: P2[] = [[0.02, 0.012], [0.19, 0.006], [0.208, 0.018], [0.2, 0.045], [0.165, 0.11], [0.12, 0.19], [0.085, 0.26], [0.055, 0.3], [0.02, 0.31]];
  const cv = new THREE.SplineCurve(prof.map(q => new THREE.Vector2(...q))).getPoints(14);
  skin(s, cv.map(q => Array.from({ length: 40 }, (_, j) => { const a = (j / 40) * TAU, r = q.x * wave(a, q.y); return [Math.sin(a) * r, q.y, Math.cos(a) * r * 0.86] as V3; })), { c: G(dress, 0.24, 0.12) });
  s.tube(Array.from({ length: 27 }, (_, j) => { const a = (j / 27) * TAU, r = 0.206 * wave(a, 0.02); return [Math.sin(a) * r, 0.026, Math.cos(a) * r * 0.86] as V3; }), 0.013, { c: G(CREAM, 0.12, 0.4) }, 54, 5, true);
  for (const [a, y] of [[-0.75, 0.075], [-0.2, 0.09], [0.35, 0.07], [0.9, 0.09], [-0.5, 0.15], [0.12, 0.155], [0.68, 0.15], [-1.3, 0.09], [1.45, 0.075], [-1.05, 0.155], [1.2, 0.155], [2.2, 0.08], [3, 0.09], [-2.2, 0.08], [2.6, 0.15], [-2.7, 0.15]] as const) {
    const q = cv.reduce((b, c) => (Math.abs(c.y - y) < Math.abs(b.y - y) && c.x > 0.05 ? c : b)), r = q.x * wave(a, q.y) + 0.001;
    dot(s, [Math.sin(a) * r, y, Math.cos(a) * r * 0.86], [0.018, 0.018, 0.007], WHITE, a, -0.5, 7);
  }
  // arms of cloth, with puffed sleeves
  for (const k of [-1, 1]) {
    cord(s, [[k * 0.06, 0.272, 0.01], [k * 0.14, 0.215, 0.045], [k * 0.165, 0.135, 0.095]], t => 0.033 + t * 0.007, { c: G(cloth, 0.2, 0.15) }, 7, 10);
    egg(s, [k * 0.088, 0.262, 0.018], [0.056, 0.045, 0.05], G(dress, 0.16, 0.2), 14, [0, 0, k * -0.7]);
    s.hoop(0.036, 0.009, { at: [k * 0.124, 0.232, 0.036], rot: [0.5, k * 1.0, 0], c: CREAM }, 16, 6);
  }
  // collar and a button
  for (const k of [-1, 1]) egg(s, [k * 0.032, 0.302, 0.05], [0.04, 0.016, 0.028], G(CREAM, 0.1, 0.4), 12, [0.4, 0, k * -0.35]);
  egg(s, [0, 0.262, 0.077], [0.014, 0.014, 0.008], G(GOLD), 10);
  // the head
  const H = new Geo();
  egg(H, [0, 0, 0], [0.152, 0.14, 0.13], G(cloth, 0.13, 0.25), 24);
  for (const k of [-1, 1]) {
    egg(H, [k * 0.056, -0.012, 0.117], [0.02, 0.023, 0.012], INK, 14, [0, k * 0.4, 0]);
    egg(H, [k * 0.056 + 0.006, -0.004, 0.129], 0.0062, WHITE, 8);
    egg(H, [k * 0.092, -0.05, 0.089], [0.025, 0.018, 0.009], '#FF9DAE', 12, [0.35, k * 0.75, 0]);
  }
  H.tube([[-0.025, -0.052, 0.12], [0, -0.063, 0.118], [0.025, -0.052, 0.12]], 0.0052, { c: '#D8567E' }, 8, 6);
  // wool: thick strands parted in the middle, over a cap, and two plaits
  const woolC = (y: number): { y: [THREE.Color, THREE.Color] } => ({ y: [lo(wool, 0.22 - y), hi(wool, 0.16 + y)] });
  egg(H, [0, 0.018, -0.026], [0.159, 0.142, 0.126], woolC(0), 16);
  for (const k of [-1, 1]) for (let i = 0; i < 6; i++) {
    const z = 0.098 - i * 0.034, w = 0.142 * Math.sqrt(Math.max(0.2, 1 - (z / 0.17) ** 2)) + 0.012;
    cord(H, [[k * 0.002, 0.146 - i * 0.002 - Math.max(0, z) * 0.25, z * 0.86], [k * w * 0.62, 0.112 - i * 0.002, z + 0.018], [k * w * 1.02, 0.03 - i * 0.004, z * 0.9 + 0.012], [k * 0.15, -0.045, -0.002]], t => 0.0215 - Math.abs(t - 0.5) * 0.008, { c: woolC(i % 2 ? 0.05 : 0) }, 9, 6);
  }
  for (const k of [-1, 1]) {
    for (let i = 0; i < 4; i++) egg(H, [k * (0.166 + i * 0.011), -0.078 - i * 0.05, 0.02 + i * 0.012], [0.036 - i * 0.002, 0.034, 0.034 - i * 0.002], woolC(i % 2 ? 0.06 : 0), 11, [0, 0, k * (i % 2 ? 0.45 : -0.35)]);
    const e: V3 = [k * 0.205, -0.258, 0.064];
    for (const d of [-0.35, 0, 0.35]) egg(H, [e[0] + d * 0.05, e[1] - 0.012, e[2]], [0.013, 0.032, 0.014], woolC(0), 8, [0, 0, d]);
    for (const d of [-1, 1]) egg(H, [e[0] + d * 0.029, e[1] + 0.03, e[2] + 0.018], [0.03, 0.02, 0.016], G(bow, 0.16, 0.25), 10, [0, 0, d * 0.4]);
    egg(H, [e[0], e[1] + 0.03, e[2] + 0.03], 0.013, hi(bow, 0.35), 10);
  }
  s.merge(H, { at: [0, 0.428, 0.012], rot: [0.06, 0, 0.07] });
  return { soft: drop(s)[0] };
}

function donut(p: Params): Model {
  const ice = main(p, '#FF8FBC'), s = new Geo(), R = 0.108, r = 0.066;
  s.hoop(R, r, { c: Gf('#EDB572', q => (q.y + 0.17) / 0.34, 0.2, 0.2) }, 36, 14);
  // icing: over the front of the ring, with a wavy edge
  const U = 60, V = 10, rows: V3[][] = [];
  for (let j = 0; j <= V; j++) {
    rows.push(Array.from({ length: U }, (_, i) => {
      const u = (i / U) * TAU, w = 1.12 + 0.2 * Math.sin(u * 7 + 0.6) + 0.1 * Math.sin(u * 4), wi = 1.2 + 0.08 * Math.sin(u * 5);
      const f = (j / V) * 2 - 1, a = f < 0 ? f * wi : f * w, t = r + 0.013 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(f), 6))) - (Math.abs(f) === 1 ? 0.004 : 0);
      const q = R + Math.sin(a) * t;
      return [Math.cos(u) * q, Math.sin(u) * q, Math.cos(a) * t] as V3;
    }));
  }
  skin(s, rows, { c: Gf(ice, q => (q.y + 0.17) / 0.34, 0.12, 0.2) }, true, false);
  const rnd = rng(9), cs = ['#FFE27A', '#7DD6C9', '#FFFFFF', '#8E7BD8', '#FFB066', '#7DB6F2'];
  for (let i = 0; i < 26; i++) {
    const u = (i / 26) * TAU + (rnd() - 0.5) * 0.12, a = [-0.55, 0.05, 0.62][i % 3]! + (rnd() - 0.5) * 0.2, t = r + 0.015, q = R + Math.sin(a) * t;
    const n = new THREE.Vector3(Math.cos(u) * Math.sin(a), Math.sin(u) * Math.sin(a), Math.cos(a)), tg = new THREE.Vector3(-Math.sin(u), Math.cos(u), 0).applyAxisAngle(n, rnd() * 3);
    s.capsule(0.0068, 0.017, { at: [Math.cos(u) * q, Math.sin(u) * q, Math.cos(a) * t], q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tg), c: cs[i % 6]! }, 7);
  }
  gloss(s, [-0.09, 0.106, 0.062], [0.026, 0.011, 0.008], [0, 0, 0.75]);
  const [g] = stand([-0.14, 0, 0], s);
  return { soft: g };
}

function ticket(p: Params): Model {
  const c = main(p, '#FFC857'), h = new Geo(), W = 0.6, H = 0.31, bite = 0.055;
  const outline = (w: number, hh: number, b: number, r: number): THREE.Shape => {
    const x = w / 2, y = hh / 2, sh = new THREE.Shape();
    sh.moveTo(-x + r, -y); sh.lineTo(x - r, -y); sh.quadraticCurveTo(x, -y, x, -y + r);
    sh.lineTo(x, -b); sh.absarc(x + b * 0.15, 0, b, -PI / 2 - 0.15, PI / 2 + 0.15, true); sh.lineTo(x, y - r); sh.quadraticCurveTo(x, y, x - r, y);
    sh.lineTo(-x + r, y); sh.quadraticCurveTo(-x, y, -x, y - r); sh.lineTo(-x, b); sh.absarc(-x - b * 0.15, 0, b, PI / 2 - 0.15, -PI / 2 + 0.15, true);
    sh.lineTo(-x, -y + r); sh.quadraticCurveTo(-x, -y, -x + r, -y);
    return sh;
  };
  slab(h, outline(W, H, bite, 0.03), 0.045, { c: G(c, 0.16, 0.16) }, 0.013, 10);
  // the pale middle, the star, and the dotted line where it is torn off
  slab(h, hole(outline(W - 0.055, H - 0.055, bite + 0.02, 0.022), outline(W - 0.085, H - 0.085, bite + 0.033, 0.018)), 0.012, { at: [0, 0, 0.022], c: '#F4776F' }, 0.004, 10, 1);
  slab(h, starShape(0.092, 5, 0.53, 0.2), 0.03, { at: [-0.085, -0.003, 0.026], c: G('#F4776F', 0.12, 0.1) }, 0.01, 6);
  for (let i = 0; i < 6; i++) egg(h, [0.088, -0.1 + i * 0.04, 0.024], [0.0088, 0.0125, 0.006], '#F4776F', 8);
  slab(h, starShape(0.036, 5, 0.55, 0.2), 0.02, { at: [0.158, 0, 0.026], c: G('#F4776F', 0.12, 0.1) }, 0.006, 4, 2);
  const [g] = stand([-0.08, 0, 0.1], h);
  return { hard: g };
}

/** Points of a ball pushed in or out along its radius. */
function lump(g: Geo, at: V3, s: V3, k: (a: number, e: number) => number, o: { rot?: V3; c: Parameters<Geo['ball']>[1]['c'] }, n = 26, m = 14): void {
  const rows: V3[][] = [];
  for (let i = 0; i <= m; i++) {
    const e = (i / m - 0.5) * PI;
    rows.push(Array.from({ length: n }, (_, j) => { const a = (j / n) * TAU, r = k(a, e), c = Math.max(0.001, Math.cos(e)); return [Math.cos(a) * c * r * s[0], Math.sin(e) * r * s[1], Math.sin(a) * c * r * s[2]] as V3; }));
  }
  skin(g, rows, { at, ...(o.rot ? { rot: o.rot } : {}), c: o.c }, true, false);
}

function walnut(g: Geo, at: V3, r: number, rot: V3): void {
  const w = new Geo();
  lump(w, [0, 0, 0], [r, r * 0.94, r * 0.92], (a, e) => 1 + 0.045 * Math.sin(a * 6 + Math.sin(e * 5) * 1.6) * Math.cos(e) + 0.045 * Math.sin(e * 9 + Math.sin(a * 5) * 1.4), { c: { fn: (q, _n, t) => lo('#D8A56C', 0.24).lerp(hi('#E9BE86', 0.16), Math.min(1, t * 0.7 + 0.3 * Math.min(1, Math.max(0, (Math.hypot(q.x, q.y, q.z) / r - 0.92) * 8)))) } }, 38, 20);
  w.hoop(r * 1.0, r * 0.11, { c: G('#B87E4A', 0.12, 0.2) }, 30, 6);
  g.merge(w, { at, rot });
}
function hazelnut(g: Geo, at: V3, r: number, rot: V3): void {
  const w = new Geo();
  w.turned([[0, -r * 0.9], [r * 0.55, -r * 0.86], [r * 0.96, -r * 0.3], [r * 0.98, r * 0.15], [r * 0.62, r * 0.75], [r * 0.2, r * 1.06], [0, r * 1.14]], { c: G('#A9623A', 0.26, 0.12) }, 20, 3);
  w.turned([[0, -r * 0.95], [r * 0.52, -r * 0.92], [r * 0.8, -r * 0.6], [r * 0.7, -r * 0.62]], { c: G('#E8C594', 0.12, 0.1) }, 20, 2);
  gloss(w, [-r * 0.35, r * 0.42, r * 0.72], [r * 0.2, r * 0.12, r * 0.06], [-0.5, -0.4, 0.5], '#F7DEC4');
  g.merge(w, { at, rot });
}
function peanut(g: Geo, at: V3, r: number, rot: V3): void {
  const prof = (t: number): number => Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 6)) * (0.82 + 0.2 * Math.cos((t * 2 - 1.02) * PI * 1.05 + PI) * -1 * -1), n = 32, m = 28, rows: V3[][] = [];
  for (let i = 0; i <= m; i++) {
    const t = i / m;
    rows.push(Array.from({ length: n }, (_, j) => {
      const a = (j / n) * TAU, net = Math.max(Math.abs(Math.sin(a * 4)) ** 6, Math.abs(Math.sin(t * PI * 7)) ** 6), k = r * Math.max(0.001, prof(t)) * (0.95 + 0.055 * net);
      return [Math.cos(a) * k, (t - 0.5) * r * 3.9, Math.sin(a) * k] as V3;
    }));
  }
  const w = new Geo();
  skin(w, rows, { c: { fn: q => { const t = q.y / (r * 3.9) + 0.5, d = Math.hypot(q.x, q.z) / (r * Math.max(0.05, prof(t))); return lo('#E2AF66', 0.16).lerp(hi('#F7D596', 0.1), Math.min(1, Math.max(0, (d - 0.95) * 18))); } } }, true, false);
  g.merge(w, { at, rot });
}
function almond(g: Geo, at: V3, r: number, rot: V3): void {
  const w = new Geo();
  lump(w, [0, 0, 0], [r, r * 1.55, r * 0.56], (a, e) => (e > 0 ? 1 - 0.3 * Math.sin(e) ** 2 * (1 - Math.sin(e)) * 2 : 1) * (1 + 0.022 * Math.sin(a * 12)), { c: { fn: (q, _n, t) => lo('#C0703C', 0.16).lerp(hi('#DE9A5C', 0.1), 0.35 * t + 0.65 * (0.5 + 0.5 * Math.sin(Math.atan2(q.z / 0.56, q.x) * 12))) } }, 36, 14);
  g.merge(w, { at, rot });
}

function nuts(p: Params): Model {
  const c = main(p, '#7DCFC4'), h = new Geo(), s = new Geo();
  h.turned([[0, 0], [0.12, 0], [0.13, 0.02], [0.2, 0.07], [0.245, 0.15], [0.256, 0.172], [0.24, 0.184], [0.225, 0.166], [0.18, 0.1], [0, 0.07]], { c: G(c, 0.24, 0.16) }, 32, 3);
  s.disc(0.21, { at: [0, 0.13, 0], c: '#9B6844' }, 24);
  walnut(s, [-0.105, 0.215, 0.05], 0.105, [0.1, 0.45, 0.25]);
  hazelnut(s, [0.105, 0.2, 0.085], 0.074, [0.5, 0, -0.35]);
  peanut(s, [0.045, 0.262, -0.045], 0.06, [0.2, 0.2, 1.05]);
  almond(s, [0.01, 0.19, 0.155], 0.058, [-0.75, 0.2, 1.1]);
  hazelnut(s, [-0.05, 0.19, -0.13], 0.07, [0.2, 0, 0.5]);
  walnut(s, [0.16, 0.185, -0.07], 0.08, [0.4, 1.2, 0.2]);
  almond(s, [-0.17, 0.18, -0.06], 0.05, [0.2, 0.5, 0.5]);
  return { hard: h, soft: s };
}

function nest(p: Params): Model {
  const c = main(p, '#B9835A'), h = new Geo(), s = new Geo(), R = 0.215, rnd = rng(21);
  h.turned([[0, 0.02], [0.13, 0.0], [0.24, 0.04], [0.275, 0.11], [0.235, 0.175], [0.17, 0.165], [0.12, 0.1], [0, 0.085]], { c: { y: [lo(c, 0.42), lo(c, 0.24)] } }, 28, 3);
  const tones = [c, '#D9AE7E', '#9C6B49', '#E6C596', '#C4935F'];
  for (let i = 0; i < 58; i++) {
    const f = i / 58, v = rnd() * 2.9 - 0.55, len = 0.75 + rnd() * 0.75, a0 = f * TAU * 3 + rnd(), tilt = (rnd() - 0.5) * 0.55, pts: V3[] = [];
    for (let k = 0; k <= 4; k++) {
      const u = k / 4, a = a0 + u * len, vv = v + tilt * (u - 0.5) * 2, out = 0.016 * Math.pow(Math.abs(u - 0.5) * 2, 3) * (i % 3 === 0 ? 2.6 : 0.6), rr0 = 0.083 + out;
      pts.push([Math.sin(a) * (R + Math.cos(vv) * rr0 * 0.86), 0.092 + Math.sin(vv) * rr0, Math.cos(a) * (R + Math.cos(vv) * rr0 * 0.86)]);
    }
    cord(h, pts, 0.0105 + rnd() * 0.005, { c: G(tones[i % 5]!, 0.16, 0.12) }, 5, 5);
  }
  // three speckled eggs
  const eggs: [V3, V3][] = [[[-0.075, 0.187, 0.045], [0.2, 0, 0.35]], [[0.08, 0.19, 0.035], [0.15, 0, -0.4]], [[0.0, 0.205, -0.075], [-0.25, 0, 0.05]]];
  for (const [at, rot] of eggs) {
    const E = new Geo();
    E.turned([[0, -0.08], [0.045, -0.07], [0.073, -0.02], [0.066, 0.035], [0.038, 0.083], [0, 0.099]], { c: G('#9FDCEB', 0.16, 0.3) }, 20, 3);
    for (const [a, y, r] of [[0.2, 0.03, 0.007], [-0.5, 0.0, 0.009], [0.9, 0.0, 0.006], [0.5, 0.06, 0.006], [-1.1, 0.045, 0.008], [-0.15, 0.065, 0.005], [1.6, 0.03, 0.008], [0.3, -0.02, 0.006], [2.6, 0.02, 0.008], [-2.2, 0.03, 0.007]] as const) {
      const w = 0.0725 * Math.sqrt(Math.max(0, 1 - ((y + 0.012) / 0.105) ** 2));
      egg(E, [Math.sin(a) * w, y, Math.cos(a) * w], [r, r, r * 0.4], '#5F9DB8', 7, [0, a, 0]);
    }
    s.merge(E, { at, rot, s: 1.02 });
  }
  // a leaf caught in the twigs
  s.blade([[0.2, 0.17, 0.13], [0.25, 0.2, 0.16], [0.3, 0.19, 0.2]], t => 0.036 * Math.sin(PI * (t * 0.92 + 0.05)) + 0.002, 0.008, { c: G('#7FD494', 0.15, 0.2) }, 10);
  return { hard: drop(h, s)[0], soft: s };
}

function knife(p: Params): Model {
  const h = new Geo();
  handle(h, main(p, HANDLE));
  slab(h, blob([[-0.026, 0.245], [0.02, 0.245], [0.046, 0.31], [0.055, 0.41], [0.05, 0.5], [0.02, 0.548], [-0.018, 0.548], [-0.034, 0.52], [-0.031, 0.4], [-0.028, 0.3]], 50), 0.026, { c: metal() }, 0.011, 4, 3);
  slab(h, blob([[0.012, 0.31], [0.034, 0.35], [0.042, 0.42], [0.038, 0.49], [0.02, 0.51], [0.02, 0.42]], 30), 0.006, { at: [0, 0, 0.0125], c: WHITE }, 0.002, 3, 1);
  return { hard: stand([0, 0, 0.14], h)[0] };
}

function knot(p: Params): Model {
  const c = main(p, '#F2CE94'), h = new Geo(), K = 0.088, n = 22, d = 0.6, R = 0.036, tr: V3[] = [];
  for (let i = 0; i <= n; i++) {
    const t = PI + d + (i / n) * (TAU - d * 2);
    tr.push([(Math.sin(t) + 2 * Math.sin(2 * t)) * K * 1.08, (Math.cos(t) - 2 * Math.cos(2 * t)) * K, -Math.sin(3 * t) * 0.07]);
  }
  const left: V3[] = [[-0.45, -0.2, 0], [-0.35, -0.225, 0.004], [-0.22, -0.225, 0.004]];
  const path = [...left, ...tr.reverse(), ...left.map(q => [-q[0], q[1], q[2]] as V3).reverse()];
  const curve = new THREE.CatmullRomCurve3(path.map(q => new THREE.Vector3(...q)), false, 'centripetal'), N = 130, F = curve.computeFrenetFrames(N, false);
  // three strands wound round each other
  for (let s = 0; s < 3; s++) {
    const line: V3[] = [];
    for (let i = 0; i <= N; i++) {
      const a = (s / 3) * TAU + (i / N) * TAU * 11, q = curve.getPointAt(i / N).addScaledVector(F.normals[i]!, Math.cos(a) * R * 0.88).addScaledVector(F.binormals[i]!, Math.sin(a) * R * 0.88);
      line.push([q.x, q.y, q.z]);
    }
    cord(h, line, R * 1.02, { c: { fn: q => lo(c, 0.42).lerp(hi(c, 0.3), Math.min(1, Math.max(0, 0.5 + q.z * 4.2 + q.y * 0.7))) } }, 130, 7);
  }
  for (const k of [-1, 1]) h.turned([[0.07, -0.03], [0.086, -0.022], [0.088, 0], [0.086, 0.022], [0.07, 0.03]], { at: [k * 0.42, -0.209, 0], rot: [0, 0, PI / 2 - k * 0.22], c: Gf('#F4776F', q => 0.5 + k * -q.x / 0.17, 0.2, 0.15) }, 22, 2);
  return { hard: drop(h)[0] };
}

function drink(p: Params): Model {
  const c = main(p, '#FF8E7F'), h = new Geo(), s = new Geo();
  h.turned([[0, 0], [0.085, 0], [0.093, 0.012], [0.105, 0.12], [0.122, 0.3], [0.124, 0.315]], { c: G(c, 0.2, 0.12) }, 36, 5);
  // a wavy pale band round the cup
  const rAt = (y: number): number => 0.0945 + (y - 0.012) * 0.0975 + 0.0025;
  const rows: V3[][] = [];
  for (const [f, out] of [[-0.03, -0.004], [0, 0.0015], [0.33, 0.0025], [0.66, 0.0025], [1, 0.0015], [1.03, -0.004]] as const) rows.push(Array.from({ length: 72 }, (_, i) => { const a = (i / 72) * TAU, y = 0.1 + Math.sin(a * 6) * 0.016 + f * 0.09, r = rAt(y) + out; return [Math.sin(a) * r, y, Math.cos(a) * r] as V3; }));
  skin(h, rows, { c: G(CREAM, 0.08, 0.3) }, true, true);
  // the lid
  h.turned([[0.122, 0.302], [0.137, 0.304], [0.141, 0.318], [0.134, 0.332], [0.115, 0.336], [0.108, 0.356], [0.095, 0.362], [0, 0.364]], { c: { y: ['#D9D2EE', '#FFFFFF'] } }, 36, 4);
  straw(h, [[0.015, 0.34, 0], [0.03, 0.42, 0], [0.043, 0.5, 0.0], [0.075, 0.535, 0], [0.13, 0.55, 0]], 0.0155, '#4DB9C8');
  citrus(s, [-0.108, 0.362, 0.035], 0.083, '#FFA63E', '#FFB957', [0, 0.25, 0.3]);
  return { hard: h, soft: s };
}

function pencil(p: Params): Model {
  const c = main(p, '#FFC93C'), h = new Geo(), hex = (r: number): THREE.Shape => poly(Array.from({ length: 6 }, (_, i) => [Math.cos((i / 6) * TAU + PI / 6) * r, Math.sin((i / 6) * TAU + PI / 6) * r] as P2), r * 0.16);
  h.turned([[0, 0], [0.036, 0.002], [0.047, 0.018], [0.047, 0.07]], { c: G('#FF8FAE', 0.18, 0.1) }, 24, 4);
  h.turned([[0.049, 0.066], [0.053, 0.07], [0.05, 0.08], [0.053, 0.09], [0.05, 0.1], [0.053, 0.11], [0.049, 0.116]], { c: metal(0.4) }, 24, 3);
  // six long faces, one light and one dark
  const L = 0.32, y0 = 0.112;
  slab(h, hex(0.056), L, { at: [0, y0 + L / 2, 0], rot: [-PI / 2, 0, 0], c: { fn: (q, n) => { const k = Math.round((Math.atan2(n.y, n.x) / TAU) * 6 + 6) % 6; return Math.abs(n.z) > 0.7 ? lo(c, 0.1) : [hi(c, 0.02), lo(c, 0.1), hi(c, 0.12), lo(c, 0.05), hi(c, 0.02), hi(c, 0.14)][k]!.clone().lerp(lo(c, 0.2), 0.25 * (0.5 - q.z / L)); } } }, 0.004, 3, 1);
  h.turned([[0.052, y0 + L - 0.004], [0.034, y0 + L + 0.045], [0.0165, y0 + L + 0.092]], { c: G('#F8D7A4', 0.12, 0.25) }, 24, 2);
  // scalloped edge of the paint, and the lead
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; egg(h, [Math.sin(a) * 0.043, y0 + L + 0.002, Math.cos(a) * 0.043], [0.0235, 0.015, 0.009], hi(c, 0.04), 10, [-0.3, a, 0]); }
  h.turned([[0.0185, y0 + L + 0.086], [0.01, y0 + L + 0.118], [0.0, y0 + L + 0.13]], { c: { y: [INK, '#6B5A85'] } }, 18, 4);
  return { hard: grip([0, 0, 0.12], h)[0] };
}

function phone(p: Params): Model {
  const c = main(p, '#9B84DC'), h = new Geo(), s = new Geo(), W = 0.27, H = 0.5;
  slab(h, rr(W, H, 0.05), 0.05, { c: G(c, 0.2, 0.15) }, 0.02, 10, 4);
  slab(h, rr(W - 0.034, H - 0.034, 0.036), 0.012, { at: [0, 0, 0.022], c: INK }, 0.004, 8, 1);
  slab(s, rr(W - 0.05, H - 0.05, 0.03), 0.008, { at: [0, 0, 0.0265], c: { y: ['#8FD8F2', '#D9F4FF'] }, glow: 0.35 }, 0.002, 8, 1);
  const cs = ['#FF8FA8', '#FFD65C', '#7FD494', '#FFA95C', '#8E7BD8', '#4DB9C8', '#FF9CC0', '#7DB6F2', '#F2706B'];
  for (let i = 0; i < 9; i++) egg(s, [-0.066 + (i % 3) * 0.066, 0.135 - Math.floor(i / 3) * 0.075, 0.031], [0.0245, 0.0245, 0.008], G(cs[i]!, 0.06, 0.12), 14);
  rbox(s, 0.19, 0.056, 0.008, { at: [0, -0.17, 0.0315], c: '#FFFFFF' }, 0.0038, 1);
  for (const [x, cc] of [[-0.058, '#7FD494'], [0, '#FF8FA8'], [0.058, '#FFD65C']] as const) egg(s, [x, -0.17, 0.036], [0.018, 0.018, 0.006], cc, 12);
  slab(h, rr(0.07, 0.017, 0.0084), 0.008, { at: [0, 0.206, 0.0305], c: INK }, 0.003, 5, 1);
  for (const y of [0.09, 0.02]) rbox(h, 0.012, 0.055, 0.022, { at: [W / 2 + 0.002, y, 0], c: lo(c, 0.12) }, 0.005, 1);
  const [a, b] = stand([-0.1, 0, 0.05], h, s);
  return { hard: a, soft: b };
}

function bag(p: Params): Model {
  const c = main(p, '#F3C78F'), h = new Geo(), s = new Geo(), H = 0.36;
  // paper bag: its top is open, with a fold down each side
  loft(h, [{ y: 0, w: 0.33, d: 0.17, r: 0.02 }, { y: 0.012, w: 0.35, d: 0.19, r: 0.026 }, { y: H * 0.5, w: 0.365, d: 0.19, r: 0.022 }, { y: H - 0.008, w: 0.38, d: 0.185, r: 0.02 }, { y: H, w: 0.376, d: 0.181, r: 0.02 }, { y: H - 0.006, w: 0.36, d: 0.165, r: 0.016 }], { c: G(c, 0.18, 0.2) }, 4, 'first');
  loft(h, [{ y: H - 0.006, w: 0.36, d: 0.165, r: 0.016 }, { y: 0.16, w: 0.34, d: 0.15, r: 0.02 }], { c: { y: [lo(c, 0.6), lo(c, 0.34)] } }, 4, 'last');
  slab(h, rr(0.386, 0.045, 0.012), 0.008, { at: [0, H - 0.024, 0.0935], c: hi(c, 0.35) }, 0.003, 4, 1);
  // two handles
  for (const z of [-1, 1]) {
    cord(h, [[-0.082, H - 0.045, z * 0.1], [-0.084, H + 0.03, z * 0.098], [-0.06, H + 0.105, z * 0.09], [0, H + 0.135, z * 0.085], [0.06, H + 0.105, z * 0.09], [0.084, H + 0.03, z * 0.098], [0.082, H - 0.045, z * 0.1]], 0.0135, { c: G('#E5698F', 0.15, 0.15) }, 26, 9);
  }
  // a big flower on the front
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.26; egg(s, [Math.cos(a) * 0.056, 0.17 + Math.sin(a) * 0.056, 0.1], [0.04, 0.031, 0.011], G('#F58FB2', 0.08, 0.2), 12, [0, 0, a]); }
  egg(s, [0, 0.17, 0.106], [0.03, 0.03, 0.014], G('#FFD65C', 0.1, 0.2), 14);
  return { hard: h, soft: s };
}

function ribbon(p: Params): Model {
  const c = main(p, '#F2608C'), s = new Geo();
  // tails first, behind the loops, with a notch at their ends
  for (const k of [-1, 1]) {
    const L = 14, rows: V3[][] = [], cv = new THREE.CatmullRomCurve3([new THREE.Vector3(k * 0.01, 0, -0.01), new THREE.Vector3(k * 0.07, -0.09, 0.012), new THREE.Vector3(k * 0.1, -0.2, -0.008), new THREE.Vector3(k * 0.175, -0.31, 0.014)]);
    for (const face of [1, -1]) {
      rows.length = 0;
      for (let i = 0; i <= L; i++) {
        const t = i / L, q = cv.getPointAt(t), T = cv.getTangentAt(t), n = new THREE.Vector2(-T.y, T.x).multiplyScalar(k), w = 0.03 + 0.034 * t;
        rows.push([-1, -0.92, -0.5, 0, 0.5, 0.92, 1].map(u => { const cut = t > 0.8 ? (1 - Math.abs(u)) * 0.055 * ((t - 0.8) / 0.2) : 0, e = Math.abs(u) === 1 ? 0 : 0.009; return [q.x + n.x * u * w * k * k - T.x * cut, q.y + n.y * u * w - T.y * cut, q.z + face * e] as V3; }));
      }
      skin(s, rows, { c: G(c, 0.26, 0.02) }, false, (face > 0) === (k > 0));
    }
  }
  // two plump loops
  for (const k of [-1, 1]) {
    const L = new Geo(), out = blob([[0.0, 0.0], [0.05, 0.052], [0.14, 0.112], [0.225, 0.118], [0.262, 0.055], [0.258, -0.03], [0.21, -0.082], [0.12, -0.075], [0.045, -0.042]], 60);
    pillow(L, out, 0.12, { c: G(c, 0.2, 0.2) }, [0.15, 0.015], 1, 7, 0.75);
    const inn = blob([[0.105, 0.015], [0.15, 0.052], [0.2, 0.06], [0.222, 0.026], [0.212, -0.018], [0.165, -0.034]], 40);
    pillow(L, inn, 0.03, { at: [0, 0, 0.0515], c: { y: [lo(c, 0.5), lo(c, 0.32)] } }, [0.165, 0.014], 1, 4);
    for (const [y0, y1] of [[0.018, 0.03], [-0.014, -0.016]] as const) L.tube([[0.03, y0, 0.036], [0.06, (y0 + y1) / 2 * 1.4, 0.05], [0.092, y1 * 1.25, 0.056]], 0.0042, { c: lo(c, 0.32) }, 6, 5);
    s.merge(L, k > 0 ? {} : { rot: [0, PI, 0] });
    if (k < 0) {
      // (the loop turned round shows its back: give it its front too)
      const M = new Geo();
      pillow(M, inn, 0.03, { at: [0, 0, -0.0515], c: { y: [lo(c, 0.5), lo(c, 0.32)] } }, [0.165, 0.014], 1, 4);
      for (const [y0, y1] of [[0.018, 0.03], [-0.014, -0.016]] as const) M.tube([[0.03, y0, -0.036], [0.06, (y0 + y1) / 2 * 1.4, -0.05], [0.092, y1 * 1.25, -0.056]], 0.0042, { c: lo(c, 0.32) }, 6, 5);
      s.merge(M, { rot: [0, PI, 0] });
    }
  }
  rbox(s, 0.086, 0.098, 0.12, { at: [0, 0.004, 0.012], c: G(c, 0.1, 0.32) }, 0.036, 4);
  for (const x of [-0.018, 0.018]) s.tube([[x, 0.04, 0.068], [x * 1.25, 0.004, 0.0745], [x, -0.034, 0.068]], 0.0036, { c: lo(c, 0.22) }, 6, 5);
  gloss(s, [-0.2, 0.09, 0.044], [0.03, 0.01, 0.007], [0, 0, 0.15]);
  gloss(s, [0.13, 0.082, 0.054], [0.03, 0.01, 0.007], [0, 0, 0.45]);
  return { soft: drop(s)[0] };
}

/** A play button on a screen, with the holes of a film at its two edges. */
function video(p: Params): Model {
  const c = main(p, '#5B4C8A'), h = new Geo(), s = new Geo(), W = 0.68, H = 0.5;
  const film = rr(W, H, 0.055);
  for (const y of [-1, 1]) for (let i = 0; i < 7; i++) hole(film, new THREE.Shape(rr(0.048, 0.044, 0.013).getPoints(3).map(q => new THREE.Vector2(q.x + (i - 3) * 0.088, q.y + y * 0.204))));
  slab(h, film, 0.055, { c: G(c, 0.16, 0.14) }, 0.012, 6, 2);
  slab(h, rr(W - 0.05, 0.322, 0.035), 0.02, { at: [0, 0, 0.022], c: hi(c, 0.28) }, 0.006, 6, 2);
  // the picture: a sky, hills and a sun
  slab(s, rr(W - 0.085, 0.29, 0.024), 0.012, { at: [0, 0, 0.03], c: { y: ['#C5EEF7', '#7FC9F0'] }, glow: 0.25 }, 0.003, 5, 1);
  const z = 0.0355, hill = (x0: number, x1: number, top: number, cc: string, dz: number): void => {
    const pts: P2[] = [[x0, -0.141]]; for (let i = 0; i <= 12; i++) { const k = i / 12; pts.push([x0 + (x1 - x0) * k, -0.14 + Math.sin(k * PI) ** 0.8 * top + 0.002]); } pts.push([x1, -0.141]);
    slab(s, pts, 0.01, { at: [0, 0, z + dz], c: G(cc, 0.08, 0.12) }, 0.003, 2, 1);
  };
  hill(-0.285, 0.12, 0.1, '#8FDB9A', 0.001); hill(-0.02, 0.285, 0.075, '#6CC98A', 0.004);
  egg(s, [0.2, 0.082, z], [0.034, 0.034, 0.009], G('#FFD65C', 0.05, 0.25), 16);
  // the big button
  h.cyl(0.112, 0.112, 0.03, { at: [0, 0, 0.052], rot: [PI / 2, 0, 0], c: Gf('#F2608C', q => 0.5 - q.z / 0.22, 0.14, 0.12) }, 40);
  h.hoop(0.109, 0.011, { at: [0, 0, 0.064], c: WHITE }, 40, 8);
  slab(h, poly([[-0.041, -0.063], [0.068, 0], [-0.041, 0.063]], 0.022), 0.034, { at: [0, 0, 0.07], c: { y: ['#F3E9F7', '#FFFFFF'] } }, 0.011, 6, 3);
  const [a, b] = stand([-0.06, 0, 0], h, s);
  return { hard: a, soft: b };
}

function heart(p: Params): Model {
  const c = main(p, '#F2607C'), s = new Geo(), S = 0.42, sh = heartShape(S);
  pillow(s, sh, 0.2, { c: G(c, 0.18, 0.18) }, [0, 0.01], 16, 9, 0.62);
  // the seam and its stitches
  const pts = sh.getSpacedPoints(56).slice(0, 56);
  s.tube(pts.map(q => [q.x, q.y, 0] as V3), 0.0085, { c: lo(c, 0.28) }, 84, 6, true);
  const at = (k: number, f: number): V3 => { const q = pts[k % 56]!, th = Math.asin(Math.min(1, Math.pow(f, 1 / 0.62))); return [q.x * f, 0.01 + (q.y - 0.01) * f, Math.cos(th) * 0.1 + 0.0035]; };
  for (let i = 1; i < 56; i += 3) { const a = at(i, 0.8), b = at(i + 1, 0.8); s.tube([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[2] / 2 + b[2] / 2 + 0.002], b], 0.0052, { c: '#FFD9E2' }, 3, 6); }
  gloss(s, [-0.112, 0.122, 0.083], [0.038, 0.021, 0.008], [-0.35, -0.3, 0.6], '#FFE4EA');
  gloss(s, [-0.146, 0.076, 0.079], [0.013, 0.013, 0.006], [0, -0.4, 0.5], '#FFE4EA');
  return { soft: stand([-0.05, 0, 0.06], s)[0] };
}

function microphone(p: Params): Model {
  const c = main(p, '#8E7BD8'), h = new Geo(), s = new Geo(), Y = 0.43, R = 0.112;
  h.turned([[0, 0], [0.034, 0], [0.042, 0.012], [0.046, 0.1], [0.056, 0.24], [0.068, 0.315], [0.07, 0.325], [0, 0.33]], { c: G(c, 0.24, 0.14) }, 28, 5);
  h.turned([[0.06, 0.312], [0.084, 0.318], [0.09, 0.335], [0.086, 0.352], [0.06, 0.358]], { c: G('#FF9CC0', 0.16, 0.2) }, 30, 4);
  // the ball of wire
  egg(s, [0, Y, 0], [R, R * 1.04, R], metal(0.32), 28);
  for (let i = 0; i < 6; i++) s.hoop(1, 0.0052 / R, { at: [0, Y, 0], rot: [0, (i / 6) * PI, 0], s: [R * 1.005, R * 1.045, R * 1.005], c: '#A79BCB' }, 40, 5);
  for (const e of [-0.55, -0.18, 0.55, 0.95]) s.ring(R * Math.cos(e) * 1.005, 0.0052, { at: [0, Y + Math.sin(e) * R * 1.04, 0], c: '#A79BCB' }, 34, 5);
  s.turned([[R * 0.985, -0.012], [R * 1.05, -0.012], [R * 1.07, 0], [R * 1.05, 0.012], [R * 0.985, 0.012]], { at: [0, Y + 0.02, 0], c: G('#FFD65C', 0.12, 0.2) }, 34, 2);
  gloss(s, [-0.04, Y + 0.075, 0.075], [0.022, 0.012, 0.006], [-0.6, -0.4, 0.4]);
  // its switch
  rbox(h, 0.024, 0.06, 0.02, { at: [0, 0.2, 0.05], rot: [0.06, 0, 0], c: G(CREAM, 0.1, 0.4) }, 0.009, 2);
  egg(h, [0, 0.212, 0.061], [0.0095, 0.012, 0.006], '#F2707E', 10);
  const [a, b] = grip([0.06, 0, 0.14], h, s);
  return { hard: a, soft: b };
}

function guitar(p: Params): Model {
  const c = main(p, '#E08A4C'), h = new Geo();
  const body = blob([[0, 0], [0.11, 0.008], [0.178, 0.065], [0.18, 0.145], [0.13, 0.205], [0.118, 0.245], [0.138, 0.3], [0.112, 0.36], [0.05, 0.382], [0, 0.383], [-0.05, 0.382], [-0.112, 0.36], [-0.138, 0.3], [-0.118, 0.245], [-0.13, 0.205], [-0.18, 0.145], [-0.178, 0.065], [-0.11, 0.008]], 72);
  slab(h, body, 0.12, { c: G(lo(c, 0.3), 0.16, 0.08) }, 0.024, 4, 4);
  const top = new THREE.Shape(body.getPoints(1).map(q => new THREE.Vector2(q.x * 0.89, 0.19 + (q.y - 0.19) * 0.91)));
  slab(h, top, 0.02, { at: [0, 0, 0.057], c: G(hi(c, 0.32), 0.12, 0.18) }, 0.006, 2, 2);
  // the sound hole and its ring
  h.cyl(0.054, 0.054, 0.012, { at: [0, 0.232, 0.066], rot: [PI / 2, 0, 0], c: '#6B4436' }, 32);
  h.hoop(0.058, 0.0085, { at: [0, 0.232, 0.069], c: '#F4776F' }, 34, 8);
  h.hoop(0.071, 0.004, { at: [0, 0.232, 0.067], c: CREAM }, 34, 5);
  rbox(h, 0.13, 0.026, 0.026, { at: [0, 0.098, 0.074], c: G('#7E4E3C', 0.1, 0.15) }, 0.01, 2);
  // neck, frets and head
  rbox(h, 0.056, 0.34, 0.034, { at: [0, 0.448, 0.052], c: G('#7E4E3C', 0.1, 0.08) }, 0.012, 2);
  for (let i = 0; i < 6; i++) rbox(h, 0.056, 0.0065, 0.008, { at: [0, 0.392 + i * 0.0385, 0.071], c: '#F1E2C6' }, 0.002, 1);
  slab(h, poly([[-0.03, 0], [0.03, 0], [0.05, 0.05], [0.044, 0.135], [0, 0.148], [-0.044, 0.135], [-0.05, 0.05]], 0.02), 0.036, { at: [0, 0.612, 0.046], rot: [-0.12, 0, 0], c: G(c, 0.16, 0.12) }, 0.01, 5, 2);
  for (const k of [-1, 1]) for (const y of [0.648, 0.69, 0.732]) { h.capsule(0.006, 0.02, { at: [k * 0.057, y, 0.036], rot: [0, 0, PI / 2], c: METAL }, 8); egg(h, [k * 0.077, y, 0.036], [0.0145, 0.0125, 0.011], G(CREAM, 0.12, 0.3), 10); }
  for (const x of [-0.0165, -0.0055, 0.0055, 0.0165]) cord(h, [[x * 1.25, 0.1, 0.09], [x, 0.4, 0.079], [x, 0.62, 0.072]], 0.0021, { c: '#FFFBEF' }, 4, 5);
  return { hard: stand([-0.04, 0, -0.1], h)[0] };
}

/** A trumpet seen from its side: the bell to the right, three keys on top. */
function trumpet(p: Params): Model {
  const c = main(p, '#FFC64A'), h = new Geo(), C = { fn: (q: THREE.Vector3): THREE.Color => lo(c, 0.24).lerp(hi(c, 0.35), Math.min(1, Math.max(0, (q.y + 0.11) / 0.24))) };
  // the long tube, the bell, and the loop below
  h.turned([[0.0205, 0], [0.0205, 0.28], [0.024, 0.4], [0.036, 0.48], [0.068, 0.55], [0.118, 0.595], [0.128, 0.604], [0.122, 0.608], [0.1, 0.59], [0.05, 0.53], [0.024, 0.46], [0, 0.42]], { at: [-0.3, 0.052, 0], rot: [0, 0, -PI / 2], c: Gf(c, q => 0.5 - q.x / 0.26 + 0.0 * q.y, 0.22, 0.32) }, 36, 5);
  cord(h, [[0.13, 0.052, 0.0], [0.2, 0.046, 0.03], [0.225, -0.01, 0.036], [0.2, -0.07, 0.036], [0.1, -0.078, 0.036], [-0.09, -0.078, 0.036], [-0.18, -0.072, 0.036], [-0.215, -0.014, 0.034], [-0.185, 0.044, 0.028], [-0.12, 0.052, 0.0]], 0.0185, { c: C }, 40, 9);
  // mouthpiece
  h.turned([[0.0205, 0], [0.026, 0.004], [0.026, 0.016], [0.018, 0.022], [0.016, 0.05], [0.022, 0.066], [0.038, 0.085], [0.04, 0.094], [0.03, 0.094], [0, 0.076]], { at: [-0.298, 0.052, 0], rot: [0, 0, PI / 2], c: metal(0.3) }, 22, 3);
  // three valves with their keys
  for (let i = 0; i < 3; i++) {
    const x = -0.056 + i * 0.066;
    h.turned([[0, -0.108], [0.02, -0.106], [0.029, -0.094], [0.029, 0.086], [0.031, 0.09], [0.031, 0.102], [0.022, 0.108], [0, 0.109]], { at: [x, 0, 0.004], c: G(hi(c, 0.12), 0.2, 0.3) }, 22, 3);
    h.cyl(0.0085, 0.0085, 0.05, { at: [x, 0.128, 0.004], c: METAL }, 10);
    h.turned([[0, 0], [0.024, 0.001], [0.027, 0.008], [0.022, 0.016], [0, 0.017]], { at: [x, 0.146 - (i === 1 ? 0.016 : 0), 0.004], c: G('#F2608C', 0.1, 0.25) }, 18, 3);
  }
  h.hoop(0.121, 0.0085, { at: [0.302, 0.052, 0], rot: [0, PI / 2, 0], c: hi(c, 0.45) }, 40, 8);
  return { hard: stand([0, 0, 0.24], h)[0] };
}

/** One face of a stitched ball: a plump patch with these corners (directions from the middle of the ball). */
function patch(g: Geo, corners: THREE.Vector3[], R: number, c: Parameters<Geo['ball']>[1]['c']): void {
  const mid = corners.reduce((a, b) => a.clone().add(b), new THREE.Vector3()).normalize(), per = 4, ring: THREE.Vector3[] = [];
  corners.forEach((a, i) => { const b = corners[(i + 1) % corners.length]!; for (let k = 0; k < per; k++) ring.push(a.clone().lerp(b, k / per)); });
  const rows: V3[][] = [[0.965, 0.955], [0.945, 0.985], [0.88, 1.0], [0.5, 1.004], [0.001, 1.006]].map(([f, h]) => ring.map(q => { const v = mid.clone().lerp(q, f!).normalize().multiplyScalar(R * h!); return [v.x, v.y, v.z] as V3; }));
  skin(g, rows, { c }, true, true);
}
function soccerBall(p: Params): Model {
  const dark = main(p, '#54467A'), s = new Geo(), R = 0.19, F = (1 + Math.sqrt(5)) / 2, ico: THREE.Vector3[] = [];
  for (const a of [-1, 1]) for (const b of [-F, F]) ico.push(new THREE.Vector3(0, a, b), new THREE.Vector3(a, b, 0), new THREE.Vector3(b, 0, a));
  const turn = new THREE.Quaternion().setFromUnitVectors(ico[1]!.clone().normalize(), new THREE.Vector3(0.16, 0.24, 0.95).normalize());
  const V = ico.map(v => v.clone().applyQuaternion(turn)), near = (a: THREE.Vector3): THREE.Vector3[] => V.filter(b => b !== a && b.distanceTo(a) < 2.01);
  const around = (m: THREE.Vector3, pts: THREE.Vector3[]): THREE.Vector3[] => {
    const n = m.clone().normalize(), u = pts[0]!.clone().addScaledVector(n, -pts[0]!.dot(n)).normalize(), w = new THREE.Vector3().crossVectors(n, u);
    return [...pts].sort((a, b) => Math.atan2(a.dot(w), a.dot(u)) - Math.atan2(b.dot(w), b.dot(u)));
  };
  const shadeOf = (c: string, a: number, b: number): Parameters<Geo['ball']>[1]['c'] => Gf(c, q => 0.5 + q.y / (2 * R), a, b);
  s.ball(R * 0.965, { c: '#B7A9D2' }, 24);
  for (const v of V) patch(s, around(v, near(v).map(b => v.clone().lerp(b, 1 / 3))), R, shadeOf(dark, 0.1, 0.14));
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) {
    const [a, b, c] = [V[i]!, V[j]!, V[k]!];
    if (a.distanceTo(b) > 2.01 || b.distanceTo(c) > 2.01 || a.distanceTo(c) > 2.01) continue;
    const pts = [a.clone().lerp(b, 1 / 3), a.clone().lerp(b, 2 / 3), b.clone().lerp(c, 1 / 3), b.clone().lerp(c, 2 / 3), c.clone().lerp(a, 1 / 3), c.clone().lerp(a, 2 / 3)];
    patch(s, around(a.clone().add(b).add(c), pts), R, shadeOf('#FFFDF8', 0.15, 0.3));
  }
  return { soft: drop(s)[0] };
}

function basketball(p: Params): Model {
  const c = main(p, '#F7934A'), s = new Geo(), B = new Geo(), R = 0.2;
  B.ball(R, { c: Gf(c, q => 0.5 + q.y / (2 * R), 0.2, 0.24) }, 40);
  const seam = lo('#7A4438', 0.25), w = 0.0072;
  B.hoop(R, w, { rot: [0, PI / 2, 0], c: seam }, 56, 6);
  B.ring(R, w, { c: seam }, 56, 6);
  for (const k of [-1, 1]) {
    const pts: V3[] = Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * TAU, v = new THREE.Vector3(k * 0.72 - k * 0.22 * Math.cos(a * 2), Math.sin(a) * 0.72, Math.cos(a) * 0.72).normalize().multiplyScalar(R); return [v.x, v.y, v.z]; });
    B.tube(pts, w, { c: seam }, 56, 6, true);
  }
  s.merge(B, { rot: [0.2, -0.3, 0.3] });
  gloss(s, [-0.018, 0.128, 0.15], [0.03, 0.015, 0.007], [-0.7, -0.1, 0.15], '#FFE3C4');
  return { soft: drop(s)[0] };
}

function skateboard(p: Params): Model {
  const c = main(p, '#5CC6C9'), h = new Geo(), L = 0.43, W = 0.115, rows: V3[][] = [], N = 34;
  const lift = (x: number): number => 0.115 * Math.pow(Math.max(0, (Math.abs(x) - 0.27) / 0.16), 1.7), half = (x: number): number => W * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / L, 7)), 0.5);
  const top = (th: number, dw: number): V3[][] => { const out: V3[][] = []; for (let i = 0; i <= N; i++) { const x = -L + (2 * L * i) / N, w = Math.max(0.003, half(x) - dw); out.push([-1, -0.86, -0.45, 0, 0.45, 0.86, 1].map(u => [x, 0.128 + lift(x) + th + 0.014 * u * u, u * w])); } return out; };
  rows.push(...top(0.036, 0));
  // grip on top, wood round the edge, colour below
  for (const [th, dw, cc, up] of [[0.036, 0.0, '#F8DDAE', true], [0.041, 0.013, c, true], [0, 0.0, '#F4776F', false]] as const) skin(h, top(th, dw), { c: Gf(cc, q => (q.x + L) / (2 * L), 0.06, 0.1) }, false, up);
  const edge = (u: 1 | -1): V3[][] => [0, 0.018, 0.036].map((th, j) => Array.from({ length: N + 1 }, (_, i) => { const x = -L + (2 * L * i) / N; return [x + Math.sign(x) * (Math.abs(x) === L && j === 1 ? 0.006 : 0), 0.142 + lift(x) + th, u * (Math.max(0.003, half(x)) + (j === 1 ? 0.007 : 0))] as V3; }));
  skin(h, edge(1), { c: '#E9BE86' }, false, true); skin(h, edge(-1), { c: '#E9BE86' }, false, false);
  // a star and two stripes on it
  const st = new Geo(); slab(st, starShape(0.075, 5, 0.54, 0.2), 0.012, { c: '#FFE27A' }, 0.004, 5, 1);
  h.merge(st, { at: [0, 0.172, 0], rot: [-PI / 2, 0, 0.2] });
  for (const k of [-1, 1]) for (const d of [0.13, 0.17]) band(h, [[k * d, 0.178, -0.088], [k * d, 0.17, 0], [k * d, 0.178, 0.088]], 0.022, 0.008, [1, 0, 0], { c: CREAM }, 8);
  // trucks and wheels
  for (const k of [-1, 1]) {
    rbox(h, 0.09, 0.04, 0.07, { at: [k * 0.215, 0.11, 0], c: metal(0.5) }, 0.014, 2);
    h.cyl(0.014, 0.014, 0.23, { at: [k * 0.215, 0.066, 0], rot: [PI / 2, 0, 0], c: '#B9AED6' }, 12);
    for (const z of [-1, 1]) {
      h.turned([[0, -0.034], [0.044, -0.034], [0.062, -0.024], [0.066, 0], [0.062, 0.024], [0.044, 0.034], [0.03, 0.03], [0, 0.03]], { at: [k * 0.215, 0.066, z * 0.112], rot: [z * PI / 2, 0, 0], c: Gf('#FF8E7F', q => 0.5 - z * q.z / 0.13, 0.2, 0.2) }, 26, 3);
      egg(h, [k * 0.215, 0.066, z * 0.145], [0.022, 0.022, 0.009], '#FFF3D6', 12);
    }
  }
  return { hard: drop(h)[0] };
}

function medal(p: Params): Model {
  const c = main(p, '#FFC94F'), h = new Geo(), s = new Geo(), R = 0.155;
  // two ribbons that meet over the medal
  for (const [k, z] of [[-1, 0], [1, 0.014]] as const) for (const [off, w, cc, dz] of [[0, 0.1, '#6F9BE8', 0], [0, 0.042, '#FFF6E4', 0.004]] as const) {
    const a: P2 = [k * 0.118 + off, 0.56], b: P2 = [k * 0.012 + off, 0.29], n = 0.5 * w;
    slab(s, poly([[b[0] - n, b[1]], [b[0] + n, b[1]], [a[0] + n, a[1]], [a[0] - n, a[1]]], 0.006), 0.016, { at: [0, 0, z + dz], c: G(cc, 0.16, 0.1) }, 0.005, 3, 1);
  }
  h.hoop(0.032, 0.011, { at: [0, 0.312, 0.018], c: G(c, 0.25, 0.25) }, 22, 8);
  h.lathe([[0, -0.026], [R - 0.012, -0.026], [R, -0.014], [R, 0.014], [R - 0.012, 0.026], [R - 0.028, 0.026], [R - 0.036, 0.014], [0, 0.014]], { at: [0, R, 0.012], rot: [PI / 2, 0, 0], c: Gf(c, q => 0.5 - q.z / (2 * R), 0.24, 0.3) }, 44);
  slab(h, starShape(0.092, 5, 0.52, 0.2), 0.034, { at: [0, R - 0.002, 0.03], c: G('#FFE9A3', 0.1, 0.45) }, 0.012, 6, 3);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; egg(h, [Math.cos(a) * (R - 0.02), R + Math.sin(a) * (R - 0.02), 0.038], 0.0075, hi(c, 0.55), 8); }
  return { hard: h, soft: s };
}

/** A piece of a jigsaw: for each side (right, top, left, bottom) a knob (1), a hollow (-1) or straight (0). */
function piece(S: number, sides: [number, number, number, number]): THREE.Shape {
  const sh = new THREE.Shape(), h = S / 2, dir: [P2, P2][] = [[[h, -h], [0, 1]], [[h, h], [-1, 0]], [[-h, h], [0, -1]], [[-h, -h], [1, 0]]];
  dir.forEach(([o, d], i) => {
    const n: P2 = [d[1], -d[0]], k = sides[i]!, q = (t: number, u: number): [number, number] => [o[0] + d[0] * t * S + n[0] * u * S * k, o[1] + d[1] * t * S + n[1] * u * S * k];
    if (!i) sh.moveTo(...o);
    if (k) { sh.lineTo(...q(0.4, 0)); sh.bezierCurveTo(...q(0.43, 0.09), ...q(0.33, 0.1), ...q(0.345, 0.185)); sh.bezierCurveTo(...q(0.36, 0.3), ...q(0.64, 0.3), ...q(0.655, 0.185)); sh.bezierCurveTo(...q(0.67, 0.1), ...q(0.57, 0.09), ...q(0.6, 0)); }
    sh.lineTo(...q(1, 0));
  });
  return sh;
}
function puzzle(p: Params): Model {
  const h = new Geo(), S = 0.26, cs = [main(p, '#F2707E'), '#FFCB52', '#62C9B4', '#6FA6EE'];
  const put = (i: number, x: number, y: number, z: number, sides: [number, number, number, number], roll = 0): void => {
    const g = new Geo();
    slab(g, piece(S - 0.004, sides), 0.075, { c: G(cs[i]!, 0.14, 0.16) }, 0.016, 7, 3);
    h.merge(g, { at: [x, y, z], rot: [0, 0, roll] });
  };
  put(0, -S / 2, S / 2, 0, [1, 0, 0, -1]);
  put(2, -S / 2, -S / 2, 0, [-1, 1, 0, 0]);
  put(3, S / 2, -S / 2, 0, [0, 1, 1, 0]);
  put(1, S / 2 + 0.085, S / 2 + 0.085, 0.02, [0, 0, -1, -1], -0.16);
  // a low block behind holds them up
  const [g] = stand([-0.62, 0, 0], h);
  loft(g!, [{ y: 0, w: 0.34, d: 0.2, r: 0.03, z: -0.09 }, { y: 0.2, w: 0.3, d: 0.05, r: 0.02, z: -0.09 }], { c: G('#E6BE8E', 0.2, 0.1) }, 4);
  return { hard: g };
}

/** A tin robot: a square head with round eyes, a dial on its chest, arms like springs. */
function robot(p: Params): Model {
  const c = main(p, '#7CC8E8'), acc = '#FF9E7A', yel = '#FFD65C', h = new Geo(), s = new Geo();
  for (const k of [-1, 1]) {
    h.cyl(0.03, 0.03, 0.09, { at: [k * 0.075, 0.1, 0], c: metal(0.5) }, 14);
    h.turned([[0, 0], [0.066, 0], [0.074, 0.016], [0.066, 0.05], [0.04, 0.07], [0, 0.074]], { at: [k * 0.08, 0, 0.018], s: [1, 1, 1.18], c: G(acc, 0.2, 0.15) }, 22, 3);
    // arms: rings one after another, and hands like a horseshoe
    const arm: V3[] = [[k * 0.165, 0.29, 0], [k * 0.215, 0.262, 0.01], [k * 0.235, 0.2, 0.035]], cv = new THREE.CatmullRomCurve3(arm.map(q => new THREE.Vector3(...q)));
    for (let i = 0; i < 6; i++) { const q = cv.getPointAt(i / 5), t = cv.getTangentAt(i / 5); s.add(new THREE.TorusGeometry(0.022, 0.0125, 7, 16), { at: [q.x, q.y, q.z], q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), t), c: i % 2 ? '#CFC6E6' : '#EDE8F8' }); }
    const H = new Geo();
    H.hoop(0.035, 0.0165, { rot: [0, 0, -PI * 0.32], c: G(acc, 0.12, 0.2) }, 20, 9, PI * 1.64);
    for (const a of [-PI * 0.32, PI * 1.32]) egg(H, [Math.cos(a) * 0.035, Math.sin(a) * 0.035, 0], 0.0165, acc, 9);
    s.merge(H, { at: [k * 0.238, 0.142, 0.045], rot: [0.25, k * 0.35, 0] });
    s.ball(0.04, { at: [k * 0.158, 0.292, 0], c: G(acc, 0.12, 0.2) }, 14);
  }
  rbox(h, 0.29, 0.225, 0.2, { at: [0, 0.232, 0], c: G(c, 0.24, 0.14) }, 0.05, 4);
  // chest: a dial and three lights
  slab(h, rr(0.2, 0.128, 0.03), 0.018, { at: [0, 0.236, 0.1], c: G(CREAM, 0.08, 0.3) }, 0.006, 6, 2);
  h.cyl(0.043, 0.043, 0.012, { at: [-0.044, 0.236, 0.112], rot: [PI / 2, 0, 0], c: '#FFFFFF' }, 24);
  h.hoop(0.043, 0.0068, { at: [-0.044, 0.236, 0.117], c: '#8E7BD8' }, 26, 6);
  rbox(h, 0.0095, 0.036, 0.006, { at: [-0.037, 0.247, 0.121], rot: [0, 0, -0.6], c: '#F2607C' }, 0.003, 1);
  for (const [i, cc] of ['#F2607C', yel, '#69CF92'].entries()) egg(s, [0.052, 0.273 - i * 0.037, 0.11], [0.0145, 0.0145, 0.01], G(cc, 0.05, 0.2), 12);
  h.cyl(0.045, 0.045, 0.05, { at: [0, 0.36, 0], c: metal(0.5) }, 18);
  // head
  rbox(h, 0.325, 0.225, 0.22, { at: [0, 0.482, 0], c: G(c, 0.16, 0.2) }, 0.062, 4);
  slab(h, rr(0.262, 0.158, 0.05), 0.02, { at: [0, 0.48, 0.11], c: G('#5B4C8A', 0.05, 0.1) }, 0.007, 7, 2);
  for (const k of [-1, 1]) {
    egg(s, [k * 0.064, 0.5, 0.119], [0.0335, 0.0335, 0.01], { y: ['#FFE27A', '#FFF7D2'] }, 20);
    egg(s, [k * 0.064 + 0.004, 0.499, 0.128], [0.0145, 0.0165, 0.005], INK, 12);
    egg(s, [k * 0.064 + 0.01, 0.507, 0.1325], [0.005, 0.005, 0.002], WHITE, 7);
    h.turned([[0, 0], [0.04, 0], [0.044, 0.01], [0.032, 0.03], [0, 0.034]], { at: [k * 0.158, 0.485, 0], rot: [0, 0, k * -PI / 2], c: acc }, 18, 3);
    egg(s, [k * 0.1, 0.449, 0.12], [0.016, 0.01, 0.005], '#FF9CB8', 9);
  }
  s.tube([[-0.034, 0.449, 0.121], [0, 0.434, 0.122], [0.034, 0.449, 0.121]], 0.0068, { c: '#FFE27A' }, 10, 7);
  // antenna
  h.cyl(0.0095, 0.0125, 0.08, { at: [0, 0.625, 0], c: metal(0.5) }, 10);
  s.ball(0.033, { at: [0, 0.68, 0], c: G('#F2607C', 0.15, 0.2) }, 16);
  gloss(s, [-0.012, 0.692, 0.027], [0.009, 0.006, 0.004]);
  return { hard: drop(h)[0], soft: s };
}

function dice(p: Params): Model {
  const c = main(p, '#F2707E'), h = new Geo(), pips: Record<number, P2[]> = {
    1: [[0, 0]], 2: [[-1, 1], [1, -1]], 3: [[-1, 1], [0, 0], [1, -1]], 4: [[-1, 1], [1, 1], [-1, -1], [1, -1]], 5: [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]], 6: [[-1, 1], [1, 1], [-1, 0], [1, 0], [-1, -1], [1, -1]],
  };
  const die = (S: number, cc: string, dot: string, f: [number, number, number]): Geo => {
    const g = new Geo(), H = S / 2;
    rbox(g, S, S, S, { c: G(cc, 0.12, 0.22) }, S * 0.2, 4);
    // front, right, top, and their opposites
    for (const [n, rot] of [[f[0], [0, 0, 0]], [f[1], [0, PI / 2, 0]], [f[2], [-PI / 2, 0, 0]], [7 - f[0], [0, PI, 0]], [7 - f[1], [0, -PI / 2, 0]]] as [number, V3][]) {
      const F = new Geo(), k = n === 1 ? 0.135 : 0.092;
      for (const [x, y] of pips[n]!) egg(F, [x * S * 0.245, y * S * 0.245, H - S * 0.004], [S * k, S * k, S * 0.022], dot, 14);
      g.merge(F, { rot });
    }
    return g;
  };
  h.merge(die(0.235, '#FFFBF2', '#54467A', [5, 3, 1]), { at: [-0.125, 0.1175, 0.02], rot: [0, 0.32, 0] });
  h.merge(die(0.235, c, '#FFFFFF', [2, 6, 4]), { at: [0.155, 0.1175, -0.03], rot: [0, -0.38, 0] });
  return { hard: drop(h)[0] };
}

// ───────────────────────────── school ─────────────────────────────

function backpack(p: Params): Model {
  const c = main(p, '#6F9BE8'), acc = '#FFCB52', h = new Geo(), s = new Geo();
  loft(h, [
    { y: 0, w: 0.3, d: 0.16, r: 0.06 }, { y: 0.014, w: 0.35, d: 0.205, r: 0.08 }, { y: 0.05, w: 0.375, d: 0.225, r: 0.09 }, { y: 0.2, w: 0.38, d: 0.23, r: 0.09 }, { y: 0.32, w: 0.36, d: 0.215, r: 0.09 },
    { y: 0.41, w: 0.31, d: 0.185, r: 0.085 }, { y: 0.462, w: 0.235, d: 0.14, r: 0.068 }, { y: 0.488, w: 0.13, d: 0.08, r: 0.038 }, { y: 0.494, w: 0.04, d: 0.03, r: 0.014 },
  ], { c: G(c, 0.24, 0.16) }, 6);
  // the big zip that goes over the top
  const zip: V3[] = [[-0.178, 0.2, 0.062], [-0.17, 0.31, 0.062], [-0.14, 0.402, 0.056], [-0.07, 0.468, 0.045], [0, 0.484, 0.042], [0.07, 0.468, 0.045], [0.14, 0.402, 0.056], [0.17, 0.31, 0.062], [0.178, 0.2, 0.062]];
  s.tube(zip, 0.0125, { c: G(acc, 0.12, 0.2) }, 44, 7);
  // front pocket with a flap
  rbox(h, 0.275, 0.2, 0.09, { at: [0, 0.135, 0.12], c: G(hi(c, 0.24), 0.24, 0.12) }, 0.042, 4);
  s.tube([[-0.118, 0.182, 0.163], [0, 0.186, 0.1665], [0.118, 0.182, 0.163]], 0.0085, { c: G(acc, 0.1, 0.2) }, 14, 7);
  rbox(s, 0.018, 0.046, 0.012, { at: [0.08, 0.158, 0.172], rot: [0, 0, 0.12], c: G('#F2707E', 0.1, 0.2) }, 0.006, 2);
  slab(s, starShape(0.046, 5, 0.54, 0.2), 0.018, { at: [-0.012, 0.115, 0.168], c: G('#FFF3D0', 0.06, 0.4) }, 0.006, 5, 2);
  // side pockets, and the strap for the hand
  for (const k of [-1, 1]) {
    egg(h, [k * 0.186, 0.105, 0], [0.046, 0.088, 0.075], G(hi(c, 0.24), 0.24, 0.1), 16);
    band(h, [[k * 0.09, 0.415, -0.07], [k * 0.145, 0.395, -0.15], [k * 0.165, 0.24, -0.175], [k * 0.15, 0.07, -0.1]], 0.062, 0.026, [1, 0, 0], { c: G('#F2707E', 0.18, 0.12) }, 14);
  }
  s.tube([[-0.05, 0.475, -0.02], [-0.045, 0.535, -0.02], [0, 0.553, -0.02], [0.045, 0.535, -0.02], [0.05, 0.475, -0.02]], 0.0135, { c: G('#F2707E', 0.15, 0.15) }, 18, 8);
  return { hard: drop(h, s)[0], soft: s };
}

function notebook(p: Params): Model {
  const c = main(p, '#62C9B4'), h = new Geo(), W = 0.35, H = 0.46;
  slab(h, rr(W, H, 0.03), 0.014, { at: [0, 0, -0.026], c: G(lo(c, 0.12), 0.16, 0.08) }, 0.006, 6, 2);
  for (let i = 0; i < 3; i++) slab(h, rr(W - 0.022, H - 0.022, 0.022), 0.011, { at: [0.003, 0, -0.013 + i * 0.0125], c: i % 2 ? '#EADFF0' : '#FFFBF2' }, 0.003, 4, 1);
  slab(h, rr(W, H, 0.03), 0.014, { at: [0, 0, 0.025], c: G(c, 0.16, 0.18) }, 0.006, 6, 2);
  // a label with a star, and a band of colour
  slab(h, rr(0.2, 0.13, 0.026), 0.01, { at: [0.028, 0.085, 0.034], c: G(CREAM, 0.05, 0.4) }, 0.004, 6, 2);
  slab(h, starShape(0.044, 5, 0.54, 0.2), 0.014, { at: [0.028, 0.083, 0.041], c: G('#FFC54A', 0.08, 0.15) }, 0.005, 5, 2);
  rbox(h, W - 0.055, 0.052, 0.008, { at: [0.023, -0.125, 0.0335], c: G('#FFD98A', 0.05, 0.15) }, 0.0035, 1);
  // the wire
  for (let i = 0; i < 10; i++) {
    const y = -0.19 + i * 0.0422;
    egg(h, [-W / 2 + 0.034, y, 0.0325], [0.0105, 0.0105, 0.004], lo(c, 0.55), 8);
    h.ring(0.036, 0.0075, { at: [-W / 2 + 0.006, y, 0], rot: [0, 0, 0.05], s: [0.92, 1, 1.12], c: metal(0.45) }, 16, 6);
  }
  return { hard: stand([-0.08, 0, 0.07], h)[0] };
}

function eraser(p: Params): Model {
  const c = main(p, '#FF9CB8'), h = new Geo(), s = new Geo(), D = 0.17;
  // a slanted block, half in its paper sleeve
  const side = poly([[-0.235, 0], [0.18, 0], [0.235, 0.135], [-0.18, 0.135]], 0.034);
  slab(h, side, D, { c: G(c, 0.18, 0.2) }, 0.03, 6, 4);
  slab(h, poly([[-0.055, -0.006], [0.186, -0.006], [0.243, 0.141], [0.002, 0.141]], [0.004, 0.036, 0.036, 0.004]), D + 0.012, { c: G('#6F9BE8', 0.18, 0.16) }, 0.026, 6, 4);
  const loop = rr(D + 0.014, 0.149, 0.03).getPoints(4).slice(0, -1);
  for (const [x, w, cc] of [[0.055, 0.03, CREAM], [0.1, 0.018, '#FFD65C']] as const) band(h, loop.map(q => [x + q.y * 0.385, 0.0675 + q.y, q.x] as V3), w, 0.008, [1, 0, 0], { c: cc }, 60, true);
  // crumbs of rubber
  for (const [x, z, k] of [[-0.29, 0.07, 0.4], [-0.255, 0.125, 1.8], [-0.32, 0.0, 2.6], [-0.2, 0.145, 0.9]] as const) s.capsule(0.0115, 0.026, { at: [x, 0.0115, z], rot: [PI / 2, 0, k], c: hi(c, 0.1) }, 8);
  return { hard: drop(h, s)[0], soft: s };
}

function scissors(p: Params): Model {
  const c = main(p, '#F2707E'), h = new Geo();
  for (const k of [-1, 1]) {
    const g = new Geo();
    // a blade with a round tip, and its handle: a fat ring
    slab(g, blob([[-0.026, -0.03], [0.02, -0.036], [0.036, 0.02], [0.034, 0.14], [0.022, 0.265], [0.004, 0.292], [-0.014, 0.28], [-0.019, 0.2], [-0.02, 0.08]], 44), 0.026, { c: metal(0.22) }, 0.01, 3, 3);
    slab(g, blob([[0.013, 0.05], [0.025, 0.07], [0.022, 0.18], [0.012, 0.24], [0.006, 0.16]], 24), 0.006, { at: [0, 0, 0.0125], c: WHITE }, 0.002, 2, 1);
    cord(g, [[0.002, -0.01, 0], [-0.012, -0.055, 0], [-0.02, -0.09, 0]], t => 0.022 + t * 0.003, { c: G(c, 0.15, 0.1) }, 8, 10);
    const ring: V3[] = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * TAU; return [-0.045 + Math.cos(a) * 0.061, -0.168 + Math.sin(a) * 0.084, 0]; });
    cord(g, ring, 0.0225, { c: G(c, 0.2, 0.2) }, 36, 11, true);
    h.merge(g, { at: [0, 0, k * 0.0135], rot: [0, k > 0 ? 0 : PI, -0.27] });
  }
  h.turned([[0, 0], [0.021, 0], [0.024, 0.007], [0.016, 0.016], [0, 0.018]], { at: [0, 0, 0.024], rot: [PI / 2, 0, 0], c: G('#FFD65C', 0.1, 0.25) }, 18, 3);
  return { hard: stand([-0.06, 0, 0], h)[0] };
}

function crayon(g: Geo, c: string, L = 0.36): void {
  g.turned([[0, 0], [0.032, 0], [0.036, 0.005], [0.036, L]], { c: G(c, 0.16, 0.1) }, 20, 2);
  for (const [y0, y1] of [[0.05, 0.064], [L - 0.05, L - 0.036]] as const) g.cyl(0.0372, 0.0372, y1 - y0, { at: [0, (y0 + y1) / 2, 0], c: lo(c, 0.42) }, 20, true);
  g.turned([[0.0355, L - 0.002], [0.0275, L + 0.006], [0.0125, L + 0.062], [0.008, L + 0.068], [0, L + 0.069]], { c: G(c, 0.06, 0.18) }, 20, 3);
}
function crayons(p: Params): Model {
  const h = new Geo(), box = main(p, '#FFFBF2'), cs = ['#F2607C', '#FFA048', '#FFCB3D', '#5FC97F', '#5AA5EC', '#8E72D8'], ys = [0.105, 0.14, 0.12, 0.155, 0.115, 0.135];
  cs.forEach((c, i) => { const g = new Geo(); crayon(g, c, 0.3); h.merge(g, { at: [(i - 2.5) * 0.077, ys[i]! - 0.02, i % 2 ? -0.03 : 0.022], rot: [0, 0, (2.5 - i) * -0.018] }); });
  // the open box, with a rainbow on its front
  const W = 0.5, D = 0.17, H = 0.27;
  loft(h, [{ y: 0, w: W - 0.02, d: D - 0.02, r: 0.018 }, { y: 0.01, w: W, d: D, r: 0.022 }, { y: H, w: W, d: D, r: 0.022 }, { y: H + 0.005, w: W - 0.008, d: D - 0.008, r: 0.02 }, { y: H, w: W - 0.022, d: D - 0.022, r: 0.018 }, { y: H - 0.12, w: W - 0.026, d: D - 0.026, r: 0.018 }], { c: G(box, 0.14, 0.2) }, 4);
  rbox(h, W + 0.004, 0.04, 0.012, { at: [0, 0.035, D / 2], c: G('#7CC8E8', 0.12, 0.1) }, 0.005, 1);
  for (const [i, c] of ['#F2607C', '#FFB04D', '#5FC97F', '#5AA5EC'].entries()) h.hoop(0.128 - i * 0.026, 0.0135, { at: [0, 0.082, D / 2 + 0.002], c }, 26, 8, PI);
  for (const k of [-1, 1]) for (const d of [-0.026, 0.006, 0.034]) egg(h, [k * 0.1 + d, 0.088 + (d === 0.006 ? 0.014 : 0), D / 2 + 0.008], [0.026, 0.024, 0.014], '#FFFFFF', 10);
  return { hard: h };
}

function paintbrush(p: Params): Model {
  const c = main(p, '#5AA5EC'), h = new Geo(), s = new Geo();
  h.turned([[0, 0], [0.014, 0.002], [0.026, 0.03], [0.036, 0.12], [0.034, 0.2], [0.027, 0.31], [0.0265, 0.33]], { c: G('#F2707E', 0.2, 0.14) }, 22, 5);
  h.turned([[0.03, 0.316], [0.036, 0.322], [0.04, 0.385], [0.044, 0.415], [0.04, 0.425]], { c: metal(0.45) }, 24, 4);
  for (const y of [0.342, 0.366]) h.ring(0.0385, 0.0042, { at: [0, y, 0], c: '#B9AED6' }, 22, 6);
  // the hair, dipped in paint
  s.turned([[0.03, 0.412], [0.044, 0.425], [0.057, 0.468], [0.055, 0.51]], { c: G('#C98E5F', 0.24, 0.14) }, 24, 4);
  s.turned([[0.053, 0.485], [0.06, 0.493], [0.0585, 0.525], [0.042, 0.568], [0.016, 0.61], [0, 0.625]], { c: G(c, 0.14, 0.22) }, 26, 5);
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; egg(s, [Math.sin(a) * 0.0525, 0.488 - (i % 3) * 0.009, Math.cos(a) * 0.0525], [0.017, 0.026, 0.01], lo(c, 0.08), 9, [0, a, 0]); }
  gloss(s, [-0.03, 0.535, 0.041], [0.008, 0.018, 0.005], [0.35, -0.6, -0.3], hi(c, 0.75));
  const [a, b] = grip([0, 0, 0.12], h, s);
  return { hard: a, soft: b };
}

function paints(p: Params): Model {
  const h = new Geo(), s = new Geo(), wood = main(p, '#EBC28F');
  // the palette leans back, with its colours in a row round the edge
  const P = new Geo(), Q = new Geo();
  const sh = blob([[-0.3, 0.02], [-0.26, 0.17], [-0.11, 0.255], [0.09, 0.252], [0.25, 0.17], [0.31, 0.02], [0.24, -0.1], [0.11, -0.115], [0.05, -0.17], [-0.06, -0.215], [-0.21, -0.15]], 72);
  hole(sh, blob([[0.12, -0.03], [0.165, -0.005], [0.205, -0.03], [0.165, -0.06]], 20));
  slab(P, sh, 0.045, { c: G(wood, 0.16, 0.16) }, 0.018, 4, 3);
  const cs: [string, number, number, number][] = [['#F2607C', -0.205, 0.035, 0.052], ['#FFA048', -0.15, 0.138, 0.05], ['#FFD23F', -0.025, 0.178, 0.052], ['#5FC97F', 0.102, 0.158, 0.05], ['#5AA5EC', 0.205, 0.08, 0.048], ['#8E72D8', -0.135, -0.085, 0.052]];
  cs.forEach(([c, x, y, R], i) => {
    lump(Q, [x, y, 0.024], [R, R * 0.9, 0.024], a => 1 + 0.1 * Math.sin(a * 3 + i) + 0.05 * Math.sin(a * 5 + i * 2), { c: G(c, 0.08, 0.14) }, 22, 10);
    gloss(Q, [x - R * 0.35, y + R * 0.35, 0.043], [R * 0.24, R * 0.12, 0.005], [0, 0, 0.6]);
  });
  h.merge(P, { at: [0, 0.27, -0.06], rot: [-0.62, 0, 0] });
  s.merge(Q, { at: [0, 0.27, -0.06], rot: [-0.62, 0, 0] });
  loft(h, [{ y: 0, w: 0.26, d: 0.2, r: 0.03, z: -0.2 }, { y: 0.24, w: 0.2, d: 0.05, r: 0.02, z: -0.12 }], { c: G(WOOD, 0.2, 0.05) }, 4);
  // three little pots in front
  for (const [x, z, c] of [[-0.19, 0.17, '#F2607C'], [0.0, 0.215, '#FFD23F'], [0.19, 0.17, '#5AA5EC']] as const) {
    h.turned([[0, 0], [0.06, 0], [0.069, 0.01], [0.07, 0.075], [0.074, 0.08], [0.074, 0.094], [0.064, 0.096], [0.06, 0.086]], { at: [x, 0, z], c: { y: ['#D8D0EC', '#FFFFFF'] } }, 26, 3);
    s.turned([[0.064, 0.08], [0.045, 0.093], [0, 0.095]], { at: [x, 0.002, z], c: G(c, 0.04, 0.15) }, 24, 3);
    for (const [a, L] of [[0.2, 0.05], [-0.55, 0.032], [0.85, 0.028]] as const) s.capsule(0.0135, L, { at: [x + Math.sin(a) * 0.073, 0.082 - L / 2, z + Math.cos(a) * 0.073], c: G(c, 0.05, 0.12) }, 9);
  }
  return { hard: drop(h, s)[0], soft: s };
}

/** What a child draws: a sun, a house and a flower, in relief on a sheet of paper. */
function drawing(p: Params): Model {
  const h = new Geo(), s = new Geo(), W = 0.56, H = 0.44, wall = main(p, '#FFC97A');
  slab(h, rr(W, H, 0.018), 0.022, { c: { y: ['#F1E5DC', '#FFFFFF'] } }, 0.007, 5, 2);
  const z = 0.012, line = (pts: V3[], r: number, c: string, closed = false): void => cord(s, pts.map(q => [q[0], q[1], z + q[2]] as V3), r, { c }, pts.length * 4, 6, closed, 0.5);
  // grass and a sky of wavy lines
  line(Array.from({ length: 23 }, (_, i) => [-0.245 + i * 0.0223, -0.165 + (i % 2) * 0.02, 0] as V3), 0.0088, '#62C47E');
  line(Array.from({ length: 23 }, (_, i) => [-0.245 + i * 0.0223, -0.184 + (i % 2) * 0.014, 0] as V3), 0.0088, '#8FDB9A');
  // the sun, with rays that are not all the same
  egg(s, [-0.18, 0.12, z], [0.048, 0.048, 0.012], G('#FFC93C', 0.05, 0.15), 18);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.2, r0 = 0.064, r1 = 0.088 + (i % 2) * 0.012; if (Math.sin(a) * r1 < 0.085 && Math.cos(a) * r1 > -0.088) line([[-0.18 + Math.cos(a) * r0, 0.12 + Math.sin(a) * r0, 0], [-0.18 + Math.cos(a) * r1, 0.12 + Math.sin(a) * r1, 0]], 0.0072, '#FFA048'); }
  // the house
  const put = (pts: P2[], c: string, dz: number, r = 0.006): void => slab(s, poly(pts, r), 0.014, { at: [0, 0, z + dz], c: G(c, 0.06, 0.1) }, 0.005, 3, 2);
  put([[-0.055, -0.158], [0.122, -0.15], [0.116, 0.022], [-0.06, 0.016]], wall, 0.001);
  put([[-0.092, 0.006], [0.156, 0.016], [0.03, 0.132]], '#F2707E', 0.004, 0.012);
  put([[0.008, -0.156], [0.062, -0.154], [0.06, -0.064], [0.01, -0.066]], '#8E72D8', 0.005, 0.012);
  egg(s, [0.05, -0.112, z + 0.013], 0.006, '#FFE27A', 8);
  for (const x of [-0.026, 0.092]) put([[x - 0.018, -0.048], [x + 0.018, -0.046], [x + 0.017, -0.01], [x - 0.018, -0.012]], '#7CC8E8', 0.005);
  // the flower
  line([[0.206, -0.165, 0], [0.202, -0.1, 0], [0.208, -0.03, 0]], 0.0085, '#4FB36F');
  for (const k of [-1, 1]) egg(s, [0.205 + k * 0.024, -0.105 + k * 0.012, z], [0.024, 0.011, 0.007], '#62C47E', 10, [0, 0, k * 0.6]);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; egg(s, [0.208 + Math.cos(a) * 0.031, 0.0 + Math.sin(a) * 0.031, z], [0.023, 0.018, 0.009], G('#F58FB2', 0.05, 0.12), 11, [0, 0, a]); }
  egg(s, [0.208, 0, z + 0.005], [0.017, 0.017, 0.009], '#FFD23F', 11);
  // a cloud
  for (const [x, y, R] of [[0.13, 0.155, 0.026], [0.165, 0.168, 0.034], [0.203, 0.155, 0.027]] as const) egg(s, [x, y, z - 0.001], [R, R * 0.82, 0.008], '#A9DDF3', 12);
  const [a, b] = stand([-0.1, 0, -0.05], h, s);
  return { hard: a, soft: b };
}

function letter(p: Params): Model {
  const c = main(p, '#FFEBD2'), h = new Geo(), s = new Geo(), W = 0.52, H = 0.35;
  slab(h, rr(W, H, 0.024), 0.05, { c: G(c, 0.14, 0.2) }, 0.016, 6, 3);
  // the two folds below and the flap that comes down over them
  for (const k of [-1, 1]) cord(h, [[k * (W / 2 - 0.024), -H / 2 + 0.024, 0.0235], [k * 0.13, -0.045, 0.026], [k * 0.02, 0.045, 0.026]], 0.0062, { c: lo(c, 0.24) }, 8, 6);
  slab(h, poly([[-W / 2 + 0.006, H / 2 - 0.004], [0, -0.052], [W / 2 - 0.006, H / 2 - 0.004]], [0.02, 0.05, 0.02]), 0.022, { at: [0, 0, 0.026], c: G(hi(c, 0.35), 0.16, 0.2) }, 0.008, 8, 3);
  slab(s, heartShape(0.125), 0.034, { at: [0, -0.004, 0.044], c: G('#F2607C', 0.12, 0.14) }, 0.014, 10, 4);
  gloss(s, [-0.03, 0.024, 0.06], [0.014, 0.008, 0.004], [0, 0, 0.7], '#FFE4EA');
  const [a, b] = stand([-0.08, 0, 0.09], h, s);
  return { hard: a, soft: b };
}

function computer(p: Params): Model {
  const c = main(p, '#C9BCEF'), h = new Geo(), s = new Geo(), Y = 0.325;
  // the foot, the screen
  h.turned([[0, 0], [0.105, 0], [0.115, 0.009], [0.1, 0.022], [0.04, 0.03], [0.028, 0.05], [0.026, 0.13]], { at: [0, 0, -0.07], c: G(c, 0.2, 0.18) }, 30, 4);
  const M = new Geo(), N = new Geo();
  slab(M, rr(0.54, 0.38, 0.04), 0.055, { c: G(c, 0.18, 0.2) }, 0.02, 7, 4);
  slab(M, rr(0.485, 0.3, 0.022), 0.012, { at: [0, 0.018, 0.026], c: INK }, 0.004, 5, 1);
  slab(N, rr(0.468, 0.283, 0.016), 0.008, { at: [0, 0.018, 0.0305], c: { y: ['#CDEFFA', '#79C3F2'] }, glow: 0.3 }, 0.002, 4, 1);
  // three windows of colour on the screen
  for (const [x, y, w, hh, cc] of [[-0.1, 0.028, 0.2, 0.18, '#FFFFFF'], [0.125, 0.068, 0.15, 0.1, '#FFF3D0']] as const) {
    slab(N, rr(w, hh, 0.013), 0.008, { at: [x, y, 0.036], c: cc }, 0.003, 4, 1);
    slab(N, rr(w, 0.026, 0.01), 0.009, { at: [x, y + hh / 2 - 0.012, 0.037], c: cc === '#FFFFFF' ? '#F58FB2' : '#FFC54A' }, 0.003, 4, 1);
  }
  for (const [x, hh, cc] of [[-0.16, 0.05, '#62C9B4'], [-0.12, 0.09, '#FFB04D'], [-0.08, 0.065, '#6F9BE8'], [-0.04, 0.105, '#8E72D8']] as const) rbox(N, 0.026, hh, 0.008, { at: [x, -0.05 + hh / 2, 0.041], c: cc }, 0.003, 1);
  egg(N, [0.125, 0.057, 0.041], [0.026, 0.026, 0.006], '#F2707E', 14);
  for (let i = 0; i < 4; i++) egg(N, [0.07 + i * 0.038, -0.045, 0.036], [0.013, 0.013, 0.005], ['#5FC97F', '#FFFFFF', '#FFD23F', '#F58FB2'][i]!, 9);
  egg(M, [0, -0.16, 0.0275], [0.0095, 0.0095, 0.004], '#7FD494', 9);
  h.merge(M, { at: [0, Y, -0.06], rot: [-0.06, 0, 0] });
  s.merge(N, { at: [0, Y, -0.06], rot: [-0.06, 0, 0] });
  // keyboard and mouse
  const K = new Geo();
  rbox(K, 0.4, 0.026, 0.15, { c: G(hi(c, 0.3), 0.2, 0.2) }, 0.012, 3);
  for (let r0 = 0; r0 < 3; r0++) for (let i = 0; i < 9; i++) if (r0 < 2 || i < 2 || i > 6) rbox(K, 0.032, 0.014, 0.03, { at: [(i - 4) * 0.0415, 0.017, -0.043 + r0 * 0.042], c: G((i * 7 + r0 * 5) % 11 === 0 ? '#F58FB2' : '#FFFFFF', 0.12, 0.2) }, 0.005, 1);
  rbox(K, 0.197, 0.014, 0.03, { at: [0, 0.017, 0.041], c: G('#FFFFFF', 0.12, 0.2) }, 0.005, 1);
  h.merge(K, { at: [-0.04, 0.02, 0.165], rot: [0.09, 0, 0] });
  egg(h, [0.225, 0.016, 0.17], [0.034, 0.026, 0.048], G(hi(c, 0.3), 0.2, 0.25), 16);
  rbox(h, 0.01, 0.012, 0.022, { at: [0.225, 0.04, 0.15], rot: [0.3, 0, 0], c: '#F58FB2' }, 0.004, 1);
  return { hard: drop(h, s)[0], soft: s };
}

/** A night walker's lantern: a flame behind round glass, four wires around it, a chimney cap and a big wire handle. */
function lantern(p: Params): Model {
  const c = main(p, RED), h = new Geo(), s = new Geo(), wire = lo(c, 0.34);
  h.turned([[0, 0], [0.098, 0], [0.108, 0.012], [0.104, 0.034], [0.08, 0.052], [0.07, 0.074], [0.052, 0.084], [0, 0.084]], { c: G(c, 0.26, 0.2) }, 36, 4);
  // the glass, pale and warm, and the flame we see through it
  s.ball(1, { at: [0, 0.168, 0], s: [0.086, 0.096, 0.086], c: { y: ['#FFC873', '#FFF0C2'] }, glow: 0.5 }, 30);
  slab(s, blob([[0, 0.066], [0.02, 0.03], [0.034, -0.004], [0.028, -0.036], [0, -0.05], [-0.028, -0.036], [-0.034, -0.004], [-0.016, 0.026]], 40), 0.012, { at: [0, 0.166, 0.085], c: { y: ['#FF7A2E', '#FFB13C'] }, glow: 0.55 }, 0.005, 3, 2);
  slab(s, blob([[0, 0.026], [0.014, 0.004], [0.013, -0.018], [0, -0.028], [-0.013, -0.018], [-0.014, 0.004]], 26), 0.012, { at: [0, 0.15, 0.0915], c: '#FFF3B0', glow: 0.7 }, 0.005, 2, 2);
  // wires round the glass
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + PI / 4, r = (y: number, k: number): V3 => [Math.sin(a) * k, y, Math.cos(a) * k];
    cord(h, [r(0.066, 0.07), r(0.11, 0.092), r(0.168, 0.1), r(0.226, 0.086), r(0.262, 0.058)], 0.0068, { c: wire }, 12, 7);
  }
  h.hoop(0.099, 0.0062, { at: [0, 0.2, 0], rot: [PI / 2, 0, 0], c: wire }, 36, 7);
  // the cap with its chimney
  h.turned([[0, 0.246], [0.074, 0.248], [0.08, 0.26], [0.06, 0.282], [0.036, 0.294], [0.034, 0.316], [0.046, 0.322], [0.044, 0.336], [0.02, 0.35], [0, 0.352]], { c: G(c, 0.2, 0.26) }, 32, 4);
  // the handle, from ear to ear over everything
  for (const k of [-1, 1]) h.ball(0.0145, { at: [k * 0.088, 0.258, 0], c: G(GOLD, 0.2, 0.3) }, 12);
  cord(h, [[-0.09, 0.258, 0], [-0.122, 0.33, 0], [-0.092, 0.42, 0], [0, 0.456, 0], [0.092, 0.42, 0], [0.122, 0.33, 0], [0.09, 0.258, 0]], 0.0075, { c: G(METAL, 0.3, 0.3) }, 34, 8);
  cord(h, [[-0.034, 0.453, 0], [0, 0.4565, 0], [0.034, 0.453, 0]], 0.0145, { c: G(WOOD, 0.24, 0.2) }, 6, 10);
  return { hard: h, soft: s };
}

defineModels({
  wo_lantern: lantern,
  wo_drum: drum, wo_doll: doll, wo_donut: donut, wo_ticket: sized(0.85, ticket), wo_nuts: sized(0.8, nuts), wo_nest: sized(0.85, nest), wo_knife: sized(0.8, knife), wo_knot: sized(0.68, knot), wo_drink: drink, wo_pencil: pencil, wo_phone: sized(0.8, phone), wo_bag: bag, wo_ribbon: ribbon,
  wo_video: sized(0.86, video), wo_heart: heart, wo_microphone: microphone, wo_guitar: guitar, wo_trumpet: sized(0.82, trumpet), wo_soccer_ball: sized(0.92, soccerBall), wo_basketball: sized(0.92, basketball), wo_skateboard: sized(0.82, skateboard), wo_medal: sized(0.8, medal), wo_puzzle: sized(0.85, puzzle),
  wo_robot: sized(0.86, robot), wo_dice: sized(0.75, dice), wo_backpack: backpack, wo_notebook: sized(0.84, notebook), wo_eraser: sized(0.62, eraser), wo_scissors: sized(0.76, scissors), wo_crayons: sized(0.76, crayons), wo_paintbrush: paintbrush, wo_paints: sized(0.84, paints), wo_drawing: sized(0.86, drawing),
  wo_letter: sized(0.85, letter), wo_computer: computer,
});
