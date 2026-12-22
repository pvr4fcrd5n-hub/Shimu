/** Places of the film about cacao: the shady grove, two cities of long ago and a kitchen with a hearth. */
import type { Geo } from '../../kit/geo';
import { TAU, hash01, lerp, smoothstep } from '../../kit/math';
import { lighten, mix, shade, type ColorLike } from '../../kit/palette';
import { WHITE, backCard, bumps, lerpC, noise2, panel, ridge, type SetMaker } from '../paperKit';
import { cut, halo, longCloud, strip } from '../lunaria/kit';
import { flames } from './lifeCacao';
import { glow, grass, marigold, paperLeaf, put, type P2 } from './lifeKit';
import { patch } from './lifeSets';

/** A banana plant: long torn leaves from one point. */
function banana(g: Geo, x: number, y: number, h: number, c: ColorLike, z: number): void {
  strip(g, [[x, y], [x + 0.01, y + h * 0.5]], t => h * 0.05 * (1 - t * 0.3), mix(c, '#D9C98A', 0.4), z - 0.004, { edge: 0.008, n: 6 });
  for (const [a, L, i] of [[-1.35, 0.62, 0], [1.3, 0.62, 1], [-0.85, 0.72, 2], [0.8, 0.74, 3], [-0.35, 0.78, 4], [0.3, 0.8, 5]] as const) paperLeaf(g, x, y + h * 0.42, a, h * L, h * 0.1, i % 2 ? c : lighten(c, 0.1), z + 0.002 + i * 0.003, { mid: 0.5, edge: 0.008 });
}
/** Under the big trees where cacao likes to grow. */
const cacaotal: SetMaker = (f, _time, seed) => {
  const { hw, back } = f;
  return {
    light: { color: '#F2F6D2', k: 0.98 },
    ground: (x, z) => { const c = lerpC('#8A9E5E', '#B2C47A', patch(x * hw, z)); c.lerp(lerpC('#A8744E', '#CC9A6C', noise2(x * 12, z * 12)), smoothstep(0.36, 0.7, patch(x + 2, z, 2.6)) * 0.75); return c.lerp(lerpC('#F2EFA8', '#FFFFFF', 0), smoothstep(0.66, 0.86, noise2(x * hw * 5, z * 5 + 3)) * 0.42); },
    panels: [
      backCard(f, ['#EFF6C6', '#B9E3B8', '#6FC0B4'], { arch: 0.17, deco: g => {
        for (const [x, w, l] of [[-0.42, 0.12, 0.8], [0.0, 0.18, 0.86], [0.4, 0.1, 0.74]] as const) g.extrude([[x * hw - w * 0.4, back * 0.9], [x * hw + w * 0.4, back * 0.9], [x * hw + w * 1.4 - 0.14, back * (0.9 - l)], [x * hw - w - 0.14, back * (0.9 - l)]], 0.003, { at: [0, 0, 0.006], c: { y: ['#C9E8B4', '#F2F7C4'] } }, 0);
        for (const [x, w] of [[-0.74, 0.05], [-0.24, 0.035], [0.26, 0.04], [0.7, 0.055]] as const) g.extrude([[x * hw - w * 1.3, 0], [x * hw + w * 1.3, 0], [x * hw + w * 0.7, back * 0.9], [x * hw - w * 0.7, back * 0.9]], 0.004, { at: [0, 0, 0.012], c: { y: ['#6FA886', '#8FC49A'] } }, 0);
      } }),
      panel(-0.9, g => { // the leafy roof of the forest
        const n = 24; for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const x = lerp(-0.95, 0.95, (i + k * 0.5) / n) * hw, top = back - 0.03 - 0.16 * Math.pow(Math.abs(x) / hw, 2.4); g.ball(1, { at: [x, top - 0.05 - k * 0.055 - hash01(i * 3.3 + k) * 0.06, k * 0.012], s: [0.085, 0.065, 0.008], c: k ? ['#5FAE78', '#7FC48A', '#6FBA7E'][i % 3]! : '#4F9A70' }, 12); }
        ridge(g, hw, bumps(seed + 3, 0.05, back * 0.2), { y: ['#6FB07E', '#A3D49A'] });
      }),
      panel(-0.78, g => { banana(g, -hw * 0.66, 0.02, back * 0.62, '#6FBF6A', 0); banana(g, hw * 0.68, 0.02, back * 0.56, '#7FC874', 0); ridge(g, hw, bumps(seed + 8, 0.02, 0.07), { y: ['#6FAE66', '#9BCF80'] }, 0.03); }),
      panel(-0.64, g => {
        for (const [x, r, c, s] of [[-0.93, 0.34, '#4F9E66', 1], [0.94, 0.36, '#4F9E66', -1]] as const) for (let i = 0; i < 7; i++) paperLeaf(g, x * hw, 0.02, s * (-1.15 + i * 0.36), r * (0.8 + 0.4 * hash01(i * 3.7)), r * 0.13, i % 2 ? c : lighten(c, 0.14), 0.002 * i, { edge: 0.008 });
        grass(g, -hw, hw, 40, 0.1, '#7FB868', 0.03, seed);
        for (const [x, y] of [[-0.72, 0.1], [0.76, 0.12], [-0.84, 0.2]] as const) for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.ball(1, { at: [x * hw + Math.cos(a) * 0.03, y + Math.sin(a) * 0.03, 0.04], s: [0.022, 0.022, 0.005], c: '#FF8A6E' }, 8); }
      }),
    ],
  };
};

/** A pyramid of steps with a stair in front. */
function pyramid(g: Geo, x: number, y: number, w: number, h: number, n: number, c: [string, string], stair: ColorLike, z: number): number {
  const top = 0.42, P: P2[] = [];
  for (let i = 0; i < n; i++) { const a = lerp(1, top, i / n) * w; P.push([a, (h * i) / n], [a * 0.985, (h * (i + 1)) / n]); }
  const L = P.map(([a, b]): P2 => [x - a, y + b]).reverse(), R = P.map(([a, b]): P2 => [x + a, y + b]);
  g.extrude([...R, ...L].map(([a, b]): P2 => [x + (a - x) * 1.02 + Math.sign(a - x) * 0.008, b + 0.012]), 0.01, { at: [0, 0, z - 0.008], c: WHITE }, 0); g.extrude([...R, ...L], 0.012, { at: [0, 0, z], c: { y: c } }, 0);
  for (let i = 1; i < n; i++) { const a = lerp(1, top, i / n) * w; g.box(a * 2.06, 0.012, 0.012, { at: [x, y + (h * i) / n, z + 0.004], c: lighten(c[1], 0.3) }, 0); }
  g.extrude([[x - w * 0.24, y], [x + w * 0.24, y], [x + w * 0.17, y + h], [x - w * 0.17, y + h]], 0.012, { at: [0, 0, z + 0.01], c: stair }, 0);
  for (let i = 0; i < n * 3; i++) { const u = (i + 0.5) / (n * 3); g.box(w * lerp(0.42, 0.29, u), 0.005, 0.006, { at: [x, y + h * u, z + 0.018], c: shade(stair, 0.16) }, 0); }
  return y + h;
}
/** Long ago: day = a city of the Mayas in the forest; sunset = the market of the Mexicas by the lake, under the volcanoes. */
const ancient: SetMaker = (f, time, seed) => {
  const { hw, back } = f, maya = time === 'day';
  const stall = (g: Geo, x: number, w: number, h: number, c: string, z: number): void => {
    for (const s of [-1, 1]) g.box(0.016, h, 0.012, { at: [x + s * w * 0.46, h / 2, z - 0.004], c: '#A86C42' }, 0);
    cut(g, [[x - w * 0.55, h * 0.86], [x + w * 0.55, h * 0.86], [x + w * 0.44, h * 1.12], [x - w * 0.44, h * 1.12]], [shade(c, 0.06), lighten(c, 0.2)], z + 0.004, { edge: 0.008 }); for (const q of [-0.3, 0, 0.3]) g.extrude([[x + (q - 0.07) * w, h * 0.86], [x + (q + 0.07) * w, h * 0.86], [x + (q * 0.82 + 0.055) * w, h * 1.12], [x + (q * 0.82 - 0.055) * w, h * 1.12]], 0.005, { at: [0, 0, z + 0.012], c: '#FFF3DC' }, 0);
    cut(g, [[x - w * 0.5, 0], [x + w * 0.5, 0], [x + w * 0.46, h * 0.3], [x - w * 0.46, h * 0.3]], ['#C98F5E', '#E8BC86'], z + 0.006, { edge: 0.006 });
    const fruit = ['#F2662E', '#8FC45E', '#F7C23C', '#D9483E', '#FFF0D0'];
    for (let i = 0; i < 9; i++) g.ball(1, { at: [x + (i - 4) * w * 0.1, h * 0.35 + (i % 2) * 0.012, z + 0.016], s: [w * 0.062, w * 0.062, 0.008], c: fruit[(i + Math.round(w * 40)) % 5]! }, 9);
  };
  return {
    light: maya ? { color: '#FFF6D8', k: 1 } : { color: '#FFE6CA', k: 0.98 },
    ground: (x, z) => {
      if (maya) { const c = lerpC('#8FC274', '#B6DE92', patch(x * hw, z)), d = Math.abs(x * hw - 0.05 * Math.sin(z * 3)) + (noise2(x * 8, z * 8) - 0.5) * 0.06; return c.lerp(lerpC('#F2E3C2', '#FFF6E2', noise2(x * 11, z * 11)), 1 - smoothstep(0.3, 0.42, d)); }
      const u = x * hw * 4 + 9, v = (z + 1) * 3.4, seam = Math.abs(u - Math.floor(u) - 0.5) > 0.47 || Math.abs(v - Math.floor(v) - 0.5) > 0.46 ? 1 : 0; return lerpC(lerpC('#EBC79A', '#F7DDB8', hash01(Math.floor(u) * 3.3 + Math.floor(v) * 7.1)), '#D9AE80', seam * 0.6);
    },
    fine: true,
    panels: maya ? [
      backCard(f, ['#F7F4CE', '#C2E9DC', '#7FCBE4'], { arch: 0.17, deco: g => { for (const [x, y, s] of [[-0.6, 0.86, 0.6], [0.62, 0.8, 0.75]] as const) longCloud(g, x * hw, y * back, s, '#FFFFFF', 0.01, false); for (const [r, c] of [[0.2, '#DDF1D6'], [0.14, '#F4F2B4']] as const) g.ball(1, { at: [hw * 0.36, back * 0.84, 0.005 + (0.2 - r) * 0.05], s: [r, r, 0.004], c }, 26); } }),
      panel(-0.9, g => {
        ridge(g, hw, bumps(seed + 4, 0.05, back * 0.24, 1.6), { y: ['#7FBF9A', '#A9DAB2'] });
        const y = pyramid(g, 0, back * 0.1, 0.62, back * 0.46, 7, ['#E2C7A0', '#FBEBCB'], '#F7DDB4', 0.02);
        // the temple on top with its tall comb of stone
        cut(g, [[-0.2, y], [0.2, y], [0.22, y + 0.12], [0.15, y + 0.17], [-0.15, y + 0.17], [-0.22, y + 0.12]], ['#D9603E', '#F08A5E'], 0.03, { edge: 0.01 }); for (const x of [-0.11, 0, 0.11]) g.box(0.05, 0.085, 0.01, { at: [x, y + 0.044, 0.04], c: '#6B3A34' }, 0);
        cut(g, [[-0.11, y + 0.17], [0.11, y + 0.17], [0.13, y + 0.3], [0.07, y + 0.33], [-0.07, y + 0.33], [-0.13, y + 0.3]], ['#EFD0A0', '#FFF0D0'], 0.026, { edge: 0.01 }); for (const x of [-0.06, 0, 0.06]) for (const k of [0.21, 0.265]) g.box(0.028, 0.03, 0.006, { at: [x, y + k, 0.034], c: '#4FA6A0' }, 0);
      }),
      panel(-0.76, g => {
        ridge(g, hw, x => 0.05 + 0.13 * smoothstep(0.32 * hw, hw, Math.abs(x)) + 0.012 * Math.sin(x * 13), { y: ['#5FA86E', '#8FD088'] });
        for (const [x, h] of [[-0.72, 0.62], [0.74, 0.7], [0.5, 0.4], [-0.48, 0.36]] as const) { strip(g, [[x * hw, 0.08], [x * hw + 0.03, 0.08 + h * back * 0.5], [x * hw, h * back]], () => 0.015, '#B08A68', 0.01, { edge: 0.006, n: 8 }); for (const a of [-2, -1.45, -0.9, -0.3, 0.3, 0.9, 1.45, 2]) paperLeaf(g, x * hw, h * back - 0.01, a, 0.21 * (0.6 + h * 0.7), 0.028, Math.abs(a) > 1.4 ? '#4F9E62' : '#74C274', 0.014 + Math.abs(a) * 0.003, { mid: 0.4, edge: 0.005, vein: false }); }
      }),
      panel(-0.63, g => { for (const [x, s] of [[-0.93, 1], [0.94, -1]] as const) for (let i = 0; i < 6; i++) paperLeaf(g, x * hw, 0.01, s * (-1.1 + i * 0.4), 0.3 + 0.1 * hash01(i), 0.06, i % 2 ? '#4F9E62' : '#86CC7C', 0.002 * i, { edge: 0.008 }); grass(g, -hw, -hw * 0.45, 16, 0.09, '#7FC46E', 0.03, 2); grass(g, hw * 0.45, hw, 16, 0.09, '#7FC46E', 0.03, 5); }),
    ] : [
      backCard(f, ['#FFE9B0', '#FFC79A', '#A99AE0'], { arch: 0.17, deco: g => {
        for (const [x, y, s] of [[-0.5, 0.88, 0.6], [0.34, 0.92, 0.6]] as const) longCloud(g, x * hw, y * back, s, '#FFE6D2', 0.008, false);
        // the two volcanoes with their snow
        const X = hw * 0.62, y0 = back * 0.3; cut(g, [[X - 0.42, y0], [X - 0.1, y0 + back * 0.36], [X - 0.03, y0 + back * 0.375], [X + 0.05, y0 + back * 0.36], [X + 0.4, y0]], ['#8E86C4', '#B4A4D6'], 0.012, { edge: 0.01 }); cut(g, [[X - 0.17, y0 + back * 0.27], [X - 0.1, y0 + back * 0.36], [X - 0.03, y0 + back * 0.375], [X + 0.05, y0 + back * 0.36], [X + 0.14, y0 + back * 0.27], [X + 0.07, y0 + back * 0.29], [X + 0.02, y0 + back * 0.25], [X - 0.05, y0 + back * 0.29], [X - 0.1, y0 + back * 0.255]], '#FFFDF6', 0.02, { edge: 0 });
        const Y = -hw * 0.6; cut(g, [[Y - 0.5, y0], [Y - 0.34, y0 + back * 0.17], [Y - 0.2, y0 + back * 0.2], [Y - 0.08, y0 + back * 0.27], [Y + 0.08, y0 + back * 0.25], [Y + 0.24, y0 + back * 0.17], [Y + 0.46, y0]], ['#8E86C4', '#B4A4D6'], 0.012, { edge: 0.01 }); cut(g, [[Y - 0.3, y0 + back * 0.165], [Y - 0.2, y0 + back * 0.2], [Y - 0.08, y0 + back * 0.27], [Y + 0.08, y0 + back * 0.25], [Y + 0.2, y0 + back * 0.17], [Y + 0.02, y0 + back * 0.2], [Y - 0.12, y0 + back * 0.17]], '#FFFDF6', 0.02, { edge: 0 });
      } }),
      panel(-0.91, g => { // the lake with its canoes and gardens
        g.extrude([[-hw * 0.98, 0], [hw * 0.98, 0], [hw * 0.98, back * 0.34], [-hw * 0.98, back * 0.34]], 0.01, { c: { y: ['#5FB0C4', '#A9D6DA'] } }, 0); g.box(hw * 1.96, 0.014, 0.012, { at: [0, back * 0.34, 0], c: '#E2F2E8' }, 0);
        for (let i = 0; i < 9; i++) { const x = lerp(-0.92, 0.92, i / 8) * hw; if (Math.abs(x) < 0.3) continue; for (let k = 0; k < 4; k++) g.ball(1, { at: [x + (k - 1.5) * 0.035, back * 0.345 + 0.02 + (k % 2) * 0.012, 0.01], s: [0.026, 0.026, 0.005], c: k % 2 ? '#6FB46E' : '#8FCB7E' }, 8); }
      }),
      panel(-0.84, g => { // the great temple, with its two shrines
        const y = pyramid(g, 0, back * 0.12, 0.56, back * 0.36, 5, ['#E8A07A', '#FBD9B4'], '#FFEBCF', 0);
        for (const [s, c] of [[-1, '#3F8FC4'], [1, '#D9483E']] as const) { const x = s * 0.115; g.box(0.19, 0.14, 0.012, { at: [x, y + 0.07, 0.006], c: '#FFF3DC' }, 0); g.box(0.06, 0.1, 0.01, { at: [x, y + 0.05, 0.014], c: '#6B3A44' }, 0); cut(g, [[x - 0.105, y + 0.14], [x + 0.105, y + 0.14], [x + 0.08, y + 0.31], [x - 0.08, y + 0.31]], [shade(c, 0.08), lighten(c, 0.2)], 0.01, { edge: 0.008 }); for (const q of [-0.05, 0, 0.05]) g.ball(1, { at: [x + q, y + 0.225, 0.02], s: [0.014, 0.014, 0.004], c: '#FFF3DC' }, 8); }
        ridge(g, hw, () => back * 0.13, { y: ['#D9A87E', '#EFC79E'] }, 0.024, 6);
      }),
      panel(-0.7, g => { stall(g, -hw * 0.78, 0.4, 0.42, '#D9568E', 0); stall(g, hw * 0.8, 0.4, 0.45, '#3FA6A0', 0); stall(g, -hw * 0.36, 0.27, 0.31, '#F2A03C', -0.006); stall(g, hw * 0.4, 0.27, 0.32, '#8E6BC4', -0.006); for (const x of [-0.97, 0.985]) { g.turned([[0, 0], [0.07, 0.01], [0.1, 0.09], [0.06, 0.17], [0.07, 0.2]], { at: [x * hw, 0, 0.04], s: [1, 1, 0.3], c: { y: ['#B5542E', '#E8955E'] } }, 14, 3); } }),
    ],
  };
};

/** A kitchen of the village with its hearth: adobe walls, clay pots, a window to the hills. */
const cocina: SetMaker = (f, time, seed) => {
  const { hw, back } = f, w = hw * 0.965, night = time === 'night', T = (c: ColorLike): ReturnType<typeof mix> => mix(c, '#5A3A7E', night ? 0.2 : 0);
  return {
    fine: true,
    light: night ? { color: '#FFD6A4', k: 0.9 } : { color: '#FFEFD0', k: 1 },
    ground: (x, z) => { const u = x * hw * 3.2 + 9, v = (z + 1) * 2.7, i = Math.floor(u + (Math.floor(v) % 2) * 0.5), j = Math.floor(v), uu = u + (j % 2) * 0.5, seam = Math.abs(uu - i - 0.5) > 0.465 || Math.abs(v - j - 0.5) > 0.46 ? 1 : 0; return lerpC(lerpC(T('#B5663E'), T('#D08A5C'), hash01(i * 3.1 + j * 7.3)), T('#8E4E34'), seam * 0.6); },
    panels: [
      backCard(f, [T('#F7D6A2'), T('#F2C68C'), T('#E0AC74')], { arch: 0.06, deco: g => {
        for (let i = 0; i < 26; i++) { const x = (hash01(i * 3.3) * 2 - 1) * w * 0.94, y = back * lerp(0.36, 0.94, hash01(i * 7.7)); g.box(0.16, 0.055, 0.003, { at: [x, y, 0.002], c: T(i % 2 ? '#EDBE84' : '#F9DCAE') }, 0); }
        g.box(w * 1.98, back * 0.3, 0.008, { at: [0, back * 0.15, 0.002], c: T('#D9764E') }, 0); g.box(w * 1.98, 0.016, 0.012, { at: [0, back * 0.3, 0.006], c: T('#FFF0D6') }, 0);
        // window with hills, or stars
        const wx = -hw * 0.5, wy = back * 0.62; g.box(0.5, 0.44, 0.012, { at: [wx, wy, 0.008], c: T('#A86C42') }, 0); g.box(0.4, 0.34, 0.012, { at: [wx, wy, 0.016], c: { y: night ? ['#6A6CC8', '#2F3480'] : ['#DDF4FF', '#8FD2F6'] }, glow: 0.12 }, 0);
        if (night) { for (let i = 0; i < 9; i++) g.star(0.01 + hash01(i * 3.3) * 0.008, 0.004, { at: [wx + (hash01(i * 7.7) - 0.5) * 0.34, wy + (hash01(i * 4.1) - 0.4) * 0.26, 0.026], c: '#FFF3C4', glow: 0.9 }); g.ball(1, { at: [wx + 0.1, wy + 0.08, 0.026], s: [0.036, 0.036, 0.004], c: '#FFF1C6', glow: 0.9 }, 14); } else for (const [dx, r] of [[-0.12, 0.1], [0.05, 0.13], [0.16, 0.09]] as const) g.ball(1, { at: [wx + dx * 0.8, wy - 0.17 + r * 0.3, 0.024], s: [r * 0.75, r * 0.6, 0.004], c: '#8FCB86' }, 14);
        for (const [a, b] of [[0.016, 0.34], [0.4, 0.016]] as const) g.box(a, b, 0.008, { at: [wx, wy, 0.032], c: T('#A86C42') }, 0);
        // a rail with pots and dry flowers
        const ry = back * 0.86; g.box(hw * 1.0, 0.026, 0.016, { at: [hw * 0.38, ry, 0.014], c: T('#8E5836') }, 0);
        for (const [x, r, c] of [[0.02, 0.06, '#C9683E'], [0.24, 0.05, '#E2955E'], [0.72, 0.065, '#B5542E'], [0.88, 0.05, '#D98A4E']] as const) { const X = hw * x; g.box(0.007, 0.06, 0.006, { at: [X, ry - 0.035, 0.02], c: T('#7A4A34') }, 0); g.ball(1, { at: [X, ry - 0.11, 0.024], s: [r * 1.1, r, 0.02], c: { y: [T(shade(c, 0.12)), T(lighten(c, 0.14))] } }, 16); g.box(r * 1.35, 0.018, 0.02, { at: [X, ry - 0.11 + r * 0.8, 0.03], c: T(lighten(c, 0.24)) }, 0.004); }
        for (let i = 0; i < 6; i++) marigold(g, hw * 0.48 + (i % 2) * 0.05 - 0.025, ry - 0.05 - i * 0.034, 0.034, 0.03, T(i % 2 ? '#FF9E2C' : '#FFC23C'));
      } }),
      panel(-0.88, g => { // roof beams
        for (let i = 0; i < 9; i++) { const x = lerp(-0.9, 0.9, i / 8) * hw; g.cyl(0.034, 0.034, 0.03, { at: [x, back * 0.955, 0], rot: [Math.PI / 2, 0, 0], c: T('#8E5836') }, 14); } g.box(w * 1.96, 0.03, 0.012, { at: [0, back * 0.985, -0.01], c: T('#A86C42') }, 0);
      }),
      panel(-0.76, g => { // the hearth, with its fire
        const x = hw * 0.56, W = Math.min(0.46, hw * 0.42), H = 0.36; g.box(W * 2 + 0.03, H + 0.015, 0.012, { at: [x, H / 2, -0.008], c: WHITE }, 0); g.box(W * 2, H, 0.012, { at: [x, H / 2, 0], c: { y: [T('#C9704A'), T('#F0A070')] } }, 0); g.box(W * 2 + 0.05, 0.045, 0.02, { at: [x, H, 0.006], c: T('#FFF0D6') }, 0.004);
        const arch = (e: number): P2[] => [[-0.15 - e, 0.04], [-0.15 - e, 0.14], ...Array.from({ length: 11 }, (_, i): P2 => { const a = Math.PI - (i / 10) * Math.PI; return [Math.cos(a) * (0.15 + e), 0.14 + Math.sin(a) * (0.11 + e)]; }), [0.15 + e, 0.14], [0.15 + e, 0.04]];
        g.extrude(put(arch(0.025), x, 0), 0.01, { at: [0, 0, 0.01], c: T('#FFF0D6') }, 0); g.extrude(put(arch(0), x, 0), 0.01, { at: [0, 0, 0.016], c: '#5A2E2E' }, 0);
        const F = g.vertexCount; flames(g, 0.09, 0.17); for (let i = F; i < g.vertexCount; i++) { g.pos[i * 3]! += x; g.pos[i * 3 + 1]! += 0.045; g.pos[i * 3 + 2]! += 0.03; }
        for (const [dx, r, c] of [[-0.6, 0.075, '#B5542E'], [0.05, 0.1, '#C9683E'], [0.66, 0.07, '#E2955E']] as const) { g.ball(1, { at: [x + dx * W, H + 0.02 + r * 0.85, 0.02], s: [r * 1.15, r, 0.03], c: { y: [T(shade(c, 0.14)), T(lighten(c, 0.14))] } }, 18); g.box(r * 1.5, 0.02, 0.03, { at: [x + dx * W, H + 0.02 + r * 1.7, 0.026], c: T(lighten(c, 0.26)) }, 0.004); }
      }),
      glow(-0.7, g => halo(g, f, [hw * 0.56, 0.16, 0], night ? 0.6 : 0.42, '#FF9A3E', night ? 0.4 : 0.22)),
      panel(-0.68, g => { // baskets and a big jar in the corner
        const X = -hw * 0.88; g.turned([[0, 0], [0.1, 0.01], [0.16, 0.14], [0.14, 0.27], [0.08, 0.34], [0.1, 0.38]], { at: [X, 0, 0], s: [1, 1, 0.3], c: { y: [T('#B5542E'), T('#E8955E')] } }, 20, 4); cut(g, [[X + 0.14, 0], [X + 0.38, 0], [X + 0.42, 0.16], [X + 0.1, 0.16]], [T('#C98F4E'), T('#EBC284')], 0.02, { edge: 0.008 }); for (let i = 0; i < 3; i++) g.box(0.27, 0.006, 0.004, { at: [X + 0.26, 0.04 + i * 0.04, 0.03], c: T('#A8723C') }, 0); for (let i = 0; i < 7; i++) g.ball(1, { at: [X + 0.15 + i * 0.037, 0.17 + (i % 2) * 0.014, 0.026], s: [0.026, 0.034, 0.012], c: T(['#F2A02E', '#E8662E', '#C9443E'][i % 3]!) }, 9);
      }),
    ],
  };
};

export const OLD_SETS = { cacaotal, ancient, cocina };
