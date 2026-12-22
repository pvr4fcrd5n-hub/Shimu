/** El viaje de la monarca: the milkweed and who lives on it, the butterfly, the flock, the map, the oyamel and the ofrenda. */
import * as THREE from 'three';
import type { Geo, V3 } from '../../kit/geo';
import { TAU, clamp01, hash01, lerp, smoothstep } from '../../kit/math';
import { col, lighten, mix, shade, type ColorLike } from '../../kit/palette';
import { PAPER, type PaperThing } from '../paperKit';
import { HALO, LIT, VEIL, cut, strip } from '../lunaria/kit';
import { aura, daisy, face, leaf, marigold, paperLeaf, put, since, whole, type P2 } from './lifeKit';

const DARK = '#3E2F3A', ORANGE = '#F2801E';

// ───────────────────────────── the butterfly ─────────────────────────────

const smooth = (pts: P2[], n = 5): P2[] => new THREE.SplineCurve([...pts, pts[0]!].map(p => new THREE.Vector2(p[0], p[1]))).getPoints(pts.length * n).slice(0, -1).map((v): P2 => [v.x, v.y]);
const FORE = smooth([[0.015, 0.03], [0.1, 0.24], [0.3, 0.42], [0.47, 0.46], [0.5, 0.38], [0.42, 0.22], [0.33, 0.06], [0.16, 0.0]]);
const HIND = smooth([[0.015, 0.0], [0.18, 0.02], [0.33, 0.03], [0.4, -0.08], [0.36, -0.23], [0.24, -0.31], [0.11, -0.25], [0.04, -0.12]]);
const inside = (pts: P2[], k: number): P2[] => { const x = pts.reduce((s, p) => s + p[0], 0) / pts.length, y = pts.reduce((s, p) => s + p[1], 0) / pts.length; return pts.map(([a, b]) => [x + (a - x) * k, y + (b - y) * k]); };
/** One side of the wings, hinged at x = 0: black, with orange windows and white dots on the edge. */
export function monarchWings(g: Geo, s: 1 | -1): void {
  const M = (pts: P2[]): P2[] => (s > 0 ? pts : pts.map(([x, y]): P2 => [-x, y]).reverse()), Q = (pts: P2[], c: ColorLike | [ColorLike, ColorLike], z: number): void => { g.extrude(M(pts), 0.006, { at: [0, 0, z], c: Array.isArray(c) ? { y: c } : c }, 0); };
  Q(HIND, DARK, -0.004); Q(FORE, DARK, 0.004);
  const win = (pts: P2[], z: number): void => Q(smooth(pts, 4), ['#E8661A', '#FFA436'], z);
  // hind wing
  win([[0.05, -0.03], [0.17, -0.01], [0.19, -0.1], [0.08, -0.12]], 0.001); win([[0.2, 0.0], [0.33, 0.005], [0.34, -0.07], [0.215, -0.09]], 0.001); win([[0.215, -0.115], [0.33, -0.1], [0.31, -0.19], [0.22, -0.18]], 0.001); win([[0.1, -0.14], [0.195, -0.12], [0.2, -0.24], [0.13, -0.22]], 0.001);
  // fore wing
  win([[0.05, 0.06], [0.12, 0.2], [0.27, 0.3], [0.21, 0.13]], 0.009); win([[0.16, 0.035], [0.29, 0.055], [0.33, 0.13], [0.23, 0.12]], 0.009); win([[0.235, 0.15], [0.35, 0.155], [0.38, 0.24], [0.28, 0.26]], 0.009); win([[0.29, 0.3], [0.38, 0.27], [0.4, 0.33], [0.33, 0.35]], 0.009);
  for (const [P, z] of [[inside(FORE, 0.91), 0.011], [inside(HIND, 0.9), 0.003]] as const) for (let i = 0; i < P.length; i += 2) { const [x, y] = P[i]!; if (x > (z > 0.01 ? 0.36 : 0.22)) g.ball(1, { at: [s * x, y, z], s: [0.011, 0.011, 0.004], c: '#FFFFFF' }, 6); }
}
function monarchBody(g: Geo, sleepy = false): void {
  g.taper([[0, 0.14, 0.02], [0, 0, 0.03], [0, -0.24, 0.01]], t => 0.036 * (1 - Math.abs(t - 0.3) * 0.7), { c: DARK }, 10, 8);
  for (const [x, y] of [[-0.018, 0.08], [0.018, 0.08], [0, 0.03], [-0.016, -0.03], [0.016, -0.03]] as const) g.ball(0.007, { at: [x, y, 0.06], c: '#FFFFFF' }, 5);
  const H: V3 = [0, 0.2, 0.035]; g.ball(0.078, { at: H, c: { y: ['#5A4550', '#7A6070'] } }, 16); g.ball(1, { at: [0, 0.19, 0.055], s: [0.066, 0.056, 0.066], c: '#FFE9CC' }, 14);
  face(g, [0, 0.19, 0.055], 0.064, { mood: sleepy ? 'sleep' : 'happy' });
  for (const s of [-1, 1]) { g.taper([[s * 0.025, 0.26, 0.03], [s * 0.05, 0.34, 0.04], [s * 0.1, 0.39, 0.05]], () => 0.006, { c: DARK }, 7, 5); g.ball(0.014, { at: [s * 0.1, 0.393, 0.05], c: DARK }, 7); }
}
/** `with`: { rest } = wings nearly still, { new: true } = its wings unfold for the first time. */
const monarch: PaperThing = {
  parts: [{ build: g => monarchBody(g), mat: PAPER, at: [0, 0.42, 0] }, { build: g => monarchWings(g, 1), mat: PAPER, at: [0, 0.42, 0] }, { build: g => monarchWings(g, -1), mat: PAPER, at: [0, 0.42, 0] }],
  move: (parts, t, o) => {
    const g = whole(parts), a = o.rest ? 0.45 + 0.4 * Math.sin(t * 1.3) : 0.55 + 0.62 * Math.sin(t * 7.5);
    parts[1]!.rotation.y = -a; parts[2]!.rotation.y = a;
    g.position.y = o.rest ? 0 : Math.sin(t * 7.5 + 1.2) * 0.03 + Math.sin(t * 1.9) * 0.03; g.rotation.z = o.rest ? 0 : Math.sin(t * 1.4) * 0.1;
  },
};

/** A small butterfly of two folded pieces of card (few triangles, for flocks and trees). `open` 0 … 1. */
function tiny(P: number[], C: number[], x: number, y: number, z: number, s: number, a: number, open: number, k = 0): void {
  const c0 = mix(ORANGE, '#FFB04A', k), c1 = col(DARK), w = 0.15 + 0.85 * open, up = (1 - open) * 0.6;
  for (const d of [-1, 1]) {
    const pts: [number, number, number][] = [[0, 0.12, 0], [d * 0.5 * w, 0.5, up], [d * 0.44 * w, 0.02, up * 0.9], [0, -0.1, 0], [d * 0.34 * w, -0.36, up * 0.7]];
    for (const tri of [[0, 1, 2], [0, 2, 3], [3, 2, 4]] as const) for (const i of tri) { const p = pts[i]!, X = p[0] * Math.cos(a) - p[1] * Math.sin(a), Y = p[0] * Math.sin(a) + p[1] * Math.cos(a), c = i === 1 || i === 4 ? c1.clone().lerp(c0, 0.25) : open < 0.3 ? mix(c0, '#C69A74', 0.72) : c0; P.push(x + X * s, y + Y * s, z + p[2] * s); C.push(c.r, c.g, c.b); }
  }
}
function addTiny(g: Geo, fill: (P: number[], C: number[]) => void): void {
  const P: number[] = [], C: number[] = []; fill(P, C);
  if (!P.length) return;
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  const N = new Float32Array(P.length); for (let i = 2; i < N.length; i += 3) N[i] = 1; b.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  const n0 = g.vertexCount; g.add(b, { c: '#FFFFFF' });
  for (let i = 0; i < C.length; i++) g.colr[n0 * 3 + i] = C[i]!;
}

const FLAT = new Map<string, THREE.ShapeGeometry>();
/** The monarch in small: flat card, black with orange inside. */
function small(g: Geo, s: number, k = 0): void {
  const Q = (key: string, pts: P2[], c: ColorLike, z: number): void => { let b = FLAT.get(key); if (!b) FLAT.set(key, b = new THREE.ShapeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))))); g.add(b.clone(), { at: [0, 0, z], s, c }); };
  const thin = (pts: P2[]): P2[] => pts.filter((_, i) => i % 3 === 0);
  for (const d of [-1, 1] as const) {
    const M = (pts: P2[]): P2[] => (d > 0 ? pts : pts.map(([x, y]): P2 => [-x, y]).reverse()), c = mix(ORANGE, '#FFB04A', k);
    Q(`f${d}`, M(thin(FORE)), DARK, 0); Q(`h${d}`, M(thin(HIND)), DARK, 0); Q(`F${d}`, M(thin(inside(FORE, 0.68))), c, 0.006); Q(`H${d}`, M(thin(inside(HIND, 0.7))), c, 0.006);
  }
  g.box(0.05 * s, 0.4 * s, 0.03 * s, { at: [0, -0.02 * s, 0.004], c: DARK }, 0);
}
const FLOCK = 13;
/** A cloud of butterflies that fly together. `with`: { to: 'left' } they look the other way, { slow }. */
const flock: PaperThing = {
  parts: Array.from({ length: FLOCK }, (_, i) => ({ mat: PAPER, build: (g: Geo): void => small(g, 0.17 + hash01(i * 3.1) * 0.09, hash01(i * 7.7) * 0.6) })),
  move: (parts, t, o) => parts.forEach((p, i) => {
    const h = hash01(i * 5.3 + 1), k = hash01(i * 2.7 + 3), d = o.to === 'left' ? 1 : -1, v = t * (0.5 + h * 0.4) + i * 1.7;
    p.position.set(((i * 0.618) % 1 - 0.5) * 1.5 + Math.sin(v) * 0.1, 0.12 + k * 0.95 + Math.sin(v * 1.7) * 0.07, (h - 0.5) * 0.5);
    p.rotation.set(0.1, d * 0.35 + Math.sin(v) * 0.3, d * 0.5 + Math.sin(v * 1.3) * 0.2); p.scale.x = 0.62 + 0.42 * Math.sin(t * (8 + h * 3) + i * 2);
  }),
};

// ───────────────────────────── the milkweed ─────────────────────────────

const LEAF: P2[] = [[0.02, 0.66], [0.2, 0.8], [0.42, 0.83], [0.7, 0.76]];
const leafY = (x: number): number => 0.7 + 0.16 * Math.sin(clamp01((x - 0.02) / 0.72) * 2.4);
/** The long leaf where everything happens; `bites` = what a hungry caterpillar leaves of it. */
function longLeaf(g: Geo, bites: boolean): void {
  if (!bites) { strip(g, LEAF, t => 0.115 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08)), 0.8), ['#5FA868', '#93D48A'], 0.03, { edge: 0.012, n: 26 }); }
  else {
    const top: P2[] = [], low: P2[] = [];
    for (let i = 0; i <= 40; i++) { const x = lerp(0.02, 0.6, i / 40), u = i / 40, b = u > 0.42 ? 0.075 * Math.abs(Math.sin((u - 0.42) * 17)) + 0.02 : 0; top.push([x, leafY(x) - 0.02 + 0.1 * Math.sin(Math.PI * Math.min(1, u * 0.7 + 0.12)) - b]); low.unshift([x, leafY(x) - 0.03 - 0.1 * Math.sin(Math.PI * Math.min(1, u * 0.8 + 0.1))]); }
    cut(g, [...top, ...low], ['#5FA868', '#93D48A'], 0.03, { edge: 0.01 });
  }
  strip(g, [[0.02, 0.66], [0.2, 0.775], [0.42, 0.79], [bites ? 0.55 : 0.68, bites ? 0.77 : 0.755]], t => 0.009 * (1 - t * 0.7), '#C6F0B4', 0.04, { edge: 0, n: 16 });
}
/** One ring of the caterpillar: black, yellow and white. */
const ringOf = (i: number, n: number) => (g: Geo): void => {
  if (i === n - 1) {
    g.ball(0.07, { at: [0, 0.01, 0], c: { y: ['#F2B22E', '#FFD04A'] } }, 16); face(g, [0.012, 0.012, 0.0], 0.07, { mood: 'happy' });
    for (const s of [-1, 1]) g.taper([[s * 0.025, 0.06, 0.01], [s * 0.04, 0.12, 0.02], [s * 0.08 + 0.02, 0.15, 0.03]], () => 0.009, { c: DARK }, 6, 5);
    return;
  }
  const r = 0.062 - Math.abs(i - 3) * 0.004;
  g.ball(1, { at: [0, 0, 0], rot: [0, 0, Math.PI / 2], s: [r, r * 0.92, r], c: { fn: p => { const v = Math.abs(p.y); return col(v < 0.22 ? DARK : v < 0.56 ? '#F7BC2A' : v < 0.8 ? '#FFFDF2' : DARK); } } }, 18);
  for (const s of [-1, 1]) g.ball(0.014, { at: [s * 0.018, -r * 0.95, 0.025], c: DARK }, 6);
  if (i === 0) for (const s of [-1, 1]) g.taper([[0, 0.04, s * 0.02], [-0.05, 0.1, s * 0.03], [-0.07, 0.13, s * 0.04]], () => 0.007, { c: DARK }, 5, 5);
};
const RINGS = 8, HANG: V3 = [0.4, 0.71, 0.09];
/** A jade case with dots of gold, that hangs from (0, 0). */
function chrysalis(g: Geo, clear: boolean): void {
  g.taper([[0, 0.02, 0], [0, -0.03, 0]], () => 0.012, { c: DARK }, 4, 6);
  g.turned([[0, -0.33], [0.05, -0.29], [0.088, -0.19], [0.1, -0.1], [0.075, -0.045], [0.02, -0.02], [0, -0.015]], { c: { y: clear ? ['#F2FFF4', '#D9F2E0'] : ['#4FBE86', '#7FDCA4'] } }, 22, 4);
}
/**
 * The milkweed. `with`: { stage } 0 = an egg on its leaf, 1 = just hatched, 2 = it eats and grows, 3 = it hangs
 * and becomes a chrysalis, 4 = the butterfly comes out, 5 = nobody.
 */
const milkweed: PaperThing = {
  parts: [
    { build: (g, _c, o = {}) => {
      strip(g, [[0, 0], [0.03, 0.45], [-0.02, 0.9], [0.01, 1.3]], t => 0.026 - t * 0.008, ['#5F9E68', '#8FCB84'], 0, { edge: 0.009, n: 18 });
      for (const [x, y, a, L, z] of [[0.02, 0.28, -1.15, 0.46, 0.006], [0.02, 0.3, 1.2, 0.48, 0.008], [0, 0.68, 1.12, 0.5, 0.01], [0, 1.02, -0.85, 0.34, 0.006], [0, 1.04, 0.9, 0.36, 0.01]] as const) paperLeaf(g, x, y, a, L, L * 0.2, '#74BC78', z, { mid: 0.5, edge: 0.01 });
      longLeaf(g, Number(o.stage ?? 0) === 2);
      if (Number(o.stage ?? 0) === 5) { // in autumn: open pods, with seeds that fly on silk
        for (const [x, a] of [[-0.02, 0.5], [0.03, -0.45]] as const) { cut(g, put(leaf(0.36, 0.085, 0.42), x, 1.28, a), ['#A8B26A', '#CFCB86'], 0.03, { edge: 0.01 }); cut(g, put(leaf(0.27, 0.035, 0.45), x, 1.32, a), ['#FFF6E4', '#FFFFFF'], 0.04, { edge: 0 }); for (let i = 0; i < 5; i++) { const q = put([[(i - 2) * 0.03, 0.12 + i * 0.035]], x, 1.32, a)[0]!; g.ball(1, { at: [q[0], q[1], 0.05], s: [0.012, 0.018, 0.006], c: '#8A5A3E' }, 7); } }
        for (const [x, y] of [[0.24, 1.62], [0.34, 1.42], [-0.3, 1.6]] as const) { for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2; g.box(0.004, 0.07, 0.004, { at: [x + Math.sin(a) * 0.035, y + Math.cos(a) * 0.035, 0.03], rot: [0, 0, -a], c: '#FFFFFF' }, 0); } g.ball(1, { at: [x, y - 0.012, 0.03], s: [0.01, 0.018, 0.006], c: '#8A5A3E' }, 7); }
        return;
      }
      // a ball of small pink stars
      for (let i = 0; i < 17; i++) { const a = i * 2.4, r = 0.2 * Math.sqrt((i + 0.4) / 17); daisy(g, 0.01 + Math.cos(a) * r, 1.4 + Math.sin(a) * r * 0.78, 0.062, 5, i % 3 ? '#F28CB8' : '#FFB8D6', '#FFF0D6', 0.02 + (17 - i) * 0.0035, { edge: 0.004, turn: a, w: 0.4 }); }
    }, mat: PAPER },
    { build: (g, _c, o = {}) => { // the egg on its leaf, and the same egg under a lens
      if (Number(o.stage ?? 0) !== 0) return;
      const egg = (x: number, y: number, k: number, z: number): void => {
        g.turned([[0, 0], [0.026, 0.006], [0.036, 0.035], [0.024, 0.072], [0, 0.086]].map(([a, b]): P2 => [a! * k, b! * k]), { at: [x, y, z], c: { y: k > 1 ? ['#D98E2E', '#F7C95E'] : ['#F2DFA8', '#FFFBE6'] } }, 16, 3);
        if (k > 1) for (let i = 0; i < 7; i++) { const a = -1.25 + i * 0.42; g.taper([[x + Math.sin(a) * 0.029 * k, y + 0.01 * k, z + Math.cos(a) * 0.029 * k], [x + Math.sin(a) * 0.038 * k, y + 0.04 * k, z + Math.cos(a) * 0.038 * k], [x + Math.sin(a) * 0.012 * k, y + 0.082 * k, z + Math.cos(a) * 0.012 * k]], () => 0.0028 * k, { c: '#FFF0C2' }, 7, 4); }
      };
      egg(0.36, 0.86, 0.42, 0.06); egg(0.5, 1.02, 1.55, 0.09);
      g.hoop(0.15, 0.018, { at: [0.5, 1.09, 0.08], c: '#8E6BC4' }, 30, 8); g.capsule(0.022, 0.16, { at: [0.67, 0.92, 0.08], rot: [0, 0, 0.8], c: '#6B4A9E' }, 8);
      g.extrude([[0.375, 0.89], [0.37, 0.875], [0.4, 1.0], [0.38, 1.02]], 0.004, { at: [0, 0, 0.055], c: '#C9B4EE' }, 0);
    }, mat: PAPER },
    { build: (g, _c, o = {}) => { if (Number(o.stage ?? 0) === 0) { g.ball(1, { at: [0.5, 1.09, 0.05], s: [0.15, 0.15, 0.006], c: '#8FCBEE' }, 26); g.ball(1, { at: [0.44, 1.16, 0.06], rot: [0, 0, 0.7], s: [0.045, 0.018, 0.003], c: '#FFFFFF' }, 10); } }, mat: VEIL },
    { build: (g, _c, o = {}) => { if (Number(o.stage ?? 0) === 3) { chrysalis(g, false); } }, mat: PAPER, at: HANG },
    { build: (g, _c, o = {}) => { if (Number(o.stage ?? 0) === 3) { for (let i = 0; i < 13; i++) { const a = -1.4 + i * 0.235; g.ball(0.011, { at: [Math.sin(a) * 0.092, -0.075, Math.cos(a) * 0.092], c: '#FFD04A', glow: 1 }, 6); } for (const [x, y] of [[-0.04, -0.22], [0.045, -0.2], [0, -0.27], [-0.02, -0.15]] as const) g.ball(0.012, { at: [x, y, 0.086 - Math.abs(y + 0.17) * 0.18], c: '#FFD04A', glow: 1 }, 6); } }, mat: LIT, at: HANG },
    { build: (g, _c, o = {}) => { if (Number(o.stage ?? 0) === 4) chrysalis(g, true); }, mat: VEIL, at: HANG },
    { build: (g, _c, o = {}) => { if (Number(o.stage ?? 0) === 4) monarchBody(g); }, mat: PAPER, at: [HANG[0], 0.44, 0.14] },
    { build: (g, _c, o = {}) => { if (Number(o.stage ?? 0) === 4) monarchWings(g, 1); }, mat: PAPER, at: [HANG[0], 0.44, 0.14] }, { build: (g, _c, o = {}) => { if (Number(o.stage ?? 0) === 4) monarchWings(g, -1); }, mat: PAPER, at: [HANG[0], 0.44, 0.14] },
    ...Array.from({ length: RINGS }, (_, i) => ({ mat: PAPER, build: (g: Geo, _c?: string, o: Readonly<Record<string, string | number | boolean>> = {}): void => { const s = Number(o.stage ?? 0); if (s > 0 && s < 4) ringOf(i, RINGS)(g); } })),
  ],
  move: (parts, t, o) => {
    const T = since(parts, t), s = Number(o.stage ?? 0), rings = parts.slice(9);
    if (s === 1 || s === 2) {
      const big = s === 1 ? lerp(0.12, 0.5, smoothstep(0.1, 1.2, T)) : lerp(0.55, 1.12, smoothstep(0.3, 4.5, T)), head = s === 1 ? 0.45 + 0.03 * Math.sin(t * 0.9) : 0.5 + 0.035 * Math.sin(t * 1.1);
      rings.forEach((p, i) => { const back = (RINGS - 1 - i) * 0.079 * big, x = head - back, w = Math.sin(t * 3.4 - i * 0.9); p.position.set(x, leafY(x) + (s === 1 ? 0.075 : 0.05 - 0.02 * smoothstep(0.3, 0.6, x)) + 0.055 * big + Math.max(0, w) * 0.02 * big, 0.08); p.scale.setScalar(big * (i === RINGS - 1 ? 1.12 : 1)); p.rotation.z = i === RINGS - 1 ? (s === 2 ? -0.35 + Math.abs(Math.sin(t * 5)) * 0.22 : 0.1 * Math.sin(t * 2)) : 0; });
    } else if (s === 3) {
      // it hangs head down like a J, and then the case is there
      const k = smoothstep(1.3, 2.1, T), sway = Math.sin(t * 1.5) * 0.06;
      rings.forEach((p, i) => { const u = i / (RINGS - 1), a = Math.max(0, u - 0.6) * 5.2; p.visible = k < 0.98; p.position.set(HANG[0] + Math.sin(a) * 0.09, HANG[1] - 0.03 - Math.min(u, 0.72) * 0.42 + Math.max(0, u - 0.72) * 0.12, 0.11); p.rotation.z = -Math.PI / 2 + a * 0.6; p.scale.setScalar(0.9 * (1 - k)); });
      for (const i of [3, 4]) { parts[i]!.scale.setScalar(Math.max(0.001, k) * 1.4); parts[i]!.rotation.z = sway; }
    } else if (s === 4) {
      const k = smoothstep(0.6, 3.4, T), a = lerp(1.25, 0.55 + 0.4 * Math.sin(t * 1.6), k);
      parts[5]!.scale.setScalar(1.1); for (const i of [6, 7, 8]) parts[i]!.scale.setScalar(lerp(0.55, 1, k));
      parts[7]!.scale.x = parts[8]!.scale.x = lerp(0.3, 1, k); parts[7]!.rotation.y = -a; parts[8]!.rotation.y = a;
    }
  },
};

// ───────────────────────────── the map ─────────────────────────────

const LL: Record<'ca' | 'us' | 'mx' | 'south', P2[]> = {
  ca: [[-141, 62], [-141, 60], [-133, 56], [-128, 51], [-124, 49], [-95, 49], [-88, 48.2], [-83, 45.6], [-82.5, 42.2], [-79, 43.2], [-75, 45], [-71, 45.2], [-68, 47.2], [-66.5, 45], [-61, 45.4], [-64.5, 47], [-65, 49], [-60, 50.2], [-56, 52], [-61, 55], [-65, 59.5], [-68, 62], [-76, 62], [-77.5, 58], [-78.5, 54], [-80, 51.4], [-82.5, 55], [-88, 57], [-94, 59.5], [-94.5, 62]],
  us: [[-124.5, 48.4], [-95, 49], [-88, 48.2], [-83, 45.6], [-82.5, 42.2], [-79, 43.2], [-75, 45], [-71, 45.2], [-68, 47.2], [-67, 45], [-70.2, 43.3], [-70, 41.6], [-74, 40.2], [-75.8, 37], [-75.8, 35.2], [-81, 31.2], [-80.2, 27], [-81, 25.2], [-82.6, 28], [-84.5, 30], [-89.5, 29.4], [-94, 29.6], [-97.2, 26], [-99.2, 26.6], [-101.2, 29.6], [-103.2, 29], [-106.4, 31.7], [-111, 31.3], [-114.8, 32.5], [-117.2, 32.6], [-120.6, 34.6], [-124.2, 40]],
  mx: [[-117.2, 32.6], [-114.8, 32.5], [-111, 31.3], [-106.4, 31.7], [-103.2, 29], [-101.2, 29.6], [-99.2, 26.6], [-97.2, 26], [-97.8, 22.4], [-96, 19.2], [-94.2, 18.2], [-91.4, 18.6], [-90.4, 21], [-87, 21.5], [-87.8, 18.2], [-91, 17.4], [-92.2, 14.6], [-95, 16.1], [-99.4, 16.7], [-105.4, 20], [-106, 23], [-109.2, 26], [-112.4, 29.6], [-114.4, 31.4], [-112.4, 28], [-110, 23.2], [-112.2, 25.4], [-115, 29]],
  south: [[-92.2, 14.6], [-91, 17.4], [-87.8, 18.2], [-88.4, 15.8], [-83.4, 15], [-83.6, 11], [-81, 9], [-83, 8.4], [-86, 11.4], [-88, 13]],
};
const MAP_W = 0.66, MY = (lat: number): number => 0.1 + ((lat - 12) / 50) * 1.24;
const onMap = ([lon, lat]: P2): P2 => [Math.max(-MAP_W, Math.min(MAP_W, (lon + 97) * 0.0247 * Math.cos((lat * Math.PI) / 180) * (1 + 0.004 * lat) * 1.05)), MY(Math.max(11.5, Math.min(62, lat)))];
const HOME: P2 = [-100.3, 19.6], ROUTE: P2[] = [[-79, 45.4], [-86, 41.4], [-93, 36.4], [-98, 31.4], [-99.8, 25.6], HOME];
const routeCurve = new THREE.CatmullRomCurve3(ROUTE.map(p => { const [x, y] = onMap(p); return new THREE.Vector3(x, y, 0.05); }));
/** The way from Canada to Michoacán. `with`: { sun } it shines over the way, { north } = they go back, and each stretch is flown by the children of the ones before; { kin } all of them at once. */
const LEGS = ['#F2801E', '#F2569A', '#5B86D8', '#8E6BC4'];
const map: PaperThing = {
  parts: [
    { build: (g, _c, o = {}) => {
      const card = (e: number): P2[] => [[-MAP_W - 0.05 - e, 0.04 - e], [MAP_W + 0.05 + e, 0.04 - e], [MAP_W + 0.05 + e, 1.38 + e], [-MAP_W - 0.05 - e, 1.38 + e]];
      g.extrude(card(0.03), 0.024, { at: [0, 0, -0.02], c: '#C98F5E' }, 0.005); g.extrude(card(0), 0.016, { at: [0, 0, 0], c: { y: ['#8FD0E8', '#6FB4DC'] } }, 0);
      for (let i = 0; i < 9; i++) for (const s of [0, 1]) { const x = lerp(-0.6, 0.6, hash01(i * 3.7 + s)), y = lerp(0.1, 1.3, hash01(i * 9.1 + s * 3)); g.hoop(0.018, 0.0028, { at: [x, y, 0.009], c: '#C6EAF6' }, 8, 4, Math.PI); }
      for (const [k, c] of [['south', '#D9D0A8'], ['ca', '#F2C48A'], ['us', '#F7E2A4'], ['mx', '#7FCB78']] as const) { const P = LL[k].map(onMap); cut(g, P, [shade(c, 0.06), lighten(c, 0.12)], 0.016 + (k === 'mx' ? 0.006 : 0), { edge: 0.008 }); }
      for (const [lon, lat, a, b] of [[-87, 44, 0.02, 0.045], [-82.4, 45, 0.026, 0.03], [-87.5, 47.6, 0.05, 0.016], [-81, 42.3, 0.032, 0.01]] as const) { const [x, y] = onMap([lon, lat]); g.ball(1, { at: [x, y, 0.024], s: [a, b, 0.003], c: '#7FC4E4' }, 10); }
      for (let i = 0; i < 5; i++) { const [x, y] = onMap([-110 + i * 1.6, 47 - i * 2.6]); g.extrude([[x - 0.026, y], [x + 0.026, y], [x, y + 0.045]], 0.006, { at: [0, 0, 0.026], c: '#D9A86A' }, 0); }
      const n = 26, C = routeCurve;
      for (let i = 0; i < n; i++) { const p = C.getPoint((i + 0.5) / n), leg = Math.min(3, Math.floor((1 - (i + 0.5) / n) * 4)); g.ball(1, { at: [p.x, p.y, 0.032], s: [0.011, 0.011, 0.005], c: o.north ? LEGS[leg]! : '#D8456A' }, 7); }
      const [hx, hy] = onMap(HOME); g.ball(1, { at: [hx, hy, 0.034], s: [0.05, 0.03, 0.006], c: '#3F8F5A' }, 12);
      for (const [dx, h] of [[-0.03, 0.07], [0.03, 0.075], [0, 0.1]] as const) g.extrude([[hx + dx - 0.026, hy], [hx + dx + 0.026, hy], [hx + dx, hy + h]], 0.008, { at: [0, 0, 0.042 + h * 0.05], c: { y: ['#2F7A56', '#6FBF84'] } }, 0);
      if (o.north) for (let i = 1; i < 4; i++) { const p = C.getPoint(1 - i / 4); g.ball(1, { at: [p.x, p.y, 0.036], s: [0.042, 0.042, 0.006], c: '#6FBF7A' }, 14); g.ball(1, { at: [p.x, p.y, 0.042], s: [0.017, 0.025, 0.008], c: '#FFFBE6', glow: 0.3 }, 10); }
    }, mat: PAPER },
    { build: (g, _c, o = {}) => { if (o.sun) { for (let i = 0; i < 12; i++) g.extrude(put([[-0.024, 0.13], [0.024, 0.13], [0, 0.2]], 0.42, 0.52, (i / 12) * TAU), 0.01, { at: [0, 0, 0.05], c: '#FFB24E' }, 0); g.ball(1, { at: [0.42, 0.52, 0.055], s: [0.115, 0.115, 0.016], c: { y: ['#FFB83A', '#FFDD6E'] } }, 22); face(g, [0.42, 0.52, 0.066], 0.1, { flat: 0.006 }); } }, mat: LIT },
    { build: (g, _c, o = {}) => { if (o.sun) aura(g, [0.42, 0.52, 0.045], 0.36, '#FF9A2E', 0.22); }, mat: HALO },
    ...[0, 1, 2, 3, 4].map(i => ({ mat: PAPER, build: (g: Geo): void => small(g, 0.17 + (i % 2) * 0.02, i * 0.14) })),
  ],
  move: (parts, t, o) => {
    const T = since(parts, t);
    if (o.sun) parts[2]!.position.z = Math.sin(t * 2) * 0.004;
    for (let i = 0; i < 5; i++) {
      const p = parts[3 + i]!, q = new THREE.Vector3(), d = new THREE.Vector3();
      if (o.north) {
        // one after another: the first goes one stretch, then its children go on
        p.visible = i < 4; if (i > 3) continue;
        const u = o.kin ? 0.5 + 0.42 * Math.sin(t * 0.9 + i) : clamp01((T - 0.4 - i * 1.5) / 1.5), v = 1 - (i + u) / 4; routeCurve.getPoint(v, q); routeCurve.getTangent(v, d).negate(); p.scale.setScalar(u > 0 ? 1 : 0.001);
      } else { const u = (t * 0.085 + i * 0.2) % 1; routeCurve.getPoint(u, q); routeCurve.getTangent(u, d); q.x += Math.sin(t * 2 + i * 2) * 0.03 + (i - 2) * 0.018; p.scale.setScalar(smoothstep(0, 0.06, u) * smoothstep(1, 0.95, u) + 0.001); }
      p.position.set(q.x, q.y + 0.03, 0.09 + i * 0.004); p.rotation.z = Math.atan2(-d.x, d.y); p.scale.x *= 0.68 + 0.36 * Math.sin(t * 9 + i * 2.1);
    }
  },
};

// ───────────────────────────── the oyamel ─────────────────────────────

/** A bough of the fir that droops, with its fringe of needles. */
export function bough(g: Geo, x: number, y: number, L: number, d: 1 | -1, c: ColorLike, z: number, edge = 0.01): void {
  const n = 7, P: P2[] = [[x, y + L * 0.16]];
  P.push([x + d * L * 0.5, y + L * 0.12], [x + d * L, y - L * 0.16]);
  for (let i = 0; i < n; i++) { const u = 1 - (i + 0.5) / n; P.push([x + d * L * (u + 0.03), y - L * (0.16 * u * u + 0.2 * (1 - Math.abs(u - 0.45)))], [x + d * L * (u - 0.07), y - L * (0.12 * u * u + 0.04)]); }
  P.push([x, y - L * 0.08]);
  cut(g, d > 0 ? P : P.reverse(), [shade(c, 0.12), lighten(c, 0.14)], z, { edge });
}
const BOUGHS: [number, number, number][] = Array.from({ length: 11 }, (_, i) => [0.34 + i * 0.125, lerp(0.56, 0.16, i / 10), i % 2]);
/** Where the butterflies hang: in bunches under the boughs and round the trunk. */
const ROOST: { x: number; y: number; s: number; a: number; z: number; k: number }[] = [];
for (let i = 0; i < 300; i++) {
  const h = (k: number): number => hash01(i * 3.17 + k * 11.3), trunk = i % 4 === 0;
  if (trunk) { ROOST.push({ x: (h(1) - 0.5) * 0.16, y: lerp(0.12, 1.5, h(2)), s: 0.075 + h(3) * 0.03, a: (h(4) - 0.5) * 1.2, z: 0.07 + h(5) * 0.02, k: h(6) }); continue; }
  const [y, L] = BOUGHS[i % 11]!, d = h(1) > 0.5 ? 1 : -1, u = 0.18 + 0.76 * h(2);
  ROOST.push({ x: d * L * u, y: y - L * 0.14 * u * u - h(3) * L * 0.36 * (1 - Math.abs(u - 0.5)), s: 0.07 + h(4) * 0.035, a: Math.PI + (h(5) - 0.5) * 0.9, z: 0.06 + h(6) * 0.03, k: h(7) });
}
const GROUPS = 4;
/** A fir covered with butterflies. `with`: { open } = the sun warms them and they open their wings, { bare }. */
const oyamel: PaperThing = {
  parts: [
    { build: g => {
      strip(g, [[0, 0], [0.01, 0.8], [0, 1.72]], t => 0.085 * (1 - t * 0.8) + (t < 0.05 ? 0.03 : 0), ['#7A5A56', '#A07A66'], 0, { edge: 0.012, n: 20 });
      BOUGHS.forEach(([y, L], i) => { for (const d of [-1, 1] as const) bough(g, 0, y + (d > 0 ? 0.03 : 0), L, d, i % 2 ? '#3F8468' : '#4F9676', 0.01 + i * 0.003); });
      cut(g, [[-0.1, 1.6], [0, 1.9], [0.1, 1.6], [0.04, 1.63], [0, 1.58], [-0.04, 1.63]], ['#3F8468', '#6FB48C'], 0.05, { edge: 0.01 });
    }, mat: PAPER },
    ...Array.from({ length: GROUPS * 2 }, (_, k) => ({ mat: PAPER, build: (g: Geo, _c?: string, o: Readonly<Record<string, string | number | boolean>> = {}): void => { if (!o.bare) addTiny(g, (P, C) => ROOST.forEach((r, i) => { if (i % GROUPS === k % GROUPS) tiny(P, C, r.x, r.y, r.z, r.s * (k < GROUPS ? 0.92 : 1.12), r.a, k < GROUPS ? 0.12 : 0.95, r.k); })); } })),
  ],
  move: (parts, t, o) => {
    const T = since(parts, t); whole(parts).rotation.z = Math.sin(t * 0.7) * 0.008;
    for (let k = 0; k < GROUPS; k++) {
      // closed, they shiver together now and then; in the sun, one bunch after another opens and beats slowly
      const open = o.open ? T > 0.6 + k * 0.55 && Math.sin(t * 1.5 + k * 1.9) > -0.72 : Math.sin(t * 0.8 + k * 1.7) > 0.965;
      parts[1 + k]!.visible = !open; parts[1 + GROUPS + k]!.visible = open;
    }
  },
};

/** An ofrenda: marigolds, candles, bread, water and a heart in a frame. */
const ofrenda: PaperThing = {
  parts: [
    { build: g => {
      for (const [w, h, y, z, c] of [[1.16, 0.3, 0.15, 0.1, '#D9568E'], [0.86, 0.26, 0.43, -0.08, '#8E5BC4']] as const) {
        g.box(w, h, 0.26, { at: [0, y, z], c: { y: [shade(c, 0.14), c] } }, 0.012); g.box(w + 0.03, 0.03, 0.29, { at: [0, y + h / 2, z], c: '#FFF6E4' }, 0.006);
        const n = Math.round(w / 0.15); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (w / n), s = w / n / 2 - 0.004; g.extrude([[x - s, y + h / 2], [x + s, y + h / 2], [x + s, y + h / 2 - 0.1], [x, y + h / 2 - 0.15], [x - s, y + h / 2 - 0.1]], 0.008, { at: [0, 0, z + 0.14], c: ['#FFC23C', '#5FC4B0', '#FF8AC0', '#FF9A5E'][i % 4] }, 0); g.ball(1, { at: [x, y + h / 2 - 0.065, z + 0.146], s: [s * 0.4, 0.02, 0.004], c: '#FFFFFF' }, 7); }
      }
      // the arch of cempasúchil
      for (let i = 0; i <= 16; i++) { const a = Math.PI * (i / 16); marigold(g, Math.cos(a) * 0.56, 0.5 + Math.sin(a) * 0.74, 0.082, -0.12 + (i % 2) * 0.016, i % 3 ? '#FF9A24' : '#FFC02E'); }
      for (const [x, y, z] of [[-0.46, 0.35, 0.2], [0.46, 0.35, 0.2], [-0.3, 0.35, 0.22], [0.31, 0.35, 0.22]] as const) marigold(g, x, y, 0.06, z);
      g.box(0.26, 0.3, 0.02, { at: [0, 0.74, -0.06], c: '#C98F3E' }, 0.008); g.box(0.2, 0.24, 0.02, { at: [0, 0.74, -0.05], c: '#FFF6E4' }, 0.004); g.heart(0.12, 0.012, { at: [0, 0.74, -0.034], c: '#F0606A' });
      // bread and a glass of water
      g.ball(1, { at: [-0.1, 0.35, 0.16], s: [0.1, 0.06, 0.08], c: { y: ['#C97E3E', '#EDB06A'] } }, 14); for (const a of [0.5, -0.5]) g.capsule(0.014, 0.12, { at: [-0.1, 0.402, 0.17], rot: [0, 0, Math.PI / 2 + a], c: '#F7CE94' }, 6); g.ball(0.022, { at: [-0.1, 0.415, 0.17], c: '#F7CE94' }, 8);
      g.cyl(0.04, 0.034, 0.1, { at: [0.12, 0.365, 0.17], c: '#BFE8FB' }, 14);
      for (const [x, y, z, h] of CANDLES) { g.cyl(0.026, 0.026, h, { at: [x, y + h / 2, z], c: '#FFFBEE' }, 12); }
    }, mat: PAPER },
    { build: g => { for (const [x, y, z, h] of CANDLES) g.ball(1, { at: [x, y + h + 0.028, z], s: [0.014, 0.034, 0.014], c: { y: ['#FF9A2E', '#FFF6B0'] }, glow: 1 }, 8); }, mat: LIT },
    { build: g => { for (const [x, y, z, h] of CANDLES) aura(g, [x, y + h + 0.03, z + 0.02], 0.17, '#FF9A3A', 0.32); }, mat: HALO },
  ],
  move: (parts, t) => { parts[2]!.position.z = 0.01; const k = 1 + 0.012 * Math.sin(t * 11) + 0.01 * Math.sin(t * 7.3); parts[1]!.scale.y = k; parts[2]!.scale.setScalar(1); parts[2]!.position.x = 0.004 * Math.sin(t * 9); },
};
const CANDLES: readonly (readonly [number, number, number, number])[] = [[-0.33, 0.57, -0.02, 0.16], [0.33, 0.57, -0.02, 0.16], [-0.2, 0.57, 0.0, 0.1], [0.2, 0.57, 0.0, 0.1], [0.27, 0.32, 0.12, 0.12]];

export const MONARCH_PROPS: Record<string, PaperThing> = { monarch, monarch_flock: flock, milkweed, monarch_map: map, oyamel_tree: oyamel, ofrenda };
export { addTiny, tiny };
