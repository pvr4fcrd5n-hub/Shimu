/** Things of the family's kitchen and of a day in bed with a cold. */
import * as THREE from 'three';
import { roundRect, type Geo } from '../../kit/geo';
import { TAU } from '../../kit/math';
import { lighten, shade } from '../../kit/palette';
import { PAPER, crescent, type PropState } from '../paperKit';
import { LIT, band } from './kit';
import { CLAY, CLEAR, CREAM, DARK_WOOD, dab, flag, flat, flower, halo, heart, place, pot, soft, steam, steamMove, stick, word, type Things } from './propsKit';

/** A dab of paint on something round: `a` = where around it. */
const onRound = (g: Geo, r: number, y: number, a: number, rx: number, ry: number, c: string, tip = 0): void => { g.ball(1, { at: [Math.sin(a) * r, y, Math.cos(a) * r], rot: [tip, a, 0], s: [rx, ry, 0.009], c }, 6); };
const HOT = '#7A4632';

// ───────────────────────────── the table ─────────────────────────────

/** A bird sewn with fat threads; `d` = where it looks. */
function sewnBird(g: Geo, x: number, y: number, z: number, s: number, d: 1 | -1, c: string, wing: string): void {
  const D = (dx: number, dy: number, dz: number, rx: number, ry: number, k: string, rot = 0): void => dab(g, x + d * dx * s, y + dy * s, z + dz, rx * s, ry * s, k, d * rot, 0, 14);
  for (const [a, l] of [[0.35, 0.12], [0, 0.13], [-0.35, 0.11]] as const) D(-0.15 - Math.cos(a) * l * 0.7, -0.01 + Math.sin(a) * l * 0.9, 0, l * 0.62, 0.026, a ? wing : '#FFC53C', a ? -a : 0);
  D(0, 0, 0.003, 0.13, 0.092, c, 0.2); D(0.125, 0.085, 0.004, 0.066, 0.062, c); D(0.2, 0.085, 0.003, 0.036, 0.018, '#FFB02E'); D(0.14, 0.095, 0.009, 0.014, 0.014, '#4A3B5C');
  for (let i = 0; i < 3; i++) { D(0.09 + i * 0.034, 0.165 + (i === 1 ? 0.018 : 0), 0.003, 0.015, 0.015, wing); D(-0.05 + i * 0.05, 0.005 - i * 0.008, 0.008, 0.02, 0.055 - i * 0.008, i % 2 ? '#FFF6E0' : wing, -0.5); }
  for (const u of [-0.01, 0.05]) D(u, -0.112, 0.002, 0.009, 0.03, '#F08A2C');
}
const seats = (o?: PropState): number[] => (flag(o, 'long') ? [-1.03, -0.64, -0.25, 0.25, 0.64, 1.03] : [-0.72, -0.3, 0.3, 0.72]);

function tableAndMeal(g: Geo, c: string | undefined, o?: PropState): void {
  const W = flag(o, 'long') ? 2.5 : 1.9, meal = word(o, 'meal', 'soup'), top = 0.5;
  for (const x of [-1, 1]) for (const z of [-0.2, 0.2]) g.turned([[0.05, 0], [0.065, 0.04], [0.04, 0.08], [0.065, 0.2], [0.05, 0.34], [0.06, 0.44]], { at: [x * (W / 2 - 0.14), 0, z], c: soft(DARK_WOOD) }, 10, 1);
  g.box(W, 0.05, 0.62, { at: [0, top - 0.026, 0], c: c ?? CREAM }, 0.02);
  for (const [i, x] of seats(o).entries()) {
    if (meal === 'soup') place(g, { at: [x, top, 0.05] }, b => {
      b.turned([[0.045, 0], [0.055, 0.012], [0.1, 0.05], [0.118, 0.098], [0.108, 0.1]], { c: soft(CLAY, 0.16, 0.14) }, 16, 2); b.ball(1, { at: [0, 0.09, 0], s: [0.104, 0.026, 0.104], c: '#F7B548' }, 10);
      for (let k = 0; k < 5; k++) onRound(b, 0.108, 0.066, -1 + k * 0.5, 0.014, 0.014, k % 2 ? '#FFF6E0' : '#4FB3C4', -0.5);
      for (const [dx, dz, k] of [[-0.04, 0.03, '#F2803A'], [0.03, 0.045, '#7FCB6A'], [0.045, -0.02, '#F2803A'], [-0.01, -0.03, '#FFE9B0']] as const) b.ball(0.022, { at: [dx, 0.112, dz], s: [1, 0.7, 1], c: k }, 6);
    });
    if (meal === 'choco') place(g, { at: [x, top, 0.05] }, b => {
      const k = ['#E8705E', '#4FAFC0', '#F2B23C', '#8E6BC4'][i % 4]; b.turned([[0.055, 0], [0.078, 0.03], [0.076, 0.09], [0.07, 0.13], [0.062, 0.13]], { c: soft(k) }, 16, 2); b.ball(1, { at: [0, 0.128, 0], s: [0.062, 0.016, 0.062], c: HOT }, 8);
      b.ball(0.02, { at: [-0.015, 0.142, 0.015], s: [1, 0.6, 1], c: '#C99070' }, 7); b.ball(0.014, { at: [0.02, 0.14, 0.02], s: [1, 0.6, 1], c: '#DDB090' }, 6); b.hoop(0.034, 0.012, { at: [x < 0 ? -0.09 : 0.09, 0.07, 0], c: shade(k, 0.1) }, 12, 6); heart(b, 0.05, 0.012, { at: [0, 0.066, 0.078], c: CREAM });
    });
  }
  // sweet bread on a blue plate
  const bread: [number, number][] = flag(o, 'long') ? [[-0.44, 0.17], [0.44, 0.17]] : [[0.51, 0.16]];
  for (const [x, z] of bread) place(g, { at: [x, top, z] }, b => {
    b.cyl(0.13, 0.08, 0.022, { at: [0, 0.012, 0], c: '#5FA8E0' }, 20); b.cyl(0.108, 0.108, 0.006, { at: [0, 0.024, 0], c: '#EAF6FF' }, 20);
    for (const [dx, dy, dz, k] of [[-0.05, 0.02, 0.03, '#FFB3C8'], [0.055, 0.02, 0.02, '#FFF0C4'], [0.0, 0.07, -0.01, '#E9A468']] as const) { b.dome(0.058, { at: [dx, dy, dz], s: [1, 0.86, 1], c: soft('#E8A25C') }, 12, false); b.dome(0.052, { at: [dx, dy + 0.012, dz], s: [1, 0.9, 1], c: k }, 12, false); for (const a of [-0.6, 0, 0.6]) b.ball(1, { at: [dx + Math.sin(a) * 0.035, dy + 0.045, dz + 0.034 * Math.cos(a)], rot: [-0.5, a, 0], s: [0.006, 0.026, 0.006], c: shade(k, 0.24) }, 6); }
  });
  // a candle in a clay star
  g.cyl(0.05, 0.075, 0.03, { at: [0, top + 0.016, 0.02], c: soft(CLAY) }, 16); g.cyl(0.036, 0.04, 0.15, { at: [0, top + 0.1, 0.02], c: { y: ['#FFD9B0', '#FFF8E6'] } }, 14); g.ball(0.018, { at: [0.03, top + 0.14, 0.045], s: [0.8, 1.7, 0.8], c: '#FFFBEE' }, 7); stick(g, [0, top + 0.17, 0.02], [0, top + 0.195, 0.02], 0.005, HOT);
}
function embroidery(g: Geo, o?: PropState): void {
  const long = flag(o, 'long'), W = (long ? 2.5 : 1.9) + 0.03, z = 0.318, y1 = 0.492, y0 = 0.13, pts: [number, number][] = [[-W / 2, y1], [-W / 2, y0]], n = long ? 20 : 15;
  for (let i = 0; i < n; i++) for (const [u, d] of [[0.2, 0.026], [0.5, 0.038], [0.8, 0.026], [1, 0]] as const) pts.push([-W / 2 + (W * (i + u)) / n, y0 - d]);
  pts.push([W / 2, y1]);
  g.extrude(pts, 0.014, { at: [0, 0, z - 0.008], c: { y: ['#F6E6D2', '#FFFBF0'] } }, 0);
  for (let i = 0; i < n; i++) dab(g, -W / 2 + (W * (i + 0.5)) / n, y0 + 0.008, z + 0.002, 0.021, 0.021, ['#F0568C', '#3FB2BE', '#FFB02E'][i % 3], 0, 0, 10);
  flat(g, [[-W / 2, 0.475], [W / 2, 0.475], [W / 2, 0.455], [-W / 2, 0.455]], z + 0.002, '#E8457E');
  const mid = 0.3, F = (x: number, r: number, c: string, h: string): void => flower(g, x, mid, z + 0.006, r, c, h, 8, 0.2), leaf = (x: number, y: number, a: number, c: string): void => dab(g, x, y, z + 0.004, 0.042, 0.018, c, a, 0, 10);
  F(0, 0.125, '#F0467E', '#FFC53C'); dab(g, 0, mid, z + 0.014, 0.018, 0.018, '#F0467E', 0, 0, 8);
  for (const d of [1, -1] as const) {
    sewnBird(g, d * 0.33, mid, z + 0.004, 0.78, -d as 1 | -1, d > 0 ? '#2FA9BC' : '#F08A2C', d > 0 ? '#F0568C' : '#7A5CC8'); F(d * 0.68, 0.105, d > 0 ? '#F08A2C' : '#7A5CC8', d > 0 ? '#E8457E' : '#FFC53C');
    for (const [x, y, a] of [[0.13, 0.19, 0.7], [0.16, 0.41, -0.7], [0.53, 0.2, -0.6], [0.55, 0.41, 0.6], [0.8, 0.2, 0.6], [0.8, 0.4, -0.6]] as const) leaf(d * x, y, d * a, y > 0.3 ? '#4DBB7C' : '#8FCB4A');
    for (const [x, y] of [[0.45, 0.17], [0.22, 0.17], [0.88, 0.3]] as const) dab(g, d * x, y, z + 0.004, 0.017, 0.017, '#F0568C', 0, 0, 8);
    if (long) { sewnBird(g, d * 1.0, mid, z + 0.004, 0.72, d, d > 0 ? '#F0568C' : '#2FA9BC', '#FFB02E'); leaf(d * 1.17, 0.2, -d * 0.5, '#4DBB7C'); }
  }
}

export const KITCHEN: Things = {
  dinner_table: {
    parts: [
      { build: tableAndMeal }, { mat: PAPER, build: (g, _c, o) => embroidery(g, o) },
      { at: [0, 0.69, 0.02], mat: LIT, build: g => { g.turned([[0, 0], [0.024, 0.02], [0.022, 0.045], [0.008, 0.08], [0, 0.1]], { c: { y: ['#FF9A2E', '#FFE27A'] } }, 10, 3); } },
      halo([0, 0.74, -0.08], 0.46, '#FFB04A', 0.3),
      ...Array.from({ length: 6 }, (_, i) => steam([0, 0.6, 0.05], 0.24, o => i < seats(o).length && word(o, 'meal', 'soup') !== 'none')),
    ],
    move: (p, t, o) => {
      p[2].scale.set(1 + 0.08 * Math.sin(t * 9), 1 + 0.12 * Math.sin(t * 6.3), 1); p[2].rotation.z = 0.08 * Math.sin(t * 3.1); p[3].scale.setScalar(1 + 0.05 * Math.sin(t * 6.3));
      seats(o).forEach((x, i) => { const m = p[4 + i]; if (m) steamMove(m, [x, 0.61, 0.05], 0.24, t, i); });
    },
  },

  water_jug: (g, _c, o) => {
    const spill = flag(o, 'spill'), jug = (s: Geo): void => {
      s.turned([[0.09, 0], [0.13, 0.02], [0.172, 0.09], [0.182, 0.16]], { c: soft(CLAY, 0.2, 0.1) }, 20, 2); s.turned([[0.18, 0.155], [0.178, 0.21], [0.15, 0.275]], { c: { y: ['#4FB4EC', '#A6E4FB'] } }, 20, 2); s.turned([[0.15, 0.27], [0.115, 0.33], [0.1, 0.38]], { c: { y: ['#D6F2FF', '#F2FBFF'] } }, 22, 2);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; s.ball(1, { at: [Math.sin(a) * 0.176, 0.15, Math.cos(a) * 0.176], rot: [0, a, 0], s: [0.034, 0.024, 0.012], c: i % 2 ? '#FFF1D6' : '#F6B24A' }, 6); }
      s.turned([[0.096, 0.375], [0.112, 0.4], [0.128, 0.445], [0.112, 0.448]], { c: soft(CLAY, 0.1, 0.16) }, 22, 2); s.cyl(0.1, 0.1, 0.004, { at: [0, 0.43, 0], c: '#8FD8F8' }, 18); s.ball(1, { at: [0.115, 0.44, 0], rot: [0, 0, 0.35], s: [0.05, 0.02, 0.042], c: soft(CLAY, 0.05, 0.2) }, 12);
      s.taper([[-0.11, 0.41, 0], [-0.24, 0.4, 0], [-0.27, 0.27, 0], [-0.175, 0.13, 0]], t => 0.026 - 0.006 * Math.sin(t * Math.PI), { c: soft(CLAY) }, 10, 7);
      flower(s, 0, 0.065, 0.166, 0.045, '#FFF1D6', '#4FB3C4', 6); s.ball(1, { at: [-0.075, 0.225, 0.158], rot: [0, -0.45, 0.12], s: [0.013, 0.036, 0.008], c: '#FFFFFF' }, 7);
    };
    if (!spill) { jug(g); return; }
    place(g, { at: [-0.3, 0.42, 0], rot: [0.12, 0, -1.02] }, jug);
    // the cartoon splash
    const W = (pts: [number, number][], w: (t: number) => number, z: number, c: [string, string]): void => { g.extrude(band(pts, w, 14), 0.05, { at: [0, 0, z], c: { y: c } }, 0.014); };
    W([[0.06, 0.62], [0.22, 0.58], [0.31, 0.38], [0.33, 0.09]], t => 0.05 + 0.05 * t, 0.02, ['#4FB4EC', '#A6E4FB']); W([[0.1, 0.605], [0.22, 0.55], [0.285, 0.36], [0.3, 0.13]], t => 0.012 + 0.008 * t, 0.045, ['#E2F8FF', '#FFFFFF']);
    g.ball(1, { at: [0.33, 0.022, 0.03], s: [0.28, 0.026, 0.17], c: { y: ['#4FB4EC', '#9ADFFA'] } }, 16);
    for (const [x, y, r] of [[0.27, 0.07, 0.05], [0.35, 0.085, 0.056], [0.42, 0.06, 0.044]] as const) g.ball(1, { at: [x, y, 0.075], s: [r, r * 0.85, r * 0.6], c: { y: ['#BDEBFC', '#FFFFFF'] } }, 8);
    for (const [x, h, a, r] of [[0.14, 0.15, 0.55, 0.034], [0.22, 0.12, 0.25, 0.028], [0.43, 0.14, -0.3, 0.032], [0.53, 0.17, -0.65, 0.036]] as const) g.taper([[x, 0.02, 0.06], [x - Math.sin(a) * h * 0.6, h * 0.7, 0.07], [x - Math.sin(a) * h * 1.3, h, 0.06]], t => r * (0.7 + 0.45 * t), { c: { y: ['#5FC0F0', '#C9F0FD'] } }, 4, 7);
    for (const [x, y, r] of [[0.02, 0.26, 0.026], [0.5, 0.34, 0.032], [0.42, 0.52, 0.024], [0.6, 0.26, 0.02], [0.17, 0.72, 0.022]] as const) { g.ball(1, { at: [x, y, 0.05], s: [r, r * 1.35, r], c: { y: ['#4FB4EC', '#C9F0FD'] } }, 7); g.ball(r * 0.28, { at: [x - r * 0.3, y + r * 0.4, 0.05 + r * 0.8], c: '#FFFFFF' }, 6); }
  },

  phone: {
    parts: [
      { build: (g, c = '#8E78E0') => { place(g, { at: [0, 0.005, 0.03], rot: [-0.2, 0, 0] }, s => { s.extrude(roundRect(0.17, 0.3, 0.032), 0.034, { at: [0, 0.153, 0], c: soft(c) }, 0.01, 5); s.extrude(roundRect(0.146, 0.272, 0.022), 0.008, { at: [0, 0.153, 0.016], c: '#3F3A78' }, 0, 5); }); g.box(0.07, 0.014, 0.1, { at: [0, 0.008, -0.035], c: shade(c, 0.2) }, 0.005); } },
      { mat: LIT, build: g => place(g, { at: [0, 0.005, 0.03], rot: [-0.2, 0, 0] }, s => {
        g.quad(0, 0, { c: '#FFFFFF' }); s.extrude(roundRect(0.132, 0.256, 0.018), 0.006, { at: [0, 0.153, 0.021], c: { y: ['#F28AB8', '#5C62C8'] } }, 0, 5);
        s.extrude(crescent(0.024), 0.004, { at: [-0.022, 0.24, 0.028], rot: [0, 0, 0.5], c: '#FFE27A' }, 0, 10); for (const [x, y, r] of [[0.03, 0.255, 0.008], [0.042, 0.226, 0.006], [0.012, 0.215, 0.006]] as const) dab(s, x, y, 0.027, r, r, '#FFFFFF', 0, 0, 6);
        s.extrude(roundRect(0.1, 0.05, 0.018), 0.004, { at: [0, 0.166, 0.027], c: '#FFF8E6' }, 0, 4); s.extrude([[-0.03, 0.15], [-0.008, 0.15], [-0.032, 0.128]], 0.004, { at: [0, 0, 0.027], c: '#FFF8E6' }, 0); for (let i = 0; i < 3; i++) dab(s, -0.026 + i * 0.026, 0.166, 0.032, 0.0085, 0.0085, '#8E6BC4', 0, 0, 8);
        for (const [x, k] of [[-0.04, '#8FE0B0'], [0, '#FFD25E'], [0.04, '#9FD8FF']] as const) s.extrude(roundRect(0.03, 0.03, 0.009), 0.004, { at: [x, 0.06, 0.028], c: k }, 0, 4); heart(s, 0.02, 0.004, { at: [0, 0.06, 0.033], c: '#F0467E' });
      }) },
      halo([0, 0.15, -0.09], 0.32, '#A79CFF', 0.62),
    ],
    move: (p, t) => p[2].scale.setScalar(1 + 0.08 * Math.sin(t * 2)),
  },

  choco_pot: {
    parts: [
      { build: (g, c = CLAY) => {
        pot(g, [[0.09, 0], [0.135, 0.02], [0.192, 0.1], [0.188, 0.18], [0.14, 0.255], [0.118, 0.3], [0.138, 0.35], [0.12, 0.352]], [0, 0, 0], c, 20); g.ball(1, { at: [0, 0.335, 0], s: [0.122, 0.03, 0.122], c: HOT }, 10);
        for (const [x, z, r] of [[-0.05, 0.05, 0.036], [0.01, 0.075, 0.03], [0.06, 0.05, 0.034], [0.0, 0.03, 0.03]] as const) g.ball(r, { at: [x, 0.35, z], s: [1, 0.65, 1], c: soft('#C48A68', 0.05, 0.2) }, 9);
        g.ball(1, { at: [0.118, 0.345, 0], rot: [0, 0, 0.45], s: [0.06, 0.024, 0.05], c: soft(c, 0.05, 0.2) }, 12); g.taper([[-0.125, 0.32, 0], [-0.25, 0.33, 0], [-0.285, 0.2, 0], [-0.185, 0.11, 0]], () => 0.024, { c: soft(c) }, 12, 8);
        // painted by hand: a band, flowers and dots
        g.ring(0.186, 0.009, { at: [0, 0.055 + 0.025, 0], c: '#FFF1D6' }, 28, 5); g.ring(0.15, 0.009, { at: [0, 0.243, 0], c: '#FFF1D6' }, 28, 5);
        for (const [a, k] of [[-0.75, '#3FA8C0'], [0, '#F0567E'], [0.75, '#3FA8C0']] as const) { for (let i = 0; i < 6; i++) { const u = (i / 6) * TAU; g.ball(1, { at: [Math.sin(a + Math.cos(u) * 0.16) * 0.193, 0.158 + Math.sin(u) * 0.031, Math.cos(a + Math.cos(u) * 0.16) * 0.193], rot: [0, a, u], s: [0.021, 0.014, 0.008], c: k }, 5); } onRound(g, 0.194, 0.158, a, 0.014, 0.014, '#FFD25E'); }
        for (const a of [-0.38, 0.38, 1.15, -1.15]) onRound(g, 0.194, 0.158, a, 0.012, 0.022, '#7CC46A');
        // the molinillo
        place(g, { at: [-0.01, 0.33, 0], rot: [0, 0, -0.3], s: 1.15 }, s => { s.cyl(0.018, 0.018, 0.26, { at: [0, 0.12, 0], c: soft('#F0BC80') }, 10); for (const [y, r, k] of [[0.06, 0.04, '#F0BC80'], [0.1, 0.034, '#F0567E'], [0.14, 0.036, '#F0BC80']] as const) s.ring(r, 0.012, { at: [0, y, 0], c: k }, 14, 6); s.ball(0.034, { at: [0, 0.26, 0], c: soft('#D88A4E') }, 12); });
      } },
      steam([-0.09, 0.4, 0.04], 0.28), steam([-0.02, 0.41, -0.04], 0.2),
    ],
    move: (p, t) => { steamMove(p[1], [-0.12, 0.37, 0.03], 0.26, t, 0); steamMove(p[2], [-0.04, 0.39, -0.05], 0.2, t, 1); },
  },

  soup_bowl: {
    parts: [
      { build: (g, c = CLAY) => {
        g.cyl(0.25, 0.2, 0.022, { at: [0, 0.012, 0], c: soft('#5FB8C8') }, 26); g.ring(0.236, 0.008, { at: [0, 0.024, 0], c: '#FFF6E0' }, 28, 5);
        g.turned([[0.08, 0.02], [0.095, 0.035], [0.17, 0.09], [0.2, 0.165], [0.186, 0.17]], { c: soft(c, 0.18, 0.14) }, 26, 3); g.ball(1, { at: [0, 0.155, 0], s: [0.18, 0.035, 0.18], c: { y: ['#F09A2E', '#FFCB5C'] } }, 20);
        for (let i = 0; i < 9; i++) onRound(g, 0.19, 0.125, -1.3 + i * 0.325, 0.02, 0.02, i % 2 ? '#FFF6E0' : '#F0567E', -0.45);
        // what grandma puts in it: chicken, carrot, corn and coriander
        place(g, { at: [-0.06, 0.185, 0.03], rot: [0, 0, 0.75] }, s => { s.ball(1, { s: [0.045, 0.06, 0.045], c: soft('#D9924E', 0.05, 0.2) }, 12); s.cyl(0.012, 0.014, 0.07, { at: [0, 0.075, 0], c: '#FFF6E6' }, 8); for (const d of [-1, 1]) s.ball(0.015, { at: [d * 0.011, 0.112, 0], c: '#FFF6E6' }, 7); });
        for (const [x, z, a] of [[0.045, 0.1, 0.3], [0.0, 0.12, -0.2]] as const) g.cyl(0.032, 0.032, 0.016, { at: [x, 0.19, z], rot: [1.0, 0, a], c: '#F4762E' }, 12);
        g.cyl(0.034, 0.034, 0.045, { at: [0.1, 0.19, 0.04], rot: [0.9, 0.3, 0.3], c: '#FFD85A' }, 12); g.cyl(0.02, 0.02, 0.047, { at: [0.1, 0.19, 0.04], rot: [0.9, 0.3, 0.3], c: '#FFF3C4' }, 8);
        for (const [x, y, z] of [[-0.01, 0.2, 0.06], [0.03, 0.198, 0.02], [-0.11, 0.185, 0.08]] as const) for (let i = 0; i < 3; i++) g.ball(1, { at: [x + Math.cos(i * 2.1 + 0.5) * 0.014, y + Math.sin(i * 2.1 + 0.5) * 0.012, z], s: [0.012, 0.011, 0.007], c: '#5FBF5A' }, 6);
        g.taper([[0.13, 0.17, -0.03], [0.21, 0.25, -0.05], [0.28, 0.3, -0.05]], t => 0.011 + 0.008 * t, { c: soft('#D5DDF8', 0.2) }, 8, 7);
      } },
      steam([-0.07, 0.22, 0], 0.26), steam([0.05, 0.22, 0], 0.3),
    ],
    move: (p, t) => { steamMove(p[1], [-0.08, 0.22, 0], 0.24, t, 0); steamMove(p[2], [0.05, 0.22, 0], 0.28, t, 1); },
  },

  broom: (g, c = '#5FB8C8') => place(g, { at: [0.03, 0, 0], rot: [-0.06, 0, 0.12] }, s => {
    s.cyl(0.024, 0.026, 0.62, { at: [0, 0.6, 0], c: { y: [shade(c, 0.1), lighten(c, 0.2)] } }, 10); s.ball(0.034, { at: [0, 0.91, 0], c: '#FFC24A' }, 10);
    const n = 11; for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * 2 - 1; s.taper([[u * 0.055, 0.34, 0], [u * 0.12, 0.19, 0.012 * (i % 2)], [u * 0.185, 0.045 + 0.012 * (i % 3), 0]], t => 0.017 + 0.012 * t, { c: { y: ['#F09A3C', '#FFDB7E'] } }, 5, 6); }
    s.ball(1, { at: [0, 0.33, 0], s: [0.085, 0.055, 0.05], c: soft('#FFCB62') }, 12); for (const [y, r, k] of [[0.305, 0.09, '#F0567E'], [0.26, 0.105, '#F0567E']] as const) s.ring(r, 0.012, { at: [0, y, 0.004], s: [1, 1, 0.48], c: k }, 18, 6);
  }),

  flowerpot: g => {
    g.box(0.56, 0.05, 0.26, { at: [0, 0.055, 0], c: { y: ['#C98A5C', '#FBD6A4'] } }, 0.014); for (const s of [-1, 1]) g.box(0.05, 0.05, 0.2, { at: [s * 0.19, 0.025, -0.01], c: DARK_WOOD }, 0.012);
    g.turned([[0.075, 0], [0.09, 0.005], [0.115, 0.115]], { at: [0, 0.08, 0], c: soft('#E27A4E', 0.18, 0.08) }, 20, 2); g.cyl(0.133, 0.126, 0.045, { at: [0, 0.205, 0], c: soft('#F0905E') }, 22); g.cyl(0.112, 0.112, 0.01, { at: [0, 0.226, 0], c: '#7A4E40' }, 18);
    for (const [a, l, w, k] of [[-1.3, 0.2, 0.042, 0], [1.25, 0.21, 0.044, 1], [-0.75, 0.24, 0.044, 1], [0.7, 0.23, 0.044, 0], [-0.2, 0.17, 0.042, 0]] as const) g.blade([[Math.sin(a) * 0.02, 0.22, 0.02], [Math.sin(a) * l * 0.6, 0.23 + Math.cos(a) * l * 0.7 + 0.03, 0.03 + k * 0.03], [Math.sin(a) * l, 0.21 + Math.cos(a) * l * 0.8, 0.045 + k * 0.03]], t => w * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.88)), 0.012, { c: { y: k ? ['#6CC98A', '#B6F0A6'] : ['#2F9E74', '#62C98A'] }, sway: [0, 0.3] }, 8, [0, 0.2, 1]);
    g.taper([[0, 0.22, 0.02], [0.012, 0.32, 0.03], [-0.004, 0.4, 0.04]], () => 0.011, { c: '#5FBF7A' }, 6, 6); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.ball(1, { at: [-0.004 + Math.cos(a) * 0.036, 0.41 + Math.sin(a) * 0.036, 0.052], rot: [0, 0, a], s: [0.03, 0.022, 0.012], c: '#FF8FB4' }, 7); } g.ball(0.022, { at: [-0.004, 0.41, 0.062], c: '#FFD25E' }, 9);
  },

  thermometer: {
    parts: [
      { build: g => {
        g.ball(1, { at: [0, 0.018, 0], s: [0.13, 0.022, 0.09], c: soft('#8E78E0') }, 16); g.extrude(roundRect(0.135, 0.4, 0.066), 0.02, { at: [0, 0.31, -0.034], c: { y: ['#DDEBFF', '#FFFFFF'] } }, 0.006, 6);
        for (let i = 0; i < 7; i++) g.box(i % 2 ? 0.022 : 0.036, 0.0085, 0.006, { at: [0.05 - (i % 2 ? 0 : 0.007), 0.215 + i * 0.038, -0.02], c: '#8E78E0' }, 0);
        g.ball(0.078, { at: [0, 0.105, 0], c: { y: ['#D92E50', '#FF6B7E'] } }, 18); g.capsule(0.019, 0.2, { at: [0, 0.27, 0], c: '#F0405E' }, 10); g.ball(1, { at: [-0.028, 0.135, 0.062], s: [0.016, 0.02, 0.01], c: '#FFFFFF' }, 7);
        g.cyl(0.042, 0.042, 0.03, { at: [0, 0.5, 0], c: soft('#FFC24A') }, 14);
      } },
      { mat: CLEAR, build: g => { g.capsule(0.042, 0.33, { at: [0, 0.31, 0], c: '#CFEAFF' }, 14); g.ball(0.092, { at: [0, 0.105, 0], c: '#CFEAFF' }, 18); } },
      { mat: LIT, build: g => { g.capsule(0.006, 0.15, { at: [-0.024, 0.36, 0.036], c: '#FFFFFF' }, 6); } },
    ],
  },

  syrup: {
    parts: [
      { build: (g, c = '#C2467E') => {
        g.turned([[0.085, 0], [0.105, 0.012], [0.108, 0.19], [0.085, 0.235], [0.045, 0.26], [0.042, 0.285]], { at: [-0.05, 0, 0], c: { y: [shade(c, 0.18), lighten(c, 0.24)] } }, 22, 2); g.cyl(0.054, 0.054, 0.07, { at: [-0.05, 0.315, 0], c: soft('#FFF3DC') }, 16); for (let i = 0; i < 7; i++) g.box(0.007, 0.056, 0.006, { at: [-0.05 + Math.sin(-1.2 + i * 0.4) * 0.054, 0.312, Math.cos(-1.2 + i * 0.4) * 0.054], c: '#E3CDB4' }, 0);
        // the label goes round the bottle
        g.add(new THREE.CylinderGeometry(0.111, 0.111, 0.125, 12, 1, true, -0.95, 1.9), { at: [-0.05, 0.1, 0], c: CREAM }); for (const y of [0.044, 0.156]) g.add(new THREE.CylinderGeometry(0.1125, 0.1125, 0.012, 12, 1, true, -0.95, 1.9), { at: [-0.05, y, 0], c: '#F7B53C' });
        g.blade([[-0.09, 0.075, 0.117], [-0.055, 0.1, 0.121], [-0.012, 0.135, 0.116]], t => 0.03 * Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.9)), 0.005, { c: soft('#5FBF6E', 0.05, 0.1) }, 8, [0, 0, 1]); stick(g, [-0.1, 0.066, 0.115], [-0.03, 0.118, 0.126], 0.0035, '#2F8F5A');
        g.ball(1, { at: [-0.115, 0.21, 0.068], rot: [0, -0.8, 0.2], s: [0.01, 0.024, 0.008], c: '#FFFFFF' }, 7);
        // the spoon with its dose
        g.ball(1, { at: [0.15, 0.028, 0.11], s: [0.056, 0.024, 0.044], c: soft('#C3CDF2', 0.2) }, 14); g.ball(1, { at: [0.15, 0.036, 0.112], s: [0.046, 0.02, 0.036], c: lighten(c, 0.2) }, 12); g.taper([[0.19, 0.032, 0.1], [0.27, 0.05, 0.06], [0.34, 0.04, 0.02]], t => 0.01 + t * 0.007, { c: soft('#C3CDF2', 0.2) }, 6, 6);
      } },
    ],
  },
};
