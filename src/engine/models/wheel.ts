/**
 * La Rueda de la Fortuna on the west shore of Isla Shimu: its wooden stage over the water, Castor's
 * building site, and the wheel as it grows with the family's pearls (`stage` 0–4: site, foundations,
 * frame, cabins, lights). The model stands on the sea (y = 0), front to +z. The wheel hangs in front of
 * its legs, so nothing ever covers who rides in it.
 *
 * What moves (the wheel, its cabins, its lights and their gleam on the water) is one `dyn` part; where a
 * cabin is at a moment is a plain function of the time, shared with src/engine/world/wheel.ts, which
 * seats the riders.
 */
import * as THREE from 'three';
import { Geo, type Paint, type V3 } from '../kit/geo';
import { FX, MAT } from '../kit/material';
import { TAU, hash01, lerp } from '../kit/math';
import { CREAM, GOLD, INK, ROPE, WOOD, WOOD_D, WOOD_L, blossom, flip, grad, lantern, lbox, lighten, mix, numP, pbox, shade } from './props/common';
import { defineModels, type Dyn, type Model } from './types';

/** Measures shared with the scene: deck top, hub height, radius, the plane the cabins turn in, seconds a turn. */
export const WHEEL = { deck: 0.62, hub: 7.25, r: 4.6, z: -0.55, turn: 40, cabins: 8, /** From a cabin's hinge down to its seat, and to its floor. */ seat: 1.36, floor: 1.72 } as const;
/** The finished wheel's angle at time `t` (rad; cabin 0 is at the bottom at 0). */
export const wheelAngle = (t: number): number => (t / WHEEL.turn) * TAU;
/** Where the hinge of cabin `i` is when the wheel stands at `a` (model space). */
export const cabinAt = (i: number, a: number, out: THREE.Vector3): THREE.Vector3 => {
  const q = a + (i / WHEEL.cabins) * TAU;
  return out.set(Math.sin(q) * WHEEL.r, WHEEL.hub - Math.cos(q) * WHEEL.r, WHEEL.z);
};
/** A cabin's own slow swing. */
export const cabinSwing = (i: number, t: number): number => Math.sin(t * 0.9 + i * 1.7) * 0.035;

const PINK = '#FF9CC0', LILAC = '#C9B4F4', VIOLET = '#A993EA', AQUA = '#7FD8DC', LEMON = '#FFE27A', MINT = '#A9E8BC', PEACH = '#FFC29A', SKY = '#A8DDF5', CORAL = '#FF8F86', LEAF = '#7FD494';
export const CABIN_COLORS = [PINK, PEACH, CORAL, '#FF7F92', SKY, LEMON, '#FFAE62', LEAF];

// ───────────────────────── cabins ─────────────────────────

const LIP = -1.12;
/** A round tub with a thick rim, `ribs` waves round it (0 = smooth); profile = its outside from the bottom up. */
function tub(g: Geo, out: [number, number][], c: Paint, inner: string, ribs = 0, depth = 0.05): void {
  const seg = ribs ? ribs * 6 : 28;
  const o = new THREE.LatheGeometry(new THREE.CatmullRomCurve3(out.map(p => new THREE.Vector3(p[0], p[1], 0))).getPoints(9).map(p => new THREE.Vector2(Math.max(0.001, p.x), p.y)), seg);
  if (ribs) {
    const P = o.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), z = P.getZ(i), k = 1 + depth * (Math.abs(Math.sin((Math.atan2(x, z) * ribs) / 2)) - 0.6);
      P.setXYZ(i, x * k, P.getY(i), z * k);
    }
    o.computeVertexNormals();
  }
  g.add(o, { c, glow: 0.16 });
  const [rr, ry] = out[out.length - 1]!;
  g.hoop(rr - 0.035, 0.055, { at: [0, ry, 0], rot: [Math.PI / 2, 0, 0], c: lighten(inner, 0.3), glow: 0.35 }, 28, 7);
  // the inside, down to a round bench with a cushion
  g.add(flip(new THREE.CylinderGeometry(rr - 0.05, rr - 0.1, 0.34, 24, 1, true)), { at: [0, ry - 0.17, 0], c: { y: [shade(inner, 0.18), inner] }, glow: 0.4 });
  g.cyl(rr - 0.1, rr - 0.1, 0.1, { at: [0, -WHEEL.seat - 0.05, 0], c: { y: [shade(inner, 0.12), lighten(inner, 0.25)] }, glow: 0.5 }, 24);
}

/** Two slim posts at the sides, from the rim to the roof, and the hinge on top. */
function posts(g: Geo, r: number, top: number, c: string): void {
  for (const s of [-1, 1]) g.tube([[s * r, LIP, -0.05], [s * (r + 0.02), (LIP + top) / 2, -0.07], [s * r * 0.82, top, -0.05]], 0.032, { c }, 8, 6);
  g.cyl(0.05, 0.07, 0.16, { at: [0, -0.03, 0], c: GOLD }, 10);
  g.ball(0.085, { at: [0, 0.03, 0], c: { y: [shade(GOLD, 0.15), LEMON] } }, 12);
}

const smile = (g: Geo, at: V3, k: number, asleep = false): void => {
  for (const s of [-1, 1]) {
    if (asleep) g.hoop(0.05 * k, 0.014 * k, { at: [at[0] + s * 0.13 * k, at[1], at[2]], rot: [0, 0, Math.PI], c: INK }, 10, 5, Math.PI);
    else { g.ball(1, { at: [at[0] + s * 0.13 * k, at[1], at[2]], s: [0.04 * k, 0.052 * k, 0.025 * k], c: INK }, 10); g.ball(0.015 * k, { at: [at[0] + s * 0.13 * k + 0.012 * k, at[1] + 0.02 * k, at[2] + 0.02 * k], c: '#FFFDF8' }, 6); }
    g.ball(1, { at: [at[0] + s * 0.21 * k, at[1] - 0.06 * k, at[2] - 0.01 * k], s: [0.045 * k, 0.027 * k, 0.015 * k], c: '#FF9CB4' }, 8);
  }
  g.hoop(0.04 * k, 0.012 * k, { at: [at[0], at[1] - 0.035 * k, at[2]], rot: [0, 0, Math.PI], c: INK }, 10, 5, Math.PI);
};

/** The eight cabins, each its own thing: hinge at the origin, hanging down, open at the front. */
export function cabin(i: number): Geo {
  const g = new Geo(), c = CABIN_COLORS[i % 8]!, b = -WHEEL.floor - 0.1;
  switch (i % 8) {
    case 0: { // a teacup under a sugar-pink lid
      tub(g, [[0.02, b], [0.3, b], [0.36, b + 0.08], [0.6, b + 0.24], [0.7, LIP - 0.18], [0.74, LIP]], { y: [shade(c, 0.1), c] }, CREAM);
      g.cyl(0.62, 0.42, 0.06, { at: [0, b - 0.02, 0], c: { y: [shade(CREAM, 0.1), CREAM] } }, 28);
      g.hoop(0.17, 0.05, { at: [0.82, LIP - 0.26, 0], s: [1, 1.15, 1], c }, 18, 8);
      for (let k = 0; k < 7; k++) { const q = (k / 7) * TAU; blossom(g, [Math.sin(q) * 0.71, LIP - 0.3, Math.cos(q) * 0.71], k % 2 ? LEMON : CREAM, 0.075); }
      posts(g, 0.66, -0.3, CREAM);
      g.dome(0.78, { at: [0, -0.34, 0], s: [1, 0.36, 1], c: { y: [shade(c, 0.06), lighten(c, 0.2)] } }, 28);
      g.hoop(0.77, 0.045, { at: [0, -0.33, 0], rot: [Math.PI / 2, 0, 0], c: CREAM, glow: 0.7 }, 28, 7);
      break;
    }
    case 1: { // a scallop shell
      tub(g, [[0.05, b], [0.36, b + 0.05], [0.62, b + 0.26], [0.72, LIP - 0.16], [0.75, LIP]], { y: [shade(c, 0.12), lighten(c, 0.12)] }, '#FFE9DC', 12, 0.12);
      posts(g, 0.66, -0.34, '#FFE9DC');
      for (let k = 0; k < 9; k++) {
        const q = ((k - 4) / 4) * 1.12, L = 0.74 - Math.abs(k - 4) * 0.02;
        g.ball(1, { at: [Math.sin(q) * L * 0.55, -0.5 + Math.cos(q) * L * 0.55, -0.1 - Math.abs(q) * 0.05], rot: [0, 0, -q], s: [0.14, L * 0.55, 0.16], c: k % 2 ? lighten(c, 0.22) : c }, 12);
      }
      g.ball(0.13, { at: [0, -0.46, 0.08], c: { y: ['#EADFF8', '#FFFDF8'] }, glow: 1.1 }, 14);
      g.dome(0.7, { at: [0, -0.46, 0], s: [1, 0.3, 1], c: { y: [shade(c, 0.08), c] } }, 24);
      break;
    }
    case 2: { // a mushroom
      tub(g, [[0.02, b], [0.42, b], [0.58, b + 0.12], [0.62, LIP - 0.25], [0.66, LIP]], { y: [shade(CREAM, 0.14), CREAM] }, '#FFE3C8');
      for (let k = 0; k < 5; k++) { const q = -0.9 + k * 0.45; g.ball(1, { at: [Math.sin(q) * 0.6, b + 0.1 + (k % 2) * 0.05, Math.cos(q) * 0.6], s: [0.09, 0.05, 0.04], c: LEAF }, 8); }
      posts(g, 0.6, -0.38, CREAM);
      g.dome(0.92, { at: [0, -0.44, 0], s: [1, 0.56, 1], c: { y: [shade(c, 0.1), lighten(c, 0.08)] } }, 30);
      g.hoop(0.86, 0.07, { at: [0, -0.44, 0], rot: [Math.PI / 2, 0, 0], c }, 30, 8);
      for (let k = 0; k < 8; k++) { const q = (k / 8) * TAU, up = k % 2 ? 0.52 : 1.0; g.ball(1, { at: [Math.sin(q) * 0.92 * Math.cos(up), -0.44 + Math.sin(up) * 0.52, Math.cos(q) * 0.92 * Math.cos(up)], s: [0.12, 0.09, 0.12], c: '#FFFDF8', glow: 0.8 }, 10); }
      break;
    }
    case 3: { // a strawberry
      tub(g, [[0.02, b - 0.06], [0.24, b], [0.52, b + 0.24], [0.72, LIP - 0.22], [0.72, LIP]], { y: [shade(c, 0.12), c] }, '#FFD9DC');
      for (let k = 0; k < 16; k++) { const row = k % 2, q = (k / 16) * TAU + 0.2, y = row ? LIP - 0.2 : LIP - 0.4, r = row ? 0.735 : 0.655; g.ball(1, { at: [Math.sin(q) * r, y, Math.cos(q) * r], s: [0.032, 0.045, 0.02], rot: [0, q, 0], c: LEMON, glow: 0.7 }, 8); }
      posts(g, 0.63, -0.34, LEAF);
      g.dome(0.66, { at: [0, -0.4, 0], s: [1, 0.42, 1], c: { y: [shade(LEAF, 0.1), LEAF] } }, 24);
      for (let k = 0; k < 7; k++) { const q = (k / 7) * TAU; g.blade([[Math.sin(q) * 0.3, -0.2, Math.cos(q) * 0.3], [Math.sin(q) * 0.72, -0.3, Math.cos(q) * 0.72], [Math.sin(q) * 0.98, -0.5, Math.cos(q) * 0.98]], t => 0.2 * Math.sin(Math.PI * Math.min(1, 0.25 + t * 0.75)), 0.035, { c: { y: ['#5DBE7E', '#8FE0A0'] } }, 7); }
      break;
    }
    case 4: { // a little cloud
      tub(g, [[0.02, b], [0.4, b + 0.02], [0.62, b + 0.2], [0.68, LIP - 0.15], [0.68, LIP]], { y: [c, '#FFFFFF'] }, '#EAF6FF');
      for (let k = 0; k < 11; k++) { const q = (k / 11) * TAU, r = 0.17 + hash01(k * 3.7) * 0.07; g.ball(r, { at: [Math.sin(q) * 0.64, b + 0.28 + (k % 2) * 0.1, Math.cos(q) * 0.64], c: { y: [c, '#FFFFFF'] } }, 12); }
      smile(g, [0, LIP - 0.3, 0.86], 0.95, true);
      posts(g, 0.62, -0.36, '#FFFFFF');
      for (const [x, y, z, r] of [[0, -0.2, 0, 0.36], [-0.42, -0.32, 0.04, 0.27], [0.42, -0.32, 0.04, 0.28], [-0.2, -0.3, 0.32, 0.25], [0.22, -0.3, 0.32, 0.24], [0, -0.32, -0.34, 0.28], [-0.7, -0.4, 0, 0.17], [0.7, -0.4, 0, 0.17]] as const) g.ball(r, { at: [x, y, z], s: [1, 0.78, 1], c: { y: [mix(c, '#FFFFFF', 0.35), '#FFFFFF'] }, glow: 0.25 }, 14);
      break;
    }
    case 5: { // a star
      tub(g, [[0.02, b], [0.4, b + 0.02], [0.64, b + 0.2], [0.7, LIP - 0.15], [0.7, LIP]], { y: [shade(c, 0.1), c] }, '#FFF6D2');
      g.star(0.36, 0.13, { at: [0, LIP - 0.36, 0.68], c: { y: ['#FFFDF2', '#FFFFFF'] }, glow: 0.4 });
      smile(g, [0, LIP - 0.36, 0.77], 0.62);
      posts(g, 0.64, -0.36, '#FFF6D2');
      g.star(1.02, 0.3, { at: [0, -0.3, 0], rot: [-Math.PI / 2 + 0.16, 0, 0], c: { y: [c, '#FFF0A8'] }, glow: 0.5 }, 5, 0.6, 0.24);
      break;
    }
    case 6: { // a pumpkin
      tub(g, [[0.03, b], [0.42, b + 0.01], [0.68, b + 0.22], [0.76, LIP - 0.2], [0.7, LIP]], { y: [shade(c, 0.14), c] }, '#FFE3B8', 10, 0.14);
      posts(g, 0.62, -0.34, '#6CCB7C');
      const dome = new THREE.SphereGeometry(0.8, 60, 10, 0, TAU, 0, Math.PI / 2), P = dome.getAttribute('position') as THREE.BufferAttribute;
      for (let k = 0; k < P.count; k++) { const x = P.getX(k), z = P.getZ(k), y = P.getY(k), m = 1 + 0.14 * (Math.abs(Math.sin(Math.atan2(x, z) * 5)) - 0.6); P.setXYZ(k, x * m, y * 0.5 - (y > 0.72 ? (y - 0.72) * 0.9 : 0), z * m); }
      dome.computeVertexNormals();
      g.add(dome, { at: [0, -0.42, 0], c: { y: [shade(c, 0.1), lighten(c, 0.1)] } });
      g.hoop(0.7, 0.05, { at: [0, -0.42, 0], rot: [Math.PI / 2, 0, 0], c: '#FFE3B8', glow: 0.7 }, 28, 6);
      g.tube([[0.12, -0.14, 0.1], [0.34, -0.02, 0.2], [0.42, -0.16, 0.34], [0.3, -0.12, 0.44]], 0.026, { c: '#6CCB7C' }, 12, 6);
      g.blade([[0.06, -0.08, 0.02], [-0.26, 0.02, 0.18], [-0.56, -0.16, 0.26]], t => 0.17 * Math.sin(Math.PI * (0.15 + t * 0.85)), 0.03, { c: { y: ['#5DBE7E', '#8FE0A0'] } }, 7);
      break;
    }
    default: { // a pea pod
      tub(g, [[0.02, b], [0.4, b + 0.02], [0.66, b + 0.2], [0.73, LIP - 0.18], [0.71, LIP]], { y: [shade(c, 0.12), c] }, '#E4F8D2');
      g.blade([[-0.62, LIP - 0.2, 0.5], [-0.3, LIP - 0.42, 0.72], [0.3, LIP - 0.42, 0.72], [0.62, LIP - 0.2, 0.5]], t => 0.19 * Math.sin(Math.PI * (0.06 + t * 0.88)), 0.07, { c: { y: ['#5DBE7E', '#6CCB7C'] } }, 14, [0, 0.4, 1]);
      for (const k of [-1, 0, 1]) g.ball(0.125 - Math.abs(k) * 0.02, { at: [k * 0.24, LIP - 0.37 + Math.abs(k) * 0.05, 0.75 - Math.abs(k) * 0.05], c: { y: ['#A8E88C', '#D9F7B4'] }, glow: 0.45 }, 14);
      posts(g, 0.64, -0.2, '#E4F8D2');
      for (const s of [-1, 1]) g.blade([[0, -0.16, 0], [s * 0.5, -0.12, 0.02], [s * 1.02, -0.44, 0.04]], t => 0.56 * Math.sin(Math.PI * Math.min(0.97, 0.42 + t * 0.55)), 0.05, { c: { y: [shade(c, 0.08), '#A9E8A0'] } }, 9);
      g.tube([[0, -0.1, 0.1], [0.12, 0.08, 0.22], [0.26, 0.02, 0.28], [0.2, -0.08, 0.3]], 0.024, { c: '#5DBE7E' }, 12, 6);
    }
  }
  return g;
}

// ───────────────────────── wheel ─────────────────────────

const at2 = (q: number, r: number, z: number): V3 => [Math.sin(q) * r, -Math.cos(q) * r, z];

/** The rim, its spokes and a flower where each cabin hangs (hub at the origin). `bare` = only the frame, still in wood. */
function rim(bare: boolean): Geo {
  const g = new Geo(), R = WHEEL.r, back = -0.86;
  const n = 32;
  for (let i = 0; i < n; i++) g.hoop(R, 0.15, { at: [0, 0, back], rot: [0, 0, (i / n) * TAU], c: i % 2 ? CREAM : bare ? WOOD_L : PINK }, 4, 8, TAU / n + 0.004);
  g.hoop(R * 0.62, 0.09, { at: [0, 0, back], c: bare ? WOOD_L : LILAC }, 64, 7);
  g.hoop(R * 0.8, 0.05, { at: [0, 0, back], c: bare ? WOOD_L : AQUA }, 64, 6);
  for (let i = 0; i < 16; i++) {
    const q = (i / 16) * TAU, main = i % 2 === 0;
    g.tube([at2(q, 0.3, back), at2(q, R * 0.5, back), at2(q, main ? R : R * 0.8, back)], main ? 0.09 : 0.05, { c: main ? (bare ? WOOD_L : CREAM) : bare ? WOOD_L : LILAC }, 4, 7);
    if (!main) {
      // a scallop between two spokes
      const a = q - TAU / 16, b = q + TAU / 16;
      g.tube([at2(a, R * 0.985, back), at2(q, R * 0.8, back), at2(b, R * 0.985, back)], 0.045, { c: bare ? WOOD_L : MINT }, 12, 6);
    }
  }
  for (let i = 0; i < 8; i++) {
    const q = (i / 8) * TAU, p = at2(q, R, 0), c = CABIN_COLORS[i]!;
    // the arm a cabin hangs from
    g.cyl(0.075, 0.075, -back, { at: [p[0], p[1], back / 2], rot: [Math.PI / 2, 0, 0], c: GOLD }, 10);
    if (!bare) {
      const f = new Geo();
      for (let k = 0; k < 6; k++) { const w = (k / 6) * TAU; f.ball(1, { at: [Math.cos(w) * 0.2, Math.sin(w) * 0.2, 0], s: [0.15, 0.15, 0.08], c }, 10); }
      f.ball(0.13, { c: LEMON }, 10);
      g.merge(f, { at: [p[0], p[1], back + 0.2], rot: [0, 0, 0] });
    }
    // a bead half way out
    const m = at2(q, R * 0.62, back + 0.06);
    g.ball(0.15, { at: m, c: bare ? GOLD : c }, 12);
  }
  g.cyl(0.62, 0.62, 0.3, { at: [0, 0, back], rot: [Math.PI / 2, 0, 0], c: bare ? WOOD : VIOLET }, 28);
  return g;
}

/** Legs behind the wheel, axle, and (once painted) the big smiling star of the hub, which does not turn. */
function legs(g: Geo, s: Geo, painted: boolean): void {
  const H = WHEEL.hub, D = WHEEL.deck, z0 = WHEEL.z - 1.35, z1 = WHEEL.z - 2.15;
  const main = painted ? VIOLET : WOOD_L, light = painted ? LILAC : CREAM;
  for (const z of [z0, z1]) for (const k of [-1, 1]) {
    const foot: V3 = [k * 2.75, D, z], top: V3 = [k * 0.12, H, z];
    g.taper([foot, [lerp(foot[0], top[0], 0.5), lerp(D, H, 0.5), z], top], t => 0.24 - 0.07 * t, { c: { y: [main, light] } }, 6, 9);
    for (const u of [0.16, 0.42, 0.68]) g.ball(1, { at: [lerp(foot[0], top[0], u), lerp(D, H, u), z], s: [0.29 - u * 0.09, 0.09, 0.29 - u * 0.09], c: painted ? LEMON : WOOD }, 12);
  }
  for (const u of [0.24, 0.55]) {
    const x = lerp(2.75, 0.12, u), y = lerp(D, H, u);
    g.cyl(0.09, 0.09, x * 2, { at: [0, y, z0], rot: [0, 0, Math.PI / 2], c: light }, 8);
    for (const k of [-1, 1]) g.cyl(0.07, 0.07, z0 - z1, { at: [k * x, y, (z0 + z1) / 2], rot: [Math.PI / 2, 0, 0], c: light }, 8);
  }
  g.cyl(0.2, 0.2, 1.7, { at: [0, H, WHEEL.z - 1.5], rot: [Math.PI / 2, 0, 0], c: GOLD }, 16);
  if (painted) {
    s.star(1.12, 0.34, { at: [0, H, WHEEL.z - 0.5], c: { y: ['#FFCB52', '#FFEFA0'] }, glow: 0.7 }, 5, 0.62, 0.26);
    smile(s, [0, H - 0.02, WHEEL.z - 0.29], 1.75);
  } else g.ball(0.34, { at: [0, H, WHEEL.z - 0.6], s: [1, 1, 0.6], c: GOLD }, 16);
}

/** Four chubby feet for the legs: cream sponge and pink icing, with a golden bolt. */
function feet(g: Geo): void {
  for (const z of [WHEEL.z - 1.35, WHEEL.z - 2.15]) for (const k of [-1, 1]) {
    g.cyl(0.46, 0.54, 0.3, { at: [k * 2.75, WHEEL.deck + 0.15, z], c: { y: ['#F1D9B8', CREAM] } }, 20);
    g.cyl(0.37, 0.43, 0.16, { at: [k * 2.75, WHEEL.deck + 0.36, z], c: { y: [PINK, '#FFC4DA'] } }, 20);
  }
  lbox(g, 5.2, 0.2, 0.3, { at: [0, WHEEL.deck + 0.12, WHEEL.z - 1.35], c: grad(LILAC, 0.1) }, 0.08);
}

/** The wooden stage over the shallow water, on its piles. */
function deck(g: Geo, s: Geo): void {
  const W = 8.6, D = 6, n = 12, pd = D / n, y = WHEEL.deck;
  for (let i = 0; i < n; i++) {
    const w = W - (i % 3) * 0.06 - (i === 0 || i === n - 1 ? 0.5 : i === 1 || i === n - 2 ? 0.14 : 0);
    pbox(g, w, 0.14, pd - 0.035, { at: [0, y - 0.07, -D / 2 + pd * (i + 0.5)], c: grad(i % 2 ? WOOD_L : lighten(WOOD, 0.14), 0.1) });
  }
  for (const k of [-1, 1]) lbox(g, 0.18, 0.2, D - 0.3, { at: [k * (W / 2 - 0.3), y - 0.2, 0], c: grad(WOOD_D, 0.1) }, 0.04);
  for (const z of [-2.7, -0.9, 0.9, 2.6]) for (const k of [-1, -0.34, 0.34, 1]) g.cyl(0.13, 0.15, 1.9, { at: [k * (W / 2 - 0.25), y - 1.05, z], c: { y: [shade(WOOD_D, 0.25), WOOD] } }, 8, true);
  // a low rail of rope on the sea side
  const rail: V3[] = [[W / 2 - 0.25, 0, -0.4], [W / 2 - 0.25, 0, -2.75], [W / 6, 0, -2.75], [-W / 6, 0, -2.75], [-W / 2 + 0.25, 0, -2.75], [-W / 2 + 0.25, 0, -0.9], [-W / 2 + 0.25, 0, 0.9], [-W / 2 + 0.25, 0, 2.6]];
  rail.forEach(([x, , z], i) => {
    g.cyl(0.085, 0.1, 0.62, { at: [x, y + 0.31, z], c: grad(WOOD, 0.14) }, 8);
    g.ball(0.115, { at: [x, y + 0.64, z], s: [1, 0.7, 1], c: [PINK, LEMON, MINT, SKY][i % 4]! }, 10);
    const q = rail[i + 1];
    if (q) s.tube([[x, y + 0.5, z], [(x + q[0]) / 2, y + 0.36, (z + q[2]) / 2], [q[0], y + 0.5, q[2]]], 0.026, { c: ROPE }, 8, 4);
  });
}

/** Castor's things: tools, planks, a tarp, the sign. Fewer of them as the work goes on. */
function site(g: Geo, s: Geo, stage: number): void {
  const y = WHEEL.deck;
  // the sign, with a small wheel painted on it
  const sx = -3.35, sz = 1.75;
  for (const k of [-1, 1]) g.cyl(0.06, 0.07, 1.25, { at: [sx + k * 0.44, y + 0.62, sz], c: grad(WOOD, 0.14) }, 8);
  pbox(g, 1.26, 0.86, 0.1, { at: [sx, y + 1.12, sz + 0.03], c: grad(CREAM, 0.08) });
  for (const k of [-1, 1]) pbox(g, 1.36, 0.09, 0.13, { at: [sx, y + 1.12 + k * 0.42, sz + 0.03], c: WOOD_L });
  s.hoop(0.27, 0.032, { at: [sx, y + 1.12, sz + 0.1], c: PINK }, 24, 6);
  for (let i = 0; i < 8; i++) { const q = (i / 8) * TAU; s.ball(0.062, { at: [sx + Math.sin(q) * 0.27, y + 1.12 + Math.cos(q) * 0.27, sz + 0.12], s: [1, 1, 0.5], c: CABIN_COLORS[i]! }, 8); }
  for (let i = 0; i < 4; i++) pbox(s, 0.5, 0.022, 0.02, { at: [sx, y + 1.12, sz + 0.09], rot: [0, 0, (i / 4) * Math.PI], c: LILAC });
  s.star(0.1, 0.05, { at: [sx, y + 1.12, sz + 0.12], c: LEMON });
  if (stage >= 4) return;
  // planks waiting their turn
  const rows = [3, 3, 2, 0][stage] ?? 0;
  for (let r = 0; r < rows; r++) for (let i = 0; i < 4 - r; i++) lbox(g, 2.2 - (i % 2) * 0.12, 0.12, 0.26, { at: [2.55 + (i % 2) * 0.05, y + 0.07 + r * 0.14, 1.0 + (i - (3 - r) / 2) * 0.29], rot: [0, (i % 3) * 0.02 - 0.02, 0], c: grad([WOOD_L, lighten(WOOD, 0.1), CREAM][(i + r) % 3]!, 0.1) }, 0.03);
  // the tool box, its hammer and a bucket of paint
  const bx = stage === 3 ? 3.2 : -1.55, bz = stage === 3 ? 0.7 : 0.35;
  lbox(g, 0.66, 0.34, 0.36, { at: [bx, y + 0.18, bz], c: grad(CORAL, 0.12) }, 0.06);
  g.tube([[bx - 0.24, y + 0.34, bz], [bx - 0.2, y + 0.56, bz], [bx + 0.2, y + 0.56, bz], [bx + 0.24, y + 0.34, bz]], 0.032, { c: LEMON }, 10, 6);
  g.cyl(0.035, 0.035, 0.5, { at: [bx + 0.5, y + 0.25, bz + 0.1], rot: [0.1, 0, 0.32], c: WOOD_L }, 8);
  lbox(g, 0.26, 0.13, 0.13, { at: [bx + 0.42, y + 0.5, bz + 0.12], rot: [0.1, 0, 0.32], c: grad('#B9C6E8', 0.12) }, 0.03);
  g.cyl(0.17, 0.14, 0.26, { at: [bx - 0.62, y + 0.13, bz + 0.12], c: grad(CREAM, 0.12) }, 14);
  g.cyl(0.145, 0.145, 0.03, { at: [bx - 0.62, y + 0.255, bz + 0.12], c: stage === 2 ? LILAC : PINK }, 14);
  // a big blue tarp over what is coming (the wheel's pieces)
  if (stage < 3) {
    const big = stage === 0 ? 1 : 0.8, g2 = new Geo();
    g2.dome(1, { s: [1.5 * big, 0.95 * big, 0.9 * big], c: { y: [shade('#8CC8F0', 0.14), '#B4E0FA'] } }, 30);
    for (let i = 0; i < 9; i++) { const q = (i / 9) * TAU; g2.ball(1, { at: [Math.sin(q) * 1.42 * big, 0.07, Math.cos(q) * 0.85 * big], s: [0.3, 0.1, 0.22], rot: [0, q, 0], c: '#A6D8F6' }, 10); }
    g2.hoop(0.9, 0.028, { at: [0, 0.36 * big, 0], rot: [Math.PI / 2, 0, 0], s: [1.56 * big, 0.93 * big, 1], c: ROPE }, 36, 5);
    if (stage === 0) g2.hoop(0.86 * big, 0.12, { at: [0.2, 0.62, -0.1], rot: [0.18, 0.2, 0], c: { y: [WOOD_L, CREAM] } }, 28, 7, Math.PI);
    s.merge(g2, { at: [0.35, y, -1.45], rot: [0, 0.06, 0] });
  }
  // little flags on a string: mind your step
  if (stage < 4) {
    const a: V3 = [-1.0, y + 0.72, 0.62], b: V3 = [1.25, y + 0.72, 0.62];
    if (stage < 2) {
      for (const p of [a, b]) { g.cyl(0.05, 0.06, 0.8, { at: [p[0], y + 0.4, p[2]], c: grad(CREAM, 0.1) }, 8); g.ball(0.08, { at: [p[0], y + 0.82, p[2]], c: CORAL }, 10); }
      s.tube([a, [0.12, y + 0.58, 0.62], b], 0.018, { c: ROPE }, 10, 4);
      for (let i = 0; i < 6; i++) { const u = (i + 0.5) / 6, x = lerp(a[0], b[0], u), h = y + 0.72 - 0.14 * Math.sin(Math.PI * u); s.cone(0.085, 0.17, { at: [x, h - 0.09, 0.62], rot: [Math.PI, 0, 0], s: [1, 1, 0.3], c: [PINK, LEMON, MINT, SKY][i % 4]! }, 4); }
    }
  }
  // a ladder against the frame while the wheel is being put together
  if (stage === 2) {
    for (const k of [-1, 1]) g.cyl(0.05, 0.05, 4.2, { at: [1.55 + k * 0.24, y + 2.05, -1.35], rot: [-0.14, 0, 0.3], c: grad(LEMON, 0.1) }, 8);
    for (let i = 0; i < 9; i++) { const v = -1.8 + i * 0.45; g.cyl(0.035, 0.035, 0.5, { at: [1.55 - v * Math.sin(0.3), y + 2.05 + v * Math.cos(0.3), -1.35 - v * 0.135], rot: [0, 0, Math.PI / 2 + 0.3], c: WOOD_L }, 7); }
  }
}

/** The finished front: two flower posts with an arch, flower pots, a pair of lanterns. */
function welcome(g: Geo, s: Geo): void {
  const y = WHEEL.deck, z = 0.45;
  for (const k of [-1, 1]) {
    const x = k * 3.7;
    g.cyl(0.3, 0.24, 0.36, { at: [x, y + 0.18, z], c: grad(k < 0 ? AQUA : PINK, 0.12) }, 18);
    s.ball(0.3, { at: [x, y + 0.44, z], s: [1, 0.7, 1], c: { y: ['#6CCB7C', '#9BE08A'] } }, 14);
    for (let i = 0; i < 6; i++) { const q = (i / 6) * TAU; blossom(s, [x + Math.sin(q) * 0.2, y + 0.6 + (i % 2) * 0.05, z + Math.cos(q) * 0.2], [PINK, LEMON, LILAC][i % 3]!, 0.09); }
    g.cyl(0.05, 0.06, 1.5, { at: [k * 3.98, y + 0.75, z + 0.75], c: grad(LILAC, 0.1) }, 8);
    lantern(g, [k * 3.98, y + 1.55, z + 0.75], 0.17, 1.4, GOLD);
  }
}

// ───────────────────────── lights ─────────────────────────

interface Bulb { p: V3; c: string; /** 0–1 round the wheel. */ ph: number; /** 0 at the hub … 1 at the rim. */ rad: number; r?: number }

/** Every bulb of the wheel, hub at the origin, in the wheel's plane. */
function bulbs(): Bulb[] {
  const out: Bulb[] = [], R = WHEEL.r, z = -0.68;
  const cols = ['#FF8FC0', '#FFD25E', '#7FE3C8', '#8EC8FF', '#C8A8FF', '#FFAE72'];
  const ring = (n: number, r: number, zz: number, size: number, c: (i: number) => string): void => { for (let i = 0; i < n; i++) out.push({ p: at2((i / n) * TAU, r, zz), c: c(i), ph: i / n, rad: r / R, r: size }); };
  ring(64, R, z, 0.085, i => (i % 2 ? '#FFF3C4' : cols[Math.floor(i / 2) % 6]!));
  ring(40, R * 0.8, -0.8, 0.055, i => cols[(i + 2) % 6]!);
  ring(32, R * 0.62, -0.75, 0.07, i => (i % 2 ? '#FFF3C4' : cols[(i / 2) % 6]!));
  for (let s = 0; s < 8; s++) for (let i = 0; i < 9; i++) { const u = 0.17 + i * 0.092; out.push({ p: at2((s / 8) * TAU, R * u, -0.75), c: cols[s % 6]!, ph: s / 8, rad: u, r: 0.065 }); }
  return out;
}

const PATTERN = /* glsl */ `
uniform float uTime; uniform float uGlow;
attribute vec3 aP; attribute vec3 aC; attribute vec3 aK; // phase, radius, size
attribute vec2 corner;
varying vec2 vQ; varying vec3 vC; varying float vOn;
// five dances of eight seconds each, one melting into the next
float dance( float n, float t ) {
  float ph = aK.x, r = aK.y;
  if ( n < 0.5 ) return smoothstep( 0.35, 1.0, sin( ( ph * 4.0 - t * 0.5 ) * 6.2832 ) * 0.5 + 0.5 );                 // four comets round it
  if ( n < 1.5 ) return smoothstep( 0.2, 1.0, sin( ( r * 1.6 - t * 0.55 ) * 6.2832 ) * 0.5 + 0.5 );                    // rings going out
  if ( n < 2.5 ) return smoothstep( 0.25, 1.0, sin( ( ph * 2.0 + r * 0.9 - t * 0.35 ) * 6.2832 ) * 0.5 + 0.5 );        // a spiral
  if ( n < 3.5 ) return smoothstep( 0.3, 0.9, sin( t * 3.0 + fract( sin( ph * 91.7 + r * 47.3 ) * 437.5 ) * 6.2832 ) * 0.5 + 0.5 ); // twinkling
  return 0.55 + 0.45 * sin( ( ph * 8.0 + t * 0.4 ) * 6.2832 );                                                           // petals
}
float lightAt() {
  float n = uTime / 8.0, a = mod( floor( n ), 5.0 ), b = mod( a + 1.0, 5.0 );
  return mix( dance( a, uTime ), dance( b, uTime ), smoothstep( 0.86, 1.0, fract( n ) ) );
}
`;

/** The bulbs (a small round light, with its halo after dark) and, lying on the sea, their long gleam. */
function lights(): { bulbs: THREE.Mesh; gleam: THREE.Mesh; spin: { value: number }; dispose(): void } {
  const list = bulbs(), g = new THREE.InstancedBufferGeometry(), c = new THREE.Color();
  g.setAttribute('corner', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(b => b.p)), 3));
  g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(b => c.set(b.c).toArray())), 3));
  g.setAttribute('aK', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(b => [b.ph, b.rad, b.r ?? 0.07])), 3));
  g.instanceCount = list.length;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), WHEEL.r + 6);
  const spin = { value: 0 };
  const uniforms = { uTime: FX.uTime, uGlow: FX.uGlow, uSpin: spin };
  const common = { uniforms, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
  const bulbMat = new THREE.ShaderMaterial({
    ...common,
    vertexShader: PATTERN + /* glsl */ `
varying float vSoft; // the halos are gentler from close by (up in a cabin)
void main() {
  vOn = lightAt(); vC = aC; vQ = corner * 5.0;
  vec4 mv = modelViewMatrix * vec4( aP, 1.0 );
  mv.xy += corner * aK.z * 5.0;
  vSoft = mix( 0.3, 1.0, smoothstep( 4.0, 15.0, -mv.z ) );
  mv.xyz -= normalize( mv.xyz ) * 0.3; // (its halo lies over the rim, never cut by it)
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: /* glsl */ `
uniform float uGlow; varying vec2 vQ; varying vec3 vC; varying float vOn; varying float vSoft;
void main() {
  float d = length( vQ );
  if ( d > 5.0 ) discard;
  float core = 1.0 - smoothstep( 0.82, 1.08, d );
  vec3 day = mix( vC, vec3( 1.0 ), 0.25 + 0.35 * smoothstep( 0.7, 0.0, length( vQ - vec2( -0.3, 0.35 ) ) ) );
  vec3 lit = mix( vC * ( 0.5 + 0.7 * vOn ), mix( vC, vec3( 1.0, 0.98, 0.9 ), 0.7 ), vOn * ( 1.0 - 0.45 * d ) );
  float halo = exp( -d * d * 0.32 ) * ( 0.1 + 0.46 * vOn ) * vSoft * uGlow * ( 1.0 - smoothstep( 3.4, 5.0, d ) );
  gl_FragColor = vec4( mix( day, lit, uGlow ) * core + vC * halo, core );
  #include <colorspace_fragment>
}`,
  });
  const gleamMat = new THREE.ShaderMaterial({
    ...common, uniforms: { ...uniforms },
    // Each light lies on the water on the line between it and the eye, as a real one does (nearer the wheel
    // than it should, so the shore does not hide them), stretched towards us.
    vertexShader: 'uniform float uSpin;\n' + PATTERN + /* glsl */ `
varying float vZ; varying float vNear;
void main() {
  vOn = lightAt(); vC = aC; vQ = corner;
  float cs = cos( uSpin ), sn = sin( uSpin );
  vec3 l = ( modelMatrix * vec4( aP.x * cs - aP.y * sn, aP.x * sn + aP.y * cs + ${WHEEL.hub.toFixed(2)}, aP.z + ${WHEEL.z.toFixed(2)}, 1.0 ) ).xyz;
  vec2 to = cameraPosition.xz - l.xz;
  float k = l.y / ( l.y + cameraPosition.y ) * 0.62;
  vec2 dir = normalize( to ), side = vec2( -dir.y, dir.x );
  vec2 q = l.xz + to * k + side * corner.x * aK.z * 2.6 + dir * corner.y * ( 0.5 + l.y * 0.07 );
  q += side * sin( q.y * 5.0 + uTime * 1.7 ) * 0.07;
  vZ = q.y;
  if ( aK.y < 0.95 ) { gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 ); return; } // (the rim's are enough: all of them together would be white)
  vNear = 0.12 + 0.88 * smoothstep( 7.0, 20.0, length( to ) );
  gl_Position = projectionMatrix * viewMatrix * vec4( q.x, 0.05, q.y, 1.0 );
}`,
    fragmentShader: /* glsl */ `
uniform float uGlow; uniform float uTime; varying vec2 vQ; varying vec3 vC; varying float vOn; varying float vZ; varying float vNear;
void main() {
  float a = ( 1.0 - vQ.x * vQ.x ) * ( 1.0 - vQ.y * vQ.y );
  float wave = 0.45 + 0.55 * sin( vZ * 11.0 - uTime * 2.1 + vC.r * 4.0 );
  // (many lie on one another: each is faint and strong in colour, so the sum keeps its colour instead of turning white)
  gl_FragColor = vec4( pow( vC, vec3( 1.7 ) ) * a * a * max( wave, 0.0 ) * ( 0.05 + 0.2 * vOn ) * vNear * uGlow, 0.0 );
  #include <colorspace_fragment>
}`,
  });
  const bulbMesh = new THREE.Mesh(g, bulbMat), gleam = new THREE.Mesh(g, gleamMat);
  bulbMesh.frustumCulled = gleam.frustumCulled = true;
  bulbMesh.renderOrder = 4; gleam.renderOrder = 1;
  gleam.onBeforeRender = () => undefined;
  return { bulbs: bulbMesh, gleam, spin, dispose: () => { g.dispose(); bulbMat.dispose(); gleamMat.dispose(); } };
}

/** The part that moves, for a wheel at this stage (2 = the bare frame, still). */
function turning(stage: number): Dyn {
  const obj = new THREE.Group(), spin = new THREE.Group();
  spin.position.set(0, WHEEL.hub, WHEEL.z);
  const wheel = new THREE.Mesh(rim(stage < 3).build(), MAT.soft);
  wheel.castShadow = true;
  spin.add(wheel); obj.add(spin);
  const cabins: THREE.Mesh[] = [];
  if (stage >= 3) for (let i = 0; i < WHEEL.cabins; i++) {
    const m = new THREE.Mesh(cabin(i).build(), MAT.soft);
    m.castShadow = true;
    cabins.push(m); obj.add(m);
  }
  const L = stage >= 4 ? lights() : null;
  if (L) { spin.add(L.bulbs); obj.add(L.gleam); }
  const p = new THREE.Vector3();
  const update = (_dt: number, t: number): void => {
    const a = stage >= 4 ? wheelAngle(t) : 0;
    spin.rotation.z = a;
    if (L) { L.spin.value = a; L.gleam.visible = FX.uGlow.value > 0.04; }
    cabins.forEach((m, i) => { m.position.copy(cabinAt(i, a, p)); m.rotation.z = stage >= 4 ? cabinSwing(i, t) : 0; });
  };
  update(0, 0);
  return { obj, update };
}

function townWheel(stage: number): Model {
  const g = new Geo(), s = new Geo();
  deck(g, s);
  site(g, s, stage);
  if (stage >= 1) feet(g);
  if (stage >= 2) legs(g, s, stage >= 3);
  if (stage >= 4) welcome(g, s);
  const cols: [number, number, number][] = [];
  for (let x = -3.6; x <= 3.7; x += 0.9) cols.push([x, -1.2, 1.0]); // nobody walks under the wheel
  return {
    hard: g, soft: s,
    colliders: [...cols, [-3.35, 1.75, 0.35], [2.6, 1.0, 0.55]],
    ...(stage >= 2 ? { dyn: () => turning(stage) } : {}),
    thumb: { y: 5, zoom: 0.8 },
  };
}

/** One cabin by itself, standing on the ground (for pictures). */
function cabinModel(i: number): Model {
  const s = new Geo(), c = cabin(i);
  s.merge(c, { at: [0, WHEEL.floor + 0.16, 0] });
  return { soft: s };
}

defineModels({
  town_wheel: p => townWheel(Math.max(0, Math.min(4, Math.round(numP(p, 'stage', 0))))),
  wheel_cabin: p => cabinModel(Math.max(0, Math.round(numP(p, 'i', 0)))),
});

/** How far a stage's show reaches up (its dust and hammering). */
export const stageHeight = (stage: number): number => [0.8, 1.2, WHEEL.hub, WHEEL.hub + WHEEL.r, WHEEL.hub + WHEEL.r][stage] ?? 1;

