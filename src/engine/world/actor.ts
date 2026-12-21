/** A critter that walks on an island: position, heading, steering by a wish velocity or a path. */
import type { CritterLook, EquippedOutfit } from '../../core/types';
import { itemColors, itemModel } from '../../data';
import { Critter } from '../critter/rig';
import { outfitParts } from '../critter/outfits';
import { withDetail } from '../kit/geo';
import { damp, dampAngle } from '../kit/math';
import type { Island } from './island';

export function wearParts(critter: Critter, outfit: EquippedOutfit | undefined): void {
  const models: Record<string, string[] | undefined> = {};
  for (const id of Object.values(outfit ?? {})) {
    if (!id) continue;
    const model = itemModel(id);
    if (model) models[model] = itemColors(id);
  }
  critter.setOutfit(withDetail(critter.detail, () => outfitParts(models, critter.def)));
}

export class Actor {
  readonly critter: Critter;
  x = 0; y = 0; z = 0; yaw = 0;
  vx = 0; vz = 0;
  /** Desired velocity from direct control (joystick / keys). */
  wishX = 0; wishZ = 0;
  /** Heading to settle to while standing (null = keep). */
  faceYaw: number | null = null;
  /** Real planar speed this frame. */
  speed = 0;
  /** A potion at work: drawn this much bigger, floating this high, gliding without moving the legs. */
  grow = 1; hover = 0; glide = false;
  private path: [number, number][] | null = null;
  private pathSpeed = 4.6;
  private done: ((ok: boolean) => void) | null = null;
  private stuck = 0;
  private lookKey = '';

  /** Characters in the world are small on screen: they are built with fewer triangles than the close-up ones. */
  static DETAIL = 0.7;

  constructor(look: CritterLook, outfit: EquippedOutfit | undefined, seed = 1, shadows = true, scale = 1) {
    this.critter = new Critter(look, { seed, shadows, detail: Actor.DETAIL, scale });
    this.setLook(look, outfit, true);
  }

  setLook(look: CritterLook, outfit: EquippedOutfit | undefined, force = false): void {
    const key = JSON.stringify([look, outfit ?? {}]);
    if (!force && key === this.lookKey) return;
    const lookChanged = JSON.stringify(look) !== JSON.stringify(this.critter.look);
    this.lookKey = key;
    if (lookChanged) this.critter.setLook(look);
    wearParts(this.critter, outfit);
  }

  get walking(): boolean { return !!this.path; }

  place(x: number, z: number, yaw: number, island: Island | null): void {
    this.x = x; this.z = z; this.yaw = yaw; this.vx = this.vz = 0; this.wishX = this.wishZ = 0;
    this.cancel(false);
    this.y = island ? island.heightAt(x, z) : this.y;
    this.sync();
  }

  /** Follow waypoints; `done(true)` on arrival, `done(false)` when cancelled or stuck. */
  follow(path: [number, number][], speed: number, done?: (ok: boolean) => void): void {
    this.cancel(false);
    this.path = path.slice();
    this.pathSpeed = speed;
    this.done = done ?? null;
    this.stuck = 0;
  }

  cancel(ok = false): void {
    const d = this.done;
    this.path = null; this.done = null;
    d?.(ok);
  }

  face(x: number, z: number): void { this.faceYaw = Math.atan2(x - this.x, z - this.z); }

  private sync(): void {
    const c = this.critter, sc = c.def.scale * c.scale * this.grow;
    c.root.position.set(this.x, this.y + this.hover, this.z);
    if (c.root.scale.x !== sc) c.root.scale.setScalar(sc);
    c.float = this.hover / sc;
    this.critter.root.rotation.y = this.yaw;
  }

  update(dt: number, t: number, island: Island | null, animate = true): void {
    let tx = this.wishX, tz = this.wishZ;
    if (this.path) {
      if (tx || tz) this.cancel(false);
      else {
        const [px, pz] = this.path[0];
        const dx = px - this.x, dz = pz - this.z, d = Math.hypot(dx, dz), last = this.path.length === 1;
        if (d < (last ? 0.1 : 0.4)) {
          this.path.shift();
          if (!this.path.length) { this.vx *= 0.3; this.vz *= 0.3; this.cancel(true); }
        } else {
          const sp = last ? Math.min(this.pathSpeed, Math.max(1.1, d * 4.5)) : this.pathSpeed;
          tx = (dx / d) * sp; tz = (dz / d) * sp;
        }
      }
    }
    this.vx = damp(this.vx, tx, 11, dt); this.vz = damp(this.vz, tz, 11, dt);
    const want = Math.hypot(this.vx, this.vz);
    if (want > 0.06 && island) {
      const bx = this.x, bz = this.z;
      island.nav.move(this, this.vx * dt, this.vz * dt);
      this.speed = Math.hypot(this.x - bx, this.z - bz) / Math.max(dt, 1e-4);
      if (want > 0.5) this.yaw = dampAngle(this.yaw, Math.atan2(this.vx, this.vz), 13, dt);
      if (this.path) {
        this.stuck = this.speed < want * 0.25 ? this.stuck + dt : 0;
        if (this.stuck > 0.7) this.cancel(false);
      }
      this.faceYaw = null;
    } else {
      this.speed = 0;
      if (this.faceYaw !== null) this.yaw = dampAngle(this.yaw, this.faceYaw, 9, dt);
    }
    if (island) this.y = damp(this.y, island.heightAt(this.x, this.z), 20, dt);
    this.sync();
    this.critter.speed = this.glide ? 0 : this.speed;
    if (animate) this.critter.update(dt, t);
  }
}
