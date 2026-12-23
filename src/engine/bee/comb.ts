/** The honeycomb where the word is written: a cell for each letter, going up and down as in a real comb, with empty cells round them. */
import * as THREE from 'three';
import { Geo, rng, roundedPoly, type V3 } from '../kit/geo';
import { softMaterial } from '../kit/material';
import { clamp01, easeOutBack, lerp, Spring, TAU } from '../kit/math';
import { lighten, mix } from '../kit/palette';
import { letterMesh } from './letters';

/** Of a cell 1 wide: its height. */
const H = Math.sqrt(3) / 2;
const hex = (r: number): THREE.Vector2[] => Array.from({ length: 6 }, (_, i) => new THREE.Vector2(Math.cos((i / 6) * TAU) * r, Math.sin((i / 6) * TAU) * r));

const honeyMat = softMaterial({ wrap: 0.6, rim: 1.1, selfGlow: 0.34 });
const waxMat = softMaterial({ wrap: 0.35, rim: 0.7 });

function rimGeo(): THREE.BufferGeometry {
  const s = roundedPoly(hex(0.5), 0.07);
  s.holes.push(new THREE.Path(roundedPoly(hex(0.4), 0.06).getPoints(5).reverse()));
  return new Geo().extrude(s, 0.2, { at: [0, 0, 0.02], c: { y: ['#E79A24', '#FFD36B'] } }, 0.032, 5).build();
}
const floorGeo = (): THREE.BufferGeometry => new Geo().extrude(roundedPoly(hex(0.43), 0.06), 0.03, { at: [0, 0, -0.06], c: { y: ['#C9791C', '#A85F14'] } }, 0.006, 5).build();
function fillGeo(): THREE.BufferGeometry {
  const g = new Geo();
  g.extrude(roundedPoly(hex(0.395), 0.07), 0.12, { at: [0, 0, 0.02], c: { y: ['#FFA41C', '#FFD968'] } }, 0.045, 6);
  g.taper([[-0.25, 0.1, 0.13], [-0.215, 0.2, 0.13], [-0.13, 0.262, 0.13]], t => 0.021 * Math.sin(Math.PI * clamp01(t * 0.9 + 0.05)), { c: '#FFF6D8' }, 10, 6);
  g.ball(0.018, { at: [-0.262, 0.035, 0.13], c: '#FFF6D8' }, 8);
  return g.build();
}
/** The cell whose turn it is wears this. */
function aimGeo(): THREE.BufferGeometry {
  const s = roundedPoly(hex(0.56), 0.09);
  s.holes.push(new THREE.Path(roundedPoly(hex(0.485), 0.08).getPoints(5).reverse()));
  return new Geo().extrude(s, 0.05, { at: [0, 0, 0.14], c: '#FFFFFF' }, 0.012, 5).build();
}

export interface CombPlace { x: number; y: number; z: number; /** How wide the letters may be together, and one cell at most. */ across: number; cell: number; /** Rows of empty cells under the word, and over it. */ below: number; above: number }

interface Cell { root: THREE.Group; fill: THREE.Mesh; letter: ReturnType<typeof letterMesh>; faint: ReturnType<typeof letterMesh>; k: number; to: number; pop: Spring; born: number }

export class Comb {
  readonly root = new THREE.Group();
  private geos = { rim: rimGeo(), floor: floorGeo(), fill: fillGeo(), aim: aimGeo() };
  private cells: Cell[] = []; private wax: THREE.InstancedMesh; private pits: THREE.InstancedMesh; private aim: THREE.Mesh; private drops: THREE.Mesh | null = null;
  private word = ''; private at = 0; private size = 1; private wave = -1; private swing = new Spring(0, 40, 2.2); private place: CombPlace = { x: 0, y: 0, z: 0, across: 4.6, cell: 0.95, below: 1, above: 2 };
  private spots: V3[] = []; private grow = 0;

  constructor() {
    this.wax = new THREE.InstancedMesh(this.geos.rim, waxMat, 48); this.pits = new THREE.InstancedMesh(this.geos.floor, waxMat, 48);
    this.wax.count = this.pits.count = 0; this.wax.castShadow = true; this.wax.frustumCulled = this.pits.frustumCulled = false;
    this.aim = new THREE.Mesh(this.geos.aim, softMaterial({ wrap: 0.6, selfGlow: 0.75 }));
    this.root.add(this.wax, this.pits, this.aim);
    for (let i = 0; i < 9; i++) {
      const root = new THREE.Group(), rim = new THREE.Mesh(this.geos.rim, waxMat), floor = new THREE.Mesh(this.geos.floor, waxMat), fill = new THREE.Mesh(this.geos.fill, honeyMat);
      const letter = letterMesh(0.74, '#5A2F14'), faint = letterMesh(0.74, '#FFE7A6');
      letter.position.set(0, 0.012, 0.152); faint.position.set(0, 0.012, -0.03); (faint.material as THREE.MeshBasicMaterial).opacity = 0.62;
      rim.castShadow = true; fill.visible = false; root.visible = false;
      root.add(floor, rim, fill, faint, letter); this.root.add(root);
      this.cells.push({ root, fill, letter, faint, k: 0, to: 0, pop: new Spring(0, 260, 11), born: 0 });
    }
  }

  put(p: CombPlace): void { this.place = p; if (this.word) this.lay(); this.root.position.set(p.x, p.y, p.z); }

  /** A new word: empty cells (`ghost`: with its letters in them, faint). */
  start(word: string, ghost: boolean): void {
    this.word = word; this.at = 0; this.wave = -1; this.grow = 0;
    this.cells.forEach((c, i) => { c.k = c.to = 0; c.born = 0; c.root.visible = i < word.length; c.letter.write(''); c.faint.write(ghost && i < word.length ? word[i]! : ''); c.fill.visible = false; });
    this.lay();
    this.swing.v += 0.5;
  }

  private lay(): void {
    const n = Math.max(1, this.word.length), w = Math.min(this.place.cell, this.place.across / (0.75 * (n - 1) + 1)), h = w * H, r = rng(n * 31 + 7);
    this.size = w;
    const col = (i: number): number => (i - (n - 1) / 2) * 0.75 * w, up = (i: number): number => (((i % 2) + 2) % 2 ? h / 4 : -h / 4);
    this.spots = Array.from({ length: n }, (_, i): V3 => [col(i), up(i), 0]);
    this.cells.forEach((c, i) => { if (i < n) { c.root.position.set(...this.spots[i]!); c.root.scale.setScalar(w); } });
    // empty cells: above the word up to the branch, one at each end, and some below
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3();
    let k = 0;
    const lowest = new Map<number, number>();
    const cell = (i: number, row: number, z: number): void => {
      if (k >= 48) return;
      if (i > -1 && i < n) lowest.set(i, Math.min(row, lowest.get(i) ?? 0));
      s.set(w, w, w * (0.72 + r() * 0.2)); v.set(col(i), up(i) + row * h, z);
      m.compose(v, q, s); this.wax.setMatrixAt(k, m); this.pits.setMatrixAt(k, m); k++;
    };
    for (let i = -1; i <= n; i++) {
      if (i === -1 || i === n) cell(i, 0, -0.05 * w);
      for (let row = 1; row <= this.place.above; row++) if (row === 1 || (i > -1 && i < n && r() > 0.2)) cell(i, row, -0.05 * w * row);
      if (this.place.below && i > -1 && i < n && (n < 4 ? i === 1 : (i % 2 === 0) === (n % 2 === 0 || i > n / 2) || r() > 0.7)) cell(i, -1, -0.06 * w);
    }
    this.wax.count = this.pits.count = k; this.wax.instanceMatrix.needsUpdate = this.pits.instanceMatrix.needsUpdate = true;
    // honey that hangs from its lower edge, always about to fall
    this.drops?.geometry.dispose(); if (this.drops) this.root.remove(this.drops);
    const g = new Geo();
    for (const [i, len] of [[Math.floor(n * 0.25), 0.3], [Math.floor(n * 0.62), 0.46], [n - 1, 0.24]] as const) {
      const x = col(i) + (r() - 0.5) * w * 0.3, y = up(i) + (lowest.get(i) ?? 0) * h - h * 0.4;
      g.turned([[0.001, -len - 0.1], [0.055, -len - 0.055], [0.05, -len + 0.03], [0.022, -len * 0.55], [0.034, -0.05], [0.075, 0.05]], { at: [x, y, 0.03], s: w, c: { y: ['#FFC94F', '#F09A1C'] } }, 14);
      g.ball(0.013 * w, { at: [x - 0.02 * w, y - (len + 0.02) * w, 0.03 + 0.045 * w], c: '#FFF8E0' }, 6);
    }
    this.drops = new THREE.Mesh(g.build(), honeyMat); this.root.add(this.drops);
  }

  /** Where a letter's cell is, in the space the comb hangs in. */
  spot(i: number, out: THREE.Vector3): THREE.Vector3 { const p = this.spots[i] ?? [0, 0, 0]; return out.set(p[0] + this.place.x, p[1] + this.place.y, p[2] + this.place.z + 0.12 * this.size); }
  /** One cell, in the garden's units. */
  get cell(): number { return this.size; }
  /** Which cell waits for its letter. */
  turn(i: number): void { this.at = i; }
  /** A letter arrives in its cell. */
  drop(i: number, l: string): void { const c = this.cells[i]; if (!c) return; c.letter.write(l); c.to = 1; c.pop.v += 4; this.swing.v += 0.35; }
  /** Every cell jumps, one after the other. */
  ripple(): void { this.wave = 0; }
  /** A cell gives its honey (its letter stays). */
  give(i: number): void { const c = this.cells[i]; if (c) c.pop.v -= 4.4; }

  update(dt: number, t: number): void {
    this.grow = Math.min(3, this.grow + dt * 5);
    if (this.wave >= 0) { const was = this.wave; this.wave += dt * 13; for (let i = 0; i < this.word.length; i++) if (was <= i && this.wave > i) this.cells[i]!.pop.v += 4.6; if (this.wave > this.word.length) this.wave = -1; }
    this.cells.forEach((c, i) => {
      if (!c.root.visible) return;
      c.k = Math.min(c.to, c.k + dt * 5.5);
      c.born = clamp01(this.grow * 1.5 - i * 0.22);
      const p = c.pop.step(0, dt), k = this.size * (0.6 + 0.4 * easeOutBack(c.born)) * (1 + p * 0.55);
      c.root.scale.set(k, k, this.size * (1 + p * 1.2));
      c.root.position.z = Math.max(0, p) * 0.4;
      c.fill.visible = c.k > 0.01; if (c.fill.visible) { const f = Math.max(0.05, easeOutBack(c.k)); c.fill.scale.set(f, f, lerp(0.3, 1, c.k)); }
      if (c.k > 0.4) c.faint.visible = false;
    });
    const s = this.spots[this.at], busy = this.at < this.word.length && !!s;
    this.aim.visible = busy;
    if (busy) { const b = 0.5 + 0.5 * Math.sin(t * 5); this.aim.position.set(s![0], s![1], 0.01); this.aim.scale.setScalar(this.size * (0.985 + 0.05 * b)); }
    if (this.drops) this.drops.scale.y = 1 + 0.05 * Math.sin(t * 1.3);
    this.root.rotation.z = this.swing.step(0, dt) * 0.03 + Math.sin(t * 0.7) * 0.007;
  }
  dispose(): void { for (const g of Object.values(this.geos)) g.dispose(); this.drops?.geometry.dispose(); this.wax.dispose(); this.pits.dispose(); }
}

export const honeyOf = (k: number): THREE.Color => lighten(mix('#FFB52E', '#F08A2C', k), 0.05);
