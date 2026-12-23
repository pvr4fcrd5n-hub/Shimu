/** Single flowers on a short thick stem with a couple of leaves and a little grass mound. */
import * as THREE from 'three';
import { Geo, type V3 } from '../../kit/geo';
import { mix, type ColorLike } from '../../kit/palette';
import { defineModels, type Model, type Params } from '../types';
import { C, bead, hi, lo, qFrom, settle } from './common';

/** Orientation: tilt about local x (top leans toward local +z), then yaw about y. */
const qYX = (yaw: number, tilt: number): THREE.Quaternion => new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, 0, 'YXZ'));

/** Grass mound, stem to `top`, leaves at [height, angle, length, width]. */
function plant(g: Geo, top: V3, leaves: [number, number, number, number][], r = 0.012): void {
  g.ball(0.06, { at: [0, 0.008, 0], s: [1.35, 0.42, 1.25], c: { y: ['#5FBE80', '#A5E28C'] } }, 12);
  const mid: V3 = [top[0] * 0.25, top[1] * 0.55, top[2] * 0.35];
  g.taper([[0, 0.005, 0], mid, top], t => r * (1 - t * 0.28), { c: { y: ['#4FAE7B', '#86D68C'] }, sway: [0, 0.4] }, 10, 7, false);
  for (const [h, a, len, w] of leaves) {
    const t = h / top[1];
    const base: V3 = [mid[0] * t * 1.6, h, mid[2] * t * 1.6];
    const dx = Math.sin(a), dz = Math.cos(a);
    const tip: V3 = [base[0] + dx * len, h + len * 0.55, base[2] + dz * len];
    const m: V3 = [base[0] + dx * len * 0.5, h + len * 0.42, base[2] + dz * len * 0.5];
    g.blade([base, m, tip], u => w * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.92 + 0.05)), 0.7), 0.008,
      { c: { fn: (_p, _n, u) => mix('#4FAE7B', '#A5E28C', 0.2 + u * 0.7) }, sway: [0.1, 0.4] }, 8);
    g.tube([base, m, tip], 0.0035, { c: '#B6ECC4' }, 6, 4);
  }
}

/** Merge a flower head built facing +y onto the stem top, tilted toward the viewer. */
function mount(g: Geo, head: Geo, top: V3, tilt: number, yaw = 0): void {
  g.merge(head, { at: top, q: qYX(yaw, tilt) });
}

/** Only the flower, open to whoever looks at it (`bloom_*`: the paper frames of the Modo foto). */
const facing = (h: Geo): Model => { const g = new Geo(); g.merge(h, { rot: [Math.PI / 2 - 0.22, 0, 0], s: 3 }); return { soft: settle(g) }; };

const petalPaint = (c: ColorLike): { y: [THREE.Color, THREE.Color] } => ({ y: [lo(c, 0.18), hi(c, 0.3)] });

const FLOWERS: Record<string, (p: Params) => Model> = {
  daisy: (p): Model => {
    const pc = C(p, 0, '#FFF8F0');
    const g = new Geo();
    const top: V3 = [0.01, 0.29, 0.02];
    plant(g, top, [[0.07, 0.9, 0.1, 0.022], [0.1, -1.6, 0.09, 0.02]]);
    const h = new Geo();
    const n = 13;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      bead(h, { at: [Math.cos(a) * 0.05, (i % 2) * 0.004, Math.sin(a) * 0.05], rot: [0, -a, 0.08], s: [0.043, 0.01, 0.016], c: i % 2 ? pc : mix(pc, '#FFD6E6', 0.35) }, 8, 5);
    }
    h.ball(0.032, { at: [0, 0.008, 0], s: [1, 0.55, 1], c: { y: ['#F7A84C', '#FFE070'] } }, 12);
    h.ball(0.026, { at: [0, -0.006, 0], s: [1, 0.5, 1], c: '#6FBF7A' }, 8);
    if (p.bloom) return facing(h);
    mount(g, h, top, 0.75);
    return { soft: settle(g), thumb: { y: 0.2 } };
  },

  tulip: (p): Model => {
    const pc = C(p, 0, '#FF7486');
    const g = new Geo();
    const top: V3 = [0.0, 0.27, 0.01];
    plant(g, top, [[0.04, 0.5, 0.15, 0.03], [0.06, -2.4, 0.13, 0.028]]);
    const h = new Geo();
    for (let layer = 0; layer < 2; layer++) {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + layer * Math.PI / 3 + 0.3;
        const r = layer ? 0.016 : 0.024;
        const c = layer ? hi(pc, 0.1) : pc;
        h.ball(1, { at: [Math.cos(a) * r, 0.05, Math.sin(a) * r], q: qYX(Math.PI / 2 - a, 0.16 - layer * 0.08), s: [0.036, 0.058, 0.02], c: petalPaint(c) }, 12);
      }
    }
    h.ball(0.022, { at: [0, 0.005, 0], s: [1, 0.6, 1], c: '#6FBF7A' }, 8);
    mount(g, h, top, 0.15);
    return { soft: settle(g), thumb: { y: 0.2 } };
  },

  sunflower: (p): Model => {
    const g = new Geo();
    const top: V3 = [0.0, 0.3, 0.03];
    plant(g, top, [[0.08, 1.0, 0.12, 0.036], [0.13, -1.7, 0.11, 0.034]], 0.015);
    const h = new Geo();
    h.ball(0.06, { at: [0, -0.01, 0], s: [1, 0.3, 1], c: '#5DB97A' }, 12);
    for (let layer = 0; layer < 2; layer++) {
      const n = 12;
      for (let i = 0; i < n; i++) {
        const a = ((i + layer * 0.5) / n) * Math.PI * 2;
        const c = layer ? '#FFD84A' : '#FFC23A';
        bead(h, { at: [Math.cos(a) * 0.075, 0.002 + layer * 0.004, Math.sin(a) * 0.075], rot: [0, -a, layer ? 0.12 : 0.05], s: [0.042, 0.01, 0.019], c }, 7, 4);
      }
    }
    h.ball(0.052, { at: [0, 0.006, 0], s: [1, 0.32, 1], c: { y: ['#6A4530', '#9A6B4F'] } }, 12);
    for (let i = 0; i < 12; i++) {
      const a = i * 2.39996, r = 0.014 * Math.sqrt(i + 0.5);
      bead(h, { at: [Math.cos(a) * r, 0.022 - r * 0.15, Math.sin(a) * r], s: [0.006, 0.004, 0.006], c: '#B88A5E' }, 5, 3);
    }
    if (p.bloom) return facing(h);
    mount(g, h, top, 0.95);
    return { soft: settle(g), thumb: { y: 0.22 } };
  },

  rose: (p): Model => {
    const pc = C(p, 0, '#FF6F8E');
    const g = new Geo();
    const top: V3 = [0.0, 0.27, 0.02];
    plant(g, top, [[0.08, 0.8, 0.1, 0.024], [0.12, -1.9, 0.09, 0.022]]);
    // a tiny rounded thorn or two
    g.cone(0.007, 0.014, { at: [0.012, 0.16, 0.01], rot: [0, 0, -1.2], c: '#6FBF7A' }, 6);
    const h = new Geo();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      bead(h, { at: [Math.cos(a) * 0.022, -0.006, Math.sin(a) * 0.022], rot: [0, -a, -0.35], s: [0.026, 0.006, 0.012], c: '#5DB97A' }, 7, 4);
    }
    h.ball(0.018, { at: [0, 0.035, 0], s: [1, 1.25, 1], c: lo(pc, 0.35) }, 10);
    const n = 11;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const a = i * 2.39996;
      const r = 0.01 + 0.03 * t;
      const c = mix(lo(pc, 0.3), pc, Math.min(1, t * 1.4));
      h.ball(1, { at: [Math.cos(a) * r, 0.03 - t * 0.008, Math.sin(a) * r], q: qYX(Math.PI / 2 - a, 0.05 + 0.62 * t), s: [0.022 + 0.014 * t, 0.026 + 0.006 * t, 0.009], c: { y: [lo(c, 0.12), hi(c, 0.32)] } }, 8);
    }
    if (p.bloom) return facing(h);
    mount(g, h, top, 0.5);
    return { soft: settle(g), thumb: { y: 0.2 } };
  },

  bluebell: (p): Model => {
    const pc = C(p, 0, '#8FA6F5');
    const g = new Geo();
    g.ball(0.06, { at: [0, 0.008, 0], s: [1.35, 0.42, 1.25], c: { y: ['#5FBE80', '#A5E28C'] } }, 12);
    const arch: V3[] = [[0, 0.005, 0], [0.005, 0.18, 0.0], [0.03, 0.31, 0.01], [0.1, 0.35, 0.02], [0.155, 0.31, 0.03]];
    g.taper(arch, t => 0.011 - t * 0.004, { c: { y: ['#4FAE7B', '#86D68C'] }, sway: [0, 0.5] }, 14, 7, true);
    // long grassy leaves at the base
    for (const [a, len] of [[0.7, 0.15], [-2.2, 0.13], [2.6, 0.12]] as const) {
      const dx = Math.sin(a), dz = Math.cos(a);
      const pts: V3[] = [[0, 0.01, 0], [dx * len * 0.4, len * 0.7, dz * len * 0.4], [dx * len, len * 0.85, dz * len]];
      g.blade(pts, u => 0.02 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.08)), 0.6), 0.008, { c: { fn: (_p, _n, u) => mix('#4FAE7B', '#A5E28C', 0.2 + u * 0.7) }, sway: [0, 0.4] }, 8);
    }
    const bell = new Geo();
    bell.turned([[0, 0.052], [0.02, 0.05], [0.031, 0.032], [0.033, 0.012], [0.042, -0.002], [0.047, -0.008]], { c: { y: [hi(pc, 0.2), lo(pc, 0.12)] } }, 11, 2);
    bell.turned([[0.044, -0.008], [0.036, -0.002], [0.028, 0.01], [0, 0.016]], { c: lo(pc, 0.35) }, 12, 2);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      bead(bell, { at: [Math.cos(a) * 0.045, -0.008, Math.sin(a) * 0.045], rot: [0, -a, -0.5], s: [0.012, 0.006, 0.01], c: hi(pc, 0.25) }, 5, 3);
    }
    const bells: [V3, number, number][] = [[[0.02, 0.28, 0.01], 0.85, 0.25], [[0.085, 0.345, 0.02], 1.0, 0.0], [[0.155, 0.31, 0.03], 0.92, -0.2]];
    for (const [at, s, tl] of bells) {
      const hang: V3 = [at[0] + tl * 0.02, at[1] - 0.03, at[2] + 0.015];
      g.tube([at, [at[0] + tl * 0.01, at[1] - 0.012, at[2] + 0.01], hang], 0.005, { c: '#6FBF7A' }, 5, 4);
      g.merge(bell, { at: [hang[0], hang[1] - 0.052 * s, hang[2]], q: qYX(0, -0.25), s });
    }
    return { soft: settle(g), thumb: { y: 0.2 } };
  },

  dahlia: (p): Model => {
    const pc = C(p, 0, '#E86AA8');
    const g = new Geo();
    const top: V3 = [0.0, 0.27, 0.025];
    plant(g, top, [[0.08, 1.0, 0.11, 0.026], [0.12, -1.8, 0.1, 0.024]], 0.013);
    const h = new Geo();
    h.ball(0.045, { at: [0, 0.01, 0], s: [1, 0.7, 1], c: lo(pc, 0.25) }, 12);
    const n = 30;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const ph = i * 2.39996;
      const e = Math.PI / 2 * (1 - Math.pow(t, 0.75)) * 1.05 - 0.15;
      const d: V3 = [Math.cos(e) * Math.cos(ph), Math.sin(e), Math.cos(e) * Math.sin(ph)];
      const len = 0.016 + 0.02 * t;
      const R = 0.022 + 0.025 * t;
      const c = mix(hi(pc, 0.45), pc, Math.min(1, t * 1.3));
      bead(h, { at: [d[0] * (R + len * 0.5), 0.012 + d[1] * (R + len * 0.4), d[2] * (R + len * 0.5)], q: qFrom([1, 0, 0], d), s: [len, 0.012 + 0.004 * t, 0.016 + 0.006 * t], c: { y: [lo(c, 0.15), hi(c, 0.15)] } }, 6, 4);
    }
    if (p.bloom) return facing(h);
    mount(g, h, top, 0.55);
    return { soft: settle(g), thumb: { y: 0.2 } };
  },
};

defineModels(FLOWERS);
defineModels(Object.fromEntries(['daisy', 'sunflower', 'rose', 'dahlia'].map(id => [`bloom_${id}`, (p: Params): Model => FLOWERS[id]!({ ...p, bloom: 1 })])));
