/** Names that swim and fly, the raven made of smoke and the golden drop. */
import * as THREE from 'three';
import { Geo, type V3 } from '../../kit/geo';
import { lighten, mix, shade } from '../../kit/palette';
import { INK } from '../paperKit';
import { HALO, LIT, VEIL, band } from './kit';
import { GLOW_SKIN, dab, eyes, flag, fract, halo, place, poolAt, shineAt, soft, star, type Things } from './propsKit';
import { nameCurl } from './propsLight';

/** A closed smooth outline through some points. */
const blob = (pts: [number, number][], n = 40): [number, number][] => new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0)), true, 'catmullrom', 0.5).getPoints(n).slice(0, -1).map(v => [v.x, v.y]);
const deep = (c: string): THREE.Color => mix(c, '#2F6FD8', 0.35);
const skin = (c: string): { y: [THREE.Color, THREE.Color] } => ({ y: [deep(c), lighten(c, 0.12)] });
const slab = (g: Geo, pts: [number, number][], c: string, z = 0, d = 0.045): void => { g.extrude(pts, 0.012, { at: [0, 0, z - d / 2 - 0.004], s: [1.09, 1.12, 1], c: '#FFFFFF' }, 0); g.extrude(pts, d, { at: [0, 0, z], c: skin(c) }, 0.014); };
const smile = (g: Geo, x: number, y: number, z: number, r: number): void => { g.hoop(r, r * 0.26, { at: [x, y, z], rot: [0, 0, Math.PI], c: INK }, 8, 4, Math.PI); };

const apart = (build: (g: Geo) => void): Geo => { const g = new Geo(); build(g); return g; };
const curlAt = (c: string, light = '#FFFFFF'): Geo => apart(g => nameCurl(g, 1, `#${mix(c, '#2A4FC0', 0.6).getHexString()}`, light));

const FY = 0.21, FISH = blob([[0.175, 0.0], [0.13, 0.085], [0.02, 0.118], [-0.09, 0.07], [-0.145, 0.0], [-0.09, -0.075], [0.02, -0.112], [0.13, -0.08]]), TAIL = blob([[0.03, 0], [-0.04, 0.05], [-0.115, 0.1], [-0.1, 0.02], [-0.085, -0.005], [-0.105, -0.05], [-0.105, -0.1], [-0.035, -0.05]], 34);
const BIRD = blob([[0.135, 0.085], [0.085, 0.142], [0.02, 0.115], [-0.045, 0.045], [-0.135, 0.02], [-0.215, 0.05], [-0.2, -0.02], [-0.11, -0.085], [0.0, -0.115], [0.09, -0.06], [0.125, 0.02]], 46), WING = blob([[0.05, -0.01], [0.055, 0.07], [0.0, 0.16], [-0.09, 0.215], [-0.095, 0.13], [-0.075, 0.05], [-0.03, -0.02]], 34);

// ───────────────────────────── the smoke raven ─────────────────────────────

const DARK = '#4C3C86', SMOKE = '#7A64C0';
/** One wing: round feathers, long and hanging, that open towards `d`. `k` = a little bigger, for its smoke. */
const FEATHERS = [[0.35, 0.265, 0.035], [0.02, 0.265, 0.037], [-0.35, 0.235, 0.036], [-0.72, 0.19, 0.035], [-1.1, 0.145, 0.032]] as const;
const ravenWing = (g: Geo, d: 1 | -1, k: number, z: number, thick: number, c: (i: number) => { y: [THREE.Color, THREE.Color] }): void => {
  FEATHERS.forEach(([a, l, w], i) => { const X = (r: number, up = 0): V3 => [d * Math.cos(a) * r * k, Math.sin(a) * r * k + up, z + i * 0.004]; g.blade([X(0.02), X(l * 0.55, 0.02), X(l, -0.012)], t => w * k * (0.55 + 0.55 * Math.sin(Math.PI * Math.min(1, t * 0.98))) * (t > 0.93 ? 0.6 : 1), thick, { c: c(i) }, 7, [0, 0, 1]); });
};
const wisp = (g: Geo, s: number, d: 1 | -1, c: string): void => { g.extrude(band([[0, 0], [d * 0.03 * s, 0.05 * s], [-d * 0.015 * s, 0.1 * s], [d * 0.03 * s, 0.15 * s], [d * 0.06 * s, 0.135 * s], [d * 0.045 * s, 0.11 * s]], t => 0.021 * s * (1 - t * 0.75) * Math.min(1, 0.3 + t * 4), 22), 0.008, { c }, 0); };
const WISPS: readonly V3[] = [[-0.1, 0.07, -0.05], [0.09, 0.06, 0.03], [0.17, 0.12, -0.07]], CURL_UP: readonly V3[] = [[-0.09, 0.2, -0.02], [0.11, 0.17, 0.03], [0.02, 0.25, -0.05]];

export const NAMES: Things = {
  name_fish: {
    parts: [
      { at: [0, FY, 0], mat: GLOW_SKIN, build: (g, c = '#7FDDF5') => { slab(g, FISH, c); g.extrude(blob([[0.05, 0.1], [-0.02, 0.165], [-0.09, 0.15], [-0.06, 0.08]], 20), 0.02, { at: [0, 0, -0.012], c: skin(c) }, 0); } },
      { at: [-0.13, FY, 0], mat: GLOW_SKIN, build: (g, c = '#7FDDF5') => slab(g, TAIL, c, 0, 0.03) },
      { at: [0, FY, 0.03], mat: LIT, build: (g, c = '#7FDDF5') => { g.merge(curlAt(c), { at: [-0.03, 0.012, 0], s: 0.68 }); } },
      { at: [0, FY, 0.026], build: (g, c = '#7FDDF5') => { g.ball(1, { at: [0.105, 0.025, 0], s: [0.017, 0.023, 0.008], c: INK }, 10); g.ball(1, { at: [0.1, 0.034, 0.007], s: [0.006, 0.007, 0.004], c: '#FFFFFF' }, 6); dab(g, 0.112, -0.022, 0.002, 0.017, 0.011, '#FF9CC0'); smile(g, 0.147, -0.006, 0, 0.011); g.blade([[0.03, -0.045, 0.01], [-0.01, -0.085, 0.03], [-0.05, -0.105, 0.03]], t => 0.026 * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.75)), 0.006, { c: lighten(c, 0.35) }, 6, [0, 0, 1]); } },
      { at: [0, FY, -0.06], mat: HALO, build: (g, c = '#7FDDF5') => shineAt(g, [0, 0, 0], 0.36, deep(c), 0.58) },
      { at: [0.2, FY + 0.09, 0], mat: LIT, build: g => { g.ball(0.013, { at: [0, 0, 0], c: '#EAFBFF' }, 7); g.ball(0.009, { at: [0.03, 0.045, 0], c: '#EAFBFF' }, 7); } },
    ],
    move: (p, t) => {
      const y = FY + 0.022 * Math.sin(t * 1.7), a = 0.13 * Math.sin(t * 3.4), roll = 0.06 * Math.sin(t * 1.7 + 1);
      for (const i of [0, 2, 3]) { p[i].position.y = y; p[i].rotation.set(0, a, roll); }
      p[1].position.set(-0.13 * Math.cos(a), y - 0.13 * Math.sin(roll), 0.13 * Math.sin(a)); p[1].rotation.set(0, a + 0.75 * Math.sin(t * 3.4 - 1.1), roll);
      const k = fract(t * 0.35); p[5].position.y = FY + 0.05 + k * 0.17; p[5].scale.setScalar(Math.sin(Math.PI * k));
    },
  },

  name_bird: {
    parts: [
      { at: [0, FY, 0], mat: GLOW_SKIN, build: (g, c = '#FFC46B') => { g.extrude(BIRD, 0.012, { at: [0, 0, -0.026], s: [1.07, 1.1, 1], c: '#FFFFFF' }, 0); g.extrude(BIRD, 0.045, { c: { y: [mix(c, '#F0568C', 0.4), lighten(c, 0.12)] } }, 0.014); } },
      { at: [-0.02, FY + 0.025, 0.036], mat: GLOW_SKIN, build: (g, c = '#FFC46B') => { g.extrude(WING, 0.016, { c: { y: [c, lighten(c, 0.5)] } }, 0.004); } },
      { at: [0.0, FY + 0.03, -0.04], mat: GLOW_SKIN, build: (g, c = '#FFC46B') => { g.extrude(WING, 0.016, { c: { y: [mix(c, '#F0568C', 0.3), lighten(c, 0.2)] } }, 0.004); } },
      { at: [0, FY, 0.026], build: g => { g.cone(0.021, 0.055, { at: [0.15, 0.083, -0.02], rot: [0, 0, -Math.PI / 2 - 0.1], c: '#FF9A3C' }, 8); g.ball(1, { at: [0.09, 0.095, 0], s: [0.015, 0.02, 0.008], c: INK }, 10); g.ball(1, { at: [0.086, 0.103, 0.007], s: [0.0055, 0.0065, 0.004], c: '#FFFFFF' }, 6); dab(g, 0.075, 0.058, 0.002, 0.016, 0.01, '#FF8FA8'); } },
      { at: [0, FY, 0.03], mat: LIT, build: g => { g.merge(apart(e => nameCurl(e, 1, '#D8407A', '#FFF6D8')), { at: [0.035, -0.045, 0], s: 0.42 }); } },
      { at: [0, FY, -0.08], mat: HALO, build: (g, c = '#FFC46B') => shineAt(g, [0, 0, 0], 0.38, c, 0.55) },
    ],
    move: (p, t) => {
      const w = Math.sin(t * 7), y = FY + 0.02 * Math.sin(t * 2) - 0.012 * w;
      for (const i of [0, 3, 4]) p[i].position.y = y;
      p[1].position.y = y + 0.025; p[2].position.y = y + 0.03; p[1].rotation.set(0.45 + 0.75 * w, 0, 0.12); p[2].rotation.set(-0.45 - 0.75 * w, 0, -0.25);
    },
  },

  smoke_raven: {
    parts: [
      { build: (g, c = DARK, o) => {
        const hi = lighten(c, 0.2);
        if (flag(o, 'asleep')) { // a ball of soot with its beak under its wing
          g.ball(1, { at: [0, 0.155, 0], s: [0.185, 0.155, 0.16], c: { y: [shade(c, 0.05), hi] } }, 24); g.ball(1, { at: [0.055, 0.225, 0.055], s: [0.115, 0.1, 0.105], c: { y: [c, lighten(c, 0.28)] } }, 20);
          eyes(g, 0.222, 0.158, 0.04, 0.02, true); g.merge(apart(e => { for (const [x, h, r] of [[-0.03, 0.05, 0.4], [0, 0.065, 0], [0.03, 0.05, -0.4]] as const) e.blade([[x * 0.5, 0, 0], [x, h * 0.6, 0], [x * 1.9, h, 0]], t => 0.016 * (1 - t * 0.8), 0.008, { c: hi, rot: [0, 0, r * 0.1] }, 5, [0, 0, 1]); }), { at: [0.055, 0.315, 0.04] });
          g.blade([[-0.15, 0.2, 0.06], [-0.06, 0.13, 0.155], [0.05, 0.13, 0.175], [0.15, 0.165, 0.12]], t => 0.066 * Math.sin(Math.PI * Math.min(1, 0.25 + t * 0.7)), 0.014, { c: soft(SMOKE, 0.12, 0.12) }, 12, [0, 0, 1]); g.cone(0.026, 0.05, { at: [0.062, 0.185, 0.166], rot: [2.5, 0, 0], c: '#B7A6EC' }, 8);
          for (const [x, a] of [[-0.17, 0.5], [-0.19, 0.1]] as const) g.blade([[x, 0.09, -0.02], [x - 0.07, 0.07 + a * 0.05, -0.02], [x - 0.13, 0.06 + a * 0.14, -0.02]], t => 0.028 * (1 - t * 0.7), 0.01, { c: SMOKE }, 6, [0, 0, 1]);
          return;
        }
        g.ball(1, { at: [0, 0.235, 0], s: [0.125, 0.135, 0.11], c: { y: [lighten(SMOKE, 0.1), c] } }, 18); g.ball(1, { at: [0, 0.32, 0.03], s: [0.118, 0.105, 0.105], c: { y: [c, hi] } }, 18);
        for (const [x, h] of [[-0.04, 0.05], [0, 0.07], [0.04, 0.05]] as const) g.blade([[x * 0.5, 0.41, 0.02], [x, 0.41 + h * 0.6, 0.02], [x * 1.9, 0.41 + h, 0.02]], t => 0.018 * (1 - t * 0.8), 0.009, { c: hi }, 5, [0, 0, 1]);
        for (const d of [-1, 1]) { g.ball(1, { at: [d * 0.047, 0.33, 0.115], s: [0.034, 0.039, 0.02], c: '#F4EEFF', glow: 0.7 }, 14); g.ball(1, { at: [d * 0.042, 0.326, 0.132], s: [0.017, 0.022, 0.009], c: '#33265E' }, 10); g.ball(1, { at: [d * 0.042 - 0.006, 0.335, 0.14], s: [0.006, 0.007, 0.004], c: '#FFFFFF' }, 6); dab(g, d * 0.082, 0.288, 0.123, 0.016, 0.01, '#C78BD8'); }
        g.cone(0.036, 0.095, { at: [0, 0.281, 0.158], rot: [2.15, 0, 0], s: [1, 1, 0.8], c: { y: ['#8E7AD0', '#CDBEF6'] } }, 9);
      } },
      ...([-1, 1] as const).map(d => ({ at: [d * 0.09, 0.265, -0.02] as V3, build: (g: Geo, c = DARK, o?: Record<string, string | number | boolean>) => { if (!flag(o, 'asleep')) { ravenWing(g, d, 1, 0, 0.012, i => (i % 2 ? { y: [mix(SMOKE, c, 0.5), lighten(c, 0.12)] } : { y: [lighten(SMOKE, 0.04), mix(SMOKE, c, 0.4)] })); g.ball(1, { at: [d * 0.05, 0.01, 0.012], rot: [0, 0, d * 0.3], s: [0.085, 0.05, 0.026], c: { y: [c, lighten(c, 0.2)] } }, 14); } } })),
      // the smoke it is made of
      { mat: VEIL, build: (g, _c, o) => {
        if (flag(o, 'asleep')) { for (const [x, y, r] of [[-0.14, 0.07, 0.1], [0.13, 0.075, 0.11], [0, 0.085, 0.13], [-0.04, 0.27, 0.07]] as const) g.ball(1, { at: [x, y, -0.04], s: [r, r * 0.62, 0.05], c: '#A794E4' }, 14); return; }
        g.extrude(band([[0, 0.2], [0.05, 0.11], [-0.04, 0.05], [0.03, 0.01], [0.09, 0.025]], t => 0.07 * (1 - t) + 0.008, 24), 0.01, { at: [0, 0, -0.03], c: '#8E7AD6' }, 0); g.extrude(band([[-0.03, 0.18], [-0.08, 0.1], [-0.03, 0.045], [-0.1, 0.02]], t => 0.045 * (1 - t) + 0.006, 20), 0.01, { at: [0, 0, 0.01], c: '#B09EEC' }, 0); place(g, { at: [0, 0.258, -0.05] }, w => { for (const d of [-1, 1] as const) place(w, { at: [d * 0.09, 0, 0] }, q => ravenWing(q, d, 1.17, 0, 0.004, () => ({ y: [lighten('#9C88E0', 0), lighten('#9C88E0', 0)] }))); });
      } },
      ...WISPS.map((at, i) => ({ at, mat: VEIL, build: (g: Geo) => wisp(g, 1.05 - i * 0.15, i % 2 ? 1 : -1, i ? '#B9A8F0' : '#9A86DC') })),
    ],
    move: (p, t, o) => {
      const zz = flag(o, 'asleep'), f = Math.sin(t * 2.6), b = 1 + 0.025 * Math.sin(t * 1.4);
      p[0].scale.set(1, zz ? b : 1, 1); p[0].position.y = zz ? 0 : -0.012 * f; p[3].position.y = p[0].position.y; p[3].scale.x = 1 + 0.06 * Math.sin(t * 1.3);
      p[1].rotation.z = -0.12 - 0.34 * f; p[2].rotation.z = 0.12 + 0.34 * f; p[1].position.y = p[2].position.y = 0.265 + p[0].position.y;
      (zz ? CURL_UP : WISPS).forEach((at, i) => { const k = fract(t * (zz ? 0.13 : 0.22) + i * 0.36), m = p[4 + i]; m.position.set(at[0] + (at[0] < 0 ? -0.09 : 0.09) * k, at[1] + k * 0.13, at[2]); m.scale.setScalar(Math.max(0.001, Math.sin(Math.PI * k))); });
    },
  },

  gold_drop: { // a drop of honey left by a star that went by
    parts: [
      { build: g => {
        // one single bead: dark where it touches the ground, gold where the light goes through
        g.turned([[0.074, 0.001], [0.078, 0.009], [0.069, 0.018], [0.057, 0.036], [0.034, 0.056], [0, 0.063]], { s: [1, 1, 0.88], c: { fn: (q, n) => mix('#D97A0C', '#FFB732', Math.min(1, q.y / 0.05) * 0.75 + 0.25 * Math.max(0, n.z)) }, glow: 0.35 }, 24, 3);
        g.ball(1, { at: [-0.021, 0.055, 0.026], rot: [0.5, 0, 0.5], s: [0.014, 0.008, 0.007], c: '#FFF6D0', glow: 0.8 }, 7);
        for (const [a, r, s] of [[0.35, 0.122, 0.022], [1.75, 0.105, 0.016], [2.75, 0.125, 0.02], [4.05, 0.115, 0.018], [5.3, 0.12, 0.023]] as const) star(g, s, 0.01, { at: [Math.cos(a) * r, 0.008, Math.sin(a) * r * 0.85], rot: [-Math.PI / 2, 0, a], c: '#F59A18', glow: 0.35 });
      } },
      { mat: HALO, build: g => poolAt(g, [0, 0.004, 0], 0.2, '#FF8A1E', 0.4, 0.85) }, halo([0, 0.04, -0.03], 0.16, '#FF8A1E', 0.36),
    ],
    move: (p, t) => { const k = 1 + 0.12 * Math.sin(t * 1.8); p[1].scale.set(k, 1, k); p[2].scale.setScalar(k); },
  },
};
