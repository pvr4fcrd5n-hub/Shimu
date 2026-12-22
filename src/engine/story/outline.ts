/**
 * Ultravioleta when only her outline can be seen: short dashes of light that walk round her silhouette, as if
 * somebody were still drawing her. One flat ribbon in the shape of the drop, of the flower on her head and of her two
 * little hands; the dashes, their round ends and their glow are the shader's.
 */
import * as THREE from 'three';
import { FX } from '../kit/material';
import { TAU } from '../kit/math';

export interface OutlineK {
  /** How much of it is there, how much is already drawn (0 … 1), and how high the body is filled under it (0 = not). */
  uSee: { value: number }; uInked: { value: number }; uFill: { value: number };
}

/** Half the width of the ribbon (the glow needs room), with the body's radius as 1. */
const WIDE = 0.2;

export function outline(drop: readonly [number, number][]): { mesh: THREE.Mesh; u: OutlineK } {
  const pos: number[] = [], at: number[] = [], own: number[] = [], idx: number[] = [];
  // where the flower is on her head, seen from the front
  const FX0 = 0.4, FY = 0.95, R = 0.56, rose = (a: number): [number, number] => { const r = R * (1 + 0.13 * Math.cos(a * 6)); return [FX0 + Math.cos(a + 0.35) * r, FY + Math.sin(a + 0.35) * r * 0.86]; };
  const inside = (x: number, y: number): boolean => Math.hypot(x - FX0, (y - FY) / 0.86) < R * 1.16;
  const path = (raw: [number, number][], closed: boolean, from: number, to: number, wide: number, hide?: (x: number, y: number) => boolean): void => {
    // points at even steps, so that the dashes are all alike
    const len = [0]; for (let i = 1; i < raw.length; i++) len.push(len[i - 1]! + Math.hypot(raw[i]![0] - raw[i - 1]![0], raw[i]![1] - raw[i - 1]![1]));
    const L = len[len.length - 1]!, n = Math.ceil(L / 0.045), dashes = Math.max(2, Math.round(L / 0.3)), pts: [number, number][] = [];
    for (let i = 0, j = 0; i <= n; i++) { const s = (i / n) * L; while (j < raw.length - 2 && len[j + 1]! < s) j++; const f = (s - len[j]!) / Math.max(1e-6, len[j + 1]! - len[j]!); pts.push([raw[j]![0] + (raw[j + 1]![0] - raw[j]![0]) * f, raw[j]![1] + (raw[j + 1]![1] - raw[j]![1]) * f]); }
    const base = pos.length / 3;
    pts.forEach(([x, y], i) => {
      const a = closed && i === 0 ? pts[n - 1]! : pts[Math.max(0, i - 1)]!, b = closed && i === n ? pts[1]! : pts[Math.min(n, i + 1)]!, dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, k = hide?.(x, y) ? 0 : 1;
      for (const s of [-1, 1]) { pos.push(x + (dy / d) * s * wide, y - (dx / d) * s * wide, 0); at.push((i / n) * dashes, s * wide); own.push(L / dashes, from + (i / n) * (to - from), k); }
      if (i < n) { const q = base + i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    });
  };
  const half = drop.map(([x, y]) => [x * 1.03, y * 1.03] as [number, number]);
  path([...half, ...half.slice(0, -1).reverse().map(([x, y]) => [-x, y] as [number, number])], true, 0, 0.62, WIDE, inside);
  path(Array.from({ length: 145 }, (_, i) => rose((i / 144) * TAU)), true, 0.6, 0.94, 0.15);
  for (const s of [-1, 1]) path(Array.from({ length: 9 }, (_, i) => { const a = -1.0 + (i / 8) * 2.3; return [s * (1.03 + 0.2 * Math.cos(a)), -0.2 + 0.17 * Math.sin(a)] as [number, number]; }), false, 0.92, 1, 0.15);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 2)); g.setAttribute('aOwn', new THREE.Float32BufferAttribute(own, 3)); g.setIndex(idx);
  const u = { uSee: { value: 0 }, uInked: { value: 1 }, uFill: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...u, uTime: FX.uTime, uNight: FX.uGlow }, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `attribute vec2 aAt; attribute vec3 aOwn; varying vec2 vAt; varying vec3 vOwn; void main() { vAt = aAt; vOwn = aOwn; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
    fragmentShader: /* glsl */ `
      uniform float uSee, uInked, uFill, uTime, uNight; varying vec2 vAt; varying vec3 vOwn;
      void main() {
        // one dash: a little sausage in the middle of its stretch, walking
        float u = ( fract( vAt.x - uTime * 0.55 ) - 0.5 ) * vOwn.x, half1 = vOwn.x * 0.2;
        float d = length( vec2( max( abs( u ) - half1, 0.0 ), vAt.y ) );
        float aa = 0.8 * length( vec2( dFdx( vAt.y ), dFdy( vAt.y ) ) ) + 0.004;
        float tip = uInked * 1.04, on = 1.0 - smoothstep( tip - 0.012, tip, vOwn.y );
        float pen = uInked < 0.999 ? smoothstep( 0.05, 0.0, abs( vOwn.y - tip + 0.012 ) ) : 0.0;
        float core = 1.0 - smoothstep( 0.052 - aa, 0.052 + aa, d ), ring = 1.0 - smoothstep( 0.052, 0.098 + aa, d ), glow = pow( 1.0 - smoothstep( 0.0, 0.2, d ), 2.0 );
        vec3 tone = 0.5 + 0.5 * cos( 6.2832 * ( vOwn.y * 1.5 - uTime * 0.12 + vec3( 0.0, 0.36, 0.7 ) ) );
        vec3 c = mix( vec3( 0.97, 0.96, 1.0 ), tone, 0.22 );
        // by day the dash has a violet edge, so that it is seen against the grass; by night it shines
        float edge = ring * ( 1.0 - core ) * mix( 0.85, 0.35, uNight );
        float gl = glow * mix( 0.3, 0.62, uNight ) + pen * 0.9 * glow;
        float seen = uSee * on * vOwn.z * ( 1.0 - 0.8 * smoothstep( 0.6, 1.0, uFill ) );
        gl_FragColor = vec4( c * core + vec3( 0.36, 0.26, 0.82 ) * edge + vec3( 0.66, 0.52, 1.0 ) * gl * ( 1.0 - core ), clamp( core + edge + gl * mix( 0.55, 0.05, uNight ), 0.0, 1.0 ) ) * seen;
      }`,
  });
  return { mesh: new THREE.Mesh(g, mat), u };
}
