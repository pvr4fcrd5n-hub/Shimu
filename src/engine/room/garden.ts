/**
 * Mi jardín, the land itself: a floating piece of meadow whose grass drips over two layers of earth,
 * the player's own house at the back left with its door on the garden, a fence along the two back
 * sides with shrubs and a pair of small trees behind it, and the ground drawn by the pattern shader
 * (./patterns.ts). The two open sides face the camera. Same coordinates as the inside of the house
 * (./shell.ts): cell (x, z) covers [x·c, (x+1)·c] × [z·c, (z+1)·c], the door is on the side x = 0.
 */
import * as THREE from 'three';
import type { Hex } from '../../core/types';
import { CONFIG } from '../../core/config';
import { roomFeatures } from '../../core/room';
import { Geo, rng, roundedPoly, type V3 } from '../kit/geo';
import { MAT } from '../kit/material';
import { lighten, mix, shade, type ColorLike } from '../kit/palette';
import { buildModel } from '../models';
import { crown, rose } from '../models/furniture/garden_plants';
import { bar, bulbs, post } from '../models/furniture/garden_play';
import { bead, blossom, bush, grad2, lbox, pbox } from '../models/props/common';
import { DEFAULT_STYLE, grassOf, patternMaterial, setPattern } from './patterns';
import { CELL, type PlaceShell } from './shell';

const PI = Math.PI, TAU = PI * 2;

/** Grass past the cells toward the camera, the strip behind the fences, the ground under the house. */
const OPEN = 0.3, BACK = 0.85, HOUSE_X = -3.2, HOUSE_Z = 3.95, ROUND = 0.6;
/** Where the house stands (its front looks along +x) so that its door meets the doorway cells. */
const HOUSE_AT: V3 = [-1.67, 0, 1.88];
/** Height of the house at each stage of its growth (roof, towers and what is on them). */
const HOUSE_H = [3.8, 3.8, 5.15, 5.75, 6.85];
/** The fence stands a hand behind the first cells. The one on the left begins past the house. */
const FENCE_AT = -0.12, FENCE_Z = 3.78;

type Style = { pattern: string; colors: Hex[] };
/** The fence a garden begins with. */
export const DEFAULT_FENCE: Style = { pattern: 'picket', colors: ['#FFFAF0', '#FFC4DC'] };

const SOIL_L = '#C99770', SOIL = '#A9785A', SOIL_D = '#85614F', PEBBLE = '#D9CDE2';
const PETALS = ['#FF9CC0', '#FFE27A', '#FFFFFF', '#C9B4F4', '#FFB48A', '#A8DDF5'];

// ───────────────────────── the land ─────────────────────────

/** The edge of the land seen from above (as a shape in x, -z), moved `d` inward. */
function outline(S: number, d = 0): THREE.Shape {
  const v = (x: number, z: number): THREE.Vector2 => new THREE.Vector2(x, -z);
  return roundedPoly([
    v(HOUSE_X + d, -BACK + d), v(S + OPEN - d, -BACK + d), v(S + OPEN - d, S + OPEN - d),
    v(-BACK + d, S + OPEN - d), v(-BACK + d, HOUSE_Z - d), v(HOUSE_X + d, HOUSE_Z - d),
  ], ROUND);
}

const FLAT: V3 = [-PI / 2, 0, 0];

interface Rim { x: number; z: number; nx: number; nz: number; s: number; front: boolean }
/** Points along the edge every `step`, with the direction that looks away from the land. */
function rim(S: number, step: number, d = 0): Rim[] {
  const sh = outline(S, d), n = Math.round(sh.getLength() / step), pts = sh.getSpacedPoints(n), out: Rim[] = [];
  const len = sh.getLength();
  for (let i = 0; i < n; i++) {
    const a = pts[(i + n - 1) % n], b = pts[i + 1], l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const nx = -(b.y - a.y) / l, nz = -(b.x - a.x) / l;
    out.push({ x: pts[i].x, z: -pts[i].y, nx, nz, s: (i / n) * len, front: nx + nz > -0.3 });
  }
  return out;
}

/** A band hanging on the edge: every point gives how far down it starts and ends. Rounded like dough. */
function band(g: Geo, edge: Rim[], at: (r: Rim) => [number, number], out: number, top: ColorLike, low: ColorLike): void {
  const pos: number[] = [], idx: number[] = [], rows: [number, number][] = [[0, 0], [1, 0.22], [1.12, 0.62], [0.55, 0.94], [-0.4, 1]];
  for (const r of edge) {
    const [y0, y1] = at(r);
    for (const [o, k] of rows) pos.push(r.x + r.nx * out * o, y0 + (y1 - y0) * k, r.z + r.nz * out * o);
  }
  const m = rows.length, n = edge.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    if (!edge[i].front && !edge[j].front) continue;
    for (let k = 0; k < m - 1; k++) { const a = i * m + k, b = j * m + k; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const y = (p: THREE.Vector3): number => p.y;
  g.add(geo, { c: { fn: p => mix(low, top, Math.min(1, Math.max(0, 1 + (y(p) + 0.03) / 0.3))) } });
}

function land(S: number, grass: ColorLike): { hard: Geo; soft: Geo } {
  const g = new Geo(), s = new Geo(), rnd = rng(77 + Math.round(S * 10));
  // grass, then two layers of earth, each a step further in
  const slab = (d: number, y0: number, y1: number, bevel: number, top: ColorLike, low: ColorLike): void => {
    const h = y0 - y1;
    g.extrude(outline(S, d + bevel), h, { at: [0, (y0 + y1) / 2, 0], rot: FLAT, c: { fn: p => mix(low, top, Math.min(1, Math.max(0, p.z / h + 0.5))) } }, bevel, 5);
  };
  slab(0, -0.012, -0.2, 0.06, grass, shade(grass, 0.2));
  slab(0.07, -0.1, -0.84, 0.14, SOIL_L, SOIL);
  slab(0.42, -0.6, -1.34, 0.24, SOIL, SOIL_D);
  // grass dripping over the edge, in round drops of every length
  const edge = rim(S, 0.036), drops: [number, number, number][] = [];
  const total = edge[edge.length - 1].s;
  for (let c = 0.1; c < total;) { const w = 0.1 + rnd() * 0.13; drops.push([c + w, w, 0.06 + rnd() * rnd() * 0.3 + w * 0.35]); c += w * 1.9; }
  let k = 0;
  band(g, edge, r => {
    while (k < drops.length - 1 && r.s > drops[k][0] + drops[k][1]) k++;
    const [c, w, l] = drops[k], u = (r.s - c) / w;
    return [-0.03, -0.17 - (Math.abs(u) < 1 ? l * Math.sqrt(1 - u * u) : 0)];
  }, 0.05, lighten(grass, 0.05), shade(grass, 0.16));
  // a paler vein in the earth, small stones, and lumps of earth hanging under the land
  const vein = rim(S, 0.12, 0.07);
  band(g, vein, r => { const y = -0.56 + Math.sin(r.s * 1.7) * 0.035 + Math.sin(r.s * 0.63 + 1) * 0.04; return [y, y - 0.06]; }, 0.018, '#E3BC94', '#D9AE86');
  for (const r of rim(S, 0.55, 0.07)) {
    if (!r.front || rnd() < 0.45) continue;
    const q = 0.035 + rnd() * rnd() * 0.075;
    bead(g, { at: [r.x - r.nx * q * 0.35, -0.42 - rnd() * 0.32, r.z - r.nz * q * 0.35], s: [q * 1.25, q * 0.85, q * 1.25], c: grad2(mix(PEBBLE, '#BFA9C9', rnd() * 0.6), 0.22, 0.12) }, 8, 5);
  }
  for (const r of rim(S, 0.8, 0.95)) {
    if (!r.front) continue;
    const q = 0.34 + rnd() * 0.26;
    bead(g, { at: [r.x, -1.26 - rnd() * 0.1, r.z], s: [q, q * (0.9 + rnd() * 0.9), q], c: { y: [shade(SOIL_D, 0.34), SOIL_D] } }, 10, 8);
  }
  // the open edge: tufts of grass and tiny flowers, none taller than a hand
  for (const r of rim(S, 0.21, 0.15)) {
    if (r.nx + r.nz < 0.6 || r.z < 0.2 || rnd() < 0.36) continue;
    const x = r.x - r.nx * rnd() * 0.07, z = r.z - r.nz * rnd() * 0.07;
    if (rnd() < 0.26) blossom(s, [x, 0.045 + rnd() * 0.02, z], PETALS[Math.floor(rnd() * PETALS.length)], 0.04 + rnd() * 0.012, 0.1);
    else for (let i = -1; i <= 1; i++) {
      const h = 0.07 + rnd() * 0.05;
      s.cone(0.014, h, { at: [x + i * 0.02, h * 0.46, z - i * 0.02], rot: [i * 0.22, 0, i * 0.22], c: { y: [shade(grass, 0.12), lighten(grass, 0.16)] }, sway: [0, 0.25] }, 4);
    }
  }
  return { hard: g, soft: s };
}

/** What grows behind the fences: shrubs, tall flowers and one small tree at each end. */
function hedgerow(S: number): Geo {
  const s = new Geo(), rnd = rng(1301);
  const LEAVES = ['#86D49A', '#74C9A0', '#A2DC8C', '#8FD3B4'];
  const pick = <T,>(l: T[]): T => l[Math.floor(rnd() * l.length)];
  const plant = (x: number, z: number): void => {
    if (rnd() < 0.34) {
      // tall spires full of flowers, out of a low clump of leaves
      const c = pick(PETALS);
      for (let i = 0; i < 3; i++) {
        const a = i * 2.1 + rnd(), X = x + Math.cos(a) * 0.13, Z = z + Math.sin(a) * 0.1, h = 0.86 + rnd() * 0.34;
        s.cyl(0.013, 0.018, h, { at: [X, h / 2, Z], c: '#5FBE80', sway: [0, 0.3] }, 5, true);
        for (let j = 0; j < 9; j++) {
          const t = 0.46 + (j / 9) * 0.56, b = j * 2.4 + i, r = 0.075 - j * 0.0055;
          bead(s, { at: [X + Math.cos(b) * r * 0.62, h * t, Z + Math.sin(b) * r * 0.62], s: r, c: { y: [shade(c, 0.14), lighten(c, 0.26)] }, sway: 0.1 + t * 0.2 }, 7, 5);
        }
      }
      bead(s, { at: [x, 0.16, z], s: [0.3, 0.26, 0.26], c: { y: [shade('#86D49A', 0.24), '#A2DC8C'] }, sway: 0.05 }, 10, 7);
    } else bush(s, [x, -0.02, z], 0.4 + rnd() * 0.13, pick(LEAVES), rnd() < 0.72 ? pick(PETALS) : undefined, 9, rnd() * 9);
  };
  for (let x = 0.3; x < S - 0.6; x += 0.5 + rnd() * 0.14) plant(x, -0.52 + rnd() * 0.06);
  for (let z = HOUSE_Z + 0.6; z < S - 0.65; z += 0.5 + rnd() * 0.14) plant(-0.52 + rnd() * 0.06, z);
  const tree = (x: number, z: number, h: number, r: number, leaf: ColorLike, fruit: ColorLike): void => {
    s.taper([[x, 0, z], [x + 0.02, h * 0.5, z], [x, h, z]], t => 0.085 - t * 0.03, { c: { y: ['#9A6E5C', '#C48F6E'] } }, 6, 8);
    const c = crown(s, [x, h + r * 0.55, z], r, rnd, leaf, 7, 0.22);
    // small flowers all over the side that is seen
    for (let i = 0; i < 9; i++) {
      const a = PI / 4 + (rnd() - 0.5) * 2.6, e = rnd() * 0.95 - 0.1;
      const d: V3 = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
      let far = r * 0.9;
      for (const [px, py, pz, pr] of c.puffs) { const b = (px - x) * d[0] + (py - c.at[1]) * d[1] + (pz - z) * d[2], q = b * b - ((px - x) ** 2 + (py - c.at[1]) ** 2 + (pz - z) ** 2) + pr * pr; if (q > 0) far = Math.max(far, b + Math.sqrt(q)); }
      bead(s, { at: [x + d[0] * far, c.at[1] + d[1] * far, z + d[2] * far], s: 0.045, c: { y: [shade(fruit, 0.08), lighten(fruit, 0.3)] }, sway: 0.2 }, 6, 4);
    }
  };
  tree(S - 0.12, -0.46, 0.62, 0.52, '#7FD0A2', '#FFC4DC');
  tree(-0.46, S - 0.1, 0.52, 0.46, '#A5DC88', '#FFE27A');
  return s;
}

// ───────────────────────── fences ─────────────────────────

/** A slat with a round top. */
const slat = (w: number, h: number): THREE.Shape => {
  const r = w / 2, sh = new THREE.Shape();
  sh.moveTo(-r, 0); sh.lineTo(r, 0); sh.lineTo(r, h - r); sh.absarc(0, h - r, r, 0, PI, false); sh.lineTo(-r, 0);
  return sh;
};

/** A stretch of fence from x = 0 to x = L, its good side toward +z. Also drawn as a sample in the shops. */
export function fenceRun(style: Style, L: number, seed = 5): { hard: Geo; soft: Geo } {
  const h = new Geo(), s = new Geo(), rnd = rng(seed);
  const c0 = style.colors[0] ?? DEFAULT_FENCE.colors[0], c1 = style.colors[1] ?? c0, c2 = style.colors[2] ?? c1;
  const posts = Math.max(1, Math.round(L)), gap = L / posts;
  const every = (step: number, fn: (x: number, i: number, w: number) => void): void => { const n = Math.max(1, Math.round(L / step)), w = L / n; for (let i = 0; i < n; i++) fn((i + 0.5) * w, i, w); };
  const eachPost = (fn: (x: number, i: number) => void): void => { for (let i = 0; i <= posts; i++) fn(Math.min(L - 0.05, Math.max(0.05, i * gap)), i); };
  switch (style.pattern) {
    case 'hedge': {
      // a clipped hedge: round puffs over a dense heart, with small roses
      const lo = mix(shade(c0, 0.3), '#3E8F86', 0.18), hi = mix(lighten(c0, 0.2), '#FFFFD0', 0.3);
      const paint = (y: number, r: number) => ({ fn: (p: THREE.Vector3, n: THREE.Vector3) => mix(lo, hi, Math.min(1, Math.max(0, (y + p.y) / 0.68 * 0.7 + (n.y * 0.5 + 0.5) * 0.3 + r * 0))) });
      lbox(s, L, 0.46, 0.24, { at: [L / 2, 0.23, 0], c: { y: [lo, c0] } }, 0.08);
      for (const [y, r, d, step] of [[0.16, 0.2, 0.06, 0.25], [0.4, 0.2, 0.04, 0.27], [0.54, 0.15, -0.02, 0.24]] as const) every(step, x => {
        const q = r * (0.9 + rnd() * 0.2);
        s.ball(q, { at: [x + (rnd() - 0.5) * 0.06, y + (rnd() - 0.5) * 0.03, d], s: [1, 0.9, 0.9], c: paint(y, r), sway: [0, 0.03] }, 9);
      });
      every(0.2, x => {
        const y = 0.2 + rnd() * 0.44, top = y > 0.5;
        rose(s, [x + (rnd() - 0.5) * 0.08, top ? 0.67 : y, top ? 0.03 : 0.235], 0.036 + rnd() * 0.012, rnd() < 0.6 ? c1 : lighten(c1, 0.45), top ? [0, 1, 0.5] : [0, 0.35, 1], 0.02);
      });
      break;
    }
    case 'bamboo': {
      every(0.115, x => {
        const r = 0.032 + rnd() * 0.009, t = 0.5 + rnd() * 0.15, tone = mix(c0, '#9CC98A', rnd() * 0.35);
        h.cyl(r, r * 1.04, t, { at: [x, t / 2, (rnd() - 0.5) * 0.014], c: { y: [shade(tone, 0.24), lighten(tone, 0.12)] } }, 8, true);
        bead(h, { at: [x, t, 0], s: [r, r * 0.35, r], c: lighten(tone, 0.34) }, 8, 3);
        for (const k of [0.3 + rnd() * 0.08, 0.68 + rnd() * 0.08]) h.cyl(r * 1.18, r * 1.18, 0.016, { at: [x, t * k, 0], c: shade(tone, 0.2) }, 8, true);
      });
      for (const y of [0.16, 0.42]) h.capsule(0.027, L - 0.05, { at: [L / 2, y, 0.05], rot: [0, 0, PI / 2], c: { y: [c0, lighten(c0, 0.1)] } }, 7);
      every(0.46, x => { for (const y of [0.16, 0.42]) bead(h, { at: [x, y, 0.05], s: [0.026, 0.044, 0.046], c: grad2(c1, 0.2, 0.1) }, 7, 5); });
      // a few young shoots with leaves
      every(0.9, x => {
        for (let i = 0; i < 4; i++) {
          const a = -0.9 + i * 0.6, y = 0.56 + i * 0.045;
          s.blade([[x, y, 0.03], [x + Math.sin(a) * 0.07, y + 0.045, 0.06], [x + Math.sin(a) * 0.15, y + 0.03, 0.08]], t => 0.018 * Math.sin(PI * Math.min(1, t * 0.85 + 0.12)), 0.004, { c: { y: ['#74C08C', '#B3E08E'] }, sway: 0.12 }, 4);
        }
      });
      break;
    }
    case 'stone': {
      lbox(h, L, 0.42, 0.16, { at: [L / 2, 0.21, 0], c: shade(c0, 0.42) }, 0.05);
      [[0.08, 0.1, 0.27], [0.23, 0.095, 0.25], [0.37, 0.085, 0.23]].forEach(([y, r, d], row) => {
        for (let x = row % 2 ? -0.09 : 0; x < L - 0.05;) {
          const w = 0.19 + rnd() * 0.14, a = Math.max(0, x), b = Math.min(L, x + w);
          if (b - a > 0.07) bead(h, { at: [(a + b) / 2, y, 0], s: [(b - a) * 0.54, r, d * 0.56], c: grad2(mix(c0, rnd() < 0.5 ? '#C9BEDD' : '#F2E9EE', rnd() * 0.6), 0.2, 0.12) }, 9, 6);
          x += w;
        }
      });
      every(0.38, (x, _i, w) => lbox(h, w * 0.97, 0.085, 0.27, { at: [x, 0.485 + (rnd() - 0.5) * 0.012, 0], rot: [0, 0, (rnd() - 0.5) * 0.04], c: grad2(lighten(c0, 0.16), 0.16, 0.12) }, 0.038));
      every(0.44, x => {
        const X = x + (rnd() - 0.5) * 0.25;
        bead(s, { at: [X, 0.53, 0.05 - rnd() * 0.08], s: [0.075 + rnd() * 0.04, 0.036, 0.065], c: { y: [shade(c1, 0.18), lighten(c1, 0.16)] } }, 8, 5);
        if (rnd() < 0.55) { const y = 0.12 + rnd() * 0.26; for (let i = 0; i < 3; i++) bead(s, { at: [X + 0.12 + i * 0.035, y - (i % 2) * 0.02, 0.15], s: [0.034, 0.024, 0.02], c: { y: [shade(c1, 0.16), lighten(c1, 0.2)] }, sway: 0.03 }, 6, 4); rose(s, [X + 0.155, y + 0.028, 0.158], 0.022, PETALS[Math.floor(rnd() * 5)], [0, 0.3, 1], 0.03); }
      });
      break;
    }
    case 'pencils': {
      const cs = [c0, c1, c2, '#8FD9B0', '#C9B4F4'];
      every(0.165, (x, i) => {
        const c = cs[i % cs.length], t = 0.46 + (i % 3) * 0.035, r = 0.07;
        h.cyl(r, r, t, { at: [x, t / 2, 0], rot: [0, 0.26, 0], c: { y: [shade(c, 0.16), lighten(c, 0.06)] }, flat: true }, 6);
        h.cyl(r * 0.34, r * 0.98, 0.1, { at: [x, t + 0.05, 0], rot: [0, 0.26, 0], c: { y: ['#F2CFA0', '#FBE6C4'] }, flat: true }, 6);
        h.cone(r * 0.34, 0.045, { at: [x, t + 0.122, 0], c: shade(c, 0.12) }, 7);
        h.cyl(r * 1.06, r * 1.06, 0.05, { at: [x, 0.075, 0], rot: [0, 0.26, 0], c: '#E8E2F2', flat: true }, 6);
      });
      // a long ruler holds them together
      lbox(h, L, 0.1, 0.035, { at: [L / 2, 0.29, 0.085], c: grad2('#FFE9A8', 0.1, 0.1) }, 0.012);
      every(0.055, (x, i) => pbox(h, 0.007, i % 5 === 2 ? 0.05 : 0.026, 0.006, { at: [x, 0.337 - (i % 5 === 2 ? 0.025 : 0.013), 0.104], c: '#B98A5A' }));
      break;
    }
    case 'trellis': {
      const T = 0.98, y0 = 0.12, y1 = T - 0.06;
      eachPost(x => { lbox(h, 0.085, T + 0.05, 0.085, { at: [x, (T + 0.05) / 2, 0], c: grad2(c0, 0.2, 0.04) }, 0.022); bead(h, { at: [x, T + 0.08, 0], s: 0.058, c: grad2(c0, 0.12, 0.2) }, 9, 6); });
      for (const y of [y0, y1]) lbox(h, L, 0.06, 0.055, { at: [L / 2, y, 0], c: grad2(c0, 0.16, 0.06) }, 0.018);
      // crossed strips, cut at the edges of the frame
      const H = y1 - y0, step = 0.2;
      for (let k = -H + step / 2; k < L; k += step) for (const dir of [1, -1]) {
        const a = Math.max(0, k), b = Math.min(L, k + H);
        if (b - a < 0.04) continue;
        const ya = a - k, yb = b - k, X = (a + b) / 2, Y = (ya + yb) / 2, len = (b - a) * Math.SQRT2;
        pbox(h, len, 0.024, 0.014, { at: [dir > 0 ? X : L - X, y0 + Y, dir > 0 ? 0.008 : -0.008], rot: [0, 0, dir * PI / 4], c: dir > 0 ? c0 : shade(c0, 0.1) });
      }
      // climbing roses: more of them low and at the posts
      const n = Math.round(L * 26);
      for (let i = 0; i < n; i++) {
        const x = 0.05 + rnd() * (L - 0.1), up = Math.pow(rnd(), 1.35), wave = 0.55 + 0.45 * Math.sin(x * 4.4 + 1.2);
        const y = 0.06 + up * (0.35 + 0.68 * wave), a = rnd() * TAU;
        bead(s, { at: [x, y, 0.045 + rnd() * 0.03], rot: [0.3, a, a], s: [0.062, 0.022, 0.044], c: { y: [shade(c1, 0.22), lighten(c1, 0.24)] }, sway: 0.03 }, 6, 4);
        if (i % 4 === 0) rose(s, [x + 0.02, y + 0.02, 0.09], 0.038 + rnd() * 0.014, rnd() < 0.68 ? c2 : lighten(c2, 0.5), [(rnd() - 0.5) * 0.5, 0.35, 1], 0.03);
      }
      break;
    }
    case 'lights': {
      const T = 1.18;
      eachPost(x => { post(h, x, 0, T, 0.04, c0); bead(h, { at: [x, T + 0.02, 0], s: 0.055, c: grad2(lighten(c0, 0.2), 0.12, 0.2) }, 9, 6); lbox(h, 0.13, 0.07, 0.13, { at: [x, 0.035, 0], c: grad2(shade(c0, 0.18), 0.12, 0.05) }, 0.025); });
      for (const [y, tilt] of [[0.18, 0.012], [0.42, -0.01]] as const) h.capsule(0.027, L - 0.08, { at: [L / 2, y, 0], rot: [0, 0, PI / 2 + tilt / L], c: { y: [shade(c0, 0.1), lighten(c0, 0.1)] } }, 7);
      for (let i = 0; i < posts; i++) {
        const a = Math.max(0.05, i * gap), b = Math.min(L - 0.05, (i + 1) * gap);
        bar(h, [a, 0.18, 0.012], [b, 0.42, 0.012], 0.02, lighten(c0, 0.08), 6);
        bulbs(h, [a, T, 0], [b, T, 0], 0.24, 6, [c1, '#FFC4DC', c1, '#BFE9FF']);
      }
      break;
    }
    default: {
      // rounded slats on two rails, and a post with a heart about every metre
      for (const y of [0.17, 0.4]) pbox(h, L, 0.055, 0.03, { at: [L / 2, y, -0.028], c: shade(c0, 0.14) });
      every(0.19, (x, i) => h.extrude(slat(0.128, 0.5 + (i % 2) * 0.035), 0.042, { at: [x, 0.025, 0.012], c: { y: [shade(c0, 0.2), c0] } }, 0.013, 5));
      eachPost(x => {
        lbox(h, 0.105, 0.6, 0.105, { at: [x, 0.3, 0.006], c: { y: [shade(c0, 0.18), lighten(c0, 0.12)] } }, 0.03);
        bead(h, { at: [x, 0.635, 0.006], s: 0.072, c: grad2(c1, 0.14, 0.2) }, 10, 7);
        h.heart(0.1, 0.03, { at: [x, 0.43, 0.066], c: { y: [shade(c1, 0.08), lighten(c1, 0.1)] } });
      });
    }
  }
  return { hard: h, soft: s };
}

// ───────────────────────── the shell ─────────────────────────

export class GardenShell implements PlaceShell {
  readonly group = new THREE.Group();
  readonly groundMat = patternMaterial('ground');
  size = 0;
  S = 0;
  private parts: Record<string, { key: string; meshes: THREE.Mesh[] }> = {};
  private roof: Hex = '#F08F7A';
  private fence: Style = DEFAULT_FENCE;

  /** Replace one part of the garden (land, plants, fence, house) when `key` changed. */
  private part(name: string, key: string, build: () => { hard?: Geo | null; soft?: Geo | null }, cast = true): void {
    const old = this.parts[name];
    if (old?.key === key) return;
    this.drop(name);
    const b = build(), meshes: THREE.Mesh[] = [];
    for (const [geo, mat] of [[b.hard, MAT.solid], [b.soft, MAT.soft]] as const) {
      if (!geo || !geo.vertexCount) continue;
      const m = new THREE.Mesh(geo.build(), mat);
      m.castShadow = cast; m.receiveShadow = mat === MAT.solid;
      this.group.add(m); meshes.push(m);
    }
    this.parts[name] = { key, meshes };
  }

  private drop(name: string): void {
    for (const m of this.parts[name]?.meshes ?? []) { this.group.remove(m); m.geometry.dispose(); }
    delete this.parts[name];
  }

  /** Rebuild for a garden of `size` cells. The house grows with it. */
  setSize(size: number): void {
    if (size === this.size) return;
    this.size = size;
    const S = (this.S = size * CELL);
    this.groundMat.userData.u.uN.value = size;
    // the top of the land: one face with the ground drawn on it, out to the round edge
    this.drop('top');
    const top = new THREE.ShapeGeometry(outline(S, 0.06), 8).rotateX(-PI / 2);
    const p = top.getAttribute('position') as THREE.BufferAttribute, pat = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { pat[i * 2] = p.getX(i) / CELL; pat[i * 2 + 1] = p.getZ(i) / CELL; }
    top.setAttribute('aPat', new THREE.BufferAttribute(pat, 2));
    const mesh = new THREE.Mesh(top, this.groundMat);
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.parts.top = { key: String(size), meshes: [mesh] };
    this.part('plants', String(size), () => ({ soft: hedgerow(S) }));
    this.setHouse(this.roof);
  }

  /** How far the house has grown: gardens and houses grow together. */
  get stage(): number { return Math.max(0, CONFIG.garden.sizes.indexOf(this.size)); }
  get houseHeight(): number { return HOUSE_H[this.stage] ?? HOUSE_H[0]; }

  /** The player's own house, in the roof colour it has on the island. */
  setHouse(roof: Hex): void {
    this.roof = roof;
    if (!this.size) return;
    this.part('house', this.stage + roof, () => {
      const m = buildModel('casita', { roof, stage: this.stage, variant: 0 });
      const x = { at: HOUSE_AT, rot: [0, PI / 2, 0] as V3 };
      return { hard: m.hard ? new Geo().merge(m.hard, x) : null, soft: m.soft ? new Geo().merge(m.soft, x) : null };
    });
  }

  /** Fence and ground (null = the ones a garden begins with). The land takes the colour of its grass. */
  setStyles(fence: Style | null, ground: Style | null): void {
    const S = this.S, f = (this.fence = fence ?? DEFAULT_FENCE), grass = grassOf(ground);
    setPattern(this.groundMat.userData.u, 'ground', ground ?? DEFAULT_STYLE.ground);
    this.part('land', this.size + grass, () => land(S, grass), false);
    this.part('fence', this.size + f.pattern + f.colors.join(), () => {
      const hard = new Geo(), soft = new Geo(), end = S + 0.08;
      const back = fenceRun(f, end - FENCE_AT, 5), left = fenceRun(f, end - FENCE_Z, 8);
      const x0 = { at: [FENCE_AT, 0, FENCE_AT] as V3 }, x1 = { at: [FENCE_AT, 0, end] as V3, rot: [0, PI / 2, 0] as V3 };
      hard.merge(back.hard, x0).merge(left.hard, x1);
      soft.merge(back.soft, x0).merge(left.soft, x1);
      return { hard, soft };
    });
  }

  /** The house as a target for fingers: its door and its walls. */
  doorBoxes(): THREE.Box3[] {
    const d = roomFeatures(this.size, true).door, z0 = d.from * CELL, z1 = d.to * CELL;
    return [
      new THREE.Box3(new THREE.Vector3(-0.5, 0, z0 - 0.05), new THREE.Vector3(0.12, 1.75, z1 + 0.05)),
      new THREE.Box3(new THREE.Vector3(-2.9, 0, 0.3), new THREE.Vector3(-0.42, this.houseHeight * 0.86, 3.45)),
    ];
  }

  /** Pools of warm light at night: at the door, and under the strings of lights. [x, z, size] */
  glows(): [number, number, number][] {
    const out: [number, number, number][] = [[0.42, 2.5, 2.3]];
    if (this.fence.pattern === 'lights') {
      for (let x = 0.6; x < this.S; x += 1.15) out.push([x, 0.25, 1.7]);
      for (let z = FENCE_Z + 0.6; z < this.S; z += 1.15) out.push([0.25, z, 1.7]);
    }
    return out;
  }

  /** Points the camera keeps in view. While decorating the garden comes first: the roof may leave the picture. */
  frame(edit: boolean): V3[] {
    const S = this.S, e = S + OPEN - 0.1, low = edit ? -0.25 : -0.5;
    const pts: V3[] = [[e, low, e], [e, low, -BACK + 0.2], [-BACK + 0.15, low, e], [S, 0.7, -0.2], [-0.2, 0.7, S], [-0.2, 0.7, 0]];
    if (edit) pts.push([-0.5, 1.2, 2.5]);
    else pts.push([HOUSE_X + 0.3, low, HOUSE_Z - 0.3], [HOUSE_AT[0], this.houseHeight, HOUSE_AT[2]], [S - 0.1, 1.6, -0.45]);
    return pts;
  }

  dispose(): void {
    for (const k of Object.keys(this.parts)) this.drop(k);
    this.groundMat.dispose();
  }
}
