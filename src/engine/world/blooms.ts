/**
 * The secret drawings of the flowers ("El secreto del Faro", chapter 9): what a flower really wears in the light
 * nobody sees. Over every daisy and every tulip of the island goes a skin of light a little bigger than the flower:
 * deep violet petals with a drawing in them, that opens from the heart to the tips when the light arrives and closes
 * the same way. The whole island is one draw, and only what is open is in it; with no light there is nothing at all.
 *
 * The models say where their flowers are (`Model.blooms`), the island puts them in their place (./island.ts), and
 * ./unseen.ts says where the light is.
 */
import * as THREE from 'three';
import { FX } from '../kit/material';
import { PETAL_GLSL, petals } from '../story/petals';

/** One flower of the island: the middle of its petals, its size, how it is turned, and its drawing (0 … 4, always the same one). */
export interface BloomAt { x: number; y: number; z: number; r: number; yaw: number; kind: number; cup: number; of?: object; shown?: () => boolean }

/** Seconds a flower takes to open, or to close. */
const OPEN = 0.55;

const VERT = /* glsl */ `
attribute float aPart; attribute vec4 aAt; attribute vec4 aLook;
uniform float uTime, uWind;
varying vec2 vP; varying float vPart, vUp; varying vec3 vLook;
void main() {
  float open = aLook.z, cup = aLook.w, r = aAt.w;
  vPart = aPart; vLook = vec3( aLook.x, open, aLook.y ); vP = position.xz; vUp = position.y;
  // the same breeze that moves the flower under it (src/engine/kit/material.ts)
  float ph = aAt.x * 0.42 + aAt.z * 0.31, amp = 0.7 * uWind;
  vec3 c = aAt.xyz + vec3( amp * ( sin( uTime * 1.7 + ph ) * 0.055 + sin( uTime * 3.1 + ph * 1.9 ) * 0.02 ), 0.0, amp * cos( uTime * 1.3 + ph * 1.2 ) * 0.04 );
  if ( aPart < 0.5 ) { // the halo: a sheet that faces the camera
    // (from far away it is all there is to see of a flower: it keeps its size in the picture)
    vec4 mv = viewMatrix * vec4( c, 1.0 ); mv.xy += position.xz * r * 2.9 * max( 1.0, -mv.z / 12.0 ); vUp = smoothstep( 16.0, 30.0, -mv.z );
    // (its depth is that of something a bit nearer, or the ground would cut it with a straight edge)
    vec4 near = projectionMatrix * vec4( mv.xy, mv.z + r * 2.6, 1.0 );
    gl_Position = projectionMatrix * mv; gl_Position.z = near.z / near.w * gl_Position.w; return;
  }
  // it stretches as it opens, a bit too far and back
  float grow = 1.02 + 0.36 * ( open + 0.32 * sin( open * 3.14159 ) * open );
  grow *= 1.0 + 0.55 * smoothstep( 14.0, 38.0, distance( cameraPosition, c ) );
  vec3 p = position * vec3( grow, 1.0 + 0.4 * open, grow );
  float d = length( position.xz );
  p.y += cup * d * d * ( 1.0 - 0.45 * open ) + 0.1 * open;
  float s = sin( aLook.y ), k = cos( aLook.y );
  gl_Position = projectionMatrix * viewMatrix * vec4( c + r * vec3( p.x * k + p.z * s, p.y, -p.x * s + p.z * k ), 1.0 );
}
`;

const FRAG = /* glsl */ `
uniform float uTime, uGlow;
varying vec2 vP; varying float vPart, vUp; varying vec3 vLook;
${PETAL_GLSL}
void main() {
  float kind = vLook.x, open = vLook.y, d = length( vP );
  if ( vPart < 0.5 ) {
    if ( d > 1.0 ) discard;
    float a = ( 1.0 - d ) * ( 1.0 - d ) * open;
    // by day a breath of violet shade, so that the drawing stands out; by night, light
    vec3 tone = kind < 0.5 ? vec3( 0.42, 0.62, 1.0 ) : kind < 1.5 ? vec3( 0.85, 0.42, 1.0 ) : kind < 2.5 ? vec3( 0.36, 0.8, 0.95 ) : kind < 3.5 ? vec3( 0.8, 0.62, 0.95 ) : vec3( 0.98, 0.45, 0.9 );
    gl_FragColor = vec4( mix( vec3( 0.36, 0.26, 0.86 ) * 0.62, tone * mix( 0.5, 0.95, vUp ), uGlow ) * a, a * mix( 0.62, 0.12, uGlow ) );
    return;
  }
  vec4 c = petal( vP, vPart, kind, open, vLook.z, uTime );
  if ( c.a < 0.01 ) discard;
  gl_FragColor = vec4( c.rgb * c.a, c.a );
}
`;

export class Blooms {
  mesh: THREE.Mesh | null = null;
  private list: { b: BloomAt; open: number; want: boolean; wait: number; far: number }[] = [];
  private at!: THREE.InstancedBufferAttribute; private look!: THREE.InstancedBufferAttribute;
  private mat: THREE.ShaderMaterial | null = null;
  private awake = false;

  /** The flowers of an island (none = there is no island). */
  set(list: readonly BloomAt[]): void {
    this.dispose();
    this.list = list.map((b, i) => ({ b, open: 0, want: false, wait: (i * 0.618) % 1 * 0.16, far: 0 }));
  }

  /** Built the first time a light reaches a flower: who never wears the glasses never pays for it. */
  private build(): THREE.Mesh {
    const g = petals(new THREE.InstancedBufferGeometry(), true), n = this.list.length;
    const attr = (name: string): THREE.InstancedBufferAttribute => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.at = attr('aAt'); this.look = attr('aLook'); g.instanceCount = 0;
    this.mat ??= new THREE.ShaderMaterial({
      uniforms: { uTime: FX.uTime, uWind: FX.uWind, uGlow: FX.uGlow }, vertexShader: VERT, fragmentShader: FRAG,
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; m.renderOrder = 3; m.visible = false;
    return m;
  }

  /** `reach` = how much of the light arrives at a place (0 … 1). Returns true the frame the mesh is born. */
  update(dt: number, lit: boolean, reach: (x: number, z: number) => number, cam: THREE.Vector3, into: THREE.Group): void {
    if (!lit && !this.awake) return;
    const open = [] as typeof this.list;
    for (const f of this.list) {
      const want = lit && reach(f.b.x, f.b.z) > 0.3 && (f.b.shown?.() ?? true);
      if (want !== f.want) { f.want = want; f.wait = want ? ((f.b.x * 7.3 + f.b.z * 3.1) % 1 + 1) % 1 * 0.16 : 0; }
      if (f.wait > 0) f.wait -= dt; else f.open = Math.min(1, Math.max(0, f.open + (want ? dt : -dt) / OPEN));
      if (f.open > 0) { f.far = (f.b.x - cam.x) ** 2 + (f.b.y - cam.y) ** 2 + (f.b.z - cam.z) ** 2; open.push(f); }
    }
    this.awake = open.length > 0;
    if (!this.awake) { if (this.mesh) this.mesh.visible = false; return; }
    if (!this.mesh) into.add((this.mesh = this.build()));
    open.sort((a, b) => b.far - a.far); // (painted one over the other: the nearest last)
    open.forEach((f, i) => { const b = f.b; this.at.setXYZW(i, b.x, b.y, b.z, b.r); this.look.setXYZW(i, b.kind, b.yaw, f.open * f.open * (3 - 2 * f.open), b.cup); });
    this.at.needsUpdate = this.look.needsUpdate = true;
    (this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = open.length; this.mesh.visible = true;
  }

  dispose(): void { if (this.mesh) { this.mesh.parent?.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh = null; } this.list = []; this.awake = false; }
}
