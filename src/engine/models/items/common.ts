/**
 * Shared helpers for item models (collectibles, treats, icons): colour params, shading, gloss dots,
 * friendly bug eyes, orientation and "settle on the floor".
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Geo, sg, type Paint, type Part, type V3 } from '../../kit/geo';
import { mix, type ColorLike } from '../../kit/palette';
import type { Params } from '../types';

/** Colour slot `c<i>` from params (a '#RRGGBB' string) or a default. */
export const C = (p: Params, i: number, d: string): string => {
  const v = p['c' + i];
  return typeof v === 'string' && v.length > 1 ? v : d;
};

/** Warmer, darker tone (lilac/plum shadow, never grey). */
export const lo = (c: ColorLike, t = 0.25): THREE.Color => mix(c, '#7A3E6A', t);
/** Lighter tone toward warm cream. */
export const hi = (c: ColorLike, t = 0.3): THREE.Color => mix(c, '#FFF8EC', t);
/** Vertical gradient for a main mass: darker/warmer bottom → lighter top. */
export const grad = (c: ColorLike, a = 0.22, b = 0.28): Paint => ({ y: [lo(c, a), hi(c, b)] });
export const gradP = (c: ColorLike, a: number, b: number, pow: number): Paint => ({ y: [lo(c, a), hi(c, b)], pow });

export const INK = '#4A3B5C';
export const WHITE = '#FFFFFF';
export const LEAF: [string, string] = ['#4FAE7B', '#9BE08A'];
export const STEM = '#5DB97A';

export const v3 = (a: V3): THREE.Vector3 => new THREE.Vector3(a[0], a[1], a[2]);
export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const norm = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Quaternion turning direction `from` onto direction `to`. */
export function qFrom(from: V3, to: V3): THREE.Quaternion {
  return new THREE.Quaternion().setFromUnitVectors(v3(from).normalize(), v3(to).normalize());
}
/** Rotate a vector by a quaternion. */
export function rotV(q: THREE.Quaternion, a: V3): V3 {
  const v = v3(a).applyQuaternion(q);
  return [v.x, v.y, v.z];
}

/** Tiny white gloss dot. */
export function shine(g: Geo, at: V3, r = 0.014, glow = 0): void {
  g.add(new THREE.SphereGeometry(r, 7, 5), { at, s: [1, 0.8, 0.7], c: WHITE, glow });
}

/**
 * Two friendly dot eyes facing +z: ink balls with a white sparkle.
 * `at` = midpoint between the eyes, `spread` = half distance between them.
 */
export function eyes(g: Geo, at: V3, spread: number, r: number, col: ColorLike = INK): void {
  for (const s of [-1, 1]) {
    const e: V3 = [at[0] + s * spread, at[1], at[2]];
    g.ball(r, { at: e, s: [1, 1.15, 0.8], c: col }, 9);
    g.add(new THREE.SphereGeometry(r * 0.38, 6, 4), { at: [e[0] + r * 0.32, e[1] + r * 0.42, e[2] + r * 0.62], c: WHITE });
  }
}

/** Point on an axis-aligned ellipsoid (centre c, radii r) at azimuth `az` (0 = +z, toward +x) and elevation `el`, with its normal. */
export function onEllipsoid(c: V3, r: V3, az: number, el: number): { p: V3; n: V3 } {
  const d: V3 = [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];
  const p: V3 = [c[0] + r[0] * d[0], c[1] + r[1] * d[1], c[2] + r[2] * d[2]];
  const n = norm([d[0] / r[0], d[1] / r[1], d[2] / r[2]]);
  return { p, n };
}

/** A flattened spot lying on a surface point with normal n (decal-like bump). */
export function spot(g: Geo, at: V3, n: V3, r: number, c: Paint, flat = 0.32, seg = 10, glow = 0): void {
  g.add(new THREE.SphereGeometry(r, Math.min(seg, 9), 4), { at: add(at, n, -r * flat * 0.25), q: qFrom([0, 1, 0], n), s: [1, flat, 1], c, glow });
}

/** Recentre in x/z and rest the lowest point on y = 0 (minus `sink`). */
export function settle(g: Geo, sink = 0): Geo {
  const b = g.bounds();
  const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, y0 = b.min.y + sink;
  for (let i = 0; i < g.pos.length; i += 3) { g.pos[i] -= cx; g.pos[i + 1] -= y0; g.pos[i + 2] -= cz; }
  return g;
}

/** Re-pose a whole Geo (rotation in radians, Euler XYZ), then settle on the floor. */
export function pose(g: Geo, rot: V3, sink = 0): Geo {
  const out = new Geo();
  out.merge(g, { rot });
  return settle(out, sink);
}

/** Low-poly ellipsoid (cheaper than `ball` for many small parts). */
export function bead(g: Geo, o: Parameters<Geo['add']>[1], w = 7, h = 5): void {
  g.add(new THREE.SphereGeometry(1, Math.max(w, sg(w)), Math.max(h, sg(h))), o); // (rounder where it is seen from very near)
}

/**
 * Log-spiral shell whorl in the XY plane, facing +z (spire toward +z by `rise`).
 * Returns the mouth position (end of the spiral).
 */
export function spiralShell(g: Geo, o: {
  r0: number; r1: number; turns: number; fat?: number; rise?: number; c: Paint; stripe?: ColorLike; start?: number; glow?: number;
}): V3 {
  const T = o.turns * Math.PI * 2;
  const b = Math.log(o.r1 / o.r0) / T;
  const fat = o.fat ?? 0.58;
  const rise = o.rise ?? 0.04;
  const st = o.start ?? -Math.PI / 2;
  const n = Math.max(10, Math.round(o.turns * 9));
  const path: V3[] = [], stripe: V3[] = [];
  for (let i = 0; i <= n; i++) {
    const th = (i / n) * T;
    const r = o.r1 * Math.exp(b * (th - T));
    const a = st - th + T; // ends at angle `st` (mouth)
    const z = rise * (1 - r / o.r1);
    path.push([Math.cos(a) * r, Math.sin(a) * r, z]);
    stripe.push([Math.cos(a) * r, Math.sin(a) * r, z + fat * r * 0.9]);
  }
  const rAt = (t: number): number => fat * (o.r0 + (o.r1 - o.r0) * t);
  g.taper(path, rAt, { c: o.c, glow: o.glow }, n * 2, 9, true);
  if (o.stripe) g.taper(stripe, t => rAt(t) * 0.3 + 0.002, { c: o.stripe }, n * 2, 5, false);
  return path[path.length - 1];
}

/** A small five-petal flower head facing up (for bouquets and decorations). */
export function flowerHead(g: Geo, at: V3, c: ColorLike, r: number): void {
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    bead(g, { at: [at[0] + Math.cos(a) * r * 0.62, at[1], at[2] + Math.sin(a) * r * 0.62], rot: [0, -a, 0.15], s: [r * 0.62, r * 0.3, r * 0.5], c: { y: [lo(c, 0.12), hi(c, 0.25)] } }, 7, 4);
  }
  g.ball(r * 0.36, { at: [at[0], at[1] + r * 0.12, at[2]], s: [1, 0.7, 1], c: '#FFD75E' }, 8);
}

/** Light rounded box (108 triangles instead of Geo.box's 588): small chunky blocks. */
export function lbox(g: Geo, w: number, h: number, d: number, o: Part, r = Math.min(w, h, d) * 0.3, seg = 1): void {
  g.add(new RoundedBoxGeometry(w, h, d, seg, Math.min(r, Math.min(w, h, d) / 2 - 0.0005)), o);
}
