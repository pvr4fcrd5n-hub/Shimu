/**
 * What every piece of paper of the Biblioteca Mágica is cut with: the card itself, its white edges,
 * skies, hills, trees and houses, and how a colour looks at each time of day. The scenes are made of
 * these in ./paper.ts and ./lunaria.ts.
 */
import * as THREE from 'three';
import type { TimeId } from '../../data/stories/types';
import { Geo, rng, type Paint, type V3 } from '../kit/geo';
import { softMaterial } from '../kit/material';
import { TAU, clamp01, hash01, lerp, smoothstep } from '../kit/math';
import { col, lighten, shade, type ColorLike } from '../kit/palette';

/** Printed card: seen from both sides, softly lit by itself so a page reads well in the evening light. */
export const PAPER = softMaterial({ wrap: 0.6, rim: 0.3, selfGlow: 0.34, side: THREE.DoubleSide });
/** The faces and bodies of paper characters. */
export const TOY = softMaterial({ wrap: 0.55, rim: 0.7, selfGlow: 0.16 });

export const INK = '#4A3B5C';
export const WHITE = '#FFFDF6';
/** How far the white of the card shows around a cut. */
export const EDGE = 0.02;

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
  /** The painted page has fine lines (tiles, boards, a rug): it needs a finer mesh. */
  fine?: true;
}

/** Makes a place in the size of the book, at an hour; `seed` changes its hills a little. */
export type SetMaker = (f: PageFormat, time: TimeId, seed: number) => PaperSet;

// ───────────────────────────── cutting ─────────────────────────────

/** Points of a curve y = f(x) from −hw to hw. */
export const curve = (hw: number, f: (x: number) => number, n = 44): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => { const x = lerp(-hw, hw, i / n); return [x, f(x)]; });

/** A standing strip of card whose top follows `f`, on its white edge. */
export function ridge(g: Geo, hw: number, f: (x: number) => number, c: Paint, z = 0, n = 44, edge = EDGE): void {
  const line = (e: number): [number, number][] => {
    const w = hw + e * 0.7;
    return [[-w, 0], ...curve(w, x => Math.max(0.01, f(x * (hw / w)) + e), n), [w, 0]];
  };
  if (edge > 0) g.extrude(line(edge), 0.012, { at: [0, 0, z - 0.009], c: WHITE }, 0);
  g.extrude(line(0), 0.012, { at: [0, 0, z], c }, 0);
}

/** A cut-out shape on its white edge. `grow` = the same shape, a little bigger. */
export function sticker(g: Geo, shape: THREE.Shape, grown: THREE.Shape, at: V3, c: Paint, depth = 0.014, glow = 0): void {
  g.extrude(grown, depth, { at: [at[0], at[1], at[2] - depth * 0.7], c: WHITE }, 0, 22);
  g.extrude(shape, depth, { at, c, glow }, 0, 22);
}

/** Smooth bumps for hills and tree tops: sum of a few sines, from a seed. */
export function bumps(seed: number, amp: number, base: number, freq = 1): (x: number) => number {
  const a = hash01(seed) * TAU, b = hash01(seed + 1.7) * TAU, c = hash01(seed + 3.1) * TAU;
  return x => base + amp * (0.55 * Math.sin(x * 1.9 * freq + a) + 0.3 * Math.sin(x * 3.7 * freq + b) + 0.15 * Math.sin(x * 6.3 * freq + c));
}
/** Scallops, for clouds and tree crowns seen from the side. */
export const scallop = (base: number, r: number, w: number, off = 0): ((x: number) => number) =>
  x => { const u = ((x + off) / w) - Math.floor((x + off) / w) - 0.5; return base + r * Math.sqrt(Math.max(0, 1 - 4 * u * u * 0.92)); };

export function noise2(x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi;
  const h = (i: number, j: number): number => hash01(i * 12.9 + j * 78.2 + 3.3);
  const s = (t: number): number => t * t * (3 - 2 * t);
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), s(u)), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), s(u)), s(v));
}

export const lerpC = (a: ColorLike, b: ColorLike, t: number): THREE.Color => col(a).clone().lerp(col(b), clamp01(t));

// ───────────────────────────── skies ─────────────────────────────

export const SKY: Record<TimeId, [string, string, string]> = {
  day: ['#F2FBFF', '#BFE8FB', '#86CDF4'],
  sunset: ['#FFE6B4', '#FFB79A', '#B49AE2'],
  night: ['#7F86D6', '#4B51A8', '#2B2F77'],
};
export const LIGHT: Record<TimeId, { color: string; k: number }> = {
  day: { color: '#FFF4DE', k: 1 }, sunset: { color: '#FFE1D2', k: 0.96 }, night: { color: '#C9CCFF', k: 0.66 },
};

/** The big card at the back: a sky (or a wall) with an arched top. */
export function backCard(f: PageFormat, colors: [ColorLike, ColorLike, ColorLike], o: { arch?: number; deco?: (g: Geo) => void } = {}): Panel {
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

export function skyDeco(f: PageFormat, time: TimeId, seed: number): (g: Geo) => void {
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
export const at = (c: ColorLike, time: TimeId, k = 1): THREE.Color => {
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

// ───────────────────────────── scenery ─────────────────────────────

/** A little paper tree on a panel. */
export function paperTree(g: Geo, x: number, y: number, h: number, c: ColorLike, trunk: ColorLike, z: number, round: boolean): void {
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
export function paperHouses(g: Geo, f: PageFormat, time: TimeId, seed: number): void {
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

export const panel = (z: number, build: (g: Geo) => void, rock?: number): Panel => { const g = new Geo(); build(g); return { geo: g.build(), z, ...(rock ? { rock } : {}) }; };

/** A smooth path painted on the ground: how close (x, z) is to it, 0 … 1. */
export const onPath = (x: number, z: number, wide = 0.17): number => {
  const px = 0.34 * Math.sin(z * 1.9 + 0.5) - 0.06;
  return 1 - smoothstep(wide * 0.6, wide * 1.35, Math.abs(x - px) + (noise2(x * 6, z * 6) - 0.5) * 0.09);
};

export const circle = (r: number): THREE.Shape => { const s = new THREE.Shape(); s.absarc(0, 0, r, 0, TAU, false); return s; };
export function crescent(r: number, e = 0): THREE.Shape {
  const s = new THREE.Shape();
  const R = r + e, k = 0.52 * r;
  s.absarc(0, 0, R, 0.62, TAU - 0.62, false);
  s.absarc(k, 0, Math.hypot(R * Math.cos(0.62) - k, R * Math.sin(0.62)), -Math.atan2(R * Math.sin(0.62), R * Math.cos(0.62) - k), Math.atan2(R * Math.sin(0.62), R * Math.cos(0.62) - k), true);
  return s;
}

// ───────────────────────────── things and characters ─────────────────────────────

/** How a prop that changes is right now (`PropAt.with`). */
export type PropState = Readonly<Record<string, string | number | boolean>>;
/** Draws a prop: it stands on y = 0, about one character tall. */
export type PropPainter = (g: Geo, c?: string, o?: PropState) => void;
/** A prop made of more than one sheet: glass, a halo of light, parts that move. */
export interface PaperThing {
  /** Each part is its own mesh, in its own material (the plain toy one when not said), moved to `at`. */
  parts: { build: PropPainter; mat?: THREE.Material; at?: V3 }[];
  /** Moves the parts (same order as above); `t` in seconds. */
  move?(parts: THREE.Object3D[], t: number, o: PropState): void;
}

/** A paper character with a face. */
export interface CutoutDef {
  /** Where the face goes and how big it is (1 = eyes 0.26 apart). */
  face: V3; fs: number;
  /** Height, for bubbles and taps. */
  h: number;
  /** Hovers instead of standing. */
  float?: number;
  build(g: Geo, c: string): void;
  mat?: THREE.Material;
}
