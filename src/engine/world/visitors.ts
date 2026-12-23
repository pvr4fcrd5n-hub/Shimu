/**
 * Two nights of the year somebody crosses the sky of the islands. On the 24th of December, from the evening on, Santa's
 * sleigh flies round whoever is playing and goes away again. On the 5th of January the three Kings walk by on their
 * camels, over little stars, behind the big one. Nobody announces it. A touch makes them say hello.
 *
 * `visitorOf` says who comes tonight; the rest is loaded only then (world.ts).
 */
import * as THREE from 'three';
import { Geo, type V3 } from '../kit/geo';
import { softMaterial } from '../kit/material';
import { angleDelta, clamp01, dampAngle, smoothstep, TAU } from '../kit/math';
import { darken, lighten, type ColorLike } from '../kit/palette';
import type { Particles } from './fx';
import { halo, lightMaterial, rand } from './spotShow';

export type Visitor = 'sleigh' | 'kings';

/** They bring some light of their own: it is night. */
const MAT_V = softMaterial({ wrap: 0.55, rim: 1.5, selfGlow: 0.2 });
const GOLD = '#F7C64E', INK = '#4A3B5C', WHITE = '#FFFDF8';

const mesh = (g: Geo): THREE.Mesh => { const m = new THREE.Mesh(g.build(), MAT_V); m.castShadow = true; return m; };

// ───────────────────────── the models: they look to +z, their feet on y = 0 ─────────────────────────

interface Legs { root: THREE.Group; legs: THREE.Mesh[] }

/** A leg that swings from its top. */
function leg(x: number, y: number, z: number, r: number, fur: ColorLike, hoof: ColorLike): THREE.Mesh {
  const g = new Geo();
  g.taper([[0, 0.04, 0], [0, -y * 0.45, 0.02], [0, -y + 0.05, 0]], k => r * (1.25 - k * 0.55), { c: { y: [darken(fur, 0.12), fur] } }, 8, 8);
  g.ball(r * 0.95, { at: [0, -y + 0.035, 0.008], s: [1, 0.75, 1.15], c: hoof }, 9);
  const m = mesh(g); m.position.set(x, y, z);
  return m;
}

function reindeer(): Legs {
  const g = new Geo(), fur = '#BC8154', pale = '#F3DDC0', horn = '#F0D3A4', root = new THREE.Group();
  g.ball(0.3, { at: [0, 0.76, 0], s: [0.8, 0.84, 1.3], c: { y: [lighten(fur, 0.32), fur], pow: 0.8 } }, 18);
  g.ball(0.17, { at: [0, 0.8, 0.27], s: [0.95, 1.1, 0.9], c: pale }, 14);
  g.taper([[0, 0.84, 0.24], [0, 1.04, 0.38], [0, 1.22, 0.47]], k => 0.135 - k * 0.03, { c: { y: [fur, lighten(fur, 0.06)] } }, 8, 10);
  g.ball(0.15, { at: [0, 1.3, 0.54], s: [0.95, 0.92, 1.1], c: fur }, 16);
  g.ball(0.1, { at: [0, 1.245, 0.68], s: [0.95, 0.8, 1.05], c: pale }, 14);
  g.ball(0.032, { at: [0, 1.285, 0.775], s: [1.25, 0.9, 0.8], c: INK }, 10);
  for (const s of [-1, 1]) {
    g.ball(0.022, { at: [s * 0.098, 1.335, 0.645], c: INK }, 9);
    g.ball(0.075, { at: [s * 0.19, 1.36, 0.47], s: [1.2, 0.42, 0.62], rot: [0, s * 0.3, s * 0.35], c: { y: [pale, fur] } }, 10);
    g.taper([[s * 0.055, 1.42, 0.5], [s * 0.13, 1.56, 0.42], [s * 0.26, 1.68, 0.4], [s * 0.25, 1.86, 0.46]], k => 0.027 * (1 - k * 0.4), { c: horn }, 12, 7);
    g.taper([[s * 0.14, 1.57, 0.42], [s * 0.13, 1.68, 0.52], [s * 0.14, 1.74, 0.56]], k => 0.021 * (1 - k * 0.35), { c: horn }, 6, 6);
    g.taper([[s * 0.255, 1.68, 0.4], [s * 0.36, 1.74, 0.42], [s * 0.4, 1.83, 0.45]], k => 0.02 * (1 - k * 0.35), { c: horn }, 6, 6);
  }
  g.ball(0.08, { at: [0, 0.93, -0.4], s: [0.85, 1.05, 0.85], c: { y: [WHITE, pale] } }, 10);
  // the harness: a red band with its bells
  g.hoop(0.238, 0.026, { at: [0, 0.77, 0.14], s: [0.95, 1.0, 1], rot: [0.1, 0, 0], c: '#E4505F' }, 26, 8);
  for (const q of [-0.6, 0, 0.6]) g.ball(0.04, { at: [Math.sin(q) * 0.226, 0.77 - Math.cos(q) * 0.238, 0.19], c: { y: ['#E9A53A', '#FFE58F'] }, glow: 0.5 }, 10);
  root.add(mesh(g));
  const legs = [leg(0.12, 0.62, 0.24, 0.05, fur, INK), leg(-0.12, 0.62, 0.24, 0.05, fur, INK), leg(0.12, 0.62, -0.24, 0.054, fur, INK), leg(-0.12, 0.62, -0.24, 0.054, fur, INK)];
  root.add(...legs);
  return { root, legs };
}

/** The sleigh, and whoever drives it: a big white bear, his beard whiter still. `arm` waves. */
function sleigh(): { root: THREE.Group; arm: THREE.Mesh } {
  const root = new THREE.Group(), g = new Geo(), red = '#E4505F', coat = '#D83F54', fur = '#F6EFE6';
  // the tub, from the side: a curl behind, the seat, a curl in front
  const side = new THREE.Shape();
  side.moveTo(-0.6, 0.24); side.bezierCurveTo(-0.82, 0.3, -0.86, 0.72, -0.94, 0.98); side.bezierCurveTo(-0.98, 1.1, -0.82, 1.16, -0.74, 1.04);
  side.bezierCurveTo(-0.62, 0.84, -0.4, 0.66, -0.06, 0.62); side.bezierCurveTo(0.26, 0.6, 0.5, 0.64, 0.68, 0.82); side.bezierCurveTo(0.78, 0.94, 0.94, 0.86, 0.9, 0.72);
  side.bezierCurveTo(0.84, 0.46, 0.7, 0.24, 0.44, 0.22); side.lineTo(-0.6, 0.24);
  g.extrude(side, 0.78, { rot: [0, -Math.PI / 2, 0], c: { y: [darken(red, 0.14), lighten(red, 0.06)] } }, 0.09, 10);
  const edge: V3[] = [[0, 1.02, -0.9], [0, 0.88, -0.7], [0, 0.7, -0.36], [0, 0.655, 0], [0, 0.68, 0.42], [0, 0.82, 0.66], [0, 0.86, 0.84]];
  for (const s of [-1, 1]) {
    g.tube(edge.map(p => [s * 0.385, p[1] + 0.03, p[2]] as V3), 0.036, { c: { y: ['#E9A53A', '#FFE58F'] }, glow: 0.25 }, 30, 8);
    g.tube([[s * 0.34, 0.045, -0.95], [s * 0.34, 0.04, 0], [s * 0.34, 0.05, 0.8], [s * 0.34, 0.16, 1.1], [s * 0.34, 0.38, 1.17], [s * 0.34, 0.46, 1.04]], 0.036, { c: { y: ['#E9A53A', '#FFE08A'] }, glow: 0.2 }, 30, 8);
    for (const z of [-0.5, 0.4]) g.tube([[s * 0.34, 0.05, z], [s * 0.3, 0.17, z], [s * 0.26, 0.28, z]], 0.026, { c: GOLD }, 6, 7);
    g.star(0.13, 0.05, { at: [s * 0.44, 0.5, -0.1], rot: [0, (s * Math.PI) / 2, 0], c: { y: ['#F5B93E', '#FFE68F'] }, glow: 0.5 });
  }
  // the sack, with what does not fit
  g.ball(0.4, { at: [0, 1.0, -0.42], s: [0.95, 1.02, 0.9], c: { y: ['#A87148', '#DDAA78'] } }, 20);
  g.turned([[0.16, 1.32], [0.1, 1.42], [0.17, 1.54]], { at: [0, 0, -0.42], c: '#DDAA78' }, 14, 3);
  g.ring(0.115, 0.03, { at: [0, 1.42, -0.42], c: '#6FD3D8' }, 16, 7);
  for (const [x, y, z, c, r] of [[0.24, 1.3, -0.5, '#6FD3D8', 0.4], [-0.25, 1.26, -0.56, '#C9B4F4', -0.5]] as const) {
    g.box(0.24, 0.22, 0.24, { at: [x, y, z], rot: [0.2, r, r * 0.4], c }, 0.03);
    g.box(0.05, 0.236, 0.25, { at: [x, y, z], rot: [0.2, r, r * 0.4], c: WHITE }, 0.012);
  }
  // the bear
  g.ball(0.29, { at: [0, 0.94, 0.12], s: [1, 1.1, 0.92], c: { y: [darken(coat, 0.12), coat] } }, 18);
  g.ring(0.275, 0.045, { at: [0, 0.76, 0.12], s: [1, 1, 0.92], c: WHITE }, 22, 8);
  g.ball(0.205, { at: [0, 1.4, 0.16], s: [1.04, 0.96, 0.98], c: fur }, 18);
  for (const s of [-1, 1]) {
    g.ball(0.055, { at: [s * 0.19, 1.5, 0.12], c: { y: ['#F3C8C0', fur] } }, 10);
    g.ball(0.02, { at: [s * 0.075, 1.435, 0.35], c: INK }, 9);
    g.ball(0.036, { at: [s * 0.13, 1.375, 0.33], s: [1, 0.7, 0.5], c: '#FFB9B4' }, 9);
  }
  g.ball(0.034, { at: [0, 1.405, 0.375], s: [1.25, 0.9, 0.9], c: INK }, 10);
  // his beard, in curls, and the moustache
  for (const [x, y, z, r] of [[0, 1.22, 0.33, 0.125], [0.11, 1.27, 0.29, 0.095], [-0.11, 1.27, 0.29, 0.095], [0.05, 1.13, 0.36, 0.08], [-0.05, 1.11, 0.35, 0.075], [0.055, 1.35, 0.37, 0.05], [-0.055, 1.35, 0.37, 0.05]] as const) g.ball(r, { at: [x, y, z], c: WHITE }, 12);
  // the hat falls to one side
  g.ring(0.178, 0.05, { at: [0, 1.52, 0.14], rot: [0.12, 0, 0], c: WHITE }, 22, 8);
  g.taper([[0, 1.5, 0.13], [0.01, 1.68, 0.08], [0.07, 1.8, -0.02], [0.2, 1.8, -0.1]], k => 0.178 * (1 - k * 0.78), { c: { y: [darken(coat, 0.08), coat] } }, 14, 14);
  g.ball(0.066, { at: [0.235, 1.775, -0.115], c: WHITE }, 12);
  // one mitten holds the reins
  g.taper([[-0.24, 1.08, 0.16], [-0.27, 0.98, 0.34], [-0.17, 0.98, 0.5]], () => 0.075, { c: coat }, 10, 9);
  g.ball(0.075, { at: [-0.15, 0.985, 0.54], c: '#6FC47F' }, 12);
  for (const s of [-1, 1]) g.tube([[-0.15, 0.99, 0.56], [s * 0.16, 0.86, 1.0], [s * 0.2, 0.9, 1.62], [s * 0.22, 0.88, 2.9]], 0.012, { c: '#B9853E' }, 24, 5);
  // a lantern to see the way
  g.tube([[0, 0.84, 0.86], [0, 1.04, 0.98], [0, 1.02, 1.12]], 0.018, { c: GOLD }, 8, 6);
  g.ball(0.075, { at: [0, 0.94, 1.13], c: '#FFF0A8', glow: 1.6 }, 12);
  g.cone(0.06, 0.05, { at: [0, 1.03, 1.13], c: GOLD }, 12);
  root.add(mesh(g));
  const a = new Geo();
  a.taper([[0, 0, 0], [0.09, 0.12, 0.03], [0.1, 0.27, 0.05]], () => 0.074, { c: coat }, 10, 9);
  a.ring(0.074, 0.026, { at: [0.1, 0.27, 0.05], c: WHITE }, 14, 7);
  a.ball(0.08, { at: [0.1, 0.36, 0.055], c: '#6FC47F' }, 12);
  const arm = mesh(a); arm.position.set(0.22, 1.1, 0.16);
  root.add(arm);
  return { root, arm };
}

/** A camel with one of the Kings on it. */
function king(cloth: string, robe: string, face: string, beard: string, n: number): Legs {
  const g = new Geo(), fur = ['#E3B577', '#D9A56A', '#ECC892'][n]!, pale = lighten(fur, 0.35), root = new THREE.Group();
  g.ball(0.33, { at: [0, 1.0, 0], s: [0.82, 0.86, 1.32], c: { y: [pale, fur], pow: 0.8 } }, 18);
  g.taper([[0, 0.98, 0.36], [0, 0.94, 0.58], [0, 1.14, 0.74], [0, 1.42, 0.78]], k => 0.14 - k * 0.055, { c: { y: [fur, lighten(fur, 0.05)] } }, 14, 10);
  g.ball(0.125, { at: [0, 1.5, 0.83], s: [0.92, 0.92, 1.15], c: fur }, 14);
  g.ball(0.092, { at: [0, 1.455, 0.95], s: [0.95, 0.82, 1.1], c: pale }, 13);
  for (const s of [-1, 1]) {
    g.ball(0.013, { at: [s * 0.032, 1.487, 1.035], c: INK }, 7);
    g.ball(0.024, { at: [s * 0.088, 1.53, 0.91], s: [0.8, 1, 1], c: INK }, 9);
    g.ball(0.034, { at: [s * 0.09, 1.556, 0.9], s: [0.9, 0.42, 1.1], c: darken(fur, 0.12) }, 9);
    g.ball(0.045, { at: [s * 0.115, 1.6, 0.76], s: [1.15, 0.7, 0.6], rot: [0, 0, s * 0.6], c: fur }, 9);
  }
  g.ball(0.06, { at: [0, 1.615, 0.78], s: [1.2, 0.8, 1], c: darken(fur, 0.1) }, 10);
  g.taper([[0, 1.06, -0.4], [0, 0.94, -0.52], [0, 0.76, -0.53]], k => 0.03 * (1 - k * 0.3), { c: fur }, 8, 7);
  g.ball(0.05, { at: [0, 0.73, -0.53], c: darken(fur, 0.16) }, 9);
  // the cloth over its back, with a golden edge and tassels
  g.ball(0.335, { at: [0, 1.035, -0.02], s: [0.9, 0.88, 0.86], c: { y: [darken(cloth, 0.12), lighten(cloth, 0.06)] } }, 20);
  for (const z of [-0.29, 0.25]) g.hoop(0.236, 0.02, { at: [0, 1.03, z], s: [0.98, 0.98, 1], c: GOLD, glow: 0.2 }, 22, 6);
  for (const s of [-1, 1]) for (const z of [-0.2, -0.02, 0.16]) g.ball(0.03, { at: [s * 0.285, 0.9, z], s: [0.8, 1.3, 0.8], c: { y: ['#E9A53A', '#FFE58F'] }, glow: 0.3 }, 8);
  // the reins
  g.tube([[0, 1.45, 1.0], [0.1, 1.3, 0.72], [0.1, 1.46, 0.3], [0, 1.56, 0.17]], 0.012, { c: GOLD }, 16, 5);
  g.hoop(0.098, 0.014, { at: [0, 1.47, 0.93], rot: [0.25, 0, 0], c: cloth }, 16, 6);
  // the King: robe, head, beard, crown
  g.turned([[0.265, 1.24], [0.25, 1.36], [0.19, 1.6], [0.12, 1.74]], { at: [0, 0, -0.05], c: { y: [darken(robe, 0.12), lighten(robe, 0.05)] } }, 20, 4);
  g.ring(0.262, 0.03, { at: [0, 1.255, -0.05], c: GOLD, glow: 0.15 }, 22, 7);
  g.ball(0.16, { at: [0, 1.89, -0.04], s: [1.02, 0.98, 0.98], c: face }, 16);
  for (const s of [-1, 1]) {
    g.ball(0.017, { at: [s * 0.058, 1.905, 0.108], c: n === 2 ? '#2E2440' : INK }, 8);
    g.ball(0.028, { at: [s * 0.098, 1.86, 0.092], s: [1, 0.7, 0.5], c: '#FF9E8A' }, 8);
    g.ball(0.044, { at: [s * 0.135, 1.985, -0.06], c: darken(face, 0.06) }, 9);
  }
  g.ball(0.026, { at: [0, 1.87, 0.122], s: [1.2, 0.85, 0.9], c: n === 2 ? '#2E2440' : INK }, 9);
  for (const [x, y, z, r] of [[0, 1.77, 0.085, 0.082], [0.07, 1.8, 0.06, 0.062], [-0.07, 1.8, 0.06, 0.062], [0, 1.7, 0.09, 0.055 + n * 0.006]] as const) g.ball(r, { at: [x, y, z], c: beard }, 11);
  g.cyl(0.132, 0.122, 0.07, { at: [0, 2.02, -0.045], c: { y: ['#E9A53A', '#FFE58F'] }, glow: 0.4 }, 20);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.26, x = Math.sin(a) * 0.122, z = Math.cos(a) * 0.122 - 0.045; g.cone(0.036, 0.1, { at: [x, 2.09, z], c: '#FFD968', glow: 0.4 }, 9); g.ball(0.02, { at: [x, 2.145, z], c: [cloth, '#FFFFFF'][i % 2]!, glow: 0.3 }, 7); }
  // what he brings
  for (const s of [-1, 1]) g.taper([[s * 0.17, 1.6, 0.0], [s * 0.2, 1.5, 0.14], [s * 0.07, 1.5, 0.22]], () => 0.055, { c: robe }, 9, 8);
  g.box(0.17, 0.12, 0.13, { at: [0, 1.53, 0.25], c: { y: ['#E9A53A', '#FFE58F'] }, glow: 0.35 }, 0.025);
  g.ball(0.03, { at: [0, 1.61, 0.25], c: ['#FF7FA8', '#7FE0D0', '#FFFFFF'][n]!, glow: 0.8 }, 9);
  root.add(mesh(g));
  const legs = [leg(0.13, 0.84, 0.28, 0.06, fur, darken(fur, 0.2)), leg(-0.13, 0.84, 0.28, 0.06, fur, darken(fur, 0.2)), leg(0.13, 0.84, -0.28, 0.064, fur, darken(fur, 0.2)), leg(-0.13, 0.84, -0.28, 0.064, fur, darken(fur, 0.2))];
  root.add(...legs);
  return { root, legs };
}

/** The star they follow: a fat one inside its light, with a tail. */
function guide(): { root: THREE.Group; star: THREE.Mesh } {
  const root = new THREE.Group(), g = new Geo();
  g.star(0.34, 0.2, { c: { y: ['#FFC94F', '#FFF1A6'] }, glow: 1.5 });
  const glow = new THREE.Mesh(halo(), lightMaterial('#FFE9A0'));
  glow.scale.setScalar(1.15); (glow.material as THREE.MeshBasicMaterial).opacity = 0.75;
  glow.position.z = -0.14;
  const star = mesh(g);
  root.add(star, glow);
  return { root, star };
}

// ───────────────────────── how they come and go ─────────────────────────

/** Seconds until the first one, and between one and the next. */
const FIRST = 9, AGAIN: Record<Visitor, [number, number]> = { sleigh: [65, 100], kings: [75, 115] };
/** Metres a second, and how big they are up there. */
const PACE: Record<Visitor, number> = { sleigh: 3.7, kings: 1.4 }, BIG: Record<Visitor, number> = { sleigh: 0.56, kings: 0.55 };
/** Their way round the player: x to the right (narrower on an upright phone), up, and z towards whoever looks. */
const WAY: Record<Visitor, V3[]> = {
  sleigh: [[-7, 9.4, -14], [-4.4, 6.2, -6.4], [-3.2, 4.8, -0.4], [-1.7, 4.45, 3.2], [1.1, 4.45, 3.7], [2.9, 4.8, 1.5], [2.1, 5.3, -1.8], [-1.4, 5.9, -3.4], [-5.6, 7.4, -2.6], [-10, 10.6, -4.6]],
  kings: [[-8.4, 7.6, -10], [-5.2, 5.6, -4.2], [-3.2, 4.6, 0.4], [-0.7, 4.3, 2.8], [1.9, 4.4, 2.3], [3.6, 5, -0.4], [5.2, 6.3, -5], [7.2, 8.6, -11]],
};

interface Rider { root: THREE.Object3D; legs?: THREE.Mesh[]; /** How far behind the first (metres of the model). */ back: number; lift: number; phase: number; yaw: number | null; seen: boolean }
export interface SkyPlace { /** Is this place in the air free? */ clear(x: number, y: number, z: number): boolean }

const _p = new THREE.Vector3(), _q = new THREE.Vector3(), _s = new THREE.Sphere();

export class Visitors {
  readonly group = new THREE.Group();
  /** Where the player looks while they pass. */
  gaze: THREE.Vector3 | null = null;
  private who: Visitor | null = null;
  private riders: Rider[] = [];
  private arm: THREE.Mesh | null = null;
  private star: THREE.Mesh | null = null;
  private path: THREE.CatmullRomCurve3 | null = null;
  private long = 0; private s = 0; private wait = FIRST; private hi = 0; private dust = 0;
  private look = new THREE.Vector3();
  private tonight: Visitor | null = null;

  constructor(private particles: Particles, private say: (what: Visitor | 'hello') => void) { this.group.visible = false; }

  private build(who: Visitor): void {
    this.clear();
    this.who = who;
    const add = (root: THREE.Object3D, back: number, legs?: THREE.Mesh[], lift = 0): void => { root.scale.setScalar(BIG[who]); this.group.add(root); this.riders.push({ root, back, lift, phase: this.riders.length * 0.37, yaw: null, seen: false, ...(legs ? { legs } : {}) }); };
    if (who === 'sleigh') {
      const a = reindeer(), b = reindeer(), s = sleigh();
      add(a.root, 0, a.legs); add(b.root, 1.35, b.legs); add(s.root, 3.35);
      this.arm = s.arm; this.star = null;
    } else {
      const g = guide();
      this.star = g.star; this.arm = null;
      add(g.root, 0, undefined, 1.5);
      ([['#E86A9E', '#FFFDF8', '#F6EFE6', '#FFFFFF'], ['#4FC7C0', '#7A5BC9', '#EBB98A', '#B4683A'], ['#9B84DC', '#4FAE7B', '#6B4A3C', '#33262B']] as const).forEach((c, i) => { const k = king(c[0], c[1], c[2], c[3], i); add(k.root, 2.0 + i * 1.95, k.legs); });
    }
  }
  private clear(): void {
    this.group.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); if (m.material !== MAT_V) (m.material as THREE.Material).dispose(); } });
    this.group.clear(); this.riders = []; this.path = null; this.group.visible = false; this.gaze = null;
  }

  /** Sends them round (x, z) now, if there is room; the look-dev page and the tests call it too. */
  start(who: Visitor, x: number, y: number, z: number, portrait: boolean, place: SkyPlace): boolean {
    if (this.who !== who) this.build(who);
    const kx = portrait ? 0.6 : 1.2;
    let path: THREE.CatmullRomCurve3 | null = null;
    // over whatever stands there: a little higher if a roof or a tree is in the way
    for (const up of [0, 1.1]) {
      const way = new THREE.CatmullRomCurve3(WAY[who].map(p => new THREE.Vector3(x + p[0] * kx, y + p[1] + up, z + p[2])), false, 'centripetal');
      let free = true;
      for (let i = 3; i <= 17 && free; i++) { way.getPointAt(i / 20, _p); free = place.clear(_p.x, _p.y, _p.z); }
      if (free) { path = way; break; }
    }
    if (!path) return false;
    this.path = path; this.long = path.getLength(); this.s = 0; this.hi = 0; this.group.visible = true;
    for (const r of this.riders) { r.yaw = null; r.seen = false; r.root.visible = false; }
    this.say(who);
    return true;
  }

  /** `who` comes tonight (null = nobody). `free` = the player walks about. */
  update(dt: number, t: number, who: Visitor | null, a: { x: number; y: number; z: number }, free: boolean, cam: THREE.PerspectiveCamera, place: SkyPlace): void {
    if (this.path) { this.fly(dt, t, cam); return; }
    if (who !== this.tonight) { this.tonight = who; this.wait = FIRST; }
    if (!who || !free) return;
    this.wait -= dt;
    if (this.wait > 0) return;
    const [min, max] = AGAIN[who];
    this.wait = this.start(who, a.x, a.y, a.z, cam.aspect < 1, place) ? rand(min, max) : 1.5;
  }

  /** A finger on them: they say hello. */
  touch(ray: THREE.Ray): boolean {
    if (!this.path) return false;
    for (const r of this.riders) {
      if (!r.root.visible) continue;
      _s.center.copy(r.root.position); _s.center.y += 0.55; _s.radius = 0.85;
      if (!ray.intersectsSphere(_s)) continue;
      if (this.hi <= 0) {
        this.hi = 1.6; this.say('hello');
        for (const q of this.riders) if (q.root.visible) this.particles.sparkle(q.root.position.x, q.root.position.y + 0.6, q.root.position.z, 9);
      }
      return true;
    }
    return false;
  }

  private fly(dt: number, t: number, cam: THREE.PerspectiveCamera): void {
    const who = this.who!, path = this.path!, big = BIG[who], pace = PACE[who];
    this.s += dt * pace; this.hi = Math.max(0, this.hi - dt); this.dust -= dt;
    const drop = this.dust <= 0; if (drop) this.dust = who === 'sleigh' ? 0.045 : 0.13;
    let last = true;
    this.look.set(0, 0, 0); let seen = 0;
    for (const r of this.riders) {
      const u = (this.s - r.back * big) / this.long, on = u > 0 && u < 1;
      r.root.visible = on;
      if (u < 1) last = false;
      if (!on) continue;
      path.getPointAt(u, _p); path.getTangentAt(u, _q);
      const flat = Math.hypot(_q.x, _q.z), yaw = Math.atan2(_q.x, _q.z), was = r.yaw ?? yaw, k = clamp01(Math.min(u, 1 - u) * 14);
      r.yaw = r.yaw === null ? yaw : dampAngle(r.yaw, yaw, 9, dt);
      const lean = THREE.MathUtils.clamp((angleDelta(was, r.yaw) / Math.max(dt, 0.001)) * -0.16, -0.4, 0.4), step = this.s / big + r.phase;
      const bob = who === 'sleigh' ? Math.sin(t * 5.2 + r.phase * 7) * 0.035 : Math.abs(Math.sin(step * 2.9)) * 0.03;
      r.root.position.set(_p.x, _p.y + r.lift * big + bob + (this.hi > 0 ? Math.abs(Math.sin(this.hi * 7 + r.phase * 5)) * 0.16 * smoothstep(0, 0.5, this.hi) : 0), _p.z);
      r.root.rotation.set(who === 'sleigh' ? -Math.atan2(_q.y, flat) * 0.8 : 0, r.yaw, who === 'sleigh' ? lean : 0, 'YXZ');
      r.root.scale.setScalar(big * Math.max(0.001, smoothstep(0, 1, k)));
      if (r.legs) {
        // a gallop two by two; a camel moves both legs of one side together
        const w = who === 'sleigh' ? t * 11 + r.phase * 6 : step * 2.9;
        r.legs.forEach((l, i) => { l.rotation.x = who === 'sleigh' ? Math.sin(w + (i < 2 ? 0 : 2.4) + (i % 2) * 0.35) * 0.75 : Math.sin(w + (i % 2) * Math.PI + (i < 2 ? 0 : 0.5)) * 0.42; });
      }
      if (r.root === this.star?.parent) { r.root.quaternion.copy(cam.quaternion); this.star.rotation.set(0, Math.sin(t * 1.1) * 0.35, Math.sin(t * 1.7) * 0.16); }
      // what falls from them: snow and gold behind the sleigh, a star under each step of the camels, the tail of the star
      if (drop) {
        const bx = _p.x - _q.x * 0.5, bz = _p.z - _q.z * 0.5;
        if (who === 'sleigh' && !r.legs) for (let i = 0; i < 2; i++) this.particles.one('star', i ? '#FFE27A' : '#FFFFFF', { x: bx + rand(-0.2, 0.2), y: _p.y + rand(0, 0.25), z: bz + rand(-0.2, 0.2), vx: rand(-0.2, 0.2), vy: rand(-0.1, 0.3), vz: rand(-0.2, 0.2), grav: -1.1, drag: 0.8, max: rand(1.1, 1.9), size: rand(0.4, 0.85), wy: 3, wz: rand(-2, 2) });
        else if (who === 'kings' && r.legs) this.particles.one('star', '#FFE27A', { x: _p.x + rand(-0.1, 0.1), y: _p.y - 0.05, z: _p.z + rand(-0.1, 0.1), vx: 0, vy: -0.05, vz: 0, grav: 0, drag: 1, max: 2.1, size: rand(0.5, 0.95), wy: 1.2, grow: 0.2 });
        else if (who === 'kings') this.particles.one('star', '#FFF6D0', { x: bx, y: r.root.position.y + rand(-0.12, 0.12), z: bz, vx: -_q.x * 0.5, vy: rand(-0.1, 0.1), vz: -_q.z * 0.5, grav: -0.15, drag: 0.5, max: rand(0.9, 1.5), size: rand(0.4, 0.8), wy: 2 });
      }
      this.look.add(r.root.position); seen++;
    }
    if (this.arm) this.arm.rotation.z = -0.25 + Math.sin(t * (this.hi > 0 ? 13 : 6.5)) * (this.hi > 0 ? 0.5 : 0.28);
    // (whoever is on the ground looks up while they are near)
    const mid = this.s / this.long;
    this.gaze = seen && mid > 0.18 && mid < 0.86 ? this.look.multiplyScalar(1 / seen) : null;
    if (last) { this.path = null; this.group.visible = false; this.gaze = null; }
  }

  dispose(): void { this.clear(); this.group.parent?.remove(this.group); }
}
