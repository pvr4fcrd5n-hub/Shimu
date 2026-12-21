/**
 * Furniture pieces in the room: where a placement puts a model (the rules in PlacedFurniture and
 * src/engine/models/furniture.ts), a geometry cache shared by copies of one shape + colours, and a
 * small animated holder per piece (pop-in, squash-and-bounce on landing, lift while dragged, a
 * wiggle when tapped, a "no" shake, a soft outline while selected).
 */
import * as THREE from 'three';
import type { ItemId } from '../../core/types';
import { footprint, type Placement } from '../../core/room';
import { rng } from '../kit/geo';
import { MAT } from '../kit/material';
import { Spring, damp, dampAngle, easeOutBack } from '../kit/math';
import { buildModel, type Dyn } from '../models';
import type { Ride } from '../models/types';
import type { PieceInfo } from './catalog';
import { CELL } from './shell';

export interface Pose { x: number; y: number; z: number; yaw: number }

/** Height of the centre of a wall piece: pictures and clocks at eye level, long garlands up high. */
export function hangY(info: PieceInfo): number {
  const h = info.model?.h ?? 0.5;
  if (info.spec.w >= 4) return 1.92;
  return Math.min(1.36, 2.14 - h / 2);
}

/** Room-local pose of a piece standing at `p` (floor kinds stand at `baseY`, the surface under them). */
export function poseOf(info: PieceInfo, p: Placement, baseY: number, out: Pose = { x: 0, y: 0, z: 0, yaw: 0 }): Pose {
  if (info.spec.kind === 'wallhang') {
    const u = (p.x + info.spec.w / 2) * CELL, y = hangY(info);
    if (p.wall === 1) { out.x = 0; out.y = y; out.z = u; out.yaw = Math.PI / 2; }
    else { out.x = u; out.y = y; out.z = 0; out.yaw = 0; }
    return out;
  }
  const f = footprint(info.spec, p.rot);
  out.x = (p.x + f.w / 2) * CELL; out.z = (p.z + f.d / 2) * CELL;
  out.y = baseY + (info.spec.kind === 'rug' ? 0.002 : 0);
  out.yaw = (p.rot * Math.PI) / 2;
  return out;
}

export const samePlace = (a: Placement, b: Placement): boolean =>
  a.x === b.x && a.z === b.z && a.rot === b.rot && (a.wall ?? -1) === (b.wall ?? -1);

// ───────────────────────── geometry cache ─────────────────────────

interface Built { hard: THREE.BufferGeometry | null; soft: THREE.BufferGeometry | null; dyn?: () => Dyn; bounds: THREE.Box3; users: number }
const built = new Map<string, Built>();

function strSeed(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

function getBuilt(info: PieceInfo): { key: string; b: Built } {
  const key = info.shape + '|' + info.colors.join(',');
  let b = built.get(key);
  if (!b) {
    const params: Record<string, string> = {};
    info.colors.forEach((c, i) => { params['c' + i] = c; });
    const m = buildModel(info.shape, params, rng(strSeed(key)));
    const hard = m.hard && m.hard.vertexCount ? m.hard.build() : null;
    const soft = m.soft && m.soft.vertexCount ? m.soft.build() : null;
    const bounds = new THREE.Box3();
    if (hard) bounds.union(hard.boundingBox!);
    if (soft) bounds.union(soft.boundingBox!);
    if (bounds.isEmpty()) bounds.set(new THREE.Vector3(-0.2, 0, -0.2), new THREE.Vector3(0.2, 0.4, 0.2));
    b = { hard, soft, dyn: m.dyn, bounds, users: 0 };
    built.set(key, b);
  }
  return { key, b };
}

function release(key: string): void {
  const b = built.get(key);
  if (!b) return;
  if (--b.users > 0) return;
  b.hard?.dispose(); b.soft?.dispose();
  built.delete(key);
}

// ───────────────────────── outline (selected piece) ─────────────────────────

const OUTLINE_VERT = /* glsl */ `
uniform float uW;
void main() { vec3 p = position + normal * uW; gl_Position = projectionMatrix * modelViewMatrix * vec4( p, 1.0 ); }
`;
const OUTLINE_FRAG = /* glsl */ `
uniform vec3 uC;
void main() { gl_FragColor = vec4( uC, 1.0 );
  #include <colorspace_fragment>
}
`;
export const outlineMat = new THREE.ShaderMaterial({
  uniforms: { uW: { value: 0.022 }, uC: { value: new THREE.Color('#FFFFFF') } },
  vertexShader: OUTLINE_VERT, fragmentShader: OUTLINE_FRAG, side: THREE.BackSide,
});

// ───────────────────────── piece ─────────────────────────

export class Piece {
  readonly root = new THREE.Group();
  readonly inner = new THREE.Group();
  /** Model-space bounds (hit tests, framing). */
  readonly bounds: THREE.Box3;
  /** Where the piece shows (the room's data, or a pending move); `pose` is that place in room space. */
  place: Placement;
  readonly pose: Pose = { x: 0, y: 0, z: 0, yaw: 0 };
  lift = 0; liftT = 0;
  wiggle = 0; shake = 0;
  pop = 0;
  dying = false;
  private spring = new Spring(0, 240, 13);
  private travelling = false;
  private key: string;
  private meshes: THREE.Mesh[] = [];
  private outline: THREE.Mesh[] = [];
  private dynUpdate: ((dt: number, t: number) => void) | null = null;
  /** A seat that moves: where it carries the one sitting on it. */
  readonly ride: Ride | undefined;
  /** The moving part (fish, carousel ponies): its geometry belongs to this piece alone, materials are shared. */
  private dynObj: THREE.Object3D | null = null;

  constructor(public uid: string, readonly item: ItemId, readonly info: PieceInfo, place: Placement, baseY: number, appear: boolean) {
    const { key, b } = getBuilt(info);
    this.key = key; b.users++;
    this.bounds = b.bounds.clone();
    const flat = info.spec.kind === 'rug';
    if (b.hard) { const m = new THREE.Mesh(b.hard, MAT.solid); m.castShadow = !flat; m.receiveShadow = true; this.meshes.push(m); }
    if (b.soft) { const m = new THREE.Mesh(b.soft, MAT.soft); m.castShadow = !flat; this.meshes.push(m); }
    this.inner.add(...this.meshes);
    if (b.dyn) { const d = b.dyn(); this.dynObj = d.obj; this.inner.add(d.obj); this.dynUpdate = d.update ?? null; this.ride = d.ride; }
    this.root.add(this.inner);
    this.place = { ...place };
    poseOf(info, place, baseY, this.pose);
    this.root.position.set(this.pose.x, this.pose.y, this.pose.z);
    this.root.rotation.y = this.pose.yaw;
    this.pop = appear ? 0 : 1;
    if (flat) this.root.renderOrder = -1;
  }

  get wall(): boolean { return this.info.spec.kind === 'wallhang'; }

  /** Show the piece at `p` (gliding there unless `snap`). */
  moveTo(p: Placement, baseY: number, snap = false): void {
    this.place = { ...p };
    const prevX = this.pose.x, prevY = this.pose.y, prevZ = this.pose.z, prevYaw = this.pose.yaw;
    poseOf(this.info, p, baseY, this.pose);
    // turn the short way
    this.pose.yaw = prevYaw + Math.atan2(Math.sin(this.pose.yaw - prevYaw), Math.cos(this.pose.yaw - prevYaw));
    if (snap) { this.root.position.set(this.pose.x, this.pose.y, this.pose.z); this.root.rotation.y = this.pose.yaw; return; }
    if (Math.abs(prevX - this.pose.x) + Math.abs(prevY - this.pose.y) + Math.abs(prevZ - this.pose.z) + Math.abs(prevYaw - this.pose.yaw) > 0.001) this.travelling = true;
  }

  /** A squash-and-bounce (landing, popping in). */
  bounce(amount = 0.16): void { this.spring.v -= amount * 14; }

  setOutline(on: boolean): void {
    if (on === this.outline.length > 0) return;
    if (on) {
      for (const m of this.meshes) {
        const o = new THREE.Mesh(m.geometry, outlineMat);
        o.castShadow = false; o.receiveShadow = false;
        this.outline.push(o);
        this.inner.add(o);
      }
    } else {
      for (const o of this.outline) this.inner.remove(o);
      this.outline = [];
    }
  }

  /** False once a dying piece has shrunk away. */
  update(dt: number, t: number): boolean {
    const p = this.pose, r = this.root;
    this.lift = damp(this.lift, this.liftT, 16, dt);
    let tx = p.x, ty = p.y, tz = p.z;
    if (this.wall) { if (p.yaw > 0.1) tx += this.lift * 0.07; else tz += this.lift * 0.07; }
    else ty += this.lift * 0.16;
    const k = this.liftT > 0 ? 20 : 11;
    r.position.set(damp(r.position.x, tx, k, dt), damp(r.position.y, ty, k, dt), damp(r.position.z, tz, k, dt));
    r.rotation.y = dampAngle(r.rotation.y, p.yaw, 12, dt);
    if (this.travelling && Math.abs(r.position.x - tx) + Math.abs(r.position.y - ty) + Math.abs(r.position.z - tz) < 0.012 && Math.abs(r.rotation.y - p.yaw) < 0.03) {
      this.travelling = false;
      if (this.liftT === 0) this.bounce(0.12);
    }
    if (this.dying) this.pop = Math.max(0, this.pop - dt * 5);
    else if (this.pop < 1) this.pop = Math.min(1, this.pop + dt * 3.2);
    const s = this.dying ? this.pop : easeOutBack(this.pop);
    const sq = this.spring.step(0, dt);
    const up = 1 + this.lift * 0.04;
    this.inner.scale.set(s * up * (1 + sq * 0.55), s * up * (1 - sq), s * up * (1 + sq * 0.55));
    this.wiggle = Math.max(0, this.wiggle - dt * 2.2);
    this.shake = Math.max(0, this.shake - dt * 2.4);
    this.inner.rotation.z = Math.sin(t * 24) * 0.08 * this.wiggle * this.wiggle;
    this.inner.rotation.y = Math.sin(t * 36) * 0.2 * this.shake * this.shake;
    this.dynUpdate?.(dt, t);
    return !(this.dying && this.pop <= 0);
  }

  dispose(): void {
    this.setOutline(false);
    this.root.parent?.remove(this.root);
    this.dynObj?.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); });
    this.dynObj = null; this.dynUpdate = null;
    release(this.key);
  }
}
