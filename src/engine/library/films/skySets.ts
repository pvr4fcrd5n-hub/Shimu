/** The places of the films about the sky and the Earth. */
import type { SkySetId } from '../../../data/stories/films/sky';
import { rng, type Geo } from '../../kit/geo';
import type { TimeId } from '../../../data/stories/types';
import { TAU, lerp, smoothstep } from '../../kit/math';
import { lighten, shade, type ColorLike } from '../../kit/palette';
import { HALO, halo, longCloud, skyStars, strip } from '../lunaria/kit';
import { LIGHT, SKY, WHITE, at, backCard, bumps, circle, lerpC, noise2, onPath, panel, paperTree, ridge, scallop, sticker, type PageFormat, type Panel, type SetMaker } from '../paperKit';

const glow = (z: number, build: (g: Geo) => void): Panel => ({ ...panel(z, build), mat: HALO });

// ───────────────────────────── far away, among the stars ─────────────────────────────

interface Deep { sky: [string, string, string]; veils: [string, string][]; ground: [string, string, string]; light: { color: string; k: number }; warm: string }
/** `day` = violet and rosy (near the Sun), `sunset` = warm, `night` = deep blue, the most quiet one. */
const DEEP: Record<'day' | 'sunset' | 'night', Deep> = {
  day: { sky: ['#8B6FD6', '#4F45AE', '#29266F'], veils: [['#7E5CC8', '#B58CEC'], ['#5B4BB8', '#8E78DE'], ['#40389A', '#6A5CC4']], ground: ['#3A3490', '#5A4BB4', '#8468D0'], light: { color: '#EEE4FF', k: 0.98 }, warm: '#C78CFF' },
  sunset: { sky: ['#C070B4', '#6A4AAC', '#30276E'], veils: [['#C46AA8', '#F0A0C0'], ['#8450B4', '#B87CD6'], ['#4E3C9C', '#7C60C4']], ground: ['#44348E', '#6E4CAE', '#B070C0'], light: { color: '#FFE6EC', k: 0.98 }, warm: '#FF9CB8' },
  night: { sky: ['#4C62C4', '#2F3C94', '#191F5C'], veils: [['#3F5CC0', '#6C8EE4'], ['#35469E', '#5670CC'], ['#28337E', '#4356AC']], ground: ['#252E7C', '#36469E', '#5470C8'], light: { color: '#DDE6FF', k: 0.94 }, warm: '#6FA8FF' },
};
const cosmos: SetMaker = (f, time, seed) => {
  const { hw, back } = f, D = DEEP[time];
  return {
    light: D.light,
    ground: (x, z) => {
      // the page is deep sky too: long veils of dust that run across it
      const u = noise2(x * hw * 2.2 + z * 1.4 + 3, z * 4.6 - x * 1.2 + 8), v = noise2(x * hw * 5 + 2, z * 9 + x * 2);
      return lerpC(D.ground[0], D.ground[1], smoothstep(0.2, 0.75, u)).lerp(lerpC(D.ground[2], D.ground[2], 0), smoothstep(0.55, 0.95, u * 0.7 + v * 0.4) * 0.7);
    },
    panels: [
      backCard(f, D.sky, { arch: 0.17, deco: g => {
        skyStars(g, seed, 46, hw * 0.9, back * 0.2, back * 0.94, 0.008);
        // a far, far away city of stars
        const R = rng(seed + 9), gx = -hw * 0.62, gy = back * 0.8;
        for (let i = 0; i < 34; i++) { const a = i * 0.36, r = 0.012 + i * 0.0036, s = i % 2 ? 0 : Math.PI, k = 0.004 + R() * 0.006; g.ball(1, { at: [gx + Math.cos(a + s) * r * 1.25, gy + Math.sin(a + s) * r * 0.62, 0.01], s: [k, k, 0.003], c: i % 3 ? '#FFE9F6' : '#FFD98A', glow: 0.9 }, 5); }
        g.ball(1, { at: [gx, gy, 0.012], s: [0.024, 0.014, 0.004], c: '#FFF6D8', glow: 1 }, 10);
      } }),
      glow(-0.955, g => { halo(g, f, [hw * 0.34, back * 0.62, 0], 0.72, D.warm, 0.26); halo(g, f, [-hw * 0.5, back * 0.36, 0], 0.6, D.sky[0], 0.3); }),
      // clouds of dust in three layers, like torn paper
      panel(-0.92, g => { ridge(g, hw, x => back * 0.27 + 0.07 * Math.sin(x * 2.3 + seed) + scallop(0, 0.045, 0.25, seed)(x), { y: D.veils[0]! }, 0, 60); skyStars(g, seed + 3, 9, hw * 0.9, back * 0.06, back * 0.2, 0.012); }),
      panel(-0.82, g => { ridge(g, hw, x => back * 0.16 - 0.055 * Math.sin(x * 2.1 + seed + 1) + scallop(0, 0.04, 0.2, 0.09)(x), { y: D.veils[1]! }, 0, 60); }),
      panel(-0.7, g => { ridge(g, hw, x => 0.045 + 0.05 * smoothstep(0.4 * hw, hw, Math.abs(x)) + scallop(0, 0.032, 0.16, 0.03)(x), { y: D.veils[2]! }, 0, 60); skyStars(g, seed + 6, 7, hw * 0.92, 0.02, 0.06, 0.012, ['#FFE27A', '#FFFFFF']); }),
    ],
  };
};

// ───────────────────────────── the high country ─────────────────────────────

/** The Sun drawn in the sky of a place: `x`, `y` its middle. */
function skySun(g: Geo, x: number, y: number, r: number, low: boolean): void {
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + 0.1, l = i % 2 ? 0.34 : 0.24; g.extrude([[-0.12 * r, 0], [0.12 * r, 0], [0, l * r]], 0.006, { at: [x + Math.cos(a) * r * 1.1, y + Math.sin(a) * r * 1.1, 0.012], rot: [0, 0, a - Math.PI / 2], c: low ? '#FFD07A' : '#FFE27A', glow: 0.8 }, 0); }
  sticker(g, circle(r), circle(r + 0.014), [x, y, 0.02], { y: low ? ['#FF9A5A', '#FFC768'] : ['#FFD04E', '#FFE98E'] }, 0.01, 0.8);
}
/** Clay-red roofs, white walls and a little church, in the arms of the hills. */
function village(g: Geo, f: PageFormat, time: TimeId, top: (x: number) => number): void {
  const T = (c: ColorLike, k = 0.8): ColorLike => at(c, time, k), lit = time === 'night', walls = ['#FFF3DC', '#FFD9A0', '#F9C0B0', '#CDE9D2', '#FFE9B8'];
  const box = (x: number, w: number, h: number, wall: ColorLike, z: number): void => {
    const y = top(x) - 0.03;
    g.box(w + 0.024, h + 0.03, 0.01, { at: [x, y + h / 2, z - 0.006], c: WHITE }, 0); g.box(w, h, 0.012, { at: [x, y + h / 2, z], c: wall }, 0);
    g.extrude([[-w / 2 - 0.03, h - 0.005], [w / 2 + 0.03, h - 0.005], [w / 2 - 0.01, h + 0.055], [-w / 2 + 0.01, h + 0.055]], 0.014, { at: [x, y, z + 0.004], c: T('#D9694A') }, 0);
    g.box(0.034, 0.066, 0.008, { at: [x - w * 0.22, y + 0.06, z + 0.01], c: T('#4F8FA8') }, 0); g.box(0.036, 0.036, 0.008, { at: [x + w * 0.2, y + h * 0.58, z + 0.01], c: lit ? '#FFE08A' : T('#7FB8D8'), glow: lit ? 0.9 : 0 }, 0);
  };
  for (const [u, w, h, i, z] of [[-0.86, 0.17, 0.15, 0, 0.012], [-0.66, 0.15, 0.19, 1, 0.014], [-0.18, 0.16, 0.15, 2, 0.014], [0.3, 0.18, 0.18, 3, 0.012], [0.52, 0.15, 0.14, 4, 0.014], [0.82, 0.18, 0.17, 1, 0.012]] as const) box(u * f.hw, w, h, T(walls[i]!), z);
  // the church, with its dome and two towers
  const cx = -f.hw * 0.42, y = top(cx) - 0.03, W = T('#FFF0D8');
  g.box(0.24, 0.25, 0.01, { at: [cx, y + 0.12, 0.014], c: WHITE }, 0); g.box(0.21, 0.24, 0.014, { at: [cx, y + 0.12, 0.018], c: W }, 0);
  for (const s of [-1, 1]) { g.box(0.074, 0.35, 0.014, { at: [cx + s * 0.105, y + 0.175, 0.026], c: W }, 0); g.ball(1, { at: [cx + s * 0.105, y + 0.35, 0.026], s: [0.036, 0.04, 0.012], c: T('#F2B24C') }, 12); g.box(0.028, 0.042, 0.008, { at: [cx + s * 0.105, y + 0.29, 0.036], c: lit ? '#FFE08A' : T('#8A6A8E'), glow: lit ? 0.9 : 0 }, 0); }
  g.ball(1, { at: [cx, y + 0.25, 0.022], s: [0.07, 0.075, 0.012], c: T('#5B9AD0') }, 16); g.box(0.05, 0.1, 0.008, { at: [cx, y + 0.05, 0.028], c: T('#8A5434') }, 0); g.ball(1, { at: [cx, y + 0.1, 0.028], s: [0.025, 0.025, 0.004], c: T('#8A5434') }, 10);
}
/** A nopal: pads one on another, with its red fruit. */
function nopal(g: Geo, x: number, y: number, s: number, c: ColorLike, fruit: ColorLike, z: number): void {
  for (const [dx, dy, a, w, h] of [[0, 0.16, 0, 0.1, 0.17], [-0.13, 0.36, 0.55, 0.08, 0.13], [0.12, 0.38, -0.5, 0.085, 0.14], [0.0, 0.46, 0.06, 0.075, 0.13], [0.24, 0.55, -0.6, 0.06, 0.1], [-0.24, 0.53, 0.7, 0.055, 0.09]] as const) {
    g.ball(1, { at: [x + dx * s, y + dy * s, z], rot: [0, 0, a], s: [w * s + 0.012, h * s + 0.012, 0.006], c: WHITE }, 16); g.ball(1, { at: [x + dx * s, y + dy * s, z + 0.008], rot: [0, 0, a], s: [w * s, h * s, 0.008], c: { y: [shade(c, 0.14), lighten(c, 0.12)] } }, 16);
  }
  for (const [dx, dy] of [[-0.02, 0.6], [0.31, 0.64], [-0.31, 0.61], [0.19, 0.52]] as const) g.ball(1, { at: [x + dx * s, y + dy * s, z + 0.014], s: [0.03 * s, 0.04 * s, 0.008], c: fruit }, 8);
}
const highland = (town: boolean): SetMaker => (f, time, seed) => {
  const { hw, back } = f, T = (c: ColorLike, k = 1): ReturnType<typeof at> => at(c, time, k), day = time === 'day', dusk = time === 'sunset';
  const sx = dusk ? hw * 0.56 : -hw * 0.6, sy = dusk ? back * 0.4 : back * 0.8, sr = dusk ? 0.15 : 0.115;
  // the woman who sleeps under the snow: head, chest, knees and feet, from the left
  const lying = (x: number): number => { const u = x / hw, b = (c: number, w: number, h: number): number => h * Math.exp(-(((u - c) / w) ** 2)); return back * (0.23 + b(-0.78, 0.09, 0.1) + b(-0.44, 0.15, 0.19) + b(-0.1, 0.13, 0.115) + b(0.12, 0.07, 0.07) - 0.05 * smoothstep(0.1, 0.5, u) + b(0.86, 0.22, 0.07)); };
  const hills = bumps(seed + 5, 0.045, back * 0.165), near = (x: number): number => 0.075 + 0.05 * smoothstep(0.3 * hw, hw, Math.abs(x)) + 0.014 * Math.sin(x * 6 + seed);
  return {
    light: LIGHT[time],
    ground: (x, z) => {
      // furrows on both sides of a dirt road
      const road = onPath(x, z, 0.17), row = Math.sin((x * hw + z * 0.16 * Math.sign(x)) * 40), field = smoothstep(0.42, 0.5, Math.abs(x + 0.04)) * smoothstep(-0.95, -0.8, z);
      const c = lerpC(T('#A9DC8A'), T('#8FCB78'), noise2(x * 6 + 4, z * 6 + 2));
      c.lerp(lerpC(T('#C99A6A'), T('#7FC46A'), smoothstep(-0.3, 0.5, row)), field * 0.75);
      return c.lerp(T('#F0D3A2'), road);
    },
    fine: true,
    panels: [
      backCard(f, SKY[time], { arch: 0.16, deco: g => {
        if (time === 'night') { skyStars(g, seed, 54, hw * 0.9, back * 0.34, back * 0.93, 0.01); }
        else { skySun(g, sx, sy, sr, dusk); for (const [x, y, s] of [[-hw * 0.2, back * 0.85, 0.62], [hw * 0.34, back * 0.74, 0.85], [hw * 0.76, back * 0.86, 0.5]] as const) longCloud(g, x, y, s, dusk ? '#FFD2C4' : '#FFFFFF', 0.03, dusk); }
      } }),
      ...(time === 'night' ? [] : [glow(-0.95, g => halo(g, f, [sx, sy, 0], dusk ? 0.62 : 0.4, dusk ? '#FF9A5A' : '#FFE08A', dusk ? 0.5 : 0.42))]),
      panel(-0.9, g => {
        ridge(g, hw, lying, { y: [T('#8FA6DC'), T('#B9C4EE')] }, 0, 90);
        // its long blanket of snow
        const pts: [number, number][] = []; for (let i = 0; i <= 50; i++) { const x = lerp(-0.9, 0.24, i / 50) * hw; pts.push([x, lying(x) - 0.002]); } for (let i = 50; i >= 0; i--) { const u = i / 50, x = lerp(-0.9, 0.24, u) * hw; pts.push([x, lying(x) - (0.085 + 0.05 * Math.abs(Math.sin(u * 21))) * Math.sin(Math.PI * clampU(u))]); }
        if (day || dusk || town) g.extrude(pts, 0.008, { at: [0, 0, 0.01], c: T('#FFFFFF', 0.55), glow: 0.2 }, 0);
      }),
      panel(-0.8, g => {
        ridge(g, hw, hills, { y: [T('#6CB98C'), T('#A5DDA0')] });
        for (const [u, h] of [[-0.93, 0.2], [-0.62, 0.15], [0.06, 0.16], [0.66, 0.18], [0.92, 0.22], [0.45, 0.13]] as const) paperTree(g, u * hw, hills(u * hw) - 0.03, h, T('#4FA982'), T('#8A6A5A'), 0.014, false);
      }),
      panel(-0.68, g => {
        ridge(g, hw, near, { y: [T('#7FC872'), T('#B5E592')] });
        if (town) village(g, f, time, near); else for (const [u, h] of [[-0.78, 0.2], [0.72, 0.18], [0.5, 0.15]] as const) paperTree(g, u * hw, near(u * hw) - 0.03, h, T('#6FBF72'), T('#8A6A5A'), 0.014, true);
        nopal(g, hw * 0.96, near(hw) - 0.03, 0.36, T('#5FB57A'), T('#E8456A'), 0.03); nopal(g, -hw * 0.98, near(hw) - 0.03, 0.3, T('#5FB57A'), T('#E8456A'), 0.03);
      }),
    ],
  };
};
const clampU = (u: number): number => Math.min(0.98, Math.max(0.02, u));

// ───────────────────────────── the land of a river ─────────────────────────────

/** Where the river runs over the page: from the foot of the mountain (right, at the back) to the sea (left, at the front). `x`, `z` −1 … 1. */
export const riverAt = (z: number): number => { const s = Math.max(0, (z + 1) / 1.6); return 0.45 - 0.98 * Math.pow(s, 1.7) + 0.1 * Math.sin(z * 4.6 + 0.4); };
const riverland: SetMaker = (f, time, seed) => {
  const { hw, back } = f, T = (c: ColorLike, k = 1): ReturnType<typeof at> => at(c, time, k), px = hw * 0.52, ph = back * 0.76;
  const hill = (x: number): number => 0.012 + back * 0.2 * smoothstep(-0.36 * hw, 0.5 * hw, x) + 0.02 * Math.sin(x * 7 + seed) * smoothstep(-0.2, 0.3, x / hw);
  const shore = (z: number): number => -0.5 - 0.02 * z + 0.05 * Math.sin(z * 5 + 1);
  return {
    light: LIGHT[time], fine: true,
    ground: (x, z) => {
      const wob = (noise2(x * 9 + 1, z * 9) - 0.5) * 0.04, land = lerpC(T('#A6DE86'), T('#84CB78'), noise2(x * 5 + 2, z * 5 + 3)), row = Math.sin((x * hw - z * 0.3) * 38);
      // a cornfield on the right
      const field = smoothstep(0.36, 0.44, x + wob) * smoothstep(-0.42, -0.3, z); land.lerp(lerpC(T('#C99E6C'), T('#74BE64'), smoothstep(-0.3, 0.5, row)), field * 0.8);
      const wide = 0.062 + 0.05 * smoothstep(-1, 0.4, z), d = Math.abs(x - riverAt(z)) + wob * 0.5, bank = 1 - smoothstep(wide + 0.03, wide + 0.06, d), river = 1 - smoothstep(wide - 0.012, wide + 0.012, d);
      const flow = Math.sin(z * 34 + x * 9 + Math.sin(x * 21) * 0.8), water = lerpC(lerpC(T('#49B4DC'), T('#76D2EA'), noise2(x * 8, z * 7)), T('#F2FDFF', 0.7), smoothstep(0.8, 0.98, flow) * 0.75);
      land.lerp(T('#F3E0AE'), bank); land.lerp(water, river);
      const s = shore(z) + wob, beach = smoothstep(s + 0.12, s + 0.07, x), wet = smoothstep(s + 0.02, s - 0.015, x), foam = Math.exp(-(((x - s + 0.03) / 0.018) ** 2));
      land.lerp(T('#FBE8BC'), beach * (1 - river));
      const swell = Math.sin(z * 15 + Math.sin(x * 5 + z * 3) * 1.6), sea = lerpC(lerpC(T('#3FA3D2'), T('#6CCDE6'), noise2(x * 5, z * 5 + 6)), T('#E9FBFD', 0.7), smoothstep(0.9, 1, swell) * 0.4);
      return land.lerp(sea, wet).lerp(T('#FFFFFF', 0.5), foam * 0.85);
    },
    panels: [
      backCard(f, SKY[time], { arch: 0.16, deco: g => { if (time === 'night') skyStars(g, seed, 44, hw * 0.9, back * 0.34, back * 0.93, 0.01); else longCloud(g, -hw * 0.66, back * 0.62, 0.5, time === 'sunset' ? '#FFD2C4' : '#FFFFFF', 0.03, time === 'sunset'); } }),
      // the sea goes on to the horizon, on the left
      panel(-0.93, g => { ridge(g, hw, () => back * 0.13, { y: [T('#3F9ECC'), T('#7FD2EA')] }, 0, 8, 0.012); }),
      panel(-0.89, g => {
        for (const [x, h, w, c, d] of [[hw * 0.02, 0.5, 0.46, '#9DB4E2', '#C3D0F2'], [hw * 0.8, 0.6, 0.27 * Math.min(1.3, hw), '#93A9DC', '#BCC8F0'], [px, 1, 0.7, '#8198D2', '#B4BFEC']] as const) {
          const H = h * ph, W = w * 0.78, z = h === 1 ? 0.02 : 0, m = (e: number): [number, number][] => [[-W - e, 0], [-W * 0.5 - e * 0.5, H * 0.5 + e], [-W * 0.2, H * 0.83 + e], [0, H + e * 1.5], [W * 0.17, H * 0.85 + e], [W * 0.45 + e * 0.5, H * 0.54 + e], [W + e, 0]];
          g.extrude(m(0.018), 0.01, { at: [x, 0, z - 0.008], c: WHITE }, 0); g.extrude(m(0), 0.01, { at: [x, 0, z], c: { y: [T(c), T(d)] } }, 0);
          g.extrude([[0, H], [W * 0.17, H * 0.85], [W * 0.29, H * 0.72], [W * 0.17, H * 0.76], [W * 0.08, H * 0.62], [-W * 0.03, H * 0.74], [-W * 0.13, H * 0.6], [-W * 0.23, H * 0.73], [-W * 0.29, H * 0.71], [-W * 0.2, H * 0.83]], 0.008, { at: [x, 0, z + 0.01], c: T('#FFFFFF', 0.55), glow: 0.2 }, 0);
        }
        // the stream that is born of the snow
        strip(g, [[px - 0.03, ph * 0.63], [px + 0.05, ph * 0.5], [px - 0.06, ph * 0.38], [px + 0.03, ph * 0.24], [px - 0.03, ph * 0.1]], t => 0.008 + 0.022 * t, [T('#5FC2E6'), T('#CFF2FC')], 0.036, { edge: 0.007, n: 30 });
      }),
      panel(-0.76, g => {
        ridge(g, hw, hill, { y: [T('#6FBE80'), T('#A8E09A')] }, 0, 70);
        const rx = riverAt(-0.97) * hw; strip(g, [[px - 0.02, hill(px) + 0.004], [px - 0.09, hill(px) * 0.72], [rx + 0.06, hill(px) * 0.4], [rx, 0.0]], t => 0.024 + 0.03 * t, [T('#5FC2E6'), T('#BFEBF8')], 0.016, { edge: 0.009, n: 26 });
        for (const [u, h] of [[0.1, 0.2], [0.22, 0.16], [0.74, 0.24], [0.88, 0.2], [0.98, 0.26], [-0.02, 0.13]] as const) paperTree(g, u * hw, hill(u * hw) - 0.03, h, T(h > 0.2 ? '#4FA982' : '#63B878'), T('#8A6A5A'), 0.024, h < 0.17);
      }),
    ],
  };
};

export const SKY_SETS: Record<SkySetId, SetMaker> = { cosmos, pueblo: highland(true), altiplano: highland(false), riverland };
