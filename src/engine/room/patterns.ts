/**
 * Wallpaper and floor patterns: one small Lambert material per surface kind with the pattern drawn
 * procedurally in the fragment shader (crisp at any zoom, no textures). Geometry carries `aPat`, the
 * position in room cells (floor: x, z; walls: along the wall, up), so patterns line up with the grid.
 * Colours come from `ItemDef.style.colors` ([base, motif, accent]); the shader keeps motifs soft so
 * furniture reads against them. Lit like everything else (shadows, time of day).
 */
import * as THREE from 'three';
import type { Hex } from '../../core/types';
import { FLOOR_PATTERNS, WALL_PATTERNS } from '../../data/modelKit';

export type Surface = 'wall' | 'floor';

/** The look of a room with `wall: null` / `floor: null`: warm cream walls, light wooden planks. */
export const DEFAULT_STYLE: Record<Surface, { pattern: string; colors: Hex[] }> = {
  wall: { pattern: 'plain', colors: ['#FFF0DA', '#FBE3C8', '#F6D2B4'] },
  floor: { pattern: 'planks', colors: ['#F0CD9C', '#D9AC7A', '#E8BE88'] },
};

const GLSL_COMMON = /* glsl */ `
uniform int uPat;
uniform vec3 uC0;
uniform vec3 uC1;
uniform vec3 uC2;
varying vec2 vPat;
float hash12( vec2 p ) { vec3 p3 = fract( vec3( p.xyx ) * 0.1031 ); p3 += dot( p3, p3.yzx + 33.33 ); return fract( ( p3.x + p3.y ) * p3.z ); }
float dot2( vec2 v ) { return dot( v, v ); }
/** 1 inside (d < 0), anti-aliased over one pixel. */
float fill( float d ) { float w = max( fwidth( d ), 1e-4 ) * 0.8; return 1.0 - smoothstep( -w, w, d ); }
float sdBox( vec2 p, vec2 b, float r ) { vec2 q = abs( p ) - b + r; return length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) - r; }
float sdStar5( vec2 p, float r, float rf ) {
  const vec2 k1 = vec2( 0.809016994375, -0.587785252292 );
  const vec2 k2 = vec2( -k1.x, k1.y );
  p.x = abs( p.x );
  p -= 2.0 * max( dot( k1, p ), 0.0 ) * k1;
  p -= 2.0 * max( dot( k2, p ), 0.0 ) * k2;
  p.x = abs( p.x );
  p.y -= r;
  vec2 ba = rf * vec2( -k1.y, k1.x ) - vec2( 0.0, 1.0 );
  float h = clamp( dot( p, ba ) / dot( ba, ba ), 0.0, r );
  return length( p - ba * h ) * sign( p.y * ba.x - p.x * ba.y );
}
float sdHeart( vec2 p ) {
  p.x = abs( p.x );
  if ( p.y + p.x > 1.0 ) return sqrt( dot2( p - vec2( 0.25, 0.75 ) ) ) - sqrt( 2.0 ) / 4.0;
  return sqrt( min( dot2( p - vec2( 0.0, 1.0 ) ), dot2( p - 0.5 * max( p.x + p.y, 0.0 ) ) ) ) * sign( p.x - p.y );
}
float sdVesica( vec2 p, float r, float d ) {
  p = abs( p );
  float b = sqrt( r * r - d * d );
  return ( ( p.y - b ) * d > p.x * b ) ? length( p - vec2( 0.0, b ) ) : length( p - vec2( -d, 0.0 ) ) - r;
}
float sdHex( vec2 p, float r ) {
  const vec3 k = vec3( -0.866025404, 0.5, 0.577350269 );
  p = abs( p );
  p -= 2.0 * min( dot( k.xy, p ), 0.0 ) * k.xy;
  p -= vec2( clamp( p.x, -k.z * r, k.z * r ), r );
  return length( p ) * sign( p.y );
}
mat2 rot2( float a ) { float c = cos( a ), s = sin( a ); return mat2( c, -s, s, c ); }
/** Staggered grid of period s: local point centred in its cell, and the cell id. */
vec2 stag( vec2 q, float s, out vec2 id ) { vec2 g = q / s; g.x += 0.5 * mod( floor( g.y ), 2.0 ); id = floor( g ); return ( fract( g ) - 0.5 ) * s; }
float cloudD( vec2 p ) {
  float d = length( p - vec2( -0.17, -0.02 ) ) - 0.13;
  d = min( d, length( p - vec2( 0.0, 0.05 ) ) - 0.18 );
  d = min( d, length( p - vec2( 0.18, -0.01 ) ) - 0.12 );
  return min( d, sdBox( p - vec2( 0.0, -0.07 ), vec2( 0.3, 0.07 ), 0.07 ) );
}
`;

/** Wallpapers: q in cells (x along the wall, y up). */
const GLSL_WALL = /* glsl */ `
vec3 roomPattern( vec2 q ) {
  vec3 c = uC0;
  vec2 id;
  if ( uPat == 1 ) { // stripes, with a thin accent line between
    float s = fract( q.x * 1.0 ) - 0.5;
    c = mix( c, uC1, fill( abs( s ) - 0.17 ) * 0.62 );
    c = mix( c, uC2, fill( abs( abs( s ) - 0.42 ) - 0.018 ) * 0.4 );
  } else if ( uPat == 2 ) { // dots
    vec2 p = stag( q, 0.62, id );
    c = mix( c, uC1, fill( length( p ) - 0.085 ) * 0.7 );
  } else if ( uPat == 3 ) { // stars
    vec2 p = stag( q, 0.95, id );
    float h = hash12( id );
    p = rot2( h * 1.2 - 0.6 ) * p;
    c = mix( c, h > 0.5 ? uC1 : uC2, fill( sdStar5( p, 0.13, 0.48 ) - 0.02 ) * 0.72 );
  } else if ( uPat == 4 ) { // clouds
    vec2 p = stag( q * vec2( 1.0, 1.15 ), 1.45, id );
    p += ( vec2( hash12( id ), hash12( id + 7.0 ) ) - 0.5 ) * 0.25;
    c = mix( c, uC1, fill( cloudD( p * 1.1 ) ) * 0.65 );
  } else if ( uPat == 5 ) { // waves
    float y = q.y * 1.3 + sin( q.x * 3.14159 ) * 0.16;
    float band = fract( y ) - 0.5;
    c = mix( c, mod( floor( y ), 2.0 ) < 0.5 ? uC1 : uC2, fill( abs( band ) - 0.11 ) * 0.6 );
  } else if ( uPat == 6 ) { // leaves
    vec2 p = stag( q, 0.8, id );
    float h = hash12( id );
    p = rot2( ( h > 0.5 ? 0.7 : -0.7 ) + h * 0.3 ) * p;
    float leaf = sdVesica( p, 0.16, 0.1 );
    c = mix( c, uC1, fill( leaf ) * 0.62 );
    c = mix( c, uC2, fill( max( abs( p.x ) - 0.012, abs( p.y ) - 0.12 ) ) * fill( leaf ) * 0.35 );
  } else if ( uPat == 7 ) { // hearts
    vec2 p = stag( q, 0.82, id );
    float h = hash12( id );
    p = rot2( h * 0.5 - 0.25 ) * p;
    c = mix( c, h > 0.35 ? uC1 : uC2, fill( sdHeart( p * 5.2 + vec2( 0.0, 0.5 ) ) / 5.2 ) * 0.62 );
  } else if ( uPat == 8 ) { // gingham checks
    float a = fill( abs( fract( q.x ) - 0.5 ) - 0.25 ), b = fill( abs( fract( q.y ) - 0.5 ) - 0.25 );
    c = mix( c, uC1, ( a + b ) * 0.3 );
  } else if ( uPat == 9 ) { // little rainbows
    vec2 p = stag( q, 1.3, id );
    p.y += 0.1;
    float r = length( p );
    float up = fill( -p.y );
    c = mix( c, uC1, fill( abs( r - 0.27 ) - 0.04 ) * up * 0.7 );
    c = mix( c, uC2, fill( abs( r - 0.19 ) - 0.04 ) * up * 0.7 );
    c = mix( c, mix( uC1, vec3( 1.0, 0.95, 0.8 ), 0.5 ), fill( abs( r - 0.11 ) - 0.04 ) * up * 0.6 );
  }
  // soft light: a touch lighter up high, a soft shade into the corner and down at the floor
  c *= 1.0 + 0.035 * clamp( q.y / 4.6, 0.0, 1.0 );
  c *= 1.0 - 0.09 * exp( -q.x * 1.8 ) - 0.07 * exp( -q.y * 2.2 );
  return c;
}
`;

/** Floors: q in cells (x, z). */
const GLSL_FLOOR = /* glsl */ `
vec3 roomPattern( vec2 q ) {
  vec3 c = uC0;
  vec2 id;
  if ( uPat == 0 ) { // planks: two per cell, running along x, staggered joints
    float row = floor( q.y * 2.0 );
    float len = 3.0;
    float xo = q.x + hash12( vec2( row, 3.0 ) ) * len;
    float plank = floor( xo / len );
    float h = hash12( vec2( row, plank ) );
    c = mix( uC0, uC2, h * 0.55 );
    float grain = sin( ( q.y * 2.0 - row ) * 30.0 + sin( xo * 2.3 + h * 6.0 ) * 1.4 );
    c *= 1.0 - 0.018 * grain;
    float sy = abs( fract( q.y * 2.0 ) - 0.5 );
    float sx = abs( fract( xo / len ) - 0.5 ) * len;
    float seam = max( fill( 0.475 - sy ) * 0.9, fill( len * 0.5 - 0.035 - sx ) );
    c = mix( c, uC1, seam * 0.75 );
  } else if ( uPat == 1 ) { // tiles
    vec2 p = fract( q ) - 0.5;
    id = floor( q );
    float d = sdBox( p, vec2( 0.46 ), 0.09 );
    c = mix( uC1, uC0 * ( 0.97 + 0.06 * hash12( id ) ), fill( d ) );
    c = mix( c, c * 1.05, fill( sdBox( p - vec2( -0.12, -0.12 ), vec2( 0.2 ), 0.12 ) ) * 0.4 );
  } else if ( uPat == 2 ) { // checks
    vec2 f = floor( q );
    float k = mod( f.x + f.y, 2.0 );
    vec2 p = fract( q ) - 0.5;
    c = mix( uC0, uC1, k * 0.8 );
    c = mix( c, c * 0.95, 1.0 - fill( sdBox( p, vec2( 0.49 ), 0.1 ) ) );
  } else if ( uPat == 3 ) { // carpet: soft fluffy speckle and a tufted grid
    vec2 g = floor( q * 9.0 );
    float n = hash12( g ) * 0.5 + hash12( floor( q * 4.0 ) + 11.0 ) * 0.5;
    c = mix( uC0, uC1, n * 0.28 );
    vec2 p = fract( q * 2.0 ) - 0.5;
    c = mix( c, uC2, fill( length( p ) - 0.06 ) * 0.25 );
  } else if ( uPat == 4 ) { // petate: woven palm, basket weave
    vec2 f = floor( q );
    float k = mod( f.x + f.y, 2.0 );
    vec2 p = fract( q );
    float s = k < 0.5 ? p.y : p.x;
    float strip = abs( fract( s * 3.0 ) - 0.5 );
    c = mix( uC0, uC1, 0.22 + 0.2 * k );
    c *= 1.0 - 0.09 * fill( 0.44 - strip );
    c *= 0.97 + 0.05 * hash12( f * 3.0 + floor( s * 3.0 ) );
    c = mix( c, uC1 * 0.9, 1.0 - fill( sdBox( p - 0.5, vec2( 0.495 ), 0.02 ) ) );
  } else if ( uPat == 5 ) { // hexagon tiles
    vec2 s = vec2( 1.0, 1.7320508 ) * 0.62;
    vec2 a = mod( q, s ) - s * 0.5;
    vec2 b = mod( q - s * 0.5, s ) - s * 0.5;
    vec2 p = dot( a, a ) < dot( b, b ) ? a : b;
    vec2 cid = q - p;
    float d = sdHex( p.yx, 0.27 ) ;
    c = mix( uC1, uC0 * ( 0.97 + 0.06 * hash12( floor( cid * 7.0 ) ) ), fill( d + 0.015 ) );
  } else if ( uPat == 6 ) { // clouds
    vec2 p = stag( q, 1.6, id );
    p += ( vec2( hash12( id ), hash12( id + 3.0 ) ) - 0.5 ) * 0.3;
    c = mix( c, uC1, fill( cloudD( p ) ) * 0.6 );
  } else if ( uPat == 7 ) { // sand with ripples and speckles
    float r = sin( q.y * 5.0 + sin( q.x * 1.7 ) * 1.2 );
    c = mix( uC0, uC1, smoothstep( 0.6, 1.0, r ) * 0.25 );
    vec2 p = stag( q, 0.23, id );
    float h = hash12( id );
    c = mix( c, h > 0.5 ? uC1 : uC2, fill( length( p + ( h - 0.5 ) * 0.08 ) - 0.016 ) * step( 0.55, hash12( id + 5.0 ) ) * 0.6 );
  }
  // contact shade along the two walls
  c *= 1.0 - 0.12 * exp( -q.x * 1.6 ) - 0.12 * exp( -q.y * 1.6 );
  return c;
}
`;

export interface PatternUniforms {
  uPat: { value: number };
  uC0: { value: THREE.Color }; uC1: { value: THREE.Color }; uC2: { value: THREE.Color };
}

/** A material that draws the room's wallpaper ('wall') or floor ('floor'); geometry needs `aPat`. */
export function patternMaterial(surface: Surface): THREE.MeshLambertMaterial & { userData: { u: PatternUniforms } } {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const u: PatternUniforms = { uPat: { value: 0 }, uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() } };
  m.userData.u = u;
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aPat;\nvarying vec2 vPat;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPat = aPat;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + GLSL_COMMON + (surface === 'wall' ? GLSL_WALL : GLSL_FLOOR))
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= roomPattern( vPat );');
  };
  m.customProgramCacheKey = () => 'shimu-room-' + surface;
  return m as THREE.MeshLambertMaterial & { userData: { u: PatternUniforms } };
}

/** Point a pattern material at a style (unknown pattern names fall back to the first one). */
export function setPattern(u: PatternUniforms, surface: Surface, style: { pattern: string; colors: Hex[] } | null): void {
  const s = style ?? DEFAULT_STYLE[surface];
  const list = surface === 'wall' ? WALL_PATTERNS : FLOOR_PATTERNS;
  u.uPat.value = Math.max(0, list.indexOf(s.pattern));
  const base = DEFAULT_STYLE[surface].colors;
  const c0 = s.colors[0] ?? base[0];
  u.uC0.value.set(c0);
  u.uC1.value.set(s.colors[1] ?? s.colors[0] ?? base[1]);
  u.uC2.value.set(s.colors[2] ?? s.colors[1] ?? s.colors[0] ?? base[2]);
}

/** Flat rectangle with `aPat` filled from its corners: (u0, v0) at `a`, growing along `du` and `dv`. */
export function patternQuad(a: THREE.Vector3, du: THREE.Vector3, dv: THREE.Vector3, pat0: [number, number], pat1: [number, number], segU = 1, segV = 1): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], pat: number[] = [], idx: number[] = [];
  const n = new THREE.Vector3().crossVectors(du, dv).normalize();
  for (let j = 0; j <= segV; j++) for (let i = 0; i <= segU; i++) {
    const s = i / segU, t = j / segV;
    pos.push(a.x + du.x * s + dv.x * t, a.y + du.y * s + dv.y * t, a.z + du.z * s + dv.z * t);
    nor.push(n.x, n.y, n.z);
    pat.push(pat0[0] + (pat1[0] - pat0[0]) * s, pat0[1] + (pat1[1] - pat0[1]) * t);
  }
  for (let j = 0; j < segV; j++) for (let i = 0; i < segU; i++) {
    const k = j * (segU + 1) + i;
    idx.push(k, k + 1, k + segU + 2, k, k + segU + 2, k + segU + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aPat', new THREE.Float32BufferAttribute(pat, 2));
  g.setIndex(idx);
  return g;
}
