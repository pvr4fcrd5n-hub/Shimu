/**
 * Pesca in the world: the fish shadows that swim at every fishing spot, and the little scene of a
 * catch (the rod in the player's hand, the line, the float, rings and splashes on the water, the
 * catch flying out into the player's hands).
 *
 * It only draws. The rules and the timing live in the fishing screen (src/ui/screens/Fishing.tsx),
 * which says what happens next through `cue`; every cue is safe at any time and in any order.
 *
 *   rest ── cast ──▶ windup ─▶ fly ─▶ float ── bite ──▶ under ── reel ──▶ reel ── catch ──▶ show
 *     ▲                                 │  ▲              │ miss                              │
 *     └────────────── idle ─────────────┘  └──────────────┘ ◀──────────── idle ───────────────┘
 */
import * as THREE from 'three';
import type { ItemId } from '../../core/types';
import { itemColors, itemModel } from '../../data';
import type { FishShadow, FishingCue } from '../api';
import { Geo, rng } from '../kit/geo';
import { MAT } from '../kit/material';
import { TAU, clamp01, damp, dampAngle, lerp, smoothstep } from '../kit/math';
import { buildModel, modelObject } from '../models';
import type { Actor } from './actor';
import type { Particles } from './fx';
import type { Island, SpotInst } from './island';
import { POND_Y, SEA_Y } from './terrain';

type Phase = 'off' | 'rest' | 'windup' | 'fly' | 'float' | 'under' | 'reel' | 'show';

/** How long the wind-up and the flight of the float take (s): together under `CONFIG.fishing.feel.castMs`. */
const WINDUP = 0.3, FLY = 0.5;
/** The catch's flight from the water to above the player's head (s): under `feel.catchMs`. */
const CATCH_FLY = 0.85;
/** How far in front of the player a reeled-in fish ends up. */
const NEAR = 1.15;
/** Length of a shadow by size (the player is 1 tall). */
const SHADOW_LEN = { 1: 0.36, 2: 0.52, 3: 0.74 } as const;
/** How far from the cast point the fish wander. */
const ROAM = 1.45;
const LINE_SEG = 14;
/** How far behind the player's side the camera stands (rad): a wide screen looks from the side, an upright one along the line. */
const VIEW_A = { wide: 0.2, tall: 1.02 } as const;
/** The same for the picture of the catch: a little from the front, so the face shows. */
const HERO_A = { wide: -0.9, tall: -0.85 } as const;
/** Room left in the picture behind the player and beyond the float (the fish wander there). */
const ROOM_BACK = 1.25, ROOM_FAR = ROAM + 0.15;

const ROD_COL = '#EDB652', ROD_WRAP = '#F2706B', CORK = '#E9C08A', FLOAT_RED = '#F2545B';

const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _t = new THREE.Vector3(), _s = new THREE.Vector3();

const easeOut = (k: number): number => 1 - (1 - k) * (1 - k);
const easeInOut = (k: number): number => (k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k));
const rand = (a: number, b: number): number => a + Math.random() * (b - a);

interface Rod { root: THREE.Group; mid: THREE.Group; top: THREE.Group; tip: THREE.Object3D }

/** A chunky toy rod in three pieces, each hinged on the one below so it can bend. Grip at the origin, +y up. */
function buildRod(): Rod {
  // a little thicker than life so it reads on a phone
  const mesh = (g: Geo): THREE.Mesh => { const m = new THREE.Mesh(g.build().scale(1.3, 1, 1.3), MAT.soft); m.castShadow = true; return m; };
  const root = new THREE.Group();
  const g = new Geo();
  g.cyl(0.024, 0.027, 0.21, { at: [0, 0, 0], c: { y: ['#D2A56E', CORK] } }, 8);
  g.ball(0.031, { at: [0, -0.11, 0], s: [1, 0.8, 1], c: '#8A6248' }, 8);
  g.cyl(0.026, 0.026, 0.02, { at: [0, 0.112, 0], c: ROD_WRAP }, 8);
  // the reel: a little drum with a handle, on the front
  g.cyl(0.043, 0.043, 0.034, { at: [0, 0.165, 0.045], rot: [0, 0, Math.PI / 2], c: '#FFFFFF' }, 12);
  g.cyl(0.02, 0.02, 0.05, { at: [0, 0.165, 0.045], rot: [0, 0, Math.PI / 2], c: ROD_WRAP }, 8);
  g.ball(0.014, { at: [-0.034, 0.185, 0.066], c: '#8A6248' }, 6);
  g.cyl(0.0135, 0.019, 0.3, { at: [0, 0.27, 0], c: { y: [ROD_COL, '#F6CC72'] } }, 7);
  root.add(mesh(g));
  const mid = new THREE.Group();
  mid.position.y = 0.42;
  const m = new Geo();
  m.cyl(0.0095, 0.0135, 0.34, { at: [0, 0.17, 0], c: { y: ['#F6CC72', '#FBDD95'] } }, 7);
  m.cyl(0.0165, 0.0165, 0.026, { at: [0, 0.01, 0], c: ROD_WRAP }, 7);
  m.hoop(0.014, 0.004, { at: [0, 0.2, 0.018], rot: [Math.PI / 2, 0, 0], c: '#FFFFFF' }, 8, 4);
  mid.add(mesh(m));
  const top = new THREE.Group();
  top.position.y = 0.34;
  const t = new Geo();
  t.cyl(0.0055, 0.0095, 0.34, { at: [0, 0.17, 0], c: { y: ['#FBDD95', '#FFF1C4'] } }, 6);
  t.cyl(0.012, 0.012, 0.022, { at: [0, 0.01, 0], c: ROD_WRAP }, 6);
  t.ball(0.011, { at: [0, 0.345, 0], c: ROD_WRAP }, 6);
  top.add(mesh(t));
  const tip = new THREE.Object3D();
  tip.position.y = 0.35;
  top.add(tip);
  mid.add(top);
  root.add(mid);
  return { root, mid, top, tip };
}

/** The float: white below, red above, with a little mast. Its waterline is the origin. */
function buildFloat(): THREE.Mesh {
  const g = new Geo();
  const red = new THREE.Color(FLOAT_RED), white = new THREE.Color('#FFFFFF');
  g.ball(0.082, { at: [0, 0.012, 0], c: { fn: p => (p.y > 0.012 ? red : white) } }, 14);
  g.cyl(0.009, 0.011, 0.13, { at: [0, 0.14, 0], c: '#FFFFFF' }, 6);
  g.ball(0.02, { at: [0, 0.21, 0], c: FLOAT_RED }, 7);
  const m = new THREE.Mesh(g.build(), MAT.soft);
  m.castShadow = false;
  return m;
}

/** A fish seen from above, lying flat: nose to +z, one unit long. The tail is its own piece so it can wag. */
function shadowShapes(): { body: THREE.BufferGeometry; tail: THREE.BufferGeometry } {
  const body = new THREE.Shape();
  const N = 22;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * TAU;
    // an egg: fuller toward the head
    const along = Math.cos(a), w = Math.sin(a) * (0.165 + 0.035 * along);
    const x = w, y = 0.14 + along * 0.36;
    if (i === 0) body.moveTo(x, y); else body.lineTo(x, y);
  }
  const tail = new THREE.Shape();
  tail.moveTo(0, 0.04); tail.lineTo(0.17, -0.27); tail.quadraticCurveTo(0, -0.17, -0.17, -0.27); tail.lineTo(0, 0.04);
  const flat = (s: THREE.Shape): THREE.BufferGeometry => new THREE.ShapeGeometry(s, 6).rotateX(Math.PI / 2).scale(1, 1, 1);
  return { body: flat(body), tail: flat(tail) };
}

interface Shadow {
  key: string; spot: string; slot: number; size: 1 | 2 | 3;
  x: number; z: number; y: number; heading: number; speed: number;
  tx: number; tz: number; pause: number;
  homeX: number; homeZ: number;
  group: THREE.Group; tail: THREE.Mesh; mat: THREE.MeshBasicMaterial;
  alpha: number; want: number;
  /** roam: on its own; lure: circling the float; dart: nosing it; hooked: on the line; flee: startled; out: caught (hidden). */
  state: 'roam' | 'lure' | 'dart' | 'hooked' | 'flee' | 'out';
  stateT: number; phase: number;
}

interface Ripple { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; t: number; life: number; r0: number; r1: number; a: number }

export class FishingScene {
  readonly group = new THREE.Group();
  private isl: Island | null = null;
  private schools: Record<string, FishShadow[]> = {};
  private shadows: Shadow[] = [];
  private geos = shadowShapes();
  private ripples: Ripple[] = [];
  private ringGeo = new THREE.RingGeometry(0.86, 1, 30).rotateX(-Math.PI / 2);

  private rod = buildRod();
  private float = buildFloat();
  private line: THREE.Mesh;
  private linePos: THREE.BufferAttribute;
  private lineMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF', side: THREE.DoubleSide });

  private phase: Phase = 'off';
  private phaseT = 0;
  private spot: SpotInst | null = null;
  private actor: Actor | null = null;
  /** Where the player stands, where the float lands, the water there, and the unit vector between them. */
  private px = 0; private pz = 0; private cx = 0; private cz = 0; private waterY = 0; private fx = 0; private fz = 1; private reach = 3;
  private fpos = new THREE.Vector3();   // the float
  private from = new THREE.Vector3();   // where a flight (cast, retract) started
  private retract = 0;                  // > 0 while the float flies back to the rod
  private slot = -1;
  private dip = 0;                      // nibble dips
  private pull = 0; private pullTo = 0; private tug = 0;
  private bend = 0; private sag = 0.3;
  private ringT = 0;
  private night = 0;
  private catchObj: THREE.Group | null = null;
  private catchT = 0; private catchFrom = new THREE.Vector3(); private stow = 0;
  private camYaw = 0;

  constructor(private particles: Particles) {
    const geo = new THREE.BufferGeometry();
    this.linePos = new THREE.BufferAttribute(new Float32Array((LINE_SEG + 1) * 2 * 3), 3);
    this.linePos.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.linePos);
    const idx: number[] = [];
    for (let i = 0; i < LINE_SEG; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    geo.setIndex(idx);
    this.line = new THREE.Mesh(geo, this.lineMat);
    this.line.frustumCulled = false;
    this.line.visible = false;
    this.float.visible = false;
    this.group.add(this.line, this.float);
  }

  get active(): boolean { return this.phase !== 'off'; }

  // ───────────────────────── the fish in the water ─────────────────────────

  setIsland(isl: Island | null): void {
    if (this.phase !== 'off') this.exit();
    for (const s of this.shadows) this.dropShadow(s);
    this.shadows.length = 0;
    for (const r of this.ripples) r.t = r.life;
    this.isl = isl;
    this.sync();
  }

  setSchools(schools: Record<string, FishShadow[]>): void {
    this.schools = schools;
    this.sync();
  }

  private waterAt(x: number, z: number): number | null {
    const k = this.isl?.terrain.kindAt(x, z);
    return k === 'pond' ? POND_Y : k === 'sea' ? SEA_Y : null;
  }

  private sync(): void {
    const isl = this.isl;
    if (!isl) return;
    const want = new Map<string, { spot: SpotInst; slot: number; size: 1 | 2 | 3 }>();
    for (const s of isl.spots) {
      if (s.def.service !== 'fishing' || !s.def.cast) continue;
      for (const f of this.schools[s.def.id] ?? []) want.set(`${s.def.id}:${f.slot}`, { spot: s, slot: f.slot, size: f.size });
    }
    for (const sh of this.shadows) {
      if (want.has(sh.key)) { want.delete(sh.key); if (sh.state !== 'out') sh.want = 1; }
      else sh.want = 0; // fades out, then goes (see update)
    }
    for (const [key, w] of want) {
      const cast = w.spot.def.cast!;
      const y = this.waterAt(cast.x, cast.z);
      if (y === null) continue;
      const at = this.roamPoint(cast.x, cast.z, key.length + w.slot * 7.3) ?? [cast.x, cast.z];
      const mat = new THREE.MeshBasicMaterial({ color: '#12395A', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
      const group = new THREE.Group();
      const body = new THREE.Mesh(this.geos.body, mat), tail = new THREE.Mesh(this.geos.tail, mat);
      tail.position.z = -0.2;
      body.renderOrder = tail.renderOrder = -3;
      group.add(body, tail);
      group.scale.setScalar(SHADOW_LEN[w.size]);
      this.group.add(group);
      this.shadows.push({
        key, spot: w.spot.def.id, slot: w.slot, size: w.size, x: at[0], z: at[1], y: y + 0.012, heading: rand(0, TAU), speed: 0,
        tx: at[0], tz: at[1], pause: rand(0, 2), homeX: cast.x, homeZ: cast.z, group, tail, mat, alpha: 0, want: 1,
        state: 'roam', stateT: 0, phase: rand(0, TAU),
      });
    }
  }

  private dropShadow(s: Shadow): void { this.group.remove(s.group); s.mat.dispose(); }

  /** A point of open water near (x, z), or null when none was found. */
  private roamPoint(x: number, z: number, seed?: number): [number, number] | null {
    const rnd = seed === undefined ? Math.random : rng(Math.floor(seed * 977) + 3);
    for (let i = 0; i < 10; i++) {
      const a = rnd() * TAU, r = Math.sqrt(rnd()) * ROAM;
      const qx = x + Math.cos(a) * r, qz = z + Math.sin(a) * r;
      if (this.waterAt(qx, qz) !== null && this.waterAt(qx + Math.cos(a) * 0.5, qz + Math.sin(a) * 0.5) !== null) return [qx, qz];
    }
    return null;
  }

  private shadowOf(slot: number): Shadow | null {
    const id = this.spot?.def.id;
    return this.shadows.find(s => s.spot === id && s.slot === slot) ?? null;
  }

  private updateShadows(dt: number, t: number): void {
    const floating = this.phase === 'float' || this.phase === 'under' || this.phase === 'reel';
    for (let i = this.shadows.length - 1; i >= 0; i--) {
      const s = this.shadows[i]!;
      s.alpha = damp(s.alpha, s.state === 'out' ? 0 : s.want, s.want ? 2.2 : 5, dt);
      if (!s.want && s.alpha < 0.02) { this.dropShadow(s); this.shadows.splice(i, 1); continue; }
      s.stateT += dt;
      let top = 0.45, turn = 2.4;
      const mine = this.spot?.def.id === s.spot && s.slot === this.slot;
      // a fish whose turn is over goes back to its own business
      if (s.state !== 'roam' && s.state !== 'out' && !(mine && floating)) { s.state = 'roam'; s.pause = 0; }
      if (s.state === 'roam' && mine && this.phase === 'float' && this.phaseT > 0.25) { s.state = 'lure'; s.stateT = 0; }
      switch (s.state) {
        case 'roam': {
          s.pause -= dt;
          const near = Math.hypot(s.tx - s.x, s.tz - s.z) < 0.22;
          if (near || s.pause < -7) {
            if (s.pause > 0) { top = 0.06; break; }
            const p = this.roamPoint(s.homeX, s.homeZ);
            if (p) { s.tx = p[0]; s.tz = p[1]; }
            s.pause = near && Math.random() < 0.45 ? rand(0.8, 2.6) : 0;
          }
          top = 0.3 + 0.08 * s.size;
          // keep a little away from a float that is not for this fish
          if (floating && !mine) { const d = Math.hypot(s.x - this.fpos.x, s.z - this.fpos.z); if (d < 0.9) { s.tx = s.x + (s.x - this.fpos.x) / Math.max(d, 0.05); s.tz = s.z + (s.z - this.fpos.z) / Math.max(d, 0.05); } }
          break;
        }
        case 'lure': {
          // swim over, then circle the float, curious
          const far = Math.hypot(s.x - this.fpos.x, s.z - this.fpos.z);
          const orbit = 0.46 + 0.07 * s.size, ang = s.phase + s.stateT * 0.9;
          s.tx = this.fpos.x + Math.cos(ang) * orbit; s.tz = this.fpos.z + Math.sin(ang) * orbit;
          top = far > 1 ? 0.95 : 0.5; turn = 3.4;
          break;
        }
        case 'dart': {
          // a quick nose at the float, then back off
          s.tx = this.fpos.x; s.tz = this.fpos.z; top = 1.7; turn = 9;
          if (s.stateT > 0.32) { s.state = 'lure'; s.phase += 2.2; s.stateT = 3; }
          break;
        }
        case 'hooked': {
          // under the float, pulling away from the player
          s.x = damp(s.x, this.fpos.x + this.fx * 0.16, 18, dt); s.z = damp(s.z, this.fpos.z + this.fz * 0.16, 18, dt);
          s.heading = dampAngle(s.heading, Math.atan2(this.fx, this.fz) + Math.sin(t * 11 + s.phase) * 0.7, 12, dt);
          s.speed = 0;
          break;
        }
        case 'flee': {
          top = 2.4; turn = 8;
          if (s.stateT > 0.9) { s.state = this.phase === 'float' ? 'lure' : 'roam'; s.stateT = 0; }
          break;
        }
        case 'out': break;
      }
      if (s.state !== 'hooked' && s.state !== 'out') {
        const dx = s.tx - s.x, dz = s.tz - s.z, d = Math.hypot(dx, dz);
        if (d > 0.02) s.heading = dampAngle(s.heading, Math.atan2(dx, dz), turn, dt);
        s.speed = damp(s.speed, d > 0.12 ? top : 0.04, 3.5, dt);
        const nx = s.x + Math.sin(s.heading) * s.speed * dt, nz = s.z + Math.cos(s.heading) * s.speed * dt;
        if (this.waterAt(nx, nz) !== null) { s.x = nx; s.z = nz; } else { s.tx = s.homeX; s.tz = s.homeZ; s.pause = 0; }
      }
      s.group.position.set(s.x, s.y, s.z);
      s.group.rotation.y = s.heading;
      const wag = s.state === 'hooked' ? 17 : 3.2 + s.speed * 7;
      s.tail.rotation.y = Math.sin(t * wag + s.phase) * (s.state === 'hooked' ? 0.75 : 0.42);
      s.mat.opacity = s.alpha * (0.3 + 0.14 * this.night);
      s.group.visible = s.alpha > 0.01;
    }
  }

  // ───────────────────────── water effects ─────────────────────────

  private ring(x: number, z: number, r0: number, r1: number, life: number, a = 0.75): void {
    let r = this.ripples.find(q => q.t >= q.life);
    if (!r) {
      if (this.ripples.length >= 14) return;
      const mat = new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0, depthWrite: false });
      const mesh = new THREE.Mesh(this.ringGeo, mat);
      mesh.renderOrder = -2;
      this.group.add(mesh);
      r = { mesh, mat, t: 1, life: 1, r0, r1, a };
      this.ripples.push(r);
    }
    r.t = 0; r.life = life; r.r0 = r0; r.r1 = r1; r.a = a;
    r.mesh.position.set(x, this.waterY + 0.02, z);
    r.mesh.visible = true;
  }

  private updateRipples(dt: number): void {
    for (const r of this.ripples) {
      if (r.t >= r.life) { if (r.mesh.visible) r.mesh.visible = false; continue; }
      r.t += dt;
      const k = clamp01(r.t / r.life), s = lerp(r.r0, r.r1, easeOut(k));
      r.mesh.scale.set(s, 1, s);
      r.mat.opacity = (1 - k) * (1 - k) * r.a * (1 - 0.45 * this.night);
    }
  }

  private splash(x: number, z: number, n: number, power: number): void {
    this.particles.spray(x, this.waterY + 0.03, z, n, power, this.waterY);
  }

  // ───────────────────────── the scene of a catch ─────────────────────────

  /** The player stands on `spot` with the rod. */
  enter(spot: SpotInst, isl: Island, actor: Actor): void {
    const cast = spot.def.cast;
    if (!cast) return;
    // the mode is set again whenever the screen's covered area changes (a card slides in, the device turns)
    if (this.phase !== 'off' && this.spot === spot && this.actor === actor) return;
    if (this.isl !== isl) this.setIsland(isl);
    this.spot = spot; this.actor = actor;
    this.px = spot.x; this.pz = spot.z; this.cx = cast.x; this.cz = cast.z;
    this.reach = Math.max(0.5, Math.hypot(this.cx - this.px, this.cz - this.pz));
    this.fx = (this.cx - this.px) / this.reach; this.fz = (this.cz - this.pz) / this.reach;
    this.waterY = this.waterAt(cast.x, cast.z) ?? SEA_Y;
    this.phase = 'rest'; this.phaseT = 0; this.slot = -1; this.retract = 0; this.pull = this.pullTo = 0; this.bend = 0; this.dip = 0;
    this.float.visible = false; this.line.visible = false;
    this.clearCatch();
    if (Math.hypot(actor.x - spot.x, actor.z - spot.z) > 0.12) actor.follow([[spot.x, spot.z]], 3.4);
    actor.critter.setTool(this.rod.root);
    const T = actor.critter.toolPose;
    T.w = 0; T.armS = 0.9; T.armR = 0.12; T.armLs = 0; T.armLr = 0.3; T.tip = 0.3; T.lean = 0;
  }

  /** Put everything away (leaving the mode, or the island going away). */
  exit(): void {
    this.actor?.critter.setTool(null);
    this.actor = null; this.spot = null;
    this.phase = 'off';
    this.float.visible = false; this.line.visible = false;
    this.clearCatch();
  }

  private clearCatch(): void {
    if (!this.catchObj) return;
    this.group.remove(this.catchObj);
    this.catchObj.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); });
    this.catchObj = null; this.stow = 0;
  }

  private to(phase: Phase): void { this.phase = phase; this.phaseT = 0; }

  cue(c: FishingCue): void {
    if (this.phase === 'off') return;
    switch (c.op) {
      case 'cast': {
        if (this.catchObj) this.stow = Math.max(this.stow, 0.001);
        this.slot = c.slot; this.pull = this.pullTo = 0; this.dip = 0; this.retract = 0;
        this.to('windup');
        break;
      }
      case 'nibble': {
        if (this.phase !== 'float') break;
        this.dip = 1;
        this.ring(this.fpos.x, this.fpos.z, 0.1, 0.42, 0.7, 0.6);
        const s = this.shadowOf(this.slot);
        if (s && s.state !== 'out') { s.state = 'dart'; s.stateT = 0; }
        break;
      }
      case 'bite': {
        if (this.phase !== 'float' && this.phase !== 'under') break;
        this.to('under'); this.ringT = 0;
        this.ring(this.fpos.x, this.fpos.z, 0.12, 0.8, 0.8);
        this.splash(this.fpos.x, this.fpos.z, 7, 1);
        const s = this.shadowOf(this.slot);
        if (s && s.state !== 'out') { s.state = 'hooked'; s.stateT = 0; }
        this.actor?.critter.boing(0.2);
        break;
      }
      case 'reel': {
        if (this.phase !== 'under' && this.phase !== 'reel') break;
        if (this.phase !== 'reel') this.to('reel');
        this.pullTo = clamp01(c.pull); this.tug = 1;
        this.splash(this.fpos.x, this.fpos.z, 4, 0.8);
        this.ring(this.fpos.x, this.fpos.z, 0.1, 0.55, 0.6, 0.6);
        break;
      }
      case 'miss': {
        if (this.phase !== 'under' && this.phase !== 'reel') break;
        this.to('float'); this.phaseT = 1; this.pull = this.pullTo = 0;
        this.ring(this.fpos.x, this.fpos.z, 0.1, 0.6, 0.7);
        const s = this.shadowOf(this.slot);
        if (s && s.state !== 'out') { s.state = 'flee'; s.stateT = 0; s.tx = this.cx + this.fx * 1.5 + this.fz * rand(-0.8, 0.8); s.tz = this.cz + this.fz * 1.5 - this.fx * rand(-0.8, 0.8); }
        break;
      }
      case 'catch': {
        this.showCatch(c.item);
        break;
      }
      case 'idle': {
        if (this.phase === 'windup') { this.to('rest'); break; }
        if (this.float.visible && this.retract <= 0) { this.retract = 0.001; this.from.copy(this.fpos); }
        if (this.catchObj) this.stow = Math.max(this.stow, 0.001);
        const s = this.shadowOf(this.slot);
        if (s && s.state === 'out') { s.state = 'roam'; s.pause = 0; } // a catch the rules refused: it is still there
        this.slot = -1;
        this.to('rest');
        break;
      }
    }
  }

  private showCatch(item: ItemId): void {
    this.clearCatch();
    const out = this.float.visible ? this.fpos : _v.set(this.px + this.fx * NEAR, this.waterY, this.pz + this.fz * NEAR);
    this.catchFrom.set(out.x, this.waterY, out.z);
    const params: Record<string, string> = {};
    itemColors(item).forEach((col, i) => { params['c' + i] = col; });
    const obj = modelObject(buildModel(itemModel(item) ?? '?', params, rng(7)), false);
    const box = new THREE.Box3().setFromObject(obj), size = box.getSize(_s), mid = box.getCenter(_t);
    const holder = new THREE.Group();
    obj.position.set(-mid.x, -mid.y, -mid.z);
    const pivot = new THREE.Group();
    pivot.add(obj);
    pivot.scale.setScalar(0.8 / Math.max(0.12, size.x, size.y, size.z));
    holder.add(pivot);
    holder.position.copy(this.catchFrom);
    this.group.add(holder);
    this.catchObj = holder; this.catchT = 0; this.stow = 0;
    this.splash(out.x, out.z, 14, 1.5);
    this.ring(out.x, out.z, 0.15, 1.05, 0.9);
    this.ring(out.x, out.z, 0.1, 0.6, 0.6, 0.6);
    const s = this.shadowOf(this.slot);
    if (s) s.state = 'out';
    if (this.float.visible) { this.retract = 0.001; this.from.copy(this.fpos); }
    this.to('show');
  }

  /**
   * Where the camera should look and from where. While fishing: the player on one side and the float
   * on the other. Once the catch is in the hands: the player alone, a little from the front.
   */
  view(portrait: boolean): { x: number; y: number; z: number; yaw: number; pitch: number; across: number; tall: number } {
    const rx = -this.fz, rz = this.fx; // the side the rod is on (the right hand)
    const dir = (a: number): number => Math.atan2(rx * Math.cos(a) - this.fx * Math.sin(a), rz * Math.cos(a) - this.fz * Math.sin(a));
    const y0 = this.actor ? this.actor.y : this.waterY;
    if (this.phase === 'show' && this.catchObj && this.catchT > CATCH_FLY * 0.55 && this.stow <= 0) {
      const sc = this.actor ? this.actor.critter.def.scale * this.actor.critter.scale : 1;
      return {
        x: this.px + this.fx * 0.1, z: this.pz + this.fz * 0.1, y: y0 + 1.02 * sc + 0.1,
        yaw: dir(portrait ? HERO_A.tall : HERO_A.wide), pitch: portrait ? 0.3 : 0.26,
        across: 2.3, tall: 2.25 * sc + 0.75,
      };
    }
    const a = portrait ? VIEW_A.tall : VIEW_A.wide;
    const pitch = portrait ? 0.5 : 0.36;
    // seen across the line: the player, the float, and the room on both sides
    const span = this.reach * Math.cos(a), mid = (this.reach + (ROOM_FAR - ROOM_BACK) * (portrait ? 0.3 : 1)) * (portrait ? 0.42 : 0.5);
    return {
      x: this.px + this.fx * mid, z: this.pz + this.fz * mid, y: y0 + (portrait ? 0.95 : 0.8),
      yaw: dir(a), pitch,
      across: span + (portrait ? 1.7 : ROOM_BACK + ROOM_FAR),
      tall: 2.9 + this.reach * Math.sin(a) * Math.sin(pitch) * (portrait ? 0.9 : 1),
    };
  }

  update(dt: number, t: number, cam: THREE.Camera, camYaw: number, night: number): void {
    this.night = night; this.camYaw = camYaw;
    this.updateShadows(dt, t);
    this.updateRipples(dt);
    this.lineMat.color.set('#FFFFFF').lerp(_colNight, night * 0.55);
    const actor = this.actor;
    if (this.phase === 'off' || !actor) return;
    this.phaseT += dt;
    const T = actor.critter.toolPose;
    // stand on the spot, looking out over the water
    if (!actor.walking) { actor.x = damp(actor.x, this.px, 10, dt); actor.z = damp(actor.z, this.pz, 10, dt); actor.faceYaw = Math.atan2(this.fx, this.fz); }
    T.w = damp(T.w, 1, 8, dt);

    // ── the pose and the rod, by phase ──
    let armS = 0.95, armR = 0.12, armLs = 0.1, armLr = 0.28, tip = 0.34, lean = 0, bend = 0, sag = 0.3, rate = 9;
    const breathe = Math.sin(t * 1.7) * 0.02;
    switch (this.phase) {
      case 'rest': tip = 0.3 + breathe; break;
      case 'windup': armS = 2.75; armR = 0.3; armLs = 0.5; armLr = 0.2; tip = -0.62; lean = -0.14; bend = -0.25; rate = 14; break;
      case 'fly': armS = 1.25; armR = 0.1; armLs = 0.6; armLr = 0.05; tip = 0.98; lean = 0.17; bend = 0.3 * (1 - clamp01(this.phaseT / 0.25)); rate = 22; break;
      case 'float': armS = 1.12; armLs = 0.95; armLr = -0.12; tip = 0.72 + breathe + this.dip * 0.07; lean = 0.03; bend = 0.04 + this.dip * 0.12; sag = 0.42; break;
      case 'under': armS = 1.2; armLs = 1.05; armLr = -0.14; tip = 0.9 + Math.sin(t * 23) * 0.025; lean = 0.13; bend = 0.5 + Math.sin(t * 19) * 0.06; sag = 0.02; rate = 16; break;
      case 'reel': {
        const k = this.tug;
        armS = 1.42 + k * 0.2; armLs = 1.25 + k * 0.15; armLr = -0.16; tip = 0.5 - k * 0.2 + Math.sin(t * 21) * 0.02; lean = -0.1 - k * 0.14;
        bend = 0.62 + Math.sin(t * 17) * 0.07 - k * 0.1; sag = 0.02; rate = 16;
        break;
      }
      case 'show': armS = 0.45; armR = 0.95; armLs = 0.2; tip = -0.06; lean = -0.03; bend = 0; break;
    }
    T.armS = damp(T.armS, armS, rate, dt); T.armR = damp(T.armR, armR, rate, dt);
    T.armLs = damp(T.armLs, armLs, rate, dt); T.armLr = damp(T.armLr, armLr, rate, dt);
    T.tip = damp(T.tip, tip, rate, dt); T.lean = damp(T.lean, lean, rate * 0.8, dt);
    this.bend = damp(this.bend, bend, 14, dt);
    this.sag = damp(this.sag, sag, 7, dt);
    this.rod.mid.rotation.x = this.bend * 0.55; this.rod.top.rotation.x = this.bend * 0.9;
    this.tug = damp(this.tug, 0, 5, dt);
    this.dip = damp(this.dip, 0, 4.5, dt);
    this.pull = damp(this.pull, this.pullTo, 6, dt);

    // ── the float ──
    const tipW = this.rod.tip.getWorldPosition(_a);
    const bob = Math.sin(t * 2.4) * 0.014;
    if (this.phase === 'windup') {
      this.float.visible = true; this.fpos.copy(tipW); this.fpos.y -= 0.16;
      if (this.phaseT >= WINDUP) { this.to('fly'); this.from.copy(this.fpos); }
    } else if (this.phase === 'fly') {
      const k = clamp01(this.phaseT / FLY);
      this.fpos.set(lerp(this.from.x, this.cx, k), lerp(this.from.y, this.waterY, k) + Math.sin(k * Math.PI) * 1.15, lerp(this.from.z, this.cz, k));
      if (k >= 1) {
        this.to('float');
        this.splash(this.cx, this.cz, 6, 0.9);
        this.ring(this.cx, this.cz, 0.1, 0.62, 0.8);
        this.ringT = 1.6;
      }
    } else if (this.retract > 0) {
      // back to the rod, then out of sight
      this.retract += dt;
      const k = clamp01(this.retract / 0.32);
      this.fpos.lerpVectors(this.from, tipW, easeInOut(k));
      this.fpos.y += Math.sin(k * Math.PI) * 0.35 - 0.16 * k;
      if (k >= 1) { this.retract = 0; this.float.visible = false; }
    } else if (this.phase === 'float') {
      this.fpos.set(this.cx, this.waterY + bob - this.dip * 0.06, this.cz);
      this.ringT -= dt;
      if (this.ringT <= 0) { this.ringT = rand(2.2, 3.4); this.ring(this.cx, this.cz, 0.1, 0.4, 1.1, 0.45); }
    } else if (this.phase === 'under' || this.phase === 'reel') {
      const k = this.pull * 0.86, side = Math.sin(t * 8.5) * 0.13 * (1 - k * 0.6) * (this.phase === 'reel' ? 1 : 0.35);
      const far = this.reach, near = NEAR, d = lerp(far, near, k);
      this.fpos.set(this.px + this.fx * d - this.fz * side, this.waterY - 0.085 + Math.sin(t * 27) * 0.012, this.pz + this.fz * d + this.fx * side);
      this.ringT -= dt;
      if (this.ringT <= 0) { this.ringT = this.phase === 'reel' ? 0.3 : 0.45; this.ring(this.fpos.x, this.fpos.z, 0.1, 0.5, 0.65, 0.55); if (this.phase === 'reel') this.splash(this.fpos.x, this.fpos.z, 2, 0.6); }
    }
    this.float.position.copy(this.fpos);
    this.float.rotation.z = this.phase === 'float' ? Math.sin(t * 2.1) * 0.08 - this.dip * 0.2 : this.phase === 'under' || this.phase === 'reel' ? 0.5 + Math.sin(t * 20) * 0.12 : 0;

    // ── the line: a thin ribbon from the rod's tip to the float, turned to the camera ──
    this.line.visible = this.float.visible;
    if (this.line.visible) {
      const A = tipW, B = _b.copy(this.fpos); B.y += this.retract > 0 || this.phase === 'windup' || this.phase === 'fly' ? 0.06 : 0.2;
      const len = A.distanceTo(B);
      const C = _c.addVectors(A, B).multiplyScalar(0.5); C.y -= this.sag * Math.min(1, len / 3) * (this.phase === 'fly' ? 0.2 : 1);
      const P = this.linePos, half = 0.0075, cp = cam.position;
      for (let i = 0; i <= LINE_SEG; i++) {
        const u = i / LINE_SEG, w0 = (1 - u) * (1 - u), w1 = 2 * u * (1 - u), w2 = u * u;
        const x = A.x * w0 + C.x * w1 + B.x * w2, y = A.y * w0 + C.y * w1 + B.y * w2, z = A.z * w0 + C.z * w1 + B.z * w2;
        // tangent × direction to the camera = across the ribbon
        _t.set((C.x - A.x) * (1 - u) + (B.x - C.x) * u, (C.y - A.y) * (1 - u) + (B.y - C.y) * u, (C.z - A.z) * (1 - u) + (B.z - C.z) * u);
        _s.set(cp.x - x, cp.y - y, cp.z - z).cross(_t);
        const l = _s.length() || 1;
        _s.multiplyScalar(half / l);
        P.setXYZ(i * 2, x + _s.x, y + _s.y, z + _s.z);
        P.setXYZ(i * 2 + 1, x - _s.x, y - _s.y, z - _s.z);
      }
      P.needsUpdate = true;
    }

    // ── the catch: out of the water in an arc, held high, then into the bag ──
    const obj = this.catchObj;
    if (obj) {
      this.catchT += dt;
      const sc = actor.critter.def.scale * actor.critter.scale;
      const hold = _v.set(actor.x + this.fx * 0.12, actor.y + 1.42 * sc + 0.2, actor.z + this.fz * 0.12);
      const k = clamp01(this.catchT / CATCH_FLY), e = easeInOut(k);
      const pivot = obj.children[0]!;
      if (k < 1) {
        obj.position.set(lerp(this.catchFrom.x, hold.x, e), lerp(this.catchFrom.y, hold.y, e) + Math.sin(k * Math.PI) * 1.25, lerp(this.catchFrom.z, hold.z, e));
        pivot.rotation.set(0, camYaw + k * TAU * 1.5, Math.sin(k * Math.PI) * 0.9);
        if (Math.random() < dt * 26) this.particles.spray(obj.position.x, obj.position.y - 0.1, obj.position.z, 1, 0.35, this.waterY);
        obj.scale.setScalar(0.55 + 0.45 * smoothstep(0, 0.35, k));
      } else {
        if (this.catchT - dt < CATCH_FLY) {
          this.particles.sparkle(hold.x, hold.y, hold.z, 16);
          actor.critter.play('cheer');
          actor.critter.happy = 1;
        }
        const tt = this.catchT - CATCH_FLY;
        obj.position.set(hold.x, hold.y + Math.sin(tt * 2.2) * 0.035, hold.z);
        pivot.rotation.set(0, camYaw + Math.sin(tt * 1.1) * 0.38, Math.sin(tt * 1.7) * 0.07);
        let s = 1 + 0.16 * Math.exp(-tt * 6) * Math.cos(tt * 16);
        if (this.stow > 0) {
          this.stow += dt;
          const q = clamp01(this.stow / 0.28);
          s *= 1 - easeInOut(q);
          obj.position.y -= q * 0.75 * sc;
          if (q >= 1) { this.particles.sparkle(actor.x, actor.y + 0.6 * sc, actor.z, 8); this.clearCatch(); }
        }
        if (this.catchObj) obj.scale.setScalar(Math.max(0.001, s));
      }
    }
  }

  dispose(): void {
    this.exit();
    for (const s of this.shadows) this.dropShadow(s);
    this.shadows.length = 0;
    for (const r of this.ripples) r.mat.dispose();
    this.geos.body.dispose(); this.geos.tail.dispose(); this.ringGeo.dispose();
    this.line.geometry.dispose(); this.lineMat.dispose();
    this.float.geometry.dispose();
    this.rod.root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); });
  }
}

const _colNight = new THREE.Color('#8FA6D6');
