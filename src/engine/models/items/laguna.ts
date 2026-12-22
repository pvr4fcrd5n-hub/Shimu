/**
 * Laguna Cristal finds: a water lily, a flower of crystal, three small animals that shine, the two fruits of the
 * puff trees and four treasures of the shore. Same scale and framing as the other finds: about 0.1–0.3 tall,
 * resting on y = 0, thumbnail looking at about half height. What is crystal is `kit/gem.ts`, so it shines at night.
 */
import * as THREE from 'three';
import { Geo, type Paint, type V3 } from '../../kit/geo';
import { crystal } from '../../kit/gem';
import { mix, type ColorLike } from '../../kit/palette';
import { GEMS, geodeBack, geodeFace } from '../props/laguna';
import { defineModels, type Model } from '../types';
import { C, WHITE, add, bead, eyes, grad, hi, lo, norm, onEllipsoid, pose, qFrom, settle, shine, spiralShell, spot } from './common';

const TAU = Math.PI * 2;
const BLUSH = '#FF9CB4';
/** Where a drop, a petal or a wing points: `a` round the middle (0 = toward the viewer), `up` over the ground. */
const toward = (a: number, up: number): V3 => [Math.sin(a) * Math.cos(up), Math.sin(up), Math.cos(a) * Math.cos(up)];

/** A thin blade of crystal from `root` along `dir`: wings and petals. */
function shard(g: Geo, root: V3, dir: V3, len: number, w: number, c: [ColorLike, ColorLike], seed: number, thin = 0.2, glow = 0.55, roll = 0): void {
  const one = new Geo();
  crystal(one, { h: len * 0.62, r: w, c, seed, tip: (len * 0.38) / w, taper: 1.05, gem: 2, glow });
  g.merge(one, { at: root, q: qFrom([0, 1, 0], norm(dir)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), roll)), s: [1, 1, thin] });
}

/** Two dot eyes, blush and a small smile on a round head that looks at +z. */
function smile(g: Geo, at: V3, r: number, eye = r * 0.27): void {
  eyes(g, [at[0], at[1] + r * 0.12, at[2] + r * 0.86], r * 0.44, eye);
  for (const s of [-1, 1]) bead(g, { at: [at[0] + s * r * 0.68, at[1] - r * 0.2, at[2] + r * 0.72], s: [r * 0.2, r * 0.14, r * 0.1], c: BLUSH }, 6, 4);
  g.hoop(r * 0.17, r * 0.05, { at: [at[0], at[1] - r * 0.1, at[2] + r * 0.98], rot: [0.15, 0, Math.PI], c: '#B0596E' }, 8, 4, Math.PI);
}

/** A thin moon standing up, open to the right: fat in the middle, pointed at its ends. */
function moon(R: number, r: number): Geo {
  const g = new Geo(), path: V3[] = [];
  for (let i = 0; i <= 10; i++) { const a = Math.PI * (0.38 + (i / 10) * 1.24); path.push([Math.cos(a) * R, Math.sin(a) * R, 0]); }
  g.taper(path, t => r * Math.pow(Math.sin(Math.PI * Math.min(0.985, Math.max(0.015, t))), 0.8), { c: '#FFF1A8', glow: 1, s: [1, 1, 0.6] }, 14, 6);
  return g;
}

defineModels({
  // ───────── flowers ─────────

  // open on its round leaf, with a drop of the lagoon on it
  water_lily: (p): Model => {
    const pc = C(p, 0, '#FF9CC8'), g = new Geo();
    const leaf = new THREE.Shape(); leaf.moveTo(0, 0); leaf.absarc(0, 0, 0.145, 0.28, TAU - 0.28, false); leaf.lineTo(0, 0);
    g.extrude(leaf, 0.012, { at: [0, 0.018, 0.0], rot: [Math.PI / 2, 0, 1.0], c: { fn: q => mix('#4FB98A', '#A6E6B4', Math.min(1, Math.hypot(q.x, q.y) / 0.14)) } }, 0.006, 22);
    for (let i = 0; i < 7; i++) { const a = 0.75 + i * 0.8, d = toward(a, 0); g.tube([[d[0] * 0.03, 0.026, d[2] * 0.03], [d[0] * 0.12, 0.026, d[2] * 0.12]], 0.0022, { c: '#C4F0CC' }, 2, 4); }
    const petal = (a: number, up: number, len: number, w: number, k: number): void => {
      const d = toward(a, up), root: V3 = [d[0] * 0.016, 0.034, d[2] * 0.016], m = add(add(root, d, len * 0.55), [0, -1, 0], len * 0.1);
      g.blade([root, m, add(root, d, len)], u => w * Math.pow(Math.sin(Math.PI * Math.min(0.985, 0.1 + u * 0.88)), 0.75), 0.006,
        { c: { fn: (_q, _n, u) => mix(mix('#FFF6EC', pc, 0.25 + k * 0.2), pc, Math.pow(u, 1.2)) } }, 7);
    };
    for (let i = 0; i < 8; i++) petal((i / 8) * TAU, 0.34, 0.115, 0.03, 0.9);
    for (let i = 0; i < 7; i++) petal((i / 7) * TAU + 0.35, 0.82, 0.098, 0.026, 0.5);
    for (let i = 0; i < 5; i++) petal((i / 5) * TAU + 0.1, 1.2, 0.075, 0.021, 0);
    g.ball(0.019, { at: [0, 0.056, 0], c: '#FFC64A', glow: 0.25 }, 8);
    for (let i = 0; i < 7; i++) { const d = toward((i / 7) * TAU, 0.9); bead(g, { at: [d[0] * 0.026, 0.075, d[2] * 0.026], s: 0.0075, c: '#FFE58A', glow: 0.25 }, 5, 4); }
    g.ball(0.016, { at: [0.098, 0.034, 0.052], s: [1, 0.7, 1], c: '#C8F4FF', glow: 0.35 }, 8); shine(g, [0.094, 0.045, 0.058], 0.005);
    return { soft: pose(g, [0.42, 0, 0]), thumb: { y: 0.085, zoom: 1.05 } };
  },

  // petals of crystal on a green stem
  crystal_flower: (p): Model => {
    const a = C(p, 0, '#E85C97'), b = C(p, 1, '#FFD2E6'), g = new Geo(), top: V3 = [0.004, 0.2, 0.015];
    g.taper([[0, 0, 0], [-0.008, 0.1, 0.004], top], t => 0.0115 * (1 - t * 0.2), { c: { y: ['#4FAE8B', '#A9E6BE'] }, sway: [0, 0.4] }, 8, 6, false);
    for (const [y, an] of [[0.03, 1.0], [0.06, -1.25]] as const) {
      const d = toward(an, 0.6), root: V3 = [0, y, 0];
      g.blade([root, add(root, d, 0.055), add(add(root, d, 0.105), [0, -1, 0], 0.012)], u => 0.022 * Math.pow(Math.sin(Math.PI * Math.min(0.98, u * 0.9 + 0.06)), 0.7), 0.007, { c: { fn: (_q, _n, u) => mix('#4FAE8B', '#BFF0CE', u) } }, 6);
    }
    const h = new Geo();
    for (let i = 0; i < 6; i++) shard(h, [0, 0, 0], toward((i / 6) * TAU, 0.3), 0.104, 0.027, [a, b], 3 + i, 0.42, 0.75);
    for (let i = 0; i < 6; i++) shard(h, [0, 0.006, 0], toward((i / 6) * TAU + 0.52, 0.85), 0.062, 0.018, [mix(a, b, 0.35), mix(b, WHITE, 0.5)], 13 + i, 0.5, 0.75);
    h.ball(0.021, { at: [0, 0.018, 0], c: { y: ['#FFB93F', '#FFE98F'] }, glow: 0.5 }, 10);
    g.merge(h, { at: top, rot: [0.95, 0, 0] });
    return { hard: settle(g), thumb: { y: 0.15 } };
  },

  // ───────── small animals ─────────

  // round eyes and four wings of thin crystal; its tail is a string of beads of light
  crystal_dragonfly: (p): Model => {
    const bc = C(p, 0, '#35B8B0'), wc = C(p, 1, '#8FD8FF'), g = new Geo(), y = 0.06;
    for (let i = 0; i < 6; i++) { const t = i / 5, r = 0.017 - t * 0.006; g.ball(r, { at: [Math.sin(t * 1.5) * 0.012, y + t * t * 0.045, -0.03 - t * 0.15], s: [1, 1, 1.25], c: { y: [mix(lo(bc, 0.1), wc, t * 0.6), mix(hi(bc, 0.3), WHITE, t * 0.4)] }, glow: 0.1 + t * 0.6 }, 8); }
    g.ball(0.033, { at: [0, y + 0.004, 0.012], s: [1, 0.95, 1.2], c: grad(bc, 0.15, 0.3) }, 12);
    g.ball(0.04, { at: [0, y + 0.014, 0.062], c: grad(bc, 0.08, 0.32) }, 14);
    for (const s of [-1, 1]) {
      g.ball(0.023, { at: [s * 0.028, y + 0.034, 0.08], c: '#4A3B5C' }, 10); g.ball(0.008, { at: [s * 0.028 + 0.007, y + 0.045, 0.097], c: WHITE }, 6);
      bead(g, { at: [s * 0.024, y + 0.002, 0.095], s: [0.0085, 0.006, 0.005], c: BLUSH }, 6, 4);
      shard(g, [s * 0.012, y + 0.028, 0.03], [s, 0.34, 0.26], 0.185, 0.03, [wc, mix(wc, WHITE, 0.72)], s > 0 ? 5 : 9, 0.16, 0.6);
      shard(g, [s * 0.012, y + 0.024, 0.002], [s, 0.22, -0.42], 0.155, 0.027, [mix(wc, '#C9B4F4', 0.55), mix('#E9DBFB', WHITE, 0.4)], s > 0 ? 15 : 19, 0.16, 0.6);
    }
    g.hoop(0.011, 0.0032, { at: [0, y + 0.0, 0.1], rot: [0.3, 0, Math.PI], c: '#1F7F86' }, 8, 4, Math.PI);
    return { hard: pose(g, [0.45, -0.35, 0]), thumb: { y: 0.1, zoom: 0.88 } };
  },

  // a night butterfly: wide wings that light up from the inside, each with a small moon
  light_butterfly: (p): Model => {
    const wc = C(p, 0, '#8F7BE8'), lc = C(p, 1, '#9FF3EC'), g = new Geo(), body = '#7B5CC4';
    const wing = (s: number, at: V3, len: number, w: number, tilt: number): void => {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s * -0.32, s * tilt)), k: Paint = { fn: n => mix(lc, wc, Math.min(1, Math.max(0, Math.pow(Math.hypot(n.x * 1.02, n.y), 2.4)))) };
      const d = new THREE.Vector3(s * len * 0.92, 0, 0).applyQuaternion(q);
      g.ball(1, { at: [at[0] + d.x, at[1] + d.y, at[2] + d.z], q, s: [len, w, 0.009], c: k, glow: 0.75 }, 16);
      const rim = new THREE.Vector3(s * len * 1.28, 0, 0.012).applyQuaternion(q);
      for (const [m, r] of [[0, 0.013], [0.62, 0.0085], [-0.62, 0.0085]] as const) { const e = new THREE.Vector3(s * len * (1.55 - Math.abs(m) * 0.35), w * m, 0.007).applyQuaternion(q); bead(g, { at: [at[0] + e.x, at[1] + e.y, at[2] + e.z], q, s: [r, r, 0.005], c: '#FFF3B8', glow: 1 }, 8, 6); }
      // the little moon of this wing
      if (w > 0.05) { g.merge(moon(0.0165, 0.0075), { at: [at[0] + rim.x * 0.72, at[1] + rim.y * 0.72, at[2] + rim.z * 0.72 + 0.008], q }); }
    };
    const y = 0.105;
    for (const s of [-1, 1]) { wing(s, [s * 0.012, y + 0.018, -0.004], 0.078, 0.062, 0.52); wing(s, [s * 0.012, y - 0.012, -0.008], 0.056, 0.042, -0.62); }
    g.capsule(0.02, 0.085, { at: [0, y - 0.018, 0.006], c: { y: [hi(body, 0.1), hi(body, 0.35)] } }, 10);
    g.ball(0.035, { at: [0, y + 0.052, 0.016], c: { y: [body, hi(body, 0.38)] } }, 14);
    eyes(g, [0, y + 0.055, 0.046], 0.0145, 0.0088, '#2E2440');
    for (const s of [-1, 1]) {
      bead(g, { at: [s * 0.024, y + 0.043, 0.042], s: [0.007, 0.005, 0.004], c: BLUSH }, 6, 4);
      const tip: V3 = [s * 0.042, y + 0.125, 0.03]; g.tube([[s * 0.01, y + 0.08, 0.02], [s * 0.02, y + 0.11, 0.028], tip], 0.0045, { c: body }, 5, 5); g.ball(0.0125, { at: tip, c: '#FFF3B8', glow: 1 }, 8);
    }
    return { soft: pose(g, [-0.12, 0.16, 0]), thumb: { y: 0.115, zoom: 1.05 } };
  },

  // a snail whose house is a small geode of colours, with crystals on top
  shiny_snail: (p): Model => {
    const shell = C(p, 0, '#A88BEA'), body = C(p, 1, '#FFE3C4'), s = new Geo();
    s.taper([[0, 0.022, -0.105], [0, 0.026, -0.02], [0, 0.03, 0.05], [0, 0.07, 0.095]], t => 0.022 + 0.018 * Math.sin(Math.min(1, t * 1.3) * Math.PI * 0.5), { c: grad(body, 0.14, 0.3) }, 12, 8);
    s.ball(0.043, { at: [0, 0.088, 0.1], c: grad(body, 0.08, 0.35) }, 12); smile(s, [0, 0.088, 0.1], 0.043, 0.0095);
    for (const k of [-1, 1]) { const tip: V3 = [k * 0.03, 0.162, 0.108]; s.taper([[k * 0.014, 0.118, 0.1], [k * 0.022, 0.142, 0.106], tip], t => 0.0085 - t * 0.002, { c: hi(body, 0.1) }, 5, 6, false); s.ball(0.0135, { at: tip, c: '#9FF3EC', glow: 0.8 }, 8); }
    const sh = new Geo(), rainbow: Paint = { fn: q => mix(mix(shell, '#7FE3E0', Math.min(1, Math.max(0, 0.5 + q.x * 7))), '#FFB3D6', Math.min(1, Math.max(0, 0.45 - q.y * 7)) * 0.75) };
    spiralShell(sh, { r0: 0.009, r1: 0.064, turns: 2.3, fat: 0.62, rise: 0.028, c: rainbow, stripe: '#FFF6FF', start: -Math.PI * 0.7, glow: 0.35 });
    s.merge(sh, { at: [0.008, 0.108, -0.035], rot: [0, Math.PI / 2, 0] });
    s.ball(0.063, { at: [0, 0.108, -0.035], s: [0.5, 1.05, 1.05], c: { y: ['#FFB3D6', shell] }, glow: 0.25 }, 12);
    for (const [z, h, r, t, i] of [[-0.05, 0.06, 0.0165, -0.1, 0], [-0.015, 0.04, 0.0125, 0.42, 1], [-0.083, 0.042, 0.0125, -0.62, 2]] as const) crystal(s, { h, r, c: i ? GEMS.cielo! : GEMS.rosa!, at: [0, 0.158 - Math.abs(t) * 0.02, z], rot: [t, 0, 0], seed: 4 + i, gem: 2, glow: 0.8 });
    return { hard: pose(s, [0, -0.75, 0]), thumb: { y: 0.095 } };
  },

  // ───────── fruit of the puff trees ─────────

  // a whole one with its green flames, and half of one: white with little seeds
  pitaya: (p): Model => {
    const rc = C(p, 0, '#F2559A'), g = new Geo(), c: V3 = [-0.028, 0.092, -0.03], r: V3 = [0.078, 0.092, 0.075];
    g.ball(1, { at: c, s: r, c: grad(rc, 0.2, 0.18) }, 18);
    for (let row = 0; row < 4; row++) for (let i = 0; i < 6; i++) {
      const { p: at, n } = onEllipsoid(c, r, (i / 6) * TAU + row * 0.52, -0.6 + row * 0.48), up = norm(add(n, [0, 1, 0], 1.0));
      g.blade([add(at, n, -0.006), add(at, up, 0.022), add(add(at, up, 0.044), n, 0.01)], u => 0.017 * (1 - Math.pow(u, 1.6)) + 0.001, 0.005, { c: { fn: (_q, _n, u) => mix(rc, '#9BE27E', Math.min(1, u * 1.5)) } }, 4);
    }
    for (let i = 0; i < 5; i++) { const d = toward((i / 5) * TAU, 1.05); g.blade([add(c, [0, r[1] - 0.008, 0]), add(add(c, [0, r[1], 0]), d, 0.03), add(add(c, [0, r[1], 0]), d, 0.06)], u => 0.013 * (1 - u * u) + 0.001, 0.005, { c: { fn: (_q, _n, u) => mix('#D9F0A0', '#74C96C', u) } }, 4); }
    const h = new Geo();
    h.dome(0.062, { rot: [-Math.PI / 2, 0, 0], s: [1, 1, 1], c: grad(rc, 0.1, 0.12) }, 16);
    h.merge(((): Geo => { const f = new Geo(); f.disc(0.0615, { c: rc }, 20); f.disc(0.054, { at: [0, 0.002, 0], c: '#FFF9F3' }, 20); for (let i = 0; i < 17; i++) { const a = i * 2.4, d = 0.045 * Math.sqrt((i + 0.6) / 17); bead(f, { at: [Math.cos(a) * d, 0.0035, Math.sin(a) * d], s: [0.0034, 0.0022, 0.0045], c: '#5A4870' }, 5, 3); } return f; })(), { rot: [Math.PI / 2, 0, 0] });
    g.merge(h, { at: [0.062, 0.058, 0.052], rot: [-0.32, 0.22, 0], s: [1, 1.05, 1] });
    shine(g, [c[0] - 0.034, c[1] + 0.05, c[2] + 0.058], 0.011);
    return { soft: settle(g), thumb: { y: 0.1, zoom: 1.05 } };
  },

  // the fruit of the nopal: two of them on their own green leaf
  tuna_fruit: (p): Model => {
    const rc = C(p, 0, '#E8486E'), g = new Geo(), pad: V3 = [0, 0.074, -0.012], pr: V3 = [0.088, 0.08, 0.022];
    g.ball(1, { at: pad, s: pr, c: grad('#6CC38A', 0.16, 0.3) }, 18);
    for (const [x, y] of [[-0.045, 0.03], [0.0, 0.045], [0.045, 0.03], [-0.03, -0.015], [0.022, -0.02], [0.058, -0.012], [-0.002, -0.052]] as const) { const z = pr[2] * Math.sqrt(Math.max(0, 1 - (x / pr[0]) ** 2 - (y / pr[1]) ** 2)); bead(g, { at: [pad[0] + x, pad[1] + y, pad[2] + z], s: [0.006, 0.006, 0.004], c: '#FFF3C4' }, 6, 4); }
    const fruit = (at: V3, tilt: number, s: number, c: ColorLike): void => {
      const f = new Geo(), R: V3 = [0.043, 0.06, 0.041], m: V3 = [0, 0.052, 0];
      f.ball(1, { at: m, s: R, c: grad(c, 0.16, 0.24) }, 14);
      f.cyl(0.026, 0.03, 0.012, { at: [0, 0.108, 0], c: hi(c, 0.05) }, 12); f.disc(0.0225, { at: [0, 0.1145, 0], c: lo(c, 0.3) }, 12);
      for (let i = 0; i < 9; i++) { const q = onEllipsoid(m, R, i * 2.4, -0.5 + (i % 3) * 0.55); spot(f, q.p, q.n, 0.0065, '#FFE9A8', 0.5, 7); }
      shine(f, [-0.018, 0.078, 0.033], 0.008);
      g.merge(f, { at, rot: [0.08, 0, tilt], s });
    };
    fruit([-0.036, 0.132, 0.0], 0.34, 1.05, rc); fruit([0.046, 0.126, 0.002], -0.42, 0.9, mix(rc, '#FFB347', 0.55));
    return { soft: pose(g, [0, -0.25, 0]), thumb: { y: 0.13, zoom: 1.05 } };
  },

  // ───────── treasures ─────────

  // two stones the water has polished, one with a white ribbon round it
  smooth_pebble: (p): Model => {
    const a = C(p, 0, '#B79AD6'), b = C(p, 1, '#F4B79B'), g = new Geo(), c: V3 = [-0.012, 0.052, -0.012], r: V3 = [0.108, 0.055, 0.078];
    const ribbon: Paint = { fn: q => { const d = Math.abs(q.x * 0.42 + q.y * 0.9 - 0.18 + Math.sin(q.z * 4) * 0.07); return mix(mix(lo(a, 0.16), hi(a, 0.5), Math.min(1, Math.max(0, q.y * 0.6 + 0.5))), '#FFFBF4', d < 0.1 ? 1 : d < 0.15 ? 0.45 : 0); } };
    g.ball(1, { at: c, s: r, c: ribbon }, 26);
    g.ball(1, { at: [0.088, 0.032, 0.058], rot: [0, 0.6, 0], s: [0.05, 0.034, 0.04], c: grad(b, 0.12, 0.4) }, 14);
    g.ball(1, { at: [-0.05, 0.094, 0.026], rot: [0.3, 0.3, 0.22], s: [0.024, 0.006, 0.011], c: WHITE }, 8); shine(g, [0.076, 0.058, 0.078], 0.007);
    return { soft: pose(g, [0.22, 0, 0]), thumb: { y: 0.06, zoom: 0.95 } };
  },

  // one clear point, sky at the root and rose at the tip
  crystal_point: (p): Model => {
    const a = C(p, 0, '#3FA2E6'), b = C(p, 1, '#FFC2DC'), g = new Geo();
    crystal(g, { h: 0.17, r: 0.043, c: [a, b], seed: 12, tip: 1.75, taper: 0.9, gem: 2, glow: 0.6 });
    crystal(g, { h: 0.075, r: 0.025, c: [mix(a, '#8A62DC', 0.4), b], at: [0.05, -0.004, 0.012], rot: [0.12, 0, -0.42], seed: 5, tip: 1.8, gem: 2, glow: 0.6 });
    crystal(g, { h: 0.05, r: 0.02, c: [mix(a, '#8A62DC', 0.6), b], at: [-0.044, -0.004, 0.02], rot: [0.3, 0, 0.5], seed: 8, tip: 1.8, gem: 2, glow: 0.6 });
    return { hard: pose(g, [0.1, 0, 0.3]), thumb: { y: 0.115, zoom: 1.05 } };
  },

  // plain outside, a whole sky of crystals inside
  mini_geode: (p): Model => {
    const gem: [ColorLike, ColorLike] = [C(p, 0, '#8A62DC'), C(p, 1, '#F0D8FF')], g = new Geo(), k = { cx: 0, cy: 0, rx: 0.112, ry: 0.104, z: 0, seed: 2.4 };
    geodeFace(g, k, { gem: [gem, [mix(gem[0], '#FF7FB4', 0.5), gem[1]]], bands: [[0.93, '#9C82AE'], [0.87, '#FFF7EC'], [0.8, '#F3B892'], [0.73, '#FBE3F1']], n: 8, seg: 24, size: 0.047, depth: 0.045, small: 2, glow: 0.85 });
    geodeBack(g, k, 0.085, { seg: 20 });
    return { hard: pose(g, [-0.42, 0.35, 0]), thumb: { y: 0.1 } };
  },

  // a drop of moonlight that fell in the lagoon and never went out
  moon_drop: (p): Model => {
    const a = C(p, 0, '#A9C8FF'), g = new Geo();
    const drop = new Geo(); drop.turned([[0.001, 0], [0.045, 0.012], [0.071, 0.055], [0.06, 0.105], [0.03, 0.152], [0.009, 0.19], [0.001, 0.206]], { c: { y: [mix(a, '#8A7BE8', 0.25), '#F6FBFF'], pow: 0.8 }, glow: 0.7 }, 20, 4);
    g.merge(drop, { rot: [0, 0, 0] });
    // the moon that sleeps in it, on its front
    g.merge(moon(0.026, 0.0115), { at: [0, 0.064, 0.0665], rot: [-0.06, 0, 0.5] });
    g.ball(1, { at: [-0.036, 0.1, 0.045], rot: [0.2, -0.5, -0.2], s: [0.008, 0.02, 0.006], c: WHITE, glow: 1 }, 8);
    // two sparks and the ring it made on the water
    for (const [x, y, z, r] of [[0.082, 0.165, 0.01, 0.0095], [-0.084, 0.13, 0.0, 0.0075], [0.066, 0.03, 0.06, 0.006]] as const) { bead(g, { at: [x, y, z], s: [r * 0.5, r * 2.2, r * 0.5], c: WHITE, glow: 1 }, 5, 4); bead(g, { at: [x, y, z], s: [r * 2.2, r * 0.5, r * 0.5], c: WHITE, glow: 1 }, 5, 4); }
    g.ring(0.088, 0.006, { at: [0, 0.006, 0], c: '#BDEBFF', glow: 0.7 }, 28, 6);
    return { soft: pose(g, [0.12, 0.2, 0]), thumb: { y: 0.105 } };
  },
});
