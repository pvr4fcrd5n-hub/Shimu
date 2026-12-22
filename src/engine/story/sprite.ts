/**
 * The little lights of "El secreto del Faro": the seven colours, Lumi, and Bruma the mist. They float, they
 * squash and stretch, they have a face that feels (./face.ts) and something on their head that swings. In their
 * bubbles they are drawn by src/ui/screens/story/Faces.tsx: the same colours, the same things on their heads.
 *
 * Everything is modelled with the body's radius as 1 and scaled down to its size.
 */
import * as THREE from 'three';
import type { Feel, LightId, SparkId } from '../../data/campaign/types';
import { CAMPAIGN } from '../../data/campaign/chapters';
import { Geo, type V3 } from '../kit/geo';
import { FX, softMaterial } from '../kit/material';
import { angleDelta, clamp, damp, dampAngle, Spring, smoothstep, TAU } from '../kit/math';
import { col, darken, lighten, mix, type ColorLike } from '../kit/palette';
import { FACE_GLSL, FaceMoves } from './face';
import { Halo, type Mist } from './glow';
import { outline, OutlineK } from './outline';
import { PETAL_GLSL, petals } from './petals';

export type SpriteId = LightId | 'lumi';

/** Main colour, light, deep. */
const TONES: Record<SpriteId, [string, string, string]> = {
  ...(Object.fromEntries(CAMPAIGN.sparks.map(s => [s.id, s.colors])) as Record<SparkId, [string, string, string]>),
  ultra: CAMPAIGN.hidden.colors, bruma: ['#E6EDFA', '#FFFFFF', '#A9BBDD'], lumi: ['#FFD25E', '#FFF3BE', '#E9A93A'],
};
const CHEEK: Partial<Record<SpriteId, string>> = { rojo: '#FFB1A6', naranja: '#FF7A6B', amarillo: '#FF9C8A', verde: '#F49AA0', azul: '#FF9FCB', anil: '#C98BE0', violeta: '#FF8FC8', ultra: '#FF9BD6', bruma: '#FFB3CE', lumi: '#FF9C8A' };

export interface At { x: number; y: number; z: number }

/** How the two little hands are held, for each feeling: up (−1 … 1.4), forward, out. */
const HANDS: Record<Feel, [number, number, number]> = {
  happy: [0.05, 0.15, 0], cheer: [1.25, 0.1, 0.12], wow: [0.75, 0.35, 0.1], think: [-0.25, 0.85, -0.02], sad: [-0.75, 0.3, -0.05], shy: [-0.55, 0.95, -0.06], sleepy: [-0.5, 0.1, 0], proud: [-0.25, 0.45, 0.14],
};

/** Shared by everybody who floats: where it is, where it looks, how it bounces. */
export abstract class Sprite {
  readonly root = new THREE.Group();
  /** What squashes and tilts; its children are modelled with a radius of 1. */
  protected body = new THREE.Group();
  /** 0 = not there … 1 = there; it grows and shrinks towards `on`. */
  k = 0; on = true;
  protected mood: Feel = 'happy';
  protected face: FaceMoves;
  private squash = new Spring(0, 210, 11);
  private hop = 0; private hopV = 0;
  private yaw = 0; private tilt = 0; private lean = 0;
  private vx = 0; private vz = 0; private px = NaN; private pz = 0; private pyWas = 0;
  protected ax = 0; protected az = 0;
  protected halo: Halo; protected pool: Halo;
  protected phase = Math.random() * TAU;
  /** How much of its floating up and down is done (a sprite carried along a path holds still in it). */
  bob = 1;
  /** Bigger than itself for a moment (1 = its size). */
  big = 1;

  constructor(readonly id: SpriteId, readonly size: number, ink: ColorLike, lashes = 0, faceY = 0) {
    this.face = new FaceMoves({ ink, cheek: CHEEK[id] ?? '#FF9CC0', lashes, y: faceY });
    this.halo = new Halo(id === 'bruma' ? '#DCE8FF' : TONES[id][0]); this.pool = new Halo(id === 'bruma' ? '#CFE0FF' : TONES[id][0], true);
    this.root.add(this.body); this.root.visible = false;
  }
  /** The sheets of light that go with it (they are not scaled or turned with the body). */
  /** Its pool of light lies on the ground as the ground is there. */
  settle(ground: (x: number, z: number) => number): void {
    const q = this.pool.mesh; if (!q.visible) return;
    const { x, z } = q.position; if (Math.abs(x - this.lay.x) + Math.abs(z - this.lay.y) < 0.02) return;
    this.lay.set(x, z);
    const r = this.size * 2.6, c = ground(x, z), e = ground(x + r, z), w = ground(x - r, z), s = ground(x, z + r), n = ground(x, z - r), lx = (e - w) / (2 * r), lz = (s - n) / (2 * r);
    this.pool.lean(lx, lz, Math.min(0.22, Math.max(0, e - c - lx * r, s - c - lz * r) * 0.8));
  }
  private lay = new THREE.Vector2(99, 99);
  get lights(): THREE.Object3D[] { return [this.halo.mesh, this.pool.mesh]; }

  feel(f: Feel): void {
    if (f !== this.mood) this.jump(f === 'cheer' ? 1.5 : f === 'wow' ? 1.3 : f === 'sad' || f === 'sleepy' || f === 'shy' ? 0.35 : 0.8);
    this.mood = f; this.face.set(f);
  }
  /** It speaks: the mouth moves for a while. */
  say(seconds = 1.7): void { this.face.say(seconds); }
  /** A little jump. */
  jump(k = 1): void { this.hopV = Math.max(this.hopV, 1.7 * k); this.squash.v -= 5 * k; }
  /** Squeezed flat for an instant (landing, coming out of somewhere tight). */
  squeeze(k = 1): void { this.squash.v -= 9 * k; }

  /** Stands at a point in the air and looks towards another one, its face never quite away from the camera. */
  update(dt: number, t: number, at: At, look: { x: number; z: number }, cam: THREE.Vector3, floor: number | null = null): void {
    this.k = damp(this.k, this.on ? 1 : 0, this.on ? 8 : 12, dt);
    const seen = this.k > 0.02, r = this.root;
    r.visible = seen;
    if (Number.isNaN(this.px)) { this.px = at.x; this.pz = at.z; this.pyWas = at.y; this.yaw = Math.atan2(cam.x - at.x, cam.z - at.z); }
    // how it moves: leaning into it, and what is on its head left behind
    const ivx = dt > 0 ? (at.x - this.px) / dt : 0, ivz = dt > 0 ? (at.z - this.pz) / dt : 0, wasX = this.vx, wasZ = this.vz;
    this.vx = damp(this.vx, clamp(ivx, -9, 9), 9, dt); this.vz = damp(this.vz, clamp(ivz, -9, 9), 9, dt);
    this.ax = dt > 0 ? clamp((this.vx - wasX) / dt, -30, 30) : 0; this.az = dt > 0 ? clamp((this.vz - wasZ) / dt, -30, 30) : 0;
    const vy = dt > 0 ? clamp((at.y - this.pyWas) / dt, -8, 8) : 0;
    this.px = at.x; this.pz = at.z; this.pyWas = at.y;

    this.hopV -= 8.5 * dt; this.hop += this.hopV * dt;
    if (this.hop < 0) { if (this.hopV < -0.7) this.squash.v -= 3.4 * Math.min(1.4, -this.hopV); this.hop = 0; this.hopV = 0; }
    const sq = clamp(this.squash.step(0, dt), -0.42, 0.42) + clamp(vy * 0.03, -0.1, 0.12);

    const toCam = Math.atan2(cam.x - at.x, cam.z - at.z), away = Math.hypot(cam.x - at.x, cam.z - at.z);
    const want = toCam + clamp(angleDelta(toCam, Math.atan2(look.x - at.x, look.z - at.z)), -0.72, 0.72);
    this.yaw = dampAngle(this.yaw, want, 7, dt);
    this.tilt = damp(this.tilt, -0.5 * Math.atan2(cam.y - at.y, away) + this.nod(t), 6, dt);
    const across = this.vx * Math.cos(this.yaw) - this.vz * Math.sin(this.yaw);
    this.lean = damp(this.lean, clamp(-across * 0.09, -0.42, 0.42), 7, dt);

    const breath = Math.sin(t * 2.1 + this.phase), droop = this.mood === 'sad' ? 0.09 : this.mood === 'sleepy' ? 0.07 : 0;
    r.position.set(at.x, at.y + (breath * 0.05 - droop) * this.bob + this.hop * 0.5, at.z);
    r.rotation.set(0, this.yaw, 0);
    const s = this.size * this.k * this.big, wide = 1 - sq * 0.55 - breath * 0.012, tall = 1 + sq + breath * 0.018 - droop * 0.6;
    this.body.scale.set(s * wide, s * tall, s * wide);
    this.body.rotation.set(this.tilt, 0, this.lean + this.sway(t));
    if (!seen) { this.halo.set(1, 0); this.pool.set(1, 0); return; }
    this.face.update(dt, t);
    this.pose(dt, t);
    const night = FX.uGlow.value, beat = 1 + 0.07 * Math.sin(t * 2.7 + this.phase);
    this.halo.mesh.position.copy(r.position);
    this.halo.set(this.size * 2.7 * beat, this.k * this.shine * (0.3 + 0.55 * night), 0.35 - night * 0.3);
    if (floor !== null) this.pool.mesh.position.set(at.x, floor + 0.035, at.z);
    this.pool.set(this.size * 5.4 * beat, floor === null ? 0 : this.k * this.shine * (0.05 + 0.42 * night) * clamp(1.6 - (r.position.y - floor) * 0.45, 0, 1), 0.1);
  }
  /** How strongly it glows. */
  protected shine = 1;
  protected nod(t: number): number { return this.mood === 'shy' ? 0.16 : this.mood === 'sad' ? 0.18 : this.mood === 'sleepy' ? 0.14 + 0.06 * Math.sin(t * 1.3) : this.mood === 'proud' ? -0.16 : this.mood === 'wow' ? -0.08 : 0; }
  protected sway(t: number): number {
    const m = this.mood;
    return m === 'cheer' ? 0.14 * Math.sin(t * 8.4) : m === 'think' ? 0.12 : m === 'shy' ? 0.07 * Math.sin(t * 2.6) : m === 'sleepy' ? 0.13 * Math.sin(t * 1.1) : 0.035 * Math.sin(t * 1.7 + this.phase);
  }
  protected abstract pose(dt: number, t: number): void;

  dispose(): void {
    this.root.parent?.remove(this.root);
    this.root.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); if (!SHARED.has(o.material as THREE.Material)) (o.material as THREE.Material).dispose(); } });
    this.halo.dispose(); this.pool.dispose();
  }
}

/** What they wear on their heads and their little hands. */
const TOP_MAT = softMaterial({ wrap: 0.55, selfGlow: 0.14 }), THIN_MAT = softMaterial({ wrap: 0.55, selfGlow: 0.14, side: THREE.DoubleSide });
const SHARED = new Set<THREE.Material>([TOP_MAT, THIN_MAT]);
const NIGHT = 0.42;

// ───────────────────────── the colours, and Lumi ─────────────────────────

/** The outline of the drop of light, a bit plumper below: how wide it is at a height. */
const DROP: [number, number][] = Array.from({ length: 27 }, (_, i) => {
  const a = -Math.PI / 2 + (i / 26) * Math.PI, c = Math.max(0, Math.cos(a)), s = Math.sin(a);
  return [i === 0 || i === 26 ? 0 : Math.pow(c, s < 0 ? 0.86 : 0.97), Math.sign(s) * Math.pow(Math.abs(s), s < 0 ? 0.95 : 1) * 0.96];
});
const widthAt = (y: number): number => { for (let i = 1; i < DROP.length; i++) if (DROP[i]![1] >= y) { const a = DROP[i - 1]!, b = DROP[i]!; return a[0] + (b[0] - a[0]) * clamp((y - a[1]) / Math.max(1e-6, b[1] - a[1]), 0, 1); } return 0; };
/** The point of its front with these x and y, and which way it faces. */
function onFront(x: number, y: number, lift = 0): { at: V3; q: THREE.Quaternion } {
  const w = widthAt(y), z = Math.sqrt(Math.max(0.0025, w * w - x * x)), slope = (widthAt(y - 0.03) - widthAt(y + 0.03)) / 0.06;
  const n = new THREE.Vector3(x / w, slope, z / w).normalize();
  return { at: [x + n.x * lift, y + n.y * lift, z + n.z * lift], q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n) };
}

function drop(main: ColorLike, deep: ColorLike, light: ColorLike): Geo {
  const pts = DROP;
  return new Geo().lathe(pts, { c: { fn: p => (p.y < -0.45 ? mix(main, deep, smoothstep(-0.45, -0.98, p.y) * 0.8) : mix(main, light, smoothstep(-0.1, 1, p.y) * 0.34)) }, glow: NIGHT }, 40);
}

/** A star like a little pillow. */
function pillowStar(main: ColorLike, deep: ColorLike, light: ColorLike): Geo {
  const A = 80, R = 12, pos: number[] = [], idx: number[] = [], g = new THREE.BufferGeometry();
  const edge = (a: number): number => { const k = (Math.cos(a * 5) + 1) / 2; return 0.74 + 0.42 * Math.pow(k, 1.5) - 0.02 * Math.cos(a * 10); };
  for (const s of [1, -1]) for (let r = 0; r <= R; r++) for (let i = 0; i < A; i++) {
    const a = (i / A) * TAU, k = Math.sin((r / R) * Math.PI / 2), e = edge(a), rho = k * (1 + (e - 1) * smoothstep(0.25, 1, k));
    pos.push(Math.sin(a) * rho, Math.cos(a) * rho, s * 0.56 * Math.pow(Math.max(0, 1 - Math.pow(k, 2.2)), 0.62) * (0.55 + 0.45 * Math.min(1, e)));
  }
  const at = (s: number, r: number, i: number): number => (s * (R + 1) + r) * A + (i % A);
  for (let r = 0; r < R; r++) for (let i = 0; i < A; i++) { idx.push(at(0, r, i), at(0, r + 1, i + 1), at(0, r + 1, i), at(0, r, i), at(0, r, i + 1), at(0, r + 1, i + 1)); idx.push(at(1, r, i), at(1, r + 1, i), at(1, r + 1, i + 1), at(1, r, i), at(1, r + 1, i + 1), at(1, r, i + 1)); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // the seam and the middle are drawn twice: same place, same normal
  const P = g.getAttribute('position'), n = g.getAttribute('normal') as THREE.BufferAttribute, sum = new Map<string, THREE.Vector3>(), key = (i: number): string => `${P.getX(i).toFixed(4)},${P.getY(i).toFixed(4)},${P.getZ(i).toFixed(4)}`;
  for (let i = 0; i < P.count; i++) { const k = key(i), v = sum.get(k) ?? new THREE.Vector3(); v.add(new THREE.Vector3(n.getX(i), n.getY(i), n.getZ(i))); sum.set(k, v); }
  for (let i = 0; i < P.count; i++) { const v = sum.get(key(i))!.clone().normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return new Geo().add(g, { c: { fn: p => (p.y < -0.2 ? mix(main, deep, smoothstep(-0.2, -1.1, p.y) * 0.62) : mix(main, light, smoothstep(0, 1.1, p.y) * 0.4)) }, glow: NIGHT + 0.12 });
}

/**
 * Mother-of-pearl. The colour is not painted on: it depends on how each place is turned to the eye, like in a shell or
 * a soap bubble, and drifts very slowly. White and lavender, and in the turns a breath of mint, of pink and of gold.
 * `uFill` = how far up she is filled (a moment of the story draws her from the feet up).
 */
const PEARL_GLSL = /* glsl */ `
uniform float uFill, uDrift; float bEdge;
vec3 pearl( vec3 p, float turn ) {
  float f = turn * 1.25 + 0.2 * sin( p.y * 2.3 + uDrift * 0.42 ) + 0.16 * sin( p.x * 2.6 - uDrift * 0.31 + p.y * 1.1 ) + 0.1 * sin( uDrift * 0.23 );
  vec3 c = mix( vec3( 0.42, 0.3, 0.86 ), vec3( 0.80, 0.76, 0.92 ), smoothstep( 0.12, 0.8, turn ) );
  float m = pow( 0.5 + 0.5 * cos( 6.2832 * ( f - 0.08 ) ), 3.0 ), k = pow( 0.5 + 0.5 * cos( 6.2832 * ( f - 0.42 ) ), 3.0 ), g = pow( 0.5 + 0.5 * cos( 6.2832 * ( f - 0.72 ) ), 4.0 );
  c = mix( c, vec3( 0.40, 0.86, 0.78 ), 0.66 * m ); c = mix( c, vec3( 0.93, 0.46, 0.74 ), 0.52 * k ); c = mix( c, vec3( 0.95, 0.8, 0.44 ), 0.55 * g );
  return c;
}
`;
const PEARL = /* glsl */ `
        bEdge = vB.y - uFill - 0.05 * sin( vB.x * 5.0 + uDrift * 6.0 ) - 0.035 * sin( vB.z * 6.0 - uDrift * 5.0 );
        if ( bEdge > 0.0 ) discard;
        diffuseColor.rgb = pearl( vB, saturate( dot( normalize( vNormal ), normalize( vViewPosition ) ) ) );`;
const PEARL_EDGE = /* glsl */ `outgoingLight += vec3( 0.7, 0.55, 1.0 ) * smoothstep( -0.16, 0.0, bEdge ) * step( uFill, 1.05 );`;

/** The body's own light, its shine, its rim and its face. */
function bodyMaterial(face: FaceMoves, light: ColorLike, flatFace: boolean, shine: number, pearl: { value: number } | null = null): THREE.MeshLambertMaterial {
  const mat = softMaterial({ wrap: 0.62, rim: 0.7, selfGlow: pearl ? 0.12 : 0.17 }), soft = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    soft.call(mat, sh, r);
    if (pearl) { sh.uniforms.uFill = pearl; sh.uniforms.uDrift = FX.uTime; }
    Object.assign(sh.uniforms, face.uniforms, { uLight: { value: col(light) }, uShineK: { value: shine } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vB; uniform vec3 uLight; uniform float uShineK; float bShine;\n' + (pearl ? PEARL_GLSL : '') + FACE_GLSL)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        float bFront = smoothstep( 0.02, 0.2, vB.z );
        ${pearl ? PEARL : ''}
        // the light it carries, low in the belly
        diffuseColor.rgb = mix( diffuseColor.rgb, uLight, ${pearl ? '0.12' : '0.86'} * smoothstep( 1.0, 0.08, length( ( vB - vec3( 0.0, -0.46, 0.5 ) ) / vec3( 0.86, 0.5, 0.9 ) ) ) );
        // the shine of a wet sweet
        vec2 bs = vB.xy - vec2( -0.53, 0.5 ); bs = vec2( 0.8 * bs.x + 0.6 * bs.y, -0.6 * bs.x + 0.8 * bs.y );
        vec2 b2 = vB.xy - vec2( -0.71, 0.21 );
        bShine = bFront * uShineK * max( 0.88 * smoothstep( 1.0, 0.7, length( bs / vec2( 0.24, 0.125 ) ) ), 0.7 * smoothstep( 1.0, 0.6, length( b2 / vec2( 0.06, 0.07 ) ) ) );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 1.0 ), bShine );
        vec4 bFace = storyFace( vB.xy ${flatFace ? '* 1.04' : ''} ); bFace.a *= bFront;
        diffuseColor.rgb = mix( diffuseColor.rgb, bFace.rgb, bFace.a );`)
      .replace('#include <opaque_fragment>', /* glsl */ `{
          float bn = 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) );
          outgoingLight += uLight * ( pow( bn, 2.6 ) * ${pearl ? '0.2' : '0.42'} * ( 1.0 - bFace.a ) );
          outgoingLight = mix( outgoingLight, max( outgoingLight, vec3( 0.96 ) ), bShine * ( 1.0 - bFace.a ) );
          ${pearl ? PEARL_EDGE : ''}
        }
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `shimu-spark-2${flatFace ? 'f' : ''}${pearl ? 'p' : ''}`;
  return mat;
}

interface Topper { top?: THREE.Group; swing?: THREE.Object3D; still?: Geo }

/** What each one has on its head (or on its cheeks, or under its chin). */
function topper(id: SpriteId): Topper {
  const [main, light, deep] = TONES[id], top = new THREE.Group(), mesh = (g: Geo, m = TOP_MAT): THREE.Mesh => new THREE.Mesh(g.build(), m);
  const night = { glow: 0.3 };
  if (id === 'rojo') {
    // the leaf that nearly made him an apple
    const g = new Geo(), leaf = new Geo();
    g.taper([[0, -0.12, 0], [0.01, 0.12, 0], [0.06, 0.32, -0.02]], t => 0.07 - 0.018 * t, { c: { y: ['#6B4330', '#9A6B4F'] }, ...night }, 8, 8);
    leaf.blade([[0.02, 0.12, 0], [0.28, 0.42, 0.03], [0.68, 0.52, 0.05], [1.06, 0.3, 0.05]], t => 0.3 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.93)), 0.72), 0.035, { c: { fn: (p, n) => mix('#4DAE5F', '#A5E28C', clamp(0.35 + n.y * 0.4 + p.x * 0.2, 0, 1)) }, ...night }, 14, [0, 0.35, 1]);
    leaf.tube([[0.03, 0.135, 0.04], [0.3, 0.445, 0.075], [0.68, 0.545, 0.095], [0.96, 0.38, 0.09]], 0.015, { c: '#D3F2BE', ...night }, 12, 5);
    const l = mesh(leaf, THIN_MAT);
    top.add(mesh(g), l);
    return { top, swing: l };
  }
  if (id === 'naranja') {
    // a nightcap that slides over one side
    const g = new Geo(), pom = new Geo(), HALF = 0.17;
    const two = [{ y: ['#7462BC', '#8F7DD4'] as [string, string] }, { y: ['#B7A8EC', '#D3C9F7'] as [string, string] }];
    // (each stripe is a piece of its own: its edge stays clean)
    for (let i = 0; i < 4; i++) g.lathe(Array.from({ length: 6 }, (_, j) => { const y = 0.28 + (i + j / 5) * HALF; return [Math.max(0.001, widthAt(Math.min(0.945, y * 0.95)) + 0.09), y - 0.86] as [number, number]; }), { c: two[i % 2]!, ...night }, 48);
    const tail = new THREE.CatmullRomCurve3(([[-0.04, -0.2, -0.02], [0.05, 0.12, -0.05], [0.3, 0.36, -0.05], [0.68, 0.37, 0.03], [0.98, 0.12, 0.12], [1.08, -0.18, 0.16]] as V3[]).map(q => new THREE.Vector3(...q)));
    const wide = (t: number): number => 0.66 * Math.pow(1 - t, 0.82) + 0.085, N = 7;
    g.taper(tail.getPoints(12).map(q => q.toArray() as V3), t => wide(t) * 0.955, { c: '#9886DA', ...night }, 30, 24);
    for (let i = 0; i < N; i++) {
      const t0 = i / N, t1 = (i + 1) / N, path = Array.from({ length: 7 }, (_, j) => tail.getPointAt(t0 + ((t1 - t0) * j) / 6).toArray() as V3);
      g.taper(path, t => wide(t0 + (t1 - t0) * t), { c: two[i % 2]!, ...night }, 8, 30, false);
    }
    g.ring(0.965, 0.13, { at: [0, -0.56, 0], s: [1, 1.2, 1], c: { y: ['#E6D8C0', '#FFFDF6'] }, ...night }, 52, 14);
    pom.ball(0.19, { at: [0, -0.1, 0], c: { y: ['#EBDCC2', '#FFFFFF'] }, ...night }, 14);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, y = -0.1 + 0.16 * Math.cos(i * 1.3); pom.ball(0.075, { at: [Math.cos(a) * 0.14, y, Math.sin(a) * 0.14], c: '#FFF8EA', ...night }, 7); }
    const p = mesh(pom); p.position.set(1.09, -0.2, 0.17);
    top.add(mesh(g), p); top.rotation.order = 'YXZ'; top.userData.tilt = 0.13;
    return { top, swing: p };
  }
  if (id === 'amarillo') {
    // always dressed for the show: a crown, and a bow under the chin
    const g = new Geo(), bow = new Geo();
    g.lathe([[0.37, -0.1], [0.42, 0.06], [0.45, 0.2], [0.4, 0.2], [0.36, 0.06], [0.33, -0.1]], { c: { y: ['#E9A92C', '#FFE98A'] }, ...night }, 30);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + Math.PI / 5 * 0; const x = Math.sin(a) * 0.425, z = Math.cos(a) * 0.425; g.cone(0.17, 0.3, { at: [x, 0.33, z], s: [1, 1, 0.42], rot: [0, a, 0], c: { y: ['#FFD54A', '#FFF3B8'] }, ...night }, 12); g.ball(0.068, { at: [x * 1.02, 0.5, z * 1.02], c: i % 2 ? '#FF9CC0' : '#A8DDF5', glow: 0.6 }, 10); }
    for (const s of [-1, 1]) {
      bow.ball(1, { at: [s * 0.31, 0, 0], rot: [0, s * -0.3, s * 0.16], s: [0.29, 0.2, 0.12], c: { fn: (q, n) => mix('#C94680', '#FF8FBC', clamp(0.45 + n.y * 0.5 + (Math.abs(q.x) - 0.3), 0, 1)) }, ...night }, 16);
      bow.ball(1, { at: [s * 0.17, -0.02, 0.055], rot: [0, 0, s * 0.3], s: [0.09, 0.05, 0.075], c: '#B3326B', ...night }, 8);
    }
    bow.ball(0.115, { at: [0, 0, 0.06], c: { y: ['#E86A9E', '#FFC0D8'] }, ...night }, 12);
    const b = mesh(bow); b.position.set(0, -0.79, 0.68); b.rotation.x = 0.55;
    const c = new THREE.Group(); c.add(mesh(g)); c.position.y = 0.02; c.rotation.set(-0.1, 0, 0.12);
    top.add(c);
    return { top, swing: c, still: undefined, ...{ chin: b } } as Topper;
  }
  if (id === 'verde') {
    // a sprout that has all the time in the world
    const g = new Geo(), a = new Geo();
    g.taper([[0, -0.12, 0], [-0.015, 0.14, 0], [0.01, 0.38, 0]], t => 0.055 - 0.01 * t, { c: { y: ['#4FAE5B', '#8AD67C'] }, ...night }, 8, 8);
    const leaf = (s: number, up: number): void => { a.blade([[0, 0.36, 0], [s * 0.2, 0.52 + up, 0.03], [s * 0.46, 0.55 + up, 0.05], [s * 0.68, 0.42 + up, 0.05]], t => 0.2 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.05 + t * 0.93)), 0.7), 0.035, { c: { fn: (_p, n) => mix('#7CCB66', '#DDF7C8', clamp(0.45 + n.y * 0.45, 0, 1)) }, ...night }, 12, [0, 0.35, 1]); };
    leaf(-1, 0.05); leaf(1, -0.02);
    a.ball(0.075, { at: [0.42, 0.62, 0.1], c: { y: ['#8FD0F5', '#FFFFFF'] }, glow: 0.7 }, 10);
    const l = mesh(a, THIN_MAT);
    top.add(mesh(g), l);
    return { top, swing: l };
  }
  if (id === 'azul') {
    // a wave about to break over her head
    const g = new Geo(), d = new Geo(), path: V3[] = [[-1.0, -0.66, 0.2], [-0.93, -0.2, 0.22], [-0.56, 0.2, 0.2], [-0.02, 0.4, 0.2], [0.5, 0.4, 0.24], [0.86, 0.16, 0.3], [0.9, -0.14, 0.38], [0.66, -0.27, 0.46], [0.45, -0.12, 0.48], [0.54, 0.05, 0.46], [0.66, 0.0, 0.46]];
    g.taper(path, t => (t < 0.4 ? 0.07 + 0.27 * Math.sin((t / 0.4) * Math.PI / 2) : 0.34 * Math.pow(1 - (t - 0.4) / 0.6, 0.95) + 0.05), { c: { fn: (p, n) => mix('#2A6FC0', '#74BEF3', clamp(0.18 + n.y * 0.42 + (p.y + 0.2) * 0.26, 0, 1)) }, ...night }, 60, 20);
    // foam along the crest, down to the curl
    const foam: V3[] = [[-0.86, 0.06, 0.4], [-0.52, 0.46, 0.4], [0, 0.71, 0.38], [0.56, 0.69, 0.42], [1.02, 0.34, 0.46], [1.1, -0.12, 0.52], [0.84, -0.44, 0.6]];
    g.taper(foam, t => (0.06 + 0.032 * Math.sin(t * Math.PI * 9)) * (0.7 + 0.5 * Math.sin(t * Math.PI)), { c: { y: ['#D2EEFF', '#FFFFFF'] }, glow: 0.45 }, 52, 9);
    d.ball(0.1, { at: [1.34, 0.3, 0.3], c: { y: ['#7CC4F5', '#EAFBFF'] }, glow: 0.5 }, 10); d.ball(0.065, { at: [1.16, 0.62, 0.24], c: { y: ['#7CC4F5', '#EAFBFF'] }, glow: 0.5 }, 8);
    const w = mesh(d);
    top.add(mesh(g), w);
    return { top, swing: w };
  }
  if (id === 'anil') {
    // freckles that are stars, and a small moon of hair
    const g = new Geo(), still = new Geo();
    g.taper([[-0.1, -0.14, 0.02], [-0.02, 0.16, 0.02], [0.2, 0.34, 0.02], [0.44, 0.3, 0.02], [0.5, 0.14, 0.02]], t => 0.17 * Math.pow(1 - t, 0.75) + 0.025, { c: { y: ['#313A8F', '#7480DE'] }, ...night }, 22, 12);
    for (const [x, y, r] of [[-0.18, 0.7, 0.13], [0.3, 0.62, 0.1], [0.62, 0.42, 0.14], [-0.76, -0.38, 0.1], [-0.5, -0.62, 0.12], [0.5, -0.6, 0.13], [0.77, -0.32, 0.085], [-0.42, 0.62, 0.075]] as const) {
      const { at, q } = onFront(x, y, 0.004);
      still.star(r, 0.05, { at, q, c: '#FFF3B8', glow: 0.75 }, 4, 0.42, 0.1);
    }
    top.add(mesh(g));
    return { top, swing: undefined, still };
  }
  if (id === 'violeta') {
    // one curl, and all the drama in it
    const g = new Geo(), path: V3[] = [[1.0, -0.62, 0.12], [0.97, -0.16, 0.12], [0.66, 0.22, 0.14], [0.12, 0.38, 0.2], [-0.46, 0.3, 0.3], [-0.92, 0, 0.42], [-1.06, -0.4, 0.56], [-0.9, -0.7, 0.74], [-0.6, -0.72, 0.9], [-0.47, -0.5, 0.95], [-0.6, -0.36, 0.92], [-0.72, -0.46, 0.88]];
    g.taper(path, t => (t < 0.3 ? 0.04 + 0.27 * Math.sin((t / 0.3) * Math.PI / 2) : 0.27 * Math.pow(1 - (t - 0.3) / 0.7, 0.8) + 0.045), { c: { fn: (p, n) => mix('#5C309A', '#B98BEF', clamp(0.18 + n.y * 0.45 + n.z * 0.12 + p.y * 0.1, 0, 1)) }, ...night }, 56, 16);
    g.tube([[0.9, 0.12, 0.34], [0.54, 0.46, 0.37], [0.04, 0.6, 0.42], [-0.5, 0.5, 0.5], [-0.96, 0.18, 0.6], [-1.17, -0.24, 0.7], [-1.1, -0.58, 0.84]], 0.034, { c: '#E6CFFF', glow: 0.5 }, 30, 6);
    const c = mesh(g);
    top.add(c);
    return { top, swing: undefined };
  }
  if (id === 'ultra') {
    // a flower tilted to one side, with its secret drawing always lit (the petals: UltraSpark)
    const f = new THREE.Group(); f.position.set(0.36, 0.0, 0.3); f.rotation.set(0.82, 0, -0.4); f.scale.setScalar(0.5);
    top.add(f);
    return { top, swing: f };
  }
  if (id === 'lumi') {
    const g = new Geo();
    g.taper([[0, 0.08, 0], [-0.06, 0.26, 0], [0.02, 0.44, 0], [0.18, 0.44, 0], [0.2, 0.32, 0]], t => 0.055 - 0.02 * t, { c: { y: [deep, light] }, glow: 0.5 }, 16, 8);
    top.add(mesh(g));
    return { top };
  }
  void main;
  return {};
}

const CROWN: Partial<Record<SpriteId, number>> = { lumi: 1.06, anil: 0.93 };

export class Spark extends Sprite {
  private top: THREE.Object3D | null = null; protected swing: THREE.Object3D | null = null;
  protected hands: THREE.Mesh[] = [];
  protected skin: THREE.Mesh;
  private sx = new Spring(0, 90, 6); private sz = new Spring(0, 90, 6);
  private hx = [0, 0.15, 0];

  constructor(id: SpriteId, size = id === 'lumi' ? 0.27 : 0.25, pearl: { value: number } | null = null) {
    super(id, size, id === 'anil' || id === 'violeta' ? '#241A3A' : '#3A2A45', id === 'violeta' ? 1 : 0, id === 'naranja' ? -0.1 : id === 'violeta' ? -0.04 : 0);
    const [main, light, deep] = TONES[id], star = id === 'lumi', t = topper(id) as Topper & { chin?: THREE.Mesh };
    const g = star ? pillowStar(main, deep, light) : drop(main, deep, light);
    const m = new THREE.Mesh(g.build(), bodyMaterial(this.face, light, star, id === 'naranja' || id === 'violeta' || id === 'anil' ? 0 : 1, pearl));
    this.body.add(m); this.skin = m;
    if (t.still) this.body.add(new THREE.Mesh(t.still.build(), TOP_MAT));
    if (t.top) { this.top = t.top; t.top.position.y = CROWN[id] ?? 0.9; this.body.add(t.top); this.swing = t.swing ?? null; }
    if (t.chin) this.body.add(t.chin);
    if (!star) for (const s of [-1, 1]) {
      const h = new Geo();
      h.ball(1, { at: [s * 0.13, 0, 0.01], s: [0.215, 0.15, 0.155], c: { y: id === 'ultra' ? ['#B49CF6', '#FBF4FF'] : [mix(main, deep, 0.55), lighten(main, 0.1)] }, glow: NIGHT }, 14);
      const mesh = new THREE.Mesh(h.build(), TOP_MAT);
      this.hands.push(mesh); this.body.add(mesh);
    }
    this.shine = id === 'anil' ? 0.8 : 1;
  }

  protected pose(dt: number, t: number): void {
    // what is on its head is a little late
    const yaw = this.root.rotation.y, fx = this.ax * Math.cos(yaw) - this.az * Math.sin(yaw), fz = this.ax * Math.sin(yaw) + this.az * Math.cos(yaw);
    this.sx.v += fz * dt * 0.55; this.sz.v += fx * dt * 0.55;
    const a = this.sx.step(0, dt), b = this.sz.step(0.03 * Math.sin(t * 1.9 + this.phase), dt), sq = this.body.scale.y / Math.max(1e-3, this.body.scale.x) - 1;
    if (this.top) this.top.rotation.set(clamp(-a * 0.5, -0.35, 0.35), 0, clamp(b * 0.5, -0.35, 0.35) - ((this.top.userData.tilt as number | undefined) ?? 0));
    if (this.swing && this.id === 'ultra') this.swing.rotation.set(0.82 + clamp(-a * 0.9, -0.5, 0.5), 0, -0.4 + clamp(b * 1.1 + sq * 0.35, -0.5, 0.5) + 0.05 * Math.sin(t * 2.2 + this.phase));
    else if (this.swing) this.swing.rotation.set(clamp(-a * 0.9, -0.6, 0.6), 0, clamp(b * 1.1 + sq * 0.35, -0.6, 0.6) + (this.id === 'lumi' ? 0 : 0.05 * Math.sin(t * 2.6 + this.phase)));
    const [up, fwd, out] = HANDS[this.mood], w = this.hx;
    w[0] = damp(w[0]!, up, 9, dt); w[1] = damp(w[1]!, fwd, 9, dt); w[2] = damp(w[2]!, out, 9, dt);
    this.hands.forEach((h, i) => {
      const s = i ? 1 : -1, wave = this.mood === 'cheer' ? 0.35 * Math.sin(t * 13 + i * 2.4) : 0.09 * Math.sin(t * 2.4 + i * 2 + this.phase), one = this.mood === 'think' && i === 0 ? 0.35 : 1;
      const lift = w[0]! * one + wave, ahead = w[1]! * (this.mood === 'think' && i === 0 ? 0.3 : 1), ang = 1.45 - ahead * 0.95;
      h.position.set(s * Math.sin(ang) * (0.93 + w[2]!), -0.2 + lift * 0.32, Math.cos(ang) * 0.95);
      h.rotation.set(0, s * (ang - Math.PI / 2), s * lift * 0.75);
    });
  }
}

// ───────────────────────── Ultravioleta ─────────────────────────

/** How she can be seen: whole, only a line of light that walks round her, or not at all. */
export type Look = 'whole' | 'lines' | 'none';

export class Ultra extends Spark {
  /** How she should be seen; she gets there by herself, unless a moment draws her by hand (`byHand`, `inked`, `fill`). */
  look: Look = 'lines'; byHand = false;
  /** How much of the outline is drawn, how much of it is there, and how far up she is filled (0 … 1). */
  inked = 1; line = 0; fill = 0;
  /** Her light: 0 … 1, a little more when she speaks. */
  light = 0;
  private talk = 0; private born = false;
  private lines: THREE.Mesh; private mask: THREE.Mesh; private flower: THREE.Mesh;
  private lineU: OutlineK;
  private maskU = { uSee: { value: 0 }, uFill: { value: 0 }, uNight: FX.uGlow };
  private petalU = { uOpen: { value: 0 }, uTime: FX.uTime };

  constructor(size?: number) {
    const fill = { value: 0 };
    super('ultra', size, fill);
    this.fillU = fill; this.maskU.uFill = fill;
    // the flower: always in its own light, by day too
    this.flower = new THREE.Mesh(petals(new THREE.BufferGeometry(), false), new THREE.ShaderMaterial({
      uniforms: this.petalU,
      vertexShader: /* glsl */ `attribute float aPart; uniform float uOpen; varying vec2 vP; varying float vPart, vUp; void main() { vP = position.xz; vPart = aPart; vUp = position.y; float d = length( vP ); gl_Position = projectionMatrix * modelViewMatrix * vec4( position.x, position.y * 1.25 + 0.16 * d * d, position.z, 1.0 ); }`,
      fragmentShader: /* glsl */ `uniform float uOpen, uTime; varying vec2 vP; varying float vPart, vUp;\n${PETAL_GLSL}\nvoid main() { vec4 c = petal( vP, vPart, 4.0, uOpen, 0.0, uTime ); if ( c.a < 0.5 ) discard; gl_FragColor = vec4( c.rgb * ( 0.86 + 0.42 * vUp ), 1.0 ); }`,
    }));
    this.swing!.add(this.flower);
    // the outline turns to the eye, not with her face
    const o = outline(DROP); this.lines = o.mesh; this.lineU = o.u; this.root.add(this.lines);
    // and when she is only a line: two shy eyes, and what is left of her cheeks
    this.mask = new THREE.Mesh(this.skin.geometry, new THREE.ShaderMaterial({
      uniforms: { ...this.face.uniforms, ...this.maskU }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `varying vec3 vB; void main() { vB = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
      fragmentShader: /* glsl */ `varying vec3 vB; uniform float uSee, uFill, uNight;\n${FACE_GLSL}
        void main() {
          if ( vB.y < uFill || vB.z < 0.0 ) discard;
          vec4 c = storyFace( vB.xy );
          c.a *= max( smoothstep( -0.18, -0.155, vB.y - uAlso.w ), smoothstep( 0.34, 0.42, abs( vB.x ) ) ); // (not the mouth: she keeps it to herself)
          // a breath of light behind them, so that they are seen against anything
          float back = ( 0.3 + 0.12 * uNight ) * smoothstep( 1.0, 0.15, length( ( vB.xy - vec2( 0.0, uAlso.w + 0.02 ) ) / vec2( 0.8, 0.5 ) ) );
          float a = c.a + back * ( 1.0 - c.a );
          gl_FragColor = vec4( pow( c.rgb, vec3( 0.4545 ) ) * c.a + vec3( 0.93, 0.9, 1.0 ) * back * ( 1.0 - c.a ), a ) * uSee;
        }`,
    }));
    this.mask.renderOrder = 5; this.lines.renderOrder = 5; this.body.add(this.mask);
  }
  private fillU: { value: number };

  get talking(): boolean { return this.talk > 0; }
  override say(seconds = 1.7): void { super.say(seconds); this.talk = seconds; }
  /** As she should be seen, at once. */
  now(look: Look = this.look): void { this.look = look; this.byHand = false; this.fill = look === 'whole' ? 1 : 0; this.line = look === 'lines' ? 1 : 0; this.inked = 1; this.born = true; }

  override update(dt: number, t: number, at: At, look: { x: number; z: number }, cam: THREE.Vector3, floor: number | null = null): void {
    if (!this.born && !this.byHand) this.now();
    this.born = true;
    if (!this.byHand) {
      const step = (v: number, to: number, s: number): number => (v < to ? Math.min(to, v + dt / s) : Math.max(to, v - dt / s));
      this.fill = step(this.fill, this.look === 'whole' ? 1 : 0, 0.8); this.inked = 1;
      this.line = step(this.line, this.look === 'lines' || (this.look === 'whole' && this.fill < 1) ? 1 : 0, 0.6);
    }
    this.talk = Math.max(0, this.talk - dt);
    const f = this.fill, body = f > 0.002, faint = this.look === 'none' && !this.byHand;
    this.shine = faint ? 0 : 0.55 + 0.45 * f;
    super.update(dt, t, at, look, cam, floor);
    const beat = this.talk > 0 ? 0.5 + 0.5 * Math.sin(t * 9) : 0.5 + 0.5 * Math.sin(t * 1.9 + this.phase), night = FX.uGlow.value, seen = this.root.visible;
    this.light = this.k * (0.9 + (this.talk > 0 ? 0.1 : 0.04) * (beat * 2 - 1)) * (this.talk > 0 ? 0.72 + 0.28 * beat : 1);
    // the pearl goes up like water in a glass; the hands, and then the flower, when it gets to them
    this.fillU.value = f >= 1 ? 9 : -1.05 + 2.1 * f;
    this.skin.visible = body; this.hands.forEach(h => { h.visible = body; h.scale.setScalar(Math.max(0.001, smoothstep(0.3, 0.5, f))); });
    this.petalU.uOpen.value = clamp((f - 0.72) / 0.28, 0, 1); this.flower.visible = f > 0.72;
    this.lines.visible = this.line > 0.01 && this.inked > 0.005; this.mask.visible = this.line > 0.01 && f < 0.99;
    this.maskU.uSee.value = this.line * smoothstep(0.75, 1, this.inked);
    this.lineU.uSee.value = this.line; this.lineU.uInked.value = this.inked; this.lineU.uFill.value = body ? f * 0.75 : 0;
    if (this.lines.visible) { this.lines.rotation.set(-0.5 * Math.atan2(cam.y - at.y, Math.hypot(cam.x - at.x, cam.z - at.z)), Math.atan2(cam.x - at.x, cam.z - at.z) - this.root.rotation.y, this.body.rotation.z); this.lines.scale.copy(this.body.scale); }
    // whom nobody sees leaves only her light on the ground
    if (faint && seen) this.pool.set(this.size * (this.talk > 0 ? 4.4 + 1.5 * beat : 4.7 + 0.4 * beat), this.k * (0.85 - 0.15 * night) * (this.talk > 0 ? 0.8 + 0.4 * beat : 0.92 + 0.08 * beat), 0.95 - 0.8 * night);
    void this.halo;
  }
}

// ───────────────────────── Bruma ─────────────────────────

/** The bumps of the cloud: centre and radius. The first is where the face goes. */
const BUMPS: [number, number, number, number][] = [
  [0, -0.14, 0.1, 0.74], [-0.42, 0.5, 0, 0.46], [0.36, 0.56, -0.04, 0.49], [-0.92, -0.1, 0, 0.42], [0.95, -0.06, -0.02, 0.45], [0, 0.08, -0.52, 0.52],
  [-0.48, -0.44, 0.12, 0.42], [0.5, -0.43, 0.1, 0.42], [0, -0.52, 0, 0.42], [-0.72, 0.28, -0.28, 0.36], [0.76, 0.32, -0.26, 0.38],
];
/** How far the cloud reaches in a direction: the bumps, melted together. */
function reach(d: THREE.Vector3): number {
  let sum = 0;
  for (const [x, y, z, r] of BUMPS) { const b = d.x * x + d.y * y + d.z * z, q = b * b - (x * x + y * y + z * z) + r * r; if (q > 0) sum += Math.exp(15 * (b + Math.sqrt(q))); }
  return Math.log(sum) / 15;
}
const SHELLS = 5;

function cloudMaterial(layer: number, face?: FaceMoves): THREE.MeshLambertMaterial {
  const core = layer < 0, mat = softMaterial({ wrap: 0.62, rim: 0.35, selfGlow: 0.11, transparent: !core, depthWrite: core }), soft = mat.onBeforeCompile;
  const u = { uLayer: { value: Math.max(0, layer) } };
  mat.onBeforeCompile = (sh, r) => {
    soft.call(mat, sh, r);
    Object.assign(sh.uniforms, u, face?.uniforms ?? {});
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB; uniform float uLayer;').replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
      vB = position;
      // it is never still
      float boil = sin( position.x * 4.1 + uTime * 1.15 ) * sin( position.y * 3.7 - uTime * 0.9 ) + 0.6 * sin( position.z * 5.3 + position.x * 2.0 + uTime * 1.5 );
      transformed += objectNormal * ( boil * 0.026 * smoothstep( 0.92, 0.5, position.z ) + ${core ? (face ? '0.0' : '-0.03') : 'uLayer * 0.19'} );`);
    if (face) {
      sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nmvPosition.xyz -= normalize( mvPosition.xyz ) * 0.26 * length( modelMatrix[ 0 ].xyz );\ngl_Position = projectionMatrix * mvPosition;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vB;\n' + FACE_GLSL).replace('#include <color_fragment>', 'vec4 bFace = storyFace( vB.xy );\nbFace.a *= smoothstep( 0.1, 0.3, vB.z );\nif ( bFace.a < 0.004 ) discard;\ndiffuseColor = bFace;');
    } else if (!core) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
        varying vec3 vB; uniform float uLayer; uniform float uTime;
        float h3( vec3 p ) { return fract( sin( dot( p, vec3( 127.1, 311.7, 74.7 ) ) ) * 43758.5453 ); }
        float n3( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
          return mix( mix( mix( h3( i ), h3( i + vec3( 1, 0, 0 ) ), f.x ), mix( h3( i + vec3( 0, 1, 0 ) ), h3( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( h3( i + vec3( 0, 0, 1 ) ), h3( i + vec3( 1, 0, 1 ) ), f.x ), mix( h3( i + vec3( 0, 1, 1 ) ), h3( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }`)
        .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        vec3 cp = vB * 4.4 + vec3( uTime * 0.05, -uTime * 0.15, uTime * 0.04 );
        float cn = n3( cp ) * 0.55 + n3( cp * 2.4 ) * 0.3 + n3( cp * 5.1 ) * 0.15;
        float cf = saturate( dot( normalize( vNormal ), normalize( vViewPosition ) ) );
        diffuseColor.a *= smoothstep( uLayer * 0.5 + 0.12, uLayer * 0.5 + 0.5, cn ) * mix( 0.72, 0.3, uLayer ) * smoothstep( 0.02, 0.5, cf );
        if ( diffuseColor.a < 0.01 ) discard;`);
    }
  };
  mat.customProgramCacheKey = () => `shimu-cloud-2${core ? 'c' : ''}${face ? 'f' : ''}`;
  if (face) { mat.transparent = true; mat.depthWrite = false; }
  return mat;
}

/** Bruma: a small cloud made of layers of mist, with big shy eyes and dew hanging under her. */
export class Cloud extends Sprite {
  private dew: THREE.Mesh[] = [];
  private seeds = [0, 1, 2, 3, 4, 5].map(i => i * 1.7 + Math.random());
  /** The mist she leaves and wears belongs to the island's mist. */
  mist: Mist | null = null;
  private drip = 0.6;
  /** Happy for good: no more dew hangs under her (it looks like tears). */
  dry = false;
  private wet = 1;

  constructor(size = 0.4) {
    super('bruma', size, '#4A4468', 0, -0.04);
    const [main, light, deep] = TONES.bruma;
    const s = new THREE.SphereGeometry(1, 60, 42), P = s.getAttribute('position') as THREE.BufferAttribute, v = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).normalize(); const r = reach(v); P.setXYZ(i, v.x * r, v.y * r * (v.y < 0 ? 0.86 : 1), v.z * r); }
    s.computeVertexNormals();
    // (the seam of the sphere and its poles)
    const N = s.getAttribute('normal') as THREE.BufferAttribute, W = 61, H = 43;
    for (let y = 0; y < H; y++) { const a = y * W, b = a + W - 1; v.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); }
    for (const y of [0, H - 1]) for (let x = 0; x < W; x++) N.setXYZ(y * W + x, 0, y === 0 ? 1 : -1, 0);
    // darker where two bumps meet: how much lower than its neighbours a place lies
    const dir = new THREE.Vector3(), side = new THREE.Vector3(), up3 = new THREE.Vector3(), near = new THREE.Vector3();
    const fold = (p: THREE.Vector3): number => {
      dir.copy(p).setY(p.y < 0 ? p.y / 0.86 : p.y).normalize(); side.set(dir.z, 0, -dir.x); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize(); up3.crossVectors(dir, side);
      let sum = 0; for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; near.copy(dir).addScaledVector(side, Math.cos(a) * 0.3).addScaledVector(up3, Math.sin(a) * 0.3).normalize(); sum += reach(near); }
      return smoothstep(0.0, 0.085, sum / 8 - reach(dir));
    };
    const paint = { fn: (p: THREE.Vector3, n: THREE.Vector3) => { const up = clamp(n.y * 0.5 + 0.5 + p.y * 0.12, 0, 1); return mix(up < 0.55 ? mix(deep, main, smoothstep(0.05, 0.55, up)) : mix(main, light, smoothstep(0.55, 0.95, up)), '#B4BEEA', fold(p) * 0.62); } };
    const build = (): THREE.BufferGeometry => new Geo().add(s.clone(), { c: paint, glow: 0.34 }).build();
    const geo = build();
    this.body.add(new THREE.Mesh(geo, cloudMaterial(-1)));
    for (let i = 0; i < SHELLS; i++) { const m = new THREE.Mesh(geo, cloudMaterial((i + 0.4) / SHELLS)); m.renderOrder = 3 + i * 0.01; this.body.add(m); }
    const f = new THREE.Mesh(geo, cloudMaterial(-1, this.face)); f.renderOrder = 3.5; this.body.add(f);
    const d = new Geo();
    d.turned([[0.001, -0.105], [0.055, -0.088], [0.088, -0.03], [0.074, 0.04], [0.036, 0.115], [0.001, 0.2]], { c: { y: ['#8CC8F2', '#F4FCFF'] }, glow: 0.5 }, 18, 5);
    d.ball(0.022, { at: [-0.032, 0.012, 0.068], c: '#FFFFFF', glow: 0.8 }, 6);
    const dg = d.build();
    for (const [x, z, k] of [[-0.42, 0.24, 0.9], [0.04, 0.34, 1.15], [0.46, 0.2, 0.8]] as const) { const m = new THREE.Mesh(dg, TOP_MAT); m.position.set(x, -1.02, z); m.scale.setScalar(k); m.userData.x = x; m.userData.k = k; this.dew.push(m); this.body.add(m); }
    this.shine = 0.55;
  }

  protected pose(dt: number, t: number): void {
    this.wet = damp(this.wet, this.dry ? 0 : 1, 2.5, dt);
    this.dew.forEach((d, i) => { d.visible = this.wet > 0.03; d.scale.setScalar((d.userData.k as number) * this.wet); d.position.y = -1.0 - 0.05 * Math.sin(t * 2.4 + i * 1.9); d.rotation.z = 0.12 * Math.sin(t * 1.8 + i); });
    const m = this.mist, p = this.root.position, s = this.size * this.k;
    if (!m) return;
    // a few soft wisps round her, slowly turning
    this.seeds.forEach((q, i) => {
      const a = t * 0.35 + (i / this.seeds.length) * TAU, r = s * (1.12 + 0.12 * Math.sin(t * 0.9 + q));
      m.hold(p.x + Math.cos(a) * r, p.y + s * (-0.28 + 0.34 * Math.sin(t * 0.6 + q * 3)), p.z + Math.sin(a) * r * 0.7 - s * 0.2, s * (0.62 + 0.14 * Math.sin(t * 0.8 + q * 2)), 0.32 * this.k, q);
    });
    if (this.mood === 'sad' && !this.dry) {
      this.drip -= dt;
      if (this.drip <= 0) { this.drip = 0.5 + Math.random() * 0.5; m.add(p.x + (Math.random() - 0.5) * s, p.y - s, p.z + s * 0.3, { size: 0.05, grow: 0.1, vy: -0.9, a: 0.6, life: 0.8 }); }
    }
  }
}

export const makeSprite = (id: SpriteId, size?: number): Sprite => (id === 'bruma' ? new Cloud(size) : id === 'ultra' ? new Ultra(size) : new Spark(id, size));
void darken;
