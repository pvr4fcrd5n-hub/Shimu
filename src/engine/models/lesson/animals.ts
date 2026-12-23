/**
 * Animals of the lessons (cow, owl, snake…), for the 3D pictures of the study packs. Ids: an_*.
 * They are animals, not people of the village: on four legs or two wings, without clothes, but with the same big
 * heads, short legs and ink eyes. `how` = 'sleep' | 'eat' | 'sit' where it makes sense for them; `c0` = their coat.
 * Each one is modelled in units of its own (about 1 tall) and brought to its size at the end (`k`).
 */
import type { V3 } from '../../kit/geo';
import { Geo } from '../../kit/geo';
import { lighten, mix, shade, type ColorLike } from '../../kit/palette';
import { long, pointed, round } from '../../critter/sculpt';
import { defineModels, str, type ModelFn } from '../types';
import { colorP } from '../props/common';
import { Clay, INK, WHITE, earOn, face, fourLegs, nose, settleGeo, smile, type Frame, type How } from './animals_parts';

interface Beast { /** What its own units are multiplied by. */ k: number; cell: number; c0: string; how?: How[]; /** The side its picture is taken from. */ yaw?: number; /** It does not stand on the floor. */ float?: boolean; make: (K: Clay, how: How, c0: string) => void }

function beast(b: Beast): ModelFn {
  return p => {
    const g = new Geo(), K = new Clay(g, b.cell), want = str(p, 'how', 'stand') as How;
    if (b.float) K.floor = false;
    b.make(K, b.how?.includes(want) ? want : 'stand', colorP(p, 'c0', b.c0));
    settleGeo(g, b.k);
    return { soft: g, thumb: { yaw: b.yaw ?? 0.55 } };
  };
}

const PINK = '#FFB3C0', CREAM = '#FFF6E8';

/** The head in its place, a little turned: `fn` works in a frame where the head is a ball of radius 1. */
function head(K: Clay, at: V3, r: number, pitch: number, turn: number, tilt: number, fn: () => void): Frame {
  let f = K.frame();
  K.in(at, [pitch, turn, tilt], r, () => { f = K.frame(); fn(); });
  return f;
}

/** A patch with a soft uneven edge. */
const blot = (seed: number, k = 0.13) => (a: number): number => 1 + k * Math.sin(a * 2 + seed) + k * 0.8 * Math.sin(a * 3 + seed * 2.3);
const patch = (K: Clay, c: ColorLike, at: V3, rx: number, ry: number, seed: number): void => { K.mark(0, 0, rx, ry, c, { at, shape: blot(seed), soft: 0.12, seg: 22, rows: 5 }); };
/** A lens-shaped mark (a stripe). */
const stripe = (K: Clay, c: ColorLike, at: V3, w: number, l: number, rot: number): void => { K.mark(0, 0, l, w, c, { at, rot, shape: a => 0.72 + 0.28 * Math.cos(a * 2), soft: 0.25, seg: 14, rows: 3 }); };

/** A tuft of grass to eat. */
function grass(K: Clay, at: V3, r: number): void {
  K.plain(g => {
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4, d = r * (0.12 + 0.07 * (i % 4)), x = at[0] + Math.sin(a) * d * 2, z = at[2] + Math.cos(a) * d * 1.3, h = r * (0.75 + (0.3 * ((i * 7) % 5)) / 5), lx = Math.sin(a) * r * 0.42, lz = Math.cos(a) * r * 0.3;
      g.taper([[x, 0, z], [x + lx * 0.35, h * 0.6, z + lz * 0.35], [x + lx, h, z + lz]], t => r * 0.115 * (1 - t * 0.82), { c: { y: ['#4FAE7B', '#A5E07E'] } }, 5, 6, false);
    }
  });
}
/** Grains on the floor. */
function grains(K: Clay, at: V3, r: number, size = 0.035): void {
  K.plain(g => { for (let i = 0; i < 12; i++) { const a = i * 2.4, d = r * Math.sqrt((i + 0.6) / 12); g.ball(1, { at: [at[0] + Math.sin(a) * d * 1.25, size * 0.6, at[2] + Math.cos(a) * d], rot: [0, a * 3, 0], s: [size * 1.3, size * 0.72, size * 0.9], c: { y: ['#E29A3C', '#FFD873'] } }, 7); } });
}

// ───────────────────────────── the farm ─────────────────────────────

const cow = beast({
  k: 0.95, cell: 0.045, c0: '#FFFAF2', how: ['sleep', 'eat'], make: (K, how, c) => {
    const spot = '#8A5F5C', pink = '#FFAFBC', horn = '#F6E0B8', nap = how === 'sleep', eat = how === 'eat';
    fourLegs(K, { c, y: 0.55, w: 0.31, h: 0.285, len: 1.02, legs: { r: 0.092, x: 0.18, z: 0.27, foot: '#8A6A72', fr: 0.1, hoof: true } }, how);
    const at: V3 = nap ? [0.03, 0.42, 0.52] : eat ? [0, 0.4, 0.68] : [0, 0.84, 0.44];
    K.limb([[0, nap ? 0.32 : 0.62, 0.2], [at[0], at[1] - (eat ? 0 : 0.06), at[2] - 0.12]], [0.21, 0.17], c, { k: 0.14 });
    if (!nap) K.ball([0, 0.32, -0.12], [0.13, 0.09, 0.14], pink, { k: 0.05 });
    const F = head(K, at, 0.3, nap ? 0.12 : eat ? 0.42 : 0.04, nap ? 0.35 : 0.22, nap ? 0.1 : 0, () => {
      K.ball([0, 0, 0], [0.86, 0.84, 0.82], c, { k: 0.3 });
      K.ball([0, 0.3, 0], [0.7, 0.62, 0.68], c, { k: 0.4 });
      K.ball([0, -0.42, 0.46], [0.66, 0.44, 0.48], pink, { k: 0.12 });
    });
    K.skin();
    if (nap) { patch(K, spot, [0.42, 0.4, -0.2], 0.17, 0.15, 1); patch(K, spot, [0.2, 0.56, 0.18], 0.13, 0.12, 4); patch(K, spot, [-0.4, 0.42, 0.0], 0.17, 0.14, 2); patch(K, spot, [-0.1, 0.62, -0.32], 0.13, 0.13, 5); }
    else { patch(K, spot, [0.4, 0.62, -0.22], 0.19, 0.17, 1); patch(K, spot, [0.36, 0.66, 0.2], 0.1, 0.11, 4); patch(K, spot, [-0.4, 0.6, 0.02], 0.18, 0.16, 2); patch(K, spot, [-0.2, 0.86, -0.38], 0.15, 0.13, 5); patch(K, spot, [0.18, 0.42, 0.44], 0.1, 0.09, 3); }
    K.use(F, () => {
      K.mark(0, 0, 0.36, 0.42, spot, { at: [0.52, 0.34, 0.62], shape: blot(2.2, 0.1), soft: 0.12, seg: 24, rows: 5 });
      face(K, { x: 0.41, y: 0.1, r: 0.155, shut: nap, cheek: { x: 0.72, y: -0.17, r: 0.16 } });
      K.both(s => {
        K.mark(s * 0.24, -0.32, 0.085, 0.11, '#C9697F', { rot: -s * 0.3, soft: 0.2, seg: 14, rows: 3 });
        earOn(K, s, [0.66, 0.3, -0.06], [0.35, 0.25, -1.75], long(0.25, 0.72), s > 0 ? spot : c, PINK, { from: 0.55 });
        K.plain(g => g.taper([[s * 0.34, 0.7, 0.04], [s * 0.5, 0.98, 0.05], [s * 0.42, 1.2, 0.1]], t => 0.13 * (1 - t * 0.6), { c: { y: [mix(horn, '#C98F62', 0.25), horn] } }, 7, 9));
      });
      smile(K, 0, -0.6, 0.2, 0.034);
      K.plain(g => { for (const [x, y, z, r] of [[0, 0.98, 0.08, 0.2], [-0.2, 0.92, 0.18, 0.16], [0.2, 0.93, 0.16, 0.17], [0.03, 0.88, 0.38, 0.18]] as const) g.ball(r, { at: [x, y, z], s: [1, 0.8, 1], c: { y: [shade(spot, 0.1), lighten(spot, 0.08)] } }, 9); });
    });
    // the tail with its brush
    K.plain(g => {
      const T: V3[] = nap ? [[0, 0.42, -0.52], [0.18, 0.32, -0.62], [0.42, 0.12, -0.5]] : [[0, 0.72, -0.5], [0.06, 0.72, -0.62], [0.16, 0.5, -0.66], [0.22, 0.38, -0.64]], e = T[T.length - 1]!;
      g.taper(T, () => 0.028, { c: shade(c, 0.1) }, 9, 6);
      g.ball(0.075, { at: [e[0], e[1] - 0.03, e[2]], s: [0.85, 1.35, 0.85], c: { y: [shade(spot, 0.15), spot] } }, 10);
    });
    if (eat) grass(K, [0.1, 0, 0.98], 0.2);
  },
});

const pig = beast({
  k: 0.97, cell: 0.034, c0: '#FFC4D2', how: ['sleep', 'eat'], make: (K, how, c) => {
    const deep = '#F08CA6', nap = how === 'sleep', eat = how === 'eat';
    fourLegs(K, { c, y: 0.375, w: 0.29, h: 0.265, len: 0.82, legs: { r: 0.078, x: 0.155, z: 0.2, foot: '#D9748F', fr: 0.082, hoof: true } }, how);
    const at: V3 = nap ? [0.03, 0.31, 0.4] : eat ? [0, 0.3, 0.52] : [0, 0.5, 0.35];
    const F = head(K, at, 0.27, nap ? 0.1 : eat ? 0.4 : 0, nap ? 0.35 : 0.22, nap ? 0.08 : 0, () => {
      K.ball([0, 0, 0], [0.97, 0.88, 0.86], c, { k: 0.4 });
      K.both(s => { K.ball([s * 0.45, -0.32, 0.3], [0.46, 0.4, 0.46], c, { k: 0.3 }); });
      K.limb([[0, -0.12, 0.5], [0, -0.13, 0.86]], [0.4, 0.37], c, { k: 0.16 });
      K.ball([0, -0.13, 1.06], [0.43, 0.35, 0.17], deep, { k: 0.05 });
    });
    K.skin();
    K.use(F, () => {
      face(K, { x: 0.47, y: 0.18, r: 0.145, shut: nap, cheek: { x: 0.74, y: -0.12, r: 0.17, c: '#FF7F9E' } });
      K.both(s => {
        K.mark(s * 0.15, -0.12, 0.07, 0.115, '#B94F70', { soft: 0.2, seg: 14, rows: 3 });
        earOn(K, s, [0.5, 0.68, 0.12], [0.95, 0.35, -0.42], pointed(0.27, 0.5, 0.02, 0.26), c, '#F493AC');
      });
      smile(K, 0, -0.64, 0.27, 0.036, 'one', '#8E3F5C');
    });
    // the curl
    K.plain(g => {
      const y = nap ? 0.38 : 0.52, z = nap ? -0.42 : -0.38, T: V3[] = [];
      for (let i = 0; i <= 14; i++) { const t = i / 14, a = t * Math.PI * 3.4; T.push([Math.sin(a) * 0.055 * (1.1 - t * 0.35), y + t * 0.13 + Math.cos(a) * 0.05 - 0.04, z - 0.02 - t * 0.09]); }
      g.taper(T, t => 0.026 * (1 - t * 0.45), { c: deep }, 34, 7);
    });
    if (eat) K.plain(g => { // an apple
      g.ball(0.1, { at: [0.04, 0.085, 0.93], s: [1, 0.88, 1], c: { y: ['#E05563', '#FF8B7E'] } }, 14);
      g.taper([[0.04, 0.16, 0.93], [0.05, 0.215, 0.93]], () => 0.012, { c: '#8A5E45' }, 3, 5);
      g.ball(1, { at: [0.085, 0.205, 0.93], rot: [0, 0, 0.5], s: [0.045, 0.012, 0.026], c: '#7FD494' }, 8);
    });
  },
});

const sheep = beast({
  k: 0.925, cell: 0.033, c0: '#FFF7EB', how: ['sleep', 'eat'], make: (K, how, c) => {
    const skin = '#E9B99A', foot = '#9A6F66', nap = how === 'sleep', eat = how === 'eat', y = nap ? 0.27 : 0.42;
    if (!nap) for (const sx of [1, -1]) for (const sz of [1, -1]) {
      K.limb([[sx * 0.14, 0.3, sz * 0.18], [sx * 0.145, 0.09, sz * 0.18]], [0.07, 0.062], skin, { k: 0.02 });
      K.limb([[sx * 0.145, 0.02, sz * 0.18], [sx * 0.145, 0.055, sz * 0.18]], [0.074, 0.068], foot, { k: 0.01 });
    } else K.both(s => { K.limb([[s * 0.16, 0.08, 0.2], [s * 0.15, 0.065, 0.44]], [0.07, 0.06], skin, { k: 0.02 }); K.ball([s * 0.15, 0.06, 0.5], [0.066, 0.06, 0.05], foot, { k: 0.01 }); });
    // wool: a cloud of balls round the body
    K.ball([0, y, -0.02], [0.24, 0.21, 0.32], c, { k: 0.02 });
    const N = 30;
    for (let i = 0; i < N; i++) {
      const v = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - v * v), a = i * 2.39996, R = 0.105 + 0.016 * Math.sin(i * 5.1);
      K.ball([Math.cos(a) * r * 0.235, Math.max(R * 0.8, y + v * 0.2), Math.sin(a) * r * 0.31 - 0.02], R, c, { k: 0.022 });
    }
    K.ball([0, y + 0.1, -0.38], 0.075, c, { k: 0.02 });
    const at: V3 = nap ? [0.02, 0.3, 0.4] : eat ? [0, 0.27, 0.47] : [0, 0.54, 0.34];
    const F = head(K, at, 0.205, nap ? 0.15 : eat ? 0.45 : 0.02, nap ? 0.3 : 0.24, nap ? 0.08 : 0, () => {
      K.ball([0, -0.08, 0.05], [0.78, 0.9, 0.78], skin, { k: 0.05 });
      K.ball([0, -0.42, 0.42], [0.5, 0.42, 0.46], mix(skin, CREAM, 0.45), { k: 0.25, kc: 0.2 });
      for (const [x, yy, z, r] of [[0, 0.86, 0.12, 0.48], [0.5, 0.68, 0.02, 0.4], [-0.5, 0.68, 0.02, 0.4], [0, 0.58, 0.6, 0.3], [0.36, 0.62, 0.42, 0.3], [-0.36, 0.62, 0.42, 0.3], [0, 0.6, -0.5, 0.5], [0.52, 0.26, -0.45, 0.42], [-0.52, 0.26, -0.45, 0.42]] as const) K.ball([x, yy, z], r, c, { k: 0.09 });
    });
    K.skin();
    K.use(F, () => {
      face(K, { x: 0.38, y: 0.02, r: 0.17, shut: nap, cheek: { x: 0.6, y: -0.3, r: 0.17 } });
      K.both(s => earOn(K, s, [0.68, 0.2, -0.02], [0.4, 0.3, -1.95], long(0.24, 0.78), skin, PINK, { from: 0.55 }));
      nose(K, 0, -0.32, 0.115, '#C76B7B');
      smile(K, 0, -0.55, 0.17, 0.034);
    });
    if (eat) grass(K, [0.06, 0, 0.72], 0.17);
  },
});

const goat = beast({
  k: 0.83, cell: 0.034, c0: '#EBC79E', how: ['eat'], make: (K, how, c) => {
    const pale = '#FFF7EA', horn = '#A98574', eat = how === 'eat';
    fourLegs(K, { c, y: 0.4, w: 0.22, h: 0.2, len: 0.74, legs: { r: 0.062, x: 0.125, z: 0.2, foot: '#8A6A72', fr: 0.068, hoof: true, sock: pale } }, how);
    K.stain([0, 0.24, 0], [0.2, 0.12, 0.42], pale, 0.35);
    // short tail, up
    K.limb([[0, 0.5, -0.33], [0, 0.6, -0.42], [0, 0.68, -0.4]], [0.06, 0.06, 0.03], pale, { k: 0.04 });
    const at: V3 = eat ? [0, 0.28, 0.52] : [0, 0.62, 0.34];
    K.limb([[0, 0.44, 0.2], [0, at[1] - 0.05, at[2] - 0.1]], [0.15, 0.125], c, { k: 0.08 });
    const F = head(K, at, 0.205, eat ? 0.42 : 0.03, 0.24, 0, () => {
      K.ball([0, 0, 0], [0.84, 0.86, 0.82], c, { k: 0.3 });
      K.limb([[0, -0.2, 0.34], [0, -0.4, 0.66]], [0.5, 0.42], pale, { k: 0.2, kc: 0.12 });
      // the beard
      K.limb([[0, -0.7, 0.66], [0.02, -1.05, 0.78], [0.05, -1.5, 0.7]], [0.22, 0.2, 0.03], pale, { k: 0.12 });
      K.both(s => K.limb([[s * 0.1, -0.7, 0.58], [s * 0.14, -1.08, 0.58]], [0.14, 0.04], pale, { k: 0.08 }));
    });
    K.skin();
    K.use(F, () => {
      face(K, { x: 0.44, y: 0.12, r: 0.165, cheek: { x: 0.68, y: -0.2, r: 0.17 } });
      K.mark(0, 0.52, 0.16, 0.42, pale, { soft: 0.3, shape: blot(1, 0.08), seg: 18, rows: 4 });
      K.both(s => {
        earOn(K, s, [0.7, 0.24, -0.08], [0.3, 0.25, -1.62], long(0.22, 0.82), c, PINK, { from: 0.55 });
        // swept back, with rings
        const H: V3[] = [[s * 0.26, 0.72, 0.02], [s * 0.4, 1.2, -0.08], [s * 0.66, 1.46, -0.46], [s * 0.98, 1.38, -0.82]];
        K.plain(g => {
          g.taper(H, t => 0.17 * (1 - t * 0.72), { c: { fn: (_p, n) => mix(shade(horn, 0.12), lighten(horn, 0.22), 0.5 + n.y * 0.5) } }, 12, 10);
          for (const [x, y, z, r] of [[0.31, 0.94, -0.01, 0.165], [0.39, 1.17, -0.07, 0.145], [0.51, 1.345, -0.24, 0.122]] as const) g.ball(1, { at: [s * x, y, z], rot: [-0.3 - (y - 0.9) * 1.6, 0, -s * 0.18], s: [r * 1.12, r * 0.3, r * 1.12], c: shade(horn, 0.1) }, 9);
        });
      });
      nose(K, 0, -0.2, 0.12, '#A66A72');
      smile(K, 0, -0.45, 0.18, 0.034);
    });
    if (eat) grass(K, [0.08, 0, 0.8], 0.18);
  },
});

const horse = beast({
  k: 0.945, cell: 0.046, c0: '#D9985F', how: ['sleep', 'eat'], make: (K, how, c) => {
    const mane = '#7E5349', pale = '#FFF1DC', nap = how === 'sleep', eat = how === 'eat';
    fourLegs(K, { c, y: 0.66, w: 0.265, h: 0.255, len: 1.0, legs: { r: 0.082, x: 0.155, z: 0.29, foot: mane, fr: 0.096, hoof: true, sock: pale } }, how);
    const at: V3 = nap ? [0.05, 0.5, 0.5] : eat ? [0, 0.46, 0.82] : [0, 1.08, 0.5], root: V3 = [0, nap ? 0.36 : 0.76, 0.24];
    const nk: V3 = [at[0] * 0.8, at[1] - (eat ? -0.04 : 0.03), at[2] - (eat ? 0.16 : 0.1)];
    K.limb([root, [nk[0] * 0.5, (root[1] + nk[1]) / 2 + 0.02, (root[2] + nk[2]) / 2 + (eat ? 0.05 : -0.01)], nk], [0.21, 0.165, 0.145], c, { k: 0.14 });
    // tail
    if (nap) K.limb([[0, 0.4, -0.46], [0.2, 0.3, -0.62], [0.46, 0.09, -0.56], [0.62, 0.06, -0.36]], [0.07, 0.1, 0.1, 0.03], mane, { k: 0.05 });
    else K.limb([[0, 0.8, -0.44], [0.03, 0.82, -0.6], [0.1, 0.58, -0.7], [0.14, 0.3, -0.66]], [0.06, 0.1, 0.125, 0.03], mane, { k: 0.05 });
    // the mane down the neck
    const M = (t: number): V3 => [root[0] + (nk[0] - root[0]) * t, root[1] + (nk[1] - root[1]) * t, root[2] + (nk[2] - root[2]) * t];
    const back: V3 = eat ? [0, 0.17, 0.05] : nap ? [0, 0.14, -0.1] : [0, 0.07, -0.16];
    let top: (E: Clay) => void = () => {};
    const locks = (E: Clay): void => { for (let i = 0; i < 4; i++) { const p = M(0.12 + i * 0.27), s = i % 2 ? 1 : -1; E.limb([[p[0], p[1] + back[1] * 0.85, p[2] + back[2] * 0.85], [p[0] + 0.075, p[1] + back[1] * 1.25, p[2] + back[2] * 1.3], [p[0] + 0.17, p[1] + back[1] * 0.4 - 0.07, p[2] + back[2] * 0.5]], [0.085, 0.085, 0.03], mane, { k: 0.03 }); E.ball([p[0] - 0.05 * s * 0.4, p[1] + back[1], p[2] + back[2]], 0.085, mane, { k: 0.04 }); } };
    const F = head(K, at, 0.27, nap ? 0.2 : eat ? 0.35 : 0.02, nap ? 0.3 : 0.26, nap ? 0.08 : 0, () => {
      K.ball([0, 0.05, 0], [0.76, 0.84, 0.8], c, { k: 0.3 });
      K.limb([[0, -0.1, 0.3], [0, -0.5, 0.82]], [0.56, 0.46], c, { k: 0.3 });
      K.ball([0, -0.58, 0.92], [0.5, 0.44, 0.42], pale, { k: 0.2, kc: 0.14 });
      // forelock and the top of the mane
      const { m, k } = K.frame();
      top = E => E.use({ m, k }, () => {
        E.ball([0, 0.84, -0.3], [0.27, 0.34, 0.42], mane, { k: 0.12 });
        E.limb([[0, 0.92, -0.05], [0.12, 0.9, 0.46], [0.27, 0.5, 0.76]], [0.2, 0.2, 0.05], mane, { k: 0.08 });
        E.limb([[-0.04, 0.92, -0.05], [-0.12, 0.88, 0.42], [-0.1, 0.62, 0.7]], [0.18, 0.17, 0.05], mane, { k: 0.08 });
        E.ball([0.08, 0.42, -0.66], [0.28, 0.44, 0.26], mane, { k: 0.12 });
      });
    });
    K.skin();
    K.apart(E => { locks(E); top(E); }, 0.038);
    K.use(F, () => {
      K.mark(0, 0, 0.13, 0.42, pale, { at: [0, 0.0, 0.9], soft: 0.25, shape: a => 1 - 0.18 * Math.sin(a), seg: 18, rows: 5 });
      face(K, { x: 0.45, y: 0.12, r: 0.155, shut: nap, tall: 1.3, cheek: { x: 0.64, y: -0.22, r: 0.16 } });
      K.both(s => {
        K.mark(0, 0, 0.065, 0.085, '#A66A5E', { at: [s * 0.24, -0.48, 1.3], soft: 0.25, seg: 12, rows: 3 });
        earOn(K, s, [0.4, 0.74, -0.08], [-0.05, 0.25, -0.22], pointed(0.2, 0.56, 0, 0.12), c, PINK);
      });
      smile(K, 0, -0.76, 0.2, 0.034);
    });
    if (eat) grass(K, [0.12, 0, 1.08], 0.24);
  },
});

// ───────────────────────────── cat, dog and their cousins ─────────────────────────────

/** Where the head of a small one goes in each pose (they are about 1 tall). */
const small = { stand: [0, 0.62, 0.28], sleep: [0.02, 0.33, 0.44], sit: [0, 0.8, 0.12], eat: [0, 0.34, 0.5] } as const satisfies Record<How, V3>;
const at3 = (v: readonly [number, number, number], dy = 0, dz = 0): V3 => [v[0], v[1] + dy, v[2] + dz];

const cat = beast({
  k: 0.45, cell: 0.038, c0: '#F9BE78', how: ['sleep', 'sit'], make: (K, how, c) => {
    const band = c === '#F9BE78' ? '#DF8E4C' : mix(c, '#7A4F5A', 0.4), pale = '#FFF7EA', nap = how === 'sleep', sit = how === 'sit';
    fourLegs(K, { c, y: 0.34, w: 0.215, h: 0.195, len: 0.74, legs: { r: 0.075, x: 0.125, z: 0.21, foot: pale, fr: 0.092 } }, how);
    const at = at3(small[how], how === 'stand' ? 0.02 : 0);
    if (!nap) K.limb([[0, 0.42, 0.14], [0, at[1] - 0.14, at[2] - 0.06]], [0.17, 0.15], c, { k: 0.08 });
    if (!nap) K.stain([0, sit ? 0.44 : 0.36, sit ? 0.3 : 0.4], [0.13, 0.17, 0.2], pale, 0.35);
    const T: V3[] = nap ? [[0.04, 0.16, -0.36], [0.3, 0.09, -0.42], [0.46, 0.08, -0.12], [0.4, 0.075, 0.18]] : sit ? [[0.02, 0.09, -0.36], [0.3, 0.08, -0.42], [0.5, 0.08, -0.16], [0.52, 0.12, 0.1]] : [[0, 0.42, -0.32], [0.04, 0.56, -0.5], [0.08, 0.82, -0.52], [0.2, 0.98, -0.46], [0.28, 0.9, -0.42]];
    K.limb(T, [0.072, 0.07, 0.068, 0.066], c, { k: 0.05 });
    const tip = T[T.length - 1]!, mid = T[T.length - 2]!;
    K.stain(tip, 0.115, band, 0.2); K.stain([(mid[0] + T[1]![0]) / 2, (mid[1] + T[1]![1]) / 2, (mid[2] + T[1]![2]) / 2], nap || sit ? [0.12, 0.12, 0.05] : [0.12, 0.05, 0.12], band, 0.3);
    const F = head(K, at, 0.33, nap ? 0.1 : 0, nap ? 0.3 : 0.18, nap ? 0.12 : 0, () => {
      K.ball([0, 0, 0], [0.98, 0.84, 0.82], c, { k: 0.2 });
      K.both(s => K.ball([s * 0.17, -0.36, 0.62], [0.26, 0.21, 0.24], pale, { k: 0.1, kc: 0.08 }));
      K.ball([0, -0.5, 0.52], [0.2, 0.16, 0.2], pale, { k: 0.1 });
    });
    K.skin();
    // stripes on the back
    if (!sit) for (const [z, l] of [[0.06, 0.2], [-0.1, 0.23], [-0.26, 0.2]] as const) K.both(s => stripe(K, band, [s * 0.18, (nap ? 0.33 : 0.52) - 0.02, z], 0.036, l * 0.72, s * 1.05));
    else for (const [y, z] of [[0.5, -0.12], [0.36, -0.2]] as const) K.both(s => stripe(K, band, [s * 0.3, y, z], 0.035, 0.13, s * 0.5));
    K.use(F, () => {
      for (const [x, y, l, r] of [[0, 0.62, 0.2, 1.57], [0.24, 0.6, 0.16, 1.35], [-0.24, 0.6, 0.16, 1.79]] as const) K.mark(x, y, l, 0.062, band, { rot: r, shape: a => 0.72 + 0.28 * Math.cos(a * 2), soft: 0.25, seg: 14, rows: 3 });
      K.both(s => { for (const y of [-0.02, -0.2]) K.mark(0, 0, 0.17, 0.05, band, { at: [s * 0.94, y, 0.22], rot: -s * 0.15, shape: a => 0.72 + 0.28 * Math.cos(a * 2), soft: 0.25, seg: 12, rows: 3 }); });
      face(K, { x: 0.4, y: -0.02, r: 0.16, shut: nap, iris: '#7FB86A', cheek: { x: 0.66, y: -0.36, r: 0.16 } });
      K.both(s => earOn(K, s, [0.56, 0.5, 0.02], [0.02, 0.3, -0.36], pointed(0.33, 0.62, 0.02, 0.14), c, '#FF9FB4'));
      nose(K, 0, -0.24, 0.085, '#F0788C');
      smile(K, 0, -0.38, 0.18, 0.032, 'cat');
      K.plain(g => K.both(s => { for (const [y, dy] of [[-0.3, 0.06], [-0.4, -0.06]] as const) g.taper([[s * 0.4, y, 0.72], [s * 0.72, y + dy * 0.6, 0.72], [s * 1.06, y + dy * 1.4, 0.56]], t => 0.017 * (1 - t * 0.6), { c: '#FFFDF6' }, 5, 5, false); }));
    });
  },
});

const dog = beast({
  k: 0.67, cell: 0.038, c0: '#E9BC86', how: ['sleep', 'sit'], make: (K, how, c) => {
    const dark = '#A86F4C', pale = '#FFF6E8', nap = how === 'sleep', sit = how === 'sit';
    fourLegs(K, { c, y: 0.35, w: 0.225, h: 0.205, len: 0.76, legs: { r: 0.08, x: 0.13, z: 0.21, foot: pale, fr: 0.098 } }, how);
    const at = at3(small[how], how === 'stand' ? 0.02 : 0);
    if (!nap) K.limb([[0, 0.42, 0.14], [0, at[1] - 0.14, at[2] - 0.06]], [0.18, 0.16], c, { k: 0.08 });
    if (!nap) K.stain([0, sit ? 0.44 : 0.36, sit ? 0.3 : 0.4], [0.15, 0.2, 0.2], pale, 0.3);
    if (nap) K.limb([[0.03, 0.18, -0.36], [0.28, 0.1, -0.44], [0.44, 0.08, -0.22]], [0.08, 0.075, 0.05], c, { k: 0.05 });
    else if (sit) K.limb([[0.02, 0.12, -0.38], [0.24, 0.14, -0.48], [0.44, 0.3, -0.42]], [0.085, 0.08, 0.055], c, { k: 0.05 });
    else K.limb([[0, 0.44, -0.32], [0.02, 0.58, -0.46], [0.1, 0.76, -0.44], [0.17, 0.84, -0.34]], [0.085, 0.085, 0.075, 0.05], c, { k: 0.05 });
    if (!nap) K.stain(sit ? [0.46, 0.32, -0.42] : [0.17, 0.86, -0.33], 0.12, pale, 0.25);
    const F = head(K, at, 0.33, nap ? 0.1 : 0, nap ? 0.3 : 0.18, nap ? 0.1 : sit ? 0.1 : 0, () => {
      K.ball([0, 0.02, 0], [0.92, 0.86, 0.84], c, { k: 0.2 });
      K.ball([0, -0.34, 0.6], [0.44, 0.34, 0.4], pale, { k: 0.16, kc: 0.06 });
      // the ears hang
      K.apart(E => E.both(s => E.limb([[s * 0.62, 0.62, -0.04], [s * 0.98, 0.32, 0.06], [s * 1.04, -0.3, 0.12]], [0.17, 0.25, 0.27], dark, { k: 0.05, flat: [1, 0.25, 0], thin: 1.5 })), 0.03);
    });
    K.skin();
    if (!nap && !sit) patch(K, dark, [0.05, 0.58, -0.12], 0.17, 0.16, 2);
    K.use(F, () => {
      K.mark(0, 0, 0.3, 0.34, dark, { at: [0.44, 0.14, 0.72], shape: blot(1.4, 0.08), soft: 0.14, seg: 22, rows: 5 });
      K.mark(0, 0.5, 0.12, 0.4, pale, { soft: 0.3, seg: 16, rows: 4 });
      face(K, { x: 0.4, y: 0.04, r: 0.16, shut: nap, cheek: { x: 0.66, y: -0.28, r: 0.16 } });
      nose(K, 0, -0.16, 0.135, INK);
      smile(K, 0, -0.45, 0.20, 0.034);
      if (!nap) K.stick(0, -0.58, g => { g.ball(1, { at: [0, -0.06, 0], s: [0.12, 0.17, 0.06], c: { y: ['#F4738E', '#FF9DB0'] } }, 12); g.ball(1, { at: [0, -0.04, 0.055], s: [0.014, 0.1, 0.01], c: '#E85F7E' }, 6); }, { face: 0.2, sink: 0.02 });
    });
  },
});

const fox = beast({
  k: 0.54, cell: 0.038, c0: '#F58A4B', how: ['sleep', 'sit'], make: (K, how, c) => {
    const pale = '#FFF8EC', sock = '#6E4A4C', nap = how === 'sleep', sit = how === 'sit';
    fourLegs(K, { c, y: 0.35, w: 0.2, h: 0.185, len: 0.74, legs: { r: 0.068, x: 0.12, z: 0.21, foot: sock, fr: 0.08, sock } }, how);
    const at = at3(small[how], how === 'stand' ? 0.0 : 0);
    if (!nap) K.limb([[0, 0.42, 0.14], [0, at[1] - 0.14, at[2] - 0.06]], [0.16, 0.14], c, { k: 0.08 });
    // the brush, with its white end
    const T: V3[] = nap ? [[0.02, 0.18, -0.34], [0.34, 0.15, -0.42], [0.52, 0.14, -0.08], [0.4, 0.12, 0.26]] : sit ? [[0.02, 0.12, -0.32], [0.36, 0.17, -0.42], [0.6, 0.18, -0.16], [0.6, 0.16, 0.14]] : [[0, 0.4, -0.32], [0.05, 0.44, -0.56], [0.2, 0.62, -0.78], [0.34, 0.9, -0.78]];
    K.limb(T, [0.065, 0.14, 0.17, 0.04], c, { k: 0.04 });
    K.stain(T[3]!, nap || sit ? 0.21 : 0.24, pale, 0.25);
    if (!nap) { K.limb([[0, at[1] - 0.24, at[2] + 0.1], [0, sit ? 0.42 : 0.34, sit ? 0.3 : 0.38], [0, sit ? 0.3 : 0.24, sit ? 0.28 : 0.36]], [0.12, 0.11, 0.03], pale, { k: 0.05 }); }
    const F = head(K, at, 0.33, nap ? 0.08 : 0, nap ? 0.3 : 0.18, nap ? 0.1 : 0, () => {
      K.ball([0, 0.04, 0], [0.92, 0.8, 0.78], c, { k: 0.2 });
      K.both(s => { K.limb([[s * 0.42, -0.24, 0.24], [s * 0.84, -0.33, 0.06], [s * 1.06, -0.3, -0.06]], [0.4, 0.27, 0.11], pale, { k: 0.12, kc: 0.05 }); });
      K.limb([[0, -0.24, 0.5], [0, -0.3, 1.02]], [0.36, 0.17], pale, { k: 0.16, kc: 0.05 });
      K.limb([[0, 0.0, 0.62], [0, -0.17, 0.98]], [0.2, 0.09], c, { k: 0.1, kc: 0.05 });
    });
    K.skin();
    K.use(F, () => {
      face(K, { x: 0.42, y: 0.04, r: 0.15, shut: nap, tall: 1.28, cheek: { x: 0.7, y: -0.22, r: 0.15 } });
      K.both(s => earOn(K, s, [0.54, 0.48, 0.02], [0.02, 0.28, -0.3], pointed(0.35, 0.8, 0.02, 0.1), c, pale, { tip: sock }));
      K.plain(g => { g.ball(1, { at: [0, -0.23, 1.17], s: [0.115, 0.085, 0.085], c: { y: [INK, mix(INK, WHITE, 0.2)] } }, 12); g.ball(1, { at: [-0.03, -0.185, 1.23], s: [0.035, 0.016, 0.014], c: WHITE }, 6); });
      smile(K, 0, -0.42, 0.12, 0.03);
    });
  },
});

const wolf = beast({
  k: 0.785, cell: 0.036, c0: '#93A3C8', how: ['sit'], make: (K, how, c) => {
    const pale = '#F1F3FB', deep = '#6F7DAA', sit = how === 'sit';
    fourLegs(K, { c, y: 0.38, w: 0.215, h: 0.2, len: 0.8, legs: { r: 0.076, x: 0.13, z: 0.22, foot: pale, fr: 0.095, sock: pale } }, how);
    const at: V3 = sit ? [0, 0.84, 0.1] : [0, 0.7, 0.3];
    K.limb([[0, 0.44, 0.12], [0, at[1] - 0.14, at[2] - 0.08]], [0.2, 0.18], c, { k: 0.08 });
    // a ruff of locks on the chest
    const cy = at[1] - 0.24, cz = at[2] + 0.1;
    for (const [x, y, z, l] of [[0, 0, 0.02, 0.24], [0.1, 0.03, -0.02, 0.2], [-0.1, 0.03, -0.02, 0.2]] as const) K.limb([[x, cy + y, cz + z], [x * 1.4, cy + y - l * 0.6, cz + z + 0.05], [x * 1.5, cy + y - l, cz + z + 0.02]], [0.1, 0.075, 0.012], pale, { k: 0.03 });
    K.limb(sit ? [[0.02, 0.12, -0.36], [0.32, 0.13, -0.46], [0.54, 0.13, -0.22], [0.56, 0.12, 0.02]] : [[0, 0.44, -0.36], [0.03, 0.42, -0.58], [0.08, 0.26, -0.74], [0.12, 0.2, -0.92]], [0.07, 0.12, 0.13, 0.03], c, { k: 0.04 });
    K.stain(sit ? [0.57, 0.12, 0.04] : [0.12, 0.2, -0.92], 0.17, deep, 0.4);
    K.stain([0, 0.62, -0.1], [0.12, 0.12, 0.42], deep, 0.7);
    const F = head(K, at, 0.31, sit ? -0.62 : -0.34, 0.26, 0, () => {
      K.ball([0, 0.04, 0], [0.92, 0.82, 0.82], c, { k: 0.2 });
      K.both(s => {
        K.limb([[s * 0.48, -0.18, 0.2], [s * 0.88, -0.22, 0.0], [s * 1.1, -0.17, -0.12]], [0.38, 0.25, 0.12], pale, { k: 0.1, kc: 0.05 });
      });
      K.limb([[0, -0.2, 0.5], [0, -0.2, 0.96]], [0.42, 0.27], pale, { k: 0.18, kc: 0.05 });
      K.limb([[0, 0.06, 0.6], [0, -0.02, 1.0]], [0.24, 0.13], c, { k: 0.12, kc: 0.05 });
      K.ball([0, -0.52, 0.82], [0.17, 0.2, 0.3], '#8C4A68', { cut: true, k: 0.06 });
      K.ball([0, -0.66, 0.66], [0.25, 0.15, 0.32], pale, { k: 0.06 });
    });
    K.skin();
    K.use(F, () => {
      K.mark(0, 0.62, 0.15, 0.4, deep, { soft: 0.5, seg: 16, rows: 4 });
      face(K, { x: 0.43, y: 0.1, r: 0.15, glad: false, shut: sit, tall: 1.2, iris: '#E0A84A', cheek: { x: 0.7, y: -0.14, r: 0.15 } });
      K.both(s => earOn(K, s, [0.52, 0.52, -0.04], [-0.12, 0.28, -0.3], pointed(0.3, 0.66, 0.02, 0.08), c, '#E3B7C9', { tip: deep }));
      K.plain(g => { g.ball(1, { at: [0, -0.02, 1.2], s: [0.135, 0.1, 0.09], c: { y: [INK, mix(INK, WHITE, 0.2)] } }, 12); g.ball(1, { at: [-0.04, 0.03, 1.265], s: [0.04, 0.018, 0.014], c: WHITE }, 6); g.ball(1, { at: [0, -0.56, 0.86], s: [0.1, 0.035, 0.14], c: '#FF93AC' }, 10); });
    });
  },
});

const deer = beast({
  k: 0.9, cell: 0.041, c0: '#E3A86F', how: ['sleep', 'eat'], make: (K, how, c) => {
    const pale = '#FFF6E6', horn = '#B98A6B', nap = how === 'sleep', eat = how === 'eat';
    fourLegs(K, { c, y: 0.58, w: 0.215, h: 0.2, len: 0.8, legs: { r: 0.06, x: 0.12, z: 0.22, foot: '#7A5658', fr: 0.07, hoof: true } }, how);
    if (!nap) K.stain([0, 0.42, 0.04], [0.18, 0.12, 0.42], pale, 0.3);
    K.limb(nap ? [[0, 0.34, -0.36], [0, 0.42, -0.46]] : [[0, 0.68, -0.34], [0, 0.78, -0.44]], [0.075, 0.055], pale, { k: 0.03 });
    const at: V3 = nap ? [0.03, 0.44, 0.42] : eat ? [0, 0.4, 0.66] : [0, 0.92, 0.38];
    const root: V3 = [0, nap ? 0.28 : 0.64, 0.2];
    K.limb([root, [0, (root[1] + at[1]) / 2 + (eat ? 0.04 : 0), (root[2] + at[2]) / 2 - (eat ? 0 : 0.02)], [at[0], at[1] - 0.04, at[2] - 0.1]], [0.15, 0.115, 0.115], c, { k: 0.1 });
    if (!nap && !eat) K.stain([0, 0.66, 0.42], [0.11, 0.2, 0.12], pale, 0.4);
    const F = head(K, at, 0.23, nap ? 0.14 : eat ? 0.38 : 0.02, nap ? 0.3 : 0.24, nap ? 0.08 : 0, () => {
      K.ball([0, 0, 0], [0.86, 0.86, 0.82], c, { k: 0.3 });
      K.limb([[0, -0.2, 0.34], [0, -0.38, 0.72]], [0.48, 0.34], c, { k: 0.24 });
      K.stain([0, -0.62, 0.66], [0.52, 0.42, 0.7], pale, 0.25);
    });
    K.skin();
    // fawn spots
    const top = nap ? 0.36 : 0.66, spot = (x: number, y: number, z: number, r: number): void => { K.both(s => { K.mark(0, 0, r, r * 0.9, pale, { at: [s * x, y, z], soft: 0.25, seg: 12, rows: 3 }); }); };
    for (const [x, y, z, r] of [[0.17, 0.04, 0.12, 0.034], [0.2, -0.05, 0.0, 0.03], [0.15, 0.08, -0.04, 0.032], [0.21, -0.02, -0.15, 0.036], [0.14, 0.09, -0.2, 0.034], [0.2, -0.1, -0.27, 0.028], [0.15, 0.04, -0.31, 0.03]] as const) spot(x, top + y, z, r);
    K.use(F, () => {
      face(K, { x: 0.45, y: 0.06, r: 0.175, shut: nap, tall: 1.26, cheek: { x: 0.68, y: -0.28, r: 0.17 } });
      K.both(s => {
        earOn(K, s, [0.62, 0.42, -0.1], [0.05, 0.3, -1.12], long(0.24, 0.84), c, PINK, { from: 0.55 });
        // antlers: a beam and three points
        K.plain(g => {
          const p = { c: { y: [shade(horn, 0.06), lighten(horn, 0.35)] as [ColorLike, ColorLike] } };
          g.taper([[s * 0.24, 0.7, -0.05], [s * 0.42, 1.15, -0.14], [s * 0.82, 1.5, -0.12], [s * 0.86, 2.0, 0.0]], t => 0.105 * (1 - t * 0.5), p, 12, 9);
          g.taper([[s * 0.4, 1.12, -0.12], [s * 0.36, 1.42, 0.06], [s * 0.4, 1.62, 0.12]], t => 0.085 * (1 - t * 0.45), p, 6, 8);
          g.taper([[s * 0.76, 1.46, -0.12], [s * 1.04, 1.6, -0.06], [s * 1.18, 1.82, 0.0]], t => 0.08 * (1 - t * 0.45), p, 6, 8);
        });
      });
      nose(K, 0, -0.26, 0.15, INK);
      smile(K, 0, -0.53, 0.15, 0.034);
    });
    if (eat) grass(K, [0.1, 0, 0.9], 0.2);
  },
});

const bear = beast({
  k: 1.27, cell: 0.041, c0: '#AD7B5A', how: ['sleep', 'sit'], make: (K, how, c) => {
    const pale = '#F3D9B8', nap = how === 'sleep', sit = how === 'sit', paw = mix(c, '#7A4F45', 0.4);
    let at: V3 = nap ? [0.03, 0.33, 0.48] : [0, 0.68, 0.42];
    if (sit) {
      // on its bottom, like a big cushion, soles to the front
      at = [0, 0.92, 0.04];
      K.ball([0, 0.34, -0.04], [0.38, 0.35, 0.34], c);
      K.ball([0, 0.55, -0.02], [0.32, 0.3, 0.29], c, { k: 0.2 });
      K.both(s => {
        K.limb([[s * 0.24, 0.15, 0.06], [s * 0.33, 0.13, 0.34]], [0.15, 0.115], c, { k: 0.08 });
        K.ball([s * 0.345, 0.15, 0.44], [0.125, 0.15, 0.075], c, { k: 0.03, rot: [-0.12, s * 0.22, 0] });
        K.limb([[s * 0.27, 0.62, 0.06], [s * 0.34, 0.42, 0.2], [s * 0.2, 0.32, 0.32]], [0.12, 0.105, 0.1], c, { k: 0.05 });
      });
      K.stain([0, 0.42, 0.3], [0.2, 0.23, 0.2], pale, 0.35);
    } else {
      fourLegs(K, { c, y: 0.46, w: 0.33, h: 0.31, len: 0.98, legs: { r: 0.118, x: 0.19, z: 0.25, foot: paw, fr: 0.132 } }, how);
      K.ball(nap ? [0, 0.42, 0.14] : [0, 0.62, 0.16], [0.24, 0.18, 0.22], c, { k: 0.18 });
      K.ball(nap ? [0, 0.3, -0.5] : [0, 0.56, -0.5], 0.075, c, { k: 0.04 });
      if (!nap) K.limb([[0, 0.54, 0.2], [0, 0.62, 0.34]], [0.24, 0.22], c, { k: 0.12 });
    }
    const F = head(K, at, 0.31, nap ? 0.1 : 0, nap ? 0.32 : 0.2, nap ? 0.1 : sit ? 0.08 : 0, () => {
      K.ball([0, 0, 0], [0.98, 0.88, 0.84], c, { k: 0.3 });
      K.ball([0, -0.28, 0.6], [0.46, 0.37, 0.44], pale, { k: 0.12, kc: 0.05 });
    });
    K.skin();
    if (sit) K.both(s => {
      const f: V3 = [s * 0.22, -0.1, 1];
      K.mark(s * 0.345 - s * 0.08, 0.13, 0.062, 0.058, '#F6B9A8', { from: f, soft: 0.25, seg: 14, rows: 3 });
      for (const [x, y] of [[-0.06, 0.235], [0, 0.255], [0.06, 0.235]] as const) K.mark(s * 0.345 - s * 0.08 + x, y - 0.0, 0.024, 0.026, '#F6B9A8', { from: f, soft: 0.25, seg: 10, rows: 2 });
    });
    K.use(F, () => {
      face(K, { x: 0.44, y: 0.06, r: 0.145, shut: nap, cheek: { x: 0.71, y: -0.24, r: 0.17, c: '#F0787E' } });
      K.both(s => earOn(K, s, [0.6, 0.56, -0.02], [0, 0.3, -0.62], round(0.27), c, pale));
      nose(K, 0, -0.1, 0.15, INK);
      smile(K, 0, -0.39, 0.17, 0.036);
    });
  },
});

const rabbit = beast({
  k: 0.375, cell: 0.032, c0: '#FFF4EA', how: ['sleep', 'eat', 'sit'], make: (K, how, c) => {
    const inner = '#FFABBE', nap = how === 'sleep', sit = how === 'sit', eat = how === 'eat';
    if (sit) {
      K.ball([0, 0.24, -0.06], [0.25, 0.24, 0.25], c);
      K.ball([0, 0.42, 0], [0.18, 0.2, 0.18], c, { k: 0.14 });
      K.both(s => {
        K.ball([s * 0.19, 0.17, 0.02], [0.12, 0.16, 0.17], c, { k: 0.06 });
        K.ball([s * 0.17, 0.045, 0.2], [0.075, 0.05, 0.14], c, { k: 0.03 });
        K.limb([[s * 0.14, 0.44, 0.1], [s * 0.13, 0.35, 0.21], [s * 0.06, 0.37, 0.25]], [0.062, 0.056, 0.056], c, { k: 0.02 });
      });
    } else {
      // a loaf with big back feet
      K.ball([0, 0.26, -0.14], [0.25, 0.25, 0.28], c);
      K.ball([0, 0.24, 0.12], [0.19, 0.2, 0.22], c, { k: 0.14 });
      K.both(s => {
        K.ball([s * 0.19, 0.18, -0.14], [0.11, 0.17, 0.18], c, { k: 0.05 });
        K.ball([s * 0.2, 0.045, 0.0], [0.07, 0.05, 0.15], c, { k: 0.03 });
        if (nap) K.ball([s * 0.11, 0.045, 0.36], [0.062, 0.045, 0.1], c, { k: 0.03 });
        else { K.limb([[s * 0.11, 0.2, 0.22], [s * 0.11, 0.05, 0.27]], [0.065, 0.055], c, { k: 0.05 }); K.ball([s * 0.11, 0.042, 0.31], [0.062, 0.044, 0.09], c, { k: 0.03 }); }
      });
    }
    // cotton tail
    for (const [x, y, z, r] of [[0, 0, 0, 0.085], [0.05, 0.03, 0.01, 0.055], [-0.05, 0.03, 0.01, 0.055], [0, 0.06, 0.0, 0.055]] as const) K.ball([x, (sit ? 0.14 : 0.27) + y, (sit ? -0.33 : -0.44) + z], r, WHITE, { k: 0.02 });
    const at: V3 = nap ? [0.02, 0.29, 0.32] : sit ? [0, 0.66, 0.07] : eat ? [0, 0.33, 0.35] : [0, 0.52, 0.24];
    if (!nap && !eat && !sit) K.limb([[0, 0.3, 0.12], [0, 0.42, 0.18]], [0.17, 0.15], c, { k: 0.08 });
    const F = head(K, at, 0.27, nap ? 0.12 : eat ? 0.22 : 0, nap ? 0.3 : 0.2, nap ? 0.1 : 0, () => {
      K.ball([0, 0, 0], [0.92, 0.88, 0.84], c, { k: 0.2 });
      K.both(s => { K.ball([s * 0.17, -0.34, 0.66], [0.25, 0.2, 0.2], c, { k: 0.1 }); K.ball([s * 0.42, -0.34, 0.3], [0.42, 0.36, 0.4], c, { k: 0.3 }); });
    });
    K.skin();
    K.use(F, () => {
      face(K, { x: 0.44, y: 0.02, r: 0.17, shut: nap, cheek: { x: 0.68, y: -0.34, r: 0.18 } });
      K.both(s => earOn(K, s, [0.32, 0.72, -0.1], nap ? [-1.25, 0, -0.42] : [-0.1, 0.1, s > 0 ? -0.3 : -0.14], long(0.26, 1.35), c, inner, { from: 0.56, detail: 0.6 }));
      nose(K, 0, -0.22, 0.1, '#F58BA4');
      smile(K, 0, -0.39, 0.17, 0.032);
      if (!nap) K.stick(0, -0.5, g => { for (const x of [-0.052, 0.052]) g.box(0.095, 0.16, 0.05, { at: [x, -0.02, 0], c: { y: ['#F2E9E4', WHITE] } }, 0.022); }, { face: 0.1, sink: 0.01 });
    });
    if (eat) K.plain(g => { // a carrot
      const p: V3[] = [[-0.16, 0.055, 0.68], [0, 0.06, 0.7], [0.15, 0.05, 0.74]];
      g.taper(p, t => 0.022 + 0.045 * t, { c: { y: ['#F0803C', '#FFB067'] } }, 8, 10);
      for (const [dx, dy, dz] of [[0.14, 0.09, 0.0], [0.16, 0.03, 0.06], [0.16, 0.05, -0.05]] as const) g.taper([[0.17, 0.055, 0.74], [0.17 + dx * 0.5, 0.06 + dy * 0.7, 0.74 + dz * 0.5], [0.17 + dx, 0.055 + dy, 0.74 + dz]], t => 0.02 * (1 - t * 0.5) + 0.006 * Math.sin(t * 9), { c: { y: ['#4FAE7B', '#9BE08A'] } }, 6, 6);
    });
  },
});

const mouse = beast({
  k: 0.255, cell: 0.036, c0: '#B7AEC9', how: ['sit'], make: (K, how, c) => {
    const pink = '#FFB1C2', pale = '#F6F1FA', sit = how === 'sit';
    if (sit) {
      K.ball([0, 0.26, -0.02], [0.27, 0.26, 0.25], c);
      K.ball([0, 0.42, 0.0], [0.2, 0.18, 0.18], c, { k: 0.12 });
      K.stain([0, 0.26, 0.24], [0.17, 0.2, 0.16], pale, 0.35);
      K.both(s => { K.ball([s * 0.15, 0.035, 0.2], [0.065, 0.04, 0.11], pink, { k: 0.02 }); K.limb([[s * 0.18, 0.42, 0.1], [s * 0.16, 0.34, 0.22], [s * 0.07, 0.35, 0.27]], [0.055, 0.045, 0.045], c, { k: 0.02 }); K.ball([s * 0.06, 0.355, 0.285], 0.045, pink, { k: 0.01 }); });
    } else {
      K.ball([0, 0.25, -0.18], [0.27, 0.24, 0.3], c);
      K.ball([0, 0.27, 0.08], [0.2, 0.2, 0.22], c, { k: 0.14 });
      K.both(s => { K.ball([s * 0.16, 0.035, 0.18], [0.06, 0.04, 0.1], pink, { k: 0.02 }); K.ball([s * 0.2, 0.035, -0.16], [0.065, 0.04, 0.12], pink, { k: 0.02 }); });
    }
    const at: V3 = sit ? [0, 0.68, 0.06] : [0, 0.46, 0.26];
    const F = head(K, at, 0.29, 0, 0.2, sit ? 0.06 : 0, () => {
      K.ball([0, 0, 0], [0.88, 0.8, 0.8], c, { k: 0.2 });
      K.limb([[0, -0.16, 0.4], [0, -0.26, 0.98]], [0.5, 0.15], c, { k: 0.2 });
      K.stain([0, -0.58, 0.7], [0.5, 0.36, 0.7], pale, 0.35);
    });
    K.skin();
    K.plain(g => g.taper(sit ? [[0.05, 0.08, -0.2], [0.36, 0.05, -0.3], [0.58, 0.045, -0.05], [0.5, 0.05, 0.2], [0.62, 0.16, 0.32]] : [[0, 0.17, -0.44], [0.06, 0.06, -0.62], [0.24, 0.036, -0.76], [0.45, 0.036, -0.7], [0.54, 0.036, -0.5], [0.66, 0.036, -0.38], [0.78, 0.05, -0.42]], t => 0.036 * (1 - t * 0.6), { c: { y: [shade(pink, 0.08), pink] } }, 22, 8));
    K.use(F, () => {
      face(K, { x: 0.4, y: 0.02, r: 0.165, cheek: { x: 0.64, y: -0.28, r: 0.17 } });
      K.both(s => earOn(K, s, [0.6, 0.36, -0.12], [0, 0.32, -0.62], round(0.46), c, '#FFC0CE', { from: 0.68, detail: 0.65 }));
      K.plain(g => {
        g.ball(0.1, { at: [0, -0.25, 1.14], s: [1.1, 0.9, 0.9], c: { y: ['#F0748F', '#FF9DB2'] } }, 11); g.ball(1, { at: [-0.03, -0.2, 1.21], s: [0.03, 0.016, 0.014], c: WHITE }, 6);
        K.both(s => { for (const dy of [0.05, -0.08]) g.taper([[s * 0.14, -0.3, 0.86], [s * 0.42, -0.3 + dy, 0.86], [s * 0.72, -0.28 + dy * 2.2, 0.76]], t => 0.015 * (1 - t * 0.5), { c: '#7D7196' }, 5, 5, false); });
      });
      smile(K, 0, -0.47, 0.12, 0.03);
    });
  },
});

const squirrel = beast({
  k: 0.33, cell: 0.038, c0: '#D98650', how: ['sit'], make: (K, how, c) => {
    const pale = '#FFF1DE', sit = how === 'sit', dark = mix(c, '#8A4A3A', 0.35);
    if (sit) {
      K.ball([0, 0.23, 0], [0.22, 0.23, 0.21], c);
      K.ball([0, 0.4, 0.02], [0.165, 0.18, 0.16], c, { k: 0.12 });
      K.both(s => {
        K.ball([s * 0.16, 0.15, 0.06], [0.1, 0.14, 0.14], c, { k: 0.05 }); K.ball([s * 0.14, 0.04, 0.2], [0.06, 0.042, 0.12], c, { k: 0.02 });
        K.limb([[s * 0.15, 0.43, 0.1], [s * 0.15, 0.33, 0.2], [s * 0.05, 0.35, 0.26]], [0.055, 0.047, 0.046], c, { k: 0.015 });
      });
      K.stain([0, 0.27, 0.22], [0.13, 0.2, 0.16], pale, 0.3);
    } else {
      fourLegs(K, { c, y: 0.27, w: 0.17, h: 0.16, len: 0.6, legs: { r: 0.052, x: 0.105, z: 0.17, foot: c, fr: 0.062 } }, 'stand');
      K.limb([[0, 0.3, 0.12], [0, 0.4, 0.2]], [0.14, 0.13], c, { k: 0.06 });
      K.stain([0, 0.26, 0.3], [0.1, 0.12, 0.12], pale, 0.35);
    }
    const at: V3 = sit ? [0, 0.64, 0.08] : [0, 0.53, 0.26];
    const F = head(K, at, 0.255, 0, 0.2, sit ? 0.05 : 0, () => {
      K.ball([0, 0, 0], [0.9, 0.84, 0.82], c, { k: 0.2 });
      K.both(s => K.ball([s * 0.34, -0.36, 0.42], [0.4, 0.32, 0.36], pale, { k: 0.16, kc: 0.06 }));
      K.ball([0, -0.28, 0.7], [0.24, 0.2, 0.2], pale, { k: 0.12, kc: 0.06 });
    });
    K.skin();
    // the tail: as big as all the rest, curling over at the top
    K.apart(E => {
      const z = sit ? -0.24 : -0.3, y = sit ? 0.06 : 0.22;
      E.limb([[0.02, y, z + 0.06], [0.06, y + 0.12, z - 0.16], [0.09, y + 0.36, z - 0.22], [0.1, y + 0.64, z - 0.12], [0.19, y + 0.83, z - 0.2], [0.36, y + 0.78, z - 0.36], [0.4, y + 0.6, z - 0.36]], [0.07, 0.15, 0.2, 0.2, 0.17, 0.13, 0.05], c, { k: 0.05 });
      E.stain([0.12, y + 0.4, z - 0.04], [0.1, 0.34, 0.12], lighten(c, 0.35), 0.6);
      E.stain([0.42, y + 0.6, z - 0.38], 0.2, pale, 0.6);
    }, 0.036);
    K.use(F, () => {
      face(K, { x: 0.42, y: 0.04, r: 0.17, cheek: { x: 0.7, y: -0.24, r: 0.17 } });
      K.both(s => {
        earOn(K, s, [0.5, 0.6, -0.04], [0, 0.3, -0.22], pointed(0.24, 0.52, 0.02, 0.18), c, PINK);
        K.plain(g => g.cone(0.1, 0.34, { at: [s * 0.62, 1.2, -0.06], rot: [0, 0, -s * 0.2], c: { y: [c, dark] } }, 8));
      });
      nose(K, 0, -0.18, 0.095, '#8E4A50');
      smile(K, 0, -0.38, 0.16, 0.034);
      K.stick(0, -0.46, g => { for (const x of [-0.04, 0.04]) g.box(0.07, 0.1, 0.05, { at: [x, -0.02, 0], c: WHITE }, 0.02); }, { face: 0.1, sink: 0.01 });
    });
  },
});

const skunk = beast({
  k: 0.34, cell: 0.038, c0: '#6A5A84', make: (K, _how, c) => {
    const w = '#FFF9F2';
    fourLegs(K, { c, y: 0.27, w: 0.2, h: 0.185, len: 0.68, legs: { r: 0.062, x: 0.12, z: 0.17, foot: c, fr: 0.075 } }, 'stand');
    K.limb([[0, 0.3, 0.12], [0, 0.4, 0.2]], [0.16, 0.15], c, { k: 0.06 });
    const F = head(K, [0, 0.47, 0.28], 0.275, 0, 0.2, 0, () => {
      K.ball([0, 0, 0], [0.92, 0.82, 0.8], c, { k: 0.2 });
      K.limb([[0, -0.22, 0.45], [0, -0.28, 0.82]], [0.4, 0.24], c, { k: 0.2 });
    });
    K.skin();
    K.apart(E => {
      E.limb([[0, 0.3, -0.24], [0.02, 0.36, -0.46], [0.06, 0.66, -0.58], [0.1, 0.98, -0.44], [0.14, 0.94, -0.16]], [0.07, 0.15, 0.22, 0.21, 0.04], c, { k: 0.05 });
      E.limb([[0, 0.4, -0.2], [0.02, 0.5, -0.4], [0.05, 0.74, -0.46], [0.1, 1.08, -0.36], [0.15, 0.94, -0.06]], [0.04, 0.1, 0.15, 0.17, 0.03], w, { k: 0.05 });
    }, 0.04);
    // the stripe: from the brow over the head and down the back
    K.mark(0, 0, 0.082, 0.24, w, { at: [0, 0.46, -0.14], soft: 0.2, seg: 20, rows: 5 });
    K.use(F, () => {
      K.mark(0, 0, 0.2, 0.62, w, { at: [0, 0.62, 0.5], soft: 0.16, shape: a => 1 + 0.12 * Math.sin(a), seg: 22, rows: 6 });
      K.mark(0, 0, 0.26, 0.56, w, { at: [0, 0.6, -0.62], soft: 0.16, seg: 22, rows: 6 });
      face(K, { x: 0.43, y: 0.0, r: 0.165, ring: '#FFF9F2', cheek: { x: 0.7, y: -0.3, r: 0.17, c: '#FF86A6' } });
      K.both(s => earOn(K, s, [0.6, 0.54, -0.04], [0, 0.3, -0.6], round(0.22), c, PINK));
      K.plain(g => { g.ball(1, { at: [0, -0.23, 1.06], s: [0.12, 0.09, 0.08], c: { y: ['#F0748F', '#FF9DB2'] } }, 11); g.ball(1, { at: [-0.035, -0.19, 1.12], s: [0.034, 0.016, 0.014], c: WHITE }, 6); });
      smile(K, 0, -0.45, 0.14, 0.03, 'one', '#FFE9F0');
    });
  },
});

// ───────────────────────────── feathers ─────────────────────────────

/** Two feet of a bird: a leg and three toes each. */
function birdFeet(K: Clay, x: number, z: number, h: number, r: number, c: ColorLike, web = false): void {
  K.plain(g => {
    const p = { y: [shade(c, 0.1), lighten(c, 0.12)] as [ColorLike, ColorLike] };
    for (const s of [1, -1]) {
      g.taper([[s * x, h, z], [s * x, r, z]], () => r, { c: p }, 3, 8);
      if (web) g.ball(1, { at: [s * x * 1.04, r * 0.55, z + r * 2.2], rot: [0, s * 0.2, 0], s: [r * 2.7, r * 0.6, r * 3.1], c: p }, 12);
      else for (const a of [-0.6, 0, 0.6]) g.ball(1, { at: [s * x + Math.sin(a) * r * 2, r * 0.6, z + Math.cos(a) * r * 2], rot: [0, a, 0], s: [r * 0.95, r * 0.65, r * 2.1], c: p }, 8);
      if (!web) g.ball(1, { at: [s * x, r * 0.6, z - r * 1.3], s: [r * 0.85, r * 0.6, r * 1.3], c: p }, 7);
    }
  });
}

/** A short beak of two halves. */
function beak(K: Clay, y: number, w: number, l: number, c: ColorLike, o: { drop?: number; z?: number } = {}): void {
  K.stick(0, y, g => {
    const dr = o.drop ?? 0.1;
    g.taper([[0, 0.01, -l * 0.2], [0, 0.03, l * 0.35], [0, -dr * l, l]], t => w * (1 - t * 0.88), { c: { y: [shade(c, 0.12), lighten(c, 0.16)] } }, 8, 10);
    g.taper([[0, -w * 0.5, -l * 0.2], [0, -w * 0.62, l * 0.2], [0, -w * 0.5 - dr * l * 0.6, l * 0.5]], t => w * 0.62 * (1 - t * 0.72), { c: shade(c, 0.16) }, 5, 8);
  }, { face: 0.15, sink: 0.02 });
}

/** A wing folded on the side: a soft cover and three round feathers behind it, in a clay of its own. */
function wing(K: Clay, s: number, at: V3, l: number, h: number, pitch: number, c: ColorLike, tip: ColorLike): void {
  K.apart(E => E.in([at[0] * s, at[1], at[2]], [0, s * -0.1, 0], 1, () => E.in([0, 0, 0], [pitch, 0, 0], 1, () => {
    for (const [y, z, r] of [[0.36, 1.08, 0.38], [-0.08, 0.98, 0.4], [-0.5, 0.74, 0.38]] as const) E.limb([[0, y * h, -l * 0.2], [s * 0.01, y * h, -z * l * 0.72]], [r * h * 1.1, r * h * 0.92], tip, { k: 0.008, flat: [1, 0, 0], thin: 1.35 });
    E.ball([s * 0.012, h * 0.04, l * 0.02], [l * 0.25, h * 1.02, l * 0.62], c, { k: 0.02, kc: 0.004 });
  })), K.cell * 0.78);
}

/** A comb: round points in a row over the head, in its frame. */
function comb(K: Clay, pts: readonly (readonly [number, number, number])[], c: ColorLike): void {
  K.plain(g => { for (const [y, z, r] of pts) g.ball(r, { at: [0, y, z], s: [0.62, 1.18, 0.95], c: { y: [shade(c, 0.1), lighten(c, 0.12)] } }, 11); });
}

const RED = '#F2616B', BEAK = '#FFB04A';

const chick = beast({
  k: 0.19, cell: 0.037, c0: '#FFDF63', how: ['eat'], make: (K, how, c) => {
    const eat = how === 'eat', deep = mix(c, '#FFB23E', 0.45);
    K.in([0, 0.34, 0], [eat ? 0.42 : 0, 0, 0], 1, () => {
      K.ball([0, 0, -0.03], [0.31, 0.27, 0.32], c);
      K.limb([[0, 0.06, -0.28], [0, 0.16, -0.42]], [0.12, 0.03], c, { k: 0.06 });
      K.apart(E => E.both(s => E.limb([[s * 0.29, 0.08, 0.06], [s * 0.35, -0.01, -0.03], [s * 0.385, -0.1, -0.13]], [0.085, 0.105, 0.05], deep, { flat: [1, 0.35, 0], thin: 1.6 })), 0.03);
    });
    const F = head(K, eat ? [0, 0.42, 0.34] : [0, 0.7, 0.06], 0.3, eat ? 0.5 : 0, 0.22, 0, () => {
      K.ball([0, 0, 0], [0.98, 0.92, 0.92], c, { k: 0.18 });
      for (const [x, y, z] of [[0.05, 1.22, 0.05], [-0.16, 1.1, -0.06]] as const) K.limb([[x * 0.3, 0.8, 0], [x * 0.7, 1.02, z], [x * 1.5, y, z]], [0.13, 0.1, 0.02], c, { k: 0.06 });
    });
    K.skin();
    birdFeet(K, 0.12, 0.02, 0.14, 0.034, '#FF9B4E');
    K.use(F, () => {
      face(K, { x: 0.42, y: 0.08, r: 0.165, cheek: { x: 0.66, y: -0.24, r: 0.17, c: '#FF9A7A' } });
      beak(K, -0.12, 0.15, 0.34, '#FF9B4E');
    });
    if (eat) grains(K, [0.07, 0, 0.66], 0.15, 0.034);
  },
});

const hen = beast({
  k: 0.41, cell: 0.042, c0: '#E09562', how: ['eat'], make: (K, how, c) => {
    const eat = how === 'eat', deep = mix(c, '#8A4A3F', 0.42), pale = mix(c, CREAM, 0.6);
    K.in([0, 0.4, 0], [eat ? 0.32 : 0, 0, 0], 1, () => {
      K.ball([0, 0, -0.02], [0.3, 0.27, 0.36], c);
      K.ball([0, 0.02, 0.16], [0.24, 0.24, 0.22], c, { k: 0.14 });
      K.stain([0, -0.02, 0.38], [0.2, 0.26, 0.2], pale, 0.6);
      // a fan of tail feathers
      for (const [x, y, z] of [[0, 0.44, -0.44], [0.13, 0.38, -0.46], [-0.13, 0.38, -0.46], [0.22, 0.27, -0.46], [-0.22, 0.27, -0.46]] as const) K.limb([[x * 0.4, 0.08, -0.24], [x, y - 0.06, z], [x * 1.12, y, z - 0.02]], [0.12, 0.1, 0.06], x ? c : deep, { k: 0.025, kc: 0.02 });
      K.both(s => wing(K, s, [0.275, 0.03, -0.02], 0.34, 0.16, 0.12, mix(c, deep, 0.35), deep));
    });
    const at: V3 = eat ? [0, 0.32, 0.44] : [0, 0.8, 0.2];
    K.limb([[0, eat ? 0.42 : 0.5, 0.14], [0, at[1] - (eat ? -0.04 : 0.1), at[2] - (eat ? 0.1 : 0.03)]], [0.2, 0.15], c, { k: 0.1 });
    const F = head(K, at, 0.205, eat ? 0.5 : 0, 0.22, 0, () => { K.ball([0, 0, 0], [0.96, 0.96, 0.96], c, { k: 0.25 }); });
    K.skin();
    birdFeet(K, 0.12, 0.02, 0.16, 0.032, BEAK);
    K.use(F, () => {
      face(K, { x: 0.46, y: 0.14, r: 0.18, cheek: { x: 0.7, y: -0.22, r: 0.2 } });
      comb(K, [[1.0, 0.42, 0.22], [1.12, 0.1, 0.27], [1.0, -0.24, 0.23]], RED);
      beak(K, -0.08, 0.17, 0.42, BEAK);
      K.plain(g => K.both(s => { g.ball(1, { at: [s * 0.12, -0.56, 0.86], rot: [0.1, 0, s * 0.15], s: [0.12, 0.2, 0.09], c: { y: [RED, lighten(RED, 0.15)] } }, 10); }));
    });
    if (eat) grains(K, [0.06, 0, 0.66], 0.15, 0.028);
  },
});

const rooster = beast({
  k: 0.42, cell: 0.04, c0: '#FFF1DA', make: (K, _how, c) => {
    const gold = '#F4A848';
    K.in([0, 0.47, 0], [-0.12, 0, 0], 1, () => {
      K.ball([0, 0, -0.02], [0.24, 0.23, 0.31], c);
      K.ball([0, 0.04, 0.14], [0.2, 0.22, 0.18], c, { k: 0.12 });
      K.both(s => wing(K, s, [0.225, 0.02, -0.02], 0.3, 0.14, 0.18, '#E98F55', '#B8605A'));
    });
    const F = head(K, [0, 0.98, 0.2], 0.18, 0, 0.24, 0, () => { K.ball([0, 0, 0], [0.96, 0.98, 0.96], gold, { k: 0.2, kc: 0.05 }); });
    // the golden collar: a fringe of long feathers from the head to the shoulders
    K.limb([[0, 0.6, 0.08], [0, 0.9, 0.18]], [0.17, 0.13], gold, { k: 0.05 });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a); K.limb([[x * 0.09, 0.84, 0.16 + z * 0.08], [x * 0.19, 0.66, 0.11 + z * 0.17], [x * 0.215, 0.5, 0.1 + z * 0.2]], [0.07, 0.062, 0.012], gold, { k: 0.018, kc: 0.01 }); }
    K.skin();
    // the tail: long arches of colour
    K.plain(g => {
      const col = ['#3FA7A8', '#4C86C9', '#7C6BC4', '#3FA7A8', '#4C86C9', '#E0686F', '#7C6BC4', '#3FB892'];
      for (const [i, a, R, dx] of [[0, 1.25, 0.5, 0.0], [1, 1.02, 0.55, 0.09], [2, 1.02, 0.53, -0.09], [3, 0.76, 0.53, 0.16], [4, 0.76, 0.51, -0.16], [5, 0.5, 0.44, 0.07], [6, 0.45, 0.42, -0.08], [7, 1.45, 0.36, 0.05]] as const) {
        const f = (k: number, up: number): V3 => [dx * k * 1.25, 0.5 + up * R * (0.6 + a * 0.45), -0.2 - k * R * (1.35 - a * 0.45)], c1 = col[i]!;
        g.blade([f(0, 0), f(0.3, 0.72), f(0.72, 1.0), f(1.12, 0.78), f(1.28, 0.36)], t => 0.075 * Math.sin(Math.PI * (0.16 + t * 0.8)) ** 0.7, 0.032, { c: { y: [shade(c1, 0.12), lighten(c1, 0.18)] } }, 14, [1, 0, 0]);
      }
    });
    birdFeet(K, 0.1, 0.02, 0.27, 0.032, '#FFC04D');
    K.use(F, () => {
      face(K, { x: 0.46, y: 0.16, r: 0.19, cheek: null });
      comb(K, [[0.98, 0.68, 0.23], [1.24, 0.4, 0.33], [1.38, -0.02, 0.38], [1.2, -0.44, 0.33], [0.88, -0.76, 0.25]], RED);
      K.both(s => K.mark(s * 0.72, -0.2, 0.22, 0.26, RED, { soft: 0.3, seg: 16, rows: 4 }));
      beak(K, -0.06, 0.18, 0.48, '#FFC04D');
      K.plain(g => K.both(s => { g.ball(1, { at: [s * 0.14, -0.72, 0.84], rot: [0.1, 0, s * 0.12], s: [0.16, 0.32, 0.12], c: { y: [RED, lighten(RED, 0.15)] } }, 12); }));
    });
  },
});

/** The wide flat bill of a duck or a goose, with its smile. */
function bill(K: Clay, y: number, w: number, l: number, c: ColorLike): void {
  K.stick(0, y, g => {
    g.ball(1, { at: [0, 0.02, l * 0.42], rot: [0.12, 0, 0], s: [w, w * 0.42, l * 0.72], c: { y: [shade(c, 0.1), lighten(c, 0.16)] } }, 16);
    g.ball(1, { at: [0, w * 0.22, l * 0.02], s: [w * 0.66, w * 0.5, l * 0.45], c: lighten(c, 0.1) }, 12);
    g.ball(1, { at: [0, -w * 0.32, l * 0.34], rot: [0.28, 0, 0], s: [w * 0.86, w * 0.24, l * 0.58], c: shade(c, 0.18) }, 12);
    for (const s of [-1, 1]) g.ball(1, { at: [s * w * 0.24, w * 0.44, l * 0.5], s: [w * 0.07, w * 0.05, w * 0.11], c: shade(c, 0.45) }, 6);
  }, { face: 0.1, sink: 0.03 });
}

const duck = beast({
  k: 0.455, cell: 0.041, c0: '#F4ECE2', how: ['sleep', 'eat'], make: (K, how, c) => {
    const green = '#3FA889', chest = '#B4785F', nap = how === 'sleep', eat = how === 'eat', y = nap ? 0.23 : 0.36, blue = '#6C8FE0';
    K.in([0, y, 0], [eat ? 0.3 : -0.04, 0, 0], 1, () => {
      K.ball([0, 0, -0.06], [0.29, 0.235, 0.38], c);
      K.ball([0, 0.02, 0.17], [0.25, 0.23, 0.2], chest, { k: 0.13, kc: 0.07 });
      K.limb([[0, 0.08, -0.32], [0, 0.17, -0.5], [0, 0.27, -0.54]], [0.15, 0.09, 0.03], shade(c, 0.12), { k: 0.08, kc: 0.05 });
      K.both(s => { wing(K, s, [0.265, 0.03, -0.08], 0.37, 0.155, 0.1, mix(c, '#C7AFA0', 0.6), mix(c, '#A98A80', 0.75)); });
    });
    const at: V3 = nap ? [0, 0.47, 0.2] : eat ? [0, 0.3, 0.46] : [0, 0.76, 0.22];
    K.limb([[0, y + 0.08, 0.18], [0, at[1] - 0.04, at[2] - 0.05]], [0.17, 0.14], c, { k: 0.08 });
    // the green head over its white ring
    K.limb([[0, at[1] - (nap ? 0.04 : eat ? 0 : 0.1), at[2] - (eat ? 0.1 : 0.02)], at], [0.155, 0.2], green, { k: 0.05, kc: 0.012 });
    const F = head(K, at, 0.235, nap ? 0.22 : eat ? 0.5 : 0, nap ? 0.4 : 0.24, 0, () => { K.ball([0, 0.04, 0], [0.96, 0.94, 0.96], green, { k: 0.2 }); });
    K.skin();
    K.both(s => K.mark(0, 0, 0.1, 0.045, blue, { at: [s * 0.4, y + 0.0, eat ? -0.16 : -0.16], rot: 0, soft: 0.2, seg: 14, rows: 3, under: mix(c, '#C7AFA0', 0.6) }));
    if (!nap) birdFeet(K, 0.13, 0.04, 0.16, 0.036, '#FF9A4D', true);
    K.use(F, () => {
      face(K, { x: 0.46, y: 0.16, r: 0.165, shut: nap, ring: '#8FD8BE', cheek: { x: 0.7, y: -0.2, r: 0.18, c: '#FF9FA0' } });
      bill(K, -0.16, 0.36, 0.5, '#FFB84A');
    });
    if (eat) grains(K, [0.08, 0, 0.77], 0.15, 0.028);
  },
});

const goose = beast({
  k: 0.49, cell: 0.038, c0: '#FFFDF8', how: ['eat'], make: (K, how, c) => {
    const eat = how === 'eat', soft = '#DCD8EC';
    K.in([0, 0.36, 0], [eat ? 0.16 : -0.08, 0, 0], 1, () => {
      K.ball([0, 0, -0.06], [0.25, 0.22, 0.37], c);
      K.ball([0, 0.02, 0.14], [0.21, 0.21, 0.19], c, { k: 0.13 });
      K.limb([[0, 0.06, -0.3], [0, 0.14, -0.48], [0, 0.21, -0.54]], [0.14, 0.085, 0.03], c, { k: 0.08 });
      K.both(s => wing(K, s, [0.23, 0.03, -0.08], 0.36, 0.145, 0.1, mix(c, soft, 0.45), soft));
    });
    const N: V3[] = eat ? [[0, 0.42, 0.18], [0, 0.66, 0.36], [0, 0.56, 0.58], [0, 0.32, 0.62]] : [[0, 0.4, 0.14], [0, 0.6, 0.24], [0, 0.82, 0.17], [0, 1.02, 0.18]], at = N[3]!;
    K.limb(N, [0.17, 0.105, 0.095, 0.1], c, { k: 0.1 });
    const F = head(K, at, 0.195, eat ? 0.55 : 0, 0.24, 0, () => { K.ball([0, 0.08, 0.05], [0.94, 0.92, 1.02], c, { k: 0.3 }); });
    K.skin();
    birdFeet(K, 0.12, 0.04, 0.16, 0.036, '#FF8F45', true);
    K.use(F, () => {
      face(K, { x: 0.48, y: 0.2, r: 0.18, cheek: { x: 0.72, y: -0.18, r: 0.2 } });
      bill(K, -0.14, 0.37, 0.62, '#FF9A4D');
      K.stick(0, 0.22, g => g.ball(0.2, { s: [1, 0.85, 0.8], c: { y: ['#FF9A4D', '#FFB873'] } }, 12), { face: 0.4, sink: 0.05 });
    });
    if (eat) grass(K, [0.08, 0, 0.88], 0.17);
  },
});

const bird = beast({
  k: 0.25, cell: 0.038, c0: '#74B9F0', make: (K, _how, c) => {
    const deep = mix(c, '#4C6FC4', 0.6), warm = '#FFC58F';
    K.in([0, 0.4, 0], [-0.32, 0, 0], 1, () => {
      K.ball([0, 0, -0.02], [0.27, 0.26, 0.33], c);
      K.limb([[0, 0.02, -0.26], [0, 0.0, -0.5], [0, 0.03, -0.72]], [0.13, 0.085, 0.075], deep, { k: 0.05, kc: 0.03, flat: [0, 1, 0], thin: 1.5 });
      K.both(s => wing(K, s, [0.255, 0.02, -0.06], 0.36, 0.15, 0.06, mix(c, deep, 0.5), deep));
    });
    const F = head(K, [0, 0.72, 0.16], 0.27, 0, 0.24, 0.05, () => {
      K.ball([0, 0, 0], [0.96, 0.92, 0.94], c, { k: 0.2 });
      for (const [x, y] of [[0, 1.26], [0.12, 1.12]] as const) K.limb([[x * 0.4, 0.8, 0.0], [x, 1.02, -0.12], [x * 1.4, y, -0.36]], [0.14, 0.11, 0.02], c, { k: 0.06 });
    });
    K.stain([0, 0.4, 0.3], [0.23, 0.28, 0.26], warm, 0.25);
    K.skin();
    birdFeet(K, 0.1, 0.03, 0.17, 0.027, '#F2915E');
    K.use(F, () => {
      K.mark(0, -0.34, 0.62, 0.34, '#FFF7EC', { soft: 0.35, seg: 24, rows: 6 });
      face(K, { x: 0.42, y: 0.08, r: 0.17, cheek: { x: 0.68, y: -0.24, r: 0.18 } });
      beak(K, -0.12, 0.13, 0.34, '#FFA53F', { drop: 0.06 });
    });
  },
});

const owl = beast({
  k: 0.41, cell: 0.043, c0: '#C08C64', make: (K, _how, c) => {
    const pale = '#FFF0D8', deep = mix(c, '#7A4A48', 0.5);
    K.ball([0, 0.36, 0], [0.33, 0.35, 0.29], c);
    K.limb([[0, 0.24, -0.2], [0, 0.1, -0.34]], [0.15, 0.09], deep, { k: 0.06, kc: 0.03, flat: [0, 0.4, 1], thin: 1.4 });
    K.stain([0, 0.34, 0.3], [0.24, 0.3, 0.24], pale, 0.3);
    K.both(s => wing(K, s, [0.315, 0.38, 0.0], 0.32, 0.17, -1.2, mix(c, deep, 0.35), deep));
    const F = head(K, [0, 0.72, 0.03], 0.35, 0, 0.16, 0, () => {
      K.ball([0, 0, 0], [1.0, 0.8, 0.84], c, { k: 0.12 });
      K.both(s => K.limb([[s * 0.52, 0.5, 0.12], [s * 0.74, 0.8, 0.1], [s * 0.88, 1.02, 0.06]], [0.28, 0.19, 0.085], deep, { k: 0.12, kc: 0.05 }));
    });
    K.skin();
    // feathers on the breast: little smiles
    for (const [x, y] of [[-0.1, 0.42], [0.1, 0.42], [0, 0.34], [-0.17, 0.32], [0.17, 0.32], [-0.09, 0.25], [0.09, 0.25]] as const) K.line([[x - 0.04, y + 0.016], [x, y - 0.012], [x + 0.04, y + 0.016]], 0.013, '#E3AE7C');
    birdFeet(K, 0.12, 0.16, 0.05, 0.036, '#FFB04A');
    K.use(F, () => {
      K.both(s => {
        K.mark(s * 0.4, -0.02, 0.44, 0.47, pale, { soft: 0.1, seg: 28, rows: 6 });
        K.mark(s * 0.4, -0.02, 0.3, 0.32, '#F6C98F', { soft: 0.35, seg: 24, rows: 5, lift: 0.16, under: pale });
      });
      face(K, { x: 0.39, y: 0.0, r: 0.215, tall: 1.08, iris: '#E8953A', cheek: { x: 0.68, y: -0.42, r: 0.15 } });
      K.stick(0, -0.16, g => g.taper([[0, 0.09, 0.0], [0, 0.0, 0.1], [0, -0.17, 0.04]], t => 0.105 * (1 - t * 0.8), { c: { y: ['#F08F3C', '#FFC565'] } }, 8, 10), { face: 0.2 });
    });
  },
});

// ───────────────────────────── the pond, the grass and the sea ─────────────────────────────

const frog = beast({
  k: 0.3, cell: 0.039, c0: '#86D27C', how: ['sit'], make: (K, how, c) => {
    const pale = '#FFF7D6', deep = mix(c, '#3F9E74', 0.6), up = how === 'sit' ? 0.12 : 0;
    K.ball([0, 0.3 + up * 0.5, -0.12], [0.34, 0.27 + up * 0.5, 0.36], c);
    K.both(s => {
      K.ball([s * 0.36, 0.22, -0.16], [0.17, 0.21, 0.28], c, { k: 0.05, rot: [0, s * 0.25, 0] });
      K.limb([[s * 0.42, 0.06, -0.12], [s * 0.47, 0.05, 0.12]], [0.07, 0.06], c, { k: 0.03 });
      for (const a of [-0.45, 0.05, 0.5]) { const x = s * 0.47 + Math.sin(s * 0.25 + a) * 0.13, z = 0.13 + Math.cos(s * 0.25 + a) * 0.13; K.limb([[s * 0.47, 0.045, 0.12], [x, 0.045, z]], [0.045, 0.05], c, { k: 0.02 }); }
      K.limb([[s * 0.24, 0.34 + up, 0.16], [s * 0.27, 0.16, 0.26], [s * 0.24, 0.06, 0.32]], [0.095, 0.07, 0.06], c, { k: 0.05 });
      for (const a of [-0.55, 0, 0.55]) K.limb([[s * 0.24, 0.045, 0.32], [s * 0.24 + Math.sin(a) * 0.11, 0.04, 0.32 + Math.cos(a) * 0.11]], [0.04, 0.045], c, { k: 0.018 });
    });
    const F = head(K, [0, 0.56 + up, 0.12], 0.36, up ? -0.06 : 0, 0.18, 0, () => {
      K.ball([0, -0.04, 0], [1.12, 0.74, 0.88], c, { k: 0.25 });
      K.both(s => K.ball([s * 0.56, 0.62, 0.2], [0.38, 0.38, 0.36], c, { k: 0.12 }));
      K.stain([0, -0.66, 0.5], [0.95, 0.46, 0.8], pale, 0.28);
    });
    K.stain([0, 0.24 + up * 0.6, 0.2], [0.18, 0.28, 0.26], pale, 0.35);
    K.skin();
    for (const [x, y, z, r] of [[0, 0.62, -0.3, 0.07], [0.17, 0.52, -0.32, 0.05], [-0.16, 0.54, -0.28, 0.055], [0.4, 0.38, -0.2, 0.055], [-0.4, 0.38, -0.2, 0.055]] as const) K.mark(0, 0, r, r * 0.85, deep, { at: [x, y + up * 0.5, z], soft: 0.3, seg: 14, rows: 3 });
    K.use(F, () => {
      face(K, { x: 0.57, y: 0.64, r: 0.205, tall: 1.1, cheek: { x: 0.84, y: -0.02, r: 0.17 } });
      K.line([[-0.66, -0.06], [-0.42, -0.24], [0, -0.31], [0.42, -0.24], [0.66, -0.06]], 0.036);
      K.both(s => K.mark(s * 0.09, 0.14, 0.028, 0.034, deep, { soft: 0.2, seg: 8, rows: 2 }));
    });
  },
});

const turtle = beast({
  k: 0.335, cell: 0.045, c0: '#8FD39A', make: (K, _how, c) => {
    const shell = '#C08A5C', plate = '#E8B878', rim = '#F3D6A0', deep = mix(c, '#3F9E74', 0.45);
    // legs, tail
    K.both(s => { for (const [z, a] of [[0.36, 0.5], [-0.42, 2.5]] as const) K.limb([[s * 0.36, 0.2, z * 0.86], [s * 0.5, 0.09, z * 1.18]], [0.125, 0.115], c, { k: 0.04, rot: [0, a, 0] }); });
    K.limb([[0, 0.18, -0.56], [0, 0.13, -0.78]], [0.08, 0.02], c, { k: 0.03 });
    K.ball([0, 0.2, -0.04], [0.5, 0.13, 0.56], rim, { k: 0.02 });
    K.ball([0, 0.27, -0.04], [0.56, 0.09, 0.63], rim, { k: 0.03 });
    K.ball([0, 0.32, -0.05], [0.5, 0.4, 0.56], shell, { k: 0.03 });
    K.limb([[0, 0.28, 0.42], [0, 0.4, 0.62], [0, 0.5, 0.68]], [0.14, 0.12, 0.13], c, { k: 0.05 });
    const F = head(K, [0, 0.63, 0.74], 0.29, 0, 0.28, 0, () => { K.ball([0, 0.02, 0], [0.96, 0.92, 0.96], c, { k: 0.2 }); K.ball([0, -0.26, 0.4], [0.62, 0.42, 0.52], c, { k: 0.3 }); });
    K.skin();
    // plates: one on top, six around
    const hex = (a: number): number => { const t = ((a % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3) - Math.PI / 6; return 0.9 / Math.cos(t) * 0.98; };
    const pl = (at: V3, r: number, rot: number): void => { K.mark(0, 0, r, r, plate, { at, rot, shape: hex, soft: 0.09, seg: 18, rows: 3, lift: 0.3 }); K.mark(0, 0, r * 0.52, r * 0.52, lighten(plate, 0.28), { at, rot, shape: hex, soft: 0.6, seg: 12, rows: 2, lift: 0.4, under: plate }); };
    pl([0, 0.8, -0.05], 0.18, 0);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.52; pl([Math.sin(a) * 0.42, 0.56, -0.05 + Math.cos(a) * 0.47], 0.158, 0.52); }
    for (const [x, z, r] of [[0.5, 0.46, 0.035], [-0.5, 0.46, 0.035], [0.52, -0.48, 0.035]] as const) K.mark(0, 0, r, r, deep, { at: [x * 1.05, 0.16, z], soft: 0.3, seg: 10, rows: 2 });
    K.use(F, () => {
      face(K, { x: 0.45, y: 0.12, r: 0.175, cheek: { x: 0.7, y: -0.2, r: 0.18 } });
      smile(K, 0, -0.36, 0.26, 0.036);
      K.both(s => K.mark(s * 0.08, -0.08, 0.025, 0.03, deep, { soft: 0.2, seg: 8, rows: 2 }));
    });
  },
});

const snake = beast({
  k: 0.33, cell: 0.043, c0: '#7ECF8E', make: (K, _how, c) => {
    const band = '#FFE07A', deep = mix(c, '#2F9A86', 0.55);
    // two and a half turns, one on the other, then the neck
    const at = (t: number): V3 => { const a = -2.2 + t * Math.PI * 2, R = 0.44 - t * 0.095; return [Math.sin(a) * R, 0.135 + Math.max(0, t - 0.25) * 0.175, Math.cos(a) * R * 0.94]; };
    const turn = (a: number, b: number, r0: number, r1: number): void => { const P: V3[] = []; for (let i = 0; i <= 8; i++) P.push(at(a + ((b - a) * i) / 8)); K.limb(P, [r0, r1], c, { k: 0.03 }); };
    K.limb([[-0.72, 0.1, 0.3], [-0.66, 0.05, 0.06], at(-0.03), at(0.05)], [0.015, 0.06, 0.12, 0.13], c, { k: 0.02 });
    turn(0.02, 0.95, 0.133, 0.142); turn(0.95, 1.9, 0.142, 0.135);
    const e = at(1.9), H: V3 = [0.02, 0.88, 0.2];
    K.limb([e, at(2.1), [0.1, 0.6, -0.02], [0.03, 0.74, 0.08], H], [0.135, 0.13, 0.12, 0.115, 0.12], c, { k: 0.02 });
    const F = head(K, H, 0.215, 0, 0.18, 0.08, () => {
      K.ball([0, 0.06, 0.1], [1.0, 0.78, 1.0], c, { k: 0.2 });
      K.ball([0, -0.14, 0.5], [0.74, 0.46, 0.62], c, { k: 0.3 });
      K.stain([0, -0.56, 0.6], [0.8, 0.34, 0.9], '#FFF6D2', 0.3);
    });
    K.skin();
    // diamonds along the back
    const rhomb = (a: number): number => 1 / (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a))) ** 0.8;
    for (let i = 0; i < 14; i++) { const t = 0.0 + i * 0.133, p = at(t), l = Math.hypot(p[0], p[2]); K.mark(0, 0, 0.085, 0.06, i % 2 ? deep : band, { at: [p[0] * (1 + 0.115 / l), p[1] + 0.075, p[2] * (1 + 0.115 / l)], shape: rhomb, soft: 0.16, seg: 16, rows: 3, lift: 0.2 }); }
    K.use(F, () => {
      K.mark(0, 0, 0.2, 0.24, band, { at: [0, 0.9, 0.2], soft: 0.25, shape: a => 0.8 + 0.2 * Math.abs(Math.cos(a * 2)), seg: 16, rows: 4 });
      face(K, { x: 0.5, y: 0.2, r: 0.2, cheek: { x: 0.8, y: -0.14, r: 0.19 } });
      K.line([[-0.5, -0.16], [-0.26, -0.27], [0, -0.3], [0.26, -0.27], [0.5, -0.16]], 0.036);
      // the forked tongue
      K.plain(g => {
        const p = { c: '#F0607F' };
        g.taper([[0, -0.32, 0.96], [0, -0.36, 1.26], [0, -0.33, 1.4]], () => 0.05, p, 6, 7);
        for (const s of [1, -1]) g.taper([[0, -0.33, 1.38], [s * 0.08, -0.3, 1.52], [s * 0.19, -0.22, 1.62]], t => 0.048 * (1 - t * 0.6), p, 5, 7);
      });
    });
  },
});

const spider = beast({
  k: 0.235, cell: 0.05, c0: '#A48CDD', yaw: 0.28, make: (K, _how, c) => {
    const deep = mix(c, '#5F4C9A', 0.6), light = lighten(c, 0.45);
    K.ball([0, 0.56, -0.34], [0.42, 0.38, 0.42], c);
    const F = head(K, [0, 0.52, 0.16], 0.36, 0, 0.14, 0, () => {
      K.ball([0, 0, 0], [1.0, 0.92, 0.88], c, { k: 0.12 });
      for (const [x, y] of [[-0.26, 1.16], [0, 1.28], [0.26, 1.16]] as const) K.limb([[x * 0.6, 0.76, 0.1], [x, 0.98, 0.08], [x * 1.4, y, 0.02]], [0.14, 0.1, 0.02], c, { k: 0.06 });
    });
    K.skin();
    // a sun of dots on its back
    for (const [x, y, z, r] of [[0, 0.92, -0.42, 0.1], [0.2, 0.84, -0.36, 0.055], [-0.2, 0.84, -0.36, 0.055], [0.14, 0.82, -0.62, 0.055], [-0.14, 0.82, -0.62, 0.055], [0.34, 0.66, -0.4, 0.05], [-0.34, 0.66, -0.4, 0.05]] as const) K.mark(0, 0, r, r, light, { at: [x, y, z], soft: 0.2, seg: 14, rows: 3 });
    // eight legs, bent like little bridges, with light feet
    K.plain(g => K.both(s => {
      for (const [a, l] of [[0.98, 0.84], [1.42, 0.86], [1.88, 0.86], [2.4, 0.9]] as const) {
        const dx = Math.sin(a) * s, dz = Math.cos(a), oz = -0.06 - (a - 1.5) * 0.22, P = (r: number, y: number): V3 => [dx * r, y, oz + dz * r];
        g.taper([P(0.26, 0.42), P(0.48, 0.74), P(l * 0.8, 0.62), P(l * 0.92, 0.28), P(l * 0.92, 0.06)], t => 0.062 - 0.014 * t, { c: { fn: p => { const y = p.y; return y < 0.13 ? mix(light, light, 0) : (Math.floor(y * 9) % 2 ? mix(deep, c, 0.35) : mix(deep, deep, 0)); } } }, 16, 9);
        g.ball(1, { at: P(l * 0.94, 0.045), rot: [0, Math.atan2(dx, dz), 0], s: [0.062, 0.045, 0.082], c: { y: [shade(light, 0.1), light] } }, 9);
      }
    }));
    K.use(F, () => {
      face(K, { x: 0.36, y: 0.04, r: 0.215, tall: 1.15, iris: '#D27BC0', cheek: { x: 0.72, y: -0.34, r: 0.18 } });
      K.both(s => K.stick(s * 0.24, 0.5, g => { g.ball(1, { s: [0.085, 0.1, 0.05], c: '#43345A' }, 10); g.ball(1, { at: [-0.022, 0.035, 0.045], s: [0.028, 0.03, 0.01], c: WHITE }, 6); }, { face: 0.7 }));
      smile(K, 0, -0.42, 0.24, 0.04);
    });
  },
});

const dolphin = beast({
  k: 0.78, cell: 0.031, c0: '#7ABDE6', yaw: 0.1, float: true, make: (K, _how, c) => {
    const pale = '#F6FBFF', deep = mix(c, '#4A7FC4', 0.5);
    let F = K.frame();
    // leaping to one side and a little towards us
    K.in([0, 0.1, 0], [0, 0.74, 0], 1, () => {
      // in here it swims to +z
      K.limb([[0, 0.3, -0.6], [0, 0.52, -0.42], [0, 0.72, -0.14], [0, 0.72, 0.16], [0, 0.58, 0.36]], [0.04, 0.085, 0.165, 0.185, 0.16], c, { k: 0.05 });
      K.limb([[0, 0.8, -0.02], [0, 0.98, -0.1], [0, 1.06, -0.22]], [0.09, 0.06, 0.015], deep, { k: 0.05, kc: 0.05, flat: [1, 0, 0], thin: 2 });
      K.both(s => {
        K.limb([[s * 0.13, 0.6, 0.12], [s * 0.26, 0.48, 0.02], [s * 0.34, 0.38, -0.1]], [0.07, 0.065, 0.015], deep, { k: 0.03, kc: 0.04, flat: [0, 0.5, 0.86], thin: 1.7 });
        K.limb([[0, 0.31, -0.58], [s * 0.13, 0.24, -0.7], [s * 0.25, 0.2, -0.72]], [0.055, 0.07, 0.015], deep, { k: 0.04, kc: 0.05, flat: [0, 1, -0.5], thin: 1.7 });
      });
      F = head(K, [0, 0.555, 0.42], 0.2, 0.3, 0, 0, () => {
        K.ball([0, 0.08, 0], [0.9, 0.9, 0.95], c, { k: 0.3 });
        K.limb([[0, -0.22, 0.62], [0, -0.3, 1.22]], [0.32, 0.21], c, { k: 0.2 });
        K.limb([[0, -0.44, 0.5], [0, -0.44, 1.1]], [0.24, 0.17], pale, { k: 0.06, kc: 0.04 });
      });
      K.stain([0, 0.47, 0.34], [0.15, 0.16, 0.24], pale, 0.3, [0.5, 0, 0]);
      K.stain([0, 0.53, 0.1], [0.14, 0.13, 0.3], pale, 0.3);
      K.stain([0, 0.48, -0.2], [0.09, 0.14, 0.3], pale, 0.4, [-0.6, 0, 0]);
    });
    K.skin();
    K.use(F, () => {
      K.both(s => {
        const from: V3 = [s, 0.12, 0.42];
        K.stick(0, 0, g => { const r = 0.2; g.ball(1, { s: [r, r * 1.2, r * 0.45], c: '#43345A' }, 16); g.ball(1, { at: [-0.05, 0.09, 0.068], s: [0.062, 0.07, 0.02], c: WHITE }, 9); g.ball(1, { at: [0.055, -0.09, 0.07], s: [0.027, 0.03, 0.012], c: WHITE }, 7); }, { from, at: [s * 0.8, 0.1, 0.42], face: 0.7, sink: 0.02 });
        K.mark(0, 0, 0.17, 0.11, '#FF9DB2', { at: [s * 0.8, -0.22, 0.36], soft: 0.95, k: 0.8, seg: 14, rows: 4 });
        // the line of its smile
        const L: V3[] = [];
        for (const [x, y, z] of [[0.17, -0.37, 1.28], [0.24, -0.38, 0.95], [0.42, -0.34, 0.68], [0.64, -0.2, 0.52]] as const) { const q = K.near([s * x, y, z]); q.p.addScaledVector(q.n, 0.001); L.push([q.p.x, q.p.y, q.p.z]); }
        K.g.taper(L, () => 0.0085, { c: INK }, 12, 6);
      });
    });
    // two curls of foam under its leap
    const wave = (x: number, z: number, s: number, dir: number): void => {
      const E = new Clay(K.g, 0.035);
      E.floor = true;
      E.in([x, 0, z], [0, dir > 0 ? 0.25 : Math.PI - 0.25, 0], s, () => {
        const blue = '#7CD0EA', foam = '#FFFFFF';
        E.ball([0.02, 0.05, 0], [0.42, 0.12, 0.26], blue);
        E.limb([[-0.2, 0.06, 0], [-0.08, 0.24, 0], [0.08, 0.4, 0], [0.26, 0.4, 0], [0.33, 0.27, 0], [0.22, 0.21, 0]], [0.14, 0.14, 0.12, 0.1, 0.08, 0.05], blue, { k: 0.08 });
        for (const [a, b, c1, r] of [[0.02, 0.45, 0, 0.085], [0.15, 0.5, 0, 0.1], [0.29, 0.46, 0, 0.09], [0.39, 0.36, 0, 0.075], [0.4, 0.05, 0.1, 0.1], [-0.36, 0.05, 0.08, 0.1], [0.12, 0.04, 0.22, 0.1], [-0.12, 0.04, 0.2, 0.085], [0.28, 0.04, 0.19, 0.08]] as const) E.ball([a, b, c1], r, foam, { k: 0.025, kc: 0.01 });
      });
      E.skin();
    };
    wave(-0.38, -0.08, 0.62, 1); wave(0.42, 0.12, 0.72, -1);
    K.plain(g => { for (const [x, y, z, r] of [[-0.52, 0.36, 0.05, 0.026], [-0.42, 0.45, 0.02, 0.018], [0.55, 0.3, 0.1, 0.024], [0.62, 0.2, 0.05, 0.018]] as const) g.ball(r, { at: [x, y, z], c: '#CFF1FA' }, 8); });
  },
});

defineModels({
  an_cow: cow, an_pig: pig, an_hen: hen, an_rooster: rooster, an_chick: chick, an_duck: duck, an_goose: goose, an_sheep: sheep, an_goat: goat, an_horse: horse,
  an_cat: cat, an_dog: dog, an_rabbit: rabbit, an_mouse: mouse, an_frog: frog, an_turtle: turtle, an_bird: bird, an_owl: owl, an_squirrel: squirrel, an_deer: deer,
  an_fox: fox, an_bear: bear, an_wolf: wolf, an_skunk: skunk, an_snake: snake, an_spider: spider, an_dolphin: dolphin,
});
