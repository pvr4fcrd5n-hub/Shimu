/** The weather and the four seasons for the basics of English (`src/data/lessonThings.ts`). Ids: wo_*. */
import * as THREE from 'three';
import { defineModels, type Model } from '../types';
import { INK, PAL, TAU, Toy, WOOD, bead, daisy, lighten, limb, mix, puffs, shade, shrub, tone, type ColorLike, type Geo, type Paint, type V3 } from './town_parts';

type Ball = [number, number, number, number];
const CLOUD: Ball[] = [[-0.38, 0.17, 0, 0.17], [-0.17, 0.27, 0, 0.235], [0.12, 0.33, -0.02, 0.28], [0.37, 0.18, 0, 0.18], [0, 0.17, 0.09, 0.18], [0.2, 0.17, 0.08, 0.17], [-0.2, 0.15, 0.08, 0.15]];
const up = (dy: number): Ball[] => CLOUD.map(([x, y, z, r]) => [x, y + dy, z, r]);

// ───────────────────────── small pieces ─────────────────────────

/** A snowflake that looks to the front: six arms with their twigs. */
function flake(g: Geo, at: V3, r: number, turn = 0, c: ColorLike = '#63AEF0'): void {
  const f = new Toy(), t = r * 0.115, p: Paint = { fn: (_q, n) => mix(shade(c, 0.08), lighten(c, 0.42), Math.min(1, Math.max(0, n.y * 0.4 + n.z * 0.4 + 0.3))) };
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU, S = Math.sin(a), C = Math.cos(a), arm = (x: number, y: number, l: number, b: number): void => { f.capsule(t * (l > r * 0.5 ? 1 : 0.82), l, { at: [x, y, 0], rot: [0, 0, -b], c: p }, 8); };
    arm(S * r * 0.5, C * r * 0.5, r * 0.8, a);
    for (const s of [-1, 1]) { const b = a + s * 0.85, l = r * 0.24; arm(S * r * 0.6 + Math.sin(b) * l * 0.55, C * r * 0.6 + Math.cos(b) * l * 0.55, l, b); }
    f.ball(t * 1.35, { at: [S * r, C * r, 0], c: p }, 8);
  }
  f.ball(r * 0.2, { c: lighten(c, 0.5) }, 10);
  g.merge(f, { at, rot: [0, 0, turn] });
}

/** A leaf of autumn, flat, looking to the front: `r` from its middle to its tip. */
const HALF: [number, number][] = [[0.05, -0.5], [0.34, -0.62], [0.33, -0.36], [0.72, -0.26], [0.52, -0.04], [0.62, 0.36], [0.3, 0.26], [0.22, 0.52]];
const LEAF: [number, number][] = [...HALF, [0, 1], ...[...HALF].reverse().map(([x, y]): [number, number] => [-x, y])];
function leaf(g: Geo, at: V3, r: number, rot: V3, c: ColorLike): void {
  const f = new Toy();
  f.extrude(LEAF.map(([x, y]): [number, number] => [x * r, y * r]), r * 0.1, { at: [0, 0, 0], c: { y: [shade(c, 0.14), lighten(c, 0.16)] } }, r * 0.07, 2);
  f.capsule(r * 0.045, r * 1.35, { at: [0, -r * 0.05, r * 0.11], c: shade(c, 0.22) }, 6);
  for (const s of [-1, 1]) for (const [y, l] of [[-0.2, 0.5], [0.16, 0.42]] as const) f.capsule(r * 0.03, r * l, { at: [s * r * l * 0.42, r * (y + l * 0.26), r * 0.1], rot: [0, 0, -s * 1.0], c: shade(c, 0.2) }, 6);
  f.capsule(r * 0.05, r * 0.4, { at: [0, -r * 0.82, 0.01], c: shade(c, 0.3) }, 6);
  g.merge(f, { at, rot });
}

const AUTUMN = ['#F2734F', '#F9A83C', '#FFD04A', '#D9564E', '#EE8B3A'];

// ───────────────────────── the weather ─────────────────────────

function snow(): Model {
  const g = new Toy(), Y = 0.56;
  puffs(g, up(Y), Y, Y + 0.6, '#B4C2EE', '#FFFFFF', 20);
  flake(g, [-0.33, 0.3, 0.06], 0.15, 0.2); flake(g, [0.06, 0.34, 0.1], 0.17, -0.1); flake(g, [0.42, 0.27, 0.04], 0.13, 0.35);
  flake(g, [-0.13, 0.05, 0.08], 0.125, 0.5); flake(g, [0.25, 0.03, 0.06], 0.14, 0.1);
  for (const [x, y, r] of [[-0.5, 0.05, 0.035], [-0.12, 0.42, 0.03], [0.5, 0.02, 0.032], [0.27, 0.4, 0.028], [-0.34, 0.06, 0.03]] as const) g.ball(r, { at: [x, y, 0.05], c: tone('#8CC5F6', 0.1, 0.4) }, 9);
  return { soft: g };
}

/** A line of wind that ends in a curl, up or down. */
function gust(g: Geo, x0: number, x1: number, y: number, r: number, dir: 1 | -1, c: ColorLike, w: number): void {
  const p: V3[] = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8; p.push([x0 + (x1 - x0) * t, y + Math.sin(t * Math.PI * 1.6) * 0.035, 0.02 * Math.sin(t * 5)]); }
  const e = p[8]![1];
  for (let i = 1; i <= 20; i++) { const t = i / 20, a = t * Math.PI * 1.72, k = r * (1 - 0.52 * t); p.push([x1 + Math.sin(a) * k, e + dir * (r - Math.cos(a) * k), 0.02 + t * 0.03]); }
  g.taper(p, t => w * (0.35 + 0.65 * Math.min(1, t * 5)) * (1 - 0.3 * t), { c: { fn: (_q, n) => mix(shade(c, 0.1), lighten(c, 0.35), Math.min(1, Math.max(0, n.y * 0.5 + n.z * 0.3 + 0.35))) } }, 54, 10);
}
function wind(): Model {
  const g = new Toy(), Y = 0.24;
  // the cloud that blows, its cheeks full
  puffs(g, CLOUD.map(([x, y, z, r]): Ball => [x * 0.86 - 0.44, y * 0.92 + Y, z, r * 0.9]), Y, Y + 0.56, '#BFC6F0', '#FFFFFF', 20);
  for (const s of [-1, 1]) { g.tube([[-0.47 + s * 0.115 - 0.045, Y + 0.255, 0.262], [-0.47 + s * 0.115, Y + 0.222, 0.275], [-0.47 + s * 0.115 + 0.045, Y + 0.255, 0.262]], 0.0125, { c: INK }, 10, 6); bead(g, { at: [-0.47 + s * 0.17, Y + 0.165, 0.25], s: [0.058, 0.044, 0.02], c: '#FFABC0' }, 12, 8); }
  g.ball(1, { at: [-0.45, Y + 0.13, 0.264], s: [0.034, 0.036, 0.02], c: INK }, 12); g.ball(1, { at: [-0.45, Y + 0.124, 0.276], s: [0.019, 0.02, 0.012], c: '#F0788F' }, 9);
  gust(g, -0.16, 0.42, 0.62, 0.15, 1, '#6FB2F0', 0.044); gust(g, -0.04, 0.58, 0.4, 0.17, -1, '#8AC4F5', 0.05); gust(g, -0.12, 0.2, 0.15, 0.12, -1, '#6FB2F0', 0.04);
  leaf(g, [0.1, 0.8, 0.05], 0.1, [0, 0.3, -1.1], '#7FD08A'); leaf(g, [0.76, 0.66, 0.05], 0.11, [0.2, -0.3, -0.7], '#F9A83C'); leaf(g, [0.46, -0.02, 0.06], 0.095, [0, 0.2, 0.9], '#F2734F');
  return { soft: g };
}

function storm(): Model {
  const g = new Toy(), Y = 0.56;
  puffs(g, up(Y).map(([x, y, z, r]): Ball => [x * 1.06, y, z, r * 1.05]), Y, Y + 0.62, '#4C4488', '#9A92CC', 20);
  // the lightning
  const bolt: [number, number][] = [[0.09, 0.36], [-0.15, 0.02], [-0.015, 0.02], [-0.1, -0.34], [0.17, 0.1], [0.035, 0.1], [0.2, 0.36]];
  g.extrude(bolt.map(([x, y]): [number, number] => [x * 1.24, y * 1.2]), 0.05, { at: [0.0, 0.37, 0.14], c: '#FFFFFF', glow: 0.5 }, 0.022, 2);
  g.extrude(bolt.map(([x, y]): [number, number] => [x * 1.04, y * 1.04]), 0.06, { at: [0.003, 0.372, 0.18], c: { y: ['#FFA62E', '#FFE14D'] }, glow: 0.75 }, 0.018, 2);
  // hard rain, slanted
  for (const [x, y] of [[-0.46, 0.36], [-0.3, 0.12], [-0.52, 0.03], [0.36, 0.4], [0.5, 0.2], [0.32, 0.06]] as const) g.turned([[0.001, -0.07], [0.036, -0.045], [0.04, -0.01], [0.022, 0.07], [0.001, 0.15]], { at: [x, y, 0.05], rot: [0, 0, -0.32], c: { y: ['#4B8BE0', '#A3D3FA'] } }, 11, 3);
  return { soft: g };
}

function leaves(): Model {
  const g = new Toy();
  leaf(g, [-0.24, 0.27, 0], 0.235, [-0.12, 0.12, 0.42], '#F9A83C'); leaf(g, [0.26, 0.26, 0.02], 0.225, [-0.12, -0.12, -0.5], '#D9564E'); leaf(g, [0.01, 0.33, 0.09], 0.27, [-0.08, 0, 0.04], '#F2734F');
  leaf(g, [-0.32, 0.06, 0.24], 0.16, [-1.15, 0, 0.9], '#FFD04A'); leaf(g, [0.06, 0.06, 0.3], 0.17, [-1.1, 0, -0.3], '#EE8B3A'); leaf(g, [0.36, 0.06, 0.24], 0.155, [-1.15, 0, -1.2], '#FFD04A');
  return { soft: g };
}

// ───────────────────────── the seasons: one tree, four times of the year ─────────────────────────

const CROWN: Ball[] = [[-0.3, 0.76, 0, 0.2], [-0.12, 0.98, -0.02, 0.22], [0.14, 0.99, -0.02, 0.22], [0.31, 0.77, 0, 0.2], [0, 0.78, 0.1, 0.24], [-0.17, 0.68, 0.1, 0.16], [0.18, 0.67, 0.1, 0.16], [0, 0.85, -0.12, 0.24]];

function ground(g: Geo, c: ColorLike, top: ColorLike): void {
  g.turned([[0.001, 0], [0.6, 0.002], [0.665, 0.035], [0.62, 0.085], [0.36, 0.125], [0.001, 0.14]], { s: [1, 1, 0.74], c: { y: [shade(c, 0.2), top] } }, 40, 4);
}
/** The tree without its leaves; `snowy` = it carries snow. Its foot at x. */
function bare(g: Geo, x: number, snowy = false): void {
  const c = tone(mix(WOOD, '#8D6A74', 0.35), 0.24, 0.14), arm = (p: V3[], r: number): void => limb(g, p.map(([a, b, z]): V3 => [a + x, b, z]), t => r * (1 - 0.55 * t), { c }, 10, 9);
  arm([[0, 0.08, 0], [0.012, 0.34, 0], [-0.01, 0.56, 0], [0.02, 0.86, 0]], 0.075);
  arm([[0, 0.4, 0], [-0.13, 0.55, 0.02], [-0.25, 0.8, 0.02]], 0.045); arm([[0, 0.45, 0], [0.14, 0.6, 0.02], [0.27, 0.84, 0]], 0.045);
  if (!snowy) return;
  arm([[-0.16, 0.61, 0.02], [-0.3, 0.66, 0.05], [-0.4, 0.74, 0.05]], 0.028); arm([[0.17, 0.65, 0.02], [0.32, 0.67, 0.05], [0.42, 0.73, 0.04]], 0.028); arm([[0.0, 0.68, 0.01], [-0.08, 0.84, 0.03], [-0.13, 0.98, 0.02]], 0.028); arm([[0.01, 0.7, 0.01], [0.1, 0.86, 0.03], [0.12, 1.0, 0.02]], 0.026);
  const sn = { fn: (_q: unknown, n: { y: number }) => mix('#B9CDF6', '#FFFFFF', Math.min(1, Math.max(0, n.y * 0.6 + 0.5))) } as Paint;
  for (const [a, b, r] of [[-0.25, 0.845, 0.06], [-0.36, 0.765, 0.058], [-0.24, 0.69, 0.045], [0.27, 0.89, 0.06], [0.37, 0.765, 0.055], [0.23, 0.71, 0.045], [0.02, 0.92, 0.065], [-0.13, 1.01, 0.05], [0.12, 1.03, 0.05], [-0.09, 0.6, 0.045], [0.09, 0.62, 0.042]] as const) g.ball(1, { at: [a + x, b, 0.03], s: [r * 1.25, r * 0.72, r * 1.05], c: sn }, 12);
}
const crown = (g: Geo, x: number, low: ColorLike, high: ColorLike): void => puffs(g, CROWN.map(([a, b, z, r]): Ball => [a + x, b, z, r]), 0.5, 1.22, low, high, 18);
/** Dots all over the crown's front: blossoms, fruit. */
function onCrown(x: number, n: number, fn: (at: V3, i: number) => void): void {
  for (let i = 0; i < n; i++) { const b = CROWN[[4, 0, 1, 2, 3, 5, 6, 4, 1, 2, 0, 3][i % 12]!]!, a = i * 2.39 + 0.4, e = 0.42 + 0.33 * Math.sin(i * 1.7), S = Math.sin(a) * e, C = Math.cos(a) * e, F = Math.sqrt(Math.max(0, 1 - S * S - C * C)); fn([b[0] + x + S * b[3], b[1] + C * b[3] * 0.94, b[2] + F * b[3] * 0.88], i); }
}
function butterfly(g: Geo, at: V3, k: number, c: ColorLike, roll: number): void {
  const b = new Toy();
  for (const s of [-1, 1]) { b.ball(1, { at: [s * 0.062, 0.035, 0], rot: [0, 0, -s * 0.6], s: [0.056, 0.074, 0.014], c: tone(c, 0.05, 0.25) }, 14); b.ball(1, { at: [s * 0.05, -0.045, 0], rot: [0, 0, s * 0.5], s: [0.042, 0.052, 0.013], c: tone(lighten(c, 0.2), 0.05, 0.2) }, 12); bead(b, { at: [s * 0.068, 0.045, 0.013], s: [0.02, 0.024, 0.006], c: '#FFFFFF' }, 8, 5); b.tube([[s * 0.006, 0.06, 0.01], [s * 0.022, 0.11, 0.015], [s * 0.042, 0.125, 0.015]], 0.0055, { c: INK }, 6, 5); }
  b.capsule(0.013, 0.1, { at: [0, 0, 0.01], c: INK }, 8);
  g.merge(b, { at, s: k, rot: [0, 0, roll] });
}

function spring(): Model {
  const g = new Toy(), x = -0.12;
  ground(g, '#7FCB7E', '#B9EBA4'); bare(g, x); crown(g, x, '#F58FB4', '#FFD3E3');
  onCrown(x, 20, (at, i) => { const f = new Toy(), r = 0.036; for (let j = 0; j < 5; j++) { const a = (j / 5) * TAU + i; bead(f, { at: [Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, 0], s: [r * 0.52, r * 0.52, r * 0.22], c: '#FFF6FA' }, 7, 5); } bead(f, { at: [0, 0, r * 0.14], s: r * 0.34, c: '#FFCB4F' }, 7, 5); g.merge(f, { at }); });
  // tulips, daisies and a butterfly
  for (const [a, z, h, c] of [[0.36, 0.2, 0.2, '#F2706B'], [0.48, 0.08, 0.24, '#FFCB4F'], [0.24, 0.32, 0.16, '#B58CF0'], [-0.44, 0.24, 0.17, '#FF8FB2']] as const) { g.cyl(0.011, 0.013, h, { at: [a, 0.07 + h / 2, z], c: PAL.moss }, 6); g.blade([[a, 0.08, z], [a + 0.045, 0.14, z + 0.02], [a + 0.07, 0.2, z + 0.02]], t => 0.022 * (1 - t * 0.8), 0.008, { c: PAL.leaf }, 6); for (let j = 0; j < 4; j++) { const b = (j / 4) * TAU; g.ball(1, { at: [a + Math.sin(b) * 0.018, 0.1 + h, z + Math.cos(b) * 0.018], rot: [Math.cos(b) * 0.2, 0, -Math.sin(b) * 0.2], s: [0.027, 0.048, 0.027], c: tone(c, 0.12, 0.2) }, 10); } }
  daisy(g, [-0.3, 0.06, 0.36], 0.09, 0.05, '#FFFFFF'); daisy(g, [0.02, 0.07, 0.36], 0.07, 0.045, '#FFFFFF');
  butterfly(g, [0.45, 0.66, 0.16], 1.25, '#7FB8F5', -0.3);
  return { soft: g };
}
function summer(): Model {
  const g = new Toy(), x = -0.14, X = 0.42, Y = 1.05, R = 0.15;
  ground(g, '#5DB56E', '#8FD67F'); bare(g, x); crown(g, x, '#3E9E62', '#A6E57F');
  onCrown(x, 9, at => { g.ball(0.036, { at, c: tone('#F0524F', 0.15, 0.2) }, 10); bead(g, { at: [at[0] - 0.012, at[1] + 0.014, at[2] + 0.03], s: [0.009, 0.007, 0.004], c: '#FFFFFF' }, 6, 4); });
  // a big sun, and a ball for the beach
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; g.cone(0.036, 0.1, { at: [X + Math.sin(a) * (R + 0.065), Y + Math.cos(a) * (R + 0.065), -0.02], rot: [0, 0, -a], c: '#FFB03B', glow: 0.5 }, 8); }
  g.ball(R, { at: [X, Y, 0], s: [1, 1, 0.62], c: { y: ['#FFB73C', '#FFE45C'] }, glow: 0.7 }, 22);
  for (const s of [-1, 1]) { g.ball(0.02, { at: [X + s * 0.05, Y + 0.012, 0.086], s: [0.9, 1.25, 0.5], c: INK }, 9); bead(g, { at: [X + s * 0.088, Y - 0.026, 0.074], s: [0.022, 0.014, 0.008], c: '#FF9166' }, 8, 5); } g.tube([[X - 0.026, Y - 0.016, 0.092], [X, Y - 0.038, 0.095], [X + 0.026, Y - 0.016, 0.092]], 0.0075, { c: INK }, 8, 5);
  const b = new Toy(), C = ['#F0524F', '#FFFDF6', '#4FA3E8', '#FFD23F', '#FFFDF6', '#5CC58A'].map(c => lighten(c, 0.02));
  b.ball(0.15, { c: { fn: p => C[Math.floor(((Math.atan2(p.x, p.z) / TAU + 1) % 1) * 6) % 6]! } }, 26); b.ball(0.03, { at: [0, 0.14, 0], s: [1, 0.5, 1], c: '#FFFDF6' }, 9);
  g.merge(b, { at: [0.4, 0.235, 0.18], rot: [0.5, 0.3, -0.35] });
  shrub(g, [-0.46, 0.06, 0.2], 0.07, PAL.leaf); daisy(g, [-0.3, 0.06, 0.34], 0.09, 0.05, '#FFD04A'); daisy(g, [0.06, 0.07, 0.36], 0.08, 0.05, '#FF9CC0');
  return { soft: g };
}
function fall(): Model {
  const g = new Toy(), x = -0.12;
  ground(g, '#C99A5B', '#EBCB86'); bare(g, x); crown(g, x, '#DB5A3C', '#FFC04F');
  onCrown(x, 12, (at, i) => leaf(g, at, 0.062, [0, 0, i * 1.9], AUTUMN[i % 5]!));
  // they fall, and they lie on the ground
  leaf(g, [0.45, 0.78, 0.08], 0.085, [0.2, 0.3, 0.8], '#F2734F'); leaf(g, [0.33, 0.5, 0.14], 0.08, [0, -0.4, -0.7], '#FFD04A'); leaf(g, [0.55, 0.45, 0.05], 0.07, [0.2, 0.2, 2.2], '#D9564E'); leaf(g, [-0.55, 0.52, 0.06], 0.08, [0, 0.3, -0.5], '#F9A83C');
  for (const [a, z, r, t, i] of [[-0.42, 0.2, 0.1, 0.4, 0], [-0.24, 0.33, 0.1, 2, 2], [0.0, 0.34, 0.095, 1.1, 3], [0.1, 0.18, 0.09, 3, 1], [-0.1, 0.2, 0.085, 4.2, 4]] as const) leaf(g, [a, 0.158 - Math.hypot(a, z) * 0.06, z], r, [-1.25, 0, t], AUTUMN[i]!);
  // a pumpkin
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; g.ball(1, { at: [0.4 + Math.sin(a) * 0.066, 0.185, 0.2 + Math.cos(a) * 0.066], rot: [0, a, 0], s: [0.06, 0.098, 0.075], c: { y: ['#DE6A2A', '#FFAE4F'] } }, 14); }
  limb(g, [[0.4, 0.25, 0.2], [0.405, 0.3, 0.2], [0.44, 0.33, 0.205]], t => 0.021 - 0.006 * t, { c: PAL.moss }, 6, 7);
  return { soft: g };
}
function winter(): Model {
  const g = new Toy(), x = -0.16;
  ground(g, '#B9CDF6', '#FFFFFF'); bare(g, x, true);
  const sn = { fn: (_q: unknown, n: { y: number; z: number }) => mix('#B4C4F0', '#FFFFFF', Math.min(1, Math.max(0, n.y * 0.5 + 0.52 + n.z * 0.12))) } as Paint, X = 0.36, Z = 0.17;
  // a little snowman
  g.ball(0.145, { at: [X, 0.225, Z], s: [1.06, 0.92, 1], c: sn }, 20); g.ball(0.108, { at: [X, 0.415, Z], c: sn }, 18);
  for (const s of [-1, 1]) { g.ball(0.0155, { at: [X + s * 0.042, 0.437, Z + 0.096], c: INK }, 8); limb(g, [[X + s * 0.12, 0.27, Z + 0.02], [X + s * 0.19, 0.32, Z + 0.03], [X + s * 0.24, 0.38, Z + 0.03]], t => 0.012 - 0.005 * t, { c: '#94674B' }, 6, 6); }
  g.cone(0.019, 0.09, { at: [X, 0.412, Z + 0.135], rot: [Math.PI / 2, 0, 0], c: '#F98A3A' }, 9); for (const y of [0.29, 0.22]) bead(g, { at: [X, y, Z + 0.143], s: [0.016, 0.016, 0.009], c: '#5E9FE0' }, 8, 5);
  g.ring(0.086, 0.027, { at: [X, 0.332, Z], c: tone('#F0626C', 0.12, 0.14) }, 20, 8); g.capsule(0.022, 0.07, { at: [X + 0.055, 0.285, Z + 0.105], rot: [-0.15, 0, 0.12], c: tone('#F0626C', 0.12, 0.1) }, 8);
  g.cyl(0.1, 0.1, 0.016, { at: [X, 0.503, Z], c: '#5B4E8C' }, 18); g.cyl(0.062, 0.066, 0.085, { at: [X, 0.55, Z], c: tone('#5B4E8C', 0.1, 0.12) }, 16); g.cyl(0.069, 0.069, 0.02, { at: [X, 0.518, Z], c: '#F0626C' }, 16);
  flake(g, [0.42, 0.9, 0.05], 0.085, 0.2); flake(g, [0.2, 0.68, 0.16], 0.06, 0.5); flake(g, [-0.56, 0.5, 0.08], 0.07, 0.1); flake(g, [-0.52, 0.98, 0.02], 0.06, 0.4); flake(g, [0.58, 0.62, 0.04], 0.055, 0.3);
  return { soft: g };
}

/** A Christmas tree for the living room: baubles, a golden garland, little lights and a star. As tall as a grown-up and a half. */
function xmas(): Model {
  const g = new Toy(), N = 5, H = 1.72, y0 = 0.34, rOf = (y: number): number => 0.62 * (1 - (y - y0) / (H - y0 + 0.12));
  g.cyl(0.15, 0.12, 0.2, { at: [0, 0.1, 0], c: tone('#D9696B', 0.12, 0.12) }, 22); g.cyl(0.165, 0.165, 0.045, { at: [0, 0.2, 0], c: '#FFE9C9' }, 22); g.cyl(0.05, 0.06, 0.22, { at: [0, 0.3, 0], c: '#8D6448' }, 10);
  // boughs in layers, each with a wavy hem
  for (let i = 0; i < N; i++) {
    const y = y0 + (H - y0) * (i / N) * 0.9, r = rOf(y) + 0.06, h = (H - y0) / N * 1.75;
    g.add(new THREE.ConeGeometry(r, h, 40, 6, true), { at: [0, y + h / 2, 0], c: { fn: (p: { x: number; y: number; z: number }) => mix('#2F8A62', '#6CCB86', Math.min(1, Math.max(0, 0.32 + p.y / h * 0.9 + Math.sin(Math.atan2(p.z, p.x) * 10 + i * 2) * 0.17))) } });
    for (let j = 0; j < 14; j++) { const a = (j / 14) * TAU + i * 0.3; g.ball(r * 0.17, { at: [Math.cos(a) * r * 0.93, y + 0.012, Math.sin(a) * r * 0.93], s: [1, 0.62, 1], c: { y: ['#2B7F5C', '#5DBB7A'] } }, 10); }
  }
  const out = (a: number, y: number, k = 1): V3 => { const r = rOf(y) * 1.13 * k + 0.062; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
  // the garland goes round it from the bottom to the top
  g.tube(Array.from({ length: 120 }, (_, i) => { const t = i / 119, a = t * TAU * 4.2, y = y0 + 0.1 + t * (H - y0 - 0.24); return out(a, y + Math.sin(a * 6) * 0.018); }), 0.0135, { c: '#FFD45E', glow: 0.35 }, 260, 6);
  const C = ['#F0524F', '#4FA3E8', '#FFC93F', '#F58FB4', '#A98BF0'];
  for (let i = 0; i < 30; i++) { const t = ((i * 0.7549) % 1), y = y0 + 0.07 + t * (H - y0 - 0.32), a = i * 2.4, r = 0.066 - t * 0.02, p = out(a, y); g.ball(r, { at: p, c: tone(C[i % 5]!, 0.16, 0.2) }, 14); bead(g, { at: [p[0] * 1.03 - r * 0.3, p[1] + r * 0.42, p[2] * 1.03 + r * 0.72], s: [r * 0.24, r * 0.18, r * 0.12], c: '#FFFFFF' }, 6, 4); g.cyl(r * 0.24, r * 0.24, r * 0.4, { at: [p[0], p[1] + r * 1.05, p[2]], c: '#FFD45E' }, 8); }
  for (let i = 0; i < 34; i++) { const t = ((i * 0.5698 + 0.1) % 1), y = y0 + 0.12 + t * (H - y0 - 0.3); g.ball(0.017, { at: out(i * 2.05 + 0.9, y, 1.02), c: ['#FFF3B8', '#FFD9E6', '#D6F0FF'][i % 3]!, glow: 0.9 }, 8); }
  g.star(0.17, 0.06, { at: [0, H + 0.12, 0], c: { y: ['#FFB62E', '#FFE98A'] }, glow: 0.7 });
  return { soft: g };
}

defineModels({ wo_xmas: xmas, wo_snow: snow, wo_wind: wind, wo_storm: storm, wo_leaves: leaves, wo_spring: spring, wo_summer: summer, wo_fall: fall, wo_winter: winter });
