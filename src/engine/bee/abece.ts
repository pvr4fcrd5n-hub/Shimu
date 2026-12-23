/**
 * Abecé, the bee of the spelling garden: a round woolly body with two bands, a collar of petals (from behind she looks
 * like one more flower), heart-shaped wings and antennae that curl. She faces the reader and carries letters.
 */
import * as THREE from 'three';
import { Geo, type V3 } from '../kit/geo';
import { MAT, softMaterial } from '../kit/material';
import { clamp01, damp, smoothstep, Spring, TAU } from '../kit/math';
import { col, lighten, mix } from '../kit/palette';

const HONEY = '#FFC83D', BAND = '#6B4438', CREAM = '#FFF4DC', PINK = '#FF9CC0', INK = '#3B2440';

const wingMat = softMaterial({ wrap: 0.7, rim: 1.6, selfGlow: 0.22, side: THREE.DoubleSide, transparent: true, opacity: 0.74, depthWrite: false });

/** A wing like a heart: its point is where it grows from, at the origin; it opens towards +x. */
function wing(size: number, turn: number): Geo {
  const g = new Geo(), n = 34, ring: V3[] = [], pos: number[] = [], nor: number[] = [], idx: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, x = 16 * Math.sin(a) ** 3, y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
    ring.push([(x / 17) * size * 0.62, ((y + 17) / 29) * size, 0]);
  }
  pos.push(0, size * 0.56, 0.012); nor.push(0, 0, 1);
  for (const p of ring) { pos.push(p[0], p[1], 0); nor.push(0, 0, 1); }
  for (let i = 0; i < n; i++) idx.push(0, 1 + i, 1 + ((i + 1) % n));
  const f = new THREE.BufferGeometry();
  f.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); f.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); f.setIndex(idx);
  g.add(f, { rot: [0, 0, turn], c: { fn: p => { const r = Math.hypot(p.x, p.y) / size; return col('#FFFFFF').clone().lerp(col('#BFE4FF'), smoothstep(0.1, 0.55, r)).lerp(col('#F3D9FF'), smoothstep(0.6, 1.0, r)); } } });
  // two veins and a rim one can see against the light
  g.tube([...ring, ring[0]!], size * 0.022, { rot: [0, 0, turn], c: '#FFFFFF' }, 44, 5, false);
  for (const s of [-1, 1]) g.taper([[0, size * 0.08, 0.006], [s * size * 0.12, size * 0.42, 0.01], [s * size * 0.27, size * 0.74, 0.006]], t => size * 0.014 * (1 - t * 0.6), { rot: [0, 0, turn], c: '#FFFFFF' }, 10, 5);
  return g;
}

export class Abece {
  readonly root = new THREE.Group();
  /** Where a letter hangs from her hands (moves with her). */
  readonly hands = new THREE.Group();
  /** 0 … 1: how glad her face is. */
  joy = 0.3;
  private tilt = new THREE.Group(); private body: THREE.Mesh; private eyes: THREE.Mesh; private wingL: THREE.Mesh; private wingR: THREE.Mesh; private smile: THREE.Mesh; private open: THREE.Mesh;
  private squash = new Spring(0, 260, 12); private blink = 1.4; private geos: THREE.BufferGeometry[] = [];

  constructor(size = 1) {
    const mesh = (g: Geo, m: THREE.Material): THREE.Mesh => { const b = g.build(); this.geos.push(b); return new THREE.Mesh(b, m); };
    const g = new Geo();
    // the body hangs a little behind and below the head
    g.ball(1, {
      at: [0, -0.21, -0.1], s: [0.245, 0.235, 0.25], fuzz: 1.2,
      c: { fn: p => {
        const v = p.y, k = Math.max(smoothstep(0.19, 0.11, Math.abs(v - 0.16)), smoothstep(0.17, 0.09, Math.abs(v + 0.44)));
        return col(mix(HONEY, '#FF9F2E', 0.32)).clone().lerp(col(lighten(HONEY, 0.16)), clamp01(v * 0.5 + 0.5)).lerp(col(BAND), k);
      } },
    }, 34);
    // a soft tuft where other bees have a sting
    g.ball(0.05, { at: [0, -0.44, -0.13], c: CREAM, fuzz: 1.2 }, 12);
    // the collar: petals all round, white with a pink heart
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * TAU + 0.12, x = Math.cos(a), z = Math.sin(a);
      g.blade([[x * 0.13, -0.1, z * 0.13 - 0.03], [x * 0.24, -0.125, z * 0.23 - 0.03], [x * 0.33, -0.165, z * 0.31 - 0.03]], t => 0.074 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t * 1.08 - 0.46) * 1.72, 2.6)), 0.6), 0.013,
        { c: { fn: p => { const r = Math.hypot(p.x, p.z + 0.03); return col(PINK).clone().lerp(col('#FFFFFF'), smoothstep(0.14, 0.27, r)); } } }, 8);
    }
    // the head
    g.ball(1, {
      at: [0, 0.1, 0.05], s: [0.31, 0.285, 0.27], fuzz: p => (p.z > 0.6 ? 0.12 : 0.9),
      c: { fn: p => { const x = p.x * 0.31, y = p.y * 0.285 + 0.1; return col(mix(HONEY, '#FF9F2E', 0.16)).clone().lerp(col(lighten(HONEY, 0.34)), smoothstep(-0.18, 0.36, y)).lerp(col(CREAM), smoothstep(0.235, 0.05, Math.hypot(x * 0.8, (y - 0.045) * 1.05)) * smoothstep(0.35, 0.7, p.z) * 0.9); } },
    }, 36);
    for (const s of [-1, 1]) {
      // antennae that curl outwards, with a round tip
      const c: V3[] = [];
      for (let i = 0; i <= 12; i++) { const k = i / 12; c.push([s * (0.075 + 0.075 * k + 0.05 * Math.sin(k * 2.6)), 0.36 + 0.2 * Math.sin(k * 1.9), 0.06 + 0.05 * k]); }
      g.taper(c, t => 0.0165 - t * 0.004, { c: BAND }, 14, 7);
      const tip = c[c.length - 1]!;
      g.ball(0.042, { at: tip, c: { y: [PINK, lighten(PINK, 0.4)] } }, 12); g.ball(0.012, { at: [tip[0] - s * 0.012, tip[1] + 0.02, tip[2] + 0.03], c: '#FFFFFF' }, 6);
      // cheeks
      g.ball(1, { at: [s * 0.196, 0.028, 0.245], rot: [0, s * 0.62, 0], s: [0.052, 0.036, 0.012], c: '#FF8FA8' }, 12);
      // arms forward, as if holding something; two pairs of feet
      g.taper([[s * 0.17, -0.12, 0.06], [s * 0.2, -0.2, 0.17], [s * 0.115, -0.25, 0.235]], () => 0.027, { c: BAND }, 8, 8);
      g.ball(0.034, { at: [s * 0.11, -0.252, 0.24], c: BAND }, 10);
      for (const [x, y, z] of [[0.13, -0.42, 0.02], [0.075, -0.455, -0.05]] as const) g.capsule(0.026, 0.045, { at: [s * x, y, z], rot: [0.25, 0, s * 0.4], c: BAND }, 8);
    }
    g.ball(0.019, { at: [0, 0.052, 0.318], s: [1.2, 0.8, 0.7], c: '#8A5444' }, 10);
    this.body = mesh(g, MAT.fur);

    const e = new Geo();
    for (const s of [-1, 1]) {
      const x = s * 0.112;
      e.ball(1, { at: [x, 0, 0], rot: [0, s * 0.3, 0], s: [0.055, 0.07, 0.026], c: INK }, 20);
      e.ball(1, { at: [x - 0.016, 0.026, 0.024], s: [0.0215, 0.024, 0.008], c: '#FFFFFF', glow: 1 }, 12); e.ball(1, { at: [x + 0.018, -0.024, 0.024], s: [0.0105, 0.0115, 0.006], c: '#FFFFFF', glow: 1 }, 8);
      // lashes
      for (const k of [0, 1]) e.taper([[x + s * (0.046 - k * 0.01), 0.03 + k * 0.022, 0.012], [x + s * (0.076 - k * 0.012), 0.052 + k * 0.026, 0.004]], t => 0.0075 * (1 - t * 0.7), { c: INK }, 4, 5);
    }
    this.eyes = mesh(e, MAT.soft); this.eyes.position.set(0, 0.115, 0.3);
    const m = new Geo();
    m.taper([[-0.045, 0.012, 0], [-0.024, -0.008, 0.007], [0, 0.002, 0.009], [0.024, -0.008, 0.007], [0.045, 0.012, 0]], () => 0.0068, { c: '#8A5444' }, 14, 6);
    this.smile = mesh(m, MAT.soft); this.smile.position.set(0, 0.006, 0.314);
    const o = new Geo();
    o.ball(1, { at: [0, 0, 0], s: [0.04, 0.034, 0.012], c: { y: ['#FF7F93', '#8E3B4A'] } }, 16);
    this.open = mesh(o, MAT.soft); this.open.position.set(0, -0.004, 0.311); this.open.visible = false;

    const w = new Geo(); w.merge(wing(0.5, -0.86)).merge(wing(0.34, -1.75), { at: [0, -0.03, 0.01] });
    this.wingL = mesh(w, wingMat);
    const w2 = new Geo(); w2.merge(wing(0.5, 0.86)).merge(wing(0.34, 1.75), { at: [0, -0.03, 0.01] });
    this.wingR = mesh(w2, wingMat);
    this.wingL.position.set(0.075, -0.03, -0.24); this.wingR.position.set(-0.075, -0.03, -0.24);
    this.wingL.renderOrder = this.wingR.renderOrder = -1;
    this.body.castShadow = true;
    this.hands.position.set(0, -0.33, 0.3);
    this.tilt.add(this.body, this.eyes, this.smile, this.open, this.wingL, this.wingR, this.hands);
    this.root.add(this.tilt); this.root.scale.setScalar(size);
  }

  /** A little squeeze, as when something is taken or let go. */
  boing(k = 1): void { this.squash.v -= 3.4 * k; }
  /** How she leans: `z` = roll to a side, `x` = nose down, `y` = towards a side. */
  lean(x: number, y: number, z: number, dt: number): void {
    const r = this.tilt.rotation;
    r.x = damp(r.x, x, 9, dt); r.y = damp(r.y, y, 9, dt); r.z = damp(r.z, z, 9, dt);
  }

  update(dt: number, t: number): void {
    const s = this.squash.step(0, dt);
    this.tilt.scale.set(1 - s * 0.5, 1 + s, 1 - s * 0.5);
    const f = Math.sin(t * 46) * 0.42;
    this.wingL.rotation.y = -0.3 - f; this.wingR.rotation.y = 0.3 + f;
    this.blink -= dt;
    if (this.blink < -0.13) this.blink = 1.8 + Math.random() * 2.6;
    this.eyes.scale.y = this.blink < 0 ? 0.12 : 1;
    const glad = this.joy > 0.62;
    this.open.visible = glad; this.smile.visible = !glad;
  }

  dispose(): void { for (const g of this.geos) g.dispose(); }
}
