/**
 * World effects: particle bursts (confetti, hearts, stars, puffs), floating quest markers,
 * tap ring / target highlight, butterflies by day and fireflies by night.
 * Everything is instanced: a handful of draw calls no matter how much is on screen.
 */
import * as THREE from 'three';
import { Geo } from '../kit/geo';
import { FX, softMaterial } from '../kit/material';
import { TAU, clamp01, hash01 } from '../kit/math';
import type { CelebrateKind, MarkerKind } from '../api';

type Shape = 'rect' | 'heart' | 'star' | 'puff' | 'streak' | 'leaf' | 'note';
const CAP: Record<Shape, number> = { rect: 240, heart: 48, star: 110, puff: 70, streak: 40, leaf: 30, note: 30 };
const PARTY = ['#FF9CC0', '#FFE27A', '#B6ECC4', '#A8DDF5', '#C9B4F4', '#FF9E8A', '#FFFFFF'];

interface Part {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  rx: number; ry: number; rz: number; wx: number; wy: number; wz: number;
  life: number; max: number; size: number; grav: number; drag: number; flutter: number; grow: number; floor: number;
  c: string;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const rand = (a: number, b: number): number => a + Math.random() * (b - a);

function whiteGeo(build: (g: Geo) => void): THREE.BufferGeometry { const g = new Geo(); build(g); return g.build(); }

export class Particles {
  readonly group = new THREE.Group();
  private sets = {} as Record<Shape, { mesh: THREE.InstancedMesh; list: Part[] }>;

  constructor() {
    const mat = softMaterial({ wrap: 0.5, selfGlow: 0.45, side: THREE.DoubleSide });
    const geos: Record<Shape, THREE.BufferGeometry> = {
      rect: whiteGeo(g => g.box(0.1, 0.012, 0.06, { c: '#FFFFFF' }, 0)),
      heart: whiteGeo(g => g.heart(0.2, 0.06, { c: '#FFFFFF' })),
      star: whiteGeo(g => g.star(0.11, 0.045, { c: '#FFFFFF' })),
      puff: whiteGeo(g => g.ball(0.1, { c: '#FFFFFF' }, 8)),
      streak: whiteGeo(g => g.ball(1, { s: [0.3, 0.012, 0.016], c: '#FFFFFF' }, 8)),
      leaf: whiteGeo(g => g.blade([[-0.075, 0, 0], [-0.03, 0.012, 0], [0.03, 0.012, 0], [0.085, -0.006, 0]], t => 0.036 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)), 0.006, { c: '#FFFFFF' }, 6)),
      note: whiteGeo(g => { g.ball(0.055, { at: [-0.03, -0.09, 0], rot: [0, 0, 0.4], s: [1.25, 0.9, 0.5], c: '#FFFFFF' }, 12); g.cyl(0.011, 0.011, 0.21, { at: [0.028, 0.0, 0], c: '#FFFFFF' }, 6); g.blade([[0.024, 0.1, 0], [0.07, 0.066, 0], [0.095, 0.02, 0], [0.08, -0.03, 0]], t => 0.03 * (1 - 0.8 * t), 0.012, { c: '#FFFFFF' }, 6); }),
    };
    for (const k of Object.keys(geos) as Shape[]) {
      const mesh = new THREE.InstancedMesh(geos[k], mat, CAP[k]);
      mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.setColorAt(0, _c.set('#FFFFFF'));
      this.sets[k] = { mesh, list: [] };
      this.group.add(mesh);
    }
  }

  private add(shape: Shape, color: string, p: Partial<Omit<Part, 'c'>> & { x: number; y: number; z: number }): void {
    const set = this.sets[shape];
    if (set.list.length >= CAP[shape]) set.list.shift();
    const part: Part = {
      vx: 0, vy: 0, vz: 0, rx: rand(0, TAU), ry: rand(0, TAU), rz: rand(0, TAU), wx: 0, wy: 0, wz: 0,
      life: 0, max: 1, size: 1, grav: -9, drag: 1, flutter: 0, grow: 0.12, floor: -100, c: color, ...p,
    };
    set.list.push(part);
  }

  update(dt: number): void {
    for (const k of Object.keys(this.sets) as Shape[]) {
      const { mesh, list } = this.sets[k];
      if (!list.length) { if (mesh.count) mesh.count = 0; continue; }
      let n = 0;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        p.life += dt;
        if (p.life >= p.max) continue;
        const dragK = Math.exp(-p.drag * dt);
        p.vx *= dragK; p.vz *= dragK; p.vy = p.vy * (p.grav < 0 ? Math.exp(-p.drag * 0.35 * dt) : dragK) + p.grav * dt;
        if (p.flutter) { p.vx += Math.sin(p.life * 9 + p.rx) * p.flutter * dt; p.vz += Math.cos(p.life * 7 + p.rz) * p.flutter * dt; if (p.vy < -1.6) p.vy = -1.6; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < p.floor) { p.y = p.floor; p.vy = 0; p.vx *= 0.6; p.vz *= 0.6; p.wx *= 0.5; p.wz *= 0.5; }
        p.rx += p.wx * dt; p.ry += p.wy * dt; p.rz += p.wz * dt;
        const t = p.life / p.max;
        const sc = p.size * Math.min(1, p.life / p.grow) * (t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1);
        _m.compose(_p.set(p.x, p.y, p.z), _q.setFromEuler(_e.set(p.rx, p.ry, p.rz)), _s.setScalar(Math.max(0.0001, sc)));
        mesh.setMatrixAt(n, _m);
        mesh.setColorAt(n, _c.set(p.c));
        list[n++] = p;
      }
      list.length = n;
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  /** One single piece of any shape (what a ride leaves behind). */
  one(shape: Shape, color: string, p: Partial<Omit<Part, 'c'>> & { x: number; y: number; z: number }): void { this.add(shape, color, p); }

  /** Small dust puff at the feet. */
  puff(x: number, y: number, z: number, color = '#FFF6E4'): void {
    for (let i = 0; i < 2; i++) this.add('puff', color, { x: x + rand(-0.08, 0.08), y: y + 0.05, z: z + rand(-0.08, 0.08), vx: rand(-0.4, 0.4), vy: rand(0.4, 0.8), vz: rand(-0.4, 0.4), grav: 0.3, drag: 3, max: rand(0.35, 0.5), size: rand(0.6, 1), grow: 0.08 });
  }

  /** Water thrown up by a splash: drops that arc and fall back under `water` (the surface height). */
  spray(x: number, y: number, z: number, n: number, power = 1, water = -100): void {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), sp = rand(0.35, 1.5) * power;
      this.add('puff', i % 3 ? '#FFFFFF' : '#CFF4FF', {
        x: x + Math.cos(a) * 0.05, y, z: z + Math.sin(a) * 0.05, vx: Math.cos(a) * sp, vy: rand(2, 3.6) * Math.sqrt(power), vz: Math.sin(a) * sp,
        grav: -9.5, drag: 0.6, max: rand(0.45, 0.75), size: rand(0.22, 0.42), grow: 0.04, floor: water - 0.25,
      });
    }
  }

  /** Twinkle of little stars (picking something up, a new thing appearing). */
  sparkle(x: number, y: number, z: number, n = 10, color?: string): void {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), sp = rand(1.2, 3);
      this.add('star', color ?? (i % 3 ? '#FFE27A' : '#FFFFFF'), { x, y, z, vx: Math.cos(a) * sp, vy: rand(1.5, 3.6), vz: Math.sin(a) * sp, grav: -5, drag: 2.2, max: rand(0.5, 0.9), size: rand(0.6, 1.2), wy: rand(-6, 6), wz: rand(-6, 6), grow: 0.06 });
    }
  }

  /** One star that hangs in the air a moment, turning: many of them in a row show a way. */
  hang(x: number, y: number, z: number, color: string): void {
    this.add('star', color, { x, y, z, vx: 0, vy: 0.22, vz: 0, grav: 0, drag: 1, max: 1.5, size: rand(1, 1.35), wy: 2.4, wz: rand(-1, 1), grow: 0.14 });
  }

  /** A few hearts floating up (a caress, a favourite food). */
  hearts(x: number, y: number, z: number, n = 2, spread = 0.12): void {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), r = rand(0, spread);
      this.add('heart', i % 2 ? '#FFB8D2' : '#FF8FB4', { x: x + Math.cos(a) * r, y: y + rand(-0.03, 0.05), z: z + Math.sin(a) * r, vx: Math.cos(a) * 0.16, vy: rand(0.45, 0.8), vz: Math.sin(a) * 0.16, grav: 0.15, drag: 1.4, flutter: 0.9, max: rand(0.9, 1.3), size: rand(0.42, 0.62), rx: 0, ry: 0, rz: rand(-0.3, 0.3), grow: 0.16 });
    }
  }

  /** Soap bubbles drifting up (a bath). */
  bubbles(x: number, y: number, z: number, n = 5, spread = 0.2): void {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), r = rand(0.02, spread);
      this.add('puff', i % 3 ? '#FFFFFF' : '#D8F4FF', { x: x + Math.cos(a) * r, y: y + rand(-0.06, 0.1), z: z + Math.sin(a) * r, vx: Math.cos(a) * rand(0.1, 0.5), vy: rand(0.35, 0.9), vz: Math.sin(a) * rand(0.1, 0.5), grav: 0.25, drag: 1.6, flutter: 0.7, max: rand(0.7, 1.4), size: rand(0.22, 0.55), grow: 0.1 });
    }
  }

  /** Drops falling from a height onto `floor` (the rinse cloud). */
  rain(x: number, y: number, z: number, n: number, floor: number, spread = 0.2): void {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), r = Math.sqrt(Math.random()) * spread;
      this.add('puff', i % 2 ? '#BFEBFF' : '#E6F8FF', { x: x + Math.cos(a) * r, y: y + rand(-0.04, 0.04), z: z + Math.sin(a) * r, vy: rand(-1.4, -0.8), grav: -7, drag: 0.2, max: rand(0.4, 0.6), size: rand(0.16, 0.26), grow: 0.03, floor });
    }
  }

  /** A streak of air left behind by somebody very fast; (vx, vz) = where it blows. */
  wind(x: number, y: number, z: number, vx: number, vz: number): void {
    const yaw = Math.atan2(-vz, vx);
    for (let i = 0; i < 2; i++) {
      this.add('streak', i ? '#FFFFFF' : '#BFE9FF', {
        x: x + rand(-0.26, 0.26), y: y + rand(-0.12, 0.22), z: z + rand(-0.26, 0.26), vx: vx * 0.1, vy: 0.03, vz: vz * 0.1,
        rx: 0, ry: yaw, rz: 0, grav: 0, drag: 0.6, max: rand(0.4, 0.7), size: rand(0.8, 1.7), grow: 0.05,
      });
    }
  }

  /** Crumbs hopping out of a bowl (a meal). */
  crumbs(x: number, y: number, z: number, n: number, color: string): void {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), sp = rand(0.25, 0.8);
      this.add('puff', color, { x, y, z, vx: Math.cos(a) * sp, vy: rand(1, 1.9), vz: Math.sin(a) * sp, grav: -7, drag: 0.8, max: rand(0.4, 0.6), size: rand(0.13, 0.22), grow: 0.02, floor: y - 0.06 });
    }
  }

  /** Leaves falling from a shaken tree. */
  leaves(x: number, y: number, z: number, floor: number, color = '#7FD494'): void {
    for (let i = 0; i < 16; i++) {
      const a = rand(0, TAU), r = rand(0.2, 1.1);
      this.add('rect', i % 4 ? color : '#B6ECC4', { x: x + Math.cos(a) * r, y: y + rand(-0.3, 0.5), z: z + Math.sin(a) * r, vx: Math.cos(a) * rand(0.3, 1.2), vy: rand(0.2, 1.4), vz: Math.sin(a) * rand(0.3, 1.2), grav: -3.2, drag: 1.4, flutter: 5, max: rand(1.4, 2.2), size: rand(0.9, 1.4), wx: rand(-5, 5), wy: rand(-5, 5), wz: rand(-5, 5), floor: floor + 0.02 });
    }
  }

  burst(kind: CelebrateKind, x: number, y: number, z: number, floor: number): void {
    const confetti = (n: number): void => {
      for (let i = 0; i < n; i++) {
        const a = rand(0, TAU), sp = rand(1.2, 4.8);
        this.add('rect', PARTY[i % PARTY.length], { x: x + Math.cos(a) * 0.2, y: y + 1.1, z: z + Math.sin(a) * 0.2, vx: Math.cos(a) * sp, vy: rand(4.5, 8.5), vz: Math.sin(a) * sp * 0.8, grav: -10, drag: 1.5, flutter: 6, max: rand(1.8, 3), size: rand(0.8, 1.35), wx: rand(-9, 9), wy: rand(-9, 9), wz: rand(-9, 9), floor: floor + 0.015 });
      }
    };
    const stars = (n: number, up: [number, number], out: [number, number], colors: string[]): void => {
      for (let i = 0; i < n; i++) {
        const a = rand(0, TAU), sp = rand(out[0], out[1]);
        this.add('star', colors[i % colors.length], { x: x + Math.cos(a) * 0.25, y: y + 0.8, z: z + Math.sin(a) * 0.25, vx: Math.cos(a) * sp, vy: rand(up[0], up[1]), vz: Math.sin(a) * sp, grav: -8, drag: 1.2, max: rand(1, 1.7), size: rand(0.9, 1.9), wy: rand(-7, 7), wz: rand(-7, 7), floor: floor + 0.03 });
      }
    };
    if (kind === 'confetti') confetti(120);
    else if (kind === 'hearts') {
      for (let i = 0; i < 14; i++) {
        const a = rand(0, TAU), r = rand(0.1, 0.5);
        this.add('heart', i % 3 ? '#FF8FB4' : '#FFB8D2', { x: x + Math.cos(a) * r, y: y + rand(0.7, 1.1), z: z + Math.sin(a) * r, vx: Math.cos(a) * 0.5, vy: rand(1, 2), vz: Math.sin(a) * 0.5, grav: 0.4, drag: 1.2, flutter: 1.5, max: rand(1.3, 2), size: rand(0.6, 1.2), rx: 0, ry: rand(-0.4, 0.4), rz: rand(-0.3, 0.3), wy: rand(-1.5, 1.5), grow: 0.25 });
      }
    } else if (kind === 'sparkle') this.sparkle(x, y + 0.7, z, 18);
    else if (kind === 'stars') stars(26, [5, 8], [0.6, 2.2], ['#FFD25E', '#FFE98A', '#FFFFFF']);
    else { stars(34, [4, 8.5], [0.5, 2.4], ['#FFD25E', '#FFE98A', '#C9B4F4', '#A8DDF5']); confetti(80); }
  }

  dispose(): void { for (const s of Object.values(this.sets)) { s.mesh.geometry.dispose(); s.mesh.dispose(); } }
}

// ───────────────────────── markers ─────────────────────────

const markerGeo = new Map<MarkerKind, THREE.BufferGeometry>();
function buildMarker(kind: MarkerKind): THREE.BufferGeometry {
  let geo = markerGeo.get(kind);
  if (geo) return geo;
  const g = new Geo();
  g.ball(0.23, { s: [1, 1, 0.62], c: { y: ['#F1E9FA', '#FFFFFF'] } }, 20);
  g.cone(0.085, 0.16, { at: [0, -0.27, 0], rot: [Math.PI, 0, 0], c: '#F1E9FA' }, 12);
  const z = 0.13;
  if (kind === 'study') {
    for (const s of [-1, 1]) {
      g.box(0.13, 0.17, 0.035, { at: [s * 0.065, 0, z], rot: [0, -s * 0.32, 0], c: '#7FB8E8' }, 0.012);
      g.box(0.105, 0.14, 0.03, { at: [s * 0.062, 0.004, z + 0.022], rot: [0, -s * 0.32, 0], c: '#FFFFFF' }, 0.008);
    }
  } else if (kind === 'island') {
    g.capsule(0.036, 0.11, { at: [0, 0.04, z + 0.02], c: '#3FAFC0' }, 10);
    g.ball(0.042, { at: [0, -0.12, z + 0.02], c: '#3FAFC0' }, 10);
  } else if (kind === 'life') g.heart(0.26, 0.06, { at: [0, 0, z + 0.01], c: '#FF7FA8' });
  else if (kind === 'mail') {
    g.box(0.26, 0.18, 0.04, { at: [0, 0, z], c: '#FFE27A' }, 0.02);
    g.extrude([[-0.125, 0.085], [0.125, 0.085], [0, -0.02]], 0.03, { at: [0, 0, z + 0.03], c: '#F7B94C' }, 0.008, 2);
  } else if (kind === 'gift') {
    g.box(0.2, 0.16, 0.14, { at: [0, -0.03, z], c: '#FF9E8A' }, 0.03);
    g.box(0.23, 0.06, 0.16, { at: [0, 0.07, z], c: '#FFB8A6' }, 0.02);
    g.box(0.045, 0.24, 0.17, { at: [0, 0, z], c: '#FFE27A' }, 0.01);
    g.ball(0.04, { at: [-0.04, 0.12, z], s: [1.3, 0.8, 1], c: '#FFE27A' }, 8);
    g.ball(0.04, { at: [0.04, 0.12, z], s: [1.3, 0.8, 1], c: '#FFE27A' }, 8);
  } else if (kind === 'party') {
    for (const s of [-1, 1]) g.box(0.07, 0.16, 0.03, { at: [s * 0.05, -0.1, z - 0.004], rot: [0, 0, s * 0.34], c: s < 0 ? '#FF8FA8' : '#FFA9BD' }, 0.012);
    g.cyl(0.118, 0.118, 0.05, { at: [0, 0.035, z + 0.006], rot: [Math.PI / 2, 0, 0], c: '#FFC94F' }, 18);
    g.cyl(0.092, 0.092, 0.05, { at: [0, 0.035, z + 0.016], rot: [Math.PI / 2, 0, 0], c: '#FFE27A' }, 18);
    g.star(0.07, 0.03, { at: [0, 0.035, z + 0.04], c: '#FFFFFF' });
  } else if (kind === 'story') {
    // a small lamp, and the colours it looks for all around
    ['#F2636B', '#FF9A4D', '#FFD54A', '#7BCB6B', '#4FA8E8', '#5560C8', '#A673E0'].forEach((c, i) => {
      const a = Math.PI / 2 + 0.45 - (i / 7) * Math.PI * 2;
      g.ball(0.044, { at: [Math.cos(a) * 0.17, Math.sin(a) * 0.17, z - 0.012], s: [1, 1, 0.6], c }, 10);
    });
    g.ball(0.08, { at: [0, 0.006, z + 0.012], s: [1, 1.05, 0.7], c: { y: ['#FFC94F', '#FFF1B0'] }, glow: 0.5 }, 14);
    g.cyl(0.062, 0.072, 0.03, { at: [0, -0.076, z + 0.012], c: '#8E6BB8' }, 14);
    g.cone(0.076, 0.055, { at: [0, 0.095, z + 0.012], c: '#8E6BB8' }, 14);
  } else if (kind === 'english') {
    // a speech bubble that says "Hi", in the violet of the English lessons
    const violet = '#7C6BD6', deep = '#6553C4';
    g.box(0.31, 0.225, 0.05, { at: [0, 0.016, z + 0.004], c: { y: [deep, '#9384E6'] } }, 0.05);
    g.extrude([[-0.075, 0.02], [0.02, 0.02], [-0.085, -0.075]], 0.044, { at: [-0.01, -0.095, z + 0.002], c: deep }, 0.006, 2);
    const up = 0.016, front = z + 0.034, white = '#FFFFFF';
    for (const s of [-1, 1]) g.capsule(0.0155, 0.092, { at: [-0.052 + s * 0.036, up, front], c: white }, 8);
    g.capsule(0.0145, 0.05, { at: [-0.052, up, front], rot: [0, 0, Math.PI / 2], c: white }, 8);
    g.capsule(0.0155, 0.046, { at: [0.052, up - 0.023, front], c: white }, 8);
    g.ball(0.02, { at: [0.052, up + 0.05, front], c: white }, 10);
  } else g.star(0.15, 0.06, { at: [0, 0, z + 0.01], c: '#FFC94F' });
  geo = g.build();
  markerGeo.set(kind, geo);
  return geo;
}

export interface MarkerAnchor { kind: MarkerKind; pos: () => { x: number; y: number; z: number } | null }

export class Markers {
  readonly group = new THREE.Group();
  private mat = softMaterial({ wrap: 0.5, selfGlow: 0.4 });
  private items: { mesh: THREE.Mesh; anchor: MarkerAnchor; i: number }[] = [];

  set(list: MarkerAnchor[]): void {
    for (const it of this.items) this.group.remove(it.mesh);
    this.items = list.map((anchor, i) => {
      const mesh = new THREE.Mesh(buildMarker(anchor.kind), this.mat);
      mesh.rotation.x = -0.28;
      this.group.add(mesh);
      return { mesh, anchor, i };
    });
  }

  update(t: number): void {
    for (const it of this.items) {
      const p = it.anchor.pos();
      it.mesh.visible = !!p;
      if (!p) continue;
      const k = t * 2.2 + it.i * 1.7;
      it.mesh.position.set(p.x, p.y + 0.12 + Math.abs(Math.sin(k)) * 0.11, p.z);
      it.mesh.rotation.y = Math.sin(k * 0.5) * 0.25;
      const pulse = 1 + Math.max(0, Math.sin(k * 2 + 1)) * 0.04;
      it.mesh.scale.setScalar(pulse);
    }
  }
}

// ───────────────────────── rings ─────────────────────────

/** Tap feedback ring and the soft pulsing ring under the current interaction target. */
export class Rings {
  readonly group = new THREE.Group();
  private tap: THREE.Mesh;
  private target: THREE.Mesh;
  private tapT = 1;
  private targetOn = false;
  private targetK = 0;

  constructor() {
    const mat = softMaterial({ wrap: 0.5, selfGlow: 0.75 });
    const ring = (c: string, r: number, tube: number): THREE.Mesh => {
      const g = new Geo();
      g.ring(r, tube, { s: [1, 0.35, 1], c }, 28, 6);
      const m = new THREE.Mesh(g.build(), mat);
      m.visible = false;
      this.group.add(m);
      return m;
    };
    this.tap = ring('#FFFFFF', 0.4, 0.045);
    this.target = ring('#FFF1A8', 0.62, 0.035);
  }

  tapAt(x: number, y: number, z: number): void { this.tap.position.set(x, y + 0.04, z); this.tapT = 0; this.tap.visible = true; }

  setTarget(p: { x: number; y: number; z: number; r: number } | null): void {
    this.targetOn = !!p;
    if (p) { this.target.position.set(p.x, p.y + 0.05, p.z); this.target.userData.r = p.r; }
  }

  update(dt: number, t: number): void {
    if (this.tapT < 1) {
      this.tapT = Math.min(1, this.tapT + dt * 2.6);
      const k = this.tapT, s = 0.35 + k * 0.9;
      this.tap.scale.set(s, Math.max(0.01, 1 - k), s);
      if (k >= 1) this.tap.visible = false;
    }
    this.targetK = clamp01(this.targetK + (this.targetOn ? dt * 5 : -dt * 5));
    this.target.visible = this.targetK > 0.01;
    if (this.target.visible) {
      const r = ((this.target.userData.r as number) ?? 1) * (1 + Math.sin(t * 3.4) * 0.05);
      this.target.scale.set(r, this.targetK, r);
    }
  }
}

// ───────────────────────── ambient life ─────────────────────────

/** Butterflies by day, fireflies by night. `homes` are places they hover around. */
export class Ambient {
  readonly group = new THREE.Group();
  private wings: THREE.InstancedMesh | null = null;
  private flies: THREE.InstancedMesh | null = null;
  private nB = 0; private nF = 0;
  private homes: { x: number; y: number; z: number }[] = [];
  /** Where a game is played at its table: no wings in front of its camera. */
  hushed: { x: number; z: number; r: number } | null = null;

  constructor(homes: { x: number; y: number; z: number }[], butterflies: number, fireflies: boolean) {
    this.homes = homes.length ? homes : [{ x: 0, y: 1, z: 0 }];
    if (butterflies > 0) {
      const g = new Geo();
      g.ball(1, { at: [0.075, 0, 0.02], s: [0.075, 0.006, 0.062], c: '#FFFFFF' }, 8);
      g.ball(1, { at: [0.06, 0, -0.055], s: [0.05, 0.006, 0.042], c: '#FFFFFF' }, 8);
      this.nB = butterflies;
      this.wings = new THREE.InstancedMesh(g.build(), softMaterial({ wrap: 0.6, side: THREE.DoubleSide, selfGlow: 0.15 }), butterflies * 2);
      this.wings.frustumCulled = false;
      this.wings.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      const cols = ['#FF9CC0', '#FFE27A', '#A8DDF5', '#C9B4F4', '#FFB48A', '#FFFFFF'];
      for (let i = 0; i < butterflies; i++) { _c.set(cols[i % cols.length]); this.wings.setColorAt(i * 2, _c); this.wings.setColorAt(i * 2 + 1, _c); }
      this.group.add(this.wings);
    }
    if (fireflies) {
      const g = new Geo();
      g.ball(0.035, { c: '#FFF6A8' }, 6);
      this.nF = 16;
      this.flies = new THREE.InstancedMesh(g.build(), softMaterial({ wrap: 0.6, selfGlow: 1.6 }), this.nF);
      this.flies.frustumCulled = false;
      this.flies.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(this.flies);
    }
  }

  update(t: number): void {
    const night = FX.uGlow.value;
    if (this.wings) {
      this.wings.visible = night < 0.6;
      if (this.wings.visible) {
        for (let i = 0; i < this.nB; i++) {
          const h = this.homes[i % this.homes.length];
          const a = t * (0.32 + hash01(i) * 0.25) + i * 2.1, r = 1.1 + hash01(i + 9) * 1.6;
          const x = h.x + Math.cos(a) * r + Math.sin(t * 0.9 + i) * 0.4, z = h.z + Math.sin(a * 1.3) * r;
          const y = h.y + 0.55 + Math.sin(t * 1.4 + i * 3) * 0.22 + hash01(i + 3) * 0.5;
          const dx = -Math.sin(a) * r + Math.cos(t * 0.9 + i) * 0.36, dz = Math.cos(a * 1.3) * r * 1.3;
          const yaw = Math.atan2(dx, dz);
          const flap = Math.sin(t * 17 + i * 4) * 0.95 + 0.25, w = this.hushed, big = w ? 1.25 * Math.max(0.0001, clamp01((Math.hypot(x - w.x, z - w.z) - w.r) * 2)) : 1.25;
          for (const s of [1, -1]) {
            // wing geometry points along +x; mirror for the other side, flap around the body axis (z)
            _e.set(0, yaw, s * flap, 'YXZ');
            _m.compose(_p.set(x, y, z), _q.setFromEuler(_e), _s.set(s * big, big, big));
            this.wings.setMatrixAt(i * 2 + (s > 0 ? 0 : 1), _m);
          }
        }
        this.wings.instanceMatrix.needsUpdate = true;
      }
    }
    if (this.flies) {
      this.flies.visible = night > 0.35;
      if (this.flies.visible) {
        for (let i = 0; i < this.nF; i++) {
          const h = this.homes[(i * 3 + 1) % this.homes.length];
          const a = t * (0.2 + hash01(i + 40) * 0.2) + i * 1.3, r = 0.8 + hash01(i + 50) * 2.4;
          const blink = 0.55 + 0.45 * Math.sin(t * (1.6 + hash01(i + 60)) + i * 2.2);
          _m.compose(_p.set(h.x + Math.cos(a) * r, h.y + 0.5 + Math.sin(t * 0.7 + i) * 0.35 + hash01(i + 70) * 0.7, h.z + Math.sin(a * 1.2) * r), _q.identity(), _s.setScalar(Math.max(0.05, blink) * (night > 0.6 ? 1 : (night - 0.35) * 4)));
          this.flies.setMatrixAt(i, _m);
        }
        this.flies.instanceMatrix.needsUpdate = true;
      }
    }
  }

  dispose(): void {
    this.wings?.geometry.dispose(); this.wings?.dispose();
    this.flies?.geometry.dispose(); this.flies?.dispose();
  }
}

// ───────────────────────── snow ─────────────────────────

/** Flakes at full snow, per quality level (calm, never a blizzard). */
export const SNOW_FLAKES = { high: 110, medium: 80, low: 45 } as const;

/**
 * How much snow falls over ground of height `y`, 0..1: none below the rock band, rising smoothly
 * through it, all of it where the ground is snowy (`snowAt` and up).
 */
export function snowAmount(y: number, rockAt: number, snowAt: number): number {
  if (!(snowAt > rockAt)) return y >= snowAt ? 1 : 0;
  const t = clamp01((y - rockAt) / (snowAt - rockAt));
  return t * t * (3 - 2 * t);
}

// the box of air around the player where flakes live (x across, z toward the camera is +)
const SNOW_W = 22, SNOW_D = 16, SNOW_Z0 = -10.5, SNOW_H = 8.5, SNOW_Y0 = -1.5;
const wrap = (v: number, size: number): number => v - Math.floor(v / size) * size;

/**
 * Gentle falling snow high on a mountain: soft round flakes drifting down with a little sway, in a box
 * of air that follows the player. Each flake shows only as much as the ground under it is snowy, so
 * there is none over the meadow and the most at the summit. One instanced mesh, no per-frame
 * allocations; positions are a pure function of time, so a paused world is a still snowfall.
 */
/** Flakes closer to the camera than this vanish, and fade in over the next SNOW_NEAR_FADE units. */
const SNOW_NEAR = 2.2, SNOW_NEAR_FADE = 2.5;

export class Snow {
  readonly group = new THREE.Group();
  private mesh: THREE.InstancedMesh;
  private cap = SNOW_FLAKES.high;

  constructor(private groundAt: (x: number, z: number) => number, private rockAt: number, private snowAt: number) {
    const g = new Geo();
    g.ball(0.06, { c: '#FFFFFF' }, 8);
    this.mesh = new THREE.InstancedMesh(g.build(), softMaterial({ wrap: 0.8, selfGlow: 0.55, rim: 0.6 }), this.cap);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false; this.mesh.receiveShadow = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.group.add(this.mesh);
  }

  /**
   * `px, py, pz`: the player (the box follows); `n`: flakes for the current quality; `cam`: the
   * camera, so flakes right in front of the lens (a close conversation view) shrink away instead
   * of turning into big flat discs.
   */
  update(t: number, px: number, py: number, pz: number, n: number, cam?: { x: number; y: number; z: number }): void {
    const count = Math.min(this.cap, Math.max(0, Math.floor(n)));
    let shown = 0;
    for (let i = 0; i < count; i++) {
      const fall = 0.42 + hash01(i * 3 + 1) * 0.38;
      const sway = 0.18 + hash01(i * 3 + 2) * 0.3, ph = hash01(i + 17) * TAU, sw = 0.5 + hash01(i + 31) * 0.6;
      // world position, wrapped into the box around the player
      const bx = hash01(i * 7 + 5) * SNOW_W + t * 0.12 + Math.sin(t * sw + ph) * sway;
      const bz = hash01(i * 11 + 3) * SNOW_D + Math.cos(t * sw * 0.8 + ph) * sway * 0.6;
      const x = px - SNOW_W / 2 + wrap(bx - px + SNOW_W / 2, SNOW_W);
      const z = pz + SNOW_Z0 + wrap(bz - pz - SNOW_Z0, SNOW_D);
      const h = wrap(hash01(i * 13 + 7) * SNOW_H - t * fall, SNOW_H);
      const y = py + SNOW_Y0 + h;
      const ground = this.groundAt(x, z);
      if (y < ground) continue;
      const amt = snowAmount(ground, this.rockAt, this.snowAt);
      if (amt <= 0.01) continue;
      // soften the box edges and the ground so nothing pops
      const ex = Math.min(x - (px - SNOW_W / 2), px + SNOW_W / 2 - x) / 2;
      const ez = Math.min(z - (pz + SNOW_Z0), pz + SNOW_Z0 + SNOW_D - z) / 2;
      const ey = Math.min(h / 1.2, (SNOW_H - h) / 1.5, (y - ground) / 0.4);
      let k = amt * clamp01(Math.min(ex, ez, ey)) * (0.7 + hash01(i + 53) * 0.6);
      if (cam) k *= clamp01((Math.hypot(x - cam.x, y - cam.y, z - cam.z) - SNOW_NEAR) / SNOW_NEAR_FADE);
      if (k <= 0.02) continue;
      _m.compose(_p.set(x, y, z), _q.identity(), _s.setScalar(k));
      this.mesh.setMatrixAt(shown++, _m);
    }
    this.mesh.count = shown;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose(); this.mesh.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
