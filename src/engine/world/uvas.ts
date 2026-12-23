/**
 * Las doce uvas: the table on the beach under the paper moon, at midnight. A grape for every stroke of the bell; at the
 * twelfth the moon wakes up, comes loose and flies away, the new year is written in lights, and then the sky belongs to
 * whoever touches it. The screen asks, counts and keeps the time; this only draws, so any cue is safe at any moment.
 */
import * as THREE from 'three';
import { FIRE_SHAPES } from '../../data/fireShapes';
import type { FireShape } from '../../data/schema';
import type { GrapeCue, GrapeMoment, GrapeSound } from '../api';
import { MAT } from '../kit/material';
import { Geo } from '../kit/geo';
import { clamp01, damp, lerp, smoothstep } from '../kit/math';
import { col } from '../kit/palette';
import { MOON, PaperMoon } from '../models/paperMoon';
import { HEAP, grapeHeap, lanterns, uvasTable } from '../models/props/uvas';
import type { Stage } from '../render/stage';
import type { Actor } from './actor';
import { BURSTS, Fireworks, type Rocket } from './fireworks';
import type { Particles } from './fx';
import type { Island, PropInst, SpotInst } from './island';
import { glints, rand, type ShowView, type SpotShow } from './spotShow';

/** Round the table, from its foot: the player, Miss Robin, and whoever of the family is on the island. */
const PLACES: [number, number][] = [[-1.14, 0.36], [1.14, 0.36], [-1.92, -0.16], [1.92, -0.16], [-2.6, -0.75]];
/** Where the camera looks from (over the water, the Faro to one side of the moon), and how far away a rocket opens. */
const YAW = -0.09, FAR = 40;
const DARK_TOP = new THREE.Color('#0F1040'), DARK_LOW = new THREE.Color('#37397F');
const FLIGHT = 0.46;
const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)]!;
const toward = (x: number, to: number, by: number): number => (x < to ? Math.min(to, x + by) : Math.max(to, x - by));

interface Bite { mesh: THREE.Mesh; who: Guest; t: number }
interface Guest { a: Actor; x: number; z: number; next: number }

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Vector3(), _c = new THREE.Color();

export class GrapeShow implements SpotShow {
  readonly group = new THREE.Group();
  /** The table and what hangs over it; the lights of the sky are in the world. */
  private base = new THREE.Group();
  onAt: (what: GrapeMoment) => void = () => undefined;
  /** `at` −1 (left) … 1 (right), `hard` 0 … 1. */
  onSound: (what: GrapeSound, at: number, hard: number) => void = () => undefined;

  private built = false; private isl: Island | null = null; private spot: SpotInst | null = null;
  private away: PropInst[] = [];
  private moon!: PaperMoon; private heap!: THREE.Mesh; private heapK = 0; private heapV = 0; private no = 9;
  private fw = new Fireworks(4200);
  private guests: Guest[] = [];
  private bites: Bite[] = []; private loose: THREE.Mesh[] = [];

  /** At the table, on the way to the sky, or the sky is theirs. */
  private mode: 'table' | 'rise' | 'sky' = 'table';
  private clock = 0; private due: { at: number; fn: () => void }[] = [];
  /** 0 = the camera is at the table … 1 = it looks at the sky; how far the moon has gone, and how fast it goes. */
  private skyK = 0; private flown = 0; private pace = 1;
  private paint: FireShape | null = null; private lastFree = '';
  /** The free part of the picture is wide (whatever the screen is): the moon keeps to one side and the lights have the middle. */
  private wide = false; private side = 3.9;
  /** Fingers on the sky, and where each left its last light. */
  private fingers = new Map<number, THREE.Vector3>(); private dustT = 0;
  private cam: THREE.PerspectiveCamera | null = null;
  /** The night of the party (0 = the hour of the clock), and the light a rocket throws. */
  private night = 0; private flash = 0; private flashC = new THREE.Color('#FFFFFF'); private lastOpen = new THREE.Vector3();

  constructor(protected particles: Particles) {
    this.group.visible = false; this.group.add(this.base, this.fw.mesh);
    this.fw.onSound = (what, at, hard) => this.onSound(what, at, hard);
    this.fw.onOpen = (color, k) => { this.flash = Math.min(1, Math.max(this.flash, k)); this.flashC.set(color); this.wow(k); };
  }

  get active(): boolean { return this.group.visible; }
  private at(x: number, y: number, z: number, out = new THREE.Vector3()): THREE.Vector3 { return out.set(x, y, z).add(this.base.position); }

  private build(): void {
    if (this.built) return;
    this.built = true;
    const { hard, soft } = uvasTable();
    lanterns(hard, soft);
    const a = new THREE.Mesh(hard.build(), MAT.solid), b = new THREE.Mesh(soft.build(), MAT.soft);
    this.heap = new THREE.Mesh(grapeHeap().build(), MAT.soft); this.heap.position.set(...HEAP);
    for (const m of [a, b, this.heap]) m.castShadow = true; a.receiveShadow = true;
    this.moon = new PaperMoon(1);
    this.base.add(a, b, this.heap, this.moon.group);
    for (const [c, l] of [['#8FD35F', '#CFF59A'], ['#8A63D6', '#C6A6FF']] as const) for (let i = 0; i < 5; i++) {
      const g = new Geo(); g.ball(0.075, { c: { y: [c, l] }, glow: 0.25 }, 12); g.ball(0.018, { at: [-0.028, 0.035, 0.055], c: '#FFFFFF', glow: 0.6 }, 6);
      const m = new THREE.Mesh(g.build(), MAT.soft); m.castShadow = true; m.visible = false; this.group.add(m); this.loose.push(m);
    }
  }

  // ───────────────────────────── who is there ─────────────────────────────

  private before(q: PropInst): boolean {
    const x = q.x - this.base.position.x, z = q.z - this.base.position.z, s = Math.sin(YAW), c = Math.cos(YAW), far = x * s + z * c, side = x * c - z * s;
    return far > 1.6 && far < 15 && Math.abs(side) < 1.6 + far * 0.24;
  }

  enter(spot: SpotInst, isl: Island | null, player: Actor | null, friend: Actor | null): void {
    if (this.active && this.spot === spot && this.guests[0]?.a === player) return;
    this.build();
    if (this.active) this.exit();
    this.spot = spot; this.isl = isl;
    const p = spot.prop;
    this.base.position.set(p?.x ?? spot.x, p?.y ?? spot.y, p?.z ?? spot.z);
    this.away = (isl?.props ?? []).filter(q => q.obj && (q === p || q.def.id === 'uvas_moon' || this.before(q)));
    for (const q of this.away) q.obj!.visible = false;
    this.group.visible = true;
    this.moon.reset(false); this.flown = 0; this.skyK = 0; this.start();
    this.guests = [];
    if (player) this.join(player, 0);
    if (friend) this.join(friend, 1);
  }

  /** The family that is on the island comes too. */
  family(list: Actor[]): void { if (this.active) list.slice(0, 3).forEach((a, i) => this.join(a, 2 + i)); }

  private join(a: Actor, k: number): void {
    const isl = this.isl, g = this.at(PLACES[k]![0], 0, PLACES[k]![1]);
    this.guests.push({ a, x: g.x, z: g.z, next: rand(0.4, 2) });
    a.critter.stop(); a.rideOff = true; a.visible = true;
    if (!isl) return;
    // who comes from the other end of the island turns up from between the houses
    if (Math.hypot(a.x - g.x, a.z - g.z) > 7) { const s = isl.nav.nearestOpen(g.x + Math.sign(PLACES[k]![0]) * 1.5, g.z - 2.4, 4) ?? [g.x, g.z]; a.place(s[0], s[1], 0, isl); }
    const path = isl.nav.path(a.x, a.z, g.x, g.z);
    if (path?.length) a.follow(path, k ? 3 : 3.8);
  }

  exit(): void {
    if (!this.active) return;
    for (const q of this.away) q.obj!.visible = !q.hidden;
    this.away = [];
    this.start(); this.group.visible = false;
    for (const { a } of this.guests) { a.critter.stop(); a.critter.lookAt(null); a.step = 0; }
    this.guests = []; this.spot = null; this.isl = null;
  }

  // ───────────────────────────── cues ─────────────────────────────

  private after(s: number, fn: () => void): void { this.due.push({ at: this.clock + s, fn }); }
  /** Nothing pending: the table, quiet. */
  private start(): void {
    this.due.length = 0; this.clock = 0; this.fw.clear(); this.fingers.clear(); this.mode = 'table'; this.pace = 1; this.no = 9; this.flash = 0;
    for (const b of this.bites) b.mesh.visible = false; this.bites = [];
  }

  cue(c: GrapeCue): void {
    if (!this.active) return;
    switch (c.op) {
      case 'idle': {
        const up = this.flown > 0;
        this.start();
        if (!up) this.moon.reset(!!c.awake);
        else if (!c.awake) { this.moon.reset(false); this.flown = 0; } // (from the sky it comes down by itself, awake)
        break;
      }
      case 'grape': this.grape(c.month); break;
      case 'no': this.no = 0; this.guests[1]?.a.critter.play('think'); break;
      case 'midnight': this.midnight(c.year); break;
      case 'wish': this.aloft(() => this.rocket({ what: c.shape, hold: 2.8, opened: () => this.onAt('open') }, this.wide ? 0.32 : 0, this.wide ? 0.16 : 0.22, 0.4)); break;
      case 'sky': this.aloft(() => undefined); break;
      case 'shape': this.paint = c.shape; break;
    }
  }

  /** A stroke of the bell: the lamp of that month, and a grape for everybody. */
  private grape(month: number): void {
    if (this.mode !== 'table') return;
    const lit = this.moon.want.reduce((n, x) => n + x, 0);
    this.onSound('bell', 0, clamp01((lit + 1) / 12));
    this.moon.light(month, () => { const p = this.moon.lamp(month, _v); glints(this.particles, p, 7, month % 2 ? '#D8FF9E' : '#E2BCFF', 0.7); });
    this.heapV += 2.6;
    this.guests.forEach((g, i) => this.after(0.1 + i * 0.09, () => this.toss(g)));
    if (month % 4 === 2) this.after(0.7, () => { this.moon.mumble(); this.onSound('mumble', 0, 0.5); });
  }
  private toss(who: Guest): void {
    const mesh = this.loose.find((m, i) => !m.visible && (i < 5) === (this.bites.length % 2 === 0)) ?? this.loose.find(m => !m.visible);
    if (!mesh) return;
    mesh.visible = true; this.bites.push({ mesh, who, t: 0 });
  }

  private midnight(year: number): void {
    this.start(); this.mode = 'rise';
    const m = this.moon, sky = (o: Omit<Rocket, 'to' | 'size'>, x: number, y: number, r: number): void => this.rocket(o, x, y, r);
    m.want.fill(1);
    this.after(0.12, () => { m.wake(); this.onSound('wake', 0, 1); this.onAt('awake'); glints(this.particles, this.at(0, MOON.y, 0.8, _w), 16, '#FFE58A', 1.4); this.cheer(); });
    this.after(1.35, () => { m.loose(); this.onSound('loose', 0, 0.8); });
    this.after(1.55, () => { this.pace = 1; this.flown = Math.max(this.flown, 0.0001); });
    this.after(2.9, () => this.onAt('up'));
    // the year, one figure after another
    const digits = String(year).split('').map(Number), n = digits.length;
    digits.forEach((digit, i) => this.after(3.1 + i * 0.2, () => sky({ what: { digit }, hold: 4.4, ...(i ? {} : { opened: () => this.onAt('year') }) }, ((i - (n - 1) / 2) / n) * 1.72 + (this.wide ? 0.1 : 0), this.wide ? 0.02 : 0.2, 0.25)));
    // the sky fills, and the big ones close it
    const kinds = ['peony', 'ring', 'double', 'palm', 'crackle', 'peony', 'bouquet', 'double', 'ring', 'crackle', 'peony'] as const;
    kinds.forEach((what, i) => this.after(5.5 + i * 0.25, () => sky({ what, hush: i % 2 > 0 }, (i % 2 ? 1 : -1) * rand(0.3, 0.92), i % 3 ? rand(0.3, 0.85) : rand(-0.25, 0.1), rand(0.24, 0.36))));
    this.after(8.35, () => { sky({ what: 'willow', hold: 0.7 }, -0.55, 0.42, 0.46); sky({ what: 'willow', hold: 0.7, hush: true }, 0.55, 0.42, 0.46); });
    this.after(8.7, () => { sky({ what: 'willow', hold: 0.9 }, 0, 0.66, 0.62); });
    this.after(9.1, () => { sky({ what: 'crackle', hush: true }, -0.2, 0.2, 0.36); sky({ what: 'crackle', hush: true }, 0.25, 0.1, 0.34); });
    this.after(10.8, () => { this.mode = 'sky'; this.onAt('done'); });
  }

  /** The moon goes up without a show if it is still at the table; `then` once it is (nearly) there. */
  private aloft(then: () => void): void {
    if (this.mode === 'sky' && this.flown > 0.75) { then(); return; }
    if (this.mode === 'rise') { this.due.length = 0; if (this.flown <= 0) this.moon.loose(); }
    else if (this.mode === 'table') { this.moon.want.fill(1); this.moon.wake(); this.moon.loose(); this.onSound('loose', 0, 0.6); this.pace = 2.2; }
    this.flown = Math.max(this.flown, 0.0001); this.mode = 'sky';
    this.after(1.15, then);
  }

  // ───────────────────────────── the sky ─────────────────────────────

  /** A point of the sky: x, y from −1 to 1 over the part of the picture that is always free. */
  private skyAt(x: number, y: number, out: THREE.Vector3): { hw: number; hh: number } {
    const cam = this.cam, v = this.view(!cam || cam.aspect < 1), t = _q.set(v.x, v.y, v.z), from = cam ? cam.position : _w.set(v.x, 1.8, v.z + 14), d = Math.max(1, from.distanceTo(t)), hw = ((v.across / 2) * FAR) / d, hh = ((v.tall / 2) * FAR) / d;
    const dir = t.sub(from).normalize(), right = _w.set(-dir.z, 0, dir.x).normalize();
    out.copy(from).addScaledVector(dir, FAR).addScaledVector(right, x * hw); out.y += y * hh;
    return { hw, hh };
  }
  /** `r` = half its height, over the free part's own half (whichever side is shorter). */
  private rocket(o: Omit<Rocket, 'to' | 'size'>, x: number, y: number, r: number): void {
    const to = new THREE.Vector3(), { hw, hh } = this.skyAt(x, y, to);
    const size = r * Math.min(hw * (typeof o.what === 'object' ? 1 : 1.5), hh) * (this.wide ? 1.15 : 1), opened = o.opened;
    this.fw.launch({ ...o, to, size, opened: () => { this.lastOpen.copy(to); opened?.(); } });
  }
  private wow(k: number): void {
    if (this.mode === 'table') return;
    for (const g of this.guests) if (!g.a.critter.emoting && Math.random() < 0.25 + k * 0.4) g.a.critter.play(pick(['cheer', 'hop', 'hop', 'wave', 'surprise']));
  }
  private cheer(): void { this.guests.forEach((g, i) => this.after(i * 0.12, () => g.a.critter.play(i % 2 ? 'hop' : 'cheer'))); }

  private point(ray: THREE.Ray, out: THREE.Vector3): THREE.Vector3 { out.copy(ray.origin).addScaledVector(ray.direction, FAR); out.y = Math.max(out.y, 7.5); return out; }
  private tone = 0;
  readonly hands = {
    down: (ray: THREE.Ray, finger: number): boolean => {
      if (!this.active || this.mode !== 'sky' || this.flown < 0.5) return false;
      const to = this.point(ray, new THREE.Vector3()); this.fingers.set(finger, to.clone()); this.tone++;
      if (this.fw.flying >= 8) return true;
      const { hw, hh } = this.skyAt(0, 0, _v), what = this.paint ?? this.free();
      this.fw.launch({ to, what, size: Math.min(hw * 0.52, hh * 0.34) * rand(0.92, 1.12), up: 0.5, opened: () => this.lastOpen.copy(to) });
      return true;
    },
    move: (ray: THREE.Ray, finger: number): void => {
      const was = this.fingers.get(finger); if (!was) return;
      const p = this.point(ray, _v); if (p.distanceTo(was) < 0.55) return;
      this.fw.dust(p, ['#FF8CC0', '#FFD35C', '#74E8C8', '#8FC6FF', '#C6A6FF'][this.tone % 5]!, 0.42); was.copy(p);
      if (this.clock - this.dustT > 0.28) { this.dustT = this.clock; this.onSound('crackle', clamp01(p.x / 30) * 2 - 1, 0.1); }
    },
    up: (finger: number): void => { this.fingers.delete(finger); },
  };
  /** Surprise: a drawing or one of the old ones, never the same twice in a row. */
  private free(): Rocket['what'] { for (;;) { const w = Math.random() < 0.45 ? pick(BURSTS) : pick(FIRE_SHAPES); if (w !== this.lastFree) { this.lastFree = w; return w; } } }

  // ───────────────────────────── every frame ─────────────────────────────

  update(dt: number, t: number): void {
    if (!this.active) return;
    this.clock += dt;
    // (the island dresses its own moon again as soon as the year is counted: not while this one is about)
    for (const q of this.away) if (q.obj?.visible) q.obj.visible = false;
    for (let i = 0; i < this.due.length; i++) if (this.due[i]!.at <= this.clock) { const [d] = this.due.splice(i--, 1); d!.fn(); }
    const m = this.moon, table = this.mode === 'table';
    // it goes up slowly at first, then away; back at the table it comes down and is tied again
    if (this.flown > 0) {
      this.flown = toward(this.flown, table ? 0 : 1, (dt / 2.6) * (table ? 2 : this.pace));
      if (this.flown <= 0) m.tie();
      if (!table && this.flown < 0.9 && Math.random() < dt * 26) { const p = m.body.getWorldPosition(_v); this.particles.one('star', Math.random() < 0.5 ? '#FFE58A' : '#FFFFFF', { x: p.x + rand(-0.9, 0.9), y: p.y - 1, z: p.z + rand(-0.3, 0.5), vx: rand(-0.3, 0.3), vy: rand(-1.4, -0.4), vz: 0, grav: -0.8, drag: 0.8, max: rand(0.7, 1.4), size: rand(0.12, 0.26) }); }
    }
    m.free = smoothstep(0, 1, this.flown);
    m.sky.set(damp(m.sky.x, this.wide ? -this.side : 0, 2.2, dt), damp(m.sky.y, this.wide ? 9.5 : 12, 2.2, dt), -3);
    const look = table ? this.at(0, 0.9, 6, _v) : this.lastOpen;
    m.gaze.set(damp(m.gaze.x, table ? 0 : Math.max(-1, Math.min(1, (look.x - this.base.position.x) / 14)), 4, dt), damp(m.gaze.y, table ? -0.3 : -0.6, 4, dt));
    m.update(dt, t);
    this.skyK = damp(this.skyK, table || (this.mode === 'rise' && this.flown <= 0) ? 0 : 1, table ? 3 : 1.9, dt);

    this.no += dt;
    this.heapV += (-this.heapK * 300 - this.heapV * 13) * dt; this.heapK += this.heapV * dt;
    const q = Math.max(-0.14, Math.min(0.14, this.heapK)), shake = this.no < 0.45 ? Math.sin(this.no * 34) * 0.1 * (1 - this.no / 0.45) : 0;
    this.heap.scale.set(1 + q * 0.5, 1 - q, 1 + q * 0.5); this.heap.rotation.z = shake;

    this.fly(dt, t);
    this.manners(dt, t);
    this.fw.update(dt);
    this.flash = Math.max(0, this.flash - dt * 2.4);
  }

  /** Grapes on their way from the bowl to a mouth. */
  private fly(dt: number, t: number): void {
    for (let i = 0; i < this.bites.length; i++) {
      const b = this.bites[i]!; b.t += dt;
      const k = clamp01(b.t / FLIGHT), from = this.at(Math.sign(b.who.x - this.base.position.x) * 0.12, HEAP[1] + 0.2, 0.05, _v), to = b.who.a.critter.mouthAt(_w);
      b.mesh.position.lerpVectors(from, to, k); b.mesh.position.y += Math.sin(k * Math.PI) * 0.62; b.mesh.rotation.set(0, 0, t * 4); b.mesh.scale.setScalar(k > 0.86 ? 1 - (k - 0.86) * 3.4 : 1);
      if (k < 1) continue;
      b.mesh.visible = false; this.bites.splice(i--, 1);
      const c = b.who.a.critter; c.play('eat'); c.boing(0.1); c.happy = 1;
      this.onSound('munch', Math.max(-1, Math.min(1, (b.who.x - this.base.position.x) / 2.4)), b.who === this.guests[0] ? 1 : 0.4);
      glints(this.particles, to, 3, '#D9B8FF', 0.45);
    }
  }

  private manners(dt: number, t: number): void {
    const p = this.base.position, up = this.mode !== 'table' && this.flown > 0, eye = up ? (this.lastOpen.y > 4 ? this.lastOpen : this.moon.body.getWorldPosition(_v)) : this.moon.body.getWorldPosition(_v);
    this.guests.forEach((g, i) => {
      const a = g.a; a.visible = true; a.rideOff = true;
      if (a.walking) return;
      a.x = damp(a.x, g.x, 6, dt); a.z = damp(a.z, g.z, 6, dt);
      // at the table they look out to us and up to the moon; when it flies they turn round to the sky
      if (up) a.face(g.x + (p.x - g.x) * 0.3, g.z - 6); else a.face(lerp(g.x, p.x, 0.62) + Math.sin(YAW) * 3, g.z + 3);
      const c = a.critter, moonTime = up || Math.sin(t * 0.5 + i * 2.1) > -0.2;
      if (!this.bites.some(b => b.who === g)) c.lookAt(moonTime ? (g.next, _q.copy(eye).clone()) : null); else c.lookAt(this.at(0, 1.5, 0.2));
      c.happy = damp(c.happy, up ? 0.9 : 0.45, 2, dt);
      g.next -= dt;
      if (up && g.next < 0 && !c.emoting) { g.next = rand(2.5, 6); c.play(pick(['dance', 'cheer', 'hop', 'wave'])); }
    });
  }

  billboard(cam: THREE.Camera): void {
    this.cam = cam as THREE.PerspectiveCamera;
    this.fw.look(this.cam, window.innerHeight * Math.min(2, window.devicePixelRatio || 1));
  }

  view(portrait: boolean, shape = 1): ShowView {
    this.wide = shape > 1.1; this.side = Math.min(6.4, Math.max(11.6, 12.2 * shape) / 2 - 2);
    const p = this.base.position, k = smoothstep(0, 1, this.skyK), many = this.guests.length > 2, L = (a: number, b: number): number => lerp(a, b, k);
    return {
      x: p.x, z: p.z, y: p.y + L(2.02, this.wide ? 5.9 : 6.1), yaw: YAW, pitch: L(portrait ? 0.03 : 0.05, this.wide ? -0.21 : -0.27),
      across: L(many ? 4.7 : 3.5, this.wide ? 11.6 : 5.6), tall: L(4.5, 12.2), range: L(9, 12), floor: p.y + 1.1,
    };
  }

  watch(a: Actor): boolean { return this.active && this.guests.some(g => g.a === a); }

  // ───────────────────────────── night and light (world.ts asks every frame) ─────────────────────────────

  /**
   * The hour the island should show: the real one runs on to midnight when the party begins and comes back when it is
   * over (so this is asked after `exit` too). Null = the clock's own.
   */
  hour(base: number, dt: number): number | null {
    this.night = toward(this.night, this.active ? 1 : 0, dt / (this.active ? 2.4 : 1.5));
    if (this.night <= 0) return null;
    return base < 5 ? base : lerp(base, 24, smoothstep(0, 1, this.night)) % 24;
  }
  /** Something else is on the screen: no way back to see. */
  dawn(): void { if (!this.active) this.night = 0; }
  /** A darker sky behind the lights, and the colour each of them throws on the island (after `setHour`). */
  tint(stage: Stage): void {
    const dark = smoothstep(0, 1, this.night) * lerp(0.3, 1, this.skyK), u = stage.sky.uniforms, fog = stage.scene.fog as THREE.Fog;
    u.uTop.value.lerp(DARK_TOP, dark * 0.86); u.uHorizon.value.lerp(DARK_LOW, dark * 0.62); fog.color.lerp(DARK_LOW, dark * 0.62); stage.renderer.setClearColor(fog.color);
    this.fw.density = stage.quality === 'low' ? 0.55 : stage.quality === 'medium' ? 0.8 : 1;
    if (this.flash > 0) { const f = this.flash * this.flash; stage.hemi.color.lerp(this.flashC, f * 0.5); stage.hemi.intensity *= 1 + f * 0.45; }
  }
  /** The lamp of the scene: the moon's own light over the table; under the sky, what the rockets throw from behind. */
  lamp(light: THREE.PointLight, lit: number, dt: number): void {
    const p = this.base.position, k = this.skyK, shine = this.active ? this.moon.lit.reduce((n, x) => n + x, 0) / 12 : 0, f = this.flash;
    light.distance = 9.01; light.color.copy(_c.copy(col('#FFDFA6')).lerp(this.flashC, Math.min(1, f * 1.2) * k));
    light.position.set(p.x + 0.2, p.y + lerp(2.5, 3.6, k), p.z + lerp(1.75, -2.1, k));
    light.intensity = damp(light.intensity, lit * (lerp(0.95 + shine * 0.5, 0.5, k) + f * k * 1.4), 9, dt);
  }
}
