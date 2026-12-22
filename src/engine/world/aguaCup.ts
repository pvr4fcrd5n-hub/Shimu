/**
 * One glass of the drinks stand while it is filled and drunk: its water in layers, the marks, ice that floats, slices on
 * the rim, straw and little umbrella. It only draws what it is told; the stand (aguas.ts) moves it about.
 */
import * as THREE from 'three';
import { ICE, CLEAR, CUP, SLICE_KINDS, cup, cupMarks, cupWidth, glassWater, iceCube, rimSlice, straw, umbrella } from '../models/aguaKit';
import { MAT, softMaterial } from '../kit/material';
import { clamp01, damp, easeOutBack, hash01, lerp } from '../kit/math';
import { lighten } from '../kit/palette';

export const ICE_MOST = 5, SLICE_MOST = 3;
/** What is heard when something goes in or out of it. */
export type CupSound = 'ice' | 'slice' | 'straw' | 'umbrella' | 'out';
interface Bit { obj: THREE.Mesh; kind: CupSound; i: number; on: boolean; /** Seconds since it was put in or taken out. */ t: number; wait: number; landed: boolean }

const GEO = new Map<string, { water: THREE.BufferGeometry; glass: THREE.BufferGeometry; deco: THREE.BufferGeometry | null }>();
const MARKS = new Map<string, THREE.BufferGeometry>();
const shapes = (id: string): { water: THREE.BufferGeometry; glass: THREE.BufferGeometry; deco: THREE.BufferGeometry | null } => {
  let g = GEO.get(id);
  if (!g) { const c = cup(id); GEO.set(id, (g = { water: c.water.build(), glass: c.glass.build(), deco: c.deco.vertexCount ? c.deco.build() : null })); }
  return g;
};
let bits: { ice: THREE.BufferGeometry; slices: THREE.BufferGeometry[]; straw: THREE.BufferGeometry; umbrella: THREE.BufferGeometry } | null = null;
const NONE = new THREE.BufferGeometry(), FACE = new THREE.CircleGeometry(1, 30).rotateX(-Math.PI / 2);
const FALL = 0.3;

export class Cup {
  readonly obj = new THREE.Group();
  private w = glassWater();
  private water = new THREE.Mesh(NONE, this.w.mat); private glass = new THREE.Mesh(NONE, CLEAR); private deco = new THREE.Mesh(NONE, MAT.soft); private lines = new THREE.Mesh(NONE, MAT.soft);
  private face = new THREE.Mesh(FACE, softMaterial({ wrap: 0.6, rim: 0.4, selfGlow: 0.08, vertexColors: false }));
  private things: Bit[] = [];
  private id = ''; private layers: { color: string; light: string; top: number }[] = [];
  /** How full it is (0 … 1): as it is told, and as it is seen. */
  want = 0; private seen = 0;
  private slope = 0; private slopeV = 0; private wave = 0;
  onSound: (what: CupSound) => void = () => undefined;
  /** Something fell in the water (at this height of the glass). */
  onSplash: (y: number) => void = () => undefined;

  constructor() {
    bits ??= { ice: iceCube().build(), slices: SLICE_KINDS.map((_, i) => rimSlice(i).build()), straw: straw().build(), umbrella: umbrella().build() };
    this.obj.add(this.water, this.face, this.deco, this.lines, this.glass);
    this.water.castShadow = true; this.glass.renderOrder = 4; this.water.frustumCulled = false;
    const add = (kind: CupSound, i: number, g: THREE.BufferGeometry, m: THREE.Material): void => { const obj = new THREE.Mesh(g, m); obj.visible = false; obj.castShadow = kind !== 'ice'; if (kind === 'ice') obj.renderOrder = 3; this.obj.add(obj); this.things.push({ obj, kind, i, on: false, t: 9, wait: 0, landed: true }); };
    for (let i = 0; i < ICE_MOST; i++) add('ice', i, bits.ice, ICE);
    for (let i = 0; i < SLICE_MOST; i++) add('slice', i, bits.slices[i]!, MAT.soft);
    add('straw', 0, bits.straw, MAT.soft); add('umbrella', 0, bits.umbrella, MAT.soft);
    this.obj.visible = false;
  }

  /** An empty, clean glass of this kind, with so many marks (0 = none drawn). */
  clean(id: string, marks: number): void {
    if (id !== this.id) { this.id = id; const s = shapes(id); this.water.geometry = s.water; this.glass.geometry = s.glass; this.deco.geometry = s.deco ?? NONE; this.deco.visible = !!s.deco; }
    const key = `${id}:${marks}`; let g = MARKS.get(key); if (marks && !g) MARKS.set(key, (g = cupMarks(id, marks).build())); this.lines.geometry = g ?? NONE; this.lines.visible = !!marks;
    this.layers = []; this.want = this.seen = 0; this.wave = 0; this.slope = this.slopeV = 0;
    for (const b of this.things) { b.on = false; b.t = 9; b.obj.visible = false; }
    this.obj.visible = true; this.paint();
  }

  /** The marks are only for who fills it. */
  set marked(on: boolean) { this.lines.visible = on && this.lines.geometry !== NONE; }
  get height(): number { return lerp(CUP.foot, CUP.full, this.seen); }
  get level(): number { return this.seen; }
  /** Colour of what is on top. */
  get color(): string { return this.layers[this.layers.length - 1]?.light ?? '#FFFFFF'; }

  /** The next water that falls in is of this colour. */
  begin(color: string, light: string): void {
    const last = this.layers[this.layers.length - 1];
    if (last && last.color === color) return;
    if (last) last.top = this.want;
    this.layers.push({ color, light, top: 9 });
    if (this.layers.length > 4) this.layers.shift();
    this.paint();
  }
  private paint(): void {
    for (let i = 0; i < 4; i++) { const l = this.layers[Math.min(i, this.layers.length - 1)]; if (l) this.w.colors[i]!.set(l.color).lerp(new THREE.Color(l.light), 0.22); this.w.tops[i] = l && i < this.layers.length - 1 ? lerp(CUP.foot, CUP.full, l.top) : 99; }
    const top = this.layers[this.layers.length - 1]; if (top) (this.face.material as THREE.MeshLambertMaterial).color.copy(lighten(top.light, 0.12));
  }
  /** Water is falling in: the surface trembles. */
  stir(k = 1): void { this.wave = Math.max(this.wave, k); }
  /** It is pushed along (its speed changed by `v`): the water leans. */
  push(v: number): void { this.slopeV += v; }
  empty(): void { this.want = 0; }
  forget(): void { this.layers = []; this.paint(); }

  /** What it has besides water, all of it. */
  put(p: { ice: number; slices: number; straw: boolean; umbrella: boolean }, quick = false): void {
    let n = 0;
    for (const b of this.things) {
      const on = b.kind === 'ice' ? b.i < p.ice : b.kind === 'slice' ? b.i < p.slices : b.kind === 'straw' ? p.straw : p.umbrella;
      if (on === b.on) continue;
      b.on = on; b.t = quick ? 9 : 0; b.wait = quick ? 0 : n++ * 0.09; b.landed = quick || !on; if (quick) b.obj.visible = on; else if (!on) this.onSound('out');
    }
  }
  private get iceCount(): number { let n = 0; for (const b of this.things) if (b.kind === 'ice' && b.on) n++; return n; }

  /** Where each thing rests: ice at the front against the glass, more of it behind and higher; slices round the rim. */
  private rest(b: Bit, t: number, p: THREE.Vector3, e: THREE.Euler): void {
    const y = this.height, id = this.id;
    if (b.kind === 'ice') {
      const n = this.iceCount, front = Math.min(3, n), back = b.i >= 3, a = back ? (n === 4 ? 0 : b.i === 3 ? -0.62 : 0.62) : (b.i - (front - 1) / 2) * 0.86;
      const bob = Math.sin(t * 2.1 + b.i * 1.9) * 0.006 * Math.min(1, this.seen * 8), h = Math.max(CUP.foot + 0.055, y - 0.012 + bob), r = back ? 0.062 : Math.max(0.05, cupWidth(id, h) - 0.034);
      p.set(Math.sin(a) * r, h + (back ? 0.082 : 0), Math.cos(a) * r - (back ? 0.05 : 0)); e.set(0.12 * Math.sin(b.i * 2.3 + t * 0.8), a * 0.8 + 0.3 * Math.sin(b.i * 4.1), 0.16 * Math.sin(b.i * 3.7 + t * 0.9));
    } else if (b.kind === 'slice') {
      const a = [-0.98, 0.98, Math.PI - 0.25][b.i]!, r = 0.182 + (id === 'tarro' ? -0.018 : id === 'gatito' ? -0.008 : 0);
      p.set(Math.sin(a) * r, CUP.h + (b.i === 2 ? 0.05 : 0.026), Math.cos(a) * r); e.set(-0.1, [-0.5, 0.5, 0.05][b.i]!, [0.35, -0.3, 0.1][b.i]!);
    } else { p.set(0, 0, 0); e.set(0, 0, 0); if (b.kind === 'straw') { p.x = 0.01; e.z = 0.015 * Math.sin(t * 1.3); } }
  }

  update(dt: number, t: number): void {
    if (!this.obj.visible) return;
    const was = this.seen; this.seen = damp(this.seen, this.want, 22, dt); if (Math.abs(this.seen - this.want) < 0.0005) this.seen = this.want;
    if (Math.abs(this.seen - was) > 0.002) this.wave = Math.max(this.wave, 0.35);
    this.wave = damp(this.wave, 0, 2.6, dt); this.slopeV += (-this.slope * 150 - this.slopeV * 5.5) * dt; this.slope += this.slopeV * dt;
    const y = this.height, on = this.seen > 0.012, lean = Math.max(-0.34, Math.min(0.34, this.slope));
    this.w.level.value = y; this.w.wave.value = 0.0045 * this.wave; this.w.tilt.value = lean;
    this.water.visible = this.face.visible = on;
    if (on) { const r = cupWidth(this.id, y); this.face.position.y = y; this.face.scale.set(r / Math.cos(Math.atan(lean)), 1, r); this.face.rotation.z = Math.atan(lean); }
    const p = _p, e = _e;
    for (const b of this.things) {
      if (!b.on && !b.obj.visible) continue;
      if (b.wait > 0) { b.wait -= dt; continue; }
      const before = b.t; b.t += dt; const o = b.obj; o.visible = true; this.rest(b, t, p, e);
      if (b.on) {
        const k = clamp01(b.t / FALL);
        if (k < 1) { o.position.set(p.x, p.y + (1 - k * k) * 0.62, p.z); o.rotation.set(e.x + (1 - k) * 2.2 * (b.kind === 'ice' ? 1 : 0), e.y + (1 - k) * (b.kind === 'umbrella' ? 5 : 1), e.z + (1 - k) * (b.kind === 'slice' ? 1.6 : 0)); o.scale.setScalar(Math.min(1, 0.4 + k)); }
        else {
          if (!b.landed) { b.landed = true; this.onSound(b.kind); if (b.kind === 'ice') { this.wave = 1; this.onSplash(this.height); } else this.push((hash01(b.i + 3) - 0.5) * 0.8); }
          const q = clamp01((b.t - FALL) / 0.32), dip = b.kind === 'ice' ? -0.05 * Math.sin(q * Math.PI) * (1 - q) : 0; o.position.set(p.x, p.y + dip, p.z); o.rotation.copy(e); o.scale.setScalar(b.t < FALL + 0.32 && b.kind !== 'ice' ? lerp(0.86, 1, easeOutBack(q)) : 1);
        }
      } else {
        // out it hops, to the side it was at, and is gone
        const k = clamp01(b.t / 0.42), side = p.x < 0 || b.kind === 'umbrella' ? -1 : 1;
        if (before === 0) o.userData.from = o.position.clone();
        const f = (o.userData.from as THREE.Vector3 | undefined) ?? p; o.position.set(f.x + side * k * 0.42, f.y + 1.5 * k - 1.9 * k * k, f.z + 0.08 * k); o.rotation.z = e.z - side * k * 4; o.scale.setScalar(1 - k * k);
        if (k >= 1) { o.visible = false; o.scale.setScalar(1); }
      }
    }
  }
}
const _p = new THREE.Vector3(), _e = new THREE.Euler();
