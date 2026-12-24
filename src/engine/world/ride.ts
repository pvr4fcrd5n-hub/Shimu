/**
 * A ride at work: carries its rider about the island. The models and the seats are in
 * `src/engine/models/rides.ts`; here is how each one moves (wheels turn with the ground they cover,
 * wings buzz, cloth ripples), how it leans into a turn and squashes when it starts or stops, how the
 * rider's body answers, and the few pretty things it leaves behind.
 *
 * `Actor` owns one (`actor.ride`), says every frame whether the character is on it and puts the
 * character where `seat()` says. Getting off, the character hops down and the ride folds away in a puff.
 */
import * as THREE from 'three';
import { Geo, withDetail } from '../kit/geo';
import { MAT, softMaterial } from '../kit/material';
import { Spring, TAU, clamp, clamp01, damp, easeOutBack, lerp, smoothstep } from '../kit/math';
import { furShell } from '../kit/fur';
import { RIDES, rideColors, type RideId, type RiderPose, type RideSpec } from '../models/rides';
import type { Particles } from './fx';

const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _c = new THREE.Color();
const _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);

/** What a ride knows each frame. */
interface Now {
  dt: number; t: number;
  /** How far it has gone, in its own units. */
  s: number;
  /** How far it went this frame. */
  step: number;
  /** 0 standing … 1 at full speed (more with a potion). */
  v: number;
  /** Turning: −1 … 1 (left is +). */
  turn: number;
  /** Seconds since the last start. */
  go: number;
  o: Record<string, THREE.Object3D>;
}
/** What it answers: extra height, a squash, and changes to the rider's pose. */
interface Out { y: number; squash: number; keys: RiderPose }

/** Something left behind: `at` puts a point of the ride into the world. */
type Trail = (p: Particles, n: Now, at: (x: number, y: number, z: number) => THREE.Vector3) => void;

interface Moves { move(n: Now, out: Out, base: RiderPose): void; trail?: Trail; /** How much it leans in a turn (rad), and lifts its nose when it starts. */ lean: number; nose: number }

/** One paw pushes the ground now and then while it rolls: 0 … 1 … 0. `every` in own units of way. */
const push = (n: Now, every: number): number => {
  if (n.v < 0.15) return 0;
  const u = ((n.s + every * 0.75) % every) / 1.7;
  return u < 1 ? Math.sin(u * Math.PI) : 0;
};

const FLY = (hz: number, by: number) => (n: Now): number => Math.sin(n.t * hz) * by * (1 + 0.4 * n.v);

const MOVES: Record<RideId, () => Moves> = {
  ride_skate: () => ({
    lean: 0.24, nose: 0.16,
    move(n, out, b) {
      for (const w of ['wheelF', 'wheelB']) { n.o[w]!.rotation.x = n.s / 0.086; n.o[w]!.rotation.y = n.turn * (w === 'wheelF' ? 0.22 : -0.22); }
      const k = push(n, 11), sw = Math.sin(n.t * 2.3);
      // the paw behind reaches down and sweeps back, the body dips over the other one
      out.keys.legRs = (b.legRs ?? 0) - k * 0.95 * Math.cos(((n.s + 11 * 0.75) % 11) / 1.7 * Math.PI);
      out.keys.legRr = (b.legRr ?? 0) + k * 0.35; out.keys.lift = -0.035 * k; out.keys.lean = (b.lean ?? 0) + 0.12 * k + 0.05 * n.v;
      out.keys.armLr = b.armLr! + 0.13 * sw + 0.35 * n.turn; out.keys.armRr = b.armRr! - 0.13 * sw - 0.35 * n.turn;
      out.squash = -0.03 * Math.abs(n.turn);
      out.y = n.v * 0.006 * Math.abs(Math.sin(n.s * 7));
    },
    trail(p, n, at) { const q = at(-0.05, 0.05, -0.42); if (Math.random() < 0.5) p.puff(q.x, q.y - 0.05, q.z, '#FFE3EE'); },
  }),

  ride_scooter: () => {
    const swing = new Spring(0, 70, 7);
    return {
      lean: 0.26, nose: 0.12,
      move(n, out, b) {
        n.o.wheelF!.rotation.x = n.s / 0.1; n.o.wheelB!.rotation.x = n.s / 0.092; n.o.wheelF!.rotation.y = n.turn * 0.3;
        const back = swing.step(0.95 * Math.min(1.2, n.v), n.dt);
        n.o.ribL!.rotation.set(back + 0.12 * n.v * Math.sin(n.t * 19), 0, 0.1 - 0.35 * n.turn);
        n.o.ribR!.rotation.set(back + 0.12 * n.v * Math.sin(n.t * 19 + 1.4), 0, -0.1 - 0.35 * n.turn);
        const k = push(n, 9), u = ((n.s + 9 * 0.75) % 9) / 1.7;
        out.keys.legRs = b.legRs! + k * 0.95 * Math.cos(u * Math.PI) - 0.1 * k; out.keys.legRr = 0.02 + 0.25 * k;
        out.keys.lift = -0.03 * k; out.keys.lean = b.lean! + 0.12 * n.v + 0.08 * k;
        out.y = n.v * 0.005 * Math.abs(Math.sin(n.s * 6));
      },
      trail(p, n, at) { if (Math.random() < 0.6) { const q = at(0, 0.5, -0.1); p.wind(q.x, q.y, q.z, -Math.sin(n.o.root!.rotation.y) * 3, -Math.cos(n.o.root!.rotation.y) * 3); } },
    };
  },

  ride_trike: () => ({
    lean: 0.1, nose: 0.1,
    move(n, out, b) {
      const q = n.s / 0.165, w = Math.min(1, n.v * 2);
      n.o.wheelF!.rotation.x = q; n.o.wheelF!.rotation.y = n.turn * 0.3; n.o.wheelB!.rotation.x = n.s / 0.112;
      // the paws go round with the pedals
      const a = Math.sin(q) * 0.34, c = Math.cos(q) * 0.16;
      out.keys.legLs = b.legLs! - 0.1 + a; out.keys.legRs = b.legRs! - 0.1 - a;
      out.keys.roll = c * 0.35 * w; out.keys.headZ = -c * 0.25 * w; out.keys.lean = b.lean! + 0.1 * n.v;
      out.y = n.v * 0.008 * Math.abs(Math.sin(n.s * 5)); out.squash = 0.012 * w * Math.sin(q * 2);
    },
    trail(p, _n, at) { if (Math.random() < 0.55) { const q = at(rand(-0.1, 0.1), 0.55, 0.3); p.one('rect', ['#FFFFFF', '#FF9CC0', '#C9B4F4'][Math.floor(rand(0, 3))]!, { x: q.x, y: q.y, z: q.z, vy: 0.5, grav: -1.1, drag: 1.5, flutter: 4, max: rand(1, 1.5), size: rand(0.45, 0.65), wx: rand(-4, 4), wz: rand(-4, 4), floor: q.y - 0.5 }); } },
  }),

  ride_donut: () => {
    let ph = 0, hit = 0;
    const sq = new Spring(0, 210, 9);
    return {
      lean: 0.2, nose: 0.12,
      move(n, out, b) {
        // it goes in bounces: up, down, and a good squash where it lands
        const w = clamp01(n.v * 2.2), was = ph;
        if (w > 0.02) ph += n.dt * (2.5 + 0.9 * Math.min(1.3, n.v)); else if (ph % 1 > 0.01) ph = Math.ceil(ph);
        const u = ph % 1, h = 4 * u * (1 - u);
        if (Math.floor(ph) !== Math.floor(was)) { sq.v -= 2.4 * Math.max(0.4, w); hit = 1; }
        hit = damp(hit, 0, 9, n.dt);
        out.y = h * 0.15 * w + 0.012 * Math.sin(n.t * 1.9) * (1 - w);
        out.squash = clamp(sq.step(0, n.dt), -0.24, 0.2) + 0.012 * Math.sin(n.t * 1.9) * (1 - w);
        out.keys.armLr = b.armLr! + 0.75 * h * w; out.keys.armRr = b.armRr! + 0.75 * h * w;
        out.keys.legLs = b.legLs! + 0.22 * Math.sin(ph * TAU) * w; out.keys.legRs = b.legRs! - 0.22 * Math.sin(ph * TAU) * w;
        out.keys.ears = (h - 0.5) * 0.5 * w; out.keys.headX = -0.1 * h * w;
      },
      trail(p, _n, at) { if (hit > 0.3) { const q = at(rand(-0.3, 0.3), 0.04, rand(-0.3, 0.1)); p.puff(q.x, q.y, q.z, '#FFE3EE'); } },
    };
  },

  ride_leaf: () => {
    const drop = new Spring(0, 60, 3.2), y = FLY(1.7, 0.03);
    return {
      lean: 0.34, nose: 0.14,
      move(n, out, b) {
        const sway = Math.sin(n.t * 1.25);
        out.y = y(n) + 0.05 * n.v * Math.sin(n.s * 0.9);
        n.o.body!.rotation.set(0.035 * Math.sin(n.t * 1.7 + 1), 0.05 * sway, 0.05 * sway);
        n.o.drop!.rotation.set(0.12 * Math.sin(n.t * 2.4) + drop.step(0.55 * n.v, n.dt), 0, 0.16 * Math.sin(n.t * 1.9) - 0.6 * n.turn);
        out.keys.armLr = b.armLr! + 0.1 * sway + 0.4 * n.turn; out.keys.armRr = b.armRr! - 0.1 * sway - 0.4 * n.turn; out.keys.roll = 0.05 * sway;
      },
      trail(p, _n, at) { const q = at(rand(-0.2, 0.2), 0.05, -0.55); p.one('leaf', ['#7FD494', '#B6ECC4', '#D6F3A8'][Math.floor(rand(0, 3))]!, { x: q.x, y: q.y, z: q.z, vx: rand(-0.3, 0.3), vz: rand(-0.3, 0.3), vy: 0.3, grav: -0.9, drag: 1.4, flutter: 3.4, max: rand(1.3, 2), size: rand(0.75, 1.15), wx: rand(-2, 2), wy: rand(-3, 3), wz: rand(-2, 2), floor: q.y - 0.28 }); },
    };
  },

  ride_snail: () => ({
    lean: 0.12, nose: 0.08,
    move(n, out, b) {
      // it stretches and gathers as it slides, turbo or not
      const w = Math.min(1, n.v * 1.6), q = n.s * 3.6, k = Math.sin(q) * w;
      n.o.body!.scale.set(1 - 0.025 * k, 1 - 0.03 * k, 1 + 0.055 * k);
      out.y = 0.006 * (1 - Math.cos(q)) * w;
      const idle = Math.sin(n.t * 1.6);
      for (const [id, s] of [['feelL', 1], ['feelR', -1]] as const) n.o[id]!.rotation.set(-0.4 * n.v + 0.14 * Math.sin(n.t * 2.2 + s), 0, s * 0.1 * idle - 0.35 * n.turn + 0.07 * Math.sin(n.t * 3.1 + s));
      out.keys.lean = b.lean! + 0.07 * k + 0.09 * n.v; out.keys.headX = -0.05 * k; out.keys.roll = 0.03 * Math.sin(q * 0.5) * w;
    },
    trail(p, n, at) { if (n.v > 0.7 && Math.random() < 0.5) for (const s of [1, -1]) { const q = at(s * 0.17, 0.2, -0.56); p.one('puff', '#FFF1C8', { x: q.x, y: q.y, z: q.z, vy: 0.3, grav: 0.4, drag: 2.5, max: 0.45, size: rand(0.35, 0.55), grow: 0.05 }); } },
  }),

  ride_carpet: () => {
    let mesh: THREE.Mesh | null = null, rest: Float32Array | null = null, ny: Float32Array | null = null;
    const y = FLY(1.5, 0.035);
    return {
      lean: 0.3, nose: 0.16,
      move(n, out, b) {
        mesh ??= n.o.body as THREE.Mesh;
        const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute, nor = mesh.geometry.getAttribute('normal') as THREE.BufferAttribute;
        if (!rest) { rest = Float32Array.from(pos.array); ny = Float32Array.from(nor.array); pos.setUsage(THREE.DynamicDrawUsage); nor.setUsage(THREE.DynamicDrawUsage); }
        // a wave runs from the front to the back; little under the rider, big at the ends
        const w = 0.6 + 0.4 * Math.min(1.2, n.v), P = pos.array as Float32Array, N = nor.array as Float32Array, tt = n.t * (3.2 + 0.6 * n.v) + n.s * 0.6;
        for (let i = 0; i < P.length; i += 3) {
          const x = rest[i]!, z = rest[i + 2]!, e = Math.min(1.3, Math.abs(z) / 0.54), side = Math.abs(x) / 0.36, a = (0.012 + 0.055 * e * e + 0.02 * side * side) * w, ph = z * 7.2 + tt;
          P[i + 1] = rest[i + 1]! + Math.sin(ph) * a + 0.016 * side * side * Math.sin(ph * 0.7 + x * 5) + (z > 0 ? 0.07 * e * e * n.v : -0.02 * e * e * n.v);
          const dz = Math.cos(ph) * a * 7.2, s = Math.sign(ny![i + 1]!) || 1, l = 1 / Math.hypot(1, dz);
          N[i] = ny![i]!; N[i + 1] = ny![i + 1]! * l; N[i + 2] = ny![i + 2]! - s * dz * l * Math.abs(ny![i + 1]!);
        }
        pos.needsUpdate = nor.needsUpdate = true;
        out.y = y(n); out.keys.roll = 0.03 * Math.sin(n.t * 1.5 + 0.8);
        out.keys.armLr = b.armLr! + 0.3 * Math.max(0, n.turn); out.keys.armRr = b.armRr! + 0.3 * Math.max(0, -n.turn);
      },
      trail(p, _n, at) { const q = at(rand(-0.32, 0.32), 0.02, -0.58); p.one('star', ['#FFE27A', '#FFF6D2', '#FFB8D2', '#C9B4F4'][Math.floor(rand(0, 4))]!, { x: q.x, y: q.y, z: q.z, vx: rand(-0.25, 0.25), vz: rand(-0.25, 0.25), vy: rand(-0.1, 0.25), grav: -0.5, drag: 1.2, max: rand(0.7, 1.2), size: rand(0.3, 0.55), wy: rand(-4, 4), wz: rand(-3, 3), grow: 0.08 }); },
    };
  },

  ride_bee: () => ({
    lean: 0.3, nose: 0.14,
    move(n, out, b) {
      out.y = Math.sin(n.t * 2.6) * 0.045 + 0.03 * n.v * Math.sin(n.s * 1.7);
      const f = Math.sin(n.t * 47) * 0.62;
      n.o.wingL!.rotation.set(0.1, 0.42, 0.42 + f); n.o.wingR!.rotation.set(0.1, -0.42, -0.42 - f); // (swept back: the rider's paws are in front)
      n.o.body!.rotation.set(0.05 * Math.sin(n.t * 2.6 + 1), 0.05 * Math.sin(n.t * 1.7), 0.03 * Math.sin(n.t * 3.3));
      out.keys.lean = b.lean! + 0.1 * n.v; out.keys.roll = -0.03 * Math.sin(n.t * 3.3); out.keys.ears = -0.12 * n.v;
    },
    trail(p, _n, at) { const q = at(rand(-0.12, 0.12), 0.1, -0.3); p.one('puff', '#FFE27A', { x: q.x, y: q.y, z: q.z, vx: rand(-0.15, 0.15), vz: rand(-0.15, 0.15), vy: 0.1, grav: -0.35, drag: 1.5, flutter: 1, max: rand(0.8, 1.3), size: rand(0.16, 0.26), grow: 0.1 }); },
  }),

  ride_cloud: () => ({
    lean: 0.2, nose: 0.12,
    move(n, out) {
      // it breathes, slowly: it is asleep
      out.y = Math.sin(n.t * 1.4) * 0.04; out.squash = 0.035 * Math.sin(n.t * 1.4 + 0.9) + 0.02 * n.v * Math.sin(n.s * 2.2);
      out.keys.roll = 0.03 * Math.sin(n.t * 1.1); out.keys.headZ = 0.03 * Math.sin(n.t * 0.9);
    },
    trail(p, _n, at) { const q = at(rand(-0.18, 0.18), 0.1, -0.5); p.one('puff', '#FFFFFF', { x: q.x, y: q.y, z: q.z, vx: rand(-0.12, 0.12), vz: rand(-0.12, 0.12), vy: 0.08, grav: 0.12, drag: 1.4, max: rand(0.8, 1.25), size: rand(0.7, 1.25), grow: 0.14 }); },
  }),

  ride_moon: () => {
    const star = new Spring(0, 50, 2.6);
    return {
      lean: 0.24, nose: 0.2,
      move(n, out, b) {
        // it rocks like a cradle
        const r = Math.sin(n.t * 1.45);
        out.y = 0.035 * Math.sin(n.t * 1.45 + 0.7);
        n.o.root!.userData.rock = 0.07 * r * (1 - 0.4 * Math.min(1, n.v));
        n.o.star!.rotation.set(star.step(0.7 * n.v - 0.2 * r, n.dt), n.t * 0.6, 0.12 * Math.sin(n.t * 1.9) - 0.5 * n.turn);
        out.keys.legLs = b.legLs! + 0.12 * Math.sin(n.t * 2.9); out.keys.legRs = b.legRs! - 0.12 * Math.sin(n.t * 2.9); out.keys.headZ = 0.05 * r;
      },
      trail(p, _n, at) { const q = at(rand(-0.16, 0.16), rand(0.15, 0.5), -0.5); p.one('star', Math.random() < 0.7 ? '#FFE98A' : '#FFFFFF', { x: q.x, y: q.y, z: q.z, vx: rand(-0.12, 0.12), vz: rand(-0.12, 0.12), vy: -0.05, grav: -0.75, drag: 0.6, max: rand(0.9, 1.5), size: rand(0.4, 0.75), wy: rand(-3, 3), wz: rand(-2, 2), grow: 0.1 }); },
    };
  },

  ride_suitcase: () => {
    // its wings beat on their own clock, so going faster never makes them jump
    let beat = 0; const tag = new Spring(0, 70, 3.2);
    return {
      lean: 0.32, nose: 0.17,
      move(n, out, b) {
        const quick = Math.min(1.3, n.v);
        beat += n.dt * (3.6 + 5.2 * quick);
        const flap = Math.sin(beat), size = 0.32 + 0.16 * quick;
        n.o.wingL!.rotation.set(0.2, 0.12 * Math.cos(beat) - 0.1, 0.46 + flap * size); n.o.wingR!.rotation.set(0.2, 0.1 - 0.12 * Math.cos(beat), -0.46 - flap * size);
        n.o.prop!.rotation.z += n.dt * (5 + 15 * quick);
        n.o.tag!.rotation.set(tag.step(0.75 * n.v + 0.1 * Math.sin(n.t * 1.7), n.dt), 0, -0.4 * n.turn + 0.06 * Math.sin(n.t * 2.3));
        // every beat pushes it up a little
        out.y = 0.03 * Math.sin(n.t * 1.7) - 0.028 * Math.cos(beat - 0.5) * (0.5 + 0.5 * quick);
        out.keys.lean = b.lean! + 0.1 * n.v; out.keys.headX = -0.06 * n.v; out.keys.ears = -0.16 * n.v; out.keys.roll = 0.02 * Math.sin(n.t * 1.7);
      },
      trail(p, _n, at) {
        const q = at(rand(-0.3, 0.3), rand(0.2, 0.42), -0.42), star = Math.random() < 0.45;
        p.one(star ? 'star' : 'puff', star ? ['#FFE27A', '#FFB8D2', '#C9B4F4'][Math.floor(rand(0, 3))]! : '#FFFFFF', { x: q.x, y: q.y, z: q.z, vx: rand(-0.15, 0.15), vz: rand(-0.15, 0.15), vy: star ? 0.12 : 0.02, grav: star ? -0.5 : 0.1, drag: 1.4, max: rand(0.8, 1.2), size: star ? rand(0.75, 1.15) : rand(0.55, 0.95) });
      },
    };
  },
};

/** How often each one leaves something behind (own units of way) while it moves. */
const EVERY: Record<RideId, number> = { ride_suitcase: 0.5, ride_skate: 1.5, ride_scooter: 1.4, ride_trike: 1.7, ride_donut: 0.35, ride_leaf: 0.95, ride_snail: 0.8, ride_carpet: 0.42, ride_bee: 0.6, ride_cloud: 0.62, ride_moon: 0.5 };

// ───────────────────────── the snail's shining path ─────────────────────────

const GLEAM_N = 26, GLEAM_LIFE = 3.4;
/** Soft ovals of light on the ground, one after another, that fade. */
class Gleam {
  readonly mesh: THREE.InstancedMesh;
  private list = Array.from({ length: GLEAM_N }, () => ({ x: 0, y: 0, z: 0, yaw: 0, t: 99 }));
  private next = 0;
  constructor() {
    const g = new Geo();
    g.ball(1, { s: [0.15, 0.007, 0.15], c: '#FFFFFF' }, 14);
    this.mesh = new THREE.InstancedMesh(g.build(), softMaterial({ wrap: 0.7, selfGlow: 0.55 }), GLEAM_N);
    this.mesh.frustumCulled = false; this.mesh.castShadow = false;
    const cs = ['#D9F6F2', '#E6DBFF', '#FFE6F0', '#FFF6D8'];
    for (let i = 0; i < GLEAM_N; i++) { this.mesh.setColorAt(i, _c.set(cs[i % cs.length]!)); this.mesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); }
  }
  lay(x: number, y: number, z: number, yaw: number): void { Object.assign(this.list[this.next]!, { x, y, z, yaw, t: 0 }); this.next = (this.next + 1) % GLEAM_N; }
  update(dt: number, sc: number): void {
    this.list.forEach((q, i) => {
      q.t += dt;
      const k = q.t > GLEAM_LIFE ? 0 : Math.min(1, q.t * 7) * smoothstep(1, 0.35, q.t / GLEAM_LIFE) * sc;
      this.mesh.setMatrixAt(i, _m.compose(_v.set(q.x, q.y, q.z), _q.setFromAxisAngle(UP, q.yaw), _s.set(k, Math.max(0.0001, k), k * 1.35)));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}

// ───────────────────────── the ride ─────────────────────────

const FULL_SPEED = 6.2;

export class Ride {
  /** Everything it draws, in world space: add it to the scene the rider is in. */
  readonly group = new THREE.Group();
  readonly spec: RideSpec;
  /** What the rider's body does on it now (goes to `critter.ridePose.keys`). */
  readonly keys: RiderPose;
  /** 0 folded away … 1 here. */
  k = 0;
  /** A sound is due: the owner reads it and puts it back to null. */
  sound: 'go' | 'ring' | null = null;
  private root = new THREE.Group();
  private tilt = new THREE.Group();
  private parts: Record<string, THREE.Object3D> = {};
  private moves: Moves;
  private out: Out = { y: 0, squash: 0, keys: {} };
  private s = 0; private go = 0; private v = 0; private turn = 0; private acc = 0; private noise = 0; private rings = 0; private lay = 0;
  private pitch = new Spring(0, 90, 9); private squash = new Spring(0, 190, 11);
  private lastYaw = NaN; private lastSpeed = 0; private wasOn = false;
  private gleam: Gleam | null = null;

  /** `scale`: how big its rider is drawn (it can change: a giant's ride grows too). */
  constructor(readonly id: RideId, readonly colors: readonly string[] | undefined, public scale: number, shadows = true, detail = 0.8) {
    this.spec = RIDES[id];
    this.keys = { ...this.spec.pose };
    this.moves = MOVES[id]();
    this.group.add(this.root); this.root.add(this.tilt);
    this.root.rotation.order = 'YXZ';
    this.root.scale.setScalar(scale);
    withDetail(detail, () => {
      for (const p of this.spec.parts(rideColors(id, colors))) {
        const m = new THREE.Mesh(p.g.build(), MAT[p.mat ?? 'soft']);
        m.castShadow = shadows;
        if (p.at) m.position.set(...p.at);
        if (p.mat === 'fur') { const shell = furShell(m.geometry, MAT.furShell); if (shell) m.add(shell); }
        this.parts[p.id] = m; this.tilt.add(m);
      }
    });
    this.parts.root = this.root;
    if (id === 'ride_snail') { this.gleam = new Gleam(); this.group.add(this.gleam.mesh); }
    this.root.visible = false;
  }

  /** Seen or not (it is in the scene beside its rider, not inside). */
  set visible(on: boolean) { this.group.visible = on; }

  /** Here at once, without its entrance (arriving at an island, a picture). */
  show(): void { this.k = 1; this.wasOn = true; this.root.visible = true; }

  /**
   * One frame. The rider's feet would be at (x, y, z); `on` = the character is on it; `speed` is the
   * planar speed in world units. `p` null = nothing is left behind (the wardrobe, a picture).
   */
  update(dt: number, t: number, x: number, y: number, z: number, yaw: number, speed: number, on: boolean, p: Particles | null): void {
    if (on !== this.wasOn) {
      this.wasOn = on;
      if (on) { this.root.visible = true; this.squash.v -= 2.2; this.go = 0; }
      if (p) { const c = on ? '#FFFFFF' : '#FFF6E4'; for (let i = 0; i < 4; i++) p.puff(x + rand(-0.35, 0.35) * this.scale, y + rand(0, 0.25), z + rand(-0.35, 0.35) * this.scale, c); if (on) p.sparkle(x, y + 0.3, z, 5); }
    }
    this.k = on ? Math.min(1, this.k + dt * 3.6) : Math.max(0, this.k - dt * 5.5);
    if (this.gleam) this.gleam.update(dt, this.scale);
    if (this.k <= 0) { this.root.visible = false; this.lastYaw = NaN; return; }
    const sp = on ? speed : 0;
    // turning, starting and stopping
    let dy = Number.isNaN(this.lastYaw) ? 0 : yaw - this.lastYaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.lastYaw = yaw;
    const rate = dt > 0 ? clamp(dy / dt, -5, 5) : 0;
    this.v = damp(this.v, sp / FULL_SPEED, 8, dt);
    this.turn = damp(this.turn, clamp((rate * Math.min(1, sp / 3)) / 3.2, -1, 1), 7, dt);
    const jump = sp - this.lastSpeed; this.lastSpeed = sp;
    if (Math.abs(jump) < 7) { this.pitch.v -= jump * this.moves.nose * 1.5; this.squash.v -= Math.abs(jump) * 0.16; }
    if (sp > 0.4) this.go += dt; else this.go = 0;
    const step = (sp * dt) / this.scale;
    this.s += step;
    const n: Now = { dt, t, s: this.s, step, v: this.v, turn: this.turn, go: this.go, o: this.parts };
    const out = this.out;
    out.y = 0; out.squash = 0; out.keys = {};
    this.moves.move(n, out, this.spec.pose);
    for (const k of Object.keys(this.keys) as (keyof RiderPose)[]) this.keys[k] = this.spec.pose[k] ?? 0;
    Object.assign(this.keys, out.keys);
    // the body leans the other way a little: the head stays level
    this.keys.roll = (this.keys.roll ?? 0) + this.turn * this.moves.lean * 0.4;
    this.keys.wag = (this.spec.pose.wag ?? 0) + Math.sin(t * 9) * 0.3 * Math.min(1, this.v + 0.2);

    const s = clamp(out.squash + this.squash.step(0, dt), -0.28, 0.24), kk = this.k < 1 ? (on ? easeOutBack(this.k) : this.k) : 1;
    this.root.position.set(x, y + (this.spec.float * clamp01(this.k * 1.3) + out.y) * this.scale, z);
    this.root.rotation.set(clamp(this.pitch.step(0, dt), -0.3, 0.25) + ((this.root.userData.rock as number | undefined) ?? 0), yaw, -this.turn * this.moves.lean);
    this.root.scale.setScalar(this.scale * Math.max(0.001, kk));
    this.tilt.scale.set(1 - s * 0.45, 1 + s, 1 - s * 0.45);
    this.root.updateMatrixWorld(true);

    if (p && on && this.k >= 1 && sp > 0.8) {
      const at = (px: number, py: number, pz: number): THREE.Vector3 => this.root.localToWorld(new THREE.Vector3(px, py, pz));
      this.acc += step;
      if (this.acc > EVERY[this.id]) { this.acc = 0; this.moves.trail?.(p, n, at); }
      if (this.gleam) { this.lay += step; if (this.lay > 0.17) { this.lay = 0; const q = at(0, 0.012, -0.5); this.gleam.lay(q.x, q.y, q.z, yaw); } }
      // its sound: a soft one every so often while it moves, the bell now and then
      this.noise -= dt;
      if (this.noise <= 0) { this.noise = 0.62; this.rings++; this.sound = this.rings % 9 === 3 ? 'ring' : 'go'; }
    }
  }

  /**
   * Where the character goes: `w` 0 = on its feet at (x, y, z), 1 = on the seat. Writes the position
   * and turn of `obj` (the character's root).
   */
  seat(obj: THREE.Object3D, x: number, y: number, z: number, yaw: number, w: number): void {
    const sq = this.tilt.scale;
    _v.set(this.spec.seat[0] * sq.x, this.spec.seat[1] * sq.y, this.spec.seat[2] * sq.z).multiplyScalar(this.scale);
    _e.copy(this.root.rotation); _q.setFromEuler(_e);
    _v.applyQuaternion(_q).add(this.root.position);
    const hop = Math.sin(clamp01(w) * Math.PI) * 0.3;
    obj.position.set(lerp(x, _v.x, w), lerp(y, _v.y, w) + hop, lerp(z, _v.z, w));
    obj.rotation.order = 'YXZ';
    if (w <= 0) { obj.rotation.set(0, yaw, 0); return; }
    // turned on the seat (sideways on a board): after the ride's own lean
    _q.multiply(_q2.setFromAxisAngle(UP, this.spec.turn ?? 0));
    _q3.setFromAxisAngle(UP, yaw).slerp(_q, clamp01(w));
    obj.quaternion.copy(_q3);
  }

  dispose(): void {
    for (const [k, o] of Object.entries(this.parts)) if (k !== 'root') o.traverse(q => { const m = q as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); });
    this.gleam?.dispose();
    this.group.parent?.remove(this.group);
  }
}

export { isRide } from '../models/rides';
export type { RideId };
