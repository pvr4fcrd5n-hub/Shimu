/**
 * Private helpers of the cozy furniture batch (lamps, plants, rugs, fiesta pieces).
 * Rugs are drawn in "map" coordinates (x, u): u = screen-up = -z, so a shape drawn upright on the
 * page lies on the floor with its top toward the back wall and its tip toward the viewer (+z).
 */
import * as THREE from 'three';
import { Geo, type Paint, type V3 } from '../../kit/geo';
import { lighten, shade, type ColorLike } from '../../kit/palette';
import { INK, TAU, bead } from '../props/common';

export type P2 = [number, number];

// ───────────────────────────── flat shapes (rugs) ─────────────────────────────

/** Flat prism from y0 up to `top`: outline in (x, u) map coordinates, optional holes. Bottom faces are dropped. */
export function flat(g: Geo, pts0: P2[], y0: number, top: number, c: Paint, holes: P2[][] = []): void {
  const pts = clean(pts0);
  const shape = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(p => new THREE.Vector2(p[0], p[1]))));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: top - y0, bevelEnabled: false, curveSegments: 1, steps: 1 });
  geo.rotateX(-Math.PI / 2);
  const N = geo.getAttribute('normal') as THREE.BufferAttribute;
  const keep: number[] = [];
  for (let t = 0; t < N.count; t += 3) if (N.getY(t) > -0.9) keep.push(t, t + 1, t + 2);
  geo.setIndex(keep);
  g.add(geo, { at: [0, y0, 0], c });
}

/** Drop repeated points (and a closing point equal to the first). */
export function clean(pts: P2[]): P2[] {
  const out: P2[] = [];
  for (const p of pts) { const q = out[out.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4) out.push(p); }
  while (out.length > 1 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) <= 1e-4) out.pop();
  return out;
}

export function circ(cx: number, cu: number, r: number, n = 20, sx = 1, sy = 1): P2[] {
  const out: P2[] = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; out.push([cx + Math.cos(a) * r * sx, cu + Math.sin(a) * r * sy]); }
  return out;
}

export function rrect(w: number, h: number, r: number, cx = 0, cu = 0, seg = 4): P2[] {
  const pts: P2[] = [];
  const x = w / 2 - r, y = h / 2 - r;
  const corners: [number, number, number][] = [[x, y, 0], [-x, y, 0.5], [-x, -y, 1], [x, -y, 1.5]];
  for (const [px, py, q] of corners) {
    for (let i = 0; i <= seg; i++) { const a = (q + i / seg * 0.5) * Math.PI; pts.push([cx + px + Math.cos(a) * r, cu + py + Math.sin(a) * r]); }
  }
  return pts;
}

function area(pts: P2[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return a / 2;
}

/** Move every vertex of a closed outline inward by d (along the local normal). */
export function inset(pts0: P2[], d: number): P2[] {
  const pts = clean(pts0);
  const n = pts.length, sgn = area(pts) > 0 ? 1 : -1;
  return pts.map((p, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    let tx = b[0] - a[0], ty = b[1] - a[1];
    const l = Math.hypot(tx, ty) || 1;
    tx /= l; ty /= l;
    return [p[0] - ty * sgn * d, p[1] + tx * sgn * d] as P2;
  });
}

/** Outline of the union of discs [cx, cu, r] (all sharing a common interior), shrunk by `k`. */
export function unionOutline(discs: [number, number, number][], k = 0, per = 28): P2[] {
  const out: { p: P2; a: number }[] = [];
  let mx = 0, mu = 0;
  for (const d of discs) { mx += d[0]; mu += d[1]; }
  mx /= discs.length; mu /= discs.length;
  discs.forEach((d, i) => {
    const r = d[2] - k;
    for (let j = 0; j < per; j++) {
      const a = (j / per) * TAU + 0.013 * i;
      const x = d[0] + Math.cos(a) * r, u = d[1] + Math.sin(a) * r;
      let inside = false;
      for (let q = 0; q < discs.length && !inside; q++) {
        if (q === i) continue;
        if (Math.hypot(x - discs[q][0], u - discs[q][1]) < discs[q][2] - k - 0.002) inside = true;
      }
      if (!inside) out.push({ p: [x, u], a: Math.atan2(u - mu, x - mx) });
    }
  });
  out.sort((p, q) => p.a - q.a);
  return out.map(o => o.p);
}

/** Closed outline of a ribbon of half width hw along an open path (round ends). */
export function ribbon(path: P2[], hw: number, cap = 2): P2[] {
  const n = path.length;
  const L: P2[] = [], R: P2[] = [];
  const dirAt = (i: number): P2 => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  for (let i = 0; i < n; i++) {
    const t = dirAt(i), p = path[i];
    L.push([p[0] - t[1] * hw, p[1] + t[0] * hw]);
    R.push([p[0] + t[1] * hw, p[1] - t[0] * hw]);
  }
  const out: P2[] = [...L];
  const tEnd = dirAt(n - 1), pe = path[n - 1];
  for (let k = 1; k <= cap; k++) { const a = Math.atan2(tEnd[1], tEnd[0]) + Math.PI / 2 - (k / (cap + 1)) * Math.PI; out.push([pe[0] + Math.cos(a) * hw, pe[1] + Math.sin(a) * hw]); }
  out.push(...R.reverse());
  const tSt = dirAt(0), ps = path[0];
  for (let k = 1; k <= cap; k++) { const a = Math.atan2(tSt[1], tSt[0]) - Math.PI / 2 - (k / (cap + 1)) * Math.PI; out.push([ps[0] + Math.cos(a) * hw, ps[1] + Math.sin(a) * hw]); }
  return out;
}

/** Points along an arc of a circle (map coordinates). */
export function arcPath(cx: number, cu: number, r: number, a0: number, a1: number, n = 8): P2[] {
  const out: P2[] = [];
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * (i / n); out.push([cx + Math.cos(a) * r, cu + Math.sin(a) * r]); }
  return out;
}

/** A flat ring (annulus) between radii r0 and r1. */
export function flatRing(g: Geo, cx: number, cu: number, r0: number, r1: number, y0: number, top: number, c: Paint, n = 24): void {
  flat(g, circ(cx, cu, r1, n), y0, top, c, [circ(cx, cu, r0, n)]);
}

// ───────────────────────────── plants and pots ─────────────────────────────

export const SOIL = '#8E6B6E';

/** Plump flower pot standing on y = at.y; returns the y of the soil. */
export function pot(g: Geo, at: V3, r: number, h: number, c: ColorLike, seg = 10): number {
  g.lathe([[0, 0.002], [r * 0.7, 0], [r * 0.82, h * 0.05], [r * 0.96, h * 0.7], [r * 1.12, h * 0.76], [r * 1.14, h * 0.93], [r * 1.02, h], [r * 0.86, h * 0.93]],
    { at, c: { y: [shade(c, 0.22), lighten(c, 0.1)] } }, seg);
  g.disc(r * 0.9, { at: [at[0], at[1] + h * 0.9, at[2]], c: SOIL }, seg);
  return at[1] + h * 0.9;
}

/** Soft cartoon face: two dot eyes, a smile and blush, centred at `at` on a surface facing +z. */
export function smile(g: Geo, at: V3, s: number, cheek = '#FF8FA8', sleepy = false): void {
  for (const x of [-1, 1]) {
    if (sleepy) g.hoop(s * 0.2, s * 0.05, { at: [at[0] + x * s * 0.42, at[1] + s * 0.12, at[2]], rot: [0, 0, Math.PI], c: INK }, 6, 4, Math.PI);
    else bead(g, { at: [at[0] + x * s * 0.42, at[1] + s * 0.12, at[2]], s: [s * 0.1, s * 0.13, s * 0.06], c: INK }, 5, 3);
    bead(g, { at: [at[0] + x * s * 0.78, at[1] - s * 0.14, at[2] - s * 0.02], s: [s * 0.17, s * 0.1, s * 0.05], c: cheek }, 5, 3);
  }
  g.hoop(s * 0.17, s * 0.045, { at: [at[0], at[1] - s * 0.04, at[2]], rot: [0, 0, Math.PI], c: INK }, 6, 4, Math.PI);
}

/**
 * A leaf as a flattened tube: grows from `base` outward at angle `yaw` (0 = +z), reaching `len` out and
 * `rise` up with a gentle arch. Steep leaves should pass `steep` so the flat side faces outward.
 */
export function leaf(g: Geo, base: V3, yaw: number, len: number, rise: number, w: number, c: ColorLike, o: { droop?: number; thick?: number; sway?: number; steep?: boolean; seg?: number } = {}): void {
  const sx = Math.sin(yaw), sz = Math.cos(yaw), droop = o.droop ?? 0.18;
  const P = (r: number, y: number): V3 => [base[0] + sx * r, base[1] + y, base[2] + sz * r];
  const path = [P(0, 0), P(len * 0.3, rise * 0.55), P(len * 0.72, rise * (0.95 - droop)), P(len, rise * (0.78 - droop * 2.2))];
  g.blade(path, t => w * Math.pow(Math.sin(Math.PI * Math.min(0.97, t * 0.92 + 0.06)), 0.55), o.thick ?? 0.018,
    { c: { y: [shade(c, 0.3), lighten(c, 0.03)] }, sway: o.sway ?? 0 }, o.seg ?? 4, o.steep ? [sx, 0, sz] : [0, 1, 0]);
}
