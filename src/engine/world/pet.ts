/**
 * Mi mascota in the world.
 *
 *  - `PetScene`: the pet's corner ('pet' mode): a little garden floating on clouds with the pet's
 *    cushion, its bowl, its ball and its bath, and the egg before it hatches. It only draws. The
 *    rules and the timing live in the pet screen (src/ui/screens/Pet.tsx), which says what happens
 *    next through `cue`; every cue is safe at any time and in any order.
 *  - `PetFollower`: a hatched pet trotting behind its owner on an island.
 *  - `AskBubble`: the small thought bubble over a pet that needs something.
 */
import * as THREE from 'three';
import type { ItemId, PetNeed } from '../../core/types';
import { itemColors, itemModel } from '../../data';
import { petLook } from '../../data/pets';
import type { PetCue, PetLook } from '../api';
import { buildEgg, EGG_H, type EggModel } from '../critter/egg';
import { Critter } from '../critter/rig';
import { Geo, rng, type V3 } from '../kit/geo';
import { MAT } from '../kit/material';
import { TAU, clamp01, damp, dampAngle, easeOutBack, lerp } from '../kit/math';
import { buildModel, modelObject } from '../models';
import { Actor, wearParts } from './actor';
import type { Particles } from './fx';
import type { Island } from './island';

/** Where the pet's corner floats (far from the islands and from the studio pedestal). */
export const PET_AT = new THREE.Vector3(140, 300, 0);

/** How much bigger a pet is drawn as Cariño grows (`PetLook.grow` 0 … 1). */
export const petScale = (grow: number): number => 0.9 + 0.2 * clamp01(grow);

const CUSHION_Y = 0.105;
/** The pet's place on its cushion, where it eats, the bowl, the ball at rest, its feet in the tub. */
const HOME: V3 = [0, CUSHION_Y, -0.05], EAT: V3 = [-0.1, 0, 0.17], BOWL: V3 = [-0.33, 0, 0.41], BALL: V3 = [0.3, 0.09, 0.42];
const TUB_Y = 0.07;
const PARTY = ['#FF9CC0', '#FFE27A', '#B6ECC4', '#A8DDF5', '#C9B4F4', '#FF9E8A'];
const KIBBLE = ['#D98E52', '#EDB273'];

const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const _v = new THREE.Vector3(), _box = new THREE.Box3(), _size = new THREE.Vector3(), _mid = new THREE.Vector3();

// ───────────────────────────── the thought bubble ─────────────────────────────

/** A white bubble with what the pet would like: a full bowl, a drop of water, a ball. Always faces the camera. */
export class AskBubble {
  readonly group = new THREE.Group();
  private icons = {} as Record<PetNeed, THREE.Mesh>;
  private need: PetNeed | null = null;
  private k = 0;

  constructor(private size = 1) {
    const g = new Geo();
    g.ball(1, { s: [0.112, 0.1, 0.03], c: '#FFFFFF' }, 16);
    g.ball(1, { at: [-0.082, -0.112, 0], s: [0.027, 0.027, 0.014], c: '#FFFFFF' }, 8);
    g.ball(1, { at: [-0.112, -0.158, 0], s: [0.015, 0.015, 0.009], c: '#FFFFFF' }, 6);
    this.group.add(new THREE.Mesh(g.build(), MAT.lit));
    const icon = (build: (q: Geo) => void): THREE.Mesh => {
      const q = new Geo();
      build(q);
      const m = new THREE.Mesh(q.build(), MAT.lit);
      m.position.z = 0.026; m.visible = false;
      this.group.add(m);
      return m;
    };
    this.icons.food = icon(q => {
      q.ball(1, { at: [0, -0.02, 0], s: [0.06, 0.034, 0.014], c: '#FF9CC0' }, 12);
      q.ball(1, { at: [0, -0.004, 0.002], s: [0.05, 0.012, 0.012], c: '#FFD3E2' }, 10);
      for (const [x, y] of [[-0.022, 0.012], [0.022, 0.012], [0, 0.032]] as const) q.ball(0.019, { at: [x, y, 0.004], s: [1, 1, 0.6], c: KIBBLE[0] }, 8);
    });
    this.icons.clean = icon(q => {
      q.ball(1, { at: [0, -0.014, 0], s: [0.037, 0.037, 0.014], c: '#6FC3F5' }, 12);
      q.cone(0.03, 0.056, { at: [0, 0.028, 0], s: [1, 1, 0.4], c: '#6FC3F5' }, 12);
      q.ball(1, { at: [-0.012, -0.004, 0.012], s: [0.008, 0.012, 0.004], c: '#FFFFFF' }, 6);
    });
    this.icons.fun = icon(q => {
      q.ball(1, { s: [0.046, 0.046, 0.016], c: '#FF9E8A' }, 14);
      q.ball(1, { at: [0, 0, 0.004], s: [0.016, 0.046, 0.014], c: '#FFFFFF' }, 10);
      q.ball(1, { at: [0, 0, 0.012], s: [0.012, 0.012, 0.006], c: '#FFE27A' }, 8);
    });
    this.group.visible = false;
  }

  set(need: PetNeed | null): void {
    if (need === this.need) return;
    this.need = need;
    if (need) for (const k of Object.keys(this.icons) as PetNeed[]) this.icons[k].visible = k === need;
  }

  /** Call every frame with where the bubble's tail points from (world) and the camera. */
  update(dt: number, t: number, cam: THREE.Camera, x: number, y: number, z: number, show = true): void {
    this.k = damp(this.k, this.need && show ? 1 : 0, 9, dt);
    const on = this.k > 0.02;
    this.group.visible = on;
    if (!on) return;
    this.group.quaternion.copy(cam.quaternion);
    this.group.scale.setScalar(easeOutBack(clamp01(this.k)) * this.size);
    // up and a little to the side of the head, bobbing
    _v.set(0.13, 0.16 + Math.sin(t * 2.2) * 0.012, 0).multiplyScalar(this.size).applyQuaternion(cam.quaternion);
    this.group.position.set(x + _v.x, y + _v.y, z + _v.z);
  }

  dispose(): void {
    this.group.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); });
    this.group.parent?.remove(this.group);
  }
}

// ───────────────────────────── the set ─────────────────────────────

const mesh = (g: Geo, mat: THREE.Material = MAT.soft, cast = true): THREE.Mesh => {
  const m = new THREE.Mesh(g.build(), mat);
  m.castShadow = cast;
  return m;
};

/** The garden: lawn, fence, bunting, bushes, flowers, the pet's little house, clouds around. */
function buildGarden(): THREE.Group {
  const out = new THREE.Group();
  const R = rng(11);

  const lawn = new Geo();
  lawn.cyl(2.0, 2.14, 0.36, { at: [0, -0.18, 0], c: { y: ['#86D074', '#B6EC98'] } }, 44);
  lawn.ring(2.02, 0.1, { at: [0, -0.04, 0], c: '#CDF3AE' }, 44, 8);
  lawn.dome(1, { at: [0, -0.3, 0], rot: [Math.PI, 0, 0], s: [2.06, 1.15, 2.06], c: { y: ['#DDB184', '#B5855E'] } }, 28);
  // lighter patches so the lawn is not one flat colour
  for (const [x, z, r] of [[-0.9, 0.7, 0.5], [1.0, 0.2, 0.42], [0.2, -1.0, 0.55], [-1.2, -0.5, 0.36], [0.5, 1.2, 0.4]] as const) lawn.ball(1, { at: [x, -0.012, z], s: [r, 0.02, r * 0.8], c: '#C4F0A6' }, 14);
  const lm = mesh(lawn, MAT.solid, false);
  lm.receiveShadow = true;
  out.add(lm);

  const deco = new Geo();
  // a picket fence around the back
  const FR = 1.66, arc = (a: number, r = FR): V3 => [Math.sin(a) * r, 0, -Math.cos(a) * r];
  const rail: V3[][] = [[], []];
  for (let i = -6; i <= 6; i++) {
    const a = (i / 6) * 1.22, [x, , z] = arc(a);
    deco.box(0.1, 0.4, 0.035, { at: [x, 0.2, z], rot: [0, -a, 0], c: { y: ['#F1E2C4', '#FFF8EA'] } }, 0.014);
    deco.cone(0.062, 0.09, { at: [x, 0.44, z], rot: [0, -a + Math.PI / 4, 0], s: [1, 1, 0.42], c: '#FFF8EA' }, 4);
    rail[0].push([x * 0.985, 0.14, z * 0.985]); rail[1].push([x * 0.985, 0.3, z * 0.985]);
  }
  for (const r of rail) deco.tube(r, 0.02, { c: '#F1E2C4' }, 30, 6);
  // two posts and a string of little flags
  const posts: V3[] = [arc(-1.08, 1.82), arc(1.08, 1.82)];
  for (const [x, , z] of posts) {
    deco.cyl(0.032, 0.04, 1.2, { at: [x, 0.6, z], c: { y: ['#C9976B', '#E6BE8E'] } }, 8);
    deco.ball(0.06, { at: [x, 1.23, z], c: '#FFE27A' }, 10);
  }
  const rope = (k: number): V3 => {
    const a = lerp(-1.08, 1.08, k), r = 1.82 + Math.sin(k * Math.PI) * 0.16, [x, , z] = arc(a, r);
    return [x, 1.18 - Math.sin(k * Math.PI) * 0.2, z];
  };
  deco.tube(Array.from({ length: 13 }, (_, i) => rope(i / 12)), 0.009, { c: '#FFF6E4' }, 36, 5);
  for (let i = 0; i < 11; i++) {
    const k = (i + 0.5) / 11, [x, y, z] = rope(k);
    deco.extrude([[-0.075, 0], [0.075, 0], [0, -0.17]], 0.01, { at: [x, y - 0.006, z], rot: [0, -lerp(-1.08, 1.08, k), 0], c: PARTY[i % PARTY.length] }, 0.004);
  }
  // bushes behind the fence
  for (const [a, s] of [[-0.78, 1], [-0.3, 0.8], [0.34, 0.9], [0.86, 1.05]] as const) {
    const [x, , z] = arc(a, 1.86);
    for (const [dx, dy, dz, r] of [[0, 0.2, 0, 0.3], [-0.24, 0.14, 0.03, 0.22], [0.25, 0.15, -0.02, 0.23], [0.06, 0.37, -0.02, 0.2]] as const) {
      deco.ball(r * s, { at: [x + dx * s, dy * s, z + dz * s], s: [1, 0.86, 0.9], c: { y: ['#5FBE74', '#9BE08A'] } }, 12);
    }
    for (let i = 0; i < 3; i++) deco.ball(0.035, { at: [x + rand2(R, 0.26), 0.3 * s + rand2(R, 0.12), z + 0.2], c: i % 2 ? '#FF9CC0' : '#FFE27A' }, 6);
  }
  // flowers in the grass, away from where the pet plays
  const spots: [number, number][] = [[-1.45, 0.5], [-1.2, 1.05], [1.35, 0.75], [1.55, -0.1], [-1.6, -0.3], [1.0, 1.3], [-0.6, 1.45], [0.3, 1.6], [1.25, -0.8], [-0.85, -1.15], [0.55, -1.25]];
  spots.forEach(([x, z], i) => {
    const c = PARTY[(i * 2) % PARTY.length], h = 0.07 + R() * 0.05;
    deco.cyl(0.008, 0.008, h, { at: [x, h / 2, z], c: '#6CCB7C' }, 5);
    for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; deco.ball(0.022, { at: [x + Math.cos(a) * 0.026, h + 0.006, z + Math.sin(a) * 0.026], s: [1, 0.5, 1], c }, 6); }
    deco.ball(0.016, { at: [x, h + 0.012, z], c: '#FFF6E4' }, 6);
    deco.ball(1, { at: [x + 0.05, 0.012, z - 0.02], s: [0.05, 0.016, 0.022], rot: [0, R() * 3, 0], c: '#7FD494' }, 6);
  });
  // the pet's little house, turned toward the middle
  const house = new Geo();
  house.box(0.66, 0.5, 0.58, { at: [0, 0.25, 0], c: { y: ['#FFE9C8', '#FFF8EA'] } }, 0.05);
  for (const s of [-1, 1]) house.box(0.52, 0.07, 0.74, { at: [s * 0.2, 0.62, 0], rot: [0, 0, -s * 0.72], c: { y: ['#F58FA8', '#FFB3C6'] } }, 0.03);
  house.extrude([[-0.33, 0.48], [0.33, 0.48], [0, 0.78]], 0.56, { at: [0, 0, 0], c: '#FFF2DC' }, 0.012);
  house.cyl(0.035, 0.035, 0.76, { at: [0, 0.8, 0], rot: [Math.PI / 2, 0, 0], c: '#FFD0DC' }, 8);
  // a round door and a heart over it
  house.cyl(0.17, 0.17, 0.02, { at: [0, 0.2, 0.292], rot: [Math.PI / 2, 0, 0], c: '#8E6FB8' }, 20);
  house.box(0.34, 0.2, 0.02, { at: [0, 0.1, 0.292], c: '#8E6FB8' }, 0.004);
  house.ring(0.175, 0.022, { at: [0, 0.2, 0.298], rot: [-Math.PI / 2, 0, 0], c: '#FFFFFF' }, 20, 6, Math.PI);
  house.heart(0.11, 0.03, { at: [0, 0.55, 0.292], c: '#FF8FB4' });
  const hm = mesh(house);
  hm.position.set(-0.66, 0, -1.2); hm.rotation.y = 0.44; hm.scale.setScalar(0.78);
  out.add(mesh(deco), hm);

  // clouds around and under the garden
  const cl = new Geo();
  const puffs: [number, number, number, number][] = [[-2.5, -0.5, 0.2, 0.8], [-2.1, -0.66, 1.3, 0.6], [2.5, -0.55, 0.1, 0.85], [2.0, -0.7, 1.4, 0.6], [0.2, -0.85, 2.1, 0.75], [-1.2, -0.8, 2.0, 0.55], [1.3, -0.82, 2.05, 0.5], [-2.9, -0.4, -1.2, 0.7], [2.95, -0.42, -1.3, 0.72], [0, -0.6, -2.7, 1.0], [-1.6, -0.5, -2.5, 0.7], [1.7, -0.52, -2.45, 0.74]];
  for (const [x, y, z, r] of puffs) cl.ball(r, { at: [x, y, z], s: [1.25, 0.8, 1], c: { y: ['#EAF3FF', '#FFFFFF'] } }, 16);
  // and far ones in the sky behind it
  const far: [number, number, number, number][] = [[-2.6, 1.5, -6.5, 0.9], [-1.5, 1.72, -6.8, 0.62], [-3.5, 1.42, -6.4, 0.6], [2.3, 2.2, -7, 0.8], [3.3, 2.05, -6.8, 0.58], [1.3, 2.32, -7.2, 0.55], [0.2, 1.05, -7.5, 0.7], [-0.7, 0.95, -7.4, 0.5], [4.6, 1.0, -6, 0.8], [-4.8, 0.8, -6, 0.85]];
  const sky = new Geo();
  for (const [x, y, z, r] of far) sky.ball(r, { at: [x, y, z], s: [1.5, 0.62, 0.8], c: { y: ['#DCEEFC', '#FFFFFF'] } }, 14);
  out.add(mesh(cl, MAT.plush, false), mesh(sky, MAT.lit, false));
  return out;
}
const rand2 = (R: () => number, a: number): number => (R() - 0.5) * 2 * a;

function buildCushion(): THREE.Mesh {
  const g = new Geo();
  g.ball(1, { at: [0, 0.062, 0], s: [0.43, 0.075, 0.43], c: { y: ['#A98BEA', '#D7C5FB'] } }, 28);
  g.ring(0.402, 0.032, { at: [0, 0.062, 0], c: '#FFF6E4' }, 36, 8);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3; g.star(0.042, 0.012, { at: [Math.cos(a) * 0.27, 0.128 - 0.018, Math.sin(a) * 0.27], rot: [-Math.PI / 2, 0, a], c: '#FFF1B8' }); }
  const m = mesh(g, MAT.plush);
  m.receiveShadow = true;
  return m;
}

function buildBowl(): THREE.Mesh {
  const g = new Geo();
  g.turned([[0, 0], [0.118, 0], [0.138, 0.022], [0.15, 0.078], [0.143, 0.09], [0.132, 0.086], [0.118, 0.045], [0, 0.04]], { c: { y: ['#F57FA8', '#FFB3C8'] } }, 24, 3);
  g.ring(0.146, 0.012, { at: [0, 0.086, 0], c: '#FFFFFF' }, 24, 6);
  g.heart(0.07, 0.012, { at: [0, 0.046, 0.147], rot: [-0.16, 0, 0], c: '#FFFFFF' });
  return mesh(g);
}

/** A beach ball in six slices. */
function buildBall(): THREE.Mesh {
  const g = new Geo();
  const cols = ['#FF9E8A', '#FFFFFF', '#FFE27A', '#FFFFFF', '#A8DDF5', '#FFFFFF'].map(c => new THREE.Color(c).convertSRGBToLinear());
  g.ball(0.09, { c: { fn: p => cols[Math.floor(((Math.atan2(p.z, p.x) + Math.PI) / TAU) * 6) % 6] } }, 24);
  g.ball(0.022, { at: [0, 0.086, 0], s: [1, 0.4, 1], c: '#FF9CC0' }, 8);
  g.ball(0.022, { at: [0, -0.086, 0], s: [1, 0.4, 1], c: '#FF9CC0' }, 8);
  return mesh(g);
}

function buildTub(): THREE.Group {
  const out = new THREE.Group();
  const g = new Geo();
  g.turned([[0, 0], [0.31, 0], [0.37, 0.05], [0.395, 0.25], [0.385, 0.268], [0.365, 0.262], [0.34, 0.07], [0, 0.05]], { c: { y: ['#5CC2DC', '#A9E8F3'] } }, 30, 3);
  g.ring(0.39, 0.022, { at: [0, 0.262, 0], c: '#FFFFFF' }, 30, 8);
  g.ring(0.385, 0.016, { at: [0, 0.1, 0], c: '#FFFFFF' }, 30, 6);
  for (const s of [-1, 1]) g.hoop(0.07, 0.016, { at: [s * 0.41, 0.19, 0], rot: [0, Math.PI / 2, 0], c: '#FFFFFF' }, 12, 6, Math.PI);
  g.star(0.06, 0.012, { at: [0, 0.17, 0.386], rot: [-0.1, 0, 0], c: '#FFE27A' });
  out.add(mesh(g));
  const w = new Geo();
  w.disc(0.352, { at: [0, 0.215, 0], c: '#CFF1FD', glow: 0.25 }, 30);
  // foam around the edge of the water
  const R = rng(5);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + R() * 0.2, r = 0.25 + R() * 0.08; w.ball(0.04 + R() * 0.035, { at: [Math.cos(a) * r, 0.222, Math.sin(a) * r], s: [1, 0.7, 1], c: '#FFFFFF', glow: 0.2 }, 8); }
  out.add(mesh(w, MAT.lit, false));
  return out;
}

function buildRainCloud(): THREE.Mesh {
  const g = new Geo();
  for (const [x, y, z, r] of [[0, 0, 0, 0.17], [-0.17, -0.03, 0.02, 0.13], [0.18, -0.03, -0.01, 0.135], [0.06, 0.07, -0.04, 0.12], [-0.07, 0.06, 0.05, 0.11]] as const) g.ball(r, { at: [x, y, z], s: [1.1, 0.82, 1], c: { y: ['#DCEBFF', '#FFFFFF'] } }, 14);
  return mesh(g, MAT.plush, false);
}

/** Where soap foam sits on a pet (in pet space: feet at the origin, about half a unit tall). */
const FOAM: [number, number, number, number][] = [
  [0, 0.47, 0.02, 0.07], [-0.1, 0.43, 0.06, 0.055], [0.11, 0.44, 0.0, 0.058], [0.0, 0.42, -0.1, 0.06], [-0.15, 0.33, 0.02, 0.045],
  [0.15, 0.31, 0.05, 0.045], [-0.1, 0.2, 0.09, 0.05], [0.1, 0.19, 0.08, 0.048], [0.02, 0.5, -0.03, 0.045], [-0.04, 0.26, -0.13, 0.05],
];

interface Hop { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; t: number; dur: number; h: number; then?: () => void }
interface Flight { from: THREE.Vector3; to: THREE.Vector3; t: number; dur: number; h: number; bounces: number }
type Act = 'rest' | 'eat' | 'bath' | 'play' | 'show' | 'hatch';

// ───────────────────────────── the pet's corner ─────────────────────────────

export class PetScene {
  readonly group = new THREE.Group();
  private built = false;
  private look: PetLook | null = null;
  /** The pet (or the egg) stands in here; the scene moves it. */
  private holder = new THREE.Group();
  private critter: Critter | null = null;
  private critterKey = '';
  private egg: EggModel | null = null;
  private eggId = '';
  /** The egg that already opened here (the pet stays even while the look still says 'egg'). */
  private hatchId = '';
  private bubble = new AskBubble(0.95);
  private cushion!: THREE.Mesh; private bowl!: THREE.Mesh; private ball!: THREE.Mesh; private tub!: THREE.Group; private cloud!: THREE.Mesh;
  private foam: THREE.Mesh[] = [];
  private food: THREE.Object3D | null = null; private foodT = 0; private foodK = 1; private foodTo = 1; private foodCol = KIBBLE[0];
  private act: Act = 'rest'; private actT = 0;
  private timers: { t: number; fn: () => void }[] = [];
  private px = HOME[0]; private py = HOME[1]; private pz = HOME[2]; private yaw = 0; private yawTo = 0;
  private hop: Hop | null = null;
  private lean = 0; private peck = false; private wig = 0;
  private tubOn = false; private tubK = 0;
  private cloudOn = false; private cloudK = 0; private rainT = 0;
  private foamTo = 0; private foamK = 0;
  private ballPos = new THREE.Vector3(BALL[0], BALL[1], BALL[2]); private ballFly: Flight | null = null; private ballSpin = 0; private watchBall = false;
  private wob = 0; private wobPhase = 0; private wobNext = 2;
  private idleT = 3;
  private shell = 0;
  private lookAt = new THREE.Vector3();

  constructor(private particles: Particles) {
    this.group.position.copy(PET_AT);
    this.group.visible = false;
  }

  private build(): void {
    if (this.built) return;
    this.built = true;
    this.cushion = buildCushion();
    this.cushion.position.set(HOME[0], 0, HOME[2]);
    this.bowl = buildBowl();
    this.bowl.position.set(BOWL[0], 0, BOWL[2]);
    this.ball = buildBall();
    this.tub = buildTub();
    this.tub.position.set(HOME[0], 0, HOME[2]);
    this.tub.scale.setScalar(0.001); this.tub.visible = false;
    this.cloud = buildRainCloud();
    this.cloud.position.set(HOME[0], 1.0, HOME[2]);
    this.cloud.visible = false;
    const fg = new Geo();
    fg.ball(1, { c: '#FFFFFF' }, 10);
    const foamGeo = fg.build();
    for (const [x, y, z, r] of FOAM) {
      const m = new THREE.Mesh(foamGeo, MAT.plush);
      m.position.set(x, y, z); m.userData.r = r; m.visible = false;
      this.foam.push(m);
      this.holder.add(m);
    }
    this.group.add(buildGarden(), this.cushion, this.bowl, this.ball, this.tub, this.cloud, this.holder, this.bubble.group);
    this.sync();
  }

  /** What stands on the cushion: the player's pet or egg, or an egg being looked at. */
  setPet(look: PetLook | null): void {
    this.look = look;
    if (this.built) this.sync();
  }

  private dropCritter(): void { this.critter?.dispose(); this.critter = null; this.critterKey = ''; }
  private dropEgg(): void { this.egg?.dispose(); this.egg = null; this.eggId = ''; }

  private showCritter(look: PetLook): void {
    const scale = petScale(look.grow);
    const key = `${look.species}:${look.variant}:${scale.toFixed(3)}`;
    if (!this.critter || key !== this.critterKey) {
      this.dropCritter();
      this.critter = new Critter(petLook(look.species, look.variant, look.grow), { seed: 0.31, scale, bare: true });
      this.critterKey = key;
      this.holder.add(this.critter.root);
    }
    wearParts(this.critter, look.outfit);
  }

  private sync(): void {
    const look = this.look;
    if (!look) { this.dropCritter(); this.dropEgg(); this.bubble.set(null); this.act = 'rest'; return; }
    const id = `${look.species}:${look.variant}`;
    if (look.stage === 'egg') {
      if (this.hatchId === id && this.critter) return; // it opened here already: the pet stays
      this.hatchId = '';
      this.dropCritter();
      if (!this.egg || this.eggId !== id) {
        this.dropEgg();
        this.egg = buildEgg(look.species, look.grow);
        this.eggId = id;
        this.holder.add(this.egg.root);
        this.act = 'rest'; this.wob = 0.5; this.wobNext = 1.2;
      } else if (this.act !== 'hatch') this.egg.setGrow(look.grow);
      this.settle();
      this.bubble.set(null);
      return;
    }
    // a pet: if its own egg is still here, it hatches in front of us
    if (this.egg && this.eggId === id) { if (this.act !== 'hatch') this.startHatch(); return; }
    this.dropEgg();
    this.hatchId = '';
    const fresh = !this.critter;
    this.showCritter(look);
    if (fresh) this.settle();
    this.bubble.set(look.asks ?? null);
  }

  /** Everything back to how the corner is at rest (no bath, no meal, the ball in its place). */
  private settle(): void {
    this.timers.length = 0;
    this.hop = null; this.act = 'rest'; this.actT = 0;
    this.px = HOME[0]; this.pz = HOME[2]; this.py = this.egg ? CUSHION_Y - 0.03 : CUSHION_Y; this.yaw = this.yawTo = 0;
    this.tubOn = false; this.cloudOn = false; this.rainT = 0; this.foamTo = 0; this.peck = false; this.lean = 0;
    this.ballFly = null; this.ballPos.set(BALL[0], BALL[1], BALL[2]); this.watchBall = false;
    this.clearFood();
    this.critter?.stop(); this.critter?.lookAt(null);
    this.idleT = 2.5;
  }

  /** 'pet' mode begins. */
  enter(): void {
    this.build();
    this.sync();
    this.settle();
    this.tubK = 0; this.cloudK = 0; this.foamK = 0;
  }

  get active(): boolean { return this.built && this.group.visible; }

  private after(t: number, fn: () => void): void { this.timers.push({ t, fn }); }

  private begin(act: Act): void {
    this.timers.length = 0;
    if (this.act === 'hatch' && act !== 'hatch') this.endHatch();
    if (act !== 'bath') { this.tubOn = false; this.cloudOn = false; this.rainT = 0; this.foamTo = 0; }
    if (act !== 'eat') { this.peck = false; this.foodTo = 0; }
    if (act !== 'play' && this.act === 'play') { this.watchBall = false; this.critter?.lookAt(null); if (!this.ballFly) this.fly(BALL, 0.4, 0.25, 0); }
    this.act = act; this.actT = 0;
    const cr = this.critter;
    if (cr && (cr.emoting === 'sit' || cr.emoting === 'dance' || cr.emoting === 'sleep')) cr.stop();
  }

  private wx(x: number): number { return PET_AT.x + x; }
  private wy(y: number): number { return PET_AT.y + y; }
  private wz(z: number): number { return PET_AT.z + z; }
  /** How tall the pet stands (its head top), for effects over it. */
  private get tall(): number { return this.critter ? 0.5 * this.critter.scale : EGG_H; }

  private hopTo(x: number, z: number, y: number, dur: number, h: number, then?: () => void): void {
    this.hop = { x0: this.px, y0: this.py, z0: this.pz, x1: x, y1: y, z1: z, t: 0, dur, h, then };
    if (Math.hypot(x - this.px, z - this.pz) > 0.08) this.yawTo = Math.atan2(x - this.px, z - this.pz);
  }

  /** A few quick hops to a place. */
  private runTo(x: number, z: number, y: number, then?: () => void): void {
    const d = Math.hypot(x - this.px, z - this.pz), n = d > 0.9 ? 3 : d > 0.35 ? 2 : 1;
    let i = 0;
    const x0 = this.px, z0 = this.pz, y0 = this.py;
    const step = (): void => {
      i++;
      const k = i / n;
      this.hopTo(lerp(x0, x, k), lerp(z0, z, k), i === n ? y : Math.min(y0, y) * (1 - k), 0.24, 0.13, i === n ? then : step);
    };
    step();
  }

  private goHome(then?: () => void): void {
    if (Math.hypot(this.px - HOME[0], this.pz - HOME[2]) < 0.06) { this.yawTo = 0; then?.(); return; }
    this.runTo(HOME[0], HOME[2], this.tubOn ? TUB_Y : CUSHION_Y, () => { this.yawTo = 0; then?.(); });
  }

  private fly(to: V3, dur: number, h: number, bounces: number): void {
    this.ballFly = { from: this.ballPos.clone(), to: new THREE.Vector3(to[0], to[1], to[2]), t: 0, dur, h, bounces };
  }

  // ── food ──

  private clearFood(): void {
    if (!this.food) return;
    this.food.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); });
    this.group.remove(this.food);
    this.food = null;
  }

  /** Put a meal over the bowl: the item's own model, or kibble. It drops in. */
  private serve(item: ItemId | null): void {
    this.clearFood();
    const holder = new THREE.Group();
    if (item && itemModel(item)) {
      const params: Record<string, string> = {};
      const cols = itemColors(item);
      cols.forEach((c, i) => { params['c' + i] = c; });
      const obj = modelObject(buildModel(itemModel(item)!, params, rng(7)), false);
      _box.setFromObject(obj); _box.getSize(_size); _box.getCenter(_mid);
      obj.position.set(-_mid.x, -_box.min.y, -_mid.z);
      const pivot = new THREE.Group();
      pivot.add(obj);
      pivot.scale.setScalar(0.2 / Math.max(0.05, _size.x, _size.y, _size.z));
      holder.add(pivot);
      this.foodCol = cols[0] ?? KIBBLE[1];
    } else {
      const g = new Geo();
      const R = rng(3);
      for (let i = 0; i < 9; i++) { const a = R() * TAU, r = R() * 0.07; g.ball(0.03 + R() * 0.012, { at: [Math.cos(a) * r, 0.02 + (0.07 - r) * 0.5 + R() * 0.02, Math.sin(a) * r], s: [1, 0.8, 1], c: KIBBLE[i % 2] }, 7); }
      holder.add(mesh(g));
      this.foodCol = KIBBLE[1];
    }
    this.food = holder;
    this.foodT = 0; this.foodK = 1; this.foodTo = 1;
    holder.position.set(BOWL[0], 0.9, BOWL[2]);
    this.group.add(holder);
  }

  // ── the egg opens ──

  private startHatch(): void {
    if (!this.egg || !this.look) return;
    this.begin('hatch');
    this.shell = 0;
  }

  /** The shell is gone and the pet stands there (also when something cuts the hatching short). */
  private endHatch(): void {
    const look = this.look;
    if (!look) return;
    this.hatchId = `${look.species}:${look.variant}`;
    this.dropEgg();
    this.showCritter(look.stage === 'pet' ? look : { ...look, stage: 'pet', grow: 0, outfit: {} });
    this.critter!.root.scale.setScalar(this.critter!.def.scale * this.critter!.scale);
    this.py = CUSHION_Y; this.wob = 0;
    this.holder.rotation.z = 0;
    this.bubble.set(look.stage === 'pet' ? look.asks ?? null : null);
  }

  // ── cues ──

  cue(c: PetCue): void {
    if (!this.built) return;
    const cr = this.critter, P = this.particles;
    const head = (): [number, number, number] => [this.wx(this.px), this.wy(this.py + this.tall * 0.86), this.wz(this.pz)];
    switch (c.op) {
      case 'idle': {
        if (this.act === 'hatch') return;
        const wasBath = this.act === 'bath';
        this.begin('rest');
        if (cr) { cr.lookAt(null); if (wasBath) this.hopTo(HOME[0], HOME[2], CUSHION_Y, 0.36, 0.26, () => { this.yawTo = 0; }); else this.goHome(); }
        return;
      }
      case 'wobble': {
        if (!this.egg || this.act === 'hatch') return;
        this.wob = Math.min(1.3, this.wob + 0.75);
        P.sparkle(this.wx(this.px), this.wy(this.py + EGG_H * 0.7), this.wz(this.pz), 4);
        return;
      }
      case 'hatch': {
        if (this.egg && this.act !== 'hatch') this.startHatch();
        return;
      }
    }
    if (!cr || this.act === 'hatch') return;
    switch (c.op) {
      case 'eat': {
        this.begin('eat');
        this.serve(c.item ?? null);
        const start = (): void => {
          this.yawTo = Math.atan2(BOWL[0] - EAT[0], BOWL[2] - EAT[2]);
          this.peck = true;
          for (let i = 0; i < 3; i++) this.after(0.42 + i * 0.42, () => {
            this.foodTo = [0.68, 0.36, 0][i];
            cr.boing(0.06);
            P.crumbs(this.wx(BOWL[0]), this.wy(0.12), this.wz(BOWL[2]), 4, this.foodCol);
          });
          this.after(1.72, () => {
            this.peck = false; this.yawTo = 0; cr.happy = 1;
            if (c.love) { P.hearts(...head(), 6, 0.22); cr.play('cheer'); } else cr.play('nod');
          });
          this.after(c.love ? 3.1 : 2.5, () => { if (this.act === 'eat') { this.act = 'rest'; this.goHome(); } });
        };
        if (Math.hypot(this.px - EAT[0], this.pz - EAT[2]) > 0.08) this.runTo(EAT[0], EAT[2], 0, start); else start();
        return;
      }
      case 'bath': {
        if (this.act === 'bath' && this.tubOn) return;
        this.begin('bath');
        this.tubOn = true;
        const dip = (): void => this.hopTo(HOME[0], HOME[2], TUB_Y, 0.44, 0.36, () => {
          this.yawTo = 0; cr.happy = 1;
          P.spray(this.wx(HOME[0]), this.wy(0.24), this.wz(HOME[2]), 12, 0.7, this.wy(0.2));
          P.bubbles(this.wx(HOME[0]), this.wy(0.3), this.wz(HOME[2]), 5, 0.3);
        });
        if (Math.hypot(this.px - HOME[0], this.pz - HOME[2]) > 0.06) this.runTo(HOME[0], HOME[2], CUSHION_Y, () => this.after(0.05, dip));
        else this.after(0.26, dip);
        return;
      }
      case 'scrub': {
        if (this.act !== 'bath') return;
        this.foamTo = clamp01(c.foam);
        this.wig = 0.4; cr.boing(0.07); cr.happy = 1;
        P.bubbles(...head(), 3, 0.2);
        return;
      }
      case 'rinse': {
        if (this.act !== 'bath') { P.sparkle(...head(), 8); return; }
        this.timers.length = 0;
        this.cloudOn = true; this.rainT = 1.25;
        this.after(0.3, () => { this.foamTo = 0; });
        this.after(1.45, () => {
          this.cloudOn = false;
          cr.play('spin');
          P.spray(this.wx(this.px), this.wy(this.py + this.tall * 0.6), this.wz(this.pz), 14, 0.9, this.wy(0.2));
        });
        this.after(2.1, () => { P.sparkle(...head(), 12, '#FFFFFF'); cr.happy = 1; });
        this.after(2.7, () => {
          if (this.act !== 'bath') return;
          this.tubOn = false; this.act = 'rest';
          this.hopTo(HOME[0], HOME[2], CUSHION_Y, 0.4, 0.3, () => { this.yawTo = 0; cr.play('cheer'); });
        });
        return;
      }
      case 'throw': {
        this.begin('play');
        const side = Math.random() < 0.5 ? -1 : 1;
        const tx = side * rand(0.34, 0.5), tz = rand(-0.8, -0.62);
        this.fly([tx, 0.09, tz], 0.62, 0.8, 2);
        this.watchBall = true;
        this.after(0.34, () => this.runTo(tx - side * 0.17, tz + 0.12, 0, () => {
          cr.boing(0.1);
          this.fly(BALL, 0.62, 0.55, 1);
          this.after(0.12, () => this.goHome(() => {
            this.watchBall = false; cr.lookAt(null); cr.happy = 1;
            cr.play('cheer');
            P.hearts(...head(), 2);
            if (this.act === 'play') this.act = 'rest';
          }));
        }));
        return;
      }
      case 'pat': {
        cr.boing(0.16); cr.happy = 1; this.wig = Math.max(this.wig, 0.25);
        P.hearts(...head(), 2);
        if (!cr.emoting || cr.emoting === 'sit') cr.play('nod');
        return;
      }
      case 'trick': {
        this.begin('show');
        const done = (): void => { if (this.act === 'show') this.act = 'rest'; };
        const go = (): void => {
          if (c.name === 'dance') { cr.play('dance'); this.after(3.2, done); }
          else { cr.play('spin'); this.after(0.95, () => cr.play('spin')); this.after(1.9, done); }
          P.sparkle(...head(), 8);
        };
        this.goHome(go);
        return;
      }
      case 'cheer': {
        cr.play('cheer'); cr.happy = 1;
        P.burst('stars', this.wx(this.px), this.wy(this.py), this.wz(this.pz), this.wy(0));
        return;
      }
    }
  }

  /** Whether a ray (the finger) touches the pet or the egg. */
  hit(ray: THREE.Ray): boolean {
    if (!this.built || (!this.critter && !this.egg)) return false;
    _v.set(this.wx(this.px), this.wy(this.py + this.tall * 0.52), this.wz(this.pz));
    return ray.distanceSqToPoint(_v) < 0.4 * 0.4;
  }

  /** A touch lands: a tiny answer right away (the pet screen decides what it means). */
  nudge(): void {
    if (this.critter) this.critter.boing(0.05);
    else if (this.egg && this.act !== 'hatch') this.wob = Math.max(this.wob, 0.35);
  }

  /**
   * Where the camera looks, and how much of the corner it must show. `low`: a screen held sideways
   * that is not tall (a phone): the controls stand at its sides and the whole height is the pet's.
   * A tablet sideways has its controls above and below: it looks a little lower, so the bowl and
   * the ball stay clear of the buttons.
   */
  view(portrait: boolean, low = false): { x: number; y: number; z: number; yaw: number; pitch: number; across: number; tall: number } {
    return {
      x: PET_AT.x, y: PET_AT.y + (portrait || low ? 0.37 : 0.3), z: PET_AT.z + 0.12, yaw: 0,
      pitch: portrait ? 0.25 : 0.2, across: portrait ? 1.04 : 1.12, tall: portrait ? 1.2 : 1.04,
    };
  }

  update(dt: number, t: number, cam: THREE.Camera): void {
    if (!this.built) return;
    const cr = this.critter, P = this.particles;
    this.actT += dt;
    for (let i = this.timers.length - 1; i >= 0; i--) {
      const tm = this.timers[i];
      tm.t -= dt;
      if (tm.t <= 0) { this.timers.splice(i, 1); tm.fn(); }
    }

    // the bath comes and goes; the cushion makes room for it
    this.tubK = damp(this.tubK, this.tubOn ? 1 : 0, this.tubOn ? 9 : 7, dt);
    const tk = clamp01(this.tubK);
    this.tub.visible = tk > 0.01;
    this.tub.scale.setScalar(Math.max(0.001, this.tubOn ? easeOutBack(tk) : tk));
    this.cushion.scale.setScalar(Math.max(0.001, 1 - tk));
    this.cushion.visible = tk < 0.99;
    this.cloudK = damp(this.cloudK, this.cloudOn ? 1 : 0, 8, dt);
    this.cloud.visible = this.cloudK > 0.02;
    this.cloud.scale.setScalar(Math.max(0.001, this.cloudK));
    this.cloud.position.y = 1.0 + Math.sin(t * 2.4) * 0.02;
    if (this.rainT > 0) {
      this.rainT -= dt;
      if (this.cloudK > 0.6) P.rain(this.wx(HOME[0]), this.wy(0.9), this.wz(HOME[2]), 2, this.wy(0.22), 0.2);
    }
    // foam
    this.foamK = damp(this.foamK, this.foamTo, this.foamTo > this.foamK ? 10 : 2.6, dt);
    const shown = this.foamK * this.foam.length;
    const sc = cr ? cr.scale : 1;
    for (let i = 0; i < this.foam.length; i++) {
      const m = this.foam[i], k = clamp01(shown - i);
      m.visible = !!cr && k > 0.02;
      if (m.visible) m.scale.setScalar((m.userData.r as number) * easeOutBack(k) * (1 + Math.sin(t * 3 + i) * 0.04) * sc);
    }

    // moving about in hops
    const hop = this.hop;
    if (hop) {
      hop.t += dt;
      const k = clamp01(hop.t / hop.dur);
      this.px = lerp(hop.x0, hop.x1, k); this.pz = lerp(hop.z0, hop.z1, k);
      this.py = lerp(hop.y0, hop.y1, k) + hop.h * 4 * k * (1 - k);
      if (k >= 1) {
        this.hop = null;
        cr?.boing(0.13);
        if (hop.y1 < 0.02) P.puff(this.wx(this.px), this.wy(0), this.wz(this.pz), '#D9F5C4');
        hop.then?.();
      }
    } else if (cr) {
      // settle on what is under it: the cushion, the tub, the grass
      const home = Math.hypot(this.px - HOME[0], this.pz - HOME[2]) < 0.2;
      this.py = damp(this.py, home ? (this.tubOn && this.act === 'bath' ? TUB_Y : CUSHION_Y * (1 - tk) + TUB_Y * tk) : 0, 12, dt);
    }

    // the ball
    const fl = this.ballFly;
    if (fl) {
      fl.t += dt;
      const k = clamp01(fl.t / fl.dur);
      this.ballPos.lerpVectors(fl.from, fl.to, k);
      this.ballPos.y += fl.h * 4 * k * (1 - k);
      this.ballSpin += dt * 9;
      if (k >= 1) {
        if (fl.bounces > 0) { const to = fl.to.clone(); this.ballFly = { from: this.ballPos.clone(), to, t: 0, dur: fl.dur * 0.42, h: fl.h * 0.3, bounces: fl.bounces - 1 }; }
        else this.ballFly = null;
      }
    }
    this.ball.position.copy(this.ballPos);
    this.ball.rotation.set(this.ballSpin * 0.7, 0, this.ballSpin);

    // the meal: it drops into the bowl, then goes bite by bite
    if (this.food) {
      this.foodT += dt;
      const k = clamp01(this.foodT / 0.3);
      this.food.position.y = lerp(0.9, 0.05, k * k) + (k >= 1 ? Math.max(0, 0.05 * (1 - (this.foodT - 0.3) * 6)) : 0);
      this.foodK = damp(this.foodK, this.foodTo, 12, dt);
      this.food.scale.setScalar(Math.max(0.001, this.foodK));
      this.food.rotation.y += dt * 0.5;
      if (this.foodTo === 0 && this.foodK < 0.03) this.clearFood();
    }

    // the egg: it rocks, and when its time comes it opens
    const egg = this.egg;
    if (egg) {
      if (this.act === 'hatch') {
        const a = this.actT;
        if (a < 1.15) {
          const amp = 0.1 + 0.3 * (a / 1.15);
          this.wobPhase += dt * (13 + a * 9);
          egg.root.rotation.z = Math.sin(this.wobPhase) * amp;
          egg.root.position.y = Math.abs(Math.sin(this.wobPhase * 0.5)) * 0.03 * (a / 1.15);
          if (Math.random() < dt * 9) P.sparkle(this.wx(this.px), this.wy(this.py + EGG_H * 0.6), this.wz(this.pz), 1);
        } else {
          if (!this.shell) {
            // it opens: the pet inside is there at once, small, and pops up to its size
            this.shell = 0.0001;
            egg.root.rotation.z = 0; egg.root.position.y = 0;
            egg.open(true);
            const look = this.look!;
            this.showCritter(look.stage === 'pet' ? look : { ...look, stage: 'pet', grow: 0, outfit: {} });
            this.critter!.play('cheer'); this.critter!.happy = 1;
            P.burst('stars', this.wx(this.px), this.wy(this.py), this.wz(this.pz), this.wy(0));
            P.burst('confetti', this.wx(this.px), this.wy(this.py - 0.3), this.wz(this.pz), this.wy(0));
          }
          this.shell += dt;
          const u = this.shell;
          // the top flies up and away, the bottom sinks
          egg.top.position.set(u * 0.5, EGG_H * 0.6 + u * 1.9 - u * u * 1.6, -u * 0.5);
          egg.top.rotation.set(u * 2.2, 0, -u * 3.1);
          egg.top.scale.setScalar(Math.max(0.001, 1 - clamp01((u - 0.45) / 0.5)));
          egg.bottom.scale.setScalar(Math.max(0.001, 1 - clamp01((u - 0.2) / 0.45)));
          const c2 = this.critter!;
          c2.root.scale.setScalar(c2.def.scale * c2.scale * (0.25 + 0.75 * easeOutBack(clamp01(u / 0.5))));
          if (u > 1.25) { this.endHatch(); this.act = 'rest'; this.idleT = 3; }
        }
      } else {
        this.wobNext -= dt;
        const ready = (this.look?.grow ?? 0) >= 1;
        if (this.wobNext <= 0) {
          this.wobNext = ready ? 1.5 : 4.2;
          this.wob = Math.max(this.wob, ready ? 0.55 : 0.28);
          if (ready) P.sparkle(this.wx(this.px), this.wy(this.py + EGG_H * 0.75), this.wz(this.pz), 2);
        }
        this.wob = damp(this.wob, 0, 2.2, dt);
        this.wobPhase += dt * 11;
        egg.root.rotation.z = Math.sin(this.wobPhase) * 0.2 * this.wob;
      }
    }

    // the pet itself
    if (cr) {
      this.wig = damp(this.wig, 0, 5, dt);
      this.yaw = dampAngle(this.yaw, this.yawTo, 10, dt);
      this.lean = damp(this.lean, this.peck ? 0.24 + Math.sin(this.actT * 10.5) * 0.13 : 0, 12, dt);
      cr.root.rotation.x = this.lean;
      if (this.watchBall) { this.lookAt.set(this.wx(this.ballPos.x), this.wy(this.ballPos.y), this.wz(this.ballPos.z)); cr.lookAt(this.lookAt); }
      else if (this.peck) { this.lookAt.set(this.wx(BOWL[0] - 0.1), this.wy(0.26), this.wz(BOWL[2] + 0.3)); cr.lookAt(this.lookAt); }
      // at rest: little things to do, or sitting quietly when it needs something
      if (this.act === 'rest' && !this.hop && !this.timers.length) {
        const asks = this.look?.stage === 'pet' ? this.look.asks : null;
        if (asks) { if (!cr.emoting) cr.play('sit', { hold: true }); }
        else {
          if (cr.emoting === 'sit') cr.stop();
          this.idleT -= dt;
          if (this.idleT <= 0) {
            this.idleT = rand(3.5, 6.5);
            const r = Math.random();
            if (r < 0.4) { cr.play('hop'); cr.boing(0.08); }
            else if (r < 0.65) cr.play('wave');
            else cr.happy = 0.9;
          }
        }
      }
      cr.happy = damp(cr.happy, 0, 0.5, dt);
      cr.update(dt, t);
    }
    this.holder.position.set(this.px, this.py, this.pz);
    this.holder.rotation.y = this.yaw + Math.sin(t * 30) * 0.12 * this.wig;
    this.bubble.update(dt, t, cam, this.px, this.py + this.tall, this.pz, this.act === 'rest' && !!cr);
  }

  dispose(): void {
    this.dropCritter(); this.dropEgg(); this.clearFood();
    this.bubble.dispose();
    this.group.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); });
    this.group.parent?.remove(this.group);
  }
}

// ───────────────────────────── a pet on an island ─────────────────────────────

/** A hatched pet that trots after its owner. The world adds `actor.critter.root` and `bubble.group` to the scene. */
export class PetFollower {
  actor: Actor;
  readonly bubble = new AskBubble(1.9);
  private key = '';
  private outfitKey = '';
  private chasing = false;
  private still = 0;
  private stuck = 0;
  private playT = rand(5, 9);

  constructor(private look: PetLook, private seed: number) {
    this.actor = this.make(look);
    this.bubble.set(look.asks ?? null);
  }

  private make(look: PetLook): Actor {
    this.key = `${look.species}:${look.variant}:${petScale(look.grow).toFixed(3)}`;
    this.outfitKey = JSON.stringify(look.outfit);
    return new Actor(petLook(look.species, look.variant, look.grow), look.outfit, this.seed, true, petScale(look.grow));
  }

  /** A new look for the same pet. Returns the critter root that left the scene when the pet had to be rebuilt (the caller adds the new one). */
  setLook(look: PetLook): THREE.Object3D | null {
    this.look = look;
    this.bubble.set(look.asks ?? null);
    const key = `${look.species}:${look.variant}:${petScale(look.grow).toFixed(3)}`;
    if (key === this.key) {
      const ok = JSON.stringify(look.outfit);
      if (ok !== this.outfitKey) { this.outfitKey = ok; wearParts(this.actor.critter, look.outfit); }
      return null;
    }
    const old = this.actor;
    const next = this.make(look);
    next.x = old.x; next.y = old.y; next.z = old.z; next.yaw = old.yaw;
    next.critter.root.position.copy(old.critter.root.position);
    next.critter.root.rotation.y = old.yaw;
    next.critter.root.visible = old.critter.root.visible;
    const gone = old.critter.root;
    old.critter.dispose();
    this.actor = next;
    return gone;
  }

  /** Put it a step behind its owner (arriving somewhere, or left too far behind). */
  place(owner: Actor, isl: Island): void {
    const a = owner.yaw + Math.PI + 0.5;
    const spot = isl.nav.nearestOpen(owner.x + Math.sin(a) * 0.9, owner.z + Math.cos(a) * 0.9, 3) ?? [owner.x, owner.z];
    this.actor.place(spot[0], spot[1], owner.yaw, isl);
    this.chasing = false; this.stuck = 0;
  }

  update(dt: number, t: number, isl: Island, owner: Actor, cam: THREE.Camera, show: boolean): void {
    const a = this.actor;
    a.critter.root.visible = show;
    if (!show) { this.bubble.update(dt, t, cam, a.x, a.y, a.z, false); return; }
    const d = Math.hypot(owner.x - a.x, owner.z - a.z);
    if (d > 11 || this.stuck > 2.5) this.place(owner, isl);
    // it wants to be a step behind its owner, a little to one side
    const back = owner.yaw + Math.PI + 0.45;
    const gx = owner.x + Math.sin(back) * 0.85, gz = owner.z + Math.cos(back) * 0.85;
    const tx = gx - a.x, tz = gz - a.z, td = Math.hypot(tx, tz);
    if (!this.chasing && d > 1.45) this.chasing = true;
    if (this.chasing && (td < 0.22 || d < 0.7)) this.chasing = false;
    if (this.chasing) {
      // faster the further behind it is, never slower than a trot
      const sp = Math.min(7.2, Math.max(1.6, td * 3.4));
      a.wishX = (tx / td) * sp; a.wishZ = (tz / td) * sp;
      this.still = 0;
    } else {
      a.wishX = a.wishZ = 0;
      this.still += dt;
      if (this.still > 0.5) a.face(owner.x, owner.z);
      // a little play of its own while waiting
      this.playT -= dt;
      if (this.playT <= 0 && this.still > 2) {
        this.playT = rand(5, 10);
        if (!a.critter.emoting) { a.critter.play(Math.random() < 0.6 ? 'hop' : 'spin'); a.critter.boing(0.08); }
      }
    }
    const bx = a.x, bz = a.z;
    a.update(dt, t, isl);
    this.stuck = this.chasing && d > 3 && Math.hypot(a.x - bx, a.z - bz) < 0.4 * dt ? this.stuck + dt : 0;
    a.critter.happy = damp(a.critter.happy, this.chasing ? 0.6 : 0, 2, dt);
    this.bubble.update(dt, t, cam, a.x, a.y + 0.5 * a.critter.scale, a.z, !this.chasing);
  }

  /** Out of sight (the island is not on screen). */
  hide(): void { this.actor.critter.root.visible = false; this.bubble.group.visible = false; }

  /** Whether a ray (a tap) touches the pet. */
  hit(ray: THREE.Ray): boolean {
    const a = this.actor;
    if (!a.critter.root.visible) return false;
    _v.set(a.x, a.y + 0.27 * a.critter.scale, a.z);
    return ray.distanceSqToPoint(_v) < 0.36 * 0.36;
  }

  dispose(): void {
    this.actor.critter.dispose();
    this.bubble.dispose();
  }
}
