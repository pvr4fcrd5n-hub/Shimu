/**
 * The road of a little planet: a ball of radius R with a road round its equator that winds and climbs.
 * A place on it is `th` (radians along the road), `u` (units to the right of the equator) and `h` (units over
 * the ball). In the ball's own space th = 0 is at the top and the road leaves toward −z.
 */
import * as THREE from 'three';
import { TAU, lerp, smoothstep } from '../kit/math';

export const R = 40;
/** Units in one lap. */
export const LAP = TAU * R;
export const ROAD = 5.7;
/** The middle of each lane, from the middle of the road. */
export const LANES = [-1.8, 0, 1.8] as const;

/** `a` units high, `k` times round the planet (a whole number, or the ends would not meet). */
export interface Wave { a: number; k: number; p: number }

const wave = (w: readonly Wave[], th: number): number => { let s = 0; for (const q of w) s += q.a * Math.sin(q.k * th + q.p); return s; };
const slope = (w: readonly Wave[], th: number): number => { let s = 0; for (const q of w) s += ((q.a * q.k) / R) * Math.cos(q.k * th + q.p); return s; };

const _g = new THREE.Vector3(), _n = new THREE.Vector3(), _t = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Matrix4(), _x = new THREE.Vector3();

export class Course {
  constructor(private bends: readonly Wave[], private hills: readonly Wave[], private land: (at: THREE.Vector3) => number) {}

  /** Where the middle of the road is, sideways. */
  mid(th: number): number { return wave(this.bends, th); }
  /** Which way the road turns there: units sideways for a unit along. */
  turn(th: number): number { return slope(this.bends, th); }
  /** Height of the road over the ball, and how steep it is. */
  road(th: number): number { return wave(this.hills, th); }
  climb(th: number): number { return slope(this.hills, th); }

  /** Height of the ground: level with the road beside it, its own hills farther away. */
  ground(th: number, u: number): number {
    const d = Math.abs(u - this.mid(th)), k = smoothstep(ROAD / 2 + 0.7, ROAD / 2 + 8, d);
    return k ? lerp(this.road(th), this.land(this.at(th, u, 0, _g)), k) : this.road(th);
  }

  at(th: number, u: number, h: number, out: THREE.Vector3): THREE.Vector3 {
    const f = u / R, r = R + h, c = Math.cos(f);
    return out.set(Math.sin(f) * r, c * Math.cos(th) * r, -c * Math.sin(th) * r);
  }

  /** Straight up there. */
  up(th: number, u: number, out: THREE.Vector3): THREE.Vector3 { return this.at(th, u, 1 - R, out); }

  /**
   * How something stands there. `yaw` turns it from the way along the equator (right is positive), `pitch` lifts
   * its nose. A model's front is its +z: it looks ahead, or back at whoever comes when `back`.
   */
  stand(th: number, u: number, yaw: number, pitch: number, out: THREE.Quaternion, back = false): THREE.Quaternion {
    const f = u / R, cf = Math.cos(f), sf = Math.sin(f), ct = Math.cos(th), st = Math.sin(th);
    _n.set(sf, cf * ct, -cf * st);
    _t.set(0, -st, -ct);
    _b.set(cf, -sf * ct, sf * st);
    _x.copy(_t).multiplyScalar(Math.cos(yaw)).addScaledVector(_b, Math.sin(yaw)); // the way it looks
    if (pitch) { _t.copy(_x); _x.multiplyScalar(Math.cos(pitch)).addScaledVector(_n, Math.sin(pitch)); _n.multiplyScalar(Math.cos(pitch)).addScaledVector(_t, -Math.sin(pitch)); }
    if (back) _x.negate();
    _b.crossVectors(_n, _x);
    return out.setFromRotationMatrix(_m.makeBasis(_b, _n, _x));
  }
}
