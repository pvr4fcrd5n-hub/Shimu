/**
 * The Shimu look: one soft, vertex-coloured Lambert material with
 *  - optional wrapped diffuse (light wraps around round things: plush / clay feel),
 *  - a sky-tinted rim light,
 *  - wind sway (aFx.x) and night glow (aFx.y) driven by shared uniforms.
 * All materials share the uniforms in `FX`, updated once per frame by the stage.
 */
import * as THREE from 'three';
import { FUR, FUR_FRAG, FUR_FRAG_PARS, FUR_VERT, FUR_VERT_PARS } from './fur';

export const FX = {
  uTime: { value: 0 },
  uWind: { value: 1 },
  /** 0 by day … 1 at night: strength of aFx.y self-light. */
  uGlow: { value: 0 },
  uRimColor: { value: new THREE.Color(1, 1, 1) },
  uRim: { value: 0.55 },
  /**
   * A round window through whatever stands between the camera and the player (a house, a tree):
   * xy = its centre in drawing-buffer pixels, z = its radius in pixels (0 = closed), w = how far the
   * player is from the camera. Only things clearly nearer than the player are cut.
   */
  uHole: { value: new THREE.Vector4(0, 0, 0, 0) },
  /** Nothing lower than this (metres) is cut by that window: the boards or the paving they stand on stay whole. */
  uHoleY: { value: -1000 },
  /**
   * The light nobody sees ("El secreto del Faro", chapter 9): up to three round places lit by it, each
   * (x, z, radius, strength). 0 = she herself, 1 = the Lentes de Abeja, 2 = the Faro. What answers to it is in
   * `FRAG_ULTRA`; who moves them, src/engine/world/unseen.ts. With `uUltraOn` 0 the shaders skip all of it.
   */
  uUltra: { value: [new THREE.Vector4(0, 0, 1, 0), new THREE.Vector4(0, 0, 1, 0), new THREE.Vector4(0, 0, 1, 0)] },
  uUltraOn: { value: 0 },
};

/**
 * What settles things on the ground besides the sun's shadows: how strong the soft shade painted under them is
 * (`world/shade.ts`), and the spot under each character. On a device without shadows both do the whole job.
 */
export const SHADE = { uGround: { value: 0.3 }, spot: new THREE.MeshBasicMaterial({ color: '#3B2C7A', transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }) };
export function setShade(shadows: boolean): void { SHADE.uGround.value = shadows ? 0.3 : 1; SHADE.spot.opacity = shadows ? 0.3 : 0.5; }

/** How much of the unseen light reaches a place on the ground plane: x = any of it, y = hers or the Faro's (it tints; the glasses do not). */
export const ULTRA_GLSL = /* glsl */ `
uniform vec4 uUltra[ 3 ]; uniform float uUltraOn;
vec2 ultraAt( vec2 p ) {
  vec2 k = vec2( 0.0 );
  if ( uUltraOn > 0.0 ) for ( int i = 0; i < 3; i ++ ) {
    vec4 s = uUltra[ i ];
    float a = s.w * ( 1.0 - smoothstep( max( s.z * 0.45, s.z - 5.5 ), s.z, distance( p, s.xy ) ) );
    k.x = max( k.x, a ); if ( i != 1 ) k.y = max( k.y, a );
  }
  return k;
}
`;

const VERT_PARS = /* glsl */ `
attribute vec2 aFx;
varying float vGlow;
varying vec3 vUltra;
uniform float uTime;
uniform float uWind;
${ULTRA_GLSL}`;

const VERT_SWAY = /* glsl */ `
vGlow = aFx.y;
if ( aFx.x > 0.0 ) {
  #ifdef USE_INSTANCING
    vec4 swp = modelMatrix * instanceMatrix * vec4( transformed, 1.0 );
  #else
    vec4 swp = modelMatrix * vec4( transformed, 1.0 );
  #endif
  float ph = swp.x * 0.42 + swp.z * 0.31;
  float amp = aFx.x * uWind;
  transformed.x += amp * ( sin( uTime * 1.7 + ph ) * 0.055 + sin( uTime * 3.1 + ph * 1.9 ) * 0.02 );
  transformed.z += amp * ( cos( uTime * 1.3 + ph * 1.2 ) * 0.04 );
}
vUltra = vec3( 0.0 );
if ( uUltraOn > 0.0 ) {
  vec4 ulp = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    ulp = instanceMatrix * ulp;
  #endif
  ulp = modelMatrix * ulp;
  vUltra = vec3( ultraAt( ulp.xz ), 0.93 + 0.07 * sin( uTime * 3.2 + ulp.x * 1.7 + ulp.z * 1.3 ) );
}
`;

const FRAG_PARS = /* glsl */ `
varying float vGlow;
varying vec3 vUltra;
uniform float uGlow;
uniform vec3 uRimColor;
uniform float uRim;
uniform float uWrap;
uniform float uRimMul;
uniform float uSelfGlow;
uniform vec4 uHole;
uniform float uHoleY;
`;

const LAMBERT_PARS = /* glsl */ `
varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) * ( 1.0 - uWrap ) + uWrap );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert
`;

const FRAG_HOLE = /* glsl */ `
if ( uHole.z > 0.5 && vViewPosition.z < uHole.w - 1.3 && cameraPosition.y - dot( viewMatrix[ 1 ].xyz, vViewPosition ) > uHoleY ) {
  float holeD = distance( gl_FragCoord.xy, uHole.xy ) / uHole.z;
  float holeN = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
  if ( holeD < 0.7 + 0.3 * holeN ) discard;
}
`;

/**
 * Cut crystal: its colour is deep in the shade and clear where a face looks at the sky, other faces show through
 * it (they slide as you walk by, as in a real one), the edges catch the light and at night it shines from inside.
 */
const FRAG_GEM = /* glsl */ `
  vec3 gN = inverseTransformDirection( normal, viewMatrix ), gE = inverseTransformDirection( vdir, viewMatrix );
  vec3 base = diffuseColor.rgb, lit = outgoingLight / max( base, vec3( 0.04 ) );
  float small = step( 15.0, vGlow ), night = ( vGlow - ( small > 0.5 ? 20.0 : 10.0 ) ) * uGlow;
  vec3 at = cameraPosition - ( vec4( vViewPosition, 0.0 ) * viewMatrix ).xyz;
  vec3 gR = refract( -gE, gN, 0.64 ), gQ = at * ( 1.0 - small ) * 1.5 + gR * mix( 1.15, 2.1, small );
  float p1 = abs( fract( dot( gQ, vec3( 0.71, 0.37, 0.52 ) ) ) - 0.5 ) * 2.0, p2 = abs( fract( dot( gQ, vec3( -0.46, 0.63, 0.58 ) ) + 0.31 ) - 0.5 ) * 2.0, p3 = abs( fract( dot( gQ, vec3( 0.24, 0.9, -0.66 ) ) + 0.6 ) - 0.5 ) * 2.0;
  float inside = 0.5 * smoothstep( 0.42, 0.5, p1 ) + 0.3 * smoothstep( 0.58, 0.64, p2 ) + 0.35 * smoothstep( 0.7, 0.76, p3 );
  float sky = smoothstep( -0.25, 0.95, dot( gN, vec3( -0.38, 0.78, 0.5 ) ) );
  float glint = pow( saturate( dot( reflect( -gE, gN ), vec3( -0.38, 0.78, 0.5 ) ) ), 24.0 );
  vec3 deep = mix( base * base, base, 0.42 ) * 1.02, bright = mix( base, vec3( 1.0 ), 0.34 ) * 1.06;
  vec3 gem = mix( deep, bright, saturate( 0.2 + sky * 0.5 + inside * 0.4 ) );
  vec3 rain = 0.5 + 0.5 * cos( 6.2832 * ( dot( gN, vec3( 0.5, 0.8, 0.3 ) ) * 0.9 + fr * 0.8 + vec3( 0.0, 0.33, 0.67 ) ) );
  gem = mix( gem, gem * ( 0.66 + rain * 0.78 ), 0.24 );
  float edge = fr * fr * fr;
  outgoingLight = gem * lit + ( mix( base, vec3( 1.0 ), 0.62 ) * edge * 0.5 + vec3( 1.0, 0.98, 0.94 ) * glint * 0.85 ) * min( vec3( 1.0 ), lit + 0.25 );
  outgoingLight += mix( base, vec3( 1.0 ), 0.16 ) * night * ( 0.85 + 0.34 * inside + 0.35 * edge ) + base * uSelfGlow * 0.4;
`;

/** Crystal in the unseen light: it shines from inside in its own colour, purer than by night, in full daylight too. */
const FRAG_GEM_ULTRA = /* glsl */ `
  if ( vUltra.x > 0.003 ) {
    vec3 pure = base / max( 0.04, max( base.r, max( base.g, base.b ) ) ); pure = pow( pure, vec3( 2.1 ) );
    vec3 alive = pure * ( 0.92 + 0.35 * sky ) * vUltra.z + mix( pure, vec3( 1.0 ), 0.55 ) * ( 0.5 * inside + 0.75 * edge + glint );
    outgoingLight = mix( outgoingLight, alive, 0.88 * vUltra.x );
  }
`;

/**
 * Everything else under it: what glows at night lights up by day too, very pale things answer a little by night
 * (a white shirt under a black light), and the place takes a breath of violet. Only for her light and the Faro's.
 */
const FRAG_ULTRA = /* glsl */ `
  if ( vUltra.y > 0.003 ) {
    float lit = min( 1.0, vGlow );
    outgoingLight += diffuseColor.rgb * lit * vUltra.y * 0.8 * ( 1.0 - uGlow );
    #if ! defined( USE_MAP ) && ! defined( FUR )
      float pale = smoothstep( 0.5, 0.86, min( diffuseColor.r, min( diffuseColor.g, diffuseColor.b ) ) );
      outgoingLight += vec3( 0.2, 0.25, 0.62 ) * pale * vUltra.y * uGlow * 0.55 * ( 1.0 - lit );
    #endif
    outgoingLight = mix( outgoingLight, outgoingLight * vec3( 0.98, 0.84, 1.16 ) + vec3( 0.045, 0.012, 0.13 ), 0.5 * vUltra.y );
  }
`;

const FRAG_FINISH = /* glsl */ `
{
  vec3 vdir = normalize( vViewPosition );
  float fr = 1.0 - saturate( dot( normal, vdir ) );
  if ( vGlow > 5.0 ) { ${FRAG_GEM} ${FRAG_GEM_ULTRA} } else {
  fr = fr * fr * fr;
  vec3 nW = inverseTransformDirection( normal, viewMatrix );
  #ifdef FUR
    // light catches in the nap at the edges
    fr *= 1.0 + min( 1.0, vFuzz ) * 0.7;
  #endif
  outgoingLight += diffuseColor.rgb * uRimColor * ( fr * uRim * uRimMul * ( 0.25 + 0.75 * saturate( nW.y * 0.5 + 0.6 ) ) );
  outgoingLight += diffuseColor.rgb * ( vGlow * uGlow + uSelfGlow );
  ${FRAG_ULTRA}
  }
}
`;

export interface SoftOpts {
  /** 0 = plain Lambert (use on shadow receivers), 0.3–0.6 = light wraps around (round, small, no self-shadow). */
  wrap?: number;
  /** Rim multiplier (default 1). */
  rim?: number;
  /** Constant self-light, independent of time of day (0–1). */
  selfGlow?: number;
  map?: THREE.Texture | null;
  vertexColors?: boolean;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
  color?: THREE.ColorRepresentation;
  depthWrite?: boolean;
  alphaTest?: number;
  /** Fur where a part has `fuzz`: 'base' = the body, 'shell' = the skins over it (`kit/fur.ts`). */
  fur?: 'base' | 'shell';
  /** The ground only (it goes with `map`): the shade of what stands on it (`world/shade.ts`). */
  shade?: THREE.Texture;
}

export function softMaterial(o: SoftOpts = {}): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({
    vertexColors: o.vertexColors ?? true,
    map: o.map ?? null,
    transparent: o.transparent ?? false,
    opacity: o.opacity ?? 1,
    side: o.side ?? THREE.FrontSide,
    color: o.color ?? 0xffffff,
    depthWrite: o.depthWrite ?? true,
    alphaTest: o.alphaTest ?? 0,
  });
  const uWrap = { value: o.wrap ?? 0 };
  const uRimMul = { value: o.rim ?? 1 };
  const uSelfGlow = { value: o.selfGlow ?? 0 };
  m.userData.uWrap = uWrap;
  m.userData.uRimMul = uRimMul;
  m.userData.uSelfGlow = uSelfGlow;
  m.onBeforeCompile = shader => {
    shader.uniforms.uTime = FX.uTime;
    shader.uniforms.uWind = FX.uWind;
    shader.uniforms.uGlow = FX.uGlow;
    shader.uniforms.uRimColor = FX.uRimColor;
    shader.uniforms.uRim = FX.uRim;
    shader.uniforms.uWrap = uWrap;
    shader.uniforms.uRimMul = uRimMul;
    shader.uniforms.uSelfGlow = uSelfGlow;
    shader.uniforms.uHole = FX.uHole;
    shader.uniforms.uHoleY = FX.uHoleY;
    shader.uniforms.uUltra = FX.uUltra;
    shader.uniforms.uUltraOn = FX.uUltraOn;
    const fur = o.fur ? '#define FUR\n' + (o.fur === 'shell' ? '#define FUR_SHELL\n' : '') : '';
    if (fur) { shader.uniforms.uFurLen = FUR.uLen; shader.uniforms.uFurNear = FUR.uNear; shader.uniforms.uShells = FUR.uShells; }
    if (o.shade) { shader.uniforms.uShade = { value: o.shade }; shader.uniforms.uShadeK = SHADE.uGround; }
    shader.vertexShader = fur + shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + VERT_PARS + (fur && FUR_VERT_PARS))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_SWAY + (fur && FUR_VERT));
    shader.fragmentShader = fur + shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_PARS + (fur && FUR_FRAG_PARS) + (o.shade ? '\nuniform sampler2D uShade; uniform float uShadeK;' : ''))
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + (fur && FUR_FRAG) + (o.shade ? 'diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.52, 0.55, 0.7 ), texture2D( uShade, vMapUv ).r * uShadeK );' : ''))
      .replace('#include <lights_lambert_pars_fragment>', LAMBERT_PARS)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + (o.shade ? '' : FRAG_HOLE)) // (the ground is never cut)
      .replace('#include <opaque_fragment>', FRAG_FINISH + '\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'shimu-soft-6' + (o.fur ?? '') + (o.shade ? 'shade' : '');
  return m;
}

/** Shared material instances (most meshes use one of these, which keeps programs and state changes low). */
export const MAT = {
  /** Shadow receivers: ground, buildings, big props. */
  solid: softMaterial({ wrap: 0 }),
  /** Round things that do not receive shadows: critters, foliage, small props. */
  soft: softMaterial({ wrap: 0.42 }),
  /** Critters: `soft`, with fur where it grows, and the skins it stands in up close. */
  fur: softMaterial({ wrap: 0.42, fur: 'base' }),
  furShell: softMaterial({ wrap: 0.5, rim: 1.15, fur: 'shell' }),
  /** Extra plush: clouds, Lumi's body. */
  plush: softMaterial({ wrap: 0.65, rim: 1.4 }),
  /** Double-sided thin things (leaves, flags, wings). */
  thin: softMaterial({ wrap: 0.5, side: THREE.DoubleSide }),
  /** See-through wings to wear. */
  gauze: softMaterial({ wrap: 0.6, rim: 1.5, side: THREE.DoubleSide, transparent: true, opacity: 0.66, depthWrite: false }),
  /** Always-lit (eyes shine, lamps in studio). */
  lit: softMaterial({ wrap: 0.5, selfGlow: 0.9 }),
};

/** Unlit vertex-coloured material (UI-like 3D bits, sparkles). */
export function flatMaterial(o: { transparent?: boolean; opacity?: number; side?: THREE.Side; depthWrite?: boolean; blending?: THREE.Blending; fog?: boolean } = {}): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: o.transparent ?? false,
    opacity: o.opacity ?? 1,
    side: o.side ?? THREE.FrontSide,
    depthWrite: o.depthWrite ?? true,
    blending: o.blending ?? THREE.NormalBlending,
    fog: o.fog ?? true,
  });
}
