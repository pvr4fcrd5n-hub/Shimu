/** The places of the film about the dinosaurs: their valley, in the light and without it, and the desert of Coahuila where their bones are looked for. */
import type { DinoSetId } from '../../../data/stories/films/dino';
import type { Geo } from '../../kit/geo';
import { TAU, hash01, lerp, smoothstep } from '../../kit/math';
import { lighten, mix, shade, type ColorLike } from '../../kit/palette';
import { cut, halo, longCloud, strip } from '../lunaria/kit';
import { WHITE, backCard, bumps, circle, lerpC, noise2, panel, ridge, sticker, type SetMaker } from '../paperKit';
import { fernTrunk, frond } from './dinoKit';
import { glow, grass } from './lifeKit';

// ───────────────────────────── the valley of the dinosaurs ─────────────────────────────

/** An araucaria: a bare trunk and an umbrella of branches. */
function araucaria(g: Geo, x: number, y: number, h: number, c: ColorLike, trunk: ColorLike, z: number): void {
  strip(g, [[x, y], [x + 0.01, y + h * 0.5], [x, y + h * 0.92]], t => 0.032 * h * (1.3 - t * 0.6), [shade(trunk, 0.1), lighten(trunk, 0.1)], z, { edge: 0.008, n: 8 });
  for (let i = 0; i < 4; i++) { const w = h * (0.34 - i * 0.055), v = y + h * (0.62 + i * 0.12), k = 0.07 * h; for (const [e, q, col] of [[0.01, -0.004, WHITE], [0, 0.002, null]] as const) g.extrude([[-w - e, k * 0.35 - e * 0.5], [-w * 0.5, -k * 0.15 - e], [0, k * 0.1 - e], [w * 0.5, -k * 0.15 - e], [w + e, k * 0.35 - e * 0.5], [w * 0.62, k * 1.0 + e], [0, k * 1.45 + e], [-w * 0.62, k * 1.0 + e]], 0.006, { at: [x, v, z + 0.01 + i * 0.006 + q], c: col ?? { y: [shade(c, 0.12), lighten(c, 0.14 + i * 0.03)] } }, 0); }
}
/** A tree fern of the scenery; `hang` = how much its leaves have fallen. */
function treeFern(g: Geo, x: number, y: number, h: number, c: ColorLike, trunk: ColorLike, z: number, hang: number): void {
  fernTrunk(g, x, y, h, 0.026 + h * 0.02, trunk, z, x > 0 ? -0.08 : 0.08);
  const tx = x + (x > 0 ? -0.08 : 0.08) * h, R = 0.17 + h * 0.2;
  for (let i = 0; i < 9; i++) { const u = i / 8 - 0.5; frond(g, tx, y + h, -u * lerp(2.6, 3.9, hang), R * (1 - Math.abs(u) * 0.1), 0.8 + 0.4 * Math.abs(u) + hang * 0.5, i % 2 ? c : lighten(c, 0.1), z + 0.012 + (i % 2) * 0.007, { edge: 0.008, n: 9 }); }
}
interface Mood { sky: [string, string, string]; tint: string; k: number; light: { color: string; k: number }; sun: [ColorLike, ColorLike, ColorLike]; hang: number }
const MOOD: Record<'day' | 'sunset' | 'night', Mood> = {
  day: { sky: ['#FFF3CE', '#BDEBE6', '#7CC9E6'], tint: '#FFFFFF', k: 0, light: { color: '#FFF6DC', k: 1 }, sun: ['#FFB93A', '#FFDC6A', '#FFD98A'], hang: 0 },
  sunset: { sky: ['#D9C2B8', '#A797B0', '#75709A'], tint: '#8C7F9E', k: 0.52, light: { color: '#E9DCE8', k: 0.86 }, sun: ['#E9D3C4', '#F6E8DA', '#E9C9B8'], hang: 0.35 },
  night: { sky: ['#C3CDE2', '#8D9CC4', '#5F6FA4'], tint: '#7D8CB4', k: 0.6, light: { color: '#DCE4FA', k: 0.86 }, sun: ['#DDE4F4', '#F2F5FC', '#C9D6F4'], hang: 0.8 },
};
const cretaceous: SetMaker = (f, time, seed) => {
  const { hw, back } = f, M = MOOD[time], T = (c: ColorLike, k = 1): ReturnType<typeof mix> => mix(c, M.tint, M.k * k), day = time === 'day', cold = time === 'night';
  const sx = -hw * 0.6, sy = back * 0.78;
  const hill = bumps(seed + 4, 0.05, back * 0.2);
  return {
    light: M.light,
    ground: (x, z) => {
      const wob = (noise2(x * 8 + 1, z * 8) - 0.5) * 0.06, c = lerpC(T('#8FD07A'), T('#BCE596'), noise2(x * 5 + 2, z * 5 + 6));
      c.lerp(T('#74BE72'), smoothstep(0.6, 0.85, noise2(x * 11, z * 11 + 3)) * 0.4);
      // a quiet lake on the left, with its sand
      const d = Math.hypot((x + 0.82) / 0.46, (z + 0.42) / 0.42) + wob * 2, sand = smoothstep(1.24, 1.1, d), wet = smoothstep(1.03, 0.97, d), line = Math.sin(z * 46 + Math.sin(x * 9) * 1.4);
      c.lerp(T('#F2DFAE'), sand); c.lerp(lerpC(T('#5FBFDC', 0.8), T('#A5E3EC', 0.8), smoothstep(0.86, 1, line) * 0.8 + noise2(x * 6, z * 6) * 0.4), wet);
      // the mud of the path
      const px = 0.3 * Math.sin(z * 1.8 + 0.6) + 0.1, path = smoothstep(0.24, 0.13, Math.abs(x - px) + wob); c.lerp(T('#E2C79A'), path * 0.75 * (1 - wet));
      if (cold) c.lerp(lerpC('#EEF3FF', '#D9E3F8', noise2(x * 7, z * 7)), smoothstep(0.5, 0.66, noise2(x * 3.4 + 8, z * 3.4 + 1)) * 0.9 * (1 - wet)); // a little snow
      return c;
    },
    panels: [
      backCard(f, M.sky, { arch: 0.17, deco: g => {
        sticker(g, circle(day ? 0.12 : 0.1), circle((day ? 0.12 : 0.1) + 0.013), [sx, sy, 0.014], { y: [M.sun[0], M.sun[1]] }, 0.008, day ? 0.3 : 0.6);
        if (day) for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; g.extrude([[-0.013, 0], [0.013, 0], [0, i % 2 ? 0.05 : 0.034]], 0.005, { at: [sx + Math.cos(a) * 0.148, sy + Math.sin(a) * 0.148, 0.012], rot: [0, 0, a - Math.PI / 2], c: '#FFE48A', glow: 0.8 }, 0); }
        const n = day ? 3 : 7; for (let i = 0; i < n; i++) longCloud(g, lerp(-0.7, 0.62, (i + 0.5 * hash01(i + seed)) / (n - 0.5)) * hw + (day ? 0.25 : 0), back * (day ? 0.84 - (i % 2) * 0.12 : 0.92 - (i % 3) * 0.13), day ? 0.7 : 1.35, day ? '#FFFFFF' : cold ? ['#A9B6D8', '#94A2CA', '#B9C4E0'][i % 3]! : ['#B5A3B4', '#9C8EAE', '#C6B2B4'][i % 3]!, 0.026 + i * 0.001, false);
      } }),
      glow(-0.955, g => { halo(g, f, [sx, sy, 0.02], day ? 0.42 : 0.42, M.sun[2], day ? 0.16 : 0.3); if (cold) halo(g, f, [hw * 0.12, back * 0.5, 0], 0.7, '#B9CCFF', 0.2); }),
      panel(-0.92, g => { // far mountains, the lake that goes on under them
        for (const [x, h, w, c] of [[-0.6, 0.42, 0.38 * hw, '#B9A6E2'], [-0.12, 0.5, 0.5, '#A896DC'], [0.4, 0.44, 0.48, '#B9A6E2'], [0.72, 0.54, 0.27 * hw, '#9F8ED6']] as const) cut(g, [[x * hw - w, 0], [x * hw - w * 0.5, back * h * 0.55], [x * hw - w * 0.2, back * h * 0.92], [x * hw, back * h], [x * hw + w * 0.24, back * h * 0.86], [x * hw + w * 0.55, back * h * 0.48], [x * hw + w, 0]], [lighten(T(c), 0.3), T(c)], (h - 0.4) * 0.04, { edge: 0.012 });
      }),
      panel(-0.84, g => {
        ridge(g, hw, hill, { y: [T('#6FBF8E'), T('#A9DDA0')] });
        for (const [u, h] of [[-0.92, 0.5], [-0.7, 0.36], [-0.32, 0.28], [0.3, 0.32], [0.56, 0.44], [0.78, 0.36], [0.93, 0.5]] as const) araucaria(g, u * hw, hill(u * hw) - 0.03, h, T(h > 0.4 ? '#3F9A7C' : '#55AE88'), T('#9A6E62'), 0.014 + h * 0.02);
      }),
      panel(-0.74, g => { treeFern(g, -hw * 0.62, 0, back * 0.44, T('#4FC27E'), T('#A8765E'), 0.01, M.hang); treeFern(g, hw * 0.6, 0, back * 0.48, T('#4FC27E'), T('#A8765E'), 0.01, M.hang); }),
      panel(-0.63, g => {
        treeFern(g, -hw * 0.9, 0, back * 0.64, T('#35AE6E'), T('#8E6254'), 0.0, M.hang); treeFern(g, hw * 0.88, 0, back * 0.66, T('#35AE6E'), T('#8E6254'), 0.0, M.hang);
        ridge(g, hw, x => 0.018 + 0.07 * smoothstep(0.42 * hw, hw, Math.abs(x)), { y: [T('#63B56C'), T('#9ADB88')] }, 0.05, 30);
        for (const [u, L] of [[-0.88, 0.22], [-0.66, 0.17], [0.64, 0.18], [0.86, 0.23]] as const) for (const a of [-1.1, -0.55, 0, 0.55, 1.1]) frond(g, u * hw, 0.05, a, L, 0.7 + M.hang * 0.7, T(a === 0 ? '#7FD083' : '#62BE74'), 0.066 + Math.abs(a) * 0.004, { edge: 0.006, n: 7 });
        grass(g, -hw * 0.6, hw * 0.6, 34, 0.07, T('#86CC74'), 0.064, seed);
      }),
    ],
  };
};

// ───────────────────────────── the dig ─────────────────────────────

const STRATA = ['#C9694E', '#EBB07E', '#F7DDB2', '#DD8A62', '#F0C592', '#B9604F', '#E9A874'] as const;
/** A hill of the desert, cut by the wind: one bed of earth on another. */
function mesa(g: Geo, x: number, w: number, h: number, z: number, seed: number): void {
  const n = 7, side = (y: number, s: number): number => x + s * w * (1 - 0.42 * (y / h)) + 0.018 * Math.sin(y * 40 + seed * s);
  const outline = (e: number): [number, number][] => [...Array.from({ length: 13 }, (_, i): [number, number] => [side((h * i) / 12, -1) - e, (h * i) / 12 + (i === 12 ? e : 0)]), ...Array.from({ length: 13 }, (_, i): [number, number] => [side((h * (12 - i)) / 12, 1) + e, (h * (12 - i)) / 12 + (i === 0 ? e : 0)])];
  g.extrude(outline(0.014), 0.008, { at: [0, 0, z - 0.006], c: WHITE }, 0);
  for (let k = 0; k < n; k++) {
    const y0 = (h * k) / n, y1 = (h * (k + 1)) / n, wave = (u: number): number => (k === n - 1 ? 0 : 0.014 * Math.sin(u * 9 + k * 2 + seed)), lo: [number, number][] = [], hi: [number, number][] = [];
    for (let i = 0; i <= 14; i++) { const u = i / 14, a = lerp(side(y0, -1), side(y0, 1), u), b = lerp(side(y1, -1), side(y1, 1), u); lo.push([a, y0 + (k ? 0.014 * Math.sin(u * 9 + (k - 1) * 2 + seed) : 0)]); hi.unshift([b, y1 + wave(u)]); }
    const c = STRATA[(k + seed) % STRATA.length]!; g.extrude([...lo, ...hi], 0.008, { at: [0, 0, z], c: { y: [shade(c, 0.05), lighten(c, 0.1)] } }, 0);
  }
}
/** A lechuguilla: hard leaves that open from the ground. */
function lechuguilla(g: Geo, x: number, y: number, s: number, z: number): void {
  for (const a of [-1.15, 1.15, -0.8, 0.8, -0.42, 0.42, 0]) { const d: [number, number] = [Math.sin(a), Math.cos(a)], w = 0.085 * s; for (const [e, c] of [[0.008, WHITE], [0, null]] as const) g.extrude([[x - d[1] * w - e, y + d[0] * w], [x + d[0] * s * 0.45 - d[1] * (w + e), y + d[1] * s * 0.45 + d[0] * (w + e)], [x + d[0] * (s + e), y + d[1] * (s + e)], [x + d[0] * s * 0.45 + d[1] * (w + e), y + d[1] * s * 0.45 - d[0] * (w + e)], [x + d[1] * w + e, y - d[0] * w]], 0.005, { at: [0, 0, z + (1.2 - Math.abs(a)) * 0.012 + (e ? 0 : 0.005)], c: c ?? { y: ['#5E9E84', '#A9D6A4'] } }, 0); }
}
const dig: SetMaker = (f, time, seed) => {
  const { hw, back } = f, low = time !== 'day';
  const far = bumps(seed + 2, 0.05, back * 0.27);
  return {
    light: low ? { color: '#FFDCC0', k: 0.95 } : { color: '#FFF3DC', k: 1 }, fine: true,
    ground: (x, z) => {
      const c = lerpC('#EDBE8C', '#F9DCB0', noise2(x * 5 + 3, z * 5)); c.lerp(lerpC('#DD9A6C', '#E9B080', noise2(x * 14, z * 14)), smoothstep(0.55, 0.8, noise2(x * 3 + 6, z * 3)) * 0.55);
      // where they are digging: a lower square of darker earth, with its strings
      const u = x * hw, a = Math.abs(u) - 0.62, b = Math.abs(z - 0.1) - 0.52, inside = Math.max(a, b * 0.74);
      if (inside < 0) { c.lerp(lerpC('#C9805A', '#DB9A70', noise2(x * 9 + 1, z * 9)), 0.8); const gx = Math.abs(((u + 0.62) / 0.31) % 1 - 0.5) > 0.482, gz = Math.abs(((z + 0.42) / 0.347) % 1 - 0.5) > 0.476; if (gx || gz) c.lerp(lerpC('#FFFDF6', '#FFFDF6', 0), 0.85); }
      else if (inside < 0.022) c.lerp(lerpC('#A8643F', '#A8643F', 0), 0.8);
      return c;
    },
    panels: [
      backCard(f, low ? ['#FFE6B8', '#FFBC94', '#B79AD8'] : ['#FFF6E0', '#BFE6F4', '#79BFEA'], { arch: 0.16, deco: g => { sticker(g, circle(0.1), circle(0.113), [hw * 0.62, back * (low ? 0.5 : 0.8), 0.014], { y: ['#FFB93A', '#FFDC6A'] }, 0.008, 0.3); for (const [x, y, s] of [[-0.5, 0.84, 0.8], [0.1, 0.76, 0.55]] as const) longCloud(g, x * hw, y * back, s, low ? '#FFD9C4' : '#FFFFFF', 0.014, false); } }),
      glow(-0.955, g => halo(g, f, [hw * 0.62, back * (low ? 0.5 : 0.8), 0.02], 0.4, '#FFD98A', 0.16)),
      panel(-0.92, g => { ridge(g, hw, x => far(x) + 0.05 * Math.abs(Math.sin(x * 4.3 + seed)), { y: ['#C6D2F2', '#93A8E0'] }, 0, 70); ridge(g, hw, x => bumps(seed + 8, 0.04, back * 0.17)(x), { y: ['#D9C4DE', '#B49CCF'] }, 0.02, 50); }),
      panel(-0.8, g => { mesa(g, -hw * 0.66, 0.33 * hw, back * 0.5, 0.0, 1); mesa(g, -hw * 0.18, 0.2 * hw, back * 0.28, 0.014, 4); mesa(g, hw * 0.66, 0.33 * hw, back * 0.4, 0.004, 2); }),
      panel(-0.66, g => {
        ridge(g, hw, x => 0.03 + 0.05 * smoothstep(0.4 * hw, hw, Math.abs(x)) + 0.008 * Math.sin(x * 13), { y: ['#D98E62', '#F2C08C'] }, 0, 40);
        // the tent of those who look for them
        const tx = hw * 0.62, tent = (e: number): [number, number][] => [[tx - 0.26 - e, 0.03], [tx - 0.03, 0.4 + e * 1.4], [tx + 0.03, 0.4 + e * 1.4], [tx + 0.26 + e, 0.03]];
        g.extrude(tent(0.018), 0.01, { at: [0, 0, 0.014], c: WHITE }, 0); g.extrude(tent(0), 0.012, { at: [0, 0, 0.022], c: { y: ['#4FA8A0', '#8FDCCB'] } }, 0); g.extrude([[tx - 0.09, 0.03], [tx, 0.32], [tx + 0.09, 0.03]], 0.008, { at: [0, 0, 0.032], c: { y: ['#2F6E78', '#3F8E90'] } }, 0); g.extrude([[tx, 0.41], [tx, 0.5], [tx + 0.12, 0.46]], 0.006, { at: [0, 0, 0.03], c: '#FF7A6A' }, 0);
        for (const [x, s] of [[-0.94, 0.2], [-0.56, 0.13], [0.95, 0.19], [0.3, 0.1]] as const) lechuguilla(g, x * hw, 0.05, s, 0.03);
        for (let i = 0; i < 9; i++) g.ball(1, { at: [lerp(-0.9, 0.9, hash01(i * 3.3)) * hw, 0.035, 0.05], s: [0.03 + 0.03 * hash01(i), 0.02 + 0.014 * hash01(i + 5), 0.014], c: { y: ['#C98062', '#F0BE92'] } }, 8);
      }),
    ],
  };
};

export const DINO_SETS: Record<DinoSetId, SetMaker> = { cretaceous, dig };
