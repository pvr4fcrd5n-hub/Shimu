/**
 * Wallpaper, floor and garden ground patterns: one small Lambert material per surface kind with the
 * pattern drawn procedurally in the fragment shader (crisp at any zoom, no textures). Geometry carries
 * `aPat`, the position in cells (floor and ground: x, z; walls: along the wall, up), so patterns line
 * up with the grid.
 * Colours come from `ItemDef.style.colors` ([base, motif, accent]); the shader keeps motifs soft so
 * furniture reads against them. Lit like everything else (shadows, time of day).
 */
import * as THREE from 'three';
import type { Hex } from '../../core/types';
import { FLOOR_PATTERNS, GROUND_PATTERNS, WALL_PATTERNS } from '../../data/modelKit';
import { FX } from '../kit/material';

export type Surface = 'wall' | 'floor' | 'ground';

/** The look of a place with nothing chosen: warm cream walls, light wooden planks, a mown lawn. */
export const DEFAULT_STYLE: Record<Surface, { pattern: string; colors: Hex[] }> = {
  wall: { pattern: 'plain', colors: ['#FFF0DA', '#FBE3C8', '#F6D2B4'] },
  floor: { pattern: 'planks', colors: ['#F0CD9C', '#D9AC7A', '#E8BE88'] },
  ground: { pattern: 'lawn', colors: ['#A6DC8E', '#7FC98A', '#C9EDA8'] },
};

const LIST: Record<Surface, readonly string[]> = { wall: WALL_PATTERNS, floor: FLOOR_PATTERNS, ground: GROUND_PATTERNS };
/** Grounds that are grass from edge to edge; the others are laid on a lawn and end softly on it. */
const GRASSY = new Set(['lawn', 'meadow', 'clover', 'stardust']);
/** The colour of the grass around (and dripping over the side of) a garden with this ground. */
export function grassOf(style: { pattern: string; colors: Hex[] } | null): Hex {
  const s = style ?? DEFAULT_STYLE.ground;
  return (GRASSY.has(s.pattern) ? s.colors[0] : null) ?? DEFAULT_STYLE.ground.colors[0];
}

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
  } else if ( uPat == 10 ) { // castle wall: big round-edged stones, a row of pennants up high
    vec2 sz = vec2( 1.3, 0.66 );
    float row = floor( q.y / sz.y );
    vec2 g = vec2( q.x / sz.x + 0.5 * mod( row, 2.0 ) + 0.13 * hash12( vec2( row, 5.0 ) ), q.y / sz.y );
    id = floor( g );
    vec2 p = ( fract( g ) - 0.5 ) * sz;
    float h = hash12( id ), d = sdBox( p, sz * 0.5 - 0.035, 0.13 );
    vec3 k = mix( uC0, h > 0.8 ? uC2 : uC1, h > 0.8 ? 0.4 : h * 0.4 );
    k *= 1.0 + 0.035 * smoothstep( -0.1, 0.24, p.y ) - 0.05 * smoothstep( 0.02, -0.3, p.y );
    c = mix( mix( uC0, uC1, 0.85 ) * 0.94, k, fill( d ) );
    // a chip or two in some stones
    c = mix( c, c * 0.955, fill( sdBox( p - vec2( 0.26 - h * 0.5, 0.1 ), vec2( 0.09, 0.022 ), 0.02 ) ) * step( 0.45, hash12( id + 3.0 ) ) );
    float px = q.x / 0.62, sag = 3.98 - 0.13 * ( 1.0 - pow( abs( fract( q.x / 3.72 ) * 2.0 - 1.0 ), 2.0 ) );
    vec2 f = vec2( ( fract( px ) - 0.5 ) * 0.62, q.y - sag );
    float fl = max( abs( f.x ) - 0.25 - f.y * 0.52, max( f.y, - f.y - 0.48 ) );
    c = mix( c, mix( uC2, vec3( 1.0, 0.97, 0.9 ), mod( floor( px ), 2.0 ) * 0.6 ), fill( fl + 0.01 ) * 0.9 );
    c = mix( c, uC1 * 0.86, fill( abs( f.y ) - 0.022 ) );
  } else if ( uPat == 11 ) { // a far valley: hills, a volcano, long-necked friends, big ferns in front
    c = mix( uC0, vec3( 1.0, 0.99, 0.94 ), 0.42 * smoothstep( 1.0, 3.4, q.y ) );
    vec3 far = mix( uC0, uC1, 0.42 ), mid = mix( uC0, uC1, 0.78 );
    float x7 = ( fract( q.x / 7.4 + 0.514 ) - 0.5 ) * 7.4;
    float vol = abs( x7 ) - 0.3 - ( 2.75 - q.y ) * 0.56 - 0.1 * pow( max( 2.75 - q.y, 0.0 ), 2.0 );
    c = mix( c, far, fill( max( vol, q.y - 2.72 + 0.05 * cos( x7 * 9.0 ) ) ) * 0.9 );
    // its little clouds
    c = mix( c, vec3( 1.0, 0.99, 0.95 ), fill( min( length( vec2( x7 - 0.1, q.y - 3.05 ) ) - 0.17, min( length( vec2( x7 - 0.34, q.y - 3.26 ) ) - 0.23, length( vec2( x7 - 0.02, q.y - 3.4 ) ) - 0.15 ) ) ) * 0.85 );
    c = mix( c, far * 0.985, fill( q.y - 1.5 - 0.24 * sin( q.x * 0.9 + 1.0 ) - 0.1 * sin( q.x * 2.1 ) ) );
    // a long-necked friend that walks by, and its little one
    for ( int i = 0; i < 2; i ++ ) {
      float k = i == 0 ? 1.0 : 0.52;
      vec2 p = vec2( ( fract( q.x / 7.4 + ( i == 0 ? 0.973 : 0.176 ) ) - 0.5 ) * 7.4, q.y - 1.42 ) / k;
      float d = length( p * vec2( 0.72, 1.0 ) - vec2( 0.0, 0.42 ) ) - 0.27;
      vec2 n0 = p - vec2( 0.3, 0.5 );
      float t = clamp( dot( n0, vec2( 0.36, 0.86 ) ) / 0.8692, 0.0, 1.0 );
      d = min( d, length( n0 - vec2( 0.36, 0.86 ) * t - vec2( 0.07 * sin( t * 3.14 ), 0.0 ) ) - mix( 0.15, 0.085, t ) );
      d = min( d, length( ( p - vec2( 0.75, 1.38 ) ) * vec2( 0.72, 1.0 ) ) - 0.115 );
      vec2 t0 = p + vec2( 0.28, -0.42 );
      float u = clamp( -t0.x / 0.8, 0.0, 1.0 );
      d = min( d, length( t0 + vec2( 0.8, 0.26 + 0.1 * sin( u * 3.14 ) ) * u ) - mix( 0.15, 0.03, u ) );
      d = min( d, sdBox( p - vec2( -0.2, 0.08 ), vec2( 0.075, 0.2 ), 0.05 ) );
      d = min( d, sdBox( p - vec2( 0.2, 0.08 ), vec2( 0.075, 0.2 ), 0.05 ) );
      c = mix( c, mix( mid, uC2, 0.3 ), fill( d * k ) * 0.92 );
      c = mix( c, uC0, fill( length( p - vec2( 0.79, 1.41 ) ) * k - 0.022 * k ) );
    }
    c = mix( c, mid, fill( q.y - 1.02 - 0.16 * sin( q.x * 1.3 ) - 0.07 * sin( q.x * 3.7 + 1.0 ) ) );
    // ferns that grow from the floor, two rows; leaves that hang from above
    for ( int i = 0; i < 3; i ++ ) {
      float w = i == 0 ? 1.45 : i == 1 ? 1.05 : 1.7;
      float gx = q.x / w + float( i ) * 0.37, cid = floor( gx ), h = hash12( vec2( cid, float( i ) * 7.0 ) );
      float L = i == 0 ? 0.8 + 0.3 * h : i == 1 ? 0.44 + 0.2 * h : 0.4 + 0.3 * h;
      vec2 p = vec2( ( fract( gx ) - 0.5 ) * w, i == 2 ? 4.75 - q.y : q.y + 0.06 );
      float d = 1e3, rib = 1e3;
      for ( int j = 0; j < 5; j ++ ) {
        float a = ( float( j ) - 2.0 ) * 0.5, l = L * ( 1.0 - 0.13 * abs( float( j ) - 2.0 ) ) * 0.5;
        vec2 r = rot2( a ) * p - vec2( 0.0, l );
        float bend = r.x + sign( a ) * 0.16 * pow( max( r.y + l, 0.0 ), 2.0 );
        d = min( d, sdVesica( vec2( bend, r.y ), l * 1.75, l * 1.44 ) );
        rib = min( rib, max( abs( bend ) - 0.011, abs( r.y ) - l * 0.72 ) );
      }
      vec3 k = i == 0 ? mix( uC1, uC2, 0.35 ) : i == 1 ? uC2 : mix( uC1, uC2, 0.6 );
      c = mix( c, k, fill( d ) * 0.94 );
      c = mix( c, mix( k, vec3( 1.0, 1.0, 0.86 ), 0.35 ), fill( rib ) * 0.7 );
    }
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
  } else if ( uPat == 8 ) { // royal carpet: a gold lattice with crowns and stars, upright for the camera
    vec2 s = vec2( q.x - q.y, -( q.x + q.y ) * 0.8 ) * 0.70710678;
    c = mix( uC0, uC2, ( hash12( floor( q * 9.0 ) ) * 0.5 + hash12( floor( q * 4.0 ) + 11.0 ) * 0.5 ) * 0.3 );
    vec2 g = vec2( s.x + s.y, s.x - s.y ) / 1.5;
    id = floor( g );
    vec2 f = fract( g ) - 0.5;
    float e = 0.5 - max( abs( f.x ), abs( f.y ) );
    c = mix( c, uC2, fill( abs( e - 0.09 ) - 0.012 ) * 0.7 );
    c = mix( c, uC1, fill( e - 0.017 ) * 0.9 );
    vec2 co = 0.5 - abs( f );
    c = mix( c, uC1, fill( length( co ) - 0.07 ) );
    c = mix( c, uC0, fill( length( co ) - 0.032 ) );
    // back to an upright frame around the middle of the diamond
    vec2 p = vec2( f.x + f.y, f.x - f.y ) * 0.75;
    if ( mod( id.x + id.y, 2.0 ) < 0.5 ) {
      float d = sdBox( p - vec2( 0.0, -0.115 ), vec2( 0.17, 0.034 ), 0.02 );
      for ( int i = 0; i < 3; i ++ ) {
        float x = ( float( i ) - 1.0 ) * 0.125, top = i == 1 ? 0.15 : 0.1;
        d = min( d, max( abs( p.x - x * ( 1.0 + 0.5 * ( p.y + 0.1 ) ) ) * 1.55 + p.y - top + 0.02, - p.y - 0.09 ) * 0.62 );
        d = min( d, length( p - vec2( x * 1.12, top + 0.005 ) ) - 0.03 );
      }
      c = mix( c, uC1, fill( d ) * 0.95 );
      c = mix( c, uC2, fill( length( p - vec2( 0.0, -0.115 ) ) - 0.02 ) );
    } else c = mix( c, uC1, fill( sdStar5( p, 0.1, 0.48 ) - 0.02 ) * 0.8 );
  } else if ( uPat == 9 ) { // warm earth with the tracks of somebody big and somebody small
    vec2 s = vec2( q.x - q.y, -( q.x + q.y ) * 0.86 ) * 0.70710678;
    float n = hash12( floor( q * 7.0 ) );
    c = mix( uC0, uC1, 0.1 * n + 0.16 * smoothstep( 0.2, 1.0, sin( q.x * 1.3 + sin( q.y * 0.9 ) * 1.6 ) ) );
    vec2 p = stag( s, 0.34, id );
    float h = hash12( id );
    c = mix( c, h > 0.5 ? uC1 : mix( uC0, vec3( 1.0 ), 0.5 ), fill( length( p + ( h - 0.5 ) * 0.12 ) - 0.02 - 0.012 * h ) * step( 0.62, hash12( id + 5.0 ) ) * 0.7 );
    for ( int i = 0; i < 2; i ++ ) {
      float k = i == 0 ? 1.0 : 0.5, w = 3.1;
      vec2 r = rot2( 0.42 ) * s + vec2( i == 0 ? 1.74 : 0.15, 0.0 );
      float lane = floor( r.x / w + 0.5 ), lx = r.x - lane * w + 0.12 * sin( r.y * 0.9 + lane );
      float dir = mod( lane + float( i ), 2.0 ) < 0.5 ? 1.0 : -1.0, st = 0.82 * k;
      float y = r.y * dir + hash12( vec2( lane, 2.0 ) ) * 3.0, sp = floor( y / st ), sd = mod( sp, 2.0 ) * 2.0 - 1.0;
      vec2 f = vec2( lx * dir - sd * 0.24 * k, ( fract( y / st ) - 0.5 ) * st ) / k;
      f = rot2( sd * 0.14 ) * f;
      float d = length( ( f + vec2( 0.0, 0.11 ) ) * vec2( 1.0, 0.92 ) ) - 0.125;
      for ( int j = 0; j < 3; j ++ ) {
        vec2 t = rot2( ( float( j ) - 1.0 ) * 0.62 ) * ( f + vec2( 0.0, 0.12 ) ) - vec2( 0.0, j == 1 ? 0.25 : 0.215 );
        d = min( d, length( t * vec2( 1.0, 0.56 ) ) - 0.062 );
      }
      c = mix( c, mix( uC0, vec3( 1.0, 0.98, 0.9 ), 0.4 ), fill( ( d - 0.02 ) * k ) * 0.55 );
      c = mix( c, uC1 * 0.95, fill( d * k ) * 0.9 );
    }
    // tufts of grass here and there
    p = stag( s + 0.7, 1.55, id );
    vec2 h2 = vec2( hash12( id ), hash12( id + 57.3 ) );
    p -= ( h2 - 0.5 ) * 0.8;
    float d = 1e3;
    for ( int i = 0; i < 3; i ++ ) d = min( d, sdVesica( rot2( ( float( i ) - 1.0 ) * 0.62 ) * p - vec2( 0.0, 0.095 ), 0.125, 0.092 ) );
    c = mix( c, uC2, fill( d ) * step( 0.45, h2.y ) * 0.9 );
  }
  // contact shade along the two walls
  c *= 1.0 - 0.12 * exp( -q.x * 1.6 ) - 0.12 * exp( -q.y * 1.6 );
  return c;
}
`;

/**
 * Garden grounds: q in cells (x, z). The mesh is the whole top of the land, a little bigger than the
 * uN × uN cells where things stand. Motifs are drawn upright for the camera, which looks along -x -z.
 */
const GLSL_GROUND = /* glsl */ `
uniform float uN;
uniform float uGlow;
uniform float uTime;
uniform vec3 uGrass;
vec3 gGlow = vec3( 0.0 );
vec2 hash22( vec2 p ) { return vec2( hash12( p ), hash12( p + 57.3 ) ); }
float vn( vec2 p ) {
  vec2 i = floor( p ), f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( hash12( i ), hash12( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hash12( i + vec2( 0.0, 1.0 ) ), hash12( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
}
/** Cells → a frame seen upright on screen: x to the right, y away from the camera (stretched, since the view looks down at a slant). */
vec2 facing( vec2 q ) { return vec2( q.x - q.y, -( q.x + q.y ) * 0.72 ) * 0.70710678; }
/** Mown grass: soft light and dark drifts, and little tufts of three strokes. */
vec3 lawn( vec2 q, vec3 g ) {
  vec3 dark = g * vec3( 0.74, 0.87, 0.86 ), light = mix( g, vec3( 1.0, 0.98, 0.68 ), 0.36 );
  float n = vn( q * 0.42 ) * 0.62 + vn( q * 1.25 + 9.0 ) * 0.38;
  vec3 c = mix( g, light, smoothstep( 0.52, 0.9, n ) * 0.42 );
  c = mix( c, dark, smoothstep( 0.46, 0.1, n ) * 0.3 );
  vec2 id;
  vec2 p = stag( facing( q ), 0.56, id );
  vec2 h = hash22( id );
  p -= ( h - 0.5 ) * 0.26;
  float d = 1e3;
  for ( int i = 0; i < 3; i ++ ) {
    vec2 r = rot2( ( float( i ) - 1.0 ) * 0.52 + ( h.x - 0.5 ) * 0.3 ) * p;
    d = min( d, sdVesica( r - vec2( 0.0, 0.062 ), 0.085, 0.07 ) );
  }
  return mix( c, h.x > 0.55 ? light : dark, fill( d ) * step( 0.3, h.y ) * 0.5 );
}
/** A round flower with k petals: 1 on the petals, y = 1 on its heart. */
vec2 bloom( vec2 p, float r, float k, float turn ) {
  float a = atan( p.y, p.x ) + turn, l = length( p );
  return vec2( fill( l - r * ( 0.74 + 0.26 * cos( a * k ) ) ), fill( l - r * 0.34 ) );
}
/** Rounded stones side by side: distance to the gap around the stone under p, and where its middle is. */
vec3 stones( vec2 p ) {
  vec2 n = floor( p ), f = fract( p ), mr = vec2( 0.0 );
  float md = 8.0;
  for ( int j = -1; j <= 1; j ++ ) for ( int i = -1; i <= 1; i ++ ) {
    vec2 g = vec2( float( i ), float( j ) ), r = g + hash22( n + g ) * 0.62 + 0.19 - f;
    float d = dot( r, r );
    if ( d < md ) { md = d; mr = r; }
  }
  md = 8.0;
  for ( int j = -1; j <= 1; j ++ ) for ( int i = -1; i <= 1; i ++ ) {
    vec2 g = vec2( float( i ), float( j ) ), r = g + hash22( n + g ) * 0.62 + 0.19 - f, e = r - mr;
    if ( dot( e, e ) > 1e-4 ) {
      float d = dot( 0.5 * ( mr + r ), normalize( e ) );
      // round the corners where three stones meet
      float k = clamp( 0.5 + 0.5 * ( md - d ) / 0.12, 0.0, 1.0 );
      md = mix( md, d, k ) - 0.12 * k * ( 1.0 - k );
    }
  }
  return vec3( md, p + mr );
}
/** Cells inside the place where things stand (it reaches the fences at the back), with a soft wobble. */
float within( vec2 q ) {
  float d = min( min( q.x + 0.55, q.y + 0.55 ), min( uN - q.x, uN - q.y ) + 0.2 );
  // the corners are round
  vec2 k = max( vec2( 1.6 ) - vec2( uN + 0.2 - q.x, uN + 0.2 - q.y ), 0.0 );
  if ( k.x > 0.0 && k.y > 0.0 ) d = min( d, 1.6 - length( k ) );
  return d + ( vn( q * 0.85 + 3.0 ) - 0.5 ) * 0.42;
}
vec3 roomPattern( vec2 q ) {
  vec2 id, s = facing( q );
  vec3 c = lawn( q, uGrass );
  if ( uPat == 1 ) { // a meadow with little flowers
    vec2 p = stag( s, 1.02, id );
    vec2 h = hash22( id );
    p -= ( h - 0.5 ) * 0.5;
    float r = 0.125 + 0.05 * h.x;
    vec2 b = bloom( p, r, h.y > 0.5 ? 6.0 : 5.0, h.x * 6.0 );
    float on = step( 0.24, hash12( id + 4.0 ) );
    c = mix( c, c * vec3( 0.72, 0.84, 0.86 ), fill( length( p + vec2( -0.02, 0.05 ) ) - r * 0.95 ) * on * 0.7 );
    c = mix( c, uC1, b.x * on ); c = mix( c, uC2, b.y * on );
    // buds between them
    p = stag( s + 0.37, 0.7, id );
    p -= ( hash22( id + 2.0 ) - 0.5 ) * 0.34;
    c = mix( c, mix( uC1, uC2, step( 0.6, hash12( id ) ) ), fill( length( p ) - 0.042 ) * step( 0.42, hash12( id + 8.0 ) ) );
  } else if ( uPat == 2 ) { // clover
    vec2 p = stag( s, 0.6, id );
    vec2 h = hash22( id );
    p = rot2( ( h.x - 0.5 ) * 1.6 ) * ( p - ( h - 0.5 ) * 0.16 );
    float r = 0.1 + 0.035 * h.y, d = 1e3;
    for ( int i = 0; i < 3; i ++ ) {
      vec2 l = rot2( float( i ) * 2.0944 ) * p;
      d = min( d, sdHeart( ( l + vec2( 0.0, -0.012 ) ) / r ) * r );
    }
    float on = step( 0.14, hash12( id + 4.0 ) );
    c = mix( c, mix( uC1, uC0, 0.2 + 0.35 * h.x ), fill( d ) * on * 0.85 );
    c = mix( c, mix( uC0, vec3( 1.0 ), 0.35 ), fill( abs( d + r * 0.42 ) - 0.008 ) * fill( d ) * on * 0.5 );
    p = stag( s + 0.9, 2.3, id );
    p -= ( hash22( id + 6.0 ) - 0.5 ) * 1.1;
    vec2 b = bloom( p, 0.12, 9.0, 0.0 );
    c = mix( c, vec3( 1.0, 0.97, 0.98 ), b.x ); c = mix( c, vec3( 0.98, 0.8, 0.88 ), b.y );
  } else if ( uPat == 8 ) { // moonlit grass with stars that wake at night
    vec2 p = stag( s, 1.15, id );
    vec2 h = hash22( id );
    p = rot2( h.x * 1.2 - 0.6 ) * ( p - ( h - 0.5 ) * 0.5 );
    float r = 0.075 + 0.06 * h.y, on = step( 0.3, hash12( id + 4.0 ) );
    float st = fill( sdStar5( p, r, 0.46 ) - 0.02 ) * on;
    float tw = 0.62 + 0.38 * sin( uTime * ( 0.9 + h.x * 1.6 ) + h.y * 40.0 );
    c = mix( c, uC1, exp( - dot( p, p ) * 26.0 ) * on * 0.4 );
    c = mix( c, uC2, st );
    gGlow += uC2 * ( st * 0.55 + exp( - dot( p, p ) * 30.0 ) * on * 0.16 ) * tw * uGlow;
    p = stag( s + 0.6, 0.62, id );
    p -= ( hash22( id + 3.0 ) - 0.5 ) * 0.4;
    float dt = fill( length( p ) - 0.022 ) * step( 0.4, hash12( id + 9.0 ) );
    c = mix( c, mix( uC1, vec3( 1.0 ), 0.45 ), dt );
    gGlow += uC1 * dt * 0.5 * uGlow;
  } else if ( uPat == 3 ) { // sand with ripples, shells and starfish
    float e = within( q );
    float w = sin( s.y * 5.2 + sin( s.x * 1.1 + vn( s * 0.6 ) * 4.0 ) * 1.5 );
    vec3 k = mix( uC0, uC1, smoothstep( 0.2, 1.0, w ) * 0.55 );
    k *= 1.0 - 0.05 * smoothstep( -0.4, -1.0, w );
    vec2 p = stag( s, 0.21, id );
    float h = hash12( id );
    k = mix( k, h > 0.5 ? uC1 : uC0 * 0.86, fill( length( p + ( h - 0.5 ) * 0.09 ) - 0.017 ) * step( 0.5, hash12( id + 5.0 ) ) * 0.7 );
    p = stag( s, 1.75, id );
    vec2 h2 = hash22( id );
    p = rot2( h2.x * 5.0 ) * ( p - ( h2 - 0.5 ) * 0.9 );
    if ( h2.y > 0.62 ) k = mix( k, mix( uC2, uC0, 0.15 ), fill( sdStar5( p, 0.13, 0.42 ) - 0.03 ) );
    else if ( h2.y > 0.22 ) { // a fan shell with its ribs
      vec2 u = p + vec2( 0.0, 0.07 );
      float a = atan( u.x, u.y ), fan = max( length( u ) - 0.165 - 0.012 * cos( a * 9.0 ), abs( a ) - 1.05 );
      k = mix( k, mix( uC2, vec3( 1.0, 0.97, 0.94 ), 0.55 ), fill( min( fan * 1.0, length( u - vec2( 0.0, 0.012 ) ) - 0.035 ) ) );
      k = mix( k, uC2, fill( abs( fract( a * 1.75 + 0.5 ) - 0.5 ) - 0.12 ) * fill( fan + 0.02 ) * 0.55 );
    }
    float in1 = fill( -e );
    c *= 1.0 - 0.13 * smoothstep( -0.34, 0.0, e );
    c = mix( c, k * ( 0.93 + 0.07 * smoothstep( 0.0, 0.3, e ) ), in1 );
  } else if ( uPat == 4 || uPat == 6 ) { // river pebbles; big flat stones with grass between
    float z = uPat == 4 ? 2.15 : 0.78;
    vec3 v = stones( q * z + 5.0 );
    vec2 mid = ( v.yz - 5.0 ) / z;
    float e = within( mid ), h = hash12( floor( v.yz * 13.0 ) );
    float gap = uPat == 4 ? 0.045 : 0.075;
    vec3 k;
    if ( uPat == 4 ) k = h < 0.42 ? uC0 : h < 0.74 ? uC1 : uC2;
    else k = uC0 * ( 0.955 + 0.075 * h );
    // a round top: brighter toward the light, darker into the gap
    vec2 to = ( q - mid ) * z;
    k *= 0.93 + 0.12 * smoothstep( 0.0, 0.3, v.x ) - 0.10 * dot( to, vec2( -0.45, -0.75 ) );
    if ( uPat == 6 ) k *= 0.985 + 0.03 * vn( q * 7.0 );
    float st = fill( gap - v.x ) * step( 0.12, e );
    if ( uPat == 4 ) c = mix( c, uC1 * vec3( 0.7, 0.66, 0.74 ), step( 0.12, e ) * 0.75 );
    else c = mix( c, uC1 * 0.95, 0.25 * step( 0.12, e ) );
    c = mix( c, c * 0.84, fill( gap * 0.2 - v.x ) * step( 0.12, e ) * 0.4 );
    c = mix( c, k, st );
  } else if ( uPat == 5 ) { // a wooden deck with a border board
    float d = sdBox( q - vec2( uN * 0.5 - 0.1 ), vec2( uN * 0.5 + 0.2 ), 0.42 );
    float row = floor( q.y * 1.5 ), len = 4.0;
    float xo = q.x + hash12( vec2( row, 3.0 ) ) * len, pl = floor( xo / len ), h = hash12( vec2( row, pl ) );
    vec3 k = mix( uC0, mix( uC0, uC1, 0.35 ), h );
    k *= 1.0 + 0.022 * sin( ( q.y * 1.5 - row ) * 22.0 + sin( xo * 1.9 + h * 6.0 ) * 1.6 );
    float sy = abs( fract( q.y * 1.5 ) - 0.5 ), sx = abs( fract( xo / len ) - 0.5 ) * len;
    k = mix( k, uC1 * 0.86, max( fill( 0.468 - sy ), fill( len * 0.5 - 0.03 - sx ) ) * 0.85 );
    k = mix( k, uC1 * 0.8, fill( length( vec2( len * 0.5 - 0.14 - sx, sy - 0.26 ) / vec2( 1.0, 1.5 ) ) - 0.03 ) );
    float b = fill( - d - 0.36 );
    k = mix( k, mix( uC0, vec3( 1.0, 0.95, 0.84 ), 0.3 ), b );
    k = mix( k, uC1 * 0.86, fill( abs( d + 0.36 ) - 0.03 ) * 0.9 );
    c *= 1.0 - 0.2 * smoothstep( 0.5, 0.0, d );
    c = mix( c, k, fill( d ) );
  } else if ( uPat == 7 ) { // fallen leaves
    float e = within( q ), dens = smoothstep( -0.5, 1.1, e );
    c = mix( c, uC0, smoothstep( 0.3, 0.62, vn( q * 0.55 + 2.0 ) * 0.7 + 0.3 * dens ) * dens * 0.85 );
    for ( int i = 0; i < 2; i ++ ) {
      float k = float( i );
      vec2 p = stag( s + k * vec2( 0.41, 0.33 ), 0.66 + k * 0.17, id );
      vec2 h = hash22( id + k * 31.0 );
      p = rot2( h.x * 6.2832 ) * ( p - ( h - 0.5 ) * 0.3 );
      float on = step( 0.98 - dens * 0.72, h.y );
      float leaf = sdVesica( p, 0.155, 0.085 );
      vec3 lc = h.x < 0.34 ? uC1 : h.x < 0.7 ? uC2 : mix( uC0, vec3( 1.0, 0.86, 0.45 ), 0.7 );
      c = mix( c, c * 0.84, fill( sdVesica( p + vec2( 0.02, 0.03 ), 0.155, 0.085 ) ) * on * 0.6 );
      c = mix( c, lc, fill( leaf ) * on );
      c = mix( c, lc * 0.82, fill( max( abs( p.x ) - 0.01, abs( p.y ) - 0.17 ) ) * on * 0.8 );
    }
  }
  // shade at the foot of the house and along the two fences
  float hd = max( sdBox( q - vec2( -3.34, 3.76 ), vec2( 2.9, 3.5 ), 0.2 ), 0.0 );
  c *= 1.0 - 0.2 * exp( - hd * 2.4 );
  c *= 1.0 - 0.1 * exp( - abs( q.y + 0.2 ) * 2.2 ) - 0.1 * exp( - abs( q.x + 0.2 ) * 2.2 ) * smoothstep( 7.2, 7.8, q.y );
  return c;
}
`;

export interface PatternUniforms {
  uPat: { value: number };
  uC0: { value: THREE.Color }; uC1: { value: THREE.Color }; uC2: { value: THREE.Color };
  /** Ground only: cells per side of the place where things stand, and the colour of the grass around it. */
  uN: { value: number }; uGrass: { value: THREE.Color };
}

/** A material that draws wallpaper ('wall'), a floor ('floor') or a garden's ground ('ground'); geometry needs `aPat`. */
export function patternMaterial(surface: Surface): THREE.MeshLambertMaterial & { userData: { u: PatternUniforms } } {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const u: PatternUniforms = { uPat: { value: 0 }, uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() }, uN: { value: 10 }, uGrass: { value: new THREE.Color(DEFAULT_STYLE.ground.colors[0]) } };
  m.userData.u = u;
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, u);
    if (surface === 'ground') { shader.uniforms.uGlow = FX.uGlow; shader.uniforms.uTime = FX.uTime; }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aPat;\nvarying vec2 vPat;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPat = aPat;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + GLSL_COMMON + (surface === 'wall' ? GLSL_WALL : surface === 'floor' ? GLSL_FLOOR : GLSL_GROUND))
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= roomPattern( vPat );');
    if (surface === 'ground') shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gGlow;');
  };
  m.customProgramCacheKey = () => 'shimu-room-' + surface;
  return m as THREE.MeshLambertMaterial & { userData: { u: PatternUniforms } };
}

/** Point a pattern material at a style (unknown pattern names fall back to the first one). */
export function setPattern(u: PatternUniforms, surface: Surface, style: { pattern: string; colors: Hex[] } | null): void {
  const s = style ?? DEFAULT_STYLE[surface];
  u.uPat.value = Math.max(0, LIST[surface].indexOf(s.pattern));
  const base = DEFAULT_STYLE[surface].colors;
  const c0 = s.colors[0] ?? base[0];
  u.uC0.value.set(c0);
  u.uC1.value.set(s.colors[1] ?? s.colors[0] ?? base[1]);
  u.uC2.value.set(s.colors[2] ?? s.colors[1] ?? s.colors[0] ?? base[2]);
  if (surface === 'ground') u.uGrass.value.set(grassOf(style));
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
