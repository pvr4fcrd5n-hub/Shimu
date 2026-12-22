/**
 * The camera of "El secreto del Faro" when a moment asks for more than two who talk: where it stands, what
 * it has to have in the picture, and how it goes from one place to the next. A shot says where the camera is and
 * which points must be seen; how wide it opens to see them all depends on the screen (upright, lying, with room
 * left for the words), so the same shot works everywhere.
 */
import * as THREE from 'three';
import { clamp, clamp01, damp, easeInOut } from '../kit/math';

export type P3 = readonly [number, number, number];

export interface Shot {
  /** Where the camera stands. */
  from: P3;
  /** What has to be in the picture (the free part of the screen, over the words). */
  see: P3[];
  /** Air round them (1 = none), and how far it may open or close (degrees, top to bottom of the screen). */
  air?: number; min?: number; max?: number;
  /** How fast the camera goes there from the shot before (per second; 0 = a cut). */
  pace?: number;
}

/** The screen, and the part of it that the words leave free (px); and is the way open from the game's camera to there? */
export interface Room { w: number; h: number; freeW: number; freeH: number; open?: (to: P3) => boolean }

const _d = new THREE.Vector3();

export class FilmCamera {
  readonly pos = new THREE.Vector3(); readonly look = new THREE.Vector3();
  fov = 40;
  /** 0 = the camera of the game, 1 = this one. */
  weight = 0;
  private k = 0; private to = 0; private span = 0.9;
  private shot: Shot | null = null;
  private fresh = true;
  /** Just told to go, or to go back: if a tree stands in the way it is a cut, never a trip through the leaves. */
  private leaves = false;

  /** Goes over to this camera (`span` = seconds to get there from the game's). */
  play(shot: Shot, span = 0.9): void {
    if (this.k < 0.02) this.fresh = true;
    if (!this.to) { this.span = span; this.leaves = true; }
    this.shot = shot; this.to = 1;
  }
  /** Back to the camera of the game. */
  rest(span = 0.9): void { if (this.to) { this.to = 0; this.span = span; this.leaves = true; } }
  cut(): void { this.k = this.to = this.weight = 0; this.shot = null; }
  get on(): boolean { return this.k > 0.0005; }

  update(dt: number, room: Room): void {
    const s = this.shot;
    if (this.leaves && s) { this.leaves = false; if (room.open && !room.open(this.fresh ? s.from : [this.pos.x, this.pos.y, this.pos.z])) this.k = this.to; }
    this.k = clamp01(this.k + (this.to ? dt : -dt) / this.span);
    this.weight = easeInOut(this.k);
    if (!s || !this.on) { if (!this.to) this.shot = null; return; }
    // the middle of what has to be seen, and how wide that is from here
    let yaw0 = Infinity, yaw1 = -Infinity, up0 = Infinity, up1 = -Infinity, far = 0, first = 0;
    s.see.forEach((p, i) => {
      _d.set(p[0] - s.from[0], p[1] - s.from[1], p[2] - s.from[2]);
      let yaw = Math.atan2(_d.x, _d.z);
      if (i === 0) first = yaw; else yaw = first + Math.atan2(Math.sin(yaw - first), Math.cos(yaw - first));
      const up = Math.atan2(_d.y, Math.hypot(_d.x, _d.z));
      yaw0 = Math.min(yaw0, yaw); yaw1 = Math.max(yaw1, yaw); up0 = Math.min(up0, up); up1 = Math.max(up1, up);
      far += _d.length() / s.see.length;
    });
    const yaw = (yaw0 + yaw1) / 2, up = (up0 + up1) / 2, air = s.air ?? 1.2, aspect = room.w / room.h;
    const tall = Math.tan((up1 - up0) / 2) * air * (room.h / room.freeH), wide = (Math.tan((yaw1 - yaw0) / 2) * Math.cos(up) * air * (room.w / room.freeW)) / aspect;
    const fov = clamp((2 * Math.atan(Math.max(tall, wide)) * 180) / Math.PI, s.min ?? 24, s.max ?? 66);
    const x = s.from[0] + Math.sin(yaw) * Math.cos(up) * far, y = s.from[1] + Math.sin(up) * far, z = s.from[2] + Math.cos(yaw) * Math.cos(up) * far;
    const pace = s.pace ?? 3.2;
    if (this.fresh || pace === 0) { this.pos.set(...s.from); this.look.set(x, y, z); this.fov = fov; this.fresh = false; return; }
    this.pos.set(damp(this.pos.x, s.from[0], pace, dt), damp(this.pos.y, s.from[1], pace, dt), damp(this.pos.z, s.from[2], pace, dt));
    this.look.set(damp(this.look.x, x, pace, dt), damp(this.look.y, y, pace, dt), damp(this.look.z, z, pace, dt));
    this.fov = damp(this.fov, fov, pace, dt);
  }
}
