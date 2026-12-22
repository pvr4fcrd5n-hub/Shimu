/** What moves in the air over a page of the pop-up book: snow, bubbles, notes, little lights… */
import * as THREE from 'three';
import type { SceneFx } from '../../data/stories/types';
import { Geo } from '../kit/geo';
import { softMaterial } from '../kit/material';
import { TAU, damp, hash01, lerp, smoothstep } from '../kit/math';
import type { PageFormat } from './paperKit';

const FX_MAT = softMaterial({ wrap: 0.6, selfGlow: 0.55, side: THREE.DoubleSide });
const VEIL = softMaterial({ wrap: 0.9, selfGlow: 0.5, transparent: true, opacity: 0.5, depthWrite: false });
const FX_N = 30;
const FX_COLORS: Record<SceneFx, string[]> = {
  stars: ['#FFE27A', '#FFF6CF', '#FFD25E'], snow: ['#FFFFFF', '#EEF5FF'], rain: ['#9ADCF7', '#C4EDFC'], bubbles: ['#D9F7FF', '#FFFFFF', '#B8ECF7'],
  petals: ['#FF9CC0', '#FFC4D8', '#FFE0EA'], leaves: ['#8FD67E', '#F7C35C', '#F59A6A'], fireflies: ['#FFF08A', '#E9FF9E'], sparkles: ['#FFFFFF', '#FFE98A', '#C9B4F4'],
  hearts: ['#FF8FB4', '#FFB8D2', '#F0606A'], notes: ['#8E7BC9', '#3FAFC0', '#E86A9E'], zzz: ['#FFFFFF', '#D9DCFF'],
  lights: ['#FFE27A', '#FFF3C4', '#FFC94F'], dust: ['#FFF6DA', '#FFE9B8'], mist: ['#FFFFFF', '#E3EAFF'],
};
/** How many of each there are. */
const COUNT: Partial<Record<SceneFx, number>> = { rain: FX_N, snow: FX_N, zzz: 9, notes: 9, hearts: 9, stars: 14, lights: 26, dust: 24, mist: 10 };

const fxGeo = new Map<string, THREE.BufferGeometry>();
function shapeOf(kind: SceneFx): THREE.BufferGeometry {
  let geo = fxGeo.get(kind);
  if (geo) return geo;
  const g = new Geo(), c = '#FFFFFF';
  switch (kind) {
    case 'stars': case 'lights': g.star(kind === 'stars' ? 0.05 : 0.034, 0.02, { c }); break;
    case 'sparkles': g.star(0.045, 0.012, { c }, 4, 0.3, 0.05); break;
    case 'rain': g.ball(1, { s: [0.007, 0.04, 0.007], c }, 6); break;
    case 'petals': g.ball(1, { s: [0.028, 0.005, 0.018], c }, 8); break;
    case 'leaves': g.blade([[-0.035, 0, 0], [0, 0.006, 0], [0.035, 0, 0]], t => 0.018 * Math.sin(Math.PI * Math.min(0.98, t + 0.02)), 0.004, { c }, 6); break;
    case 'hearts': g.heart(0.075, 0.02, { c }); break;
    case 'notes': g.ball(1, { at: [-0.012, 0, 0], s: [0.02, 0.015, 0.01], rot: [0, 0, 0.4], c }, 8); g.box(0.007, 0.07, 0.007, { at: [0.006, 0.035, 0], c }, 0); g.box(0.03, 0.012, 0.007, { at: [0.019, 0.064, 0], rot: [0, 0, -0.4], c }, 0); break;
    case 'zzz': for (const y of [0.032, -0.032]) g.box(0.06, 0.014, 0.012, { at: [0, y, 0], c }, 0.004); g.box(0.075, 0.014, 0.012, { rot: [0, 0, 0.82], c }, 0.004); break;
    case 'mist': for (const [x, y, r] of [[-0.12, 0, 0.09], [0.02, 0.02, 0.12], [0.15, -0.004, 0.085]] as const) g.ball(1, { at: [x, y, 0], s: [r * 1.5, r * 0.42, r * 0.7], c }, 12); break;
    case 'dust': g.ball(0.007, { c }, 5); break;
    default: g.ball(kind === 'bubbles' ? 0.022 : kind === 'fireflies' ? 0.016 : 0.014, { c }, 8);
  }
  geo = g.build();
  fxGeo.set(kind, geo);
  return geo;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

/** Where each piece is depends only on the time. */
export class PageFx {
  readonly mesh: THREE.InstancedMesh;
  private kind: SceneFx | null = null; private next: SceneFx | null = null; private k = 0;
  /** Where hearts, notes and Zs come from (over somebody's head). */
  from: THREE.Vector3[] = [];

  constructor(private f: () => PageFormat) {
    this.mesh = new THREE.InstancedMesh(shapeOf('stars'), FX_MAT, FX_N);
    this.mesh.frustumCulled = false; this.mesh.visible = false;
    for (let i = 0; i < FX_N; i++) this.mesh.setColorAt(i, _c.set('#FFFFFF'));
  }

  set(kind: SceneFx | null): void { this.next = kind; }

  private swap(): void {
    this.kind = this.next;
    if (!this.kind) return;
    this.mesh.geometry = shapeOf(this.kind);
    this.mesh.material = this.kind === 'mist' ? VEIL : FX_MAT;
    const cs = FX_COLORS[this.kind];
    for (let i = 0; i < FX_N; i++) this.mesh.setColorAt(i, _c.set(cs[i % cs.length]));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt: number, t: number, up: boolean): void {
    const same = this.kind === this.next;
    this.k = damp(this.k, up && same && this.kind ? 1 : 0, up ? 3 : 9, dt);
    if (!same && this.k < 0.05) this.swap();
    this.mesh.visible = this.k > 0.02 && !!this.kind;
    if (!this.mesh.visible || !this.kind) return;
    const { hw, hd, back } = this.f(), kind = this.kind, W = hw * 0.9, D = hd * 0.86, H = back * 0.96;
    const n = COUNT[kind] ?? 20;
    for (let i = 0; i < n; i++) {
      const a = hash01(i * 3.1 + 1), b = hash01(i * 5.7 + 2), c = hash01(i * 9.3 + 3);
      let x = (a * 2 - 1) * W, y = 0, z = lerp(-0.55, 0.9, b) * D, s = 1, rx = 0, ry = 0, rz = 0;
      const fall = (sp: number, sway: number): void => { const u = (t * sp + c) % 1; y = H * (1 - u); x += Math.sin(t * 1.3 + i) * sway * u; s *= smoothstep(0, 0.08, u) * smoothstep(1, 0.93, u); };
      const rise = (sp: number, sway: number, top = H * 0.9): void => { const u = (t * sp + c) % 1; y = 0.04 + top * u; x += Math.sin(t * 1.6 + i * 2) * sway; s *= smoothstep(0, 0.12, u) * smoothstep(1, 0.8, u); };
      switch (kind) {
        case 'snow': fall(0.13 + b * 0.06, 0.12); break;
        case 'rain': fall(0.75 + b * 0.3, 0); break;
        case 'petals': fall(0.1 + b * 0.05, 0.2); rx = t * 2 + i; rz = t * 1.4 + i; break;
        case 'leaves': fall(0.12 + b * 0.05, 0.22); rx = Math.sin(t * 2 + i) * 0.9; ry = t * 1.2 + i; break;
        case 'bubbles': rise(0.12 + b * 0.09, 0.04); s *= 0.6 + a * 1.1; break;
        case 'stars': y = H * lerp(0.42, 0.95, c); z = lerp(-0.6, 0.1, b) * D; s *= 0.55 + 0.5 * Math.abs(Math.sin(t * 1.4 + i * 1.7)); ry = Math.sin(t * 0.8 + i) * 0.7; break;
        case 'fireflies': x += Math.sin(t * 0.7 + i * 2.1) * 0.2; y = 0.12 + H * 0.55 * c + Math.sin(t * 0.9 + i) * 0.08; z += Math.cos(t * 0.6 + i * 1.3) * 0.12; s *= 0.5 + 0.8 * Math.max(0, Math.sin(t * 2.2 + i * 2.4)); break;
        case 'sparkles': { const u = (t * 0.55 + c) % 1, j = Math.floor(t * 0.55 + c); x = (hash01(i * 3.1 + j * 7.7) * 2 - 1) * W; y = 0.08 + H * 0.8 * hash01(i * 1.9 + j * 3.3); s *= Math.sin(u * Math.PI) * 1.2; rz = t + i; break; }
        // up and round, wider and wider, like a flock let out of a jar
        case 'lights': { const u = (t * (0.1 + b * 0.05) + c) % 1, g = i * 2.4 + t * 1.1; x = Math.sin(g) * W * lerp(0.14, 0.92, u); z = lerp(0.1, -0.35, u) * D + Math.cos(g) * D * 0.4 * (1 - u * 0.5); y = 0.1 + H * 0.95 * u; s *= smoothstep(0, 0.1, u) * smoothstep(1, 0.86, u) * (0.75 + 0.45 * Math.sin(t * 5 + i)); ry = t * 1.6 + i; break; }
        case 'dust': x = lerp(-0.75, 0.35, a) * W + Math.sin(t * 0.3 + i) * 0.1; y = H * lerp(0.16, 0.9, c) + Math.sin(t * 0.25 + i * 1.7) * 0.07; s *= 0.5 + 0.6 * Math.abs(Math.sin(t * 0.7 + i * 2.2)); break;
        case 'mist': { const u = (t * (0.02 + b * 0.014) + c) % 1; x = lerp(-1.1, 1.1, u) * W * (i % 2 ? 1 : -1); y = 0.05 + b * 0.08 + Math.sin(t * 0.6 + i) * 0.012; z = lerp(-0.7, 0.95, a) * D; s *= (0.8 + c * 0.7) * smoothstep(0, 0.18, u) * smoothstep(1, 0.82, u); break; }
        case 'hearts': case 'notes': case 'zzz': {
          const from = this.from.length ? this.from[i % this.from.length] : null;
          rise(kind === 'zzz' ? 0.2 : 0.24, 0.035, 0.5);
          if (from) { const u = (t * (kind === 'zzz' ? 0.2 : 0.24) + c) % 1; x = from.x + (a - 0.5) * 0.1 + u * (kind === 'zzz' ? 0.16 : (a - 0.5) * 0.5) + Math.sin(t * 2 + i) * 0.02; y += from.y; z = from.z + 0.06; }
          rz = Math.sin(t * 1.6 + i) * 0.3; s *= kind === 'zzz' ? 0.6 + 0.7 * ((t * 0.2 + c) % 1) : 1;
          break;
        }
      }
      _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry % TAU, rz)), _s.setScalar(Math.max(0.0001, s * this.k)));
      this.mesh.setMatrixAt(i, _m);
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void { this.mesh.dispose(); }
}
