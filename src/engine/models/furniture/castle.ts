/**
 * Cuarto de Castillo: six shapes for a storybook castle room. Same toy look as the rest of the
 * furniture (plump, bevelled, one hero detail each); gold trims are part of the shape, the colour
 * slots are the cloth, the stone and the jewels. Front = +z, footprint w x d cells of 0.5; the wall
 * piece has its back on z = 0 and y = 0 at its middle.
 * Moving parts (`dyn`): the mirror's stars, the candle stars, the dragon's wing and its sleepy bubble.
 */
import * as THREE from 'three';
import { Geo, type Paint, type V3 } from '../../kit/geo';
import { MAT } from '../../kit/material';
import { mix, type ColorLike } from '../../kit/palette';
import { defineModels, type Dyn, type Model, type Params } from '../types';
import { CREAM, GOLD, INK, TAU, bead, blossom, colorP, grad, grad2, lbox, lighten, shade } from '../props/common';
import { ext, gloss, heart5, panelShape, puff, star5 } from './big_parts';
import { BLUSH, ellipseShape } from './small_parts';

const PI = Math.PI;
const GOLD_P: Paint = { y: [shade(GOLD, 0.16), lighten(GOLD, 0.22)] };

/** Cloth that hangs in folds: a turned shape whose radius waves around it. */
export function folds(g: Geo, ctrl: [number, number][], n: number, amp: number, o: { at: V3; s?: V3; rot?: V3 }, c: ColorLike, seg = 32): void {
  const curve = new THREE.CatmullRomCurve3(ctrl.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'catmullrom', 0.4);
  const pts = curve.getPoints(ctrl.length * 3).map(p => new THREE.Vector2(Math.max(0.001, p.x), p.y));
  const geo = new THREE.LatheGeometry(pts, seg), pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const deep = shade(c, 0.24), pale = lighten(c, 0.16);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), k = 1 + amp * Math.cos(Math.atan2(z, x) * n);
    pos.setXYZ(i, x * k, pos.getY(i), z * k);
  }
  geo.computeVertexNormals();
  g.add(geo, { ...o, c: { fn: (p, _n, t) => mix(deep, pale, Math.min(1, Math.max(0, 0.42 + 0.42 * Math.cos(Math.atan2(p.z, p.x) * n) + 0.16 * t))) } });
}

/** A gold crown standing on y = 0: band, five points with pearls, jewels all around. */
function crown(g: Geo, r: number, at: V3, jewel: ColorLike, o: { rot?: V3; points?: number } = {}): void {
  const c = new Geo(), n = o.points ?? 5;
  c.lathe([[r * 0.94, 0], [r * 1.03, 0.004], [r * 1.05, r * 0.42], [r * 0.97, r * 0.42], [r * 0.94, 0]], { c: GOLD_P }, 24);
  c.ring(r * 1.01, r * 0.085, { at: [0, r * 0.05, 0], c: lighten(GOLD, 0.18) }, 24, 6);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, x = Math.sin(a), z = Math.cos(a);
    c.cone(r * 0.34, r * 0.72, { at: [x * r * 1.02, r * 0.66, z * r * 1.02], rot: [0.12 * z, a, -0.12 * x], s: [1, 1, 0.42], c: GOLD_P }, 8);
    bead(c, { at: [x * r * 1.1, r * 1.05, z * r * 1.1], s: r * 0.135, c: { y: [shade(CREAM, 0.05), '#FFFDF6'] } }, 8, 6);
    bead(c, { at: [x * r * 1.07, r * 0.25, z * r * 1.07], rot: [0, a, 0], s: [r * 0.12, r * 0.14, r * 0.07], c: { y: [shade(jewel, 0.12), lighten(jewel, 0.3)] } }, 7, 5);
  }
  g.merge(c, { at, rot: o.rot });
}

/** Round pointed roof with a soft skirt of tiles and a little gold ball. */
function towerRoof(g: Geo, r: number, h: number, at: V3, c: ColorLike): void {
  g.lathe([[0, 0.012], [r * 0.9, 0.012], [r * 1.22, -0.012], [r * 1.26, 0.014], [r * 1.02, h * 0.18], [r * 0.6, h * 0.5], [r * 0.24, h * 0.84], [0.004, h]], { at, c: { y: [shade(c, 0.16), lighten(c, 0.16)] } }, 18);
  g.ring(r * 1.16, r * 0.075, { at: [at[0], at[1] + 0.004, at[2]], c: GOLD_P }, 18, 5);
  bead(g, { at: [at[0], at[1] + h + r * 0.1, at[2]], s: r * 0.2, c: GOLD_P }, 8, 6);
}

/** A round turret of pale stone: a few raised stones, battlement ring on top. */
function turret(g: Geo, r: number, h: number, at: V3, stone: ColorLike, face = 0): void {
  g.lathe([[0, 0], [r * 1.18, 0], [r * 1.2, 0.05], [r * 1.02, 0.075], [r * 0.98, h * 0.5], [r, h - 0.05], [r * 1.16, h - 0.02], [r * 1.18, h], [0, h]], { at, c: { y: [shade(stone, 0.17), lighten(stone, 0.16)] } }, 18);
  // stones that stand out, on the side that shows
  for (const [a, y, w] of [[-0.75, 0.26, 0.26], [0.5, 0.2, 0.32], [0.05, 0.44, 0.3], [-0.95, 0.62, 0.24], [0.85, 0.6, 0.26], [-0.25, 0.8, 0.28]] as const) {
    const b = face + a;
    bead(g, { at: [at[0] + Math.sin(b) * r * 0.985, at[1] + y * h, at[2] + Math.cos(b) * r * 0.985], rot: [0, b, 0], s: [r * w * 1.15, r * 0.17, r * 0.09], c: lighten(stone, 0.3) }, 7, 4);
  }
}

/** A fat scalloped edge: half rounds hanging in a row from `x0` to `x1`. */
function scallops(g: Geo, n: number, x0: number, x1: number, y: number, z: number, c: ColorLike, trim: ColorLike, ry = 0): void {
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const x = x0 + w * (i + 0.5), p = new THREE.Vector3(x, 0, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry);
    puff(g, [p.x, y, p.z], [w * 0.54, w * 0.52, 0.03], grad(c, 0.12), { rot: [0, ry, 0] }, 9, 6);
    puff(g, [p.x, y - w * 0.44, p.z], [w * 0.13, w * 0.13, 0.026], trim, { rot: [0, ry, 0] }, 6, 4);
  }
}

// ───────────────────────────── bed ─────────────────────────────

/** Castle bed 2 x 3: two turrets hold a half-round canopy whose curtains fall to the sides; the foot is a battlement. */
function bedCastle(p: Params): Model {
  const stone = colorP(p, 'c0', '#E6DCEF'), cloth = colorP(p, 'c1', '#C9B4F4'), quilt = colorP(p, 'c2', '#FF9CC0');
  const h = new Geo(), s = new Geo();
  const TX = 0.375, TZ = -0.6;
  // the two tall turrets with their roofs and flags
  for (const x of [-TX, TX]) {
    turret(h, 0.098, 1.12, [x, 0, TZ], stone, 0.12 * Math.sign(-x));
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + 0.3; lbox(h, 0.05, 0.05, 0.034, { at: [x + Math.sin(a) * 0.1, 1.135, TZ + Math.cos(a) * 0.1], rot: [0, a, 0], c: lighten(stone, 0.2) }, 0.012); }
    towerRoof(h, 0.1, 0.27, [x, 1.17, TZ], quilt);
    // a small lit window
    ext(h, panelShape(0.06, 0.1, 0.03, 0.008), 0.02, { at: [x, 0.9, TZ + 0.095], c: '#FFE9A8', glow: 0.9 }, 0.006, 4);
  }
  // headboard: a padded arch in the cloth colour with a gold edge
  ext(h, panelShape(0.7, 0.86, 0.35, 0.03), 0.05, { at: [0, 0.14, TZ - 0.02], c: GOLD_P }, 0.02, 8);
  ext(s, panelShape(0.62, 0.79, 0.31, 0.03), 0.06, { at: [0, 0.16, TZ + 0.012], c: { y: [shade(cloth, 0.16), lighten(cloth, 0.24)] } }, 0.022, 8);
  for (const [x, y] of [[-0.17, 0.6], [0, 0.6], [0.17, 0.6], [-0.085, 0.72], [0.085, 0.72]] as const) bead(s, { at: [x, y, TZ + 0.045], s: [0.016, 0.016, 0.009], c: GOLD }, 7, 5);
  // canopy: half a tent that comes out from the turrets
  const dome = new Geo();
  dome.lathe([[0.36, 0], [0.385, 0.015], [0.36, 0.07], [0.25, 0.16], [0.11, 0.235], [0.0, 0.26]], { c: { fn: (q, _n, t) => mix(shade(cloth, 0.12), lighten(cloth, 0.3), Math.min(1, t * 0.7 + (Math.cos(Math.atan2(q.z, q.x) * 16) > 0 ? 0.3 : 0))) } }, 48);
  dome.disc(0.36, { at: [0, 0.004, 0], rot: [PI, 0, 0], c: shade(cloth, 0.22) }, 24);
  s.merge(dome, { at: [0, 1.06, -0.37], s: [1, 1, 0.92] });
  for (let i = 0; i < 9; i++) {
    const a = -PI / 2 - 0.22 + (i / 8) * (PI + 0.44), x = Math.sin(a) * 0.372, z = -0.37 + Math.cos(a) * 0.342;
    puff(s, [x, 1.045, z], [0.068, 0.062, 0.026], grad(i % 2 ? quilt : cloth, 0.12), { rot: [0, a, 0] }, 9, 6);
    puff(s, [x * 1.02, 0.988, z * 1.0 + 0.006], [0.015, 0.015, 0.015], GOLD, {}, 6, 4);
  }
  s.ring(0.375, 0.017, { at: [0, 1.085, -0.37], s: [1, 1, 0.92], c: GOLD_P }, 32, 6);
  crown(h, 0.082, [0, 1.3, -0.37], quilt);
  // curtains: full at the top, tied to the side, open again below
  for (const sx of [-1, 1]) {
    folds(s, [[0.012, 0], [0.085, -0.02], [0.092, -0.2], [0.05, -0.47], [0.04, -0.53], [0.062, -0.62], [0.092, -0.82], [0.088, -0.86], [0.01, -0.86]], 7, 0.14, { at: [sx * 0.395, 1.05, -0.24], s: [0.84, 1, 0.92] }, cloth);
    s.ring(0.046, 0.017, { at: [sx * 0.395, 0.52, -0.24], c: GOLD_P }, 14, 6);
    puff(s, [sx * 0.395 - sx * 0.028, 0.515, -0.2], [0.032, 0.024, 0.016], quilt, { rot: [0, 0, 0.5] }, 8, 5);
    puff(s, [sx * 0.395 + sx * 0.022, 0.515, -0.198], [0.032, 0.024, 0.016], quilt, { rot: [0, 0, -0.5] }, 8, 5);
    bead(s, { at: [sx * 0.395, 0.515, -0.187], s: 0.014, c: GOLD }, 6, 5);
  }
  // frame and the battlement at the foot, between two low turrets
  lbox(h, 0.88, 0.16, 1.32, { at: [0, 0.13, 0.02], c: grad2(stone, 0.18, 0.06) }, 0.04);
  lbox(h, 0.72, 0.3, 0.075, { at: [0, 0.2, 0.665], c: grad2(stone, 0.16, 0.12) }, 0.025);
  for (let i = 0; i < 4; i++) lbox(h, 0.11, 0.085, 0.075, { at: [-0.24 + i * 0.16, 0.375, 0.665], c: lighten(stone, 0.16) }, 0.022);
  for (const [x, y, w] of [[-0.22, 0.25, 0.05], [0.24, 0.17, 0.055], [-0.1, 0.14, 0.05], [0.12, 0.29, 0.045]] as const) bead(h, { at: [x, y, 0.703], s: [w, 0.018, 0.008], c: lighten(stone, 0.32) }, 7, 4);
  for (const x of [-0.385, 0.385]) { turret(h, 0.07, 0.44, [x, 0, 0.645], stone, 0.1 * Math.sign(x)); towerRoof(h, 0.072, 0.17, [x, 0.45, 0.645], quilt); }
  heart5(h, 0.12, 0.03, { at: [0, 0.21, 0.708], c: quilt });
  // mattress, quilt with a gold hem, two pillows
  lbox(s, 0.8, 0.16, 1.24, { at: [0, 0.27, 0.02], c: grad(CREAM, 0.1) }, 0.06);
  lbox(s, 0.87, 0.24, 0.72, { at: [0, 0.31, 0.24], c: grad2(quilt, 0.2, 0.06) }, 0.09);
  lbox(s, 0.85, 0.065, 0.18, { at: [0, 0.432, -0.13], c: lighten(quilt, 0.45) }, 0.03);
  for (const sx of [-1, 1]) scallops(s, 5, -0.6, 0.12, 0.225, sx * 0.43, lighten(quilt, 0.14), GOLD, PI / 2);
  for (const [x, z, r] of [[-0.24, 0.08, 0.034], [0.24, 0.08, 0.034], [-0.24, 0.42, 0.034], [0.24, 0.42, 0.034]] as const) star5(s, r, 0.014, { at: [x, 0.434, z], rot: [-PI / 2, 0, 0.2], c: GOLD });
  ext(s, ellipseShape(0.14, 0.14), 0.02, { at: [0, 0.432, 0.25], rot: [-PI / 2, 0, 0], c: lighten(quilt, 0.4) }, 0.008, 12);
  star5(s, 0.09, 0.03, { at: [0, 0.444, 0.25], rot: [-PI / 2, 0, 0], c: GOLD });
  puff(s, [0, 0.43, -0.42], [0.31, 0.11, 0.15], grad2('#FFF9EC', 0.12, 0.1), { rot: [0.22, 0, 0] }, 14, 9);
  puff(s, [0, 0.47, -0.3], [0.18, 0.085, 0.095], grad2(cloth, 0.12, 0.24), { rot: [0.3, 0, 0] }, 12, 8);
  gloss(s, [-0.05, 0.545, -0.31], [0.07, 0.016, 0.03], lighten(cloth, 0.2));
  return { hard: h, soft: s, thumb: { yaw: 0.5, zoom: 1.02 } };
}

// ───────────────────────────── throne ─────────────────────────────

/** Cushion throne 2 x 2: a heap of plump cushions inside a gold frame with a crown on top. */
function throne(p: Params): Model {
  const velvet = colorP(p, 'c0', '#E86A9E'), cush = colorP(p, 'c1', '#C9B4F4'), jewel = colorP(p, 'c2', '#6FD3D8');
  const h = new Geo(), s = new Geo();
  // feet, base, a step at the front
  for (const x of [-0.31, 0.31]) for (const z of [-0.27, 0.25]) { bead(h, { at: [x, 0.045, z], s: [0.062, 0.05, 0.062], c: GOLD_P }, 10, 7); }
  lbox(h, 0.8, 0.14, 0.72, { at: [0, 0.15, -0.01], c: GOLD_P }, 0.05);
  lbox(h, 0.66, 0.075, 0.02, { at: [0, 0.15, 0.352], c: grad(velvet, 0.1) }, 0.01);
  for (const x of [-0.2, 0, 0.2]) bead(h, { at: [x, 0.15, 0.364], s: [0.026, 0.026, 0.014], c: { y: [shade(jewel, 0.1), lighten(jewel, 0.35)] } }, 8, 6);
  // tall back: gold arch, padded velvet with buttons
  const back = (w: number, hh: number): THREE.Shape => {
    const sh = new THREE.Shape(), x = w / 2;
    sh.moveTo(-x * 0.88, 0); sh.lineTo(x * 0.88, 0);
    sh.bezierCurveTo(x * 1.02, hh * 0.4, x * 1.12, hh * 0.68, x * 0.98, hh * 0.8);
    sh.bezierCurveTo(x * 0.8, hh * 0.95, x * 0.42, hh * 0.86, 0, hh);
    sh.bezierCurveTo(-x * 0.42, hh * 0.86, -x * 0.8, hh * 0.95, -x * 0.98, hh * 0.8);
    sh.bezierCurveTo(-x * 1.12, hh * 0.68, -x * 1.02, hh * 0.4, -x * 0.88, 0);
    return sh;
  };
  ext(h, back(0.74, 0.86), 0.09, { at: [0, 0.16, -0.33], rot: [-0.05, 0, 0], c: GOLD_P }, 0.03, 7);
  ext(s, back(0.6, 0.74), 0.08, { at: [0, 0.2, -0.29], rot: [-0.05, 0, 0], c: { y: [shade(velvet, 0.18), lighten(velvet, 0.14)] } }, 0.03, 7);
  for (const [x, y] of [[-0.15, 0.58], [0.15, 0.58], [0, 0.68], [-0.15, 0.78], [0.15, 0.78], [0, 0.48]] as const) {
    bead(s, { at: [x, y, -0.262 - (y - 0.4) * 0.05], s: [0.021, 0.021, 0.012], c: lighten(velvet, 0.42) }, 8, 5);
  }
  for (const x of [-0.345, 0.345]) bead(h, { at: [x, 0.87, -0.36], s: [0.055, 0.055, 0.05], c: GOLD_P }, 14, 10);
  crown(h, 0.1, [0, 1.0, -0.36], jewel, { rot: [0.04, 0, 0] });
  // arms: soft rolls that end in a gold curl
  for (const sx of [-1, 1]) {
    s.capsule(0.068, 0.42, { at: [sx * 0.345, 0.47, -0.05], rot: [PI / 2, 0, 0], c: { y: [shade(velvet, 0.06), lighten(velvet, 0.12)] } }, 12);
    lbox(h, 0.075, 0.22, 0.42, { at: [sx * 0.345, 0.31, -0.06], c: GOLD_P }, 0.03);
    bead(h, { at: [sx * 0.345, 0.47, 0.232], s: [0.078, 0.078, 0.034], c: GOLD_P }, 14, 8);
    bead(h, { at: [sx * 0.345, 0.47, 0.262], s: [0.035, 0.035, 0.014], c: { y: [shade(jewel, 0.1), lighten(jewel, 0.35)] } }, 9, 6);
    lbox(h, 0.08, 0.27, 0.07, { at: [sx * 0.345, 0.32, 0.2], c: GOLD_P }, 0.03);
  }
  // the heap: a big seat cushion, a second one a little turned, and two small ones against the back
  const cushion = (w: number, d: number, t: number, at: V3, rot: V3, c: ColorLike, tas: ColorLike): void => {
    const k = new Geo();
    // a square pillow: a ball squared off, thin at the corners
    const geo = new THREE.SphereGeometry(1, 28, 14), pos = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), r = Math.hypot(x, z) || 1e-6, a = Math.atan2(z, x);
      const sq = Math.pow(Math.abs(Math.cos(a)) ** 4 + Math.abs(Math.sin(a)) ** 4, -0.25), q = 1 + (sq - 1) * r;
      pos.setXYZ(i, (x * q * w) / 2, (y * t) / 2 * (1 - 0.32 * Math.max(0, sq - 1) * 5 * r * 0.5), (z * q * d) / 2);
    }
    geo.computeVertexNormals();
    k.add(geo, { c: { y: [shade(c, 0.2), lighten(c, 0.16)] } });
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      bead(k, { at: [x * w * 0.408, -0.002, z * d * 0.408], s: 0.017, c: tas }, 8, 6);
      k.cone(0.017, 0.045, { at: [x * w * 0.425, -0.024, z * d * 0.425], rot: [z * 0.3, 0, -x * 0.3], c: { y: [shade(tas, 0.1), lighten(tas, 0.2)] } }, 7);
    }
    s.merge(k, { at, rot });
  };
  cushion(0.62, 0.6, 0.17, [0, 0.29, 0.01], [0, 0, 0], cush, GOLD);
  cushion(0.54, 0.5, 0.14, [0.01, 0.385, 0.03], [0, 0.16, 0], lighten(velvet, 0.34), GOLD);
  cushion(0.3, 0.3, 0.13, [-0.16, 0.52, -0.17], [1.15, 0.15, 0.12], lighten(cush, 0.22), GOLD);
  cushion(0.28, 0.28, 0.13, [0.16, 0.51, -0.17], [1.15, -0.2, -0.1], lighten(jewel, 0.3), GOLD);
  star5(s, 0.055, 0.016, { at: [0.148, 0.55, -0.102], rot: [-0.42, -0.2, 0.1], c: GOLD });
  s.heart(0.09, 0.016, { at: [-0.148, 0.555, -0.102], rot: [-0.42, 0.15, -0.1], c: velvet });
  return { hard: h, soft: s, thumb: { yaw: 0.45 } };
}

// ───────────────────────────── magic mirror ─────────────────────────────

/** Four-point sparkle facing +z. */
function sparkle(g: Geo, r: number, at: V3, c: ColorLike, glow = 1): void {
  const sh = new THREE.Shape();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + PI / 2, q = i % 2 ? r * 0.3 : r; if (i) sh.lineTo(Math.cos(a) * q, Math.sin(a) * q); else sh.moveTo(Math.cos(a) * q, Math.sin(a) * q); }
  ext(g, sh, 0.012, { at, c, glow }, 0.004, 2);
}

/** Standing mirror 2 x 1 whose glass is a small sky: stars drift up in it and a ray of light goes by. */
function mirrorMagic(p: Params): Model {
  const frame = colorP(p, 'c0', '#FFD25E'), sky = colorP(p, 'c1', '#A8DDF5'), gem = colorP(p, 'c2', '#FF9CC0');
  const h = new Geo(), s = new Geo();
  const CY = 0.73, RX = 0.265, RY = 0.42, FZ = -0.01;
  const fp: Paint = { y: [shade(frame, 0.18), lighten(frame, 0.2)] };
  // feet: two curls and a bar
  for (const x of [-1, 1]) {
    h.taper([[x * 0.3, 0.3, 0], [x * 0.33, 0.16, 0.02], [x * 0.36, 0.05, 0.07], [x * 0.4, 0.035, 0.13]], t => 0.036 - t * 0.008, { c: fp }, 12, 10);
    h.taper([[x * 0.33, 0.16, 0], [x * 0.35, 0.07, -0.07], [x * 0.38, 0.032, -0.14]], t => 0.03 - t * 0.006, { c: fp }, 10, 10);
    bead(h, { at: [x * 0.405, 0.043, 0.135], s: 0.042, c: fp }, 10, 8);
    // side posts with a knob: the mirror turns on them
    h.cyl(0.026, 0.034, 0.5, { at: [x * 0.335, 0.5, 0], c: fp }, 12);
    bead(h, { at: [x * 0.335, 0.785, 0], s: 0.045, c: fp }, 12, 8);
    bead(h, { at: [x * 0.335, 0.785, 0.034], s: [0.022, 0.022, 0.016], c: { y: [shade(gem, 0.08), lighten(gem, 0.35)] } }, 8, 6);
  }
  h.capsule(0.026, 0.56, { at: [0, 0.2, 0], rot: [0, 0, PI / 2], c: fp }, 10);
  heart5(h, 0.1, 0.035, { at: [0, 0.215, 0.026], c: gem });
  // oval frame: a fat ring, a fine inner ring, beads all around
  h.hoop(1, 0.13, { at: [0, CY, FZ], s: [RX, RY, 0.36], c: fp }, 44, 10);
  h.hoop(1, 0.045, { at: [0, CY, FZ + 0.035], s: [RX * 0.9, RY * 0.935, 0.3], c: lighten(frame, 0.42) }, 40, 6);
  bead(h, { at: [0, CY, FZ - 0.02], s: [RX * 0.98, RY * 0.99, 0.03], c: shade(frame, 0.14) }, 28, 8);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + 0.196; bead(h, { at: [Math.sin(a) * RX * 1.005, CY + Math.cos(a) * RY * 1.005, FZ + 0.045], s: [0.0135, 0.0135, 0.01], c: lighten(frame, 0.45) }, 6, 4); }
  // curls and flowers around it, a crown on top
  for (const x of [-1, 1]) {
    h.taper([[x * 0.06, CY + RY + 0.02, 0], [x * 0.16, CY + RY + 0.035, 0.01], [x * 0.235, CY + RY - 0.02, 0.01], [x * 0.235, CY + RY - 0.075, 0.01], [x * 0.19, CY + RY - 0.075, 0.015]], t => 0.024 * (1 - t * 0.45), { c: fp }, 18, 8);
    h.taper([[x * 0.05, CY - RY - 0.01, 0.01], [x * 0.14, CY - RY - 0.005, 0.015], [x * 0.2, CY - RY + 0.045, 0.015], [x * 0.17, CY - RY + 0.085, 0.02]], t => 0.021 * (1 - t * 0.45), { c: fp }, 14, 8);
  }
  crown(h, 0.075, [0, CY + RY + 0.035, 0], gem);
  for (const [x, y, r] of [[-0.215, CY - 0.27, 0.05], [-0.17, CY - 0.345, 0.036], [0.215, CY + 0.265, 0.045]] as const) {
    const b = new Geo(); blossom(b, [0, 0, 0], gem, r);
    s.merge(b, { at: [x, y, FZ + 0.055], rot: [PI / 2, 0, 0] });
  }
  for (const [x, y, a] of [[-0.262, CY - 0.21, 0.5], [-0.13, CY - 0.395, -0.9], [0.17, CY + 0.32, 0.9], [0.255, CY + 0.2, -0.3]] as const) puff(s, [x, y, FZ + 0.05], [0.017, 0.036, 0.01], '#7FD494', { rot: [0, 0, a] }, 7, 5);

  // the glass: a sky that goes from deep to pale, with soft clouds at the bottom
  const deep = mix(sky, '#9B84DC', 0.62), pale = lighten(sky, 0.55);
  bead(h, { at: [0, CY, FZ + 0.012], s: [RX * 0.9, RY * 0.93, 0.02], c: { fn: q => { const t = Math.min(1, Math.max(0, (q.y / 1 + 1) / 2)); return mix(mix(gem, '#FFF6E4', 0.5), mix(sky, deep, Math.max(0, t * 1.6 - 0.6)), Math.min(1, t * 1.7)); } }, glow: 0.45 }, 40, 24);
  const dyn = (): Dyn => {
    const grp = new THREE.Group();
    const Z = FZ + 0.036;
    // a slanted ray of light that crosses the glass, kept inside the oval by shrinking at its sides
    const rg = new Geo();
    rg.quad(0.07, 0.5, { at: [0, 0, 0], c: '#FFFFFF', glow: 1 });
    rg.quad(0.022, 0.5, { at: [0.075, 0, 0], c: '#FFFFFF', glow: 1 });
    const ray = new THREE.Mesh(rg.build(), MAT.gauze);
    ray.renderOrder = 2; ray.rotation.z = -0.42; ray.position.set(0, CY, Z); ray.castShadow = false;
    grp.add(ray);
    // stars that climb and twinkle
    const sg = new Geo(); sparkle(sg, 0.05, [0, 0, 0], '#FFF8D8', 1.6);
    const sg2 = new Geo(); sparkle(sg2, 0.05, [0, 0, 0], pale, 1.6);
    const ga = sg.build(), gb = sg2.build();
    const stars = Array.from({ length: 9 }, (_, i) => {
      const m = new THREE.Mesh(i % 3 === 1 ? gb : ga, MAT.soft);
      m.castShadow = false; grp.add(m);
      return { m, x: Math.sin(i * 2.4) * 0.17, ph: (i * 0.618) % 1, k: 0.55 + ((i * 7) % 5) * 0.17 };
    });
    const step = (t: number): void => {
      const u = ((t * 0.16 + 0.42) % 1) * 2 - 1, x = u * RX * 1.05;
      ray.position.x = x * 0.8;
      const open = Math.max(0.001, 1 - (Math.abs(x) / (RX * 0.86)) ** 2);
      ray.scale.set(Math.min(1, open * 1.6), Math.sqrt(open) * 1.05, 1);
      for (const st of stars) {
        const v = (t * 0.055 + st.ph) % 1, y = (v * 2 - 1) * RY * 0.84, half = RX * 0.78 * Math.sqrt(Math.max(0, 1 - (y / (RY * 0.92)) ** 2));
        st.m.position.set(Math.max(-half, Math.min(half, st.x + Math.sin(t * 0.7 + st.ph * 9) * 0.02)), CY + y, Z + 0.004);
        st.m.scale.setScalar(Math.max(0.05, st.k * (0.72 + 0.28 * Math.sin(t * 2.6 + st.ph * 30)) * Math.min(1, v * 7, (1 - v) * 7)));
        st.m.rotation.z = Math.sin(t * 0.9 + st.ph * 12) * 0.3;
      }
    };
    step(0);
    return { obj: grp, update: (_dt, t) => step(t) };
  };
  return { hard: h, soft: s, dyn, thumb: { yaw: 0.3 } };
}

// ───────────────────────────── candelabra ─────────────────────────────

/** Tall candle holder 1 x 1 with five candles that carry a star instead of a flame. */
function candelabra(p: Params): Model {
  const metal = colorP(p, 'c0', '#F5C542'), wax = colorP(p, 'c1', '#FFF6E4'), star = colorP(p, 'c2', '#FFE27A');
  const h = new Geo();
  const mp: Paint = { y: [shade(metal, 0.2), lighten(metal, 0.2)] };
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + PI; bead(h, { at: [Math.sin(a) * 0.13, 0.026, Math.cos(a) * 0.13], s: [0.036, 0.028, 0.036], c: mp }, 9, 6); }
  h.turned([[0, 0.03], [0.155, 0.03], [0.165, 0.05], [0.13, 0.075], [0.06, 0.1], [0.034, 0.15], [0.03, 0.22], [0.055, 0.262], [0.034, 0.305], [0.024, 0.42], [0.024, 0.52], [0.05, 0.57], [0.062, 0.6], [0.04, 0.64], [0.024, 0.68], [0.022, 0.78], [0.04, 0.82], [0, 0.83]], { c: mp }, 20, 3);
  bead(h, { at: [0, 0.6, 0.058], s: [0.024, 0.024, 0.014], c: { y: [shade(star, 0.1), lighten(star, 0.4)] }, glow: 0.6 }, 8, 6);
  const tips: V3[] = [[0, 0.83, 0]];
  const arms: [number, number, number][] = [[PI / 2, 0.19, 0.76], [-PI / 2, 0.19, 0.76], [0.0, 0.165, 0.66], [PI, 0.165, 0.7]];
  for (const [a, r, y] of arms) {
    const x = Math.sin(a), z = Math.cos(a);
    h.taper([[x * 0.02, 0.6, z * 0.02], [x * r * 0.5, 0.535, z * r * 0.5], [x * r * 0.96, 0.575, z * r * 0.96], [x * r, y, z * r]], () => 0.0155, { c: mp }, 16, 8, false);
    tips.push([x * r, y, z * r]);
  }
  const heights = [0.13, 0.1, 0.085, 0.075, 0.12];
  const tops: V3[] = tips.map(([x, y, z], i) => {
    const hh = heights[i]!;
    h.turned([[0, -0.004], [0.022, -0.004], [0.05, 0.014], [0.054, 0.024], [0.042, 0.024], [0, 0.018]], { at: [x, y, z], c: mp }, 14, 2);
    h.turned([[0, 0], [0.026, 0], [0.027, hh * 0.6], [0.025, hh], [0.015, hh + 0.004], [0, hh]], { at: [x, y + 0.018, z], c: { y: [shade(wax, 0.12), lighten(wax, 0.3)] } }, 12, 2);
    // a drop of wax
    bead(h, { at: [x + 0.02, y + 0.018 + hh * 0.72, z + 0.017], s: [0.009, 0.024, 0.009], c: lighten(wax, 0.35) }, 6, 5);
    return [x, y + 0.018 + hh, z];
  });
  const dyn = (): Dyn => {
    const grp = new THREE.Group();
    const g = new Geo();
    star5(g, 0.05, 0.026, { at: [0, 0.052, 0], c: { y: [mix(star, '#FFAA5C', 0.35), lighten(star, 0.4)] }, glow: 2 });
    const geo = g.build();
    const flames = tops.map(([x, y, z], i) => {
      const m = new THREE.Mesh(geo, MAT.soft);
      m.position.set(x, y, z); m.castShadow = false; grp.add(m);
      return { m, y, ph: i * 1.7 };
    });
    const step = (t: number): void => {
      for (const f of flames) {
        f.m.rotation.set(0, 0.4 + Math.sin(t * 0.8 + f.ph) * 0.45, Math.sin(t * 2.1 + f.ph) * 0.1);
        f.m.scale.setScalar(1 + Math.sin(t * 3.1 + f.ph * 2) * 0.09);
        f.m.position.y = f.y + 0.004 + Math.sin(t * 1.7 + f.ph) * 0.006;
      }
    };
    step(0);
    return { obj: grp, update: (_dt, t) => step(t) };
  };
  return { hard: h, dyn, thumb: { yaw: 0.35 } };
}

// ───────────────────────────── shield ─────────────────────────────

/** Shield of the island on the wall, 2 x 1: a palm, the lighthouse and the sea, two pennants behind and a ribbon. */
function shield(p: Params): Model {
  const field = colorP(p, 'c0', '#A8DDF5'), edge = colorP(p, 'c1', '#F5C542'), cloth = colorP(p, 'c2', '#FF9CC0');
  const h = new Geo(), s = new Geo();
  const sh = (k: number): THREE.Shape => {
    const q = new THREE.Shape();
    q.moveTo(0, 0.33 * k);
    q.bezierCurveTo(0.09 * k, 0.29 * k, 0.17 * k, 0.285 * k, 0.262 * k, 0.32 * k);
    q.bezierCurveTo(0.3 * k, 0.1 * k, 0.27 * k, -0.18 * k, 0, -0.35 * k);
    q.bezierCurveTo(-0.27 * k, -0.18 * k, -0.3 * k, 0.1 * k, -0.262 * k, 0.32 * k);
    q.bezierCurveTo(-0.17 * k, 0.285 * k, -0.09 * k, 0.29 * k, 0, 0.33 * k);
    return q;
  };
  // crossed poles with pennants
  for (const x of [-1, 1]) {
    h.capsule(0.014, 0.84, { at: [0, 0.0, 0.022 + (x > 0 ? 0.012 : 0)], rot: [0, 0, -x * 0.82], c: { y: [shade('#D9B48A', 0.14), lighten('#D9B48A', 0.12)] } }, 8);
    bead(h, { at: [x * 0.325, 0.303, 0.03], s: 0.026, c: GOLD_P }, 8, 6);
    const fl = new THREE.Shape();
    fl.moveTo(0, 0); fl.lineTo(0, -0.17); fl.bezierCurveTo(x * 0.06, -0.15, x * 0.09, -0.13, x * 0.165, -0.115); fl.bezierCurveTo(x * 0.1, -0.05, x * 0.06, -0.01, 0, 0);
    ext(s, fl, 0.018, { at: [x * 0.292, 0.285, 0.04], rot: [0, 0, -x * 0.35], c: { y: [shade(cloth, 0.14), lighten(cloth, 0.16)] } }, 0.006, 4);
  }
  // shield: thick gold edge, field, a lighter inner line
  ext(h, sh(1), 0.06, { at: [0, 0.01, 0.055], c: { y: [shade(edge, 0.18), lighten(edge, 0.2)] } }, 0.022, 8);
  ext(h, sh(0.86), 0.03, { at: [0, 0.012, 0.082], c: { y: [mix(field, '#FFF6E4', 0.35), lighten(field, 0.12)] } }, 0.01, 8);
  for (const [x, y] of [[-0.225, 0.268], [0.225, 0.268], [0, -0.312], [-0.245, 0.02], [0.245, 0.02]] as const) bead(h, { at: [x, y, 0.09], s: [0.017, 0.017, 0.012], c: lighten(edge, 0.45) }, 7, 5);
  const Z = 0.1;
  // the sea: two rows of waves, clipped by keeping them short toward the point
  const wave = (y: number, half: number, c: Paint, z: number): void => {
    const w = new THREE.Shape(), n = 5;
    w.moveTo(-half, y);
    for (let i = 0; i < n; i++) { const x0 = -half + (i * 2 * half) / n, x1 = x0 + (2 * half) / n; w.bezierCurveTo(x0 + (x1 - x0) * 0.3, y + 0.035, x0 + (x1 - x0) * 0.7, y + 0.035, x1, y); }
    w.bezierCurveTo(half * 0.72, y - 0.1, half * 0.4, y - 0.15, 0, Math.min(y - 0.16, -0.27));
    w.bezierCurveTo(-half * 0.4, y - 0.15, -half * 0.72, y - 0.1, -half, y);
    ext(h, w, 0.014, { at: [0, 0, z], c }, 0.004, 4);
  };
  wave(-0.045, 0.2, { y: ['#5FC3D6', '#8FE0E4'] }, Z);
  // island, lighthouse, palm
  bead(h, { at: [0.005, -0.05, Z + 0.004], s: [0.145, 0.05, 0.016], c: { y: ['#F1CD8A', '#FFEBBE'] } }, 16, 8);
  bead(h, { at: [0.0, -0.03, Z + 0.008], s: [0.1, 0.034, 0.014], c: { y: ['#6CC98A', '#A6E5A6'] } }, 14, 6);
  wave(-0.115, 0.175, { y: ['#3FAFC0', '#6FD3D8'] }, Z + 0.014);
  for (let i = 0; i < 4; i++) h.cyl(0.03 - i * 0.0035, 0.033 - i * 0.0035, 0.042, { at: [-0.066, 0.014 + i * 0.041, Z + 0.008], s: [1, 1, 0.5], c: i % 2 ? '#FFF9EC' : '#FF8FA0' }, 14);
  h.cyl(0.026, 0.028, 0.012, { at: [-0.066, 0.168, Z + 0.008], s: [1, 1, 0.55], c: '#FFF9EC' }, 14);
  bead(h, { at: [-0.066, 0.186, Z + 0.01], s: [0.018, 0.02, 0.012], c: '#FFE58A', glow: 1.2 }, 9, 6);
  h.cone(0.028, 0.034, { at: [-0.066, 0.217, Z + 0.008], s: [1, 1, 0.55], c: '#FF8FA0' }, 12);
  h.taper([[0.07, -0.015, Z + 0.01], [0.082, 0.05, Z + 0.012], [0.068, 0.115, Z + 0.012]], t => 0.014 - t * 0.005, { c: { y: ['#A97A58', '#D3A47C'] } }, 10, 8);
  for (const [a, l] of [[-1.45, 0.095], [-0.75, 0.085], [0.0, 0.07], [0.75, 0.085], [1.45, 0.09]] as const) {
    const tx = Math.sin(a), ty = Math.cos(a);
    s.taper([[0.068, 0.115, Z + 0.016], [0.068 + tx * l * 0.55, 0.118 + ty * l * 0.55 + 0.018, Z + 0.024], [0.068 + tx * l, 0.115 + ty * l * 0.7 - 0.02 * Math.abs(a), Z + 0.018]], t => 0.017 * Math.sin(Math.min(1, t * 0.86 + 0.14) * PI) + 0.003, { c: { y: ['#4FAE7B', '#93DDA0'] } }, 10, 7);
  }
  star5(h, 0.044, 0.02, { at: [0.005, 0.24, Z + 0.004], c: { y: [GOLD, '#FFF2B0'] }, glow: 0.8 });
  // ribbon across the bottom
  const rib = new THREE.Shape();
  rib.moveTo(-0.2, 0.035); rib.bezierCurveTo(-0.08, -0.015, 0.08, -0.015, 0.2, 0.035); rib.lineTo(0.2, -0.045); rib.bezierCurveTo(0.08, -0.095, -0.08, -0.095, -0.2, -0.045); rib.closePath();
  for (const x of [-1, 1]) {
    const e = new THREE.Shape();
    e.moveTo(0, 0.035); e.lineTo(x * 0.13, 0.07); e.lineTo(x * 0.1, 0.028); e.lineTo(x * 0.135, -0.02); e.lineTo(0, -0.045); e.closePath();
    ext(s, e, 0.016, { at: [x * 0.165, -0.245, 0.1], c: shade(cloth, 0.14) }, 0.006, 2);
  }
  ext(s, rib, 0.022, { at: [0, -0.255, 0.128], c: { y: [shade(cloth, 0.05), lighten(cloth, 0.2)] } }, 0.008, 6);
  for (const x of [-0.1, 0, 0.1]) star5(s, x ? 0.022 : 0.028, 0.01, { at: [x, -0.285 + Math.abs(x) * 0.16, 0.144], c: '#FFF9EC' });
  return { hard: h, soft: s, thumb: { yaw: 0.2, zoom: 0.96 } };
}

// ───────────────────────────── dragon ─────────────────────────────

/** A plush dragon asleep on its cushion, 2 x 2, tail around it. Its wing rises when it breathes and a bubble grows at its nose. */
function dragonPlush(p: Params): Model {
  const skin = colorP(p, 'c0', '#93DDB4'), belly = colorP(p, 'c1', '#FFF1C9'), wing = colorP(p, 'c2', '#C9B4F4');
  const s = new Geo();
  const sp: Paint = { y: [shade(skin, 0.2), lighten(skin, 0.14)] };
  // round cushion with a rolled edge and a button band
  s.turned([[0, 0.0], [0.4, 0.0], [0.445, 0.035], [0.43, 0.075], [0.34, 0.095], [0, 0.088]], { c: { y: [shade(wing, 0.16), lighten(wing, 0.26)] } }, 36, 4);
  s.ring(0.437, 0.013, { at: [0, 0.04, 0], c: GOLD_P }, 36, 6);
  // body: hips at the back right, chest, the back humped
  const B = 0.09;
  bead(s, { at: [0.06, B + 0.135, -0.1], rot: [0, 0.35, 0.05], s: [0.255, 0.17, 0.2], c: sp }, 24, 16);
  bead(s, { at: [-0.1, B + 0.105, -0.03], rot: [0, 0.5, 0], s: [0.18, 0.135, 0.16], c: sp }, 20, 14);
  // haunch and its foot, front paws
  bead(s, { at: [0.2, B + 0.095, 0.03], rot: [0, -0.4, 0], s: [0.125, 0.115, 0.115], c: sp }, 16, 12);
  bead(s, { at: [0.155, B + 0.035, 0.135], rot: [0, -0.7, 0], s: [0.085, 0.042, 0.055], c: { y: [shade(skin, 0.1), lighten(skin, 0.2)] } }, 14, 9);
  for (const [x, z] of [[-0.02, 0.185], [-0.235, 0.165]] as const) {
    bead(s, { at: [x, B + 0.036, z], rot: [0, x < -0.1 ? -0.25 : 0.25, 0], s: [0.052, 0.04, 0.075], c: { y: [shade(skin, 0.1), lighten(skin, 0.22)] } }, 14, 9);
    for (const d of [-0.024, 0, 0.024]) bead(s, { at: [x + d, B + 0.022, z + 0.07 - Math.abs(d) * 0.3], s: [0.01, 0.012, 0.013], c: belly }, 6, 5);
  }
  // tail: from the hips, all around the front of the cushion, a heart at its tip
  const tail: V3[] = [[0.24, B + 0.075, -0.1], [0.335, B + 0.055, 0.03], [0.3, B + 0.045, 0.2], [0.17, B + 0.036, 0.3], [0.0, B + 0.034, 0.34], [-0.15, B + 0.032, 0.335], [-0.27, B + 0.045, 0.27]];
  s.taper(tail, t => 0.075 * (1 - t) ** 0.75 + 0.021, { c: sp }, 34, 14);
  s.heart(0.135, 0.045, { at: [-0.335, B + 0.085, 0.2], rot: [-0.25, -0.15, 0.55], c: { y: [shade(wing, 0.1), lighten(wing, 0.18)] } });
  // head: resting on its paws, turned a little to the front
  const hd = new Geo();
  bead(hd, { at: [0, 0.02, 0], s: [0.15, 0.125, 0.135], c: sp }, 24, 16);
  bead(hd, { at: [0, -0.028, 0.098], s: [0.105, 0.07, 0.088], c: { y: [belly, lighten(skin, 0.3)] } }, 20, 12);
  // a point of the head's surface (a little above it), and the way it faces
  const on = (x: number, y: number, up = 0.002): V3 => [x, y, 0.135 * Math.sqrt(Math.max(0, 1 - (x / 0.15) ** 2 - ((y - 0.02) / 0.125) ** 2)) + up];
  const facing = (x: number, y: number): THREE.Quaternion => {
    const q = on(x, y, 0);
    return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(q[0] / 0.0225, (q[1] - 0.02) / 0.0156, q[2] / 0.0182).normalize());
  };
  for (const x of [-1, 1]) {
    bead(hd, { at: [x * 0.034, 0.018, 0.163], s: [0.011, 0.008, 0.006], c: mix(skin, INK, 0.45) }, 8, 6);
    // eyes closed: a soft curve with two lashes
    hd.taper([on(x * 0.042, 0.066), on(x * 0.055, 0.053), on(x * 0.073, 0.049), on(x * 0.091, 0.054), on(x * 0.103, 0.067)], () => 0.0058, { c: INK }, 14, 7);
    for (const [ax, ay, bx, by] of [[0.09, 0.053, 0.1, 0.037], [0.101, 0.063, 0.116, 0.053]] as const) hd.taper([on(x * ax, ay), on(x * bx, by, 0.004)], t => 0.005 * (1 - t * 0.55), { c: INK }, 4, 6);
    bead(hd, { at: on(x * 0.106, 0.018, 0), q: facing(x * 0.106, 0.018), s: [0.024, 0.016, 0.004], c: BLUSH }, 12, 8);
    // little horns and soft ears
    hd.taper([[x * 0.055, 0.1, -0.005], [x * 0.075, 0.16, -0.025], [x * 0.068, 0.2, -0.05]], t => 0.024 * (1 - t) + 0.007, { c: { y: ['#F3D89C', '#FFF6DE'] } }, 10, 10);
    bead(hd, { at: [x * 0.15, 0.06, -0.03], rot: [0.15, 0, -x * 0.95], s: [0.026, 0.07, 0.034], c: sp }, 12, 9);
    bead(hd, { at: [x * 0.155, 0.062, -0.012], rot: [0.15, 0, -x * 0.95], s: [0.015, 0.05, 0.024], c: lighten(wing, 0.1) }, 10, 7);
  }
  hd.hoop(0.022, 0.0042, { at: [0, -0.035, 0.184], rot: [0.15, 0, PI], c: INK }, 10, 5, PI);
  for (const [z, y, r] of [[0.03, 0.142, 0.026], [-0.045, 0.138, 0.03], [-0.11, 0.095, 0.028]] as const) hd.cone(r, r * 2, { at: [0, y, z], rot: [z < -0.1 ? -0.9 : -0.25, 0, 0], s: [0.5, 1, 1], c: { y: [wing, lighten(wing, 0.25)] } }, 10);
  s.merge(hd, { at: [-0.125, B + 0.15, 0.17], rot: [0.06, -0.1, 0.07] });
  // soft plates down the back and along the tail
  const back: [number, number, number, number, number][] = [[-0.16, 0.225, -0.05, 0.036, 0.45], [-0.075, 0.27, -0.08, 0.042, 0.35], [0.02, 0.303, -0.1, 0.046, 0.15], [0.12, 0.295, -0.125, 0.044, -0.25], [0.215, 0.235, -0.14, 0.038, -0.7], [0.29, 0.16, -0.075, 0.03, -1.0]];
  for (const [x, y, z, r, a] of back) s.cone(r, r * 2.1, { at: [x, B + y, z], rot: [0, 0.3, a], s: [1, 1, 0.5], c: { y: [wing, lighten(wing, 0.28)] } }, 12);
  for (const [x, z, r] of [[0.345, 0.05, 0.024], [0.305, 0.205, 0.021], [0.19, 0.3, 0.018], [0.05, 0.34, 0.015]] as const) s.cone(r, r * 2, { at: [x, B + 0.115 - (0.024 - r) * 3, z], rot: [z * 0.6, 0, -x * 0.9], s: [0.9, 1, 0.9], c: { y: [wing, lighten(wing, 0.28)] } }, 9);
  // a patch sewn on its back and paler spots
  for (const [x, y, z, r] of [[0.2, 0.225, -0.005, 0.03], [0.245, 0.175, 0.015, 0.02], [0.14, 0.275, 0.0, 0.021]] as const) bead(s, { at: [x, B + y, z], rot: [0.7, 0.2, -0.6], s: [r, r * 0.45, r], c: lighten(skin, 0.34) }, 9, 6);

  const wingGeo = (): THREE.BufferGeometry => {
    const g = new Geo(), w = new THREE.Shape();
    // folded bat wing with a scalloped edge; the root is at the origin, it lies back along -x… +x
    w.moveTo(0, 0); w.bezierCurveTo(0.03, 0.1, 0.1, 0.14, 0.2, 0.13); w.bezierCurveTo(0.185, 0.09, 0.19, 0.06, 0.215, 0.03);
    w.bezierCurveTo(0.17, 0.045, 0.145, 0.02, 0.14, -0.025); w.bezierCurveTo(0.105, 0.01, 0.075, 0.0, 0.06, -0.035); w.bezierCurveTo(0.045, 0.0, 0.02, 0.0, 0, 0);
    ext(g, w, 0.03, { c: { y: [shade(wing, 0.08), lighten(wing, 0.3)] } }, 0.011, 8);
    for (const [x, y] of [[0.196, 0.125], [0.2, 0.04], [0.135, -0.01]] as const) g.taper([[0.01, 0.01, 0.012], [x * 0.55, y * 0.62 + 0.03, 0.02], [x, y, 0.014]], t => 0.0095 * (1 - t * 0.5), { c: shade(wing, 0.1) }, 8, 6);
    return g.build();
  };
  const dyn = (): Dyn => {
    const grp = new THREE.Group();
    const wm = new THREE.Mesh(wingGeo(), MAT.soft);
    wm.castShadow = true; wm.position.set(-0.035, B + 0.2, 0.075); wm.rotation.set(-0.42, 0.12, 0.12); wm.scale.setScalar(1.12);
    grp.add(wm);
    const bg = new Geo();
    bead(bg, { s: 1, c: { y: ['#CFEFFF', '#FFFFFF'] }, glow: 0.4 }, 16, 12);
    bead(bg, { at: [-0.36, 0.45, 0.72], s: [0.2, 0.14, 0.08], c: '#FFFFFF', glow: 0.8 }, 7, 5);
    const bub = new THREE.Mesh(bg.build(), MAT.gauze);
    bub.castShadow = false; bub.renderOrder = 2; grp.add(bub);
    const step = (t: number): void => {
      const br = Math.sin(t * 1.35);
      wm.rotation.z = 0.12 + br * 0.045; wm.position.y = B + 0.2 + br * 0.004;
      const r = 0.02 + 0.015 * (0.5 - 0.5 * Math.cos(t * 1.35 + 2.2));
      bub.scale.setScalar(r);
      bub.position.set(-0.175 - r * 0.3, B + 0.156 + r * 0.2, 0.33 + r * 0.9);
    };
    step(0);
    return { obj: grp, update: (_dt, t) => step(t) };
  };
  return { soft: s, dyn, thumb: { yaw: 0.05, zoom: 1.0 } };
}

defineModels({
  fu_bed_castle: bedCastle, fu_throne: throne, fu_mirror_magic: mirrorMagic,
  fu_candelabra: candelabra, fu_shield: shield, fu_dragon_plush: dragonPlush,
});
