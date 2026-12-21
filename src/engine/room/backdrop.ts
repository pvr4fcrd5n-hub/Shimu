/**
 * The soft space the room floats in: a screen-space vertical gradient taken from the sky of the hour
 * (creamy by day, peach at sunset, indigo with a few soft stars at night), a handful of slow puffy
 * clouds around and under the room, and a soft lilac shadow under the slab. No island, no sea.
 * Around a garden the same space is a real sky: bluer, with the clouds further out.
 */
import * as THREE from 'three';
import { cloudGeo } from '../render/sky';
import { softMaterial } from '../kit/material';
import { radialTex } from './textures';

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4( position.xy, 0.99999, 1.0 ); }
`;
const FRAG = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uBot;
uniform vec3 uGlowC;
uniform float uStars;
uniform float uTime;
uniform float uAspect;
varying vec2 vUv;
float hash12( vec2 p ) { vec3 p3 = fract( vec3( p.xyx ) * 0.1031 ); p3 += dot( p3, p3.yzx + 33.33 ); return fract( ( p3.x + p3.y ) * p3.z ); }
void main() {
  float y = vUv.y;
  vec3 c = mix( uBot, uTop, smoothstep( 0.0, 1.0, y ) );
  // a wide soft glow behind the room (the light of the hour)
  vec2 d = ( vUv - vec2( 0.5, 0.55 ) ) * vec2( uAspect, 1.0 );
  c += uGlowC * exp( -dot( d, d ) * 2.2 );
  if ( uStars > 0.01 ) {
    vec2 q = vUv * vec2( uAspect, 1.0 ) * 15.0;
    vec2 id = floor( q );
    float h = hash12( id );
    vec2 o = vec2( hash12( id + 3.1 ), hash12( id + 7.7 ) ) * 0.6 + 0.2;
    float r = length( fract( q ) - o );
    float tw = 0.65 + 0.35 * sin( uTime * ( 0.8 + h * 2.0 ) + h * 40.0 );
    float star = step( 0.9, h ) * ( smoothstep( 0.09, 0.0, r ) + 0.35 * smoothstep( 0.3, 0.0, r ) );
    c += vec3( 1.0, 0.96, 0.82 ) * star * tw * uStars * smoothstep( 0.25, 0.7, y );
  }
  gl_FragColor = vec4( c, 1.0 );
  #include <colorspace_fragment>
}
`;

interface Cloud { mesh: THREE.Mesh; sx: number; sy: number; depth: number; speed: number; scale: number }

export class Backdrop {
  readonly group = new THREE.Group();
  readonly u = {
    uTop: { value: new THREE.Color('#FBE8D4') }, uBot: { value: new THREE.Color('#FFF6E4') }, uGlowC: { value: new THREE.Color(0, 0, 0) },
    uStars: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 1 },
  };
  private quad: THREE.Mesh;
  private clouds: Cloud[] = [];
  private geos: THREE.BufferGeometry[] = [];
  private cloudMat = softMaterial({ wrap: 0.75, rim: 0.5 });
  private shadow: THREE.Mesh;

  constructor() {
    const mat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    this.quad.frustumCulled = false;
    this.quad.renderOrder = -1000;
    this.group.add(this.quad);
    this.geos = [cloudGeo(11), cloudGeo(12), cloudGeo(13)];
    // [screen-ish x across the room, height, distance behind, drift speed, size]
    const spots: [number, number, number, number, number][] = [
      [-1.05, 1.1, 1.5, 0.05, 0.55], [0.95, 0.4, 1.3, 0.04, 0.5], [-0.35, -0.2, 2.2, 0.03, 0.75], [0.45, 1.9, 2.6, 0.025, 0.7],
      [-0.95, -2.3, -0.2, 0.035, 0.6], [0.9, -2.0, -0.3, 0.04, 0.5], [0.1, -2.9, -0.9, 0.02, 0.7],
    ];
    spots.forEach(([sx, sy, depth, speed, scale], i) => {
      const mesh = new THREE.Mesh(this.geos[i % this.geos.length], this.cloudMat);
      mesh.castShadow = false; mesh.receiveShadow = false;
      this.group.add(mesh);
      this.clouds.push({ mesh, sx, sy, depth, speed, scale });
    });
    const sm = new THREE.MeshBasicMaterial({ map: radialTex(), color: '#7E6CC0', transparent: true, opacity: 0.3, depthWrite: false });
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), sm);
    this.shadow.renderOrder = -1;
    this.group.add(this.shadow);
  }

  private outdoor = false;

  /** Lay the clouds and the slab shadow out around a room (or a garden) of side S (room-local), seen along `yaw`. */
  layout(S: number, yaw: number, outdoor = false): void {
    this.outdoor = outdoor;
    const cx = S / 2 - (outdoor ? 0.5 : 0), cz = S / 2;
    this.shadow.position.set(cx + 0.15, outdoor ? -2.5 : -1.05, cz + 0.15);
    this.shadow.scale.set(S * (outdoor ? 1.5 : 1.55), 1, S * (outdoor ? 1.4 : 1.55));
    const bx = Math.sin(yaw), bz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    for (const c of this.clouds) {
      const far = outdoor ? 1.12 : 1, side = c.sx * far * S, back = c.depth * far * S * 0.5 + (outdoor && c.sy > 0 ? 2.5 : 0);
      c.mesh.userData.base = [cx + rx * side - bx * back, c.sy * (S / 4) - (outdoor && c.sy < 0 ? 0.7 : 0), cz + rz * side - bz * back];
      c.mesh.scale.setScalar(c.scale * (0.7 + S * 0.08) * (outdoor ? 1.15 : 1));
      c.mesh.rotation.y = yaw;
      c.mesh.userData.r = [rx, rz, S];
    }
  }

  /** Colours of the hour: sky top / horizon from the stage, `night` 0..1, star strength. */
  setColors(top: THREE.Color, horizon: THREE.Color, night: number, stars: number): void {
    const cream = new THREE.Color('#FFF4E2');
    // by day pale and creamy; at night keep the deep indigo of the sky
    const k = 1 - night;
    const o = this.outdoor;
    this.u.uTop.value.copy(horizon).lerp(top, (o ? 0.78 : 0.35) + (o ? 0.1 : 0.45) * night).lerp(cream, (o ? 0.06 : 0.5) * k);
    this.u.uBot.value.copy(horizon).lerp(cream, (o ? 0.3 : 0.62) * k).lerp(top, 0.15 * night);
    this.u.uGlowC.value.copy(horizon).multiplyScalar(0.18 * k + 0.1 * night);
    this.u.uStars.value = stars;
    this.cloudMat.color.setRGB(1, 1, 1).lerp(new THREE.Color('#C6C2F0'), night * 0.5);
  }

  update(t: number, aspect: number): void {
    this.u.uTime.value = t;
    this.u.uAspect.value = aspect;
    for (const c of this.clouds) {
      const b = c.mesh.userData.base as number[] | undefined, r = c.mesh.userData.r as number[] | undefined;
      if (!b || !r) continue;
      // a slow back-and-forth drift (no wrap-around pop)
      const off = Math.sin(t * c.speed * 1.5 + c.sx * 4) * r[2] * 0.12;
      c.mesh.position.set(b[0] + r[0] * off, b[1] + Math.sin(t * 0.3 + c.sx * 5) * 0.05, b[2] + r[1] * off);
    }
  }

  dispose(): void {
    this.quad.geometry.dispose(); (this.quad.material as THREE.Material).dispose();
    this.shadow.geometry.dispose(); (this.shadow.material as THREE.Material).dispose();
    for (const g of this.geos) g.dispose();
    this.cloudMat.dispose();
  }
}
