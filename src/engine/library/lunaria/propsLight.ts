/** Things of light and smoke: stardust, moonbeams, fireflies, names that got away. */
import * as THREE from 'three';
import { starShape, type Geo, type V3 } from '../../kit/geo';
import { mix, shade } from '../../kit/palette';
import { HALO, LIT, VEIL, band } from './kit';
import { CLEAR, bright, dab, eyes, flag, fract, halo, heart, poolAt, soft, twinkle, word, type Things } from './propsKit';

const wing = (d: 1 | -1): THREE.Shape => { const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(d * 0.06, 0.1, d * 0.2, 0.12, d * 0.21, 0.03); s.bezierCurveTo(d * 0.215, -0.07, d * 0.08, -0.08, 0, 0); return s; };
const JAR_C: V3 = [0, 0.215, 0], RISE = [[-0.22, 0.1, 0.045], [0.16, 0.14, 0.055], [-0.04, 0.2, 0.038], [0.27, 0.02, 0.034], [-0.13, -0.05, 0.05]] as const;

/** What a name looks like when nobody is saying it: a curl of light with a tail, about 0.24 wide. */
export const nameCurl = (g: Geo, s: number, c: string, light: string): void => {
  const pts: [number, number][] = Array.from({ length: 17 }, (_, i) => { const t = i / 16, a = -0.3 + t * 8.2, r = 0.022 + 0.07 * (1 - t); return [(Math.cos(a) * r + 0.01) * s, Math.sin(a) * r * 0.95 * s] as [number, number]; });
  pts.unshift([-0.075 * s, -0.115 * s], [0.03 * s, -0.095 * s]);
  g.extrude(band(pts, t => s * 0.017 * Math.min(1, 0.25 + t * 3) * (1 - t * 0.35), 46), 0.012, { c }, 0); g.extrude(band(pts, t => s * 0.008 * Math.min(1, 0.25 + t * 3) * (1 - t * 0.35), 46), 0.008, { at: [0, 0, 0.012], c: light, glow: 0.6 }, 0);
};

export const LIGHTS: Things = {
  big_firefly: {
    parts: [
      { build: (g, c = '#6E56A8', o) => {
        const lit = flag(o, 'lit');
        for (const s of [-1, 1]) { g.ball(1, { at: [s * 0.06, 0.018, 0.05], s: [0.038, 0.022, 0.05], c: shade(c, 0.1) }, 10); g.ball(1, { at: [s * 0.125, 0.185, 0.06], rot: [0, 0, s * 0.7], s: [0.022, 0.045, 0.022], c: shade(c, 0.05) }, 7); }
        g.ball(1, { at: [0, 0.285, 0], s: [0.148, 0.118, 0.125], c: soft(c, 0.05, 0.22) }, 22);
        g.ball(1, { at: [0, 0.262, 0.045], s: [0.118, 0.082, 0.092], c: lit ? '#FFE9D2' : '#D9D0EC' }, 20);
        for (const s of [-1, 1]) { g.tube([[s * 0.05, 0.38, 0.02], [s * 0.07, 0.43, 0.03], [s * 0.115, lit ? 0.455 : 0.42, 0.04]], 0.009, { c: shade(c, 0.1) }, 6, 5); g.ball(0.024, { at: [s * 0.12, lit ? 0.458 : 0.415, 0.04], c: lit ? '#FFE27A' : '#A79CC8', glow: lit ? 0.8 : 0 }, 10); dab(g, s * 0.083, 0.232, 0.122, 0.022, 0.014, lit ? '#FF9CB0' : '#C6A6CE'); }
        eyes(g, 0.268, 0.131, 0.05, 0.022, !lit);
      } },
      { build: (g, c = '#6E56A8', o) => { // the lamp in its belly, between its two hard wings
        const lit = flag(o, 'lit');
        g.ball(1, { at: [0, 0.12, 0.012], s: [0.122, 0.113, 0.118], c: { y: lit ? ['#FFB62E', '#FFF08C'] : ['#8A84AE', '#B9B2D4'] }, glow: lit ? 0.8 : 0 }, 22);
        if (lit) g.ball(1, { at: [0, 0.112, 0.05], s: [0.078, 0.072, 0.095], c: '#FFFBD8', glow: 0.9 }, 16);
        for (const s of [-1, 1]) g.ball(1, { at: [s * (lit ? 0.112 : 0.085), 0.135, -0.05], rot: [0, 0, s * (lit ? 0.45 : 0.12)], s: [0.068, 0.125, 0.09], c: soft(c, 0.12, 0.12) }, 16);
      } },
      ...([-1, 1] as const).map(d => ({ at: [d * 0.09, 0.25, -0.07] as V3, mat: VEIL, build: (g: Geo, _c?: string, o?: Record<string, string | number | boolean>) => { g.extrude(wing(d), 0.008, { c: flag(o, 'lit') ? '#D6F2FF' : '#BDB6DA' }, 0, 10); g.extrude(wing(d), 0.008, { at: [d * 0.012, -0.045, -0.02], rot: [0, 0, -d * 0.55], s: 0.78, c: flag(o, 'lit') ? '#F0E2FF' : '#ACA4CE' }, 0, 10); } })),
      halo([0, 0.14, -0.13], 0.44, '#FFC04A', 0.62, o => flag(o, 'lit')),
    ],
    move: (p, t, o) => {
      const lit = flag(o, 'lit'), k = lit ? 0.25 + 0.3 * Math.sin(t * 5) : -0.95 + 0.04 * Math.sin(t * 1.6);
      p[2].rotation.z = -k; p[3].rotation.z = k;
      p[4].scale.setScalar(1 + 0.12 * Math.sin(t * 2.2));
      const b = 1 + (lit ? 0.012 : 0.02) * Math.sin(t * (lit ? 3 : 1.6)); p[0].scale.set(1, b, 1);
    },
  },

  jar: {
    parts: [
      { build: (g, _c, o) => {
        const cork = (x: number, y: number, z: number, rot: V3): void => { g.cyl(0.098, 0.08, 0.1, { at: [x, y, z], rot, c: soft('#DDA76C', 0.16, 0.2) }, 18); };
        if (flag(o, 'open')) { cork(0.3, 0.092, 0.06, [0.35, 0, 1.45]); } else { cork(0, 0.51, 0, [0, 0, 0.03]); dab(g, 0.03, 0.51, 0.098, 0.012, 0.009, '#B87C4E'); }
        g.ring(0.115, 0.02, { at: [0, 0.455, 0], c: '#CFEAFF', glow: 0.2 }, 24, 7); g.cyl(0.15, 0.165, 0.03, { at: [0, 0.016, 0], c: { y: ['#8FC4EE', '#CDEBFF'] } }, 24);
        // a string with its label
        g.ring(0.112, 0.013, { at: [0, 0.408, 0], c: '#FF8FA6' }, 22, 6);
        for (const s of [-1, 1]) g.hoop(0.026, 0.0085, { at: [-0.02 + s * 0.027, 0.408, 0.125], rot: [0, 0, s * 0.3], s: [1.15, 0.75, 1], c: '#FF8FA6' }, 12, 5);
        g.extrude([[-0.032, 0], [0.032, 0], [0.032, -0.075], [-0.032, -0.075]], 0.01, { at: [0.045, 0.385, 0.15], rot: [-0.22, 0, 0.18], c: '#FFF8E6' }, 0); heart(g, 0.034, 0.008, { at: [0.053, 0.345, 0.162], rot: [-0.22, 0, 0.18], c: '#F0606A' });
      } },
      { at: JAR_C, mat: LIT, build: (g, _c, o) => {
        const full = word(o, 'full', 'star');
        if (full === 'star') { g.extrude(starShape(0.105, 5, 0.56, 0.2), 0.05, { c: { y: ['#F7A928', '#FFDD5E'] } }, 0.012, 4); for (const s of [-1, 1]) dab(g, s * 0.028, 0.002, 0.03, 0.008, 0.012, '#8A5A3C', 0, 0, 8); }
        if (full === 'name') { nameCurl(g, 1, '#2FA8D8', '#C4F4FF'); twinkle(g, [-0.1, -0.07, 0.03], 0.024); }
      } },
      { mat: CLEAR, build: g => { g.turned([[0.16, 0.02], [0.2, 0.09], [0.212, 0.2], [0.19, 0.31], [0.125, 0.385], [0.112, 0.45]], { c: { y: ['#8FD0F8', '#E8F8FF'] } }, 26, 4); } },
      { mat: LIT, build: g => { g.extrude([[-0.01, -0.075], [0.012, -0.07], [0.012, 0.07], [-0.012, 0.075]], 0.006, { at: [-0.145, 0.24, 0.142], rot: [0, -0.75, 0.06], c: '#FFFFFF' }, 0); g.ball(1, { at: [-0.148, 0.128, 0.146], s: [0.012, 0.016, 0.008], c: '#FFFFFF' }, 7); g.ball(1, { at: [0.15, 0.13, 0.128], s: [0.01, 0.03, 0.008], rot: [0, 0.75, -0.2], c: '#FFFFFF' }, 7); } },
      halo([0, 0.21, -0.22], 0.42, '#FFC04E', 0.6, o => word(o, 'full', 'star') === 'star'),
      halo([0, 0.21, -0.22], 0.4, '#5FC0FF', 0.55, o => word(o, 'full', 'star') === 'name'),
    ],
    move: (p, t, o) => {
      const beat = Math.sin(t * 2.4);
      if (word(o, 'full', 'star') === 'star') { p[1].scale.setScalar(1 + 0.08 * beat); p[1].rotation.z = 0.12 * Math.sin(t * 0.9); p[1].position.y = JAR_C[1] + 0.012 * Math.sin(t * 1.3); }
      else { p[1].position.set(0.035 * Math.sin(t * 0.8), JAR_C[1] + 0.03 * Math.sin(t * 1.25), 0); p[1].rotation.set(0, 0.5 * Math.sin(t * 0.8), 0.25 * Math.sin(t * 1.1)); }
      p[4].scale.setScalar(1 + 0.1 * beat); p[5].scale.setScalar(1 + 0.06 * beat);
    },
  },

  star_dust: {
    parts: [
      { at: [0, 0.125, 0], mat: LIT, build: (g, c = '#FFE27A') => { g.extrude(starShape(0.085, 5, 0.6, 0.24), 0.04, { c: { y: [mix(c, '#FFA31A', 0.55), c] } }, 0.01, 4); g.ball(1, { at: [0, 0, 0.018], s: [0.036, 0.034, 0.012], c: '#FFFBE0', glow: 0.9 }, 12); } },
      { at: [0, 0.125, 0], mat: LIT, build: g => { for (const [a, r, s] of [[0.5, 0.135, 0.026], [1.9, 0.125, 0.02], [2.9, 0.14, 0.024], [4.1, 0.12, 0.018], [5.5, 0.13, 0.022]] as const) twinkle(g, [Math.cos(a) * r, Math.sin(a) * r * 0.85, 0], s, '#FFFBE0'); } },
      halo([0, 0.125, -0.05], 0.3, '#FFC04A', 0.65),
    ],
    move: (p, t) => { // two quick beats and a rest, like a heart
      const u = fract(t * 0.85), k = Math.exp(-(((u - 0.12) / 0.07) ** 2)) + 0.7 * Math.exp(-(((u - 0.34) / 0.08) ** 2));
      p[0].scale.setScalar(1 + 0.26 * k); p[2].scale.setScalar(1 + 0.35 * k); p[1].rotation.z = t * 0.35;
    },
  },

  moon_ray: {
    parts: [
      { mat: HALO, build: g => {
        const beam = (w0: number, w1: number, x0: number, x1: number, k: number, z: number): void => {
          const pg = new THREE.PlaneGeometry(2, 1, 16, 18), P = pg.getAttribute('position') as THREE.BufferAttribute, u: number[] = [];
          for (let i = 0; i < P.count; i++) { const v = P.getY(i) + 0.5; u.push(P.getX(i), v); P.setXY(i, x0 + (x1 - x0) * v + P.getX(i) * (w0 + (w1 - w0) * v), v * 2.6); }
          let i = 0;
          g.add(pg, { at: [0, 0, z], c: { fn: () => { const x = u[i * 2], v = u[i * 2 + 1]; i++; return bright('#C4D4FF', k * Math.pow(1 - x * x, 0.8) * Math.min(1, (1 - v) * 1.7) * (0.5 + 0.5 * (1 - v)) * Math.min(1, 0.3 + v * 6)); } } });
        };
        beam(0.45, 0.2, 0, 0.1, 0.42, 0); beam(0.09, 0.04, -0.17, 0.02, 0.3, 0.02); beam(0.13, 0.05, 0.13, 0.15, 0.27, 0.03); beam(0.05, 0.02, 0.3, 0.2, 0.24, 0.02);
        poolAt(g, [0, 0.012, 0], 0.5, '#C9D8FF', 0.5, 0.62); poolAt(g, [0, 0.016, 0], 0.27, '#F4F6FF', 0.4, 0.62);
      } },
      ...RISE.map(([x, z, s]) => ({ at: [x, 0.3, z] as V3, mat: LIT, build: (g: Geo) => twinkle(g, [0, 0, 0], s, '#F4F7FF') })),
    ],
    move: (p, t) => RISE.forEach(([x, z], i) => { const k = fract(t * 0.13 + i * 0.23), m = p[i + 1]; m.position.set(x * (1 - k * 0.5) + 0.03 * Math.sin(t + i * 2), 0.08 + k * 1.7, z); m.scale.setScalar(Math.sin(Math.PI * k) * (0.8 + 0.2 * Math.sin(t * 5 + i))); }),
  },
};
