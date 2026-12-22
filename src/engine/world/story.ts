/**
 * "El secreto del Faro" on the islands (docs/GAME_DESIGN.md): Bruma who flits away, the colours that wait or go
 * along with the player, the things to pick up, the drops of dew that show the way, the lamp of the Faro and its
 * light, and the scenes. The rules say what there is (`StoryShow`), the screen says when (`StoryCue`); the great
 * moments are played by ./storyMoments.ts.
 */
import * as THREE from 'three';
import type { NpcId, Vec2 } from '../../core/types';
import type { StoryCue, StoryShow, WorldEvents } from '../api';
import type { Feel, SparkId } from '../../data/campaign/types';
import { CAMPAIGN } from '../../data/campaign/chapters';
import { makeSprite, Ultra, type Cloud, type Sprite, type SpriteId } from '../story/sprite';
import { Beams, Halo, Lamp, Mist, Pools, Snore, Sweep, Wave } from '../story/glow';
import { FilmCamera, type Room } from '../story/film';
import { buildModel, modelObject } from '../models';
import { Geo, rng } from '../kit/geo';
import { FX, softMaterial } from '../kit/material';
import { clamp01, damp, easeInOut, smoothstep, TAU } from '../kit/math';
import { npcDef } from '../../data';
import { Actor } from './actor';
import type { Particles } from './fx';
import { modelBounds, type Island } from './island';
import { moment, setting, type Moment } from './storyMoments';
import { FARO, GLASSES, HER, Unseen } from './unseen';

type Emit = <K extends keyof WorldEvents>(ev: K, payload: WorldEvents[K]) => void;

/** How near before Bruma flits away; how near to pick a thing up; how near to use who waits; how high they float. */
const SHY = 2.7, PICK = 1.2, REACH = 2.1;
export const AIR = 1.05;
/** How far the light nobody sees reaches: round the player with the glasses on, and round her. */
const LENS = 5.4, HERS = 4;
/** Round the tower, every night, once she lives there; and her own place beside Bruma's. */
const HOME_LIGHT = 9.5, BESIDE: Vec2 = { x: -3.1, z: -16.45 };
/** How she goes about her cave: strolling, in a hurry, and how near is too near. */
const STROLL = 1.4, HURRY = 4.6, NEAR = 3;
export const SPARKS = CAMPAIGN.sparks;
/** Where Bruma lives once the story is over, and the lamp room of the Faro over the ground. */
const HOME: Vec2 = { x: -2.05, z: -16.7 };
const LAMP_Y = 7.7;

/** A friend, or a sibling's character, as the world keeps them. */
export interface Guest { kind: 'npc' | 'visitor'; id: string; actor: Actor; far?: boolean; homeX: number; homeZ: number; homeYaw: number }

/** The lamp of the Faro: the middle of its glass, and the ground under it. */
export interface Faro { x: number; y: number; z: number; g: number }

interface Here { x: number; y: number; z: number; reach: number; label: string; top: number; friend: null }
interface Thing { id: number; label: string; x: number; y: number; z: number; obj: THREE.Object3D; planted: boolean; glow: Halo; gone: number; size: number }

/** Somebody who floats: where they are, where they are going, and whether a moment has them by the hand. */
export class Floater {
  readonly at = new THREE.Vector3(); readonly to = new THREE.Vector3();
  rate = 4; held = false; snore = false;
  private placed = false; private zzz = 0;

  constructor(readonly s: Sprite, private group: THREE.Group, mist: Mist, private ground?: (x: number, z: number) => number) {
    group.add(s.root, ...s.lights);
    if ('mist' in s) (s as Sprite & { mist: Mist | null }).mist = mist;
  }
  go(x: number, y: number, z: number): void { this.to.set(x, y, z); if (!this.placed) this.put(x, y, z); }
  put(x: number, y: number, z: number): void { this.at.set(x, y, z); this.placed = true; }
  update(dt: number, t: number, look: { x: number; z: number }, cam: THREE.Vector3, floor: number, zzz: Snore): void {
    if (!this.held) this.at.set(damp(this.at.x, this.to.x, this.rate, dt), damp(this.at.y, this.to.y, this.rate, dt), damp(this.at.z, this.to.z, this.rate, dt));
    this.s.update(dt, t, this.at, look, cam, Math.max(0, floor));
    if (this.ground) this.s.settle(this.ground);
    if (this.snore && this.s.on && (this.zzz -= dt) <= 0) { this.zzz = 0.62; zzz.add(this.at.x + 0.2, this.at.y + this.s.size * 1.25, this.at.z); }
  }
  drop(): void { this.s.dispose(); }
}

export class StoryWorld {
  readonly group = new THREE.Group();
  readonly mist = new Mist();
  readonly zzz = new Snore();
  readonly cam = new FilmCamera();
  /** The light nobody sees: hers, the glasses', the Faro's. */
  readonly unseen = new Unseen(); private bloomsV = -1; private lensK = 0;
  isl: Island | null = null;
  player: Actor | null = null;
  /** The Faro of this island and what the story lights in it. */
  faro: Faro | null = null;
  lamp: Lamp | null = null; beams: Beams | null = null; private sweep: Sweep | null = null;
  /** How much of the mist is round the lamp; the seven beams opened over each other instead of all the way round. */
  ring = 0; ringTo = 0; fan = false;

  private show: StoryShow | null = null;
  along: Floater | null = null;
  private waits: { key: string; f: Floater; at: Vec2; next: number } | null = null;
  private flee: { key: string; f: Floater; at: Vec2[]; i: number; from: THREE.Vector3; k: number; span: number; seen: number; puff: number } | null = null;
  private things: Thing[] = [];
  /** Ultravioleta before anybody has seen her: up and down among the stones of her cave. */
  private haunt: { key: string; f: Floater; at: Vec2[]; i: number; wait: number; run: number } | null = null;
  /** And when she lives on Shimu: beside Bruma. */
  private neighbour: Floater | null = null;
  /** Whom a moment is about: the first place is theirs, even while it carries them by the hand. */
  lead: Floater | null = null;
  /** She has been beside the player already: the second time in the cave she goes. */
  met = false; gone = false;
  /** She has been seen: for the rest of the scene she is whole, whoever looks. */
  seen = false;
  /** A screen (what the words leave of it) taller than wide: some shots are others there. */
  upright = false;
  /** Who has spoken in this scene. */
  private voiced = new Set<string>();
  /** Her light where a moment wants it, instead of round her. */
  spot: { x: number; z: number; r: number; k: number } | null = null;
  /** The light of the Faro while the finale lasts: how far it has run over the island (0 = as every night). */
  tide = 0; private tideR = 0; private tideK = 0; private wave: Wave | null = null;
  private dustT = 0;
  /** Friends of other islands who came for a scene: they walk away when it ends. */
  private visitors: Guest[] = []; private exit: Vec2 | null = null;
  private drops: THREE.InstancedMesh; private pools = new Pools('#8FE0FF');
  private trailT = 0; private trailPts: [number, number, number][] = []; private trailK = 0; private glint = 0;
  /** Who floats in a scene, and where the scene stands. */
  readonly cast = new Map<SpriteId, Floater>();
  scene: { x: number; z: number; npc: NpcId | null } | null = null;
  private reels: Moment[] = [];
  /** Colours lit in this scene, before the rules have written them down. */
  private lit = new Set<number>();
  private skyAt = 21.4; private skyTo = 0; private skyK = 0; private skySpan = 1.5;
  private crowd: { seats: Map<Guest, Vec2>; look: THREE.Vector3; leaving: boolean; t: number; next: Map<Guest, number>; says: Guest | null } | null = null;
  private stepT = 0;

  constructor(readonly particles: Particles, readonly emit: Emit, readonly guests: () => readonly Guest[]) {
    // a drop lying on the ground, its point to the front: it says "this way"
    const g = new Geo();
    g.ball(0.085, { s: [1, 0.5, 1], c: { y: ['#58B4EE', '#DDF6FF'] } }, 12);
    g.cone(0.074, 0.15, { at: [0, -0.004, 0.092], rot: [Math.PI / 2, 0, 0], s: [1, 1, 0.5], c: { y: ['#79C6F3', '#E9FAFF'] } }, 12);
    g.ball(0.026, { at: [-0.03, 0.036, -0.012], s: [1, 0.5, 1.3], c: '#FFFFFF', glow: 0.8 }, 6);
    this.drops = new THREE.InstancedMesh(g.build(), softMaterial({ wrap: 0.6, selfGlow: 0.55 }), 10);
    this.drops.frustumCulled = false; this.drops.count = 0;
    this.group.add(this.pools.mesh, this.drops, this.mist.mesh, this.zzz.mesh, this.unseen.group);
  }

  setIsland(isl: Island | null): void {
    const show = this.show;
    this.clear();
    if (this.isl) this.isl.storyLamp = false;
    this.isl = isl; this.trailPts = []; this.unseen.clear(); this.unseen.blooms.dispose(); this.bloomsV = -1; this.lensK = 0;
    this.lamp?.dispose(); this.lamp = null; this.beams?.dispose(); this.beams = null; this.sweep?.dispose(); this.sweep = null; this.wave?.dispose(); this.wave = null; this.faro = null;
    const lh = isl?.def.props.find(p => p.model === 'lighthouse');
    if (isl && lh) {
      const g = isl.heightAt(lh.x, lh.z);
      this.faro = { x: lh.x, z: lh.z, g, y: g + LAMP_Y * (lh.s ?? 1) };
    }
    if (isl && show) this.set(show);
  }

  private clear(): void {
    this.endScene(true);
    this.along?.drop(); this.along = null;
    this.waits?.f.drop(); this.waits = null;
    this.flee?.f.drop(); this.flee = null;
    this.haunt?.f.drop(); this.haunt = null;
    this.neighbour?.drop(); this.neighbour = null;
    for (const g of this.visitors) this.dropVisitor(g);
    this.visitors = [];
    for (const t of this.things) this.dropThing(t);
    this.things = [];
    for (const f of this.cast.values()) f.drop();
    this.cast.clear();
    this.mist.clear(); this.zzz.clear();
    this.ring = this.ringTo = 0; this.fan = false;
    this.show = null;
  }
  private dropThing(t: Thing): void {
    this.group.remove(t.obj); t.glow.dispose();
    t.obj.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
  }

  private open(p: Vec2): Vec2 { const o = this.isl?.nav.nearestOpen(p.x, p.z, 4); return o ? { x: o[0], z: o[1] } : p; }
  float(id: SpriteId, size?: number): Floater { return new Floater(makeSprite(id, size), this.group, this.mist, (x, z) => this.floor(x, z)); }
  floor(x: number, z: number): number { return Math.max(0, this.isl?.heightAt(x, z) ?? 0); }

  set(show: StoryShow | null): void {
    const isl = this.isl;
    if (!show || !isl) { this.clear(); if (isl) isl.storyLamp = false; if (this.lamp) this.lamp.on = false; this.show = show; return; }
    if (show.along !== (this.along?.s.id ?? null)) {
      this.along?.drop(); this.along = null;
      if (show.along) this.along = this.float(show.along);
    }
    const w = show.waits ?? (show.over && isl.def.id === 'shimu' ? { who: 'bruma' as const, at: HOME } : null);
    const wKey = w ? `${w.who}:${w.at.x},${w.at.z}` : '';
    if (wKey !== (this.waits?.key ?? '')) {
      this.waits?.f.drop(); this.waits = null;
      if (w) this.waits = { key: wKey, f: this.float(w.who), at: this.open(w.at), next: 3 };
    }
    if (this.waits && 'dry' in this.waits.f.s) (this.waits.f.s as Cloud).dry = !!show.over;
    const f = show.flees;
    const fKey = f ? `${f.id}:${f.at.length}` : '';
    if (fKey !== (this.flee?.key ?? '')) {
      this.flee?.f.drop(); this.flee = null;
      if (f) {
        const b = this.float('bruma'); b.s.feel('sad');
        this.flee = { key: fKey, f: b, at: f.at.map(p => this.open(p)), i: 0, from: new THREE.Vector3(), k: 1, span: 1, seen: 0, puff: 0 };
      }
    }
    const h = show.haunts, hKey = h ? h.map(p => `${p.x},${p.z}`).join(' ') : '';
    if (hKey !== (this.haunt?.key ?? '')) {
      this.haunt?.f.drop(); this.haunt = null;
      if (h?.length) { const at = h.map(p => this.open(p)); this.haunt = { key: hKey, f: this.float('ultra'), at, i: 0, wait: 1, run: 0 }; this.haunt.f.put(at[0]!.x, isl.heightAt(at[0]!.x, at[0]!.z) + AIR, at[0]!.z); }
    }
    const beside = show.hidden && isl.def.id === 'shimu' && !show.along && this.waits?.f.s.id !== 'ultra';
    if (beside !== !!this.neighbour) { this.neighbour?.drop(); this.neighbour = beside ? this.float('ultra') : null; }
    const want = new Set(show.things.map(t => t.id));
    for (const t of this.things) if (!want.has(t.id) && !t.gone) t.gone = 0.001;
    for (const t of show.things) {
      if (this.things.some(q => q.id === t.id && !q.gone)) continue;
      const at = this.open(t.at), m = buildModel(t.model, {}, rng(7)), b = modelBounds(m), planted = t.model.includes('flower');
      const size = Math.max(b.max.x - b.min.x, b.max.y - b.min.y), obj = modelObject(m), k = (planted ? 0.86 : 0.62) / Math.max(0.05, size);
      obj.scale.setScalar(k);
      const glow = new Halo(planted ? '#BFD8FF' : '#FFE79A', true);
      this.group.add(obj, glow.mesh);
      this.things.push({ id: t.id, label: t.label, x: at.x, z: at.z, y: isl.heightAt(at.x, at.z), obj, planted, glow, gone: 0, size: k });
    }
    this.trailT = 0;
    if (this.faro) {
      const F = this.faro;
      if (!this.lamp) {
        this.lamp = new Lamp(SPARKS.map(s => s.colors[0]), SPARKS.map(s => s.colors[1]));
        this.lamp.group.position.set(F.x, F.y, F.z);
        this.lamp.set(show.lamp, true);
        this.beams = new Beams(); this.beams.mesh.position.set(F.x, F.y + 0.1, F.z);
        this.group.add(this.lamp.group, this.beams.mesh);
      }
      this.lamp.on = true; isl.storyLamp = true;
      this.lamp.set(show.lamp.map((b, i) => b || this.lit.has(i)));
    }
    this.show = show;
  }

  // ── what the player can use ──

  info(id: string): Here | null {
    const isl = this.isl; if (!isl) return null;
    const f = this.flee, w = this.waits;
    const at = f && id === 'bruma' && f.k >= 1 && f.i === f.at.length - 1 ? f.at[f.i]! : w && w.f.s.id === id ? w.at : null;
    if (!at) return null;
    const y = isl.heightAt(at.x, at.z);
    return { x: at.x, y, z: at.z, reach: REACH, label: id === 'ultra' ? CAMPAIGN.hidden.name : SPARKS.find(s => s.id === id)?.name ?? 'Bruma', top: y + AIR + 0.7, friend: null };
  }
  usable(): string[] { return [...(this.flee ? ['bruma'] : []), ...(this.waits ? [this.waits.f.s.id] : [])]; }

  // ── the scenes ──

  /** Whom the camera frames together with the player: the friend, or the point where the lights float. */
  stage(): { npc: NpcId } | Here | null {
    const c = this.scene, isl = this.isl;
    if (!c || !isl) return null;
    if (c.npc) return { npc: c.npc };
    const y = isl.heightAt(c.x, c.z);
    return { x: c.x, y, z: c.z, reach: REACH, label: '', top: y + 1.4, friend: null };
  }

  /** Whoever floats and goes by that name, wherever they are now. */
  who(id: SpriteId): Floater | null {
    const own = this.cast.get(id) ?? (this.along?.s.id === id ? this.along : this.waits?.f.s.id === id ? this.waits.f : this.flee?.f.s.id === id ? this.flee.f : null);
    if (own || id !== 'ultra') return own;
    // she is about: in her cave, or beside Bruma (only if the scene is there too)
    const f = this.haunt?.f ?? this.neighbour, c = this.scene;
    return f && !(this.haunt && this.seen) && (!c || Math.hypot(f.at.x - c.x, f.at.z - c.z) < 9) ? f : null;
  }
  join(id: SpriteId): Floater {
    const old = this.who(id);
    if (old) { if (this.cast.get(id) === old) old.s.on = true; return old; }
    // (on her island she is unseen until she is drawn, however far from here she had wandered)
    if (id === 'ultra' && this.haunt && !this.seen && this.scene && this.isl) {
      const h = this.haunt.f, c = this.scene;
      h.put(c.x, this.isl.heightAt(c.x, c.z) + AIR, c.z); h.held = false;
      return h;
    }
    const f = this.float(id);
    this.cast.set(id, f);
    return f;
  }

  cue(cue: StoryCue, p: Actor): void {
    const isl = this.isl; if (!isl) return;
    this.player = p;
    if (cue.op === 'open') {
      this.endScene();
      const at = cue.at;
      if (at && 'spot' in at) this.hopTo(at.spot, p, isl);
      const who = this.flee && this.info('bruma') ? this.flee.at[this.flee.i]! : this.waits && !this.show?.over && Math.hypot(this.waits.at.x - p.x, this.waits.at.z - p.z) < 5 ? this.waits.at : null;
      // beside the player, so that the Faro, the tree or the cauldron stays behind the two of them
      let q = who ?? (at && 'at' in at ? at.at : null);
      for (const [dx, dz] of [[1.45, 0.25], [-1.45, 0.25], [1.1, 0.9], [-1.1, 0.9]] as const) {
        if (q) break;
        const o = isl.nav.nearestOpen(p.x + dx, p.z + dz, 1.2);
        if (o && Math.hypot(o[0] - p.x, o[1] - p.z) > 1) q = { x: o[0], z: o[1] };
      }
      const dir = p.critter.root.rotation.y;
      q ??= { x: p.x + Math.sin(dir) * 1.5, z: p.z + Math.cos(dir) * 1.5 };
      this.scene = { x: q.x, z: q.z, npc: at && 'npc' in at ? at.npc : null };
      if (at && 'spot' in at) setting(this, at.spot);
      if (this.haunt) this.haunt.f.held = this.who('ultra') !== this.haunt.f; // (a scene somewhere else is none of her business)
      if (!this.scene.npc) p.face(this.scene.x, this.scene.z);
    } else if (cue.op === 'say') {
      const id = cue.who as SpriteId; this.voiced.add(id);
      if (!this.scene) return;
      if (id === 'lumi' || id === 'bruma' || id === 'ultra' || SPARKS.some(s => s.id === id)) {
        const inside = this.lit.has(SPARKS.findIndex(s => s.id === id)); // (at home in the lamp: only the voice comes out)
        if (!inside) { const f = this.join(id); f.s.feel(cue.feel); f.s.say(); if (cue.feel !== 'sleepy') f.snore = false; }
      }
      this.speaks(cue.who, cue.feel);
    } else if (cue.op === 'cue') {
      this.reels.push(moment(this, cue.cue, cue.spark ?? null));
    } else this.endScene();
  }

  /** The game of the crystals leaves the player behind them, on the way back: one hop, and they are in front of them. */
  private hop: { dx: number; dy: number; dz: number; t: number } | null = null;
  private hopTo(spot: string, p: Actor, isl: Island): void {
    const s = spot === 'la_chimes' ? isl.spots.find(q => q.def.id === spot) : undefined, to = s && isl.nav.nearestOpen(s.x - 0.7, s.z + 0.3, 1.2);
    if (!s || !to || Math.hypot(p.x - s.x, p.z - s.z) > 6 || Math.hypot(p.x - to[0], p.z - to[1]) < 1.3) return;
    this.hop = { dx: p.x - to[0], dy: p.y - isl.heightAt(to[0], to[1]), dz: p.z - to[1], t: 0 };
    p.place(to[0], to[1], 0, isl);
  }
  private updateHop(dt: number, p: Actor): void {
    const h = this.hop; if (!h) return;
    const k = clamp01((h.t += dt) / 0.6), e = 1 - easeInOut(k), r = p.critter.root.position;
    r.x += h.dx * e; r.z += h.dz * e; r.y += h.dy * e + Math.sin(k * Math.PI) * 1.2;
    if (k >= 1) { this.hop = null; p.critter.boing(0.22); this.particles.puff(p.x, p.y + 0.1, p.z, '#FFE9DC'); }
  }

  /** (the finale has its own pictures for each voice: ./storyMoments.ts) */
  speaks: (who: string, feel: Feel) => void = () => undefined;
  run(m: Moment): void { this.reels.push(m); }
  /** The colours that came to talk go back into the lamp: from now on they speak from inside. */
  indoors(): void {
    SPARKS.forEach((s, i) => { this.lit.add(i); const f = this.cast.get(s.id); if (f?.s.on) { f.s.on = false; this.particles.sparkle(f.at.x, f.at.y, f.at.z, 8, s.colors[0]); } });
  }
  light(i: number): void { if (i < 0) return; this.lit.add(i); this.lamp?.light(i); }

  /** Everybody lets go: the scene is over, or it was left in the middle. */
  private endScene(now = false): void {
    this.scene = null; this.reels = []; this.speaks = () => undefined; this.voiced.clear(); this.hop = null;
    this.seen = this.met = this.gone = false; this.lead = null; this.spot = null; this.tide = 0; this.wave?.stop();
    for (const f of this.cast.values()) { f.s.on = false; f.snore = false; f.held = true; }
    if (this.along) { this.along.held = false; this.along.s.on = true; this.along.s.big = 1; this.along.snore = false; }
    if (this.waits) this.waits.f.held = false;
    if (this.haunt) this.haunt.wait = 0.6;
    for (const f of [this.along, this.waits?.f, this.haunt?.f, this.neighbour]) if (f?.s instanceof Ultra) { f.s.byHand = false; f.s.big = 1; f.s.bob = 1; f.s.on = true; }
    if (this.flee) this.flee.f.held = false;
    this.lit.clear();
    if (this.show && this.lamp) { this.lamp.set(this.show.lamp); this.lamp.dim(0); }
    this.fan = false; this.sky(null, 2.2);
    if (now) { this.cam.cut(); this.skyK = 0; this.crowd = null; for (const g of this.visitors) this.dropVisitor(g); this.visitors = []; } else { this.cam.rest(1); this.leave(); }
  }

  // ── the hour: a scene may ask for the night ──

  sky(hour: number | null, span = 1.5): void { if (hour !== null) this.skyAt = hour; this.skyTo = hour === null ? 0 : 1; this.skySpan = span; }
  /** The hour as the story has it (`base` = what the clock says); null = it leaves it alone. */
  hour(base: number): number | null {
    if (this.skyK <= 0.0005) return null;
    return base >= this.skyAt || base <= 4.8 ? base : base + (this.skyAt - base) * easeInOut(this.skyK);
  }

  // ── everybody comes to see the light ──

  gather(seats: [string, number, number][], look: THREE.Vector3): void {
    const isl = this.isl, all = [...this.guests(), ...this.visitors]; if (!isl) return;
    const free = seats.slice(), at = new Map<Guest, Vec2>();
    const sit = (g: Guest, k: number): void => { const s = free.splice(k, 1)[0]; if (s) at.set(g, this.open({ x: s[1], z: s[2] })); };
    for (const g of all) { const k = free.findIndex(s => s[0] === g.id); if (k >= 0) sit(g, k); }
    for (const g of all) if (!at.has(g)) { const k = free.findIndex(s => s[0] === ''); if (k >= 0) sit(g, k); }
    for (const [g, s] of at) { g.actor.critter.stop(); g.actor.rideOff = true; g.actor.place(s.x, s.z, Math.atan2(look.x - s.x, look.z - s.z), isl); }
    this.crowd = { seats: at, look, leaving: false, t: 0, next: new Map(), says: null };
  }
  guest(id: string): Guest | null { return [...this.visitors, ...this.guests()].find(g => g.kind === 'npc' && g.id === id) ?? null; }
  /** A friend of another island comes for this scene, by balloon; when it ends they walk back to it. */
  invite(id: NpcId): void {
    const isl = this.isl, d = npcDef(id); if (!isl || !d || this.guest(id)) return;
    const actor = new Actor(d.avatar, d.outfit, 77), way = isl.spots.find(s => s.def.service === 'balloon') ?? isl.def.spawn;
    this.exit = this.open(way); actor.place(this.exit.x, this.exit.z, 0, isl);
    this.group.add(actor.critter.root);
    this.visitors.push({ kind: 'npc', id, actor, homeX: this.exit.x, homeZ: this.exit.z, homeYaw: 0, far: true });
  }
  private dropVisitor(g: Guest): void { g.actor.critter.root.parent?.remove(g.actor.critter.root); g.actor.dispose(); }
  /** They are not of this island: moved from here, and gone once nobody sees them. */
  private updateVisitors(dt: number, t: number, cam: THREE.Vector3): void {
    this.visitors = this.visitors.filter(g => {
      const a = g.actor, p = this.player, home = Math.hypot(a.x - g.homeX, a.z - g.homeZ) < 0.8;
      if (this.holds(g, false, dt, t) && !home) {
        if (!this.crowd?.leaving || this.cam.weight > 0.01) return true; // (and the walk begins once the game's camera is back)
        // out of the picture: behind the camera, to one side of it, or too far away to be seen going
        _p.set(a.x - cam.x, a.y - cam.y, a.z - cam.z);
        const far = p ? Math.hypot(a.x - p.x, a.z - p.z) : 99, ahead = p ? _p.x * (p.x - cam.x) + _p.z * (p.z - cam.z) : 0, side = p ? Math.abs(_p.x * (p.z - cam.z) - _p.z * (p.x - cam.x)) : 0;
        if (far < 15 && !(ahead < 0) && !(side > ahead * 1.3 && far > 8)) return true;
      }
      this.crowd?.seats.delete(g); this.dropVisitor(g); return false;
    });
  }
  cheer(emote: 'surprise' | 'cheer' | 'dance'): void { for (const g of this.crowd?.seats.keys() ?? []) this.crowd!.next.set(g, this.crowd!.t + (emote === 'surprise' ? 0 : Math.random() * 0.7)); this.mood = emote; }
  private mood: 'surprise' | 'cheer' | 'dance' = 'cheer';
  /** It is this friend's line: they turn round to say it. */
  turn(g: Guest | null): void { if (this.crowd) this.crowd.says = g; }
  private leave(): void {
    const c = this.crowd, isl = this.isl; if (!c || c.leaving || !isl) return;
    c.leaving = true; c.t = 0; c.says = null;
    for (const g of c.seats.keys()) c.next.set(g, 0.4 + Math.random() * 2.4);
  }
  /** A friend who is here for the light: moved from here, not by the island (`talking` = the player talks to them). */
  holds(g: Guest, talking: boolean, dt: number, t: number): boolean {
    const c = this.crowd, isl = this.isl;
    if (!c || !isl || !c.seats.has(g)) return false;
    const a = g.actor;
    const free = (): boolean => { c.seats.delete(g); if (!c.seats.size) this.crowd = null; return false; };
    if (c.leaving) {
      if (talking) { a.cancel(false); return free(); }
      const go = c.next.get(g) ?? 0;
      if (go >= 0 && c.t > go) {
        c.next.set(g, -1);
        const path = isl.nav.path(a.x, a.z, g.homeX, g.homeZ);
        if (!path) { a.place(g.homeX, g.homeZ, g.homeYaw, isl); return free(); }
        a.critter.stop(); a.critter.lookAt(null);
        a.follow(path, 2.3);
      } else if (go < 0 && (!a.walking || c.t > 30)) { a.cancel(false); a.faceYaw = g.homeYaw; return free(); }
    } else {
      const p = this.player;
      if (c.says === g && p) { a.face(p.x, p.z + 7); a.critter.lookAt(null); } else { a.face(c.look.x, c.look.z); a.critter.lookAt(c.look); }
      const n = c.next.get(g);
      if (n !== undefined && c.t > n && c.says !== g) { a.critter.play(c.t < 3 ? this.mood : (['cheer', 'dance', 'spin', 'wave'] as const)[Math.floor(Math.random() * 4)]!); c.next.set(g, c.t + 2.6 + Math.random() * 3.4); }
    }
    a.visible = a.rideOff = true;
    a.update(dt, t, isl);
    return true;
  }

  /** Where the camera is, and the time: for whoever a moment moves by itself. */
  readonly eye = new THREE.Vector3(); time = 0;
  /** Where the player looks during a moment (null = as usual). */
  gaze: THREE.Vector3 | null = null;

  // ── every frame ──

  update(dt: number, t: number, p: Actor, playing: boolean, cam: THREE.Vector3): void {
    const isl = this.isl; if (!isl) return;
    this.player = p; this.eye.copy(cam); this.time = t;
    this.updateHop(dt, p);
    this.skyK = clamp01(this.skyK + (this.skyTo ? dt : -dt) / this.skySpan);
    if (this.crowd) this.crowd.t += dt;
    if (!this.reels.length && !this.fan) this.gaze = null;
    // (a moment may start another one while it runs: that one is kept too)
    const now = this.reels; this.reels = [];
    const on = now.filter(m => !m.next(dt).done); this.reels = [...on, ...this.reels];
    this.mist.begin();
    this.seats(p, cam);
    if (this.along) this.updateAlong(this.along, dt, t, p, cam, isl);
    if (this.waits) this.updateWaits(this.waits, dt, t, p, playing, cam, isl);
    if (this.flee) this.updateFlee(this.flee, dt, t, p, playing, cam, isl);
    if (this.haunt) this.updateHaunt(this.haunt, dt, t, p, playing, cam, isl);
    if (this.neighbour) this.updateNeighbour(this.neighbour, dt, t, p, playing, cam, isl);
    this.updateVisitors(dt, t, cam);
    for (const [id, f] of this.cast) {
      this.dress(f);
      f.update(dt, t, p, cam, isl.heightAt(f.at.x, f.at.z), this.zzz);
      if (!f.s.on && f.s.k < 0.03 && !this.scene) { f.drop(); this.cast.delete(id); }
    }
    this.updateThings(dt, t, p, playing);
    this.updateTrail(dt, t, p, playing);
    this.updateLight(dt, t);
    this.updateUnseen(dt, t, p, cam, isl);
    this.mist.end(dt);
    this.zzz.update(dt, cam);
  }
  film(dt: number, room: Room): FilmCamera { this.upright = room.freeW < room.freeH; this.cam.update(dt, room); return this.cam; }

  /** Where each one floats in a scene: whoever it is about beside the player, Lumi over the middle, like the top of a triangle. */
  private seats(p: Actor, cam: THREE.Vector3): void {
    const c = this.scene, isl = this.isl; if (!c || !isl) return;
    // (Bruma lives at the Faro: a scene somewhere else is none of her business, unless she has something to say in it)
    const home = this.waits && this.show?.over && !this.show.waits ? this.waits : null, away = home && !this.voiced.has('bruma') && Math.hypot(home.at.x - c.x, home.at.z - c.z) > 9;
    const own = [this.along, away ? null : this.waits?.f, this.flee?.f, this.haunt && this.who('ultra') === this.haunt.f ? this.haunt.f : null].filter((f): f is Floater => !!f && !f.held && f !== this.along);
    const list = [...(this.along && !this.along.held ? [this.along] : []), ...own, ...this.cast.values()].filter(f => !f.held && f.s.on);
    list.sort((a, b) => Number(a.s.id === 'lumi') - Number(b.s.id === 'lumi'));
    if (this.lead?.held) list.unshift(this.lead);
    const friend = c.npc ? this.guest(c.npc)?.actor ?? null : null;
    const q = friend ?? c, dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
    const mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2, y = isl.heightAt(mx, mz);
    // a hand's breadth toward the camera, clear of the heads
    const vx = cam.x - mx, vz = cam.z - mz, v = Math.hypot(vx, vz) || 1, fx = (vx / v) * 0.2, fz = (vz / v) * 0.2;
    list.forEach((f, i) => {
      if (f.held) return;
      if (friend) {
        const s = list.length > 1 ? (i - (list.length - 1) / 2) * 0.78 : 0;
        f.go(mx + ux * s + fx, y + 1.62 - Math.abs(s) * 0.12, mz + uz * s + fz);
      } else if (i === 0) f.go(c.x, isl.heightAt(c.x, c.z) + AIR, c.z);
      else if (i === 1) f.go(mx - ux * 0.34 + fx, y + 1.74, mz - uz * 0.34 + fz);
      else f.go(c.x + ux * 0.62 + fx, y + 1.3 + (i - 2) * 0.2, c.z + uz * 0.62 + fz);
    });
  }

  private updateAlong(f: Floater, dt: number, t: number, p: Actor, cam: THREE.Vector3, isl: Island): void {
    if (!this.scene && !f.held) {
      // floats behind one shoulder, a little late in the turns
      const yaw = p.critter.root.rotation.y;
      f.rate = 4;
      f.go(p.x - Math.sin(yaw) * 0.75 + Math.cos(yaw) * 0.5, p.y + p.hover + 1.15, p.z - Math.cos(yaw) * 0.75 - Math.sin(yaw) * 0.5);
      if (Math.hypot(f.at.x - p.x, f.at.z - p.z) > 9) f.put(f.to.x, f.to.y, f.to.z);
      this.stepT -= dt;
      if (p.speed > 1 && this.stepT <= 0) {
        this.stepT = 0.2;
        const spark = SPARKS.find(s => s.id === f.s.id);
        if (spark) this.particles.sparkle(f.at.x, f.at.y - 0.1, f.at.z, 1, spark.colors[Math.random() < 0.5 ? 0 : 1]);
        else this.mist.add(f.at.x, f.at.y - 0.12, f.at.z, { size: 0.16, grow: 0.3, a: 0.5, life: 0.9 });
      }
    }
    const yaw = p.critter.root.rotation.y;
    this.dress(f);
    f.update(dt, t, this.scene ? p : { x: p.x + Math.sin(yaw) * 3, z: p.z + Math.cos(yaw) * 3 }, cam, isl.heightAt(f.at.x, f.at.z), this.zzz);
  }

  private updateWaits(w: NonNullable<StoryWorld['waits']>, dt: number, t: number, p: Actor, playing: boolean, cam: THREE.Vector3, isl: Island): void {
    if (!this.scene) {
      // whoever comes close gets a little room; and while the player talks to a friend here, up and out of the picture
      const dx = w.at.x - p.x, dz = w.at.z - p.z, d = Math.hypot(dx, dz), out = d < 1.35 ? 1.35 - d : 0, ux = d > 0.05 ? dx / d : -1, uz = d > 0.05 ? dz / d : 0;
      w.f.go(w.at.x + ux * out, isl.heightAt(w.at.x, w.at.z) + AIR + (playing || d > 9 ? 0 : 6.5), w.at.z + uz * out);
      const near = d < 3.4;
      if (playing && (w.next -= dt) <= 0) {
        w.next = 5 + Math.random() * 5;
        const own: Feel[] = this.show?.over ? (near ? ['happy', 'cheer', 'proud', 'happy'] : FX.uGlow.value > 0.6 ? ['happy', 'proud', 'sleepy'] : ['happy', 'think', 'cheer']) : near ? ['wow', 'shy'] : ['sad', 'shy'];
        w.f.s.feel(own[Math.floor(Math.random() * own.length)]!);
      }
    }
    this.dress(w.f);
    w.f.update(dt, t, p, cam, isl.heightAt(w.f.at.x, w.f.at.z), this.zzz);
  }

  // ── the one nobody sees ──

  /** How she is seen now: not at all in her cave, a line of light without the glasses, whole with them. */
  private dress(f: Floater): void {
    if (!(f.s instanceof Ultra)) return;
    const sees = this.seen || !!this.show?.sees;
    f.s.look = f === this.haunt?.f ? 'none' : sees ? 'whole' : f === this.neighbour ? 'none' : 'lines';
  }

  private updateHaunt(h: NonNullable<StoryWorld['haunt']>, dt: number, t: number, p: Actor, playing: boolean, cam: THREE.Vector3, isl: Island): void {
    const f = h.f, here = !this.gone && (!this.scene || this.who('ultra') === f);
    f.s.on = here;
    if (!this.scene) {
      f.held = true;
      const near = Math.hypot(p.x - f.at.x, p.z - f.at.z), q = h.at[h.i]!, dx = q.x - f.at.x, dz = q.z - f.at.z, d = Math.hypot(dx, dz);
      if (playing && near < NEAR && h.run <= 0 && here) {
        // caught walking about: she holds still an instant, and off to whichever point is farthest from the player
        h.wait = 0.45; h.run = 1; let best = -1;
        h.at.forEach((a, i) => { const away = Math.hypot(a.x - p.x, a.z - p.z); if (away > best) { best = away; h.i = i; } });
      }
      if (h.wait > 0) h.wait -= dt;
      else if (d < 0.12) {
        // a stop, to look at a stone or at whoever is there; now and then she turns back
        h.wait = 0.7 + Math.random() * 1.7; h.run = 0;
        h.i = (h.i + (Math.random() < 0.3 ? h.at.length - 1 : 1)) % h.at.length;
      } else {
        const v = Math.min(d, (h.run ? HURRY : STROLL) * dt);
        f.put(f.at.x + (dx / d) * v, damp(f.at.y, isl.heightAt(f.at.x, f.at.z) + AIR, 5, dt), f.at.z + (dz / d) * v);
      }
    }
    this.dress(f);
    f.update(dt, t, p, cam, isl.heightAt(f.at.x, f.at.z), this.zzz);
    if (here) this.dust(f, dt, (f.s as Ultra).talking ? 5 : 1.6);
  }

  private updateNeighbour(f: Floater, dt: number, t: number, p: Actor, playing: boolean, cam: THREE.Vector3, isl: Island): void {
    if (!f.held) {
      const b = this.scene && this.waits ? this.waits.f.to : null, far = Math.hypot(p.x - BESIDE.x, p.z - BESIDE.z);
      // when somebody comes to talk to Bruma she moves with her, on the side where the player is not
      if (b && Math.hypot(b.x - BESIDE.x, b.z - BESIDE.z) < 8) { const s = b.x < p.x ? -1 : 1; f.go(b.x + s * 0.92, isl.heightAt(b.x, b.z) + AIR - 0.05, b.z - 0.12); }
      else f.go(BESIDE.x, isl.heightAt(BESIDE.x, BESIDE.z) + AIR + (playing || this.scene || far > 9 ? 0 : 6.5), BESIDE.z);
    }
    this.dress(f);
    f.update(dt, t, p, cam, isl.heightAt(f.at.x, f.at.z), this.zzz);
    if ((f.s as Ultra).fill < 0.5) this.dust(f, dt, (f.s as Ultra).talking ? 5 : 1.6);
  }

  /** A few motes of violet dust go up where she is: all there is to see of her. */
  dust(f: Floater, dt: number, much = 1): void {
    if ((this.dustT -= dt * much) > 0) return;
    this.dustT = 0.2 + Math.random() * 0.16;
    const a = Math.random() * TAU, r = 0.1 + Math.random() * 0.34, y = this.floor(f.at.x, f.at.z);
    this.particles.one(Math.random() < 0.3 ? 'star' : 'puff', DUST[Math.floor(Math.random() * DUST.length)]!, {
      x: f.at.x + Math.sin(a) * r, y: y + 0.12 + Math.random() * 0.5, z: f.at.z + Math.cos(a) * r, vx: Math.sin(a) * 0.08, vy: 0.4 + Math.random() * 0.3, vz: Math.cos(a) * 0.08,
      grav: 0.02, drag: 0.5, flutter: 0.6, max: 1.5 + Math.random() * 0.9, size: 0.22 + Math.random() * 0.2, grow: 0.3, wy: 1.5,
    });
  }

  /** The light of the Faro runs over the whole island, from the tower outwards, in this many seconds. */
  flood(seconds: number): void {
    const F = this.faro, isl = this.isl; if (!F || !isl) return;
    this.wave ??= new Wave(F.x, F.z, isl.def.half * 1.55, (x, z) => isl.heightAt(x, z));
    if (!this.wave.mesh.parent) this.group.add(this.wave.mesh);
    this.tide = 0.001; this.wave.run(seconds);
  }

  private updateFlee(f: NonNullable<StoryWorld['flee']>, dt: number, t: number, p: Actor, playing: boolean, cam: THREE.Vector3, isl: Island): void {
    const q = f.at[f.i]!, y = isl.heightAt(q.x, q.z) + AIR, b = f.f;
    if (f.k < 1) {
      f.k = Math.min(1, f.k + dt / f.span);
      const e = easeInOut(f.k);
      b.held = true;
      b.at.set(f.from.x + (q.x - f.from.x) * e, f.from.y + (y - f.from.y) * e + Math.sin(e * Math.PI) * 1.8, f.from.z + (q.z - f.from.z) * e);
      if ((f.puff -= dt) <= 0) { f.puff = 0.045; this.mist.add(b.at.x, b.at.y - 0.05, b.at.z, { size: 0.26, grow: 0.34, a: 0.62, life: 1.25, vy: -0.04 }); }
      if (f.k >= 1) { b.held = false; this.mist.burst(q.x, y, q.z, 9, 0.3, 0.8); b.s.squeeze(0.8); b.s.feel(f.i === f.at.length - 1 ? 'shy' : 'sad'); }
    } else if (!this.scene) {
      b.go(q.x, y, q.z);
      if (playing && f.i < f.at.length - 1) {
        const was = f.seen;
        f.seen = Math.hypot(p.x - q.x, p.z - q.z) < SHY ? f.seen + dt : 0;
        if (f.seen && !was) b.s.feel('wow'); // she sees you…
        if (f.seen > 0.42) {
          f.from.copy(b.s.root.position); f.i++; f.k = 0; f.seen = 0; f.puff = 0;
          const n = f.at[f.i]!;
          f.span = Math.min(1.9, Math.max(0.9, Math.hypot(n.x - q.x, n.z - q.z) * 0.15));
          b.s.feel('shy'); b.s.squeeze(1);
          this.mist.burst(q.x, y, q.z, 14, 0.36, 1.1); // …and puff
          this.emit('storyHop', { left: f.at.length - 1 - f.i });
        }
      }
    }
    b.update(dt, t, f.k < 1 ? q : p, cam, isl.heightAt(b.at.x, b.at.z), this.zzz);
  }

  private updateThings(dt: number, t: number, p: Actor, playing: boolean): void {
    for (const q of this.things) {
      if (q.gone) {
        q.gone += dt * 2.4;
        const k = Math.max(0, 1 - q.gone);
        q.obj.position.y = q.y + 0.1 + (1 - k) * 1.15; q.obj.rotation.y += dt * 13;
        q.obj.scale.setScalar(q.size * (k < 0.5 ? k * 2 : 1 + (1 - k) * 0.6)); q.glow.set(1, 0);
        continue;
      }
      const beat = t * 1.5 + q.id * 1.9, ring = q.planted ? 0 : Math.max(0, Math.sin(beat * 2)) * Math.sin(t * 34);
      // the flower sways where it grows; the shell rings like a telephone, hopping a little
      q.obj.position.set(q.x, q.y + (q.planted ? 0 : 0.05 + Math.abs(ring) * 0.05), q.z);
      q.obj.rotation.set(q.planted ? Math.sin(t * 1.3 + q.id) * 0.05 : 0, (q.planted ? 0.3 : 0.1) * Math.sin(t * 0.7 + q.id * 2) - 0.2, q.planted ? Math.cos(t * 1.1 + q.id) * 0.06 : ring * 0.16);
      q.glow.mesh.position.set(q.x, q.y + 0.04, q.z);
      q.glow.set(0.95 + 0.12 * Math.sin(t * 2.6 + q.id), 0.42 + 0.14 * Math.sin(t * 2.6 + q.id) + FX.uGlow.value * 0.25, 0.25);
      if (playing && Math.hypot(p.x - q.x, p.z - q.z) < PICK) {
        q.gone = 0.001;
        this.particles.sparkle(q.x, q.y + 0.5, q.z, 14, '#A8DDF5');
        p.critter.boing(0.16); p.critter.happy = 1;
        this.emit('storyPick', { id: q.id });
      }
    }
    this.things = this.things.filter(q => { if (q.gone < 1) return true; this.dropThing(q); return false; });
    if ((this.glint -= dt) <= 0 && this.things.length) {
      this.glint = 0.5;
      const q = this.things[Math.floor(Math.random() * this.things.length)]!;
      if (!q.gone) this.particles.sparkle(q.x + (Math.random() - 0.5) * 0.4, q.y + 0.5, q.z + (Math.random() - 0.5) * 0.4, 1, q.planted ? '#D8E6FF' : '#FFE27A');
    }
  }

  /** A few drops of dew on the way to where the story goes on: a light runs along them, that way. */
  private updateTrail(dt: number, t: number, p: Actor, playing: boolean): void {
    const isl = this.isl!, to = playing ? this.show?.trail : null;
    this.trailT -= dt;
    if (this.trailT <= 0) {
      this.trailT = 0.6;
      const path = to && Math.hypot(to.x - p.x, to.z - p.z) > 3 ? isl.nav.path(p.x, p.z, to.x, to.z) : null;
      if (path) {
        this.trailPts = [];
        let x = p.x, z = p.z, left = 1.7;
        for (const [nx, nz] of path) {
          let d = Math.hypot(nx - x, nz - z);
          const yaw = Math.atan2(nx - x, nz - z);
          while (d >= left && this.trailPts.length < 8) { const k = left / d; x += (nx - x) * k; z += (nz - z) * k; d -= left; left = 1.2; this.trailPts.push([x, z, yaw]); }
          left -= d; x = nx; z = nz;
        }
      } else if (!to || Math.hypot(to.x - p.x, to.z - p.z) <= 3) this.trailT = 0.2;
    }
    this.trailK = damp(this.trailK, to && Math.hypot(to.x - p.x, to.z - p.z) > 3 ? 1 : 0, 6, dt);
    const n = this.trailPts.length;
    this.trailPts.forEach(([x, z, yaw], i) => {
      const run = Math.max(0, Math.sin(t * 4.2 - i * 0.72)), k = this.trailK * (0.95 + 0.55 * run * run) * smoothstep(n + 0.6, n - 2, i) * smoothstep(0.7, 1.6, Math.hypot(x - p.x, z - p.z));
      _q.setFromAxisAngle(UP, yaw);
      const y = isl.heightAt(x, z);
      this.drops.setMatrixAt(i, _m.compose(_p.set(x, y + 0.08 + 0.16 * run, z), _q, _s.setScalar(Math.max(0.0001, k * 1.75))));
      this.pools.put(i, x, y + 0.03, z, 0.5 + 0.16 * run, Math.min(1, k) * (0.5 + 0.5 * run));
    });
    this.drops.count = n; this.drops.visible = n > 0 && this.trailK > 0.02; this.pools.show(this.drops.visible ? n : 0);
    this.drops.instanceMatrix.needsUpdate = true;
  }

  /** The three lights nobody sees, and what they wake. */
  private updateUnseen(dt: number, t: number, p: Actor, cam: THREE.Vector3, isl: Island): void {
    const U = this.unseen;
    this.lensK = damp(this.lensK, this.show?.sees ? 1 : 0, 4, dt);
    U.put(GLASSES, p.x, p.z, LENS, this.lensK > 0.01 ? this.lensK : 0);
    if (this.bloomsV !== isl.bloomsV) { this.bloomsV = isl.bloomsV; U.blooms.set(isl.blooms); }
    // hers goes with her
    const her = [this.along, this.waits?.f, this.haunt?.f, this.cast.get('ultra'), this.neighbour].find((f): f is Floater => !!f && f.s instanceof Ultra && (f.s.on || f.s.k > 0.05)), s = this.spot;
    if (s) U.put(HER, s.x, s.z, s.r, s.k);
    else if (her) U.put(HER, her.s.root.position.x, her.s.root.position.z, HERS, (her.s as Ultra).light * clamp01(1.4 - Math.max(0, her.at.y - this.floor(her.at.x, her.at.z) - 1.6) * 0.5));
    else U.put(HER, 0, 0, 1, 0);
    // and the Faro's: as every night round the tower, or as far as the tide has come
    const F = this.faro;
    if (F) {
      const home = this.show?.hidden && this.isl?.def.id === 'shimu' ? smoothstep(0.3, 0.8, FX.uGlow.value) : 0;
      if (this.tide && this.wave) { this.wave.update(dt); this.tide = Math.max(0.001, this.wave.r); this.tideR = this.wave.r; this.tideK = 1; }
      else {
        this.wave?.update(dt);
        // when the scene is over the light goes back to the tower, like water
        this.tideR = damp(this.tideR, HOME_LIGHT, 1.1, dt); this.tideK = damp(this.tideK, home, home > this.tideK ? 1.5 : 1.1, dt);
      }
      U.put(FARO, F.x, F.z, Math.max(1, this.tideR), this.tideK > 0.01 ? this.tideK * (this.tide ? 1 : 0.93 + 0.07 * Math.sin(t * 1.3)) : 0);
    }
    U.update(dt, cam);
  }

  /** The lamp, the mist round it, and the seven beams going round over the island once the story is over. */
  private updateLight(dt: number, t: number): void {
    const F = this.faro, L = this.lamp, B = this.beams; if (!F || !L || !B) return;
    L.update(dt);
    const over = !!this.show?.over, night = smoothstep(0.25, 0.85, FX.uGlow.value);
    if (!this.fan) {
      this.ringTo = over ? 0.7 : 0;
      const wheel = B.around > 0.5;
      const want = over && wheel ? night * (0.24 + 0.14 * (this.isl?.lightLevel ?? 0.3)) : 0;
      B.k = damp(B.k, want, wheel ? 1.6 : 4, dt);
      if (!wheel && B.k < 0.01) { B.around = TAU / 7; B.above = 0; B.pitch = 0.06; B.twin = 0; B.length = 27; B.wide = 2.3; }
      B.turn += dt * 0.17;
    }
    B.update(dt);
    // on the ground under them, only for whoever walks the island: a scene has its own light
    if (over && !this.sweep && night > 0) { this.sweep = new Sweep(F.x, F.z, (x, z) => this.isl?.heightAt(x, z) ?? 0); this.group.add(this.sweep.mesh); }
    const W = this.sweep;
    if (W) { W.k = damp(W.k, over && !this.fan && !this.scene ? night * (0.42 + 0.14 * (this.isl?.lightLevel ?? 0.3)) : 0, 1.6, dt); W.turn = B.turn; W.update(); }
    this.ring = damp(this.ring, this.ringTo, 1.7, dt);
    if (this.ring > 0.02) for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU + t * 0.16 + Math.sin(i * 2.4) * 0.2, r = 1.5 + 0.3 * Math.sin(i * 1.7 + t * 0.4);
      this.mist.hold(F.x + Math.sin(a) * r, F.y - 0.42 + 0.34 * Math.sin(i * 2.9 + t * 0.5), F.z + Math.cos(a) * r, 0.62 + 0.16 * Math.sin(i * 3.7), 0.5 * this.ring, 0.13 * i);
    }
  }
}

const DUST = ['#B7A2FF', '#E4D9FF', '#8F78F2', '#FFC4EE'];
const UP = new THREE.Vector3(0, 1, 0);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

export type { SparkId };
