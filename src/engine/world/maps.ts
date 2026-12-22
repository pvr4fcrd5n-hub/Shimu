/**
 * Mapas del tesoro in the world: the little flag, the compass on the ground and the footprints of the
 * counted steps, the hole that grows with every blow of the shovel, the silly things that jump out of
 * a wrong one, and the chest.
 *
 * The rules are the UI's (src/ui/screens/Maps.tsx): it says when to dig and what comes out. All of it
 * hangs from one group that only exists while there is a hunt.
 */
import * as THREE from 'three';
import { itemColors, itemDef, itemModel } from '../../data';
import type { MapsCue, MapsShow, WorldEvents } from '../api';
import { Geo } from '../kit/geo';
import { MAT, flatMaterial, softMaterial } from '../kit/material';
import { TAU, clamp01, damp, easeInOut, easeOut, easeOutBack } from '../kit/math';
import { buildModel, modelObject } from '../models';
import { CHEST_HINGE } from '../models/props/maps';
import type { Actor } from './actor';
import type { Particles } from './fx';
import type { Island } from './island';

type Emit = <K extends 'mapsAt' | 'mapsHole' | 'mapsMoment'>(ev: K, p: WorldEvents[K]) => void;

/** How far from the player a hole opens, and how far they may step away before it closes again. */
const REACH = 0.86, LEAVE = 1.7;
/** Seconds of a blow, and when the blade lands in it. */
const BLOW = 0.4, HIT = 0.15;
/** Seconds of the chest: the earth glows, out it hops, it wiggles, it opens, the treasure is up, all is told. */
const GLOW = 0.95, HOP = 0.55, WIGGLE = 0.75, OPEN = 0.42, RISE = 1.0, TOLD = 1.5;
const PRINTS = 48, PATCHES = 8;
const HEAT = { cold: '#6FB7EE', warm: '#FFB347', hot: '#FF6B5B' } as const;

const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _y = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _n = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

export class MapsGame {
  readonly group = new THREE.Group();
  private flag: THREE.Object3D | null = null;
  private compass: THREE.Mesh;
  private prints: THREE.InstancedMesh;
  private patches: THREE.InstancedMesh;
  private cross: THREE.Mesh;
  private shovel: THREE.Object3D;
  private pulse: THREE.Mesh;
  /** The hole being dug: where, how many blows, and how big it is drawn. */
  private hole: { x: number; z: number; sand: boolean; n: number; k: number; t: number; done: boolean; obj: THREE.Mesh } | null = null;
  private blow = 1; private hit = true;
  private counting = false;
  /** On the flag now: it has to be left before it starts again. */
  private onFlag = false;
  private cell = [0, 0]; private key = ''; private foot = 1; private nPrints = 0; private nPatches = 0;
  private compassK = 0; private crossK = 0; private flagHop = 0; private glintT = 0;
  private lead = false; private guide: { pts: [number, number][]; i: number; t: number } | null = null; private leadT = 0;
  private silly: { obj: THREE.Object3D; t: number; x: number; z: number; y: number } | null = null;
  private pulseT = 1;
  private chest: { t: number; step: number; box: THREE.Object3D; lid: THREE.Object3D; beam: THREE.Mesh; rays: THREE.Mesh; earth: THREE.Mesh; prize: THREE.Object3D; big: number; x: number; y: number; z: number; /** Where the player steps to. */ px: number; pz: number } | null = null;

  constructor(readonly show: MapsShow, private isl: Island, private player: Actor, private particles: Particles, private emit: Emit) {
    const add = <T extends THREE.Object3D>(o: T): T => { this.group.add(o); return o; };
    const flat = (g: Geo, o: Parameters<typeof flatMaterial>[0] = {}): THREE.Mesh => { const m = add(new THREE.Mesh(g.build(), flatMaterial(o))); m.visible = false; return m; };
    if (show.flag) { this.flag = add(modelObject(buildModel('maps_flag'), false)); this.stand(this.flag, show.flag.x, show.flag.z, 0); }
    this.compass = flat(compassGeo());
    this.cross = flat(crossGeo());
    this.pulse = flat(new Geo().ring(1, 0.07, { s: [1, 0.12, 1], c: '#FFFFFF' }, 36, 5), { transparent: true, opacity: 0.85, depthWrite: false });
    this.shovel = add(modelObject(buildModel('maps_shovel'), false)); this.shovel.visible = false;
    const many = (g: Geo, n: number, o: Parameters<typeof flatMaterial>[0]): THREE.InstancedMesh => { const m = add(new THREE.InstancedMesh(g.build(), flatMaterial(o), n)); m.count = 0; m.frustumCulled = false; return m; };
    this.prints = many(pawGeo(), PRINTS, { transparent: true, opacity: 0.5, depthWrite: false });
    this.patches = many(patchGeo(), PATCHES, { transparent: true, opacity: 0.55, depthWrite: false });
    this.prints.renderOrder = this.patches.renderOrder = 1;
  }

  // ───────────────────────── for the world ─────────────────────────

  /** Steps that are counted are walked slowly, so each one is seen. */
  get pace(): number { return this.counting && !this.chest ? 0.52 : 1; }
  /** Where the flag is, while it still waits for the player. */
  get waiting(): { x: number; z: number } | null { return this.show.flag && !this.counting && !this.hole ? this.show.flag : null; }
  /** What the camera looks at while the chest is out. */
  get shot(): { x: number; y: number; z: number } | null { const c = this.chest; return c ? { x: (c.x + c.px) / 2 + (c.x - c.px) * 0.12, y: c.y + 1.0, z: c.z } : null; }

  cue(cue: MapsCue): void {
    if (cue.op === 'dig') this.dig();
    else if (cue.op === 'silly') this.pop(cue.model, cue.heat);
    else if (cue.op === 'chest') this.open(cue.item);
    else { this.lead = true; this.leadT = 0; }
  }

  update(dt: number, t: number): void {
    this.watch(dt);
    this.updateHole(dt);
    this.updateGround(dt, t);
    if (this.silly) this.updateSilly(dt, t);
    if (this.chest) this.updateChest(dt, t);
  }

  end(): void {
    this.group.parent?.remove(this.group);
    this.group.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); if (m instanceof THREE.InstancedMesh) m.dispose(); });
    const c = this.chest;
    for (const m of [this.compass, this.cross, this.pulse, this.prints, this.patches, ...(c ? [c.beam, c.rays, c.earth] : [])]) (m.material as THREE.Material).dispose();
    this.gold.dispose();
  }

  // ───────────────────────── where the player is ─────────────────────────

  /** Tell the UI each time something about the player's place changes: a step, a square, ground that can be dug. */
  private watch(dt: number): void {
    const p = this.player, { flag, step, flagReach } = this.show;
    let start = false;
    if (flag && !this.chest) {
      const d = Math.hypot(p.x - flag.x, p.z - flag.z);
      if (d < flagReach && !this.onFlag) { this.onFlag = start = this.counting = true; this.cell = [0, 0]; this.nPrints = 0; this.prints.count = 0; this.flagHop = 1; p.cancel(false); p.critter.boing(0.14); this.particles.sparkle(flag.x, p.y + 0.7, flag.z, 12); }
      else if (d > flagReach + 0.35) this.onFlag = false;
      // far beyond any clue: the count is over, and the player runs again
      if (this.counting && d > 11 * step) { this.counting = false; this.key = ''; }
    }
    let x = p.x, z = p.z;
    if (this.counting && flag) {
      // a step counts once it is a little past the half, so standing on the line does not flicker
      const at = [(p.x - flag.x) / step, (p.z - flag.z) / step];
      const was = this.cell.join();
      this.cell = this.cell.map((c, i) => (Math.abs(at[i]! - c) > 0.58 ? Math.round(at[i]!) : c));
      if (this.cell.join() !== was) this.print();
      x = flag.x + this.cell[0]! * step; z = flag.z + this.cell[1]! * step;
    }
    this.lookT -= dt;
    if (this.lookT <= 0) { this.lookT = 0.12; this.canDig = !this.chest && !this.silly && !this.hole?.done && (this.hole ? true : !!this.place()); }
    // (whole units: the squares of the map change there too)
    const key = `${Math.floor(x)},${Math.floor(z)},${this.canDig},${this.counting}`;
    if (key !== this.key || start) { this.key = key; this.emit('mapsAt', { x, z, dig: this.canDig, count: this.counting, start }); }
  }
  private lookT = 0; private canDig = false;
  private gold = softMaterial({ wrap: 0.55, rim: 1.6, selfGlow: 0.3 });

  /** A paw on the ground where this step landed. */
  private print(): void {
    const p = this.player, i = this.nPrints++ % PRINTS, a = p.yaw, k = (this.foot = -this.foot) * 0.11;
    this.lay(this.prints, i, p.x + Math.cos(a) * k, p.z - Math.sin(a) * k, a, 1);
    this.prints.count = Math.min(PRINTS, this.nPrints);
    this.particles.puff(p.x, p.y, p.z, this.sandy(p.x, p.z) ? '#FFF1D0' : '#E4F5D0');
  }

  private sandy(x: number, z: number): boolean { return this.isl.terrain.kindAt(x, z) !== 'grass'; }

  /** The way the ground leans at a point. */
  private normal(x: number, z: number): THREE.Vector3 {
    const h = (a: number, b: number): number => this.isl.heightAt(a, b), e = 0.35;
    return _n.set(h(x - e, z) - h(x + e, z), 2 * e, h(x, z - e) - h(x, z + e)).normalize();
  }
  private stand(o: THREE.Object3D, x: number, z: number, up: number, yaw = 0): void {
    o.position.set(x, this.isl.heightAt(x, z) + up, z);
    o.quaternion.setFromUnitVectors(UP, this.normal(x, z)).multiply(_y.setFromAxisAngle(UP, yaw));
  }
  private lay(m: THREE.InstancedMesh, i: number, x: number, z: number, yaw: number, s: number): void {
    _q.setFromUnitVectors(UP, this.normal(x, z)).multiply(_y.setFromAxisAngle(UP, yaw));
    m.setMatrixAt(i, _m.compose(_p.set(x, this.isl.heightAt(x, z) + 0.03, z), _q, _s.setScalar(s)));
    m.instanceMatrix.needsUpdate = true;
  }

  // ───────────────────────── on the ground ─────────────────────────

  private updateGround(dt: number, t: number): void {
    const p = this.player, calm = this.show.calm;
    if (this.flag) {
      this.flagHop = Math.max(0, this.flagHop - dt * 1.6);
      const k = calm ? 0 : Math.sin((1 - this.flagHop) * Math.PI * 3) * this.flagHop * 0.28;
      this.flag.scale.set(1 - k * 0.5, 1 + k, 1 - k * 0.5);
      this.flag.visible = !this.chest;
    }
    // the compass walks with the player while the steps are counted
    this.compassK = damp(this.compassK, this.counting && !this.chest ? 1 : 0, 9, dt);
    this.compass.visible = this.compassK > 0.02;
    if (this.compass.visible) { this.stand(this.compass, p.x, p.z, 0.05); this.compass.scale.setScalar(easeOut(this.compassK)); }
    this.prints.visible = !this.chest;
    // the X shines through when the player is close, on maps with squares and when the stars lead there
    const { x, z } = this.show.at, d = Math.hypot(p.x - x, p.z - z), on = !this.chest && !this.hole?.done && (this.show.glint || this.lead) && d < this.show.near;
    this.crossK = damp(this.crossK, on ? 1 : 0, 5, dt);
    this.cross.visible = this.crossK > 0.02;
    if (this.cross.visible) {
      this.stand(this.cross, x, z, 0.05, 0.12); this.cross.scale.setScalar(this.crossK * (calm ? 1 : 1 + Math.sin(t * 4) * 0.06));
      if ((this.glintT -= dt) <= 0) { this.glintT = calm ? 0.9 : 0.35; this.particles.sparkle(x + rand(-0.4, 0.4), this.isl.heightAt(x, z) + 0.15, z + rand(-0.4, 0.4), 1); }
    }
    if (this.lead && !this.chest && !this.hole) {
      this.leadT -= dt;
      if (this.leadT <= 0) { this.leadT = 2.2; this.guide = d > 1.5 ? { pts: this.way(x, z), i: 1, t: 0 } : null; }
      if (this.guide) this.updateGuide(dt);
    }
    if (this.pulseT < 1) {
      this.pulseT = Math.min(1, this.pulseT + dt / (calm ? 1.6 : 1.1));
      const r = calm ? 1.2 : 0.5 + easeOut(this.pulseT) * 1.9;
      this.pulse.scale.set(r, 1, r);
      (this.pulse.material as THREE.MeshBasicMaterial).opacity = (1 - this.pulseT) * 0.9;
    }
    this.pulse.visible = this.pulseT < 1;
  }

  /** The way to a point, in even steps. */
  private way(x1: number, z1: number): [number, number][] {
    const p = this.player, pts: [number, number][] = [];
    let x = p.x, z = p.z;
    for (const [qx, qz] of this.isl.nav.path(p.x, p.z, x1, z1) ?? []) {
      const n = Math.floor(Math.hypot(qx - x, qz - z) / 0.42);
      for (let i = 1; i <= n; i++) pts.push([x + ((qx - x) * i) / n, z + ((qz - z) * i) / n]);
      x = qx; z = qz;
    }
    return pts;
  }
  private updateGuide(dt: number): void {
    const g = this.guide!;
    g.t -= dt;
    while (g.t <= 0) {
      const p = g.pts[g.i];
      if (!p || g.i > 40) { this.guide = null; return; }
      g.t += 0.035; g.i++;
      this.particles.hang(p[0], this.isl.heightAt(p[0], p[1]) + 0.35 + Math.sin(g.i * 0.6) * 0.12, p[1], g.i % 3 ? '#FFE27A' : '#FFFFFF');
    }
  }

  // ───────────────────────── digging ─────────────────────────

  /** Where the next hole goes: beside the player (so nobody hides it), on the side they look to. */
  private place(): { x: number; z: number } | null {
    const p = this.player, side = Math.sin(p.yaw) >= 0 ? 1 : -1, f = this.show.flag;
    for (const a of [side, -side, side * 0.5, -side * 0.5, 0, side * 1.5, -side * 1.5, 2]) {
      const x = p.x + Math.sin((a * Math.PI) / 2) * REACH, z = p.z + Math.cos((a * Math.PI) / 2) * REACH;
      if (this.isl.canDig(x, z) && !(f && Math.hypot(f.x - x, f.z - z) < 0.55)) return { x, z };
    }
    return null;
  }

  private dig(): void {
    const p = this.player;
    if (this.chest || this.silly || this.hole?.done || (this.blow < 1 && !this.hit)) return;
    if (!this.hole) {
      const at = this.place();
      if (!at) return;
      const sand = this.sandy(at.x, at.z), obj = new THREE.Mesh(holeGeo(sand).build(), MAT.solid);
      obj.receiveShadow = true;
      this.stand(obj, at.x, at.z, 0.012, rand(0, TAU));
      this.group.add(obj);
      this.hole = { ...at, sand, n: 0, k: 0, t: 0, done: false, obj };
    }
    p.cancel(false); p.face(this.hole.x, this.hole.z);
    p.critter.stop(); p.critter.play('pick');
    this.blow = 0; this.hit = false;
  }

  private updateHole(dt: number): void {
    const h = this.hole, p = this.player, sv = this.shovel;
    if (!h) { sv.visible = false; return; }
    const y = this.isl.heightAt(h.x, h.z), dirt = h.sand ? '#F3D79A' : '#A9774F';
    if (this.blow < 1) {
      this.blow = Math.min(1, this.blow + dt / BLOW);
      if (!this.hit && this.blow * BLOW >= HIT) {
        this.hit = true; h.n++; h.t = 0;
        this.particles.crumbs(h.x, y + 0.12, h.z, 9, dirt); this.particles.crumbs(h.x, y + 0.2, h.z, 5, h.sand ? '#FFF0C8' : '#8FCB82');
        this.particles.puff(h.x, y, h.z, h.sand ? '#FFF1D0' : '#E9D3BC');
        p.critter.boing(this.show.calm ? 0.05 : 0.14);
      }
    }
    h.t += dt;
    // the shovel comes down from above, and stays stuck in the pile between two blows
    const to = Math.atan2(p.x - h.x, p.z - h.z), up = this.hit ? Math.max(0, 0.06 - h.t) : 0.55 * (1 - easeInOut(clamp01((this.blow * BLOW) / HIT)));
    sv.visible = !this.chest && !this.silly && !h.done;
    sv.position.set(h.x + Math.sin(to) * 0.12, y - 0.1 + up, h.z + Math.cos(to) * 0.12 - 0.05);
    sv.rotation.set(-0.1, to, 0.22 + (this.show.calm ? 0 : Math.sin(h.t * 30) * 0.12 * Math.max(0, 0.25 - h.t) * 4), 'YXZ');
    h.k = damp(h.k, h.done && !this.chest && !this.silly && h.t > 0.6 ? 0 : [0, 0.5, 0.76, 1][Math.min(3, h.n)]!, 14, dt);
    h.obj.scale.set(h.k + 0.001, h.k * 0.9 + 0.001, h.k + 0.001);
    if (!h.done && h.n >= this.show.taps && h.t > 0.28) { h.done = true; h.t = 0; this.emit('mapsHole', { x: h.x, z: h.z, px: p.x, pz: p.z }); }
    // walked away half-way, or a wrong hole that is over: it fills up again, and a patch stays
    const left = !h.done && Math.hypot(p.x - h.x, p.z - h.z) > LEAVE;
    if (left || (h.done && h.k < 0.03 && !this.chest && !this.silly)) {
      if (h.done) { this.lay(this.patches, this.nPatches++ % PATCHES, h.x, h.z, rand(0, TAU), 1); this.patches.count = Math.min(PATCHES, this.nPatches); }
      this.group.remove(h.obj); h.obj.geometry.dispose();
      this.hole = null; this.blow = 1; this.hit = true; this.lookT = 0;
    }
  }

  private pop(model: string, heat: 'cold' | 'warm' | 'hot'): void {
    const h = this.hole;
    if (!h) return;
    const obj = modelObject(buildModel(model), false);
    this.group.add(obj);
    this.silly = { obj, t: 0, x: h.x, z: h.z, y: this.isl.heightAt(h.x, h.z) };
    this.stand(this.pulse, h.x, h.z, 0.06);
    (this.pulse.material as THREE.MeshBasicMaterial).color.set(HEAT[heat]);
    this.pulseT = 0;
    this.particles.crumbs(h.x, this.silly.y + 0.2, h.z, 10, h.sand ? '#F3D79A' : '#A9774F');
  }

  /** Out it flies with a turn in the air, it sits there a while looking silly, and goes back to sleep. */
  private updateSilly(dt: number, t: number): void {
    const s = this.silly!, FLY = 0.72, STAY = 3.1, calm = this.show.calm;
    s.t += dt;
    const k = clamp01(s.t / FLY), z = s.z + easeOut(k) * 0.72, y1 = this.isl.heightAt(s.x, z);
    const land = s.t - FLY, sq = land > 0 ? Math.exp(-land * 7) * Math.cos(land * 22) * (calm ? 0 : 0.34) : -0.14 * Math.sin(k * Math.PI);
    const out = clamp01((s.t - STAY) / 0.28), big = 1.5 * Math.min(1, s.t / 0.16) * (1 - out);
    s.obj.position.set(s.x, s.y + (y1 - s.y) * k + Math.sin(k * Math.PI) * 1.25 - (1 - k) * 0.2, z);
    s.obj.rotation.set(calm ? 0 : (1 - easeOut(k)) * -TAU, land > 0 && !calm ? Math.sin(t * 2.2) * 0.3 : 0, 0);
    s.obj.scale.set(big * (1 + sq * 0.6), big * (1 - sq), big * (1 + sq * 0.6));
    if (k >= 1 && s.t - dt < FLY) this.particles.puff(s.x, y1, z);
    if (out >= 1) {
      this.particles.puff(s.x, y1 + 0.2, z);
      this.group.remove(s.obj); s.obj.traverse(o => (o as THREE.Mesh).geometry?.dispose());
      this.silly = null; if (this.hole) this.hole.t = 1;
    }
  }

  // ───────────────────────── the chest ─────────────────────────

  private open(item: string): void {
    const h = this.hole, p = this.player;
    if (!h || this.chest) return;
    const y = this.isl.heightAt(h.x, h.z), colors = itemColors(item) ?? [];
    const add = <T extends THREE.Object3D>(o: T): T => { this.group.add(o); return o; };
    const box = add(modelObject(buildModel('maps_chest'))), lid = modelObject(buildModel('maps_lid'));
    lid.position.set(0, CHEST_HINGE.y, CHEST_HINGE.z); box.add(lid);
    const wide = itemDef(item)?.furniture?.w === 2;
    const prize = add(modelObject(buildModel(itemModel(item) ?? '', Object.fromEntries(colors.map((c, i) => [`c${i}`, c]))), false));
    prize.visible = false;
    // it shines by itself: whatever the hour, and in the shade of a house too
    prize.traverse(q => { const m = q as THREE.Mesh; if (m.isMesh && (m.material === MAT.solid || m.material === MAT.soft)) { m.material = this.gold; m.receiveShadow = false; } });
    const glow = { transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide };
    const beam = add(new THREE.Mesh(beamGeo(), flatMaterial({ ...glow, blending: THREE.AdditiveBlending }))), rays = add(new THREE.Mesh(raysGeo(), flatMaterial(glow))), earth = add(new THREE.Mesh(earthGeo(), flatMaterial(glow)));
    beam.visible = rays.visible = false; beam.renderOrder = 3; rays.renderOrder = 2; earth.renderOrder = 1;
    this.stand(earth, h.x, h.z, 0.05);
    // the player steps to one side of it, wherever they dug from: nobody stands behind it or in front of it
    const ox = p.x - h.x, oz = p.z - h.z, k = 1.2 / (Math.hypot(ox, oz) || 1);
    const [px, pz] = [Math.sign(ox) || 1, -Math.sign(ox) || -1].map(s => [h.x + s * 1.2, h.z] as const).find(q => this.isl.nav.clear(p.x, p.z, q[0], q[1])) ?? [h.x + ox * k, h.z + oz * k];
    this.chest = { t: 0, step: 0, box, lid, beam, rays, earth, prize, big: wide ? 0.82 : 1.3, x: h.x, y, z: h.z, px, pz };
    this.counting = false;
    p.cancel(false); p.critter.stop(); p.critter.play('surprise');
    this.emit('mapsMoment', 'glow');
  }

  private updateChest(dt: number, t: number): void {
    const c = this.chest!, p = this.player, calm = this.show.calm, P = this.particles;
    const T = (c.t += dt);
    const next = (at: number, step: number, what: WorldEvents['mapsMoment']): boolean => { if (T < at || c.step >= step) return false; c.step = step; this.emit('mapsMoment', what); return true; };
    const a = GLOW, b = a + HOP, w = b + WIGGLE, o = w + OPEN;
    const dx = c.px - p.x, dz = c.pz - p.z, d = Math.hypot(dx, dz), go = Math.min(d, dt * 1.1);
    if (T < b && d > 0.02) this.isl.nav.move(p, (dx / d) * go, (dz / d) * go);
    p.face(c.x, c.z + (T > o ? 1.6 : 0.4)); p.critter.happy = T > a ? 1 : 0;

    // 1 the earth glows and trembles
    const g = clamp01(T / a);
    c.earth.scale.setScalar((0.5 + g * 0.75) * (1 - clamp01((T - o) / 0.5)) + 0.001);
    c.earth.position.x = c.x + (T < a && !calm ? Math.sin(T * 55) * 0.03 * g : 0);
    if (this.hole) this.hole.obj.position.x = c.earth.position.x;
    if (T < a && Math.random() < dt * 14) P.crumbs(c.x + rand(-0.3, 0.3), c.y + 0.1, c.z + rand(-0.3, 0.3), 1, this.hole?.sand ? '#F3D79A' : '#A9774F');
    if (T < a && Math.random() < dt * 9) P.sparkle(c.x + rand(-0.3, 0.3), c.y + 0.1, c.z, 1);

    // 2 out it hops, stretched on the way up and squashed when it lands; 3 it cannot wait: two wiggles
    if (next(a, 1, 'pop')) { P.crumbs(c.x, c.y + 0.25, c.z, 16, this.hole?.sand ? '#F3D79A' : '#A9774F'); P.puff(c.x - 0.3, c.y, c.z); P.puff(c.x + 0.3, c.y, c.z); }
    const k = clamp01((T - a) / HOP), land = T - b;
    if (next(b, 2, 'land')) { for (const q of [-0.5, 0, 0.5]) P.puff(c.x + q, c.y, c.z + 0.25); if (!calm) p.critter.boing(0.16); }
    let y = c.y - 0.75 * (1 - easeOut(clamp01(k * 1.7))) + Math.sin(k * Math.PI) * (calm ? 0.35 : 1.0), sq = k < 1 ? -0.2 * Math.cos(k * Math.PI) * (k > 0 ? 1 : 0) : Math.exp(-land * 6) * Math.cos(land * 19) * 0.24;
    let roll = 0;
    if (land > 0 && T < w) { const u = (land - 0.28) / (WIGGLE - 0.28); if (u > 0) { roll = Math.sin(u * TAU * 2) * 0.09 * Math.sin(u * Math.PI); y += Math.abs(Math.sin(u * TAU * 2)) * 0.05; sq += u > 0.75 ? (u - 0.75) * 0.6 : 0; } }
    if (T > w) sq += -Math.exp(-(T - w) * 6) * Math.cos((T - w) * 17) * 0.16;
    if (calm) { sq = 0; roll = 0; }
    c.box.visible = k > 0;
    c.box.position.set(c.x, y, c.z);
    c.box.rotation.z = roll;
    c.box.scale.set(1.12 * (1 + sq * 0.6), 1.12 * (1 - sq), 1.12 * (1 + sq * 0.6));

    // 4 the lid flies open and the light comes out
    if (next(w, 3, 'open')) { P.sparkle(c.x, c.y + 0.5, c.z, 26); if (!calm) P.burst('stars', c.x, c.y, c.z, c.y); p.critter.play('cheer'); }
    const l = clamp01((T - w) / OPEN);
    c.lid.rotation.x = -1.95 * (calm ? easeOut(l) : easeOutBack(l));
    const shine = clamp01((T - w) / 0.5) * (calm ? 1 : 1 + Math.sin(t * 3) * 0.06);
    c.beam.visible = c.rays.visible = shine > 0.01;
    c.beam.position.set(c.x, y + 0.4, c.z); c.beam.scale.set(shine, Math.max(0.01, easeOut(l)), shine);

    // 5 the treasure rises out of it, small, then big, and turns slowly
    const r = clamp01((T - w - 0.12) / RISE), e = calm ? easeOut(r) : easeOutBack(r), s = c.big * (0.15 + 0.85 * e);
    const py = c.y + 0.35 + e * 0.62 + (calm ? 0 : Math.sin(t * 1.7) * 0.035 * r);
    c.prize.visible = r > 0;
    c.prize.position.set(c.x, py, c.z + 0.02); c.prize.scale.setScalar(s);
    c.prize.rotation.y = calm ? 0.35 + Math.sin(t * 0.4) * 0.5 : t * 0.9 + (1 - e) * 5;
    (c.prize.userData.update as ((dt: number, t: number) => void) | undefined)?.(dt, t);
    c.rays.position.set(c.x, py + c.big * 0.3, c.z - 0.45); c.rays.rotation.set(-0.42, 0, calm ? 0 : t * 0.22, 'XYZ'); c.rays.scale.setScalar(Math.max(0.01, shine * (0.6 + 0.4 * e)));
    next(w + 0.45, 4, 'rise');
    if (T > o && !p.critter.emoting && T < o + 4) p.critter.play('dance');
    if (T > o && Math.random() < dt * (calm ? 1.5 : 5)) P.sparkle(c.x + rand(-0.5, 0.5), py + rand(0, 0.8), c.z + 0.2, 1);
    next(o + TOLD, 5, 'told');
  }
}

// ───────────────────────── shapes ─────────────────────────

/** A ring with N, S, E and O, to be read from the south. */
function compassGeo(): Geo {
  const g = new Geo(), R = 0.92;
  g.ring(R, 0.022, { s: [1, 0.3, 1], c: '#FFFDF2' }, 48, 5); g.ring(R + 0.04, 0.02, { at: [0, -0.012, 0], s: [1, 0.3, 1], c: '#8A5E45' }, 48, 5);
  for (let i = 0; i < 16; i++) if (i % 4) { const a = (i / 16) * TAU; g.box(0.02, 0.008, i % 2 ? 0.07 : 0.12, { at: [Math.sin(a) * (R - 0.08), 0, Math.cos(a) * (R - 0.08)], rot: [0, a, 0], c: '#FFFDF2' }, 0); }
  const L: Record<string, [number, number][][]> = {
    N: [[[-0.07, 0.1], [-0.07, -0.1], [0.07, 0.1], [0.07, -0.1]]],
    S: [[[0.065, -0.07], [0, -0.105], [-0.065, -0.055], [0, 0], [0.065, 0.055], [0, 0.105], [-0.07, 0.07]]],
    E: [[[0.06, -0.1], [-0.055, -0.1], [-0.055, 0.1], [0.06, 0.1]], [[-0.055, 0], [0.04, 0]]],
    O: [Array.from({ length: 13 }, (_, i): [number, number] => [Math.sin((i / 12) * TAU) * 0.085, Math.cos((i / 12) * TAU) * 0.105])],
  };
  for (const [ch, x, z, c] of [['N', 0, -1, '#E8574F'], ['S', 0, 1, '#6B4A38'], ['E', 1, 0, '#6B4A38'], ['O', -1, 0, '#6B4A38']] as const) {
    const far = ch === 'N' ? 0.68 : 0.34, cx = x * (R + far), cz = z * (R + far), K = 1.4; // (north lies behind the player's head)
    g.cyl(0.3, 0.3, 0.012, { at: [cx, 0, cz], c: '#FFFDF2' }, 28); g.cyl(0.26, 0.26, 0.014, { at: [cx, 0.004, cz], c }, 28);
    for (const line of L[ch]!) for (let i = 0; i + 1 < line.length; i++) {
      const [ax, az, bx, bz] = [...line[i]!, ...line[i + 1]!].map(v => v * K) as [number, number, number, number], l = Math.hypot(bx - ax, bz - az);
      g.capsule(0.032, l, { at: [cx + (ax + bx) / 2, 0.018, cz + (az + bz) / 2], rot: [Math.PI / 2, 0, -Math.atan2(bx - ax, bz - az)], c: '#FFFFFF' }, 6);
    }
  }
  return g;
}

/** The painted X, lying on the ground. */
function crossGeo(): Geo {
  const g = new Geo();
  for (const [w, y, c] of [[0.27, 0, '#FFF3D6'], [0.17, 0.015, '#E8453C']] as const) for (const a of [0.8, -0.74]) g.box(w, 0.02, 1.02 + (w > 0.2 ? 0.1 : 0), { at: [0, y, 0], rot: [0, a, 0], c }, 0.01);
  return g;
}

function pawGeo(): Geo {
  const g = new Geo(), c = '#7A4A30';
  g.cyl(0.085, 0.085, 0.004, { at: [0, 0, -0.02], s: [1.1, 1, 0.9], c }, 12);
  for (const [x, z] of [[-0.09, 0.075], [0, 0.115], [0.09, 0.075]] as const) g.cyl(0.036, 0.036, 0.004, { at: [x, 0, z], c }, 8);
  return g;
}

function patchGeo(): Geo { const g = new Geo(); for (let i = 0; i < 7; i++) { const a = i * 0.9; g.cyl(0.2, 0.2, 0.004, { at: [Math.cos(a) * 0.17, i * 0.0006, Math.sin(a) * 0.15], c: i % 2 ? '#A9774F' : '#B98A62' }, 10); } return g; }

/** A hole: dark in the middle, a crumbly rim, and the pile that came out of it behind. */
function holeGeo(sand: boolean): Geo {
  const g = new Geo(), lip = sand ? '#EBCB8C' : '#B4845C', deep = sand ? '#9A7040' : '#5A3B28', pale = sand ? '#FBE6B6' : '#C99A70';
  g.disc(0.46, { at: [0, 0.012, 0], c: { fn: p => new THREE.Color(deep).lerp(new THREE.Color(lip), Math.min(1, Math.hypot(p.x, p.z) / 0.46) ** 3 * 0.55) } }, 26);
  g.disc(0.33, { at: [0.0, 0.018, 0.02], c: sand ? '#7A5630' : '#432A1D' }, 22);
  for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU + (i % 3) * 0.05, r = 0.45 + (i % 4) * 0.012, s = 0.075 + ((i * 7) % 5) * 0.011; g.ball(s, { at: [Math.cos(a) * r, 0.01, Math.sin(a) * r], s: [1.15, 0.8, 1], c: { y: [lip, i % 3 ? pale : lip] } }, 8); }
  for (const [x, z, s] of [[0.1, -0.6, 0.2], [-0.14, -0.56, 0.16], [0.28, -0.5, 0.13], [-0.02, -0.72, 0.13]] as const) g.ball(s, { at: [x, 0.02, z], s: [1.2, 0.85, 1], c: { y: [lip, pale] } }, 10);
  return g;
}

/** Light is drawn as gold paint that fades to nothing: by day, added light would only burn the grass white. */
function light(tris: [number, number, number, number][][], hex: string): THREE.BufferGeometry {
  const pos: number[] = [], color: number[] = [], c = new THREE.Color(hex);
  for (const [x, y, z, a] of tris.flat()) { pos.push(x, y, z); color.push(c.r, c.g, c.b, a); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(color, 4));
  return geo;
}
/** What glows under the earth before it opens: a disc that melts into the grass. */
function earthGeo(): THREE.BufferGeometry {
  const n = 28, at = (i: number, r: number, a: number): [number, number, number, number] => [Math.sin((i / n) * TAU) * r, 0, Math.cos((i / n) * TAU) * r, a];
  return light(Array.from({ length: n }, (_, i) => [[at(0, 0, 0.95), at(i, 0.5, 0.75), at(i + 1, 0.5, 0.75)], [at(i, 0.5, 0.75), at(i, 1.1, 0), at(i + 1, 1.1, 0)], [at(i, 0.5, 0.75), at(i + 1, 1.1, 0), at(i + 1, 0.5, 0.75)]]).flat(), '#FFD25A');
}
/** The light that comes out of the chest: bright at the brim, nothing at the top. */
function beamGeo(): THREE.BufferGeometry {
  const n = 28, at = (i: number, k: number): [number, number, number, number] => { const r = 0.42 + 0.42 * k; return [Math.sin((i / n) * TAU) * r, k * 1.7, Math.cos((i / n) * TAU) * r * 0.62, 0.2 * (1 - k) ** 1.5]; };
  return light(Array.from({ length: n * 4 }, (_, q) => { const i = q % n, k = Math.floor(q / n) / 4, l = k + 0.25; return [[at(i, k), at(i + 1, k), at(i, l)], [at(i, l), at(i + 1, k), at(i + 1, l)]]; }).flat(), '#FFDF9A');
}
/** A soft sun behind the treasure: round in the middle, with rays that fade outward. */
function raysGeo(): THREE.BufferGeometry {
  const n = 12, m = 32, tris: [number, number, number, number][][] = [];
  const at = (a: number, r: number, k: number, z = 0): [number, number, number, number] => [Math.sin(a) * r, Math.cos(a) * r, z, k];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, w = i % 2 ? 0.1 : 0.15, r = i % 2 ? 1.15 : 1.5; tris.push([at(a, 0.1, 0.85), at(a - w, r, 0), at(a + w, r, 0)]); }
  for (let i = 0; i < m; i++) tris.push([at(0, 0, 0.9, 0.01), at((i / m) * TAU, 0.85, 0, 0.01), at(((i + 1) / m) * TAU, 0.85, 0, 0.01)]);
  return light(tris, '#FFE28A');
}
