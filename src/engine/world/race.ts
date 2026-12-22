/**
 * Carrera de Planetitas, the scene of 'race' mode: soap-box carts round a little planet. The planet turns under
 * them, so the light and the shadows stay where they are. You steer by sliding a finger; a question shows a while
 * before three bubbles float over the road, one on each lane, and you answer by driving through one.
 *
 * It runs by itself from `go` to `raceDone` and tells what happens (`raceAsk`, `raceGate`, `racePick`…): the screen
 * shows the words and keeps the score. Nothing here punishes: a wrong bubble only pops and the good one shines.
 */
import * as THREE from 'three';
import type { EquippedOutfit, NpcId } from '../../core/types';
import { NPC_LIST } from '../../data/npcs';
import { petLook } from '../../data/pets';
import type { RaceCue, RaceShow, WorldEvents } from '../api';
import { Critter } from '../critter/rig';
import { FX, MAT } from '../kit/material';
import { TAU, clamp, clamp01, damp, easeInOut, easeOut, lerp, smoothstep } from '../kit/math';
import { Bubble, LANE_COLORS } from '../race/bubbles';
import { Cart } from '../race/cart';
import { LANES, LAP, R, ROAD, type Course } from '../race/course';
import { Planet } from '../race/planet';
import { ASK, FLY, Things, arch, layTrack, rolled, word, type Item, type Track } from '../race/track';
import { wearParts } from './actor';
import { Particles } from './fx';
import { petScale } from './pet';

/** The top of the planet: far from the island, at its height (the shadows are cast there). */
export const RACE_AT = { x: -260, y: 0, z: 0 };
/** Units a second: the usual pace, while a question waits, and pushed. */
const PACE = 9.6, READ = 8.3, PUSH = 14.6;
const FONT = "'DynaPuff Variable', 'DynaPuff', ui-rounded, 'Trebuchet MS', sans-serif";
/** How far to the side a cart may go. */
const EDGE = ROAD / 2 - 0.62;
/** Little bolts that fill the bar. */
export const FULL = 10;
/** Behind the line, and sideways: the player first. */
const GRID: readonly (readonly [number, number])[] = [[-6.4, 0], [-2.8, -1.8], [-4.6, 1.8], [-8.6, -1.8]];
/** Where each rival would like to be, in units from the player, when things go so-so. */
const SEAT = [3.6, -1.2, -8.6];
/** Between these two, behind the player, a cart would fill the corner of the picture: nobody stays there. */
const BESIDE = -1, BEHIND = -9.6;

/** What a friend drives when the player has the same cart. */
const SPARE = ['cajon', 'tenis', 'nube'] as const;

/** Friends who came to watch, beside the arch: units along the road from the line, and from its edge. */
const FAN_AT: readonly (readonly [number, number])[] = [[-1.5, 1.75], [1.1, -1.7], [2.7, 1.9], [-2.6, -1.9], [4.4, -1.8], [6, 1.7]];

type Emit = <K extends keyof WorldEvents>(ev: K, payload: WorldEvents[K]) => void;
type Phase = 'space' | 'down' | 'count' | 'run' | 'end';

interface Racer {
  id: NpcId | 'me'; cart: Cart; who: Critter; pet: Critter | null;
  /** Along the road since the line, and how fast. */ s: number; v: number;
  /** Sideways from the middle of the road, how fast, and where it wants to be. */ u: number; uv: number; want: number;
  /** Over the road. */ h: number; hv: number;
  /** Seconds of push and of wobble left, and what is left of a turn on the spot (rad). */ push: number; wob: number; spin: number;
  joy: number; squash: number; squashV: number;
  /** A rival's own beat and when it changes lane, and what it looks at. */ beat: number; next: number; eye: THREE.Vector3;
  dust: number;
  /** A rival out of the picture, behind the lens, until it comes up beside. */ back: boolean;
}

const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _e = new THREE.Euler();

export class RaceScene {
  readonly group = new THREE.Group();
  private planet: Planet | null = null;
  private show: RaceShow | null = null;
  private track: Track = { items: [], gates: [], length: 1 };
  private things: Things | null = null;
  private racers: Racer[] = [];
  private bubbles: Bubble[] = [];
  private fans: { who: Critter; s: number; next: number }[] = [];
  /** Making a character takes a moment: those who watch arrive one by one, while the planet is seen from space. */
  private todo: (() => void)[] = []; private tick = 0;
  private props: THREE.Mesh[] = []; private signs: THREE.Mesh[] = [];
  private phase: Phase = 'space';
  private k = 0; private t = 0;
  /** What is under us now (units along the road). */
  private focus = 0; private from = 0;
  private gate = 0; private asked = false; private right = 0; private shine = -1; private shineT = 0;
  private next = 0; private bolts = 0; private got = 0; private lap = 0; private place = 0; private tellT = 0; private counted = 4;
  private lead = 0; private credit = 0; private pace = PACE; private secs = 0; private told = false;
  private pushK = 0; private camU = 0; private camH = 0; private roll = 0; private snap = true;
  private hold: { x0: number; u0: number; moved: boolean } | null = null;
  /** Everything stands still (the screen asks something), and the seconds that went by like that. */
  private still = false; private lost = 0;
  /** Dust and stars stay on the road while the cart goes on: they ride on a belt that slides back. */
  private belt = new THREE.Group(); private dust = new Particles();
  private streaks: THREE.InstancedMesh; private lines: { x: number; y: number; z: number; l: number }[] = [];
  /** For the look-dev page: it steers itself. */
  auto = false;

  constructor(private emit: Emit) {
    this.group.position.set(RACE_AT.x, RACE_AT.y, RACE_AT.z);
    this.belt.add(this.dust.group);
    const geo = new THREE.BoxGeometry(0.035, 0.035, 1), mat = new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0, depthWrite: false, fog: false });
    this.streaks = new THREE.InstancedMesh(geo, mat, 30); this.streaks.frustumCulled = false; this.streaks.visible = false;
    for (let i = 0; i < 30; i++) this.lines.push({ x: 0, y: 0, z: 99, l: 1 });
    this.group.add(this.belt, this.streaks);
    this.group.visible = false;
  }

  get hour(): number { return this.planet?.look.hour ?? 11; }
  get me(): Racer | undefined { return this.racers[0]; }
  /** Fine to look at: how many triangles the planet has. */
  tris(): number { return this.planet?.tris() ?? 0; }

  // ───────────────────────── a race is set up ─────────────────────────

  set(show: RaceShow): void {
    this.still = false; this.hold = null;
    const planet = !this.planet || this.show?.planet !== show.planet || this.show.seed % 5 !== show.seed % 5;
    this.clear(planet);
    this.show = show;
    if (planet) { this.planet = new Planet(show.planet, 1 + (show.seed % 5)); this.group.add(this.planet.ball, this.planet.around); this.planet.ball.position.y = -R; }
    const P = this.planet!, C = P.course;
    this.track = layTrack(show.laps, show.gates.length, show.seed);
    this.things = new Things(C, this.track, P.look.ball); P.ball.add(this.things.group);
    // the arch over the line, looking at whoever comes
    const [ca, cb] = [P.look.kerb[0], P.look.pennants[2] ?? '#7FCBEA'];
    const post = new THREE.Mesh(arch(ca, cb).build(), MAT.soft); post.castShadow = true;
    C.at(0.02, C.mid(0.02), C.road(0.02), post.position); C.stand(0.02, C.mid(0.02), -Math.atan(C.turn(0.02)), 0, post.quaternion, true);
    this.signs = ['SALIDA', 'META'].map(t => { const m = word(t, FONT); m.position.set(0, 3.27, 0.085); post.add(m); return m; });
    this.props = [post]; P.ball.add(post);
    this.bubbles = LANES.map((_, i) => { const b = new Bubble(i, FONT); b.root.visible = false; P.ball.add(b.root); return b; });
    const ride = (id: NpcId | 'me', cart: Cart, who: Critter, i: number, pet: Critter | null = null): void => {
      who.play('drive'); cart.seat.add(who.root);
      if (pet) { pet.play('sit'); cart.seat.add(pet.root); pet.root.position.set(0, 0.36, -0.44); }
      this.group.add(cart.root);
      const [s, u] = GRID[i]!;
      this.racers.push({ id, cart, who, pet, s, v: 0, u, uv: 0, want: u, h: 0, hv: 0, push: 0, wob: 0, spin: 0, joy: 0, squash: 0, squashV: 0, beat: i * 2.1 + show.seed, next: 3 + i, eye: new THREE.Vector3(), dust: 0, back: false });
    };
    const make = (look: Critter['look'], outfit: EquippedOutfit | undefined, seed: number, detail: number, scale = 1): Critter => { const c = new Critter(look, { blob: false, seed, detail, scale, bare: true }); wearParts(c, outfit); return c; };
    const pet = show.pet && show.pet.stage === 'pet' ? make(petLook(show.pet.species, show.pet.variant, show.pet.grow), show.pet.outfit, 7, 0.7, petScale(show.pet.grow) * 0.9) : null;
    ride('me', new Cart(show.cart), make(show.you.avatar, show.you.outfit, 1, 0.85), 0, pet);
    show.rivals.slice(0, 3).forEach((r, i) => { const n = NPC_LIST.find(q => q.id === r.npc)!; ride(r.npc, new Cart(r.cart !== show.cart ? r.cart : SPARE[i] !== show.cart ? SPARE[i]! : 'taza'), make(n.avatar, n.outfit, 11 + i, 0.55), i + 1); });
    const racing = new Set<string>(show.rivals.map(r => r.npc)), idle = NPC_LIST.filter(n => n.island === 'shimu' && !racing.has(n.id));
    this.todo = FAN_AT.flatMap(([s, off], i) => {
      const n = idle[(i + show.seed) % idle.length]; if (!n || i >= idle.length) return [];
      return [() => {
        const who = make(n.avatar, n.outfit, 31 + i, 0.45), side = Math.sign(off), th = s / R, u = C.mid(th) + side * (ROAD / 2 + Math.abs(off));
        C.at(th, u, C.ground(th, u), who.root.position); C.stand(th, u, side * 0.7, 0, who.root.quaternion, true);
        P.ball.add(who.root); this.fans.push({ who, s, next: 0.4 + i * 0.5 });
      }];
    });
    Object.assign(this, { phase: 'space', k: 0, focus: this.focus % LAP, gate: 0, asked: false, right: 0, shine: -1, next: 0, bolts: 0, got: 0, lap: 0, place: 0, counted: 4, lead: 0, credit: 0, pace: PACE, secs: 0, told: false, pushK: 0, snap: true, hold: null });
    this.belt.position.z = 0;
    this.sign(false);
  }

  /** What the arch says. */
  private sign(end: boolean): void { this.signs[0]!.visible = !end; this.signs[1]!.visible = end; }

  private clear(planet: boolean): void {
    for (const r of this.racers) { r.who.dispose(); r.pet?.dispose(); r.cart.dispose(); }
    this.racers = [];
    for (const f of this.fans) f.who.dispose(); this.fans = []; this.todo = [];
    for (const b of this.bubbles) b.dispose(); this.bubbles = [];
    this.things?.dispose(); this.things = null;
    for (const m of this.signs) { m.geometry.dispose(); const k = m.material as THREE.MeshBasicMaterial; k.map?.dispose(); k.dispose(); } this.signs = [];
    for (const m of this.props) { m.geometry.dispose(); m.parent?.remove(m); } this.props = [];
    if (planet) { this.planet?.dispose(); this.planet = null; }
  }

  enter(): void { this.group.visible = true; this.snap = true; }
  leave(): void { this.group.visible = false; this.clear(true); this.show = null; this.phase = 'space'; }

  cue(c: RaceCue): void {
    const me = this.me; if (!me) return;
    if (c.op === 'hold') { this.still = c.on; this.hold = null; if (!c.on) me.want = LANES[this.near(me.want)]!; return; }
    if (this.still) return;
    if (c.op === 'go') { if (this.phase === 'space') { this.phase = 'down'; this.k = 0; this.from = this.focus; } }
    else if (c.op === 'lane') this.lane(c.by);
    else if (c.op === 'turbo') { if (this.phase === 'run' && this.bolts >= FULL) { this.bolts = 0; me.push = Math.max(me.push, 2.3); me.joy = 1; this.credit += 3; this.say('turbo'); this.emit('racePick', { n: 0, full: false }); } }
    else if (c.op === 'skip') { if (this.phase === 'down' || this.phase === 'space') { this.phase = 'count'; this.k = 0; this.focus = me.s; this.snap = true; } }
  }
  private say(what: WorldEvents['raceSound']): void { this.emit('raceSound', what); }

  // ───────────────────────── the finger ─────────────────────────

  down(x: number): void { const me = this.me; if (me && !this.still) this.hold = { x0: x, u0: me.want, moved: false }; }
  move(x: number, wide: number): void {
    const me = this.me, h = this.hold; if (!me || !h) return;
    const dx = x - h.x0;
    if (Math.abs(dx) > 9) h.moved = true;
    if (h.moved && this.phase !== 'end') me.want = clamp(h.u0 + dx * (ROAD / Math.min(wide * 0.7, 430)), -EDGE, EDGE);
  }
  /** Let go: the cart settles on the nearest lane. A tap moves one lane to that side. */
  up(x: number, wide: number): void {
    const me = this.me, h = this.hold; this.hold = null; if (!me || !h) return;
    if (!h.moved) this.lane(x < wide / 2 ? -1 : 1); else me.want = LANES[this.near(me.want)]!;
  }
  private near(u: number): 0 | 1 | 2 { return u < -0.9 ? 0 : u > 0.9 ? 2 : 1; }
  private lane(by: -1 | 1): void { const me = this.me; if (me && this.phase !== 'end') me.want = LANES[clamp(this.near(me.want) + by, 0, 2)]!; }

  // ───────────────────────── every frame ─────────────────────────

  update(dt: number, t: number): void {
    const P = this.planet, me = this.me; if (!P || !me) return;
    if (this.still) { this.lost += dt; return; }
    t -= this.lost;
    this.t += dt;
    if (this.phase === 'space') this.focus += dt * 3.4;
    else if (this.phase === 'down') {
      this.k = Math.min(1, this.k + dt / 2.7);
      let d = (me.s - this.from) % LAP; if (d > LAP / 2) d -= LAP; if (d < -LAP / 2) d += LAP;
      this.focus = this.from + d * easeInOut(Math.min(1, this.k * 1.12));
      if (this.k >= 1) { this.phase = 'count'; this.k = 0; this.focus = me.s; }
    } else if (this.phase === 'count') {
      this.k += dt;
      const n = 3 - Math.floor(Math.max(0, this.k - 0.35) / 0.85);
      if (this.k > 0.35 && n < this.counted) {
        this.counted = n; this.emit('raceCount', { n: Math.max(0, n) as 0 | 1 | 2 | 3 }); this.say(n > 0 ? 'count' : 'go');
        for (const r of this.racers) { r.squashV -= n > 0 ? 1.6 : 0; if (n <= 0) r.joy = 1; }
        if (n <= 0) { this.phase = 'run'; me.push = 0.7; }
      }
    } else this.race(dt, t);
    if (this.phase === 'run' || this.phase === 'end') this.focus = me.s;

    // the planet turns under them
    const th = this.focus / R;
    P.ball.rotation.x = th;
    P.update(t, th % TAU, this.phase === 'space' || this.phase === 'down');
    if (this.phase !== 'space' && this.phase !== 'down') this.belt.position.z = this.focus - GRID[0]![0];
    this.things!.update(t, this.phase === 'space' ? -99 : me.s);
    for (const r of this.racers) this.stand(r, dt, t);
    this.watch(dt, t);
    this.shiny(dt, t);
    this.dust.update(dt);
    this.wind(dt);
  }

  private race(dt: number, t: number): void {
    const me = this.me!, T = this.track, run = this.phase === 'run';
    if (run) this.secs += dt; else this.k += dt;
    const waits = run && this.asked;
    if (this.auto) this.pilot(t);
    this.drive(me, dt, run ? (me.push > 0 ? PUSH : waits ? READ : PACE) * (me.wob > 0 ? 0.52 : 1) : lerp(8, 4.6, clamp01(this.k / 2)));
    this.pace = damp(this.pace, me.v, 0.45, dt);
    this.credit = damp(this.credit, 0, 0.06, dt);
    const ratio = this.gate ? this.right / this.gate : 0.6;
    this.lead = damp(this.lead, (ratio - 0.5) * 13 * Math.min(1, this.gate / 3) + this.credit, 0.6, dt);
    for (let i = 1; i < this.racers.length; i++) this.rival(this.racers[i]!, i - 1, dt, t);
    this.apart(dt);
    if (run) this.pick(t);
    // the questions (a turbo never takes reading time: the bubbles fly ahead as fast as it goes)
    if (run && this.asked && me.push > 0) { const at = T.gates[this.gate]!, room = (T.gates[this.gate + 1] ?? T.length + ASK) - ASK - 8; if (at < room) T.gates[this.gate] = Math.min(room, at + Math.max(0, me.v - READ) * dt); }
    const g = T.gates[this.gate];
    if (run && g !== undefined) {
      if (!this.asked && me.s > g - ASK) {
        this.asked = true;
        this.show!.gates[this.gate]!.options.forEach((o, i) => this.bubbles[i]!.set(o));
        this.emit('raceAsk', { gate: this.gate, secs: ASK / READ });
      }
      if (me.s > g - 0.5) this.answer(g);
    }
    // the lap, the place
    const lap = Math.floor(me.s / LAP);
    if (run && lap > this.lap && me.s < T.length) { this.lap = lap; this.sign(lap >= this.show!.laps - 1); this.emit('raceLap', { lap: lap + 1 }); this.say('lap'); }
    if (run) {
      const now = 1 + this.racers.filter(r => r !== me && r.s > me.s + (this.place && this.racers.length ? 0.5 : 0)).length;
      if (now !== this.place) { if (this.place && now < this.place) this.say('pass'); this.place = now; this.emit('racePlace', { place: now }); }
    }
    this.tellT -= dt;
    if (this.tellT <= 0) { this.tellT = 0.2; const f = (s: number): number => clamp01(s / T.length); this.emit('raceAt', { me: f(me.s), rivals: this.racers.slice(1).map(r => f(r.s)) }); }
    if (run && me.s >= T.length) {
      this.phase = 'end'; this.k = 0; this.place = 1 + this.racers.filter(r => r !== me && r.s > me.s).length;
      me.push = 0; me.want = 0; me.joy = 1; this.say('finish');
      this.at(me, 0, 0.6, _p); this.dust.burst('levelup', _p.x, _p.y, _p.z - this.belt.position.z, _p.y - 0.6);
    }
    if (!run) {
      me.joy = Math.max(me.joy, 0.9 * (0.5 + 0.5 * Math.sin(this.k * 2.6)));
      if (!this.told && this.k > 2.5) {
        this.told = true;
        const order = [...this.racers].sort((a, b) => (a === me || b === me ? 0 : b.s - a.s));
        const rest = order.filter(r => r !== me); rest.splice(this.place - 1, 0, me);
        this.emit('raceDone', { place: this.place, right: this.right, asked: T.gates.length, bolts: this.got, secs: Math.round(this.secs), order: rest.map(r => r.id) });
      }
    }
  }

  /** One cart goes on: along the road, sideways like on a spring, and through the air. */
  private drive(r: Racer, dt: number, to: number): void {
    r.push = Math.max(0, r.push - dt); r.wob = Math.max(0, r.wob - dt);
    r.v = damp(r.v, to, r.push > 0 ? 5 : r.wob > 0 ? 7 : 1.9, dt); r.s += r.v * dt;
    const n = dt > 0.025 ? 2 : 1, h = dt / n;
    for (let i = 0; i < n; i++) { r.uv += ((r.want - r.u) * 95 - r.uv * 17.5) * h; r.u = clamp(r.u + r.uv * h, -EDGE - 0.1, EDGE + 0.1); }
    r.spin = Math.max(0, r.spin - dt * 9.5); r.joy = Math.max(0, r.joy - dt * 0.85);
    // up the ramp, and into the air from its end
    const ramp = this.under(r), was = r.h;
    if (ramp >= 0) { r.h = Math.max(r.h, ramp * 0.72); r.hv = 0; if (ramp > 0.86) { r.hv = FLY.up; r.joy = 1; if (r === this.me) this.say('jump'); } }
    else if (r.h > 0 || r.hv > 0) {
      r.hv -= FLY.g * dt; r.h += r.hv * dt;
      if (r.h <= 0) { r.h = 0; if (r.hv < -2.4) { r.squashV -= 2.8; if (r === this.me && was > 0.02) this.say('land'); this.at(r, 0, 0.05, _p); for (let i = 0; i < 4; i++) this.dust.puff(_p.x + (i - 1.5) * 0.3, _p.y, _p.z - this.belt.position.z, '#FFF6E4'); } r.hv = 0; }
    }
  }
  /** How far up a ramp it is (0 … 1), or −1. */
  private under(r: Racer): number {
    if (r.hv > 0 || r.h > 0.95) return -1;
    for (const q of this.track.items) {
      if (q.s > r.s + 2) break;
      if (q.kind !== 'ramp' || q.s < r.s - 1.15 || Math.abs(q.u - r.u) > 1.05) continue;
      const k = (r.s - (q.s - 1.05)) / 2.1;
      if (k >= 0 && k <= 1.02) return Math.min(1, k);
    }
    return -1;
  }

  private rival(r: Racer, i: number, dt: number, t: number): void {
    const me = this.me!, end = this.phase === 'end', at = r.s - me.s;
    const off = SEAT[i]! - this.lead + 2.5 * Math.sin(t * (0.21 + i * 0.05) + r.beat);
    // beside the player or well behind; and from one to the other quickly, on the left, away from the button
    r.back = r.back ? off < -3 : off < -5.6;
    const seat = r.back ? Math.min(off, BEHIND) : Math.max(off, BESIDE), through = !end && at < BESIDE - 0.5 && at > BEHIND + 0.8;
    if (through) { r.want = this.near(me.want) === 0 ? LANES[1]! : LANES[0]!; r.next = Math.max(r.next, 0.6); }
    this.drive(r, dt, end ? clamp(me.v + (me.s - 3 - i * 1.9 - r.s) * 0.5, 2.5, 9)
      : through ? this.pace + (r.back ? -7 : 6.5) : clamp(this.pace + (seat - at) * 0.3, 5.2, 13.6));
    r.next -= dt;
    if (r.next <= 0) {
      r.next = 1.6 + ((Math.sin(r.beat * 9 + t) + 1) / 2) * 2.4; r.beat += 1.7;
      const free = LANES.filter(u => !this.racers.some(o => o !== r && Math.abs(o.s - r.s) < 3.4 && Math.abs(o.want - u) < 0.9));
      if (free.length) r.want = free[Math.floor(((Math.sin(r.beat * 5.3) + 1) / 2) * 0.999 * free.length)]! + Math.sin(r.beat) * 0.2;
    }
    // they hop over what rolls
    for (const q of this.track.items) { if (q.s > r.s + 2.6) break; if (q.kind === 'ball' && !q.got && q.s > r.s + 0.6 && r.h === 0 && Math.abs(rolled(q, t) - r.u) < 1.3) { r.hv = 3.9; r.h = 0.01; } }
  }

  /** Carts do not go through each other: the friends make room. */
  private apart(dt: number): void {
    const L = this.racers;
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i]!, b = L[j]!, ds = Math.abs(a.s - b.s), du = a.u - b.u;
      if (ds > 1.5 || Math.abs(du) > 1.12 || Math.abs(a.h - b.h) > 0.7) continue;
      const push = (1.12 - Math.abs(du)) * (du >= 0 ? 1 : -1) * Math.min(1, dt * 11), k = i === 0 ? 0.12 : 0.5;
      a.u = clamp(a.u + push * k, -EDGE, EDGE); b.u = clamp(b.u - push * (1 - k), -EDGE, EDGE);
      if (i > 0) a.want = a.u; b.want = clamp(b.u, -1.9, 1.9);
      if (ds < 1.1 && i === 0) b.s += (b.s < a.s ? -1 : 1) * dt * 1.6;
    }
  }

  /** What the player touches on the road. */
  private pick(t: number): void {
    const me = this.me!, L = this.track.items;
    while (this.next < L.length && L[this.next]!.s < me.s - 2) this.next++;
    for (let i = this.next; i < L.length; i++) {
      const q = L[i]!; if (q.s > me.s + 1.4) break;
      if (q.got) continue;
      const ds = Math.abs(q.s - me.s), du = Math.abs((q.kind === 'ball' ? rolled(q, t) : q.u) - me.u);
      if (q.kind === 'bolt') {
        if (ds > 0.85 || du > 0.86 || Math.abs(q.h - me.h) > 1.05) continue;
        q.got = true; this.got++; this.pop(q, '#FFE27A');
        if (this.bolts < FULL) { this.bolts++; this.emit('racePick', { n: this.bolts, full: this.bolts >= FULL }); this.say(this.bolts >= FULL ? 'full' : 'bolt'); } else this.say('bolt');
      } else if (q.kind === 'pad') {
        if (ds > 1.3 || du > 1 || me.h > 0.3) continue;
        q.got = true; me.push = Math.max(me.push, 1.05); me.joy = Math.max(me.joy, 0.6); this.credit += 0.8; this.say('pad');
      } else if (q.kind === 'ball') {
        if (ds > 0.95 || du > 0.98 || me.h > 0.75) continue;
        q.got = true; me.wob = 0.75; me.spin = TAU; me.push = 0; me.squashV -= 2; me.joy = 0; this.credit -= 1.4; this.say('bump');
        this.at(me, 0, 0.7, _p); this.dust.burst('stars', _p.x, _p.y - 0.4, _p.z - this.belt.position.z - 0.6, _p.y - 0.7);
      }
    }
  }
  private pop(q: Item, color: string): void {
    const C = this.planet!.course, th = q.s / R; C.at(th - this.focus / R, C.mid(th) + q.u, C.road(th) + q.h + 0.6, _p); _p.y -= R;
    this.dust.sparkle(_p.x, _p.y, _p.z - this.belt.position.z, 4, color);
  }

  private answer(g: number): void {
    const me = this.me!, lane = this.near(me.u), G = this.show!.gates[this.gate]!, ok = lane === G.right, C = this.planet!.course;
    this.bubbles[lane]!.burst();
    const th = g / R; C.at(th - this.focus / R, C.mid(th) + LANES[lane]!, C.road(th) + 1, _p); _p.y -= R;
    this.dust.sparkle(_p.x, _p.y, _p.z - this.belt.position.z, ok ? 16 : 7, ok ? undefined : LANE_COLORS[lane]);
    if (ok) { this.right++; me.push = Math.max(me.push, 1.9); me.joy = 1; this.say('right'); }
    else { me.wob = Math.max(me.wob, 0.3); this.shine = G.right; this.shineT = 0; this.say('wrong'); }
    this.emit('raceGate', { gate: this.gate, lane, ok });
    this.gate++; this.asked = false;
  }

  /** The bubbles: they grow when they come over the horizon; after a wrong one the good one shines. */
  private shiny(dt: number, t: number): void {
    const me = this.me!, C = this.planet!.course;
    const i = this.asked ? this.gate : this.gate - 1, g = this.track.gates[i], cam = this.cam;
    if (this.shine >= 0) { this.shineT += dt; if (this.shineT > 1.1) this.shine = -1; }
    this.bubbles.forEach((b, k) => {
      const far = g === undefined || this.phase === 'space' || this.phase === 'down' ? 99 : g - me.s;
      const near = far > 0 ? smoothstep(44, 33, far) : far > -7 ? 1 : 0;
      if (near <= 0 || !cam) { b.root.visible = false; return; }
      const th = g! / R, u = C.mid(th) + LANES[k]!, up = this.shine === k ? easeOut(Math.min(1, this.shineT / 0.4)) : 0;
      // they come in high, over whoever goes ahead, and sink to the road at the end
      C.at(th, u, C.road(th) + 1.02 + 1.75 * smoothstep(5, 17, far) + Math.sin(t * 1.7 + k * 2) * 0.07 + up * 0.9, b.root.position); C.stand(th, u, 0, 0, b.root.quaternion);
      b.update(dt, t, cam, near * (1 + up * 0.22));
      if (up > 0 && Math.random() < dt * 16) { C.at(th - this.focus / R, u + (Math.random() - 0.5) * 1.6, C.road(th) + 1.9 + (Math.random() - 0.5) * 1.6, _p); _p.y -= R; this.dust.sparkle(_p.x, _p.y, _p.z - this.belt.position.z, 1); }
    });
  }
  private cam: THREE.PerspectiveCamera | null = null;

  /** A place beside a cart, in this scene's own space. */
  private at(r: Racer, back: number, h: number, out: THREE.Vector3): THREE.Vector3 {
    const C = this.planet!.course, th = (r.s - back) / R;
    C.at(th - this.focus / R, C.mid(th) + r.u, C.road(th) + r.h + h, out); out.y -= R; return out;
  }

  private stand(r: Racer, dt: number, t: number): void {
    const C = this.planet!.course, th = r.s / R, rel = th - this.focus / R, air = r.h > 0.05, far = Math.abs(rel) > 1.1;
    r.cart.root.visible = !far; if (far) return;
    this.at(r, 0, 0, r.cart.root.position);
    const on = this.under(r) >= 0;
    const yaw = Math.atan(C.turn(th)) + clamp(r.uv * 0.075, -0.5, 0.5) + r.spin + Math.sin(t * 26) * 0.16 * Math.min(1, r.wob * 2.5);
    C.stand(rel, C.mid(th) + r.u, yaw, Math.atan(C.climb(th)) + (on ? 0.32 : air ? clamp(r.hv * 0.07, -0.4, 0.36) : 0), r.cart.root.quaternion);
    // it leans into the turn and squashes when it lands
    r.squashV += (-r.squash * 260 - r.squashV * 15) * dt; r.squash = clamp(r.squash + r.squashV * dt, -0.3, 0.3);
    const turn = clamp(r.uv * 0.16, -1, 1);
    r.cart.body.rotation.z = damp(r.cart.body.rotation.z, -turn * 0.17, 10, dt);
    r.cart.body.scale.set(1 - r.squash * 0.5, 1 + r.squash, 1 - r.squash * 0.5);
    r.cart.update(dt, t, r.v, -turn * 0.5, air);
    r.who.wheel.turn = damp(r.who.wheel.turn, turn, 9, dt); r.who.wheel.joy = damp(r.who.wheel.joy, r.joy > 0.25 ? 1 : 0, 12, dt); r.who.happy = r.who.wheel.joy;
    // a friend who goes beside you turns to look at you
    const me = this.me!, beside = r !== me && Math.abs(r.s - me.s) < 2.6 && this.phase === 'run';
    if (beside) { // (a character only knows how it is turned itself, not the cart it sits in)
      this.at(me, 0, 0, r.eye).sub(r.cart.root.position).applyQuaternion(_q.copy(r.cart.root.quaternion).invert());
      r.eye.y += 0.95; r.eye.add(r.cart.root.position).add(this.group.position);
    }
    r.who.lookAt(beside ? r.eye : null);
    r.who.update(dt, t); r.pet?.update(dt, t);
    if (r.pet) r.pet.root.position.y = 0.36 + Math.abs(Math.sin(t * 7)) * 0.03 * (air ? 3 : 1);
    // what it leaves behind
    if ((r.dust -= dt) <= 0 && r.v > 3 && Math.abs(rel) < 0.5) {
      r.dust = r.push > 0 ? 0.03 : 0.13;
      this.at(r, 0.75, r.push > 0 ? 0.45 : 0.06, _p);
      if (r.push > 0) this.dust.sparkle(_p.x + (Math.random() - 0.5) * 0.4, _p.y, _p.z - this.belt.position.z, 1, ['#FFE27A', '#FF9CC0', '#8FE6E0', '#FFFFFF'][Math.floor(Math.random() * 4)]);
      else if (!air) this.dust.puff(_p.x, _p.y, _p.z - this.belt.position.z, '#FFF3DC');
    }
  }

  /** Those beside the arch: they wave, jump and dance while the race goes by. */
  private watch(dt: number, t: number): void {
    if (this.todo.length && ++this.tick % 4 === 0) this.todo.shift()!();
    for (const f of this.fans) {
      let d = (f.s - this.focus) % LAP; if (d > LAP / 2) d -= LAP; if (d < -LAP / 2) d += LAP;
      const near = Math.abs(d) < 34; f.who.root.visible = near || this.phase === 'space' || this.phase === 'down';
      if (!near) continue;
      if ((f.next -= dt) <= 0) { f.next = 1.7 + Math.random() * 1.6; const joy = this.phase === 'run' || this.phase === 'end'; f.who.play(Math.random() < (joy ? 0.6 : 0.3) ? 'cheer' : 'wave'); f.who.happy = joy ? 1 : 0.4; }
      f.who.update(dt, t);
    }
  }

  /** Lines of air when it is pushed. */
  private wind(dt: number): void {
    const me = this.me!; this.pushK = damp(this.pushK, me.push > 0 && this.phase === 'run' && !this.show?.calm ? 1 : 0, me.push > 0 ? 6 : 2.6, dt);
    const on = this.pushK > 0.04; this.streaks.visible = on; if (!on) return;
    (this.streaks.material as THREE.MeshBasicMaterial).opacity = 0.5 * this.pushK;
    this.lines.forEach((l, i) => {
      l.z += dt * 52;
      if (l.z > 9) { const a = Math.random() * TAU, r = 2.6 + Math.random() * 4.4; l.x = Math.cos(a) * r * 1.15; l.y = 2.1 + Math.sin(a) * r * 0.75; l.z = -34 - Math.random() * 16; l.l = 1.6 + Math.random() * 3; if (l.y < 0.25) l.y = 0.25 + Math.random() * 3; }
      const drop = l.z < 0 ? (l.z * l.z) / (2 * R) : 0;
      this.streaks.setMatrixAt(i, _m.compose(_s.set(l.x, l.y - drop * 0.6, l.z), _q.setFromEuler(_e.set(l.z < 0 ? -l.z / R * 0.6 : 0, 0, 0)), _b.set(1, 1, l.l)));
    });
    this.streaks.instanceMatrix.needsUpdate = true;
  }

  /** It drives itself: over the bolts and through the right bubble (the look-dev page). */
  private pilot(t: number): void {
    const me = this.me!, g = this.track.gates[this.gate];
    if (g !== undefined && g - me.s < 14 && this.asked) { me.want = LANES[this.show!.gates[this.gate]!.right]!; return; }
    const q = this.track.items.find(i => i.s > me.s + 1.5 && i.s < me.s + 9 && i.kind !== 'ball'), b = this.track.items.find(i => i.kind === 'ball' && !i.got && i.s > me.s && i.s < me.s + 6);
    if (b) me.want = rolled(b, t + (b.s - me.s) / me.v) > 0 ? -1.8 : 1.8; else if (q) me.want = q.u;
  }

  // ───────────────────────── the camera ─────────────────────────

  /** Films it: from space, down to the road, behind the cart, and round it at the end. `ins` = px of the screen that panels cover. */
  film(dt: number, cam: THREE.PerspectiveCamera, w: number, h: number, ins: { top: number; right: number; bottom: number; left: number }): void {
    this.cam = cam;
    const P = this.planet, me = this.me; if (!P || !me || !w || !h) return;
    const C: Course = P.course, aspect = w / h, tall = aspect < 1;
    const base = tall ? 58 : aspect > 1.8 ? 45 : 50, fov = base + this.pushK * (tall ? 7 : 9);
    const freeW = Math.max(120, w - ins.left - ins.right), freeH = Math.max(120, h - ins.top - ins.bottom), G = this.group.position;
    // behind the cart
    const back = tall ? 7 : 5.7, high = tall ? 4.7 : aspect > 1.8 ? 2.9 : 3.35, ahead = tall ? 7.5 : 9;
    const ks = this.snap ? 1 : 1 - Math.exp(-6.5 * dt);
    this.camU += (me.u - this.camU) * ks; this.camH += (me.h * 0.4 - this.camH) * (this.snap ? 1 : 1 - Math.exp(-5 * dt));
    const thc = (this.focus - back) / R, tha = (this.focus + ahead) / R, f = this.focus / R;
    C.at(thc - f, C.mid(thc) + this.camU * 0.66, C.road(thc) + high + this.camH, _a); _a.y -= R;
    C.at(tha - f, C.mid(tha) + this.camU * 0.42, C.road(tha) + 0.5 + this.camH * 0.6, _b); _b.y -= R;
    const bend = clamp((C.turn(tha) - C.turn(thc)) * 0.42, -0.16, 0.16) - clamp(me.uv * 0.012, -0.06, 0.06);
    this.roll = this.snap ? bend : damp(this.roll, bend, 4, dt);
    let roll = this.roll;
    if (this.phase === 'space' || this.phase === 'down') {
      // the whole planet, as far as the free part of the screen asks for
      const half = Math.atan(Math.tan((base * Math.PI) / 360) * Math.min(freeH / h, (freeW / w) * aspect)), dist = (R + 8) / Math.sin(half), el = 0.36, az = Math.sin(this.t * 0.16) * 0.24;
      _p.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist); _p.y -= R; _s.set(0, -R, 0);
      const k = this.phase === 'down' ? easeInOut(this.k) : 0;
      _a.lerpVectors(_p, _a, k); _b.lerpVectors(_s, _b, easeInOut(Math.min(1, k * 1.35))); roll *= k;
    } else if (this.phase === 'end') {
      // round to the front, to see the faces
      const k = easeInOut(clamp01(this.k / 2.1)), a = lerp(0, 2.62, k), d = lerp(back, tall ? 4.9 : 4.3, k), y = lerp(high, 1.5, k);
      this.at(me, 0, 0, _p);
      _a.lerp(_s.set(_p.x + Math.sin(a) * d, _p.y + y, _p.z + Math.cos(a) * d), smoothstep(0, 0.25, k)); _b.lerp(_s.set(_p.x, _p.y + 0.72, _p.z), smoothstep(0, 0.4, k)); roll *= 1 - k;
    } else if (this.phase === 'count') { const z = 1 - 0.1 * smoothstep(0, 2.6, this.k); _a.lerp(_b, 1 - z); }
    this.snap = false;
    cam.position.copy(_a).add(G); cam.lookAt(_b.add(G)); cam.rotateZ(roll);
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    const ox = (ins.left - ins.right) / 2, oy = (ins.top - ins.bottom) / 2;
    if (Math.abs(ox) > 0.5 || Math.abs(oy) > 0.5) cam.setViewOffset(w, h, -ox, -oy, w, h); else if (cam.view?.enabled) cam.clearViewOffset();
  }

  /** After dark a warm light goes with the player. */
  lamp(lamp: THREE.PointLight): void {
    const me = this.me; if (!me) return;
    this.at(me, -0.6, 2.2, lamp.position); lamp.position.add(this.group.position);
    lamp.color.set('#FFE3B8'); lamp.distance = 13; lamp.intensity = 4.2 * FX.uGlow.value;
  }

  dispose(): void { this.clear(true); this.streaks.geometry.dispose(); (this.streaks.material as THREE.Material).dispose(); this.dust.dispose(); this.group.parent?.remove(this.group); }
}
