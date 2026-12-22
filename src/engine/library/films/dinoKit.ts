/**
 * What the animals of the film about the dinosaurs are made of: plump pieces of card along a line (`limb`),
 * with a pale belly, a patterned back and the white edge of the paper behind; long ones bend like a reed
 * (`bend`). Everybody is drawn looking to the right; `flip` turns the whole puppet round.
 */
import * as THREE from 'three';
import type { Geo, Paint } from '../../kit/geo';
import { softMaterial } from '../../kit/material';
import { TAU, clamp01, lerp, smoothstep } from '../../kit/math';
import { col, lighten, shade, type ColorLike } from '../../kit/palette';
import { INK, WHITE, noise2, type PropState } from '../paperKit';
import { button, whole, type P2 } from './lifeKit';

/** Soft skin, a little lit by itself. */
export const SKIN = softMaterial({ wrap: 0.7, rim: 0.7, selfGlow: 0.26, side: THREE.DoubleSide });

/** Rounds the two ends of a piece: `a`, `b` = how much of its length each end takes. */
export const round = (w: (t: number) => number, a = 0.12, b = 0.12) => (t: number): number =>
  w(t) * Math.sqrt(Math.max(0.0004, 1 - (1 - Math.min(1, t / a)) ** 2)) * Math.sqrt(Math.max(0.0004, 1 - (1 - Math.min(1, (1 - t) / b)) ** 2));
/** A width that goes through these values, evenly spaced. */
export const wide = (...v: number[]) => (t: number): number => { const u = clamp01(t) * (v.length - 1), i = Math.min(v.length - 2, Math.floor(u)), k = u - i; return lerp(v[i]!, v[i + 1]!, k * k * (3 - 2 * k)); };

/** `z` = where its middle is, `flat` = how much it bulges, `edge` = the white round it, `back` = how far behind that white is. */
export interface LimbLook { c: Paint; n?: number; ring?: number; flat?: number; z?: number; edge?: number; back?: number; glow?: number; edgeC?: ColorLike }
export function limb(g: Geo, pts: P2[], w: (t: number) => number, o: LimbLook): void {
  const n = o.n ?? 18, ring = o.ring ?? 8, flat = o.flat ?? 0.5, z = o.z ?? 0, e = o.edge ?? 0.022, curve = new THREE.SplineCurve(pts.map(p => new THREE.Vector2(p[0], p[1]))), L = curve.getLength();
  const P: number[] = [], N: number[] = [], I: number[] = [], EP: number[] = [], EI: number[] = [];
  for (let i = 0; i <= n; i++) {
    // more slices where the ends are round
    const t = 0.5 - 0.5 * Math.cos((Math.PI * i) / n), p = curve.getPointAt(t), d = curve.getTangentAt(t), r = w(t), slope = (w(Math.min(1, t + 0.01)) - w(Math.max(0, t - 0.01))) / (0.02 * L);
    for (let j = 0; j <= ring; j++) {
      const a = (j / ring) * Math.PI, c = Math.cos(a), s = Math.sin(a), v = new THREE.Vector3(-d.y * c - d.x * slope, d.x * c - d.y * slope, s / Math.max(0.3, flat)).normalize();
      P.push(p.x - d.y * c * r, p.y + d.x * c * r, z + s * r * flat); N.push(v.x, v.y, v.z);
      if (i < n && j < ring) { const k = i * (ring + 1) + j, m = k + ring + 1; I.push(k, k + 1, m, m, k + 1, m + 1); }
    }
    if (e) {
      const end = i === 0 ? -e : i === n ? e : 0, R = end ? r + e * 0.45 : r + e;
      for (const s of [1, -1]) EP.push(p.x + d.x * end - d.y * R * s, p.y + d.y * end + d.x * R * s, 0);
      if (i < n) { const k = i * 2; EI.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
    }
  }
  const mesh = (pos: number[], idx: number[], nor?: number[]): THREE.BufferGeometry => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(nor ?? pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); q.setIndex(idx); return q; };
  if (e) g.add(mesh(EP, EI), { at: [0, 0, o.back ?? z - 0.012], c: o.edgeC ?? WHITE, glow: 0.2 });
  g.add(mesh(P, I, N), { c: o.c, ...(o.glow ? { glow: o.glow } : {}) });
}

/** Skin: a pale belly, a darker back. `up` = where the back is (of the piece as it is built). */
export function hide(c: ColorLike, belly: ColorLike, up: P2 = [0, 1], seed = 1): Paint {
  const dark = shade(c, 0.2), lite = lighten(c, 0.12);
  return { fn: (p, n) => {
    const k = n.x * up[0] + n.y * up[1], q = noise2(p.x * 7 + seed, p.y * 7 + seed * 2);
    return col(belly).clone().lerp(col(c), smoothstep(-0.66, -0.3, k + (q - 0.5) * 0.16)).lerp(col(lite), smoothstep(-0.2, 0.25, k) * smoothstep(0.6, 0.2, k) * 0.5).lerp(col(dark), smoothstep(0.3, 0.95, k) * 0.7);
  } };
}
/** Round spots along a back: `list` = x, y, size. */
export function spots(g: Geo, list: readonly (readonly [number, number, number])[], c: ColorLike, z: (x: number, y: number) => number): void {
  list.forEach(([x, y, r], i) => drape(g, Array.from({ length: 10 }, (_, k): P2 => { const a = (k / 10) * TAU; return [x + Math.cos(a) * r, y + Math.sin(a) * r * 0.84]; }), z, i % 3 ? c : lighten(c, 0.12)));
}
/** How far to the front a `limb` comes at each place. */
export function surface(pts: P2[], w: (t: number) => number, flat = 0.5, z = 0): (x: number, y: number) => number {
  const curve = new THREE.SplineCurve(pts.map(p => new THREE.Vector2(p[0], p[1]))), S = Array.from({ length: 41 }, (_, i) => ({ p: curve.getPointAt(i / 40), w: w(i / 40) }));
  return (x, y) => { let best = Infinity, r = 0; for (const s of S) { const d = Math.hypot(s.p.x - x, s.p.y - y); if (d < best) { best = d; r = s.w; } } return z + flat * Math.sqrt(Math.max(0, r * r - best * best)) + 0.009; };
}
/** A patch of colour laid over a round body. */
export function drape(g: Geo, rim: P2[], z: (x: number, y: number) => number, c: Paint): void {
  const n = rim.length, mx = rim.reduce((s, p) => s + p[0], 0) / n, my = rim.reduce((s, p) => s + p[1], 0) / n, q = new THREE.BufferGeometry(), I: number[] = [], P = [mx, my, z(mx, my) + 0.003];
  rim.forEach(([x, y], i) => { P.push(x, y, z(x, y)); I.push(0, i + 1, ((i + 1) % n) + 1); });
  q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setIndex(I); g.add(q, { c });
}

/** A big calm eye with its rosy cheek. The lid that closes it is `lid`. */
export function eye(g: Geo, x: number, y: number, z: number, r: number, skin: ColorLike, cheek: ColorLike | null = '#FF9DB2'): void {
  button(g, x, y, z - 0.004, r * 1.24, r * 1.34, 0.006, lighten(skin, 0.4), 14);
  button(g, x, y, z, r, r * 1.12, 0.014, { y: ['#5E4A7E', INK] }, 14);
  button(g, x + r * 0.3, y + r * 0.42, z + 0.012, r * 0.34, r * 0.38, 0.008, '#FFFFFF', 9); button(g, x - r * 0.3, y - r * 0.4, z + 0.012, r * 0.17, r * 0.17, 0.006, '#D9D2F4', 7);
  if (cheek) button(g, x + r * 0.2, y - r * 1.95, z - 0.006, r * 0.75, r * 0.46, 0.006, cheek, 10);
}
export function lid(g: Geo, r: number, skin: ColorLike): void {
  button(g, 0, 0, 0.012, r * 1.26, r * 1.36, 0.012, skin, 14);
  arc(g, 0, r * 0.15, r * 0.9, 0.024 * (r / 0.06), Math.PI + 0.35, TAU - 0.35, INK, 0.026);
}
/** A line that curves: smiles, closed eyes. */
export function arc(g: Geo, x: number, y: number, r: number, w: number, a0: number, a1: number, c: ColorLike, z: number): void {
  g.add(new THREE.RingGeometry(r - w / 2, r + w / 2, 12, 1, a0, a1 - a0), { at: [x, y, z], c });
}
/** Now and then, for a moment. */
export const blinks = (t: number, seed: number): boolean => (t + seed * 1.7) % 4.1 < 0.15;

/** A row of feathers (or a fan) from one point: angle from straight up, length, width. */
export function plume(g: Geo, x: number, y: number, a: number, L: number, W: number, c: ColorLike | [ColorLike, ColorLike], z: number, edge = 0.01): void {
  const d: P2 = [Math.sin(-a), Math.cos(a)], pts: P2[] = [[x, y], [x + d[0] * L * 0.5, y + d[1] * L * 0.5], [x + d[0] * L, y + d[1] * L]], [lo, hi] = Array.isArray(c) ? c : [c, lighten(c, 0.2)];
  limb(g, pts, round(wide(W * 0.45, W, W * 0.8), 0.2, 0.3), { c: { fn: p => col(lo).clone().lerp(col(hi), clamp01(((p.x - x) * d[0] + (p.y - y) * d[1]) / L)) }, n: 7, ring: 3, flat: 0.25, z, edge, back: z - 0.006 });
}

/** The whole puppet, turned to the left when it has `flip`. */
export function puppet(p: THREE.Object3D[], o: PropState): THREE.Object3D { const w = whole(p); w.scale.x = o.flip ? -Math.abs(w.scale.x || 1) : Math.abs(w.scale.x || 1); return w; }

interface Rest { p: Float32Array; n: Float32Array }
const N = 22, cx = new Float32Array(N + 1), cy = new Float32Array(N + 1), ca = new Float32Array(N + 1);
/**
 * Bends a piece that was cut straight up from (0, 0), `L` long: `ang(s)` = how much it leans to the right at
 * each height (0 … 1), in radians. Gives back where its tip is, and how it leans there.
 */
export function bend(o: THREE.Object3D, L: number, ang: (s: number) => number): { x: number; y: number; a: number } {
  const m = o as THREE.Mesh, P = m.geometry.getAttribute('position') as THREE.BufferAttribute, Q = m.geometry.getAttribute('normal') as THREE.BufferAttribute, u = m.geometry.userData as { rest?: Rest };
  const r = (u.rest ??= { p: Float32Array.from(P.array), n: Float32Array.from(Q.array) });
  m.frustumCulled = false;
  cx[0] = cy[0] = 0; ca[0] = ang(0);
  for (let i = 1; i <= N; i++) { const a = ang((i - 0.5) / N); cx[i] = cx[i - 1]! + (Math.sin(a) * L) / N; cy[i] = cy[i - 1]! + (Math.cos(a) * L) / N; ca[i] = ang(i / N); }
  for (let i = 0; i < P.count; i++) {
    const x = r.p[i * 3]!, y = r.p[i * 3 + 1]!, s = clamp01(y / L), over = y - s * L, f = s * N, k = Math.min(N - 1, Math.floor(f)), q = f - k, a = ca[k]! + (ca[k + 1]! - ca[k]!) * q, c = Math.cos(a), n = Math.sin(a), nx = r.n[i * 3]!, ny = r.n[i * 3 + 1]!;
    P.setXY(i, cx[k]! + (cx[k + 1]! - cx[k]!) * q + x * c + over * n, cy[k]! + (cy[k + 1]! - cy[k]!) * q - x * n + over * c); Q.setXY(i, nx * c + ny * n, ny * c - nx * n);
  }
  P.needsUpdate = Q.needsUpdate = true;
  return { x: cx[N]!, y: cy[N]!, a: ca[N]! };
}

// ───────────────────────────── plants of long ago ─────────────────────────────

/** One frond of a fern: `a` = where it goes from straight up, `L` long; its tip hangs `hang`. Both ends of its leaflets are cut in one piece. */
export function frond(g: Geo, x: number, y: number, a: number, L: number, hang: number, c: ColorLike, z: number, o: { edge?: number; W?: number; n?: number } = {}): void {
  const n = o.n ?? 11, W = o.W ?? L * 0.17, e = o.edge ?? 0.01, s = a < 0 ? 1 : -1, vein: P2[] = [];
  let px = x, py = y;
  const mid: { x: number; y: number; dx: number; dy: number }[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n, an = -a + s * hang * t * t * 1.6, dx = Math.sin(an), dy = Math.cos(an); mid.push({ x: px, y: py, dx, dy }); px += (dx * L) / n; py += (dy * L) / n; }
  const side = (k: 1 | -1, E: number): P2[] => mid.flatMap((q, i): P2[] => { const t = i / n, w = (W * Math.sin(Math.PI * clamp01(0.12 + t * 0.86)) ** 0.8 + 0.004), out = (u: number, f: number): P2 => [q.x + q.dy * k * (w * u + E) + q.dx * f, q.y - q.dx * k * (w * u + E) + q.dy * f]; return i === n ? [[q.x + q.dx * (0.02 + E), q.y + q.dy * (0.02 + E)]] : [out(0.42, 0), out(1, (L / n) * 0.62)]; });
  const shape = (E: number): THREE.ShapeGeometry => { const q = [...side(1, E), ...side(-1, E).reverse()]; return new THREE.ShapeGeometry(new THREE.Shape(q.map(v => new THREE.Vector2(v[0], v[1])))); };
  if (e) g.add(shape(e), { at: [0, 0, z - 0.006], c: WHITE });
  const c0 = col(shade(c, 0.12)), c1 = col(lighten(c, 0.16));
  g.add(shape(0), { at: [0, 0, z], c: { fn: p => c0.clone().lerp(c1, clamp01(Math.hypot(p.x - x, p.y - y) / L)) } });
  mid.forEach((q, i) => { if (i < n - 1) vein.push([q.x, q.y]); });
  limb(g, vein, t => 0.0055 * (1 - t * 0.6), { c: lighten(c, 0.3), n: 6, ring: 2, flat: 0.3, z: z + 0.004, edge: 0 });
}
/** The trunk of a tree fern, with the marks of its old leaves. */
export function fernTrunk(g: Geo, x: number, y: number, h: number, w: number, c: ColorLike, z: number, lean = 0.05): void {
  const c0 = col(shade(c, 0.12)), c1 = col(lighten(c, 0.18));
  limb(g, [[x, y], [x + lean * 0.3 * h, y + h * 0.5], [x + lean * h, y + h]], wide(w * 1.25, w, w * 0.9, w * 1.05), { c: { fn: p => c0.clone().lerp(c1, 0.5 + 0.5 * Math.sin((p.y / h) * 46 + Math.abs(p.x - x) * 20)) }, n: 20, ring: 4, flat: 0.4, z, edge: 0.012, back: z - 0.008 });
}
/** Three toes and a heel, pointing up. */
export function print3(g: Geo, x: number, y: number, s: number, a: number, c: Paint, z: number, grow = 0): void {
  const c0 = Math.cos(a), n0 = Math.sin(a), P = (u: number, v: number): P2 => [x + (u * c0 - v * n0) * s, y + (u * n0 + v * c0) * s];
  for (const [b, l] of [[0.62, 0.72], [0, 0.86], [-0.62, 0.72]] as const) limb(g, [P(0, 0), P(-Math.sin(b) * l * 0.5, Math.cos(b) * l * 0.5), P(-Math.sin(b) * l, Math.cos(b) * l)], round(t => (0.13 + 0.05 * Math.sin(Math.PI * t) - 0.05 * t + grow) * s, 0.2, 0.25), { c, n: 6, ring: 2, flat: 0.04, z, edge: 0 });
  button(g, ...P(0, -0.04), z, (0.21 + grow) * s, (0.2 + grow) * s, 0.004, c, 12, a);
}
