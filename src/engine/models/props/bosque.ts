/**
 * Forest props (Batch B): big mushroom, glowing mushrooms, mushroom house, giant tree,
 * fern, stone lantern, stump seat, log bridge, birdhouse post, fairy ring.
 */
import * as THREE from 'three';
import { Geo, type V3 } from '../../kit/geo';
import { defineModels, type Model, type Params } from '../types';
import {
  GOLD, INK, LAMP, LEAF, MOSS, STONE, TAU, WOOD, WOOD_D, WOOD_L, bead, blossom, colorP, grad, grad2, lantern, lbox, lighten, mix, pane, pbox, shade,
} from './common';

const STEM = '#FFF0DC', GILL = '#F3D9C4', BARK = '#A8755A', BARK_D = '#7E5546';

/** Pale spots on a dome cap of radius r (scaled sy) centred at y0. */
function capSpots(g: Geo, r: number, sy: number, y0: number, n: number, sz: number, c = '#FFF6EC', glow = 0, seed = 0): void {
  for (let i = 0; i < n; i++) {
    const az = i * 2.39996 + seed, el = 0.35 + ((i * 0.618 + seed) % 1) * 0.9;
    const n3 = new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
    const p: V3 = [n3.x * r * 1.02, y0 + n3.y * r * sy * 1.02, n3.z * r * 1.02];
    const nn = new THREE.Vector3(n3.x / r, n3.y / (r * sy), n3.z / r).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), nn);
    const k = sz * (0.7 + ((i * 7) % 4) * 0.12);
    g.add(new THREE.SphereGeometry(1, 6, 3), { at: p, q, s: [k, k * 0.3, k], c, glow });
  }
}

/** Mushroom cap: dome + gill disc + radial gill lines. */
function cap(g: Geo, r: number, h: number, y: number, c: string, glow = 0, seg = 14, gills = 8): void {
  g.turned([[r * 0.98, y], [r, y + h * 0.15], [r * 0.85, y + h * 0.6], [r * 0.45, y + h * 0.95], [0, y + h]], { c: { y: [shade(c, 0.12), lighten(c, 0.15)] }, glow }, seg, 2);
  g.disc(r * 0.98, { at: [0, y + 0.002, 0], rot: [Math.PI, 0, 0], c: GILL }, seg);
  for (let i = 0; i < gills; i++) {
    const a = (i / gills) * TAU;
    pbox(g, 0.02 * r / 0.6, 0.02, r * 0.6, { at: [Math.sin(a) * r * 0.5, y - 0.008, Math.cos(a) * r * 0.5], rot: [0, a, 0], c: shade(GILL, 0.2) });
  }
}

/** Big mushroom, 2.6 tall. c0 = cap. */
function mushroomBig(p: Params): Model {
  const c = colorP(p, 'c0', '#F58F86');
  const g = new Geo(), s = new Geo();
  g.turned([[0.36, 0], [0.3, 0.12], [0.24, 0.6], [0.22, 1.3], [0.27, 1.75], [0.0, 1.8]], { c: { y: [shade(STEM, 0.18), STEM] } }, 10, 2);
  cap(s, 1.0, 0.95, 1.65, c, 0, 12, 6);
  capSpots(s, 1.0, 0.9, 1.65, 5, 0.2, '#FFF6EC', 0, 0.4);
  return { hard: g, soft: s, radius: 0.4, thumb: { y: 1.4 } };
}

/** Three small mushrooms with glowing caps, 0.3 tall. c0 = cap glow colour. Walk-through. */
function mushroomSmallGlow(p: Params): Model {
  const c = colorP(p, 'c0', '#9FE8E0');
  const g = new Geo();
  const one = (x: number, z: number, h: number, r: number, tilt: number): void => {
    const m = new Geo();
    m.cyl(r * 0.32, r * 0.42, h, { at: [0, h / 2, 0], c: { y: [shade(STEM, 0.15), STEM] } }, 6);
    m.turned([[r, h - 0.02], [r * 0.85, h + r * 0.4], [r * 0.4, h + r * 0.75], [0, h + r * 0.8]], { c: { y: [c, lighten(c, 0.45)] }, glow: 0.8 }, 9, 2);
    m.disc(r, { at: [0, h - 0.02, 0], rot: [Math.PI, 0, 0], c: lighten(c, 0.3), glow: 0.5 }, 9);
    m.add(new THREE.SphereGeometry(1, 5, 3), { at: [r * 0.3, h + r * 0.62, r * 0.3], s: [r * 0.18, r * 0.07, r * 0.18], c: '#FFFFFF', glow: 0.8 });
    g.merge(m, { at: [x, 0, z], rot: [0, 0, tilt] });
  };
  one(0, 0, 0.22, 0.11, 0.05);
  one(0.15, 0.08, 0.14, 0.08, -0.2);
  one(-0.12, 0.1, 0.1, 0.065, 0.25);
  bead(g, { at: [0.02, 0.01, 0.02], s: [0.2, 0.025, 0.15], c: MOSS }, 6, 3);
  return { soft: g, thumb: { y: 0.15 } };
}

/** Mushroom house, 3.2 tall: round door, two round windows, chimney, flower box. c0 = cap. */
function mushroomHouse(p: Params): Model {
  const c = colorP(p, 'c0', '#F58F86');
  const g = new Geo(), s = new Geo();
  // body
  g.turned([[1.15, 0], [1.12, 0.4], [1.02, 1.2], [0.98, 1.7], [0.9, 1.85], [0, 1.88]], { c: { y: [shade(STEM, 0.16), STEM] } }, 18, 2);
  g.cyl(1.25, 1.28, 0.16, { at: [0, 0.08, 0], c: grad(STONE, 0.2) }, 18);
  // cap
  cap(s, 1.6, 1.45, 1.72, c, 0, 22, 12);
  capSpots(s, 1.6, 0.86, 1.72, 9, 0.26, '#FFF6EC', 0, 0.9);
  lbox(g, 0.36, 0.9, 0.36, { at: [0.65, 2.7, -0.55], c: grad('#E8C39A', 0.15) }, 0.03);
  lbox(g, 0.46, 0.14, 0.46, { at: [0.65, 3.15, -0.55], c: lighten('#E8C39A', 0.2) }, 0.03);
  // round door with frame and a stone step
  const dz = 1.06;
  g.cyl(0.42, 0.42, 0.1, { at: [0, 0.6, dz], rot: [Math.PI / 2 - 0.05, 0, 0], c: '#FFFFFF' }, 18);
  g.cyl(0.36, 0.36, 0.14, { at: [0, 0.6, dz + 0.02], rot: [Math.PI / 2 - 0.05, 0, 0], c: grad('#8FCFB0', 0.18) }, 18);
  for (const x of [-0.12, 0.12]) pbox(g, 0.025, 0.55, 0.02, { at: [x, 0.58, dz + 0.095], c: shade('#8FCFB0', 0.2) });
  g.ball(0.045, { at: [0.22, 0.58, dz + 0.1], c: GOLD }, 6);
  pane(g, 0.13, [0, 0.82, dz + 0.1]);
  g.cyl(0.5, 0.52, 0.1, { at: [0, 0.05, dz + 0.3], s: [1, 1, 0.6], c: grad(STONE, 0.2) }, 12);
  // two round windows
  pane(g, 0.22, [-0.62, 1.22, 0.82], -0.65);
  pane(g, 0.22, [0.66, 1.18, 0.8], 0.69);
  // flower box under the left window
  const fb = new Geo();
  lbox(fb, 0.5, 0.14, 0.16, { at: [0, -0.32, 0.1], c: grad(WOOD, 0.14) }, 0.03);
  for (let i = 0; i < 4; i++) {
    const x = -0.18 + i * 0.12;
    bead(fb, { at: [x, -0.22, 0.12], s: 0.065, c: { y: [shade(LEAF, 0.2), lighten(LEAF, 0.1)] } }, 6, 4);
    blossom(fb, [x + 0.01, -0.17, 0.14], ['#FFE27A', '#FF9CC0', '#FFFFFF', '#C9B4F4'][i], 0.05);
  }
  s.merge(fb, { at: [-0.62, 1.22, 0.82], rot: [0, -0.65, 0] });
  // lamp by the door
  lantern(g, [0.55, 1.0, 1.02], 0.1, 1.3);
  pbox(g, 0.05, 0.05, 0.16, { at: [0.55, 1.2, 0.95], c: WOOD_D });
  return { hard: g, soft: s, radius: 1.6, thumb: { y: 1.6 } };
}

/** Landmark: giant tree, 7 tall, roots, round glowing hollow door, three hanging lanterns. */
function treeGiant(): Model {
  const g = new Geo(), s = new Geo();
  const bark = { y: [shade(BARK, 0.2), lighten(BARK, 0.1)] as [THREE.Color, THREE.Color] };
  g.turned([[1.75, 0], [1.4, 0.3], [1.25, 1.2], [1.12, 2.6], [1.0, 3.8], [0.9, 4.6], [0.6, 5.2], [0, 5.3]], { c: bark }, 16, 2);
  // bark grooves
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.2;
    if (Math.abs(Math.sin(a)) < 0.5 && Math.cos(a) > 0) continue;
    g.taper([[Math.sin(a) * 1.3, 0.4, Math.cos(a) * 1.3], [Math.sin(a + 0.08) * 1.12, 2.4, Math.cos(a + 0.08) * 1.12], [Math.sin(a) * 0.98, 4.2, Math.cos(a) * 0.98]], () => 0.05, { c: BARK_D }, 6, 4, false);
  }
  // roots
  for (const deg of [55, 120, 180, 240, 305]) {
    const a = (deg * Math.PI) / 180;
    g.taper([[Math.sin(a) * 1.1, 0.7, Math.cos(a) * 1.1], [Math.sin(a) * 1.7, 0.25, Math.cos(a) * 1.7], [Math.sin(a + 0.1) * 2.1, 0.02, Math.cos(a + 0.1) * 2.1]], t => 0.3 * (1 - t * 0.7), { c: bark }, 6, 6, false);
  }
  // round hollow door with warm light inside
  const dz = 1.38, dy = 1.0;
  g.hoop(0.55, 0.13, { at: [0, dy, dz], rot: [-0.06, 0, 0], c: { y: [BARK_D, BARK] } }, 18, 6);
  g.disc(0.56, { at: [0, dy, dz - 0.03], rot: [Math.PI / 2 - 0.06, 0, 0], c: { fn: (q: THREE.Vector3) => mix('#FFB45E', '#FFE9A8', Math.max(0, 1 - Math.hypot(q.x, q.z) / 0.55)) }, glow: 0.9 }, 18);
  g.cyl(0.62, 0.66, 0.12, { at: [0, 0.06, dz + 0.35], s: [1, 1, 0.6], c: grad(STONE, 0.2) }, 12);
  // little round window higher up
  pane(g, 0.24, [0.45, 3.0, 1.0], 0.4);
  // branches with hanging lanterns
  const lamps: [number, number][] = [[1.5, 4.6], [-1.6, 4.4], [0.4, 4.9]];
  lamps.forEach(([x, y], i) => {
    const z = i === 2 ? 1.6 : 0.5;
    const root: V3 = [x * 0.4, y - 0.4, z * 0.4];
    const tip: V3 = [x, y, z];
    g.taper([root, [x * 0.75, y - 0.05, z * 0.75], tip], t => 0.2 * (1 - t * 0.6), { c: bark }, 6, 6, false);
    g.tube([tip, [tip[0], tip[1] - 0.6, tip[2]]], 0.015, { c: INK }, 2, 3);
    lantern(g, [tip[0], tip[1] - 0.82, tip[2]], 0.17, 1.4, WOOD_D);
  });
  // canopy clumps
  const clumps: [number, number, number, number][] = [
    [0, 5.6, 0, 1.6], [1.4, 5.1, 0.2, 1.25], [-1.45, 5.0, 0.1, 1.3], [0.6, 5.0, 1.15, 1.1], [-0.7, 5.1, 1.05, 1.05],
    [0.8, 5.9, -0.8, 1.1], [-0.9, 5.85, -0.7, 1.1], [0.1, 4.9, -1.2, 1.1],
  ];
  const L0 = '#4FAE7B', L1 = '#A6E69A';
  for (const [x, y, z, r] of clumps) {
    s.ball(r, { at: [x, y, z], s: [1, 0.85, 1], c: { y: [mix(L0, '#3B8F72', 0.3), L1] }, sway: [0.03, 0.08] }, 11);
  }
  for (let i = 0; i < 4; i++) {
    const a = i * 2.9, r = 1.2 + (i % 3) * 0.3;
    blossom(s, [Math.sin(a) * r, 5.7 + (i % 2) * 0.4 + Math.cos(a * 3) * 0.2, Math.cos(a) * r + 0.6], ['#FFFFFF', '#FF9CC0', '#FFE27A'][i % 3], 0.16, 0.06);
  }
  return { hard: g, soft: s, radius: 1.7, thumb: { y: 3.5 } };
}

/** Fern, 0.6 tall, swaying fronds. Walk-through. */
function fern(p: Params): Model {
  const c = colorP(p, 'c0', '#6CCB7C');
  const g = new Geo();
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + 0.3, len = 0.5 + (i % 2) * 0.12, up = 0.42 + (i % 3) * 0.08;
    const d: V3 = [Math.sin(a), 0, Math.cos(a)];
    const path: V3[] = [[d[0] * 0.03, 0.02, d[2] * 0.03], [d[0] * len * 0.35, up, d[2] * len * 0.35], [d[0] * len * 0.75, up + 0.08, d[2] * len * 0.75], [d[0] * len, up - 0.05, d[2] * len]];
    g.blade(path, t => 0.075 * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.08)) * (0.55 + 0.45 * Math.abs(Math.sin(t * 22))), 0.012,
      { c: { y: [shade(c, 0.25), lighten(c, 0.15)] }, sway: [0.05, 0.4] }, 9);
  }
  return { soft: g, thumb: { y: 0.3 } };
}

/** Mossy stone lantern, 0.9 tall, glowing window. */
function stoneLantern(): Model {
  const g = new Geo(), s = new Geo();
  const sc = { y: [shade(STONE, 0.22), lighten(STONE, 0.05)] as [THREE.Color, THREE.Color] };
  g.cyl(0.24, 0.27, 0.1, { at: [0, 0.05, 0], c: sc }, 8);
  g.cyl(0.09, 0.12, 0.3, { at: [0, 0.25, 0], c: sc }, 8);
  g.cyl(0.2, 0.16, 0.07, { at: [0, 0.43, 0], c: sc }, 8);
  lbox(g, 0.28, 0.2, 0.28, { at: [0, 0.56, 0], c: sc }, 0.04);
  for (const r of [0, Math.PI / 2]) pbox(g, r ? 0.03 : 0.14, 0.12, r ? 0.14 : 0.03, { at: r ? [0.135, 0.56, 0] : [0, 0.56, 0.135], c: LAMP, glow: 1.2 });
  pbox(g, 0.14, 0.12, 0.03, { at: [0, 0.56, -0.135], c: LAMP, glow: 1.2 });
  g.cyl(0.04, 0.32, 0.18, { at: [0, 0.75, 0], c: sc }, 8);
  g.ball(0.06, { at: [0, 0.87, 0], c: lighten(STONE, 0.1) }, 6);
  for (const [x, y, z, k] of [[0.18, 0.72, 0.12, 0.12], [-0.2, 0.07, 0.14, 0.1], [0.05, 0.3, 0.1, 0.07]] as [number, number, number, number][]) {
    bead(s, { at: [x, y, z], s: [k, k * 0.4, k * 0.8], c: { y: [MOSS, lighten(LEAF, 0.1)] } }, 6, 3);
  }
  return { hard: g, soft: s, radius: 0.25, thumb: { y: 0.45 } };
}

/** Tree stump seat with a round cushion. c0 = cushion. */
function stumpSeat(p: Params): Model {
  const c = colorP(p, 'c0', '#C9B4F4');
  const g = new Geo(), s = new Geo();
  g.turned([[0.38, 0], [0.32, 0.08], [0.3, 0.3], [0.31, 0.4]], { c: { y: [shade(BARK, 0.2), BARK] } }, 10, 2);
  g.disc(0.31, { at: [0, 0.4, 0], c: { fn: (q: THREE.Vector3) => (Math.floor(Math.hypot(q.x, q.z) / 0.08) % 2 ? new THREE.Color().set(WOOD_L) : lighten(WOOD_L, 0.25)) } }, 10);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    g.taper([[Math.sin(a) * 0.26, 0.15, Math.cos(a) * 0.26], [Math.sin(a) * 0.42, 0.02, Math.cos(a) * 0.42]], t => 0.08 * (1 - t * 0.6), { c: BARK }, 3, 5, false);
  }
  s.ball(0.27, { at: [0, 0.47, 0.01], s: [1, 0.33, 1], c: grad2(c, 0.14, 0.15) }, 10);
  s.ball(0.03, { at: [0, 0.56, 0.01], c: lighten(c, 0.4) }, 5);
  bead(s, { at: [0.22, 0.42, 0.22], s: [0.09, 0.03, 0.07], c: MOSS }, 5, 3);
  return { hard: g, soft: s, radius: 0.4, thumb: { y: 0.3 } };
}

/** Log bridge, 2.4 long on x, flat top. */
function logBridge(): Model {
  const g = new Geo(), s = new Geo();
  g.cyl(0.3, 0.3, 2.4, { at: [0, 0.2, 0], rot: [0, 0, Math.PI / 2], s: [1, 1, 1], c: { fn: (q: THREE.Vector3) => mix(shade(BARK, 0.25), BARK, Math.min(1, (q.z + 0.3) / 0.6 * 0.5 + (q.x + 0.3) / 0.6 * 0.5)) } }, 10, true);
  lbox(g, 2.36, 0.05, 0.34, { at: [0, 0.48, 0], c: grad(WOOD_L, 0.1) }, 0.02);
  for (const k of [-1, 1]) {
    g.disc(0.3, { at: [k * 1.2, 0.2, 0], rot: [0, 0, -k * Math.PI / 2], c: { fn: (q: THREE.Vector3) => (Math.floor(Math.hypot(q.x, q.z) / 0.075) % 2 ? new THREE.Color().set(WOOD_L) : lighten(WOOD_L, 0.25)) } }, 10);
  }
  for (const x of [-0.9, -0.3, 0.3, 0.9]) pbox(g, 0.012, 0.004, 0.3, { at: [x, 0.507, 0], c: shade(WOOD_L, 0.2) });
  bead(s, { at: [-0.6, 0.3, 0.27], rot: [0.9, 0, 0], s: [0.22, 0.04, 0.12], c: MOSS }, 6, 3);
  bead(s, { at: [0.7, 0.12, 0.26], rot: [1.1, 0, 0], s: [0.2, 0.04, 0.1], c: lighten(MOSS, 0.15) }, 6, 3);
  s.cyl(0.02, 0.025, 0.08, { at: [0.75, 0.2, 0.32], rot: [1.2, 0, 0], c: STEM }, 5);
  s.dome(0.05, { at: [0.75, 0.24, 0.36], rot: [1.2, 0, 0], c: '#F58F86' }, 7);
  return { hard: g, soft: s, colliders: [[-0.9, 0, 0.32], [-0.3, 0, 0.32], [0.3, 0, 0.32], [0.9, 0, 0.32]], thumb: { y: 0.3 } };
}

/** Birdhouse on a post, 2 tall. c0 = roof. */
function birdhousePost(p: Params): Model {
  const c = colorP(p, 'c0', '#7FC8E8');
  const g = new Geo(), s = new Geo();
  g.cyl(0.13, 0.15, 0.08, { at: [0, 0.04, 0], c: grad(STONE, 0.2) }, 7);
  lbox(g, 0.12, 1.45, 0.12, { at: [0, 0.75, 0], c: grad(WOOD, 0.14) }, 0.03);
  lbox(g, 0.4, 0.06, 0.38, { at: [0, 1.48, 0], c: WOOD_D }, 0.025);
  lbox(g, 0.34, 0.34, 0.32, { at: [0, 1.68, 0], c: grad('#FFF0D8', 0.12) }, 0.04);
  g.extrude([[-0.17, 0], [0.17, 0], [0, 0.16]], 0.32, { at: [0, 1.85, 0], c: '#FFF0D8' }, 0.01, 1);
  for (const k of [-1, 1]) lbox(g, 0.3, 0.05, 0.44, { at: [k * 0.115, 1.93, 0], rot: [0, 0, -k * 0.72], c: grad(c, 0.15) }, 0.02);
  g.cyl(0.07, 0.07, 0.02, { at: [0, 1.72, 0.16], rot: [Math.PI / 2, 0, 0], c: INK }, 10);
  g.cyl(0.015, 0.015, 0.1, { at: [0, 1.6, 0.2], rot: [Math.PI / 2, 0, 0], c: WOOD_D }, 4);
  g.heart(0.07, 0.015, { at: [0, 1.88, 0.165], c: '#FF9CC0' });
  // a little round bird on the perch
  s.ball(0.055, { at: [0.0, 1.64, 0.27], s: [1, 0.95, 1.05], c: { y: ['#F7B94C', '#FFE27A'] } }, 8);
  s.cone(0.014, 0.03, { at: [0, 1.66, 0.33], rot: [Math.PI / 2, 0, 0], c: '#FFAA5C' }, 4);
  for (const k of [-1, 1]) s.ball(0.009, { at: [k * 0.022, 1.68, 0.315], c: INK }, 4);
  return { hard: g, soft: s, radius: 0.14, thumb: { y: 1.4 } };
}

/** Fairy ring: 8 tiny glowing mushrooms in a circle 1.4 across. c0 = glow colour. Walk-through. */
function fairyRing(p: Params): Model {
  const c = colorP(p, 'c0', '#FFC9F0');
  const g = new Geo();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2, r = 0.66 + (i % 2) * 0.05;
    const h = 0.11 + (i % 3) * 0.035, cr = 0.075 + (i % 2) * 0.02;
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    g.cyl(cr * 0.35, cr * 0.45, h, { at: [x, h / 2, z], c: STEM }, 5);
    g.dome(cr, { at: [x, h - 0.005, z], s: [1, 0.8, 1], c: { y: [c, lighten(c, 0.45)] }, glow: 0.9 }, 7, false);
    g.disc(cr, { at: [x, h - 0.004, z], rot: [Math.PI, 0, 0], c: lighten(c, 0.3), glow: 0.6 }, 7);
  }
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3;
    bead(g, { at: [Math.sin(a) * 0.3, 0.12 + (i % 2) * 0.1, Math.cos(a) * 0.25], s: 0.025, c: '#FFF8C8', glow: 1.0 }, 5, 3);
  }
  return { soft: g, thumb: { y: 0.05 } };
}

defineModels({
  mushroom_big: mushroomBig, mushroom_small_glow: mushroomSmallGlow, mushroom_house: mushroomHouse, tree_giant: treeGiant,
  fern, stone_lantern: stoneLantern, stump_seat: stumpSeat, log_bridge: logBridge, birdhouse_post: birdhousePost, fairy_ring: fairyRing,
});
