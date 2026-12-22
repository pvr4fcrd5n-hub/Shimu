/**
 * La Rueda de la Fortuna in the world ('wheel' mode, docs/GAME_DESIGN.md §7c). The wheel itself is a prop
 * of the island (src/engine/models/wheel.ts) that turns by the clock; this scene only
 *   - seats the player, their pet and the siblings in its cabins, and says where the camera goes ('ride'),
 *   - plays the little show of a stage being built, with Castor on the spot ('show'),
 *   - lets the walking camera step back and look up near it, so the whole wheel can be seen.
 * Everything it moves goes back to its place when the mode ends.
 */
import * as THREE from 'three';
import { TAU, angleDelta, clamp01, damp, lerp, smoothstep } from '../kit/math';
import type { WheelCue, WheelSound } from '../api';
import type { Critter } from '../critter/rig';
import { RIDER_SIT } from '../models/rides';
import { WHEEL, cabinAt, cabinSwing, stageHeight, wheelAngle } from '../models/wheel';
import type { Actor } from './actor';
import type { Particles } from './fx';
import type { Island } from './island';
import type { PetFollower } from './pet';

export interface WheelFriend { kind: 'npc' | 'visitor'; id: string; name: string; actor: Actor; homeX: number; homeZ: number; homeYaw: number; wander: number; pet?: PetFollower }
interface View { x: number; y: number; z: number; yaw: number; pitch: number; across: number; tall: number; range: number }
interface Rider { actor: Actor; cabin: number; at: number; wave: number; pet?: PetFollower }

const PROP = 'town_wheel';
/** The building show: hammering, then the big cloud of dust, then a moment to look at it (s). */
const HAMMER = 2.9, HUSH = 0.45;
const DUST = ['#FFF3DC', '#FBE3C4', '#FFE9F0'];

export class WheelScene {
  /** 'ride' = up in a cabin; 'show' = watching a stage being built. */
  state: 'off' | 'ride' | 'show' = 'off';
  /** Where the rider's face is now (the night lantern stays with it). */
  readonly at = new THREE.Vector3();
  private o = new THREE.Vector3();
  private p = new THREE.Vector3();
  private riders: Rider[] = [];
  private me: Rider | null = null;
  private mePet: PetFollower | null = null;
  private time = 0;
  private t0 = 0;
  private turn0 = 0;
  private tops = 0;
  private lookYaw = 0;
  private stage = 0;
  private hits = 0;
  private built = false;
  private castor: { f: WheelFriend; x: number; z: number; yaw: number; wander: number } | null = null;
  private zoom = 0;

  constructor(private fx: Particles, private say: (what: WheelSound) => void) {}

  /** The wheel stands on this island: its middle, on the water. */
  private find(isl: Island | null): boolean {
    const q = isl?.props.find(r => r.def.id === PROP);
    if (!q) return false;
    this.o.set(q.x, q.y, q.z);
    return true;
  }

  /** It moves this character now (the world leaves it alone). */
  has(a: Actor): boolean { return this.state === 'ride' && this.riders.some(r => r.actor === a); }

  cue(cue: WheelCue, isl: Island, player: Actor, friends: WheelFriend[], follower: PetFollower | null, t: number): void {
    if (!this.find(isl)) return;
    if (cue.op === 'show') this.show(cue.stage, isl, player, friends);
    else this.board(player, friends, follower, t);
  }

  // ───────────── the show of a stage ─────────────

  private show(stage: number, isl: Island, player: Actor, friends: WheelFriend[]): void {
    this.state = 'show'; this.stage = stage; this.time = 0; this.hits = 0; this.built = false;
    player.cancel(false);
    // the player stands at the front of the stage, looking up
    const at = isl.nav.nearestOpen(this.o.x + 1.3, this.o.z + 2.0, 3);
    if (at && Math.hypot(player.x - at[0], player.z - at[1]) > 1.2) player.place(at[0], at[1], Math.PI, isl);
    player.face(this.o.x, this.o.z - 2);
    const f = friends.find(q => q.kind === 'npc' && q.id === 'castor');
    if (f && !this.castor) {
      this.castor = { f, x: f.homeX, z: f.homeZ, yaw: f.homeYaw, wander: f.wander };
      const c = isl.nav.nearestOpen(this.o.x - 1.5, this.o.z + 1.5, 3) ?? [this.o.x - 1.5, this.o.z + 1.5];
      f.homeX = c[0]; f.homeZ = c[1]; f.homeYaw = 0.35; f.wander = 0;
      f.actor.place(c[0], c[1], Math.PI * 0.86, isl);
      f.actor.critter.stop();
    }
  }

  /** A big soft ball of dust that swells and drifts up. */
  private dust(x: number, y: number, z: number, size: number, i: number): void {
    this.fx.one('puff', DUST[i % 3]!, { x, y, z, vx: (Math.random() - 0.5) * 1.6, vy: 0.3 + Math.random() * 0.7, vz: Math.random() * 0.8, grav: 0.15, drag: 1.6, max: 0.9 + Math.random() * 0.6, size: size * (0.75 + Math.random() * 0.5), grow: 0.25 });
  }

  private runShow(player: Actor): void {
    const x = this.o.x, z = this.o.z + WHEEL.z, y = WHEEL.deck, h = stageHeight(this.stage), k = this.castor?.f.actor.critter;
    if (this.time < HAMMER) {
      const due = Math.floor(this.time / 0.36);
      if (due >= this.hits) {
        this.hits = due + 1;
        this.say('hammer');
        if (k && !k.emoting) k.play('push');
        // dust and little sparks, climbing as the work does
        const up = y + (this.time / HAMMER) * h * 0.8;
        for (let i = 0; i < 5; i++) this.dust(x + (Math.random() - 0.5) * 6, y + (up - y) * Math.random() + 0.2, z + 0.6 + Math.random() * 0.8, 2.3, i);
        this.fx.sparkle(x + (Math.random() - 0.5) * 5, up, z + 0.8, 5);
      }
    } else if (!this.built && this.time > HAMMER + HUSH) {
      // the cloud is at its thickest: the new part is there when it clears
      this.built = true;
      this.say('built');
      const n = 40;
      for (let i = 0; i < n; i++) {
        const q = (i / n) * TAU, r = 1 + (i % 4) * 1.2;
        this.dust(x + Math.sin(q) * r, Math.min(h, y + 0.3 + (i % 5) * h * 0.2), z + 0.8 + (i % 3) * 0.4, 3.6, i);
      }
      for (let i = 0; i < 5; i++) this.fx.sparkle(x + (i - 2) * 1.7, y + h * (0.35 + (i % 3) * 0.25), z + 0.9, 12);
      this.fx.burst('confetti', x, y + 0.4, z + 2, y);
      player.critter.stop(); player.critter.play('cheer'); player.critter.happy = 1;
      if (k) { k.stop(); k.play('cheer'); k.happy = 1; }
      if (this.castor) this.castor.f.actor.faceYaw = 0.35;
    }
  }

  /** Castor goes back to his workshop once nobody is looking at him here. */
  private sendHome(isl: Island | null, player: Actor | null): void {
    const c = this.castor;
    if (!c || (player && Math.hypot(player.x - this.o.x, player.z - this.o.z) < 17)) return;
    c.f.homeX = c.x; c.f.homeZ = c.z; c.f.homeYaw = c.yaw; c.f.wander = c.wander;
    if (isl) c.f.actor.place(c.x, c.z, c.yaw, isl);
    this.castor = null;
  }
  /** Castor is needed here, whatever the time. */
  keeps(f: { actor: Actor }): boolean { return this.castor?.f.actor === f.actor; }

  // ───────────── the ride ─────────────

  private board(player: Actor, friends: WheelFriend[], follower: PetFollower | null, t: number): void {
    this.state = 'ride'; this.time = 0; this.t0 = t; this.tops = 0;
    // the cabin that is passing the stage now
    const a = wheelAngle(t), N = WHEEL.cabins;
    let mine = 0, near = 9;
    for (let i = 0; i < N; i++) { const d = Math.abs(angleDelta(0, a + (i / N) * TAU)); if (d < near) { near = d; mine = i; } }
    this.turn0 = angleDelta(0, a + (mine / N) * TAU);
    player.cancel(false); player.critter.stop();
    this.mePet = follower;
    this.me = { actor: player, cabin: mine, at: 0, wave: 2.4 };
    this.riders = [this.me];
    // brothers and sisters, in the cabins that are easiest to see from ours
    const seats = [1, N - 1, 2, N - 2, 3, N - 3, 4];
    friends.filter(f => f.kind === 'visitor').slice(0, seats.length).forEach((f, i) => {
      f.actor.cancel(false); f.actor.critter.stop();
      this.riders.push({ actor: f.actor, cabin: (mine + seats[i]!) % N, at: 0, wave: 1.5 + i * 1.3, pet: f.pet });
    });
  }

  /** How far round the player's cabin is since the ride began, in turns. */
  private turns(t: number): number { return (this.turn0 + ((t - this.t0) / WHEEL.turn) * TAU) / TAU; }

  /** A critter sitting in cabin `i`, `side` of the bench, turned to `yaw`. */
  private sit(c: Critter, i: number, t: number, side: number, yaw: number, size: number, w = 1, lift = 0): void {
    const a = wheelAngle(t), s = cabinSwing(i, t), R = c.ridePose, root = c.root;
    cabinAt(i, a, this.p).add(this.o);
    const sc = c.def.scale * c.scale * size;
    const x = this.p.x + Math.sin(s) * WHEEL.seat + side, y = this.p.y - WHEEL.seat + 0.02 + lift, z = this.p.z + 0.02;
    if (w >= 1) root.position.set(x, y, z);
    else root.position.set(lerp(root.position.x, x, w), lerp(root.position.y, y, w) + Math.sin(w * Math.PI) * 0.1, lerp(root.position.z, z, w));
    root.rotation.set(0, yaw, -s);
    root.scale.setScalar(sc);
    root.visible = true;
    R.w = w; R.hands = true; R.keys = RIDER_SIT;
    c.float = 0;
  }

  private runRide(dt: number, t: number): void {
    const me = this.me!;
    const u = this.turns(t), top = clamp01(0.5 - 0.5 * Math.cos(u * TAU));
    if (Math.floor(u + 0.5) > this.tops) { this.tops = Math.floor(u + 0.5); this.say('top'); }
    // looking out: slowly from side to side, more towards the island when it is up there
    this.lookYaw = lerp(0.1, 0.55, top) * (0.4 + 0.6 * Math.sin(t * 0.21)) - this.camYaw(u) * -0.35;
    const w = smoothstep(0, 0.7, this.time);
    for (const r of this.riders) {
      const a = r.actor, mine = r === me, pet = mine ? this.mePet : r.pet;
      if (a.ride) { a.ride.visible = false; }
      const yaw = mine ? this.lookYaw : Math.sin(t * 0.3 + r.cabin) * 0.3;
      const mix = mine ? w : 1;
      this.sit(a.critter, r.cabin, t, pet ? -0.2 : 0, yaw, 0.92, mix);
      a.critter.speed = 0;
      r.wave -= dt;
      if (r.wave <= 0) { r.wave = (mine ? 9 : 5) + Math.random() * 4; if (!a.critter.emoting) a.critter.play('wave'); }
      if (!mine) a.critter.lookAt(this.at);
      a.critter.happy = damp(a.critter.happy, mine ? 0.35 : 0.8, 2, dt);
      a.critter.update(dt, t);
      if (pet) {
        pet.bubble.group.visible = false;
        const c = pet.actor.critter;
        this.sit(c, r.cabin, t, 0.3, yaw - 0.25, 1, mix, 0.17); // (on a cushion: it is small and wants to see too)
        c.speed = 0;
        c.update(dt, t);
      }
      if (mine) this.at.copy(a.critter.root.position).setY(a.critter.root.position.y + 0.6);
    }
  }

  /** From in front at the bottom, round to the sea side at the top: the island opens behind the rider. */
  private camYaw(u: number): number {
    const v = u - Math.floor(u);
    // out during the first quarter, there all the way over the top, back in the last quarter
    return lerp(-0.22, -1.12, smoothstep(0.08, 0.4, v) * (1 - smoothstep(0.66, 0.96, v)));
  }

  view(t: number, portrait: boolean): View {
    if (this.state === 'show') {
      const h = stageHeight(this.stage), y = Math.max(1.5, h * 0.5 + 0.3), big = this.stage >= 2;
      return { x: this.o.x - (big ? 0 : 0.35), y, z: this.o.z, yaw: 0.16 + this.time * 0.012, pitch: big ? 0.16 : 0.34, across: big ? (portrait ? 9.6 : 11) : portrait ? 6.8 : 8.8, tall: big ? h + 2.2 : 5, range: 15 };
    }
    const u = this.turns(t), v = u - Math.floor(u), top = 0.5 - 0.5 * Math.cos(v * TAU);
    cabinAt(this.me?.cabin ?? 0, wheelAngle(t), this.p).add(this.o);
    return {
      x: this.p.x + 0.35 * top, y: this.p.y - 0.92 - 0.1 * top, z: this.p.z,
      yaw: this.camYaw(u), pitch: lerp(0.1, 0.27, smoothstep(0.15, 0.9, top)), across: portrait ? 2.9 : 5.4, tall: portrait ? 4.6 : 3.1, range: 12,
    };
  }

  /** The walking camera near the wheel: 0 = as everywhere, 1 = further back and looking up. */
  near(dt: number, isl: Island, player: Actor, stage: number, snap: boolean): number {
    const to = stage >= 2 && this.find(isl) ? 1 - smoothstep(3.6, 8.5, Math.hypot(player.x - this.o.x, player.z - (this.o.z + 1.5))) : 0;
    this.zoom = snap ? to : damp(this.zoom, to, 2.6, dt);
    return this.zoom;
  }

  /** After the island and its props have moved. */
  update(dt: number, t: number, isl: Island, player: Actor): void {
    if (this.state === 'off') { if (this.castor) this.sendHome(isl, player); return; }
    this.time += dt;
    if (this.state === 'show') this.runShow(player);
    else this.runRide(dt, t);
  }

  /** The mode ended: everybody down, where they were. */
  exit(isl: Island | null, player: Actor): void {
    if (this.state === 'off') return;
    const was = this.state;
    this.state = 'off';
    if (was === 'ride') {
      for (const r of this.riders) {
        r.actor.critter.ridePose.w = 0;
        r.actor.critter.stop();
        r.actor.critter.lookAt(null);
        r.pet?.actor.critter && (r.pet.actor.critter.ridePose.w = 0);
        if (r.actor.ride) r.actor.ride.visible = true;
        if (isl && r.actor !== player) { r.actor.place(r.actor.x, r.actor.z, r.actor.yaw, isl); r.pet?.place(r.actor, isl); }
      }
      if (isl) {
        const d = isl.nav.nearestOpen(this.o.x + 0.2, this.o.z + 1.7, 3);
        if (d) player.place(d[0], d[1], 0, isl);
        if (this.mePet) { this.mePet.actor.critter.ridePose.w = 0; this.mePet.place(player, isl); }
      }
    }
    this.riders = []; this.me = null; this.mePet = null;
  }

  /** The island is going away. */
  forget(): void { this.state = 'off'; this.riders = []; this.me = null; this.mePet = null; this.castor = null; this.zoom = 0; }
}
