/**
 * Big furniture: beds, tables, seats and storage (25 shapes). Toy furniture for a small critter:
 * plump, bevelled, one hero detail per piece. Footprints are w x d cells of 0.5; the pillow end of a
 * bed and the backrest of a seat are at -z, drawers and doors open toward +z.
 * `hard` = wood and shells, `soft` = fabric, cushions, plush.
 */
import * as THREE from 'three';
import { Geo, heartShape, roundRect, starShape, type Paint } from '../../kit/geo';
import { mix } from '../../kit/palette';
import { defineModels, type Model, type Params } from '../types';
import { CREAM, GOLD, INK, TAU, WOOD, WOOD_D, WOOD_L, bead, colorP, grad, grad2, lbox, lighten, pbox, shade } from '../props/common';
import { bandsZ, ext, gloss, heart5, heartHole, knob, leg, panelShape, puff, sausage, star5, usable } from './big_parts';

const V2 = (x: number, y: number): THREE.Vector2 => new THREE.Vector2(x, y);
const PILLOW = '#FFF1DD';

// ───────────────────────────── beds ─────────────────────────────

/** Plump single bed 1 x 1.5: arched headboard with a heart cut-out, fat pillow, quilted blanket. */
function bed(p: Params): Model {
  const wood = colorP(p, 'c0', '#E6A877'), blanket = colorP(p, 'c1', '#FF9CC0'), pillow = colorP(p, 'c2', '#FFF6E4');
  const h = new Geo(), s = new Geo();
  // frame, feet, headboard and footboard
  for (const x of [-0.37, 0.37]) for (const z of [-0.6, 0.6]) h.cyl(0.065, 0.075, 0.1, { at: [x, 0.05, z], c: grad(wood, 0.25) }, 8);
  lbox(h, 0.92, 0.12, 1.4, { at: [0, 0.14, 0], c: grad(wood, 0.16) }, 0.05);
  const hb = heartHole(panelShape(0.94, 0.7, 0.3, 0.04), 0.17, 0, 0.44);
  ext(h, hb, 0.09, { at: [0, 0.06, -0.675], c: { y: [shade(wood, 0.16), lighten(wood, 0.08)] } }, 0.02, 4);
  lbox(h, 0.94, 0.28, 0.07, { at: [0, 0.2, 0.685], c: grad2(wood, 0.14, 0.1) }, 0.035);
  for (const x of [-0.4, 0.4]) h.ball(0.055, { at: [x, 0.74, -0.675], c: lighten(wood, 0.18) }, 8);
  // mattress, blanket with a folded cuff, patch and pillow
  lbox(s, 0.86, 0.16, 1.32, { at: [0, 0.26, 0.0], c: grad(PILLOW, 0.1) }, 0.06);
  lbox(s, 0.94, 0.27, 0.86, { at: [0, 0.31, 0.21], c: grad(blanket, 0.22) }, 0.09);
  lbox(s, 0.9, 0.07, 0.2, { at: [0, 0.445, -0.2], c: lighten(blanket, 0.4) }, 0.03);
  for (const x of [-0.24, 0.24]) pbox(s, 0.05, 0.012, 0.6, { at: [x, 0.449, 0.3], c: lighten(blanket, 0.22) });
  heart5(s, 0.2, 0.04, { at: [0, 0.452, 0.22], rot: [-Math.PI / 2, 0, 0.12], c: lighten(blanket, 0.5) });
  puff(s, [0, 0.43, -0.5], [0.3, 0.11, 0.18], grad2(pillow, 0.12, 0.1), { rot: [0.12, 0, 0.03] }, 10, 7);
  gloss(s, [-0.06, 0.48, -0.52], [0.1, 0.025, 0.05], pillow);
  return { hard: h, soft: s, thumb: { y: 0.35 } };
}

/** Bed with a fluffy cloud headboard and a star on the blanket. c0 base, c1 blanket, c2 cloud. */
function bedCloud(p: Params): Model {
  const base = colorP(p, 'c0', '#A8DDF5'), blanket = colorP(p, 'c1', '#FFC9A3'), cloud = colorP(p, 'c2', '#FDFBFF');
  const h = new Geo(), s = new Geo();
  for (const x of [-0.36, 0.36]) for (const z of [-0.6, 0.6]) puff(h, [x, 0.05, z], [0.075, 0.06, 0.075], grad(base, 0.25), {}, 6, 4);
  lbox(h, 0.92, 0.13, 1.4, { at: [0, 0.14, 0], c: grad2(base, 0.18, 0.08) }, 0.06);
  lbox(s, 0.86, 0.16, 1.3, { at: [0, 0.26, 0.02], c: grad(PILLOW, 0.1) }, 0.06);
  // cloud headboard: a bank of puffs
  const cw = mix(cloud, '#FFF1DD', 0.3);
  const cl: Paint = { y: [shade(cw, 0.07), cw] };
  puff(s, [0, 0.56, -0.59], [0.38, 0.3, 0.12], cl, {}, 12, 8);
  puff(s, [-0.29, 0.52, -0.58], [0.19, 0.22, 0.13], cl, {}, 10, 7);
  puff(s, [0.29, 0.52, -0.58], [0.19, 0.22, 0.13], cl, {}, 10, 7);
  puff(s, [-0.14, 0.76, -0.59], [0.19, 0.17, 0.11], cl, {}, 10, 7);
  puff(s, [0.17, 0.74, -0.59], [0.16, 0.15, 0.1], cl, {}, 10, 7);
  puff(s, [-0.36, 0.36, -0.57], [0.11, 0.11, 0.11], cl, {}, 7, 5);
  puff(s, [0.36, 0.36, -0.57], [0.11, 0.11, 0.11], cl, {}, 7, 5);
  // blanket with a scalloped hem
  lbox(s, 0.94, 0.26, 0.8, { at: [0, 0.31, 0.22], c: grad(blanket, 0.22) }, 0.09);
  for (let i = 0; i < 5; i++) puff(s, [-0.36 + i * 0.18, 0.22, 0.6], [0.1, 0.08, 0.07], grad(blanket, 0.2), {}, 6, 4);
  lbox(s, 0.9, 0.07, 0.18, { at: [0, 0.445, -0.14], c: lighten(blanket, 0.4) }, 0.03);
  star5(s, 0.12, 0.05, { at: [0.02, 0.455, 0.25], rot: [-Math.PI / 2, 0, 0.3], c: '#FFE27A' });
  puff(s, [0, 0.4, -0.45], [0.28, 0.1, 0.16], grad2(lighten(cloud, 0.3), 0.14, 0.1), { rot: [0.1, 0, -0.03] });
  return { hard: h, soft: s, thumb: { y: 0.4 } };
}

/** Canopy bed: four posts, a puffy fabric lid and curtains tied back. c0 wood, c1 fabric, c2 blanket. */
function bedCanopy(p: Params): Model {
  const wood = colorP(p, 'c0', '#E6BE8E'), cloth = colorP(p, 'c1', '#E7D8FF'), blanket = colorP(p, 'c2', '#FF9CC0');
  const h = new Geo(), s = new Geo();
  const px = 0.385, pz = 0.64;
  lbox(h, 0.92, 0.13, 1.4, { at: [0, 0.14, 0], c: grad(wood, 0.16) }, 0.05);
  for (const x of [-px, px]) for (const z of [-pz, pz]) {
    h.cyl(0.05, 0.062, 1.42, { at: [x, 0.71, z], c: { y: [shade(wood, 0.2), lighten(wood, 0.1)] } }, 8);
    h.ball(0.075, { at: [x, 1.45, z], c: lighten(wood, 0.2) }, 7);
    h.cyl(0.08, 0.09, 0.07, { at: [x, 0.04, z], c: grad(wood, 0.3) }, 8);
  }
  // top frame rails
  for (const z of [-pz, pz]) pbox(h, 0.9, 0.07, 0.07, { at: [0, 1.3, z], c: wood });
  for (const x of [-px, px]) pbox(h, 0.07, 0.07, 1.34, { at: [x, 1.3, 0], c: wood });
  // low headboard
  ext(h, panelShape(0.8, 0.5, 0.25, 0.04), 0.07, { at: [0, 0.1, -0.64], c: grad2(wood, 0.16, 0.08) }, 0.02, 4);
  // fabric lid with a scalloped hem
  puff(s, [0, 1.36, 0], [0.46, 0.08, 0.68], { y: [shade(cloth, 0.1), lighten(cloth, 0.2)] }, {}, 10, 5);
  for (let i = 0; i < 5; i++) {
    const x = -0.36 + i * 0.18;
    puff(s, [x, 1.3, pz + 0.02], [0.1, 0.07, 0.06], grad(cloth, 0.15), {}, 6, 4);
    if (i % 2 === 0) puff(s, [x, 1.3, -pz - 0.02], [0.13, 0.07, 0.06], grad(cloth, 0.15), {}, 6, 4);
  }
  // curtains gathered at the four posts, tied back with a bow
  for (const x of [-px, px]) for (const z of [-pz, pz]) {
    const ix = x * 1.0, iz = z * 0.94;
    puff(s, [ix, 0.88, iz], [0.075, 0.5, 0.07], { y: [shade(cloth, 0.2), lighten(cloth, 0.12)] }, {}, 7, 6);
    puff(s, [ix * 0.99, 0.62, iz], [0.1, 0.07, 0.1], blanket, {}, 6, 4);
  }
  // mattress, blanket, pillow
  lbox(s, 0.86, 0.16, 1.32, { at: [0, 0.26, 0], c: grad(PILLOW, 0.1) }, 0.06);
  lbox(s, 0.92, 0.26, 0.82, { at: [0, 0.31, 0.2], c: grad(blanket, 0.22) }, 0.09);
  lbox(s, 0.88, 0.07, 0.2, { at: [0, 0.445, -0.2], c: lighten(blanket, 0.4) }, 0.03);
  puff(s, [0, 0.4, -0.45], [0.28, 0.1, 0.16], grad2('#FFF6E4', 0.12, 0.1), { rot: [0.1, 0, 0.03] });
  heart5(s, 0.17, 0.04, { at: [0, 0.452, 0.22], rot: [-Math.PI / 2, 0, -0.1], c: lighten(blanket, 0.5) });
  return { hard: h, soft: s, thumb: { y: 0.7, zoom: 1.2 } };
}

/** Bed lying in an open shell: the lid is the headboard. 3 x 3 cells. c0 shell, c1 mattress, c2 pearl. */
function bedShell(p: Params): Model {
  const shell = colorP(p, 'c0', '#FFC9A3'), mat = colorP(p, 'c1', '#B6ECC4'), pearl = colorP(p, 'c2', '#FDFBFF');
  const h = new Geo(), s = new Geo();
  const R = 0.7;
  // bottom shell: a wide bowl
  h.lathe([[0.0, 0.0], [0.3, 0.02], [0.55, 0.08], [0.69, 0.2], [0.72, 0.3], [0.67, 0.31], [0.6, 0.25], [0.45, 0.18], [0.0, 0.16]],
    { at: [0, 0, 0.0], c: { y: [shade(shell, 0.3), lighten(shell, 0.1)] } }, 18);
  // ribs on the outside
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * Math.PI * 0.95 + Math.PI * 0.025 + Math.PI * 0.0;
    const x = Math.cos(a) * 0.62, z = Math.sin(a) * 0.62 + 0.0;
    bead(h, { at: [x, 0.17, z], rot: [0, -a, 0.55], s: [0.1, 0.04, 0.03], c: lighten(shell, 0.2) }, 5, 3);
  }
  // plump rim
  h.ring(0.685, 0.045, { at: [0, 0.3, 0], c: lighten(shell, 0.15) }, 20, 5);
  // the open lid standing at the back: a fan with ribs
  const fan = new THREE.Shape();
  const N = 7, steps = 4;
  const R2 = 0.64;
  fan.moveTo(-0.12, 0);
  fan.lineTo(0.12, 0);
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= N * steps; i++) {
    const t = i / (N * steps);
    const a = -0.1 + t * (Math.PI + 0.2);
    const sc = 1 + 0.07 * Math.abs(Math.sin((i / steps) * Math.PI));
    pts.push(V2(Math.cos(Math.PI - a) * R2 * sc * 1.0, Math.sin(Math.PI - a) * R2 * sc));
  }
  fan.lineTo(pts[0].x, Math.max(0, pts[0].y));
  for (const q of pts) fan.lineTo(q.x, q.y);
  fan.lineTo(-0.12, 0);
  ext(h, fan, 0.1, { at: [0, 0.2, -0.5], rot: [-0.12, 0, 0], c: { y: [shade(shell, 0.18), lighten(shell, 0.12)] } }, 0.03, 4);
  for (let i = 0; i < 7; i++) {
    const a = (i / 6) * 2.5 - 1.25;
    const L = 0.46;
    bead(h, { at: [Math.sin(a) * L * 0.62, 0.24 + Math.cos(a) * L * 0.62, -0.435], rot: [-0.12, 0, -a], s: [0.05, L * 0.5, 0.03], c: lighten(shell, 0.25) }, 6, 4);
  }
  // mattress, pillow, blanket
  puff(s, [0, 0.27, 0.0], [0.58, 0.12, 0.62], { y: [shade(mat, 0.15), lighten(mat, 0.1)] });
  puff(s, [0, 0.4, -0.3], [0.3, 0.1, 0.16], grad2('#FFF6E4', 0.12, 0.1), { rot: [0.12, 0, 0.04] });
  puff(s, [0, 0.35, 0.2], [0.5, 0.1, 0.3], { y: [shade(lighten(mat, 0.3), 0.1), lighten(mat, 0.5)] }, { rot: [-0.05, 0, 0] });
  // the pearl
  const pr = 0.095;
  s.ball(pr, { at: [0.0, 0.38, 0.52], c: { y: [shade(pearl, 0.15), pearl] } }, 10);
  s.ball(pr * 0.3, { at: [-pr * 0.35, 0.38 + pr * 0.45, 0.52 + pr * 0.7], s: [1, 0.7, 0.5], c: '#FFFFFF' }, 5);
  for (const x of [-0.12, 0.12]) s.ball(0.04, { at: [x * 1.9, 0.33, 0.55], c: pearl }, 6);
  return { hard: h, soft: s, thumb: { y: 0.45, zoom: 1.1 } };
}

/** Woven hammock hung between two chunky posts. c0 posts, c1 cloth, c2 fringe. */
function hammock(p: Params): Model {
  const wood = colorP(p, 'c0', '#E6A877'), cloth = colorP(p, 'c1', '#FF9E8A'), fringe = colorP(p, 'c2', '#FFE9B8');
  const h = new Geo(), s = new Geo();
  const pz = 0.6;
  for (const sg of [-1, 1]) {
    const z = sg * pz;
    puff(h, [0, 0.035, z], [0.31, 0.04, 0.1], grad(wood, 0.22), {}, 8, 5);
    h.cyl(0.06, 0.075, 0.8, { at: [0, 0.43, z], rot: [-sg * 0.06, 0, 0], c: { y: [shade(wood, 0.2), lighten(wood, 0.1)] } }, 8);
    h.ball(0.08, { at: [0, 0.87, z + sg * 0.04], c: lighten(wood, 0.18) }, 7);
    h.hoop(0.045, 0.014, { at: [0, 0.74, z - sg * 0.02], rot: [0, Math.PI / 2, 0], c: GOLD }, 8, 5);
  }
  // the woven body: a banana-shaped plump strip, gathered at the ends
  const path: [number, number, number][] = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8, z = (t - 0.5) * 2 * 0.54;
    path.push([0, 0.7 - Math.sin(t * Math.PI) * 0.4, z]);
  }
  s.add(sausage(path, t => 0.05 + 0.27 * Math.pow(Math.sin(Math.PI * t), 0.3), 0.07, 10, 12), { c: bandsZ(cloth, lighten(cloth, 0.28), 0.1) });
  // ropes from the gathered ends to the hooks
  for (const sg of [-1, 1]) {
    s.tube([[0, 0.7, sg * 0.55], [0, 0.73, sg * 0.57], [0, 0.76, sg * (pz - 0.02)]], 0.014, { c: '#E9C98F' }, 4, 4);
  }
  // fringe along the sides
  for (let i = 1; i < 8; i += 1) {
    if (i % 2 === 0) continue;
    const t = i / 8, z = (t - 0.5) * 2 * 0.54, w = 0.05 + 0.27 * Math.pow(Math.sin(Math.PI * t), 0.3);
    const y = 0.7 - Math.sin(t * Math.PI) * 0.4;
    for (const sx of [-1, 1]) bead(s, { at: [sx * (w + 0.015), y - 0.03, z], s: [0.016, 0.04, 0.016], c: grad(fringe, 0.1) }, 5, 4);
  }
  // pillow
  puff(s, [0, 0.47, -0.24], [0.2, 0.07, 0.13], grad2(lighten(cloth, 0.45), 0.1, 0.1), { rot: [-0.2, 0, 0.1] });
  return { hard: h, soft: s, thumb: { y: 0.5 } };
}

// ───────────────────────────── tables ─────────────────────────────

/** Square table with a drawer and a big knob. Top at exactly 0.5. c0 wood, c1 top. */
function table(p: Params): Model {
  const wood = colorP(p, 'c0', '#E6A877'), top = colorP(p, 'c1', '#FFE9B8');
  const h = new Geo();
  const u = usable(2) / 2;
  lbox(h, usable(2), 0.075, usable(2), { at: [0, 0.4605, 0], c: { y: [shade(top, 0.28), lighten(top, 0.08)] } }, 0.032);
  pbox(h, 0.8, 0.004, 0.8, { at: [0, 0.498, 0], c: lighten(top, 0.2) });
  lbox(h, 0.78, 0.09, 0.78, { at: [0, 0.38, 0], c: grad(wood, 0.2) }, 0.03);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    leg(h, x * (u - 0.1), z * (u - 0.1), 0.38, 0.062, wood);
    h.ball(0.07, { at: [x * (u - 0.1), 0.02, z * (u - 0.1)], s: [1, 0.5, 1], c: shade(wood, 0.3) }, 6);
  }
  // drawer with a fat knob (hero)
  lbox(h, 0.4, 0.075, 0.03, { at: [0, 0.385, 0.4], c: lighten(wood, 0.18) }, 0.014);
  knob(h, [0, 0.385, 0.425], 0.036, '#FFD25E');
  return { hard: h, thumb: { y: 0.3 } };
}

/** Round table on a fat pedestal with a painted flower on the top (top at exactly 0.5). */
function tableRound(p: Params): Model {
  const wood = colorP(p, 'c0', '#E6A877'), top = colorP(p, 'c1', '#FFE9B8');
  const h = new Geo();
  const R = 0.42;
  h.cyl(R, R, 0.07, { at: [0, 0.463, 0], c: { y: [shade(top, 0.22), lighten(top, 0.06)] } }, 22);
  h.ring(R, 0.04, { at: [0, 0.462, 0], s: [1, 0.9, 1], c: lighten(top, 0.05) }, 22, 6);
  h.lathe([[0.0, 0.0], [0.3, 0.0], [0.31, 0.04], [0.2, 0.08], [0.085, 0.16], [0.075, 0.26], [0.1, 0.34], [0.22, 0.42], [0.22, 0.43]], { c: { y: [shade(wood, 0.2), lighten(wood, 0.04)] } }, 14);
  // flower inlay, flat on the top
  const fl = lighten(top, 0.38), fc = mix(top, wood, 0.55);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    h.disc(0.1, { at: [Math.cos(a) * 0.14, 0.4995, Math.sin(a) * 0.14], s: [1, 1, 1], c: fl }, 10);
  }
  h.disc(0.075, { at: [0, 0.5, 0], c: fc }, 12);
  h.ring(0.32, 0.012, { at: [0, 0.5, 0], s: [1, 0.3, 1], c: lighten(wood, 0.1) }, 24, 4);
  return { hard: h, thumb: { y: 0.3 } };
}

/** Desk 1.5 x 1: drawer pedestal on the left with fat knobs, two legs on the right. Top at 0.58. */
function desk(p: Params): Model {
  const wood = colorP(p, 'c0', '#E6A877'), dr = colorP(p, 'c1', '#FFC9A3'), kn = colorP(p, 'c2', '#FFD25E');
  const h = new Geo();
  const W = usable(3), D = usable(2);
  lbox(h, W, 0.075, D, { at: [0, 0.5405, 0], c: { y: [shade(wood, 0.28), lighten(wood, 0.1)] } }, 0.032);
  pbox(h, W - 0.12, 0.004, D - 0.12, { at: [0, 0.578, 0], c: lighten(wood, 0.2) });
  // pedestal
  lbox(h, 0.46, 0.46, D - 0.14, { at: [-W / 2 + 0.26, 0.28, -0.0], c: grad(wood, 0.2) }, 0.04);
  for (let i = 0; i < 2; i++) {
    const y = 0.2 + i * 0.2;
    lbox(h, 0.4, 0.17, 0.03, { at: [-W / 2 + 0.26, y, 0.41], c: grad2(dr, 0.14, 0.1) }, 0.015);
    knob(h, [-W / 2 + 0.26, y, 0.43], 0.04, kn);
  }
  // legs on the right and a back panel
  for (const z of [-0.34, 0.34]) leg(h, W / 2 - 0.1, z, 0.5, 0.065, wood);
  lbox(h, W - 0.58, 0.2, 0.04, { at: [0.2, 0.43, -D / 2 + 0.07], c: grad(wood, 0.25) }, 0.015);
  return { hard: h, thumb: { y: 0.3 } };
}

/** Low tea table with a lacy doily; top at exactly 0.3. c0 wood, c1 doily. */
function teaTable(p: Params): Model {
  const wood = colorP(p, 'c0', '#E6A877'), cloth = colorP(p, 'c1', '#FFF6E4');
  const h = new Geo(), s = new Geo();
  const W = usable(2);
  lbox(h, W, 0.07, W, { at: [0, 0.23, 0], c: { y: [shade(wood, 0.22), lighten(wood, 0.1)] } }, 0.035);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    h.cyl(0.065, 0.09, 0.2, { at: [x * 0.34, 0.1, z * 0.34], c: grad(wood, 0.25) }, 8);
  }
  // doily: a round lace mat with a scalloped edge and a rose ring
  s.cyl(0.33, 0.33, 0.03, { at: [0, 0.2855, 0], c: { y: [shade(cloth, 0.12), lighten(cloth, 0.02)] } }, 20);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    bead(s, { at: [Math.cos(a) * 0.33, 0.2855, Math.sin(a) * 0.33], s: [0.065, 0.015, 0.065], c: cloth }, 7, 3);
  }
  s.disc(0.22, { at: [0, 0.3005, 0], c: mix(cloth, '#FF9CC0', 0.4) }, 18);
  s.disc(0.17, { at: [0, 0.3008, 0], c: lighten(cloth, 0.12) }, 18);
  heart5(s, 0.14, 0.012, { at: [0, 0.302, 0], rot: [-Math.PI / 2, 0, 0], c: mix(cloth, '#FF9CC0', 0.6) });
  return { hard: h, soft: s, thumb: { y: 0.2 } };
}

/** Bedside cabinet with one drawer and a big round knob; top at exactly 0.45. */
function nightstand(p: Params): Model {
  const wood = colorP(p, 'c0', '#E6A877'), dr = colorP(p, 'c1', '#FFC9A3');
  const h = new Geo();
  const W = usable(1);
  lbox(h, W, 0.06, W, { at: [0, 0.42, 0], c: { y: [shade(wood, 0.26), lighten(wood, 0.1)] } }, 0.028);
  lbox(h, 0.36, 0.34, 0.34, { at: [0, 0.22, -0.0], c: grad(wood, 0.2) }, 0.035);
  for (const x of [-1, 1]) for (const z of [-1, 1]) h.cyl(0.045, 0.058, 0.1, { at: [x * 0.14, 0.05, z * 0.14], c: grad(wood, 0.3) }, 6);
  lbox(h, 0.3, 0.14, 0.03, { at: [0, 0.3, 0.172], c: grad2(dr, 0.14, 0.1) }, 0.014);
  lbox(h, 0.3, 0.1, 0.03, { at: [0, 0.14, 0.172], c: grad2(dr, 0.14, 0.1) }, 0.014);
  knob(h, [0, 0.3, 0.192], 0.04, '#FFD25E');
  return { hard: h, thumb: { y: 0.25 } };
}

/** Table made of a log slice: bark ring, growth rings, a stub of branch and moss. Top at 0.42. */
function logTable(p: Params): Model {
  const bark = colorP(p, 'c0', '#9A6B4F'), wood = colorP(p, 'c1', '#F0C48F');
  const h = new Geo(), s = new Geo();
  const R = 0.42;
  h.lathe([[0.0, 0.0], [0.34, 0.0], [0.4, 0.04], [R, 0.1], [R - 0.02, 0.22], [R + 0.01, 0.32], [R - 0.01, 0.39], [R - 0.03, 0.416], [0.0, 0.416]],
    { c: { fn: (q, nn, t) => (nn.y > 0.9 ? mix(wood, '#FFFFFF', 0.0) : mix(shade(bark, 0.14), mix(bark, '#FFD9B0', 0.16), Math.min(1, t * 1.1)).multiplyScalar(0.98 + 0.04 * Math.sin(Math.atan2(q.z, q.x) * 7))) } }, 24);
  // growth rings (flat discs, each a hair above the last)
  const ringC = [shade(wood, 0.1), lighten(wood, 0.14), shade(wood, 0.1), lighten(wood, 0.18), shade(wood, 0.16)];
  const rr = [0.355, 0.29, 0.22, 0.15, 0.07];
  for (let i = 0; i < rr.length; i++) h.disc(rr[i], { at: [0, 0.4165 + i * 0.0006, 0], c: ringC[i] }, 18);
  h.disc(0.37, { at: [0, 0.4162, 0], c: lighten(wood, 0.04) }, 18);
  // a small branch stub with a cut face
  h.cyl(0.07, 0.085, 0.12, { at: [0.35, 0.22, 0.2], rot: [0.0, 0.0, -1.3], c: grad(bark, 0.3) }, 8);
  h.disc(0.065, { at: [0.405, 0.236, 0.2], rot: [0, 0, -1.3], c: wood }, 8);
  // moss and a tiny sprout
  for (const [x, z, r] of [[-0.22, 0.34, 0.1], [-0.33, 0.24, 0.085], [-0.1, 0.38, 0.07]]) puff(s, [x, 0.04, z], [r, r * 0.6, r], { y: ['#4FAE7B', '#9BE08A'] }, {}, 7, 4);
  s.tube([[-0.26, 0.08, 0.3], [-0.26, 0.18, 0.3]], 0.012, { c: '#4FAE7B' }, 3, 4);
  puff(s, [-0.3, 0.2, 0.3], [0.05, 0.02, 0.03], '#7FD494', { rot: [0, 0, 0.5] }, 6, 4);
  puff(s, [-0.22, 0.2, 0.3], [0.05, 0.02, 0.03], '#7FD494', { rot: [0, 0, -0.5] }, 6, 4);
  return { hard: h, soft: s, thumb: { y: 0.25 } };
}

// ───────────────────────────── seats ─────────────────────────────

/** Chair with a heart-cut backrest and a plump cushion: seat top about 0.32. c0 wood, c1 cushion. */
function chair(p: Params): Model {
  const wood = colorP(p, 'c0', '#E6A877'), cu = colorP(p, 'c1', '#FF9CC0');
  const h = new Geo(), s = new Geo();
  lbox(h, 0.38, 0.06, 0.38, { at: [0, 0.255, 0.0], c: grad(wood, 0.2) }, 0.025);
  for (const x of [-1, 1]) for (const z of [-1, 1]) leg(h, x * 0.15, z * 0.15, 0.24, 0.048, wood, 7);
  // backrest: arched panel with a heart hole
  const back = heartHole(panelShape(0.38, 0.46, 0.19, 0.03), 0.14, 0, 0.3);
  ext(h, back, 0.055, { at: [0, 0.28, -0.185], rot: [-0.06, 0, 0], c: { y: [shade(wood, 0.2), lighten(wood, 0.1)] } }, 0.016, 4);
  // cushion on the seat (nothing else on it)
  lbox(s, 0.35, 0.085, 0.33, { at: [0, 0.3, 0.02], c: { y: [shade(cu, 0.12), lighten(cu, 0.16)] } }, 0.04);
  return { hard: h, soft: s, thumb: { y: 0.3 } };
}

/** Round pouf with lobes and a big button on top: about 0.32 high. */
function pouf(p: Params): Model {
  const cloth = colorP(p, 'c0', '#C9B4F4'), btn = colorP(p, 'c1', '#FFD25E');
  const s = new Geo();
  s.turned([[0.0, 0.0], [0.15, 0.0], [0.205, 0.05], [0.22, 0.15], [0.2, 0.25], [0.14, 0.305], [0.06, 0.3], [0.0, 0.275]],
    { c: { fn: (q, _n, t) => mix(shade(cloth, 0.24 * (1 - t) + (Math.sin(Math.atan2(q.z, q.x) * 6) > 0 ? 0 : 0.07)), lighten(cloth, 0.16), t * t * 0.6) } }, 12, 2);
  // sewn band at the waist
  s.ring(0.21, 0.014, { at: [0, 0.14, 0], s: [1, 1, 1], c: lighten(cloth, 0.3) }, 14, 4);
  s.ball(0.045, { at: [0, 0.285, 0], s: [1, 0.55, 1], c: { y: [shade(btn, 0.1), lighten(btn, 0.1)] } }, 8);
  return { soft: s, thumb: { y: 0.15 } };
}

/** Fat armchair with rolled arms and tufted buttons. c0 fabric, c1 cushion, c2 feet. */
function armchair(p: Params): Model {
  const cloth = colorP(p, 'c0', '#A8DDF5'), cu = colorP(p, 'c1', '#FFE9B8'), feet = colorP(p, 'c2', '#C9976B');
  const h = new Geo(), s = new Geo();
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    h.cyl(0.055, 0.07, 0.1, { at: [x * 0.34, 0.05, z * 0.36], c: grad(feet, 0.25) }, 7);
  }
  const body = grad(cloth, 0.26);
  lbox(s, 0.64, 0.17, 0.72, { at: [0, 0.165, 0.05], c: body }, 0.07);
  lbox(s, 0.94, 0.62, 0.27, { at: [0, 0.49, -0.325], rot: [-0.05, 0, 0], c: { y: [shade(cloth, 0.28), lighten(cloth, 0.06)] } }, 0.12);
  for (const x of [-1, 1]) {
    lbox(s, 0.23, 0.24, 0.7, { at: [x * 0.355, 0.2, 0.07], c: { y: [shade(cloth, 0.28), lighten(cloth, 0.04)] } }, 0.07);
    s.capsule(0.115, 0.48, { at: [x * 0.355, 0.33, 0.07], rot: [Math.PI / 2, 0, 0], c: { y: [shade(cloth, 0.12), lighten(cloth, 0.14)] } }, 8);
  }
  lbox(s, 0.56, 0.11, 0.56, { at: [0, 0.295, 0.1], c: { y: [shade(cu, 0.12), lighten(cu, 0.16)] } }, 0.05);
  // tufted buttons on the back
  for (const [x, y] of [[-0.2, 0.58], [0.2, 0.58], [0, 0.46], [-0.2, 0.34], [0.2, 0.34]] as const) {
    s.ball(0.032, { at: [x, y, -0.185], s: [1, 1, 0.6], c: lighten(cu, 0.0) }, 6);
  }
  return { hard: h, soft: s, thumb: { y: 0.4 } };
}

/** Two-seat sofa with rolled arms, seat cushions and a heart pillow. c0 fabric, c1 cushions, c2 feet. */
function sofa(p: Params): Model {
  const cloth = colorP(p, 'c0', '#FF9CC0'), cu = colorP(p, 'c1', '#FFF6E4'), feet = colorP(p, 'c2', '#C9976B');
  const h = new Geo(), s = new Geo();
  for (const x of [-1, 1]) for (const z of [-1, 1]) h.cyl(0.055, 0.07, 0.1, { at: [x * 0.6, 0.05, z * 0.36], c: grad(feet, 0.25) }, 7);
  lbox(s, 1.0, 0.17, 0.72, { at: [0, 0.165, 0.05], c: grad(cloth, 0.26) }, 0.07);
  lbox(s, 1.44, 0.62, 0.27, { at: [0, 0.49, -0.325], rot: [-0.05, 0, 0], c: { y: [shade(cloth, 0.28), lighten(cloth, 0.06)] } }, 0.12);
  for (const x of [-1, 1]) {
    lbox(s, 0.23, 0.24, 0.7, { at: [x * 0.605, 0.2, 0.07], c: { y: [shade(cloth, 0.28), lighten(cloth, 0.04)] } }, 0.07);
    s.capsule(0.115, 0.48, { at: [x * 0.605, 0.33, 0.07], rot: [Math.PI / 2, 0, 0], c: { y: [shade(cloth, 0.12), lighten(cloth, 0.14)] } }, 10);
  }
  for (const x of [-1, 1]) lbox(s, 0.49, 0.11, 0.56, { at: [x * 0.255, 0.295, 0.1], c: { y: [shade(cu, 0.12), lighten(cu, 0.16)] } }, 0.05);
  // stitched tufts on the back
  for (const x of [-0.5, -0.25, 0, 0.25, 0.5]) s.ball(0.028, { at: [x, 0.55, -0.185], s: [1, 1, 0.6], c: lighten(cloth, 0.2) }, 6);
  // heart pillow leaning in the left back corner
  heart5(s, 0.3, 0.1, { at: [-0.4, 0.56, -0.16], rot: [-0.25, 0.2, 0.15], c: grad2(cu, 0.1, 0.1) });
  return { hard: h, soft: s, thumb: { y: 0.4 } };
}

/** Big squashy beanbag with a dimple in the middle and a carry loop. c0 fabric. */
function beanbag(p: Params): Model {
  const cloth = colorP(p, 'c0', '#FF9E8A');
  const s = new Geo();
  const f: Paint = { y: [shade(cloth, 0.3), lighten(cloth, 0.12)] };
  puff(s, [0, 0.16, 0.0], [0.45, 0.17, 0.45], f, {}, 12, 7);
  // lobes around the dimple, taller at the back
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.2;
    const x = Math.sin(a) * 0.26, z = Math.cos(a) * 0.26 - 0.02;
    const tall = z < -0.1 ? 1.45 : z < 0.1 ? 1.15 : 0.95;
    puff(s, [x, 0.22 + 0.04 * tall, z], [0.2, 0.13 * tall, 0.2], { y: [shade(cloth, 0.2), lighten(cloth, 0.14 + 0.05 * tall)] }, {}, 9, 6);
  }
  // carry loop
  s.tube([[-0.07, 0.42, -0.3], [-0.07, 0.52, -0.34], [0.07, 0.52, -0.34], [0.07, 0.42, -0.3]], 0.025, { c: shade(cloth, 0.24) }, 8, 5);
  return { soft: s, thumb: { y: 0.28 } };
}

/** Rocking chair on two curved runners, cushion on the seat. c0 wood, c1 cushion. Seat about 0.3. */
function rocker(p: Params): Model {
  const wood = colorP(p, 'c0', '#E6A877'), cu = colorP(p, 'c1', '#FFC9A3');
  const h = new Geo(), s = new Geo();
  const rx = 0.16;
  // runners
  for (const x of [-rx, rx]) {
    const path: [number, number, number][] = [];
    for (let i = 0; i <= 8; i++) { const t = (i / 8) * 2 - 1; path.push([x, 0.045 + t * t * 0.13, t * 0.4]); }
    h.tube(path, 0.036, { c: grad(wood, 0.25) }, 10, 6);
  }
  // legs from the runners to the seat
  for (const x of [-rx, rx]) {
    h.cyl(0.036, 0.042, 0.2, { at: [x, 0.15, 0.2], c: grad(wood, 0.2) }, 6);
    h.cyl(0.036, 0.042, 0.2, { at: [x, 0.15, -0.16], c: grad(wood, 0.2) }, 6);
  }
  lbox(h, 0.37, 0.06, 0.4, { at: [0, 0.26, 0.0], c: grad(wood, 0.2) }, 0.025);
  // back: two posts, a mid slat, a top rail with ball ends (tilted back)
  const tilt = -0.2;
  const grp = new Geo();
  for (const x of [-0.15, 0.15]) lbox(grp, 0.07, 0.58, 0.065, { at: [x, 0.28, 0], c: grad(wood, 0.2) }, 0.022);
  lbox(grp, 0.34, 0.14, 0.05, { at: [0, 0.2, 0], c: grad(wood, 0.16) }, 0.02);
  lbox(grp, 0.4, 0.09, 0.055, { at: [0, 0.55, 0], c: grad2(wood, 0.16, 0.1) }, 0.026);
  for (const x of [-0.2, 0.2]) grp.ball(0.04, { at: [x, 0.55, 0], c: lighten(wood, 0.18) }, 7);
  puff(grp, [0, 0.36, 0.045], [0.12, 0.1, 0.03], { y: [shade(cu, 0.12), lighten(cu, 0.18)] }, {}, 9, 6);
  h.merge(grp, { at: [0, 0.28, -0.17], rot: [tilt, 0, 0] });
  lbox(s, 0.34, 0.085, 0.34, { at: [0, 0.3, 0.04], c: { y: [shade(cu, 0.12), lighten(cu, 0.16)] } }, 0.04);
  return { hard: h, soft: s, thumb: { y: 0.4 } };
}

/** Mushroom stool: flat spotty cap on a chubby stem. c0 cap, c1 dots, c2 stem. */
function mushroomStool(p: Params): Model {
  const cap = colorP(p, 'c0', '#FF9E8A'), dot = colorP(p, 'c1', '#FFF6E4'), stem = colorP(p, 'c2', '#FFE9B8');
  const h = new Geo(), s = new Geo();
  h.turned([[0.0, 0.0], [0.13, 0.0], [0.115, 0.06], [0.09, 0.15], [0.085, 0.22], [0.1, 0.28]], { c: { y: [shade(stem, 0.3), lighten(stem, 0.04)] } }, 10, 2);
  const cx = 0.0, cy = 0.27, r = 0.22, ry = 0.1;
  // cap: slightly tilted flat dome
  const capG = new Geo();
  capG.ball(r, { at: [0, 0, 0], s: [1, ry / r, 1], c: { y: [shade(cap, 0.18), lighten(cap, 0.14)] } }, 14);
  capG.disc(r * 0.97, { at: [0, -0.012, 0], rot: [Math.PI, 0, 0], c: shade(stem, 0.2) }, 14);
  s.merge(capG, { at: [cx, cy, 0], rot: [0.04, 0, 0.04] });
  // spots
  const spots: [number, number, number][] = [[0, 0, 0.06], [0.11, -0.06, 0.045], [-0.1, -0.09, 0.05], [-0.04, 0.12, 0.04], [0.12, 0.1, 0.038], [-0.16, 0.04, 0.03]];
  for (const [x, z, sr] of spots) {
    const y = ry * Math.sqrt(Math.max(0.05, 1 - (x * x + z * z) / (r * r)));
    const q = new THREE.Vector3(x, y, z).applyEuler(new THREE.Euler(0.04, 0, 0.04));
    s.ball(sr, { at: [q.x, cy + q.y - 0.004, q.z], s: [1, 0.3, 1], rot: [0.04, 0, 0.04], c: dot }, 7);
  }
  return { hard: h, soft: s, thumb: { y: 0.2 } };
}

/** Floor cushion with a contrast border, tassels and a button. c0 fabric, c1 trim. */
function cushion(p: Params): Model {
  const cloth = colorP(p, 'c0', '#C9B4F4'), trim = colorP(p, 'c1', '#FFE27A');
  const s = new Geo();
  lbox(s, 0.42, 0.11, 0.42, { at: [0, 0.055, 0], rot: [0, 0.05, 0], c: { y: [shade(trim, 0.2), lighten(trim, 0.1)] } }, 0.045);
  puff(s, [0, 0.085, 0], [0.16, 0.04, 0.16], { y: [shade(cloth, 0.1), lighten(cloth, 0.2)] }, { rot: [0, 0.05, 0] }, 8, 5);
  s.ball(0.034, { at: [0, 0.122, 0], s: [1, 0.55, 1], c: lighten(trim, 0.0) }, 7);
  for (const x of [-1, 1]) for (const z of [-1, 1]) s.ball(0.032, { at: [x * 0.2, 0.05, z * 0.2], c: lighten(trim, 0.1) }, 6);
  return { soft: s, thumb: { y: 0.08, zoom: 0.8 } };
}

// ───────────────────────────── storage ─────────────────────────────

/** Tall bookshelf with leaning books and a star on top. c0 wood, c1 + c2 books. */
function bookshelf(p: Params): Model {
  const wood = colorP(p, 'c0', '#E6A877'), b1 = colorP(p, 'c1', '#FF9CC0'), b2 = colorP(p, 'c2', '#A8DDF5');
  const h = new Geo();
  const W = usable(2), D = usable(1);
  const bay = W - 0.14;
  for (const x of [-1, 1]) lbox(h, 0.07, 1.26, D, { at: [x * (W / 2 - 0.035), 0.65, 0], c: grad(wood, 0.2) }, 0.03);
  for (const y of [0.05, 0.37, 0.69, 1.01, 1.27]) lbox(h, W, 0.06, D, { at: [0, y, 0], c: grad2(wood, 0.15, 0.1) }, 0.026);
  pbox(h, bay, 1.2, 0.02, { at: [0, 0.66, -D / 2 + 0.02], c: shade(wood, 0.42) });
  for (const x of [-1, 1]) for (const z of [-1, 1]) h.ball(0.045, { at: [x * (W / 2 - 0.05), 0.02, z * (D / 2 - 0.05)], c: shade(wood, 0.3) }, 6);
  star5(h, 0.075, 0.07, { at: [0, 1.325, -0.0], rot: [0, 0, 0.1], c: '#FFE27A' });
  // books
  const cols = [b1, b2, mix(b1, b2, 0.5), mix(b1, '#FFE27A', 0.5), mix(b2, '#FFFFFF', 0.45), mix(b1, '#FFFFFF', 0.4), mix(b2, '#B6ECC4', 0.5)];
  const rows: { y: number; bk: [number, number, number][]; lean?: number }[] = [
    { y: 0.08, bk: [[0.07, 0.22, 0], [0.08, 0.2, 1], [0.065, 0.24, 2], [0.075, 0.19, 3], [0.07, 0.22, 4]], lean: 0.3 },
    { y: 0.4, bk: [[0.08, 0.23, 5], [0.07, 0.2, 0], [0.07, 0.24, 6], [0.075, 0.2, 1]], lean: 0.25 },
    { y: 0.72, bk: [[0.07, 0.21, 2], [0.08, 0.24, 3], [0.07, 0.2, 4], [0.07, 0.23, 1], [0.07, 0.19, 5], [0.075, 0.22, 0]], lean: 0.28 },
    { y: 1.04, bk: [[0.07, 0.19, 6], [0.075, 0.17, 2], [0.07, 0.18, 5]], lean: 0.2 },
  ];
  rows.forEach((row, ri) => {
    const side = ri % 2 === 0 ? -1 : 1; // books bunched on alternating sides
    let x = side * (bay / 2 - 0.01);
    row.bk.forEach(([bw, bh, ci], i) => {
      const c = cols[ci % cols.length];
      x -= side * bw / 2;
      pbox(h, bw, bh, D - 0.12, { at: [x, row.y + bh / 2 + 0.03 - 0.0, 0.02], c: { fn: (q, nn, t) => (nn.y > 0.7 ? new THREE.Color(CREAM) : mix(shade(c, 0.12 * (1 - t)), c, 0.5).multiplyScalar(1)) } });
      x -= side * (bw / 2 + 0.004);
      void i;
    });
    // one leaning book at the end of the row
    const lc = cols[(ri * 2 + 3) % cols.length];
    const lx = x - side * 0.1;
    pbox(h, 0.07, 0.22, D - 0.12, { at: [lx, row.y + 0.14, 0.02], rot: [0, 0, side * -(row.lean ?? 0.25) * -1], c: lc });
  });
  // a plush bear peeking on the top shelf
  const bx = 0.28, by = 1.04;
  h.ball(0.07, { at: [bx, by + 0.1, 0.0], c: '#D9A878' }, 8);
  h.ball(0.03, { at: [bx - 0.06, by + 0.16, 0.0], c: '#D9A878' }, 6);
  h.ball(0.03, { at: [bx + 0.06, by + 0.16, 0.0], c: '#D9A878' }, 6);
  h.ball(0.05, { at: [bx, by + 0.09, 0.05], s: [1, 0.8, 0.5], c: '#FFE9B8' }, 6);
  h.ball(0.014, { at: [bx - 0.03, by + 0.12, 0.062], c: INK }, 5);
  h.ball(0.014, { at: [bx + 0.03, by + 0.12, 0.062], c: INK }, 5);
  return { hard: h, thumb: { y: 0.65, zoom: 1.2 } };
}

/** Three-drawer dresser with giant knobs; top at exactly 0.6. c0 wood, c1 drawers, c2 knobs. */
function dresser(p: Params): Model {
  const wood = colorP(p, 'c0', '#E6A877'), dr = colorP(p, 'c1', '#FFC9A3'), kn = colorP(p, 'c2', '#FFD25E');
  const h = new Geo();
  const W = usable(2), D = usable(1);
  lbox(h, W, 0.06, D, { at: [0, 0.57, 0], c: { y: [shade(wood, 0.26), lighten(wood, 0.12)] } }, 0.028);
  lbox(h, W - 0.04, 0.47, D - 0.1, { at: [0, 0.31, 0], c: grad(wood, 0.2) }, 0.04);
  for (const x of [-1, 1]) for (const z of [-1, 1]) h.cyl(0.05, 0.065, 0.1, { at: [x * (W / 2 - 0.08), 0.05, z * (D / 2 - 0.08)], c: grad(wood, 0.3) }, 7);
  for (let i = 0; i < 3; i++) {
    const y = 0.15 + i * 0.145;
    lbox(h, W - 0.12, 0.125, 0.032, { at: [0, y + 0.07, 0.176], c: grad2(dr, 0.14, 0.1) }, 0.015);
    for (const x of [-0.2, 0.2]) knob(h, [x, y + 0.07, 0.2], 0.03, kn);
  }
  return { hard: h, thumb: { y: 0.3 } };
}

/** Wardrobe with two doors with calado hearts and fat knobs. c0 body, c1 doors, c2 knobs. */
function wardrobe(p: Params): Model {
  const wood = colorP(p, 'c0', '#D99A7A'), dr = colorP(p, 'c1', '#FFEBD2'), kn = colorP(p, 'c2', '#FFD25E');
  const h = new Geo();
  const W = usable(2), D = usable(1);
  lbox(h, W - 0.02, 1.22, D - 0.06, { at: [0, 0.7, 0], c: grad(wood, 0.22) }, 0.05);
  lbox(h, W, 0.1, D, { at: [0, 1.35, 0], c: grad2(wood, 0.12, 0.14) }, 0.045);
  for (const x of [-1, 1]) for (const z of [-1, 1]) h.cyl(0.055, 0.07, 0.1, { at: [x * (W / 2 - 0.09), 0.05, z * (D / 2 - 0.08)], c: grad(wood, 0.3) }, 7);
  const dw = (W - 0.1) / 2 - 0.012;
  for (const sg of [-1, 1]) {
    const x = sg * (dw / 2 + 0.012);
    // dark lining that shows through the heart
    heart5(h, 0.16, 0.02, { at: [x, 0.98, 0.19], c: shade(wood, 0.62) });
    const door = heartHole(panelShape(dw, 1.04, 0.14, 0.05), 0.15, 0, 0.78);
    ext(h, door, 0.045, { at: [x, 0.22, 0.19], c: { y: [shade(dr, 0.18), lighten(dr, 0.06)] } }, 0.014, 4);
    knob(h, [x - sg * 0.04, 0.62, 0.2], 0.034, kn);
  }
  pbox(h, 0.012, 1.0, 0.02, { at: [0, 0.74, 0.205], c: shade(wood, 0.4) });
  return { hard: h, thumb: { y: 0.7, zoom: 1.2 } };
}

/** Toy chest with its lid ajar, a plush ear and a ball peeking out. c0 chest, c1 lid, c2 straps. */
function toyChest(p: Params): Model {
  const body = colorP(p, 'c0', '#FF9CC0'), lid = colorP(p, 'c1', '#A8DDF5'), fit = colorP(p, 'c2', '#FFD25E');
  const h = new Geo(), s = new Geo();
  const W = usable(2), D = usable(1);
  lbox(h, W, 0.3, D, { at: [0, 0.15, 0], c: grad(body, 0.24) }, 0.07);
  for (const x of [-0.27, 0.27]) lbox(h, 0.07, 0.31, D, { at: [x, 0.15, 0], c: fit }, 0.03);
  pbox(h, W - 0.08, 0.02, D - 0.08, { at: [0, 0.3, 0], c: shade(body, 0.55) });
  for (const x of [-1, 1]) for (const z of [-1, 1]) h.ball(0.03, { at: [x * (W / 2 - 0.05), 0.27, z * (D / 2 - 0.05)], c: fit }, 5);
  // lid, hinged at the back and lifted
  const l = new Geo();
  lbox(l, W, 0.11, D, { at: [0, 0.055, D / 2], c: { y: [shade(lid, 0.2), lighten(lid, 0.12)] } }, 0.05);
  for (const x of [-0.27, 0.27]) lbox(l, 0.075, 0.12, D, { at: [x, 0.055, D / 2], c: fit }, 0.035);
  star5(l, 0.1, 0.03, { at: [0, 0.115, D / 2], rot: [-Math.PI / 2, 0, 0.2], c: fit });
  l.ball(0.035, { at: [0, 0.05, D - 0.04], c: fit }, 6);
  h.merge(l, { at: [0, 0.31, -D / 2], rot: [-0.22, 0, 0] });
  h.ball(0.04, { at: [0, 0.22, D / 2 - 0.01], s: [1, 1, 0.5], c: fit }, 6);
  // toys peeking out
  puff(s, [-0.2, 0.34, 0.0], [0.11, 0.1, 0.1], { y: ['#E8486E', '#FF9E8A'] }, {}, 8, 5);
  pbox(s, 0.22, 0.02, 0.025, { at: [-0.2, 0.345, 0.095], c: '#FFFFFF' });
  puff(s, [0.17, 0.34, 0.02], [0.095, 0.1, 0.085], '#D9A878', {}, 8, 5);
  puff(s, [0.12, 0.45, 0.02], [0.03, 0.05, 0.025], '#D9A878', { rot: [0, 0, 0.3] }, 6, 4);
  puff(s, [0.22, 0.45, 0.02], [0.03, 0.05, 0.025], '#D9A878', { rot: [0, 0, -0.3] }, 6, 4);
  puff(s, [0.17, 0.38, 0.09], [0.04, 0.03, 0.02], '#FFE9B8', {}, 6, 4);
  lbox(s, 0.1, 0.1, 0.1, { at: [0.0, 0.34, 0.08], rot: [0.1, 0.5, 0.1], c: '#FFE27A' }, 0.03);
  return { hard: h, soft: s, thumb: { y: 0.3 } };
}

/** Cube shelf 2 x 2 with fabric boxes; top at exactly 0.7. c0 wood, c1 boxes. */
function cubeShelf(p: Params): Model {
  const wood = colorP(p, 'c0', '#E6A877'), bx = colorP(p, 'c1', '#B6ECC4');
  const h = new Geo(), s = new Geo();
  const W = usable(2), D = usable(1);
  const t = 0.06;
  const ix = (W - t * 3) / 2;
  lbox(h, W, t, D, { at: [0, 0.67, 0], c: { y: [shade(wood, 0.26), lighten(wood, 0.12)] } }, 0.028);
  lbox(h, W, t, D, { at: [0, 0.03, 0], c: grad(wood, 0.3) }, 0.028);
  lbox(h, W, t, D - 0.01, { at: [0, 0.35, 0], c: grad2(wood, 0.2, 0.1) }, 0.028);
  for (const x of [-1, 1]) lbox(h, t, 0.64, D, { at: [x * (W / 2 - t / 2), 0.35, 0], c: grad(wood, 0.2) }, 0.028);
  lbox(h, t, 0.64, D, { at: [0, 0.35, 0], c: grad(wood, 0.2) }, 0.028);
  pbox(h, W - 0.06, 0.6, 0.02, { at: [0, 0.35, -D / 2 + 0.02], c: shade(wood, 0.4) });
  // fabric boxes in three of the four cubes, the fourth holds a small ball
  const col2 = [bx, mix(bx, '#FF9CC0', 0.55), mix(bx, '#FFE27A', 0.5)];
  const cells: [number, number, number][] = [[-1, 0, 0], [1, 0, 1], [-1, 1, 2]];
  for (const [cx, cy, ci] of cells) {
    const x = cx * (ix / 2 + t / 2), y = cy === 0 ? 0.2 : 0.51;
    const c = col2[ci];
    lbox(s, ix - 0.02, 0.2, D - 0.03, { at: [x, y, 0.01], c: grad2(c, 0.2, 0.08) }, 0.05);
    pbox(s, ix - 0.07, 0.014, 0.01, { at: [x, y + 0.07, D / 2 - 0.0], c: lighten(c, 0.4) });
    s.hoop(0.032, 0.012, { at: [x, y + 0.01, D / 2 + 0.012], c: mix(c, '#7B63B8', 0.45) }, 8, 5);
  }
  puff(s, [ix / 2 + t / 2, 0.45, 0.0], [0.09, 0.09, 0.09], { y: ['#E8486E', '#FF9E8A'] }, {}, 8, 5);
  for (const x of [-1, 1]) for (const z of [-1, 1]) bead(h, { at: [x * (W / 2 - 0.04), 0.0, z * (D / 2 - 0.04)], s: [0.03, 0.012, 0.03], c: shade(wood, 0.3) }, 5, 3);
  return { hard: h, soft: s, thumb: { y: 0.4 } };
}

/** Open treasure chest overflowing with coins and pearls. c0 wood, c1 fittings, c2 treasure. */
function treasureChest(p: Params): Model {
  const wood = colorP(p, 'c0', '#C9976B'), fit = colorP(p, 'c1', '#FFD25E'), gold = colorP(p, 'c2', '#FFE27A');
  const h = new Geo(), s = new Geo();
  const W = usable(2), D = usable(1);
  lbox(h, W, 0.24, D, { at: [0, 0.12, 0], c: grad(wood, 0.28) }, 0.06);
  for (const x of [-0.29, 0.29]) lbox(h, 0.075, 0.25, D, { at: [x, 0.12, 0], c: grad2(fit, 0.2, 0.05) }, 0.03);
  lbox(h, W - 0.04, 0.05, D - 0.04, { at: [0, 0.23, 0], c: shade(wood, 0.5) }, 0.02);
  // lock plate
  h.cyl(0.05, 0.05, 0.03, { at: [0, 0.16, D / 2 - 0.012], rot: [Math.PI / 2, 0, 0], c: fit }, 10);
  h.ball(0.014, { at: [0, 0.165, D / 2 + 0.002], c: INK }, 5);
  // lid standing open at the back: an arch panel with straps
  const lidShape = panelShape(W - 0.06, 0.3, 0.3, 0.05);
  ext(h, lidShape, 0.06, { at: [0, 0.22, -D / 2 + 0.04], rot: [-0.1, 0, 0], c: { y: [shade(wood, 0.2), lighten(wood, 0.1)] } }, 0.02, 3);
  for (const x of [-0.29, 0.29]) lbox(h, 0.075, 0.29, 0.07, { at: [x, 0.37, -D / 2 + 0.043], rot: [-0.1, 0, 0], c: fit }, 0.03);
  // treasure heap
  puff(s, [0, 0.27, 0.02], [0.38, 0.13, 0.17], { y: [shade(gold, 0.25), lighten(gold, 0.1)] }, {}, 10, 6);
  const coinC = [gold, lighten(gold, 0.35), mix(gold, '#FFAA5C', 0.45)];
  const rnd: [number, number, number, number, number][] = [
    [-0.3, 0.3, 0.1, 1.2, 0.3], [-0.16, 0.37, 0.1, 1.0, -0.4], [-0.02, 0.39, 0.1, 1.3, 0.5], [0.13, 0.38, 0.11, 1.1, -0.2],
    [0.27, 0.33, 0.1, 1.25, 0.6], [-0.08, 0.35, 0.16, 0.5, 0.2], [0.18, 0.34, 0.15, 0.4, -0.5], [-0.24, 0.33, 0.14, 0.45, 0.0],
  ];
  rnd.forEach(([x, y, z, rx, ry], i) => {
    s.cyl(0.062, 0.062, 0.02, { at: [x, y, z], rot: [rx, ry, 0.2 * i], c: { y: [shade(coinC[i % 3], 0.1), lighten(coinC[i % 3], 0.25)] } }, 8);
  });
  for (const [x, y, z, c] of [[-0.3, 0.27, 0.13, '#FFFFFF'], [0.2, 0.3, 0.13, '#FDFBFF'], [0.34, 0.27, 0.07, '#FFFFFF'], [-0.08, 0.37, 0.15, '#FDFBFF'], [0.04, 0.29, 0.16, '#FFFFFF']] as const) {
    bead(s, { at: [x, y, z], s: 0.042, c: { y: [shade(c, 0.12), c] } }, 7, 5);
  }
  // star emblem on the inside of the lid
  star5(h, 0.09, 0.03, { at: [0, 0.4, -D / 2 + 0.085], rot: [-0.1, 0, 0], c: fit });
  // gem
  s.ball(0.055, { at: [-0.04, 0.4, 0.04], s: [0.9, 1.1, 0.9], c: '#FF9CC0', flat: true }, 6);
  void heartShape; void roundRect; void starShape; void WOOD; void WOOD_D; void WOOD_L; void grad2; void lighten; void shade;
  return { hard: h, soft: s, thumb: { y: 0.25, zoom: 0.9 } };
}

defineModels({
  fu_bed: bed, fu_bed_cloud: bedCloud, fu_bed_canopy: bedCanopy, fu_bed_shell: bedShell, fu_hammock: hammock,
  fu_table: table, fu_table_round: tableRound, fu_desk: desk, fu_tea_table: teaTable, fu_nightstand: nightstand, fu_log_table: logTable,
  fu_chair: chair, fu_pouf: pouf, fu_armchair: armchair, fu_sofa: sofa, fu_beanbag: beanbag, fu_rocker: rocker,
  fu_mushroom_stool: mushroomStool, fu_cushion: cushion,
  fu_bookshelf: bookshelf, fu_dresser: dresser, fu_wardrobe: wardrobe, fu_toy_chest: toyChest, fu_cube_shelf: cubeShelf, fu_treasure_chest: treasureChest,
});
