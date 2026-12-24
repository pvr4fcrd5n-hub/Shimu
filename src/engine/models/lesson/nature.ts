/**
 * Trees, logs and stones as the lesson pictures need them: seen from two steps away, so their leaves, bark and rings
 * have to be there. (The islands have their own, lighter ones: src/engine/models/nature.ts.) Ids: wo_*.
 */
import * as THREE from 'three';
import { Geo, type V3 } from '../../kit/geo';
import { TAU } from '../../kit/math';
import { darken, lighten, mix, type ColorLike } from '../../kit/palette';
import { defineModels, type Model, type Params } from '../types';
import { Clay } from './animals_parts';

const str = (p: Params, k: string, d: string): string => (typeof p[k] === 'string' ? (p[k] as string) : d);
const BARK = '#B7835F', WOOD = '#F3D7A8', RING = '#D7AE7C', MOSS = '#8FD07F';

/** Leaves painted on a crown, in little groups of three that point down and out: lighter than what is under them. */
function leaves(clay: Clay, n: number, size: number, rnd: () => number, where: (i: number) => V3, c: (y: number) => ColorLike): void {
  for (let i = 0; i < n; i++) {
    const at = where(i), { p, n: nor } = clay.near(at), turn = (rnd() - 0.5) * 1.2;
    if (nor.y < -0.25) continue;
    for (const k of [-1, 0, 1]) {
      const s = size * (k ? 0.82 : 1) * (0.85 + rnd() * 0.3), a = turn + k * 0.95, up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3().crossVectors(up, nor);
      if (side.lengthSq() < 0.01) side.set(1, 0, 0);
      side.normalize(); up.crossVectors(nor, side);
      const q = p.clone().addScaledVector(side, Math.sin(a) * s * 0.62).addScaledVector(up, -Math.cos(a) * s * 0.62);
      clay.mark(0, 0, s * 0.3, s * 0.55, c(p.y), { at: [q.x, q.y, q.z], rot: a, soft: 0.12, seg: 10, rows: 2, lift: 0.14, shape: t => 1 - 0.26 * Math.abs(Math.cos(t)) ** 0.7 * (Math.sin(t) < 0 ? 1 : 0.6) });
    }
  }
}

/** Points spread evenly over a ball around `at`. */
const around = (at: V3, r: number, n: number, rnd: () => number, from = -0.75) => (i: number): V3 => {
  const y = from + (1 - from) * ((i + 0.5) / n), a = i * 2.39996 + rnd() * 0.5, k = Math.sqrt(Math.max(0, 1 - y * y));
  return [at[0] + Math.cos(a) * k * r, at[1] + y * r, at[2] + Math.sin(a) * k * r];
};

/** A line in the bark, pointed at both ends. */
const furrow = (T: Clay, at: V3, rx: number, ry: number, c: ColorLike): unknown => T.mark(0, 0, rx, ry, c, { at, soft: 0.2, seg: 10, rows: 2, lift: 0.1, shape: t => 1 - 0.3 * Math.abs(Math.sin(2 * t)) });

/** A trunk with roots and a few furrows, forking into the crown. */
function trunk(g: Geo, h: number, r: number, rnd: () => number, c = BARK, lean = 0.05): void {
  const T = new Clay(g, 0.05);
  T.limb([[0, 0, 0], [lean * 0.4, h * 0.5, 0.01], [lean, h, 0]], [r * 1.22, r * 0.86, r * 0.8], c);
  T.limb([[lean * 0.7, h * 0.72, 0], [lean + 0.26, h * 1.12, 0.06]], [r * 0.6, r * 0.42], c, { k: 0.08 });
  T.limb([[lean * 0.7, h * 0.76, 0], [lean - 0.28, h * 1.14, 0.02]], [r * 0.6, r * 0.42], c, { k: 0.08 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.5 + rnd() * 0.4, d = r * (1.9 + rnd() * 0.4);
    T.limb([[Math.cos(a) * r * 0.5, r * 0.95, Math.sin(a) * r * 0.5], [Math.cos(a) * d * 0.62, r * 0.36, Math.sin(a) * d * 0.62], [Math.cos(a) * d, 0.0, Math.sin(a) * d]], [r * 0.5, r * 0.4, r * 0.2], c, { k: 0.1 });
  }
  T.skin();
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + rnd() * 0.5, y = h * (0.2 + ((i * 0.618) % 1) * 0.55); furrow(T, [Math.cos(a) * r, y, Math.sin(a) * r], 0.013, 0.05 + rnd() * 0.06, darken(c, 0.14)); }
}

/** Three or four rings in the cut wood; the disc looks along +y of its own frame. */
function rings(g: Geo, at: V3, rot: V3, r: number): void {
  g.cyl(r, r, 0.02, { at, rot, c: WOOD }, 26);
  const n = new THREE.Vector3(0, 0.0112, 0).applyEuler(new THREE.Euler(...rot));
  for (const [k, w] of [[0.86, 0.02], [0.58, 0.014], [0.3, 0.014]] as const) g.ring(r * k, r * w * 2.4, { at: [at[0] + n.x, at[1] + n.y, at[2] + n.z], rot, c: k > 0.8 ? mix(RING, BARK, 0.35) : RING }, 28, 5);
}

/** A stone: a few lumps, darker below, with moss on its shoulder. */
function rock(p: Params, rnd: () => number): Model {
  const g = new Geo(), T = new Clay(g, 0.04), c = str(p, 'c0', '#B4B2C6');
  // a round stone with a smaller one beside it; painted, it has no moss
  const stone = (x: number, z: number, r: number, h: number, sides: V3[]): void => {
    T.ball([x, h * 0.42, z], [r, h * 0.62, r * 0.88], c, { k: 0.012 });
    // broad flat sides with soft edges: it is a stone, not a potato
    for (const [a, up, d] of sides) { const e = Math.cos(up), n: V3 = [Math.sin(a) * e, Math.sin(up), Math.cos(a) * e], R = 0.9, far = Math.hypot(n[0] * r, n[1] * h * 0.62, n[2] * r * 0.88) * d; T.ball([x + n[0] * (far + R), h * 0.42 + n[1] * (far + R), z + n[2] * (far + R)], R, c, { cut: true, k: 0.02 }); }
  };
  stone(-0.06, 0, 0.36, 0.5, [[0.5, 0.55, 0.8], [-0.75, 0.5, 0.82], [1.75, 0.35, 0.8], [-0.1, 1.35, 0.84], [0.05, 0.02, 0.86], [-1.7, 0.2, 0.84], [3, 0.5, 0.8]]);
  if (!p.c0) T.stain([-0.2, 0.47, 0.02], [0.17, 0.1, 0.16], MOSS, 0.4);
  for (let i = 0; i < 5; i++) T.stain([-0.3 + rnd() * 0.6, 0.1 + rnd() * 0.2, 0.28], 0.03 + rnd() * 0.02, lighten(c, 0.1), 0.5);
  T.skin();
  return { soft: g, radius: 0.42, thumb: { yaw: 0.2 } };
}

defineModels({
  wo_tree: (p, rnd): Model => {
    const g = new Geo(), c = str(p, 'c0', '#72CF80'), lo = mix(c, '#2FA67C', 0.4), hi = mix(c, '#D2F797', 0.6);
    trunk(g, 1.2, 0.175, rnd);
    const T = new Clay(g, 0.07), Y = 1.78; T.floor = false;
    T.ball([0.03, Y, 0], [0.82, 0.62, 0.76], c);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.3, r = 0.36 + rnd() * 0.08; T.ball([Math.cos(a) * 0.72, Y - 0.16 + rnd() * 0.16, Math.sin(a) * 0.64], [r, r * 0.86, r], mix(lo, c, 0.35 + rnd() * 0.3), { k: 0.07, kc: 0.09 }); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.75, r = 0.36 + rnd() * 0.07; T.ball([Math.cos(a) * 0.5, Y + 0.3 + rnd() * 0.1, Math.sin(a) * 0.44], [r, r * 0.86, r], mix(c, hi, 0.25 + rnd() * 0.3), { k: 0.07, kc: 0.09 }); }
    T.ball([-0.16, Y + 0.6, 0.1], [0.4, 0.32, 0.38], hi, { k: 0.08, kc: 0.09 }).ball([0.24, Y + 0.55, -0.06], [0.34, 0.28, 0.33], mix(c, hi, 0.7), { k: 0.08, kc: 0.09 });
    T.skin();
    leaves(T, 30, 0.17, rnd, around([0.02, Y + 0.1, 0], 1.25, 30, rnd, -0.4), y => mix(mix(lo, hi, 0.45), mix(hi, '#FFFFFF', 0.28), Math.min(1, Math.max(0, (y - Y + 0.4) / 1.2))));
    return { soft: g, radius: 0.42, thumb: { yaw: 0 } };
  },

  wo_pine: (p, rnd): Model => {
    const g = new Geo(), c = str(p, 'c0', '#5FBE97'), lo = mix(c, '#2C8C86', 0.35), hi = mix(c, '#CDF5A0', 0.5);
    const B = new Clay(g, 0.05); B.limb([[0, 0, 0], [0, 0.7, 0]], [0.17, 0.13], BARK); B.skin();
    const tiers: [y: number, r: number][] = [[0.62, 0.86], [1.08, 0.7], [1.52, 0.53], [1.93, 0.35]];
    tiers.forEach(([y, r], i) => {
      const T = new Clay(g, 0.062); T.floor = false;
      const top = mix(lo, hi, 0.12 + i * 0.24), n = 10 - i;
      T.ball([0, y + r * 0.2, 0], [r * 0.6, r * 0.42, r * 0.6], top);
      T.limb([[0, y + r * 0.2, 0], [0, y + r * 0.78 + 0.08, 0]], [r * 0.42, 0.07], top, { k: 0.1 });
      for (let j = 0; j < n; j++) {
        const a = (j / n) * TAU + i * 0.5, d = r * (0.95 + rnd() * 0.1);
        T.limb([[Math.cos(a) * r * 0.3, y + r * 0.34, Math.sin(a) * r * 0.3], [Math.cos(a) * d * 0.72, y + r * 0.1, Math.sin(a) * d * 0.72], [Math.cos(a) * d, y - r * 0.13, Math.sin(a) * d]], [r * 0.24, r * 0.21, r * 0.07], mix(top, hi, 0.2), { k: 0.05, kc: 0.12 });
      }
      T.skin();
    });
    return { soft: g, radius: 0.38 };
  },

  wo_bush: (p, rnd): Model => {
    const g = new Geo(), T = new Clay(g, 0.05), c = str(p, 'c0', '#72CF80'), lo = mix(c, '#2FA67C', 0.36), hi = mix(c, '#D2F797', 0.55);
    T.ball([0, 0.28, 0], [0.5, 0.36, 0.4], c);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + 0.2, r = 0.22 + rnd() * 0.05; T.ball([Math.cos(a) * 0.46, 0.19 + rnd() * 0.06, Math.sin(a) * 0.36], r, mix(lo, c, 0.4 + rnd() * 0.3), { k: 0.05, kc: 0.07 }); }
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.8, r = 0.23 + rnd() * 0.05; T.ball([Math.cos(a) * 0.24, 0.5 + rnd() * 0.05, Math.sin(a) * 0.2], r, mix(c, hi, 0.4 + rnd() * 0.4), { k: 0.05, kc: 0.07 }); }
    T.skin();
    leaves(T, 16, 0.12, rnd, around([0, 0.3, 0], 0.85, 16, rnd, 0.0), y => mix(mix(lo, hi, 0.45), mix(hi, '#FFFFFF', 0.28), Math.min(1, y / 0.7)));
    return { soft: g, radius: 0.5 };
  },

  wo_log: (p, rnd): Model => {
    const g = new Geo(), T = new Clay(g, 0.032), c = str(p, 'c0', BARK), r = 0.235, L = 0.66;
    T.limb([[-L, r, 0], [0, r * 1.03, 0], [L, r, 0]], [r, r * 1.03, r], c, { k: 0.02 });
    // cut straight at both ends
    for (const s of [-1, 1]) T.ball([s * (L + 0.5), r, 0], [0.5, 0.6, 0.6], c, { cut: true, k: 0.02 });
    T.limb([[0.3, r * 1.4, 0.06], [0.42, r * 2.25, 0.13]], [0.075, 0.06], c, { k: 0.05 });
    T.stain([-0.34, r * 2.02, 0.02], [0.3, 0.12, 0.2], MOSS, 0.4);
    T.skin();
    for (let i = 0; i < 13; i++) {
      const a = -0.35 + (i / 13) * (Math.PI + 0.7), w = 0.09 + rnd() * 0.13, x = -0.5 + ((i * 0.618) % 1) * 1.0;
      if (Math.abs(x) + w < L - 0.04) furrow(T, [x, r + Math.sin(a) * r, Math.cos(a) * r], w, 0.013, darken(c, 0.15));
    }
    g.ball(0.052, { at: [0.427, r * 2.31, 0.134], s: [1, 0.35, 1], rot: [0.3, 0, -0.42], c: WOOD }, 12);
    for (const s of [-1, 1]) rings(g, [s * (L - 0.012), r, 0], [0, 0, (-s * Math.PI) / 2], r * 0.88);
    return { soft: g, radius: 0.5, thumb: { yaw: 0.5 } };
  },

  wo_stump: (p, rnd): Model => {
    const g = new Geo(), T = new Clay(g, 0.036), c = str(p, 'c0', BARK), r = 0.25, h = 0.36;
    T.limb([[0, -0.05, 0], [0, h + 0.2, 0]], [r * 1.12, r * 0.96], c);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.35 + rnd() * 0.3, d = r * (1.7 + rnd() * 0.25); T.limb([[Math.cos(a) * r * 0.6, 0.16, Math.sin(a) * r * 0.6], [Math.cos(a) * d * 0.68, 0.06, Math.sin(a) * d * 0.68], [Math.cos(a) * d, 0, Math.sin(a) * d]], [0.1, 0.075, 0.035], c, { k: 0.09 }); }
    T.ball([0, h + 0.5, 0], [0.7, 0.5, 0.7], c, { cut: true, k: 0.02 });
    T.stain([-0.2, 0.08, 0.2], [0.14, 0.12, 0.12], MOSS, 0.5);
    T.skin();
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + rnd() * 0.3; furrow(T, [Math.cos(a) * r, 0.17 + rnd() * 0.09, Math.sin(a) * r], 0.012, 0.045 + rnd() * 0.045, darken(c, 0.15)); }
    rings(g, [0, h - 0.008, 0], [0, 0, 0], r * 0.9);
    return { soft: g, radius: 0.3 };
  },

  wo_rock: rock,
});
