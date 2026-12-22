/** Things of the family's house: windows, books, the guitar, the roof, the bed of somebody with a cold. */
import * as THREE from 'three';
import { roundRect, type Geo, type V3 } from '../../kit/geo';
import { TAU, hash01, lerp, smoothstep } from '../../kit/math';
import { lighten, mix, shade } from '../../kit/palette';
import { INK, PAPER, WHITE, crescent, type PropState } from '../paperKit';
import { LIT } from './kit';
import { CREAM, DARK_WOOD, GOLD, dab, flag, flat, flower, halo, heart, line, place, scribble, sheet, soft, star, steam, steamMove, stick, word, type Things } from './propsKit';
import { openBook } from './propsWorkshop';

/** An arch with a flat foot, for doors and windows. */
const archway = (w: number, h: number, round = 1): THREE.Shape => { const s = new THREE.Shape(), r = w / 2, k = r * round; s.moveTo(-r, 0); s.lineTo(-r, h - k); s.bezierCurveTo(-r, h - k * 0.45, -r * 0.55, h, 0, h); s.bezierCurveTo(r * 0.55, h, r, h - k * 0.45, r, h - k); s.lineTo(r, 0); s.closePath(); return s; };

// ───────────────────────────── the window of the bedroom ─────────────────────────────

const WX = 0.34, W0 = 0.27, W1 = 0.83;
const SKIES: Record<string, [string, string, string]> = { night: ['#8A86E4', '#4A4FB0', '#2C2F7E'], dawn: ['#FFE3A8', '#FFAE9C', '#9C94E8'], day: ['#EAF9FF', '#A9DFF9', '#6FC0F2'] };
function view(g: Geo, o?: PropState): void {
  const time = word(o, 'time', 'night'), S = SKIES[time] ?? SKIES.night, night = time === 'night', y = (v: number): number => lerp(W0, W1, v);
  sheet(g, 6, 12, (u, v) => [lerp(-WX, WX, u), y(v), 0], (_u, v) => (v < 0.45 ? mix(S[0], S[1], v / 0.45) : mix(S[1], S[2], (v - 0.45) / 0.55)));
  if (flag(o, 'dark')) return;
  if (night) {
    for (let i = 0; i < 13; i++) dab(g, (hash01(i * 3.7) - 0.5) * 0.62, y(0.34 + hash01(i * 7.3) * 0.6), 0.006, 0.006 + hash01(i * 2.1) * 0.006, 0.006 + hash01(i * 2.1) * 0.006, '#FFF3C4', 0, 0, 7);
    dab(g, 0.19, y(0.73), 0.008, 0.074, 0.074, '#FFF0BE', 0, 0, 24); for (const [x, v, r] of [[0.17, 0.77, 0.017], [0.215, 0.7, 0.022], [0.175, 0.66, 0.011]] as const) dab(g, x, y(v), 0.012, r, r * 0.9, '#F2D793', 0, 0, 10);
  }
  if (time === 'dawn') { dab(g, 0.06, y(0.26), 0.006, 0.135, 0.135, '#FFE9B0', 0, 0, 24); dab(g, 0.06, y(0.26), 0.009, 0.095, 0.095, '#FFC04A', 0, 0, 24); for (const [x, v, w] of [[-0.17, 0.62, 0.11], [0.2, 0.72, 0.09], [-0.05, 0.84, 0.07]] as const) dab(g, x, y(v), 0.008, w, 0.016, '#FFD9CE', 0, 0, 16); }
  if (time === 'day') { dab(g, 0.2, y(0.76), 0.006, 0.066, 0.066, '#FFD75E', 0, 0, 22); for (const [x, v, r] of [[-0.18, 0.66, 0.06], [-0.11, 0.7, 0.07], [-0.04, 0.655, 0.052]] as const) dab(g, x, y(v), 0.008, r, r * 0.72, '#FFFFFF', 0, 0, 14); }
  const hill = (f: (u: number) => number, z: number, c: string): void => flat(g, [[-WX, W0], ...Array.from({ length: 21 }, (_, i) => [lerp(-WX, WX, i / 20), W0 + f(i / 20)] as [number, number]), [WX, W0]], z, c);
  hill(u => 0.11 + 0.035 * Math.sin(u * 5 + 0.4), 0.014, night ? '#5B66BC' : time === 'dawn' ? '#B7A2E0' : '#8FD69A'); hill(u => 0.055 + 0.03 * Math.sin(u * 6.4 + 3), 0.02, night ? '#3F4A9C' : time === 'dawn' ? '#8E86CC' : '#5FBF7E');
}
/** A curtain gathered at its waist. */
const curtain = (g: Geo, d: 1 | -1, c: string): void => sheet(g, 20, 9, (u, v) => { const w = 0.1 + 0.13 * Math.pow(Math.abs(v - 0.36) / 0.64, 1.15) * (v > 0.36 ? 1 : 0.62), edge = 0.445 + 0.02 * (1 - v), x = d * (edge - u * w * 1.02); return [x, lerp(0.2, 0.875, v), 0.085 + 0.016 * Math.sin(u * 21 + 0.5) * (0.5 + 0.5 * Math.abs(v - 0.36) / 0.4)]; }, (u, v) => mix(shade(c, 0.12), lighten(c, 0.26), 0.5 + 0.5 * Math.sin(u * 21 + 0.5) * 0.8 + (v - 0.5) * 0.2));

// ───────────────────────────── the bed ─────────────────────────────

/** Its headboard goes to the back, a little to the left. */
const BED_TURN = 0.42;
/** The quilt over somebody's legs: a round hill of cloth with sewn squares. */
function quilt(g: Geo, c: string): void {
  const cu = 7, cv = 5, tones = [lighten(c, 0.05), lighten(c, 0.38), shade(c, 0.1), lighten(c, 0.62)];
  const at = (u: number, v: number): V3 => {
    const s = u * 2 - 1, a = Math.abs(s), over = smoothstep(0.55, 0.78, a), x = Math.sign(s) * (Math.min(a, 0.7) / 0.7 * 0.31 + 0.07 * over), hill = 0.1 * (1 - Math.min(1, a / 0.66) ** 2) * (0.5 + 0.5 * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.12)));
    const puff = 0.024 * Math.pow(Math.abs(Math.sin(u * cu * Math.PI) * Math.sin(v * cv * Math.PI)), 0.8);
    return [x + Math.sign(s) * puff * over, Math.max(0.07, 0.37 + hill - 0.3 * Math.max(0, a - 0.66) / 0.34 * 0.95 - 0.16 * smoothstep(0.12, 0, v) * (1 - over)) + puff * (1 - over), lerp(0.545, -0.13, Math.max(0, v - 0.03) / 0.97) + puff * 0.2];
  };
  // each square is its own piece of cloth, darker where it is sewn
  for (let i = 0; i < cu; i++) for (let j = 0; j < cv; j++) { const tone = tones[(i + j * 2) % 4]; sheet(g, 4, 4, (u, v) => at((i + u) / cu, (j + v) / cv), (u, v) => (u < 0.1 || u > 0.9 || v < 0.1 || v > 0.9 ? shade(tone, 0.2) : tone)); }
}

// ───────────────────────────── the roof ─────────────────────────────

/** How high the wall under the tiles is, and where its window sits. */
const UP = 0.42, WINDOW = [0.06, 0.335] as const;
/** Four rows of clay tiles, the ridge, the chimney and the foot of the weathercock. */
function roof(g: Geo, c: string): void {
  g.box(2.0, 0.045, 0.62, { at: [0, 0.115, 0.03], c: soft(DARK_WOOD) }, 0.012);
  const N = 14, rows = 4, slope = Math.atan2(0.3, 0.46), L = 0.165, W = 1.98 / N;
  g.extrude([[0.33, 0.12], [-0.17, 0.12], [-0.13, 0.42]], 1.94, { rot: [0, -Math.PI / 2, 0], c: shade(c, 0.32) }, 0);
  for (let r = 0; r < rows; r++) for (let i = 0; i < N; i++) { const k = (r + 0.35) / rows, z = lerp(0.36, -0.12, k), y = lerp(0.135, 0.435, k), tone = [lighten(c, 0.05), shade(c, 0.08), lighten(c, 0.2), mix(c, '#F6B25E', 0.35)][Math.floor(hash01(r * 17 + i * 3.1) * 4)], q = new THREE.Quaternion().setFromEuler(new THREE.Euler(slope - Math.PI / 2 + 0.06, 0, 0)); g.add(new THREE.CylinderGeometry(W * 0.44, W * 0.53, L, 7, 1, false, -Math.PI / 2, Math.PI), { at: [-0.99 + W * (i + 0.5), y, z], q, c: { y: [shade(tone, 0.1), lighten(tone, 0.12)] } }); }
  for (let i = 0; i < 10; i++) g.cyl(0.05, 0.058, 0.215, { at: [-0.9 + i * 0.2, 0.448, -0.14], rot: [0, 0, Math.PI / 2 + 0.03], c: i % 2 ? lighten(c, 0.24) : mix(c, '#F6B25E', 0.3) }, 9);
  // the chimney
  g.box(0.2, 0.36, 0.18, { at: [0.6, 0.5, -0.1], c: { y: ['#C9A2D8', '#EBD0F0'] } }, 0.014); for (const [x, y] of [[-0.05, 0.6], [0.045, 0.53], [-0.03, 0.47]] as const) g.box(0.075, 0.035, 0.01, { at: [0.6 + x, y, -0.008], c: '#D9849A' }, 0.004); g.box(0.26, 0.05, 0.24, { at: [0.6, 0.69, -0.1], c: soft('#FFE9D0') }, 0.014); g.cyl(0.055, 0.062, 0.07, { at: [0.6, 0.745, -0.1], c: soft(c) }, 14);
  g.cyl(0.011, 0.013, 0.22, { at: [-0.5, 0.55, -0.13], c: '#5E4A9A' }, 7); g.ball(0.032, { at: [-0.5, 0.5, -0.13], c: GOLD }, 10);
}

export const HOME: Things = {
  sea_window: {
    parts: [
      { build: g => {
        // a bit of white wall, blue in the night
        const wall: [number, number][] = [[-0.42, 0.13], [0.43, 0.13], [0.46, 0.5], [0.43, 0.82], [0.3, 1.0], [0.05, 1.06], [-0.22, 1.02], [-0.4, 0.86], [-0.46, 0.5]], rounded = new THREE.CatmullRomCurve3(wall.map(q => new THREE.Vector3(q[0], q[1], 0)), true, 'catmullrom', 0.5).getPoints(48).slice(0, -1).map(v => [v.x, Math.max(0.1, v.y)] as [number, number]);
        g.extrude(rounded, 0.03, { at: [0, 0, -0.035], s: [1.045, 1.015, 1], c: WHITE }, 0); g.extrude(rounded, 0.05, { at: [0, 0, -0.015], c: { y: ['#8E90D8', '#C6C2F2'] } }, 0.012);
        for (const [x, y, r] of [[0.31, 0.86, -0.1], [0.34, 0.3, 0.1], [0.23, 0.24, 0], [-0.1, 0.99, 0]] as const) g.box(0.1, 0.045, 0.01, { at: [x, y, 0.012], rot: [0, 0, r], c: '#A9A6E4' }, 0.004);
        g.extrude(archway(0.54, 0.62), 0.05, { at: [0.02, 0.32, 0.012], c: { y: ['#2F8FB8', '#5FC9D8'] } }, 0.014, 10);
        g.box(0.66, 0.055, 0.17, { at: [0.02, 0.325, 0.07], c: { y: ['#C98A5C', '#FFDCA8'] } }, 0.014);
      } },
      { mat: PAPER, build: g => {
        place(g, { at: [0.02, 0.36, 0.04] }, s => { s.add(new THREE.ShapeGeometry(archway(0.44, 0.53), 10), { c: { y: ['#F98A3C', '#FFC65E'] }, glow: 0.3 }); dab(s, 0, 0.19, 0.003, 0.19, 0.2, '#FFCB62', 0, 0.3, 26); dab(s, 0.0, 0.18, 0.006, 0.12, 0.14, '#FFE28C', 0, 0.3, 24); });
        // the oil lamp on the sill
        place(g, { at: [0.02, 0.352, 0.1] }, s => { s.turned([[0.06, 0], [0.064, 0.012], [0.03, 0.03], [0.058, 0.06], [0.05, 0.09], [0.028, 0.1]], { c: { y: ['#D9543E', '#FF9A6A'] } }, 16, 2); s.turned([[0.03, 0.1], [0.056, 0.15], [0.046, 0.21], [0.026, 0.26]], { c: { y: ['#FFE89A', '#FFFDF0'] } }, 16, 3); s.turned([[0, 0.115], [0.022, 0.14], [0.017, 0.175], [0, 0.215]], { at: [0, 0, 0.045], c: { y: ['#FF8A1E', '#FFC23C'] } }, 10, 2); s.ring(0.032, 0.009, { at: [0, 0.1, 0], c: '#C9563E' }, 16, 5); });
      } },
      { build: g => {
        for (const [a, b, z] of [[0.022, 0.5, 0.052], [0.44, 0.022, 0.054]] as const) g.box(a, b, 0.018, { at: [0.02, a < b ? 0.61 : 0.67, z], c: '#3FA6C6' }, 0.004);
        // the climbing plant
        g.taper([[-0.36, 0.12, 0.03], [-0.37, 0.4, 0.035], [-0.31, 0.66, 0.05], [-0.22, 0.88, 0.05], [0.02, 0.985, 0.055], [0.2, 0.97, 0.05]], t => 0.018 * (1 - t * 0.6), { c: '#7A5A9A' }, 18, 6);
        for (let i = 0; i < 19; i++) { const t = i / 18, x = t < 0.55 ? lerp(-0.37, -0.27, t / 0.55) : lerp(-0.27, 0.24, (t - 0.55) / 0.45), y = t < 0.55 ? lerp(0.16, 0.8, t / 0.55) : 0.8 + 0.18 * Math.sin(((t - 0.55) / 0.45) * 1.9); g.ball(1, { at: [x + (i % 2 ? 0.045 : -0.045), y + 0.02 * Math.sin(i * 2), 0.06], rot: [0, 0, i % 2 ? 0.6 : -0.6], s: [0.045, 0.028, 0.014], c: i % 3 ? '#5FBFA0' : '#86D8A8' }, 6); }
        for (const [x, y, r, k] of [[-0.36, 0.44, 0.05, '#FF7FB0'], [-0.27, 0.77, 0.058, '#F565A0'], [-0.4, 0.63, 0.042, '#FF9CC4'], [-0.06, 0.985, 0.052, '#FF7FB0'], [0.14, 1.0, 0.042, '#FF9CC4'], [-0.36, 0.25, 0.038, '#F565A0']] as const) for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + x * 9; g.ball(1, { at: [x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, 0.08], rot: [0, 0, a], s: [r * 0.58, r * 0.42, 0.012], c: k }, 5); }
      } },
      ...([[0.1, 0.17, '#5FA8E8', 0.0], [0.17, 0.11, '#3F7FD0', 0.09]] as const).map(([z, h, c, off]) => ({ at: [0, 0, z] as V3, mat: PAPER, build: (g: Geo) => { const f = (x: number): number => { const u = (x + off) / 0.21, k = u - Math.floor(u); return h - 0.05 * Math.sin(k * Math.PI); }; for (const e of [0.014, 0]) g.extrude([[-0.52 - e, 0], ...Array.from({ length: 41 }, (_, i) => { const x = -0.52 + i * 0.026; return [x, f(x) + e] as [number, number]; }), [0.52 + e, 0]], 0.012, { at: [0, 0, e ? -0.008 : 0.002], c: e ? WHITE : { y: [shade(c, 0.1), lighten(c, 0.35)] } }, 0); } })),
      halo([0.02, 0.62, 0.075], 0.42, '#FFB04A', 0.42), halo([0.02, 0.6, -0.06], 0.72, '#FFB04A', 0.4),
    ],
    move: (p, t) => { p[3].position.x = 0.03 * Math.sin(t * 1.1); p[4].position.x = -0.035 * Math.sin(t * 1.1 + 0.7); p[5].scale.setScalar(1 + 0.05 * Math.sin(t * 2.7)); },
  },

  bedroom_window: {
    parts: [
      { mat: LIT, build: (g, _c, o) => view(g, o) },
      { build: (g, _c, o) => { // the frame, on its piece of wall
        const night = word(o, 'time', 'night') === 'night', wall = night ? '#B9A8EC' : '#FFD9C0', trim = night ? '#F0E8FF' : '#FFFBF0';
        g.box(1.0, 0.2, 0.06, { at: [0, 0.1, 0.0], c: { y: [shade(wall, 0.14), wall] } }, 0.012); g.box(1.02, 0.045, 0.08, { at: [0, 0.024, 0.004], c: trim }, 0.012); for (let i = 0; i < 5; i++) heart(g, 0.05, 0.008, { at: [-0.36 + i * 0.18, 0.115, 0.034], c: lighten(wall, 0.4) });
        g.box(0.86, 0.05, 0.17, { at: [0, 0.23, 0.045], c: { y: [shade(trim, 0.12), trim] } }, 0.014);
        for (const s of [-1, 1]) g.box(0.06, 0.62, 0.05, { at: [s * (WX + 0.022), 0.55, 0.02], c: soft(trim, 0.08, 0.1) }, 0.014); g.box(2 * WX + 0.1, 0.06, 0.05, { at: [0, W1 + 0.022, 0.02], c: soft(trim, 0.08, 0.1) }, 0.014);
        g.box(0.026, W1 - W0, 0.022, { at: [0, (W0 + W1) / 2, 0.036], c: trim }, 0.006); g.box(2 * WX, 0.026, 0.022, { at: [0, W0 + 0.31, 0.036], c: trim }, 0.006);
        g.cyl(0.017, 0.017, 1.0, { at: [0, 0.895, 0.09], rot: [0, 0, Math.PI / 2], c: soft(GOLD) }, 10); for (const s of [-1, 1]) star(g, 0.044, 0.03, { at: [s * 0.51, 0.895, 0.09], c: soft(GOLD) });
        for (const s of [-1, 1]) g.box(0.115, 0.03, 0.05, { at: [s * 0.41, 0.443, 0.09], rot: [0, 0, s * 0.12], c: '#FFE07A' }, 0.01);
      } },
      { mat: PAPER, build: (g, c = '#FF9DB8') => { curtain(g, -1, c); curtain(g, 1, c); } },
      { mat: PAPER, build: (g, _c, o) => { // a big grey cloud leans on the glass from outside
        if (!flag(o, 'dark')) return;
        ([[-0.25, 0.75, 0.13], [-0.04, 0.77, 0.14], [0.2, 0.75, 0.14], [-0.14, 0.64, 0.15], [0.1, 0.63, 0.16], [0.28, 0.6, 0.12], [-0.27, 0.54, 0.13], [-0.03, 0.51, 0.16], [0.21, 0.48, 0.14], [-0.17, 0.4, 0.14], [0.08, 0.38, 0.13], [0.27, 0.36, 0.1], [-0.29, 0.35, 0.09]] as const).forEach(([x, y, r], i) => {
          const pg = new THREE.CircleGeometry(r, 26), P = pg.getAttribute('position') as THREE.BufferAttribute;
          for (let k = 0; k < P.count; k++) P.setXY(k, Math.max(-WX - 0.01, Math.min(WX + 0.01, P.getX(k) + x)), Math.max(W0, Math.min(W1 + 0.01, P.getY(k) + y)));
          g.add(pg, { at: [0, 0, 0.0225 - (12 - i) * 0.0012], c: { fn: q => mix('#6F6A94', '#CFCBE0', smoothstep(y - r * 0.9, y + r, q.y)) } });
        });
      } },
      { at: [-0.17, 0.68, 0.034], mat: LIT, build: (g, _c, o) => { if (flag(o, 'star') && !flag(o, 'dark')) { star(g, 0.062, 0.02, { c: { y: ['#FFC23C', '#FFF2A8'] } }); star(g, 0.03, 0.006, { at: [0, 0, 0.013], c: '#FFFFFF' }); } } },
      halo([-0.17, 0.68, 0.05], 0.2, '#FFE08A', 0.6, o => flag(o, 'star') && !flag(o, 'dark')),
    ],
    move: (p, t) => { p[4].scale.setScalar(1 + 0.12 * Math.sin(t * 2.6)); p[4].rotation.z = 0.12 * Math.sin(t * 1.1); p[5].scale.setScalar(1 + 0.16 * Math.sin(t * 2.6)); p[2].scale.z = 1 + 0.12 * Math.sin(t * 1.3); p[3].position.x = 0.008 * Math.sin(t * 0.8); },
  },

  study_book: (g, c = '#F0705E') => {
    place(g, { at: [0, 0.012, 0.09], rot: [-0.34, 0, 0] }, s => openBook(s, 0.235, 0.33, c, CREAM, p => {
      p.extrude(roundRect(0.185, 0.155, 0.02), 0.004, { at: [0, 0.225, 0], c: { y: ['#FFF0C0', '#8FD4F6'] } }, 0, 4); dab(p, 0.05, 0.268, 0.004, 0.019, 0.019, '#FFC23C'); p.extrude([[-0.09, 0.15], [-0.045, 0.24], [0.0, 0.178], [0.03, 0.215], [0.09, 0.15]], 0.004, { at: [0, 0, 0.004], c: '#8E7AD8' }, 0); p.extrude([[-0.062, 0.206], [-0.045, 0.24], [-0.026, 0.213], [-0.043, 0.218]], 0.004, { at: [0, 0, 0.008], c: '#FFFFFF' }, 0); p.extrude([[-0.09, 0.15], [-0.03, 0.177], [0.03, 0.166], [0.09, 0.184], [0.09, 0.15]], 0.004, { at: [0, 0, 0.009], c: '#6FCB82' }, 0);
      for (const [y, w] of [[0.115, 0.18], [0.075, 0.16], [0.035, 0.12]] as const) p.box(w, 0.015, 0.004, { at: [-0.09 + w / 2, y, 0], c: '#8C80B8' }, 0);
    }, p => {
      p.box(0.12, 0.024, 0.004, { at: [-0.03, 0.29, 0], c: '#F0567E' }, 0); for (const [y, w] of [[0.245, 0.18], [0.21, 0.17], [0.175, 0.18], [0.14, 0.11]] as const) p.box(w, 0.015, 0.004, { at: [-0.09 + w / 2, y, 0], c: '#8C80B8' }, 0);
      flower(p, 0.045, 0.065, 0.004, 0.042, '#FF9A6A', '#FFD25E', 6); line(p, [[0.045, 0.03], [0.04, 0.005]], 0.008, 0.002, '#4DB47A', 0, 2); for (const [y, w] of [[0.085, 0.07], [0.05, 0.06]] as const) p.box(w, 0.015, 0.004, { at: [-0.09 + w / 2, y, 0], c: '#8C80B8' }, 0);
    }));
    for (const s of [-1, 1]) g.box(0.05, 0.03, 0.12, { at: [s * 0.13, 0.015, 0.02], c: DARK_WOOD }, 0.01);
  },

  sums: g => {
    place(g, { at: [-0.02, 0.012, 0.08], rot: [-0.3, 0, 0.04] }, s => {
      s.extrude(roundRect(0.39, 0.4, 0.03), 0.03, { at: [0, 0.2, -0.01], c: soft('#5B8FE0') }, 0.008, 4); s.extrude(roundRect(0.36, 0.365, 0.02), 0.012, { at: [0.004, 0.19, 0.01], c: '#FFFDF4' }, 0, 4);
      for (let i = 1; i < 9; i++) { s.box(0.004, 0.36, 0.003, { at: [-0.176 + i * 0.04, 0.19, 0.0165], c: '#CFE2F8' }, 0); s.box(0.356, 0.004, 0.003, { at: [0.004, 0.012 + i * 0.04, 0.0165], c: '#CFE2F8' }, 0); }
      for (let i = 0; i < 8; i++) s.hoop(0.017, 0.006, { at: [-0.154 + i * 0.044, 0.392, 0.006], rot: [0, 1.1, 0], c: '#D6DDF6' }, 12, 5);
      const z = 0.026, R = 0.0165;
      s.tube([[-0.155, 0.265, z], [-0.115, 0.29, z], [-0.075, 0.262, z], [-0.09, 0.222, z], [-0.118, 0.212, z]], R, { c: '#E8457E' }, 14, 7); s.tube([[-0.118, 0.212, z], [-0.075, 0.195, z], [-0.066, 0.15, z], [-0.108, 0.118, z], [-0.16, 0.142, z]], R, { c: '#E8457E' }, 14, 7); for (const q of [[-0.155, 0.265, z], [-0.16, 0.142, z], [-0.118, 0.212, z]] as V3[]) s.ball(R, { at: q, c: '#E8457E' }, 7);
      for (const a of [0.785, -0.785]) s.capsule(0.013, 0.07, { at: [0.002, 0.2, z], rot: [0, 0, a], c: '#5E4FA8' }, 7);
      stick(s, [0.07, 0.284, z], [0.165, 0.284, z], R, '#2F9FB8', 0, 7); stick(s, [0.165, 0.284, z], [0.105, 0.125, z], R, '#2F9FB8', 0, 7); for (const q of [[0.07, 0.284, z], [0.165, 0.284, z], [0.105, 0.125, z]] as V3[]) s.ball(R, { at: q, c: '#2F9FB8' }, 7);
      scribble(s, -0.13, 0.12, 0.062, 0.019, 0.012, '#B9AEDC', 0.007, 0.045);
    });
    place(g, { at: [0.215, 0.012, 0.13], rot: [-0.25, 0, -0.2] }, s => { s.cyl(0.02, 0.02, 0.24, { at: [0, 0.17, 0], c: '#FFC23C' }, 7); s.cone(0.02, 0.045, { at: [0, 0.028, 0], rot: [Math.PI, 0, 0], c: '#FFE6C4' }, 7); s.cone(0.008, 0.018, { at: [0, 0.013, 0], rot: [Math.PI, 0, 0], c: INK }, 6); s.cyl(0.021, 0.021, 0.02, { at: [0, 0.295, 0], c: '#D6DDF6' }, 8); s.ball(0.022, { at: [0, 0.315, 0], c: '#FF8FA8' }, 7); });
  },

  guitar: (g, c = '#E99A4A') => {
    const half: [number, number][] = [[0.0, 0.012], [0.1, 0.02], [0.178, 0.085], [0.186, 0.18], [0.135, 0.265], [0.112, 0.31], [0.135, 0.375], [0.12, 0.445], [0.06, 0.482], [0, 0.485]], out = [...new THREE.SplineCurve(half.map(q => new THREE.Vector2(q[0], q[1]))).getPoints(26)].map(v => [v.x, v.y] as [number, number]), body = (k: number): [number, number][] => { const f = ([x, y]: [number, number]): [number, number] => [x * k, 0.24 + (y - 0.24) * k]; return [...out.map(f), ...out.slice(1, -1).reverse().map(([x, y]) => f([-x, y]))]; };
    for (const s of [-1, 1]) { g.taper([[s * 0.05, 0.2, -0.1], [s * 0.12, 0.09, -0.08], [s * 0.15, 0.014, 0.05]], () => 0.014, { c: '#6E5CB8' }, 6, 6); g.ball(1, { at: [s * 0.13, 0.045, 0.06], s: [0.03, 0.022, 0.035], c: '#8E7AD8' }, 7); } g.taper([[0, 0.24, -0.09], [0, 0.1, -0.16], [0, 0.014, -0.2]], () => 0.014, { c: '#6E5CB8' }, 5, 6);
    place(g, { at: [0, 0.05, 0.03], rot: [-0.16, 0, 0.09] }, s => {
      s.extrude(body(1), 0.1, { at: [0, 0, -0.03], c: { y: ['#B4623A', '#D98A4E'] } }, 0.014); s.extrude(body(0.965), 0.01, { at: [0, 0, 0.022], c: '#FFF0D0' }, 0); s.extrude(body(0.92), 0.008, { at: [0, 0, 0.028], c: { y: [c, '#FFD489'] } }, 0);
      // roses round the hole
      dab(s, 0, 0.305, 0.034, 0.075, 0.075, '#FFF3DC', 0, 0, 26); dab(s, 0, 0.305, 0.037, 0.048, 0.048, '#6B3F4E', 0, 0, 22); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.39, x = Math.cos(a) * 0.063, y = 0.305 + Math.sin(a) * 0.063; if (i % 2) dab(s, x, y, 0.039, 0.017, 0.009, '#4DB47A', a + 1.57, 0, 8); else { dab(s, x, y, 0.04, 0.019, 0.019, '#F0467E', 0, 0, 10); dab(s, x + 0.003, y + 0.003, 0.043, 0.01, 0.01, '#FF9CC0', 0, 0, 8); } }
      flower(s, -0.105, 0.115, 0.036, 0.034, '#F0467E', '#FFD25E', 5); dab(s, -0.066, 0.094, 0.035, 0.024, 0.01, '#4DB47A', 0.5, 0, 8); dab(s, -0.135, 0.075, 0.035, 0.022, 0.01, '#4DB47A', 1.1, 0, 8);
      s.box(0.12, 0.024, 0.022, { at: [0, 0.135, 0.04], c: '#7A4438' }, 0.006); s.box(0.056, 0.31, 0.03, { at: [0, 0.525, 0.036], c: { y: ['#7A4438', '#94583F'] } }, 0.008); for (let i = 0; i < 5; i++) s.box(0.054, 0.006, 0.004, { at: [0, 0.43 + i * 0.052, 0.053], c: '#FFE9BC' }, 0);
      s.extrude([[-0.034, 0.66], [0.034, 0.66], [0.052, 0.785], [0.02, 0.8], [0, 0.785], [-0.02, 0.8], [-0.052, 0.785]], 0.03, { at: [0, 0, 0.022], rot: [0, 0, 0], c: soft('#C0704A') }, 0.006); for (const d of [-1, 1]) for (let i = 0; i < 3; i++) s.ball(0.013, { at: [d * (0.052 + i * 0.004), 0.69 + i * 0.036, 0.022], s: [1.3, 0.9, 1], c: GOLD }, 7);
      for (const x of [-0.0165, -0.0055, 0.0055, 0.0165]) stick(s, [x, 0.135, 0.054], [x, 0.69, 0.057], 0.0024, '#FFFFFF', 0, 4);
    });
  },

  roof_edge: {
    parts: [
      { build: (g, c = '#E8745A') => {
        // the top of the house: cream wall, a band of blue, the frame of a round window and its flower box
        g.box(1.84, 0.53, 0.46, { at: [0, 0.265, 0.02], c: { y: ['#F2D2B4', '#FFF4DE'] } }, 0.02); g.box(1.88, 0.1, 0.49, { at: [0, 0.05, 0.02], c: { y: ['#3F86C8', '#6FB4E6'] } }, 0.014);
        for (const [x, y] of [[-0.74, 0.4], [-0.62, 0.2], [0.72, 0.24], [0.6, 0.42], [-0.45, 0.42]] as const) g.box(0.12, 0.05, 0.012, { at: [x, y, 0.254], c: '#F0BE98' }, 0.004);
        g.cyl(0.165, 0.165, 0.05, { at: [WINDOW[0], WINDOW[1], 0.255], rot: [Math.PI / 2, 0, 0], c: '#3FA6B4' }, 26);
        g.box(0.36, 0.06, 0.1, { at: [WINDOW[0], 0.125, 0.3], c: soft(DARK_WOOD) }, 0.014); for (let i = 0; i < 5; i++) { g.ball(1, { at: [WINDOW[0] - 0.14 + i * 0.07, 0.165, 0.3], s: [0.045, 0.032, 0.04], c: '#5FBF8A' }, 7); g.ball(0.022, { at: [WINDOW[0] - 0.13 + i * 0.065, 0.19, 0.325], c: i % 2 ? '#FFD25E' : '#F0608A' }, 7); }
        place(g, { at: [0, UP, 0] }, r => roof(r, c));
      } },
      { mat: PAPER, build: g => { // somebody is at home
        const [x, y] = WINDOW; dab(g, x, y, 0.283, 0.132, 0.132, '#FFA23E', 0, 0.4, 26); dab(g, x, y - 0.02, 0.286, 0.09, 0.09, '#FFCB62', 0, 0.4, 22); for (const [w, h] of [[0.264, 0.02], [0.02, 0.264]] as const) g.box(w, h, 0.012, { at: [x, y, 0.292], c: '#3FA6B4' }, 0);
      } },
      { at: [-0.5, UP + 0.6, -0.13], build: g => { // the cat that says where the wind comes from
        const k = { c: { y: ['#5E4A9A', '#8670D0'] as [string, string] } };
        stick(g, [-0.17, 0, 0], [0.17, 0, 0], 0.011, GOLD, 0, 6); g.extrude([[0.16, 0.038], [0.16, -0.038], [0.235, 0]], 0.02, { c: GOLD }, 0.004); g.extrude([[-0.17, 0], [-0.225, 0.04], [-0.2, 0], [-0.225, -0.04]], 0.02, { c: GOLD }, 0.004);
        g.ball(1, { at: [-0.01, 0.075, 0], s: [0.1, 0.062, 0.026], ...k }, 16); g.ball(1, { at: [0.09, 0.135, 0], s: [0.055, 0.05, 0.028], ...k }, 14); for (const d of [-1, 1]) g.extrude([[-0.02, 0], [0.02, 0], [d * 0.008, 0.045]], 0.018, { at: [0.09 + d * 0.03, 0.166, 0], ...k }, 0.004); for (const x of [-0.07, -0.035, 0.045, 0.075]) g.capsule(0.013, 0.05, { at: [x, 0.036, 0], ...k }, 6);
        g.taper([[-0.1, 0.085, 0], [-0.155, 0.13, 0], [-0.13, 0.2, 0], [-0.165, 0.235, 0]], () => 0.016, { c: '#8670D0' }, 10, 6);
      } },
      steam([0.6, UP + 0.8, -0.1], 0.2), steam([0.6, UP + 0.8, -0.1], 0.2), halo([WINDOW[0], WINDOW[1], 0.3], 0.3, '#FFA84A', 0.42),
    ],
    move: (p, t) => { p[2].rotation.y = 0.45 * Math.sin(t * 0.7) + 0.15 * Math.sin(t * 1.9); steamMove(p[3], [0.59, UP + 0.78, -0.1], 0.2, t, 0); steamMove(p[4], [0.62, UP + 0.78, -0.1], 0.18, t, 1.4); },
  },

  suitcase: (g, c = '#EC7F6A') => {
    const D = 0.26;
    place(g, { at: [0, 0.3, -D / 2], rot: [-0.32, 0, 0] }, s => { s.box(0.62, 0.3, 0.1, { at: [0, 0.15, -0.05], c: soft(c, 0.12, 0.1) }, 0.03); s.box(0.54, 0.23, 0.012, { at: [0, 0.145, 0.002], c: '#FFE3C0' }, 0.004); for (let i = 0; i < 8; i++) dab(s, -0.21 + (i % 4) * 0.14 + (i > 3 ? 0.05 : 0), 0.215 - (i > 3 ? 0.07 : 0), 0.01, 0.014, 0.014, '#FF9CB0', 0, 0, 8); });
    // the books that did not want to stay behind
    const books = [[-0.245, 0.062, 0.24, '#5B8FE0', 0.04], [-0.17, 0.075, 0.3, '#FFC24A', 0], [-0.085, 0.066, 0.22, '#5FC49A', -0.04], [0.0, 0.08, 0.28, '#8E6BC4', 0.05], [0.085, 0.06, 0.2, '#F0608A', 0.02], [0.17, 0.085, 0.26, '#4FB3C4', -0.16]] as const;
    for (const [x, w, h, k, r] of books) place(g, { at: [x + 0.01, 0.24, 0.0], rot: [0, 0, r] }, b => { b.box(w, h, 0.17, { at: [0, h / 2, 0], c: soft(k, 0.1, 0.12) }, 0.012); b.box(w * 0.7, h, 0.14, { at: [0, h / 2 + 0.004, -0.004], c: CREAM }, 0); for (const y of [h - 0.035, h - 0.06]) b.box(w + 0.003, 0.01, 0.172, { at: [0, y, 0.001], c: '#FFF3DC' }, 0); if (h > 0.23) star(b, w * 0.3, 0.008, { at: [0, h - 0.11, 0.088], c: '#FFF0B0' }); });
    g.box(0.05, 0.01, 0.01, { at: [0.0, 0.31, 0.1], c: c }, 0); g.blade([[0.03, 0.5, 0.09], [0.04, 0.44, 0.1], [0.03, 0.36, 0.1]], () => 0.012, 0.004, { c: '#F0506E' }, 5, [0, 0, 1]);
    g.box(0.64, 0.31, D, { at: [0, 0.17, 0], c: soft(c, 0.2, 0.08) }, 0.035); g.box(0.655, 0.03, D + 0.014, { at: [0, 0.315, 0], c: '#FFE0A0' }, 0.01);
    for (const x of [-0.19, 0.19]) { g.box(0.062, 0.315, D + 0.02, { at: [x, 0.17, 0], c: soft('#9A5648') }, 0.01); g.box(0.075, 0.055, 0.022, { at: [x, 0.235, D / 2 + 0.014], c: GOLD }, 0.01); g.box(0.036, 0.026, 0.024, { at: [x, 0.235, D / 2 + 0.018], c: '#9A5648' }, 0); }
    for (const x of [-0.295, 0.295]) for (const y of [0.045]) g.box(0.08, 0.075, D + 0.02, { at: [x, y, 0], c: soft(GOLD) }, 0.02);
    g.taper([[-0.075, 0.23, D / 2 + 0.01], [-0.06, 0.18, D / 2 + 0.05], [0.06, 0.18, D / 2 + 0.05], [0.075, 0.23, D / 2 + 0.01]], () => 0.018, { c: '#9A5648' }, 12, 7); dab(g, 0.0, 0.095, D / 2 + 0.004, 0.05, 0.05, WHITE, 0, 0, 18); heart(g, 0.06, 0.008, { at: [0, 0.095, D / 2 + 0.01], c: '#5B8FE0' });
  },

  sick_bed: {
    parts: [
      { build: g => place(g, { rot: [0, BED_TURN, 0] }, s => {
        for (const x of [-0.34, 0.34]) { for (const [z, h] of [[-0.56, 0.66], [0.57, 0.36]] as const) { s.cyl(0.036, 0.042, h, { at: [x, h / 2, z], c: soft('#C9835A', 0.2, 0.14) }, 12); s.ball(0.05, { at: [x, h + 0.02, z], c: soft(GOLD) }, 12); } s.box(0.05, 0.1, 1.12, { at: [x, 0.2, 0], c: soft('#C9835A') }, 0.014); }
        const board = (w: number, y0: number, h: number): THREE.Shape => { const b = new THREE.Shape(); b.moveTo(-w, y0); b.lineTo(-w, h - 0.08); b.quadraticCurveTo(-w * 0.55, h - 0.07, -w * 0.45, h - 0.02); b.quadraticCurveTo(0, h + 0.09, w * 0.45, h - 0.02); b.quadraticCurveTo(w * 0.55, h - 0.07, w, h - 0.08); b.lineTo(w, y0); b.closePath(); return b; };
        s.extrude(board(0.34, 0.16, 0.7), 0.05, { at: [0, 0, -0.56], c: { y: ['#C9835A', '#F2B884'] } }, 0.012, 8); s.extrude(crescent(0.062), 0.014, { at: [0, 0.655, -0.528], rot: [0, 0, 0.5], c: '#FFE58A', glow: 0.3 }, 0, 12); for (const d of [-1, 1]) star(s, 0.026, 0.012, { at: [d * 0.13, 0.64, -0.53], c: '#FFF0B8' });
        s.extrude(board(0.34, 0.1, 0.35), 0.05, { at: [0, 0, 0.57], c: { y: ['#C9835A', '#F2B884'] } }, 0.012, 8); heart(s, 0.085, 0.014, { at: [0, 0.27, 0.602], c: '#FFF0D8' });
        s.box(0.66, 0.16, 1.06, { at: [0, 0.26, 0], c: { y: ['#D9D2F2', '#FFFFFF'] } }, 0.05);
        // the pillow, a big one
        s.ball(1, { at: [0, 0.45, -0.42], rot: [-0.62, 0, 0], s: [0.285, 0.165, 0.085], c: { y: ['#D8D8F8', '#FFFFFF'] } }, 20); s.ball(1, { at: [0, 0.465, -0.355], rot: [-0.62, 0, 0], s: [0.12, 0.05, 0.02], c: '#D5D2F4' }, 14);
      }) },
      { mat: PAPER, build: (g, c = '#7FB6F0') => place(g, { rot: [0, BED_TURN, 0] }, s => quilt(s, c)) },
      { build: g => place(g, { rot: [0, BED_TURN, 0] }, s => { s.taper([[-0.39, 0.14, -0.14], [-0.345, 0.34, -0.145], [-0.2, 0.42, -0.15], [0, 0.44, -0.15], [0.2, 0.42, -0.15], [0.345, 0.34, -0.145], [0.39, 0.14, -0.14]], t => 0.038 + 0.008 * Math.sin(t * Math.PI), { c: { y: ['#E4E0FA', '#FFFFFF'] } }, 20, 9); }) },
    ],
  },
};
