/** Small tools for the films about living things and us: a clock for each page, petals and leaves, and friendly faces. */
import * as THREE from 'three';
import type { Geo, Paint, V3 } from '../../kit/geo';
import { TAU, hash01 } from '../../kit/math';
import { lighten, shade, type ColorLike } from '../../kit/palette';
import { INK, WHITE, panel, type Panel } from '../paperKit';
import { HALO, cut } from '../lunaria/kit';

export type P2 = [number, number];

/** Seconds since a thing stood up on its page: it starts again when the page comes back. */
export function since(parts: THREE.Object3D[], t: number): number {
  const u = parts[0]!.userData as { t0?: number; last?: number };
  if (u.t0 === undefined || u.last === undefined || t - u.last > 1.6) u.t0 = t;
  else if (t < u.last) u.t0 += t - u.last; // the clock of the page was set back
  u.last = t;
  return t - u.t0;
}
/** A group of its own round all the parts of a thing: what moves it whole. */
export function whole(parts: THREE.Object3D[]): THREE.Object3D {
  const p = parts[0]!.parent!;
  if (p.userData.whole) return p;
  const g = new THREE.Group();
  g.userData.whole = true;
  p.add(g); g.add(...parts);
  return g;
}

/** Points turned by `a`, made bigger by `s` and moved to (x, y). */
export const put = (pts: P2[], x: number, y: number, a = 0, s = 1): P2[] => {
  const c = Math.cos(a), n = Math.sin(a);
  return pts.map(([u, v]) => [x + (u * c - v * n) * s, y + (u * n + v * c) * s]);
};
/** A petal or a leaf that grows up from (0, 0): `L` long, `W` to each side, widest at `mid` (0 … 1). */
export function leaf(L: number, W: number, mid = 0.5, n = 9): P2[] {
  const p = Math.log(0.5) / Math.log(mid), R: P2[] = [], Q: P2[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n, w = W * Math.sin(Math.PI * Math.pow(t, p)); R.push([w, t * L]); if (i > 0 && i < n) Q.unshift([-w, t * L]); }
  return [...R, ...Q];
}
/** A round button seen from the front: half a ball with few triangles (a small `ball` costs three times as much). */
export function button(g: Geo, x: number, y: number, z: number, rx: number, ry: number, d: number, c: Paint, seg = 8, a = 0): void {
  g.add(new THREE.SphereGeometry(1, seg, 2, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2), { at: [x, y, z], rot: [0, 0, a], s: [rx, ry, d], c });
}
/** An outline with only its front face, for small things on top of others. */
export function flat(g: Geo, pts: P2[], z: number, c: Paint): void { g.add(new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))), { at: [0, 0, z], c }); }
/** The points pushed away from their middle: the white edge of a piece. */
export function rim(P: P2[], e: number): P2[] { const mx = P.reduce((q, p) => q + p[0], 0) / P.length, my = P.reduce((q, p) => q + p[1], 0) / P.length; return P.map(([x, y]) => { const d = Math.hypot(x - mx, y - my) || 1; return [x + ((x - mx) / d) * e, y + ((y - my) / d) * e]; }); }
/** A leaf of card with its vein. */
export function paperLeaf(g: Geo, x: number, y: number, a: number, L: number, W: number, c: ColorLike, z: number, o: { mid?: number; edge?: number; vein?: boolean } = {}): void {
  const e = o.edge ?? 0.01, P = put(leaf(L, W, o.mid ?? 0.42, 7), x, y, a), pt: Paint = { y: [shade(c, 0.1), lighten(c, 0.16)] };
  if (e) { g.extrude(rim(P, e), 0.01, { at: [0, 0, z - 0.007], c: WHITE }, 0); flat(g, P, z + 0.0045, pt); } else cut(g, P, [shade(c, 0.1), lighten(c, 0.16)], z, { edge: 0 });
  if (o.vein !== false) flat(g, put([[-W * 0.05, L * 0.04], [W * 0.05, L * 0.04], [0, L * 0.86]], x, y, a), z + 0.0075, lighten(c, 0.4));
}
/** A flower seen from the front: `n` petals round a button. */
export function daisy(g: Geo, x: number, y: number, r: number, n: number, c: ColorLike, heart: ColorLike, z: number, o: { w?: number; mid?: number; turn?: number; edge?: number } = {}): void {
  const w = r * (o.w ?? 0.34);
  for (let i = 0; i < n; i++) {
    const P = put(leaf(r * 0.86, w, o.mid ?? 0.62, 5), x, y, (i / n) * TAU + (o.turn ?? 0)).map(([u, v]): P2 => [u + (u - x) * 0.14, v + (v - y) * 0.14]), Z = z + (i % 2) * 0.003, e = o.edge ?? 0.007;
    if (e) flat(g, rim(P, e), Z - 0.002, WHITE); flat(g, P, Z + 0.005, i % 2 ? c : lighten(c, 0.12));
  }
  button(g, x, y, z + 0.008, r * 0.29, r * 0.29, 0.018, { y: [shade(heart, 0.12), lighten(heart, 0.2)] }, 10);
}
/** A cempasúchil: rings of ruffled petals. */
export function marigold(g: Geo, x: number, y: number, r: number, z: number, c: ColorLike = '#FF9E2C'): void {
  button(g, x, y, z - 0.008, r * 1.06, r * 1.06, 0.006, WHITE, 16);
  for (let k = 0; k < 3; k++) { const R = r * (0.78 - k * 0.27), n = 11 - k * 3; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + k * 0.4; button(g, x + Math.cos(a) * R, y + Math.sin(a) * R, z - 0.004 + k * 0.01, r * 0.25, r * 0.25, 0.016, i % 2 ? lighten(c, 0.08 + k * 0.1) : shade(lighten(c, k * 0.1), 0.04), 5); } }
}
/** Blades of grass from the ground. */
export function grass(g: Geo, x0: number, x1: number, n: number, h: number, c: ColorLike, z: number, seed = 1, y: (x: number) => number = () => 0): void {
  for (let i = 0; i < n; i++) {
    const x = x0 + ((i + 0.5) / n) * (x1 - x0) + (hash01(seed + i * 3.1) - 0.5) * 0.03, H = h * (0.55 + hash01(seed + i * 5.7) * 0.6), l = (hash01(seed + i * 1.9) - 0.5) * H * 0.7, w = h * 0.07 + 0.004, b = y(x);
    g.extrude([[x - w, b], [x + w, b], [x + w * 0.7 + l * 0.35, b + H * 0.55], [x + l, b + H], [x - w * 0.6 + l * 0.3, b + H * 0.52]], 0.008, { at: [0, 0, z + (i % 3) * 0.004], c: { y: [shade(c, 0.12), i % 2 ? lighten(c, 0.18) : c] } }, 0);
  }
}

/** Two shiny eyes, rosy cheeks and a smile on a round head (middle `c`, radius `r`, looking at +z). */
export function face(g: Geo, c: V3, r: number, o: { mood?: 'happy' | 'glad' | 'wow' | 'sad' | 'sleep'; wide?: number; low?: number; flat?: number } = {}): void {
  const mood = o.mood ?? 'happy', ex = r * (o.wide ?? 0.42), y0 = c[1] - r * (o.low ?? 0), Z = (x: number, y: number): number => c[2] + (o.flat ?? Math.sqrt(Math.max(r * r * 0.06, r * r - x * x - y * y)) + r * 0.012);
  for (const s of [-1, 1]) {
    const x = s * ex, y = r * 0.1, z = Z(x, y);
    if (mood === 'glad' || mood === 'sleep') g.hoop(r * 0.16, r * 0.045, { at: [c[0] + x, y0 + y + (mood === 'sleep' ? r * 0.08 : -r * 0.04), z], rot: [0, 0, mood === 'sleep' ? Math.PI : 0], c: INK }, 12, 5, Math.PI);
    else {
      const k = mood === 'wow' ? 1.2 : 1;
      g.ball(1, { at: [c[0] + x, y0 + y, z], s: [r * 0.13 * k, r * 0.175 * k, r * 0.06], c: INK }, 12);
      g.ball(1, { at: [c[0] + x + r * 0.045, y0 + y + r * 0.07, z + r * 0.05], s: [r * 0.045, r * 0.055, r * 0.02], c: '#FFFFFF' }, 7);
    }
    g.ball(1, { at: [c[0] + s * r * 0.68, y0 - r * 0.24, Z(s * r * 0.68, -r * 0.24) - r * 0.03], s: [r * 0.15, r * 0.1, r * 0.04], c: '#FF9DB2' }, 9);
  }
  const mz = Z(0, -r * 0.24) + r * 0.01;
  if (mood === 'wow') g.ball(1, { at: [c[0], y0 - r * 0.28, mz], s: [r * 0.09, r * 0.12, r * 0.04], c: '#B5566B' }, 10);
  else if (mood === 'sad') g.hoop(r * 0.16, r * 0.04, { at: [c[0], y0 - r * 0.36, mz], rot: [0, 0, 0.35], c: INK }, 12, 5, Math.PI - 0.7);
  else g.hoop(r * 0.18, r * 0.042, { at: [c[0], y0 - r * 0.16, mz], rot: [0, 0, Math.PI + 0.25], c: INK }, 12, 5, Math.PI - 0.5);
}

/** A soft light in the air of a set, on its own card. */
export const glow = (z: number, build: (g: Geo) => void): Panel => ({ ...panel(z, build), mat: HALO });
/** A soft round light behind a thing (for a part with the `HALO` material). */
export function aura(g: Geo, at: V3, r: number, c: ColorLike, k = 0.5): void {
  const full = new THREE.Color(c as THREE.ColorRepresentation);
  g.add(new THREE.RingGeometry(0.0001, r, 26, 8), { at, c: { fn: p => { const u = Math.min(1, Math.hypot(p.x, p.y) / r); return full.clone().multiplyScalar(k * (1 - u) * (1 - u)); } } });
}
