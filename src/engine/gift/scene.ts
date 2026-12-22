/**
 * Regalos: the wrapping table (world mode 'gift'). A thing floats over its open box; it is packed, the paper folds
 * itself up, the ribbon runs round it and the bow pops; Mimi carries it away. On the other side of the same table
 * a present is opened in three touches: the bow, the paper, the lid.
 *
 * Each show is an `Act`: steps that move things between two moments. A new cue always ends the one running (its
 * last positions, its moments), so cues can come at any time and in any order.
 */
import * as THREE from 'three';
import type { CelebrateKind, GiftCue, GiftLook, GiftMoment, GiftSound, GiftTable } from '../api';
import { npcDef } from '../../data';
import { giftPaper, giftRibbon } from '../../data/gifts';
import { Critter } from '../critter/rig';
import { Geo, type V3 } from '../kit/geo';
import { flatMaterial, MAT } from '../kit/material';
import { clamp01, damp, dampAngle, easeInOut, easeOut, easeOutBack, lerp, smoothstep, Spring, TAU } from '../kit/math';
import { wearParts } from '../world/actor';
import type { Particles } from '../world/fx';
import { BOX, Parcel } from './parcel';
import { buildBox, buildSet, buildTag, LID_Y, STOOL, type GiftSet } from './set';
import { Sheet } from './sheet';
import { makeThing, type Thing } from './thing';

export const GIFT_AT = new THREE.Vector3(0, 300, 160);
/** Where the thing floats, over the open box. */
const UP = BOX[1] + 0.3;
/** The lid while the box is open: it leans on its back. */
const ASIDE: { p: V3; lean: number } = { p: [0, 0.27, -BOX[2] / 2 - 0.09], lean: -1.86 };

/** Mimi's size here, and where her root goes over the bow she holds (she hovers over it). */
const MIMI = { scale: 0.52, over: -0.5 };

/** What stands on the table between two shows. */
type State = 'choose' | 'wrapped' | 'gone' | 'untied' | 'bare' | 'open';
interface Step { t0: number; t1: number; f: (k: number) => void }
interface Mark { t: number; fn: () => void; keep?: boolean }
interface Act { name: string; len: number; steps: Step[]; marks: Mark[]; end: State }

const _v = new THREE.Vector3(), _s = new THREE.Sphere();
const back = (k: number): number => (k <= 0 ? 0 : k >= 1 ? 1 : easeOutBack(k));

export class GiftScene {
  readonly group = new THREE.Group();
  private set: GiftSet; private box: THREE.Mesh; private lid: THREE.Mesh; private tissue: THREE.Mesh; private sheet: Sheet; private parcel: Parcel; private tag: THREE.Mesh; private card = -1;
  /** Everything of the present turns and hops together. */
  private pack = new THREE.Group();
  private holder = new THREE.Group(); private thing: Thing | null = null; private thingKey = '';
  private rays: THREE.Mesh; private pearls: THREE.Mesh; private pearlK = 0;
  private player: Critter | null = null; private playerKey = ''; private mimi: Critter | null = null;
  private table: GiftTable | null = null; private look: GiftLook = { paper: 'corazones', ribbon: 'rosa', bow: 'mono' };
  private state: State = 'choose'; private act: Act | null = null; private actT = 0; private done = new Set<Mark>();
  // how things stand (the shows write these; `place` puts them there)
  private thingY = UP; private thingK = 1; private lidK = 0; private lidFly = 0; private boxK = 1; private ribbonK = 0; private bowK = 0; private bowLean = 0; private bowTurn = 0; private tagK = 0; private raysK = 0; private raysTo = 0;
  private yaw = 0; private yawV = 0; private spin = 0; private squash = new Spring(0, 240, 13); private sway = new Spring(0, 90, 6); private hopT = -1; private hopNext = 1.8; private packY = 0; private carried = false;
  private time = 0; private zoom = 0;

  constructor(private particles: Particles, private say: { sound(what: GiftSound): void; moment(what: GiftMoment): void }) {
    this.group.position.copy(GIFT_AT);
    this.group.visible = false;
    this.set = buildSet();
    const { box, lid, tissue } = buildBox();
    this.box = box; this.lid = lid; this.tissue = tissue;
    this.sheet = new Sheet(this.look.paper);
    this.parcel = new Parcel(this.look);
    this.parcel.own();
    this.tag = buildTag(0);
    // light that comes out of the box: a fan of soft beams
    const beams = new THREE.BufferGeometry(), pos: number[] = [], colr: number[] = [], idx: number[] = [], warm = new THREE.Color('#FFE9A8').convertSRGBToLinear();
    // (only behind what comes out: light must not cover it)
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI * (0.06 + 0.88 * (i / 8)), b = pos.length / 3, lean = 0.34 + (i % 3) * 0.22, wide = 0.05 + (i % 2) * 0.03, tall = 0.6 + (i % 4) * 0.1, cx = Math.cos(a), cz = Math.sin(a);
      pos.push(cx * 0.04 - cz * 0.018, 0, cz * 0.04 + cx * 0.018, cx * 0.04 + cz * 0.018, 0, cz * 0.04 - cx * 0.018, cx * (0.04 + tall * lean) - cz * wide * 1.8, tall, cz * (0.04 + tall * lean) + cx * wide * 1.8, cx * (0.04 + tall * lean) + cz * wide * 1.8, tall, cz * (0.04 + tall * lean) - cx * wide * 1.8);
      for (let k = 0; k < 4; k++) { const s = k < 2 ? 0.15 : 0; colr.push(warm.r * s, warm.g * s, warm.b * s); }
      idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
    beams.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); beams.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3)); beams.setIndex(idx);
    this.rays = new THREE.Mesh(beams, flatMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.rays.position.y = BOX[1] - 0.06; this.rays.visible = false;
    // a heap of pearls, for the present somebody already had
    const heap = new Geo(), tones: [string, string][] = [['#D9C8F2', '#FFFFFF'], ['#F6C6DA', '#FFF6FA'], ['#BFE3F5', '#FBFFFF']];
    ([[0, 0, 0, 0.075], [-0.1, -0.03, 0.03, 0.062], [0.1, -0.03, 0.02, 0.064], [-0.03, -0.035, 0.1, 0.06], [0.05, -0.03, -0.1, 0.06], [-0.07, 0.07, 0.01, 0.055], [0.06, 0.075, 0.02, 0.056], [0, 0.14, 0.01, 0.05], [-0.16, -0.05, -0.04, 0.045], [0.16, -0.05, -0.03, 0.047], [0.07, -0.045, 0.12, 0.046], [-0.12, -0.05, 0.1, 0.042]] as const)
      .forEach(([x, y, z, r], i) => { heap.ball(r, { at: [x, y, z], c: { y: tones[i % 3]! } }, 14); heap.ball(r * 0.24, { at: [x - r * 0.32, y + r * 0.58, z + r * 0.62], c: '#FFFFFF' }, 6); });
    this.pearls = new THREE.Mesh(heap.build(), MAT.plush);
    this.pearls.castShadow = true; this.pearls.visible = false;
    this.pack.add(this.parcel.root, this.tag);
    this.group.add(this.set.group, this.box, this.lid, this.sheet.root, this.pack, this.holder, this.rays, this.pearls);
    this.pose('choose');
  }

  // ───────── who and what ─────────

  show(table: GiftTable): void {
    const was = this.table;
    this.table = table;
    const p = table.player, key = JSON.stringify([p.avatar, p.outfit]);
    if (key !== this.playerKey) {
      this.playerKey = key;
      this.player?.dispose();
      if (this.player) this.group.remove(this.player.root);
      const outfit = { ...p.outfit }; delete outfit.ride; // (it gets down from its ride to wrap a present)
      const c = (this.player = new Critter(p.avatar, { blob: true, seed: 3, bare: true }));
      wearParts(c, outfit);
      c.root.position.set(...STOOL); c.root.rotation.y = 0.42;
      this.group.add(c.root);
    }
    // the same table: what is new on it is shown by a cue. Only on the side where presents are opened another one can come
    if (was && was.side === table.side && this.group.visible) {
      const what = (q: GiftTable): string => JSON.stringify([q.item, q.look, q.card]);
      if (table.side === 'open' && what(was) !== what(table)) { this.stop(); this.put(table.item, table.doll); this.dress(table.look, table.card); this.land(); }
      // somebody else was chosen for what lies in the open box: the clothes are shown on them
      if (table.side === 'wrap' && this.state === 'choose' && !this.act && was.doll !== table.doll) this.put(table.item, table.doll);
      return;
    }
    this.put(table.item, table.doll);
    this.dress(table.look, table.card);
    this.stop();
    this.pose(table.side === 'open' ? 'wrapped' : 'choose');
  }

  /** The thing that goes in the box (null = none yet). */
  private put(item: string | null, doll: GiftTable['doll']): void {
    const key = item ? item + '|' + doll : '';
    this.heap = false;
    if (key === this.thingKey) return;
    this.thingKey = key;
    if (this.thing) { this.holder.remove(this.thing.root); this.thing.dispose(); this.thing = null; }
    if (!item) return;
    this.thing = makeThing(item, doll);
    if (this.thing) this.holder.add(this.thing.root);
    this.spin = this.face();
  }
  /** The side it shows first. */
  private face(): number { return this.thing?.sways ? 0 : this.thing?.behind ? Math.PI - 0.6 : -0.35; }

  private dress(look: GiftLook, card: number): void {
    this.look = look;
    this.sheet.paper(look.paper);
    this.parcel.dress(look);
    if (card !== this.card) {
      this.card = card;
      const t = buildTag(card);
      this.tag.geometry.dispose(); this.tag.geometry = t.geometry;
    }
  }

  enter(): void {
    this.group.visible = true; this.yaw = 0; this.yawV = 0; this.hopNext = 1.6; this.zoom = this.table?.side === 'open' ? 1 : 0;
    if (this.table) this.pose(this.table.side === 'open' ? 'wrapped' : 'choose');
    this.player?.play('wave');
  }
  leave(): void {
    this.act = null; this.group.visible = false;
    if (this.mimi) this.mimi.root.visible = false;
  }

  // ───────── how things stand ─────────

  private pose(s: State): void {
    this.state = s;
    const wrapped = s === 'wrapped' || s === 'untied', open = s === 'choose' || s === 'open';
    this.parcel.root.visible = wrapped; this.box.visible = this.lid.visible = open || s === 'bare';
    this.sheet.root.visible = s === 'bare' || s === 'open'; this.sheet.root.scale.setScalar(1);
    for (let k = 0; k < 4; k++) this.sheet.fold(k, 0, 0, 0);
    this.ribbonK = this.bowK = this.tagK = s === 'wrapped' ? 1 : 0; this.bowLean = this.bowTurn = 0;
    this.lidK = s === 'bare' ? 1 : 0; this.lidFly = 0; this.boxK = 1;
    this.thingY = UP; this.thingK = open ? 1 : 0;
    this.raysTo = s === 'open' ? 1 : 0; if (!open) this.raysK = 0;
    this.pearlK = 0; this.packY = 0; this.carried = false; this.pack.position.set(0, 0, 0); this.pack.scale.setScalar(1); this.pack.visible = s !== 'gone';
    this.place();
  }

  /** Puts everything where its number says. */
  private place(): void {
    this.holder.visible = this.thingK > 0.01 && !!this.thing;
    this.holder.position.y = this.thingY; this.holder.scale.setScalar(Math.max(0.01, this.thingK));
    this.pearls.visible = this.pearlK > 0.01; this.pearls.scale.setScalar(Math.max(0.01, this.pearlK));
    const k = this.lidK, arc = Math.sin(Math.PI * clamp01(k)) * 0.34, f = this.lidFly;
    this.lid.position.set(0, lerp(ASIDE.p[1], LID_Y, easeInOut(k)) + arc + f * 0.62, lerp(ASIDE.p[2], 0, k) - f * 0.1);
    this.lid.rotation.set(lerp(ASIDE.lean, 0, easeInOut(k)) - f * 0.6, f * 1.2, f * 0.5);
    // the tissue paper goes in under the lid
    const crush = 1 - 0.94 * smoothstep(0.55, 0.95, k) * (1 - smoothstep(0, 0.1, f)); this.tissue.scale.set(1 - (1 - crush) * 0.05, crush, 1 - (1 - crush) * 0.05);
    this.box.scale.set(1, this.boxK, 1);
    this.parcel.ribbon(this.ribbonK); this.parcel.bow(this.bowK, this.bowLean, this.bowTurn);
    this.tag.visible = this.tagK > 0.01; this.tag.scale.setScalar(Math.max(0.01, this.tagK));
    this.tag.position.set(0.172, 0.2, BOX[2] / 2 + 0.016); this.tag.rotation.set(-0.03, 0, -0.1);
  }

  // ───────── shows ─────────

  private run(act: Act): void { this.stop(); this.act = act; this.actT = 0; this.done.clear(); this.step(0); }
  /** Ends the show that is running: everything where it leaves it, and the moments somebody waits for. */
  private stop(): void {
    const a = this.act;
    if (!a) return;
    this.act = null;
    for (const s of a.steps) s.f(1);
    this.pose(a.end);
    for (const m of a.marks) if (m.keep && !this.done.has(m)) m.fn();
  }
  private step(dt: number): void {
    const a = this.act;
    if (!a) return;
    this.actT += dt;
    const t = this.actT;
    for (const s of a.steps) if (t >= s.t0 && t - dt <= s.t1 + 0.02) s.f(clamp01((t - s.t0) / Math.max(1e-4, s.t1 - s.t0)));
    for (const m of a.marks) if (t >= m.t && !this.done.has(m)) { this.done.add(m); m.fn(); if (this.act !== a) return; }
    if (t >= a.len) { for (const s of a.steps) s.f(1); this.act = null; this.pose(a.end); } else this.place();
  }
  private snd = (t: number, what: GiftSound): Mark => ({ t, fn: () => this.say.sound(what) });
  private mom = (t: number, what: GiftMoment): Mark => ({ t, fn: () => this.say.moment(what), keep: true });
  private at(x: number, y: number, z: number): [number, number, number] { return [GIFT_AT.x + x, GIFT_AT.y + y, GIFT_AT.z + z]; }
  /** Bits of paper that fly up and flutter down on the table. */
  private paper(colors: readonly string[], n: number, y: number, up: number, out: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = out * (0.35 + Math.random() * 0.65), [x, yy, z] = this.at(Math.cos(a) * 0.14, y, Math.sin(a) * 0.12), r = (): number => (Math.random() - 0.5) * 16;
      this.particles.one(i % 8 === 0 ? 'heart' : i % 5 === 0 ? 'star' : 'rect', colors[i % colors.length]!, { x, y: yy, z, vx: Math.cos(a) * v, vy: up * (0.6 + Math.random() * 0.4), vz: Math.sin(a) * v * 0.8, wx: r(), wy: r(), wz: r(), grav: -3, drag: 1.3, flutter: 0.8, max: 2 + Math.random() * 1.6, size: i % 8 === 0 || i % 5 === 0 ? 0.2 + Math.random() * 0.1 : 0.34 + Math.random() * 0.2, floor: GIFT_AT.y + 0.006 });
    }
  }
  /** A pinch of it in the colours of the present. */
  private bits(n: number, y: number): void { this.paper([...giftPaper(this.look.paper).colors, giftRibbon(this.look.ribbon).color], n, y, 1.7, 0.9); }
  private confetti(n: number): void { this.paper(['#FF9CC0', '#FFE27A', '#A8DDF5', '#B6ECC4', '#C9B4F4', '#FFAA5C'], n, BOX[1], 2.9, 1.3); }
  private love(): void { const [x, y, z] = this.at(STOOL[0], STOOL[1] + 1.05, STOOL[2] + 0.2); this.particles.hearts(x, y, z, 5, 0.3); }
  /** Little stars, the size of what is on the table (at a place of the table, or of the present on its way). */
  private sparkle(y: number, n: number, colour?: string, x = 0, z = 0.08, wide = 1): void {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + Math.random(), v = (0.5 + Math.random() * 0.7) * wide, [px, py, pz] = this.at(x + Math.cos(a) * 0.16 * wide, y, z + Math.sin(a) * 0.12 * wide);
      this.particles.one('star', colour ?? (i % 3 ? '#FFE27A' : '#FFFFFF'), { x: px, y: py, z: pz, vx: Math.cos(a) * v, vy: 0.4 + Math.random() * 1.1, vz: Math.sin(a) * v * 0.8, wy: 5, wz: 3, grav: -1.6, drag: 2, max: 0.5 + Math.random() * 0.5, size: 0.2 + Math.random() * 0.24, grow: 0.08 });
    }
  }

  cue(c: GiftCue): void {
    if (c.op === 'cheer') { this.player?.play('cheer'); this.love(); return; }
    if (c.op === 'thing') { this.choose(c.item); return; }
    if (c.op === 'wrap') {
      if (this.act?.name === 'wrap' || this.state === 'wrapped') { this.redress(c.look, c.card); return; }
      this.stop(); this.dress(c.look, c.card); this.wrap();
      return;
    }
    if (c.op === 'unwrap') { this.stop(); if (this.state === 'wrapped') this.unwrap(); else this.pose('choose'); return; }
    if (c.op === 'send') { this.stop(); if (this.state !== 'wrapped') this.pose('wrapped'); this.send(); return; }
    if (c.op === 'open') {
      this.stop();
      // whoever asks for a later step gets the ones before it done
      if (c.step >= 2 && this.state === 'wrapped') this.pose('untied');
      if (c.step === 3 && this.state === 'untied') this.pose('bare');
      if (c.step === 1 && this.state === 'wrapped') this.untie();
      else if (c.step === 2 && this.state === 'untied') this.rip();
      else if (c.step === 3 && this.state === 'bare') this.reveal();
      return;
    }
    if (c.op === 'pearls') { this.stop(); if (this.state === 'open') this.toPearls(); }
  }

  private choose(item: string | null): void {
    const doll = this.table?.doll ?? 'gatito', key = item ? item + '|' + doll : '';
    if (this.act?.name !== 'choose') this.stop();
    if (this.state !== 'choose') this.pose('choose');
    if (key === this.thingKey && !this.act) { if (item) this.squash.v += 3; return; }
    const old = this.act?.name === 'choose' ? this.thingK : this.thingK;
    this.act = null;
    let changed = false;
    const change = (): void => { if (changed) return; changed = true; this.put(item, doll); };
    this.run({
      name: 'choose', len: 0.62, end: 'choose',
      steps: [
        { t0: 0, t1: 0.12, f: k => { this.thingK = old * (1 - easeOut(k)); if (k >= 1) change(); } },
        { t0: 0.14, t1: 0.6, f: k => { change(); this.thingK = back(k); this.thingY = UP + 0.16 * (1 - easeOut(k)); } },
      ],
      marks: [this.snd(0.13, 'pop'), { t: 0.2, fn: () => { this.sparkle(UP, 7); this.player?.play('nod'); } }],
    });
  }

  private wrap(): void {
    const sheet = this.sheet, fold = (k: number, t0: number): Step[] => [
      { t0, t1: t0 + 0.72, f: q => { const up = easeInOut(clamp01(q / 0.6)), over = easeInOut(clamp01((q - 0.4) / 0.6)); sheet.fold(k, up, over, 1.15 * Math.sin(Math.PI * clamp01(q * 1.06)) * (1 - over * 0.4)); } },
    ];
    this.yawV = 0;
    const y0 = this.yaw;
    this.run({
      name: 'wrap', len: 3.05, end: 'wrapped',
      steps: [
        { t0: 0, t1: 0.42, f: k => { this.yaw = y0 * (1 - k); const j = k < 0.3 ? easeOut(k / 0.3) * 0.09 : 0.09 - ((k - 0.3) / 0.7) ** 2 * (UP - 0.12); this.thingY = UP + j; this.thingK = 1 - 0.34 * smoothstep(0.35, 0.9, k); } },
        { t0: 0.36, t1: 0.72, f: k => { this.lidK = k; if (k >= 1) this.thingK = 0; } },
        { t0: 0.7, t1: 0.86, f: k => { this.boxK = 1 - 0.07 * Math.sin(Math.PI * k); } },
        { t0: 0.74, t1: 1.02, f: k => { sheet.root.visible = true; sheet.root.scale.set(back(k), 1, back(k)); } },
        ...fold(1, 0.98), ...fold(3, 1.03), ...fold(0, 1.17), ...fold(2, 1.22),
        // the paper is closed: from here on it is the present itself
        { t0: 1.95, t1: 1.96, f: () => { this.box.visible = this.lid.visible = sheet.root.visible = false; this.parcel.root.visible = true; } },
        { t0: 2.0, t1: 2.45, f: k => { this.ribbonK = easeInOut(k); } },
        { t0: 2.45, t1: 2.8, f: k => { this.bowK = back(k); this.bowTurn = (1 - k) * 1.4; } },
        { t0: 2.72, t1: 2.98, f: k => { this.tagK = back(k); } },
      ],
      marks: [
        this.snd(0.36, 'in'), this.snd(0.7, 'lid'), this.snd(1.1, 'paper'), this.snd(2.0, 'ribbon'), this.snd(2.46, 'bow'),
        { t: 0.4, fn: () => this.bits(5, BOX[1]) }, { t: 0.7, fn: () => { this.squash.v -= 2; } },
        { t: 1.95, fn: () => { this.squash.v -= 3.4; this.sparkle(BOX[1] * 0.6, 14); } },
        { t: 2.5, fn: () => { this.squash.v += 2.4; this.bits(10, BOX[1] + 0.06); this.player?.play('cheer'); } },
        this.mom(3.0, 'wrapped'),
      ],
    });
  }

  /** The same present in other clothes: one quick turn. */
  private redress(look: GiftLook, card: number): void {
    if (this.act) this.stop();
    const same = JSON.stringify([this.look, this.card]) === JSON.stringify([look, card]);
    if (same) { this.nudge(); return; }
    const y0 = this.yaw;
    let changed = false;
    const change = (): void => { if (changed) return; changed = true; this.dress(look, card); this.bits(9, BOX[1] * 0.7); };
    const roll = this.set.rolls.get(giftPaper(look.paper).id);
    this.yawV = 0;
    this.run({
      name: 'redress', len: 0.46, end: 'wrapped',
      steps: [{ t0: 0, t1: 0.44, f: k => {
        const e = easeInOut(k); this.yaw = y0 + (TAU - y0) * e; if (k >= 1) this.yaw = 0;
        const w = Math.sin(Math.PI * k); this.pack.scale.set(1 - 0.16 * w, 1 + 0.1 * w, 1 - 0.16 * w); this.packY = 0.1 * w;
        if (k > 0.45) change();
        if (roll) roll.position.y = (roll.userData.y as number) + 0.12 * w;
      } }],
      marks: [this.snd(0.02, 'puff'), { t: 0.44, fn: () => { this.squash.v -= 2.4; } }],
    });
  }

  private unwrap(): void {
    const sheet = this.sheet;
    this.run({
      name: 'unwrap', len: 1.2, end: 'choose',
      steps: [
        { t0: 0, t1: 0.14, f: k => { this.bowK = 1 - k; this.tagK = 1 - k; } },
        { t0: 0.08, t1: 0.28, f: k => { this.ribbonK = 1 - k; } },
        { t0: 0.3, t1: 0.31, f: () => { this.parcel.root.visible = false; this.box.visible = this.lid.visible = sheet.root.visible = true; this.lidK = 1; this.thingK = 0; } },
        { t0: 0.3, t1: 0.72, f: k => { for (let n = 0; n < 4; n++) sheet.fold(n, 1 - easeInOut(clamp01((k - 0.3) / 0.7)), 1 - easeInOut(clamp01(k / 0.6)), -0.5 * Math.sin(Math.PI * k)); } },
        { t0: 0.7, t1: 0.94, f: k => { this.lidK = 1 - k; } },
        { t0: 0.8, t1: 1.18, f: k => { this.thingK = back(k); this.thingY = lerp(0.2, UP, easeOut(k)); } },
        { t0: 0.86, t1: 1.12, f: k => { sheet.root.scale.set(1 - k, 1, 1 - k); if (k >= 1) sheet.root.visible = false; } },
      ],
      marks: [this.snd(0.28, 'paper'), this.snd(0.82, 'pop')],
    });
  }

  // ───────── Mimi takes it ─────────

  private callMimi(): Critter | null {
    if (!this.mimi) {
      const d = npcDef('mimi');
      if (!d) return null;
      this.mimi = new Critter(d.avatar, { blob: false, seed: 5, bare: true });
      wearParts(this.mimi, d.outfit);
      this.mimi.root.scale.setScalar(MIMI.scale);
      this.group.add(this.mimi.root);
    }
    return this.mimi;
  }
  /** Where she is, `k` 0 = she comes in … 1 = over the bow; then `off` 0 … 1 away with it, into the sky behind the table. */
  private fly(k: number, off: number): void {
    const m = this.mimi;
    if (!m) return;
    const e = easeInOut(k), up = easeOut(clamp01(off / 0.3)), far = clamp01((off - 0.16) / 0.84) ** 2;
    // (it goes down as it goes far: from where we look, that is up into the sky)
    const lift = 0.13 * up - 1.12 * far, x = lerp(1.25, 0, e) + 0.05 * Math.sin(off * 7) * up, z = lerp(-0.7, 0, e) + Math.sin(e * Math.PI) * 0.3 - 9 * far;
    const y = lerp(0.42, 0, e) + 0.1 * Math.sin(e * Math.PI) + 0.012 * Math.sin(this.time * 9) + lift;
    const dx = x - m.root.position.x, dz = z - m.root.position.z, r = m.root.rotation;
    m.root.position.set(x, this.parcel.top + MIMI.over + y, z); m.root.visible = off < 1;
    r.y = dampAngle(r.y, k >= 1 && off < 0.1 ? 0.35 : Math.hypot(dx, dz) > 0.002 ? Math.atan2(dx, dz) : r.y, off > 0 ? 5 : 9, 1 / 60);
    if (off > 0) { this.carried = true; this.pack.position.set(x, lift, z); this.sway.x += -dx * 1.4; }
  }

  private send(): void {
    const m = this.callMimi();
    if (m) { m.root.position.set(1.25, 0.4, -0.7); m.root.rotation.y = -1.2; m.happy = 1; }
    const trail = (): void => { const p = this.pack.position; this.sparkle(p.y + 0.12, 4, undefined, p.x, p.z + 0.1); };
    this.run({
      name: 'send', len: 3.8, end: 'gone',
      steps: [
        { t0: 0, t1: 1.05, f: k => this.fly(k, 0) },
        { t0: 1.05, t1: 1.5, f: k => { this.fly(1, 0); if (k < 1) this.bowLean = 0.08 * Math.sin(k * 14); } },
        { t0: 1.5, t1: 3.55, f: k => this.fly(1, k) },
        { t0: 3.3, t1: 3.55, f: k => { this.pack.scale.setScalar(Math.max(0.01, 1 - k)); this.mimi?.root.scale.setScalar(MIMI.scale * Math.max(0.01, 1 - k)); if (k >= 1) { if (this.mimi) { this.mimi.root.visible = false; this.mimi.root.scale.setScalar(MIMI.scale); } this.pack.visible = false; } } },
      ],
      marks: [
        this.snd(0.1, 'wings'), this.snd(1.5, 'lift'), { t: 0.2, fn: () => { this.player?.play('wave'); } }, { t: 1.1, fn: () => { this.squash.v += 1.6; } },
        { t: 1.55, fn: () => { this.sparkle(0.1, 12); this.player?.play('cheer'); } }, ...[1.8, 2.0, 2.2, 2.4, 2.6, 2.8, 3.0].map(t => ({ t, fn: trail })), { t: 3.5, fn: () => { const p = this.pack.position; this.sparkle(p.y + 0.2, 12, '#FFF3C4', p.x, p.z, 3.2); } }, this.mom(3.6, 'gone'),
      ],
    });
  }

  // ───────── opening ─────────

  /** The next one: it comes down on the table. */
  private land(): void {
    this.pose('wrapped');
    this.run({
      name: 'land', len: 0.5, end: 'wrapped',
      steps: [{ t0: 0, t1: 0.34, f: k => { this.packY = 1.25 * (1 - k * k); } }],
      marks: [{ t: 0.34, fn: () => { this.squash.v -= 5; this.say.sound('hop'); this.sparkle(0.05, 10, undefined, 0, 0.1, 1.3); this.player?.play('surprise'); } }],
    });
  }

  private untie(): void {
    this.run({
      name: 'untie', len: 1.0, end: 'untied',
      steps: [
        { t0: 0, t1: 0.34, f: k => { this.bowLean = 0.24 * Math.sin(k * 22) * (1 - k * 0.3); this.bowK = 1 + 0.12 * Math.sin(k * Math.PI); } },
        { t0: 0.34, t1: 0.72, f: k => { this.bowLean = 0; this.bowTurn = k * 2.6; this.bowK = k < 0.3 ? 1 + 0.25 * easeOut(k / 0.3) : 1.25 * (1 - easeInOut((k - 0.3) / 0.7)); this.tagK = 1 - easeInOut(k); } },
        { t0: 0.42, t1: 0.86, f: k => { this.ribbonK = 1 - easeInOut(k); } },
      ],
      marks: [this.snd(0.3, 'untie'), { t: 0.02, fn: () => { this.squash.v += 1.4; } }, { t: 0.4, fn: () => { this.bits(8, BOX[1] + 0.08); this.player?.play('surprise'); } }, { t: 0.86, fn: () => { this.squash.v -= 1.6; } }, this.mom(0.9, 'bow')],
    });
  }

  private rip(): void {
    const sheet = this.sheet, open = (n: number, t0: number): Step => ({ t0, t1: t0 + 0.6, f: k => {
      const over = 1 - easeInOut(clamp01(k / 0.5)), down = clamp01((k - 0.22) / 0.78), fall = down < 0.62 ? (down / 0.62) ** 2 : 1 - 0.1 * Math.sin(((down - 0.62) / 0.38) * Math.PI);
      sheet.fold(n, 1 - fall, over, -0.9 * Math.sin(Math.PI * clamp01(k * 1.1)) * (1 - k * 0.5));
    } });
    this.run({
      name: 'rip', len: 1.25, end: 'bare',
      steps: [
        { t0: 0, t1: 0.01, f: () => { this.parcel.root.visible = false; this.yaw = 0; this.box.visible = this.lid.visible = sheet.root.visible = true; this.lidK = 1; for (let n = 0; n < 4; n++) if (this.actT < 0.1) sheet.fold(n, 1, 1, 0); } },
        open(0, 0.03), open(2, 0.11), open(1, 0.18), open(3, 0.24),
      ],
      marks: [this.snd(0.04, 'rip'), { t: 0.08, fn: () => this.bits(14, BOX[1]) }, { t: 0.3, fn: () => { this.bits(8, 0.2); this.squash.v += 1.6; this.player?.play('cheer'); } }, this.mom(1.05, 'paper')],
    });
  }

  private reveal(): void {
    this.run({
      name: 'reveal', len: 2.3, end: 'open',
      steps: [
        { t0: 0, t1: 0.66, f: k => { const q = Math.sin(k * 46) * k; this.box.rotation.z = 0.02 * q; this.lidK = 1; this.lid.userData.shake = 0.03 * Math.abs(q); this.raysK = 0.32 * k; this.thingK = 0; } },
        { t0: 0.66, t1: 1.5, f: k => { this.box.rotation.z = 0; this.lid.userData.shake = 0; this.lidFly = k < 0.55 ? easeOut(k / 0.55) : 1 - easeInOut((k - 0.55) / 0.45); this.lidK = 1 - easeInOut(clamp01((k - 0.25) / 0.75)); this.raysK = lerp(0.32, 1, easeOut(clamp01(k * 2.5))); } },
        { t0: 0.8, t1: 1.42, f: k => { this.thingK = back(k); this.thingY = lerp(0.22, UP, back(k)); this.spin = this.face() - (this.thing?.sways ? 0 : (1 - easeOut(k)) * 4.5); } },
      ],
      marks: [
        this.snd(0, 'tremble'), this.snd(0.66, 'lidoff'), this.snd(0.84, 'tada'),
        { t: 0.68, fn: () => { this.bits(16, BOX[1]); this.sparkle(BOX[1], 14, '#FFE9A8'); } },
        { t: 0.9, fn: () => { this.confetti(46); this.player?.play('cheer'); } },
        this.mom(1.5, 'thing'), { t: 2.2, fn: () => { this.player?.play('dance'); } },
      ],
    });
  }

  private toPearls(): void {
    const y0 = this.spin;
    this.run({
      name: 'pearls', len: 1.05, end: 'open',
      steps: [
        { t0: 0, t1: 0.34, f: k => { this.thingK = 1 - easeInOut(k); this.spin = y0 + k * k * 7; } },
        { t0: 0.32, t1: 0.95, f: k => { this.thingK = 0; this.pearlK = back(k); } },
      ],
      marks: [this.snd(0.3, 'pearls'), { t: 0.33, fn: () => { this.sparkle(UP, 18, '#E9DCFF'); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, [x, y, z] = this.at(Math.cos(a) * 0.08, UP, Math.sin(a) * 0.08); this.particles.one('puff', i % 2 ? '#F4ECFF' : '#FFE1EC', { x, y, z, vx: Math.cos(a) * 0.8, vy: 1.6, vz: Math.sin(a) * 0.8, grav: -5, drag: 0.8, max: 1.1, size: 0.34, floor: GIFT_AT.y + 0.03 }); } } }],
    });
    // (it stays a heap of pearls while the table is there)
    if (this.act) (this.act as Act).marks.push({ t: 1.04, fn: () => { this.heap = true; }, keep: true });
  }
  private heap = false;

  // ───────── fingers ─────────

  cheer(kind: CelebrateKind): void { if (kind === 'hearts') this.love(); else this.confetti(36); this.player?.play('cheer'); }
  /** A finger that goes sideways turns it. */
  turn(dx: number): void { if (!this.act) this.yawV = Math.max(-9, Math.min(9, this.yawV + dx * 0.16)); }
  hit(ray: THREE.Ray): boolean {
    if (this.state === 'gone') return false;
    _s.center.set(GIFT_AT.x, GIFT_AT.y + (this.state === 'choose' || this.state === 'open' ? 0.42 : 0.24), GIFT_AT.z); _s.radius = this.state === 'choose' || this.state === 'open' ? 0.52 : 0.44;
    return ray.intersectsSphere(_s);
  }
  nudge(): void { this.squash.v += 2.8; if (this.state === 'choose' || this.state === 'open') this.yawV += 3; }

  view(aspect: number): { x: number; y: number; z: number; yaw: number; pitch: number; across: number; tall: number } {
    // a closed present is looked at from nearer than a thing that floats, or than Mimi, who needs the sky
    const wide = aspect > 1.15, q = this.zoom, mix = (far: number, close: number): number => lerp(far, close, q);
    return {
      x: GIFT_AT.x - mix(0.03, wide ? 0.13 : 0.09), y: GIFT_AT.y + mix(wide ? 0.4 : 0.34, 0.27), z: GIFT_AT.z, yaw: 0, pitch: mix(wide ? 0.27 : 0.33, 0.36),
      across: mix(wide ? 1.9 : 1.6, wide ? 1.5 : 1.22), tall: mix(wide ? 1.26 : 1.4, wide ? 0.94 : 1.0),
    };
  }

  update(dt: number, t: number): void {
    if (!this.group.visible) return;
    this.time = t;
    const name = this.act?.name, shut = name ? name === 'redress' || name === 'untie' || name === 'rip' || (name === 'wrap' && this.actT > 1.7) : this.state === 'wrapped' || this.state === 'untied' || this.state === 'bare';
    this.zoom = damp(this.zoom, shut ? 1 : 0, 2.6, dt);
    if (this.act) this.step(dt);
    const calm = !this.act, floating = this.holder.visible || this.pearls.visible;
    // a present that waits to be opened cannot keep still
    if (calm && this.table?.side === 'open' && (this.state === 'wrapped' || this.state === 'untied' || this.state === 'bare')) {
      this.hopNext -= dt;
      if (this.hopNext <= 0) { this.hopNext = 2.5 + Math.random() * 0.6; this.hopT = 0; this.say.sound('hop'); }
    } else if (!calm) { this.hopT = -1; this.hopNext = 1.9; }
    let hop = 0, tilt = 0;
    if (this.hopT >= 0) {
      this.hopT += dt;
      const q = this.hopT / 0.62;
      if (q >= 1) { this.hopT = -1; this.squash.v -= 2.2; } else { const w = q < 0.55 ? Math.sin((q / 0.55) * Math.PI) : 0.45 * Math.sin(((q - 0.55) / 0.45) * Math.PI); hop = w * 0.075; tilt = Math.sin(q * TAU * 1.5) * 0.05; }
    }
    // turned by a finger, and home again by itself
    this.yaw += this.yawV * dt; this.yawV = damp(this.yawV, 0, 2.6, dt);
    if (calm && Math.abs(this.yawV) < 0.6) this.yaw = dampAngle(this.yaw, 0, 1.4, dt);
    const sq = this.squash.step(0, dt), sx = 1 - sq * 0.5, sw = this.sway.step(0, dt);
    this.pack.rotation.set(0, this.yaw, tilt + (this.carried ? Math.max(-0.5, Math.min(0.5, sw)) : 0));
    if (!this.carried) this.pack.position.set(0, this.packY + hop, 0);
    if (this.act?.name !== 'redress') this.pack.scale.set(sx, 1 + sq, sx);
    if (this.state === 'bare' && calm) { this.lid.position.y = LID_Y + hop * 0.5; this.lid.rotation.z = tilt * 0.8; }
    else if (this.act?.name === 'reveal' && this.lidK === 1 && this.lidFly === 0) this.lid.position.y = LID_Y + ((this.lid.userData.shake as number | undefined) ?? 0);
    if (floating) {
      this.spin += (this.thing?.sways ? 0 : 0.5) * dt + this.yawV * dt;
      this.holder.rotation.y = this.thing?.sways ? Math.sin(t * 0.9) * 0.42 + (this.act ? this.spin : 0) : this.spin;
      const bob = Math.sin(t * 1.9) * 0.016;
      this.holder.position.y = this.thingY + bob; this.holder.scale.set(this.thingK * sx, this.thingK * (1 + sq), this.thingK * sx);
      if (this.heap && this.state === 'open') { this.pearls.visible = true; this.pearlK = 1; this.holder.visible = false; }
      this.pearls.position.y = UP - 0.02 + bob; this.pearls.rotation.y = t * 0.4; this.pearls.scale.setScalar(Math.max(0.01, this.pearlK) * (1 + sq * 0.6));
    }
    if (calm) this.raysK = damp(this.raysK, this.raysTo * 0.55, 1.6, dt);
    this.rays.visible = this.raysK > 0.02;
    if (this.rays.visible) { this.rays.rotation.y = Math.sin(t * 0.7) * 0.16; const q = 1 + 0.06 * Math.sin(t * 2.3); this.rays.scale.set((0.7 + 0.5 * this.raysK) * q, this.raysK * q, 0.7 + 0.5 * this.raysK); }
    if (this.player) {
      const p = this.player;
      p.happy = damp(p.happy, this.act ? 1 : 0.35, 3, dt);
      p.lookAt(this.state === 'gone' || this.act?.name === 'send' ? _v.set(...this.at(this.pack.position.x, 0.4 + this.pack.position.y, this.pack.position.z)) : _v.set(...this.at(0.05, floating ? 0.5 : 0.3, 0.2)));
      p.update(dt, t);
    }
    if (this.mimi?.root.visible) this.mimi.update(dt, t);
  }

  dispose(): void {
    this.player?.dispose(); this.mimi?.dispose(); this.thing?.dispose();
    this.set.dispose(); this.sheet.dispose();
    this.group.parent?.remove(this.group);
  }
}
