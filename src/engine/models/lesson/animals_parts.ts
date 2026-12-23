/**
 * The hand that makes the animals of the lessons: a body is modelled like clay, as soft lumps that melt into each
 * other (no seams where a neck or a leg begins), then skinned once with an even mesh. The skin is painted by the
 * lump it came from, a little warm and dark in the folds and lighter on top. The face is the same for all of them:
 * ink eyes with a light, powder cheeks, a small smile, laid on the skin wherever it is.
 */
import * as THREE from 'three';
import { Geo, withDetail, type V3 } from '../../kit/geo';
import { col, lighten, mix, shade, type ColorLike } from '../../kit/palette';
import { ear, type EarShape } from '../../critter/sculpt';

export const INK = '#4A3B5C', BLUSH = '#FF8FA8', WHITE = '#FFFFFF';

type C3 = THREE.Color;
interface Lump { cut: boolean; k: number; kc: number; c: C3; x: number; y: number; z: number; R: number; d: (x: number, y: number, z: number) => number }
/** A stain painted on the skin: an egg in space, whatever falls inside takes its colour. */
interface Stain { inv: THREE.Matrix4; c: C3; soft: number; on?: C3 }

export interface LumpOpts {
  rot?: V3;
  /** How far it melts into what is already there (in the units of the current frame). */
  k?: number;
  /** How wide the change of colour is. */
  kc?: number;
  /** Paths: flattened across this direction, this many times. */
  flat?: V3; thin?: number;
  cut?: boolean;
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const step = (a: number, b: number, v: number): number => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _u = new THREE.Vector3(), _w = new THREE.Vector3();

/** The same colour, deeper and purer (what a soft toy shows where less light falls), a touch lilac. */
const deeper = (c: C3, k: number, v: number): C3 => new THREE.Color(c.r ** k * 0.97, c.g ** k * 0.97, c.b ** k * 0.97).lerp(_lilac, v);
const _lilac = new THREE.Color('#7B63B8');

/** A colour in the light of the toy box: lighter on top, a deeper underside, folds deeper still. */
function lit(c: C3, ny: number, fold: number): C3 {
  const t = clamp01(ny * 0.55 + 0.55), out = deeper(c, 1.42, 0.05).lerp(mix(c, '#FFFFFF', 0.15), step(0, 1, t) * 0.55 + t * 0.45);
  return fold > 0 ? out.lerp(deeper(c, 1.95, 0.13), fold * 0.75) : out;
}

export interface Frame { m: THREE.Matrix4; k: number }

export class Clay {
  private lumps: Lump[] = [];
  private stains: Stain[] = [];
  private m = new THREE.Matrix4();
  private k = 1;
  /** Everything ends flat on the floor at y = 0 (off for what flies or floats). */
  floor = true;

  constructor(readonly g: Geo, readonly cell: number) {}

  // ── where we are working ──

  /** Work inside a turned, moved and evenly scaled frame. */
  in(at: V3, rot: V3, s: number, fn: () => void): this {
    const m = this.m, k = this.k;
    this.m = m.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], 'YXZ')), new THREE.Vector3(s, s, s)));
    this.k = k * s;
    fn();
    this.m = m; this.k = k;
    return this;
  }
  frame(): Frame { return { m: this.m.clone(), k: this.k }; }
  use(f: Frame, fn: () => void): void { const m = this.m, k = this.k; this.m = f.m; this.k = f.k; fn(); this.m = m; this.k = k; }

  // ── lumps ──

  ball(at: V3, r: number | V3, c: ColorLike, o: LumpOpts = {}): this {
    const R: V3 = typeof r === 'number' ? [r, r, r] : r, K = this.k;
    const m = this.m.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.rot ?? [0, 0, 0]))), new THREE.Vector3(1, 1, 1)));
    const e = m.clone().invert().elements, a = 1 / R[0], b = 1 / R[1], q = 1 / R[2];
    _v.setFromMatrixPosition(m);
    this.lumps.push({
      cut: !!o.cut, k: (o.k ?? Math.min(...R) * 0.5) * K, kc: (o.kc ?? 0) * K, c: col(c), x: _v.x, y: _v.y, z: _v.z, R: Math.max(...R) * K,
      d: (x, y, z) => {
        const X = (e[0]! * x + e[4]! * y + e[8]! * z + e[12]!) * a, Y = (e[1]! * x + e[5]! * y + e[9]! * z + e[13]!) * b, Z = (e[2]! * x + e[6]! * y + e[10]! * z + e[14]!) * q;
        const k0 = Math.sqrt(X * X + Y * Y + Z * Z), k1 = Math.sqrt(X * X * a * a + Y * Y * b * b + Z * Z * q * q);
        return (k1 < 1e-6 ? -Math.min(R[0], R[1], R[2]) : (k0 * (k0 - 1)) / k1) * K;
      },
    });
    return this;
  }

  /** A soft tube through points, each with its own radius. */
  limb(path: V3[], radii: number | number[], c: ColorLike, o: LumpOpts = {}): this {
    const K = this.k, pts = path.map(p => new THREE.Vector3(...p).applyMatrix4(this.m)), rr = typeof radii === 'number' ? path.map(() => radii) : radii;
    const n = path.length === 2 ? 1 : (path.length - 1) * 5, curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
    const P: number[] = [], box = new THREE.Box3();
    // no tip thinner than the mesh can hold: they end round
    const least = ((o.thin ?? 1) > 1 ? 1.1 : 0.9) * (this.cell / K);
    let big = 0;
    for (let i = 0; i <= n; i++) {
      const t = i / n, f = t * (rr.length - 1), j = Math.min(rr.length - 2, Math.floor(f)), u = f - j, r1 = rr[j]!, r2 = rr[j + 1]!, r0 = rr[j - 1] ?? r1, r3 = rr[j + 2] ?? r2;
      const r = Math.max(least, 0.5 * (2 * r1 + (r2 - r0) * u + (2 * r0 - 5 * r1 + 4 * r2 - r3) * u * u + (3 * r1 - r0 - 3 * r2 + r3) * u * u * u)) * K;
      const p = n === 1 ? pts[i]! : curve.getPoint(t);
      P.push(p.x, p.y, p.z, r); box.expandByPoint(p); big = Math.max(big, r);
    }
    const mid = box.getCenter(new THREE.Vector3()), R = box.getSize(new THREE.Vector3()).length() / 2 + big;
    const fl = o.flat ? new THREE.Vector3(...o.flat).transformDirection(this.m) : null, th = (o.thin ?? 1) - 1;
    this.lumps.push({
      cut: !!o.cut, k: (o.k ?? Math.min(...rr) * 0.6) * K, kc: (o.kc ?? 0) * K, c: col(c), x: mid.x, y: mid.y, z: mid.z, R,
      d: (x, y, z) => {
        let best = 1e9;
        for (let i = 0; i < P.length - 4; i += 4) {
          const ax = P[i]!, ay = P[i + 1]!, az = P[i + 2]!, bx = P[i + 4]! - ax, by = P[i + 5]! - ay, bz = P[i + 6]! - az, px = x - ax, py = y - ay, pz = z - az;
          const h = clamp01((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1));
          let qx = px - bx * h, qy = py - by * h, qz = pz - bz * h;
          if (fl) { const s = (qx * fl.x + qy * fl.y + qz * fl.z) * th; qx += fl.x * s; qy += fl.y * s; qz += fl.z * s; }
          const d = Math.sqrt(qx * qx + qy * qy + qz * qz) - (P[i + 3]! + (P[i + 7]! - P[i + 3]!) * h);
          if (d < best) best = d;
        }
        return best;
      },
    });
    return this;
  }

  /** A lump of its own (an ear that hangs, a mane): skinned apart, so its colour ends where it ends. */
  apart(fn: (E: Clay) => void, cell = this.cell): this {
    const E = new Clay(this.g, cell);
    E.m = this.m.clone(); E.k = this.k; E.floor = this.floor;
    fn(E); E.skin();
    return this;
  }

  /** Both sides: `fn(1)` and `fn(-1)`. */
  both(fn: (s: 1 | -1) => void): this { fn(1); fn(-1); return this; }

  /** Paint what falls inside an egg (`soft` = share of its radius over which it melts). `on`: only over that colour. */
  stain(at: V3, r: number | V3, c: ColorLike, soft = 0.2, rot: V3 = [0, 0, 0], on?: ColorLike): this {
    const R = typeof r === 'number' ? new THREE.Vector3(r, r, r) : new THREE.Vector3(...r);
    const m = this.m.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), R));
    this.stains.push({ inv: m.invert(), c: col(c), soft, on: on === undefined ? undefined : col(on) });
    return this;
  }

  // ── the skin ──

  private dist(x: number, y: number, z: number): number {
    let d = 1e3;
    for (const l of this.lumps) {
      const dx = x - l.x, dy = y - l.y, dz = z - l.z, k = l.k, far = d + k + l.R;
      if (!l.cut) {
        if (far > 0 && dx * dx + dy * dy + dz * dz > far * far) continue;
        const e = l.d(x, y, z);
        if (e >= d + k) continue;
        if (e <= d - k) { d = e; continue; }
        const h = 0.5 + (0.5 * (d - e)) / k;
        d = d + (e - d) * h - k * h * (1 - h);
      } else {
        const e = -l.d(x, y, z);
        if (e <= d - k) continue;
        if (e >= d + k) { d = e; continue; }
        const h = 0.5 + (0.5 * (e - d)) / k;
        d = d + (e - d) * h + k * h * (1 - h);
      }
    }
    if (this.floor) { const e = -y, k = this.cell * 0.7; if (e > d - k) { const h = clamp01(0.5 + (0.5 * (e - d)) / k); d = d + (e - d) * h + k * h * (1 - h); } }
    return d;
  }

  private colour(x: number, y: number, z: number): C3 {
    let d = 1e3;
    const c = new THREE.Color();
    for (const l of this.lumps) {
      const e = l.cut ? -l.d(x, y, z) : l.d(x, y, z), k = l.k, kc = Math.max(l.kc, this.cell * 0.8), w = l.cut ? step(-kc, kc, e - d) : step(-kc, kc, d - e);
      if (w > 0) c.lerp(l.c, w);
      const h = clamp01(0.5 + (0.5 * (l.cut ? e - d : d - e)) / k);
      d = l.cut ? d + (e - d) * h + k * h * (1 - h) : d + (e - d) * h - k * h * (1 - h);
    }
    for (const s of this.stains) {
      const r = _w.set(x, y, z).applyMatrix4(s.inv).length();
      if (r >= 1) continue;
      let w = 1 - step(1 - s.soft, 1, r);
      if (s.on) w *= 1 - step(0.02, 0.12, Math.abs(c.r - s.on.r) + Math.abs(c.g - s.on.g) + Math.abs(c.b - s.on.b));
      c.lerp(s.c, w);
    }
    return c;
  }

  private normal(p: THREE.Vector3, out: THREE.Vector3): number {
    const e = this.cell * 0.4, { x, y, z } = p;
    out.set(this.dist(x + e, y, z) - this.dist(x - e, y, z), this.dist(x, y + e, z) - this.dist(x, y - e, z), this.dist(x, y, z + e) - this.dist(x, y, z - e)).divideScalar(2 * e);
    const l = out.length() || 1;
    out.divideScalar(l);
    return l;
  }

  /** Put a point on the skin (and leave its normal in `n`). */
  private settle(p: THREE.Vector3, n: THREE.Vector3, times = 3, most = Infinity): void {
    for (let i = 0; i < times; i++) {
      const g = this.normal(p, n), d = this.dist(p.x, p.y, p.z) / Math.max(0.6, g);
      p.addScaledVector(n, -Math.max(-most, Math.min(most, d)));
    }
    this.normal(p, n);
  }

  private shadeAt(p: THREE.Vector3, n: THREE.Vector3, c: C3): C3 {
    const a = this.cell * 2.2, b = this.cell * 5.5;
    const o1 = clamp01(this.dist(p.x + n.x * a, p.y + n.y * a, p.z + n.z * a) / a), o2 = clamp01(this.dist(p.x + n.x * b, p.y + n.y * b, p.z + n.z * b) / b);
    return lit(c, n.y, clamp01((1 - o1) * 0.55 + (1 - o2) * 0.6));
  }

  /** Skin everything modelled so far (once, before the face is laid on). */
  skin(): this {
    const h = this.cell, box = new THREE.Box3();
    for (const l of this.lumps) if (!l.cut) { box.expandByPoint(_v.set(l.x - l.R, l.y - l.R, l.z - l.R)); box.expandByPoint(_v.set(l.x + l.R, l.y + l.R, l.z + l.R)); }
    if (this.floor) box.min.y = Math.max(box.min.y, 0);
    const o = box.min.clone().addScalar(-h * 1.5), nx = Math.ceil((box.max.x - o.x) / h) + 3, ny = Math.ceil((box.max.y - o.y) / h) + 3, nz = Math.ceil((box.max.z - o.z) / h) + 3;
    const F = new Float32Array(nx * ny * nz), at = (i: number, j: number, k: number): number => i + nx * (j + ny * k), B = 4;
    // far from the skin a whole block is inside or outside: only the blocks it passes through are measured
    for (let K = 0; K < nz; K += B) for (let J = 0; J < ny; J += B) for (let I = 0; I < nx; I += B) {
      const d = this.dist(o.x + (I + 1.5) * h, o.y + (J + 1.5) * h, o.z + (K + 1.5) * h), all = Math.abs(d) > h * 2.6 * 1.55;
      for (let k = K; k < Math.min(nz, K + B); k++) for (let j = J; j < Math.min(ny, J + B); j++) for (let i = I; i < Math.min(nx, I + B); i++) F[at(i, j, k)] = all ? d : this.dist(o.x + i * h, o.y + j * h, o.z + k * h);
    }
    const id = new Int32Array(F.length).fill(-1), pos: number[] = [], idx: number[] = [];
    const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]] as const;
    const f = new Float64Array(8);
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      let s = 0;
      for (let q = 0; q < 8; q++) { f[q] = F[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]!; if (f[q]! < 0) s++; }
      if (s === 0 || s === 8) continue;
      let x = 0, y = 0, z = 0, c = 0;
      for (const [a, b] of E) {
        const u = f[a]!, v = f[b]!;
        if (u < 0 === v < 0) continue;
        const t = u / (u - v);
        x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; c++;
      }
      id[at(i, j, k)] = pos.length / 3;
      pos.push(o.x + (i + x / c) * h, o.y + (j + y / c) * h, o.z + (k + z / c) * h);
    }
    const quad = (a: number, b: number, c: number, d: number, inside: boolean): void => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return;
      // nobody sees the soles
      if (this.floor && pos[a * 3 + 1]! < h * 0.12 && pos[b * 3 + 1]! < h * 0.12 && pos[c * 3 + 1]! < h * 0.12 && pos[d * 3 + 1]! < h * 0.12) return;
      if (inside) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c);
    };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const a = F[at(i, j, k)]! < 0;
      if (a !== F[at(i + 1, j, k)]! < 0) quad(id[at(i, j - 1, k - 1)]!, id[at(i, j, k - 1)]!, id[at(i, j, k)]!, id[at(i, j - 1, k)]!, a);
      if (a !== F[at(i, j + 1, k)]! < 0) quad(id[at(i - 1, j, k - 1)]!, id[at(i - 1, j, k)]!, id[at(i, j, k)]!, id[at(i, j, k - 1)]!, a);
      if (a !== F[at(i, j, k + 1)]! < 0) quad(id[at(i - 1, j - 1, k)]!, id[at(i, j - 1, k)]!, id[at(i, j, k)]!, id[at(i - 1, j, k)]!, a);
    }
    const nor: number[] = [], cols: C3[] = [], p = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < pos.length; i += 3) {
      p.set(pos[i]!, pos[i + 1]!, pos[i + 2]!);
      this.settle(p, n, 2, h * 0.6);
      if (this.floor && p.y < 0) p.y = 0;
      pos[i] = p.x; pos[i + 1] = p.y; pos[i + 2] = p.z;
      nor.push(n.x, n.y, n.z);
      cols.push(this.shadeAt(p, n, this.colour(p.x, p.y, p.z)));
    }
    this.put(pos, nor, idx, cols);
    return this;
  }

  private put(pos: number[], nor: number[], idx: number[], cols: C3[]): void {
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    b.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    b.setIndex(idx);
    let i = 0;
    this.g.add(b, { c: { fn: () => cols[i++]! } });
  }

  // ── what is laid on the skin (all in the current frame, seen from its front unless `from` says) ──

  /** The point of the skin that is seen looking from `from` (a direction, default the front) at x, y. */
  touch(x: number, y: number, from: V3 = [0, 0, 1]): { p: THREE.Vector3; n: THREE.Vector3 } {
    const dir = new THREE.Vector3(...from).normalize(), up = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0), side = new THREE.Vector3().crossVectors(up, dir).normalize();
    up.crossVectors(dir, side);
    const p = side.multiplyScalar(x).addScaledVector(up, y).addScaledVector(dir, 4).applyMatrix4(this.m), d = dir.transformDirection(this.m).negate(), n = new THREE.Vector3();
    for (let i = 0, s = 0; i < 90 && s < 9 * this.k; i++) { const e = this.dist(p.x, p.y, p.z); if (e < this.cell * 0.02) break; p.addScaledVector(d, e * 0.8); s += e * 0.8; }
    this.settle(p, n, 2);
    return { p, n };
  }

  /** The nearest point of the skin to a point of the frame. */
  near(at: V3): { p: THREE.Vector3; n: THREE.Vector3 } { const p = new THREE.Vector3(...at).applyMatrix4(this.m), n = new THREE.Vector3(); this.settle(p, n, 6); return { p, n }; }

  /** A mark that follows the skin: `rx`, `ry` its size, `shape(angle)` its outline, `soft` how much of it melts. */
  mark(x: number, y: number, rx: number, ry: number, c: ColorLike, o: { from?: V3; at?: V3; rot?: number; soft?: number; shape?: (a: number) => number; lift?: number; seg?: number; rows?: number; k?: number; under?: ColorLike } = {}): this {
    const { p, n } = o.at ? this.near(o.at) : this.touch(x, y, o.from), K = this.k, soft = o.soft ?? 0.14, N = o.seg ?? 24, rows = o.rows ?? 6, lift = (o.lift ?? 0.1) * this.cell;
    _u.set(0, 1, 0).transformDirection(this.m);
    if (Math.abs(_u.dot(n)) > 0.9) _u.set(0, 0, -1).transformDirection(this.m);
    const side = new THREE.Vector3().crossVectors(_u, n).normalize(), up = new THREE.Vector3().crossVectors(n, side), cs = Math.cos(o.rot ?? 0), sn = Math.sin(o.rot ?? 0);
    const pos: number[] = [], nor: number[] = [], idx: number[] = [], cols: C3[] = [], q = new THREE.Vector3(), m = new THREE.Vector3(), ink = col(c);
    const add = (s: number, a: number): void => {
      const e = s * (o.shape ? o.shape(a) : 1), ex = Math.cos(a) * rx * e * K, ey = Math.sin(a) * ry * e * K;
      q.copy(p).addScaledVector(side, cs * ex - sn * ey).addScaledVector(up, sn * ex + cs * ey);
      this.settle(q, m, 3);
      const under = o.under === undefined ? this.colour(q.x, q.y, q.z) : col(o.under).clone(), w = (1 - step(1 - soft, 1, s)) * (o.k ?? 1);
      cols.push(this.shadeAt(q, m, under.lerp(ink, w)));
      q.addScaledVector(m, s >= 1 ? -lift * 0.5 : lift);
      pos.push(q.x, q.y, q.z); nor.push(m.x, m.y, m.z);
    };
    add(0, 0);
    for (let r = 1; r <= rows; r++) for (let i = 0; i < N; i++) add(r === rows ? 1 : 1 - (1 - r / rows) ** 1.25 * 1, (i / N) * Math.PI * 2);
    for (let i = 0; i < N; i++) idx.push(0, 1 + i, 1 + ((i + 1) % N));
    for (let r = 0; r < rows - 1; r++) for (let i = 0; i < N; i++) { const a = 1 + r * N + i, b = 1 + r * N + ((i + 1) % N), d = a + N, e = b + N; idx.push(a, d, b, b, d, e); }
    this.put(pos, nor, idx, cols);
    return this;
  }

  /** A line drawn on the skin through points seen from the front. */
  line(pts: [number, number][], r: number, c: ColorLike = INK, o: { from?: V3; lift?: number } = {}): this {
    const path = pts.map(([x, y]) => { const { p, n } = this.touch(x, y, o.from); p.addScaledVector(n, r * this.k * (o.lift ?? 0.1)); return [p.x, p.y, p.z] as V3; }), R = r * this.k;
    this.g.taper(path, t => R * (0.72 + 0.28 * Math.sin(Math.PI * t)), { c }, pts.length * 3 + 2, 6);
    return this;
  }

  /** Something solid standing on the skin: `make` builds it at the origin, facing +z, in the units of the frame. */
  stick(x: number, y: number, make: (g: Geo) => void, o: { from?: V3; face?: number; sink?: number; at?: V3 } = {}): this {
    const { p, n } = o.at ? this.near(o.at) : this.touch(x, y, o.from), z = new THREE.Vector3(...(o.from ?? [0, 0, 1])).transformDirection(this.m);
    z.lerp(n, o.face ?? 0.5).normalize();
    const up = _u.set(0, 1, 0).transformDirection(this.m), side = new THREE.Vector3().crossVectors(up, z).normalize(), y1 = new THREE.Vector3().crossVectors(z, side);
    const t = new Geo();
    make(t);
    p.addScaledVector(n, -(o.sink ?? 0) * this.k);
    this.g.merge(t, { at: [p.x, p.y, p.z], q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, y1, z)), s: this.k });
    return this;
  }

  /** Add plain parts (horns, claws, a leaf) made in the units of the frame. */
  plain(make: (g: Geo) => void): this {
    const t = new Geo(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    make(t);
    this.m.decompose(p, q, s);
    this.g.merge(t, { at: [p.x, p.y, p.z], q, s: this.k });
    return this;
  }
}

// ───────── the face they all share ─────────

export interface FaceLook {
  /** Where the eyes are (half the gap between them, height) and how big. */
  x: number; y: number; r: number;
  /** Taller than wide. */ tall?: number;
  shut?: boolean;
  /** Happy closed eyes (an arch) in place of asleep ones. */ glad?: boolean;
  /** The light around a dark coat's eyes. */ ring?: ColorLike;
  cheek?: { x: number; y: number; r?: number; c?: ColorLike; k?: number } | null;
  /** Little brows: height over the eye, slant. */ brow?: { y: number; slant: number; c: ColorLike } | null;
  /** The low glow of the iris. */ iris?: ColorLike;
}

function eyeGeo(g: Geo, r: number, tall: number, iris: ColorLike): void {
  const ink = col('#43345A'), low = mix(iris, ink, 0.28);
  g.ball(1, { s: [r, r * tall, r * 0.5], c: { fn: p => { const t = step(0.05, -0.95, p.y), w = 1 - Math.min(1, Math.abs(p.x) * 0.9); return ink.clone().lerp(low, t * w * 0.95); } } }, 18);
  // the lights fall from the same side on both eyes
  const dot = (x: number, y: number, k: number): void => { const z = Math.sqrt(Math.max(0, 1 - x * x - y * y)); g.ball(1, { at: [x * r, y * r * tall, z * r * 0.5], rot: [-y * 0.5, x * 0.5, 0], s: [r * k, r * k * 1.12, r * 0.14], c: WHITE }, k > 0.2 ? 10 : 7); };
  dot(-0.3, 0.42, 0.31); dot(0.3, -0.42, 0.13);
}

export function face(K: Clay, o: FaceLook): void {
  const tall = o.tall ?? 1.22, iris = o.iris ?? '#B0624F';
  K.both(s => {
    const x = o.x * s;
    if (o.cheek !== null) { const c = o.cheek ?? { x: o.x + o.r * 1.2, y: o.y - o.r * 2.1 }; K.mark(c.x * s, c.y, (c.r ?? o.r * 1.15) * 1.2, (c.r ?? o.r * 1.15) * 0.82, c.c ?? BLUSH, { soft: 0.95, k: c.k ?? 0.85, seg: 16, rows: 5, lift: 0.14 }); }
    if (o.shut || o.glad) {
      const w = o.r * 1.18, up = o.glad ? 1 : -1;
      K.line([-1, -0.5, 0, 0.5, 1].map(t => [x + t * w, o.y + up * (1 - t * t) * w * 0.55 - up * w * 0.2] as [number, number]), o.r * 0.24);
      return;
    }
    if (o.ring) K.mark(x, o.y, o.r * 1.34, o.r * tall * 1.28, o.ring, { soft: 0.18, seg: 22, rows: 4, lift: 0.14 });
    K.stick(x, o.y, g => eyeGeo(g, o.r, tall, iris), { face: 0.62, sink: o.r * 0.12 });
    if (o.brow) { const b = o.brow, w = o.r * 0.95; K.line([-1, 0, 1].map(t => [x + t * w, o.y + b.y + t * s * b.slant + (1 - t * t) * w * 0.25] as [number, number]), o.r * 0.2, b.c); }
  });
}

/** A small smile: `w` half its width. `cat` = the double curve under a nose. */
export function smile(K: Clay, x: number, y: number, w: number, r: number, kind: 'one' | 'cat' = 'one', c: ColorLike = INK): void {
  if (kind === 'one') K.line([-1, -0.55, 0, 0.55, 1].map(t => [x + t * w, y + t * t * w * 0.55] as [number, number]), r, c);
  else K.both(s => K.line([[0, 0.02], [0.24, -0.72], [0.52, -1], [0.8, -0.7], [1, 0.05]].map(([a, b]) => [x + s * a! * w, y + b! * w * 0.4] as [number, number]), r, c));
}

/** A little nose: a soft triangle, point down, with a light. */
export function nose(K: Clay, x: number, y: number, r: number, c: ColorLike = INK, sink = 0.35): void {
  K.stick(x, y, g => {
    const s = new THREE.SphereGeometry(1, 16, 11), P = s.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < P.count; i++) { const v = P.getY(i), w = 0.8 + 0.26 * v; P.setXYZ(i, P.getX(i) * w * r, v * r * 0.68, P.getZ(i) * r * 0.62); }
    s.computeVertexNormals();
    g.add(s, { c: { y: [col(c).clone(), mix(c, '#FFFFFF', 0.2)] } });
    g.ball(1, { at: [-r * 0.26, r * 0.32, r * 0.46], rot: [-0.5, -0.2, 0.2], s: [r * 0.26, r * 0.13, r * 0.08], c: WHITE }, 7);
  }, { face: 0.35, sink: r * sink });
}

// ───────── four legs ─────────

export type How = 'stand' | 'sleep' | 'eat' | 'sit';

export interface Legs { r: number; x: number; z: number; /** Paw or hoof: its colour, its size. */ foot: ColorLike; fr: number; hoof?: boolean; /** Colour of the lower leg (socks). */ sock?: ColorLike }
export interface FourLegs { c: ColorLike; /** Middle of the body. */ y: number; w: number; h: number; len: number; legs: Legs }

/** A soft body on four short legs, in the pose asked for. The tail, the neck and the head are each animal's own. */
export function fourLegs(K: Clay, o: FourLegs, how: How): void {
  const { c, y, w, h, len, legs: L } = o, kb = h * 0.7;
  const foot = (x: number, z: number, yaw = 0, k = 1): void => {
    if (L.hoof) K.limb([[x, L.fr * 0.25, z], [x, L.fr * 0.8, z]], [L.fr * 1.04 * k, L.fr * 0.98 * k], L.foot, { k: L.fr * 0.12 });
    else K.ball([x + Math.sin(yaw) * L.fr * 0.35, L.fr * 0.52, z + Math.cos(yaw) * L.fr * 0.35], [L.fr * k, L.fr * 0.72 * k, L.fr * 1.22 * k], L.foot, { rot: [0, yaw, 0], k: L.fr * 0.4 });
  };
  if (how === 'stand' || how === 'eat') {
    K.ball([0, y, len * 0.2], [w * 0.98, h, len * 0.34], c);
    K.ball([0, y * 1.0, -len * 0.2], [w * 1.03, h * 1.02, len * 0.33], c, { k: kb });
    for (const sx of [1, -1]) for (const sz of [1, -1]) {
      const x = sx * L.x, z = sz * L.z, top = y - h * 0.25;
      K.limb([[x * 0.92, top, z * 0.96], [x, L.fr * 1.1, z]], [L.r * 1.22, L.r], c, { k: L.r * 0.9 });
      if (L.sock) K.limb([[x, y * 0.36, z], [x, L.fr * 0.7, z]], [L.r * 1.05, L.r * 1.08], L.sock, { k: L.r * 0.25 });
      foot(x, z);
    }
  } else if (how === 'sleep') {
    K.ball([0, h * 0.86, len * 0.16], [w * 1.05, h * 0.9, len * 0.36], c);
    K.ball([0, h * 0.88, -len * 0.2], [w * 1.13, h * 0.94, len * 0.35], c, { k: kb });
    K.both(s => {
      K.ball([s * w * 0.86, h * 0.5, -len * 0.2], [w * 0.46, h * 0.52, len * 0.24], c, { k: h * 0.18, rot: [0, s * 0.2, 0] });
      const fx = s * w * 0.95, fz = len * 0.02;
      K.limb([[s * w * 0.95, L.r * 0.95, -len * 0.16], [fx * 1.06, L.r * 0.8, fz]], [L.r, L.r * 0.86], L.sock ?? c, { k: L.r * 0.5 });
      if (L.hoof) K.ball([fx * 1.07, L.fr * 0.72, fz + L.fr * 0.55], [L.fr * 0.85, L.fr * 0.8, L.fr * 0.62], L.foot, { k: L.fr * 0.1 });
      else foot(fx, fz, -s * 0.12, 0.9);
      // front legs tucked under the chest, only the knees and the paws show
      const pz = len * 0.5;
      K.limb([[s * w * 0.72, L.r * 1.05, len * 0.22], [s * w * 0.62, L.r * 0.85, pz]], [L.r * 1.1, L.r * 0.9], L.sock ?? c, { k: L.r * 0.6 });
      if (L.hoof) K.ball([s * w * 0.6, L.fr * 0.72, pz + L.fr * 0.62], [L.fr * 0.85, L.fr * 0.8, L.fr * 0.62], L.foot, { k: L.fr * 0.1 });
      else foot(s * w * 0.6, pz, 0, 0.92);
    });
  } else {
    // sitting like a dog: haunches on the floor, chest up, front legs straight
    K.ball([0, h * 0.95, -len * 0.2], [w * 1.12, h * 0.98, len * 0.28], c);
    K.ball([0, y * 1.04, len * 0.02], [w * 0.92, h * 1.12, len * 0.25], c, { k: kb, rot: [-0.35, 0, 0] });
    K.both(s => {
      K.ball([s * w * 0.88, h * 0.62, -len * 0.12], [w * 0.44, h * 0.62, len * 0.22], c, { k: h * 0.2, rot: [0, s * 0.18, 0] });
      foot(s * w * 1.02, len * 0.08, s * 0.25);
      const x = s * L.x * 0.82, z = len * 0.24;
      K.limb([[x * 1.05, y * 0.95, len * 0.1], [x, L.fr, z]], [L.r * 1.25, L.r], c, { k: L.r * 0.8 });
      if (L.sock) K.limb([[x, y * 0.4, z * 0.93], [x, L.fr * 0.7, z]], [L.r * 1.05, L.r * 1.08], L.sock, { k: L.r * 0.25 });
      foot(x, z);
    });
  }
}

/** An ear like those of the people of the island (a thick soft rim, hollow in front), standing on the head: `rot` leans it, the left one mirrors. */
export function earOn(K: Clay, s: 1 | -1, at: V3, rot: V3, shape: EarShape, c: ColorLike, inner: ColorLike, o: { tip?: ColorLike; from?: number; detail?: number } = {}): void {
  const top = Math.max(...shape.line.map(p => p[1])), lo = mix(shade(c, 0.1), '#E58C62', 0.06), hi = lighten(c, 0.08);
  K.plain(g => {
    const e = new Geo();
    withDetail(o.detail ?? 0.55, () => ear(e, shape, y => { const t = clamp01(y / top); return (o.tip ? mix(mix(lo, hi, t), o.tip, step(0.56, 0.66, t)) : mix(lo, hi, t)); }, inner, { from: o.from ?? 0.6 }));
    g.merge(e, { at: [at[0] * s, at[1], at[2]], q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1] * s, rot[2] * s, 'YXZ')) });
  });
}

/** Bring a finished animal to its size, standing on the floor, in the middle. */
export function settleGeo(g: Geo, k: number, float = 0): Geo {
  const b = g.bounds(), cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, P = g.pos;
  for (let i = 0; i < P.length; i += 3) { P[i] = (P[i]! - cx) * k; P[i + 1] = (P[i + 1]! - b.min.y) * k + float; P[i + 2] = (P[i + 2]! - cz) * k; }
  return g;
}
export { step };
