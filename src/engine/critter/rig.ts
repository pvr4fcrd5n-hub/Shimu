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
import type { EmoteName, PhotoFace } from '../api';
import { Geo, sg, withDetail, type V3, type Xf } from '../kit/geo';
import { MAT, SHADE, softMaterial } from '../kit/material';
import { col, mix, shade, type ColorLike } from '../kit/palette';
import { Spring, TAU, clamp, clamp01, damp, easeInOut, hash01, lerp, smoothstep } from '../kit/math';
import { furShell } from '../kit/fur';
import { CALM, Face, MASKS, type Mood } from './face';
import { HatFit } from './hatfit';
import { mark, noseGeo, padOf, pawArm, pawLeg, radiusAt, weightOf, within, type Mark } from './sculpt';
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

export type EmoteId = EmoteName | 'pick' | 'push' | 'hop' | 'give' | 'sleep' | 'eat' | 'water' | 'bounce' | 'drive' | 'no' | 'laugh' | 'take'
  /** Paws over the eyes, and a quick look between them now and then. */
  | 'peek'
  /** Modo foto: held until they are told otherwise (see PHOTO_BEST for the moment a picture is taken at). */
  | 'pSmile' | 'pWave' | 'pHeart' | 'pStar' | 'pJump' | 'pFly' | 'pHug' | 'pHugMe' | 'pLie' | 'pShy' | 'pView';

interface EmoteDef { dur: number; hold?: boolean; upper?: boolean }
const EMOTES: Record<EmoteId, EmoteDef> = {
  wave: { dur: 1.7, upper: true }, cheer: { dur: 1.5 }, dance: { dur: 3.2 }, sit: { dur: 0, hold: true }, think: { dur: 2.2, upper: true },
  sad: { dur: 2.4 }, spin: { dur: 0.9 }, talk: { dur: 1.6, upper: true }, nod: { dur: 0.9, upper: true }, surprise: { dur: 0.9 },
  pick: { dur: 0.75 }, push: { dur: 0.95 }, hop: { dur: 0.45 }, give: { dur: 1.0, upper: true }, sleep: { dur: 0, hold: true }, eat: { dur: 1.3, upper: true },
  water: { dur: 1.3 }, bounce: { dur: 0, hold: true }, drive: { dur: 0, hold: true }, no: { dur: 1.2, upper: true }, laugh: { dur: 1.9 }, take: { dur: 1.15, upper: true },
  peek: { dur: 0, hold: true },
  pSmile: { dur: 0, hold: true }, pWave: { dur: 0, hold: true }, pHeart: { dur: 0, hold: true }, pStar: { dur: 0, hold: true }, pJump: { dur: 0, hold: true }, pFly: { dur: 0, hold: true },
  pHug: { dur: 0, hold: true }, pHugMe: { dur: 0, hold: true }, pLie: { dur: 0, hold: true }, pShy: { dur: 0, hold: true }, pView: { dur: 0, hold: true },
};
/** Seconds into a pose that moves when it looks its best: a picture is taken there, whenever the button is pressed. */
const PHOTO_BEST: Partial<Record<EmoteId, number>> = { pWave: 0.12, dance: 0.4, pJump: 0.5, pStar: 0.5, cheer: 0.25, peek: 0.8 };
/** How long a jump for a photo lasts, and how much of it is spent up there. */
const LEAP = 1.0;
const leap = (tau: number): number => { const u = (tau % (LEAP * 1.25)) / LEAP; return u >= 1 ? 0 : 1 - Math.pow(Math.abs(u * 2 - 1), 3.2); };

/** What an outfit piece adds to each body part (geometry in that part's space). */
export interface OutfitPart {
  /** Skull space: origin at the skull centre, modelled against the standard skull (DIM.skull). */
  head?: Geo;
  /** Eye-line space: origin at the skull centre lifted to eye height; lenses at x = ±DIM.eyeX. */
  face?: Geo;
  /** Clear glass in front of the eyes, in the same space: they show through it. */
  glass?: Geo;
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
  /** A ring that is open on top (a tall crown): the ears stand beside it or come out of it, whole. */
  open?: boolean;
  hideTail?: boolean;
  /** Body clothes that cover the tummy: the rig skips the belly patch. */
  hideBelly?: boolean;
  /** Body clothes wider than the body: how far out they reach, [radius, height] from the hem up. */
  outline?: [number, number][];
  /** Something that hangs over whatever is worn (a cape, a shawl): built again to clear that outline. */
  over?: (outline: [number, number][]) => Geo;
  /** How a held item is carried. */
  hold?: 'front' | 'up' | 'low';
  /** A tail to wear: takes the place of its own and wags like it (tail space: base at the origin, growing toward -z). */
  tail?: { g: Geo; at: V3; rot?: V3 };
  /** Something on its own tail, in the same space (a medal, a bow). */
  onTail?: Geo;
  /** Little wings that buzz: one side, in its own space (root at the origin). They are see-through. */
  wing?: (side: 1 | -1) => { g: Geo; at: V3; rot?: V3 };
  /** A wide skirt (root space) that hangs from height `y`: it opens when its owner spins and swings when it turns. */
  skirt?: { g: Geo; y: number };
  /** The arms rest this far out (rad), on top of something wide. */
  arms?: number;
  /** Shoes that stand on something (skates): the paw inside sits this much higher. */
  raise?: number;
  /** A hood: it follows the whole head, wherever this species wears its hats. */
  hood?: boolean;
}
export type OutfitParts = Partial<Record<OutfitSlot, OutfitPart>>;

export type EyeMode = 'open' | 'happy' | 'closed' | 'sad' | 'wide';
export type MouthMode = 'rest' | 'open' | 'o' | 'sad' | 'talk';

interface Pose {
  lift: number; squash: number; lean: number; roll: number; twist: number; spin: number; sit: number;
  headX: number; headY: number; headZ: number;
  armLs: number; armLr: number; armRs: number; armRr: number;
  legLs: number; legRs: number; legLr: number; legRr: number;
  ears: number; wag: number; /** Lifts the tail (rad): on a ride it clears the seat. */ tail: number;
  /** 0 = on its feet … 1 = flat on its tummy, head towards where it looks. */ lie: number;
  /** That arm so much longer (1 = twice): short as they are, a paw that goes up stays behind the cheek, and none gets to the eyes. */ reachL: number; reachR: number;
  eyes: EyeMode; mouth: MouthMode;
}
const NUM_KEYS = ['lift', 'squash', 'lean', 'roll', 'twist', 'spin', 'sit', 'headX', 'headY', 'headZ', 'armLs', 'armLr', 'armRs', 'armRr', 'legLs', 'legRs', 'legLr', 'legRr', 'ears', 'wag', 'tail', 'lie', 'reachL', 'reachR'] as const;
export type NumKey = typeof NUM_KEYS[number];

const Z = new THREE.Vector3(0, 0, 1);
const _v = new THREE.Vector3(), _w = new THREE.Vector3();
const _q = new THREE.Quaternion();

/** Radius of an outline ([radius, height] from the hem up) at a height; 0 below its hem. */
const reach = (line: [number, number][], y: number): number => {
  if (y < line[0][1]) return 0;
  for (let i = 1; i < line.length; i++) if (y <= line[i][1]) { const [r0, y0] = line[i - 1], [r1, y1] = line[i]; return lerp(r0, r1, (y - y0) / Math.max(1e-6, y1 - y0)); }
  return line[line.length - 1][0];
};
const s2 = (phase: number): number => Math.sin(phase * 2);

// ───────────────────────── head surface ─────────────────────────

export interface Head extends HeadCtx {
  skull(): THREE.BufferGeometry;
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
    for (const o of def.domes ?? []) {
      const u = x - o.x, v = y - o.y, k = o.r * o.r - u * u - v * v;
      if (k > 0 && cz + o.z + Math.sqrt(k) > p[2]) { const w = Math.sqrt(k); p[0] = x; p[1] = cy + y; p[2] = cz + o.z + w; _v.set(u, v, w).normalize(); }
    }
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

  const skull = (): THREE.BufferGeometry => {
    const g = new THREE.SphereGeometry(1, sg(52, 28), sg(36, 20));
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const nor = g.getAttribute('normal') as THREE.BufferAttribute;
    const n = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      const dx = pos.getX(i), dy = pos.getY(i), dz = pos.getZ(i);
      const p = surf(dx, dy, dz);
      nrm(dx, dy, dz, n);
      pos.setXYZ(i, p[0], p[1], p[2]);
      nor.setXYZ(i, n.x, n.y, n.z);
    }
    return g;
  };

  return { a, b, c, cy, cz, P, F, D, Q, FQ, skull, muzzleAt, fur: 1, hat: false, room: () => Infinity, mark: () => { /* set when the head is painted */ } };
}

/** The colour and the fur of a head, at any point of its skull (in head space). */
function skullPaint(def: SpeciesDef, look: CritterLook, c: Cols, H: Head, F: number): { color: (p: THREE.Vector3) => THREE.Color; fuzz: (p: THREE.Vector3) => number } {
  const lo = col(c.furLo).clone(), hi = col(c.fur).clone(), be = col(c.belly).clone(), out = new THREE.Color(), f = def.face, low = H.b * 0.95;
  return {
    color: p => {
      const y = p.y - H.cy;
      out.copy(lo).lerp(hi, Math.pow(clamp01((y + low) / (H.b + low)), 0.42));
      if (def.skullPaint) {
        const dy = clamp(y / (y < 0 ? low : H.b), -1, 1), cheek = 1 + 0.07 * smoothstep(0.3, -0.7, dy);
        out.lerp(be, clamp01(def.skullPaint(clamp(p.x / (H.a * cheek), -1, 1), dy, clamp((p.z - H.cz) / H.c, -1, 1), look.marking)));
      }
      return out;
    },
    // short round the eyes and the mouth, long on the cheeks, the crown and behind
    fuzz: p => {
      const y = p.y - H.cy, front = smoothstep(-0.02, 0.12, p.z - H.cz);
      const e = Math.hypot(Math.abs(p.x) - f.eyeX, (y - f.eyeY) * 0.85), m = Math.hypot(p.x * 0.8, y - f.mouthY);
      const k = Math.min(smoothstep(0.035, 0.115, e), smoothstep(0.03, 0.11, m));
      // (pressed flat under a hat)
      return F * lerp(1.12, 0.22 + 0.78 * k, front) * (H.hat ? lerp(1, 0.25, smoothstep(0.05, 0.4, y / H.b)) : 1);
    },
  };
}

// ───────────────────────── part builders ─────────────────────────

function colsOf(look: CritterLook, f: number): Cols {
  return {
    f,
    fur: look.fur, belly: look.belly, accent: look.accent,
    dark: mix('#3F2F52', look.fur, 0.06),
    furLo: shade(look.fur, 0.16),
    stage: look.stage ?? 1,
  };
}

function luminance(c: ColorLike): number { const k = col(c); return 0.2126 * k.r + 0.7152 * k.g + 0.0722 * k.b; }

let blobTex: THREE.Texture | null = null;
/** Drawn with the solid things, over the ground and before the critters: a shadow never lies on top of its own feet. */
const BLOB_ORDER = 1, BODY_ORDER = 2;
/** The glass of what is worn over the eyes: thin enough for them to be seen well. */
const GLASS = softMaterial({ wrap: 0.7, rim: 0.4, transparent: true, opacity: 0.16, depthWrite: false });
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
    SHADE.spot.map = blobTex; SHADE.spot.needsUpdate = true;
    blobGeo = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
  }
  const m = new THREE.Mesh(blobGeo!, SHADE.spot);
  m.renderOrder = BLOB_ORDER;
  return m;
}

// ───────────────────────── the critter ─────────────────────────

export interface CritterOpts { blob?: boolean; seed?: number; shadows?: boolean; scale?: number; /** Mesh resolution, 1 = full (close-ups); world characters use less. */ detail?: number;
  /** It is dressed right after it is made (`setOutfit`): nothing is built until then, so it is built once. */ bare?: boolean }

export class Critter {
  readonly root = new THREE.Group();
  /** Planar speed in world units per second (set by whoever moves the critter). */
  speed = 0;
  /** 0..1 excitement: tail wags, more bounce. */
  happy = 0;
  /** Lifts the tail (rad), whatever else it is doing: a tail that beats time. */
  tailBeat = 0;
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
  private wingL = new THREE.Group(); private wingR = new THREE.Group();
  private skirt = new THREE.Group(); private skirtSpring = new Spring(0, 70, 9); private swingSpring = new Spring(0, 60, 6); private prevSpin = 0;
  private wingRest: [THREE.Euler, THREE.Euler] = [new THREE.Euler(), new THREE.Euler()]; private beat = 0; private beatT = 0;
  private face = new Face();
  /** The skins its fur stands in up close (`kit/fur.ts`). */
  private shells: THREE.Mesh[] = [];
  private blob: THREE.Mesh | null = null;
  private meshes: THREE.Mesh[] = [];
  private outfit: OutfitParts = {};
  private shadows: boolean;
  private seed: number;
  /** Mesh resolution the body is built with. */
  readonly detail: number;

  private pose: Pose = { lift: 0, squash: 0, lean: 0, roll: 0, twist: 0, spin: 0, sit: 0, headX: 0, headY: 0, headZ: 0, armLs: 0, armLr: 0, armRs: 0, armRr: 0, legLs: 0, legRs: 0, legLr: 0, legRr: 0, ears: 0, wag: 0, tail: 0, lie: 0, reachL: 0, reachR: 0, eyes: 'open', mouth: 'rest' };
  private phase = 0; private moveW = 0; private runW = 0;
  private emote: EmoteId | null = null; private emoteT = 0; private emoteW = 0; private emoteHold = false; private emoteEnd: (() => void) | null = null;
  private fading: EmoteId | null = null;
  private nextBlink = 1; private blinkT = 0;
  private mask: Exclude<PhotoFace, 'auto'> | null = null;
  private lookTarget: THREE.Vector3 | null = null; private lookYaw = 0; private lookPitch = 0; private lookWant = 0;
  private mood: Mood = { ...CALM }; private nextGlance = 0; private glance = 0; private gazeX = 0; private gazeY = 0;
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
  /**
   * How it sits or stands on a ride (`world/ride.ts` writes it each frame): the pose values the ride
   * asks for, blended in by `w` (0 = standing on its own feet, exactly as without a ride). `hands`:
   * both paws are on a handlebar, so what it carries is out of sight; else the carrying arm stays as it is.
   */
  readonly ridePose: { w: number; hands: boolean; keys: Partial<Record<NumKey, number>> } = { w: 0, hands: false, keys: {} };
  /** The face it keeps, whatever it does (the pictures of the lessons): 'cross' = brows down and a mouth to match. */
  mien: { eyes?: EyeMode; mouth?: MouthMode; cross?: boolean } | null = null;
  /** At the wheel ('drive'): where it is turned (−1 … 1, right is positive) and how high the arms go up for joy (0 … 1). */
  readonly wheel = { turn: 0, joy: 0 };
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
    this.torso.add(this.armL, this.armR, this.tailPivot, this.head, this.wingL, this.wingR, this.skirt);
    this.tailPivot.add(this.tail);
    this.armR.add(this.hand);
    this.head.add(this.earPivL, this.earPivR, this.face.mesh);
    this.earPivL.add(this.earL); this.earPivR.add(this.earR);
    this.hand.position.set(DIM.hand[0], DIM.hand[1], DIM.hand[2]);
    // arms turn about themselves first (the palm to the front), then swing
    this.armL.rotation.order = this.armR.rotation.order = 'XZY';
    if (opts.blob ?? true) { this.blob = blobMesh(); this.blob.position.y = 0.025; this.root.add(this.blob); }
    if (!opts.bare) this.rebuild();
  }

  // ───────── look & outfit ─────────

  setLook(look: CritterLook): void {
    this.look = look;
    this.def = SPECIES_DEFS[look.species];
    this.rebuild();
  }

  /** For a picture of what it carries on its back: its own tail is out of the way (after `setOutfit`). */
  tuckTail(): void { const b = this.outfit.back; if (!b?.tail && !b?.onTail) this.tailPivot.visible = false; }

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
    for (const m of this.meshes) if (m.material === (this.skin ?? MAT.fur)) m.material = mat ?? MAT.fur;
    for (const m of this.shells) m.visible = !mat;
    this.skin = mat;
  }

  /** How high the body floats over the ground (own units): its round shadow stays down there. */
  float = 0;

  private put(parent: THREE.Object3D, g: Geo, cast: boolean): THREE.Mesh {
    const m = new THREE.Mesh(g.build(), this.skin ?? MAT.fur);
    m.castShadow = cast && this.shadows; m.renderOrder = BODY_ORDER;
    parent.add(m);
    this.meshes.push(m);
    const shell = furShell(m.geometry, MAT.furShell);
    if (shell) { shell.renderOrder = BODY_ORDER; shell.visible = !this.skin; m.add(shell); this.shells.push(shell); }
    return m;
  }

  private clear(): void {
    for (const m of this.meshes) { m.parent?.remove(m); m.geometry.dispose(); }
    for (const m of this.shells) m.geometry.dispose();
    this.meshes.length = this.shells.length = 0;
  }

  private rebuild(): void {
    withDetail(this.detail, () => this.build());
  }

  private build(): void {
    this.clear();
    const def = this.def, look = this.look, o = this.outfit;
    const c = colsOf(look, def.fur ?? 1);
    const H = headCtx(def);
    const f = def.face;
    const socks = look.marking === 'socks';
    const limb = def.limbs === 'accent' ? c.accent : def.limbs === 'belly' ? c.belly : c.fur;
    const pawCol = socks || def.paws === 'belly' ? c.belly : def.paws === 'accent' ? c.accent : null;
    const sc = def.scale * this.scale;
    this.root.scale.setScalar(sc);
    const { w: BW, h: BH } = def.body ?? { w: 1, h: 1 };
    this.torso.position.set(0, DIM.hipY * BH, 0);
    this.head.position.set(0, (DIM.neckY - DIM.hipY) * BH, 0);
    this.armL.position.set(DIM.shoulderX * BW, (DIM.shoulderY - DIM.hipY) * BH, 0);
    this.armR.position.set(-DIM.shoulderX * BW, (DIM.shoulderY - DIM.hipY) * BH, 0);
    this.legL.position.set(DIM.hipX * BW, DIM.hipY * BH, 0);
    this.legR.position.set(-DIM.hipX * BW, DIM.hipY * BH, 0);
    this.legL.scale.set(1, BH, 1); this.legR.scale.set(1, BH, 1);
    this.tuck = !!(o.head?.tuckEars);

    // torso
    const tg = new Geo(), F = def.fur ?? 1, bare = !!o.body?.torso, caped = !!o.back?.hideTail;
    const bodyT = (y: number): number => Math.pow(clamp01((y - TORSO[0][1]) / (TORSO[TORSO.length - 1][1] - TORSO[0][1])), 0.6);
    const bodyC = (y: number): THREE.Color => { const k = mix(c.furLo, c.fur, bodyT(y)); return def.torsoPaint ? k.lerp(col(c.accent), def.torsoPaint(y)) : k; };
    const belly = !!def.bellyPatch && !o.body?.hideBelly, [by, bw, bh] = def.belly ?? [0.222, 0.112, 0.122];
    // under the patch the body has its colour too, so no hair of the other colour shows through
    tg.turned(TORSO, { s: [1, 1, TORSO_Z], c: { fn: p => bodyC(p.y).lerp(col(c.belly), belly && p.z > 0 ? smoothstep(1, 0.75, Math.hypot(p.x / bw, (p.y - by) / bh)) : 0) }, fuzz: bare ? 0 : p => F * (o.neck ? lerp(1, 0.2, smoothstep(0.3, 0.37, p.y)) : 1) * (caped ? smoothstep(-0.02, 0.09, p.z) : 1) }, 34, 5);
    if (belly) {
      const at = radiusAt(TORSO);
      mark(tg, { x: 0, y: by, rx: bw, ry: bh, c: c.belly, soft: 0.3, fuzz: 1.05 },
        (x, y, l) => { const r = at(y) + l; return [x, y, TORSO_Z * Math.sqrt(Math.max(0, r * r - x * x))]; }, (_x, y) => bodyC(y), () => (bare ? 0 : F));
    }
    // shoulders: the arms turn round them
    if (!bare && !def.arm) for (const s of [-1, 1]) tg.ball(1, { at: [s * 0.122, DIM.shoulderY - 0.012, 0], rot: [0, 0, -s * 0.5], s: [0.066, 0.052, 0.056], c: limb === c.fur ? bodyC(DIM.shoulderY) : limb, fuzz: F }, 14);
    def.torsoExtras?.(tg, caped ? { ...c, caped } : c, look.marking);
    if (o.body?.torso) tg.merge(o.body.torso);
    const over = o.body?.outline && o.back?.over?.(o.body.outline);
    if (over || o.back?.torso) tg.merge(over || o.back!.torso!);
    if (o.neck?.neck) tg.merge(o.neck.neck, { at: [0, DIM.neckY, 0], s: [1 / Math.sqrt(BW), 1 / BH, 1 / Math.sqrt(BW)] });
    const shawl = (o.body?.outline && o.neck?.over?.(o.body.outline)) || o.neck?.torso;
    if (shawl) tg.merge(shawl);
    if (o.body?.skirt) {
      const { g, y } = o.body.skirt, m = this.put(this.skirt, g, true);
      this.skirt.position.y = (y - DIM.hipY) * BH; m.position.y = -y * BH; m.scale.set(BW, BH, BW);
    }
    { const m = this.put(this.torso, tg, true); m.scale.set(BW, BH, BW); m.position.y = -DIM.hipY * BH; }

    // head
    const hg = new Geo();
    const skin = skullPaint(def, look, c, H, F), marks: Mark[] = [];
    // marks are gathered first: the skull has their colours too and no fur under them, so nothing shows through
    H.mark = (_g, m) => { if (!H.hat || m.y < 0.1) marks.push(m); };
    H.fur = F; H.hat = !!o.head?.head; H.hood = !!o.head?.hood;
    const hat = o.head?.head && !o.head.hood ? new HatFit(o.head.head, this.hatXf(), H) : null;
    H.room = (x, y, z) => hat?.room(x, y, z) ?? Infinity;
    def.headExtras?.(hg, c, H, look.marking);
    const painted = (p: THREE.Vector3, n: number): THREE.Color => { const k = skin.color(p); if (p.z > H.cz) for (let i = 0; i < n; i++) k.lerp(col(marks[i].c), weightOf(marks[i], p.x, p.y - H.cy)); return k; };
    hg.add(H.skull(), { c: { fn: p => painted(p, marks.length) }, fuzz: p => { let f = skin.fuzz(p); if (p.z > H.cz) for (const m of marks) f *= smoothstep(0.55, 0.95, within(m, p.x, p.y - H.cy)); return f; } });
    marks.forEach((m, i) => mark(hg, m, (x, y, l) => H.P(x, y, l), (x, y) => painted(_w.fromArray(H.P(x, y)), i), (x, y) => skin.fuzz(_w.fromArray(H.P(x, y)))));
    if (def.muzzle && H.muzzleAt) {
      const mz = def.muzzle;
      const mc = mz.c === 'fur' ? c.fur : mz.c === 'mix' ? mix(c.fur, c.belly, 0.45) : c.belly;
      hg.ball(1, { at: H.muzzleAt, s: [mz.w, mz.h, mz.d], c: { y: [shade(mc, 0.05), mc] }, fuzz: 0.3 * F }, 24);
    }
    if (def.nose !== 'none') {
      const nc = def.noseColor === 'pink' ? '#F58BA6' : def.noseColor === 'accent' ? c.accent : c.dark;
      const k = def.nose === 'wide' ? 1.5 : def.nose === 'dot' ? 0.95 : 1;
      hg.merge(noseGeo(k, nc), { at: H.F(0, f.noseY, 0.004 * k), q: H.FQ(0, f.noseY) });
    }
    if (o.head?.head) hg.merge(o.head.head, o.head.hood ? this.hoodXf() : this.hatXf());
    if (o.face?.face) hg.merge(o.face.face, this.faceXf());
    if (o.face?.head) hg.merge(o.face.head, this.hatXf());
    this.put(this.head, hg, true);
    if (o.face?.glass) { const g = new Geo(); g.merge(o.face.glass, this.faceXf()); const m = this.put(this.head, g, false); if (!this.skin) m.material = GLASS; m.renderOrder = 3; m.castShadow = false; }

    // ears
    for (const side of [1, -1] as const) {
      const piv = side === 1 ? this.earPivL : this.earPivR, grp = side === 1 ? this.earL : this.earR;
      const eg = new Geo();
      const place = def.ear?.(side, eg, c, H) ?? null;
      piv.visible = !!place && !this.tuck && (!!o.head?.open || !hat?.stub(eg, place));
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
      const extra = o.body?.arm?.(side) ?? null;
      if (def.arm) def.arm(side, ag, extra ? { ...c, sleeve: true } : c); else pawArm(ag, { fur: limb, paw: pawCol ?? limb, pad: padOf(pawCol ?? limb), fuzz: F, covered: !!extra, side });
      if (extra) ag.merge(extra);
      this.put(side === 1 ? this.armL : this.armR, ag, true);
    }
    // legs
    for (const side of [1, -1] as const) {
      const leg = new Geo(), up = o.feet?.raise ?? 0, lg = up ? new Geo() : leg;
      const pants = o.body?.leg?.(side) ?? null, shoe = o.feet?.leg?.(side) ?? null;
      if (def.leg) def.leg(side, lg, c); else pawLeg(lg, { fur: limb, paw: pawCol ?? limb, pad: padOf(pawCol ?? limb), fuzz: F, covered: !!pants || !!shoe, side }, !!shoe);
      if (pants) lg.merge(pants);
      if (up) leg.merge(lg, { at: [0, up, 0] });
      if (shoe) leg.merge(shoe);
      this.put(side === 1 ? this.legL : this.legR, leg, true);
    }
    // tail
    {
      const g = new Geo();
      const worn = o.back?.tail;
      const place = worn ? { ...worn, at: [worn.at[0], worn.at[1], worn.at[2] - (o.body?.outline ? Math.max(0, reach(o.body.outline, worn.at[1]) - 0.21) : 0)] as V3 } : def.tail?.(g, c, look.marking) ?? null;
      if (worn) g.merge(worn.g);
      if (place && o.back?.onTail) g.merge(o.back.onTail);
      this.tailPivot.visible = !!worn || (!!place && !o.back?.hideTail && !o.body?.hideTail);
      if (place) {
        this.tailPivot.position.set(place.at[0], (place.at[1] - DIM.hipY) * BH, place.at[2] * BW);
        const r = place.rot ?? [0, 0, 0];
        this.tailRest.set(r[0], r[1], r[2]);
        this.put(this.tail, g, true);
      }
    }
    // wings on the back
    for (const side of [1, -1] as const) {
      const g = new Geo(), piv = side === 1 ? this.wingL : this.wingR, worn = o.back?.wing?.(side), place = worn ?? def.wing?.(side, g, c) ?? null;
      piv.visible = !!worn || (!!place && !o.back?.torso);
      if (!place) continue;
      if (worn) g.merge(worn.g);
      piv.position.set(place.at[0] * BW, (place.at[1] - DIM.hipY) * BH, place.at[2] * BW);
      const r = place.rot ?? [0, 0, 0];
      this.wingRest[side === 1 ? 0 : 1].set(r[0], r[1], r[2]); piv.rotation.set(r[0], r[1], r[2]);
      const m = this.put(piv, g, !worn);
      if (worn) m.material = MAT.gauze;
    }
    // hand item
    this.holdMode = null; this.handMesh = null;
    if (o.hand?.hand) {
      this.handMesh = this.put(this.hand, o.hand.hand, true);
      this.handMesh.visible = !this.toolObj; // a tool in the hand (the fishing rod) takes its place
      this.holdMode = o.hand.hold ?? 'front';
    }

    // face
    this.face.fit(def, look, H, c, luminance(def.eyesOn === 'accent' ? look.accent : look.fur) < 0.12);
    this.face.set(CALM);
    if (this.blob) this.blob.scale.setScalar(def.hover ? 0.2 : 0.3);
  }

  /** Transform that fits a hat modelled on the standard skull to this species' head. */
  hatXf(): Xf {
    const h = this.def.head, k = this.def.hat.s;
    return { at: [0, h.y + this.def.hat.dy, h.z + (this.def.hat.dz ?? 0)], rot: [-(this.def.hat.tilt ?? 0), 0, 0], s: [(h.a / DIM.skull.a) * k, (h.b / DIM.skull.b) * k, (h.c / DIM.skull.c) * k] };
  }

  /** Like `hatXf`, for what covers the whole head: no species wears it smaller or further back. */
  hoodXf(): Xf {
    const h = this.def.head, S = DIM.skull;
    return { at: [0, h.y, h.z], s: [h.a / S.a, h.b / S.b, h.c / S.c] };
  }

  faceXf(): Xf {
    const h = this.def.head, f = this.def.face;
    return { at: [0, h.y + f.eyeY, h.z], s: [f.eyeX / DIM.eyeX, 1, h.c / DIM.skull.c] };
  }

  /** Where a part of its body is, in the world (the lessons point at it): the middle of an ear, of an arm, the tip of a foot… */
  spot(part: 'head' | 'eye' | 'ear' | 'nose' | 'mouth' | 'tummy' | 'arm' | 'hand' | 'leg' | 'foot' | 'tail', side: 1 | -1, out: THREE.Vector3): THREE.Vector3 {
    const h = this.def.head, f = this.def.face, on = (g: THREE.Object3D, x: number, y: number, z: number): THREE.Vector3 => g.localToWorld(out.set(x, y, z));
    this.root.updateMatrixWorld(true);
    switch (part) {
      case 'head': return on(this.head, 0, h.y, h.z);
      case 'eye': return on(this.head, side * f.eyeX, h.y + f.eyeY, h.z + h.c * 0.9);
      case 'nose': return on(this.head, 0, h.y + f.noseY, h.z + h.c);
      case 'mouth': return this.mouthAt(out);
      case 'ear': { new THREE.Box3().setFromObject(side === 1 ? this.earL : this.earR).getCenter(out); return out; }
      case 'tummy': return on(this.torso, 0, (0.222 - DIM.hipY) * (this.def.body?.h ?? 1), 0.17);
      case 'arm': return on(side === 1 ? this.armL : this.armR, 0, -0.1, 0);
      case 'hand': return on(side === 1 ? this.armL : this.armR, ...DIM.hand);
      case 'leg': return on(side === 1 ? this.legL : this.legR, 0, -0.055, 0.02);
      case 'foot': return on(side === 1 ? this.legL : this.legR, 0, -0.1, 0.05);
      case 'tail': { new THREE.Box3().setFromObject(this.tail).getCenter(out); return out; }
    }
  }

  /** Where its mouth is, in the world. */
  mouthAt(out: THREE.Vector3): THREE.Vector3 { const h = this.def.head; return this.head.localToWorld(out.set(0, h.y + this.def.face.mouthY, h.z + h.c * 0.96)); }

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

  /** Modo foto, 'pHug': is there somebody at its left and at its right to put an arm round? */
  readonly hugs = { l: 1, r: 1 };
  /** Where the middle of its head is at the best moment of what it is doing (see `still`), from its feet, in its own units. */
  headBest(out: THREE.Vector3, time: number): THREE.Vector3 {
    const was = { t: this.emoteT, w: this.emoteW, b: this.blinkT };
    this.still(time);
    this.root.updateMatrixWorld(true);
    this.root.worldToLocal(this.head.getWorldPosition(out));
    this.emoteT = was.t; this.emoteW = was.w; this.blinkT = was.b;
    return out;
  }
  /** The face somebody asked for, over the one of the moment (null = that one). */
  wearFace(face: Exclude<PhotoFace, 'auto'> | null): void { this.mask = face; }

  /** Hold still for a picture: the pose at its best moment, eyes open. It moves on with the next `update`. */
  still(time: number): void {
    const at = this.emoteT, best = this.emote ? PHOTO_BEST[this.emote] : undefined;
    if (best !== undefined) this.emoteT = best;
    this.emoteW = this.emote ? 1 : this.emoteW; this.blinkT = 0;
    this.update(0, time);
    this.emoteT = at;
  }

  /** A quick squash (landing, being poked). */
  boing(amount = 0.18): void { this.squashSpring.v -= amount * 14; }

  dispose(): void {
    this.clear();
    this.face.dispose();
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

    // something wide under the arms: they rest on it
    if (this.outfit.body?.arms) { const a = this.outfit.body.arms; P.armLr = Math.max(P.armLr, a); P.armRr = Math.max(P.armRr, a); P.armLs *= 0.6; P.armRs *= 0.6; }

    // held item: carry arm stays up
    if (this.holdMode && !this.toolObj) {
      const hold = this.holdMode;
      P.armRs = lerp(P.armRs * 0.25, hold === 'up' ? 2.5 : hold === 'low' ? 0.5 : 1.25, 1) + P.armRs * 0.2;
      P.armRr = Math.max(hold === 'up' ? 0.25 : 0.2, (this.outfit.body?.arms ?? 0) * 0.7);
    }

    // on a ride
    const R = this.ridePose, away = R.hands && R.w > 0.5;
    if (R.w > 0) {
      const carry = !!this.holdMode && !this.toolObj && !R.hands;
      for (const k in R.keys) if (!carry || (k !== 'armRs' && k !== 'armRr')) P[k as NumKey] = lerp(P[k as NumKey], R.keys[k as NumKey]!, R.w);
    }
    if (this.handMesh) this.handMesh.visible = !this.toolObj && !away;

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

    if (this.mien) { P.eyes = this.mien.eyes ?? 'open'; P.mouth = this.mien.mouth ?? 'rest'; }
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
        to('armRr', 2.3 + wv * 0.3); to('armRs', -0.4); to('reachR', 0.5);
        to('headZ', 0.13); add('lift', Math.abs(Math.sin(tau * 6.5)) * 0.012);
        face('happy', 'open');
        break;
      }
      case 'cheer': {
        const j = Math.abs(Math.sin(tau * Math.PI / 0.5));
        to('armLr', 2.5 + Math.sin(tau * 18) * 0.12); to('armRr', 2.5 - Math.sin(tau * 18) * 0.12);
        to('armLs', -0.4); to('armRs', -0.4); to('reachL', 0.75); to('reachR', 0.75); // (−: in front of ears, gills and manes)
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
      case 'drive': {
        const { turn, joy } = this.wheel, up = joy * (0.92 + Math.sin(tau * 15) * 0.08);
        to('sit', 1); to('legLs', 1.42); to('legRs', 1.42); to('legLr', 0.16); to('legRr', 0.16);
        // both paws on the wheel: one goes up when the other goes down
        to('armLs', lerp(1.22 + turn * 0.32, 2.75, up)); to('armRs', lerp(1.22 - turn * 0.32, 2.75, up));
        to('armLr', lerp(-0.1, 0.42, up)); to('armRr', lerp(-0.1, 0.42, up));
        to('lean', 0.04 - joy * 0.08); to('roll', -turn * 0.13); to('headZ', turn * 0.16); to('headY', -turn * 0.24); to('headX', -joy * 0.12);
        add('ears', 0.22 + Math.sin(t * 13) * 0.03); // the wind in the ears
        face(joy > 0.4 ? 'happy' : 'open', joy > 0.4 ? 'open' : 'rest');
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
      case 'no': { // a kind "that is not it": the head goes from side to side
        const k = Math.sin(u * TAU * 2.5) * Math.sin(Math.min(1, u * 1.1) * Math.PI);
        to('headY', 0.46 * k); to('headZ', 0.05 * k); to('headX', 0.04);
        face('open', 'rest');
        break;
      }
      case 'laugh': { // paws on the tummy, the head back, and all of it shaking
        const k = clamp01(tau * 6) * clamp01((dur - tau) * 4), ha = Math.abs(Math.sin(tau * 11));
        to('armLs', 0.95 * k); to('armRs', 0.95 * k); to('armLr', lerp(0.2, -0.3, k)); to('armRr', lerp(0.2, -0.3, k));
        to('headX', (-0.26 + ha * 0.09) * k); to('lean', (-0.07 + ha * 0.03) * k); add('lift', ha * 0.022 * k); add('squash', (ha - 0.5) * 0.05 * k); add('ears', -0.15 * k);
        face('happy', 'open');
        break;
      }
      case 'take': { // both paws held out for what comes flying, and it is brought to the chest
        const k = clamp01(tau * 5) * clamp01((dur - tau) * 3.2), hold = clamp01((tau - 0.35) * 4);
        to('armLs', (1.45 - 0.35 * hold) * k); to('armRs', (1.45 - 0.35 * hold) * k); to('armLr', lerp(0.2, -0.12 - 0.12 * hold, k)); to('armRr', lerp(0.2, -0.12 - 0.12 * hold, k));
        to('headX', 0.1 * hold * k); to('lean', 0.05 * k);
        face('happy', hold > 0.5 ? 'open' : 'rest');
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
      // ───── Modo foto ─────
      case 'pSmile': { // weight on one leg, a paw a little out, the head to that side
        to('armLr', 0.62 + Math.sin(t * 2.1) * 0.03); to('armRr', 0.36); to('armRs', 0.2);
        to('headZ', -0.13 + Math.sin(t * 1.1) * 0.02); to('roll', 0.045); to('legLr', 0.12);
        add('wag', Math.sin(t * 7) * 0.25);
        face('open', 'open');
        break;
      }
      case 'pWave': { // the paw beside the cheek, not behind it
        const wv = Math.sin(tau * 9);
        to('armRr', 2.25 + wv * 0.2); to('armRs', -0.5); to('armLr', 0.42); to('reachR', 0.62); // (−: forward, or gills and manes hide it)
        to('headZ', 0.14); to('roll', -0.04); add('lift', Math.abs(Math.sin(tau * 4.5)) * 0.008); add('wag', Math.sin(t * 9) * 0.3);
        face('happy', 'open');
        break;
      }
      case 'pHeart': { // both paws round a heart in front of the chest (the photo puts the heart there)
        const b = Math.sin(tau * 4.2) * 0.04;
        to('armLs', 1.42 + b); to('armRs', 1.42 + b); to('armLr', -0.16); to('armRr', -0.16);
        to('headZ', 0.15 + Math.sin(tau * 2.1) * 0.03); to('headX', 0.03); to('lean', -0.04); add('wag', Math.sin(t * 9) * 0.3);
        face('happy', 'open');
        break;
      }
      case 'pStar': { // a jump, wide open
        const k = leap(tau), j = clamp01(k * 1.3);
        to('lift', k * 0.42); add('squash', k > 0.02 ? 0.07 * k : -0.1 * Math.sin((tau % 1.25 - LEAP) / 0.25 * Math.PI));
        to('armLr', lerp(0.5, 2.02, j)); to('armRr', lerp(0.5, 2.02, j)); to('armLs', 0.12); to('armRs', 0.12);
        to('legLr', 0.72 * j); to('legRr', 0.72 * j); to('headX', -0.1 * j); add('ears', -0.3 * j); add('wag', Math.sin(t * 15) * 0.4);
        face('happy', 'open');
        break;
      }
      case 'pJump': { // heels up behind, arms to the sky, tilted
        const k = leap(tau), j = clamp01(k * 1.3);
        to('lift', k * 0.5); add('squash', k > 0.02 ? 0.08 * k : -0.1 * Math.sin((tau % 1.25 - LEAP) / 0.25 * Math.PI));
        to('armLr', lerp(0.5, 2.7, j)); to('armRr', lerp(0.5, 2.35, j)); to('armLs', 0.1); to('armRs', 0.35 * j); to('reachL', 0.45 * j); to('reachR', 0.5 * j);
        to('legLs', -0.95 * j); to('legRs', -0.55 * j); to('legLr', 0.16 * j); to('legRr', 0.3 * j);
        to('roll', -0.1 * j); to('headZ', 0.13 * j); to('headX', -0.12 * j); add('ears', -0.4 * j); add('wag', Math.sin(t * 15) * 0.4);
        face('happy', 'open');
        break;
      }
      case 'pFly': { // through the air like somebody with a cape: one fist first
        const b = Math.sin(tau * 2.4);
        to('lie', 0.62 + b * 0.02); to('lift', 0.36 + b * 0.045);
        to('armRs', 2.86); to('armRr', 0.32); to('armLs', 0.5); to('armLr', 0.62);
        to('legLs', -0.22 + Math.sin(tau * 5) * 0.07); to('legRs', 0.1 - Math.sin(tau * 5) * 0.07); to('legLr', 0.08); to('legRr', 0.08);
        to('headX', -0.98); to('headZ', -0.06); add('ears', 0.45); add('tail', 0.3); add('wag', Math.sin(t * 6) * 0.2);
        face('open', 'open');
        break;
      }
      case 'pHug': { // arms round whoever is at each side
        const b = Math.sin(tau * 2.6);
        const { l, r } = this.hugs;
        to('armLr', 0.4 + 0.95 * l); to('armRr', 0.4 + 0.95 * r); to('armLs', -0.42 * l); to('armRs', -0.42 * r);
        to('roll', b * 0.05); to('headZ', b * 0.07); add('lift', Math.abs(b) * 0.012); add('wag', Math.sin(t * 10) * 0.35);
        face('happy', 'open');
        break;
      }
      case 'pHugMe': { // nobody at the sides: a hug for oneself
        const b = Math.sin(tau * 2.2);
        to('armLs', 1.3); to('armLr', -0.62); to('armRs', 1.1); to('armRr', -0.62);
        to('roll', b * 0.07); to('headZ', 0.12 + b * 0.05); to('headX', 0.06); to('squash', -0.02); add('wag', Math.sin(t * 6) * 0.25);
        face('happy', 'rest');
        break;
      }
      case 'pLie': { // on the tummy, chin up on the paws, feet in the air
        const b = Math.sin(tau * 3.2);
        to('lie', 1); to('lift', 0);
        to('armLs', 2.62); to('armRs', 2.62); to('armLr', -0.3); to('armRr', -0.3);
        to('legLs', -1.42 + b * 0.3); to('legRs', -1.42 - b * 0.3); to('legLr', 0.06); to('legRr', 0.06);
        to('headX', -1.3 + Math.sin(tau * 1.6) * 0.02); to('headZ', 0.1 + Math.sin(tau * 1.1) * 0.03); add('tail', 0.55); add('wag', Math.sin(t * 6) * 0.35);
        face('open', 'open');
        break;
      }
      case 'pShy': { // paws together, toes in, looking up from under
        const b = Math.sin(tau * 1.8);
        to('armLs', 0.92); to('armRs', 0.92); to('armLr', -0.24); to('armRr', -0.24);
        to('legLr', -0.05); to('legRr', -0.05); to('twist', b * 0.09); to('headX', 0.1); to('headZ', -0.17 + b * 0.02); add('ears', 0.25);
        face('open', 'rest');
        break;
      }
      case 'peek': {
        // where the eyes are once the head is down, from the shoulder: that is where the paw goes
        const h = this.def.head, f = this.def.face, down = 0.3, look = smoothstep(0, 0.12, (tau % 2.7) - 2.1) * (1 - smoothstep(0.38, 0.5, (tau % 2.7) - 2.1));
        const ey = h.y + f.eyeY, ez = h.z + h.c + 0.045, dx = f.eyeX + look * 0.09 - this.armL.position.x;
        const dy = this.head.position.y + ey * Math.cos(down) - ez * Math.sin(down) - this.armL.position.y, dz = ey * Math.sin(down) + ez * Math.cos(down), far = Math.hypot(dx, dy, dz);
        const s = Math.atan2(dz, -dy), r = Math.asin(clamp(dx / far, -1, 1)), shy = Math.sin(tau * 15) * 0.012 * (1 - look);
        to('armLs', s); to('armRs', s); to('armLr', r); to('armRr', r); to('reachL', far / -DIM.hand[1] - 1); to('reachR', far / -DIM.hand[1] - 1);
        to('headX', down); to('headZ', look * 0.1); to('roll', shy); to('squash', -0.05); add('ears', 0.3); add('tail', -0.2);
        face(look > 0.5 ? 'wide' : 'closed', look > 0.5 ? 'o' : 'rest');
        break;
      }
      case 'pView': { // seen from behind: there is so much to see
        to('armLs', -0.12); to('armRs', -0.12); to('armLr', 0.34); to('armRr', 0.34);
        to('headX', -0.1 + Math.sin(t * 0.7) * 0.02); to('headZ', Math.sin(t * 0.5) * 0.04); to('lift', 0); add('wag', Math.sin(t * 2.6) * 0.3);
        face('open', 'rest');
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
    this.all.position.set(0, y + P.lie * 0.115, -P.lie * 0.4);
    this.all.scale.set(1 - sq * 0.5, 1 + sq, 1 - sq * 0.5);
    this.all.rotation.set(P.lie * Math.PI * 0.485, P.spin, 0);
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
    this.lookWant = ly;
    this.lookYaw = damp(this.lookYaw, ly, 7, dt);
    this.lookPitch = damp(this.lookPitch, lp, 7, dt);
    this.head.rotation.set(P.headX + this.lookPitch - P.lean * 0.6, P.headY + this.lookYaw - P.twist * 0.7, P.headZ - P.roll * 0.6, 'YXZ');

    // limbs
    // a raised arm shows its palm
    const palm = (a: number): number => smoothstep(1.3, 2.1, a) * Math.PI * 0.5;
    this.armL.rotation.set(-P.armLs, palm(P.armLr), P.armLr);
    this.armR.rotation.set(-P.armRs, this.holdMode || this.toolObj ? 0 : -palm(P.armRr), -P.armRr);
    this.armL.scale.y = 1 + P.reachL; this.armR.scale.y = 1 + P.reachR;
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
    this.tailPivot.rotation.set(this.tailRest.x + clamp(vy * 0.1, -0.3, 0.3) - P.sit * 0.5 + P.tail + this.tailBeat, this.tailRest.y + ta + P.wag + wagFast, this.tailRest.z);

    if (this.outfit.body?.skirt) {
      const whirl = dt > 0 ? (P.spin - this.prevSpin) / dt : 0, w = clamp((Math.abs(whirl) > 40 ? 0 : whirl) + turn, -14, 14);
      const open = clamp(this.skirtSpring.step(clamp01(Math.abs(w) / 8 + Math.max(0, vy) * 0.12 + (this.emote === 'dance' ? 0.3 : 0)), dt), -0.15, 1.15), swing = this.swingSpring.step(clamp(-w * 0.05, -0.5, 0.5), dt);
      // sitting down, it spreads on the ground around
      const wide = (1 + 0.24 * open) * (1 + 0.1 * P.sit);
      this.skirt.scale.set(wide, (1 - 0.34 * open) * (1 - 0.36 * P.sit), wide);
      this.skirt.rotation.set(-P.lean * 0.5 + s2(this.phase) * 0.05 * m, swing + P.twist * -0.5, -P.roll * 0.8);
    }
    this.prevSpin = P.spin;

    if (this.outfit.back?.wing) {
      const buzz = Math.sin(this.frame * 2.3) * (0.16 + 0.22 * m) * (this.dbg ? 0 : 1);
      for (const side of [1, -1] as const) { const w = side === 1 ? this.wingL : this.wingR, r0 = this.wingRest[side === 1 ? 0 : 1]; w.rotation.set(r0.x, r0.y + side * buzz, r0.z); }
    } else if (def.wing) {
      // folded at rest with a shiver now and then; they beat when it is off the ground, runs or is glad
      const want = clamp01(Math.max(P.lift * 9, this.runW * 0.6, this.happy > 0.5 ? 0.75 : 0, Math.sin(t * 0.9) > 0.94 ? 0.45 : 0));
      this.beat = damp(this.beat, want, want > this.beat ? 14 : 5, dt); this.beatT += dt * (9 + 13 * this.beat);
      const up = Math.sin(this.beatT) * (0.05 + 0.5 * this.beat) + 0.16 * this.beat;
      for (const side of [1, -1] as const) { const w = side === 1 ? this.wingL : this.wingR, r0 = this.wingRest[side === 1 ? 0 : 1]; w.rotation.set(r0.x, r0.y - side * 0.1 * up, r0.z + side * up); }
    }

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
      this.blinkT = 0.17;
      const h = hash01(this.frame * 0.37 + this.seed * 91);
      this.nextBlink = t + (h < 0.18 ? 0.3 : 2.2 + h * 3.6);
    }
    let lid = 1;
    if (this.blinkT > 0) {
      this.blinkT -= dt;
      const u = Math.min(1, Math.abs((1 - this.blinkT / 0.17) * 2 - 1)); // (a very slow frame overshoots)
      lid = u * u;
    }
    const m = this.mood;
    Object.assign(m, CALM);
    if (this.mask) { // a face chosen for a photo, whatever the body does
      Object.assign(m, MASKS[this.mask]);
      this.gazeX = damp(this.gazeX, 0, 14, dt); this.gazeY = damp(this.gazeY, 0, 10, dt);
      if (this.dbg?.tau !== undefined || dt <= 0) this.face.set(m); else this.face.update(dt, m, lid, this.gazeX, this.gazeY);
      return;
    }
    switch (P.eyes) {
      case 'happy': m.open = 0; m.bend = 0.03; m.shine = 1; break;
      case 'closed': m.open = 0; m.bend = -0.014; break;
      case 'sad': m.open = 0.86; m.slant = -0.26; m.brow = 0.9; m.browY = 0.002; m.browSlant = -0.5; break;
      case 'wide': m.size = 1.14; m.shine = 1; m.brow = 0.9; m.browY = 0.016; break;
    }
    if (this.emote === 'think') { m.brow = 0.9; m.browY = 0.008; m.browSlant = 0.14; }
    if (this.emote === 'push' || this.mien?.cross) { m.brow = 0.9; m.browY = -0.004; m.browSlant = 0.42; }
    switch (P.mouth) {
      case 'open': m.mouth = 1; break;
      case 'o': m.mouth = 0.8; m.round = 1; break;
      case 'sad': m.curve = -0.9; break;
      case 'talk': m.mouth = 0.12 + 0.72 * (0.5 + 0.5 * Math.sin(t * 13) * Math.sin(t * 5.3 + 1)); break;
    }
    // the eyes go first and the head follows; when nothing calls them they wander a little
    if (t > this.nextGlance) { const h = hash01(this.frame * 0.91 + this.seed * 37); this.nextGlance = t + 1.1 + h * 2.6; this.glance = h < 0.45 ? 0 : (h - 0.72) * 3; }
    const gx = clamp(this.lookWant - this.lookYaw, -1, 1) * 0.02 + this.glance * 0.004, gy = this.emote === 'think' ? 0.009 : 0;
    this.gazeX = damp(this.gazeX, gx, 14, dt); this.gazeY = damp(this.gazeY, gy, 10, dt);
    if (this.dbg?.tau !== undefined || dt <= 0) this.face.set(m); else this.face.update(dt, m, lid, this.gazeX, this.gazeY);
  }
}
