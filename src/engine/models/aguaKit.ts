/**
 * Aguas frescas: what the stand of the island (props/aguas.ts) and its game (world/aguas.ts) are both made of — the
 * water and the glass it is seen through, the big jars with their fruit, the six glasses, ice, slices, straw, little
 * umbrella, coins and the clay pig. Everything has its base at y = 0 and its front at +z.
 */
import * as THREE from 'three';
import { Geo, profile, type Paint, type Part, type V3 } from '../kit/geo';
import { FX, softMaterial, type SoftOpts } from '../kit/material';
import { lerp } from '../kit/math';
import { lighten, mix, shade, type ColorLike } from '../kit/palette';
import { surface } from '../critter/sculpt';
import { buildModel } from './types';
import { GOLD, INK, TAU, WOOD, WOOD_L, bead, blossom, flip, grad, grad2, lbox, pbox } from './props/common';

// ───────────────────────────── water and glass ─────────────────────────────

interface Finish { key: string; code: string; color?: string; pars?: string; uniforms?: Record<string, THREE.IUniform> }
/** The soft material with a last step of its own. `vLocal` = the point in the thing's own space. */
export function finish(o: SoftOpts, f: Finish): THREE.MeshLambertMaterial {
  const m = softMaterial(o), base = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    base.call(m, sh, r);
    Object.assign(sh.uniforms, f.uniforms); sh.uniforms.uTimeF = FX.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLocal;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vLocal;\nuniform float uTimeF;\n${f.pars ?? ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${f.color ?? ''}`).replace('#include <opaque_fragment>', `${f.code}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `shimu-agua-${f.key}`;
  return m;
}

/**
 * Water with the sun in it: deep where you look through all of it, clear at its edges, and brightest on the side
 * away from the light, as in a real jar. Small bubbles climb along the glass.
 */
const JUICE = /* glsl */ `
{
  vec3 vd = normalize( vViewPosition ), base = diffuseColor.rgb, lum = outgoingLight / max( base, vec3( 0.05 ) );
  float f = saturate( dot( normal, vd ) );
  vec3 deep = base * mix( vec3( 0.92 ), base, 0.5 ), bright = mix( base, vec3( 1.0 ), 0.14 );
  vec3 c = mix( bright, deep, smoothstep( 0.1, 0.85, f ) * 0.8 );
  c += bright * pow( saturate( dot( normal, normalize( vec3( 0.6, -0.4, 0.62 ) ) ) ), 3.0 ) * 0.26;
  float an = atan( vLocal.x, vLocal.z ) * 3.2;
  for ( int k = 0; k < 2; k ++ ) {
    float s = k == 0 ? 15.0 : 24.0; vec2 g = vec2( an * s * 0.075 + float( k ) * 3.7, vLocal.y * s - uTimeF * ( k == 0 ? 0.55 : 0.9 ) ), id = floor( g );
    float h = fract( sin( dot( id, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ), rr = 0.1 + 0.13 * fract( h * 7.3 );
    float d = length( fract( g ) - 0.5 - 0.25 * vec2( cos( h * 40.0 ), sin( h * 31.0 ) ) );
    c += bright * step( 0.8, h ) * ( smoothstep( rr, rr - 0.05, d ) * 0.18 + smoothstep( 0.05, 0.0, abs( d - rr ) ) * 0.24 );
  }
  outgoingLight = c * mix( vec3( 1.0 ), lum, 0.5 );
}
`;

/** Water that stays as it is (the jars): its colour is painted on it. */
export const JAR_WATER = finish({ wrap: 0.5, rim: 0.6 }, { key: 'jar', code: JUICE });

export interface GlassWater { mat: THREE.MeshLambertMaterial; /** Colours of up to four layers, from the bottom up, and where each one ends. */ colors: THREE.Color[]; tops: number[]; level: { value: number }; wave: { value: number }; /** How much its surface leans (to the right it is higher). */ tilt: { value: number } }
/** The water of the glass that is being filled: layers one on top of the other, up to a level that moves. */
export function glassWater(): GlassWater {
  const colors = Array.from({ length: 4 }, () => new THREE.Color('#FFFFFF')), tops = [99, 99, 99, 99], level = { value: 0 }, wave = { value: 0 }, tilt = { value: 0 };
  const mat = finish({ wrap: 0.5, rim: 0.6, vertexColors: false }, {
    key: 'glass', code: JUICE, uniforms: { uCol: { value: colors }, uTop: { value: tops }, uLevel: level, uWave: wave, uTilt: tilt },
    pars: 'uniform vec3 uCol[ 4 ]; uniform float uTop[ 4 ]; uniform float uLevel; uniform float uWave; uniform float uTilt;',
    color: /* glsl */ `
      float wy = vLocal.y + uWave * ( sin( vLocal.x * 17.0 + uTimeF * 8.0 ) + cos( vLocal.z * 15.0 - uTimeF * 6.5 ) ) - uTilt * vLocal.x;
      if ( wy > uLevel ) discard;
      float by = vLocal.y + 0.006 * sin( vLocal.x * 21.0 + uTimeF * 1.3 ) + 0.005 * cos( vLocal.z * 19.0 - uTimeF );
      vec3 w = uCol[ 0 ]; for ( int i = 1; i < 4; i ++ ) w = mix( w, uCol[ i ], smoothstep( uTop[ i - 1 ] - 0.022, uTop[ i - 1 ] + 0.022, by ) );
      diffuseColor.rgb = w * mix( 0.94, 1.06, smoothstep( 0.0, uLevel, vLocal.y ) );
    `,
  });
  return { mat, colors, tops, level, wave, tilt };
}

/** Clear glass: only its edges and the window it reflects are seen. What is painted `glow` is thicker (rims, foot). */
export const CLEAR = finish({ wrap: 0.6, rim: 0.4, transparent: true, depthWrite: false, side: THREE.DoubleSide }, {
  key: 'clear', code: /* glsl */ `
{
  vec3 vd = normalize( vViewPosition ); float f = 1.0 - saturate( abs( dot( normal, vd ) ) ), front = gl_FrontFacing ? 1.0 : 0.0;
  float edge = smoothstep( 0.52, 1.0, f );
  float pane = smoothstep( -0.66, -0.6, normal.x ) * ( 1.0 - smoothstep( -0.42, -0.36, normal.x ) ), thin = smoothstep( 0.7, 0.73, normal.x ) * ( 1.0 - smoothstep( 0.79, 0.82, normal.x ) );
  float up = smoothstep( -0.32, -0.2, normal.y ) * ( 1.0 - smoothstep( 0.42, 0.55, normal.y ) );
  float a = max( edge * 0.5, ( pane * 0.62 + thin * 0.4 ) * up * front );
  a = max( a, 0.05 ); a = max( a, min( 1.0, vGlow ) * ( 0.42 + 0.4 * f ) ); a *= mix( 0.55, 1.0, front );
  outgoingLight = mix( vec3( 0.8, 0.93, 1.0 ), vec3( 1.0 ), max( pane * up, 0.4 ) ) * mix( vec3( 1.0 ), outgoingLight / max( diffuseColor.rgb, vec3( 0.05 ) ), 0.35 );
  diffuseColor.a = a;
}
`,
});
CLEAR.userData.uRimMul.value = 0;
/** Ice: pale and a little see-through. */
export const ICE = softMaterial({ wrap: 0.6, rim: 1.8, transparent: true, opacity: 0.8, selfGlow: 0.12 });

/** Falling water: its light runs down (along the thing's own y, or whatever way its rings are counted). */
export function streamMaterial(color?: THREE.ColorRepresentation): THREE.MeshLambertMaterial {
  return finish({ wrap: 0.7, rim: 0.6, selfGlow: 0.1, vertexColors: color === undefined ? false : true }, {
    key: color === undefined ? 'stream' : 'thread', code: /* glsl */ `
{
  vec3 vd = normalize( vViewPosition ), base = diffuseColor.rgb; float f = saturate( dot( normal, vd ) );
  float run = sin( vLocal.y * 34.0 + uTimeF * 21.0 + sin( vLocal.x * 60.0 ) * 0.7 ) * 0.5 + 0.5;
  vec3 bright = mix( base, vec3( 1.0 ), 0.5 );
  outgoingLight = mix( outgoingLight, bright, 0.18 + 0.32 * run * smoothstep( 0.45, 0.95, f ) + 0.25 * smoothstep( 0.55, 0.1, f ) );
}
`,
  });
}

/** The radius of an outline ([radius, height] from the bottom up) at a height. */
export function widthAt(line: readonly (readonly [number, number])[], y: number): number {
  for (let i = 1; i < line.length; i++) { const [r0, y0] = line[i - 1]!, [r1, y1] = line[i]!; if (y <= y1 && y1 > y0) return lerp(r0, r1, Math.max(0, (y - y0) / (y1 - y0))); }
  return line[line.length - 1]![0];
}

// ───────────────────────────── fruit ─────────────────────────────

const LIME = { rind: '#74C24A', pith: '#F4FBD2', pulp: '#B8E468' }, ORANGE = { rind: '#FF9632', pith: '#FFF3D6', pulp: '#FFB34F' }, PINK = { rind: '#FFA64D', pith: '#FFF0EA', pulp: '#FF8FA0' };
/** A slice of citrus standing on its edge, its faces to ±z, middle at the origin. */
export function wheel(g: Geo, r: number, thick: number, k: { rind: ColorLike; pith: ColorLike; pulp: ColorLike }, o: Omit<Part, 'c'> = {}, both = true): void {
  const w = new Geo();
  w.cyl(r, r, thick, { rot: [Math.PI / 2, 0, 0], c: k.rind }, 22); w.cyl(r * 0.91, r * 0.91, thick * 1.05, { rot: [Math.PI / 2, 0, 0], c: k.pith }, 22);
  for (const s of both ? [1, -1] : [1]) for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, half = TAU / 16 - 0.07, sh = new THREE.Shape(); sh.moveTo(Math.sin(a) * r * 0.13, Math.cos(a) * r * 0.13);
    for (let j = 0; j <= 4; j++) { const q = a - half + (j / 4) * half * 2; sh.lineTo(Math.sin(q) * r * 0.8, Math.cos(q) * r * 0.8); }
    w.add(new THREE.ShapeGeometry(sh, 1), { at: [0, 0, s * (thick * 0.55)], rot: [0, s > 0 ? 0 : Math.PI, 0], c: { fn: p => mix(lighten(k.pulp, 0.3), k.pulp, Math.min(1, Math.hypot(p.x, p.y) / (r * 0.8))) } });
  }
  g.merge(w, o);
}
export const SLICE_KINDS = [LIME, ORANGE, PINK] as const;

/** Half a round of watermelon, its rind down. */
function melon(g: Geo, r: number, d: number, o: Omit<Part, 'c'> = {}): void {
  const half = (q: number): THREE.Shape => { const s = new THREE.Shape(); s.moveTo(-q, 0); s.absarc(0, 0, q, Math.PI, 0, false); s.closePath(); return s; }, w = new Geo();
  w.extrude(half(r), d, { c: { fn: p => (Math.sin(Math.atan2(p.x, -p.y) * 9) > 0.1 ? mix('#3FA45F', '#2F8F58', 0.4) : mix('#7CCB74', '#5FBC6E', 0.3)) } }, 0.012, 16);
  w.extrude(half(r * 0.885), d + 0.008, { at: [0, 0.004, 0], c: '#F3FBDC' }, 0.006, 14); w.extrude(half(r * 0.82), d + 0.016, { at: [0, 0.008, 0], c: { y: ['#FF8A8E', '#FF4F63'] } }, 0.008, 14);
  for (const s of [1, -1]) for (const [x, y] of [[-0.5, -0.24], [-0.17, -0.2], [0.19, -0.22], [0.52, -0.2], [-0.33, -0.5], [0.02, -0.52], [0.36, -0.48]] as const) w.ball(1, { at: [x * r, y * r, s * (d / 2 + 0.009)], rot: [0, 0, x * 0.7], s: [r * 0.045, r * 0.075, 0.006], c: INK }, 6);
  g.merge(w, o);
}
/** A cinnamon stick along y: bark rolled up on itself. */
function cinnamon(g: Geo, r: number, h: number, o: Omit<Part, 'c'>): void {
  const w = new Geo(), rows: V3[][] = [], n = 18;
  for (const y of [0, h * 0.5, h]) rows.push(Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = t * TAU * 1.62, q = r * (1 - 0.62 * t); return [Math.sin(a) * q, y, Math.cos(a) * q] as V3; }));
  const paint: Paint = { fn: (p, _n, t) => mix('#A9673A', '#DDA066', 0.2 + 0.4 * t + 0.4 * Math.abs(Math.sin(p.x * 160 + p.z * 90))) };
  w.add(flip(surface(rows, false)), { c: paint }); w.add(surface(rows, false), { c: '#8A4F30' }); w.cyl(r * 0.6, r * 0.6, 0.004, { at: [0, h - 0.006, 0], c: '#6B3A22' }, 10);
  g.merge(w, o);
}
const berry = (g: Geo, at: V3, r: number, c: ColorLike, crown = false): void => {
  g.ball(r, { at, c: { y: [shade(c, 0.3), lighten(c, 0.2)] } }, 11); bead(g, { at: [at[0] - r * 0.36, at[1] + r * 0.45, at[2] + r * 0.74], s: r * 0.17, c: '#FFFFFF' }, 6, 4);
  if (crown) { for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; g.cone(r * 0.17, r * 0.3, { at: [at[0] + Math.sin(a) * r * 0.27, at[1] + r * 0.98, at[2] + Math.cos(a) * r * 0.27], rot: [Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5], c: shade(c, 0.42) }, 5); } bead(g, { at: [at[0], at[1] + r * 0.93, at[2]], s: [r * 0.24, r * 0.1, r * 0.24], c: shade(c, 0.55) }, 7, 4); }
};
const leafy = (g: Geo, at: V3, to: V3, w: number, c: [ColorLike, ColorLike] = ['#4FAE7B', '#9BE08A']): void => { g.blade([at, [(at[0] + to[0]) / 2, (at[1] + to[1]) / 2 + 0.02, (at[2] + to[2]) / 2], to], t => w * Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.05)) ** 0.7, 0.008, { c: { fn: (_p, _n, t) => mix(c[0], c[1], 0.2 + t * 0.7) } }, 8); };
function pineapple(g: Geo): void {
  const body = [[0, 0], [0.06, 0.004], [0.095, 0.045], [0.104, 0.1], [0.09, 0.155], [0.055, 0.185], [0, 0.19]] as [number, number][];
  g.turned(body, { c: { y: ['#EFA52C', '#FFD54F'] } }, 18, 4);
  for (let row = 0; row < 5; row++) { const y = 0.03 + row * 0.033, r = widthAt(body, y) + 0.001, n = 9; for (let i = 0; i < n; i++) { const a = ((i + (row % 2) * 0.5) / n) * TAU; g.ball(1, { at: [Math.sin(a) * r, y, Math.cos(a) * r], rot: [0, a, Math.PI / 4], s: [0.017, 0.017, 0.008], c: row % 2 ? '#F6B63A' : '#FFE27E' }, 5); } }
  for (const [n, out, up, w] of [[7, 0.095, 0.27, 0.02], [6, 0.06, 0.315, 0.019], [4, 0.025, 0.34, 0.016]] as const) for (let i = 0; i < n; i++) { const a = (i / n) * TAU + n; g.blade([[Math.sin(a) * 0.012, 0.18, Math.cos(a) * 0.012], [Math.sin(a) * out * 0.62, lerp(0.18, up, 0.7), Math.cos(a) * out * 0.62], [Math.sin(a) * out, up, Math.cos(a) * out]], t => w * (1 - t) ** 0.7 + 0.002, 0.006, { c: { fn: (_p, _n, t) => mix('#3F9E6B', '#93DB84', t) } }, 5, [0, 0.2, 1]); }
}
/** The flower whose dry petals make agua de jamaica, open to +z. */
function hibiscus(g: Geo, r: number, o: Omit<Part, 'c'>): void {
  const w = new Geo();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU, rows: V3[][] = [];
    for (let j = 0; j <= 6; j++) { const t = j / 6, half = (0.1 + 0.52 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.06)) ** 0.8) * r; rows.push([-1, -0.5, 0, 0.5, 1].map(k => { const x = k * half, y = t * r * (1 - 0.1 * k * k * t), z = 0.05 * r + 0.34 * r * t * t - 0.16 * r * k * k * (1 - t * 0.4) + 0.03 * r * Math.sin(k * 6 + t * 5) * t; return [Math.cos(a) * x + Math.sin(a) * y, -Math.sin(a) * x + Math.cos(a) * y, z + i * 0.0025] as V3; })); }
    const paint: Paint = { fn: p => { const d = Math.hypot(p.x, p.y) / r; return mix(mix('#7E0B34', '#E3295B', Math.min(1, d * 2.2)), '#FF7C98', Math.max(0, d - 0.55) * 1.3); } };
    w.add(surface(rows, false), { c: paint }); w.add(flip(surface(rows, false)), { c: '#C21F4B' });
  }
  w.taper([[0, 0, 0.03 * r], [0.03 * r, 0.05 * r, 0.42 * r], [0.05 * r, 0.16 * r, 0.78 * r]], t => 0.05 * r * (1 - t * 0.3), { c: '#FFD9A0' }, 6, 6);
  for (let i = 0; i < 7; i++) { const a = i * 2.4; bead(w, { at: [0.05 * r + Math.sin(a) * 0.075 * r, 0.14 * r + Math.cos(a) * 0.075 * r, (0.62 + (i % 3) * 0.08) * r], s: 0.045 * r, c: GOLD }, 5, 4); }
  g.merge(w, o);
}
const CUKE = { rind: '#4E9E57', pith: '#E8F8D0', pulp: '#CDEFAE' };
function cucumber(g: Geo, r: number, o: Omit<Part, 'c'>, thick = 0.02): void {
  const w = new Geo(); w.cyl(r, r, thick, { rot: [Math.PI / 2, 0, 0], c: CUKE.rind }, 18); w.cyl(r * 0.9, r * 0.9, thick * 1.08, { rot: [Math.PI / 2, 0, 0], c: CUKE.pith }, 18);
  for (const s of [1, -1]) { w.disc(r * 0.6, { at: [0, 0, s * thick * 0.56], rot: [s * Math.PI / 2, 0, 0], c: CUKE.pulp }, 14); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; w.ball(1, { at: [Math.sin(a) * r * 0.38, Math.cos(a) * r * 0.38, s * thick * 0.58], rot: [0, 0, -a], s: [r * 0.055, r * 0.13, 0.003], c: '#FBFFE8' }, 5); } }
  g.merge(w, o);
}
const again = (id: string, s: number, o: Omit<Part, 'c' | 's'> = {}): ((g: Geo) => void) => g => { const m = buildModel(id, id === 'cherry' ? { c0: '#5673E4' } : {}); if (m.soft) g.merge(m.soft, { ...o, s }); };

/** What stands on the lid of each jar, so that it is known at a glance. About 0.25 tall. */
const FIGURE: Record<string, (g: Geo) => void> = {
  sandia: g => melon(g, 0.158, 0.07, { at: [0, 0.158, 0], rot: [-0.12, 0.1, 0.1] }),
  limon: g => { wheel(g, 0.112, 0.036, LIME, { at: [0.012, 0.112, 0.03], rot: [-0.14, -0.12, 0.2] }); g.ball(1, { at: [-0.05, 0.075, -0.07], rot: [0, 0.4, 0.2], s: [0.115, 0.08, 0.08], c: grad2('#7CC94E', 0.18, 0.2) }, 12); leafy(g, [0.05, 0.19, 0], [0.15, 0.25, 0.02], 0.034); },
  mango: again('mango', 1.42, { at: [0, 0, 0], rot: [0, 0, 0.1] }),
  horchata: g => {
    [[-0.05, 0.02, 0.13, 0.03, 0.24], [0.05, 0.01, -0.12, 0.031, 0.265], [0, -0.03, 0.02, 0.03, 0.29], [0.004, 0.052, 0.04, 0.027, 0.21]].forEach(([x, z, lean, r, h]) => cinnamon(g, r!, h!, { at: [x!, 0, z!], rot: [0.02, x! * 9, lean!] }));
    g.ring(0.082, 0.014, { at: [0, 0.1, 0.008], s: [1.05, 1, 0.8], c: '#FF7E8E' }, 18, 6); for (const s of [-1, 1]) g.ball(1, { at: [s * 0.036, 0.108, 0.088], rot: [0, 0, s * 0.45], s: [0.036, 0.022, 0.014], c: grad('#FF7E8E') }, 8); g.ball(0.015, { at: [0, 0.105, 0.094], c: '#FF9AA4' }, 7);
  },
  uva: g => { const rows = [3, 3, 2, 1]; rows.forEach((n, j) => { for (let i = 0; i < n; i++) berry(g, [(i - (n - 1) / 2) * 0.074, 0.19 - j * 0.05, 0.02 + (j % 2) * 0.012], 0.043, j % 2 ? '#8E5AD0' : '#7C48BE'); }); berry(g, [-0.034, 0.17, 0.055], 0.04, '#9A68DA'); berry(g, [0.04, 0.12, 0.056], 0.04, '#9A68DA'); g.taper([[0, 0.21, 0.01], [0.01, 0.255, 0], [0.04, 0.28, 0]], () => 0.01, { c: '#8A6A45' }, 5, 5); leafy(g, [0, 0.235, 0.01], [-0.13, 0.25, 0.04], 0.048); },
  fresa: again('strawberry', 1.25),
  jamaica: g => { leafy(g, [0, 0.1, -0.02], [-0.17, 0.1, 0.01], 0.05); leafy(g, [0, 0.1, -0.02], [0.17, 0.13, 0.01], 0.05); hibiscus(g, 0.142, { at: [0, 0.135, 0], rot: [-0.25, 0.1, 0.1] }); },
  pina: pineapple,
  naranja: g => { g.ball(0.105, { at: [-0.04, 0.1, -0.05], c: grad2('#FF9A34', 0.2, 0.22) }, 13); wheel(g, 0.1, 0.034, ORANGE, { at: [0.045, 0.1, 0.055], rot: [-0.12, 0.1, 0.3] }); leafy(g, [-0.04, 0.2, -0.05], [-0.14, 0.25, -0.02], 0.036); },
  coco: again('coconut', 1.5),
  pepino: g => { cucumber(g, 0.1, { at: [-0.05, 0.1, 0.03], rot: [-0.14, 0.25, 0] }, 0.03); cucumber(g, 0.085, { at: [0.085, 0.085, 0.05], rot: [-0.2, -0.3, 0.6] }, 0.03); g.capsule(0.07, 0.13, { at: [0.02, 0.07, -0.08], rot: [0, 0, Math.PI / 2], c: grad2('#58AE60', 0.2, 0.2) }, 12); },
  mora: g => { berry(g, [-0.075, 0.072, 0.02], 0.072, '#5B78E6', true); berry(g, [0.078, 0.066, 0.03], 0.066, '#4C66D6', true); berry(g, [0.005, 0.165, -0.01], 0.068, '#6A86F0', true); leafy(g, [0.02, 0.22, -0.03], [0.14, 0.25, 0], 0.036); },
};
export function fruitFigure(flavor: string): Geo { const g = new Geo(); (FIGURE[flavor] ?? FIGURE.limon!)(g); return g; }

/** What floats in each water, pressed against the glass: called with a place on it, its turn (facing out) and a number. */
const BITS: Record<string, { n: number; put(g: Geo, at: V3, yaw: number, i: number): void }> = {
  sandia: { n: 9, put: (g, at, yaw, i) => { if (i % 3) g.ball(1, { at, rot: [0, yaw, i], s: [0.011, 0.017, 0.006], c: INK }, 6); else lbox(g, 0.052, 0.046, 0.022, { at, rot: [0, yaw, i * 0.5], c: '#FF8C92' }, 0.01); } },
  limon: { n: 6, put: (g, at, yaw, i) => wheel(g, 0.046 + (i % 2) * 0.008, 0.012, LIME, { at, rot: [0, yaw, i] }, false) },
  mango: { n: 8, put: (g, at, yaw, i) => lbox(g, 0.052, 0.045, 0.024, { at, rot: [0, yaw, i * 0.7], c: { y: ['#FFB931', '#FFDF7A'] } }, 0.011) },
  horchata: { n: 9, put: (g, at, yaw, i) => { if (i % 4 === 0) g.capsule(0.011, 0.06, { at, rot: [0, yaw, 0.7 + i], c: '#A9683C' }, 6); else bead(g, { at, s: [0.006, 0.006, 0.004], c: '#B5794B' }, 5, 3); } },
  uva: { n: 8, put: (g, at, _y, i) => g.ball(0.026 + (i % 3) * 0.004, { at, s: [1, 1, 0.8], c: { y: ['#6B3AAE', '#B48AF0'] } }, 8) },
  fresa: { n: 7, put: (g, at, yaw, i) => { g.heart(0.062, 0.014, { at, rot: [0, yaw, i * 0.6 - 1], c: '#FF4F74' }); g.heart(0.036, 0.018, { at, rot: [0, yaw, i * 0.6 - 1], c: '#FFD2DC' }); } },
  jamaica: { n: 8, put: (g, at, yaw, i) => g.ball(1, { at, rot: [0, yaw, i * 0.9], s: [0.03, 0.017, 0.006], c: { y: ['#7A0A30', '#D93A62'] } }, 7) },
  pina: { n: 7, put: (g, at, yaw, i) => { g.extrude([[-0.032, -0.02], [0.032, -0.02], [0.02, 0.026], [-0.02, 0.026]], 0.018, { at, rot: [0, yaw, i * 0.8], c: { y: ['#FFC93A', '#FFF0A0'] } }, 0.006, 2); } },
  naranja: { n: 6, put: (g, at, yaw, i) => wheel(g, 0.05 + (i % 2) * 0.008, 0.012, ORANGE, { at, rot: [0, yaw, i * 0.7] }, false) },
  coco: { n: 9, put: (g, at, yaw, i) => g.ball(1, { at, rot: [0, yaw, i * 1.1], s: [0.032, 0.012, 0.007], c: '#FFFFFF' }, 7) },
  pepino: { n: 6, put: (g, at, yaw, i) => cucumber(g, 0.046 + (i % 2) * 0.007, { at, rot: [0, yaw, i] }, 0.012) },
  mora: { n: 8, put: (g, at, _y, i) => g.ball(0.024 + (i % 3) * 0.004, { at, s: [1, 1, 0.8], c: { y: ['#3E57C4', '#9BB0FF'] } }, 8) },
};

// ───────────────────────────── the jars ─────────────────────────────

/** Where the four jars stand on the stand, and where the water comes out. */
export const JAR = { x: [-1.23, -0.66, 0.66, 1.23], y: 1.33, z: -0.17, r: 0.238, h: 0.6, out: { y: 1.373, z: 0.262 } } as const;
const JAR_LINE: [number, number][] = [[0, 0], [0.15, 0], [0.183, 0.016], [0.206, 0.07], [0.229, 0.17], [0.238, 0.28], [0.231, 0.385], [0.207, 0.468], [0.178, 0.52], [0.168, 0.55], [0.172, 0.585]];
const FULL = 0.455;
const waterLine = (line: [number, number][], k: number, top: number, foot = 0.012): THREE.Vector2[] => {
  const pts = profile(line, 3).filter(p => p.y >= foot && p.y <= top).map(p => new THREE.Vector2(p.x * k, p.y));
  return [new THREE.Vector2(0, foot), new THREE.Vector2(widthAt(line, foot) * k, foot), ...pts, new THREE.Vector2(widthAt(line, top) * k, top), new THREE.Vector2(0, top)];
};

export interface JarParts { solid: Geo; water: Geo; glass: Geo }
/** A jar with its water, what floats in it, its lid and its tap (without the handle). */
export function jar(flavor: string, color: ColorLike, light: ColorLike, seed = 0): JarParts {
  const solid = new Geo(), water = new Geo(), glass = new Geo();
  water.lathe(waterLine(JAR_LINE, 0.945, FULL), { c: { y: [shade(color, 0.05), mix(color, light, 0.42)], pow: 1.3 } }, 22);
  water.ring(widthAt(JAR_LINE, FULL) * 0.915, 0.009, { at: [0, FULL, 0], c: light }, 22, 4);
  glass.turned(JAR_LINE.slice(1), { c: '#FFFFFF' }, 24, 2); glass.ring(0.172, 0.0125, { at: [0, 0.585, 0], c: '#FFFFFF', glow: 1 }, 22, 5); glass.ring(0.16, 0.016, { at: [0, 0.012, 0], c: '#FFFFFF', glow: 1 }, 22, 5);
  const b = BITS[flavor] ?? BITS.limon!;
  for (let i = 0; i < b.n; i++) { const t = (i + 0.5) / b.n, a = -1.15 + 2.3 * ((i * 0.618 + seed * 0.37) % 1), y = 0.055 + t * (FULL - 0.1), r = widthAt(JAR_LINE, y) * 0.957; if (Math.abs(a) < 0.22 && y < 0.17) continue; b.put(solid, [Math.sin(a) * r, y, Math.cos(a) * r], a, i + seed); }
  // the lid: enamel with a band in the colour of its water, and the fruit
  solid.turned([[0, 0.652], [0.07, 0.65], [0.142, 0.634], [0.186, 0.606], [0.192, 0.59], [0.18, 0.584], [0, 0.584]], { c: { y: [mix(color, '#FFF6E4', 0.3), mix(light, '#FFFDF4', 0.42)] } }, 22, 2); solid.ring(0.187, 0.0135, { at: [0, 0.597, 0], c: shade(color, 0.06) }, 22, 5); solid.ring(0.08, 0.006, { at: [0, 0.65, 0], c: '#FFFDF4' }, 16, 4);
  solid.merge(fruitFigure(flavor), { at: [0, 0.642, 0] });
  // the tap
  const brass = { y: [shade('#E8A93C', 0.2), '#FFDF86'] as [ColorLike, ColorLike] };
  solid.cyl(0.043, 0.047, 0.03, { at: [0, 0.1, 0.222], rot: [Math.PI / 2, 0, 0], c: '#FFF6E4' }, 14); solid.cyl(0.021, 0.021, 0.17, { at: [0, 0.1, 0.31], rot: [Math.PI / 2, 0, 0], c: brass }, 10); solid.ball(0.036, { at: [0, 0.102, 0.35], c: brass }, 11);
  solid.turned([[0.017, 0.043], [0.029, 0.046], [0.027, 0.062], [0.021, 0.085], [0.024, 0.112], [0.012, 0.128], [0, 0.13]], { at: [0, 0, 0.432], c: brass }, 12, 3);
  return { solid, water, glass };
}
/** The handle of a tap, standing on its ball; turning it about y opens it. Its foot is at the origin. */
export function tapHandle(color: ColorLike): Geo {
  const g = new Geo(); g.cyl(0.0125, 0.0145, 0.05, { at: [0, 0.02, 0], c: '#FFDF86' }, 8); g.capsule(0.017, 0.085, { at: [0, 0.052, 0], rot: [0, 0, Math.PI / 2], c: grad2(mix(color, '#FFFFFF', 0.08), 0.14, 0.2) }, 10); for (const s of [-1, 1]) g.ball(0.024, { at: [s * 0.052, 0.052, 0], c: grad2(mix(color, '#FFFFFF', 0.08), 0.14, 0.25) }, 9); return g;
}
export const HANDLE_AT: V3 = [0, 0.128, 0.35];

// ───────────────────────────── the glasses ─────────────────────────────

/** Water goes from `foot` to `full`; the glass is `h` tall. On the counter it stands `big` times as large. */
export const CUP = { h: 0.66, foot: 0.046, full: 0.576, big: 1.2 } as const;
const STRAIGHT: [number, number][] = [[0, 0], [0.138, 0], [0.155, 0.012], [0.162, 0.05], [0.176, 0.3], [0.192, 0.6], [0.196, 0.66]];
const CUP_LINE: Record<string, [number, number][]> = {
  clasico: STRAIGHT, rayas: STRAIGHT, estrellas: STRAIGHT,
  tarro: [[0, 0], [0.16, 0], [0.18, 0.014], [0.188, 0.07], [0.19, 0.3], [0.189, 0.5], [0.18, 0.56], [0.163, 0.592], [0.161, 0.612], [0.168, 0.624], [0.168, 0.66]],
  tulipan: [[0, 0], [0.118, 0], [0.128, 0.012], [0.112, 0.045], [0.136, 0.1], [0.188, 0.235], [0.2, 0.36], [0.182, 0.5], [0.174, 0.58], [0.194, 0.66]],
  gatito: [[0, 0], [0.145, 0], [0.172, 0.018], [0.194, 0.12], [0.2, 0.28], [0.193, 0.46], [0.182, 0.6], [0.183, 0.66]],
};
export const cupLine = (id: string): [number, number][] => CUP_LINE[id] ?? STRAIGHT;
/** The radius of the water in a glass at a height. */
export const cupWidth = (id: string, y: number): number => widthAt(cupLine(id), y) * 0.93 - 0.003;
/** `water` reaches the full mark and is cut at the level by its material; `deco` is what is painted on the glass. */
export function cup(id: string): { water: Geo; glass: Geo; deco: Geo } {
  const line = cupLine(id), water = new Geo(), glass = new Geo(), deco = new Geo(), rim = line[line.length - 1]![0], on = (a: number, y: number, k = 1.005): V3 => { const r = widthAt(line, y) * k; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
  water.lathe(waterLine(line.map(([r, y]) => [r, y]), 0.93, CUP.full + 0.02, CUP.foot), { c: '#FFFFFF' }, 34);
  glass.turned(line.slice(1), { c: '#FFFFFF' }, 36, 3); glass.ring(rim, 0.0115, { at: [0, 0.66, 0], c: '#FFFFFF', glow: 1 }, 36, 7);
  // the thick foot
  glass.cyl(line[3]![0] * 0.9, line[2]![0] * 0.96, 0.036, { at: [0, 0.022, 0], c: '#FFFFFF', glow: 0.7 }, 30);
  if (id === 'rayas') [['#FF7E8E', 0.635], ['#FFC75A', 0.612], ['#4FC3BD', 0.589], ['#FF7E8E', 0.03]].forEach(([c, y]) => deco.ring(widthAt(line, y as number) * 1.002, 0.0095, { at: [0, y as number, 0], s: [1, 1.1, 1], c: c as string }, 36, 6));
  if (id === 'tarro') { glass.tube([[-0.178, 0.47, 0], [-0.27, 0.46, 0], [-0.305, 0.34, 0], [-0.27, 0.2, 0], [-0.18, 0.18, 0]], 0.021, { c: '#FFFFFF', glow: 0.9 }, 18, 8); for (const y of [0.6, 0.632]) glass.ring(widthAt(line, y) + 0.004, 0.0065, { at: [0, y, 0], c: '#FFFFFF', glow: 0.8 }, 30, 6); deco.heart(0.075, 0.012, { at: on(0, 0.1, 1.01), rot: [0.02, 0, 0], c: '#FF8AA6' }); }
  if (id === 'tulipan') { deco.ring(0.119, 0.012, { at: [0, 0.047, 0], c: '#FF9AB8' }, 28, 6); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; leafy(deco, on(a, 0.05), on(a + 0.12, 0.17, 1.03), 0.028, ['#5DB97A', '#A9E79A']); } }
  if (id === 'estrellas') { glass.ring(rim, 0.007, { at: [0, 0.6635, 0], c: GOLD, glow: 1 }, 36, 6); deco.ring(rim * 1.004, 0.0085, { at: [0, 0.655, 0], c: GOLD }, 36, 6); [[-0.5, 0.13, 0.034], [0.42, 0.2, 0.026], [-0.12, 0.31, 0.022], [0.75, 0.4, 0.03], [-0.8, 0.44, 0.024], [0.18, 0.49, 0.032], [1.5, 0.2, 0.03], [-1.6, 0.3, 0.03]].forEach(([a, y, r]) => deco.star(r!, 0.01, { at: on(a!, y!, 1.012), rot: [0.03, a!, a! * 0.6], c: { y: ['#F7BE3E', '#FFEFA8'] }, glow: 0.4 })); }
  if (id === 'gatito') {
    for (const s of [-1, 1]) {
      const ear = new THREE.Shape(); ear.moveTo(-0.055, 0); ear.quadraticCurveTo(-0.035, 0.085, 0.004, 0.106); ear.quadraticCurveTo(0.044, 0.075, 0.055, 0); ear.closePath();
      deco.extrude(ear, 0.03, { at: [s * 0.112, 0.655, 0.03], rot: [0, s * 0.35, -s * 0.12], c: { y: ['#FFE9F0', '#FFFFFF'] } }, 0.011, 5); const inn = new THREE.Shape(); inn.moveTo(-0.028, 0); inn.quadraticCurveTo(-0.018, 0.046, 0.002, 0.06); inn.quadraticCurveTo(0.024, 0.042, 0.028, 0); inn.closePath(); deco.extrude(inn, 0.012, { at: [s * 0.117, 0.668, 0.048], rot: [0, s * 0.35, -s * 0.12], c: '#FF9FBC' }, 0.004, 4);
      deco.ball(1, { at: on(s * 0.4, 0.345), rot: [0, s * 0.4, 0], s: [0.0165, 0.0235, 0.008], c: INK }, 9); bead(deco, { at: on(s * 0.4 + 0.03, 0.353, 1.045), s: 0.0062, c: '#FFFFFF' }, 6, 4);
      deco.ball(1, { at: on(s * 0.66, 0.29), rot: [0, s * 0.66, 0], s: [0.022, 0.014, 0.005], c: '#FF9FBC' }, 8);
      for (const [y, dy] of [[0.302, 0.006], [0.28, -0.006]] as const) deco.tube([on(s * 0.55, y, 1.012), on(s * 0.92, y + dy, 1.012)], 0.0035, { c: '#FFFFFF' }, 5, 4);
    }
    deco.ball(1, { at: on(0, 0.308), s: [0.0135, 0.0095, 0.007], c: '#FF7E9F' }, 8); for (const s of [-1, 1]) deco.tube([on(0, 0.296, 1.012), on(s * 0.07, 0.281, 1.012), on(s * 0.145, 0.29, 1.012)], 0.0042, { c: INK }, 6, 4);
  }
  return { water, glass, deco };
}
/** The marks of a glass: a fine line at each part, on the side that is seen. */
export function cupMarks(id: string, parts: number): Geo {
  const g = new Geo(), line = cupLine(id);
  for (let i = 1; i <= parts; i++) { const y = markAt(i, parts), r = widthAt(line, y) * 1.008, pts: V3[] = []; for (let k = 0; k <= 12; k++) { const a = -0.5 + (k / 12) * 1.75; pts.push([Math.sin(a) * r, y, Math.cos(a) * r]); } g.tube(pts.map(q => [q[0], q[1] - 0.0065, q[2]] as V3), 0.0045, { c: '#9A86B8' }, 14, 4); g.tube(pts, 0.0058, { c: '#FFFFFF', glow: 0.4 }, 14, 5); }
  return g;
}
export const markAt = (i: number, parts: number): number => CUP.foot + ((CUP.full - CUP.foot) * i) / parts;

// ───────────────────────────── what goes in it ─────────────────────────────

export function iceCube(): Geo { const g = new Geo(); g.box(0.1, 0.092, 0.096, { c: { y: ['#C9EBFF', '#FFFFFF'] } }, 0.022); bead(g, { at: [-0.022, 0.02, 0.05], s: [0.016, 0.01, 0.004], c: '#FFFFFF' }, 6, 4); return g; }
/** A slice for the rim; its middle at the origin. */
export function rimSlice(i: number): Geo { const g = new Geo(); wheel(g, 0.098, 0.026, SLICE_KINDS[((i % 3) + 3) % 3]!); return g; }
export function straw(c: ColorLike = '#FF6F86'): Geo {
  const g = new Geo(), paint: Paint = { fn: p => (Math.floor(p.y * 13 + 40) % 2 ? mix(c, '#FFFFFF', 0.03) : mix('#FFFFFF', '#FFF3EA', 0.4)) };
  g.taper([[-0.055, 0.07, 0.03], [0.02, 0.4, 0], [0.078, 0.74, -0.02], [0.09, 0.79, -0.022], [0.12, 0.835, -0.02], [0.21, 0.9, -0.005]], () => 0.0165, { c: paint }, 44, 9, false); g.cyl(0.0115, 0.0115, 0.004, { at: [0.211, 0.9005, -0.005], rot: [0, 0, -0.95], c: '#F3A9B4' }, 8);
  return g;
}
export function umbrella(a: ColorLike = '#FF8FB4', b: ColorLike = '#FFF6E4'): Geo {
  const g = new Geo(), w = new Geo(), n = 10;
  for (let i = 0; i < n; i++) { const p = i % 2 ? a : b; w.add(new THREE.CylinderGeometry(0.004, 0.155, 0.075, 2, 1, true, (i / n) * TAU, TAU / n), { c: { y: [p, lighten(p, 0.25)] } }); w.add(flip(new THREE.CylinderGeometry(0.004, 0.15, 0.072, 2, 1, true, (i / n) * TAU, TAU / n)), { at: [0, -0.002, 0], c: shade(p, 0.12) }); }
  w.ball(0.011, { at: [0, 0.045, 0], c: '#E8B46C' }, 7); w.cyl(0.0055, 0.0055, 0.36, { at: [0, -0.15, 0], c: '#E8B46C' }, 6); for (let i = 0; i < n; i++) { const q = (i / n) * TAU; bead(w, { at: [Math.sin(q) * 0.153, -0.036, Math.cos(q) * 0.153], s: 0.0075, c: '#FFFFFF' }, 5, 3); }
  g.merge(w, { at: [-0.165, 0.83, 0.03], rot: [0.12, 0, 0.42] });
  return g;
}

// ───────────────────────────── coins and the pig ─────────────────────────────

export function coin(): Geo { const g = new Geo(); g.turned([[0, 0], [0.066, 0], [0.074, 0.004], [0.076, 0.011], [0.074, 0.018], [0.064, 0.021], [0.06, 0.017], [0, 0.017]], { c: { y: ['#E59A2B', '#FFDF7A'] } }, 20, 2); g.star(0.036, 0.008, { at: [0, 0.018, 0], rot: [-Math.PI / 2, 0, 0], c: '#FFF3C0' }, 5, 0.5, 0.2); return g; }

/** The clay pig that keeps the coins: painted with flowers, its slot on its back. Base at y = 0, looks to +z, about 0.4 tall. */
export function clayPig(): Geo {
  const g = new Geo(), clay = '#F2A283', lo = shade('#E48A6C', 0.12), hi = lighten(clay, 0.24);
  g.ball(1, { at: [0, 0.205, -0.02], s: [0.168, 0.15, 0.2], c: { y: [lo, hi] } }, 20);
  for (const [x, z] of [[-0.09, 0.09], [0.09, 0.09], [-0.09, -0.12], [0.09, -0.12]] as const) g.turned([[0.045, 0], [0.048, 0.02], [0.044, 0.07], [0.04, 0.1]], { at: [x, 0, z], c: { y: [lo, clay] } }, 12, 2);
  g.ball(1, { at: [0, 0.24, 0.16], s: [0.112, 0.104, 0.09], c: { y: [clay, hi] } }, 16); g.cyl(0.05, 0.054, 0.045, { at: [0, 0.225, 0.252], rot: [Math.PI / 2, 0, 0], c: '#FFC0AE' }, 16); g.ball(1, { at: [0, 0.225, 0.272], s: [0.05, 0.05, 0.012], c: '#FFCFC0' }, 14);
  for (const s of [-1, 1]) {
    g.ball(1, { at: [s * 0.019, 0.226, 0.283], s: [0.009, 0.014, 0.005], c: '#B4604C' }, 7); g.ball(1, { at: [s * 0.054, 0.272, 0.23], s: [0.0125, 0.016, 0.009], c: INK }, 8); bead(g, { at: [s * 0.054 + 0.004, 0.279, 0.239], s: 0.0045, c: '#FFFFFF' }, 5, 3); g.ball(1, { at: [s * 0.083, 0.236, 0.215], s: [0.018, 0.012, 0.008], c: '#FF8E86' }, 7);
    g.blade([[s * 0.06, 0.315, 0.13], [s * 0.098, 0.362, 0.14], [s * 0.112, 0.35, 0.175]], t => 0.04 * (1 - t * 0.75), 0.014, { c: { y: [clay, '#FFC6B4'] } }, 6, [0, 0.4, 1]);
  }
  g.tube([[0, 0.24, -0.215], [0.03, 0.27, -0.24], [0, 0.295, -0.25], [-0.025, 0.272, -0.255], [0.005, 0.262, -0.275]], 0.0115, { c: hi }, 14, 6);
  // the slot, and flowers painted all over it
  pbox(g, 0.02, 0.006, 0.105, { at: [0, 0.3535, -0.02], c: '#8E4A3C' }); g.ring(0.062, 0.006, { at: [0, 0.349, -0.02], s: [0.42, 1, 1.1], c: '#FFF3DC' }, 18, 5);
  const flower = (x: number, y: number, z: number, n: V3, r: number, c: string): void => { const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...n).normalize()), w = new Geo(); blossom(w, [0, 0, 0], c, r); g.merge(w, { at: [x, y, z], q }); };
  flower(-0.158, 0.235, 0.0, [-1, 0.25, 0.1], 0.042, '#FFFFFF'); flower(0.158, 0.235, 0.0, [1, 0.25, 0.1], 0.042, '#FFFFFF'); flower(-0.13, 0.17, 0.085, [-0.9, -0.2, 0.45], 0.028, '#7FD3E8'); flower(0.13, 0.17, 0.085, [0.9, -0.2, 0.45], 0.028, '#7FD3E8'); flower(-0.088, 0.32, 0.03, [-0.55, 0.9, 0.1], 0.026, '#FFE07A'); flower(0.088, 0.32, 0.03, [0.55, 0.9, 0.1], 0.026, '#FFE07A'); flower(0, 0.327, 0.185, [0, 0.9, 0.5], 0.025, '#FFFFFF');
  for (const [x, y, z] of [[-0.15, 0.29, -0.09], [0.15, 0.29, -0.09], [-0.163, 0.17, -0.06], [0.163, 0.17, -0.06]] as V3[]) bead(g, { at: [x, y, z], s: 0.0095, c: '#FFF3DC' }, 5, 3);
  return g;
}
/** The painted stool it stands on: `h` tall. */
export function stool(h = 0.34, r = 0.19): Geo {
  const g = new Geo(); g.turned([[0, h - 0.05], [r * 0.9, h - 0.05], [r, h - 0.035], [r, h - 0.012], [r * 0.94, h], [0, h]], { c: { y: ['#FF9E8A', '#FFC2B0'] } }, 24, 2); g.disc(r * 0.8, { at: [0, h + 0.001, 0], c: '#FFF6E4' }, 24);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + Math.PI / 4; g.taper([[Math.sin(a) * r * 0.62, h - 0.05, Math.cos(a) * r * 0.62], [Math.sin(a) * r * 0.92, 0, Math.cos(a) * r * 0.92]], () => 0.021, { c: { y: [WOOD, WOOD_L] } }, 3, 7); }
  g.ring(r * 0.74, 0.012, { at: [0, h * 0.36, 0], c: WOOD_L }, 20, 6);
  return g;
}

/** The little pot of flowers that gets what is left in a glass. */
export function littlePot(): { pot: Geo; plant: Geo } {
  const pot = new Geo(), plant = new Geo();
  pot.turned([[0, 0], [0.06, 0], [0.07, 0.012], [0.088, 0.1], [0.1, 0.105], [0.102, 0.135], [0.09, 0.14], [0.08, 0.12], [0, 0.118]], { c: { y: ['#3FA9B8', '#8FE0DC'] } }, 20, 2); pot.disc(0.082, { at: [0, 0.122, 0], c: '#8A5E45' }, 16); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; bead(pot, { at: [Math.sin(a) * 0.083, 0.062, Math.cos(a) * 0.083], s: [0.013, 0.013, 0.008], c: '#FFF6E4' }, 6, 4); }
  for (const [a, lean, h, c, r] of [[0.4, 0.045, 0.2, '#FF8FB4', 0.05], [2.4, 0.06, 0.15, '#FFD75E', 0.042], [4.5, 0.055, 0.165, '#FFFFFF', 0.043]] as const) {
    const x = Math.sin(a) * lean, z = Math.cos(a) * lean; plant.taper([[x * 0.2, 0, z * 0.2], [x * 0.7, h * 0.6, z * 0.7], [x, h, z]], () => 0.008, { c: '#6FC27E', sway: [0, 0.12] }, 5, 5); leafy(plant, [x * 0.5, h * 0.35, z * 0.5], [x * 0.5 + Math.sin(a + 1) * 0.075, h * 0.6, z * 0.5 + Math.cos(a + 1) * 0.075], 0.022);
    const w = new Geo(); blossom(w, [0, 0, 0], c, r); plant.merge(w, { at: [x, h + 0.006, z], rot: [0.75, 0, -x * 4] });
  }
  return { pot, plant };
}
