/**
 * Cuarzo's alley: ten crystal pins at the end of a lane, and he is the ball. An arrow swings in front of him
 * (or goes where a finger takes it); he curls up, rolls, bounces off the edges and knocks down what he meets.
 * The world says which pins fell (`onRolled`); the game's screen counts, asks and keeps the score.
 */
import * as THREE from 'three';
import type { BowlCue } from '../api';
import { Geo } from '../kit/geo';
import { MAT, softMaterial } from '../kit/material';
import { clamp01, damp, easeOutBack, lerp, smoothstep } from '../kit/math';
import { LANE, NOTES, PIN_H, cuarzoBall, laneBase, laneCushion, pinAt, pinGeo } from '../models/props/laguna';
import type { Actor } from './actor';
import type { Particles } from './fx';
import type { Island, PropInst, SpotInst } from './island';
import { glints, rand, type ShowView, type SpotShow } from './spotShow';

const R = 0.28, PIN_R = 0.095, FAST = 4.5, HEAVY = 7;
/** How far to the side the arrow goes (rad), and how fast it swings. */
const WIDE = 0.2, SWING = 1.5;
const PLAYER: [number, number] = [1.42, LANE.from - 0.75];
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _ax = new THREE.Vector3(), _q = new THREE.Quaternion();

interface Pin { obj: THREE.Mesh; home: [number, number]; x: number; z: number; vx: number; vz: number; up: boolean; fall: number; dx: number; dz: number; roll: number; drop: number; gone: number; shown: boolean }
type Phase = 'idle' | 'aim' | 'curl' | 'roll' | 'rest' | 'told';

/** One step of the billiard: the ball and the pins are circles; a pin that is hit falls and may take others along. */
export function step(ball: { x: number; z: number; vx: number; vz: number }, pins: Pin[], dt: number, hit: (p: Pin, hard: number) => void, wall: () => void): void {
  ball.x += ball.vx * dt; ball.z += ball.vz * dt;
  const edge = LANE.w - R;
  if (Math.abs(ball.x) > edge && ball.z > LANE.end) { ball.x = Math.sign(ball.x) * edge; if (ball.vx * ball.x > 0) { ball.vx *= -0.72; wall(); } }
  for (const p of pins) {
    if (!p.shown || p.gone > 0) continue;
    p.x += p.vx * dt; p.z += p.vz * dt;
    const k = Math.exp(-(p.up ? 9 : 4) * dt); p.vx *= k; p.vz *= k;
    const w = LANE.w - PIN_R; if (Math.abs(p.x) > w) { p.x = Math.sign(p.x) * w; p.vx *= -0.5; }
    if (p.z < LANE.end + 0.12) { p.z = LANE.end + 0.12; p.vz *= -0.35; }
    // Cuarzo against a pin
    const dx = p.x - ball.x, dz = p.z - ball.z, d = Math.hypot(dx, dz) || 1, reach = R + (p.up ? PIN_R : 0.07);
    if (d < reach) {
      const nx = dx / d, nz = dz / d, rel = (ball.vx - p.vx) * nx + (ball.vz - p.vz) * nz;
      if (rel > 0) {
        const j = (1.35 * rel) / (1 + 1 / HEAVY); p.vx += j * nx; p.vz += j * nz; ball.vx -= (j / HEAVY) * nx; ball.vz -= (j / HEAVY) * nz;
        if (p.up) hit(p, rel);
      }
      p.x = ball.x + nx * reach; p.z = ball.z + nz * reach;
    }
    // a pin that moves against one that stands
    if (Math.hypot(p.vx, p.vz) > 0.35) for (const q of pins) {
      if (q === p || !q.shown || q.gone > 0) continue;
      const ex = q.x - p.x, ez = q.z - p.z, e = Math.hypot(ex, ez) || 1, far = q.up ? (p.up ? PIN_R * 2 : 0.17) : 0.13;
      if (e >= far) continue;
      const nx = ex / e, nz = ez / e, rel = (p.vx - q.vx) * nx + (p.vz - q.vz) * nz;
      if (rel > 0) { const j = rel * 0.86; q.vx += j * nx; q.vz += j * nz; p.vx -= j * nx; p.vz -= j * nz; if (q.up && rel > 0.6) hit(q, rel); }
    }
  }
}

export class BowlShow implements SpotShow {
  readonly group = new THREE.Group();
  /** The pins that fell with this roll (0 … 9), and how many are still standing. */
  onRolled: (fell: number[], up: number) => void = () => undefined;
  /** The finger that was aiming has been lifted. */
  onGo: () => void = () => undefined;
  /** Something to hear: he rolls, a pin is hit, the edge, the cushion. */
  onSound: (what: 'curl' | 'pin' | 'wall' | 'stop' | 'stand', hard: number) => void = () => undefined;
  private built = false;
  private prop: PropInst | null = null; private spot: SpotInst | null = null; private isl: Island | null = null;
  private actor: Actor | null = null; private friend: Actor | null = null;

  private pins: Pin[] = [];
  private cushion!: THREE.Mesh; private soft = 0; private softV = 0;
  private ballObj: THREE.Mesh | null = null; private ball = { x: 0, z: LANE.from, vx: 0, vz: 0 }; private spin = new THREE.Quaternion();
  private arrow = new THREE.Group(); private darts: THREE.Mesh[] = []; private arrowK = 0;
  private phase: Phase = 'idle'; private since = 0; private still = 0; private clock = 0;
  private aimAt = 0; private held = false; private touched = false;
  private fell: number[] = []; private near = 0; private trail = 0; private partyT = -1;

  constructor(private particles: Particles) { this.group.visible = false; }

  get active(): boolean { return this.group.visible; }
  private at(p: THREE.Vector3): THREE.Vector3 { return p.applyAxisAngle(_v.set(0, 1, 0), this.group.rotation.y).add(this.group.position); }

  private build(): void {
    if (this.built) return;
    this.built = true;
    const base = new THREE.Mesh(laneBase().build(), MAT.solid); base.castShadow = base.receiveShadow = true;
    this.cushion = new THREE.Mesh(laneCushion().build(), MAT.solid); this.cushion.castShadow = this.cushion.receiveShadow = true; this.cushion.position.set(0, 0.36, LANE.end - 0.12);
    this.group.add(base, this.cushion, this.arrow);
    for (let i = 0; i < 10; i++) {
      const obj = new THREE.Mesh(pinGeo(i).build(), MAT.solid), home = pinAt(i); obj.castShadow = true; this.group.add(obj);
      this.pins.push({ obj, home, x: home[0], z: home[1], vx: 0, vz: 0, up: true, fall: 0, dx: 0, dz: -1, roll: 0, drop: 0, gone: 0, shown: true });
    }
    for (let i = 0; i < 4; i++) {
      const g = new Geo(), s = 1 - i * 0.12; g.extrude(new THREE.Shape([[-0.2, 0], [0, 0.17], [0.2, 0], [0.2, 0.12], [0, 0.29], [-0.2, 0.12]].map(p => new THREE.Vector2(p[0]! * s, p[1]!))), 0.02, { rot: [-Math.PI / 2, 0, 0], c: '#FFFFFF' }, 0.012, 2);
      const m = new THREE.Mesh(g.build(), softMaterial({ wrap: 0.5, selfGlow: 0.35 })); m.position.set(0, LANE.y + 0.012, -0.5 - i * 0.31); this.arrow.add(m); this.darts.push(m);
      (m.material as THREE.MeshLambertMaterial).color.set(['#FF7FB0', '#FF9C7A', '#FFC24D', '#FFE07A'][i]!);
    }
    this.arrow.position.set(0, 0, LANE.from);
  }

  enter(spot: SpotInst, isl: Island | null, player: Actor | null, friend: Actor | null): void {
    if (this.active && this.spot === spot && this.actor === player) return;
    this.build();
    if (this.active) this.exit();
    this.spot = spot; this.isl = isl; this.actor = player; this.friend = friend;
    const p = (this.prop = spot.prop);
    this.group.position.set(p?.x ?? spot.x, p?.y ?? spot.y, p?.z ?? spot.z);
    this.group.rotation.y = p?.def.rot ?? 0;
    if (p?.obj) p.obj.visible = false;
    this.group.visible = true;
    if (friend) {
      const look = friend.critter.look, m = new THREE.Mesh(cuarzoBall(look.accent, look.fur, R).build(), MAT.solid);
      m.castShadow = true; m.visible = false; this.group.add(m); this.ballObj = m;
    }
    this.cue({ op: 'idle' });
    this.pins.forEach(q => { q.shown = true; this.stand(q, false); });
    if (player && isl) { const g = this.at(_w.set(PLAYER[0], 0, PLAYER[1])), path = isl.nav.path(player.x, player.z, g.x, g.z); player.critter.stop(); if (path?.length) player.follow(path, 3.6); }
    this.home();
  }

  exit(): void {
    if (!this.active) return;
    if (this.prop?.obj) this.prop.obj.visible = !this.prop.hidden;
    this.group.visible = false;
    const a = this.actor, s = this.spot, f = this.friend;
    if (f) { f.visible = true; f.step = 0; f.critter.stop(); if (this.isl) { const g = this.at(_w.set(1.5, 0, LANE.from + 0.4)); f.place(g.x, g.z, this.group.rotation.y, this.isl); } }
    if (this.ballObj) { this.group.remove(this.ballObj); this.ballObj.geometry.dispose(); this.ballObj = null; }
    if (a && s && this.isl) { a.critter.stop(); const path = this.isl.nav.path(a.x, a.z, s.x, s.z); if (path?.length) a.follow(path, 4.2); }
    this.phase = 'idle'; this.held = false;
    this.prop = null; this.spot = null; this.isl = null; this.actor = null; this.friend = null;
  }

  /** Cuarzo at the line, looking at his pins. */
  private home(): void {
    const f = this.friend; this.ball.x = 0; this.ball.z = LANE.from; this.ball.vx = this.ball.vz = 0;
    if (this.ballObj) this.ballObj.visible = false;
    if (!f) return;
    f.visible = true; f.critter.stop();
    const g = this.at(_w.set(0, 0, LANE.from)); f.place(g.x, g.z, this.group.rotation.y + Math.PI, this.isl); f.step = LANE.y; f.y = g.y + LANE.y;
    const c = this.at(_w.set(0, 0, LANE.end)); f.face(c.x, c.z);
  }
  private stand(p: Pin, fresh: boolean): void { p.x = p.home[0]; p.z = p.home[1]; p.vx = p.vz = 0; p.up = true; p.fall = 0; p.roll = 0; p.gone = 0; p.shown = true; p.drop = fresh ? 1 : 0; }
  private go(p: Phase): void { this.phase = p; this.since = 0; }

  cue(c: BowlCue): void {
    if (!this.active) return;
    switch (c.op) {
      case 'set':
        this.pins.forEach((p, i) => { this.stand(p, true); p.drop = 1 + (LANE.pins - p.home[1]) * 0.5 + (i % 4) * 0.07; if (c.up && !c.up[i]) p.shown = false; });
        this.home(); this.go('idle'); this.onSound('stand', 1);
        break;
      case 'aim': this.home(); this.go('aim'); this.touched = false; this.held = false; break;
      case 'roll': if (this.phase === 'aim' || this.phase === 'idle') { if (c.to !== undefined) this.aimAt = Math.max(-1, Math.min(1, c.to)); this.fell = []; this.held = false; this.go('curl'); this.onSound('curl', 1); } break;
      case 'clear': for (const p of this.pins) if (!p.up && p.shown) p.gone = Math.max(p.gone, 0.001); this.home(); this.go('idle'); break;
      case 'party': this.partyT = 0; this.actor?.critter.play('cheer'); if (this.friend?.visible) this.friend.critter.play('spin'); break;
      case 'idle': this.go('idle'); this.partyT = -1; break;
    }
  }

  update(dt: number, t: number): void {
    if (!this.active) return;
    this.since += dt; this.clock += dt;
    if (this.phase === 'aim' && !this.touched) this.aimAt = Math.sin(this.clock * SWING);
    this.pointer(dt, t);
    if (this.phase === 'curl') this.curl();
    if (this.phase === 'roll' || this.phase === 'rest') this.rolling(dt);
    this.drawPins(dt);
    this.softV += (-this.soft * 260 - this.softV * 14) * dt; this.soft += this.softV * dt;
    this.cushion.scale.set(1 + this.soft * 0.3, 1 + this.soft * 0.5, 1 - this.soft * 1.4);
    if (this.partyT >= 0) this.party(dt);
    this.near = damp(this.near, this.phase === 'roll' && this.ball.z < 0.9 || this.phase === 'rest' || this.phase === 'told' ? 1 : 0, this.near < 0.5 ? 3.4 : 4.2, dt);

    const a = this.actor;
    if (a && !a.walking) { const g = this.at(_w.set(this.ball.x * 0.6, 0.35, this.phase === 'roll' ? this.ball.z : this.phase === 'rest' || this.phase === 'told' ? LANE.pins : LANE.from - 1.2)).clone(); a.face(g.x, g.z); a.critter.lookAt(g); }
  }

  /** The arrow on the floor, and Cuarzo turned to where it points. */
  private pointer(dt: number, t: number): void {
    const on = this.phase === 'aim'; this.arrowK = damp(this.arrowK, on ? 1 : 0, 12, dt);
    this.arrow.visible = this.arrowK > 0.02; this.arrow.rotation.y = -this.aimAt * WIDE * 1.0;
    this.darts.forEach((m, i) => { const k = 0.5 + 0.5 * Math.sin(t * 6 - i * 1.1); m.scale.setScalar(Math.max(0.001, this.arrowK * (0.9 + 0.16 * k))); (m.material as THREE.MeshLambertMaterial).userData.uSelfGlow.value = 0.2 + 0.5 * k; });
    const f = this.friend; if (!f || !on) return;
    const g = this.at(_w.set(Math.sin(this.aimAt * WIDE) * 6, 0.3, LANE.from - 6)); f.face(g.x, g.z); f.critter.lookAt(null); f.critter.happy = 0.6;
  }

  private curl(): void {
    const f = this.friend, b = this.ballObj, k = this.since;
    if (k < 0.24) { if (f) f.critter.boing(-0.02); return; }
    if (b && !b.visible) {
      b.visible = true; this.spin.identity(); if (f) f.visible = false;
      const p = this.at(_w.set(0, 0.3, LANE.from)); this.particles.puff(p.x, p.y, p.z, '#FFE9DC');
    }
    if (b) { const q = clamp01((k - 0.24) / 0.3), s = easeOutBack(q); b.scale.setScalar(0.7 + 0.3 * s); b.position.set(0, LANE.y + R + Math.sin(q * Math.PI) * 0.22, LANE.from); _q.setFromAxisAngle(_ax.set(1, 0, 0), -0.2); b.quaternion.copy(this.spin); }
    if (k > 0.56) { const a = this.aimAt * WIDE; this.ball.vx = Math.sin(a) * FAST; this.ball.vz = -Math.cos(a) * FAST; this.still = 0; this.go('roll'); }
  }

  private rolling(dt: number): void {
    const b = this.ball, n = Math.max(1, Math.ceil(dt / 0.006));
    for (let i = 0; i < n; i++) step(b, this.pins, dt / n, (p, hard) => this.knock(p, hard), () => { this.onSound('wall', 1); const p = this.at(_w.set(b.x + Math.sign(b.x) * R, 0.3, b.z)); glints(this.particles, p, 6, NOTES[Math.floor(rand(0, 8))]![1], 0.8); });
    if (this.phase === 'roll') {
      if (b.vz > -1.6 && b.z > LANE.end + R) b.vz -= dt * 5; // the pins never stop him half way
      if (b.z < LANE.end + R * 0.7) {
        this.softV += 5.5; b.vz = 0.75; b.vx *= 0.2; b.z = LANE.end + R * 0.7; this.go('rest'); this.still = 0; this.onSound('stop', 1);
        const p = this.at(_w.set(b.x, 0.45, LANE.end)); this.particles.puff(p.x, p.y, p.z, '#FFD6E6'); glints(this.particles, p, 10, '#FFC4DA', 1.1);
      }
    } else { const k = Math.exp(-4 * dt); b.vx *= k; b.vz *= k; }
    const o = this.ballObj;
    if (o) {
      const v = Math.hypot(b.vx, b.vz);
      if (v > 0.01) { _q.setFromAxisAngle(_ax.set(b.vz / v, 0, -b.vx / v), (v * dt) / R); this.spin.premultiply(_q); }
      o.position.set(b.x, LANE.y + R, b.z); o.quaternion.copy(this.spin); o.scale.setScalar(1);
      this.trail -= dt; if (v > 2 && this.trail <= 0) { this.trail = 0.05; const p = this.at(_w.set(b.x + rand(-0.12, 0.12), 0.14, b.z + 0.24)); this.particles.one('puff', '#F1E2EC', { x: p.x, y: p.y, z: p.z, vx: rand(-0.35, 0.35), vy: rand(0.1, 0.4), vz: 0.5, grav: 0, drag: 2, max: 0.42, size: rand(0.35, 0.75) }); }
    }
    if (this.phase === 'rest') {
      const moving = this.pins.some(p => p.shown && ((p.vx * p.vx + p.vz * p.vz) > 0.01 || (!p.up && p.fall < 1)));
      this.still = moving ? 0 : this.still + dt;
      if ((this.still > 0.3 && this.since > 0.7) || this.since > 3) { this.unroll(); this.go('told'); this.onRolled(this.fell.slice().sort((x, y) => x - y), this.pins.filter(p => p.shown && p.up).length); }
    }
  }
  /** He opens up in front of the pins, at the side of the lane, so that none of them is hidden. */
  private unroll(): void {
    const f = this.friend; if (this.ballObj) this.ballObj.visible = false;
    if (!f) return;
    const x = this.ball.x > 0 ? 0.56 : -0.56, g = this.at(_w.set(x, 0, LANE.pins + 1.05)); f.visible = true; f.place(g.x, g.z, this.group.rotation.y, this.isl); f.step = LANE.y; f.y = g.y + LANE.y;
    this.particles.puff(g.x, g.y + 0.4, g.z, '#FFE9DC');
    const c = this.at(_w.set(x * 0.6, 0, LANE.from + 3)); f.face(c.x, c.z); f.critter.boing(0.2); f.critter.play(this.fell.length >= 7 ? 'cheer' : this.fell.length ? 'nod' : 'surprise');
  }

  private knock(p: Pin, hard: number): void {
    const v = Math.hypot(p.vx, p.vz) || 1; p.up = false; p.fall = 0; p.dx = p.vx / v; p.dz = p.vz / v; p.roll = rand(-1, 1); this.fell.push(this.pins.indexOf(p));
    this.onSound('pin', clamp01(hard / FAST));
    const q = this.at(_w.set(p.x, 0.4, p.z)); glints(this.particles, q, 5, NOTES[[0, 5, 2, 6, 4][this.pins.indexOf(p) % 5]!]![1], 1);
  }

  private drawPins(dt: number): void {
    for (const p of this.pins) {
      const o = p.obj; o.visible = p.shown; if (!p.shown) continue;
      if (p.drop > 0) { // they come down one after the other
        p.drop = Math.max(0, p.drop - dt * 1.9); const k = clamp01(p.drop), h = k * k * 1.5; o.visible = p.drop < 1; o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.position.set(p.x, LANE.y + h, p.z); if (p.drop === 0) { const q = this.at(_w.set(p.x, 0.12, p.z)); glints(this.particles, q, 2, '#FFFFFF', 0.5); }
        continue;
      }
      if (!p.up) p.fall = Math.min(1, p.fall + dt * (2.2 + p.fall * 5));
      const e = p.fall * p.fall * (3 - 2 * p.fall), a = (e * Math.PI) / 2 * 0.985;
      // it falls over its own edge: the axis lies across the way it was pushed
      _q.setFromAxisAngle(_ax.set(p.dz, 0, -p.dx), a); o.quaternion.copy(_q);
      o.rotateY(p.roll * e * 1.4);
      o.position.set(p.x - p.dx * Math.sin(a) * PIN_H * 0.32, LANE.y + Math.sin(a) * 0.105, p.z - p.dz * Math.sin(a) * PIN_H * 0.32);
      if (p.gone > 0) {
        p.gone += dt; const g = clamp01(p.gone / 0.45); o.position.y += g * g * 0.7; o.scale.setScalar(Math.max(0.001, 1 - g));
        if (g >= 1) { p.shown = false; const q = this.at(_w.copy(o.position)); glints(this.particles, q, 4, '#FFF3C4', 0.6); }
      } else o.scale.setScalar(1);
    }
  }

  private party(dt: number): void {
    const was = this.partyT; this.partyT += dt;
    for (let k = 0; k < 6; k++) { const at = 0.05 + k * 0.22; if (was < at && this.partyT >= at) { const p = this.at(_w.set(rand(-1, 1), 1.3, LANE.pins - rand(0, 1))); glints(this.particles, p, 16, NOTES[(k * 3) % 8]![1], 2); for (let i = 0; i < 10; i++) this.particles.one('rect', NOTES[Math.floor(rand(0, 8))]![i % 2 as 0 | 1], { x: p.x, y: p.y, z: p.z, vx: rand(-2, 2), vy: rand(1, 3.4), vz: rand(-1, 1.6), grav: -4, drag: 1.6, max: rand(1.4, 2.2), size: rand(1, 1.6), wx: rand(-8, 8), wy: rand(-8, 8), flutter: 3 }); } }
    if (this.partyT > 1.6) this.partyT = -1;
  }

  view(portrait: boolean): ShowView {
    const n = smoothstep(0, 1, this.near), p = this.at(_w.set(0, lerp(portrait ? 0.35 : 0.3, 0.34, n), lerp(portrait ? 0.55 : 0.2, LANE.pins - 0.35, n)));
    return { x: p.x, y: p.y, z: p.z, yaw: this.group.rotation.y, pitch: lerp(portrait ? 0.62 : 0.52, 0.66, n), across: lerp(portrait ? 2.9 : 5.2, portrait ? 3.0 : 4.2, n), tall: lerp(portrait ? 5.0 : 4.4, 2.0, n), range: 9 };
  }

  watch(a: Actor): boolean { return this.active && a === this.friend; }

  /** Where the finger is on the lane's floor: −1 … 1 to the sides of the arrow. */
  private side(ray: THREE.Ray): number | null {
    const o = _v.copy(ray.origin).sub(this.group.position).applyAxisAngle(_ax.set(0, 1, 0), -this.group.rotation.y), d = _w.copy(ray.direction).applyAxisAngle(_ax.set(0, 1, 0), -this.group.rotation.y);
    if (d.y > -0.02) return null;
    const k = (LANE.y - o.y) / d.y, x = o.x + d.x * k, z = o.z + d.z * k, ahead = LANE.from - z;
    if (Math.abs(x) > 2.4 || ahead < -1.4 || ahead > 8) return null;
    // near him a small move is a big angle: below a step ahead it counts as one
    return Math.max(-1, Math.min(1, Math.atan2(x, Math.max(1.1, ahead)) / WIDE));
  }
  down(ray: THREE.Ray): boolean { if (this.phase !== 'aim') return false; const s = this.side(ray); if (s === null) return false; this.held = this.touched = true; this.aimAt = s; return true; }
  move(ray: THREE.Ray): void { if (!this.held) return; const s = this.side(ray); if (s !== null) this.aimAt = s; }
  up(cancelled: boolean): void { if (!this.held) return; this.held = false; if (cancelled) this.touched = false; else this.onGo(); }
}
