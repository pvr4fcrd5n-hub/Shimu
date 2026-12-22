/**
 * The scenes of the secrets (Secretos), one maker each. A scene is a small object that lives from the
 * moment something is discovered until it has ended well: `tick` runs every frame and says if it goes on;
 * everything it built goes with it. They only draw, sound and speak: what counts is told with `done`.
 *
 * Timing is the joke: a pause before each surprise, one clear pose, a sound, and a good ending.
 */
import * as THREE from 'three';
import { PLACES, SAY } from '../../data/secrets';
import { Geo } from '../kit/geo';
import { MAT, flatMaterial, softMaterial } from '../kit/material';
import { TAU, angleDelta, clamp01, damp, easeInOut, easeOut, easeOutBack, hash01, lerp, smoothstep } from '../kit/math';
import { buildModel } from '../models';
import { RAINBOW, acornCup, birdGeo, bootGeo, crabSign, fairy, handFlower, mouseArm, mouseDoor, mouseGeo, noteGeo, sheepGeo, teaTable, zed } from '../models/props/secrets';
import type { Actor } from './actor';
import type { Particles } from './fx';
import type { Island } from './island';
import { BEAT, Octopus, WaterArm } from './octopus';
import type { PotionFx } from './potion';
import { soapMaterial } from './potion';

export interface Frame { dt: number; t: number; a: Actor; isl: Island; night: boolean; potion: PotionFx }
/** Where the camera looks during a scene: `across` × `tall` units have to fit. */
export interface Shot { x: number; y: number; z: number; across: number; tall: number; yaw: number; pitch: number; range: number }

/** What a scene can do to the world. */
export interface Stage {
  fx: Particles;
  /** Seen before (then a scene may skip its present). */
  seen(id: string): boolean;
  calm: boolean;
  /** A geometry kept while this island is on. */
  geo(name: string, make: () => Geo): THREE.BufferGeometry;
  say(who: string, text: string, hold: number): void;
  sound(name: string, pitch?: number, gain?: number): void;
  done(id: string): void;
  cue(c: { what: 'duck'; id: string } | { what: 'bigDuck' }): void;
}

export abstract class Scene {
  readonly obj = new THREE.Group();
  T = 0;
  shot: Shot | null = null;
  /** The surprise is over but something of it stays a while: the HUD comes back. */
  lingers = false;
  /** Things this scene alone owns. */
  protected own: { dispose(): void }[] = [];
  private prev = 0;
  constructor(protected s: Stage) {}
  /** True on the frame the clock passes `at`. */
  protected hit(at: number): boolean { return this.prev < at && this.T >= at; }
  /** 0 … 1 between two moments. */
  protected k(a: number, b: number): number { return clamp01((this.T - a) / (b - a)); }
  run(f: Frame): boolean { this.prev = this.T; this.T += f.dt; return this.tick(f); }
  protected abstract tick(f: Frame): boolean;
  protected mesh(name: string, make: () => Geo, mat: THREE.Material = MAT.soft, into: THREE.Object3D = this.obj): THREE.Mesh {
    const m = new THREE.Mesh(this.s.geo(name, make), mat);
    m.castShadow = mat === MAT.soft;
    into.add(m);
    return m;
  }
  protected model(id: string, into: THREE.Object3D = this.obj): THREE.Mesh {
    return this.mesh(id, () => { const m = buildModel(id, {}, () => 0.4), g = new Geo(); if (m.hard) g.merge(m.hard); if (m.soft) g.merge(m.soft); return g; }, MAT.soft, into);
  }
  dispose(): void { this.obj.parent?.remove(this.obj); for (const o of this.own) o.dispose(); }
}

const face = (o: THREE.Object3D, x: number, z: number): number => Math.atan2(x - o.position.x, z - o.position.z);
/** Soft see-through material for light, rainbows and water effects. */
const glass = (opacity: number, blending: THREE.Blending = THREE.NormalBlending): THREE.MeshBasicMaterial => flatMaterial({ transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, blending, fog: false });

// ───────────── a duck is found ─────────────

/** "¡Cuac!", a jump, a look, a wave, and off it flies. The duck itself belongs to the world. */
export class DuckScene extends Scene {
  private from: THREE.Vector3;
  private yaw0: number;
  constructor(s: Stage, readonly id: string, private duck: DuckPuppet, private note: number) { super(s); this.from = duck.root.position.clone(); this.yaw0 = duck.root.rotation.y; }
  protected tick(f: Frame): boolean {
    const d = this.duck, T = this.T, p = d.root.position;
    const to = Math.atan2(f.a.x - this.from.x, f.a.z - this.from.z);
    if (this.hit(0.12)) { this.s.sound('quack', this.note); this.s.fx.puff(this.from.x, this.from.y, this.from.z); f.a.face(this.from.x, this.from.z); f.a.critter.play('surprise'); }
    if (this.hit(1.35)) this.s.sound('quack', this.note + 4, 0.8);
    if (this.hit(2.95)) { this.s.sound('whoosh'); this.s.fx.sparkle(p.x, p.y + 0.4, p.z, 12, '#FFE27A'); }
    if (this.hit(4.5)) this.s.sound('splash', 5, 0.55);
    if (T < 2.6) {
      const j = this.k(0.1, 0.55);
      p.y = this.from.y + Math.sin(j * Math.PI) * 0.62;
      d.root.rotation.y = this.yaw0 + angleDelta(this.yaw0, to) * easeInOut(this.k(0.25, 0.9));
      d.root.scale.setScalar(d.size); d.root.scale.y = d.size * (1 - 0.22 * Math.sin(this.k(0.55, 0.78) * Math.PI) + 0.08 * Math.sin(j * Math.PI));
      // one wing up: hello
      d.wing(0, 0.1 + 0.5 * Math.sin(j * Math.PI)); d.wing(1, T > 1.25 && T < 2.5 ? 1.55 + Math.sin(T * 17) * 0.42 : 0.1 + 0.5 * Math.sin(j * Math.PI));
      d.root.rotation.z = T > 1.2 ? Math.sin(this.k(1.2, 2.5) * Math.PI) * 0.16 : 0;
    } else {
      const crouch = Math.sin(this.k(2.6, 2.95) * Math.PI), u = this.k(2.92, 4.5), e = u * u;
      d.root.scale.set(d.size, d.size * (1 - 0.3 * crouch), d.size);
      p.set(this.from.x - e * 7, this.from.y + u * 2.2 + e * 7.5, this.from.z + e * 1.5);
      d.root.rotation.set(-0.25 * u, dampTo(d.root.rotation.y, -1.4, u, f.dt), Math.sin(T * 9) * 0.1 * u);
      const flap = Math.sin(T * 34) * 0.9; d.wing(0, 1 + flap); d.wing(1, 1 + flap);
      if (u >= 1) d.root.visible = false;
    }
    if (this.hit(4.75)) this.s.cue({ what: 'duck', id: this.id });
    return T < 4.9;
  }
}
const dampTo = (a: number, b: number, k: number, dt: number): number => a + angleDelta(a, b) * Math.min(1, k * dt * 14);

/** A duck of the world: its body, its two wings and where it is. */
export interface DuckPuppet { root: THREE.Group; size: number; wing(i: 0 | 1, up: number): void }

/** The first time all twelve are home: something enormous comes from behind the horizon. */
export class BigDuckScene extends Scene {
  static YAW = 2.45;
  constructor(s: Stage, private duck: THREE.Object3D, private at: { x: number; y: number; z: number; yaw: number }) {
    super(s);
    // the camera stands over the island and looks out to sea; the duck comes straight at it, and at the
    // end the camera climbs a little, over the palm trees of the beach
    this.shot = { x: at.x, y: 3.2, z: at.z, across: 11, tall: 9, yaw: BigDuckScene.YAW, pitch: 0.2, range: 24 };
  }
  protected tick(f: Frame): boolean {
    const T = this.T, u = easeOut(this.k(1.2, 8.2)), far = (1 - u) * 78, y = BigDuckScene.YAW;
    if (this.shot) this.shot.pitch = lerp(0.2, 0.44, easeInOut(this.k(4.2, 7)));
    const d = this.duck, bob = 1 + (1 - u) * 1.6;
    d.visible = T > 1.1;
    d.position.set(this.at.x - Math.sin(y) * far, this.at.y + Math.sin(T * 1.5) * 0.16 * bob, this.at.z - Math.cos(y) * far);
    d.rotation.set(Math.sin(T * 1.5 + 1) * 0.035 * bob, y + angleDelta(y, this.at.yaw) * easeInOut(this.k(7.2, 9)), Math.sin(T * 1.1) * 0.05 * bob);
    if (this.hit(0.5)) this.s.sound('bigQuack', 0, 0.35);
    if (this.hit(3.6)) this.s.sound('bigQuack', 0, 0.6);
    if (this.hit(8.4)) { this.s.sound('bigQuack', 0, 1); this.s.sound('unlock'); this.s.fx.spray(d.position.x + 1.6, 0.1, d.position.z - 1.4, 22, 1.8, -100); this.s.fx.burst('confetti', d.position.x + 1.4, 4, d.position.z - 1, 0); }
    if (T > 1.4 && T < 8 && Math.floor(T * 5) !== Math.floor((T - f.dt) * 5)) this.s.fx.spray(d.position.x + Math.sin(y) * 2.2, 0.1, d.position.z + Math.cos(y) * 2.2, 3, 1.1, -100);
    if (this.hit(10.4)) this.s.cue({ what: 'bigDuck' });
    return T < 10.6;
  }
}

// ───────────── the fountain ─────────────

const FOUNTAIN = PLACES.fountain, BASIN = 0.42, BOWL = 1.6;

/** The water dances: eight jets in colours to a tune of twelve seconds. */
export class FountainDance extends Scene {
  static SECONDS = 12;
  private drops: THREE.InstancedMesh;
  private notes: THREE.Mesh[] = [];
  private m = new THREE.Matrix4();
  constructor(s: Stage, private y0: number) {
    super(s);
    const g = new Geo(); g.ball(0.105, { c: '#FFFFFF' }, 10);
    const geo = g.build(), mat = softMaterial({ wrap: 0.6, selfGlow: 0.42 });
    this.drops = new THREE.InstancedMesh(geo, mat, 8 * 13 + 14);
    this.drops.frustumCulled = false;
    this.obj.add(this.drops); this.own.push(geo, mat, this.drops);
    const c = new THREE.Color();
    for (let i = 0; i < this.drops.count; i++) this.drops.setColorAt(i, c.set(i < 104 ? RAINBOW[Math.floor(i / 13) % 6]! : '#FFFFFF').lerp(new THREE.Color('#FFFFFF'), 0.12));
    for (let i = 0; i < 6; i++) { const n = this.mesh(`note${i % 3}`, () => noteGeo(RAINBOW[(i * 2) % 6]!, i % 2 === 0), MAT.lit); n.visible = false; this.notes.push(n); }
    this.shot = { x: FOUNTAIN.x, y: y0 + 1.1, z: FOUNTAIN.z + 0.9, across: 5.3, tall: 5.4, yaw: 0, pitch: 0.5, range: 12 };
  }
  protected tick(f: Frame): boolean {
    const T = this.T, on = smoothstep(0.5, 0.95, T) * (1 - smoothstep(11.5, 12.1, T)), beat = Math.max(0, T - 0.6) * 2;
    if (this.hit(0.3)) this.s.sound('fountainTune');
    // the player keeps dancing while the water does
    if (T > 1 && T < 10.6 && !f.a.critter.emoting && f.a.speed < 0.2 && !f.a.walking) f.a.critter.play('dance');
    const part = Math.floor(beat / 6) % 4, pulse = Math.abs(Math.sin(beat * Math.PI * 0.5));
    for (let j = 0; j < 8; j++) {
      const a = (j / 8) * TAU + (part === 2 ? T * 0.8 : 0);
      // four figures: a wave that goes round, two choirs, a carousel, and everybody up
      const h = part === 0 ? 0.85 + 1.05 * Math.max(0, Math.sin(beat * 1.57 - j * 0.785)) : part === 1 ? 0.9 + 1.05 * ((j + Math.floor(beat)) % 2 ? pulse : 0) : part === 2 ? 1.25 + 0.35 * Math.sin(beat * 3.14 + j) : 1.3 + 0.9 * pulse;
      for (let i = 0; i < 13; i++) {
        const u = ((i / 13 + T * 1.35 + j * 0.05) % 1), r0 = 1.28, r1 = part === 1 ? 0.95 : part === 3 ? 0.62 : 0.5, r = lerp(r0, r1, u);
        const y = this.y0 + BASIN + 4 * u * (1 - u) * h * 1.45 * on, sc = on * (1.25 - u * 0.5) * (0.65 + 0.35 * Math.sin(u * Math.PI));
        this.m.makeScale(sc, sc * 1.25, sc).setPosition(FOUNTAIN.x + Math.sin(a) * r, y, FOUNTAIN.z + Math.cos(a) * r);
        this.drops.setMatrixAt(j * 13 + i, this.m);
      }
    }
    for (let i = 0; i < 14; i++) {
      const u = (i / 14 + T * 1.1) % 1, a = i * 2.4 + T, r = 0.1 + u * 0.55, sc = on * (1.1 - u * 0.4);
      this.m.makeScale(sc, sc, sc).setPosition(FOUNTAIN.x + Math.sin(a) * r, this.y0 + BOWL + 4 * u * (1 - u * 0.92) * (0.5 + 0.55 * pulse) * on, FOUNTAIN.z + Math.cos(a) * r);
      this.drops.setMatrixAt(104 + i, this.m);
    }
    this.drops.instanceMatrix.needsUpdate = true;
    this.notes.forEach((n, i) => {
      const u = (T * 0.3 + i / 6) % 1, a = i * 1.05 + 0.4;
      n.visible = on > 0.4 && T > 1.5;
      n.position.set(FOUNTAIN.x + Math.sin(a) * (1.5 + u * 0.6), this.y0 + 1.2 + u * 2.4, FOUNTAIN.z + Math.cos(a) * 1.1);
      n.scale.setScalar(Math.sin(u * Math.PI) * 0.85); n.rotation.z = Math.sin(T * 4 + i) * 0.25;
    });
    if (this.hit(11.4)) this.s.fx.spray(FOUNTAIN.x, this.y0 + 2.2, FOUNTAIN.z, 26, 1.7, this.y0);
    if (this.hit(12)) this.s.done('fuente');
    return T < 12.4;
  }
}

/** A pearl goes in, a silence… and then what the list says (WISHES in src/data/secrets.ts: `kind` = its id). */
export class WishScene extends Scene {
  private pearl: THREE.Mesh;
  private p0 = new THREE.Vector3(); private p1 = new THREE.Vector3();
  private a: THREE.Mesh | null = null; private b: THREE.Mesh | null = null;
  private soap: THREE.InstancedMesh | null = null;
  private arc: THREE.Mesh | null = null;
  private lamps: { x: number; y: number; z: number }[];
  private halos: THREE.Mesh[] = [];
  constructor(s: Stage, readonly kind: string, private y0: number, f: Frame) {
    super(s);
    this.pearl = this.mesh('wish_pearl', () => { const g = new Geo(); g.ball(0.085, { c: { y: ['#E3D3F8', '#FFFFFF'] }, glow: 0.6 }, 14); return g; });
    const a = Math.atan2(f.a.x - FOUNTAIN.x, f.a.z - FOUNTAIN.z);
    this.p0.set(f.a.x, f.a.y + 0.55, f.a.z); this.p1.set(FOUNTAIN.x + Math.sin(a) * 1.15, y0 + BASIN, FOUNTAIN.z + Math.cos(a) * 1.15);
    this.lamps = f.isl.def.props.filter(q => q.model === 'lamp_post' && Math.hypot(q.x - FOUNTAIN.x, q.z - FOUNTAIN.z) < 9).map(q => { const r = q.rot ?? 0; return { x: q.x + Math.cos(r) * 0.5, y: f.isl.heightAt(q.x, q.z) + 2.12, z: q.z - Math.sin(r) * 0.5 }; });
    this.lamps.sort((p, q) => Math.atan2(p.x - FOUNTAIN.x, FOUNTAIN.z - p.z) - Math.atan2(q.x - FOUNTAIN.x, FOUNTAIN.z - q.z));
    this.shot = { x: FOUNTAIN.x + Math.sin(a) * 0.8, y: y0 + 1.05, z: FOUNTAIN.z + 0.7 + Math.cos(a) * 0.6, across: 5.6, tall: 5, yaw: 0, pitch: 0.5, range: 12 };
    if (kind === 'luces') this.shot = { x: FOUNTAIN.x, y: y0 + 1.2, z: FOUNTAIN.z - 0.4, across: 12, tall: 8, yaw: 0, pitch: 0.6, range: 16 };
  }
  protected tick(f: Frame): boolean {
    const T = this.T, s = this.s, P = this.p1;
    if (this.hit(0.02)) { f.a.face(FOUNTAIN.x, FOUNTAIN.z); f.a.critter.play('push'); s.sound('whoosh', 5, 0.5); }
    const u = this.k(0.15, 0.7);
    this.pearl.visible = T > 0.15 && u < 1;
    this.pearl.position.lerpVectors(this.p0, P, u); this.pearl.position.y += Math.sin(u * Math.PI) * 1.1;
    if (this.hit(0.7)) { s.sound('water', 4); s.fx.spray(P.x, P.y, P.z, 8, 0.8, this.y0 + BASIN); }
    // a second and a half in which nothing at all happens
    const t = T - 2.0;
    if (t < 0) return true;
    switch (this.kind) {
      case 'pez': {
        if (this.hit(2.0)) { this.a = this.model('fish_koi'); s.sound('splash'); s.fx.spray(P.x, P.y, P.z, 18, 1.4, this.y0 + BASIN); }
        const fish = this.a!, q = this.k(2.0, 4.5), up = Math.sin(clamp01(q) * Math.PI);
        // up, a long look at you in the air, and back in
        fish.scale.setScalar(2.9); fish.visible = q < 1;
        fish.position.set(P.x, P.y - 0.3 + up ** 0.45 * 1.35, P.z);
        const to = Math.atan2(f.a.x - P.x, f.a.z - P.z);
        fish.rotation.set(0, to - Math.PI / 2 + Math.sin(T * 14) * 0.12, (0.5 - q) * 1.9 * Math.abs(q - 0.5) * 2);
        const d = this.k(3.0, 3.6);
        this.pearl.visible = q < 1 && d < 1;
        if (d <= 0) this.pearl.position.set(P.x + Math.sin(to) * 0.42, fish.position.y + 0.06, P.z + Math.cos(to) * 0.42);
        else { this.pearl.position.lerpVectors(_v.set(P.x + Math.sin(to) * 0.42, P.y + 1.1, P.z + Math.cos(to) * 0.42), this.p0, d); this.pearl.position.y += Math.sin(d * Math.PI) * 0.5; }
        if (this.hit(2.5)) s.say('pez', SAY.fish, 2.4);
        if (this.hit(3.6)) { s.sound('pearl'); f.a.critter.play('cheer'); s.fx.sparkle(f.a.x, f.a.y + 0.7, f.a.z, 8, '#FFFFFF'); }
        if (this.hit(4.5)) { s.sound('splash', 3, 0.7); s.fx.spray(P.x, P.y, P.z, 12, 1, this.y0 + BASIN); }
        return this.over(5.2);
      }
      case 'burbujas': {
        const N = 44;
        if (!this.soap) {
          const geo = new THREE.SphereGeometry(1, 14, 10), mat = soapMaterial();
          this.soap = new THREE.InstancedMesh(geo, mat, N); this.soap.frustumCulled = false; this.obj.add(this.soap); this.own.push(geo, mat, this.soap);
          s.sound('magic', 3); f.a.critter.play('surprise');
        }
        for (let i = 0; i < N; i++) {
          const a = hash01(i) * TAU, r = Math.sqrt(hash01(i + 40)) * 3.4, d = t - hash01(i + 90) * 3.2, y = 5.2 - d * (1.0 + hash01(i + 7) * 0.5);
          const on = d > 0 && y > 0.12 ? smoothstep(0, 0.4, d) : 0, sc = on * (0.09 + hash01(i + 3) * 0.13);
          _m.makeScale(sc, sc, sc).setPosition(FOUNTAIN.x + Math.sin(a) * r + Math.sin(T * 1.6 + i) * 0.16, this.y0 + y, FOUNTAIN.z + 0.8 + Math.cos(a) * r);
          this.soap.setMatrixAt(i, _m);
        }
        this.soap.instanceMatrix.needsUpdate = true;
        if (t > 1 && t < 6 && Math.floor(t * 3.2) !== Math.floor((t - f.dt) * 3.2)) s.sound('bubble', Math.floor(hash01(Math.floor(t * 3.2)) * 9) - 2, 0.6);
        if (this.hit(3.4)) f.a.critter.play('cheer');
        return this.over(8.8);
      }
      case 'eructo': {
        if (this.hit(2.0)) { s.sound('gurgle'); this.a = this.mesh('wish_burp', () => { const g = new Geo(); g.ball(0.5, { c: { y: ['#A8ECEE', '#EAFDFF'] } }, 20); return g; }, this.keep(softMaterial({ wrap: 0.6, rim: 2, transparent: true, opacity: 0.82, depthWrite: false }))); }
        const b = this.a!, g = this.k(2.0, 3.5), pop = this.T > 3.72;
        b.visible = !pop;
        b.scale.setScalar(0.12 + easeInOut(g) * 1.15 + Math.sin(T * 26) * 0.05 * g); b.position.set(FOUNTAIN.x, this.y0 + BOWL + 0.08 + b.scale.x * 0.32, FOUNTAIN.z);
        if (this.hit(3.72)) { s.sound('burp'); s.fx.spray(FOUNTAIN.x, this.y0 + 2, FOUNTAIN.z, 30, 1.5, this.y0); for (let i = 0; i < 7; i++) s.fx.puff(FOUNTAIN.x + Math.sin(i) * 0.5, this.y0 + 1.7, FOUNTAIN.z + Math.cos(i) * 0.5, '#E6FBFB'); f.a.critter.play('surprise'); }
        if (this.hit(5.1)) s.say('fuente', SAY.burp, 2);
        if (this.hit(6)) s.sound('giggle');
        return this.over(7);
      }
      case 'bota': {
        if (this.hit(2.0)) { this.a = this.mesh('boot1', () => bootGeo(1)); s.sound('boing', -4); s.fx.spray(FOUNTAIN.x, this.y0 + BOWL, FOUNTAIN.z, 16, 1.4, this.y0); }
        const b = this.a!, q = this.k(2.0, 3.15), hop = this.k(3.15, 3.5);
        b.scale.setScalar(1.75);
        b.position.set(lerp(FOUNTAIN.x, this.p0.x + 0.55, q), lerp(this.y0 + BOWL - 0.2, f.a.y, q) + Math.sin(q * Math.PI) * 1.7 + Math.sin(hop * Math.PI) * 0.18, lerp(FOUNTAIN.z, this.p0.z + 0.15, q));
        b.rotation.set(q < 1 ? q * 9.42 : 0, 0.5 + q * 5, 0); if (q >= 1) b.rotation.y = 0.5;
        if (this.hit(3.15)) { s.sound('water', -5); s.fx.spray(b.position.x, b.position.y, b.position.z, 10, 0.8, f.a.y); }
        if (this.hit(3.9)) { s.fx.spray(b.position.x, b.position.y + 0.4, b.position.z, 5, 1.2, f.a.y); s.sound('bubble', -3); f.a.critter.play('think'); }
        const go = this.k(5, 5.4); if (go > 0) { b.position.lerp(_v.set(f.a.x, f.a.y + 0.7, f.a.z), go); b.scale.setScalar(1.75 * (1 - go)); }
        if (this.hit(5.4)) s.sound('collect');
        return this.over(5.9);
      }
      case 'arco': {
        if (this.hit(2.0)) { this.arc = rainbowMesh(1.05, 0.42, this.own); this.arc.position.set(FOUNTAIN.x, this.y0 + BASIN + 0.05, FOUNTAIN.z + 0.9); this.obj.add(this.arc); s.sound('magic'); }
        this.arc!.geometry.setDrawRange(0, Math.floor(easeInOut(this.k(2.0, 3.6)) * 48) * 36);
        (this.arc!.material as THREE.Material).opacity = 0.9 * (1 - this.k(8, 9));
        if (this.hit(3.6)) { s.fx.sparkle(FOUNTAIN.x + 1.05, this.y0 + 0.6, FOUNTAIN.z + 0.9, 12, '#FFE27A'); f.a.critter.play('cheer'); s.sound('star'); }
        return this.over(9);
      }
      case 'rosa': // the world keeps the water pink for a while after this
        if (this.hit(2.0)) { s.sound('magic', -3); s.fx.sparkle(FOUNTAIN.x, this.y0 + 0.9, FOUNTAIN.z, 22, '#FF9CC0'); }
        if (this.hit(3.4)) f.a.critter.play('cheer');
        return this.over(5);
      case 'luces': {
        if (!this.halos.length) for (const l of this.lamps) {
          const h = this.mesh('lamp_star', () => { const g = new Geo(); g.star(0.52, 0.2, { c: { y: ['#FFD25E', '#FFF6C8'] }, glow: 0.8 }); return g; }, MAT.lit);
          h.position.set(l.x, l.y + 0.75, l.z); h.scale.setScalar(0); this.halos.push(h);
        }
        TUNE.forEach(([at, i, note]) => { if (this.hit(2.0 + at) && this.lamps.length) { const h = this.halos[i % this.halos.length]!; h.userData.k = 1; s.sound('lampNote', note); const l = h.position; s.fx.sparkle(l.x, l.y, l.z, 5, '#FFE9A0'); } });
        this.halos.forEach((h, i) => { h.userData.k = damp((h.userData.k as number) ?? 0, 0, 2.6, f.dt); h.scale.setScalar(easeOut(h.userData.k as number) * 1.3); h.position.y = this.lamps[i]!.y + 0.55 + (h.userData.k as number) * 0.5; h.rotation.y = T * 3; });
        if (this.hit(2.8)) f.a.critter.play('dance');
        return this.over(8.6);
      }
      default: { // a duck in a hurry
        if (this.hit(2.0)) { this.b = this.model('duck_capitan'); s.sound('quack', 5); }
        const d = this.b!, q = this.k(2.0, 6.0), an = -1.6 + easeInOut(q) * TAU * 2.1, out = this.k(6.0, 7.0), r = 1.12;
        d.scale.setScalar(0.52);
        d.position.set(FOUNTAIN.x + Math.sin(an) * r, this.y0 + BASIN - 0.05 + Math.abs(Math.sin(T * 9)) * 0.05, FOUNTAIN.z + Math.cos(an) * r); d.rotation.set(0, an + Math.PI / 2, Math.sin(T * 12) * 0.12);
        if (out > 0) { d.position.y += Math.sin(out * Math.PI * 0.6) * 1.4 + out * 1.2; d.position.z += out * 2.2; d.position.x += out * 1.8; d.scale.setScalar(0.52 * (1 - smoothstep(0.75, 1, out))); d.rotation.x = -0.4; }
        if (q < 1 && Math.floor(T * 7) !== Math.floor((T - f.dt) * 7)) s.fx.spray(d.position.x, this.y0 + BASIN, d.position.z, 2, 0.6, this.y0 + BASIN);
        if (this.hit(3.4) || this.hit(4.8)) s.sound('quack', 7, 0.8);
        if (this.hit(6)) { s.sound('quack', 9); s.sound('whoosh'); f.a.critter.play('wave'); }
        return this.over(7.4);
      }
    }
  }
  private keep<M extends THREE.Material>(m: M): M { this.own.push(m); return m; }
  private over(end: number): boolean { if (this.hit(end - 0.3)) this.s.done('deseo'); return this.T < end; }
}
const _m = new THREE.Matrix4(), _v = new THREE.Vector3();
/** The lamps' little tune: when, which lamp, how high. */
const TUNE: readonly (readonly [number, number, number])[] = [[0, 0, 0], [0.4, 1, 4], [0.8, 2, 7], [1.2, 3, 12], [1.8, 2, 7], [2.1, 3, 9], [2.4, 4, 7], [2.8, 5, 4], [3.4, 0, 5], [3.8, 1, 9], [4.2, 5, 7], [4.6, 2, 4], [5.0, 4, 2], [5.4, 3, 0]];

/** A flat rainbow with soft edges, standing in the XY plane; its draw range grows it from left to right (48 slices of 36 indices). */
function rainbowMesh(R: number, width: number, own: { dispose(): void }[], flip = false): THREE.Mesh {
  const N = 48, bands = 6, pos: number[] = [], col: number[] = [], idx: number[] = [], c = new THREE.Color();
  for (let i = 0; i <= N; i++) for (let j = 0; j <= bands; j++) {
    const a = Math.PI - (i / N) * Math.PI, r = R - (j / bands) * width;
    pos.push(Math.cos(a) * r, Math.sin(a) * r, 0);
    c.set(RAINBOW[Math.min(5, flip ? 5 - Math.min(5, j) : j)]!);
    const edge = j === 0 || j === bands ? 0.05 : 1, foot = smoothstep(0, 0.09, i / N) * smoothstep(0, 0.09, 1 - i / N);
    col.push(c.r, c.g, c.b, edge * (0.15 + 0.85 * foot));
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < bands; j++) { const a = i * (bands + 1) + j, b = a + bands + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx);
  const m = glass(0.88), mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false; mesh.renderOrder = 3;
  own.push(g, m);
  return mesh;
}

// ───────────── Bosque Susurro ─────────────

/** Knock, knock, knock. Three times it is busy; the third, a tiny hand is sorry about it. */
export class KnockScene extends Scene {
  private hand: THREE.Mesh | null = null; private flower: THREE.Mesh | null = null;
  private win: THREE.Vector3; private yaw: number;
  constructor(s: Stage, private n: number, f: Frame, prop: { x: number; z: number; rot?: number }) {
    super(s);
    const r = prop.rot ?? 0, y = f.isl.heightAt(prop.x, prop.z), at = (x: number, z: number): [number, number] => [prop.x + Math.cos(r) * x + Math.sin(r) * z, prop.z - Math.sin(r) * x + Math.cos(r) * z];
    const [wx, wz] = at(0.7, 0.86);
    this.win = new THREE.Vector3(wx, y + 1.12, wz); this.yaw = r + 0.69;
    const [cx, cz] = at(0, 1.6);
    this.shot = { x: cx + 0.2, y: y + 1.15, z: cz, across: 4.4, tall: 3.8, yaw: r + 0.12, pitch: 0.36, range: 10 };
  }
  protected tick(f: Frame): boolean {
    const T = this.T, s = this.s, n = this.n;
    if (this.hit(0.05)) { f.a.face(this.win.x - 0.6, this.win.z - 0.4); f.a.critter.play('push'); }
    for (let i = 0; i < 3; i++) if (this.hit(0.25 + i * 0.2)) s.sound('knock', i === 2 ? 1 : 0);
    if (this.hit(n === 3 ? 1.9 : 1.45)) { s.say('casita', SAY.knock[n - 1]!, 2.1); s.sound('mutter', n * 2 - 2, 0.7); }
    if (n < 3) return T < 2.6;
    if (this.hit(4.2)) { this.hand = this.mesh('hand', () => handFlower(false)); this.flower = this.mesh('hand_flower', () => { const g = new Geo(); g.merge(handFlower(true)); return g; }); s.sound('popUp', 4); }
    if (!this.hand || !this.flower) return true;
    // out it comes, waits, wiggles the flower; the flower is yours, and the hand says goodbye
    const out = easeOutBack(this.k(4.2, 4.75)) * (1 - easeInOut(this.k(8.0, 8.5))), given = this.k(6.1, 6.8);
    for (const m of [this.hand, this.flower]) {
      m.position.copy(this.win).addScaledVector(_v.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), -0.42 + out * 0.38);
      m.rotation.set(0, this.yaw, (T > 5 && T < 6 ? Math.sin(T * 14) * 0.16 : 0) + (T > 7 ? Math.sin(T * 13) * 0.3 : 0), 'YXZ'); m.scale.setScalar(1.7 * Math.max(0.001, Math.min(1, out + 0.2)));
    }
    this.flower.visible = given <= 0; this.hand.visible = given > 0 && out > 0.02;
    if (this.hit(6.1)) { f.a.critter.play('cheer'); s.sound('found'); s.fx.hearts(this.win.x + 0.2, this.win.y + 0.4, this.win.z + 0.4, 3, 0.2); }
    if (this.hit(6.9)) s.fx.sparkle(f.a.x, f.a.y + 1, f.a.z, 12, '#FF9CC0');
    if (this.hit(8.4)) { s.sound('chime', 0, 0.6); s.done('ocupado'); }
    return T < 8.7;
  }
}

/** Lights come out of the mushrooms and dance round the player, in step. */
export class FairyScene extends Scene {
  private lights: THREE.Mesh[] = [];
  constructor(s: Stage, private f0: { x: number; z: number; y: number }) {
    super(s);
    const cs = ['#FFD24A', '#FF7FB0', '#6FC4F2', '#B08CF0', '#6FD69A', '#FF9F5A', '#FFE27A', '#FF8FD0'];
    cs.forEach((c, i) => { const m = this.mesh(`fairy${i}`, () => { const g = new Geo(); fairy(g, [0, 0, 0], c); return g; }, MAT.lit); m.scale.setScalar(0); this.lights.push(m); });
    this.shot = { x: f0.x, y: f0.y + 0.75, z: f0.z, across: 4.6, tall: 4.2, yaw: 0, pitch: 0.5, range: 9 };
  }
  protected tick(f: Frame): boolean {
    const T = this.T, s = this.s, C = this.f0;
    if (T > 1.2 && T < 9 && !f.a.critter.emoting && f.a.speed < 0.2 && !f.a.walking) f.a.critter.play('dance');
    this.lights.forEach((m, i) => {
      const from = (i / 8) * TAU + 0.2, up = easeInOut(this.k(0.7 + i * 0.16, 2.2 + i * 0.16)), back = easeInOut(this.k(9.2 + i * 0.05, 10.3));
      const k = up * (1 - back), a = from + Math.max(0, T - 1.4) * (1.15 + 0.25 * Math.sin(T * 0.7)) , step = Math.abs(Math.sin(T * 4.2 + (i % 2) * 1.57));
      const R = lerp(1.08, 0.95 + 0.22 * Math.sin(T * 1.1 + i * 0.8), k), y = lerp(0.2, 0.55 + 0.55 * (0.5 + 0.5 * Math.sin(T * 1.5 + i * 1.6)) + step * 0.16, k);
      m.position.set(C.x + (f.a.x - C.x) * k + Math.sin(a) * R, C.y + y, C.z + (f.a.z - C.z) * k + Math.cos(a) * R);
      m.scale.setScalar((0.35 + 0.95 * k) * smoothstep(0, 0.15, up) * (1 - smoothstep(0.85, 1, back))); m.rotation.set(0, Math.sin(T * 2 + i) * 0.4, Math.sin(T * 24 + i) * 0.12);
      if (this.hit(0.7 + i * 0.16)) { s.sound('lampNote', [0, 2, 4, 7, 9, 12, 14, 16][i]!, 0.8); s.fx.sparkle(m.position.x, m.position.y, m.position.z, 4, '#FFF3C4'); }
      if (T > 2.5 && Math.floor(T * 4 + i) % 8 === 0 && Math.floor((T - f.dt) * 4 + i) !== Math.floor(T * 4 + i)) s.fx.sparkle(m.position.x, m.position.y - 0.08, m.position.z, 1);
    });
    if (this.hit(2.2)) s.sound('fairyTune');
    if (this.hit(10.2)) { s.fx.sparkle(f.a.x, f.a.y + 1, f.a.z, 18, '#FFE27A'); s.done('hadas'); }
    return T < 10.6;
  }
}

/** Ten cloud sheep jump over whoever does nothing at all; the last one stays asleep. */
export class SheepScene extends Scene {
  private sheep: THREE.Mesh[] = []; private last: THREE.Mesh; private zs: THREE.Mesh[] = [];
  private p: THREE.Vector3; private left = -1;
  static GAP = 1.35;
  /** Seen from between the two big pines of the meadow. */
  static YAW = -0.5;
  constructor(s: Stage, f: Frame) {
    super(s);
    this.p = new THREE.Vector3(f.a.x, f.a.y, f.a.z);
    for (let i = 0; i < 2; i++) this.sheep.push(this.mesh('sheep', () => sheepGeo()));
    this.last = this.mesh('sheep_zz', () => sheepGeo(true)); this.last.visible = false;
    for (let i = 0; i < 3; i++) { const z = this.mesh('zed', () => { const g = new Geo(); zed(g, [0, 0, 0], 0.1); return g; }, MAT.lit); z.visible = false; this.zs.push(z); }
    this.shot = { x: f.a.x, y: f.a.y + 0.4, z: f.a.z, across: 4.7, tall: 3.8, yaw: SheepScene.YAW, pitch: 0.42, range: 9 };
  }
  protected tick(f: Frame): boolean {
    const T = this.T, s = this.s, G = SheepScene.GAP, P = this.p, Y = SheepScene.YAW, c = Math.cos(Y), sn = Math.sin(Y);
    /** `d` across the picture, `near` toward the camera. */
    const put = (m: THREE.Mesh, d: number, y: number, near: number): void => { m.position.set(P.x + d * c + near * sn, P.y + y, P.z - d * sn + near * c); };
    // getting up wakes nobody: the sheep simply float away
    if (this.left < 0 && Math.hypot(f.a.x - P.x, f.a.z - P.z) > 0.35) { this.left = T; this.shot = null; }
    const gone = this.left < 0 ? 0 : clamp01((T - this.left) / 1.4);
    this.sheep.forEach((m, k) => {
      const at = (T - 0.6) / G, n = Math.floor(at) - ((Math.floor(at) % 2 + 2) % 2 === k ? 0 : 1), u = (at - n) / 1.55;
      const on = n >= 0 && n < 9 && u <= 1 && u >= 0;
      m.visible = on && gone < 1;
      if (!on) return;
      const e = clamp01(u), arc = Math.sin(e * Math.PI);
      put(m, lerp(-2.7, 2.7, e), 0.05 + arc * 1.55 + gone * 3, -0.15);
      m.rotation.set(0.0, Y + Math.PI / 2 - 0.35, 0); m.rotation.z = (0.5 - e) * 0.7;
      m.scale.setScalar(0.95 * smoothstep(0, 0.12, e) * (1 - smoothstep(0.9, 1, e)) * (1 - gone));
    });
    if (gone > 0) { this.last.position.y += f.dt * 2; this.last.scale.multiplyScalar(1 - f.dt * 1.4); for (const z of this.zs) z.visible = false; if (this.last.visible && T - this.left < f.dt * 2) s.sound('sheep', 2, 0.6); return gone < 1; }
    for (let n = 0; n < 10; n++) {
      const at = 0.6 + n * G;
      if (this.hit(at + 0.35)) s.say('borrego', SAY.sheep[n]!, n < 9 ? 1.05 : 1.6);
      if (this.hit(at + 0.2)) s.sound('jump', n * 0.5, 0.5);
      if (n % 3 === 0 && this.hit(at + 0.8)) s.sound('sheep', (n % 4) - 1, 0.6);
    }
    // the tenth: climbs, thinks better of it, lies down beside you
    const at = 0.6 + 9 * G, q = this.k(at, at + 1.3), L = this.last;
    L.visible = q > 0;
    if (q > 0) {
      const e = easeOut(q);
      put(L, lerp(-2.7, -0.95, e), 0.02 + Math.sin(q * Math.PI) * 0.7, 0.1);
      L.rotation.y = Y + 0.5; const br = 1 + Math.sin(T * 1.7) * 0.025; L.scale.set(0.95 * br, 0.95 / br, 0.95 * br);
      this.zs.forEach((z, i) => { const u = ((T * 0.42 + i / 3) % 1); z.visible = q >= 1; z.position.set(L.position.x - 0.15 - u * 0.3 + Math.sin(T * 2 + i) * 0.06, L.position.y + 0.75 + u * 1, L.position.z + 0.1); z.scale.setScalar(Math.sin(u * Math.PI) * (0.8 + u * 0.8)); });
    }
    if (this.hit(at + 1.4)) s.sound('sheep', -5, 0.5);
    if (this.hit(at + 2.0)) s.say('borrego', SAY.sheepSleep, 2.2);
    if (this.hit(at + 3.4)) { s.done('borregos'); }
    if (this.hit(at + 4.6)) { this.shot = null; this.lingers = true; }
    return T < at + 60;
  }
}

// ───────────── Isla Shimu: the door, the beach, the pier ─────────────

/** Tea with Migaja. */
export class MouseScene extends Scene {
  private m = new THREE.Group(); private happy: THREE.Mesh; private calmFace: THREE.Mesh; private arms: THREE.Mesh[] = [];
  private table: THREE.Mesh; private cups: THREE.Mesh[] = []; private chair: THREE.Mesh | null = null;
  private d: THREE.Vector3; private mid: THREE.Vector3; private sx: number;
  private gift: boolean;
  constructor(s: Stage, private leaf: THREE.Object3D, door: THREE.Vector3, f: Frame) {
    super(s);
    this.d = door; this.gift = !s.seen('raton');
    // she sits on the side of the door that the player is not on
    this.sx = f.a.x > door.x ? -1 : 1;
    this.mid = new THREE.Vector3(f.a.x + this.sx * 0.42, f.a.y, f.a.z);
    this.calmFace = this.mesh('mouse', () => mouseGeo(), MAT.soft, this.m); this.happy = this.mesh('mouse_happy', () => mouseGeo('happy'), MAT.soft, this.m); this.happy.visible = false;
    for (const k of [-1, 1]) { const a = this.mesh('mouse_arm', () => mouseArm(), MAT.soft, this.m); a.position.set(k * 0.225, 0.42, 0.03); a.userData.k = k; this.arms.push(a); }
    this.m.scale.setScalar(0.5); this.m.visible = false; this.obj.add(this.m);
    this.table = this.mesh('tea_table', () => teaTable()); this.table.visible = false;
    for (let i = 0; i < 2; i++) { const c = this.mesh('acorn', () => acornCup()); c.visible = false; this.cups.push(c); }
    this.shot = { x: this.mid.x, y: f.a.y + 0.2, z: this.mid.z - 0.1, across: 2.2, tall: 2.1, yaw: 0.12, pitch: 0.62, range: 7 };
  }
  private arm(i: number, x: number, z: number): void { const a = this.arms[i]!; a.rotation.set(x, 0, (a.userData.k as number) * z); }
  protected tick(f: Frame): boolean {
    const T = this.T, s = this.s, m = this.m, D = this.d, M = this.mid, end = this.gift ? 19.2 : 15.4;
    this.leaf.rotation.y = -1.9 * easeOutBack(this.k(0.55, 1.1)) * (1 - easeInOut(this.k(end - 0.9, end - 0.35)));
    if (this.hit(0.1)) { f.a.critter.stop(); f.a.face(D.x, D.z); s.sound('knock', 9, 0.6); }
    if (this.hit(0.55)) s.sound('creak');
    if (this.hit(end - 0.4)) s.sound('knock', 5, 0.5);
    // out of the door, a jump of surprise, and to her side of the table
    const seat = _v.set(M.x + this.sx * 0.42, M.y, M.z + 0.02), out = this.k(1.3, 2.0), go = easeInOut(this.k(4.6, 5.4)), bye = easeInOut(this.k(end - 2.2, end - 0.9));
    const hopY = Math.sin(this.k(2.15, 2.5) * Math.PI) * 0.2, walk = (out > 0 && out < 1) || (go > 0 && go < 1) || (bye > 0 && bye < 1);
    m.visible = T > 1.25 && bye < 1;
    const x0 = D.x, z0 = lerp(D.z + 0.02, D.z + 0.42, out);
    m.position.set(lerp(lerp(x0, seat.x, go), x0, bye), M.y + hopY + (walk ? Math.abs(Math.sin(T * 15)) * 0.05 : 0), lerp(lerp(z0, seat.z, go), D.z - 0.02, bye));
    const to = bye > 0 ? Math.PI : go > 0 && go < 1 ? this.sx * 1.2 : face(m, f.a.x, f.a.z);
    m.rotation.y += angleDelta(m.rotation.y, to) * Math.min(1, f.dt * 9);
    m.scale.setScalar(0.5 * (1 - 0.35 * bye) * (0.75 + 0.25 * out));
    if (T > 2 && T < end - 3) f.a.faceYaw = Math.atan2(m.position.x - f.a.x, m.position.z - f.a.z);
    if (this.hit(2.15)) { s.sound('squeak'); f.a.critter.play('surprise'); }
    if (this.hit(2.6)) s.say('raton', s.seen('raton') ? SAY.mouseAgain : SAY.mouse, s.seen('raton') ? 3 : 5.6);
    this.arm(0, -0.3, 0.3); this.arm(1, T > 2.5 && T < 4 ? -2.6 : -0.3, T > 2.5 && T < 4 ? 0.5 + Math.sin(T * 15) * 0.3 : 0.3);
    // the table pops up out of nowhere, as tables do
    const tb = easeOutBack(this.k(5.6, 6.0)) * (1 - this.k(end - 2.6, end - 2.3));
    this.table.visible = tb > 0.01; this.table.position.set(M.x, M.y, M.z); this.table.scale.setScalar(0.88 * Math.max(0.001, tb));
    if (this.hit(5.6)) { s.sound('popUp', 3); s.fx.puff(M.x, M.y, M.z); }
    if (this.hit(6.2)) { s.sound('water', 9, 0.7); f.a.critter.play('sit'); }
    // two sips each, together, with the little finger up
    const sip = Math.max(Math.sin(this.k(7.6, 9.2) * Math.PI), Math.sin(this.k(10.6, 12.2) * Math.PI)), lift = clamp01(sip * 2.2), ty = M.y + 0.236 * tb;
    this.cups.forEach((c, i) => {
      c.visible = tb > 0.5 && T > 6.1; c.scale.setScalar(0.9);
      const mine = i === 0, sx = mine ? this.sx : -this.sx, tx = mine ? m.position.x - this.sx * 0.1 : f.a.x + this.sx * 0.13, ly = mine ? M.y + 0.29 : f.a.y + 0.27;
      c.position.set(lerp(M.x + sx * 0.11, tx, lift), lerp(ty, ly, lift), M.z + 0.05 + lift * 0.05); c.rotation.set(0, mine ? 0 : Math.PI, -sx * -0.5 * lift);
    });
    if (T > 7 && T < end - 4) this.arm(this.sx > 0 ? 0 : 1, -1.2 - lift * 0.75, 0.15);
    const glad = T > 8.4 && T < 9.6 || T > 11.4;
    this.happy.visible = glad; this.calmFace.visible = !glad;
    if (this.hit(8.1) || this.hit(11.1)) s.sound('slurp');
    if (this.hit(9.3)) { s.fx.hearts(M.x, M.y + 0.6, M.z, 2, 0.15); s.sound('giggle', 6, 0.6); }
    if (T > 6.4 && T < end - 3 && Math.floor(T * 1.6) !== Math.floor((T - f.dt) * 1.6)) s.fx.bubbles(M.x + 0.1, M.y + 0.36, M.z + 0.05, 1, 0.03);
    if (this.gift) {
      if (this.hit(12.4)) { this.chair = this.model('fu_mouse_chair'); s.sound('found'); }
      if (this.hit(12.8)) s.say('raton', SAY.mouseGift, 4.4);
      if (this.chair) { const c = this.k(12.4, 12.9), g = this.k(15.2, 15.9); this.chair.scale.setScalar(easeOutBack(c) * (1 - g * 0.9) * 0.9); this.chair.position.set(lerp(M.x, f.a.x, g), M.y + 0.42 + Math.sin(T * 2) * 0.03 + Math.sin(g * Math.PI) * 0.4, M.z + 0.08); this.chair.rotation.y = T * 1.3; this.chair.visible = g < 1; if (this.hit(15.9)) { s.sound('collect'); s.fx.sparkle(f.a.x, f.a.y + 0.4, f.a.z, 12, '#FFE27A'); } }
    }
    if (this.hit(end - 2.8) && f.a.speed < 0.2) f.a.critter.play('wave');
    if (this.hit(end - 0.3)) s.done('raton');
    return T < end;
  }
  override dispose(): void { this.leaf.rotation.y = 0; super.dispose(); }
}

/** Out of the last giant footprint: a complaint. */
export class CrabScene extends Scene {
  private crab: THREE.Group; private sign: THREE.Mesh;
  constructor(s: Stage, private p: { x: number; y: number; z: number }) {
    super(s);
    this.crab = new THREE.Group(); this.obj.add(this.crab);
    this.mesh('crab_sign', () => crabSign(), MAT.soft, this.crab);
    // the words on the board
    const c = document.createElement('canvas'); c.width = 512; c.height = 206;
    const x = c.getContext('2d')!; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#C4506A'; x.font = '800 76px "Baloo 2", "Nunito", system-ui, sans-serif';
    x.fillText('¡CUIDADO', 256, 62); x.fillText('CON LOS PIES!', 256, 146, 480);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const geo = new THREE.PlaneGeometry(0.69, 0.278), mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
    this.sign = new THREE.Mesh(geo, mat); this.sign.position.set(0.18, 0.72, 0.172); this.sign.rotation.z = -0.05; this.crab.add(this.sign);
    this.own.push(tex, geo, mat);
    this.shot = { x: p.x + 0.1, y: p.y + 0.4, z: p.z + 0.1, across: 4, tall: 4, yaw: 0, pitch: 0.42, range: 9 };
  }
  protected tick(f: Frame): boolean {
    const T = this.T, s = this.s, c = this.crab, P = this.p;
    // first the sand moves
    if (T < 1.1 && Math.floor(T * 6) !== Math.floor((T - f.dt) * 6)) { s.fx.puff(P.x + Math.sin(T * 20) * 0.15, P.y, P.z, '#F6D9A0'); s.sound('rustle', 3, 0.4); }
    const up = easeOutBack(this.k(1.15, 1.6)), down = easeInOut(this.k(6.0, 6.5)), stamp = Math.abs(Math.sin(T * 9)) * (T > 1.7 && T < 3.2 ? 0.09 : 0);
    if (this.hit(1.15)) { s.sound('popUp', -3); s.fx.puff(P.x, P.y, P.z, '#F6D9A0'); s.fx.crumbs(P.x, P.y + 0.1, P.z, 14, '#F0CB8C'); f.a.critter.play('surprise'); f.a.face(P.x, P.z); }
    if (this.hit(1.7)) s.say('cangrejo', SAY.crab, 3);
    if (this.hit(1.75) || this.hit(2.1) || this.hit(2.45)) s.sound('knock', 12, 0.5);
    c.visible = T > 1.15 && down < 1;
    c.position.set(P.x, P.y - 1.35 * (1 - up) - 1.35 * down + stamp, P.z); c.rotation.set(0, Math.sin(T * 2) * 0.12, Math.sin(T * 9) * (T > 1.7 && T < 3.2 ? 0.07 : 0.015)); c.scale.setScalar(1.25);
    if (this.hit(4.4)) { f.a.critter.play('nod'); }
    if (this.hit(6.0)) s.sound('bubble', 2);
    if (this.hit(6.4)) s.done('huella');
    return T < 6.7;
  }
}

/** Eight boots: Don Pulpo comes out whole, bows, and taps. */
export class OctopusScene extends Scene {
  private o = new Octopus();
  private at: THREE.Vector3; private from: THREE.Vector3;
  static DANCE = 32 * BEAT;
  constructor(s: Stage, f: Frame, water: { x: number; z: number }, private first: boolean) {
    super(s);
    this.obj.add(this.o.root); this.o.root.visible = false; this.own.push(this.o);
    const pier = PLACES.pier, y = f.isl.heightAt(pier.x, pier.z);
    // on the boards, two steps from the player, on the side with more room
    const side = f.a.z > 26.2 ? -1 : 1, z = Math.max(23.7, Math.min(28.5, f.a.z + side * 2.0));
    this.at = new THREE.Vector3(pier.x, y, z); this.from = new THREE.Vector3(water.x, -1.4, water.z);
    this.shot = { x: 0, y: y + 0.75, z: (z + f.a.z) / 2 + (z - f.a.z) * 0.08, across: 4.5, tall: 3.4, yaw: -1.0, pitch: 0.32, range: 10 };
    this.o.onTap = (foot, all) => { s.sound('tapToe', [0, 3, -2, 5, 2, -4, 7, 4][foot]!, all > 2 ? 1.15 : 0.8); if (all > 3) s.fx.puff(this.at.x, this.at.y, this.at.z); };
  }
  protected tick(f: Frame): boolean {
    const T = this.T, s = this.s, o = this.o, r = o.root, D = OctopusScene.DANCE, t1 = 4.6, t2 = t1 + D;
    // bubbles, a silence, and up
    if (T < 1.3 && Math.floor(T * 7) !== Math.floor((T - f.dt) * 7)) { s.fx.bubbles(this.from.x, 0.1, this.from.z, 3, 0.4); s.sound('bubble', Math.floor(T * 6) - 6, 0.6); }
    const up = this.k(1.7, 2.6);
    if (this.hit(1.7)) { r.visible = true; s.sound('splash'); s.fx.spray(this.from.x, 0.1, this.from.z, 34, 2, -100); f.a.critter.play('surprise'); }
    if (this.hit(2.6)) { s.sound('land'); for (let i = 0; i < 6; i++) s.fx.puff(this.at.x + Math.sin(i) * 0.7, this.at.y, this.at.z + Math.cos(i) * 0.6); s.fx.spray(this.at.x, this.at.y + 0.6, this.at.z, 14, 0.9, this.at.y); }
    const away = this.k(t2 + 3.4, t2 + 4.3);
    if (away <= 0) { r.position.lerpVectors(this.from, this.at, easeOut(up)); r.position.y += Math.sin(up * Math.PI) * 1.5; } else { r.position.lerpVectors(this.at, this.from, easeInOut(away)); r.position.y += Math.sin(away * Math.PI) * 1.5; }
    const sq = Math.sin(this.k(2.6, 2.95) * Math.PI);
    r.scale.set(1 + sq * 0.16, 1 - sq * 0.26, 1 + sq * 0.16);
    // three quarters to the player, three quarters to us
    r.rotation.y = -0.95 + angleDelta(-0.95, Math.atan2(f.a.x - this.at.x, f.a.z - this.at.z)) * 0.32;
    if (T > 2 && T < t2 + 3) f.a.faceYaw = Math.atan2(this.at.x - f.a.x, this.at.z - f.a.z) + 0.35;
    if (this.hit(3.0)) s.say('pulpo', this.first ? SAY.octopusBow : SAY.octopusHi, this.first ? 3.4 : 2.6);
    o.bow = Math.max(Math.sin(this.k(3.1, 4.4) * Math.PI), Math.sin(this.k(t2 + 0.15, t2 + 1.9) * Math.PI) * 1.1);
    const dance = T > t1 && T < t2 ? T - t1 : null;
    if (this.hit(t1 - 0.05)) s.sound('tapTune');
    if (dance !== null && dance > 2.8 && !f.a.critter.emoting && f.a.speed < 0.2 && !f.a.walking) f.a.critter.play('dance');
    if (this.hit(t2)) { f.a.critter.stop(); s.sound('unlock'); s.fx.burst('confetti', this.at.x, this.at.y + 1.2, this.at.z, this.at.y); }
    if (this.hit(t2 + 0.7)) f.a.critter.play('cheer');
    o.hello = Math.sin(this.k(t2 + 2, t2 + 3.5) * Math.PI) * 1.4;
    if (this.hit(t2 + 2.1)) f.a.critter.play('wave');
    if (this.hit(t2 + 4.2)) { s.sound('splash', -3); s.fx.spray(this.from.x, 0.1, this.from.z, 26, 1.7, -100); r.visible = false; s.done('pulpo'); }
    if (r.visible) o.update(f.dt, f.t, dance);
    return T < t2 + 4.8;
  }
}

/** The tentacle takes the boot: a present, a tug, and down with it. Then his thanks. */
export class BootScene extends Scene {
  private boot: THREE.Mesh; private p0: THREE.Vector3;
  constructor(s: Stage, private arm: WaterArm, private n: number, f: Frame) {
    super(s);
    this.boot = this.mesh(`boot${(n - 1) % 8}`, () => bootGeo(n - 1));
    this.p0 = new THREE.Vector3(f.a.x + Math.sign(arm.root.position.x - f.a.x) * 0.35, f.a.y + 0.62, f.a.z);
    this.boot.scale.setScalar(1.35);
  }
  /** Where the arm reaches (its own space) and how much: read by the world, which moves the arm. */
  reach = { k: 0, x: 0, y: 0, z: 0, down: 0 };
  protected tick(f: Frame): boolean {
    const T = this.T, s = this.s, A = this.arm.root.position, R = this.reach;
    if (this.hit(0.05)) { f.a.face(A.x, A.z); f.a.critter.play('push'); }
    const near = easeInOut(this.k(0.5, 1.1)), back = easeInOut(this.k(1.6, 2.2));
    R.k = near * (1 - back); R.x = this.p0.x - A.x; R.y = this.p0.y + 0.36; R.z = this.p0.z - A.z;
    if (this.hit(1.1)) { s.sound('bubble', -2); s.fx.sparkle(this.p0.x, this.p0.y + 0.2, this.p0.z, 5); }
    if (T < 1.15) this.boot.position.copy(this.p0);
    else this.boot.position.copy(this.arm.tip).add(A).add(_v.set(0, -0.36, 0));
    this.boot.rotation.set(0, 0.6, T > 1.15 ? Math.sin(T * 11) * 0.16 : 0);
    this.boot.scale.setScalar(1.35 * easeOutBack(this.k(0.05, 0.35)));
    // shows it to you, all proud
    if (this.hit(2.4)) s.say('tentaculo', SAY.bootThanks[this.n - 1]!, 3.9);
    if (this.hit(2.3)) { s.sound('chime', this.n); s.fx.hearts(A.x + 0.4, 1.4, A.z, 2, 0.2); }
    R.down = easeInOut(this.k(5.2, 5.8));
    if (this.hit(5.6)) { s.sound('splash', 2, 0.6); s.fx.spray(A.x, 0.05, A.z, 14, 1, -100); }
    this.boot.visible = R.down < 0.9;
    return T < 6.1;
  }
}

/** A double rainbow out of the sea, at the end of a pier, and a fish that has been waiting for one all its life. */
export class RainbowScene extends Scene {
  private big: THREE.Mesh; private small: THREE.Mesh; private g = new THREE.Group(); private fish: THREE.Mesh;
  static R = 5.2;
  constructor(s: Stage, end: { x: number; z: number; ox: number; oz: number }) {
    super(s);
    const far = 8.5, yaw = Math.atan2(-end.ox, -end.oz);
    this.g.position.set(end.x + end.ox * far, -0.05, end.z + end.oz * far); this.g.rotation.y = yaw; this.obj.add(this.g);
    this.big = rainbowMesh(RainbowScene.R, 0.95, this.own); this.small = rainbowMesh(RainbowScene.R - 1.55, 0.7, this.own, true); this.big.position.z = -0.4;
    this.g.add(this.big, this.small);
    this.fish = this.model('fish_koi', this.g); this.fish.visible = false;
    this.shot = { x: end.x + end.ox * 4.5, y: 2.5, z: end.z + end.oz * 4.5, across: 9.6, tall: 8.2, yaw, pitch: 0.13, range: 16 };
  }
  protected tick(f: Frame): boolean {
    const T = this.T, s = this.s, R = RainbowScene.R;
    if (T > 1.5 && T < 6 && !f.a.critter.emoting && f.a.speed < 0.2 && !f.a.walking) f.a.critter.play('dance');
    const foot = (k: number): THREE.Vector3 => this.g.localToWorld(_v.set(k * (R - 0.6), 0, 0));
    if (this.hit(1.4)) { s.sound('magic'); const p = foot(-1); s.fx.spray(p.x, 0.1, p.z, 24, 1.8, -100); }
    if (this.hit(3.6)) { const p = foot(1); s.fx.spray(p.x, 0.1, p.z, 20, 1.5, -100); }
    this.big.geometry.setDrawRange(0, Math.floor(easeInOut(this.k(1.4, 3.6)) * 48) * 36);
    this.small.geometry.setDrawRange(0, Math.floor(easeInOut(this.k(2.6, 4.4)) * 48) * 36);
    const fade = 1 - this.k(11.2, 12.4);
    (this.big.material as THREE.Material).opacity = 0.88 * fade; (this.small.material as THREE.Material).opacity = 0.8 * fade;
    // the fish: a jump to the top, a pause up there ("ooooh"), and wheee
    const fi = this.fish, r = R + 0.3, jump = this.k(5.0, 5.8), slide = this.k(6.9, 8.7), e = slide * slide * (1.4 - 0.4 * slide);
    fi.visible = T > 5 && slide < 1; fi.scale.setScalar(3.4);
    if (this.hit(5.0)) { const p = foot(-0.55); s.sound('splash'); s.fx.spray(p.x, 0.1, p.z, 18, 1.6, -100); }
    if (this.hit(6.9)) s.sound('slide');
    if (T <= 6.9) { const u = easeOut(jump); fi.position.set(lerp(-R * 0.55, -0.35, u), lerp(-0.3, r, u) + Math.sin(u * Math.PI) * 0.9, 0.05); fi.rotation.set(0, Math.PI, 0); fi.rotation.z = lerp(-0.9, 0, u) + (jump >= 1 ? Math.sin(T * 16) * 0.1 : 0); } else {
      const a = Math.PI / 2 - e * (Math.PI / 2 - 0.05) + 0.06 * (1 - e);
      fi.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.05); fi.rotation.set(0, Math.PI, 0); fi.rotation.z = Math.PI / 2 - a;
      if (slide < 1 && Math.floor(T * 14) !== Math.floor((T - f.dt) * 14)) { const p = this.g.localToWorld(_v.copy(fi.position)); s.fx.sparkle(p.x, p.y, p.z, 1); }
    }
    if (this.hit(8.7)) { const p = foot(1); s.sound('splash', 2); s.fx.spray(p.x, 0.1, p.z, 34, 2.1, -100); }
    if (this.hit(9.2)) { f.a.critter.play('cheer'); s.sound('star'); }
    if (this.hit(11.8)) s.done('arcoiris');
    return T < 12.5;
  }
}

// ───────────── Cayo Coral and Cumbre Estelar ─────────────

/** The shell leans over and tells you something it should not. */
export class ShellScene extends Scene {
  private rings: THREE.Mesh[] = []; private at: THREE.Vector3; private mat: THREE.MeshBasicMaterial;
  constructor(s: Stage, f: Frame, private text: string) {
    super(s);
    const q = PLACES.shell, y = f.isl.heightAt(q.x, q.z);
    this.at = new THREE.Vector3(q.x, y + 1.5, q.z + 0.6);
    this.mat = glass(0.85); this.own.push(this.mat);
    for (let i = 0; i < 4; i++) this.rings.push(this.mesh(`shell_ring${i}`, () => { const g = new Geo(); g.hoop(0.42, 0.028, { c: ['#FF9CC0', '#FFE27A', '#C9B4F4', '#A8DDF5'][i]! }, 28, 6, Math.PI * 0.8); return g; }, this.mat));
    this.shot = { x: (q.x + f.a.x) / 2, y: y + 1.35, z: (q.z + f.a.z) / 2 + 0.2, across: 5.4, tall: 4.4, yaw: 0, pitch: 0.36, range: 11 };
  }
  protected tick(f: Frame): boolean {
    const T = this.T, s = this.s;
    if (this.hit(0.05)) { f.a.face(PLACES.shell.x, PLACES.shell.z); f.a.critter.play('think'); s.sound('sea'); }
    if (this.hit(1.2)) s.say('concha', SAY.shell, 1.9);
    if (this.hit(3.2)) s.say('concha', this.text, 6.6);
    if (this.hit(1.2) || this.hit(3.2)) s.sound('whisper');
    const talk = T > 1.1 && T < 9.2;
    this.rings.forEach((m, i) => {
      const u = (T * 0.75 + i / 4) % 1;
      m.visible = talk;
      m.position.set(lerp(this.at.x, f.a.x, u * 0.72), lerp(this.at.y, f.a.y + 0.95, u * 0.72), lerp(this.at.z, f.a.z, u * 0.72));
      m.rotation.set(-0.5, 0, Math.PI * 0.6, 'YXZ'); m.scale.setScalar((0.35 + u * 0.85) * Math.sin(Math.min(1, u * 1.15) * Math.PI) ** 0.5);
    });
    if (this.hit(7)) f.a.critter.play('surprise');
    if (this.hit(9.6)) { s.sound('teehee', 0, 0.8); s.done('concha'); }
    return T < 10;
  }
}

/** He has been waiting for this since the first snow. `hat` and `arm` belong to the world (they are always there). */
export class SnowmanScene extends Scene {
  private bird: THREE.Mesh; private awake: THREE.Mesh;
  constructor(s: Stage, private hat: THREE.Object3D, private arm: THREE.Object3D, private at: { x: number; y: number; z: number; rot: number }) {
    super(s);
    this.bird = this.mesh('bird_zz', () => birdGeo(true)); this.awake = this.mesh('bird', () => birdGeo(false));
    this.shot = { x: at.x + 0.2, y: at.y + 1.0, z: at.z + 0.5, across: 3.8, tall: 3.3, yaw: at.rot * 0.5, pitch: 0.3, range: 8 };
  }
  protected tick(f: Frame): boolean {
    const T = this.T, s = this.s, A = this.at;
    // a wave he has been saving for a long time
    const up = easeOutBack(this.k(1.0, 1.4)), wv = T > 1.3 && T < 3 ? Math.sin((T - 1.3) * 11) * 0.32 : 0, tip = easeInOut(this.k(3.3, 3.8)), off = easeInOut(this.k(3.9, 4.6)), on = easeInOut(this.k(9.4, 10.2)), rest = easeInOut(this.k(10.4, 10.9));
    this.arm.rotation.z = (0.55 * up + wv) * (1 - rest) + (0.5 * tip) * (1 - rest);
    const k = off * (1 - on);
    this.hat.position.set(0.02 + k * 0.52, 1.375 + k * 0.2 + Math.sin(k * Math.PI) * 0.12, k * 0.05); this.hat.rotation.z = -0.12 - k * 0.55 + Math.sin(this.k(3.3, 3.8) * Math.PI) * 0.15;
    if (this.hit(1.0)) { s.sound('creak', 5, 0.7); f.a.face(A.x, A.z); }
    if (this.hit(1.3)) s.sound('chime');
    if (this.hit(3.9)) s.sound('popUp');
    // a bird, asleep; it opens its eyes, is as surprised as you are, sings and goes back to sleep
    const c = Math.cos(A.rot), sn = Math.sin(A.rot), show = T > 3.8 && T < 10.1, wake = T > 6.0 && T < 9.2, hop = T > 6.6 && T < 8.6 ? Math.abs(Math.sin((T - 6.6) * 7)) * 0.12 : 0;
    for (const [m, w] of [[this.bird, false], [this.awake, true]] as const) {
      m.visible = show && wake === w; m.position.set(A.x + c * 0.01, A.y + 1.425 + hop + Math.sin(T * 1.8) * 0.004, A.z - sn * 0.01); m.rotation.y = A.rot + (w ? Math.sin(T * 5) * 0.25 : 0.2);
      m.scale.setScalar(1.3 * (1 - 0.06 * Math.sin(T * 1.8)) * smoothstep(0, 0.2, off + 0.02));
    }
    if (this.hit(4.9)) f.a.critter.play('surprise');
    if (this.hit(6.0)) s.sound('chirp', -2, 0.7);
    if (this.hit(6.7) || this.hit(7.6)) { s.sound('chirp', T > 7 ? 3 : 0); s.fx.sparkle(A.x, A.y + 1.8, A.z, 4, '#A8DDF5'); }
    if (this.hit(8)) f.a.critter.play('cheer');
    if (this.hit(10.2)) s.sound('land', 5, 0.6);
    if (this.hit(10.9)) s.done('muneco');
    return T < 11.2;
  }
  override dispose(): void { this.arm.rotation.z = 0; this.hat.position.set(0.02, 1.375, 0); this.hat.rotation.z = -0.12; super.dispose(); }
}

/** Look up. */
export class StarsScene extends Scene {
  private stars: { m: THREE.Group; at: number; x: number; y: number; v: number; s: number }[] = [];
  private c: THREE.Vector3; private yaw: number; private x0: number; private z0: number;
  constructor(s: Stage, f: Frame, yaw: number) {
    super(s);
    this.yaw = yaw; this.x0 = f.a.x; this.z0 = f.a.z;
    // low behind the player's shoulders, looking up: a small one, a rail, and all of the sky
    this.shot = { x: f.a.x, y: f.a.y + 1.6, z: f.a.z, across: 1.5, tall: 3.3, yaw, pitch: -0.2, range: 14 };
    this.c = new THREE.Vector3(f.a.x - Math.sin(yaw) * 46, f.a.y + 9, f.a.z - Math.cos(yaw) * 46);
    const tail = glass(0.95, THREE.AdditiveBlending); this.own.push(tail);
    const n = s.calm ? 8 : 36, cs = ['#FFF3C4', '#CFE0FF', '#FFD9EC', '#FFE9A0'];
    const geos = cs.map(c => {
      // a comet: a bright head and a tail that fades
      const g = new THREE.BufferGeometry(), col = new THREE.Color(c);
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.16, 0, 0, -0.16, 0, -5.2, 0, 0, 0.16, 0, 0], 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute([col.r, col.g, col.b, 0.9, col.r, col.g, col.b, 0.9, col.r, col.g, col.b, 0, 1, 1, 1, 1], 4)); g.setIndex([0, 2, 1, 0, 1, 3]);
      this.own.push(g); return g;
    });
    for (let i = 0; i < n; i++) {
      const g = new THREE.Group(), tm = new THREE.Mesh(geos[i % 4], tail); tm.frustumCulled = false; g.add(tm);
      const h = this.mesh(`shoot${i % 4}`, () => { const q = new Geo(); q.star(0.42, 0.2, { c: cs[i % 4]!, glow: 1 }); return q; }, MAT.lit, g); h.scale.setScalar(0.55 + hash01(i) * 0.6);
      g.rotation.set(0, yaw, 0); g.visible = false; this.obj.add(g);
      this.stars.push({ m: g, at: i === 0 ? 1.8 : 2.9 + (i / n) * 6.2, x: (hash01(i + 5) - 0.42) * 23, y: 2 + hash01(i + 11) * 12, v: 10 + hash01(i + 2) * 9, s: 0.7 + hash01(i + 8) * 0.8 });
    }
  }
  protected tick(f: Frame): boolean {
    const T = this.T, s = this.s, cx = Math.cos(this.yaw), sx = Math.sin(this.yaw);
    for (const q of this.stars) {
      const u = (T - q.at) / (s.calm ? 2.4 : 1.5), on = u > 0 && u < 1;
      q.m.visible = on;
      if (!on) continue;
      const X = -q.x + (u - 0.5) * q.v, Y = q.y - u * q.v * 0.55; // down and to the right
      q.m.position.set(this.c.x + cx * X, this.c.y + Y, this.c.z - sx * X);
      q.m.children[0]!.rotation.z = -0.5; q.m.children[1]!.rotation.z = T * 5; q.m.scale.setScalar(q.s * Math.sin(u * Math.PI) ** 0.5);
    }
    if (this.hit(1.9)) s.sound('star', -5);
    if (T > 3 && T < 9.4 && Math.floor(T * 2.4) !== Math.floor((T - f.dt) * 2.4)) s.sound('lampNote', [12, 7, 9, 16, 14, 4][Math.floor(T * 2.4) % 6]!, 0.35);
    if (this.hit(4.4)) s.say('estrellas', SAY.star, 4);
    if (this.hit(10)) s.done('estrellas');
    if (Math.hypot(f.a.x - this.x0, f.a.z - this.z0) > 0.5) this.shot = null;
    return T < 11 && !(this.shot === null && T > 10);
  }
}
