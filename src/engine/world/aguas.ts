/**
 * Nana Coco's drinks stand while it is played: the player behind the counter, four jars whose taps open under a finger,
 * the glass that slides to them and fills up mark by mark, the customers who come, drink, pay and go, and the clay pig
 * that keeps the coins. It says how many marks went in (`onPour`) and when each thing has happened (`onAt`); the orders,
 * the counting and the money belong to the game's screen.
 */
import * as THREE from 'three';
import { npcDef } from '../../data';
import type { AguaCue, AguaGuest, AguaJar, AguaMoment, AguaSound } from '../api';
import { Geo } from '../kit/geo';
import { MAT } from '../kit/material';
import { clamp01, damp, easeInOut, easeOut, easeOutBack, lerp, smoothstep } from '../kit/math';
import { CLEAR, CUP, HANDLE_AT, JAR, JAR_WATER, coin, jar, littlePot, streamMaterial, tapHandle } from '../models/aguaKit';
import { STAND, standBody, standFront, standLetters } from '../models/props/aguas';
import type { Params } from '../models/types';
import { Actor } from './actor';
import { Cup } from './aguaCup';
import type { Particles } from './fx';
import type { Island, PropInst, SpotInst } from './island';
import { glints, rand, type ShowView, type SpotShow } from './spotShow';

const USUAL: AguaJar[] = [{ flavor: 'sandia', color: '#FF5D6E', light: '#FF9AA0' }, { flavor: 'limon', color: '#A9DE58', light: '#DDF7A0' }, { flavor: 'mango', color: '#FFAA28', light: '#FFD36B' }, { flavor: 'horchata', color: '#FBEBCB', light: '#FFF9EA' }];
/** Seconds a mark takes, for a glass of 2, 3 and 4. Near a mark the water slows down: there it is easy to let go. */
const MARK = [0, 0, 0.92, 0.72, 0.58], KEEP = 0.17;
/** The glass on the counter, and in somebody's paws. */
const CUP_Z = 0.3, HELD = 0.5, BIG = CUP.big;
/** Places in the stand's own space: [x, z, where they look]. */
const MAIN = [0.87, 1.68, -0.55] as const, LINE = [[-0.98, 1.95, 0.95], [-1.78, 2.15, 1.1]] as const, IN = [-5.4, 2.7] as const, OUT = [[1.9, 2.45], [3.4, 2.9], [5.6, 3.1]] as const;
const HOST = [2.04, 0.1, -0.5] as const, POT = STAND.pot, POT_S = STAND.potS, COINS = 14;
const UP = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3(), _q = new THREE.Quaternion(), _ray = new THREE.Ray();

interface Person { a: Actor; i: number; slot: 'line' | 'main' | 'out'; cup: Cup | null; idle: number }
/** Water that is asked for: at least `due` marks (one for each touch), and more while a finger holds it. */
interface Flow { jar: number; held: boolean; due: number; done: number; part: number; run: boolean; tail: number }
interface Coin { obj: THREE.Mesh; t: number; from: THREE.Vector3 }
type Act = 'empty' | 'drink' | 'refuse' | 'leave';
const curve = (p: number): number => p - (Math.sin(p * Math.PI * 2) / (Math.PI * 2)) * 0.8;

export class AguaShow implements SpotShow {
  /** Everything of the show; what belongs to the stand hangs from `root`, the people walk about in the world. */
  readonly group = new THREE.Group();
  private root = new THREE.Group(); private folk = new THREE.Group();
  onPour: (jar: number, marks: number) => void = () => undefined;
  onFull: () => void = () => undefined;
  onAt: (what: AguaMoment) => void = () => undefined;
  onSound: (what: AguaSound, hard: number) => void = () => undefined;
  readonly jarWidth: number = 0.72;

  private built = false;
  private prop: PropInst | null = null; private spot: SpotInst | null = null; private isl: Island | null = null;
  private actor: Actor | null = null; private host: Actor | null = null; private own: Actor | null = null;
  // the stand
  private body = [new THREE.Mesh(), new THREE.Mesh()]; private letters: THREE.Object3D | null = null; private look = ''; private boing = 0; private boingV = 0;
  private jars = [new THREE.Mesh(), new THREE.Mesh(), new THREE.Mesh()]; private jarKey = ''; private waters: AguaJar[] = USUAL;
  private taps: THREE.Mesh[] = []; private turn = [0, 0, 0, 0];
  private pig!: THREE.Mesh; private pigK = 0; private pigV = 0; private plant!: THREE.Mesh; private bloom = 0; private plantK = 0; private plantV = 0;
  private stream!: THREE.Mesh; private spill!: THREE.Mesh; private spillT = 9;
  private aside = new Map<string, boolean>();
  // the glass
  private cups: Cup[] = []; private cup: Cup | null = null; private style = 'clasico'; private parts = 2; private level = 0;
  private x = 0; private vx = 0; private to = 0; private stay = 0; private hop = 0;
  private flow: Flow | null = null; private next: Flow[] = []; private free = true; private finger = false;
  // the people
  private guests: AguaGuest[] = []; private at = 0; private people: Person[] = [];
  private act: { kind: Act; t: number; step: number } | null = null;
  private coins: Coin[] = [];
  private jarHop = 0;
  private near = 0; private busy = false; private partyT = -1; private drops = 0;

  constructor(private particles: Particles) { this.group.visible = false; this.group.add(this.root, this.folk); }
  get active(): boolean { return this.group.visible; }

  // ───────────── the stand ─────────────

  private build(): void {
    if (this.built) return;
    this.built = true;
    const mesh = (g: Geo, m: THREE.Material): THREE.Mesh => { const o = new THREE.Mesh(g.build(), m); o.castShadow = true; o.receiveShadow = m === MAT.solid; this.root.add(o); return o; };
    this.body[0]!.material = MAT.solid; this.body[1]!.material = MAT.soft; for (const b of this.body) { b.castShadow = true; this.root.add(b); } this.body[0]!.receiveShadow = true;
    this.jars.forEach((m, i) => { m.material = [MAT.soft, JAR_WATER, CLEAR][i]!; m.castShadow = i < 2; m.renderOrder = i === 2 ? 2 : 0; this.root.add(m); });
    for (let i = 0; i < 4; i++) { const h = mesh(tapHandle('#FFFFFF'), MAT.soft); h.position.set(JAR.x[i]! + HANDLE_AT[0], JAR.y + HANDLE_AT[1], JAR.z + HANDLE_AT[2]); this.taps.push(h); }
    const front = standFront(), pot = littlePot(); mesh(front.rest, MAT.solid);
    this.pig = mesh(front.pig, MAT.soft); this.pig.position.set(STAND.pig[0], STAND.pigH, STAND.pig[2]); this.pig.rotation.y = 0.35;
    const p = mesh(pot.pot, MAT.solid); p.position.set(...POT); p.scale.setScalar(POT_S); this.plant = mesh(pot.plant, MAT.soft); this.plant.position.set(POT[0], POT[1] + 0.12 * POT_S, POT[2]); this.plant.scale.setScalar(POT_S);
    const pipe = (n = 10): THREE.BufferGeometry => new THREE.CylinderGeometry(1, 0.86, 1, n, 8, false).translate(0, -0.5, 0);
    this.stream = new THREE.Mesh(pipe(), streamMaterial()); this.spill = new THREE.Mesh(pipe(), streamMaterial()); for (const s of [this.stream, this.spill]) { s.visible = false; this.root.add(s); }
    for (let i = 0; i < 2; i++) { const c = new Cup(); c.onSound = w => this.onSound(w, 0.6); c.onSplash = y => this.splash(this.x, STAND.top + y * BIG, 5); this.cups.push(c); this.root.add(c.obj); }
    const cg = coin().build(); for (let i = 0; i < COINS; i++) { const o = new THREE.Mesh(cg, MAT.soft); o.visible = false; o.castShadow = true; this.root.add(o); this.coins.push({ obj: o, t: 9, from: new THREE.Vector3() }); }
  }

  /** The stand as this player has it; `true` = something is new on it. */
  private dress(): boolean {
    const p = this.prop; if (!p?.obj) return false;
    const key = (p.obj.userData.paramsKey as string | undefined) ?? '{}';
    if (p.obj.visible) p.obj.visible = false; // (the island makes a new one whenever something is bought)
    if (key === this.look) return false;
    const first = !this.look, was = first ? {} : (JSON.parse(this.look) as Params), now = JSON.parse(key) as Params; this.look = key;
    const g = standBody(now); [g.hard, g.soft].forEach((geo, i) => { const m = this.body[i]!; m.geometry.dispose(); m.geometry = geo.build(); });
    if (this.letters) { this.root.remove(this.letters); this.letters.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); const t = m.material as THREE.MeshLambertMaterial; t.map?.dispose(); t.dispose(); } }); }
    this.letters = standLetters(now); this.root.add(this.letters);
    return !first && Object.keys(now).some(k => now[k] && !was[k]);
  }
  private fill(jars: AguaJar[]): void {
    const key = jars.map(j => j.flavor).join(); this.waters = jars; if (key === this.jarKey) return; this.jarKey = key;
    const g = [new Geo(), new Geo(), new Geo()];
    jars.slice(0, 4).forEach((j, i) => { const q = jar(j.flavor, j.color, j.light, i), at: [number, number, number] = [JAR.x[i]!, JAR.y, JAR.z]; g[0]!.merge(q.solid, { at }); g[1]!.merge(q.water, { at }); g[2]!.merge(q.glass, { at }); const t = this.taps[i]!; t.geometry.dispose(); t.geometry = tapHandle(j.color).build(); });
    this.jars.forEach((m, i) => { m.geometry.dispose(); m.geometry = g[i]!.build(); });
  }

  /** Other fruits in the jars: they hop, each with sparks of its own water. */
  private fresh(): void {
    this.jarHop = 1;
    this.waters.slice(0, 4).forEach((j, i) => glints(this.particles, this.world(JAR.x[i]!, JAR.y + 0.45, JAR.z + 0.3, _w), 4, j.color, 0.8));
  }
  private world(x: number, y: number, z: number, out = new THREE.Vector3()): THREE.Vector3 { return out.set(x, y, z).applyAxisAngle(UP, this.root.rotation.y).add(this.root.position); }
  private put(a: Actor, x: number, z: number, yaw: number): void { const g = this.world(x, 0, z, _w); a.place(g.x, g.z, this.root.rotation.y + yaw, this.isl); }
  private walk(a: Actor, way: readonly (readonly [number, number])[], speed: number, done: () => void): void {
    const pts = way.map(([x, z]) => { const g = this.world(x, 0, z, _w); return [g.x, g.z] as [number, number]; }), last = pts[pts.length - 1]!;
    a.critter.stop(); a.critter.lookAt(null); let from: [number, number] = [a.x, a.z]; const path: [number, number][] = [];
    for (const q of pts) { path.push(...(this.isl?.nav.path(from[0], from[1], q[0], q[1]) ?? [q])); from = q; }
    a.follow(path, speed, ok => { if (!this.active) return; if (!ok) a.place(last[0], last[1], a.yaw, this.isl); done(); });
  }

  enter(spot: SpotInst, isl: Island, player: Actor, friend: Actor | null): void {
    if (this.active && this.spot === spot && this.actor === player) return;
    this.build();
    if (this.active) this.exit();
    this.spot = spot; this.isl = isl; this.actor = player;
    const p = (this.prop = spot.prop);
    this.root.position.set(p?.x ?? spot.x, p?.y ?? spot.y, p?.z ?? spot.z); this.root.rotation.y = p?.def.rot ?? 0;
    this.group.visible = true; this.look = ''; this.dress(); this.fill(USUAL); this.aside.clear(); for (const id of ['mesitas', 'fuente']) this.aside.set(id, !this.beside(id)?.hidden);
    // the player hops behind the counter, and Nana Coco comes to lend a paw
    player.critter.stop(); player.rideOff = true; player.step = STAND.step; this.put(player, 0, STAND.stepZ, 0); player.y = this.root.position.y + STAND.step; player.critter.play('hop');
    let host = friend;
    if (!host) { if (!this.own) { const d = npcDef('coco'); if (d) this.own = new Actor(d.avatar, d.outfit, 6); if (this.own) { this.own.rideOff = true; this.folk.add(this.own.critter.root); } } host = this.own; }
    this.host = host; if (host) { host.visible = true; this.put(host, HOST[0], HOST[1], HOST[2]); host.critter.play('wave'); const g = this.world(HOST[0], 0.3, HOST[1], _w); this.particles.puff(g.x, g.y, g.z, '#FFF0DC'); }
    this.near = 0; this.reset(); this.cue({ op: 'idle' });
  }

  exit(): void {
    if (!this.active) return;
    if (this.prop?.obj) this.prop.obj.visible = !this.prop.hidden;
    this.reset(); this.group.visible = false; if (this.own) this.own.visible = false;
    const a = this.actor, s = this.spot;
    if (a) { a.critter.stop(); a.critter.lookAt(null); a.step = 0; a.rideOff = false; if (s) a.place(s.x, s.z, this.root.rotation.y + Math.PI, this.isl); }
    if (this.host && this.host !== this.own) { this.host.critter.stop(); this.host.critter.lookAt(null); }
    this.prop = null; this.spot = null; this.isl = null; this.actor = null; this.host = null;
  }
  private beside(id: string): PropInst | undefined { return this.isl?.props.find(p => p.def.id === `co_aguas_${id}`); }

  /** Nobody in line, no glass, no water running. */
  private reset(): void {
    for (const p of this.people) { p.a.cancel(); p.a.critter.setTool(null); p.a.critter.root.removeFromParent(); p.a.dispose(); }
    this.people = []; this.guests = []; this.at = 0; this.act = null; this.flow = null; this.next = []; this.finger = false; this.free = true; this.partyT = -1;
    for (const c of this.cups) { c.obj.visible = false; this.root.add(c.obj); c.obj.scale.setScalar(1); c.obj.rotation.set(0, 0, 0); }
    this.cup = null; this.level = 0; this.x = this.vx = this.to = 0; this.stream.visible = this.spill.visible = false; this.spillT = 9;
    for (const c of this.coins) { c.t = 9; c.obj.visible = false; }
  }

  // ───────────── the people ─────────────

  private person(i: number, slot: number): void {
    const g = this.guests[i]; if (!g || this.people.some(p => p.i === i)) return;
    const d = 'npc' in g ? npcDef(g.npc) : null, look = 'npc' in g ? d?.avatar : g.look, outfit = 'npc' in g ? d?.outfit : g.outfit; if (!look) return;
    const a = new Actor(look, outfit, 20 + i * 3); a.rideOff = true; this.folk.add(a.critter.root);
    const p: Person = { a, i, slot: 'line', cup: null, idle: rand(1, 4) }; this.people.push(p);
    if (slot < 0) { const s = LINE[i - this.at]!; this.put(a, s[0], s[1], s[2]); } else { this.put(a, IN[0], IN[1], Math.PI / 2); this.queue(p, slot); }
  }
  /** To a place in the line. */
  private queue(p: Person, slot: number): void { const s = LINE[slot]!; this.walk(p.a, [[s[0], s[1]]], 2.7, () => { p.a.faceYaw = this.root.rotation.y + s[2]; }); }
  private get main(): Person | undefined { return this.people.find(p => p.slot === 'main'); }

  private come(): void {
    const old = this.main; if (old) this.leave(old);
    const p = this.people.find(q => q.i === this.at); if (!p) return;
    p.slot = 'main'; this.at++;
    this.walk(p.a, [[-0.1, 2.12], [MAIN[0], MAIN[1]]], 2.9, () => { if (p.slot !== 'main') return; p.a.faceYaw = this.root.rotation.y + MAIN[2]; p.a.critter.play('wave'); this.onAt('here'); });
    for (const q of this.people) if (q.slot === 'line') this.queue(q, q.i - this.at);
    if (this.at + 1 < this.guests.length) this.person(this.at + 1, 1);
  }
  private leave(p: Person): void {
    p.slot = 'out'; p.a.critter.lookAt(null);
    this.walk(p.a, OUT, 2.8, () => { p.cup = this.release(p); p.a.critter.root.removeFromParent(); p.a.dispose(); this.people = this.people.filter(q => q !== p); });
  }
  private release(p: Person): null { const c = p.cup; if (c) { p.a.critter.setTool(null); c.obj.visible = false; this.root.add(c.obj); } return null; }

  /** Where the glass goes in their paws, in the stand's own space. */
  private paws(p: Person, out: THREE.Vector3): THREE.Vector3 {
    const t = p.a.critter.tool; if (t) { t.updateWorldMatrix(true, false); t.getWorldPosition(out); } else out.set(p.a.x, p.a.y + 0.34, p.a.z);
    const s = p.a.critter.root.scale.y; _u.set(0.085, -0.1, 0.05).multiplyScalar(s).applyAxisAngle(UP, p.a.yaw); return this.root.worldToLocal(out.add(_u));
  }
  private hold(p: Person, c: Cup): void {
    const t = p.a.critter.tool; if (!t) return;
    const s = p.a.critter.root.scale.y; t.add(c.obj); c.obj.position.set(0.085, -0.1, 0.05); c.obj.rotation.set(0, 0, 0); c.obj.scale.setScalar(HELD / s); p.cup = c;
  }

  // ───────────── what it is told ─────────────

  cue(c: AguaCue): void {
    if (!this.active) return;
    switch (c.op) {
      case 'set':
        if (!c.guests.length && (this.main || this.cup)) { this.stop(); this.fill(c.jars.length ? c.jars : USUAL); this.fresh(); break; }
        this.reset(); this.fill(c.jars.length ? c.jars : USUAL); this.style = c.glass; this.guests = c.guests; this.busy = true; this.person(0, -1); this.person(1, -1); break;
      case 'come': this.finish(); this.come(); break;
      case 'glass': {
        this.finish(); this.parts = Math.max(1, Math.min(4, c.parts)); this.level = 0; this.stop();
        const main = this.main; if (main?.cup) main.cup = this.release(main); // (at the inventing table: they give the empty one back)
        const held = this.people.find(p => p.cup)?.cup ?? null, cup = (this.cup = this.cup && this.cup !== held ? this.cup : this.cups.find(q => q !== held) ?? this.cups[0]!);
        this.busy = true; cup.clean(this.style, c.line === false ? 0 : this.parts); cup.obj.rotation.set(0, 0, 0); cup.obj.scale.setScalar(BIG); this.root.add(cup.obj); this.x = this.vx = this.to = 0; this.hop = 1; this.onSound('hop', 0.4);
        break;
      }
      case 'open': this.open(c.n); break;
      case 'close': this.lift(); break;
      case 'hold': this.free = c.on; if (!c.on) this.lift(); break;
      case 'put': this.cup?.put(c); break;
      case 'empty': this.stop(); if (this.cup && !this.act) { this.act = { kind: 'empty', t: 0, step: 0 }; } else if (!this.cup) this.onAt('clean'); break;
      case 'serve': {
        this.stop(); const p = this.main;
        if (!this.cup || !p) { this.onAt(c.ok ? 'drunk' : 'back'); break; }
        this.act = { kind: c.ok ? 'drink' : 'refuse', t: 0, step: 0 }; this.onSound('grab', 0.6);
        p.a.critter.stop(); p.a.critter.setTool(new THREE.Group()); const T = p.a.critter.toolPose; T.armS = 1.25; T.armR = -0.42; T.armLs = 1.25; T.armLr = -0.36; T.tip = 0; T.lean = 0; T.w = 0;
        break;
      }
      case 'pay': this.pay(c.n); break;
      case 'leave': this.finish(); if (this.main) this.act = { kind: 'leave', t: 0, step: 0 }; else this.onAt('gone'); break;
      case 'party': this.finish(); this.partyT = 0; this.busy = false; this.actor?.critter.play('cheer'); this.host?.critter.play('dance'); for (const p of this.people) p.a.critter.play('cheer'); break;
      case 'idle': this.reset(); this.busy = false; break;
    }
  }
  /** Whatever was going on is over at once (somebody was in a hurry). */
  private finish(): void {
    const a = this.act; this.act = null; if (!a) return;
    const p = this.main, c = this.cup;
    if (a.kind === 'drink' && p && c) { if (!p.cup) this.hold(p, c); this.cup = null; }
    else if (a.kind === 'refuse' && c) { if (p) { p.cup = null; p.a.critter.setTool(null); } this.root.add(c.obj); c.obj.scale.setScalar(BIG); c.marked = true; }
    else if (a.kind === 'empty' && c) { c.empty(); c.forget(); this.level = 0; }
    else if (a.kind === 'leave' && p) this.leave(p);
  }

  // ───────────── pouring ─────────────

  private open(n: number): void {
    if (!this.cup || this.act || !this.free || n < 0 || n > 3) return;
    if (this.level >= this.parts) { this.onSound('full', 0.4); this.onFull(); return; }
    // quick touches are all counted: each one is a mark, of this jar or, after it, of another one
    const last = this.next[this.next.length - 1] ?? this.flow;
    if (last?.jar === n) { last.due = Math.max(last.due, last.done + 1) + 1; last.held = true; return; }
    const f: Flow = { jar: n, held: true, due: 1, done: 0, part: 0, run: false, tail: 0 };
    if (last) { last.held = false; this.next.push(f); } else this.start(f);
  }
  private start(f: Flow): void { this.flow = f; this.to = JAR.x[f.jar]!; this.stay = 0; if (Math.abs(this.x - this.to) > 0.1) this.onSound('slide', 0.5); }
  private lift(): void { const last = this.next[this.next.length - 1] ?? this.flow; if (last) last.held = false; }
  /** No more water, and what was running counts up to here. */
  private stop(): void { this.next = []; if (this.flow) this.shut(this.flow, true); }
  private shut(f: Flow, quick = false): void {
    if (f.part > 0 && f.part >= KEEP) { f.done++; this.level++; } // (only when it is cut short)
    this.flow = null; this.stay = quick ? 0 : 0.28; if (this.cup) this.cup.want = this.level / this.parts;
    if (f.run) { this.onSound('close', this.level / this.parts); this.drops = 3; this.stream.userData.tail = 0.001; } else this.stream.visible = false;
    if (f.done) this.onPour(f.jar, f.done);
    if (this.level >= this.parts) { this.next = []; this.onSound('full', 0.7); this.onFull(); }
    else { const n = this.next.shift(); if (n) this.start(n); }
  }
  private pouring(dt: number): void {
    const f = this.flow, c = this.cup;
    this.jarHop = Math.max(0, this.jarHop - dt * 3.2); const up = this.jarHop > 0 ? Math.sin(this.jarHop * Math.PI) * 0.13 : 0; for (const m of this.jars) m.position.y = up;
    for (let i = 0; i < 4; i++) { this.turn[i] = damp(this.turn[i]!, f?.jar === i ? 1 : 0, 20, dt); const h = this.taps[i]!; h.rotation.y = this.turn[i]! * 1.5; h.position.y = JAR.y + HANDLE_AT[1] - this.turn[i]! * 0.008 + up; }
    if (f && c) {
      if (!f.run && Math.abs(this.x - this.to) < 0.075 && this.turn[f.jar]! > 0.55) { f.run = true; const j = this.waters[f.jar]!; c.begin(j.color, j.light); (this.stream.material as THREE.MeshLambertMaterial).color.set(j.color).lerp(new THREE.Color(j.light), 0.3); this.stream.visible = true; this.stream.userData.fall = 0; this.stream.userData.tail = 0; this.onSound('open', this.level / this.parts); }
      if (f.run) {
        const fall = (this.stream.userData.fall as number) + dt * 7; this.stream.userData.fall = fall;
        if (fall > this.drop()) {
          f.part += dt / MARK[this.parts]!; c.stir(1); this.drops -= dt * 14;
          if (this.drops < 0) { this.drops = 1; this.splash(this.x + rand(-0.03, 0.03), STAND.top + c.height * BIG + 0.01, 1); }
          if (!f.held && f.done >= f.due && f.part < KEEP) { f.part = 0; this.shut(f); return; }
          if (f.part >= 1) {
            f.done++; this.level++; f.part = 0; c.want = this.level / this.parts; this.onSound('mark', this.level / this.parts);
            const g = this.world(this.x + 0.19, STAND.top + c.height * BIG, CUP_Z + 0.14, _w); glints(this.particles, g, 3, '#FFFFFF', 0.5);
            if (this.level >= this.parts || (!f.held && f.done >= f.due)) { this.shut(f); return; }
          } else c.want = (this.level + curve(f.part)) / this.parts;
        }
      }
    }
    // the water that falls: it starts at the tap and, when that is shut, its end comes down too
    const s = this.stream; if (!s.visible) return;
    const tail = s.userData.tail as number, len = this.drop(), top = tail > 0 ? (s.userData.tail = tail + dt * 6.5) - 0.001 : 0, bottom = Math.min(len, s.userData.fall as number);
    if (top >= bottom) { s.visible = false; return; }
    const r = 0.0215 * (tail > 0 ? 0.75 : 1) * (1 + 0.06 * Math.sin(performance.now() * 0.03)); s.position.set(this.jarOut, JAR.out.y - top, JAR.out.z); s.scale.set(r, Math.max(0.01, bottom - top), r);
  }
  private get jarOut(): number { const f = this.flow; if (f) this.lastJar = f.jar; return JAR.x[this.lastJar]!; }
  private lastJar = 0;
  /** How far the water falls: from the tap to what is already in the glass. */
  private drop(): number { return JAR.out.y - STAND.top - (this.cup ? this.cup.height * BIG : 0) - 0.004; }
  private splash(x: number, y: number, n: number): void {
    const g = this.world(x, y, CUP_Z, _w), c = this.cup?.color ?? '#FFFFFF';
    for (let i = 0; i < n; i++) this.particles.one('puff', c, { x: g.x, y: g.y, z: g.z, vx: rand(-0.35, 0.35), vy: rand(0.5, 1.15), vz: rand(-0.2, 0.35), grav: -5, drag: 0.6, max: rand(0.25, 0.42), size: rand(0.016, 0.03) });
  }

  /** On the counter: it slides under the open tap and comes back to the middle. */
  private slide(dt: number): void {
    const c = this.cup; if (!c || this.act) return;
    if (!this.flow) { this.stay -= dt; if (this.stay <= 0 && this.to !== 0) { this.to = 0; this.onSound('slide', 0.35); } }
    const was = this.vx, n = 3; for (let i = 0; i < n; i++) { const h = dt / n; this.vx += ((this.to - this.x) * 430 - this.vx * 41) * h; this.x += this.vx * h; }
    c.push((was - this.vx) * 0.42); this.hop = Math.max(0, this.hop - dt * 3.4);
    const k = 1 - this.hop, up = this.hop > 0 ? Math.sin(k * Math.PI) * 0.16 : 0, grow = this.hop > 0 ? lerp(0.5, 1, easeOutBack(clamp01(k * 1.25))) : 1;
    c.obj.position.set(this.x, STAND.top + 0.002 + up, CUP_Z); c.obj.scale.setScalar(grow * BIG); c.obj.rotation.z = -this.vx * 0.022;
  }

  // ───────────── what happens with a glass ─────────────

  private acting(dt: number): void {
    const a = this.act; if (!a) return;
    const was = a.t; a.t += dt; const t = a.t, c = this.cup, p = this.main, once = (at: number): boolean => was < at && t >= at;
    if (a.kind === 'empty' && c) {
      // over the flowers, a turn of the wrist, and back as clean as new
      const go = easeInOut(clamp01(t / 0.42)), back = easeInOut(clamp01((t - 1.24) / 0.4)), k = go * (1 - back), tip = smoothstep(0.32, 0.62, t) * (1 - smoothstep(1.12, 1.4, t));
      const from = a.step ? 0 : (a.step = 1, this.x); if (once(0.001)) this.stream.userData.x = from;
      c.obj.scale.setScalar(BIG); c.obj.position.set(lerp(t < 1.2 ? (this.stream.userData.x as number) : 0, POT[0] - 0.62, k), STAND.top + 0.72 * k + 0.05 * Math.sin(k * Math.PI), lerp(CUP_Z, POT[2], k)); c.obj.rotation.z = -tip * 1.95;
      if (was === 0) { this.onSound('grab', 0.4); c.put({ ice: 0, slices: 0, straw: false, umbrella: false }); }
      if (once(0.5)) { if (c.level > 0.01) { this.onSound('pour', c.level); this.spillT = 0; (this.spill.material as THREE.MeshLambertMaterial).color.set(c.color); } c.empty(); }
      if (once(0.95)) { this.plantV += 7; this.bloom = Math.min(1, this.bloom + 0.2); const g = this.world(POT[0], 0.62, POT[2], _w); for (let i = 0; i < 7; i++) this.particles.one(i % 3 ? 'leaf' : 'heart', i % 3 ? '#8FD88A' : '#FF9DBF', { x: g.x + rand(-0.1, 0.1), y: g.y, z: g.z + rand(-0.05, 0.1), vx: rand(-0.6, 0.6), vy: rand(0.8, 1.7), vz: rand(-0.2, 0.5), grav: -2, drag: 1.2, max: rand(0.7, 1.1), size: rand(0.05, 0.085) }); }
      if (t > 1.68) { this.act = null; this.x = this.vx = this.to = 0; this.level = 0; c.forget(); c.obj.rotation.set(0, 0, 0); const g = this.world(0.1, STAND.top + 0.5, CUP_Z + 0.15, _w); glints(this.particles, g, 8, '#CFF3FF', 0.7); this.onAt('clean'); }
      return;
    }
    if (a.kind === 'leave') {
      if (was === 0) p?.a.critter.play('wave');
      if (t > 0.75 && !a.step) { a.step = 1; if (p) this.leave(p); }
      if (t > 1.25) { this.act = null; this.onAt('gone'); }
      return;
    }
    if (!c || !p) { this.act = null; this.onAt(a.kind === 'refuse' ? 'back' : 'drunk'); return; }
    // the glass flies to their paws
    const T = p.a.critter.toolPose; T.w = damp(T.w, a.kind === 'refuse' && t > 1.75 ? 0 : 1, 14, dt);
    if (was === 0) { this._from.copy(c.obj.position); c.marked = false; }
    const fly = clamp01(t / 0.5);
    if (fly < 1) { const to = this.paws(p, _v), k = easeInOut(fly); c.obj.position.lerpVectors(this._from, to, k); c.obj.position.y += Math.sin(fly * Math.PI) * 0.5; c.obj.scale.setScalar(lerp(BIG, HELD, k)); c.obj.rotation.z = Math.sin(fly * Math.PI) * -0.16; return; }
    if (!p.cup && (a.kind === 'drink' || t < 1.8)) { this.hold(p, c); p.a.critter.boing(0.05); }
    if (a.kind === 'drink') {
      if (once(0.72)) { p.a.critter.play('eat'); this.onSound('gulp', 0.7); }
      T.tip = -0.42 * smoothstep(0.7, 0.95, t) * (1 - smoothstep(1.95, 2.15, t));
      for (const [i, at] of [0.95, 1.33, 1.71].entries()) if (once(at)) { c.want = c.level * [0.72, 0.62, 0.5][i]!; c.push(rand(-0.8, 0.8)); }
      if (once(2.1)) { this.onSound('ahh', 0.7); p.a.critter.play('hop'); p.a.critter.happy = 2.5; const g = this.world(0, 0, 0, _w).set(p.a.x, p.a.y + 1.12, p.a.z); for (let i = 0; i < 5; i++) this.particles.one(i % 2 ? 'heart' : 'note', ['#FF7FA6', '#FFC44D', '#6FD0C9'][i % 3]!, { x: g.x + rand(-0.2, 0.2), y: g.y, z: g.z, vx: rand(-0.4, 0.4), vy: rand(0.7, 1.2), vz: 0, grav: -0.4, drag: 1, max: rand(0.9, 1.3), size: rand(0.08, 0.12) }); }
      if (t > 2.5) { this.act = null; this.cup = null; this.onAt('drunk'); }
    } else {
      if (once(0.62)) { p.a.critter.play('surprise'); }
      if (once(1.0)) { p.a.critter.play('no'); this.onSound('no', 0.6); }
      T.tip = 0.12 * Math.sin(clamp01((t - 0.5) / 1.2) * Math.PI);
      if (t >= 1.8) {
        if (p.cup) { const w = this.paws(p, _v); p.cup = null; this._from.copy(w); this.root.add(c.obj); this.onSound('grab', 0.4); }
        const k = clamp01((t - 1.8) / 0.5), e = easeInOut(k); c.obj.position.lerpVectors(this._from, _v.set(0, STAND.top + 0.002, CUP_Z), e); c.obj.position.y += Math.sin(k * Math.PI) * 0.45; c.obj.scale.setScalar(lerp(HELD, BIG, e)); c.obj.rotation.set(0, 0, Math.sin(k * Math.PI) * 0.14);
        if (k >= 1) { this.act = null; this.x = this.vx = this.to = 0; p.a.critter.setTool(null); c.marked = true; this.onSound('hop', 0.4); this.onAt('back'); }
      }
    }
  }
  private _from = new THREE.Vector3();

  private pay(n: number): void {
    const p = this.main, from = p ? this.root.worldToLocal(_v.set(p.a.x, p.a.y + 0.42, p.a.z)).clone() : new THREE.Vector3(1, 0.5, 1.6);
    p?.a.critter.play('give'); let k = 0;
    for (const c of this.coins) { if (k >= n) break; if (c.t < 1) continue; c.t = -0.12 - k * 0.11; c.from.copy(from).add(_w.set(rand(-0.08, 0.08), rand(-0.03, 0.05), 0.05)); k++; }
  }
  private purse(dt: number): void {
    for (const c of this.coins) {
      if (c.t >= 1) continue; const was = c.t; c.t += dt * (c.t < 0 ? 1 : 1.9); const o = c.obj; o.visible = c.t >= 0; if (!o.visible) continue;
      const k = clamp01(c.t); o.position.lerpVectors(c.from, _v.set(STAND.pig[0], STAND.pigH + 0.37, STAND.pig[2] - 0.02), k); o.position.y += Math.sin(k * Math.PI) * 0.62; o.rotation.set(k * 13, 0.5, 0.3 * (1 - k)); o.scale.setScalar(lerp(1, 0.8, k));
      if (was < 1 && c.t >= 1) { o.visible = false; this.pigV += 2.4; this.onSound('coin', 0.6); const g = this.world(STAND.pig[0], STAND.pigH + 0.4, STAND.pig[2], _w); glints(this.particles, g, 5, '#FFD35C', 0.7); }
    }
    this.pigV += (-this.pigK * 260 - this.pigV * 13) * dt; this.pigK += this.pigV * dt; const q = Math.max(-0.14, Math.min(0.14, this.pigK)); this.pig.scale.set(1 + q * 0.5, 1 - q, 1 + q * 0.5);
    this.plantV += (-this.plantK * 150 - this.plantV * 8) * dt; this.plantK += this.plantV * dt; const g = POT_S * (0.92 + 0.3 * this.bloom); this.plant.scale.set(g * (1 - this.plantK * 0.12), g * (1 + this.plantK * 0.3), g * (1 - this.plantK * 0.12));
    this.boingV += (-this.boing * 240 - this.boingV * 11) * dt; this.boing += this.boingV * dt; this.root.scale.set(1 - this.boing * 0.3, 1 + this.boing, 1 - this.boing * 0.3);
    // what is poured over the flowers
    this.spillT += dt; const s = this.spill, t = this.spillT; s.visible = t < 0.72; if (s.visible) { const y = STAND.top + 0.68 - 0.18, len = y - 0.36, a = clamp01(t * 6), z = clamp01((t - 0.5) * 5); s.position.set(POT[0] + 0.03, y - len * z, POT[2]); s.scale.set(0.034 * (1 - t * 0.5), Math.max(0.01, len * (a - z)), 0.034 * (1 - t * 0.5)); }
  }

  // ───────────── every frame ─────────────

  update(dt: number, t: number): void {
    if (!this.active) return;
    if (this.dress()) { this.boingV += 1.6; for (let i = 0; i < 12; i++) { const g = this.world(rand(-1.8, 1.8), rand(0.3, 3.1), rand(0.5, 0.8), _w); glints(this.particles, g, 3, ['#FFD35C', '#FF8FB4', '#7FD8D0'][i % 3]!, 0.9); } this.actor?.critter.play('cheer'); this.host?.critter.play('cheer'); }
    for (const [id, had] of this.aside) { const p = this.beside(id), on = !!p && !p.hidden; if (on && !had && p?.obj) { this.aside.set(id, true); for (let i = 0; i < 8; i++) glints(this.particles, _w.set(p.x + rand(-0.6, 0.6), p.y + rand(0.2, 1.2), p.z + rand(-0.6, 0.6)), 3, i % 2 ? '#FFD35C' : '#7FD8D0', 0.9); this.actor?.critter.play('cheer'); this.host?.critter.play('cheer'); } }
    this.pouring(dt); this.slide(dt); this.acting(dt); this.purse(dt);
    for (const c of this.cups) c.update(dt, t);
    this.near = damp(this.near, this.busy ? 1 : 0, 3.2, dt);
    if (this.partyT >= 0) this.party(dt);
    this.crowd(dt, t);
  }
  private party(dt: number): void {
    const was = this.partyT; this.partyT += dt;
    for (let i = 0; i < 9; i++) { const at = i * 0.28; if (was <= at && this.partyT > at) { const g = this.world(rand(-1.5, 1.5), rand(1.2, 2.3), 0.9, _w); glints(this.particles, g, 9, ['#FFD35C', '#FF8FB4', '#7FD8D0', '#B79BF2'][i % 4]!, 1.2); this.particles.one(i % 2 ? 'note' : 'heart', '#FF8FB4', { x: g.x, y: g.y, z: g.z, vy: 0.9, grav: -0.3, drag: 1, max: 1.3, size: 0.13 }); } }
    if (this.partyT > 2.6) this.partyT = -1;
  }
  /** Everybody looks at what matters now: the glass, the one who orders, the pig. */
  private crowd(dt: number, t: number): void {
    const f = this.flow, main = this.main, glass = this.world(f ? this.x : 0, STAND.top + 0.4, CUP_Z, _u).clone(), a = this.actor;
    const watch = !!this.cup && (!!f || this.stay > -0.8 || this.act?.kind === 'empty');
    if (a) {
      a.step = STAND.step; a.y = this.root.position.y + STAND.step; a.faceYaw = this.root.rotation.y + (f ? Math.max(-0.5, Math.min(0.5, this.x * 0.4)) : main ? 0.22 : 0);
      a.critter.lookAt(f || this.act?.kind === 'empty' ? glass : main ? _v.set(main.a.x, main.a.y + 0.75, main.a.z).clone() : null);
    }
    const h = this.host; if (h) { h.faceYaw = this.root.rotation.y + HOST[2]; h.critter.lookAt(watch ? glass : main && this.act ? _v.set(main.a.x, main.a.y + 0.8, main.a.z).clone() : null); if (h === this.own) h.update(dt, t, this.isl); }
    for (const p of [...this.people]) {
      const c = p.a.critter;
      if (p.slot !== 'out' && !p.a.walking) p.a.faceYaw = this.root.rotation.y + (p.slot === 'main' ? MAIN[2] : LINE[Math.min(1, Math.max(0, p.i - this.at))]![2]);
      if (p.slot === 'line' && !p.a.walking) { c.lookAt(watch ? glass : null); if ((p.idle -= dt) < 0) { p.idle = rand(4, 9); if (!c.emoting) c.play(Math.random() < 0.5 ? 'nod' : 'hop'); } }
      else if (p.slot === 'main' && !p.a.walking) c.lookAt(!p.cup && watch ? glass : null);
      if (p.slot === 'out' && p.cup) c.toolPose.w = damp(c.toolPose.w, 1, 10, dt);
      p.a.update(dt, t, this.isl);
    }
  }

  // ───────────── the picture and the finger ─────────────

  view(portrait: boolean): ShowView {
    const k = easeOut(clamp01(this.near)), more = this.aside.get('mesitas') || this.aside.get('fuente') ? 1 : 0, c = this.world(lerp(more ? 0.62 : 0.1, portrait ? 0 : 0.26, k), lerp(1.42, 1.0, k), lerp(0.2, 0.3, k), new THREE.Vector3()); // (wide: Nana Coco, at the corner of the stand, is in the picture as well)
    return { x: c.x, y: c.y, z: c.z, yaw: this.root.rotation.y - 0.16 * (1 - k), pitch: lerp(0.4, 0.35, k), across: lerp(portrait ? 4.5 + more * 1.3 : 5.0 + more * 1.2, portrait ? 3.12 : 4.2, k), tall: lerp(4.2, 3.5, k), range: 9 };
  }
  watch(): boolean { return false; }
  /** A friend of this island who is in the line is not walking about as well. */
  hides(npc: string): boolean { return !!npc && this.guests.some(g => 'npc' in g && g.npc === npc); }
  /** Where the name of each jar goes: it hangs from the awning, over its jar, away from the glass (a finger on it hides nothing). None before the camera is here. */
  tags(): THREE.Vector3[] { return this.near < 0.86 ? [] : JAR.x.map((_, i) => this.world((i - 1.5) * 0.765, 2.53, 0.45)); }

  down(ray: THREE.Ray): boolean {
    if (!this.cup || !this.free || this.act) return false;
    _ray.copy(ray); _q.setFromAxisAngle(UP, -this.root.rotation.y); _ray.origin.sub(this.root.position).applyQuaternion(_q); _ray.direction.applyQuaternion(_q);
    const k = (JAR.z + 0.16 - _ray.origin.z) / _ray.direction.z; if (!(k > 0)) return false;
    const x = _ray.origin.x + _ray.direction.x * k, y = _ray.origin.y + _ray.direction.y * k; if (y < JAR.y - 0.1 || y > JAR.y + 0.98) return false;
    const n = JAR.x.findIndex(q => Math.abs(q - x) < 0.25); if (n < 0) return false;
    this.finger = true; this.open(n); return true;
  }
  move(): void { /* (a finger that wanders keeps its jar) */ }
  up(): void { if (this.finger) { this.finger = false; this.lift(); } }
}
export { CUP };
