/**
 * The critters inside a room or a garden: the owner lives there (strolls between free cells, sits on
 * seats, rides the swing, naps on the bed at night, steps aside to watch while decorating); a visiting
 * guest stands just inside the door; the owner's pet trots around them. Movement is on the room's cell grid (never through floor pieces), with short hops
 * onto and off seats. Everything is in room-local coordinates (the critters are children of the room).
 */
import * as THREE from 'three';
import type { CritterLook, EquippedOutfit } from '../../core/types';
import { Critter } from '../critter/rig';
import { clamp01, damp, dampAngle } from '../kit/math';
import type { Ride } from '../models/types';
import { wearParts } from '../world/actor';
import { CELL } from './shell';

export interface SeatSpot {
  uid: string;
  /** Where the hips go, and which way the sitter faces. */
  x: number; y: number; z: number; yaw: number;
  /** A bed: lie down on it at night (centred on cx, cz). */
  bed: boolean;
  cx: number; cz: number;
  /** Pillow direction (beds). */
  px: number; pz: number;
  /** Walkable cells to step on and off from, best first. */
  from: { x: number; z: number }[];
  /** A seat that moves (swing, trampoline): where it carries the one sitting on it (around cx, cz). */
  ride?: Ride;
}

export interface DwellCtx {
  size: number;
  /** size × size, 1 = a critter may stand there. */
  walk: Uint8Array;
  seats: SeatSpot[];
  night: boolean;
  edit: boolean;
  /** Room-local point to look at (the selected piece while decorating, the other critter on a visit). */
  look: THREE.Vector3 | null;
  /** Room-local → world (lookAt works in world space). */
  toWorld(v: THREE.Vector3, out: THREE.Vector3): THREE.Vector3;
  /** The other critter, if any (do not stand on top of it). */
  other: Dweller | null;
}

const rnd = Math.random;
const _v = new THREE.Vector3(), _w = new THREE.Vector3();
const cellC = (i: number): number => (i + 0.5) * CELL;

export class Dweller {
  readonly critter: Critter;
  x = 0; z = 0; y = 0; yaw = 0.8;
  private path: [number, number][] = [];
  private hop: { t: number; dur: number; x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; yaw: number; then: () => void } | null = null;
  seat: SeatSpot | null = null;
  private lying = false;
  private wait = 1.5 + rnd() * 2;
  private seatTime = 0;
  private faceTo: number | null = null;
  private lookKey = '';
  /** Fixed spot (the guest by the door). */
  home: { x: number; z: number; yaw: number } | null = null;

  constructor(look: CritterLook, outfit: EquippedOutfit | undefined, readonly who: 'owner' | 'guest' | 'pet', seed: number, scale = 1) {
    this.critter = new Critter(look, { seed, shadows: true, detail: 0.85, scale, bare: true });
    this.setLook(look, outfit, true);
  }

  setLook(look: CritterLook, outfit: EquippedOutfit | undefined, force = false): void {
    const key = JSON.stringify([look, outfit ?? {}]);
    if (!force && key === this.lookKey) return;
    if (JSON.stringify(look) !== JSON.stringify(this.critter.look)) this.critter.setLook(look);
    this.lookKey = key;
    wearParts(this.critter, outfit);
  }

  get busy(): boolean { return !!this.hop || this.path.length > 0; }
  get sitting(): boolean { return !!this.seat; }

  place(x: number, z: number, yaw: number): void {
    this.leaveSeat(true);
    this.x = x; this.z = z; this.y = 0; this.yaw = yaw; this.path = []; this.hop = null;
    this.sync();
  }

  face(x: number, z: number): void { this.faceTo = Math.atan2(x - this.x, z - this.z); }

  /** Little reaction to a tap. Returns the kind played. */
  react(): 'hearts' | 'hop' | 'wave' {
    this.critter.boing(0.2);
    if (this.lying) return 'hearts';
    const r = rnd();
    // (sitting: a wave would stand it up on its seat)
    if (this.seat) { this.critter.happy = 1; return 'hearts'; }
    if (this.critter.emoting === 'sleep') { this.critter.happy = 1; return 'hearts'; }
    if (this.path.length) this.path = [];
    if (r < 0.34) { this.critter.play('cheer'); return 'hop'; }
    if (r < 0.67) { this.critter.play('wave'); return 'wave'; }
    this.critter.play('spin'); return 'hearts';
  }

  /** Wave hello at a point (the other critter, when the room opens on a visit). */
  greet(x: number, z: number, delay = 0.3): void {
    this.face(x, z);
    this.wait = delay;
    this.critter.happy = 1;
    setTimeout(() => { if (!this.seat) this.critter.play('wave'); }, delay * 1000);
  }

  // ───────── grid ─────────

  private cellOf(v: number, size: number): number { return Math.max(0, Math.min(size - 1, Math.floor(v / CELL))); }

  private nearestWalkable(ctx: DwellCtx, x: number, z: number): [number, number] | null {
    let best: [number, number] | null = null, bd = Infinity;
    const n = ctx.size;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      if (!ctx.walk[j * n + i]) continue;
      const d = (cellC(i) - x) ** 2 + (cellC(j) - z) ** 2;
      if (d < bd) { bd = d; best = [i, j]; }
    }
    return best;
  }

  /** Breadth-first path over walkable cells (8 neighbours, no corner cutting), smoothed. */
  walkTo(ctx: DwellCtx, ci: number, cj: number): boolean {
    const n = ctx.size, walk = ctx.walk;
    let si = this.cellOf(this.x, n), sj = this.cellOf(this.z, n);
    if (!walk[sj * n + si]) { const s = this.nearestWalkable(ctx, this.x, this.z); if (!s) return false; [si, sj] = s; }
    if (!walk[cj * n + ci]) return false;
    const prev = new Int16Array(n * n).fill(-1);
    const q: number[] = [sj * n + si];
    prev[q[0]] = q[0];
    for (let h = 0; h < q.length; h++) {
      const c = q[h], i = c % n, j = (c - i) / n;
      if (i === ci && j === cj) break;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= n || b >= n || !walk[b * n + a]) continue;
        if (di && dj && (!walk[j * n + a] || !walk[b * n + i])) continue;
        const k = b * n + a;
        if (prev[k] >= 0) continue;
        prev[k] = c; q.push(k);
      }
    }
    const goal = cj * n + ci;
    if (prev[goal] < 0) return false;
    const cells: [number, number][] = [];
    for (let c = goal; ; c = prev[c]) { const i = c % n; cells.push([i, (c - i) / n]); if (prev[c] === c) break; }
    cells.reverse();
    // string-pull: keep only the corners where the straight line would leave walkable cells
    const pts: [number, number][] = cells.map(([i, j]) => [cellC(i), cellC(j)]);
    const out: [number, number][] = [];
    let from: [number, number] = [this.x, this.z];
    let k = 1;
    while (k < pts.length) {
      let far = k;
      while (far + 1 < pts.length && this.clear(ctx, from, pts[far + 1])) far++;
      out.push(pts[far]);
      from = pts[far];
      k = far + 1;
    }
    if (!out.length) out.push(pts[pts.length - 1]);
    this.path = out;
    return true;
  }

  private clear(ctx: DwellCtx, a: [number, number], b: [number, number]): boolean {
    const n = ctx.size, len = Math.hypot(b[0] - a[0], b[1] - a[1]), steps = Math.ceil(len / 0.08);
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      for (const [ox, oz] of [[0.14, 0.14], [-0.14, 0.14], [0.14, -0.14], [-0.14, -0.14]]) {
        const i = Math.floor((a[0] + (b[0] - a[0]) * t + ox) / CELL), j = Math.floor((a[1] + (b[1] - a[1]) * t + oz) / CELL);
        if (i < 0 || j < 0 || i >= n || j >= n || !ctx.walk[j * n + i]) return false;
      }
    }
    return true;
  }

  /** The child points at a place on the floor: go there and stay a while. */
  goTo(ctx: DwellCtx, x: number, z: number): boolean {
    if (this.lying || this.hop) return false;
    const w = this.nearestWalkable(ctx, x, z);
    if (!w || Math.hypot(cellC(w[0]) - x, cellC(w[1]) - z) > 0.9) return false;
    if (this.seat) { this.leaveSeat(true, ctx); this.sync(); }
    this.critter.stop(); this.pending = null; this.faceTo = null;
    if (!this.walkTo(ctx, w[0], w[1])) return false;
    this.wait = 7 + rnd() * 4;
    return true;
  }

  /** The child points at a seat, a swing, a trampoline: over there and up. On it already: down again. */
  goSit(ctx: DwellCtx, s: SeatSpot): boolean {
    if (this.lying || this.hop) return false;
    if (this.seat) {
      const same = this.seat.uid === s.uid;
      this.leaveSeat(!same, ctx);
      if (same) { this.wait = 2.5; return true; }
      this.sync();
    }
    this.critter.stop(); this.pending = null; this.faceTo = null;
    this.path.length = 0;
    return this.sitOn(ctx, s);
  }

  /** The seat it is on (or on its way to). */
  get seatUid(): string | null { return this.seat?.uid ?? this.pending?.uid ?? null; }

  // ───────── seats ─────────

  sitOn(ctx: DwellCtx, s: SeatSpot): boolean {
    const f = s.from.find(c => ctx.walk[c.z * ctx.size + c.x]);
    if (!f) return false;
    if (Math.hypot(cellC(f.x) - this.x, cellC(f.z) - this.z) < 0.12) { this.hopOnto(s, ctx.night); return true; }
    if (!this.walkTo(ctx, f.x, f.z)) return false;
    this.pending = s;
    return true;
  }
  private pending: SeatSpot | null = null;

  private hopOnto(s: SeatSpot, night: boolean): void {
    this.critter.stop();
    const lie = s.bed && night && this.who === 'owner';
    this.hop = { t: 0, dur: 0.42, x0: this.x, y0: this.y, z0: this.z, x1: s.x, y1: s.y, z1: s.z, yaw: s.yaw, then: () => {
      this.seat = s; this.seatTime = (s.ride ? 10 : 6) + rnd() * 8;
      if (lie) this.lieDown(s);
      else this.critter.play(s.ride?.pose === 'jump' ? 'bounce' : 'sit', { hold: true });
    } };
  }

  /** Already asleep in bed when the room opens at night. */
  tuckIn(s: SeatSpot): void {
    this.critter.stop();
    this.hop = null; this.path.length = 0; this.pending = null;
    this.seat = s; this.seatTime = 30;
    this.lieDown(s);
  }

  private lieDown(s: SeatSpot): void {
    this.lying = true;
    // on its side, head on the pillow, face toward the open side of the room (the camera)
    const a = Math.atan2(-s.px, -s.pz); // front direction angle
    const caseA = Math.cos(a) - Math.sin(a) >= -1e-6;
    const theta = caseA ? a + Math.PI / 2 : a - Math.PI / 2;
    const phi = caseA ? -Math.PI / 2 : Math.PI / 2;
    this.critter.root.rotation.set(0, theta, phi, 'YXZ');
    // the feet go toward the foot of the bed so the head lands on the pillow
    this.x = s.cx - s.px * 0.42; this.z = s.cz - s.pz * 0.42; this.y = s.y + 0.27;
    this.setBlob(false);
    this.critter.play('sleep', { hold: true });
  }

  /** Carried by the seat: along its arc on a swing, up and down on a trampoline. */
  private ridden(s: SeatSpot, r: Ride): void {
    r.busy = true;
    this.x = s.cx + Math.sin(s.yaw) * r.z; this.z = s.cz + Math.cos(s.yaw) * r.z; this.y = r.y;
    this.critter.root.rotation.set(r.tilt, this.yaw, 0, 'YXZ');
    if (r.pose === 'jump') this.critter.air = clamp01((r.y - s.y) / 0.34);
    this.critter.happy = Math.max(this.critter.happy, 0.7);
  }

  private setBlob(on: boolean): void {
    const blob = (this.critter as unknown as { blob: THREE.Object3D | null }).blob;
    if (blob) blob.visible = on;
  }

  /** Step off a seat to its first free approach cell (or snap off with `instant`). */
  leaveSeat(instant = false, ctx?: DwellCtx): void {
    const s = this.seat;
    if (!s) return;
    this.seat = null;
    this.critter.stop();
    if (s.ride) { s.ride.busy = false; this.critter.root.rotation.set(0, this.yaw, 0, 'XYZ'); }
    if (this.lying) {
      this.lying = false;
      this.critter.root.rotation.set(0, this.yaw, 0, 'XYZ');
      this.setBlob(true);
      this.x = s.x; this.z = s.z; this.y = s.y;
    }
    const f = ctx ? s.from.find(c => ctx.walk[c.z * ctx.size + c.x]) : s.from[0];
    const tx = f ? cellC(f.x) : this.x, tz = f ? cellC(f.z) : this.z;
    if (instant) { this.x = tx; this.z = tz; this.y = 0; return; }
    this.hop = { t: 0, dur: 0.4, x0: this.x, y0: this.y, z0: this.z, x1: tx, y1: 0, z1: tz, yaw: Math.atan2(tx - s.x, tz - s.z), then: () => undefined };
  }

  // ───────── frame ─────────

  update(dt: number, t: number, ctx: DwellCtx, plan: (d: Dweller) => void): void {
    const c = this.critter;
    if (this.hop) {
      const h = this.hop;
      h.t += dt;
      const u = Math.min(1, h.t / h.dur), e = u * u * (3 - 2 * u);
      this.x = h.x0 + (h.x1 - h.x0) * e; this.z = h.z0 + (h.z1 - h.z0) * e;
      this.y = h.y0 + (h.y1 - h.y0) * e + Math.sin(u * Math.PI) * 0.28;
      this.yaw = dampAngle(this.yaw, h.yaw, 14, dt);
      c.speed = 0;
      if (u >= 1) { this.hop = null; c.boing(0.14); h.then(); }
    } else if (this.seat) {
      // the seat moved or went away: step off
      const s = ctx.seats.find(q => q.uid === this.seat!.uid);
      if (!s || Math.abs(s.x - this.seat.x) + Math.abs(s.z - this.seat.z) + Math.abs(s.y - this.seat.y) > 0.01) this.leaveSeat(false, ctx);
      else {
        if (!this.lying) this.yaw = dampAngle(this.yaw, s.yaw, 10, dt);
        this.seatTime -= dt;
        const wantOff = ctx.edit || (this.lying ? !ctx.night : this.seatTime <= 0 && !(s.bed && ctx.night && this.who === 'owner'));
        if (wantOff) this.leaveSeat(false, ctx);
        else if (!this.lying && s.bed && ctx.night && this.who === 'owner') this.lieDown(s);
        else if (this.seat.ride) this.ridden(this.seat, this.seat.ride);
      }
      c.speed = 0;
    } else {
      // never stand inside a piece: hop to the nearest free cell
      const n = ctx.size, ci = this.cellOf(this.x, n), cj = this.cellOf(this.z, n);
      if (!ctx.walk[cj * n + ci]) {
        const w = this.nearestWalkable(ctx, this.x, this.z);
        if (w) { this.path = []; this.hop = { t: 0, dur: 0.45, x0: this.x, y0: this.y, z0: this.z, x1: cellC(w[0]), y1: 0, z1: cellC(w[1]), yaw: this.yaw, then: () => undefined }; }
      } else if (this.path.length) {
        const [px, pz] = this.path[0];
        const dx = px - this.x, dz = pz - this.z, d = Math.hypot(dx, dz);
        const last = this.path.length === 1;
        if (d < (last ? 0.04 : 0.12)) {
          this.path.shift();
          if (!this.path.length && this.pending) { const s = this.pending; this.pending = null; if (ctx.seats.some(q => q.uid === s.uid)) this.hopOnto(s, ctx.night); }
        } else {
          const sp = last ? Math.min(1.35, Math.max(0.5, d * 4)) : 1.35;
          const step = Math.min(d, sp * dt);
          // the next cell got blocked (a piece was put down): stop and think again
          const nx = this.x + (dx / d) * step, nz = this.z + (dz / d) * step;
          if (!ctx.walk[this.cellOf(nz, n) * n + this.cellOf(nx, n)]) { this.path = []; this.pending = null; this.wait = 0.3; }
          else { this.x = nx; this.z = nz; this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 10, dt); }
          c.speed = this.path.length ? sp : 0;
        }
        this.faceTo = null;
      } else {
        c.speed = 0;
        if (this.faceTo !== null) this.yaw = dampAngle(this.yaw, this.faceTo, 8, dt);
        this.wait -= dt;
        if (this.wait <= 0) { this.wait = this.who === 'pet' ? 1.6 + rnd() * 3 : 3 + rnd() * 5; plan(this); }
      }
      this.y = damp(this.y, 0, 18, dt);
    }
    if (!c.emoting && !this.seat && this.path.length === 0 && !this.hop && ctx.look) c.lookAt(ctx.toWorld(_v.copy(ctx.look), _w));
    else if (this.path.length) c.lookAt(null);
    this.sync();
    c.update(dt, t);
  }

  private sync(): void {
    const r = this.critter.root;
    r.position.set(this.x, this.y, this.z);
    if (!this.lying) r.rotation.y = this.yaw;
  }

  /** Planner helpers. */
  wander(ctx: DwellCtx, reach = 4): boolean {
    const n = ctx.size, ci = this.cellOf(this.x, n), cj = this.cellOf(this.z, n);
    for (let k = 0; k < 12; k++) {
      const i = ci + Math.round((rnd() * 2 - 1) * reach), j = cj + Math.round((rnd() * 2 - 1) * reach);
      if (i < 0 || j < 0 || i >= n || j >= n || (i === ci && j === cj) || !ctx.walk[j * n + i]) continue;
      if (ctx.other && Math.hypot(cellC(i) - ctx.other.x, cellC(j) - ctx.other.z) < 0.7) continue;
      if (this.walkTo(ctx, i, j)) return true;
    }
    return false;
  }

  dispose(): void { this.critter.dispose(); }
}
