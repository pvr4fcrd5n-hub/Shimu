/**
 * Fitting helpers and the wardrobe registry shared by outfits.ts and the outfit group files.
 * Spaces and measurements: see the header of ../outfits.ts.
 */
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { OutfitSlot } from '../../../core/types';
import { Geo, type Part, type V3 } from '../../kit/geo';
import { col, type ColorLike } from '../../kit/palette';
import { DIM, TORSO, TORSO_Z, headCtx, type OutfitPart } from '../rig';
import type { SpeciesDef } from '../species';

export type OutfitFn = (colors: string[], def: SpeciesDef) => OutfitPart;

// ───────────────────────── registry ─────────────────────────

export const OUTFITS: Record<string, { slot: OutfitSlot; make: OutfitFn }> = {};

export function def(slot: OutfitSlot, id: string, make: OutfitFn): void { OUTFITS[id] = { slot, make }; }

export const pick = (colors: string[], i: number, d: string): string => colors[i] ?? d;

// ───────────────────────── head ─────────────────────────

export const SK = DIM.skull;
/** Depth/width ratio of the skull: scale z by this for things that hug the head. */
export const SKZ = SK.c / SK.a;
/** Skull x-radius at height y (skull space). */
export const skullR = (y: number): number => SK.a * Math.sqrt(Math.max(0, 1 - (y / SK.b) ** 2));
/** Front of the skull (z) at lateral x, height y. */
export const skullFront = (x: number, y: number): number => SK.c * Math.sqrt(Math.max(0, 1 - (x / SK.a) ** 2 - (y / SK.b) ** 2));

/** Closed ellipse path at height y (for bands, brims, collars). */
export function ellipse(y: number, rx: number, rz: number, n = 20): V3[] {
  const out: V3[] = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; out.push([Math.sin(a) * rx, y, Math.cos(a) * rz]); }
  return out;
}

/** A shell hugging the skull from height y0 over the top (caps, beanies, helmets). */
export function capShell(g: Geo, y0: number, gap: number, part: Omit<Part, 's'>, seg = 28): void {
  const theta = Math.acos(Math.max(-1, Math.min(1, y0 / (SK.b + gap))));
  g.add(new THREE.SphereGeometry(1, seg, 14, 0, Math.PI * 2, 0, theta), { ...part, s: [SK.a + gap, SK.b + gap, SK.c + gap] });
}

/** A band around the skull at height y (hat rims, headbands). */
export function headBand(g: Geo, y: number, gap: number, r: number, part: Part): void {
  const rx = skullR(y) + gap;
  g.tube(ellipse(y, rx, rx * SKZ, 24), r, part, 32, 7, true);
}

/** Quaternion facing +z turned by yaw (around y) then pitched up by `up` (radians). */
export function qYawUp(yaw: number, up: number, roll = 0): THREE.Quaternion {
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(-up, yaw, roll, 'YXZ'));
}

/**
 * A point on the (inflated) skull seen from the centre at heading `yaw` (0 = front, +x = left side)
 * and height y, plus a quaternion turning +z to the surface normal.
 */
export function onSkull(yaw: number, y: number, lift = 0): { at: V3; q: THREE.Quaternion } {
  const r = skullR(y);
  const x = Math.sin(yaw) * r, z = Math.cos(yaw) * r * SKZ;
  const n = new THREE.Vector3(x / (SK.a * SK.a), y / (SK.b * SK.b), z / (SK.c * SK.c)).normalize();
  const at: V3 = [x + n.x * lift, y + n.y * lift, z + n.z * lift];
  return { at, q: qYawUp(Math.atan2(n.x, n.z), Math.asin(n.y)) };
}

/**
 * Point on this species' real face (muzzle included) converted to standard skull space, i.e. the
 * space of the `head` field (the rig applies hatXf). x, y are relative to the head centre.
 */
export function faceAt(sp: SpeciesDef, x: number, y: number, lift = 0): V3 {
  const H = headCtx(sp);
  const p = H.F(x, y, lift);
  const h = sp.head, k = sp.hat.s;
  const s: V3 = [(h.a / SK.a) * k, (h.b / SK.b) * k, (h.c / SK.c) * k];
  return [(p[0]) / s[0], (p[1] - (h.y + sp.hat.dy)) / s[1], (p[2] - h.z) / s[2]];
}

/** How far apart the ears stand on top (a bunny's are close together). */
export const earsClose = (sp: SpeciesDef): boolean => { const e = sp.ear; if (!e) return false; const p = e(1, new Geo(), { fur: '#FFFFFF', belly: '#FFFFFF', accent: '#FFFFFF', dark: '#000000', furLo: '#FFFFFF', f: 0, stage: 1 }, headCtx(sp)); return !!p && Math.abs(p.at[0]) < 0.14 && p.at[1] > sp.head.y + 0.15; };

// ───────────────────────── torso ─────────────────────────

/** Torso radius at root height y (x direction; multiply z by TORSO_Z). */
export function torsoR(y: number): number {
  for (let i = 1; i < TORSO.length; i++) {
    const [r0, y0] = TORSO[i - 1], [r1, y1] = TORSO[i];
    if (y <= y1) return r0 + (r1 - r0) * Math.max(0, (y - y0) / (y1 - y0));
  }
  return TORSO[TORSO.length - 1][0];
}

/** A clothes shell following the torso between two heights. */
export function torsoShell(g: Geo, y0: number, y1: number, gap: number, part: Omit<Part, 's'>, flare = 0): void {
  const pts: [number, number][] = [];
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const t = i / n, y = y0 + (y1 - y0) * t;
    pts.push([torsoR(y) + gap + flare * (1 - t) * (1 - t), y]);
  }
  g.lathe(pts, { ...part, s: [1, 1, TORSO_Z] }, 28);
}

/** A band around the torso at height y (hems, belts, collars). */
export function torsoBand(g: Geo, y: number, gap: number, r: number, part: Part): void {
  const rx = torsoR(y) + gap;
  g.tube(ellipse(y, rx, rx * TORSO_Z, 24), r, part, 32, 7, true);
}

/** Front surface of the torso (z) at lateral x and height y. */
export const torsoFront = (x: number, y: number): number => TORSO_Z * Math.sqrt(Math.max(0, torsoR(y) ** 2 - x * x));

/** Point on the torso surface (lifted by `gap`) at heading `yaw` (0 = front) and root height y, with a facing quaternion. */
export function onTorso(yaw: number, y: number, gap = 0): { at: V3; q: THREE.Quaternion } {
  const r = torsoR(y) + gap;
  const dy = 0.004;
  const slope = (torsoR(y + dy) - torsoR(y - dy)) / (2 * dy);
  return { at: [Math.sin(yaw) * r, y, Math.cos(yaw) * r * TORSO_Z], q: qYawUp(yaw, Math.atan(slope)) };
}

/** Sleeve around the upper arm, from the shoulder down to `len` (arm space). */
export function sleeve(c: Part['c'], len = 0.075, cuff?: Part['c']): Geo {
  const g = new Geo();
  g.turned([[0.064, -len], [0.062, -len * 0.5], [0.054, 0.006], [0.036, 0.034], [0, 0.04]], { c }, 12, 3);
  if (cuff) g.ring(0.061, 0.011, { at: [0, -len, 0], c: cuff }, 14, 6);
  return g;
}

/** Long sleeve down to `len` (≈ 0.15 reaches the wrist), clearing the forearm. */
export function longSleeve(c: Part['c'], len = 0.15, cuff?: Part['c'], puff = 0): Geo {
  const g = new Geo();
  g.turned([[0.067 + puff * 0.5, -len], [0.068 + puff, -len * 0.6], [0.064 + puff, -len * 0.3], [0.055, 0.006], [0.036, 0.034], [0, 0.04]], { c }, 12, 3);
  if (cuff) g.ring(0.066 + puff * 0.5, 0.012, { at: [0, -len, 0], c: cuff }, 14, 6);
  return g;
}

// ───────────────────────── shaping ─────────────────────────

/** Re-shape a geometry's vertices with `map` (in place on a merged copy) and smooth its normals. */
export function bend(src: THREE.BufferGeometry, map: (v: THREE.Vector3) => void): THREE.BufferGeometry {
  src.deleteAttribute('normal');
  src.deleteAttribute('uv');
  const g = mergeVertices(src, 1e-5);
  src.dispose();
  const P = g.getAttribute('position') as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); map(v); P.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals();
  return g;
}

/** Extruded outline (XY plane) as a three geometry with a soft bevel, centred in depth. */
export function extrudeGeo(outline: [number, number][] | THREE.Shape, depth: number, bevel = 0.006, curve = 6): THREE.BufferGeometry {
  const shape = outline instanceof THREE.Shape ? outline : new THREE.Shape(outline.map(p => new THREE.Vector2(p[0], p[1])));
  const b = Math.min(bevel, depth / 2 - 0.001);
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, depth - b * 2), bevelEnabled: b > 0.001, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: curve, steps: 1 });
  g.translate(0, 0, -(depth - b * 2) / 2);
  return g;
}

/**
 * A flat patch (outline in [x, rootY]) laid onto the torso front (or back), like an apron, a bib, a
 * pocket or a tie. `surf(x, y)` gives the surface depth to sit on (default: the torso).
 */
export function torsoPatch(g: Geo, outline: [number, number][] | THREE.Shape, depth: number, gap: number, part: Part, back = false, surf: (x: number, y: number) => number = torsoFront, bevel = 0.005): void {
  const src = outline instanceof THREE.Shape ? outline : new THREE.Shape(outline.map(p => new THREE.Vector2(back ? -p[0] : p[0], p[1])));
  const geo = bend(extrudeGeo(src, depth, bevel, 8), v => {
    v.z = surf(v.x, v.y) + gap + depth / 2 + v.z;
  });
  g.add(geo, back ? { ...part, rot: [0, Math.PI, 0] } : part);
}

/** Rounded polygon outline helper: subdivide a closed polygon's corners into soft curves. */
export function softPoly(pts: [number, number][], r: number): THREE.Shape {
  const sh = new THREE.Shape();
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i + n - 1) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
    const d0 = [p0[0] - p1[0], p0[1] - p1[1]], d1 = [p2[0] - p1[0], p2[1] - p1[1]];
    const l0 = Math.hypot(d0[0], d0[1]), l1 = Math.hypot(d1[0], d1[1]);
    const r0 = Math.min(r, l0 / 2), r1 = Math.min(r, l1 / 2);
    const a = [p1[0] + (d0[0] / l0) * r0, p1[1] + (d0[1] / l0) * r0];
    const b = [p1[0] + (d1[0] / l1) * r1, p1[1] + (d1[1] / l1) * r1];
    if (i === 0) sh.moveTo(a[0], a[1]); else sh.lineTo(a[0], a[1]);
    sh.quadraticCurveTo(p1[0], p1[1], b[0], b[1]);
  }
  sh.closePath();
  return sh;
}

/** An outline shape with a hole (frames). */
export function framed(outer: THREE.Shape, inner: THREE.Shape): THREE.Shape {
  const pts = inner.getPoints(8);
  outer.holes.push(new THREE.Path(pts));
  return outer;
}

/**
 * A lathe whose vertices pass through `fn(x, y, z, phi, t)` afterwards (ruffles, wavy hems,
 * pointed hems). `t` = 0 at the first profile point, 1 at the last.
 */
export function latheFn(g: Geo, pts: [number, number][], part: Part, seg: number, fn: (v: THREE.Vector3, phi: number, t: number) => void, phiStart = 0, phiLength = Math.PI * 2): void {
  const prof = pts.map(p => new THREE.Vector2(p[0], p[1]));
  const lg = new THREE.LatheGeometry(prof, seg, phiStart, phiLength);
  const P = lg.getAttribute('position') as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const rows = prof.length;
  for (let i = 0; i <= seg; i++) {
    const phi = phiStart + (i / seg) * phiLength;
    for (let j = 0; j < rows; j++) {
      const k = i * rows + j;
      v.fromBufferAttribute(P, k);
      fn(v, phi, j / (rows - 1));
      P.setXYZ(k, v.x, v.y, v.z);
    }
  }
  lg.computeVertexNormals();
  g.add(lg, part);
}

/** Five-petal (or n-petal) flower blob facing +z, radius 1 (scale it), cupped slightly. */
export function flowerGeo(petals = 5, seg = 15, rings = 6, cup = 0.25, notch = 0.3): THREE.BufferGeometry {
  const sg = new THREE.SphereGeometry(1, seg, rings);
  // sphere poles are on y: turn so the poles face ±z (petal plane = XY)
  sg.rotateX(Math.PI / 2);
  return bend(sg, v => {
    const a = Math.atan2(v.y, v.x);
    const k = 1 - notch + notch * Math.pow(Math.abs(Math.cos((petals * a) / 2)), 0.7);
    v.x *= k; v.y *= k;
    const rr = v.x * v.x + v.y * v.y;
    v.z = v.z * 0.22 + rr * cup;
  });
}

/** Sphere-like shell with an opening where `open(dir)` is true; adds an inside lining too. */
export function openShell(g: Geo, radii: V3, open: (d: THREE.Vector3) => boolean, part: Part, inner: ColorLike, wseg = 30, hseg = 20, thick = 0.012): void {
  const sg = new THREE.SphereGeometry(1, wseg, hseg);
  const P = sg.getAttribute('position') as THREE.BufferAttribute;
  const I = sg.index!;
  const keep: number[] = [];
  const d = new THREE.Vector3(), t = new THREE.Vector3();
  for (let i = 0; i < I.count; i += 3) {
    d.set(0, 0, 0);
    for (let k = 0; k < 3; k++) d.add(t.fromBufferAttribute(P, I.getX(i + k)));
    d.normalize();
    if (!open(d)) keep.push(I.getX(i), I.getX(i + 1), I.getX(i + 2));
  }
  sg.setIndex(keep);
  const outer = sg.clone();
  g.add(outer, { ...part, s: radii });
  // lining: reversed winding, normals pointing in
  const lin = sg.clone();
  const idx = lin.index!;
  const arr = Array.from(idx.array as ArrayLike<number>);
  for (let i = 0; i < arr.length; i += 3) { const tmp = arr[i + 1]; arr[i + 1] = arr[i + 2]; arr[i + 2] = tmp; }
  lin.setIndex(arr);
  const N = lin.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i < N.count; i++) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i));
  g.add(lin, { ...part, s: [radii[0] - thick, radii[1] - thick, radii[2] - thick], c: inner });
  sg.dispose();
}

/** Paint function: horizontal stripes along local y (period, duty 0..1). */
export function stripesY(base: ColorLike, stripe: ColorLike, period: number, duty = 0.4, phase = 0, lo?: ColorLike, y0 = 0, y1 = 1): Part['c'] {
  const a = col(base), b = col(stripe), l = lo ? col(lo) : null;
  const out = new THREE.Color();
  return {
    fn: (p) => {
      const u = ((((p.y + phase) / period) % 1) + 1) % 1;
      out.copy(u < duty ? b : a);
      if (l) { const k = Math.min(1, Math.max(0, (p.y - y0) / (y1 - y0))); out.lerp(l, (1 - k) * 0.5); }
      return out;
    },
  };
}

/** Paint function: segments by angle around y (umbrella gores, lantern ribs, knit ribs). */
export function sectorsY(a: ColorLike, b: ColorLike, n: number, duty = 0.5, offset = 0): Part['c'] {
  const ca = col(a), cb = col(b);
  return { fn: (p) => { const u = ((((Math.atan2(p.x, p.z) / (Math.PI * 2)) * n + offset) % 1) + 1) % 1; return u < duty ? cb : ca; } };
}

/** Knitted look: soft vertical ribs plus a vertical gradient (bottom → top colours). */
export function knit(lo: ColorLike, hi: ColorLike, ribs = 26, depth = 0.12, y0 = 0, y1 = 1): Part['c'] {
  const a = col(lo), b = col(hi), out = new THREE.Color(), dark = new THREE.Color('#5A4A8A');
  return {
    fn: (p) => {
      const k = Math.min(1, Math.max(0, (p.y - y0) / (y1 - y0)));
      out.copy(a).lerp(b, k);
      const r = 0.5 + 0.5 * Math.cos(Math.atan2(p.x, p.z) * ribs);
      return out.lerp(dark, r * depth);
    },
  };
}

/**
 * A soft cloth sheet lying on the torso front (or back), bounded left/right by xl(y), xr(y)
 * between root heights y0 (bottom) and y1 (top). Grid-built, so it follows the body closely.
 * `puff` bulges the middle; `surf` gives the surface depth (default: the torso front).
 */
export function sheet(g: Geo, y0: number, y1: number, xl: (y: number) => number, xr: (y: number) => number, thick: number, gap: number, part: Part, opts: { nu?: number; nv?: number; back?: boolean; puff?: number; surf?: (x: number, y: number) => number } = {}): void {
  const nu = opts.nu ?? 10, nv = opts.nv ?? 12, surf = opts.surf ?? torsoFront, puff = opts.puff ?? 0, back = !!opts.back;
  const L = back ? (y: number) => -xr(y) : xl, R = back ? (y: number) => -xl(y) : xr;
  const pos: number[] = [], idx: number[] = [];
  const F: number[][] = [], B: number[][] = [];
  for (let i = 0; i <= nv; i++) {
    const v = i / nv, y = y0 + (y1 - y0) * v;
    const a = L(y), b = R(y);
    F.push([]); B.push([]);
    for (let j = 0; j <= nu; j++) {
      const u = j / nu, x = a + (b - a) * u;
      const z0 = surf(x, y) + gap;
      const bulge = puff * Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
      F[i].push(pos.length / 3); pos.push(x, y, z0 + thick + bulge);
      B[i].push(pos.length / 3); pos.push(x, y, z0);
    }
  }
  for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) {
    const f00 = F[i][j], f01 = F[i][j + 1], f11 = F[i + 1][j + 1], f10 = F[i + 1][j];
    idx.push(f00, f01, f11, f00, f11, f10);
    const b00 = B[i][j], b01 = B[i][j + 1], b11 = B[i + 1][j + 1], b10 = B[i + 1][j];
    idx.push(b00, b11, b01, b00, b10, b11);
  }
  const ring: [number, number][] = [];
  for (let j = 0; j <= nu; j++) ring.push([0, j]);
  for (let i = 1; i <= nv; i++) ring.push([i, nu]);
  for (let j = nu - 1; j >= 0; j--) ring.push([nv, j]);
  for (let i = nv - 1; i >= 1; i--) ring.push([i, 0]);
  for (let k = 0; k < ring.length; k++) {
    const [i0, j0] = ring[k], [i1, j1] = ring[(k + 1) % ring.length];
    const fa = F[i0][j0], ba = B[i0][j0], fb = F[i1][j1], bb = B[i1][j1];
    idx.push(fa, ba, bb, fa, bb, fb);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  g.add(geo, back ? { ...part, rot: [0, Math.PI, 0] } : part);
}

/** Linear interpolation helper for sheet edges: value at y between (ya, a) and (yb, b). */
export const lerpY = (y: number, ya: number, a: number, yb: number, b: number): number => a + (b - a) * Math.min(1, Math.max(0, (y - ya) / (yb - ya)));

/** Linear interpolation through [r, y] points sorted by y (bottom → top). */
export function rAtY(pts: [number, number][], y: number): number {
  if (y <= pts[0][1]) return pts[0][0];
  for (let i = 1; i < pts.length; i++) if (y <= pts[i][1]) { const [r0, y0] = pts[i - 1], [r1, y1] = pts[i]; return r0 + (r1 - r0) * ((y - y0) / (y1 - y0 || 1)); }
  return pts[pts.length - 1][0];
}

/** Stripe boundaries (y values) for period/duty/phase between y0 and y1. */
export function stripeBounds(y0: number, y1: number, period: number, duty: number, phase = 0): number[] {
  const out: number[] = [];
  const k0 = Math.floor((y0 + phase) / period) - 1;
  for (let k = k0; (k * period - phase) < y1 + period; k++) {
    for (const e of [k * period - phase, k * period - phase + duty * period]) if (e > y0 + 0.001 && e < y1 - 0.001) out.push(e);
  }
  return out.sort((a, b) => a - b);
}

/**
 * Lathe through a profile with extra paired rows at `bounds` (so a per-vertex paint can change
 * colour sharply there: crisp stripes). `n` = uniform rows.
 */
export function crispLathe(g: Geo, pts: [number, number][], bounds: number[], part: Part, seg = 28, n = 16, fn?: (v: THREE.Vector3, phi: number, t: number) => void): void {
  const y0 = pts[0][1], y1 = pts[pts.length - 1][1];
  const ys: number[] = [];
  for (let i = 0; i <= n; i++) ys.push(y0 + (y1 - y0) * (i / n));
  for (const b of bounds) ys.push(b - 0.0004, b + 0.0004);
  ys.sort((a, b) => a - b);
  const prof: [number, number][] = ys.filter((y, i) => i === 0 || y - ys[i - 1] > 0.00005).map(y => [rAtY(pts, y), y]);
  latheFn(g, prof, part, seg, fn ?? (() => {}));
}
