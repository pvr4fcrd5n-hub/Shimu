/**
 * Private helpers of the big furniture batch (beds, tables, seats, storage). Same toy look as the
 * props: plump, bevelled, lilac-tinted shadows. Footprints: a piece of `n` cells may use
 * `usable(n)` = n * 0.5 minus a margin of 0.03 on each side.
 */
import * as THREE from 'three';
import { Geo, heartShape, type Paint, type Part, type V3 } from '../../kit/geo';
import { col, lighten, mix, shade, type ColorLike } from '../../kit/palette';
import { bead, grad, lbox, pbox } from '../props/common';

export const usable = (cells: number): number => cells * 0.5 - 0.06;

/** Flat panel outline from y = 0 to h, width w: big radius `rt` on the top corners, `rb` at the bottom. */
export function panelShape(w: number, h: number, rt: number, rb = 0.03): THREE.Shape {
  const x = w / 2;
  rt = Math.min(rt, x, h / 2);
  const sh = new THREE.Shape();
  sh.moveTo(-x + rb, 0);
  sh.lineTo(x - rb, 0);
  sh.quadraticCurveTo(x, 0, x, rb);
  sh.lineTo(x, h - rt);
  sh.quadraticCurveTo(x, h, x - rt, h);
  sh.lineTo(-x + rt, h);
  sh.quadraticCurveTo(-x, h, -x, h - rt);
  sh.lineTo(-x, rb);
  sh.quadraticCurveTo(-x, 0, -x + rb, 0);
  return sh;
}

/** Cut a heart-shaped (or any) hole of `size` into a shape, centred at (dx, dy). */
export function heartHole(sh: THREE.Shape, size: number, dx: number, dy: number): THREE.Shape {
  const pts = heartShape(size).getPoints(5).map(p => new THREE.Vector2(p.x + dx, p.y + dy));
  pts.pop();
  sh.holes.push(new THREE.Path(pts));
  return sh;
}

/** A plump soft blob (ellipsoid) with half-extents r. */
export function puff(g: Geo, at: V3, r: V3, c: Paint, o: Partial<Part> = {}, w = 9, h = 6): void {
  bead(g, { at, s: r, c, ...o }, w, h);
}

/** Round knob / button: a ball with a small highlight. */
export function knob(g: Geo, at: V3, r: number, c: ColorLike): void {
  g.ball(r, { at, s: [1, 1, 0.8], c: { y: [shade(c, 0.12), lighten(c, 0.12)] } }, 7);
  bead(g, { at: [at[0] - r * 0.3, at[1] + r * 0.35, at[2] + r * 0.45], s: [r * 0.3, r * 0.2, r * 0.15], c: lighten(c, 0.6) }, 5, 3);
}

/** Chunky tapered leg standing on y = 0, centre (x, z). */
export function leg(g: Geo, x: number, z: number, h: number, r: number, c: ColorLike, seg = 8): void {
  g.cyl(r, r * 1.22, h, { at: [x, h / 2, z], c: grad(c, 0.18) }, seg);
}

/** Soft lighter highlight bead lying on a rounded top (for plump cushions). */
export function gloss(g: Geo, at: V3, r: V3, c: ColorLike): void {
  bead(g, { at, s: r, c: lighten(c, 0.28) }, 6, 3);
}

/** Paint with stripes across z (for woven cloth): alternating `a` and `b` bands of width `bw`. */
export function bandsZ(a: ColorLike, b: ColorLike, bw: number): Paint {
  return { fn: (p, _n, t) => (Math.floor(p.z / bw + 100) % 2 === 0 ? col(a) : col(b)).clone().lerp(col('#7B63B8'), (1 - t) * 0.12) };
}

/** Paint with `n` segments around y that alternate slightly (a sewn, lobed look). */
export function lobes(c: ColorLike, n: number, k = 0.1): Paint {
  return {
    fn: (p, _n, t) => {
      const odd = Math.floor(((Math.atan2(p.z, p.x) / (Math.PI * 2) + 1) * n * 2) % 2) === 0;
      return mix(shade(c, 0.2 * (1 - t) + (odd ? 0 : k)), lighten(c, 0.1 * t), 0.0);
    },
  };
}

export { pbox, lbox, bead };

/** A plump strip along a path (cross-section: an ellipse of half-width wAt(t), half-thickness thick), smooth normals. */
export function sausage(path: V3[], wAt: (t: number) => number, thick: number, radial = 12, along = 14): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(p[0], p[1], p[2])));
  const pos: number[] = [], idx: number[] = [];
  const c = new THREE.Vector3(), tan = new THREE.Vector3(), side = new THREE.Vector3(), nrm = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i <= along; i++) {
    const t = i / along;
    curve.getPointAt(t, c); curve.getTangentAt(t, tan);
    side.crossVectors(tan, up).normalize();
    nrm.crossVectors(side, tan).normalize();
    const w = Math.max(0.01, wAt(t)), th = thick * Math.min(1, 0.25 + w / 0.2);
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const cw = Math.cos(a) * w, sh = Math.sin(a) * th;
      pos.push(c.x + side.x * cw + nrm.x * sh, c.y + side.y * cw + nrm.y * sh, c.z + side.z * cw + nrm.z * sh);
    }
  }
  for (let i = 0; i < along; i++) for (let j = 0; j < radial; j++) {
    const a = i * radial + j, b = i * radial + ((j + 1) % radial), d = a + radial, e = b + radial;
    idx.push(a, d, b, b, d, e);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Cheap extruded outline facing +z (centred in depth, one bevel step, few curve segments). */
export function ext(g: Geo, shape: THREE.Shape, depth: number, o: Part, bevel = 0.015, curve = 3): void {
  const b = Math.min(bevel, depth / 2 - 0.001);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.001, depth - b * 2), bevelEnabled: b > 0.001, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: curve, steps: 1,
  });
  geo.translate(0, 0, -(depth - b * 2) / 2);
  g.add(geo, o);
}

/** Plump five-point star made of straight edges (about 120 triangles). */
export function star5(g: Geo, r: number, depth: number, o: Part): void {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 === 0 ? r : r * 0.55, a = Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(new THREE.Vector2(Math.cos(a) * rr, Math.sin(a) * rr));
  }
  ext(g, new THREE.Shape(pts), depth, o, Math.min(depth * 0.4, r * 0.15), 1);
}

/** Chubby heart facing +z, cheap curve resolution. */
export function heart5(g: Geo, size: number, depth: number, o: Part): void {
  ext(g, heartShape(size), depth, o, Math.min(depth * 0.4, size * 0.1), 3);
}
