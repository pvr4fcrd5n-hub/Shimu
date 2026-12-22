/**
 * Cumbre Estelar props: the Gran Telescopio and its star deck, star lanterns, snowy pines and
 * bushes, lilac crag spires, ice crystals, floating clouds, Estela's round cabin, the warm spring,
 * the campfire, the snowman and sled, the lookout, star pennants, cairns, the welcome sign and the
 * meadow / snow scatter. Snow is never grey: its shadows are lavender. Fronts face +z.
 */
import * as THREE from 'three';
import { Geo, roundedPoly, starShape, type Part, type V3 } from '../../kit/geo';
import { FX, MAT, softMaterial } from '../../kit/material';
import { defineModels, type Dyn, type Model, type Params } from '../types';
import {
  GOLD, INK, ROPE, TAU, WOOD, WOOD_D, WOOD_L, bead, colorP, grad, grad2, lbox, lighten, mix, numP, pbox, shade,
} from './common';

// ── palette (docs/ART_BIBLE.md + the lead's brief for this island) ──
const SNOW = '#FDFCFF', SNOW_LO = '#DED5F5';
const ROCK = '#C3B4E6', CLIFF = '#B9A8E0', ROCK_D = '#9C89CF';
const STONE_W = '#E9E0F4', STONE_WL = '#F6F1FD';
const BRASS = '#E9B95B', BRASS_L = '#FFE3A0', BRASS_D = '#C98F3E';
const INDIGO = '#3B3A7A', INDIGO_L = '#5D5AA6';
const LAMPY = '#FFE08A', LAMPY_D = '#FFC75A';
const CORAL = '#F4A29A';
const BARK = '#A8755A', BARK_L = '#C99874';
const ICE_LO = '#AFC3F2', ICE_HI = '#EEF3FF';

const snowPaint = { y: [SNOW_LO, SNOW] as [string, string], pow: 0.7 };
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** A lumpy cap of snow (squashed ball) whose underside is lavender. */
function snowLump(g: Geo, at: V3, r: number, sy = 0.45, sway = 0): void {
  g.ball(r, { at, s: [1, sy, 1], c: snowPaint, sway }, 10);
}

/**
 * Cheap chubby star facing +z (Geo.star's smooth outline costs ~700 triangles): small or thin stars
 * get no bevel (~80 triangles), bigger ones a soft bevel (~240).
 */
function star(g: Geo, r: number, depth: number, o: Part, bevel = r >= 0.15, inner = 0.5, round = 0.24): void {
  g.extrude(starShape(r, 5, inner, round), depth, o, bevel ? Math.min(depth * 0.3, r * 0.1) : 0, 1);
}

/** Glowing chubby star lamp (front +z) with a soft inner core. `at` = star centre. */
function starLamp(g: Geo, at: V3, r: number, c: string, glow = 1.4): void {
  star(g, r, r * 0.5, { at, c: { y: [mix(c, LAMPY_D, 0.5), lighten(c, 0.5)] }, glow }, true, 0.46, 0.16);
}

/** Soft see-through material for steam and smoke puffs (shared by every placement). */
let PUFF_MAT: THREE.Material | null = null;
const puffMat = (): THREE.Material => (PUFF_MAT ??= softMaterial({ wrap: 0.65, rim: 1.2, transparent: true, opacity: 0.45, depthWrite: false }));

/** Small rising, swelling and shrinking puffs (chimney smoke). Cheap: one shared ball. */
function risingPuffs(o: { at: V3; n: number; spread: number; rise: number; size: number; speed: number; lo?: string; hi?: string; seed?: number }): Dyn {
  const geo = new Geo();
  geo.ball(1, { c: { y: [o.lo ?? '#E6E0F6', o.hi ?? '#FFFFFF'] } }, 10);
  const geom = geo.build();
  const grp = new THREE.Group();
  const puffs: { m: THREE.Mesh; ph: number; ox: number; oz: number }[] = [];
  const r = rngLite(o.seed ?? 3);
  for (let i = 0; i < o.n; i++) {
    const m = new THREE.Mesh(geom, puffMat());
    m.castShadow = false;
    m.renderOrder = 2;
    grp.add(m);
    const a = r() * TAU, d = Math.sqrt(r()) * o.spread;
    puffs.push({ m, ph: i / o.n + r() * 0.1, ox: Math.cos(a) * d, oz: Math.sin(a) * d });
  }
  return {
    obj: grp,
    update: (_dt, t) => {
      for (const p of puffs) {
        const u = (t * o.speed + p.ph) % 1;
        p.m.position.set(o.at[0] + p.ox + Math.sin(u * 4 + p.ph * 9) * 0.08, o.at[1] + u * o.rise, o.at[2] + p.oz);
        const k = Math.max(0.001, o.size * (0.45 + u * 0.8) * Math.sin(u * Math.PI));
        p.m.scale.set(k * 1.15, k * (1.1 + u * 0.5), k * 1.15);
      }
    },
  };
}

/** Tiny deterministic PRNG for dyn details (placement-independent). */
function rngLite(seed: number): () => number {
  let a = seed * 9301 + 49297;
  return () => { a = (a * 9301 + 49297) % 233280; return a / 233280; };
}

// ─────────────────────────── the Gran Telescopio ───────────────────────────

/**
 * Hero: chunky brass-and-lilac refractor on a round stone-and-indigo mount, about 2.65 tall. The
 * tube looks up about 50° toward the north-west; the eyepiece (with a wooden step stool) is at the
 * south-east, and a little star-chart stand waits at the south-west.
 */
function bigTelescope(): Model {
  const g = new Geo(), s = new Geo();
  // round plinth with a brass band, column with gold stars
  g.turned([[0.86, 0], [0.88, 0.1], [0.8, 0.22], [0.6, 0.3], [0.5, 0.36], [0, 0.37]], { c: grad2(STONE_W, 0.2, 0.08) }, 18, 2);
  g.ring(0.85, 0.05, { at: [0, 0.12, 0], c: { y: [BRASS_D, BRASS_L] } }, 20, 4);
  g.turned([[0.4, 0.34], [0.32, 0.5], [0.25, 0.85], [0.25, 1.08], [0.33, 1.2], [0.34, 1.26], [0, 1.28]], { c: { y: [INDIGO, INDIGO_L] } }, 14, 2);
  g.ring(0.27, 0.035, { at: [0, 0.58, 0], c: BRASS }, 14, 3);
  g.ring(0.3, 0.04, { at: [0, 1.17, 0], c: BRASS_L }, 14, 3);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    star(g, 0.075, 0.03, { at: [Math.sin(a) * 0.255, 0.86, Math.cos(a) * 0.255], rot: [0, a, 0], c: GOLD, glow: 0.9 });
  }
  // turntable, yoke and tube, built facing local -z then turned to the north-west
  const yaw = 1.05;
  const a = new Geo();
  a.cyl(0.38, 0.4, 0.1, { at: [0, 1.32, 0], c: { y: [BRASS_D, BRASS_L] } }, 18);
  const P: V3 = [0, 1.66, 0];
  for (const sx of [-1, 1]) {
    lbox(a, 0.11, 0.48, 0.24, { at: [sx * 0.33, 1.56, 0], c: { y: [BRASS_D, BRASS] } }, 0.04);
    a.ball(0.085, { at: [sx * 0.31, P[1], 0], c: BRASS_L }, 8);
  }
  const t = new Geo();
  // tube-local: axis +y, the top of the tube is +z
  t.cyl(0.21, 0.235, 1.5, { at: [0, 0.25, 0], c: { y: ['#AE9CE6', '#D9CFF7'] } }, 18);
  t.cyl(0.285, 0.26, 0.42, { at: [0, 1.17, 0], c: { y: [BRASS, BRASS_L] } }, 18, true);
  t.ring(0.27, 0.045, { at: [0, 1.38, 0], c: BRASS_L }, 16, 5);
  t.disc(0.25, { at: [0, 1.33, 0], c: { fn: (q: THREE.Vector3) => mix('#7FC4F5', '#E6F6FF', Math.max(0, 1 - Math.hypot(q.x - 0.06, q.z - 0.06) / 0.25)) }, glow: 0.7 }, 18);
  t.disc(0.25, { at: [0, 0.96, 0], rot: [Math.PI, 0, 0], c: INDIGO }, 14);
  for (const y of [-0.42, 0.25, 0.92]) t.ring(0.228, 0.036, { at: [0, y, 0], c: { y: [BRASS_D, BRASS_L] } }, 14, 3);
  t.cyl(0.2, 0.225, 0.16, { at: [0, -0.56, 0], c: { y: [BRASS_D, BRASS] } }, 16);
  t.cyl(0.075, 0.09, 0.24, { at: [0, -0.74, 0], c: INDIGO_L }, 10);
  t.ball(0.095, { at: [0, -0.86, 0], s: [1, 0.6, 1], c: INDIGO }, 8);
  t.ring(0.08, 0.025, { at: [0, -0.68, 0], c: BRASS_L }, 10, 4);
  // focus knob
  t.cyl(0.05, 0.05, 0.12, { at: [0.22, -0.5, 0.05], rot: [0, 0, Math.PI / 2], c: BRASS_L }, 8);
  // tiny gold stars around the body
  for (let i = 0; i < 2; i++) {
    const ang = -0.6 + i * 1.2, y = i ? -0.08 : 0.58;
    star(t, 0.06, 0.02, { at: [Math.sin(ang) * 0.235, y, Math.cos(ang) * 0.235], rot: [0, ang, 0], c: GOLD, glow: 0.9 });
  }
  // finder scope on top
  t.cyl(0.055, 0.06, 0.52, { at: [0, 0.62, 0.33], c: { y: [INDIGO_L, '#8E86D6'] } }, 10);
  t.ring(0.06, 0.02, { at: [0, 0.88, 0.33], c: BRASS_L }, 10, 4);
  t.disc(0.05, { at: [0, 0.885, 0.33], c: '#CDEBFF', glow: 0.6 }, 10);
  for (const y of [0.45, 0.78]) pbox(t, 0.05, 0.05, 0.14, { at: [0, y, 0.27], c: BRASS });
  a.merge(t, { at: P, rot: [-(40 * Math.PI) / 180, 0, 0] });
  // step stool at the eyepiece (tube-local back end lies at local +z)
  // two pale steps with lilac nosings (so it reads as a little step stool, not a brown block)
  const st = new Geo(), STEP = lighten(WOOD_L, 0.3);
  lbox(st, 0.5, 0.08, 0.34, { at: [0, 0.27, 0], c: grad(STEP, 0.08) }, 0.03);
  lbox(st, 0.5, 0.06, 0.2, { at: [0, 0.12, 0.2], c: grad(STEP, 0.08) }, 0.025);
  lbox(st, 0.52, 0.03, 0.04, { at: [0, 0.3, 0.17], c: '#B9A8E0' }, 0.012);
  lbox(st, 0.52, 0.03, 0.04, { at: [0, 0.145, 0.3], c: '#B9A8E0' }, 0.012);
  for (const sx of [-1, 1]) lbox(st, 0.07, 0.27, 0.34, { at: [sx * 0.21, 0.13, 0], c: grad(WOOD_L, 0.14) }, 0.025);
  star(st, 0.07, 0.02, { at: [0, 0.2, 0.175], c: CORAL });
  a.merge(st, { at: [0.05, 0, 1.08] });
  g.merge(a, { rot: [0, yaw, 0] });
  // star-chart stand at the south-west
  const ch = new Geo();
  ch.cyl(0.13, 0.15, 0.06, { at: [0, 0.03, 0], c: grad(STONE_W, 0.2) }, 8);
  ch.cyl(0.035, 0.04, 0.66, { at: [0, 0.36, 0], c: WOOD_D }, 6);
  const board = new Geo();
  lbox(board, 0.44, 0.32, 0.04, { c: grad(WOOD, 0.12) }, 0.015);
  lbox(board, 0.38, 0.26, 0.02, { at: [0, 0, 0.022], c: { y: [INDIGO, INDIGO_L] } }, 0.008);
  const dots: [number, number][] = [[-0.13, -0.06], [-0.05, 0.05], [0.04, 0.0], [0.12, 0.08], [0.09, -0.08]];
  dots.forEach(([x, y], i) => board.ball(i === 2 ? 0.022 : 0.014, { at: [x, y, 0.035], s: [1, 1, 0.4], c: i === 2 ? GOLD : '#FFF6D0', glow: 0.8 }, 6));
  for (let i = 0; i < dots.length - 1; i++) {
    const [x0, y0] = dots[i], [x1, y1] = dots[i + 1];
    pbox(board, Math.hypot(x1 - x0, y1 - y0), 0.006, 0.004, { at: [(x0 + x1) / 2, (y0 + y1) / 2, 0.034], rot: [0, 0, Math.atan2(y1 - y0, x1 - x0)], c: '#C9BEF2', glow: 0.4 });
  }
  ch.merge(board, { at: [0, 0.76, 0.04], rot: [-0.7, 0, 0] });
  g.merge(ch, { at: [-1.0, 0, 0.62], rot: [0, 0.35, 0] });
  return { hard: g, soft: s, radius: 0.9, thumb: { y: 1.3 } };
}

/**
 * The star deck on the summit pad (the island levels the ground under it): a round mosaic, radius
 * 2.4, with a big soft gold star, held by a low stone curb (radius 2.56, 8 cm high) whose skirt
 * reaches 0.3 into the ground. The placement sits 0.01 under the ground, so the mosaic layers stand
 * 6–21 mm above it: high enough to read from the game camera, low enough that a character's feet
 * and ground shadow (25 mm up) stay on top.
 */
function starDeck(): Model {
  const g = new Geo();
  // the curb: a chunky lilac stone ring (lathe profile from the outer skirt to the inner lip)
  g.turned([[2.58, -0.3], [2.6, 0.02], [2.57, 0.07], [2.5, 0.09], [2.42, 0.075], [2.38, 0.03], [2.37, 0.0]], { c: { y: [ROCK_D, '#E4DAF8'] } }, 56, 3);
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU;
    pbox(g, 0.03, 0.012, 0.16, { at: [Math.sin(a) * 2.49, 0.085, Math.cos(a) * 2.49], rot: [0, a, 0], c: '#B6A6E2' });
  }
  const Y0 = 0.016, DY = 0.003;
  g.disc(2.4, { at: [0, Y0, 0], c: STONE_WL }, 56);
  g.disc(2.22, { at: [0, Y0 + DY, 0], c: { fn: (q: THREE.Vector3) => mix('#C2B2EC', '#D6C9F5', 0.5 + 0.5 * Math.sin(Math.atan2(q.x, q.z) * 10)) } }, 56);
  g.disc(1.9, { at: [0, Y0 + 2 * DY, 0], c: '#FBF8FF' }, 56);
  // tile seams on the lilac ring
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU;
    pbox(g, 0.035, 0.002, 0.3, { at: [Math.sin(a) * 2.06, Y0 + 1.5 * DY, Math.cos(a) * 2.06], rot: [0, a, 0], c: '#A898DC' });
  }
  const flat = (shape: THREE.Shape, y: number, at: [number, number], c: string, glow = 0): void => {
    g.extrude(shape, 0.002, { at: [at[0], y, at[1]], rot: [-Math.PI / 2, 0, 0], c, glow }, 0, 2);
  };
  flat(starShape(1.66, 5, 0.5, 0.2), Y0 + 3 * DY, [0, 0], '#F2B94E', 0.5);
  flat(starShape(1.3, 5, 0.5, 0.22), Y0 + 4 * DY, [0, 0], '#FFD36B', 0.7);
  flat(starShape(0.64, 5, 0.5, 0.25), Y0 + 5 * DY, [0, 0], '#FFF0BE', 0.95);
  // small stars round the ring and indigo dots between the big star's arms
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.31;
    flat(starShape(0.14, 5, 0.5, 0.25), Y0 + 3 * DY, [Math.sin(a) * 2.06, Math.cos(a) * 2.06], i % 2 ? '#FFD36B' : '#FFF0BE', 0.6);
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + Math.PI / 5 + Math.PI;
    g.disc(0.11, { at: [Math.sin(a) * 1.3, Y0 + 3 * DY, Math.cos(a) * 1.3], c: INDIGO_L }, 12);
  }
  return { hard: g, thumb: { y: 0, zoom: 1.2 } };
}

/** Post about 1.55 tall with a glowing star lamp. c0 = star colour. */
function starLantern(p: Params): Model {
  const c = colorP(p, 'c0', LAMPY);
  const g = new Geo();
  g.cyl(0.17, 0.2, 0.12, { at: [0, 0.06, 0], c: grad(STONE_W, 0.2) }, 10);
  g.cyl(0.06, 0.075, 1.0, { at: [0, 0.6, 0], c: { y: [INDIGO, INDIGO_L] } }, 8);
  g.ring(0.075, 0.028, { at: [0, 0.4, 0], c: BRASS }, 8, 4);
  g.cyl(0.12, 0.07, 0.1, { at: [0, 1.13, 0], c: { y: [BRASS_D, BRASS_L] } }, 10);
  starLamp(g, [0, 1.36, 0], 0.26, c, 1.4);
  return { hard: g, radius: 0.18, thumb: { y: 0.9 } };
}

// ─────────────────────────── trees, bushes, rocks ───────────────────────────

/** Radius of a pine tier profile at height fraction u (matches the control points below). */
function tierR(u: number): number {
  const pts: [number, number][] = [[0, 0.7], [0.2, 1], [0.52, 0.62], [0.9, 0.2], [1, 0]];
  for (let i = 1; i < pts.length; i++) {
    if (u <= pts[i][0]) { const [u0, r0] = pts[i - 1], [u1, r1] = pts[i]; return r0 + (r1 - r0) * ((u - u0) / (u1 - u0)); }
  }
  return 0;
}

/** Chunky three-tier pine with thick snow caps. Params: snow (0..1), c0 = needles. Height 2.6–3.4. */
function pineSnowy(p: Params, rnd: () => number): Model {
  const snow = clamp01(numP(p, 'snow', 1));
  const c = colorP(p, 'c0', '#4E9E98');
  const H = 2.8 + rnd() * 1.0; // overall height 2.6–3.4 (the tiers overlap)
  const w0 = 0.98 + rnd() * 0.2;
  const t = new Geo();
  t.cyl(0.12, 0.19, 0.6, { at: [0, 0.3, 0], c: { y: [BARK, BARK_L] } }, 8);
  for (let i = 0; i < 3; i++) {
    const r = w0 * (1 - i * 0.26) * (0.92 + rnd() * 0.14);
    const h = H * 0.42 * (1 - i * 0.13);
    const y = 0.42 + i * H * 0.235;
    const sw0 = 0.12, sw1 = 0.38 + i * 0.16;
    t.turned([[0, 0], [r * 0.7, 0.02], [r, 0.2 * h], [r * 0.62, 0.52 * h], [r * 0.2, 0.9 * h], [0, h]], {
      at: [0, y, 0], c: { y: [shade(c, 0.28 - i * 0.06), lighten(c, 0.16 + i * 0.07)], pow: 0.9 }, sway: [sw0, sw1],
    }, 9, 2);
    if (snow > 0.02) {
      const ub = 0.66 - 0.24 * snow;
      const ctrl: [number, number][] = [[r * tierR(ub) * 1.0 + 0.02, ub * h - 0.05], [r * tierR(ub) * 1.07 + 0.05, ub * h + 0.02]];
      for (const k of [0.4, 0.8]) { const u = ub + (1 - ub) * k; ctrl.push([r * tierR(u) * 1.05 + 0.045, u * h + 0.05]); }
      ctrl.push([0, h + 0.07]);
      const swAt = (u: number): number => sw0 + (sw1 - sw0) * u;
      t.turned(ctrl, { at: [0, y, 0], c: snowPaint, sway: [swAt(ub), swAt(1)] }, 9, 2);
      // drips round the rim
      const rr = r * tierR(ub) * 1.06 + 0.04;
      const n = 3;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU + rnd() * 0.5;
        const sz = (0.07 + rnd() * 0.05) * (0.6 + snow * 0.5) * (1 - i * 0.15);
        bead(t, { at: [Math.sin(a) * rr, y + ub * h - 0.03, Math.cos(a) * rr], s: [sz * 1.2, sz, sz * 1.2], c: snowPaint, sway: swAt(ub) }, 6, 4);
      }
    }
  }
  if (snow > 0.5) t.ball(0.13, { at: [0, 0.42 + 2 * H * 0.235 + H * 0.42 * 0.74 + 0.04, 0], s: [1, 0.8, 1], c: snowPaint, sway: 0.7 }, 8);
  const g = new Geo();
  g.merge(t, { rot: [(rnd() - 0.5) * 0.09, rnd() * TAU, (rnd() - 0.5) * 0.09] });
  return { soft: g, radius: 0.42, thumb: { y: 1.4 } };
}

/** Round bush with a snow cap. Param snow (0..1, default 1). */
function snowBush(p: Params, rnd: () => number): Model {
  const snow = clamp01(numP(p, 'snow', 1));
  const g = new Geo();
  const r = 0.4 + rnd() * 0.08;
  const lo = '#3F8F86', hi = '#8FD2B4';
  g.ball(r, { at: [0, r * 0.62, 0], s: [1, 0.82, 1], c: { y: [lo, hi] }, sway: [0, 0.1] }, 10);
  g.ball(r * 0.66, { at: [r * 0.62, r * 0.4, r * 0.2], c: { y: [lo, hi] }, sway: [0, 0.08] }, 8);
  g.ball(r * 0.6, { at: [-r * 0.6, r * 0.38, r * 0.15], c: { y: [lo, hi] }, sway: [0, 0.08] }, 8);
  if (snow > 0.02) {
    const k = 0.5 + snow * 0.5;
    snowLump(g, [0, r * 1.22, 0], r * 0.86 * k, 0.42, 0.1);
    snowLump(g, [r * 0.66, r * 0.82, r * 0.22], r * 0.5 * k, 0.45, 0.08);
    snowLump(g, [-r * 0.62, r * 0.76, r * 0.16], r * 0.45 * k, 0.45, 0.08);
  }
  // a few winter berries
  for (let i = 0; i < 3; i++) {
    const a = 0.6 + i * 0.9;
    g.ball(0.045, { at: [Math.sin(a) * r * 0.9, r * 0.55, Math.cos(a) * r * 0.9], c: CORAL, sway: 0.08 }, 6);
  }
  return { soft: g, radius: 0.5, thumb: { y: 0.4 } };
}

/** Rounded lilac rock spires with snow caps: a cluster of 2–4, 4–7 tall at scale 1. Params n, snow. */
function cragSpire(p: Params, rnd: () => number): Model {
  const n = Math.max(2, Math.min(4, Math.round(numP(p, 'n', 3))));
  const snow = clamp01(numP(p, 'snow', 1));
  const g = new Geo();
  const colliders: [number, number, number][] = [];
  const spots: [number, number, number][] = [[0, 0, 5.6 + rnd() * 1.3]];
  const base = rnd() * TAU;
  for (let i = 1; i < n; i++) {
    const a = base + (i / (n - 1)) * TAU * 0.8 + rnd() * 0.4;
    const d = 1.35 + rnd() * 0.5;
    spots.push([Math.sin(a) * d, Math.cos(a) * d * 0.8, 3.8 + rnd() * 1.4]);
  }
  for (const [x, z, h] of spots) {
    // a chunky column with a domed top, gentle facets, a partial snowy ledge and boulders at its foot
    const rb = 0.8 + h * 0.08;
    const w = (): number => 1 + (rnd() - 0.5) * 0.12;
    const prof: [number, number][] = [
      [rb * 1.15, 0], [rb * w(), h * 0.1], [rb * 0.84 * w(), h * 0.3], [rb * 0.74 * w(), h * 0.5],
      [rb * 0.62 * w(), h * 0.68], [rb * 0.52, h * 0.8], [rb * 0.38, h * 0.92], [rb * 0.13, h * 0.995], [0, h],
    ];
    const rAt = (u: number): number => {
      for (let i = 1; i < prof.length; i++) if (u * h <= prof[i][1]) {
        const [r0, y0] = prof[i - 1], [r1, y1] = prof[i];
        return r0 + (r1 - r0) * ((u * h - y0) / (y1 - y0));
      }
      return 0;
    };
    const sp = new Geo();
    sp.turned(prof, { c: { y: [mix(ROCK_D, CLIFF, 0.4), lighten(ROCK, 0.3)], pow: 0.9 }, flat: true }, 9, 2);
    for (let j = 0; j < 2; j++) {
      const a = rnd() * TAU, br = rb * (0.42 + rnd() * 0.15);
      sp.ball(1, { at: [Math.sin(a) * rb * 1.05, br * 0.4, Math.cos(a) * rb * 1.05], rot: [0, a, 0], s: [br * 1.2, br * 0.75, br], c: { y: [mix(ROCK_D, CLIFF, 0.4), lighten(ROCK, 0.2)] }, flat: true }, 7);
    }
    if (snow > 0.02) {
      const lu = 0.48 + rnd() * 0.12;
      if (snow > 0.35) {
        // two soft snow patches hugging the rock halfway up
        for (let j = 0; j < 2; j++) {
          const a = rnd() * TAU, u = lu + j * 0.14, rr = rAt(u) * 0.97;
          bead(sp, { at: [Math.sin(a) * rr, h * u, Math.cos(a) * rr], rot: [0, a, 0], s: [rr * 0.55, 0.2, rr * 0.3], c: snowPaint }, 8, 5);
        }
      }
      const ub = 0.86 - 0.12 * snow;
      sp.turned([[rAt(ub) + 0.02, h * ub - 0.1], [rAt(ub) + 0.1, h * ub], [rAt(0.92) + 0.09, h * 0.92 + 0.04], [rAt(0.99) + 0.06, h + 0.02], [0, h + 0.1]], { c: snowPaint }, 10, 2);
      for (let j = 0; j < 4; j++) {
        const a = (j / 4) * TAU + rnd();
        const rr = rAt(ub) + 0.08;
        bead(sp, { at: [Math.sin(a) * rr, h * ub - 0.07, Math.cos(a) * rr], s: [0.2, 0.16, 0.2], c: snowPaint }, 6, 4);
      }
    }
    g.merge(sp, { at: [x, 0, z], rot: [(rnd() - 0.5) * 0.1, rnd() * TAU, (rnd() - 0.5) * 0.1], s: [1, 1, 0.86] });
    colliders.push([x, z, rb * 1.0]);
  }
  return { hard: g, radius: colliders[0][2], colliders: colliders.slice(1), thumb: { y: 3, zoom: 1.2 } };
}

/** Cluster of faceted ice crystals, 0.6–1.6 tall, with a slow twinkle at the tallest tip. */
function iceCrystal(p: Params, rnd: () => number): Model {
  const g = new Geo();
  const n = 3 + Math.floor(rnd() * 3);
  const H = 0.62 + rnd() * 0.68; // overall height about 0.8–1.6 with the tip
  let tip: V3 = [0, H, 0];
  for (let i = 0; i < n; i++) {
    const h = i === 0 ? H : H * (0.4 + rnd() * 0.4);
    const r = 0.09 + h * 0.07;
    const k = new Geo();
    const tint = i % 2 ? mix(ICE_LO, '#C9BDF2', 0.5) : ICE_LO;
    k.cyl(r, r * 1.1, h, { at: [0, h / 2, 0], c: { y: [shade(tint, 0.12), ICE_HI] }, flat: true, glow: 0.35 }, 6);
    k.cone(r, r * 1.9, { at: [0, h + r * 0.95, 0], c: { y: [ICE_HI, '#FFFFFF'] }, flat: true, glow: 0.5 }, 6);
    const a = i === 0 ? 0 : (i / n) * TAU + rnd() * 0.5;
    const d = i === 0 ? 0 : 0.18 + rnd() * 0.12;
    const lean = i === 0 ? (rnd() - 0.5) * 0.12 : 0.3 + rnd() * 0.25;
    const at: V3 = [Math.sin(a) * d, -0.04, Math.cos(a) * d];
    const rot: V3 = [Math.cos(a) * lean, rnd() * 1, -Math.sin(a) * lean];
    g.merge(k, { at, rot });
    if (i === 0) {
      const v = new THREE.Vector3(0, h + r * 1.9, 0).applyEuler(new THREE.Euler(rot[0], rot[1], rot[2]));
      tip = [at[0] + v.x, at[1] + v.y, at[2] + v.z];
    }
  }
  // snowy base
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.5;
    snowLump(g, [Math.sin(a) * 0.26, 0.02, Math.cos(a) * 0.24], 0.16 + (i % 2) * 0.05, 0.4);
  }
  return {
    hard: g, radius: 0.32, thumb: { y: H * 0.55 },
    dyn: () => {
      const sg = new Geo();
      sg.extrude(starShape(0.09, 4, 0.28, 0.1), 0.01, { c: '#FFFFFF', glow: 1 }, 0.002, 2);
      const m = new THREE.Mesh(sg.build(), MAT.lit);
      m.position.set(tip[0], tip[1] + 0.02, tip[2] + 0.06);
      const ph = rngLite(Math.round(H * 1000))() * TAU;
      return { obj: m, update: (_dt, t) => { const k = Math.max(0.001, Math.sin(t * 0.9 + ph)); m.scale.setScalar(k * k); m.rotation.z = t * 0.6; } };
    },
  };
}

/** Soft white-lavender cloud, 4–7 wide, flat-ish underside, slow bob. Walk-through; place it on the sea. */
function cloudPuff(_p: Params, rnd: () => number): Model {
  const W = 4 + rnd() * 3;
  const n = 4 + Math.floor(rnd() * 4);
  const ph = rnd() * TAU;
  const lo = '#DCD3F4', hi = '#FFFFFF';
  const g = new Geo();
  g.ball(1, { at: [0, W * 0.07, 0], s: [W * 0.5, W * 0.08, W * 0.27], c: { y: [lo, hi] } }, 16);
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0.5 : i / (n - 1);
    const mid = 1 - Math.abs(u - 0.5) * 1.3;
    const r = (W / 5) * (0.55 + mid * 0.55) * (0.85 + rnd() * 0.3);
    const x = (u - 0.5) * W * 0.72 + (rnd() - 0.5) * 0.3;
    const z = (rnd() - 0.5) * W * 0.18;
    g.ball(r, { at: [x, W * 0.07 + r * 0.45, z], s: [1.1, 0.82, 0.92], c: { y: [mix(lo, hi, 0.25), hi], pow: 0.8 } }, 14);
  }
  return {
    thumb: { y: W * 0.15, zoom: 1.2 },
    dyn: () => {
      const m = new THREE.Mesh(g.build(), MAT.plush);
      m.castShadow = false;
      const grp = new THREE.Group();
      grp.add(m);
      return { obj: grp, update: (_dt, t) => { m.position.y = Math.sin(t * 0.35 + ph) * 0.06; m.rotation.y = Math.sin(t * 0.05 + ph) * 0.04; } };
    },
  };
}

// ─────────────────────────── Estela's cabin ───────────────────────────

/** Rounded-top outline (an arch) of width w and height h, base at y = 0. */
function archShape(w: number, h: number): THREE.Shape {
  const r = w / 2, s = new THREE.Shape();
  s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, Math.PI, false); s.lineTo(-r, 0);
  return s;
}

/**
 * Estela's round cabin, about 3.3 wide and 3.4 tall: warm wool-white walls with puffy wool trims,
 * a lilac-indigo cone roof with a snow cap, a round star window glowing warm, a rounded door on the
 * front, a little chimney with slow smoke puffs and a star lantern by the porch.
 */
function estelaCabin(): Model {
  const g = new Geo(), s = new Geo();
  const WALL = '#FFF7EC';
  // stone base and walls
  g.cyl(1.5, 1.56, 0.18, { at: [0, 0.09, 0], c: grad(STONE_W, 0.2) }, 18);
  g.turned([[1.36, 0.16], [1.34, 0.6], [1.3, 1.2], [1.28, 1.56], [0, 1.58]], { c: { y: [mix(WALL, '#E9DDF5', 0.6), WALL] } }, 18, 2);
  // wool trim: a ring of puffs round the foot of the wall
  s.ring(1.37, 0.15, { at: [0, 0.27, 0], s: [1, 0.9, 1], c: { y: ['#EDE4F7', '#FFFFFF'] } }, 22, 6);
  // cone roof with an eave, snow cap and a gold star on top
  g.turned([[1.56, 1.5], [1.58, 1.58], [1.2, 1.85], [0.8, 2.25], [0.42, 2.75], [0.13, 3.22], [0, 3.32]], { c: { y: ['#615DAE', '#9A90DE'], pow: 0.9 } }, 18, 2);
  g.disc(1.56, { at: [0, 1.5, 0], rot: [Math.PI, 0, 0], c: INDIGO_L }, 20);
  g.ring(1.56, 0.055, { at: [0, 1.54, 0], c: INDIGO }, 18, 4);
  s.turned([[0.74, 2.32], [0.8, 2.4], [0.56, 2.65], [0.32, 2.93], [0.11, 3.26], [0, 3.38]], { c: snowPaint }, 16, 2);
  s.ring(0.77, 0.075, { at: [0, 2.34, 0], c: snowPaint }, 18, 5);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.5;
    s.ball(0.085, { at: [Math.sin(a) * 0.8, 2.28, Math.cos(a) * 0.8], s: [1, 1.25, 0.9], c: snowPaint }, 8);
  }
  g.cyl(0.035, 0.035, 0.18, { at: [0, 3.42, 0], c: BRASS_D }, 5);
  star(g, 0.17, 0.07, { at: [0, 3.58, 0], c: { y: [LAMPY_D, '#FFF2B8'] }, glow: 0.9 });
  // chimney with a snow cap (smoke comes from the dyn below)
  const CH: V3 = [0.62, 0, -0.62];
  lbox(g, 0.36, 0.95, 0.36, { at: [CH[0], 2.55, CH[2]], c: grad(ROCK, 0.18) }, 0.06);
  lbox(g, 0.46, 0.12, 0.46, { at: [CH[0], 3.05, CH[2]], c: lighten(ROCK, 0.15) }, 0.04);
  snowLump(s, [CH[0], 3.12, CH[2]], 0.2, 0.3);
  // rounded door with frame, knob and a little star, plus a step stone
  const dz = 1.3;
  g.extrude(archShape(0.84, 1.2), 0.1, { at: [0, 0.18, dz], c: INDIGO_L }, 0.03, 5);
  g.extrude(archShape(0.68, 1.08), 0.12, { at: [0, 0.2, dz + 0.02], c: { y: ['#C98E5E', '#E6B07A'] } }, 0.03, 5);
  for (const x of [-0.16, 0.16]) pbox(g, 0.025, 0.85, 0.02, { at: [x, 0.64, dz + 0.085], c: shade('#D49A66', 0.2) });
  g.ball(0.05, { at: [0.22, 0.72, dz + 0.1], c: BRASS_L }, 6);
  star(g, 0.09, 0.03, { at: [0, 1.02, dz + 0.09], c: LAMPY, glow: 0.6 });
  g.cyl(0.55, 0.58, 0.1, { at: [0, 0.05, dz + 0.4], s: [1, 1, 0.62], c: grad(STONE_W, 0.2) }, 12);
  // round star window (right of the door) and a small round window (left)
  const win = (ang: number, y: number, r: number, starry: boolean): void => {
    const w = new Geo();
    w.cyl(r * 1.22, r * 1.22, 0.08, { rot: [Math.PI / 2, 0, 0], c: INDIGO_L }, 14);
    w.cyl(r, r, 0.1, { rot: [Math.PI / 2, 0, 0], c: starry ? '#F2B860' : '#FFF1C0', glow: 1 }, 14);
    w.hoop(r * 1.12, r * 0.12, { at: [0, 0, 0.05], c: BRASS }, 14, 3);
    if (starry) star(w, r * 0.78, 0.04, { at: [0, -r * 0.04, 0.06], c: { y: ['#FFE9A0', '#FFFBE8'] }, glow: 1.4 }, false, 0.46, 0.16);
    else { pbox(w, r * 2, r * 0.14, 0.04, { at: [0, 0, 0.06], c: WALL }); pbox(w, r * 0.14, r * 2, 0.04, { at: [0, 0, 0.06], c: WALL }); }
    g.merge(w, { at: [Math.sin(ang) * 1.32, y, Math.cos(ang) * 1.32], rot: [0, ang, 0] });
  };
  win(0.72, 1.02, 0.3, true);
  win(-0.78, 1.08, 0.22, false);
  // flower box of tiny alpine flowers under the round window
  const fb = new Geo();
  lbox(fb, 0.46, 0.12, 0.14, { at: [0, -0.33, 0.1], c: grad(WOOD, 0.14) }, 0.03);
  ['#FFFFFF', '#C9B4F4', '#FFE27A', '#FFFFFF'].forEach((c, i) => {
    const x = -0.16 + i * 0.105;
    bead(fb, { at: [x, -0.24, 0.12], s: 0.055, c: { y: ['#4F9E8E', '#8FD2B4'] } }, 6, 4);
    bead(fb, { at: [x + 0.01, -0.19, 0.14], s: [0.04, 0.025, 0.04], c, glow: 0.1 }, 6, 3);
  });
  s.merge(fb, { at: [Math.sin(-0.78) * 1.32, 1.08, Math.cos(-0.78) * 1.32], rot: [0, -0.78, 0] });
  // porch star lantern on a short post, left of the door
  const LP: V3 = [-1.2, 0, 1.3];
  g.cyl(0.11, 0.13, 0.08, { at: [LP[0], 0.04, LP[2]], c: grad(STONE_W, 0.2) }, 8);
  g.cyl(0.04, 0.05, 0.9, { at: [LP[0], 0.5, LP[2]], c: { y: [INDIGO, INDIGO_L] } }, 6);
  starLamp(g, [LP[0], 1.1, LP[2]], 0.15, LAMPY, 1.4);
  // a tiny woodpile on the right
  for (const [x, y, z] of [[1.0, 0.1, 1.05], [1.22, 0.1, 0.82], [1.1, 0.27, 0.95]] as V3[]) {
    g.cyl(0.09, 0.09, 0.5, { at: [x, y, z], rot: [0, 0.8, Math.PI / 2], c: { y: [BARK, BARK_L] } }, 7);
  }
  return {
    hard: g, soft: s, radius: 1.55, thumb: { y: 1.7 },
    dyn: () => risingPuffs({ at: [CH[0], 3.2, CH[2]], n: 4, spread: 0.05, rise: 1.3, size: 0.22, speed: 0.16, seed: 5 }),
  };
}

// ─────────────────────────── warm spring, campfire ───────────────────────────

/** Ring of smooth warm-lilac stones round a pond (param r = inner radius, default 1.9), seats and a bucket. */
function hotspringRim(p: Params, rnd: () => number): Model {
  const R = numP(p, 'r', 1.9);
  const g = new Geo();
  const n = Math.max(8, Math.round((TAU * R) / 0.5));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd() * 0.08;
    const k = 0.2 + rnd() * 0.1, d = R + 0.18 + rnd() * 0.06;
    bead(g, { at: [Math.sin(a) * d, k * 0.3, Math.cos(a) * d], rot: [0, a + rnd(), 0], s: [k * 1.3, k * 0.62, k], c: { y: ['#C6B0DD', '#F2E8F8'] } }, 7, 5);
  }
  // flat sitting stones on the south side and one at the west
  for (const [ang, w] of [[0.45, 0.42], [-0.35, 0.38], [-1.6, 0.4]] as [number, number][]) {
    const d = R + 0.75;
    g.cyl(w, w * 1.08, 0.22, { at: [Math.sin(ang) * d, 0.11, Math.cos(ang) * d], rot: [0, ang, 0], s: [1.25, 1, 0.9], c: grad2('#D9C6EA', 0.16, 0.1) }, 12);
  }
  // wooden bucket with a ladle
  const B: V3 = [Math.sin(1.25) * (R + 0.7), 0, Math.cos(1.25) * (R + 0.7)];
  g.cyl(0.2, 0.16, 0.3, { at: [B[0], 0.15, B[2]], c: grad(WOOD_L, 0.16) }, 12);
  g.disc(0.18, { at: [B[0], 0.27, B[2]], c: '#9BD7F0', glow: 0.1 }, 12);
  for (const y of [0.07, 0.24]) g.ring(0.19 - (0.24 - y) * 0.12, 0.018, { at: [B[0], y, B[2]], c: BRASS_D }, 12, 4);
  g.hoop(0.19, 0.014, { at: [B[0], 0.3, B[2]], rot: [0, 0.4, 0], c: BRASS_D }, 12, 4, Math.PI);
  g.tube([[B[0] + 0.05, 0.25, B[2]], [B[0] + 0.12, 0.42, B[2] + 0.04], [B[0] + 0.15, 0.52, B[2] + 0.06]], 0.02, { c: WOOD_D }, 5, 5);
  return { hard: g, thumb: { y: 0.2, zoom: 1.2 } };
}

/**
 * Steam over a warm spring (walk-through; place it at the water surface): three soft wisps, each a
 * column of tall puffs that rise about 2.2, swell, drift a little and fade out at the top, so the
 * steam reads as rising warmth and not as snowballs lying on the water. Param r = spread.
 */
function hotspringSteam(p: Params): Model {
  const r = numP(p, 'r', 0.75);
  return {
    thumb: { y: 0.9 },
    dyn: () => {
      const geo = new Geo();
      geo.ball(1, { c: { y: ['#EEE8FB', '#FFFFFF'] } }, 10);
      const geom = geo.build();
      const grp = new THREE.Group();
      const puffs: { m: THREE.Mesh; mat: THREE.Material & { opacity: number }; ph: number; ox: number; oz: number; sw: number }[] = [];
      const cols = 3, per = 4;
      for (let c = 0; c < cols; c++) {
        const a = (c / cols) * TAU + 0.5, d = r * (0.55 + 0.45 * (c % 2));
        for (let i = 0; i < per; i++) {
          const mat = softMaterial({ wrap: 0.8, rim: 1.4, transparent: true, opacity: 0, depthWrite: false }) as THREE.Material & { opacity: number };
          const m = new THREE.Mesh(geom, mat);
          m.castShadow = false;
          m.renderOrder = 2;
          grp.add(m);
          puffs.push({ m, mat, ph: i / per + c * 0.13, ox: Math.cos(a) * d, oz: Math.sin(a) * d, sw: 1.3 + c * 0.4 });
        }
      }
      return {
        obj: grp,
        update: (_dt, t) => {
          for (const q of puffs) {
            const u = (t * 0.06 + q.ph) % 1;
            q.m.position.set(q.ox + Math.sin(u * 3 + q.sw * t * 0.2) * 0.12 * (0.3 + u), 0.05 + u * 2.2, q.oz + Math.cos(u * 2.4 + q.sw) * 0.06);
            const k = 0.2 + u * 0.38;
            q.m.scale.set(k * 0.85, k * (1.5 + u * 0.6), k * 0.85);
            q.mat.opacity = 0.5 * Math.min(1, u / 0.12) * Math.pow(1 - u, 1.3);
          }
        },
      };
    },
  };
}

/** Soft round glow (white, alpha falls off from the middle): built from numbers, no canvas needed. */
let HALO_TEX: THREE.DataTexture | null = null;
function haloTex(): THREE.DataTexture {
  if (HALO_TEX) return HALO_TEX;
  const n = 64, d = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const r = Math.hypot(i + 0.5 - n / 2, j + 0.5 - n / 2) / (n / 2);
    const a = Math.pow(clamp01(1 - r), 1.8);
    const k = (j * n + i) * 4;
    d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = Math.round(a * 255);
  }
  HALO_TEX = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  HALO_TEX.needsUpdate = true;
  return HALO_TEX;
}

/** Campfire: a stone ring, crossed logs, glowing embers and a lively stylised flame (dyn). */
function campfire(): Model {
  const g = new Geo();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    g.ball(0.14 + (i % 3) * 0.02, { at: [Math.sin(a) * 0.5, 0.07, Math.cos(a) * 0.5], rot: [0, a, 0], s: [1.2, 0.7, 1], c: { y: ['#A898C2', '#E2DAEE'] } }, 8);
  }
  g.disc(0.42, { at: [0, 0.012, 0], c: '#8E7FA6' }, 14);
  for (const [a, tilt] of [[0.3, 0.75], [2.4, 0.7], [4.4, 0.8]] as [number, number][]) {
    g.cyl(0.055, 0.07, 0.62, { at: [Math.sin(a) * 0.13, 0.22, Math.cos(a) * 0.13], rot: [Math.cos(a) * tilt * 0.6, 0, -Math.sin(a) * tilt * 0.6], c: { y: [BARK, BARK_L] } }, 7);
  }
  for (const a of [0.8, 2.4]) {
    g.cyl(0.07, 0.07, 0.7, { at: [0, 0.07, 0], rot: [Math.PI / 2, a, 0], c: { y: [BARK, BARK_L] } }, 7);
  }
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9, d = 0.1 + (i % 3) * 0.07;
    bead(g, { at: [Math.sin(a) * d, 0.04, Math.cos(a) * d], s: 0.045, c: i % 2 ? '#FF9A4D' : '#FFC75A', glow: 1.3 }, 5, 3);
  }
  return {
    hard: g, radius: 0.6, thumb: { y: 0.35 },
    dyn: () => {
      const grp = new THREE.Group();
      const flame = (h: number, r: number, lo: string, hi: string): THREE.Mesh => {
        const f = new Geo();
        f.turned([[0, 0], [r * 0.85, h * 0.12], [r, h * 0.3], [r * 0.62, h * 0.62], [r * 0.18, h * 0.9], [0, h]], { c: { y: [lo, hi] } }, 10, 3);
        const m = new THREE.Mesh(f.build(), MAT.lit);
        m.castShadow = false;
        grp.add(m);
        return m;
      };
      const parts = [
        { m: flame(0.62, 0.2, '#FF8A4C', '#FFD36B'), x: 0, z: 0, ph: 0 },
        { m: flame(0.42, 0.14, '#FFB34D', '#FFE9A0'), x: 0.09, z: 0.06, ph: 1.7 },
        { m: flame(0.36, 0.12, '#FFB34D', '#FFE9A0'), x: -0.09, z: 0.04, ph: 3.1 },
        { m: flame(0.34, 0.1, '#FFE9A0', '#FFFCE8'), x: 0, z: 0.05, ph: 4.2 },
      ];
      // At dusk and night a warm halo of light round the fire, breathing with the flame. A sprite (it
      // always faces the camera, so it reads the same on the sloping terrace), additive and drawn over
      // the ground and the logs; it fades in with the night glow (none by day).
      const haloMat = new THREE.SpriteMaterial({ map: haloTex(), color: '#FF9A50', transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false });
      const halo = new THREE.Sprite(haloMat);
      halo.position.set(0, 0.45, 0);
      halo.scale.set(3.2, 2.6, 1);
      halo.renderOrder = 6;
      halo.visible = false;
      grp.add(halo);
      return {
        obj: grp,
        update: (_dt, t) => {
          const night = FX.uGlow.value;
          halo.visible = night > 0.02;
          haloMat.opacity = night * (0.5 + Math.sin(t * 7.7) * 0.04 + Math.sin(t * 3.1) * 0.05);
          for (const q of parts) {
            q.m.position.set(q.x, 0.08, q.z);
            q.m.scale.set(1 + Math.sin(t * 7.3 + q.ph) * 0.07, 1 + Math.sin(t * 9.1 + q.ph) * 0.13 + Math.sin(t * 4.3 + q.ph) * 0.06, 1 + Math.cos(t * 6.7 + q.ph) * 0.07);
            q.m.rotation.z = Math.sin(t * 3.1 + q.ph) * 0.07;
          }
        },
      };
    },
  };
}

/** A short log to sit on (along x). Param snow (0..1, default 0) dusts the top. */
function logSeat(p: Params): Model {
  const snow = clamp01(numP(p, 'snow', 0));
  const g = new Geo(), s = new Geo();
  g.cyl(0.21, 0.22, 0.95, { at: [0, 0.21, 0], rot: [0, 0, Math.PI / 2], c: { fn: (q: THREE.Vector3) => mix(shade(BARK, 0.2), BARK_L, Math.min(1, Math.max(0, (q.x + 0.22) / 0.44))) } }, 10, true);
  for (const k of [-1, 1]) {
    g.disc(0.21, { at: [k * 0.475, 0.21, 0], rot: [0, 0, -k * Math.PI / 2], c: { fn: (q: THREE.Vector3) => (Math.floor(Math.hypot(q.x, q.z) / 0.06) % 2 ? new THREE.Color().set(WOOD_L) : lighten(WOOD_L, 0.25)) } }, 10);
  }
  g.cyl(0.03, 0.04, 0.12, { at: [0.15, 0.36, 0.14], rot: [0.9, 0, 0], c: BARK }, 5);
  if (snow > 0.02) s.ball(0.2, { at: [-0.1, 0.4, 0], s: [1.9 * (0.5 + snow * 0.5), 0.25, 0.8], c: snowPaint }, 10);
  return { hard: g, soft: s, colliders: [[-0.3, 0, 0.24], [0.3, 0, 0.24]], thumb: { y: 0.2 } };
}

// ─────────────────────────── snow play ───────────────────────────

/** Snowman, about 1.6 tall: twig arms, carrot nose, lilac scarf with a star, a bucket for a hat (`bare`: without hat or right arm, which the secret of the snowman moves). */
function snowman(p: Params = {}): Model {
  const g = new Geo(), s = new Geo();
  s.ball(0.39, { at: [0, 0.35, 0], s: [1, 0.92, 1], c: snowPaint }, 12);
  s.ball(0.29, { at: [0, 0.86, 0], s: [1, 0.94, 1], c: snowPaint }, 12);
  s.ball(0.22, { at: [0, 1.22, 0.01], c: snowPaint }, 12);
  // face
  for (const k of [-1, 1]) {
    s.ball(0.03, { at: [k * 0.075, 1.27, 0.19], s: [1, 1.15, 0.7], c: INK }, 6);
    s.ball(0.01, { at: [k * 0.075 + 0.01, 1.285, 0.21], c: '#FFFFFF' }, 4);
    s.ball(0.035, { at: [k * 0.13, 1.18, 0.16], s: [1, 0.7, 0.5], c: '#FFB3C1' }, 5);
  }
  s.cone(0.042, 0.2, { at: [0, 1.21, 0.3], rot: [Math.PI / 2, 0, 0], c: { y: ['#FF9A4D', '#FFB86B'] } }, 8);
  for (let i = 0; i < 5; i++) {
    const a = -0.6 + i * 0.3;
    bead(s, { at: [Math.sin(a) * 0.09, 1.12 - Math.cos(a) * 0.03, 0.2 - Math.abs(a) * 0.03], s: 0.016, c: INK }, 4, 3);
  }
  // buttons
  for (const y of [0.98, 0.86, 0.74]) s.ball(0.032, { at: [0, y, 0.28 - Math.abs(y - 0.86) * 0.25], s: [1, 1, 0.6], c: CORAL }, 6);
  // scarf: a ring at the neck and a hanging end with a little star
  s.ring(0.2, 0.06, { at: [0, 1.04, 0.01], s: [1, 0.8, 1], c: { y: ['#9F8BE0', '#C4B4F2'] } }, 12, 5);
  lbox(s, 0.13, 0.34, 0.05, { at: [0.12, 0.88, 0.22], rot: [0.25, 0, 0.15], c: { y: ['#9F8BE0', '#C4B4F2'] } }, 0.02);
  for (const x of [0.07, 0.12, 0.17]) s.ball(0.018, { at: [x + 0.01, 0.7, 0.26], c: '#C4B4F2' }, 5);
  star(s, 0.045, 0.02, { at: [0.12, 0.82, 0.26], rot: [0.25, 0, 0.15], c: GOLD });
  // twig arms with a little fork
  for (const k of p.bare ? [-1] : [-1, 1]) {
    const a0: V3 = [k * 0.24, 0.92, 0.02], a1: V3 = [k * 0.48, 1.08, 0.06], a2: V3 = [k * 0.62, 1.22, 0.05];
    g.taper([a0, a1, a2], t => 0.03 - t * 0.012, { c: { y: [BARK, BARK_L] } }, 6, 5, false);
    g.taper([a1, [k * 0.6, 1.1, 0.12], [k * 0.66, 1.08, 0.16]], t => 0.02 - t * 0.008, { c: BARK_L }, 3, 4, false);
  }
  // upside-down bucket hat
  if (p.bare) return { hard: g, soft: s, radius: 0.4, thumb: { y: 0.85 } };
  g.cyl(0.13, 0.17, 0.2, { at: [0.02, 1.47, 0], rot: [0, 0, -0.12], c: { y: [shade(CORAL, 0.12), lighten(CORAL, 0.15)] } }, 11);
  g.ring(0.17, 0.02, { at: [0.008, 1.375, 0], rot: [0, 0, -0.12], c: shade(CORAL, 0.25) }, 11, 3);
  g.hoop(0.16, 0.012, { at: [0.02, 1.44, 0], rot: [0, 0, -0.12], c: BRASS_D }, 12, 4, Math.PI);
  return { hard: g, soft: s, radius: 0.4, thumb: { y: 0.85 } };
}

/** Small wooden sled with a rope, about 1.1 long, front toward +z. */
function sled(): Model {
  const g = new Geo();
  for (const x of [-0.21, 0.21]) {
    g.tube([[x, 0.04, -0.45], [x, 0.04, 0.25], [x, 0.08, 0.45], [x, 0.22, 0.55], [x, 0.32, 0.47]], 0.03, { c: { y: [shade(CORAL, 0.25), CORAL] } }, 10, 5);
    for (const z of [-0.32, 0.0, 0.28]) pbox(g, 0.05, 0.16, 0.05, { at: [x, 0.12, z], c: WOOD_D });
  }
  for (let i = 0; i < 4; i++) lbox(g, 0.54, 0.045, 0.15, { at: [0, 0.22, -0.34 + i * 0.19], c: grad(WOOD_L, 0.1) }, 0.02);
  star(g, 0.05, 0.02, { at: [0, 0.245, 0.05], rot: [-Math.PI / 2, 0, 0], c: INDIGO_L });
  g.tube([[-0.21, 0.3, 0.5], [-0.12, 0.18, 0.68], [0, 0.03, 0.85], [0.18, 0.02, 0.92], [0.3, 0.02, 0.8], [0.21, 0.3, 0.5]], 0.016, { c: ROPE }, 16, 4);
  return { hard: g, thumb: { y: 0.15 } };
}

/** A little pyramid of snowballs (6 + 3 + 1). */
function snowballPile(): Model {
  const s = new Geo();
  const r = 0.12;
  // triangular layers stacked on one centroid (rows 3, 2, 1)
  const layer = (rows: number, y: number): void => {
    for (let i = 0; i < rows; i++) for (let j = 0; j <= i; j++) {
      const x = (j - i / 2) * r * 2, z = (i - ((rows - 1) * 2) / 3) * r * Math.sqrt(3);
      s.ball(r, { at: [x, y, z], c: snowPaint }, 9);
    }
  };
  layer(3, r * 0.95);
  layer(2, r * 2.55);
  layer(1, r * 4.15);
  return { soft: s, thumb: { y: 0.2 } };
}

// ─────────────────────────── lookout, pennants, trail ───────────────────────────

/** A 2-unit section of chunky wooden railing along x. */
function lookoutRail(): Model {
  const g = new Geo();
  for (const x of [-1, 1]) {
    lbox(g, 0.16, 0.86, 0.16, { at: [x, 0.43, 0], c: grad(WOOD, 0.16) }, 0.04);
    g.ball(0.1, { at: [x, 0.9, 0], c: WOOD_L }, 8);
  }
  g.cyl(0.07, 0.07, 2.0, { at: [0, 0.78, 0.0], rot: [0, 0, Math.PI / 2], c: { y: [WOOD, WOOD_L] } }, 8);
  lbox(g, 1.9, 0.08, 0.06, { at: [0, 0.42, 0.02], c: grad(WOOD_L, 0.12) }, 0.025);
  for (const x of [-0.5, 0, 0.5]) lbox(g, 0.07, 0.36, 0.05, { at: [x, 0.6, 0.0], c: grad(WOOD_L, 0.12) }, 0.02);
  star(g, 0.06, 0.02, { at: [0, 0.6, 0.035], c: INDIGO_L });
  return { hard: g, colliders: [[-0.8, 0, 0.18], [-0.27, 0, 0.18], [0.27, 0, 0.18], [0.8, 0, 0.18]], thumb: { y: 0.5 } };
}

/** Walk-under arch: two posts and a hanging board that shows a little star (no text). */
function lookoutArch(): Model {
  const g = new Geo();
  for (const sx of [-1, 1]) {
    const x = sx * 1.15;
    g.cyl(0.18, 0.2, 0.12, { at: [x, 0.06, 0], c: grad(STONE_W, 0.2) }, 8);
    lbox(g, 0.2, 2.45, 0.2, { at: [x, 1.27, 0], c: grad(WOOD, 0.16) }, 0.04);
    g.ball(0.11, { at: [x, 2.72, 0], c: BRASS_L }, 8);
  }
  g.tube([[-1.4, 2.5, 0], [0, 2.58, 0], [1.4, 2.5, 0]], 0.11, { c: { y: [WOOD, WOOD_L] } }, 10, 7);
  for (const sx of [-1, 1]) g.ball(0.11, { at: [sx * 1.4, 2.5, 0], c: WOOD_L }, 7);
  for (const x of [-0.4, 0.4]) g.tube([[x, 2.48, 0.02], [x, 2.22, 0.03]], 0.014, { c: ROPE }, 2, 4);
  lbox(g, 1.0, 0.5, 0.07, { at: [0, 1.98, 0.03], c: grad(WOOD_L, 0.12) }, 0.03);
  lbox(g, 0.88, 0.38, 0.04, { at: [0, 1.98, 0.065], c: { y: [INDIGO, INDIGO_L] } }, 0.015);
  star(g, 0.14, 0.03, { at: [0, 1.98, 0.09], c: { y: [LAMPY_D, '#FFF2B8'] }, glow: 0.7 });
  for (const [x, y] of [[-0.3, 2.07], [0.3, 1.9], [-0.22, 1.88], [0.27, 2.08]] as [number, number][]) g.ball(0.018, { at: [x, y, 0.085], c: '#FFF6D0', glow: 0.6 }, 5);
  return { hard: g, colliders: [[-1.15, 0, 0.16], [1.15, 0, 0.16]], thumb: { y: 1.4 } };
}

/** A string of small star flags between two poles 4 apart (x = ±2), gently swaying. */
function starPennants(): Model {
  const g = new Geo(), s = new Geo();
  for (const sx of [-1, 1]) {
    g.cyl(0.11, 0.13, 0.1, { at: [sx * 2, 0.05, 0], c: grad(STONE_W, 0.2) }, 8);
    g.cyl(0.045, 0.055, 2.15, { at: [sx * 2, 1.12, 0], c: { y: [WOOD, WOOD_L] } }, 7);
    g.ball(0.075, { at: [sx * 2, 2.24, 0], c: BRASS_L }, 7);
  }
  const yAt = (x: number): number => 2.08 - 0.38 * (1 - (x / 2) ** 2);
  const pts: V3[] = [];
  for (let i = 0; i <= 8; i++) { const x = -2 + i * 0.5; pts.push([x, yAt(x), 0]); }
  s.tube(pts, 0.014, { c: ROPE, sway: 0.05 }, 16, 4);
  const cols = [INDIGO_L, LAMPY, CORAL, '#9FDCC0'];
  const nf = 9;
  for (let i = 0; i < nf; i++) {
    const x = -1.6 + (i / (nf - 1)) * 3.2;
    const c = cols[i % cols.length];
    star(s, 0.19, 0.04, { at: [x, yAt(x) - 0.2, 0], rot: [0, 0, (i % 2 ? 0.08 : -0.08)], c: { y: [shade(c, 0.12), lighten(c, 0.15)] }, sway: [0.28, 0.08] }, false);
  }
  return { hard: g, soft: s, colliders: [[-2, 0, 0.14], [2, 0, 0.14]], thumb: { y: 1.4 } };
}

/** A small stack of 4–5 flat stones (a trail marker), 0.7–1.1 tall. Param snow (0..1, default 0). */
function cairn(p: Params, rnd: () => number): Model {
  const snow = clamp01(numP(p, 'snow', 0));
  const g = new Geo();
  const n = 4 + Math.floor(rnd() * 2);
  let y = 0, x = 0, z = 0;
  const target = 0.7 + rnd() * 0.4;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const r = 0.34 - u * 0.2 + (rnd() - 0.5) * 0.04;
    const th = (target / n) * (1.15 - u * 0.3);
    x += (rnd() - 0.5) * 0.05; z += (rnd() - 0.5) * 0.05;
    const c = i % 2 ? ROCK : '#D6CCEE';
    g.ball(r, { at: [x, y + th / 2, z], rot: [(rnd() - 0.5) * 0.12, rnd() * TAU, (rnd() - 0.5) * 0.12], s: [1, th / (r * 2), 0.85], c: { y: [shade(c, 0.18), lighten(c, 0.2)] } }, 10);
    y += th * 0.92;
  }
  if (snow > 0.02) snowLump(g, [x, y + 0.02, z], 0.12 + snow * 0.04, 0.5);
  return { hard: g, radius: 0.3, thumb: { y: 0.4 } };
}

/** Wooden sign post with a painted mountain and a star (no text). */
function welcomeSignCumbre(): Model {
  const g = new Geo(), s = new Geo();
  for (const x of [-0.62, 0.62]) {
    g.cyl(0.13, 0.15, 0.08, { at: [x, 0.04, 0], c: grad(STONE_W, 0.2) }, 8);
    lbox(g, 0.13, 1.55, 0.13, { at: [x, 0.78, 0], c: grad(WOOD, 0.16) }, 0.035);
  }
  lbox(g, 1.5, 0.95, 0.09, { at: [0, 1.12, 0.06], c: grad(WOOD_L, 0.12) }, 0.04);
  lbox(g, 1.34, 0.8, 0.04, { at: [0, 1.12, 0.11], c: { y: ['#D9CCF5', '#BFE0FA'] } }, 0.02);
  const mtn = roundedPoly([new THREE.Vector2(-0.55, -0.3), new THREE.Vector2(0.5, -0.3), new THREE.Vector2(0.02, 0.3)], 0.07);
  g.extrude(mtn, 0.03, { at: [-0.05, 1.08, 0.14], c: { y: ['#A897D6', '#C3B4E6'] } }, 0.008, 2);
  const cap = roundedPoly([new THREE.Vector2(-0.16, 0.12), new THREE.Vector2(-0.04, 0.06), new THREE.Vector2(0.04, 0.11), new THREE.Vector2(0.17, 0.1), new THREE.Vector2(0.02, 0.3)], 0.04);
  g.extrude(cap, 0.03, { at: [-0.05, 1.08, 0.16], c: SNOW }, 0.008, 2);
  lbox(g, 1.3, 0.12, 0.03, { at: [0, 0.78, 0.14], c: '#A8DCCB' }, 0.012);
  star(g, 0.11, 0.03, { at: [0.45, 1.36, 0.15], c: { y: [LAMPY_D, '#FFF2B8'] }, glow: 0.6 });
  for (const [x, y] of [[0.22, 1.43], [-0.48, 1.38], [0.6, 1.18]] as [number, number][]) g.ball(0.018, { at: [x, y, 0.14], c: '#FFFFFF' }, 5);
  s.ball(0.2, { at: [0, 1.6, 0.05], s: [3.6, 0.32, 0.55], c: snowPaint }, 12);
  return { hard: g, soft: s, colliders: [[-0.62, 0, 0.15], [0.62, 0, 0.15]], thumb: { y: 1.0 } };
}

// ─────────────────────────── scatter ───────────────────────────

/** Low patch of tiny mountain flowers (white, lilac, yellow). Walk-through. */
function alpineFlowers(_p: Params, rnd: () => number): Model {
  const g = new Geo();
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + rnd();
    bead(g, { at: [Math.sin(a) * 0.12, 0.03, Math.cos(a) * 0.1], s: [0.16, 0.07, 0.13], c: { y: ['#5FAE8C', '#A8DCB4'] }, sway: 0.1 }, 6, 4);
  }
  const cols = ['#FFFFFF', '#C9B4F4', '#FFE27A', '#FFFFFF', '#B8A4EE'];
  const n = 7 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const a = rnd() * TAU, d = 0.05 + rnd() * 0.24;
    const x = Math.sin(a) * d, z = Math.cos(a) * d, y = 0.07 + rnd() * 0.08;
    const c = cols[i % cols.length], r = 0.04 + rnd() * 0.02;
    g.cyl(0.008, 0.01, y, { at: [x, y / 2, z], c: '#5FAE8C', sway: [0, 0.4] }, 4, true);
    bead(g, { at: [x, y, z], s: [r, r * 0.4, r], c: { y: [shade(c, 0.1), lighten(c, 0.2)] }, sway: 0.4 }, 6, 3);
    bead(g, { at: [x, y + r * 0.2, z], s: r * 0.35, c: c === '#FFE27A' ? '#FFB84D' : '#FFD75E', sway: 0.4 }, 4, 3);
  }
  return { soft: g, thumb: { y: 0.1 } };
}

/** Small tuft of dry grass poking out of a little snow mound (for the terraces). Walk-through. */
function snowTuft(_p: Params, rnd: () => number): Model {
  const g = new Geo();
  snowLump(g, [0, 0.0, 0], 0.17, 0.32);
  const n = 5 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const a = rnd() * TAU, d = rnd() * 0.07, h = 0.18 + rnd() * 0.16, lean = 0.2 + rnd() * 0.3;
    g.cone(0.025, h, { at: [Math.cos(a) * d, h / 2 + 0.02, Math.sin(a) * d], rot: [Math.sin(a) * lean, 0, -Math.cos(a) * lean], c: { y: ['#B9B07E', '#EDE3B4'] }, sway: [0, 0.8] }, 5);
  }
  return { soft: g, thumb: { y: 0.1 } };
}

defineModels({
  big_telescope: bigTelescope, star_deck: starDeck, star_lantern: starLantern,
  pine_snowy: pineSnowy, snow_bush: snowBush, crag_spire: cragSpire, ice_crystal: iceCrystal, cloud_puff: cloudPuff,
  estela_cabin: estelaCabin, hotspring_rim: hotspringRim, hotspring_steam: hotspringSteam,
  campfire, log_seat: logSeat, snowman, sled, snowball_pile: snowballPile,
  lookout_rail: lookoutRail, lookout_arch: lookoutArch, star_pennants: starPennants, cairn,
  welcome_sign_cumbre: welcomeSignCumbre, alpine_flowers: alpineFlowers, snow_tuft: snowTuft,
});
