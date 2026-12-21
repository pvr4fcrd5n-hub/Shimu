/**
 * Species definitions for the critter rig: proportions, face layout and the species-specific
 * parts (ears, tail, muzzle, markings). All original designs in the Shimu toy style:
 * big round head, eyes far apart, blush, two-tone fur.
 *
 * Coordinates: the critter faces +z; +x is the critter's left (the viewer's right).
 */
import * as THREE from 'three';
import type { AnySpeciesId } from '../../core/types';
import { Geo, type V3 } from '../kit/geo';
import { mix, shade, type ColorLike } from '../kit/palette';

export interface Cols { fur: ColorLike; belly: ColorLike; accent: ColorLike; dark: ColorLike; furLo: ColorLike }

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
  noseColor?: 'dark' | 'pink' | 'accent';
  mouth: 'smile' | 'w' | 'wide' | 'none';
  /** Which colour the limbs use. */
  limbs?: 'fur' | 'accent' | 'belly';
  bellyPatch?: boolean;
  /** Hat fit: scale and vertical nudge. */
  hat: { s: number; dy: number };
  /** How ears react to motion: flop back (upright ears) or swing sideways (hanging ears). */
  earFlop?: 'back' | 'side';
  /** Two-tone head: weight (0..1) of the belly colour for a skull direction (unit vector from the centre). */
  skullPaint?(dx: number, dy: number, dz: number, marking?: string): number;
  /** Extra static geometry merged into the head (cheeks, markings, horn, beak…). */
  headExtras?(g: Geo, c: Cols, H: HeadCtx, marking?: string): void;
  /** One ear in ear-local space (base at origin, pointing +y). Returns where it sits on the head. */
  ear?(side: 1 | -1, g: Geo, c: Cols, H: HeadCtx): PartPlace | null;
  /** Tail in tail-local space (base at origin, growing toward -z). Returns its place on the body. */
  tail?(g: Geo, c: Cols, marking?: string): PartPlace | null;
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

/** Pointy ear (cat/fox): a soft cone, flattened, with an inner triangle facing front. */
function pointyEar(g: Geo, c: Cols, w: number, h: number, tip?: ColorLike): void {
  g.turned([[w, 0], [w * 0.94, h * 0.22], [w * 0.62, h * 0.62], [w * 0.22, h * 0.93], [0, h]], { s: [1, 1, 0.52], c: c.fur }, 14, 3);
  if (tip) g.turned([[w * 0.56, h * 0.6], [w * 0.36, h * 0.8], [w * 0.16, h * 0.96], [0, h * 1.02]], { s: [1.08, 1, 0.6], c: tip }, 14, 3);
  g.turned([[w * 0.62, 0.0], [w * 0.52, h * 0.24], [w * 0.26, h * 0.58], [0, h * 0.76]], { at: [0, 0.01, w * 0.43], rot: [-0.09, 0, 0], s: [1, 1, 0.26], c: c.belly }, 12, 3);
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
      pointyEar(g, c, 0.108, 0.185);
      return { at: H.D(side * 0.58, 0.78, 0.02, -0.04), rot: [-0.05, side * 0.2, -side * 0.42] };
    },
    tail(g, c, marking) {
      const path: V3[] = [[0, 0, 0], [0, 0.02, -0.12], [0.04, 0.16, -0.2], [0.08, 0.32, -0.16], [0.05, 0.4, -0.08]];
      g.taper(path, t => 0.036 - 0.004 * t, { c: c.fur }, 14, 8);
      g.ball(0.042, { at: [0.05, 0.405, -0.075], c: marking === 'socks' ? c.belly : c.accent }, 10);
      return { at: [0, 0.17, -0.15] };
    },
    headExtras(g, c, H, marking) {
      if (marking === 'stripes') for (let i = -1; i <= 1; i++) {
        g.ball(1, { at: H.P(i * 0.062, 0.168 - Math.abs(i) * 0.018, 0.0), q: H.Q(i * 0.062, 0.168), s: [0.015, 0.05 - Math.abs(i) * 0.012, 0.007], c: c.accent }, 8);
      }
      if (marking === 'patch') g.ball(1, { at: H.P(0.12, -0.012, -0.008), q: H.Q(0.12, -0.012), s: [0.088, 0.095, 0.016], c: c.accent }, 14);
    },
  }),

  conejito: base({
    nose: 'tri', noseColor: 'pink', mouth: 'w',
    ear(side, g, c, H) {
      g.ball(1, { at: [0, 0.2, 0], s: [0.064, 0.215, 0.038], c: c.fur }, 14);
      g.ball(1, { at: [0, 0.205, 0.024], s: [0.035, 0.165, 0.02], c: c.belly }, 12);
      return { at: H.D(side * 0.36, 0.92, -0.04, -0.05), rot: [-0.05, 0, -side * 0.2] };
    },
    tail(g, c) {
      g.ball(0.075, { at: [0, 0, -0.03], c: c.belly }, 12);
      return { at: [0, 0.15, -0.16] };
    },
    headExtras(g, _c, H) {
      // two little teeth
      g.box(0.024, 0.02, 0.01, { at: H.F(0, -0.118, 0.003), c: '#FFFFFF' }, 0.004);
    },
  }),

  osito: base({
    nose: 'wide', mouth: 'smile',
    face: { eyeX: 0.122, eyeY: -0.016, eyeS: 0.95, blushX: 0.186, blushY: -0.084, noseY: -0.058, mouthY: -0.1 },
    muzzle: { w: 0.086, h: 0.062, y: -0.08, d: 0.05 },
    ear(side, g, c, H) {
      g.ball(0.08, { at: [0, 0.03, 0], s: [1, 1, 0.62], c: c.fur }, 14);
      g.ball(0.048, { at: [0, 0.034, 0.031], s: [1, 1, 0.42], c: c.belly }, 12);
      return { at: H.D(side * 0.7, 0.72, 0.03, -0.012), rot: [0, 0, -side * 0.5] };
    },
    tail(g, c) {
      g.ball(0.05, { at: [0, 0, -0.02], c: c.fur }, 10);
      return { at: [0, 0.16, -0.165] };
    },
  }),

  zorrito: base({
    nose: 'dot', mouth: 'smile',
    muzzle: { w: 0.105, h: 0.066, y: -0.086, d: 0.05 },
    ear(side, g, c, H) {
      pointyEar(g, c, 0.118, 0.235, c.accent);
      return { at: H.D(side * 0.6, 0.76, 0.02, -0.045), rot: [-0.05, side * 0.2, -side * 0.45] };
    },
    tail(g, c) {
      const path: V3[] = [[0, 0, 0], [0, 0.05, -0.12], [0, 0.2, -0.24], [0, 0.4, -0.24]];
      g.taper(path, t => 0.045 + 0.075 * Math.sin(Math.PI * Math.min(1, t * 1.15)), { c: c.fur }, 14, 12, false);
      g.ball(1, { at: [0, 0.425, -0.236], s: [0.066, 0.088, 0.066], c: c.belly }, 12);
      return { at: [0, 0.17, -0.15] };
    },
    skullPaint(dx, dy, dz) {
      // white chin and cheeks
      return smooth(-0.16, -0.34, dy + 0.1 * Math.abs(dx)) * smooth(-0.1, 0.25, dz);
    },
  }),

  ajolote: base({
    head: { a: 0.325, b: 0.242, c: 0.262, y: 0.2, z: 0.012 },
    face: { eyeX: 0.148, eyeY: -0.004, eyeS: 0.84, blushX: 0.202, blushY: -0.07, noseY: -0.05, mouthY: -0.062 },
    nose: 'none', mouth: 'wide',
    hat: { s: 1.04, dy: -0.01 },
    ear(side, g, c, H) {
      // three feathery gills
      for (let i = 0; i < 3; i++) {
        const ang = (i - 1) * 0.62;
        const len = i === 1 ? 0.2 : 0.165;
        const sx = Math.sin(ang), cx = Math.cos(ang);
        g.taper([[0, 0, 0], [sx * len * 0.5, cx * len * 0.55, 0], [sx * len, cx * len, 0]], t => 0.03 - 0.013 * t, { c: { y: [mix(c.accent, c.fur, 0.3), c.accent] } }, 6, 8);
        for (let k = 1; k <= 3; k++) {
          const t = k / 3.5;
          for (const s2 of [-1, 1]) g.ball(0.02, { at: [sx * len * t + cx * 0.032 * s2, cx * len * t - sx * 0.032 * s2, 0], c: mix(c.accent, '#FFFFFF', 0.22) }, 7);
        }
      }
      return { at: H.D(side * 0.98, 0.1, -0.1, -0.03), rot: [0, 0, -side * 1.25] };
    },
    tail(g, c) {
      g.blade([[0, 0, 0], [0, 0.0, -0.14], [0, 0.03, -0.28], [0, 0.09, -0.36]], t => 0.085 - 0.06 * t, 0.028, { c: c.fur }, 8, [1, 0, 0]);
      g.blade([[0, 0.06, -0.04], [0, 0.085, -0.16], [0, 0.11, -0.28], [0, 0.14, -0.35]], t => 0.035 * Math.sin(Math.PI * (0.15 + t * 0.8)), 0.012, { c: c.accent }, 6, [1, 0, 0]);
      return { at: [0, 0.14, -0.15] };
    },
    headExtras(g, c, H) {
      // freckles
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
        g.ball(1, { at: H.P(s * (0.2 + (i % 2) * 0.03), -0.03 + (i - 1) * 0.022, 0.0), s: 0.009, c: mix(c.fur, c.accent, 0.65) }, 6);
      }
    },
  }),

  perrito: base({
    nose: 'wide', mouth: 'smile', wag: true, earFlop: 'side',
    face: { eyeX: 0.12, eyeY: -0.018, eyeS: 1, blushX: 0.186, blushY: -0.086, noseY: -0.056, mouthY: -0.1 },
    muzzle: { w: 0.09, h: 0.064, y: -0.08, d: 0.052 },
    ear(side, g, c, H) {
      // floppy ear hanging down the side
      g.ball(1, { at: [0, -0.105, 0], s: [0.072, 0.135, 0.042], c: c.accent }, 14);
      return { at: H.D(side * 0.78, 0.64, 0.0, -0.008), rot: [0, 0, side * 0.3] };
    },
    tail(g, c) {
      g.taper([[0, 0, 0], [0, 0.04, -0.09], [0, 0.14, -0.13], [0, 0.22, -0.1]], t => 0.034 - 0.012 * t, { c: c.fur }, 8, 8);
      return { at: [0, 0.17, -0.155] };
    },
    headExtras(g, c, H, marking) {
      if (marking === 'patch') g.ball(1, { at: H.P(-0.12, -0.01, -0.008), q: H.Q(-0.12, -0.01), s: [0.088, 0.095, 0.016], c: c.accent }, 14);
    },
  }),

  panda: base({
    nose: 'wide', mouth: 'smile', limbs: 'accent', bellyPatch: false,
    face: { eyeX: 0.118, eyeY: -0.02, eyeS: 0.9, blushX: 0.192, blushY: -0.098, noseY: -0.06, mouthY: -0.102 },
    muzzle: { w: 0.08, h: 0.056, y: -0.082, d: 0.044, c: 'fur' },
    ear(side, g, c, H) {
      g.ball(0.082, { at: [0, 0.03, 0], s: [1, 1, 0.62], c: c.accent }, 14);
      return { at: H.D(side * 0.7, 0.72, 0.03, -0.012), rot: [0, 0, -side * 0.5] };
    },
    tail(g, c) {
      g.ball(0.05, { at: [0, 0, -0.02], c: c.fur }, 10);
      return { at: [0, 0.16, -0.165] };
    },
    headExtras(g, c, H) {
      for (const s of [-1, 1]) {
        const q = H.Q(s * 0.122, -0.026).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, s * 0.5)));
        g.ball(1, { at: H.P(s * 0.124, -0.03, -0.009), q, s: [0.064, 0.082, 0.016], c: c.accent }, 14);
      }
    },
    torsoExtras(g, c) {
      // dark shoulder band
      g.turned([[0.172, 0.325], [0.142, 0.39], [0.108, 0.445], [0.082, 0.48]], { s: [1.03, 1, 0.93], c: c.accent }, 20, 3);
    },
  }),

  unicornio: base({
    nose: 'none', mouth: 'smile',
    face: { eyeX: 0.124, eyeY: -0.012, eyeS: 1, blushX: 0.19, blushY: -0.08, noseY: -0.07, mouthY: -0.098 },
    muzzle: { w: 0.092, h: 0.062, y: -0.09, d: 0.046, c: 'fur' },
    hat: { s: 0.98, dy: 0 },
    ear(side, g, c, H) {
      pointyEar(g, c, 0.07, 0.15);
      return { at: H.D(side * 0.56, 0.8, -0.04, -0.035), rot: [-0.05, side * 0.2, -side * 0.42] };
    },
    tail(g, c) {
      [c.accent, ...HAIR].slice(0, 5).forEach((h, i) => {
        const dx = (i - 2) * 0.024;
        g.taper([[dx * 0.4, 0, 0], [dx, 0.05, -0.12], [dx * 1.5, -0.03, -0.21], [dx * 1.3, -0.12 - (i % 2) * 0.03, -0.18]], t => 0.036 - 0.014 * t, { c: h }, 8, 8);
      });
      return { at: [0, 0.2, -0.15] };
    },
    headExtras(g, c, H) {
      // golden spiral horn at the front of the crown
      const top = H.D(0, 0.84, 0.54, -0.02);
      const tilt = 0.36;
      g.turned([[0.043, 0], [0.039, 0.05], [0.027, 0.14], [0.011, 0.235], [0, 0.255]], { at: top, rot: [tilt, 0, 0], c: { y: ['#FFD25E', '#FFF4BE'] }, glow: 0.4 }, 12, 3);
      for (let i = 0; i < 3; i++) {
        const d = 0.04 + i * 0.055;
        g.ring(0.037 - i * 0.0095, 0.0058, { at: [top[0], top[1] + d * Math.cos(tilt), top[2] + d * Math.sin(tilt)], rot: [tilt + 0.25, 0, 0.2], c: '#FFF8DC' }, 12, 6);
      }
      // pastel mane: puffs from behind the horn over the top and down the nape, with a forelock each side
      const hair = [c.accent, ...HAIR];
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        const ang = 0.12 - t * 2.15;
        g.ball(0.074 - t * 0.012, { at: H.D(0, Math.cos(ang), Math.sin(ang), 0.022), s: [1.2, 0.9, 1], c: hair[i] }, 12);
      }
      g.ball(0.06, { at: H.D(0.3, 0.9, 0.3, 0.016), s: [1, 0.85, 1], c: hair[1] }, 10);
      g.ball(0.056, { at: H.D(-0.3, 0.9, 0.3, 0.016), s: [1, 0.85, 1], c: hair[3] }, 10);
    },
  }),

  // ───────────────── friends only ─────────────────
  tortuga: base({
    head: { a: 0.272, b: 0.25, c: 0.252, y: 0.222, z: 0.02 },
    face: { eyeX: 0.112, eyeY: 0.002, eyeS: 0.86, blushX: 0.172, blushY: -0.066, noseY: -0.03, mouthY: -0.07 },
    nose: 'none', mouth: 'wide',
    hat: { s: 0.92, dy: 0 },
    tail(g, c) {
      g.cone(0.03, 0.08, { at: [0, 0, -0.03], rot: [-1.6, 0, 0], c: c.fur }, 8);
      return { at: [0, 0.13, -0.19] };
    },
    headExtras(g, c, H) {
      for (const s of [-1, 1]) g.ball(0.0065, { at: H.P(s * 0.02, -0.032, 0.001), c: c.dark }, 6);
    },
    torsoExtras(g, c) {
      // shell on the back
      g.ball(1, { at: [0, 0.27, -0.09], s: [0.235, 0.215, 0.16], c: { y: [shade(c.accent, 0.2), c.accent] } }, 18);
      g.ring(0.2, 0.028, { at: [0, 0.27, -0.045], rot: [Math.PI / 2, 0, 0], s: [1.08, 1, 1], c: mix(c.accent, '#FFFFFF', 0.35) }, 20, 7);
      const plate = mix(c.accent, '#FFF6C8', 0.45);
      const spots: V3[] = [[0, 0.3, -0.245], [0.1, 0.36, -0.2], [-0.1, 0.36, -0.2], [0.1, 0.2, -0.2], [-0.1, 0.2, -0.2], [0, 0.42, -0.165]];
      for (const p of spots) g.ball(1, { at: p, s: [0.048, 0.048, 0.02], c: plate }, 8);
    },
  }),

  castor: base({
    nose: 'wide', mouth: 'none',
    face: { eyeX: 0.122, eyeY: -0.008, eyeS: 0.92, blushX: 0.19, blushY: -0.076, noseY: -0.052, mouthY: -0.1 },
    muzzle: { w: 0.098, h: 0.068, y: -0.078, d: 0.054 },
    ear(side, g, c, H) {
      g.ball(0.056, { at: [0, 0.02, 0], s: [1, 1, 0.6], c: c.fur }, 12);
      g.ball(0.031, { at: [0, 0.022, 0.022], s: [1, 1, 0.4], c: c.belly }, 10);
      return { at: H.D(side * 0.72, 0.7, 0.03, -0.01), rot: [0, 0, -side * 0.55] };
    },
    tail(g, c) {
      g.ball(1, { at: [0, 0.02, -0.17], rot: [0.35, 0, 0], s: [0.105, 0.028, 0.17], c: { y: [shade(c.accent, 0.1), c.accent] } }, 14);
      for (let i = 0; i < 3; i++) g.box(0.15 - i * 0.03, 0.006, 0.012, { at: [0, 0.052 + (i - 1) * 0.022, -0.17 - (i - 1) * 0.07], rot: [0.35, 0, 0], c: shade(c.accent, 0.25) }, 0.002);
      return { at: [0, 0.12, -0.14] };
    },
    headExtras(g, _c, H) {
      // two big teeth
      for (const s of [-1, 1]) g.box(0.027, 0.036, 0.012, { at: H.F(s * 0.0148, -0.118, 0.004), c: '#FFFFFF' }, 0.006);
    },
  }),

  petirrojo: base({
    head: { a: 0.285, b: 0.255, c: 0.262, y: 0.205, z: 0.012 },
    face: { eyeX: 0.118, eyeY: -0.004, eyeS: 0.9, blushX: 0.19, blushY: -0.06, noseY: -0.05, mouthY: -0.1 },
    nose: 'none', mouth: 'none',
    hat: { s: 0.95, dy: 0 },
    skullPaint(dx, dy, dz) {
      // the red breast climbs onto the chin and cheeks
      return smooth(-0.3, -0.5, dy + 0.08 * Math.abs(dx)) * smooth(-0.1, 0.25, dz);
    },
    tail(g, c) {
      for (let i = -1; i <= 1; i++) g.blade([[0, 0, 0], [i * 0.04, 0.05, -0.12], [i * 0.08, 0.12, -0.24]], t => 0.04 - 0.012 * t, 0.012, { c: i === 0 ? c.fur : shade(c.fur, 0.12) }, 5);
      return { at: [0, 0.2, -0.15] };
    },
    headExtras(g, c, H) {
      // small beak
      const p = H.P(0, -0.062, -0.004);
      g.cone(0.044, 0.09, { at: [p[0], p[1], p[2] + 0.032], rot: [Math.PI / 2, 0, 0], s: [1, 1, 0.74], c: { y: [c.accent, mix(c.accent, '#FFFFFF', 0.3)] } }, 12);
      // crest
      g.cone(0.03, 0.08, { at: H.D(0, 1, 0.1, 0.02), rot: [-0.4, 0, 0], c: c.fur }, 8);
      g.cone(0.025, 0.06, { at: H.D(0, 1, -0.12, 0.015), rot: [-0.8, 0, 0], c: c.fur }, 8);
    },
    arm(side, g, c) {
      g.blade([[0, 0.02, 0], [side * 0.02, -0.08, -0.01], [side * 0.03, -0.2, -0.03]], t => 0.066 * Math.sin(Math.PI * (0.25 + t * 0.7)), 0.022, { c: { y: [shade(c.fur, 0.15), c.fur] } }, 6, [1, 0, 0]);
    },
    leg(_side, g, c) {
      g.cyl(0.016, 0.016, 0.09, { at: [0, -0.05, 0], c: c.accent }, 6);
      g.ball(1, { at: [0, -0.092, 0.025], s: [0.05, 0.016, 0.065], c: c.accent }, 8);
    },
  }),

  capibara: base({
    head: { a: 0.3, b: 0.25, c: 0.285, y: 0.2, z: 0.025 },
    face: { eyeX: 0.138, eyeY: 0.034, eyeS: 0.78, blushX: 0.202, blushY: -0.04, noseY: -0.012, mouthY: -0.094 },
    muzzle: { w: 0.15, h: 0.108, y: -0.052, d: 0.085, c: 'mix' },
    nose: 'wide', mouth: 'smile',
    hat: { s: 1, dy: 0.01 },
    ear(side, g, c, H) {
      g.ball(0.043, { at: [0, 0.02, 0], s: [1, 1, 0.6], c: c.fur }, 10);
      g.ball(0.023, { at: [0, 0.022, 0.018], s: [1, 1, 0.4], c: c.accent }, 8);
      return { at: H.D(side * 0.56, 0.84, -0.1, -0.008), rot: [0, 0, -side * 0.4] };
    },
  }),

  mapache: base({
    nose: 'dot', mouth: 'smile',
    face: { eyeX: 0.118, eyeY: -0.018, eyeS: 0.92, blushX: 0.192, blushY: -0.094, noseY: -0.058, mouthY: -0.094 },
    muzzle: { w: 0.094, h: 0.064, y: -0.084, d: 0.052 },
    ear(side, g, c, H) {
      pointyEar(g, c, 0.092, 0.14, c.accent);
      return { at: H.D(side * 0.64, 0.74, 0.02, -0.035), rot: [-0.05, side * 0.2, -side * 0.48] };
    },
    tail(g, c) {
      const fur = mix(c.fur, c.fur, 0), ring = mix(c.accent, c.accent, 0);
      g.taper([[0, 0, 0], [0, 0.06, -0.12], [0, 0.22, -0.2], [0, 0.4, -0.16]], t => 0.045 + 0.05 * Math.sin(Math.PI * Math.min(1, t * 1.1)),
        { c: { fn: (_p, _n, t) => (Math.floor(t * 6.4) % 2 ? ring : fur) } }, 26, 12);
      return { at: [0, 0.17, -0.15] };
    },
    headExtras(g, c, H) {
      for (const s of [-1, 1]) {
        const q = H.Q(s * 0.125, -0.024).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, s * 0.3)));
        g.ball(1, { at: H.P(s * 0.128, -0.026, -0.009), q, s: [0.086, 0.06, 0.016], c: c.accent }, 14);
      }
    },
  }),

  pelicano: base({
    head: { a: 0.275, b: 0.255, c: 0.255, y: 0.215, z: 0.01 },
    face: { eyeX: 0.118, eyeY: 0.016, eyeS: 0.85, blushX: 0.19, blushY: -0.036, noseY: -0.05, mouthY: -0.1 },
    nose: 'none', mouth: 'none', bellyPatch: false,
    hat: { s: 0.92, dy: 0 },
    tail(g, c) {
      for (let i = -1; i <= 1; i++) g.blade([[0, 0, 0], [i * 0.035, 0.03, -0.09], [i * 0.07, 0.07, -0.17]], t => 0.04 - 0.012 * t, 0.012, { c: c.fur }, 5);
      return { at: [0, 0.2, -0.15] };
    },
    headExtras(g, c, H) {
      // big beak with a pouch
      const p = H.P(0, -0.056, -0.03);
      g.ball(1, { at: [0, p[1] + 0.012, p[2] + 0.12], rot: [0.12, 0, 0], s: [0.085, 0.036, 0.17], c: { y: [c.accent, mix(c.accent, '#FFFFFF', 0.2)] } }, 14);
      g.ball(1, { at: [0, p[1] - 0.045, p[2] + 0.09], rot: [0.2, 0, 0], s: [0.08, 0.062, 0.14], c: mix(c.accent, '#FFE9B8', 0.55) }, 14);
      g.ball(0.022, { at: [0, p[1], p[2] + 0.285], c: mix(c.accent, '#E8704A', 0.6) }, 8);
      // head tuft
      g.cone(0.028, 0.09, { at: H.D(0, 1, -0.2, 0.02), rot: [-0.7, 0, 0], c: c.fur }, 8);
      g.cone(0.024, 0.07, { at: H.D(0, 0.96, -0.36, 0.015), rot: [-1.1, 0, 0], c: c.fur }, 8);
    },
    arm(side, g, c) {
      g.blade([[0, 0.02, 0], [side * 0.02, -0.09, -0.01], [side * 0.03, -0.22, -0.03]], t => 0.07 * Math.sin(Math.PI * (0.25 + t * 0.7)), 0.022, { c: { y: [shade(c.fur, 0.18), c.fur] } }, 6, [1, 0, 0]);
    },
    leg(_side, g, c) {
      g.cyl(0.02, 0.02, 0.09, { at: [0, -0.05, 0], c: c.accent }, 6);
      g.ball(1, { at: [0, -0.092, 0.03], s: [0.065, 0.016, 0.08], c: c.accent }, 8);
    },
  }),

  colibri: base({
    scale: 0.6, hover: 0.95,
    head: { a: 0.27, b: 0.25, c: 0.255, y: 0.2, z: 0.01 },
    face: { eyeX: 0.118, eyeY: 0.004, eyeS: 1, blushX: 0.186, blushY: -0.056, noseY: -0.05, mouthY: -0.1 },
    nose: 'none', mouth: 'none', bellyPatch: false,
    hat: { s: 0.9, dy: 0 },
    tail(g, c) {
      for (let i = -1; i <= 1; i++) g.blade([[0, 0, 0], [i * 0.04, -0.03, -0.12], [i * 0.09, -0.08, -0.24]], t => 0.04 - 0.014 * t, 0.012, { c: i === 0 ? c.fur : shade(c.fur, 0.15) }, 5);
      return { at: [0, 0.2, -0.14] };
    },
    headExtras(g, c, H) {
      const p = H.P(0, -0.036, -0.004);
      g.cone(0.022, 0.26, { at: [p[0], p[1], p[2] + 0.125], rot: [Math.PI / 2, 0, 0], c: c.dark }, 8);
      g.ball(1, { at: H.P(0, -0.16, -0.05), s: [0.17, 0.1, 0.08], c: c.accent }, 14);
    },
    torsoExtras(g, c) {
      g.ball(1, { at: [0, 0.3, 0.07], s: [0.14, 0.15, 0.11], c: c.belly }, 14);
    },
    arm(side, g, c) {
      g.blade([[0, 0, 0], [side * 0.14, 0.03, -0.02], [side * 0.3, 0.02, -0.06]], t => 0.085 * Math.sin(Math.PI * (0.2 + t * 0.75)), 0.012, { c: mix(c.fur, '#FFFFFF', 0.45) }, 6, [0, 0, 1]);
    },
    leg(_side, g, c) {
      g.ball(0.03, { at: [0, -0.03, 0.01], c: c.dark }, 6);
    },
  }),

  // Lamb: fur = wool, belly = the smooth face, ears and legs. A bumpy cloud of wool puffs on the
  // crown (with a forehead tuft), cheeks, body and tail; leaf ears that droop sideways; hooves.
  borreguito: base({
    head: { a: 0.302, b: 0.262, c: 0.27, y: 0.212, z: 0.014 },
    face: { eyeX: 0.112, eyeY: -0.03, eyeS: 0.96, blushX: 0.17, blushY: -0.1, noseY: -0.074, mouthY: -0.104 },
    muzzle: { w: 0.084, h: 0.058, y: -0.088, d: 0.036, c: 'belly' },
    nose: 'tri', noseColor: 'pink', mouth: 'w',
    limbs: 'belly', bellyPatch: false, earFlop: 'side',
    hat: { s: 1.05, dy: 0.03 },
    skullPaint(dx, dy, dz) {
      // the face: a smooth warm oval on the front, from the forehead tuft down to the chin
      const e = (dx / 0.6) ** 2 + ((dy + 0.14) / 0.66) ** 2;
      return smooth(1.0, 0.82, e) * smooth(0.0, 0.32, dz);
    },
    ear(side, g, c, H) {
      // a soft leaf hanging out to the side, pink inside
      g.ball(1, { at: [0, -0.1, 0], s: [0.054, 0.112, 0.03], c: c.belly }, 12);
      g.ball(1, { at: [0, -0.104, 0.019], s: [0.032, 0.078, 0.018], c: LAMB_EAR }, 10);
      return { at: H.D(side * 0.86, 0.42, 0.12, -0.015), rot: [0.1, side * 0.15, side * 1.12] };
    },
    tail(g, c) {
      g.ball(0.058, { at: [0, 0, -0.02], c: c.fur }, 10);
      g.ball(0.04, { at: [0.03, 0.035, -0.05], c: c.fur }, 7);
      g.ball(0.038, { at: [-0.032, 0.025, -0.05], c: c.fur }, 7);
      return { at: [0, 0.17, -0.165] };
    },
    headExtras(g, c, H) {
      const wool = { y: [shade(c.fur, 0.07), c.fur] as [ColorLike, ColorLike] };
      // forehead tuft between the ears (it peeks out under a hat)
      const tuft: [number, number, number, number][] = [[0, 0.5, 0.86, 0.056], [-0.27, 0.46, 0.84, 0.046], [0.27, 0.46, 0.84, 0.046], [-0.14, 0.7, 0.68, 0.05], [0.14, 0.7, 0.68, 0.05]];
      for (const [x, y, z, r] of tuft) g.ball(r, { at: H.D(x, y, z, r * 0.25), c: wool }, 9);
      // wool cap: a bumpy crown over the top and back of the head
      const cap: [number, number, number, number][] = [[0, 0.98, 0.1, 0.07], [-0.46, 0.84, 0.05, 0.066], [0.46, 0.84, 0.05, 0.066],
        [0, 0.8, -0.58, 0.072], [-0.56, 0.6, -0.52, 0.066], [0.56, 0.6, -0.52, 0.066], [0, 0.35, -0.92, 0.07],
        [-0.42, 0.12, -0.88, 0.064], [0.42, 0.12, -0.88, 0.064], [-0.8, 0.2, -0.5, 0.06], [0.8, 0.2, -0.5, 0.06], [0, -0.22, -0.96, 0.06]];
      for (const [x, y, z, r] of cap) g.ball(r, { at: H.D(x, y, z, -r * 0.15), c: wool }, 9);
      // woolly cheeks under the ears
      for (const s of [-1, 1]) {
        g.ball(0.056, { at: H.D(s * 0.94, -0.08, 0.04, 0.004), c: wool }, 9);
        g.ball(0.048, { at: H.D(s * 0.8, -0.48, 0.12, 0.0), c: wool }, 9);
      }
    },
    torsoExtras(g, c) {
      // a wool coat of overlapping puffs; the tummy stays a soft round cloud
      const wool = { y: [shade(c.fur, 0.1), c.fur] as [ColorLike, ColorLike] };
      const ring = (y: number, R: number, r: number, n: number, a0: number): void => {
        for (let i = 0; i < n; i++) {
          const a = a0 + (i / n) * Math.PI * 2;
          g.ball(r, { at: [Math.sin(a) * R, y, Math.cos(a) * R * TORSO_Z_LAMB], c: wool }, 8);
        }
      };
      ring(0.19, 0.15, 0.072, 7, 0);
      ring(0.31, 0.125, 0.068, 6, Math.PI / 6);
      ring(0.41, 0.085, 0.058, 4, Math.PI / 4);
      g.ball(1, { at: [0, 0.23, 0.07], s: [0.13, 0.13, 0.12], c: wool }, 12);
    },
    arm(_side, g, c) {
      // woolly shoulder, a slim face-coloured arm and a little hoof
      g.turned([[0, -0.2], [0.03, -0.196], [0.044, -0.172], [0.045, -0.13], [0.043, -0.07], [0.04, -0.02], [0.032, 0.012], [0, 0.03]], { c: c.belly }, 12, 3);
      g.ball(1, { at: [0, -0.19, 0], s: [0.05, 0.036, 0.05], c: LAMB_HOOF }, 10);
      g.ball(0.06, { at: [0, -0.02, 0], c: { y: [shade(c.fur, 0.08), c.fur] } }, 10);
    },
    leg(_side, g, c) {
      g.turned([[0, -0.11], [0.04, -0.108], [0.05, -0.09], [0.05, -0.05], [0.048, 0.0], [0.042, 0.03], [0, 0.04]], { c: c.belly }, 12, 3);
      g.ball(1, { at: [0, -0.104, 0.016], s: [0.056, 0.03, 0.066], c: LAMB_HOOF }, 12);
    },
  }),

  // ── Pets (Mi mascota): small critters, one inside each kind of egg ──

  /** Chick: downy and round, a little beak, stubby wings, three feathers on top. */
  // ── Mora, the little skunk witch: a cream stripe from her brow over her head, and a plume of a tail ──
  zorrillo: base({
    nose: 'dot', noseColor: 'accent', mouth: 'w', wag: true,
    face: { eyeX: 0.12, eyeY: -0.02, eyeS: 1.04, blushX: 0.182, blushY: -0.09, noseY: -0.055, mouthY: -0.09 },
    muzzle: { w: 0.098, h: 0.062, y: -0.084, d: 0.046 },
    ear(side, g, c, H) {
      g.ball(1, { at: [0, 0.052, 0], s: [0.078, 0.084, 0.042], c: { y: [c.fur, mix(c.fur, c.belly, 0.12)] } }, 14);
      g.ball(1, { at: [0, 0.05, 0.026], s: [0.05, 0.056, 0.022], c: '#FFB3C9' }, 12);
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
        } },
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
      g.add(skin, { c: c.belly });
    },
    torsoExtras(g, c) {
      // the stripe goes on down her back
      g.ball(1, { at: [0, 0.29, -0.118], s: [0.062, 0.16, 0.05], c: c.belly }, 14);
    },
  }),
  pollito: base({
    scale: 0.5,
    head: { a: 0.302, b: 0.276, c: 0.28, y: 0.2, z: 0.012 },
    face: { eyeX: 0.124, eyeY: 0.004, eyeS: 0.96, blushX: 0.192, blushY: -0.058, noseY: -0.05, mouthY: -0.1 },
    nose: 'none', mouth: 'none',
    hat: { s: 1, dy: 0 },
    tail(g, c) {
      for (const s of [-1, 1]) g.blade([[0, 0, 0], [s * 0.02, 0.05, -0.06], [s * 0.046, 0.115, -0.085]], t => 0.036 - 0.014 * t, 0.012, { c: shade(c.fur, 0.06) }, 5);
      return { at: [0, 0.17, -0.16] };
    },
    headExtras(g, c, H) {
      // a small round beak
      const p = H.P(0, -0.05, -0.004);
      g.cone(0.047, 0.07, { at: [p[0], p[1], p[2] + 0.022], rot: [Math.PI / 2, 0, 0], s: [1.16, 1, 0.8], c: { y: [c.accent, mix(c.accent, '#FFFFFF', 0.35)] } }, 12);
      // three downy feathers on top
      const top = H.D(0, 1, 0.08, -0.012);
      for (const [dx, len] of [[-1, 0.068], [0, 0.096], [1, 0.068]] as const) {
        g.taper([[top[0] + dx * 0.012, top[1], top[2]], [top[0] + dx * 0.03, top[1] + len * 0.62, top[2] - 0.012], [top[0] + dx * 0.058, top[1] + len, top[2] - 0.04]], t => 0.024 * (1 - 0.5 * t), { c: mix(c.fur, '#FFFFFF', 0.2) }, 6, 7);
      }
    },
    arm(side, g, c) {
      g.blade([[0, 0.02, 0], [side * 0.024, -0.06, -0.01], [side * 0.034, -0.15, -0.026]], t => 0.072 * Math.sin(Math.PI * (0.3 + t * 0.66)), 0.026, { c: { y: [shade(c.fur, 0.1), c.fur] } }, 6, [1, 0, 0]);
    },
    leg(_side, g, c) {
      g.cyl(0.017, 0.017, 0.075, { at: [0, -0.045, 0], c: c.accent }, 6);
      g.ball(1, { at: [0, -0.082, 0.028], s: [0.058, 0.017, 0.072], c: c.accent }, 8);
    },
  }),

  /** Baby dragon: two stubby horns, fin ears, a row of soft spikes, little wings and a spade tail. */
  dragoncito: base({
    scale: 0.5,
    head: { a: 0.3, b: 0.264, c: 0.276, y: 0.206, z: 0.016 },
    face: { eyeX: 0.124, eyeY: 0.008, eyeS: 0.95, blushX: 0.192, blushY: -0.058, noseY: -0.03, mouthY: -0.09 },
    nose: 'none', mouth: 'smile',
    hat: { s: 1, dy: 0 },
    wag: true,
    earFlop: 'side',
    ear(side, g, c, H) {
      // a fin, like a small leaf
      g.turned([[0.052, 0], [0.05, 0.03], [0.034, 0.078], [0.012, 0.112], [0, 0.122]], { s: [1, 1, 0.3], c: { y: [c.fur, c.accent] } }, 12, 3);
      g.turned([[0.03, 0.006], [0.026, 0.034], [0.012, 0.074], [0, 0.09]], { at: [0, 0.006, 0.012], s: [1, 1, 0.2], c: mix(c.accent, '#FFFFFF', 0.38) }, 10, 3);
      return { at: H.D(side * 0.93, 0.36, -0.08, -0.03), rot: [0, 0, -side * 1.08] };
    },
    headExtras(g, c, H) {
      const horn = mix(c.belly, '#FFFFFF', 0.25);
      // nostrils
      for (const s of [-1, 1]) g.ball(0.007, { at: H.P(s * 0.022, -0.036, 0.001), c: c.dark }, 6);
      // two stubby horns
      for (const s of [-1, 1]) g.turned([[0.034, 0], [0.031, 0.026], [0.02, 0.058], [0.006, 0.08], [0, 0.084]], { at: H.D(s * 0.34, 0.94, 0.12, -0.014), rot: [-0.12, 0, -s * 0.3], c: { y: [horn, mix(horn, c.accent, 0.25)] } }, 12, 3);
      // soft spikes down the back of the head
      for (let i = 0; i < 3; i++) {
        const h = 0.082 - i * 0.012;
        g.cone(0.044 - i * 0.005, h, { at: H.D(0, 0.9 - i * 0.44, -0.44 - i * 0.4, h * 0.3), rot: [-0.5 - i * 0.52, 0, 0], c: c.accent }, 10);
      }
    },
    tail(g, c) {
      const path: V3[] = [[0, 0, 0], [0, -0.02, -0.1], [0, 0.0, -0.2], [0, 0.07, -0.265]];
      g.taper(path, t => 0.052 - 0.03 * t, { c: c.fur }, 12, 8);
      // spade tip
      g.heart(0.1, 0.03, { at: [0, 0.128, -0.292], rot: [-0.55, 0, Math.PI], c: c.accent });
      for (let i = 0; i < 2; i++) g.cone(0.022 - i * 0.004, 0.036 - i * 0.006, { at: [0, 0.03 - i * 0.012, -0.075 - i * 0.07], rot: [-0.5, 0, 0], c: c.accent }, 8);
      return { at: [0, 0.14, -0.15] };
    },
    torsoExtras(g, c) {
      // little wings on the back: three fingers and a paler skin between them
      const skin = mix(c.accent, '#FFFFFF', 0.4);
      for (const s of [-1, 1]) {
        const root: V3 = [s * 0.07, 0.36, -0.14];
        const tips: V3[] = [[s * 0.25, 0.5, -0.2], [s * 0.3, 0.38, -0.22], [s * 0.24, 0.27, -0.21]];
        for (const tip of tips) g.taper([root, [(root[0] + tip[0]) / 2, (root[1] + tip[1]) / 2 + 0.012, (root[2] + tip[2]) / 2 - 0.006], tip], t => 0.016 - 0.008 * t, { c: c.accent }, 6, 6);
        for (let k = 0; k < 2; k++) {
          const a = tips[k], b = tips[k + 1];
          const mid: V3 = [(root[0] + a[0] + b[0]) / 3, (root[1] + a[1] + b[1]) / 3, (root[2] + a[2] + b[2]) / 3 + 0.004];
          g.ball(1, { at: mid, s: [0.074, 0.062, 0.008], rot: [0, s * 0.28, s * (k === 0 ? 0.5 : -0.2)], c: skin }, 10);
        }
      }
    },
  }),

  /** Penguin chick: a pale face under a darker cap, flippers, a small beak and flat feet. */
  pinguinito: base({
    scale: 0.5,
    head: { a: 0.3, b: 0.27, c: 0.276, y: 0.2, z: 0.012 },
    face: { eyeX: 0.118, eyeY: 0.0, eyeS: 0.94, blushX: 0.186, blushY: -0.062, noseY: -0.05, mouthY: -0.1 },
    nose: 'none', mouth: 'none',
    hat: { s: 1, dy: 0 },
    skullPaint(dx, dy, dz) {
      // the pale face: a heart, the cap dipping to a point between the eyes
      const u = Math.abs(dx);
      const top = 0.2 + 0.25 * Math.sin(Math.min(1, u / 0.36) * Math.PI / 2);
      return (1 - smooth(top - 0.05, top + 0.07, dy)) * (1 - smooth(0.6, 0.8, u)) * smooth(0.04, 0.3, dz);
    },
    tail(g, c) {
      g.cone(0.045, 0.07, { at: [0, 0, -0.02], rot: [-1.9, 0, 0], s: [1.2, 1, 0.5], c: c.fur }, 8);
      return { at: [0, 0.12, -0.17] };
    },
    headExtras(g, c, H) {
      const p = H.P(0, -0.052, -0.004);
      g.cone(0.04, 0.074, { at: [p[0], p[1], p[2] + 0.024], rot: [Math.PI / 2, 0, 0], s: [1.1, 1, 0.72], c: { y: [c.accent, mix(c.accent, '#FFFFFF', 0.3)] } }, 12);
      // a tuft of fluff
      const top = H.D(0, 1, 0.02, -0.014);
      for (const dx of [-1, 1]) g.ball(0.03, { at: [top[0] + dx * 0.02, top[1] + 0.012, top[2]], s: [1, 1.15, 1], c: mix(c.fur, '#FFFFFF', 0.12) }, 8);
    },
    arm(side, g, c) {
      // a flipper
      g.blade([[0, 0.025, 0], [side * 0.03, -0.07, -0.006], [side * 0.05, -0.185, -0.016]], t => 0.064 * Math.sin(Math.PI * (0.28 + t * 0.66)), 0.024, { c: { y: [shade(c.fur, 0.12), c.fur] } }, 7, [1, 0, 0]);
    },
    leg(_side, g, c) {
      g.cyl(0.024, 0.024, 0.04, { at: [0, -0.06, 0], c: c.accent }, 8);
      g.ball(1, { at: [0, -0.086, 0.03], s: [0.066, 0.02, 0.08], c: c.accent }, 10);
    },
  }),

  /** Froglet: a wide head with the eyes up on two bumps, a big smile, and round toes. */
  ranita: base({
    scale: 0.5,
    head: { a: 0.326, b: 0.236, c: 0.27, y: 0.192, z: 0.014 },
    face: { eyeX: 0.152, eyeY: 0.126, eyeS: 1.0, blushX: 0.214, blushY: -0.03, noseY: -0.004, mouthY: -0.064 },
    nose: 'none', mouth: 'wide',
    hat: { s: 1.02, dy: 0.012 },
    skullPaint(dx, dy, dz) {
      // pale chin and throat
      return smooth(-0.28, -0.56, dy) * smooth(-0.2, 0.3, dz) * (1 - smooth(0.7, 0.95, Math.abs(dx)));
    },
    headExtras(g, c, H) {
      // a dome over each eye: the eyes look out from under them
      for (const s of [-1, 1]) {
        const e = H.P(s * 0.152, 0.126, 0);
        g.ball(0.106, { at: [e[0], e[1] + 0.062, e[2] - 0.102], c: { y: [c.fur, mix(c.fur, '#FFFFFF', 0.12)] } }, 18);
      }
      // nostrils
      for (const s of [-1, 1]) g.ball(0.0065, { at: H.P(s * 0.022, -0.006, 0.001), c: c.dark }, 6);
    },
    tail(g, c) {
      // what is left of the tadpole's tail
      g.ball(1, { at: [0, 0, -0.03], s: [0.04, 0.036, 0.06], c: c.fur }, 8);
      return { at: [0, 0.12, -0.17] };
    },
    arm(_side, g, c) {
      g.turned([[0, -0.19], [0.026, -0.186], [0.036, -0.16], [0.036, -0.1], [0.038, -0.03], [0.034, 0.012], [0, 0.03]], { c: c.fur }, 10, 3);
      for (let i = -1; i <= 1; i++) g.ball(0.02, { at: [i * 0.026, -0.19, 0.014 - Math.abs(i) * 0.008], c: c.accent }, 7);
    },
    leg(_side, g, c) {
      g.turned([[0, -0.1], [0.04, -0.098], [0.05, -0.08], [0.05, -0.04], [0.046, 0.0], [0.04, 0.03], [0, 0.04]], { c: c.fur }, 10, 3);
      g.ball(1, { at: [0, -0.1, 0.03], s: [0.062, 0.024, 0.08], c: c.fur }, 10);
      for (let i = -1; i <= 1; i++) g.ball(0.024, { at: [i * 0.036, -0.098, 0.096 - Math.abs(i) * 0.016], c: c.accent }, 7);
    },
  }),
};
