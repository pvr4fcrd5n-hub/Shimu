/** A critter that walks on an island: position, heading, steering by a wish velocity or a path. */
import type { CritterLook, EquippedOutfit } from '../../core/types';
import { CONFIG } from '../../core/config';
import { itemColors, itemModel } from '../../data';
import { Critter } from '../critter/rig';
import { outfitParts } from '../critter/outfits';
import { withDetail } from '../kit/geo';
import { damp, dampAngle, smoothstep } from '../kit/math';
import type { Particles } from './fx';
import type { Island } from './island';
import { Ride, isRide } from './ride';

export function wearParts(critter: Critter, outfit: EquippedOutfit | undefined): void {
  const models: Record<string, string[] | undefined> = {};
  for (const id of Object.values(outfit ?? {})) {
    if (!id) continue;
    const model = itemModel(id);
    if (model) models[model] = itemColors(id);
  }
  critter.setOutfit(withDetail(critter.detail, () => outfitParts(models, critter.def)));
}

/** The ride an outfit has (slot `ride`), for a critter of this size; null = none. */
export function rideOf(outfit: EquippedOutfit | undefined, scale: number, detail?: number): Ride | null {
  const item = outfit?.ride, model = item ? itemModel(item) : undefined;
  return item && isRide(model) ? new Ride(model, itemColors(item), scale, true, detail) : null;
}

/** Put a critter on its ride for this frame: `w` 0 = on its own feet at (x, y, z) … 1 = riding. */
export function seatOn(critter: Critter, ride: Ride, x: number, y: number, z: number, yaw: number, w: number): void {
  const R = critter.ridePose, root = critter.root;
  R.w = w; R.hands = !!ride.spec.hands; R.keys = ride.keys;
  ride.seat(root, x, y, z, yaw, w);
  critter.float = Math.max(0, root.position.y - y) / root.scale.y;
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
  /** How high the step is that it stands on (a scene's own stage): added to the ground. */
  step = 0;
  /** What it rides (its outfit's `ride`), or null. */
  ride: Ride | null = null;
  /** Not now: it is on its own feet until it may ride and walks on (a talk, an emote, a potion that floats…). */
  rideOff = false;
  /** How much faster than usual something else already makes it (a potion): a ride does not add to it. */
  quick = 1;
  /** Where its ride leaves its bits of magic (null = nothing). */
  fx: Particles | null = null;
  private rideKey = ''; private riding = false; private rideW = 0; private hopOn = false;
  private path: [number, number][] | null = null;
  private pathSpeed = 4.6;
  private done: ((ok: boolean) => void) | null = null;
  private stuck = 0;
  private lookKey = ''; private ownKey = '';
  private over: EquippedOutfit | null = null;

  /** Characters in the world are small on screen: they are built with fewer triangles than the close-up ones. */
  static DETAIL = 0.7;

  constructor(look: CritterLook, outfit: EquippedOutfit | undefined, seed = 1, shadows = true, scale = 1) {
    this.critter = new Critter(look, { seed, shadows, detail: Actor.DETAIL, scale, bare: true });
    this.setLook(look, outfit, true);
  }

  setLook(look: CritterLook, own: EquippedOutfit | undefined, force = false): void {
    this.ownKey = JSON.stringify([look, own ?? {}]);
    const outfit = this.over ? { ...own, ...this.over } : own, key = JSON.stringify([look, outfit ?? {}]);
    if (!force && key === this.lookKey) return;
    const lookChanged = JSON.stringify(look) !== JSON.stringify(this.critter.look);
    this.lookKey = key;
    if (lookChanged) this.critter.setLook(look);
    wearParts(this.critter, outfit);
    const ride = outfit?.ride ?? '';
    if (ride !== this.rideKey) {
      this.rideKey = ride;
      this.ride?.dispose();
      this.ride = rideOf(outfit, this.critter.def.scale * this.critter.scale, Actor.DETAIL + 0.1);
      this.riding = false; this.rideW = 0; this.critter.ridePose.w = 0;
      this.hopOn = true; // the new one is tried at once
      this.sync();
    }
  }

  /** Something over its own clothes for a while (the paper crowns of a party), or nothing any more. What it puts on of its own meanwhile stays. */
  dressUp(over: EquippedOutfit | null): void {
    this.over = over;
    const [look, own] = JSON.parse(this.ownKey) as [CritterLook, EquippedOutfit]; this.setLook(look, own);
  }

  /** On its ride now. */
  get mounted(): boolean { return this.riding; }

  /** Shown or not, and its ride with it. */
  set visible(on: boolean) { this.critter.root.visible = on; if (this.ride) this.ride.visible = on; }

  dispose(): void { this.critter.dispose(); this.ride?.dispose(); this.ride = null; }

  get walking(): boolean { return !!this.path; }

  place(x: number, z: number, yaw: number, island: Island | null): void {
    this.x = x; this.z = z; this.yaw = yaw; this.vx = this.vz = 0; this.wishX = this.wishZ = 0;
    this.cancel(false);
    this.y = island ? island.heightAt(x, z) : this.y;
    if (this.ride) { this.riding = !this.rideOff; this.rideW = this.riding ? 1 : 0; if (this.riding) { this.ride.show(); this.ride.update(0.001, 0, x, this.y, z, yaw, 0, true, null); } }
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
    c.root.rotation.y = this.yaw;
    const r = this.ride;
    if (!r) return;
    if (r.group.parent !== c.root.parent && c.root.parent) c.root.parent.add(r.group);
    if (this.rideW > 0) seatOn(c, r, this.x, this.y + this.hover, this.z, this.yaw, smoothstep(0, 1, this.rideW));
    else if (c.ridePose.w) { c.ridePose.w = 0; c.root.rotation.set(0, this.yaw, 0); }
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
    if (this.ride && this.rideW > 0) { const k = 1 + (Math.max(1, CONFIG.ride.speed / this.quick) - 1) * this.rideW; tx *= k; tz *= k; }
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
    if (island) this.y = damp(this.y, island.heightAt(this.x, this.z) + this.step, 20, dt);
    if (this.ride) {
      if (this.rideOff) { this.riding = false; this.hopOn = false; }
      else if (!this.riding && (this.hopOn || this.speed > 0.5)) { this.riding = true; this.hopOn = false; }
      this.rideW = Math.max(0, Math.min(1, this.rideW + (this.riding ? 3.4 : -4) * dt));
      this.ride.scale = this.critter.def.scale * this.critter.scale * this.grow;
      this.ride.update(dt, t, this.x, this.y + this.hover, this.z, this.yaw, this.speed, this.riding, this.fx);
    }
    this.sync();
    this.critter.speed = this.glide || this.rideW > 0.35 ? 0 : this.speed;
    if (animate) this.critter.update(dt, t);
  }
}
