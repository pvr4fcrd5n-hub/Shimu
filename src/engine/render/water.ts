/**
 * The sparkling sea: shallow-to-deep colour from the island's shore-distance texture, toon cell
 * lines, a bright foam edge with travelling bands, and twinkling sparkles. One draw call.
 * With `uCloud` the same plane is a sea of clouds instead (an island above the clouds): slow soft
 * billows, lavender hollows, a puffy white bank hugging the shore, no cells, foam or sparkles.
 */
import * as THREE from 'three';
import { FX } from '../kit/material';

const VERT = /* glsl */ `
varying vec3 vWorld;
varying vec2 vUv;
#include <common>
#include <fog_pars_vertex>
void main() {
  vec4 wp = modelMatrix * vec4( position, 1.0 );
  vWorld = wp.xyz;
  vUv = uv;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const FRAG = /* glsl */ `
uniform sampler2D uSdf;
uniform float uHalf;
uniform float uTime;
uniform vec3 uShallow;
uniform vec3 uDeep;
uniform vec3 uFoam;
uniform vec3 uSparkle;
uniform float uSpark;
uniform float uFlat;
uniform float uCloud;
uniform vec3 uShine;
varying vec3 vWorld;
varying vec2 vUv;
#include <common>
#include <fog_pars_fragment>

vec2 hash22( vec2 p ) {
  p = vec2( dot( p, vec2( 127.1, 311.7 ) ), dot( p, vec2( 269.5, 183.3 ) ) );
  return fract( sin( p ) * 43758.5453 );
}
float vnoise( vec2 p ) {
  vec2 i = floor( p ), f = fract( p );
  vec2 u = f * f * ( 3.0 - 2.0 * f );
  float a = hash22( i ).x, b = hash22( i + vec2( 1.0, 0.0 ) ).x, c = hash22( i + vec2( 0.0, 1.0 ) ).x, d = hash22( i + vec2( 1.0, 1.0 ) ).x;
  return mix( mix( a, b, u.x ), mix( c, d, u.x ), u.y );
}
float cells( vec2 p, float t ) {
  vec2 ip = floor( p ), fp = fract( p );
  float d1 = 8.0, d2 = 8.0;
  for ( int j = -1; j <= 1; j++ ) for ( int i = -1; i <= 1; i++ ) {
    vec2 g = vec2( float( i ), float( j ) );
    vec2 o = hash22( ip + g );
    o = 0.5 + 0.36 * sin( t + 6.2831 * o );
    float d = length( g + o - fp );
    if ( d < d1 ) { d2 = d1; d1 = d; } else if ( d < d2 ) { d2 = d; }
  }
  return d2 - d1;
}

void main() {
  vec2 uv = vWorld.xz / ( 2.0 * uHalf ) + 0.5;
  float f = -7.0;
  if ( uFlat < 0.5 && uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0 ) f = texture2D( uSdf, uv ).r * 8.0 - 7.0;
  float depth = max( 0.0, -f );
  float n = vnoise( vWorld.xz * 0.6 + vec2( uTime * 0.07, uTime * 0.05 ) );
  float k = smoothstep( 0.0, 6.2, depth + ( n - 0.5 ) * 1.4 );
  if ( uFlat > 0.5 ) k = 0.12 + n * 0.3;
  vec3 c = mix( uShallow, uDeep, k );

  // toon cell lines, stronger in the shallows
  float ce = cells( vWorld.xz * 0.4 + vec2( uTime * 0.03, uTime * 0.012 ), uTime * 0.5 );
  float line = smoothstep( 0.09, 0.025, ce );
  c = mix( c, uFoam, line * mix( 0.5, 0.13, k ) );

  // shore foam: bright edge + travelling bands
  float wob = ( n - 0.5 ) * 0.26;
  float edge = smoothstep( 0.46, 0.2, depth + wob );
  float ph = depth * 2.5 - uTime * 0.85 + n * 2.4;
  float band = smoothstep( 0.78, 0.94, sin( ph ) ) * smoothstep( 3.1, 0.7, depth ) * smoothstep( 0.2, 0.55, depth );
  float foam = clamp( max( edge, band * 0.9 ), 0.0, 1.0 ) * ( 1.0 - uFlat );
  c = mix( c, uFoam, foam );

  // sparkles
  vec2 sp = vWorld.xz * 1.7;
  vec2 h = hash22( floor( sp ) );
  float tw = sin( uTime * ( 1.4 + h.x * 2.6 ) + h.y * 6.283 );
  float sd = length( fract( sp ) - 0.5 - ( h - 0.5 ) * 0.5 );
  float spark = smoothstep( 0.12, 0.0, sd ) * smoothstep( 0.8, 1.0, tw ) * step( 0.7, h.x );
  c += uSparkle * spark * uSpark;

  // water with its own light (Laguna Cristal at night): along the net, brightest in the shallows, breathing slowly
  if ( uShine.g > 0.002 ) {
    float near = smoothstep( 5.4, 0.3, depth ), breath = 0.8 + 0.2 * sin( uTime * 0.6 + vWorld.x * 0.21 + vWorld.z * 0.17 );
    c += uShine * near * breath * ( 0.3 + 0.75 * line + 0.35 * n ) + uShine * spark * 2.2 * near;
  }

  float alpha = mix( 0.55, 1.0, smoothstep( 0.0, 2.4, depth ) );
  alpha = max( alpha, foam );

  if ( uFlat > 0.5 ) {
    // a pond: still water. rr runs from 0 in the middle to 1 at the bank (set up in the disc's uv)
    float rr = length( vUv - 0.5 ) * 2.0;
    float n2 = vnoise( vWorld.xz * 1.3 + vec2( uTime * 0.05, -uTime * 0.04 ) );
    float mid = smoothstep( 1.05, 0.3, rr + ( n2 - 0.5 ) * 0.2 );
    vec3 pc = mix( uShallow, uDeep, 0.12 + mid * 0.62 );
    // a fine, faint net of light instead of the sea's big cells
    float net = cells( vWorld.xz * 1.15 + vec2( uTime * 0.02, uTime * 0.015 ), uTime * 0.6 );
    pc = mix( pc, uFoam, smoothstep( 0.07, 0.02, net ) * ( 0.05 + 0.09 * mid ) );
    // slow rings drifting out from the middle
    float ring = sin( rr * 21.0 - uTime * 1.15 + n2 * 3.2 );
    pc += vec3( 0.07 ) * smoothstep( 0.88, 1.0, ring ) * smoothstep( 1.0, 0.45, rr );
    // a soft light rim where the water meets the bank
    pc = mix( pc, uFoam, smoothstep( 0.78, 1.02, rr ) * 0.3 );
    pc += uSparkle * spark * uSpark * 0.8;
    c = pc;
    alpha = mix( 0.92, 0.7, smoothstep( 0.35, 1.0, rr ) );
  }
  if ( uCloud > 0.5 && uFlat < 0.5 ) {
    // a sea of clouds: big slow billows (two drifting layers), soft lavender hollows between them,
    // brighter tops, and a thick white bank where the clouds meet the shore
    vec2 q = vWorld.xz;
    float b1 = vnoise( q * 0.09 + vec2( uTime * 0.012, uTime * 0.006 ) );
    float b2 = vnoise( q * 0.23 + vec2( -uTime * 0.02, uTime * 0.014 ) + b1 * 1.7 );
    float b3 = vnoise( q * 0.61 + vec2( uTime * 0.03, -uTime * 0.02 ) );
    float bil = b1 * 0.5 + b2 * 0.35 + b3 * 0.15;
    float top = smoothstep( 0.38, 0.72, bil );
    vec3 cc = mix( uDeep, uShallow, top );
    float bank = smoothstep( 1.9, 0.15, depth + ( b3 - 0.5 ) * 0.9 + ( b2 - 0.5 ) * 0.8 );
    cc = mix( cc, uFoam, bank * 0.85 );
    c = cc;
    alpha = 1.0;
  }
  gl_FragColor = vec4( c, alpha );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

export interface Sea {
  mesh: THREE.Mesh;
  uniforms: {
    uSdf: { value: THREE.Texture | null }; uHalf: { value: number };
    uShallow: { value: THREE.Color }; uDeep: { value: THREE.Color }; uFoam: { value: THREE.Color };
    uSparkle: { value: THREE.Color }; uSpark: { value: number }; uCloud: { value: number }; uShine: { value: THREE.Color };
  };
  setIsland(sdf: THREE.Texture, half: number): void;
  dispose(): void;
}

export function createSea(size = 1400): Sea {
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    uSdf: { value: null as THREE.Texture | null },
    uHalf: { value: 32 },
    uTime: FX.uTime,
    uShallow: { value: new THREE.Color('#7FE3DC') },
    uDeep: { value: new THREE.Color('#3BA8D9') },
    uFoam: { value: new THREE.Color('#FFFFFF') },
    uSparkle: { value: new THREE.Color('#FFFFFF') },
    uSpark: { value: 1 },
    uFlat: { value: 0 },
    uCloud: { value: 0 },
    uShine: { value: new THREE.Color(0, 0, 0) },
  };
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, fog: true, depthWrite: false });
  const geo = new THREE.PlaneGeometry(size, size, 1, 1).rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -5;
  mesh.name = 'sea';
  mesh.frustumCulled = false;
  return {
    mesh, uniforms,
    setIsland(sdf, half) { uniforms.uSdf.value = sdf; uniforms.uHalf.value = half; },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}

/** Small still water (ponds, fountain basins): same shader without shore foam. */
export function createPondMaterial(shallow = '#8FE6E0', deep = '#5CC5D8'): THREE.ShaderMaterial {
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    uSdf: { value: null },
    uHalf: { value: 32 },
    uTime: FX.uTime,
    uShallow: { value: new THREE.Color(shallow) },
    uDeep: { value: new THREE.Color(deep) },
    uFoam: { value: new THREE.Color('#FFFFFF') },
    uSparkle: { value: new THREE.Color('#FFFFFF') },
    uSpark: { value: 1 },
    uFlat: { value: 1 },
    uCloud: { value: 0 },
    uShine: { value: new THREE.Color(0, 0, 0) },
  };
  return new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, fog: true, depthWrite: false });
}
