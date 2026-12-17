/** Feet slot: shoes and socks (leg space: hip at the origin, foot centre (0, -0.099, 0.03), sole -0.132). */
import * as THREE from 'three';
import { Geo } from '../../kit/geo';
import { lighten, shade } from '../../kit/palette';
import { crispLathe, def, pick, stripeBounds, stripesY } from './fit';

// ── rain boots ──
def('feet', 'boots', colors => {
  const boot = pick(colors, 0, '#7DB6F2'), trim = pick(colors, 1, '#FFF6E4');
  const paint = { y: [shade(boot, 0.16), lighten(boot, 0.06)] as [THREE.Color, THREE.Color] };
  return {
    leg: () => {
      const g = new Geo();
      g.ball(1, { at: [0, -0.094, 0.036], s: [0.076, 0.048, 0.1], c: paint }, 14);
      g.turned([[0.074, -0.11], [0.074, -0.07], [0.072, -0.03], [0.074, -0.012], [0.06, -0.008], [0, -0.008]], { c: paint }, 14, 3);
      g.ball(1, { at: [0, -0.122, 0.036], s: [0.079, 0.016, 0.104], c: shade(boot, 0.3) }, 14);
      // folded cuff and a toe cap shine
      g.ring(0.077, 0.014, { at: [0, -0.02, 0], c: trim }, 16, 6);
      g.ball(1, { at: [-0.02, -0.08, 0.118], rot: [0, 0, 0.5], s: [0.014, 0.008, 0.005], c: '#FFFFFF', glow: 0.2 }, 6);
      g.ball(0.011, { at: [0.07, -0.045, 0.0], s: [0.5, 1, 1], c: trim }, 6);
      return g;
    },
  };
});

// ── huaraches (woven sandals) ──
def('feet', 'sandals', colors => {
  const strap = pick(colors, 0, '#C9976B');
  const sole = '#B98660';
  return {
    leg: () => {
      const g = new Geo();
      g.ball(1, { at: [0, -0.124, 0.034], s: [0.074, 0.014, 0.1], c: { y: [shade(sole, 0.1), lighten(sole, 0.1)] } }, 14);
      // woven straps over the foot
      const sc = { y: [shade(strap, 0.18), lighten(strap, 0.06)] as [THREE.Color, THREE.Color] };
      for (const [z, k] of [[0.075, 0.82], [0.045, 0.98], [0.015, 1.0]] as [number, number][]) {
        const pts: [number, number, number][] = [];
        for (let i = 0; i <= 10; i++) {
          const a = -Math.PI / 2 + (i / 10) * Math.PI;
          pts.push([Math.sin(a) * 0.068 * k, -0.118 + Math.cos(a) * 0.044 * k, z]);
        }
        g.tube(pts, 0.009, { c: sc }, 16, 6);
      }
      // toe loop and heel strap
      g.ring(0.064, 0.008, { at: [0, -0.104, 0.0], rot: [0.25, 0, 0], s: [1, 1, 0.9], c: sc }, 16, 5, Math.PI * 1.2);
      g.ball(0.011, { at: [0, -0.082, 0.098], c: lighten(strap, 0.2) }, 6);
      return g;
    },
  };
});

// ── striped socks ──
def('feet', 'socks', colors => {
  const sock = pick(colors, 0, '#FFF6E4'), stripe = pick(colors, 1, '#FF9CC0');
  return {
    leg: () => {
      const g = new Geo();
      const prof: [number, number][] = [[0.05, -0.122], [0.066, -0.115], [0.07, -0.08], [0.068, -0.05], [0.066, -0.02], [0.064, -0.008]];
      crispLathe(g, prof, stripeBounds(-0.1, -0.012, 0.026, 0.45, 0.004), { c: stripesY(sock, stripe, 0.026, 0.45, 0.004) }, 14, 8);
      g.ball(1, { at: [0, -0.1, 0.034], s: [0.068, 0.039, 0.089], c: { y: [shade(sock, 0.1), sock] } }, 14);
      // heel and toe patches, and a ribbed top
      g.ball(1, { at: [0, -0.1, 0.09], s: [0.046, 0.03, 0.034], c: stripe }, 10);
      g.ring(0.066, 0.011, { at: [0, -0.01, 0], c: lighten(stripe, 0.15) }, 16, 6);
      return g;
    },
  };
});

// ── fluffy slippers ──
def('feet', 'slippers', colors => {
  const slip = pick(colors, 0, '#C9B4F4'), pom = pick(colors, 1, '#FFF6E4');
  return {
    leg: () => {
      const g = new Geo();
      g.ball(1, { at: [0, -0.096, 0.04], s: [0.084, 0.054, 0.112], c: { y: [shade(slip, 0.12), lighten(slip, 0.1)] } }, 16);
      g.ball(1, { at: [0, -0.124, 0.04], s: [0.087, 0.016, 0.115], c: shade(slip, 0.3) }, 14);
      // fluffy cuff around the ankle
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        g.ball(0.024, { at: [Math.sin(a) * 0.066, -0.062, Math.cos(a) * 0.066 + 0.0], c: { y: [shade(pom, 0.12), pom] } }, 8);
      }
      // pom-pom on the toe
      g.ball(0.034, { at: [0, -0.06, 0.12], c: { y: [shade(pom, 0.12), lighten(pom, 0.2)] } }, 12);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        g.ball(0.018, { at: [Math.cos(a) * 0.022, -0.06 + Math.sin(a) * 0.022, 0.128], c: pom }, 6);
      }
      return g;
    },
  };
});
