/** The jar that fills with honey, a word at a time: glass, honey that goes up and sways, its label, and the cloth lid of a full one. */
import * as THREE from 'three';
import { Geo, type V3 } from '../kit/geo';
import { MAT, softMaterial } from '../kit/material';
import { clamp01, damp, easeOutBack, lerp, Spring, TAU } from '../kit/math';
import { lighten, mix } from '../kit/palette';

const glassMat = softMaterial({ wrap: 0.8, rim: 1.4, transparent: true, opacity: 0.24, depthWrite: false });
const shineMat = softMaterial({ wrap: 1, selfGlow: 0.6, transparent: true, opacity: 0.62, depthWrite: false });
const honeyMat = softMaterial({ wrap: 0.7, rim: 0.9, selfGlow: 0.42 });

/** Inside: from the floor of the jar to where a full one ends. */
const LOW = 0.07, HIGH = 0.86, R = 0.4;

export class Jar {
  readonly root = new THREE.Group();
  private honey: THREE.Mesh; private top: THREE.Mesh; private lid: THREE.Mesh; private crown: THREE.Mesh; private geos: THREE.BufferGeometry[] = [];
  private k = 0; private to = 0; private slosh = new Spring(0, 90, 3.4); private jump = new Spring(0, 220, 9); private lidK = 0; private lidTo = 0; private gold = false;

  constructor() {
    const mesh = (g: Geo, m: THREE.Material): THREE.Mesh => { const b = g.build(); this.geos.push(b); return new THREE.Mesh(b, m); };
    const glass = new Geo();
    glass.turned([[0.02, 0], [0.38, 0.005], [0.455, 0.08], [0.465, 0.4], [0.455, 0.74], [0.38, 0.9], [0.335, 0.96], [0.335, 1.03]], { c: '#CDEBFA' }, 36, 5);
    const g = mesh(glass, glassMat); g.renderOrder = 4;
    // its two sides, drawn: it is always seen from the front
    const edge = new Geo();
    for (const s of [-1, 1]) edge.taper([[s * 0.38, 0.02, 0], [s * 0.455, 0.09, 0], [s * 0.466, 0.4, 0], [s * 0.455, 0.74, 0], [s * 0.385, 0.9, 0], [s * 0.338, 0.97, 0], [s * 0.338, 1.03, 0]], () => 0.017, { c: { y: ['#8CC4E2', '#C4E6F6'] } }, 30, 6);
    const ed = mesh(edge, softMaterial({ wrap: 0.9, rim: 0.6, transparent: true, opacity: 0.85 })); ed.renderOrder = 5;
    const lip = new Geo();
    lip.ring(0.342, 0.032, { at: [0, 1.03, 0], c: '#F1FBFF' }, 36, 10);
    lip.ring(0.4, 0.024, { at: [0, 0.03, 0], c: '#D8F0FC' }, 36, 8);
    const l = mesh(lip, softMaterial({ wrap: 0.8, rim: 1.6, transparent: true, opacity: 0.72 })); l.renderOrder = 5;
    const shine = new Geo();
    const streak = (a: number, y0: number, y1: number, w: number): void => { const at = (y: number): V3 => [Math.sin(a) * 0.472, y, Math.cos(a) * 0.472]; shine.taper([at(y0), at((y0 + y1) / 2), at(y1)], t => w * Math.sin(Math.PI * clamp01(t * 0.92 + 0.04)), { c: '#FFFFFF' }, 10, 6); };
    streak(-0.72, 0.3, 0.8, 0.03); streak(-0.5, 0.52, 0.78, 0.016); streak(0.9, 0.14, 0.4, 0.02);
    const s = mesh(shine, shineMat); s.renderOrder = 6;
    // honey: a body that grows and a top that leans
    const h = new Geo();
    h.turned([[0.02, 0], [0.34, 0.01], [R, 0.09], [R, 0.5], [R, 1]], { c: { y: ['#E8851E', '#FFB83A'] } }, 32, 5);
    this.honey = mesh(h, honeyMat); this.honey.position.y = LOW;
    const t = new Geo();
    t.ball(1, { s: [R, 0.03, R], c: '#FFD063' }, 30);
    for (const [x, z, r] of [[0.12, 0.18, 0.035], [-0.16, 0.1, 0.028], [0.02, -0.14, 0.03]] as const) t.ball(r, { at: [x, 0.022, z], c: '#FFE9AE' }, 9);
    this.top = mesh(t, honeyMat);
    // the label: a flower with a bee's stripes
    const tag = new Geo();
    const bend = (w: number, h2: number, y: number, z: number, c: string): void => { const n = 14, pos: number[] = [], nor: number[] = [], idx: number[] = []; for (let i = 0; i <= n; i++) { const a = ((i / n) - 0.5) * w; for (const q of [-0.5, 0.5]) { pos.push(Math.sin(a) * z, y + q * h2, Math.cos(a) * z); nor.push(Math.sin(a), 0, Math.cos(a)); } } for (let i = 0; i < n; i++) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); f.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); f.setIndex(idx); tag.add(f, { c }); };
    bend(1.24, 0.4, 0.43, 0.476, '#F29BB8'); bend(1.14, 0.345, 0.43, 0.479, '#FFF7E6');
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; tag.ball(1, { at: [Math.cos(a) * 0.072, 0.43 + Math.sin(a) * 0.072, 0.487], s: [0.052, 0.052, 0.012], c: '#FFB7CF' }, 12); }
    tag.ball(1, { at: [0, 0.43, 0.493], s: [0.05, 0.05, 0.014], c: '#FFC83D' }, 14);
    const tg = mesh(tag, MAT.soft); tg.renderOrder = 7;
    // the lid of a full jar: cloth with dots, tied with a ribbon
    const cloth = new Geo();
    cloth.turned([[0.5, -0.13], [0.45, -0.06], [0.37, -0.02], [0.375, 0.04], [0.36, 0.09], [0.24, 0.13], [0.01, 0.145]], { c: { y: ['#FF8FB5', '#FFB5CD'] } }, 44, 5);
    for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU; cloth.ball(0.03, { at: [Math.cos(a) * 0.27, 0.122, Math.sin(a) * 0.27], s: [1, 0.35, 1], c: '#FFFFFF' }, 8); if (i % 2) cloth.ball(0.028, { at: [Math.cos(a) * 0.12, 0.143, Math.sin(a) * 0.12], s: [1, 0.3, 1], c: '#FFFFFF' }, 8); }
    // (a hem that waves)
    const hem: V3[] = Array.from({ length: 45 }, (_, i): V3 => { const a = (i / 44) * TAU; return [Math.cos(a) * (0.5 + 0.022 * Math.sin(a * 11)), -0.13 + 0.02 * Math.sin(a * 11 + 1), Math.sin(a) * (0.5 + 0.022 * Math.sin(a * 11))]; });
    cloth.tube(hem, 0.016, { c: '#FFFFFF' }, 88, 6);
    cloth.ring(0.375, 0.026, { at: [0, 0, 0], c: '#7FC4F0' }, 36, 8);
    for (const q of [-1, 1]) { cloth.ball(1, { at: [q * 0.075, 0, 0.42], rot: [0, 0, q * 0.35], s: [0.075, 0.05, 0.03], c: { y: ['#5FAEE4', '#A6DBF9'] } }, 14); cloth.blade([[q * 0.01, -0.01, 0.42], [q * 0.05, -0.08, 0.46], [q * 0.085, -0.16, 0.45]], () => 0.022, 0.008, { c: '#7FC4F0' }, 6, [0, 0, 1]); }
    cloth.ball(0.03, { at: [0, 0, 0.436], c: '#D3EEFC' }, 10);
    this.lid = mesh(cloth, MAT.thin); this.lid.visible = false; this.lid.renderOrder = 7;
    // and the one of the contest, with a crown
    const cr = new Geo(), pts: V3[] = [];
    cr.turned([[0.4, -0.05], [0.4, 0.05], [0.36, 0.08], [0.01, 0.09]], { c: { y: ['#F0A72C', '#FFD968'] } }, 32, 3);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + 0.2, x = Math.cos(a) * 0.3, z = Math.sin(a) * 0.3; cr.cone(0.075, 0.24, { at: [x * 1.05, 0.19, z * 1.05], c: { y: ['#F5B436', '#FFE588'] } }, 10); cr.ball(0.044, { at: [x * 1.05, 0.325, z * 1.05], c: i % 2 ? '#FF9CC0' : '#8FD3F5' }, 10); pts.push([x, 0.1, z]); }
    this.crown = mesh(cr, MAT.soft); this.crown.visible = false; this.crown.renderOrder = 7;
    for (const m of [this.honey, tg, this.lid, this.crown, l]) m.castShadow = true;
    this.root.add(this.honey, this.top, g, ed, l, s, tg, this.lid, this.crown);
    this.level(0);
  }

  /** How full it is, 0 … 1. `now`: without the honey going up. */
  level(k: number, now = true): void { this.to = clamp01(k); if (now) this.k = this.to; this.set(); }
  /** A drop falls in. */
  plop(): void { this.slosh.v += (Math.random() > 0.5 ? 1 : -1) * 3; this.jump.v -= 1.3; }
  /** The lid comes down on it (`gold`: the one of the contest). `on: false` takes it off at once. */
  cover(on: boolean, gold = false): void { this.gold = gold; this.lidTo = on ? 1 : 0; if (!on) this.lidK = 0; }
  /** Its mouth, in the space it stands in. */
  mouth(out: THREE.Vector3): THREE.Vector3 { return out.set(this.root.position.x, this.root.position.y + 1.02 * this.root.scale.x, this.root.position.z); }
  /** The top of the honey, in the space it stands in. */
  surface(): number { return this.root.position.y + (LOW + (HIGH - LOW) * Math.max(0.02, this.k)) * this.root.scale.x; }
  hop(): void { this.jump.v += 3.4; }

  private set(): void {
    const y = (HIGH - LOW) * Math.max(0.001, this.k);
    this.honey.visible = this.top.visible = this.k > 0.004;
    this.honey.scale.y = y; this.top.position.y = LOW + y;
  }
  update(dt: number, t: number): void {
    if (this.k !== this.to) { this.k = Math.abs(this.to - this.k) < 0.002 ? this.to : damp(this.k, this.to, 4.5, dt); }
    this.set();
    const s = this.slosh.step(0, dt), j = this.jump.step(0, dt);
    this.top.rotation.set(Math.sin(t * 1.3) * 0.012 + s * 0.05, 0, s * 0.16 + Math.sin(t * 1.7) * 0.012);
    this.root.rotation.z = s * 0.02;
    const b = this.base;
    this.root.scale.set(b * (1 - j * 0.32), b * (1 + j * 0.5), b * (1 - j * 0.32));
    if (this.lidK !== this.lidTo) this.lidK = Math.min(1, this.lidK + dt * 2.6);
    const lid = this.gold ? this.crown : this.lid, k = easeOutBack(clamp01(this.lidK));
    this.lid.visible = !this.gold && this.lidK > 0.01; this.crown.visible = this.gold && this.lidK > 0.01;
    lid.position.y = lerp(1.9, 1.07, k); lid.scale.setScalar(Math.max(0.05, clamp01(this.lidK * 2.4))); lid.rotation.y = (1 - clamp01(this.lidK)) * 2.4;
  }
  base = 1;
  dispose(): void { for (const g of this.geos) g.dispose(); }
}

/** A drop of honey that flies (shared by all of them). */
export function dropGeo(): THREE.BufferGeometry {
  const g = new Geo();
  g.turned([[0.001, -0.1], [0.07, -0.075], [0.088, -0.02], [0.05, 0.07], [0.014, 0.14], [0.001, 0.17]], { c: { y: [mix('#FFB52E', '#F08A2C', 0.6), lighten('#FFC94F', 0.25)] } }, 16, 5);
  g.ball(0.016, { at: [-0.032, 0.0, 0.07], c: '#FFFBEA' }, 7);
  return g.build();
}
export const dropMat = honeyMat;
