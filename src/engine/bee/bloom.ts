/** The big flower in the middle of the garden: the picture of a word stands in it, on show, or shut in its petals until the word is written. */
import * as THREE from 'three';
import { Geo, type V3 } from '../kit/geo';
import { MAT, softMaterial } from '../kit/material';
import { clamp01, easeInOut, easeOutBack, lerp, smoothstep, TAU } from '../kit/math';
import { col } from '../kit/palette';
import { letterMesh } from './letters';

/** A closed bud: how tall, and how far its petals bulge. */
const TALL = 1.86, BULGE = 0.86;
/** The disc where a thing stands. */
export const BLOOM_TOP = 0.2;
const petalMat = softMaterial({ wrap: 0.55, rim: 0.9, side: THREE.DoubleSide });

const COLOURS = { day: ['#F0568F', '#FF9CC4', '#FFE1EC'], dusk: ['#8E5BD6', '#C79BF5', '#FFE3B8'] } as const;

/** One petal, up and bulging outwards (+z), its foot at the origin. */
function petal(c: readonly [string, string, string], w: number, tall: number): THREE.BufferGeometry {
  const g = new Geo(), paint = { fn: (p: THREE.Vector3): THREE.Color => { const k = clamp01(p.y / tall); return col(c[0]).clone().lerp(col(c[1]), smoothstep(0, 0.42, k)).lerp(col(c[2]), smoothstep(0.55, 1, k + Math.abs(p.x) * 0.24)); } };
  // a sheet of rows that is curved both ways, so that a ring of them closes like a tulip
  const n = 14, m = 10, pos: number[] = [], idx: number[] = [];
  for (let j = 0; j <= n; j++) {
    const v = j / n, half = w * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v - 0.44) / 0.57, 2.6)), 0.55), out = 0.3 + (BULGE - 0.3) * Math.sin(Math.PI * Math.min(1, v * 0.86 + 0.02)) * 1.0 - 0.34 * smoothstep(0.62, 1, v);
    for (let i = 0; i <= m; i++) { const u = (i / m) * 2 - 1, a = u * half / Math.max(0.35, out); pos.push(Math.sin(a) * out, v * tall, Math.cos(a) * out - 0.3); }
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const a = j * (m + 1) + i, b = a + m + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); f.setIndex(idx); f.computeVertexNormals();
  g.add(f, { c: paint });
  // a vein down its back
  const vein: V3[] = Array.from({ length: 8 }, (_, i): V3 => { const v = 0.04 + (i / 7) * 0.8, k = Math.round(v * n) * (m + 1) + m / 2; return [0, v * tall, pos[k * 3 + 2]! + 0.012]; });
  g.taper(vein, t => 0.016 * (1 - t * 0.8), { c: c[0] }, 14, 5);
  return g.build();
}

export class Bloom {
  readonly root = new THREE.Group();
  /** What stands in it. */
  readonly holder = new THREE.Group();
  private leaves: { hinge: THREE.Group; mesh: THREE.Mesh; inner: boolean }[] = [];
  private geos: Record<'day' | 'dusk', [THREE.BufferGeometry, THREE.BufferGeometry]>;
  private base: THREE.Mesh; private ask = letterMesh(1.0, '#FFFFFF', 'own'); private askK = 0;
  /** 0 = shut … 1 = open. */
  private k = 1; private from = 1; private to = 1; private t = 1; private len = 1; private hush = false;

  constructor() {
    const make = (c: readonly [string, string, string]): [THREE.BufferGeometry, THREE.BufferGeometry] => [petal(c, 0.6, TALL), petal([c[0], c[1], c[1]], 0.56, TALL * 0.94)];
    this.geos = { day: make(COLOURS.day), dusk: make(COLOURS.dusk) };
    for (let i = 0; i < 10; i++) {
      const inner = i % 2 === 1, turn = new THREE.Group(), hinge = new THREE.Group(), mesh = new THREE.Mesh(this.geos.day[inner ? 1 : 0], petalMat);
      turn.rotation.y = (i / 10) * TAU; hinge.position.set(0, 0.1, inner ? 0.2 : 0.26); mesh.castShadow = true;
      hinge.add(mesh); turn.add(hinge); this.root.add(turn); this.leaves.push({ hinge, mesh, inner });
    }
    const g = new Geo();
    // the disc: a cushion of pollen with a smooth top
    g.turned([[0.5, 0.02], [0.56, 0.1], [0.5, 0.18], [0.34, BLOOM_TOP], [0.001, BLOOM_TOP + 0.004]], { c: { fn: p => col('#F2A42A').clone().lerp(col('#FFE59A'), smoothstep(0.5, 0.2, Math.hypot(p.x, p.z))) } }, 40, 5);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 26; i++) { const a = ((i + r * 0.5) / 26) * TAU, d = 0.52 - r * 0.07; g.ball(0.034, { at: [Math.cos(a) * d, 0.155 + r * 0.03, Math.sin(a) * d], c: r ? '#FFD75E' : '#FFC23D' }, 8); }
    g.turned([[0.16, -0.3], [0.2, -0.06], [0.44, 0.02], [0.5, 0.06]], { c: { y: ['#4E9A52', '#86CC6C'] } }, 26, 4);
    this.base = new THREE.Mesh(g.build(), MAT.soft); this.base.receiveShadow = true; this.base.castShadow = true;
    this.holder.position.y = BLOOM_TOP; this.ask.position.set(0, TALL * 0.5, BULGE + 0.12); this.ask.write('?'); this.ask.visible = false;
    this.root.add(this.base, this.holder, this.ask);
    this.set();
  }

  dress(dusk: boolean): void { const g = this.geos[dusk ? 'dusk' : 'day']; for (const l of this.leaves) l.mesh.geometry = g[l.inner ? 1 : 0]; }
  /** Shuts or opens in `len` seconds (0 = at once). `ask`: with a question mark on it while it is shut. */
  shut(yes: boolean, len: number, ask = false): void { this.hush = yes && ask; this.from = this.k; this.to = yes ? 0 : 1; this.len = Math.max(0.001, len); this.t = len ? 0 : 1; if (!len) { this.k = this.to; this.set(); } }
  get closed(): boolean { return this.k < 0.04; }

  /** How big it is. */
  scale = 1;

  private set(): void {
    const k = this.k;
    for (const l of this.leaves) {
      // open, they lie down all round and turn their tips up; they are shorter then, as if seen from further
      l.hinge.rotation.x = lerp(l.inner ? -0.02 : 0.05, l.inner ? 1.28 : 1.5, k);
      const s = lerp(1, l.inner ? 0.4 : 0.47, k), w = lerp(1, 0.62, k);
      l.mesh.scale.set(w, s, lerp(1, 0.6, k));
    }
  }
  update(dt: number, t: number): void {
    if (this.t < 1) { this.t = Math.min(1, this.t + dt / this.len); this.k = this.to > this.from ? lerp(this.from, this.to, easeOutBack(this.t)) : lerp(this.from, this.to, easeInOut(this.t)); this.set(); }
    this.askK = clamp01(this.askK + (this.hush && this.k < 0.1 ? dt * 5 : -dt * 7));
    this.ask.visible = this.askK > 0.01;
    if (this.ask.visible) { const s = Math.max(0.01, easeOutBack(this.askK)) * (1 + 0.05 * Math.sin(t * 3.4)); this.ask.scale.set(s, s, 1); this.ask.rotation.z = Math.sin(t * 2.1) * 0.09; }
    // shut, it breathes: there is something in there
    const b = (1 - clamp01(this.k)) * 0.018 * Math.sin(t * 2.6); this.root.scale.set(this.scale * (1 + b), this.scale * (1 - b), this.scale * (1 + b));
  }
  dispose(): void { for (const k of ['day', 'dusk'] as const) this.geos[k].forEach(g => g.dispose()); this.base.geometry.dispose(); }
}
