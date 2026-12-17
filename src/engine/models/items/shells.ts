/** Beach finds: shells, starfish, sand dollar, oyster with pearl. */
import * as THREE from 'three';
import { Geo, type V3 } from '../../kit/geo';
import { mix } from '../../kit/palette';
import { defineModels, type Model } from '../types';
import { C, lbox, grad, hi, lo, pose, settle, shine, bead, spiralShell, WHITE } from './common';

defineModels({
  shell_spiral: (p): Model => {
    const base = C(p, 0, '#FFC9A3'), band = C(p, 1, '#E8876B');
    const s = new Geo();
    const mouth = spiralShell(s, { r0: 0.012, r1: 0.082, turns: 2.6, fat: 0.6, rise: 0.05, c: grad(base, 0.2, 0.3), stripe: band, start: -2.2 });
    // glossy pink aperture at the mouth
    s.ball(0.04, { at: [mouth[0], mouth[1], mouth[2] + 0.012], s: [1.05, 0.8, 0.6], c: { y: [mix(base, '#FF8FA8', 0.5), hi(base, 0.6)] } }, 12);
    shine(s, [-0.03, 0.045, 0.06], 0.012);
    const g = pose(s, [-0.35, 0.2, 0.15]);
    return { soft: g, thumb: { y: 0.1, zoom: 1 } };
  },

  shell_fan: (p): Model => {
    const base = C(p, 0, '#FFB3C7'), band = C(p, 1, '#FF7FA6');
    const s = new Geo();
    const L = 0.155, ribs = 9, span = 1.15;
    for (let i = 0; i < ribs; i++) {
      const a = -span + (i / (ribs - 1)) * span * 2;
      const dx = Math.sin(a), dy = Math.cos(a);
      const bulge = 0.035 * Math.cos(a * 0.9);
      const path: V3[] = [[dx * 0.01, dy * 0.01, 0], [dx * L * 0.45, dy * L * 0.45, bulge], [dx * L * 0.85, dy * L * 0.85, bulge * 0.7], [dx * L, dy * L, bulge * 0.2]];
      const c = i % 2 ? band : base;
      s.blade(path, t => 0.008 + 0.022 * Math.pow(t, 0.8), 0.011, {
        c: { fn: (_p, _n, t) => mix(lo(c, 0.12), hi(c, 0.35), t) },
      }, 10, [0, 0, 1]);
    }
    // backing plate fills the gaps between ribs
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    for (let i = 0; i <= 16; i++) { const a = -span - 0.06 + (i / 16) * (span + 0.06) * 2; sh.lineTo(Math.sin(a) * L * 0.97, Math.cos(a) * L * 0.97); }
    sh.closePath();
    s.extrude(sh, 0.02, { at: [0, 0, 0.004], c: lo(base, 0.18) }, 0.008);
    // hinge "ears"
    lbox(s, 0.07, 0.03, 0.022, { at: [0, 0.008, 0.008], c: grad(base, 0.15, 0.25) }, 0.01);
    s.ball(0.016, { at: [0, 0.012, 0.022], c: hi(base, 0.4) }, 8);
    const g = pose(s, [-0.75, 0, 0]);
    return { soft: g, thumb: { y: 0.08, zoom: 1 } };
  },

  shell_cone: (p): Model => {
    const base = C(p, 0, '#FFE1C2'), inner = C(p, 1, '#FF9CC0');
    const s = new Geo();
    // a conch: fat body whorl, stepped spire, built along +y then laid down
    s.turned([[0, 0], [0.035, 0.005], [0.075, 0.04], [0.092, 0.085], [0.085, 0.12], [0.062, 0.14], [0.06, 0.155], [0.045, 0.175], [0.04, 0.188], [0.027, 0.205], [0.022, 0.215], [0.01, 0.235], [0, 0.245]],
      { c: grad(base, 0.15, 0.3) }, 14, 3);
    // whorl ridges
    const rings: [number, number][] = [[0.137, 0.066], [0.173, 0.046], [0.203, 0.028]];
    for (const [y, r] of rings) s.ring(r, 0.009, { at: [0, y, 0], rot: [0.12, 0, 0.08], c: hi(base, 0.35) }, 14, 5);
    // knobs on the shoulder
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      s.cone(0.018, 0.03, { at: [Math.cos(a) * 0.082, 0.125, Math.sin(a) * 0.082], rot: [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9], c: hi(base, 0.25) }, 7);
    }
    // aperture: a cream oval lip around a deep pink opening, on the +z side of the body
    const pinkC = { y: [mix(inner, '#B04A78', 0.3), hi(inner, 0.35)] as [THREE.Color, THREE.Color] };
    s.ball(1, { at: [0, 0.088, 0.07], s: [0.028, 0.046, 0.026], c: pinkC }, 12);
    s.hoop(0.036, 0.012, { at: [0, 0.088, 0.083], rot: [-0.12, 0, 0], s: [0.8, 1.3, 1], c: hi(base, 0.5) }, 16, 6);
    shine(s, [-0.04, 0.11, 0.065], 0.01);
    const g = pose(s, [0.25, 0, -1.25]);
    return { soft: g, thumb: { y: 0.08, zoom: 1 } };
  },

  starfish: (p): Model => {
    const base = C(p, 0, '#FF9A6B'), dots = C(p, 1, '#FFE9B8');
    const s = new Geo();
    const sq = 0.55, y0 = 0.03, L = 0.135;
    const r = (t: number): number => 0.042 * (1 - t) + 0.014 * t;
    for (let k = 0; k < 5; k++) {
      const a = Math.PI / 2 + (k / 5) * Math.PI * 2;
      const dx = Math.cos(a), dz = -Math.sin(a);
      s.taper([[0, 0, 0], [dx * L * 0.5, 0.004, dz * L * 0.5], [dx * L, 0.012, dz * L]], r, { at: [0, y0, 0], s: [1, sq, 1], c: grad(base, 0.3, 0.12) }, 8, 10, false);
      s.ball(r(1), { at: [dx * L, y0 + 0.012 * sq, dz * L], s: [1, sq, 1], c: hi(base, 0.1) }, 8);
      for (const t of [0.3, 0.55, 0.8]) {
        const d = L * t;
        bead(s, { at: [dx * d, y0 + (0.012 * t + r(t)) * sq - 0.001, dz * d], s: [0.0105 - t * 0.003, (0.0105 - t * 0.003) * 0.55, 0.0105 - t * 0.003], c: dots }, 6, 4);
      }
    }
    s.ball(0.05, { at: [0, y0, 0], s: [1, 0.62, 1], c: grad(base, 0.2, 0.2) }, 12);
    s.ball(0.012, { at: [0, y0 + 0.03, 0], s: [1, 0.6, 1], c: dots }, 8);
    const g = pose(s, [0.22, 0.3, 0.06]);
    return { soft: g, thumb: { y: 0.04, zoom: 0.95 } };
  },

  sand_dollar: (p): Model => {
    const base = C(p, 0, '#F0D7B0');
    const s = new Geo();
    s.turned([[0, 0], [0.1, 0.002], [0.118, 0.012], [0.118, 0.022], [0.1, 0.032], [0.05, 0.038], [0, 0.04]], { c: grad(base, 0.18, 0.25) }, 14, 2);
    const petal = hi(base, 0.55);
    for (let k = 0; k < 5; k++) {
      const a = Math.PI / 2 + (k / 5) * Math.PI * 2;
      const d = 0.05;
      // two little rows per petal make the classic five-petal flower
      s.ball(1, { at: [Math.cos(a) * d, 0.038, -Math.sin(a) * d], rot: [0, a, 0], s: [0.038, 0.006, 0.016], c: petal }, 10);
      s.ball(1, { at: [Math.cos(a) * d, 0.04, -Math.sin(a) * d], rot: [0, a, 0], s: [0.026, 0.006, 0.006], c: lo(base, 0.12) }, 8);
    }
    s.ball(0.012, { at: [0, 0.041, 0], s: [1, 0.4, 1], c: lo(base, 0.2) }, 8);
    const g = pose(s, [0.45, 0, 0.05]);
    return { soft: g, thumb: { y: 0.05, zoom: 0.95 } };
  },

  oyster_pearl: (p): Model => {
    const shell = C(p, 0, '#B9AECD'), pearl = C(p, 1, '#FFF4F4');
    const g = new Geo();
    const R = 0.12;
    // bottom half: a bowl, wavy rim, pearly lining
    g.dome(R, { at: [0, 0.055, 0], rot: [Math.PI, 0, 0], s: [1, 0.45, 0.85], c: { y: [lo(shell, 0.3), shell] } }, 16, false);
    g.disc(R * 0.95, { at: [0, 0.054, 0], s: [1, 1, 0.85], c: { fn: (q) => mix('#F3DDF0', '#FFFFFF', Math.max(0, Math.min(1, 0.5 + q.x * 3))) } }, 18);
    g.ring(R * 0.98, 0.012, { at: [0, 0.055, 0], s: [1, 1, 0.85], c: hi(shell, 0.2) }, 16, 6);
    // top half, hinged at the back and opened up, lining facing the viewer
    const top = new Geo();
    top.dome(R, { s: [1, 0.42, 0.85], c: { y: [shell, hi(shell, 0.35)] } }, 16, false);
    top.disc(R * 0.95, { rot: [Math.PI, 0, 0], at: [0, -0.001, 0], s: [1, 1, 0.85], c: { fn: (q) => mix('#F6DDF0', '#FFFFFF', Math.max(0, Math.min(1, 0.5 - q.x * 3))) } }, 18);
    top.ring(R * 0.98, 0.012, { s: [1, 1, 0.85], c: hi(shell, 0.2) }, 16, 6);
    for (let i = -2; i <= 2; i++) top.tube([[i * 0.03, 0.045, -0.02 - Math.abs(i) * 0.004], [i * 0.045, 0.035, 0.04], [i * 0.055, 0.012, 0.09]], 0.006, { c: lo(shell, 0.1) }, 6, 5);
    const hinge = new Geo().merge(top, { at: [0, 0, R * 0.85] });
    g.merge(hinge, { at: [0, 0.06, -R * 0.85], rot: [-1.05, 0, 0] });
    // the pearl
    g.ball(0.048, { at: [0, 0.098, 0.01], c: { y: [mix(pearl, '#D6C2EE', 0.45), pearl] }, glow: 0.3 }, 12);
    shine(g, [-0.016, 0.122, 0.04], 0.011, 0.4);
    bead(g, { at: [0.016, 0.085, 0.05], s: 0.006, c: WHITE }, 6, 4);
    return { soft: settle(g), thumb: { y: 0.08, zoom: 1 } };
  },
});
