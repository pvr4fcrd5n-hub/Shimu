/**
 * Regalos at the doors: the wrapped presents that wait for each player, beside the door of their casita, between the
 * door and the window. The player can open their own; a sibling's only dance when somebody touches them. One that
 * arrives while the island is on screen falls from the sky. Whoever brought one from far away (Regalo sorpresa: Santa,
 * the Kings) left their tracks too, and those stay until the game is opened again.
 */
import * as THREE from 'three';
import type { DoorGifts, DoorMark, GiftLook, InteractTarget } from '../api';
import { clamp01, easeOutBack, hash01, Spring, TAU } from '../kit/math';
import type { Particles } from '../world/fx';
import type { V3 } from '../kit/geo';
import type { Island, PropParams } from '../world/island';
import { Parcel } from './parcel';
import { leave, type Left } from './tracks';

/** Where each one stands, from the middle of the house (x towards the window), and its size. The third goes on top of the first. */
const PLACES: { x: number; z: number; turn: number; size: V3 }[] = [
  { x: 0.38, z: 1.92, turn: 0.22, size: [0.62, 0.43, 0.52] },
  { x: 1.08, z: 1.84, turn: -0.3, size: [0.48, 0.35, 0.42] },
  { x: 0.4, z: 1.9, turn: -0.12, size: [0.41, 0.28, 0.35] },
];
/** At the mansion a round bush stands there: a little further out. */
const MANSION: [number, number][] = [[0.24, 2.16], [1.14, 2.06], [0.26, 2.14]];
const REACH = 1.2;
/** How long one takes to fall. */
const FALL = 0.62;

interface Present { id: string; parcel: Parcel; x: number; y: number; z: number; turn: number; seed: number; squash: Spring; hop: number; next: number; fall: number; mine: boolean }
interface Door { spot: string; mine: boolean; x: number; y: number; z: number; top: number; list: Present[] }

const _s = new THREE.Sphere(), _v = new THREE.Vector3();

export class DoorPresents {
  readonly group = new THREE.Group();
  private wanted: readonly DoorGifts[] = [];
  private doors: Door[] = [];
  private isl: Island | null = null;
  private params: Readonly<Record<string, PropParams>> = {};
  /** What was already there (so only what is new falls from the sky). */
  private known = new Set<string>();
  /** Who has been at each door since the game was opened, and what they left there. */
  private came = new Map<string, DoorMark>();
  private left: { l: Left; y: number; squash: Spring; hop: number }[] = [];
  private close = false;

  constructor(private particles: Particles) {}

  /** What waits at each door now. */
  set(doors: readonly DoorGifts[]): void {
    if (JSON.stringify(doors) === JSON.stringify(this.wanted)) return;
    this.wanted = doors;
    this.place(true);
  }

  /** Are there presents at this house? */
  stands(spot: string): boolean { return this.wanted.some(d => d.spot === spot && d.gifts.length > 0); }

  /** Another island (or none), or a house that changed. `params`: how each prop looks now. */
  build(isl: Island | null, params: Readonly<Record<string, PropParams>> = this.params): void {
    this.isl = isl; this.params = params;
    this.place(false);
  }

  private clear(): void {
    for (const d of this.doors) for (const p of d.list) this.group.remove(p.parcel.root);
    for (const { l } of this.left) { this.group.remove(l.group); l.dispose(); }
    this.doors = []; this.left = [];
  }

  private place(news: boolean): void {
    this.clear();
    const isl = this.isl;
    if (!isl) return;
    for (const w of this.wanted) { const mark = w.gifts.reduce<DoorMark | undefined>((last, g) => g.mark ?? last, undefined); if (mark) this.came.set(w.spot, mark); }
    for (const [spot, mark] of this.came) {
      const house = isl.props.find(p => p.def.id === spot), own: PropParams = { ...house?.def.params, ...this.params[spot] };
      if (!house || own.hidden) continue;
      const l = leave(mark, { x: house.x, z: house.z, m: Number(own.variant ?? 0) ? -1 : 1, height: (x, z) => isl.heightAt(x, z), free: (x, z) => isl.nav.free(x, z) });
      this.group.add(l.group);
      this.left.push({ l, y: l.treat.position.y, squash: new Spring(0, 230, 12), hop: -1 });
    }
    for (const w of this.wanted) {
      const house = isl.props.find(p => p.def.id === w.spot);
      if (!house || !w.gifts.length) continue;
      const own: PropParams = { ...house.def.params, ...this.params[w.spot] };
      if (own.hidden) continue;
      const m = Number(own.variant ?? 0) ? -1 : 1, big = Number(own.stage ?? 0) >= 4, list: Present[] = [];
      w.gifts.slice(0, PLACES.length).forEach((g, i) => {
        const at = PLACES[i]!, [px, pz] = big ? MANSION[i]! : [at.x, at.z], look: GiftLook = { paper: g.paper, ribbon: g.ribbon, bow: g.bow };
        const parcel = new Parcel(look, at.size), x = house.x + px * m, z = house.z + pz, base = list[0];
        const y = i === 2 && base ? base.y + PLACES[0]!.size[1] - 0.005 : isl.heightAt(x, z);
        parcel.root.position.set(x, y, z); parcel.root.rotation.y = at.turn * m;
        this.group.add(parcel.root);
        const seed = hash01(i * 7.3 + house.x);
        list.push({ id: g.id, parcel, x, y, z, turn: at.turn * m, seed, squash: new Spring(0, 210, 11), hop: -1, next: 1.2 + seed * 3, fall: news && !this.known.has(g.id) ? -0.25 * i : 1, mine: w.mine });
      });
      const f = list[0]!, l = list[1] ?? f;
      this.doors.push({ spot: w.spot, mine: w.mine, x: (f.x + l.x) / 2, y: f.y, z: (f.z + l.z) / 2, top: f.y + (list[2] ? 0.95 : 0.72), list });
    }
    for (const w of this.wanted) for (const g of w.gifts) this.known.add(g.id);
  }

  /** The player's own presents, when they are near enough to open one. */
  near(x: number, z: number): { id: string; score: number } | null {
    let best: { id: string; score: number } | null = null;
    for (const d of this.doors) if (d.mine) {
      const far = Math.min(...d.list.map(p => Math.hypot(x - p.x, z - p.z)));
      if (far < REACH && (!best || far / REACH < best.score)) best = { id: d.spot, score: (far / REACH) * 0.45 };
    }
    return best;
  }

  info(id: string): { x: number; y: number; z: number; reach: number; label: string; top: number; friend: null } | null {
    const d = this.doors.find(q => q.spot === id && q.mine);
    return d ? { x: d.x, y: d.y, z: d.z, reach: REACH + 0.15, label: d.list.length > 1 ? 'Tus regalos' : 'Tu regalo', top: d.top, friend: null } : null;
  }

  /** What a finger touches. A sibling's presents answer with a hop, and nothing else happens. */
  hit(ray: THREE.Ray): { d: number; target: InteractTarget } | null {
    let best: { d: number; p: Present; door: Door } | null = null;
    for (const door of this.doors) for (const p of door.list) {
      const h = p.parcel.size[1];
      _s.center.set(p.x, p.y + h * 0.55, p.z); _s.radius = Math.max(h, p.parcel.size[0]) * 0.62 + 0.06;
      const at = ray.intersectSphere(_s, _v);
      if (at) { const d = at.distanceTo(ray.origin); if (!best || d < best.d) best = { d, p, door }; }
    }
    for (const q of this.left) {
      const p = q.l.treat.position;
      _s.center.set(p.x, p.y + 0.12, p.z); _s.radius = 0.36;
      const at = ray.intersectSphere(_s, _v);
      if (at && (!best || at.distanceTo(ray.origin) < best.d)) { if (q.hop < 0) q.hop = 0; return null; }
    }
    if (!best) return null;
    if (best.p.hop < 0) best.p.hop = 0;
    return best.door.mine ? { d: best.d, target: { kind: 'gift', id: best.door.spot } } : null;
  }

  update(dt: number, _t: number, x: number, z: number): void {
    let close = false;
    for (const d of this.doors) {
      const here = d.mine && Math.hypot(x - d.x, z - d.z) < 2.4;
      close ||= here;
      d.list.forEach((p, i) => {
        const r = p.parcel.root;
        let up = 0, tilt = 0;
        if (p.fall < 1) {
          // from the sky, turning, and a bounce
          p.fall += dt / FALL;
          const k = clamp01(p.fall);
          r.visible = p.fall > 0;
          up = 3.2 * (1 - k * k); r.scale.setScalar(easeOutBack(clamp01(k * 1.6)));
          r.rotation.y = p.turn + (1 - k) * 3; r.position.set(p.x, p.y + up, p.z);
          if (p.fall >= 1) { p.squash.v = -5; p.next = 0.7; this.particles.sparkle(p.x, p.y + 0.3, p.z, 12); this.particles.puff(p.x, p.y, p.z); }
          return;
        }
        // the player's own cannot wait: they hop now and then, and all the time when the player is near
        if (p.hop < 0 && d.mine) { p.next -= dt; if (p.next <= 0) { p.hop = 0; p.next = (here ? 1.1 : 3.4) + p.seed * 1.4 + i * 0.3; } }
        if (p.hop >= 0) {
          p.hop += dt / 0.6;
          if (p.hop >= 1) { p.hop = -1; p.squash.v -= 2.4; } else {
            const w = p.hop < 0.58 ? Math.sin((p.hop / 0.58) * Math.PI) : 0.4 * Math.sin(((p.hop - 0.58) / 0.42) * Math.PI);
            up = w * 0.13; tilt = Math.sin(p.hop * TAU * 1.5) * 0.09;
          }
        }
        // (whoever is on top goes up with the one under it)
        const under = i === 2 ? d.list[0]! : null, sq = p.squash.step(0, dt);
        r.position.set(p.x, p.y + up + (under ? Math.max(0, under.parcel.root.position.y - under.y) : 0), p.z);
        r.rotation.set(0, p.turn, tilt); r.scale.set(1 - sq * 0.5, 1 + sq, 1 - sq * 0.5);
      });
      if (here && Math.random() < dt * 1.1) { const p = d.list[Math.floor(Math.random() * d.list.length)]!; this.particles.hang(p.x + (Math.random() - 0.5) * 0.5, p.y + 0.45 + Math.random() * 0.3, p.z + 0.2, Math.random() < 0.5 ? '#FFE27A' : '#FF9CC0'); }
    }
    // it sees who comes: all of them hop at once
    if (close && !this.close) for (const d of this.doors) if (d.mine) for (const p of d.list) if (p.hop < 0 && p.fall >= 1) p.next = Math.min(p.next, 0.1 + p.seed * 0.25);
    this.close = close;
    for (const q of this.left) {
      const { treat, glints, colors } = q.l, p = treat.position;
      if (glints.length && Math.hypot(x - p.x, z - p.z) < 11 && Math.random() < dt * 2.6) {
        const at = glints[Math.floor(Math.random() * glints.length)]!;
        this.particles.one('star', colors[Math.random() < 0.6 ? 0 : 1], { x: at[0] + (Math.random() - 0.5) * 0.16, y: at[1], z: at[2] + (Math.random() - 0.5) * 0.16, vx: 0, vy: 0.26, vz: 0, grav: 0, drag: 0.6, max: 1.2, size: 0.34 + Math.random() * 0.36, wy: 2.4, grow: 0.16 });
      }
      let up = 0;
      if (q.hop >= 0) { q.hop += dt / 0.42; if (q.hop >= 1) { q.hop = -1; q.squash.v -= 3; this.particles.sparkle(p.x, p.y + 0.25, p.z, 5, colors[0]); } else up = Math.sin(q.hop * Math.PI) * 0.16; }
      const sq = q.squash.step(0, dt);
      treat.position.y = q.y + up; treat.scale.set(1.35 * (1 - sq * 0.5), 1.35 * (1 + sq), 1.35 * (1 - sq * 0.5));
    }
  }

  dispose(): void { this.clear(); this.group.parent?.remove(this.group); }
}
