/**
 * The crystals that sing, seen from close: eight of them in a row, do to do. A crystal that is touched lights up,
 * trembles and lets a note go; a star hops from tip to tip and waits on the one that comes next. Behind the
 * small ones the player and Cuarzo dance. The screen knows the songs and makes the sound; this only draws.
 */
import * as THREE from 'three';
import type { ChimeCue } from '../api';
import { Geo } from '../kit/geo';
import { MAT, softMaterial } from '../kit/material';
import { TAU, clamp01, damp, lerp } from '../kit/math';
import { NOTES, PLAQUE, STAGE_Y, chimesBase, noteAt, noteCrystal, noteSize, noteTop } from '../models/props/laguna';
import type { Actor } from './actor';
import type { Particles } from './fx';
import type { Island, PropInst, SpotInst } from './island';
import { glints, halo, lightMaterial, numberFace, numberSheet, rand, type ShowView, type SpotShow } from './spotShow';

/** Places on the stage behind the small crystals, and the foot of the stage where they walk to. */
const PLACE: [number, number][] = [[0.46, -0.98], [1.5, -0.98]], FOOT: [number, number][] = [[0.46, -1.74], [1.5, -1.74]];
const HOP = 0.3;
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Vector3();

interface Bar { grp: THREE.Group; mat: THREE.MeshLambertMaterial; at: THREE.Vector3; top: number; r: number; glow: number; lean: number; leanV: number; pop: number; popV: number; no: number; near: number }
interface Wave { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; t: number; i: number }

/** A ring of light, flat on the ground, radius 1. */
function hoop(n = 48): THREE.BufferGeometry {
  const pos: number[] = [], c: number[] = [], ix: number[] = [], rings: [number, number][] = [[0.62, 0], [0.9, 1], [1, 0.85], [1.12, 0]];
  rings.forEach(([r, a]) => { for (let i = 0; i < n; i++) { const q = (i / n) * TAU; pos.push(Math.sin(q) * r, 0, Math.cos(q) * r); c.push(1, 1, 1, a); } });
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + ((i + 1) % n), d = a + n, e = b + n; ix.push(a, d, b, b, d, e); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); g.setIndex(ix);
  return g;
}

export class ChimeShow implements SpotShow {
  readonly group = new THREE.Group();
  /** A finger touched crystal `n` (1 … 8); `slide` = it came from another one without leaving the picture. */
  onTap: (n: number, slide: boolean) => void = () => undefined;
  private built = false;
  /** What stands between the camera and the crystals, out of the way while they play. */
  private aside: PropInst[] = [];
  private prop: PropInst | null = null; private spot: SpotInst | null = null; private isl: Island | null = null;
  private actor: Actor | null = null; private friend: Actor | null = null;

  private bars: Bar[] = [];
  private waves: Wave[] = [];
  private star!: THREE.Mesh; private starMat = softMaterial({ wrap: 0.5, selfGlow: 0.55 });
  private glowMat = lightMaterial('#FFE58A'); private glow!: THREE.Mesh;
  /** Where the star goes, from where, and since when; `on` = the crystal it waits on. */
  private from = new THREE.Vector3(); private hopT = 9; private on: number | null = null; private starK = 0;
  /** Fingers on the picture, and the crystal each one is on. */
  private fingers = new Map<number, number>();
  /** Seconds since the last note, how many in a row, and since the song ended. */
  private climb = [-1, -1];
  private quiet = 9; private run = 0; private partyT = -1; private last = 3;

  constructor(private particles: Particles) { this.group.visible = false; }

  get active(): boolean { return this.group.visible; }
  private at(p: THREE.Vector3): THREE.Vector3 { return p.applyAxisAngle(_v.set(0, 1, 0), this.group.rotation.y).add(this.group.position); }
  private tip(i: number, out: THREE.Vector3): THREE.Vector3 { const b = this.bars[i]!; return out.set(b.at.x, b.at.y + b.top, b.at.z); }

  private before(q: PropInst): boolean { _w.set(q.x, 0, q.z).sub(this.group.position).applyAxisAngle(_v.set(0, 1, 0), -this.group.rotation.y); return _w.z > 3 && _w.z < 12 && Math.abs(_w.x) < 5; }

  private build(): void {
    if (this.built) return;
    this.built = true;
    const base = new THREE.Mesh(chimesBase().build(), MAT.solid); base.castShadow = base.receiveShadow = true;
    this.group.add(base);
    const sheet = numberSheet(['1', '2', '3', '4', '5', '6', '7', '8'], '#6A4A86'), ink = new THREE.MeshBasicMaterial({ map: sheet, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    for (let i = 0; i < 8; i++) {
      const [x, y, z] = noteAt(i), grp = new THREE.Group(), mat = softMaterial({ wrap: 0.5, selfGlow: 0 }), m = new THREE.Mesh(noteCrystal(i).build(), mat);
      m.castShadow = m.receiveShadow = true; grp.position.set(x, y, z); grp.add(m); this.group.add(grp);
      this.bars.push({ grp, mat, at: grp.position.clone(), top: noteTop(i), r: noteSize(i)[1], glow: 0, lean: 0, leanV: 0, pop: 0, popV: 0, no: 9, near: 0 });
      const n = new THREE.Mesh(numberFace(i, 8, PLAQUE.size * 0.92), ink);
      n.position.set(x, PLAQUE.y + 0.03, z + PLAQUE.dz + 0.042); n.rotation.x = PLAQUE.tilt; this.group.add(n);
    }
    const h = hoop();
    for (let k = 0; k < 10; k++) { const mat = lightMaterial(), mesh = new THREE.Mesh(h, mat); mesh.visible = false; this.group.add(mesh); this.waves.push({ mesh, mat, t: 9, i: 0 }); }
    const g = new Geo(); g.star(0.15, 0.075, { c: { y: ['#FFC531', '#FFF0A8'] } });
    this.star = new THREE.Mesh(g.build(), this.starMat); this.star.visible = false; this.star.castShadow = true;
    this.glow = new THREE.Mesh(halo(), this.glowMat); this.glow.visible = false;
    this.group.add(this.glow, this.star);
  }

  enter(spot: SpotInst, isl: Island | null, player: Actor | null, friend: Actor | null): void {
    if (this.active && this.spot === spot && this.actor === player) return;
    this.build();
    if (this.active) this.exit();
    this.spot = spot; this.isl = isl; this.actor = player; this.friend = friend;
    const p = (this.prop = spot.prop);
    this.group.position.set(p?.x ?? spot.x, p?.y ?? spot.y, p?.z ?? spot.z);
    this.group.rotation.y = p?.def.rot ?? 0;
    if (p?.obj) p.obj.visible = false;
    this.aside = (isl?.props ?? []).filter(q => q.obj && q !== p && this.before(q)); for (const q of this.aside) q.obj!.visible = false;
    this.group.visible = true;
    this.cue({ op: 'idle' });
    [player, friend].forEach((a, k) => {
      if (!a || !isl) return;
      const g = this.at(_w.set(FOOT[k]![0], 0, FOOT[k]![1])), far = Math.hypot(a.x - g.x, a.z - g.z) > 9;
      // who lives at the other end of the island comes in from behind the willows
      if (far) { const s = this.at(_q.set(FOOT[k]![0] + 1.6, 0, FOOT[k]![1] - 1.8)); a.place(s.x, s.z, this.group.rotation.y, isl); }
      const path = isl.nav.path(a.x, a.z, g.x, g.z);
      a.critter.stop(); a.rideOff = true; this.climb[k] = -1;
      if (path?.length) a.follow(path, 3.6);
    });
  }

  exit(): void {
    if (!this.active) return;
    if (this.prop?.obj) this.prop.obj.visible = !this.prop.hidden;
    for (const q of this.aside) q.obj!.visible = !q.hidden;
    this.aside = [];
    this.group.visible = false;
    const a = this.actor, s = this.spot;
    [a, this.friend].forEach((q, k) => { if (!q) return; q.critter.stop(); q.step = 0; if (this.isl) { const g = this.at(_w.set(FOOT[k]![0], 0, FOOT[k]![1])); q.place(g.x, g.z, q.yaw, this.isl); } });
    if (a && s && this.isl) { const path = this.isl.nav.path(a.x, a.z, s.x, s.z); if (path?.length) a.follow(path, 4.2); }
    this.fingers.clear(); this.on = null;
    this.prop = null; this.spot = null; this.isl = null; this.actor = null; this.friend = null;
  }

  cue(c: ChimeCue): void {
    if (!this.active) return;
    switch (c.op) {
      case 'ring': this.ring(c.n - 1); this.quiet = 0; this.run++; break;
      case 'next': this.hop(c.n === null ? null : c.n - 1); break;
      case 'no': { const b = this.bars[c.n - 1]; if (b) b.no = 0; break; }
      case 'party': this.on = null; this.partyT = 0; this.actor?.critter.play('cheer'); this.friend?.critter.play('spin'); break;
      case 'idle': this.on = null; this.partyT = -1; this.quiet = 9; this.run = 0; for (const b of this.bars) b.near = 0; break;
    }
  }

  /** The light of crystal `i`, as when it sounds. */
  private ring(i: number, soft = false): void {
    const b = this.bars[i]; if (!b) return;
    this.last = i;
    b.glow = 1; b.leanV += (i % 2 ? 1 : -1) * (soft ? 1.1 : 2); b.popV += soft ? 1 : 1.9;
    const w = this.waves.reduce((x, y) => (x.t > y.t ? x : y)), c = NOTES[i]!;
    w.t = 0; w.i = i; w.mat.color.set(c[1]);
    const p = this.at(this.tip(i, _w)), a = rand(-0.4, 0.4);
    this.particles.one('note', i % 2 ? c[0] : c[1], { x: p.x, y: p.y + 0.06, z: p.z + 0.08, vx: a, vy: 1.15, vz: 0.1, grav: 0, drag: 0.7, max: 1.15, size: rand(1.15, 1.45), rx: 0, ry: this.group.rotation.y, rz: a * 0.5, wz: rand(-0.8, 0.8), grow: 0.12, flutter: 3 });
    glints(this.particles, p, soft ? 3 : 6, c[1], 0.8);
  }

  private hop(i: number | null): void {
    if (i !== null && i === this.on) { this.from.copy(this.tip(i, _w)); this.hopT = 0; return; }
    if (i !== null) { if (this.on === null && this.starK < 0.1) this.tip(i, this.from).add(_q.set(0.5, 1.2, 0)); else this.from.copy(this.star.position); this.hopT = 0; }
    this.on = i;
  }

  update(dt: number, t: number): void {
    if (!this.active) return;
    this.quiet += dt;
    if (this.quiet > 1.6) this.run = 0;
    if (this.partyT >= 0) this.party(dt);

    this.bars.forEach((b, i) => {
      b.glow = Math.max(0, b.glow - dt * 1.9); b.no += dt;
      b.near = damp(b.near, this.on === i ? 1 : 0, 9, dt);
      b.leanV += (-b.lean * 420 - b.leanV * 9) * dt; b.lean += b.leanV * dt;
      b.popV += (-b.pop * 380 - b.popV * 15) * dt; b.pop += b.popV * dt;
      const no = b.no < 0.42 ? Math.sin(b.no * 34) * 0.09 * (1 - b.no / 0.42) : 0, pop = Math.max(-0.12, Math.min(0.12, b.pop));
      b.grp.rotation.set(0, no * 2.4, Math.max(-0.12, Math.min(0.12, b.lean)) + no);
      b.grp.scale.set(1 + pop * 0.5, 1 + pop, 1 + pop * 0.5);
      (b.mat.userData.uSelfGlow as { value: number }).value = b.glow * b.glow * 1.5 + b.near * (0.34 + 0.18 * Math.sin(t * 5.2));
    });
    for (const w of this.waves) {
      w.t += dt; const k = w.t / 0.8, b = this.bars[w.i]!;
      if (k >= 1) { w.mesh.visible = false; continue; }
      const e = 1 - (1 - k) ** 2; w.mesh.visible = true;
      w.mesh.position.set(b.at.x, b.at.y + 0.12 + e * b.top * 0.86, b.at.z); w.mesh.scale.setScalar(b.r * lerp(1.2, 2.5, e)); w.mat.opacity = (1 - k) * 0.9;
    }
    this.moveStar(dt, t);
    this.dance(dt, t);
  }

  private moveStar(dt: number, t: number): void {
    const s = this.star, i = this.on;
    this.starK = damp(this.starK, i === null ? 0 : 1, i === null ? 10 : 14, dt);
    s.visible = this.starK > 0.02;
    if (!s.visible) { this.glow.visible = false; return; }
    this.hopT += dt;
    if (i !== null) {
      const k = clamp01(this.hopT / HOP), to = this.tip(i, _w); to.y += 0.17; to.z += 0.04;
      const wait = this.hopT - HOP, bob = wait > 0 ? Math.abs(Math.sin(wait * 4.6)) * 0.13 : 0;
      s.position.lerpVectors(this.from, to, k); s.position.y += Math.sin(k * Math.PI) * (0.34 + Math.abs(to.x - this.from.x) * 0.16) + bob;
      s.rotation.z = (1 - k) * Math.sign(this.from.x - to.x) * 2.2 + Math.sin(t * 2.4) * 0.12;
      const sq = wait > 0 ? 1 - 0.16 * Math.max(0, 1 - bob / 0.04) : 1; s.scale.set((2 - sq) * this.starK, sq * this.starK, this.starK);
      if (k < 1 && Math.random() < dt * 40) glints(this.particles, this.at(_q.copy(s.position)), 1, '#FFE27A', 0.4);
    } else s.scale.setScalar(this.starK);
    this.glow.visible = true; this.glow.position.copy(s.position); this.glow.position.z -= 0.06; this.glowMat.opacity = this.starK * (0.5 + 0.12 * Math.sin(t * 5));
  }

  /** All of them, up and down, and a fountain of notes. */
  private party(dt: number): void {
    const was = this.partyT; this.partyT += dt;
    for (let k = 0; k < 16; k++) { const at = 0.1 + k * 0.085; if (was < at && this.partyT >= at) this.ring(k < 8 ? k : 15 - k, true); }
    for (let k = 0; k < 9; k++) {
      const at = 0.7 + k * 0.16; if (was >= at || this.partyT < at) continue;
      const p = this.at(_w.set(rand(-1.3, 1.3), 1.0, 0.2)), c = NOTES[k % 8]!;
      for (let q = 0; q < 2; q++) this.particles.one('note', c[q as 0 | 1], { x: p.x, y: p.y, z: p.z, vx: rand(-0.9, 0.9), vy: rand(2.2, 3.4), vz: rand(-0.2, 0.5), grav: -3.4, drag: 0.6, max: rand(1.1, 1.6), size: rand(1.2, 1.8), rx: 0, ry: rand(-0.5, 0.5), rz: rand(-0.5, 0.5), wz: rand(-3, 3), wy: rand(-2, 2) });
      glints(this.particles, p, 7, c[1], 1.4);
    }
    if (this.partyT > 3.4) this.partyT = -1;
  }

  /** They look at what sounds, and dance while there is music. */
  private dance(dt: number, t: number): void {
    const b = this.bars[this.last]!, look = this.at(this.quiet < 1.4 ? _q.set(b.at.x, b.at.y + b.top * 0.7, b.at.z) : _q.set(0.4, 0.7, 3)).clone(), music = this.quiet < 1.5 && this.run > 3;
    [this.actor, this.friend].forEach((a, k) => {
      if (!a || a.walking) return;
      // one hop from the foot of the stage up to it
      if (this.climb[k]! < 1) {
        const q = (this.climb[k] = Math.min(1, Math.max(0, this.climb[k]!) + dt / 0.34)), from = this.at(_w.set(FOOT[k]![0], 0, FOOT[k]![1])).clone(), to = this.at(_w.set(PLACE[k]![0], 0, PLACE[k]![1]));
        a.x = lerp(from.x, to.x, q); a.z = lerp(from.z, to.z, q); a.step = STAGE_Y * q + Math.sin(q * Math.PI) * 0.3; a.y = this.group.position.y + a.step;
        if (q >= 1) a.critter.boing(0.12);
      }
      const f = this.at(_w.set(PLACE[k]![0] * 0.72, 0, 4)); a.face(f.x, f.z);
      a.critter.lookAt(look);
      a.critter.happy = damp(a.critter.happy, music || this.partyT >= 0 ? 1 : 0.3, 3, dt);
      if (music && !a.critter.emoting && Math.sin(t * 1.1 + k * 2) > -0.2) a.critter.play('dance');
      if (!music && a.critter.emoting === 'dance' && this.partyT < 0 && this.quiet > 2.4) a.critter.stop();
    });
  }

  billboard(cam: THREE.Camera): void {
    if (!this.glow?.visible) return;
    this.glow.quaternion.copy(this.group.quaternion).invert().multiply(cam.quaternion); this.glow.scale.setScalar(0.42);
  }

  view(portrait: boolean): ShowView {
    const p = this.at(_w.set(0, 0.74, 0));
    return { x: p.x, y: p.y, z: p.z, yaw: this.group.rotation.y, pitch: portrait ? 0.34 : 0.28, across: portrait ? 3.62 : 4.7, tall: portrait ? 2.2 : 2.25, range: 7 };
  }

  watch(a: Actor): boolean { return this.active && a === this.friend; }

  /** The crystal under a finger: a whole column counts, from the plaque to above the tip. */
  private under(ray: THREE.Ray): number | null {
    const o = _v.copy(ray.origin).sub(this.group.position).applyAxisAngle(_q.set(0, 1, 0), -this.group.rotation.y), d = _w.copy(ray.direction).applyAxisAngle(_q.set(0, 1, 0), -this.group.rotation.y);
    let best: number | null = null, near = 0.27;
    this.bars.forEach((b, i) => {
      const k = (b.at.z + b.r * 0.6 - o.z) / d.z; if (k < 0) return;
      const x = o.x + d.x * k, y = o.y + d.y * k, off = Math.abs(x - b.at.x);
      if (off < near && y > -0.12 && y < b.at.y + b.top + 0.4) { near = off; best = i; }
    });
    return best;
  }
  /** Two hands play: each finger rings what it touches and slides on its own. */
  readonly hands = {
    down: (ray: THREE.Ray, finger: number): boolean => { const i = this.under(ray); if (i === null) return false; this.fingers.set(finger, i); this.onTap(i + 1, false); return true; },
    move: (ray: THREE.Ray, finger: number): void => { const was = this.fingers.get(finger); if (was === undefined) return; const i = this.under(ray); if (i !== null && i !== was) { this.fingers.set(finger, i); this.onTap(i + 1, true); } },
    up: (finger: number): void => { this.fingers.delete(finger); },
  };
}
