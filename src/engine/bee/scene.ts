/**
 * La abejita que deletrea (world mode 'bee'): a garden as a bee sees it. Flowers taller than anybody give their letters,
 * Abecé carries each one to its cell of the honeycomb, the picture of the word stands in a big flower (which stays shut
 * round it in the contest), and every word is one more spoon of honey in the jar.
 *
 * Fingers may be faster than the bee: right letters wait in a line (`grains`) and she hurries. A show in several steps is
 * a list of moments (`later`); a new cue brings the ones that matter forward and drops the others.
 */
import * as THREE from 'three';
import type { BeeCue, BeeMoment, BeeNoise, BeeTable, BeeTap, CelebrateKind } from '../api';
import { npcDef } from '../../data';
import { Critter } from '../critter/rig';
import { Geo } from '../kit/geo';
import { flatMaterial, MAT, softMaterial } from '../kit/material';
import { clamp, clamp01, damp, easeInOut, easeOut, easeOutBack, lerp, Spring, TAU } from '../kit/math';
import { thingObject } from '../lesson/things';
import { wearParts } from '../world/actor';
import type { Particles } from '../world/fx';
import { Abece } from './abece';
import { Bloom } from './bloom';
import { Comb } from './comb';
import { makeFlowers, type Flower } from './flowers';
import { Garden, MOUND_Z, mushroom } from './garden';
import { dropGeo, dropMat, Jar } from './jar';
import { letterMesh } from './letters';

export const BEE_AT = new THREE.Vector3(0, 300, -160);
/** How long the stems are (their feet are out of sight). */
const STEM = 1.7;
/** What fits in the big flower. */
const FIT = { wide: 1.28, tall: 1.42 };
/** How tall somebody is here. */
const BODY = 1.42;

interface Place {
  wide: boolean; across: number; tall: number; mound: number;
  robin: number; player: number; bloom: number; jar: number; jarSize: number; size: number;
  perch: THREE.Vector3;
}
interface Grain { root: THREE.Group; letter: ReturnType<typeof letterMesh>; state: 'off' | 'wait' | 'held' | 'land'; k: number; at: THREE.Vector3; petal: number; cell: number; l: string }
interface Trip { from: THREE.Vector3; by: THREE.Vector3; to: THREE.Vector3; t: number; len: number; end: () => void }
interface Later { t: number; fn: () => void; keep: boolean }
interface Drop { mesh: THREE.Mesh; t: number; from: THREE.Vector3; by: THREE.Vector3; to: THREE.Vector3; end: () => void }

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _s = new THREE.Sphere();
const curve = (out: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, k: number): THREE.Vector3 =>
  out.set(0, 0, 0).addScaledVector(a, (1 - k) * (1 - k)).addScaledVector(b, 2 * k * (1 - k)).addScaledVector(c, k * k);

const glow = softMaterial({ wrap: 1, rim: 1.2, selfGlow: 0.62 });

export class BeeScene {
  readonly group = new THREE.Group();
  /** The hour of the light. */
  get hour(): number { return this.table?.contest ? 19.0 : 10.6; }
  private garden = new Garden(); private comb = new Comb(); private jar = new Jar(); private bloom = new Bloom(); private abece = new Abece(1);
  private flowers: Flower[]; private freeFlowers: () => void; private spots: THREE.Vector3[] = [];
  private stool: THREE.Mesh; private motes: THREE.InstancedMesh; private seeds: number[][] = [];
  private robin: Critter; private player: Critter | null = null; private playerKey = ''; private eyes = new THREE.Vector3();
  private table: BeeTable | null = null; private place: Place | null = null; private shape = 0;
  private word = ''; private petals = 0; private hidden = false; private thing: { obj: THREE.Object3D; spin: number; dispose(): void } | null = null; private is = '';
  private hop = new Spring(0, 200, 8); private dance = 0;
  private bee = new THREE.Vector3(); private trip: Trip | null = null; private roam = 0; private loopT = -1; private idle = 0;
  private grains: Grain[] = []; private line: Grain[] = []; private held: Grain | null = null; private landed = 0;
  private after: { jar: number } | null = null; private full = 0; private drops: Drop[] = [];
  private todo: Later[] = []; private flown = 0; private time = 0;

  constructor(private particles: Particles, private say: { sound(what: BeeNoise, o?: { at?: number; step?: number; of?: number }): void; moment(what: BeeMoment): void }) {
    this.group.position.copy(BEE_AT);
    this.group.visible = false;
    const f = makeFlowers(STEM);
    this.flowers = f.all; this.freeFlowers = f.dispose;
    for (const q of f.all) { this.group.add(q.root); this.spots.push(new THREE.Vector3()); }
    this.stool = new THREE.Mesh(mushroom(0.44, 0.56, '#F0705F').build(), MAT.soft);
    this.stool.castShadow = this.stool.receiveShadow = true;
    const def = npcDef('robin')!, c = (this.robin = new Critter(def.avatar, { blob: true, seed: 5, bare: true })), outfit = { ...def.outfit };
    delete outfit.ride; wearParts(c, outfit);
    // a letter on its way: a ball of pollen
    const ball = new Geo();
    ball.ball(0.25, { c: { y: ['#FFB52E', '#FFE38C'] } }, 26);
    for (let i = 0; i < 26; i++) { const y = 1 - (i + 0.5) / 13, r = Math.sqrt(1 - y * y), a = i * 2.4; if (Math.sin(a) * r > 0.55) continue; ball.ball(0.032, { at: [Math.cos(a) * r * 0.25, y * 0.25, Math.sin(a) * r * 0.25], c: i % 2 ? '#FFF0B0' : '#FFC94F' }, 7); }
    const bg = ball.build(), hg = haze();
    for (let i = 0; i < 10; i++) {
      const root = new THREE.Group(), letter = letterMesh(0.42, '#5A2F14', 'own'), h = new THREE.Mesh(hg, hazeMat);
      letter.position.z = 0.262; h.position.z = -0.1; h.scale.setScalar(0.9); h.renderOrder = -1;
      root.add(new THREE.Mesh(bg, glow), h, letter); root.visible = false;
      this.group.add(root);
      this.grains.push({ root, letter, state: 'off', k: 0, at: new THREE.Vector3(), petal: 0, cell: 0, l: '' });
    }
    const dg = dropGeo();
    for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(dg, dropMat); m.visible = false; this.group.add(m); this.drops.push({ mesh: m, t: -1, from: new THREE.Vector3(), by: new THREE.Vector3(), to: new THREE.Vector3(), end: () => undefined }); }
    // pollen in the air (at dusk, fireflies)
    this.motes = new THREE.InstancedMesh(hg, hazeMat, 34); this.motes.frustumCulled = false; this.motes.renderOrder = 7;
    for (let i = 0; i < 34; i++) this.seeds.push([Math.random(), Math.random(), Math.random(), 0.4 + Math.random() * 0.6]);
    this.group.add(this.garden.root, this.comb.root, this.jar.root, this.bloom.root, this.abece.root, this.stool, c.root, this.motes);
    this.rest(0);
  }

  // ───────── who and where ─────────

  show(table: BeeTable): void {
    const was = this.table;
    this.table = table;
    const p = table.player, key = JSON.stringify([p.avatar, p.outfit]);
    if (key !== this.playerKey) {
      this.playerKey = key;
      if (this.player) { this.group.remove(this.player.root); this.player.dispose(); }
      const outfit = { ...p.outfit }; delete outfit.ride;
      const c = (this.player = new Critter(p.avatar, { blob: true, seed: 3, bare: true }));
      wearParts(c, outfit);
      this.group.add(c.root);
      if (this.place) this.stand();
    }
    if (!was || was.contest !== table.contest) { this.garden.dress(table.contest); this.bloom.dress(table.contest); }
  }

  enter(): void {
    this.group.visible = true;
    // she comes in from a side
    this.bee.set((this.place?.across ?? 5) * -0.75, (this.place?.tall ?? 9) * 0.8, 1.2); this.trip = null; this.idle = 0;
    this.player?.play('wave');
  }
  leave(): void { this.finish(); this.group.visible = false; }

  /** Everything where the shape of the screen asks: a column on a phone held upright, a stage on a wide screen. */
  private lay(aspect: number): void {
    this.shape = aspect;
    const wide = aspect > 1.12, tall = wide ? 5.7 : 9.5, across = wide ? Math.max(8.7, tall * aspect) : Math.max(5.05, tall * aspect);
    const w = Math.min(across, wide ? 11.2 : 7), mound = wide ? 1.86 : 3.42;
    const P: Place = (this.place = wide
      ? { wide, across, tall, mound, robin: -0.395 * w, player: -0.262 * w, bloom: 0.0, jar: 0.29 * w, jarSize: 1.28, size: 0.96, perch: new THREE.Vector3(0.4 * w, 3.55, 0.6) }
      : { wide, across, tall, mound, robin: -0.372 * w, player: -0.2 * w, bloom: 0.1 * w, jar: 0.375 * w, jarSize: 1.16, size: 1.08, perch: new THREE.Vector3(0.3 * w, 5.75, 0.9) });
    this.garden.place({ half: across / 2, tall, mound, branch: wide ? 5.42 : 9.16 });
    this.comb.put(wide ? { x: 0, y: 4.28, z: -0.1, across: Math.min(w - 2.4, 7), cell: 0.9, below: 0, above: 1 } : { x: 0, y: 7.16, z: 0, across: Math.min(across - 0.45, 6), cell: 0.96, below: 1, above: 2 });
    this.spread();
    this.stand();
    for (const [i, f] of this.flowers.entries()) this.plant(f, i, true);
  }
  private stand(): void {
    const P = this.place!, G = this.garden, put = (c: Critter | null, x: number, y: number, z: number, turn: number): void => { if (!c) return; c.root.position.set(x, y, z); c.root.rotation.y = turn; c.root.scale.setScalar((BODY / 1.2) * P.size); };
    this.stool.position.set(P.robin, G.ground(P.robin) - 0.02, MOUND_Z - 0.18); this.stool.scale.setScalar(P.size);
    put(this.robin, P.robin, G.ground(P.robin) - 0.02 + 0.44 * P.size, MOUND_Z - 0.18, 0.4);
    put(this.player, P.player, G.ground(P.player), MOUND_Z + 0.12, 0.36);
    this.bloom.root.position.set(P.bloom, G.ground(P.bloom) + 0.1, MOUND_Z - 0.15); this.bloom.scale = P.wide ? 0.95 : 1.14;
    this.jar.root.position.set(P.jar, G.ground(P.jar) - 0.01, MOUND_Z + 0.05); this.jar.base = P.jarSize;
    this.abece.root.scale.setScalar(P.wide ? 0.95 : 1.12);
  }
  /** Where the flowers of this word stand. */
  private spread(): void {
    const P = this.place;
    if (!P) return;
    const n = Math.max(1, this.petals);
    if (P.wide) {
      const pitch = Math.min(1.16, (P.across - 0.95) / Math.max(n, 8));
      this.flowers.forEach(f => { f.want = Math.min(1.1, pitch * 1.12); });
      for (let i = 0; i < n; i++) this.spots[i]!.set((i - (n - 1) / 2) * pitch, i % 2 ? 1.34 : 0.62, i % 2 ? 0.45 : 0.95);
    } else {
      const front = Math.ceil(n / 2), back = n - front, pitch = Math.min(1.42, (P.across - 0.12) / Math.max(front, 3.5));
      this.flowers.forEach(f => { f.want = Math.min(1.2, pitch * 0.97); });
      for (let i = 0; i < n; i++) {
        const low = i >= back, k = low ? i - back : i, m = low ? front : back;
        this.spots[i]!.set((k - (m - 1) / 2) * pitch, (low ? 0.9 : 2.24) + 0.07 * Math.sin(i * 2.3), low ? 0.75 : 0.2);
      }
    }
  }
  /** Moves a flower towards its place (or puts it there). */
  private plant(f: Flower, i: number, now: boolean, dt = 0): void {
    const s = this.spots[i]!, r = f.root.position;
    f.home = now ? s.y - STEM : damp(f.home, s.y - STEM, 11, dt);
    r.x = now ? s.x : damp(r.x, s.x, 11, dt); r.z = now ? s.z : damp(r.z, s.z, 11, dt);
    if (now) r.y = f.home;
  }

  // ───────── what happens ─────────

  private later(t: number, fn: () => void, keep = false): void { this.todo.push({ t, fn, keep }); }
  /** What is still to happen of a show that is cut short: only what matters. */
  private finish(): void {
    const q = this.todo; this.todo = [];
    for (const m of q) if (m.keep) m.fn();
    for (const d of this.drops) if (d.t >= 0) { d.t = -1; d.mesh.visible = false; }
    this.after = null;
    for (const g of this.grains) { g.state = 'off'; g.root.visible = false; }
    this.line = []; this.held = null; this.trip = null; this.dance = 0;
    this.jar.level(this.full, false);
  }

  /** Nobody spells: the comb says her name, and the flowers have no letters. */
  private rest(jar: number | undefined): void {
    if (jar !== undefined) { this.full = jar; this.jar.level(jar); this.jar.cover(false); }
    this.word = ''; this.petals = 8; this.landed = 0; this.hidden = false; this.spread();
    this.comb.start('abc', false); [...'abc'].forEach((l, i) => this.comb.drop(i, l)); this.comb.turn(9);
    this.flowers.forEach((f, i) => f.show(i < 8 ? '' : null, i * 0.03));
    this.put(null); this.bloom.shut(false, 0.4);
  }

  cue(c: BeeCue): void {
    this.idle = 0;
    switch (c.op) {
      case 'rest': this.finish(); this.rest(c.jar); break;
      case 'word': this.finish(); this.start(c); break;
      case 'right': this.right(c.petal, c.cell); break;
      case 'wrong': { const f = this.flowers[c.petal]; if (f) { f.deny(); this.say.sound('no', { at: this.pan(f.root.position.x) }); this.puff(f, '#E9D9F5', 5); this.robin.play('no'); } break; }
      case 'hint': this.flowers.forEach((f, i) => f.hint(i === c.petal)); if (c.petal !== null) this.say.sound('hint', { at: this.pan(this.flowers[c.petal]?.root.position.x ?? 0) }); break;
      case 'done': this.after = { jar: c.jar }; if (!this.line.length && !this.held) this.spelled(); break;
      case 'full': this.fill(); break;
      case 'say': this.hop.v += 2.6; this.robin.play('talk'); break;
      case 'cheer': this.player?.play('cheer'); this.robin.play('cheer'); break;
    }
  }

  private start(c: Extract<BeeCue, { op: 'word' }>): void {
    this.word = c.word; this.landed = 0; this.petals = Math.min(this.flowers.length, c.petals.length); this.hidden = c.hidden;
    this.spread();
    this.comb.start(c.word, c.ghost); this.comb.turn(0);
    this.flowers.forEach((f, i) => f.show(i < this.petals ? c.petals[i]! : null, 0.22 + i * 0.045));
    // the big flower shuts, what is in it changes, and it opens (or not)
    this.bloom.shut(true, 0.24, c.hidden);
    this.later(0.27, () => { this.put(c.is); if (!c.hidden) { this.bloom.shut(false, 0.5); this.say.sound('up', { at: this.pan(this.place?.bloom ?? 0) }); this.hop.v += 2.2; } else this.say.sound('curtain'); }, true);
    this.later(0.95, () => { this.robin.play('talk'); this.say.moment('open'); }, false);
  }

  /** The picture of a word (a name of `LESSON_THINGS`). */
  private put(is: string | null): void {
    if (this.thing && this.is === is) return;
    if (this.thing) { this.bloom.holder.remove(this.thing.obj); this.thing.dispose(); this.thing = null; }
    this.is = is ?? '';
    if (!is) return;
    const t = thingObject(is, { shadows: true });
    if (!t) return;
    const box = new THREE.Box3().setFromObject(t.obj), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
    const k = Math.min(FIT.wide / Math.max(size.x, 1e-3), FIT.tall / Math.max(size.y, 1e-3), (FIT.wide * 1.15) / Math.max(size.z, 1e-3));
    const body = new THREE.Group(); // (it turns round its own middle)
    t.obj.position.set(-mid.x, -box.min.y, -mid.z); body.add(t.obj); body.scale.setScalar(k);
    this.thing = { obj: body, spin: -(t.model.thumb?.yaw ?? 0.35), dispose: t.dispose };
    this.bloom.holder.add(body);
  }

  private right(petal: number, cell: number): void {
    const f = this.flowers[petal], g = this.grains.find(q => q.state === 'off');
    if (!f || !g) { this.comb.drop(cell, this.word[cell] ?? ''); this.arrive(cell); return; }
    this.flowers.forEach(q => q.hint(false));
    f.give();
    this.say.sound('pluck', { at: this.pan(f.root.position.x) });
    g.state = 'wait'; g.k = 0; g.petal = petal; g.cell = cell; g.l = this.word[cell] ?? f.letter; g.letter.write(g.l);
    f.head.getWorldPosition(_v).sub(BEE_AT); g.at.set(_v.x, _v.y + 0.18, _v.z + 0.62);
    this.line.push(g);
    this.puff(f, '#FFD75E', 7);
  }
  private arrive(cell: number): void {
    this.landed = Math.max(this.landed, cell + 1);
    this.comb.turn(this.landed);
    this.comb.spot(cell, _v);
    this.say.sound('place', { at: this.pan(_v.x), step: cell, of: this.word.length });
    this.dust(_v, '#FFE27A', 6, 1.1);
    if (this.after && !this.line.length && !this.held && this.landed >= this.word.length) this.spelled();
  }

  /** The last letter is in its cell. */
  private spelled(): void {
    const jar = this.after?.jar ?? this.full, n = Math.max(1, this.word.length), was = this.full;
    this.after = null;
    this.comb.ripple(); this.comb.turn(99);
    this.say.sound('word', { of: n }); this.say.moment('spelled');
    if (this.hidden) { this.hidden = false; this.bloom.shut(false, 0.55); }
    this.dance = 1; this.hop.v += 5; this.player?.play('cheer'); this.robin.play('nod');
    this.loopT = 0;
    // a drop of honey from every cell, one after the other
    const t0 = 0.75, gap = Math.min(0.13, 0.75 / n);
    for (let i = 0; i < n; i++) this.later(t0 + i * gap, () => {
      this.comb.give(i);
      const d = this.drops[i % this.drops.length]!;
      this.comb.spot(i, d.from); d.from.z += 0.32; this.jar.mouth(d.to);
      d.by.set(lerp(d.from.x, d.to.x, 0.72), Math.max(d.from.y, d.to.y) + 0.35, lerp(d.from.z, d.to.z, 0.5) + 0.9); d.t = 0; d.mesh.visible = true;
      d.end = () => { this.jar.plop(); this.jar.level(lerp(was, jar, (i + 1) / n), false); if (i === n - 1) { this.say.sound('drip', { at: this.pan(d.to.x), step: Math.round(jar * 4) }); this.jar.hop(); this.dust(d.to, '#FFD75E', 9, 1); } };
    });
    this.later(t0 + (n - 1) * gap + 0.62, () => { this.full = jar; this.jar.level(jar, false); this.say.moment('poured'); }, true);
  }

  private fill(): void {
    this.full = 1; this.jar.level(1, false); this.jar.cover(true, !!this.table?.contest);
    this.later(0.36, () => { this.say.sound('lid'); this.jar.plop(); this.jar.mouth(_v); this.dust(_v, '#FFE27A', 22, 2.1); }, false);
    this.later(0.42, () => { this.player?.play('cheer'); this.robin.play('cheer'); this.loopT = 0; this.say.sound('loop'); this.love(); }, false);
    this.later(1.55, () => this.say.moment('full'), true);
  }

  // ───────── bits that fly ─────────

  private pan(x: number): number { return clamp((x / ((this.place?.across ?? 6) / 2)) * 0.8, -1, 1); }
  private dust(p: THREE.Vector3, colour: string, n: number, wide: number): void {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + Math.random(), v = (0.7 + Math.random() * 0.9) * wide;
      this.particles.one('star', i % 3 ? colour : '#FFFFFF', { x: BEE_AT.x + p.x + Math.cos(a) * 0.2, y: BEE_AT.y + p.y + Math.sin(a) * 0.2, z: BEE_AT.z + p.z + 0.4, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 0.5, vz: 0.6 * Math.random(), wy: 4, wz: 4, grav: -1.8, drag: 2.2, max: 0.5 + Math.random() * 0.35, size: 0.1 + Math.random() * 0.09, grow: 0.06 });
    }
  }
  private puff(f: Flower, colour: string, n: number): void { f.head.getWorldPosition(_w).sub(BEE_AT); this.dust(_w, colour, n, 1.1); }
  private love(): void { const p = this.player?.root.position; if (p) this.particles.hearts(BEE_AT.x + p.x, BEE_AT.y + p.y + BODY + 0.1, BEE_AT.z + p.z + 0.3, 5, 0.5); }
  cheer(kind: CelebrateKind): void { const P = this.place; if (P) this.particles.burst(kind, BEE_AT.x + P.bloom, BEE_AT.y + P.mound + 0.6, BEE_AT.z + 0.6, BEE_AT.y); }

  // ───────── the bee ─────────

  private go(to: THREE.Vector3, len: number, up: number, end: () => void): void {
    const from = this.bee.clone(), d = from.distanceTo(to);
    this.trip = { from, to: to.clone(), by: new THREE.Vector3((from.x + to.x) / 2, Math.max(from.y, to.y) * 0.35 + ((from.y + to.y) / 2) * 0.65 + up, (from.z + to.z) / 2 + 0.7), t: 0, len: len * (0.7 + 0.3 * clamp01(d / 5)), end };
  }
  private fly(dt: number, t: number): void {
    const P = this.place!, was = _w.copy(this.bee);
    if (!this.trip && this.line.length) {
      const g = this.line[0]!;
      _v.set(g.at.x, g.at.y + 0.42, g.at.z + 0.05);
      if (t - this.flown > 0.8) { this.flown = t; this.say.sound('fly', { at: this.pan(this.bee.x) }); }
      this.go(_v, 0.34, 0.2, () => {
        this.line.shift(); this.held = g; g.state = 'held'; this.abece.boing();
        this.comb.spot(g.cell, _v); _v.y += 0.42; _v.z += 0.5;
        this.go(_v, 0.5, 0.5, () => { g.state = 'land'; g.k = 1; this.held = null; this.abece.boing(0.6); this.comb.drop(g.cell, g.l); this.arrive(g.cell); });
      });
    }
    if (this.trip) {
      const q = this.trip, busy = this.line.length + (this.held ? 1 : 0);
      q.t += dt * (1 + 0.55 * Math.max(0, busy - 1));
      const k = clamp01(q.t / q.len);
      curve(this.bee, q.from, q.by, q.to, easeInOut(k));
      if (k >= 1) { this.trip = null; q.end(); }
      this.idle = 0;
    } else {
      this.idle += dt; this.roam += dt;
      // near the cell that waits; when nothing happens for a while, round the garden
      const far = this.idle > 5 ? Math.min(1, (this.idle - 5) / 2) : 0, r = this.roam;
      _v.copy(P.perch);
      if (!P.wide && this.word && this.landed < this.word.length) { this.comb.spot(this.landed, _v); _v.x = clamp(_v.x > P.bloom - 0.1 ? _v.x + 0.75 : _v.x - 0.35, -1.7, 1.75); _v.y = 5.62; _v.z = 0.9; }
      // the word is whole: she dances over the jar, where she hides none of its letters
      const whole = !P.wide && !!this.word && this.landed >= this.word.length;
      if (whole) _v.set(P.jar - 0.12, P.mound + 1.86, 1);
      _v.x = lerp(_v.x, Math.sin(r * 0.55) * P.across * 0.36, far * 0.75) + Math.sin(r * 1.3) * 0.16; _v.y += Math.sin(r * 2.1) * 0.1 + far * Math.sin(r * 0.9) * 0.35;
      if (this.loopT >= 0) {
        this.loopT += dt / 1.05;
        if (this.loopT >= 1) this.loopT = -1;
        else { const a = this.loopT * TAU, R = whole ? 0.32 : 0.55; _v.x += Math.sin(a) * R; _v.y += (1 - Math.cos(a)) * R; }
      }
      const k = this.loopT >= 0 ? 9 : 2.6, edge = P.across / 2 - 0.7;
      _v.x = clamp(_v.x, -edge, edge);
      this.bee.set(damp(this.bee.x, _v.x, k, dt), damp(this.bee.y, _v.y, k, dt), damp(this.bee.z, _v.z, k, dt));
    }
    const vx = (this.bee.x - was.x) / Math.max(dt, 1e-3), vy = (this.bee.y - was.y) / Math.max(dt, 1e-3);
    this.abece.root.position.set(this.bee.x, this.bee.y + Math.sin(t * 5.2) * 0.03, this.bee.z);
    this.abece.lean(clamp(-vy * 0.03, -0.3, 0.3), clamp(vx * 0.12, -0.7, 0.7), clamp(-vx * 0.075, -0.55, 0.55) + (this.loopT >= 0 ? -Math.sin(this.loopT * TAU) * 0.5 : 0), dt);
    this.abece.joy = damp(this.abece.joy, this.held || this.trip || this.dance > 0 || this.loopT >= 0 ? 1 : 0.35, 6, dt);
    this.abece.update(dt, t);
  }

  // ───────── each frame ─────────

  view(aspect: number): { x: number; y: number; z: number; yaw: number; pitch: number; across: number; tall: number } {
    if (!this.place || Math.abs(aspect - this.shape) > 0.015) this.lay(aspect);
    const P = this.place!;
    return { x: BEE_AT.x, y: BEE_AT.y + P.tall / 2 - 0.02, z: BEE_AT.z, yaw: 0, pitch: 0.035, across: P.wide ? 8.7 : 5.05, tall: P.tall };
  }

  hit(ray: THREE.Ray): BeeTap | null {
    const near = (p: THREE.Vector3, r: number): boolean => ray.intersectsSphere(_s.set(_w.copy(p).add(BEE_AT), r));
    let best: BeeTap | null = null, least = Infinity;
    this.flowers.forEach((f, i) => {
      if (i >= this.petals || !f.ready || !f.letter) return;
      f.head.getWorldPosition(_v);
      const d = ray.distanceSqToPoint(_v);
      if (d < 0.62 * 0.62 && d < least) { least = d; best = { what: 'petal', petal: i }; }
    });
    if (best) return best;
    if (near(this.bee, 0.5)) return { what: 'abece' };
    const P = this.place;
    if (!P) return null;
    if (near(_v.set(P.bloom, this.bloom.root.position.y + 0.95, MOUND_Z), 1.05)) return { what: 'thing' };
    if (near(_v.set(P.robin, this.robin.root.position.y + 0.65, MOUND_Z), 0.8)) return { what: 'host' };
    return null;
  }
  /** What is not a flower answers a finger by itself. */
  nudge(hit: BeeTap): void {
    if (hit.what === 'abece') { this.abece.boing(1.3); if (this.loopT < 0 && !this.trip) { this.loopT = 0; this.say.sound('loop', { at: this.pan(this.bee.x) }); } }
    else if (hit.what === 'thing') this.hop.v += 2.4;
    else if (hit.what === 'host') this.robin.play('wave');
  }

  update(dt: number, t: number): void {
    if (!this.group.visible || !this.place) return;
    const P = this.place;
    this.time = t;
    for (let i = 0; i < this.todo.length; i++) { const m = this.todo[i]!; m.t -= dt; if (m.t <= 0) { this.todo.splice(i--, 1); m.fn(); } }
    this.fly(dt, t);
    for (const [i, f] of this.flowers.entries()) { this.plant(f, i, false, dt); f.update(dt, t); f.root.visible = i < this.petals || f.head.scale.x > 0.03; }
    for (const g of this.grains) {
      if (g.state === 'off') continue;
      g.root.visible = true;
      if (g.state === 'land') { g.k -= dt * 7; if (g.k <= 0) { g.state = 'off'; g.root.visible = false; continue; } }
      else g.k = Math.min(1, g.k + dt * 5.5);
      if (g.state === 'wait') g.root.position.set(g.at.x, g.at.y + 0.05 * Math.sin(t * 7 + g.petal), g.at.z);
      else if (g.state === 'held') { this.abece.hands.getWorldPosition(_v).sub(BEE_AT); g.root.position.set(_v.x, _v.y - 0.14, _v.z + 0.06); }
      else { this.comb.spot(g.cell, _v); g.root.position.lerp(_v, 0.35); }
      g.root.scale.setScalar(Math.max(0.01, g.state === 'land' ? g.k : easeOutBack(g.k)));
    }
    for (const d of this.drops) {
      if (d.t < 0) continue;
      d.t += dt / 0.55;
      if (d.t >= 1) { d.t = -1; d.mesh.visible = false; d.end(); continue; }
      const k = d.t * d.t * 0.5 + d.t * 0.5;
      curve(d.mesh.position, d.from, d.by, d.to, k); curve(_v, d.from, d.by, d.to, Math.min(1, k + 0.03)).sub(d.mesh.position);
      d.mesh.rotation.z = Math.atan2(_v.x, -_v.y); d.mesh.scale.setScalar(1.5 * Math.min(1, d.t * 6));
    }
    this.garden.update(dt, t); this.comb.update(dt, t); this.jar.update(dt, t); this.bloom.update(dt, t);
    // the picture sways so that it can be seen from its sides; when its word is written it dances, always facing the player
    if (this.thing) {
      this.dance = Math.max(0, this.dance - dt / 1.5);
      const h = this.hop.step(0, dt), d = this.dance, o = this.thing.obj, beat = Math.sin((1 - d) * TAU * 1.5) * d;
      o.rotation.set(0, this.thing.spin + Math.sin(t * 0.9) * 0.3 * (1 - d) + beat * 0.62, beat * -0.16);
      o.position.y = Math.max(0, h) * 0.5 + (d > 0 ? Math.abs(Math.sin((1 - d) * TAU * 1.5)) * 0.42 * d : 0);
      this.bloom.holder.scale.set(1 - h * 0.18, 1 + h * 0.22, 1 - h * 0.18);
    }
    // everybody looks at the bee, and Miss Robin at the player's flowers too
    this.eyes.copy(this.bee).add(BEE_AT);
    const calm = !this.trip && !this.held;
    for (const [c, k] of [[this.player, 1], [this.robin, 0]] as const) {
      if (!c) continue;
      c.happy = damp(c.happy, this.dance > 0 || !calm ? 1 : 0.4, 3, dt);
      c.lookAt(this.eyes); c.update(dt, t + k);
    }
    const m = new THREE.Matrix4(), night = !!this.table?.contest;
    this.seeds.forEach(([a, b, c, s], i) => {
      const y = ((b! + t * 0.012 * (0.5 + s!)) % 1) * P.tall, x = (a! - 0.5) * (P.across + 1) + Math.sin(t * 0.4 * s! + i) * 0.4, on = night ? Math.max(0, Math.sin(t * (0.8 + s!) + i * 2)) : 0.55 + 0.45 * Math.sin(t * 1.1 + i), k = (night ? 0.3 : 0.17) * s! * on;
      m.makeScale(k, k, k).setPosition(x, y, c! * 3.4 - 1.6); this.motes.setMatrixAt(i, m);
    });
    this.motes.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.player?.dispose(); this.robin.dispose(); this.thing?.dispose(); this.freeFlowers();
    for (const q of [this.garden, this.comb, this.jar, this.bloom, this.abece]) q.dispose();
    this.stool.geometry.dispose(); this.motes.dispose();
    this.group.parent?.remove(this.group);
  }
}

/** A round light with nothing in the middle but light. */
function haze(): THREE.BufferGeometry {
  const pos: number[] = [0, 0, 0], c: number[] = [0.8, 0.72, 0.42], idx: number[] = [], n = 22;
  for (const [r, k] of [[0.14, 0.42], [0.3, 0.13], [0.5, 0]] as const) for (let i = 0; i < n; i++) { const a = (i / n) * TAU; pos.push(Math.cos(a) * r, Math.sin(a) * r, 0); c.push(k, 0.88 * k, 0.5 * k); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(0, 1 + i, 1 + j); for (let q = 0; q < 2; q++) { const a = 1 + q * n + i, b = 1 + q * n + j; idx.push(a, a + n, b, b, a + n, b + n); } }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx);
  return g;
}
const hazeMat = flatMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide });
