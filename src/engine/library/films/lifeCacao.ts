/** Del cacao al chocolate: the tree with its fruits on the trunk, the pod, and every step of the beans until they are a cup of chocolate. */
import type { Geo } from '../../kit/geo';
import { TAU, clamp01, hash01, lerp, smoothstep } from '../../kit/math';
import { lighten, mix, shade, type ColorLike } from '../../kit/palette';
import { PAPER, WHITE, type PaperThing } from '../paperKit';
import { HALO, LIT, VEIL, curl, cut, strip } from '../lunaria/kit';
import { aura, leaf, paperLeaf, put, since, whole, type P2 } from './lifeKit';

const BEAN = '#8A4E32', CLAY = '#C9683E', CHOC = '#6B3A28';

/** One bean, flat almond with a line. */
export function bean(g: Geo, x: number, y: number, z: number, s: number, a: number, c: ColorLike): void {
  g.ball(1, { at: [x, y, z], rot: [0, 0, a], s: [s * 0.62, s, s * 0.42], c: { y: [mix(c, '#4A2418', 0.25), lighten(c, 0.2)] } }, 7);
}
/** A ribbed fruit of cacao that hangs from (0, 0). */
function pod(g: Geo, x: number, y: number, r: number, c: string, z: number, a = 0): void {
  const P = put([[0, -r * 1.25]], x, y, a)[0]!;
  g.taper([[x, y + r * 0.1, z], [(x + P[0]) / 2, (y + P[1]) / 2 + r * 0.35, z]], () => r * 0.12, { c: '#7A6A46' }, 4, 6);
  { const e = put([[0, -r * 0.62]], P[0], P[1], a)[0]!; g.taper([[P[0], P[1], z + r * 0.05], [e[0], e[1], z + r * 0.06], [2 * e[0] - P[0] + (P[0] - e[0]) * -0.35, 2 * e[1] - P[1] - r * 0.22, z + r * 0.06]], t => r * (0.52 * (1 - t) ** 0.8 + 0.03), { c: { y: [mix(c, '#8A2E2E', 0.28), c] } }, 8, 10); }
  for (let i = 0; i < 7; i++) { const q = -1.25 + (i / 6) * 2.5; g.ball(1, { at: [P[0] + Math.sin(q) * r * 0.42 * Math.cos(a), P[1] + Math.sin(q) * r * 0.42 * Math.sin(a), z + Math.cos(q) * r * 0.36], rot: [0, 0, a], s: [r * 0.27, r * 1.08, r * 0.26], c: { y: [mix(c, '#8A2E2E', 0.28), mix(c, '#FFE08A', 0.28)] } }, 7); }
}
const PODS: readonly (readonly [number, number, number, string, number])[] = [[-0.1, 0.62, 0.115, '#F2A02E', -0.25], [0.11, 0.8, 0.12, '#E8662E', 0.22], [-0.08, 1.06, 0.105, '#C9443E', -0.3], [0.1, 0.44, 0.095, '#A8B84A', 0.3], [0.36, 1.02, 0.1, '#F2B23A', 0.1], [-0.36, 1.0, 0.095, '#E8662E', -0.1]];
/** The cacao tree. `with`: { show } = the fruits shake one after another so they are noticed. */
const tree: PaperThing = {
  parts: [
    { build: g => {
      strip(g, [[0, 0], [-0.03, 0.4], [0.03, 0.85], [0, 1.25]], t => 0.1 * (t < 0.06 ? 1.5 - t * 8 : 1 - t * 0.35), ['#7E5E52', '#AC8A72'], 0, { edge: 0.012, n: 22 });
      strip(g, [[0.01, 0.88], [0.22, 1.08], [0.5, 1.2]], t => 0.055 * (1 - t * 0.6), '#A07E68', -0.004, { edge: 0.01, n: 12 }); strip(g, [[0.0, 0.84], [-0.22, 1.06], [-0.5, 1.16]], t => 0.055 * (1 - t * 0.6), '#A07E68', -0.004, { edge: 0.01, n: 12 });
      for (const [x, y] of [[-0.03, 0.3], [0.05, 0.62], [-0.06, 0.88], [0.24, 1.08], [-0.02, 1.12]] as const) for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; g.ball(1, { at: [x + Math.cos(a) * 0.017, y + Math.sin(a) * 0.017, 0.02], s: [0.012, 0.012, 0.005], c: '#FFE3EA' }, 7); }
      // long leaves that hang, the young ones are red
      for (let i = 0; i < 26; i++) { const u = (i + 0.5) / 26, x = lerp(-0.62, 0.62, u) + (hash01(i * 3.1) - 0.5) * 0.08, y = 1.32 + 0.24 * Math.sin(u * Math.PI) + (hash01(i * 7.7) - 0.5) * 0.12, young = i % 7 === 3; paperLeaf(g, x, y, Math.PI + (0.5 - u) * -1.7 + (hash01(i * 5.3) - 0.5) * 0.5, 0.36 + hash01(i * 2.9) * 0.1, 0.085, young ? '#E8875E' : i % 2 ? '#4FA060' : '#6FBF70', 0.012 + (i % 5) * 0.013, { edge: 0.008 }); }
      for (let i = 0; i < 13; i++) { const u = (i + 0.5) / 13, x = lerp(-0.5, 0.5, u); paperLeaf(g, x, 1.42 + 0.1 * Math.sin(u * Math.PI), (0.5 - u) * 2.2, 0.34, 0.085, i % 2 ? '#5FAE66' : '#7FCB78', -0.05 + (i % 3) * 0.014, { edge: 0.008 }); }
    }, mat: PAPER },
    ...PODS.map(([x, y, r, c, a]) => ({ mat: PAPER, at: [x, y, 0.07] as [number, number, number], build: (g: Geo): void => pod(g, 0, 0, r, c, 0, a) })),
  ],
  move: (parts, t, o) => {
    whole(parts).rotation.z = Math.sin(t * 0.8) * 0.01;
    for (let i = 1; i < parts.length; i++) { const v = o.show ? Math.max(0, Math.sin(t * 2.2 - i * 0.95)) ** 4 : 0; parts[i]!.rotation.z = Math.sin(t * 1.2 + i) * 0.03 + Math.sin(t * 22) * 0.07 * v; parts[i]!.scale.setScalar(1 + v * 0.14); }
  },
};

/** Half a pod lying down, its beans in white pulp; the lid jumps off. */
const openPod: PaperThing = {
  parts: [
    { build: g => {
      const E = (k: number, c: ColorLike | [ColorLike, ColorLike], z: number): void => { const P: P2[] = Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * TAU, x = Math.cos(a), y = Math.sin(a); return [x * 0.56 * k * (1 + 0.03 * Math.cos(a * 8)) + (x > 0.9 ? 0.04 * k : 0), 0.34 + y * 0.27 * k * (1 + 0.035 * Math.cos(a * 10))]; }); g.extrude(P, 0.02, { at: [0, 0, z], c: Array.isArray(c) ? { y: c } : c }, 0); };
      g.ball(1, { at: [0, 0.32, -0.19], s: [0.55, 0.27, 0.2], c: { y: ['#C9542E', '#F2A02E'] } }, 24);
      E(1.05, WHITE, 0.02); E(1.0, ['#E8822E', '#F7B84A'], 0.03); E(0.88, ['#F2D8A0', '#FFF0CC'], 0.042);
    }, mat: PAPER },
    { build: g => { for (let r = 0; r < 3; r++) for (let i = 0; i < (r === 1 ? 8 : 6); i++) { const n = r === 1 ? 8 : 6, x = (i - (n - 1) / 2) * 0.108, y = 0.34 + (r - 1) * 0.125; g.ball(1, { at: [x, y, 0.075], rot: [0, 0, 0.5 + hash01(i + r * 9) * 0.6], s: [0.056, 0.074, 0.042], c: { y: ['#EFE2D6', '#FFFFFF'] } }, 12); g.ball(1, { at: [x + 0.012, y + 0.004, 0.106], rot: [0, 0, 0.6], s: [0.022, 0.032, 0.014], c: '#D9A8B8' }, 8); } }, mat: PAPER },
    { build: g => { g.ball(1, { at: [0, 0, 0], s: [0.56, 0.28, 0.17], c: { fn: p => mix(Math.sin(Math.atan2(p.z, p.y) * 7) > 0 ? '#F2A02E' : '#E8822E', '#C9443E', clamp01(0.4 - p.y * 0.6)) } }, 28); g.taper([[-0.54, 0, 0], [-0.66, 0.05, 0]], () => 0.03, { c: '#7A6A46' }, 4, 7); }, mat: PAPER },
  ],
  move: (parts, t) => { const T = since(parts, t), k = smoothstep(0.5, 1.3, T); parts[2]!.position.set(lerp(0, 0.1, k), lerp(0.34, 0.86, k) + Math.sin(k * Math.PI) * 0.16, lerp(0.13, -0.14, k)); parts[2]!.rotation.z = lerp(0, 0.35, k) + Math.sin(t * 1.4) * 0.03 * k; parts[2]!.scale.setScalar(lerp(1, 0.86, k)); parts[1]!.position.y = Math.max(0, Math.sin((T - 1.2) * 5)) * 0.02 * smoothstep(3, 1.4, T); },
};

/** A tall painted vase, its mouth at the top. */
function vase(g: Geo, h: number, r: number): void {
  g.turned([[0, 0], [r * 0.92, 0], [r * 0.95, h * 0.1], [r * 0.98, h * 0.5], [r, h * 0.98], [r * 1.04, h]], { c: { y: ['#C9683E', '#EFA468'] } }, 26, 3);
  g.cyl(r * 0.9, r * 0.9, 0.012, { at: [0, h - 0.012, 0], c: CHOC }, 22);
  for (const [y, k, c] of [[0.86, 0.05, '#8E2F2A'], [0.16, 0.05, '#8E2F2A'], [0.78, 0.02, '#FFF0D0'], [0.24, 0.02, '#FFF0D0']] as const) g.cyl(r * 1.015, r * 1.015, h * k, { at: [0, h * y, 0], c }, 26, true);
  for (let i = 0; i < 6; i++) { const a = -1.25 + i * 0.5, X = Math.sin(a) * r, Z = Math.cos(a) * r; g.box(r * 0.3, h * 0.1, 0.01, { at: [X * 1.01, h * 0.5, Z * 1.01], rot: [0, a, 0], c: i % 2 ? '#2F7A8E' : '#FFF0D0' }, 0.002); g.box(r * 0.16, h * 0.26, 0.01, { at: [X, h * 0.5, Z], rot: [0, a, 0], c: i % 2 ? '#8E2F2A' : '#8E2F2A' }, 0.002); }
}
/** The drink goes from one vase to another from high up, and makes foam. */
const pour: PaperThing = {
  parts: [
    { build: g => { g.ball(1, { at: [0, 0.02, 0], s: [0.3, 0.035, 0.2], c: '#D9B27A' }, 18); vase(g, 0.44, 0.15); }, mat: PAPER },
    { build: g => { for (let i = 0; i < 15; i++) { const a = i * 2.4, r = 0.115 * Math.sqrt((i + 0.3) / 15); g.ball(0.036 + hash01(i) * 0.014, { at: [Math.cos(a) * r, 0.012, Math.sin(a) * r], c: i % 3 ? '#E2B48C' : '#F2D2B0' }, 8); } }, mat: PAPER, at: [0, 0.44, 0] },
    { build: g => vase(g, 0.4, 0.13), mat: PAPER },
    { build: g => { g.taper([[0, 0, 0], [0.012, -0.2, 0], [0.002, -0.5, 0]], t => 0.03 - t * 0.009, { c: '#8A4E32' }, 10, 8); }, mat: PAPER },
  ],
  move: (parts, t) => {
    const up = parts[2]!, lift = 0.05 * Math.sin(t * 1.1), a = 1.95 + 0.05 * Math.sin(t * 1.7);
    // its mouth stays over the other vase
    const mx = 0.02, my = 1.08 + lift, L = 0.4, R = 0.13; up.rotation.z = a; up.position.set(mx + Math.sin(a) * L + Math.cos(a) * R, my - Math.cos(a) * L + Math.sin(a) * R, 0);
    parts[3]!.position.set(mx, my, 0); parts[3]!.scale.set(1 + 0.12 * Math.sin(t * 13), (my - 0.45) / 0.5, 1);
    const f = parts[1]!; f.scale.setScalar(1 + 0.08 * Math.sin(t * 5)); f.position.y = 0.44 + 0.01 * Math.sin(t * 6);
  },
};
/** What the drink had long ago: corn, dried chillies, flowers and vanilla, on a leaf round a painted bowl. */
const spices: PaperThing = {
  parts: [
    { build: g => {
      paperLeaf(g, -0.62, 0.03, -1.52, 1.24, 0.2, '#6FBF70', -0.06);
      g.turned([[0, 0.05], [0.14, 0.06], [0.23, 0.16], [0.25, 0.28], [0.26, 0.29]], { c: { y: ['#B5542E', '#EFA468'] } }, 26, 3); g.cyl(0.235, 0.235, 0.02, { at: [0, 0.278, 0], c: CHOC }, 24); for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 0.2 * Math.sqrt((i + 0.3) / 12); g.ball(0.034, { at: [Math.cos(a) * r, 0.295, Math.sin(a) * r], c: i % 3 ? '#E2B48C' : '#F2D2B0' }, 8); }
      for (let i = 0; i < 9; i++) { const a = -1.3 + i * 0.325; g.box(0.05, 0.05, 0.01, { at: [Math.sin(a) * 0.243, 0.2, Math.cos(a) * 0.243], rot: [0, a, Math.PI / 4], c: i % 2 ? '#2F7A8E' : '#FFF0D0' }, 0.002); }
      // corn
      g.ball(1, { at: [-0.42, 0.24, 0], rot: [0, 0, 0.25], s: [0.085, 0.2, 0.075], c: '#F7C23C' }, 14); for (let r = 0; r < 8; r++) for (let i = 0; i < 4; i++) { const [x, y] = put([[(i - 1.5) * 0.034, (r - 3.5) * 0.042]], -0.42, 0.24, 0.25)[0]!; g.ball(0.02, { at: [x, y, 0.066 - Math.abs(i - 1.5) * 0.012 - Math.abs(r - 3.5) * 0.003], c: (r + i) % 3 ? '#FFD04A' : '#FFE79A' }, 6); }
      for (const s of [-1, 1]) paperLeaf(g, -0.4 + s * 0.02, 0.06, 0.25 - s * 0.45, 0.32, 0.06, '#9BD08A', s > 0 ? 0.03 : -0.02, { edge: 0.007 });
      // chillies
      for (const [x, a] of [[0.38, -0.3], [0.48, -0.62], [0.32, 0.05]] as const) { const [tx, ty] = put([[0, 0.3]], x, 0.06, a)[0]!; g.taper([[x, 0.05, 0.05], [(x + tx) / 2 + 0.02, ty * 0.55, 0.06], [tx, ty, 0.05]], t => 0.012 + 0.03 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.05)), { c: { y: ['#A82A24', '#D9483A'] } }, 10, 8); g.taper([[tx, ty, 0.05], [tx + 0.01, ty + 0.05, 0.05]], () => 0.01, { c: '#7FA85A' }, 3, 5); }
      for (const [x, y] of [[0.58, 0.08], [0.17, 0.05], [-0.2, 0.05]] as const) for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; g.ball(1, { at: [x + Math.cos(a) * 0.032, y + Math.sin(a) * 0.028, 0.16], s: [0.026, 0.024, 0.01], c: '#FFF3D0' }, 8); if (i === 4) g.ball(0.014, { at: [x, y, 0.17], c: '#F7B23C' }, 7); }
    }, mat: PAPER },
  ],
};

/** The old market: on one mat the beans, on the other what they buy; they change places. */
const market: PaperThing = {
  parts: [
    { build: g => { for (const s of [-1, 1]) { const P: P2[] = [[-0.3, 0], [0.3, 0], [0.24, 0.2], [-0.24, 0.2]]; cut(g, P.map(([x, y]): P2 => [x + s * 0.38, y]), ['#D9A85E', '#F0CC8A'], -0.02, { edge: 0.012 }); for (let i = 0; i < 7; i++) g.box(0.5 - i * 0.012, 0.006, 0.004, { at: [s * 0.38, 0.02 + i * 0.026, -0.012], c: i % 2 ? '#C48E48' : '#E8BC74' }, 0); } }, mat: PAPER },
    { build: g => { for (const [x, y, a] of [[-0.1, 0.05, 0.4], [0.02, 0.06, -0.3], [0.13, 0.05, 0.9], [-0.03, 0.14, 0.1], [0.09, 0.14, -0.6], [0.03, 0.21, 0.5]] as const) bean(g, x, y + 0.02, 0.05 + y * 0.1, 0.075, a, BEAN); }, mat: PAPER },
    { build: g => { // an avocado and a tomato
      g.turned([[0, 0], [0.09, 0.02], [0.125, 0.11], [0.1, 0.22], [0.045, 0.3], [0, 0.31]], { at: [-0.1, 0.0, 0.04], c: { y: ['#3F7A4A', '#7FB45E'] } }, 18, 4);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.ball(1, { at: [0.12 + Math.sin(a) * 0.05, 0.1, 0.06 + Math.cos(a) * 0.045], s: [0.075, 0.09, 0.07], c: { y: ['#D9382E', '#F2664A'] } }, 11); } for (let i = 0; i < 5; i++) g.blade([[0.12, 0.185, 0.06], [0.12 + Math.sin(i * 1.26) * 0.04, 0.198, 0.06 + Math.cos(i * 1.26) * 0.04], [0.12 + Math.sin(i * 1.26) * 0.075, 0.18, 0.06 + Math.cos(i * 1.26) * 0.075]], u => 0.014 * (1 - u * 0.6), 0.004, { c: '#5FA85C' }, 4);
    }, mat: PAPER },
  ],
  move: (parts, t) => { const u = (t % 6) / 6, k = smoothstep(0.2, 0.36, u) - smoothstep(0.72, 0.88, u), h = Math.sin(k * Math.PI); parts[1]!.position.set(lerp(-0.38, 0.38, k), h * 0.34, 0.03); parts[2]!.position.set(lerp(0.38, -0.38, k), h * 0.12, 0.09); },
};

// ───────────────────────────── from the bean to the cup ─────────────────────────────

/** A wooden box where the beans rest under banana leaves and turn brown. */
const box: PaperThing = {
  parts: [
    { build: g => { for (let i = 0; i < 3; i++) g.box(0.92, 0.12, 0.05, { at: [0, 0.08 + i * 0.13, 0.2], c: i % 2 ? '#C98F5E' : '#D9A270' }, 0.008); for (const s of [-1, 1]) { g.box(0.05, 0.42, 0.44, { at: [s * 0.46, 0.22, 0], c: '#B57C4E' }, 0.008); g.box(0.07, 0.44, 0.03, { at: [s * 0.36, 0.22, 0.235], c: '#A86C42' }, 0.006); } g.box(0.92, 0.4, 0.05, { at: [0, 0.22, -0.2], c: '#A86C42' }, 0.008); g.box(0.88, 0.3, 0.36, { at: [0, 0.17, 0], c: '#7A4A34' }, 0.01); }, mat: PAPER },
    ...['#F2E2D2', '#B5704A'].map(c => ({ mat: PAPER, build: (g: Geo): void => { for (let i = 0; i < 44; i++) bean(g, ((i % 11) - 5) * 0.077 + (hash01(i * 3.1) - 0.5) * 0.03, 0.36 + hash01(i * 7.1) * 0.05 + (i < 22 ? 0 : 0.02), -0.13 + Math.floor(i / 11) * 0.09, 0.056, hash01(i) * 3, c); } })),
    { build: g => { for (const [x, a, L, z] of [[-0.5, -1.35, 0.98, 0.06], [0.5, 1.3, 0.96, 0.1], [-0.42, -1.62, 0.9, 0.14]] as const) paperLeaf(g, x, 0.0, a, L, 0.13, a > 0 ? '#6FBF70' : '#5FAE66', z, { mid: 0.5, edge: 0.01 }); }, mat: PAPER },
    { build: g => { for (const [x, s, d] of [[-0.2, 0.1, 1], [0.12, 0.12, -1], [0.3, 0.08, 1]] as const) curl(g, x, 0.1, s, d as 1 | -1, '#FFF6E8', 0.1, 1.2); }, mat: VEIL },
  ],
  move: (parts, t) => { const T = since(parts, t), k = smoothstep(0.8, 3.6, T); parts[1]!.position.y = -k * 0.09; parts[2]!.position.y = lerp(-0.09, 0, k); parts[3]!.position.y = 0.45 + 0.012 * Math.sin(t * 1.6) + (1 - smoothstep(0.1, 0.9, T)) * 0.4; parts[3]!.rotation.z = (1 - smoothstep(0.1, 0.9, T)) * 0.2; const u = (t * 0.22) % 1; parts[4]!.position.y = 0.55 + u * 0.35; parts[4]!.scale.setScalar(smoothstep(0, 0.25, u) * smoothstep(1, 0.7, u) + 0.001); },
};
/** Beans in the sun on a woven mat, and a wooden rake that turns them. */
const petate: PaperThing = {
  parts: [
    { build: g => {
      const q: [number, number, number] = [-0.95, 0, 0], M = (x: number, y: number, z: number): [number, number, number] => [x, 0.33 + y * Math.cos(0.95) + z * Math.sin(0.95), -y * Math.sin(0.95) + z * Math.cos(0.95)];
      g.box(1.34, 0.98, 0.016, { at: M(0, 0, -0.012), rot: q, c: WHITE }, 0.004); g.box(1.28, 0.92, 0.02, { at: M(0, 0, 0), rot: q, c: '#E2B674' }, 0.004);
      for (let i = 0; i < 12; i++) for (let j = 0; j < 9; j++) if ((i + j) % 2) g.box(0.1, 0.095, 0.004, { at: M(-0.585 + i * 0.1065, -0.41 + j * 0.102, 0.011), rot: q, c: '#D0A05C' }, 0);
      for (let i = 0; i < 77; i++) { const x = ((i % 11) - 5) * 0.108 + (hash01(i * 3.1) - 0.5) * 0.045, y = (Math.floor(i / 11) - 3) * 0.118 + (hash01(i * 7.3) - 0.5) * 0.045, p = M(x, y, 0.03); g.ball(1, { at: p, rot: [-0.95, 0, hash01(i * 1.9) * 3], s: [0.03, 0.046, 0.022], c: { y: ['#8E4E30', mix('#B5704A', '#D9986A', hash01(i * 4.7))] } }, 8); }
    }, mat: PAPER },
    { build: g => { g.box(0.36, 0.05, 0.05, { at: [0, 0.03, 0], c: '#A86C42' }, 0.01); for (let i = 0; i < 6; i++) g.box(0.02, 0.07, 0.02, { at: [-0.15 + i * 0.06, 0, 0], c: '#8E5836' }, 0); g.taper([[0, 0.04, 0], [0.06, 0.4, 0.12], [0.12, 0.72, 0.22]], () => 0.017, { c: '#D9A270' }, 6, 7); }, mat: PAPER },
  ],
  move: (parts, t) => { const u = 0.5 + 0.5 * Math.sin(t * 1.1); parts[1]!.position.set(0.28 + 0.12 * Math.sin(t * 0.4), lerp(0.26, 0.46, u), lerp(0.2, -0.06, u)); parts[1]!.rotation.x = 0.1 * Math.cos(t * 1.1); },
};
/** Flames in card. */
export function flames(g: Geo, w: number, h: number): void {
  for (const [x, k, c, z] of [[-0.55, 0.62, '#FF8A2E', 0], [0.55, 0.66, '#FF8A2E', 0], [0, 1, '#FF7A22', -0.004], [-0.28, 0.6, '#FFC24A', 0.01], [0.28, 0.56, '#FFC24A', 0.01], [0, 0.6, '#FFE68A', 0.016]] as const) g.extrude(put(leaf(h * k, w * 0.27 * (k + 0.25), 0.3, 7), x * w, 0), 0.008, { at: [0, 0, z], c, glow: 0.8 }, 0);
}
/** A clay griddle on the fire: the beans jump and it smells good. */
const comal: PaperThing = {
  parts: [
    { build: g => {
      for (const [x, z] of [[-0.36, 0.08], [0.36, 0.08], [0, -0.2]] as const) g.ball(1, { at: [x, 0.12, z], s: [0.13, 0.14, 0.12], c: { y: ['#7E7486', '#B0A6B4'] } }, 12);
      for (const [x, a] of [[-0.12, 1.3], [0.14, -1.2]] as const) g.capsule(0.03, 0.4, { at: [x, 0.05, 0.12], rot: [0, 0, a], c: '#8E5A3E' }, 8);
      g.turned([[0, 0.25], [0.3, 0.26], [0.5, 0.33], [0.53, 0.36], [0.49, 0.35], [0.3, 0.3], [0, 0.29]], { c: { y: ['#8E4A34', '#C9764E'] } }, 34, 2);
    }, mat: PAPER },
    { build: g => flames(g, 0.22, 0.24), mat: LIT, at: [0, 0.03, 0.16] },
    ...[0, 1, 2].map(k => ({ mat: PAPER, build: (g: Geo): void => { for (let i = k; i < 27; i += 3) { const a = i * 2.4, r = 0.4 * Math.sqrt((i + 0.4) / 27); g.ball(1, { at: [Math.cos(a) * r, 0.345, Math.sin(a) * r], rot: [0.3, a, 0.4], s: [0.05, 0.03, 0.034], c: { y: ['#5A2E20', '#9A5A3A'] } }, 8); } } })),
    { build: g => { for (const [x, s, d] of [[-0.2, 0.11, 1], [0.1, 0.14, -1], [0.28, 0.09, 1]] as const) curl(g, x, 0.0, s, d as 1 | -1, '#FFF3E2', 0.05, 1.3); }, mat: VEIL },
    { build: g => aura(g, [0, 0.14, 0.2], 0.42, '#FF7A1E', 0.22), mat: HALO },
  ],
  move: (parts, t) => {
    parts[1]!.scale.set(1, 1 + 0.12 * Math.sin(t * 9) + 0.08 * Math.sin(t * 14), 1);
    for (let k = 0; k < 3; k++) { const v = Math.max(0, Math.sin(t * 5.2 + k * 2.1)); parts[2 + k]!.position.y = v * v * 0.085; parts[2 + k]!.rotation.y = 0.05 * Math.sin(t * 2 + k); }
    const u = (t * 0.25) % 1; parts[5]!.position.y = 0.5 + u * 0.45; parts[5]!.scale.setScalar(smoothstep(0, 0.25, u) * smoothstep(1, 0.65, u) + 0.001); parts[6]!.scale.setScalar(1); parts[6]!.position.z = 0.01 * Math.sin(t * 8);
  },
};
/** The metate: a sloping stone on three legs, and the long stone that goes up and down until the beans are a paste. */
const SLOPE = 0.3;
const metate: PaperThing = {
  parts: [
    { build: g => {
      // seen from its side: high on the left, low on the right
      const S = (u: number, v: number): P2 => put([[u, v]], 0, 0.4, -SLOPE)[0]!, slab: P2[] = [S(-0.56, -0.05), S(0.56, -0.05), S(0.58, 0.04), S(0.3, 0.02), S(-0.3, 0.02), S(-0.58, 0.05)];
      g.extrude(slab, 0.42, { c: { y: ['#6E6676', '#A89EAC'] } }, 0.014);
      for (const [u, l, z] of [[-0.42, 0.44, 0.1], [0.34, 0.2, 0.13], [0.34, 0.2, -0.13], [-0.42, 0.44, -0.1]] as const) { const [x, y] = S(u, -0.04); g.cyl(0.055, 0.035, l, { at: [x, y - l / 2 + 0.02, z], c: { y: ['#5E5666', '#8E8494'] } }, 10); }
      for (let i = 0; i < 26; i++) { const [x, y] = S(lerp(-0.5, 0.5, hash01(i * 3.3)), 0.022); g.ball(1, { at: [x, y, lerp(-0.18, 0.18, hash01(i * 7.7))], s: [0.012, 0.006, 0.012], c: '#7E7486' }, 5); }
      paperLeaf(g, 0.36, 0.015, -1.45, 0.5, 0.14, '#6FBF70', 0.2);
    }, mat: PAPER },
    { build: g => { for (let i = 0; i < 16; i++) { const p = put([[lerp(-0.5, -0.22, hash01(i * 3.1)), 0.06 + (i % 3) * 0.03]], 0, 0.4, -SLOPE)[0]!; bean(g, p[0], p[1], lerp(-0.14, 0.16, hash01(i * 5.3)), 0.05, hash01(i * 9.1) * 3, BEAN); } }, mat: PAPER },
    { build: g => { const P = put([[-0.02, 0.025]], 0, 0.4, -SLOPE)[0]!; g.ball(1, { at: [P[0], P[1], 0.02], rot: [0, 0, -SLOPE], s: [0.24, 0.022, 0.16], c: { y: ['#4E2418', '#8A4A30'] } }, 16); }, mat: PAPER },
    { build: g => { const P = put([[0.5, 0.03]], 0, 0.4, -SLOPE)[0]!; g.ball(1, { at: [P[0], P[1], 0.04], s: [0.09, 0.035, 0.13], c: '#6B3420' }, 14); g.taper([[P[0] + 0.06, P[1], 0.08], [P[0] + 0.1, P[1] - 0.09, 0.09], [P[0] + 0.1, 0.06, 0.1]], () => 0.026, { c: '#7A3E28' }, 8, 7); }, mat: PAPER },
    { build: g => { g.ball(1, { at: [0.62, 0.05, 0.14], s: [0.15, 0.06, 0.1], c: { y: ['#4E2418', '#8A4A30'] } }, 16); }, mat: PAPER },
    { build: g => { g.capsule(0.062, 0.52, { at: [0, 0, 0], rot: [Math.PI / 2, 0, 0], c: { y: ['#8E8494', '#C2B8C6'] } }, 14); }, mat: PAPER },
  ],
  move: (parts, t) => {
    const T = since(parts, t), k = smoothstep(0.6, 4.2, T), u = lerp(-0.26, 0.4, 0.5 + 0.5 * Math.sin(t * 3)), p = put([[u, 0.085]], 0, 0.4, -SLOPE)[0]!;
    parts[5]!.position.set(p[0], p[1], 0); parts[5]!.rotation.z = Math.sin(t * 3) * 0.3 - SLOPE;
    parts[1]!.scale.setScalar(1); parts[1]!.visible = k < 0.96; parts[1]!.position.set(-0.0 + k * 0.06, -k * 0.045, 0);
    parts[2]!.scale.set(lerp(0.2, 1, k), 1, 1); parts[3]!.scale.y = parts[3]!.scale.x = smoothstep(0.35, 0.8, k) + 0.001; parts[3]!.visible = k > 0.35; const q = smoothstep(0.7, 1, k); parts[4]!.scale.set(q + 0.001, q + 0.001, 1); parts[4]!.position.set((1 - q) * 0.62, 0, 0);
  },
};

/** Round tablets of chocolate with cinnamon and sugar. */
const tablets: PaperThing = {
  parts: [
    { build: g => {
      g.box(1.2, 0.05, 0.5, { at: [0, 0.03, 0], c: { y: ['#C98F5E', '#E2B07E'] } }, 0.012);
      const disc = (x: number, y: number, z: number, r: number, tilt: number): void => { g.cyl(r, r, 0.05, { at: [x, y, z], rot: [tilt, 0, 0], c: { y: ['#5A2E20', '#8A5236'] } }, 26); g.cyl(r * 0.9, r * 0.9, 0.054, { at: [x, y, z], rot: [tilt, 0, 0], c: '#7A4630' }, 24); for (const a of [0, Math.PI / 2]) g.box(r * 1.7, 0.058, 0.012, { at: [x, y, z], rot: [tilt, a, 0], c: '#5A2E20' }, 0); };
      for (let i = 0; i < 3; i++) disc(-0.3, 0.085 + i * 0.055, 0, 0.2, 0); disc(0.14, 0.24, 0.04, 0.19, 1.25);
      for (const [x, z, a] of [[0.44, 0.08, 0.2], [0.5, 0.0, -0.15]] as const) { g.capsule(0.03, 0.34, { at: [x, 0.09, z], rot: [Math.PI / 2, 0, a], c: '#B5703E' }, 9); g.ball(0.016, { at: [x + Math.sin(a) * 0.2, 0.09, z + 0.2], c: '#7A4630' }, 7); }
      for (let i = 0; i < 12; i++) g.box(0.022, 0.022, 0.022, { at: [lerp(-0.05, 0.36, hash01(i * 3.1)), 0.068, lerp(0.14, 0.23, hash01(i * 7.3))], rot: [0, hash01(i) * 2, 0], c: '#FFFFFF' }, 0);
    }, mat: PAPER },
  ],
};
/** A clay jug where the molinillo turns between two hands and lifts the foam. */
const molinillo: PaperThing = {
  parts: [
    { build: g => {
      g.turned([[0, 0], [0.2, 0.01], [0.3, 0.14], [0.31, 0.27], [0.22, 0.42], [0.19, 0.52], [0.23, 0.58]], { c: { y: ['#A84E2E', '#DE8A56'] } }, 28, 4);
      g.taper([[0.24, 0.48, 0], [0.42, 0.42, 0], [0.4, 0.24, 0], [0.29, 0.18, 0]], () => 0.034, { c: CLAY }, 14, 8);
      for (let i = 0; i < 7; i++) { const a = -1.2 + i * 0.4, X = Math.sin(a) * 0.305, Z = Math.cos(a) * 0.305; for (let k = 0; k < 4; k++) g.ball(1, { at: [X + Math.cos(k * 1.57 + 0.78) * 0.02, 0.23 + Math.sin(k * 1.57 + 0.78) * 0.022, Z], s: [0.016, 0.016, 0.008], c: '#FFF0D0' }, 6); }
    }, mat: PAPER },
    { build: g => { for (let i = 0; i < 20; i++) { const a = i * 2.4, r = 0.18 * Math.sqrt((i + 0.3) / 20); g.ball(0.045 + hash01(i) * 0.022, { at: [Math.cos(a) * r, 0, Math.sin(a) * r], c: i % 3 ? '#D9A47C' : '#F0CDA8' }, 9); } }, mat: PAPER },
    { build: g => {
      g.cyl(0.02, 0.024, 0.86, { at: [0, 0.86, 0], c: { y: ['#C98F5E', '#EBC296'] } }, 12); g.ball(0.04, { at: [0, 1.3, 0], c: '#A86C42' }, 10);
      for (const [y, r] of [[0.7, 0.045], [0.8, 0.055], [0.9, 0.045]] as const) { g.cyl(r, r, 0.035, { at: [0, y, 0], c: '#B57C4E' }, 14); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; g.box(0.012, 0.037, 0.012, { at: [Math.cos(a) * r, y, Math.sin(a) * r], rot: [0, -a, 0], c: '#7A4630' }, 0); } }
      for (const s of [0, 1, 2]) g.ring(0.034, 0.008, { at: [0.0, 1.0 + s * 0.06, 0], c: ['#E8705E', '#5FC4B0', '#FFC23C'][s]! }, 14, 5);
    }, mat: PAPER },
    { build: g => { for (const [x, s, d] of [[-0.12, 0.1, 1], [0.12, 0.12, -1]] as const) curl(g, x, 0, s, d as 1 | -1, '#FFF6E8', 0.12, 1.3); }, mat: VEIL },
  ],
  move: (parts, t) => { const T = since(parts, t), k = smoothstep(0.4, 3, T); parts[2]!.rotation.y = Math.sin(t * 7) * 2.6; parts[2]!.rotation.z = Math.sin(t * 2) * 0.03; parts[1]!.position.y = lerp(0.46, 0.585, k); parts[1]!.scale.setScalar(lerp(0.8, 1.15, k) + 0.03 * Math.sin(t * 6)); parts[1]!.rotation.y = Math.sin(t * 7) * 0.3; const u = (t * 0.25) % 1; parts[3]!.position.y = 0.75 + u * 0.4; parts[3]!.scale.setScalar(smoothstep(0, 0.25, u) * smoothstep(1, 0.65, u) + 0.001); },
};
/** A clay mug full of chocolate, with foam and steam. */
const mug: PaperThing = {
  parts: [
    { build: (g, c = CLAY) => { g.turned([[0, 0], [0.17, 0.01], [0.22, 0.12], [0.215, 0.3], [0.225, 0.34]], { c: { y: [shade(c, 0.12), mix(c, '#FFD9A8', 0.3)] } }, 24, 4); g.hoop(0.09, 0.026, { at: [0.25, 0.18, 0], c }, 18, 8); for (let i = 0; i < 6; i++) { const a = -1.1 + i * 0.44; g.ball(1, { at: [Math.sin(a) * 0.222, 0.2, Math.cos(a) * 0.222], s: [0.022, 0.022, 0.01], c: '#FFF0D0' }, 7); } g.cyl(0.2, 0.2, 0.02, { at: [0, 0.31, 0], c: CHOC }, 20); for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 0.15 * Math.sqrt((i + 0.3) / 13); g.ball(0.034, { at: [Math.cos(a) * r, 0.325, Math.sin(a) * r], c: i % 3 ? '#D9A47C' : '#F0CDA8' }, 7); } }, mat: PAPER },
    { build: g => { for (const [x, s, d] of [[-0.06, 0.08, 1], [0.1, 0.09, -1]] as const) curl(g, x, 0, s, d as 1 | -1, '#FFF6E8', 0.04, 1.2); }, mat: VEIL },
  ],
  move: (parts, t) => { const u = (t * 0.28) % 1; parts[1]!.position.y = 0.42 + u * 0.3; parts[1]!.scale.setScalar(smoothstep(0, 0.25, u) * smoothstep(1, 0.65, u) + 0.001); },
};

export const CACAO_PROPS: Record<string, PaperThing> = { cacao_tree: tree, cacao_pod: openPod, cacao_pour: pour, cacao_spices: spices, cacao_market: market, cacao_box: box, cacao_petate: petate, comal, metate, chocolate_tablets: tablets, molinillo, clay_mug: mug };
