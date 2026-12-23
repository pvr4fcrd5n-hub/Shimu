/**
 * Fish kit: the parts every catch of the Pesca activity is made of.
 *
 *  - `body`: a soft loft along the spine. Height and width follow their own profiles, so the same code
 *    makes a slim sardine, a round puffer and a flat ray. The flank is painted per vertex from
 *    (u along the body, v from belly to back), with exact cuts where a band must stay crisp.
 *  - `fin`: a thin lens between a root line and a tip line, with rays and an optional scalloped edge.
 *  - `face`: big friendly eyes on both sides, a little smile, blush.
 *
 * Fish space: the nose points to −x, +y is up, the two flanks face ±z (a fish is seen from the side).
 */
import * as THREE from 'three';
import { Geo, type V3 } from '../../kit/geo';
import { col, mix, type ColorLike } from '../../kit/palette';
import { add, bead, INK, qFrom, spot, WHITE } from './common';

export type Pts = [number, number][];

/** Smooth y(x) through control points (x ascending). */
export function curve(pts: Pts): (x: number) => number {
  if (pts.length === 1) return () => pts[0][1];
  const N = 96;
  const tab = new THREE.SplineCurve(pts.map(p => new THREE.Vector2(p[0], p[1]))).getPoints(N);
  return (x: number): number => {
    if (x <= tab[0].x) return tab[0].y;
    for (let i = 1; i <= N; i++) {
      if (x <= tab[i].x) {
        const a = tab[i - 1], b = tab[i];
        return a.y + (b.y - a.y) * ((x - a.x) / (b.x - a.x || 1e-6));
      }
    }
    return tab[N].y;
  };
}

const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
/** 0 below a, 1 above b, smooth between. */
export const step = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a || 1e-6));
  return t * t * (3 - 2 * t);
};

/** Colour of the flank at (u: 0 nose → 1 tail base, v: −1 belly → 1 back, side: ±1). */
export type FlankPaint = (u: number, v: number, side: number) => THREE.Color;

/** The usual fish shading: `back` on top, `flank` on the side, a light `belly`. */
export function shaded(back: ColorLike, flank: ColorLike, belly: ColorLike): FlankPaint {
  const b = col(back), f = col(flank), w = col(belly);
  return (_u, v) => (v >= 0 ? f.clone().lerp(b, Math.pow(v, 1.3)) : f.clone().lerp(w, Math.pow(-v, 0.8)));
}

export interface BodySpec {
  /** Nose to tail base. */
  len: number;
  /** Half height along the body: [t, value], t = 0 nose … 1 tail base. */
  h: Pts;
  /** Half width (how thick the fish is). */
  w: Pts;
  /** The belly hangs this much lower than the back rises (0 = the same, 0.3 = a pot belly). */
  belly?: number;
  /** Sideways swish of the tail end (toward +z). */
  swish?: number;
  /** Height of the mid-line along the body: [t, y]. */
  lift?: Pts;
  paint: FlankPaint;
  /** Places (t) where the paint changes sharply: a ring is doubled there so the edge stays crisp. */
  cuts?: number[];
  rings?: number;
  radial?: number;
  /** Last touch on every vertex (wing tips that curl up…). */
  warp?: (p: V3, t: number, v: number, side: number) => V3;
  glow?: number;
}

export interface Body {
  len: number;
  /** Half height / half width at t. */
  H(t: number): number;
  W(t: number): number;
  /** Mid-line point at t. */
  mid(t: number): V3;
  /** Point on the skin: `v` = 1 back ridge … 0 flank … −1 belly line, on side ±1. */
  skin(t: number, v: number, side: number): V3;
  /** Outward direction of the skin there. */
  out(t: number, v: number, side: number): V3;
  /** Direction the spine runs at t (nose → tail). */
  dir(t: number): V3;
}

/** Loft the body into `g` and return its measures (to hang fins, eyes and spots on it). */
export function body(g: Geo, o: BodySpec): Body {
  const hf = curve(o.h), wf = curve(o.w), lf = o.lift ? curve(o.lift) : () => 0;
  const belly = o.belly ?? 0, swish = o.swish ?? 0;
  const H = (t: number): number => Math.max(0, hf(t));
  const W = (t: number): number => Math.max(0, wf(t));
  const mid = (t: number): V3 => [-o.len / 2 + t * o.len, lf(t), swish * Math.pow(Math.max(0, (t - 0.35) / 0.65), 1.7)];
  const ring = (t: number, cosA: number, sinA: number): V3 => {
    const m = mid(t);
    return [m[0], m[1] + cosA * H(t) * (cosA < 0 ? 1 + belly : 1), m[2] + sinA * W(t)];
  };
  const skin = (t: number, v: number, side: number): V3 => {
    const a = Math.acos(Math.max(-1, Math.min(1, v)));
    return ring(t, Math.cos(a), Math.sin(a) * side);
  };
  const out = (t: number, v: number, side: number): V3 => {
    const a = Math.acos(Math.max(-1, Math.min(1, v)));
    const h = Math.max(1e-4, H(t)), w = Math.max(1e-4, W(t));
    const n: V3 = [0, Math.cos(a) / h, (Math.sin(a) * side) / w];
    const l = Math.hypot(n[1], n[2]) || 1;
    return [0, n[1] / l, n[2] / l];
  };
  const dir = (t: number): V3 => {
    const a = mid(Math.max(0, t - 0.02)), b = mid(Math.min(1, t + 0.02));
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1;
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l];
  };

  // ring positions: closer together at the round nose and the thin tail, doubled at the cuts
  const N = o.rings ?? 44, R = o.radial ?? 18;
  const ts: number[] = [];
  for (let i = 0; i <= N; i++) ts.push(0.5 - 0.5 * Math.cos((Math.PI * i) / N));
  for (const c of o.cuts ?? []) ts.push(c - 0.0012, c + 0.0012);
  ts.sort((a, b) => a - b);
  const pos: number[] = [], cols: THREE.Color[] = [];
  const rows = ts.length + 1; // + a closing ring at the tail base
  for (let i = 0; i < rows; i++) {
    const last = i === rows - 1;
    const t = clamp01(last ? 1 : ts[i]);
    for (let j = 0; j < R; j++) {
      const a = (j / R) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a), side = sa >= 0 ? 1 : -1;
      let p = ring(t, ca, sa);
      if (last) { const m = mid(1); p = [m[0] + 0.0005, m[1] + (p[1] - m[1]) * 0.02, m[2] + (p[2] - m[2]) * 0.02]; }
      if (o.warp) p = o.warp(p, t, ca, side);
      pos.push(p[0], p[1], p[2]);
      cols.push(o.paint(t, ca, side));
    }
  }
  const idx: number[] = [];
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < R; j++) {
    const a = i * R + j, b = i * R + ((j + 1) % R), c = a + R, d = b + R;
    idx.push(a, b, c, b, d, c);
  }
  addPainted(g, pos, idx, cols, o.glow);
  return { len: o.len, H, W, mid, skin, out, dir };
}

/** Add a custom mesh whose vertices already have their colours (in vertex order). */
export function addPainted(g: Geo, pos: number[], idx: number[], cols: THREE.Color[], glow = 0): void {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  let i = 0;
  g.add(geo, { c: { fn: () => cols[i++] }, glow });
}

export interface FinSpec {
  /** Where the fin grows from (2+ points) and its outer edge (2+ points); both run the same way. */
  root: V3[];
  tip: V3[];
  /** Half thickness at the root. */
  thick?: number;
  /** Number of rays (soft lighter lines from root to tip). */
  rays?: number;
  rows?: number;
  /** Colour from root (r = 0) to edge (r = 1), across the fin (s = 0 … 1). */
  paint: (r: number, s: number) => THREE.Color;
  /** The edge dips between rays by this fraction (0 = a smooth edge). */
  scallop?: number;
  /** The edge bends out of the fin's plane by this much (flowing tails). */
  curl?: number;
  glow?: number;
}

function along(pts: V3[]): (s: number) => THREE.Vector3 {
  if (pts.length === 2) {
    const a = new THREE.Vector3(...pts[0]), b = new THREE.Vector3(...pts[1]);
    return s => a.clone().lerp(b, s);
  }
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.5);
  return s => c.getPoint(clamp01(s));
}

/** A soft fin: two thin sheets that meet at the edge. */
export function fin(g: Geo, f: FinSpec): void {
  const rays = f.rays ?? 5, cols = rays * 2, rows = f.rows ?? 5, thick = f.thick ?? 0.006;
  const R = along(f.root), T = along(f.tip);
  const dS = R(1).sub(R(0)), dR = T(0.5).sub(R(0.5));
  const n = new THREE.Vector3().crossVectors(dS, dR).normalize();
  const pos: number[] = [], colr: THREE.Color[] = [], idx: number[] = [];
  const cream = col('#FFF8EC');
  for (const face of [1, -1]) {
    const base = pos.length / 3;
    for (let c = 0; c <= cols; c++) {
      const s = c / cols, onRay = c % 2 === 0;
      const reach = 1 - (f.scallop ?? 0) * (onRay ? 0 : 1);
      const r0 = R(s), t0 = T(s);
      for (let k = 0; k <= rows; k++) {
        const q = k / rows, r = q * reach;
        const p = r0.clone().lerp(t0, r);
        const th = thick * Math.pow(1 - q, 0.75) * Math.pow(Math.sin(Math.PI * Math.min(0.999, Math.max(0.001, s))), 0.3);
        p.addScaledVector(n, face * th + (f.curl ?? 0) * r * r);
        pos.push(p.x, p.y, p.z);
        const cc = f.paint(q, s).clone();
        if (onRay && k > 0) cc.lerp(cream, 0.16);
        colr.push(cc);
      }
    }
    for (let c = 0; c < cols; c++) for (let k = 0; k < rows; k++) {
      const a = base + c * (rows + 1) + k, b = a + rows + 1, d = a + 1, e = b + 1;
      if (face === 1) idx.push(a, b, d, b, e, d); else idx.push(a, d, b, b, d, e);
    }
  }
  addPainted(g, pos, idx, colr, f.glow);
}

/** Root → edge colour ramp for fins. */
export function ramp(root: ColorLike, edge: ColorLike, pow = 1): (r: number) => THREE.Color {
  const a = col(root), b = col(edge);
  return r => a.clone().lerp(b, Math.pow(r, pow));
}

export interface TailSpec {
  /** How long the lobes are and how far they spread up and down. */
  len: number;
  spread: number;
  /** > 0 a fork (0.6 = deep), < 0 a rounded fan. */
  notch?: number;
  /** The lower lobe compared with the upper one (1 = equal). */
  lower?: number;
  paint: (r: number, s: number) => THREE.Color;
  rays?: number;
  scallop?: number;
  curl?: number;
  thick?: number;
  /** Extra sideways turn of the fin (radians), on top of the body's own swish. */
  turn?: number;
  /** Where on the body it starts (default 0.985). */
  t?: number;
  glow?: number;
}

/** The tail fin, grown from the tail base along the spine's direction there. */
export function tail(g: Geo, b: Body, o: TailSpec): void {
  const t = o.t ?? 0.985;
  const m = b.mid(t), d = b.dir(1);
  const ang = Math.atan2(d[2], d[0]) + (o.turn ?? 0);
  const fx = Math.cos(ang), fz = Math.sin(ang);
  const h = b.H(t) * 0.9, notch = o.notch ?? 0.4, lower = o.lower ?? 1;
  const P = (x: number, y: number): V3 => [m[0] + fx * x, m[1] + y, m[2] + fz * x];
  const back = o.len * (1 - notch);
  fin(g, {
    root: [P(-0.004, h), P(-0.004, -h)],
    tip: [P(o.len, o.spread), P((o.len + back) / 2, o.spread * 0.42), P(back, 0), P((o.len * lower + back) / 2, -o.spread * 0.42 * lower), P(o.len * lower, -o.spread * lower)],
    paint: o.paint, rays: o.rays ?? 6, rows: 6, scallop: o.scallop, curl: o.curl, thick: o.thick ?? 0.007, glow: o.glow,
  });
}

export interface RidgeFinSpec {
  /** From t0 to t1 along the back (or the belly). */
  t0: number;
  t1: number;
  /** Tallest point of the fin. */
  height: number;
  /** Relative height along the fin, front to back (resampled smoothly). */
  rise?: number[];
  /** The edge leans back by this much per unit of height. */
  lean?: number;
  paint: (r: number, s: number) => THREE.Color;
  rays?: number;
  scallop?: number;
  thick?: number;
  glow?: number;
}

function ridge(g: Geo, b: Body, o: RidgeFinSpec, up: 1 | -1): void {
  const rise = o.rise ?? [0.35, 1, 0.8, 0.45], lean = o.lean ?? 0.5;
  const prof = curve(rise.map((v, i) => [i / (rise.length - 1), v] as [number, number]));
  const root: V3[] = [], tip: V3[] = [];
  const n = 6;
  for (let i = 0; i <= n; i++) {
    const s = i / n, t = o.t0 + (o.t1 - o.t0) * s;
    const p = b.skin(t, up, 1);
    const sink = b.H(t) * 0.12 * up;
    const hgt = o.height * Math.max(0.02, prof(s));
    root.push([p[0], p[1] - sink, p[2]]);
    tip.push([p[0] + hgt * lean, p[1] - sink + up * hgt, p[2]]);
  }
  // keep the sheets' winding the same above and below the body
  if (up < 0) { root.reverse(); tip.reverse(); }
  fin(g, { root, tip, paint: up < 0 ? (r, s) => o.paint(r, 1 - s) : o.paint, rays: o.rays ?? 6, rows: 5, scallop: o.scallop, thick: o.thick ?? 0.006, glow: o.glow });
}

/** A fin along the back. */
export const dorsal = (g: Geo, b: Body, o: RidgeFinSpec): void => ridge(g, b, o, 1);
/** A fin along the belly. */
export const anal = (g: Geo, b: Body, o: RidgeFinSpec): void => ridge(g, b, o, -1);

export interface SideFinSpec {
  /** Where it joins the flank. */
  t: number;
  v: number;
  len: number;
  wid: number;
  /** Which way it points: 0 = straight back, positive = downward (radians). */
  down?: number;
  /** How far it opens away from the body (0 = flat against the flank, 1 = straight out). */
  flare?: number;
  paint: (r: number, s: number) => THREE.Color;
  rays?: number;
  thick?: number;
  scallop?: number;
  glow?: number;
}

/** A pair of side fins (pectoral or pelvic), one on each flank. */
export function sideFins(g: Geo, b: Body, o: SideFinSpec): void {
  const down = o.down ?? 0.5, flare = o.flare ?? 0.35;
  for (const s of [1, -1]) {
    const p = b.skin(o.t, o.v, s);
    const d: V3 = [Math.cos(down) * Math.cos(flare * 1.2), -Math.sin(down) * Math.cos(flare * 1.2), s * Math.sin(flare * 1.2)];
    // across the fin: mostly up-down, perpendicular to its direction
    const ax: V3 = [Math.sin(down), Math.cos(down), 0];
    const r0 = add(p, ax, o.wid * 0.22), r1 = add(p, ax, -o.wid * 0.22);
    const mid = add(p, d, o.len);
    const t0 = add(add(p, d, o.len * 0.82), ax, o.wid * 0.5), t1 = add(add(p, d, o.len * 0.7), ax, -o.wid * 0.5);
    const root = s === 1 ? [r0, r1] : [r1, r0];
    const tip = s === 1 ? [t0, mid, t1] : [t1, mid, t0];
    fin(g, { root, tip, paint: o.paint, rays: o.rays ?? 4, rows: 4, thick: o.thick ?? 0.005, scallop: o.scallop, glow: o.glow });
  }
}

export interface FaceSpec {
  /** Eye: where on the flank, and its size. */
  t: number;
  v: number;
  r: number;
  /** Colour of the ring around the pupil (default: a white eye). */
  ring?: ColorLike;
  /** Smile: how far back it reaches (0 = no mouth) and its colour. */
  smile?: number;
  mouth?: ColorLike;
  /** Cheek blush colour (omit for none). */
  blush?: ColorLike;
}

/** Eyes on both flanks, a little smile and blush. */
export function face(g: Geo, b: Body, o: FaceSpec): void {
  for (const s of [1, -1]) {
    const p = b.skin(o.t, o.v, s), n = b.out(o.t, o.v, s);
    const q = qFrom([0, 0, 1], n);
    const c = add(p, n, o.r * 0.12);
    g.ball(o.r, { at: c, q, s: [1, 1, 0.5], c: o.ring ?? WHITE }, 12);
    const pc = add(add(c, n, o.r * 0.34), [-o.r * 0.14, 0, 0]);
    g.ball(o.r * 0.62, { at: pc, q, s: [1, 1.06, 0.5], c: INK }, 10);
    bead(g, { at: add(add(pc, n, o.r * 0.24), [-o.r * 0.16, o.r * 0.26, 0]), s: o.r * 0.21, c: WHITE }, 6, 4);
    bead(g, { at: add(add(pc, n, o.r * 0.24), [o.r * 0.2, -o.r * 0.2, 0]), s: o.r * 0.1, c: WHITE }, 5, 3);
    if (o.blush) {
      const bt = o.t + (o.r * 1.1) / b.len, bv = o.v - 0.42;
      spot(g, b.skin(bt, bv, s), b.out(bt, bv, s), o.r * 0.72, o.blush, 0.22, 8);
    }
    const reach = o.smile ?? 0.1;
    if (reach > 0) {
      const lift = (t: number, v: number): V3 => add(b.skin(t, v, s), b.out(t, v, s), 0.0012);
      g.tube([lift(0.012, -0.34), lift(reach * 0.55, -0.4), lift(reach, -0.2)], 0.0036, { c: o.mouth ?? mix(INK, '#B04A78', 0.35) }, 8, 5);
    }
  }
}

/** Sunglasses, for a fish that found a pair: a lens over each eye, a bridge over the nose and arms along the flanks. */
export function shades(g: Geo, b: Body, o: { t: number; v: number; r: number; c?: ColorLike }): void {
  const c = o.c ?? '#4FC4D2', inner: V3[] = [];
  for (const s of [1, -1]) {
    const p = b.skin(o.t, o.v, s), n = b.out(o.t, o.v, s), q = qFrom([0, 0, 1], n);
    const at = add(p, n, o.r * 0.62);
    g.ball(1, { at, q, s: [o.r * 1.75, o.r * 1.5, o.r * 0.3], c }, 20);
    g.ball(1, { at: add(at, n, o.r * 0.12), q, s: [o.r * 1.42, o.r * 1.18, o.r * 0.28], c: { y: ['#2F7F9E', '#1F4E78'] } }, 18);
    g.ball(1, { at: add(add(at, n, o.r * 0.36), [-o.r * 0.45, o.r * 0.42, 0]), q, s: [o.r * 0.42, o.r * 0.13, o.r * 0.06], c: '#E6FAFF' }, 8);
    inner.push(add(at, [-o.r * 1.5, o.r * 0.35, 0]));
    const back = b.skin(o.t + 0.2, o.v + 0.12, s), bn = b.out(o.t + 0.2, o.v + 0.12, s);
    g.taper([add(at, [o.r * 1.6, o.r * 0.25, 0]), add(add(back, bn, o.r * 0.3), [-o.r * 0.6, 0, 0]), add(back, bn, o.r * 0.1)], () => o.r * 0.17, { c }, 8, 6);
  }
  const nose = add([(inner[0]![0] + inner[1]![0]) / 2, (inner[0]![1] + inner[1]![1]) / 2, 0], [-o.r * 0.5, o.r * 0.2, 0]);
  g.taper([inner[0]!, nose, inner[1]!], () => o.r * 0.2, { c }, 10, 7);
}

/** Round dots painted on the skin (both flanks): [t, v] each. */
export function dots(g: Geo, b: Body, at: [number, number][], r: number, c: ColorLike, sides: number[] = [1, -1]): void {
  for (const s of sides) for (const [t, v] of at) spot(g, b.skin(t, v, s), b.out(t, v, s), r, c, 0.2, 7);
}

/** A soft white gloss streak high on each flank. */
export function gloss(g: Geo, b: Body, t: number, v: number, len: number, wid: number): void {
  for (const s of [1, -1]) {
    const p = b.skin(t, v, s), n = b.out(t, v, s);
    g.add(new THREE.SphereGeometry(1, 8, 5), { at: add(p, n, -wid * 0.1), q: qFrom([0, 0, 1], n), s: [len, wid, wid * 0.22], c: WHITE });
  }
}
