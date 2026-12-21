/**
 * Sky dome (gradient, sun/moon glow, stars) and drifting toon clouds.
 */
import * as THREE from 'three';
import { Geo, rng } from '../kit/geo';
import { softMaterial, FX } from '../kit/material';

const VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * viewMatrix * vec4( position + cameraPosition, 1.0 );
  gl_Position = p.xyww;
}
`;

const FRAG = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uStars;
uniform float uTime;
varying vec3 vDir;
#include <common>
float hash3( vec3 p ) { return fract( sin( dot( p, vec3( 12.9898, 78.233, 37.719 ) ) ) * 43758.5453 ); }
void main() {
  vec3 d = normalize( vDir );
  float h = d.y;
  vec3 c = mix( uHorizon, uTop, pow( smoothstep( 0.0, 0.8, h ), 0.75 ) );
  float s = max( 0.0, dot( d, uSunDir ) );
  c += uSunColor * ( smoothstep( 0.9993, 0.9997, s ) * 1.2 + pow( s, 40.0 ) * 0.28 + pow( s, 5.0 ) * 0.1 );
  if ( uStars > 0.01 && h > 0.0 ) {
    vec3 g = floor( d * 90.0 );
    float r = hash3( g );
    float tw = 0.6 + 0.4 * sin( uTime * ( 1.0 + r * 3.0 ) + r * 40.0 );
    float star = step( 0.985, r ) * smoothstep( 0.45, 0.1, length( fract( d * 90.0 ) - 0.5 ) );
    c += vec3( 1.0, 0.97, 0.85 ) * star * tw * uStars * smoothstep( 0.0, 0.25, h );
  }
  gl_FragColor = vec4( c, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export interface Sky {
  group: THREE.Group;
  uniforms: {
    uTop: { value: THREE.Color }; uHorizon: { value: THREE.Color }; uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color }; uStars: { value: number };
  };
  cloudMat: THREE.MeshLambertMaterial;
  update(dt: number, camera: THREE.Camera): void;
  dispose(): void;
}

export function cloudGeo(seed: number): THREE.BufferGeometry {
  const r = rng(seed);
  const g = new Geo();
  const n = 4 + Math.floor(r() * 3);
  let x = -n * 0.55, end = x;
  for (let i = 0; i < n; i++) {
    const s = 0.9 + r() * 0.9 - Math.abs(i - (n - 1) / 2) * 0.16;
    g.ball(1, { at: [x, s * 0.42, (r() - 0.5) * 0.7], s: [s * 1.15, s * 0.78, s], c: { y: ['#E9E4FA', '#FFFFFF'], pow: 0.6 } }, 12);
    end = x;
    x += 0.95 + r() * 0.35;
  }
  // the flat belly, tucked in under the outer puffs
  g.ball(1, { at: [(end - n * 0.55) / 2, 0.05, 0], s: [(end + n * 0.55) / 2 + 0.5, 0.42, 1.0], c: '#EDE8FB' }, 12);
  return g.build();
}

export function createSky(): Sky {
  const uniforms = {
    uTop: { value: new THREE.Color('#62B8F2') },
    uHorizon: { value: new THREE.Color('#CFEFFB') },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunColor: { value: new THREE.Color('#FFF4DC') },
    uStars: { value: 0 },
    uTime: FX.uTime,
  };
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), mat);
  dome.frustumCulled = false;
  dome.renderOrder = -100;
  dome.name = 'sky';

  const group = new THREE.Group();
  group.add(dome);

  const cloudMat = softMaterial({ wrap: 0.7, rim: 0.6 });
  cloudMat.fog = false;
  const clouds = new THREE.Group();
  const r = rng(77);
  const geos = [cloudGeo(1), cloudGeo(2), cloudGeo(3), cloudGeo(4)];
  for (let i = 0; i < 18; i++) {
    const m = new THREE.Mesh(geos[i % geos.length], cloudMat);
    const a = (i / 18) * Math.PI * 2 + r() * 0.3;
    const dist = 120 + r() * 140;
    m.position.set(Math.cos(a) * dist, 14 + r() * 42, Math.sin(a) * dist);
    m.scale.setScalar(5 + r() * 9);
    m.rotation.y = -a + Math.PI / 2;
    clouds.add(m);
  }
  group.add(clouds);

  return {
    group, uniforms, cloudMat,
    update(dt) { clouds.rotation.y += dt * 0.004; },
    dispose() { dome.geometry.dispose(); mat.dispose(); geos.forEach(g => g.dispose()); cloudMat.dispose(); },
  };
}
