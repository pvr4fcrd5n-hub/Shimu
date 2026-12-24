/**
 * What the small picture of a movement has besides the body, so that no two of them look alike: notes for a dance, a
 * cushion to sit on, "z z z", arrows for the hands that go up. A chat in English asks for one of them, and the cards have no
 * words. Everything faces the camera of the picture; `strike` (photo.ts) has already put the body in its pose.
 */
import * as THREE from 'three';
import type { ChatAct } from '../../data/schema';
import type { Critter } from '../critter/rig';
import { Geo, type V3 } from '../kit/geo';
import { MAT } from '../kit/material';

const PINK = '#F2568A', BLUE = '#2F9BF0', SUN = '#FFC02E', LEAF = '#35B870', VIOLET = '#7C6BD6', CORAL = '#FF7F8E', SKY = '#BFDCFF', SHADE = '#B7AEE6';
const _v = new THREE.Vector3();

/** A stroke between two points, as a thick pen would draw it. */
function stroke(g: Geo, a: V3, b: V3, r: number, c: string): void {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  g.capsule(r, Math.hypot(dx, dy), { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], rot: [0, 0, -Math.atan2(dx, dy)], c }, 8);
}
/** A note, or two under one beam. */
function note(g: Geo, x: number, y: number, z: number, k: number, c: string, two = false): void {
  const head = (hx: number, hy: number): void => { g.ball(0.064 * k, { at: [hx, hy, z], s: [1.18, 0.84, 0.7], rot: [0, 0, 0.35], c }, 12); };
  head(x, y); stroke(g, [x + 0.058 * k, y + 0.02 * k, z], [x + 0.058 * k, y + 0.26 * k, z], 0.017 * k, c);
  if (!two) { g.tube([[x + 0.058 * k, y + 0.27 * k, z], [x + 0.13 * k, y + 0.19 * k, z], [x + 0.135 * k, y + 0.1 * k, z]], 0.022 * k, { c }, 8, 7); return; }
  head(x + 0.2 * k, y + 0.035 * k); stroke(g, [x + 0.258 * k, y + 0.055 * k, z], [x + 0.258 * k, y + 0.295 * k, z], 0.017 * k, c);
  stroke(g, [x + 0.07 * k, y + 0.262 * k, z], [x + 0.247 * k, y + 0.292 * k, z], 0.032 * k, c);
}
function zed(g: Geo, x: number, y: number, z: number, k: number, c: string): void {
  const w = 0.066 * k, h = 0.08 * k, r = 0.021 * k;
  stroke(g, [x - w, y + h, z], [x + w, y + h, z], r, c); stroke(g, [x + w, y + h, z], [x - w, y - h, z], r, c); stroke(g, [x - w, y - h, z], [x + w, y - h, z], r, c);
}
function arrowUp(g: Geo, x: number, y: number, z: number, k: number, c: string): void {
  stroke(g, [x, y, z], [x, y + 0.13 * k, z], 0.032 * k, c);
  g.cone(0.085 * k, 0.12 * k, { at: [x, y + 0.23 * k, z], c }, 12);
}
/** An arc about a point, from one angle to another (0 = to the right). */
function arc(g: Geo, x: number, y: number, z: number, R: number, from: number, to: number, r: number, c: string): void {
  g.tube(Array.from({ length: 6 }, (_, i): V3 => { const a = from + ((to - from) * i) / 5; return [x + Math.cos(a) * R, y + Math.sin(a) * R, z]; }), r, { c }, 10, 7);
  for (const a of [from, to]) g.ball(r, { at: [x + Math.cos(a) * R, y + Math.sin(a) * R, z], c }, 8);
}
function cloud(g: Geo, x: number, y: number, z: number, k: number, c: string): void {
  for (const [dx, dy, r] of [[0, 0, 0.15], [-0.14, -0.02, 0.105], [0.14, -0.02, 0.11], [-0.06, 0.08, 0.11], [0.08, 0.08, 0.1], [0, -0.07, 0.11]] as const) g.ball(r * k, { at: [x + dx * k, y + dy * k, z], s: [1, 1, 0.55], c }, 14);
}

const SIGNS: Partial<Record<ChatAct, (g: Geo, c: Critter, b: THREE.Box3) => void>> = {
  // its shadow stays on the ground, and it has just left it
  jump: (g, _, b) => {
    const x = (b.min.x + b.max.x) / 2, y = b.min.y;
    g.disc(0.3, { at: [x, y - 0.3, 0], s: [1, 1, 0.6], c: SHADE }, 26);
    for (const [dx, h] of [[-0.17, 0.1], [0, 0.15], [0.17, 0.1]] as const) stroke(g, [x + dx, y - 0.21, 0.05], [x + dx, y - 0.21 + h, 0.05], 0.022, BLUE);
  },
  dance: (g, _, b) => { note(g, b.min.x - 0.12, b.max.y - 0.28, 0.05, 1.15, PINK); note(g, b.max.x - 0.12, b.max.y - 0.2, 0.05, 1.05, BLUE, true); },
  sit: g => { g.ball(0.36, { at: [0, -0.095, 0.0], s: [1, 0.34, 0.92], c: { y: ['#F0607A', CORAL] } }, 26); g.ring(0.345, 0.024, { at: [0, -0.1, 0.0], s: [1, 1, 0.92], c: '#FFD9DE' }, 30, 8); },
  lie: (g, _, b) => {
    const x = (b.min.x + b.max.x) / 2, z = (b.min.z + b.max.z) / 2, w = 0.86, d = Math.max(0.9, b.max.z - b.min.z + 0.12);
    for (let i = 0; i < 5; i++) g.box(w, 0.045, d / 5 + 0.004, { at: [x, -0.024, z - d / 2 + (d / 5) * (i + 0.5)], c: i % 2 ? '#FFFFFF' : '#5DB7F2' }, 0.012);
  },
  sleep: (g, c, b) => { c.spot('head', 1, _v); const x = Math.min(b.max.x - 0.04, _v.x + 0.24), y = b.max.y - 0.02; zed(g, x + 0.04, y - 0.06, 0.1, 0.75, VIOLET); zed(g, x + 0.21, y + 0.09, 0.1, 1.05, VIOLET); zed(g, x + 0.08, y + 0.29, 0.1, 1.35, VIOLET); },
  wave: (g, c) => {
    // on both sides of the paw that is up
    const a = c.spot('hand', 1, new THREE.Vector3()), b = c.spot('hand', -1, _v), p = a.y > b.y ? a : b;
    for (const i of [0, 1]) for (const s of [0, Math.PI]) arc(g, p.x, p.y + 0.03, p.z, 0.13 + i * 0.075, s - 0.5, s + 0.5, 0.017, BLUE);
  },
  fly: (g, _, b) => {
    cloud(g, b.min.x + 0.06, b.min.y - 0.02, -0.2, 0.95, SKY); cloud(g, b.max.x - 0.02, b.min.y - 0.12, 0.05, 0.75, SKY);
    for (const [y, l] of [[0.2, 0.2], [0.33, 0.28], [0.46, 0.18]] as const) stroke(g, [b.min.x - 0.05 - l, b.min.y + y, 0], [b.min.x - 0.05, b.min.y + y, 0], 0.018, BLUE);
  },
  star: (g, _, b) => { for (const [x, y, r, k] of [[b.min.x - 0.02, b.max.y - 0.1, 0.3, 1], [b.max.x + 0.02, b.max.y - 0.16, -0.2, 0.8], [b.min.x - 0.02, b.min.y + 0.2, 0.1, 0.7], [b.max.x + 0.0, b.min.y + 0.16, -0.35, 0.95]] as const) g.star(0.1 * k, 0.05, { at: [x, y, 0.1], rot: [0, 0, r], c: SUN }); },
  hug: (g, _, b) => { g.heart(0.2, 0.07, { at: [b.min.x - 0.02, b.max.y - 0.16, 0.1], rot: [0, 0, 0.25], c: PINK }); g.heart(0.27, 0.08, { at: [b.max.x + 0.02, b.max.y - 0.05, 0.1], rot: [0, 0, -0.22], c: PINK }); },
  hands_up: (g, c) => { for (const s of [1, -1] as const) { c.spot('hand', s, _v); arrowUp(g, _v.x + Math.sign(_v.x) * 0.2, _v.y - 0.24, _v.z, 1.15, LEAF); } },
  think: (g, _, b) => {
    const x = b.max.x + 0.1, y = b.max.y + 0.06, z = 0.02;
    cloud(g, x, y, z, 1.15, SKY); g.ball(0.05, { at: [x - 0.18, y - 0.26, z], c: SKY }, 12); g.ball(0.032, { at: [x - 0.25, y - 0.36, z], c: SKY }, 10);
    g.tube([[x - 0.055, y + 0.07, z + 0.11], [x - 0.03, y + 0.115, z + 0.11], [x + 0.02, y + 0.12, z + 0.11], [x + 0.055, y + 0.08, z + 0.11], [x + 0.035, y + 0.03, z + 0.11], [x + 0.002, y + 0.0, z + 0.11], [x, y - 0.035, z + 0.11]], 0.02, { c: VIOLET }, 18, 8);
    g.ball(0.026, { at: [x, y - 0.095, z + 0.11], c: VIOLET }, 10);
  },
  // an eye that is not to look
  hide: (g, _, b) => {
    const x = b.max.x + 0.08, y = b.max.y - 0.02, z = 0.05, w = 0.17, lid = (k: number): V3[] => Array.from({ length: 7 }, (_, i): V3 => { const u = i / 3 - 1; return [x + u * w, y + k * 0.1 * (1 - u * u), z]; });
    g.ball(w, { at: [x, y, z - 0.03], s: [0.96, 0.56, 0.12], c: '#FFFFFF' }, 20);
    g.tube(lid(1), 0.02, { c: VIOLET }, 16, 8); g.tube(lid(-1), 0.02, { c: VIOLET }, 16, 8);
    for (const u of [-1, 1]) g.ball(0.02, { at: [x + u * w, y, z], c: VIOLET }, 8);
    g.ball(0.056, { at: [x, y, z + 0.005], s: [1, 1, 0.5], c: VIOLET }, 14);
    stroke(g, [x - 0.15, y - 0.13, z + 0.06], [x + 0.15, y + 0.13, z + 0.06], 0.026, PINK);
  },
};

/** The sign of a movement, in the space the body stands in (null = the pose says it already: a heart in the paws, an arrow round the feet). */
export function actSign(act: ChatAct, c: Critter): THREE.Mesh | null {
  const draw = SIGNS[act];
  if (!draw) return null;
  c.root.updateMatrixWorld(true);
  const g = new Geo();
  draw(g, c, new THREE.Box3().setFromObject(c.root));
  return new THREE.Mesh(g.build(), MAT.soft);
}
