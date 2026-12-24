/**
 * La Rosca de Reyes while it is shared (Jan 5 – Jan 10): the long table on the plaza from close. Raw dough takes its fruit,
 * three little porcelain dolls hop into it and it spins, it swells and turns golden under a glass bell, the knife opens it
 * wherever it is told, people come and sit down round it, everybody has a piece on a plate and bites. The game's screen asks
 * and counts; this only shows, so any cue is safe at any moment: whatever was going on is over at once.
 */
import * as THREE from 'three';
import { npcDef } from '../../data';
import { REYES_CROWN } from '../../data/items/outfits';
import { ROSCA_HOST } from '../../data/rosca';
import type { RoscaTop } from '../../data/schema';
import type { RoscaCue, RoscaGuest, RoscaMoment, RoscaSound, RoscaTouch } from '../api';
import { MAT } from '../kit/material';
import { clamp, clamp01, damp, dampAngle, easeInOut, easeOut, easeOutBack, lerp, smoothstep, TAU } from '../kit/math';
import { CLEAR } from '../models/aguaKit';
import { dollGeo } from '../models/reyesBits';
import { PLACES, PLATE_COLORS, RING, SEATS, SHINY, TABLE, across, arrowGeo, bowlsGeo, breadGeo, crest, domeGeo, glaze, knifeGeo, markGeo, onRing, placeAt, plateGeo, platterGeo, slitGeo, tableGeo, toppingOn } from '../models/rosca';
import { Actor } from './actor';
import type { Particles } from './fx';
import type { Island, PropInst, SpotInst } from './island';
import { glints, halo, lightMaterial, rand, rays, type ShowView, type SpotShow } from './spotShow';

/** A topping on the bread (or on its way to it, or off it). */
interface Top { n: number; what: RoscaTop; obj: THREE.Mesh; f: number; to: number; t: number; off: number }
/** A piece of the bread; the whole ring is one too. `at` = its middle, which it turns and grows about. */
interface Piece { from: number; to: number; g: THREE.Group; mesh: THREE.Mesh; at: THREE.Vector3; mid: number; out: number; outTo: number; eaten: number; seat: number; fly: { t: number; from: THREE.Vector3; seat: number } | null; pop: number }
interface Person { a: Actor; seat: number; key: string; own: boolean; way: [number, number][]; wait: number; here: boolean; piece: Piece | null }
interface Doll { obj: THREE.Mesh; mode: 'off' | 'wait' | 'hop' | 'show' | 'home'; t: number; from: THREE.Vector3; to: THREE.Vector3; seat: number }
/** 'hello' = who is there, over the table, before anything is touched. */
type Focus = 'hello' | 'dough' | 'cut' | 'crowd' | 'seat';

const UP = new THREE.Vector3(0, 1, 0), Y = RING.y, WALK = 3.1, ON_PLATE = 0.56, IN_PAWS = 0.52, DOLL = 1.12;
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3(), _c = new THREE.Vector3();
const keyOf = (g: RoscaGuest): string => ('npc' in g ? g.npc : JSON.stringify([g.look, g.outfit]));
/** The part of a turn between two places of the ring, 0 … 1 clockwise. */
const turn = (f: number): number => f - Math.floor(f);

export class RoscaShow implements SpotShow {
  readonly group = new THREE.Group();
  onAt: (what: RoscaMoment) => void = () => undefined;
  onTouch: (what: RoscaTouch) => void = () => undefined;
  /** `at` −1 (left) … 1 (right), `hard` 0 … 1. */
  onSound: (what: RoscaSound, at: number, hard: number) => void = () => undefined;

  /** The table and everything on it (its middle on the ground is the origin); the people walk about in the world. */
  private root = new THREE.Group(); private folk = new THREE.Group(); private ring = new THREE.Group();
  /** The way the table is turned: its near side looks at the camera. */
  private yaw = 0; private back = new THREE.Quaternion();
  private built = false; private prop: PropInst | null = null; private spot: SpotInst | null = null; private isl: Island | null = null;
  private clock = 0; private due: { at: number; fn: () => void }[] = [];
  // the bread
  private k = 0; private gloss = { value: 0 }; private crustMat = glaze(this.gloss); private candy = glaze();
  private raw!: THREE.BufferGeometry; private gold!: THREE.BufferGeometry; private live!: THREE.BufferGeometry;
  private pieces: Piece[] = []; private cuts: number[] = []; private tops: Top[] = []; private shapes = new Map<RoscaTop, THREE.BufferGeometry>();
  private bake: { t: number } | null = null; private spin: { t: number } | null = null; private boing = 0; private boingV = 0; private wobble = 0; private slit!: THREE.Mesh; private slitT = 9;
  private raised = false; // (dough: toppings may be put on it)
  /** In how many places it may be cut (the toppings keep clear of all of them). */
  private grid = 0;
  private wisps: { m: THREE.Mesh; t: number; max: number; k: number; x: number; y: number; z: number }[] = []; private wisp = 0;
  // what comes and goes over the table
  private dome!: THREE.Group; private domeK = 0; private domeTo = 0; private heat!: THREE.Mesh; private heatK = 0;
  private knife!: THREE.Mesh; private cut: { t: number; f: number; ok: boolean; hit: boolean } | null = null;
  private marks: { g: THREE.Mesh; arrow: THREE.Mesh; k: number; glow: number }[] = []; private of = 0; private glow = new Set<number>();
  private dolls: Doll[] = []; private shine!: { rays: THREE.Mesh; halo: THREE.Mesh }; private shineK = 0; private shown: Doll | null = null;
  private plates: { g: THREE.Mesh; k: number; on: boolean }[] = [];
  private choosing = false; private partyT = -1;
  // the people
  private player: Actor | null = null; private host: Actor | null = null; private ownHost: Actor | null = null; private people: Person[] = []; private guests: RoscaGuest[] = [];
  private seating = false; private act: { p: Person; t: number; step: number; doll: number | null } | null = null; private look: THREE.Vector3 | null = null; private crowned = new Set<Actor>();
  private focus: Focus = 'dough'; private seatOf = 0;

  constructor(readonly particles: Particles) { this.group.visible = false; this.group.add(this.root, this.folk); }
  get active(): boolean { return this.group.visible; }

  // ───────────── what it is made of ─────────────

  private build(): void {
    if (this.built) return;
    this.built = true;
    const mesh = (g: THREE.BufferGeometry, m: THREE.Material, on: THREE.Object3D = this.root): THREE.Mesh => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = m === MAT.solid; on.add(o); return o; };
    mesh(tableGeo().merge(platterGeo()).merge(bowlsGeo()).build(), MAT.solid);
    this.ring.position.y = Y; this.root.add(this.ring);
    this.raw = breadGeo(0, 1, 0).build(); this.gold = breadGeo(0, 1, 1).build(); this.live = this.raw.clone();
    this.slit = mesh(slitGeo(0).build(), MAT.soft, this.ring); this.slit.visible = false;
    const hg = halo(18); for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(hg, lightMaterial('#FFFFFF', false)); m.visible = false; m.renderOrder = 5; this.root.add(m); this.wisps.push({ m, t: 9, max: 1, k: 1, x: 0, y: 0, z: 0 }); }
    const d = domeGeo(); this.dome = new THREE.Group(); this.dome.visible = false; this.root.add(this.dome);
    const glass = mesh(d.glass.build(), CLEAR, this.dome); glass.castShadow = false; glass.renderOrder = 3; mesh(d.gold.build(), this.candy, this.dome);
    this.heat = new THREE.Mesh(halo(40), lightMaterial('#FF8A24', false)); this.heat.rotation.x = -Math.PI / 2; this.heat.position.y = Y + 0.02; this.heat.scale.setScalar(1.02); this.heat.renderOrder = 2; this.root.add(this.heat);
    this.knife = mesh(knifeGeo().build(), this.candy); this.knife.visible = false;
    const mg = markGeo().build(), ag = arrowGeo().build();
    for (let i = 0; i < 16; i++) { const g = mesh(mg, MAT.soft, this.ring), arrow = mesh(ag, MAT.soft, this.ring); g.visible = arrow.visible = false; g.castShadow = false; this.marks.push({ g, arrow, k: 0, glow: 0 }); }
    for (let i = 0; i < 3; i++) { const obj = mesh(dollGeo(i as 0 | 1 | 2).build(), this.candy); obj.visible = false; this.dolls.push({ obj, mode: 'off', t: 0, from: new THREE.Vector3(), to: new THREE.Vector3(), seat: 0 }); }
    this.shine = { rays: new THREE.Mesh(rays(14), lightMaterial('#FFE59A')), halo: new THREE.Mesh(halo(36), lightMaterial('#FFF0C0')) };
    for (const m of [this.shine.rays, this.shine.halo]) { m.visible = false; m.renderOrder = 4; this.root.add(m); }
    SEATS.forEach((s, i) => { const g = mesh(plateGeo(PLATE_COLORS[i]!, s.x < 0 ? -1 : 1).build(), MAT.solid); g.position.set(s.plate[0], s.plate[1] + 0.003, s.plate[2]); g.visible = false; this.plates.push({ g, k: 0, on: false }); });
  }
  private shape(what: RoscaTop): THREE.BufferGeometry { let g = this.shapes.get(what); if (!g) { g = toppingOn(what).build(); this.shapes.set(what, g); } return g; }

  /** From the table's own space to the island's, and back. */
  private world(x: number, y: number, z: number, out = new THREE.Vector3()): THREE.Vector3 { return out.set(x, y, z).applyAxisAngle(UP, this.yaw).add(this.root.position); }
  private local(v: THREE.Vector3): THREE.Vector3 { return v.sub(this.root.position).applyAxisAngle(UP, -this.yaw); }
  private side(x: number): number { return clamp(x / 1.9, -1, 1); }
  private later(s: number, fn: () => void): void { this.due.push({ at: this.clock + s, fn }); this.due.sort((a, b) => a.at - b.at); }

  // ───────────── who is there ─────────────

  enter(spot: SpotInst, isl: Island, player: Actor, friend: Actor | null): void {
    if (this.active && this.spot === spot && this.player === player) return;
    this.build();
    if (this.active) this.exit();
    this.spot = spot; this.isl = isl; this.player = player;
    const p = (this.prop = spot.prop); this.root.position.set(p?.x ?? spot.x, p?.y ?? spot.y, p?.z ?? spot.z); this.root.rotation.y = this.yaw = p?.def.rot ?? 0; this.back.copy(this.root.quaternion).invert();
    if (p?.obj) p.obj.visible = false;
    this.group.visible = true;
    if (!friend && !this.ownHost) { const d = npcDef(ROSCA_HOST); if (d) { this.ownHost = new Actor(d.avatar, d.outfit, 6); this.ownHost.rideOff = true; this.folk.add(this.ownHost.critter.root); } }
    this.host = friend ?? this.ownHost; if (this.host) this.host.visible = true;
    this.clear(); this.dough(Array.from({ length: PLACES }, () => null)); this.focus = 'hello';
    player.critter.play('hop'); this.host?.critter.play('wave');
  }
  exit(): void {
    if (!this.active) return;
    this.clear();
    if (this.prop?.obj) this.prop.obj.visible = !this.prop.hidden;
    for (const a of this.crowned) a.dressUp(null);
    this.crowned.clear();
    for (const a of [this.player, this.host]) if (a) { a.critter.stop(); a.critter.lookAt(null); a.critter.setTool(null); a.rideOff = false; }
    if (this.ownHost) this.ownHost.visible = false;
    if (this.player && this.spot) this.player.place(this.spot.x, this.spot.z, Math.atan2(this.root.position.x - this.spot.x, this.root.position.z - this.spot.z), this.isl);
    this.group.visible = false; this.prop = null; this.spot = null; this.isl = null; this.player = null; this.host = null;
  }
  /** Only the player and Nana Coco at the table, and nothing going on. */
  private clear(): void {
    this.due = []; this.act = null; this.seating = false; this.choosing = false; this.partyT = -1; this.bake = null; this.spin = null; this.ring.rotation.y = 0; this.cut = null; this.knife.visible = false; this.slit.visible = false; this.slitT = 9;
    this.domeK = this.domeTo = 0; this.dome.visible = false; this.heatK = 0; this.of = 0; this.glow.clear(); this.shown = null; this.shineK = 0; this.look = null; this.wobble = 0;
    for (const d of this.dolls) { d.mode = 'off'; d.obj.visible = false; }
    for (const s of this.wisps) s.t = 9;
    for (const p of this.people) if (p.own) { p.a.critter.setTool(null); p.a.critter.root.removeFromParent(); p.a.dispose(); }
    this.people = []; this.guests = []; for (const p of this.plates) p.on = false;
    if (this.player) this.people.push(this.sit(this.player, 0, 'me', false));
    if (this.host) this.people.push(this.sit(this.host, 1, ROSCA_HOST, false));
  }
  private sit(a: Actor, seat: number, key: string, own: boolean): Person {
    const p: Person = { a, seat, key, own, way: [], wait: 0, here: true, piece: null };
    a.critter.stop(); a.critter.setTool(null); a.rideOff = true; this.stand(p); return p;
  }
  private stand(p: Person): void { const s = SEATS[p.seat]!, g = this.world(s.x, 0, s.z, _w); p.a.place(g.x, g.z, s.yaw + this.yaw, this.isl); p.a.faceYaw = s.yaw + this.yaw; p.here = true; p.way = []; }
  /** They hide those who walk about on the island. */
  hides(npc: string, a?: Actor): boolean {
    if (npc) return this.people.some(p => p.own && p.key === npc);
    const look = a && this.guests.some(g => 'look' in g) ? JSON.stringify(a.critter.look) : ''; return !!look && this.guests.some(g => 'look' in g && JSON.stringify(g.look) === look);
  }
  watch(a: Actor): boolean { return this.active && a === this.host; }

  private invite(who: RoscaGuest[]): void {
    this.guests = who; const keys = who.map(keyOf); let n = 0;
    // who is not in the list any more is gone; Nana Coco steps aside if she is not in it
    for (const p of [...this.people]) if (p.seat > 0 && !keys.includes(p.key)) { this.people = this.people.filter(q => q !== p); if (p.own) { p.a.critter.root.removeFromParent(); p.a.dispose(); } }
    who.slice(0, SEATS.length - 1).forEach((g, i) => {
      const seat = i + 1, key = keys[i]!, old = this.people.find(p => p.key === key);
      if (old) { if (old.seat !== seat) { old.seat = seat; this.stand(old); } this.plates[seat]!.on = true; return; }
      if (key === ROSCA_HOST && this.host) { this.people.push(this.sit(this.host, seat, key, false)); this.plates[seat]!.on = true; return; }
      const d = 'npc' in g ? npcDef(g.npc) : null, look = 'npc' in g ? d?.avatar : g.look, outfit = 'npc' in g ? d?.outfit : g.outfit; if (!look) return;
      const a = new Actor(look, outfit, 20 + seat * 3); a.rideOff = true; a.fx = this.particles; this.folk.add(a.critter.root);
      const s = SEATS[seat]!, k = Math.sign(s.x), p = this.sit(a, seat, key, true), from = this.world(k * (4.5 + rand(0, 0.5)), 0, -0.75 - Math.abs(s.z) * 0.35, _w);
      p.a.place(from.x, from.z, this.yaw - k * Math.PI / 2, this.isl); p.here = false; p.wait = 0.1 + Math.floor(n / 2) * 0.55 + (n % 2) * 0.2; n++;
      p.way = Math.abs(s.x) < 1.7 ? [[k * 2.5, -1.5], [s.x + k * 0.12, s.z - 0.06], [s.x, s.z]] : [[k * 2.7, s.z], [s.x, s.z]]; p.a.visible = false;
      this.people.push(p);
    });
    this.plates[0]!.on = true; this.focus = 'crowd'; this.seating = true;
  }
  /** One of them on the way to their seat. */
  private walk(p: Person, dt: number, t: number): void {
    const a = p.a, isl = this.isl; let v = 0;
    if (!p.here) {
      if ((p.wait -= dt) <= 0) {
        a.visible = true; const q = p.way[0];
        if (q) {
          const g = this.world(q[0], 0, q[1], _w), dx = g.x - a.x, dz = g.z - a.z, d = Math.hypot(dx, dz), step = WALK * dt;
          if (d <= step + 0.02) { a.x = g.x; a.z = g.z; p.way.shift(); } else { a.x += (dx / d) * step; a.z += (dz / d) * step; a.yaw = dampAngle(a.yaw, Math.atan2(dx, dz), 11, dt); v = WALK; }
        }
        if (!p.way.length) { p.here = true; a.faceYaw = SEATS[p.seat]!.yaw + this.yaw; a.critter.play(p.seat % 3 ? 'hop' : 'wave'); this.plates[p.seat]!.on = true; this.onSound('step', this.side(SEATS[p.seat]!.x), 0.5); }
      }
    }
    if (isl) a.y = isl.heightAt(a.x, a.z);
    a.update(dt, t, null, false); a.critter.speed = v; a.critter.update(dt, t);
  }

  // ───────────── the bread ─────────────

  private put(n: number, what: RoscaTop | null, show: boolean): void {
    const old = this.tops.find(q => q.n === n && q.off < 0);
    if (old) { if (old.what === what) return; if (show) { old.off = 0; this.onSound('off', this.side(onRing(old.f, RING.R, 0)[0]), 0.5); } else this.drop(old); }
    if (!what) return;
    const obj = new THREE.Mesh(this.shape(what), SHINY.has(what) ? this.candy : MAT.soft), f = this.clearOf(n); obj.castShadow = true;
    this.tops.push({ n, what, obj, f, to: f, t: show ? 0 : 9, off: -1 });
    if (show) this.later(0.24, () => { this.boingV -= 0.55; const p = onRing(f, RING.R, 0); this.onSound('land', this.side(p[0]), clamp01((this.tops.filter(q => q.off < 0).length - 1) / (PLACES - 1))); glints(this.particles, this.world(p[0], Y + crest(f, this.k) + 0.05, p[2], _w), 4, what === 'pink' ? '#FFC2D6' : '#FFF6DE', 0.45); });
  }
  private drop(q: Top): void { q.obj.removeFromParent(); this.tops = this.tops.filter(o => o !== q); }

  private dough(tops: (RoscaTop | null)[]): void {
    this.grid = 0; this.setCuts([]); for (const q of [...this.tops]) this.drop(q);
    this.setBake(0); this.raised = true; tops.slice(0, PLACES).forEach((w, n) => this.put(n, w, false)); this.focus = 'dough';
  }
  private setBake(k: number): void {
    if (k === this.k && this.live.userData.k === k) return;
    this.k = k; this.live.userData.k = k; this.gloss.value = smoothstep(0.5, 1, k);
    for (const a of ['position', 'normal', 'color'] as const) { const A = this.raw.getAttribute(a).array, B = this.gold.getAttribute(a).array, q = this.live.getAttribute(a) as THREE.BufferAttribute, O = q.array as Float32Array; for (let i = 0; i < O.length; i++) O[i] = A[i]! + (B[i]! - A[i]!) * k; q.needsUpdate = true; }
  }

  /** The bread open at these turns (none = whole). The pieces that stay as they were keep their place. */
  private setCuts(cuts: number[]): void {
    this.cuts = [...new Set(cuts.map(c => Math.round(turn(c) * 48) / 48 % 1))].sort((a, b) => a - b);
    const n = this.cuts.length, want = n ? this.cuts.map((c, i) => [c, i < n - 1 ? this.cuts[i + 1]! : this.cuts[0]! + 1] as const) : [[0, 1] as const], keep: Piece[] = [];
    for (const [from, to] of want) {
      const old = this.pieces.find(p => p.from === from && p.to === to && !p.eaten && p.seat < 0 && !p.fly && (n !== 1 || p.mesh.geometry !== this.live) && (n > 0 || p.mesh.geometry === this.live));
      if (old) { keep.push(old); continue; }
      const mid = n < 2 ? (n ? from + 0.5 : 0) : (from + to) / 2, at = n < 2 ? new THREE.Vector3() : new THREE.Vector3(...onRing(mid, RING.R, 0)), gap = n === 1 ? 0.0062 : 0.0016;
      const geo = n ? breadGeo(from + gap, to - gap, 1).build().translate(-at.x, 0, -at.z) : this.live, g = new THREE.Group(), mesh = new THREE.Mesh(geo, this.crustMat); mesh.castShadow = true; g.add(mesh); this.ring.add(g); g.position.copy(at);
      keep.push({ from, to, g, mesh, at, mid, out: 0, outTo: 0, eaten: 0, seat: -1, fly: null, pop: 0 });
    }
    for (const p of this.pieces) if (!keep.includes(p)) { p.g.removeFromParent(); if (p.mesh.geometry !== this.live) p.mesh.geometry.dispose(); }
    this.pieces = keep; for (const p of keep) p.outTo = n < 2 ? 0 : 0.032 / Math.sin(Math.PI / n);
    this.settle();
  }
  /** The toppings, clear of where the knife may come down. */
  private settle(): void { for (const q of this.tops) q.to = this.clearOf(q.n); }
  private clearOf(n: number): number { return placeAt(n, this.grid ? Array.from({ length: this.grid }, (_, i) => i / this.grid) : this.cuts); }
  /** Which piece is that place of the ring in? */
  private pieceAt(f: number): number { return this.pieces.findIndex(p => turn(f - p.from) < p.to - p.from - 1e-6 || p.to - p.from > 0.9999); }

  // ───────────── what it is told ─────────────

  cue(c: RoscaCue): void {
    if (!this.active) return;
    if (c.op !== 'top' && c.op !== 'marks' && c.op !== 'choose' && c.op !== 'idle') this.hurry();
    switch (c.op) {
      case 'dough': this.clear(); this.dough(c.tops); break;
      case 'top': if (!this.raised) this.dough(this.asOnBread()); this.put(c.at, c.top, true); break;
      case 'hide': this.hide(c.dolls); break;
      case 'bake': this.raised = false; this.domeTo = 1; this.dome.visible = true; this.bake = { t: 0 }; this.focus = 'dough'; break;
      case 'bread': {
        this.raised = false; for (const q of [...this.tops]) this.drop(q); this.setBake(1); this.home(); this.grid = Math.min(16, Math.max(0, c.of)); this.setCuts([]); this.setCuts(c.cuts.map(n => n / c.of)); c.tops.slice(0, PLACES).forEach((w, n) => this.put(n, w, false));
        for (const p of this.pieces) p.out = p.outTo; this.focus = 'cut'; break;
      }
      case 'marks': this.of = Math.min(16, Math.max(0, c.of)); this.glow = new Set(c.glow ?? []); if (this.of) { this.focus = 'cut'; if (this.of !== this.grid && !this.cuts.length) { this.grid = this.of; this.settle(); } } break;
      case 'cut': this.cut = { t: 0, f: turn(c.at / c.of), ok: c.ok, hit: false }; this.focus = 'cut'; break;
      case 'guests': this.invite(c.who); break;
      case 'choose': this.choosing = true; this.of = 0; this.focus = 'cut'; break;
      case 'mine': this.serve(c.piece); break;
      case 'turn': this.focus = 'seat'; this.seatOf = c.seat; break;
      case 'bite': this.eat(c.seat, c.doll); break;
      case 'party': this.party(); break;
      case 'idle': this.of = 0; this.glow.clear(); this.choosing = false; this.focus = 'hello'; break;
    }
  }
  private asOnBread(): (RoscaTop | null)[] { return Array.from({ length: PLACES }, (_, n) => this.tops.find(q => q.n === n && q.off < 0)?.what ?? null); }
  /** Whatever was going on is over at once (somebody was in a hurry). */
  private hurry(): void {
    if (this.bake) { this.bake = null; this.setBake(1); this.domeTo = 0; }
    this.spin = null; this.ring.rotation.y = 0; this.due.splice(0).forEach(d => d.fn());
    for (const d of this.dolls) if (d.mode === 'wait' || d.mode === 'hop') { d.mode = 'off'; d.obj.visible = false; }
    const c = this.cut; if (c) { this.cut = null; this.knife.visible = false; if (c.ok && !c.hit) this.setCuts([...this.cuts, c.f]); }
    if (this.seating) { this.seating = false; for (const p of this.people) if (!p.here) { p.a.visible = true; this.stand(p); this.plates[p.seat]!.on = true; } }
    for (const p of this.pieces) if (p.fly) { p.seat = p.fly.seat; p.fly = null; }
    if (this.act) { const a = this.act; this.act = null; this.after(a.p); }
    if (this.shown) { this.shown.mode = 'home'; this.shown.t = 9; this.shown = null; }
  }
  /** Every piece back on the platter. */
  private home(): void { for (const p of this.people) p.piece = null; for (const d of this.dolls) { d.mode = 'off'; d.obj.visible = false; } this.shown = null; this.shineK = 0; for (const p of [...this.pieces]) if (p.seat >= 0 || p.eaten) { p.g.removeFromParent(); if (p.mesh.geometry !== this.live) p.mesh.geometry.dispose(); this.pieces = this.pieces.filter(q => q !== p); } }

  private hide(n: number): void {
    this.focus = 'dough'; const from = rand(0, 1);
    this.dolls.slice(0, n).forEach((d, i) => {
      const f = turn(from + (i + rand(-0.12, 0.12)) / n), x = (i - (n - 1) / 2) * 0.27;
      d.mode = 'wait'; d.t = -i * 0.12; d.from.set(x, Y + 0.012, 0.05); d.to.set(...onRing(f, RING.R, Y + 0.07)); d.obj.visible = false;
      this.later(0.95 + i * 0.46, () => { d.mode = 'hop'; d.t = 0; });
      this.later(1.37 + i * 0.46, () => { d.mode = 'off'; d.obj.visible = false; this.boingV -= 1.3; this.onSound('doll', this.side(d.to.x), (i + 1) / 3); const w = this.world(d.to.x, Y + 0.18, d.to.z, _w); glints(this.particles, w, 7, '#FFF1D2', 0.7); this.particles.puff(w.x, w.y, w.z, '#FFF6E2'); });
    });
    const end = 1.37 + Math.max(0, n - 1) * 0.46 + 0.3;
    this.later(end, () => { this.spin = { t: 0 }; this.onSound('spin', 0, 0.7); });
    this.later(end + 1.75, () => { this.spin = null; this.ring.rotation.y = 0; this.onAt('hidden'); });
  }

  private serve(n: number): void {
    this.choosing = false; const mine = this.pieces[clamp(n, 0, this.pieces.length - 1)]; if (!mine) { this.onAt('served'); return; }
    this.focus = 'crowd'; const rest = this.pieces.filter(p => p !== mine), seats = this.people.map(p => p.seat).filter(s => s > 0).sort((a, b) => a - b);
    const go = (p: Piece, seat: number, wait: number): void => this.later(wait, () => { p.fly = { t: 0, from: p.g.position.clone(), seat }; this.plates[seat]!.on = true; });
    this.plates[0]!.on = true; go(mine, 0, 0.02);
    seats.forEach((s, i) => { const p = rest[i]; if (p) go(p, s, 0.55 + i * 0.13); });
    this.later(1.25 + Math.min(seats.length, rest.length) * 0.13, () => this.onAt('served'));
  }

  private eat(seat: number, doll: number | null): void {
    const p = this.people.find(q => q.seat === seat); this.focus = 'seat'; this.seatOf = seat;
    if (!p) { this.later(0.2, () => this.onAt('bitten')); return; }
    this.act = { p, t: 0, step: 0, doll }; const T = p.a.critter.toolPose;
    p.a.critter.stop(); p.a.critter.setTool(new THREE.Group()); T.armS = 1.3; T.armR = -0.4; T.armLs = 1.3; T.armLr = -0.36; T.tip = 0; T.lean = 0; T.w = 0;
  }
  /** Their paws are free again, and what is left of the piece is on the plate. */
  private after(p: Person): void { p.a.critter.setTool(null); if (p.a.critter.emoting === 'eat') p.a.critter.stop(); }

  private party(): void {
    this.partyT = 0; this.focus = 'crowd'; this.onSound('cheer', 0, 1);
    for (let i = 0; i < 3; i++) this.later(0.05 + i * 0.75, () => { for (const k of [-1, 1]) { const w = this.world(k * (1.2 + i * 0.3), 0.5, -0.6, _w); this.particles.burst(i === 1 ? 'sparkle' : 'confetti', w.x, w.y, w.z, this.root.position.y); } });
    this.people.forEach((p, i) => this.later(0.1 + i * 0.17, () => {
      this.crowned.add(p.a); p.a.dressUp({ head: REYES_CROWN.id }); p.a.critter.play((['cheer', 'dance', 'hop'] as const)[i % 3]!); p.a.critter.boing(0.12);
      this.particles.sparkle(p.a.x, p.a.y + 1.1, p.a.z, 7, '#FFE27A');
    }));
  }

  // ───────────── every frame ─────────────

  update(dt: number, t: number): void {
    if (!this.active) return;
    this.clock += dt;
    while (this.due.length && this.due[0]!.at <= this.clock) this.due.shift()!.fn();
    if (this.prop?.obj?.visible) this.prop.obj.visible = false; // (the island makes a new one when its look changes)
    this.updateBread(dt, t); this.updateTools(dt, t); this.updateDolls(dt, t); this.updateFolk(dt, t);
  }

  private updateBread(dt: number, t: number): void {
    // it goes into the heat, swells and turns golden
    const b = this.bake;
    if (b) {
      const was = b.t; b.t += dt; const once = (at: number): boolean => was < at && b.t >= at;
      if (once(0.5)) this.onSound('oven', 0, 0.8);
      this.heatK = smoothstep(0.5, 1.2, b.t) * (1 - smoothstep(3.7, 4.1, b.t));
      this.setBake(easeInOut(clamp01((b.t - 0.8) / 2.9)));
      if (b.t > 1.2 && b.t < 3.8 && Math.floor(b.t * 7) !== Math.floor(was * 7)) this.steam(rand(0, 1), 0.5, 0.35);
      if (once(3.9)) { this.onSound('ding', 0, 1); this.boingV -= 0.9; }
      if (once(4.05)) { this.domeTo = 0; for (let i = 0; i < 12; i++) this.steam(i / 12, 1, 0.1); glints(this.particles, this.world(0, Y + 0.3, 0, _w), 16, '#FFE27A', 1.5); }
      if (once(4.75)) { this.bake = null; this.onAt('baked'); }
    } else if (this.k > 0.9 && !this.raised && Math.random() < dt * 1.1) this.steam(rand(0, 1), 0.35, 0.16);
    const sp = this.spin; if (sp) { sp.t += dt; const u = clamp01(sp.t / 1.65); this.ring.rotation.y = -TAU * 3 * (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2); }
    this.boingV += (-190 * this.boing - 11 * this.boingV) * dt; this.boing += this.boingV * dt; this.wobble = damp(this.wobble, 0, 3.2, dt);
    this.ring.scale.set(1 - this.boing * 0.5, 1 + this.boing, 1 - this.boing * 0.5);
    this.ring.rotation.z = Math.sin(t * 26) * 0.035 * this.wobble; this.ring.position.y = Y + Math.abs(Math.sin(t * 13)) * 0.012 * this.wobble;
    this.pieces.forEach((p, i) => {
      if (p.fly) {
        const f = p.fly; f.t += dt / 0.52; const k = clamp01(f.t), e = easeInOut(k), s = SEATS[f.seat]!;
        _v.set(s.plate[0], s.plate[1] + 0.022 - this.ring.position.y, s.plate[2]); p.g.position.lerpVectors(f.from, _v, e); p.g.position.y += Math.sin(k * Math.PI) * 0.42;
        p.g.scale.setScalar(lerp(1, this.plateSize(p), e)); p.g.rotation.y = this.lie(p, s.a) * e;
        if (k >= 1) { p.fly = null; p.seat = f.seat; const q = this.people.find(w => w.seat === f.seat); if (q) { q.piece = p; q.a.critter.boing(0.08); } this.onSound('plate', this.side(s.x), 0.5); }
      } else if (p.seat < 0) {
        p.out = damp(p.out, p.outTo, 7, dt); p.pop = damp(p.pop, 0, 6, dt); const breathe = this.choosing ? 0.5 + 0.5 * Math.sin(t * 3.2 + i * 1.7) : 0, q = 1 + p.pop * 0.12 + breathe * 0.035;
        p.g.position.set(p.at.x + Math.sin(p.mid * TAU) * p.out, (breathe * 0.02 + p.pop * 0.05), p.at.z - Math.cos(p.mid * TAU) * p.out); p.g.scale.setScalar(q); p.g.rotation.y = 0;
      }
    });
    for (const q of [...this.tops]) {
      q.t += dt; q.f += angle(q.to - q.f) * (1 - Math.exp(-9 * dt));
      const i = this.pieceAt(q.f), p = this.pieces[i]; if (!p) { q.obj.visible = false; continue; }
      if (q.obj.parent !== p.g) p.g.add(q.obj);
      const gone = p.eaten > 0 && turn(q.f - p.from) < p.eaten * (p.to - p.from), at = onRing(q.f, RING.R, crest(q.f, this.k) - 0.004), fall = q.t < 0.24 ? 1 - Math.pow(q.t / 0.24, 2) : 0, land = q.t < 0.6 ? 1 - 0.26 * Math.sin(clamp01((q.t - 0.24) / 0.36) * Math.PI) : 1;
      q.obj.visible = !gone; q.obj.position.set(at[0] - p.at.x, at[1] + fall * 0.5, at[2] - p.at.z); q.obj.rotation.set(0, across(q.f), fall * 0.5); q.obj.scale.set(1.12 / Math.sqrt(land), 1.12 * land, 1.12 / Math.sqrt(land));
      if (q.off >= 0) { q.off += dt / 0.42; const k = clamp01(q.off), o = 0.32 * k; q.obj.position.x += Math.sin(q.f * TAU) * o; q.obj.position.z -= Math.cos(q.f * TAU) * o; q.obj.position.y += Math.sin(k * Math.PI) * 0.26 - k * 0.08; q.obj.rotation.x = k * 5; q.obj.scale.multiplyScalar(1 - smoothstep(0.6, 1, k)); if (k >= 1) this.drop(q); }
    }
  }
  private steam(f: number, k: number, up: number): void {
    const p = onRing(f, RING.R + rand(-0.12, 0.12), Y + up), s = this.wisps[(this.wisp = (this.wisp + 1) % this.wisps.length)]!;
    s.t = 0; s.max = rand(1.3, 2); s.k = 0.5 + 0.5 * k; s.x = p[0]; s.y = p[1]; s.z = p[2];
  }
  private plateSize(p: Piece): number { return Math.min(ON_PLATE, 0.075 / (p.to - p.from)); }
  /** The turn with which a piece lies on a plate: its crumb seen from the near side. */
  private lie(p: Piece, a: number): number { return Math.atan2(Math.sin(p.mid * TAU - a * 0.4 + 0.5), Math.cos(p.mid * TAU - a * 0.4 + 0.5)); }

  private updateTools(dt: number, t: number): void {
    // steam: soft wisps that rise, sway and thin out
    this.wisps.forEach((s, i) => { s.t += dt; const k = s.t / s.max, m = s.m; m.visible = k < 1; if (!m.visible) return; m.position.set(s.x + Math.sin(t * 1.9 + i * 2.1) * 0.05 * k, s.y + k * 0.46 * s.k, s.z); m.scale.set((0.07 + 0.16 * k) * (0.6 + s.k), (0.1 + 0.27 * k) * (0.6 + s.k), 1); (m.material as THREE.MeshBasicMaterial).opacity = Math.sin(Math.min(1, k * 1.15) * Math.PI) ** 0.8 * 0.42 * s.k; });
    // the glass bell
    this.domeK = this.domeTo ? Math.min(1, this.domeK + dt / 0.55) : Math.max(0, this.domeK - dt / 0.6); this.dome.visible = this.domeK > 0;
    if (this.dome.visible) { const e = this.domeTo ? easeOut(this.domeK) : easeInOut(this.domeK); this.dome.position.y = Y - 0.012 + (1 - e) * 1.7; this.dome.scale.setScalar(0.4 + 0.6 * smoothstep(0, 0.35, this.domeK)); }
    if (!this.bake) this.heatK = damp(this.heatK, 0, 6, dt);
    (this.heat.material as THREE.MeshBasicMaterial).opacity = this.heatK * (0.74 + 0.16 * Math.sin(t * 5)); this.heat.visible = this.heatK > 0.01;
    // where it can be cut
    this.marks.forEach((m, i) => {
      const f = this.of ? i / this.of : i / 16, on = i < this.of && !this.cuts.some(c => Math.abs(angle(c - f)) < 0.004), glow = on && this.glow.has(i);
      m.k = damp(m.k, on ? 1 : 0, on ? 9 : 16, dt); m.glow = damp(m.glow, glow ? 1 : 0, 8, dt); m.g.visible = m.k > 0.02; m.arrow.visible = m.glow > 0.05; if (!m.g.visible && !m.arrow.visible) return;
      const y = crest(f, 1), at = onRing(f, RING.R, y + 0.003), beat = 0.5 + 0.5 * Math.sin(t * 5.4), s = m.k * (1 + m.glow * (0.16 + 0.2 * beat));
      m.g.position.set(...at); m.g.rotation.y = across(f); m.g.scale.set(m.k, s, m.k * (1 + m.glow * 0.7)); m.arrow.position.set(...onRing(f, RING.R - RING.r - 0.02 - 0.05 * beat, 0.09)); m.arrow.rotation.set(0, across(f), Math.PI / 2); m.arrow.scale.setScalar(m.glow * 1.45);
    });
    // the knife comes down, saws twice, and the bread opens; or it does not, and closes again
    const c = this.cut;
    if (c) {
      const was = c.t; c.t += dt; const once = (at: number): boolean => was < at && c.t >= at, top = Y + crest(c.f, 1), kn = this.knife, u = c.t, down = c.ok ? smoothstep(0.26, 0.5, u) * (top - Y - 0.012) : smoothstep(0.26, 0.34, u) * 0.03, up = c.ok ? smoothstep(0.58, 0.82, u) : smoothstep(0.36, 0.62, u);
      kn.visible = u < (c.ok ? 0.84 : 0.66); const p = onRing(c.f, RING.R + 0.02 + (u > 0.26 && u < 0.52 ? Math.sin((u - 0.26) * 46) * 0.05 : 0), top + (1 - easeOut(clamp01(u / 0.26))) * 0.6 - down + up * 0.55);
      kn.position.set(...p); kn.rotation.set(0, across(c.f), 0.28 * (1 - clamp01(u / 0.26)) + up * 0.35); kn.scale.setScalar(1.12 * Math.min(1, u / 0.1) * (1 - smoothstep(0.6, 1, up)));
      if (once(0.26)) this.onSound('knife', this.side(p[0]), 0.8);
      if (c.ok && once(0.52)) { c.hit = true; this.setCuts([...this.cuts, c.f]); this.boingV -= 1.1; this.onSound('crack', this.side(p[0]), 1); const w = this.world(p[0], top, p[2], _w); this.particles.crumbs(w.x, w.y, w.z, 9, '#F3C67E'); glints(this.particles, w, 6, '#FFF3CE', 0.8); }
      if (!c.ok && once(0.34)) { this.slitT = 0; this.slit.position.set(...onRing(c.f, RING.R, 0)); this.slit.rotation.y = across(c.f); this.wobble = 1; this.onSound('no', this.side(p[0]), 0.7); }
      if (c.ok && once(0.95)) { this.cut = null; this.onAt('cut'); } else if (!c.ok && once(1.05)) { this.cut = null; this.onAt('healed'); }
    }
    if (this.slitT < 1) { this.slitT += dt / 0.75; const k = Math.sin(clamp01(this.slitT) * Math.PI); this.slit.visible = this.slitT < 1; this.slit.scale.set(1, 1, Math.max(0.02, k)); }
    this.plates.forEach(p => { p.k = Math.min(1, Math.max(0, p.k + (p.on ? dt / 0.34 : -dt / 0.2))); p.g.visible = p.k > 0; if (p.g.visible) p.g.scale.setScalar(p.on ? Math.max(0.01, easeOutBack(p.k)) : p.k); });
  }

  private updateDolls(dt: number, t: number): void {
    this.dolls.forEach((d, i) => {
      const o = d.obj; if (d.mode === 'off') return; d.t += dt; o.visible = d.t > 0;
      if (d.mode === 'wait') { const k = clamp01(d.t / 0.4); o.position.copy(d.from); o.position.y += Math.abs(Math.sin(d.t * 7 + i)) * 0.035 * k; o.scale.setScalar(Math.max(0.01, easeOutBack(k)) * DOLL); o.rotation.set(0, Math.sin(d.t * 5 + i) * 0.2, 0); }
      else if (d.mode === 'hop') { const k = clamp01(d.t / 0.42); o.position.lerpVectors(d.from, d.to, k); o.position.y += Math.sin(k * Math.PI) * 0.42; o.rotation.set(0, k * 6, Math.sin(k * Math.PI) * 0.4); o.scale.setScalar(DOLL * (1 - 0.6 * smoothstep(0.75, 1, k))); }
      else if (d.mode === 'show') { const k = clamp01(d.t / 0.62), e = easeOutBack(k); o.position.lerpVectors(d.from, d.to, easeOut(k)); o.position.y += Math.sin(k * Math.PI) * 0.18 + (k >= 1 ? Math.sin(t * 2.6) * 0.022 : 0); o.scale.setScalar(Math.max(0.05, lerp(0.35, 1.6, e))); o.rotation.set(0, facing(SEATS[d.seat]!) + (1 - easeOut(k)) * -9 + Math.sin(t * 1.7) * 0.28 * k, 0); if (d.t > 4.2) { d.mode = 'home'; d.t = 0; d.from.copy(o.position); if (this.shown === d) this.shown = null; } }
      else { const s = SEATS[d.seat]!, k = clamp01(d.t / 0.55); _v.set(s.plate[0] - Math.sign(s.x) * 0.15, s.plate[1] + 0.018, s.plate[2] + 0.1); if (d.t < 8) o.position.lerpVectors(d.from, _v, easeInOut(k)); else o.position.copy(_v); if (k < 1 && d.t < 8) o.position.y += Math.sin(k * Math.PI) * 0.2; o.scale.setScalar(lerp(o.scale.x, 0.62, Math.min(1, dt * 7 + (d.t > 8 ? 1 : 0)))); o.rotation.set(0, dampAngle(o.rotation.y, 0, 6, dt), 0); }
    });
    // the light behind the one that was found
    const s = this.shown; this.shineK = damp(this.shineK, s && s.t > 0.2 ? 1 : 0, s ? 7 : 10, dt);
    for (const m of [this.shine.rays, this.shine.halo]) { m.visible = this.shineK > 0.02; if (s) m.position.copy(s.obj.position).add(_u.set(0, 0.24, -0.12)); }
    (this.shine.rays.material as THREE.MeshBasicMaterial).opacity = this.shineK * 0.75; (this.shine.halo.material as THREE.MeshBasicMaterial).opacity = this.shineK * 0.8;
    this.shine.rays.scale.setScalar(0.62 * (0.7 + 0.3 * this.shineK)); this.shine.halo.scale.setScalar(0.52);
  }
  billboard(cam: THREE.Camera, t: number): void {
    for (const s of this.wisps) if (s.m.visible) s.m.quaternion.copy(this.back).multiply(cam.quaternion);
    if (this.shineK > 0.02) for (const m of [this.shine.halo, this.shine.rays]) { m.quaternion.copy(this.back).multiply(cam.quaternion); if (m === this.shine.rays) m.rotateZ(t * 0.35); }
  }

  private updateFolk(dt: number, t: number): void {
    for (const p of this.people) if (p.own) this.walk(p, dt, t);
    if (this.seating && this.people.every(p => p.here)) { this.seating = false; this.later(0.35, () => { this.onAt('seated'); if (this.focus === 'crowd') this.focus = 'cut'; }); }
    this.bite(dt);
    // everybody looks at what is going on
    const doll = this.shown?.obj.position, eater = this.act?.p.a, knife = this.cut ? this.knife.position : null, d = this.dolls.find(q => q.mode === 'wait' || q.mode === 'hop');
    const at = doll ? this.world(doll.x, doll.y + 0.2, doll.z, _c) : eater ? eater.critter.spot('head', 1, _c) : knife ? this.world(knife.x, knife.y, knife.z, _c) : d ? this.world(d.obj.position.x, d.obj.position.y, d.obj.position.z, _c) 
      // (seen from above they look up over the bread, so that their faces show)
      : this.focus === 'seat' || this.focus === 'crowd' ? this.world(0, 0.8, 0.6, _c) : this.world(0, 1.55, 1.3, _c);
    this.look ??= new THREE.Vector3(); this.look.lerp(at, 1 - Math.exp(-7 * dt));
    for (const p of this.people) {
      const c = p.a.critter; if (!p.here || this.partyT >= 0) { c.lookAt(null); continue; }
      c.lookAt(p.a === eater ? null : this.look); if (!p.a.walking) p.a.faceYaw = SEATS[p.seat]!.yaw + this.yaw;
      // what lies on their plate
      const q = p.piece, s = SEATS[p.seat]!; if (q && q.seat === p.seat && this.act?.p !== p) { _v.set(s.plate[0], s.plate[1] + 0.022 - this.ring.position.y, s.plate[2]); q.g.position.lerp(_v, 1 - Math.exp(-12 * dt)); q.g.rotation.set(0, this.lie(q, s.a), 0); const z = this.plateSize(q); q.g.scale.setScalar(damp(q.g.scale.x, z, 12, dt)); }
    }
    if (this.partyT >= 0) { const was = this.partyT; this.partyT += dt; if (Math.floor(this.partyT / 1.9) !== Math.floor(was / 1.9)) this.people.forEach((p, i) => { if (!p.a.critter.emoting) p.a.critter.play((['dance', 'hop', 'cheer', 'wave'] as const)[(i + Math.floor(this.partyT / 1.9)) % 4]!); }); }
  }

  /** Somebody takes the piece in both paws and bites. */
  private bite(dt: number): void {
    const a = this.act; if (!a) return;
    const p = a.p, c = p.a.critter, T = c.toolPose, q = p.piece, s = SEATS[p.seat]!, was = a.t; a.t += dt; const u = a.t, once = (at: number): boolean => was < at && u >= at;
    T.w = smoothstep(0, 0.3, u) * (1 - smoothstep(1.5, 1.85, u));
    if (q) {
      const paw = this.paws(p, _v), hold = smoothstep(0.08, 0.34, u) * (1 - smoothstep(1.4, 1.8, u)); paw.y -= this.ring.position.y;
      _w.set(s.plate[0], s.plate[1] + 0.022 - this.ring.position.y, s.plate[2]); q.g.position.lerpVectors(_w, paw, hold); q.g.position.y += Math.sin(hold * Math.PI) * 0.06;
      const z = this.plateSize(q); q.g.scale.setScalar(lerp(z, z * (IN_PAWS / ON_PLATE), hold)); q.g.rotation.set(0.5 * hold, lerp(this.lie(q, s.a), this.lie(q, s.a) + 0.2, hold), 0);
    }
    if (once(0.42)) c.play('eat');
    if (once(0.62) || once(0.98)) { const m = c.mouthAt(_u); this.onSound('bite', this.side(s.x), 0.7); this.particles.crumbs(m.x, m.y - 0.02, m.z + 0.04, 6, '#EDB568'); if (q && once(0.98)) this.chew(q); }
    if (once(1.12)) {
      const d = a.doll === null ? null : this.dolls[a.doll]; c.stop();
      if (d) {
        const m = this.local(c.mouthAt(_u)); d.mode = 'show'; d.t = 0; d.seat = p.seat; d.from.copy(m); d.to.set(s.x * 0.86, 1.32, s.z * 0.86 + 0.12); this.shown = d; this.onSound('found', this.side(s.x), 1); c.play('cheer'); c.happy = 3;
        const w = this.world(d.to.x, d.to.y + 0.1, d.to.z, _w); this.particles.sparkle(w.x, w.y - 0.5, w.z, 6, '#FFE27A'); this.later(0.45, () => { const g = this.world(d.to.x, d.to.y + 0.2, d.to.z, _w); glints(this.particles, g, 9, '#FFE27A', 1.1); const b = this.world(s.x * 0.98, 0.9, s.z * 1.02, _u); this.particles.burst('confetti', b.x, b.y, b.z, this.root.position.y); for (const o of this.people) if (o !== p) o.a.critter.play(o.seat % 2 ? 'hop' : 'cheer'); });
      } else { c.happy = 2; c.boing(0.06); }
      this.onAt('bitten');
    }
    if (once(1.9)) { this.act = null; this.after(p); }
  }
  /** A third of it is gone. */
  private chew(q: Piece): void {
    q.eaten = Math.min(0.78, q.eaten + 0.27); const from = q.from + (q.to - q.from) * q.eaten, old = q.mesh.geometry;
    q.mesh.geometry = breadGeo(from, q.to - 0.0016, 1, 0.05).build().translate(-q.at.x, 0, -q.at.z); if (old !== this.live) old.dispose();
  }
  /** Where a piece goes in their paws, in the table's own space. */
  private paws(p: Person, out: THREE.Vector3): THREE.Vector3 {
    const t = p.a.critter.tool; if (t) { t.updateWorldMatrix(true, false); t.getWorldPosition(out); } else out.set(p.a.x, p.a.y + 0.4, p.a.z);
    const s = p.a.critter.root.scale.y; _u.set(0.085, -0.03, 0.07).multiplyScalar(s).applyAxisAngle(UP, p.a.yaw); return this.local(out.add(_u));
  }

  // ───────────── fingers, and where things are ─────────────

  where(what: RoscaTouch, of?: number | null): { p: THREE.Vector3; r: number } | null {
    if (!this.active) return null;
    // (what somebody says goes over the doll they have just found)
    const d = this.shown; if (what.what === 'seat' && d?.mode === 'show' && d.seat === what.at) return { p: this.world(d.to.x, d.to.y + 0.4, d.to.z), r: 0.3 };
    if (what.what === 'seat') { const p = this.people.find(q => q.seat === what.at); return p?.a.critter.root.visible ? { p: p.a.critter.spot('head', 1, new THREE.Vector3()), r: 0.3 } : null; }
    if (what.what === 'piece') { const p = this.pieces[what.at]; if (!p || p.seat >= 0) return null; const f = p.mid, at = onRing(f, RING.R + p.out, Y + crest(f, 1)); return { p: this.world(...at), r: 0.12 }; }
    const f = what.what === 'place' ? (what.at + 0.5) / PLACES : what.at / (of || this.of || 16); return { p: this.world(...onRing(f, RING.R, Y + crest(f, this.k))), r: 0.1 };
  }
  down(ray: THREE.Ray): boolean {
    const o = this.root.position;
    // somebody at the table
    for (const p of this.people) { const h = p.a.critter.spot('head', 1, _v); if (p.a.critter.root.visible && ray.distanceToPoint(h) < 0.3 && !this.raised) { this.onTouch({ what: 'seat', at: p.seat }); p.a.critter.boing(0.08); return true; } }
    const y = o.y + Y + 0.13, k = (y - ray.origin.y) / ray.direction.y; if (!(k > 0)) return true;
    const { x, z } = this.local(_v.copy(ray.direction).multiplyScalar(k).add(ray.origin)), r = Math.hypot(x, z), f = turn(Math.atan2(x, -z) / TAU);
    if (r < 0.24 || r > 1.02) return true;
    if (this.raised) this.onTouch({ what: 'place', at: Math.floor(f * PLACES) % PLACES });
    else if (this.of) { const n = Math.round(f * this.of) % this.of; this.onTouch({ what: 'mark', at: n }); }
    else if (this.cuts.length) { const n = this.pieceAt(f), p = this.pieces[n]; if (p && p.seat < 0 && !p.fly) { p.pop = 1; this.onTouch({ what: 'piece', at: n }); } }
    return true;
  }
  move(): void { /* one touch, one place */ }
  up(): void { /* (see down) */ }

  view(portrait: boolean, shape = 1): ShowView {
    const wide = shape > 1.15, v = (x: number, y: number, z: number, pitch: number, across: number, tall: number, turned = 0): ShowView => { const p = this.world(x, y, z, _w); return { x: p.x, y: p.y, z: p.z, yaw: this.yaw + turned, pitch, across, tall, range: 5.5 }; };
    if (this.focus === 'hello') return this.people.length > 2 ? v(0, 0.72, -0.4, 0.5, portrait ? 3.9 : 4.6, 2.7) : portrait ? v(0, 0.86, -0.62, 0.44, 2.35, 2.2) : v(0, 0.8, -0.5, 0.42, 3.2, 2.3);
    if (this.focus === 'dough') return v(0, Y + 0.1, wide ? -0.08 : -0.12, 0.92, 1.92, 1.62);
    if (this.focus === 'cut') return this.people.length > 2 || wide ? v(0, Y + 0.1, -0.42, 0.86, 1.98, 2.3) : v(0, Y + 0.1, -0.36, 0.86, 1.92, 2.1);
    if (this.focus === 'crowd') return portrait ? v(0, 0.62, -0.32, 0.6, this.people.length > 6 ? 4.35 : this.people.length > 4 ? 4.2 : 3.4, 2.5) : v(0, 0.62, -0.3, 0.52, 4.6, 2.5);
    // somebody bites: from across the table, so that their face is seen
    const s = SEATS[this.seatOf]!, t = facing(s), up = this.shown ? 0.2 : 0; return portrait ? v(s.x * 0.95, 0.92 + up, s.z * 0.95, 0.36, 1.5, 1.5 + up * 2, t) : v(s.x * 0.8, 0.88 + up, s.z * 0.84, 0.36, 2.5, 1.62 + up * 2, t);
  }
}
const angle = (d: number): number => d - Math.round(d);
/** From which side the camera looks at somebody at the table: from across it, so that their face is seen. */
const facing = (s: (typeof SEATS)[number]): number => -s.a * 0.62;
