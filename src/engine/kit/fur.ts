/**
 * Fur: what makes a critter look like a plush toy and not like plastic.
 *  - near the camera it is real: a few thin skins over the body, each showing where hairs still stand at that
 *    height (they grow out as you come closer, so nothing pops);
 *  - far away it is a hint of nap in the colour and a softer edge, for nearly nothing.
 * `Part.fuzz` says where it grows and how long.
 */
import * as THREE from 'three';

export const FUR = {
  /** Skins per critter seen up close: set by the picture quality (0 = none). */
  shells: 10,
  uShells: { value: 10 },
  /** Length of normal fur, in critter units. */
  uLen: { value: 0.0165 },
  /** How big a critter must be on the screen (its height over half the screen's) for fur to start, and to be whole. */
  uNear: { value: new THREE.Vector2(0.27, 0.5) },
};

export function setFurShells(n: number): void { FUR.shells = n; FUR.uShells.value = Math.max(1, n); }

export const FUR_VERT_PARS = /* glsl */ `
varying vec3 vFurP; varying vec3 vFurN; varying float vFuzz; varying float vFurK;
uniform float uFurLen; uniform vec2 uFurNear;
#ifdef FUR_SHELL
uniform float uShells; varying float vFurH;
#endif
`;

export const FUR_VERT = /* glsl */ `
vFurP = position; vFurN = normal; vFuzz = max( 0.0, -aFx.x );
{
  float furD = max( 0.05, -( modelViewMatrix * vec4( position, 1.0 ) ).z );
  vFurK = smoothstep( uFurNear.x, uFurNear.y, projectionMatrix[ 1 ][ 1 ] * length( modelMatrix[ 0 ].xyz ) / furD );
}
#ifdef FUR_SHELL
  vFurH = ( float( gl_InstanceID ) + 1.0 ) / uShells;
  float furL = uFurLen * vFuzz * vFurK * vFurH;
  transformed += normal * furL;
  transformed.y -= furL * vFurH * 0.35;
#endif
`;

export const FUR_FRAG_PARS = /* glsl */ `
varying vec3 vFurP; varying vec3 vFurN; varying float vFuzz; varying float vFurK;
uniform float uFurLen;
#ifdef FUR_SHELL
varying float vFurH;
#endif
// hairs grow on a lattice turned askew, so no row of them lines up with the body
const mat3 FUR_ASKEW = mat3( 0.5574, 0.7245, -0.4054, -0.2162, 0.5981, 0.7717, 0.8016, -0.3425, 0.4900 );
vec3 furHash( vec3 p ) { p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.xxy + p.yxx ) * p.zyx ); }
`;

/** Runs before the colour is lit: hairs in the skins, the undercoat and the nap in the body itself. */
export const FUR_FRAG = /* glsl */ `
{
  vec3 fn = normalize( vFurN );
  #ifdef FUR_SHELL
    if ( vFuzz * vFurK < 0.02 ) discard;
    // hairs lean down the body
    vec3 lean = vec3( 0.0, -1.0, 0.0 ) + fn * fn.y;
    vec3 fq = FUR_ASKEW * ( vFurP - lean * ( vFurH * vFuzz * uFurLen * 0.8 ) ) * 138.0;
    vec3 fr3 = furHash( floor( fq ) + 300.0 );
    vec3 fw = fract( fq ) - 0.5 - ( fr3 - 0.5 ) * 0.42, fax = FUR_ASKEW * fn;
    float fd = length( fw - fax * dot( fw, fax ) );
    // locks: some places stand a little taller
    float lock = 0.8 + 0.2 * sin( vFurP.x * 61.0 + sin( vFurP.y * 47.0 ) * 1.6 ) * sin( vFurP.y * 53.0 + vFurP.z * 44.0 );
    if ( fd > 0.66 * ( 1.0 - vFurH / ( ( 0.58 + 0.42 * fr3.x ) * lock + 0.02 ) ) ) discard;
    diffuseColor.rgb *= mix( vec3( 0.88, 0.84, 0.85 ), vec3( 1.13, 1.125, 1.115 ), vFurH ) * ( 0.965 + 0.07 * fr3.y );
  #else
    if ( vFuzz > 0.0 ) {
      vec3 fq = FUR_ASKEW * vFurP * 138.0; float px = max( length( dFdx( fq ) ), length( dFdy( fq ) ) );
      float nap = ( furHash( floor( fq ) + 300.0 ).y - 0.5 ) * ( 1.0 - smoothstep( 0.35, 0.95, px ) );
      diffuseColor.rgb *= ( 1.0 + nap * 0.14 ) * mix( vec3( 1.0 ), vec3( 0.87, 0.83, 0.84 ), vFurK * min( 1.0, vFuzz * 2.0 ) );
    }
  #endif
}
`;

const _p = new THREE.Vector3();
/** How many skins a critter part needs for this camera. */
export function furSkins(o: THREE.Object3D, cam: THREE.Camera): number {
  if (!FUR.shells) return 0;
  const e = o.matrixWorld.elements, s = Math.hypot(e[0], e[1], e[2]), P = cam.projectionMatrix.elements[5];
  const d = Math.max(0.05, _p.setFromMatrixPosition(o.matrixWorld).applyMatrix4(cam.matrixWorldInverse).z * -1);
  return (P * s) / d > FUR.uNear.value.x ? FUR.shells : 0;
}

/** The skins of a furry mesh: they share its vertices, and only its furry triangles are drawn. Null when it has none. */
export function furShell(base: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh<THREE.InstancedBufferGeometry> | null {
  const fx = base.getAttribute('aFx') as THREE.BufferAttribute, I = base.index!, idx: number[] = [];
  for (let i = 0; i < I.count; i += 3) {
    const a = I.getX(i), b = I.getX(i + 1), c = I.getX(i + 2);
    if (fx.getX(a) < 0 || fx.getX(b) < 0 || fx.getX(c) < 0) idx.push(a, b, c);
  }
  if (!idx.length) return null;
  const g = new THREE.InstancedBufferGeometry();
  for (const k of ['position', 'normal', 'color', 'aFx']) g.setAttribute(k, base.getAttribute(k));
  g.setIndex(fx.count > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  g.boundingSphere = base.boundingSphere; g.instanceCount = 0;
  const m = new THREE.Mesh(g, mat);
  m.onBeforeRender = (_r, _s, cam) => { g.instanceCount = furSkins(m, cam); };
  return m;
}
