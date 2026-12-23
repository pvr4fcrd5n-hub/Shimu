/**
 * Mi jardín, the living half: trees, planters, water, paths and the little things that stand on the
 * grass (src/data/modelKit.ts, GARDEN_MODELS). Conventions as in ../furniture.ts: base at y = 0,
 * centred on the footprint (cells of 0.5), front facing +z. A tree's crown may reach a little past
 * its cells. Moving parts (`dyn`) are built in place: a thumbnail shows them at t = 0.
 */
import * as THREE from 'three';
import { Geo, type V3 } from '../../kit/geo';
import { MAT } from '../../kit/material';
import { col, mix, type ColorLike } from '../../kit/palette';
import { defineModels, type Dyn, type Model } from '../types';
import { GOLD, INK, LEAF, MOSS, STONE, TAU, WOOD_D, bead, colorP, grad2, lbox, lighten, pbox, shade } from '../props/common';
import { BLUSH, heart5, star5 } from './small_parts';

const PI = Math.PI;
const SOIL = '#A9785A', BARK = '#B97F5C', STEM = '#5FBE80', LEAF_L = '#9BDB8C';

// ───────────────────────── shared bits ─────────────────────────

/**
 * A cloud of leaves: round puffs that stand out of one heart. The colour climbs over the whole crown
 * (cool and deep below, sunny on top) and again a little on every puff, so each one reads as round.
 */
export function crown(g: Geo, at: V3, r: number, rnd: () => number, leaf: ColorLike, puffs = 7, sway = 0.3): Crown {
  const out: Crown = { at, puffs: [] };
  const lo = mix(shade(leaf, 0.3), '#3E8F86', 0.16), mid = col(leaf), hi = mix(lighten(leaf, 0.2), '#FFFFD0', 0.34);
  const y0 = at[1] - r * 0.95, span = r * 2.1;
  const puff = (x: number, y: number, z: number, pr: number, sy: number, seg: number): void => {
    out.puffs.push([x, y, z, pr * (sy + 1) * 0.5]);
    g.ball(pr, {
      at: [x, y, z], s: [1, sy, 1], sway: [sway * 0.5, sway],
      c: { fn: (p, n) => { const t = Math.min(1, Math.max(0, ((y + p.y * sy - y0) / span) * 0.62 + (n.y * 0.5 + 0.5) * 0.4)); return t < 0.5 ? mix(lo, mid, t * 2) : mix(mid, hi, (t - 0.5) * 2); } },
    }, seg);
  };
  puff(at[0], at[1], at[2], r * 0.84, 0.92, 14);
  // a skirt of big puffs, a second row above them and one on top
  for (let i = 0; i < puffs; i++) {
    const a = (i / puffs) * TAU + rnd() * 0.35, d = r * (0.6 + rnd() * 0.08);
    puff(at[0] + Math.cos(a) * d, at[1] - r * (0.16 + rnd() * 0.16), at[2] + Math.sin(a) * d, r * (0.43 + rnd() * 0.07), 0.94, 12);
  }
  const n2 = Math.max(3, puffs - 3), turn = rnd() * TAU;
  for (let i = 0; i < n2; i++) {
    const a = turn + (i / n2) * TAU + rnd() * 0.3, d = r * (0.44 + rnd() * 0.06);
    puff(at[0] + Math.cos(a) * d, at[1] + r * (0.34 + rnd() * 0.12), at[2] + Math.sin(a) * d, r * (0.4 + rnd() * 0.06), 0.94, 12);
  }
  puff(at[0] + r * 0.05, at[1] + r * 0.62, at[2] + r * 0.05, r * 0.42, 0.9, 12);
  return out;
}

export interface Crown { at: V3; puffs: [number, number, number, number][] }

/** Where a ray from the heart of a crown toward `d` comes out of its leaves (`lift` past the surface). */
export function onCrown(c: Crown, d: V3, lift = 0): V3 {
  const l = Math.hypot(d[0], d[1], d[2]) || 1, u: V3 = [d[0] / l, d[1] / l, d[2] / l];
  let far = 0;
  for (const [x, y, z, r] of c.puffs) {
    const ox = x - c.at[0], oy = y - c.at[1], oz = z - c.at[2], b = ox * u[0] + oy * u[1] + oz * u[2];
    const k = b * b - (ox * ox + oy * oy + oz * oz) + r * r;
    if (k > 0) far = Math.max(far, b + Math.sqrt(k));
  }
  far += lift;
  return [c.at[0] + u[0] * far, c.at[1] + u[1] * far, c.at[2] + u[2] * far];
}

/** A ring of round stones with soil inside and a few tufts: where a tree stands, on any ground. */
function treeBed(h: Geo, s: Geo, r: number, rnd: () => number): void {
  h.cyl(r * 0.94, r, 0.05, { at: [0, 0.025, 0], c: { y: [shade(SOIL, 0.2), SOIL] } }, 14);
  const n = Math.round(r * 30);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd() * 0.12, k = 0.85 + rnd() * 0.3;
    bead(h, { at: [Math.cos(a) * r, 0.036, Math.sin(a) * r], rot: [0, -a, 0], s: [0.055 * k, 0.05 * k, 0.078 * k], c: grad2(mix(STONE, '#CFC3DE', rnd() * 0.6), 0.16, 0.1) }, 7, 5);
  }
  for (let i = 0; i < 4; i++) {
    const a = rnd() * TAU, d = r * (0.45 + rnd() * 0.3);
    bead(s, { at: [Math.cos(a) * d, 0.07, Math.sin(a) * d], s: [0.06, 0.045, 0.05], c: { y: [shade(LEAF, 0.2), LEAF_L] }, sway: 0.05 }, 6, 4);
  }
}

/** A rose seen from any side: petals folding into a darker heart. */
export function rose(g: Geo, at: V3, r: number, c: ColorLike, dir: V3 = [0, 1, 0], sway = 0.1): void {
  const l = Math.hypot(dir[0], dir[1], dir[2]) || 1, d: V3 = [dir[0] / l, dir[1] / l, dir[2] / l];
  const off = (k: number): V3 => [at[0] + d[0] * r * k, at[1] + d[1] * r * k, at[2] + d[2] * r * k];
  bead(g, { at, s: r, c: { y: [shade(c, 0.18), lighten(c, 0.18)] }, sway }, 7, 5);
  bead(g, { at: off(0.42), s: r * 0.72, c: { y: [c, lighten(c, 0.36)] }, sway }, 7, 5);
  bead(g, { at: off(0.92), s: r * 0.36, c: shade(c, 0.22), sway }, 6, 4);
}

/** One tulip standing on (x, y, z). */
function tulip(s: Geo, x: number, y: number, z: number, h: number, c: ColorLike, turn: number): void {
  s.cyl(0.011, 0.014, h, { at: [x, y + h / 2, z], c: STEM, sway: [0, 0.35] }, 5, true);
  s.turned([[0, 0], [0.04, 0.012], [0.052, 0.055], [0.036, 0.1], [0.022, 0.112]], { at: [x, y + h - 0.012, z], c: { y: [shade(c, 0.16), lighten(c, 0.24)] }, sway: 0.4 }, 7, 2);
  for (const k of [0, 1]) {
    const a = turn + k * 2.4;
    s.blade([[x, y, z], [x + Math.cos(a) * 0.045, y + h * 0.42, z + Math.sin(a) * 0.045], [x + Math.cos(a) * 0.085, y + h * 0.66, z + Math.sin(a) * 0.085]],
      t => 0.022 * Math.sin(PI * Math.min(1, t * 0.9 + 0.1)), 0.006, { c: { y: [shade(LEAF, 0.16), LEAF_L] }, sway: [0, 0.25] }, 4, [Math.cos(a), 0.2, Math.sin(a)]);
  }
}

/** A wooden planter: body with slats, a pale rim, round feet and soil. */
function planter(h: Geo, w: number, d: number, top: number, wood: ColorLike): void {
  for (const x of [-w / 2 + 0.09, w / 2 - 0.09]) for (const z of [-d / 2 + 0.07, d / 2 - 0.07]) bead(h, { at: [x, 0.02, z], s: [0.045, 0.026, 0.045], c: shade(wood, 0.3) }, 7, 4);
  lbox(h, w - 0.04, top - 0.05, d - 0.04, { at: [0, top / 2, 0], c: grad2(wood, 0.24, 0.06) }, 0.03);
  for (const y of [top * 0.36, top * 0.66]) {
    pbox(h, w - 0.028, 0.012, d - 0.028, { at: [0, y, 0], c: shade(wood, 0.26) });
  }
  lbox(h, w, 0.05, d, { at: [0, top - 0.012, 0], c: grad2(lighten(wood, 0.18), 0.12, 0.08) }, 0.02);
  pbox(h, w - 0.1, 0.02, d - 0.1, { at: [0, top + 0.008, 0], c: SOIL });
}

/** Small smiling face on a plane facing +z: eyes, smile and blush. `k` = scale. */
function face(g: Geo, at: V3, k: number, ink: ColorLike = INK): void {
  for (const x of [-1, 1]) {
    bead(g, { at: [at[0] + x * 0.036 * k, at[1] + 0.014 * k, at[2]], s: [0.0105 * k, 0.014 * k, 0.007 * k], c: ink }, 6, 4);
    bead(g, { at: [at[0] + x * 0.034 * k, at[1] + 0.019 * k, at[2] + 0.006 * k], s: 0.004 * k, c: '#FFFFFF' }, 4, 3);
    bead(g, { at: [at[0] + x * 0.06 * k, at[1] - 0.012 * k, at[2] - 0.002 * k], s: [0.015 * k, 0.01 * k, 0.005 * k], c: BLUSH }, 6, 3);
  }
  g.tube([[at[0] - 0.02 * k, at[1] - 0.012 * k, at[2]], [at[0], at[1] - 0.026 * k, at[2] + 0.002 * k], [at[0] + 0.02 * k, at[1] - 0.012 * k, at[2]]], 0.0048 * k, { c: ink }, 5, 4);
}

const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler();

/** `n` copies of one tiny shape moved by `place` every frame (petals, drops, bees): one draw call. */
export function swarm(geo: THREE.BufferGeometry, n: number, place: (i: number, t: number, p: THREE.Vector3, e: THREE.Euler, s: THREE.Vector3) => void): Dyn {
  const mesh = new THREE.InstancedMesh(geo, MAT.soft, n);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  const update = (_dt: number, t: number): void => {
    for (let i = 0; i < n; i++) {
      _p.set(0, 0, 0); _e.set(0, 0, 0); _s.set(1, 1, 1);
      place(i, t, _p, _e, _s);
      mesh.setMatrixAt(i, _m.compose(_p, _q.setFromEuler(_e), _s));
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  update(0, 0);
  return { obj: mesh, update };
}

/** Several moving parts as one. */
export function together(...list: Dyn[]): Dyn {
  const g = new THREE.Group();
  for (const d of list) g.add(d.obj);
  return { obj: g, update: (dt, t) => { for (const d of list) d.update?.(dt, t); } };
}

const one = (g: Geo): THREE.Mesh => { const m = new THREE.Mesh(g.build(), MAT.soft); m.castShadow = true; return m; };

/** A small round bird, beak toward +z, feet at y = 0. */
function birdGeo(c: ColorLike): Geo {
  const g = new Geo();
  bead(g, { at: [0, 0.062, -0.005], s: [0.056, 0.055, 0.066], c: { y: [lighten(c, 0.5), c] } }, 10, 7);
  bead(g, { at: [0, 0.122, 0.03], s: 0.043, c: { y: [lighten(c, 0.2), lighten(c, 0.08)] } }, 9, 6);
  g.cone(0.014, 0.03, { at: [0, 0.118, 0.08], rot: [PI / 2, 0, 0], c: '#FFAA5C' }, 6);
  for (const x of [-1, 1]) {
    bead(g, { at: [x * 0.026, 0.132, 0.06], s: [0.0065, 0.0085, 0.006], c: INK }, 5, 4);
    bead(g, { at: [x * 0.053, 0.066, -0.012], rot: [0.35, x * 0.2, 0], s: [0.014, 0.032, 0.046], c: { y: [shade(c, 0.24), shade(c, 0.06)] } }, 7, 5);
    g.cyl(0.004, 0.004, 0.018, { at: [x * 0.018, 0.009, 0.002], c: '#FFAA5C' }, 4, true);
  }
  g.blade([[0, 0.07, -0.05], [0, 0.092, -0.1], [0, 0.112, -0.135]], () => 0.022, 0.008, { c: shade(c, 0.16) }, 3);
  return g;
}

/** A plump duckling, beak toward +z, waterline at y = 0. */
function duckGeo(): Geo {
  const g = new Geo(), c = '#FFE07A';
  bead(g, { at: [0, 0.04, -0.01], s: [0.085, 0.066, 0.115], c: { y: ['#F7C45A', lighten(c, 0.2)] } }, 12, 8);
  bead(g, { at: [0, 0.15, 0.07], s: 0.062, c: { y: [c, lighten(c, 0.28)] } }, 11, 8);
  bead(g, { at: [0, 0.138, 0.134], s: [0.028, 0.013, 0.026], c: '#FF9E5C' }, 8, 5);
  for (const x of [-1, 1]) {
    bead(g, { at: [x * 0.036, 0.166, 0.115], s: [0.009, 0.012, 0.007], c: INK }, 6, 4);
    bead(g, { at: [x * 0.05, 0.142, 0.106], s: [0.013, 0.009, 0.006], c: BLUSH }, 5, 3);
    bead(g, { at: [x * 0.082, 0.056, -0.015], rot: [0.25, 0, x * -0.25], s: [0.017, 0.036, 0.062], c: { y: ['#F7C45A', c] } }, 8, 5);
  }
  g.cone(0.028, 0.05, { at: [0, 0.09, -0.115], rot: [-0.9, 0, 0], c: lighten(c, 0.1) }, 6);
  return g;
}

// ───────────────────────── trees and plants ─────────────────────────

defineModels({
  ga_tree: (p, rnd): Model => {
    const leaf = colorP(p, 'c0', LEAF), bark = colorP(p, 'c1', BARK), fruit = colorP(p, 'c2', '#F2686A');
    const h = new Geo(), s = new Geo();
    treeBed(h, s, 0.33, rnd);
    s.taper([[0, 0.02, 0], [0.025, 0.36, 0.01], [0, 0.84, 0]], t => 0.105 * (1.5 - 0.72 * t) * (t < 0.12 ? 1.28 - t * 2.3 : 1), { c: { y: [shade(bark, 0.2), lighten(bark, 0.1)] } }, 7, 9, false);
    for (const [x, z] of [[-0.2, 0.06], [0.2, 0.05]] as const) s.taper([[0, 0.6, 0], [x * 0.55, 0.78, z * 0.6], [x, 0.98, z]], t => 0.05 - 0.02 * t, { c: bark }, 4, 6, false);
    const cy = 1.3, R = 0.56;
    const top = crown(s, [0, cy, 0], R, rnd, leaf, 7);
    for (let i = 0; i < 12; i++) {
      const a = i * 2.39996 + 0.3, e = -0.42 + ((i * 5) % 12) / 12 * 1.15;
      const at = onCrown(top, [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)], 0.03);
      s.ball(0.07, { at, c: { y: [shade(fruit, 0.2), lighten(fruit, 0.18)] }, sway: 0.24 }, 9);
      bead(s, { at: [at[0] + 0.012, at[1] + 0.072, at[2]], rot: [0, a, 0.5], s: [0.034, 0.008, 0.016], c: LEAF_L, sway: 0.24 }, 5, 3);
      bead(s, { at: [at[0] + 0.03, at[1] + 0.034, at[2] + 0.044], s: [0.016, 0.014, 0.01], c: '#FFFFFF', sway: 0.24 }, 5, 3);
    }
    return { hard: h, soft: s };
  },

  ga_blossom: (p, rnd): Model => {
    const c = colorP(p, 'c0', '#FF9EC8'), bark = colorP(p, 'c1', '#A9745A'), petal = colorP(p, 'c2', '#FF9CC0');
    const h = new Geo(), s = new Geo();
    treeBed(h, s, 0.33, rnd);
    const wood = { y: [shade(bark, 0.2), lighten(bark, 0.12)] as [ColorLike, ColorLike] };
    s.taper([[0, 0.02, 0], [0.07, 0.34, 0.02], [-0.02, 0.72, 0], [0.04, 1.1, 0]], t => 0.1 * (1.5 - 0.85 * t) * (t < 0.12 ? 1.28 - t * 2.3 : 1), { c: wood }, 9, 9, false);
    s.taper([[0.0, 0.62, 0], [-0.17, 0.86, 0.05], [-0.36, 1.06, 0.08]], t => 0.055 - 0.025 * t, { c: wood }, 5, 7, false);
    s.taper([[-0.01, 0.7, 0], [0.18, 0.88, 0], [0.36, 1.1, -0.02]], t => 0.052 - 0.024 * t, { c: wood }, 5, 7, false);
    const tops = [
      crown(s, [0.02, 1.36, 0], 0.47, rnd, c, 6), crown(s, [-0.37, 1.16, 0.08], 0.3, rnd, mix(c, '#FFFFFF', 0.12), 5),
      crown(s, [0.38, 1.2, -0.02], 0.32, rnd, mix(c, petal, 0.35), 5), crown(s, [0.06, 1.8, -0.02], 0.28, rnd, mix(c, '#FFFFFF', 0.2), 5),
    ];
    // little open flowers all over
    for (let i = 0; i < 26; i++) {
      const a = i * 1.9 + 0.4, e = -0.25 + ((i * 7) % 26) / 26 * 1.15, d: V3 = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)];
      const q = onCrown(tops[i % 4], d, 0.004), w = onCrown(tops[i % 4], d, 0.036);
      bead(s, { at: q, s: 0.04, c: lighten(petal, 0.5), sway: 0.26 }, 6, 4);
      bead(s, { at: w, s: 0.015, c: '#FFE27A', sway: 0.26 }, 5, 3);
    }
    // petals already on the ground
    for (let i = 0; i < 13; i++) {
      const a = rnd() * TAU, d = 0.2 + rnd() * 0.3;
      bead(s, { at: [Math.cos(a) * d, 0.056, Math.sin(a) * d], rot: [0, rnd() * TAU, 0], s: [0.03, 0.006, 0.02], c: i % 2 ? petal : lighten(c, 0.3) }, 5, 3);
    }
    const dyn = (): Dyn => {
      const g = new Geo();
      bead(g, { s: [0.028, 0.007, 0.019], c: { y: [petal, lighten(petal, 0.3)] } }, 5, 3);
      return swarm(g.build(), 9, (i, t, q, e, k) => {
        const u = (t * (0.1 + (i % 3) * 0.015) + i * 0.137) % 1, a = i * 2.4, r = 0.24 + (i % 4) * 0.075;
        q.set(Math.cos(a) * r + Math.sin(u * 8 + i) * 0.09 + u * 0.1, 1.16 * (1 - u) + 0.05, Math.sin(a) * r + Math.cos(u * 7 + i * 2) * 0.08);
        e.set(u * 9 + i, u * 5, Math.sin(u * 12 + i) * 0.8);
        k.setScalar(Math.min(1, u * 8, (1 - u) * 10) * 1.15);
      });
    };
    return { hard: h, soft: s, dyn };
  },

  ga_tulips: (p): Model => {
    const wood = colorP(p, 'c0', '#D9A877'), a = colorP(p, 'c1', '#FF9CC0'), b = colorP(p, 'c2', '#FFE27A');
    const h = new Geo(), s = new Geo();
    planter(h, 0.94, 0.42, 0.22, wood);
    heart5(h, 0.1, 0.022, { at: [0, 0.105, 0.2], c: grad2(lighten(a, 0.1), 0.1, 0.12) });
    for (const x of [-0.3, 0.3]) heart5(h, 0.06, 0.018, { at: [x, 0.105, 0.198], c: lighten(wood, 0.42) });
    for (let i = 0; i < 5; i++) tulip(s, -0.36 + i * 0.18, 0.23, 0.085, 0.17 + (i % 2) * 0.03, i % 2 ? b : a, i * 1.3);
    for (let i = 0; i < 4; i++) tulip(s, -0.27 + i * 0.18, 0.23, -0.085, 0.235 + (i % 3) * 0.022, i % 2 ? a : b, i * 2.1 + 0.6);
    return { hard: h, soft: s };
  },

  ga_sunflowers: (p): Model => {
    const petal = colorP(p, 'c0', '#FFE27A'), seed = colorP(p, 'c1', '#9A6B4F'), pot = colorP(p, 'c2', '#E8A08A');
    const h = new Geo(), s = new Geo();
    planter(h, 0.92, 0.42, 0.24, pot);
    for (const x of [-0.3, 0, 0.3]) bead(h, { at: [x, 0.115, 0.2], s: [0.042, 0.042, 0.012], c: lighten(pot, 0.4) }, 9, 5);
    const back = mix(petal, '#F7A54C', 0.55);
    const head = (R: number): Geo => {
      const g = new Geo();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        bead(g, { at: [Math.cos(a + 0.26) * R * 0.86, Math.sin(a + 0.26) * R * 0.86, -0.014], rot: [0, 0, a + 0.26], s: [R * 0.36, R * 0.15, 0.012], c: back, sway: 0.3 }, 6, 4);
        bead(g, { at: [Math.cos(a) * R * 0.82, Math.sin(a) * R * 0.82, 0.006], rot: [0, 0.2, a], s: [R * 0.36, R * 0.16, 0.014], c: { y: [petal, lighten(petal, 0.24)] }, sway: 0.3 }, 6, 4);
      }
      bead(g, { at: [0, 0, 0.01], s: [R * 0.6, R * 0.6, 0.044], c: { y: [shade(seed, 0.14), lighten(seed, 0.12)] }, sway: 0.3 }, 14, 8);
      g.hoop(R * 0.52, 0.012, { at: [0, 0, 0.032], c: shade(seed, 0.24), sway: 0.3 }, 16, 5);
      face(g, [0, 0.004, 0.056], R / 0.125, '#4A2F2A');
      return g;
    };
    for (const [x, z, H, R, yaw] of [[-0.29, 0.03, 0.66, 0.135, 0.12], [0.02, -0.06, 0.9, 0.165, 0.3], [0.31, 0.05, 0.52, 0.12, 0.45]] as const) {
      const y = 0.24, top = y + H;
      s.taper([[x, y, z], [x + 0.012, y + H * 0.5, z - 0.012], [x, top, z - 0.02]], () => 0.019, { c: { y: [shade(STEM, 0.14), STEM] }, sway: [0, 0.28] }, 5, 6, false);
      for (const [k, sg] of [[0.32, 1], [0.55, -1]] as const) {
        const ly = y + H * k;
        s.blade([[x, ly, z], [x + sg * 0.075, ly + 0.05, z + 0.03], [x + sg * 0.145, ly + 0.018, z + 0.05]], t => 0.044 * Math.sin(PI * Math.min(1, t * 0.88 + 0.1)), 0.007, { c: { y: [shade(LEAF, 0.18), LEAF_L] }, sway: [0.05, 0.25] }, 5);
      }
      s.merge(head(R), { at: [x, top + 0.01, z + 0.012], rot: [-0.24, yaw, 0] });
    }
    return { hard: h, soft: s };
  },

  ga_rosebush: (p, rnd): Model => {
    const leaf = colorP(p, 'c0', MOSS), c = colorP(p, 'c1', '#FF9CC0');
    const h = new Geo(), s = new Geo();
    treeBed(h, s, 0.21, rnd);
    s.cyl(0.03, 0.04, 0.16, { at: [0, 0.12, 0], c: BARK }, 7);
    const low = crown(s, [0, 0.33, 0], 0.235, rnd, leaf, 7, 0.12), up = crown(s, [0.01, 0.57, 0], 0.145, rnd, lighten(leaf, 0.06), 5, 0.18);
    for (let i = 0; i < 20; i++) {
      const top = i >= 14, a = i * 2.39996 + (top ? 0.4 : 0), e = top ? 0.05 + (i % 3) * 0.5 : -0.35 + ((i * 5) % 14) / 14 * 1.0;
      const d: V3 = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)];
      rose(s, onCrown(top ? up : low, d), 0.04 + (i % 3) * 0.006, i % 4 === 3 ? lighten(c, 0.45) : c, d, 0.16);
    }
    return { hard: h, soft: s };
  },

  ga_topiary: (p): Model => {
    const leaf = colorP(p, 'c0', LEAF), bow = colorP(p, 'c1', '#FF9CC0'), pot = colorP(p, 'c2', '#E8A08A');
    const h = new Geo(), s = new Geo();
    h.turned([[0.0, 0], [0.12, 0.0], [0.15, 0.1], [0.175, 0.2], [0.165, 0.215], [0, 0.215]], { c: { y: [shade(pot, 0.22), lighten(pot, 0.1)] } }, 16, 3);
    h.ring(0.168, 0.026, { at: [0, 0.205, 0], c: lighten(pot, 0.24) }, 18, 7);
    h.cyl(0.15, 0.15, 0.02, { at: [0, 0.208, 0], c: SOIL }, 14);
    const lo = shade(leaf, 0.26), hi = lighten(leaf, 0.16), leafC = { y: [lo, hi] as [ColorLike, ColorLike], pow: 0.8 };
    s.ball(0.19, { at: [0, 0.37, 0], s: [1, 0.95, 0.95], c: leafC, sway: [0, 0.06] }, 14);
    s.ball(0.152, { at: [0, 0.63, 0.01], s: [1.04, 0.94, 0.98], c: leafC, sway: [0.06, 0.1] }, 14);
    for (const x of [-1, 1]) {
      s.taper([[x * 0.06, 0.73, 0], [x * 0.085, 0.85, -0.005], [x * 0.11, 0.97, 0.0]], t => 0.047 * Math.sin(PI * Math.min(0.96, t * 0.72 + 0.26)), { c: leafC, sway: [0.1, 0.2] }, 6, 8);
      s.taper([[x * 0.065, 0.76, 0.026], [x * 0.085, 0.85, 0.024], [x * 0.105, 0.935, 0.026]], t => 0.023 * Math.sin(PI * Math.min(0.96, t * 0.72 + 0.24)), { c: lighten(bow, 0.3), sway: [0.1, 0.2] }, 5, 6);
      s.ball(0.06, { at: [x * 0.13, 0.33, 0.13], s: [1, 0.8, 1.2], c: leafC }, 9); // paws
    }
    s.ball(0.055, { at: [0, 0.32, -0.19], c: lighten(leaf, 0.4) }, 8); // tail
    face(s, [0, 0.625, 0.158], 1.15);
    bead(s, { at: [0, 0.632, 0.166], s: [0.013, 0.009, 0.008], c: bow }, 6, 4);
    // bow at the neck
    for (const x of [-1, 1]) bead(h, { at: [x * 0.062, 0.505, 0.15], rot: [0, 0, x * 0.35], s: [0.06, 0.036, 0.022], c: grad2(bow, 0.12, 0.16) }, 8, 5);
    bead(h, { at: [0, 0.505, 0.16], s: [0.022, 0.024, 0.02], c: shade(bow, 0.16) }, 7, 5);
    return { hard: h, soft: s };
  },

  ga_veggies: (p): Model => {
    const wood = colorP(p, 'c0', '#D9A877'), carrot = colorP(p, 'c1', '#FF9A45'), lettuce = colorP(p, 'c2', '#7FD494');
    const h = new Geo(), s = new Geo();
    lbox(h, 0.94, 0.17, 0.44, { at: [0, 0.085, 0], c: grad2(wood, 0.24, 0.05) }, 0.03);
    pbox(h, 0.95, 0.012, 0.45, { at: [0, 0.085, 0], c: shade(wood, 0.26) });
    for (const x of [-0.445, 0.445]) for (const z of [-0.195, 0.195]) h.cyl(0.032, 0.036, 0.21, { at: [x, 0.105, z], c: grad2(lighten(wood, 0.16), 0.2, 0.1) }, 8);
    for (const z of [-0.1, 0.095]) h.capsule(0.075, 0.68, { at: [0, 0.14, z], rot: [0, 0, PI / 2], s: [0.75, 1, 1], c: { y: [SOIL, SOIL] } }, 8);
    pbox(h, 0.84, 0.03, 0.36, { at: [0, 0.155, 0], c: shade(SOIL, 0.1) });
    for (let i = 0; i < 5; i++) {
      const x = -0.34 + i * 0.17, z = 0.1;
      s.turned([[0, 0], [0.032, 0.012], [0.036, 0.034], [0.022, 0.056], [0, 0.06]], { at: [x, 0.176, z], c: { y: [shade(carrot, 0.12), lighten(carrot, 0.16)] } }, 8, 2);
      for (let k = 0; k < 4; k++) {
        const a = k * 1.6 + i, l = 0.1 + (k % 2) * 0.025;
        s.taper([[x, 0.225, z], [x + Math.cos(a) * 0.018, 0.225 + l * 0.6, z + Math.sin(a) * 0.018], [x + Math.cos(a) * 0.055, 0.225 + l, z + Math.sin(a) * 0.055]], t => 0.011 * (1 - t * 0.6), { c: { y: [STEM, LEAF_L] }, sway: [0, 0.2] }, 3, 5, false);
      }
    }
    for (let i = 0; i < 4; i++) {
      const x = -0.3 + i * 0.2, z = -0.1;
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * TAU + i, r = 0.052;
        bead(s, { at: [x + Math.cos(a) * r, 0.205, z + Math.sin(a) * r], rot: [Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7], s: [0.042, 0.05, 0.042], c: { y: [shade(lettuce, 0.16), lighten(lettuce, 0.3)] }, sway: 0.03 }, 6, 4);
      }
      bead(s, { at: [x, 0.225, z], s: [0.045, 0.046, 0.045], c: { y: [lettuce, lighten(lettuce, 0.5)] } }, 8, 5);
    }
    // a little sign with a carrot
    h.cyl(0.012, 0.012, 0.26, { at: [0.4, 0.28, -0.02], c: WOOD_D }, 6);
    lbox(h, 0.17, 0.12, 0.025, { at: [0.4, 0.39, -0.005], rot: [0, 0.35, -0.06], c: grad2('#FFF6E4', 0.1, 0) }, 0.02);
    h.cone(0.018, 0.062, { at: [0.405, 0.383, 0.013], rot: [0, 0, PI + 0.4], s: [1, 1, 0.5], c: carrot }, 6);
    for (const k of [-1, 0, 1]) bead(h, { at: [0.392 + k * 0.012, 0.424, 0.013], rot: [0, 0, 0.4 - k * 0.5], s: [0.006, 0.016, 0.005], c: MOSS }, 4, 3);
    return { hard: h, soft: s };
  },

  // ───────────────────────── water ─────────────────────────

  ga_pond: (p, rnd): Model => {
    const water = colorP(p, 'c0', '#6FD3D8'), stone = colorP(p, 'c1', '#D6CCE2'), lotus = colorP(p, 'c2', '#FF9CC0');
    const h = new Geo(), s = new Geo();
    const RX = 0.84, RZ = 0.59;
    const deep = mix(water, '#5B7FD0', 0.34), pale = lighten(water, 0.38);
    h.cyl(1, 1.02, 0.04, { at: [0, 0.02, 0], s: [RX, 1, RZ], c: shade(stone, 0.2) }, 30);
    h.add(new THREE.RingGeometry(0.0001, 1, 34, 5).rotateX(-PI / 2), { at: [0, 0.046, 0], s: [RX, 1, RZ], c: { fn: v => mix(deep, pale, Math.pow(Math.min(1, Math.hypot(v.x, v.z)), 2.2)) }, glow: 0.12 });
    const n = 24;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rnd() * 0.06, k = 0.78 + rnd() * 0.5;
      bead(h, { at: [Math.cos(a) * RX * 1.02, 0.045, Math.sin(a) * RZ * 1.03], rot: [0, -a + rnd() * 0.4, 0], s: [0.085 * k, 0.062 * k, 0.1 * k], c: grad2(mix(stone, '#FFFFFF', rnd() * 0.35), 0.2, 0.12) }, 8, 6);
    }
    // lily pads with their notch, one in flower
    for (const [x, z, r, a] of [[-0.42, 0.2, 0.13, 0.6], [-0.2, 0.33, 0.095, 2.2], [0.46, -0.2, 0.12, 4.0], [0.3, -0.33, 0.08, 1.0]] as const) {
      s.add(new THREE.CylinderGeometry(r, r * 0.96, 0.014, 14, 1, false, a, TAU - 0.55), { at: [x, 0.056, z], c: { y: [shade(LEAF, 0.2), LEAF_L] } });
    }
    for (let ring = 0; ring < 2; ring++) for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + ring * 0.5, r = ring ? 0.024 : 0.05;
      bead(s, { at: [-0.42 + Math.cos(a) * r, 0.088 + ring * 0.018, 0.2 + Math.sin(a) * r], rot: [Math.sin(a) * (ring ? 0.35 : 0.8), 0, -Math.cos(a) * (ring ? 0.35 : 0.8)], s: [0.024, 0.044, 0.024], c: { y: [lotus, lighten(lotus, 0.5)] } }, 5, 4);
    }
    bead(s, { at: [-0.42, 0.1, 0.2], s: 0.018, c: '#FFE27A' }, 6, 4);
    // cattails and grass at the back
    for (const [x, z, H] of [[-0.68, -0.42, 0.42], [-0.6, -0.5, 0.52], [-0.74, -0.34, 0.33], [0.72, 0.36, 0.3]] as const) {
      s.cyl(0.008, 0.012, H, { at: [x, H / 2, z], c: { y: [STEM, LEAF_L] }, sway: [0, 0.35] }, 4, true);
      bead(s, { at: [x, H + 0.03, z], s: [0.022, 0.058, 0.022], c: { y: ['#8A5E45', '#B58258'] }, sway: 0.35 }, 7, 5);
      s.blade([[x, 0.02, z], [x + 0.03, H * 0.45, z + 0.02], [x + 0.09, H * 0.72, z + 0.05]], t => 0.015 * (1 - t * 0.7), 0.004, { c: { y: [STEM, LEAF_L] }, sway: [0, 0.35] }, 4);
    }
    const dyn = (): Dyn => {
      const grp = new THREE.Group();
      const duck = one(duckGeo());
      const rg = new Geo();
      rg.ring(0.15, 0.006, { s: [0.85, 1, 1.12], c: lighten(water, 0.72) }, 20, 4);
      const ripple = new THREE.Mesh(rg.build(), MAT.soft);
      grp.add(duck, ripple);
      const gl = new Geo();
      bead(gl, { s: [0.07, 0.003, 0.012], c: '#FFFFFF' }, 6, 3);
      const spots = [[0.12, 0.28], [-0.1, -0.3], [0.5, 0.12], [-0.52, -0.08], [0.18, -0.12]];
      const glints = swarm(gl.build(), 5, (i, t, q, e, k) => {
        const [x, z] = spots[i], w = Math.max(0, Math.sin(t * 0.9 + i * 1.9));
        q.set(x + Math.sin(t * 0.4 + i) * 0.03, 0.051, z); k.set(0.4 + w * 0.8, 1, w);
      });
      grp.add(glints.obj);
      const update = (dt: number, t: number): void => {
        // round and round in an oval, the beak ahead
        const a = t * 0.34 + 0.9, x = Math.cos(a) * 0.36 + 0.06, z = Math.sin(a) * 0.2 + 0.02;
        duck.position.set(x, 0.048 + Math.sin(t * 2.4) * 0.006, z);
        duck.rotation.set(0, Math.atan2(-Math.sin(a) * 0.36, Math.cos(a) * 0.2), Math.sin(t * 2.4 + 1) * 0.05);
        const u = (t * 0.7) % 1;
        ripple.position.set(x, 0.05, z); ripple.rotation.y = duck.rotation.y; ripple.scale.set(0.8 + u * 0.5, 1 - u * 0.9, 0.8 + u * 0.5);
        glints.update?.(dt, t);
      };
      update(0, 0);
      return { obj: grp, update };
    };
    // (a lesson that counts ducks has its pond without one)
    return p.duck === 0 ? { hard: h, soft: s } : { hard: h, soft: s, dyn };
  },

  ga_fountain: (p): Model => {
    const stone = colorP(p, 'c0', '#FFF6E4'), water = colorP(p, 'c1', '#6FD3D8'), top = colorP(p, 'c2', GOLD);
    const h = new Geo(), s = new Geo();
    const st = { y: [shade(stone, 0.24), lighten(stone, 0.06)] as [ColorLike, ColorLike] };
    h.turned([[0, 0], [0.45, 0], [0.47, 0.05], [0.43, 0.09], [0.45, 0.2], [0.475, 0.235], [0.44, 0.26], [0.4, 0.235], [0.39, 0.14], [0, 0.14]], { c: st }, 26, 3);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; bead(h, { at: [Math.cos(a) * 0.455, 0.145, Math.sin(a) * 0.455], s: 0.024, c: lighten(top, 0.12) }, 7, 5); }
    const pool = lighten(water, 0.12), deep = mix(water, '#5B7FD0', 0.24);
    h.disc(0.405, { at: [0, 0.2, 0], c: { fn: v => mix(lighten(water, 0.46), deep, Math.min(1, Math.hypot(v.x, v.z) / 0.4)) }, glow: 0.14 }, 24);
    h.turned([[0.13, 0.14], [0.1, 0.2], [0.055, 0.3], [0.062, 0.42], [0.05, 0.54], [0.085, 0.62], [0.22, 0.67], [0.27, 0.74], [0.255, 0.765], [0.225, 0.745], [0.2, 0.71], [0, 0.7]], { c: st }, 22, 3);
    h.disc(0.232, { at: [0, 0.735, 0], c: pool, glow: 0.14 }, 20);
    h.turned([[0.05, 0.72], [0.035, 0.8], [0.045, 0.86], [0.03, 0.92], [0, 0.93]], { c: st }, 12, 3);
    star5(h, 0.105, 0.05, { at: [0, 1.06, 0], c: { y: [shade(top, 0.1), lighten(top, 0.24)] }, glow: 0.5 });
    bead(h, { at: [0, 0.94, 0], s: 0.032, c: lighten(top, 0.1) }, 8, 6);
    // six clear ribbons falling from the small bowl to the pool
    const arc = (a: number, u: number): V3 => { const r = 0.25 + 0.115 * Math.min(1, u * 1.5); return [Math.cos(a) * r, 0.755 + 0.05 * Math.sin(Math.min(1, u * 3) * PI) - 0.54 * u * u, Math.sin(a) * r]; };
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.26;
      s.taper([arc(a, 0), arc(a, 0.25), arc(a, 0.55), arc(a, 0.8), arc(a, 1)], t => 0.013 + 0.007 * t, { c: { y: [lighten(water, 0.4), lighten(water, 0.75)] }, glow: 0.2 }, 8, 6, false);
    }
    const dyn = (): Dyn => {
      const g = new Geo();
      bead(g, { s: [0.017, 0.021, 0.017], c: { y: [lighten(water, 0.5), '#FFFFFF'] }, glow: 0.25 }, 6, 4);
      const drops = swarm(g.build(), 20, (i, t, q, _e, k) => {
        if (i < 12) {
          const u = (t * 0.95 + i * 0.283) % 1, v = arc(((i % 6) / 6) * TAU + 0.26, u);
          q.set(v[0] * 1.04, v[1] + 0.012, v[2] * 1.04); k.setScalar(0.7 + u * 0.6);
        } else {
          // splashes where the ribbons land
          const j = i - 12, u = (t * 1.7 + j * 0.37) % 1, a = (((j * 5) % 6) / 6) * TAU + 0.26 + (j % 2 ? 0.16 : -0.16);
          q.set(Math.cos(a) * (0.36 - u * 0.07), 0.2 + Math.sin(u * PI) * 0.07, Math.sin(a) * (0.36 - u * 0.07)); k.setScalar(0.75 * (1 - u * 0.6));
        }
      });
      const rg = new Geo();
      rg.ring(0.2, 0.006, { c: lighten(water, 0.7) }, 22, 4);
      const rings = swarm(rg.build(), 2, (i, t, q, _e, k) => { const u = (t * 0.45 + i * 0.5) % 1; q.set(0, 0.204, 0); k.set(0.75 + u * 1.1, 1 - u * 0.9, 0.75 + u * 1.1); });
      return together(drops, rings);
    };
    return { hard: h, soft: s, dyn };
  },

  ga_birdbath: (p): Model => {
    const stone = colorP(p, 'c0', '#D6CCE2'), water = colorP(p, 'c1', '#6FD3D8'), bird = colorP(p, 'c2', '#A8DDF5');
    const h = new Geo();
    h.turned([[0, 0], [0.18, 0], [0.19, 0.04], [0.13, 0.08], [0.066, 0.17], [0.058, 0.36], [0.085, 0.46], [0.2, 0.52], [0.238, 0.585], [0.22, 0.61], [0.19, 0.59], [0.16, 0.56], [0, 0.55]], { c: { y: [shade(stone, 0.22), lighten(stone, 0.14)] } }, 20, 3);
    h.disc(0.196, { at: [0, 0.59, 0], c: { fn: v => mix(lighten(water, 0.4), water, Math.min(1, Math.hypot(v.x, v.z) / 0.19)) }, glow: 0.12 }, 18);
    for (let i = 0; i < 3; i++) heart5(h, 0.05, 0.016, { at: [Math.sin((i / 3) * TAU) * 0.064, 0.27, Math.cos((i / 3) * TAU) * 0.064], rot: [0, (i / 3) * TAU, 0], c: lighten(bird, 0.2) });
    const dyn = (): Dyn => {
      const grp = new THREE.Group();
      const b = one(birdGeo(bird));
      grp.add(b);
      const rg = new Geo();
      rg.ring(0.06, 0.005, { c: lighten(water, 0.75) }, 14, 4);
      const ripple = new THREE.Mesh(rg.build(), MAT.soft);
      grp.add(ripple);
      const update = (_dt: number, t: number): void => {
        // two hops along the rim, a look around, a splash with its tail
        const u = (t % 5.2) / 5.2, hop = u < 0.12 ? u / 0.12 : u < 0.2 ? 0 : u < 0.32 ? (u - 0.2) / 0.12 : 0;
        const a = 0.75 + (u < 0.12 ? hop * 0.28 : u < 0.2 ? 0.28 : u < 0.32 ? 0.28 + hop * -0.28 : 0);
        b.position.set(Math.cos(a) * 0.185, 0.606 + Math.sin(hop * PI) * 0.07, Math.sin(a) * 0.185);
        const peck = u > 0.55 && u < 0.72 ? Math.abs(Math.sin((u - 0.55) * 37)) * 0.5 : 0;
        b.rotation.set(peck, PI / 2 - a + PI + Math.sin(t * 0.7) * 0.5 * (peck ? 0 : 1), 0, 'YXZ');
        const w = (t * 0.6) % 1;
        ripple.position.set(0.02, 0.594, 0.02); ripple.scale.set(0.5 + w * 1.6, 1 - w * 0.9, 0.5 + w * 1.6);
      };
      update(0, 0);
      return { obj: grp, update };
    };
    return { hard: h, dyn };
  },

  // ───────────────────────── flat on the ground ─────────────────────────

  ga_path_stone: (p, rnd): Model => {
    const a = colorP(p, 'c0', '#D6CCE2'), b = colorP(p, 'c1', '#B4A7CC');
    const h = new Geo(), s = new Geo();
    const slab = (x: number, z: number, r: number, c: ColorLike, turn: number, sz = 0.84): void => {
      h.lathe([[r, 0], [r * 0.985, 0.016], [r * 0.88, 0.029], [0, 0.031]], { at: [x, 0, z], rot: [0, turn, 0], s: [1, 1, sz], c: { fn: (v, n) => mix(shade(c, 0.2), lighten(c, 0.12), n.y > 0.9 ? 0.72 + v.x * 0.9 : 0.2) } }, 9);
    };
    slab(-0.33, 0.055, 0.155, a, 0.4); slab(0.0, -0.07, 0.17, mix(a, b, 0.4), 1.2, 0.9); slab(0.335, 0.06, 0.15, a, 2.2, 0.88);
    slab(-0.14, 0.18, 0.06, b, 0); slab(0.17, 0.185, 0.054, b, 1); slab(0.2, -0.17, 0.058, a, 2); slab(-0.2, -0.185, 0.052, b, 0.6);
    for (const [x, z] of [[-0.16, -0.02], [0.17, 0.03], [0.44, -0.13], [-0.44, -0.12]] as const) {
      for (let k = 0; k < 3; k++) s.cone(0.014, 0.06 + rnd() * 0.02, { at: [x + (k - 1) * 0.02, 0.028, z + rnd() * 0.02], rot: [0, 0, (k - 1) * -0.4], c: { y: [STEM, LEAF_L] }, sway: [0, 0.1] }, 4);
    }
    return { hard: h, soft: s };
  },

  ga_path_brick: (p, rnd): Model => {
    const a = colorP(p, 'c0', '#E8A08A'), b = colorP(p, 'c1', '#FFC9A3');
    const h = new Geo();
    pbox(h, 0.996, 0.012, 0.496, { at: [0, 0.006, 0], c: shade(mix(a, b, 0.5), 0.3) });
    for (let r = 0; r < 4; r++) {
      const z = -0.1875 + r * 0.125;
      // odd rows are shifted half a brick, with halves at the ends, so stretches of path join without a seam
      const xs: [number, number][] = r % 2 ? [[-0.4375, 0.125], [-0.25, 0.25], [0, 0.25], [0.25, 0.25], [0.4375, 0.125]] : [[-0.375, 0.25], [-0.125, 0.25], [0.125, 0.25], [0.375, 0.25]];
      for (const [x, w] of xs) {
        const c = mix(mix(a, b, 0.12 + rnd() * 0.75), '#FFFFFF', rnd() * 0.08);
        pbox(h, w - 0.013, 0.03, 0.113, { at: [x, 0.015, z], c: { fn: (_v, n) => (n.y > 0.5 ? c : shade(c, 0.24)) } });
      }
    }
    return { hard: h };
  },

  ga_petals: (p, rnd): Model => {
    const a = colorP(p, 'c0', '#FF9CC0'), b = colorP(p, 'c1', '#FF9EC8');
    const s = new Geo();
    // a big heart drawn with petals, its point toward the front
    const heart = (t: number, k: number): [number, number] => [16 * Math.sin(t) ** 3 * 0.04 * k, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.04 * k - 0.06];
    const drop = (x: number, z: number, i: number, c: ColorLike): void => bead(s, { at: [x, 0.012 + (i % 3) * 0.004, z], rot: [0, rnd() * TAU, 0], s: [0.05, 0.008, 0.031], c }, 6, 3);
    for (let i = 0; i < 58; i++) {
      const [x, z] = heart((i / 58) * TAU, 1.0 + (rnd() - 0.5) * 0.1);
      drop(x, z, i, i % 3 ? a : lighten(b, 0.35));
    }
    for (let i = 0; i < 44; i++) {
      const [x, z] = heart(rnd() * TAU, Math.sqrt(rnd()) * 0.86);
      drop(x, z, i, i % 4 === 0 ? '#FFFFFF' : i % 2 ? lighten(a, 0.35) : b);
    }
    return { soft: s };
  },

  ga_blanket: (p): Model => {
    const base = colorP(p, 'c0', '#FDFBFF'), ink = colorP(p, 'c1', '#F0606A');
    const h = new Geo();
    const W = 1.84, D = 1.34, nx = 11, nz = 8, cw = W / nx, cd = D / nz;
    pbox(h, W + 0.05, 0.014, D + 0.05, { at: [0, 0.007, 0], c: shade(ink, 0.06) });
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const k = (i % 2 ? 0 : 0.46) + (j % 2 ? 0 : 0.46);
      h.quad(cw * 1.001, cd * 1.001, { at: [-W / 2 + cw * (i + 0.5), 0.0155, -D / 2 + cd * (j + 0.5)], rot: [-PI / 2, 0, 0], c: mix(base, ink, k) });
    }
    // a soft fringe at both short ends
    for (const x of [-1, 1]) for (let j = 0; j < 17; j++) h.capsule(0.011, 0.045, { at: [x * (W / 2 + 0.045), 0.01, -D / 2 + 0.03 + (j * (D - 0.06)) / 16], rot: [0, 0, PI / 2], c: lighten(base, 0.1) }, 5);
    return { hard: h };
  },

  // ───────────────────────── small things ─────────────────────────

  ga_gnome: (p): Model => {
    const hat = colorP(p, 'c0', '#F0606A'), coat = colorP(p, 'c1', '#A8DDF5'), beard = colorP(p, 'c2', '#FDFBFF');
    const h = new Geo();
    const skin = '#FFD3B4';
    for (const x of [-1, 1]) bead(h, { at: [x * 0.045, 0.022, 0.03], s: [0.042, 0.026, 0.058], c: grad2('#8A5E45', 0.2, 0.1) }, 8, 5);
    h.turned([[0, 0.02], [0.095, 0.03], [0.112, 0.09], [0.088, 0.17], [0.05, 0.215], [0, 0.22]], { c: { y: [shade(coat, 0.22), lighten(coat, 0.08)] } }, 14, 3);
    h.ring(0.106, 0.014, { at: [0, 0.1, 0], c: '#8A5E45' }, 18, 6);
    lbox(h, 0.04, 0.034, 0.02, { at: [0, 0.1, 0.112], c: GOLD }, 0.007);
    for (const x of [-1, 1]) {
      h.taper([[x * 0.08, 0.175, 0.02], [x * 0.118, 0.135, 0.055], [x * 0.09, 0.115, 0.1]], t => 0.03 - 0.006 * t, { c: coat }, 4, 7);
      bead(h, { at: [x * 0.086, 0.115, 0.108], s: 0.024, c: skin }, 7, 5);
    }
    bead(h, { at: [0, 0.25, 0.012], s: [0.074, 0.066, 0.068], c: skin }, 12, 8);
    // a plump beard, a round nose, bright eyes under the hat
    bead(h, { at: [0, 0.195, 0.062], s: [0.074, 0.074, 0.042], c: { y: [shade(beard, 0.14), beard] } }, 11, 8);
    bead(h, { at: [0, 0.14, 0.076], s: [0.04, 0.046, 0.03], c: { y: [shade(beard, 0.18), beard] } }, 8, 6);
    for (const x of [-1, 1]) {
      bead(h, { at: [x * 0.026, 0.226, 0.092], rot: [0, 0, x * -0.35], s: [0.03, 0.013, 0.013], c: lighten(beard, 0.3) }, 7, 4);
      bead(h, { at: [x * 0.03, 0.268, 0.074], s: [0.0105, 0.0135, 0.007], c: INK }, 6, 4);
      bead(h, { at: [x * 0.05, 0.245, 0.066], s: [0.012, 0.008, 0.005], c: BLUSH }, 5, 3);
    }
    bead(h, { at: [0, 0.243, 0.092], s: [0.026, 0.022, 0.024], c: '#FFAE96' }, 9, 6);
    const cap = new Geo();
    cap.taper([[0, -0.01, 0], [0.005, 0.08, -0.004], [0.028, 0.16, -0.008], [0.06, 0.2, -0.008]], t => 0.084 * (1 - t) ** 0.9 + 0.012, { c: { y: [shade(hat, 0.18), lighten(hat, 0.12)] } }, 8, 12);
    cap.ring(0.076, 0.016, { c: lighten(hat, 0.34) }, 18, 6);
    h.merge(cap, { at: [0, 0.298, -0.014], rot: [-0.3, 0, 0] });
    // a daisy in its hand
    h.cyl(0.005, 0.005, 0.11, { at: [0.095, 0.165, 0.115], c: STEM }, 4);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; bead(h, { at: [0.095 + Math.cos(a) * 0.022, 0.228 + Math.sin(a) * 0.022, 0.115], rot: [0, 0, a], s: [0.017, 0.01, 0.006], c: '#FFFFFF' }, 5, 3); }
    bead(h, { at: [0.095, 0.228, 0.121], s: 0.011, c: GOLD }, 6, 4);
    return { hard: h };
  },

  ga_pinwheel: (p): Model => {
    const a = colorP(p, 'c0', '#FF9E8A'), b = colorP(p, 'c1', '#FFE27A'), stick = colorP(p, 'c2', '#FDFBFF');
    const h = new Geo(), s = new Geo();
    h.cyl(0.012, 0.014, 0.5, { at: [0, 0.25, 0], c: { y: [shade(stick, 0.2), stick] } }, 8);
    bead(s, { at: [0, 0.012, 0], s: [0.085, 0.03, 0.075], c: { y: [shade(LEAF, 0.18), LEAF_L] } }, 9, 5);
    for (const [x, z, c] of [[0.06, 0.04, a], [-0.055, 0.045, b]] as const) { bead(s, { at: [x, 0.05, z], s: [0.02, 0.013, 0.02], c: lighten(c, 0.2) }, 6, 4); bead(s, { at: [x, 0.06, z], s: 0.008, c: GOLD }, 4, 3); }
    const dyn = (): Dyn => {
      const g = new Geo();
      for (let k = 0; k < 4; k++) {
        const v = new Geo(), c = k % 2 ? b : a;
        // one folded vane: a pale back and a curled front
        v.extrude([[0, 0], [0.155, 0.015], [0.135, 0.125], [0.02, 0.06]], 0.012, { at: [0, 0, -0.008], c: { y: [c, lighten(c, 0.22)] } }, 0.004, 2);
        v.extrude([[0, 0], [0.155, 0.015], [0.075, 0.055]], 0.012, { at: [0, 0, 0.014], c: { y: [lighten(c, 0.34), lighten(c, 0.5)] } }, 0.004, 2);
        g.merge(v, { rot: [0, 0, (k * PI) / 2] });
      }
      bead(g, { at: [0, 0, 0.028], s: [0.024, 0.024, 0.014], c: GOLD }, 8, 5);
      const m = new THREE.Mesh(g.build(), MAT.soft);
      m.castShadow = true;
      m.position.set(0, 0.49, 0.026);
      const update = (_dt: number, t: number): void => { m.rotation.z = -(t * 1.7 + Math.sin(t * 0.6) * 1.3); };
      update(0, 0);
      return { obj: m, update };
    };
    return { hard: h, soft: s, dyn };
  },

  ga_snail: (p): Model => {
    const shell = colorP(p, 'c0', '#FFC9A3'), body = colorP(p, 'c1', '#FFF6E4');
    const h = new Geo();
    // body along x, looking to the front-right; a round shell with a spiral on both sides
    const b = new Geo();
    b.taper([[-0.17, 0.018, 0], [-0.06, 0.032, 0], [0.06, 0.036, 0], [0.125, 0.07, 0], [0.142, 0.135, 0]], t => 0.022 + 0.03 * Math.sin(Math.min(1, t * 1.25) * PI * 0.62), { c: { y: [shade(body, 0.16), body] } }, 10, 9);
    b.ball(0.058, { at: [0.148, 0.156, 0], c: { y: [shade(body, 0.08), lighten(body, 0.2)] } }, 12);
    for (const z of [-1, 1]) {
      b.taper([[0.15, 0.19, z * 0.022], [0.156, 0.23, z * 0.036]], () => 0.009, { c: body }, 2, 6);
      bead(b, { at: [0.158, 0.244, z * 0.04], s: 0.018, c: INK }, 7, 5);
      bead(b, { at: [0.168, 0.25, z * 0.046], s: 0.0055, c: '#FFFFFF' }, 4, 3);
      bead(b, { at: [0.178, 0.142, z * 0.038], s: [0.008, 0.009, 0.012], c: BLUSH }, 5, 3);
    }
    b.tube([[0.198, 0.152, -0.018], [0.206, 0.142, 0], [0.198, 0.152, 0.018]], 0.0045, { c: INK }, 5, 4);
    b.ball(0.112, { at: [-0.03, 0.135, 0], s: [1, 1, 0.72], c: { y: [shade(shell, 0.2), lighten(shell, 0.14)] } }, 16);
    for (const z of [-1, 1]) {
      const pts: V3[] = [];
      for (let i = 0; i <= 18; i++) { const u = i / 18, a = u * TAU * 1.7 + 0.5, r = 0.094 * (1 - u * 0.92); pts.push([-0.03 + Math.cos(a) * r, 0.135 + Math.sin(a) * r, z * (0.046 + (0.112 - r) * 0.34)]); }
      b.tube(pts, 0.0095, { c: shade(shell, 0.26) }, 30, 5);
    }
    h.merge(b, { rot: [0, -0.62, 0], s: 1.08 });
    return { hard: h };
  },

  ga_mushrooms: (p): Model => {
    const cap = colorP(p, 'c0', '#FF9E8A'), dots = colorP(p, 'c1', '#FFF6E4');
    const h = new Geo(), s = new Geo();
    bead(s, { at: [0, 0.01, 0], s: [0.17, 0.028, 0.15], c: { y: [shade(LEAF, 0.18), LEAF_L] } }, 10, 5);
    for (const [x, z, k, lean] of [[-0.03, -0.02, 1, -0.06], [0.11, 0.05, 0.62, 0.16], [-0.12, 0.075, 0.5, -0.14]] as const) {
      const g = new Geo();
      g.turned([[0.05, 0], [0.042, 0.04], [0.034, 0.15], [0.04, 0.21]], { c: { y: ['#EADFD8', '#FFFDF6'] }, glow: 0.35 }, 9, 2);
      // the cap glows from inside at night
      g.turned([[0.03, 0.205], [0.118, 0.195], [0.138, 0.225], [0.122, 0.292], [0.066, 0.35], [0, 0.366]], { c: { y: [shade(cap, 0.14), lighten(cap, 0.2)] }, glow: 0.85 }, 14, 3);
      g.ring(0.112, 0.013, { at: [0, 0.203, 0], c: lighten(cap, 0.5), glow: 0.9 }, 16, 5);
      for (let i = 0; i < 7; i++) {
        const a = i * 2.39996 + 0.5, e = i === 0 ? 1.45 : 0.42 + (i % 3) * 0.28, r = 0.125;
        bead(g, { at: [Math.cos(a) * Math.cos(e) * r, 0.236 + Math.sin(e) * r * 0.98, Math.sin(a) * Math.cos(e) * r], s: [0.021, 0.018, 0.021], c: lighten(dots, 0.2), glow: 1 }, 6, 4);
      }
      if (k === 1) face(g, [0, 0.118, 0.038], 0.72);
      h.merge(g, { at: [x, 0.012, z], rot: [0, 0, -lean], s: k });
    }
    for (const [x, z] of [[0.05, 0.12], [-0.05, 0.13]] as const) for (const d of [-1, 0, 1]) s.cone(0.012, 0.07, { at: [x + d * 0.014, 0.05, z], rot: [0, 0, d * -0.35], c: { y: [STEM, LEAF_L] }, sway: [0, 0.1] }, 4);
    return { hard: h, soft: s };
  },

  ga_watering_can: (p): Model => {
    const can = colorP(p, 'c0', '#A8DDF5'), fl = colorP(p, 'c1', '#FF9CC0');
    const h = new Geo(), s = new Geo();
    const c = { y: [shade(can, 0.22), lighten(can, 0.12)] as [ColorLike, ColorLike] };
    h.turned([[0, 0], [0.098, 0], [0.106, 0.02], [0.102, 0.15], [0.086, 0.186], [0.07, 0.186], [0.07, 0.165], [0, 0.165]], { at: [-0.02, 0, 0], c }, 18, 2);
    for (const y of [0.036, 0.142]) h.ring(0.105, 0.0095, { at: [-0.02, y, 0], c: lighten(can, 0.42) }, 20, 5);
    h.taper([[0.07, 0.06, 0], [0.13, 0.11, 0], [0.19, 0.205, 0]], t => 0.024 - 0.008 * t, { c }, 6, 8, false);
    h.cyl(0.042, 0.02, 0.034, { at: [0.2, 0.222, 0], rot: [0, 0, -0.85], c: lighten(can, 0.3) }, 12);
    h.tube([[-0.11, 0.15, 0], [-0.19, 0.14, 0], [-0.185, 0.05, 0], [-0.115, 0.04, 0]], 0.012, { c: lighten(can, 0.3) }, 12, 6);
    h.tube([[-0.08, 0.18, 0], [-0.05, 0.255, 0], [0.02, 0.255, 0], [0.05, 0.18, 0]], 0.012, { c: lighten(can, 0.3) }, 12, 6);
    heart5(h, 0.07, 0.016, { at: [-0.02, 0.09, 0.104], c: fl });
    for (const [x, z, H, k] of [[-0.02, 0.0, 0.15, 0], [-0.065, 0.03, 0.1, 1], [0.03, 0.025, 0.11, 2]] as const) {
      s.cyl(0.006, 0.008, H, { at: [x, 0.16 + H / 2, z], c: STEM, sway: [0, 0.12] }, 4, true);
      const col = k === 1 ? '#FFFFFF' : k === 2 ? lighten(fl, 0.35) : fl;
      for (let j = 0; j < 6; j++) { const a = (j / 6) * TAU; bead(s, { at: [x + Math.cos(a) * 0.026, 0.165 + H, z + Math.sin(a) * 0.026], rot: [0, -a, 0.25], s: [0.022, 0.009, 0.015], c: col, sway: 0.12 }, 5, 3); }
      bead(s, { at: [x, 0.173 + H, z], s: [0.014, 0.011, 0.014], c: GOLD, sway: 0.12 }, 6, 4);
      bead(s, { at: [x + 0.02, 0.18 + H * 0.4, z + 0.01], rot: [0, k, 0.6], s: [0.03, 0.006, 0.014], c: LEAF_L, sway: 0.08 }, 5, 3);
    }
    return { hard: h, soft: s };
  },
});
