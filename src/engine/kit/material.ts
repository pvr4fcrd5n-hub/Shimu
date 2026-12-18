/**
 * The Shimu look: one soft, vertex-coloured Lambert material with
 *  - optional wrapped diffuse (light wraps around round things: plush / clay feel),
 *  - a sky-tinted rim light,
 *  - wind sway (aFx.x) and night glow (aFx.y) driven by shared uniforms.
 * All materials share the uniforms in `FX`, updated once per frame by the stage.
 */
import * as THREE from 'three';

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
};

const VERT_PARS = /* glsl */ `
attribute vec2 aFx;
varying float vGlow;
uniform float uTime;
uniform float uWind;
`;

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
`;

const FRAG_PARS = /* glsl */ `
varying float vGlow;
uniform float uGlow;
uniform vec3 uRimColor;
uniform float uRim;
uniform float uWrap;
uniform float uRimMul;
uniform float uSelfGlow;
uniform vec4 uHole;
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
if ( uHole.z > 0.5 && vViewPosition.z < uHole.w - 1.3 ) {
  float holeD = distance( gl_FragCoord.xy, uHole.xy ) / uHole.z;
  float holeN = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
  if ( holeD < 0.7 + 0.3 * holeN ) discard;
}
`;

const FRAG_FINISH = /* glsl */ `
{
  vec3 vdir = normalize( vViewPosition );
  float fr = 1.0 - saturate( dot( normal, vdir ) );
  fr = fr * fr * fr;
  vec3 nW = inverseTransformDirection( normal, viewMatrix );
  outgoingLight += diffuseColor.rgb * uRimColor * ( fr * uRim * uRimMul * ( 0.25 + 0.75 * saturate( nW.y * 0.5 + 0.6 ) ) );
  outgoingLight += diffuseColor.rgb * ( vGlow * uGlow + uSelfGlow );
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
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + VERT_PARS)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_SWAY);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_PARS)
      .replace('#include <lights_lambert_pars_fragment>', LAMBERT_PARS)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + FRAG_HOLE)
      .replace('#include <opaque_fragment>', FRAG_FINISH + '\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'shimu-soft-2';
  return m;
}

/** Shared material instances (most meshes use one of these, which keeps programs and state changes low). */
export const MAT = {
  /** Shadow receivers: ground, buildings, big props. */
  solid: softMaterial({ wrap: 0 }),
  /** Round things that do not receive shadows: critters, foliage, small props. */
  soft: softMaterial({ wrap: 0.42 }),
  /** Extra plush: clouds, Lumi's body. */
  plush: softMaterial({ wrap: 0.65, rim: 1.4 }),
  /** Double-sided thin things (leaves, flags, wings). */
  thin: softMaterial({ wrap: 0.5, side: THREE.DoubleSide }),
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
