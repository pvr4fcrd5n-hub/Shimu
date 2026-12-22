/**
 * A flower as it is in the light nobody sees: six petals, a heart, and a drawing in them (docs/GAME_DESIGN.md, "El
 * secreto del Faro"). The flowers of the islands wear it when that light is near (src/engine/world/blooms.ts), and
 * Ultravioleta always has one on her head (./sprite.ts). The middle is the origin and `r` of `flower` is 1.
 */
import * as THREE from 'three';
import { TAU } from '../kit/math';

/**
 * `petal( p, part, kind, open, seed, time )`: the colour that reaches the screen, and how much of it is there.
 * p = the flat place in the flower, part 1 = petals, 2 = the heart. Drawings: 0 paths that lead to the honey,
 * 1 a target, 2 dots, 3 a star, 4 a heart in every petal.
 */
export const PETAL_GLSL = /* glsl */ `
const vec3 WHITE = vec3( 0.957, 0.965, 1.0 ), MINT = vec3( 0.561, 1.0, 0.902 ), LEMON = vec3( 1.0, 0.949, 0.541 ), PINK = vec3( 1.0, 0.608, 0.91 );
const vec3 DEEP = vec3( 0.2, 0.135, 0.56 ), SOFT = vec3( 0.357, 0.263, 0.816 );
float aa;
float cov( float d ) { return 1.0 - smoothstep( -aa, aa, d ); }
float dot2( vec2 v ) { return dot( v, v ); }
float heart( vec2 p ) { // point down, 1 tall
  p.x = abs( p.x );
  if ( p.y + p.x > 1.0 ) return sqrt( dot2( p - vec2( 0.25, 0.75 ) ) ) - 0.3536;
  return sqrt( min( dot2( p - vec2( 0.0, 1.0 ) ), dot2( p - 0.5 * max( p.x + p.y, 0.0 ) ) ) ) * sign( p.x - p.y );
}
vec4 petal( vec2 p, float part, float kind, float open, float seed, float uTime ) {
  float d = length( p );
  aa = 0.75 * max( length( dFdx( p ) ), length( dFdy( p ) ) );
  // it opens from the heart to the tips
  float front = open * 1.75, on = 1.0 - smoothstep( front - 0.16, front, d );
  // the petal this is, and where in it: along it from the heart, and across
  float a = floor( atan( p.y, p.x ) / 1.0471976 + 0.5 ) * 1.0471976;
  vec2 q = vec2( cos( a ) * p.x + sin( a ) * p.y, -sin( a ) * p.x + cos( a ) * p.y );
  float w = abs( q.y ), rim = length( vec2( ( q.x - 0.75 ) / 0.66, q.y / 0.45 ) );
  vec3 c = mix( DEEP, SOFT, smoothstep( 0.35, 1.3, d ) );
  c = mix( c, vec3( 0.56, 0.45, 1.0 ), 0.85 * smoothstep( 0.78, 1.0, rim ) );
  vec3 ink = WHITE, mid = PINK; float l = 0.0;
  if ( kind < 0.5 ) { // paths that lead to the honey
    float bend = 0.24 * sin( clamp( ( q.x - 0.4 ) / 0.92, 0.0, 1.0 ) * 2.5 );
    l = max( cov( max( w - 0.052, q.x - 1.24 ) ), cov( max( abs( w - bend ) - 0.047, q.x - 1.1 ) ) );
    ink = mix( MINT, WHITE, smoothstep( 0.5, 1.1, q.x ) ); mid = LEMON;
  } else if ( kind < 1.5 ) { // a target
    l = max( cov( abs( d - 0.64 ) - 0.075 ), max( cov( abs( d - 0.93 ) - 0.07 ), cov( abs( d - 1.2 ) - 0.06 ) ) );
    ink = d < 0.79 ? LEMON : d < 1.07 ? PINK : WHITE; mid = MINT;
  } else if ( kind < 2.5 ) { // dots, smaller and smaller towards the heart
    l = max( cov( length( q - vec2( 1.14, 0.0 ) ) - 0.145 ), max( cov( length( q - vec2( 0.83, 0.0 ) ) - 0.1 ), max( cov( length( q - vec2( 0.6, 0.0 ) ) - 0.066 ), cov( length( vec2( q.x - 0.93, w - 0.24 ) ) - 0.07 ) ) ) );
    ink = q.x > 1.0 ? WHITE : MINT; mid = PINK;
  } else if ( kind < 3.5 ) { // a star that reaches into every petal
    float s = w - 0.27 * ( 1.0 - q.x / 1.27 );
    l = cov( s * 0.96 ); ink = mix( WHITE, LEMON, smoothstep( 0.45, 0.95, q.x ) );
    float line = cov( abs( s - 0.1 ) - 0.026 ) * step( q.x, 1.3 ); c = mix( c, PINK, line * 0.9 ); mid = PINK;
  } else { // a heart in every petal
    l = cov( heart( vec2( q.y, q.x - 0.58 ) / 0.56 ) * 0.56 );
    ink = mix( PINK, vec3( 1.0, 0.82, 0.97 ), smoothstep( 0.75, 1.1, q.x ) ); mid = WHITE;
  }
  if ( part > 1.5 ) { c = mix( mid, WHITE, cov( length( p ) - 0.17 ) * 0.9 ); c = mix( c, SOFT, smoothstep( 0.36, 0.44, d ) * 0.55 ); l = 0.0; }
  // light runs along the drawing, slowly, from the tips to the heart
  float run = 0.5 + 0.5 * sin( d * 5.0 + uTime * 2.6 + seed * 3.0 );
  c = mix( c, ink * ( 0.92 + 0.12 * run ), l );
  c += vec3( 0.75, 0.7, 1.0 ) * smoothstep( front - 0.34, front - 0.06, d ) * ( 1.0 - smoothstep( 0.8, 1.0, open ) );
  return vec4( c, on );
}
`;

/** Its shape, written into `g`: a sheet for the halo behind (if asked for), six petals, the heart on top; `aPart` says which is which. */
export function petals<T extends THREE.BufferGeometry>(g: T, halo: boolean): T {
  const pos: number[] = [], part: number[] = [], idx: number[] = [];
  const v = (x: number, y: number, z: number, p: number): number => { pos.push(x, y, z); part.push(p); return part.length - 1; };
  if (halo) { const q = [v(-1, 0, -1, 0), v(1, 0, -1, 0), v(1, 0, 1, 0), v(-1, 0, 1, 0)]; idx.push(q[0]!, q[1]!, q[2]!, q[0]!, q[2]!, q[3]!); }
  const dome = (cx: number, cz: number, a: number, rx: number, rz: number, h: number, y: number, p: number, n: number): void => {
    const k = Math.cos(a), s = Math.sin(a), RING = [0.6, 0.9, 1], mid = v(cx, y + h, cz, p), rows: number[][] = [];
    for (const t of RING) rows.push(Array.from({ length: n }, (_, i) => { const b = (i / n) * TAU, u = Math.cos(b) * t * rx, w = Math.sin(b) * t * rz; return v(cx + u * k - w * s, y + h * Math.sqrt(Math.max(0, 1 - t * t)) * 0.96, cz + u * s + w * k, p); }));
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n; idx.push(mid, rows[0]![j]!, rows[0]![i]!);
      for (let r = 0; r < 2; r++) idx.push(rows[r]![i]!, rows[r]![j]!, rows[r + 1]![i]!, rows[r]![j]!, rows[r + 1]![j]!, rows[r + 1]![i]!);
    }
  };
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; dome(Math.cos(a) * 0.75, Math.sin(a) * 0.75, a, 0.66, 0.45, 0.34, 0.0, 1, 15); }
  dome(0, 0, 0, 0.44, 0.44, 0.3, 0.2, 2, 12);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1)); g.setIndex(idx);
  return g;
}

