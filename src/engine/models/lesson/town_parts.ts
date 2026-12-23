/**
 * Shapes shared by the vehicles, the buildings and the street of the lessons. `puff` is what makes them toys: a flat
 * drawing with some thickness whose every edge is truly round (no facets), from the side of a car to a fence board.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Geo, type Paint, type Part, type V3 } from '../../kit/geo';
import type { ColorLike } from '../../kit/palette';
import { GOLD, INK, PAL, bead, colorP, lighten, mix, shade } from '../props/common';

export { GOLD, INK, PAL, bead, colorP, lighten, mix, shade, Geo };
export type { ColorLike, Paint, Part, V3 };

export const CREAM = '#FFF6E4', WHITE = '#FFFDF9', STONE = '#E9E1F0', TYRE = '#6B5B8E', PANE = '#BDE9FA', WARM = '#FFEFB5';
export const RED = '#F0626C', WOOD = '#C9976B', WOOD_L = '#E6BE8E', WOOD_D = '#94674B';
export const TAU = Math.PI * 2;

/**
 * A `Geo` that spends corners only where they show: a ball, a ring or a rounded box gets as many as its size asks for,
 * `k` being how much the whole thing shrinks later. Nobody sees the difference; a town of these weighs half.
 */
export class Toy extends Geo {
  constructor(readonly k = 1) { super(); }
  override ball(r: number, o: Part, seg = 16): this { return super.ball(r, o, Math.min(seg, Math.max(7, Math.round(7 + r * this.k * 44)))); }
  override hoop(R: number, r: number, o: Part, seg = 20, tube = 8, arc = TAU): this { return super.hoop(R, r, o, Math.min(seg, Math.round((10 + R * this.k * 44) * Math.max(0.6, arc / TAU))), Math.min(tube, Math.round(5 + r * this.k * 45)), arc); }
  override ring(R: number, r: number, o: Part, seg = 20, tube = 8, arc = TAU): this { return super.ring(R, r, o, Math.min(seg, Math.round(10 + R * this.k * 44)), Math.min(tube, Math.round(5 + r * this.k * 45)), arc); }
  override capsule(r: number, len: number, o: Part, seg = 12): this { return this.add(new THREE.CapsuleGeometry(r, len, r * this.k < 0.03 ? 2 : r * this.k < 0.07 ? 3 : 4, Math.min(seg, Math.round(6 + r * this.k * 60))), o); }
  override turned(p: [number, number][], o: Part, seg = 20, steps = 4): this { return super.turned(p, o, Math.min(seg, Math.round(11 + Math.max(...p.map(q => q[0])) * this.k * 50)), steps > 5 ? 4 : p.length > 6 ? 2 : Math.min(steps, 3)); }
  override box(w: number, h: number, d: number, o: Part, bevel?: number): this {
    const b = bevel ?? Math.min(w, h, d) * 0.14;
    return b >= 0.035 && b * this.k < 0.035 ? this.add(new RoundedBoxGeometry(w, h, d, 1, Math.min(b, Math.min(w, h, d) / 2 - 0.0005)), o) : super.box(w, h, d, o, b * this.k < 0.1 ? Math.min(b, 0.0999) : b);
  }
}

/** Warm shadow below, a lighter top: the paint of nearly everything here. */
export const tone = (c: ColorLike, k = 0.16, l = 0.1): Paint => ({ y: [shade(c, k), lighten(c, l)] });

/** A corner of a drawing: x, y and how round it is (the drawing's own roundness when absent). */
export type Pt = [number, number, number?];
interface Rim { x: number; y: number; nx: number; ny: number }

function rimOf(pts: Pt[], round: number, k0: number): Rim[] {
  let area = 0;
  pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]!; area += p[0] * q[1] - q[0] * p[1]; });
  const L = area < 0 ? [...pts].reverse() : pts, out: Rim[] = [];
  L.forEach((p1, i) => {
    const p0 = L[(i + L.length - 1) % L.length]!, p2 = L[(i + 1) % L.length]!;
    let ax = p1[0] - p0[0], ay = p1[1] - p0[1], bx = p2[0] - p1[0], by = p2[1] - p1[1];
    const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
    ax /= la; ay /= la; bx /= lb; by /= lb;
    const turn = Math.atan2(ax * by - ay * bx, ax * bx + ay * by), half = Math.abs(turn) / 2;
    const m = Math.hypot(ay + by, ax + bx) || 1;
    if (half < 0.14) { out.push({ x: p1[0], y: p1[1], nx: (ay + by) / m, ny: -(ax + bx) / m }); return; }
    const t = Math.min((p1[2] ?? round) * Math.tan(half), la * 0.49, lb * 0.49), r = t / Math.tan(half), s = turn > 0 ? 1 : -1;
    const cx = p1[0] - ax * t - s * ay * r, cy = p1[1] - ay * t + s * ax * r, steps = Math.max(1, Math.ceil(half * 2 / (r * k0 < 0.0085 ? 1.2 : r * k0 < 0.02 ? 0.8 : r * k0 < 0.07 ? 0.6 : 0.42))), a0 = Math.atan2(-ax, ay);
    for (let k = 0; k <= steps; k++) {
      const a = a0 + (turn * k) / steps, nx = Math.cos(a), ny = Math.sin(a);
      out.push({ x: cx + s * nx * r, y: cy + s * ny * r, nx, ny });
    }
  });
  return out;
}

/** A drawing in XY (facing +z) `depth` thick, centred, with round edges of radius `edge`. */
export function puff(g: Geo, pts: Pt[], depth: number, o: Part, edge = 0.04, round = 0.06, most = 3): void {
  const k0 = g instanceof Toy ? g.k : 1, seg = Math.min(most, edge * k0 < 0.0185 ? 1 : edge * k0 < 0.05 ? 2 : 3), rim = rimOf(pts, round, k0), n = rim.length, b = Math.min(edge, depth / 2), P: number[] = [], N: number[] = [], I: number[] = [];
  let rows = 0;
  for (const side of [-1, 1]) for (let k = 0; k <= seg; k++) {
    const a = ((side < 0 ? k - seg : k) / seg) * (Math.PI / 2), c = Math.cos(a), s = Math.sin(a);
    for (const p of rim) { P.push(p.x - p.nx * b * (1 - c), p.y - p.ny * b * (1 - c), side * (depth / 2 - b) + b * s); N.push(p.nx * c, p.ny * c, s); }
    rows++;
  }
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, q = j * n + ((i + 1) % n); I.push(a, q, q + n, a, q + n, a + n); }
  const tris = THREE.ShapeUtils.triangulateShape(rim.map(p => new THREE.Vector2(p.x - p.nx * b, p.y - p.ny * b)), []);
  for (const side of [-1, 1]) {
    const base = P.length / 3;
    for (const p of rim) { P.push(p.x - p.nx * b, p.y - p.ny * b, side * depth / 2); N.push(0, 0, side); }
    for (const [x, y, z] of tris as [number, number, number][]) side > 0 ? I.push(base + x, base + y, base + z) : I.push(base + x, base + z, base + y);
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  m.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  m.setIndex(I);
  g.add(m, o);
}

/** The same, seen from the side: the drawing's x runs along z (to the front) and its thickness along x. */
export function side(g: Geo, pts: Pt[], width: number, c: Paint, edge = 0.08, round = 0.1, at: V3 = [0, 0, 0], seg = 3): void {
  puff(g, pts, width, { at, rot: [0, -Math.PI / 2, 0], c }, edge, round, seg);
}

export const rect = (x: number, y: number, w: number, h: number): Pt[] => [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]];
/** A door or window with a round top; (0, 0) is the middle of its foot. */
export function archPts(w: number, h: number, n = 10): Pt[] {
  const r = w / 2, out: Pt[] = [[-r, 0, 0.02], [r, 0, 0.02]];
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI; out.push([Math.cos(a) * r, h - r + Math.sin(a) * r]); }
  return out;
}
/** A plus sign (the hospital's cross). */
export const plusPts = (r: number, w: number): Pt[] => [[-w, -r], [w, -r], [w, -w], [r, -w], [r, w], [w, w], [w, r], [-w, r], [-w, w], [-r, w], [-r, -w], [-w, -w]];

/** A sheet given by its points (u along, v across), smooth, closed round `v` when asked. */
export function sheet(nu: number, nv: number, fn: (u: number, v: number) => V3, wrap = false): THREE.BufferGeometry {
  const P: number[] = [], I: number[] = [], w = wrap ? nv : nv + 1;
  for (let i = 0; i <= nu; i++) for (let j = 0; j < w; j++) P.push(...fn(i / nu, j / nv));
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * w + j, b = i * w + ((j + 1) % w); I.push(a, b, b + w, a, b + w, a + w); }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  m.setIndex(I);
  m.computeVertexNormals();
  return m;
}

/** A soft limb along a path: a neck, a tail, a crescent. Closed by round ends. */
export function limb(g: Geo, path: V3[], rAt: (t: number) => number, o: Part, seg = 14, radial = 12): void {
  const curve = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.5), fr = curve.computeFrenetFrames(seg, false);
  g.add(sheet(seg, radial, (u, v) => {
    const i = Math.round(u * seg), p = curve.getPointAt(u), a = v * TAU, r = rAt(u), A = fr.normals[i]!, B = fr.binormals[i]!;
    return [p.x + (A.x * Math.cos(a) + B.x * Math.sin(a)) * r, p.y + (A.y * Math.cos(a) + B.y * Math.sin(a)) * r, p.z + (A.z * Math.cos(a) + B.z * Math.sin(a)) * r];
  }, true), o);
  const k = o.s;
  if (k === undefined) for (const u of [0, 1]) { const p = curve.getPointAt(u); g.ball(rAt(u) * 0.99, { ...o, at: [p.x + (o.at?.[0] ?? 0), p.y + (o.at?.[1] ?? 0), p.z + (o.at?.[2] ?? 0)] }, 9); }
}

/** A fat toy wheel that rolls along z. `out` = which side its face looks to (0 = both). */
export function wheel(g: Geo, r: number, w: number, at: V3, hub: ColorLike = CREAM, cap: ColorLike = GOLD, tyre: ColorLike = TYRE): void {
  const k = new Toy(), h = w / 2, n = r > 0.18 ? 24 : r > 0.12 ? 18 : 14;
  k.lathe([[r * 0.5, -h * 0.9], [r * 0.8, -h], [r * 0.93, -h * 0.82], [r, -h * 0.36], [r, h * 0.36], [r * 0.93, h * 0.82], [r * 0.8, h], [r * 0.5, h * 0.9]], { c: { fn: (p, nn) => mix(shade(tyre, 0.1), lighten(tyre, 0.22), Math.min(1, Math.max(0, Math.abs(nn.y) * 0.5 + (Math.hypot(p.x, p.z) > r * 0.9 ? 0.05 : 0.35)))) } }, n);
  // the hub on the side one sees (both when it stands in the middle)
  for (const s of at[0] ? [-Math.sign(at[0])] : [-1, 1]) {
    k.lathe([[r * 0.62, 0], [r * 0.6, h * 0.2], [r * 0.5, h * 0.34], [0.001, h * 0.4]], { at: [0, s * h * 0.86, 0], rot: s < 0 ? [Math.PI, 0, 0] : [0, 0, 0], c: hub }, n - 4);
    k.ball(r * 0.22, { at: [0, s * h * 1.24, 0], s: [1, 0.55, 1], c: cap }, 10);
  }
  g.merge(k, { at, rot: [0, 0, Math.PI / 2] });
}

/** A round lamp on the front of something: rim, light, a white glint. */
export function lampFront(g: Geo, r: number, at: V3, c: ColorLike = '#FFE98F', rim: ColorLike = WHITE): void {
  g.ball(r * 1.28, { at, s: [1, 1, 0.5], c: tone(rim, 0.12, 0) }, 16);
  g.ball(r, { at: [at[0], at[1], at[2] + r * 0.36], s: [1, 1, 0.55], c: { y: [mix(c, '#FFB64F', 0.45), c] }, glow: 1 }, 14);
  bead(g, { at: [at[0] - r * 0.34, at[1] + r * 0.38, at[2] + r * 0.82], s: [r * 0.24, r * 0.2, r * 0.1], c: '#FFFFFF' }, 7, 5);
}

/** A pane of glass on a side (`sx` = -1 or 1), drawn in the z–y plane, with its frame and a slanted glint. */
export function sideGlass(g: Geo, x: number, pts: Pt[], round = 0.07, frame: ColorLike | null = WHITE): void {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  if (frame) side(g, pts.map(p => [cx + (p[0] - cx) * 1.0 + Math.sign(p[0] - cx) * 0.032, cy + (p[1] - cy) * 1.0 + Math.sign(p[1] - cy) * 0.032, p[2]] as Pt), 0.05, tone(frame, 0.1, 0), 0.02, round * 1.3, [x, 0, 0], 1);
  side(g, pts, 0.075, { y: [mix(PANE, '#8CCBEE', 0.55), lighten(PANE, 0.25)] }, 0.02, round, [x, 0, 0], 1);
}

/** Cloud puffs: [x, y, z, r] balls, white above and lilac below, all sharing one gradient. */
export function puffs(g: Geo, list: [number, number, number, number][], y0: number, y1: number, low: ColorLike = '#D8CDF0', high: ColorLike = '#FFFFFF', seg = 18): void {
  for (const [x, y, z, r] of list) g.ball(r, { at: [x, y, z], s: [1, 0.94, 0.86], c: { fn: (p, n) => mix(low, high, Math.min(1, Math.max(0, ((y + p.y * 0.94 - y0) / (y1 - y0)) * 0.75 + n.y * 0.22 + 0.24))) } }, seg);
}

/** A round smile: from its middle, half as wide as `w`, `d` deep. */
const bow = (x: number, y: number, w: number, d: number): V3[] => Array.from({ length: 7 }, (_, i): V3 => { const a = (i / 6) * Math.PI; return [x - Math.cos(a) * w, y - Math.sin(a) * d, Math.sin(a) * 0.01]; });
/** A face as the sun and the moon have: at `at` on the front, `k` its size. */
export function face(g: Geo, at: V3, k: number, o: { eyes?: 'open' | 'shut'; cheek?: ColorLike; roll?: number } = {}): void {
  const f = new Toy();
  for (const s of [-1, 1]) {
    if (o.eyes === 'shut') f.tube(bow(s * 0.13, 0.034, 0.056, 0.046), 0.0145, { c: INK }, 10, 6);
    else { f.ball(0.042, { at: [s * 0.13, 0.03, 0], s: [0.92, 1.28, 0.5], c: INK }, 12); bead(f, { at: [s * 0.13 + 0.013, 0.053, 0.02], s: [0.014, 0.015, 0.008], c: '#FFFFFF' }, 7, 5); }
    bead(f, { at: [s * 0.215, -0.045, -0.012], s: [0.048, 0.031, 0.014], c: o.cheek ?? '#FFA58F' }, 12, 8);
  }
  f.tube(bow(0, -0.03, 0.056, 0.05), 0.0135, { c: INK }, 10, 6);
  g.merge(f, { at, s: k, rot: [0, 0, o.roll ?? 0] });
}

/** A round shrub with its light on top; `flowers` = little dots on it. */
export function shrub(g: Geo, at: V3, r: number, c: ColorLike = PAL.leaf, flowers?: ColorLike): void {
  g.ball(r, { at: [at[0], at[1] + r * 0.82, at[2]], s: [1, 0.86, 1], c: { y: [shade(c, 0.26), lighten(c, 0.2)] } }, 12);
  if (flowers) for (let i = 0; i < 6; i++) { const a = i * 2.4, e = 0.35 + (i % 3) * 0.38; bead(g, { at: [at[0] + Math.sin(a) * Math.cos(e) * r * 0.96, at[1] + r * 0.82 + Math.sin(e) * r * 0.84, at[2] + Math.cos(a) * Math.cos(e) * r * 0.96], s: r * 0.17, c: lighten(flowers, 0.1) }, 7, 5); }
}

/** A daisy that looks to the front and up, on its stem. */
export function daisy(g: Geo, at: V3, h: number, r: number, c: ColorLike): void {
  g.cyl(r * 0.16, r * 0.2, h, { at: [at[0], at[1] + h / 2, at[2]], c: PAL.moss }, 6);
  const f = new Toy();
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; bead(f, { at: [Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, 0], s: [r * 0.42, r * 0.42, r * 0.2], c: lighten(c, 0.08) }, 7, 5); }
  bead(f, { at: [0, 0, r * 0.12], s: [r * 0.36, r * 0.36, r * 0.24], c: '#FFD75E' }, 8, 6);
  g.merge(f, { at: [at[0], at[1] + h, at[2]], rot: [-0.6, 0, 0] });
}
