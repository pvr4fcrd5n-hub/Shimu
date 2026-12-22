/** Places outdoors for the films about living things: the prairie of the north and the oyamel forest of Michoacán. */
import type { Geo } from '../../kit/geo';
import { clamp01, hash01, lerp, smoothstep } from '../../kit/math';
import { lighten, mix, shade, type ColorLike } from '../../kit/palette';
import { WHITE, backCard, bumps, lerpC, noise2, panel, ridge, type SetMaker } from '../paperKit';
import { VEIL, cut, longCloud, skyStars, strip } from '../lunaria/kit';
import { daisy, grass, paperLeaf } from './lifeKit';
import { addTiny, bough, tiny } from './lifeMonarch';
import { patch } from './lifeSets';

/** A round maple of the north. */
function maple(g: Geo, x: number, y: number, h: number, c: ColorLike, z: number): void {
  strip(g, [[x, y], [x + 0.01 * h, y + h * 0.3], [x, y + h * 0.6]], t => 0.05 * h * (1 - t * 0.5), '#9A6A56', z - 0.006, { edge: 0.007, n: 8 });
  const puffs = [[0, 0.66, 0.27], [-0.22, 0.54, 0.19], [0.22, 0.54, 0.2], [-0.13, 0.8, 0.18], [0.14, 0.82, 0.17]] as const;
  for (const [dx, dy, r] of puffs) g.ball(1, { at: [x + dx * h, y + dy * h, z - 0.002], s: [r * h + 0.012, r * h + 0.012, 0.005], c: WHITE }, 14);
  for (const [dx, dy, r] of puffs) g.ball(1, { at: [x + dx * h, y + dy * h, z + 0.005], s: [r * h, r * h, 0.006], c: { y: [shade(c, 0.12), lighten(c, 0.16)] } }, 14);
  for (let i = 0; i < 9; i++) g.ball(1, { at: [x + (hash01(i * 3.1 + x) - 0.5) * h * 0.5, y + h * (0.5 + hash01(i * 7.7) * 0.36), z + 0.012], s: [0.018 * h * 2, 0.012 * h * 2, 0.003], c: lighten(c, 0.34) }, 7);
}

/** The prairie of the north: day = summer, sunset = the first cold of autumn. */
const prairie: SetMaker = (f, time, seed) => {
  const { hw, back } = f, fall = time !== 'day';
  const M: ColorLike[] = fall ? ['#E8623E', '#F2A03A', '#D9483E', '#F7C04A'] : ['#6FBF7A', '#8FD082', '#5FB07A', '#A3D98A'];
  return {
    light: fall ? { color: '#FFE8CC', k: 0.96 } : { color: '#FFF6DE', k: 1 },
    ground: (x, z) => {
      const c = lerpC(fall ? '#D9B766' : '#8FCF76', fall ? '#EFD48C' : '#BDE898', patch(x * hw, z));
      return c.lerp(lerpC(fall ? '#C9925A' : '#74BC68', '#FFFFFF', 0), smoothstep(0.62, 0.8, patch(x + 3, z, 5)) * 0.5);
    },
    panels: [
      backCard(f, fall ? ['#FFE9C2', '#F7C9A6', '#A9B4E2'] : ['#EFF6D8', '#BEE8EE', '#84C8EE'], { arch: 0.17, deco: g => { for (const [x, y, s] of [[-0.55, 0.84, 0.75], [0.12, 0.76, 0.5], [0.62, 0.86, 0.8]] as const) longCloud(g, x * hw, y * back, s, fall ? '#FFEFE2' : '#FFFFFF', 0.012, false); if (fall) for (let i = 0; i < 5; i++) for (const s of [-1, 1]) g.extrude([[0, 0], [s * 0.035, 0.018], [s * 0.032, 0.026], [0, 0.01]], 0.003, { at: [-0.1 * hw + i * 0.07 - Math.abs(i - 2) * 0.01, back * 0.66 + (2 - Math.abs(i - 2)) * 0.035, 0.012], c: '#7A6A8E' }, 0); } }),
      panel(-0.9, g => { // a lake between far hills
        const top = (x: number): number => bumps(seed + 3, 0.05, back * 0.32)(x);
        ridge(g, hw, top, { y: fall ? ['#C9B0D0', '#E2C6CE'] : ['#A3D3CE', '#C6E8D6'] });
        g.extrude([[-hw * 0.62, back * 0.17], [hw * 0.7, back * 0.17], [hw * 0.46, back * 0.235], [-hw * 0.3, back * 0.235]], 0.005, { at: [0, 0, 0.01], c: { y: fall ? ['#8FB4DC', '#D6DCF0'] : ['#7FC4E8', '#CDEFFA'] } }, 0);
      }),
      panel(-0.8, g => {
        const top = bumps(seed + 7, 0.035, back * 0.18); ridge(g, hw, top, { y: fall ? ['#D9A85A', '#EFCB82'] : ['#7CC87C', '#ACE298'] });
        for (const [u, h, i] of [[-0.9, 0.46, 0], [-0.62, 0.34, 1], [-0.4, 0.24, 3], [0.42, 0.26, 2], [0.66, 0.38, 3], [0.92, 0.48, 0]] as const) maple(g, u * hw, top(u * hw) - 0.03, h, M[i]!, 0.014 + h * 0.02);
      }),
      panel(-0.64, g => {
        ridge(g, hw, x => 0.03 + 0.05 * smoothstep(0.4 * hw, hw, Math.abs(x)), { y: fall ? ['#C9A24E', '#E6C578'] : ['#6FBF6E', '#9ADB88'] }, 0, 30);
        grass(g, -hw, hw, 60, 0.15, fall ? '#D9AE58' : '#79C470', 0.014, seed);
        for (let i = 0; i < 12; i++) { const u = lerp(0.5, 0.98, hash01(i * 3.7)) * (i % 2 ? 1 : -1), h = 0.12 + hash01(i * 5.1) * 0.14; g.box(0.007, h, 0.005, { at: [u * hw, h / 2, 0.026], c: '#7FB868' }, 0); if (fall) for (let k = 0; k < 4; k++) g.ball(1, { at: [u * hw + (k % 2 - 0.5) * 0.02, h + 0.012 * k - 0.02, 0.03], s: [0.017, 0.012, 0.005], c: '#F7C23C' }, 7); else daisy(g, u * hw, h, 0.036, 7, i % 3 ? '#FFFFFF' : '#C9A4F2', '#FFC23C', 0.03, { edge: 0.004 }); }
      }),
    ],
  };
};

/** The forest of oyameles, high in the mountains: day = the sun comes in, sunset = the afternoon of the Day of the Dead, night = cold and full of stars. */
const oyamel: SetMaker = (f, time, seed) => {
  const { hw, back } = f, night = time === 'night', dusk = time !== 'day', D = (c: string): ReturnType<typeof mix> => mix(c, night ? '#2A2F7A' : '#4A2F6E', night ? 0.5 : dusk ? 0.3 : 0);
  const fir = (g: Geo, x: number, h: number, c: ColorLike, z: number, bugs: boolean): void => {
    strip(g, [[x, 0], [x + 0.01, h * 0.5], [x, h]], t => 0.045 * h * (1 - t * 0.7), [D('#6B4E54'), D('#8E6A60')], z - 0.004, { edge: 0.01, n: 10 });
    const n = Math.round(6 + h * 3);
    for (let i = 0; i < n; i++) { const u = i / (n - 1), y = h * lerp(0.3, 0.96, u), L = h * lerp(0.3, 0.07, u) * (0.9 + 0.2 * hash01(i + x)); for (const d of [-1, 1] as const) bough(g, x, y + (d > 0 ? 0.02 : 0), L, d, i % 2 ? c : lighten(c, 0.08), z + 0.002 + i * 0.002, 0.007); }
    if (bugs) addTiny(g, (P, C) => { for (let i = 0; i < 70; i++) { const u = hash01(i * 3.3 + x), L = h * lerp(0.3, 0.07, u), y = h * lerp(0.28, 0.9, u); tiny(P, C, x + (hash01(i * 7.1) - 0.5) * L * 1.7, y - hash01(i * 2.3) * 0.05, z + 0.03, 0.045, Math.PI + (hash01(i) - 0.5), hash01(i * 9.7) > 0.7 ? 0.8 : 0.15, hash01(i * 4.3)); } });
  };
  return {
    light: night ? { color: '#C2CCFF', k: 0.74 } : dusk ? { color: '#FFD9C0', k: 0.88 } : { color: '#F6F6DC', k: 0.98 },
    ground: (x, z) => {
      const c = lerpC(D('#7FA468'), D('#A6C680'), patch(x * hw, z)); c.lerp(lerpC(D('#A87E5C'), D('#C49C74'), noise2(x * 13, z * 13)), smoothstep(0.42, 0.74, patch(x + 5, z, 2.4)) * 0.5);
      // spots of sun on the ground
      return night ? c : c.lerp(lerpC(dusk ? '#FFB48A' : '#E9EFA0', '#FFFFFF', 0), smoothstep(0.66, 0.86, noise2(x * hw * 5 + 2, z * 5)) * 0.4);
    },
    panels: [
      backCard(f, night ? ['#7C86D2', '#454CA0', '#262A6C'] : dusk ? ['#FFD29A', '#F28F8E', '#7A5AB0'] : ['#F2F6D8', '#BFE2DC', '#86BEDC'], { arch: 0.17, deco: g => {
        if (night) { skyStars(g, seed, 30, hw * 0.86, back * 0.6, back * 0.93, 0.012); g.ball(1, { at: [hw * 0.1, back * 0.86, 0.012], s: [0.075, 0.075, 0.006], c: '#FFF1C6', glow: 0.8 }, 22); }
        else if (dusk) for (const [x, y, s] of [[-0.3, 0.7, 0.8], [0.4, 0.82, 0.7]] as const) longCloud(g, x * hw, y * back, s, '#FFB9A0', 0.012, false);
        else for (const [x, w, l] of [[-0.34, 0.1, 0.72], [0.06, 0.15, 0.8], [0.44, 0.09, 0.66]] as const) g.extrude([[x * hw - w * 0.3, back * 0.86], [x * hw + w * 0.3, back * 0.86], [x * hw + w * 1.4 - 0.16, back * (0.86 - l)], [x * hw - w * 0.9 - 0.16, back * (0.86 - l)]], 0.003, { at: [0, 0, 0.006], c: { y: ['#CDE8DC', '#F9F8D6'] } }, 0);
        // the mountains
        for (const [x, h, w, c] of [[-0.45, 0.56, 0.62, '#9FC0C8'], [0.5, 0.62, 0.7, '#8FB4C4']] as const) cut(g, [[x * hw - w, 0], [x * hw - w * 0.36, back * h * 0.7], [x * hw - w * 0.1, back * h], [x * hw + w * 0.12, back * h * 0.94], [x * hw + w * 0.5, back * h * 0.56], [x * hw + w, 0]], [D(c), lighten(D(c), 0.2)], 0.014, { edge: 0.012 });
      } }),
      panel(-0.9, g => { ridge(g, hw, bumps(seed + 2, 0.06, back * 0.24), { y: [D('#6FA49A'), D('#9CC8B4')] }); for (let i = 0; i < 11; i++) { const x = lerp(-0.96, 0.96, i / 10) * hw, h = 0.3 + hash01(i * 3.7) * 0.2; for (const [e, c] of [[0.01, WHITE], [0, D('#5F9A8C')]] as const) g.extrude([[-0.07 - e, 0], [0.07 + e, 0], [0, h + e * 2]], 0.006, { at: [x, back * 0.16, 0.01 + (e ? 0 : 0.006)], c }, 0); } }),
      { ...panel(-0.84, g => { for (let i = 0; i < 8; i++) g.ball(1, { at: [lerp(-0.9, 0.9, i / 7) * hw, back * (0.2 + 0.03 * Math.sin(i * 2.1)), 0], s: [0.22, 0.055, 0.02], c: night ? '#A9B4F0' : dusk ? '#FFD9CC' : '#F4FBF4' }, 14); }, 0.8), mat: VEIL },
      panel(-0.74, g => { fir(g, -hw * 0.66, back * 0.8, D('#4F8E74'), 0, true); fir(g, hw * 0.62, back * 0.84, D('#4F8E74'), 0, true); }),
      panel(-0.62, g => {
        fir(g, -hw * 0.94, back * 1.02, D('#37745E'), 0, true); fir(g, hw * 0.95, back * 1.0, D('#37745E'), 0, true);
        ridge(g, hw, x => 0.02 + 0.07 * smoothstep(0.45 * hw, hw, Math.abs(x)), { y: [D('#5F8E5E'), D('#8CB876')] }, 0.04, 30);
        for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, x = s * hw * lerp(0.6, 0.97, hash01(i * 3.3)), b = 0.03 + 0.05 * clamp01(Math.abs(x) / hw - 0.4); for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) paperLeaf(g, x, b, a, 0.11, 0.013, D('#7FB878'), 0.055 + i * 0.001, { edge: 0.003, vein: false }); }
      }),
    ],
  };
};

export const WILD_SETS = { prairie, oyamel };
