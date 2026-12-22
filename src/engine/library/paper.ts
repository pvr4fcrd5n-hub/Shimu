/**
 * The paper of the Biblioteca Mágica: everything in a pop-up scene that is cut out of card.
 *
 *  - `buildSet`: the painted ground of a spread and the panels that stand up behind it (sky, hills,
 *    trees, houses…), for each `SetId` and time of day. Panels show a white edge, as cut paper does.
 *  - `buildPaperProp`: the few props that are paper and not a model of the island (moon, waves, letter…).
 *  - `Cutout`: a paper character with a face (a star, a cloud, a lighthouse…) and its moods.
 *
 * Units: a character on the page is `ACTOR` tall. The page's ground is y = 0, its front edge is +z.
 */
import * as THREE from 'three';
import type { ActId, CutoutId, MoodId, SetId, TimeId } from '../../data/stories/types';
import { Geo, rng, roundRect, starShape, type Paint, type V3 } from '../kit/geo';
import { MAT, softMaterial } from '../kit/material';
import { TAU, clamp01, damp, hash01, lerp, smoothstep } from '../kit/math';
import { col, lighten, mix, shade, type ColorLike } from '../kit/palette';

/** Printed card: seen from both sides, softly lit by itself so a page reads well in the evening light. */
export const PAPER = softMaterial({ wrap: 0.6, rim: 0.3, selfGlow: 0.34, side: THREE.DoubleSide });
/** The faces and bodies of paper characters. */
export const TOY = softMaterial({ wrap: 0.55, rim: 0.7, selfGlow: 0.16 });

const INK = '#4A3B5C';
const WHITE = '#FFFDF6';
/** How far the white of the card shows around a cut. */
const EDGE = 0.02;

/** Half width and half depth of the open book's spread, and how high its background stands. */
export interface PageFormat { hw: number; hd: number; back: number }
/** Held upright (phones, tablets standing up) and lying down (tablets, computers). */
export const TALL: PageFormat = { hw: 1.0, hd: 0.74, back: 1.42 };
export const WIDE: PageFormat = { hw: 1.45, hd: 0.74, back: 1.24 };

/** Something that stands up from the page: hinged at its foot, `z` −1 (back edge) … 1 (front edge). */
export interface Panel { geo: THREE.BufferGeometry; z: number; /** Sways a little, like a wave. */ rock?: number; mat?: THREE.Material }

export interface PaperSet {
  /** Colour painted on the page at (x, z), −1 … 1 both ways; null = bare paper. */
  ground(x: number, z: number): THREE.Color | null;
  panels: Panel[];
  /** Light of the scene. */
  light: { color: string; k: number };
}

// ───────────────────────────── cutting ─────────────────────────────

/** Points of a curve y = f(x) from −hw to hw. */
const curve = (hw: number, f: (x: number) => number, n = 44): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => { const x = lerp(-hw, hw, i / n); return [x, f(x)]; });

/** A standing strip of card whose top follows `f`, on its white edge. */
function ridge(g: Geo, hw: number, f: (x: number) => number, c: Paint, z = 0, n = 44, edge = EDGE): void {
  const line = (e: number): [number, number][] => {
    const w = hw + e * 0.7;
    return [[-w, 0], ...curve(w, x => Math.max(0.01, f(x * (hw / w)) + e), n), [w, 0]];
  };
  if (edge > 0) g.extrude(line(edge), 0.012, { at: [0, 0, z - 0.009], c: WHITE }, 0);
  g.extrude(line(0), 0.012, { at: [0, 0, z], c }, 0);
}

/** A cut-out shape on its white edge. `grow` = the same shape, a little bigger. */
function sticker(g: Geo, shape: THREE.Shape, grown: THREE.Shape, at: V3, c: Paint, depth = 0.014, glow = 0): void {
  g.extrude(grown, depth, { at: [at[0], at[1], at[2] - depth * 0.7], c: WHITE }, 0, 22);
  g.extrude(shape, depth, { at, c, glow }, 0, 22);
}

/** Smooth bumps for hills and tree tops: sum of a few sines, from a seed. */
function bumps(seed: number, amp: number, base: number, freq = 1): (x: number) => number {
  const a = hash01(seed) * TAU, b = hash01(seed + 1.7) * TAU, c = hash01(seed + 3.1) * TAU;
  return x => base + amp * (0.55 * Math.sin(x * 1.9 * freq + a) + 0.3 * Math.sin(x * 3.7 * freq + b) + 0.15 * Math.sin(x * 6.3 * freq + c));
}
/** Scallops, for clouds and tree crowns seen from the side. */
const scallop = (base: number, r: number, w: number, off = 0): ((x: number) => number) =>
  x => { const u = ((x + off) / w) - Math.floor((x + off) / w) - 0.5; return base + r * Math.sqrt(Math.max(0, 1 - 4 * u * u * 0.92)); };

function noise2(x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi;
  const h = (i: number, j: number): number => hash01(i * 12.9 + j * 78.2 + 3.3);
  const s = (t: number): number => t * t * (3 - 2 * t);
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), s(u)), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), s(u)), s(v));
}

const lerpC = (a: ColorLike, b: ColorLike, t: number): THREE.Color => col(a).clone().lerp(col(b), clamp01(t));

// ───────────────────────────── skies ─────────────────────────────

const SKY: Record<TimeId, [string, string, string]> = {
  day: ['#F2FBFF', '#BFE8FB', '#86CDF4'],
  sunset: ['#FFE6B4', '#FFB79A', '#B49AE2'],
  night: ['#7F86D6', '#4B51A8', '#2B2F77'],
};
const LIGHT: Record<TimeId, { color: string; k: number }> = {
  day: { color: '#FFF4DE', k: 1 }, sunset: { color: '#FFE1D2', k: 0.96 }, night: { color: '#C9CCFF', k: 0.66 },
};

/** The big card at the back: a sky (or a wall) with an arched top. */
function backCard(f: PageFormat, colors: [ColorLike, ColorLike, ColorLike], o: { arch?: number; deco?: (g: Geo) => void } = {}): Panel {
  const g = new Geo();
  const w = f.hw * 0.965, arch = o.arch ?? 0.16;
  const top = (x: number): number => f.back - arch * Math.pow(Math.abs(x) / w, 2.4);
  const grow = 0.026;
  g.extrude([[-w - grow, 0], ...curve(w + grow, x => top(Math.min(w, Math.abs(x))) + grow, 40), [w + grow, 0]], 0.022, { at: [0, 0, -0.022], c: { y: ['#EFE6D6', '#FFFDF6'] } }, 0.006);
  const card = new THREE.PlaneGeometry(2 * w, 1, 30, 26);
  const P = card.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < P.count; i++) P.setY(i, (P.getY(i) + 0.5) * top(P.getX(i)));
  const c0 = col(colors[0]), c1 = col(colors[1]), c2 = col(colors[2]);
  g.add(card, { c: { fn: p => {
    // a wash of colour, a little uneven like watercolour
    const t = clamp01(p.y / f.back + (noise2(p.x * 3.1 + 7, p.y * 3.3) - 0.5) * 0.16);
    return t < 0.45 ? c0.clone().lerp(c1, t / 0.45) : c1.clone().lerp(c2, (t - 0.45) / 0.55);
  } } });
  o.deco?.(g);
  return { geo: g.build(), z: -0.97 };
}

function skyDeco(f: PageFormat, time: TimeId, seed: number): (g: Geo) => void {
  return g => {
    const R = rng(seed);
    if (time === 'night') {
      for (let i = 0; i < 26; i++) {
        const x = (R() * 2 - 1) * f.hw * 0.88, y = f.back * (0.34 + R() * 0.54), s = 0.014 + R() * R() * 0.03;
        g.star(s, 0.008, { at: [x, y, 0.012], rot: [0, 0, R() * 1.2], c: i % 4 ? '#FFF3C4' : '#FFFFFF', glow: 0.8 });
      }
    } else {
      const c = time === 'day' ? '#FFFFFF' : '#FFE9D6';
      for (let i = 0; i < 3; i++) {
        const x = lerp(-0.72, 0.72, (i + 0.2 + R() * 0.6) / 3) * f.hw, y = f.back * (0.66 + R() * 0.18), s = 0.6 + R() * 0.45;
        for (const [dx, dy, r] of [[0, 0, 0.085], [-0.1, -0.02, 0.06], [0.1, -0.022, 0.065], [0.045, 0.045, 0.06]] as const) g.ball(1, { at: [x + dx * s, y + dy * s, 0.006], s: [r * s * 1.25, r * s, 0.008], c }, 12);
      }
    }
  };
}

const HSL = { h: 0, s: 0, l: 0 };
/** Turns a hue towards another one by the short way round. */
const turnHue = (h: number, to: number, k: number): number => { const d = ((to - h + 1.5) % 1) - 0.5; return (h + d * k + 1) % 1; };
/**
 * A scenery colour at that time of day. Mixing a colour with orange or navy only greys it, so the hue
 * turns instead: at dusk greens go sage, water goes lavender and sand goes peach; at night everything
 * leans to blue and violet and stays clean.
 */
const at = (c: ColorLike, time: TimeId, k = 1): THREE.Color => {
  const o = col(c).clone();
  if (time === 'day') return o;
  o.getHSL(HSL, THREE.SRGBColorSpace);
  let { h, s, l } = HSL;
  if (time === 'night') {
    if (s < 0.12 || l > 0.93) { h = 0.655; s = 0.42; }
    else if (h < 0.17 || h > 0.82) { h = turnHue(h, 0.7, 0.88); s = Math.min(0.4, Math.max(0.2, s * 0.42)); } // sand, paths, wood: violet, never pink
    else { h = turnHue(h, 0.65, 0.5); s = Math.max(0.36, s * 0.72); }
    l = l * 0.6 + 0.05;
  } else if (l > 0.95 || s < 0.08) { h = 0.03; s = 0.7; l = Math.min(l, 0.93); }
  else if (h > 0.42 && h < 0.72) { h = turnHue(h, 0.76, 0.5); s = s * 0.62; l = Math.min(0.86, l * 0.98 + 0.05); } // water, ice, far hills
  else if (h > 0.17 && h <= 0.42) { h = turnHue(h, 0.42, 0.14); s = s * 0.8; l = l * 0.97; } // grass and trees
  else { h = turnHue(h, 0.02, 0.38); s = Math.min(1, s * 0.96); }
  return col(c).clone().lerp(o.setHSL(h, s, clamp01(l), THREE.SRGBColorSpace), k);
};

// ───────────────────────────── the sets ─────────────────────────────

/** A little paper tree on a panel. */
function paperTree(g: Geo, x: number, y: number, h: number, c: ColorLike, trunk: ColorLike, z: number, round: boolean): void {
  g.box(h * 0.09, h * 0.5, 0.012, { at: [x, y + h * 0.22, z], c: trunk }, 0);
  if (round) {
    const blobs: [number, number, number][] = [[0, 0.68, 0.3], [-0.2, 0.56, 0.22], [0.2, 0.56, 0.22], [0.02, 0.88, 0.2]];
    for (const [dx, dy, r] of blobs) g.ball(1, { at: [x + dx * h, y + dy * h, z - 0.004], s: [r * h + EDGE * 0.8, r * h + EDGE * 0.8, 0.01], c: WHITE }, 14);
    for (const [dx, dy, r] of blobs) g.ball(1, { at: [x + dx * h, y + dy * h, z + 0.006], s: [r * h, r * h, 0.01], c: { y: [shade(c, 0.12), lighten(c, 0.12)] } }, 14);
  } else {
    const tri = (e: number): [number, number][] => [[-0.26 * h - e, 0.26 * h - e * 0.6], [0.26 * h + e, 0.26 * h - e * 0.6], [0, h + e * 1.7]];
    g.extrude(tri(EDGE * 0.8), 0.012, { at: [x, y, z - 0.006], c: WHITE }, 0);
    g.extrude(tri(0), 0.012, { at: [x, y, z + 0.004], c: { y: [shade(c, 0.12), lighten(c, 0.14)] } }, 0);
  }
}

/** A row of little houses with a roof, a door and windows (lit at night). */
function paperHouses(g: Geo, f: PageFormat, time: TimeId, seed: number): void {
  const R = rng(seed), walls = ['#FFD08A', '#FFAEC0', '#A9E0B4', '#A9CBF5', '#D3B4F2'], roofs = ['#E8705E', '#5F97DC', '#9A78D4', '#EE9A3C', '#4FB588'];
  let x = -f.hw * 0.94, i = 0;
  while (x < f.hw * 0.9) {
    const w = 0.3 + R() * 0.16, h = 0.34 + R() * 0.3, cx = x + w / 2, wall = at(walls[(i * 2 + seed) % 5], time, 0.8), roof = at(roofs[(i * 3 + seed) % 5], time, 0.7);
    const body = (e: number): [number, number][] => [[-w / 2 - e, 0], [w / 2 + e, 0], [w / 2 + e, h], [w / 2 + 0.03 + e, h], [0, h + w * 0.62 + e * 1.5], [-w / 2 - 0.03 - e, h], [-w / 2 - e, h]];
    g.extrude(body(EDGE * 0.9), 0.012, { at: [cx, 0, -0.008], c: WHITE }, 0);
    g.box(w, h + 0.01, 0.012, { at: [cx, h / 2, 0.002], c: wall }, 0);
    g.extrude([[-w / 2 - 0.03, h], [w / 2 + 0.03, h], [0, h + w * 0.62]], 0.012, { at: [cx, 0, 0.004], c: roof }, 0);
    const lit = time === 'night', win = lit ? '#FFE08A' : '#FFFFFF';
    g.box(0.075, 0.13, 0.01, { at: [cx - w * 0.2, 0.065, 0.012], c: at('#B8825A', time, 0.6) }, 0);
    g.box(0.07, 0.07, 0.01, { at: [cx + w * 0.2, h * 0.36, 0.012], c: win, glow: lit ? 0.8 : 0 }, 0);
    if (h > 0.46) for (const s of [-1, 1]) g.box(0.07, 0.07, 0.01, { at: [cx + s * w * 0.2, h * 0.76, 0.012], c: win, glow: lit ? 0.8 : 0 }, 0);
    g.ball(1, { at: [cx, h + w * 0.2, 0.014], s: [0.034, 0.034, 0.008], c: win, glow: lit ? 0.8 : 0 }, 10);
    x += w + 0.035; i++;
  }
}

const panel = (z: number, build: (g: Geo) => void, rock?: number): Panel => { const g = new Geo(); build(g); return { geo: g.build(), z, ...(rock ? { rock } : {}) }; };

/** A smooth path painted on the ground: how close (x, z) is to it, 0 … 1. */
const onPath = (x: number, z: number, wide = 0.17): number => {
  const px = 0.34 * Math.sin(z * 1.9 + 0.5) - 0.06;
  return 1 - smoothstep(wide * 0.6, wide * 1.35, Math.abs(x - px) + (noise2(x * 6, z * 6) - 0.5) * 0.09);
};

export function buildSet(id: SetId, time: TimeId, f: PageFormat, seedAny = 1): PaperSet {
  const seed = Math.floor(seedAny); // it also picks colours from lists
  const hw = f.hw * 0.965;
  const T = (c: ColorLike, k = 1): THREE.Color => at(c, time, k);
  const patch = (x: number, z: number, s = 3.2): number => noise2(x * s + seed * 5.1, z * s + 11);
  const light = LIGHT[time];
  const sky = (): Panel => backCard(f, SKY[time], { deco: skyDeco(f, time, seed * 7 + 3) });

  switch (id) {
    case 'meadow': return {
      light,
      ground: (x, z) => lerpC(lerpC(T('#8FD67E'), T('#B9EB9C'), patch(x, z)), T('#F6E3B4'), onPath(x, z) * 0.95),
      panels: [
        sky(),
        panel(-0.86, g => ridge(g, hw, bumps(seed + 2, 0.13, f.back * 0.4), { y: [T('#A5DCC0'), T('#C2ECD6')] })),
        panel(-0.72, g => {
          const top = bumps(seed + 6, 0.09, f.back * 0.24);
          ridge(g, hw, top, { y: [T('#7ECB7E'), T('#A6E292')] });
          const R = rng(seed + 4);
          for (const u of [-0.82, -0.5, 0.42, 0.78]) { const x = (u + (R() - 0.5) * 0.12) * hw; paperTree(g, x, top(x) - 0.05, 0.26 + R() * 0.1, T(R() > 0.5 ? '#6FC48A' : '#8FD27A'), T('#B8825A'), 0.012, R() > 0.35); }
        }),
      ],
    };
    case 'forest': return {
      light: { color: light.color, k: light.k * 0.94 },
      ground: (x, z) => lerpC(lerpC(T('#7FBE74'), T('#A3D88C'), patch(x, z)), T('#D9B98A'), onPath(x, z, 0.2) * 0.8),
      panels: [
        backCard(f, time === 'day' ? ['#F3FBDC', '#CDEFCB', '#9ADBC4'] : time === 'sunset' ? ['#FFE9B8', '#FFC79A', '#C79ACB'] : ['#6C79C4', '#41509A', '#28306E'], { deco: skyDeco(f, time === 'night' ? 'night' : 'day', seed + 9) }),
        panel(-0.87, g => { const R = rng(seed + 21); for (let i = 0; i < 9; i++) paperTree(g, lerp(-0.92, 0.92, i / 8) * hw + (R() - 0.5) * 0.08, 0, f.back * (0.62 + R() * 0.22), T('#9AD9B8', 0.9), T('#C9A982', 0.9), i % 2 * 0.004, i % 3 !== 1); }),
        panel(-0.7, g => {
          const R = rng(seed + 33);
          ridge(g, hw, bumps(seed + 8, 0.03, 0.1), { y: [T('#5FAE78'), T('#86CE86')] });
          for (const u of [-0.95, -0.66, 0.64, 0.93]) paperTree(g, u * hw, 0.02, f.back * (0.5 + R() * 0.16), T('#5FB87E'), T('#A8754F'), 0.012, R() > 0.4);
        }),
      ],
    };
    case 'beach': return {
      light,
      ground: (x, z) => {
        const shore = -0.52 + 0.1 * Math.sin(x * 3.2 + 1) + 0.04 * Math.sin(x * 8);
        const sea = smoothstep(shore + 0.05, shore - 0.05, z), foam = 1 - smoothstep(0.02, 0.08, Math.abs(z - shore - 0.02));
        const sand = lerpC(T('#FBE6B8'), T('#F3D49A'), patch(x, z));
        return lerpC(lerpC(sand, T('#7FDCE0'), sea), T('#FFFFFF', 0.5), foam * 0.9);
      },
      panels: [
        sky(),
        panel(-0.88, g => { ridge(g, hw, x => f.back * 0.17 + 0.2 * Math.exp(-Math.pow((x - hw * 0.5) / 0.26, 2)) + 0.13 * Math.exp(-Math.pow((x - hw * 0.72) / 0.16, 2)), { y: [T('#8ED3C0'), T('#A8E0BE')] }); }),
        panel(-0.8, g => ridge(g, hw, x => f.back * 0.2 + 0.014 * Math.sin(x * 14), { y: [T('#5CC4DC'), T('#8FE0EA')] }), 0.4),
        panel(-0.72, g => ridge(g, hw, scallop(0.09, 0.05, 0.17), { y: [T('#7FDCE6'), T('#C4F3F3')] }), 1),
      ],
    };
    case 'sea': return {
      light,
      ground: (x, z) => {
        const w = Math.sin(z * 16 + Math.sin(x * 4 + z * 3) * 1.6 + x * 1.5);
        return lerpC(lerpC(T('#4FB6D6'), T('#7FD9E6'), patch(x, z)), T('#E9FBFD', 0.7), smoothstep(0.86, 0.99, w) * 0.85);
      },
      panels: [
        sky(),
        panel(-0.86, g => ridge(g, hw, x => f.back * 0.24 + 0.02 * Math.sin(x * 9), { y: [T('#3FA3CC'), T('#6CC8E2')] }), 0.4),
        panel(-0.55, g => ridge(g, hw, scallop(0.11, 0.07, 0.24), { y: [T('#4FB9DA'), T('#9BE6F0')] }), 1),
        panel(0.66, g => ridge(g, hw, scallop(0.045, 0.055, 0.2, 0.08), { y: [T('#5EC6E0'), T('#BDF0F5')] }), 1),
      ],
    };
    case 'underwater': return {
      light: { color: time === 'night' ? '#A9B8FF' : '#D8FBFF', k: light.k * 0.95 },
      ground: (x, z) => lerpC(T('#F2DFB2'), T('#DDC48E'), smoothstep(0.3, 0.9, patch(x, z) * 0.6 + 0.4 * Math.abs(Math.sin(z * 9 + Math.sin(x * 3) * 1.4)))),
      panels: [
        backCard(f, time === 'night' ? ['#4A78C4', '#2F4F9E', '#24326F'] : ['#C9F6F2', '#7FDCE6', '#3FA6D2'], { deco: g => {
          // rays of light from the surface
          for (const [x, w, l] of [[-0.6, 0.12, 0.95], [-0.12, 0.18, 1.1], [0.34, 0.1, 0.8], [0.72, 0.14, 1]] as const) g.extrude([[x * hw - w * 0.3, f.back - 0.12], [x * hw + w * 0.3, f.back - 0.12], [x * hw + w * 1.3 - 0.14, f.back - 0.12 - l * 0.8], [x * hw - w * 0.7 - 0.14, f.back - 0.12 - l * 0.8]], 0.004, { at: [0, 0, 0.004], c: { y: [T('#8FE4EA'), T('#E4FCFB')] } }, 0);
        } }),
        panel(-0.86, g => { ridge(g, hw, bumps(seed + 14, 0.12, f.back * 0.26, 1.3), { y: [T('#4FAFC8'), T('#86D9DE')] }); }),
        panel(-0.74, g => {
          const R = rng(seed + 40), cols = ['#FF9E8A', '#FF9CC0', '#C9B4F4', '#FFC86E'];
          ridge(g, hw, bumps(seed + 17, 0.03, 0.08), { y: [T('#D9BE8A'), T('#F0DCAE')] });
          for (let i = 0; i < 7; i++) { // seaweed and branches of coral
            const x = (i < 4 ? lerp(-0.96, -0.5, i / 3) : lerp(0.52, 0.95, (i - 4) / 2)) * hw, h = 0.26 + R() * 0.3;
            if (i % 2) { const c = T(cols[i % 4], 0.8); for (const [dx, dy, r] of [[0, 0, 0.02], [0.07, 0.4, 0.018], [-0.07, 0.3, 0.018]] as const) g.capsule(r, h * (1 - dy) * 0.8, { at: [x + dx, 0.05 + h * (0.4 + dy * 0.5), 0.012], rot: [0, 0, -dx * 5], c }, 8); }
            else g.taper([[x, 0.02, 0.01], [x + 0.05, h * 0.35, 0.01], [x - 0.04, h * 0.7, 0.01], [x + 0.03, h, 0.01]], t => 0.03 * (1 - t * 0.8), { c: T(i % 4 ? '#5FC79A' : '#7FD9A4') }, 12, 6);
          }
        }),
      ],
    };
    case 'mountain': return {
      light,
      ground: (x, z) => lerpC(lerpC(T('#F6FAFF', 0.75), T('#C9DDF7', 0.8), patch(x, z)), T('#A9C4EC', 0.8), onPath(x, z, 0.15) * 0.7),
      panels: [
        sky(),
        panel(-0.87, g => {
          const peaks: [number, number, number][] = [[-0.62, 0.9, 0.62], [-0.05, 1.08, 0.7], [0.56, 0.84, 0.6]];
          for (const [u, h, w] of peaks) {
            const x = u * hw, H = h * f.back * 0.76, W = w * 0.72;
            const m = (e: number): [number, number][] => [[-W - e, 0], [W + e, 0], [W * 0.42, H * 0.6 + e * 0.4], [W * 0.16, H * 0.86], [0, H + e * 1.6], [-W * 0.2, H * 0.82], [-W * 0.46, H * 0.56 + e * 0.4]];
            g.extrude(m(EDGE), 0.012, { at: [x, 0, -0.01], c: WHITE }, 0);
            g.extrude(m(0), 0.012, { at: [x, 0, 0], c: { y: [T('#A9BDEB'), T('#C6CFF6')] } }, 0);
            g.extrude([[0, H], [W * 0.16, H * 0.86], [W * 0.27, H * 0.74], [W * 0.13, H * 0.78], [W * 0.04, H * 0.68], [-W * 0.09, H * 0.77], [-W * 0.27, H * 0.73], [-W * 0.2, H * 0.82]], 0.01, { at: [x, 0, 0.01], c: T('#FFFFFF', 0.6) }, 0);
          }
        }),
        panel(-0.72, g => {
          const top = bumps(seed + 5, 0.05, f.back * 0.15), R = rng(seed + 3);
          ridge(g, hw, top, { y: [T('#D5E3FA', 0.8), T('#FFFFFF', 0.6)] });
          for (const u of [-0.88, -0.6, -0.36, 0.5, 0.74, 0.94]) { const x = u * hw; paperTree(g, x, top(x) - 0.05, 0.22 + R() * 0.14, T('#7FC2B4'), T('#A8856A'), 0.012, false); }
        }),
      ],
    };
    case 'clouds': return {
      light,
      ground: (x, z) => lerpC(T('#F4F8FF', 0.6), T(time === 'night' ? '#B4B9EE' : '#B9D6F4', 0.6), smoothstep(0.2, 0.75, patch(x, z, 2.6))),
      panels: [
        sky(),
        panel(-0.86, g => ridge(g, hw, x => scallop(f.back * 0.26, 0.15, 0.46, 0.1)(x), { y: [T('#A9CBF0', 0.7), T('#E2EEFD', 0.7)] })),
        panel(-0.68, g => ridge(g, hw, scallop(0.1, 0.1, 0.3), { y: [T('#C3DAF5', 0.6), T('#F8FBFF', 0.6)] })),
        panel(0.8, g => ridge(g, hw, scallop(0.015, 0.06, 0.24, 0.1), { y: [T('#CFE1F7', 0.6), T('#FFFFFF', 0.6)] })),
      ],
    };
    case 'room': return {
      light: time === 'night' ? { color: '#FFD9A6', k: 0.82 } : light,
      ground: (x, z) => {
        const plank = Math.floor((z + 1) * 4.5), seam = Math.abs(((z + 1) * 4.5) % 1 - 0.5) > 0.45 ? 1 : 0;
        return lerpC(lerpC('#E9C08E', '#F3D3A6', hash01(plank * 3.7 + Math.floor(x * 1.6 + hash01(plank) * 3) * 1.3)), '#C99A6A', seam * 0.6);
      },
      panels: [
        backCard(f, time === 'night' ? ['#C9B6E6', '#C2AEE6', '#B7A2E0'] : ['#FFF1D2', '#FFE9C6', '#FFDFC0'], { arch: 0.05, deco: g => {
          const wall = time === 'night' ? '#D6C6EE' : '#FFF8E6';
          for (let i = 0; i < 11; i++) g.box(0.035, f.back * 0.86, 0.004, { at: [lerp(-0.93, 0.93, i / 10) * hw, f.back * 0.5, 0.004], c: wall }, 0);
          g.box(hw * 1.98, 0.1, 0.014, { at: [0, 0.05, 0.006], c: '#FFFFFF' }, 0);
          // the window, with the sky of that hour
          const y = f.back * 0.64, w = 0.5, h = 0.44, S = SKY[time];
          g.box(w + 0.07, h + 0.07, 0.016, { at: [0, y, 0.01], c: '#FFFFFF' }, 0);
          g.box(w, h, 0.012, { at: [0, y, 0.018], c: { y: [S[0], S[2]] }, glow: time === 'night' ? 0.25 : 0 }, 0);
          if (time === 'night') { for (const [dx, dy] of [[-0.16, 0.12], [-0.05, 0.03], [-0.18, -0.08], [0.18, -0.1], [0.07, 0.15], [0.16, 0.05]] as const) g.star(0.019, 0.006, { at: [dx, y + dy, 0.026], c: '#FFF3C4', glow: 0.8 }); }
          else for (const [dx, dy, r] of [[-0.08, 0.05, 0.05], [-0.01, 0.06, 0.06], [0.06, 0.045, 0.045]] as const) g.ball(1, { at: [dx, y + dy, 0.026], s: [r * 1.2, r, 0.005], c: '#FFFFFF' }, 10);
          g.box(0.022, h, 0.014, { at: [0, y, 0.026], c: '#FFFFFF' }, 0); g.box(w, 0.022, 0.014, { at: [0, y, 0.026], c: '#FFFFFF' }, 0);
          for (const s of [-1, 1]) g.extrude([[s * 0.36, y + 0.3], [s * 0.1, y + 0.3], [s * 0.21, y + 0.02], [s * 0.3, y - 0.26], [s * 0.37, y - 0.26]], 0.012, { at: [0, 0, 0.034], c: time === 'night' ? '#8E7BC9' : '#FF9CB4' }, 0);
          g.box(0.84, 0.035, 0.02, { at: [0, y + 0.3, 0.04], c: '#C98F5E' }, 0.006);
        } }),
      ],
    };
    case 'town': return {
      light,
      ground: (x, z) => {
        const u = x * f.hw * 7 + (Math.floor((z + 1) * 5) % 2) * 0.5, v = (z + 1) * 5, seam = Math.abs(u % 1 - (u < 0 ? -0.5 : 0.5)) > 0.4 || Math.abs(v % 1 - 0.5) > 0.4 ? 1 : 0;
        return lerpC(lerpC(T('#EBDCC8'), T('#DCC8B4'), hash01(Math.floor(u) * 7.1 + Math.floor(v) * 3.3)), T('#C9B4A6'), seam * 0.35);
      },
      panels: [
        sky(),
        panel(-0.87, g => ridge(g, hw, bumps(seed + 12, 0.07, f.back * 0.46), { y: [T('#9FD8B4'), T('#C2EBCB')] })),
        panel(-0.75, g => paperHouses(g, f, time, seed + 2)),
      ],
    };
    case 'cave': return {
      light: { color: time === 'night' ? '#B7A8FF' : '#E9D6FF', k: 0.72 },
      ground: (x, z) => lerpC(lerpC('#8C7FB4', '#A498CC', patch(x, z)), '#C9BCEB', smoothstep(0.62, 0.95, patch(x + 3, z, 4.5)) * 0.7),
      panels: [
        backCard(f, ['#7C6BC0', '#4E4796', '#2E2E6C'], { deco: g => {
          const R = rng(seed + 5), cs = ['#8FF0F0', '#FFB3E0', '#FFE27A', '#B6A4FF'];
          for (let i = 0; i < 12; i++) { const x = (R() * 2 - 1) * hw * 0.7, y = f.back * (0.18 + R() * 0.5), s = 0.03 + R() * 0.04; g.extrude([[-s * 0.5, 0], [0, -s * 1.2], [s * 0.5, 0], [0, s * 1.6]], 0.008, { at: [x, y, 0.012], rot: [0, 0, (R() - 0.5) * 0.9], c: cs[i % 4], glow: 0.8 }, 0); }
        } }),
        panel(-0.8, g => { // the mouth of the cave: a frame of rock with teeth above
          const n = 34, hole = new THREE.Path(), lid = (x: number): number => f.back - 0.02 - 0.16 * Math.pow(Math.abs(x) / hw, 2.4);
          const out: [number, number][] = [[-hw, 0], ...curve(hw, lid, 30), [hw, 0]];
                    for (let i = 0; i <= n; i++) { const a = Math.PI * (i / n), rx = hw * 0.74, ry = f.back * 0.72, w = 1 + 0.05 * Math.sin(a * 11) + (Math.sin(a * 5) > 0.7 ? -0.1 : 0); const x = Math.cos(a) * rx * w, y = Math.max(0.004, Math.sin(a) * ry * w); if (i) hole.lineTo(x, y); else hole.moveTo(x, 0.004); }
          const sh = new THREE.Shape(out.map(p => new THREE.Vector2(p[0], p[1])));
          sh.holes.push(hole);
          g.extrude(sh, 0.014, { c: { y: ['#8F82C4', '#6A5FA6'] } }, 0);
        }),
      ],
    };
  }
}

/** One half of the painted ground (side −1 left page, 1 right page): bare paper shows along the outer edges. */
export function groundHalf(set: PaperSet, f: PageFormat, side: -1 | 1): THREE.BufferGeometry {
  const g = new Geo(), pw = f.hw, geo = new THREE.PlaneGeometry(pw, 2 * f.hd, 24, 30).rotateX(-Math.PI / 2);
  const paper = col('#FFFBF0'), gut = col('#D9CDB8');
  g.add(geo, { at: [side * pw * 0.5, 0, 0], c: { fn: p => {
    const x = p.x + side * pw * 0.5, z = p.z; // `fn` gets the point before `at`
    const c = set.ground(x / f.hw, z / f.hd), ax = Math.abs(x);
    const e = Math.min(f.hw - ax, f.hd - Math.abs(z)) + (noise2(x * 7, z * 7) - 0.5) * 0.035;
    const out = c ? paper.clone().lerp(c, smoothstep(0.022, 0.07, e)) : paper.clone();
    // the fold in the middle of the book is a little darker
    return out.lerp(gut, 0.4 * (1 - smoothstep(0, 0.05, ax)));
  } } });
  return g.build();
}

// ───────────────────────────── paper props ─────────────────────────────

const circle = (r: number): THREE.Shape => { const s = new THREE.Shape(); s.absarc(0, 0, r, 0, TAU, false); return s; };
function crescent(r: number, e = 0): THREE.Shape {
  const s = new THREE.Shape();
  const R = r + e, k = 0.52 * r;
  s.absarc(0, 0, R, 0.62, TAU - 0.62, false);
  s.absarc(k, 0, Math.hypot(R * Math.cos(0.62) - k, R * Math.sin(0.62)), -Math.atan2(R * Math.sin(0.62), R * Math.cos(0.62) - k), Math.atan2(R * Math.sin(0.62), R * Math.cos(0.62) - k), true);
  return s;
}

/** Paper props stand on y = 0 (or hang when the scene gives them a `y`), about one character tall at most. */
const PAPER_PROPS: Record<string, (g: Geo, c?: string) => void> = {
  moon: (g, c = '#FFE9A6') => {
    sticker(g, crescent(0.34), crescent(0.34, 0.035), [0, 0.36, 0], { y: [shade(c, 0.04), lighten(c, 0.2)] }, 0.05, 0.62); // it shines by itself: most of its pages are at night
    for (const [x, y, r] of [[-0.24, 0.42, 0.04], [-0.2, 0.24, 0.03], [-0.13, 0.55, 0.026]] as const) g.ball(1, { at: [x, y, 0.028], s: [r, r, 0.008], c: shade(c, 0.1), glow: 0.5 }, 10);
  },
  sun: (g, c = '#FFD45E') => {
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, r = i % 2 ? 0.37 : 0.4; g.extrude([[-0.055, 0], [0.055, 0], [0, 0.13]], 0.03, { at: [Math.cos(a) * r * 0.78, 0.42 + Math.sin(a) * r * 0.78, -0.01], rot: [0, 0, a - Math.PI / 2], c: i % 2 ? '#FFB24E' : '#FFC94F' }, 0.008); }
    sticker(g, circle(0.27), circle(0.305), [0, 0.42, 0], { y: ['#FFC04A', c] }, 0.05, 0.25);
  },
  cloud: (g, c = '#FFFFFF') => {
    const puffs: [number, number, number][] = [[0, 0.2, 0.2], [-0.24, 0.14, 0.14], [0.25, 0.15, 0.15], [0.1, 0.32, 0.14], [-0.1, 0.3, 0.13]];
    for (const [x, y, r] of puffs) g.ball(r, { at: [x, y, 0], s: [1, 1, 0.42], c: { y: [mix(c, '#BBD3F2', 0.35), c] } }, 14);
  },
  rainbow: g => {
    const cs = ['#FF8FA0', '#FFB86E', '#FFE27A', '#9BE08A', '#8FC8F5', '#C2A8F0'];
    cs.forEach((c, i) => { const R = 0.86 - i * 0.075, s = new THREE.Shape(); s.absarc(0, 0, R, 0, Math.PI, false); s.absarc(0, 0, R - 0.08, Math.PI, 0, true); g.extrude(s, 0.02, { c }, 0, 22); });
    const s = new THREE.Shape(); s.absarc(0, 0, 0.885, 0, Math.PI, false); s.absarc(0, 0, 0.385, Math.PI, 0, true); g.extrude(s, 0.012, { at: [0, 0, -0.014], c: WHITE }, 0, 22);
  },
  big_star: (g, c = '#FFD25E') => sticker(g, starShape(0.3, 5, 0.55, 0.16), starShape(0.345, 5, 0.56, 0.17), [0, 0.32, 0], { y: [shade(c, 0.08), lighten(c, 0.25)] }, 0.06, 0.55),
  waves: (g, c = '#6CC8E2') => ridge(g, 0.6, scallop(0.06, 0.08, 0.24), { y: [shade(c, 0.1), lighten(c, 0.4)] }, 0, 40),
  sprout: (g, c = '#7FD07A') => {
    g.ball(1, { at: [0, 0.03, 0], s: [0.17, 0.07, 0.13], c: { y: ['#A87850', '#C99A6A'] } }, 12);
    g.taper([[0, 0.05, 0], [0.01, 0.17, 0], [0, 0.29, 0.01]], () => 0.017, { c: shade(c, 0.1) }, 8, 6);
    for (const s of [-1, 1]) g.blade([[0, 0.27, 0], [s * 0.09, 0.33, 0.02], [s * 0.2, 0.32, 0.03]], t => 0.062 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.12)), 0.012, { c: { y: [c, lighten(c, 0.25)] } }, 8);
  },
  seed: (g, c = '#C98F5E') => { g.ball(1, { at: [0, 0.13, 0], s: [0.1, 0.14, 0.085], c: { y: [shade(c, 0.2), lighten(c, 0.15)] } }, 16); g.ball(1, { at: [-0.03, 0.18, 0.066], s: [0.022, 0.04, 0.014], c: lighten(c, 0.6) }, 8); },
  letter: (g, c = '#FFFBEE') => {
    g.box(0.5, 0.34, 0.03, { at: [0, 0.2, 0], c }, 0.012);
    g.extrude([[-0.245, 0.165], [0.245, 0.165], [0, -0.03]], 0.014, { at: [0, 0.2, 0.02], c: '#FFE3B0' }, 0.004);
    g.heart(0.1, 0.03, { at: [0, 0.2, 0.034], c: '#F0606A' });
    for (const s of [-1, 1]) g.box(0.2, 0.012, 0.008, { at: [s * 0.1, 0.09, 0.018], c: '#E6D7B8' }, 0);
  },
  paper_boat: (g, c = '#FFFFFF') => {
    g.extrude([[-0.36, 0.2], [0.36, 0.2], [0.23, 0], [-0.23, 0]], 0.16, { c: { y: [shade(c, 0.12), c] } }, 0.02);
    g.extrude([[-0.17, 0.18], [0.17, 0.18], [0, 0.48]], 0.05, { c: { y: ['#FFD3DC', '#FFEFF2'] } }, 0.012);
    g.box(0.66, 0.03, 0.17, { at: [0, 0.16, 0], c: '#F58FA8' }, 0.008);
  },
  ladder: (g, c = '#D9A066') => {
    for (const s of [-1, 1]) g.box(0.05, 1.25, 0.045, { at: [s * 0.15, 0.62, -0.1], rot: [-0.16, 0, 0], c }, 0.014);
    for (let i = 0; i < 6; i++) g.box(0.3, 0.04, 0.04, { at: [0, 0.13 + i * 0.2, -0.02 - i * 0.0325], c: lighten(c, 0.2) }, 0.012);
  },
  // (Castor stands inside these, on x and z of the castle: the front wall covers his feet)
  castle_row: g => castle(g, 1),
  castle_walls: g => castle(g, 3),
  castle: g => castle(g, 5, { towers: true }),
  castle_door: g => castle(g, 5, { towers: true, door: true }),
  brick: (g, c = '#F2A07E') => { g.box(0.3, 0.17, 0.17, { at: [0, 0.085, 0], c: { y: [shade(c, 0.1), lighten(c, 0.12)] } }, 0.024); },
  star_box: (g, c = '#C98F5E') => {
    g.box(0.62, 0.05, 0.4, { at: [0, 0.025, 0], c: shade(c, 0.2) }, 0.01);
    for (const [w, d, x, z] of [[0.62, 0.045, 0, 0.18], [0.62, 0.045, 0, -0.18], [0.045, 0.36, 0.29, 0], [0.045, 0.36, -0.29, 0]] as const) for (let i = 0; i < 2; i++) g.box(w, 0.13, d, { at: [x, 0.1 + i * 0.145, z], c: i ? lighten(c, 0.12) : c }, 0.014);
    // "100": ten jars of ten
    g.box(0.36, 0.17, 0.02, { at: [0, 0.17, 0.205], c: '#FFF8E8' }, 0.01);
    g.capsule(0.014, 0.075, { at: [-0.1, 0.17, 0.218], c: '#8E6BC4' }, 6);
    for (const x of [-0.005, 0.1]) g.hoop(0.036, 0.013, { at: [x, 0.17, 0.218], s: [0.92, 1.3, 1], c: '#8E6BC4' }, 18, 6);
    const R = rng(9);
    for (let i = 0; i < 11; i++) g.star(0.075 + R() * 0.03, 0.035, { at: [-0.22 + (i % 5) * 0.11 + (R() - 0.5) * 0.04, 0.32 + (i % 3) * 0.035, -0.09 + (i % 4) * 0.07], rot: [-0.7 + R() * 0.8, (R() - 0.5) * 0.9, R() * 1.2], c: i % 4 ? '#FFD95E' : '#FFF0A8', glow: 0.75 });
  },
  mirror: (g, c = '#E9B94E') => {
    g.ball(1, { at: [0, 0.03, 0], s: [0.2, 0.05, 0.13], c: shade(c, 0.12) }, 16);
    g.taper([[0, 0.04, 0], [0.01, 0.16, 0], [0, 0.27, 0]], t => 0.036 - t * 0.012, { c }, 8, 8);
    g.ball(1, { at: [0, 0.58, 0], s: [0.31, 0.35, 0.035], c }, 26);
    g.ball(1, { at: [0, 0.58, 0.02], s: [0.262, 0.3, 0.026], c: { y: ['#9FDDF2', '#EFFCFF'] }, glow: 0.45 }, 26);
    for (const [x, y, w] of [[-0.06, 0.64, 0.13], [0.03, 0.58, 0.07]] as const) g.capsule(0.014, w, { at: [x, y, 0.05], rot: [0, 0, -0.75], c: '#FFFFFF', glow: 0.5 }, 6);
    g.star(0.07, 0.03, { at: [0, 0.95, 0.01], c: '#FFE27A', glow: 0.4 });
  },
  map: (g, c = '#FFF1CC') => {
    // an open sheet leaning back a little, with an island, a dotted way and an X
    const O: V3 = [-0.2, 0, 0], M = (x: number, y: number, z = 0.02): V3 => [x, 0.31 + y * Math.cos(0.2) - z * Math.sin(0.2) * -1, -y * Math.sin(0.2) + z];
    g.box(0.74, 0.54, 0.022, { at: [0, 0.31, 0], rot: O, c: { y: [shade(c, 0.12), c] } }, 0.008);
    for (const s of [-1, 1]) g.cyl(0.03, 0.03, 0.56, { at: [s * 0.37, 0.31, 0], rot: O, c: shade(c, 0.18) }, 10);
    for (const [x, y, w, h] of [[-0.06, 0.03, 0.17, 0.12], [0.06, 0.0, 0.13, 0.1], [-0.14, -0.04, 0.09, 0.07]] as const) g.ball(1, { at: M(x, y, 0.012), rot: O, s: [w, h, 0.01], c: '#9ADB8A' }, 16);
    for (let i = 0; i < 6; i++) g.ball(0.014, { at: M(-0.17 + i * 0.055, -0.05 + Math.sin(i * 1.1) * 0.035, 0.026), c: '#E8806A' }, 6);
    for (const r of [0.8, -0.8]) g.capsule(0.013, 0.07, { at: M(0.18, 0.06, 0.028), rot: [-0.2, 0, r], c: '#D8456A' }, 6);
    g.star(0.05, 0.014, { at: M(-0.26, 0.18, 0.02), rot: O, c: '#8FB8EE' });
  },
  compass: (g, c = '#E9B94E') => {
    g.cyl(0.27, 0.29, 0.1, { at: [0, 0.3, 0], rot: [1.25, 0, 0], c }, 28);
    g.cyl(0.225, 0.225, 0.03, { at: [0, 0.317, 0.052], rot: [1.25, 0, 0], c: '#FFFBEE' }, 28);
    for (const [s, k] of [[1, '#F0606A'], [-1, '#6FA8E0']] as const) g.extrude([[-0.035, 0], [0.035, 0], [0, 0.17 * s]], 0.014, { at: [0, 0.322, 0.072], rot: [-0.32, 0, -0.55], c: k }, 0.004);
    g.ball(0.026, { at: [0, 0.322, 0.082], c: '#8A5A3C' }, 8);
    g.hoop(0.055, 0.016, { at: [0, 0.6, -0.08], c: shade(c, 0.1) }, 16, 6);
  },
  seaweed: (g, c = '#4FBF8F') => {
    for (const [x, h, k, w] of [[-0.12, 0.62, 0, 1], [0.03, 0.9, 0.12, -1], [0.16, 0.5, 0.22, 1]] as const) {
      const pts: V3[] = [];
      for (let i = 0; i <= 7; i++) { const t = i / 7; pts.push([x + Math.sin(t * 5.2) * 0.06 * w, t * h, Math.cos(t * 4) * 0.02]); }
      g.blade(pts, t => 0.055 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.16)), 0.014, { c: { y: [shade(c, 0.16), lighten(c, k + 0.12)] } }, 18);
    }
  },
};

/** A castle of big bricks seen from the front, open in the middle: whoever built it is still inside. */
function castle(g: Geo, rows: number, o: { towers?: boolean; door?: boolean } = {}): void {
  const W = 1.26, H = 0.15, N = 6, bw = W / N, Z = 0.3, tones = ['#F2A07E', '#FBD9B0', '#EC8C8C', '#F9BE94'];
  const R = rng(5);
  for (let r = 0; r < rows; r++) {
    const y = H * (r + 0.5), half = r % 2;
    for (let i = 0; i < N + half; i++) {
      const x0 = -W / 2 + (i - half / 2) * bw, a = Math.max(-W / 2, x0), b = Math.min(W / 2, x0 + bw), x = (a + b) / 2;
      if (o.door && r < 2 && Math.abs(x) < bw * 0.8) continue;
      g.box(b - a - 0.012, H - 0.012, 0.13, { at: [x, y, Z], c: tones[Math.floor(R() * 4)] }, 0.02);
    }
    for (const s of [-1, 1]) g.box(0.13, H - 0.012, 2 * Z - 0.12, { at: [s * (W / 2 - 0.065), y, 0], c: tones[(r + (s > 0 ? 1 : 0)) % 4] }, 0.02);
    g.box(W - 0.04, H - 0.012, 0.12, { at: [0, y, -Z], c: shade(tones[(r + 2) % 4], 0.08) }, 0.02);
  }
  if (o.door) {
    // the smallest door in the world
    const w = bw * 0.62, h = H * 1.72, s = new THREE.Shape();
    s.moveTo(-w, 0); s.lineTo(-w, h * 0.55); s.absarc(0, h * 0.55, w, Math.PI, 0, true); s.lineTo(w, 0); s.closePath();
    g.box(bw * 2.4, 2 * H - 0.012, 0.09, { at: [0, H, Z - 0.02], c: tones[1] }, 0.02);
    g.extrude(s, 0.02, { at: [0, 0, Z + 0.03], s: [1.24, 1.12, 1], c: '#FFF6E4' }, 0.006, 12);
    g.extrude(s, 0.02, { at: [0, 0, Z + 0.046], c: { y: ['#6B4A6E', '#4A3560'] } }, 0, 12);
  }
  if (!o.towers) return;
  const top = rows * H;
  for (let i = 0; i < 4; i++) g.box(0.15, 0.11, 0.13, { at: [-0.36 + i * 0.24, top + 0.05, Z], c: tones[i % 2 ? 3 : 1] }, 0.02);
  // the windows: very pretty and very, very small
  for (const [x, y] of [[-0.24, 0.5], [0.24, 0.5]] as const) { g.cyl(0.062, 0.062, 0.03, { at: [x, y, Z + 0.07], rot: [Math.PI / 2, 0, 0], c: '#FFF6E4' }, 18); g.cyl(0.04, 0.04, 0.034, { at: [x, y, Z + 0.073], rot: [Math.PI / 2, 0, 0], c: '#5A4590' }, 16); }
  for (const s of [-1, 1]) {
    const x = s * 0.68, h = top + 0.34, roof = s < 0 ? '#7FA8F0' : '#8E7BE0';
    g.cyl(0.185, 0.2, h, { at: [x, h / 2, Z - 0.06], c: { y: [shade(tones[0], 0.06), tones[3]] } }, 22);
    for (const y of [H * 1.6, H * 3.4]) for (const a of [-0.5, 0.35]) g.box(0.1, 0.05, 0.02, { at: [x + Math.sin(a) * 0.19, y + (a > 0 ? 0.07 : 0), Z - 0.06 + Math.cos(a) * 0.19], rot: [0, a, 0], c: tones[2] }, 0.008);
    g.cyl(0.225, 0.2, 0.07, { at: [x, h + 0.02, Z - 0.06], c: '#FFF6E4' }, 22);
    g.cone(0.25, 0.42, { at: [x, h + 0.26, Z - 0.06], c: { y: [shade(roof, 0.12), lighten(roof, 0.16)] } }, 22);
    g.cyl(0.012, 0.012, 0.2, { at: [x, h + 0.55, Z - 0.06], c: '#C98F5E' }, 6);
    g.extrude([[0, 0.05], [0, -0.05], [0.15, 0]], 0.014, { at: [x + 0.008, h + 0.59, Z - 0.06], c: s < 0 ? '#F0606A' : '#FFD25E' }, 0.004);
    g.cyl(0.058, 0.058, 0.03, { at: [x, top + 0.08, Z + 0.125], rot: [Math.PI / 2, 0, 0], c: '#FFF6E4' }, 18); g.cyl(0.036, 0.036, 0.034, { at: [x, top + 0.08, Z + 0.13], rot: [Math.PI / 2, 0, 0], c: '#5A4590' }, 16);
  }
}

export function buildPaperProp(id: string, color?: string): THREE.Group {
  const g = new Geo();
  PAPER_PROPS[id]?.(g, color);
  const out = new THREE.Group();
  const m = new THREE.Mesh(g.build(), id === 'cloud' ? MAT.plush : TOY);
  m.castShadow = true;
  out.add(m);
  return out;
}

export const paperPropIds = (): string[] => Object.keys(PAPER_PROPS);

// ───────────────────────────── characters with a face ─────────────────────────────

interface CutoutDef {
  /** Where the face goes and how big it is (1 = eyes 0.26 apart). */
  face: V3; fs: number;
  /** Height, for bubbles and taps. */
  h: number;
  /** Hovers instead of standing. */
  float?: number;
  build(g: Geo, c: string): void;
  mat?: THREE.Material;
}

/** A seed's round body, `y` above the ground, with its first two little leaves or without. */
function seedBody(g: Geo, c: string, y: number, leaves = true): void {
  g.turned([[0, y + 0.02], [0.15, y + 0.05], [0.255, y + 0.2], [0.27, y + 0.34], [0.22, y + 0.5], [0.1, y + 0.63], [0, y + 0.66]], { s: [1, 1, 0.9], c: { y: [shade(c, 0.18), lighten(c, 0.2)] } }, 24, 4);
  if (!leaves) return;
  g.taper([[0, y + 0.63, 0], [0.01, y + 0.7, 0], [0.03, y + 0.76, 0]], () => 0.018, { c: '#6FBF6A' }, 6, 6);
  for (const s of [-1, 1]) g.blade([[0.02, y + 0.74, 0], [0.02 + s * 0.07, y + 0.81, 0.01], [0.02 + s * 0.17, y + 0.81, 0.02]], t => 0.05 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.12)), 0.01, { c: '#8FDB82' }, 8);
}
/** A tall stem out of its little hill, with two leaves for hands. */
function stem(g: Geo, h: number): void {
  g.ball(1, { at: [0, 0.03, 0], s: [0.4, 0.12, 0.28], c: { y: ['#A87850', '#CFA070'] } }, 18);
  g.taper([[0, 0.06, 0], [0.05, h * 0.35, 0], [-0.03, h * 0.7, 0], [0, h, 0]], () => 0.045, { c: { y: ['#5FB267', '#8FDB82'] } }, 18, 9);
  for (const [s, y] of [[1, 0.42], [-1, 0.56]] as const) g.blade([[s * 0.03, h * y, 0], [s * 0.2, h * y + 0.12, 0.04], [s * 0.38, h * y + 0.1, 0.06]], t => 0.1 * Math.sin(Math.PI * Math.min(1, t * 0.84 + 0.14)), 0.016, { c: { y: ['#6FBF6A', '#A8E68E'] } }, 10, [0, 0.4, 1]);
}

/** The island's own little guide is only in stories as herself: a star with a curl on top. */
type AnyCutout = CutoutId | 'lumi';

const starBody = (g: Geo, c: string): void => {
  g.extrude(starShape(0.47, 5, 0.6, 0.24), 0.2, { at: [0, 0.5, 0], c: { y: [shade(c, 0.1), lighten(c, 0.22)] }, glow: 0.35 }, 0.07, 8);
  g.ball(1, { at: [-0.13, 0.68, 0.1], s: [0.06, 0.035, 0.012], rot: [0, 0, 0.5], c: '#FFFFFF' }, 8);
};

const CUTOUTS: Record<AnyCutout, CutoutDef> = {
  star: { face: [0, 0.47, 0.125], fs: 1, h: 1, float: 0.05, build: starBody },
  lumi: {
    face: [0, 0.47, 0.125], fs: 1, h: 1.02, float: 0.05, build: (g, c) => {
      starBody(g, c);
      g.taper([[0, 0.94, 0], [-0.02, 1.0, 0], [0.03, 1.05, 0], [0.07, 1.02, 0]], t => 0.022 * (1 - t * 0.4), { c: shade(c, 0.14) }, 10, 6);
    },
  },
  cloud: {
    face: [0, 0.4, 0.3], fs: 1.05, h: 0.8, float: 0.1, mat: MAT.plush, build: (g, c) => {
      for (const [x, y, z, r] of [[0, 0.4, 0, 0.32], [-0.34, 0.3, 0, 0.22], [0.35, 0.31, 0, 0.23], [0.16, 0.58, -0.04, 0.22], [-0.16, 0.56, -0.02, 0.21], [-0.14, 0.24, 0.05, 0.2], [0.15, 0.24, 0.05, 0.2]] as const) g.ball(r, { at: [x, y, z], c: { y: [mix(c, '#9FB8E8', 0.32), c] } }, 16);
    },
  },
  moon: {
    face: [0, 0.48, 0.2], fs: 1.05, h: 0.95, float: 0.06, build: (g, c) => {
      g.ball(1, { at: [0, 0.48, 0], s: [0.45, 0.45, 0.2], c: { y: [shade(c, 0.1), lighten(c, 0.25)] }, glow: 0.4 }, 26);
      for (const [x, y, r] of [[-0.27, 0.68, 0.06], [0.28, 0.3, 0.05], [0.22, 0.74, 0.035], [-0.3, 0.3, 0.035]] as const) g.ball(1, { at: [x, y, 0.2 * Math.sqrt(Math.max(0, 1 - ((x * x + (y - 0.48) ** 2) / 0.2025)))], s: [r, r, 0.014], c: shade(c, 0.16) }, 10);
    },
  },
  sun: {
    face: [0, 0.5, 0.195], fs: 1, h: 1, float: 0.04, build: (g, c) => {
      for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + 0.1; g.extrude([[-0.1, 0], [0.1, 0], [0, 0.2]], 0.08, { at: [Math.cos(a) * 0.33, 0.5 + Math.sin(a) * 0.33, -0.02], rot: [0, 0, a - Math.PI / 2], c: i % 2 ? '#FFB24E' : '#FFC45A', glow: 0.3 }, 0.024); }
      g.ball(1, { at: [0, 0.5, 0], s: [0.36, 0.36, 0.19], c: { y: [shade(c, 0.06), lighten(c, 0.24)] }, glow: 0.4 }, 24);
    },
  },
  drop: {
    face: [0, 0.33, 0.27], fs: 0.9, h: 0.86, build: (g, c) => {
      g.turned([[0, 0.02], [0.16, 0.05], [0.28, 0.2], [0.29, 0.34], [0.22, 0.5], [0.12, 0.66], [0.045, 0.78], [0, 0.86]], { s: [1, 1, 0.9], c: { y: [shade(c, 0.12), lighten(c, 0.35)] } }, 26, 4);
      g.ball(1, { at: [-0.13, 0.48, 0.17], s: [0.035, 0.07, 0.02], rot: [0, 0, 0.3], c: '#FFFFFF' }, 8);
    },
  },
  seed: { face: [0, 0.34, 0.24], fs: 0.86, h: 0.8, build: (g, c) => seedBody(g, c, 0) },
  seed_root: {
    face: [0, 0.68, 0.24], fs: 0.86, h: 1.14, build: (g, c) => {
      seedBody(g, c, 0.34);
      // the root: a foot that tickles
      g.taper([[0, 0.38, 0], [0.03, 0.26, 0.02], [-0.05, 0.14, 0.03], [0.05, 0.05, 0.05], [0.18, 0.04, 0.07]], t => 0.046 * (1 - t * 0.55), { c: { y: ['#FFF3D6', '#F0D9A8'] } }, 16, 8);
      for (const s of [-1, 1]) g.taper([[0, 0.28, 0.01], [s * 0.09, 0.2, 0.03], [s * 0.16, 0.19, 0.04]], t => 0.02 * (1 - t * 0.6), { c: '#FBE9C2' }, 8, 6);
    },
  },
  seedling: {
    face: [0, 0.4, 0.24], fs: 0.86, h: 1.2, build: (g, c) => {
      g.ball(1, { at: [0, 0.03, 0], s: [0.46, 0.13, 0.32], c: { y: ['#A87850', '#CFA070'] } }, 20);
      seedBody(g, c, 0.06, false);
      g.taper([[0, 0.7, 0], [0.01, 0.84, 0], [0, 0.96, 0]], () => 0.026, { c: '#6FBF6A' }, 8, 7);
      // a hand that says hello, and the other one still small
      g.blade([[0, 0.92, 0], [0.16, 1.02, 0.03], [0.3, 1.2, 0.05]], t => 0.115 * Math.sin(Math.PI * Math.min(1, t * 0.84 + 0.14)), 0.016, { c: { y: ['#7FD07A', '#B5EE9C'] } }, 12, [0, 0, 1]);
      g.blade([[0, 0.92, 0], [-0.1, 0.97, 0.03], [-0.2, 0.96, 0.05]], t => 0.07 * Math.sin(Math.PI * Math.min(1, t * 0.84 + 0.14)), 0.014, { c: '#8FDB82' }, 10, [0, 0, 1]);
    },
  },
  bud: {
    face: [0, 1.3, 0.2], fs: 0.8, h: 1.72, build: g => {
      stem(g, 1.12);
      g.turned([[0, 1.04], [0.14, 1.08], [0.225, 1.22], [0.22, 1.38], [0.13, 1.56], [0.04, 1.68], [0, 1.7]], { s: [1, 1, 0.92], c: { y: ['#7FD07A', '#C6F0A0'] } }, 22, 4);
      for (let i = 0; i < 5; i++) { const a = -1.2 + i * 0.6; g.taper([[Math.sin(a) * 0.05, 1.54, Math.cos(a) * 0.05], [Math.sin(a) * 0.06, 1.66, Math.cos(a) * 0.06], [Math.sin(a) * 0.02, 1.76, Math.cos(a) * 0.03]], t => 0.036 * (1 - t * 0.7), { c: '#FFD25E' }, 6, 6); }
      for (const s of [-1, 1]) g.blade([[s * 0.03, 1.06, 0.03], [s * 0.18, 1.12, 0.08], [s * 0.25, 1.28, 0.1]], t => 0.06 * Math.sin(Math.PI * Math.min(1, t * 0.84 + 0.14)), 0.012, { c: '#6FBF6A' }, 8, [0, 0, 1]);
    },
  },
  sunflower: {
    face: [0, 1.3, 0.13], fs: 1, h: 1.86, build: (g, c) => {
      stem(g, 1.05);
      for (let k = 0; k < 2; k++) for (let i = 0; i < 14; i++) {
        const a = ((i + k * 0.5) / 14) * TAU, X = Math.cos(a), Y = Math.sin(a), r = k ? 0.5 : 0.56;
        g.blade([[X * 0.2, 1.3 + Y * 0.2, 0.02 + k * 0.02], [X * r * 0.72, 1.3 + Y * r * 0.72, 0.045 + k * 0.03], [X * r, 1.3 + Y * r, 0.01 + k * 0.03]], t => 0.088 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.2)), 0.014, { c: k ? lighten(c, 0.12) : shade(c, 0.06), glow: 0.12 }, 7, [0, 0, 1]);
      }
      g.ball(1, { at: [0, 1.3, 0.05], s: [0.29, 0.29, 0.085], c: { y: ['#C98A52', '#E2AE74'] } }, 26);
      for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; g.ball(0.018, { at: [Math.cos(a) * 0.252, 1.3 + Math.sin(a) * 0.252, 0.095], c: '#A8693A' }, 6); }
    },
  },
  leaf: {
    face: [0, 0.42, 0.07], fs: 0.86, h: 0.96, build: (g, c) => {
      const s = new THREE.Shape(); s.moveTo(0, 0.04); s.bezierCurveTo(-0.44, 0.2, -0.42, 0.66, 0, 0.98); s.bezierCurveTo(0.42, 0.66, 0.44, 0.2, 0, 0.04);
      g.extrude(s, 0.12, { c: { y: [shade(c, 0.14), lighten(c, 0.2)] } }, 0.04, 10);
      g.taper([[0, 0.72, 0.062], [0, 0.94, 0.05]], () => 0.012, { c: lighten(c, 0.45) }, 4, 5);
      g.taper([[0, 0.08, 0], [0.02, 0, 0], [0.06, -0.02, 0.01]], () => 0.022, { c: shade(c, 0.25) }, 6, 6);
    },
  },
  snowflake: {
    face: [0, 0.5, 0.155], fs: 0.86, h: 1, float: 0.05, build: (g, c) => {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + Math.PI / 6, X = Math.cos(a), Y = Math.sin(a);
        g.capsule(0.05, 0.24, { at: [X * 0.34, 0.5 + Y * 0.34, 0], rot: [0, 0, a - Math.PI / 2], c }, 8);
        for (const s of [-1, 1]) g.capsule(0.03, 0.09, { at: [X * 0.38 + Math.cos(a + s * 0.95) * 0.07, 0.5 + Y * 0.38 + Math.sin(a + s * 0.95) * 0.07, 0], rot: [0, 0, a + s * 0.95 - Math.PI / 2], c: lighten(c, 0.3) }, 6);
        g.ball(0.055, { at: [X * 0.48, 0.5 + Y * 0.48, 0], c: '#FFFFFF' }, 8);
      }
      g.ball(1, { at: [0, 0.5, 0], s: [0.26, 0.26, 0.15], c: { y: [shade(c, 0.06), '#FFFFFF'] } }, 20);
    },
  },
  lighthouse: {
    face: [0, 0.5, 0.2], fs: 0.84, h: 1.34, build: (g, c) => {
      g.ball(1, { at: [0, 0.03, 0], s: [0.38, 0.09, 0.3], c: { y: ['#8FCB7E', '#B9E89C'] } }, 18);
      g.cyl(0.18, 0.26, 0.86, { at: [0, 0.48, 0], c: '#FFFDF6' }, 24);
      g.cyl(0.187, 0.2, 0.13, { at: [0, 0.83, 0], c }, 24); g.cyl(0.243, 0.262, 0.16, { at: [0, 0.16, 0], c }, 24);
      g.cyl(0.24, 0.24, 0.05, { at: [0, 0.93, 0], c: shade(c, 0.15) }, 20);
      g.cyl(0.13, 0.13, 0.17, { at: [0, 1.04, 0], c: '#FFF3B0', glow: 1 }, 16);
      g.cone(0.2, 0.18, { at: [0, 1.21, 0], c }, 20); g.ball(0.04, { at: [0, 1.31, 0], c: '#FFD25E' }, 8);
    },
  },
  boat: {
    face: [0, 0.18, 0.2], fs: 0.82, h: 1, build: (g, c) => {
      g.extrude([[-0.48, 0.34], [0.48, 0.34], [0.33, 0.02], [-0.33, 0.02]], 0.34, { c: { y: [shade(c, 0.16), lighten(c, 0.12)] } }, 0.07);
      g.box(0.98, 0.06, 0.38, { at: [0, 0.35, 0], c: '#FFF6E4' }, 0.024);
      g.cyl(0.022, 0.026, 0.66, { at: [0, 0.68, 0], c: '#C98F5E' }, 8);
      g.extrude([[0.03, 0.44], [0.4, 0.46], [0.03, 0.98]], 0.03, { c: { y: ['#FFFFFF', '#FFF6E4'] } }, 0.01);
      g.extrude([[-0.03, 0.5], [-0.27, 0.51], [-0.03, 0.86]], 0.03, { c: '#FFE27A' }, 0.01);
      g.extrude([[0, 1.0], [0, 0.9], [-0.14, 0.95]], 0.014, { c: '#F0606A' }, 0.004);
    },
  },
  whale: {
    face: [0.13, 0.34, 0.335], fs: 0.95, h: 0.8, build: (g, c) => {
      g.ball(1, { at: [0.02, 0.34, 0], s: [0.52, 0.34, 0.33], c: { y: [lighten(c, 0.55), c], pow: 1.6 } }, 26);
      g.taper([[-0.36, 0.38, 0], [-0.58, 0.46, 0], [-0.7, 0.62, 0]], t => 0.17 * (1 - t * 0.72), { c }, 10, 10);
      for (const s of [-1, 1]) g.blade([[-0.69, 0.6, 0], [-0.76, 0.72, s * 0.08], [-0.8, 0.8, s * 0.2]], t => 0.075 * (1 - t * 0.5), 0.02, { c: shade(c, 0.08) }, 6, [1, 0, 0]);
      g.blade([[0.0, 0.2, 0.3], [-0.06, 0.1, 0.4], [-0.16, 0.05, 0.44]], t => 0.075 * (1 - t * 0.5), 0.02, { c: shade(c, 0.1) }, 6);
      for (const [x, y, r] of [[0.02, 0.76, 0.045], [-0.07, 0.85, 0.05], [0.1, 0.86, 0.05], [0.02, 0.9, 0.035]] as const) g.ball(r, { at: [x, y, 0], c: '#D8F6FF' }, 8);
    },
  },
  octopus: {
    face: [0, 0.5, 0.29], fs: 1.05, h: 0.92, build: (g, c) => {
      g.ball(1, { at: [0, 0.56, 0], s: [0.34, 0.34, 0.31], c: { y: [shade(c, 0.06), lighten(c, 0.24)] } }, 24);
      for (let i = 0; i < 7; i++) { const a = lerp(-1.35, 1.35, i / 6), X = Math.sin(a), Z = Math.cos(a) * 0.75; g.taper([[X * 0.18, 0.34, Z * 0.16], [X * 0.28, 0.13, Z * 0.26], [X * 0.42, 0.06, Z * 0.36], [X * 0.5, 0.13, Z * 0.4]], t => 0.075 * (1 - t * 0.55), { c: { y: [lighten(c, 0.3), c] } }, 10, 7); }
      for (const [x, y] of [[-0.17, 0.76], [0.15, 0.8], [0.02, 0.86]] as const) g.ball(1, { at: [x, y, 0.2], s: [0.04, 0.04, 0.02], c: lighten(c, 0.5) }, 8);
    },
  },
  book: {
    face: [0.02, 0.44, 0.13], fs: 0.95, h: 0.92, build: (g, c) => {
      g.box(0.58, 0.8, 0.13, { at: [0.03, 0.45, 0], c: '#FFF8E8' }, 0.02);
      for (const s of [-1, 1]) g.box(0.66, 0.88, 0.045, { at: [0.01, 0.45, s * 0.085], c: { y: [shade(c, 0.12), lighten(c, 0.08)] } }, 0.02);
      g.box(0.06, 0.88, 0.21, { at: [-0.32, 0.45, 0], c: shade(c, 0.16) }, 0.026);
      g.box(0.07, 0.24, 0.02, { at: [0.2, 0.04, 0.0], c: '#FFD25E' }, 0.004);
      for (const [x, y] of [[-0.2, 0.8], [0.26, 0.8], [-0.2, 0.1], [0.26, 0.1]] as const) g.star(0.05, 0.02, { at: [x, y, 0.112], c: '#FFE27A' });
    },
  },
  island: {
    face: [0, 0.23, 0.365], fs: 0.84, h: 1.05, build: (g, c) => {
      g.ball(1, { at: [0, 0.1, 0], s: [0.6, 0.16, 0.42], c: { y: ['#E9C98C', '#FBE8BC'] } }, 24);
      g.ball(1, { at: [0, 0.2, 0], s: [0.42, 0.26, 0.34], c: { y: [shade(c, 0.08), lighten(c, 0.18)] } }, 24);
      g.taper([[0.1, 0.4, -0.05], [0.14, 0.62, -0.05], [0.07, 0.86, -0.05]], t => 0.04 - t * 0.012, { c: '#C99A6A' }, 10, 7);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.blade([[0.07, 0.86, -0.05], [0.07 + Math.cos(a) * 0.16, 0.93, -0.05 + Math.sin(a) * 0.14], [0.07 + Math.cos(a) * 0.31, 0.8, -0.05 + Math.sin(a) * 0.27]], t => 0.06 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.18)), 0.012, { c: i % 2 ? '#6FC97C' : '#8FDB82' }, 8); }
      g.box(0.13, 0.12, 0.1, { at: [-0.2, 0.44, 0.02], c: '#FFF6E4' }, 0.01); g.cone(0.12, 0.1, { at: [-0.2, 0.55, 0.02], rot: [0, Math.PI / 4, 0], c: '#F08F7A' }, 4);
    },
  },
  kite: {
    face: [0, 0.62, 0.04], fs: 0.86, h: 1.1, float: 0.12, build: (g, c) => {
      g.extrude([[0, 0.22], [0.34, 0.68], [0, 1.08], [-0.34, 0.68]], 0.05, { c: { y: [shade(c, 0.08), lighten(c, 0.2)] } }, 0.016);
      g.extrude([[0, 0.7], [0.3, 0.7], [0, 1.03]], 0.02, { at: [0, 0, 0.022], c: lighten(c, 0.45) }, 0.004);
      g.tube([[0, 0.22, 0], [0.09, 0.1, 0], [-0.05, 0.0, 0], [0.05, -0.1, 0]], 0.01, { c: '#FFFFFF' }, 14, 5);
      for (const [x, y, k] of [[0.08, 0.1, '#FFE27A'], [-0.045, 0.0, '#8FC8F5']] as const) for (const s of [-1, 1]) g.extrude([[0, 0], [s * 0.08, 0.045], [s * 0.08, -0.045]], 0.012, { at: [x, y, 0], c: k }, 0.003);
    },
  },
  lamp: {
    face: [0, 0.42, 0.215], fs: 0.82, h: 0.96, build: (g, c) => {
      g.cyl(0.24, 0.27, 0.08, { at: [0, 0.06, 0], c }, 22);
      g.turned([[0.2, 0.1], [0.235, 0.24], [0.225, 0.48], [0.18, 0.66]], { c: { y: ['#FFE9A0', '#FFF8DC'] }, glow: 1 }, 24, 4);
      g.cyl(0.12, 0.22, 0.1, { at: [0, 0.7, 0], c }, 22); g.ball(0.06, { at: [0, 0.77, 0], c: shade(c, 0.1) }, 10);
      g.hoop(0.12, 0.016, { at: [0, 0.8, 0], c: shade(c, 0.2) }, 18, 6, Math.PI);
    },
  },
};

export const cutoutIds = (): AnyCutout[] => Object.keys(CUTOUTS) as AnyCutout[];

/** Eyes, cheeks and a mouth for every mood; only one mood shows at a time. */
function buildFaces(): Record<MoodId | 'blink', THREE.BufferGeometry> {
  const EX = 0.13;
  const cheeks = (g: Geo): void => { for (const s of [-1, 1]) g.ball(1, { at: [s * 0.215, -0.075, -0.012], s: [0.048, 0.03, 0.012], c: '#FF9DB2' }, 10); };
  const eyes = (g: Geo, k = 1): void => { for (const s of [-1, 1]) { g.ball(1, { at: [s * EX, 0.02, 0], s: [0.036 * k, 0.048 * k, 0.016], c: INK }, 14); g.ball(1, { at: [s * EX + 0.012, 0.04, 0.014], s: [0.012 * k, 0.014 * k, 0.005], c: '#FFFFFF' }, 8); } };
  const arcs = (g: Geo, up: boolean): void => { for (const s of [-1, 1]) g.hoop(0.042, 0.011, { at: [s * EX, up ? 0.0 : 0.035, 0], rot: [0, 0, up ? 0 : Math.PI], c: INK }, 12, 6, Math.PI); };
  const smile = (g: Geo, R = 0.05): void => { g.hoop(R, 0.011, { at: [0, -0.05, 0], rot: [0, 0, Math.PI + 0.25], c: INK }, 12, 6, Math.PI - 0.5); };
  const frown = (g: Geo): void => { g.hoop(0.045, 0.011, { at: [0, -0.115, 0], rot: [0, 0, 0.3], c: INK }, 12, 6, Math.PI - 0.6); };
  const make = (f: (g: Geo) => void): THREE.BufferGeometry => { const g = new Geo(); f(g); cheeks(g); return g.build(); };
  return {
    happy: make(g => { eyes(g); smile(g); }),
    sad: make(g => { eyes(g, 0.94); frown(g); for (const s of [-1, 1]) g.capsule(0.009, 0.05, { at: [s * (EX + 0.004), 0.105, 0], rot: [0, 0, s * 1.15], c: INK }, 6); g.ball(1, { at: [EX + 0.05, -0.045, 0.006], s: [0.018, 0.026, 0.01], c: '#8FD6F5' }, 10); }),
    sleepy: make(g => { arcs(g, false); g.ball(1, { at: [0, -0.075, 0], s: [0.02, 0.018, 0.01], c: '#B5566B' }, 10); }),
    surprise: make(g => { eyes(g, 1.2); g.ball(1, { at: [0, -0.09, 0], s: [0.026, 0.034, 0.012], c: '#B5566B' }, 12); }),
    angry: make(g => { eyes(g, 0.94); frown(g); for (const s of [-1, 1]) g.capsule(0.01, 0.055, { at: [s * (EX - 0.004), 0.1, 0.004], rot: [0, 0, -s * 1.1], c: INK }, 6); }),
    blink: make(g => { arcs(g, true); smile(g, 0.056); }),
  };
}
let FACES: ReturnType<typeof buildFaces> | null = null;

const LOOPS: Partial<Record<ActId, true>> = { dance: true, spin: true, hop: true, cheer: true, wave: true, talk: true, push: true, sleep: true, sad: true };

/** A paper character: a chubby shape with a face that blinks, bobs, hops, droops and falls asleep. */
export class Cutout {
  readonly root = new THREE.Group();
  readonly h: number;
  private body = new THREE.Group();
  private faces: Partial<Record<MoodId | 'blink', THREE.Mesh>> = {};
  private faceG = new THREE.Group();
  private def: CutoutDef;
  private act: ActId = 'idle'; private mood: MoodId = 'happy';
  private poke = 0; private squash = 0; private blinkT = 0; private nextBlink: number;
  private geo: THREE.BufferGeometry;

  constructor(readonly id: AnyCutout, color: string, private seed = 0.3) {
    this.def = CUTOUTS[id];
    this.h = this.def.h;
    const g = new Geo();
    this.def.build(g, color);
    this.geo = g.build();
    const m = new THREE.Mesh(this.geo, this.def.mat ?? TOY);
    m.castShadow = true;
    this.body.add(m, this.faceG);
    FACES ??= buildFaces();
    for (const k of Object.keys(FACES) as (MoodId | 'blink')[]) {
      const f = new THREE.Mesh(FACES[k], MAT.soft);
      f.visible = false;
      this.faces[k] = f;
      this.faceG.add(f);
    }
    this.faceG.position.fromArray(this.def.face);
    this.faceG.scale.setScalar(this.def.fs);
    this.root.add(this.body);
    this.nextBlink = 1 + seed * 3;
    this.play('idle', 'happy');
  }

  play(act: ActId, mood?: MoodId): void {
    this.act = act;
    this.mood = mood ?? (act === 'sad' ? 'sad' : act === 'sleep' ? 'sleepy' : act === 'surprise' ? 'surprise' : 'happy');
    if (act === 'surprise') this.squash = 0.3;
  }

  /** A tap: a little jump with a smile. */
  react(): void { this.poke = 1; }

  update(dt: number, time: number): void {
    const t = time + this.seed * 17, fl = this.def.float ?? 0;
    this.poke = damp(this.poke, 0, 3.4, dt);
    this.squash = damp(this.squash, 0, 5, dt);
    let y = fl + (fl ? Math.sin(t * 1.7) * 0.035 : 0), rz = Math.sin(t * 0.9) * 0.03, ry = Math.sin(t * 0.7) * 0.08, rx = 0, sy = 1 + Math.sin(t * 2.2) * 0.012;
    switch (this.act) {
      case 'hop': case 'cheer': { const u = Math.abs(Math.sin(t * 3.4)); y += u * (this.act === 'cheer' ? 0.24 : 0.17); sy *= 0.93 + u * 0.1; if (this.act === 'cheer') rz += Math.sin(t * 6.8) * 0.12; break; }
      case 'dance': rz += Math.sin(t * 4.2) * 0.2; y += Math.abs(Math.sin(t * 4.2)) * 0.07; break;
      case 'spin': ry += t * 3.6; y += 0.05; break;
      case 'wave': rz += Math.sin(t * 5) * 0.12 * (0.5 + 0.5 * Math.sin(t * 0.8)); break;
      case 'talk': case 'eat': sy *= 1 + Math.sin(t * 9) * 0.03 * (0.5 + 0.5 * Math.sin(t * 1.3)); rz += Math.sin(t * 2.6) * 0.05; break;
      case 'nod': rx += Math.max(0, Math.sin(t * 3)) * 0.2; break;
      case 'push': rz -= 0.2 + Math.sin(t * 4) * 0.05; break;
      case 'think': rz += 0.12 + Math.sin(t * 1.1) * 0.04; break;
      case 'sleep': y -= fl * 0.7; rz += 0.16; ry = 0; sy *= 0.94 + Math.sin(t * 1.4) * 0.035; break;
      case 'sad': y -= fl * 0.5; rx += 0.1; ry *= 0.3; sy *= 0.95; break;
      default: break;
    }
    if (this.poke > 0.02) { y += Math.sin(Math.min(1, 1 - this.poke) * Math.PI) * 0.26; rz += Math.sin(this.poke * 16) * 0.12 * this.poke; }
    sy *= 1 + this.squash;
    this.body.position.y = y;
    this.body.rotation.set(rx, ry, rz);
    this.body.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));
    // the face
    this.nextBlink -= dt;
    if (this.nextBlink < 0) { this.nextBlink = 2.2 + hash01(time) * 2.6; this.blinkT = 0.13; }
    this.blinkT -= dt;
    const show: MoodId | 'blink' = this.poke > 0.25 ? 'blink' : this.mood;
    for (const k of Object.keys(this.faces) as (MoodId | 'blink')[]) this.faces[k]!.visible = k === show;
    this.faceG.scale.set(this.def.fs, this.def.fs * (this.blinkT > 0 && show !== 'sleepy' && show !== 'blink' ? 0.35 : 1), this.def.fs);
  }

  get loops(): boolean { return !!LOOPS[this.act]; }

  dispose(): void { this.geo.dispose(); this.root.parent?.remove(this.root); }
}

/** A rounded card, for labels and thumbnails. */
export const cardShape = (w: number, h: number, r: number): THREE.Shape => roundRect(w, h, r);
