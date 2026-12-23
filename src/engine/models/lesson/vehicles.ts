/** The vehicles of the lessons: short, chubby toys with big wheels. Front to +z. Main colour in `c0`. */
import type { Model, Params } from '../types';
import { CREAM, GOLD, type Geo, PAL, PANE, TAU, TYRE, Toy, WHITE, WOOD, WOOD_L, bead, colorP, lampFront, lighten, mix, puff, puffs, rect, shade, sheet, side, sideGlass, tone, wheel, type ColorLike, type Paint, type Pt, type V3 } from './town_parts';

const SIDES = [-1, 1] as const;
const glass = { y: [mix(PANE, '#8CCBEE', 0.55), lighten(PANE, 0.25)] as [ColorLike, ColorLike] };

/** A windscreen: a rounded pane that looks to +z, leaning back by `lean`, with its frame. */
function screen(g: Geo, w: number, h: number, at: V3, lean = 0, round = 0.1, frame: ColorLike = WHITE): void {
  const k = new Toy();
  puff(k, rect(0, 0, w + 0.07, h + 0.07), 0.05, { c: tone(frame, 0.1, 0) }, 0.02, round * 1.25, 2);
  puff(k, rect(0, 0, w, h), 0.085, { c: glass }, 0.025, round, 2);
  puff(k, [[-w * 0.36, h * 0.02], [-w * 0.22, h * 0.02], [-w * 0.1, h * 0.36], [-w * 0.24, h * 0.36]], 0.094, { c: '#F2FBFF' }, 0.004, 0.02, 1);
  g.merge(k, { at, rot: [-lean, 0, 0] });
}

/** A round bumper that smiles: a fat bar across the front (or the back). */
function bumper(g: Geo, w: number, at: V3, c: ColorLike = CREAM, r = 0.055): void {
  g.capsule(r, w - r * 2, { at, rot: [0, 0, Math.PI / 2], c: { fn: (_p, n) => mix(shade(c, 0.18), lighten(c, 0.2), Math.min(1, Math.max(0, 0.5 - n.x * 0.5))) } }, 12);
}

/** The mudguard over a wheel: half a ring, a little wider than the body. */
function guard(g: Geo, x: number, z: number, y: number, r: number, c: ColorLike): void {
  g.hoop(r, 0.045, { at: [x, y, z], rot: [0, -Math.PI / 2, 0], s: [1, 1, 1.7], c: tone(c, 0.12, 0.12) }, 18, 8, Math.PI);
  for (const s of SIDES) g.ball(0.045, { at: [x, y, z + s * r], s: [1.7, 0.9, 1], c: shade(c, 0.12) }, 8);
}

function car(p: Params): Model {
  const c = colorP(p, 'c0', '#FF8B7B'), g = new Toy(), paint = tone(c, 0.2, 0.08);
  side(g, [[-0.8, 0.17, 0.14], [0.82, 0.17, 0.14], [0.84, 0.5, 0.2], [0.48, 0.645, 0.3], [-0.72, 0.66, 0.24], [-0.84, 0.52, 0.18]], 0.92, paint, 0.13, 0.15);
  side(g, [[-0.62, 0.5, 0.1], [0.5, 0.5, 0.1], [0.24, 0.985, 0.2], [-0.46, 0.985, 0.24]], 0.8, paint, 0.13, 0.15);
  side(g, [[-0.42, 0.9, 0.04], [0.23, 0.9, 0.04], [0.17, 1.005, 0.09], [-0.38, 1.005, 0.1]], 0.66, tone(CREAM, 0.08, 0.2), 0.07, 0.08);
  for (const s of SIDES) {
    sideGlass(g, s * 0.395, [[-0.47, 0.6], [-0.1, 0.6], [-0.1, 0.87], [-0.4, 0.87]], 0.06);
    sideGlass(g, s * 0.395, [[-0.01, 0.6], [0.37, 0.6], [0.21, 0.87], [-0.01, 0.87]], 0.06);
    side(g, rect(-0.055, 0.42, 0.018, 0.34), 0.012, shade(c, 0.3), 0.004, 0.004, [s * 0.462, 0, 0], 1);
    g.capsule(0.018, 0.075, { at: [s * 0.472, 0.53, 0.02], rot: [Math.PI / 2, 0, 0], c: CREAM }, 8);
    g.ball(0.07, { at: [s * 0.475, 0.645, 0.4], s: [1, 0.85, 0.65], c: tone(c, 0.12, 0.15) }, 10);
    for (const z of [-0.47, 0.49]) { wheel(g, 0.225, 0.2, [s * 0.43, 0.225, z]); guard(g, s * 0.47, z, 0.235, 0.275, lighten(c, 0.12)); }
    lampFront(g, 0.085, [s * 0.29, 0.46, 0.815]);
    g.ball(0.06, { at: [s * 0.32, 0.48, -0.815], s: [1, 1, 0.5], c: '#FF6F7D' }, 10);
  }
  // the windscreens
  screen(g, 0.58, 0.31, [0, 0.755, 0.392], 0.49, 0.09);
  g.merge((() => { const k = new Toy(); screen(k, 0.54, 0.26, [0, 0, 0], 0.32, 0.09); return k; })(), { at: [0, 0.755, -0.555], rot: [0, Math.PI, 0] });
  g.tube([[-0.12, 0.41, 0.85], [0, 0.375, 0.868], [0.12, 0.41, 0.85]], 0.017, { c: shade(c, 0.34) }, 8, 6);
  bumper(g, 0.86, [0, 0.235, 0.83]); bumper(g, 0.86, [0, 0.235, -0.82]);
  return { hard: g, radius: 0.7 };
}

function bus(p: Params): Model {
  const c = colorP(p, 'c0', '#FFC93F'), g = new Toy(), dark = '#7A5C86', paint = { y: [mix(shade(c, 0.12), '#F79A3C', 0.35), lighten(c, 0.14)] as [ColorLike, ColorLike] };
  side(g, [[-1.24, 0.2, 0.12], [0.98, 0.2, 0.05], [0.98, 1.42, 0.24], [-1.24, 1.42, 0.24]], 1.1, paint, 0.14, 0.2);
  side(g, [[-1.12, 1.33, 0.04], [0.84, 1.33, 0.04], [0.8, 1.5, 0.12], [-1.08, 1.5, 0.12]], 0.84, tone(CREAM, 0.1, 0.1), 0.09, 0.1);
  // the snout
  side(g, [[0.7, 0.2, 0.06], [1.27, 0.2, 0.12], [1.28, 0.62, 0.2], [1.02, 0.78, 0.16], [0.7, 0.8, 0.05]], 1.0, paint, 0.14, 0.14);
  screen(g, 0.82, 0.42, [0, 1.06, 0.985], 0, 0.11);
  for (const s of SIDES) {
    const xs = s > 0 ? [-0.95, -0.52, -0.09, 0.34, 0.74] : [-0.95, -0.52, -0.09, 0.76];
    for (const z of xs) sideGlass(g, s * 0.553, rect(z, 1.03, 0.33, 0.35), 0.075);
    side(g, rect(-0.15, 0.7, 2.12, 0.075), 0.03, dark, 0.012, 0.03, [s * 0.553, 0, 0], 2);
    side(g, rect(-0.15, 0.54, 2.12, 0.04), 0.026, dark, 0.01, 0.02, [s * 0.553, 0, 0], 2);
    for (const z of [-0.78, 0.9]) { wheel(g, 0.25, 0.24, [s * 0.5, 0.25, z]); guard(g, s * 0.555, z, 0.265, 0.31, mix(c, '#F7A03C', 0.35)); }
    lampFront(g, 0.085, [s * 0.32, 0.5, 1.26]);
    for (const [z, k] of [[1.0, 1], [-1.245, -1]] as const) g.ball(0.055, { at: [s * 0.42, 1.37, z - k * 0.06], s: [1, 1, 0.8], c: '#FF6F7D', glow: 0.6 }, 10);
    // ears: the mirrors
    g.tube([[s * 0.5, 1.02, 0.95], [s * 0.63, 1.06, 1.06], [s * 0.66, 1.0, 1.08]], 0.018, { c: dark }, 6, 6);
    g.ball(0.085, { at: [s * 0.67, 0.93, 1.08], s: [0.7, 1.25, 0.5], c: tone(c, 0.1, 0.2) }, 10);
  }
  // the door, on the side of the pavement
  side(g, rect(0.33, 0.8, 0.36, 0.9), 0.05, tone(WHITE, 0.12, 0), 0.02, 0.09, [-0.553, 0, 0], 2);
  for (const z of [0.242, 0.418]) side(g, rect(z, 0.82, 0.135, 0.76), 0.085, glass, 0.02, 0.05, [-0.553, 0, 0], 2);
  g.box(0.16, 0.07, 0.34, { at: [-0.6, 0.27, 0.33], c: tone(dark, 0.05, 0.2) }, 0.03);
  screen(g, 0.72, 0.36, [0, 1.06, -1.245], 0, 0.1);
  for (const y of [0.36, 0.43]) g.capsule(0.017, 0.24, { at: [0, y + 0.03, 1.285], rot: [0, 0, Math.PI / 2], c: mix(dark, c, 0.25) }, 8);
  bumper(g, 0.98, [0, 0.24, 1.265], dark, 0.06); bumper(g, 1.06, [0, 0.24, -1.23], dark, 0.06);
  return { hard: g, radius: 1 };
}

function truck(p: Params): Model {
  const c = colorP(p, 'c0', '#5FA8EE'), b = colorP(p, 'c1', '#FFB870'), g = new Toy(), paint = tone(c, 0.2, 0.12);
  // the frame under everything
  side(g, rect(-0.02, 0.29, 2.16, 0.16), 0.62, tone(TYRE, 0.05, 0.1), 0.05, 0.06);
  // the cargo box
  side(g, rect(-0.39, 0.89, 1.46, 1.02), 1.06, { y: [mix(shade(b, 0.1), '#F28A5A', 0.3), lighten(b, 0.16)] }, 0.09, 0.1);
  side(g, rect(-0.39, 0.89, 1.5, 0.13), 1.1, tone(CREAM, 0.12, 0), 0.05, 0.05);
  for (const s of SIDES) puff(g, starPts(0.23, 0.55), 0.06, { at: [s * 0.55, 0.9, -0.39], rot: [0, Math.PI / 2, 0], c: tone(CREAM, 0.1, 0.2) }, 0.025, 0.04, 2);
  for (const x of [-0.255, 0.255]) { puff(g, rect(x, 0.87, 0.47, 0.84), 0.04, { at: [0, 0, -1.125], c: tone(lighten(b, 0.3), 0.1, 0.1) }, 0.015, 0.06, 2); g.capsule(0.022, 0.16, { at: [x * 0.24, 0.86, -1.155], c: CREAM }, 8); }
  // the cab
  side(g, [[0.4, 0.2, 0.08], [1.1, 0.2, 0.12], [1.13, 0.6, 0.12], [0.99, 1.13, 0.2], [0.4, 1.13, 0.16]], 0.98, paint, 0.13, 0.15);
  screen(g, 0.72, 0.37, [0, 0.845, 1.065], 0.24, 0.1);
  for (const s of SIDES) {
    sideGlass(g, s * 0.49, [[0.52, 0.68], [0.98, 0.68], [0.9, 0.99], [0.52, 0.99]], 0.07);
    side(g, rect(0.475, 0.62, 0.018, 0.6), 0.012, shade(c, 0.3), 0.004, 0.004, [s * 0.492, 0, 0], 1);
    g.capsule(0.019, 0.08, { at: [s * 0.5, 0.57, 0.62], rot: [Math.PI / 2, 0, 0], c: CREAM }, 8);
    for (const z of [-0.85, -0.27, 0.78]) wheel(g, 0.245, 0.24, [s * 0.43, 0.245, z]);
    guard(g, s * 0.49, 0.78, 0.255, 0.3, lighten(c, 0.14));
    lampFront(g, 0.085, [s * 0.33, 0.45, 1.115]);
    g.tube([[s * 0.47, 0.86, 1.0], [s * 0.6, 0.88, 1.06]], 0.018, { c: TYRE }, 3, 6);
    g.ball(0.085, { at: [s * 0.62, 0.85, 1.07], s: [0.6, 1.25, 0.5], c: tone(c, 0.05, 0.25) }, 10);
  }
  g.ball(0.05, { at: [0, 1.15, 0.72], s: [4.6, 0.75, 1.4], c: tone(CREAM, 0.1, 0) }, 12);
  for (const x of [-0.13, 0, 0.13]) g.ball(0.034, { at: [x, 1.18, 0.75], c: '#FFD75E', glow: 0.8 }, 8);
  for (const y of [0.42, 0.5]) g.capsule(0.02, 0.24, { at: [0, y, 1.125], rot: [0, 0, Math.PI / 2], c: CREAM }, 8);
  bumper(g, 0.98, [0, 0.235, 1.1], CREAM, 0.065);
  g.capsule(0.05, 0.5, { at: [0.36, 1.12, 0.36], c: tone(CREAM, 0.16, 0) }, 10); g.ball(0.052, { at: [0.36, 1.42, 0.36], s: [1, 0.6, 1], c: TYRE }, 10);
  return { hard: g, radius: 0.95 };
}

/** The corners of a star that looks to +z. */
export function starPts(r: number, inner = 0.55, n = 5): Pt[] {
  return Array.from({ length: n * 2 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / n, k = i % 2 ? r * inner : r; return [Math.cos(a) * k, Math.sin(a) * k, i % 2 ? r * 0.08 : r * 0.2] as Pt; });
}

function van(p: Params): Model {
  const c = colorP(p, 'c0', '#69CDB4'), g = new Toy();
  const shape: Pt[] = [[-0.92, 0.19, 0.12], [0.9, 0.19, 0.12], [0.93, 0.6, 0.18], [0.6, 1.2, 0.26], [-0.88, 1.2, 0.2]];
  // below the belt its colour, over it cream: one box
  side(g, shape, 0.98, tone(CREAM, 0.1, 0.4), 0.15, 0.18);
  side(g, [[-0.93, 0.18, 0.12], [0.91, 0.18, 0.12], [0.945, 0.56, 0.18], [0.92, 0.65, 0.02], [-0.93, 0.65, 0.02]], 0.995, tone(c, 0.2, 0.12), 0.1, 0.18);
  side(g, [[-0.9, 0.605], [0.915, 0.605], [0.875, 0.685], [-0.9, 0.685]], 1.01, tone(lighten(c, 0.4), 0.06, 0.1), 0.035, 0.03);
  screen(g, 0.74, 0.4, [0, 0.93, 0.775], 0.5, 0.11);
  for (const s of SIDES) {
    sideGlass(g, s * 0.492, [[0.18, 0.74], [0.72, 0.74], [0.53, 1.06], [0.18, 1.06]], 0.08);
    sideGlass(g, s * 0.492, rect(-0.36, 0.9, 0.74, 0.32), 0.09);
    // the sliding door: its two lines and its rail
    for (const z of [0.09, -0.79]) side(g, rect(z, 0.62, 0.018, 0.78), 0.012, shade(c, 0.32), 0.004, 0.004, [s * 0.494, 0, 0], 1);
    side(g, rect(-0.35, 0.5, 0.84, 0.022), 0.014, shade(c, 0.32), 0.004, 0.004, [s * 0.494, 0, 0], 1);
    for (const z of [0.0, 0.2]) g.capsule(0.02, 0.075, { at: [s * 0.505, 0.545, z], rot: [Math.PI / 2, 0, 0], c: CREAM }, 8);
    for (const z of [-0.56, 0.54]) { wheel(g, 0.235, 0.22, [s * 0.43, 0.235, z]); guard(g, s * 0.49, z, 0.245, 0.29, lighten(c, 0.1)); }
    lampFront(g, 0.085, [s * 0.32, 0.46, 0.905]);
    g.ball(0.06, { at: [s * 0.4, 0.55, -0.91], s: [0.8, 1.5, 0.5], c: '#FF6F7D' }, 10);
    g.tube([[s * 0.46, 0.74, 0.72], [s * 0.56, 0.76, 0.78]], 0.018, { c: TYRE }, 3, 6);
    g.ball(0.08, { at: [s * 0.58, 0.77, 0.79], s: [0.6, 1.2, 0.5], c: tone(c, 0.05, 0.2) }, 10);
    // the roof rack
    g.tube([[s * 0.34, 1.19, -0.72], [s * 0.34, 1.265, -0.66], [s * 0.34, 1.265, 0.2], [s * 0.34, 1.19, 0.28]], 0.02, { c: tone(TYRE, 0, 0.3) }, 14, 6);
  }
  g.tube([[-0.13, 0.405, 0.93], [0, 0.37, 0.945], [0.13, 0.405, 0.93]], 0.017, { c: shade(c, 0.36) }, 8, 6);
  puff(g, rect(0, 0.9, 0.72, 0.34), 0.05, { at: [0, 0, -0.915], c: glass }, 0.02, 0.1, 2);
  bumper(g, 0.94, [0, 0.235, 0.9]); bumper(g, 0.94, [0, 0.235, -0.89]);
  return { hard: g, radius: 0.75 };
}

function bike(p: Params): Model {
  const c = colorP(p, 'c0', '#F0719E'), g = new Toy(), R = 0.265, zf = 0.44, zb = -0.43, fr = tone(c, 0.12, 0.15);
  for (const z of [zf, zb]) {
    g.hoop(R - 0.034, 0.037, { at: [0, R, z], rot: [0, Math.PI / 2, 0], c: tone(TYRE, 0.08, 0.12) }, 30, 10);
    g.hoop(R - 0.075, 0.014, { at: [0, R, z], rot: [0, Math.PI / 2, 0], c: CREAM }, 26, 6);
    for (let i = 0; i < 4; i++) g.cyl(0.0075, 0.0075, (R - 0.07) * 2, { at: [0, R, z], rot: [(i / 4) * Math.PI + 0.3, 0, 0], c: '#F3EAF5' }, 5);
    g.capsule(0.036, 0.05, { at: [0, R, z], rot: [0, 0, Math.PI / 2], c: GOLD }, 10);
  }
  // the frame
  const crank: V3 = [0, 0.255, -0.03], seat: V3 = [0, 0.56, -0.16], head: V3 = [0, 0.6, 0.285], tubes: V3[][] = [[crank, seat], [seat, head], [crank, [0, 0.52, 0.305]], [seat, [0, R, zb]], [crank, [0, R, zb]], [[0, 0.72, 0.245], [0, 0.55, 0.3], [0, 0.4, 0.37], [0, R, zf]]];
  tubes.forEach((t, i) => g.tube(t, i < 3 || i === 5 ? 0.031 : 0.025, { c: fr }, t.length > 2 ? 12 : 3, 9));
  for (const q of [seat, crank, head]) g.ball(0.042, { at: q, c: tone(c, 0.05, 0.2) }, 10);
  // mudguards
  for (const [z, a0, a1] of [[zf, 0.5, 2.3], [zb, 0.95, 2.9]] as const) g.tube(Array.from({ length: 7 }, (_, i): V3 => { const a = a0 + ((a1 - a0) * i) / 6; return [0, R + Math.sin(a) * (R + 0.032), z + Math.cos(a) * (R + 0.032)]; }), 0.021, { s: [1.7, 1, 1], c: tone(CREAM, 0.12, 0) }, 14, 7);
  // saddle, handlebar with its grips and its bell
  g.cyl(0.02, 0.02, 0.12, { at: [0, 0.61, -0.18], c: CREAM }, 8);
  g.ball(0.1, { at: [0, 0.685, -0.22], s: [0.88, 0.42, 1.05], c: tone('#8A62B8', 0.1, 0.22) }, 14);
  g.ball(0.06, { at: [0, 0.688, -0.115], s: [0.7, 0.45, 1.35], c: tone('#8A62B8', 0.1, 0.22) }, 12);
  g.tube([[-0.25, 0.745, 0.12], [-0.19, 0.755, 0.2], [-0.07, 0.725, 0.25], [0.07, 0.725, 0.25], [0.19, 0.755, 0.2], [0.25, 0.745, 0.12]], 0.02, { c: tone(CREAM, 0.12, 0) }, 20, 8);
  for (const s of SIDES) {
    g.capsule(0.032, 0.075, { at: [s * 0.257, 0.742, 0.1], rot: [Math.PI / 2, 0, s * 0.5], c: '#8A62B8' }, 10);
    g.box(0.12, 0.034, 0.085, { at: [s * 0.13, 0.255 - s * 0.115, -0.03 + s * 0.05], c: '#8A62B8' }, 0.014);
    g.tube([[s * 0.05, 0.255, -0.03], [s * 0.06, 0.255 - s * 0.115, -0.03 + s * 0.05]], 0.016, { c: CREAM }, 2, 6);
  }
  g.cyl(0.085, 0.085, 0.028, { at: [0.035, 0.255, -0.03], rot: [0, 0, Math.PI / 2], c: tone(GOLD, 0.1, 0.1) }, 18);
  g.dome(0.036, { at: [0.12, 0.76, 0.235], c: tone(GOLD, 0.1, 0.25) }, 10);
  // a basket with flowers
  const wick = '#EBC48C';
  g.lathe([[0.001, 0], [0.105, 0.0], [0.115, 0.03], [0.14, 0.15], [0.128, 0.155], [0.1, 0.1]], { at: [0, 0.53, 0.45], s: [1.15, 1, 0.9], c: { y: [shade(wick, 0.2), lighten(wick, 0.12)] } }, 18);
  for (const [y, r] of [[0.04, 0.121], [0.085, 0.13], [0.15, 0.139]] as const) g.ring(r, 0.013, { at: [0, 0.53 + y, 0.45], s: [1.15, 1, 0.9], c: y > 0.1 ? lighten(wick, 0.25) : shade(wick, 0.16) }, 18, 6);
  for (const [x, z, y, r, k] of [[-0.075, 0.47, 0.72, 0.055, '#FFFFFF'], [0.06, 0.5, 0.715, 0.058, '#FFD75E'], [0.0, 0.42, 0.76, 0.06, '#B79AF0'], [0.09, 0.4, 0.735, 0.05, '#FF9CC0']] as const) {
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; bead(g, { at: [x + Math.cos(a) * r * 0.6, y, z + Math.sin(a) * r * 0.6], s: [r * 0.48, r * 0.3, r * 0.48], c: k }, 7, 5); }
    bead(g, { at: [x, y + r * 0.2, z], s: r * 0.36, c: k === '#FFD75E' ? '#FFFFFF' : '#FFC94A' }, 7, 5);
    g.ball(r, { at: [x * 0.9, y - 0.045, z], s: [1.1, 0.6, 1.1], c: PAL.leaf }, 8);
  }
  return { hard: g, radius: 0.4 };
}

function boat(p: Params): Model {
  const c = colorP(p, 'c0', '#F2707A'), g = new Toy(), L = 0.68, top = 0.36;
  // half width and rim height along the boat: t = 0 at the stern, 1 at the bow
  const half = (t: number): number => 0.36 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.8))), 0.62) * (t > 0.97 ? 0.75 : 1), rim = (t: number): number => top - 0.05 + 0.13 * Math.pow(Math.abs(t - 0.38) / 0.62, 2);
  const keel = (t: number): number => 0.0 + 0.2 * Math.pow(Math.max(0, (t - 0.55) / 0.45), 2.2) + 0.06 * Math.pow(Math.max(0, (0.15 - t) / 0.15), 2);
  const zAt = (t: number, k: number): number => -L + t * L * 2 - (t > 0.6 ? (1 - k) * 0.16 * ((t - 0.6) / 0.4) : 0);
  // the hull in three strips, so that the line of the water is clean: its colour below, cream above
  const strip = (a0: number, a1: number, n: number, paint: Paint): void => { g.add(sheet(24, n, (t, v) => { const a = a1 + (a0 - a1) * v, w = half(t), k = Math.pow(1 - Math.sin(a), 0.75); return [Math.sign(Math.cos(a)) * w * Math.pow(Math.abs(Math.cos(a)), 0.55), keel(t) + (rim(t) - keel(t)) * k, zAt(t, k)]; }), { c: paint }); };
  strip(0.5, Math.PI - 0.5, 12, { y: [shade(c, 0.22), lighten(c, 0.12)] }); strip(0, 0.5, 4, CREAM); strip(Math.PI - 0.5, Math.PI, 4, CREAM);
  // stern, deck and rim
  g.ball(0.2, { at: [0, 0.165, -L + 0.02], s: [1.18, 0.72, 0.22], c: tone(c, 0.2, 0.1) }, 16);
  g.add(sheet(20, 6, (t, v) => [(0.5 - v) * 2 * half(t) * 0.97, rim(t) - 0.055, zAt(t, 1)]), { c: tone(WOOD_L, 0.1, 0.1) });
  for (const s of SIDES) g.add(sheet(20, 1, (t, v) => [s * half(t) * 0.92, rim(t) - 0.07 + (s > 0 ? v : 1 - v) * 0.075, zAt(t, 1)]), { c: tone(WOOD_L, 0.2, 0) });
  const edge = (s: number): V3[] => Array.from({ length: 13 }, (_, i): V3 => { const t = i / 12; return [s * half(t), rim(t), zAt(t, 1)]; });
  for (const s of SIDES) g.tube(edge(s), 0.03, { c: tone(WOOD, 0.1, 0.25) }, 26, 8);
  g.capsule(0.03, 0.4, { at: [0, rim(0), -L], rot: [0, 0, Math.PI / 2], c: tone(WOOD, 0.1, 0.25) }, 8);
  g.ball(0.05, { at: [0, rim(1) + 0.005, L], c: GOLD }, 10);
  for (const s of SIDES) for (const t of [0.3, 0.5, 0.68]) { const x = s * half(t) * 0.985; g.cyl(0.043, 0.043, 0.036, { at: [x, 0.285, zAt(t, 0.7)], rot: [0, 0, Math.PI / 2], c: GOLD }, 14); g.cyl(0.028, 0.028, 0.048, { at: [x, 0.285, zAt(t, 0.7)], rot: [0, 0, Math.PI / 2], c: PANE }, 12); }
  // the mast, the great sail and the little one
  g.cyl(0.024, 0.034, 1.06, { at: [0, 0.82, 0.06], c: tone(WOOD, 0.12, 0.2) }, 10);
  const sail = (z0: number, z1: number, y0: number, y1: number, belly: number, paint: (u: number, v: number) => ColorLike): void => {
    for (const s of SIDES) g.add(sheet(10, 14, (u, vv) => { const v = s > 0 ? vv : 1 - vv; return [0.012 * s + belly * Math.sin(Math.PI * v) * (0.35 + 0.65 * u) * Math.pow(1 - v, 0.2) + 0.02, y0 + (y1 - y0) * v, z0 + (z1 - z0) * (1 - v) * u]; }), { c: { fn: q => mix(paint(0, (q.y - y0) / (y1 - y0)), '#B8A5E0', Math.max(0, 0.16 - (q.y - y0) * 0.3)) } });
  };
  sail(0.02, -0.62, 0.47, 1.3, 0.15, (_u, v) => (v > 0.3 && v < 0.52 ? lighten(c, 0.1) : WHITE));
  sail(0.12, 0.58, 0.47, 1.12, 0.11, () => '#FFE59A');
  g.capsule(0.022, 0.58, { at: [0, 0.455, -0.29], rot: [Math.PI / 2, 0, 0], c: tone(WOOD, 0.1, 0.2) }, 8);
  puff(g, [[0, 0], [0, 0.13], [-0.2, 0.065]], 0.03, { at: [0, 1.29, 0.05], rot: [0, -Math.PI / 2, 0], c: tone('#5FBFD0', 0.05, 0.1) }, 0.012, 0.02, 2);
  g.ball(0.035, { at: [0, 1.36, 0.06], c: GOLD }, 10);
  // a life ring on the stern
  g.hoop(0.075, 0.028, { at: [0, 0.29, -L - 0.05], c: { fn: q => (Math.floor(((Math.atan2(q.y, q.x) + Math.PI) / TAU) * 8) % 2 ? col(c) : col(WHITE)) } }, 32, 8);
  return { hard: g, radius: 0.6 };
}
const col = (c: ColorLike) => lighten(c, 0);

function plane(p: Params): Model {
  const c = colorP(p, 'c0', '#FF8B7B'), g = new Toy(), y = 0.45;
  // a fat body: white above, its colour below the belt
  g.turned([[0.001, -0.8], [0.055, -0.77], [0.1, -0.6], [0.19, -0.2], [0.245, 0.15], [0.245, 0.4], [0.2, 0.6], [0.11, 0.72], [0.001, 0.755]], { at: [0, y, 0], rot: [Math.PI / 2, 0, 0], c: { fn: (q, n) => (q.z > 0.075 ? mix(shade(c, 0.22), lighten(c, 0.06), 0.6 - n.z * 0.6) : mix('#EFE4F0', '#FFFFFF', Math.min(1, 0.55 - n.z * 0.6))) } }, 28, 5);
  // the wings: one long plank with round tips
  puff(g, [[-0.86, -0.12, 0.12], [-0.2, -0.17, 0.1], [0.2, -0.17, 0.1], [0.86, -0.12, 0.12], [0.86, 0.13, 0.12], [0.2, 0.22, 0.1], [-0.2, 0.22, 0.1], [-0.86, 0.13, 0.12]], 0.09, { at: [0, y - 0.09, 0.12], rot: [Math.PI / 2, 0, 0], c: { fn: (q, n) => mix(n.z > 0.2 ? shade(c, 0.24) : c, WHITE, Math.abs(Math.abs(q.x) - 0.62) < 0.07 ? 0.85 : 0.06) } }, 0.043, 0.1, 4);
  puff(g, [[-0.34, -0.09, 0.08], [0.34, -0.09, 0.08], [0.32, 0.09, 0.08], [-0.32, 0.09, 0.08]], 0.065, { at: [0, y + 0.04, -0.66], rot: [Math.PI / 2, 0, 0], c: { fn: (_q, n) => mix(shade(c, 0.2), lighten(c, 0.08), 0.5 - n.z * 0.5) } }, 0.03, 0.08, 3);
  side(g, [[-0.8, 0.45, 0.04], [-0.5, 0.5, 0.05], [-0.67, 0.86, 0.09], [-0.84, 0.86, 0.09]], 0.075, tone(c, 0.12, 0.12), 0.035, 0.08);
  // cockpit and windows
  g.ball(0.17, { at: [0, y + 0.19, 0.3], s: [0.92, 0.72, 1.18], c: { y: [mix(PANE, '#7FC4EC', 0.7), lighten(PANE, 0.35)] } }, 18);
  g.hoop(0.15, 0.022, { at: [0, y + 0.17, 0.31], s: [1.08, 0.9, 1], c: WHITE }, 18, 7, Math.PI);
  bead(g, { at: [-0.06, y + 0.3, 0.37], rot: [0.4, 0, 0.4], s: [0.03, 0.012, 0.045], c: '#FFFFFF' }, 8, 5);
  for (const s of SIDES) for (const [z, x] of [[0.1, 0.232], [-0.07, 0.208], [-0.24, 0.178]] as const) { g.cyl(0.044, 0.044, 0.03, { at: [s * x, y + 0.055, z], rot: [0, 0, Math.PI / 2 + s * 0.2], c: GOLD }, 14); g.cyl(0.031, 0.031, 0.045, { at: [s * x, y + 0.055, z], rot: [0, 0, Math.PI / 2 + s * 0.2], c: lighten(PANE, 0.1) }, 12); }
  // nose and propeller
  g.ring(0.15, 0.026, { at: [0, y, 0.668], rot: [Math.PI / 2, 0, 0], c: tone(CREAM, 0.1, 0.1) }, 20, 7);
  for (let i = 0; i < 3; i++) puff(g, [[-0.03, 0.02], [0.03, 0.02], [0.062, 0.3], [-0.062, 0.3]], 0.035, { at: [0, y, 0.795], rot: [0, 0, (i / 3) * TAU + 0.5], c: { y: ['#F2A33C', '#FFDB6E'] } }, 0.016, 0.05, 2);
  g.ball(0.075, { at: [0, y, 0.795], s: [1, 1, 1.15], c: tone(c, 0.14, 0.2) }, 14);
  // its wheels
  for (const s of SIDES) { g.tube([[s * 0.16, 0.32, 0.18], [s * 0.24, 0.12, 0.2]], 0.024, { c: CREAM }, 3, 7); wheel(g, 0.105, 0.09, [s * 0.27, 0.105, 0.2]); }
  g.tube([[0, 0.34, -0.55], [0, 0.07, -0.62]], 0.02, { c: CREAM }, 3, 6); wheel(g, 0.06, 0.05, [0, 0.06, -0.62]);
  return { hard: g, radius: 0.7 };
}

function train(p: Params): Model {
  const c = colorP(p, 'c0', '#EE6A74'), d = colorP(p, 'c1', '#56B4C6'), g = new Toy(), s0 = new Toy();
  // — the engine —
  side(g, rect(0.52, 0.29, 0.92, 0.13), 0.56, tone(TYRE, 0.05, 0.15), 0.05, 0.06);
  g.cyl(0.215, 0.215, 0.5, { at: [0, 0.545, 0.68], rot: [Math.PI / 2, 0, 0], c: { fn: (_q, n) => mix(shade(c, 0.22), lighten(c, 0.12), 0.5 - n.z * 0.5) } }, 28);
  for (const z of [0.5, 0.72]) g.ring(0.217, 0.02, { at: [0, 0.545, z], rot: [Math.PI / 2, 0, 0], c: GOLD }, 28, 7);
  g.ball(0.215, { at: [0, 0.545, 0.92], s: [1, 1, 0.3], c: tone(TYRE, 0.05, 0.28) }, 22);
  g.ring(0.21, 0.03, { at: [0, 0.545, 0.92], rot: [Math.PI / 2, 0, 0], c: tone(GOLD, 0.06, 0.1) }, 28, 8);
  lampFront(g, 0.075, [0, 0.6, 0.985]);
  for (let i = 0; i < 7; i++) { const a = -0.62 - (i / 6) * (Math.PI - 1.24); bead(g, { at: [Math.cos(a) * 0.148, 0.545 + Math.sin(a) * 0.148, 0.968], s: 0.017, c: GOLD }, 7, 5); }
  // chimney, dome and bell
  g.turned([[0.055, 0], [0.058, 0.13], [0.075, 0.22], [0.115, 0.28], [0.118, 0.315], [0.085, 0.32], [0.05, 0.3]], { at: [0, 0.73, 0.79], c: tone(TYRE, 0.05, 0.22) }, 20, 3);
  g.ring(0.115, 0.02, { at: [0, 1.028, 0.79], c: GOLD }, 20, 7); g.disc(0.1, { at: [0, 1.025, 0.79], c: '#5B4C7E' }, 14);
  g.ball(0.085, { at: [0, 0.77, 0.55], s: [1, 1.05, 1], c: tone(GOLD, 0.14, 0.25) }, 14);
  // the cab
  side(g, rect(0.255, 0.6, 0.4, 0.56), 0.58, tone(c, 0.2, 0.08), 0.06, 0.08);
  side(g, [[0.0, 0.88, 0.05], [0.52, 0.88, 0.05], [0.46, 0.98, 0.09], [0.06, 0.98, 0.09]], 0.7, tone(d, 0.12, 0.16), 0.05, 0.06);
  for (const k of SIDES) sideGlass(g, k * 0.29, rect(0.255, 0.7, 0.21, 0.21), 0.07, CREAM);
  for (const x of [-0.17, 0.17]) puff(g, rect(x, 0.76, 0.13, 0.14), 0.04, { at: [0, 0, 0.45], c: glass }, 0.015, 0.05, 2);
  // the cow-catcher
  puff(g, [[-0.27, 0.07], [0.27, 0.07], [0.2, 0.3], [-0.2, 0.3]], 0.12, { at: [0, 0, 0.965], rot: [-0.3, 0, 0], c: tone(GOLD, 0.16, 0.1) }, 0.04, 0.05);
  for (const x of [-0.14, 0, 0.14]) g.capsule(0.015, 0.12, { at: [x, 0.17, 1.035], rot: [-0.3, 0, -x * 0.7], c: shade(GOLD, 0.32) }, 6);
  for (const k of SIDES) {
    wheel(g, 0.2, 0.11, [k * 0.3, 0.2, 0.25], CREAM, GOLD); wheel(g, 0.135, 0.11, [k * 0.3, 0.135, 0.6], CREAM, GOLD); wheel(g, 0.135, 0.11, [k * 0.3, 0.135, 0.88], CREAM, GOLD);
    g.capsule(0.022, 0.6, { at: [k * 0.375, 0.17, 0.55], rot: [Math.PI / 2 - 0.03, 0, 0], c: tone(d, 0, 0.2) }, 8);
  }
  // — the hook and the car —
  g.capsule(0.03, 0.12, { at: [0, 0.27, -0.03], rot: [Math.PI / 2, 0, 0], c: TYRE }, 8);
  side(g, rect(-0.55, 0.27, 0.84, 0.1), 0.52, tone(TYRE, 0.05, 0.15), 0.04, 0.05);
  side(g, [[-0.93, 0.3, 0.06], [-0.17, 0.3, 0.06], [-0.12, 0.62, 0.06], [-0.98, 0.62, 0.06]], 0.6, tone(d, 0.2, 0.1), 0.06, 0.07);
  side(g, rect(-0.55, 0.62, 0.92, 0.075), 0.66, tone(CREAM, 0.12, 0), 0.035, 0.035);
  for (const k of SIDES) { for (const z of [-0.78, -0.32]) wheel(g, 0.135, 0.11, [k * 0.28, 0.135, z], CREAM, GOLD); puff(g, starPts(0.1), 0.04, { at: [k * 0.305, 0.455, -0.55], rot: [0, Math.PI / 2, 0], c: GOLD }, 0.015, 0.02, 2); }
  // its load: balls of every colour
  const load: [number, number, number, number, string][] = [[-0.13, 0.68, -0.8, 0.12, '#FFD75E'], [0.13, 0.67, -0.77, 0.13, '#FF9CC0'], [-0.13, 0.69, -0.54, 0.13, '#8FDDA0'], [0.14, 0.68, -0.51, 0.12, '#B79AF0'], [-0.12, 0.67, -0.29, 0.12, '#FF9E6E'], [0.13, 0.68, -0.27, 0.12, '#7CC6F2'], [0.0, 0.82, -0.64, 0.12, '#FF8B8B'], [0.01, 0.8, -0.4, 0.12, '#FFE27A']];
  for (const [x, y, z, r, k] of load) { s0.ball(r, { at: [x, y, z], c: tone(k, 0.18, 0.14) }, 14); bead(s0, { at: [x - r * 0.35, y + r * 0.75, z + r * 0.42], s: [r * 0.2, r * 0.12, r * 0.16], c: '#FFFFFF' }, 6, 4); }
  // three puffs of smoke
  puffs(s0, [[0, 1.13, 0.76, 0.095], [-0.02, 1.25, 0.66, 0.115], [0.0, 1.36, 0.5, 0.135]], 1.02, 1.5, '#DCD0F2');
  return { hard: g, soft: s0, radius: 0.8 };
}

function tractor(p: Params): Model {
  const c = colorP(p, 'c0', '#F0686E'), g = new Toy(), hub = '#FFD75E';
  // the bonnet
  side(g, [[-0.1, 0.36, 0.08], [0.8, 0.36, 0.1], [0.83, 0.74, 0.16], [-0.1, 0.82, 0.08]], 0.44, tone(c, 0.2, 0.12), 0.09, 0.12);
  for (const y of [0.49, 0.565, 0.64]) g.capsule(0.017, 0.16, { at: [0, y, 0.83], rot: [0, 0, Math.PI / 2], c: CREAM }, 8);
  for (const s of SIDES) { lampFront(g, 0.06, [s * 0.165, 0.67, 0.81]); for (const z of [0.3, 0.42, 0.54]) side(g, rect(z, 0.6, 0.045, 0.15), 0.02, shade(c, 0.32), 0.008, 0.02, [s * 0.222, 0, 0], 1); }
  // body, seat and floor
  side(g, rect(-0.36, 0.5, 0.72, 0.3), 0.5, tone(c, 0.22, 0.06), 0.08, 0.1);
  side(g, rect(0.3, 0.3, 0.9, 0.12), 0.26, tone(TYRE, 0.05, 0.1), 0.04, 0.05);
  side(g, [[-0.62, 0.64, 0.05], [-0.22, 0.64, 0.05], [-0.22, 0.74, 0.05], [-0.48, 0.74, 0.05], [-0.52, 1.0, 0.05], [-0.62, 1.0, 0.05]], 0.34, tone('#8A62B8', 0.1, 0.2), 0.045, 0.05);
  // steering wheel
  g.tube([[0, 0.76, 0.02], [0, 0.93, -0.06]], 0.02, { c: CREAM }, 3, 7); g.ring(0.11, 0.021, { at: [0, 0.945, -0.07], rot: [-0.5, 0, 0], c: TYRE }, 20, 7);
  // four posts and a roof
  for (const s of SIDES) { g.tube([[s * 0.25, 0.6, 0.02], [s * 0.255, 1.26, -0.06]], 0.026, { c: tone(CREAM, 0.12, 0) }, 3, 8); g.tube([[s * 0.25, 0.6, -0.66], [s * 0.255, 1.26, -0.62]], 0.026, { c: tone(CREAM, 0.12, 0) }, 3, 8); }
  side(g, [[-0.78, 1.23, 0.05], [0.12, 1.23, 0.05], [0.06, 1.34, 0.08], [-0.72, 1.34, 0.08]], 0.72, tone(c, 0.12, 0.16), 0.05, 0.06);
  // the pipe, with its little puffs
  g.cyl(0.032, 0.036, 0.36, { at: [0.09, 0.93, 0.5], c: tone(CREAM, 0.16, 0) }, 12); g.cyl(0.046, 0.046, 0.06, { at: [0.09, 1.1, 0.5], c: TYRE }, 12);
  // wheels: huge behind, small in front
  for (const s of SIDES) {
    big(g, 0.5, 0.25, [s * 0.4, 0.5, -0.36], hub);
    big(g, 0.255, 0.17, [s * 0.33, 0.255, 0.58], hub);
    g.hoop(0.565, 0.05, { at: [s * 0.36, 0.5, -0.36], rot: [0, -Math.PI / 2, 0], s: [1, 1, 2.3], c: tone(lighten(c, 0.1), 0.12, 0.14) }, 20, 8, Math.PI * 0.86);
  }
  g.capsule(0.05, 0.5, { at: [0, 0.255, 0.58], rot: [0, 0, Math.PI / 2], c: TYRE }, 8);
  return { hard: g, radius: 0.8 };
}

/** A tractor's wheel: a tyre with thick treads. */
function big(g: Geo, r: number, w: number, at: V3, hub: ColorLike): void {
  wheel(g, r * 0.95, w, at, hub, CREAM);
  const n = r > 0.4 ? 18 : 12;
  for (let i = 0; i < n; i++) for (const s of SIDES) {
    const a = ((i + (s > 0 ? 0.5 : 0)) / n) * TAU;
    g.box(w * 0.5, r * 0.11, r * 0.16, { at: [at[0] + s * w * 0.21, at[1] + Math.cos(a) * r * 0.945, at[2] + Math.sin(a) * r * 0.945], rot: [a, s * 0.0, 0], c: lighten(TYRE, 0.1) }, 0.0005);
  }
}

export const VEHICLES = { wo_car: car, wo_bus: bus, wo_truck: truck, wo_van: van, wo_bike: bike, wo_boat: boat, wo_plane: plane, wo_train: train, wo_tractor: tractor };
