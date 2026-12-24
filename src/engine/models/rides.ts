/**
 * Paseos: the things to ride about the islands (outfit slot `ride`). Here is only what each one
 * is made of and where its rider goes; how they move is in `src/engine/world/ride.ts`.
 *
 * Units: the rider's own (1 = as tall as a critter, `DIM` in critter/rig.ts). A ride faces +z and
 * stands on y = 0. Parts that move are separate, everything else is one mesh. The same parts, at
 * rest, are the picture of the shop and of Ropa (registered as ordinary models).
 */
import * as THREE from 'three';
import { Geo, type Paint, type V3 } from '../kit/geo';
import { col, lighten, mix, shade } from '../kit/palette';
import { TAU, clamp01, lerp, smoothstep } from '../kit/math';
import { luggageTag, stick, suitcase } from './luggage';
import { defineModels, str, type Model } from './types';

export type RideId =
  | 'ride_skate' | 'ride_scooter' | 'ride_trike' | 'ride_donut' | 'ride_leaf'
  | 'ride_snail' | 'ride_carpet' | 'ride_bee' | 'ride_cloud' | 'ride_moon' | 'ride_suitcase';

/** Pose values a ride asks of its rider (the names of the rig's pose, critter/rig.ts). */
export type RiderPose = Partial<Record<
  'lift' | 'squash' | 'lean' | 'roll' | 'twist' | 'sit' | 'headX' | 'headY' | 'headZ' |
  'armLs' | 'armLr' | 'armRs' | 'armRr' | 'legLs' | 'legRs' | 'legLr' | 'legRr' | 'ears' | 'wag' | 'tail', number>>;

export interface RidePart {
  id: string;
  g: Geo;
  at?: V3;
  mat?: 'soft' | 'fur' | 'thin' | 'plush';
}

export interface RideSpec {
  /** Where the rider's feet (standing) or seat (sitting) go. */
  seat: V3;
  /** The rider turned on it (sideways on the skateboard), rad. */
  turn?: number;
  /** How high it floats over the ground (0 = it rolls or crawls on it). */
  float: number;
  /** Half its length: how far apart it needs things to be. */
  reach: number;
  /** Both paws are busy with a handlebar: whatever the rider carries is put away meanwhile. */
  hands?: boolean;
  /** How the rider holds itself. */
  pose: RiderPose;
  /** The colours when none are given (same order as the model kit's colour slots). */
  colors: string[];
  parts(c: string[]): RidePart[];
  thumb?: Model['thumb'];
}

const INK = '#4A3B5C', WHITE = '#FFFDF8';
const SIT: RiderPose = { sit: 1, legLs: 1.42, legRs: 1.42, legLr: 0.2, legRr: 0.2, armLr: 0.24, armRr: 0.24, armLs: 0.35, armRs: 0.35, lean: -0.05 };
/** Sitting on a bench (the cabins of the Rueda de la Fortuna). */
export const RIDER_SIT = SIT;
/** Sitting astride something round. */
const ASTRIDE: RiderPose = { sit: 1, legLs: 0.95, legRs: 0.95, legLr: 0.85, legRr: 0.85, armLr: 0.12, armRr: 0.12, armLs: 0.95, armRs: 0.95, lean: 0.05 };

// ───────────────────────── small makers ─────────────────────────

const sat = (x: number, p: number): number => Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(x), p)));

/**
 * A thick soft sheet (a board, a leaf, a cloth): `mid(u, v)` is its middle surface for u, v in −1 … 1
 * (u across, v along), `th` half its thickness; its rim is round. `edge` bigger = a sharper rim.
 */
export function sheet(nu: number, nv: number, mid: (u: number, v: number) => V3, th: number, paint: Paint, edge = 6): { geo: THREE.BufferGeometry; c: Paint } {
  const pos: number[] = [], idx: number[] = [], w = nu + 1;
  const p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3();
  const at = (u: number, v: number, out: THREE.Vector3): THREE.Vector3 => { const q = mid(u, v); return out.set(q[0], q[1], q[2]); };
  for (const s of [1, -1]) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = (i / nu) * 2 - 1, v = (j / nv) * 2 - 1, e = 0.02;
    at(u, v, p);
    a.copy(at(Math.min(1, u + e), v, a)).sub(at(Math.max(-1, u - e), v, b));
    n.copy(at(u, Math.min(1, v + e), n)).sub(at(u, Math.max(-1, v - e), b));
    n.cross(a);
    if (n.lengthSq() < 1e-12) n.set(0, 1, 0);
    n.normalize().multiplyScalar(s * th * sat(u, edge) * sat(v, edge));
    pos.push(p.x + n.x, p.y + n.y, p.z + n.z);
  }
  const N = w * (nv + 1);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const k = j * w + i;
    idx.push(k, k + w, k + 1, k + 1, k + w, k + w + 1);
    idx.push(N + k, N + k + 1, N + k + w, N + k + 1, N + k + w + 1, N + k + w);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return { geo, c: paint };
}

/** A chubby wheel lying on its axle (x), with candy wedges, a tyre and a hub. */
function wheel(g: Geo, r: number, w: number, at: V3, tyre: string, a: string, b: string, wedges = 6): void {
  g.hoop(r * 0.8, r * 0.24, { at, rot: [0, Math.PI / 2, 0], s: [1, 1, w / (r * 0.48)], c: { y: [shade(tyre, 0.08), tyre] } }, 20, 8);
  for (const s of [1, -1]) {
    for (let i = 0; i < wedges; i++) {
      const q = (i / wedges) * TAU;
      g.ball(1, { at: [at[0] + s * w * 0.32, at[1] + Math.cos(q) * r * 0.42, at[2] + Math.sin(q) * r * 0.42], s: [w * 0.18, r * 0.27, r * 0.27], c: i % 2 ? a : b }, 8);
    }
    g.ball(r * 0.24, { at: [at[0] + s * w * 0.46, at[1], at[2]], s: [0.6, 1, 1], c: a }, 8);
  }
}

interface FaceAt { at: V3; /** Yaw and pitch of the face's front. */ yaw?: number; pitch?: number; k?: number; gap?: number; asleep?: boolean; blush?: string }

/** A small friendly face: two eyes (open and shiny, or asleep), cheeks and a smile. */
function face(g: Geo, o: FaceAt): void {
  const f = new Geo(), k = o.k ?? 1, e = (o.gap ?? 0.1) * k;
  for (const s of [-1, 1]) {
    if (o.asleep) f.hoop(0.032 * k, 0.0095 * k, { at: [s * e, 0.012 * k, 0], rot: [0, 0, Math.PI], c: INK }, 10, 5, Math.PI);
    else {
      f.ball(1, { at: [s * e, 0, 0], s: [0.03 * k, 0.038 * k, 0.018 * k], c: INK }, 10);
      f.ball(0.0115 * k, { at: [s * e + 0.009 * k, 0.014 * k, 0.014 * k], c: WHITE }, 6);
    }
    f.ball(1, { at: [s * (e + 0.052 * k), -0.036 * k, -0.004 * k], s: [0.027 * k, 0.016 * k, 0.01 * k], c: o.blush ?? '#FF9CB4' }, 8);
  }
  f.hoop(0.024 * k, 0.008 * k, { at: [0, -0.02 * k, 0], rot: [0, 0, Math.PI], c: INK }, 10, 5, Math.PI);
  g.merge(f, { at: o.at, rot: [-(o.pitch ?? 0), o.yaw ?? 0, 0] });
}

const flower = (g: Geo, at: V3, r: number, petal: string, heart = '#FFD25E', tilt = 0): void => {
  const f = new Geo();
  for (let i = 0; i < 5; i++) { const q = (i / 5) * TAU; f.ball(1, { at: [Math.cos(q) * r * 0.62, 0, Math.sin(q) * r * 0.62], s: [r * 0.46, r * 0.26, r * 0.46], c: petal }, 8); }
  f.ball(r * 0.36, { at: [0, r * 0.12, 0], s: [1, 0.7, 1], c: heart }, 8);
  g.merge(f, { at, rot: [tilt, 0, 0] });
};

// ───────────────────────── the ten ─────────────────────────

export const RIDES: Record<RideId, RideSpec> = {
  ride_skate: {
    seat: [0, 0.2, -0.02], turn: 1.0, float: 0, reach: 0.5,
    pose: { legLr: 0.42, legRr: 0.42, armLr: 1.05, armRr: 1.2, armLs: 0.1, armRs: 0.1, headY: -0.62, lean: 0.06 },
    colors: ['#FF9CC0', '#FFF6E4', '#6FD3D8'],
    thumb: { yaw: 0.95, zoom: 0.92 },
    parts: ([deck, cream, trim]) => {
      const g = new Geo(), L = 0.47, W = 0.15;
      const mid = (lift: number, k: number) => (u: number, v: number): V3 => {
        const kick = smoothstep(0.62, 1, Math.abs(v));
        return [u * W * k * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v), 4.5)), 0.5) * (1 - 0.06 * v * v), 0.172 + lift + kick * 0.075, v * L * (0.94 + 0.06 * k)];
      };
      // a wrapped-sweet board: a cream belly, a stripy pink top
      const under = sheet(8, 26, mid(0, 1), 0.03, { fn: () => col(cream!).clone() }, 3);
      g.add(under.geo, { c: under.c });
      const top = sheet(12, 44, mid(0.021, 0.93), 0.012, { fn: p => { const k = Math.sin((p.z * 1.15 + p.x * 0.75) * 24); return col(deck!).clone().lerp(col('#FFFFFF'), 0.62 * smoothstep(-0.05, 0.35, k)); } }, 6);
      g.add(top.geo, { c: top.c });
      for (const z of [0.27, -0.27]) {
        g.capsule(0.03, 0.16, { at: [0, 0.112, z], rot: [0, 0, Math.PI / 2], c: trim! }, 8);
        g.ball(1, { at: [0, 0.138, z], s: [0.05, 0.03, 0.055], c: { y: [shade(trim!, 0.1), trim!] } }, 10);
      }
      const axle = (): Geo => { const w = new Geo(); for (const x of [0.125, -0.125]) wheel(w, 0.086, 0.075, [x, 0, 0], cream!, deck!, WHITE); return w; };
      return [{ id: 'body', g }, { id: 'wheelF', g: axle(), at: [0, 0.086, 0.27] }, { id: 'wheelB', g: axle(), at: [0, 0.086, -0.27] }];
    },
  },

  ride_scooter: {
    seat: [0, 0.135, -0.075], float: 0, reach: 0.48, hands: true,
    pose: { armLs: 1.74, armRs: 1.74, armLr: 0.03, armRr: 0.03, legLs: 0.12, legRs: -0.16, legLr: 0.02, legRr: 0.02, lean: 0.1 },
    colors: ['#6FD3D8', '#FFE27A', '#FF9E8A', '#C9B4F4'],
    thumb: { yaw: 0.95, zoom: 0.9 },
    parts: ([deck, post, wheels, ribbon]) => {
      const g = new Geo();
      const board = sheet(8, 20, (u, v) => [u * 0.115 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v), 6)), 0.4), 0.1, -0.07 + v * 0.29], 0.032, { fn: p => col(p.y > 0.1 ? deck! : shade(deck!, 0.14)).clone() }, 3);
      g.add(board.geo, { c: board.c });
      g.star(0.062, 0.014, { at: [0, 0.137, -0.17], rot: [-Math.PI / 2, 0, 0], c: '#FFF6E4' });
      // the neck that climbs to the post, a fork over each wheel
      g.taper([[0, 0.1, 0.18], [0, 0.13, 0.25], [0, 0.24, 0.288], [0, 0.37, 0.252]], t => lerp(0.05, 0.034, t), { c: deck! }, 12, 10);
      g.capsule(0.027, 0.24, { at: [0, 0.44, 0.227], rot: [-0.32, 0, 0], c: { y: [shade(post!, 0.06), post!] } }, 10);
      g.ball(1, { at: [0, 0.18, 0.345], s: [0.06, 0.026, 0.1], c: deck! }, 12);
      g.ball(1, { at: [0, 0.168, -0.385], s: [0.055, 0.022, 0.095], c: deck! }, 12);
      // handlebar, grips, a round headlamp
      g.capsule(0.022, 0.3, { at: [0, 0.556, 0.186], rot: [0, 0, Math.PI / 2], c: post! }, 8);
      for (const s of [1, -1]) g.capsule(0.031, 0.075, { at: [s * 0.175, 0.556, 0.186], rot: [0, 0, Math.PI / 2], c: wheels! }, 10);
      g.ball(0.055, { at: [0, 0.5, 0.245], c: { y: [shade(post!, 0.08), post!] } }, 12);
      g.ball(1, { at: [0, 0.5, 0.283], s: [0.04, 0.04, 0.025], c: '#FFFBE8', glow: 0.8 }, 10);
      const wh = (r: number): Geo => { const w = new Geo(); wheel(w, r, 0.085, [0, 0, 0], '#FFF6E4', wheels!, WHITE, 6); return w; };
      const streamers = (): Geo => {
        const w = new Geo(), cs = [ribbon!, '#FFFFFF', wheels!, post!];
        cs.forEach((c, i) => { const q = (i - 1.5) * 0.3; w.blade([[0, 0, 0], [Math.sin(q) * 0.04, -0.045, -0.05], [Math.sin(q) * 0.09, -0.12 - (i % 2) * 0.02, -0.08], [Math.sin(q) * 0.12, -0.19 - (i % 2) * 0.03, -0.07]], t => 0.013 + 0.006 * t, 0.005, { c }, 8, [1, 0, 0]); });
        return w;
      };
      return [
        { id: 'body', g }, { id: 'wheelF', g: wh(0.1), at: [0, 0.1, 0.35] }, { id: 'wheelB', g: wh(0.092), at: [0, 0.092, -0.385] },
        { id: 'ribL', g: streamers(), at: [0.225, 0.556, 0.186], mat: 'thin' }, { id: 'ribR', g: streamers(), at: [-0.225, 0.556, 0.186], mat: 'thin' },
      ];
    },
  },

  ride_trike: {
    seat: [0, 0.3, -0.13], float: 0, reach: 0.55, hands: true,
    pose: { ...SIT, legLs: 1.05, legRs: 1.05, legLr: 0.12, legRr: 0.12, armLs: 1.18, armRs: 1.18, armLr: 0.05, armRr: 0.05, lean: 0.06 },
    colors: ['#FF9E8A', '#FFF6E4', '#D9B48A', '#7FD494'],
    thumb: { yaw: 0.85, zoom: 0.92 },
    parts: ([frame, cream, basket, leaf]) => {
      const g = new Geo();
      const dark = shade(frame!, 0.1);
      g.taper([[0, 0.17, -0.27], [0, 0.18, -0.1], [0, 0.24, 0.1], [0, 0.4, 0.2]], () => 0.036, { c: { y: [dark, frame!] } }, 14, 9);
      g.capsule(0.03, 0.3, { at: [0, 0.115, -0.3], rot: [0, 0, Math.PI / 2], c: frame! }, 8);
      // a mudguard over the big wheel and the fork
      g.hoop(0.205, 0.03, { at: [0, 0.165, 0.3], rot: [0, Math.PI / 2, 0], s: [1, 1, 1.7], c: frame! }, 16, 7, Math.PI * 0.62);
      for (const s of [1, -1]) g.taper([[s * 0.028, 0.41, 0.19], [s * 0.066, 0.3, 0.24], [s * 0.07, 0.165, 0.3]], () => 0.018, { c: cream! }, 8, 7);
      g.capsule(0.027, 0.13, { at: [0, 0.45, 0.185], rot: [-0.2, 0, 0], c: cream! }, 8);
      // saddle
      g.ball(1, { at: [0, 0.283, -0.15], s: [0.125, 0.045, 0.14], c: { y: [shade(leaf!, 0.12), leaf!] } }, 16);
      g.capsule(0.024, 0.08, { at: [0, 0.22, -0.15], c: cream! }, 8);
      // handlebar with round grips and its bell
      g.tube([[0.2, 0.53, 0.09], [0.15, 0.545, 0.15], [0, 0.53, 0.185], [-0.15, 0.545, 0.15], [-0.2, 0.53, 0.09]], 0.02, { c: cream! }, 18, 7);
      for (const s of [1, -1]) g.ball(1, { at: [s * 0.2, 0.53, 0.09], s: [0.033, 0.033, 0.045], c: frame! }, 10);
      g.dome(0.04, { at: [0.085, 0.557, 0.168], c: '#FFD25E' }, 12);
      g.ball(0.011, { at: [0.085, 0.601, 0.168], c: '#FFF6E4' }, 6);
      // the basket in front: wicker, a cloth and what was picked on the way
      const bk = new Geo(), wick = shade(basket!, 0.12);
      bk.cyl(0.135, 0.105, 0.13, { at: [0, 0, 0], s: [1.15, 1, 0.8], c: { y: [wick, basket!] } }, 18);
      for (let i = 0; i < 3; i++) bk.ring(0.112 + i * 0.0125, 0.0085, { at: [0, -0.045 + i * 0.045, 0], s: [1.16, 1, 0.82], c: i % 2 ? wick : mix(basket!, '#FFFFFF', 0.25) }, 20, 5);
      bk.ring(0.135, 0.02, { at: [0, 0.066, 0], s: [1.15, 1, 0.8], c: mix(basket!, '#FFFFFF', 0.18) }, 20, 7);
      bk.ball(1, { at: [0, 0.062, 0], s: [0.135, 0.03, 0.093], c: leaf! }, 14);
      flower(bk, [-0.065, 0.12, 0.02], 0.058, '#FFFFFF', '#FFD25E', 0.5); flower(bk, [0.03, 0.135, 0.025], 0.062, '#FF9CC0', '#FFF1A8', 0.55); flower(bk, [0.095, 0.105, -0.015], 0.048, '#C9B4F4', '#FFD25E', 0.3);
      g.merge(bk, { at: [0, 0.455, 0.365], rot: [0.06, 0, 0] });
      const front = new Geo();
      wheel(front, 0.165, 0.085, [0, 0, 0], cream!, frame!, WHITE, 8);
      for (const s of [1, -1]) {
        front.capsule(0.014, 0.06, { at: [s * 0.075, -s * 0.035, 0], c: '#FFD25E' }, 6);
        front.box(0.075, 0.026, 0.055, { at: [s * 0.115, -s * 0.075, 0], c: leaf! }, 0.01);
      }
      const back = new Geo();
      for (const s of [1, -1]) wheel(back, 0.112, 0.08, [s * 0.2, 0, 0], cream!, frame!, WHITE, 6);
      return [{ id: 'body', g }, { id: 'wheelF', g: front, at: [0, 0.165, 0.3] }, { id: 'wheelB', g: back, at: [0, 0.112, -0.3] }];
    },
  },

  ride_donut: {
    seat: [0, 0.155, -0.03], float: 0.02, reach: 0.55,
    pose: { sit: 1, legLs: 1.75, legRs: 1.75, legLr: 0.26, legRr: 0.26, armLr: 1.05, armRr: 1.05, armLs: 0.25, armRs: 0.25, lean: -0.08 },
    colors: ['#F6CF98', '#FF9CC0', '#FFFFFF'],
    thumb: { yaw: 0.35, zoom: 0.96 },
    parts: ([dough, icing, drip]) => {
      const g = new Geo(), R = 0.36, r = 0.158;
      g.ring(R, r, { at: [0, r, 0], s: [1, 0.98, 1], c: { y: [shade(dough!, 0.12), mix(dough!, '#FFFFFF', 0.15)] } }, 40, 18);
      // icing: the top of the same ring a little fatter, its lower rim in soft waves
      const seg = 72, tube = 14, ice = new THREE.BufferGeometry(), pos: number[] = [], idx: number[] = [];
      for (let i = 0; i <= seg; i++) for (let j = 0; j <= tube; j++) {
        const q = (i / seg) * TAU, v = (j / tube) * 2 - 1, wave = 0.16 * Math.sin(q * 7) + 0.09 * Math.sin(q * 4 + 1.3);
        const a = v * (1.38 + wave * (v > 0 ? 1 : 0.6)), rr = r + 0.02 * sat(v, 5);
        const cr = R + Math.sin(a) * rr;
        pos.push(Math.cos(q) * cr, r + Math.cos(a) * rr * 0.98, Math.sin(q) * cr);
      }
      for (let i = 0; i < seg; i++) for (let j = 0; j < tube; j++) { const k = i * (tube + 1) + j; idx.push(k, k + tube + 1, k + 1, k + 1, k + tube + 1, k + tube + 2); }
      ice.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ice.setIndex(idx); ice.computeVertexNormals();
      g.add(ice, { c: { y: [shade(icing!, 0.06), mix(icing!, '#FFFFFF', 0.16)], pow: 1.4 } });
      const cs = ['#FFE27A', '#6FD3D8', drip!, '#C9B4F4', '#7FD494', '#FF9E8A'];
      for (let i = 0; i < 34; i++) {
        const q = i * 2.399, a = -0.75 + ((i * 0.618) % 1) * 1.7, cr = R + Math.sin(a) * (r + 0.02), y = r + Math.cos(a) * (r + 0.02) * 0.98;
        // each sprinkle lies on the icing: up is the way out of the ring
        const up = new THREE.Vector3(Math.cos(q) * Math.sin(a), Math.cos(a), Math.sin(q) * Math.sin(a));
        const t = new THREE.Vector3(-Math.sin(q), 0, Math.cos(q)).applyAxisAngle(up, i * 1.3);
        const m = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(t, up), t, up);
        g.capsule(0.0125, 0.036, { at: [Math.cos(q) * cr, y + 0.002, Math.sin(q) * cr], q: new THREE.Quaternion().setFromRotationMatrix(m), c: cs[i % cs.length]! }, 6);
      }
      // it is a float: the little valve at the back
      g.cyl(0.02, 0.026, 0.04, { at: [0.14, r * 0.95, -(R + r) * 0.93], rot: [-Math.PI / 2, 0, -0.25], c: '#FFF6E4' }, 10);
      g.ball(0.024, { at: [0.145, r * 0.95, -(R + r) * 0.93 - 0.024], c: '#6FD3D8' }, 8);
      return [{ id: 'body', g }];
    },
  },

  ride_leaf: {
    seat: [0, 0.1, -0.06], float: 0.2, reach: 0.6,
    pose: { ...SIT, tail: 0.5, legLr: 0.16, legRr: 0.16, armLr: 0.75, armRr: 0.75, armLs: 0.1, armRs: 0.1 },
    colors: ['#7FD494', '#D6F3A8', '#A8DDF5'],
    thumb: { yaw: 0.6, zoom: 0.94 },
    parts: ([leaf, vein, dew]) => {
      const g = new Geo();
      const wide = (v: number): number => 0.38 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v * 0.98 + 0.02), 2.3)), 0.62) * (1 - 0.13 * v);
      const mid = (u: number, v: number): V3 => {
        const x = u * wide(v), cup = 0.115 * u * u * (1 - 0.3 * v * v);
        // its sides curl up like a boat, the tip behind lifts and the stem climbs in front
        return [x, 0.03 + cup + 0.17 * Math.pow(Math.max(0, -v), 3) + 0.1 * Math.pow(Math.max(0, v), 3) + 0.008 * Math.sin(Math.abs(u) * 9 + v * 14) * Math.abs(u), v * 0.6];
      };
      const l = sheet(20, 46, mid, 0.02, {
        fn: p => {
          const v = p.z / 0.6, u = p.x / Math.max(0.03, wide(v));
          const rib = 1 - smoothstep(0.015, 0.05, Math.abs(p.x));
          const side = Math.abs(((v * 6.2 - Math.abs(u) * 1.7) % 1 + 1) % 1 - 0.5), v2 = smoothstep(0.44, 0.5, side) * 0.75;
          return col(leaf!).clone().lerp(col(shade(leaf!, 0.16)), 0.55 * Math.abs(u)).lerp(col(vein!), Math.max(rib, v2 * (1 - Math.abs(u) * 0.35)));
        },
      }, 5);
      g.add(l.geo, { c: l.c });
      g.taper([[0, 0.12, 0.56], [0, 0.2, 0.66], [0, 0.33, 0.7], [0, 0.42, 0.64], [0, 0.41, 0.56]], t => lerp(0.03, 0.017, t), { c: vein! }, 16, 8);
      const d = new Geo();
      d.turned([[0, -0.115], [0.038, -0.1], [0.052, -0.066], [0.037, -0.03], [0.012, -0.002], [0, 0.006]], { c: { y: [dew!, '#F4FCFF'] }, glow: 0.4 }, 16, 4);
      d.ball(0.013, { at: [0.022, -0.055, 0.037], c: '#FFFFFF', glow: 0.5 }, 6);
      // a drop asleep on the leaf too
      g.ball(1, { at: [0.15, 0.085, 0.24], s: [0.036, 0.028, 0.036], c: { y: [dew!, '#F4FCFF'] } }, 10);
      g.ball(1, { at: [0.105, 0.066, 0.3], s: [0.02, 0.016, 0.02], c: '#EAF8FF' }, 8);
      return [{ id: 'body', g }, { id: 'drop', g: d, at: [0, 0.405, 0.555] }];
    },
  },

  ride_snail: {
    seat: [0, 0.335, 0.055], float: 0, reach: 0.62,
    pose: { ...ASTRIDE, legLs: 0.75, legRs: 0.75, legLr: 0.95, legRr: 0.95, armLs: 1.0, armRs: 1.0 },
    colors: ['#FFE0B0', '#C9B4F4', '#FF9CC0'],
    thumb: { yaw: 0.85, zoom: 0.94 },
    parts: ([body, shell, saddle]) => {
      const g = new Geo(), lo = shade(body!, 0.12);
      // the foot: long, flat under, a frilly skirt, the neck climbing to the head
      const foot = sheet(14, 34, (u, v) => {
        const w = 0.2 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v), 3.2)), 0.5) * (1 + 0.2 * v);
        return [u * w, 0.045 + 0.012 * Math.sin(v * 22) * Math.abs(u), -0.06 + v * 0.55];
      }, 0.045, { fn: p => col(lo).clone().lerp(col(mix(body!, '#FFFFFF', 0.25)), clamp01((p.y - 0.01) * 14)) }, 3);
      g.add(foot.geo, { c: foot.c });
      g.taper([[0, 0.07, -0.42], [0, 0.13, -0.18], [0, 0.17, 0.08], [0, 0.22, 0.28], [0, 0.36, 0.4]], t => lerp(0.1, 0.13, Math.sin(Math.min(1, t * 1.25) * Math.PI / 2)), { c: { y: [lo, body!] } }, 18, 14);
      g.ball(1, { at: [0, 0.42, 0.43], s: [0.165, 0.15, 0.15], c: { y: [body!, mix(body!, '#FFFFFF', 0.28)] } }, 20);
      face(g, { at: [0, 0.415, 0.576], pitch: 0.06, k: 1.05, gap: 0.072 });
      // the shell: a fat turned spiral, the same on both sides
      const S: V3 = [0, 0.335, -0.28], sh = new Geo();
      sh.ball(1, { s: [0.17, 0.265, 0.265], c: { y: [shade(shell!, 0.12), mix(shell!, '#FFFFFF', 0.12)] } }, 26);
      for (const s of [1, -1]) {
        const path: V3[] = [];
        for (let i = 0; i <= 26; i++) { const q = i * 0.42, r = 0.232 * (1 - i / 27.5); path.push([s * (0.075 + 0.115 * (i / 26)), Math.cos(q + 2.4) * r, Math.sin(q + 2.4) * r]); }
        sh.taper(path, t => lerp(0.036, 0.024, t), { c: '#FFF6E4' }, 64, 7);
      }
      g.merge(sh, { at: S, rot: [-0.12, 0, 0] });
      // turbo: two little golden pipes, and a star so everybody knows
      for (const s of [1, -1]) {
        g.taper([[s * 0.13, 0.17, -0.3], [s * 0.165, 0.17, -0.42], [s * 0.17, 0.2, -0.53]], t => lerp(0.03, 0.043, t), { c: '#FFD25E' }, 8, 10, false);
        g.ring(0.041, 0.013, { at: [s * 0.17, 0.2, -0.53], rot: [Math.PI / 2 - 0.25, 0, 0], c: '#FFF1A8' }, 14, 6);
        g.ball(0.036, { at: [s * 0.17, 0.198, -0.522], c: '#F2A65C' }, 8);
      }
      g.star(0.07, 0.03, { at: [0, 0.6, -0.36], rot: [-0.5, 0, 0], c: '#FFD25E', glow: 0.5 });
      // the saddle with its blanket
      const cloth = sheet(12, 10, (u, v) => { const q = u * 1.5; return [Math.sin(q) * 0.175, 0.15 + Math.cos(q) * 0.158, 0.05 + v * 0.13]; }, 0.013, { fn: p => col(Math.abs(p.z - 0.05) > 0.1 ? '#FFF6E4' : saddle!).clone() }, 6);
      g.add(cloth.geo, { c: cloth.c });
      g.ball(1, { at: [0, 0.325, 0.045], s: [0.105, 0.03, 0.11], c: { y: [shade(saddle!, 0.12), saddle!] } }, 16);
      const feeler = (s: number): Geo => {
        const f = new Geo();
        f.taper([[0, 0, 0], [s * 0.02, 0.07, 0.012], [s * 0.045, 0.14, 0.03]], t => lerp(0.02, 0.014, t), { c: body! }, 8, 7);
        f.ball(0.034, { at: [s * 0.047, 0.155, 0.032], c: { y: [saddle!, mix(saddle!, '#FFFFFF', 0.35)] } }, 10);
        return f;
      };
      return [{ id: 'body', g }, { id: 'feelL', g: feeler(1), at: [0.062, 0.54, 0.42] }, { id: 'feelR', g: feeler(-1), at: [-0.062, 0.54, 0.42] }];
    },
  },

  ride_carpet: {
    seat: [0, 0.092, -0.06], float: 0.3, reach: 0.6,
    // cross-legged, paws on the knees
    pose: { sit: 1, legLs: 1.5, legRs: 1.5, legLr: -0.42, legRr: -0.42, tail: 0.25, armLr: 0.42, armRr: 0.42, armLs: 0.55, armRs: 0.55, lean: 0.02 },
    colors: ['#9B84DC', '#FFD25E', '#FF9CC0'],
    thumb: { yaw: 0.6, zoom: 0.9 },
    parts: ([cloth, gold, heart]) => {
      const g = new Geo(), W = 0.36, L = 0.54;
      const s = sheet(24, 36, (u, v) => [u * W, 0.03, v * L], 0.02, {
        fn: p => {
          const u = Math.abs(p.x) / W, v = Math.abs(p.z) / L, rim = Math.max(u, 1 - (1 - v) * (L / W));
          if (rim > 0.93) return col(gold!).clone();
          if (rim > 0.79) return col(mix(cloth!, '#FFFFFF', 0.06)).clone();
          if (rim > 0.7) return col('#FFF6E4').clone();
          const d = u * W / 0.2 + v * L / 0.3;
          if (d < 0.38) return col('#FFF6E4').clone();
          if (d < 0.72) return col(heart!).clone();
          if (d < 0.92) return col(gold!).clone();
          return col(shade(cloth!, 0.04)).clone();
        },
      }, 10);
      g.add(s.geo, { c: s.c });
      for (const e of [1, -1]) for (let i = 0; i < 7; i++) {
        const x = (i / 6 - 0.5) * 2 * (W - 0.035), z = e * (L + 0.012);
        g.ball(0.018, { at: [x, 0.03, z], c: gold! }, 7);
        g.cone(0.024, 0.075, { at: [x, 0.024, z + e * 0.044], rot: [-e * (Math.PI / 2 + 0.12), 0, 0], c: i % 2 ? heart! : gold! }, 7);
      }
      return [{ id: 'body', g, mat: 'soft' }];
    },
  },

  ride_bee: {
    seat: [0, 0.545, -0.05], float: 0.16, reach: 0.55,
    pose: { ...ASTRIDE, legLs: 0.8, legRs: 0.8, legLr: 0.95, legRr: 0.95, armLs: 0.95, armRs: 0.95 },
    colors: ['#FFD25E', '#7A5548', '#EAF6FF'],
    thumb: { yaw: 0.75, zoom: 0.94 },
    parts: ([honey, stripe, wing]) => {
      const g = new Geo(), a = 0.285, b = 0.265, L = 0.36;
      g.ball(1, {
        at: [0, 0.29, -0.04], s: [a, b, L], fuzz: p => 1.5 * (p.y > 0.47 ? 0.5 : 1),
        c: { fn: (p, _n) => {
          const v = (p.z + 0.04) / L, band = Math.min(Math.abs(v - 0.2), Math.abs(v + 0.32));
          const k = smoothstep(0.17, 0.1, band);
          return col(shade(honey!, 0.1)).clone().lerp(col(mix(honey!, '#FFFFFF', 0.12)), clamp01((p.y - 0.05) * 2.2)).lerp(col(stripe!), k);
        } },
      }, 40);
      // a fluffy cream collar and a round head with a big smile
      g.ball(1, { at: [0, 0.32, 0.235], s: [0.2, 0.19, 0.1], c: '#FFF6E4', fuzz: 1.4 }, 22);
      g.ball(1, { at: [0, 0.335, 0.36], s: [0.178, 0.168, 0.15], c: { y: [honey!, mix(honey!, '#FFFFFF', 0.3)] }, fuzz: p => (p.z > 0.42 ? 0.15 : 0.7) }, 24);
      face(g, { at: [0, 0.335, 0.508], k: 1.12, gap: 0.078 });
      for (const s of [1, -1]) {
        g.taper([[s * 0.055, 0.475, 0.38], [s * 0.085, 0.56, 0.4], [s * 0.12, 0.6, 0.44]], () => 0.0135, { c: stripe! }, 8, 6);
        g.ball(0.031, { at: [s * 0.122, 0.606, 0.446], c: '#FF9CC0' }, 9);
        // six short dangling feet
        for (const z of [0.15, 0.01, -0.13]) g.capsule(0.027, 0.06, { at: [s * 0.13, 0.045, z], rot: [0.25, 0, s * 0.35], c: stripe! }, 7);
      }
      // instead of a sting, a soft round tuft
      g.ball(0.055, { at: [0, 0.27, -0.41], c: '#FFF6E4', fuzz: 1.3 }, 12);
      const w = (s: number): Geo => {
        const f = new Geo();
        for (const [L2, W2, yaw, z] of [[0.36, 0.125, 0.18, 0.02], [0.25, 0.09, -0.5, -0.05]] as const) {
          const p = sheet(8, 14, (u, v) => { const t = (v + 1) / 2, w0 = W2 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v * 0.92 - 0.08), 2.4)), 0.6); const x = t * L2, z0 = u * w0; return [s * (x * Math.cos(yaw) - z0 * Math.sin(yaw) * 0.3), 0.04 * t, z + x * Math.sin(yaw) + z0]; }, 0.009,
            { fn: q => col(wing!).clone().lerp(col('#B9DDF7'), clamp01(1 - Math.abs(q.x) * 2.6)) }, 4);
          if (s < 0) p.geo.index!.array.reverse();
          p.geo.computeVertexNormals();
          f.add(p.geo, { c: p.c, glow: 0.15 });
        }
        return f;
      };
      return [{ id: 'body', g, mat: 'fur' }, { id: 'wingL', g: w(1), at: [0.13, 0.5, -0.2], mat: 'thin' }, { id: 'wingR', g: w(-1), at: [-0.13, 0.5, -0.2], mat: 'thin' }];
    },
  },

  ride_cloud: {
    seat: [0, 0.345, -0.05], float: 0.24, reach: 0.58,
    pose: { ...SIT, legLs: 1.25, legRs: 1.25, armLr: 0.6, armRr: 0.6, armLs: 0.15, armRs: 0.15 },
    colors: ['#FFFFFF', '#C6DBF8', '#FFB3CC'],
    thumb: { yaw: 0.42, zoom: 0.94 },
    parts: ([top, low, blush]) => {
      const g = new Geo(), paint: Paint = { fn: p => col(low!).clone().lerp(col(top!), smoothstep(0.0, 0.26, p.y)) };
      for (const [x, y, z, r] of [
        [0, 0.17, 0.1, 0.235], [0.27, 0.15, 0.02, 0.17], [-0.27, 0.15, 0.0, 0.18], [0.17, 0.16, -0.21, 0.185], [-0.16, 0.17, -0.22, 0.18], [0, 0.18, -0.06, 0.22],
        [0.4, 0.12, -0.06, 0.105], [-0.41, 0.12, -0.05, 0.115], [0.02, 0.15, -0.36, 0.14], [0.19, 0.13, 0.17, 0.15], [-0.2, 0.13, 0.17, 0.15], [0, 0.26, -0.3, 0.13],
      ] as const) g.ball(r, { at: [x, y, z], s: [1, 0.82, 1], c: paint }, 20);
      // fast asleep, and happy about it
      face(g, { at: [0, 0.175, 0.333], pitch: 0.05, k: 1.3, gap: 0.085, asleep: true, blush: blush! });
      return [{ id: 'body', g, mat: 'plush' }];
    },
  },

  ride_moon: {
    seat: [0, 0.335, -0.09], float: 0.26, reach: 0.6,
    pose: { ...SIT, wag: 0.85, tail: 0.3, legLs: 1.75, legRs: 1.75, armLr: 0.5, armRr: 0.5, armLs: 0.45, armRs: 0.45, lean: -0.08 },
    colors: ['#FFE27A', '#FFF6D2', '#C9B4F4'],
    thumb: { yaw: 1.0, zoom: 0.9 },
    parts: ([moon, light, ribbon]) => {
      const g = new Geo(), R = 0.43, C = 0.56, path: V3[] = [], N = 24;
      // a fat crescent lying on its back: it goes down from the front horn and up to the one behind
      for (let i = 0; i <= N; i++) { const q = lerp(-2.05, 2.05, i / N); path.push([0, C - Math.cos(q) * R, -Math.sin(q) * R * 1.12]); }
      const fat = (t: number): number => 0.012 + 0.148 * Math.pow(Math.sin(clamp01(t) * Math.PI), 0.85);
      g.taper(path, fat, { s: [1.18, 1, 1], c: { fn: p => col(shade(moon!, 0.1)).clone().lerp(col(moon!), smoothstep(0.0, 0.2, p.y)).lerp(col(light!), 0.75 * smoothstep(0.22, 0.75, p.y)) }, glow: 0.55 }, 44, 18);
      // round craters on both flanks
      for (const s of [1, -1]) for (const [q, r, o] of [[-0.75, 0.034, 0], [-0.32, 0.022, 0.03], [0.5, 0.03, -0.02], [0.95, 0.021, 0.02]] as const) {
        const t = (q + 2.05) / 4.1, w = fat(t) * 1.18;
        g.ball(1, { at: [s * w * 0.965, C - Math.cos(q) * (R + o), -Math.sin(q) * (R + o) * 1.12], s: [0.012, r, r], c: light!, glow: 0.6 }, 10);
      }
      // its face looks ahead, half asleep
      { const q = -0.86, y = C - Math.cos(q) * (R + 0.128), z = -Math.sin(q) * (R + 0.128) * 1.12; face(g, { at: [0, y + 0.004, z - 0.022], pitch: -0.62, k: 0.98, gap: 0.066, asleep: true, blush: '#FFB3A0' }); }
      // a soft cushion in the curve
      g.ball(1, { at: [0, 0.29, -0.02], s: [0.15, 0.04, 0.155], c: { y: [shade(ribbon!, 0.12), ribbon!] } }, 16);
      const star = new Geo();
      star.capsule(0.006, 0.09, { at: [0, -0.05, 0], c: ribbon! }, 5);
      star.star(0.068, 0.034, { at: [0, -0.15, 0], c: { y: ['#FFD25E', '#FFF1A8'] }, glow: 1 });
      const tip = path[0]!;
      return [{ id: 'body', g }, { id: 'star', g: star, at: [0, tip[1], tip[2] - 0.0] }];
    },
  },

  // the last prize of the Pasaporte de inglés: a suitcase that has seen the whole world, and grew wings
  ride_suitcase: {
    seat: [0, 0.432, -0.07], float: 0.2, reach: 0.58,
    pose: { ...ASTRIDE, legLs: 0.5, legRs: 0.5, legLr: 0.42, legRr: 0.42, armLs: 0.62, armRs: 0.62, armLr: -0.1, armRr: -0.1, lean: 0.1 },
    colors: ['#FF8E7E', '#A8643F', '#FFFDF8', '#7C6BD6'],
    thumb: { yaw: 0.86, zoom: 0.74 },
    parts: ([body, hide, plume, tag]) => {
      const g = new Geo(), W = 0.66, H = 0.35, D = 0.225, Y = 0.04 + H / 2, GOLD = '#FFD25E';
      // it stands on its long side and goes ahead with its narrow one: the rider sits astride, holding on to the handle
      const c = suitcase(W, H, D, { body: body!, leather: hide!, gold: GOLD }, { belts: 0.3, handle: false });
      const show = [['plane', 0.0, 0.074, 0.056, 0.14], ['hi', -0.082, -0.075, 0.05, -0.14], ['sun', 0.074, -0.066, 0.052, 0.1], ['star', -0.268, -0.03, 0.036, 0.2], ['heart', 0.266, -0.04, 0.036, -0.2]] as const;
      const face1 = new Geo(), face2 = new Geo();
      stick(face1, D / 2 + 0.0005, show); stick(face2, D / 2 + 0.0005, [['flag', -0.01, 0.076, 0.056, 0.1], ['heart', 0.078, -0.07, 0.05, 0.16], ['star', -0.078, -0.07, 0.05, -0.1], ['plane', 0.268, -0.03, 0.036, 0.3], ['sun', -0.266, -0.036, 0.036, 0]]);
      c.merge(face1); c.merge(face2, { rot: [0, Math.PI, 0] });
      g.merge(c, { at: [0, Y, 0], rot: [0, Math.PI / 2, 0] });
      for (const x of [-1, 1]) for (const z of [-1, 1]) g.ball(0.022, { at: [x * D * 0.3, 0.036, z * W * 0.38], s: [1, 0.8, 1], c: GOLD }, 10);
      // a folded blanket for a saddle, with its stripes
      const blanket = '#FFF1DC';
      g.box(D + 0.05, 0.042, 0.25, { at: [0, 0.04 + H + 0.016, -0.075], c: { y: [shade(blanket, 0.1), lighten(blanket, 0.2)] } }, 0.02);
      for (const s of [1, -1]) g.box(0.026, 0.105, 0.24, { at: [s * (D / 2 + 0.02), 0.04 + H - 0.028, -0.075], rot: [0, 0, s * 0.06], c: { y: [shade(blanket, 0.12), blanket] } }, 0.0125);
      for (const z of [-0.165, 0.015]) { g.box(D + 0.056, 0.047, 0.022, { at: [0, 0.04 + H + 0.016, z], c: '#F56F9A' }, 0.009); for (const s of [1, -1]) g.box(0.032, 0.108, 0.022, { at: [s * (D / 2 + 0.02), 0.04 + H - 0.028, z], rot: [0, 0, s * 0.06], c: '#F56F9A' }, 0.009); }
      // the handle, across, where the rider's paws are
      const hy = 0.04 + H, hz = 0.135;
      g.tube([[-0.082, hy, hz], [-0.08, hy + 0.05, hz], [0, hy + 0.078, hz + 0.004], [0.08, hy + 0.05, hz], [0.082, hy, hz]], 0.0175, { c: { y: [shade(hide!, 0.12), lighten(hide!, 0.14)] } }, 26, 10);
      for (const s of [1, -1]) g.box(0.036, 0.022, 0.052, { at: [s * 0.081, hy + 0.007, hz], c: GOLD }, 0.007);
      // who it is: a friendly face in front, under a small golden lock
      face(g, { at: [0, Y + 0.016, W / 2 + 0.0075], k: 0.84, gap: 0.054 });
      g.box(0.044, 0.026, 0.02, { at: [0, Y + 0.112, W / 2 + 0.006], c: { y: [shade(GOLD, 0.14), lighten(GOLD, 0.14)] } }, 0.007);
      // its propeller at the back
      g.cyl(0.03, 0.04, 0.04, { at: [0, Y + 0.02, -W / 2 - 0.018], rot: [-Math.PI / 2, 0, 0], c: { y: [shade(GOLD, 0.2), GOLD] } }, 14);
      const prop = new Geo();
      for (let i = 0; i < 3; i++) { const b = new Geo(); b.taper([[0, 0.02, 0], [0.012, 0.08, 0.004], [0.004, 0.155, 0]], t => 0.014 + 0.026 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.8)), { s: [1, 1, 0.34], c: { y: [shade(plume!, 0.1), plume!] } }, 9, 10); prop.merge(b, { rot: [0, 0, (i / 3) * TAU] }); }
      prop.ball(0.03, { at: [0, 0, -0.008], s: [1, 1, 0.9], c: { y: [shade(tag!, 0.1), lighten(tag!, 0.14)] } }, 12);
      // wings of big soft feathers, one row over the other
      const wing = (s: 1 | -1): Geo => {
        const w = new Geo(), tip = mix(plume!, tag!, 0.3);
        const feather = (a: number, len: number, wide: number, x0: number, z0: number, y: number): void => {
          const dx = Math.cos(a), dz = -Math.sin(a), P = (t: number, up: number): V3 => [s * (x0 + dx * len * t), y + up, z0 + dz * len * t];
          w.blade([P(0, 0), P(0.35, 0.02), P(0.72, 0.016), P(1, -0.012)], t => wide * Math.pow(Math.sin(Math.PI * clamp01(0.16 + t * 0.8)), 0.62), 0.017,
            { c: { fn: p => { const t = clamp01(((s * p.x - x0) * dx + (p.z - z0) * dz) / len); return col(plume!).clone().lerp(col(tip), smoothstep(0.45, 1, t) * 0.75); } } }, 9);
        };
        for (const [a, len, z0, y] of [[0.02, 0.43, 0.075, 0.012], [0.2, 0.42, 0.04, 0.006], [0.4, 0.38, 0.0, 0], [0.62, 0.32, -0.035, -0.006], [0.86, 0.25, -0.065, -0.012]] as const) feather(a, len, 0.062, 0.02, z0, y);
        for (const [a, len, z0, y] of [[0.05, 0.27, 0.07, 0.03], [0.28, 0.25, 0.03, 0.025], [0.54, 0.21, -0.01, 0.02], [0.84, 0.16, -0.045, 0.014]] as const) feather(a, len, 0.054, 0.012, z0, y);
        // the arm of the wing, plump in front
        w.taper([[0, 0.02, 0.06], [s * 0.13, 0.045, 0.098], [s * 0.27, 0.04, 0.094], [s * 0.36, 0.022, 0.078]], t => 0.036 - 0.018 * t, { c: { y: [shade(plume!, 0.08), plume!] } }, 12, 10);
        w.ball(0.045, { at: [0, 0.012, 0.03], s: [0.7, 1, 1.5], c: plume! }, 12);
        return w;
      };
      const hang = new Geo();
      hang.tube([[0, 0, 0], [0.002, -0.03, 0.004], [0, -0.052, 0]], 0.0055, { c: hide! }, 6, 6);
      hang.merge(luggageTag(tag!, GOLD), { at: [0, -0.062, 0.004], s: 1.02 });
      return [{ id: 'body', g }, { id: 'wingL', g: wing(1), at: [0.108, 0.335, -0.165] }, { id: 'wingR', g: wing(-1), at: [-0.108, 0.335, -0.165] }, { id: 'prop', g: prop, at: [0, Y + 0.02, -W / 2 - 0.044] }, { id: 'tag', g: hang, at: [0.128, hy + 0.004, hz + 0.052] }];
    },
  },
};

export const isRide = (model: string | undefined): model is RideId => !!model && Object.prototype.hasOwnProperty.call(RIDES, model);

/** Colours of a ride: the ones given, its own where one is missing. */
export const rideColors = (id: RideId, given?: readonly string[]): string[] => RIDES[id].colors.map((c, i) => given?.[i] ?? c);

/** The whole ride at rest as one ordinary model: the shop's picture, a gallery. */
function whole(id: RideId) {
  return (p: Record<string, string | number | boolean | undefined>): Model => {
    const spec = RIDES[id], g = new Geo();
    for (const part of spec.parts(spec.colors.map((c, i) => str(p, 'c' + i, c)))) g.merge(part.g, part.at ? { at: part.at } : undefined);
    return { soft: g, ...(spec.thumb ? { thumb: spec.thumb } : {}) };
  };
}
defineModels(Object.fromEntries((Object.keys(RIDES) as RideId[]).map(id => [id, whole(id)])));
