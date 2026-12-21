/**
 * Buildings and landmarks of the islands. Toy-like: thick roofs, rounded corners, warm windows.
 * Fronts face +z (the camera). `hard` = structure (casts and receives shadows), `soft` = plants, cloth.
 * The small kit at the top (roofs, doors, windows, awnings) is shared by every building.
 */
import * as THREE from 'three';
import { Geo, type Paint, type V3 } from '../kit/geo';
import { MAT } from '../kit/material';
import { PAL, lighten, mix, shade, type ColorLike } from '../kit/palette';
import { defineModels, str, type Model, type Params } from './types';

const CREAM = '#FFF6E4', GLASS = '#FFEFB5', GOLD = '#FFD25E', WOOD = PAL.wood, WOOD_D = PAL.woodDark, STONE = '#E4DCEA';
const TAU = Math.PI * 2;

const grad = (c: ColorLike, k = 0.14): Paint => ({ y: [shade(c, k), c] });
const colorP = (p: Params, k: string, d: string): string => { const v = str(p, k, d); return v.startsWith('#') ? v : d; };
/** Orientation: pitch about x first, then yaw about y (what "tilt it, then turn it" means). */
const yx = (yaw: number, pitch: number, roll = 0): THREE.Quaternion => new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'));
/** Piecewise-linear lookup through [x, y] points. */
function lerpPts(pts: [number, number][], x: number): number {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const a = pts[i - 1], b = pts[i]; return a[1] + ((x - a[0]) / (b[0] - a[0] || 1)) * (b[1] - a[1]); }
  return pts[pts.length - 1][1];
}

// ───────────────────────── kit ─────────────────────────

export interface RoofOpts { over?: number; overZ?: number; thick?: number; z?: number; lift?: number; tiles?: number; ridge?: boolean }

/**
 * Thick toy gable roof over walls of width `w`, depth `d` that end at height `top`; the ridge runs
 * along z and sits `rise` above `top`. `over` / `overZ` are the overhangs.
 */
export function gableRoof(g: Geo, w: number, d: number, top: number, rise: number, c: ColorLike, o: RoofOpts = {}): void {
  const over = o.over ?? 0.42, overZ = o.overZ ?? 0.3, thick = o.thick ?? 0.26, z = o.z ?? 0, lift = o.lift ?? 0;
  const k = rise / (w / 2);
  const half = w / 2 + over, ye = top - over * k, R = half * k;
  const len = Math.hypot(half, R), ang = Math.atan2(R, half);
  const D = d + overZ * 2;
  for (const s of [-1, 1]) {
    const nx = s * Math.sin(ang), ny = Math.cos(ang);
    const off = thick * 0.5 + lift;
    g.box(len + thick * 0.35, thick, D, { at: [s * half / 2 + nx * off, ye + R / 2 + ny * off, z], rot: [0, 0, -s * ang], c: grad(c) }, thick * 0.42);
    const rows = o.tiles ?? 3;
    for (let i = 1; i <= rows; i++) {
      const t = i / (rows + 1) - 0.5;
      const cx = s * half / 2 - s * Math.cos(ang) * t * len, cy = ye + R / 2 + Math.sin(ang) * t * len;
      g.box(0.1, 0.07, D - 0.06, { at: [cx + nx * (off + thick * 0.5), cy + ny * (off + thick * 0.5), z], rot: [0, 0, -s * ang], c: shade(c, 0.1) }, 0.03);
    }
  }
  if (o.ridge !== false) g.capsule(thick * 0.5, D - thick * 0.6, { at: [0, ye + R + thick * 0.72 + lift, z], rot: [Math.PI / 2, 0, 0], c: lighten(c, 0.22) }, 10);
}

/** The triangular wall under a gable roof (same w / top / rise as the roof). */
export function gableEnd(g: Geo, w: number, d: number, top: number, rise: number, c: ColorLike, z = 0): void {
  g.extrude([[-w / 2, 0], [w / 2, 0], [0, rise]], d, { at: [0, top, z], c }, 0.02, 4);
}

const CONE: [number, number][] = [[0, 1], [0.06, 0.97], [0.42, 0.6], [0.82, 0.24], [1, 0]];
/** Radius of a `coneRoof` of base radius r at height fraction t. */
export const coneR = (r: number, t: number): number => r * lerpPts(CONE, t);

/** Witch-hat cone roof with a little finial. */
export function coneRoof(g: Geo, r: number, h: number, y: number, c: ColorLike, at: [number, number] = [0, 0], finial: ColorLike | null = GOLD): void {
  g.turned(CONE.map(([t, k]) => [r * k, h * t] as [number, number]), { at: [at[0], y, at[1]], c: { y: [shade(c, 0.16), lighten(c, 0.08)] } }, 28, 4);
  g.ring(r * 0.98, 0.075, { at: [at[0], y + 0.02, at[1]], c: lighten(c, 0.22) }, 28, 7);
  if (finial) g.ball(0.13, { at: [at[0], y + h + 0.06, at[1]], c: finial }, 10);
}

/** Arched door with a frame and a knob, standing on y = at[1], facing +z before `rotY`. */
export function door(g: Geo, w: number, h: number, at: V3, rotY: number, c: ColorLike, frame: ColorLike = '#FFFFFF'): void {
  const arch = (ww: number, hh: number): THREE.Shape => {
    const r = ww / 2, sh = new THREE.Shape();
    sh.moveTo(-r, 0); sh.lineTo(r, 0); sh.lineTo(r, hh - r); sh.absarc(0, hh - r, r, 0, Math.PI, false); sh.lineTo(-r, 0);
    return sh;
  };
  const d = new Geo();
  d.extrude(arch(w + 0.22, h + 0.11), 0.1, { c: frame }, 0.03, 8);
  d.extrude(arch(w, h), 0.16, { c: grad(c, 0.2) }, 0.035, 8);
  d.extrude(arch(w * 0.44, w * 0.44), 0.2, { at: [0, h - w * 0.62, 0], c: GLASS, glow: 0.9 }, 0.02, 8);
  d.ball(0.055, { at: [w * 0.3, h * 0.42, 0.09], c: GOLD }, 8);
  g.merge(d, { at, rot: [0, rotY, 0] });
}

/** Round window with a cross, glowing warm at night. */
export function roundWindow(g: Geo, r: number, at: V3, rotY = 0, frame: ColorLike = '#FFFFFF'): void {
  const w = new Geo();
  w.cyl(r, r, 0.07, { rot: [Math.PI / 2, 0, 0], c: GLASS, glow: 1 }, 20);
  w.hoop(r, r * 0.2, { c: frame }, 22, 8);
  w.box(r * 2, r * 0.15, 0.09, { c: frame }, 0.012);
  w.box(r * 0.15, r * 2, 0.09, { c: frame }, 0.012);
  g.merge(w, { at, rot: [0, rotY, 0] });
}

/** Rounded square window with a sill; optional flower box in `soft`. */
export function boxWindow(g: Geo, w: number, h: number, at: V3, rotY = 0, frame: ColorLike = '#FFFFFF', soft?: Geo, flowers?: ColorLike[]): void {
  const k = new Geo();
  k.box(w + 0.16, h + 0.16, 0.08, { c: frame }, 0.035);
  k.box(w, h, 0.1, { c: GLASS, glow: 1 }, 0.03);
  k.box(w, 0.045, 0.12, { c: frame }, 0.01);
  k.box(0.045, h, 0.12, { c: frame }, 0.01);
  k.box(w + 0.3, 0.07, 0.16, { at: [0, -h / 2 - 0.1, 0.04], c: frame }, 0.03);
  g.merge(k, { at, rot: [0, rotY, 0] });
  if (soft && flowers) {
    const f = new Geo();
    f.box(w + 0.24, 0.16, 0.2, { at: [0, -h / 2 - 0.22, 0.12], c: grad(WOOD) }, 0.04);
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * (w + 0.1) / 4;
      f.ball(0.09, { at: [x, -h / 2 - 0.1, 0.13], c: PAL.leaf }, 8);
      f.ball(0.065, { at: [x + 0.02, -h / 2 - 0.02, 0.17], c: flowers[i % flowers.length] }, 8);
    }
    soft.merge(f, { at, rot: [0, rotY, 0] });
  }
}

/** Striped awning sloping down toward +z, with a scalloped edge. `at` = centre of the wall edge. */
export function awning(g: Geo, w: number, d: number, at: V3, rotY: number, c1: ColorLike, c2: ColorLike = '#FFFFFF', stripes = 6, tilt = 0.42): void {
  const a = new Geo();
  const sw = w / stripes;
  for (let i = 0; i < stripes; i++) {
    const x = -w / 2 + sw * (i + 0.5), c = i % 2 ? c2 : c1;
    a.box(sw + 0.004, 0.08, d, { at: [x, -Math.sin(tilt) * d / 2, Math.cos(tilt) * d / 2], rot: [tilt, 0, 0], c }, 0.02);
    a.ball(sw / 2, { at: [x, -Math.sin(tilt) * d - 0.02, Math.cos(tilt) * d], s: [1, 0.8, 0.4], c }, 8);
  }
  g.merge(a, { at, rot: [0, rotY, 0] });
}

export function chimney(g: Geo, at: V3, c: ColorLike = '#E8A08A'): void {
  g.box(0.42, 0.9, 0.42, { at: [at[0], at[1] + 0.45, at[2]], c: grad(c) }, 0.08);
  g.box(0.54, 0.16, 0.54, { at: [at[0], at[1] + 0.92, at[2]], c: lighten(c, 0.25) }, 0.06);
}

/** Hanging wall lamp (glows at night). */
export function lamp(g: Geo, at: V3): void {
  g.box(0.06, 0.06, 0.2, { at: [at[0], at[1] + 0.16, at[2] - 0.06], c: WOOD_D }, 0.02);
  g.ball(0.11, { at, s: [1, 1.15, 1], c: '#FFF1B8', glow: 1.4 }, 10);
  g.cone(0.13, 0.1, { at: [at[0], at[1] + 0.15, at[2]], c: WOOD_D }, 10);
}

/** Round shop sign with an emblem (drawn by `emblem` at z ≈ 0.06). */
export function signBoard(g: Geo, at: V3, c: ColorLike, emblem: (s: Geo) => void, rotY = 0, r = 0.42): void {
  const s = new Geo();
  s.cyl(r, r, 0.09, { rot: [Math.PI / 2, 0, 0], c: grad(c, 0.1) }, 22);
  s.hoop(r, 0.045, { c: '#FFFFFF' }, 24, 7);
  emblem(s);
  g.merge(s, { at, rot: [0, rotY, 0] });
}

function stoneBase(g: Geo, w: number, d: number, h = 0.26): void {
  g.box(w, h + 0.4, d, { at: [0, h / 2 - 0.2, 0], c: grad(STONE, 0.2) }, 0.12);
}

function roundBase(g: Geo, r: number, h = 0.26): void {
  g.cyl(r, r * 1.03, h + 0.4, { at: [0, h / 2 - 0.2, 0], c: grad(STONE, 0.2) }, 28);
}

/** Half-round stone step in front of a door. */
function step(g: Geo, x: number, y: number, z: number, r = 0.62): void {
  g.cyl(r, r * 1.04, 0.14, { at: [x, y - 0.07, z], s: [1, 1, 0.66], c: grad(STONE, 0.22) }, 18);
}

function bushes(soft: Geo, list: [number, number, number][], c: ColorLike = PAL.leaf): void {
  for (const [x, z, r] of list) {
    soft.ball(r, { at: [x, r * 0.7, z], s: [1, 0.85, 1], c: { y: [shade(c, 0.22), lighten(c, 0.12)] }, sway: [0, 0.15] }, 12);
    soft.ball(r * 0.62, { at: [x + r * 0.6, r * 0.45, z + r * 0.25], c: { y: [shade(c, 0.22), c] }, sway: [0, 0.12] }, 10);
  }
}

// ───────────────────────── buildings ─────────────────────────

/**
 * A player's house. It grows with the room inside (`stage` 0–4, core/home.HOUSE_NAMES): a casita;
 * a casita amplia with a porch; a casa with a second floor; a casa grande with a round tower; a
 * mansión with two towers, a balcony and gold on top. Every stage stands on the same ground and
 * keeps its door in the same place, so the lot, the door spot and the walkable grid never change:
 * the house grows upward. Params: roof, wall, door (hex colours), variant 0|1 (mirrors the front),
 * stage.
 */
function casita(p: Params): Model {
  const roof = colorP(p, 'roof', '#F08F7A'), wall = colorP(p, 'wall', CREAM), dc = colorP(p, 'door', '#6FD3D8');
  const m = Number(p.variant ?? 0) ? -1 : 1;
  const stage = Math.max(0, Math.min(4, Math.floor(Number(p.stage ?? 0)) || 0));
  const g = new Geo(), s = new Geo();
  const up = stage >= 2 ? 1.35 : 0;   // the second floor
  const top = 2.04 + up;              // where the walls end and the roof begins
  const dx = -0.62 * m;               // the door
  const blooms = m > 0 ? [PAL.coral, PAL.lilac] : [PAL.rose, PAL.lemon];
  stoneBase(g, 3.5, 2.9);
  g.box(3.1, 1.95 + up, 2.5, { at: [0, 1.2 + up / 2, 0], c: { y: [shade(wall, 0.12), wall] } }, 0.26);
  gableEnd(g, 3.02, 2.46, top, 1.42, wall);
  gableRoof(g, 3.02, 2.46, top, 1.42, roof, { thick: 0.28 });
  door(g, 0.86, 1.36, [dx, 0.26, 1.27], 0, dc);
  step(g, dx, 0.26, 1.6);
  boxWindow(g, 0.64, 0.64, [0.72 * m, 1.32, 1.27], 0, '#FFFFFF', s, blooms);
  roundWindow(g, stage >= 4 ? 0.36 : 0.27, [0, top + 0.62, 1.25]);
  roundWindow(g, 0.3, [1.57, 1.36, 0], Math.PI / 2);
  roundWindow(g, 0.3, [-1.57, 1.36, 0], -Math.PI / 2);
  // the chimney: on the window side, or on the door side once a tower stands behind the window
  chimney(g, [(stage >= 4 ? -0.95 : 0.95) * m, top + 0.46, -0.55]);
  if (stage < 3) lamp(g, [-1.3 * m, 1.62, 1.36]);

  if (stage >= 1) {
    // two white posts by the door: they hold a little porch roof, or the mansion's balcony
    const postTop = stage >= 4 ? 2.16 : 1.78;
    for (const sx of [-0.56, 0.56]) g.cyl(0.055, 0.065, postTop - 0.26, { at: [dx + sx, (postTop + 0.26) / 2, 1.8], c: '#FFFFFF' }, 10);
    if (stage < 4) {
      const porch = new Geo();
      gableEnd(porch, 1.3, 0.08, 1.78, 0.4, wall, 0.27);
      gableRoof(porch, 1.36, 0.62, 1.78, 0.4, roof, { over: 0.14, overZ: 0.06, thick: 0.16, tiles: 0 });
      g.merge(porch, { at: [dx, 0, 1.56] });
    }
  }
  if (stage >= 2) {
    // upstairs: a white band around the house and windows over the door and over the window
    g.box(3.18, 0.1, 2.58, { at: [0, 2.24, 0], c: '#FFFFFF' }, 0.04);
    boxWindow(g, 0.58, 0.62, [0.72 * m, 2.88, 1.27], 0, '#FFFFFF', s, [blooms[1]!, blooms[0]!]);
    if (stage < 4) boxWindow(g, 0.58, 0.62, [dx, 2.88, 1.27], 0);
    roundWindow(g, 0.27, [1.57, 2.82, 0.2], Math.PI / 2);
    roundWindow(g, 0.27, [-1.57, 2.82, 0.2], -Math.PI / 2);
  }
  /** A round tower with a cone roof; `flag` flies a pennant in the door's colour. */
  const tower = (x: number, z: number, r: number, wallTop: number, flag: boolean): void => {
    g.cyl(r, r * 1.06, wallTop - 0.2, { at: [x, (wallTop + 0.2) / 2, z], c: { y: [shade(wall, 0.14), lighten(wall, 0.03)] } }, 22);
    g.cyl(r * 1.14, r * 1.2, 0.5, { at: [x, 0.25, z], c: grad(STONE, 0.2) }, 22);
    g.ring(r + 0.02, 0.06, { at: [x, wallTop - 0.04, z], c: '#FFFFFF' }, 24, 7);
    const h = r * 2.3, apex = wallTop + h;
    coneRoof(g, r + 0.27, h, wallTop, roof, [x, z]);
    if (flag) {
      g.cyl(0.022, 0.022, 0.62, { at: [x, apex + 0.34, z], c: '#FFFFFF' }, 6);
      g.extrude([[0, 0], [0.4 * m, 0.11], [0, 0.22]], 0.03, { at: [x, apex + 0.4, z], c: dc }, 0.008, 2);
    }
  };
  if (stage >= 3) {
    // the tower at the front corner on the door's side (the far side from the neighbour's house)
    const tx = -1.78 * m, tz = 0.95, r = 0.56, wt = top + 0.86;
    tower(tx, tz, r, wt, stage >= 4);
    for (const y of [1.5, 2.9, wt - 0.5]) roundWindow(g, 0.19, [tx, y, tz + r + 0.012]);
    lamp(g, [tx + 0.5 * m, 1.66, tz + 0.52]);
  }
  if (stage >= 4) {
    // a second, taller tower behind the window side, peeking over the roof
    const bx = 1.46 * m, bz = -0.85, br = 0.5, bt = top + 1.62;
    tower(bx, bz, br, bt, true);
    roundWindow(g, 0.18, [bx, bt - 0.5, bz + br + 0.012]);
    roundWindow(g, 0.18, [bx + (br + 0.012) * m, bt - 1.3, bz], (m * Math.PI) / 2);
    // the balcony over the door, with a little door of its own
    const by = 2.22, bzf = 1.27 + 0.62;
    g.box(1.56, 0.12, 0.72, { at: [dx, by, 1.27 + 0.33], c: '#FFFFFF' }, 0.045);
    for (let i = 0; i < 6; i++) g.cyl(0.03, 0.03, 0.34, { at: [dx - 0.7 + i * 0.28, by + 0.23, bzf], c: '#FFFFFF' }, 6);
    for (const sx of [-0.7, 0.7]) g.cyl(0.03, 0.03, 0.34, { at: [dx + sx, by + 0.23, 1.27 + 0.32], c: '#FFFFFF' }, 6);
    g.box(1.5, 0.06, 0.07, { at: [dx, by + 0.42, bzf], c: '#FFFFFF' }, 0.02);
    for (const sx of [-0.7, 0.7]) { g.box(0.07, 0.06, 0.62, { at: [dx + sx, by + 0.42, 1.27 + 0.33], c: '#FFFFFF' }, 0.02); g.ball(0.07, { at: [dx + sx, by + 0.5, bzf], c: GOLD }, 8); }
    door(g, 0.56, 0.98, [dx, by + 0.06, 1.27], 0, dc);
    // a gold star on top of the gable
    g.cyl(0.03, 0.03, 0.3, { at: [0, top + 1.42 + 0.42, 1.3], c: GOLD }, 6);
    g.star(0.3, 0.1, { at: [0, top + 1.42 + 0.84, 1.25], c: GOLD, glow: 0.45 });
  }
  // plants: a bush at each side; the tower takes the place of one, the mansion has two trimmed ones
  if (stage < 3) bushes(s, [[-1.95 * m, 1.1, 0.36], [1.95 * m, 1.0, 0.4]]);
  else if (stage === 3) bushes(s, [[1.95 * m, 1.0, 0.4]]);
  else {
    for (const [x, z] of [[1.95 * m, 1.05], [0.62 * m, 1.72]] as [number, number][]) {
      s.cyl(0.07, 0.08, 0.3, { at: [x, 0.3, z], c: grad(WOOD) }, 8);
      s.ball(0.36, { at: [x, 0.74, z], c: { y: [shade(PAL.leaf, 0.2), lighten(PAL.leaf, 0.1)] }, sway: [0, 0.1] }, 12);
      s.ball(0.25, { at: [x, 1.22, z], c: { y: [shade(PAL.leaf, 0.12), lighten(PAL.leaf, 0.14)] }, sway: [0, 0.14] }, 10);
    }
  }
  return { hard: g, soft: s, radius: 2.2 };
}

/** The Lighthouse of Stars (progress landmark). */
function lighthouse(): Model {
  const g = new Geo(), s = new Geo();
  roundBase(g, 2.5, 0.5);
  // banded tower: separate lathe pieces keep the stripes crisp
  const H = 6.4, R0 = 1.62, R1 = 1.04, bands = 5, y0 = 0.5;
  const rAt = (t: number): number => R0 + (R1 - R0) * Math.pow(t, 0.85);
  for (let i = 0; i < bands; i++) {
    const t0 = i / bands, t1 = (i + 1) / bands;
    const c = i % 2 ? '#F58F86' : CREAM, lo = shade(c, 0.16);
    g.lathe([[rAt(t0), y0 + H * t0], [rAt((t0 + t1) / 2) + 0.012, y0 + H * (t0 + t1) / 2], [rAt(t1), y0 + H * t1]], { c: { y: [mix(lo, c, t0), mix(lo, c, t1)] } }, 30);
  }
  door(g, 0.9, 1.4, [0, 0.5, R0 - 0.07], 0, '#6FB7E8');
  step(g, 0, 0.5, R0 + 0.3, 0.7);
  roundWindow(g, 0.24, [0, 3.2, rAt(0.42) - 0.01]);
  roundWindow(g, 0.22, [0, 5.0, rAt(0.7) - 0.01]);
  // gallery
  g.cyl(1.55, 1.3, 0.3, { at: [0, y0 + H + 0.12, 0], c: grad(STONE, 0.16) }, 28);
  g.ring(1.5, 0.05, { at: [0, y0 + H + 0.72, 0], c: '#FFFFFF' }, 28, 6);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; g.cyl(0.04, 0.04, 0.5, { at: [Math.sin(a) * 1.5, y0 + H + 0.5, Math.cos(a) * 1.5], c: '#FFFFFF' }, 6); }
  // lantern room
  g.cyl(0.82, 0.82, 1.05, { at: [0, y0 + H + 0.8, 0], c: '#FFF3B0', glow: 1.6 }, 20);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.box(0.09, 1.1, 0.09, { at: [Math.sin(a) * 0.84, y0 + H + 0.8, Math.cos(a) * 0.84], rot: [0, a, 0], c: '#FFFFFF' }, 0.02); }
  coneRoof(g, 1.12, 1.0, y0 + H + 1.32, '#F58F86', [0, 0], null);
  g.cyl(0.035, 0.035, 0.34, { at: [0, y0 + H + 2.42, 0], c: GOLD }, 6);
  g.star(0.4, 0.16, { at: [0, y0 + H + 2.86, 0], c: GOLD, glow: 1.2 });
  bushes(s, [[-2.3, 1.3, 0.5], [2.4, 1.1, 0.45], [2.0, -1.6, 0.4]]);
  return { hard: g, soft: s, radius: 2.7, thumb: { y: 4.5 } };
}

/** Plaza fountain with a floating chubby star. */
function fountain(): Model {
  const g = new Geo();
  g.lathe([[1.75, -0.2], [1.82, 0.14], [1.8, 0.46], [1.62, 0.52], [1.5, 0.44], [1.5, 0.2]], { c: grad(STONE, 0.18) }, 32);
  g.disc(1.52, { at: [0, 0.38, 0], c: '#8FE3E6', glow: 0.25 }, 32);
  g.turned([[0.5, 0.2], [0.42, 0.5], [0.24, 0.8], [0.2, 1.2], [0.34, 1.34]], { c: grad(STONE, 0.16) }, 18, 3);
  g.lathe([[0.2, 1.3], [0.72, 1.42], [0.8, 1.56], [0.7, 1.6], [0.3, 1.5]], { c: grad(STONE, 0.14) }, 24);
  g.disc(0.7, { at: [0, 1.56, 0], c: '#A5ECEC', glow: 0.25 }, 22);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3, sx = Math.sin(a), cz = Math.cos(a);
    g.tube([[sx * 0.62, 1.56, cz * 0.62], [sx * 0.95, 1.4, cz * 0.95], [sx * 1.12, 0.4, cz * 1.12]], 0.035, { c: '#D6F6F6', glow: 0.3 }, 8, 5);
    g.ring(0.12, 0.018, { at: [sx * 1.12, 0.385, cz * 1.12], c: '#E6FBFB', glow: 0.3 }, 10, 4);
  }
  return {
    hard: g, radius: 2.0,
    dyn: () => {
      const st = new Geo();
      st.star(0.5, 0.24, { c: { y: ['#FFC94F', '#FFE98A'] }, glow: 0.9 });
      const mesh = new THREE.Mesh(st.build(), MAT.soft);
      mesh.castShadow = true;
      return { obj: mesh, update: (_dt, t) => { mesh.position.y = 2.3 + Math.sin(t * 1.6) * 0.08; mesh.rotation.y = Math.sin(t * 0.7) * 0.6; } };
    },
  };
}

/** Notice board with pinned papers (quests). */
function questBoard(): Model {
  const g = new Geo();
  for (const x of [-0.95, 0.95]) g.cyl(0.085, 0.1, 2.3, { at: [x, 0.85, 0], c: grad(WOOD_D, 0.1) }, 10);
  g.box(2.1, 1.25, 0.14, { at: [0, 1.38, 0.02], c: grad(WOOD, 0.12) }, 0.06);
  g.box(1.86, 1.02, 0.06, { at: [0, 1.38, 0.08], c: '#F6DDB0' }, 0.03);
  const notes: [number, number, string, number][] = [[-0.56, 1.58, '#FFFFFF', 0.08], [0.02, 1.62, '#FFD1E0', -0.06], [0.58, 1.55, '#D6F3DD', 0.05], [-0.4, 1.12, '#FFF0B8', -0.05], [0.3, 1.13, '#D9ECFB', 0.07]];
  for (const [x, y, c, r] of notes) {
    g.box(0.42, 0.36, 0.03, { at: [x, y, 0.125], rot: [0, 0, r], c }, 0.012);
    g.ball(0.035, { at: [x, y + 0.13, 0.15], c: '#F0606A' }, 6);
  }
  gableRoof(g, 2.1, 0.3, 2.02, 0.34, '#7CC8A0', { over: 0.26, overZ: 0.12, thick: 0.14, tiles: 0 });
  g.star(0.17, 0.07, { at: [0, 2.16, 0.3], c: GOLD, glow: 0.6 });
  return { hard: g, radius: 0.9 };
}

/** Market stall (Tiendita): counter, posts, striped roof, crates. */
function marketStall(p: Params): Model {
  const c1 = colorP(p, 'c1', '#FF9E8A');
  const g = new Geo(), s = new Geo();
  g.box(3.0, 1.15, 1.1, { at: [0, 0.38, 0], c: grad(WOOD, 0.14) }, 0.12);
  g.box(3.2, 0.12, 1.3, { at: [0, 0.98, 0], c: lighten(WOOD, 0.25) }, 0.05);
  for (const x of [-1.45, 1.45]) {
    g.cyl(0.07, 0.08, 3.0, { at: [x, 1.2, -0.5], c: grad(WOOD_D, 0.1) }, 8);
    g.cyl(0.07, 0.08, 2.5, { at: [x, 0.95, 0.5], c: grad(WOOD_D, 0.1) }, 8);
  }
  awning(g, 3.7, 1.75, [0, 2.86, -0.86], 0, c1, '#FFFFFF', 8, 0.36);
  g.box(3.7, 0.12, 0.2, { at: [0, 2.84, -0.84], c: WOOD_D }, 0.04);
  // goods on the counter
  const goods: [number, string][] = [[-1.05, '#F0606A'], [-0.7, '#FFAA5C'], [-0.35, '#FFE27A']];
  for (const [x, c] of goods) {
    g.box(0.32, 0.14, 0.34, { at: [x, 1.1, 0.25], c: WOOD_D }, 0.03);
    for (let i = 0; i < 4; i++) s.ball(0.085, { at: [x - 0.08 + (i % 2) * 0.16, 1.22, 0.17 + Math.floor(i / 2) * 0.16], c }, 8);
  }
  g.cyl(0.14, 0.11, 0.3, { at: [0.45, 1.19, 0.15], c: '#A8DDF5' }, 12);
  s.ball(0.17, { at: [0.45, 1.43, 0.15], c: PAL.rose }, 10);
  s.ball(0.1, { at: [0.56, 1.52, 0.2], c: PAL.lemon }, 8);
  g.box(0.5, 0.36, 0.06, { at: [1.05, 1.24, 0.3], rot: [-0.2, 0, 0], c: '#FFFFFF' }, 0.03);
  g.star(0.1, 0.03, { at: [1.05, 1.25, 0.34], rot: [-0.2, 0, 0], c: GOLD });
  // crates in front
  for (const [x, z, c] of [[-1.95, 0.75, '#F0606A'], [2.0, 0.8, '#9BE08A']] as [number, number, string][]) {
    g.box(0.62, 0.52, 0.5, { at: [x, 0.16, z], rot: [0, 0.2, 0], c: grad(WOOD, 0.14) }, 0.05);
    for (let i = 0; i < 6; i++) s.ball(0.11, { at: [x - 0.18 + (i % 3) * 0.18, 0.46, z - 0.1 + Math.floor(i / 3) * 0.2], c }, 8);
  }
  return { hard: g, soft: s, radius: 1.9 };
}

/** Boutique: a little shop with a display window and an awning. */
function boutique(p: Params): Model {
  const wall = colorP(p, 'wall', '#EADDFB'), roof = colorP(p, 'roof', '#B79CEB');
  const g = new Geo(), s = new Geo();
  stoneBase(g, 3.5, 2.7);
  g.box(3.1, 2.1, 2.3, { at: [0, 1.28, 0], c: { y: [shade(wall, 0.12), wall] } }, 0.26);
  g.box(3.4, 0.34, 2.6, { at: [0, 2.44, 0], c: grad(roof) }, 0.14);
  g.box(2.5, 0.5, 1.8, { at: [0, 2.78, -0.1], c: grad(roof, 0.1) }, 0.2);
  door(g, 0.82, 1.26, [-0.85, 0.26, 1.17], 0, '#FF9CC0');
  step(g, -0.85, 0.26, 1.5);
  // display window with a dress form
  g.box(1.5, 1.16, 0.08, { at: [0.6, 1.2, 1.16], c: '#FFFFFF' }, 0.04);
  g.box(1.34, 1.0, 0.1, { at: [0.6, 1.2, 1.17], c: GLASS, glow: 1 }, 0.03);
  g.cone(0.2, 0.42, { at: [0.6, 1.02, 1.24], c: '#FF9CC0' }, 10);
  g.ball(0.11, { at: [0.6, 1.34, 1.24], c: '#FFD9E6' }, 8);
  g.cyl(0.02, 0.02, 0.3, { at: [0.6, 0.78, 1.24], c: WOOD_D }, 6);
  awning(g, 1.8, 0.7, [0.6, 2.04, 1.16], 0, '#FF9CC0', '#FFFFFF', 6);
  signBoard(g, [-0.85, 2.02, 1.24], '#FFFFFF', e => { e.heart(0.36, 0.06, { at: [0, -0.02, 0.06], c: '#FF7FA8' }); }, 0, 0.33);
  // giant spool of ribbon on the roof
  g.cyl(0.36, 0.36, 0.1, { at: [0.75, 3.08, -0.1], c: '#FFE9B8' }, 16);
  g.cyl(0.26, 0.26, 0.5, { at: [0.75, 3.36, -0.1], c: grad('#FF9CC0', 0.12) }, 16);
  g.cyl(0.36, 0.36, 0.1, { at: [0.75, 3.64, -0.1], c: '#FFE9B8' }, 16);
  lamp(g, [-1.42, 1.7, 1.26]);
  bushes(s, [[1.95, 1.0, 0.36], [-1.95, 0.9, 0.3]], '#F7B7D0');
  return { hard: g, soft: s, radius: 2.1 };
}

/** Teapot café. */
function cafe(p: Params): Model {
  const pot = colorP(p, 'wall', '#FFD9C2'), lid = colorP(p, 'roof', '#FF9E8A');
  const g = new Geo(), s = new Geo();
  roundBase(g, 2.05, 0.24);
  const body: [number, number][] = [[1.5, 0.24], [1.95, 0.8], [2.02, 1.5], [1.7, 2.25], [1.2, 2.62]];
  const rOf = (y: number): number => lerpPts(body.map(([r, yy]) => [yy, r] as [number, number]), y);
  g.turned(body, { c: { y: [shade(pot, 0.14), pot] } }, 30, 4);
  // lid and knob
  g.turned([[1.34, 2.58], [1.3, 2.72], [0.9, 3.02], [0.3, 3.2], [0, 3.22]], { c: grad(lid) }, 28, 4);
  g.ring(1.3, 0.08, { at: [0, 2.6, 0], c: lighten(lid, 0.25) }, 28, 7);
  g.ball(0.26, { at: [0, 3.38, 0], c: lighten(lid, 0.15) }, 12);
  // spout and handle
  g.taper([[1.7, 1.15, 0], [2.4, 1.45, 0], [2.78, 2.15, 0], [2.95, 2.6, 0]], t => 0.36 - 0.15 * t, { c: grad(pot, 0.1) }, 12, 10, true);
  g.tube([[-1.8, 2.0, 0], [-2.6, 2.05, 0], [-2.78, 1.4, 0], [-2.3, 0.85, 0], [-1.85, 0.9, 0]], 0.15, { c: grad(pot, 0.1) }, 16, 8);
  // porch + door
  g.box(1.36, 1.72, 0.9, { at: [0, 1.02, 1.6], c: { y: [shade(pot, 0.14), pot] } }, 0.3);
  door(g, 0.9, 1.4, [0, 0.24, 2.06], 0, '#8FD6C0');
  step(g, 0, 0.24, 2.38, 0.66);
  awning(g, 1.6, 0.5, [0, 2.2, 2.0], 0, lid, '#FFFFFF', 5, 0.3);
  for (const sgn of [-1, 1]) { const a = sgn * 0.66; roundWindow(g, 0.32, [Math.sin(a) * 2.0, 1.5, Math.cos(a) * 2.0], a); }
  // polka dots on the pot
  const dots: [number, number][] = [[-1.32, 0.85], [-1.02, 0.62], [-1.3, 1.95], [-0.78, 2.2], [1.02, 0.62], [1.32, 0.85], [1.3, 1.95], [0.78, 2.2], [0, 2.36], [-1.7, 1.4], [1.7, 1.4]];
  for (const [a, y] of dots) { const r = rOf(y) - 0.02; g.ball(0.14, { at: [Math.sin(a) * r, y, Math.cos(a) * r], s: [1, 1, 0.4], rot: [0, a, 0], c: '#FFFFFF' }, 10); }
  // steam puffs
  s.ball(0.2, { at: [3.05, 2.95, 0], c: '#FFFFFF', sway: 0.5 }, 10);
  s.ball(0.15, { at: [3.22, 3.28, 0.04], c: '#FFFFFF', sway: 0.7 }, 10);
  s.ball(0.1, { at: [3.14, 3.55, 0], c: '#FFFFFF', sway: 0.9 }, 8);
  bushes(s, [[1.75, 1.75, 0.36], [-1.75, 1.75, 0.34]]);
  return { hard: g, soft: s, radius: 2.4 };
}

/** Library: a house whose roof is an open book laid over it. */
function library(p: Params): Model {
  const wall = colorP(p, 'wall', CREAM), cover = colorP(p, 'roof', '#7FB8E8');
  const g = new Geo(), s = new Geo();
  stoneBase(g, 3.9, 3.0);
  g.box(3.5, 2.1, 2.6, { at: [0, 1.28, 0], c: { y: [shade(wall, 0.12), wall] } }, 0.26);
  gableEnd(g, 3.42, 2.56, 2.2, 1.2, wall);
  gableRoof(g, 3.42, 2.56, 2.2, 1.2, '#FFF8E8', { over: 0.4, overZ: 0.3, thick: 0.22, tiles: 0, ridge: false });
  gableRoof(g, 3.42, 2.56, 2.2, 1.2, cover, { over: 0.5, overZ: 0.38, thick: 0.12, lift: 0.22, tiles: 0 });
  g.box(0.16, 0.8, 0.04, { at: [0.45, 3.2, 1.68], rot: [0, 0, 0.05], c: '#F0606A' }, 0.015);
  door(g, 0.95, 1.45, [0, 0.26, 1.32], 0, '#F3B36B');
  step(g, 0, 0.26, 1.66, 0.68);
  boxWindow(g, 0.6, 0.72, [-1.1, 1.36, 1.32], 0, '#FFFFFF', s, [PAL.lilac, PAL.rose]);
  boxWindow(g, 0.6, 0.72, [1.1, 1.36, 1.32], 0, '#FFFFFF', s, [PAL.lemon, PAL.coral]);
  roundWindow(g, 0.28, [0, 2.72, 1.3]);
  // stack of giant books by the door
  const books: [number, string, number][] = [[0.14, '#F58F86', 0.1], [0.4, '#FFE27A', -0.15], [0.64, '#8FD6C0', 0.2]];
  for (const [y, c, r] of books) {
    g.box(0.95, 0.24, 0.7, { at: [2.3, y, 1.3], rot: [0, r, 0], c: grad(c, 0.1) }, 0.05);
    g.box(0.9, 0.16, 0.66, { at: [2.33, y, 1.32], rot: [0, r, 0], c: '#FFF8E8' }, 0.02);
  }
  lamp(g, [-0.8, 1.9, 1.42]);
  bushes(s, [[-2.2, 1.1, 0.4]]);
  return { hard: g, soft: s, radius: 2.5 };
}

/** Castor's workshop: wooden cabin with a big gear. */
function workshop(p: Params): Model {
  const roof = colorP(p, 'roof', '#7CC8A0');
  const g = new Geo(), s = new Geo();
  stoneBase(g, 3.8, 2.9);
  for (let i = 0; i < 6; i++) g.box(3.4, 0.36, 2.5, { at: [0, 0.44 + i * 0.335, 0], c: i % 2 ? '#D9A774' : '#CE9A66' }, 0.14);
  gableEnd(g, 3.3, 2.44, 2.22, 1.3, '#D9A774');
  gableRoof(g, 3.3, 2.44, 2.22, 1.3, roof, { thick: 0.28 });
  // big double doors
  g.box(1.5, 1.5, 0.12, { at: [-0.5, 1.02, 1.26], c: grad('#8FB8D8', 0.16) }, 0.06);
  g.box(0.05, 1.46, 0.14, { at: [-0.5, 1.02, 1.27], c: '#6E9AC0' }, 0.01);
  for (const x of [-0.62, -0.38]) g.ball(0.05, { at: [x, 1.0, 1.34], c: GOLD }, 6);
  boxWindow(g, 0.56, 0.56, [1.05, 1.36, 1.26], 0, '#FFFFFF');
  // gear emblem
  const gear = new Geo();
  gear.cyl(0.4, 0.4, 0.12, { rot: [Math.PI / 2, 0, 0], c: GOLD }, 18);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; gear.box(0.18, 0.2, 0.12, { at: [Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0], rot: [0, 0, a + Math.PI / 2], c: GOLD }, 0.03); }
  gear.cyl(0.16, 0.16, 0.14, { rot: [Math.PI / 2, 0, 0], c: '#D9A774' }, 12);
  g.merge(gear, { at: [0, 2.82, 1.28] });
  // log pile
  for (const [x, y, z] of [[2.2, 0.2, 0.9], [2.62, 0.2, 0.9], [2.41, 0.54, 0.9]] as V3[]) {
    g.cyl(0.2, 0.2, 1.1, { at: [x, y, z], rot: [Math.PI / 2, 0, 0], c: grad('#B98660', 0.1) }, 10);
    g.cyl(0.15, 0.15, 1.12, { at: [x, y, z], rot: [Math.PI / 2, 0, 0], c: '#F2D6A8' }, 10);
  }
  chimney(g, [1.0, 2.7, -0.5], '#C9B8A8');
  bushes(s, [[-2.2, 1.0, 0.38]]);
  return { hard: g, soft: s, radius: 2.5 };
}

/** The Nest: Miss Robin's little school, a round straw hut with an egg-blue roof and a bell. */
function nestSchool(p: Params): Model {
  const roof = colorP(p, 'roof', '#8FD6DA');
  const g = new Geo(), s = new Geo();
  roundBase(g, 2.1, 0.24);
  const body: [number, number][] = [[1.75, 0.24], [1.95, 0.9], [1.85, 1.7], [1.6, 2.1]];
  const rOf = (y: number): number => lerpPts(body.map(([r, yy]) => [yy, r] as [number, number]), y);
  g.turned(body, { c: { y: ['#E2B56F', '#F5D58C'] } }, 30, 4);
  for (const y of [0.62, 1.06, 1.5, 1.9]) g.ring(rOf(y) + 0.015, 0.06, { at: [0, y, 0], c: '#D9A85E' }, 30, 6);
  const RR = 2.15, RH = 1.7, RY = 2.02;
  coneRoof(g, RR, RH, RY, roof, [0, 0], null);
  for (let i = 0; i < 10; i++) { const a = i * 2.4 + 0.3, t = 0.16 + (i % 3) * 0.2; const r = coneR(RR, t) + 0.01; g.ball(0.1, { at: [Math.sin(a) * r, RY + t * RH, Math.cos(a) * r], s: [1, 0.55, 1], c: '#FFFFFF' }, 6); }
  // bell
  g.cyl(0.05, 0.05, 0.4, { at: [0, RY + RH + 0.14, 0], c: WOOD_D }, 6);
  g.turned([[0.27, RY + RH + 0.23], [0.24, RY + RH + 0.38], [0.14, RY + RH + 0.58], [0, RY + RH + 0.64]], { c: GOLD, glow: 0.3 }, 14, 3);
  g.ball(0.07, { at: [0, RY + RH + 0.22, 0], c: '#E8A93B' }, 8);
  // porch + door
  g.box(1.36, 1.7, 0.8, { at: [0, 1.0, 1.52], c: { y: ['#E2B56F', '#F5D58C'] } }, 0.3);
  door(g, 0.92, 1.4, [0, 0.24, 1.93], 0, '#F58F86');
  step(g, 0, 0.24, 2.25, 0.66);
  for (const sgn of [-1, 1]) { const a = sgn * 0.72; roundWindow(g, 0.3, [Math.sin(a) * 1.9, 1.4, Math.cos(a) * 1.9], a); }
  // flag
  g.cyl(0.04, 0.04, 2.9, { at: [2.3, 1.25, 0.9], c: '#FFFFFF' }, 6);
  g.ball(0.07, { at: [2.3, 2.72, 0.9], c: GOLD }, 8);
  s.extrude([[0, 0], [0.82, 0.22], [0, 0.44]], 0.04, { at: [2.34, 2.18, 0.9], c: '#FFE27A', sway: [0, 0.3] }, 0.01, 2);
  bushes(s, [[-2.2, 0.9, 0.36], [1.55, 1.95, 0.3]]);
  return { hard: g, soft: s, radius: 2.4 };
}

/** Observatory with a telescope. */
function observatory(p: Params): Model {
  const dome = colorP(p, 'roof', '#A99BEA');
  const g = new Geo(), s = new Geo();
  roundBase(g, 2.1, 0.24);
  g.cyl(1.75, 1.85, 1.75, { at: [0, 1.1, 0], c: { y: [shade(CREAM, 0.12), CREAM] } }, 30);
  g.ring(1.82, 0.1, { at: [0, 1.98, 0], c: '#FFFFFF' }, 30, 7);
  g.add(new THREE.SphereGeometry(1.78, 30, 14, 0, TAU, 0, Math.PI / 2), { at: [0, 1.98, 0], c: { y: [shade(dome, 0.14), lighten(dome, 0.1)] } });
  // slit and telescope (yaw 0.5 toward +x, looking up)
  const yaw = 0.5;
  g.box(0.66, 1.9, 0.2, { at: [Math.sin(yaw) * 1.25, 3.24, Math.cos(yaw) * 1.25], q: yx(yaw, -Math.PI / 4), c: '#5E4E9A' }, 0.08);
  const tel = new Geo();
  tel.cyl(0.24, 0.3, 1.5, { at: [0, 0.75, 0], c: grad('#6FD3D8', 0.14) }, 14);
  tel.ring(0.3, 0.05, { at: [0, 1.45, 0], c: GOLD }, 14, 6);
  tel.ring(0.3, 0.05, { at: [0, 0.5, 0], c: GOLD }, 14, 6);
  tel.disc(0.24, { at: [0, 1.51, 0], c: '#D9F1FF', glow: 0.6 }, 14);
  g.merge(tel, { at: [Math.sin(yaw) * 0.85, 2.9, Math.cos(yaw) * 0.85], q: yx(yaw, 0.82) });
  for (const [a, e] of [[-0.75, 0.5], [-1.5, 0.9], [1.6, 0.6], [-0.2, 1.15]] as [number, number][]) {
    const r = 1.8;
    g.star(0.17, 0.06, { at: [Math.sin(a) * Math.cos(e) * r, 1.98 + Math.sin(e) * r, Math.cos(a) * Math.cos(e) * r], q: yx(a, -e), c: GOLD, glow: 0.7 });
  }
  // porch + door
  g.box(1.3, 1.66, 0.6, { at: [-0.35, 1.0, 1.55], rot: [0, -0.2, 0], c: { y: [shade(CREAM, 0.12), CREAM] } }, 0.28);
  door(g, 0.88, 1.38, [-0.41, 0.24, 1.86], -0.2, '#F7B94C');
  step(g, -0.47, 0.24, 2.16, 0.62);
  roundWindow(g, 0.28, [Math.sin(0.72) * 1.82, 1.3, Math.cos(0.72) * 1.82], 0.72);
  roundWindow(g, 0.28, [Math.sin(-1.1) * 1.82, 1.3, Math.cos(-1.1) * 1.82], -1.1);
  bushes(s, [[2.1, 1.0, 0.36]]);
  return { hard: g, soft: s, radius: 2.3 };
}

/** Hot-air balloon with a basket (bobs gently). Params: c1, c2. */
function balloon(p: Params): Model {
  const c1 = colorP(p, 'c1', '#FF9E8A'), c2 = colorP(p, 'c2', '#FFF6E4');
  return {
    radius: 0.9,
    // the basket, then the envelope (it bobs up to 0.22): the camera opens a window through it
    viewRings: [{ bottom: 0, top: 2.3, r: 0.75 }, { bottom: 2.3, top: 3.4, r: 1.5 }, { bottom: 3.4, top: 6.1, r: 2.1 }, { bottom: 6.1, top: 6.85, r: 1.3 }],
    dyn: () => {
      const g = new Geo();
      const prof = [[0.42, 2.2], [0.9, 2.7], [1.75, 3.6], [2.1, 4.6], [1.95, 5.5], [1.3, 6.2], [0.5, 6.5], [0, 6.55]].map(v => new THREE.Vector2(v[0], v[1]));
      const curve = new THREE.SplineCurve(prof).getPoints(22);
      for (const v of curve) if (v.x < 0) v.x = 0;
      const gores = 10;
      for (let i = 0; i < gores; i++) {
        const c = i % 2 ? c2 : c1;
        g.add(new THREE.LatheGeometry(curve, 3, (i / gores) * TAU, TAU / gores), { c: { y: [shade(c, 0.16), lighten(c, 0.06)] } });
      }
      g.ring(0.44, 0.06, { at: [0, 2.2, 0], c: WOOD_D }, 14, 6);
      g.ball(0.16, { at: [0, 6.6, 0], c: GOLD }, 10);
      // basket and ropes
      g.box(1.0, 0.72, 1.0, { at: [0, 0.75, 0], c: grad('#D9A774', 0.16) }, 0.16);
      g.ring(0.55, 0.07, { at: [0, 1.1, 0], s: [1.22, 1, 1.22], c: '#B98660' }, 16, 6);
      for (const [x, z] of [[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]]) g.tube([[x, 1.08, z], [x * 0.9, 1.7, z * 0.9], [x * 0.85, 2.2, z * 0.85]], 0.022, { c: '#FFFFFF' }, 4, 5);
      g.ball(0.12, { at: [0, 1.75, 0], c: '#FFD86B', glow: 1.2 }, 8);
      for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; g.ball(0.13, { at: [Math.sin(a) * 0.6, 0.86, Math.cos(a) * 0.6], s: [1, 1.3, 1], c: i % 2 ? '#FF9CC0' : '#8FD6C0' }, 8); }
      const mesh = new THREE.Mesh(g.build(), MAT.soft);
      mesh.castShadow = true;
      const grp = new THREE.Group();
      grp.add(mesh);
      return { obj: grp, update: (_dt, t) => { mesh.position.y = 0.12 + Math.sin(t * 1.1) * 0.1; mesh.rotation.z = Math.sin(t * 0.8) * 0.02; mesh.rotation.y = Math.sin(t * 0.3) * 0.15; } };
    },
    thumb: { y: 3.4 },
  };
}

defineModels({
  casita, lighthouse, fountain_star: fountain, quest_board: questBoard, market_stall: marketStall, boutique, cafe_teapot: cafe,
  library_books: library, workshop_castor: workshop, nest_school: nestSchool, observatory, balloon,
});
