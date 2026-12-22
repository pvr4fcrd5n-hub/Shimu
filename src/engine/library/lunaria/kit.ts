/** Cutting tools and materials of the Cuentos de Lunaria, on top of ../paperKit.ts. */
import * as THREE from 'three';
import type { Geo, V3 } from '../../kit/geo';
import { FX, softMaterial } from '../../kit/material';
import { TAU, hash01, lerp, smoothstep } from '../../kit/math';
import { col, lighten, mix, shade, type ColorLike } from '../../kit/palette';
import { EDGE, WHITE, circle, sticker, type PageFormat } from '../paperKit';

// ───────────────────────────── materials ─────────────────────────────

/** Adds a last step to the soft material's fragment shader (its own program). */
function finish(m: THREE.MeshLambertMaterial, key: string, code: string, vertex?: string): THREE.MeshLambertMaterial {
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    base.call(m, sh, r);
    if (vertex) {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLocal;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvLocal = position;\n${vertex}`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLocal;');
    }
    sh.uniforms.uTimeF = FX.uTime;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTimeF;').replace('#include <opaque_fragment>', `${code}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `shimu-lunaria-${key}`;
  return m;
}

const facets = (tint: string, clear: number, shine: number): string => /* glsl */ `
{
  vec3 vd = normalize( vViewPosition );
  float f = 1.0 - saturate( dot( normal, vd ) );
  vec3 h = normalize( vd + vec3( -0.35, 0.8, 0.5 ) );
  float sp = pow( saturate( dot( normal, h ) ), 22.0 );
  float band = 0.5 + 0.5 * sin( normal.x * 9.0 + normal.y * 14.0 + uTimeF * 0.7 );
  outgoingLight = mix( outgoingLight, ${tint}, 0.34 );
  outgoingLight += ${tint} * ( pow( f, 2.0 ) * 0.7 + band * 0.12 ) + vec3( 1.0 ) * sp * ${shine.toFixed(2)};
  diffuseColor.a = saturate( ${clear.toFixed(2)} + 0.55 * pow( f, 1.4 ) + sp );
}
`;
/** The foxes of Lunaria: cut crystal, clear in the middle and bright on its edges. */
export const CRYSTAL = finish(softMaterial({ wrap: 0.7, rim: 1.6, selfGlow: 0.24, transparent: true }), 'crystal', facets('vec3( 0.72, 0.93, 1.0 )', 0.62, 0.9));
/** The same crystal clouded over, when hardly anybody says its name. */
export const CLOUDED = finish(softMaterial({ wrap: 0.8, rim: 0.5, selfGlow: 0.12, transparent: true }), 'clouded', facets('vec3( 0.62, 0.62, 0.70 )', 0.86, 0.12));
CRYSTAL.flatShading = true; CLOUDED.flatShading = true;

const glass = (live: number): string => /* glsl */ `
{
  float d = length( ( vLocal.xy - vec2( 0.0, 0.72 ) ) * vec2( 1.25, 1.0 ) );
  float ring = sin( d * 46.0 - uTimeF * 4.2 ) * exp( -d * 3.0 ) * ${live.toFixed(2)};
  float sheen = smoothstep( 0.86, 1.0, sin( vLocal.x * 3.4 + vLocal.y * 2.6 - ${live > 0 ? 'uTimeF * 0.9' : '0.8'} ) );
  outgoingLight += vec3( 0.55, 0.62, 0.95 ) * ring * 0.55 + vec3( 0.75, 0.88, 1.0 ) * sheen * 0.3 + vec3( 0.35, 0.3, 0.7 ) * max( 0.0, 0.5 - d ) * ${(live * 0.7).toFixed(2)};
}
`;
/** The glass of the Moon Mirror: still, and when it opens like the water of a pond. */
export const GLASS = finish(softMaterial({ wrap: 0.9, rim: 0.2, selfGlow: 0.4 }), 'glass', glass(0), '');
export const RIPPLE = finish(softMaterial({ wrap: 0.9, rim: 0.2, selfGlow: 0.5 }), 'ripple', glass(1), '');

/** Light that spreads round a lamp, a jar or the moon: added to whatever is behind. */
export const HALO = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide });
/** Veils, smoke and mist. */
export const VEIL = softMaterial({ wrap: 0.9, rim: 0.4, selfGlow: 0.42, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide });
/** Things that shine by themselves at any hour. */
export const LIT = softMaterial({ wrap: 0.6, rim: 0.4, selfGlow: 0.72, side: THREE.DoubleSide });

/** A soft round light (for a `HALO` layer): full in the middle, nothing at its edge. It never spills over the card behind (`f`). */
export function halo(g: Geo, f: PageFormat, at: V3, r: number, c: ColorLike, k = 0.6): void {
  const geo = new THREE.RingGeometry(0.0001, r, 30, 10), full = col(c);
  g.add(geo, { at, c: { fn: p => {
    const u = Math.min(1, Math.hypot(p.x, p.y) / r), x = Math.abs(p.x + at[0]) / f.hw, y = p.y + at[1], top = f.back - 0.17 * Math.pow(Math.min(1, x), 2.4);
    return full.clone().multiplyScalar(k * (1 - u) * (1 - u) * smoothstep(0.96, 0.8, x) * smoothstep(top - 0.02, top - 0.2, y));
  } } });
}

// ───────────────────────────── shapes ─────────────────────────────

/** The outline of a band along a smooth curve, `w(t)` to each side. */
export function band(pts: [number, number][], w: (t: number) => number, n = 30, e = 0): [number, number][] {
  const c = new THREE.SplineCurve(pts.map(p => new THREE.Vector2(p[0], p[1]))), L: [number, number][] = [], R: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = c.getPoint(t), d = c.getTangent(t), k = Math.max(0.0015, w(t)) + e;
    L.push([p.x - d.y * k, p.y + d.x * k]); R.unshift([p.x + d.y * k, p.y - d.x * k]);
  }
  return [...L, ...R];
}

/** A band of card with its white edge. */
export function strip(g: Geo, pts: [number, number][], w: (t: number) => number, c: ColorLike | [ColorLike, ColorLike], z: number, o: { edge?: number; glow?: number; n?: number } = {}): void {
  const n = o.n ?? 30, edge = o.edge ?? EDGE * 0.7, paint = Array.isArray(c) ? { y: c } : c;
  if (edge) g.extrude(band(pts, w, n, edge), 0.01, { at: [0, 0, z - 0.007], c: WHITE }, 0);
  g.extrude(band(pts, w, n), 0.01, { at: [0, 0, z], c: paint, ...(o.glow ? { glow: o.glow } : {}) }, 0);
}

/** Any outline with its white edge made by pushing its points away from its middle. */
export function cut(g: Geo, pts: [number, number][], c: ColorLike | [ColorLike, ColorLike], z: number, o: { edge?: number; glow?: number } = {}): void {
  const e = o.edge ?? EDGE * 0.8, mx = pts.reduce((s, p) => s + p[0], 0) / pts.length, my = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  if (e) g.extrude(pts.map(([x, y]) => { const d = Math.hypot(x - mx, y - my) || 1; return [x + ((x - mx) / d) * e, Math.max(0, y + ((y - my) / d) * e)] as [number, number]; }), 0.01, { at: [0, 0, z - 0.007], c: WHITE }, 0);
  g.extrude(pts, 0.01, { at: [0, 0, z], c: Array.isArray(c) ? { y: c } : c, ...(o.glow ? { glow: o.glow } : {}) }, 0);
}

/** The great moon of Lunaria: craters, no face. */
export function greatMoon(g: Geo, x: number, y: number, r: number, z: number, o: { dim?: number; edge?: number } = {}): void {
  const k = o.dim ?? 0, a = mix('#FFE9B2', '#A6A4B8', k), b = mix('#FFF9E4', '#C6C5D4', k), e = o.edge ?? EDGE;
  sticker(g, circle(r), circle(r + e), [x, y, z], { y: [a, b] }, 0.012, 0.75 * (1 - k));
  for (const [dx, dy, s] of [[-0.34, 0.3, 0.17], [0.3, 0.38, 0.1], [0.42, -0.16, 0.2], [-0.2, -0.36, 0.13], [-0.52, -0.1, 0.09], [0.06, 0.02, 0.07]] as const) {
    g.ball(1, { at: [x + dx * r, y + dy * r, z + 0.013], s: [s * r, s * r * 0.92, 0.004], c: mix('#F4D492', '#9391A8', k), glow: 0.5 * (1 - k) }, 16);
    g.ball(1, { at: [x + dx * r + s * r * 0.1, y + dy * r - s * r * 0.1, z + 0.016], s: [s * r * 0.8, s * r * 0.72, 0.003], c: mix('#FBE4AE', '#A3A1B6', k), glow: 0.5 * (1 - k) }, 16);
  }
}

/** Stars of card scattered over a sky. */
export function skyStars(g: Geo, seed: number, n: number, hw: number, y0: number, y1: number, z: number, cs: readonly string[] = ['#FFF3C4', '#FFFFFF', '#FFE08A'], keep: (x: number, y: number) => boolean = () => true): void {
  for (let i = 0; i < n; i++) {
    const x = (hash01(seed + i * 3.7) * 2 - 1) * hw, y = lerp(y0, y1, hash01(seed + i * 7.1 + 2)), s = 0.01 + Math.pow(hash01(seed + i * 5.3 + 4), 3) * 0.032;
    if (keep(x, y)) g.star(s, 0.007, { at: [x, y, z], rot: [0, 0, hash01(i * 2.3) * 1.2], c: cs[i % cs.length], glow: 0.8 });
  }
}

/** A long flat cloud. */
export function longCloud(g: Geo, x: number, y: number, s: number, c: ColorLike, z: number, edge = true): void {
  const puffs = [[0, 0, 0.11], [-0.14, -0.014, 0.075], [0.15, -0.012, 0.08], [0.27, -0.03, 0.05], [-0.26, -0.03, 0.05], [0.05, 0.035, 0.08]] as const;
  if (edge) for (const [dx, dy, r] of puffs) g.ball(1, { at: [x + dx * s, y + dy * s, z - 0.006], s: [r * s * 1.35 + 0.012, r * s * 0.72 + 0.012, 0.005], c: WHITE }, 14);
  for (const [dx, dy, r] of puffs) g.ball(1, { at: [x + dx * s, y + dy * s, z], s: [r * s * 1.35, r * s * 0.72, 0.006], c: { y: [shade(c, 0.08), lighten(c, 0.12)] } }, 14);
}

/** A curl of paper, like something said in a very low voice. */
export function curl(g: Geo, x: number, y: number, s: number, dir: 1 | -1, c: ColorLike, z: number, turns = 1.4): void {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12, a = t * turns * TAU, r = s * (0.12 + 0.88 * (1 - t)); pts.push([x + dir * (Math.cos(a) * r - s) * 0.9, y + Math.sin(a) * r * 0.72]); }
  g.extrude(band(pts, t => s * 0.085 * (0.35 + Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08))), 34), 0.008, { at: [0, 0, z], c }, 0);
}
