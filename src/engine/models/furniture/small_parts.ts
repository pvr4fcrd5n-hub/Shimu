/**
 * Private helpers of the small furniture batch (wall pieces, toys and little things).
 * Wall pieces: back on the plane z = 0, y = 0 at the vertical centre of the piece.
 */
import * as THREE from 'three';
import { Geo, heartShape, roundRect, type Paint, type Part, type V3 } from '../../kit/geo';
import { col, lighten, shade, type ColorLike } from '../../kit/palette';
import { INK, bead } from '../props/common';

export const BLUSH = '#FF8FA8';
export const PAPER = '#FFF6E4';
export const usable = (cells: number): number => cells * 0.5 - 0.06;

/** Cheap extruded outline facing +z, centred in depth, one bevel step (the outline grows by `bevel`). */
export function ext(g: Geo, shape: THREE.Shape, depth: number, o: Part, bevel = 0.012, curve = 3): void {
  const b = Math.min(bevel, depth / 2 - 0.001);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.001, depth - b * 2), bevelEnabled: b > 0.001, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: curve, steps: 1,
  });
  geo.translate(0, 0, -(depth - b * 2) / 2);
  g.add(geo, o);
}

/** Plump five-point star made of straight edges, facing +z. */
export function star5(g: Geo, r: number, depth: number, o: Part, inner = 0.55): void {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 === 0 ? r : r * inner, a = Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(new THREE.Vector2(Math.cos(a) * rr, Math.sin(a) * rr));
  }
  ext(g, new THREE.Shape(pts), depth, o, Math.min(depth * 0.4, r * 0.15), 1);
}

/** Chubby heart facing +z. */
export function heart5(g: Geo, size: number, depth: number, o: Part): void {
  ext(g, heartShape(size), depth, o, Math.min(depth * 0.4, size * 0.1), 3);
}

/** Rounded rectangle plate facing +z, from z0 to z0 + depth, the final size (bevel included) is w x h. */
export function plate(g: Geo, w: number, h: number, r: number, z0: number, depth: number, o: Part, bevel = 0.008): void {
  ext(g, roundRect(w - bevel * 2, h - bevel * 2, Math.max(0.004, r - bevel)), depth, { ...o, at: addz(o.at, z0 + depth / 2) }, bevel, 3);
}

export function addz(at: V3 | undefined, z: number): V3 {
  return at ? [at[0], at[1], at[2] + z] : [0, 0, z];
}

/**
 * Chunky rounded picture frame on the wall: back at z = 0, a plate behind the picture (`bg`) and a
 * thick border. Returns the z of the picture surface and the inner size.
 */
export function wallFrame(g: Geo, w: number, h: number, border: number, frame: ColorLike, bg: ColorLike, corner = 0.07, depth = 0.06): { z: number; iw: number; ih: number } {
  const bv = 0.012;
  const iw = w - border * 2, ih = h - border * 2;
  const shape = roundRect(w - bv * 2, h - bv * 2, Math.max(0.01, corner - bv));
  shape.holes.push(new THREE.Path(roundRect(iw + bv * 2, ih + bv * 2, Math.max(0.01, corner - border * 0.6)).getPoints(2)));
  ext(g, shape, depth, { at: [0, 0, depth / 2], c: { y: [shade(frame, 0.2), lighten(frame, 0.1)] } }, bv, 2);
  const pz = 0.034;
  cbox(g, iw + 0.03, ih + 0.03, pz, { at: [0, 0, pz / 2], c: { y: [shade(bg, 0.14), lighten(bg, 0.12)] } }, 0.008);
  return { z: pz, iw, ih };
}

/** Two sleepy closed eyes (flat dashes), a small smile and blush on a surface facing +z. */
export function sleepyFace(g: Geo, at: V3, s: number): void {
  for (const x of [-1, 1]) {
    bead(g, { at: [at[0] + x * s * 0.42, at[1] + s * 0.12, at[2]], rot: [0, 0, x * -0.15], s: [s * 0.2, s * 0.045, s * 0.05], c: INK }, 5, 3);
    bead(g, { at: [at[0] + x * s * 0.8, at[1] - s * 0.14, at[2] - s * 0.02], s: [s * 0.18, s * 0.1, s * 0.05], c: BLUSH }, 5, 3);
  }
  bead(g, { at: [at[0], at[1] - s * 0.1, at[2]], s: [s * 0.1, s * 0.035, s * 0.05], c: INK }, 5, 3);
}

/** Happy open eyes, a smile and blush. */
export function happyFace(g: Geo, at: V3, s: number, cheek: ColorLike = BLUSH): void {
  for (const x of [-1, 1]) {
    bead(g, { at: [at[0] + x * s * 0.4, at[1] + s * 0.14, at[2]], s: [s * 0.1, s * 0.14, s * 0.07], c: INK }, 5, 3);
    bead(g, { at: [at[0] + x * s * 0.8, at[1] - s * 0.14, at[2] - s * 0.02], s: [s * 0.18, s * 0.1, s * 0.05], c: cheek }, 5, 3);
  }
  g.hoop(s * 0.17, s * 0.05, { at: [at[0], at[1] - s * 0.04, at[2]], rot: [0, 0, Math.PI], c: INK }, 5, 3, Math.PI);
}

/** Position on a gentle sag between two pins: x in [-L, L], ends at y0, lowest point at y0 - sag. */
export function sagY(x: number, L: number, y0: number, sag: number): number {
  const t = x / L;
  return y0 - sag * (1 - t * t);
}

/** Slope dy/dx of the sag curve. */
export function sagSlope(x: number, L: number, sag: number): number {
  return (2 * sag * x) / (L * L);
}

function circleOf(r: number): THREE.Shape {
  const sh = new THREE.Shape();
  sh.absarc(0, 0, r, 0, Math.PI * 2, false);
  return sh;
}
export function ellipseShape(rx: number, ry: number): THREE.Shape {
  const sh = new THREE.Shape();
  sh.absellipse(0, 0, rx, ry, 0, Math.PI * 2, false, 0);
  return sh;
}
/** Flat round disc facing +z: a short cylinder turned to face front (the gradient runs along world y). */
export function disk(g: Geo, r: number, depth: number, o: Part, _bevel = 0, seg = 10): void {
  const paint = o.c;
  let c: Paint = paint;
  if (typeof paint === 'object' && 'y' in paint) {
    const c0 = col(paint.y[0]), c1 = col(paint.y[1]);
    c = { fn: (p) => c0.clone().lerp(c1, Math.min(1, Math.max(0, (-p.z + r) / (2 * r)))) };
  }
  g.cyl(r, r, depth, { ...o, rot: [Math.PI / 2, 0, 0], c }, Math.min(seg, 12));
}

/** A round hill: half an ellipse standing on y = 0 (flat bottom), centred on x = 0. */
export function hillShape(rx: number, ry: number, n = 10): THREE.Shape {
  const sh = new THREE.Shape();
  sh.moveTo(-rx, 0);
  for (let i = 1; i < n; i++) { const a = Math.PI - (i / n) * Math.PI; sh.lineTo(Math.cos(a) * rx, Math.sin(a) * ry); }
  sh.lineTo(rx, 0);
  sh.closePath();
  return sh;
}

/** Chamfered box (44 triangles, smooth-shaded: reads like a rounded box). Same signature as lbox. */
export function cbox(g: Geo, w: number, h: number, d: number, o: Part, r = Math.min(w, h, d) * 0.3): void {
  r = Math.min(r, Math.min(w, h, d) / 2 - 0.0005);
  const hw = w / 2, hh = h / 2, hd = d / 2;
  const pos: number[] = [];
  const S = [-1, 1];
  const vi = new Map<string, number>();
  const V = (axis: number, sx: number, sy: number, sz: number): number => {
    const k = `${axis}${sx}${sy}${sz}`;
    let i = vi.get(k);
    if (i === undefined) {
      i = pos.length / 3;
      vi.set(k, i);
      if (axis === 0) pos.push(sx * hw, sy * (hh - r), sz * (hd - r));
      else if (axis === 1) pos.push(sx * (hw - r), sy * hh, sz * (hd - r));
      else pos.push(sx * (hw - r), sy * (hh - r), sz * hd);
    }
    return i;
  };
  const idx: number[] = [];
  const quad = (a: number, b: number, c: number, d2: number): void => { idx.push(a, b, c, a, c, d2); };
  const tri = (a: number, b: number, c: number): void => { idx.push(a, b, c); };
  // outward-facing check done at the end per triangle (centroid direction)
  for (const sx of S) for (const sy of S) {
    for (const sz of S) {
      V(0, sx, sy, sz); V(1, sx, sy, sz); V(2, sx, sy, sz);
      tri(V(0, sx, sy, sz), V(1, sx, sy, sz), V(2, sx, sy, sz));
    }
  }
  for (const sa of S) {
    {
      const sb = 1;
      quad(V(0, sa, sb, -1), V(0, sa, sb, 1), V(0, sa, -sb, 1), V(0, sa, -sb, -1));
      quad(V(1, sb, sa, -1), V(1, sb, sa, 1), V(1, -sb, sa, 1), V(1, -sb, sa, -1));
      quad(V(2, sb, -1, sa), V(2, sb, 1, sa), V(2, -sb, 1, sa), V(2, -sb, -1, sa));
    }
  }
  // edges (12): between faces of two axes along the third
  for (const sx of S) for (const sy of S) quad(V(0, sx, sy, -1), V(0, sx, sy, 1), V(1, sx, sy, 1), V(1, sx, sy, -1));
  for (const sx of S) for (const sz of S) quad(V(0, sx, -1, sz), V(0, sx, 1, sz), V(2, sx, 1, sz), V(2, sx, -1, sz));
  for (const sy of S) for (const sz of S) quad(V(1, -1, sy, sz), V(1, 1, sy, sz), V(2, 1, sy, sz), V(2, -1, sy, sz));
  // fix winding so every triangle faces outward
  const out: number[] = [];
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], b = idx[i + 1], c = idx[i + 2];
    const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2];
    const bx = pos[b * 3], by = pos[b * 3 + 1], bz = pos[b * 3 + 2];
    const cx = pos[c * 3], cy = pos[c * 3 + 1], cz = pos[c * 3 + 2];
    const nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay), ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    const dot = nx * (ax + bx + cx) + ny * (ay + by + cy) + nz * (az + bz + cz);
    if (dot >= 0) out.push(a, b, c); else out.push(a, c, b);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(out);
  geo.computeVertexNormals();
  g.add(geo, o);
}

/** Cheap sphere / ellipsoid with a radius (like Geo.ball, far fewer triangles). */
export function ball(g: Geo, r: number, o: Part, w = 7, h = 5): void {
  const s = o.s ?? 1;
  const sv: V3 = typeof s === 'number' ? [s, s, s] : s;
  bead(g, { ...o, s: [r * sv[0], r * sv[1], r * sv[2]] }, w, h);
}

/** Flat round disc facing +z with a small bevel: a lathe turned to face front. Gradient bottom → top (world y). */
export function fdisk(g: Geo, r: number, depth: number, o: Part & { c0?: ColorLike; c1?: ColorLike }, seg = 12): void {
  const b = Math.min(0.012, depth * 0.4, r * 0.2), hd = depth / 2;
  const c0 = col(o.c0 ?? '#FFFFFF'), c1 = col(o.c1 ?? '#FFFFFF');
  const { c0: _a, c1: _b, ...rest } = o;
  void _a; void _b;
  g.lathe([[r, -hd + 0.001], [r, hd - b], [r - b, hd], [0, hd]], { ...rest, rot: [Math.PI / 2, 0, 0], c: { fn: (p) => c0.clone().lerp(c1, Math.min(1, Math.max(0, (-p.z + r) / (2 * r)))) } }, seg);
}
