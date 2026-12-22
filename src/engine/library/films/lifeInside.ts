/** Places of the films about the heart and the bottle: inside the body, a river of blood, the lungs, and the recycling plant. */
import type { Geo } from '../../kit/geo';
import { hash01, lerp, smoothstep } from '../../kit/math';
import { lighten, mix, shade, type ColorLike } from '../../kit/palette';
import { WHITE, backCard, curve, lerpC, noise2, panel, ridge, type Panel, type SetMaker } from '../paperKit';
import { VEIL, band, cut, longCloud, strip } from '../lunaria/kit';
import { arrows } from './lifeBottle';
import type { P2 } from './lifeKit';
import { patch } from './lifeSets';

/** A small red cell of card. */
function disc(g: Geo, x: number, y: number, r: number, z: number, c: ColorLike): void { g.ball(1, { at: [x, y, z - 0.004], s: [r + 0.008, r + 0.008, 0.005], c: WHITE }, 16); g.ball(1, { at: [x, y, z], s: [r, r, 0.007], c: { y: [shade(c, 0.06), lighten(c, 0.12)] } }, 18); g.ball(1, { at: [x, y, z + 0.006], s: [r * 0.5, r * 0.5, 0.004], c: shade(c, 0.1) }, 14); }
/** Branches like those of a tree, that get thinner. */
function branches(g: Geo, x: number, y: number, a: number, L: number, w: number, c: ColorLike, z: number, deep: number, seed: number): void {
  const x1 = x + Math.sin(a) * L, y1 = y + Math.cos(a) * L, m: P2 = [(x + x1) / 2 + Math.cos(a) * L * 0.1 * (hash01(seed) - 0.5) * 3, (y + y1) / 2];
  strip(g, [[x, y], m, [x1, y1]], t => w * (1 - t * 0.35), c, z, { edge: 0.007, n: 10 });
  if (deep > 0) for (const s of [-1, 1]) branches(g, x1, y1, a + s * (0.42 + 0.25 * hash01(seed + s)), L * 0.74, w * 0.62, c, z + 0.001, deep - 1, seed * 1.7 + s);
}

/** Inside the chest: a warm pink cave with the two rivers of blood on its sides. */
const insides: SetMaker = (f, _time, seed) => {
  const { hw, back } = f;
  return {
    light: { color: '#FFE9E2', k: 1 },
    ground: (x, z) => { const d = Math.hypot(x * hw, (z - 0.05) * 0.74), c = lerpC('#F29AA6', '#FFC4C2', patch(x * hw, z, 2.4)); return c.lerp(lerpC('#FFE6DA', '#FFFFFF', 0), (1 - smoothstep(0.2, 0.75, d)) * 0.62); },
    panels: [
      backCard(f, ['#FFD9CC', '#F7A9B4', '#C4688E'], { arch: 0.17, deco: g => { for (const [r, k] of [[0.62, 0.16], [0.47, 0.3], [0.32, 0.5]] as const) g.ball(1, { at: [0, back * 0.52, 0.004 + (0.62 - r) * 0.012], s: [r * Math.min(1, hw), r, 0.003], c: mix('#F7A9B4', '#FFE9DC', k) }, 40); for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1, x = s * hw * lerp(0.4, 0.9, hash01(seed + i * 3.3)), y = back * lerp(0.2, 0.82, hash01(i * 7.1)); g.ball(1, { at: [x, y, 0.014], s: [0.02 + hash01(i) * 0.022, 0.02 + hash01(i) * 0.022, 0.003], c: '#FBC2C6' }, 12); } } }),
      panel(-0.88, g => { for (const [x, a, c, s] of [[-0.62, -0.12, '#A85A80', 3.1], [0.62, 0.12, '#E8566A', 5.3]] as const) branches(g, x * hw, 0, a, back * 0.3, 0.036, c, 0.004, 3, s); }),
      panel(-0.74, g => { for (const d of [-1, 1]) cut(g, ([[1, 0], [1, back * 0.86], [0.92, back * 0.8], [0.84, back * 0.55], [0.86, back * 0.34], [0.74, back * 0.16], [0.56, 0.03], [0.52, 0]] as P2[]).map(([x, y]): P2 => [x * hw * d, y]), ['#D9607E', '#F2949E'], 0, { edge: 0.016 }); }),
      panel(-0.62, g => { ridge(g, hw, x => 0.02 + 0.13 * smoothstep(0.42 * hw, hw, Math.abs(x)) + 0.012 * Math.sin(x * 10), { y: ['#C94E70', '#F0868E'] }); for (const [x, y, r, c] of [[-0.86, 0.24, 0.05, '#C25E80'], [-0.68, 0.13, 0.036, '#C25E80'], [0.88, 0.25, 0.052, '#F0566A'], [0.7, 0.13, 0.036, '#F0566A']] as const) disc(g, x * hw, y, r, 0.02, c); }),
    ],
  };
};

/** day = a river of blood seen from inside; sunset = the lungs, with their little bubbles of air. */
const vessel: SetMaker = (f, time, seed) => {
  const { hw, back } = f, lungs = time !== 'day';
  const ring = (z: number, k: number, c: [string, string]): Panel => panel(z, g => { // the wall of the tunnel: a frame with a wavy hole
    const cy = back * 0.47, N = 40, inn: P2[] = []; for (let i = 0; i <= N; i++) { const a = Math.PI * 1.12 - (i / N) * Math.PI * 1.24, w = 1 + 0.035 * Math.sin(a * 7 + k * 9); inn.push([Math.cos(a) * hw * k * w, Math.max(0.0, cy + Math.sin(a) * back * 0.46 * k * 1.12 * w)]); }
    const top = (x: number): number => back - 0.02 - 0.16 * Math.pow(Math.min(1, Math.abs(x) / hw), 2.4);
    for (const [e, col, dz] of [[0.016, WHITE, -0.008], [0, null, 0]] as const) { const I = inn.map(([x, y]): P2 => { const d = Math.hypot(x, y - cy) || 1; return [x - (x / d) * e, Math.max(0, y - ((y - cy) / d) * e)]; }); g.extrude([[-hw, 0], ...curve(hw, top, 26), [hw, 0], [I[N]![0], 0], ...I.slice().reverse(), [I[0]![0], 0]], 0.012, { at: [0, 0, dz], c: col ?? { y: c } }, 0); }
  });
  if (lungs) return {
    light: { color: '#FFF0EC', k: 1 },
    ground: (x, z) => lerpC(lerpC('#F7B4C0', '#FFD9DA', patch(x * hw, z, 2.6)), '#E4F6FF', smoothstep(0.55, 0.85, patch(x + 4, z, 3.6)) * 0.7),
    panels: [
      backCard(f, ['#FFE9E6', '#F9C6D0', '#9CCDEB'], { arch: 0.17, deco: g => { for (let i = 0; i < 18; i++) { const x = (hash01(seed + i * 3.7) * 2 - 1) * hw * 0.86, y = back * lerp(0.4, 0.9, hash01(i * 5.3)), r = 0.018 + hash01(i * 2.1) * 0.03; g.ball(1, { at: [x, y, 0.01], s: [r, r, 0.003], c: '#DDF4FF' }, 12); g.ball(1, { at: [x - r * 0.3, y + r * 0.3, 0.014], s: [r * 0.3, r * 0.2, 0.002], c: '#FFFFFF' }, 6); } } }),
      panel(-0.88, g => { // the pipe where the air comes in, and its branches with bunches at the ends
        const T = (P: P2[], w: number): void => strip(g, P, t => w * (1 - t * 0.35), ['#F2B8A8', '#FFE2D2'], 0, { edge: 0.012, n: 16 });
        T([[0, back * 0.95], [0.01, back * 0.8], [0, back * 0.7]], 0.075); for (let i = 0; i < 6; i++) g.box(0.13, 0.011, 0.008, { at: [0, back * (0.73 + i * 0.036), 0.01], c: '#E89A8E' }, 0.002);
        const grape = (x: number, y: number, s: number, k: number): void => { for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 0.115 * s * Math.sqrt((i + 0.4) / 11), R = 0.05 * s; g.ball(1, { at: [x + Math.cos(a) * r, y + Math.sin(a) * r * 0.9, 0.014 + i * 0.0006], s: [R + 0.007, R + 0.007, 0.006], c: WHITE }, 12); } for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 0.115 * s * Math.sqrt((i + 0.4) / 11), R = 0.05 * s; g.ball(1, { at: [x + Math.cos(a) * r, y + Math.sin(a) * r * 0.9, 0.024 + i * 0.0006], s: [R, R, 0.007], c: { y: [k % 2 ? '#F08CA6' : '#F59CB0', '#FFD2DC'] } }, 12); } };
        for (const s of [-1, 1]) { T([[0, back * 0.72], [s * hw * 0.24, back * 0.64], [s * hw * 0.46, back * 0.55]], 0.055); T([[s * hw * 0.4, back * 0.58], [s * hw * 0.62, back * 0.6], [s * hw * 0.74, back * 0.68]], 0.034); T([[s * hw * 0.42, back * 0.56], [s * hw * 0.56, back * 0.42], [s * hw * 0.7, back * 0.36]], 0.034); T([[s * hw * 0.24, back * 0.64], [s * hw * 0.3, back * 0.48], [s * hw * 0.3, back * 0.38]], 0.03); grape(s * hw * 0.78, back * 0.72, 1.15, 0); grape(s * hw * 0.76, back * 0.35, 1.25, 1); grape(s * hw * 0.32, back * 0.33, 1.05, 0); }
      }),
      panel(-0.68, g => { ridge(g, hw, x => 0.03 + 0.12 * smoothstep(0.42 * hw, hw, Math.abs(x)), { y: ['#E07A96', '#F9B4C0'] }); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const x = s * hw * lerp(0.6, 0.95, hash01(i * 3.1)), y = 0.06 + 0.12 * hash01(i * 7.7), r = 0.05 + hash01(i) * 0.03; g.ball(1, { at: [x, y, 0.014 + i * 0.001], s: [r + 0.008, r + 0.008, 0.005], c: WHITE }, 12); g.ball(1, { at: [x, y, 0.022 + i * 0.001], s: [r, r, 0.007], c: { y: ['#F08CA6', '#FFD2DC'] } }, 14); } }),
      { ...panel(-0.5, g => { for (let i = 0; i < 9; i++) { const x = (hash01(i * 5.7) * 2 - 1) * hw * 0.8, y = back * lerp(0.2, 0.7, hash01(i * 3.9)), r = 0.022 + hash01(i * 2.3) * 0.022; g.ball(r, { at: [x, y, 0], c: { y: ['#A9E0FA', '#F2FBFF'] } }, 12); } }, 1.6), mat: VEIL },
    ],
  };
  return {
    light: { color: '#FFDCD2', k: 0.96 },
    ground: (x, z) => { const w = Math.sin(x * 5 + Math.sin(z * 7) * 1.4 + z * 2); const c = lerpC('#D9486A', '#F07A86', patch(x * hw, z, 2.8)); return c.lerp(lerpC('#FFB4AE', '#FFFFFF', 0), smoothstep(0.7, 1, w) * 0.42); },
    panels: [
      backCard(f, ['#FFB9A8', '#F2768A', '#B53E6A'], { arch: 0.17, deco: g => { for (const [r, k] of [[0.42, 0.25], [0.3, 0.5], [0.18, 0.8]] as const) g.ball(1, { at: [0, back * 0.47, 0.004 + (0.42 - r) * 0.014], s: [r * hw * 1.1, r, 0.003], c: mix('#F2768A', '#FFE2CC', k) }, 36); } }),
      { ...panel(-0.93, g => { for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 0.05 + 0.3 * Math.sqrt(i / 12); disc(g, Math.cos(a) * r * hw * 1.1, back * 0.47 + Math.sin(a) * r, 0.018 + r * 0.06, i * 0.001, '#EE5A6C'); } }, 0.9) },
      ring(-0.86, 0.6, ['#E05A78', '#F58E98']), ring(-0.76, 0.78, ['#CC4468', '#EC7486']), ring(-0.64, 0.93, ['#B0355C', '#DA5C76']),
      { ...panel(-0.58, g => { for (const [x, y, r] of [[-0.72, 0.7, 0.07], [0.76, 0.62, 0.08], [-0.82, 0.3, 0.09], [0.62, 0.86, 0.05], [0.84, 0.24, 0.07], [-0.5, 0.88, 0.045]] as const) disc(g, x * hw, y * back, r, 0, '#F0566A'); }, 1.4) },
    ],
  };
};

/** The recycling plant: big windows, pipes, bales of bottles and green hills outside. */
const reciclaje: SetMaker = (f, _time, seed) => {
  const { hw, back } = f;
  return {
    fine: true,
    light: { color: '#FFF0DA', k: 0.96 },
    ground: (x, z) => { const u = x * hw * 2.6 + 9, v = (z + 1) * 2.1, seam = Math.abs(u - Math.floor(u) - 0.5) > 0.475 || Math.abs(v - Math.floor(v) - 0.5) > 0.47 ? 1 : 0, c = lerpC(lerpC('#A9B4C4', '#C6D0DA', hash01(Math.floor(u) * 3.1 + Math.floor(v) * 5.7)), '#8494AA', seam * 0.6); const s = z * 0.74; return s > 0.5 && s < 0.56 ? lerpC('#FFD04A', '#FFD04A', 0) : c.lerp(lerpC('#FFFFFF', '#FFFFFF', 0), noise2(x * 5, z * 5) * 0.2); },
    panels: [
      backCard(f, ['#EAD9B4', '#CFE0C4', '#8FC4BE'], { arch: 0.1, deco: g => {
        for (let i = 0; i < 9; i++) g.box(0.006, back * 0.9, 0.003, { at: [lerp(-0.92, 0.92, i / 8) * hw, back * 0.46, 0.003], c: '#B4CDB8' }, 0);
        for (const x of [-0.52, 0.52]) { const X = x * hw, W = Math.min(0.62, hw * 0.52), H = 0.44, Y = back * 0.62; g.box(W + 0.07, H + 0.07, 0.01, { at: [X, Y, 0.008], c: WHITE }, 0); g.box(W + 0.036, H + 0.036, 0.01, { at: [X, Y, 0.014], c: '#4FA08E' }, 0); g.box(W, H, 0.01, { at: [X, Y, 0.02], c: { y: ['#E4F8FF', '#8FD2F6'] } }, 0); g.extrude([[X - W / 2, Y - H / 2], [X + W / 2, Y - H / 2], [X + W / 2, Y - H * 0.18], [X + W * 0.12, Y - H * 0.05], [X - W * 0.2, Y - H * 0.24], [X - W / 2, Y - H * 0.12]], 0.004, { at: [0, 0, 0.028], c: { y: ['#7CC87C', '#A8E090'] } }, 0); longCloud(g, X + 0.02, Y + H * 0.22, 0.5, '#FFFFFF', 0.03, false); for (const k of [-1 / 6, 1 / 6]) g.box(0.012, H, 0.008, { at: [X + W * k, Y, 0.036], c: '#4FA08E' }, 0); g.box(W, 0.012, 0.008, { at: [X, Y, 0.036], c: '#4FA08E' }, 0); }
        g.ball(1, { at: [0, back * 0.8, 0.01], s: [0.125, 0.125, 0.008], c: WHITE }, 26); g.ball(1, { at: [0, back * 0.8, 0.016], s: [0.11, 0.11, 0.008], c: '#5FC48A' }, 26); arrows(g, 0, back * 0.8, 0.058, '#FFFFFF', 0.03);
      } }),
      panel(-0.88, g => { // pipes that go up
        for (const [P, c] of [[[[-0.98, 0.42], [-0.86, 0.42], [-0.86, 0.96]], '#F2A03C'], [[[0.98, 0.5], [0.87, 0.5], [0.87, 0.95]], '#5FA8D8'], [[[-0.98, 0.93], [0.0, 0.955], [0.98, 0.93]], '#9A8EC4']] as const) g.extrude(band(P.map(([x, y]): P2 => [x * hw, y * back]), () => 0.024, 20), 0.014, { c: { y: [shade(c, 0.08), lighten(c, 0.2)] } }, 0);
        for (const [x, y, c] of [[-0.86, 0.66, '#F2A03C'], [0.87, 0.72, '#5FA8D8'], [-0.4, 0.945, '#9A8EC4'], [0.4, 0.945, '#9A8EC4']] as const) g.box(0.068, 0.03, 0.02, { at: [x * hw, y * back, 0.004], c: lighten(c, 0.3) }, 0.004);
      }),
      panel(-0.72, g => { // bales of squeezed bottles
        const cs = ['#8FD6F0', '#BFEBFA', '#A9E4C6', '#DFF6FF', '#6FC4E8', '#C9E8F2'];
        const bale = (x: number, y: number, W: number, H: number, k: number): void => { g.box(W + 0.024, H + 0.02, 0.012, { at: [x, y + H / 2, -0.008], c: WHITE }, 0); g.box(W, H, 0.012, { at: [x, y + H / 2, 0], c: '#7FBCD8' }, 0); const n = Math.round(W / 0.05), m = Math.round(H / 0.05); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = hash01(seed + i * 3.1 + j * 7.7 + k); g.ball(1, { at: [x + (i - (n - 1) / 2) * (W / n), y + (j + 0.5) * (H / m), 0.008], rot: [0, 0, q * 3], s: [0.03, 0.019, 0.007], c: cs[Math.floor(q * 6) % 6]! }, 8); if (q > 0.84) g.ball(1, { at: [x + (i - (n - 1) / 2) * (W / n) + 0.01, y + (j + 0.5) * (H / m), 0.016], s: [0.011, 0.011, 0.004], c: ['#F2569A', '#FFC23C', '#3F8EDC'][i % 3]! }, 7); } for (const s of [-0.28, 0.28]) g.box(0.012, H + 0.01, 0.016, { at: [x + s * W, y + H / 2, 0.012], c: '#5A6A8E' }, 0); };
        bale(-hw * 0.86, 0, 0.32, 0.26, 1); bale(-hw * 0.88, 0.27, 0.28, 0.22, 2); bale(hw * 0.86, 0, 0.32, 0.25, 3); bale(-hw * 0.86 + 0.34, 0, 0.26, 0.2, 5); bale(hw * 0.9, 0.26, 0.24, 0.2, 7);
      }),
    ],
  };
};

export const INSIDE_SETS = { insides, vessel, reciclaje };
