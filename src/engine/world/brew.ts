/**
 * Brewing at Mora's cauldron ('brew' mode), right there in her clearing: the player walks round to one
 * side of the pot (Mora stands at the other), the finds fly in, the spoon follows the finger, the brew
 * takes the recipe's colours and the bottle rises out of it.
 *
 * It only draws. The rules, the counting and the timing live in the potions screen
 * (src/ui/screens/Potions.tsx), which says what happens next through `cue`; every cue is safe at any
 * time and in any order. Angles go like (sin a, cos a) on (x, z): growing = to the left (seen from above).
 */
import * as THREE from 'three';
import type { ItemId } from '../../core/types';
import { itemColors, itemModel } from '../../data';
import type { BrewCue } from '../api';
import { Geo, type V3 } from '../kit/geo';
import { MAT, softMaterial } from '../kit/material';
import { TAU, clamp01, damp, easeOutBack, lerp } from '../kit/math';
import { buildModel, modelObject } from '../models';
import { FLAMES, POT, bottle, cauldronHearth, cauldronPot, flame, flicker, foam, spoon, type BottleKind } from '../models/potionKit';
import type { Actor } from './actor';
import type { Particles } from './fx';
import { modelBounds, type Island, type PropInst, type SpotInst } from './island';

/** The brew's surface above the ground, and the brew before anything goes in: clear water. */
const TOP = POT.y + 0.1, WATER: [string, string] = ['#8CC7DE', '#E4F7FB'];
/** Where the player stands, seen from the pot's middle (Mora's own place is the mirror of it). */
const SIDE: [number, number] = [1.34, -0.5];
/** How long a find flies, and how long it floats before the brew takes it (s). */
const FLY = 0.62, SINK = 0.5;
/** The bottle's rise (s) and its size next to the one in the Mochila. */
const RISE = 1.5, BOTTLE = 2.05;

const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const _v = new THREE.Vector3(), _b = new THREE.Vector3();

const VERT = /* glsl */ `
varying vec2 vP;
uniform float uDip;
uniform float uAng;
void main() {
  vP = position.xz;
  float r2 = dot( vP, vP );
  vec3 p = position;
  p.y -= uDip * ( 1.0 - r2 ) * ( 1.0 - r2 );
  // the brew leans against the pot on the side the spoon pushes it
  p.y += uDip * 0.35 * r2 * sin( atan( vP.x, vP.y ) - uAng );
  gl_Position = projectionMatrix * modelViewMatrix * vec4( p, 1.0 );
}
`;
const FRAG = /* glsl */ `
varying vec2 vP;
uniform vec3 uDeep;
uniform vec3 uLight;
uniform vec3 uSpark;
uniform float uAng;
uniform float uTwist;
uniform float uTime;
uniform float uPower;
float hash( vec2 p ) { return fract( sin( dot( p, vec2( 41.3, 289.1 ) ) ) * 43758.5453 ); }
void main() {
  float r = length( vP );
  float a = atan( vP.x, vP.y );
  float ph = a - uAng + r * uTwist;
  float s = sin( ph * 2.0 ) * 0.62 + sin( ph * 3.0 + 1.3 + r * 2.0 ) * 0.38;
  vec3 c = mix( uDeep, uLight, 0.1 + 0.72 * smoothstep( -0.3, 0.7, s ) );
  c = mix( c, mix( uLight, vec3( 1.0 ), 0.35 ), smoothstep( 0.55, 0.0, r ) * ( 0.2 + 0.6 * uPower ) );
  c *= 1.0 - 0.3 * smoothstep( 0.74, 1.0, r );
  // sparks carried round by the swirl
  vec2 q = vec2( ( a - uAng + r * uTwist * 0.5 ) * 1.909859, r * 5.0 );
  vec2 cell = floor( q );
  vec2 id = vec2( mod( cell.x, 12.0 ), cell.y );
  float h = hash( id );
  float d = length( fract( q ) - 0.5 - ( vec2( hash( id + 3.1 ), hash( id + 7.7 ) ) - 0.5 ) * 0.55 );
  c += uSpark * smoothstep( 0.17, 0.03, d ) * step( 0.78 - 0.5 * uPower, h ) * ( 0.45 + 0.55 * sin( uTime * ( 2.0 + h * 4.0 ) + h * 40.0 ) );
  gl_FragColor = vec4( c, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** Three arrows on a ring, pointing to the left (growing angle), radius 1. */
function arrows(): THREE.BufferGeometry {
  const g = new Geo();
  for (let i = 0; i < 3; i++) {
    const a0 = (i / 3) * TAU, at = (a: number): V3 => [Math.sin(a), 0, Math.cos(a)];
    const pts: V3[] = Array.from({ length: 9 }, (_, k) => at(a0 + (k / 8) * 1.25));
    g.taper(pts, t => 0.028 + 0.034 * t, { c: '#FFFFFF', glow: 1 }, 18, 8);
    const e = a0 + 1.25, [x, , z] = at(e + 0.09);
    g.cone(0.15, 0.27, { at: [x, 0, z], rot: [Math.PI / 2, 0, -(e + 0.09 + Math.PI / 2)], s: [1, 1, 0.42], c: '#FFFFFF', glow: 1 }, 14);
  }
  return g.build();
}

/** A soft star of light behind the finished bottle. */
function rays(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [];
  const N = 12;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU, w = i % 2 ? 0.1 : 0.17, l = i % 2 ? 0.8 : 1.1;
    pos.push(0, 0, 0, Math.sin(a - w) * l, Math.cos(a - w) * l, 0, Math.sin(a + w) * l, Math.cos(a + w) * l, 0);
    col.push(1, 1, 1, 0.9, 1, 1, 1, 0, 1, 1, 1, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  return g;
}

interface Flight { obj: THREE.Object3D; from: THREE.Vector3; to: THREE.Vector3; t: number; h: number; s0: number; s1: number; in: boolean; yaw: number }
interface Ripple { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; t: number }

export class BrewScene {
  readonly group = new THREE.Group();
  private built = false;
  private prop: PropInst | null = null;
  private isl: Island | null = null;
  private spot: SpotInst | null = null;
  private actor: Actor | null = null;
  private mora: Actor | null = null;

  private pot = new THREE.Group();
  private u = {
    uDeep: { value: new THREE.Color() }, uLight: { value: new THREE.Color() }, uSpark: { value: new THREE.Color('#FFFFFF') },
    uAng: { value: 0 }, uTwist: { value: 3 }, uTime: { value: 0 }, uPower: { value: 0 }, uDip: { value: 0 },
  };
  private foamMat = softMaterial({ wrap: 0.6, selfGlow: 0.35 });
  private bubMat = softMaterial({ wrap: 0.6, selfGlow: 0.7 });
  private spoon!: THREE.Mesh;
  private flames: THREE.Mesh[] = [];
  private bubbles: { m: THREE.Mesh; t: number; life: number; r: number; a: number; s: number }[] = [];
  private ring!: THREE.Mesh; private ringK = 0; private ringA = 0;
  private ripples: Ripple[] = [];
  private flights: Flight[] = [];

  private colors: [string, string, string] = ['#74C98A', '#CFF3D8', '#FFFFFF'];
  private kind: BottleKind = 0;
  private drops = 1; private fell = 0;
  private mixK = 0; private mixTo = 0; private flash = 0; private power = 0; private powerTo = 0;
  /** The spoon: its angle, how fast the brew turns with it, turns still to make on its own (rad). */
  private spA = 0.6; private spin = 0.9; private auto = 0; private finger = 0;
  private stirring: 0 | 1 | -1 = 0;
  private idleSpin = true;
  private wob = 0; private wobV = 0;
  private sparkT = 0;
  private bottleObj: THREE.Mesh | null = null; private rayMesh!: THREE.Mesh; private rayMat!: THREE.MeshBasicMaterial;
  private showT = -1;

  constructor(private particles: Particles) { this.group.visible = false; }

  get active(): boolean { return !!this.prop; }
  /** What everybody looks at: a point over the brew, a little to the front so that faces turn to the camera. */
  get focus(): THREE.Vector3 { return _b.set(this.group.position.x, this.group.position.y + (this.showT >= 0 ? 1.8 : 1.05), this.group.position.z + 0.55); }

  private build(): void {
    if (this.built) return;
    this.built = true;
    const add = (g: Geo, mat: THREE.Material, cast = true, parent: THREE.Object3D = this.group): THREE.Mesh => {
      const m = new THREE.Mesh(g.build(), mat);
      m.castShadow = cast; m.receiveShadow = mat === MAT.solid;
      parent.add(m);
      return m;
    };
    add(cauldronHearth(), MAT.solid);
    this.group.add(this.pot);
    this.pot.position.y = 0.1;
    add(cauldronPot(), MAT.solid, true, this.pot);
    const face = new THREE.Mesh(
      new THREE.RingGeometry(0.0001, 1, 48, 14).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG }),
    );
    face.scale.set(POT.r, 1, POT.r); face.position.y = POT.y;
    this.pot.add(face);
    add(foam(POT.r, '#FFFFFF'), this.foamMat, false, this.pot).position.y = POT.y;
    this.spoon = add(spoon(1.25), MAT.solid, true, this.pot);
    this.flames = FLAMES.map(f => add(flame(f), MAT.lit, false));
    const bub = new Geo(); bub.ball(1, { c: '#FFFFFF' }, 12);
    const bg = bub.build();
    for (let i = 0; i < 9; i++) {
      const m = new THREE.Mesh(bg, this.bubMat);
      this.pot.add(m);
      this.bubbles.push({ m, t: -i * 0.23, life: 1, r: 0, a: 0, s: 0.05 });
    }
    this.ring = new THREE.Mesh(arrows(), MAT.lit);
    this.ring.visible = false;
    this.group.add(this.ring);
    const rg = new THREE.RingGeometry(0.82, 1, 36).rotateX(-Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0, depthWrite: false });
      const mesh = new THREE.Mesh(rg, mat);
      mesh.visible = false;
      this.pot.add(mesh);
      this.ripples.push({ mesh, mat, t: 9 });
    }
    this.rayMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    this.rayMesh = new THREE.Mesh(rays(), this.rayMat);
    this.rayMesh.visible = false;
    this.group.add(this.rayMesh);
  }

  /** Take over the spot's cauldron. The player walks round to their side of it. */
  enter(spot: SpotInst, isl: Island, player: Actor, mora: Actor | null): void {
    if (!spot.prop) return;
    // the mode is set again whenever the screen's covered area changes: the brew goes on as it was
    if (this.prop === spot.prop && this.actor === player) return;
    this.build();
    if (this.prop) this.exit();
    const p = (this.prop = spot.prop);
    this.spot = spot; this.isl = isl; this.actor = player; this.mora = mora;
    this.group.position.set(p.x, p.y, p.z);
    this.group.rotation.y = p.def.rot ?? 0;
    if (p.obj) p.obj.visible = false;
    this.group.visible = true;
    this.rest();
    this.fell = 0; this.mixK = this.mixTo = 1;
    this.u.uSpark.value.set(this.colors[2]);
    player.critter.stop();
    const gx = p.x + SIDE[0], gz = p.z + SIDE[1];
    const path = isl.nav.path(player.x, player.z, gx, gz);
    if (path?.length) player.follow(path, 3.4);
  }

  /** The clearing's own cauldron again; the player comes back round to the front of it. */
  exit(): void {
    if (!this.prop) return;
    if (this.prop.obj) this.prop.obj.visible = !this.prop.hidden;
    this.group.visible = false;
    for (const f of this.flights) this.drop(f);
    this.flights.length = 0;
    this.clearBottle();
    const a = this.actor, s = this.spot, isl = this.isl;
    if (a && s && isl) {
      const path = isl.nav.path(a.x, a.z, s.x, s.z);
      if (path?.length) a.follow(path, 4.2);
    }
    this.prop = null; this.spot = null; this.actor = null; this.mora = null; this.isl = null;
  }

  private drop(f: Flight): void {
    f.obj.parent?.remove(f.obj);
    f.obj.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); });
  }

  private clearBottle(): void {
    if (this.bottleObj) { this.group.remove(this.bottleObj); this.bottleObj.geometry.dispose(); this.bottleObj = null; }
    this.showT = -1;
    if (this.built) this.rayMesh.visible = false;
  }

  private rest(): void {
    this.stirring = 0; this.auto = 0; this.idleSpin = true; this.powerTo = 0.15;
    this.clearBottle();
  }

  cue(c: BrewCue): void {
    if (!this.prop) return;
    switch (c.op) {
      case 'start':
        this.rest();
        this.colors = c.colors; this.kind = c.kind; this.drops = Math.max(1, c.drops); this.fell = 0;
        this.mixTo = 0; this.powerTo = 0.05;
        this.u.uSpark.value.set(c.colors[2]);
        this.particles.bubbles(this.group.position.x, this.group.position.y + TOP, this.group.position.z, 4, 0.3);
        break;
      case 'drop': this.throwIn(c.item, c.from); break;
      case 'stir':
        this.stirring = c.dir === 'right' ? -1 : c.dir === 'left' ? 1 : 0;
        this.idleSpin = !this.stirring;
        this.auto = 0;
        this.powerTo = this.stirring ? 0.3 : this.powerTo;
        break;
      case 'turn': this.auto -= c.by * TAU; break;
      case 'power': this.powerTo = clamp01(c.to); break;
      case 'word':
        this.stirring = 0; this.idleSpin = true; this.powerTo = 1; this.flash = 1; this.spin *= 1.5;
        this.wobV += 2.2;
        this.ripple(0, 0);
        this.particles.sparkle(this.group.position.x, this.group.position.y + TOP + 0.2, this.group.position.z, 18, this.colors[2]);
        break;
      case 'finish': this.showBottle(); break;
      case 'idle': this.rest(); break;
    }
  }

  private from = new THREE.Vector3();
  /** Where a throw starts when it comes from a chip on the screen (the world works it out from the tap). */
  setHand(p: THREE.Vector3 | null): void { if (p) this.from.copy(p); }

  private throwIn(item: ItemId, screen?: { x: number; y: number }): void {
    const model = itemModel(item);
    if (!model) { this.land(0, 0); return; }
    const m = buildModel(model, Object.fromEntries((itemColors(item) ?? []).map((c, i) => ['c' + i, c])));
    const b = modelBounds(m), h = Math.max(0.05, b.max.y - b.min.y, b.max.x - b.min.x);
    const obj = modelObject(m);
    this.group.add(obj);
    const a = rand(0, TAU), r = rand(0.05, 0.26);
    const inv = this.group.rotation.y;
    const from = screen ? this.from.clone().sub(this.group.position).applyAxisAngle(_v.set(0, 1, 0), -inv) : new THREE.Vector3(rand(-0.2, 0.2), 1.2, 1.7);
    this.flights.push({ obj, from, to: new THREE.Vector3(Math.sin(a) * r, TOP, Math.cos(a) * r), t: 0, h: 0.75, s0: 0.42 / h, s1: 0.36 / h, in: false, yaw: rand(0, TAU) });
  }

  private ripple(x: number, z: number): void {
    const r = this.ripples.reduce((a, b) => (b.t > a.t ? b : a));
    r.t = 0; r.mesh.position.set(x, POT.y + 0.012, z);
  }

  private land(x: number, z: number): void {
    this.fell++;
    this.mixTo = Math.min(1, this.fell / this.drops);
    this.flash = 0.8; this.wobV += 2.6;
    this.ripple(x * 0.5, z * 0.5);
    const g = this.group.position, c = this.colors;
    this.particles.crumbs(g.x + x, g.y + TOP + 0.04, g.z + z, 8, c[1]);
    this.particles.crumbs(g.x + x, g.y + TOP + 0.04, g.z + z, 4, '#FFFFFF');
    this.particles.sparkle(g.x + x, g.y + TOP + 0.12, g.z + z, 5, c[2]);
    for (const q of this.bubbles) if (q.t > 0.4) q.t = -rand(0, 0.25);
  }

  private showBottle(): void {
    this.clearBottle();
    this.mixTo = 1; this.powerTo = 1; this.flash = 1; this.stirring = 0; this.idleSpin = true;
    const m = new THREE.Mesh(bottle(this.kind, this.colors, { glow: 0.9 }).build(), softMaterial({ wrap: 0.5, selfGlow: 0.18 }));
    m.castShadow = true;
    this.bottleObj = m;
    this.group.add(m);
    this.showT = 0;
    this.rayMat.color.set(this.colors[1]);
    this.actor?.critter.play('cheer'); this.mora?.critter.play('cheer');
  }

  /** Can the finger stir now? */
  get canStir(): boolean { return this.stirring !== 0; }

  /** The angle around the pot of a point on the screen (its ray), or null too near the middle to tell. */
  angleAt(ray: THREE.Ray): number | null {
    const y = this.group.position.y + TOP;
    if (Math.abs(ray.direction.y) < 1e-3) return null;
    const k = (y - ray.origin.y) / ray.direction.y;
    if (k <= 0) return null;
    const x = ray.origin.x + ray.direction.x * k - this.group.position.x, z = ray.origin.z + ray.direction.z * k - this.group.position.z;
    return Math.hypot(x, z) < 0.12 ? null : Math.atan2(x, z);
  }

  /** The finger moved the spoon by `da` rad (the engine reports the same to the screen as turns). */
  push(da: number): void { if (this.stirring) this.finger += da; }

  update(dt: number, t: number): void {
    if (!this.prop) return;
    const u = this.u, a = this.actor;
    // the player faces the pot once they are at their side of it
    if (a && !a.walking) { const f = this.focus; a.face(f.x, f.z); a.critter.lookAt(f); }

    // the spoon and the swirl
    let step = 0;
    if (this.finger) { step = this.finger; this.finger = 0; }
    else if (this.auto) { step = Math.sign(this.auto) * Math.min(Math.abs(this.auto), 7.5 * dt); this.auto -= step; if (Math.abs(this.auto) < 1e-4) this.auto = 0; }
    else if (this.idleSpin) step = (this.showT >= 0 ? 0.5 : 0.95) * dt;
    this.spA += step;
    const want = Math.max(-9, Math.min(9, step / Math.max(dt, 1e-3)));
    this.spin = damp(this.spin, want, Math.abs(want) > Math.abs(this.spin) ? 6 : 1.1, dt);
    u.uAng.value = (u.uAng.value + this.spin * dt * 0.8) % (TAU * 60);
    u.uTwist.value = damp(u.uTwist.value, Math.sign(this.spin || 1) * (2.6 + Math.min(4.2, Math.abs(this.spin) * 0.75)), 2.4, dt);
    u.uDip.value = damp(u.uDip.value, Math.min(0.15, Math.abs(this.spin) * 0.024), 4, dt);
    u.uTime.value = t;
    const sa = this.spA - this.group.rotation.y;
    this.spoon.position.set(Math.sin(sa) * 0.27, POT.y - 0.2, Math.cos(sa) * 0.27);
    this.spoon.rotation.set(Math.cos(sa) * 0.34, 0, -Math.sin(sa) * 0.34);
    this.spoon.visible = this.showT < 0 || this.showT > RISE;

    // colour: from clear water to the recipe's own
    this.mixK = damp(this.mixK, this.mixTo, 5, dt);
    this.flash = Math.max(0, this.flash - dt * 1.7);
    this.power = damp(this.power, this.powerTo, 3, dt);
    const k = this.mixK, col = _c1;
    u.uDeep.value.set(WATER[0]).lerp(col.set(this.colors[0]), k);
    u.uLight.value.set(WATER[1]).lerp(col.set(this.colors[1]), k);
    u.uPower.value = clamp01(this.power + this.flash * 0.6);
    this.foamMat.color.set(WATER[1]).lerp(col.set(this.colors[1]), k * 0.85).lerp(col.set('#FFFFFF'), 0.25);
    this.bubMat.color.copy(this.foamMat.color);

    // the pot hops when something falls in
    this.wobV += (-this.wob * 190 - this.wobV * 9) * dt;
    this.wob += this.wobV * dt;
    const w = Math.max(-0.12, Math.min(0.12, this.wob));
    this.pot.scale.set(1 + w * 0.5, 1 - w, 1 + w * 0.5);
    this.flames.forEach((f, i) => flicker(f, i, t, 1 + this.power * 0.35));

    for (const b of this.bubbles) {
      b.t += dt * (1 + this.power * 0.8);
      if (b.t < 0) { b.m.visible = false; continue; }
      if (b.t >= b.life) {
        b.t = b.t < 9 && b.life !== 1 ? -rand(0.05, 0.7) * (1.2 - this.power * 0.8) : 0;
        b.life = rand(0.9, 1.7); b.a = rand(0, TAU); b.r = Math.sqrt(Math.random()) * 0.44; b.s = rand(0.03, 0.075);
        if (b.t < 0) { b.m.visible = false; continue; }
      }
      const q = b.t / b.life, up = Math.max(0, q - 0.62) * (0.5 + this.power * 0.9);
      b.m.visible = true;
      b.m.position.set(Math.sin(b.a) * b.r, POT.y - u.uDip.value * (1 - (b.r / POT.r) ** 2) ** 2 + up, Math.cos(b.a) * b.r);
      b.m.scale.setScalar(b.s * Math.min(1, q * 2.4) * (q > 0.93 ? 1.35 : 1));
    }

    for (const r of this.ripples) {
      r.t += dt;
      const q = r.t / 0.8;
      r.mesh.visible = q < 1;
      if (q >= 1) continue;
      const s = lerp(0.08, POT.r * 0.92, 1 - (1 - q) ** 2);
      r.mesh.scale.set(s, 1, s);
      r.mat.opacity = 0.75 * (1 - q);
    }

    for (let i = this.flights.length - 1; i >= 0; i--) {
      const f = this.flights[i]!;
      f.t += dt;
      if (f.t < FLY) {
        const q = f.t / FLY;
        f.obj.position.lerpVectors(f.from, f.to, q);
        f.obj.position.y += Math.sin(q * Math.PI) * f.h;
        f.obj.rotation.set(q * 3.2, f.yaw + q * 5, 0);
        f.obj.scale.setScalar(lerp(f.s0, f.s1, q) * Math.min(1, 0.4 + q * 3));
        continue;
      }
      if (!f.in) { f.in = true; this.land(f.to.x, f.to.z); }
      // it bobs once and the brew takes it
      const q = (f.t - FLY) / SINK;
      if (q >= 1) { this.drop(f); this.flights.splice(i, 1); continue; }
      f.obj.position.set(f.to.x, TOP - 0.04 + Math.sin(q * Math.PI * 1.3) * 0.06 - q * q * 0.3, f.to.z);
      f.obj.scale.setScalar(f.s1 * (1 - q * q * 0.85));
      f.obj.rotation.y += dt * 4;
    }

    // which way to stir
    const show = this.stirring !== 0 && Math.abs(this.spin) < 2.4;
    this.ringK = damp(this.ringK, show ? 1 : 0, show ? 5 : 8, dt);
    this.ring.visible = this.ringK > 0.02;
    if (this.ring.visible) {
      if (this.stirring) this.ring.scale.set(this.stirring, 1, 1); // the arrows point left; mirrored they point right
      this.ringA += dt * 1.3;
      this.ring.rotation.y = this.ringA * (this.ring.scale.x > 0 ? 1 : -1) - this.group.rotation.y;
      const s = (1.02 + Math.sin(t * 3.4) * 0.02) * easeOutBack(clamp01(this.ringK));
      this.ring.scale.set(Math.sign(this.ring.scale.x) * s, 1, s);
      this.ring.position.y = TOP + 0.24;
    }

    // the bottle
    if (this.showT >= 0 && this.bottleObj) {
      this.showT += dt;
      const q = clamp01(this.showT / RISE), e = 1 - (1 - q) ** 3;
      const y = lerp(TOP - 0.62, TOP + 0.52, e) + (q >= 1 ? Math.sin((this.showT - RISE) * 1.9) * 0.045 : 0);
      this.bottleObj.position.set(0, y, 0);
      this.bottleObj.scale.setScalar(BOTTLE * (0.55 + 0.45 * easeOutBack(q)));
      this.bottleObj.rotation.set(0, (1 - e) * 9 + Math.sin(t * 0.9) * 0.4 - this.group.rotation.y, 0);
      this.rayMesh.visible = q > 0.35;
      this.rayMesh.position.set(0, y + 0.42, -0.35);
      this.rayMat.opacity = clamp01((q - 0.35) / 0.4) * 0.85;
      this.sparkT -= dt;
      if (this.sparkT <= 0) {
        this.sparkT = q < 1 ? 0.07 : 0.42;
        const g = this.group.position, an = rand(0, TAU);
        this.particles.sparkle(g.x + Math.sin(an) * 0.32, g.y + y + rand(0, 0.7), g.z + Math.cos(an) * 0.32, q < 1 ? 3 : 1, Math.random() < 0.5 ? this.colors[2] : '#FFFFFF');
      }
    }
  }

  /** The light behind the bottle turns to the camera. */
  billboard(cam: THREE.Camera, t: number): void {
    if (!this.prop || !this.rayMesh.visible) return;
    this.rayMesh.quaternion.copy(this.group.quaternion).invert().multiply(cam.quaternion);
    this.rayMesh.rotateZ(t * 0.25);
    this.rayMesh.scale.setScalar(1.25 + Math.sin(t * 2.2) * 0.04);
  }

  /** Where the camera looks and how much must fit: the pot with both of them, the bottle once it rises. */
  view(portrait: boolean): { x: number; y: number; z: number; yaw: number; pitch: number; across: number; tall: number } {
    const g = this.group.position, show = this.showT >= 0;
    if (show) return { x: g.x, y: g.y + 1.28, z: g.z, yaw: 0, pitch: 0.4, across: portrait ? 3.5 : 4.2, tall: 2.9 };
    return { x: g.x, y: g.y + 0.82, z: g.z - 0.05, yaw: 0, pitch: portrait ? 0.8 : 0.74, across: portrait ? 3.6 : 4.4, tall: 2.75 };
  }

  /** Mora turns to the pot while somebody brews. True = her usual manners (facing the player) can wait. */
  watch(m: Actor, dt: number): boolean {
    if (!this.prop || m !== this.mora) return false;
    const f = this.focus;
    m.face(f.x, f.z);
    m.critter.lookAt(f);
    m.critter.happy = damp(m.critter.happy, 1, 3, dt);
    return true;
  }
}
const _c1 = new THREE.Color();
