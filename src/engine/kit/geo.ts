/**
 * Geo — a tiny mesh builder: chunky primitives with per-vertex colour merged into ONE geometry.
 * Every model in the game is made with it (no model files). Conventions:
 *  - units: 1 = a critter's height; +y up; a model's front faces +z.
 *  - colours: sRGB hex or palette names; gradients run along the part's local y.
 *  - `sway`: wind weight (0 = rigid). `glow`: self-light weight used at night (windows, lamps).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { col, type ColorLike } from './palette';

export type V3 = [number, number, number];

/** Flat colour, vertical gradient [bottom, top] (optional third = power), or a per-vertex function. */
export type Paint =
  | ColorLike
  | { y: [ColorLike, ColorLike]; pow?: number }
  | { fn: (p: THREE.Vector3, n: THREE.Vector3, t: number) => THREE.Color };

export interface Xf {
  at?: V3;
  /** Euler XYZ in radians. */
  rot?: V3;
  /** Orientation as a quaternion (wins over `rot`). */
  q?: THREE.Quaternion;
  s?: number | V3;
}

export interface Part extends Xf {
  c: Paint;
  /** Wind sway weight: number, or [bottom, top] along local y. */
  sway?: number | [number, number];
  glow?: number;
  /** How long the fur grows here (1 = normal), for materials with fur; a furry part does not sway. */
  fuzz?: number | ((p: THREE.Vector3, n: THREE.Vector3) => number);
  /** Flat-shaded facets instead of smooth normals. */
  flat?: boolean;
  /** Cut crystal (material.ts `FRAG_GEM`): 1 = it stays where it is and light plays inside it, 2 = small, or it moves. */
  gem?: 1 | 2;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _n = new THREE.Vector3();
const _nm = new THREE.Matrix3();
const _c = new THREE.Color();

export function xfMatrix(x: Xf, out = new THREE.Matrix4()): THREE.Matrix4 {
  const at = x.at ?? [0, 0, 0];
  const rot = x.rot ?? [0, 0, 0];
  const s = x.s ?? 1;
  _p.set(at[0], at[1], at[2]);
  if (x.q) _q.copy(x.q); else _q.setFromEuler(_e.set(rot[0], rot[1], rot[2], 'XYZ'));
  if (typeof s === 'number') _s.set(s, s, s); else _s.set(s[0], s[1], s[2]);
  return out.compose(_p, _q, _s);
}

/** Smooth 2D profile through control points (Catmull-Rom), for lathes: [radius, y][]. */
export function profile(pts: [number, number][], steps = 4): THREE.Vector2[] {
  const curve = new THREE.SplineCurve(pts.map(p => new THREE.Vector2(p[0], p[1])));
  const out = curve.getPoints((pts.length - 1) * steps);
  for (const v of out) if (v.x < 0) v.x = 0;
  return out;
}

/** Mesh resolution scale for everything built inside `withDetail` (far-away characters use fewer segments). */
let DETAIL = 1;
export function withDetail<T>(k: number, fn: () => T): T {
  const prev = DETAIL;
  DETAIL = k;
  try { return fn(); } finally { DETAIL = prev; }
}
/** Scale a segment count by the current detail (never below `min`, never above the full count). */
export const sg = (n: number, min = 5): number => (DETAIL === 1 ? n : Math.max(Math.min(n, min), Math.round(n * DETAIL)));

// Balls and rounded boxes are most of what everything is made of: the shape is worked out once for each number
// of segments, and only stretched after that (the corners are the ones three's own classes give).

const BALLS = new Map<number, { P: Float32Array; I: ArrayLike<number> }>();
/** A ball of radius 1: its corners (their normals too) and its triangles. */
function unitBall(seg: number, rows: number): { P: Float32Array; I: ArrayLike<number> } {
  const key = seg * 1000 + rows;
  let b = BALLS.get(key);
  if (!b) {
    const g = new THREE.SphereGeometry(1, seg, rows);
    BALLS.set(key, (b = { P: g.getAttribute('position').array as Float32Array, I: g.index!.array }));
  }
  return b;
}

const BOXES = new Map<number, { S: Int8Array; N: Float32Array }>();
/** A rounded box: for each corner, which of the eight corners of the box it belongs to (`S`) and where it faces (`N`). */
function unitBox(seg: number): { S: Int8Array; N: Float32Array } {
  let b = BOXES.get(seg);
  if (!b) {
    const n = seg * 2 + 1, step = 0.5 / n;
    const P = new THREE.BoxGeometry(1, 1, 1, n, n, n).toNonIndexed().getAttribute('position').array;
    b = { S: new Int8Array(P.length), N: new Float32Array(P.length) };
    for (let i = 0; i < P.length; i++) b.S[i] = Math.sign(P[i]!);
    for (let i = 0; i < P.length; i += 3) {
      const x = P[i]! - b.S[i]! * step, y = P[i + 1]! - b.S[i + 1]! * step, z = P[i + 2]! - b.S[i + 2]! * step, l = Math.sqrt(x * x + y * y + z * z) || 1;
      b.N[i] = x / l; b.N[i + 1] = y / l; b.N[i + 2] = z / l;
    }
    BOXES.set(seg, b);
  }
  return b;
}

export class Geo {
  pos: number[] = [];
  nor: number[] = [];
  colr: number[] = [];
  fx: number[] = [];
  idx: number[] = [];

  get vertexCount(): number { return this.pos.length / 3; }
  get triCount(): number { return this.idx.length / 3; }

  /** Append any three geometry with a transform and paint. */
  add(g: THREE.BufferGeometry, o: Part): this {
    let geom = g;
    if (o.flat) { geom = g.index ? g.toNonIndexed() : g; geom.computeVertexNormals(); }
    const P = geom.getAttribute('position') as THREE.BufferAttribute;
    let N = geom.getAttribute('normal') as THREE.BufferAttribute | undefined;
    if (!N) { geom.computeVertexNormals(); N = geom.getAttribute('normal') as THREE.BufferAttribute; }
    this.put(P.array, N.array, geom.index?.array ?? null, o);
    if (geom !== g) geom.dispose();
    g.dispose();
    return this;
  }

  /** Append corners with their normals (three numbers each), painted and moved by `o`. */
  private put(P: ArrayLike<number>, N: ArrayLike<number>, I: ArrayLike<number> | null, o: Part): this {
    const count = P.length / 3;
    // local y range for gradients
    let y0 = Infinity, y1 = -Infinity;
    for (let i = 1; i < P.length; i += 3) { const y = P[i]!; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const yr = y1 - y0 || 1;
    xfMatrix(o, _m);
    _nm.getNormalMatrix(_m);
    const m = _m.elements, k = _nm.elements;
    const { pos, nor, colr, fx, idx } = this, base = this.vertexCount;
    const paint = o.c;
    const flatC = typeof paint === 'string' || typeof paint === 'number' || paint instanceof THREE.Color ? col(paint) : null;
    const grad = !flatC && 'y' in (paint as object) ? (paint as { y: [ColorLike, ColorLike]; pow?: number }) : null;
    const g0 = grad ? col(grad.y[0]) : null;
    const g1 = grad ? col(grad.y[1]) : null;
    const fn = !flatC && !grad ? (paint as { fn: (p: THREE.Vector3, n: THREE.Vector3, t: number) => THREE.Color }).fn : null;
    const sw = o.sway;
    const glow = (o.glow ?? 0) + (o.gem ? o.gem * 10 : 0), fz = o.fuzz;
    if (flatC) _c.copy(flatC);
    for (let i = 0; i < count; i++) {
      const j = i * 3;
      _p.set(P[j]!, P[j + 1]!, P[j + 2]!);
      _n.set(N[j]!, N[j + 1]!, N[j + 2]!);
      const t = (_p.y - y0) / yr;
      if (g0 && g1) _c.copy(g0).lerp(g1, grad!.pow ? Math.pow(t, grad!.pow) : t);
      else if (fn) _c.copy(fn(_p, _n, t));
      // the same channel carries wind (over 0) or fur (under 0)
      const sway = fz !== undefined ? -(typeof fz === 'number' ? fz : fz(_p, _n)) : sw === undefined ? 0 : typeof sw === 'number' ? sw : sw[0] + (sw[1] - sw[0]) * t;
      const { x, y, z } = _p, a = _n.x, b = _n.y, c = _n.z;
      const nx = k[0]! * a + k[3]! * b + k[6]! * c, ny = k[1]! * a + k[4]! * b + k[7]! * c, nz = k[2]! * a + k[5]! * b + k[8]! * c;
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      pos.push(m[0]! * x + m[4]! * y + m[8]! * z + m[12]!, m[1]! * x + m[5]! * y + m[9]! * z + m[13]!, m[2]! * x + m[6]! * y + m[10]! * z + m[14]!);
      nor.push(nx / l, ny / l, nz / l);
      colr.push(_c.r, _c.g, _c.b);
      fx.push(sway, glow);
    }
    if (I) for (let i = 0; i < I.length; i++) idx.push(base + I[i]!);
    else for (let i = 0; i < count; i++) idx.push(base + i);
    return this;
  }

  /** Append another Geo (optionally transformed). */
  merge(other: Geo, x?: Xf): this {
    const base = this.vertexCount, { pos, nor, colr, fx, idx } = this, P = other.pos, N = other.nor;
    if (x) {
      xfMatrix(x, _m);
      _nm.getNormalMatrix(_m);
      const m = _m.elements, k = _nm.elements;
      for (let i = 0, n = P.length; i < n; i += 3) {
        const px = P[i]!, py = P[i + 1]!, pz = P[i + 2]!, a = N[i]!, b = N[i + 1]!, c = N[i + 2]!;
        const nx = k[0]! * a + k[3]! * b + k[6]! * c, ny = k[1]! * a + k[4]! * b + k[7]! * c, nz = k[2]! * a + k[5]! * b + k[8]! * c;
        const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        pos.push(m[0]! * px + m[4]! * py + m[8]! * pz + m[12]!, m[1]! * px + m[5]! * py + m[9]! * pz + m[13]!, m[2]! * px + m[6]! * py + m[10]! * pz + m[14]!);
        nor.push(nx / l, ny / l, nz / l);
      }
    } else {
      for (let i = 0, n = P.length; i < n; i++) { pos.push(P[i]!); nor.push(N[i]!); }
    }
    for (let i = 0, n = other.colr.length; i < n; i++) colr.push(other.colr[i]!);
    for (let i = 0, n = other.fx.length; i < n; i++) fx.push(other.fx[i]!);
    for (let i = 0, n = other.idx.length; i < n; i++) idx.push(base + other.idx[i]!);
    return this;
  }

  // ───────── primitives (all centred on the origin before `at`) ─────────

  /** Sphere / ellipsoid (use `s: [x,y,z]`). */
  ball(r: number, o: Part, seg = 16): this {
    // tiny beads (petals, berries, highlights) get very few rows: a 6-row sphere costs 60+ triangles
    seg = sg(seg, 8);
    const rows = seg <= 5 ? 3 : seg <= 7 ? 4 : Math.max(6, Math.round(seg * 0.7));
    if (o.flat) return this.add(new THREE.SphereGeometry(r, seg, rows), o);
    const b = unitBall(seg, rows), P = new Float32Array(b.P.length);
    for (let i = 0; i < P.length; i++) P[i] = b.P[i]! * r;
    return this.put(P, b.P, b.I, o);
  }

  /** Upper half sphere (dome), flat side down at y=0. */
  dome(r: number, o: Part, seg = 16, closed = true): this {
    seg = sg(seg, 8);
    this.add(new THREE.SphereGeometry(r, seg, Math.max(4, Math.round(seg * 0.4)), 0, Math.PI * 2, 0, Math.PI / 2), o);
    if (closed) this.add(new THREE.CircleGeometry(r, seg).rotateX(Math.PI / 2), o);
    return this;
  }

  /** Rounded box. `bevel` is the corner radius (default 14% of the smallest side). */
  box(w: number, h: number, d: number, o: Part, bevel?: number): this {
    const r = bevel ?? Math.min(w, h, d) * 0.14;
    if (r <= 0.001) return this.add(new THREE.BoxGeometry(w, h, d), o);
    // fewer bevel segments on small corners: a 3-segment rounded box costs ~590 triangles
    const seg = r < 0.035 ? 1 : r < 0.1 ? 2 : 3;
    const round = Math.min(r, Math.min(w, h, d) / 2 - 0.0005);
    if (o.flat) return this.add(new RoundedBoxGeometry(w, h, d, seg, round), o);
    const b = unitBox(seg), P = new Float32Array(b.S.length), half = [w / 2 - round, h / 2 - round, d / 2 - round];
    for (let i = 0; i < P.length; i++) P[i] = half[i % 3]! * b.S[i]! + b.N[i]! * round;
    return this.put(P, b.N, null, o);
  }

  /** Cylinder / truncated cone. */
  cyl(rTop: number, rBot: number, h: number, o: Part, seg = 16, open = false): this {
    return this.add(new THREE.CylinderGeometry(rTop, rBot, h, sg(seg, 6), 1, open), o);
  }

  cone(r: number, h: number, o: Part, seg = 16): this {
    return this.add(new THREE.ConeGeometry(r, h, sg(seg, 6), 1), o);
  }

  /** Capsule along y: total height = len + 2r. */
  capsule(r: number, len: number, o: Part, seg = 12): this {
    return this.add(new THREE.CapsuleGeometry(r, len, DETAIL === 1 ? 5 : 3, sg(seg, 6)), o);
  }

  /** Torus in the XZ plane (a ring lying flat). `arc` < 2π makes an open ring. */
  ring(R: number, r: number, o: Part, seg = 20, tube = 8, arc = Math.PI * 2): this {
    return this.add(new THREE.TorusGeometry(R, r, sg(tube, 5), sg(seg, 8), arc).rotateX(Math.PI / 2), o);
  }

  /** Torus standing in the XY plane (facing +z). */
  hoop(R: number, r: number, o: Part, seg = 20, tube = 8, arc = Math.PI * 2): this {
    return this.add(new THREE.TorusGeometry(R, r, sg(tube, 5), sg(seg, 8), arc), o);
  }

  /** Surface of revolution around y from [radius, y] points (bottom → top). */
  lathe(pts: [number, number][] | THREE.Vector2[], o: Part, seg = 20): this {
    const v = (pts as unknown[]).map(p => (p instanceof THREE.Vector2 ? p : new THREE.Vector2((p as number[])[0], (p as number[])[1])));
    return this.add(new THREE.LatheGeometry(v, sg(seg, 8)), o);
  }

  /** Smooth lathe through control points (Catmull-Rom). */
  turned(ctrl: [number, number][], o: Part, seg = 20, steps = 4): this {
    return this.lathe(profile(ctrl, DETAIL === 1 ? steps : Math.max(2, Math.round(steps * (DETAIL + 0.15)))), o, seg);
  }

  /** Flat disc facing +y. */
  disc(r: number, o: Part, seg = 20): this {
    return this.add(new THREE.CircleGeometry(r, seg).rotateX(-Math.PI / 2), o);
  }

  /** Flat quad facing +z, centred. */
  quad(w: number, h: number, o: Part): this {
    return this.add(new THREE.PlaneGeometry(w, h), o);
  }

  /** Extruded 2D outline (in XY, facing +z), centred in depth, with a soft bevel. */
  extrude(outline: [number, number][] | THREE.Shape, depth: number, o: Part, bevel = 0.02, curve = 6): this {
    const shape = outline instanceof THREE.Shape ? outline : new THREE.Shape(outline.map(p => new THREE.Vector2(p[0], p[1])));
    const b = Math.min(bevel, depth / 2 - 0.001);
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(0.001, depth - b * 2), bevelEnabled: b > 0.001, bevelThickness: b, bevelSize: b, bevelSegments: b < 0.008 ? 1 : 2, curveSegments: curve, steps: 1,
    });
    g.translate(0, 0, -(depth - b * 2) / 2);
    return this.add(g, o);
  }

  /** Chubby star facing +z. */
  star(rOut: number, depth: number, o: Part, points = 5, inner = 0.52, round = 0.18): this {
    // tiny ones (corners of a cover, a rug's pattern) get fewer steps in their round tips: 240 triangles, not 840
    return this.extrude(starShape(rOut, points, inner, round), depth, o, Math.min(depth * 0.4, rOut * 0.12), rOut < 0.06 ? 2 : rOut < 0.12 ? 3 : 6);
  }

  /** Chubby heart facing +z (width ≈ size). */
  heart(size: number, depth: number, o: Part): this {
    return this.extrude(heartShape(size), depth, o, Math.min(depth * 0.4, size * 0.1));
  }

  /** Round tube along a smooth path. */
  tube(path: V3[], r: number, o: Part, seg = 12, radial = 7, closed = false): this {
    const curve = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(p[0], p[1], p[2])), closed, 'catmullrom', 0.5);
    return this.add(new THREE.TubeGeometry(curve, seg, r, radial, closed), o);
  }

  /** Tapered tube (radius varies along the path via `rAt(t)`), for tails, horns, branches. */
  taper(path: V3[], rAt: (t: number) => number, o: Part, seg = 12, radial = 8, caps = true): this {
    const curve = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'catmullrom', 0.5);
    const g = new THREE.TubeGeometry(curve, seg, 1, radial, false);
    const P = g.getAttribute('position') as THREE.BufferAttribute;
    const centre = new THREE.Vector3();
    const v = new THREE.Vector3();
    for (let i = 0; i <= seg; i++) {
      const t = i / seg;
      curve.getPointAt(t, centre);
      const r = rAt(t);
      for (let j = 0; j <= radial; j++) {
        const k = i * (radial + 1) + j;
        v.fromBufferAttribute(P, k).sub(centre).multiplyScalar(r).add(centre);
        P.setXYZ(k, v.x, v.y, v.z);
      }
    }
    g.computeVertexNormals();
    this.add(g, o);
    if (caps) {
      const a = curve.getPointAt(0), b = curve.getPointAt(1);
      const ra = rAt(0), rb = rAt(1);
      const at = o.at ?? [0, 0, 0];
      if (!o.rot && (o.s === undefined || o.s === 1)) {
        if (ra > 0.01) this.ball(ra, { ...o, at: [at[0] + a.x, at[1] + a.y, at[2] + a.z] }, 8);
        if (rb > 0.01) this.ball(rb, { ...o, at: [at[0] + b.x, at[1] + b.y, at[2] + b.z] }, 8);
      }
    }
    return this;
  }

  /**
   * Leaf / feather / fin: a flattened tube along a path. `wAt(t)` = half width, `thick` = half thickness.
   * `up` hints which way the flat side faces (default +y).
   */
  blade(path: V3[], wAt: (t: number) => number, thick: number, o: Part, seg = 8, up: V3 = [0, 1, 0]): this {
    const curve = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'catmullrom', 0.5);
    const radial = 6;
    const pos: number[] = [], idx: number[] = [];
    const c = new THREE.Vector3(), tan = new THREE.Vector3(), side = new THREE.Vector3(), nrm = new THREE.Vector3();
    const upv = new THREE.Vector3(up[0], up[1], up[2]);
    for (let i = 0; i <= seg; i++) {
      const t = i / seg;
      curve.getPointAt(t, c); curve.getTangentAt(t, tan);
      side.crossVectors(tan, upv);
      if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
      side.normalize();
      nrm.crossVectors(side, tan).normalize();
      const w = Math.max(0.0005, wAt(t));
      const th = thick * Math.min(1, w / (thick * 2) + 0.3);
      for (let j = 0; j < radial; j++) {
        const a = (j / radial) * Math.PI * 2;
        pos.push(c.x + side.x * Math.cos(a) * w + nrm.x * Math.sin(a) * th, c.y + side.y * Math.cos(a) * w + nrm.y * Math.sin(a) * th, c.z + side.z * Math.cos(a) * w + nrm.z * Math.sin(a) * th);
      }
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < radial; j++) {
      const a = i * radial + j, b = i * radial + ((j + 1) % radial), d = a + radial, e = b + radial;
      idx.push(a, d, b, b, d, e);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return this.add(g, o);
  }

  /** Bake into a BufferGeometry (position, normal, color, aFx[sway or −fur, glow, and 10 or 20 more for crystal]). */
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colr, 3));
    g.setAttribute('aFx', new THREE.Float32BufferAttribute(this.fx, 2));
    g.setIndex(this.vertexCount > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }

  /** Axis-aligned bounds of what has been added so far. */
  bounds(): THREE.Box3 {
    const b = new THREE.Box3();
    for (let i = 0; i < this.pos.length; i += 3) b.expandByPoint(_p.set(this.pos[i], this.pos[i + 1], this.pos[i + 2]));
    return b;
  }
}

export function starShape(rOut: number, points = 5, inner = 0.52, round = 0.18): THREE.Shape {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? rOut : rOut * inner;
    const a = Math.PI / 2 + (i * Math.PI) / points;
    pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
  }
  return roundedPoly(pts, rOut * round);
}

export function heartShape(size: number): THREE.Shape {
  const s = size / 2;
  const sh = new THREE.Shape();
  sh.moveTo(0, -s * 0.95);
  sh.bezierCurveTo(-s * 0.35, -s * 0.6, -s * 1.15, -s * 0.05, -s * 1.0, s * 0.48);
  sh.bezierCurveTo(-s * 0.9, s * 1.02, -s * 0.22, s * 1.08, 0, s * 0.52);
  sh.bezierCurveTo(s * 0.22, s * 1.08, s * 0.9, s * 1.02, s * 1.0, s * 0.48);
  sh.bezierCurveTo(s * 1.15, -s * 0.05, s * 0.35, -s * 0.6, 0, -s * 0.95);
  return sh;
}

/** Polygon with rounded corners (quadratic through each corner). */
export function roundedPoly(pts: THREE.Vector2[], radius: number): THREE.Shape {
  const sh = new THREE.Shape();
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i + n - 1) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
    const d0 = p0.clone().sub(p1), d1 = p2.clone().sub(p1);
    const r0 = Math.min(radius, d0.length() / 2), r1 = Math.min(radius, d1.length() / 2);
    const a = p1.clone().add(d0.normalize().multiplyScalar(r0));
    const b = p1.clone().add(d1.normalize().multiplyScalar(r1));
    if (i === 0) sh.moveTo(a.x, a.y); else sh.lineTo(a.x, a.y);
    sh.quadraticCurveTo(p1.x, p1.y, b.x, b.y);
  }
  sh.closePath();
  return sh;
}

/** Rounded rectangle outline centred on the origin. */
export function roundRect(w: number, h: number, r: number): THREE.Shape {
  const x = -w / 2, y = -h / 2;
  const sh = new THREE.Shape();
  sh.moveTo(x + r, y);
  sh.lineTo(x + w - r, y); sh.quadraticCurveTo(x + w, y, x + w, y + r);
  sh.lineTo(x + w, y + h - r); sh.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  sh.lineTo(x + r, y + h); sh.quadraticCurveTo(x, y + h, x, y + h - r);
  sh.lineTo(x, y + r); sh.quadraticCurveTo(x, y, x + r, y);
  return sh;
}

/** Deterministic small PRNG for model variation (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
