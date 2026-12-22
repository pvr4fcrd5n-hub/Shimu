/**
 * Model contract: every world prop / item is a function that returns up to two merged geometries
 * (`hard` receives shadows: structures; `soft` is wrap-lit: foliage and small round things),
 * built with base at y = 0, centred on the origin, front facing +z.
 */
import * as THREE from 'three';
import { Geo, type V3 } from '../kit/geo';
import { MAT } from '../kit/material';

export type Params = Record<string, string | number | boolean | undefined>;

export interface Model {
  hard?: Geo;
  soft?: Geo;
  /** Collision footprint radius (0 or undefined = walk-through). */
  radius?: number;
  /** Extra collision circles in model space, for long things (fences, railings): [x, z, r]. */
  colliders?: [number, number, number][];
  /** Optional animated part, created per placement (kept out of the merged chunks). */
  dyn?: () => Dyn;
  /**
   * For a model that is only an animated part (nothing static to measure): how wide it is at each
   * height (model units), so the camera knows what it hides (see-through window, conversation views).
   */
  viewRings?: { bottom: number; top: number; r: number }[];
  /**
   * The flowers in it, for the light nobody sees (src/engine/world/blooms.ts): the middle of the petals, how big
   * (`r` as in `flower`), which drawing (counted on from the place it stands on), and how much it is a cup.
   */
  blooms?: { at: V3; r: number; kind: number; cup?: number }[];
  /** Preferred thumbnail framing: look-at height and distance multiplier. */
  thumb?: { y?: number; zoom?: number; yaw?: number };
}

export interface Dyn {
  obj: THREE.Object3D;
  update?(dt: number, t: number): void;
  /** Set on things whose seat moves (a swing, a trampoline). */
  ride?: Ride;
}

/**
 * A moving seat, in model space: `update` writes where the character on it goes (height, forward,
 * lean about x) and the room writes `busy` while somebody is on it. `pose` = what they do there
 * (plain sitting when absent).
 */
export interface Ride {
  busy: boolean;
  y: number;
  z: number;
  tilt: number;
  pose?: 'jump';
}

export type ModelFn = (p: Params, rnd: () => number) => Model;

const registry = new Map<string, ModelFn>();

export function defineModels(defs: Record<string, ModelFn>): void {
  for (const [id, fn] of Object.entries(defs)) registry.set(id, fn);
}

export function hasModel(id: string): boolean { return registry.has(id); }
export function modelIds(): string[] { return [...registry.keys()]; }

export function buildModel(id: string, p: Params = {}, rnd: () => number = Math.random): Model {
  const fn = registry.get(id);
  if (!fn) {
    // visible placeholder so missing models are obvious in galleries
    const g = new Geo();
    g.box(0.5, 0.5, 0.5, { at: [0, 0.25, 0], c: '#FF66CC' });
    return { hard: g, radius: 0.3 };
  }
  return fn(p, rnd);
}

/** Stand-alone object for galleries, thumbnails and dynamic placement. */
export function modelObject(m: Model, shadows = true): THREE.Group {
  const group = new THREE.Group();
  if (m.hard && m.hard.vertexCount) {
    const mesh = new THREE.Mesh(m.hard.build(), MAT.solid);
    mesh.castShadow = shadows; mesh.receiveShadow = shadows;
    group.add(mesh);
  }
  if (m.soft && m.soft.vertexCount) {
    const mesh = new THREE.Mesh(m.soft.build(), MAT.soft);
    mesh.castShadow = shadows;
    group.add(mesh);
  }
  if (m.dyn) {
    const d = m.dyn();
    group.add(d.obj);
    if (d.update) group.userData.update = d.update;
  }
  return group;
}

export const num = (p: Params, k: string, d: number): number => (typeof p[k] === 'number' ? (p[k] as number) : d);
export const str = (p: Params, k: string, d: string): string => (typeof p[k] === 'string' ? (p[k] as string) : d);
