/**
 * The face of the little lights: eyes, brows, cheeks, mouth and a tear, drawn by a shader from distances, so the
 * edges are clean at any size and one feeling eases into the next. The same faces the scenes show in their bubbles
 * (src/ui/screens/story/Faces.tsx). Flat coordinates, seen from the front: x and y with the body's radius as 1.
 */
import * as THREE from 'three';
import type { Feel } from '../../data/campaign/types';
import { col, type ColorLike } from '../kit/palette';
import { clamp, damp, smoothstep } from '../kit/math';

export const FACE_GLSL = /* glsl */ `
uniform vec4 uEyes;   // open, bend (over 0 = laughing, under 0 = asleep), size, lashes
uniform vec4 uLook;   // x, y, cheeks, tear
uniform vec4 uBrows;  // seen, height, slant, one higher than the other
uniform vec4 uSmile;  // half width, curve, open, round
uniform vec4 uAlso;   // waves in the mouth, to the side, time, height of the face
uniform vec3 uInk; uniform vec3 uCheek;

float fAA;
float fcov( float d ) { return 1.0 - smoothstep( -fAA, fAA, d ); }
float fell( vec2 p, vec2 r ) { float a = length( p / r ), b = length( p / ( r * r ) ); return b < 1e-4 ? -min( r.x, r.y ) : a * ( a - 1.0 ) / b; }
float fseg( vec2 p, vec2 a, vec2 b, float ra, float rb ) { vec2 pa = p - a, ba = b - a; float h = clamp( dot( pa, ba ) / dot( ba, ba ), 0.0, 1.0 ); return length( pa - ba * h ) - mix( ra, rb, h ); }
void flay( inout vec4 c, vec3 s, float a ) { a = clamp( a, 0.0, 1.0 ); float A = a + c.a * ( 1.0 - a ); c.rgb = A > 0.0001 ? ( s * a + c.rgb * c.a * ( 1.0 - a ) ) / A : s; c.a = A; }
// a line that hangs from (-w, 0) and (w, 0), s deep in the middle (under 0 it arches up)
float farc( vec2 p, float w, float s ) {
  p.x = abs( p.x ); if ( s < 0.0 ) { p.y = -p.y; s = -s; }
  s = max( s, 0.004 );
  float R = ( w * w + s * s ) / ( 2.0 * s ); vec2 q = p - vec2( 0.0, R - s );
  return atan( q.x, -q.y ) <= atan( w, R - s ) ? abs( length( q ) - R ) : length( p - vec2( w, 0.0 ) );
}
// the same, with a wave in it
float fwave( vec2 p, float w, float v ) {
  float x = clamp( p.x, -w, w ), u = x / w * 3.14159, dy = v * cos( u ) * 3.14159 / w;
  return abs( p.x ) > w ? length( p - vec2( x, 0.0 ) ) : abs( p.y - v * sin( u ) ) / sqrt( 1.0 + dy * dy );
}

vec4 storyFace( vec2 at ) {
  vec4 c = vec4( uInk, 0.0 );
  fAA = 0.8 * max( length( dFdx( at ) ), length( dFdy( at ) ) );
  vec2 p = at - vec2( 0.0, uAlso.w );
  float side = p.x < 0.0 ? -1.0 : 1.0;
  vec2 m = vec2( abs( p.x ), p.y );
  // cheeks: powder, not stickers
  flay( c, uCheek, uLook.z * smoothstep( 1.0, 0.2, length( ( m - vec2( 0.58, -0.17 ) ) / vec2( 0.2, 0.125 ) ) ) );

  // eyes: the one that closes is the same one bending into a line
  float open = clamp( uEyes.x, 0.0, 1.0 ), shut = 1.0 - open;
  vec2 r = vec2( 0.125, 0.172 ) * uEyes.z, q = vec2( p.x - side * 0.31, p.y - 0.06 ) - uLook.xy;
  vec2 e = vec2( q.x * side, q.y );
  float u = clamp( e.x / ( r.x * 1.2 ), -1.25, 1.25 );
  e.y -= shut * uEyes.y * ( 0.62 - u * u );
  float d = fell( e, vec2( r.x * ( 1.0 + 0.24 * shut ), max( r.y * open, 0.031 ) ) );
  float eye = fcov( d );
  flay( c, uInk, eye );
  // a warm light low in the eye, and the two sparks: on the same side of both
  c.rgb = mix( c.rgb, c.rgb * 2.6 + vec3( 0.05, 0.02, 0.07 ), eye * open * 0.6 * smoothstep( 1.0, 0.1, length( ( e + vec2( 0.0, r.y * 0.5 ) ) / vec2( r.x * 0.8, r.y * 0.5 ) ) ) );
  float s1 = fcov( fell( q - r * vec2( 0.3, 0.36 ), vec2( r.x * 0.4 ) ) ), s2 = fcov( fell( q - r * vec2( -0.34, -0.36 ), vec2( r.x * 0.19 ) ) );
  c.rgb = mix( c.rgb, vec3( 1.0 ), max( s1, s2 * 0.8 ) * eye * open * open );
  if ( uEyes.w > 0.01 && side > 0.0 ) {
    float l = min( fseg( q, r * vec2( 0.62, 0.66 ), r * vec2( 1.56, 1.2 ), 0.024, 0.008 ), fseg( q, r * vec2( 0.86, 0.3 ), r * vec2( 1.86, 0.52 ), 0.022, 0.007 ) );
    flay( c, uInk, uEyes.w * fcov( l ) );
  }

  // brows, only when there is something to say
  if ( uBrows.x > 0.01 ) {
    vec2 b = vec2( m.x - 0.32, p.y - 0.06 - r.y - 0.1 - uBrows.y - uBrows.w * max( 0.0, side ) );
    float bs = sin( uBrows.z ), bc = cos( uBrows.z );
    b = vec2( bc * b.x + bs * b.y, -bs * b.x + bc * b.y );
    flay( c, uInk, uBrows.x * fcov( farc( b, 0.115, -0.034 ) - 0.024 ) );
  }

  // the mouth
  vec2 o = p - vec2( uAlso.y, -0.24 );
  float w = uSmile.x, op = uSmile.z, rd = uSmile.w;
  if ( op > 0.02 ) {
    // open: a smile with room in it, or a round one
    float deep = 0.06 + 0.25 * op;
    float x = clamp( o.x / w, -1.0, 1.0 ), bottom = -deep * sqrt( max( 0.0, 1.0 - x * x ) ), top = -0.035 * ( 1.0 - x * x );
    float laugh = max( max( o.y - 0.03 - top, bottom - o.y + 0.03 ), abs( o.x ) - w );
    float ring = fell( o - vec2( 0.0, -0.05 ), vec2( 0.075 + 0.02 * op, 0.05 + 0.075 * op ) );
    float inside = mix( laugh, ring, rd ), a = fcov( inside );
    flay( c, vec3( 0.29, 0.04, 0.11 ), max( a, fcov( inside - 0.022 ) * 0.92 ) );
    flay( c, vec3( 1.0, 0.36, 0.45 ), a * fcov( fell( o - mix( vec2( 0.0, 0.03 - deep ), vec2( 0.0, -0.05 - 0.075 * op ), rd ), vec2( w * 0.62, 0.035 + 0.06 * op ) ) ) );
  } else {
    float s = 0.1 * uSmile.y;
    float l = uAlso.x > 0.006 ? mix( farc( o - vec2( 0.0, s * 0.35 ), w, s ), fwave( o, w, uAlso.x ), smoothstep( 0.006, 0.026, uAlso.x ) ) : farc( o - vec2( 0.0, s * 0.35 ), w, s );
    flay( c, uInk, fcov( l - 0.0265 ) );
  }

  // a tear that swells, runs down the cheek and starts again
  if ( uLook.w > 0.02 ) {
    float t = fract( uAlso.z * 0.42 ), run = smoothstep( 0.35, 1.0, t );
    vec2 k = p - vec2( 0.47 + 0.06 * run, -0.1 - run * 0.42 );
    float size = 0.075 * smoothstep( 0.0, 0.3, t );
    float drop = min( length( k ) - size, fseg( k, vec2( 0.0, size * 0.55 ), vec2( 0.0, size * 1.9 ), size * 0.78, 0.004 ) );
    float a = uLook.w * ( 1.0 - smoothstep( 0.86, 1.0, t ) ) * step( 0.004, size );
    flay( c, vec3( 0.16, 0.46, 0.86 ), a * fcov( drop - 0.014 ) );
    flay( c, vec3( 0.42, 0.76, 1.0 ), a * fcov( drop + 0.01 ) );
    flay( c, vec3( 0.93, 0.98, 1.0 ), a * fcov( length( k + vec2( size * 0.32, -size * 0.1 ) ) - size * 0.26 ) );
  }
  return c;
}
`;

/** What a face shows, in numbers. */
interface Mood {
  open: number; bend: number; size: number; x: number; y: number;
  cheeks: number; tear: number;
  brow: number; browY: number; slant: number; uneven: number;
  mouth: number; curve: number; gape: number; round: number; wave: number; side: number;
}
const CALM: Mood = { open: 1, bend: -0.09, size: 1, x: 0, y: 0, cheeks: 0.62, tear: 0, brow: 0, browY: 0, slant: 0, uneven: 0, mouth: 0.155, curve: 1, gape: 0, round: 0, wave: 0, side: 0 };
const MOODS: Record<Feel, Partial<Mood>> = {
  happy: {},
  cheer: { open: 0, bend: 0.13, cheeks: 0.8, mouth: 0.215, gape: 1 },
  wow: { size: 1.24, brow: 1, browY: 0.045, cheeks: 0.5, gape: 1, round: 1 },
  think: { x: 0.06, y: 0.055, brow: 1, slant: -0.12, uneven: 0.09, mouth: 0.13, curve: -0.35, side: 0.05 },
  sad: { size: 1.06, y: -0.035, brow: 1, slant: -0.42, mouth: 0.13, curve: -1, tear: 1, cheeks: 0.5 },
  shy: { x: -0.05, y: -0.055, cheeks: 1, mouth: 0.13, curve: 0.1, wave: 0.03 },
  sleepy: { open: 0, bend: -0.1, cheeks: 0.55, gape: 0.42, round: 1 },
  proud: { open: 0, bend: -0.1, brow: 1, browY: 0.03, mouth: 0.21, curve: 1.45, cheeks: 0.75 },
};

/** The numbers of one face, easing from feeling to feeling, blinking and talking. */
export class FaceMoves {
  readonly uniforms = {
    uEyes: { value: new THREE.Vector4(1, -0.09, 1, 0) }, uLook: { value: new THREE.Vector4(0, 0, 0.6, 0) }, uBrows: { value: new THREE.Vector4() },
    uSmile: { value: new THREE.Vector4(0.155, 1, 0, 0) }, uAlso: { value: new THREE.Vector4() },
    uInk: { value: new THREE.Color() }, uCheek: { value: new THREE.Color() },
  };
  private now: Mood = { ...CALM };
  private want: Mood = { ...CALM };
  private feel: Feel = 'happy';
  private blinkIn = 1 + Math.random() * 3;
  private blinkT = 9;
  private talk = 0;

  constructor(o: { ink?: ColorLike; cheek: ColorLike; lashes?: number; y?: number }) {
    this.uniforms.uInk.value.copy(col(o.ink ?? '#3A2A45')); this.uniforms.uCheek.value.copy(col(o.cheek));
    this.uniforms.uEyes.value.w = o.lashes ?? 0; this.uniforms.uAlso.value.w = o.y ?? 0;
  }

  set(f: Feel): void { this.feel = f; this.want = { ...CALM, ...MOODS[f] }; }
  /** Seconds of talking: the mouth opens and closes. */
  say(s: number): void { this.talk = Math.max(this.talk, s); }
  /** At once, without easing (a picture). */
  jump(): void { Object.assign(this.now, this.want); this.blinkIn = 9; this.write(0, 0); }

  update(dt: number, t: number): void {
    const k = this.now as unknown as Record<string, number>, w = this.want as unknown as Record<string, number>;
    for (const key in k) k[key] = damp(k[key]!, w[key]!, 13, dt);
    this.blinkIn -= dt; this.blinkT += dt;
    if (this.blinkIn <= 0) { this.blinkIn = 1.8 + Math.random() * 3.4; if (this.want.open > 0.5) this.blinkT = 0; }
    this.talk = Math.max(0, this.talk - dt);
    this.write(t, this.talk > 0 ? 1 : 0);
  }

  private write(t: number, talking: number): void {
    const m = this.now, u = this.uniforms;
    const blink = this.blinkT < 0.2 ? 1 - Math.sin((this.blinkT / 0.2) * Math.PI) : 1;
    u.uEyes.value.x = m.open * blink; u.uEyes.value.y = m.bend; u.uEyes.value.z = m.size;
    u.uLook.value.set(m.x, m.y, m.cheeks, smoothstep(0.4, 1, m.tear));
    u.uBrows.value.set(m.brow, m.browY, m.slant, m.uneven);
    const flap = talking && this.feel !== 'sleepy' ? clamp(0.28 + 0.34 * Math.sin(t * 17) + 0.22 * Math.sin(t * 26.3 + 1), 0, 0.8) : 0;
    const gape = Math.max(m.gape * (talking ? 0.55 : 1), flap);
    u.uSmile.value.set(m.mouth * (flap > m.gape ? 0.8 : 1), m.curve, gape, m.round);
    u.uAlso.value.x = m.wave; u.uAlso.value.y = m.side; u.uAlso.value.z = t;
  }
}
