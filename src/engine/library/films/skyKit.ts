/**
 * What the films about the sky and the Earth are drawn with, on top of ../paperKit.ts and ../lunaria/kit.ts:
 * round worlds with a printed skin and a day and a night side (`globe`), and a memory that lets a thing go
 * smoothly from how it was on the page before to how it is now (`recall`).
 */
import * as THREE from 'three';
import { FX, softMaterial } from '../../kit/material';
import { TAU, hash01 } from '../../kit/math';
import type { Geo, V3 } from '../../kit/geo';
import { WHITE, circle } from '../paperKit';

// ───────────────────────────── moving on from the page before ─────────────────────────────

const seen = new Map<string, { t: number; at: number; v: number[] }>();
/**
 * The numbers a thing had a moment ago, to be changed in place, and how long ago that was. When it was not
 * on the stage just before (0.7 s of the real clock) they are `start`: there is nothing to come from.
 */
export function recall(key: string, t: number, start: readonly number[]): { v: number[]; dt: number } {
  const m = seen.get(key), now = performance.now();
  if (!m || now - m.at > 700) { const v = [...start]; seen.set(key, { t, at: now, v }); return { v, dt: 0 }; }
  const dt = Math.min(0.1, Math.max(0, t - m.t));
  m.t = t; m.at = now;
  return { v: m.v, dt };
}
/** Towards `to`, quick at first; never faster than `max` a second. */
export const glide = (v: number, to: number, rate: number, dt: number, max = 1e9): number => {
  const d = (to - v) * (1 - Math.exp(-rate * dt)), cap = max * dt;
  return v + Math.max(-cap, Math.min(cap, d));
};
/** At a steady pace, softly in the last bit. */
export const stride = (v: number, to: number, pace: number, dt: number): number => glide(v, to, 3.2, dt, pace);
export const num = (v: string | number | boolean | undefined, or: number): number => (typeof v === 'number' ? v : v === true ? 1 : v === false ? 0 : or);

// ───────────────────────────── round worlds ─────────────────────────────

/** Paints a world unrolled: x = longitude −180 … 180, y = latitude 90 … −90. */
export type Skin = (c: CanvasRenderingContext2D, w: number, h: number) => void;

function print(skin: Skin, w: number): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = w / 2;
  skin(cv.getContext('2d')!, w, w / 2);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; // (the skin is laid on in the shader: no seam)
  return t;
}

export interface GlobeMat extends THREE.MeshLambertMaterial { userData: { sun: THREE.Vector3; night: { value: number } } & Record<string, unknown> }

/**
 * The printed skin of a world. `sun` (in the world's own frame, see `turnTo`) says which half is lit and
 * `night` how dark the other one is (0 = not at all). `dark` prints the night side; `dusk` tints its edge.
 */
export function globe(skin: Skin, o: { w?: number; dark?: Skin; tint?: V3; dusk?: V3; glow?: number; flow?: number } = {}): GlobeMat {
  const m = softMaterial({ wrap: 0.75, rim: 0.7, selfGlow: o.glow ?? 0.3 }) as unknown as GlobeMat, base = m.onBeforeCompile;
  const sun = new THREE.Vector3(-1, 0, 0), night = { value: 0 }, w = o.w ?? 512;
  m.userData.sun = sun; m.userData.night = night;
  let day: THREE.CanvasTexture | null = null, dark: THREE.CanvasTexture | null = null;
  m.onBeforeCompile = (sh, r) => {
    base.call(m, sh, r);
    day ??= print(skin, w);
    if (o.dark) dark ??= print(o.dark, w);
    Object.assign(sh.uniforms, { uSkin: { value: day }, uDark: { value: dark ?? day }, uSun: { value: sun }, uNight: night, uTint: { value: new THREE.Vector3(...(o.tint ?? [0.16, 0.17, 0.36])) }, uDusk: { value: new THREE.Vector3(...(o.dusk ?? [0, 0, 0])) }, uFlow: { value: o.flow ?? 0 }, uTimeS: FX.uTime });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBall;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBall = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
varying vec3 vBall; uniform sampler2D uSkin; uniform sampler2D uDark; uniform vec3 uSun; uniform float uNight; uniform vec3 uTint; uniform vec3 uDusk; uniform float uFlow; uniform float uTimeS;
vec2 onBall( vec3 n ) { return vec2( atan( n.z, -n.x ) / 6.2831853, asin( clamp( n.y, -1.0, 1.0 ) ) / 3.1415927 + 0.5 ); }`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
vec3 ballN = normalize( vBall ); vec2 ballUv = onBall( ballN );
ballUv.x += uFlow * uTimeS * sin( ballUv.y * 38.0 );
diffuseColor.rgb *= texture2D( uSkin, ballUv ).rgb;`)
      .replace('#include <opaque_fragment>', /* glsl */ `{
  float d = dot( ballN, uSun ), k = smoothstep( 0.075, -0.075, d ) * uNight;
  vec3 deep = ${o.dark ? 'texture2D( uDark, ballUv ).rgb' : 'diffuseColor.rgb * uTint + uTint * 0.12'};
  outgoingLight = mix( outgoingLight * ( 1.0 + 0.16 * uNight * max( 0.0, d ) ), deep, k );
  outgoingLight += uDusk * exp( -( d * d ) / 0.012 ) * uNight;
}
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `shimu-globe-${o.dark ? 1 : 0}`;
  return m;
}

const _q = new THREE.Quaternion();
/**
 * Turns a world so that longitude `lon` looks at the reader, its axis leaning `tilt`, and tells its skin
 * where the light comes from (`sun`: a direction on the page). `yaw` turns the reader's side away.
 */
export function turnTo(ball: THREE.Object3D, lon: number, tilt: number, sun: THREE.Vector3, night: number): void {
  ball.rotation.order = 'ZYX';
  ball.rotation.set(0, (-(lon + 90) * Math.PI) / 180, -tilt);
  const m = (ball as THREE.Mesh).material as GlobeMat;
  m.userData.sun.copy(sun).normalize().applyQuaternion(_q.copy(ball.quaternion).invert());
  m.userData.night.value = night;
}

/** The white of the card round a world, turned a little up to the reader's eyes. */
export function rimCard(g: Geo, r: number, at: V3, e = 0.045, c = WHITE): void {
  g.extrude(circle(r + e), 0.014, { at: [at[0], at[1], at[2] - 0.02], rot: [-0.34, 0, 0], c, glow: 0.3 }, 0, 40);
}
/** A soft light behind something that shines (for a HALO part; props do not know where the card ends, so it stays small). */
export function shine(g: Geo, r: number, at: V3, c: string, k: number, inner = 0): void {
  const geo = new THREE.RingGeometry(Math.max(0.0001, inner), r, 40, 9), full = new THREE.Color(c);
  g.add(geo, { at, rot: [-0.3, 0, 0], c: { fn: p => { const u = (Math.hypot(p.x, p.y) - inner) / (r - inner); return full.clone().multiplyScalar(k * (1 - u) * (1 - u)); } } });
}

// ───────────────────────────── painting skins ─────────────────────────────

/** A closed, rounded outline through longitude and latitude points. */
export function land(c: CanvasRenderingContext2D, w: number, h: number, pts: readonly (readonly [number, number])[], fill: string, edge = 0, edgeC = '#FFFDF6'): void {
  const X = (lon: number): number => ((lon + 180) / 360) * w, Y = (lat: number): number => ((90 - lat) / 180) * h, n = pts.length;
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const a = pts[i]!, b = pts[(i + 1) % n]!, mx = (X(a[0]) + X(b[0])) / 2, my = (Y(a[1]) + Y(b[1])) / 2;
    if (!i) c.moveTo((X(pts[n - 1]![0]) + X(a[0])) / 2, (Y(pts[n - 1]![1]) + Y(a[1])) / 2);
    c.quadraticCurveTo(X(a[0]), Y(a[1]), mx, my);
  }
  c.closePath();
  if (edge) { c.lineJoin = 'round'; c.lineWidth = edge * 2; c.strokeStyle = edgeC; c.stroke(); }
  c.fillStyle = fill; c.fill();
}
/** A round mark on the skin, as round as it is on the world (it widens near the poles), also across the edge. */
export function spot(c: CanvasRenderingContext2D, w: number, h: number, lon: number, lat: number, r: number, fill: string, flat = 1): void {
  const y = ((90 - lat) / 180) * h, k = 1 / Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  for (const o of [-360, 0, 360]) { const x = ((lon + 180 + o) / 360) * w; c.beginPath(); c.ellipse(x, y, (r / 360) * w * k, ((r * flat) / 180) * h, 0, 0, TAU); c.fillStyle = fill; c.fill(); }
}
/** A crater: a dark bowl with a light lip. */
export function crater(c: CanvasRenderingContext2D, w: number, h: number, lon: number, lat: number, r: number, bowl: string, lip: string): void {
  spot(c, w, h, lon, lat, r * 1.16, lip); spot(c, w, h, lon, lat, r, bowl); spot(c, w, h, lon + r * 0.18, lat - r * 0.16, r * 0.76, lip === bowl ? lip : bowl);
}
/** Bands from pole to pole with wavy edges: [latitude where it starts, colour]. */
export function bands(c: CanvasRenderingContext2D, w: number, h: number, list: readonly (readonly [number, string])[], wave = 1.4): void {
  list.forEach(([lat, fill], i) => {
    c.beginPath(); c.moveTo(0, h);
    for (let x = 0; x <= w; x += 4) { const a = (x / w) * TAU; c.lineTo(x, ((90 - lat) / 180) * h + (i ? wave * (Math.sin(a * 5 + i * 2.1) + 0.6 * Math.sin(a * 11 + i * 4.7)) * (h / 180) : -2)); }
    c.lineTo(w, h); c.closePath(); c.fillStyle = fill; c.fill();
  });
}
export const wash = (c: CanvasRenderingContext2D, w: number, h: number, stops: readonly string[]): void => {
  const g = c.createLinearGradient(0, 0, 0, h); stops.forEach((s, i) => g.addColorStop(i / Math.max(1, stops.length - 1), s)); c.fillStyle = g; c.fillRect(0, 0, w, h);
};
/** Fine flecks, as on hand-made paper. */
export function flecks(c: CanvasRenderingContext2D, w: number, h: number, n: number, cs: readonly string[], seed: number, r = 1.6): void {
  for (let i = 0; i < n; i++) { const s = r * (0.4 + hash01(seed + i * 5.1)); c.globalAlpha = 0.25 + 0.4 * hash01(seed + i * 9.7); c.fillStyle = cs[i % cs.length]!; c.beginPath(); c.arc(hash01(seed + i * 3.3) * w, hash01(seed + i * 7.9) * h, s, 0, TAU); c.fill(); }
  c.globalAlpha = 1;
}
