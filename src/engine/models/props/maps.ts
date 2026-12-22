/**
 * Mapas del tesoro: Capitán Brisa's chart table (the only part that is always on the island) and
 * what a hunt brings out: the shovel, the little flag where the steps start, the chest in two parts
 * (its lid opens) and the silly things that come out of a wrong hole. Fronts face +z.
 */
import * as THREE from 'three';
import { Geo } from '../../kit/geo';
import { defineModels, type Model, type Params } from '../types';
import { CREAM, INK, ROPE, WOOD, WOOD_D, WOOD_L, bead, bush, colorP, grad, grad2, lbox, lighten, shade, twoSided } from './common';

const BRASS = '#F2B84B', PAPER = '#FBE9C0', CORAL = '#F58A72', TEAL = '#3FAFC0', TAU = Math.PI * 2;

/** A sheet of paper lying along x, its right end rolled up. Drawn from the side and pulled along z. */
function sheet(g: Geo, w: number, d: number, at: [number, number, number], yaw: number): void {
  const P = new Geo(), r = 0.052;
  // the flat part is a little wavy, and its near corner curls up
  const wave = (u: number): number => 0.006 + 0.008 * (1 + Math.sin(u * 9));
  const strip = (): THREE.BufferGeometry => {
    const geo = new THREE.PlaneGeometry(w, d, 12, 4); geo.rotateX(-Math.PI / 2);
    const p = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / w + 0.5, z = p.getZ(i) / d + 0.5;
      p.setY(i, wave(x) + Math.max(0, z - 0.72) * Math.max(0, 0.3 - x) * 1.6);
    }
    geo.computeVertexNormals(); return geo;
  };
  twoSided(P, strip, { c: { fn: p => (p.x < -w / 2 + 0.03 || Math.abs(p.z) > d / 2 - 0.05 ? shade(PAPER, 0.1) : lighten(PAPER, 0.1)) } }, shade(PAPER, 0.18));
  for (let k = 0; k < 2; k++) P.cyl(r - k * 0.018, r - k * 0.018, d - k * -0.012, { at: [w / 2 + 0.012, r + 0.008, 0], rot: [Math.PI / 2, 0, 0], c: k ? shade(PAPER, 0.24) : grad(PAPER, 0.12) }, 14);
  // the island on it: a green blob on a blue one, a dotted way and the X
  const blob = (x: number, z: number, a: number, b: number, c: string, y: number): void => bead(P, { at: [x, y, z], s: [a, 0.004, b], c }, 14, 4);
  blob(-0.07, -0.01, 0.26, 0.2, '#A9DDE2', 0.024); blob(-0.08, -0.015, 0.21, 0.155, '#B9DF9B', 0.028);
  for (let i = 0; i < 4; i++) bead(P, { at: [-0.18 + i * 0.045, 0.034, 0.03 - Math.sin(i) * 0.03], s: [0.012, 0.004, 0.008], c: INK }, 5, 3);
  for (const a of [0.8, -0.8]) lbox(P, 0.085, 0.01, 0.02, { at: [0.02, 0.036, -0.04], rot: [0, a, 0], c: '#E8574F' }, 0.004);
  g.merge(P, { at, rot: [0, yaw, 0] });
}

/** A rolled map standing in a basket, with its ribbon. */
function roll(g: Geo, x: number, z: number, h: number, lean: [number, number], ribbon: string): void {
  const R = new Geo();
  R.cyl(0.052, 0.052, h, { at: [0, h / 2, 0], c: grad(PAPER, 0.14) }, 12);
  R.cyl(0.036, 0.036, 0.012, { at: [0, h, 0], c: shade(PAPER, 0.32) }, 10);
  R.ring(0.054, 0.012, { at: [0, h * 0.62, 0], c: ribbon }, 12, 5);
  g.merge(R, { at: [x, 0.05, z], rot: [lean[0], 0, lean[1]] });
}

/** The captain's table: a barrel with a round top, a map half unrolled, a spyglass, a compass and a flag. */
function mapsTable(p: Params): Model {
  const flag = colorP(p, 'c0', CORAL);
  const g = new Geo(), s = new Geo();
  // ── the barrel: staves told apart by their tone, three hoops ──
  const staves = 14;
  g.turned([[0.29, 0], [0.33, 0.03], [0.385, 0.2], [0.4, 0.31], [0.385, 0.43], [0.33, 0.6], [0, 0.6]], {
    c: { fn: (v, _n, t) => { const k = Math.floor(((Math.atan2(v.x, v.z) / TAU + 1) % 1) * staves + 0.01) % 3; return shade(lighten('#D79A66', k * 0.1), 0.2 * (1 - t)); } },
  }, staves * 2, 3);
  for (const [y, r] of [[0.11, 0.362], [0.31, 0.404], [0.51, 0.366]] as const) g.ring(r, 0.02, { at: [0, y, 0], s: [1, 1.5, 1], c: grad2('#D99A3C', 0.12, 0.2) }, 28, 5);
  // ── the top ──
  g.cyl(0.6, 0.57, 0.07, { at: [0, 0.635, 0], c: grad(WOOD_L, 0.16) }, 28);
  g.ring(0.6, 0.026, { at: [0, 0.664, 0], c: lighten(WOOD_L, 0.24) }, 30, 5);
  const top = 0.672;
  sheet(g, 0.72, 0.6, [-0.05, top + 0.014, 0.1], 0.14);
  // ── the spyglass resting on the rolled end: three brass tubes and a glass eye ──
  const S = new Geo();
  for (const [r, l, x] of [[0.066, 0.2, 0.18], [0.054, 0.18, 0], [0.043, 0.16, -0.16]] as const) {
    S.cyl(r, r, l, { at: [x, 0, 0], rot: [0, 0, Math.PI / 2], c: { y: [shade(BRASS, 0.12), lighten(BRASS, 0.2)] } }, 14);
    S.cyl(r + 0.012, r + 0.012, 0.03, { at: [x + l / 2, 0, 0], rot: [0, 0, Math.PI / 2], c: lighten(BRASS, 0.34) }, 14);
  }
  S.cyl(0.056, 0.056, 0.012, { at: [0.296, 0, 0], rot: [0, 0, Math.PI / 2], c: '#BFEAF2' }, 14);
  g.merge(S, { at: [0.02, top + 0.066, -0.3], rot: [0, 0.22, 0] });
  // ── the compass, face up ──
  g.cyl(0.115, 0.125, 0.045, { at: [0.4, top + 0.022, 0.27], c: grad2(BRASS, 0.18, 0.16) }, 18);
  g.cyl(0.092, 0.092, 0.012, { at: [0.4, top + 0.046, 0.27], c: '#FFFDF4' }, 18);
  for (const [a, c] of [[0.5, '#E8574F'], [0.5 + Math.PI, TEAL]] as const)
    g.extrude([[-0.02, 0], [0.02, 0], [0, 0.076]], 0.01, { at: [0.4, top + 0.06, 0.27], rot: [-Math.PI / 2, 0, a], c }, 0.003, 1);
  // ── the little flag, planted at the back ──
  g.cyl(0.018, 0.022, 0.92, { at: [-0.4, top + 0.42, -0.3], c: grad(WOOD_L, 0.12) }, 8);
  g.ball(0.036, { at: [-0.4, top + 0.89, -0.3], c: lighten(BRASS, 0.2) }, 8);
  s.extrude([[0, 0], [0.4, -0.13], [0, -0.27]], 0.02, { at: [-0.385, top + 0.86, -0.3], c: grad2(flag, 0.12, 0.12), sway: 0.16 }, 0.012, 2);
  s.star(0.055, 0.016, { at: [-0.29, top + 0.73, -0.282], c: '#FFF3C4', sway: 0.1 });
  // ── a basket of rolled maps leaning on the barrel, and a tuft of grass ──
  const bx = 0.6, bz = 0.2;
  g.turned([[0.13, 0], [0.15, 0.02], [0.185, 0.2], [0.19, 0.24], [0.165, 0.235], [0.14, 0.05], [0, 0.05]], { at: [bx, 0, bz], c: grad('#E3B071', 0.22) }, 16, 2);
  for (const y of [0.07, 0.14, 0.215]) g.ring(0.155 + y * 0.17, 0.014, { at: [bx, y, bz], c: lighten('#E3B071', 0.16) }, 18, 5);
  roll(g, bx - 0.05, bz + 0.03, 0.46, [0.1, 0.16], '#F58AB0'); roll(g, bx + 0.06, bz + 0.02, 0.4, [0.14, -0.2], TEAL); roll(g, bx, bz - 0.07, 0.52, [-0.12, -0.04], '#9B84DC');
  bush(s, [-0.5, 0, 0.12], 0.15, '#8FD98A', '#FFF1A8', 4, 2);
  // a coil of rope at the foot
  for (const [r, y] of [[0.12, 0.022], [0.115, 0.06], [0.09, 0.094]] as const) g.ring(r, 0.022, { at: [-0.22, y, 0.45], c: grad2(ROPE, 0.1, 0.1) }, 16, 6);
  return { hard: g, soft: s, radius: 0.52, colliders: [[0.6, 0.2, 0.2]], thumb: { y: 0.65, zoom: 1.2 } };
}

/** The shovel, standing on its blade: a round coral blade, a wooden stick and a handle. */
function shovel(): Model {
  const g = new Geo();
  const b = new THREE.Shape(); b.moveTo(-0.13, 0.3); b.lineTo(0.13, 0.3); b.quadraticCurveTo(0.16, 0.08, 0, 0); b.quadraticCurveTo(-0.16, 0.08, -0.13, 0.3);
  g.extrude(b, 0.03, { c: grad2('#A9B7D6', 0.12, 0.22) }, 0.014, 8);
  lbox(g, 0.075, 0.12, 0.06, { at: [0, 0.33, 0], c: BRASS }, 0.02);
  g.cyl(0.028, 0.03, 0.5, { at: [0, 0.6, 0], c: grad(WOOD_L, 0.14) }, 10);
  g.capsule(0.032, 0.14, { at: [0, 0.87, 0], rot: [0, 0, Math.PI / 2], c: grad2(CORAL, 0.1, 0.15) }, 10);
  return { hard: g };
}

/** Where the steps are counted from: a pennant with a star on a striped pole, in a ring of pebbles. */
function startFlag(p: Params): Model {
  const c = colorP(p, 'c0', CORAL);
  const g = new Geo(), s = new Geo();
  for (let i = 0; i < 6; i++) g.cyl(0.032, 0.032, 0.17, { at: [0, 0.085 + i * 0.17, 0], c: i % 2 ? '#FFFFFF' : c }, 10);
  g.ball(0.062, { at: [0, 1.06, 0], c: grad2(BRASS, 0.1, 0.3) }, 10);
  s.extrude([[0, 0.17], [0.56, 0], [0, -0.17]], 0.03, { at: [0.03, 0.83, 0], c: grad2(c, 0.1, 0.14), sway: 0.16 }, 0.02, 3);
  s.star(0.085, 0.02, { at: [0.17, 0.83, 0.026], c: '#FFF3C4', sway: 0.12 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; bead(g, { at: [Math.sin(a) * 0.14, 0.025, Math.cos(a) * 0.14], rot: [0, a, 0], s: [0.07, 0.05, 0.055], c: grad2('#E4DCEA', 0.12, 0.2) }, 8, 5); }
  return { hard: g, soft: s };
}

/** The chest: its box, and how high the round lid is. */
export const CH = { w: 0.92, d: 0.6, h: 0.36, lid: 0.27 };
export function chestBox(): Model {
  const g = new Geo(), wood = '#D08A55';
  const { w, d, h } = CH, t = 0.05;
  g.box(w, 0.06, d, { at: [0, 0.03, 0], c: shade(wood, 0.3) }, 0.02);
  for (const k of [-1, 1]) {
    g.box(w, h, t, { at: [0, h / 2, k * (d / 2 - t / 2)], c: grad2(wood, 0.24, 0.06) }, 0.018);
    g.box(t, h, d - 0.02, { at: [k * (w / 2 - t / 2), h / 2, 0], c: grad2(wood, 0.28, 0) }, 0.018);
    lbox(g, 0.1, h + 0.012, d + 0.03, { at: [k * 0.29, h / 2 + 0.004, 0], c: grad2(BRASS, 0.14, 0.12) }, 0.02);
    for (const z of [-1, 1]) g.ball(0.05, { at: [k * (w / 2 - 0.02), 0.045, z * (d / 2 - 0.02)], c: grad2(BRASS, 0.2, 0.1) }, 8);
  }
  // a plank line, and inside, gold up to the brim: it is seen as the lid opens
  g.box(w + 0.006, 0.014, d + 0.006, { at: [0, h * 0.52, 0], c: shade(wood, 0.34) }, 0.004);
  bead(g, { at: [0, h - 0.07, 0], s: [w / 2 - 0.05, 0.07, d / 2 - 0.05], c: { y: ['#E9A53C', '#FFE58A'] }, glow: 0.8 }, 14, 6);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4, r = 0.06 + (i % 5) * 0.06;
    g.cyl(0.05, 0.05, 0.018, { at: [Math.cos(a) * r * 1.35, h - 0.008 + (i % 3) * 0.008, Math.sin(a) * r * 0.75], rot: [Math.sin(i) * 0.5, 0, Math.cos(i * 2) * 0.5], c: i % 4 ? '#FFD75E' : '#FFF0A6', glow: 0.7 }, 12);
  }
  for (const [x, z, c] of [[-0.24, 0.08, '#F58AB0'], [0.2, -0.06, '#7FC9F2'], [0.05, 0.14, '#9FE0B0']] as const) bead(g, { at: [x, h + 0.012, z], s: 0.05, c: { y: [c, lighten(c, 0.5)] } }, 8, 6);
  return { hard: g };
}
/** The lid, its hinge at the origin and its front toward +z. */
export function chestLid(): Model {
  const g = new Geo(), wood = '#D08A55';
  const { w, d, lid } = CH, arc = (r: number, len: number, c: Parameters<Geo['cyl']>[3]['c'], x = 0): void => {
    const geo = new THREE.CylinderGeometry(1, 1, len, 18, 1, false, 0, Math.PI);
    geo.rotateZ(Math.PI / 2); // half a cylinder lying along x, round side up
    g.add(geo, { at: [x, 0, d / 2], s: [1, lid * r, (d / 2) * r], c });
  };
  arc(1, w, grad2(wood, 0.12, 0.16));
  for (const k of [-1, 1]) arc(1.05, 0.1, grad2(BRASS, 0.1, 0.24), k * 0.29);
  g.box(w + 0.02, 0.04, d + 0.02, { at: [0, 0.01, d / 2], c: grad2(BRASS, 0.2, 0) }, 0.014);
  // the inside shines a little too; the lock is a star
  g.box(w - 0.1, 0.012, d - 0.1, { at: [0, -0.014, d / 2], c: '#B9713F' }, 0.004);
  lbox(g, 0.17, 0.19, 0.05, { at: [0, 0, d + 0.012], c: grad2(BRASS, 0.12, 0.26) }, 0.024);
  g.star(0.055, 0.02, { at: [0, 0.005, d + 0.045], c: '#FFF6D8' });
  return { hard: g };
}

// ───────────────────────────── what comes out of a wrong hole ─────────────────────────────

const SILLY: Record<string, (g: Geo) => void> = {
  maps_sock: g => {
    const c = '#F58AB0';
    g.taper([[0, 0.5, 0], [0, 0.3, 0], [0, 0.16, 0.02], [0.02, 0.09, 0.12], [0.02, 0.08, 0.26]], t => 0.095 + (t > 0.55 ? 0.012 : 0), { c }, 14, 12);
    for (const y of [0.43, 0.33, 0.23]) g.ring(0.098, 0.018, { at: [0, y, 0], s: [1, 1.5, 1], c: lighten(c, 0.65) }, 16, 6);
    g.ring(0.1, 0.03, { at: [0, 0.51, 0], c: '#FFFFFF' }, 16, 7);
    g.ball(0.118, { at: [0.02, 0.088, 0.25], s: [1, 0.94, 1], c: TEAL }, 12);
    g.disc(0.088, { at: [0, 0.525, 0], c: shade(c, 0.5) }, 14);
    // its hole, with a stitched patch
    lbox(g, 0.09, 0.08, 0.02, { at: [0.02, 0.3, 0.095], rot: [0, 0, 0.2], c: '#FFE27A' }, 0.008);
  },
  maps_worm: g => {
    const c = '#F2A08C';
    g.taper([[-0.2, 0.05, 0], [-0.06, 0.06, 0.05], [0.05, 0.1, 0], [0.04, 0.24, 0], [0.02, 0.36, 0.02]], t => 0.055 + t * 0.028, { c: grad2(c, 0.1, 0.12) }, 18, 12);
    for (const k of [0.13, 0.2, 0.27]) g.ring(0.08, 0.012, { at: [0.044, k, 0], c: shade(c, 0.16) }, 14, 5);
    // asleep: two closed eyes and a small round mouth
    for (const x of [-0.02, 0.055]) g.add(new THREE.TorusGeometry(0.02, 0.0065, 5, 8, Math.PI), { at: [x, 0.352, 0.1], rot: [0, 0, Math.PI], c: INK });
    g.ball(0.013, { at: [0.018, 0.306, 0.095], c: '#C75F62' }, 6);
    for (const x of [-0.05, 0.085]) bead(g, { at: [x, 0.325, 0.084], s: [0.017, 0.011, 0.006], c: '#FF8FA8' }, 6, 4);
    // the nightcap and its pompon
    g.taper([[0.02, 0.435, 0], [0.02, 0.51, 0], [-0.05, 0.57, 0], [-0.14, 0.54, 0.02]], t => 0.088 * (1 - t) + 0.02, { c: grad2('#7DB6F2', 0.1, 0.2) }, 12, 12);
    g.ring(0.085, 0.026, { at: [0.02, 0.435, 0], rot: [-0.18, 0, 0], c: '#FFFFFF' }, 16, 7);
    g.ball(0.042, { at: [-0.15, 0.525, 0.02], c: '#FFFFFF' }, 9);
  },
  maps_spoon: g => {
    const c = '#C9D2E8';
    bead(g, { at: [0, 0.46, 0], s: [0.12, 0.16, 0.05], c: grad2(c, 0.12, 0.35) }, 14, 10);
    bead(g, { at: [0, 0.47, 0.03], s: [0.09, 0.125, 0.03], c: grad2(shade(c, 0.22), 0.06, 0.1) }, 12, 8);
    g.taper([[0, 0.32, 0], [0, 0.2, 0], [0, 0.04, 0]], t => 0.018 + t * 0.02, { c: grad2(c, 0.14, 0.2) }, 8, 8);
    g.heart(0.1, 0.03, { at: [0, 0.05, 0.012], c: '#F58AB0' });
  },
  maps_boot: g => {
    const c = '#C98A5C';
    g.cyl(0.13, 0.12, 0.3, { at: [-0.06, 0.32, 0], c: grad2(c, 0.18, 0.08) }, 14);
    g.ring(0.128, 0.028, { at: [-0.06, 0.47, 0], c: lighten(c, 0.28) }, 16, 7);
    g.cyl(0.1, 0.1, 0.012, { at: [-0.06, 0.474, 0], c: shade(c, 0.55) }, 14);
    bead(g, { at: [0.05, 0.13, 0], s: [0.21, 0.12, 0.13], c: grad2(c, 0.16, 0.1) }, 14, 9);
    lbox(g, 0.42, 0.05, 0.26, { at: [0.03, 0.03, 0], c: WOOD_D }, 0.022);
    for (const y of [0.24, 0.32, 0.4]) lbox(g, 0.1, 0.018, 0.018, { at: [0.045 - (y - 0.24) * 0.15, y, 0.1], rot: [0, 0.6, 0.25], c: CREAM }, 0.007);
    // a daisy grew in it
    g.cyl(0.01, 0.01, 0.2, { at: [-0.06, 0.55, 0], c: '#7FD494' }, 6);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; bead(g, { at: [-0.06 + Math.cos(a) * 0.05, 0.66 + Math.sin(a) * 0.05, 0.012], s: [0.03, 0.03, 0.012], c: '#FFFFFF' }, 7, 5); }
    g.ball(0.028, { at: [-0.06, 0.66, 0.02], c: '#FFD75E' }, 8);
  },
  maps_duck: g => {
    const c = '#FFD94F';
    bead(g, { at: [0, 0.15, -0.02], s: [0.17, 0.14, 0.21], c: grad2(c, 0.12, 0.12) }, 14, 10);
    g.cone(0.07, 0.13, { at: [0, 0.23, -0.2], rot: [-0.9, 0, 0], c }, 10);
    for (const k of [-1, 1]) bead(g, { at: [k * 0.155, 0.17, -0.02], rot: [0.2, 0, k * -0.2], s: [0.035, 0.075, 0.12], c: lighten(c, 0.25) }, 9, 7);
    g.ball(0.125, { at: [0, 0.36, 0.09], c: grad2(c, 0.05, 0.16) }, 14);
    bead(g, { at: [0, 0.335, 0.215], s: [0.062, 0.022, 0.055], c: '#FF9A4D' }, 9, 6);
    for (const k of [-1, 1]) { g.ball(0.019, { at: [k * 0.055, 0.385, 0.198], c: INK }, 8); g.ball(0.007, { at: [k * 0.055 + 0.007, 0.392, 0.214], c: '#FFFFFF' }, 5); }
  },
  maps_brush: G => {
    const c = '#7DB6F2', g = new Geo();
    g.taper([[0, 0.02, 0], [0, 0.2, 0], [0.015, 0.36, 0], [0, 0.56, 0]], t => 0.034 - Math.sin(t * Math.PI) * 0.01, { c: grad2(c, 0.1, 0.2) }, 10, 9);
    lbox(g, 0.065, 0.18, 0.045, { at: [0, 0.5, 0.01], c }, 0.018);
    for (let i = 0; i < 4; i++) lbox(g, 0.058, 0.034, 0.075, { at: [0, 0.435 + i * 0.042, 0.06], c: i % 2 ? '#FFFFFF' : '#BDEBD0' }, 0.008);
    // toothpaste foam
    for (const [x, y, z, r] of [[0, 0.6, 0.1, 0.04], [0.035, 0.57, 0.115, 0.03], [-0.03, 0.56, 0.12, 0.028]] as const) g.ball(r, { at: [x, y, z], c: '#FFFFFF' }, 8);
    G.merge(g, { rot: [0, 0.95, 0], s: 1.25 });
  },
  maps_clock: g => {
    const c = '#F0787A';
    g.cyl(0.18, 0.18, 0.11, { at: [0, 0.24, 0], rot: [Math.PI / 2, 0, 0], c: grad2(c, 0.12, 0.1) }, 22);
    g.cyl(0.148, 0.148, 0.02, { at: [0, 0.24, 0.056], rot: [Math.PI / 2, 0, 0], c: '#FFFDF4' }, 22);
    for (const [a, l] of [[0.6, 0.1], [-0.9, 0.075]] as const) lbox(g, 0.018, l, 0.012, { at: [Math.sin(a) * l * 0.45, 0.24 + Math.cos(a) * l * 0.45, 0.072], rot: [0, 0, -a], c: INK }, 0.005);
    for (const k of [-1, 1]) { g.dome(0.075, { at: [k * 0.1, 0.4, 0], rot: [0, 0, k * -0.5], c: grad2(BRASS, 0.1, 0.24) }, 12); g.cyl(0.022, 0.016, 0.1, { at: [k * 0.1, 0.05, 0], rot: [0, 0, k * 0.4], c: BRASS }, 7); }
    g.ball(0.026, { at: [0, 0.475, 0], c: WOOD_D }, 8);
    g.hoop(0.05, 0.012, { at: [0, 0.5, 0], c: BRASS }, 12, 5);
  },
  maps_cookie: g => {
    const c = '#E2A765', C = new Geo(), R = 0.21;
    // round, but for the bite somebody took: three little scallops at the top right
    const sh = new THREE.Shape();
    sh.absarc(0, 0, R, 1.35, 0.25 + TAU, false);
    for (const a of [0.42, 0.8, 1.17]) sh.absarc(Math.cos(a) * R * 0.98, Math.sin(a) * R * 0.98, 0.047, a - 1.75, a - Math.PI - 1.4, true);
    C.extrude(sh, 0.06, { c: grad2(c, 0.08, 0.14) }, 0.02, 12);
    for (const [x, y] of [[-0.1, 0.05], [0, 0.1], [0.05, -0.06], [-0.05, -0.11], [0.13, -0.02], [-0.01, 0]] as const) bead(C, { at: [x, y, 0.046], s: [0.028, 0.025, 0.016], c: '#7A4A35' }, 7, 5);
    g.merge(C, { at: [0, 0.23, 0], rot: [-0.12, 0, 0] });
  },
  maps_glasses: g => {
    const c = '#9B84DC';
    for (const k of [-1, 1]) {
      g.hoop(0.115, 0.026, { at: [k * 0.145, 0.2, 0.06], c: grad2(c, 0.1, 0.2) }, 20, 8);
      g.cyl(0.1, 0.1, 0.012, { at: [k * 0.145, 0.2, 0.06], rot: [Math.PI / 2, 0, 0], c: { y: ['#8FD8E4', '#D8F6FA'] } }, 16);
      g.tube([[k * 0.26, 0.23, 0.05], [k * 0.27, 0.23, -0.12], [k * 0.265, 0.15, -0.22]], 0.017, { c }, 8, 6);
    }
    g.tube([[-0.045, 0.22, 0.065], [0, 0.25, 0.075], [0.045, 0.22, 0.065]], 0.02, { c }, 6, 6);
  },
  maps_teapot: g => {
    const c = '#8FD6C8';
    bead(g, { at: [0, 0.18, 0], s: [0.19, 0.16, 0.18], c: grad2(c, 0.12, 0.14) }, 16, 11);
    g.taper([[0.15, 0.13, 0], [0.24, 0.18, 0], [0.28, 0.28, 0]], t => 0.045 - t * 0.02, { c: grad2(c, 0.1, 0.1) }, 8, 9);
    g.hoop(0.085, 0.02, { at: [-0.2, 0.19, 0], c: lighten(c, 0.25) }, 14, 7);
    g.dome(0.1, { at: [0, 0.31, 0], s: [1, 0.6, 1], c: lighten(c, 0.25) }, 14);
    g.ball(0.032, { at: [0, 0.39, 0], c: '#F58AB0' }, 8);
    for (let i = 0; i < 5; i++) { const a = -0.8 + i * 0.4; bead(g, { at: [Math.sin(a) * 0.176, 0.2, Math.cos(a) * 0.17], rot: [0, a, 0], s: [0.022, 0.022, 0.008], c: i % 2 ? '#FFFFFF' : '#F58AB0' }, 7, 5); }
  },
};

/** Where the lid turns, for whoever opens the chest: behind and on top of the box. */
export const CHEST_HINGE = { y: CH.h, z: -CH.d / 2 };
export const SILLY_IDS = Object.keys(SILLY);

defineModels({
  maps_table: mapsTable, maps_shovel: shovel, maps_flag: startFlag, maps_chest: chestBox, maps_lid: chestLid,
  ...Object.fromEntries(SILLY_IDS.map(id => [id, (): Model => { const g = new Geo(); SILLY[id](g); return { hard: g, thumb: { y: 0.25 } }; }])),
});
