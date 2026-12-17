/** Little treasures: gem, coin, bottle, feather, acorn, pinecone, crystal, key, fossil, mushroom. */
import * as THREE from 'three';
import { Geo, type V3 } from '../../kit/geo';
import { mix } from '../../kit/palette';
import { defineModels, type Model } from '../types';
import { C, lbox, onEllipsoid, spot, bead, grad, hi, lo, pose, settle, shine, spiralShell, WHITE } from './common';

const GOLD: [string, string] = ['#E89A3A', '#FFE08A'];

defineModels({
  gem: (p): Model => {
    const c = C(p, 0, '#F04A82');
    const s = new Geo();
    // brilliant cut: pointed pavilion + flat table, faceted
    s.lathe([[0, 0], [0.105, 0.085], [0.115, 0.1], [0.075, 0.135], [0, 0.135]], { c: { y: [lo(c, 0.4), hi(c, 0.35)] }, flat: true, glow: 0.45 }, 8);
    s.cyl(0.074, 0.074, 0.004, { at: [0, 0.135, 0], c: hi(c, 0.55), flat: true, glow: 0.5 }, 8);
    s.ball(1, { at: [-0.03, 0.137, 0.02], rot: [0, 0.6, 0], s: [0.018, 0.004, 0.008], c: WHITE, glow: 0.6 }, 8);
    shine(s, [0.06, 0.1, 0.06], 0.009, 0.6);
    const g = pose(s, [-0.1, 0.35, 0.2]);
    return { soft: g, thumb: { y: 0.08 } };
  },

  coin: (): Model => {
    const s = new Geo();
    const R = 0.11;
    s.cyl(R, R, 0.03, { rot: [Math.PI / 2, 0, 0], c: { y: GOLD } }, 24);
    s.hoop(R - 0.006, 0.011, { at: [0, 0, 0.012], c: hi('#FFD26A', 0.2) }, 16, 6);
    s.hoop(R - 0.006, 0.011, { at: [0, 0, -0.012], c: '#F0B04C' }, 16, 6);
    s.star(0.055, 0.016, { at: [0, 0, 0.016], c: { y: ['#F2B248', '#FFF0B0'] } }, 5, 0.5, 0.25);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      bead(s, { at: [Math.cos(a) * 0.078, Math.sin(a) * 0.078, 0.016], s: [0.005, 0.005, 0.004], c: '#F6C35A' }, 5, 4);
    }
    shine(s, [-0.06, 0.055, 0.02], 0.011);
    const g = pose(s, [-0.4, 0.3, 0.12]);
    return { soft: g, thumb: { y: 0.1 } };
  },

  bottle: (): Model => {
    const s = new Geo();
    // glass bottle lying on its side; the rolled message pokes out of the open neck, cork beside it
    s.turned([[0, 0], [0.06, 0.004], [0.068, 0.03], [0.068, 0.13], [0.055, 0.16], [0.027, 0.185], [0.025, 0.22], [0.03, 0.228]], { c: { y: ['#6FC9CF', '#CFF3F0'] } }, 14, 3);
    s.ring(0.028, 0.007, { at: [0, 0.226, 0], c: '#E2FAF6' }, 14, 5);
    // a soft window of light showing the paper inside
    s.ball(1, { at: [0, 0.085, 0.06], s: [0.038, 0.065, 0.014], c: '#FFF1D2' }, 12);
    s.ball(1, { at: [0, 0.085, 0.067], s: [0.012, 0.064, 0.008], c: '#E86A7E' }, 8);
    s.ball(1, { at: [-0.04, 0.1, 0.05], rot: [0, 0, 0], s: [0.006, 0.05, 0.006], c: WHITE }, 6);
    // scroll sticking out
    s.cyl(0.018, 0.018, 0.07, { at: [0, 0.25, 0], c: { y: ['#F3DDB4', '#FFF6E4'] } }, 10);
    s.ring(0.019, 0.006, { at: [0, 0.255, 0], c: '#E86A7E' }, 10, 4);
    const g = pose(s, [0.15, 0.55, -Math.PI / 2 + 0.06]);
    // cork lying beside
    g.cyl(0.024, 0.02, 0.04, { at: [0.15, 0.02, 0.05], rot: [0, 0.4, Math.PI / 2], c: { y: ['#B5835E', '#D9AA80'] } }, 10);
    return { soft: settle(g), thumb: { y: 0.06 } };
  },

  feather: (p): Model => {
    const c = C(p, 0, '#9ED6F5');
    const s = new Geo();
    // a soft curved feather: two vane halves (one slightly lighter) around a cream quill
    const x = (y: number): number => 0.018 * Math.sin((y / 0.3) * Math.PI * 0.9) - 0.022 * (y / 0.3) ** 2;
    const path = (dx: number): V3[] => [0.03, 0.1, 0.18, 0.25, 0.3].map(y => [x(y) + dx, y, 0] as V3);
    const tipC = mix(c, '#B49BEA', 0.4);
    for (const sd of [-1, 1]) {
      s.blade(path(sd * 0.02), t => 0.007 + 0.025 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)), 0.6), 0.008,
        { c: { fn: (_p, _n, t) => mix(sd < 0 ? hi(c, 0.5) : hi(c, 0.25), tipC, t * t) } }, 12, [0, 0, 1]);
    }
    // little notches in the vane
    for (const [y, sd] of [[0.09, 1], [0.15, -1]] as const) {
      s.ball(1, { at: [x(y) + sd * 0.046, y + 0.006, 0.0], rot: [0, 0, sd * 0.7], s: [0.016, 0.006, 0.012], c: '#FFF8EC' }, 6);
    }
    const quill: V3[] = [[x(0) - 0.004, -0.03, 0.006], ...[0.06, 0.14, 0.22, 0.3].map(y => [x(y), y, 0.007] as V3)];
    s.taper(quill, t => 0.0075 - t * 0.0035, { c: '#FFF6E4' }, 14, 6);
    const g = pose(s, [-1.32, 0, 0.75]);
    return { soft: g, thumb: { y: 0.04 } };
  },

  acorn: (): Model => {
    const s = new Geo();
    s.turned([[0, 0], [0.03, 0.006], [0.06, 0.04], [0.068, 0.08], [0.062, 0.11], [0, 0.12]], { c: { y: ['#C98A4E', '#F2C27E'] } }, 14, 3);
    s.ball(0.008, { at: [0, 0.002, 0], c: '#A86E44' }, 6);
    // cap with a bumpy weave
    s.turned([[0.0, 0.1], [0.07, 0.098], [0.076, 0.11], [0.066, 0.135], [0.035, 0.152], [0, 0.155]], { c: { y: ['#7E5440', '#A9745A'] } }, 14, 3);
    for (let row = 0; row < 2; row++) {
      const n = 10 - row * 3;
      for (let i = 0; i < n; i++) {
        const a = ((i + row * 0.5) / n) * Math.PI * 2;
        const r = row ? 0.046 : 0.07;
        bead(s, { at: [Math.cos(a) * r, 0.114 + row * 0.024, Math.sin(a) * r], s: 0.008, c: '#B98462' }, 5, 4);
      }
    }
    s.taper([[0, 0.15, 0], [0.006, 0.17, 0], [0.018, 0.182, 0]], () => 0.008, { c: '#7E5440' }, 4, 6);
    shine(s, [-0.03, 0.07, 0.055], 0.012);
    const g = pose(s, [0.15, 0, -0.55]);
    return { soft: g, thumb: { y: 0.07 } };
  },

  pinecone: (): Model => {
    const s = new Geo();
    s.ball(0.06, { at: [0, 0.11, 0], s: [1, 1.7, 1], c: '#7E5440' }, 10);
    const rows = 6;
    for (let r = 0; r < rows; r++) {
      const t = r / (rows - 1);
      const y = 0.025 + t * 0.17;
      const rad = 0.068 * Math.sin(Math.PI * (0.18 + t * 0.7)) + 0.012;
      const n = Math.max(5, Math.round(8 - t * 3));
      for (let i = 0; i < n; i++) {
        const a = ((i + (r % 2) * 0.5) / n) * Math.PI * 2;
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.55 - t * 0.25, Math.PI / 2 - a, 0, 'YXZ'));
        s.add(new THREE.SphereGeometry(1, 6, 4), { at: [Math.cos(a) * rad, y, Math.sin(a) * rad], q, s: [0.03 - t * 0.008, 0.012, 0.03 - t * 0.006], c: { y: ['#9A6446', mix('#C99874', '#FFE9B8', 0.2 + t * 0.3)] } });
      }
    }
    s.ball(0.022, { at: [0, 0.205, 0], c: '#B98462' }, 8);
    s.taper([[0, 0.215, 0], [0.004, 0.235, 0]], () => 0.007, { c: '#7E5440' }, 3, 6);
    const g = pose(s, [0.1, 0, -0.25]);
    return { soft: g, thumb: { y: 0.1 } };
  },

  crystal: (p): Model => {
    const c = C(p, 0, '#A6B4FA');
    const g = new Geo();
    // rock base
    g.ball(0.085, { at: [0, 0.02, 0], s: [1.3, 0.5, 1.1], c: { y: ['#B3A9C4', '#E2DBEC'] } }, 10);
    const points: [V3, number, number, V3][] = [
      [[0, 0.03, 0], 0.034, 0.17, [0.05, 0, 0.0]],
      [[0.045, 0.025, 0.02], 0.024, 0.11, [0.1, 0, -0.45]],
      [[-0.05, 0.025, 0.012], 0.026, 0.12, [-0.08, 0, 0.5]],
      [[0.01, 0.02, 0.05], 0.018, 0.075, [0.6, 0, -0.1]],
    ];
    for (const [at, r, h, rot] of points) {
      const k = new Geo();
      k.cyl(r, r * 1.05, h, { at: [0, h / 2, 0], c: { y: [lo(c, 0.25), hi(c, 0.2)] }, flat: true, glow: 0.5 }, 6);
      k.cone(r, r * 1.6, { at: [0, h + r * 0.8, 0], c: { y: [hi(c, 0.2), hi(c, 0.6)] }, flat: true, glow: 0.6 }, 6);
      g.merge(k, { at, rot });
    }
    shine(g, [-0.012, 0.15, 0.03], 0.009, 0.6);
    return { soft: settle(g), thumb: { y: 0.1 } };
  },

  key: (): Model => {
    const s = new Geo();
    // laid flat: bow ring with a little heart cut-out, shaft, two teeth
    s.ring(0.045, 0.013, { at: [-0.075, 0, 0], c: { y: GOLD } }, 16, 6);
    s.heart(0.035, 0.014, { at: [-0.075, 0, 0], rot: [-Math.PI / 2, 0, -Math.PI / 2], c: '#FFB0C4' });
    s.capsule(0.012, 0.13, { at: [0.035, 0, 0], rot: [0, 0, Math.PI / 2], c: '#F6C35A' }, 10);
    lbox(s, 0.024, 0.028, 0.034, { at: [0.095, 0, 0.022], c: '#F2B248' }, 0.008);
    lbox(s, 0.02, 0.028, 0.026, { at: [0.06, 0, 0.018], c: '#F2B248' }, 0.008);
    s.ring(0.016, 0.006, { at: [-0.02, 0, 0], rot: [0, 0, Math.PI / 2], c: '#E89A3A' }, 10, 5);
    shine(s, [-0.09, 0.014, 0.03], 0.009);
    const g = pose(s, [0.3, 0.35, 0.05]);
    return { soft: g, thumb: { y: 0.04 } };
  },

  fossil: (): Model => {
    const s = new Geo();
    // a round pebble with an ammonite spiral raised on its face
    s.ball(0.115, { s: [1, 0.95, 0.42], c: { y: ['#B9A99A', '#E8DDD0'] } }, 12);
    const a = new Geo();
    spiralShell(a, { r0: 0.006, r1: 0.068, turns: 2.6, fat: 0.55, rise: 0.0, c: { y: ['#E9D7BE', '#FFF4E2'] } });
    for (let i = 0; i < 9; i++) {
      const t = 0.25 + i * 0.09, th = t * Math.PI * 2 * 2.2;
      const r = 0.07 * Math.exp(Math.log(0.07 / 0.006) / (2.4 * Math.PI * 2) * (th - 2.4 * Math.PI * 2));
      a.ball(1, { at: [Math.cos(-Math.PI / 2 - th + 2.4 * Math.PI * 2) * r, Math.sin(-Math.PI / 2 - th + 2.4 * Math.PI * 2) * r, 0.42 * r * 0.8], s: [0.004, 0.004, 0.004], c: '#C9B49A' }, 5);
    }
    s.merge(a, { at: [0.005, 0.0, 0.036] });
    s.ball(0.03, { at: [0.08, -0.07, 0.01], s: [1, 0.7, 0.8], c: '#CBBDAE' }, 8);
    const g = pose(s, [-0.55, 0.25, 0.1]);
    return { soft: g, thumb: { y: 0.08 } };
  },

  mushroom: (p): Model => {
    const cap = C(p, 0, '#F2706E');
    const g = new Geo();
    g.turned([[0.05, 0], [0.055, 0.012], [0.042, 0.06], [0.037, 0.11], [0.04, 0.125]], { c: { y: ['#EEDDC6', '#FFF8EE'] } }, 14, 3);
    g.ball(0.05, { at: [0, 0.12, 0], s: [1.6, 0.25, 1.6], c: '#F3E3CF' }, 12);
    g.turned([[0, 0.1], [0.1, 0.1], [0.115, 0.115], [0.105, 0.15], [0.07, 0.19], [0, 0.205]], { c: { y: [lo(cap, 0.18), hi(cap, 0.2)] } }, 14, 4);
    const spots: [number, number, number][] = [[0.0, 1.25, 0.022], [1.2, 0.7, 0.018], [2.4, 0.9, 0.02], [3.6, 0.65, 0.017], [4.8, 0.85, 0.019], [0.6, 0.35, 0.014], [5.6, 0.4, 0.014]];
    for (const [a, e, r] of spots) {
      const { p: at, n } = onEllipsoid([0, 0.108, 0], [0.12, 0.098, 0.12], a, e);
      spot(g, at, n, r, '#FFF8EC', 0.4, 8);
    }
    return { soft: pose(g, [0.08, 0, -0.08]), thumb: { y: 0.1 } };
  },
});
