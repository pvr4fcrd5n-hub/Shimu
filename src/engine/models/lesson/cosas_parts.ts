/**
 * Private helpers of `things.ts` and `food.ts`: smooth slabs, plush pillows, lofts and cords. These models are seen
 * alone and near, so their edges are rounder than those of the small things of the islands.
 */
import * as THREE from 'three';
import { Geo, roundRect, type Paint, type Part, type V3 } from '../../kit/geo';
import { col, mix, type ColorLike } from '../../kit/palette';
import { hi, lo } from '../items/common';
import { yx } from '../props/common';
import type { Model, ModelFn } from '../types';

export type P2 = [number, number];
export const PI = Math.PI, TAU = Math.PI * 2;
export const INK = '#4A3B5C', CREAM = '#FFF6E4', WHITE = '#FFFFFF', METAL = '#D9D3EC', RED = '#F2706B', GOLD = '#F9C74F', WOOD = '#D9A06B';

/** Warm shade below, creamy light above. */
export const G = (c: ColorLike, a = 0.2, b = 0.2): Paint => ({ y: [lo(c, a), hi(c, b)] });
/** The same for a thing whose own y does not look up: `f` says how high a point is (0 … 1). */
export const Gf = (c: ColorLike, f: (p: THREE.Vector3) => number, a = 0.2, b = 0.2): Paint => {
  const c0 = lo(c, a), c1 = hi(c, b);
  return { fn: p => c0.clone().lerp(c1, Math.min(1, Math.max(0, f(p)))) };
};
/** Brushed, pale lilac metal. */
export const metal = (a = 0.24): Paint => ({ y: [mix(METAL, '#8A7DB8', a), mix(METAL, '#FFFFFF', 0.75)] });

/** Append a mesh made of rows of points. `closed`: each row goes all the way round. `out` = false turns it inside out. */
export function skin(g: Geo, rows: V3[][], o: Part, closed = true, out = true): void {
  const n = rows[0]!.length, pos: number[] = [], idx: number[] = [];
  for (const r of rows) for (const p of r) pos.push(p[0], p[1], p[2]);
  const span = closed ? n : n - 1;
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < span; j++) {
    const a = i * n + j, b = i * n + ((j + 1) % n), c = a + n, d = b + n;
    if (out) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  g.add(geo, o);
}

/** Outline points of a shape or of a list, without repeats, turning to the left. */
function ringOf(pts: THREE.Vector2[], ccw: boolean): THREE.Vector2[] {
  const out: THREE.Vector2[] = [];
  for (const p of pts) if (!out.length || out[out.length - 1]!.distanceTo(p) > 1e-4) out.push(p);
  while (out.length > 2 && out[0]!.distanceTo(out[out.length - 1]!) < 1e-4) out.pop();
  if (THREE.ShapeUtils.isClockWise(out) === ccw) out.reverse();
  return out;
}

/** A plate cut out along `shape` (its final size), facing +z and centred in depth, with a round smooth edge. */
export function slab(g: Geo, shape: THREE.Shape | P2[], depth: number, o: Part, bevel = 0.014, curve = 8, steps = 3): void {
  const sh = shape instanceof THREE.Shape ? shape : new THREE.Shape(shape.map(p => new THREE.Vector2(p[0], p[1])));
  const b = Math.min(bevel, depth / 2 - 0.0005), h = depth / 2, { shape: S, holes: H } = sh.extractPoints(curve);
  const pos: number[] = [], nor: number[] = [], idx: number[] = [], insets: THREE.Vector2[][] = [];
  const rings = [ringOf(S, true), ...H.map(x => ringOf(x, false))];
  for (const r of rings) {
    const n = r.length, N: THREE.Vector2[] = [], M: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = r[(i + n - 1) % n]!, p = r[i]!, c = r[(i + 1) % n]!;
      const n0 = new THREE.Vector2(p.y - a.y, a.x - p.x).normalize(), n1 = new THREE.Vector2(c.y - p.y, p.x - c.x).normalize();
      const m = n0.clone().add(n1);
      if (m.lengthSq() < 1e-6) m.copy(n0);
      m.normalize();
      N.push(m); M.push(Math.min(1.6, 1 / Math.max(0.3, m.dot(n0))));
    }
    const at = (k: number, k2: number): THREE.Vector2 => r[k]!.clone().addScaledVector(N[k]!, -b * M[k]! * k2);
    insets.push(r.map((_, i) => at(i, 1)));
    const base = pos.length / 3, loops = steps * 2 + 2;
    for (let s = 0; s < loops; s++) {
      const front = s <= steps, th = front ? (s / steps) * (PI / 2) : PI / 2 + ((s - steps - 1) / steps) * (PI / 2);
      const z = (front ? h - b : b - h) + Math.cos(th) * b;
      for (let i = 0; i < n; i++) {
        const q = at(i, 1 - Math.sin(th));
        pos.push(q.x, q.y, z); nor.push(N[i]!.x * Math.sin(th), N[i]!.y * Math.sin(th), Math.cos(th));
      }
    }
    for (let s = 0; s < loops - 1; s++) for (let i = 0; i < n; i++) {
      const a = base + s * n + i, c = base + s * n + ((i + 1) % n), d = a + n, e = c + n;
      idx.push(a, d, c, c, d, e);
    }
  }
  const tris = THREE.ShapeUtils.triangulateShape(insets[0]!, insets.slice(1)), all = insets.flat();
  for (const s of [1, -1]) {
    const base = pos.length / 3;
    for (const p of all) { pos.push(p.x, p.y, s * h); nor.push(0, 0, s); }
    for (const t of tris) if (s > 0) idx.push(base + t[0]!, base + t[1]!, base + t[2]!); else idx.push(base + t[0]!, base + t[2]!, base + t[1]!);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(idx);
  g.add(geo, o);
}

/** A stuffed cushion with the outline `shape` (every point of it seen from `c`), facing +z and centred in depth. */
export function pillow(g: Geo, shape: THREE.Shape | P2[], depth: number, o: Part, c: P2 = [0, 0], curve = 10, rows = 6, flat = 1): void {
  const sh = shape instanceof THREE.Shape ? shape : new THREE.Shape(shape.map(p => new THREE.Vector2(p[0], p[1])));
  const r = ringOf(sh.getPoints(curve), true), out: V3[][] = [];
  for (let k = 0; k <= rows * 2; k++) {
    const th = (k / (rows * 2)) * PI, s = Math.max(0.002, Math.pow(Math.sin(th), flat)), z = Math.cos(th) * depth / 2;
    out.push(r.map(p => [c[0] + (p.x - c[0]) * s, c[1] + (p.y - c[1]) * s, z]));
  }
  skin(g, out, o, true, false);
}

/** One floor of a loft: a rounded rectangle at height `y`, `w` wide and `d` deep. */
export interface Floor { y: number; w: number; d: number; r?: number; x?: number; z?: number }
/** Rounded box whose size changes with the height; the list may come back down inside (a bag, a box). */
export function loft(g: Geo, floors: Floor[], o: Part, seg = 4, close: 'both' | 'first' | 'last' | 'none' = 'both'): void {
  const rows = floors.map(f => {
    const r = Math.min(f.r ?? Math.min(f.w, f.d) * 0.3, f.w / 2 - 0.0002, f.d / 2 - 0.0002), pts: V3[] = [];
    const x = f.w / 2 - r, z = f.d / 2 - r;
    for (const [sx, sz, q] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]] as const) for (let i = 0; i <= seg; i++) {
      const a = (q + i / seg) * (PI / 2);
      pts.push([(f.x ?? 0) + sx * x + Math.cos(a) * r, f.y, (f.z ?? 0) + sz * z + Math.sin(a) * r]);
    }
    return pts;
  });
  if (close !== 'none') {
    const shut = (row: V3[]): V3[] => { const c: V3 = [0, 0, 0]; for (const p of row) for (const k of [0, 1, 2] as const) c[k] += p[k] / row.length; return row.map(() => [...c] as V3); };
    // (the lid has corners of its own, so its edge stays clear)
    // (its paint is that of the whole height: a lid by itself has no bottom and top to go between)
    const flat = (row: V3[], up: boolean): void => {
      const y0 = Math.min(...floors.map(f => f.y)), y1 = Math.max(...floors.map(f => f.y)), c = o.c, k = (row[0]![1] - y0) / (y1 - y0 || 1);
      const paint = typeof c === 'object' && 'y' in c ? mix(c.y[0], c.y[1], k) : c;
      skin(g, up ? [row, shut(row)] : [shut(row), row], { ...o, c: paint }, true, false);
    };
    if (close !== 'last') flat(rows[0]!, false);
    if (close !== 'first') flat(rows[rows.length - 1]!, true);
  }
  skin(g, rows, o, true, false);
}

/** Round cord along a path, thick `r` (or `r(t)`), with round ends. */
export function cord(g: Geo, path: V3[], r: number | ((t: number) => number), o: Part, seg = 16, radial = 8, closed = false, tight = 0.5): void {
  const curve = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p)), closed, 'catmullrom', tight), F = curve.computeFrenetFrames(seg, closed);
  const rAt = typeof r === 'number' ? (): number => r : r, rows: V3[][] = [];
  const ring = (i: number, k: number, off: number): V3[] => {
    const c = curve.getPointAt(i / seg).addScaledVector(F.tangents[i]!, off), R = rAt(i / seg) * k;
    return Array.from({ length: radial }, (_, j) => {
      const a = (j / radial) * TAU, v = c.clone().addScaledVector(F.normals[i]!, Math.cos(a) * R).addScaledVector(F.binormals[i]!, Math.sin(a) * R);
      return [v.x, v.y, v.z] as V3;
    });
  };
  const caps = radial <= 6 ? [0.02, 1] : [0.02, 0.5, 1];
  if (!closed) for (const a of caps) rows.push(ring(0, Math.sin(a * PI / 2), -Math.cos(a * PI / 2) * rAt(0)));
  for (let i = closed ? 0 : 1; i < seg; i++) rows.push(ring(i, 1, 0));
  if (closed) rows.push(ring(0, 1, 0)); else for (const a of [...caps].reverse()) rows.push(ring(seg, Math.sin(a * PI / 2), Math.cos(a * PI / 2) * rAt(1)));
  skin(g, rows, o, true, true);
}

/** Flat band (a ribbon, a strap) along a path: `w` wide along `side`, `th` thick. */
export function band(g: Geo, path: V3[], w: number | ((t: number) => number), th: number, side: V3, o: Part, seg = 16, closed = false): void {
  const curve = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p)), closed, 'catmullrom', 0.5), s = new THREE.Vector3(...side).normalize(), rows: V3[][] = [];
  const wAt = typeof w === 'number' ? (): number => w : w;
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, p = curve.getPointAt(t), T = curve.getTangentAt(t), sd = s.clone().addScaledVector(T, -s.dot(T)).normalize(), n = new THREE.Vector3().crossVectors(sd, T).normalize();
    const W = wAt(t) / 2, end = !closed && (i === 0 || i === seg) ? 0.4 : 1;
    rows.push(([[1, 0], [0.92, 1], [0, 1], [-0.92, 1], [-1, 0], [-0.92, -1], [0, -1], [0.92, -1]] as P2[]).map(([a, b]) => {
      const v = p.clone().addScaledVector(sd, a * W).addScaledVector(n, b * th * 0.5 * end);
      return [v.x, v.y, v.z] as V3;
    }));
  }
  skin(g, rows, o, true, false);
}

/** Round box with two or three steps in its corners. */
export function rbox(g: Geo, w: number, h: number, d: number, o: Part, r = Math.min(w, h, d) * 0.25, seg = 3): void {
  const k = Math.min(r, Math.min(w, h, d) / 2 - 0.0005), fl: Floor[] = [];
  const rr = (s: number): number => k * s + 0.0001;
  for (let i = 0; i <= seg; i++) { const a = (i / seg) * (PI / 2), q = 1 - Math.sin(a); fl.push({ y: -h / 2 + k - Math.cos(a) * k, w: w - 2 * k * q, d: d - 2 * k * q, r: rr(1 - q) }); }
  for (let i = seg; i >= 0; i--) { const a = (i / seg) * (PI / 2), q = 1 - Math.sin(a); fl.push({ y: h / 2 - k + Math.cos(a) * k, w: w - 2 * k * q, d: d - 2 * k * q, r: rr(1 - q) }); }
  loft(g, fl, o, seg);
}

/** Ball with its own radii. */
export function egg(g: Geo, at: V3, s: V3 | number, c: Paint, seg = 14, rot?: V3): void {
  g.ball(1, { at, s, c, ...(rot ? { rot } : {}) }, seg);
}
/** A flat round spot on something turned: `yaw` round the axis, `pitch` > 0 when the side leans outwards. */
export function dot(g: Geo, at: V3, s: V3, c: Paint, yaw: number, pitch: number, seg = 10): void { g.ball(1, { at, s, c, q: yx(yaw, pitch) }, seg); }
/** A soft white light on a round thing. */
export function gloss(g: Geo, at: V3, s: V3, rot: V3 = [0, 0, 0], c: ColorLike = WHITE): void { g.ball(1, { at, s, rot, c, glow: 0.2 }, 10); }

export const rr = (w: number, h: number, r: number): THREE.Shape => roundRect(w, h, r);
export const hole = (s: THREE.Shape, h: THREE.Shape): THREE.Shape => { s.holes.push(new THREE.Path(h.getPoints(10))); return s; };

/** Closed smooth outline through a few points. */
export function blob(pts: P2[], n = 48): THREE.Shape {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0)), true, 'catmullrom', 0.5);
  return new THREE.Shape(c.getPoints(n).slice(0, n).map(p => new THREE.Vector2(p.x, p.y)));
}
/** Polygon with every corner rounded by its own radius. */
export function poly(pts: P2[], r: number | number[]): THREE.Shape {
  const sh = new THREE.Shape(), n = pts.length, V = pts.map(p => new THREE.Vector2(...p));
  V.forEach((p, i) => {
    const a = V[(i + n - 1) % n]!, b = V[(i + 1) % n]!, R = typeof r === 'number' ? r : r[i]!;
    const u = a.clone().sub(p), v = b.clone().sub(p), s = p.clone().add(u.clone().setLength(Math.min(R, u.length() / 2))), e = p.clone().add(v.clone().setLength(Math.min(R, v.length() / 2)));
    if (i) sh.lineTo(s.x, s.y); else sh.moveTo(s.x, s.y);
    if (R > 0) sh.quadraticCurveTo(p.x, p.y, e.x, e.y);
  });
  sh.closePath();
  return sh;
}

/** Turned by `rot` about the origin and set down on y = 0 in the middle. */
export function stand(rot: V3, ...gs: Geo[]): Geo[] {
  const out = gs.map(g => new Geo().merge(g, { rot }));
  return drop(...out);
}
/** For the hand: leaning by `rot` with its lower end on the origin, where the fist is. */
export function grip(rot: V3, ...gs: Geo[]): Geo[] {
  const out = gs.map(g => new Geo().merge(g, { rot })), y = Math.min(...out.map(g => (g.vertexCount ? g.bounds().min.y : 0)));
  for (const g of out) for (let i = 1; i < g.pos.length; i += 3) g.pos[i]! -= y;
  return out;
}
/** All of them together: lowest point on y = 0, middle on the origin. */
export function drop(...gs: Geo[]): Geo[] {
  const b = new THREE.Box3();
  for (const g of gs) if (g.vertexCount) b.union(g.bounds());
  const x = (b.min.x + b.max.x) / 2, z = (b.min.z + b.max.z) / 2, y = b.min.y;
  for (const g of gs) for (let i = 0; i < g.pos.length; i += 3) { g.pos[i]! -= x; g.pos[i + 1]! -= y; g.pos[i + 2]! -= z; }
  return gs;
}
export const HANDLE = '#5FC4B8';
/** The end of a knife, a spoon or a fork that the hand holds, from y = 0 to 0.24. */
export function handle(g: Geo, c: string): void {
  slab(g, blob([[0, 0], [0.036, 0.01], [0.047, 0.05], [0.041, 0.12], [0.031, 0.205], [0.027, 0.24], [0, 0.244], [-0.027, 0.24], [-0.031, 0.205], [-0.041, 0.12], [-0.047, 0.05], [-0.036, 0.01]], 44), 0.05, { c: G(c, 0.2, 0.18) }, 0.022, 4, 4);
  for (const y of [0.06, 0.115]) egg(g, [0, y, 0.0245], [0.0125, 0.0125, 0.006], hi(c, 0.7), 10);
  rbox(g, 0.05, 0.026, 0.046, { at: [0, 0.243, 0], c: G(GOLD, 0.2, 0.3) }, 0.012, 2);
}

/** Slice of an orange or a lemon, facing +z. */
export function citrus(g: Geo, at: V3, r: number, peel: string, pulp: string, rot: V3 = [0, 0, 0], from = 0, to = TAU): void {
  const w = new Geo(), sh = new THREE.Shape();
  if (to - from >= TAU - 0.01) sh.absarc(0, 0, r, 0, TAU, false); else { sh.absarc(0, 0, r, from, to, false); sh.closePath(); }
  slab(w, sh, 0.034, { c: G(peel, 0.1, 0.1) }, 0.01, 22);
  const sh2 = new THREE.Shape();
  if (to - from >= TAU - 0.01) sh2.absarc(0, 0, r * 0.87, 0, TAU, false); else { sh2.absarc(0, 0, r * 0.87, from, to, false); sh2.closePath(); }
  slab(w, sh2, 0.039, { c: '#FFF3D6' }, 0.004, 22, 1);
  const n = Math.round((to - from) / (TAU / 8));
  for (let i = 0; i < n; i++) {
    const a = from + ((i + 0.5) / n) * (to - from), b = PI / 8 - 0.08, R = r * 0.79, q = r * 0.12;
    slab(w, poly([[Math.cos(a) * q, Math.sin(a) * q], [Math.cos(a - b) * R, Math.sin(a - b) * R], [Math.cos(a) * R * 1.05, Math.sin(a) * R * 1.05], [Math.cos(a + b) * R, Math.sin(a + b) * R]], r * 0.1), 0.046, { c: G(pulp, 0.06, 0.12) }, 0.006, 3, 1);
  }
  g.merge(w, { at, rot });
}
/** Straw with coloured bands that bends near its end. */
export function straw(g: Geo, path: V3[], r: number, c: string): void {
  const a = col(c), b = col(WHITE), cv = new THREE.CatmullRomCurve3(path.map(q => new THREE.Vector3(...q)), false, 'catmullrom', 0.12), n = 44, y0 = path[0]![1];
  const rows: V3[][] = [], F = cv.computeFrenetFrames(n);
  for (let i = 0; i <= n; i++) { const q = cv.getPointAt(i / n); rows.push(Array.from({ length: 12 }, (_, j) => { const u = (j / 12) * TAU, v = q.clone().addScaledVector(F.normals[i]!, Math.cos(u) * r).addScaledVector(F.binormals[i]!, Math.sin(u) * r); return [v.x, v.y, v.z] as V3; })); }
  const L = r * 3.2;
  for (let i = 0; i < n; i++) skin(g, [rows[i]!, rows[i + 1]!], { c: Math.floor((cv.getPointAt((i + 0.5) / n).y - y0 + (cv.getPointAt((i + 0.5) / n).x - path[0]![0]) * 0.8 + 10) / L) % 2 ? a : b });
  const e = cv.getPointAt(1), t = cv.getTangentAt(1);
  g.add(new THREE.RingGeometry(r * 0.55, r, 12), { at: [e.x, e.y, e.z], q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), t), c: hi(c, 0.5) });
  g.add(new THREE.CircleGeometry(r * 0.6, 12), { at: [e.x - t.x * 0.001, e.y - t.y * 0.001, e.z - t.z * 0.001], q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), t), c: lo(c, 0.35) });
}
/** The same model `k` times its size (they are drawn large, then made to fit beside a child). */
export const sized = (k: number, fn: ModelFn): ModelFn => (p, rnd): Model => {
  const m = fn(p, rnd), dyn = m.dyn, big = (g?: Geo): void => { if (g) for (let i = 0; i < g.pos.length; i++) g.pos[i]! *= k; };
  big(m.hard); big(m.soft);
  return dyn ? { ...m, dyn: () => { const d = dyn(); d.obj.scale.multiplyScalar(k); return d; } } : m;
};
export { hi, lo, mix };
