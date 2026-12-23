/** The flowers of the spelling garden: ten big heads, each with a letter in its middle, on stems that sway. */
import * as THREE from 'three';
import { Geo, type V3 } from '../kit/geo';
import { flatMaterial, MAT, softMaterial } from '../kit/material';
import { clamp01, damp, easeInOut, easeOutBack, smoothstep, Spring, TAU } from '../kit/math';
import { col, lighten, mix, shade, type ColorLike } from '../kit/palette';
import { letterMesh } from './letters';

interface Kind { n: number; from: number; to: number; w: number; tip: 'round' | 'notch' | 'long'; c: [ColorLike, ColorLike, ColorLike]; back?: { n: number; to: number; w: number; c: [ColorLike, ColorLike, ColorLike] }; bead: ColorLike }

/** From the middle to the edge: [at the middle, along it, at the edge]. */
const KINDS: Kind[] = [
  { n: 8, from: 0.17, to: 0.5, w: 0.168, tip: 'notch', c: ['#E85A95', '#FF9CC4', '#FFD0E2'], bead: '#FFC23D' },
  { n: 5, from: 0.15, to: 0.49, w: 0.236, tip: 'round', c: ['#5B8FEF', '#8FBCFF', '#CBE2FF'], bead: '#FFD34F' },
  { n: 15, from: 0.18, to: 0.52, w: 0.074, tip: 'long', c: ['#E9DCF5', '#FFFFFF', '#FFFFFF'], back: { n: 15, to: 0.47, w: 0.07, c: ['#CDB8EA', '#EADFFA', '#F7F1FF'] }, bead: '#FFB93A' },
  { n: 13, from: 0.18, to: 0.51, w: 0.084, tip: 'long', c: ['#F0603F', '#FF9264', '#FFC39A'], back: { n: 13, to: 0.45, w: 0.08, c: ['#E34E36', '#FF7D55', '#FFA57C'] }, bead: '#FFD34F' },
  { n: 7, from: 0.16, to: 0.5, w: 0.185, tip: 'round', c: ['#7A56D8', '#B49AF5', '#E2D6FF'], bead: '#FFC23D' },
  { n: 6, from: 0.16, to: 0.5, w: 0.206, tip: 'notch', c: ['#F7A91E', '#FFD250', '#FFEFA6'], bead: '#F08A2C' },
  { n: 9, from: 0.17, to: 0.5, w: 0.148, tip: 'round', c: ['#2FA99B', '#7ED9C8', '#CDF5EC'], bead: '#FFC23D' },
];
/** Which kind stands where: neighbours are never alike, in a row or in two. */
const ORDER = [0, 1, 3, 4, 5, 2, 6, 0, 1, 3];

const PETAL: Record<Kind['tip'], (t: number) => number> = {
  round: t => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t - 0.6) / 0.62, 2.7)), 0.55),
  notch: t => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t - 0.7) / 0.72, 4)), 0.5),
  long: t => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t - 0.52) / 0.545, 3.2)), 0.55),
};

function petals(g: Geo, k: Kind, n: number, to: number, w: number, c: [ColorLike, ColorLike, ColorLike], turn: number, z: number, seed: number): void {
  const paint = { fn: (p: THREE.Vector3): THREE.Color => {
    const r = clamp01((Math.hypot(p.x, p.y) - k.from) / (to - k.from));
    return col(c[0]).clone().lerp(col(c[1]), smoothstep(0.02, 0.5, r)).lerp(col(c[2]), smoothstep(0.55, 1, r));
  } };
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * TAU, lift = 0.02 * Math.sin(i * 2.4 + seed), x = Math.cos(a), y = Math.sin(a), at = (r: number, d: number): V3 => [x * r, y * r, z + d];
    g.blade([at(k.from * 0.7, 0), at(k.from + (to - k.from) * 0.45, 0.034 + lift), at(to * 0.985, 0.012 + lift * 1.6)], t => w * PETAL[k.tip](t), 0.016, { c: paint }, 9, [0, 0, 1]);
    // a crease down the middle
    if (k.tip !== 'long') g.taper([at(k.from, 0.028), at(k.from + (to - k.from) * 0.5, 0.054 + lift), at(to * 0.86, 0.036 + lift * 1.4)], t => 0.0095 * (1 - t * 0.75), { c: mix(c[0], c[1], 0.4) }, 7, 5);
  }
}

function head(k: Kind, seed: number): Geo {
  const g = new Geo();
  if (k.back) petals(g, k, k.back.n, k.back.to, k.back.w, k.back.c, Math.PI / k.back.n + seed, -0.03, seed);
  petals(g, k, k.n, k.to, k.w, k.c, seed, 0, seed + 1);
  // the middle: a cushion where the letter stands, with beads of pollen round it
  g.ball(1, { at: [0, 0, 0.022], s: [0.268, 0.268, 0.07], c: { fn: p => col(shade(k.bead, 0.06)).clone().lerp(col('#FFF8E2'), smoothstep(0.97, 0.8, Math.hypot(p.x, p.y))) } }, 34);
  for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU + seed, r = 0.247 + (i % 2) * 0.017; g.ball(0.0225, { at: [Math.cos(a) * r, Math.sin(a) * r, 0.058 - (i % 2) * 0.012], c: i % 2 ? lighten(k.bead, 0.28) : k.bead }, 8); }
  // the green cup behind
  g.ball(1, { at: [0, -0.02, -0.07], s: [0.19, 0.19, 0.07], c: '#5FA84F' }, 16);
  return g;
}

function stem(len: number, side: number): Geo {
  const g = new Geo(), bend = side * 0.09, at = (t: number): V3 => [Math.sin(t * Math.PI) * bend, len * t, -0.08 - 0.05 * Math.sin(t * Math.PI)];
  g.taper(Array.from({ length: 6 }, (_, i) => at(i / 5)), t => 0.036 - t * 0.008, { c: { y: ['#4E9A52', '#7CC765'] } }, 14, 8);
  for (const [t, s, l] of [[0.3, side, 0.46], [0.56, -side, 0.38]] as const) {
    const p = at(t);
    g.blade([p, [p[0] + s * l * 0.45, p[1] + l * 0.3, p[2] + 0.06], [p[0] + s * l * 0.98, p[1] + l * 0.22, p[2] + 0.14]], u => 0.092 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.96 + 0.03)), 0.8), 0.013, { c: { fn: q => col('#5DAE55').clone().lerp(col('#A5DE86'), clamp01((q.y - p[1]) / (l * 0.4))) } }, 9, [0, 0.55, 0.85]);
  }
  return g;
}

/** A soft round light behind a flower (what the hint is). */
function halo(): THREE.Mesh {
  const pos: number[] = [0, 0, 0], c: number[] = [1, 0.86, 0.42], idx: number[] = [], n = 40;
  for (const [r, k] of [[0.52, 0.85], [0.86, 0]] as const) for (let i = 0; i < n; i++) { const a = (i / n) * TAU; pos.push(Math.cos(a) * r, Math.sin(a) * r, 0); c.push(k, 0.86 * k, 0.42 * k); }
  for (let i = 0; i < n; i++) { const a = 1 + i, b = 1 + ((i + 1) % n); idx.push(0, a, b, a, a + n, b, b, a + n, b + n); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, flatMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide }));
  m.visible = false; m.renderOrder = -1;
  return m;
}

const soft = softMaterial({ wrap: 0.5, rim: 0.8 });

export class Flower {
  /** Stands where the stem comes out of the grass. */
  readonly root = new THREE.Group();
  /** The head: what a finger touches. */
  readonly head = new THREE.Group();
  letter = '';
  private write = letterMesh(0.47, '#4B2A4C', 'own');
  private light: THREE.Mesh; private stemMesh: THREE.Mesh;
  private squash = new Spring(0, 300, 11); private dip = new Spring(0, 170, 10);
  /** 0 = a closed bud … 1 = open; and where it goes. */
  private openK = 0; private openT = 0; private next: string | null = null; private wait = 0;
  private no = 0; private lit = 0; private litT = 0; private gone = false;

  constructor(readonly index: number, geo: THREE.BufferGeometry, len: number) {
    const h = new THREE.Mesh(geo, soft);
    h.castShadow = true;
    this.light = halo(); this.light.position.z = -0.12;
    this.write.position.z = 0.104;
    this.head.add(this.light, h, this.write);
    this.stemMesh = new THREE.Mesh(stem(len, index % 2 ? 1 : -1).build(), MAT.thin);
    this.head.position.y = len; this.head.rotation.x = -0.05;
    this.root.add(this.stemMesh, this.head);
  }

  /** Another letter: the flower closes, and opens again with it (`null` = it stays closed and goes down). */
  show(l: string | null, wait = 0): void { this.next = l ?? ''; this.gone = l === null; this.wait = wait; this.openT = 0; this.hint(false); }
  /** Touched, right: it gives its pollen. */
  give(): void { this.squash.v -= 5.2; this.dip.v -= 2.2; }
  /** Touched, wrong: it shakes its head. */
  deny(): void { this.no = 1; this.squash.v -= 2.4; }
  hint(on: boolean): void { this.litT = on ? 1 : 0; }
  get ready(): boolean { return this.openK > 0.6 && this.next === null; }

  update(dt: number, t: number): void {
    if (this.wait > 0) this.wait -= dt;
    else if (this.next !== null) {
      this.openK = Math.max(0, this.openK - dt * 6.5);
      if (this.openK <= 0) { this.letter = this.next; this.write.write(this.next); this.next = null; this.openT = this.gone ? 0 : 1; }
    } else if (this.openK < this.openT) this.openK = Math.min(1, this.openK + dt * 2.7);
    const o = this.openT > 0 || this.next === null ? easeOutBack(clamp01(this.openK)) : easeInOut(clamp01(this.openK));
    this.lit = damp(this.lit, this.litT, 5, dt);
    const i = this.index, s = this.squash.step(0, dt), d = this.dip.step(0, dt), beat = this.lit * (0.5 + 0.5 * Math.sin(t * 6.2));
    this.no = Math.max(0, this.no - dt * 1.9);
    const k = Math.max(0.02, 0.24 + 0.76 * o) * (1 + 0.075 * beat) * (this.gone && this.next === null ? Math.max(0.02, this.openK) : 1);
    this.size = damp(this.size, this.want, 10, dt);
    const z = k * this.size;
    this.head.scale.set(z * (1 + s * 0.6), z * (1 + s * 0.6), z * (1 - s * 0.7));
    this.head.rotation.y = Math.sin(this.no * TAU * 2.6) * 0.62 * Math.sqrt(this.no) + Math.sin(t * 0.8 + i) * 0.05;
    this.head.rotation.z = Math.sin(t * 0.62 + i * 1.7) * 0.07;
    this.root.rotation.z = Math.sin(t * 0.9 + i * 0.9) * 0.022;
    this.root.position.y = this.home + d * 0.7 - (1 - clamp01(this.openK)) * 0.1;
    this.light.visible = this.lit > 0.02;
    if (this.light.visible) { this.light.scale.setScalar(0.82 + 0.3 * beat); (this.light.material as THREE.MeshBasicMaterial).opacity = this.lit * (0.5 + 0.5 * beat); }
  }
  /** Height of the root when it stands still. */
  home = 0;
  /** How big its head is (fewer flowers have more room). */
  want = 1; private size = 1;
  dispose(): void { this.stemMesh.geometry.dispose(); this.light.geometry.dispose(); }
}

/** Ten flowers, all planted; `place` says where each one of a word's flowers stands. */
export function makeFlowers(len: number): { all: Flower[]; dispose(): void } {
  const geos = KINDS.map((k, i) => head(k, i * 0.7).build());
  const all = ORDER.map((k, i) => new Flower(i, geos[k]!, len));
  return { all, dispose: () => { geos.forEach(g => g.dispose()); all.forEach(f => f.dispose()); } };
}
