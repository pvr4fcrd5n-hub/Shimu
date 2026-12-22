/** The places of the Cuentos de Lunaria. Each is a painted page and a few cards that stand up behind. */
import * as THREE from 'three';
import type { SetId } from '../../../data/stories/types';
import { Geo, rng, type V3 } from '../../kit/geo';
import { clamp01, hash01, lerp, smoothstep } from '../../kit/math';
import { lighten, mix, shade, type ColorLike } from '../../kit/palette';
import { WHITE, backCard, bumps, curve, lerpC, noise2, panel, ridge, type Panel, type SetMaker } from '../paperKit';
import { HALO, VEIL, band, curl, cut, greatMoon, halo, longCloud, skyStars, strip } from './kit';

export type LunariaSetId = Extract<SetId, 'attic' | 'lunaria' | 'lunaria_gray' | 'lunaria_snow' | 'whispers' | 'mist' | 'tower' | 'loom' | 'dining' | 'bedroom' | 'silence' | 'lookout'>;

const patch = (x: number, z: number, k = 3): number => noise2(x * k + 5, z * k + 9);
/** A soft light on its own card, a little in front of what shines. */
const glow = (z: number, build: (g: Geo) => void): Panel => ({ ...panel(z, build), mat: HALO });

// ───────────────────────────── the house in the village ─────────────────────────────

/** Wooden floor: boards that run away from the reader. */
const boards = (a: ColorLike, b: ColorLike, dark: ColorLike) => (x: number, z: number): THREE.Color => {
  const u = (x + 1.5) * 5.4, i = Math.floor(u), seam = Math.abs(u - i - 0.5) > 0.46 ? 1 : 0, v = (z + 1) * 1.7 + hash01(i * 3.3) * 2, joint = Math.abs(v - Math.floor(v) - 0.5) > 0.485 ? 1 : 0;
  return lerpC(lerpC(a, b, hash01(i * 7.7 + Math.floor(v) * 2.1)).lerp(lerpC(a, b, noise2(x * 24, z * 3)), 0.35), dark, Math.max(seam, joint) * 0.55);
};

const attic: SetMaker = (f, time) => {
  const { hw, back } = f, night = time === 'night', w = hw * 0.965, dusk = time === 'sunset';
  const wood = night ? '#8A6FA6' : '#D9A878', woodHi = night ? '#A48AC0' : '#EBC296', beam = night ? '#5E4684' : '#A87450', beamHi = night ? '#7A60A2' : '#C08E66';
  const win: V3 = [0, back * 0.7, 0.012], R = 0.2;
  return {
    fine: true,
    light: night ? { color: '#FFDCB0', k: 0.84 } : dusk ? { color: '#FFDDB8', k: 0.98 } : { color: '#FFF0D2', k: 1 },
    ground: (x, z) => {
      const c = boards(night ? '#7E6699' : '#CF9C6C', night ? '#947BB0' : '#E2B486', night ? '#4E3A72' : '#9A6A48')(x, z);
      // the light of the round window lies on the floor
      const d = Math.hypot((x * hw + (z + 1) * 0.12) / 0.42, (z + 0.18) / 0.4);
      return c.lerp(lerpC(night ? '#C9BDF6' : '#FFF3CC', '#FFFFFF', 0.1), (1 - smoothstep(0.55, 1, d)) * (night ? 0.4 : 0.6));
    },
    panels: [
      // the gable: boards up to the ridge of the roof
      backCard(f, night ? ['#8D74AC', '#7E66A0', '#6A5490'] : ['#EFCBA0', '#E6BB8C', '#D6A678'], { arch: 0.05, deco: g => {
        for (let i = 0; i < 15; i++) { const y = lerp(0.03, back * 0.95, i / 14); g.box(w * 1.98, 0.008, 0.004, { at: [0, y, 0.003], c: night ? '#5E4A84' : '#C08E62' }, 0); }
        const R2 = rng(4);
        for (let i = 0; i < 26; i++) g.box(0.006, back / 15, 0.004, { at: [(R2() * 2 - 1) * w * 0.96, lerp(0.03, back * 0.95, (Math.floor(R2() * 14) + 0.5) / 14), 0.003], c: night ? '#5E4A84' : '#C08E62' }, 0);
        // round window with the sky of that hour
        g.ball(1, { at: win, s: [R + 0.055, R + 0.055, 0.008], c: WHITE }, 34); g.ball(1, { at: [win[0], win[1], 0.017], s: [R + 0.036, R + 0.036, 0.008], c: beamHi }, 34);
        g.ball(1, { at: [win[0], win[1], 0.024], s: [R, R, 0.007], c: { y: night ? ['#6E72CE', '#363B8C'] : dusk ? ['#FFD9A0', '#F2A0A8'] : ['#E2F7FF', '#8FD2F6'] }, glow: night ? 0.35 : 0.3 }, 34);
        if (night) { for (const [x, y, s] of [[-0.09, 0.06, 0.016], [0.02, 0.12, 0.012], [-0.03, -0.08, 0.012], [-0.12, -0.03, 0.01]] as const) g.star(s, 0.004, { at: [x, win[1] + y, 0.032], c: '#FFF3C4', glow: 0.9 }); g.ball(1, { at: [0.08, win[1] + 0.03, 0.03], s: [0.055, 0.055, 0.004], c: '#FFF1C6', glow: 0.9 }, 18); }
        else for (const [x, y, r] of [[-0.06, -0.03, 0.05], [0.01, -0.02, 0.062], [0.08, -0.035, 0.044]] as const) g.ball(1, { at: [x, win[1] + y, 0.03], s: [r * 1.2, r * 0.8, 0.004], c: '#FFFFFF' }, 12);
        for (const [a, b] of [[0.016, R * 2], [R * 2, 0.016]] as const) g.box(a, b, 0.008, { at: [win[0], win[1], 0.036], c: beamHi }, 0);
        // shelves with forgotten things
        for (const [x, y, l] of [[-0.68 * hw, back * 0.4, 0.3 * hw], [0.68 * hw, back * 0.46, 0.28 * hw]] as const) {
          g.box(l + 0.02, 0.05, 0.016, { at: [x, y, 0.012], c: WHITE }, 0); g.box(l, 0.032, 0.02, { at: [x, y, 0.02], c: beam }, 0);
          const cs = night ? ['#B58AC8', '#7FA0CE', '#C99AB8', '#9AB89E'] : ['#E8806A', '#6FA8D8', '#F2C25E', '#7FC49A'];
          let u = x - l / 2 + 0.03, i = x < 0 ? 0 : 3;
          while (u < x + l / 2 - 0.04) { const bw = 0.022 + hash01(i * 3.1) * 0.018, bh = 0.075 + hash01(i * 1.7) * 0.045; if (hash01(i * 5.9) > 0.25) g.box(bw, bh, 0.014, { at: [u, y + 0.016 + bh / 2, 0.022], rot: [0, 0, hash01(i * 9.1) > 0.8 ? 0.16 : 0], c: cs[i % 4] }, 0); u += bw + 0.006; i++; }
        }
      } }),
      // the slope of the roof: two boards with beams, like the inside of a paper tent
      panel(-0.9, g => {
        const s = (e: number): [number, number][] => [[-hw - e, 0], [-hw - e, back - 0.06 + e], [0, back + 0.02 + e], [hw + e, back - 0.06 + e], [hw + e, 0], [hw * 0.9 - e, 0], [hw * 0.86 - e, back * 0.5], [0, back * 0.93 - e], [-hw * 0.86 + e, back * 0.5], [-hw * 0.9 + e, 0]];
        g.extrude(s(0.016), 0.012, { at: [0, 0, -0.008], c: WHITE }, 0); g.extrude(s(0), 0.012, { c: { y: [shade(wood, 0.06), wood] } }, 0);
        for (const d of [-1, 1]) for (const t of [0.24, 0.52, 0.8]) { const x = d * hw * 0.9 * (1 - t) - d * 0.0, y = lerp(back * 0.55, back * 0.95, t); g.box(0.05, 0.17, 0.02, { at: [x, y, 0.014], rot: [0, 0, d * 0.62], c: beam }, 0.004); }
      }),
      // the big beam across, with a lamp and cobweb lace
      panel(-0.78, g => {
        const y = back * 0.88;
        g.box(hw * 1.94, 0.085, 0.012, { at: [0, y, -0.008], c: WHITE }, 0); g.box(hw * 1.92, 0.06, 0.02, { at: [0, y, 0], c: { y: [beam, beamHi] } }, 0.004);
        for (const d of [-1, 1]) { g.box(0.085, y, 0.012, { at: [d * hw * 0.9, y / 2, -0.008], c: WHITE }, 0); g.box(0.06, y, 0.02, { at: [d * hw * 0.9, y / 2, 0], c: { y: [beam, beamHi] } }, 0.004); g.box(0.04, 0.24, 0.018, { at: [d * hw * 0.83, y - 0.09, 0.002], rot: [0, 0, d * 0.8], c: beamHi }, 0.004); }
        for (let i = 0; i < 5; i++) { const a = -0.1 - i * 0.33; g.box(0.17, 0.004, 0.004, { at: [-hw * 0.85 + Math.cos(a) * 0.085, y - 0.04 + Math.sin(a) * 0.085, 0.012], rot: [0, 0, a], c: '#FFFFFF' }, 0); }
        for (const r of [0.06, 0.11, 0.155]) g.hoop(r, 0.003, { at: [-hw * 0.85, y - 0.04, 0.012], rot: [0, 0, -Math.PI / 2], c: '#FFFFFF' }, 12, 4, Math.PI / 2);
        const lx = hw * 0.42; g.box(0.006, 0.12, 0.006, { at: [lx, y - 0.08, 0.02], c: beam }, 0); g.cone(0.07, 0.05, { at: [lx, y - 0.15, 0.02], c: '#E8705E' }, 16); g.ball(0.03, { at: [lx, y - 0.18, 0.02], c: '#FFF0B8', glow: night ? 1 : 0.4 }, 12);
      }),
      ...(night ? [glow(-0.7, g => { halo(g, f, [hw * 0.42, back * 0.88 - 0.18, 0], 0.42, '#FFC87A', 0.5); halo(g, f, [0, win[1], 0], 0.46, '#8E92FF', 0.35); })] : [glow(-0.7, g => halo(g, f, [0, win[1], 0], 0.55, dusk ? '#FFB070' : '#FFE9B0', 0.3))]),
    ],
  };
};

const dining: SetMaker = (f, time) => {
  const { hw, back } = f, night = time !== 'day', w = hw * 0.965;
  const wall: [string, string, string] = night ? ['#FFDFAE', '#FAD09A', '#EFBC86'] : ['#FFF0CF', '#FFE8BC', '#FBDCA8'];
  const T = (c: ColorLike): THREE.Color => mix(c, '#7A4A6E', night ? 0.1 : 0);
  return {
    fine: true,
    light: night ? { color: '#FFE0B0', k: 0.95 } : { color: '#FFF4DE', k: 1 },
    ground: (x, z) => {
      const u = x * hw * 3.6 + 9, v = (z + 1) * 3.1, i = Math.floor(u), j = Math.floor(v), du = Math.abs(u - i - 0.5), dv = Math.abs(v - j - 0.5), seam = du > 0.46 || dv > 0.46 ? 1 : 0, dia = du + dv < 0.2 ? 1 : 0;
      return lerpC(lerpC('#D98860', '#E8A078', hash01(i * 3.1 + j * 7.3)), '#F6D9B8', seam * 0.8).lerp(lerpC('#F6E2C0', '#F6E2C0', 0), (dia && (i + j) % 2 ? 0.85 : 0));
    },
    panels: [
      backCard(f, wall, { arch: 0.05, deco: g => {
        // a band of talavera tiles, blue and yellow
        const ty = back * 0.3, ts = 0.115, n = Math.ceil((2 * w) / ts);
        g.box(w * 1.97, ts * 2 + 0.03, 0.008, { at: [0, ty, 0.002], c: '#FFFFFF' }, 0);
        for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) {
          const x = -w + ts * (i + 0.5), y = ty + (r - 0.5) * ts, blue = (i + r) % 2;
          if (Math.abs(x) > w - ts * 0.4) continue;
          g.box(ts * 0.9, ts * 0.9, 0.008, { at: [x, y, 0.006], c: T(blue ? '#5B86D8' : '#FFF8EA') }, 0);
          for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2 + (blue ? 0.785 : 0); g.ball(1, { at: [x + Math.cos(a) * 0.024, y + Math.sin(a) * 0.024, 0.012], rot: [0, 0, a], s: [0.02, 0.011, 0.003], c: T(blue ? '#FFFFFF' : '#5B86D8') }, 8); }
          g.ball(1, { at: [x, y, 0.014], s: [0.011, 0.011, 0.003], c: T('#F7B83C') }, 8);
        }
        // the window over the stove, with night or garden
        const wx = hw * 0.3, wy = back * 0.66, ww = 0.42, wh = 0.36;
        g.box(ww + 0.09, wh + 0.09, 0.01, { at: [wx, wy, 0.006], c: WHITE }, 0); g.box(ww + 0.06, wh + 0.06, 0.012, { at: [wx, wy, 0.012], c: T('#4FA6A0') }, 0);
        g.box(ww, wh, 0.01, { at: [wx, wy, 0.018], c: { y: night ? ['#6A6CC8', '#33367E'] : ['#E6F8FF', '#9AD8F6'] }, glow: night ? 0.25 : 0.1 }, 0);
        if (night) { skyStarsAt(g, wx, wy, ww, wh); g.ball(1, { at: [wx + 0.1, wy + 0.07, 0.025], s: [0.045, 0.045, 0.004], c: '#FFF1C6', glow: 0.9 }, 16); }
        else for (const [dx, dy, r] of [[-0.08, -0.12, 0.09], [0.08, -0.13, 0.1], [0, -0.14, 0.08]] as const) g.ball(1, { at: [wx + dx, wy + dy, 0.025], s: [r, r * 0.7, 0.004], c: '#A5DF9A' }, 12);
        for (const [a, b] of [[0.018, wh], [ww, 0.018]] as const) g.box(a, b, 0.008, { at: [wx, wy, 0.03], c: T('#4FA6A0') }, 0);
        // clay pots, a braid of garlic and dry chillies hang from a rail
        const ry = back * 0.86; g.box(hw * 1.0, 0.022, 0.014, { at: [hw * 0.36, ry, 0.012], c: T('#9A6240') }, 0);
        for (const [x, r, c] of [[0.0, 0.055, '#C9683E'], [0.16, 0.044, '#D98A4E'], [0.62, 0.06, '#C9683E']] as const) { const X = hw * x; g.box(0.006, 0.05, 0.006, { at: [X, ry - 0.03, 0.02], c: T('#7A4A34') }, 0); g.ball(1, { at: [X, ry - 0.09, 0.022], s: [r * 1.1, r, 0.02], c: { y: [T(shade(c, 0.12)), T(lighten(c, 0.12))] } }, 16); g.box(r * 1.3, 0.016, 0.02, { at: [X, ry - 0.09 + r * 0.8, 0.03], c: T(lighten(c, 0.2)) }, 0.004); }
        for (let i = 0; i < 4; i++) { g.ball(1, { at: [hw * 0.78 + (i % 2) * 0.03, ry - 0.05 - i * 0.045, 0.02], s: [0.026, 0.024, 0.014], c: '#FFF6EA' }, 10); g.taper([[hw * 0.86, ry - 0.03 - i * 0.05, 0.02], [hw * 0.86 + 0.02, ry - 0.075 - i * 0.05, 0.024], [hw * 0.86 + 0.05, ry - 0.1 - i * 0.05, 0.02]], t => 0.014 * (1 - t * 0.7), { c: T('#D8422E') }, 8, 6); }
        // family frames by the stairs
        for (const [x, y, s, c] of [[-0.16, 0.74, 0.085, '#F2A03C'], [-0.02, 0.62, 0.07, '#7FC49A'], [-0.2, 0.56, 0.06, '#E8806A']] as const) { const X = hw * x, Y = back * y; g.box(s * 2.1, s * 2.5, 0.01, { at: [X, Y, 0.006], c: T(c) }, 0.004); g.box(s * 1.6, s * 2, 0.008, { at: [X, Y, 0.012], c: '#FFFBEE' }, 0); g.ball(1, { at: [X, Y - s * 0.15, 0.018], s: [s * 0.45, s * 0.42, 0.004], c: T('#E9B48A') }, 12); for (const d of [-1, 1]) g.ball(1, { at: [X + d * s * 0.3, Y + s * 0.32, 0.017], s: [s * 0.16, s * 0.2, 0.004], c: T('#E9B48A') }, 8); }
      } }),
      // the staircase to the attic, on the left
      panel(-0.8, g => {
        const x0 = -hw * 0.99, n = 8, sw = (hw * 0.62) / n, sh = (back * 0.8) / n, pts: [number, number][] = [[x0, 0]];
        pts.push([x0, n * sh]); for (let i = n; i > 0; i--) { const x = x0 + (n - i) * sw; pts.push([x, i * sh], [x + sw, i * sh]); } pts.push([x0 + n * sw, 0]);
        cut(g, pts, [T('#C98A5C'), T('#E2AE7C')], 0, { edge: 0.016 });
        for (let i = 1; i <= n; i++) g.box(sw + 0.02, 0.022, 0.02, { at: [x0 + (n - i + 0.5) * sw + 0.006, i * sh, 0.008], c: T('#9A6240') }, 0.004);
        for (let i = 1; i <= n; i++) g.box(0.014, 0.26, 0.014, { at: [x0 + (n - i + 0.5) * sw, i * sh + 0.13, 0.014], c: T('#FFF3DC') }, 0.004);
        g.taper([[x0 + 0.5 * sw, n * sh + 0.27, 0.016], [x0 + (n - 0.5) * sw, sh + 0.27, 0.016], [x0 + (n + 0.1) * sw, sh + 0.2, 0.016]], () => 0.02, { c: T('#8A5434') }, 8, 7); g.ball(0.034, { at: [x0 + (n + 0.1) * sw, sh + 0.2, 0.016], c: T('#8A5434') }, 12);
      }),
      ...(night ? [glow(-0.6, g => halo(g, f, [hw * 0.24, back * 0.62, 0], 0.8, '#FFB45E', 0.24))] : []),
    ],
  };
};

/** The girls' room at the grandmother's, with the window that matters: night, the first light (`sunset`), or a bright morning. */
const bedroom: SetMaker = (f, time) => {
  const { hw, back } = f, night = time === 'night', dawn = time === 'sunset', w = hw * 0.965;
  const wall: [string, string, string] = night ? ['#8E9BDC', '#7A86CE', '#6570B8'] : dawn ? ['#DCCBF0', '#CDB4E6', '#B79AD6'] : ['#DDF5EC', '#C6EBE2', '#A8DAD4'];
  const T = (c: ColorLike): THREE.Color => mix(c, night ? '#4E57A6' : '#A58AD0', night ? 0.34 : dawn ? 0.14 : 0);
  const wx = hw * 0.46, wy = back * 0.63, ww = 0.62, wh = 0.56, x0 = wx - ww / 2, y0 = wy - wh / 2;
  const sky = night ? ['#7E86DA', '#474FB0', '#2C327E'] : dawn ? ['#FFD08E', '#F297A8', '#6E78D0'] : ['#CDEFFC', '#9FD9F6', '#6DBDEC'];
  const frame = T('#FFFDF6'), cloth = T(night ? '#F08AA8' : '#FF9DB6');
  return {
    fine: true,
    light: night ? { color: '#D9DCFF', k: 0.92 } : dawn ? { color: '#FFE3D6', k: 0.98 } : { color: '#FFF8E6', k: 1.02 },
    ground: (x, z) => {
      const c = boards(T('#DDB083'), T('#EDC79C'), T('#A8764E'))(x, z);
      // a round rug with a ring of stars
      const rx = x * hw, rz = (z - 0.36) * 0.74, d = Math.hypot(rx, rz * 1.5), a = Math.atan2(rz * 1.5, rx);
      if (d < 0.72) { const ring = d > 0.64 ? 0 : d > 0.58 ? 1 : 2, k = Math.floor((a / (Math.PI * 2)) * 14 + 14); c.copy(T(ring === 0 ? '#F7A8C0' : ring === 1 ? '#FFF6E8' : '#A9D6EE')); if (ring === 2) { const ca = ((k + 0.5) / 14) * Math.PI * 2, sx = Math.cos(ca) * 0.47 - Math.cos(a) * d, sz = Math.sin(ca) * 0.47 - Math.sin(a) * d; if (Math.hypot(sx, sz) < 0.036) c.copy(T('#FFF3C4')); if (d < 0.26) c.lerp(T('#FFF6E8'), 0.75); } }
      // the light of the window lies on the floor
      const l = Math.max(Math.abs((x * hw - wx + (z + 1) * 0.16) / 0.3), Math.abs((z + 0.36) / 0.42));
      return c.lerp(lerpC(night ? '#C9CCFF' : dawn ? '#FFD2BC' : '#FFF6D2', '#FFFFFF', 0.1), (1 - smoothstep(0.82, 1.04, l)) * (night ? 0.42 : 0.5));
    },
    panels: [
      backCard(f, wall, { arch: 0.05, deco: g => {
        // wallpaper with small stars, and white boards below
        for (let r = 0; r < 9; r++) for (let i = -8; i <= 8; i++) { const x = i * 0.19 + (r % 2) * 0.095, y = back * 0.34 + r * 0.115; if (Math.abs(x) < w - 0.05 && y < back * 0.95) g.star(0.015, 0.003, { at: [x, y, 0.003], c: night ? '#C6CDFF' : dawn ? '#F6E9FF' : '#FFFFFF', glow: night ? 0.35 : 0 }); }
        g.box(w * 1.97, back * 0.27, 0.008, { at: [0, back * 0.135, 0.004], c: { y: [T('#EDE6F4'), T('#FFFFFF')] } }, 0); g.box(w * 1.97, 0.03, 0.016, { at: [0, back * 0.275, 0.008], c: frame }, 0);
        for (let i = -9; i <= 9; i++) if (Math.abs(i * 0.16) < w) g.box(0.006, back * 0.24, 0.004, { at: [i * 0.16, back * 0.135, 0.01], c: T('#D6CCE4') }, 0);
        // the window and what is outside at that hour
        g.box(ww + 0.12, wh + 0.12, 0.01, { at: [wx, wy, 0.008], c: WHITE }, 0); g.box(ww + 0.085, wh + 0.085, 0.014, { at: [wx, wy, 0.014], c: frame }, 0);
        for (const k of [0, 1]) g.box(ww, wh / 2, 0.008, { at: [wx, wy + (k - 0.5) * wh * 0.5, 0.022], c: { y: [sky[k], sky[k + 1]] }, glow: night ? 0.3 : 0.08 }, 0);
        if (night) { skyStarsAt(g, wx, wy, ww, wh); g.ball(1, { at: [wx - 0.17, wy + 0.13, 0.03], s: [0.062, 0.062, 0.004], c: '#FFF1C6', glow: 0.9 }, 20); }
        if (dawn) { for (const [dx, dy, s] of [[-0.2, 0.2, 0.012], [-0.05, 0.235, 0.009], [0.2, 0.22, 0.01]] as const) g.star(s, 0.004, { at: [wx + dx, wy + dy, 0.03], c: '#FFFBE6', glow: 0.8 }); g.ball(1, { at: [wx + 0.1, y0 + 0.13, 0.028], s: [0.085, 0.085, 0.004], c: '#FFE79A', glow: 0.35 }, 20); }
        if (!night) for (const [dx, dy, r] of [[-0.14, 0.06, 0.05], [-0.07, 0.075, 0.062], [0.0, 0.06, 0.046]] as const) g.ball(1, { at: [wx + dx, wy + dy, 0.029], s: [r * 1.25, r * 0.72, 0.004], c: dawn ? '#FFE3E6' : '#FFFFFF' }, 14);
        const hills = night ? ['#4A5BB0', '#37468F'] : dawn ? ['#A88AC8', '#7F72B8'] : ['#A6DFA2', '#74C592'];
        for (const [i, dx, r, h] of [[0, -0.16, 0.2, 0.13], [0, 0.18, 0.22, 0.15], [1, 0.02, 0.24, 0.09]] as const) { const p: [number, number][] = []; for (let k = 0; k <= 18; k++) { const u = k / 18, x = wx + dx + (u * 2 - 1) * r; if (x < x0 || x > x0 + ww) continue; p.push([x, y0 + h * Math.sin(u * Math.PI)]); } if (p.length > 2) { p.push([p[p.length - 1][0], y0], [p[0][0], y0]); g.extrude(p, 0.004, { at: [0, 0, 0.03 + i * 0.003], c: hills[i] }, 0); } }
        for (const [a, b] of [[0.02, wh], [ww, 0.02]] as const) g.box(a, b, 0.008, { at: [wx, wy, 0.042], c: frame }, 0);
        // a door on the left, for whoever comes in at midnight
        const dx = -hw * 0.8, dh = back * 0.68; g.box(0.38, dh + 0.05, 0.01, { at: [dx, dh / 2 + 0.02, 0.01], c: WHITE }, 0); g.box(0.35, dh + 0.03, 0.014, { at: [dx, dh / 2 + 0.01, 0.014], c: T('#B98458') }, 0); g.box(0.29, dh, 0.014, { at: [dx, dh / 2, 0.02], c: { y: [T('#D39A68'), T('#E8B684')] } }, 0);
        for (const y of [0.27, 0.72]) g.box(0.19, dh * 0.34, 0.006, { at: [dx, dh * y, 0.03], c: T('#F3CB9C') }, 0.004); g.ball(0.02, { at: [dx + 0.11, dh * 0.47, 0.04], c: T('#FFD25E') }, 12); g.star(0.055, 0.006, { at: [dx, dh * 0.74, 0.04], c: T('#FFF3C4') });
        // drawings on the wall, stuck with tape
        for (const [x, y, s, c, k] of [[-0.42, 0.72, 0.085, '#BFE3FF', 0], [-0.2, 0.61, 0.075, '#FFE3EE', 1], [-0.45, 0.47, 0.066, '#FFF0C4', 2]] as const) {
          const X = hw * x, Y = back * y, r = k === 1 ? -0.09 : 0.07; g.box(s * 2.2, s * 1.8, 0.006, { at: [X, Y, 0.008], rot: [0, 0, r], c: WHITE }, 0); g.box(s * 1.95, s * 1.55, 0.006, { at: [X, Y, 0.013], rot: [0, 0, r], c: T(c) }, 0); g.box(s * 0.6, s * 0.24, 0.004, { at: [X, Y + s * 0.92, 0.02], rot: [0, 0, r], c: T('#FFD98A') }, 0);
          if (k === 0) { g.ball(1, { at: [X, Y - s * 0.1, 0.02], s: [s * 0.42, s * 0.36, 0.004], c: T('#7FC8FF') }, 14); for (const d of [-1, 1]) g.cone(s * 0.15, s * 0.34, { at: [X + d * s * 0.26, Y + s * 0.28, 0.02], c: T('#7FC8FF') }, 3); }
          if (k === 1) for (const d of [-1, 0, 1]) { g.ball(1, { at: [X + d * s * 0.5, Y - s * 0.12, 0.02], s: [s * 0.2, s * 0.2, 0.004], c: T(['#F7A8C0', '#FFC25E', '#A98AE0'][d + 1]) }, 10); g.ball(1, { at: [X + d * s * 0.5, Y - s * 0.44, 0.02], s: [s * 0.16, s * 0.22, 0.004], c: T(['#EE7FA2', '#F2A03C', '#8A6ACB'][d + 1]) }, 10); }
          if (k === 2) g.star(s * 0.5, 0.006, { at: [X, Y, 0.02], c: T('#FFC24A') });
        }
      } }),
      // curtains, the sill with a little cactus, and a garland of paper moons
      panel(-0.88, g => {
        const top = wy + wh / 2 + 0.1; g.cyl(0.013, 0.013, ww + 0.36, { at: [wx, top, 0], rot: [0, 0, Math.PI / 2], c: T('#D9A05E') }, 10); for (const d of [-1, 1]) g.star(0.036, 0.012, { at: [wx + d * (ww / 2 + 0.18), top, 0], c: T('#FFD25E') });
        for (const d of [-1, 1]) {
          const e = wx + d * (ww / 2 + 0.15), pts: [number, number][] = [[e, top - 0.01]], N = 14; for (let i = 0; i <= N; i++) { const t = i / N; pts.push([e - d * (0.2 - 0.12 * Math.sin(Math.min(1, t * 1.35) * Math.PI * 0.5) + (t > 0.74 ? (t - 0.74) * 0.24 : 0)), top - 0.01 - t * (wh + 0.16)]); } pts.push([e + d * 0.01, top - 0.01 - wh - 0.16]);
          cut(g, pts, [shade(cloth, 0.1), lighten(cloth, 0.12)], 0, { edge: 0.012 });
          for (const k of [0.25, 0.55]) g.taper([[e - d * 0.17 * k, top - 0.03, 0.014], [e - d * (0.1 * k + 0.02), top - 0.3, 0.014], [e - d * 0.1 * k, top - wh - 0.1, 0.014]], () => 0.005, { c: shade(cloth, 0.1) }, 8, 5);
          g.box(0.115, 0.03, 0.016, { at: [e - d * 0.052, top - 0.02 - (wh + 0.16) * 0.74, 0.008], c: T('#FFD98A') }, 0.004);
        }
        g.box(ww + 0.18, 0.045, 0.05, { at: [wx, y0 - 0.06, 0.0], c: { y: [T('#E4DCEE'), frame] } }, 0.008);
      }),
      panel(-0.8, g => {
        const a: V3 = [-hw * 0.6, back * 0.9, 0], b: V3 = [hw * 0.1, back * 0.92, 0], at = (t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - 0.1 * Math.sin(t * Math.PI), 0];
        g.taper(Array.from({ length: 13 }, (_, i) => at(i / 12)), () => 0.004, { c: T('#FFFFFF') }, 24, 5);
        for (let i = 0; i < 6; i++) { const p = at((i + 0.5) / 6), y = p[1] - 0.05; g.box(0.004, 0.04, 0.004, { at: [p[0], p[1] - 0.02, 0], c: T('#FFFFFF') }, 0); if (i % 2) g.star(0.036, 0.006, { at: [p[0], y - 0.016, 0.002], c: T(['#FFD25E', '#F7A8C0', '#8FD8EE'][(i >> 1) % 3]), glow: night ? 0.4 : 0 }); else { const m: [number, number][] = []; for (let k = 0; k <= 14; k++) { const u = -1.9 + (k / 14) * 3.8; m.push([p[0] + Math.cos(u) * -0.036, y - 0.014 + Math.sin(u) * 0.036]); } for (let k = 14; k >= 0; k--) { const u = -1.35 + (k / 14) * 2.7; m.push([p[0] + 0.02 + Math.cos(u) * -0.034, y - 0.014 + Math.sin(u) * 0.029]); } g.extrude(m, 0.006, { at: [0, 0, 0.002], c: T('#FFF3C4'), glow: night ? 0.45 : 0 }, 0); } }
      }),
      glow(-0.7, g => halo(g, f, [wx, wy, 0], night ? 0.62 : 0.66, night ? '#9BA4FF' : dawn ? '#FFA88C' : '#FFF0C0', night ? 0.32 : dawn ? 0.16 : 0.08)),
    ],
  };
};
function skyStarsAt(g: Geo, x: number, y: number, w: number, h: number): void {
  for (let i = 0; i < 7; i++) g.star(0.007 + hash01(i * 3.3) * 0.008, 0.004, { at: [x + (hash01(i * 7.7) - 0.5) * w * 0.86, y + (hash01(i * 4.1 + 1) - 0.4) * h * 0.8, 0.024], c: '#FFF3C4', glow: 0.9 });
}

// ───────────────────────────── Lunaria ─────────────────────────────

/** A river that runs up into the sky: a ribbon with lines of light on it. */
function river(g: Geo, pts: [number, number][], w0: number, w1: number, c: [ColorLike, ColorLike], line: ColorLike, z: number, lit: number, edge = 0.016): void {
  const W = (t: number): number => lerp(w0, w1, Math.pow(t, 0.8)) * smoothstep(1.02, 0.86, t);
  strip(g, pts, W, c, z, { edge, glow: lit * 0.4, n: 40 });
  for (const [k, off] of [[0.12, -0.42], [0.09, 0.1], [0.07, 0.5]] as const) g.extrude(band(pts.map(([x, y], i) => [x + off * W(i / (pts.length - 1)), y] as [number, number]), t => Math.max(0.0015, W(t) * k * (0.6 + 0.4 * Math.sin(t * 24 + off * 9))), 40), 0.006, { at: [0, 0, z + 0.008], c: line, glow: lit * 0.7 }, 0);
}
/** Crystals that grow from the ground. */
function crystals(g: Geo, x: number, y: number, s: number, c: ColorLike, z: number, lit: number): void {
  for (const [dx, h, a, k] of [[0, 1, 0, 0], [-0.24, 0.62, 0.34, 0.12], [0.24, 0.7, -0.3, 0.2], [0.42, 0.4, -0.62, 0.05]] as const) {
    const w = 0.15 * s, H = h * s * 0.62, pts: [number, number][] = [[-w * 0.6, 0], [w * 0.6, 0], [w * 0.62, H * 0.72], [0, H], [-w * 0.62, H * 0.7]];
    const spin = (p: [number, number], e = 0): [number, number] => { const l = Math.hypot(p[0], p[1] - H / 2) || 1, X = p[0] + (p[0] / l) * e, Y = p[1] + ((p[1] - H / 2) / l) * e; return [x + dx * s * 0.6 + X * Math.cos(a) - Y * Math.sin(a), Math.max(0, y + X * Math.sin(a) + Y * Math.cos(a))]; };
    g.extrude(pts.map(p => spin(p, 0.014)), 0.01, { at: [0, 0, z - 0.006], c: WHITE }, 0);
    g.extrude(pts.map(p => spin(p)), 0.01, { at: [0, 0, z], c: { y: [shade(c, 0.1), lighten(c, 0.25 + k)] }, glow: 0.3 * lit }, 0);
    g.extrude([pts[1], pts[2], pts[3], [0, H * 0.1]].map(p => spin(p as [number, number])), 0.006, { at: [0, 0, z + 0.008], c: lighten(c, 0.5), glow: 0.4 * lit }, 0);
  }
}
/** A round, soft tree of Lunaria: a curl of card on a thin trunk. */
function moonTree(g: Geo, x: number, y: number, h: number, c: ColorLike, trunk: ColorLike, z: number, dir: 1 | -1 = 1): void {
  strip(g, [[x, y], [x + dir * 0.03 * h, y + h * 0.35], [x - dir * 0.02 * h, y + h * 0.62]], t => 0.045 * h * (1 - t * 0.5), trunk, z - 0.004, { edge: 0.01, n: 12 });
  g.ball(1, { at: [x, y + h * 0.72, z - 0.002], s: [h * 0.27 + 0.014, h * 0.29 + 0.014, 0.006], c: WHITE }, 22);
  g.ball(1, { at: [x, y + h * 0.72, z + 0.005], s: [h * 0.27, h * 0.29, 0.007], c: { y: [shade(c, 0.12), lighten(c, 0.16)] } }, 22);
  curl(g, x + dir * h * 0.21, y + h * 0.72, h * 0.23, dir, lighten(c, 0.42), z + 0.013, 1.3);
}

interface LunaLook { sky: [string, string, string]; far: [string, string]; mid: [string, string]; near: [string, string]; river: [string, string]; line: string; ground: [string, string, string]; light: { color: string; k: number }; dim: number; stars: number }
const LUNA: Record<'day' | 'sunset' | 'night', LunaLook> = {
  // (day = as it should be, full of light; sunset = with its stars going out; night = with hardly any)
  day: { sky: ['#E9C8FF', '#A98AE8', '#5C4BB4'], far: ['#8E78D6', '#B9A2EE'], mid: ['#5FA8B8', '#93D8CC'], near: ['#6E5CB8', '#A592E6'], river: ['#8FE6F2', '#E2FCFF'], line: '#FFFFFF', ground: ['#7E8FD0', '#A3B8EA', '#C9B0F0'], light: { color: '#EDE0FF', k: 0.98 }, dim: 0, stars: 44 },
  sunset: { sky: ['#D3B2F2', '#8E72D2', '#46399A'], far: ['#7A66C2', '#A48EDE'], mid: ['#4F8FA4', '#7DBFBA'], near: ['#5C4CA4', '#8E7CD0'], river: ['#7FD2E6', '#C9F0F8'], line: '#F2FDFF', ground: ['#6E7CC0', '#90A2D8', '#B29CE0'], light: { color: '#DFD0FF', k: 0.9 }, dim: 0.1, stars: 16 },
  night: { sky: ['#9A84CE', '#5C4CA6', '#2A2468'], far: ['#5C4EA0', '#7E6EC0'], mid: ['#3C6E8A', '#5E9AA4'], near: ['#453A86', '#6A5CB0'], river: ['#6FB8D6', '#A9DCEE'], line: '#DDF6FF', ground: ['#545EA0', '#7280BC', '#8A78BE'], light: { color: '#C4B8FF', k: 0.8 }, dim: 0.22, stars: 6 },
};

/** The violet land. `mood`: grey while the moon is wrapped up or the names are gone. */
const lunaria: SetMaker = (f, time, seed) => {
  const { hw, back } = f, L = LUNA[time], mx = hw * 0.42, my = back * 0.7, mr = Math.min(0.31, hw * 0.3), lit = 1 - L.dim * 1.6;
  return {
    light: L.light,
    ground: (x, z) => {
      const c = lerpC(L.ground[0], L.ground[1], patch(x * hw, z)), px = -0.42 * hw + 0.3 * Math.sin(z * 2.1 + 0.6), d = Math.abs(x * hw - px) + (noise2(x * 8, z * 8) - 0.5) * 0.05;
      c.lerp(lerpC(L.ground[2], L.ground[2], 0), smoothstep(0.6, 0.86, patch(x + 4, z, 4.4)) * 0.7);
      const wet = 1 - smoothstep(0.085, 0.13, d);
      if (wet > 0) c.lerp(lerpC(L.river[0], L.river[1], 0.4 + 0.6 * smoothstep(0.35, 0.65, noise2(x * 5 + 3, z * 16))), wet);
      return c;
    },
    panels: [
      backCard(f, L.sky, { arch: 0.17, deco: g => {
        skyStars(g, seed, L.stars, hw * 0.88, back * 0.36, back * 0.93, 0.012, undefined, (x, y) => Math.hypot(x - mx, y - my) > mr * 1.25);
        greatMoon(g, mx, my, mr, 0.012, { dim: L.dim });
        for (const [x, y, s] of [[mx - mr * 0.95, my - mr * 0.75, 0.75], [mx + mr * 0.65, my - mr * 0.95, 0.6], [-hw * 0.7, back * 0.62, 0.55]] as const) longCloud(g, x, y, s, mix(L.sky[0], '#FFFFFF', 0.4), 0.034);
      } }),
      glow(-0.95, g => halo(g, f, [mx, my, 0], mr * 2.3, '#FFE7A8', 0.42 * lit)),
      panel(-0.9, g => {
        ridge(g, hw, x => bumps(seed + 21, 0.13, back * 0.26)(x) + 0.1 * Math.exp(-(((x + hw * 0.85) / 0.3) ** 2)), { y: L.far });
        // two rivers leave the hills and go up to the stars
        river(g, [[-hw * 0.52, back * 0.1], [-hw * 0.6, back * 0.3], [-hw * 0.4, back * 0.46], [-hw * 0.56, back * 0.66], [-hw * 0.34, back * 0.93]], 0.07, 0.014, [L.river[0], L.river[1]], L.line, 0.014, lit);
      }),
      panel(-0.76, g => {
        ridge(g, hw, bumps(seed + 5, 0.07, back * 0.16), { y: L.mid });
        river(g, [[hw * 0.86, 0.02], [hw * 0.7, back * 0.14], [hw * 0.86, back * 0.28], [hw * 0.74, back * 0.42]], 0.045, 0.01, [L.river[0], L.river[1]], L.line, 0.012, lit, 0.012);
        for (const [x, h, d] of [[-0.86, 0.42, 1], [0.12, 0.3, -1], [0.44, 0.24, 1]] as const) moonTree(g, x * hw, bumps(seed + 5, 0.07, back * 0.16)(x * hw) - 0.03, h, x < 0 ? '#F2A8D6' : '#8FE0C8', mix('#7A6AC0', L.sky[2], L.dim), 0.016, d as 1 | -1);
      }),
      panel(-0.62, g => {
        ridge(g, hw, x => 0.05 + 0.085 * smoothstep(0.45 * hw, hw, Math.abs(x)) + 0.02 * Math.sin(x * 9 + seed), { y: L.near });
        crystals(g, -hw * 0.8, 0.08, 0.44, '#C9A4FF', 0.014, lit); crystals(g, hw * 0.88, 0.07, 0.34, '#8FE8F0', 0.014, lit);
      }),
    ],
  };
};

/** Lunaria ill of grey: day = without names, night = with the moon wrapped up like a mummy. */
const lunariaGray: SetMaker = (f, time, seed) => {
  const { hw, back } = f, night = time === 'night', mx = hw * 0.4, my = back * 0.68, mr = Math.min(0.31, hw * 0.3);
  const sky: [string, string, string] = night ? ['#8E8AAE', '#5E5A88', '#33305C'] : ['#D6D2E2', '#A29EBC', '#6E6A92'];
  const far: [string, string] = night ? ['#565278', '#74709A'] : ['#8C88A8', '#ACA8C2'], mid: [string, string] = night ? ['#4A5670', '#667490'] : ['#7E8CA0', '#A2AEBC'], near: [string, string] = night ? ['#403C66', '#5C5886'] : ['#726E94', '#9490B0'];
  return {
    light: night ? { color: '#C9C6E8', k: 0.74 } : { color: '#E6E4F2', k: 0.86 },
    ground: (x, z) => {
      const c = lerpC(night ? '#565A80' : '#8A8EA8', night ? '#6C7096' : '#A8ACC0', patch(x * hw, z));
      // patches where the colour is already gone
      c.lerp(lerpC(night ? '#8C8CA6' : '#D2D2DC', '#FFFFFF', 0.12), smoothstep(0.6, 0.72, patch(x + 2, z - 1, 2.6)) * 0.75);
      const px = -0.42 * hw + 0.3 * Math.sin(z * 2.1 + 0.6), wet = 1 - smoothstep(0.07, 0.11, Math.abs(x * hw - px) + (noise2(x * 8, z * 8) - 0.5) * 0.05);
      return wet > 0 ? c.lerp(lerpC(night ? '#7484A8' : '#B4C2D4', '#FFFFFF', 0.1), wet * 0.8) : c;
    },
    panels: [
      backCard(f, sky, { arch: 0.17, deco: g => {
        skyStars(g, seed, night ? 5 : 9, hw * 0.88, back * 0.4, back * 0.92, 0.01, ['#CFCBE0', '#E2DFEE'], (x, y) => Math.hypot(x - mx, y - my) > mr * 1.25);
        greatMoon(g, mx, my, mr, 0.012, { dim: night ? 0.75 : 0.5 });
        if (night) { // the Weaver's grey cloth, round and round, with a thread that hangs down
          for (let i = 0; i < 6; i++) { const a = -0.5 + (i % 2) * 0.62 + i * 0.04, y = my + mr * (0.78 - i * 0.31), half = mr * Math.sqrt(Math.max(0.1, 1 - ((y - my) / mr) ** 2)) * 1.08; strip(g, [[mx - half, y - Math.sin(a) * half * 0.55], [mx, y + 0.02], [mx + half, y + Math.sin(a) * half * 0.55]], t => mr * 0.13 * (0.75 + 0.25 * Math.sin(t * Math.PI)), i % 2 ? '#8B87A8' : '#A19DBC', 0.03 + i * 0.006, { edge: 0.006, n: 16 }); }
          strip(g, [[mx + mr * 0.7, my - mr * 0.6], [mx + mr * 0.95, my - mr * 1.2], [mx + mr * 0.7, my - mr * 1.75]], t => 0.014 * (1 - t * 0.6), '#A19DBC', 0.05, { edge: 0.004, n: 14 });
        }
        for (const [x, y, s] of [[-hw * 0.55, back * 0.78, 0.8], [mx + mr * 0.4, my - mr * 1.05, 0.7], [-hw * 0.2, back * 0.6, 0.5]] as const) longCloud(g, x, y, s, night ? '#7A769C' : '#C2BED2', 0.07);
      } }),
      panel(-0.9, g => {
        ridge(g, hw, x => bumps(seed + 21, 0.13, back * 0.26)(x) + 0.1 * Math.exp(-(((x + hw * 0.85) / 0.3) ** 2)), { y: far });
        // the river stopped halfway up: it no longer remembers where it was going
        river(g, [[-hw * 0.52, back * 0.1], [-hw * 0.6, back * 0.28], [-hw * 0.42, back * 0.42], [-hw * 0.5, back * 0.52]], 0.07, 0.05, night ? ['#6C7CA2', '#92A2C2'] : ['#A4B4C8', '#D2DCE6'], night ? '#A9B4CE' : '#F2F6FA', 0.014, 0);
        for (const [dx, dy, r] of [[0.02, 0.1, 0.018], [-0.05, 0.05, 0.013], [0.07, 0.03, 0.012]] as const) g.ball(1, { at: [-hw * 0.5 + dx, back * 0.52 + dy, 0.02], s: [r, r * 1.3, 0.006], c: night ? '#92A2C2' : '#D2DCE6' }, 10);
      }),
      panel(-0.76, g => {
        ridge(g, hw, bumps(seed + 5, 0.07, back * 0.16), { y: mid });
        for (const [x, h, d] of [[-0.86, 0.42, 1], [0.12, 0.3, -1], [0.44, 0.24, 1]] as const) moonTree(g, x * hw, bumps(seed + 5, 0.07, back * 0.16)(x * hw) - 0.03, h, night ? '#726E94' : '#B2AEC6', night ? '#4A466E' : '#8480A0', 0.016, d as 1 | -1);
      }),
      panel(-0.62, g => {
        ridge(g, hw, x => 0.05 + 0.085 * smoothstep(0.45 * hw, hw, Math.abs(x)) + 0.02 * Math.sin(x * 9 + seed), { y: near });
        crystals(g, -hw * 0.8, 0.08, 0.44, night ? '#7A769E' : '#BCB8D0', 0.014, 0); crystals(g, hw * 0.88, 0.07, 0.34, night ? '#7A8AA2' : '#B8C4D0', 0.014, 0);
      }),
    ],
  };
};

/** Lunaria in winter: grey snow, bare trees with empty frames, the river a ribbon of ice held in the air. */
const lunariaSnow: SetMaker = (f, _time, seed) => {
  const { hw, back } = f, mx = hw * 0.36, my = back * 0.74, mr = Math.min(0.29, hw * 0.28);
  const bare = (g: Geo, x: number, y: number, h: number, c: ColorLike, z: number, d: 1 | -1, frame = false): void => {
    const B = (pts: [number, number][], w: number): void => strip(g, pts, t => w * (1 - t * 0.75), c, z, { edge: 0.008, n: 14 });
    B([[x, y], [x + d * 0.03 * h, y + 0.4 * h], [x - d * 0.04 * h, y + 0.75 * h], [x + d * 0.05 * h, y + h]], 0.05 * h);
    B([[x + d * 0.02 * h, y + 0.42 * h], [x + d * 0.2 * h, y + 0.56 * h], [x + d * 0.36 * h, y + 0.58 * h]], 0.028 * h);
    B([[x, y + 0.55 * h], [x - d * 0.18 * h, y + 0.72 * h], [x - d * 0.24 * h, y + 0.9 * h]], 0.024 * h);
    for (const [bx, by, r] of [[0.28, 0.6, 0.05], [-0.2, 0.8, 0.045], [0.04, 1.0, 0.04]] as const) g.ball(1, { at: [x + d * bx * h, y + by * h, z + 0.01], s: [r * h * 1.6, r * h * 0.7, 0.006], c: '#FFFFFF' }, 10);
    if (frame) { const fx = x + d * 0.31 * h, fy = y + 0.34 * h; g.box(0.005, 0.14 * h, 0.005, { at: [fx, y + 0.5 * h, z + 0.012], c: '#8E90B8' }, 0); g.hoop(0.095 * h, 0.017 * h, { at: [fx, fy, z + 0.014], s: [0.82, 1.1, 1], c: '#C9B27E' }, 24, 6); g.star(0.022 * h, 0.006, { at: [fx, fy + 0.115 * h, z + 0.018], c: '#E6D3A0' }); }
  };
  return {
    light: { color: '#D8DAFA', k: 0.86 },
    ground: (x, z) => lerpC(lerpC('#B9BEDC', '#E4E8F6', patch(x * hw, z, 2.4)), '#FFFFFF', smoothstep(0.55, 0.9, patch(x + 3, z, 5)) * 0.8),
    panels: [
      backCard(f, ['#C2C2E4', '#8486BC', '#474A84'], { arch: 0.17, deco: g => {
        skyStars(g, seed, 9, hw * 0.88, back * 0.5, back * 0.93, 0.01, ['#DDE0FA', '#FFFFFF'], (x, y) => Math.hypot(x - mx, y - my) > mr * 1.3);
        greatMoon(g, mx, my, mr, 0.012, { dim: 0.2 });
        for (const [x, y, s, c] of [[mx - 0.12, my - 0.09, 1.15, '#A6A8D4'], [mx + 0.2, my + 0.07, 0.8, '#9698C8'], [-hw * 0.55, back * 0.8, 0.8, '#9698C8'], [-hw * 0.1, back * 0.62, 0.6, '#A6A8D4']] as const) longCloud(g, x, y, s, c, 0.05);
      } }),
      glow(-0.95, g => halo(g, f, [mx, my, 0], mr * 2, '#C9CCFF', 0.3)),
      panel(-0.9, g => {
        ridge(g, hw, bumps(seed + 21, 0.12, back * 0.27), { y: ['#8E94C4', '#C6CCEA'] });
        // ice held in the air, with icicles
        const pts: [number, number][] = [[-hw * 0.62, back * 0.08], [-hw * 0.66, back * 0.3], [-hw * 0.4, back * 0.44], [-hw * 0.5, back * 0.66], [-hw * 0.26, back * 0.9]];
        river(g, pts, 0.075, 0.02, ['#A9D4F0', '#EAF8FF'], '#FFFFFF', 0.014, 0.6);
        const c = new THREE.SplineCurve(pts.map(p => new THREE.Vector2(p[0], p[1])));
        for (let i = 0; i < 9; i++) { const p = c.getPoint(0.24 + i * 0.075), l = 0.04 + hash01(i * 3.1) * 0.07; g.extrude([[-0.01, 0], [0.01, 0], [0, -l]], 0.007, { at: [p.x + (hash01(i) - 0.5) * 0.05, p.y - 0.03, 0.026], c: '#DDF2FF', glow: 0.3 }, 0); }
      }),
      panel(-0.76, g => {
        ridge(g, hw, bumps(seed + 5, 0.07, back * 0.17), { y: ['#A6ACD6', '#E2E8FA'] });
        bare(g, hw * 0.78, back * 0.13, 0.66, '#7A7AA8', 0.014, -1, true); bare(g, -hw * 0.9, back * 0.12, 0.5, '#7A7AA8', 0.014, 1); bare(g, hw * 0.12, back * 0.15, 0.36, '#9092BE', 0.01, 1, true);
      }),
      panel(-0.62, g => ridge(g, hw, x => 0.045 + 0.09 * smoothstep(0.4 * hw, hw, Math.abs(x)) + 0.018 * Math.sin(x * 8 + seed), { y: ['#C6CCEA', '#FFFFFF'] })),
    ],
  };
};

/** The forest that says your fears in a low voice: trees with a sleepy face in the bark, and curls that go round. */
const whispers: SetMaker = (f, time, seed) => {
  const { hw, back } = f, dark = time === 'night', K = dark ? 0.28 : 0, D = (c: string): THREE.Color => mix(c, '#1E1A4A', K);
  const oldTree = (g: Geo, x: number, w: number, lean: number, c: [ColorLike, ColorLike], z: number, face: number): void => {
    const h = back * 1.02, d = Math.sign(lean) || 1;
    strip(g, [[x - d * w * 0.4, 0], [x, h * 0.25], [x + lean * 0.35, h * 0.6], [x + lean, h]], t => w * (t < 0.12 ? 1.5 - t * 4.2 : 1 - t * 0.25), c, z, { edge: 0.018, n: 26 });
    for (const [t, l, s] of [[0.52, 0.34, d], [0.66, 0.42, -d], [0.8, 0.3, d]] as const) { const bx = x + lean * 0.35 + (lean * 0.65) * ((t - 0.4) / 0.6), by = h * t; strip(g, [[bx, by], [bx + s * l * 0.5, by + 0.06], [bx + s * l * 0.8, by + 0.02], [bx + s * l, by + 0.1]], u => w * 0.36 * (1 - u * 0.85), c, z - 0.004, { edge: 0.012, n: 16 }); }
    if (face) { // eyes shut and a small round mouth, like somebody who talks in their sleep
      const fy = h * 0.4, fx = x + lean * 0.12, s = w * 1.2 * face, ink = mix(c[0], '#0E2440', 0.62);
      for (const e of [-1, 1]) g.hoop(s * 0.27, s * 0.07, { at: [fx + e * s * 0.4, fy + s * 0.34, z + 0.014], rot: [0, 0, Math.PI], c: ink }, 14, 5, Math.PI);
      g.ball(1, { at: [fx, fy - s * 0.3, z + 0.012], s: [s * 0.27, s * 0.36, 0.006], c: lighten(c[1], 0.22) }, 16); g.ball(1, { at: [fx, fy - s * 0.31, z + 0.016], s: [s * 0.19, s * 0.27, 0.006], c: ink }, 14);
    }
  };
  return {
    light: dark ? { color: '#BFE0E8', k: 0.78 } : { color: '#D6F2EC', k: 0.9 },
    ground: (x, z) => {
      const c = lerpC(D('#3F7480'), D('#5F9A98'), patch(x * hw, z)), px = 0.2 * Math.sin(z * 2.4 + 1), p = 1 - smoothstep(0.16, 0.3, Math.abs(x * hw - px) + (noise2(x * 7, z * 7) - 0.5) * 0.1);
      return c.lerp(lerpC(D('#A6C8C0'), D('#C6E2D2'), noise2(x * 12, z * 12)), p * 0.8);
    },
    panels: [
      backCard(f, [D('#BFE6E0'), D('#6FA6B8'), D('#2F4F86')], { arch: 0.17, deco: g => {
        skyStars(g, seed, 12, hw * 0.6, back * 0.55, back * 0.9, 0.01);
        for (let i = 0; i < 9; i++) { const x = lerp(-0.92, 0.92, i / 8) * hw + (hash01(i * 3.1) - 0.5) * 0.1, w = 0.028 + hash01(i * 5.3) * 0.02; g.extrude(band([[x, 0], [x + 0.03, back * 0.4], [x - 0.02 + (hash01(i) - 0.5) * 0.1, back * 0.92]], t => w * (1 - t * 0.4), 14), 0.006, { at: [0, 0, 0.012], c: { y: [D('#5F96AA'), D('#477898')] } }, 0); }
      } }),
      panel(-0.88, g => { for (const [x, w, l] of [[-0.6, 0.07, 0.1], [-0.16, 0.055, -0.08], [0.3, 0.06, 0.1], [0.66, 0.07, -0.08]] as const) oldTree(g, x * hw, w, l, [D('#3E7288'), D('#5C94A2')], 0, 0.9); ridge(g, hw, bumps(seed + 2, 0.03, back * 0.07), { y: [D('#3E7288'), D('#5C94A2')] }, 0.012); }),
      panel(-0.74, g => {
        oldTree(g, -hw * 0.86, 0.13, 0.2, [D('#2C5A72'), D('#457F8C')], 0, 1); oldTree(g, hw * 0.88, 0.14, -0.22, [D('#2C5A72'), D('#457F8C')], 0, 1);
        ridge(g, hw, x => 0.03 + 0.09 * smoothstep(0.4 * hw, hw, Math.abs(x)) + 0.015 * Math.sin(x * 11), { y: [D('#2C5A72'), D('#457F8C')] }, 0.014);
        for (const [x, y, s] of [[-0.74, 0.1, 1], [-0.62, 0.05, 0.7], [0.68, 0.08, 0.9], [0.8, 0.12, 0.6]] as const) { g.box(0.018 * s, 0.07 * s, 0.01, { at: [x * hw, y + 0.035 * s, 0.03], c: '#FFF3DC' }, 0.004); g.ball(1, { at: [x * hw, y + 0.075 * s, 0.032], s: [0.05 * s, 0.032 * s, 0.01], c: { y: ['#8FE8E0', '#D6FFF4'] }, glow: 0.7 }, 14); }
      }),
      // what the trees say, going round in the air
      { ...panel(-0.66, g => { for (const [x, y, s, d] of [[-0.5, 0.52, 0.11, 1], [0.52, 0.56, 0.12, -1], [-0.22, 0.76, 0.075, -1], [0.2, 0.7, 0.085, 1], [0.02, 0.46, 0.06, 1]] as const) curl(g, x * hw, y * back, s, d as 1 | -1, '#E4FBF6', 0, 1.7); }, 1), mat: VEIL },
    ],
  };
};

/** The bridge of mist over the ravine, with the lighted tower far away. */
const mist: SetMaker = (f, time, seed) => {
  const { hw, back } = f, night = time === 'night';
  const N = (c: string): THREE.Color => mix(c, '#2A2468', night ? 0.24 : 0);
  return {
    light: night ? { color: '#CFCBFF', k: 0.84 } : { color: '#EEE8FF', k: 0.98 },
    ground: (x, z) => {
      // two cliffs, and between them nothing but a road of mist
      const edge = 0.62 + (noise2(z * 6, 3) - 0.5) * 0.1, ax = Math.abs(x);
      const rock = lerpC(N('#7A6AB4'), N('#A290D6'), patch(x * hw, z, 4)), deep = lerpC(N('#4E4696'), N('#6F68BC'), clamp01((z + 1) / 2) * 0.6 + patch(x, z, 2) * 0.4);
      const c = deep.lerp(rock, smoothstep(edge - 0.02, edge + 0.02, ax));
      const road = 1 - smoothstep(0.24, 0.42, Math.abs(z - 0.12 + Math.sin(x * 3) * 0.04) + (noise2(x * 9, z * 9) - 0.5) * 0.14);
      return c.lerp(lerpC('#F2F0FF', '#FFFFFF', noise2(x * 7, z * 12)), road * (1 - smoothstep(edge - 0.06, edge + 0.08, ax)) * 0.96);
    },
    panels: [
      backCard(f, [N('#F2D9FF'), N('#A8A2EC'), N('#4E4AA8')], { arch: 0.17, deco: g => {
        skyStars(g, seed, 30, hw * 0.88, back * 0.46, back * 0.93, 0.012, undefined, (x, y) => Math.hypot(x + hw * 0.5, y - back * 0.74) > 0.24);
        greatMoon(g, -hw * 0.5, back * 0.74, 0.18, 0.012);
        // the tower on its cliff, shining from far away
        const tx = hw * 0.5, c = N('#6A5EB8');
        cut(g, [[tx - 0.26, 0], [tx - 0.2, back * 0.3], [tx - 0.09, back * 0.42], [tx + 0.12, back * 0.42], [tx + 0.22, back * 0.26], [tx + 0.34, 0]], [N('#7C72CC'), c], 0.012, { edge: 0.012 });
        g.box(0.1, back * 0.24, 0.01, { at: [tx + 0.015, back * 0.53, 0.02], c: { y: [N('#7468C4'), N('#8E84DC')] } }, 0); g.extrude([[-0.085, 0], [0.085, 0], [0, 0.17]], 0.01, { at: [tx + 0.015, back * 0.65, 0.022], c: N('#5C4FA8') }, 0);
        for (const [dx, y] of [[-0.02, 0.6], [0.025, 0.54], [-0.015, 0.48]] as const) g.box(0.022, 0.045, 0.008, { at: [tx + 0.015 + dx, back * y, 0.028], c: '#FFE9A0', glow: 1 }, 0.004);
      } }),
      glow(-0.94, g => { halo(g, f, [hw * 0.51, back * 0.55, 0], 0.3, '#FFE08A', 0.4); halo(g, f, [-hw * 0.5, back * 0.74, 0], 0.42, '#FFE7A8', 0.36); }),
      panel(-0.86, g => ridge(g, hw, bumps(seed + 8, 0.06, back * 0.2), { y: [N('#8E88D6'), N('#C2BCF4')] })),
      // cliffs on both sides, and the piers of mist that hold the road
      panel(-0.7, g => {
        for (const d of [-1, 1]) cut(g, ([[1.0, 0], [1.0, back * 0.4], [0.86, back * 0.43], [0.76, back * 0.33], [0.7, back * 0.2], [0.63, back * 0.1], [0.6, 0]] as [number, number][]).map(([x, y]) => [d * x * hw, y + (d > 0 ? 0.03 : 0)] as [number, number]), [N('#6A5CAE'), N('#9A8AD6')], 0);
        for (const [x, s] of [[-0.93, 0.34], [0.9, 0.4]] as const) moonTree(g, x * hw, back * 0.38, s, x < 0 ? '#8FE0C8' : '#F2A8D6', N('#5C4FA8'), 0.012, x < 0 ? 1 : -1);
      }),
      { ...panel(-0.5, g => { for (let i = 0; i < 7; i++) { const x = lerp(-0.6, 0.6, i / 6) * hw; g.ball(1, { at: [x, 0.05 + 0.03 * Math.sin(i * 2.3), 0], s: [0.17, 0.07 + hash01(i) * 0.03, 0.03], c: '#FFFFFF' }, 14); } }, 0.8), mat: VEIL },
      { ...panel(0.86, g => { for (let i = 0; i < 8; i++) { const x = lerp(-0.72, 0.72, i / 7) * hw; g.ball(1, { at: [x, 0.012 + 0.012 * Math.sin(i * 1.7), 0], s: [0.15, 0.045 + hash01(i * 3) * 0.02, 0.03], c: '#FFFFFF' }, 14); } }, 1), mat: VEIL },
    ],
  };
};

/** The Collector's tower: shelves up to the ceiling. Day = jars full of stars, night = empty and quiet. */
const tower: SetMaker = (f, time, seed) => {
  const { hw, back } = f, full = time !== 'night', w = hw * 0.965;
  const jar = (g: Geo, x: number, y: number, s: number, i: number, lit: boolean, z: number): void => {
    g.box(0.07 * s, 0.085 * s, 0.01, { at: [x, y + 0.043 * s, z], c: lit ? '#9FB4E8' : '#A9A2D6', glow: lit ? 0.12 : 0 }, 0.004);
    g.box(0.05 * s, 0.016 * s, 0.012, { at: [x, y + 0.093 * s, z], c: ['#C98F5E', '#B0703E', '#D9A066'][i % 3] }, 0.002);
    if (lit) g.star(0.024 * s, 0.006, { at: [x, y + 0.042 * s, z + 0.008], rot: [0, 0, i * 0.7], c: i % 3 ? '#FFE27A' : '#FFF6CF', glow: 1 });
  };
  return {
    fine: true,
    light: full ? { color: '#FFE6B0', k: 0.98 } : { color: '#D2C8FF', k: 0.84 },
    ground: (x, z) => {
      // stone slabs in rings, and a round rug
      const d = Math.hypot(x * hw, (z - 0.15) * 0.8), a = Math.atan2(z - 0.15, x), r = d * 6.5, k = Math.floor(r), seam = Math.abs(r - k - 0.5) > 0.44 || Math.abs(((a * (k + 2)) % 1 + 1) % 1 - 0.5) > 0.465 ? 1 : 0;
      const c = lerpC(lerpC('#7A6AA8', '#9484C2', hash01(k * 3.7 + Math.floor(a * (k + 2)) * 1.9)), '#5A4C8A', seam * 0.6);
      if (d > 0.5) return c;
      const ring = d > 0.46 || (d > 0.34 && d < 0.37) ? 1 : 0;
      return lerpC(d < 0.34 ? '#5C4FA8' : '#7C5CB4', '#FFD98A', ring);
    },
    panels: [
      backCard(f, full ? ['#8A6CA8', '#6A5296', '#46387A'] : ['#6A5EA0', '#4E4588', '#332E68'], { arch: 0.17, deco: g => {
        const rows = 6, y0 = 0.1, dy = (back * 0.9 - y0) / rows;
        for (let r = 0; r < rows; r++) {
          const y = y0 + r * dy, sag = (x: number): number => y + 0.028 * (1 - (x / w) ** 2); // shelves curve like the wall
          strip(g, curve(w * 0.95, sag, 6), () => 0.013, ['#8A5A48', '#A8745A'], 0.01, { edge: 0.006, n: 16 });
          const n = Math.floor((2 * w) / 0.105);
          for (let i = 0; i < n; i++) { const x = -w * 0.92 + ((i + 0.5) / n) * w * 1.84, s = 0.8 + hash01(i * 3.1 + r * 7) * 0.5; if (Math.abs(x) < 0.23 && r >= 2 && r <= 4) continue; if (hash01(i * 9.7 + r * 3.3 + seed) > 0.12) jar(g, x, sag(x) + 0.012, s, i + r, full && hash01(i * 2.9 + r) > 0.05, 0.018); }
        }
        // the arched window where the sky looks in
        const wy = y0 + 2 * dy + 0.02, ww = 0.17, wh = dy * 1.9, arch = (e: number): THREE.Shape => { const s = new THREE.Shape(); s.moveTo(-ww - e, -e); s.lineTo(-ww - e, wh); s.absarc(0, wh, ww + e, Math.PI, 0, true); s.lineTo(ww + e, -e); s.closePath(); return s; };
        g.extrude(arch(0.05), 0.01, { at: [0, wy, 0.012], c: WHITE }, 0, 18); g.extrude(arch(0.034), 0.01, { at: [0, wy, 0.02], c: '#A8745A' }, 0, 18);
        g.extrude(arch(0), 0.01, { at: [0, wy, 0.028], c: { y: full ? ['#8E7BD8', '#3E3A8E'] : ['#B49CF2', '#5A4CB6'] }, glow: 0.2 }, 0, 18);
        if (!full) for (let i = 0; i < 16; i++) g.star(0.009 + hash01(i * 3) * 0.012, 0.005, { at: [(hash01(i * 7.1) - 0.5) * ww * 1.7, wy + hash01(i * 4.3) * (wh + 0.08), 0.042], c: '#FFF3C4', glow: 1 });
        g.box(0.012, wh + ww, 0.006, { at: [0, wy + (wh + ww) / 2, 0.042], c: '#A8745A' }, 0); g.box(ww * 2, 0.012, 0.006, { at: [0, wy + wh * 0.6, 0.042], c: '#A8745A' }, 0);
      } }),
      ...(full ? [glow(-0.93, g => { for (const [x, y, r] of [[-0.6, 0.7, 0.5], [0.62, 0.62, 0.5], [-0.5, 0.26, 0.42], [0.5, 0.24, 0.42]] as const) halo(g, f, [x * hw, y * back, 0], r, '#FFC65A', 0.13); })] : []),
      // two tall cupboards close to us, and a ladder that leans on one
      panel(-0.76, g => {
        for (const d of [-1, 1]) {
          const x = d * hw * 0.88, W = 0.2, H = back * (d < 0 ? 0.74 : 0.6);
          g.box(W + 0.035, H + 0.02, 0.012, { at: [x, H / 2, -0.008], c: WHITE }, 0); g.box(W, H, 0.012, { at: [x, H / 2, 0], c: { y: ['#6E4638', '#8E5E4A'] } }, 0);
          const n = d < 0 ? 5 : 4;
          for (let r = 0; r < n; r++) { const y = 0.05 + (r * (H - 0.08)) / n; g.box(W * 0.86, (H - 0.08) / n - 0.025, 0.006, { at: [x, y + (H - 0.08) / n / 2, 0.008], c: '#4E3040' }, 0); for (const q of [-0.5, 0.5]) jar(g, x + q * 0.09, y + 0.014, 1.15, r + (q > 0 ? 3 : 0) + (d > 0 ? 5 : 0), full, 0.02); }
          g.box(W + 0.03, 0.03, 0.02, { at: [x, H, 0.006], c: '#A8745A' }, 0.004);
        }
        const lx = -hw * 0.62; for (const s of [-1, 1]) g.box(0.016, back * 0.62, 0.012, { at: [lx + s * 0.05, back * 0.3, 0.02], rot: [0, 0, 0.09], c: '#D9A066' }, 0.004); for (let i = 0; i < 8; i++) { const y = 0.06 + i * back * 0.073; g.box(0.1, 0.014, 0.01, { at: [lx - (y - back * 0.3) * 0.09, y, 0.028], c: '#EBC296' }, 0.004); }
      }),
    ],
  };
};

/** The Weaver's cave: night = without a ray of light, day = with the moon's light down to the bottom. */
const loom: SetMaker = (f, time, seed) => {
  const { hw, back } = f, lit = time !== 'night';
  const c0 = lit ? '#8E86C2' : '#56527C', c1 = lit ? '#6A62A4' : '#3E3A62', thread = lit ? '#EAF0FF' : '#8A86A6';
  return {
    fine: true,
    light: lit ? { color: '#E4E6FF', k: 0.96 } : { color: '#BDB6E0', k: 0.72 },
    ground: (x, z) => {
      const c = lerpC(lit ? '#7E78B0' : '#4C4870', lit ? '#A29CD0' : '#625E88', patch(x * hw, z, 3.4));
      if (lit) { const d = Math.hypot((x * hw - 0.1 - (z + 1) * 0.1) / 0.5, (z - 0.1) / 0.8); c.lerp(lerpC('#EFF1FF', '#FFFFFF', 0.3), (1 - smoothstep(0.4, 1, d)) * 0.66); }
      // threads that wander over the ground
      for (const [a, b, k] of [[0.3, 2.2, 0.5], [-0.5, 1.6, 2.4], [0.0, 3.1, 4.0]] as const) { const d = Math.abs(x * hw - a - 0.3 * Math.sin(z * b + k)); if (d < 0.011) return lerpC(thread, thread, 0); }
      return c;
    },
    panels: [
      backCard(f, lit ? ['#8A84C2', '#5E589E', '#3A3676'] : ['#4E4A78', '#393560', '#252244'], { deco: g => {
        if (lit) { g.ball(1, { at: [hw * 0.2, back * 0.8, 0.008], s: [0.17, 0.17, 0.006], c: '#FFF6DC', glow: 0.9 }, 26); g.extrude([[hw * 0.2 - 0.14, back * 0.78], [hw * 0.2 + 0.14, back * 0.78], [hw * 0.5, 0], [-hw * 0.34, 0]], 0.004, { at: [0, 0, 0.006], c: { y: ['#8E88C8', '#D9D8FA'] }, glow: 0.3 }, 0); }
        // cloths and threads hang from the roof, one above another
        for (let i = 0; i < 9; i++) { const x = lerp(-0.86, 0.86, i / 8) * hw, y = back * (0.86 - hash01(i * 3.3) * 0.1), l = 0.22 + hash01(i * 5.1 + seed) * 0.42; g.box(0.005, l, 0.004, { at: [x, y - l / 2, 0.014], c: thread, glow: lit ? 0.5 : 0 }, 0); g.ball(1, { at: [x, y - l, 0.016], s: [0.024, 0.024, 0.01], c: lit ? ['#BFD6FF', '#F2C6E8', '#D9CCFF'][i % 3] : '#7E7A9C', glow: lit ? 0.3 : 0 }, 12); }
        for (const [x, y, s, c] of [[-0.56, 0.6, 1, lit ? '#C9B8F2' : '#6E6A90'], [0.66, 0.5, 0.85, lit ? '#A9D4F2' : '#66628A']] as const) { const pts: [number, number][] = [[-0.2, 0.12], [0.2, 0.14], [0.17, -0.16], [0.09, -0.1], [0.0, -0.2], [-0.08, -0.12], [-0.17, -0.18]]; cut(g, pts.map(([a, b]) => [x * hw + a * s, y * back + b * s] as [number, number]), [shade(c, 0.08), lighten(c, 0.12)], 0.02, { edge: 0.008 }); }
      } }),
      ...(lit ? [glow(-0.93, g => halo(g, f, [hw * 0.2, back * 0.78, 0], 0.6, '#E8E4FF', 0.4))] : []),
      panel(-0.84, g => { // the mouth of the cave, with teeth above
        const n = 36, hole = new THREE.Path(), lid = (x: number): number => back - 0.02 - 0.16 * Math.pow(Math.abs(x) / hw, 2.4);
        const out: [number, number][] = [[-hw, 0], ...curve(hw, lid, 30), [hw, 0]];
        for (let i = 0; i <= n; i++) { const a = Math.PI * (i / n), rx = hw * 0.8, ry = back * 0.78, W = 1 + 0.05 * Math.sin(a * 9 + 1) - (Math.sin(a * 7) > 0.72 && a > 0.6 && a < 2.5 ? 0.13 : 0); hole[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rx * W, Math.max(0.004, Math.sin(a) * ry * W)); }
        const sh = new THREE.Shape(out.map(p => new THREE.Vector2(p[0], p[1]))); sh.holes.push(hole);
        g.extrude(sh, 0.014, { c: { y: [c0, c1] } }, 0);
      }),
      panel(-0.66, g => {
        for (const [x, h, w] of [[-0.95, 0.42, 0.13], [-0.78, 0.22, 0.09], [0.95, 0.5, 0.14], [0.8, 0.26, 0.09]] as const) cut(g, [[x * hw - w, 0], [x * hw + w, 0], [x * hw + w * 0.24, h * 0.8], [x * hw, h], [x * hw - w * 0.3, h * 0.72]], [c1, lighten(c0, 0.1)], 0, { edge: 0.014 });
        const T = lit ? ['#F2C6E8', '#BFD6FF', '#FFE6A8'] : ['#7A7698', '#6E6A8E', '#86829E'];
        for (const [x, r, i] of [[-0.62, 0.05, 0], [0.62, 0.06, 1], [0.69, 0.04, 2]] as const) { g.ball(1, { at: [x * hw, r, 0.02], s: [r, r, r * 0.6], c: T[i] }, 16); for (const a of [0.3, -0.5, 1.1]) g.hoop(r * 0.9, r * 0.05, { at: [x * hw, r, 0.03], rot: [0.4, a, a], c: shade(T[i], 0.1) }, 16, 4); }
      }),
    ],
  };
};

/** The Valley of Silence, where sounds die: round hills like waves that stopped. */
const silence: SetMaker = (f, time) => {
  const { hw, back } = f, bright = time === 'day';
  // day = when the names are back
  const sky: [string, string, string] = bright ? ['#F2E4FF', '#B9B2EC', '#6E68C0'] : ['#C2C0D0', '#8A88A4', '#54526E'];
  const hill = (i: number): [ColorLike, ColorLike] => bright ? [['#9A94DC', '#C2BCF2'], ['#8A84D0', '#B4AEEA'], ['#7A74C4', '#A6A0E2']][i] as [string, string] : [['#8E8CA8', '#ACAAC2'], ['#7E7C9A', '#9C9AB4'], ['#6E6C8C', '#8C8AA8']][i] as [string, string];
  return {
    light: bright ? { color: '#F0E8FF', k: 0.98 } : { color: '#D6D6E8', k: 0.78 },
    ground: (x, z) => {
      const d = Math.hypot(x * hw * 1.05, (z + 0.12) * 0.86), r = d * 8.2, k = r - Math.floor(r);
      const c = lerpC(bright ? '#A29CDC' : '#8A889E', bright ? '#C9C4F2' : '#A6A4B8', smoothstep(0.1, 0.5, k) * smoothstep(1, 0.6, k));
      return c.lerp(lerpC(bright ? '#EDE8FF' : '#C4C2D2', '#FFFFFF', 0), (1 - smoothstep(0, 0.25, d)) * 0.5);
    },
    panels: [
      backCard(f, sky, { arch: 0.17, deco: g => {
        const y = back * 0.72, c = bright ? '#FFF1C6' : '#B9B7C8';
        for (const [r, k] of [[0.42, 0.18], [0.33, 0.3], [0.24, 0.5]] as const) g.ball(1, { at: [0, y, 0.004 + (0.42 - r) * 0.02], s: [r, r, 0.003], c: mix(sky[1], c, k) }, 36);
        g.ball(1, { at: [0, y, 0.014], s: [0.16, 0.16, 0.005], c, glow: bright ? 0.7 : 0.1 }, 30);
        if (bright) skyStars(g, 3, 22, hw * 0.86, back * 0.5, back * 0.92, 0.016, undefined, (x, yy) => Math.hypot(x, yy - y) > 0.46);
      } }),
      ...[0, 1, 2].map(i => panel(-0.9 + i * 0.13, g => {
        const lap = hw / (1.6 + i * 0.5);
        ridge(g, hw, x => back * (0.3 - i * 0.1) + (0.12 - i * 0.03) * Math.cos((x / lap) * Math.PI + i * 1.4), { y: hill(i) });
        for (const e of [0.035, 0.07]) g.extrude(band(curve(hw * 0.98, x => back * (0.3 - i * 0.1) + (0.12 - i * 0.03) * Math.cos((x / lap) * Math.PI + i * 1.4) - e, 24), () => 0.003, 40), 0.004, { at: [0, 0, 0.01], c: shade(hill(i)[0], 0.05) }, 0);
      })),
    ],
  };
};

/** The highest hill of all Lunaria, against the whole moon. */
const lookout: SetMaker = (f, time, seed) => {
  const { hw, back } = f, r = Math.min(back * 0.42, hw * 0.52), my = back * 0.56, warm = time === 'sunset'; // sunset = when the dawn fox shines again
  return {
    light: warm ? { color: '#FFE6D0', k: 1 } : { color: '#D6D2FF', k: 0.86 },
    ground: (x, z) => {
      const d = Math.hypot(x * hw, z * 0.74 + 0.1), c = lerpC(warm ? '#8E7CC8' : '#6660B0', warm ? '#B8A2E6' : '#8A84CE', patch(x * hw, z, 4));
      return c.lerp(lerpC(warm ? '#FFE6C0' : '#C6C2F6', '#FFFFFF', 0), (1 - smoothstep(0.1, 0.8, d)) * 0.42).lerp(lerpC(warm ? '#F2B8D0' : '#9A94DC', '#FFFFFF', 0.1), smoothstep(0.7, 0.8, noise2(x * 16, z * 16)) * 0.5);
    },
    panels: [
      backCard(f, warm ? ['#FFC9C0', '#B48ADA', '#5248A8'] : ['#8E86DC', '#504AA6', '#262460'], { arch: 0.17, deco: g => {
        skyStars(g, seed, 46, hw * 0.9, back * 0.2, back * 0.94, 0.008, undefined, (x, y) => Math.hypot(x, y - my) > r * 1.1);
        greatMoon(g, 0, my, r, 0.012, { edge: 0.026 });
        for (const [x, y, s] of [[-hw * 0.6, back * 0.32, 0.8], [hw * 0.62, back * 0.38, 0.9], [hw * 0.3, back * 0.24, 0.6]] as const) longCloud(g, x, y, s, warm ? '#F2C6D8' : '#8A84CE', 0.05);
      } }),
      glow(-0.95, g => halo(g, f, [0, my, 0], r * 1.75, warm ? '#FFC890' : '#FFE9B4', 0.42)),
      panel(-0.86, g => { ridge(g, hw, bumps(seed + 3, 0.05, back * 0.11), { y: warm ? ['#8E74CC', '#BE9EE4'] : ['#4E4898', '#6E68BC'] }); }),
      // the brow of the hill, with grass and a little old bench
      panel(-0.7, g => {
        const top = (x: number): number => 0.03 + 0.09 * Math.exp(-((x / (hw * 0.62)) ** 2)), c: [string, string] = warm ? ['#7A66BE', '#A890DC'] : ['#4A4496', '#6A64B8'];
        ridge(g, hw, top, { y: c });
        for (let i = 0; i < 26; i++) { const x = lerp(-0.96, 0.96, i / 25) * hw + (hash01(i) - 0.5) * 0.04, h = 0.035 + hash01(i * 3.1) * 0.05; for (const s of [-1, 0, 1]) g.extrude([[-0.006, 0], [0.006, 0], [s * 0.02, h * (s ? 0.75 : 1)]], 0.006, { at: [x + s * 0.008, top(x) - 0.004, 0.012], c: lighten(c[1], 0.1) }, 0); }
        for (const [x, h] of [[-0.8, 0.3], [0.84, 0.36]] as const) moonTree(g, x * hw, top(x * hw) - 0.01, h, warm ? '#FFB8D0' : '#8E88E0', warm ? '#6E5AB0' : '#403A86', 0.02, x < 0 ? 1 : -1);
      }),
      // the very top, a knoll in front of the moon, where somebody has waited for a long time (stand at 0.16, -0.52, y 0.76)
      panel(-0.46, g => {
        const cx = hw * 0.16, W = 0.42, top = (x: number): number => 0.38 * Math.exp(-(((x - cx) / 0.27) ** 4)), pts: [number, number][] = [[cx - W, 0]], c: [string, string] = warm ? ['#8C78CC', '#C0A6EA'] : ['#5650A6', '#7C76CC'];
        for (let k = 0; k <= 34; k++) { const x = cx - W + (k / 34) * W * 2; pts.push([x, top(x) + 0.004]); } pts.push([cx + W, 0]);
        cut(g, pts, c, 0, { edge: 0.014 });
        for (let k = 0; k < 17; k++) { const x = cx + (k / 16 - 0.5) * 0.56 + (hash01(k * 5.3) - 0.5) * 0.02, h = 0.03 + hash01(k * 3.7) * 0.035; for (const d of [-1, 0, 1]) g.extrude([[-0.005, 0], [0.005, 0], [d * 0.017, h * (d ? 0.75 : 1)]], 0.006, { at: [x + d * 0.007, top(x) - 0.004, 0.012], c: lighten(c[1], 0.16) }, 0); }
        for (const [dx, y, r] of [[-0.16, 0.1, 0.026], [0.1, 0.16, 0.02], [0.02, 0.06, 0.022], [0.2, 0.07, 0.018]] as const) { for (let q = 0; q < 5; q++) { const a = (q / 5) * Math.PI * 2 + dx * 9; g.ball(1, { at: [cx + dx + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, 0.012], s: [r * 0.46, r * 0.46, 0.004], c: warm ? '#FFD3DC' : '#C9C4FF' }, 8); } g.ball(1, { at: [cx + dx, y, 0.017], s: [r * 0.36, r * 0.36, 0.004], c: '#FFE9A8', glow: 0.5 }, 8); }
      }),
    ],
  };
};

export const LUNARIA_SETS: Record<LunariaSetId, SetMaker> = {
  attic, dining, bedroom, lunaria, lunaria_gray: lunariaGray, lunaria_snow: lunariaSnow, whispers, mist, tower, loom, silence, lookout,
};
