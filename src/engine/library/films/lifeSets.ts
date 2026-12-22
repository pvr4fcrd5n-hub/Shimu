/** The places of the films about living things and us: a garden as tall as a bee sees it, the inside of a hive, a patio with flower pots. */
import type { Geo } from '../../kit/geo';
import { rng } from '../../kit/geo';
import { TAU, hash01, lerp, smoothstep } from '../../kit/math';
import { lighten, mix, shade, type ColorLike } from '../../kit/palette';
import { WHITE, at, backCard, bumps, lerpC, noise2, panel, ridge, type SetMaker } from '../paperKit';
import { cut, halo, longCloud, strip } from '../lunaria/kit';
import { cells, hexagon } from './lifeBees';
import { daisy, glow, grass, leaf, marigold, paperLeaf, put, type P2 } from './lifeKit';

export const patch = (x: number, z: number, k = 3): number => noise2(x * k + 5, z * k + 9);

/** A tall flower on its stem, from the ground up to `h`. */
function tall(g: Geo, x: number, h: number, r: number, kind: number, z: number, lean = 0, base = 0): void {
  const X = x + lean;
  strip(g, [[x, base], [x + lean * 0.2, base + (h - base) * 0.4], [X, h]], t => 0.014 + r * 0.05 * (1 - t), ['#5FA85C', '#93D480'], z - 0.004, { edge: 0.006, n: 14 });
  for (const [t, a] of [[0.25, 1.0], [0.42, -0.95], [0.6, 0.8]] as const) paperLeaf(g, x + lean * t * t, base + (h - base) * t, a, r * 1.15, r * 0.3, '#7CC878', z + 0.002, { edge: 0.007 });
  if (kind === 0) daisy(g, X, h, r, 9, '#FF9CC0', '#FFD25E', z + 0.012);
  else if (kind === 1) daisy(g, X, h, r, 12, '#FFFFFF', '#FFC23C', z + 0.012, { w: 0.24 });
  else if (kind === 2) marigold(g, X, h, r * 0.8, z + 0.014);
  else if (kind === 3) daisy(g, X, h, r, 7, '#B9A2F5', '#FFE27A', z + 0.012, { w: 0.42, mid: 0.7 });
  else daisy(g, X, h, r, 6, '#FF8F7A', '#7A4A5E', z + 0.012, { w: 0.5, mid: 0.68 });
}
/** Big soft leaves of a squash plant along the ground. */
function squashLeaf(g: Geo, x: number, y: number, r: number, a: number, z: number, c: ColorLike): void {
  const pts: P2[] = [];
  for (let i = 0; i <= 30; i++) { const u = (i / 30) * TAU, k = Math.cos(u / 2) ** 2; pts.push([Math.sin(u) * r * (0.95 + 0.12 * Math.cos(u * 5)), (0.2 - Math.cos(u) * 0.86 - 0.16 * k * k) * -r * (0.95 + 0.1 * Math.cos(u * 5))]); }
  const P = put(pts, x, y, a);
  cut(g, P, [shade(c, 0.12), lighten(c, 0.14)], z, { edge: 0.012 });
  for (const b of [-0.8, -0.4, 0, 0.4, 0.8]) g.extrude(put([[-0.006, 0], [0.006, 0], [Math.sin(b) * r * 0.8, Math.cos(b) * r * 0.8]], x, y - r * 0.05, a), 0.005, { at: [0, 0, z + 0.008], c: lighten(c, 0.42) }, 0);
}

/** The garden of a bee: flowers as tall as trees. */
const bloom: SetMaker = (f, time, seed) => {
  const { hw, back } = f, T = (c: ColorLike): ReturnType<typeof at> => at(c, time, 1), dusk = time === 'sunset';
  return {
    light: dusk ? { color: '#FFE4CE', k: 0.96 } : { color: '#FFF6DE', k: 1 },
    ground: (x, z) => {
      const c = lerpC(T('#86CB72'), T('#B4E694'), patch(x * hw, z));
      return c.lerp(lerpC(T('#C79A6A'), T('#DDB788'), noise2(x * 9, z * 9)), smoothstep(0.5, 0.72, patch(x + 7, z * 0.8, 2.1)) * 0.75);
    },
    panels: [
      backCard(f, dusk ? ['#FFEBC0', '#FFC4A6', '#C9A2E0'] : ['#F2F4CE', '#BDEAE2', '#7FCBEE'], { arch: 0.17, deco: g => {
        for (const [r, k] of [[0.23, 0.3], [0.17, 0.62]] as const) g.ball(1, { at: [-hw * 0.24, back * 0.78, 0.004 + (0.34 - r) * 0.012], s: [r, r, 0.003], c: mix(dusk ? '#FFD0A8' : '#A9DFEC', dusk ? '#FFC060' : '#FFE08A', k) }, 34);
        g.ball(1, { at: [-hw * 0.24, back * 0.78, 0.01], s: [0.11, 0.11, 0.005], c: '#FFD24E', glow: 0.3 }, 28);
        for (const [x, y, s] of [[0.5, 0.82, 0.8], [0.02, 0.88, 0.5], [-0.78, 0.6, 0.55]] as const) longCloud(g, x * hw, y * back, s, dusk ? '#FFE2D2' : '#FFFFFF', 0.012, false);
        // far flowers, soft as if they were out of focus
        for (let i = 0; i < 16; i++) { const x = (hash01(seed + i * 3.3) * 2 - 1) * hw * 0.9, y = back * (0.24 + hash01(i * 7.1) * 0.2), r = 0.03 + hash01(i * 2.7) * 0.045; g.ball(1, { at: [x, y, 0.014 + i * 0.0004], s: [r, r, 0.003], c: mix(['#FFB8D2', '#FFE08A', '#D9C6FF', '#FFFFFF'][i % 4]!, dusk ? '#FFC4A6' : '#D5F3E6', 0.35) }, 14); }
      } }),
      panel(-0.9, g => { const top = bumps(seed + 4, 0.06, back * 0.26); ridge(g, hw, top, { y: [T('#A6DDB4'), T('#CBF0C6')] }); for (let i = 0; i < 26; i++) { const x = lerp(-0.96, 0.96, hash01(i * 4.1)) * hw, y = top(x) * (0.3 + hash01(i * 2.3) * 0.62); g.ball(1, { at: [x, y, 0.01], s: [0.014, 0.014, 0.003], c: ['#FFFFFF', '#FFB8D2', '#FFE08A'][i % 3] }, 7); } }),
      panel(-0.8, g => {
        ridge(g, hw, bumps(seed + 9, 0.03, back * 0.13), { y: [T('#7CC87C'), T('#A8E398')] }, 0.004);
        tall(g, -hw * 0.6, back * 0.56, 0.105, 1, 0.02, 0.05); tall(g, hw * 0.52, back * 0.5, 0.1, 3, 0.02, -0.04); tall(g, -hw * 0.2, back * 0.33, 0.07, 4, 0.02, 0.03); tall(g, hw * 0.16, back * 0.36, 0.075, 2, 0.02, 0.02);
      }),
      panel(-0.66, g => {
        tall(g, -hw * 0.88, back * 0.74, 0.15, 0, 0.0, 0.08); tall(g, hw * 0.84, back * 0.78, 0.15, 2, 0.0, -0.05); tall(g, hw * 0.66, back * 0.34, 0.1, 1, 0.014, 0.03); tall(g, -hw * 0.74, back * 0.36, 0.1, 3, 0.014, -0.04);
        for (const [x, y, r, a, c] of [[-0.95, 0.13, 0.2, 0.3, '#6FBF72'], [-0.66, 0.1, 0.15, -0.35, '#86CE7C'], [0.95, 0.14, 0.21, -0.3, '#6FBF72'], [0.68, 0.09, 0.14, 0.3, '#86CE7C']] as const) squashLeaf(g, x * hw, y, r, a, 0.03 + r * 0.05, T(c));
        grass(g, -hw, hw, 46, 0.12, T('#6FBF6A'), 0.05, seed);
      }),
      panel(0.94, g => { grass(g, -hw, -hw * 0.62, 12, 0.2, T('#7FCB6E'), 0, 3); grass(g, hw * 0.62, hw, 12, 0.2, T('#7FCB6E'), 0, 8); for (const s of [-1, 1]) daisy(g, s * hw * 0.86, 0.15, 0.06, 8, s < 0 ? '#FFFFFF' : '#FFB8D2', '#FFC23C', 0.02); }),
    ],
  };
};

/** Inside the hive: walls of wax, honey that shines, and sisters at work. */
const hive: SetMaker = (f, _time, seed) => {
  const { hw, back } = f, w = hw * 0.965;
  const top = (x: number): number => back - 0.17 * Math.pow(Math.abs(x) / w, 2.4);
  const little = (g: Geo, x: number, y: number, a: number, s: number, z: number): void => {
    g.ball(1, { at: [x, y, z], rot: [0, 0, a], s: [0.034 * s, 0.055 * s, 0.018], c: '#F9CB55' }, 12);
    for (const k of [-0.012, -0.034]) g.ball(1, { at: [x - Math.sin(a) * k * s, y + Math.cos(a) * k * s, z + 0.006], rot: [0, 0, a], s: [0.031 * s, 0.008 * s, 0.015], c: '#6B4636' }, 9);
    g.ball(1, { at: [x - Math.sin(a) * 0.055 * s, y + Math.cos(a) * 0.055 * s, z + 0.004], s: [0.024 * s, 0.022 * s, 0.016], c: '#FFDE8A' }, 10);
    for (const d of [-1, 1]) g.ball(1, { at: [x + Math.cos(a) * d * 0.03 * s, y + Math.sin(a) * d * 0.03 * s, z + 0.012], rot: [0, 0, a + d * 0.5], s: [0.018 * s, 0.04 * s, 0.004], c: '#F2F8FF', glow: 0.3 }, 9);
  };
  /** A sheet of comb that hangs from the roof. */
  const sheet = (g: Geo, x0: number, x1: number, low: (u: number) => number, z: number, c: [string, string], r: number, k: number): void => {
    const n = 14, line = (e: number): P2[] => [[x0 - e, back + 0.02], ...Array.from({ length: n + 1 }, (_, i): P2 => { const u = i / n; return [lerp(x0 - e, x1 + e, u), low(u) - e]; }), [x1 + e, back + 0.02]];
    const lid = (p: P2[]): P2[] => p.map(([x, y]) => [x, Math.min(y, top(x) - 0.012)]);
    g.extrude(lid(line(0.02)), 0.014, { at: [0, 0, z - 0.012], c: WHITE }, 0); g.extrude(lid(line(0)), 0.014, { at: [0, 0, z], c: { y: c } }, 0);
    cells(g, r, [Math.min(x0, x1), 0.1, Math.max(x0, x1), back], z + 0.009, (x, y) => { const u = (x - x0) / (x1 - x0); return u > 0.06 && u < 0.94 && y > low(u) + r * 1.1 && y < top(x) - r * 1.3; }, (_x, _y, i) => { const h = hash01(seed + i * k); return h > 0.62 ? ['#FFB92E', 0.5] : h > 0.5 ? ['#FFE6B0', 0.1] : [mix(c[0], '#8A4E22', 0.3), 0]; });
  };
  return {
    fine: true,
    light: { color: '#FFDFA2', k: 0.98 },
    ground: (x, z) => {
      const u = x * hw * 6.4, v = (z + 1) * 0.74 * 7.4, row = Math.round(v), off = row % 2 ? 0.5 : 0, k = Math.round(u - off), d = Math.max(Math.abs(u - off - k), Math.abs(v - row) * 0.95 + Math.abs(u - off - k) * 0.5);
      const h = hash01(k * 3.1 + row * 7.7), c = h > 0.66 ? lerpC('#FFC247', '#FFD67A', h) : lerpC('#E3A047', '#F2BA62', h);
      return c.lerp(lerpC('#FFE9B8', '#FFE9B8', 0), smoothstep(0.4, 0.47, d) * 0.9);
    },
    panels: [
      backCard(f, ['#F7B84E', '#D9862E', '#8E4E26'], { arch: 0.17, deco: g => {
        cells(g, 0.075, [-w, 0.05, w, back], 0.004, (x, y) => Math.abs(x) < w * 0.95 && y < top(x) - 0.1, (_x, y, i) => { const h = hash01(seed + i * 3.7), up = y / back; return h > 0.7 ? ['#F9B23A', 0.35] : [mix('#E09A3E', '#8E4E26', up * 0.8), 0]; });
      } }),
      glow(-0.94, g => { halo(g, f, [0, back * 0.42, 0], 0.8, '#FF9A2E', 0.2); }),
      panel(-0.84, g => {
        sheet(g, -hw, -hw * 0.42, u => back * (0.2 + 0.42 * u * u), 0, ['#E8A246', '#C67C2E'], 0.06, 5.3); sheet(g, hw * 0.4, hw, u => back * (0.62 - 0.44 * u), 0, ['#E8A246', '#C67C2E'], 0.06, 2.9);
        for (const [x, y, a, s] of [[-0.8, 0.52, 0.5, 1], [-0.64, 0.7, -0.7, 0.9], [0.62, 0.72, 0.9, 1], [0.84, 0.5, -0.4, 1], [0.76, 0.82, 2.2, 0.9], [-0.88, 0.82, 2.6, 0.9]] as const) little(g, x * hw, y * back, a, s, 0.03);
      }),
      panel(-0.68, g => {
        sheet(g, -hw, -hw * 0.74, u => back * (0.34 + 0.3 * u), 0, ['#F2B254', '#D98A34'], 0.07, 4.1); sheet(g, hw * 0.72, hw, u => back * (0.6 - 0.26 * u), 0, ['#F2B254', '#D98A34'], 0.07, 6.7);
        // drops of honey at the foot
        for (const [x, r] of [[-0.93, 0.13], [-0.76, 0.08], [0.92, 0.12], [0.76, 0.07]] as const) { g.extrude(put(hexagon(r * 1.12, Math.PI / 6), x * hw, r * 0.9), 0.012, { at: [0, 0, -0.008], c: WHITE }, 0); g.extrude(put(hexagon(r, Math.PI / 6), x * hw, r * 0.9), 0.014, { at: [0, 0, 0], c: { y: ['#F79E1C', '#FFD25E'] }, glow: 0.45 }, 0); }
      }),
    ],
  };
};

/** A patio with a warm wall, a blue door and pots everywhere (night = with little lights). */
const patio: SetMaker = (f, time, seed) => {
  const { hw, back } = f, w = hw * 0.965, night = time === 'night', T = (c: ColorLike): ReturnType<typeof mix> => (night ? mix(c, '#4A3A8E', 0.42) : mix(c, '#FF9E7A', time === 'sunset' ? 0.12 : 0)), wallTop = back * 0.74;
  const pot = (g: Geo, x: number, y: number, r: number, c: string, kind: number, z: number): void => {
    cut(g, [[x - r * 0.7, y], [x + r * 0.7, y], [x + r, y + r * 1.2], [x - r, y + r * 1.2]], [T(shade(c, 0.12)), T(lighten(c, 0.1))], z, { edge: 0.008 }); g.box(r * 2.3, r * 0.3, 0.016, { at: [x, y + r * 1.25, z + 0.004], c: T(lighten(c, 0.16)) }, 0.003);
    const Y = y + r * 1.35;
    if (kind === 0) for (const [dx, h, q] of [[-0.5, 1.1, 0.5], [0.4, 1.4, 0.55], [0, 2.1, 0.62]] as const) { strip(g, [[x + dx * r * 0.4, Y], [x + dx * r, Y + h * r]], () => 0.007, T('#6FBF6A'), z - 0.006, { edge: 0, n: 5 }); daisy(g, x + dx * r, Y + h * r, r * q, 8, T('#FF9CC0'), T('#FFD25E'), z + 0.004); }
    else if (kind === 1) for (const a of [-1.1, -0.65, -0.25, 0.15, 0.55, 1]) paperLeaf(g, x, Y - 0.01, a, r * 2.3, r * 0.27, T('#6FC08A'), z - 0.008 + a * 0.004, { mid: 0.3, edge: 0.006 });
    else if (kind === 2) for (const [dx, h] of [[-0.55, 0.7], [0.55, 0.75], [0, 1.2], [-0.2, 0.5], [0.3, 0.4]] as const) marigold(g, x + dx * r, Y + h * r, r * 0.5, z + h * 0.004, T('#FF9E2C'));
    else { g.ball(1, { at: [x, Y + r * 1.1, z], s: [r * 0.62, r * 1.25, 0.02], c: { y: [T('#4FA870'), T('#86D29A')] } }, 14); for (const s of [-1, 1]) g.ball(1, { at: [x + s * r * 0.72, Y + r * (1.2 + s * 0.25), z + 0.002], s: [r * 0.3, r * 0.6, 0.016], c: T('#6FC08A') }, 10); g.ball(1, { at: [x, Y + r * 2.4, z + 0.01], s: [r * 0.24, r * 0.2, 0.016], c: T('#FF6F9A') }, 9); }
  };
  return {
    fine: true,
    light: night ? { color: '#FFD9B8', k: 0.84 } : { color: '#FFF2DA', k: 1 },
    ground: (x, z) => {
      const u = (x * hw + (z + 1) * 0.74) * 3.4 + 20, v = (x * hw - (z + 1) * 0.74) * 3.4 + 20, i = Math.floor(u), j = Math.floor(v), seam = Math.abs(u - i - 0.5) > 0.465 || Math.abs(v - j - 0.5) > 0.465 ? 1 : 0;
      return lerpC(T((i + j) % 2 ? '#E39A72' : '#F2C296'), T('#FFF0D6'), seam * 0.8).lerp(T('#D98A62'), noise2(x * 8, z * 8) * 0.16);
    },
    panels: [
      backCard(f, night ? ['#6E6AC0', '#4A48A0', '#2B2C74'] : time === 'sunset' ? ['#FFE6B4', '#FFB79A', '#B49AE2'] : ['#EAF8FF', '#BFE8FB', '#86CDF4'], { arch: 0.17, deco: g => {
        if (night) { const R = rng(seed); for (let i = 0; i < 22; i++) g.star(0.012 + R() * 0.018, 0.006, { at: [(R() * 2 - 1) * hw * 0.88, back * (0.76 + R() * 0.16), 0.01], c: '#FFF3C4', glow: 0.9 }); }
        else for (const [x, y, s] of [[-0.5, 0.87, 0.6], [0.4, 0.9, 0.7]] as const) longCloud(g, x * hw, y * back, s, '#FFFFFF', 0.01, false);
      } }),
      panel(-0.9, g => { // the wall, its door and a window with a grille
        g.box(w * 2.0, wallTop + 0.02, 0.012, { at: [0, wallTop / 2 + 0.01, -0.01], c: WHITE }, 0); g.box(w * 1.97, wallTop, 0.012, { at: [0, wallTop / 2, 0], c: { y: [T('#F49A6E'), T('#FFC08A')] } }, 0);
        g.box(w * 1.97, 0.17, 0.012, { at: [0, 0.085, 0.006], c: T('#C9583E') }, 0); g.box(w * 1.97, 0.014, 0.014, { at: [0, 0.176, 0.008], c: T('#FFF0D6') }, 0);
        for (let i = 0, n = Math.round(w * 2 / 0.13); i < n; i++) g.ball(1, { at: [-w * 0.985 + (i + 0.5) * (w * 1.97 / n), wallTop + 0.006, 0.006], s: [w * 1.0 / n, 0.042, 0.016], c: T(i % 2 ? '#D9704A' : '#E8875C') }, 12);
        const dx = -hw * 0.46, dw = 0.19, dh = back * 0.44, arch = (e: number): P2[] => [[dx - dw - e, 0], [dx - dw - e, dh], ...Array.from({ length: 13 }, (_, i): P2 => { const a = Math.PI - (i / 12) * Math.PI; return [dx + Math.cos(a) * (dw + e), dh + Math.sin(a) * (dw * 0.7 + e)]; }), [dx + dw + e, dh], [dx + dw + e, 0]];
        g.extrude(arch(0.05), 0.012, { at: [0, 0, 0.008], c: T('#FFF6E4') }, 0); g.extrude(arch(0), 0.012, { at: [0, 0, 0.016], c: { y: [T('#3F8FC4'), T('#6FC0E8')] } }, 0);
        g.box(0.01, dh, 0.006, { at: [dx, dh / 2, 0.025], c: T('#2F6FA4') }, 0); for (const s of [-1, 1]) for (const y of [0.24, 0.68]) g.box(dw * 0.66, dh * 0.32, 0.006, { at: [dx + s * dw * 0.5, dh * y, 0.024], c: T('#5FAEDA') }, 0.002); g.ball(0.015, { at: [dx + 0.035, dh * 0.46, 0.032], c: T('#FFD25E') }, 8);
        const wx = hw * 0.46, wy = back * 0.47; g.box(0.46, 0.4, 0.012, { at: [wx, wy, 0.008], c: T('#FFF6E4') }, 0); g.box(0.36, 0.3, 0.012, { at: [wx, wy, 0.015], c: { y: night ? ['#FFD98A', '#FFB85E'] : ['#CFEFFB', '#8FD2F6'] }, glow: night ? 0.9 : 0 }, 0);
        for (const s of [-1, 1]) g.extrude([[wx + s * 0.18, wy + 0.15], [wx + s * 0.03, wy + 0.15], [wx + s * 0.13, wy - 0.02], [wx + s * 0.18, wy - 0.15]], 0.006, { at: [0, 0, 0.024], c: T('#FFF6E4') }, 0);
        for (const x of [-0.12, -0.04, 0.04, 0.12]) g.box(0.008, 0.32, 0.008, { at: [wx + x, wy, 0.034], c: T('#4A5A7E') }, 0);
        g.box(0.5, 0.03, 0.05, { at: [wx, wy - 0.21, 0.03], c: T('#C9583E') }, 0.004); for (const x of [-0.15, 0, 0.15]) pot(g, wx + x, wy - 0.19, 0.045, '#D9774A', x ? 0 : 2, 0.05);
      }),
      panel(-0.84, g => { // bougainvillea over a corner, and a line of paper flags
        for (let i = 0; i < 38; i++) { const u = hash01(i * 3.3), x = hw * (1.0 - u * 0.62), y = back * (0.77 - (1 - u) * 0.3 * hash01(i * 7.7) + 0.05 * Math.sin(u * 9)); if (i % 3 === 0) paperLeaf(g, x, y, hash01(i) * 6, 0.07, 0.024, T('#6FBF6A'), 0.004, { edge: 0.004, vein: false }); else for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU + i; g.ball(1, { at: [x + Math.cos(a) * 0.018, y + Math.sin(a) * 0.018, 0.012 + (i % 4) * 0.003], rot: [0, 0, a], s: [0.024, 0.017, 0.004], c: T(i % 2 ? '#F2569A' : '#FF8AC0') }, 7); } }
        const cs = ['#FF7FA8', '#FFC23C', '#5FC4B0', '#B08AE8', '#FF9A5E'], n = 9;
        for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, x = lerp(-0.94, 0.5, u) * hw, y = back * 0.86 - 0.07 * Math.sin(u * Math.PI), s = (hw * 1.44) / n * 0.42; g.extrude([[x - s, y], [x + s, y], [x + s, y - 0.1], [x + s * 0.5, y - 0.13], [x, y - 0.1], [x - s * 0.5, y - 0.13], [x - s, y - 0.1]], 0.005, { at: [0, 0, 0.0], c: T(cs[i % 5]!) }, 0); for (const d of [-0.4, 0.4]) g.ball(1, { at: [x + d * s, y - 0.055, 0.004], s: [s * 0.2, 0.017, 0.003], c: '#FFFFFF' }, 7); }
        strip(g, [[-0.96 * hw, back * 0.86], [-0.22 * hw, back * 0.79], [0.52 * hw, back * 0.86]], () => 0.004, T('#FFF6E4'), 0.004, { edge: 0, n: 20 });
      }),
      panel(-0.68, g => { for (const [x, r, c, k] of [[-0.93, 0.095, '#D9774A', 1], [-0.76, 0.07, '#5FA8D8', 2], [0.94, 0.1, '#D9774A', 3], [0.78, 0.075, '#F2B23C', 0]] as const) pot(g, x * hw, 0, r, c, k, 0.01 + r * 0.05); }),
      ...(night ? [glow(-0.6, g => halo(g, f, [hw * 0.46, back * 0.47, 0], 0.6, '#FFB45E', 0.4))] : []),
    ],
  };
};

export const GARDEN_SETS = { bloom, hive, patio };
export { leaf };
