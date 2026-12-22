/**
 * Critter rig: builds a species as a small hierarchy of merged meshes and animates it
 * procedurally (idle, walk/run, emotes, blink, look-at, ear/tail springs, squash & stretch).
 *
 *   root ─ all ─┬─ legL / legR
 *               └─ torso ─┬─ armL / armR (─ hand)
 *                         ├─ tail
 *                         └─ head ─┬─ earL / earR
 *                                  └─ eyeL / eyeR / mouth
 *
 * The owner moves `root` (position + rotation.y), sets `speed`, and calls `update(dt, time)`.
 */
import * as THREE from 'three';
import type { CritterLook, OutfitSlot } from '../../core/types';
import type { EmoteName } from '../api';
import { Geo, sg, withDetail, type V3, type Xf } from '../kit/geo';
import { MAT } from '../kit/material';
import { col, mix, shade, type ColorLike } from '../kit/palette';
import { Spring, TAU, clamp, clamp01, damp, easeInOut, hash01, lerp, smoothstep } from '../kit/math';
import { SPECIES_DEFS, type Cols, type HeadCtx, type SpeciesDef } from './species';

/** Standard body measurements (critter units; 1 ≈ the height to the top of the head). */
export const DIM = {
  hipY: 0.13, neckY: 0.445, shoulderX: 0.165, shoulderY: 0.385, hipX: 0.085,
  hand: [0, -0.185, 0.03] as V3,
  skull: { a: 0.3, b: 0.262, c: 0.268 },
  eyeX: 0.118,
};

/** Torso silhouette (radius, height) in root space: a chubby pear. */
export const TORSO: [number, number][] = [[0, 0.068], [0.09, 0.074], [0.16, 0.115], [0.192, 0.19], [0.19, 0.262], [0.17, 0.328], [0.14, 0.39], [0.106, 0.445], [0.08, 0.482]];
export const TORSO_Z = 0.9;

export type EmoteId = EmoteName | 'pick' | 'push' | 'hop' | 'give' | 'sleep' | 'eat' | 'water' | 'bounce';

interface EmoteDef { dur: number; hold?: boolean; upper?: boolean }
const EMOTES: Record<EmoteId, EmoteDef> = {
  wave: { dur: 1.7, upper: true }, cheer: { dur: 1.5 }, dance: { dur: 3.2 }, sit: { dur: 0, hold: true }, think: { dur: 2.2, upper: true },
  sad: { dur: 2.4 }, spin: { dur: 0.9 }, talk: { dur: 1.6, upper: true }, nod: { dur: 0.9, upper: true }, surprise: { dur: 0.9 },
  pick: { dur: 0.75 }, push: { dur: 0.95 }, hop: { dur: 0.45 }, give: { dur: 1.0, upper: true }, sleep: { dur: 0, hold: true }, eat: { dur: 1.3, upper: true },
  water: { dur: 1.3 }, bounce: { dur: 0, hold: true },
};

/** What an outfit piece adds to each body part (geometry in that part's space). */
export interface OutfitPart {
  /** Skull space: origin at the skull centre, modelled against the standard skull (DIM.skull). */
  head?: Geo;
  /** Eye-line space: origin at the skull centre lifted to eye height; lenses at x = ±DIM.eyeX. */
  face?: Geo;
  /** Neck space: origin at the neck (root y = DIM.neckY). */
  neck?: Geo;
  /** Root space, merged into the torso (clothes shells, backpacks, wings). */
  torso?: Geo;
  /** Arm space (shoulder at the origin, arm hangs along -y). */
  arm?: (side: 1 | -1) => Geo | null;
  /** Leg space (hip at the origin, leg hangs along -y, foot points +z). */
  leg?: (side: 1 | -1) => Geo | null;
  /** Held item: grip at the origin, +y up. */
  hand?: Geo;
  tuckEars?: boolean;
  hideTail?: boolean;
  /** Body clothes that cover the tummy: the rig skips the belly patch. */
  hideBelly?: boolean;
  /** How a held item is carried. */
  hold?: 'front' | 'up' | 'low';
}
export type OutfitParts = Partial<Record<OutfitSlot, OutfitPart>>;

type EyeMode = 'open' | 'happy' | 'closed' | 'sad' | 'wide';
type MouthMode = 'rest' | 'open' | 'o' | 'sad' | 'talk';

interface Pose {
  lift: number; squash: number; lean: number; roll: number; twist: number; spin: number; sit: number;
  headX: number; headY: number; headZ: number;
  armLs: number; armLr: number; armRs: number; armRr: number;
  legLs: number; legRs: number; legLr: number; legRr: number;
  ears: number; wag: number;
  eyes: EyeMode; mouth: MouthMode;
}
const NUM_KEYS = ['lift', 'squash', 'lean', 'roll', 'twist', 'spin', 'sit', 'headX', 'headY', 'headZ', 'armLs', 'armLr', 'armRs', 'armRr', 'legLs', 'legRs', 'legLr', 'legRr', 'ears', 'wag'] as const;
type NumKey = typeof NUM_KEYS[number];

const Z = new THREE.Vector3(0, 0, 1);
const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();

// ───────────────────────── head surface ─────────────────────────

export interface Head extends HeadCtx {
  /** Skull geometry; with `paint`, a per-vertex belly weight is stored in the `w` attribute. */
  skull(paint?: (dx: number, dy: number, dz: number) => number): THREE.BufferGeometry;
  muzzleAt: V3 | null;
}

export function headCtx(def: SpeciesDef): Head {
  const { a, b, c, y: cy, z: cz } = def.head;
  const lowB = b * 0.95;
  const by = (dy: number): number => (dy < 0 ? lowB : b);
  const cheek = (dy: number): number => 1 + 0.07 * smoothstep(0.3, -0.7, dy);
  const cheekZ = (dy: number): number => 1 + 0.035 * smoothstep(0.3, -0.6, dy);
  const surf = (dx: number, dy: number, dz: number): V3 => [a * dx * cheek(dy), cy + dy * by(dy), cz + c * dz * (dz > 0 ? cheekZ(dy) : 1)];
  const nrm = (dx: number, dy: number, dz: number, out = new THREE.Vector3()): THREE.Vector3 => out.set(dx / (a * cheek(dy)), dy / by(dy), dz / c).normalize();
  const front = (x: number, y: number): [number, number, number] => {
    const dy = clamp(y / by(y), -0.985, 0.985);
    const dx = clamp(x / (a * cheek(dy)), -0.985, 0.985);
    return [dx, dy, Math.sqrt(Math.max(0.0009, 1 - dx * dx - dy * dy))];
  };
  const lifted = (p: V3, n: THREE.Vector3, lift: number): V3 => [p[0] + n.x * lift, p[1] + n.y * lift, p[2] + n.z * lift];

  const P = (x: number, y: number, lift = 0): V3 => { const d = front(x, y); return lifted(surf(d[0], d[1], d[2]), nrm(d[0], d[1], d[2], _v), lift); };
  const D = (dx: number, dy: number, dz: number, lift = 0): V3 => {
    const l = Math.hypot(dx, dy, dz) || 1;
    return lifted(surf(dx / l, dy / l, dz / l), nrm(dx / l, dy / l, dz / l, _v), lift);
  };
  const Q = (x: number, y: number): THREE.Quaternion => { const d = front(x, y); return new THREE.Quaternion().setFromUnitVectors(Z, nrm(d[0], d[1], d[2], _v)); };

  const mz = def.muzzle;
  const muzzleAt: V3 | null = mz ? P(0, mz.y, -mz.d * 0.35) : null;
  /** Front-most face surface at (x, y): returns point and writes the normal to _v. */
  const face = (x: number, y: number): V3 => {
    const d = front(x, y);
    const p = surf(d[0], d[1], d[2]);
    nrm(d[0], d[1], d[2], _v);
    if (mz && muzzleAt) {
      const u = (x - muzzleAt[0]) / mz.w, v = (cy + y - muzzleAt[1]) / mz.h;
      const k = 1 - u * u - v * v;
      if (k > 0) {
        const zf = muzzleAt[2] + mz.d * Math.sqrt(k);
        if (zf > p[2]) { p[0] = x; p[1] = cy + y; p[2] = zf; _v.set(u / mz.w, v / mz.h, Math.sqrt(k) / mz.d).normalize(); }
      }
    }
    return p;
  };
  const F = (x: number, y: number, lift = 0): V3 => lifted(face(x, y), _v, lift);
  const FQ = (x: number, y: number): THREE.Quaternion => { face(x, y); return new THREE.Quaternion().setFromUnitVectors(Z, _v); };

  const skull = (paint?: (dx: number, dy: number, dz: number) => number): THREE.BufferGeometry => {
    const g = new THREE.SphereGeometry(1, sg(44, 26), sg(30, 18));
    const wts = paint ? new Float32Array(g.getAttribute('position').count) : null;
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const nor = g.getAttribute('normal') as THREE.BufferAttribute;
    const n = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      const dx = pos.getX(i), dy = pos.getY(i), dz = pos.getZ(i);
      const p = surf(dx, dy, dz);
      nrm(dx, dy, dz, n);
      if (wts && paint) wts[i] = paint(dx, dy, dz);
      pos.setXYZ(i, p[0], p[1], p[2]);
      nor.setXYZ(i, n.x, n.y, n.z);
    }
    if (wts) g.setAttribute('w', new THREE.BufferAttribute(wts, 1));
    return g;
  };

  return { a, b, c, cy, cz, P, F, D, Q, FQ, skull, muzzleAt };
}

// ───────────────────────── part builders ─────────────────────────

function colsOf(look: CritterLook): Cols {
  return {
    fur: look.fur, belly: look.belly, accent: look.accent,
    dark: mix('#3F2F52', look.fur, 0.06),
    furLo: shade(look.fur, 0.16),
  };
}

function luminance(c: ColorLike): number { const k = col(c); return 0.2126 * k.r + 0.7152 * k.g + 0.0722 * k.b; }

function defaultArm(g: Geo, c: ColorLike, paw: ColorLike | null): void {
  g.turned([[0, -0.22], [0.034, -0.214], [0.055, -0.186], [0.056, -0.15], [0.049, -0.09], [0.045, -0.03], [0.037, 0.012], [0, 0.03]], { c }, 12, 3);
  if (paw) g.ball(0.0585, { at: [0, -0.166, 0], s: [1, 0.92, 1], c: paw }, 12);
}

function defaultLeg(g: Geo, c: ColorLike, foot: ColorLike): void {
  g.turned([[0, -0.132], [0.045, -0.13], [0.064, -0.112], [0.062, -0.07], [0.058, -0.02], [0.05, 0.03], [0, 0.04]], { c }, 12, 3);
  g.ball(1, { at: [0, -0.099, 0.03], s: [0.063, 0.034, 0.084], c: foot }, 12);
}

interface EyeGeos { open: Geo; arc: Geo }

function eyeGeos(style: CritterLook['eyes'], S: number, c: Cols, ring: boolean): EyeGeos {
  const open = new Geo();
  const dark = c.dark;
  const hi = (x: number, y: number, r: number): void => { open.ball(r, { at: [x * S, y * S, 0.014], s: [1, 1, 0.6], c: '#FFFFFF', glow: 0.5 }, 8); };
  if (ring) open.ball(1, { at: [0, 0, -0.004], s: [0.046 * S, 0.054 * S, 0.014], c: '#FFF6E4' }, 14);
  if (style === 'dot') {
    open.ball(1, { s: [0.031 * S, 0.034 * S, 0.017], c: dark }, 14);
    hi(-0.009, 0.011, 0.0085);
  } else if (style === 'oval') {
    open.ball(1, { s: [0.031 * S, 0.045 * S, 0.017], c: dark }, 14);
    hi(-0.009, 0.018, 0.0095);
  } else if (style === 'sparkle') {
    open.ball(1, { s: [0.04 * S, 0.05 * S, 0.018], c: dark }, 16);
    open.ball(1, { at: [0, -0.017 * S, 0.006], s: [0.027 * S, 0.022 * S, 0.014], c: mix(dark, c.accent, 0.5) }, 12);
    hi(-0.013, 0.02, 0.0125);
    hi(0.014, -0.014, 0.0065);
  } else {
    // sleepy: a half-closed eye with a soft lid line
    open.dome(1, { at: [0, 0.012 * S, 0], rot: [0, 0, Math.PI], s: [0.037 * S, 0.036 * S, 0.017], c: dark }, 14);
    open.capsule(0.0065, 0.07 * S, { at: [0, 0.013 * S, 0.008], rot: [0, 0, Math.PI / 2], c: dark }, 6);
    hi(-0.011, -0.002, 0.007);
  }
  const arc = new Geo();
  const R = 0.03 * S, r = 0.0078, span = Math.PI * 0.78, a0 = (Math.PI - span) / 2;
  arc.hoop(R, r, { at: [0, -R * 0.55, 0.006], rot: [0, 0, a0], c: dark }, 12, 6, span);
  for (const e of [a0, a0 + span]) arc.ball(r, { at: [Math.cos(e) * R, Math.sin(e) * R - R * 0.55, 0.006], c: dark }, 6);
  return { open, arc };
}

interface MouthGeos { closed: Geo; open: Geo; frown: Geo }

function arcDown(g: Geo, cx: number, cy: number, R: number, r: number, span: number, c: ColorLike): void {
  // "‿" arc centred under (cx, cy)
  const a0 = Math.PI + (Math.PI - span) / 2;
  g.hoop(R, r, { at: [cx, cy, 0], rot: [0, 0, a0], c }, 10, 6, span);
  for (const e of [a0, a0 + span]) g.ball(r, { at: [cx + Math.cos(e) * R, cy + Math.sin(e) * R, 0], c }, 6);
}

function mouthGeos(kind: SpeciesDef['mouth'], c: Cols): MouthGeos {
  const closed = new Geo(), open = new Geo(), frown = new Geo();
  const dark = c.dark;
  const r = 0.0068;
  if (kind === 'smile') arcDown(closed, 0, 0.016, 0.026, r, Math.PI * 0.72, dark);
  else if (kind === 'w') { arcDown(closed, -0.0165, 0.012, 0.0165, r, Math.PI * 0.86, dark); arcDown(closed, 0.0165, 0.012, 0.0165, r, Math.PI * 0.86, dark); }
  else if (kind === 'wide') arcDown(closed, 0, 0.058, 0.07, r, Math.PI * 0.36, dark);
  if (kind !== 'none') {
    open.ball(1, { at: [0, -0.004, 0], s: [0.023, 0.019, 0.008], c: '#8A3555' }, 12);
    open.ball(1, { at: [0, -0.012, 0.003], s: [0.014, 0.008, 0.006], c: '#FF8FA8' }, 8);
    // "∩"
    const span = Math.PI * 0.7, a0 = (Math.PI - span) / 2, R = 0.022;
    frown.hoop(R, r, { at: [0, -0.026, 0], rot: [0, 0, a0], c: dark }, 10, 6, span);
    for (const e of [a0, a0 + span]) frown.ball(r, { at: [Math.cos(e) * R, Math.sin(e) * R - 0.026, 0], c: dark }, 6);
  }
  return { closed, open, frown };
}

let blobTex: THREE.Texture | null = null;
let blobMat: THREE.MeshBasicMaterial | null = null;
let blobGeo: THREE.BufferGeometry | null = null;
function blobMesh(): THREE.Mesh {
  if (!blobTex) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const ctx = cv.getContext('2d')!;
    const gr = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.55, 'rgba(255,255,255,0.75)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, 64, 64);
    blobTex = new THREE.CanvasTexture(cv);
    blobMat = new THREE.MeshBasicMaterial({ map: blobTex, color: '#3B2C7A', transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    blobGeo = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
  }
  const m = new THREE.Mesh(blobGeo!, blobMat!);
  m.renderOrder = 2;
  return m;
}

// ───────────────────────── the critter ─────────────────────────

export interface CritterOpts { blob?: boolean; seed?: number; shadows?: boolean; scale?: number; /** Mesh resolution, 1 = full (close-ups); world characters use less. */ detail?: number }

interface Eye { side: 1 | -1; group: THREE.Group; open: THREE.Mesh; arc: THREE.Mesh }

export class Critter {
  readonly root = new THREE.Group();
  /** Planar speed in world units per second (set by whoever moves the critter). */
  speed = 0;
  /** 0..1 excitement: tail wags, more bounce. */
  happy = 0;
  /** Extra scale multiplier (studio previews). */
  readonly scale: number;
  def: SpeciesDef;
  look: CritterLook;
  /** How high it is in the middle of a 'bounce', 0 … 1. */
  air = 0;
  /** Gallery override: freeze the walk phase / emote time. */
  dbg: { tau?: number; phase?: number; move?: number; run?: number } | null = null;

  private all = new THREE.Group();
  private torso = new THREE.Group();
  private head = new THREE.Group();
  private armL = new THREE.Group(); private armR = new THREE.Group();
  private legL = new THREE.Group(); private legR = new THREE.Group();
  private tailPivot = new THREE.Group(); private tail = new THREE.Group();
  private earPivL = new THREE.Group(); private earPivR = new THREE.Group();
  private earL = new THREE.Group(); private earR = new THREE.Group();
  private hand = new THREE.Group();
  private eyes: Eye[] = [];
  private mouthGroup = new THREE.Group();
  private mouthClosed: THREE.Mesh | null = null; private mouthOpen: THREE.Mesh | null = null; private mouthFrown: THREE.Mesh | null = null;
  private blob: THREE.Mesh | null = null;
  private meshes: THREE.Mesh[] = [];
  private outfit: OutfitParts = {};
  private shadows: boolean;
  private seed: number;
  /** Mesh resolution the body is built with. */
  readonly detail: number;

  private pose: Pose = { lift: 0, squash: 0, lean: 0, roll: 0, twist: 0, spin: 0, sit: 0, headX: 0, headY: 0, headZ: 0, armLs: 0, armLr: 0, armRs: 0, armRr: 0, legLs: 0, legRs: 0, legLr: 0, legRr: 0, ears: 0, wag: 0, eyes: 'open', mouth: 'rest' };
  private phase = 0; private moveW = 0; private runW = 0;
  private emote: EmoteId | null = null; private emoteT = 0; private emoteW = 0; private emoteHold = false; private emoteEnd: (() => void) | null = null;
  private fading: EmoteId | null = null;
  private nextBlink = 1; private blinkT = 0;
  private lookTarget: THREE.Vector3 | null = null; private lookYaw = 0; private lookPitch = 0;
  private earSpring = new Spring(0, 150, 9); private tailSpring = new Spring(0, 90, 8); private squashSpring = new Spring(0, 260, 14);
  private prevY = 0; private prevYaw = 0; private frame = 0;
  private holdMode: OutfitPart['hold'] | null = null;
  private handMesh: THREE.Mesh | null = null;
  private toolObj: THREE.Object3D | null = null;
  /**
   * How a held tool stands while `setTool` has one in the hand; the activity eases these each frame.
   * Arm swings as in the pose (rad: 0 hangs, 1.57 points ahead; `armR`/`armLr` out to the side, a
   * negative `armLr` reaches across), `tip` = how far the tool tips forward from upright, `lean` is
   * added to the body's lean, and `w` blends it all in (0 = as if nothing were held).
   */
  readonly toolPose = { armS: 1.1, armR: 0.15, armLs: 0, armLr: 0.3, tip: 0.5, lean: 0, w: 0 };
  private earRest: [THREE.Euler, THREE.Euler] = [new THREE.Euler(), new THREE.Euler()];
  private tailRest = new THREE.Euler();
  private tuck = false;

  constructor(look: CritterLook, opts: CritterOpts = {}) {
    this.look = look;
    this.def = SPECIES_DEFS[look.species];
    this.shadows = opts.shadows ?? true;
    this.seed = opts.seed ?? hash01(look.species.length * 7.3 + look.fur.charCodeAt(1));
    this.scale = opts.scale ?? 1;
    this.detail = opts.detail ?? 1;
    this.nextBlink = 0.6 + this.seed * 3;
    this.phase = this.seed * 6;

    this.root.add(this.all);
    this.all.add(this.legL, this.legR, this.torso);
    this.torso.add(this.armL, this.armR, this.tailPivot, this.head);
    this.tailPivot.add(this.tail);
    this.armR.add(this.hand);
    this.head.add(this.earPivL, this.earPivR, this.mouthGroup);
    this.earPivL.add(this.earL); this.earPivR.add(this.earR);
    this.torso.position.set(0, DIM.hipY, 0);
    this.head.position.set(0, DIM.neckY - DIM.hipY, 0);
    this.armL.position.set(DIM.shoulderX, DIM.shoulderY - DIM.hipY, 0);
    this.armR.position.set(-DIM.shoulderX, DIM.shoulderY - DIM.hipY, 0);
    this.legL.position.set(DIM.hipX, DIM.hipY, 0);
    this.legR.position.set(-DIM.hipX, DIM.hipY, 0);
    this.hand.position.set(DIM.hand[0], DIM.hand[1], DIM.hand[2]);
    for (const side of [1, -1] as const) {
      const group = new THREE.Group();
      this.head.add(group);
      this.eyes.push({ side, group, open: new THREE.Mesh(), arc: new THREE.Mesh() });
    }
    if (opts.blob ?? true) { this.blob = blobMesh(); this.blob.position.y = 0.025; this.root.add(this.blob); }
    this.rebuild();
  }

  // ───────── look & outfit ─────────

  setLook(look: CritterLook): void {
    this.look = look;
    this.def = SPECIES_DEFS[look.species];
    this.rebuild();
  }

  setOutfit(parts: OutfitParts): void {
    this.outfit = parts;
    this.rebuild();
  }

  /**
   * Hold `obj` in the right hand for an activity (the fishing rod) instead of the outfit's hand item;
   * null puts it away. Tool space: the grip at the origin, +y along the tool (see `toolPose`).
   */
  setTool(obj: THREE.Object3D | null): void {
    if (this.toolObj) this.hand.remove(this.toolObj);
    this.toolObj = obj;
    if (obj) this.hand.add(obj);
    if (this.handMesh) this.handMesh.visible = !obj;
    if (!obj) { this.toolPose.w = 0; this.hand.quaternion.identity(); }
  }

  get tool(): THREE.Object3D | null { return this.toolObj; }

  private skin: THREE.Material | null = null;
  /** Another material for the whole body and what it wears (a potion's rainbow); null = its own again. */
  setSkin(mat: THREE.Material | null): void {
    for (const m of this.meshes) if (m.material === (this.skin ?? MAT.soft)) m.material = mat ?? MAT.soft;
    this.skin = mat;
  }

  /** How high the body floats over the ground (own units): its round shadow stays down there. */
  float = 0;

  private put(parent: THREE.Object3D, g: Geo, cast: boolean, mat: THREE.Material = MAT.soft): THREE.Mesh {
    const m = new THREE.Mesh(g.build(), mat === MAT.soft && this.skin ? this.skin : mat);
    m.castShadow = cast && this.shadows;
    parent.add(m);
    this.meshes.push(m);
    return m;
  }

  private rebuild(): void {
    withDetail(this.detail, () => this.build());
  }

  private build(): void {
    for (const m of this.meshes) { m.parent?.remove(m); m.geometry.dispose(); }
    this.meshes.length = 0;
    const def = this.def, look = this.look, o = this.outfit;
    const c = colsOf(look);
    const H = headCtx(def);
    const f = def.face;
    const socks = look.marking === 'socks';
    const limb = def.limbs === 'accent' ? c.accent : def.limbs === 'belly' ? c.belly : c.fur;
    const pawCol = socks ? c.belly : null;
    const sc = def.scale * this.scale;
    this.root.scale.setScalar(sc);
    this.tuck = !!(o.head?.tuckEars);

    // torso
    const tg = new Geo();
    tg.turned(TORSO, { s: [1, 1, TORSO_Z], c: { y: [c.furLo, c.fur], pow: 0.6 } }, 26, 4);
    if (def.bellyPatch && !o.body?.hideBelly) tg.ball(1, { at: [0, 0.224, 0.062], s: [0.128, 0.138, 0.133], c: c.belly }, 20);
    def.torsoExtras?.(tg, c, look.marking);
    if (o.body?.torso) tg.merge(o.body.torso);
    if (o.back?.torso) tg.merge(o.back.torso);
    if (o.neck?.neck) tg.merge(o.neck.neck, { at: [0, DIM.neckY, 0] });
    if (o.neck?.torso) tg.merge(o.neck.torso);
    this.put(this.torso, tg, true).position.y = -DIM.hipY;

    // head
    const hg = new Geo();
    if (def.skullPaint) {
      const sk = H.skull((dx, dy, dz) => def.skullPaint!(dx, dy, dz, look.marking));
      const wt = sk.getAttribute('w') as THREE.BufferAttribute;
      const lo = col(c.furLo), hi = col(c.fur), be = col(c.belly), tmp = new THREE.Color();
      let i = 0;
      // Geo.add visits vertices in order, so the weight attribute can be read by index
      hg.add(sk, { c: { fn: (_p, _n, t) => tmp.copy(lo).lerp(hi, Math.pow(t, 0.42)).lerp(be, wt.getX(i++)) } });
    } else hg.add(H.skull(), { c: { y: [c.furLo, c.fur], pow: 0.42 } });
    if (def.muzzle && H.muzzleAt) {
      const mz = def.muzzle;
      const mc = mz.c === 'fur' ? c.fur : mz.c === 'mix' ? mix(c.fur, c.belly, 0.45) : c.belly;
      hg.ball(1, { at: H.muzzleAt, s: [mz.w, mz.h, mz.d], c: mc }, 18);
    }
    const blushC = mix(c.fur, '#FF7F9F', 0.58);
    for (const s of [-1, 1]) hg.ball(1, { at: H.P(s * f.blushX, f.blushY, 0), q: H.Q(s * f.blushX, f.blushY), s: [0.041, 0.026, 0.007], c: blushC }, 12);
    if (def.nose !== 'none') {
      const nc = def.noseColor === 'pink' ? '#F58BA6' : def.noseColor === 'accent' ? c.accent : c.dark;
      const q = H.FQ(0, f.noseY);
      if (def.nose === 'dot') hg.ball(1, { at: H.F(0, f.noseY, 0.002), q, s: [0.0155, 0.012, 0.01], c: nc }, 10);
      else if (def.nose === 'tri') hg.ball(1, { at: H.F(0, f.noseY, 0.002), q, s: [0.0165, 0.0115, 0.0095], c: nc }, 10);
      else {
        hg.ball(1, { at: H.F(0, f.noseY, 0.003), q, s: [0.026, 0.018, 0.014], c: nc }, 12);
        hg.ball(1, { at: H.F(-0.008, f.noseY + 0.006, 0.014), s: [0.007, 0.004, 0.003], c: '#FFFFFF' }, 6);
      }
    }
    def.headExtras?.(hg, c, H, look.marking);
    if (o.head?.head) hg.merge(o.head.head, this.hatXf());
    if (o.face?.face) hg.merge(o.face.face, this.faceXf());
    if (o.face?.head) hg.merge(o.face.head, this.hatXf());
    this.put(this.head, hg, true);

    // ears
    for (const side of [1, -1] as const) {
      const piv = side === 1 ? this.earPivL : this.earPivR, grp = side === 1 ? this.earL : this.earR;
      const eg = new Geo();
      const place = def.ear?.(side, eg, c, H) ?? null;
      piv.visible = !!place && !this.tuck;
      if (place) {
        piv.position.set(place.at[0], place.at[1], place.at[2]);
        const r = place.rot ?? [0, 0, 0];
        this.earRest[side === 1 ? 0 : 1].set(r[0], r[1], r[2]);
        piv.rotation.set(r[0], r[1], r[2]);
        this.put(grp, eg, true);
      }
    }

    // arms
    for (const side of [1, -1] as const) {
      const ag = new Geo();
      if (def.arm) def.arm(side, ag, c); else defaultArm(ag, limb, pawCol);
      const extra = o.body?.arm?.(side) ?? null;
      if (extra) ag.merge(extra);
      this.put(side === 1 ? this.armL : this.armR, ag, true);
    }
    // legs
    for (const side of [1, -1] as const) {
      const lg = new Geo();
      if (def.leg) def.leg(side, lg, c); else defaultLeg(lg, limb, socks ? c.belly : limb);
      const pants = o.body?.leg?.(side) ?? null;
      if (pants) lg.merge(pants);
      const shoe = o.feet?.leg?.(side) ?? null;
      if (shoe) lg.merge(shoe);
      this.put(side === 1 ? this.legL : this.legR, lg, true);
    }
    // tail
    {
      const g = new Geo();
      const place = def.tail?.(g, c, look.marking) ?? null;
      this.tailPivot.visible = !!place && !o.back?.hideTail && !o.body?.hideTail;
      if (place) {
        this.tailPivot.position.set(place.at[0], place.at[1] - DIM.hipY, place.at[2]);
        const r = place.rot ?? [0, 0, 0];
        this.tailRest.set(r[0], r[1], r[2]);
        this.put(this.tail, g, true);
      }
    }
    // hand item
    this.holdMode = null; this.handMesh = null;
    if (o.hand?.hand) {
      this.handMesh = this.put(this.hand, o.hand.hand, true);
      this.handMesh.visible = !this.toolObj; // a tool in the hand (the fishing rod) takes its place
      this.holdMode = o.hand.hold ?? 'front';
    }

    // face
    const onDark = luminance(look.fur) < 0.12;
    const eg = eyeGeos(look.eyes, f.eyeS, c, onDark);
    for (const e of this.eyes) {
      e.group.position.fromArray(H.P(e.side * f.eyeX, f.eyeY, 0.003));
      e.group.quaternion.copy(H.Q(e.side * f.eyeX, f.eyeY));
      e.open = this.put(e.group, eg.open, false);
      e.arc = this.put(e.group, eg.arc, false);
      e.arc.visible = false;
    }
    const mg = mouthGeos(def.mouth, c);
    this.mouthGroup.position.fromArray(H.F(0, f.mouthY, 0.004));
    this.mouthGroup.quaternion.copy(H.FQ(0, f.mouthY));
    this.mouthClosed = this.mouthOpen = this.mouthFrown = null;
    if (def.mouth !== 'none') {
      this.mouthClosed = this.put(this.mouthGroup, mg.closed, false);
      this.mouthOpen = this.put(this.mouthGroup, mg.open, false);
      this.mouthFrown = this.put(this.mouthGroup, mg.frown, false);
      this.mouthOpen.visible = this.mouthFrown.visible = false;
    }
    if (this.blob) this.blob.scale.setScalar(def.hover ? 0.2 : 0.3);
  }

  /** Transform that fits a hat modelled on the standard skull to this species' head. */
  hatXf(): Xf {
    const h = this.def.head, k = this.def.hat.s;
    return { at: [0, h.y + this.def.hat.dy, h.z], s: [(h.a / DIM.skull.a) * k, (h.b / DIM.skull.b) * k, (h.c / DIM.skull.c) * k] };
  }

  faceXf(): Xf {
    const h = this.def.head, f = this.def.face;
    return { at: [0, h.y + f.eyeY, h.z], s: [f.eyeX / DIM.eyeX, 1, h.c / DIM.skull.c] };
  }

  // ───────── control ─────────

  /** Start an emote. `hold` keeps looping poses (sit, sleep, talk, dance) until `stop()`. */
  play(name: EmoteId, opts: { hold?: boolean; onEnd?: () => void } = {}): void {
    if (this.emote && this.emote !== name) this.fading = this.emote;
    this.emote = name;
    this.emoteT = 0;
    this.emoteHold = opts.hold ?? !!EMOTES[name].hold;
    this.emoteEnd = opts.onEnd ?? null;
  }

  stop(): void {
    if (!this.emote) return;
    const end = this.emoteEnd;
    this.fading = this.emote;
    this.emote = null; this.emoteEnd = null;
    end?.();
  }

  get emoting(): EmoteId | null { return this.emote; }

  /** World-space point the head turns to (null = look ahead). */
  lookAt(p: THREE.Vector3 | null): void { this.lookTarget = p; }

  /** A quick squash (landing, being poked). */
  boing(amount = 0.18): void { this.squashSpring.v -= amount * 14; }

  dispose(): void {
    for (const m of this.meshes) m.geometry.dispose();
    this.meshes.length = 0;
    this.root.parent?.remove(this.root);
  }

  // ───────── animation ─────────

  update(dt: number, time: number): void {
    const def = this.def;
    const sc = def.scale * this.scale;
    const sp = this.speed / sc;
    const moving = sp > 0.15;
    this.moveW = damp(this.moveW, moving ? 1 : 0, 12, dt);
    this.runW = damp(this.runW, clamp01((sp - 3.7) / 1.3), 8, dt);
    if (moving) this.phase += dt * TAU * (1.4 + Math.min(sp, 6.5) * 0.25);
    if (this.dbg) {
      if (this.dbg.phase !== undefined) this.phase = this.dbg.phase;
      if (this.dbg.move !== undefined) this.moveW = this.dbg.move;
      if (this.dbg.run !== undefined) this.runW = this.dbg.run;
    }
    const m = this.moveW, r = this.runW, idle = 1 - m;
    const s = Math.sin(this.phase), c2 = Math.cos(this.phase * 2);
    const t = time + this.seed * 20;
    const P = this.pose;
    for (const k of NUM_KEYS) P[k] = 0;
    P.eyes = 'open'; P.mouth = 'rest';

    // idle: breathing, tiny sway
    const breath = Math.sin(t * 2.1);
    P.squash = breath * 0.012 * idle;
    P.armLr = P.armRr = 0.3 + breath * 0.035 * idle;
    P.headZ = Math.sin(t * 0.83) * 0.03 * idle;
    P.headX = Math.sin(t * 0.61 + 1.3) * 0.02 * idle;
    P.wag = Math.sin(t * 1.9) * 0.12;

    // walk / run cycle
    const amp = m * (0.8 + 0.25 * r);
    P.legLs = s * 0.85 * amp; P.legRs = -s * 0.85 * amp;
    P.armLs = -s * 0.7 * amp; P.armRs = s * 0.7 * amp;
    P.armLr += 0.14 * r * m; P.armRr += 0.14 * r * m;
    P.lift = (1 - c2) * 0.5 * (0.032 + 0.034 * r) * m;
    P.lean = (0.06 + 0.14 * r) * m;
    P.roll = s * 0.065 * m; P.twist = s * 0.11 * m;
    P.headZ += -s * 0.04 * m; P.headX += (c2 * 0.022 - 0.03) * m;
    P.wag += s * 0.3 * m;

    // held item: carry arm stays up
    if (this.holdMode && !this.toolObj) {
      const hold = this.holdMode;
      P.armRs = lerp(P.armRs * 0.25, hold === 'up' ? 2.5 : hold === 'low' ? 0.5 : 1.25, 1) + P.armRs * 0.2;
      P.armRr = hold === 'up' ? 0.25 : 0.2;
    }

    // hovering critters
    if (def.hover) {
      P.lift = Math.sin(t * 3.1) * 0.05;
      const flap = Math.sin(this.frame * 2.4);
      P.armLr = P.armRr = 0.15 + flap * 0.75;
      P.armLs = P.armRs = 0;
      P.legLs = P.legRs = 0.4;
      P.lean = 0.12 + 0.2 * m;
      P.roll = 0; P.twist = 0;
    }

    // a tool held for an activity (the fishing rod): both arms and the lean follow `toolPose`
    if (this.toolObj) {
      const T = this.toolPose, w = T.w;
      P.armRs = lerp(P.armRs, T.armS, w); P.armRr = lerp(P.armRr, T.armR, w);
      P.armLs = lerp(P.armLs, T.armLs, w); P.armLr = lerp(P.armLr, T.armLr, w);
      P.lean += T.lean * w;
    }

    // emote overlay (with cross-fade)
    if (this.emote) {
      const e = EMOTES[this.emote];
      if (moving && !e.upper) this.stop();
    }
    if (this.emote) {
      const e = EMOTES[this.emote];
      this.emoteT += dt;
      this.emoteW = damp(this.emoteW, 1, 14, dt);
      const tau = this.dbg?.tau ?? this.emoteT;
      if (this.dbg?.tau !== undefined) this.emoteW = 1;
      this.applyEmote(this.emote, tau, this.emoteW, t);
      if (!this.emoteHold && e.dur > 0 && this.emoteT >= e.dur) this.stop();
    } else if (this.fading) {
      this.emoteW = damp(this.emoteW, 0, 12, dt);
      if (this.emoteW < 0.02) { this.fading = null; this.emoteW = 0; }
      else this.applyEmote(this.fading, this.emoteT, this.emoteW, t);
      this.emoteT += dt;
    }

    this.applyPose(dt, t);
    this.applyFace(dt, t);
    this.frame++;
  }

  private applyEmote(name: EmoteId, tau: number, w: number, t: number): void {
    const P = this.pose;
    const to = (k: NumKey, v: number): void => { P[k] = lerp(P[k], v, w); };
    const add = (k: NumKey, v: number): void => { P[k] += v * w; };
    const face = (eyes: EyeMode, mouth: MouthMode): void => { if (w > 0.5) { P.eyes = eyes; P.mouth = mouth; } };
    const dur = EMOTES[name].dur || 1;
    const u = clamp01(tau / dur);
    switch (name) {
      case 'wave': {
        const wv = Math.sin(tau * 13);
        to('armRr', 2.45 + wv * 0.3); to('armRs', 0.1);
        to('headZ', 0.13); add('lift', Math.abs(Math.sin(tau * 6.5)) * 0.012);
        face('happy', 'open');
        break;
      }
      case 'cheer': {
        const j = Math.abs(Math.sin(tau * Math.PI / 0.5));
        to('armLr', 2.6 + Math.sin(tau * 18) * 0.12); to('armRr', 2.6 - Math.sin(tau * 18) * 0.12);
        to('armLs', 0.1); to('armRs', 0.1);
        to('lift', j * 0.17); add('squash', (j - 0.45) * 0.1);
        to('legLs', -0.25 * j); to('legRs', -0.25 * j); to('legLr', 0.25 * j); to('legRr', 0.25 * j);
        to('headX', -0.16); add('ears', -0.2); add('wag', Math.sin(t * 17) * 0.5);
        face('happy', 'open');
        break;
      }
      case 'dance': {
        const b = tau * TAU * 1.9;
        const sw = Math.sin(b / 2);
        to('roll', sw * 0.17); to('twist', sw * 0.28);
        to('lift', (1 - Math.cos(b)) * 0.5 * 0.055);
        to('armLr', 1.45 + sw * 1.0); to('armRr', 1.45 - sw * 1.0);
        to('armLs', 0.2); to('armRs', 0.2);
        to('legLr', Math.max(0, sw) * 0.35); to('legRr', Math.max(0, -sw) * 0.35);
        to('headZ', -sw * 0.14); add('wag', Math.sin(t * 15) * 0.4);
        if (Math.sin(b / 4) > 0) face('happy', 'open'); else face('open', 'open');
        break;
      }
      case 'bounce': {
        // on a trampoline: what is under it does the lifting (`air` 0 … 1)
        const j = this.air;
        to('armLr', 0.9 + j * 1.7 + Math.sin(tau * 16) * 0.1 * j); to('armRr', 0.9 + j * 1.7 - Math.sin(tau * 16) * 0.1 * j);
        to('armLs', 0.15); to('armRs', 0.15);
        to('legLs', 0.75 * j); to('legRs', 0.5 * j); to('legLr', 0.3 * j); to('legRr', 0.3 * j);
        add('squash', (j - 0.4) * 0.12); to('headX', -0.14 * j); add('ears', 0.3 - j * 0.6); add('wag', Math.sin(t * 15) * 0.5);
        face('happy', 'open');
        break;
      }
      case 'sit': {
        to('sit', 1); to('legLs', 1.42); to('legRs', 1.42); to('legLr', 0.2); to('legRr', 0.2);
        to('armLr', 0.22); to('armRr', 0.22); to('armLs', 0.35); to('armRs', 0.35);
        to('lean', -0.05);
        break;
      }
      case 'sleep': {
        to('sit', 1); to('legLs', 1.42); to('legRs', 1.42); to('legLr', 0.2); to('legRr', 0.2);
        to('armLr', 0.18); to('armRr', 0.18);
        to('headX', 0.3 + Math.sin(t * 1.3) * 0.03); to('headZ', 0.12); to('lean', 0.08);
        add('squash', Math.sin(t * 1.3) * 0.015); add('ears', 0.35);
        face('closed', 'rest');
        break;
      }
      case 'think': {
        to('armRs', 1.95); to('armRr', -0.45);
        to('headZ', -0.16); to('headX', -0.1); to('headY', 0.18);
        to('roll', -0.03);
        face('open', 'rest');
        break;
      }
      case 'sad': {
        to('headX', 0.36); to('lean', 0.1); to('armLr', 0.12); to('armRr', 0.12);
        add('ears', 0.55); to('roll', Math.sin(tau * 1.6) * 0.025); to('squash', -0.03);
        face('sad', 'sad');
        break;
      }
      case 'spin': {
        to('spin', easeInOut(u) * TAU); to('lift', Math.sin(u * Math.PI) * 0.13);
        to('armLr', 1.35); to('armRr', 1.35); add('ears', -0.15);
        face('happy', 'open');
        break;
      }
      case 'talk': {
        add('headX', Math.sin(tau * 8.5) * 0.04); add('headZ', Math.sin(tau * 3.1) * 0.05);
        to('armLr', 0.55 + Math.sin(tau * 4.2) * 0.2); to('armLs', 0.5 + Math.sin(tau * 3.3) * 0.15);
        face('open', 'talk');
        break;
      }
      case 'nod': {
        to('headX', 0.3 * (0.5 - 0.5 * Math.cos(u * TAU * 2)));
        face(u > 0.2 ? 'happy' : 'open', 'rest');
        break;
      }
      case 'surprise': {
        const k = Math.exp(-tau * 4.5);
        to('lift', Math.sin(Math.min(1, u * 2.4) * Math.PI) * 0.1);
        add('squash', k * Math.cos(tau * 20) * 0.12);
        to('armLr', 1.15); to('armRr', 1.15); to('armLs', -0.25); to('armRs', -0.25);
        to('headX', -0.12); add('ears', -0.35);
        face('wide', 'o');
        break;
      }
      case 'pick': {
        const k = Math.sin(u * Math.PI);
        to('lean', 0.85 * k); to('lift', -0.04 * k); to('armRs', 1.3 * k + 0.2); to('armRr', 0.1);
        to('headX', 0.25 * k); to('legLs', 0.15 * k); to('legRs', 0.15 * k);
        break;
      }
      case 'push': {
        const k = Math.sin(tau * 15) * (1 - u);
        to('armLs', 1.5 + k * 0.2); to('armRs', 1.5 + k * 0.2); to('armLr', 0.05); to('armRr', 0.05);
        to('lean', 0.18 + k * 0.08); to('legLs', -0.25); to('legRs', 0.2);
        face('open', 'open');
        break;
      }
      case 'hop': {
        to('lift', Math.sin(u * Math.PI) * 0.16); add('squash', Math.cos(u * TAU) * -0.06);
        to('armLr', 0.9); to('armRr', 0.9);
        break;
      }
      case 'give': {
        const k = Math.sin(clamp01(u * 1.25) * Math.PI);
        to('armRs', 1.4 * k + 0.2); to('armRr', 0.05); to('lean', 0.12 * k); to('headZ', 0.08 * k);
        face('happy', 'rest');
        break;
      }
      case 'eat': {
        const k = Math.sin(tau * 9);
        to('armRs', 1.9); to('armRr', -0.4 + k * 0.05); to('armLs', 1.7); to('armLr', -0.35);
        to('headX', 0.1 + k * 0.05);
        face('happy', k > 0 ? 'open' : 'rest');
        break;
      }
      case 'water': {
        const k = Math.sin(clamp01(u * 1.3) * Math.PI);
        to('armRs', 1.35); to('armRr', 0.15 + k * 0.25); to('lean', 0.2 * k); to('headX', 0.18 * k);
        break;
      }
    }
  }

  private applyPose(dt: number, t: number): void {
    const P = this.pose, def = this.def;
    const hover = def.hover ?? 0;
    const sq = P.squash + this.squashSpring.step(0, dt);
    const y = hover + P.lift - P.sit * 0.092;
    this.all.position.y = y;
    this.all.scale.set(1 - sq * 0.5, 1 + sq, 1 - sq * 0.5);
    this.all.rotation.y = P.spin;
    this.torso.rotation.set(P.lean, P.twist, P.roll);

    // head: pose + look-at
    let ly = 0, lp = 0;
    if (this.lookTarget) {
      this.head.getWorldPosition(_v);
      const dx = this.lookTarget.x - _v.x, dy = this.lookTarget.y - (_v.y + 0.2 * this.root.scale.y), dz = this.lookTarget.z - _v.z;
      const yaw = Math.atan2(dx, dz) - this.root.rotation.y - P.spin;
      const a = Math.atan2(Math.sin(yaw), Math.cos(yaw));
      if (Math.abs(a) < 1.9) { ly = clamp(a, -0.8, 0.8); lp = clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -0.3, 0.35); }
    }
    this.lookYaw = damp(this.lookYaw, ly, 7, dt);
    this.lookPitch = damp(this.lookPitch, lp, 7, dt);
    this.head.rotation.set(P.headX + this.lookPitch - P.lean * 0.6, P.headY + this.lookYaw - P.twist * 0.7, P.headZ - P.roll * 0.6, 'YXZ');

    // limbs
    this.armL.rotation.set(-P.armLs, 0, P.armLr);
    this.armR.rotation.set(-P.armRs, 0, -P.armRr);
    this.legL.rotation.set(-P.legLs, 0, P.legLr);
    this.legR.rotation.set(-P.legRs, 0, -P.legRr);
    if (this.toolObj) {
      // the tool keeps its own tilt whatever the arm does
      _q.copy(this.armR.quaternion).invert();
      this.hand.quaternion.copy(_q);
      this.hand.rotateX(this.toolPose.tip);
    } else if (this.holdMode) {
      // keep the held item upright whatever the arm does
      _q.copy(this.armR.quaternion).invert();
      this.hand.quaternion.copy(_q);
      this.hand.rotateZ(Math.sin(t * 2.3) * 0.04);
    }

    // springs: ears and tail lag behind the body
    const vy = dt > 0 ? (y - this.prevY) / dt : 0;
    this.prevY = y;
    const yawNow = this.root.rotation.y;
    let turn = dt > 0 ? (yawNow - this.prevYaw) / dt : 0;
    if (Math.abs(turn) > 20) turn = 0;
    this.prevYaw = yawNow;
    const m = this.moveW;
    const earT = clamp(-vy * 0.32, -0.6, 0.6) - m * (0.12 + 0.12 * this.runW) - P.ears;
    const ea = this.earSpring.step(earT, dt);
    const flop = def.earFlop ?? 'back';
    for (const side of [1, -1] as const) {
      const piv = side === 1 ? this.earPivL : this.earPivR;
      const rest = this.earRest[side === 1 ? 0 : 1];
      const twitch = Math.sin(t * 0.7 + side) > 0.985 ? 0.12 : 0;
      if (flop === 'back') piv.rotation.set(rest.x + ea * 0.9 + twitch, rest.y, rest.z + side * P.ears * 0.5);
      else piv.rotation.set(rest.x + m * 0.45 + this.runW * 0.3, rest.y, rest.z - side * ea * 1.1);
    }
    const wagFast = this.happy > 0.5 && def.wag ? Math.sin(t * 17) * 0.55 : 0;
    const ta = this.tailSpring.step(clamp(-turn * 0.12, -0.6, 0.6), dt);
    this.tailPivot.rotation.set(this.tailRest.x + clamp(vy * 0.1, -0.3, 0.3) - P.sit * 0.5, this.tailRest.y + ta + P.wag + wagFast, this.tailRest.z);

    if (this.blob) {
      const k = (def.hover ? 0.2 : 0.3) * (1 - clamp01((y - hover * 0.6) * 1.6) * 0.45);
      this.blob.scale.setScalar(k * (1 - Math.min(0.3, this.float * 0.4)));
      this.blob.position.y = 0.025 - this.float;
    }
  }

  private applyFace(dt: number, t: number): void {
    const P = this.pose;
    // blink
    if (t > this.nextBlink) {
      this.blinkT = 0.15;
      const h = hash01(this.frame * 0.37 + this.seed * 91);
      this.nextBlink = t + (h < 0.18 ? 0.28 : 2.2 + h * 3.6);
    }
    let lid = 1;
    if (this.blinkT > 0) {
      this.blinkT -= dt;
      const u = Math.min(1, Math.abs((1 - this.blinkT / 0.15) * 2 - 1)); // (a very slow frame overshoots)
      lid = 0.1 + 0.9 * u * u;
    }
    for (const e of this.eyes) {
      const arc = P.eyes === 'happy' || P.eyes === 'closed';
      e.open.visible = !arc; e.arc.visible = arc;
      if (arc) e.arc.rotation.z = P.eyes === 'closed' ? Math.PI : 0;
      else {
        const S = P.eyes === 'wide' ? 1.22 : 1;
        e.open.scale.set(S, S * lid * (P.eyes === 'sad' ? 0.84 : 1), 1);
        e.open.rotation.z = P.eyes === 'sad' ? -0.32 * e.side : 0;
      }
    }
    if (this.mouthClosed && this.mouthOpen && this.mouthFrown) {
      const mo = P.mouth;
      this.mouthClosed.visible = mo === 'rest';
      this.mouthFrown.visible = mo === 'sad';
      this.mouthOpen.visible = mo === 'open' || mo === 'o' || mo === 'talk';
      if (mo === 'open') this.mouthOpen.scale.set(1, 1, 1);
      else if (mo === 'o') this.mouthOpen.scale.set(0.62, 0.9, 1);
      else if (mo === 'talk') {
        const k = 0.5 + 0.5 * Math.sin(t * 13) * Math.sin(t * 5.3 + 1);
        this.mouthOpen.scale.set(0.8 + k * 0.2, 0.3 + k * 0.7, 1);
      }
    }
  }
}
