/**
 * What the sets of the lesson pictures are made of: sky, hills, clouds, grounds and rooms. Everything is
 * still (one picture and it is gone), and drawn with the game's own soft materials.
 */
import * as THREE from 'three';
import { Geo, rng, type Paint, type Part } from '../kit/geo';
import { MAT } from '../kit/material';
import { lerp, smoothstep, TAU } from '../kit/math';
import { mix, type ColorLike } from '../kit/palette';
import { buildModel, type Params } from '../models';

/** The hour of a picture: the same colours the islands have (render/stage.ts), chosen for a picture that stands alone. */
export interface Light {
  sun: string; sunI: number; hemi: [string, string]; hemiI: number;
  /** The sky from the top down to the horizon. */
  sky: [string, string, string];
  rim: string; rimI: number; glow: number;
  /** Where the sun is: degrees up, and from the front to the side (negative = from the left). */
  el: number; az: number;
}
export const LIGHTS: Record<'day' | 'sunset' | 'night', Light> = {
  day: { sun: '#FFF3DA', sunI: 1.66, hemi: ['#DDEBFF', '#FBEAC6'], hemiI: 1.86, sky: ['#5DB4F2', '#93D3F8', '#DDF3F8'], rim: '#FFFFFF', rimI: 0.55, glow: 0, el: 50, az: -34 },
  sunset: { sun: '#FFB67A', sunI: 1.36, hemi: ['#E6CBF0', '#F8C89C'], hemiI: 1.58, sky: ['#8C9CE6', '#E9B4CB', '#FFD3A0'], rim: '#FFD9B0', rimI: 0.8, glow: 0.4, el: 30, az: -58 },
  night: { sun: '#C3CFFF', sunI: 0.86, hemi: ['#98A3EE', '#7480C4'], hemiI: 1.62, sky: ['#262C72', '#3E4A9C', '#6C7CC6'], rim: '#C7D2FF', rimI: 0.55, glow: 1, el: 48, az: -40 },
};

/** A set while it is being built. */
export class Kit {
  readonly root = new THREE.Group();
  /** What is solid takes shadows; what is soft (plants, clouds, cloth) only throws them. */
  readonly hard = new Geo();
  readonly soft = new Geo();
  /** Far things: no shadows at all. */
  readonly far = new Geo();
  private trash: (() => void)[] = [];

  constructor(readonly rnd: () => number, readonly light: Light, readonly time: 'day' | 'sunset' | 'night', readonly fine = true) {}

  /** A number between a and b, the same each time for the same picture. */
  r(a: number, b: number): number { return lerp(a, b, this.rnd()); }

  own(f: () => void): void { this.trash.push(f); }

  mesh(geo: THREE.BufferGeometry, mat: THREE.Material, o: { cast?: boolean; receive?: boolean; at?: [number, number, number]; own?: boolean } = {}): THREE.Mesh {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = !!o.cast; m.receiveShadow = !!o.receive;
    if (o.at) m.position.set(...o.at);
    this.root.add(m);
    this.trash.push(() => geo.dispose());
    if (o.own) this.trash.push(() => mat.dispose());
    return m;
  }

  /** A model of the game somewhere in the set (merged with the rest: it cannot move). */
  put(id: string, x: number, z: number, o: { y?: number; s?: number | [number, number, number]; turn?: number; p?: Params; far?: boolean; seed?: number } = {}): void {
    const m = buildModel(id, o.p ?? {}, rng(o.seed ?? Math.floor(this.rnd() * 9999)));
    const xf = { at: [x, o.y ?? 0, z] as [number, number, number], rot: [0, ((o.turn ?? 0) * Math.PI) / 180, 0] as [number, number, number], s: o.s ?? 1 };
    if (m.hard?.vertexCount) (o.far ? this.far : this.hard).merge(m.hard, xf);
    if (m.soft?.vertexCount) (o.far ? this.far : this.soft).merge(m.soft, xf);
    if (m.dyn) {
      const d = m.dyn(); d.update?.(0, 1.3);
      const g = new THREE.Group(); g.position.set(...xf.at); g.rotation.y = xf.rot[1]; if (typeof xf.s === 'number') g.scale.setScalar(xf.s); else g.scale.set(...xf.s);
      g.add(d.obj); this.root.add(g);
    }
  }

  /** The sky: three colours down to the horizon, with a warm light where the sun is. */
  sky(o: { glow?: string; at?: [number, number]; stars?: boolean; tones?: [string, string, string] } = {}): void {
    const [top, mid, low] = o.tones ?? this.light.sky, W = 120, H = 44, g = new THREE.PlaneGeometry(W, H, 40, 44), P = g.getAttribute('position'), C = new Float32Array(P.count * 3);
    const [gx, gy] = o.at ?? [-13, 9];
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i) + H / 2 - 10, t = (y - 1.5) / 12;
      const c = t < 0.42 ? mix(low, mid, smoothstep(0, 0.42, t)) : mix(mid, top, smoothstep(0.42, 1, t));
      if (o.glow) c.lerp(mix(o.glow, '#FFFFFF', 0.2), 0.62 * Math.exp(-((x - gx) ** 2 + (y - gy) ** 2) / 90));
      C.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    const m = this.mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false }), { at: [0, H / 2 - 10, -46], own: true });
    m.renderOrder = -10;
    if (this.time === 'night' && o.stars !== false) {
      const s = new Geo();
      for (let i = 0; i < 110; i++) { const x = this.r(-30, 30), y = this.r(3.4, 14), k = 0.035 + this.rnd() ** 3 * 0.09; s.disc(k, { at: [x, y, 0], rot: [Math.PI / 2, 0, 0], c: this.rnd() < 0.25 ? '#FFE9B8' : '#EAF0FF' }, 7); }
      this.mesh(s.build(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false }), { at: [0, 0, -45], own: true }).renderOrder = -9;
    }
  }

  /** A heap of soft puffs. */
  cloud(x: number, y: number, z: number, s: number, c: [ColorLike, ColorLike] = this.time === 'day' ? ['#DCE7FA', '#FFFFFF'] : this.time === 'sunset' ? ['#E3B7DA', '#FFE6D2'] : ['#5661AE', '#8E9ADA']): void {
    const puffs: [number, number, number][] = [[0, 0, 1], [-0.95, -0.12, 0.72], [0.98, -0.1, 0.78], [-0.45, 0.42, 0.74], [0.46, 0.5, 0.7], [-1.62, -0.22, 0.46], [1.66, -0.2, 0.5]];
    const k = this.rnd() < 0.5 ? -1 : 1;
    // flat below, round above
    for (const [a, b, r] of puffs) this.far.ball(r * s, { at: [x + a * s * k, y + (b + (1 - r) * -0.34) * s, z - Math.abs(a) * 0.1], s: [1, 0.74, 0.6], c: { y: c }, glow: this.time === 'day' ? 0.1 : 0 }, 18);
  }

  /** A round hill far away. */
  hill(x: number, z: number, w: number, h: number, c: ColorLike, top: ColorLike = mix(c, '#FFFFFF', 0.24)): void {
    this.far.ball(1, { at: [x, -h * 0.5, z], s: [w, h * 1.5, w * 0.5], c: { fn: (p) => mix(c, top, smoothstep(0.3, 1, p.y)) } }, 40);
  }

  /** The floor of the outdoors: a wide sheet painted point by point, which dips away behind. */
  ground(paint: (x: number, z: number) => THREE.Color, o: { from?: number; to?: number; w?: number; bump?: number; dip?: number } = {}): void {
    const { from = 7, to = -15, w = 44, bump = 0.05, dip = 0.012 } = o, NX = this.fine ? 190 : 110, NZ = this.fine ? 130 : 80;
    const g = new THREE.PlaneGeometry(1, 1, NX, NZ).rotateX(-Math.PI / 2), P = g.getAttribute('position'), C = new Float32Array(P.count * 3), F = new Float32Array(P.count * 2), a = this.r(0, 9), b = this.r(0, 9);
    // close together where the picture is near, far apart behind and at the sides
    const wide = (t: number): number => { const u = Math.abs(t); return Math.sign(t) * (u < 0.8 ? (u / 0.8) * 6.6 : 6.6 + ((u - 0.8) / 0.2) ** 1.7 * (w / 2 - 6.6)); };
    const deep = (t: number): number => (t < 0.74 ? from - (t / 0.74) * (from + 4.4) : -4.4 + ((t - 0.74) / 0.26) ** 1.6 * (to + 4.4));
    for (let i = 0; i < P.count; i++) {
      const x = wide((i % (NX + 1)) / NX * 2 - 1), z = deep(1 - Math.floor(i / (NX + 1)) / NZ);
      const far = Math.max(0, -z - 3.4), side = Math.max(0, Math.abs(x) - 5.6);
      // flat where things stand; soft waves beyond
      const y = (Math.sin(x * 0.7 + a) + Math.sin(z * 0.9 + x * 0.3 + b)) * bump * Math.min(1, (far + side) * 0.5) - far * far * dip + Math.min(1, side) * 0.04;
      P.setXYZ(i, x, y, z);
      const c = paint(x, z); C.set([c.r, c.g, c.b], i * 3);
    }
    g.computeVertexNormals();
    g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aFx', new THREE.BufferAttribute(F, 2));
    this.mesh(g, MAT.solid, { receive: true });
  }

  /** Short tufts and tiny flowers scattered where nothing stands in the way. */
  sprinkle(n: number, where: () => [number, number], what: (g: Geo, x: number, z: number) => void): void {
    for (let i = 0; i < n; i++) { const [x, z] = where(); what(this.soft, x, z); }
  }

  /** The set as it is so far, as meshes. */
  finish(): THREE.Group {
    if (this.hard.vertexCount) this.mesh(this.hard.build(), MAT.solid, { cast: true, receive: true });
    if (this.soft.vertexCount) this.mesh(this.soft.build(), MAT.soft, { cast: true });
    if (this.far.vertexCount) this.mesh(this.far.build(), MAT.soft);
    return this.root;
  }

  dispose(): void { for (const f of this.trash) f(); this.trash.length = 0; }
}

/** Soft noise for painting grounds: 0 … 1. */
export function patches(seed: number): (x: number, z: number) => number {
  const a = (seed * 7.13) % TAU, b = (seed * 3.71) % TAU, c = (seed * 1.37) % TAU;
  return (x, z) => {
    const v = Math.sin(x * 0.55 + a + Math.sin(z * 0.7 + b)) + Math.sin(z * 0.82 + c + Math.sin(x * 0.47 + a)) * 0.9 + Math.sin((x + z) * 1.7 + b) * 0.3;
    return Math.min(1, Math.max(0, v / 4 + 0.5));
  };
}

/** Three blades of grass. */
export function tuft(g: Geo, x: number, z: number, s: number, c: [ColorLike, ColorLike]): void {
  for (const [a, h] of [[-0.42, 0.8], [0.02, 1], [0.44, 0.74]] as const) g.cone(0.028 * s, 0.17 * s * h, { at: [x + a * 0.07 * s, 0.07 * s * h, z], rot: [0.1, 0, -a], c: { y: c } }, 5);
}
/** A daisy, or a dot of a flower. */
export function bloom(g: Geo, x: number, z: number, s: number, c: ColorLike): void {
  g.cyl(0.008 * s, 0.01 * s, 0.1 * s, { at: [x, 0.05 * s, z], c: '#6CBF7E' }, 5);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; g.ball(0.026 * s, { at: [x + Math.cos(a) * 0.03 * s, 0.108 * s, z + Math.sin(a) * 0.03 * s], s: [1, 0.5, 1], c }, 6); }
  g.ball(0.02 * s, { at: [x, 0.118 * s, z], c: '#FFD36A' }, 6);
}

export type Painted = Part & { c: Paint };
