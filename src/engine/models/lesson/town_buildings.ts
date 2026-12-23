/**
 * The buildings of the lessons. Each says what it is twice, without a word: from the street by its front, and from
 * above (the map of a town) by the big thing on its roof. Drawn in units of their own (a lot of 3.5 by 3.05, doors
 * for a tall child) and made small at the end (`U`).
 */
import { boxWindow, chimney, door, gableEnd, gableRoof, roundWindow } from '../buildings';
import type { Model, ModelFn, Params } from '../types';
import { starPts } from './vehicles';
import { CREAM, GOLD, Geo, INK, PAL, PANE, STONE, TAU, TYRE, Toy, WARM, WHITE, WOOD, WOOD_D, WOOD_L, archPts, bead, colorP, daisy, lampFront, lighten, limb, mix, plusPts, puff, puffs, rect, shade, sheet, shrub, side, tone, type ColorLike, type Pt, type V3 } from './town_parts';

const U = 0.46, SIDES = [-1, 1] as const;

/** Build in the big units, then shrink. */
const town = (fn: (g: Geo, s: Geo, p: Params) => void, radius = 0.8): ModelFn => p => {
  const G = new Toy(U), S = new Toy(U), g = new Geo(), s = new Geo();
  fn(G, S, p);
  g.merge(G, { s: U }); s.merge(S, { s: U });
  const m: Model = { hard: g, radius };
  if (s.vertexCount) m.soft = s;
  return m;
};

/** The ground of every building: a round-cornered slab, with a path to the door when `path` is given. */
function lot(g: Geo, c: ColorLike = '#EDE6F2', path?: { x: number; w: number; z: number; c?: ColorLike }): void {
  puff(g, rect(0, 0, 3.5, 3.05), 0.14, { at: [0, 0.07, 0], rot: [-Math.PI / 2, 0, 0], c: { fn: (_p, n) => mix(shade(c, 0.2), c, Math.max(0, n.z) * 0.8 + 0.2) } }, 0.06, 0.3);
  if (path) puff(g, [[path.x - path.w / 2, -1.5, 0.05], [path.x + path.w / 2, -1.5, 0.05], [path.x + path.w / 2, -path.z, 0.05], [path.x - path.w / 2, -path.z, 0.05]], 0.05, { at: [0, 0.15, 0], rot: [-Math.PI / 2, 0, 0], c: path.c ?? '#F8E0B4' }, 0.02, 0.05, 2);
}
const LAWN = '#A9E3A0', G0 = 0.14;

/** Walls: a round-cornered block standing on the lot; `z` is its middle. */
function walls(g: Geo, w: number, h: number, d: number, z: number, c: ColorLike, x = 0, r = 0.14): void {
  g.box(w, h + 0.1, d, { at: [x, G0 + h / 2 - 0.05, z], c: { y: [shade(c, 0.15), lighten(c, 0.08)] } }, r);
  g.box(w + 0.1, 0.2, d + 0.1, { at: [x, G0 + 0.08, z], c: tone(STONE, 0.16, 0) }, 0.06);
}
/** A flat roof with its raised edge. */
function flatRoof(g: Geo, w: number, d: number, y: number, z: number, edge: ColorLike, top: ColorLike, x = 0): void {
  g.box(w + 0.22, 0.26, d + 0.22, { at: [x, y + 0.08, z], c: tone(edge, 0.12, 0.08) }, 0.09);
  g.box(w - 0.1, 0.06, d - 0.1, { at: [x, y + 0.2, z], c: top }, 0.025);
}
/** A column with its foot and its head. */
function column(g: Geo, x: number, z: number, y: number, h: number, r: number, c: ColorLike = WHITE): void {
  g.cyl(r * 0.86, r, h, { at: [x, y + h / 2, z], c: { y: [shade(c, 0.16), c] } }, 14);
  for (const k of [0.32, -0.32, 0]) g.cyl(r * 0.16, r * 0.18, h * 0.86, { at: [x + Math.sin(k * 2.6) * r * 0.86, y + h / 2, z + Math.cos(k * 2.6) * r * 0.86], c: { y: [shade(c, 0.05), lighten(c, 0.2)] } }, 6);
  g.box(r * 2.7, 0.13, r * 2.7, { at: [x, y + 0.06, z], c: tone(c, 0.14, 0) }, 0.045);
  g.box(r * 2.8, 0.15, r * 2.8, { at: [x, y + h - 0.05, z], c: tone(c, 0.1, 0) }, 0.05);
}
/** Wide steps in front of a door, going up to the back. */
function steps(g: Geo, w: number, n: number, z0: number, dz: number, dy: number, x = 0, c: ColorLike = STONE): void {
  for (let i = 0; i < n; i++) g.box(w - i * 0.12, dy * (i + 1) + 0.02, 2 * dz, { at: [x, G0 + (dy * (i + 1)) / 2 - 0.01, z0 - i * dz], c: tone(c, 0.16, 0.1) }, 0.05);
}
/** A shop window: a wide warm pane with a white frame. */
function shopWindow(g: Geo, w: number, h: number, at: V3, frame: ColorLike = WHITE, pane: ColorLike = WARM): void {
  puff(g, rect(0, 0, w + 0.18, h + 0.18), 0.12, { at, c: tone(frame, 0.12, 0) }, 0.04, 0.14, 2);
  puff(g, rect(0, 0, w, h), 0.17, { at, c: { y: [mix(pane, '#FFC98A', 0.35), pane] }, glow: 0.9 }, 0.03, 0.1, 2);
}
/** Two glass doors with a white frame. */
function glassDoor(g: Geo, w: number, h: number, at: V3, frame: ColorLike = WHITE, pane: ColorLike = PANE): void {
  puff(g, rect(0, h / 2, w + 0.2, h + 0.1), 0.12, { at, c: tone(frame, 0.12, 0) }, 0.04, 0.12, 2);
  for (const s of SIDES) { puff(g, rect((s * w) / 4, h / 2 - 0.02, w / 2 - 0.06, h - 0.12), 0.17, { at, c: { y: [mix(pane, '#8CCBEE', 0.5), lighten(pane, 0.25)] } }, 0.03, 0.07, 2); g.capsule(0.028, 0.2, { at: [at[0] + s * 0.07, at[1] + h * 0.46, at[2] + 0.1], c: GOLD }, 8); }
}
function flag(g: Geo, at: V3, h: number, c: ColorLike, k = 1): void {
  g.cyl(0.03, 0.035, h, { at: [at[0], at[1] + h / 2, at[2]], c: tone(CREAM, 0.14, 0) }, 8);
  g.ball(0.065, { at: [at[0], at[1] + h, at[2]], c: GOLD }, 10);
  for (const s of SIDES) g.add(sheet(8, 3, (u, vv) => { const v = s > 0 ? vv : 1 - vv; return [0.03 + u * 0.62 * k, h - 0.1 - v * 0.4 * k, Math.sin(u * 5.2) * 0.07 * u + s * 0.012]; }), { at, c: { fn: p => mix(c, WHITE, Math.max(0, Math.sin((p.x / k) * 8) * 0.18 + 0.1)) } });
}

/** Striped awning sloping to the street, with its scallops; the same as the game's, with fewer corners. */
function awning(g: Geo, w: number, d: number, at: V3, c1: ColorLike, c2: ColorLike, n: number, tilt = 0.5): void {
  const a = new Toy(U), sw = w / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + sw * (i + 0.5), c = i % 2 ? c2 : c1;
    a.box(sw, 0.08, d, { at: [x, (-Math.sin(tilt) * d) / 2, (Math.cos(tilt) * d) / 2], rot: [tilt, 0, 0], c }, 0.0005);
    a.ball(sw / 2, { at: [x, -Math.sin(tilt) * d - 0.02, Math.cos(tilt) * d], s: [1, 0.8, 0.4], c: tone(c, 0.12, 0) }, 10);
  }
  g.merge(a, { at });
}
/** Witch-hat roof of a tower, with a fat brim. */
function hat(g: Geo, r: number, h: number, y: number, c: ColorLike, x: number, z: number): void {
  g.lathe([[r, 0], [r * 0.8, h * 0.17], [r * 0.6, h * 0.36], [r * 0.4, h * 0.6], [r * 0.2, h * 0.84], [0.001, h]], { at: [x, y, z], c: { y: [shade(c, 0.16), lighten(c, 0.1)] } }, 24);
  g.ring(r * 0.98, 0.075, { at: [x, y + 0.02, z], c: lighten(c, 0.22) }, 24, 7);
}

// ───────────────────────── home and school ─────────────────────────

const house = town((g, s, p) => {
  const roof = colorP(p, 'c0', '#F58472'), wall = colorP(p, 'c1', CREAM);
  lot(g, LAWN, { x: -0.55, w: 0.72, z: 0.5 });
  walls(g, 2.72, 2.1, 2.05, -0.36, wall);
  gableEnd(g, 2.66, 2.0, G0 + 2.0, 1.42, wall, -0.36);
  gableRoof(g, 2.7, 2.05, G0 + 2.0, 1.42, roof, { z: -0.36, over: 0.34, overZ: 0.24, thick: 0.26 });
  chimney(g, [0.82, 2.72, -0.7], '#F0AE96');
  puffs(s, [[0.82, 3.98, -0.7, 0.17], [0.94, 4.24, -0.74, 0.21], [0.86, 4.55, -0.8, 0.26]], 3.8, 4.8, '#DCD0F2');
  door(g, 0.78, 1.45, [-0.55, G0 + 0.06, 0.68], 0, '#5FC3CE');
  g.cyl(0.5, 0.54, 0.12, { at: [-0.55, G0 + 0.06, 0.8], s: [1, 1, 0.6], c: tone(STONE, 0.18, 0.1) }, 18);
  boxWindow(g, 0.72, 0.68, [0.66, G0 + 1.16, 0.69], 0, WHITE, s, [PAL.rose, PAL.lemon, PAL.lilac]);
  roundWindow(g, 0.3, [0, G0 + 2.5, 0.66]);
  for (const k of SIDES) win(g, 0.6, 0.62, [k * 1.37, G0 + 1.2, -0.4], WHITE, WARM, (k * Math.PI) / 2);
  // the garden: hedges, daisies and a low white fence with its gap
  for (const [x, z, r, f] of [[-1.45, 0.86, 0.24, '#FF9CC0'], [0.2, 0.92, 0.21, '#FFE27A'], [1.4, 0.8, 0.26, '#FF9CC0']] as const) shrub(s, [x, G0, z], r, PAL.leaf, f);
  daisy(s, [0.62, G0, 1.06], 0.24, 0.13, '#FF9CC0'); daisy(s, [0.95, G0, 1.12], 0.3, 0.14, '#FFFFFF'); daisy(s, [-1.12, G0, 1.12], 0.26, 0.13, '#FFD0A0');
  picket(g, 0.02, 1.6, 1.38, 5); picket(g, -1.6, -1.12, 1.38, 2);
});

/** A low white fence along x from `a` to `b` at depth `z`. */
function picket(g: Geo, a: number, b: number, z: number, n: number, h = 0.46): void {
  for (const y of [0.16, 0.32]) g.box(b - a, 0.065, 0.05, { at: [(a + b) / 2, G0 + y, z - 0.03], c: tone(CREAM, 0.12, 0) }, 0.02);
  for (let i = 0; i < n; i++) puff(g, [[-0.065, 0, 0.02], [0.065, 0, 0.02], [0.065, h - 0.09, 0.03], [0, h, 0.04], [-0.065, h - 0.09, 0.03]], 0.06, { at: [a + 0.09 + ((b - a - 0.18) * i) / (n - 1), G0, z + 0.02], c: tone(WHITE, 0.12, 0) }, 0.02, 0.03, 2);
}

const school = town((g, s, p) => {
  const wall = colorP(p, 'c1', '#FFB48E'), roof = colorP(p, 'c0', '#4FB0C4');
  lot(g, '#F3E3C6', { x: 0, w: 0.9, z: 0.6, c: '#FFF6E4' });
  walls(g, 3.2, 1.95, 1.7, -0.5, wall);
  g.box(3.26, 0.12, 1.76, { at: [0, G0 + 1.02, -0.5], c: WHITE }, 0.04);
  hip(g, 3.2, 1.7, G0 + 1.95, 0.85, roof, -0.5);
  for (const s2 of SIDES) for (const x of [0.86, 1.32]) { win(g, 0.3, 0.46, [s2 * x, G0 + 1.5, 0.36]); win(g, 0.3, 0.46, [s2 * x, G0 + 0.62, 0.36]); }
  // the tower: door, clock, bell
  walls(g, 1.24, 3.1, 1.2, 0.06, lighten(wall, 0.25));
  door(g, 0.74, 1.2, [0, G0 + 0.06, 0.66], 0, '#E9707C');
  g.cyl(0.5, 0.54, 0.12, { at: [0, G0 + 0.06, 0.8], s: [1, 1, 0.55], c: tone(STONE, 0.18, 0.1) }, 18);
  clock(g, 0.44, [0, G0 + 2.18, 0.68]);
  const y = G0 + 3.06;
  g.box(1.42, 0.16, 1.38, { at: [0, y + 0.03, 0.06], c: tone(WHITE, 0.12, 0) }, 0.06);
  for (const x of SIDES) for (const z of SIDES) g.cyl(0.085, 0.095, 0.86, { at: [x * 0.5, y + 0.5, 0.06 + z * 0.48], c: tone(WHITE, 0.14, 0) }, 10);
  bell(g, [0, y + 0.34, 0.06], 0.36);
  pyramid(g, 0.86, 0.78, y + 0.88, roof, 0.06);
  flag(g, [0, y + 1.5, 0.06], 0.92, '#F0719E');
  // hopscotch chalked on the yard, a round tree
  for (const [i, c] of ['#FF9CC0', '#FFD75E', '#8FDDF0', '#B79AF0'].entries()) puff(g, rect(0, 0, 0.27, 0.27), 0.05, { at: [1.12 + (i % 2 ? 0.16 : -0.02) - (i === 2 ? 0.14 : 0), G0 + 0.015, 0.68 + i * 0.22 - (i > 2 ? 0.22 : 0)], rot: [-Math.PI / 2, 0, 0], c }, 0.015, 0.06, 2);
  shrub(s, [-1.42, G0, 0.78], 0.25, PAL.leaf, '#FFE27A'); shrub(s, [-0.98, G0, 0.72], 0.2, PAL.leaf);
  s.cyl(0.07, 0.09, 0.6, { at: [-1.28, G0 + 0.3, 1.16], c: WOOD_D }, 8); s.ball(0.32, { at: [-1.28, G0 + 0.82, 1.16], c: tone(PAL.leaf, 0.24, 0.2) }, 14);
});

/** A tall window of two panes. */
function win(g: Geo, w: number, h: number, at: V3, frame: ColorLike = WHITE, pane: ColorLike = PANE, rotY = 0): void {
  const k = new Toy(U);
  puff(k, rect(0, 0, w + 0.13, h + 0.13), 0.08, { c: tone(frame, 0.1, 0) }, 0.03, 0.07, 2);
  puff(k, rect(0, 0, w, h), 0.12, { c: { y: [mix(pane, '#8CCBEE', pane === PANE ? 0.5 : 0), lighten(pane, 0.25)] }, glow: 0.8 }, 0.02, 0.05, 2);
  k.box(w, 0.045, 0.14, { c: frame }, 0.0005);
  g.merge(k, { at, rot: [0, rotY, 0] });
}
/** A roof that slopes on four sides, over walls w × d ending at y. */
function hip(g: Geo, w: number, d: number, y: number, h: number, c: ColorLike, z = 0): void {
  const W = w / 2 + 0.26, D = d / 2 + 0.26, r = 0.1;
  g.box(W * 2, 0.17, D * 2, { at: [0, y + 0.02, z], c: tone(lighten(c, 0.18), 0.14, 0) }, 0.07);
  const top: V3 = [W - D * 0.95, h, 0];
  const quad = (a: V3, b: V3, e: V3, f: V3, k: number): void => { g.add(sheet(1, 1, (u, v) => { const l = (i: 0 | 1 | 2): number => (a[i] * (1 - v) + b[i] * v) * (1 - u) + (f[i] * (1 - v) + e[i] * v) * u; return [l(0), l(1), l(2)]; }), { at: [0, y + 0.08, z], c: { y: [shade(c, k), lighten(c, 0.1)] } }); };
  const q = W - r, e = D - r, t = top[0], a: V3 = [-q, 0, e], b: V3 = [q, 0, e], f: V3 = [q, 0, -e], h2: V3 = [-q, 0, -e], l: V3 = [-t, h, 0], m: V3 = [t, h, 0];
  quad(a, b, m, l, 0.1); quad(b, f, m, m, 0.18); quad(f, h2, l, m, 0.16); quad(h2, a, l, l, 0.1);
  for (const [from, to] of [[a, l], [b, m], [f, m], [h2, l], [l, m]] as const) g.tube([[from[0], from[1] + y + 0.09, from[2] + z], [to[0], to[1] + y + 0.09, to[2] + z]], 0.07, { c: lighten(c, 0.24) }, 1, 8);
  for (const v of [l, m]) g.ball(0.085, { at: [v[0], v[1] + y + 0.09, v[2] + z], c: lighten(c, 0.24) }, 8);
}
function pyramid(g: Geo, r: number, h: number, y: number, c: ColorLike, z = 0): void {
  g.box(r * 1.82, 0.14, r * 1.82, { at: [0, y + 0.02, z], c: tone(lighten(c, 0.2), 0.14, 0) }, 0.06);
  g.cyl(0.05, r * 1.2, h, { at: [0, y + 0.07 + h / 2, z], rot: [0, Math.PI / 4, 0], c: { y: [shade(c, 0.12), lighten(c, 0.1)] }, flat: true }, 4);
}
function clock(g: Geo, r: number, at: V3): void {
  const k = new Toy(U);
  k.cyl(r, r, 0.12, { rot: [Math.PI / 2, 0, 0], c: '#FFFDF6' }, 26); k.hoop(r, 0.065, { at: [0, 0, 0.03], c: tone(GOLD, 0.12, 0.1) }, 28, 8);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; bead(k, { at: [Math.sin(a) * r * 0.78, Math.cos(a) * r * 0.78, 0.065], s: [i % 3 ? 0.022 : 0.036, i % 3 ? 0.022 : 0.036, 0.015], c: INK }, 7, 5); }
  k.capsule(0.028, r * 0.36, { at: [-0.087, -0.05, 0.085], rot: [0, 0, 2.094], c: INK }, 8); k.capsule(0.022, r * 0.6, { at: [0.0, 0.14, 0.095], c: '#E9606F' }, 8); k.ball(0.05, { at: [0, 0, 0.095], s: [1, 1, 0.6], c: '#E9606F' }, 10);
  g.merge(k, { at });
}
/** A golden bell hanging: `at` is its mouth's middle, `r` its mouth. */
function bell(g: Geo, at: V3, r: number, c: ColorLike = GOLD): void {
  g.turned([[r * 0.7, -0.01], [r, 0], [r * 0.98, r * 0.12], [r * 0.72, r * 0.42], [r * 0.62, r * 0.95], [r * 0.36, r * 1.3], [0.001, r * 1.38]], { at, c: { y: [mix(shade(c, 0.12), '#F09A3C', 0.4), lighten(c, 0.22)] } }, 22, 4);
  g.ball(r * 0.24, { at: [at[0], at[1] - r * 0.05, at[2]], c: '#D98B45' }, 10);
  g.hoop(r * 0.16, r * 0.07, { at: [at[0], at[1] + r * 1.46, at[2]], c: shade(c, 0.2) }, 12, 6);
}

// ───────────────────────── hospital, library, bank, museum ─────────────────────────

const hospital = town((g, s, p) => {
  const c = colorP(p, 'c0', '#F2607A'), wall = '#FFFDFB', trim = '#8FD8E4';
  lot(g, '#E3EFF4', { x: 0, w: 1.3, z: 0.6, c: '#FFFFFF' });
  walls(g, 3.2, 2.7, 1.6, -0.55, wall); flatRoof(g, 3.2, 1.6, G0 + 2.7, -0.55, trim, '#F4FAFC');
  walls(g, 1.9, 3.7, 1.9, -0.32, wall); flatRoof(g, 1.9, 1.9, G0 + 3.7, -0.32, trim, '#F4FAFC');
  for (const y of [1.0, 1.82]) g.box(3.26, 0.13, 1.66, { at: [0, G0 + y, -0.55], c: trim }, 0.05);
  // the cross: on the front, and lying on the roof for whoever looks from above
  puff(g, plusPts(0.66, 0.235), 0.2, { at: [0, G0 + 2.62, 0.7], c: tone(c, 0.12, 0.12) }, 0.07, 0.07);
  g.cyl(0.8, 0.8, 0.08, { at: [0, G0 + 3.93, -0.32], c: '#FFFFFF' }, 32); g.ring(0.8, 0.055, { at: [0, G0 + 3.96, -0.32], c: trim }, 32, 7);
  puff(g, plusPts(0.6, 0.21), 0.16, { at: [0, G0 + 4.0, -0.32], rot: [-Math.PI / 2, 0, 0], c: { fn: (_q, n) => mix(shade(c, 0.12), c, Math.max(0, n.z)) } }, 0.06, 0.07);
  for (const k of SIDES) {
    for (const y of [0.55, 1.41, 2.25]) win(g, 0.34, 0.42, [k * 1.28, G0 + y, 0.26]);
    for (const z of [-0.9, -0.3]) win(g, 0.34, 0.42, [k * 1.62, G0 + 2.25, z], WHITE, PANE, (k * Math.PI) / 2);
  }
  // the way in, under its little roof
  glassDoor(g, 0.95, 1.05, [0, G0 + 0.04, 0.65]);
  g.box(1.6, 0.14, 0.62, { at: [0, G0 + 1.27, 0.92], c: tone(c, 0.12, 0.14) }, 0.06);
  for (const k of SIDES) g.cyl(0.05, 0.05, 1.22, { at: [k * 0.68, G0 + 0.6, 1.12], c: tone(WHITE, 0.14, 0) }, 10);
  for (const k of SIDES) { shrub(s, [k * 1.12, G0, 0.62], 0.22, PAL.leaf); shrub(s, [k * 1.46, G0, 0.66], 0.18, PAL.leaf, k > 0 ? '#FF9CC0' : '#FFE27A'); }
  // the ambulance at the kerb
  const a = new Toy(U);
  side(a, [[-0.42, 0.1, 0.05], [0.42, 0.1, 0.05], [0.44, 0.3, 0.07], [0.3, 0.52, 0.09], [-0.42, 0.52, 0.08]], 0.44, tone(WHITE, 0.14, 0), 0.06, 0.08);
  side(a, rect(0, 0.25, 0.86, 0.06), 0.455, c, 0.02, 0.02); side(a, [[0.05, 0.33], [0.33, 0.33], [0.24, 0.47], [0.05, 0.47]], 0.46, PANE, 0.02, 0.04);
  puff(a, rect(0, 0.4, 0.32, 0.13), 0.04, { at: [0, 0, 0.36], rot: [-0.45, 0, 0], c: PANE }, 0.015, 0.04, 2);
  for (const k of SIDES) { puff(a, plusPts(0.1, 0.034), 0.03, { at: [k * 0.225, 0.4, -0.18], rot: [0, Math.PI / 2, 0], c }, 0.01, 0.01, 1); for (const z of [-0.25, 0.25]) { a.cyl(0.11, 0.11, 0.09, { at: [k * 0.2, 0.11, z], rot: [0, 0, Math.PI / 2], c: TYRE }, 14); a.cyl(0.055, 0.055, 0.1, { at: [k * 0.2, 0.11, z], rot: [0, 0, Math.PI / 2], c: CREAM }, 10); } }
  a.ball(0.06, { at: [0, 0.54, 0.08], s: [2, 0.8, 1], c: '#6FB8F5' }, 10);
  g.merge(a, { at: [-1.1, G0, 1.2], rot: [0, Math.PI / 2 - 0.12, 0], s: 0.95 });
});

/** An open book lying on y = 0, its spine along z, `w` half wide, `h` tall; turned and placed by the caller. */
function openBook(w: number, h: number, cover: ColorLike, page: ColorLike = '#FFFBEF'): Geo {
  const b = new Toy(U), top: Pt[] = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10; top.push([w * t, 0.1 + Math.sin(Math.PI * Math.pow(t, 0.62)) * w * 0.24]); }
  for (const s of SIDES) {
    puff(b, ([[0.02, 0.02], [w, 0.04], ...top.slice(1).reverse(), [0.02, 0.09]] as Pt[]).map(q => [q[0] * s, q[1]] as Pt), h, { c: { fn: (q, n) => (n.y > 0.35 ? mix('#E3D2EC', page, Math.min(1, Math.abs(q.x) / (w * 0.3))) : mix('#E8D6BE', page, 0.4)) } }, 0.02, 0.02, 2);
    puff(b, ([[0, -0.07], [w + 0.13, -0.05], [w + 0.13, 0.05], [0, 0.03]] as Pt[]).map(q => [q[0] * s, q[1]] as Pt), h + 0.2, { c: cover }, 0.03, 0.03, 2);
    // what is written, as soft lines that say nothing
    const y = (x: number): number => 0.1 + Math.sin(Math.PI * Math.pow(x / w, 0.62)) * w * 0.24;
    for (let i = 0; i < 4; i++) { if (s > 0 && i < 2) continue; const z = -h * 0.3 + i * h * 0.2, x0 = w * 0.2, x1 = i === 3 ? w * 0.62 : w * 0.88; b.tube([0, 0.33, 0.66, 1].map((k): V3 => { const x = x0 + (x1 - x0) * k; return [s * x, y(x) + 0.004, z]; }), 0.03, { s: 1, c: '#B9A6DA' }, 8, 5); }
  }
  puff(b, starPts(w * 0.24), 0.05, { at: [w * 0.52, y0(w), -h * 0.2], rot: [-Math.PI / 2, 0, 0], c: '#FF9CC0' }, 0.02, 0.03, 2);
  b.capsule(0.07, h + 0.06, { at: [0, 0.0, 0], rot: [Math.PI / 2, 0, 0], c: shade(cover, 0.18) }, 8);
  return b;
}
const y0 = (w: number): number => 0.1 + Math.sin(Math.PI * Math.pow(0.52, 0.62)) * w * 0.24;

const library = town((g, s, p) => {
  const c = colorP(p, 'c0', '#8E74D6'), wall = '#D9CBF6';
  lot(g, '#E9E2F5', { x: 0, w: 1.7, z: 0.5, c: '#FFF6E4' });
  walls(g, 3.0, 2.3, 1.9, -0.5, wall); flatRoof(g, 3.0, 1.9, G0 + 2.3, -0.5, c, lighten(c, 0.45));
  steps(g, 2.3, 3, 1.16, 0.16, 0.1);
  g.box(2.5, 0.2, 0.6, { at: [0, G0 + 2.18, 0.72], c: tone(WHITE, 0.12, 0) }, 0.07);
  for (const x of [-1.02, -0.5, 0.5, 1.02]) column(g, x, 0.76, G0 + 0.28, 1.86, 0.13);
  door(g, 0.62, 1.3, [0, G0 + 0.3, 0.48], 0, '#E9707C');
  // shelves in the windows and on the sides
  for (const x of [-1.18, 1.18]) { shopWindow(g, 0.42, 0.95, [x * 0.65, G0 + 1.2, 0.44]); }
  for (const k of SIDES) for (const z of [-0.95, -0.2]) books(g, [k * 1.5, G0 + 1.2, z], (k * Math.PI) / 2, 0.62);
  // the book, open over the door as if it had just landed there
  const b = openBook(1.06, 1.42, '#3FAFC0');
  g.merge(b, { at: [0, G0 + 3.02, -0.24], rot: [0.92, 0, 0] });
  for (const x of [-0.55, 0.55]) g.box(0.2, 0.75, 0.24, { at: [x, G0 + 2.6, -0.62], c: tone(c, 0.12, 0.2) }, 0.07);
  // two piles of books beside the steps
  const pile = (x: number, z: number, list: [string, number, number][]): void => { let y = G0; for (const [k, w, r] of list) { bookFlat(g, [x, y, z], w, r, k); y += 0.17; } };
  pile(-1.42, 1.1, [['#FF8B7B', 0.5, 0.1], ['#FFD75E', 0.44, -0.2], ['#69CDB4', 0.4, 0.25]]); pile(1.42, 1.12, [['#6FB8F5', 0.5, -0.15], ['#FF9CC0', 0.44, 0.2]]);
  shrub(s, [-1.5, G0, 0.62], 0.2, PAL.leaf); shrub(s, [1.5, G0, 0.62], 0.2, PAL.leaf);
});
/** A window full of books: fat spines of every colour. */
function books(g: Geo, at: V3, rotY: number, w: number): void {
  const k = new Toy(U), C = ['#FF8B7B', '#FFD75E', '#69CDB4', '#6FB8F5', '#FF9CC0'];
  puff(k, rect(0, 0, w + 0.14, 1.0), 0.08, { c: tone(WHITE, 0.1, 0) }, 0.03, 0.08, 2); puff(k, rect(0, 0, w, 0.86), 0.1, { c: '#8E7BC4' }, 0.02, 0.05, 2);
  for (const y of [-0.4, 0.04]) for (let i = 0; i < 5; i++) { const h = 0.27 + ((i * 3 + (y > 0 ? 1 : 0)) % 4) * 0.03; k.box(w / 5 - 0.012, h, 0.13, { at: [-w / 2 + (w / 5) * (i + 0.5), y + h / 2, 0.01], c: tone(C[(i + (y > 0 ? 2 : 0)) % 5]!, 0.1, 0.1) }, 0.0005); }
  k.box(w, 0.04, 0.14, { at: [0, 0.02, 0], c: WHITE }, 0.01);
  g.merge(k, { at, rot: [0, rotY, 0] });
}
function bookFlat(g: Geo, at: V3, w: number, yaw: number, c: ColorLike): void {
  const k = new Toy(U);
  k.box(w, 0.045, w * 0.74, { at: [0, 0.022, 0], c }, 0.015); k.box(w, 0.045, w * 0.74, { at: [0, 0.145, 0], c: lighten(c, 0.1) }, 0.015);
  k.box(w - 0.06, 0.09, w * 0.68, { at: [0.0, 0.083, 0], c: '#FFF8E6' }, 0.012); k.box(w, 0.16, 0.05, { at: [0, 0.083, w * 0.35], c }, 0.02);
  g.merge(k, { at, rot: [0, yaw, 0] });
}

const bank = town((g, s, p) => {
  const c = colorP(p, 'c0', '#5E9FE0'), wall = '#CFE6F8';
  lot(g, '#E6ECF5', { x: 0, w: 1.9, z: 0.5, c: '#FFF6E4' });
  walls(g, 2.9, 2.0, 1.75, -0.55, wall);
  steps(g, 3.0, 3, 1.14, 0.17, 0.1);
  g.box(2.94, 0.3, 0.9, { at: [0, G0 + 0.15, 0.58], c: tone(STONE, 0.14, 0.1) }, 0.06);
  for (const x of [-1.16, -0.52, 0.52, 1.16]) column(g, x, 0.8, G0 + 0.3, 1.66, 0.16);
  // the strong door: round, with its wheel
  g.cyl(0.52, 0.52, 0.14, { at: [0, G0 + 0.98, 0.36], rot: [Math.PI / 2, 0, 0], c: tone('#B4A7CC', 0.12, 0.1) }, 28); g.hoop(0.52, 0.07, { at: [0, G0 + 0.98, 0.42], c: tone(WHITE, 0.12, 0) }, 28, 8);
  for (let i = 0; i < 3; i++) g.capsule(0.035, 0.42, { at: [0, G0 + 0.98, 0.5], rot: [0, 0, (i / 3) * Math.PI], c: GOLD }, 8);
  g.hoop(0.17, 0.035, { at: [0, G0 + 0.98, 0.5], c: GOLD }, 18, 7); g.ball(0.08, { at: [0, G0 + 0.98, 0.52], c: tone(GOLD, 0.1, 0.3) }, 10);
  // the pediment runs all the way back as the roof
  const yT = G0 + 2.02;
  g.box(3.3, 0.24, 2.62, { at: [0, yT + 0.1, -0.16], c: tone(WHITE, 0.12, 0) }, 0.09);
  puff(g, [[-1.52, 0, 0.06], [1.52, 0, 0.06], [0, 0.78, 0.12]], 2.36, { at: [0, yT + 0.18, -0.16], c: tone(lighten(c, 0.55), 0.08, 0.1) }, 0.05, 0.06);
  for (const k of SIDES) g.box(1.86, 0.17, 2.66, { at: [k * 0.81, yT + 0.66, -0.16], rot: [0, 0, -k * 0.475], c: tone(c, 0.14, 0.14) }, 0.07);
  // the coin on top, and two piles of its sisters
  coin(g, 0.66, [0, yT + 1.6, -0.02], 0.2, -0.3);
  g.box(0.62, 0.3, 0.44, { at: [0, yT + 0.98, -0.12], c: tone(WHITE, 0.12, 0) }, 0.08);
  for (const [x, z, n] of [[-1.42, 1.22, 3], [1.36, 1.26, 5], [1.02, 1.36, 2]] as const) for (let i = 0; i < n; i++) coinFlat(g, [x + (i % 2) * 0.03, G0 + 0.05 + i * 0.09, z], 0.19);
  for (const k of SIDES) for (const z of [-0.95, -0.3]) win(g, 0.36, 0.72, [k * 1.47, G0 + 1.15, z], WHITE, PANE, (k * Math.PI) / 2);
  shrub(s, [-1.55, G0, -1.2], 0.18, PAL.leaf);
});
function coin(g: Geo, r: number, at: V3, w: number, lean: number): void {
  const k = new Toy(U), rim = { y: [mix(GOLD, '#EE9A34', 0.55), lighten(GOLD, 0.12)] as [ColorLike, ColorLike] };
  k.cyl(r * 0.86, r * 0.86, w * 0.8, { rot: [Math.PI / 2, 0, 0], c: '#FFDF7E' }, 34); k.hoop(r * 0.87, w * 0.55, { c: rim }, 36, 10);
  for (const z of SIDES) puff(k, starPts(r * 0.52), 0.1, { at: [0, -0.01, z * w * 0.42], c: { y: ['#F0A03A', '#FFC44A'] } }, 0.035, 0.06, 2);
  g.merge(k, { at, rot: [lean, 0, 0] });
}
function coinFlat(g: Geo, at: V3, r: number): void {
  g.cyl(r, r, 0.08, { at, c: { y: [mix(GOLD, '#EE9A34', 0.6), '#FFDF7E'] } }, 20); g.ring(r * 0.9, 0.022, { at: [at[0], at[1] + 0.035, at[2]], c: '#FFCF55' }, 20, 6);
}

const museum = town((g, s, p) => {
  const c = colorP(p, 'c0', '#4DB6A6'), wall = '#FFE3BE';
  lot(g, '#F1E7DA', { x: 0.2, w: 1.5, z: 0.5, c: '#FFF9EC' });
  walls(g, 3.1, 1.9, 1.75, -0.58, wall); flatRoof(g, 3.1, 1.75, G0 + 1.9, -0.58, WHITE, '#F7E9D6');
  // the middle with its dome
  walls(g, 1.7, 2.15, 1.9, -0.46, lighten(wall, 0.35), 0.2); g.box(1.94, 0.2, 2.1, { at: [0.2, G0 + 2.2, -0.46], c: tone(WHITE, 0.12, 0) }, 0.07);
  g.cyl(0.82, 0.86, 0.34, { at: [0.2, G0 + 2.44, -0.46], c: tone(WHITE, 0.14, 0) }, 28);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; bead(g, { at: [0.2 + Math.sin(a) * 0.84, G0 + 2.45, -0.46 + Math.cos(a) * 0.84], s: [0.09, 0.12, 0.09], c: '#8E7BC4' }, 8, 6); }
  g.dome(0.86, { at: [0.2, G0 + 2.6, -0.46], s: [1, 0.86, 1], c: tone(c, 0.18, 0.2) }, 28, false); g.ring(0.86, 0.07, { at: [0.2, G0 + 2.62, -0.46], c: lighten(c, 0.35) }, 28, 8);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2; g.tube(Array.from({ length: 6 }, (_, j): V3 => { const e = (j / 5) * 1.45; return [0.2 + Math.sin(a) * Math.cos(e) * 0.87, G0 + 2.6 + Math.sin(e) * 0.75, -0.46 + Math.cos(a) * Math.cos(e) * 0.87]; }), 0.03, { c: lighten(c, 0.3) }, 8, 5); }
  g.cyl(0.14, 0.17, 0.2, { at: [0.2, G0 + 3.42, -0.46], c: tone(WHITE, 0.1, 0) }, 12); g.ball(0.13, { at: [0.2, G0 + 3.6, -0.46], c: tone(GOLD, 0.1, 0.2) }, 12);
  steps(g, 1.95, 3, 1.18, 0.17, 0.1, 0.2);
  for (const x of [-0.42, 0.82]) column(g, x, 0.74, G0 + 0.3, 1.74, 0.13);
  g.box(1.7, 0.18, 0.55, { at: [0.2, G0 + 2.08, 0.72], c: tone(WHITE, 0.12, 0) }, 0.06);
  door(g, 0.66, 1.25, [0.2, G0 + 0.3, 0.52], 0, '#8E74D6');
  // a banner with an old vase, a vase of its own on a stand
  puff(g, rect(1.3, 1.2, 0.36, 0.95), 0.07, { at: [0, G0, 0.32], c: tone('#F2836F', 0.1, 0.1) }, 0.02, 0.05, 2); puff(g, starPts(0.13), 0.05, { at: [1.3, G0 + 1.24, 0.36], c: GOLD }, 0.02, 0.02, 2);
  g.box(0.42, 0.36, 0.42, { at: [1.4, G0 + 0.18, 1.12], c: tone(WHITE, 0.14, 0) }, 0.06); vase(g, [1.4, G0 + 0.36, 1.12], 0.62);
  dino(s, [-1.12, G0, 0.98], 1);
});
function vase(g: Geo, at: V3, h: number): void {
  const c = '#F08A5C', band = '#5B6FC0';
  g.turned([[0.001, 0], [0.13, 0], [0.12, 0.06], [0.24, 0.34], [0.2, 0.55], [0.09, 0.7], [0.1, 0.82], [0.16, 0.94], [0.14, 0.97], [0.05, 0.9]].map(q => [q[0]! * h * 1.25, q[1]! * h] as [number, number]), { at, c: { fn: q => { const t = q.y / h; return (t > 0.36 && t < 0.5) || t > 0.86 ? lighten(band, 0.1) : mix(shade(c, 0.16), lighten(c, 0.12), t); } } }, 20, 5);
  for (const k of SIDES) g.tube([[k * 0.12 * h, 0.82 * h, 0], [k * 0.33 * h, 0.78 * h, 0], [k * 0.27 * h, 0.52 * h, 0]], 0.035 * h * 1.3, { at, c: shade(c, 0.1) }, 10, 6);
}
/** The long-necked dinosaur who waits at the museum. */
function dino(g: Geo, at: V3, k: number): void {
  const d = new Toy(U), c = '#7FCF8E', paint = tone(c, 0.2, 0.18);
  limb(d, [[0.18, 0.5, -0.72], [0.05, 0.42, -0.5], [0, 0.56, -0.15], [0, 0.62, 0.12], [0.02, 1.05, 0.34], [0.04, 1.6, 0.36], [0.06, 1.86, 0.44]], t => (t < 0.34 ? 0.045 + 0.32 * Math.pow(t / 0.34, 1.3) : t < 0.46 ? 0.365 - (t - 0.34) * 0.9 : 0.257 - 0.135 * Math.min(1, (t - 0.46) / 0.26)), { c: { fn: q => mix(shade(c, 0.22), lighten(c, 0.16), Math.min(1, q.y / 1.8 + 0.18)) } }, 30, 14);
  d.ball(0.36, { at: [0, 0.52, -0.08], s: [0.95, 0.92, 1.15], c: paint }, 18); d.ball(0.28, { at: [0, 0.42, 0.06], s: [0.8, 0.7, 1.0], c: lighten('#FFF0B8', 0.1) }, 14);
  for (const x of SIDES) for (const z of [-0.3, 0.16]) { d.capsule(0.115, 0.16, { at: [x * 0.21, 0.2, z], c: tone(c, 0.22, 0.02) }, 10); for (const e of SIDES) bead(d, { at: [x * 0.21 + e * 0.05, 0.05, z + 0.1], s: [0.035, 0.03, 0.025], c: CREAM }, 6, 4); }
  d.ball(0.21, { at: [0.06, 1.93, 0.52], s: [0.94, 0.86, 1.2], c: paint }, 16);
  for (const x of SIDES) { d.ball(0.042, { at: [0.06 + x * 0.15, 1.99, 0.63], s: [0.6, 1.2, 0.9], c: INK }, 10); bead(d, { at: [0.06 + x * 0.17, 2.015, 0.65], s: 0.013, c: '#FFFFFF' }, 6, 4); bead(d, { at: [0.06 + x * 0.155, 1.9, 0.67], s: [0.03, 0.026, 0.035], c: '#FF9CAE' }, 8, 5); bead(d, { at: [0.06 + x * 0.045, 1.965, 0.765], s: 0.013, c: shade(c, 0.45) }, 6, 4); }
  d.tube([[-0.03, 1.87, 0.735], [0.06, 1.845, 0.765], [0.15, 1.87, 0.735]], 0.014, { c: INK }, 8, 6);
  for (const [x, y, z, r] of [[0.0, 0.86, -0.12, 0.09], [-0.17, 0.78, -0.24, 0.07], [0.2, 0.76, -0.05, 0.075], [0.02, 0.77, -0.4, 0.07], [-0.15, 1.12, 0.32, 0.05], [0.15, 1.35, 0.36, 0.045]] as const) bead(d, { at: [x, y, z], s: [r, r * 0.6, r], c: '#4FAE7B' }, 9, 6);
  g.merge(d, { at, s: k, rot: [0, 0.34, 0] });
}

// ───────────────────────── the shops ─────────────────────────

const bakery = town((g, s, p) => {
  const c = colorP(p, 'c0', '#FF8FAE'), wall = '#FFE4BD';
  lot(g, '#F5E3CC', { x: -0.72, w: 0.8, z: 0.6, c: '#FFF9EC' });
  walls(g, 3.0, 2.15, 2.0, -0.4, wall); flatRoof(g, 3.0, 2.0, G0 + 2.15, -0.4, '#C98A5C', '#F3C795');
  door(g, 0.74, 1.4, [-0.76, G0 + 0.06, 0.62], 0, '#B9744E');
  shopWindow(g, 1.3, 0.86, [0.6, G0 + 0.95, 0.6]);
  awning(g, 3.1, 0.72, [0, G0 + 1.92, 0.58], c, '#FFFFFF', 8);
  // the breads in the window: loaves on a board
  g.box(1.36, 0.08, 0.34, { at: [0.6, G0 + 0.58, 0.76], c: tone(WOOD_L, 0.12, 0.1) }, 0.03);
  loaf(g, [0.2, G0 + 0.7, 0.78], 0.2, 0.3); loaf(g, [0.62, G0 + 0.71, 0.78], 0.22, -0.2); bun(g, [1.02, G0 + 0.69, 0.78], 0.15);
  // the croissant, as big as a sofa
  const k = new Toy(U); croissant(k); g.merge(k, { at: [0, G0 + 3.06, -0.36], rot: [0.72, 0, 0], s: 1.16 });
  for (const x of [-0.62, 0.62]) g.cyl(0.09, 0.11, 0.5, { at: [x, G0 + 2.4, -0.5], c: '#C98A5C' }, 10);
  // a basket of long loaves at the door
  g.cyl(0.25, 0.2, 0.42, { at: [1.32, G0 + 0.21, 1.14], c: tone('#D9A266', 0.18, 0.1) }, 16); g.ring(0.25, 0.045, { at: [1.32, G0 + 0.42, 1.14], c: '#F0C891' }, 18, 7); g.ring(0.225, 0.03, { at: [1.32, G0 + 0.2, 1.14], c: '#F0C891' }, 18, 6);
  for (const [x, z, a, b] of [[-0.09, 0, 0.22, -0.05], [0.08, 0.06, -0.24, 0.12], [0.02, -0.09, -0.02, -0.2]] as const) { g.capsule(0.075, 0.62, { at: [1.32 + x, G0 + 0.62, 1.14 + z], rot: [b, 0, a], c: { y: ['#D08A48', '#F6C983'] } }, 10); for (const y of [0.1, 0.24]) bead(g, { at: [1.32 + x - Math.sin(a) * y, G0 + 0.62 + y, 1.14 + z + 0.065], rot: [0, 0, 0.7], s: [0.055, 0.018, 0.02], c: '#FFF0CC' }, 7, 4); }
  for (const k2 of SIDES) win(g, 0.5, 0.6, [k2 * 1.52, G0 + 1.15, -0.4], WHITE, WARM, (k2 * Math.PI) / 2);
  shrub(s, [-1.46, G0, 0.92], 0.21, PAL.leaf, '#FFE27A');
});
function loaf(g: Geo, at: V3, r: number, yaw: number): void {
  const k = new Toy(U);
  k.ball(r, { s: [1.25, 0.72, 0.8], c: { y: ['#CB8242', '#F5C27A'] } }, 14);
  for (const x of [-0.5, 0, 0.5]) bead(k, { at: [x * r, r * 0.66 - Math.abs(x) * r * 0.16, r * 0.1], rot: [0, 0.5, 0], s: [r * 0.1, r * 0.09, r * 0.36], c: '#FFEFC9' }, 7, 5);
  g.merge(k, { at, rot: [0, yaw, 0] });
}
function bun(g: Geo, at: V3, r: number): void {
  g.ball(r, { at, s: [1, 0.78, 1], c: { y: ['#CB8242', '#F5C27A'] } }, 14); g.ball(r * 0.9, { at: [at[0], at[1] + r * 0.16, at[2]], s: [1, 0.72, 1], c: '#FFB8D0' }, 14);
  for (let i = 0; i < 6; i++) { const a = i * 2.4; bead(g, { at: [at[0] + Math.sin(a) * r * 0.5, at[1] + r * 0.72, at[2] + Math.cos(a) * r * 0.5], s: r * 0.09, c: '#FFFFFF' }, 5, 4); }
}
/** A croissant lying down, its horns toward +z: seven fat folds along a bow. */
export function croissant(g: Geo): void {
  const N = 7;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), a = Math.PI * (0.06 + 0.88 * t), k = Math.sin(a), r = 0.13 + 0.25 * Math.pow(k, 0.9), x = Math.cos(a) * 0.86, z = -Math.sin(a) * 0.62 + 0.36;
    g.ball(r, { at: [x, 0, z], rot: [0, a - Math.PI / 2, 0], s: [0.78, 0.92, 1.02], c: { fn: (q, n) => mix(mix('#B96A32', '#D98B45', 0.5), '#FBD08A', Math.min(1, Math.max(0, n.y * 0.55 + 0.42 + (Math.abs(q.x) / r) * 0.12))) } }, 18);
    // the crease that closes each fold
    if (i < N - 1) { const b = a + (Math.PI * 0.88) / (N - 1) / 2, kr = (0.13 + 0.25 * Math.pow(Math.sin(b), 0.9)) * 0.86; g.hoop(kr, 0.028, { at: [Math.cos(b) * 0.86, 0, -Math.sin(b) * 0.62 + 0.36], rot: [0, b, 0], s: [1.02, 0.94, 1], c: '#C67B3C' }, 18, 6); }
  }
  for (const s of SIDES) g.ball(0.1, { at: [s * 0.86, 0, 0.42], s: [0.9, 0.85, 1.3], c: { y: ['#B96A32', '#E9A85C'] } }, 10);
}

const store = town((g, s, p) => {
  const c = colorP(p, 'c0', '#58BE8B'), wall = '#D8F3DC';
  lot(g, '#E9EFE2', { x: 0, w: 0.86, z: 0.6, c: '#FFF9EC' });
  walls(g, 3.1, 2.15, 1.95, -0.45, wall); flatRoof(g, 3.1, 1.95, G0 + 2.15, -0.45, c, lighten(c, 0.6));
  glassDoor(g, 0.78, 1.36, [0, G0 + 0.04, 0.54]);
  for (const x of [-1.05, 1.05]) shopWindow(g, 0.72, 0.72, [x, G0 + 1.12, 0.52]);
  awning(g, 3.2, 0.82, [0, G0 + 1.98, 0.52], c, '#FFFFFF', 8);
  // crates of fruit
  crate(g, s, [-1.12, G0, 0.98], ['#F0626C', '#F0626C'], 0.7); crate(g, s, [1.12, G0, 0.98], ['#FFA94D', '#FFA94D'], 0.7);
  // on the roof, the bag of the shopping
  const k = new Toy(U), f = new Toy(U), paper = '#E8B98A';
  puff(k, [[-0.5, 0, 0.05], [0.5, 0, 0.05], [0.56, 1.06, 0.03], [-0.56, 1.06, 0.03]], 0.66, { c: tone(paper, 0.18, 0.18) }, 0.06, 0.05);
  k.heart(0.44, 0.12, { at: [0, 0.52, 0.34], c: tone('#F0626C', 0.08, 0.14) });
  const zig: Pt[] = [[-0.55, 0.95, 0.01]]; for (let i = 0; i <= 8; i++) zig.push([-0.55 + (1.1 * i) / 8, i % 2 ? 1.17 : 1.07, 0.01]); zig.push([0.55, 0.95, 0.01]);
  for (const z of SIDES) puff(k, zig, 0.05, { at: [0, 0, z * 0.32], c: lighten(paper, 0.25) }, 0.012, 0.01, 1);
  k.box(1.0, 0.1, 0.56, { at: [0, 1.02, 0], c: '#B98660' }, 0.03);
  f.capsule(0.13, 0.9, { at: [-0.3, 1.35, -0.06], rot: [0, 0, 0.2], c: { y: ['#D08A48', '#F6C983'] } }, 12); for (const y of [0.05, 0.25, 0.45]) bead(f, { at: [-0.3 - y * 0.2, 1.38 + y, 0.06], rot: [0, 0, 0.7], s: [0.09, 0.028, 0.03], c: '#FFF0CC' }, 7, 4);
  apple(f, [0.06, 1.2, 0.1], 0.24, '#F0626C'); apple(f, [0.36, 1.12, 0.14], 0.17, '#FFA94D');
  // a lettuce, all frills
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, q = i % 2 ? 0.17 : 0.12; f.ball(0.13, { at: [0.3 + Math.sin(a) * q, 1.27 + (i % 3) * 0.05, -0.13 + Math.cos(a) * q * 0.8], s: [1, 1.1, 1], c: { y: [PAL.moss, '#B9EC9C'] } }, 9); }
  f.ball(0.17, { at: [0.3, 1.38, -0.13], c: { y: [PAL.leaf, '#D3F5B4'] } }, 12);
  g.merge(k, { at: [0, G0 + 2.36, -0.5], rot: [-0.05, 0.12, 0], s: 1.08 }); s.merge(f, { at: [0, G0 + 2.36, -0.5], rot: [-0.05, 0.12, 0], s: 1.08 });
});
function apple(g: Geo, at: V3, r: number, c: ColorLike): void {
  g.ball(r, { at, s: [1, 0.92, 1], c: tone(c, 0.2, 0.18) }, 14); g.cyl(r * 0.08, r * 0.08, r * 0.35, { at: [at[0], at[1] + r, at[2]], rot: [0, 0, 0.25], c: WOOD_D }, 6);
  bead(g, { at: [at[0] + r * 0.28, at[1] + r * 1.02, at[2]], rot: [0, 0, 0.5], s: [r * 0.28, r * 0.09, r * 0.15], c: PAL.leaf }, 8, 5); bead(g, { at: [at[0] - r * 0.4, at[1] + r * 0.5, at[2] + r * 0.66], s: [r * 0.12, r * 0.14, r * 0.06], c: '#FFFFFF' }, 6, 4);
}
/** A wooden crate on short legs, leaning to the street, full of round fruit. */
function crate(g: Geo, s: Geo, at: V3, c: [ColorLike, ColorLike], w: number): void {
  const k = new Toy(U), f = new Toy(U), d = 0.42;
  k.box(w, 0.06, d, { at: [0, 0.03, 0], c: WOOD }, 0.02);
  for (const z of SIDES) for (const y of [0.1, 0.22]) k.box(w, 0.09, 0.05, { at: [0, y, (z * d) / 2], c: tone(WOOD_L, 0.12, 0.1) }, 0.02);
  for (const x of SIDES) k.box(0.05, 0.26, d, { at: [(x * w) / 2, 0.14, 0], c: tone(WOOD, 0.12, 0.1) }, 0.02);
  const n = 4; for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) f.ball(0.095, { at: [-w / 2 + 0.12 + ((w - 0.24) * i) / (n - 1), 0.27 + (i % 2) * 0.012, (j - 0.5) * 0.18], c: tone(c[(i + j) % 2]!, 0.2, 0.2) }, 12);
  for (let i = 0; i < 3; i++) { f.ball(0.09, { at: [-w * 0.27 + w * 0.27 * i, 0.39, -0.01], c: tone(c[0], 0.12, 0.24) }, 12); bead(f, { at: [-w * 0.27 + w * 0.27 * i + 0.02, 0.485, -0.01], rot: [0, 0, 0.4], s: [0.05, 0.016, 0.03], c: PAL.leaf }, 7, 4); }
  const x = { at: [at[0], at[1] + 0.26, at[2]] as V3, rot: [0.24, 0, 0] as V3 };
  g.merge(k, x); s.merge(f, x);
  for (const sx of SIDES) g.box(0.06, 0.34, 0.34, { at: [at[0] + sx * (w / 2 - 0.08), at[1] + 0.15, at[2] - 0.02], c: tone(WOOD, 0.16, 0) }, 0.02);
}

const cinema = town((g, s, p) => {
  const c = colorP(p, 'c0', '#7E68C8'), hot = '#F0719E';
  lot(g, '#E8DFF4', { x: 0, w: 1.7, z: 0.4, c: '#F08AA8' });
  walls(g, 3.1, 2.35, 1.95, -0.48, c); flatRoof(g, 3.1, 1.95, G0 + 2.35, -0.48, lighten(c, 0.3), lighten(c, 0.55));
  // the great sign over the doors: cream, with its row of bulbs
  g.box(2.84, 0.86, 0.72, { at: [0, G0 + 1.78, 0.72], c: tone(hot, 0.14, 0.1) }, 0.12);
  puff(g, rect(0, 0, 2.42, 0.5), 0.1, { at: [0, G0 + 1.78, 1.07], c: '#FFF8E4', glow: 0.6 }, 0.03, 0.1, 2);
  for (const x of [-0.78, 0, 0.78]) reel(g, 0.2, [x, G0 + 1.78, 1.13]);
  const bulb = (x: number, y: number, z: number): void => { bead(g, { at: [x, y, z], s: 0.056, c: '#FFE27A', glow: 1.3 }, 8, 5); };
  for (let i = 0; i < 11; i++) for (const y of [2.12, 1.44]) bulb(-1.3 + i * 0.26, G0 + y, 1.09);
  for (const x of [-1.3, 1.3]) for (const y of [1.61, 1.78, 1.95]) bulb(x, G0 + y, 1.09);
  // doors and posters below
  for (const x of [-0.36, 0.36]) glassDoor(g, 0.52, 1.08, [x, G0 + 0.04, 0.5], GOLD, '#FFF0B8');
  for (const [x, k] of [[-1.16, '#6FD3D8'], [1.16, '#FFB870']] as const) { puff(g, rect(0, 0, 0.5, 0.74), 0.09, { at: [x, G0 + 0.78, 0.52], c: tone(GOLD, 0.1, 0.1) }, 0.03, 0.05, 2); puff(g, rect(0, 0, 0.4, 0.64), 0.12, { at: [x, G0 + 0.78, 0.52], c: k }, 0.02, 0.03, 2); }
  bead(g, { at: [-1.16, G0 + 0.82, 0.59], s: [0.12, 0.12, 0.03], c: '#FFF6C8' }, 12, 8); g.heart(0.22, 0.06, { at: [1.16, G0 + 0.8, 0.59], c: '#F0626C' });
  // the star on its post
  puff(g, starPts(0.66), 0.24, { at: [-0.86, G0 + 3.2, 0.3], rot: [-0.32, 0.0, 0.12], c: { y: [mix(GOLD, '#F09A3C', 0.4), lighten(GOLD, 0.25)] }, glow: 0.7 }, 0.09, 0.12); g.cyl(0.07, 0.08, 0.7, { at: [-0.86, G0 + 2.6, 0.2], c: hot }, 10);
  popcorn(g, s, [0.62, G0 + 2.5, -0.44], 1.2);
});
function reel(g: Geo, r: number, at: V3): void {
  g.cyl(r, r, 0.07, { at, rot: [Math.PI / 2, 0, 0], c: TYRE }, 22);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; bead(g, { at: [at[0] + Math.cos(a) * r * 0.58, at[1] + Math.sin(a) * r * 0.58, at[2] + 0.035], s: [r * 0.24, r * 0.24, 0.012], c: '#FFF3D0' }, 10, 6); }
  bead(g, { at: [at[0], at[1], at[2] + 0.035], s: [r * 0.17, r * 0.17, 0.02], c: '#FF9CC0' }, 8, 5);
}
/** A striped bucket with its cloud of popcorn. */
function popcorn(g: Geo, s: Geo, at: V3, k: number): void {
  const b = new Toy(U), f = new Toy(U), n = 12;
  for (let i = 0; i < n; i++) b.add(sheet(2, 3, (u, v) => { const a = ((i + v) / n) * TAU, r = 0.4 + 0.17 * u; return [Math.sin(a) * r, u * 0.95, Math.cos(a) * r]; }), { c: i % 2 ? tone('#F0606E', 0.1, 0.1) : tone(WHITE, 0.14, 0) });
  b.ring(0.575, 0.05, { at: [0, 0.95, 0], c: tone(WHITE, 0.08, 0) }, 28, 8); b.ring(0.41, 0.04, { at: [0, 0.03, 0], c: '#F0606E' }, 24, 7);
  const at2: [number, number, number, number][] = [];
  for (let i = 0; i < 9; i++) { const a = i * 0.7; at2.push([Math.sin(a) * 0.42, 1.03 + (i % 2) * 0.05, Math.cos(a) * 0.42, 0.17]); }
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.4; at2.push([Math.sin(a) * 0.25, 1.22 + (i % 2) * 0.05, Math.cos(a) * 0.25, 0.17]); }
  at2.push([0, 1.42, 0, 0.18]);
  for (const [i, [x, y, z, r]] of at2.entries()) { f.ball(r, { at: [x, y, z], c: { y: ['#F9D98A', '#FFFCEF'] } }, 9); for (let j = 0; j < 3; j++) { const a = i * 1.3 + j * 2.1; f.ball(r * 0.62, { at: [x + Math.sin(a) * r * 0.75, y + r * 0.35 * (j - 0.6), z + Math.cos(a) * r * 0.75], c: { y: [j ? '#FBE3A0' : '#FFD678', '#FFFDF4'] } }, 7); } }
  g.merge(b, { at, s: k }); s.merge(f, { at, s: k });
}

const restaurant = town((g, s, p) => {
  const c = colorP(p, 'c0', '#F0806A'), wall = '#FFEFC4';
  lot(g, '#F6E6CF', { x: -0.78, w: 0.8, z: 0.4, c: '#FFFBF0' });
  walls(g, 3.0, 2.1, 1.8, -0.52, wall); hip(g, 3.0, 1.8, G0 + 2.1, 0.62, c, -0.52);
  door(g, 0.74, 1.4, [-0.8, G0 + 0.06, 0.4], 0, '#58B08A');
  shopWindow(g, 1.24, 0.8, [0.58, G0 + 1.1, 0.38]);
  awning(g, 1.6, 0.55, [0.58, G0 + 1.86, 0.36], '#58B08A', '#FFFFFF', 6);
  
  // the hat of the cook, and on each side a fork and a knife
  const h = new Toy(U); chefHat(h); s.merge(h, { at: [0, G0 + 2.62, -0.46], s: 1.28, rot: [0.1, 0, 0.06] });
  cutlery(g, 'fork', [-1.02, G0 + 2.5, 0.1], 1.2, -0.3); cutlery(g, 'knife', [1.02, G0 + 2.5, 0.1], 1.2, -0.3);
  // a table in the street under its parasol
  table(g, s, [0.72, G0, 1.0], 0.95);
  shrub(s, [-1.46, G0, 0.62], 0.22, PAL.leaf, '#FF9CC0'); shrub(s, [-1.46, G0, 1.1], 0.17, PAL.leaf);
});
export function chefHat(g: Geo): void {
  g.turned([[0.36, 0], [0.38, 0.03], [0.37, 0.4], [0.35, 0.44]], { c: tone(WHITE, 0.16, 0) }, 26, 3); g.ring(0.385, 0.045, { at: [0, 0.05, 0], c: tone(WHITE, 0.08, 0) }, 26, 7);
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; g.ball(0.27, { at: [Math.sin(a) * 0.32, 0.62, Math.cos(a) * 0.32], s: [1, 0.98, 1], c: { y: ['#DCD2EE', '#FFFFFF'] } }, 14); }
  g.ball(0.4, { at: [0, 0.76, 0], s: [1, 0.72, 1], c: { y: ['#E6DDF3', '#FFFFFF'] } }, 18);
}
/** A giant fork or knife standing up and leaning back. */
function cutlery(g: Geo, what: 'fork' | 'knife', at: V3, h: number, lean: number): void {
  const k = new Toy(U), m = tone('#CFC4E6', 0.12, 0.35);
  if (what === 'fork') { puff(k, [[-0.05, 0], [0.05, 0], [0.045, 0.52], [0.16, 0.66, 0.08], [0.17, 1, 0.03], [0.1, 1, 0.03], [0.09, 0.76, 0.02], [0.04, 0.76, 0.02], [0.035, 1, 0.03], [-0.035, 1, 0.03], [-0.04, 0.76, 0.02], [-0.09, 0.76, 0.02], [-0.1, 1, 0.03], [-0.17, 1, 0.03], [-0.16, 0.66, 0.08], [-0.045, 0.52]].map(q => [q[0]! * h, q[1]! * h, (q[2] ?? 0.03) * h] as Pt), 0.1, { c: m }, 0.035, 0.03, 2); }
  else puff(k, [[-0.05, 0], [0.05, 0], [0.05, 0.42], [0.12, 0.5, 0.05], [0.13, 0.86, 0.1], [0.0, 1.02, 0.07], [-0.055, 0.96, 0.05]].map(q => [q[0]! * h, q[1]! * h, (q[2] ?? 0.03) * h] as Pt), 0.1, { c: m }, 0.035, 0.03, 2);
  k.capsule(0.075 * h, 0.2 * h, { at: [0, 0.14 * h, 0], c: tone('#58B08A', 0.14, 0.14) }, 10);
  g.merge(k, { at, rot: [lean, 0, 0] });
}
function table(g: Geo, s: Geo, at: V3, k: number): void {
  const t = new Toy(U), f = new Toy(U);
  t.cyl(0.05, 0.06, 0.5, { at: [0, 0.25, 0], c: WOOD_D }, 10); t.cyl(0.42, 0.4, 0.07, { at: [0, 0.5, 0], c: tone(WHITE, 0.14, 0) }, 24); t.cyl(0.16, 0.2, 0.05, { at: [0, 0.03, 0], c: WOOD_D }, 14);
  t.cyl(0.035, 0.035, 1.1, { at: [0, 0.95, 0], c: tone(CREAM, 0.12, 0) }, 8);
  const n = 8;
  for (let i = 0; i < n; i++) for (const k2 of SIDES) f.add(sheet(4, 4, (u, vv) => { const v = k2 > 0 ? vv : 1 - vv, a = ((i + v) / n) * TAU, r = 0.74 * u; return [Math.sin(a) * r, 0.34 * (1 - Math.pow(u, 1.7)) - 0.06 * Math.sin(v * Math.PI) * u + (k2 > 0 ? 0.02 : 0), Math.cos(a) * r]; }), { at: [0, 1.22, 0], c: i % 2 ? tone('#F0806A', 0.1, 0.1) : tone(WHITE, 0.1, 0) });
  f.ball(0.055, { at: [0, 1.6, 0], c: GOLD }, 8);
  for (const x of SIDES) { t.cyl(0.13, 0.12, 0.03, { at: [x * 0.22, 0.55, 0.12], c: '#8FD0F0' }, 16); f.ball(0.075, { at: [x * 0.22, 0.6, 0.12], s: [1, 0.8, 1], c: x > 0 ? '#F0626C' : '#FFC94A' }, 10);
    t.box(0.34, 0.07, 0.34, { at: [x * 0.7, 0.32, 0.06], c: tone('#58B08A', 0.14, 0.14) }, 0.03); t.box(0.06, 0.42, 0.32, { at: [x * 0.86, 0.52, 0.06], c: tone('#58B08A', 0.14, 0.14) }, 0.028); for (const z of [-0.08, 0.2]) for (const q of [0.58, 0.83]) t.cyl(0.025, 0.025, 0.32, { at: [x * q, 0.16, z], c: WOOD_D }, 6); }
  g.merge(t, { at, s: k }); s.merge(f, { at, s: k });
}

const fireStation = town((g, s, p) => {
  const c = colorP(p, 'c0', '#EE6F68'), red = '#E8475A';
  lot(g, '#EDE4E9', { x: -0.35, w: 1.7, z: 0.4, c: '#FFFBF0' });
  walls(g, 3.1, 2.3, 1.85, -0.52, c); flatRoof(g, 3.1, 1.85, G0 + 2.3, -0.52, WHITE, '#F7B2A4');
  for (const y of [2.02]) g.box(3.16, 0.1, 1.91, { at: [0, G0 + y, -0.52], c: WHITE }, 0.035);
  // the great arch and the engine looking out
  puff(g, archPts(1.86, 1.86), 0.16, { at: [-0.35, G0, 0.4], c: tone(WHITE, 0.12, 0) }, 0.05, 0.05); puff(g, archPts(1.56, 1.7), 0.2, { at: [-0.35, G0, 0.4], c: { y: ['#8672B4', '#5E4E90'] } }, 0.03, 0.04);
  const e = new Toy(U);
  side(e, [[-0.5, 0.16, 0.05], [0.44, 0.16, 0.08], [0.46, 0.6, 0.1], [0.36, 1.08, 0.14], [-0.5, 1.08, 0.06]], 1.12, tone(red, 0.16, 0.12), 0.11, 0.12);
  puff(e, rect(0, 0, 0.86, 0.36), 0.1, { at: [0, 0.8, 0.42], rot: [-0.2, 0, 0], c: { y: [mix(PANE, '#8CCBEE', 0.5), lighten(PANE, 0.25)] } }, 0.03, 0.1, 2); puff(e, rect(0, 0, 0.94, 0.44), 0.07, { at: [0, 0.8, 0.42], rot: [-0.2, 0, 0], c: WHITE }, 0.02, 0.12, 2);
  side(e, rect(-0.02, 0.53, 0.98, 0.07), 1.15, WHITE, 0.025, 0.03);
  for (const x of SIDES) { lampFront(e, 0.09, [x * 0.38, 0.38, 0.46]); e.cyl(0.2, 0.2, 0.16, { at: [x * 0.5, 0.2, 0.12], rot: [0, 0, Math.PI / 2], c: TYRE }, 18); e.cyl(0.1, 0.1, 0.18, { at: [x * 0.5, 0.2, 0.12], rot: [0, 0, Math.PI / 2], c: CREAM }, 12); e.ball(0.09, { at: [x * 0.26, 1.12, 0.2], s: [1.2, 0.9, 1], c: x > 0 ? '#6FB8F5' : '#FFD75E', glow: 1.2 }, 12); }
  for (const y of [0.32, 0.41]) e.capsule(0.022, 0.32, { at: [0, y, 0.475], rot: [0, 0, Math.PI / 2], c: CREAM }, 8);
  e.capsule(0.07, 1.0, { at: [0, 0.2, 0.46], rot: [0, 0, Math.PI / 2], c: tone('#CFC4E6', 0.1, 0.3) }, 10);
  ladder(e, [0, 1.2, -0.12], 1.0, 0.34, [Math.PI / 2 - 0.16, 0, 0]);
  g.merge(e, { at: [-0.35, G0, 0.84] });
  // the tower with the bell, and the red light
  walls(g, 0.92, 3.3, 0.95, -0.34, lighten(c, 0.08), 1.12); const y = G0 + 3.28;
  g.box(1.12, 0.16, 1.15, { at: [1.12, y, -0.34], c: tone(WHITE, 0.12, 0) }, 0.06);
  for (const x of SIDES) for (const z of SIDES) g.cyl(0.06, 0.07, 0.72, { at: [1.12 + x * 0.38, y + 0.4, -0.34 + z * 0.38], c: tone(WHITE, 0.14, 0) }, 8);
  bell(g, [1.12, y + 0.26, -0.34], 0.27); const t = new Toy(U); pyramid(t, 0.68, 0.55, 0, red); g.merge(t, { at: [1.12, y + 0.74, -0.34] }); g.ball(0.08, { at: [1.12, y + 1.42, -0.34], c: GOLD }, 10);
  win(g, 0.36, 0.5, [1.12, G0 + 2.55, 0.16]); door(g, 0.52, 1.15, [1.14, G0 + 0.04, 0.42], 0, '#5E9FE0');
  // a flame on a shield over the arch; on the roof, a ladder at rest
  flame(g, [-0.35, G0 + 3.08, 0.3], 0.64); ladder(g, [-0.42, G0 + 2.6, -0.62], 1.9, 0.46, [Math.PI / 2, 0, Math.PI / 2 - 0.12]);
  for (const x of [-1.42]) shrub(s, [x, G0, 1.0], 0.19, PAL.leaf);
});
function ladder(g: Geo, at: V3, len: number, w: number, rot: V3): void {
  const k = new Toy(U), n = Math.round(len / 0.24);
  for (const s of SIDES) k.capsule(0.045, len, { at: [(s * w) / 2, 0, 0], c: tone(GOLD, 0.1, 0.12) }, 8);
  for (let i = 0; i < n; i++) k.cyl(0.034, 0.034, w, { at: [0, -len / 2 + (len * (i + 0.5)) / n, 0], rot: [0, 0, Math.PI / 2], c: '#FFE9A8' }, 7);
  g.merge(k, { at, rot });
}
function flame(g: Geo, at: V3, r: number): void {
  const drop = (k: number): Pt[] => [[0, -0.55, 0.3], [0.42, -0.42, 0.3], [0.5, 0.05, 0.25], [0.28, 0.42, 0.06], [0.2, 0.22, 0.05], [0.02, 0.86, 0.06], [-0.24, 0.32, 0.1], [-0.34, 0.42, 0.04], [-0.5, 0, 0.25], [-0.42, -0.42, 0.3]].map(q => [q[0]! * r * k, q[1]! * r * k, q[2]! * r * k] as Pt);
  g.cyl(r * 0.98, r * 0.98, 0.12, { at: [at[0], at[1] + r * 0.06, at[2] - 0.06], rot: [Math.PI / 2, 0, 0], c: tone(WHITE, 0.12, 0) }, 30); g.hoop(r * 0.98, 0.06, { at: [at[0], at[1] + r * 0.06, at[2] - 0.02], c: tone(GOLD, 0.1, 0.1) }, 30, 8);
  puff(g, drop(1), 0.14, { at, c: { y: ['#F0505C', '#FF9A4D'] }, glow: 0.4 }, 0.05, 0.05); puff(g, drop(0.55), 0.14, { at: [at[0] + 0.02, at[1] - r * 0.18, at[2] + 0.06], c: { y: ['#FFC24A', '#FFF0A0'] }, glow: 0.6 }, 0.05, 0.05);
}

const toyStore = town((g, s, p) => {
  const c = colorP(p, 'c0', '#74BFF0');
  lot(g, '#F3E4F2', { x: -0.7, w: 0.84, z: 0.6, c: '#FFFBF0' });
  walls(g, 3.0, 2.1, 1.95, -0.45, c); flatRoof(g, 3.0, 1.95, G0 + 2.1, -0.45, '#FFD35A', '#FFEFB0');
  // the front, dotted like a wrapped present
  for (const [x, y, k] of [[-1.3, 0.5, '#FFFFFF'], [-1.28, 1.35, '#FF9CC0'], [-0.08, 1.05, '#FFD75E'], [1.4, 0.5, '#FFFFFF'], [-0.1, 0.4, '#FF9CC0'], [1.4, 1.35, '#FFD75E']] as const) bead(g, { at: [x, G0 + y, 0.52], s: [0.1, 0.1, 0.03], c: k }, 12, 6);
  door(g, 0.74, 1.4, [-0.72, G0 + 0.06, 0.54], 0, '#F0719E'); shopWindow(g, 1.06, 0.78, [0.66, G0 + 0.98, 0.53]);
  awning(g, 3.1, 0.62, [0, G0 + 1.9, 0.5], '#F0719E', '#FFE27A', 8);
  // toys in the window
  g.ball(0.17, { at: [0.36, G0 + 0.76, 0.66], c: tone('#F0626C', 0.14, 0.14) }, 14); g.ring(0.17, 0.035, { at: [0.36, G0 + 0.76, 0.66], rot: [0.4, 0, 0.4], c: '#FFFFFF' }, 18, 6);
  for (const [x, y, k] of [[0.76, 0.7, '#69CDB4'], [0.98, 0.7, '#FFB04D'], [0.87, 0.92, '#B79AF0']] as const) g.box(0.2, 0.2, 0.16, { at: [x, G0 + y, 0.66], c: tone(k, 0.12, 0.12) }, 0.045);
  // the bear on the roof, blocks and a spinning top at its feet
  const t = new Toy(U); teddy(t); s.merge(t, { at: [-0.12, G0 + 2.28, -0.42], s: 1.42 });
  spinTop(s, [1.05, G0 + 2.3, -0.1], 0.95);
  block(g, [-1.12, G0 + 2.48, 0.05], 0.44, '#69CDB4', 0.3); block(g, [1.28, G0 + 0.2, 1.08], 0.38, '#FF8B7B', 0.25); block(g, [0.86, G0 + 0.17, 1.2], 0.32, '#FFD75E', -0.2); block(g, [1.12, G0 + 0.54, 1.12], 0.3, '#B79AF0', 0.5);
});
/** A teddy bear sitting, 1.25 tall, looking to the front. */
function teddy(g: Geo): void {
  const c = '#DDA066', l = '#FFE6BF', paint = tone(c, 0.18, 0.14);
  g.ball(0.36, { at: [0, 0.36, 0], s: [1, 1, 0.9], c: paint }, 18); g.ball(0.26, { at: [0, 0.34, 0.13], s: [0.95, 1, 0.85], c: tone(l, 0.08, 0.1) }, 14);
  g.ball(0.4, { at: [0, 0.93, 0.03], s: [1.08, 0.92, 0.94], c: paint }, 20);
  for (const s of SIDES) {
    g.ball(0.15, { at: [s * 0.33, 1.22, 0], s: [1, 1, 0.66], c: paint }, 14); g.ball(0.09, { at: [s * 0.33, 1.22, 0.075], s: [1, 1, 0.4], c: '#FFB9A6' }, 12);
    g.capsule(0.12, 0.2, { at: [s * 0.4, 0.5, 0.1], rot: [-0.6, 0, s * 0.75], c: paint }, 12);
    g.ball(0.17, { at: [s * 0.25, 0.15, 0.36], s: [1, 1, 1.15], c: paint }, 14); g.ball(0.11, { at: [s * 0.25, 0.16, 0.51], s: [1, 1, 0.45], c: l }, 12); g.ball(0.17, { at: [s * 0.23, 0.17, 0.18], c: paint }, 12);
    g.ball(0.045, { at: [s * 0.16, 0.97, 0.375], s: [1, 1.25, 0.6], c: INK }, 10); bead(g, { at: [s * 0.16 + 0.015, 0.99, 0.4], s: 0.014, c: '#FFFFFF' }, 6, 4); bead(g, { at: [s * 0.26, 0.86, 0.33], s: [0.06, 0.042, 0.03], c: '#FF9F94' }, 10, 6);
  }
  g.ball(0.17, { at: [0, 0.85, 0.34], s: [1.1, 0.8, 0.7], c: tone(l, 0.06, 0.1) }, 14); g.ball(0.055, { at: [0, 0.9, 0.46], s: [1.25, 0.85, 0.7], c: '#6E4A44' }, 10); g.tube([[-0.05, 0.82, 0.455], [0, 0.795, 0.465], [0.05, 0.82, 0.455]], 0.012, { c: '#6E4A44' }, 6, 5);
  for (const s of SIDES) g.ball(0.13, { at: [s * 0.13, 0.62, 0.31], rot: [0, 0, s * 0.3], s: [1, 0.72, 0.5], c: tone('#F0719E', 0.12, 0.14) }, 12); g.ball(0.06, { at: [0, 0.62, 0.36], c: '#E0559A' }, 10);
}
function spinTop(g: Geo, at: V3, k: number): void {
  const t = new Toy(U);
  t.turned([[0.001, 0], [0.05, 0.05], [0.12, 0.14], [0.36, 0.34], [0.4, 0.44], [0.34, 0.54], [0.14, 0.62], [0.05, 0.66]], { c: { fn: q => (q.y < 0.3 ? mix('#8E74D6', '#B79AF0', q.y / 0.3) : q.y < 0.44 ? lighten('#FFD75E', 0.1) : q.y < 0.54 ? lighten('#F0626C', 0.08) : lighten('#69CDB4', 0.2)) } }, 26, 6);
  t.cyl(0.035, 0.035, 0.24, { at: [0, 0.76, 0], c: CREAM }, 8); t.ball(0.075, { at: [0, 0.9, 0], c: tone('#F0626C', 0.1, 0.2) }, 12);
  g.merge(t, { at, s: k, rot: [0.1, 0, -0.2] });
}
function block(g: Geo, at: V3, a: number, c: ColorLike, yaw: number): void {
  const k = new Toy(U);
  k.box(a, a, a, { c: tone(c, 0.14, 0.12) }, a * 0.14);
  for (const [r, x, z] of [[0, 0, 1], [(yaw > 0 ? -1 : 1) * Math.PI / 2, yaw > 0 ? -1 : 1, 0]] as const) puff(k, starPts(a * 0.3), 0.04, { at: [(x * a) / 2, 0, (z * a) / 2], rot: [0, r, 0], c: '#FFFDF4' }, 0.015, 0.02, 1);
  bead(k, { at: [0, a / 2, 0], s: [a * 0.24, a * 0.24, 0.02], rot: [-Math.PI / 2, 0, 0], c: '#FFFDF4' }, 12, 4);
  g.merge(k, { at, rot: [0, yaw, 0] });
}

// ───────────────────────── the country and the castle ─────────────────────────

/** A barn's body: its roof breaks twice, as a barn's does. Stands on y = 0, front at +z. */
function barnBody(g: Geo, w: number, d: number, h: number, c: ColorLike, roof: ColorLike): void {
  const a = w / 2, k1: [number, number] = [a * 0.66, h + a * 0.62], top: [number, number] = [0, h + a * 0.98];
  puff(g, [[-a, 0, 0.03], [a, 0, 0.03], [a, h, 0.03], [k1[0], k1[1], 0.03], top as unknown as Pt, [-k1[0], k1[1], 0.03], [-a, h, 0.03]], d, { c: tone(c, 0.18, 0.08) }, 0.04, 0.05);
  const slab = (x0: number, y0b: number, x1: number, y1: number, s: number): void => { const L = Math.hypot(x1 - x0, y1 - y0b), an = Math.atan2(y1 - y0b, x1 - x0); g.box(L + 0.1, 0.15, d + 0.36, { at: [s * ((x0 + x1) / 2 + Math.sin(an) * -0.055), (y0b + y1) / 2 + Math.cos(an) * 0.055, 0], rot: [0, 0, s * an], c: tone(roof, 0.14, 0.14) }, 0.06); };
  for (const s of SIDES) { slab(a + 0.16, h - 0.2, k1[0], k1[1], s); slab(k1[0], k1[1], 0, top[1], s); g.capsule(0.06, d + 0.16, { at: [s * (k1[0] + 0.03), k1[1] + 0.08, 0], rot: [Math.PI / 2, 0, 0], c: lighten(roof, 0.28) }, 8); }
  g.capsule(0.085, d + 0.12, { at: [0, top[1] + 0.12, 0], rot: [Math.PI / 2, 0, 0], c: lighten(roof, 0.28) }, 8);
  // white boards round the front
  const z = d / 2 + 0.01, b = (x0: number, y0b: number, x1: number, y1: number, t = 0.09): void => { const L = Math.hypot(x1 - x0, y1 - y0b); g.box(L + t * 0.6, t, 0.07, { at: [(x0 + x1) / 2, (y0b + y1) / 2, z], rot: [0, 0, Math.atan2(y1 - y0b, x1 - x0)], c: WHITE }, 0.025); };
  for (const s of SIDES) { b(s * (a - 0.06), 0.05, s * (a - 0.06), h, 0.1); b(s * (a - 0.06), h - 0.02, s * k1[0], k1[1] - 0.05, 0.1); b(s * k1[0], k1[1] - 0.05, 0, top[1] - 0.05, 0.1); }
  b(-a + 0.06, h + 0.02, a - 0.06, h + 0.02, 0.1);
}
/** Barn doors: two leaves with crossed white boards. */
function barnDoors(g: Geo, w: number, h: number, z: number, c: ColorLike, y = 0): void {
  for (const s of SIDES) {
    const x = (s * w) / 4, W = w / 2 - 0.02;
    puff(g, rect(x, y + h / 2, W, h), 0.08, { at: [0, 0, z], c: tone(shade(c, 0.12), 0.14, 0.04) }, 0.02, 0.03, 2);
    for (const yy of [0.05, h - 0.05]) g.box(W, 0.1, 0.07, { at: [x, y + yy, z + 0.05], c: WHITE }, 0.025);
    for (const xx of [-1, 1]) g.box(0.1, h, 0.07, { at: [x + xx * (W / 2 - 0.05), y + h / 2, z + 0.05], c: WHITE }, 0.025);
    const L = Math.hypot(W - 0.14, h - 0.14), a = Math.atan2(h - 0.14, W - 0.14); for (const k of [-1, 1]) g.box(L, 0.085, 0.055, { at: [x, y + h / 2, z + 0.05 + k * 0.004], rot: [0, 0, k * a], c: WHITE }, 0.02);
  }
}
const barn = town((g, s, p) => {
  const c = colorP(p, 'c0', '#EC6A62'), roof = colorP(p, 'c1', '#A48FD6');
  lot(g, LAWN, { x: 0, w: 1.5, z: 0.6, c: '#F3D7A2' });
  const b = new Toy(U); barnBody(b, 2.8, 2.05, 1.65, c, roof); barnDoors(b, 1.46, 1.42, 1.06, c);
  // the loft, with its hay looking out
  puff(b, archPts(0.74, 0.72), 0.1, { at: [0, 1.86, 1.04], c: WHITE }, 0.03, 0.04, 2); puff(b, archPts(0.56, 0.6), 0.14, { at: [0, 1.9, 1.04], c: '#7A5C86' }, 0.02, 0.04, 2);
  g.merge(b, { at: [0, G0, -0.36] });
  hayPuff(s, [0, G0 + 1.96, 0.76], 0.25);
  for (const k of SIDES) win(g, 0.42, 0.42, [k * 1.42, G0 + 0.95, -0.4], WHITE, WARM, (k * Math.PI) / 2);
  // the cock that tells the wind
  const y = G0 + 3.12; g.cyl(0.03, 0.035, 0.55, { at: [0, y + 0.2, -0.36], c: WOOD_D }, 8); g.capsule(0.028, 0.6, { at: [0, y + 0.3, -0.36], rot: [0, 0, Math.PI / 2], c: GOLD }, 7); g.cone(0.09, 0.16, { at: [0.38, y + 0.3, -0.36], rot: [0, 0, -Math.PI / 2], c: GOLD }, 8);
  const w = new Toy(U);
  puff(w, [[-0.12, 0, 0.1], [0.1, 0, 0.1], [0.2, 0.18, 0.05], [0.26, 0.38, 0.09], [0.08, 0.4, 0.09], [0.02, 0.2, 0.06], [-0.2, 0.2, 0.05]], 0.11, { c: tone(GOLD, 0.12, 0.14) }, 0.04, 0.04, 3);
  for (const [a, l] of [[0.35, 0.34], [0.75, 0.36], [1.2, 0.33]] as const) w.taper([[-0.1, 0.13, 0], [-0.1 - Math.sin(a) * l * 0.6, 0.13 + Math.cos(a) * l * 0.75, 0], [-0.12 - Math.sin(a) * l * 1.1, 0.12 + Math.cos(a) * l * 0.62, 0]], t => 0.045 - 0.02 * t, { c: a > 0.5 && a < 1 ? '#5FC3CE' : '#F0646C' }, 7, 7);
  for (const x of [0.11, 0.17, 0.23]) w.ball(0.045, { at: [x, 0.43 - Math.abs(x - 0.17) * 0.3, 0], s: [0.8, 1.25, 0.8], c: '#F0505C' }, 8);
  w.cone(0.045, 0.12, { at: [0.31, 0.31, 0], rot: [0, 0, -Math.PI / 2], c: '#FF9A4D' }, 8); w.ball(0.035, { at: [0.25, 0.21, 0], s: [0.8, 1.3, 0.8], c: '#F0505C' }, 8); for (const z of SIDES) bead(w, { at: [0.2, 0.33, z * 0.058], s: [0.02, 0.024, 0.012], c: INK }, 7, 5);
  g.merge(w, { at: [0, y + 0.46, -0.36], rot: [0, -0.25, 0], s: 1.12 });
  bale(g, [-1.28, G0 + 0.25, 1.0], 0.25, 0.4, 0.5); hayPuff(s, [1.3, G0 + 0.04, 1.02], 0.34); shrub(s, [1.5, G0, 0.55], 0.18, PAL.leaf);
});
/** A soft handful of hay: a mound of fat straws lying every way. */
export function hayPuff(g: Geo, at: V3, r: number, n = 46): void {
  g.turned([[r * 1.04, 0], [r * 1.14, r * 0.16], [r * 1.02, r * 0.56], [r * 0.66, r * 0.96], [r * 0.28, r * 1.13], [0.001, r * 1.16]], { at, s: [1, 1, 0.82], c: { y: ['#D39F45', '#FFDF8A'] } }, 20, 3);
  const C = ['#FFEDAE', '#E9B654', '#FFDF88', '#D7A147', '#FFE79C'];
  for (let i = 0; i < n; i++) {
    // each straw lies on the mound, any way it likes, its ends a little loose
    const h = (k: number): number => { const q = Math.sin(i * k + k * 3.1) * 4375.85; return q - Math.floor(q); }, a = h(12.98) * TAU, e = 0.04 + 1.36 * h(78.23) ** 1.3, way = h(37.7) * TAU, l = 0.34 + (i % 4) * 0.07;
    const p = (q: number): V3 => { const E = Math.min(1.5, Math.max(-0.05, e + Math.cos(way) * l * q)), A = a + (Math.sin(way) * l * q) / Math.max(0.35, Math.cos(e)), k = 1.03 + 0.13 * q * q; return [at[0] + Math.sin(A) * Math.cos(E) * r * 1.13 * k, Math.max(at[1] + r * 0.05, at[1] + r * 0.2 + Math.sin(E) * r * 0.98 * k), at[2] + Math.cos(A) * Math.cos(E) * r * 0.9 * k]; };
    g.tube([p(-1), p(0), p(1)], r * 0.052, { c: C[i % 5]! }, 3, 4);
  }
}
/** A round bale; it lies with its spiral looking to `yaw` from the front. */
export function bale(g: Geo, at: V3, r: number, w: number, yaw = 0): void {
  const k = new Toy(U);
  k.turned([[0.001, -w / 2], [r * 0.86, -w / 2], [r * 0.98, -w * 0.44], [r, -w * 0.2], [r, w * 0.2], [r * 0.98, w * 0.44], [r * 0.86, w / 2], [0.001, w / 2]], { rot: [Math.PI / 2, 0, 0], c: { fn: (_q, n) => (Math.abs(n.y) > 0.7 ? lighten('#F7D37C', 0.12) : mix('#D9A248', '#FFDC86', Math.min(1, Math.max(0, 0.55 - n.z * 0.5)))) } }, 30, 3);
  for (const s of SIDES) k.tube(Array.from({ length: 34 }, (_, i): V3 => { const t = i / 33, a = t * TAU * 2.6; return [Math.cos(a) * r * (0.06 + 0.78 * t), Math.sin(a) * r * (0.06 + 0.78 * t), (s * w) / 2]; }), r * 0.045, { c: '#D69A42' }, r > 0.3 ? 60 : 36, 4);
  for (const z of [-0.24, 0.24]) k.hoop(r * 1.0, r * 0.035, { at: [0, 0, z * w], c: '#FFF3CF' }, 30, 5);
  g.merge(k, { at, rot: [0, yaw, 0] });
}

const farm = town((g, s, p) => {
  const c = colorP(p, 'c0', '#EC6A62');
  lot(g, LAWN, { x: 0.86, w: 0.5, z: 0.5, c: '#F3D7A2' });
  // the barn, the silo
  const b = new Toy(U); barnBody(b, 1.75, 1.6, 1.25, c, '#A48FD6'); barnDoors(b, 0.98, 0.95, 0.83, c);
  puff(b, rect(0, 1.62, 0.4, 0.36), 0.1, { at: [0, 0, 0.8], c: WHITE }, 0.03, 0.05, 2); puff(b, rect(0, 1.62, 0.28, 0.24), 0.14, { at: [0, 0, 0.8], c: '#7A5C86' }, 0.02, 0.03, 2);
  g.merge(b, { at: [-0.72, G0, -0.42] });
  g.cyl(0.5, 0.52, 2.7, { at: [0.5, G0 + 1.33, -0.86], c: tone('#E4DAF2', 0.2, 0.1) }, 26); for (const y of [0.5, 1.15, 1.8, 2.45]) g.ring(0.515, 0.035, { at: [0.5, G0 + y, -0.86], c: '#B9A6DA' }, 26, 6);
  g.dome(0.54, { at: [0.5, G0 + 2.68, -0.86], s: [1, 0.86, 1], c: tone('#6FB8F5', 0.14, 0.18) }, 24, false); g.ring(0.54, 0.05, { at: [0.5, G0 + 2.7, -0.86], c: WHITE }, 26, 7); g.ball(0.08, { at: [0.5, G0 + 3.2, -0.86], c: GOLD }, 10);
  // the little house
  const h = new Toy(U); walls(h, 1.05, 1.15, 1.0, 0, CREAM); gableEnd(h, 1.0, 0.96, G0 + 1.1, 0.62, CREAM); gableRoof(h, 1.05, 1.0, G0 + 1.1, 0.62, '#4FB0C4', { over: 0.2, overZ: 0.14, thick: 0.17, tiles: 2 });
  door(h, 0.36, 0.78, [-0.18, G0 + 0.04, 0.5], 0, '#F0719E'); win(h, 0.22, 0.26, [0.28, G0 + 0.66, 0.5], WHITE, WARM); h.box(0.2, 0.5, 0.2, { at: [0.3, 1.82, -0.24], c: tone('#F0AE96', 0.14, 0.1) }, 0.05); g.merge(h, { at: [1.06, 0, 0.0] });
  // rows of green, a fence, a bale, a hen
  for (let j = 0; j < 3; j++) { const z = 0.72 + j * 0.28; g.box(1.75, 0.1, 0.2, { at: [-0.72, G0 + 0.03, z], c: '#B98A6B' }, 0.045); for (let i = 0; i < 6; i++) { const x = -1.44 + i * 0.285; s.ball(0.105, { at: [x, G0 + 0.13, z], s: [1, 0.85, 1], c: tone(PAL.leaf, 0.2, 0.2) }, 9); if (j !== 1) bead(s, { at: [x + 0.02, G0 + 0.21, z + 0.03], s: 0.048, c: j ? '#FF9A4D' : '#F0626C' }, 8, 5); } }
  picket(g, 0.32, 0.62, 1.4, 2, 0.4); picket(g, 1.12, 1.66, 1.4, 3, 0.4);
  hen(s, [1.4, G0, 0.98], 0.9, -0.5); hen(s, [0.42, G0, 0.95], 0.75, 0.6);
});
function hen(g: Geo, at: V3, k: number, yaw: number): void {
  const h = new Toy(U);
  h.ball(0.15, { at: [0, 0.17, 0], s: [0.9, 0.9, 1.2], c: tone('#FFFDF6', 0.16, 0) }, 12); h.ball(0.09, { at: [0, 0.27, -0.16], s: [0.6, 1.2, 0.7], c: '#FFFDF6' }, 9); h.ball(0.09, { at: [0, 0.34, 0.12], c: '#FFFDF6' }, 10);
  h.ball(0.035, { at: [0, 0.44, 0.12], s: [0.6, 1, 1.5], c: '#F0505C' }, 7); h.cone(0.03, 0.07, { at: [0, 0.33, 0.225], rot: [Math.PI / 2, 0, 0], c: '#FFA94D' }, 7); for (const s of SIDES) bead(h, { at: [s * 0.055, 0.36, 0.185], s: 0.016, c: INK }, 6, 4);
  g.merge(h, { at, s: k, rot: [0, yaw, 0] });
}

const castle = town((g, s, p) => {
  const c = colorP(p, 'c0', '#D8CCEC'), roof = colorP(p, 'c1', '#F0719E'), roof2 = '#5FBFD0';
  lot(g, LAWN, { x: 0, w: 1.0, z: 0.9, c: '#F3D7A2' });
  // a ring of water round it
  puff(g, rect(0, 0, 3.3, 2.75), 0.06, { at: [0, G0 + 0.01, -0.1], rot: [-Math.PI / 2, 0, 0], c: '#8ADDEC' }, 0.02, 0.4, 2); puff(g, rect(0, 0, 2.95, 2.35), 0.1, { at: [0, G0 + 0.03, -0.16], rot: [-Math.PI / 2, 0, 0], c: '#B9E6A8' }, 0.03, 0.3, 2);
  const merlon = (x: number, y: number, z: number, w: number, d: number): void => { g.box(w, 0.24, d, { at: [x, y, z], c: tone(lighten(c, 0.12), 0.1, 0.2) }, 0.05); };
  g.box(2.3, 1.5, 1.7, { at: [0, G0 + 0.72, -0.2], c: tone(c, 0.18, 0.1) }, 0.1); for (let i = 0; i < 6; i++) merlon(-0.9 + i * 0.36, G0 + 1.55, 0.58, 0.22, 0.16);
  for (const k of SIDES) for (let i = 0; i < 3; i++) merlon(k * 1.08, G0 + 1.55, -0.1 - i * 0.36, 0.16, 0.22);
  // four round towers and the great one in the middle
  const tower = (x: number, z: number, r: number, h: number, rf: ColorLike, rh: number): void => {
    g.cyl(r * 0.95, r * 1.06, h, { at: [x, G0 + h / 2, z], c: tone(c, 0.2, 0.14) }, 20); g.cyl(r * 1.18, r * 0.98, 0.24, { at: [x, G0 + h, z], c: tone(lighten(c, 0.2), 0.12, 0.1) }, 20);
    hat(g, r * 1.32, rh, G0 + h + 0.13, rf, x, z); g.cyl(0.02, 0.02, 0.34, { at: [x, G0 + h + rh + 0.26, z], c: CREAM }, 6);
    puff(g, [[0.01, 0, 0.01], [0.3, 0.09, 0.03], [0.01, 0.2, 0.01]], 0.04, { at: [x, G0 + h + rh + 0.24, z], c: GOLD }, 0.012, 0.02, 1);
    puff(g, archPts(r * 0.5, r * 0.95), 0.1, { at: [x, G0 + h * 0.68, z + r * 0.94], c: '#7F6BB4' }, 0.02, 0.03, 2);
  };
  tower(-1.12, 0.52, 0.36, 2.1, roof, 0.95); tower(1.12, 0.52, 0.36, 2.1, roof, 0.95); tower(-1.12, -1.02, 0.34, 2.45, roof2, 0.95); tower(1.12, -1.02, 0.34, 2.45, roof2, 0.95); tower(0, -0.56, 0.58, 3.1, roof, 1.45);
  g.heart(0.42, 0.1, { at: [0, G0 + 2.72, 0.02], c: tone('#F0626C', 0.06, 0.14) });
  // the gate and its bridge
  puff(g, archPts(1.02, 1.24), 0.16, { at: [0, G0 + 0.02, 0.66], c: tone(lighten(c, 0.35), 0.1, 0.1) }, 0.05, 0.04); puff(g, archPts(0.78, 1.08), 0.2, { at: [0, G0 + 0.02, 0.66], c: { y: ['#8672B4', '#5E4E90'] } }, 0.03, 0.04);
  for (const x of [-0.24, 0, 0.24]) g.cyl(0.026, 0.026, 0.42 + (x ? 0 : 0.1), { at: [x, G0 + 0.84 - (x ? 0.05 : 0), 0.79], c: GOLD }, 6); for (const y of [0.72, 0.9]) g.cyl(0.024, 0.024, 0.62, { at: [0, G0 + y, 0.79], rot: [0, 0, Math.PI / 2], c: GOLD }, 6);
  for (let i = 0; i < 5; i++) g.box(0.82, 0.09, 0.145, { at: [0, G0 + 0.09, 0.84 + i * 0.15], c: tone(i % 2 ? WOOD : WOOD_L, 0.12, 0.08) }, 0.03);
  for (const k of SIDES) { shrub(s, [k * 1.5, G0, 1.24], 0.17, PAL.leaf, '#FF9CC0'); g.tube([[k * 0.36, G0 + 0.95, 0.76], [k * 0.4, G0 + 0.16, 1.4]], 0.02, { c: GOLD }, 2, 5); }
});

export const BUILDINGS: Record<string, ModelFn> = {
  wo_house: house, wo_school: school, wo_hospital: hospital, wo_library: library, wo_bakery: bakery, wo_store: store, wo_bank: bank, wo_museum: museum,
  wo_movie_theater: cinema, wo_restaurant: restaurant, wo_fire_station: fireStation, wo_toy_store: toyStore, wo_barn: barn, wo_farm: farm, wo_castle: castle,
};
