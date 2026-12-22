/**
 * A story that flew away from the Biblioteca Mágica: a book flapping about a spot of the island. When
 * the player comes near it laughs and flits to the next spot; at the last one it is worn out, sits down
 * panting and lets itself be caught (`tired`).
 */
import * as THREE from 'three';
import type { Vec2 } from '../../core/types';
import type { StoryMeta } from '../../data/schema';
import { FlyingBook, bookSeed } from '../library/book';
import { angleDelta, clamp01, damp, easeInOut } from '../kit/math';
import type { Particles } from './fx';

/** How near the player may come before it flits away, and how big it flies (a page as wide as a friend). */
const SHY = 2.5, SIZE = 1.35;
/** Seconds a flit takes, by distance (within limits), and how high it goes over the houses' eaves. */
const FLIT = { perUnit: 0.17, min: 0.75, max: 1.5, up: 1.9 };

export class Runaway {
  readonly book: FlyingBook;
  readonly at: Vec2[];
  x = 0; y = 0; z = 0;
  private i = 0; private yaw = 0; private t = 0; private flit = 0; private spark = 0; private tilt = 0;
  private from = new THREE.Vector3(); private to = new THREE.Vector3(); private span = 1; private seen = 0;

  constructor(readonly def: { id: string; cover: StoryMeta['cover']; label: string }, at: Vec2[], private ground: (x: number, z: number) => number, private particles: Particles, private onHop: (left: number) => void) {
    this.at = at.length ? at : [{ x: 0, z: 0 }];
    this.book = new FlyingBook(def.cover, bookSeed(def.id), SIZE);
    const p = this.at[0]!;
    this.x = p.x; this.z = p.z; this.y = ground(p.x, p.z) + 1.35;
    this.place(0);
  }

  /** At its last stop, out of breath: now it can be caught. */
  get tired(): boolean { return this.flit === 0 && this.i === this.at.length - 1 && this.t > 0.2; }

  update(dt: number, t: number, px: number, pz: number): void {
    this.t += dt;
    const near = Math.hypot(px - this.x, pz - this.z);
    if (this.flit > 0) {
      this.flit = Math.max(0, this.flit - dt / this.span);
      const k = easeInOut(1 - this.flit);
      this.x = this.from.x + (this.to.x - this.from.x) * k;
      this.z = this.from.z + (this.to.z - this.from.z) * k;
      this.y = this.from.y + (this.to.y - this.from.y) * k + Math.sin(k * Math.PI) * FLIT.up;
      this.yaw += angleDelta(this.yaw, Math.atan2(this.to.x - this.from.x, this.to.z - this.from.z)) * Math.min(1, dt * 9);
      this.tilt = damp(this.tilt, 0.35, 6, dt);
      this.book.flap(dt, 1);
      this.spark -= dt;
      if (this.spark < 0) { this.spark = 0.06; this.particles.sparkle(this.x, this.y - 0.1, this.z, 1, this.def.cover.trim); }
      if (this.flit === 0) { this.t = 0; this.seen = 0; this.particles.puff(this.x, this.ground(this.x, this.z), this.z); }
    } else {
      const last = this.i === this.at.length - 1, g = this.ground(this.x, this.z);
      if (near < 8) this.yaw += angleDelta(this.yaw, Math.atan2(px - this.x, pz - this.z)) * Math.min(1, dt * 4);
      this.tilt = damp(this.tilt, last ? -0.12 : -0.3, 4, dt);
      this.y = damp(this.y, g + (last ? 0.62 : 1.3) + Math.sin(t * (last ? 3.4 : 1.8)) * (last ? 0.05 : 0.12), 5, dt);
      this.book.flap(dt, last ? 0.05 : 0.3);
      this.spark -= dt;
      if (this.spark < 0) { this.spark = last ? 0.5 : 0.32; this.particles.sparkle(this.x + Math.sin(t * 5) * 0.4, this.y + 0.1, this.z + Math.cos(t * 5) * 0.3, 1, this.def.cover.trim); }
      // it lets you see it for a moment, laughs, and off it goes
      if (!last && near < SHY) { this.seen += dt; if (this.seen > 0.28) this.go(); } else this.seen = 0;
    }
    this.place(t);
  }

  private go(): void {
    this.i++;
    const p = this.at[this.i]!;
    this.from.set(this.x, this.y, this.z);
    this.to.set(p.x, this.ground(p.x, p.z) + 1.2, p.z);
    this.span = Math.min(FLIT.max, Math.max(FLIT.min, Math.hypot(p.x - this.x, p.z - this.z) * FLIT.perUnit));
    this.flit = 1; this.spark = 0;
    this.onHop(this.at.length - 1 - this.i);
  }

  private place(t: number): void {
    const r = this.book.root, rest = clamp01(1 - this.flit * 4);
    r.position.set(this.x, this.y + this.book.lift * 2, this.z);
    // held up like somebody reading it, so the cover's pages face the way it looks
    r.rotation.set(this.tilt + 0.62 * rest, this.yaw, Math.sin(t * 2.1) * 0.08, 'YXZ');
  }

  /** The top of it, for a marker. */
  get top(): number { return this.y + 0.5; }

  dispose(): void { this.book.dispose(); }
}
