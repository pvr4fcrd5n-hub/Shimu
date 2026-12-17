/**
 * Shared helpers for world props (street furniture, garden, beach, fiesta, sea, forest).
 * Same look as buildings.ts: chunky toy shapes, lilac-tinted shadows, warm glows.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Geo, starShape, type Paint, type Part, type V3 } from '../../kit/geo';
import { PAL, lighten, mix, shade, type ColorLike } from '../../kit/palette';
import type { Params } from '../types';

export const WOOD = PAL.wood, WOOD_D = PAL.woodDark, WOOD_L = PAL.woodLight;
export const STONE = '#E4DCEA', CREAM = '#FFF6E4', GLASS = '#FFEFB5', GOLD = '#FFD25E', LAMP = '#FFF1B8';
export const TAU = Math.PI * 2;
export const LEAF = PAL.leaf, MOSS = PAL.moss, INK = '#4A3B5C', ROPE = '#E9C98F', SAND = '#F6D9A0';

/** Colour param `k` ('#RRGGBB' or 'RRGGBB') or the default. */
export const colorP = (p: Params, k: string, d: string): string => {
  const v = p[k];
  if (typeof v !== 'string') return d;
  const s = v.startsWith('#') ? v : '#' + v;
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s : d;
};
export const numP = (p: Params, k: string, d: number): number => {
  const v = Number(p[k]);
  return Number.isFinite(v) ? v : d;
};

/** Vertical gradient from a lilac-tinted shadow to the colour. */
export const grad = (c: ColorLike, k = 0.14): Paint => ({ y: [shade(c, k), c] });
/** Gradient from shadow to a lightened top. */
export const grad2 = (c: ColorLike, k = 0.16, l = 0.12): Paint => ({ y: [shade(c, k), lighten(c, l)] });

/** Orientation: pitch about x first, then yaw about y. */
export const yx = (yaw: number, pitch: number, roll = 0): THREE.Quaternion =>
  new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'));

/** Quaternion turning +y toward `dir`. */
export function upTo(dir: V3): THREE.Quaternion {
  const v = new THREE.Vector3(dir[0], dir[1], dir[2]).normalize();
  return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v);
}

/** Low-poly ellipsoid (unit sphere scaled by `s`). */
export function bead(g: Geo, o: Part, w = 7, h = 5): void {
  g.add(new THREE.SphereGeometry(1, w, h), o);
}

/** Light rounded box with a single bevel segment (108 triangles). */
export function lbox(g: Geo, w: number, h: number, d: number, o: Part, r = Math.min(w, h, d) * 0.3): void {
  g.add(new RoundedBoxGeometry(w, h, d, 1, Math.min(r, Math.min(w, h, d) / 2 - 0.0005)), o);
}

/** Plain box (12 triangles) for thin hidden parts, ribbons and stripes. */
export function pbox(g: Geo, w: number, h: number, d: number, o: Part): void {
  g.add(new THREE.BoxGeometry(w, h, d), o);
}

/** Wedge of a cone/cylinder (for striped canopies): angles from +z toward +x. */
export function wedge(g: Geo, rTop: number, rBot: number, h: number, a0: number, da: number, o: Part, seg = 3, open = true): void {
  g.add(new THREE.CylinderGeometry(rTop, rBot, h, seg, 1, open, a0, da), o);
}

/** Small five-petal flower facing up. */
export function blossom(g: Geo, at: V3, c: ColorLike, r: number, sway = 0): void {
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU;
    bead(g, { at: [at[0] + Math.cos(a) * r * 0.6, at[1], at[2] + Math.sin(a) * r * 0.6], rot: [0, -a, 0.2], s: [r * 0.6, r * 0.28, r * 0.48], c: { y: [shade(c, 0.1), lighten(c, 0.2)] }, sway }, 5, 3);
  }
  bead(g, { at: [at[0], at[1] + r * 0.1, at[2]], s: [r * 0.36, r * 0.26, r * 0.36], c: '#FFD75E', sway }, 5, 3);
}

/** A round leafy bush clump (2–3 balls) with optional flowers. */
export function bush(g: Geo, at: V3, r: number, leaf: ColorLike = LEAF, flowers?: ColorLike, n = 5, seed = 1): void {
  const top = lighten(leaf, 0.14), bot = shade(leaf, 0.24);
  g.ball(r, { at: [at[0], at[1] + r * 0.62, at[2]], s: [1, 0.82, 1], c: { y: [bot, top] }, sway: [0, 0.12] }, 10);
  g.ball(r * 0.66, { at: [at[0] + r * 0.62, at[1] + r * 0.4, at[2] + r * 0.2], c: { y: [bot, top] }, sway: [0, 0.1] }, 8);
  g.ball(r * 0.6, { at: [at[0] - r * 0.6, at[1] + r * 0.38, at[2] + r * 0.15], c: { y: [bot, top] }, sway: [0, 0.1] }, 8);
  if (flowers) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + seed, el = 0.55 + ((i * 7 + seed * 3) % 5) * 0.08;
      const x = Math.sin(a) * Math.cos(el) * r * 0.98, z = Math.cos(a) * Math.cos(el) * r * 0.98, y = Math.sin(el) * r * 0.82;
      bead(g, { at: [at[0] + x, at[1] + r * 0.62 + y, at[2] + z], s: r * 0.2, c: { y: [shade(flowers, 0.06), lighten(flowers, 0.25)] }, sway: 0.1 }, 5, 3);
    }
  }
}

/** Five-arm starfish lying flat (for decorations). */
export function starfish(g: Geo, at: V3, r: number, c: ColorLike, yaw = 0): void {
  g.extrude(starShape(r, 5, 0.45, 0.3), r * 0.32, { at, rot: [-Math.PI / 2, 0, yaw], c: { y: [shade(c, 0.2), lighten(c, 0.15)] } }, r * 0.1, 2);
  for (let k = 0; k < 5; k++) {
    const a = yaw + (k / 5) * TAU + Math.PI / 2;
    bead(g, { at: [at[0] + Math.cos(a) * r * 0.42, at[1] + r * 0.17, at[2] - Math.sin(a) * r * 0.42], s: r * 0.07, c: lighten(c, 0.45) }, 5, 3);
  }
}

/** Glossy sphere highlight dot. */
export function shine(g: Geo, at: V3, r: number): void {
  bead(g, { at, s: [r, r * 0.7, r * 0.5], c: '#FFFFFF' }, 6, 4);
}

/** Warm hanging lantern: cap, glowing globe, hook. `at` = globe centre. */
export function lantern(g: Geo, at: V3, r = 0.14, glow = 1.4, cap: ColorLike = WOOD_D): void {
  g.ball(r, { at, s: [1, 1.12, 1], c: { y: [mix(LAMP, '#FFD08A', 0.4), LAMP] }, glow }, 10);
  g.cyl(r * 0.55, r * 0.95, r * 0.5, { at: [at[0], at[1] + r * 1.15, at[2]], c: cap }, 10);
  g.ball(r * 0.25, { at: [at[0], at[1] + r * 1.5, at[2]], c: cap }, 6);
  g.cyl(r * 0.5, r * 0.4, r * 0.3, { at: [at[0], at[1] - r * 1.1, at[2]], c: cap }, 8);
}

export { mix, lighten, shade, PAL };

/** Reverse a geometry's faces and normals (to show the inside of an open shell). */
export function flip(geom: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = geom.index ? geom : geom.toNonIndexed();
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  const I = g.index;
  if (I) for (let i = 0; i < I.count; i += 3) { const a = I.getX(i + 1); I.setX(i + 1, I.getX(i + 2)); I.setX(i + 2, a); }
  const N = g.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i < N.count; i++) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i));
  return g;
}

/** Add an open shell with both faces: outside paint `c`, inside paint `ci`. */
export function twoSided(g: Geo, make: () => THREE.BufferGeometry, o: Part, ci: Paint): void {
  g.add(make(), o);
  g.add(flip(make()), { ...o, c: ci });
}

/** Light round window (cheaper than buildings' roundWindow): glowing glass, frame, cross. */
export function pane(g: Geo, r: number, at: V3, rotY = 0, frame: ColorLike = '#FFFFFF'): void {
  const w = new Geo();
  w.cyl(r, r, 0.06, { rot: [Math.PI / 2, 0, 0], c: GLASS, glow: 1 }, 12);
  w.hoop(r, r * 0.2, { c: frame }, 14, 5);
  w.add(new THREE.BoxGeometry(r * 2, r * 0.15, 0.08), { c: frame });
  w.add(new THREE.BoxGeometry(r * 0.15, r * 2, 0.08), { c: frame });
  g.merge(w, { at, rot: [0, rotY, 0] });
}
