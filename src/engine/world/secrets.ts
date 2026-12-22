/**
 * Secretos on the islands (words and places in src/data/secrets.ts, rules in src/core/secrets.ts, the
 * scenes in ./secretActs.ts). One object that the world owns:
 *
 *  - `set(look)`: what this player has found. `setIsland(isl)`: builds what this island hides and frees the rest.
 *  - `update(...)`: only while the player walks about ('explore'); any other mode ends a scene quietly.
 *    It notices by itself what discovers a secret: where the player is, their dance, wave or nap, their
 *    potion, the night. Things to press are told with `near` and come back through `play`.
 *  - `shot`: where the camera should look during a scene, as long as the player stays in it.
 *
 * Nothing far from the player is drawn or moved, and nothing at all is built on an island before it is needed.
 */
import * as THREE from 'three';
import type { SecretCue, SecretLook } from '../api';
import { DUCKS, PLACES, SAY, WISHES } from '../../data/secrets';
import { Geo } from '../kit/geo';
import { FX, MAT, softMaterial } from '../kit/material';
import { TAU, clamp01, damp, smoothstep } from '../kit/math';
import { buildModel } from '../models';
import { WING_AT, duckColors, duckWing, mirrored } from '../models/props/ducks';
import { bucketHat, moonFace, mouseDoor, twigArm } from '../models/props/secrets';
import type { Actor } from './actor';
import type { Particles } from './fx';
import type { Island } from './island';
import type { PotionFx } from './potion';
import { POND_Y } from './terrain';
import { WaterArm } from './octopus';
import {
  BigDuckScene, BootScene, CrabScene, DuckScene, FairyScene, FountainDance, KnockScene, MouseScene, OctopusScene, RainbowScene, SheepScene, ShellScene, SnowmanScene, StarsScene, WishScene,
  type DuckPuppet, type Frame, type Scene, type Shot, type Stage,
} from './secretActs';

/** A hidden duck is found from this near; it (and everything small) is drawn from this far. */
const FIND = 1.75, SHOW = 26;
/** Sizes: a duck on land, in the pond, and as big as a house. */
const DUCK_S = 0.62, POND_S = 0.5, BIG_S = 5.4;
/** The pond's ducks play a scale (semitones): do re mi fa sol la si do re mi fa sol. */
const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19];
const TINY = 0.75, GIANT = 1.45;
/** Seconds the fountain stays pink. */
const PINK = 45;
const _w = new THREE.Vector3(), _sphere = new THREE.Sphere(), _hit = new THREE.Vector3();
const night = (h: number): boolean => h >= 19.4 || h < 5.6;
const dist = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);

interface Duck extends DuckPuppet { id: string; i: number; body: THREE.Mesh; hop: number; hopT: number }

export class SecretsWorld implements Stage {
  readonly group = new THREE.Group();
  private isl: Island | null = null;
  private look: SecretLook | null = null;
  private scene: Scene | null = null;
  private home = { x: 0, z: 0 };
  private geos = new Map<string, THREE.BufferGeometry>();
  private near: Extract<SecretCue, { what: 'near' }>['id'] = null;
  private emote: string | null = null;
  private sat = 0;
  /** Discovered on this visit to the place: does not start again until the player goes away. */
  private spent = new Set<string>();
  /** The scene that is on: its name, whether it was already counted, and whether it only lingers (the HUD is back). */
  private act = { id: '', counted: false, quiet: false };
  // ducks
  private hidden: Duck[] = [];
  private pond: Duck[] = [];
  private big: THREE.Group | null = null; private bigHop = 0; private bigWait = 0;
  private halo: THREE.Sprite | null = null;
  // Isla Shimu
  private leaf: THREE.Mesh | null = null; private door = new THREE.Vector3(); private doorG: THREE.Group | null = null;
  private moon: { g: THREE.Group; faces: THREE.Mesh[]; rings: THREE.Mesh[]; taps: number; wait: number; t: number; shot: Shot | null } | null = null;
  private arm: WaterArm | null = null; private armK = 0; private armShy = 0; private asked = false; private answered = false; private helloT = 0; private helloBoot: THREE.Mesh | null = null;
  private pink = 0; private pinkWater: THREE.Mesh | null = null;
  private prints: { m: THREE.InstancedMesh; n: number; total: number; lx: number; lz: number; left: boolean; born: number[]; at: { x: number; y: number; z: number; yaw: number }[] } | null = null;
  private knocks = 0;
  /** Seconds a giant has been off the sand. */
  private inland = 0;
  // Cumbre Estelar
  private snow: { hat: THREE.Mesh; arm: THREE.Mesh; at: { x: number; y: number; z: number; rot: number } } | null = null;

  constructor(readonly fx: Particles, private emit: (c: SecretCue) => void) {}

  // ───────── what scenes use ─────────
  get calm(): boolean { return !!this.look?.calm; }
  seen(id: string): boolean { return !!this.look?.seen.includes(id); }
  say(who: string, text: string, hold: number): void { this.emit({ what: 'say', who, text, hold }); }
  sound(name: string, pitch = 0, gain = 1): void { this.emit({ what: 'sound', name, pitch, gain }); }
  done(id: string): void { this.act.counted = true; this.emit({ what: 'done', id }); }
  cue(c: { what: 'duck'; id: string } | { what: 'bigDuck' }): void {
    if (c.what === 'bigDuck' && this.look) this.look = { ...this.look, bigDuck: 'here' }; // (it arrives once, however late the save answers)
    this.emit(c);
  }
  geo(name: string, make: () => Geo): THREE.BufferGeometry {
    let g = this.geos.get(name);
    if (!g) this.geos.set(name, (g = make().build()));
    return g;
  }
  private mesh(name: string, make: () => Geo, into: THREE.Object3D, mat: THREE.Material = MAT.soft): THREE.Mesh {
    const m = new THREE.Mesh(this.geo(name, make), mat);
    m.castShadow = mat === MAT.soft; into.add(m);
    return m;
  }

  // ───────── building ─────────

  set(look: SecretLook | null): void {
    const before = this.look;
    this.look = look;
    if (!this.isl) return;
    if (!look !== !before || look?.ducks.join() !== before?.ducks.join()) this.buildDucks();
    if (!!this.big !== (look?.bigDuck !== 'none' && !!look && this.isl.def.id === 'shimu')) this.buildBig();
    if (this.big && !(this.scene instanceof BigDuckScene)) this.big.visible = look!.bigDuck === 'here';
  }

  setIsland(isl: Island | null): void {
    this.stop();
    this.clear();
    this.isl = isl;
    if (!isl) return;
    this.buildDucks(); this.buildBig();
    if (isl.def.id === 'shimu') {
      const d = PLACES.door, g = (this.doorG = new THREE.Group());
      this.door.set(d.x, isl.heightAt(d.x, d.z), d.z);
      g.position.copy(this.door); g.rotation.y = d.yaw; this.group.add(g);
      this.mesh('door_frame', () => mouseDoor('frame'), g);
      this.leaf = this.mesh('door_leaf', () => mouseDoor('leaf'), g); this.leaf.position.set(-0.18, 0, 0.065);
    }
    const sn = isl.def.props.find(p => p.model === 'snowman');
    if (sn) {
      const at = { x: sn.x, y: isl.heightAt(sn.x, sn.z) - 0.01, z: sn.z, rot: sn.rot ?? 0 }, g = new THREE.Group();
      g.position.set(at.x, at.y, at.z); g.rotation.y = at.rot; this.group.add(g);
      const hat = this.mesh('hat', () => bucketHat(), g), arm = this.mesh('twig', () => twigArm(), g);
      hat.position.set(0.02, 1.375, 0); hat.rotation.z = -0.12; arm.position.set(0.24, 0.92, 0.02);
      this.snow = { hat, arm, at };
    }
  }

  private makeDuck(id: string, i: number, size: number): Duck {
    const root = new THREE.Group(), body = new THREE.Mesh(this.geo(`duck_${id}`, () => { const m = buildModel(`duck_${id}`, { wings: false }, () => 0.4), g = new Geo(); if (m.soft) g.merge(m.soft); return g; }), MAT.soft);
    body.castShadow = true; root.add(body);
    const c = duckColors(id).body;
    const wings = [-1, 1].map(k => { const w = new THREE.Mesh(this.geo(`wing${c}${k}`, () => mirrored(duckWing(c), k)), MAT.soft); w.position.set(k * WING_AT[0], WING_AT[1], WING_AT[2]); root.add(w); return w; });
    root.scale.setScalar(size);
    this.group.add(root);
    return { id, i, root, body, size, hop: 0, hopT: 0, wing: (w, up) => { wings[w]!.rotation.z = (w ? 1 : -1) * up; } };
  }

  private buildDucks(): void {
    const isl = this.isl, look = this.look, flying = this.scene instanceof DuckScene ? this.scene.id : null;
    for (const d of [...this.hidden, ...this.pond]) d.root.parent?.remove(d.root);
    this.hidden = []; this.pond = [];
    if (!isl || !look) return;
    DUCKS.forEach((d, i) => {
      if (d.island === isl.def.id && !look.ducks.includes(d.id) && d.id !== flying) {
        const k = this.makeDuck(d.id, i, DUCK_S);
        k.root.position.set(d.x, isl.heightAt(d.x, d.z) + (d.y ?? 0) - 0.02, d.z); k.root.rotation.y = d.yaw; k.root.visible = false;
        this.hidden.push(k);
      }
      if (isl.def.id === PLACES.pond.island && look.ducks.includes(d.id)) this.pond.push(this.makeDuck(d.id, i, POND_S));
    });
  }

  private buildBig(): void {
    if (this.big) { this.group.remove(this.big); this.big = null; }
    if (this.halo) { this.group.remove(this.halo); (this.halo.material as THREE.SpriteMaterial).dispose(); this.halo = null; }
    if (!this.look || this.look.bigDuck === 'none' || this.isl?.def.id !== 'shimu') return;
    const g = (this.big = new THREE.Group());
    this.mesh('duck_big', () => { const m = buildModel('duck_big'), q = new Geo(); if (m.soft) q.merge(m.soft); return q; }, g, BIG_MAT).castShadow = true;
    // a ring of foam where it sits in the water
    const foam = this.mesh('big_foam', () => { const q = new Geo(); q.ring(0.405, 0.012, { at: [0, 0.115, 0], s: [1, 0.6, 1.2], c: '#F4FEFF' }, 48, 5); return q; }, g); foam.castShadow = false;
    g.scale.setScalar(BIG_S); g.visible = this.look.bigDuck === 'here';
    this.group.add(g);
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#FFC46E', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.halo.scale.setScalar(4.2); this.halo.visible = false; this.group.add(this.halo);
  }

  private clear(): void {
    for (const c of [...this.group.children]) this.group.remove(c);
    this.hidden = []; this.pond = []; this.big = null; this.leaf = null; this.doorG = null; this.snow = null;
    if (this.halo) { (this.halo.material as THREE.SpriteMaterial).dispose(); this.halo = null; }
    if (this.moon?.shot) this.moonShot(null);
    this.moon = null; this.arm?.dispose(); this.arm = null; this.armK = 0; this.asked = this.answered = false; this.helloBoot = null; this.helloT = 0;
    this.pinkWater = null; this.pink = 0;
    if (this.prints) { this.prints.m.geometry.dispose(); (this.prints.m.material as THREE.Material).dispose(); this.prints.m.dispose(); this.prints = null; }
    for (const g of this.geos.values()) g.dispose();
    this.geos.clear();
    this.spent.clear(); this.knocks = 0; this.sat = 0; this.bigWait = 0; this.emote = null;
    this.setNear(null);
  }

  dispose(): void { this.setIsland(null); }

  // ───────── scenes ─────────

  private start(id: string, s: Scene, f: { x: number; z: number }): void {
    this.stop();
    this.scene = s; this.home = { x: f.x, z: f.z };
    this.act = { id, counted: false, quiet: false };
    this.spent.add(id);
    this.group.add(s.obj);
    this.setNear(null);
    this.emit({ what: 'scene', on: true });
  }

  /** End the scene now (another screen opened, the island changes): quietly, and it can happen again. */
  stop(): void {
    if (this.moon?.taps) { this.moon.taps = 0; if (this.moon.shot) { this.moonShot(null); this.emit({ what: 'hush' }); } }
    this.later = null;
    const s = this.scene;
    if (!s) return;
    this.scene = null;
    s.dispose();
    this.emit({ what: 'hush' }); if (!this.act.quiet) this.emit({ what: 'scene', on: false });
    if (s instanceof DuckScene || s instanceof BigDuckScene) { this.buildDucks(); this.buildBig(); }
    // cut short: it may start again at once; already counted (a level-up card closed it): not until the player comes back
    if (!this.act.counted) { this.spent.delete(this.act.id); if (s instanceof KnockScene) this.knocks--; }
  }

  get busy(): boolean { return !!this.scene; }

  /** Where the camera looks, while the player stays in the scene. */
  get shot(): Shot | null { return this.scene?.shot ?? this.moon?.shot ?? null; }

  /** What a press or an answer starts (see `playSecret` in the API). */
  play(id: string, step: number, f: Frame): void {
    const isl = this.isl;
    if (!isl || !this.look || (this.scene && !(this.scene instanceof BootScene))) return;
    if (id === 'deseo' && isl.def.id === 'shimu') this.start(id, new WishScene(this, WISHES[step]?.id ?? 'pez', isl.heightAt(PLACES.fountain.x, PLACES.fountain.z), f), f.a);
    else if (id === 'concha' && isl.def.id === 'coral') this.start(id, new ShellScene(this, f, this.look.whisper ?? SAY.shellAll), f.a);
    else if (id === 'ocupado' && isl.def.id === 'bosque') {
      const prop = isl.def.props.find(p => p.model === 'mushroom_house');
      if (prop) { this.knocks = (this.knocks % 3) + 1; this.start(id, new KnockScene(this, this.knocks, f, prop), f.a); }
    } else if (id === 'raton' && isl.def.id === 'shimu') {
      if (f.potion.size < TINY && this.leaf) this.start(id, new MouseScene(this, this.leaf, this.door, f), f.a);
      else { f.a.face(this.door.x, this.door.z); f.a.critter.play('push'); this.sound('knock', 7); this.later = { t: 0.8, fn: () => this.say('puerta', SAY.noFit, 5) }; }
    } else if (id === 'pulpo' && isl.def.id === 'shimu' && this.arm) {
      this.answered = true;
      if (step > 0) this.start(id, new BootScene(this, this.arm, step, f), f.a);
      else { this.armShy = 1; this.say('tentaculo', SAY.bootLater, 2.4); this.sound('bubble', -5); this.setNear(null); }
    }
  }
  private later: { t: number; fn: () => void } | null = null;

  private setNear(id: typeof this.near): void { if (id !== this.near) { this.near = id; this.emit({ what: 'near', id }); } }

  // ───────── every frame ─────────

  /** `free` = the player is out walking and nothing else is going on; `shown` = the island is on the screen. */
  update(f: Frame & { hour: number }, free: boolean, shown: boolean): void {
    this.group.visible = shown;
    const isl = this.isl, look = this.look;
    if (!isl || !look || !shown) { if (this.scene) this.stop(); return; }
    const { a, t, dt } = f;
    f.night = night(f.hour);
    if (!free && this.moon?.taps) this.stop();
    if (this.later && (this.later.t -= dt) <= 0) { const l = this.later; this.later = null; if (free) l.fn(); }
    if (this.scene) {
      const s = this.scene;
      if (!free) this.stop();
      else {
        if (s.shot && dist(a, this.home) > 1.6) s.shot = null; // walked away: the camera goes along, the show goes on
        if (!s.run(f)) {
          if (s instanceof WishScene && s.kind === 'rosa') this.pink = PINK;
          this.scene = null; s.dispose(); if (!this.act.quiet) this.emit({ what: 'scene', on: false });
          if (s instanceof BootScene && look.boots >= 8) this.spent.delete('baile');
        } else if (s.lingers && !this.act.quiet) { this.act.quiet = true; this.emit({ what: 'scene', on: false }); }
        else if (s instanceof WishScene && s.kind === 'rosa' && s.T > 2) this.pink = PINK;
      }
    }
    this.drawDucks(f);
    const id = isl.def.id;
    if (id === 'shimu') { this.drawBig(f, free); this.drawMoon(f); this.drawArm(f, free); this.drawPink(f); this.drawPrints(f, free); if (this.doorG) this.doorG.visible = dist(a, this.door) < SHOW; }
    this.notice(f, free);
  }

  /** What the player is doing, and where. */
  private notice(f: Frame & { hour: number }, free: boolean): void {
    const isl = this.isl!, a = f.a, id = isl.def.id, em = a.critter.emoting;
    const began = em !== this.emote ? em : null;
    this.emote = em;
    const at = (p: { x: number; z: number; r: number }): boolean => dist(a, p) < p.r;
    this.sat = em === 'sit' && a.speed < 0.1 ? this.sat + f.dt : 0;
    // going away makes a place new again
    for (const [k, p] of [['raton', PLACES.door], ['borregos', PLACES.meadow], ['estrellas', PLACES.lookout], ['ocupado', PLACES.mushroom]] as const) if (this.spent.has(k) && dist(a, p) > p.r + 2.5 && !this.scene) { this.spent.delete(k); if (k === 'ocupado') this.knocks = 0; }
    if (!free || this.scene) { if (!this.scene) this.setNear(null); return; }
    const y0 = (p: { x: number; z: number }): number => isl.heightAt(p.x, p.z);

    // a duck, first of all
    for (const d of this.hidden) if (d.root.visible && dist(a, d.root.position) < FIND) { this.start('duck', new DuckScene(this, d.id, d, SCALE[d.i]!), a); return; }

    let near: typeof this.near = null;
    if (id === 'shimu') {
      if (began === 'dance' && this.rainbowAt(f)) return;
      if (began === 'dance' && at(PLACES.fountain)) { this.start('fuente', new FountainDance(this, y0(PLACES.fountain)), a); return; }
      if (began === 'dance' && at(PLACES.pier) && this.look!.boots >= 8 && this.seen('pulpo')) { this.start('baile', new OctopusScene(this, f, PLACES.octopus, false), a); return; }
      if (dist(a, this.door) < PLACES.door.r) {
        if (f.potion.size < TINY && !this.spent.has('raton') && a.speed < 1.5) { this.play('raton', 0, f); return; }
        near = 'raton';
      } else if (at(PLACES.fountain)) near = 'deseo';
    } else if (id === 'coral') {
      if (began === 'dance' && this.rainbowAt(f)) return;
      if (at(PLACES.shell)) near = 'concha';
    } else if (id === 'bosque') {
      if (began === 'dance' && at(PLACES.ring)) { this.start('hadas', new FairyScene(this, { x: PLACES.ring.x, z: PLACES.ring.z, y: y0(PLACES.ring) }), a); return; }
      if (this.sat > 6 && at(PLACES.meadow) && !this.spent.has('borregos')) { this.start('borregos', new SheepScene(this, f), a); return; }
      if (at(PLACES.mushroom)) near = 'ocupado';
    } else if (id === 'cumbre') {
      if (began === 'wave' && at(PLACES.snowman) && this.snow) { const s = this.snow; this.start('muneco', new SnowmanScene(this, s.hat, s.arm, s.at), a); return; }
      if (this.sat > 1.2 && f.night && at(PLACES.lookout) && !this.spent.has('estrellas')) { this.start('estrellas', new StarsScene(this, f, -0.3), a); return; }
    }
    if (this.near !== 'pulpo' || near) this.setNear(near);
  }

  /** At the end of a pier with the rainbow potion at work. */
  private rainbowAt(f: Frame): boolean {
    if (f.potion.effect !== 'rainbow') return false;
    for (const d of this.isl!.def.decks ?? []) {
      const c = Math.cos(d.rot ?? 0), s = Math.sin(d.rot ?? 0), half = d.d / 2;
      for (const k of [1, -1]) {
        const ex = d.x + s * half * k, ez = d.z + c * half * k;
        if (dist(f.a, { x: ex, z: ez }) > 2.9 || this.isl!.terrain.heightAt(ex + s * k * 1.5, ez + c * k * 1.5) > 0) continue;
        this.start('arcoiris', new RainbowScene(this, { x: ex, z: ez, ox: s * k, oz: c * k }), f.a);
        return true;
      }
    }
    return false;
  }

  private drawDucks({ a, t, dt }: Frame): void {
    for (const d of this.hidden) {
      if (this.scene instanceof DuckScene && this.scene.id === d.id) { if (this.scene.T < 4.4) d.root.visible = true; continue; }
      const near = dist(a, d.root.position);
      d.root.visible = near < SHOW;
      if (near >= SHOW) continue;
      // it breathes, and now and then it peeks to see whether somebody is coming
      const br = Math.sin(t * 2 + d.i) * 0.02, peek = smoothstep(0.92, 1, Math.sin(t * 0.7 + d.i * 1.7));
      d.root.scale.set(d.size * (1 + br), d.size * (1 - br + peek * 0.06), d.size * (1 + br));
      d.root.rotation.z = peek * 0.12; d.wing(0, 0.08); d.wing(1, 0.08 + peek * Math.abs(Math.sin(t * 12)) * 0.5);
    }
    const P = PLACES.pond, shown = dist(a, P) < SHOW;
    for (const d of this.pond) {
      d.root.visible = shown;
      if (!shown) continue;
      // two rounds that go opposite ways, each at its own pace
      const inner = d.i % 12 < 5, n = inner ? 5 : 7, k = inner ? d.i : d.i - 5, dir = inner ? 1 : -1, R = inner ? 1.05 : 2.02;
      const an = (k / n) * TAU + dir * t * (inner ? 0.13 : 0.075) + Math.sin(t * 0.3 + d.i) * 0.08, r = R + Math.sin(t * 0.5 + d.i * 2) * 0.13;
      d.hopT = Math.max(0, d.hopT - dt); const hop = Math.sin((1 - clamp01(d.hopT / 0.5)) * Math.PI) * (d.hopT > 0 ? 0.42 : 0);
      if (d.hop > 0 && d.hopT <= 0) { d.hop = 0; this.fx.spray(d.root.position.x, POND_Y, d.root.position.z, 6, 0.6, POND_Y); }
      d.root.position.set(P.x + Math.cos(an) * r, POND_Y - 0.06 + Math.sin(t * 1.9 + d.i * 1.3) * 0.02 + hop, P.z + Math.sin(an) * r * 0.94);
      d.root.rotation.set(Math.sin(t * 1.9 + d.i) * 0.05, dir > 0 ? -an : Math.PI - an, Math.sin(t * 1.4 + d.i) * 0.06);
      const fl = d.hopT > 0 ? 0.6 + Math.sin(t * 40) * 0.6 : 0.06; d.wing(0, fl); d.wing(1, fl);
    }
  }

  private drawBig(f: Frame, free: boolean): void {
    const g = this.big, look = this.look!, P = PLACES.bigDuck;
    if (!g) return;
    if (look.bigDuck === 'new' && !this.scene) {
      // home from wherever the last one was: a breath, and then the horizon
      g.visible = false;
      this.bigWait = free && f.a.speed < 1 ? this.bigWait + f.dt : 0;
      if (this.bigWait > 1.6) { this.bigWait = 0; this.start('big', new BigDuckScene(this, g, { x: P.x, y: BIG_AT, z: P.z, yaw: BIG_YAW }), f.a); }
    } else if (!(this.scene instanceof BigDuckScene)) {
      g.visible = true;
      this.bigHop = Math.max(0, this.bigHop - f.dt);
      const t = f.t, k = this.bigHop > 0 ? Math.sin(this.bigHop * 5) * this.bigHop * 0.4 : 0;
      g.position.set(P.x + Math.sin(t * 0.13) * 0.5, BIG_AT + Math.sin(t * 0.9) * 0.13 + k, P.z + Math.cos(t * 0.11) * 0.4);
      g.rotation.set(Math.sin(t * 0.9 + 1) * 0.03 + k * 0.1, BIG_YAW + Math.sin(t * 0.17) * 0.18, Math.sin(t * 0.7) * 0.035);
    }
    const h = this.halo;
    if (h) { h.visible = g.visible && FX.uGlow.value > 0.05; if (h.visible) { g.updateMatrixWorld(); h.position.copy(g.localToWorld(_w.set(0.13, 0.79, -0.32))); (h.material as THREE.SpriteMaterial).opacity = FX.uGlow.value * (0.62 + Math.sin(f.t * 2.3) * 0.06); } }
  }

  /** While she whispers, the camera comes close (and the HUD steps aside, as in any scene). */
  private moonShot(shot: Shot | null): void { const m = this.moon!; if (!!m.shot !== !!shot) this.emit({ what: 'scene', on: !!shot }); m.shot = shot; }

  private drawMoon(f: Frame): void {
    const P = PLACES.moon, on = f.night && dist(f.a, P) < SHOW + 4;
    if (!on) { if (this.moon) { this.moon.g.visible = false; this.moonShot(null); } return; }
    if (!this.moon) {
      const g = new THREE.Group(); g.position.set(P.x, 0.05, P.z); this.group.add(g);
      const mat = MAT.lit;
      const faces = (['sleep', 'peek', 'wink'] as const).map((s, i) => { const m = this.mesh(`moon_${s}`, () => moonFace(s), g, mat); m.scale.setScalar(1.12); m.visible = i === 0; m.castShadow = false; return m; });
      const rings = [0, 1, 2].map(() => { const m = this.mesh('moon_ring', () => { const q = new Geo(); q.ring(1, 0.018, { c: '#FFF3C4', glow: 0.8 }, 56, 4); return q; }, g, mat); m.castShadow = false; return m; });
      this.moon = { g, faces, rings, taps: 0, wait: 0, t: 9, shot: null };
    }
    const m = this.moon, t = f.t;
    m.g.visible = true;
    m.t += f.dt;
    m.g.position.y = 0.05 + Math.sin(t * 0.9) * 0.03; m.g.rotation.set(Math.sin(t * 0.8) * 0.035 + 0.1, Math.sin(t * 0.21) * 0.08, Math.sin(t * 0.67) * 0.04);
    // a tap wobbles her; three wake one eye
    const wob = m.t < 1 ? Math.sin(m.t * 20) * (1 - m.t) * 0.1 : 0;
    m.faces.forEach(q => { q.scale.set(1.12 * (1 + wob), 1.12, 1.12 * (1 - wob)); });
    m.rings.forEach((r, i) => { const u = m.t < 1.6 ? clamp01(m.t * 0.8 - i * 0.14) : (t * 0.16 + i / 3) % 1; r.scale.setScalar(1.15 + u * (m.t < 1.6 ? 1.5 : 0.55)); r.scale.y = Math.max(0.01, 1 - u); r.visible = u > 0 && u < 0.98; });
    if (m.shot && dist(f.a, this.home) > 1.6) this.moonShot(null);
    if (m.taps > 0 && (m.wait -= f.dt) < 0) { m.taps = 0; this.moonShot(null); } // (slow taps start again; there is no hurry: four seconds)
    if (m.taps === 3) {
      const T = 5.2 - m.wait, show = T < 1.0 ? 0 : T < 1.9 ? 1 : T < 4.6 ? 2 : 0;
      m.faces.forEach((q, i) => { q.visible = i === show; });
      const was = T - f.dt, hit = (x: number): boolean => was < x && T >= x;
      if (hit(0.5)) { this.home = { x: f.a.x, z: f.a.z }; this.moonShot({ x: (P.x * 2 + f.a.x) / 3, y: 0.2, z: P.z + 0.55, across: 5, tall: 4.6, yaw: 0, pitch: 0.72, range: 12 }); f.a.face(P.x, P.z); }
      if (hit(1.0)) this.sound('bubble', 5);
      if (hit(1.9)) this.sound('star', 0);
      if (hit(2.3)) this.say('luna', SAY.moon, 2.6);
      if (hit(4.9)) { this.done('luna'); m.taps = 0; this.moonShot(null); }
    } else m.faces.forEach((q, i) => { q.visible = i === 0; });
  }

  private drawPink(f: Frame): void {
    if (this.pink <= 0) { if (this.pinkWater) this.pinkWater.visible = false; return; }
    this.pink = Math.max(0, this.pink - f.dt);
    if (!this.pinkWater) {
      const y = this.isl!.heightAt(PLACES.fountain.x, PLACES.fountain.z), mat = softMaterial({ wrap: 0.6, selfGlow: 0.15, transparent: true, opacity: 0, depthWrite: false });
      this.pinkWater = this.mesh('pink_water', () => {
        const g = new Geo(); g.disc(1.5, { at: [0, 0.4, 0], c: '#FF9FC4' }, 40); g.disc(0.69, { at: [0, 1.585, 0], c: '#FFB3D1' }, 28);
        for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3, sx = Math.sin(a), cz = Math.cos(a); g.tube([[sx * 0.62, 1.565, cz * 0.62], [sx * 0.95, 1.41, cz * 0.95], [sx * 1.12, 0.41, cz * 1.12]], 0.043, { c: '#FFC7DD' }, 10, 7); }
        for (let i = 0; i < 6; i++) { const a = i * 1.1; g.heart(0.17, 0.03, { at: [Math.sin(a) * 1.0, 0.43, Math.cos(a) * 1.0], rot: [-Math.PI / 2, 0, a], c: '#FF6F9F' }); }
        return g;
      }, this.group, mat);
      this.pinkWater.castShadow = false; this.pinkWater.position.set(PLACES.fountain.x, y, PLACES.fountain.z);
    }
    const m = this.pinkWater.material as THREE.Material;
    this.pinkWater.visible = true; m.opacity = damp(m.opacity, Math.min(1, this.pink / 3) * 0.92, 2.5, f.dt);
  }

  /** A giant's feet in the sand, and who lives under it. */
  private drawPrints(f: Frame, free: boolean): void {
    const a = f.a, isl = this.isl!, giant = f.potion.size > GIANT;
    let P = this.prints;
    if (P) {
      const now = f.t;
      let any = false;
      for (let i = 0; i < P.n; i++) { const age = now - P.born[i]!, k = smoothstep(0, 0.12, age) * (1 - smoothstep(24, 30, age)), q = P.at[i]!; if (age < 30) any = true; _m.compose(_w.set(q.x, q.y, q.z), _q.setFromAxisAngle(_up, q.yaw), _s.setScalar(Math.max(0.001, k))); P.m.setMatrixAt(i, _m); }
      P.m.count = P.n; P.m.instanceMatrix.needsUpdate = true; P.m.visible = any;
    }
    if (!giant) this.spent.delete('huella');
    if (!giant || !free) { if (P) P.total = giant ? P.total : 0; return; }
    const kind = isl.terrain.kindAt(a.x, a.z);
    if (kind !== 'sand' && kind !== 'wet') { if ((this.inland += f.dt) > 4) this.spent.delete('huella'); return; } // (away from the beach and back: the crab has something to say again)
    this.inland = 0;
    if (!P) {
      const g = new Geo(), c = '#D8AE74';
      // a sole and four toes, as flat as sand allows
      g.ball(0.26, { at: [0, 0, -0.05], s: [0.82, 0.05, 1.12], c: { fn: (_p, n) => new THREE.Color(n.y > 0.8 ? '#D3A66B' : c) } }, 16);
      for (let i = 0; i < 4; i++) g.ball(0.078, { at: [-0.18 + i * 0.12, 0, 0.29 + Math.sin((i / 3) * Math.PI) * 0.07], s: [0.92, 0.12, 1.1], c: '#D3A66B' }, 9);
      const m = new THREE.InstancedMesh(g.build(), softMaterial({ wrap: 0.5, transparent: true, opacity: 0.85, depthWrite: false }), 24);
      m.frustumCulled = false; m.count = 0; this.group.add(m);
      P = this.prints = { m, n: 0, total: 0, lx: a.x, lz: a.z, left: false, born: [], at: [] };
    }
    const step = Math.hypot(a.x - P.lx, a.z - P.lz);
    if (step > 0.95) {
      const yaw = Math.atan2(a.x - P.lx, a.z - P.lz), side = P.left ? 0.21 : -0.21, i = P.total % 24;
      P.left = !P.left;
      if (step < 2.4) {
        const x = a.x + Math.cos(yaw) * side, z = a.z - Math.sin(yaw) * side;
        P.at[i] = { x, y: isl.heightAt(x, z) + 0.012, z, yaw }; P.born[i] = f.t; P.n = Math.max(P.n, i + 1); P.total++;
        this.sound('thud', P.left ? 0 : -2, 0.75); this.fx.puff(x, isl.heightAt(x, z), z, '#F6D9A0');
      }
      P.lx = a.x; P.lz = a.z;
    }
    if (!this.scene && !this.spent.has('huella') && P.total >= 6 && (a.speed < 1.2 || P.total >= 14)) {
      // out of the last one that the giant is not standing in the way of
      // or a palm hides from the camera (which looks north)
      const hides = (q: { x: number; z: number }): number => (dist(q, a) < 1.5 ? 2 : 0) + isl.def.props.filter(p => /palm|tree|umbrella|parasol|post/.test(p.model) && Math.abs(p.x - q.x) < 1.9 && p.z > q.z - 0.3 && p.z < q.z + 5.5).length;
      let k = P.total - 1;
      for (let i = 2; i <= Math.min(9, P.total); i++) if (hides(P.at[(P.total - i) % 24]!) < hides(P.at[k % 24]!)) k = P.total - i;
      const last = P.at[k % 24]!;
      P.total = 0;
      this.start('huella', new CrabScene(this, last), a);
    }
  }

  /** Who collects old boots under the pier. */
  private drawArm(f: Frame, free: boolean): void {
    const a = f.a, P = PLACES.pier, O = PLACES.octopus, look = this.look!, here = dist(a, P) < P.r, far = dist(a, P) > P.r + 3;
    const s = this.scene;
    if (far) { this.asked = this.answered = false; this.armShy = 0; this.helloT = 0; this.spent.delete('baile'); }
    // the eighth boot is on: he comes out whole (again, if the dance was cut short)
    if (here && free && !s && look.boots >= 8 && !this.seen('pulpo') && !this.spent.has('baile') && f.potion.effect !== 'rainbow' && a.speed < 1.5) { this.start('baile', new OctopusScene(this, f, O, true), a); }
    const boot = s instanceof BootScene ? s : null, dancing = s instanceof OctopusScene;
    const wants = look.hasBoot && look.boots < 8, friend = look.boots >= 8 && this.seen('pulpo');
    if (friend && here && free && !s) this.helloT += f.dt;
    const hello = friend && !dancing && this.helloT > 0.8 && this.helloT < 5.2;
    const up = !!boot || (!dancing && here && free && !s && ((wants && !this.answered) || hello)) ? 1 : 0;
    this.armK = up || this.armK > 0.02 ? lerpTo(this.armK, up, up ? 1.3 : 1.7, f.dt) : 0;
    if (!up && !this.armK) { if (this.arm) this.arm.root.visible = false; if (this.near === 'pulpo') this.setNear(null); return; }
    if (!this.arm) { this.arm = new WaterArm(); this.arm.root.position.set(O.x, 0, O.z); this.group.add(this.arm.root); }
    const A = this.arm;
    if (!A.root.visible || (up && this.armK < 0.03)) { // it chooses the side of the player
      A.root.position.set(O.x, 0, Math.max(24.6, Math.min(f.night ? 27.7 : 29.4, a.z - 0.35)));
      this.fx.spray(O.x, 0.05, A.root.position.z, 12, 1.1, -100); this.fx.bubbles(O.x, 0.1, A.root.position.z, 6, 0.3); this.sound('bubble', -4); this.sound('splash', 6, 0.35);
    }
    A.root.visible = true;
    const down = boot ? boot.reach.down : 0;
    A.update(f.t, this.armK * (1 - down), boot?.reach.k ?? 0, boot?.reach.x ?? 0, boot?.reach.y ?? 0, boot?.reach.z ?? 0, this.answered && !boot ? this.armShy : 0);
    if (hello || (this.helloBoot && this.helloBoot.visible && this.armK > 0.02)) {
      // an old friend: one boot in the air
      if (!this.helloBoot) { this.helloBoot = this.mesh('boot_hello', () => { const m = buildModel('sec_hello_boot'), g = new Geo(); if (m.soft) g.merge(m.soft); return g; }, A.root); this.helloBoot.scale.setScalar(1.25); }
      const b = this.helloBoot; b.visible = true; b.position.copy(A.tip); b.position.y -= 0.02; b.rotation.set(Math.PI, 0, 0.3 + Math.sin(f.t * 8) * 0.35);
      if (this.helloT > 1.7 && this.helloT - f.dt <= 1.7) { this.sound('chime', 3); a.critter.play('wave'); }
    } else if (this.helloBoot) this.helloBoot.visible = false;
    if (wants && !this.answered && !boot && this.armK > 0.9) {
      if (!this.asked) { this.asked = true; this.sound('bubble', -3); }
      this.setNear('pulpo');
    } else if (this.near === 'pulpo' && !boot && !(wants && here && !this.answered)) this.setNear(null);
    if (boot && down >= 1) this.answered = true;
  }

  // ───────── a finger ─────────

  /** A tap on something of ours (a duck of the pond, the Moon in the water, the Pato Enorme). */
  tap(ray: THREE.Ray): boolean {
    const isl = this.isl;
    if (!isl || !this.group.visible) return false;
    const hit = (x: number, y: number, z: number, r: number): number => { _sphere.center.set(x, y, z); _sphere.radius = r; return ray.intersectSphere(_sphere, _hit) ? _hit.distanceTo(ray.origin) : Infinity; };
    let best: Duck | null = null, bd = Infinity;
    for (const d of this.pond) if (d.root.visible) { const p = d.root.position, k = hit(p.x, p.y + 0.24, p.z, 0.42); if (k < bd) { bd = k; best = d; } }
    if (best) {
      best.hop = 1; best.hopT = 0.5;
      this.sound('quack', SCALE[best.i]!); this.fx.sparkle(best.root.position.x, best.root.position.y + 0.6, best.root.position.z, 4, '#FFF3C4');
      return true;
    }
    const m = this.moon;
    if (m?.g.visible && hit(m.g.position.x, 0.05, m.g.position.z, 1.45) < Infinity) {
      if (m.taps < 3 && (!this.scene || this.act.quiet)) {
        m.taps++; m.wait = m.taps === 3 ? 5.2 : 4; m.t = 0;
        this.sound('ripple', [0, 3, 7][m.taps - 1]!); this.fx.sparkle(m.g.position.x, 0.4, m.g.position.z, 6, '#FFF3C4');
      }
      return true;
    }
    if (this.big?.visible && !this.scene && hit(this.big.position.x, 2.4, this.big.position.z, 2.5) < Infinity) {
      this.bigHop = 1.4; this.sound('bigQuack'); this.fx.spray(this.big.position.x + 1.5, 0.1, this.big.position.z + 1.6, 16, 1.4, -100);
      return true;
    }
    return false;
  }
}

/** How high the Pato Enorme sits (its waterline), and which way it looks: at the beach. */
const BIG_AT = -0.62, BIG_YAW = 0.75;
/** Its rubber keeps a little light of its own, so that at night it is still a yellow duck. (One for ever, like MAT.) */
const BIG_MAT = softMaterial({ selfGlow: 0.2 });
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
const lerpTo = (v: number, to: number, speed: number, dt: number): number => (v < to ? Math.min(to, v + speed * dt) : Math.max(to, v - speed * dt));

let glowTex: THREE.Texture | null = null;
function glowTexture(): THREE.Texture {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.4, 'rgba(255,255,255,0.3)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return (glowTex = new THREE.CanvasTexture(c));
}
