/**
 * Species definitions for the critter rig: proportions, face layout and the species-specific
 * parts (ears, tail, muzzle, markings). All original designs in the Shimu toy style:
 * big round head, eyes far apart, blush, two-tone fur.
 *
 * Coordinates: the critter faces +z; +x is the critter's left (the viewer's right).
 */
import * as THREE from 'three';
import type { AnySpeciesId } from '../../core/types';
import { Geo, type Part, type V3 } from '../kit/geo';
import { col, mix, shade, type ColorLike } from '../kit/palette';
import { crystal } from '../kit/gem';
import { ear, lock, long, pointed, radiusAt, round, surface, type EarShape, type Mark } from './sculpt';

export interface Cols { fur: ColorLike; belly: ColorLike; accent: ColorLike; dark: ColorLike; furLo: ColorLike; /** How long this critter's fur is. */ f: number; /** This arm is in a sleeve. */ sleeve?: boolean; /** Something soft hangs over the back. */ caped?: boolean; /** A pet: 0 just hatched, 1 growing, 2 grown. */ stage: number }

/** Helpers to place things on the head (coordinates relative to the head group = neck pivot). */
export interface HeadCtx {
  a: number; b: number; c: number;
  /** Skull centre in head-group space. */
  cy: number; cz: number;
  /** Point on the front of the skull at lateral x and height y (relative to the skull centre), lifted along the normal. */
  P(x: number, y: number, lift?: number): V3;
  /** Like P but on the outermost face surface (skull or muzzle). */
  F(x: number, y: number, lift?: number): V3;
  /** Any point on the skull from a direction (from the centre). */
  D(dx: number, dy: number, dz: number, lift?: number): V3;
  /** Orientation whose +z is the skull normal at (x, y) on the front. */
  Q(x: number, y: number): THREE.Quaternion;
  /** Orientation of the outermost face surface at (x, y). */
  FQ(x: number, y: number): THREE.Quaternion;
  /** Paint a mark on the skull that melts into the fur round it. */
  mark(g: Geo, m: Mark): void;
  /** How long this critter's fur is. */
  fur: number;
  /** It wears a hat: no tuft on top. */
  hat: boolean;
  /** Its whole head is in a hood: no tufts at the cheeks, no mane outside. */
  hood?: boolean;
  /** How far off the skull there is room in a direction, under the hat it wears (Infinity where there is none). */
  room(dx: number, dy: number, dz: number): number;
}

export interface PartPlace { at: V3; rot?: V3 }

export interface SpeciesDef {
  /** Overall scale of the critter. */
  scale: number;
  head: { a: number; b: number; c: number; y: number; z: number };
  face: { eyeX: number; eyeY: number; eyeS: number; blushX: number; blushY: number; noseY: number; mouthY: number };
  /** Soft snout bump in the belly colour: half width, half height, centre height, depth. */
  muzzle?: { w: number; h: number; y: number; d: number; c?: 'belly' | 'fur' | 'mix' };
  nose: 'dot' | 'tri' | 'wide' | 'none';
  /** What is round its eyes: patches of the other colour (absent = its fur). On something dark, closed eyes are drawn light. */
  eyesOn?: 'accent';
  noseColor?: 'dark' | 'pink' | 'accent';
  mouth: 'smile' | 'w' | 'wide' | 'grin' | 'none';
  /** Which colour the limbs use. */
  limbs?: 'fur' | 'accent' | 'belly';
  bellyPatch?: boolean;
  /** Paws of another colour. */
  paws?: 'accent' | 'belly';
  /** Two front teeth: half width and length. */
  buck?: [number, number];
  /** Length of its fur (1 = normal, 0 = smooth skin). */
  fur?: number;
  /** The patch on its tummy: height of its middle, half width, half height. */
  belly?: [number, number, number];
  /** Hat fit: scale, how far up and forward it moves, and how far back it leans (rad). */
  hat: { s: number; dy: number; dz?: number; tilt?: number };
  /** How ears react to motion: flop back (upright ears) or swing sideways (hanging ears). */
  earFlop?: 'back' | 'side';
  /** A smaller, rounder body under the same head and neck clothes (pets): how wide and how tall next to the usual one. */
  body?: { w: number; h: number };
  /** Round domes the face climbs on (a frog's eyes): centre next to the skull's, and radius. */
  domes?: { x: number; y: number; z: number; r: number }[];
  /** A wing on the back, in its own space (root at the origin, spread along ±x): it beats when there is a reason. */
  wing?(side: 1 | -1, g: Geo, c: Cols): PartPlace | null;
  /** Two-tone head: weight (0..1) of the belly colour for a skull direction (unit vector from the centre). */
  skullPaint?(dx: number, dy: number, dz: number, marking?: string): number;
  /** Extra static geometry merged into the head (cheeks, markings, horn, beak…). */
  headExtras?(g: Geo, c: Cols, H: HeadCtx, marking?: string): void;
  /** One ear in ear-local space (base at origin, pointing +y). Returns where it sits on the head. */
  ear?(side: 1 | -1, g: Geo, c: Cols, H: HeadCtx): PartPlace | null;
  /** Tail in tail-local space (base at origin, growing toward -z). Returns its place on the body. */
  tail?(g: Geo, c: Cols, marking?: string): PartPlace | null;
  /** Two-tone body: weight (0..1) of the accent colour at a height of the torso. */
  torsoPaint?(y: number): number;
  /** Extra static geometry merged into the torso (shell, breast…). */
  torsoExtras?(g: Geo, c: Cols, marking?: string): void;
  /** Replace the default arm (wings). Geometry hangs along -y from the shoulder. */
  arm?(side: 1 | -1, g: Geo, c: Cols): void;
  /** Replace the default leg. Geometry hangs along -y from the hip. */
  leg?(side: 1 | -1, g: Geo, c: Cols): void;
  /** Hovering critter (hummingbird): floats at this height, wings blur. */
  hover?: number;
  /** Tail wags when happy. */
  wag?: boolean;
}

/** An ear with its hollow, and a few soft hairs at the bottom of it. */
function hollow(g: Geo, c: Cols, e: EarShape, o: { inner?: ColorLike; tip?: ColorLike; from?: number; hairs?: number } = {}): void {
  const h = Math.max(...e.line.map(p => p[1])), fur = col(c.fur), tip = o.tip ? col(o.tip) : null, out = new THREE.Color();
  ear(g, e, tip ? y => out.copy(fur).lerp(tip, smooth(h * 0.6, h * 0.72, y)) : c.fur, o.inner ?? c.belly, { fuzz: c.f * 0.8, from: o.from });
  if (o.hairs) for (const [x, k] of [[-0.24, 0.8], [-0.1, 1.1], [0.06, 1.2], [0.2, 0.86]] as const) lock(g, [[x * h * 0.7, -0.01, 0.0], [x * h * 0.72, h * 0.2 * k, 0.016], [x * h * 0.9, h * 0.44 * k, 0.012]], h * 0.05, { c: mix(c.belly, '#FFFFFF', 0.5) }, 7);
}

/** Tufts at the cheeks: flat points that grow out of the jaw and hang. */
function cheeks(g: Geo, c: Cols, H: HeadCtx, o: { c?: ColorLike; len?: number; dy?: number; n?: number } = {}): void {
  if (H.hood) return;
  const len = o.len ?? 0.07, n = o.n ?? 3;
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const v = (o.dy ?? -0.2) - i * 0.2, a = H.D(s * 0.95, v, 0.16, -0.05), k = 1 - i * 0.14, t = new Geo();
    lock(t, [[0, 0.012, 0], [s * (0.05 + len * 0.3) * k, 0.004 - i * 0.006, 0], [s * (0.05 + len * 0.72) * k, -len * (0.3 + i * 0.16), 0]], 0.05 * k, { c: o.c ?? { y: [c.furLo, c.fur] }, fuzz: c.f * 0.95 }, 7);
    g.merge(t, { at: a, rot: [0, s * 0.18, 0], s: [1, 1, 0.62] });
  }
}

/** A curl that will not lie down, on top of the head. */
function curl(g: Geo, c: Cols, H: HeadCtx, hair: ColorLike, k = 1): void {
  if (H.hat) return;
  const t = H.D(0, 0.96, 0.26, -0.018), at = (x: number, y: number, z: number): V3 => [t[0] + x * k, t[1] + y * k, t[2] + z * k];
  lock(g, [at(0, 0, 0), at(0.004, 0.05, 0.02), at(0.034, 0.074, 0.056), at(0.074, 0.052, 0.082)], 0.031 * k, { c: hair, fuzz: c.f * 0.6 }, 12);
  lock(g, [at(-0.01, 0, 0.004), at(-0.022, 0.036, 0.024), at(-0.05, 0.04, 0.05)], 0.024 * k, { c: hair, fuzz: c.f * 0.6 }, 8);
}

/** A wing at rest: a soft shoulder and a cushion that hugs the body, with a row of longer feathers at its edge. */
function wing(g: Geo, c: Cols, side: 1 | -1, len: number, w: number, tip?: ColorLike): void {
  const lo = shade(c.fur, 0.13), end = tip ?? shade(c.fur, 0.2);
  for (let i = 3; i >= 0; i--) {
    const k = i / 3, L = len * (1.02 - k * 0.24), wide = c.sleeve ? 0.7 : 1;
    g.blade([[side * 0.004, -len * 0.3, -0.004 - k * 0.03], [side * 0.014, -L * 0.72, -0.008 - k * 0.044], [side * 0.02, -L, -0.014 - k * 0.062]], t => w * 0.56 * wide * Math.sin(Math.PI * (0.3 + t * 0.62)), 0.024, { c: { y: [end, lo] }, fuzz: c.f * 0.35 }, 8, [1, 0, 0]);
  }
  if (c.sleeve) { g.ball(1, { at: [side * 0.004, -len * 0.5, 0], s: [0.026, len * 0.4, 0.04], c: lo }, 14); return; }
  g.ball(1, { at: [side * 0.006, -len * 0.4, 0.004], rot: [0.12, 0, side * 0.08], s: [0.036, len * 0.44, w], c: { y: [lo, c.fur] }, fuzz: c.f }, 18);
  g.ball(1, { at: [0, -0.012, 0], s: [0.042, 0.044, 0.05], c: c.fur, fuzz: c.f }, 14);
}
/** A little beak: an upper half that curves over a shorter lower one. */
function beak(g: Geo, c: Cols, H: HeadCtx, o: { y: number; w: number; h: number; len: number }): void {
  const p = H.P(0, o.y, -0.012), U = 16, V = 12;
  const half = (len: number, w: number, h: number, drop: number): THREE.BufferGeometry => {
    const pos: number[] = [], idx: number[] = [];
    for (let j = 0; j <= V; j++) for (let i = 0; i < U; i++) {
      const t = j / V, a = (i / U) * Math.PI * 2, k = Math.pow(1 - t, 0.62), low = Math.sin(a) < 0 ? 0.42 : 1;
      pos.push(Math.cos(a) * w * k, Math.sin(a) * h * k * low - drop * t * t, t * len);
      if (j < V) { const q = j * U + i, r = j * U + ((i + 1) % U); idx.push(q, r, q + U, r, r + U, q + U); }
    }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.setIndex(idx); b.computeVertexNormals(); return b;
  };
  g.add(half(o.len, o.w, o.h, o.h * 0.5), { at: [0, p[1] + 0.004, p[2]], c: { y: [c.accent, mix(c.accent, '#FFFFFF', 0.36)] } });
  g.add(half(o.len * 0.74, o.w * 0.8, o.h * 0.62, -o.h * 0.1), { at: [0, p[1] - o.h * 0.42, p[2]], c: shade(c.accent, 0.16) });
}
/** A soft feather: a teardrop that stands along +y from its root, turned by `rot`. */
function plume(g: Geo, at: V3, rot: V3, w: number, len: number, c: Part['c'], fuzz: number, flat = 0.62): void {
  const q = new Geo();
  q.turned([[0, 0], [w * 0.42, len * 0.12], [w * 0.92, len * 0.5], [w, len * 0.72], [w * 0.7, len * 0.92], [0, len]], { s: [1, 1, flat], c, fuzz }, 14, 3);
  g.merge(q, { at, rot });
}
/** The outline of the body (rig.ts), for what lies on it. */
const TORSO_LINE: [number, number][] = [[0, 0.068], [0.09, 0.074], [0.16, 0.115], [0.192, 0.19], [0.19, 0.262], [0.17, 0.328], [0.14, 0.39], [0.106, 0.445], [0.08, 0.482]];

/** A bird's foot: a thin leg and three round toes. */
function claw(g: Geo, c: Cols, r = 0.018, spread = 1): void {
  const dark = shade(c.accent, 0.12);
  g.cyl(r, r, 0.09, { at: [0, -0.05, 0], c: c.accent }, 8);
  g.ball(1, { at: [0, -0.1, 0.004], s: [0.026, 0.017, 0.028], c: c.accent }, 10);
  for (const i of [-1, 0, 1]) g.taper([[0, -0.104, 0.006], [i * 0.024 * spread, -0.108, 0.044], [i * 0.042 * spread, -0.115, 0.078 - Math.abs(i) * 0.012]], t => 0.0145 - 0.002 * t, { c: { y: [dark, c.accent] } }, 6, 7);
  g.taper([[0, -0.106, -0.004], [0, -0.115, -0.036]], () => 0.0115, { c: c.accent }, 4, 6);
}

const base = (o: Partial<SpeciesDef>): SpeciesDef => ({
  scale: 1,
  head: { a: 0.3, b: 0.262, c: 0.268, y: 0.212, z: 0.012 },
  face: { eyeX: 0.118, eyeY: -0.022, eyeS: 1, blushX: 0.176, blushY: -0.086, noseY: -0.06, mouthY: -0.092 },
  nose: 'dot',
  mouth: 'smile',
  bellyPatch: true,
  hat: { s: 1, dy: 0 },
  ...o,
});

const smooth = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Closes a thick tail with a round end: 1 along it, down to 0 over its last part `k`. */
const tipped = (t: number, k: number): number => (t <= 1 - k ? 1 : Math.sqrt(Math.max(0, 1 - ((t - 1 + k) / k) ** 2)));

const HAIR = ['#FFB3D1', '#FFE27A', '#B6ECC4', '#A8DDF5', '#C9B4F4'];
/** Lamb details that are the same on every lamb: pink inner ears, dark-plum hooves. */
const LAMB_EAR = '#FFB8C8';
const LAMB_HOOF = '#6B4F6E';
/** Depth squash of the torso (rig.ts TORSO_Z; repeated to avoid an import cycle). */
const TORSO_Z_LAMB = 0.9;

export const SPECIES_DEFS: Record<AnySpeciesId, SpeciesDef> = {
  // ───────────────── player species ─────────────────
  gatito: base({
    nose: 'tri', noseColor: 'pink', mouth: 'w',
    ear(side, g, c, H) {
      hollow(g, c, pointed(0.104, 0.186, side * -0.012), { inner: mix(c.belly, '#FFB3C7', 0.4), hairs: 1 });
      return { at: H.D(side * 0.58, 0.78, 0.02, -0.03), rot: [-0.05, side * 0.24, -side * 0.42] };
    },
    tail(g, c, marking) {
      const path: V3[] = [[0, 0, 0], [0, 0.0, -0.11], [0.03, 0.09, -0.21], [0.07, 0.25, -0.235], [0.075, 0.38, -0.165], [0.045, 0.43, -0.085]];
      const fur = col(c.fur), tip = col(marking === 'socks' ? c.belly : c.accent), out = new THREE.Color();
      g.taper(path, t => 0.034 + 0.014 * smooth(0.1, 0.7, t), { c: { fn: (p, _n, t) => out.copy(fur).lerp(tip, Math.max(smooth(0.86, 0.93, t), marking === 'stripes' && t > 0.2 && t < 0.86 ? smooth(0.1, 0.55, Math.sin(p.y * 66 - 1)) : 0)) }, fuzz: c.f * 1.15 }, 40, 14);
      return { at: [0, 0.17, -0.15] };
    },
    headExtras(g, c, H, marking) {
      H.mark(g, { x: 0, y: -0.088, rx: 0.088, ry: 0.06, c: mix(c.fur, c.belly, 0.72), soft: 0.45, fuzz: 0.9 });
      if (marking === 'stripes') {
        for (const i of [-1, 0, 1]) H.mark(g, { x: i * 0.056, y: 0.158 - Math.abs(i) * 0.014, rx: 0.0165, ry: 0.052 - Math.abs(i) * 0.012, rot: -i * 0.22, c: c.accent, soft: 0.35, shape: a => 1 - 0.3 * Math.max(0, -Math.sin(a)) ** 3 });
        for (const s of [-1, 1]) for (const j of [0, 1]) H.mark(g, { x: s * (0.262 - j * 0.012), y: -0.028 - j * 0.052, rx: 0.034, ry: 0.0125, rot: s * (0.12 - j * 0.3), c: c.accent, soft: 0.4 });
      }
      if (marking === 'patch') H.mark(g, { x: 0.128, y: 0.0, rx: 0.098, ry: 0.108, rot: -0.3, c: c.accent, soft: 0.16, shape: a => 1 + 0.05 * Math.sin(3 * a + 1) });
      cheeks(g, c, H, { len: 0.058, n: 2, dy: -0.24 });
      // whiskers
      for (const s of [-1, 1]) for (const i of [0, 1]) {
        const a = H.F(s * 0.075, -0.074 - i * 0.022, 0.003);
        g.taper([a, [a[0] + s * 0.06, a[1] + 0.01 - i * 0.016, a[2] + 0.004], [a[0] + s * 0.118, a[1] + 0.004 - i * 0.036, a[2] - 0.03]], t => 0.0027 - 0.0014 * t, { c: mix(c.belly, '#FFFFFF', 0.6) }, 7, 5, false);
      }
    },
    torsoExtras(g, c, marking) {
      if (marking === 'stripes' && !c.caped) for (const s of [-1, 1]) for (const y of [0.3, 0.23, 0.16]) g.ball(1, { at: [s * 0.166, y, -0.045], rot: [0, 0, s * 0.35], s: [0.02, 0.012, 0.075], c: c.accent, fuzz: c.f }, 10);
    },
  }),

  conejito: base({
    nose: 'tri', noseColor: 'pink', mouth: 'w', buck: [0.0095, 0.0165], fur: 1.15,
    ear(side, g, c, H) {
      // one of them folds at the tip
      const e = new Geo(), h = 0.4, fold = side < 0 ? 0.62 : 0.94;
      hollow(e, c, long(0.066, h), { inner: mix(c.belly, '#FFB0C6', 0.35), from: 0.6 });
      for (let i = 0; i < e.pos.length; i += 3) {
        const d = Math.max(0, e.pos[i + 1] - h * fold), a = Math.min(1.9, d * (side < 0 ? 14 : 8));
        if (d > 0) { const r = d / Math.max(1e-4, a), z = e.pos[i + 2]; e.pos[i + 1] = h * fold + Math.sin(a) * (r - z); e.pos[i + 2] = r - Math.cos(a) * (r - z); const ny = e.nor[i + 1], nz = e.nor[i + 2]; e.nor[i + 1] = ny * Math.cos(a) - nz * Math.sin(a); e.nor[i + 2] = ny * Math.sin(a) + nz * Math.cos(a); }
      }
      g.merge(e);
      return { at: H.D(side * 0.36, 0.92, -0.04, -0.035), rot: [-0.05, side * 0.12, -side * 0.2] };
    },
    tail(g, c) {
      g.ball(0.078, { at: [0, 0.004, -0.034], c: mix(c.belly, '#FFFFFF', 0.45), fuzz: c.f * 1.7 }, 16);
      return { at: [0, 0.15, -0.16] };
    },
    headExtras(g, c, H, marking) {
      H.mark(g, { x: 0, y: -0.09, rx: 0.09, ry: 0.058, c: mix(c.fur, '#FFFFFF', 0.6), soft: 0.5, fuzz: 1 });
      if (marking === 'patch') H.mark(g, { x: 0.128, y: 0.0, rx: 0.098, ry: 0.108, rot: -0.3, c: c.accent, soft: 0.16 });
      cheeks(g, c, H, { len: 0.045, n: 2, dy: -0.3 });
    },
  }),

  osito: base({
    nose: 'wide', mouth: 'smile',
    face: { eyeX: 0.122, eyeY: -0.012, eyeS: 0.95, blushX: 0.19, blushY: -0.084, noseY: -0.054, mouthY: -0.094 },
    muzzle: { w: 0.098, h: 0.07, y: -0.084, d: 0.058 },
    ear(side, g, c, H) {
      hollow(g, c, round(0.082, 0.078), { from: 0.56 });
      return { at: H.D(side * 0.7, 0.72, 0.03, -0.05), rot: [0, side * 0.2, -side * 0.62] };
    },
    tail(g, c) {
      g.ball(0.054, { at: [0, 0, -0.022], c: c.fur, fuzz: c.f * 1.2 }, 14);
      return { at: [0, 0.16, -0.165] };
    },
    headExtras(g, c, H, marking) {
      if (marking === 'patch') H.mark(g, { x: 0.128, y: 0.004, rx: 0.095, ry: 0.105, rot: -0.3, c: c.accent, soft: 0.16 });
      curl(g, c, H, c.fur, 0.86);
    },
  }),

  zorrito: base({
    nose: 'dot', mouth: 'smile', paws: 'accent',
    muzzle: { w: 0.1, h: 0.062, y: -0.088, d: 0.062 },
    face: { eyeX: 0.12, eyeY: -0.02, eyeS: 1, blushX: 0.184, blushY: -0.084, noseY: -0.06, mouthY: -0.094 },
    ear(side, g, c, H) {
      hollow(g, c, pointed(0.116, 0.236, side * -0.018, 0.12), { tip: c.accent, hairs: 1 });
      return { at: H.D(side * 0.6, 0.76, 0.02, -0.036), rot: [-0.05, side * 0.24, -side * 0.45] };
    },
    tail(g, c) {
      // a brush as big as its body, with a white tip
      const fur = col(c.fur), tip = col(c.belly), out = new THREE.Color(), path: V3[] = [[0, 0, 0], [0, 0.0, -0.1], [0.03, 0.09, -0.24], [0.07, 0.26, -0.31], [0.07, 0.43, -0.27], [0.03, 0.53, -0.19]];
      g.taper(path, t => (0.03 + 0.092 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.03 + t * 0.97)), 0.75)) * tipped(t, 0.13), {
        c: { fn: (p, n) => out.copy(fur).lerp(tip, smooth(0.4, 0.45, p.y + 0.022 * Math.sin(Math.atan2(n.x, n.z) * 5))) }, fuzz: c.f * 1.6 }, 40, 22, false);
      return { at: [0, 0.16, -0.15] };
    },
    skullPaint(dx, dy, dz) {
      // white chin and cheeks, rising to a point beside each eye
      return smooth(-0.13, -0.3, dy - 0.24 * smooth(0.45, 0.95, Math.abs(dx)) + 0.12 * Math.abs(dx)) * smooth(-0.1, 0.25, dz);
    },
    headExtras(g, c, H) {
      cheeks(g, c, H, { c: { y: [shade(c.belly, 0.05), c.belly] } as unknown as ColorLike, len: 0.092, dy: -0.12 });
    },
  }),

  ajolote: base({
    head: { a: 0.325, b: 0.242, c: 0.262, y: 0.2, z: 0.012 },
    face: { eyeX: 0.148, eyeY: -0.004, eyeS: 0.9, blushX: 0.208, blushY: -0.07, noseY: -0.05, mouthY: -0.06 },
    nose: 'none', mouth: 'wide', fur: 0.4,
    hat: { s: 1.04, dy: -0.01 },
    ear(side, g, c, H) {
      // three feathery gills: a curved stem with soft leaflets on both sides, smaller to the tip
      const pale = mix(c.accent, '#FFFFFF', 0.3);
      for (let i = 0; i < 3; i++) {
        const a = (i - 1) * 0.66, len = i === 1 ? 0.235 : 0.19, curl = (i - 1) * 0.5 + 0.12;
        const at = (t: number): V3 => { const b = a + curl * t; return [Math.sin((a + b) / 2) * len * t, Math.cos((a + b) / 2) * len * t, -0.03 * t * t]; };
        g.taper([at(0), at(0.35), at(0.7), at(1)], t => 0.026 - 0.0165 * t, { c: { y: [mix(c.accent, c.fur, 0.35), c.accent] } }, 12, 9);
        for (let k = 1; k <= 6; k++) {
          const t = 0.16 + k * 0.13, p = at(t), dir = a + curl * t, L = 0.056 * Math.sin(Math.PI * Math.min(1, 0.28 + t * 0.6));
          for (const s2 of [-1, 1]) {
            const d = dir + s2 * 0.95, q: V3 = [p[0] + Math.sin(d) * L, p[1] + Math.cos(d) * L, p[2] + 0.006];
            g.blade([p, [(p[0] + q[0]) / 2 + Math.sin(d + s2 * 0.4) * 0.004, (p[1] + q[1]) / 2, p[2] + 0.008], q], u => 0.0125 * Math.sin(Math.PI * (0.22 + u * 0.68)), 0.006, { c: { y: [c.accent, pale] } }, 4, [0, 0, 1]);
          }
        }
      }
      return { at: H.D(side * 0.98, 0.1, -0.1, -0.03), rot: [0, 0, -side * 1.25] };
    },
    tail(g, c) {
      g.blade([[0, 0, 0], [0, 0.0, -0.14], [0, 0.03, -0.28], [0, 0.1, -0.38]], t => 0.092 - 0.066 * t, 0.03, { c: c.fur, fuzz: c.f }, 12, [1, 0, 0]);
      g.blade([[0, 0.06, -0.03], [0, 0.092, -0.16], [0, 0.12, -0.28], [0, 0.17, -0.385]], t => 0.044 * Math.sin(Math.PI * (0.12 + t * 0.8)), 0.011, { c: { y: [c.accent, mix(c.accent, '#FFFFFF', 0.25)] } }, 12, [1, 0, 0]);
      return { at: [0, 0.14, -0.15] };
    },
    headExtras(g, c, H) {
      const dot = mix(c.fur, c.accent, 0.72);
      for (const s of [-1, 1]) for (const [x, y, r] of [[0.232, -0.012, 0.0095], [0.262, -0.036, 0.0075], [0.244, 0.018, 0.0065], [0.09, 0.17, 0.0095], [0.052, 0.186, 0.007], [0.118, 0.148, 0.0065]] as const) H.mark(g, { x: s * x, y, rx: r, ry: r, c: dot, soft: 0.5, seg: 14 });
      // a low crest over the head
      g.blade([H.D(0, 0.99, -0.12, -0.03), H.D(0, 0.9, -0.44, 0.006), H.D(0, 0.55, -0.84, 0.01), H.D(0, 0.05, -1, -0.012)], t => 0.034 * Math.sin(Math.PI * (0.1 + t * 0.8)), 0.013, { c: mix(c.fur, c.accent, 0.55) }, 14, [1, 0, 0]);
    },
  }),

  perrito: base({
    nose: 'wide', mouth: 'smile', wag: true, earFlop: 'side',
    face: { eyeX: 0.12, eyeY: -0.014, eyeS: 1, blushX: 0.19, blushY: -0.086, noseY: -0.052, mouthY: -0.094 },
    muzzle: { w: 0.102, h: 0.07, y: -0.084, d: 0.06 },
    ear(side, g, c, H) {
      // a soft ear that folds over and hangs: heavier at the bottom
      const e = new Geo(), k: Cols = { ...c, fur: c.accent };
      hollow(e, k, { line: [[-0.034, 0], [-0.062, 0.07], [-0.084, 0.16], [-0.074, 0.235], [0, 0.272], [0.074, 0.235], [0.084, 0.16], [0.062, 0.07], [0.034, 0], [0, -0.02]], mid: [0, 0.15], back: 0.034, cup: 0.004, rim: 0.02 }, { inner: shade(c.accent, 0.06), from: 0.7 });
      g.merge(e, { rot: [0.1, 0, Math.PI] });
      g.ball(1, { at: [0, 0.0, 0], s: [0.04, 0.034, 0.034], c: c.accent, fuzz: c.f * 0.8 }, 12);
      return { at: H.D(side * 0.76, 0.66, 0.02, -0.004), rot: [0, side * 0.42, side * 0.26] };
    },
    tail(g, c) {
      g.taper([[0, 0, 0], [0, 0.03, -0.09], [0, 0.13, -0.145], [0, 0.23, -0.115]], t => 0.036 + 0.012 * Math.sin(Math.PI * t), { c: { y: [c.fur, mix(c.fur, c.belly, 0.7)] }, fuzz: c.f * 1.4 }, 16, 12);
      return { at: [0, 0.17, -0.155] };
    },
    headExtras(g, c, H, marking) {
      if (marking === 'patch') H.mark(g, { x: -0.132, y: 0.004, rx: 0.1, ry: 0.112, rot: 0.3, c: c.accent, soft: 0.14, shape: a => 1 + 0.05 * Math.sin(3 * a) });
      // freckles where whiskers would be
      for (const s of [-1, 1]) for (const [x, y] of [[0.05, -0.088], [0.066, -0.078], [0.062, -0.1]] as const) g.ball(1, { at: H.F(s * x, y, 0.0035), q: H.FQ(s * x, y), s: [0.0042, 0.0042, 0.002], c: mix(c.belly, c.accent, 0.75) }, 6);
      curl(g, c, H, c.fur);
    },
  }),

  panda: base({
    nose: 'wide', mouth: 'smile', limbs: 'accent', bellyPatch: false, fur: 1.1, eyesOn: 'accent',
    face: { eyeX: 0.118, eyeY: -0.016, eyeS: 0.94, blushX: 0.202, blushY: -0.1, noseY: -0.058, mouthY: -0.096 },
    muzzle: { w: 0.086, h: 0.06, y: -0.084, d: 0.05, c: 'fur' },
    ear(side, g, c, H) {
      hollow(g, { ...c, fur: c.accent }, round(0.084, 0.08), { inner: mix(c.accent, '#8A7A9C', 0.35), from: 0.56 });
      return { at: H.D(side * 0.7, 0.72, 0.03, -0.05), rot: [0, side * 0.2, -side * 0.62] };
    },
    tail(g, c) {
      g.ball(0.054, { at: [0, 0, -0.022], c: c.fur, fuzz: c.f * 1.2 }, 14);
      return { at: [0, 0.16, -0.165] };
    },
    headExtras(g, c, H) {
      for (const s of [-1, 1]) H.mark(g, { x: s * 0.126, y: -0.026, rx: 0.066, ry: 0.088, rot: -s * 0.5, c: c.accent, soft: 0.13, fuzz: 0.8 });
    },
    // a dark band over the shoulders
    torsoPaint: y => smooth(0.318, 0.336, y),
  }),

  unicornio: base({
    nose: 'none', mouth: 'smile',
    face: { eyeX: 0.124, eyeY: -0.012, eyeS: 1, blushX: 0.194, blushY: -0.082, noseY: -0.07, mouthY: -0.092 },
    muzzle: { w: 0.098, h: 0.066, y: -0.09, d: 0.052, c: 'fur' },
    hat: { s: 0.98, dy: 0 },
    ear(side, g, c, H) {
      hollow(g, c, pointed(0.066, 0.15, side * -0.01, 0.1), { inner: '#FFC3D8' });
      return { at: H.D(side * 0.6, 0.78, -0.04, -0.03), rot: [-0.05, side * 0.24, -side * 0.46] };
    },
    tail(g, c) {
      // long locks that fall and curl
      [c.accent, ...HAIR].forEach((h, i) => {
        const dx = (i - 2.5) * 0.021, k = i % 2;
        lock(g, [[dx * 0.3, 0, 0], [dx, 0.055 - k * 0.012, -0.1], [dx * 1.7, 0.0, -0.21], [dx * 2.1, -0.095 - k * 0.02, -0.225], [dx * 2.2 + 0.03, -0.135, -0.165 - k * 0.02]], 0.044, { c: h, fuzz: c.f * 0.55 }, 18);
      });
      return { at: [0, 0.21, -0.145] };
    },
    headExtras(g, c, H) {
      // nostrils
      for (const s of [-1, 1]) g.ball(1, { at: H.F(s * 0.026, -0.064, 0.0025), q: H.FQ(s * 0.026, -0.064), s: [0.0058, 0.0044, 0.002], c: mix(c.fur, '#C46F92', 0.6) }, 8);
      // a golden horn, twisted
      const top = H.D(0, 0.84, 0.54, -0.024), pos: number[] = [], idx: number[] = [], U = 21, V = 26, L = 0.275;
      for (let j = 0; j <= V; j++) for (let i = 0; i < U; i++) {
        const t = j / V, a = (i / U) * Math.PI * 2, r = 0.047 * Math.pow(1 - t * 0.985, 0.88) * (1 + 0.17 * Math.cos(3 * a + t * 17)); pos.push(Math.cos(a) * r, t * L, Math.sin(a) * r);
        if (j < V) { const p = j * U + i, q = j * U + ((i + 1) % U); idx.push(p, p + U, q, q, p + U, q + U); }
      }
      const horn = new THREE.BufferGeometry(); horn.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); horn.setIndex(idx); horn.computeVertexNormals();
      g.add(horn, { at: top, rot: [0.36, 0, 0], c: { y: ['#FFC857', '#FFF6CC'] }, glow: 0.45 });
      // the mane: long soft locks that part behind the horn, fall over the ears and curl out at the cheeks
      if (H.hood) return;
      const hair = [c.accent, ...HAIR];
      // a lock follows the head along `path` (directions, with how far off it lies); whatever hat there is presses it
      const strand = (path: [number, number, number, number][], r: number, color: ColorLike, seg = 26): void => {
        const flat = (d: [number, number, number, number]): V3 => H.D(d[0], d[1], d[2], Math.min(d[3], H.room(d[0], d[1], d[2]) - r * 1.25));
        lock(g, path.map(flat), r, { c: { y: [mix(color, '#FFFFFF', 0.16), color] } as unknown as ColorLike, fuzz: c.f * 0.55 }, seg);
      };
      // behind, a waterfall of colours from the whorl down to the nape, and each tip curls out a little
      const fall = (i: number, k: number, from: number, to: number, lift: number, r: number, color: ColorLike, n: number): void => {
        const path: [number, number, number, number][] = [];
        for (let j = 0; j <= n; j++) {
          const t = j / n, th = from + (to - from) * t, a = k * 0.36 * (0.84 + 0.16 * t) + Math.sin(t * 5.2 + i * 1.3) * 0.045 * t;
          path.push([Math.sin(th) * Math.sin(a), Math.cos(th), -Math.sin(th) * Math.cos(a) - 0.16 * (1 - t), lift + 0.024 * Math.sin(Math.min(1, t * 1.7) * Math.PI / 2) + smooth(0.74, 1, t) * 0.05]);
        }
        strand(path, r, color, n * 2 + 4);
      };
      for (let i = 0; i < 8; i++) { const k = i - 3.5; fall(i + 9, k, 1.15, 2.1 - Math.abs(k) * 0.03, -0.014, 0.058, shade(hair[(i + 3) % hair.length], 0.07), 5); }
      for (let i = 0; i < 9; i++) { const k = i - 4; fall(i, k, 0.16 + Math.abs(k) * 0.03, 2.2 - Math.abs(k) * 0.045 + (i % 2) * 0.12, 0.014, 0.064 - Math.abs(k) * 0.0015, hair[(i + 1) % hair.length], 10); }
      // at the sides, locks that part behind the horn and fall over the ears to the cheeks
      for (let i = 0; i < 6; i++) {
        const a = 0.3 - i * 0.24, y = Math.cos(a), z = Math.sin(a), s = i % 2 ? 1 : -1, path: [number, number, number, number][] = [];
        const key = [[-0.1 * s, y, z, -0.012], [0.22 * s, y, z - 0.03, 0.034], [0.56 * s, y * 0.78, z - 0.1, 0.036], [0.86 * s, y * 0.4 - 0.04, z * 0.75 - 0.14, 0.04], [0.95 * s, y * 0.1 - 0.24, z * 0.35 - 0.2, 0.024], [0.9 * s, -0.5 - i * 0.02, z * 0.35 - 0.1, 0.062]];
        for (let j = 0; j < key.length; j++) { // (twice as many points, so that a brim presses it only where it is)
          path.push(key[j] as [number, number, number, number]);
          if (j < key.length - 1) path.push(key[j].map((q, n) => (q + key[j + 1][n]) / 2) as [number, number, number, number]);
        }
        strand(path, 0.056 - i * 0.001, hair[i % hair.length]);
      }
      if (!H.hat) { // the forelock, to one side of the horn
        lock(g, [H.D(0.02, 0.96, 0.34, 0.0), H.D(0.22, 0.86, 0.54, 0.03), H.D(0.42, 0.62, 0.7, 0.026), H.D(0.52, 0.36, 0.8, 0.02)], 0.05, { c: hair[2], fuzz: c.f * 0.5 }, 14);
        lock(g, [H.D(0.0, 0.97, 0.3, 0.0), H.D(-0.22, 0.88, 0.5, 0.026), H.D(-0.4, 0.68, 0.66, 0.02)], 0.046, { c: hair[4], fuzz: c.f * 0.5 }, 12);
      }
    },
    leg(_side, g, c) {
      g.turned([[0, -0.1], [0.045, -0.1], [0.055, -0.08], [0.056, -0.05], [0.055, -0.01], [0.05, 0.03], [0, 0.04]], { c: c.fur, fuzz: c.f * 0.8 }, 16, 3);
      // a small round hoof
      g.turned([[0, -0.133], [0.062, -0.133], [0.066, -0.122], [0.058, -0.092], [0.05, -0.084], [0, -0.084]], { at: [0, 0, 0.012], s: [1, 1, 1.12], c: { y: [shade(c.accent, 0.06), mix(c.accent, '#FFFFFF', 0.3)] } }, 18, 3);
    },
  }),

  // ───────────────── friends only ─────────────────
  tortuga: base({
    head: { a: 0.272, b: 0.25, c: 0.252, y: 0.222, z: 0.02 },
    face: { eyeX: 0.112, eyeY: 0.002, eyeS: 0.86, blushX: 0.172, blushY: -0.066, noseY: -0.03, mouthY: -0.07 },
    nose: 'none', mouth: 'wide', fur: 0,
    hat: { s: 0.92, dy: 0 },
    tail(g, c) {
      g.taper([[0, 0, 0], [0, -0.01, -0.04], [0, 0.0, -0.085]], t => 0.03 * (1 - t * 0.75), { c: c.fur }, 8, 10);
      return { at: [0, 0.13, -0.19] };
    },
    headExtras(g, c, H) {
      const spot = mix(c.fur, c.accent, 0.3);
      for (const s of [-1, 1]) {
        g.ball(1, { at: H.P(s * 0.02, -0.032, 0.0015), q: H.Q(s * 0.02, -0.032), s: [0.0068, 0.0055, 0.0025], c: c.dark }, 8);
        for (const [x, y, r] of [[0.075, 0.172, 0.026], [0.128, 0.14, 0.017], [0.05, 0.208, 0.014]] as const) H.mark(g, { x: s * x, y, rx: r, ry: r * 0.86, c: spot, soft: 0.4, seg: 18 });
      }
    },
    torsoExtras(g, c) {
      // the shell: a dome of rounded plates with grooves between them, on a pale rim
      const spots: V3[] = [[0, 0.1, 1], [0, 0.78, 0.68], [0, -0.66, 0.78], [0.66, 0.42, 0.68], [-0.66, 0.42, 0.68], [0.66, -0.36, 0.72], [-0.66, -0.36, 0.72], [0.52, 0.86, 0.12], [-0.52, 0.86, 0.12], [0.98, 0.06, 0.1], [-0.98, 0.06, 0.1], [0.5, -0.88, 0.14], [-0.5, -0.88, 0.14]];
      const dirs = spots.map(p => new THREE.Vector3(...p).normalize()), geo = new THREE.SphereGeometry(1, 56, 40), P = geo.getAttribute('position') as THREE.BufferAttribute;
      const v = new THREE.Vector3(), w = new Float32Array(P.count), hue = new Float32Array(P.count);
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).normalize(); v.z = -v.z; // (the plates look backwards)
        let a = 9, b = 9, k = 0;
        dirs.forEach((d, j) => { const q = Math.acos(Math.min(1, d.dot(v))); if (q < a) { b = a; a = q; k = j; } else if (q < b) b = q; });
        w[i] = smooth(0.02, 0.16, b - a); hue[i] = k % 3;
        const r = 1 + 0.055 * w[i];
        P.setXYZ(i, P.getX(i) * r, P.getY(i) * r, P.getZ(i) * r);
      }
      geo.computeVertexNormals();
      const groove = shade(c.accent, 0.26), plate = [mix(c.accent, '#FFF6C8', 0.32), mix(c.accent, '#FFF6C8', 0.42), mix(c.accent, '#FFF6C8', 0.24)], out = new THREE.Color();
      let i = 0;
      g.add(geo, { at: [0, 0.27, -0.09], s: [0.23, 0.212, 0.158], c: { fn: () => { const n = i++; return out.copy(groove).lerp(plate[hue[n]], w[n]); } } });
      g.ring(0.2, 0.029, { at: [0, 0.27, -0.045], rot: [Math.PI / 2, 0, 0], s: [1.08, 1, 1], c: mix(c.accent, '#FFFFFF', 0.42) }, 36, 10);
    },
  }),

  castor: base({
    nose: 'wide', mouth: 'smile', buck: [0.0152, 0.034],
    face: { eyeX: 0.122, eyeY: -0.008, eyeS: 0.92, blushX: 0.19, blushY: -0.076, noseY: -0.046, mouthY: -0.086 },
    muzzle: { w: 0.106, h: 0.074, y: -0.08, d: 0.06 },
    ear(side, g, c, H) {
      hollow(g, c, round(0.056, 0.054), { from: 0.56 });
      return { at: H.D(side * 0.72, 0.7, 0.03, -0.03), rot: [0, side * 0.2, -side * 0.58] };
    },
    tail(g, c) {
      // a flat paddle with a net of grooves
      const geo = new THREE.SphereGeometry(1, 34, 24), P = geo.getAttribute('position') as THREE.BufferAttribute, w = new Float32Array(P.count), out = new THREE.Color(), lo = shade(c.accent, 0.24), hi = mix(c.accent, '#FFFFFF', 0.08);
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), z = P.getZ(i), up = P.getY(i), k = 1 - 0.32 * smooth(-0.2, 1, z);
        const net = Math.min(Math.abs(Math.sin((x * 1.2 + z) * 7.2)), Math.abs(Math.sin((x * 1.2 - z) * 7.2)));
        w[i] = up > 0.05 ? smooth(0.04, 0.4, net) : 1;
        P.setXYZ(i, x * k, up * (0.9 + 0.14 * w[i]), z);
      }
      geo.computeVertexNormals();
      let i = 0;
      g.add(geo, { at: [0, 0.02, -0.175], rot: [0.35, 0, 0], s: [0.112, 0.03, 0.18], c: { fn: () => out.copy(lo).lerp(hi, w[i++]) } });
      return { at: [0, 0.12, -0.14] };
    },
    headExtras(g, c, H) { cheeks(g, c, H, { len: 0.045, n: 2, dy: -0.26 }); curl(g, c, H, c.fur, 0.84); },
  }),

  petirrojo: base({
    head: { a: 0.285, b: 0.255, c: 0.262, y: 0.205, z: 0.012 },
    face: { eyeX: 0.118, eyeY: -0.004, eyeS: 0.9, blushX: 0.19, blushY: -0.06, noseY: -0.05, mouthY: -0.1 },
    nose: 'none', mouth: 'none', fur: 0.75, belly: [0.3, 0.146, 0.185],
    hat: { s: 0.95, dy: 0 },
    skullPaint(dx, dy, dz) {
      // the red breast climbs onto the chin and cheeks
      return smooth(-0.24, -0.48, dy + 0.08 * Math.abs(dx)) * smooth(-0.1, 0.25, dz);
    },
    tail(g, c) {
      for (let i = -2; i <= 2; i++) g.blade([[0, 0, 0], [i * 0.024, 0.05, -0.12], [i * 0.05, 0.125 - Math.abs(i) * 0.012, -0.25 + Math.abs(i) * 0.02]], t => 0.03 * Math.sin(Math.PI * (0.3 + t * 0.6)) + 0.006, 0.012, { c: { y: [shade(c.fur, 0.16 + 0.04 * (Math.abs(i) % 2)), c.fur] }, fuzz: c.f * 0.4 }, 7);
      return { at: [0, 0.2, -0.15] };
    },
    headExtras(g, c, H) {
      beak(g, c, H, { y: -0.062, w: 0.05, h: 0.034, len: 0.098 });
      if (!H.hat) for (const [dx, len, z] of [[-0.6, 0.075, -0.02], [0.2, 0.105, 0.01], [0.9, 0.07, -0.04]] as const) { const t = H.D(0, 1, 0.08, -0.014); lock(g, [t, [t[0] + dx * 0.014, t[1] + len * 0.6, t[2] + z], [t[0] + dx * 0.03, t[1] + len, t[2] + z - 0.05]], 0.026, { c: { y: [c.fur, mix(c.fur, '#FFFFFF', 0.12)] }, fuzz: c.f * 0.6 }, 7); }
    },
    arm(side, g, c) { wing(g, c, side, 0.215, 0.062); },
    leg(_side, g, c) { claw(g, c); },
  }),

  capibara: base({
    head: { a: 0.3, b: 0.25, c: 0.285, y: 0.2, z: 0.025 },
    face: { eyeX: 0.138, eyeY: 0.034, eyeS: 0.78, blushX: 0.202, blushY: -0.04, noseY: -0.012, mouthY: -0.094 },
    muzzle: { w: 0.15, h: 0.108, y: -0.052, d: 0.085, c: 'mix' },
    nose: 'wide', mouth: 'smile', fur: 0.9,
    hat: { s: 1, dy: 0.01 },
    ear(side, g, c, H) {
      hollow(g, c, round(0.044, 0.042), { inner: mix(c.accent, c.belly, 0.3), from: 0.56 });
      return { at: H.D(side * 0.56, 0.84, -0.1, -0.026), rot: [0, side * 0.2, -side * 0.42] };
    },
  }),

  mapache: base({
    nose: 'dot', mouth: 'smile', paws: 'accent', eyesOn: 'accent',
    face: { eyeX: 0.118, eyeY: -0.018, eyeS: 0.92, blushX: 0.192, blushY: -0.1, noseY: -0.058, mouthY: -0.094 },
    muzzle: { w: 0.094, h: 0.064, y: -0.084, d: 0.052 },
    ear(side, g, c, H) {
      hollow(g, c, pointed(0.088, 0.142, side * -0.008, 0.26), { inner: mix(c.accent, c.fur, 0.25), tip: mix(c.belly, '#FFFFFF', 0.3), hairs: 1 });
      return { at: H.D(side * 0.64, 0.74, 0.02, -0.035), rot: [-0.05, side * 0.2, -side * 0.48] };
    },
    tail(g, c) {
      const fur = col(c.fur), ring = col(c.accent), out = new THREE.Color();
      g.taper([[0, 0, 0], [0, 0.01, -0.1], [0.02, 0.1, -0.21], [0.05, 0.26, -0.24], [0.04, 0.42, -0.19]], t => (0.038 + 0.05 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94)), 0.8)) * tipped(t, 0.12),
        { c: { fn: (_p, _n, t) => out.copy(fur).lerp(ring, t > 0.9 ? smooth(0.9, 0.93, t) : smooth(-0.12, 0.2, Math.sin(t * 27 - 2.2)) * smooth(0.08, 0.14, t)) }, fuzz: c.f * 1.5 }, 52, 18, false);
      return { at: [0, 0.17, -0.15] };
    },
    headExtras(g, c, H) {
      const pale = mix(c.belly, '#FFFFFF', 0.3);
      for (const s of [-1, 1]) {
        // a pale brow, then the mask: wide at the eye, a point towards the cheek
        H.mark(g, { x: s * 0.128, y: 0.05, rx: 0.08, ry: 0.034, rot: s * -0.06, c: pale, soft: 0.5 });
        H.mark(g, { x: s * 0.132, y: -0.026, rx: 0.09, ry: 0.062, rot: s * -0.18, c: c.accent, soft: 0.16, fuzz: 0.85, shape: a => 1 + 0.16 * Math.max(0, Math.cos(a) * s) });
      }
      H.mark(g, { x: 0, y: 0.09, rx: 0.026, ry: 0.082, c: mix(c.fur, c.accent, 0.55), soft: 0.6 });
      cheeks(g, c, H, { len: 0.078, n: 3, dy: -0.18, c: { y: [c.fur, pale] } as unknown as ColorLike });
    },
  }),

  pelicano: base({
    head: { a: 0.275, b: 0.255, c: 0.255, y: 0.215, z: 0.01 },
    face: { eyeX: 0.118, eyeY: 0.016, eyeS: 0.85, blushX: 0.19, blushY: -0.036, noseY: -0.05, mouthY: -0.1 },
    nose: 'none', mouth: 'none', bellyPatch: false, fur: 0.75,
    hat: { s: 0.92, dy: 0 },
    tail(g, c) {
      for (let i = -2; i <= 2; i++) g.blade([[0, 0, 0], [i * 0.022, 0.03, -0.09], [i * 0.045, 0.075 - Math.abs(i) * 0.01, -0.175]], t => 0.03 * Math.sin(Math.PI * (0.3 + t * 0.6)) + 0.006, 0.012, { c: { y: [shade(c.fur, 0.1), c.fur] }, fuzz: c.f * 0.4 }, 7);
      return { at: [0, 0.2, -0.15] };
    },
    headExtras(g, c, H) {
      // a long flat bill with a hook, over a soft pouch
      const p = H.P(0, -0.056, -0.03), bill = { y: [c.accent, mix(c.accent, '#FFFFFF', 0.28)] as [ColorLike, ColorLike] };
      const beakGeo = (len: number, w: (t: number) => number, h: (t: number) => number, drop: (t: number) => number): THREE.BufferGeometry => {
        const U = 20, V = 22, pos: number[] = [], idx: number[] = [];
        for (let j = 0; j <= V; j++) for (let i = 0; i < U; i++) {
          const t = j / V, a = (i / U) * Math.PI * 2; pos.push(Math.cos(a) * w(t), drop(t) + Math.sin(a) * h(t), t * len);
          if (j < V) { const q = j * U + i, r = j * U + ((i + 1) % U); idx.push(q, r, q + U, r, r + U, q + U); }
        }
        const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.setIndex(idx); b.computeVertexNormals(); return b;
      };
      const end = (t: number): number => Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.86) / 0.14) ** 2));
      g.add(beakGeo(0.33, t => (0.086 - 0.036 * t) * end(t), t => (0.03 - 0.01 * t) * end(t) + 0.001, t => 0.016 - 0.03 * t * t), { at: [0, p[1], p[2]], c: bill });
      g.add(beakGeo(0.285, t => (0.078 - 0.036 * t) * end(t), t => 0.066 * Math.sin(Math.PI * Math.min(1, 0.3 + t * 0.66)) * end(t) + 0.002, t => -0.052 + 0.03 * t), { at: [0, p[1], p[2]], c: { y: [mix(c.accent, '#FFE9B8', 0.4), mix(c.accent, '#FFE9B8', 0.62)] } });
      g.taper([[0, p[1] - 0.004, p[2] + 0.29], [0, p[1] - 0.016, p[2] + 0.328], [0, p[1] - 0.045, p[2] + 0.334]], t => 0.02 * (1 - t * 0.7), { c: mix(c.accent, '#E8704A', 0.45) }, 8, 9);
      for (const s of [-1, 1]) g.ball(1, { at: [s * 0.028, p[1] + 0.044, p[2] + 0.075], s: [0.005, 0.0035, 0.012], c: mix(c.accent, c.dark, 0.5) }, 8);
      if (!H.hat) for (const [dx, len, z] of [[-0.5, 0.085, 0], [0.3, 0.115, -0.02], [1, 0.08, -0.05]] as const) { const t = H.D(0, 0.99, -0.16, -0.014); lock(g, [t, [t[0] + dx * 0.018, t[1] + len * 0.62, t[2] + z - 0.02], [t[0] + dx * 0.036, t[1] + len * 0.86, t[2] + z - 0.085]], 0.026, { c: c.fur, fuzz: c.f * 0.6 }, 8); }
    },
    arm(side, g, c) { wing(g, c, side, 0.235, 0.066, shade(c.fur, 0.24)); },
    leg(_side, g, c) {
      // webbed
      const lo = shade(c.accent, 0.12);
      g.cyl(0.02, 0.02, 0.09, { at: [0, -0.05, 0], c: c.accent }, 8);
      for (const i of [-1, 0, 1]) g.taper([[0, -0.104, -0.004], [i * 0.03, -0.108, 0.05], [i * 0.054, -0.116, 0.1 - Math.abs(i) * 0.014]], t => 0.015 - 0.003 * t, { c: { y: [lo, c.accent] } }, 7, 7);
      g.ball(1, { at: [0, -0.116, 0.046], s: [0.056, 0.009, 0.052], c: mix(c.accent, '#FFFFFF', 0.12) }, 14);
    },
  }),

  colibri: base({
    scale: 0.6, hover: 0.95,
    head: { a: 0.27, b: 0.25, c: 0.255, y: 0.2, z: 0.01 },
    face: { eyeX: 0.118, eyeY: 0.004, eyeS: 1, blushX: 0.186, blushY: -0.056, noseY: -0.05, mouthY: -0.1 },
    nose: 'none', mouth: 'none', bellyPatch: false, fur: 0.6,
    hat: { s: 0.9, dy: 0 },
    skullPaint(dx, dy, dz) { return 0; void dx; void dy; void dz; },
    tail(g, c) {
      for (let i = -2; i <= 2; i++) g.blade([[0, 0, 0], [i * 0.024, -0.03, -0.12], [i * 0.056, -0.08 + Math.abs(i) * 0.012, -0.25 + Math.abs(i) * 0.02]], t => 0.03 * Math.sin(Math.PI * (0.3 + t * 0.6)) + 0.006, 0.011, { c: { y: [shade(c.fur, 0.2), i % 2 ? c.accent : c.fur] } }, 7);
      return { at: [0, 0.2, -0.14] };
    },
    headExtras(g, c, H) {
      // the bright throat, in little scales
      H.mark(g, { x: 0, y: -0.15, rx: 0.17, ry: 0.092, c: c.accent, soft: 0.2, fuzz: 1.1 });
      const p = H.P(0, -0.036, -0.012);
      g.taper([[p[0], p[1], p[2]], [0, p[1] + 0.004, p[2] + 0.1], [0, p[1] - 0.008, p[2] + 0.27]], t => 0.022 * (1 - t) ** 0.8 + 0.005, { c: { y: [c.dark, mix(c.dark, '#FFFFFF', 0.16)] } }, 16, 10);
      if (!H.hat) { const t = H.D(0, 1, 0.02, -0.014); for (const dx of [-0.5, 0.5]) lock(g, [t, [t[0] + dx * 0.02, t[1] + 0.05, t[2] - 0.01], [t[0] + dx * 0.05, t[1] + 0.084, t[2] - 0.07]], 0.024, { c: mix(c.fur, c.accent, 0.35), fuzz: c.f * 0.6 }, 7); }
    },
    torsoExtras(g, c) {
      g.ball(1, { at: [0, 0.3, 0.07], s: [0.14, 0.15, 0.11], c: c.belly, fuzz: c.f }, 20);
    },
    arm(side, g, c) {
      const pale = mix(c.fur, '#FFFFFF', 0.5);
      for (let i = 0; i < 4; i++) { const k = i / 3, L = 0.31 - k * 0.09; g.blade([[0, 0, -0.004 - k * 0.012], [side * L * 0.5, 0.035 - k * 0.05, -0.02 - k * 0.03], [side * L, 0.03 - k * 0.11, -0.06 - k * 0.03]], t => 0.05 * Math.sin(Math.PI * (0.2 + t * 0.75)), 0.01, { c: { y: [pale, mix(c.fur, '#FFFFFF', 0.25)] } }, 8, [0, 0, 1]); }
    },
    leg(_side, g, c) {
      g.ball(0.026, { at: [0, -0.024, 0.008], c: c.dark }, 8);
      for (const i of [-1, 0, 1]) g.taper([[0, -0.03, 0.01], [i * 0.012, -0.045, 0.026], [i * 0.018, -0.05, 0.04]], () => 0.007, { c: c.dark }, 5, 6);
    },
  }),

  // Lamb: fur = wool, belly = the smooth face, ears and legs. A bumpy cloud of wool puffs on the
  // crown (with a forehead tuft), cheeks, body and tail; leaf ears that droop sideways; hooves.
  borreguito: base({
    head: { a: 0.302, b: 0.262, c: 0.27, y: 0.212, z: 0.014 },
    face: { eyeX: 0.112, eyeY: -0.03, eyeS: 0.96, blushX: 0.17, blushY: -0.1, noseY: -0.074, mouthY: -0.104 },
    muzzle: { w: 0.084, h: 0.058, y: -0.088, d: 0.036, c: 'belly' },
    nose: 'tri', noseColor: 'pink', mouth: 'w',
    limbs: 'belly', bellyPatch: false, earFlop: 'side', fur: 0.55,
    hat: { s: 1.05, dy: 0.03 },
    skullPaint(dx, dy, dz) {
      // the face: a smooth warm oval on the front, from the forehead tuft down to the chin
      const e = (dx / 0.6) ** 2 + ((dy + 0.14) / 0.66) ** 2;
      return smooth(1.0, 0.82, e) * smooth(0.0, 0.32, dz);
    },
    ear(side, g, c, H) {
      // a soft leaf hanging out to the side, pink inside
      const e = new Geo();
      ear(e, long(0.056, 0.215), c.belly, LAMB_EAR, { fuzz: 0.5 });
      g.merge(e, { rot: [0, 0, Math.PI] });
      return { at: H.D(side * 0.86, 0.42, 0.12, -0.015), rot: [0.1, side * 0.15, side * 1.12] };
    },
    tail(g, c) {
      g.ball(0.058, { at: [0, 0, -0.02], c: c.fur, fuzz: 1.5 }, 14);
      g.ball(0.04, { at: [0.03, 0.035, -0.05], c: c.fur, fuzz: 1.5 }, 12);
      g.ball(0.038, { at: [-0.032, 0.025, -0.05], c: c.fur, fuzz: 1.5 }, 12);
      return { at: [0, 0.17, -0.165] };
    },
    headExtras(g, c, H) {
      const wool = { y: [shade(c.fur, 0.07), c.fur] as [ColorLike, ColorLike] };
      // forehead tuft between the ears (it peeks out under a hat)
      const tuft: [number, number, number, number][] = [[0, 0.5, 0.86, 0.056], [-0.27, 0.46, 0.84, 0.046], [0.27, 0.46, 0.84, 0.046], [-0.14, 0.7, 0.68, 0.05], [0.14, 0.7, 0.68, 0.05]];
      for (const [x, y, z, r] of tuft) g.ball(r, { at: H.D(x, y, z, r * 0.25), c: wool, fuzz: 1.5 }, 14);
      // wool cap: a bumpy crown over the top and back of the head
      const cap: [number, number, number, number][] = [[0, 0.98, 0.1, 0.07], [-0.46, 0.84, 0.05, 0.066], [0.46, 0.84, 0.05, 0.066],
        [0, 0.8, -0.58, 0.072], [-0.56, 0.6, -0.52, 0.066], [0.56, 0.6, -0.52, 0.066], [0, 0.35, -0.92, 0.07],
        [-0.42, 0.12, -0.88, 0.064], [0.42, 0.12, -0.88, 0.064], [-0.8, 0.2, -0.5, 0.06], [0.8, 0.2, -0.5, 0.06], [0, -0.22, -0.96, 0.06]];
      for (const [x, y, z, r] of cap) g.ball(r, { at: H.D(x, y, z, -r * 0.15), c: wool, fuzz: 1.5 }, 14);
      // woolly cheeks under the ears
      for (const s of [-1, 1]) {
        g.ball(0.056, { at: H.D(s * 0.94, -0.08, 0.04, 0.004), c: wool, fuzz: 1.5 }, 14);
        g.ball(0.048, { at: H.D(s * 0.8, -0.48, 0.12, 0.0), c: wool, fuzz: 1.5 }, 14);
      }
    },
    torsoExtras(g, c) {
      // a wool coat of overlapping puffs; the tummy stays a soft round cloud
      const wool = { y: [shade(c.fur, 0.1), c.fur] as [ColorLike, ColorLike] };
      const ring = (y: number, R: number, r: number, n: number, a0: number): void => {
        for (let i = 0; i < n; i++) {
          const a = a0 + (i / n) * Math.PI * 2;
          g.ball(r, { at: [Math.sin(a) * R, y, Math.cos(a) * R * TORSO_Z_LAMB], c: wool, fuzz: 1.5 }, 14);
        }
      };
      ring(0.19, 0.15, 0.072, 7, 0);
      ring(0.31, 0.125, 0.068, 6, Math.PI / 6);
      ring(0.41, 0.085, 0.058, 4, Math.PI / 4);
      g.ball(1, { at: [0, 0.23, 0.07], s: [0.13, 0.13, 0.12], c: wool, fuzz: 1.5 }, 18);
    },
    arm(_side, g, c) {
      // woolly shoulder, a slim face-coloured arm and a little hoof
      g.turned([[0, -0.2], [0.03, -0.196], [0.044, -0.172], [0.045, -0.13], [0.043, -0.07], [0.04, -0.02], [0.032, 0.012], [0, 0.03]], { c: c.belly, fuzz: 0.45 }, 14, 3);
      g.ball(1, { at: [0, -0.19, 0], s: [0.05, 0.036, 0.05], c: LAMB_HOOF }, 10);
      g.ball(0.06, { at: [0, -0.02, 0], c: { y: [shade(c.fur, 0.08), c.fur] }, fuzz: 1.5 }, 14);
    },
    leg(_side, g, c) {
      g.turned([[0, -0.11], [0.04, -0.108], [0.05, -0.09], [0.05, -0.05], [0.048, 0.0], [0.042, 0.03], [0, 0.04]], { c: c.belly, fuzz: 0.45 }, 14, 3);
      g.ball(1, { at: [0, -0.104, 0.016], s: [0.056, 0.03, 0.066], c: LAMB_HOOF }, 12);
    },
  }),

  // ── Pets (Mi mascota): small critters, one inside each kind of egg ──

  // ── Mora, the little skunk witch: a cream stripe from her brow over her head, and a plume of a tail ──
  zorrillo: base({
    nose: 'dot', noseColor: 'accent', mouth: 'w', wag: true,
    face: { eyeX: 0.12, eyeY: -0.02, eyeS: 1.04, blushX: 0.182, blushY: -0.09, noseY: -0.055, mouthY: -0.09 },
    muzzle: { w: 0.098, h: 0.062, y: -0.084, d: 0.046 },
    ear(side, g, c, H) {
      hollow(g, c, round(0.076, 0.08), { inner: '#FFB3C9', from: 0.58 });
      return { at: H.D(side * 0.7, 0.68, 0.04, -0.035), rot: [-0.05, side * 0.2, -side * 0.55] };
    },
    tail(g, c) {
      // held high behind her: plum at the sides, a wide cream stripe down the middle, a cream curl at the tip
      const fur = mix(c.fur, c.fur, 0), lo = mix(c.fur, c.dark, 0.16), cream = mix(c.belly, c.belly, 0);
      const out = new THREE.Color();
      const path: V3[] = [[0, 0, 0], [0, -0.01, -0.11], [0.03, 0.08, -0.25], [0.07, 0.28, -0.33], [0.09, 0.5, -0.33], [0.07, 0.68, -0.27], [0.02, 0.76, -0.17], [-0.02, 0.72, -0.09]];
      // a few soft puffs along it, so it reads as thick hair and not as a tube
      const girth = (t: number): number => (0.036 + 0.116 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.05 + t * 0.95)), 0.62)) * (1 + 0.042 * Math.sin(t * 25 + 0.6) * smooth(0.14, 0.32, t));
      const spine = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.5).getSpacedPoints(60);
      g.taper(path, girth, {
        c: { fn: p => {
          let k = 0;
          for (let i = 1; i < spine.length; i++) if (spine[i].distanceToSquared(p) < spine[k].distanceToSquared(p)) k = i;
          const t = k / 60, across = Math.abs(p.x - spine[k].x) / Math.max(0.02, girth(t));
          return out.copy(lo).lerp(fur, Math.min(1, t * 2.4)).lerp(cream, Math.max(smooth(0.66, 0.5, across) * smooth(0.08, 0.2, t), smooth(0.76, 0.84, t)));
        } }, fuzz: c.f * 1.7,
      }, 60, 30);
      return { at: [0, 0.16, -0.13] };
    },
    headExtras(g, c, H) {
      // the stripe is its own thin skin over the skull, so its edge stays clean: a rounded point
      // between the eyes, wide over the crown, down to the nape
      const V = 40, U = 12, pos: number[] = [], idx: number[] = [];
      for (let j = 0; j <= V; j++) {
        const v = j / V, a = 1.42 - v * 3.55; // angle from the front (z) over the top (y) to the back
        const w = 0.34 * Math.sqrt(Math.min(1, v / 0.3)) * (0.42 + 0.58 * smooth(0.02, 0.4, v)) * (1 - 0.35 * smooth(0.6, 1, v)) * Math.sqrt(Math.min(1, (1 - v) / 0.1));
        for (let i = 0; i <= U; i++) {
          const u = (i / U) * 2 - 1;
          pos.push(...H.D(u * w, Math.cos(a), Math.sin(a), 0.0065 - 0.0105 * u * u * u * u));
        }
      }
      for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) {
        const a = j * (U + 1) + i, b = a + U + 1;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
      const skin = new THREE.BufferGeometry();
      skin.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      skin.setIndex(idx);
      skin.computeVertexNormals();
      g.add(skin, { c: c.belly, fuzz: c.f * 1.15 });
      cheeks(g, c, H, { len: 0.056, n: 2, dy: -0.24 });
    },
    torsoExtras(g, c) {
      // the stripe goes on down her back
      g.ball(1, { at: [0, 0.29, -0.118], s: [0.062, 0.16, 0.05], c: c.belly, fuzz: c.f }, 18);
    },
  }),

  // ── Cuarzo, the armadillo of Laguna Cristal: he folds into a ball, and little crystals grow on him ──
  armadillo: base({
    nose: 'dot', noseColor: 'pink', mouth: 'smile', fur: 0.55,
    face: { eyeX: 0.122, eyeY: -0.012, eyeS: 1.02, blushX: 0.188, blushY: -0.084, noseY: -0.056, mouthY: -0.098 },
    muzzle: { w: 0.08, h: 0.058, y: -0.074, d: 0.118, c: 'mix' },
    ear(side, g, c, H) {
      hollow(g, c, long(0.058, 0.2), { inner: '#FFB3C2', from: 0.6 });
      return { at: H.D(side * 0.56, 0.82, -0.06, -0.03), rot: [-0.08, side * 0.3, -side * 0.5] };
    },
    tail(g, c) {
      const ring = col(shade(c.accent, 0.12)), pale = col(mix(c.accent, '#FFFFFF', 0.36)), out = new THREE.Color();
      g.taper([[0, 0, 0], [0, -0.03, -0.09], [0.02, 0.0, -0.19], [0.05, 0.09, -0.25]], t => (0.052 - 0.036 * t) * (1 + 0.1 * Math.max(0, Math.sin(t * 40))), { c: { fn: (_p, _n, t) => out.copy(ring).lerp(pale, smooth(-0.3, 0.6, Math.sin(t * 40))) } }, 44, 14);
      return { at: [0, 0.14, -0.16] };
    },
    headExtras(g, c, H) {
      // a cap of small plates, from the brow to the nape
      if (!H.hood) {
        const U = 26, V = 40, rows: V3[][] = [], paint: THREE.Color[] = [], lo = col(shade(c.accent, 0.2)), hi = col(mix(c.accent, '#FFFFFF', 0.14)), rim = col(mix(c.accent, '#FFFFFF', 0.5));
        const wide = (v: number): number => 0.56 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, v * 0.985 + 0.004))), 0.7) * (0.72 + 0.32 * smooth(0, 0.5, v)) + 0.004;
        for (let j = 0; j <= V; j++) {
          const v = (1 - Math.cos((j / V) * Math.PI)) / 2 * 0.5 + (j / V) * 0.5, a = 1.2 - v * 2.95, row: V3[] = [];
          for (let i = 0; i <= U; i++) {
            const u = 1 - (i / U) * 2, edge = Math.max(Math.abs(u), 1 - smooth(0, 0.05, v), 1 - smooth(0, 0.05, 1 - v));
            // rows of plates, each row half a plate to the side of the last
            const q = v * 9, n = Math.floor(q), x = u * (3.4 + 0 * n) + (n % 2) * 0.5, net = Math.min(Math.abs(q - n), 1 - Math.abs(q - n), Math.min(x - Math.floor(x), 1 - (x - Math.floor(x))) * 1.6), k = smooth(0.03, 0.2, net) * (1 - smooth(0.82, 0.9, edge));
            row.push(H.D(u * wide(v), Math.cos(a), Math.sin(a), (H.hat ? 0.002 : 0.011 + 0.0045 * k) - 0.02 * Math.pow(edge, 14)));
            paint.push(lo.clone().lerp(hi, k).lerp(rim, smooth(0.84, 0.92, edge)));
          }
          rows.push(row);
        }
        let i = 0; g.add(surface(rows, false), { c: { fn: () => paint[i++]! } });
      }
      // crystals that grew beside his ear
      if (!H.hat && !H.hood) ([[0.3, 0.84, 0.36, 0.082, 0.024, '#E85C97', '#FFC2DC', -0.1], [0.45, 0.76, 0.3, 0.056, 0.02, '#F29A2E', '#FFE79A', -0.5], [0.2, 0.88, 0.5, 0.05, 0.018, '#2FB9A8', '#BDF6EC', 0.24]] as const).forEach(([x, y, z, h, r, a, b, lean], i) =>
        crystal(g, { h, r, c: [a, b], at: H.D(x, y, z, 0.002), rot: [0.3, 0, lean], seed: 5 + i, gem: 2, glow: 0.8 }));
    },
    torsoExtras(g, c) {
      // his armour: a shield at the shoulders, folds in the middle, a shield at the hips; each one stands over the next
      const at = radiusAt(TORSO_LINE), bands = [[0.45, 0.318], [0.326, 0.27], [0.278, 0.222], [0.23, 0.174], [0.182, 0.088]] as const;
      const lo = col(shade(c.accent, 0.2)), rim = col(mix(c.accent, '#FFFFFF', 0.52));
      bands.forEach(([top, low], b) => {
        const shield = b === 0 || b === bands.length - 1, U = 36, V = shield ? 12 : 6, rows: V3[][] = [], paint: THREE.Color[] = [], hi = col(mix(c.accent, '#FFFFFF', b % 2 ? 0.22 : 0.1));
        for (let j = 0; j <= V + 2; j++) {
          const v = Math.min(1, j / V), under = Math.max(0, j - V), y = top + (low - top) * v, row: V3[] = [], A = 1.62 - 0.52 * smooth(0.2, 0.44, y);
          for (let i = 0; i <= U; i++) {
            const u = 1 - (i / U) * 2, a = u * A, e = Math.abs(u), back = Math.max(0, Math.cos(a)), hump = 0.052 * back * back * Math.sin(Math.PI * Math.min(1, Math.max(0, (0.47 - y) / 0.42)));
            const q = v * 3, n = Math.floor(q * 0.999), x = u * 5 + (n % 2) * 0.5, side = Math.min(x - Math.floor(x), 1 - (x - Math.floor(x)));
            const k = shield ? smooth(0.03, 0.16, Math.min(q - n, 1 - q + n, side * 1.4)) : smooth(0.02, 0.14, Math.min((u * 7) - Math.floor(u * 7), 1 - (u * 7) + Math.floor(u * 7)));
            const lift = (0.01 + hump + 0.013 * Math.pow(v, 1.4) + 0.003 * k) * (1 - 0.0 * e) - 0.03 * Math.pow(e, 16) - under * 0.012, r = at(y) + lift;
            row.push([Math.sin(a) * r, y - under * 0.002, -Math.cos(a) * r * 0.92]);
            paint.push(lo.clone().lerp(hi, k).lerp(rim, Math.max(smooth(0.78, 0.92, v), smooth(0.88, 0.95, e)) * (under ? 0.6 : 1)));
          }
          rows.push(row);
        }
        let i = 0; g.add(surface(rows, false), { c: { fn: () => paint[i++]! } });
      });
      // and two bunches on it
      ([[0.62, 0.345, 0.1, 0.03, '#2FB9A8', '#BDF6EC', -0.62], [0.36, 0.36, 0.066, 0.024, '#E85C97', '#FFC2DC', -0.36], [0.86, 0.3, 0.06, 0.022, '#F29A2E', '#FFE79A', -0.9], [-0.56, 0.2, 0.076, 0.026, '#F29A2E', '#FFE79A', 0.55], [-0.8, 0.17, 0.05, 0.02, '#E85C97', '#FFC2DC', 0.8]] as const).forEach(([a, y, h, r, p, q, lean], i) => {
        const R = at(y) + 0.03 + 0.05 * Math.cos(a) ** 2;
        crystal(g, { h, r, c: [p, q], at: [Math.sin(a) * R, y, -Math.cos(a) * R * 0.92], rot: [-0.95, 0, lean], seed: 11 + i, gem: 2, glow: 0.8 });
      });
    },
  }),

  // ── the pets of Mi mascota ──
  // A round little body under a big head. `c.stage` = just hatched, growing, grown: what is new each time is easy to see.

  /** Chick: a ball of down; first one curl, then its three feathers, and at last a soft comb and a proud tail. */
  pollito: base({
    scale: 0.56,
    body: { w: 1.14, h: 0.76 },
    head: { a: 0.302, b: 0.28, c: 0.284, y: 0.2, z: 0.012 },
    face: { eyeX: 0.127, eyeY: -0.008, eyeS: 1.02, blushX: 0.198, blushY: -0.072, noseY: -0.05, mouthY: -0.1 },
    nose: 'none', mouth: 'none', fur: 1.5,
    belly: [0.2, 0.128, 0.115],
    hat: { s: 1, dy: 0 },
    tail(g, c) {
      const n = c.stage > 1 ? 2 : 1, len = [0.066, 0.09, 0.15][c.stage] ?? 0.09;
      for (const i of n > 1 ? [-2, 2, -1, 1, 0] : [-1, 1, 0]) plume(g, [i * 0.012, -0.012, 0], [-0.62 - Math.abs(i) * 0.06, 0, -i * (n > 1 ? 0.33 : 0.42)], 0.016 + len * 0.2, len * (1 - Math.abs(i) * 0.09), c.stage > 1 ? { y: [shade(c.fur, 0.05), mix(c.fur, c.accent, i ? 0.62 : 0.4)] } : shade(c.fur, 0.04), c.f * 0.5, 0.3);
      return { at: [0, 0.18, -0.168] };
    },
    headExtras(g, c, H) {
      beak(g, c, H, { y: -0.058, w: 0.05, h: 0.034, len: 0.066 });
      if (H.hat) return;
      if (c.stage === 0) { curl(g, c, H, shade(c.fur, 0.04), 0.9); return; }
      const t = H.D(0, 1, 0.06, -0.02);
      if (c.stage === 1) for (const [i, len] of [[-1, 0.082], [1, 0.082], [0, 0.112]] as const) plume(g, [t[0] + i * 0.012, t[1] - 0.004, t[2] - Math.abs(i) * 0.006], [-0.34, 0, -i * 0.56], 0.0225, len, { y: [c.fur, mix(c.fur, '#FFFFFF', 0.2)] }, c.f * 0.55);
      else {
        const red = mix(c.accent, '#FF6B7E', 0.68);
        for (const [z, r, up] of [[0.36, 0.03, 0.012], [0.1, 0.039, 0.02], [-0.2, 0.031, 0.01]] as const) g.ball(1, { at: H.D(0, 1, z, up), s: [0.02, r, r * 0.92], c: { y: [shade(red, 0.12), red] } }, 14);
      }
    },
    arm(side, g, c) {
      const end = c.stage > 1 ? mix(c.fur, c.accent, 0.5) : shade(c.fur, 0.09);
      for (let i = 2; i >= 0; i--) g.ball(1, { at: [side * 0.022, -0.128 + i * 0.016, -0.004 - i * 0.03], rot: [0.12 + i * 0.3, 0, side * 0.16], s: [0.017, 0.05, 0.024], c: end, fuzz: c.f * 0.5 }, 12);
      g.ball(1, { at: [side * 0.012, -0.062, 0], rot: [0.12, 0, side * 0.14], s: [0.034, 0.088, 0.062], c: { y: [shade(c.fur, 0.1), c.fur] }, fuzz: c.f }, 16);
    },
    leg(_side, g, c) { claw(g, c, 0.018, 1.1); },
  }),

  /** Dragon cub: a short snout, a plated tummy and wings that beat; its horns and wings grow with it. */
  dragoncito: base({
    scale: 0.56,
    body: { w: 1.12, h: 0.78 },
    head: { a: 0.3, b: 0.266, c: 0.272, y: 0.204, z: 0.012 },
    face: { eyeX: 0.13, eyeY: 0.018, eyeS: 0.96, blushX: 0.202, blushY: -0.062, noseY: -0.03, mouthY: -0.098 },
    muzzle: { w: 0.104, h: 0.064, y: -0.074, d: 0.058, c: 'mix' },
    nose: 'none', mouth: 'smile', fur: 0,
    belly: [0.21, 0.118, 0.128],
    hat: { s: 1, dy: 0 },
    wag: true,
    earFlop: 'side',
    ear(side, g, c, H) {
      // a fin with two soft points
      const k = 0.86 + c.stage * 0.12, path = new THREE.SplineCurve(([[-0.03, -0.01], [-0.05, 0.04], [-0.054, 0.094], [-0.036, 0.132], [-0.012, 0.112], [0.006, 0.1], [0.03, 0.106], [0.03, 0.078], [0.028, 0.062], [0.05, 0.046], [0.036, -0.01]] as [number, number][]).map(([x, y]) => new THREE.Vector2(side * x * k, y * k))).getPoints(34);
      g.extrude(path.map(q => [q.x, q.y]), 0.024, { c: { y: [c.fur, c.accent] } }, 0.01, 5);
      return { at: H.D(side * 0.93, 0.3, -0.04, -0.02), rot: [0, side * 0.3, -side * 1.05] };
    },
    headExtras(g, c, H) {
      const horn = mix(c.belly, '#FFFFFF', 0.25), tip = mix(horn, c.accent, 0.42);
      for (const s of [-1, 1]) g.ball(1, { at: H.F(s * 0.032, -0.046, 0.001), s: [0.0105, 0.0078, 0.006], c: mix(c.furLo, c.dark, 0.5) }, 8);
      if (!H.hat) for (const s of [-1, 1]) {
        const at = H.D(s * 0.4, 0.9, 0.12, -0.02);
        if (c.stage === 0) g.ball(1, { at, s: [0.032, 0.036, 0.032], c: { y: [horn, tip] } }, 12);
        else { const h = c.stage > 1 ? 0.15 : 0.1; g.taper([at, [at[0] + s * 0.02, at[1] + h * 0.55, at[2] - 0.012], [at[0] + s * (c.stage > 1 ? 0.012 : 0.03), at[1] + h, at[2] - h * 0.42]], t => 0.036 * (1 - t) ** 0.7 + 0.004, { c: { fn: p => col(horn).clone().lerp(col(tip), Math.min(1, Math.max(0, (p.y - at[1]) / h))) } }, 10, 12); }
      }
      // soft scales down the back of the head, more of them each time
      for (let i = 0; i < 2 + c.stage; i++) {
        const h = (0.07 + c.stage * 0.012) * (1 - i * 0.1);
        g.ball(1, { at: H.D(0, 0.94 - i * 0.4, -0.34 - i * 0.34, h * 0.12), rot: [-0.42 - i * 0.46, 0, 0], s: [0.022, h * 0.62, 0.042], c: { y: [shade(c.accent, 0.08), c.accent] } }, 12);
      }
    },
    tail(g, c) {
      const path: V3[] = [[0, 0, 0], [0, -0.03, -0.1], [0, -0.005, -0.21], [0, 0.085, -0.27]];
      g.taper(path, t => 0.056 - 0.032 * t, { c: c.fur }, 14, 10);
      g.heart(0.1 + c.stage * 0.014, 0.034, { at: [0, 0.146, -0.292], rot: [-0.45, 0, Math.PI], c: { y: [c.accent, mix(c.accent, '#FFFFFF', 0.2)] } });
      for (let i = 0; i < 2; i++) g.ball(1, { at: [0, 0.03 - i * 0.02, -0.07 - i * 0.072], rot: [-0.4, 0, 0], s: [0.015, 0.03 - i * 0.004, 0.024], c: c.accent }, 9);
      return { at: [0, 0.15, -0.16] };
    },
    torsoExtras(g, c) {
      // the plates of its tummy
      const at = radiusAt(TORSO_LINE), line = shade(c.belly, 0.13);
      for (const [y, w] of [[0.285, 0.074], [0.238, 0.098], [0.19, 0.104], [0.144, 0.088]] as const) {
        const path: V3[] = [-1, -0.5, 0, 0.5, 1].map(u => { const x = u * w, yy = y - 0.01 * (1 - u * u), r = at(yy) + 0.0015; return [x, yy, 0.9 * Math.sqrt(Math.max(0, r * r - x * x))]; });
        g.tube(path, 0.0036, { c: line }, 12, 5);
      }
    },
    wing(side, g, c) {
      const k = [0.72, 1, 1.24][c.stage] ?? 1, skin = mix(c.accent, '#FFFFFF', 0.34), P = (x: number, y: number): [number, number] => [side * x * k, y * k];
      // the skin: three scallops between the fingers
      const top: [number, number][] = [[0, 0.01], [0.05, 0.09], [0.11, 0.15], [0.19, 0.176], [0.285, 0.166]], ends: [number, number][] = [[0.285, 0.166], [0.292, 0.012], [0.196, -0.06], [0.09, -0.074], [0, -0.05]];
      const line: [number, number][] = [...top];
      for (let i = 0; i < ends.length - 1; i++) {
        const [ax, ay] = ends[i], [bx, by] = ends[i + 1], mx = (ax + bx) / 2, my = (ay + by) / 2, l = Math.hypot(mx - 0.1, my - 0.13), d = i === 3 ? 0.006 : 0.036;
        for (let q = 1; q <= 6; q++) { const t = q / 6, b = 4 * t * (1 - t) * d; line.push([ax + (bx - ax) * t - ((mx - 0.1) / l) * b, ay + (by - ay) * t - ((my - 0.13) / l) * b]); }
      }
      g.extrude(line.map(([x, y]) => P(x, y)), 0.012, { c: { fn: p => col(skin).clone().lerp(col(c.accent), Math.min(1, Math.max(0, Math.abs(p.x) / (0.3 * k)) ** 2 * 0.7)) } }, 0.004, 4);
      // the arm of the wing and its fingers
      const rib = (pts: [number, number][], r: number): void => { g.taper(pts.map(([x, y]) => { const q = P(x, y); return [q[0], q[1], 0.004] as V3; }), t => r * (1 - 0.6 * t) * k, { c: c.fur }, 10, 8); };
      rib([[0, 0], [0.05, 0.088], [0.11, 0.15]], 0.021); rib([[0.105, 0.147], [0.19, 0.178], [0.292, 0.166]], 0.016);
      rib([[0.108, 0.148], [0.21, 0.1], [0.292, 0.014]], 0.0115); rib([[0.106, 0.146], [0.16, 0.05], [0.196, -0.056]], 0.0105);
      g.ball(0.02 * k, { at: [side * 0.108 * k, 0.15 * k, 0.004], c: c.fur }, 10);
      return { at: [side * 0.062, 0.335, -0.142], rot: [0.05, side * 0.36, side * 0.05] };
    },
  }),

  /** Penguin chick: a pale face under a darker cap, flippers and flat feet; grown, it combs two golden brows. */
  pinguinito: base({
    scale: 0.56,
    body: { w: 1.16, h: 0.78 },
    head: { a: 0.3, b: 0.272, c: 0.278, y: 0.2, z: 0.012 },
    face: { eyeX: 0.12, eyeY: -0.008, eyeS: 0.98, blushX: 0.19, blushY: -0.074, noseY: -0.05, mouthY: -0.1 },
    nose: 'none', mouth: 'none', fur: 1.05,
    belly: [0.205, 0.148, 0.146],
    hat: { s: 1, dy: 0 },
    skullPaint(dx, dy, dz) {
      // the pale face: a heart, the cap dipping to a point between the eyes
      const u = Math.abs(dx);
      const top = 0.2 + 0.25 * Math.sin(Math.min(1, u / 0.36) * Math.PI / 2);
      return (1 - smooth(top - 0.05, top + 0.07, dy)) * (1 - smooth(0.6, 0.8, u)) * smooth(0.04, 0.3, dz);
    },
    tail(g, c) {
      for (const i of [-1, 1, 0]) plume(g, [i * 0.016, 0, -0.012], [-1.7, 0, -i * 0.3], 0.026, 0.05, shade(c.fur, 0.06), c.f * 0.6);
      return { at: [0, 0.12, -0.17] };
    },
    headExtras(g, c, H) {
      beak(g, c, H, { y: -0.062, w: 0.045, h: 0.03, len: 0.068 });
      if (c.stage < 2) { curl(g, c, H, mix(c.fur, '#FFFFFF', 0.12), c.stage ? 0.9 : 0.66); return; }
      const gold = mix(c.accent, '#FFE27A', 0.7);
      // they start over the eyes, lie along the sides of the head and lift at the end
      for (const s of [-1, 1]) for (const [up, len, r] of [[0, 1, 0.021], [0.14, 0.8, 0.017]] as const) {
        const a = H.P(s * 0.1, 0.098 + up * 0.12, 0), b = H.D(s * 0.72, 0.56 + up, 0.5, 0.008), e = H.D(s * 0.95, 0.5 + up, -0.02, 0.012), z = H.D(s * 0.98, 0.52 + up * 1.4, -0.42 * len, 0.055 * len);
        lock(g, [a, b, e, z], r, { c: { fn: () => col(gold) }, fuzz: c.f * 0.5 }, 16);
      }
    },
    arm(side, g, c) {
      // a flipper
      g.blade([[0, 0.022, 0], [side * 0.026, -0.066, -0.004], [side * 0.044, -0.158, -0.012]], t => 0.064 * Math.sin(Math.PI * (0.3 + t * 0.62)), 0.026, { c: { y: [shade(c.fur, 0.12), c.fur] }, fuzz: c.f * 0.8 }, 12, [1, 0, 0]);
    },
    leg(_side, g, c) {
      const lo = shade(c.accent, 0.12);
      g.cyl(0.026, 0.026, 0.05, { at: [0, -0.06, 0], c: c.accent }, 10);
      g.ball(1, { at: [0, -0.108, 0.034], s: [0.05, 0.02, 0.056], c: { y: [lo, c.accent] } }, 12);
      for (const i of [-1, 0, 1]) g.ball(1, { at: [i * 0.03, -0.11, 0.08 - Math.abs(i) * 0.012], rot: [0, i * 0.35, 0], s: [0.019, 0.018, 0.032], c: { y: [lo, c.accent] } }, 10);
    },
  }),

  /** Froglet: eyes up on two domes, a big smile and round toes; it loses its tadpole's tail and at last wears a water lily. */
  ranita: base({
    scale: 0.56,
    body: { w: 1.16, h: 0.76 },
    head: { a: 0.322, b: 0.232, c: 0.27, y: 0.186, z: 0.012 },
    face: { eyeX: 0.156, eyeY: 0.166, eyeS: 1.12, blushX: 0.222, blushY: 0.0, noseY: -0.004, mouthY: -0.05 },
    domes: [-1, 1].map(s => ({ x: s * 0.156, y: 0.162, z: 0.092, r: 0.112 })),
    nose: 'none', mouth: 'grin', fur: 0,
    belly: [0.205, 0.136, 0.14],
    hat: { s: 0.8, dy: 0.05, dz: -0.074, tilt: 0.36 }, // behind its eyes, never over them
    skullPaint(dx, dy, dz) {
      // pale chin and throat
      return smooth(-0.24, -0.5, dy) * smooth(-0.2, 0.3, dz) * (1 - smooth(0.72, 0.95, Math.abs(dx)));
    },
    headExtras(g, c, H) {
      for (const s of [-1, 1]) g.ball(0.112, { at: [s * 0.156, H.cy + 0.162, H.cz + 0.092], c: { y: [c.fur, mix(c.fur, '#FFFFFF', 0.14)] } }, 26);
      for (const s of [-1, 1]) g.ball(1, { at: H.P(s * 0.024, 0.034, 0.0005), s: [0.0075, 0.0055, 0.004], c: mix(c.furLo, c.dark, 0.5) }, 8);
      // freckles behind the eyes
      const dot = shade(c.fur, 0.24);
      for (const [x, y, z, r] of [[0.1, 0.98, -0.32, 0.034], [-0.42, 0.78, -0.5, 0.026], [0.5, 0.66, -0.6, 0.022], [-0.06, 0.6, -0.84, 0.03]] as const) {
        const p = H.D(x, y, z, -0.001), n = new THREE.Vector3(x / H.a, y / H.b, z / H.c).normalize();
        g.ball(1, { at: p, q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n), s: [r, r * 0.86, 0.004], c: dot }, 12);
      }
      if (c.stage < 2 || H.hat) return;
      // the lily
      const f = new Geo(), petal = mix(c.accent, '#FFFFFF', 0.46);
      for (const [n, len, up, k] of [[7, 0.062, 0.5, 0], [6, 0.05, 1.02, 0.5]] as const) for (let i = 0; i < n; i++) {
        const a = ((i + k) / n) * Math.PI * 2, q = new Geo();
        q.ball(1, { at: [0, len * 0.6, 0], s: [0.021, len * 0.62, 0.0085], c: { y: [mix(petal, c.accent, 0.5), petal] } }, 10);
        f.merge(q, { q: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 - up, a, 0, 'YXZ')) });
      }
      f.ball(0.02, { at: [0, 0.016, 0], c: '#FFD65E' }, 10);
      g.merge(f, { at: H.D(0.02, 1, -0.02, 0.004), rot: [0.16, 0, -0.12] });
    },
    tail(g, c) {
      // what is left of the tadpole's
      const k = [1.7, 1, 0.8][c.stage] ?? 1;
      g.taper([[0, 0, 0.02], [0, -0.006, -0.03 * k], [0, 0.012 * k, -0.066 * k]], t => 0.04 * (1 - t) + 0.006, { c: c.fur, s: [0.8, 1, 1] }, 8, 9);
      return { at: [0, 0.13, -0.17] };
    },
    torsoExtras(g, c) {
      // haunches, ready to jump
      for (const s of [-1, 1]) g.ball(1, { at: [s * 0.142, 0.13, -0.03], rot: [0.3, 0, s * 0.2], s: [0.062, 0.074, 0.086], c: { y: [c.furLo, c.fur] } }, 16);
    },
    arm(side, g, c) {
      g.turned([[0, -0.166], [0.03, -0.162], [0.04, -0.138], [0.036, -0.09], [0.04, -0.03], [0.036, 0.014], [0, 0.032]], { c: { y: [shade(c.fur, 0.08), c.fur] } }, 14, 3);
      for (let i = -1; i <= 1; i++) g.ball(0.0215, { at: [side * 0.002, -0.168 + Math.abs(i) * 0.008, i * 0.03 + 0.008], c: c.accent }, 10);
    },
    leg(_side, g, c) {
      g.turned([[0, -0.1], [0.044, -0.098], [0.054, -0.08], [0.052, -0.04], [0.048, 0.0], [0.042, 0.03], [0, 0.04]], { c: c.fur }, 12, 3);
      g.ball(1, { at: [0, -0.108, 0.036], s: [0.066, 0.022, 0.082], c: { y: [shade(c.fur, 0.08), c.fur] } }, 14);
      for (let i = -1; i <= 1; i++) g.ball(1, { at: [i * 0.042, -0.106, 0.108 - Math.abs(i) * 0.02], s: [0.027, 0.023, 0.027], c: c.accent }, 10);
    },
  }),
};
