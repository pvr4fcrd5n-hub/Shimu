/**
 * What the games played at a spot of an island have in common (Laguna Cristal's geodes, singing crystals and
 * bowling): the scene takes the place of the spot's prop, brings the player and a friend to their places and
 * says where the camera looks. It only draws: rules, counting and timing live in the game's screen.
 */
import * as THREE from 'three';
import { TAU } from '../kit/math';
import type { Actor } from './actor';
import type { Particles } from './fx';
import type { Island, SpotInst } from './island';

export interface ShowView {
  x: number; y: number; z: number; yaw: number; pitch: number; across: number; tall: number; range: number;
  /** For a show that looks up: the camera never sinks below this height, however far back it has to stand. */
  floor?: number;
}
/** The tilt of a view once its distance is known. */
export const tiltOf = (v: ShowView, dist: number): number => (v.floor === undefined ? v.pitch : Math.max(v.pitch, Math.asin(Math.max(-1, Math.min(1, (v.floor - v.y) / dist)))));

export interface SpotShow {
  readonly group: THREE.Group;
  readonly active: boolean;
  enter(spot: SpotInst, isl: Island, player: Actor, friend: Actor | null): void;
  exit(): void;
  update(dt: number, t: number): void;
  billboard?(cam: THREE.Camera, t: number): void;
  /** `shape` = width over height of the part of the picture that no panel covers. */
  view(portrait: boolean, shape?: number): ShowView;
  /** The friend belongs to the scene now. True = its usual manners can wait. */
  watch(a: Actor, dt: number): boolean;
  /** This friend of the island is playing under another skin meanwhile: the one that walks about is put away. */
  hides?(npc: string, a?: Actor): boolean;
  /** A finger on the picture (its ray): true = the game takes it. */
  down?(ray: THREE.Ray): boolean;
  move?(ray: THREE.Ray): void;
  up?(cancelled: boolean): void;
  /** An instrument: every finger plays, each with its own way over the picture (`finger` = its id). Instead of the three above. */
  hands?: { down(ray: THREE.Ray, finger: number): boolean; move(ray: THREE.Ray, finger: number): void; up(finger: number): void };
}

export const rand = (a: number, b: number): number => a + Math.random() * (b - a);

/** Small sparks, for what is seen from close (those of the island are made to be seen from far). */
export function glints(fx: Particles, p: THREE.Vector3, n: number, color: string, force = 1): void {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU), v = rand(0.3, 1.2) * force;
    fx.one(i % 4 ? 'star' : 'puff', i % 3 ? color : '#FFFFFF', { x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * v, vy: rand(0.4, 1.7) * force, vz: Math.sin(a) * v * 0.7, grav: -2.4, drag: 1.5, max: rand(0.45, 1), size: i % 4 ? rand(0.16, 0.42) : rand(0.1, 0.2), wy: rand(-6, 6), wz: rand(-6, 6), grow: 0.05 });
  }
}

/** A soft star of light, about 1 in radius, flat on z (vertex colours carry its alpha). */
export function rays(n = 12): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, w = i % 2 ? 0.1 : 0.17, l = i % 2 ? 0.8 : 1.1;
    pos.push(0, 0, 0, Math.sin(a - w) * l, Math.cos(a - w) * l, 0, Math.sin(a + w) * l, Math.cos(a + w) * l, 0);
    col.push(1, 1, 1, 0.9, 1, 1, 1, 0, 1, 1, 1, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  return g;
}

/** A round glow that fades to nothing at its rim, flat on z, radius 1. */
export function halo(n = 40): THREE.BufferGeometry {
  const pos: number[] = [0, 0, 0], col: number[] = [1, 1, 1, 1], ix: number[] = [], rings: [number, number][] = [[0.22, 0.62], [0.45, 0.28], [0.72, 0.08], [1, 0]];
  rings.forEach(([r, a]) => { for (let i = 0; i < n; i++) { const q = (i / n) * TAU; pos.push(Math.sin(q) * r, Math.cos(q) * r, 0); col.push(1, 1, 1, a); } });
  for (let i = 0; i < n; i++) ix.push(0, 1 + ((i + 1) % n), 1 + i);
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { const a = 1 + j * n + i, b = 1 + j * n + ((i + 1) % n), c = a + n, d = b + n; ix.push(a, b, d, a, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(ix);
  return g;
}

/** Light that adds itself to the picture: rays, halos, rings. */
export const lightMaterial = (color = '#FFFFFF', add = true): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });

const FONT = "'DynaPuff Variable', 'DynaPuff', ui-rounded, 'Trebuchet MS', sans-serif";
/** Numbers for plaques, painted when their letters have arrived: `cells` across, each one square. */
export function numberSheet(labels: string[], ink = '#6A4A86', px = 128): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = px * labels.length; c.height = px;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const paint = (): void => {
    const x = c.getContext('2d'); if (!x) return;
    x.clearRect(0, 0, c.width, c.height); x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
    labels.forEach((s, i) => { x.font = `700 ${s.length > 2 ? px * 0.46 : s.length > 1 ? px * 0.6 : px * 0.78}px ${FONT}`; x.fillText(s, px * (i + 0.5), px * 0.54); });
    tex.needsUpdate = true;
  };
  paint(); void document.fonts?.load(`700 64px ${FONT}`).then(paint, () => undefined);
  return tex;
}
/** A flat square on z that shows cell `i` of a sheet of `n`. */
export function numberFace(i: number, n: number, size: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(size, size), uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let k = 0; k < uv.count; k++) uv.setX(k, (i + uv.getX(k)) / n);
  return g;
}
