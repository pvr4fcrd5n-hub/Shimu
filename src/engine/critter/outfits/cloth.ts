/** More sewing tools: free sheets of cloth, big skirts, paper flowers, bows and round stitched things. */
import * as THREE from 'three';
import { Geo, sg, type Part, type V3 } from '../../kit/geo';
import { lighten, shade, type ColorLike } from '../../kit/palette';
import { TORSO_Z } from '../rig';
import { flowerGeo, rAtY } from './fit';

export type Grad = { y: [ColorLike, ColorLike] };
/** The usual shading of a piece: a little darker below, a little lighter above. */
export const soft = (c: ColorLike, lo = 0.14, hi = 0.06): Grad => ({ y: [shade(c, lo), lighten(c, hi)] });
export const Q = (x: number, y: number, z: number, order: THREE.EulerOrder = 'YXZ'): THREE.Quaternion => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, order));

/** 0 … 1 in `n` steps, with a doubled step at every cut, so a paint can change its colour there with a clean edge. */
export function cuts(n: number, at: number[] = []): number[] {
  const out: number[] = [];
  for (let i = 0; i <= n; i++) out.push(i / n);
  for (const c of at) if (c > 0 && c < 1) out.push(c - 0.0004, c + 0.0004);
  return out.sort((a, b) => a - b);
}

/**
 * A sheet of cloth: `at(u, v)` gives its points (u across, v from the hem up, the outside where u × v looks),
 * `paint(u, v)` its colour, `lining` the colour of the other side (none = one-sided).
 */
export function cloth(g: Geo, us: number[], vs: number[], at: (u: number, v: number) => V3, paint: (u: number, v: number) => THREE.Color, o: { lining?: ColorLike; fuzz?: number; sway?: number | [number, number]; thick?: number; glow?: number } = {}): void {
  const nu = us.length, pos: number[] = [], idx: number[] = [], uv: [number, number][] = [];
  for (const v of vs) for (const u of us) { pos.push(...at(u, v)); uv.push([u, v]); }
  for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < nu - 1; i++) { const q = j * nu + i; idx.push(q, q + 1, q + nu + 1, q, q + nu + 1, q + nu); }
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.setIndex(idx); b.computeVertexNormals();
  // a closed sheet (a skirt) has the same light on both sides of its seam
  const N = b.getAttribute('normal') as THREE.BufferAttribute, a = new THREE.Vector3(), c = new THREE.Vector3();
  for (let j = 0; j < vs.length; j++) {
    const p = j * nu, q = p + nu - 1;
    if (Math.hypot(pos[p * 3] - pos[q * 3], pos[p * 3 + 1] - pos[q * 3 + 1], pos[p * 3 + 2] - pos[q * 3 + 2]) > 1e-4) continue;
    a.fromBufferAttribute(N, p).add(c.fromBufferAttribute(N, q)).normalize(); N.setXYZ(p, a.x, a.y, a.z); N.setXYZ(q, a.x, a.y, a.z);
  }
  if (o.lining !== undefined) {
    const l = b.clone(), P = l.getAttribute('position') as THREE.BufferAttribute, M = l.getAttribute('normal') as THREE.BufferAttribute, t = o.thick ?? 0.005, I = l.index!;
    for (let i = 0; i < P.count; i++) { a.fromBufferAttribute(M, i); P.setXYZ(i, P.getX(i) - a.x * t, P.getY(i) - a.y * t, P.getZ(i) - a.z * t); M.setXYZ(i, -a.x, -a.y, -a.z); }
    for (let i = 0; i < I.count; i += 3) { const k = I.getX(i + 1); I.setX(i + 1, I.getX(i + 2)); I.setX(i + 2, k); }
    g.add(l, { c: o.lining, sway: o.sway });
  }
  let i = 0;
  // (the sway of a [hem, top] pair follows v, not the height)
  const sw = o.sway;
  const from = g.vertexCount;
  g.add(b, { c: { fn: () => { const [u, v] = uv[i++]; return paint(u, v); } }, fuzz: o.fuzz, sway: typeof sw === 'number' ? sw : undefined, glow: o.glow });
  if (Array.isArray(sw)) for (let k = 0; k < uv.length; k++) g.fx[(from + k) * 2] = sw[0] + (sw[1] - sw[0]) * uv[k][1];
}

/** How a skirt falls: its outline, how many folds it has and how deep they are at the hem. */
export interface Skirt { line: [number, number][]; folds: number; deep: number; /** How round it is at the hem (depth / width). */ round?: number }

/** A point on a skirt: `phi` round it (0 = front), height y, `lift` off the cloth. */
export function onSkirt(s: Skirt, phi: number, y: number, lift = 0): V3 {
  const y0 = s.line[0][1], y1 = s.line[s.line.length - 1][1], t = Math.min(1, Math.max(0, (y1 - y) / (y1 - y0)));
  const r = rAtY(s.line, y) + lift + s.deep * t * t * Math.sin(phi * s.folds), z = TORSO_Z + ((s.round ?? 1) - TORSO_Z) * Math.min(1, t * 1.6);
  return [Math.sin(phi) * r, y, Math.cos(phi) * r * z];
}

/** A skirt with bands of colour that go right round it. `bands` = [from y, to y, colour]. */
export function skirt(g: Geo, s: Skirt, base: (v: number) => THREE.Color, bands: [number, number, ColorLike][], o: { lining: ColorLike; seg?: number; rows?: number }): void {
  const y0 = s.line[0][1], y1 = s.line[s.line.length - 1][1], n = sg(o.seg ?? 80, 48), out = new THREE.Color(), H = y1 - y0;
  const cols = bands.map(b => new THREE.Color(b[2] as THREE.ColorRepresentation));
  cloth(g, cuts(n), cuts(sg(o.rows ?? 12, 8), bands.flatMap(b => [(b[0] - y0) / H, (b[1] - y0) / H])), (u, v) => onSkirt(s, u * Math.PI * 2, y0 + H * v), (u, v) => {
    const y = y0 + H * v, k = bands.findIndex(b => y > b[0] && y < b[1]);
    out.copy(k >= 0 ? cols[k] : base(v));
    // the valleys of the folds are a little darker
    return out.multiplyScalar(1 - 0.13 * (1 - v) * (0.5 - 0.5 * Math.sin(u * Math.PI * 2 * s.folds)));
  }, { lining: o.lining });
}

/** A gathered frill round the body: from the line where it is sewn (r0, y0) to its loose edge (r1, y1), with `n` waves. */
export function frill(g: Geo, r0: number, y0: number, r1: number, y1: number, n: number, wave: number, c: (v: number) => THREE.Color, o: { round?: number; edge?: ColorLike; lining: ColorLike; at?: (phi: number) => [number, number]; seg?: number; sway?: number }): void {
  const z = o.round ?? 1, seg = sg(o.seg ?? n * 6, n * 4);
  const P = (phi: number, v: number): V3 => {
    // v: 0 = the loose edge, 1 = the seam
    const k = 1 - v, w = Math.sin(phi * n) * wave * k, [dr, dy] = o.at?.(phi) ?? [0, 0];
    const r = r0 + (r1 - r0) * k + dr + w * 0.6, y = y0 + (y1 - y0) * Math.pow(k, 1.25) + dy + w * 0.75;
    return [Math.sin(phi) * r, y, Math.cos(phi) * r * z];
  };
  cloth(g, cuts(seg), cuts(4), (u, v) => P(u * Math.PI * 2, v), (_u, v) => c(v), { lining: o.lining, sway: o.sway });
  if (o.edge !== undefined) { const e: V3[] = []; for (let i = 0; i < seg; i++) e.push(P((i / seg) * Math.PI * 2, 0)); g.tube(e, 0.0062, { c: o.edge, sway: o.sway }, seg, 5, true); }
}

/** A paper flower: rings of cupped petals, each smaller than the last, facing +z, radius about 1 (scale it). */
export function paperFlower(c: ColorLike, heart: ColorLike, layers = 3, petals = 7): Geo {
  const g = new Geo();
  for (let k = 0; k < layers; k++) {
    const s = 1 - k * 0.27;
    g.add(flowerGeo(petals, petals * 4, 3, 0.3 + k * 0.24, 0.24), { at: [0, 0, k * 0.17], rot: [0, 0, k * 0.5], s, c: { fn: p => lighten(c, 0.02 + k * 0.1).lerp(shade(c, 0.32), Math.max(0, 0.72 - Math.hypot(p.x, p.y)) * 0.9) } });
  }
  g.ball(1, { at: [0, 0, 0.5], s: [0.21, 0.21, 0.15], c: soft(heart) }, 10);
  return g;
}

/** A tiny flat flower to sew on a cloth, facing +z, radius 1 (scale it). */
export function sewnFlower(c: ColorLike, heart: ColorLike): Geo {
  const g = new Geo();
  g.add(flowerGeo(5, 20, 2, 0.12, 0.42), { c });
  g.ball(1, { at: [0, 0, 0.1], s: [0.27, 0.27, 0.2], c: heart }, 6);
  return g;
}

/** A soft bow facing +z, about 0.12 wide at size 1. */
export function bow(c: ColorLike, size = 1, tails = true, knot: ColorLike = shade(c, 0.14)): Geo {
  const b = new Geo();
  for (const s of [-1, 1]) {
    b.ball(1, { at: [s * 0.034, 0.005, 0], rot: [0, 0, s * 0.32], s: [0.035, 0.026, 0.017], c: soft(c, 0.12, 0.14) }, 12);
    b.ball(1, { at: [s * 0.036, 0.005, 0.012], rot: [0, 0, s * 0.32], s: [0.018, 0.009, 0.007], c: shade(c, 0.2) }, 8);
    if (tails) b.blade([[s * 0.006, -0.006, 0.002], [s * 0.022, -0.034, 0.005], [s * 0.03, -0.062, 0.002]], t => 0.0125 - t * 0.002, 0.005, { c: soft(c, 0.16, 0) }, 6, [0, 0, 1]);
  }
  b.ball(1, { s: [0.015, 0.018, 0.016], c: knot }, 10);
  const g = new Geo();
  g.merge(b, { s: size });
  return g;
}
