/**
 * The rubber ducks (Secretos): twelve in costume and the Pato Enorme. `duckGeo` is the one duck they all
 * are (also the one that sits on `o_hat_duck`): 1 tall, sitting on y = 0, looking at +z, without wings,
 * which are a part of their own (`duckWing`) so they can flap.
 */
import * as THREE from 'three';
import { Geo, type V3 } from '../../kit/geo';
import { defineModels, type Model, type Params } from '../types';
import { CREAM, GOLD, INK, bead, blossom, colorP, grad, lighten, mix, shade, shine, twoSided } from './common';

export const DUCK = '#FFDD4A', BEAK = '#FF9A4D';
/** Where a wing hangs from (the left one is its mirror). */
export const WING_AT: V3 = [0.31, 0.4, 0.02];
const WHITE = '#FFFFFF', NAVY = '#6C7FD1', RED = '#F0697A';

interface DuckOpts { body?: string; beak?: string; eyes?: 'open' | 'closed'; seg?: number }

export function duckGeo(g: Geo, o: DuckOpts = {}): void {
  const c = o.body ?? DUCK, bk = o.beak ?? BEAK, seg = o.seg ?? 18;
  const paint = { fn: (_p: THREE.Vector3, n: THREE.Vector3): THREE.Color => mix(mix(shade(c, 0.16), '#FFB25C', 0.35), lighten(c, 0.2), Math.min(1, Math.max(0, n.y * 0.6 + 0.62))) };
  // body: a fat drop with a cocked tail
  g.ball(0.36, { at: [0, 0.29, -0.02], s: [0.98, 0.8, 1.16], c: paint }, seg);
  g.ball(0.2, { at: [0, 0.4, -0.35], rot: [0.75, 0, 0], s: [0.86, 0.62, 1.05], c: paint }, seg - 4);
  g.cone(0.11, 0.2, { at: [0, 0.55, -0.5], rot: [-0.75, 0, 0], s: [1.2, 1, 0.7], c: lighten(c, 0.12) }, 10);
  g.ball(0.21, { at: [0, 0.46, 0.16], c: paint }, seg - 4);
  // head
  g.ball(0.265, { at: [0, 0.74, 0.14], s: [1, 0.96, 0.98], c: paint }, seg);
  // beak: two soft lips, always smiling
  g.ball(0.12, { at: [0, 0.695, 0.42], rot: [-0.18, 0, 0], s: [1.05, 0.34, 0.95], c: { y: [shade(bk, 0.1), lighten(bk, 0.14)] } }, 12);
  g.ball(0.1, { at: [0, 0.655, 0.4], rot: [0.12, 0, 0], s: [0.95, 0.3, 0.85], c: shade(bk, 0.14) }, 10);
  for (const k of [-1, 1]) {
    if (o.eyes === 'closed') {
      g.tube([[k * 0.075, 0.775, 0.385], [k * 0.118, 0.752, 0.372], [k * 0.16, 0.776, 0.345]], 0.011, { c: INK }, 6, 4);
    } else {
      g.ball(0.043, { at: [k * 0.115, 0.79, 0.362], s: [0.95, 1.3, 0.6], c: INK }, 10);
      bead(g, { at: [k * 0.115 + 0.014, 0.812, 0.388], s: 0.0135, c: WHITE }, 6, 4);
    }
    bead(g, { at: [k * 0.188, 0.7, 0.305], rot: [0, k * 0.5, 0], s: [0.042, 0.028, 0.016], c: '#FFAE86' }, 7, 4);
  }
  // the shine that says "rubber"
  shine(g, [-0.13, 0.93, 0.24], 0.035);
}

/** One wing, hanging from its shoulder at the origin (the right one: +x is out). */
export function duckWing(c = DUCK): Geo {
  const g = new Geo();
  const paint = { y: [shade(c, 0.13), lighten(c, 0.12)] as [THREE.Color, THREE.Color] };
  g.ball(0.17, { at: [0.035, -0.05, -0.05], rot: [0.35, 0, -0.12], s: [0.34, 0.66, 1.1], c: paint }, 12);
  g.ball(0.09, { at: [0.045, 0.02, -0.2], rot: [0.55, 0, 0], s: [0.38, 0.6, 1.1], c: paint }, 8);
  return g;
}

/** What each one wears. */
const COSTUME: Record<string, (g: Geo) => void> = {
  capitan: g => {
    sailorHat(g, [0, 0.955, 0.1], 1);
    g.extrude([[-0.13, 0.06], [0.13, 0.06], [0, -0.13]], 0.03, { at: [0, 0.47, 0.36], rot: [-0.35, 0, 0], c: NAVY }, 0.01, 2);
    g.ring(0.2, 0.035, { at: [0, 0.53, 0.13], s: [1, 0.8, 1], c: NAVY }, 18, 6);
    bead(g, { at: [0, 0.505, 0.37], s: 0.035, c: '#8FA0E6' }, 8, 5);
  },
  panadero: g => {
    g.cyl(0.19, 0.18, 0.15, { at: [0, 1.0, 0.1], c: { y: ['#E9E1F2', WHITE] } }, 16);
    for (const [x, y, z, r] of [[0, 1.17, 0.1, 0.17], [-0.14, 1.12, 0.12, 0.13], [0.14, 1.13, 0.1, 0.13], [0, 1.12, -0.03, 0.14], [0.03, 1.12, 0.21, 0.13]] as const) g.ball(r, { at: [x, y, z], c: { y: ['#EDE6F5', WHITE] } }, 12);
    // a floury apron, a warm roll
    g.ball(0.2, { at: [0, 0.32, 0.27], s: [0.95, 0.9, 0.62], c: { y: ['#EEE6F6', WHITE] } }, 14);
    bead(g, { at: [0, 0.3, 0.43], s: [0.13, 0.07, 0.07], c: { y: ['#C98548', '#F2C07E'] } }, 12, 8);
    for (const x of [-0.06, 0, 0.06]) bead(g, { at: [x, 0.362, 0.45], rot: [0, 0, 0.5], s: [0.012, 0.03, 0.02], c: '#FFE6B8' }, 5, 4);
  },
  lector: g => {
    for (const k of [-1, 1]) g.hoop(0.088, 0.016, { at: [k * 0.115, 0.79, 0.4], rot: [0, k * 0.18, 0], c: '#B07BD8' }, 18, 6);
    g.tube([[-0.03, 0.8, 0.42], [0, 0.812, 0.43], [0.03, 0.8, 0.42]], 0.012, { c: '#B07BD8' }, 4, 5);
    // an open book on its lap
    for (const k of [-1, 1]) {
      g.box(0.2, 0.24, 0.03, { at: [k * 0.093, 0.3, 0.46], rot: [-0.55, k * 0.3, 0], c: '#5FB6C9' }, 0.012);
      g.box(0.175, 0.21, 0.03, { at: [k * 0.088, 0.312, 0.473], rot: [-0.55, k * 0.3, 0], c: CREAM }, 0.01);
      for (const y of [0.05, 0, -0.05]) g.box(0.1, 0.012, 0.006, { at: [k * 0.088, 0.322 + y * 0.85, 0.493 - y * 0.5 - 0.004], rot: [-0.55, k * 0.3, 0], c: '#CDB9DE' }, 0);
    }
  },
  buzo: g => {
    g.ring(0.262, 0.026, { at: [0, 0.81, 0.14], rot: [0.12, 0, 0], c: '#4FB6BE' }, 22, 6);
    g.box(0.36, 0.19, 0.12, { at: [0, 0.8, 0.365], c: '#4FB6BE' }, 0.055);
    g.box(0.3, 0.135, 0.06, { at: [0, 0.8, 0.41], c: { y: ['#BFEFF7', '#EFFCFF'] } }, 0.028);
    for (const k of [-1, 1]) { g.ball(0.036, { at: [k * 0.075, 0.795, 0.437], s: [0.95, 1.25, 0.35], c: INK }, 8); bead(g, { at: [k * 0.075 + 0.012, 0.815, 0.45], s: 0.011, c: WHITE }, 5, 4); }
    g.tube([[0.13, 0.66, 0.4], [0.24, 0.64, 0.34], [0.3, 0.72, 0.2], [0.31, 0.95, 0.16], [0.31, 1.12, 0.16]], 0.032, { c: { y: ['#FF8FA3', '#FFB3C1'] } }, 16, 8);
    g.cyl(0.04, 0.04, 0.07, { at: [0.31, 1.14, 0.16], c: '#FFF0B8' }, 10);
  },
  hawaiano: g => {
    const cs = ['#FF8FB1', '#FFF0B0', '#FF9E7A', '#C9B4F4', '#FFFFFF'];
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * Math.PI * 2, x = Math.sin(a) * 0.25, z = 0.15 + Math.cos(a) * 0.25;
      const f = new Geo(); blossom(f, [0, 0, 0], cs[i % 5]!, 0.085);
      g.merge(f, { at: [x, 0.49 - Math.cos(a) * 0.05, z], rot: [Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.9] });
    }
    const f = new Geo(); blossom(f, [0, 0, 0], '#FF7FA5', 0.13);
    g.merge(f, { at: [0.17, 0.95, 0.2], rot: [0.5, 0, -0.7] });
  },
  perla: g => {
    // sitting in an open shell: a dish below, a fan behind
    const pink = '#FFB9D2';
    const fan = (): THREE.BufferGeometry => {
      const pos: number[] = [], idx: number[] = [], N = 28, M = 6;
      for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
        const a = -1.0 + (2 * i) / N, r = j / M, rr = 1.12 * r * (1 + 0.07 * r * Math.abs(Math.cos(a * 5.5)));
        pos.push(Math.sin(a) * rr, Math.cos(a) * rr, 0.2 * r * r + 0.05 * r * Math.abs(Math.cos(a * 5.5)));
      }
      for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
      const h = new THREE.BufferGeometry();
      h.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); h.setIndex(idx); h.computeVertexNormals();
      return h;
    };
    const inside = { fn: (p: THREE.Vector3): THREE.Color => mix(mix('#FFF3F8', '#FFC2D8', Math.min(1, Math.hypot(p.x, p.y) / 1.1)), '#F39ABF', 0.4 * (1 - Math.abs(Math.cos(Math.atan2(p.x, p.y) * 5.5)))) };
    const out = { fn: (p: THREE.Vector3): THREE.Color => mix(shade(pink, 0.18), lighten(pink, 0.15), 0.5 + 0.5 * Math.cos(Math.atan2(p.x, p.y) * 11)) };
    twoSided(g, fan, { at: [0, 0.1, -0.5], rot: [-0.08, 0, 0], s: [0.86, 1, 1], c: out }, inside);
    g.lathe([[0, 0.0], [0.34, 0.02], [0.52, 0.12], [0.6, 0.25], [0.55, 0.25], [0.45, 0.17], [0, 0.12]], { c: { y: [shade(pink, 0.12), lighten(pink, 0.3)] } }, 22);
    g.ball(0.085, { at: [0.36, 0.3, 0.34], c: { y: ['#E9DCFA', WHITE] }, glow: 0.4 }, 12);
    g.ball(0.065, { at: [0, 1.03, 0.14], c: { y: ['#E9DCFA', WHITE] }, glow: 0.4 }, 10);
  },
  hongo: g => {
    const red = '#F58F86';
    g.dome(0.42, { at: [0, 0.87, 0.1], s: [1, 0.86, 1], c: { y: [shade(red, 0.1), lighten(red, 0.18)] } }, 22, false);
    g.disc(0.415, { at: [0, 0.875, 0.1], rot: [Math.PI, 0, 0], c: '#FFF1DC' }, 22);
    for (const [a, e, r] of [[0.1, 0.75, 0.085], [1.5, 0.55, 0.07], [2.8, 0.7, 0.08], [4.2, 0.5, 0.07], [5.3, 0.62, 0.06], [0, 1.5, 0.08]] as const) {
      const x = Math.sin(a) * Math.cos(e) * 0.42, z = Math.cos(a) * Math.cos(e) * 0.42, y = Math.sin(e) * 0.36;
      g.ball(r, { at: [x, 0.87 + y, 0.1 + z], q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x, y * 1.35, z).normalize()), s: [1, 0.25, 1], c: '#FFF6EC' }, 10);
    }
  },
  huellas: g => {
    // a checked cap with two brims and its bow, a magnifying glass that makes one eye enormous
    const b = '#C69A6D';
    g.dome(0.245, { at: [0, 0.87, 0.1], s: [1.02, 0.8, 1.04], c: { fn: (p: THREE.Vector3) => ((Math.floor(Math.atan2(p.x, p.z) * 3.2 + 20) + Math.floor(p.y * 15)) % 2 ? lighten(b, 0.24) : mix(b, b, 0)) } }, 24, false);
    for (const k of [1, -1]) g.ball(0.17, { at: [0, 0.885, 0.1 + k * 0.25], rot: [k * 0.35, 0, 0], s: [1, 0.16, 0.75], c: grad(b, 0.14) }, 12);
    for (const k of [-1, 1]) bead(g, { at: [k * 0.05, 1.075, 0.1], rot: [0, 0, k * 0.5], s: [0.06, 0.03, 0.03], c: '#A97BD0' }, 7, 5);
    const l = new Geo();
    l.cyl(0.145, 0.145, 0.03, { rot: [Math.PI / 2, 0, 0], c: '#E6F8FD' }, 22);
    l.hoop(0.15, 0.025, { c: GOLD }, 24, 7);
    l.ball(0.072, { at: [0, 0, 0.018], s: [0.9, 1.15, 0.2], c: INK }, 14);
    bead(l, { at: [0.026, 0.04, 0.034], s: [0.022, 0.022, 0.008], c: WHITE }, 7, 5);
    l.capsule(0.027, 0.16, { at: [0.12, -0.23, 0], rot: [0, 0, 0.48], c: grad('#B07A55', 0.15) }, 8);
    g.merge(l, { at: [0.135, 0.785, 0.47], rot: [0, 0.18, 0] });
  },
  dormido: g => {
    const c = '#8FA3E8';
    g.taper([[0, 0.93, 0.08], [0.02, 1.13, 0.02], [0.17, 1.23, -0.05], [0.32, 1.1, -0.06]], t => 0.215 * (1 - t) ** 0.8 + 0.035, { c: { fn: p => (Math.floor(Math.hypot(p.x - 0.02, p.y - 0.9) * 11) % 2 ? lighten(c, 0.3) : new THREE.Color(c)) } }, 16, 14, false);
    g.ring(0.215, 0.045, { at: [0, 0.925, 0.09], c: { y: ['#EDE6F5', WHITE] } }, 20, 7);
    g.ball(0.065, { at: [0.35, 1.04, -0.06], c: { y: ['#EDE6F5', WHITE] } }, 10);
    // hugging a small star pillow
    g.star(0.17, 0.1, { at: [0, 0.33, 0.41], rot: [-0.3, 0, 0.12], c: { y: ['#FFB7D0', '#FFD9E6'] } });
  },
  bufanda: g => {
    const s = '#F0788C';
    g.ring(0.2, 0.068, { at: [0, 0.535, 0.13], s: [1.05, 0.85, 1.05], c: { fn: p => (Math.floor(Math.atan2(p.x, p.z) * 3.5 + 20) % 2 ? new THREE.Color('#FFF0F0') : new THREE.Color(s)) } }, 28, 8);
    g.box(0.12, 0.27, 0.05, { at: [0.12, 0.39, 0.37], rot: [-0.25, 0.2, 0.14], c: { y: [WHITE, s], pow: 0.4 } }, 0.02);
    g.tube([[-0.27, 0.8, 0.13], [-0.21, 0.98, 0.13], [0, 1.05, 0.13], [0.21, 0.98, 0.13], [0.27, 0.8, 0.13]], 0.024, { c: '#8E9BE8' }, 16, 6);
    for (const k of [-1, 1]) g.ball(0.105, { at: [k * 0.275, 0.77, 0.13], s: [0.62, 1, 1], c: { y: ['#A9B4F2', '#DCE2FF'] } }, 12);
  },
  luna: g => {
    // a round helmet, open in front, with a warm rim and a little antenna
    const shell = (): THREE.BufferGeometry => new THREE.SphereGeometry(0.36, 28, 16, 0, Math.PI * 2, 0.98, Math.PI - 0.98).rotateX(Math.PI / 2 - 0.12);
    twoSided(g, shell, { at: [0, 0.76, 0.12], c: { y: ['#D9D2EE', WHITE] } }, '#8F86C9');
    g.hoop(0.302, 0.034, { at: [0, 0.784, 0.32], rot: [-0.12, 0, 0], c: '#FF9E7A' }, 26, 7);
    g.cyl(0.012, 0.016, 0.15, { at: [0.2, 1.12, 0.05], rot: [0, 0, -0.4], c: '#C9C2E2' }, 6);
    g.ball(0.042, { at: [0.235, 1.205, 0.05], c: '#FFE27A', glow: 1 }, 8);
    g.ring(0.215, 0.05, { at: [0, 0.47, 0.13], c: { y: ['#C9C2E2', '#EFEAFB'] } }, 20, 7);
    g.star(0.07, 0.025, { at: [0, 0.33, 0.385], rot: [-0.1, 0, 0], c: '#8E9BE8' });
  },
  dorado: g => {
    g.lathe([[0.165, 0.93], [0.19, 0.93], [0.2, 1.02], [0.175, 1.02]], { c: { y: ['#F5AE2C', '#FFE07A'] } }, 20);
    for (const [x, y, z, r] of [[-0.2, 0.52, 0.24, 0.045], [0.24, 0.36, 0.26, 0.035], [0.16, 0.62, -0.2, 0.03]] as const) g.star(r, 0.012, { at: [x, y, z], rot: [-0.3, x * 2.2, 0], c: '#FFFBE0', glow: 0.7 }, 4, 0.36, 0.1);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2, x = Math.sin(a) * 0.187, z = 0.09 + Math.cos(a) * 0.187;
      g.cone(0.062, 0.14, { at: [x, 1.075, z], c: { y: ['#FFC23A', '#FFF0A8'] } }, 7);
      bead(g, { at: [x, 1.155, z], s: 0.024, c: ['#FF8FB1', '#8FD6F0', '#C9B4F4'][i % 3]! }, 7, 5);
    }
  },
};

/** A sailor's cap: a white puff over a band with a golden knot. `at` = the middle of its band. */
function sailorHat(g: Geo, at: V3, k: number, seg = 18): void {
  const h = new Geo();
  h.cyl(0.19, 0.18, 0.09, { at: [0, 0, 0], c: NAVY }, seg);
  h.ball(0.225, { at: [0, 0.075, 0], s: [1, 0.36, 1], c: { y: ['#E6E0F0', WHITE] } }, seg);
  h.ball(0.12, { at: [0, -0.02, 0.17], rot: [0.32, 0, 0], s: [1.15, 0.16, 0.75], c: '#54639F' }, 12);
  bead(h, { at: [0, 0.02, 0.195], s: [0.035, 0.035, 0.016], c: GOLD }, 8, 5);
  g.merge(h, { at, rot: [-0.1, 0, 0.08], s: k });
}

const GOLD_DUCK = '#FDBB2C';
export const duckColors = (id: string): { body: string; beak: string } => (id === 'dorado' ? { body: GOLD_DUCK, beak: '#FF9F3D' } : { body: DUCK, beak: BEAK });

function duck(id: string): (p: Params) => Model {
  return p => {
    const g = new Geo(), c = duckColors(id);
    duckGeo(g, { ...c, eyes: id === 'dormido' ? 'closed' : 'open', seg: 16 });
    COSTUME[id]?.(g);
    if (p.wings !== false) for (const k of [-1, 1]) g.merge(mirrored(duckWing(c.body), k), { at: [k * WING_AT[0], WING_AT[1], WING_AT[2]] });
    return { soft: g, thumb: { y: 0.55, zoom: 0.94, yaw: 0.45 } };
  };
}

/** A part turned into its left twin (positions, normals and faces). */
export function mirrored(g: Geo, k: number): Geo {
  if (k > 0) return g;
  for (let i = 0; i < g.pos.length; i += 3) { g.pos[i] = -g.pos[i]!; g.nor[i] = -g.nor[i]!; }
  for (let i = 0; i < g.idx.length; i += 3) { const a = g.idx[i + 1]!; g.idx[i + 1] = g.idx[i + 2]!; g.idx[i + 2] = a; }
  return g;
}

/** The Pato Enorme: the same duck with rounder rubber, a captain's hat that is far too small, and a lantern on a pole at its tail. */
function duckBig(): Model {
  const g = new Geo();
  duckGeo(g, { seg: 40 });
  for (const k of [-1, 1]) g.merge(mirrored(duckWing(), k), { at: [k * WING_AT[0], WING_AT[1], WING_AT[2]] });
  sailorHat(g, [0.07, 0.99, 0.12], 0.46, 22);
  // the lantern: a stick in the tail, bent by its weight
  g.tube([[0.0, 0.5, -0.36], [0.02, 0.72, -0.42], [0.05, 0.86, -0.42], [0.1, 0.9, -0.36], [0.13, 0.86, -0.32]], 0.012, { c: '#B07A55' }, 14, 6);
  g.ball(0.05, { at: [0.13, 0.79, -0.32], s: [1, 1.15, 1], c: { y: ['#FFC879', '#FFF1B8'] }, glow: 1.8 }, 14);
  g.cyl(0.026, 0.045, 0.022, { at: [0.13, 0.846, -0.32], c: '#B07A55' }, 10);
  g.cyl(0.03, 0.024, 0.016, { at: [0.13, 0.735, -0.32], c: '#B07A55' }, 10);
  return { soft: g, thumb: { y: 0.5, yaw: 0.5 } };
}

defineModels({
  ...Object.fromEntries(Object.keys(COSTUME).map(id => [`duck_${id}`, duck(id)])),
  duck_plain: p => { const g = new Geo(); duckGeo(g, { body: colorP(p, 'c0', DUCK) }); for (const k of [-1, 1]) g.merge(mirrored(duckWing(colorP(p, 'c0', DUCK)), k), { at: [k * WING_AT[0], WING_AT[1], WING_AT[2]] }); return { soft: g, thumb: { y: 0.5 } }; },
  duck_big: duckBig,
});
