/**
 * Don Pulpo (Secretos): a head and eight tentacles that bend for real. Each tentacle is a tube along a
 * curve from the shoulder to a foot, rebuilt every frame (8 × 117 points); boots are ordinary meshes.
 */
import * as THREE from 'three';
import { MAT } from '../kit/material';
import { TAU, clamp01, damp, easeInOut, easeOutBack } from '../kit/math';
import { OCTO, OCTO_IN, bootGeo, octoHead } from '../models/props/secrets';
import { lighten, mix, shade } from '../kit/palette';

const RINGS = 14, SIDES = 9;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _t = new THREE.Vector3(), _s = new THREE.Vector3(), _u = new THREE.Vector3(), _n = new THREE.Vector3();

/** One bending tentacle: a cubic curve p0 → p3, thick at p0. Its inner side (toward `belly`) is pink with suckers. */
export class Tentacle {
  readonly mesh: THREE.Mesh;
  readonly p = [0, 1, 2, 3].map(() => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  /** The side that shows its suckers. */
  readonly belly = new THREE.Vector3(0, -1, 0);
  private pos: THREE.BufferAttribute;
  private nor: THREE.BufferAttribute;

  constructor(public r0 = 0.12, public r1 = 0.05) {
    const g = new THREE.BufferGeometry(), n = (RINGS + 1) * (SIDES + 1) + 1;
    const col = new Float32Array(n * 3), idx: number[] = [], top = lighten(OCTO, 0.12), side = mix(shade(OCTO, 0.1), '#E08FC8', 0.4), inn = new THREE.Color(OCTO_IN), dot = lighten(OCTO_IN, 0.45);
    for (let i = 0; i <= RINGS; i++) for (let j = 0; j <= SIDES; j++) {
      // j = 0 looks away from the belly, the middle of the round is the belly
      const w = 0.5 - 0.5 * Math.cos((j / SIDES) * TAU), c = new THREE.Color();
      if (w > 0.86) c.copy(i % 2 ? dot : inn); else c.copy(top).lerp(side, Math.min(1, w * 1.3));
      col.set([c.r, c.g, c.b], (i * (SIDES + 1) + j) * 3);
      if (i < RINGS && j < SIDES) { const a = i * (SIDES + 1) + j, b = a + SIDES + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
      if (i === RINGS && j < SIDES) { const a = i * (SIDES + 1) + j; idx.push(a, a + 1, n - 1); }
    }
    col.set([top.r, top.g, top.b], (n - 1) * 3);
    g.setAttribute('position', (this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3)));
    g.setAttribute('normal', (this.nor = new THREE.BufferAttribute(new Float32Array(n * 3), 3)));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aFx', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    g.setIndex(idx);
    this.pos.setUsage(THREE.DynamicDrawUsage); this.nor.setUsage(THREE.DynamicDrawUsage);
    this.mesh = new THREE.Mesh(g, MAT.soft);
    this.mesh.frustumCulled = false; this.mesh.castShadow = true;
  }

  /** The point and the direction at `k` (0 … 1) of the curve. */
  at(k: number, out: THREE.Vector3, tan?: THREE.Vector3): void {
    const [a, b, c, d] = this.p, q = 1 - k;
    out.set(0, 0, 0).addScaledVector(a, q * q * q).addScaledVector(b, 3 * q * q * k).addScaledVector(c, 3 * q * k * k).addScaledVector(d, k * k * k);
    tan?.set(0, 0, 0).addScaledVector(_a.subVectors(b, a), 3 * q * q).addScaledVector(_a.subVectors(c, b), 6 * q * k).addScaledVector(_a.subVectors(d, c), 3 * k * k).normalize();
  }

  update(): void {
    const P = this.pos, N = this.nor;
    for (let i = 0; i <= RINGS; i++) {
      const k = i / RINGS;
      this.at(k, _b, _t);
      const r = (this.r0 + (this.r1 - this.r0) * k) * (i === RINGS ? 0.72 : 1);
      _u.copy(this.belly).addScaledVector(_t, -this.belly.dot(_t));
      if (_u.lengthSq() < 1e-4) _u.set(1, 0, 0).addScaledVector(_t, -_t.x);
      _u.normalize().negate(); // away from the belly
      _s.crossVectors(_t, _u);
      for (let j = 0; j <= SIDES; j++) {
        const a = (j / SIDES) * TAU, m = i * (SIDES + 1) + j;
        _n.set(0, 0, 0).addScaledVector(_u, Math.cos(a)).addScaledVector(_s, Math.sin(a));
        N.setXYZ(m, _n.x, _n.y, _n.z);
        P.setXYZ(m, _b.x + _n.x * r, _b.y + _n.y * r, _b.z + _n.z * r);
      }
      if (i === RINGS) { const m = P.count - 1; N.setXYZ(m, _t.x, _t.y, _t.z); P.setXYZ(m, _b.x + _t.x * r * 0.8, _b.y + _t.y * r * 0.8, _b.z + _t.z * r * 0.8); }
    }
    P.needsUpdate = N.needsUpdate = true;
  }

  dispose(): void { this.mesh.geometry.dispose(); }
}

export const bootMesh = (i: number): THREE.Mesh => { const m = new THREE.Mesh(bootGeo(i).build(), MAT.soft); m.castShadow = true; return m; };

/** Beats of his dance: a figure of eight feet, ♩ = 0.24 s. Each row = the feet that hit on that beat. */
const STEPS: readonly (readonly number[])[] = [[0], [4], [1], [5], [0, 7], [], [3, 4], [], [2], [6], [3], [7], [0, 2, 4, 6], [], [1, 3, 5, 7], []];
export const BEAT = 0.24;

/** The whole of him, standing on y = 0, 1.7 tall, looking at +z. */
export class Octopus {
  readonly root = new THREE.Group();
  private body = new THREE.Group();
  private heads: THREE.Mesh[];
  private legs: Tentacle[] = [];
  private boots: THREE.Mesh[] = [];
  private lift = new Array<number>(8).fill(0);
  private beat = -1;
  /** Called at each tap of a boot. */
  onTap: ((foot: number, all: number) => void) | null = null;
  /** 0 … 1: a boot in the air, waving. */
  hello = 0;
  /** 0 … 1: how deep he bows. */
  bow = 0;

  constructor() {
    // three faces: thoughtful, delighted, and a blink
    this.heads = [octoHead(0.24, [0, 0.25]), octoHead(0, [0, 0.1]), octoHead(1, [0, 0])].map(g => { const m = new THREE.Mesh(g.build(), MAT.soft); m.castShadow = true; this.body.add(m); return m; });
    this.root.add(this.body);
    for (let i = 0; i < 8; i++) {
      const l = new Tentacle(0.125, 0.062), b = bootMesh(i);
      this.legs.push(l); this.boots.push(b); this.root.add(l.mesh, b);
    }
    this.face(0);
  }

  private face(k: number): void { this.heads.forEach((h, i) => { h.visible = i === k; }); }

  /** `dance` = seconds into the tap dance (null = he stands and breathes). */
  update(dt: number, t: number, dance: number | null): void {
    let bob = Math.sin(t * 2.2) * 0.02, sway = Math.sin(t * 1.3) * 0.03, turn = 0;
    if (dance !== null) {
      const n = Math.floor(dance / BEAT);
      if (n !== this.beat) {
        this.beat = n;
        const hit = STEPS[((n % STEPS.length) + STEPS.length) % STEPS.length]!;
        for (const f of hit) this.lift[f] = 1;
        if (hit.length) this.onTap?.(hit[0]!, hit.length);
      }
      const u = dance / BEAT;
      bob = Math.abs(Math.sin(u * Math.PI * 0.5)) * 0.1; sway = Math.sin(u * Math.PI * 0.25) * 0.16; turn = Math.sin(u * Math.PI * 0.125) * 0.5;
    }
    this.face((t % 3.7) < 0.12 ? 2 : dance !== null || this.hello > 0.4 ? 1 : 0);
    this.body.position.set(sway * 0.5, 0.46 + bob - this.bow * 0.16, this.bow * 0.12);
    this.body.rotation.set(this.bow * 0.75, turn, -sway);
    for (let i = 0; i < 8; i++) {
      this.lift[i] = damp(this.lift[i]!, 0, 9, dt);
      const a = (i / 8) * TAU + TAU / 16, x = Math.sin(a), z = Math.cos(a), up = Math.sin(clamp01(this.lift[i]!) * Math.PI) * 0.24;
      const wave = i === 1 ? easeInOut(clamp01(this.hello)) : 0;
      const l = this.legs[i]!, b = this.boots[i]!, r = 0.66;
      const fx = x * (r + up * 0.35), fz = z * r * 0.9, wx = 0.86 + Math.sin(t * 9) * 0.09, wy = 1.28;
      const px = fx + (wx - fx) * wave, py = up + (wy - up) * wave, pz = fz + (0.35 - fz) * wave;
      b.position.set(px, py, pz);
      b.rotation.set(-up * 1.4, a * (1 - wave) + 0.4 * wave, wave * (-0.5 + Math.sin(t * 9) * 0.3));
      _a.set(x * 0.2, 0.18, z * 0.2).applyEuler(this.body.rotation).add(this.body.position);
      l.p[0].copy(_a);
      l.p[1].set(_a.x + x * 0.36, _a.y + 0.2 + up * 0.3, _a.z + z * 0.34);
      l.p[2].set(px + x * 0.1 * (1 - wave), py + 0.52 - wave * 0.62, pz + z * 0.1);
      l.p[3].set(px, py + 0.13, pz);
      l.belly.set(-x, -0.4, -z);
      l.update();
    }
  }

  dispose(): void {
    for (const m of [...this.heads, ...this.boots]) m.geometry.dispose();
    for (const l of this.legs) l.dispose();
  }
}

/** The lonely tentacle that comes out of the water: `k` 0 under … 1 up; `reach` 0 … 1 bends toward (rx, ry, rz). */
export class WaterArm {
  readonly root = new THREE.Group();
  readonly arm = new Tentacle(0.17, 0.055);
  readonly tip = new THREE.Vector3();

  constructor() { this.root.add(this.arm.mesh); }

  update(t: number, k: number, reach: number, rx: number, ry: number, rz: number, shy = 0): void {
    const u = easeOutBack(clamp01(k)), h = -0.75 + u * 1.65 - shy * 0.35, w = Math.sin(t * 1.9) * 0.1;
    const [a, b, c, d] = this.arm.p;
    a.set(0, -0.8, 0);
    b.set(-0.12 + w * 0.3, h * 0.75, 0.05);
    // the curl at the end, like a question mark, or stretched to what it wants
    c.set(0.05 + w, h + 0.55, 0.06); d.set(0.46 + w * 1.4, h + 0.16 + Math.sin(t * 2.7) * 0.05, 0.12);
    if (reach > 0) { c.lerp(_a.set(rx * 0.5, Math.max(ry, h) + 0.35, rz * 0.5), reach); d.lerp(_a.set(rx, ry, rz), reach); }
    this.arm.belly.set(0.75, -0.25, 0.6);
    this.arm.update();
    this.tip.copy(d);
  }

  dispose(): void { this.arm.dispose(); }
}
