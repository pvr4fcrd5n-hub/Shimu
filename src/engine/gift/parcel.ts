/**
 * Regalos: a wrapped present. The paper is one sheet folded up around a box (four flaps that meet on top),
 * a satin ribbon goes round it both ways, and a bow sits where they cross.
 * The same shapes make the present on the table, the ones waiting at the doors and the shops' little pictures;
 * they are made once and shared, so a present costs only its few meshes.
 */
import * as THREE from 'three';
import { giftBow, giftPaper, giftRibbon } from '../../data/gifts';
import type { GiftLook } from '../api';
import { Geo, rng, type V3 } from '../kit/geo';
import { col, darken, lighten, mix, shade } from '../kit/palette';
import { MAT, softMaterial } from '../kit/material';
import { paperTexture, TILE } from './papers';

/** The box of the wrapping table, as wide, high and deep as it is once wrapped (metres). */
export const BOX: V3 = [0.56, 0.35, 0.46];
/** How round its edges are. */
const R = 0.024;

// ───────────────────────────── cloth: thin sheets, patch by patch ─────────────────────────────

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3();
type Spot = (i: number, j: number) => { p: V3; c?: THREE.Color; uv?: [number, number] };

/** Thin surfaces drawn from grids of points, smooth inside each one. */
export class Cloth {
  pos: number[] = []; nor: number[] = []; colr: number[] = []; uv: number[] = []; idx: number[] = [];
  /** One grid of (nu + 1) × (nv + 1) points; its front is where the normal of (across × along) looks. */
  patch(nu: number, nv: number, spot: Spot, white = col('#FFFFFF')): this {
    const base = this.pos.length / 3, w = nu + 1, P: V3[] = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const s = spot(i, j), c = s.c ?? white;
      P.push(s.p); this.pos.push(...s.p); this.colr.push(c.r, c.g, c.b); this.uv.push(...(s.uv ?? [0, 0]));
    }
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u0 = P[j * w + Math.max(0, i - 1)]!, u1 = P[j * w + Math.min(nu, i + 1)]!, v0 = P[Math.max(0, j - 1) * w + i]!, v1 = P[Math.min(nv, j + 1) * w + i]!;
      _a.set(u1[0] - u0[0], u1[1] - u0[1], u1[2] - u0[2]);
      if (_a.lengthSq() < 1e-9) { const m = P[(j > nv / 2 ? j - 1 : j + 1) * w + i]!, q = P[(j > nv / 2 ? j - 1 : j + 1) * w + (i < nu ? i + 1 : i - 1)]!, k = i < nu ? 1 : -1; _a.set((q[0] - m[0]) * k, (q[1] - m[1]) * k, (q[2] - m[2]) * k); }
      _b.set(v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]);
      _n.crossVectors(_a, _b).normalize();
      this.nor.push(_n.x, _n.y, _n.z);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * w + i, b = a + 1, c = a + w, d = c + 1;
      this.idx.push(a, b, c, b, d, c);
    }
    return this;
  }
  build(uv = false): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colr, 3));
    if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aFx', new THREE.Float32BufferAttribute(new Float32Array((this.pos.length / 3) * 2), 2));
    g.setIndex(this.idx);
    return g;
  }
}

/** Kept for every present: nobody throws it away. */
const shared = (g: THREE.BufferGeometry): THREE.BufferGeometry => { g.userData.shared = true; return g; };

/** A path as points to walk along evenly. */
function walk(path: V3[], n: number, even = true): THREE.Vector3[] {
  const curve = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p)), false, 'centripetal');
  return even ? curve.getSpacedPoints(n) : curve.getPoints(n);
}

const satin = new Map<string, { base: THREE.Color; trim: THREE.Color; deep: THREE.Color; light: THREE.Color }>();
function tones(hex: string): { base: THREE.Color; trim: THREE.Color; deep: THREE.Color; light: THREE.Color } {
  let t = satin.get(hex);
  if (!t) satin.set(hex, (t = { base: col(hex), trim: lighten(hex, 0.42), deep: darken(shade(hex, 0.18), 0.1), light: lighten(hex, 0.2) }));
  return t;
}

/**
 * A strip of satin along `path`, its width along `side` (or whatever `side` says at t). Its edges are a paler
 * stitched line; `dark(t)` 0 … 1 says how deep in the shade it is; `cup` bends its edges up or down.
 */
function strip(cloth: Cloth, path: V3[], side: V3 | ((t: number) => V3), half: (t: number) => number, hex: string,
  o: { n?: number; dark?: (t: number) => number; cup?: (t: number) => number; notch?: number; fold?: (t: number) => number } = {}): void {
  const n = o.n ?? 14, pts = walk(path, n), k = tones(hex), S = [-1, -0.8, -0.34, 0.34, 0.8, 1], tan = new THREE.Vector3(), sd = new THREE.Vector3(), up = new THREE.Vector3();
  cloth.patch(S.length - 1, n, (i, j) => {
    const s = S[i]!, t = j / n, p = pts[j]!, w = half(t);
    tan.subVectors(pts[Math.min(n, j + 1)]!, pts[Math.max(0, j - 1)]!).normalize();
    sd.set(...(typeof side === 'function' ? side(t) : side)); sd.addScaledVector(tan, -sd.dot(tan)).normalize();
    up.crossVectors(sd, tan);
    const e = (o.cup?.(t) ?? 0) * s * s + (o.fold?.(t) ?? 0) * Math.cos(s * 7.5), back = o.notch && j === n ? -o.notch * (1 - Math.abs(s)) : 0;
    const d = o.dark?.(t) ?? 0, c = Math.abs(s) > 0.9 ? k.trim : Math.abs(s) > 0.5 ? k.base : k.light;
    return { p: [p.x + sd.x * s * w + up.x * e + tan.x * back, p.y + sd.y * s * w + up.y * e + tan.y * back, p.z + sd.z * s * w + up.z * e + tan.z * back], c: d ? c.clone().lerp(k.deep, d) : c };
  });
}

// ───────────────────────────── the paper round the box ─────────────────────────────

/** The four flaps: where each looks, which way is its right hand, half its width and how far its side is from the middle. */
export function flaps([w, , d]: V3): { out: V3; right: V3; half: number; far: number }[] {
  return [
    { out: [0, 0, 1], right: [1, 0, 0], half: w / 2, far: d / 2 },
    { out: [1, 0, 0], right: [0, 0, -1], half: d / 2, far: w / 2 },
    { out: [0, 0, -1], right: [-1, 0, 0], half: w / 2, far: d / 2 },
    { out: [-1, 0, 0], right: [0, 0, 1], half: d / 2, far: w / 2 },
  ];
}

/** Rounds the edges of the box, and swells its faces a little: something soft is inside. */
export function round(p: V3, [w, h, d]: V3, lift: number, out: THREE.Vector3): THREE.Vector3 {
  const qx = Math.max(-w / 2 + R, Math.min(w / 2 - R, p[0])), qy = Math.max(R * 0.4, Math.min(h - R, p[1])), qz = Math.max(-d / 2 + R, Math.min(d / 2 - R, p[2]));
  let nx = p[0] - qx, ny = p[1] - qy, nz = p[2] - qz;
  const l = Math.hypot(nx, ny, nz) || 1;
  nx /= l; ny /= l; nz /= l;
  const fx = 1 - (2 * qx / w) ** 2, fy = 1 - (2 * qy / h - 1) ** 2, fz = 1 - (2 * qz / d) ** 2;
  const puff = 0.011 * (Math.abs(nx) * fy * fz + Math.abs(ny) * fx * fz + Math.abs(nz) * fx * fy) + lift;
  return out.set(qx + nx * (R + puff), qy + ny * (R + puff), qz + nz * (R + puff));
}

/** Rows of a flap, from its foot to the middle of the top: more of them where it bends. */
export const rows = (h: number, far: number): number[] => {
  const out = [0, 0.012, 0.03], side = h - 0.03;
  for (let k = 1; k <= 4; k++) out.push(0.03 + (side - 0.06) * (k / 4) + 0.03 * (k === 4 ? 1 : 0));
  return [...out, h - 0.016, h - 0.006, h + 0.006, h + 0.018, h + 0.04, h + far * 0.4, h + far * 0.68, h + far * 0.9, h + far];
};
export const COLS = [-1, -0.965, -0.9, -0.62, -0.3, 0, 0.3, 0.62, 0.9, 0.965, 1];

const bodies = new Map<string, THREE.BufferGeometry>();
/** The paper once it is folded, with its pattern the right way up on every side. */
export function bodyGeo(size: V3): THREE.BufferGeometry {
  const key = size.join('|');
  let g = bodies.get(key);
  if (g) return g;
  const cloth = new Cloth(), [, h] = size, q = new THREE.Vector3(), white = col('#FFFFFF');
  flaps(size).forEach((f, k) => {
    const V = rows(h, f.far);
    cloth.patch(COLS.length - 1, V.length - 1, (i, j) => {
      const s = COLS[i]!, v = V[j]!, over = Math.max(0, v - h), a = s * f.half * (1 - over / f.far), far = f.far - over;
      // two flaps lie over the other two, and each one ends in a fold a little proud of the paper under it
      const edge = over > 0 ? Math.abs(s) ** 6 : 0;
      const p = round([f.right[0] * a + f.out[0] * far, Math.min(v, h), f.right[2] * a + f.out[2] * far], size, over > 0 && k % 2 === 0 ? 0.0035 : 0, q);
      const low = 1 - Math.min(1, v / (h * 0.55)), dim = 0.2 * low * low + edge * (k % 2 ? 0.2 : 0.03) + (Math.abs(s) > 0.95 && over <= 0 ? -0.06 : 0) + (Math.abs(v - h) < 0.008 ? -0.09 : 0);
      return { p: [p.x, p.y, p.z], c: dim > 0 ? white.clone().lerp(col('#A48BD0'), dim) : white.clone().multiplyScalar(1 - dim), uv: [a / TILE + k * 0.37 + 0.5, v / TILE + 0.06] };
    });
  });
  // (its foot, for whoever sees it from under)
  cloth.patch(1, 1, (i, j) => ({ p: [(i ? 1 : -1) * (size[0] / 2 - R), 0.002, (j ? 1 : -1) * (size[2] / 2 - R)], uv: [i, j], c: white }));
  bodies.set(key, (g = shared(cloth.build(true))));
  return g;
}

const papers = new Map<string, THREE.MeshLambertMaterial>();
/** The right side of a paper. */
export function paperMat(id: string): THREE.MeshLambertMaterial {
  const paper = giftPaper(id).id;
  let m = papers.get(paper);
  if (!m) papers.set(paper, (m = softMaterial({ wrap: 0.22, rim: 1.1, map: paperTexture(paper) })));
  return m;
}
/** The other side of every paper, plain. */
export const INSIDE = softMaterial({ wrap: 0.35, side: THREE.BackSide, color: '#F9E4BF' });
/** Satin: seen from both sides. */
export const SATIN = softMaterial({ wrap: 0.3, rim: 1.7, side: THREE.DoubleSide });

// ───────────────────────────── the ribbon round it ─────────────────────────────

const RIBBON = 0.036;
const bands = new Map<string, THREE.BufferGeometry>();
/** The ribbon both ways round. Its triangles go from the feet of the four sides to the middle of the top, all four at once. */
export function bandGeo(ribbon: string, size: V3): THREE.BufferGeometry {
  const hex = giftRibbon(ribbon).color, key = hex + size.join('|');
  let g = bands.get(key);
  if (g) return g;
  const parts: Cloth[] = [], q = new THREE.Vector3(), k = tones(hex), S = [-1, -0.8, -0.3, 0.3, 0.8, 1], [, h] = size;
  let nv = 0;
  flaps(size).forEach((f, n) => {
    const V = rows(h, f.far), cloth = new Cloth();
    nv = V.length - 1;
    cloth.patch(S.length - 1, nv, (i, j) => {
      const s = S[i]!, v = V[j]!, over = Math.max(0, v - h), a = s * RIBBON, far = f.far - over;
      const p = round([f.right[0] * a + f.out[0] * far, Math.min(v, h), f.right[2] * a + f.out[2] * far], size, 0.0065 + 0.0025 * (1 - s * s) + (n % 2 ? 0.002 : 0), q);
      const c = Math.abs(s) > 0.9 ? k.trim : Math.abs(s) > 0.5 ? k.base : k.light, d = over > 0 ? 0.55 * Math.max(0, 1 - far / 0.085) : 0.28 * Math.max(0, 1 - v / (h * 0.4));
      return { p: [p.x, p.y, p.z], c: d ? c.clone().lerp(k.deep, d) : c };
    });
    parts.push(cloth);
  });
  // one cloth of the four, row by row
  const all = new Cloth(), per = (S.length - 1) * 6, bases = parts.map(c => { const b = all.pos.length / 3; all.pos.push(...c.pos); all.nor.push(...c.nor); all.colr.push(...c.colr); return b; });
  for (let r = 0; r < nv; r++) parts.forEach((c, n) => { for (let i = r * per; i < (r + 1) * per; i++) all.idx.push(c.idx[i]! + bases[n]!); });
  bands.set(key, (g = shared(all.build())));
  return g;
}

// ───────────────────────────── bows ─────────────────────────────

/** A loop of ribbon that leaves the knot along `dir`, lies back over itself and comes home. */
function loop(cloth: Cloth, hex: string, dir: number, len: number, rise: number, tilt: number, half: number): void {
  const cx = Math.cos(dir), cz = Math.sin(dir), ct = Math.cos(tilt), st = Math.sin(tilt);
  const at = (x: number, y: number): V3 => { const u = x * ct - y * st, v = x * st + y * ct; return [cx * u, v, cz * u]; };
  const path = ([[0.008, 0], [0.3, -0.015], [0.68, 0.02], [0.96, 0.17], [1, 0.36], [0.84, 0.5], [0.56, 0.47], [0.28, 0.27], [0.01, 0.05]] as [number, number][]).map(([x, y]) => at(x * len, y * rise * 2));
  strip(cloth, path, [-cz, 0, cx], t => half * (0.4 + 0.6 * Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 0.7), hex, {
    n: 26, dark: t => 0.62 * (1 - Math.min(1, Math.min(t, 1 - t) * 5)) + (t < 0.5 ? 0.12 : 0), cup: t => 0.007 * Math.sin(Math.PI * t), fold: t => 0.0055 * (1 - Math.min(1, Math.min(t, 1 - t) * 4.2)),
  });
}

/** Two big loops, two small ones over them, a knot, and tails that hang over the edge. */
function mono(cloth: Cloth, solid: Geo, hex: string, [w, , d]: V3): void {
  const k = tones(hex), u = Math.min(1, w / 0.5);
  for (const s of [0, 1]) {
    const side = (a: number): number => (s ? Math.PI - a : a);
    loop(cloth, hex, side(0.16), 0.25 * u, 0.125 * u, 0.1, 0.064 * u);
    loop(cloth, hex, side(0.5), 0.165 * u, 0.1 * u, 0.74, 0.05 * u);
  }
  for (const s of [-1, 1]) {
    const f = d / 2;
    strip(cloth, [[0, 0.016, 0], [s * 0.05 * u, 0.026, f * 0.42], [s * 0.1 * u, 0.012, f * 0.82], [s * 0.115 * u, 0.006, f * 1.02], [s * 0.128 * u, -0.022, f * 1.075], [s * 0.142 * u, -0.075, f * 1.085], [s * 0.15 * u, -0.128 * Math.min(1, u * 1.1), f * 1.12]],
      [1, 0, s * -0.2], t => 0.03 * u * (0.55 + 0.45 * Math.min(1, t * 3)), hex, { n: 20, notch: 0.026 * u, dark: t => 0.55 * Math.max(0, 1 - t * 4), cup: t => -0.004 * t });
  }
  const knot = (p: THREE.Vector3): THREE.Color => (Math.abs(Math.sin(p.x * 95)) < 0.32 ? k.deep.clone().lerp(k.base, 0.45) : p.y > 0.004 ? k.light : k.base);
  solid.ball(0.046 * u, { at: [0, 0.04 * u, 0.012 * u], s: [0.84, 0.8, 1.2], c: { fn: knot } }, 14);
}

/** A rose of ribbon with two leaves. */
function rose(cloth: Cloth, solid: Geo, hex: string, [w]: V3): void {
  const u = Math.min(1, w / 0.5) * 1.12, k = tones(hex), rnd = rng(6), petal = (at: number, base: number, open: number, high: number, wide: number, lean: number, light: number): void => {
    cloth.patch(6, 6, (i, j) => {
      const s = i / 3 - 1, t = (j / 6) * (1 - 0.24 * s * s), a = at + s * wide * (0.55 + 0.45 * Math.sin((0.25 + t * 0.6) * Math.PI)), curl = Math.max(0, t - 0.62) * 2.6;
      const r = (base + (open - base) * t ** 1.25 + curl * curl * 0.012 * lean - s * s * 0.008) * u, y = (0.006 + high * Math.sin(Math.min(1, t * 1.08) * Math.PI * 0.5) - curl * curl * 0.014 * lean) * u;
      const c = k.deep.clone().lerp(k.base, Math.min(1, 0.15 + t * 1.15)).lerp(k.trim, Math.max(0, t - 0.55) * light + (Math.abs(s) > 0.8 ? 0.14 : 0));
      return { p: [Math.cos(a) * r, y, Math.sin(a) * r], c };
    });
  };
  // the bud: a strip rolled up
  const turns = 2.7, N = 46;
  cloth.patch(4, N, (i, j) => {
    const t = j / N, s = i / 4, a = t * turns * Math.PI * 2 + 0.6, r = (0.006 + 0.044 * t + s * s * 0.013) * u, y = (0.026 + (0.082 - 0.02 * t) * s + 0.004 * Math.sin(a * 2.5) * s) * u;
    return { p: [Math.cos(a) * r, y, Math.sin(a) * r], c: k.deep.clone().lerp(k.base, 0.3 + 0.6 * s).lerp(k.trim, s > 0.9 ? 0.5 : 0) };
  });
  for (let i = 0; i < 4; i++) petal((i / 4) * Math.PI * 2 + 0.3, 0.036, 0.074, 0.092, 0.86, 1, 0.5);
  for (let i = 0; i < 5; i++) petal((i / 5) * Math.PI * 2 + 0.9 + rnd() * 0.12, 0.044, 0.108, 0.07, 0.78, 1.35, 0.7);
  for (let i = 0; i < 6; i++) petal((i / 6) * Math.PI * 2 + 0.2 + rnd() * 0.12, 0.05, 0.142, 0.038, 0.66, 1.4, 0.9);
  const leaf = tones('#5DB882');
  for (const [a, len] of [[0.5, 0.2], [Math.PI - 0.42, 0.21], [-1.25, 0.17]] as const) {
    cloth.patch(4, 8, (i, j) => {
      const s = i / 2 - 1, t = j / 8, half = 0.05 * Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.06)) ** 0.75, x = 0.06 + t * len, z = s * half;
      const y = 0.014 + 0.05 * Math.sin(t * Math.PI * 0.9) * 0.6 + Math.abs(s) * half * 0.42 - t * t * 0.012;
      return { p: [(Math.cos(a) * x - Math.sin(a) * z) * u, y * u, (Math.sin(a) * x + Math.cos(a) * z) * u], c: leaf.deep.clone().lerp(s === 0 ? leaf.trim : leaf.light, s === 0 ? 0.8 : 0.35 + 0.6 * t) };
    });
  }
  solid.cyl(0.05 * u, 0.056 * u, 0.012, { at: [0, 0.006, 0], c: k.deep }, 14);
}

/** Curls that spring from the middle and fall over the sides. */
function curls(cloth: Cloth, solid: Geo, hex: string, [w, , d]: V3): void {
  const u = Math.min(1, w / 0.5), k = tones(hex), rnd = rng(12), pale = lighten(hex, 0.5), N = 13;
  for (let c = 0; c < N; c++) {
    const inner = c >= 8, a = (c / (inner ? 5 : 8)) * Math.PI * 2 + rnd() * 0.35 + (inner ? 0.4 : 0), len = (inner ? 0.12 + rnd() * 0.03 : 0.25 + rnd() * 0.05) * u, high = (inner ? 0.15 : 0.1) * u, turns = inner ? 1.9 : 2.7 + rnd() * 0.5;
    const R0 = (inner ? 0.03 : 0.035) * u, seg = Math.round(turns * 16), ca = Math.cos(a), sa = Math.sin(a), tone = c % 3 === 1 ? pale : c % 3 === 2 ? k.light : k.base;
    // how far this one can go before it has to fall over the edge
    const edge = Math.min(Math.abs(w / 2 / (ca || 1e-6)), Math.abs(d / 2 / (sa || 1e-6)));
    const spine = (t: number): V3 => { const x = 0.012 + len * t, over = Math.max(0, x - edge * 0.94); return [ca * x, 0.018 + high * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.62) * (1 - t * 0.55) + R0 * 0.5 - over * 1.1, sa * x]; };
    cloth.patch(1, seg, (i, j) => {
      const t = j / seg, p = spine(t), q = spine(Math.min(1, t + 0.02)), o = spine(Math.max(0, t - 0.02));
      _a.set(q[0] - o[0], q[1] - o[1], q[2] - o[2]).normalize();
      _b.set(-sa, 0, ca); _n.crossVectors(_b, _a).normalize();
      const f = t * turns * Math.PI * 2 + c, r = R0 * (0.35 + 0.65 * Math.min(1, t * 5)) * (1 - 0.28 * t), s = (i ? 1 : -1) * 0.0175 * u * (1 - 0.3 * t);
      return { p: [p[0] + (_b.x * Math.cos(f) + _n.x * Math.sin(f)) * r + _a.x * s, p[1] + (_b.y * Math.cos(f) + _n.y * Math.sin(f)) * r + _a.y * s, p[2] + (_b.z * Math.cos(f) + _n.z * Math.sin(f)) * r + _a.z * s],
        c: k.deep.clone().lerp(tone, Math.min(1, 0.25 + t * 4) * (0.82 + 0.18 * Math.sin(f))) };
    });
  }
  solid.ball(0.03 * u, { at: [0, 0.024 * u, 0], s: [1, 0.86, 1], c: { y: [k.deep, k.light] } }, 12);
}

const bows = new Map<string, THREE.BufferGeometry[]>();
/** A bow for a present of this size: its satin, and what of it is solid. Its foot is at y = 0. */
export function bowGeo(bow: string, ribbon: string, size: V3): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const id = giftBow(bow).id, hex = giftRibbon(ribbon).color, key = [id, hex, ...size].join('|');
  let g = bows.get(key);
  if (!g) {
    const cloth = new Cloth(), solid = new Geo();
    (id === 'rosa' ? rose : id === 'rizos' ? curls : mono)(cloth, solid, hex, size);
    bows.set(key, (g = [shared(cloth.build()), shared(solid.build())]));
  }
  return g as [THREE.BufferGeometry, THREE.BufferGeometry];
}

// ───────────────────────────── the present ─────────────────────────────

export class Parcel {
  readonly root = new THREE.Group();
  private body: THREE.Mesh; private band: THREE.Mesh; private bowAt = new THREE.Group(); private satin: THREE.Mesh; private knot: THREE.Mesh;
  look: GiftLook;
  constructor(look: GiftLook, readonly size: V3 = BOX, shadows = true) {
    this.look = look;
    const mesh = (g: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh => { const x = new THREE.Mesh(g, m); x.castShadow = shadows; x.receiveShadow = false; return x; };
    const [satinG, knotG] = bowGeo(look.bow, look.ribbon, size);
    this.body = mesh(bodyGeo(size), paperMat(look.paper));
    this.band = mesh(bandGeo(look.ribbon, size), SATIN);
    this.satin = mesh(satinG, SATIN); this.knot = mesh(knotG, MAT.soft);
    this.band.castShadow = false;
    this.bowAt.position.y = size[1] + 0.012;
    this.bowAt.add(this.satin, this.knot);
    this.root.add(this.body, this.band, this.bowAt);
  }
  /** A ribbon of its own, that can be half way round (the others are shared by every present of its size). */
  own(): void { this.mine = true; this.band.geometry = this.band.geometry.clone(); }
  private mine = false;
  /** Another paper, ribbon or bow. */
  dress(look: GiftLook): void {
    this.look = look;
    this.body.material = paperMat(look.paper);
    if (this.mine) { this.band.geometry.dispose(); this.band.geometry = bandGeo(look.ribbon, this.size).clone(); } else this.band.geometry = bandGeo(look.ribbon, this.size);
    [this.satin.geometry, this.knot.geometry] = bowGeo(look.bow, look.ribbon, this.size);
  }
  /** How much of the ribbon is round it (0 … 1, from the feet to the middle of the top). */
  ribbon(k: number): void {
    const all = this.band.geometry.index!.count, step = 4 * 5 * 6;
    this.band.visible = k > 0;
    this.band.geometry.setDrawRange(0, k >= 1 ? Infinity : Math.round((all / step) * k) * step);
  }
  /** The bow's size (0 = not there yet, over 1 while it pops) and how far it leans. */
  bow(k: number, lean = 0, turn = 0): void {
    this.bowAt.visible = k > 0.01;
    this.bowAt.scale.setScalar(Math.max(0.01, k));
    this.bowAt.rotation.set(0, turn, lean);
  }
  paper(on: boolean): void { this.body.visible = on; }
  /** Where the bow is held from. */
  get top(): number { return this.size[1] + 0.09; }
}

/** A tiny roll of a paper, lying along x: for the pictures of the shelf and the basket by the table. */
export function rollGeo(len: number, r: number): { paper: THREE.BufferGeometry; ends: THREE.BufferGeometry } {
  const cloth = new Cloth(), n = 18;
  // the roll, and the last bit of the sheet that lets go of it
  cloth.patch(1, n + 5, (i, j) => {
    const x = (i - 0.5) * len;
    if (j <= n) { const a = -Math.PI * 0.62 - (j / n) * Math.PI * 1.9, c = r * (1 + 0.02 * (j / n)); return { p: [x, r + Math.sin(a) * c, Math.cos(a) * c], uv: [x / TILE + 0.5, (j / n) * ((Math.PI * 1.9 * r) / TILE)], c: mix('#FFFFFF', '#A48BD0', Math.max(0, -Math.sin(a)) * 0.22) }; }
    const k = (j - n) / 5, a0 = -Math.PI * 2.52, y0 = r + Math.sin(a0) * r * 1.02, z0 = Math.cos(a0) * r * 1.02;
    return { p: [x, y0 * (1 - k) ** 2 + 0.004 + 0.012 * k * k, z0 + k * r * 1.5], uv: [x / TILE + 0.5, (Math.PI * 1.9 * r + k * r * 1.7) / TILE], c: col('#FFFFFF') };
  });
  const ends = new Geo();
  for (const s of [-1, 1]) {
    ends.ring(r * 0.8, r * 0.16, { at: [s * len * 0.5, r, 0], rot: [0, Math.PI / 2, 0], c: '#FFF3DC' }, 18, 5);
    ends.ring(r * 0.48, r * 0.15, { at: [s * len * 0.5, r, 0], rot: [0, Math.PI / 2, 0], c: '#E9D2AE' }, 14, 5);
    ends.disc(r * 0.8, { at: [s * (len * 0.5 - 0.002), r, 0], rot: [0, 0, (-s * Math.PI) / 2], c: '#C9A57E' }, 14);
  }
  return { paper: cloth.build(true), ends: ends.build() };
}
