/**
 * Escondidas in the world: the island's friends at their hiding places, wiggling and giggling until
 * they are found, then hopping behind the player in a line, and the party at Miss Robin's base.
 *
 * The rules and the pace are the UI's (src/ui/screens/Hide.tsx). This class borrows the friends that
 * already live on the island: it remembers where each one was and `end()` puts everybody back there,
 * however the game ends.
 */
import * as THREE from 'three';
import type { NpcId } from '../../core/types';
import type { HideShow } from '../api';
import { TAU, clamp, clamp01, damp, dampAngle, easeInOut } from '../kit/math';
import type { Actor } from './actor';
import type { Particles } from './fx';
import type { Island } from './island';

/** A friend as the world keeps them (the part this game touches). */
export interface HideFriend { id: string; name: string; actor: Actor; homeX: number; homeZ: number; homeYaw: number; wander: number }

/** The line of found friends: how far the first one walks behind the player, and the step between friends (world units). */
const FIRST = 1.25, STEP = 0.92, PET_STEP = 0.75;
/** Breadcrumbs of the player's way: one every this many units, for the longest line. */
const CRUMB = 0.14, CRUMBS = 90;
/** Seconds of the jump out of the hiding place, and its height. */
const JUMP = 0.62, JUMP_UP = 1.15;
/** From how far a giggle is still heard (world units). */
const HEARD = 15;
/** The ring of friends at the party. */
const RING = 1.75;

type State = 'hidden' | 'jump' | 'joy' | 'line' | 'party';
interface Hider {
  def: HideShow['hiders'][number];
  friend: HideFriend;
  state: State;
  /** Seconds in this state. */
  t: number;
  /** Until the next wiggle, and how long this one still lasts. */
  next: number;
  wiggle: number;
  /** The jump: from here to there. */
  from: THREE.Vector3; to: THREE.Vector3;
  /** Place in the line, by order of being found. */
  order: number;
  /** Seconds this place still sparkles. */
  spark: number; sparkT: number;
  hop: number;
  /** How far it leans out of the hiding place now. */
  lean: number;
}

const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const _v = new THREE.Vector3();

export class HideGame {
  readonly hiders: Hider[] = [];
  private saved: { f: HideFriend; x: number; z: number; yaw: number; homeX: number; homeZ: number; homeYaw: number; wander: number }[] = [];
  private host: HideFriend | null = null;
  private seeking = false;
  private party = false;
  private found = 0;
  private trail: { x: number; z: number }[] = [];
  /** The stars that show the way to a place out of sight: points left to visit. */
  private guide: { pts: [number, number][]; i: number; t: number } | null = null;
  private readonly calm: boolean;

  constructor(
    private show: HideShow, friends: readonly HideFriend[], private isl: Island, private player: Actor, private particles: Particles,
    private onRustle: (id: NpcId, near: number) => void,
  ) {
    this.calm = !!show.calm;
    for (const h of show.hiders) {
      const f = friends.find(q => q.id === h.id);
      if (!f) continue;
      this.keep(f);
      const hid: Hider = { def: h, friend: f, state: 'hidden', t: 0, next: rand(1.2, 4), wiggle: 0, from: new THREE.Vector3(), to: new THREE.Vector3(), order: 0, spark: 0, sparkT: 0, hop: 0, lean: 0 };
      this.hiders.push(hid);
      this.hideAway(hid);
    }
    const host = friends.find(q => q.id === show.host.id);
    if (host) {
      this.keep(host);
      this.host = host;
      host.homeX = show.host.x; host.homeZ = show.host.z; host.homeYaw = show.host.face; host.wander = 0;
      host.actor.place(show.host.x, show.host.z, show.host.face, isl);
      host.actor.critter.stop();
    }
  }

  private keep(f: HideFriend): void {
    const a = f.actor;
    this.saved.push({ f, x: a.x, z: a.z, yaw: a.yaw, homeX: f.homeX, homeZ: f.homeZ, homeYaw: f.homeYaw, wander: f.wander });
  }

  private hideAway(h: Hider): void {
    const a = h.friend.actor, d = h.def, ground = this.isl.heightAt(d.x, d.z), fly = a.critter.def.hover;
    a.critter.stop(); a.critter.lookAt(null);
    a.place(d.x, d.z, d.face, null);
    a.faceYaw = null;
    a.y = d.y ?? ground + (d.up ?? 0);
    // somebody who flies hides close to the ground
    a.hover = fly ? -fly * a.critter.def.scale * 0.8 : 0;
    if (d.sit && !fly) a.critter.play('sit', { hold: true });
    a.update(0.001, 0, null);
  }

  /** The player opened their eyes: from now on the hidden ones wiggle and can be found. */
  seek(): void { this.seeking = true; for (const h of this.hiders) h.next = rand(1.5, 5); }

  /** Whether this friend is part of the game now (the world leaves them alone). */
  has(f: { actor: Actor }): boolean { return this.hiders.some(h => h.friend.actor === f.actor) || (this.party && this.host?.actor === f.actor); }

  /** The hidden friends that can be found now. */
  open(): Hider[] { return this.seeking && !this.party ? this.hiders.filter(h => h.state === 'hidden') : []; }
  get(id: string): Hider | undefined { return this.hiders.find(h => h.friend.id === id); }

  /** Found: out they jump, next to the player. */
  find(id: string): boolean {
    const h = this.get(id);
    if (!h || h.state !== 'hidden') return false;
    const a = h.friend.actor, p = this.player, isl = this.isl;
    this.burst(h, 1.5);
    this.particles.sparkle(a.x, a.y + 0.7, a.z, 14);
    a.critter.stop();
    // land beside the player, on the side they come from, never on top of anybody
    const base = Math.atan2(a.x - p.x, a.z - p.z);
    let to: [number, number] = [p.x, p.z];
    for (const off of [0, 0.7, -0.7, 1.3, -1.3, 2, -2, Math.PI]) {
      const x = p.x + Math.sin(base + off) * 1.05, z = p.z + Math.cos(base + off) * 1.05;
      if (isl.nav.free(x, z) && isl.nav.clear(p.x, p.z, x, z)) { to = [x, z]; break; }
    }
    h.from.set(a.x, a.y, a.z);
    h.to.set(to[0], isl.heightAt(to[0], to[1]), to[1]);
    h.state = 'jump'; h.t = 0; h.wiggle = 0; h.spark = 0;
    h.order = this.found++;
    if (this.guide && this.sparkling === h) this.guide = null;
    p.face(h.to.x, h.to.z);
    p.critter.lookAt(null);
    return true;
  }

  private sparkling: Hider | null = null;
  /** The place sparkles; when it is far away a string of stars also runs off toward it. */
  spark(id: string, ms: number): void {
    const h = this.get(id);
    if (!h || h.state !== 'hidden') return;
    h.spark = ms / 1000; h.sparkT = 0;
    this.sparkling = h;
    const p = this.player, path = this.isl.nav.path(p.x, p.z, h.def.x, h.def.z);
    if (!path || Math.hypot(h.def.x - p.x, h.def.z - p.z) < 4) { this.guide = null; return; }
    // the way there, in even steps
    const pts: [number, number][] = [];
    let x = p.x, z = p.z;
    for (const [qx, qz] of path) {
      const d = Math.hypot(qx - x, qz - z), n = Math.floor(d / 0.45);
      for (let i = 1; i <= n; i++) pts.push([x + ((qx - x) * i) / n, z + ((qz - z) * i) / n]);
      x = qx; z = qz;
    }
    this.guide = { pts, i: 2, t: 0 };
  }

  /** Everybody meets at the base, round the player. */
  gather(at: { x: number; z: number }): void {
    const isl = this.isl, p = this.player;
    this.party = true; this.seeking = false; this.guide = null;
    const spot = isl.nav.nearestOpen(at.x, at.z, 4) ?? [at.x, at.z];
    p.place(spot[0], spot[1], 0, isl);
    const all = [...this.hiders.map(h => h.friend), ...(this.host ? [this.host] : [])];
    // an arc open toward the camera, so nobody covers the player
    const n = all.length, open = n > 5 ? 1.15 : 1.7;
    all.forEach((f, i) => {
      const a = n === 1 ? Math.PI : open + ((TAU - open * 2) * i) / (n - 1);
      let x = p.x + Math.sin(a) * RING, z = p.z + Math.cos(a) * RING * 0.92;
      if (!isl.nav.free(x, z)) { const o = isl.nav.nearestOpen(x, z, 1.5); if (o) [x, z] = o; }
      const act = f.actor;
      act.hover = 0; act.glide = false;
      act.critter.stop();
      act.place(x, z, Math.atan2(p.x - x, p.z - z) * 0.35, isl);
      act.faceYaw = Math.atan2(p.x - x, p.z + 1.6 - z);
      const h = this.hiders.find(q => q.friend === f);
      if (h) { h.state = 'party'; h.t = -i * 0.12; }
      this.hostT = -n * 0.12;
    });
    p.critter.play('cheer');
  }
  private hostT = 0;

  update(dt: number, t: number): void {
    const p = this.player, isl = this.isl;
    this.crumb();
    for (const h of this.hiders) {
      const a = h.friend.actor;
      h.t += dt;
      a.critter.root.visible = true;
      if (h.state === 'hidden') this.updateHidden(h, dt, t);
      else if (h.state === 'jump') {
        const k = clamp01(h.t / JUMP), e = easeInOut(k);
        a.x = h.from.x + (h.to.x - h.from.x) * e; a.z = h.from.z + (h.to.z - h.from.z) * e;
        a.y = h.from.y + (h.to.y - h.from.y) * e + Math.sin(k * Math.PI) * JUMP_UP;
        a.hover = damp(a.hover, 0, 8, dt);
        a.yaw = dampAngle(a.yaw, Math.atan2(p.x - h.to.x, p.z - h.to.z), 12, dt);
        a.update(dt, t, null);
        if (k >= 1) {
          h.state = 'joy'; h.t = 0;
          a.place(h.to.x, h.to.z, a.yaw, isl);
          a.hover = 0;
          a.critter.boing(0.2); a.critter.play('cheer');
          this.particles.puff(a.x, a.y, a.z);
          this.particles.hearts(a.x, a.y + 0.9, a.z, 2);
        }
      } else if (h.state === 'joy') {
        a.face(p.x, p.z); a.critter.lookAt(this.head(p));
        a.critter.happy = 1;
        a.update(dt, t, isl);
        if (h.t > 1.5 || (h.t > 0.5 && Math.hypot(p.x - a.x, p.z - a.z) > 1.8)) { h.state = 'line'; h.t = 0; }
      } else if (h.state === 'line') this.updateLine(h, dt, t);
      else this.dance(a, h.t, h.order, dt, t);
    }
    if (this.party && this.host) { this.hostT += dt; this.dance(this.host.actor, this.hostT, 3, dt, t); }
    if (this.guide) this.updateGuide(dt);
  }

  private head(a: Actor): THREE.Vector3 { return _v.set(a.x, a.y + 0.66 * a.critter.def.scale, a.z); }

  /** What flies about the hiding place. */
  private burst(h: Hider, k: number): void {
    const a = h.friend.actor, fx = h.def.fx, P = this.particles, floor = this.isl.heightAt(h.def.x, h.def.z);
    const y = a.y + 0.75;
    if (fx === 'splash') P.spray(a.x, a.y + 0.3, a.z, Math.round(7 * k), 0.8);
    else if (fx === 'leaves') { if (this.calm) P.crumbs(a.x, y, a.z, 4, '#8FDC98'); else P.leaves(a.x, y, a.z, floor); }
    else P.crumbs(a.x, y - 0.2, a.z, Math.round(6 * k), fx === 'sand' ? '#F6DFAE' : '#FFF1D0');
  }

  private updateHidden(h: Hider, dt: number, t: number): void {
    const a = h.friend.actor, p = this.player, d = Math.hypot(p.x - h.def.x, p.z - h.def.z);
    // it peeks at whoever comes near, trying not to laugh
    a.critter.lookAt(d < 6 && this.seeking ? this.head(p) : null);
    a.critter.happy = damp(a.critter.happy, h.wiggle > 0 || d < 3 ? 1 : 0, 6, dt);
    if (this.seeking) {
      h.next -= dt;
      if (h.next <= 0) {
        const [w0, w1] = this.show.wiggleS;
        h.next = rand(w0, w1);
        h.wiggle = 0.75;
        a.critter.boing(this.calm ? 0.06 : 0.17);
        if (!h.def.sit && !this.calm) a.critter.play('hop');
        this.burst(h, 1);
        const prop = h.def.prop ? this.isl.props.find(q => q.def.id === h.def.prop) : null;
        if (prop && !this.calm) prop.wobble = Math.max(prop.wobble, 0.75);
        if (d < HEARD) this.onRustle(h.friend.id, clamp(1 - (d - 1.5) / (HEARD - 1.5), 0.06, 1));
      }
    }
    let jx = 0;
    if (h.wiggle > 0) { h.wiggle = Math.max(0, h.wiggle - dt); jx = Math.sin(h.wiggle * 34) * 0.07 * Math.min(1, h.wiggle * 3) * (this.calm ? 0.35 : 1); }
    // whoever is behind something leans out for a look
    h.lean = damp(h.lean, h.wiggle > 0 ? h.def.peek ?? 0 : 0, h.wiggle > 0 ? 9 : 4, dt);
    a.x = h.def.x + h.lean + jx; a.z = h.def.z;
    if (h.def.bob) a.y = this.isl.heightAt(h.def.x, h.def.z) + (h.def.up ?? 0) + Math.sin(t * 1.1) * 0.1;
    a.yaw = h.def.face + jx * 1.6;
    a.update(dt, t, null);
    if (h.spark > 0) {
      h.spark -= dt; h.sparkT -= dt;
      if (h.sparkT <= 0) {
        h.sparkT = this.calm ? 0.22 : 0.09;
        const q = rand(0, TAU), r = rand(0.35, 0.85);
        this.particles.sparkle(a.x + Math.sin(q) * r, a.y + rand(0.3, 1.5), a.z + Math.cos(q) * r + 0.3, 2, Math.random() < 0.5 ? '#FFE27A' : '#FFFFFF');
      }
    }
  }

  /** One crumb after another where the player has walked; the line follows them. */
  private crumb(): void {
    const p = this.player, tr = this.trail, l = tr[0];
    if (!l) { tr.push({ x: p.x, z: p.z }); return; }
    const d = Math.hypot(p.x - l.x, p.z - l.z);
    if (d > 3) { tr.length = 0; tr.push({ x: p.x, z: p.z }); return; } // carried somewhere else
    if (d >= CRUMB) { tr.unshift({ x: p.x, z: p.z }); if (tr.length > CRUMBS) tr.length = CRUMBS; }
  }

  /** The point of the player's way `back` units behind them (null = they have not walked that far). */
  private behind(back: number): { x: number; z: number } | null {
    const tr = this.trail;
    let x = this.player.x, z = this.player.z, left = back;
    for (const c of tr) {
      const d = Math.hypot(c.x - x, c.z - z);
      if (d >= left && d > 1e-4) return { x: x + ((c.x - x) * left) / d, z: z + ((c.z - z) * left) / d };
      left -= d; x = c.x; z = c.z;
    }
    return null;
  }

  /** The player's pet goes first: the line leaves it room. */
  petAhead = false;

  private updateLine(h: Hider, dt: number, t: number): void {
    const a = h.friend.actor, p = this.player, isl = this.isl;
    const goal = this.behind(FIRST + (this.petAhead ? PET_STEP : 0) + h.order * STEP);
    const far = Math.hypot(p.x - a.x, p.z - a.z);
    if (far > 13) { const g = goal ?? isl.nav.nearestOpen(p.x, p.z + 1, 3); const [x, z] = Array.isArray(g) ? g : g ? [g.x, g.z] : [p.x, p.z]; a.place(x, z, p.yaw, isl); this.particles.puff(x, a.y, z); }
    let moving = false;
    if (goal) {
      const dx = goal.x - a.x, dz = goal.z - a.z, d = Math.hypot(dx, dz);
      const go = p.speed > 0.4 || h.hop > 0 ? 0.12 : 0.45;
      if (d > go) {
        const sp = Math.min(7.4, Math.max(1.2, d * 4.6));
        a.wishX = (dx / d) * sp; a.wishZ = (dz / d) * sp;
        moving = true;
      }
    }
    if (!moving) {
      a.wishX = a.wishZ = 0;
      if (h.t > 0.6 && a.speed < 0.3) a.face(p.x, p.z);
    }
    a.critter.lookAt(moving ? null : this.head(p));
    a.critter.happy = damp(a.critter.happy, 0.7, 3, dt);
    // everybody hops, one after another, like a caterpillar
    h.hop = moving ? 0.25 : Math.max(0, h.hop - dt);
    const up = moving ? Math.abs(Math.sin(t * 7.2 - h.order * 0.85)) * (this.calm ? 0.05 : 0.2) : 0;
    a.hover = damp(a.hover, up, moving ? 22 : 10, dt);
    a.update(dt, t, isl);
  }

  private dance(a: Actor, s: number, seed: number, dt: number, t: number): void {
    if (s > 0 && !a.critter.emoting) a.critter.play((['cheer', 'dance', 'wave', 'cheer', 'spin'] as const)[(Math.floor(s / 1.7) + seed) % (this.calm ? 1 : 5)]);
    a.critter.happy = 1;
    a.update(dt, t, this.isl);
  }

  private updateGuide(dt: number): void {
    const g = this.guide!;
    g.t -= dt;
    while (g.t <= 0) {
      const p = g.pts[g.i];
      // far enough to show the way out of the screen
      if (!p || g.i > 34) { this.guide = null; return; }
      g.t += 0.035; g.i++;
      this.particles.sparkle(p[0], this.isl.heightAt(p[0], p[1]) + 0.35 + Math.sin(g.i * 0.6) * 0.12, p[1], 1, g.i % 2 ? '#FFE27A' : '#FFFFFF');
    }
  }

  /** Everybody back exactly where they were. */
  end(): void {
    for (const s of this.saved) {
      const f = s.f, a = f.actor;
      this.particles.puff(a.x, a.y, a.z);
      f.homeX = s.homeX; f.homeZ = s.homeZ; f.homeYaw = s.homeYaw; f.wander = s.wander;
      a.hover = 0; a.glide = false;
      a.critter.stop(); a.critter.lookAt(null); a.critter.happy = 0;
      a.place(s.x, s.z, s.yaw, this.isl);
      a.faceYaw = null;
      this.particles.puff(a.x, a.y, a.z);
    }
    this.saved.length = 0; this.hiders.length = 0; this.host = null; this.guide = null;
  }
}
