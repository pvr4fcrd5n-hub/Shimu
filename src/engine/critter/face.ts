/**
 * The face: eyes, brows, blush and mouth, drawn by a shader on a thin skin that follows the head. Every shape is
 * a distance, so its edge is clean at any size, and every expression is a number that eases into the next: the
 * eye that closes is the same eye bending into a line, the mouth that opens is the same smile.
 */
import * as THREE from 'three';
import type { CritterLook } from '../../core/types';
import { softMaterial } from '../kit/material';
import { col, lighten, mix, type ColorLike } from '../kit/palette';
import { damp } from '../kit/math';
import type { Head } from './rig';
import type { SpeciesDef } from './species';

const VERT_PARS = /* glsl */ `attribute vec3 aFace; varying vec3 vFace; uniform float uPull;`;
/** Drawn a hair's length nearer than it is, along the ray to the eye: over the fur, under glasses and hats. */
const VERT_PULL = /* glsl */ `
#include <project_vertex>
vFace = aFace;
mvPosition.xyz -= normalize( mvPosition.xyz ) * uPull * length( modelMatrix[ 0 ].xyz );
gl_Position = projectionMatrix * mvPosition;
`;

const FRAG_PARS = /* glsl */ `
varying vec3 vFace;
uniform vec4 uEye;    // half width, half height, colour in it, lashes
uniform vec4 uLid;    // open, bend (− asleep, + happy), slant, size
uniform vec4 uGaze;   // x, y, shine, lid cut
uniform vec4 uBrow;   // seen, height, slant, bend
uniform vec4 uBlush;  // x, y, half width, strength
uniform vec4 uMouth;  // kind, half width, curve, open
uniform vec4 uMouth2; // round, tongue, teeth, −
uniform vec2 uBuck;   // two front teeth: half width, length
uniform vec3 uInk; uniform vec3 uIris; uniform vec3 uBlushC; uniform vec3 uBrowC; uniform vec4 uRing; uniform float uShineK;

float faceAA; float faceShine;
float cov( float d ) { return 1.0 - smoothstep( -faceAA, faceAA, d ); }
float ell( vec2 p, vec2 r ) { float a = length( p / r ), b = length( p / ( r * r ) ); return b < 1e-4 ? -min( r.x, r.y ) : a * ( a - 1.0 ) / b; }
float seg( vec2 p, vec2 a, vec2 b, float ra, float rb ) { vec2 pa = p - a, ba = b - a; float h = clamp( dot( pa, ba ) / dot( ba, ba ), 0.0, 1.0 ); return length( pa - ba * h ) - mix( ra, rb, h ); }
void lay( inout vec4 c, vec3 s, float a ) { a = clamp( a, 0.0, 1.0 ); float A = a + c.a * ( 1.0 - a ); c.rgb = A > 0.0001 ? ( s * a + c.rgb * c.a * ( 1.0 - a ) ) / A : s; c.a = A; }

vec4 drawEye( vec2 p, float side ) {
  vec4 c = vec4( uBlushC, 0.0 );
  vec2 m = vec2( p.x * side, p.y ); // +x = away from the nose
  // blush: powder, not a sticker
  float bl = length( ( m - uBlush.xy ) / vec2( uBlush.z, uBlush.z * 0.64 ) );
  lay( c, uBlushC, uBlush.w * smoothstep( 1.12, 0.1, bl ) );

  float open = clamp( uLid.x, 0.0, 1.0 ), shut = 1.0 - open;
  vec2 r = uEye.xy * uLid.w;
  vec2 q = m; float cs = cos( uLid.z ), sn = sin( uLid.z ); q = vec2( cs * q.x + sn * q.y, -sn * q.x + cs * q.y );
  float u = clamp( q.x / ( r.x * 1.12 ), -1.3, 1.3 );
  q.y -= shut * ( uLid.y * ( 1.0 - u * u ) - ( uLid.y > 0.0 ? 0.004 : r.y * 0.2 ) );
  vec2 e = vec2( r.x * ( 1.0 + 0.16 * shut ), max( r.y * open, 0.0084 ) );
  float d = ell( q, e );
  // it sits in the fur
  // a heavy lid over the top of it: an arch, lower at the outer corner
  float cut = uGaze.w > -0.5 ? 1.0 : 0.0, along = q.x / r.x, lid = q.y - r.y * ( uGaze.w - 0.2 * along * along - 0.12 * along );
  lay( c, uInk, 0.2 * open * smoothstep( 0.02, 0.0, d ) * ( cut > 0.5 ? smoothstep( 0.012, -0.004, lid ) : 1.0 ) );
  if ( uRing.a > 0.0 ) lay( c, uRing.rgb, uRing.a * open * smoothstep( 0.0115, 0.002, d ) );
  float eye = cov( cut > 0.5 && open > 0.4 ? max( d, lid ) : d );
  float hi = open * open;

  vec3 ink = uInk;
  float low = smoothstep( 0.75 * r.y, -0.95 * r.y, q.y );
  ink = mix( ink, mix( ink, uIris, 0.55 ), low * uEye.z * hi );
  vec2 g = q - uGaze.xy * vec2( side, 1.0 );
  float glow = smoothstep( 1.0, 0.15, length( ( g - vec2( 0.0, -0.44 * r.y ) ) / vec2( r.x * 0.86, r.y * 0.56 ) ) );
  ink += uIris * glow * uEye.z * hi * 0.95;
  // the lower edge catches the light, like a glass bead
  ink += uIris * 0.35 * hi * uEye.z * smoothstep( -0.006, -0.001, d ) * smoothstep( 0.0, -0.6 * r.y, q.y );
  lay( c, ink, eye );
  if ( cut > 0.5 ) lay( c, uInk, open * cov( max( abs( lid ) - 0.005 * ( 1.0 - 0.45 * along * along ), abs( q.x ) - r.x * 1.14 ) ) );
  if ( uEye.w > 0.01 ) {
    float a = open * uEye.w;
    lay( c, uInk, a * cov( seg( q, r * vec2( 0.62, 0.74 ), r * vec2( 1.22, 1.13 ), 0.0055, 0.0018 ) ) );
    lay( c, uInk, a * cov( seg( q, r * vec2( 0.88, 0.42 ), r * vec2( 1.46, 0.66 ), 0.005, 0.0016 ) ) );
  }
  // lights: the same side on both eyes
  vec2 w = vec2( p.x, q.y ) - uGaze.xy * 0.35;
  float k = 0.86 + 0.3 * uGaze.z;
  float s1 = cov( ell( w - r * vec2( -0.3, 0.38 ), r.xx * vec2( 0.32, 0.34 ) * k ) ), s2 = cov( ell( w - r * vec2( 0.34, -0.42 ), r.xx * vec2( 0.15, 0.15 ) * k ) );
  float s = max( s1, s2 * 0.85 ) * eye * hi;
  if ( cut > 0.5 ) s = max( cov( ell( w - r * vec2( -0.3, 0.02 ), r.xx * vec2( 0.25, 0.25 ) * k ) ), s2 * 0.85 ) * eye * hi;
  c.rgb = mix( c.rgb, vec3( 1.0 ), s ); faceShine = s;

  // a brow, only when there is something to say
  if ( uBrow.x > 0.01 ) {
    vec2 b = m - vec2( r.x * 0.12, r.y + 0.03 + uBrow.y ); float bs = sin( uBrow.z ), bc = cos( uBrow.z );
    b = vec2( bc * b.x + bs * b.y, -bs * b.x + bc * b.y ); b.y -= uBrow.w * ( 1.0 - ( b.x * b.x ) / 0.0005 );
    lay( c, uBrowC, uBrow.x * cov( seg( b, vec2( -0.02, 0.0 ), vec2( 0.02, 0.0 ), 0.0068, 0.005 ) ) );
  }
  return c;
}

// an arc hanging between two points w to each side, s deep: how far p is from it, and its circle (centre height, radius)
vec2 bow( float w, float s ) { float R = ( w * w + s * s ) / ( 2.0 * s ); return vec2( R - s, R ); }
float onBow( vec2 p, float w, float s ) { vec2 b = bow( w, s ); vec2 q = p - vec2( 0.0, b.x ); return abs( q.x ) * ( -b.x ) >= w * q.y && q.y < 0.0 || ( b.x < 0.0 && abs( p.x ) < w ) ? abs( length( q ) - b.y ) : length( vec2( abs( p.x ) - w, p.y ) ); }
vec4 drawMouth( vec2 p ) {
  vec4 c = vec4( uInk, 0.0 );
  float k = uMouth.x, open = uMouth.w, rnd = uMouth2.x, th = 0.0056;
  float w = uMouth.y * mix( 1.0, 0.9, open ) * mix( 1.0, 0.52, rnd ), s = uMouth.y * ( k > 1.5 ? 0.34 : 0.56 );
  // the ends of the smile sit at y = 0 of this frame
  vec2 q = p - vec2( 0.0, s * 0.5 * uMouth.z ); q.y *= sign( uMouth.z + 0.001 );
  float bent = max( 0.03, abs( uMouth.z ) );
  float line = k > 0.5 && k < 1.5 ? onBow( vec2( abs( q.x ) - w * 0.5, q.y ), w * 0.5, w * 0.44 * bent ) : onBow( q, w, s * bent * mix( 1.0, 0.5, open ) );
  if ( open > 0.02 ) {
    float up = k > 0.5 && k < 1.5 ? w * 0.4 : s * 0.5; up *= mix( 1.0, -0.9, rnd );
    float low = max( 0.004, max( up, 0.0 ) + open * ( 0.026 + 0.006 * rnd ) );
    vec2 bl = bow( w, low ); float inLow = length( q - vec2( 0.0, bl.x ) ) - bl.y;
    float top;
    if ( k > 0.5 && k < 1.5 && rnd < 0.5 ) { vec2 bu = bow( w * 0.5, w * 0.42 ); top = bu.y - length( vec2( abs( q.x ) - w * 0.5, q.y - bu.x ) ); top = max( top, q.y - 0.001 ); }
    else if ( up > 0.0 ) { vec2 bu = bow( w, max( up, 0.002 ) ); top = bu.y - length( q - vec2( 0.0, bu.x ) ); }
    else { vec2 bu = bow( w, -up + 0.002 ); top = length( vec2( q.x, -q.y - bu.x ) ) - bu.y; }
    float in_ = max( inLow, top ), m = cov( in_ );
    lay( c, uInk, cov( in_ - th * 0.7 ) );
    lay( c, mix( vec3( 0.36, 0.055, 0.13 ), vec3( 0.22, 0.03, 0.09 ), smoothstep( -low, 0.0, q.y ) ), m );
    lay( c, vec3( 1.0, 0.37, 0.46 ), m * uMouth2.y * cov( ell( q - vec2( 0.0, -low + 0.0015 ), vec2( w * 0.6, 0.0035 + 0.0105 * open ) ) ) );
    lay( c, vec3( 1.0, 0.97, 0.94 ), m * uMouth2.z * ( 1.0 - rnd ) * smoothstep( 0.55, 0.85, open ) * cov( max( -top - 0.0062, abs( q.x ) - w * 0.62 ) ) );
  }
  if ( uBuck.x > 0.0 && uMouth.z > 0.2 ) {
    float hang = k > 0.5 && k < 1.5 ? -0.001 : -s * mix( 1.0, 0.5, open ) + 0.001, along = uBuck.y * smoothstep( 0.2, 0.9, uMouth.z );
    vec2 t = vec2( abs( q.x ) - uBuck.x, q.y - hang + along * 0.5 ), h = vec2( uBuck.x * 0.94, along * 0.5 ) - 0.0032;
    float bd = length( max( abs( t ) - h, 0.0 ) ) - 0.0032;
    lay( c, uInk, 0.5 * cov( bd - 0.0016 ) ); lay( c, vec3( 1.0, 0.985, 0.95 ), cov( bd ) );
  }
  lay( c, uInk, cov( line - th ) * ( 1.0 - rnd * step( 0.02, open ) ) );
  return c;
}
`;

const FRAG = /* glsl */ `
{
  faceShine = 0.0; faceAA = max( 0.0002, 0.7 * max( length( dFdx( vFace.xy ) ), length( dFdy( vFace.xy ) ) ) );
  diffuseColor = abs( vFace.z ) > 0.5 ? drawEye( vFace.xy, vFace.z ) : drawMouth( vFace.xy );
  if ( diffuseColor.a < 0.004 ) discard;
}
`;

const v4 = (x = 0, y = 0, z = 0, w = 0): { value: THREE.Vector4 } => ({ value: new THREE.Vector4(x, y, z, w) });
const v3 = (): { value: THREE.Color } => ({ value: new THREE.Color() });

/** What a face shows, in numbers. */
export interface Mood {
  open: number; bend: number; slant: number; size: number; shine: number;
  brow: number; browY: number; browSlant: number;
  curve: number; mouth: number; round: number;
}
export const CALM: Mood = { open: 1, bend: -0.012, slant: 0, size: 1, shine: 0, brow: 0, browY: 0, browSlant: 0, curve: 1, mouth: 0, round: 0 };

/** The four eyes a player can choose: half width, half height, colour in them, lashes, where the lid cuts (−1 = nowhere). */
const EYES: Record<CritterLook['eyes'], [number, number, number, number, number]> = {
  dot: [0.037, 0.0415, 0.4, 0, -1],
  oval: [0.0375, 0.053, 0.5, 0, -1],
  sparkle: [0.046, 0.058, 1, 1, -1],
  sleepy: [0.043, 0.05, 0.6, 0, 0.42],
};
const MOUTHS = { smile: [0, 0.027], w: [1, 0.033], wide: [2, 0.052], grin: [2, 0.094], none: [0, 0] } as const;

export class Face {
  readonly mesh: THREE.Mesh;
  private now: Mood = { ...CALM };
  private u = {
    uPull: { value: 0.013 }, uEye: v4(), uLid: v4(1, 0, 0, 1), uGaze: v4(0, 0, 0, -1), uBrow: v4(), uBlush: v4(), uMouth: v4(), uMouth2: v4(0, 1, 1, 0), uBuck: { value: new THREE.Vector2() },
    uInk: v3(), uIris: v3(), uBlushC: v3(), uBrowC: v3(), uRing: v4(), uShineK: { value: 1 },
  };

  constructor() {
    const mat = softMaterial({ wrap: 0.42, rim: 0, vertexColors: false, transparent: true, depthWrite: false }), soft = mat.onBeforeCompile, u = this.u;
    mat.onBeforeCompile = (sh, r) => {
      soft.call(mat, sh, r);
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_PARS).replace('#include <project_vertex>', VERT_PULL);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_PARS).replace('#include <color_fragment>', FRAG)
        .replace('#include <opaque_fragment>', 'outgoingLight = mix( outgoingLight, max( outgoingLight, vec3( 0.93 ) ), faceShine );\n#include <opaque_fragment>');
    };
    mat.customProgramCacheKey = () => 'shimu-face-1';
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    this.mesh.castShadow = this.mesh.receiveShadow = false;
    this.mesh.renderOrder = 1;
  }

  /** Fit the face to a head. */
  fit(def: SpeciesDef, look: CritterLook, H: Head, c: { fur: ColorLike; accent: ColorLike; dark: ColorLike }, onDark: boolean): void {
    const f = def.face, S = f.eyeS, E = EYES[look.eyes] ?? EYES.oval, M = MOUTHS[def.mouth], u = this.u;
    u.uEye.value.set(E[0] * S, E[1] * S, E[2], E[3]);
    u.uGaze.value.w = E[4];
    u.uBlush.value.set(f.blushX - f.eyeX, f.blushY - f.eyeY, 0.05, 0.72);
    u.uMouth.value.set(M[0], M[1], 1, 0); u.uBuck.value.set(def.buck?.[0] ?? 0, def.buck?.[1] ?? 0);
    u.uInk.value.copy(col(mix('#33254A', look.fur, 0.05)));
    u.uIris.value.copy(irisOf(look));
    u.uBlushC.value.copy(mix(c.fur, '#FF7C9F', 0.66));
    u.uBrowC.value.copy(mix(c.fur, '#3F2F52', 0.62));
    const ring = col('#FFF6E4');
    u.uRing.value.set(ring.r, ring.g, ring.b, onDark ? 0.62 : 0);
    this.build(def, H);
  }

  private build(def: SpeciesDef, H: Head): void {
    const pos: number[] = [], nor: number[] = [], face: number[] = [], idx: number[] = [], f = def.face, n = new THREE.Vector3(), z = new THREE.Vector3(0, 0, 1);
    const patch = (cx: number, cy: number, x0: number, x1: number, y0: number, y1: number, kind: number, on: 'P' | 'F', K: number): void => {
      const b = pos.length / 3;
      for (let j = 0; j <= K; j++) for (let i = 0; i <= K; i++) {
        const x = cx + x0 + ((x1 - x0) * i) / K, y = cy + y0 + ((y1 - y0) * j) / K;
        const p = on === 'P' ? H.P(x, y, 0.0015) : H.F(x, y, 0.0015); n.copy(z).applyQuaternion(on === 'P' ? H.Q(x, y) : H.FQ(x, y));
        pos.push(p[0], p[1], p[2]); nor.push(n.x, n.y, n.z); face.push(x - cx, y - cy, kind);
        if (i < K && j < K) { const a = b + j * (K + 1) + i; idx.push(a, a + 1, a + K + 1, a + 1, a + K + 2, a + K + 1); }
      }
    };
    const bx = f.blushX - f.eyeX, by = f.blushY - f.eyeY;
    for (const s of [1, -1] as const) {
      const lo = -0.074, hi = Math.max(0.074, bx + 0.058);
      patch(s * f.eyeX, f.eyeY, s > 0 ? lo : -hi, s > 0 ? hi : -lo, Math.min(-0.07, by - 0.038), 0.115, s, def.domes ? 'F' : 'P', def.domes ? 22 : 14);
    }
    if (def.mouth !== 'none') { const w = MOUTHS[def.mouth][1] + 0.014; patch(0, f.mouthY, -w, w, -0.05, 0.026, 0, 'F', 12); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aFace', new THREE.Float32BufferAttribute(face, 3));
    g.setIndex(idx); g.computeBoundingSphere();
    this.mesh.geometry.dispose(); this.mesh.geometry = g;
  }

  /** Ease into a mood. `lid` = the blink of this moment (1 open), `talk` = how far the mouth opens to speak, 0 = not speaking. */
  update(dt: number, to: Mood, lid: number, gx: number, gy: number): void {
    const n = this.now, k = 16;
    for (const key of Object.keys(to) as (keyof Mood)[]) n[key] = damp(n[key], to[key], key === 'mouth' || key === 'open' ? 22 : k, dt);
    const u = this.u, open = Math.min(n.open, lid);
    u.uLid.value.set(open, n.bend, n.slant, n.size);
    u.uGaze.value.x = gx; u.uGaze.value.y = gy; u.uGaze.value.z = n.shine;
    u.uBrow.value.set(n.brow, n.browY, n.browSlant, 0.004);
    u.uMouth.value.z = n.curve; u.uMouth.value.w = Math.max(0, n.mouth);
    u.uMouth2.value.x = n.round;
  }
  /** Jump to a mood at once (pictures, frozen poses). */
  set(m: Mood): void { Object.assign(this.now, m); this.update(0, m, 1, 0, 0); }

  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.parent?.remove(this.mesh); }
}

/** The colour that shines at the bottom of the eye: warm brown, or the critter's own accent when it has one worth showing. */
function irisOf(look: CritterLook): THREE.Color {
  const a = col(look.accent), hsl = { h: 0, s: 0, l: 0 }; a.getHSL(hsl);
  if (look.eyes !== 'sparkle') return mix('#B0705A', look.accent, hsl.s > 0.3 && hsl.l > 0.2 ? 0.35 : 0.1);
  return hsl.s < 0.18 || hsl.l < 0.12 ? col('#8E7BE8') : lighten(mix(look.accent, '#8E7BE8', 0.12), 0.05);
}
