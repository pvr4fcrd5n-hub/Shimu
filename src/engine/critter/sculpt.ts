/** Shapes only critters need: hollow ears, marks that melt into the fur, paws. */
import * as THREE from 'three';
import { Geo, profile, sg, type Part, type V3 } from '../kit/geo';
import { smoothstep } from '../kit/math';
import { col, mix, shade, type ColorLike } from '../kit/palette';

export const surface = (rows: V3[][], close: boolean): THREE.BufferGeometry => {
  const pos: number[] = [], idx: number[] = [], w = rows[0].length;
  for (const r of rows) for (const p of r) pos.push(p[0], p[1], p[2]);
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < w - (close ? 0 : 1); i++) {
    const a = j * w + i, b = j * w + ((i + 1) % w), c = a + w, d = b + w;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
};

export interface EarShape {
  /** The outline seen from the front, any number of points, closed. */
  line: [number, number][];
  /** The point the hollow gathers round. */ mid: [number, number];
  back: number; cup: number; rim: number;
}

/** An ear: round behind, a thick soft rim, hollow in front. Its base is at the origin and it stands along +y. */
export function ear(g: Geo, e: EarShape, fur: ColorLike | ((y: number) => THREE.Color), inner: ColorLike, o: { fuzz?: number; from?: number } = {}): void {
  const N = sg(34, 14), curve = new THREE.CatmullRomCurve3(e.line.map(p => new THREE.Vector3(p[0], p[1], 0)), true, 'centripetal').getSpacedPoints(N).slice(0, N);
  let turn = 0; for (let i = 0; i < N; i++) { const p = curve[i], q = curve[(i + 1) % N]; turn += p.x * q.y - q.x * p.y; }
  if (turn < 0) curve.reverse();
  // from the bottom of the hollow, over the rim, to the middle of the back
  const cut: [number, number][] = [[0, -e.cup], [0.3, -e.cup * 0.9], [0.56, -e.cup * 0.55], [0.75, e.rim * 0.15], [0.88, e.rim], [0.985, e.rim * 0.5], [1, -e.rim * 0.5], [0.9, -e.back * 0.55], [0.6, -e.back * 0.92], [0, -e.back]];
  const line = new THREE.SplineCurve(cut.map(p => new THREE.Vector2(p[0], p[1]))).getPoints(sg(22, 12));
  const rows = line.map(q => curve.map(p => [e.mid[0] + (p.x - e.mid[0]) * q.x, e.mid[1] + (p.y - e.mid[1]) * q.x, q.y] as V3));
  const col3 = col(inner), out = new THREE.Color(), from = o.from ?? 0.66;
  let i = 0;
  const geo = surface(rows, true), where = line.flatMap((q, j) => curve.map(() => (j < line.length * 0.52 ? q.x : 1.2))), f = o.fuzz ?? 1;
  const at = where.slice();
  g.add(geo, {
    c: { fn: p => { const w = where[i++], base = typeof fur === 'function' ? fur(p.y) : col(fur); return out.copy(col3).lerp(base, smoothstep(from, from + 0.2, w)); } },
    fuzz: (() => { let k = 0; return () => f * (at[k++] < from + 0.08 ? 0.55 : 1); })(),
  });
}

/** An outline for a pointed ear: `w` half its width, `h` its height, `bend` leans the tip, `round` softens it. */
export function pointed(w: number, h: number, bend = 0, round = 0.2): EarShape {
  return {
    line: [[-w, -0.02], [-w * 1.0, h * 0.2], [-w * 0.72, h * 0.56], [-w * (0.2 + round) + bend * 0.7, h * 0.88], [bend, h], [w * (0.2 + round) + bend * 0.7, h * 0.88], [w * 0.72, h * 0.56], [w * 1.0, h * 0.2], [w, -0.02], [0, -0.045]],
    mid: [bend * 0.2, h * 0.3], back: w * 0.44, cup: w * 0.12, rim: w * 0.3,
  };
}
export function round(r: number, h = r): EarShape {
  return { line: Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return [Math.sin(a) * r, h * 0.62 + Math.cos(a) * h] as [number, number]; }), mid: [0, h * 0.62], back: r * 0.56, cup: r * 0.1, rim: r * 0.36 };
}
export function long(w: number, h: number): EarShape {
  return { line: [[-w * 0.55, 0], [-w * 0.92, h * 0.3], [-w, h * 0.62], [-w * 0.72, h * 0.88], [0, h], [w * 0.72, h * 0.88], [w, h * 0.62], [w * 0.92, h * 0.3], [w * 0.55, 0], [0, -0.03]], mid: [0, h * 0.5], back: w * 0.62, cup: w * 0.14, rim: w * 0.34 };
}

export interface Mark {
  x: number; y: number; rx: number; ry: number; rot?: number;
  c: ColorLike;
  /** Share of the radius over which it melts (0.1 = crisp). */ soft?: number;
  /** The outline: how far it reaches at each angle (1 = the ellipse). */ shape?: (a: number) => number;
  fuzz?: number; lift?: number; seg?: number;
}

/** How deep inside a mark a point is: 0 at its middle, 1 at its edge. */
export function within(m: Mark, x: number, y: number): number {
  const cs = Math.cos(m.rot ?? 0), sn = Math.sin(m.rot ?? 0), dx = x - m.x, dy = y - m.y, ex = (cs * dx + sn * dy) / m.rx, ey = (-sn * dx + cs * dy) / m.ry;
  return Math.hypot(ex, ey) / (m.shape ? m.shape(Math.atan2(ey, ex)) : 1);
}
export const weightOf = (m: Mark, x: number, y: number): number => 1 - smoothstep(1 - (m.soft ?? 0.24), 1, within(m, x, y));

/** A mark on a surface: `at` places it, `under` is the colour around it. */
export function mark(g: Geo, m: Mark, at: (x: number, y: number, lift: number) => V3, under: (x: number, y: number) => THREE.Color, fuzz: (x: number, y: number) => number): void {
  const N = sg(m.seg ?? 34, 14), K = sg(8, 5), soft = m.soft ?? 0.24, lift = m.lift ?? 0.0009, cs = Math.cos(m.rot ?? 0), sn = Math.sin(m.rot ?? 0);
  const rows: V3[][] = [], cols: THREE.Color[] = [], fz: number[] = [], c = col(m.c);
  for (let k = 0; k <= K; k++) {
    const s = k / K, w = 1 - smoothstep(1 - soft, 1, s), row: V3[] = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2, q = s * (m.shape ? m.shape(a) : 1), ex = Math.cos(a) * m.rx * q, ey = Math.sin(a) * m.ry * q, x = m.x + cs * ex - sn * ey, y = m.y + sn * ex + cs * ey;
      row.push(at(x, y, k === K ? -0.0012 : lift * (1 - s ** 5) + 0.0002)); cols.push(under(x, y).clone().lerp(c, w)); fz.push(fuzz(x, y) * (m.fuzz ?? 1));
    }
    rows.push(row);
  }
  let i = 0, j = 0;
  g.add(surface(rows, true), { c: { fn: () => cols[i++] }, fuzz: () => fz[j++] });
}

// ───────── arms and legs ─────────

export interface LimbLook { fur: ColorLike; paw: ColorLike; pad: ColorLike; fuzz: number; /** Clothes over it: no fur on what they cover. */ covered?: boolean; side: 1 | -1 }

/** An arm that ends in a soft paw: a thumb on the inside, and pads on the palm for when it waves. */
export function pawArm(g: Geo, l: LimbLook): void {
  const lo = shade(l.fur, 0.1), f = l.covered ? 0 : l.fuzz;
  const s = -l.side; // the inside of this arm
  g.turned([[0, -0.2], [0.036, -0.196], [0.05, -0.17], [0.05, -0.12], [0.047, -0.06], [0.045, -0.01], [0.034, 0.028], [0.016, 0.042], [0, 0.044]], { c: { y: [lo, l.fur] }, fuzz: f }, 16, 3);
  g.ball(1, { at: [0, -0.178, 0.003], s: [0.058, 0.055, 0.061], c: { y: [shade(l.paw, 0.07), l.paw] }, fuzz: l.fuzz * 0.8 }, 18);
  g.ball(1, { at: [s * 0.026, -0.156, 0.05], rot: [0.5, 0, s * 0.3], s: [0.021, 0.03, 0.021], c: l.paw, fuzz: l.fuzz * 0.6 }, 10);
  for (let i = -1; i <= 1; i++) g.ball(0.0235, { at: [s * (0.012 - Math.abs(i) * 0.002), -0.212 + Math.abs(i) * 0.008, i * 0.029 + 0.004], c: l.paw, fuzz: l.fuzz * 0.55 }, 10);
  // pads on the palm
  g.ball(1, { at: [s * 0.054, -0.174, 0.0], s: [0.0095, 0.0225, 0.026], c: l.pad }, 10);
  for (let i = -1; i <= 1; i++) g.ball(1, { at: [s * (0.04 - Math.abs(i) * 0.003), -0.21 + Math.abs(i) * 0.008, i * 0.026 + 0.004], s: [0.009, 0.0095, 0.0095], c: l.pad }, 8);
}

/** A short leg with a big round foot, three toes, and pads underneath (they show when it sits). */
export function pawLeg(g: Geo, l: LimbLook, shoe: boolean): void {
  const f = l.covered ? 0 : l.fuzz;
  g.turned([[0, -0.128], [0.045, -0.126], [0.062, -0.11], [0.062, -0.07], [0.059, -0.02], [0.052, 0.03], [0, 0.04]], { c: { y: [shade(l.fur, 0.1), l.fur] }, fuzz: f * 0.8 }, 16, 3);
  if (shoe) { g.ball(1, { at: [0, -0.099, 0.03], s: [0.063, 0.034, 0.084], c: l.paw }, 12); return; }
  g.ball(1, { at: [0, -0.094, 0.03], s: [0.066, 0.041, 0.084], c: { y: [shade(l.paw, 0.1), l.paw] }, fuzz: l.fuzz * 0.7 }, 18);
  for (let i = -1; i <= 1; i++) g.ball(1, { at: [i * 0.036, -0.1, 0.098 - Math.abs(i) * 0.012], s: [0.0235, 0.026, 0.024], c: { y: [shade(l.paw, 0.1), l.paw] }, fuzz: l.fuzz * 0.45 }, 10);
  g.ball(1, { at: [0, -0.131, 0.016], s: [0.034, 0.0075, 0.033], c: l.pad }, 12);
  for (let i = -1; i <= 1; i++) g.ball(1, { at: [i * 0.033, -0.1275, 0.08 - Math.abs(i) * 0.012], s: [0.012, 0.0055, 0.0115], c: l.pad }, 8);
}

/** A lock of hair: a tapered, curved tuft. Its fur gets shorter to the tip, so it ends in a point. */
export function lock(g: Geo, path: V3[], r: number, o: Part, seg = 8): void {
  const tip = path[path.length - 1], far = Math.hypot(tip[0] - path[0][0], tip[1] - path[0][1], tip[2] - path[0][2]) * 0.8, f = o.fuzz;
  if (typeof f === 'number' && f > 0) o = { ...o, fuzz: p => f * Math.min(1, 0.12 + Math.hypot(p.x - tip[0], p.y - tip[1], p.z - tip[2]) / far) };
  g.taper(path, t => r * (0.55 + 0.45 * Math.sin(Math.min(1, t * 2.2) * Math.PI / 2)) * (1 - t ** 2.2) + 0.002, o, sg(seg, 5), sg(9, 6), false);
}

/** Radius of a turned profile at a height. */
export function radiusAt(ctrl: [number, number][]): (y: number) => number {
  const pts = profile(ctrl, 6);
  return y => { for (let i = 1; i < pts.length; i++) if (pts[i].y >= y) { const a = pts[i - 1], b = pts[i], t = (y - a.y) / Math.max(1e-6, b.y - a.y); return a.x + (b.x - a.x) * Math.min(1, Math.max(0, t)); } return 0; };
}

export const padOf = (fur: ColorLike): THREE.Color => mix(fur, '#FF9DB8', 0.7);

/** A little nose: a soft triangle, point down, with a light on it. */
export function noseGeo(k: number, c: ColorLike): Geo {
  const n = new Geo(), s = new THREE.SphereGeometry(1, sg(20, 10), sg(14, 7)), P = s.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < P.count; i++) { const y = P.getY(i), w = 0.74 + 0.3 * y - 0.1 * y * y; P.setXYZ(i, P.getX(i) * w * 0.0215 * k, (y * 0.0128 - 0.0014 * (1 - Math.abs(P.getX(i)))) * k, P.getZ(i) * 0.0105 * k); }
  s.computeVertexNormals();
  n.add(s, { c: { y: [shade(c, 0.1), mix(c, '#FFFFFF', 0.12)] } });
  n.ball(1, { at: [-0.0058 * k, 0.0066 * k, 0.0074 * k], rot: [-0.4, -0.2, 0.3], s: [0.0056 * k, 0.0027 * k, 0.002 * k], c: '#FFFFFF' }, 8);
  return n;
}
