/**
 * Small furniture: wall pieces, toys and little things (32 shapes). Toy look: plump, bevelled, one
 * hero detail per piece. Wall pieces hang with the back on z = 0 and y = 0 at their centre; surface
 * things fit one cell (0.44) and stand on y = 0; floor toys stay inside their footprint.
 * `hard` = wood, frames, paper, ceramic, `soft` = plush, cloth, leaves, bows.
 * Glowing parts (string lights, glow stars) carry the Geo `glow` option so they light up at night.
 */
import * as THREE from 'three';
import { Geo, roundedPoly, starShape, type Paint } from '../../kit/geo';
import { mix } from '../../kit/palette';
import { defineModels, type Model, type Params } from '../types';
import { CREAM, GOLD, INK, LEAF, TAU, WOOD, WOOD_D, WOOD_L, bead, colorP, grad, grad2,  lighten, pbox, shade } from '../props/common';
import { BLUSH, ball, cbox, fdisk, disk, hillShape, ellipseShape, ext, happyFace, heart5, plate, sagSlope, sagY, sleepyFace, star5, wallFrame } from './small_parts';

const V2 = (x: number, y: number): THREE.Vector2 => new THREE.Vector2(x, y);
const PI = Math.PI;

// ───────────────────────────── wall pieces ─────────────────────────────

/** Round wall clock: plump case with two little bells on top, big dots and chubby hands at ten past ten. */
function clock(p: Params): Model {
  const cs = colorP(p, 'c0', '#FF9CC0'), face = colorP(p, 'c1', '#FFF6E4'), hands = colorP(p, 'c2', '#7A5C9E');
  const h = new Geo();
  fdisk(h, 0.2, 0.08, { at: [0, 0, 0.04], c0: shade(cs, 0.22), c1: lighten(cs, 0.08), c: 0 }, 18);
  h.hoop(0.178, 0.02, { at: [0, 0, 0.082], c: lighten(cs, 0.22) }, 12, 4);
  fdisk(h, 0.16, 0.02, { at: [0, 0, 0.078], c0: shade(face, 0.12), c1: face, c: 0 }, 16);
  for (const a of [-0.62, 0.62]) {
    const bx = Math.sin(a) * 0.205, by = Math.cos(a) * 0.205 - 0.005;
    ball(h, 0.05, { at: [bx, by, 0.05], s: [1, 0.9, 0.8], c: grad2(cs, 0.15, 0.2) }, 6, 4);
  }
  for (let i = 0; i < 12; i += 3) {
    const a = (i / 12) * TAU;
    bead(h, { at: [Math.sin(a) * 0.123, Math.cos(a) * 0.123, 0.092], s: 0.017, c: hands }, 5, 3);
  }
  const hand = (deg: number, len: number, w: number, z: number): void => {
    const a = (deg * PI) / 180;
    bead(h, { at: [Math.sin(a) * len * 0.5, Math.cos(a) * len * 0.5, z], rot: [0, 0, -a], s: [w, len * 0.55, 0.012], c: grad(hands, 0.12) }, 5, 4);
  };
  hand(305, 0.085, 0.022, 0.1);
  hand(62, 0.125, 0.017, 0.108);
  ball(h, 0.025, { at: [0, 0, 0.112], s: [1, 1, 0.7], c: lighten(hands, 0.3) }, 6, 4);
  return { hard: h, thumb: { y: 0, zoom: 1.0 } };
}

/** Poster with a smiling star. c0 background, c1 drawing, c2 frame. */
function posterStar(p: Params): Model {
  const bg = colorP(p, 'c0', '#C9B4F4'), st = colorP(p, 'c1', '#FFE27A'), fr = colorP(p, 'c2', '#E6BE8E');
  const h = new Geo();
  const { z } = wallFrame(h, 0.88, 0.68, 0.062, fr, bg, 0.09);
  const S = new Geo();
  star5(S, 0.215, 0.05, { at: [0, 0, 0.025], c: { y: [mix(st, '#FFB27A', 0.25), lighten(st, 0.18)] } }, 0.58);
  happyFace(S, [0, -0.02, 0.054], 0.115);
  h.merge(S, { at: [0.01, 0.0, z], rot: [0, 0, 0.12] });
  for (const [x, y, r, rz] of [[-0.31, 0.15, 0.05, 0.3], [0.32, -0.15, 0.04, -0.2], [-0.27, -0.17, 0.028, 0.1], [0.3, 0.17, 0.03, 0.4]] as const) {
    star5(h, r, 0.024, { at: [x, y, z + 0.012], rot: [0, 0, rz], c: lighten(bg, 0.55) }, 0.55);
  }
  return { hard: h, thumb: { y: 0, zoom: 1.2 } };
}

/** Poster of a little boat on the waves. c0 sky, c1 boat, c2 frame. */
function posterBoat(p: Params): Model {
  const sky = colorP(p, 'c0', '#A8DDF5'), boat = colorP(p, 'c1', '#FF9E8A'), fr = colorP(p, 'c2', '#C9976B');
  const h = new Geo();
  const { z, iw, ih } = wallFrame(h, 0.88, 0.68, 0.062, fr, sky, 0.09, 0.085);
  const sea = mix(sky, '#3FAFC0', 0.8), sea2 = mix(sky, '#2F8FB3', 0.88);
  // sun
  disk(h, 0.06, 0.02, { at: [-0.22, 0.14, z + 0.01], c: grad2('#FFE27A', 0.1, 0.1) }, 0.006, 12);
  // a puffy cloud
  for (const [x, y, r] of [[0.2, 0.17, 0.05], [0.26, 0.15, 0.04], [0.14, 0.15, 0.035]] as const) bead(h, { at: [x, y, z + 0.012], s: [r, r * 0.8, 0.014], c: lighten(sky, 0.7) }, 7, 4);
  // back wave band
  const wave = (y0: number, amp: number, ph: number, top: number): THREE.Shape => {
    const sh = new THREE.Shape();
    const w = iw + 0.04, n = 3;
    const bot = -ih / 2 - 0.02;
    void top;
    sh.moveTo(-w / 2, bot);
    sh.lineTo(-w / 2, y0);
    for (let i = 0; i <= n * 4; i++) { const x = -w / 2 + (w * i) / (n * 4); sh.lineTo(x, y0 + Math.sin((i / 4) * PI * 2 + ph) * amp); }
    sh.lineTo(w / 2, bot);
    sh.closePath();
    return sh;
  };
  ext(h, wave(-0.13, 0.022, 0.4, 0.25), 0.016, { at: [0, 0, z + 0.008], c: { y: [shade(sea, 0.15), lighten(sea, 0.1)] } }, 0.004, 1);
  // the boat: hull, mast, two sails, flag
  const B = new Geo();
  const hull = roundedPoly([V2(-0.14, 0.03), V2(0.14, 0.03), V2(0.085, -0.045), V2(-0.085, -0.045)], 0.025);
  ext(B, hull, 0.04, { at: [0, 0, 0.02], c: { y: [shade(boat, 0.18), lighten(boat, 0.1)] } }, 0.008, 3);
  ext(B, roundedPoly([V2(0.0, 0.2), V2(0.0, 0.05), V2(0.11, 0.05)], 0.012), 0.022, { at: [0, 0, 0.018], c: grad2(PAPER_W, 0.08, 0.05) }, 0.004, 3);
  ext(B, roundedPoly([V2(-0.012, 0.16), V2(-0.012, 0.05), V2(-0.09, 0.05)], 0.012), 0.022, { at: [0, 0, 0.018], c: grad2(lighten(boat, 0.55), 0.08, 0.05) }, 0.004, 3);
  pbox(B, 0.018, 0.2, 0.02, { at: [-0.006, 0.12, 0.018], c: WOOD_D });
  ext(B, roundedPoly([V2(0, 0.0), V2(0, 0.045), V2(0.055, 0.0225)], 0.008), 0.014, { at: [-0.002, 0.2, 0.018], c: '#FFE27A' }, 0.003, 2);
  stripe(B, boat);
  h.merge(B, { at: [0.02, -0.06, z + 0.016], rot: [0, 0, 0.07] });
  ext(h, wave(-0.2, 0.026, 2.2, 0.2), 0.016, { at: [0, 0, z + 0.04], c: { y: [shade(sea2, 0.15), lighten(sea2, 0.1)] } }, 0.004, 1);
  return { hard: h, thumb: { y: 0, zoom: 1.2 } };
}
const PAPER_W = '#FFF6E4';
/** A light band round the hull. */
function stripe(B: Geo, boat: string): void {
  pbox(B, 0.2, 0.014, 0.046, { at: [0, 0.0, 0.02], c: lighten(boat, 0.5) });
}

/** Poster of a rainbow with two clouds. c0 background, c1 clouds, c2 frame. */
function posterRainbow(p: Params): Model {
  const bg = colorP(p, 'c0', '#BFE7F7'), cl = colorP(p, 'c1', '#FDFBFF'), fr = colorP(p, 'c2', '#FF9CC0');
  const h = new Geo();
  const { z } = wallFrame(h, 0.88, 0.68, 0.062, fr, bg, 0.09);
  const bands = ['#FF9E8A', '#FFD27A', '#8FDC9E', '#8CC8F0'];
  bands.forEach((c, i) => {
    const R = 0.255 - i * 0.052;
    h.hoop(R, 0.03, { at: [0, -0.17, z + 0.018 + i * 0.002], c: { y: [shade(c, 0.12), lighten(c, 0.1)] } }, 10, 4, PI);
  });
  const cloud = (cx: number, cy: number, k: number): void => {
    const c: Paint = { y: [shade(cl, 0.1), lighten(cl, 0.05)] };
    for (const [dx, dy, r] of [[0, 0, 0.07], [-0.07, -0.015, 0.055], [0.075, -0.012, 0.058], [0.0, 0.045, 0.05]] as const) {
      bead(h, { at: [cx + dx * k, cy + dy * k, z + 0.04], s: [r * k, r * k * 0.82, 0.03], c }, 7, 4);
    }
  };
  cloud(-0.26, -0.17, 1);
  cloud(0.27, -0.15, 0.9);
  for (const [x, y, r] of [[-0.3, 0.17, 0.016], [0.27, 0.19, 0.012]] as const) {
    star5(h, r * 2, 0.02, { at: [x, y, z + 0.01], c: lighten(bg, 0.6) });
  }
  return { hard: h, thumb: { y: 0, zoom: 1.2 } };
}

/** Small picture of green hills under a sky with a sun. c0 frame, c1 sky, c2 hill. */
function frameHills(p: Params): Model {
  const fr = colorP(p, 'c0', '#C9976B'), sky = colorP(p, 'c1', '#A8DDF5'), hill = colorP(p, 'c2', '#7FD494');
  const h = new Geo();
  const { z } = wallFrame(h, 0.42, 0.42, 0.058, fr, sky, 0.07);
  disk(h, 0.045, 0.02, { at: [0.08, 0.07, z + 0.01], c: grad2('#FFE27A', 0.08, 0.1) }, 0.005, 10);
  bead(h, { at: [-0.07, 0.1, z + 0.012], s: [0.05, 0.028, 0.012], c: lighten(sky, 0.7) }, 7, 4);
  bead(h, { at: [-0.035, 0.085, z + 0.012], s: [0.032, 0.024, 0.012], c: lighten(sky, 0.7) }, 6, 4);
  const h1 = mix(hill, '#4FAE7B', 0.4);
  ext(h, hillShape(0.16, 0.17), 0.012, { at: [-0.04, -0.2, z + 0.018], c: { y: [shade(h1, 0.12), lighten(h1, 0.06)] } }, 0.003, 3);
  ext(h, hillShape(0.14, 0.13), 0.012, { at: [0.06, -0.2, z + 0.03], c: { y: [shade(hill, 0.14), lighten(hill, 0.2)] } }, 0.003, 3);
  // a little round tree on the front hill
  pbox(h, 0.012, 0.04, 0.012, { at: [0.06, -0.08, z + 0.038], c: WOOD_D });
  ball(h, 0.03, { at: [0.06, -0.05, z + 0.04], s: [1, 1, 0.6], c: lighten(hill, 0.1) }, 7, 5);
  return { hard: h, thumb: { y: 0, zoom: 1.0 } };
}

/** Wall shelf with a plant and two books. c0 wood, c1 pot and first book, c2 second book. */
function shelfWall(p: Params): Model {
  const wood = colorP(p, 'c0', '#E6A877'), a = colorP(p, 'c1', '#FF9CC0'), b = colorP(p, 'c2', '#A8DDF5');
  const h = new Geo(), s = new Geo();
  cbox(h, 0.9, 0.07, 0.2, { at: [0, -0.075, 0.1], c: grad2(wood, 0.16, 0.12) }, 0.03);
  for (const x of [-0.31, 0.31]) {
    cbox(h, 0.075, 0.1, 0.15, { at: [x, -0.15, 0.075], c: grad(wood, 0.22) }, 0.03);
    bead(h, { at: [x, -0.185, 0.145], s: [0.04, 0.045, 0.04], c: lighten(wood, 0.1) }, 6, 4);
  }
  // plant: round pot, bushy leaves, one flower
  h.lathe([[0, 0.0], [0.045, 0.0], [0.06, 0.05], [0.07, 0.07], [0.055, 0.075], [0, 0.07]], { at: [-0.27, -0.04, 0.1], c: { y: [shade(a, 0.22), lighten(a, 0.1)] } }, 9);
  for (const [dx, dy, dz, r] of [[0, 0.1, 0, 0.055], [-0.05, 0.09, 0.01, 0.04], [0.05, 0.092, -0.005, 0.042], [0.01, 0.14, 0.01, 0.038]] as const) {
    ball(s, r, { at: [-0.27 + dx, -0.04 + dy, 0.1 + dz], s: [1, 0.9, 1], c: { y: [shade(LEAF, 0.22), lighten(LEAF, 0.1)] } }, 7, 5);
  }
  bead(s, { at: [-0.25, 0.145, 0.14], s: [0.022, 0.022, 0.014], c: '#FFE27A' }, 6, 4);
  // books: one upright, one leaning on it
  cbox(h, 0.075, 0.2, 0.15, { at: [0.0, 0.06, 0.1], rot: [0, 0.06, 0], c: grad2(a, 0.14, 0.1) }, 0.025);
  pbox(h, 0.078, 0.022, 0.152, { at: [0.0, 0.1, 0.1], rot: [0, 0.06, 0], c: lighten(a, 0.5) });
  cbox(h, 0.07, 0.17, 0.14, { at: [0.1, 0.045, 0.1], rot: [0, 0, -0.22], c: grad2(b, 0.14, 0.1) }, 0.025);
  heart5(h, 0.04, 0.012, { at: [0.098, 0.05, 0.177], rot: [0, 0, -0.22], c: lighten(b, 0.55) });
  // a chubby little book lying on the plank, right side
  cbox(h, 0.18, 0.05, 0.14, { at: [0.3, -0.025, 0.1], rot: [0, -0.12, 0], c: grad2(mix(a, b, 0.5), 0.14, 0.1) }, 0.02);
  pbox(h, 0.16, 0.034, 0.012, { at: [0.3, -0.025, 0.173], rot: [0, -0.12, 0], c: PAPER_W });
  return { hard: h, soft: s, thumb: { y: 0, zoom: 1.3 } };
}

// ───────────────────────────── garlands ─────────────────────────────

const L = 0.91, PIN_Y = 0.13, SAG = 0.14;

function pin(g: Geo, x: number, c: THREE.Color | string): void {
  g.cyl(0.032, 0.036, 0.02, { at: [x, PIN_Y, 0.01], rot: [PI / 2, 0, 0], c: lighten(c, 0.1) }, 7);
  ball(g, 0.026, { at: [x, PIN_Y, 0.034], c: { y: [shade(c, 0.1), lighten(c, 0.3)] } }, 6, 4);
}

function sagPath(n: number, z: number, y0 = PIN_Y): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (let i = 0; i <= n; i++) { const x = -L + (2 * L * i) / n; out.push([x, sagY(x, L, y0, SAG), z]); }
  return out;
}

/** One papel-picado flag with cut-outs, origin at the top centre. */
function flagShape(w: number, hgt: number, kind: number): THREE.Shape {
  const sh = new THREE.Shape();
  const x = w / 2, y = -hgt * 0.78;
  sh.moveTo(-x, 0); sh.lineTo(x, 0); sh.lineTo(x, y);
  sh.quadraticCurveTo(x * 0.66, -hgt * 1.12, x * 0.33, y);
  sh.quadraticCurveTo(0, -hgt * 1.12, -x * 0.33, y);
  sh.quadraticCurveTo(-x * 0.66, -hgt * 1.12, -x, y);
  sh.closePath();
  const hole = (cx: number, cy: number, r: number, n: number, rot = 0): void => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i < n; i++) { const a = rot + (i / n) * TAU; pts.push(V2(cx + Math.cos(a) * r, cy + Math.sin(a) * r)); }
    sh.holes.push(new THREE.Path(pts));
  };
  if (kind % 3 === 0) hole(0, -hgt * 0.4, w * 0.2, 4, PI / 2);
  else if (kind % 3 === 1) { hole(0, -hgt * 0.4, w * 0.17, 6); }
  else { hole(-w * 0.17, -hgt * 0.38, w * 0.08, 5); hole(w * 0.17, -hgt * 0.38, w * 0.08, 5); hole(0, -hgt * 0.62, w * 0.08, 5); }
  return sh;
}

/** Papel picado bunting hung in a gentle curve between two pins. c0 string, c1 and c2 flags. */
function flags(p: Params): Model {
  const rope = colorP(p, 'c0', '#E9C98F'), c1 = colorP(p, 'c1', '#FF9CC0'), c2 = colorP(p, 'c2', '#7FD3E0');
  const h = new Geo(), s = new Geo();
  h.tube(sagPath(10, 0.05), 0.012, { c: rope }, 14, 4);
  pin(h, -L, rope); pin(h, L, rope);
  const n = 8;
  for (let i = 0; i < n; i++) {
    const x = -L * 0.86 + (2 * L * 0.86 * i) / (n - 1);
    const y = sagY(x, L, PIN_Y, SAG);
    const c = i % 2 === 0 ? c1 : c2;
    const tilt = Math.atan(sagSlope(x, L, SAG));
    const f = new Geo();
    ext(f, flagShape(0.15, 0.2, i), 0.014, { at: [0, 0, 0], c: { y: [shade(c, 0.12), lighten(c, 0.14)] } }, 0, 2);
    s.merge(f, { at: [x, y - 0.005, 0.058 + (i % 2) * 0.012], rot: [0.04 * (i % 2 ? 1 : -1), 0, tilt * 0.8 + (i % 2 ? 0.05 : -0.05)] });
    // a small band over the string
    
  }
  return { hard: h, soft: s, thumb: { y: -0.02, zoom: 0.8 } };
}

/** String of glowing bulbs hung in a gentle curve. c0 cable, c1 and c2 bulbs. */
function lights(p: Params): Model {
  const cab = colorP(p, 'c0', '#8A5E45'), c1 = colorP(p, 'c1', '#FFE27A'), c2 = colorP(p, 'c2', '#FF9CC0');
  const h = new Geo(), s = new Geo();
  h.tube(sagPath(10, 0.05, PIN_Y + 0.02), 0.011, { c: cab }, 14, 4);
  pin(h, -L, cab); pin(h, L, cab);
  const n = 9;
  for (let i = 0; i < n; i++) {
    const x = -L * 0.88 + (2 * L * 0.88 * i) / (n - 1);
    const y = sagY(x, L, PIN_Y + 0.02, SAG);
    const c = i % 3 === 0 ? c1 : i % 3 === 1 ? c2 : mix(c1, c2, 0.5);
    h.cyl(0.016, 0.02, 0.04, { at: [x, y - 0.02, 0.05], c: WOOD_D }, 5);
    bead(s, { at: [x, y - 0.075, 0.05], s: [0.04, 0.05, 0.04], c: { y: [mix(c, '#FFD08A', 0.2), lighten(c, 0.35)] }, glow: 1.0 }, 7, 5);
  }
  return { hard: h, soft: s, thumb: { y: -0.02, zoom: 0.8 } };
}

// ───────────────────────────── more wall pieces ─────────────────────────────

/** Oval mirror with a bubble-bead frame and two shiny streaks. c0 frame, c1 glass. */
function mirror(p: Params): Model {
  const fr = colorP(p, 'c0', '#FF9CC0'), gl = colorP(p, 'c1', '#D8F0FA');
  const h = new Geo();
  ext(h, ellipseShape(0.2, 0.355), 0.06, { at: [0, 0, 0.03], c: { y: [shade(fr, 0.2), lighten(fr, 0.08)] } }, 0.01, 10);
  ext(h, ellipseShape(0.158, 0.31), 0.025, { at: [0, 0, 0.056], c: { y: [mix(gl, '#C9B4F4', 0.35), lighten(gl, 0.4)] } }, 0.006, 10);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.2;
    bead(h, { at: [Math.cos(a) * 0.182, Math.sin(a) * 0.337, 0.07], s: [0.04, 0.04, 0.03], c: { y: [shade(fr, 0.1), lighten(fr, 0.32)] } }, 6, 4);
  }
  bead(h, { at: [-0.06, 0.08, 0.072], rot: [0, 0, -0.35], s: [0.013, 0.1, 0.006], c: '#FFFFFF' }, 5, 4);
  bead(h, { at: [-0.015, 0.14, 0.072], rot: [0, 0, -0.35], s: [0.01, 0.03, 0.006], c: '#FFFFFF' }, 5, 4);
  return { hard: h, thumb: { y: 0, zoom: 1.2 } };
}

/** Glowing stars scattered on the wall. c0 and c1 star colours. */
function wallStars(p: Params): Model {
  const c0 = colorP(p, 'c0', '#FFE27A'), c1 = colorP(p, 'c1', '#C9B4F4');
  const s = new Geo();
  const list: [number, number, number, number, number][] = [
    [-0.25, 0.05, 0.19, 0.2, 0], [0.13, 0.1, 0.15, -0.25, 1], [0.36, -0.12, 0.1, 0.3, 0], [-0.02, -0.2, 0.11, -0.1, 1],
    [-0.38, -0.2, 0.07, 0.4, 1], [0.3, 0.26, 0.06, -0.3, 0], [-0.1, 0.27, 0.05, 0.2, 0],
  ];
  for (const [x, y, r, rz, k] of list) {
    const c = k ? c1 : c0;
    star5(s, r, Math.max(0.035, r * 0.28), { at: [x, y, 0.025], rot: [0, 0, rz], c: { y: [mix(c, '#FFB27A', 0.15), lighten(c, 0.3)] }, glow: 0.9 }, 0.56);
  }
  for (const [x, y, r] of [[0.22, -0.05, 0.016], [-0.18, -0.12, 0.013], [0.1, 0.27, 0.012], [-0.34, 0.2, 0.014]] as const) {
    ball(s, r, { at: [x, y, 0.025], c: lighten(c0, 0.5), glow: 1.4 }, 6, 4);
  }
  return { hard: s, thumb: { y: 0, zoom: 1.2 } };
}

/** Diamond kite with a cross of sticks and a tail of bows. c0 kite, c1 cross, c2 tail. */
function kite(p: Params): Model {
  const kc = colorP(p, 'c0', '#FF9E8A'), cross = colorP(p, 'c1', '#FFF6E4'), tail = colorP(p, 'c2', '#7FD3E0');
  const h = new Geo(), s = new Geo();
  const K = new Geo();
  const body = roundedPoly([V2(0, 0.27), V2(0.21, 0.06), V2(0, -0.26), V2(-0.21, 0.06)], 0.045);
  ext(K, body, 0.034, { at: [0, 0, 0.0], c: { y: [shade(kc, 0.2), lighten(kc, 0.12)] } }, 0.01, 3);
  // two lighter panels give the diamond its quilted look
  ext(K, roundedPoly([V2(0.012, 0.23), V2(0.18, 0.055), V2(0.012, 0.055)], 0.025), 0.01, { at: [0, 0, 0.02], c: lighten(kc, 0.3) }, 0.003, 2);
  ext(K, roundedPoly([V2(-0.012, -0.015), V2(-0.18, 0.045), V2(-0.012, -0.22)], 0.025), 0.01, { at: [0, 0, 0.02], c: lighten(kc, 0.3) }, 0.003, 2);
  pbox(K, 0.026, 0.5, 0.012, { at: [0, 0.0, 0.024], c: cross });
  pbox(K, 0.4, 0.026, 0.012, { at: [0, 0.055, 0.024], c: cross });
  ball(K, 0.03, { at: [0, 0.055, 0.03], s: [1, 1, 0.7], c: lighten(cross, 0.1) }, 7, 5);
  h.merge(K, { at: [-0.16, 0.12, 0.04], rot: [0, 0, 0.22] });
  // tail: a curly string with three plump bows
  const path: [number, number, number][] = [[-0.1, -0.135, 0.045], [-0.15, -0.21, 0.05], [-0.05, -0.265, 0.05], [0.1, -0.29, 0.05], [0.26, -0.27, 0.05], [0.34, -0.2, 0.05]];
  h.tube(path, 0.011, { c: tail }, 16, 4);
  const bows: [number, number, number][] = [[-0.07, -0.263, 0.1], [0.12, -0.289, -0.1], [0.28, -0.265, 0.3]];
  bows.forEach(([x, y, r], i) => {
    const c = i % 2 ? lighten(tail, 0.35) : tail;
    for (const k of [-1, 1]) ball(s, 0.045, { at: [x + k * 0.04, y, 0.06], rot: [0, 0, r + k * 0.35], s: [1, 0.62, 0.45], c: { y: [shade(c, 0.12), lighten(c, 0.15)] } }, 6, 4);
    ball(s, 0.02, { at: [x, y, 0.065], c: lighten(c, 0.2) }, 5, 3);
  });
  return { hard: h, soft: s, thumb: { y: -0.05, zoom: 1.0 } };
}

/** Baby mobile hanging from a wall hook: a bar with two clouds and a star. c0 clouds, c1 stars. */
function mobile(p: Params): Model {
  const cl = colorP(p, 'c0', '#FDFBFF'), st = colorP(p, 'c1', '#FFE27A');
  const h = new Geo(), s = new Geo();
  const rod = WOOD_L;
  // hook plate and arm
  disk(h, 0.04, 0.02, { at: [0, 0.3, 0.01], c: lighten(rod, 0.1) }, 0.005, 10);
  h.tube([[0, 0.3, 0.02], [0, 0.31, 0.07], [0, 0.27, 0.1]], 0.012, { c: rod }, 6, 4);
  ball(h, 0.02, { at: [0, 0.25, 0.1], c: lighten(rod, 0.2) }, 6, 4);
  // the bar
  h.cyl(0.012, 0.012, 0.34, { at: [0, 0.2, 0.1], rot: [0, 0, PI / 2 + 0.05], c: rod }, 6);
  ball(h, 0.022, { at: [-0.172, 0.209, 0.1], c: lighten(rod, 0.2) }, 6, 4);
  ball(h, 0.022, { at: [0.172, 0.191, 0.1], c: lighten(rod, 0.2) }, 6, 4);
  const string = (x: number, y0: number, y1: number): void => { pbox(h, 0.008, y0 - y1, 0.008, { at: [x, (y0 + y1) / 2, 0.1], c: lighten(rod, 0.3) }); };
  const cloud = (x: number, y: number, k: number): void => {
    const c: Paint = { y: [shade(cl, 0.12), lighten(cl, 0.02)] };
    for (const [dx, dy, r] of [[0, 0, 0.06], [-0.06, -0.012, 0.045], [0.062, -0.01, 0.048]] as const) bead(s, { at: [x + dx * k, y + dy * k, 0.1], s: [r * k, r * k * 0.82, r * k * 0.7], c }, 7, 4);
    for (const sx of [-1, 1]) bead(s, { at: [x + sx * 0.02 * k, y - 0.005, 0.105 + 0.045 * k], s: [0.008, 0.01, 0.006], c: INK }, 4, 3);
    bead(s, { at: [x, y - 0.025 * k, 0.105 + 0.045 * k], s: [0.011, 0.008, 0.005], c: BLUSH }, 4, 3);
  };
  string(-0.13, 0.2, 0.0); cloud(-0.115, -0.04, 0.95);
  string(0.13, 0.19, -0.1);
  const S = new Geo();
  star5(S, 0.085, 0.05, { c: { y: [mix(st, '#FFB27A', 0.2), lighten(st, 0.25)] } }, 0.56);
  s.merge(S, { at: [0.135, -0.14, 0.1], rot: [0, 0, 0.18] });
  string(0.0, 0.2, -0.17); cloud(0.0, -0.24, 0.8);
  void WOOD;
  return { hard: h, soft: s, thumb: { y: 0, zoom: 1.2 } };
}

/** Party wreath: leafy ring, baubles and a big bow. c0 wreath, c1 bow, c2 baubles. */
function wreath(p: Params): Model {
  const wr = colorP(p, 'c0', '#7FD494'), bow = colorP(p, 'c1', '#E86A9E'), bb = colorP(p, 'c2', '#FFE27A');
  const h = new Geo(), s = new Geo();
  const R = 0.148, cy = 0.035;
  s.hoop(R, 0.05, { at: [0, cy, 0.07], c: { y: [shade(wr, 0.28), lighten(wr, 0.0)] } }, 12, 5);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU, r = 0.055 + (i % 3) * 0.008;
    ball(s, r, { at: [Math.cos(a) * R, cy + Math.sin(a) * R, 0.07 + (i % 2) * 0.012], s: [1, 1, 0.85], c: { y: [shade(wr, 0.26 - (i % 3) * 0.04), lighten(wr, 0.12 + (i % 2) * 0.08)] } }, 6, 4);
  }
  [0.5, 1.5, 2.7, 3.7, 5.2].forEach((a, i) => {
    const c = i % 2 ? lighten(bb, 0.1) : mix(bb, bow, 0.4);
    ball(h, 0.03, { at: [Math.cos(a) * R, cy + Math.sin(a) * R, 0.118], c: { y: [shade(c, 0.12), lighten(c, 0.35)] } }, 6, 4);

  });
  // big bow at the bottom with two hanging tails
  const by = cy - R - 0.005;
  for (const k of [-1, 1]) {
    ball(s, 0.058, { at: [k * 0.055, by + 0.012, 0.125], rot: [0, 0, k * 0.5], s: [1, 0.62, 0.5], c: { y: [shade(bow, 0.15), lighten(bow, 0.15)] } }, 6, 4);
    ball(s, 0.04, { at: [k * 0.045, by - 0.065, 0.12], rot: [0, 0, k * 0.28], s: [0.5, 1.2, 0.3], c: { y: [shade(bow, 0.2), bow] } }, 6, 4);
  }
  ball(s, 0.03, { at: [0, by + 0.008, 0.135], c: lighten(bow, 0.2) }, 6, 4);
  return { hard: h, soft: s, thumb: { y: 0, zoom: 1.2 } };
}

// ───────────────────────────── plush and little things (stand on tables) ─────────────────────────────

const fur = (c: THREE.Color | string): Paint => ({ y: [shade(c, 0.2), lighten(c, 0.12)] });

/** Sitting teddy bear with a bow and a heart-patched tummy. c0 fur, c1 belly, c2 bow. */
function teddy(p: Params): Model {
  const f = colorP(p, 'c0', '#E6A877'), belly = colorP(p, 'c1', '#FFE9B8'), bow = colorP(p, 'c2', '#E86A9E');
  const s = new Geo();
  // legs, body, arms
  for (const x of [-1, 1]) bead(s, { at: [x * 0.095, 0.05, 0.1], rot: [0.25, 0, x * 0.2], s: [0.062, 0.058, 0.085], c: fur(f) }, 7, 5);
  bead(s, { at: [0, 0.14, 0], s: [0.14, 0.135, 0.12], c: fur(f) }, 9, 6);
  bead(s, { at: [0, 0.125, 0.085], s: [0.092, 0.095, 0.05], c: { y: [shade(belly, 0.12), lighten(belly, 0.08)] } }, 7, 5);
  for (const x of [-1, 1]) bead(s, { at: [x * 0.15, 0.17, 0.045], rot: [0.2, 0, x * 0.55], s: [0.042, 0.075, 0.045], c: fur(f) }, 7, 4);
  // head
  const hd = new Geo();
  bead(hd, { at: [0, 0, 0], s: [0.125, 0.11, 0.108], c: fur(f) }, 9, 6);
  for (const x of [-1, 1]) {
    bead(hd, { at: [x * 0.09, 0.098, -0.005], s: [0.052, 0.052, 0.03], c: fur(f) }, 6, 4);
    bead(hd, { at: [x * 0.09, 0.098, 0.016], s: [0.03, 0.03, 0.02], c: lighten(belly, 0.1) }, 5, 3);
    bead(hd, { at: [x * 0.05, 0.02, 0.098], s: [0.014, 0.019, 0.012], c: INK }, 4, 3);
    bead(hd, { at: [x * 0.088, -0.03, 0.088], s: [0.022, 0.013, 0.008], c: BLUSH }, 4, 3);
  }
  bead(hd, { at: [0, -0.03, 0.09], s: [0.06, 0.045, 0.045], c: { y: [shade(belly, 0.1), lighten(belly, 0.1)] } }, 7, 4);
  bead(hd, { at: [0, -0.012, 0.132], s: [0.022, 0.016, 0.014], c: INK }, 5, 3);
  s.merge(hd, { at: [0.005, 0.29, 0.02], rot: [0, 0, 0.1] });
  // bow at the neck
  for (const x of [-1, 1]) bead(s, { at: [x * 0.05, 0.214, 0.115], rot: [0, 0, x * 0.35], s: [0.05, 0.03, 0.025], c: grad2(bow, 0.15, 0.12) }, 6, 4);
  bead(s, { at: [0, 0.214, 0.122], s: [0.02, 0.02, 0.02], c: lighten(bow, 0.2) }, 5, 3);
  return { soft: s, thumb: { y: 0.2, zoom: 0.9 } };
}

/** Soft star plush with a sleepy face and rosy cheeks. c0 star, c1 cheeks. */
function plushStar(p: Params): Model {
  const sc = colorP(p, 'c0', '#FFE27A'), ck = colorP(p, 'c1', '#FF9CC0');
  const s = new Geo();
  const S = new Geo();
  ext(S, starShape(0.195, 5, 0.5, 0.2), 0.11, { c: { y: [shade(mix(sc, '#FFB27A', 0.2), 0.14), lighten(sc, 0.18)] } }, 0.04, 3);
  bead(S, { at: [0, -0.01, 0.05], s: [0.1, 0.1, 0.04], c: { y: [sc, lighten(sc, 0.2)] } }, 9, 6);
  sleepyFace(S, [0, -0.02, 0.09], 0.1);
  for (const x of [-1, 1]) bead(S, { at: [x * 0.075, -0.045, 0.085], s: [0.026, 0.016, 0.012], c: ck }, 5, 3);
  s.merge(S, { at: [0, 0.2, 0], rot: [-0.1, 0, 0.08] });
  return { soft: s, thumb: { y: 0.18, zoom: 0.9 } };
}

/** Globe on a round base, tilted in a ring. c0 sea, c1 land, c2 base. */
function globe(p: Params): Model {
  const sea = colorP(p, 'c0', '#6FD3D8'), land = colorP(p, 'c1', '#B6ECC4'), base = colorP(p, 'c2', '#9B84DC');
  const h = new Geo();
  h.lathe([[0, 0], [0.16, 0], [0.17, 0.03], [0.1, 0.07], [0.04, 0.1], [0, 0.1]], { c: { y: [shade(base, 0.24), lighten(base, 0.1)] } }, 10);
  const G = new Geo();
  const R = 0.128;
  ball(G, R, { c: { y: [shade(sea, 0.2), lighten(sea, 0.12)] } }, 10, 7);
  const spots: [number, number, number, number][] = [[0.1, 0.35, 0.05, 1.0], [-0.55, -0.05, 0.04, 0.9], [0.8, -0.25, 0.034, 0.8], [2.2, 0.4, 0.045, 0.9], [-1.7, -0.3, 0.036, 0.7]];
  for (const [az, el, r, k] of spots) {
    const x = Math.sin(az) * Math.cos(el), y = Math.sin(el), z = Math.cos(az) * Math.cos(el);
    bead(G, { at: [x * R * 0.99, y * R * 0.99, z * R * 0.99], q: upToQ([x, y, z]), s: [r, r * 0.3 * k, r * (0.8 + k * 0.2)], c: { y: [shade(land, 0.12), lighten(land, 0.12)] } }, 8, 4);
  }
  ball(G, 0.014, { at: [0, R + 0.005, 0], c: lighten(base, 0.3) }, 6, 4);
  h.merge(G, { at: [0, 0.255, 0], rot: [0.12, -0.5, 0.38] });
  // half ring from the base up and over the globe
  h.hoop(0.155, 0.012, { at: [0, 0.255, 0], rot: [0, 0, PI / 2], c: lighten(base, 0.25) }, 9, 4, PI);
  h.cyl(0.02, 0.025, 0.07, { at: [0, 0.1, 0], c: lighten(base, 0.12) }, 7);
  return { hard: h, thumb: { y: 0.22, zoom: 0.9 } };
}
function upToQ(d: [number, number, number]): THREE.Quaternion {
  return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(d[0], d[1], d[2]).normalize());
}

/** Three stacked books, slightly crooked, with page edges and a ribbon. c0 c1 c2 covers. */
function books(p: Params): Model {
  const cs = [colorP(p, 'c0', '#FF9CC0'), colorP(p, 'c1', '#A8DDF5'), colorP(p, 'c2', '#FFE27A')];
  const h = new Geo();
  const specs: [number, number, number, number, number][] = [[0.38, 0.07, 0.27, 0.0, 0.05], [0.33, 0.065, 0.25, 0.04, -0.14], [0.28, 0.06, 0.23, -0.04, 0.2]];
  let y = 0;
  specs.forEach(([w, t, d, x, yaw], i) => {
    const c = cs[i];
    const B = new Geo();
    cbox(B, w, t, d, { at: [0, t / 2, 0], c: grad2(c, 0.18, 0.12) }, t * 0.3);
    pbox(B, w - 0.045, t - 0.03, 0.02, { at: [0.012, t / 2, d / 2 - 0.004], c: PAPER_W });
    pbox(B, w - 0.045, t - 0.03, 0.02, { at: [0.012, t / 2, -d / 2 + 0.004], c: PAPER_W });
    pbox(B, 0.02, 0.012, d * 0.5, { at: [w * 0.14, t + 0.004, 0], c: lighten(c, 0.55) });
    if (i === 0) heart5(B, 0.07, 0.014, { at: [-0.04, t + 0.002, 0.0], rot: [-PI / 2, 0, 0.3], c: lighten(c, 0.55) });
    if (i === 1) { bead(B, { at: [-0.03, t + 0.003, 0.0], s: [0.04, 0.008, 0.04], c: lighten(c, 0.55) }, 7, 3); }
    if (i === 2) star5(B, 0.045, 0.014, { at: [-0.02, t + 0.002, 0.0], rot: [-PI / 2, 0, 0.2], c: lighten(c, 0.55) });
    h.merge(B, { at: [x, y, 0], rot: [0, yaw, 0] });
    y += t - 0.004;
  });
  // ribbon bookmark hanging out of the top book
  h.tube([[0.1, y - 0.01, 0.1], [0.12, y - 0.05, 0.17], [0.11, y - 0.12, 0.2]], 0.008, { c: '#E86A9E' }, 6, 4);
  return { hard: h, thumb: { y: 0.1, zoom: 0.8 } };
}

/** Tea set: a plump pot with dots and a heart lid knob, two cups on saucers. c0 pot, c1 cups. */
function teaSet(p: Params): Model {
  const pot = colorP(p, 'c0', '#FF9CC0'), cup = colorP(p, 'c1', '#A8DDF5');
  const h = new Geo();
  const T = new Geo();
  T.lathe([[0, 0.0], [0.06, 0.0], [0.092, 0.03], [0.1, 0.07], [0.085, 0.115], [0.055, 0.14], [0, 0.14]], { c: { y: [shade(pot, 0.22), lighten(pot, 0.12)] } }, 10);
  T.cyl(0.05, 0.062, 0.025, { at: [0, 0.15, 0], c: lighten(pot, 0.18) }, 10);
  ball(T, 0.028, { at: [0, 0.18, 0], c: lighten(pot, 0.35) }, 7, 5);
  T.tube([[0.085, 0.1, 0], [0.145, 0.115, 0], [0.14, 0.075, 0], [0.1, 0.04, 0]], 0.019, { c: grad(pot, 0.1) }, 8, 5);
  T.tube([[-0.085, 0.05, 0], [-0.12, 0.09, 0], [-0.15, 0.125, 0]], 0.02, { c: grad(pot, 0.1) }, 6, 5);
  for (const [a, y] of [[0.5, 0.09], [1.4, 0.06], [2.3, 0.1], [-0.4, 0.045], [-1.1, 0.09]] as const) {
    bead(T, { at: [Math.sin(a) * 0.098, y, Math.cos(a) * 0.098], s: 0.014, c: lighten(pot, 0.6) }, 5, 3);
  }
  h.merge(T, { at: [-0.07, 0.015, -0.07], rot: [0, 0.35, 0] });
  const cupAt = (x: number, z: number, yaw: number): void => {
    h.cyl(0.075, 0.07, 0.014, { at: [x, 0.007, z], c: lighten(cup, 0.5) }, 10);
    const C = new Geo();
    C.lathe([[0, 0.0], [0.04, 0.0], [0.058, 0.025], [0.062, 0.05], [0.056, 0.058], [0.05, 0.05], [0, 0.05]], { c: { y: [shade(cup, 0.2), lighten(cup, 0.12)] } }, 10);
    C.hoop(0.026, 0.011, { at: [0.068, 0.03, 0], c: grad(cup, 0.1) }, 6, 3, PI * 1.3);
    h.merge(C, { at: [x, 0.013, z], rot: [0, yaw, 0] });
  };
  cupAt(0.12, 0.07, -0.4);
  cupAt(0.0, 0.13, 0.3);
  return { hard: h, thumb: { y: 0.1, zoom: 0.8 } };
}

/** Little radio with a round speaker, big knobs and an antenna. c0 case, c1 speaker, c2 knobs. */
function radio(p: Params): Model {
  const cs = colorP(p, 'c0', '#FF9E8A'), sp = colorP(p, 'c1', '#FFF6E4'), kn = colorP(p, 'c2', '#7DB6F2');
  const h = new Geo();
  cbox(h, 0.38, 0.19, 0.17, { at: [0, 0.105, 0], c: grad2(cs, 0.2, 0.1) }, 0.05);
  for (const x of [-0.14, 0.14]) ball(h, 0.025, { at: [x, 0.012, 0.05], c: shade(cs, 0.3) }, 6, 4);
  // speaker
  h.cyl(0.07, 0.07, 0.02, { at: [-0.085, 0.105, 0.086], rot: [PI / 2, 0, 0], c: lighten(sp, 0) }, 14);
  h.hoop(0.05, 0.007, { at: [-0.085, 0.105, 0.098], c: shade(sp, 0.35) }, 12, 4);
  h.hoop(0.028, 0.007, { at: [-0.085, 0.105, 0.098], c: shade(sp, 0.35) }, 10, 4);
  ball(h, 0.01, { at: [-0.085, 0.105, 0.1], c: shade(sp, 0.4) }, 6, 4);
  // dial window and two knobs
  cbox(h, 0.1, 0.045, 0.02, { at: [0.095, 0.145, 0.086], c: lighten(sp, 0) }, 0.015);
  pbox(h, 0.012, 0.03, 0.022, { at: [0.115, 0.145, 0.092], c: '#E86A9E' });
  for (const [x, y] of [[0.065, 0.08], [0.125, 0.08]] as const) {
    h.cyl(0.027, 0.03, 0.03, { at: [x, y, 0.094], rot: [PI / 2, 0, 0], c: grad2(kn, 0.15, 0.2) }, 10);
    pbox(h, 0.008, 0.02, 0.012, { at: [x, y + 0.004, 0.112], rot: [0, 0, 0.5], c: lighten(kn, 0.6) });
  }
  // antenna
  h.cyl(0.006, 0.008, 0.16, { at: [0.12, 0.26, -0.03], rot: [0, 0, -0.35], c: lighten(cs, 0.4) }, 5);
  ball(h, 0.016, { at: [0.15, 0.335, -0.03], c: lighten(kn, 0.3) }, 6, 4);
  return { hard: h, thumb: { y: 0.15, zoom: 0.8 } };
}

/** Round fishbowl: open top, a fat fish against the glass, pebbles on the table. c0 water, c1 fish, c2 pebbles. */
function fishbowl(p: Params): Model {
  const w = colorP(p, 'c0', '#A8DDF5'), fc = colorP(p, 'c1', '#FF9E8A'), pb = colorP(p, 'c2', '#FFE9B8');
  const h = new Geo(), s = new Geo();
  h.lathe([[0, 0.0], [0.07, 0.0], [0.12, 0.03], [0.17, 0.09], [0.185, 0.15], [0.165, 0.22], [0.12, 0.27], [0.118, 0.275], [0.0, 0.275]], { c: { y: [mix(w, '#9B84DC', 0.3), lighten(w, 0.3)] } }, 14);
  h.ring(0.123, 0.016, { at: [0, 0.272, 0], c: lighten(w, 0.6) }, 14, 5);
  // water level
  h.disc(0.12, { at: [0, 0.266, 0], c: mix(w, '#6FD3D8', 0.4) }, 14);
  // fish on the front glass
  const F = new Geo();
  bead(F, { s: [0.05, 0.036, 0.024], c: grad2(fc, 0.15, 0.2) }, 9, 6);
  F.cone(0.04, 0.06, { at: [-0.082, 0, 0], rot: [0, 0, -PI / 2], s: [1, 1, 0.35], c: lighten(fc, 0.15) }, 5);
  bead(F, { at: [0.0, 0.045, 0], rot: [0, 0, -0.3], s: [0.025, 0.02, 0.01], c: lighten(fc, 0.25) }, 5, 3);
  bead(F, { at: [0.03, 0.008, 0.02], s: [0.01, 0.013, 0.008], c: INK }, 5, 4);
  bead(F, { at: [0.03, 0.012, 0.026], s: [0.004, 0.004, 0.003], c: '#FFFFFF' }, 4, 3);
  h.merge(F, { at: [0.0, 0.14, 0.18], rot: [0.1, 0, 0.08] });
  // bubbles
  for (const [x, y, r] of [[0.07, 0.19, 0.016], [0.1, 0.225, 0.011], [0.06, 0.24, 0.008]] as const) ball(h, r, { at: [x, y, 0.15], c: lighten(w, 0.75) }, 6, 4);
  // glass sheen
  bead(h, { at: [-0.1, 0.17, 0.14], rot: [0, -0.7, 0.2], s: [0.012, 0.05, 0.008], c: '#FFFFFF' }, 5, 4);
  // pebbles
  [[-0.17, 0.0, 0.14, 0.032], [-0.2, 0.0, 0.07, 0.024], [0.18, 0.0, 0.14, 0.03], [0.2, 0.0, 0.07, 0.022], [0.13, 0.0, 0.19, 0.022]].forEach(([x, , z, r], i) => {
    ball(s, r, { at: [x, r * 0.6, z], s: [1, 0.7, 1], c: i % 2 ? lighten(pb, 0.1) : mix(pb, '#FFB5A3', 0.4) }, 6, 4);
  });
  return { hard: h, soft: s, thumb: { y: 0.15, zoom: 0.9 } };
}

/** Three crooked letter-less blocks with little emblems. c0 c1 c2. */
function blocks(p: Params): Model {
  const cs = [colorP(p, 'c0', '#FF9CC0'), colorP(p, 'c1', '#A8DDF5'), colorP(p, 'c2', '#FFE27A')];
  const h = new Geo();
  const k = 0.145;
  const cube = (c: string, at: [number, number, number], yaw: number, emb: number): void => {
    const B = new Geo();
    cbox(B, k, k, k, { at: [0, k / 2, 0], c: grad2(c, 0.2, 0.1) }, 0.04);
    const e = lighten(c, 0.6);
    if (emb === 0) heart5(B, 0.08, 0.014, { at: [0, k / 2, k / 2 + 0.002], c: e });
    if (emb === 1) disk(B, 0.04, 0.014, { at: [0, k / 2, k / 2 + 0.002], c: e }, 0.004, 10);
    if (emb === 2) star5(B, 0.052, 0.014, { at: [0, k / 2, k / 2 + 0.002], c: e });
    h.merge(B, { at, rot: [0, yaw, 0] });
  };
  cube(cs[0], [-0.085, 0, 0.02], 0.12, 0);
  cube(cs[1], [0.085, 0, -0.01], -0.15, 1);
  cube(cs[2], [0.0, k - 0.004, 0.0], 0.45, 2);
  return { hard: h, thumb: { y: 0.15, zoom: 0.8 } };
}

/** Beach ball with two crossing bands. c0 ball, c1 band. */
function beachBall(p: Params): Model {
  const bc = colorP(p, 'c0', '#FF9CC0'), st = colorP(p, 'c1', '#FFE27A');
  const h = new Geo();
  const R = 0.138;
  const B = new Geo();
  ball(B, R, { c: { y: [shade(bc, 0.2), lighten(bc, 0.1)] } }, 10, 7);
  const band = (c: string | THREE.Color, half: number, rot: [number, number, number]): void => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 5; i++) { const a = -half + (2 * half * i) / 5; pts.push([Math.cos(a) * (R + 0.004), Math.sin(a) * (R + 0.004)]); }
    B.lathe(pts, { rot, c: { y: [shade(c, 0.12), lighten(c, 0.1)] } }, 16);
  };
  band(st, 0.25, [0, 0, 0]);
  band(lighten(bc, 0.5), 0.17, [0.0, 0, PI / 2 + 0.0]);
  for (const sg of [-1, 1]) ball(B, 0.02, { at: [0, sg * (R + 0.002), 0], s: [1, 0.5, 1], c: shade(st, 0.1) }, 6, 4);
  bead(B, { at: [-0.06, 0.07, 0.1], rot: [-0.6, -0.5, 0], s: [0.025, 0.012, 0.012], c: '#FFFFFF' }, 5, 4);
  h.merge(B, { at: [0, R + 0.002, 0], rot: [0.25, 0.4, 0.2] });
  return { hard: h, thumb: { y: 0.14, zoom: 0.8 } };
}

/** Music box with the lid open and a little dancer. c0 box, c1 dancer. */
function musicBox(p: Params): Model {
  const bx = colorP(p, 'c0', '#C9B4F4'), dc = colorP(p, 'c1', '#FF9CC0');
  const h = new Geo(), s = new Geo();
  cbox(h, 0.32, 0.13, 0.26, { at: [0, 0.065, 0.0], c: grad2(bx, 0.2, 0.08) }, 0.04);
  cbox(h, 0.28, 0.02, 0.22, { at: [0, 0.128, 0.0], c: lighten(bx, 0.5) }, 0.008);
  cbox(h, 0.27, 0.2, 0.026, { at: [0, 0.225, -0.12], rot: [-0.18, 0, 0], c: grad2(bx, 0.16, 0.12) }, 0.01);
  pbox(h, 0.21, 0.14, 0.012, { at: [0, 0.225, -0.104], rot: [-0.18, 0, 0], c: lighten(bx, 0.62) });
  // key and front heart
  h.cyl(0.012, 0.012, 0.04, { at: [0.18, 0.07, 0], rot: [0, 0, PI / 2], c: GOLD }, 6);
  bead(h, { at: [0.2, 0.07, 0], s: [0.012, 0.03, 0.022], c: GOLD }, 6, 4);
  heart5(h, 0.08, 0.016, { at: [0, 0.065, 0.132], c: lighten(dc, 0.1) });
  // dancer on a little post
  h.cyl(0.006, 0.006, 0.05, { at: [0, 0.16, 0.0], c: GOLD }, 5);
  const D = new Geo();
  D.cone(0.065, 0.075, { at: [0, 0.03, 0], c: { y: [shade(dc, 0.1), lighten(dc, 0.35)] } }, 10);
  ball(D, 0.028, { at: [0, 0.095, 0], c: { y: [shade('#FFE0C9', 0.1), '#FFF1E4'] } }, 7, 5);
  ball(D, 0.016, { at: [0.0, 0.125, -0.012], c: shade(dc, 0.3) }, 6, 4);
  D.tube([[-0.035, 0.065, 0], [0, 0.08, 0.03], [0.035, 0.065, 0]], 0.009, { c: '#FFE0C9' }, 6, 4);
  bead(D, { at: [-0.01, 0.1, 0.025], s: [0.005, 0.007, 0.004], c: INK }, 4, 3);
  bead(D, { at: [0.01, 0.1, 0.025], s: [0.005, 0.007, 0.004], c: INK }, 4, 3);
  s.merge(D, { at: [0, 0.19, 0], rot: [0, 0.4, 0.06] });
  return { hard: h, soft: s, thumb: { y: 0.15, zoom: 0.8 } };
}

/** Shell piggy bank: a ribbed scallop shell with a coin slot and a pearl. c0 shell, c1 pearl. */
function piggy(p: Params): Model {
  const sh = colorP(p, 'c0', '#FFC9A3'), pearl = colorP(p, 'c1', '#FDFBFF');
  const h = new Geo();
  const pivot: [number, number] = [0, 0.065];
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = ((i - (n - 1) / 2) / ((n - 1) / 2)) * 1.05, c = i % 2 ? lighten(sh, 0.1) : sh;
    const len = 0.115 + (i === 3 ? 0.012 : 0);
    bead(h, { at: [pivot[0] + Math.sin(a) * len, pivot[1] + Math.cos(a) * len, 0], rot: [0, 0, -a], s: [0.04, len * 1.02, 0.05], c: { y: [shade(c, 0.22), lighten(c, 0.12)] } }, 7, 5);
  }
  cbox(h, 0.15, 0.08, 0.1, { at: [0, 0.04, 0.0], c: grad(shade(sh, 0.1), 0.2) }, 0.03);
  cbox(h, 0.08, 0.02, 0.016, { at: [0, 0.2, 0.04], rot: [0.5, 0, 0], c: '#6B4F7E' }, 0.006);
  bead(h, { at: [0, 0.075, 0.07], s: [0.06, 0.03, 0.04], c: lighten(sh, 0.3) }, 8, 4);
  ball(h, 0.045, { at: [0, 0.095, 0.085], c: { y: [mix(pearl, '#C9B4F4', 0.3), '#FFFFFF'] } }, 8, 6);
  bead(h, { at: [-0.015, 0.11, 0.122], s: [0.012, 0.008, 0.006], c: '#FFFFFF' }, 4, 3);
  return { hard: h, thumb: { y: 0.12, zoom: 0.8 } };
}

/** Trophy cup with plump handles and a big star on top. c0 cup, c1 star. */
function trophy(p: Params): Model {
  const cup = colorP(p, 'c0', '#FFD25E'), st = colorP(p, 'c1', '#FF9CC0');
  const h = new Geo();
  cbox(h, 0.22, 0.06, 0.2, { at: [0, 0.03, 0], c: grad2(WOOD_L, 0.2, 0.1) }, 0.025);
  cbox(h, 0.15, 0.04, 0.13, { at: [0, 0.08, 0], c: grad2(WOOD_D, 0.2, 0.1) }, 0.02);
  h.cyl(0.026, 0.04, 0.09, { at: [0, 0.145, 0], c: grad2(cup, 0.2, 0.1) }, 10);
  ball(h, 0.04, { at: [0, 0.17, 0], s: [1, 0.55, 1], c: lighten(cup, 0.15) }, 7, 5);
  h.lathe([[0, 0.185], [0.04, 0.19], [0.1, 0.23], [0.118, 0.275], [0.12, 0.3], [0.105, 0.3], [0, 0.285]], { c: { y: [shade(cup, 0.2), lighten(cup, 0.2)] } }, 10);
  h.ring(0.112, 0.013, { at: [0, 0.3, 0], c: lighten(cup, 0.3) }, 12, 4);
  for (const x of [-1, 1]) h.hoop(0.045, 0.014, { at: [x * 0.125, 0.25, 0], rot: [0, 0, x > 0 ? -PI / 2 - 0.2 : PI / 2 + 0.2], c: grad(cup, 0.1) }, 8, 4, PI * 1.25);
  star5(h, 0.065, 0.045, { at: [0.0, 0.345, 0], rot: [0, 0, 0.1], c: { y: [shade(st, 0.14), lighten(st, 0.2)] } }, 0.55);
  heart5(h, 0.06, 0.012, { at: [0, 0.245, 0.11], c: lighten(cup, 0.5) });
  return { hard: h, thumb: { y: 0.2, zoom: 0.8 } };
}

/** Snow globe: a glass ball with a round window and a little tree and snow inside. c0 base, c1 scene. */
function snowGlobe(p: Params): Model {
  const base = colorP(p, 'c0', '#9B84DC'), sc = colorP(p, 'c1', '#7FD494');
  const h = new Geo(), s = new Geo();
  h.lathe([[0, 0], [0.16, 0], [0.15, 0.04], [0.09, 0.09], [0.0, 0.09]], { c: { y: [shade(base, 0.24), lighten(base, 0.1)] } }, 10);
  const glass = '#DCEFFF';
  const R = 0.14, cy = 0.2;
  const mk = (): THREE.BufferGeometry => new THREE.SphereGeometry(R, 11, 7, 0, PI * 2, 0.95, PI - 0.95).rotateX(PI / 2);
  h.add(mk(), { at: [0, cy, 0], c: { y: [mix(glass, '#C9B4F4', 0.3), lighten(glass, 0.4)] } });
  h.add(flipGeo(new THREE.SphereGeometry(R - 0.004, 11, 7, 0, PI * 2, 0.95, PI - 0.95).rotateX(PI / 2)), { at: [0, cy, 0], c: { y: [shade(sc, 0.0) && '#D7C8F2', '#FFF6FF'] } });
  h.hoop(0.1125, 0.014, { at: [0, cy, R * 0.59], c: lighten(glass, 0.5) }, 12, 4);
  // ground of snow and the tree
  h.cyl(0.11, 0.11, 0.03, { at: [0, 0.1, 0], c: '#FFFFFF' }, 12);
  bead(h, { at: [0, 0.115, 0], s: [0.1, 0.03, 0.1], c: { y: ['#E8E2F7', '#FFFFFF'] } }, 10, 5);
  h.cyl(0.012, 0.016, 0.05, { at: [0, 0.15, 0.0], c: WOOD }, 5);
  for (const [y, r] of [[0.165, 0.055], [0.205, 0.042], [0.24, 0.028]] as const) s.cone(r, 0.07, { at: [0, y, 0], c: { y: [shade(sc, 0.25), lighten(sc, 0.05)] } }, 8);
  ball(s, 0.011, { at: [0, 0.285, 0], c: '#FFE27A' }, 6, 4);
  for (const [x, y, z] of [[0.06, 0.2, 0.04], [-0.07, 0.17, 0.03], [0.03, 0.25, 0.06]] as const) ball(s, 0.01, { at: [x, y, z], c: '#FFFFFF' }, 5, 3);
  return { hard: h, soft: s, thumb: { y: 0.16, zoom: 0.9 } };
}
function flipGeo(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const I = g.index;
  if (I) for (let i = 0; i < I.count; i += 3) { const a = I.getX(i + 1); I.setX(i + 1, I.getX(i + 2)); I.setX(i + 2, a); }
  const N = g.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i < N.count; i++) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i));
  return g;
}

// ───────────────────────────── floor toys ─────────────────────────────

/** Wooden toy train, engine and one wagon, nose toward +x. c0 body, c1 wheels, c2 chimney. */
function train(p: Params): Model {
  const body = colorP(p, 'c0', '#FF9E8A'), wh = colorP(p, 'c1', '#A8DDF5'), ch = colorP(p, 'c2', '#FFE27A');
  const h = new Geo(), s = new Geo();
  const wheel = (x: number, z: number, r: number): void => {
    h.cyl(r, r, 0.04, { at: [x, r, z], rot: [PI / 2, 0, 0], c: wh }, 8);
    ball(h, r * 0.42, { at: [x, r, z + (z > 0 ? 0.024 : -0.024)], s: [1, 1, 0.4], c: lighten(wh, 0.5) }, 5, 3);
  };
  // engine: boiler, cab, roof, chimney, lamp
  cbox(h, 0.46, 0.05, 0.22, { at: [-0.12, 0.075, 0], c: grad(WOOD_D, 0.2) }, 0.02);
  h.cyl(0.085, 0.085, 0.26, { at: [0.0, 0.17, 0], rot: [0, 0, PI / 2], c: { y: [shade(body, 0.22), lighten(body, 0.1)] } }, 12);
  h.cyl(0.092, 0.092, 0.03, { at: [0.0, 0.17, 0], rot: [0, 0, PI / 2], c: lighten(body, 0.35) }, 12);
  cbox(h, 0.15, 0.2, 0.2, { at: [-0.19, 0.19, 0], c: grad2(body, 0.2, 0.1) }, 0.05);
  cbox(h, 0.19, 0.04, 0.24, { at: [-0.19, 0.3, 0], c: grad2(ch, 0.2, 0.05) }, 0.02);
  for (const z of [-1, 1]) bead(h, { at: [-0.19, 0.2, z * 0.1], s: [0.04, 0.045, 0.012], c: lighten(wh, 0.5) }, 6, 4);
  h.cyl(0.03, 0.04, 0.09, { at: [0.09, 0.3, 0], c: grad2(ch, 0.2, 0.1) }, 8);
  h.cyl(0.05, 0.034, 0.025, { at: [0.09, 0.355, 0], c: lighten(ch, 0.1) }, 8);
  ball(h, 0.03, { at: [0.15, 0.19, 0], c: { y: ['#FFE9B8', '#FFFFFF'] }, glow: 0.5 }, 7, 5);
  wheel(0.05, 0.12, 0.055); wheel(0.05, -0.12, 0.055); wheel(-0.2, 0.12, 0.065); wheel(-0.2, -0.12, 0.065);
  // smoke puffs
  for (const [x, y, r] of [[0.1, 0.4, 0.028], [0.07, 0.43, 0.022]] as const) ball(s, r, { at: [x, y, 0], c: { y: ['#E8E2F7', '#FFFFFF'] } }, 5, 3);
  // coupling and wagon
  pbox(h, 0.1, 0.02, 0.03, { at: [-0.34, 0.1, 0], c: WOOD_D });
  const wx = -0.58;
  cbox(h, 0.34, 0.05, 0.22, { at: [wx, 0.075, 0], c: grad(WOOD_D, 0.2) }, 0.02);
  cbox(h, 0.32, 0.12, 0.2, { at: [wx, 0.155, 0], c: grad2(wh, 0.2, 0.1) }, 0.04);
  cbox(h, 0.27, 0.03, 0.15, { at: [wx, 0.222, 0], c: shade(wh, 0.3) }, 0.01);
  heart5(h, 0.07, 0.014, { at: [wx, 0.16, 0.103], c: lighten(wh, 0.6) });
  for (const [dx, c] of [[-0.06, '#FF9CC0'], [0.06, '#FFE27A']] as const) cbox(h, 0.08, 0.08, 0.08, { at: [wx + dx, 0.255, 0], rot: [0, dx * 6, 0], c: grad2(c, 0.15, 0.1) }, 0.025);
  wheel(wx - 0.09, 0.12, 0.055); wheel(wx - 0.09, -0.12, 0.055); wheel(wx + 0.09, 0.12, 0.055); wheel(wx + 0.09, -0.12, 0.055);
  void wx;
  // centre the 0.93 long train on the footprint
  return { hard: new Geo().merge(h, { at: [0.285, 0, 0] }), soft: new Geo().merge(s, { at: [0.285, 0, 0] }), thumb: { y: 0.15, zoom: 1.3 } };
}

/** Rocking horse seen from the side, nose toward +x. c0 horse, c1 mane, c2 runners. */
function rockingHorse(p: Params): Model {
  const hc = colorP(p, 'c0', '#FFE9B8'), mane = colorP(p, 'c1', '#FF9CC0'), rn = colorP(p, 'c2', '#C9976B');
  const h = new Geo(), s = new Geo();
  // runners: two thick arcs
  const runner = (z: number): void => {
    const pts: [number, number, number][] = [];
    for (let i = 0; i <= 8; i++) { const x = -0.43 + (0.86 * i) / 8; pts.push([x, 0.04 + 0.12 * Math.pow(x / 0.43, 2) * 0.9, z]); }
    h.tube(pts, 0.036, { c: { y: [shade(rn, 0.2), lighten(rn, 0.12)] } }, 8, 5);
    ball(h, 0.04, { at: pts[0], c: lighten(rn, 0.1) }, 5, 3); ball(h, 0.04, { at: pts[8], c: lighten(rn, 0.1) }, 5, 3);
  };
  runner(0.125); runner(-0.125);
  // legs as chunky posts from runners to body
  for (const [x, a, z] of [[0.17, -0.25, 0.1], [0.17, -0.25, -0.1], [-0.2, 0.25, 0.1], [-0.2, 0.25, -0.1]] as const) {
    const yb = 0.07 + 0.1 * (x / 0.43) ** 2;
    h.cyl(0.05, 0.056, 0.26, { at: [x + a * 0.07, yb + 0.12, z * 1.05], rot: [0, 0, a * 0.5], c: grad(hc, 0.2) }, 8);
    bead(h, { at: [x + a * 0.14, yb + 0.03, z * 1.05], s: [0.05, 0.035, 0.04], c: lighten(rn, 0.0) }, 6, 4);
  }
  // body, neck, head
  bead(h, { at: [-0.01, 0.4, 0], rot: [0, 0, 0.12], s: [0.27, 0.16, 0.175], c: grad2(hc, 0.2, 0.1) }, 9, 6);
  bead(h, { at: [0.2, 0.52, 0], rot: [0, 0, -0.55], s: [0.095, 0.16, 0.12], c: grad2(hc, 0.2, 0.1) }, 7, 5);
  bead(h, { at: [0.27, 0.62, 0], s: [0.125, 0.105, 0.105], c: grad2(hc, 0.15, 0.1) }, 9, 6);
  bead(h, { at: [0.36, 0.585, 0], rot: [0, 0, -0.3], s: [0.075, 0.058, 0.07], c: lighten(hc, 0.05) }, 8, 5);
  for (const z of [-1, 1]) {
    bead(h, { at: [0.415, 0.585, z * 0.035], s: [0.015, 0.012, 0.01], c: shade(hc, 0.5) }, 4, 3);
    bead(h, { at: [0.3, 0.65, z * 0.098], s: [0.017, 0.024, 0.01], c: INK }, 5, 4);
    bead(h, { at: [0.25, 0.71, z * 0.05], rot: [0.2 * z, 0, -0.2], s: [0.03, 0.05, 0.024], c: lighten(hc, 0.0) }, 6, 4);
    bead(h, { at: [0.3, 0.6, z * 0.105], s: [0.024, 0.013, 0.006], c: BLUSH }, 5, 3);
  }
  // mane (soft) along the neck, fringe, tail, saddle blanket
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    ball(s, 0.035 - t * 0.004, { at: [0.2 - t * 0.14 - 0.05, 0.69 - t * 0.2, 0], s: [0.8, 1, 0.8], c: { y: [shade(mane, 0.2), lighten(mane, 0.15)] } }, 6, 4);
  }
  ball(s, 0.035, { at: [0.3, 0.7, 0], c: lighten(mane, 0.1) }, 6, 4);
  for (const [dx, dy, r] of [[-0.27, 0.43, 0.05], [-0.31, 0.37, 0.045], [-0.33, 0.3, 0.04]] as const) ball(s, r, { at: [dx, dy, 0], s: [0.8, 1.1, 0.8], c: { y: [shade(mane, 0.2), lighten(mane, 0.1)] } }, 6, 4);
  cbox(s, 0.2, 0.05, 0.2, { at: [0.0, 0.48, 0], rot: [0, 0, 0.1], c: grad2(mane, 0.15, 0.2) }, 0.02);
  heart5(s, 0.06, 0.012, { at: [0.0, 0.4, 0.152], c: lighten(mane, 0.5) });
  heart5(s, 0.06, 0.012, { at: [0.0, 0.4, -0.152], rot: [0, PI, 0], c: lighten(mane, 0.5) });
  // saddle handle
  h.cyl(0.012, 0.012, 0.1, { at: [0.12, 0.58, 0], rot: [PI / 2, 0, 0], c: lighten(rn, 0.2) }, 6);
  return { hard: h, soft: s, thumb: { y: 0.3, zoom: 1.2 } };
}

/** Easel with a half-painted canvas, a palette and a brush. c0 wood, c1 canvas, c2 paint. */
function easel(p: Params): Model {
  const wood = colorP(p, 'c0', '#E6A877'), cv = colorP(p, 'c1', '#FFF6E4'), pt = colorP(p, 'c2', '#FF9CC0');
  const h = new Geo();
  const leg = (x0: number, z0: number, x1: number, y1: number, z1: number, r: number): void => {
    const dx = x1 - x0, dy = y1, dz = z1 - z0, len = Math.hypot(dx, dy, dz);
    h.cyl(r * 0.85, r, len, { at: [(x0 + x1) / 2, y1 / 2, (z0 + z1) / 2], q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize()), c: grad2(wood, 0.2, 0.1) }, 7);
  };
  leg(-0.17, 0.15, -0.075, 0.98, 0.0, 0.04);
  leg(0.17, 0.15, 0.075, 0.98, 0.0, 0.04);
  leg(0.0, -0.17, 0.0, 0.93, -0.03, 0.04);
  for (const x of [-0.17, 0.17]) ball(h, 0.04, { at: [x, 0.03, 0.15], s: [1, 0.6, 1], c: lighten(wood, 0.1) }, 6, 4);
  ball(h, 0.04, { at: [0, 0.03, -0.17], s: [1, 0.6, 1], c: lighten(wood, 0.1) }, 6, 4);
  cbox(h, 0.24, 0.05, 0.05, { at: [0, 0.97, -0.01], c: lighten(wood, 0.1) }, 0.02);
  // tray and canvas
  cbox(h, 0.4, 0.045, 0.1, { at: [0, 0.37, 0.07], c: grad2(wood, 0.2, 0.12) }, 0.02);
  const C = new Geo();
  cbox(C, 0.34, 0.4, 0.035, { c: grad2(WOOD_L, 0.1, 0.1) }, 0.014);
  pbox(C, 0.3, 0.36, 0.01, { at: [0, 0, 0.02], c: grad(cv, 0.08) });
  // half-done picture: sky, sun and hill on the left, the rest bare with a pencil heart
  bead(C, { at: [-0.07, 0.07, 0.027], s: [0.095, 0.08, 0.006], c: '#A8DDF5' }, 8, 4);
  bead(C, { at: [-0.1, -0.1, 0.027], s: [0.11, 0.07, 0.006], c: '#7FD494' }, 8, 4);
  bead(C, { at: [-0.1, 0.1, 0.031], s: [0.04, 0.04, 0.006], c: '#FFE27A' }, 7, 4);
  heart5(C, 0.1, 0.006, { at: [0.07, -0.02, 0.026], c: pt });
  h.merge(C, { at: [0, 0.6, 0.08], rot: [-0.2, 0, 0] });
  // palette on the tray with colour dabs, and a brush
  const Pl = new Geo();
  bead(Pl, { s: [0.075, 0.012, 0.055], c: lighten(WOOD_L, 0.2) }, 9, 4);
  for (const [dx, dz, c] of [[-0.04, -0.015, pt], [0.0, 0.025, '#FFE27A'], [0.035, -0.012, '#7DB6F2'], [-0.015, 0.005, '#7FD494']] as const) bead(Pl, { at: [dx, 0.01, dz], s: [0.015, 0.01, 0.015], c }, 5, 3);
  h.merge(Pl, { at: [0.1, 0.41, 0.1], rot: [0, 0.3, 0] });
  h.cyl(0.008, 0.008, 0.16, { at: [-0.1, 0.41, 0.1], rot: [PI / 2, 0, 0.3], c: lighten(wood, 0.2) }, 5);
  ball(h, 0.014, { at: [-0.075, 0.41, 0.17], c: pt }, 6, 4);
  return { hard: h, thumb: { y: 0.5, zoom: 1.4 } };
}

/** Upright toy piano with a music-note emblem and a row of keys. c0 body, c1 keys. */
function piano(p: Params): Model {
  const body = colorP(p, 'c0', '#C9B4F4'), keys = colorP(p, 'c1', '#FFF6E4');
  const h = new Geo();
  cbox(h, 0.9, 0.3, 0.4, { at: [0, 0.15, 0.0], c: grad2(body, 0.26, 0.04) }, 0.05);
  cbox(h, 0.9, 0.36, 0.22, { at: [0, 0.52, -0.09], c: grad2(body, 0.18, 0.1) }, 0.06);
  cbox(h, 0.92, 0.05, 0.4, { at: [0, 0.325, 0.0], c: lighten(body, 0.12) }, 0.02);
  // key bed
  cbox(h, 0.76, 0.03, 0.15, { at: [0, 0.355, 0.12], c: grad(keys, 0.1) }, 0.01);
  for (let i = 1; i < 8; i++) pbox(h, 0.008, 0.032, 0.15, { at: [-0.38 + (0.76 * i) / 8, 0.356, 0.12], c: shade(keys, 0.4) });
  for (const i of [1, 2, 4, 5, 6]) cbox(h, 0.05, 0.03, 0.09, { at: [-0.38 + (0.76 * i) / 8, 0.375, 0.085], c: '#6B4F7E' }, 0.012);
  // music note emblem
  const nx = 0.0, ny = 0.53, nz = 0.025;
  bead(h, { at: [nx - 0.04, ny - 0.07, nz], s: [0.05, 0.038, 0.012], rot: [0, 0, 0.3], c: lighten(body, 0.6) }, 8, 5);
  bead(h, { at: [nx + 0.07, ny - 0.1, nz], s: [0.05, 0.038, 0.012], rot: [0, 0, 0.3], c: lighten(body, 0.6) }, 8, 5);
  pbox(h, 0.016, 0.17, 0.012, { at: [nx - 0.005, ny + 0.0, nz], c: lighten(body, 0.6) });
  pbox(h, 0.016, 0.17, 0.012, { at: [nx + 0.105, ny - 0.03, nz], c: lighten(body, 0.6) });
  pbox(h, 0.12, 0.03, 0.012, { at: [nx + 0.052, ny + 0.075, nz], rot: [0, 0, -0.12], c: lighten(body, 0.6) });
  // pedals and feet
  for (const x of [-0.06, 0.06]) bead(h, { at: [x, 0.04, 0.185], s: [0.04, 0.02, 0.03], c: GOLD }, 6, 4);
  for (const x of [-0.4, 0.4]) ball(h, 0.045, { at: [x, 0.03, 0.15], s: [1, 0.7, 1], c: lighten(body, 0.2) }, 6, 4);
  // little round knobs on the top
  for (const x of [-0.36, 0.36]) ball(h, 0.035, { at: [x, 0.71, -0.09], c: lighten(body, 0.25) }, 7, 5);
  return { hard: h, thumb: { y: 0.3, zoom: 1.2 } };
}

/** Telescope on a tripod, pointing up and forward. c0 tube, c1 tripod, c2 lens. */
function telescope(p: Params): Model {
  const tb = colorP(p, 'c0', '#9B84DC'), tp = colorP(p, 'c1', '#E6BE8E'), ln = colorP(p, 'c2', '#A8DDF5');
  const h = new Geo();
  const hub: [number, number, number] = [0, 0.6, 0];
  for (const [fx, fz] of [[0, 0.19], [0.17, -0.1], [-0.17, -0.1]] as const) {
    const len = Math.hypot(fx, 0.6, fz);
    h.cyl(0.026, 0.034, len, { at: [fx / 2, 0.3, fz / 2], q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-fx, 0.6, -fz).normalize()), c: grad(tp, 0.18) }, 7);
    ball(h, 0.035, { at: [fx, 0.02, fz], s: [1, 0.6, 1], c: lighten(tp, 0.1) }, 6, 4);
  }
  ball(h, 0.06, { at: hub, c: { y: [shade(tp, 0.2), lighten(tp, 0.2)] } }, 8, 6);
  const dir = new THREE.Vector3(0.3, 0.88, 0.3).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  const T = new Geo();
  T.cyl(0.05, 0.055, 0.3, { at: [0, 0.0, 0], c: grad2(tb, 0.2, 0.1) }, 10);
  T.cyl(0.075, 0.07, 0.22, { at: [0, 0.2, 0], c: grad2(tb, 0.16, 0.14) }, 12);
  T.ring(0.074, 0.016, { at: [0, 0.31, 0], c: lighten(tb, 0.3) }, 12, 5);
  T.disc(0.066, { at: [0, 0.312, 0], c: { y: [ln, lighten(ln, 0.5)] } }, 12);
  T.ring(0.058, 0.014, { at: [0, 0.1, 0], c: lighten(tb, 0.35) }, 12, 5);
  ball(T, 0.04, { at: [0, -0.16, 0], c: lighten(tb, 0.25) }, 7, 5);
  T.cyl(0.026, 0.026, 0.06, { at: [0, -0.2, 0], c: lighten(tb, 0.1) }, 7);
  star5(T, 0.03, 0.01, { at: [0.0, 0.2, 0.078], rot: [0, 0, 0], c: lighten(tb, 0.6) });
  h.merge(T, { at: [hub[0] + dir.x * 0.1, hub[1] + dir.y * 0.1, hub[2] + dir.z * 0.1], q });
  return { hard: h, thumb: { y: 0.5, zoom: 1.4 } };
}

/** Blanket fort: an A-frame of two fabrics, open toward +z, a pennant on top and a cushion inside. c0 and c1 fabrics, c2 pennant. */
function tent(p: Params): Model {
  const f0 = colorP(p, 'c0', '#FF9CC0'), f1 = colorP(p, 'c1', '#A8DDF5'), pc = colorP(p, 'c2', '#FFE27A');
  const h = new Geo(), s = new Geo();
  const HW = 0.64, HT = 1.05, D = 1.34;
  const th = Math.atan2(HW, HT), len = Math.hypot(HW, HT) + 0.08;
  // floor rug and cushion visible inside
  s.disc(0.55, { at: [0, 0.012, 0.0], s: 1, c: lighten(f1, 0.5) }, 16);
  bead(s, { at: [-0.12, 0.09, -0.12], s: [0.25, 0.09, 0.22], rot: [0, 0.4, 0], c: { y: [shade(f0, 0.15), lighten(f0, 0.25)] } }, 10, 6);
  heart5(s, 0.12, 0.02, { at: [-0.1, 0.176, -0.1], rot: [-PI / 2, 0, 0.4], c: lighten(f0, 0.55) });
  bead(s, { at: [0.22, 0.07, -0.25], s: [0.14, 0.07, 0.12], c: { y: [shade(pc, 0.2), lighten(pc, 0.2)] } }, 8, 5);
  const side = (k: number, c: string, patch: number): void => {
    const A = new Geo();
    if (patch === 0) heart5(A, 0.4, 0.03, { at: [0.045 * k, -0.05, 0.1], rot: [0, k * PI / 2, 0], c: lighten(c, 0.5) });
    cbox(A, 0.07, len, D, { c: { y: [shade(c, 0.18), lighten(c, 0.08)] } }, 0.03);
    // stitched stripes or dots on the outside (+x of the panel)
    if (patch === 0) for (let i = 0; i < 5; i++) pbox(A, 0.012, len * 0.8, 0.07, { at: [0.036 * k, 0, -D * 0.4 + (i * D * 0.8) / 4], c: lighten(c, 0.35) });
    else for (let i = 0; i < 12; i++) bead(A, { at: [0.036 * k, ((i % 3) - 1) * len * 0.28 + (Math.floor(i / 3) % 2) * 0.07, -D * 0.38 + (Math.floor(i / 3) * D * 0.76) / 3], s: [0.012, 0.045, 0.045], c: lighten(c, 0.5) }, 5, 3);
    h.merge(A, { at: [k * HW * 0.5, HT * 0.5 + 0.005, 0], rot: [0, 0, k * th] });
  };
  side(1, f1, 1);
  side(-1, f0, 0);
  // back gable
  ext(h, roundedPoly([V2(-HW + 0.03, 0), V2(HW - 0.03, 0), V2(0, HT - 0.02)], 0.04), 0.05, { at: [0, 0.0, -D / 2 + 0.03], c: { y: [shade(mix(f0, f1, 0.5), 0.15), lighten(mix(f0, f1, 0.5), 0.1)] } }, 0.012, 3);
  // ridge roll, trim round the open front and tie-backs
  h.cyl(0.05, 0.05, D + 0.04, { at: [0, HT + 0.005, 0], rot: [PI / 2, 0, 0], c: grad2(pc, 0.15, 0.1) }, 9);
  const trim = lighten(mix(f0, f1, 0.5), 0.45);
  h.tube([[-HW + 0.02, 0.03, D / 2 - 0.01], [-HW * 0.5, HT * 0.5, D / 2 - 0.01], [0, HT - 0.02, D / 2 - 0.01], [HW * 0.5, HT * 0.5, D / 2 - 0.01], [HW - 0.02, 0.03, D / 2 - 0.01]], 0.03, { c: { y: [shade(trim, 0.2), trim] } }, 14, 5);
  // pennant on a pole
  h.cyl(0.014, 0.018, 0.2, { at: [0, HT + 0.1, 0], c: WOOD_L }, 6);
  ext(h, roundedPoly([V2(0, 0), V2(0, 0.1), V2(0.18, 0.05)], 0.012), 0.02, { at: [0.01, HT + 0.12, 0], rot: [0, 0, 0.1], c: { y: [shade(pc, 0.1), lighten(pc, 0.15)] } }, 0.006, 3);
  ball(h, 0.025, { at: [0, HT + 0.205, 0], c: lighten(pc, 0.3) }, 6, 4);
  // pegs / little bows at the front corners
  for (const k of [-1, 1]) for (const j of [-1, 1]) ball(s, 0.05, { at: [k * (HW - 0.03), 0.05, j * (D / 2 - 0.03)], s: [1, 0.8, 1], c: lighten(k > 0 ? f1 : f0, 0.2) }, 7, 5);
  return { hard: h, soft: s, thumb: { y: 0.5, zoom: 1.6 } };
}

void CREAM; void WOOD; void LEAF; void happyFace;

defineModels({
  fu_clock: clock,
  fu_poster_star: posterStar,
  fu_poster_boat: posterBoat,
  fu_poster_rainbow: posterRainbow,
  fu_frame: frameHills,
  fu_shelf_wall: shelfWall,
  fu_flags: flags,
  fu_lights: lights,
  fu_mirror: mirror,
  fu_wall_stars: wallStars,
  fu_kite: kite,
  fu_mobile: mobile,
  fu_wreath: wreath,
  fu_teddy: teddy,
  fu_plush_star: plushStar,
  fu_globe: globe,
  fu_books: books,
  fu_tea_set: teaSet,
  fu_radio: radio,
  fu_fishbowl: fishbowl,
  fu_blocks: blocks,
  fu_ball: beachBall,
  fu_music_box: musicBox,
  fu_piggy: piggy,
  fu_trophy: trophy,
  fu_snow_globe: snowGlobe,
  fu_train: train,
  fu_rocking_horse: rockingHorse,
  fu_easel: easel,
  fu_piano: piano,
  fu_telescope: telescope,
  fu_tent: tent,
});
