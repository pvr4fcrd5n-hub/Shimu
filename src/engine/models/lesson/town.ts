/** Vehicles, buildings, the street and the weather, for the 3D pictures of the study packs. Ids: wo_*. */
import { starShape } from '../../kit/geo';
import { defineModels, type Model, type Params } from '../types';
import { pillow } from './cosas_parts';
import { BUILDINGS, bale, hayPuff } from './town_buildings';
import { VEHICLES } from './vehicles';
import { CREAM, GOLD, type Geo, INK, PAL, RED, STONE, TAU, TYRE, Toy, WHITE, WOOD, WOOD_L, archPts, bead, colorP, daisy, face, lighten, limb, mix, puff, puffs, rect, shade, sheet, shrub, side, tone, type ColorLike, type Paint, type Pt, type V3 } from './town_parts';

const SIDES = [-1, 1] as const;

// ───────────────────────── the street ─────────────────────────

function fence(p: Params): Model {
  const c = colorP(p, 'c0', WHITE), g = new Toy(), s = new Toy();
  for (const y of [0.17, 0.4]) g.box(1.2, 0.075, 0.05, { at: [0, y, -0.035], c: tone(mix(c, WOOD_L, 0.12), 0.16, 0) }, 0.022);
  for (let i = 0; i < 6; i++) { const h = 0.6; puff(g, [[-0.075, 0, 0.025], [0.075, 0, 0.025], [0.075, h - 0.1, 0.03], [0, h, 0.045], [-0.075, h - 0.1, 0.03]], 0.055, { at: [-0.5 + i * 0.2, 0, 0.012], c: tone(c, 0.16, 0) }, 0.022, 0.03); for (const y of [0.17, 0.4]) bead(g, { at: [-0.5 + i * 0.2, y, 0.042], s: [0.014, 0.014, 0.008], c: '#CDBBE2' }, 7, 4); }
  daisy(s, [-0.4, 0, 0.12], 0.17, 0.075, '#FF9CC0'); daisy(s, [-0.27, 0, 0.15], 0.12, 0.062, '#FFFFFF'); daisy(s, [0.42, 0, 0.13], 0.16, 0.072, '#FFC46B');
  for (const [x, r] of [[-0.5, 0.075], [-0.34, 0.06], [0.33, 0.07], [0.5, 0.06]] as const) shrub(s, [x, 0, 0.09], r, PAL.leaf);
  return { hard: g, soft: s, radius: 0.1 };
}

function mailbox(p: Params): Model {
  const c = colorP(p, 'c0', '#5E9FE0'), g = new Toy(), s = new Toy();
  g.cyl(0.055, 0.065, 0.56, { at: [0, 0.28, 0], c: tone(WOOD, 0.18, 0.1) }, 12); g.cyl(0.15, 0.17, 0.06, { at: [0, 0.03, 0], c: tone(STONE, 0.16, 0.1) }, 18);
  g.box(0.36, 0.05, 0.5, { at: [0, 0.57, 0], c: tone(WOOD_L, 0.16, 0.05) }, 0.02);
  // the tunnel, its door open and a letter looking out
  const w = 0.46, h = 0.46;
  puff(g, archPts(w, h, 12), 0.62, { at: [0, 0.59, -0.02], c: tone(c, 0.18, 0.14) }, 0.05, 0.05);
  puff(g, archPts(w + 0.05, h + 0.03, 12), 0.06, { at: [0, 0.58, 0.28], c: tone(lighten(c, 0.35), 0.12, 0.05) }, 0.025, 0.05); puff(g, archPts(w - 0.07, h - 0.05, 12), 0.05, { at: [0, 0.61, 0.295], c: { y: ['#6E5FA8', '#4F4288'] } }, 0.01, 0.04, 1);
  puff(g, archPts(w - 0.02, h - 0.02, 12), 0.045, { at: [0, 0.6, 0.33], rot: [1.42, 0, 0], c: tone(lighten(c, 0.12), 0.06, 0.1) }, 0.018, 0.05); g.heart(0.13, 0.03, { at: [0, 0.65, 0.52], rot: [1.42 - Math.PI, 0, Math.PI], c: CREAM });
  letter(g, [0.0, 0.79, 0.35], [-0.12, 0.12, 0.1], 0.34); letter(g, [-0.03, 0.73, 0.31], [-0.05, -0.1, -0.12], 0.32, '#FFD9E6');
  // the red flag, up: there is mail
  g.capsule(0.02, 0.3, { at: [0.255, 0.9, -0.05], c: CREAM }, 8); g.ball(0.036, { at: [0.255, 0.76, -0.05], c: GOLD }, 9); puff(g, rect(0.0, 0, 0.2, 0.13), 0.04, { at: [0.262, 1.02, 0.02], rot: [0, Math.PI / 2, 0], c: tone(RED, 0.1, 0.12) }, 0.016, 0.03, 2);
  daisy(s, [-0.17, 0, 0.12], 0.18, 0.075, '#FFFFFF'); daisy(s, [0.2, 0, 0.06], 0.14, 0.07, '#FF9CC0'); shrub(s, [-0.17, 0, 0.02], 0.09, PAL.leaf); shrub(s, [0.16, 0, 0.0], 0.075, PAL.leaf);
  return { hard: g, soft: s, radius: 0.25 };
}
/** An envelope with its heart. */
function letter(g: Geo, at: V3, rot: V3, w: number, c: ColorLike = '#FFFDF6'): void {
  const k = new Toy(), h = w * 0.66;
  puff(k, rect(0, 0, w, h), 0.03, { c: tone(c, 0.08, 0) }, 0.01, 0.02, 1);
  k.tube([[-w * 0.47, h * 0.45, 0.015], [0, -h * 0.02, 0.022], [w * 0.47, h * 0.45, 0.015]], 0.009, { c: '#CDB9E4' }, 8, 5); k.heart(w * 0.22, 0.02, { at: [0, -h * 0.03, 0.025], c: RED });
  g.merge(k, { at, rot });
}

function trafficLight(p: Params): Model {
  const c = colorP(p, 'c0', '#6A5A96'), g = new Toy();
  g.cyl(0.2, 0.235, 0.09, { at: [0, 0.045, 0], c: tone(STONE, 0.18, 0.1) }, 22); g.cyl(0.055, 0.065, 0.72, { at: [0, 0.42, 0], c: tone('#FFD35A', 0.16, 0.1) }, 14);
  for (const y of [0.2, 0.34, 0.48]) g.cyl(0.063, 0.065, 0.07, { at: [0, y, 0], c: WHITE }, 14);
  const y0 = 0.72, H = 0.98;
  puff(g, rect(0, y0 + H / 2, 0.47, H), 0.045, { at: [0, 0, -0.06], c: tone(WHITE, 0.14, 0) }, 0.02, 0.15); puff(g, rect(0, y0 + H / 2, 0.4, H - 0.08), 0.26, { at: [0, 0, 0.02], c: tone(c, 0.12, 0.12) }, 0.06, 0.13, 4);
  const L: [number, string, string][] = [[y0 + 0.77, '#FF5F68', '#FFB1AC'], [y0 + 0.49, '#FFCB3D', '#FFEFAE'], [y0 + 0.21, '#46CE84', '#BFF5CF']];
  for (const [y, k, hi] of L) {
    g.cyl(0.128, 0.128, 0.03, { at: [0, y, 0.15], rot: [Math.PI / 2, 0, 0], c: shade(c, 0.4) }, 24);
    g.ball(0.108, { at: [0, y, 0.155], s: [1, 1, 0.5], c: { fn: (_q, n) => mix(k, hi, Math.pow(Math.max(0, n.z * 0.5 + n.y * 0.55 - n.x * 0.25), 2.2) * 0.8) }, glow: 1 }, 20);
    bead(g, { at: [-0.038, y + 0.045, 0.202], s: [0.024, 0.016, 0.01], c: '#FFFFFF' }, 8, 5);
    // its little roof
    g.add(sheet(10, 4, (u, v) => { const a = u * Math.PI, z = v * 0.13 * (0.35 + 0.65 * Math.sin(a)); return [Math.cos(a) * 0.137, y + Math.sin(a) * 0.137 - v * 0.012, 0.14 + z]; }), { c: lighten(c, 0.16) });
    g.add(sheet(10, 4, (u, v) => { const a = (1 - u) * Math.PI, z = v * 0.13 * (0.35 + 0.65 * Math.sin(a)); return [Math.cos(a) * 0.125, y + Math.sin(a) * 0.125 - v * 0.012, 0.14 + z]; }), { c: shade(c, 0.35) });
    g.tube(Array.from({ length: 9 }, (_, i): V3 => { const a = (i / 8) * Math.PI; return [Math.cos(a) * 0.131, y + Math.sin(a) * 0.131 - 0.012, 0.14 + 0.13 * (0.35 + 0.65 * Math.sin(a))]; }), 0.0095, { c: lighten(c, 0.24) }, 14, 5);
  }
  g.ball(0.07, { at: [0, y0 + H + 0.0, -0.01], s: [1.3, 0.8, 1.3], c: tone('#FFD35A', 0.12, 0.12) }, 12);
  return { hard: g, radius: 0.25 };
}

function busStop(p: Params): Model {
  const c = colorP(p, 'c0', '#4FB0C4'), g = new Toy(), s = new Toy();
  puff(g, rect(0.1, 0, 1.75, 0.95), 0.09, { at: [0, 0.045, 0], rot: [-Math.PI / 2, 0, 0], c: tone(STONE, 0.1, 0.1) }, 0.03, 0.12);
  // the shelter: glass behind and at one side, a rounded roof
  for (const x of [-0.32, 0.88]) for (const z of [-0.32, 0.26]) if (z < 0 || x > 0) g.cyl(0.032, 0.036, 1.18, { at: [x, 0.65, z], c: tone(WHITE, 0.16, 0) }, 10);
  puff(g, rect(0.28, 0.78, 1.12, 0.78), 0.035, { at: [0, 0, -0.32], c: { y: ['#A7DDF3', '#DDF5FE'] } }, 0.012, 0.06, 2); puff(g, rect(0, 0.78, 0.46, 0.78), 0.035, { at: [0.88, 0, -0.03], rot: [0, Math.PI / 2, 0], c: { y: ['#A7DDF3', '#DDF5FE'] } }, 0.012, 0.06, 2);
  puff(g, [[-0.12, 0.62, 0.02], [0.0, 0.62, 0.02], [0.18, 1.02, 0.02], [0.06, 1.02, 0.02]], 0.04, { at: [0, 0, -0.32], c: '#F2FBFF' }, 0.004, 0.02, 1);
  side(g, [[-0.46, 1.23, 0.05], [0.36, 1.23, 0.05], [0.32, 1.35, 0.07], [-0.42, 1.35, 0.07]], 1.4, tone(c, 0.14, 0.16), 0.05, 0.06, [0.3, 0, 0]);
  side(g, rect(-0.05, 1.235, 0.86, 0.05), 1.43, tone(WHITE, 0.1, 0), 0.02, 0.02, [0.3, 0, 0]);
  // the bench
  for (const z of [-0.17, -0.04]) g.box(0.94, 0.055, 0.11, { at: [0.24, 0.4, z], c: tone(WOOD_L, 0.14, 0.1) }, 0.022); g.box(0.94, 0.12, 0.045, { at: [0.24, 0.6, -0.25], c: tone(WOOD_L, 0.14, 0.1) }, 0.02);
  for (const x of [-0.1, 0.58]) { g.box(0.05, 0.32, 0.22, { at: [x, 0.23, -0.11], c: tone(TYRE, 0.05, 0.2) }, 0.02); }
  // the sign: a round plate with a little yellow bus on it
  const X = -0.66; g.cyl(0.036, 0.042, 1.52, { at: [X, 0.8, 0.2], c: tone(WHITE, 0.16, 0) }, 12); g.cyl(0.09, 0.1, 0.05, { at: [X, 0.1, 0.2], c: tone(c, 0.14, 0.1) }, 16);
  puff(g, rect(0, 0, 0.56, 0.56), 0.075, { at: [X, 1.5, 0.23], c: tone(c, 0.14, 0.12) }, 0.03, 0.15); puff(g, rect(0, 0, 0.47, 0.47), 0.095, { at: [X, 1.5, 0.23], c: '#FFFBF0' }, 0.012, 0.11, 1);
  const b = new Toy(); puff(b, [[-0.18, -0.11, 0.03], [0.18, -0.11, 0.03], [0.185, 0.0, 0.03], [0.14, 0.12, 0.05], [-0.18, 0.12, 0.05]], 0.06, { c: tone('#FFC93F', 0.12, 0.1) }, 0.02, 0.03, 2);
  for (const x of [-0.125, -0.03, 0.065]) puff(b, rect(x, 0.045, 0.07, 0.08), 0.075, { c: '#7CC6F2' }, 0.008, 0.02, 1); g.merge(b, { at: [X, 1.515, 0.285] });
  for (const x of [-0.1, 0.1]) { g.cyl(0.05, 0.05, 0.06, { at: [X + x, 1.405, 0.29], rot: [Math.PI / 2, 0, 0], c: TYRE }, 16); g.cyl(0.022, 0.022, 0.07, { at: [X + x, 1.405, 0.29], rot: [Math.PI / 2, 0, 0], c: CREAM }, 10); }
  shrub(s, [1.02, 0.0, 0.34], 0.12, PAL.leaf, '#FF9CC0');
  const G = new Toy(), S = new Toy(); G.merge(g, { at: [-0.06, 0, 0] }); S.merge(s, { at: [-0.12, 0, 0] });
  return { hard: G, soft: S, radius: 0.7 };
}

function bridge(p: Params): Model {
  const c = colorP(p, 'c0', '#E3D3EE'), g = new Toy(), s = new Toy(), W = 0.62;
  const deck = (x: number): number => 0.2 + 0.34 * Math.cos((x / 1.0) * Math.PI * 0.5);
  // two green banks and the water between them
  puff(g, rect(0, 0, 1.98, 1.06), 0.07, { at: [0, 0.035, 0], rot: [-Math.PI / 2, 0, 0], c: { fn: (_q, n) => mix('#6CC9DE', '#9BE4F1', Math.max(0, n.z)) } }, 0.03, 0.2);
  for (const k of SIDES) puff(g, [[k * 0.52, -0.46, 0.12], [k * 0.96, -0.5, 0.18], [k * 0.96, 0.5, 0.18], [k * 0.52, 0.46, 0.12], [k * 0.6, 0, 0.3]], 0.17, { at: [0, 0.095, 0], rot: [-Math.PI / 2, 0, 0], c: { fn: (_q, n) => mix('#6FBF7F', '#AEE6A2', Math.max(0, n.z)) } }, 0.06, 0.1);
  for (const [x, z, w] of [[-0.12, 0.38, 0.16], [0.2, 0.44, 0.12], [0.05, -0.42, 0.14]] as const) g.capsule(0.011, w, { at: [x, 0.073, z], rot: [0, 0, Math.PI / 2], c: '#E9FBFF' }, 6);
  // the arch: one drawing, humped above and round below
  const arch: Pt[] = [], N = 14; arch.push([-0.95, 0.06, 0.03]); arch.push([-0.5, 0.06, 0.03]);
  for (let i = 0; i <= N; i++) { const a = Math.PI - (i / N) * Math.PI; arch.push([Math.cos(a) * 0.44, 0.09 + Math.sin(a) * 0.3]); }
  arch.push([0.5, 0.06, 0.03]); arch.push([0.95, 0.06, 0.03]); for (let i = 0; i <= N; i++) { const x = 0.98 - (i / N) * 1.96; arch.push([x, deck(x)]); }
  puff(g, arch, W, { c: tone(c, 0.2, 0.12) }, 0.035, 0.03);
  // its ring of stones, and some more on the wall
  for (const z of SIDES) {
    for (let i = 0; i < 9; i++) { const a = Math.PI * (0.03 + (0.94 * (i + 0.5)) / 9); g.box(0.115, 0.135, 0.06, { at: [Math.cos(a) * 0.485, 0.1 + Math.sin(a) * 0.345, z * (W / 2 + 0.005)], rot: [0, 0, a - Math.PI / 2], c: tone(i % 2 ? lighten(c, 0.35) : '#FFE3C4', 0.12, 0.1) }, 0.03); }
    for (const [x, y] of [[-0.74, 0.17], [-0.62, 0.29], [0.72, 0.18], [0.6, 0.3], [0.85, 0.13]] as const) g.box(0.13, 0.075, 0.03, { at: [x, y, z * (W / 2 + 0.002)], c: shade(c, 0.12) }, 0.02);
    // the railing
    const rail = (dy: number): V3[] => Array.from({ length: 9 }, (_, i): V3 => { const x = -0.92 + (i / 8) * 1.84; return [x, deck(x) + dy, z * (W / 2 - 0.05)]; });
    g.tube(rail(0.25), 0.034, { c: tone('#F58472', 0.05, 0.16) }, 24, 8);
    for (let i = 0; i < 7; i++) { const x = -0.84 + i * 0.28; g.cyl(0.026, 0.03, 0.25, { at: [x, deck(x) + 0.12, z * (W / 2 - 0.05)], c: tone(WHITE, 0.14, 0) }, 8); }
    for (const x of SIDES) { g.cyl(0.05, 0.056, 0.36, { at: [x * 0.94, deck(0.94) + 0.14, z * (W / 2 - 0.05)], c: tone('#F58472', 0.14, 0.1) }, 12); g.ball(0.062, { at: [x * 0.94, deck(0.94) + 0.35, z * (W / 2 - 0.05)], c: tone(GOLD, 0.12, 0.14) }, 10); }
  }
  // the boards one walks on
  for (let i = 0; i < 13; i++) { const x = -0.9 + (i / 12) * 1.8, a = Math.atan(-0.34 * Math.PI * 0.5 * Math.sin(x * Math.PI * 0.5)); g.box(0.135, 0.04, W - 0.06, { at: [x, deck(x) + 0.012, 0], rot: [0, 0, a], c: tone(i % 2 ? WOOD_L : '#D8AB7C', 0.08, 0.1) }, 0.014); }
  shrub(s, [-0.84, 0.15, 0.42], 0.1, PAL.leaf, '#FF9CC0'); shrub(s, [0.84, 0.15, 0.42], 0.085, PAL.leaf, '#FFE27A'); shrub(s, [0.86, 0.15, -0.42], 0.09, PAL.leaf); reed(s, [-0.6, 0.08, 0.44]); reed(s, [0.62, 0.08, -0.45]);
  return { hard: g, soft: s, radius: 0.6 };
}
function reed(g: Geo, at: V3): void { for (const [x, h, k] of [[-0.03, 0.2, -0.05], [0.02, 0.26, 0.02], [0.06, 0.17, 0.07]] as const) g.blade([[at[0] + x, at[1], at[2]], [at[0] + x + k * 0.4, at[1] + h * 0.6, at[2]], [at[0] + x + k, at[1] + h, at[2]]], t => 0.016 * (1 - t * 0.8), 0.006, { c: { y: [PAL.moss, '#A8E79A'] } }, 5, [0, 0, 1]); }

function cave(p: Params): Model {
  const c = colorP(p, 'c0', '#C3B2E2'), g = new Toy(), s = new Toy();
  const rock = (x: number, y: number, z: number, rx: number, ry: number, rz: number, k = 0): void => {
    g.add(sheet(rx > 0.3 ? 11 : 7, rx > 0.3 ? 18 : 10, (u, v) => {
      const e = Math.PI * u, a = v * TAU, X = Math.sin(e) * Math.sin(a), Y = Math.cos(e), Z = Math.sin(e) * Math.cos(a);
      // a boulder: a ball pressed towards a box, with a few dents
      const m = Math.pow(Math.pow(Math.abs(X), 3.2) + Math.pow(Math.abs(Y), 3.2) + Math.pow(Math.abs(Z), 3.2), -1 / 3.2), d = 1 + 0.045 * Math.sin(X * 5 + k * 1.7) + 0.04 * Math.sin(Y * 6 + k) + 0.035 * Math.sin(Z * 5.5 + k * 2.3);
      return [x + X * m * d * rx, Math.max(0, y - Y * m * d * ry), z + Z * m * d * rz];
    }, true), { c: { fn: (q, n) => mix(shade(c, 0.3), mix(lighten(c, 0.42), '#FFF3E0', 0.35), Math.min(1, Math.max(0, n.y * 0.5 + 0.22 + q.y * 0.28))) } });
  };
  rock(0, 0.52, -0.2, 0.78, 0.66, 0.5, 1); rock(-0.62, 0.36, -0.02, 0.36, 0.46, 0.42, 2); rock(0.64, 0.4, -0.06, 0.36, 0.5, 0.42, 4); rock(-0.18, 1.0, -0.22, 0.44, 0.34, 0.38, 3); rock(0.32, 0.94, -0.14, 0.38, 0.32, 0.36, 5);
  // the mouth: three rooms, each one darker
  const mouth = (w: number, h: number, z: number, k: Paint, d = 0.05): void => { const r = w / 2; puff(g, [[-r * 0.93, 0, 0.02], [r * 0.93, 0, 0.02], ...Array.from({ length: 21 }, (_, i): Pt => { const a = -0.12 + (i / 20) * (Math.PI + 0.24); return [Math.cos(a) * r * (1 + 0.02 * Math.sin(i * 1.3)), h - r + Math.sin(a) * r]; })], d, { at: [0, 0, z], c: k }, 0.025, 0.05, 3); };
  mouth(0.92, 0.94, 0.32, tone(lighten(c, 0.08), 0.24, 0.12), 0.3); mouth(0.74, 0.8, 0.465, '#8874C2'); mouth(0.62, 0.7, 0.476, '#6652A2'); mouth(0.47, 0.56, 0.487, '#46377F');
  // little crystals that shine inside, a floor of sand coming out
  for (const [x, h, k, a] of [[-0.2, 0.27, '#8FE3EE', 0.14], [-0.115, 0.17, '#FFB3D6', -0.2], [0.18, 0.21, '#FFE27A', -0.14]] as const) { g.cyl(0.044, 0.048, h * 0.66, { at: [x, 0.05 + h * 0.33, 0.52], rot: [0, 0, a], c: { y: [shade(k, 0.12), lighten(k, 0.25)] }, glow: 1 }, 6); g.cone(0.044, h * 0.34, { at: [x - Math.sin(a) * h * 0.5, 0.05 + h * 0.33 + Math.cos(a) * h * 0.5, 0.52], rot: [0, 0, a], c: lighten(k, 0.4), glow: 1 }, 6); }
  puff(g, [[-0.4, 0.3, 0.05], [0.4, 0.3, 0.05], [0.44, -0.16, 0.18], [0.12, -0.3, 0.18], [-0.36, -0.24, 0.18]], 0.05, { at: [0, 0.025, 0.7], rot: [-Math.PI / 2, 0, 0], c: '#F6DFB4' }, 0.02, 0.1, 2);
  // boulders round the mouth, two sleepy crystals of light
  for (const [x, y, z, r, k] of [[-0.55, 0.12, 0.44, 0.17, 1], [0.57, 0.13, 0.42, 0.18, 2], [-0.36, 0.06, 0.62, 0.09, 3], [0.42, 0.06, 0.62, 0.08, 4], [0.84, 0.08, 0.3, 0.11, 5]] as const) rock(x, y, z, r, r * 0.82, r * 0.92, k);
  // grass on top, falling over the edge a little
  const grass = (x: number, y: number, z: number, rx: number, rz: number): void => { s.ball(1, { at: [x, y, z], s: [rx, 0.1, rz], c: { y: ['#63BE7B', '#B2EAA0'] } }, 16); for (let i = 0; i < 7; i++) { const a = -1.2 + (i / 6) * 2.4; s.ball(0.065, { at: [x + Math.sin(a) * rx * 0.9, y - 0.035 - (i % 2) * 0.03, z + Math.cos(a) * rz * 0.9], s: [1, 1.15, 0.8], c: { y: ['#5CB877', '#A4E497'] } }, 8); } };
  grass(-0.2, 1.3, -0.2, 0.4, 0.33); grass(0.34, 1.215, -0.12, 0.34, 0.31); grass(-0.66, 0.79, 0.0, 0.27, 0.3); grass(0.68, 0.87, -0.05, 0.27, 0.3);
  daisy(s, [-0.05, 1.36, 0.0], 0.13, 0.07, '#FF9CC0'); daisy(s, [-0.34, 1.37, -0.06], 0.1, 0.06, '#FFFFFF'); daisy(s, [0.7, 0.93, 0.1], 0.11, 0.062, '#FFD75E'); reed(s, [0.42, 1.28, 0.0]); reed(s, [-0.68, 0.84, 0.12]);
  shrub(s, [-0.86, 0, 0.34], 0.15, PAL.leaf, '#FF9CC0'); reed(s, [0.72, 0, 0.52]); reed(s, [-0.68, 0, 0.56]);
  return { hard: g, soft: s, radius: 0.9 };
}

// ───────────────────────── the sky ─────────────────────────

function sun(p: Params): Model {
  const c = colorP(p, 'c0', '#FFD23F'), g = new Toy(), R = 0.27, Y = 0.45;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, big = i % 2 === 0, l = big ? 0.155 : 0.11, w = big ? 0.07 : 0.055;
    puff(g, [[-w, 0, 0.02], [w, 0, 0.02], [w * 0.75, l * 0.55, 0.05], [0, l, 0.032], [-w * 0.75, l * 0.55, 0.05]], 0.1, { at: [Math.sin(a) * (R + 0.025), Y + Math.cos(a) * (R + 0.025), -0.02], rot: [0, 0, -a], c: big ? { y: ['#FF9A3D', '#FFBE4D'] } : { y: ['#FFC04A', '#FFE07A'] }, glow: 0.6 }, 0.045, 0.04, 3);
  }
  g.ball(R, { at: [0, Y, 0], s: [1, 1, 0.62], c: { fn: (_q, n) => mix(mix(c, '#FFAE3F', 0.36), lighten(c, 0.14), Math.min(1, Math.max(0, n.y * 0.45 + n.z * 0.35 + 0.3))) }, glow: 0.7 }, 28);
  g.hoop(R * 0.985, 0.026, { at: [0, Y, 0], c: '#FFB445' }, 32, 8);
  face(g, [0, Y - 0.005, R * 0.6], 0.88, { cheek: '#FF9166' });
  bead(g, { at: [-0.11, Y + 0.165, 0.115], rot: [0, 0, 0.6], s: [0.045, 0.02, 0.012], c: '#FFFBE4' }, 10, 6);
  return { soft: g };
}

/** A plump star with a face, for counting and for the night. */
function star(p: Params): Model {
  const c = colorP(p, 'c0', '#FFD23F'), g = new Toy(), Y = 0.4;
  pillow(g, starShape(0.37, 5, 0.6, 0.3), 0.3, { at: [0, Y, 0], c: { fn: (q, n) => mix(mix(c, '#FF9F33', 0.5), lighten(c, 0.2), Math.min(1, Math.max(0, n.y * 0.42 + n.z * 0.28 + 0.34 + (q.y - Y) * 0.5))) }, glow: 0.6 }, [0, 0], 8, 9, 0.62);
  face(g, [0, Y - 0.012, 0.146], 0.74, { cheek: '#FF9166' });
  bead(g, { at: [-0.05, Y + 0.17, 0.1], rot: [-0.3, 0, 0.5], s: [0.034, 0.017, 0.01], c: '#FFFBE4' }, 10, 6);
  return { soft: g, thumb: { yaw: 0.12 } };
}

function moon(p: Params): Model {
  const c = colorP(p, 'c0', '#FFE06E'), g = new Toy(), Y = 0.4, R = 0.225, N = 13;
  // a fat crescent: a bow of balls that swells in the middle, flattened a little to the front
  const path = Array.from({ length: N }, (_, i): V3 => { const a = 0.72 + (i / (N - 1)) * (TAU - 1.86); return [0.02 + Math.cos(a) * R * 1.02 - 0.0, Y + Math.sin(a) * R * 1.18, 0]; });
  const rAt = (t: number): number => 0.018 + 0.135 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t))), 0.85);
  const k = new Toy(); limb(k, path, rAt, { c: { fn: (q, n) => mix(mix(c, '#F7BC5E', 0.45), lighten(c, 0.2), Math.min(1, Math.max(0, n.y * 0.35 + n.z * 0.3 + 0.35 + (q.y - Y) * 0.4))) }, glow: 0.8 }, 40, 18);
  g.merge(k, { s: [1, 1, 0.82] });
  face(g, [-0.205, Y + 0.015, 0.118], 0.6, { eyes: 'shut', cheek: '#FFAE8C', roll: 0.05 });
  // craters like dimples, its night cap and a star that hangs from it
  for (const [x, y, r] of [[-0.1, -0.225, 0.024], [0.0, -0.268, 0.017], [-0.2, -0.165, 0.016]] as const) bead(g, { at: [x, Y + y, 0.105], s: [r, r * 0.9, 0.008], c: '#F6C76A' }, 10, 6);
  g.cyl(0.0045, 0.0045, 0.13, { at: [0.1, Y + 0.08, 0], c: '#FFF3CF' }, 6);
  puff(g, Array.from({ length: 10 }, (_, i): Pt => { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.052 : 0.092; return [Math.cos(a) * r, Math.sin(a) * r, i % 2 ? 0.008 : 0.022]; }), 0.06, { at: [0.1, Y - 0.06, 0.0], rot: [0, 0, 0.12], c: { y: ['#8FC6F5', '#D6EEFF'] }, glow: 1 }, 0.025, 0.02);
  const out = new Toy(); out.merge(g, { at: [0.09, -0.07, 0], s: 1.13 });
  return { soft: out };
}

const CLOUD: [number, number, number, number][] = [[-0.38, 0.17, 0, 0.17], [-0.17, 0.27, 0.0, 0.235], [0.12, 0.33, -0.02, 0.28], [0.37, 0.18, 0.0, 0.18], [0.0, 0.17, 0.09, 0.18], [0.2, 0.17, 0.08, 0.17], [-0.2, 0.15, 0.08, 0.15]];
function cloud(): Model {
  const g = new Toy(); puffs(g, CLOUD, 0, 0.6, '#C9BDEB', '#FFFFFF', 20);
  face(g, [0.02, 0.215, 0.272], 0.72, { cheek: '#FFB3C6' });
  return { soft: g };
}

function drop(g: Geo, at: V3, r: number, c: ColorLike): void {
  g.turned([[0.001, -r], [r * 0.62, -r * 0.8], [r, 0], [r * 0.78, r * 0.72], [r * 0.34, r * 1.45], [0.001, r * 2.05]], { at, rot: [0, 0, -0.1], c: { y: [mix(c, '#4F7FD6', 0.35), lighten(c, 0.3)] } }, 14, 3);
  bead(g, { at: [at[0] - r * 0.36, at[1] + r * 0.05, at[2] + r * 0.86], s: [r * 0.17, r * 0.27, r * 0.08], c: '#FFFFFF' }, 7, 5);
}
function rain(): Model {
  const g = new Toy(), Y = 0.52;
  puffs(g, CLOUD.map(([x, y, z, r]) => [x, y + Y, z, r]), Y, Y + 0.6, '#8E82BE', '#CFC8EA', 20);
  const D: [number, number, number, number][] = [[-0.37, 0.33, 0.02, 0.078], [-0.125, 0.35, 0.07, 0.088], [0.125, 0.33, 0.06, 0.086], [0.37, 0.35, 0.0, 0.078], [-0.25, 0.09, 0.05, 0.084], [0.0, 0.092, 0.06, 0.09], [0.25, 0.09, 0.05, 0.084]];
  for (const [x, y, z, r] of D) drop(g, [x, y, z], r, '#5FAEF2');
  return { soft: g };
}

function rainbow(): Model {
  const g = new Toy(), C = ['#FF7C80', '#FFAE5C', '#FFE066', '#7FD694', '#74BDF5', '#B092EC'], R = 1.06, t = 0.056;
  C.forEach((c, i) => g.hoop(R - i * t * 1.72, t, { at: [0, 0.05, 0], s: [1, 1, 1.35], c: { fn: (_q, n) => mix(shade(c, 0.1), lighten(c, 0.16), Math.min(1, Math.max(0, n.y * 0.4 + n.z * 0.3 + 0.35))) } }, 44, 9, Math.PI));
  for (const k of SIDES) puffs(g, [[k * 0.85, 0.155, 0.08, 0.17], [k * 1.03, 0.135, 0.04, 0.15], [k * 0.64, 0.14, 0.04, 0.155], [k * 0.88, 0.17, -0.07, 0.18], [k * 0.76, 0.115, 0.15, 0.115], [k * 0.96, 0.09, 0.16, 0.105]], 0, 0.36, '#CFC3EE', '#FFFFFF', 16);
  return { soft: g };
}

function snowman(p: Params): Model {
  const c = colorP(p, 'c0', '#F0626C'), g = new Toy(), snow = { fn: (_q: { y: number }, n: { y: number; z: number }) => mix('#BCC6F0', '#FFFFFF', Math.min(1, Math.max(0, n.y * 0.5 + 0.55 + n.z * 0.1))) };
  g.ball(0.255, { at: [0, 0.225, 0], s: [1.06, 0.9, 1], c: snow }, 24); g.ball(0.19, { at: [0, 0.535, 0.0], s: [1.08, 0.98, 1], c: snow }, 24);
  for (const [x, z, r] of [[-0.24, 0.08, 0.075], [0.25, 0.05, 0.08], [0.06, 0.21, 0.06], [-0.12, 0.19, 0.055]] as const) g.ball(r, { at: [x, r * 0.55, z], s: [1.25, 0.62, 1.1], c: snow }, 12);
  // face: coal eyes, a carrot, a smile of little stones
  for (const s of SIDES) { g.ball(0.024, { at: [s * 0.075, 0.575, 0.172], s: [1, 1.2, 0.6], c: INK }, 10); bead(g, { at: [s * 0.075 + 0.007, 0.584, 0.186], s: 0.0075, c: '#FFFFFF' }, 6, 4); bead(g, { at: [s * 0.125, 0.52, 0.153], rot: [0, s * 0.6, 0], s: [0.028, 0.019, 0.01], c: '#FFB3C4' }, 9, 6); }
  g.turned([[0.001, 0], [0.032, 0.004], [0.034, 0.03], [0.022, 0.1], [0.008, 0.165], [0.001, 0.172]], { at: [0, 0.538, 0.178], rot: [Math.PI / 2 - 0.05, 0, 0.12], c: { y: ['#F7873A', '#FFB061'] } }, 12, 3);
  for (let i = 0; i < 5; i++) { const a = -0.95 + (i / 4) * 1.9; bead(g, { at: [Math.sin(a) * 0.092, 0.516 - Math.cos(a) * 0.056, 0.158 + 0.024 * Math.cos(a)], s: [0.0125, 0.0125, 0.008], c: INK }, 8, 5); }
  // buttons, scarf, arms of twig, and a hat
  for (const [y, z, k] of [[0.315, 0.238, '#5E9FE0'], [0.21, 0.258, '#5E9FE0']] as const) bead(g, { at: [0, y, z], s: [0.027, 0.027, 0.014], c: k }, 10, 6);
  g.ring(0.145, 0.047, { at: [0, 0.4, 0.0], s: [1.04, 0.92, 1], c: tone(c, 0.12, 0.14) }, 24, 9);
  puff(g, [[-0.045, 0, 0.02], [0.045, 0, 0.02], [0.052, -0.2, 0.012], [-0.052, -0.2, 0.012]], 0.04, { at: [0.105, 0.4, 0.17], rot: [-0.2, 0.35, 0.16], c: tone(c, 0.1, 0.1) }, 0.018, 0.02, 2);
  for (const y of [-0.12, -0.165]) { const k = new Toy(); k.box(0.104, 0.02, 0.05, { at: [0, y, 0], c: '#FFF6E4' }, 0.008); g.merge(k, { at: [0.105, 0.4, 0.17], rot: [-0.2, 0.35, 0.16] }); }
  g.ball(0.05, { at: [0.1, 0.4, 0.145], c: tone(c, 0.05, 0.16) }, 10);
  for (const s of SIDES) { limb(g, [[s * 0.2, 0.34, 0.03], [s * 0.31, 0.41, 0.05], [s * 0.41, 0.5, 0.06]], u => 0.02 - 0.007 * u, { c: '#94674B' }, 6, 7); g.tube([[s * 0.345, 0.44, 0.055], [s * 0.42, 0.435, 0.08]], 0.011, { c: '#94674B' }, 2, 6); g.tube([[s * 0.36, 0.455, 0.055], [s * 0.35, 0.53, 0.065]], 0.011, { c: '#94674B' }, 2, 6); }
  const h = new Toy(); h.cyl(0.175, 0.18, 0.032, { at: [0, 0.016, 0], c: tone('#7B68B8', 0.1, 0.1) }, 24); h.turned([[0.115, 0.02], [0.118, 0.05], [0.112, 0.17], [0.09, 0.195], [0.001, 0.198]], { c: tone('#7B68B8', 0.1, 0.18) }, 22, 3); h.cyl(0.121, 0.122, 0.042, { at: [0, 0.054, 0], c: '#FFD35A' }, 22); g.merge(h, { at: [0.015, 0.69, -0.01], rot: [-0.08, 0, -0.14] });
  return { soft: g, radius: 0.28 };
}

function haystack(): Model {
  const g = new Toy(), s = new Toy(), k = new Toy();
  bale(k, [0, 0.36, 0], 0.36, 0.5, 0.34); g.merge(k, { at: [-0.34, 0, -0.1] });
  hayPuff(s, [0.36, 0.02, 0.06], 0.36, 64);
  // a hay fork left standing in the heap
  const f = new Toy(), iron = tone('#A99BD0', 0.08, 0.2); f.cyl(0.021, 0.023, 0.56, { at: [0, 0.3, 0], c: tone(WOOD, 0.14, 0.1) }, 9); f.ball(0.034, { at: [0, 0.58, 0], c: iron }, 9);
  f.tube([[-0.11, 0.86, 0], [-0.1, 0.68, 0], [0, 0.6, 0], [0.1, 0.68, 0], [0.11, 0.86, 0]], 0.0175, { c: iron }, 16, 7); f.capsule(0.0175, 0.26, { at: [0, 0.73, 0], c: iron }, 7); for (const x of SIDES) f.ball(0.018, { at: [x * 0.11, 0.86, 0], c: iron }, 7);
  g.merge(f, { at: [0.42, 0.26, -0.03], rot: [0.05, 0, -0.24] });
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.36 + (i % 3) * 0.08; s.tube([[Math.sin(a) * r * 1.25, 0.018, 0.16 + Math.abs(Math.cos(a)) * r * 0.75], [Math.sin(a) * r * 1.25 + Math.cos(a * 3) * 0.1, 0.02, 0.16 + Math.abs(Math.cos(a)) * r * 0.75 + 0.05]], 0.012, { c: i % 2 ? '#FFE394' : '#EBBB58' }, 2, 5); }
  return { hard: g, soft: s, radius: 0.55 };
}

/** An ear of corn standing on (0, 0, 0), `h` tall, its kernels in rows, half in its husk. */
function cob(g: Geo, h: number, r: number): void {
  const prof = (t: number): number => r * Math.pow(Math.sin(Math.PI * (0.2 + 0.78 * t)), 0.55);
  g.turned(Array.from({ length: 8 }, (_, i): [number, number] => [prof(i / 7) * 0.9, (i / 7) * h]), { c: '#F9C64C' }, 14, 2);
  g.ball(r * 0.42, { at: [0, h * 0.955, 0], s: [1, 0.9, 1], c: { y: ['#F7B733', '#FFE676'] } }, 9);
  // the kernels, on the side that looks to the front
  const rows = 8, n = 9;
  for (let j = 0; j < rows; j++) { const t = 0.2 + (j / rows) * 0.76, R = prof(t); for (let i = 0; i < n; i++) { const a = ((i + (j % 2) * 0.5) / n) * TAU; if (Math.cos(a) < -0.45) continue; bead(g, { at: [Math.sin(a) * R * 0.94, t * h, Math.cos(a) * R * 0.94], rot: [0, a, 0], s: [(R * Math.PI) / n * 0.98, (h / rows) * 0.52, r * 0.2], c: { y: ['#F7B733', '#FFE676'] } }, 6, 3); } }
  for (let i = 0; i < 4; i++) { const a = 0.75 + (i / 4) * TAU, S = Math.sin(a), C = Math.cos(a); g.blade([[S * r * 0.3, -0.02, C * r * 0.3], [S * r * 1.24, h * 0.22, C * r * 1.24], [S * r * 1.75, h * 0.6, C * r * 1.75]], t => r * 0.92 * Math.pow(1 - t, 0.6) + 0.004, 0.012, { c: { y: [PAL.moss, '#B9EC9C'] } }, 7, [S, 0.3, C]); }
}
function corn(): Model {
  const g = new Toy();
  const plant = (x: number, z: number, h: number, yaw: number, k: number): void => {
    const q = new Toy(), leaf = (y: number, a: number, l: number): void => { const S = Math.sin(a), C = Math.cos(a); q.blade([[S * 0.02, y, C * 0.02], [S * l * 0.42, y + l * 0.55, C * l * 0.42], [S * l * 0.82, y + l * 0.5, C * l * 0.82], [S * l * 1.05, y + l * 0.12, C * l * 1.05]], t => 0.058 * Math.pow(Math.sin(Math.PI * (0.12 + 0.86 * t)), 0.8) + 0.003, 0.012, { c: { y: ['#4FAE72', '#A3E08C'] } }, 10); };
    q.cyl(0.024, 0.036, h, { at: [0, h / 2, 0], c: { y: ['#5DB878', '#A8E28E'] } }, 9); for (const t of [0.22, 0.45, 0.68]) q.ring(0.031, 0.009, { at: [0, h * t, 0], c: '#4FA86F' }, 10, 5);
    leaf(h * 0.12, 1.5, 0.36); leaf(h * 0.18, -1.7, 0.36); leaf(h * 0.42, 2.5, 0.32); leaf(h * 0.5, -0.9, 0.3); leaf(h * 0.64, 1.1, 0.28); leaf(h * 0.72, -2.1, 0.26);
    // the tassel
    for (let i = 0; i < 6; i++) { const a = (i / 5) * TAU, w = i === 5 ? 0 : 0.075; q.capsule(0.014, 0.11, { at: [Math.sin(a) * w * 0.8, h + 0.07, Math.cos(a) * w * 0.8], rot: [Math.cos(a) * (w ? 0.55 : 0), 0, -Math.sin(a) * (w ? 0.55 : 0)], c: { y: ['#E9B75C', '#FFEBA8'] } }, 6); }
    const e = new Toy(); cob(e, 0.36 * k, 0.088 * k); q.merge(e, { at: [0.04, h * 0.4, 0.05], rot: [0.3, 0, -0.34] });
    g.merge(q, { at: [x, 0, z], rot: [0, yaw, 0] });
  };
  puff(g, rect(0, 0, 1.16, 0.6), 0.1, { at: [0, 0.05, 0], rot: [-Math.PI / 2, 0, 0], c: { fn: (_q, n) => mix('#8F6A5C', '#C39A78', Math.max(0, n.z)) } }, 0.045, 0.25);
  plant(-0.36, -0.06, 1.12, 0.15, 1); plant(0.37, -0.07, 1.16, -0.2, 1); plant(0.0, 0.1, 1.28, 0.0, 1.16);
  return { soft: g, radius: 0.4 };
}

defineModels({
  ...VEHICLES, ...BUILDINGS,
  wo_fence: fence, wo_mailbox: mailbox, wo_traffic_light: trafficLight, wo_bus_stop: busStop, wo_bridge: bridge, wo_cave: cave,
  wo_sun: sun, wo_star: star, wo_moon: moon, wo_cloud: cloud, wo_rain: rain, wo_rainbow: rainbow, wo_snowman: snowman, wo_haystack: haystack, wo_corn: corn,
});
