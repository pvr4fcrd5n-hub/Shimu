/**
 * The eggs of Mi mascota: one shell per kind of pet (src/data/pets.ts), painted with its pattern,
 * cracking as it gets close to hatching, and made of two halves that meet along a zigzag, so it
 * can open. Origin at the bottom of the egg; the player is 1 tall, an egg about half of that.
 */
import * as THREE from 'three';
import type { PetSpeciesId } from '../../core/types';
import { PETS, type PetEggDef } from '../../data/pets';
import { Geo, rng } from '../kit/geo';
import { MAT } from '../kit/material';
import { TAU, clamp01 } from '../kit/math';
import { col, mix, type ColorLike } from '../kit/palette';

/** Shell shape: radius at the widest, the height below and above it; where it splits (0 bottom … 1 top, as an angle), the zigzag. */
export const EGG = { r: 0.2, low: 0.205, high: 0.315, split: 0.6, teeth: 9, tooth: 0.15 } as const;
/** Total height. */
export const EGG_H = EGG.low + EGG.high;

const _p = new THREE.Vector3(), _n = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
const _m = new THREE.Matrix4(), _up = new THREE.Vector3(0, 1, 0), _roll = new THREE.Quaternion(), _z = new THREE.Vector3(0, 0, 1);

/** A point of the shell and its normal: `u` around (rad, the front is u = π/2), `v` from 0 at the bottom tip to π at the top. */
function surf(u: number, v: number, p: THREE.Vector3, n?: THREE.Vector3): THREE.Vector3 {
  const a = v < Math.PI / 2 ? EGG.low : EGG.high, s = Math.sin(v), c = Math.cos(v);
  p.set(EGG.r * s * Math.cos(u), EGG.low - c * a, EGG.r * s * Math.sin(u));
  if (n) n.set((s * Math.cos(u)) / EGG.r, -c / a, (s * Math.sin(u)) / EGG.r).normalize();
  return p;
}

/** Where the two halves meet at `u`: a zigzag (as `v`). */
function rim(u: number): number {
  const k = (((u / TAU) * EGG.teeth) % 1 + 1) % 1;
  return Math.PI * EGG.split + (Math.abs(k * 2 - 1) - 0.5) * 2 * EGG.tooth;
}

/** Orientation that lays a flat shape (drawn facing +z) on the shell at normal `n`, turned by `roll`. */
function lay(n: THREE.Vector3, roll: number): THREE.Quaternion {
  _x.crossVectors(_up, n);
  if (_x.lengthSq() < 1e-6) _x.set(1, 0, 0);
  _x.normalize();
  _y.crossVectors(n, _x);
  const q = new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(_x, _y, n));
  return roll ? q.multiply(_roll.setFromAxisAngle(_z, roll)) : q;
}

/** One half of the shell as a grid that follows the zigzag exactly. */
function halfShell(top: boolean, rows: number): THREE.BufferGeometry {
  const seg = EGG.teeth * 4;
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= seg; i++) {
      const u = (i / seg) * TAU, r = rim(u);
      const v = top ? r + (Math.PI - r) * (j / rows) : r * (j / rows);
      surf(u, v, _p, _n);
      pos.push(_p.x, _p.y, _p.z); nor.push(_n.x, _n.y, _n.z);
    }
  }
  const w = seg + 1;
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) {
    const a = j * w + i, b = a + 1, c = a + w, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

type Mark = { u: number; v: number; kind: 'dot' | 'star' | 'leaf' | 'scale'; r: number; c: ColorLike; roll: number };

/** The painted pattern of an egg: where every mark is (never across the zigzag). */
function marksOf(def: PetEggDef, seed: number): Mark[] {
  const R = rng(seed), out: Mark[] = [];
  const clear = (u: number, v: number, r: number): boolean => Math.abs(v - rim(u)) > r / EGG.r + 0.06 && v > 0.5 && v < Math.PI - 0.34;
  const put = (m: Mark): void => { if (clear(m.u, m.v, m.r)) out.push(m); };
  if (def.pattern === 'dots') {
    // polka dots in a loose spiral, big and small
    for (let i = 0; i < 26; i++) {
      const v = 0.6 + (i / 25) * (Math.PI - 1.05), u = i * 2.4 + R() * 0.3;
      put({ u, v, kind: 'dot', r: i % 3 === 0 ? 0.019 : 0.034, c: i % 3 === 0 ? def.mark2 : def.mark, roll: 0 });
    }
  } else if (def.pattern === 'scales') {
    // rows of scales, each row half a step from the one below
    const rows = [0.72, 1.02, 1.32, 2.42, 2.66];
    rows.forEach((v, j) => {
      const n = Math.max(6, Math.round(11 * Math.sin(v)));
      for (let i = 0; i < n; i++) put({ u: ((i + (j % 2) * 0.5) / n) * TAU, v, kind: 'scale', r: 0.04 * Math.sin(v) + 0.006, c: j % 2 ? def.mark2 : def.mark, roll: 0 });
    });
  } else if (def.pattern === 'stars') {
    for (let i = 0; i < 12; i++) put({ u: i * 2.4 + 0.4, v: 0.7 + (i / 11) * (Math.PI - 1.2), kind: 'star', r: 0.03 + (i % 2) * 0.012, c: def.mark, roll: R() * TAU });
    for (let i = 0; i < 16; i++) put({ u: i * 1.72 + 1.3, v: 0.62 + R() * (Math.PI - 1.1), kind: 'dot', r: 0.011, c: def.mark2, roll: 0 });
  } else {
    for (let i = 0; i < 14; i++) put({ u: i * 2.4 + 0.2, v: 0.68 + (i / 13) * (Math.PI - 1.16), kind: 'leaf', r: 0.04, c: i % 4 === 3 ? mix(def.mark, '#FFFFFF', 0.35) : def.mark, roll: (R() - 0.5) * 1.6 });
    for (let i = 0; i < 9; i++) put({ u: i * 2.1 + 1.1, v: 0.7 + R() * (Math.PI - 1.2), kind: 'dot', r: 0.013, c: def.mark2, roll: 0 });
  }
  return out;
}

function addMark(g: Geo, m: Mark): void {
  surf(m.u, m.v, _p, _n);
  const q = lay(_n, m.roll);
  const thin = 0.0075;
  const at: [number, number, number] = [_p.x - _n.x * thin * 0.35, _p.y - _n.y * thin * 0.35, _p.z - _n.z * thin * 0.35];
  if (m.kind === 'star') g.star(m.r, thin * 1.6, { at: [_p.x - _n.x * thin * 0.5, _p.y - _n.y * thin * 0.5, _p.z - _n.z * thin * 0.5], q, c: m.c });
  else if (m.kind === 'leaf') {
    g.ball(1, { at, q, s: [m.r * 0.5, m.r, thin], c: m.c }, 10);
  } else if (m.kind === 'scale') g.ball(1, { at, q, s: [m.r, m.r * 0.78, thin], c: m.c }, 10);
  else g.ball(1, { at, q, s: [m.r, m.r, thin], c: m.c }, 10);
}

/** A crack: straight little strokes from point to point over the shell. */
function addCrack(g: Geo, pts: [number, number][], w: number, c: ColorLike): void {
  for (let i = 0; i < pts.length - 1; i++) {
    surf(pts[i][0], pts[i][1], _a, _n); _a.addScaledVector(_n, 0.0016);
    surf(pts[i + 1][0], pts[i + 1][1], _b, _n); _b.addScaledVector(_n, 0.0016);
    const len = _a.distanceTo(_b);
    if (len < 1e-5) continue;
    const q = new THREE.Quaternion().setFromUnitVectors(_up, _x.subVectors(_b, _a).normalize());
    g.cyl(w, w, len + w, { at: [(_a.x + _b.x) / 2, (_a.y + _b.y) / 2, (_a.z + _b.z) / 2], q, c }, 5);
  }
}

/** How cracked an egg is drawn: 0 whole, 1 a first crack, 2 two long ones, 3 cracked all around (ready). */
export const crackLevel = (grow: number): number => Math.min(3, Math.floor(clamp01(grow) * 3 + 1e-6));

function cracksGeo(def: PetEggDef, level: number): THREE.BufferGeometry {
  const g = new Geo();
  const c = mix(def.shell[0], '#6A4F7C', 0.62);
  const F = Math.PI / 2; // the front
  if (level >= 1) addCrack(g, [[F - 0.5, 2.36], [F - 0.3, 2.2], [F - 0.36, 2.04], [F - 0.1, 1.94], [F - 0.14, 1.8]], 0.0058, c);
  if (level >= 2) {
    addCrack(g, [[F - 0.14, 1.8], [F + 0.1, 1.7], [F + 0.04, 1.56], [F + 0.3, 1.48]], 0.0058, c);
    addCrack(g, [[F - 0.3, 2.2], [F - 0.56, 2.12], [F - 0.62, 1.98]], 0.005, c);
    addCrack(g, [[F + 1.1, 2.3], [F + 0.9, 2.16], [F + 1.0, 2.02], [F + 0.78, 1.9]], 0.0058, c);
  }
  if (level >= 3) {
    // all the way around, exactly where it will open
    const seg = EGG.teeth * 2, ring: [number, number][] = [];
    for (let i = 0; i <= seg; i++) { const u = (i / seg) * TAU; ring.push([u, rim(u)]); }
    addCrack(g, ring, 0.0062, c);
  }
  if (!g.vertexCount) g.ball(0.0001, { at: [0, EGG.low, 0], c }, 5);
  return g.build();
}

export interface EggModel {
  /** Origin at the bottom of the egg. */
  root: THREE.Group;
  /** The two halves; each one turns about a point on the egg's axis at the height where they meet. */
  top: THREE.Group;
  bottom: THREE.Group;
  /** Draw the cracks for how close it is to hatching (0 … 1). */
  setGrow(grow: number): void;
  /** Hide the cracks (the halves are apart). */
  open(on: boolean): void;
  dispose(): void;
}

/** The height on the axis where the halves meet. */
export const EGG_SPLIT_Y = EGG.low - Math.cos(Math.PI * EGG.split) * EGG.high;

export function buildEgg(species: PetSpeciesId, grow = 0): EggModel {
  const def = PETS[species].egg;
  const c0 = col(def.shell[0]), c1 = col(def.shell[1]);
  const tint = new THREE.Color();
  const paint = { fn: (p: THREE.Vector3) => tint.copy(c0).lerp(c1, clamp01(p.y / EGG_H)) };
  const marks = marksOf(def, species.length * 31 + species.charCodeAt(0));
  const half = (top: boolean): THREE.Group => {
    const g = new Geo();
    g.add(halfShell(top, top ? 9 : 11), { c: paint });
    for (const m of marks) if ((m.v > rim(m.u)) === top) addMark(g, m);
    const mesh = new THREE.Mesh(g.build(), MAT.thin);
    mesh.castShadow = true;
    mesh.position.y = -EGG_SPLIT_Y;
    const pivot = new THREE.Group();
    pivot.position.y = EGG_SPLIT_Y;
    pivot.add(mesh);
    return pivot;
  };
  const top = half(true), bottom = half(false);
  let level = crackLevel(grow);
  const cracks = new THREE.Mesh(cracksGeo(def, level), MAT.solid);
  const root = new THREE.Group();
  root.add(bottom, top, cracks);
  return {
    root, top, bottom,
    setGrow(v: number): void {
      const l = crackLevel(v);
      if (l === level) return;
      level = l;
      cracks.geometry.dispose();
      cracks.geometry = cracksGeo(def, l);
    },
    open(on: boolean): void { cracks.visible = !on; },
    dispose(): void {
      for (const piv of [top, bottom]) (piv.children[0] as THREE.Mesh).geometry.dispose();
      cracks.geometry.dispose();
      root.parent?.remove(root);
    },
  };
}
