/**
 * Pociones de Mora: the shapes that several places share — the four bottles (items, the shelf in the
 * casita, Mora's table, the brewing scene) and the cauldron (Mora's clearing, the casita, the scene).
 */
import { Geo, type V3 } from '../kit/geo';
import { lighten, mix, shade, type ColorLike } from '../kit/palette';

export type BottleKind = 0 | 1 | 2 | 3;
export const IRON = '#574A82';
const CORK = '#D9A66B', GLASS = '#EAF6FF';

/** How tall each bottle is, cork included (model units before scaling). */
export const BOTTLE_H: Record<BottleKind, number> = { 0: 0.4, 1: 0.43, 2: 0.4, 3: 0.42 };

/**
 * A corked bottle, base at y = 0, front +z, about 0.4 tall. `c` = [deep, light, sparkle]: the brew goes
 * from deep at the bottom to light at the top. Shapes: 0 round, 1 drop, 2 heart, 3 star.
 */
export function bottle(kind: BottleKind, c: [ColorLike, ColorLike, ColorLike], o: { tag?: boolean; glow?: number } = {}): Geo {
  const g = new Geo();
  const [deep, light, spark] = c, glow = o.glow ?? 0.35;
  const brew = { y: [shade(deep, 0.06), mix(deep, light, 0.72)] as [ColorLike, ColorLike], pow: 1.25 };
  let top = 0.24, neck = 0.045, z = 0.13;
  if (kind === 0) {
    g.turned([[0, 0.004], [0.07, 0.006], [0.118, 0.045], [0.142, 0.115], [0.125, 0.185], [0.075, 0.232], [0.046, 0.25], [0, 0.252]], { c: brew, glow }, 20, 3);
    g.ring(0.138, 0.008, { at: [0, 0.128, 0], c: lighten(light, 0.3), glow }, 24, 6);
  } else if (kind === 1) {
    g.turned([[0, 0.004], [0.085, 0.008], [0.128, 0.05], [0.132, 0.1], [0.1, 0.17], [0.062, 0.232], [0.045, 0.28], [0, 0.282]], { c: brew, glow }, 20, 3);
    g.ring(0.121, 0.008, { at: [0, 0.128, 0], c: lighten(light, 0.3), glow }, 24, 6);
    top = 0.27; z = 0.128;
  } else if (kind === 2) {
    g.heart(0.158, 0.115, { at: [0, 0.128, 0], c: brew, glow });
    g.cyl(0.075, 0.085, 0.02, { at: [0, 0.01, 0], c: lighten(light, 0.1) }, 16);
    neck = 0.04; z = 0.088; top = 0.225;
  } else {
    g.star(0.165, 0.12, { at: [0, 0.145, 0], c: brew, glow }, 5, 0.6, 0.26);
    g.cyl(0.078, 0.088, 0.02, { at: [0, 0.01, 0], c: lighten(light, 0.1) }, 16);
    neck = 0.038; z = 0.088; top = 0.265;
  }
  // neck, lip, cork
  g.cyl(neck * 0.92, neck * 1.05, 0.055, { at: [0, top + 0.018, 0], c: GLASS }, 14);
  g.ring(neck * 1.06, 0.0095, { at: [0, top + 0.046, 0], c: '#FFFFFF' }, 18, 6);
  g.cyl(neck * 1.02, neck * 0.84, 0.056, { at: [0, top + 0.078, 0], c: { y: [shade(CORK, 0.2), lighten(CORK, 0.12)] } }, 12);
  // light on the glass, and the sparkle of the brew
  const heart = kind === 2;
  g.ball(1, { at: heart ? [-0.045, 0.165, z * 0.82] : [-0.062, 0.158, z * 0.88], rot: [0, -0.35, 0.35], s: [0.0125, heart ? 0.027 : 0.036, 0.006], c: '#FFFFFF', glow: 0.5 }, 8);
  if (!heart) g.ball(1, { at: [-0.072, 0.108, z * 0.88], s: [0.009, 0.011, 0.006], c: '#FFFFFF', glow: 0.5 }, 6);
  const dots: V3[] = heart ? [[0.036, 0.145, 0.0115], [0.004, 0.118, 0.0085], [0.05, 0.178, 0.0075], [0.012, 0.082, 0.007]] : [[0.045, 0.085, 0.0125], [0.012, 0.15, 0.0085], [0.07, 0.14, 0.0075], [-0.02, 0.06, 0.0075]];
  for (const [x, y, r] of dots) g.ball(r, { at: [x, y, z * (1 - Math.abs(x) * (heart ? 0.4 : 1.6))], c: spark, glow: 0.9 }, 7);
  // a thread with two little leaves and a berry, Mora's mark
  if (o.tag !== false) {
    g.ring(neck * 1.12, 0.0062, { at: [0, top + 0.008, 0], c: '#7FC98C' }, 16, 5);
    for (const s of [-1, 1]) g.ball(1, { at: [neck * 0.6 + s * 0.017, top - 0.004, neck * 1.05], rot: [0, 0, s * -0.9], s: [0.0085, 0.02, 0.005], c: s < 0 ? '#8FD48A' : '#6FBF85' }, 7);
    g.ball(0.0125, { at: [neck * 0.6, top - 0.013, neck * 1.05 + 0.007], c: '#D9568A' }, 8);
  }
  return g;
}

/** Where the brew lies in a cauldron built with `cauldronPot` (same units). */
export const POT = { y: 0.8, r: 0.56 };

/**
 * The cauldron: a round iron belly on three feet, a thick lip, two rings to hold it and a moon with a
 * star on its front (+z). Rim at y ≈ 0.88, radius ≈ 0.63. The brew itself is not included.
 */
export function cauldronPot(iron: ColorLike = IRON, brass: ColorLike = '#FFD25E'): Geo {
  const g = new Geo();
  const hi = lighten(iron, 0.2), lo = shade(iron, 0.22);
  g.turned([[0, 0.12], [0.3, 0.125], [0.52, 0.22], [0.655, 0.4], [0.67, 0.56], [0.6, 0.72], [0.565, 0.8]], { c: { y: [lo, hi], pow: 0.9 } }, 34, 4);
  g.turned([[0.565, 0.8], [0.6, 0.795], [0.655, 0.825], [0.665, 0.865], [0.63, 0.9], [0.58, 0.895], [0.555, 0.86], [0.55, 0.78], [0.545, 0.7]], { c: { y: [iron, lighten(iron, 0.34)] } }, 34, 3);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.55;
    g.taper([[Math.sin(a) * 0.36, 0.22, Math.cos(a) * 0.36], [Math.sin(a) * 0.46, 0.1, Math.cos(a) * 0.46], [Math.sin(a) * 0.51, 0.03, Math.cos(a) * 0.51]], t => 0.095 - t * 0.03, { c: { y: [shade(iron, 0.3), iron] } }, 6, 9);
    g.ball(0.078, { at: [Math.sin(a) * 0.52, 0.045, Math.cos(a) * 0.52], s: [1, 0.62, 1], c: lo }, 10);
  }
  for (const s of [-1, 1]) {
    g.ball(0.06, { at: [s * 0.665, 0.62, 0], c: lighten(iron, 0.28) }, 9);
    g.hoop(0.105, 0.021, { at: [s * 0.71, 0.53, 0], rot: [0, Math.PI / 2, 0], c: brass }, 16, 7);
  }
  // moon and star on the belly
  const moon: [number, number][] = [];
  for (let i = 0; i <= 10; i++) { const a = -2.1 + (i / 10) * 4.2; moon.push([-Math.cos(a) * 0.17, Math.sin(a) * 0.17]); }
  for (let i = 10; i >= 0; i--) { const a = -1.9 + (i / 10) * 3.8; moon.push([-Math.cos(a) * 0.138 + 0.073, Math.sin(a) * 0.136]); }
  const face: { rot: V3; at: V3 } = { rot: [0.05, 0, 0.35], at: [-0.03, 0.52, 0.65] };
  g.extrude(moon, 0.02, { ...face, c: { y: [shade(brass, 0.12), lighten(brass, 0.2)] }, glow: 0.35 }, 0.008, 2);
  g.star(0.068, 0.03, { at: [0.115, 0.55, 0.655], rot: [0.05, 0.1, 0.2], c: lighten(brass, 0.3), glow: 0.5 });
  // a soft light on the iron
  g.ball(1, { at: [-0.36, 0.62, 0.512], rot: [0.1, -0.6, 0.35], s: [0.035, 0.1, 0.012], c: lighten(iron, 0.55) }, 8);
  return g;
}

/** A long wooden spoon: bowl at the bottom (y = 0), handle up along +y, length `len`. */
export function spoon(len = 1.15, wood: ColorLike = '#C98E5E'): Geo {
  const g = new Geo();
  g.ball(1, { at: [0, 0.09, 0], s: [0.105, 0.13, 0.045], c: { y: [shade(wood, 0.16), wood] } }, 14);
  g.ball(1, { at: [0, 0.095, 0.03], s: [0.076, 0.098, 0.025], c: shade(wood, 0.24) }, 12);
  g.taper([[0, 0.2, 0], [0.008, len * 0.6, 0], [0, len, 0]], t => 0.027 - t * 0.004, { c: { y: [wood, lighten(wood, 0.14)] } }, 8, 8);
  g.ball(0.036, { at: [0, len + 0.01, 0], c: lighten(wood, 0.2) }, 9);
  g.ring(0.03, 0.009, { at: [0, len - 0.09, 0], c: '#D9568A' }, 12, 5);
  return g;
}

/** A ring of foam round the edge of a brew: radius r, at y = 0. */
export function foam(r: number, c: ColorLike, n = 18): Geo {
  const g = new Geo();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, k = 0.5 + 0.5 * Math.abs(Math.sin(i * 2.7 + 0.6));
    const rr = r - 0.02 - 0.035 * Math.abs(Math.sin(i * 1.9));
    g.ball(0.034 + 0.034 * k, { at: [Math.sin(a) * rr, 0.004, Math.cos(a) * rr], s: [1, 0.55, 1], c: lighten(c, 0.35 + 0.3 * k), glow: 0.4 }, 8);
  }
  return g;
}

const STONES = '#CFC6DE', LOG = '#A9714B', LOG_D = '#7E5238';

/** What Mora's big cauldron stands on: a ring of stones, crossed logs and embers. Radius ≈ 0.95. */
export function cauldronHearth(): Geo {
  const g = new Geo(), TAU = Math.PI * 2;
  for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU; g.ball(0.15 + (i % 3) * 0.022, { at: [Math.sin(a) * 0.78, 0.075, Math.cos(a) * 0.78], rot: [0, a, 0], s: [1.2, 0.72, 1], c: { y: [shade(STONES, 0.26), i % 2 ? STONES : lighten(STONES, 0.24)] } }, 11); }
  g.disc(0.72, { at: [0, 0.012, 0], c: '#8E7FA6' }, 20);
  for (const [a, x, z] of [[0.35, 0.1, 0.28], [1.5, -0.16, 0.2], [2.4, 0.2, 0.02], [0.9, -0.05, -0.2]] as V3[]) g.cyl(0.062, 0.062, 0.72, { at: [x, 0.09, z], rot: [Math.PI / 2, 0, a], c: { y: [LOG_D, LOG] } }, 7);
  for (let i = 0; i < 12; i++) { const a = i * 2.4, d = 0.12 + (i % 4) * 0.13; g.ball(0.05, { at: [Math.sin(a) * d, 0.1, Math.cos(a) * d + 0.06], c: i % 2 ? '#FF9A4D' : '#FFC75A', glow: 1.4 }, 6); }
  return g;
}

/** The three little flames under it: [height, width, foot colour, tip colour]. */
export const FLAMES: [number, number, string, string][] = [[0.3, 0.1, '#FF8A4C', '#FFD36B'], [0.24, 0.08, '#FFB34D', '#FFE9A0'], [0.27, 0.09, '#FF8A4C', '#FFD36B']];
export function flame([h, r, lo, hi]: (typeof FLAMES)[number]): Geo {
  const g = new Geo();
  g.turned([[0, 0], [r * 0.85, h * 0.12], [r, h * 0.3], [r * 0.62, h * 0.62], [r * 0.18, h * 0.9], [0, h]], { c: { y: [lo, hi] } }, 10, 3);
  return g;
}
/** Where flame `i` burns and how it flickers at time `t`. */
export function flicker(obj: { position: { set(x: number, y: number, z: number): unknown }; scale: { set(x: number, y: number, z: number): unknown } }, i: number, t: number, k = 1): void {
  const q = [-0.62, 0.12, 0.8][i % 3]!;
  obj.position.set(Math.sin(q) * 0.58, 0.07, Math.cos(q) * 0.58);
  obj.scale.set((1 + Math.sin(t * 7 + i) * 0.08) * k, (1.12 + Math.sin(t * 9 + i * 2) * 0.17) * k, k);
}
