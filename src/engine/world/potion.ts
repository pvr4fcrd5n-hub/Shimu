/**
 * What a potion does to the player on the island (Pociones de Mora). One effect at a time; it only
 * draws, and changes nothing but how the player looks and how fast they walk. Size and floating are
 * for walking about: they ease away in every other mode (a talk, fishing…) and come back after.
 */
import * as THREE from 'three';
import type { PotionEffect } from '../../core/types';
import { Geo } from '../kit/geo';
import { MAT, softMaterial } from '../kit/material';
import { TAU, clamp01, damp, easeOutBack, hash01, lerp } from '../kit/math';
import type { Actor } from './actor';
import type { Particles } from './fx';
import type { Island } from './island';

export interface PotionLook { effect: PotionEffect; colors: [string, string, string] }

/** What an effect gets each frame. `k` 0 … 1 = how much of it shows; `step` = how far the player moved. */
interface Frame { dt: number; t: number; k: number; a: Actor; isl: Island; step: number; h: number }
interface Fx { obj?: THREE.Object3D; update?(f: Frame): void; dispose?(): void; grow?: number; speed?: number; hover?: number; skin?: THREE.Material }

const RAINBOW = ['#FF7F95', '#FFB45A', '#FFE36B', '#86DE92', '#76C8F5', '#B79BF2'];
const PETALS = ['#FF9CC0', '#FFE27A', '#C9B4F4', '#FFB48A', '#A8DDF5', '#FFFFFF'];
const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

function instanced(geo: THREE.BufferGeometry, mat: THREE.Material, n: number, colors?: string[]): THREE.InstancedMesh {
  const m = new THREE.InstancedMesh(geo, mat, n);
  m.frustumCulled = false; m.castShadow = false;
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < n; i++) { m.setMatrixAt(i, ZERO); if (colors) m.setColorAt(i, _c.set(colors[i % colors.length]!)); }
  return m;
}
const put = (m: THREE.InstancedMesh, i: number, x: number, y: number, z: number, s: number, rx = 0, ry = 0, rz = 0, sx = 1): void => {
  _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(s * sx, s, s));
  m.setMatrixAt(i, _m);
};
const free = (o: THREE.InstancedMesh): void => { o.geometry.dispose(); o.dispose(); };

/** Soap bubbles you can see through, with a rainbow edge. */
export function soapMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV; varying float vH;
      void main() {
        vec4 mv = modelViewMatrix * instanceMatrix * vec4( position, 1.0 );
        vN = normalize( normalMatrix * mat3( instanceMatrix ) * normal ); vV = normalize( -mv.xyz ); vH = normal.y;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV; varying float vH;
      void main() {
        float f = 1.0 - clamp( dot( normalize( vN ), normalize( vV ) ), 0.0, 1.0 );
        vec3 rb = 0.66 + 0.34 * cos( 6.2831 * ( f * 1.3 + vH * 0.35 + vec3( 0.0, 0.33, 0.67 ) ) );
        float shine = smoothstep( 0.93, 0.98, dot( normalize( vN ), normalize( vec3( -0.45, 0.6, 0.66 ) ) ) );
        gl_FragColor = vec4( mix( mix( rb, vec3( 1.0 ), 0.12 + 0.42 * f ), vec3( 1.0 ), shine ), max( 0.3 + 0.7 * f, shine ) );
        #include <colorspace_fragment>
      }`,
  });
}

/** The soft material with a rainbow that flows up over whatever wears it (dark eyes stay dark). */
function rainbowSkin(): { mat: THREE.Material; hue: { value: number }; amount: { value: number } } {
  const mat = softMaterial({ wrap: 0.42 });
  const base = mat.onBeforeCompile;
  const hue = { value: 0 }, amount = { value: 0 };
  mat.onBeforeCompile = (shader, r) => {
    base.call(mat, shader, r);
    shader.uniforms.uHue = hue; shader.uniforms.uAmount = amount;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vRb;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvRb = ( modelMatrix * vec4( transformed, 1.0 ) ).y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vRb;\nuniform float uHue;\nuniform float uAmount;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float lum = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
          vec3 rb = 0.52 + 0.48 * cos( 6.2831 * ( uHue - vRb * 0.75 + vec3( 0.0, 0.33, 0.67 ) ) );
          diffuseColor.rgb = mix( diffuseColor.rgb, rb * ( 0.42 + lum * 0.7 ), 0.86 * uAmount * smoothstep( 0.02, 0.12, lum ) );
        }`);
  };
  mat.customProgramCacheKey = () => 'shimu-soft-rainbow';
  return { mat, hue, amount };
}

let glowTex: THREE.Texture | null = null;
function softSpot(): THREE.Texture {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return (glowTex = new THREE.CanvasTexture(c));
}

function cloudGeo(s: number): Geo {
  const g = new Geo();
  for (const [x, y, z, r] of [[0, 0, 0, 0.3], [-0.3, -0.03, 0.03, 0.22], [0.31, -0.02, -0.02, 0.23], [0.13, 0.02, 0.2, 0.2], [-0.14, 0.02, -0.18, 0.21], [0.16, 0.03, -0.17, 0.19], [-0.16, -0.01, 0.2, 0.19]] as const) {
    g.ball(r * s, { at: [x * s, y * s, z * s], s: [1, 0.62, 1], c: { y: ['#DCEBFA', '#FFFFFF'] } }, 14);
  }
  return g;
}

type Maker = (p: Particles, c: [string, string, string]) => Fx;

const MAKERS: Record<PotionEffect, Maker> = {
  tiny: () => ({ grow: 0.52 }),
  giant: () => ({ grow: 1.72, speed: 1.08 }),

  swift: p => {
    let acc = 0;
    return {
      speed: 1.5,
      update: ({ a, k, step }) => {
        acc += step;
        if (acc < 0.34 || k < 0.5) return;
        acc = 0;
        p.wind(a.x, a.y + rand(0.15, 0.75) * a.critter.root.scale.y, a.z, -a.vx, -a.vz);
      },
    };
  },

  bubbles: () => {
    const N = 22, g = new THREE.SphereGeometry(1, 18, 14);
    const m = instanced(g, soapMaterial(), N);
    m.renderOrder = 5;
    const b = Array.from({ length: N }, (_, i) => ({ x: 0, y: 0, z: 0, t: -i * 0.07, life: 1, s: 0.1, ph: rand(0, TAU), ox: 0, oz: 0 })); // they all come out at once, then keep coming
    let lx = NaN, lz = 0;
    return {
      obj: m,
      update: ({ dt, t, k, a, h, step }) => {
        const mx = step ? (a.x - lx) * 0.4 : 0, mz = step ? (a.z - lz) * 0.4 : 0;
        lx = a.x; lz = a.z;
        b.forEach((q, i) => {
          q.t += dt;
          if (q.t < 0) { m.setMatrixAt(i, ZERO); return; }
          if (q.t >= q.life || q.x === 0) {
            const an = rand(0, TAU), r = rand(0.22, 0.6);
            q.ox = Math.cos(an) * rand(0.06, 0.22); q.oz = Math.sin(an) * rand(0.06, 0.22);
            q.x = a.x + Math.cos(an) * r; q.y = a.y + rand(0.05, 0.7) * h; q.z = a.z + Math.sin(an) * r;
            q.t = 0; q.life = rand(1.7, 3.6); q.s = rand(0.08, 0.24);
          }
          // they rise and spread, and go along a little with whoever drank it
          q.y += dt * (0.24 + q.s * 0.8); q.x += mx + q.ox * dt; q.z += mz + q.oz * dt;
          const u = q.t / q.life;
          put(m, i, q.x + Math.sin(t * 1.7 + q.ph) * 0.07, q.y, q.z + Math.cos(t * 1.3 + q.ph) * 0.07, q.s * k * Math.min(1, u * 6) * (u > 0.96 ? 1.3 : 1));
        });
        m.instanceMatrix.needsUpdate = true;
      },
      dispose: () => { (m.material as THREE.Material).dispose(); free(m); },
    };
  },

  rainbow: () => {
    const N = 40, W = RAINBOW.length;
    const pos = new Float32Array(N * W * 2 * 3), col = new Float32Array(N * W * 2 * 4), idx: number[] = [];
    for (let i = 0; i < N; i++) for (let b = 0; b < W; b++) {
      _c.set(RAINBOW[b]!);
      for (const e of [0, 1]) { const o = (i * W * 2 + b * 2 + e) * 4; col[o] = _c.r; col[o + 1] = _c.g; col[o + 2] = _c.b; col[o + 3] = 0; }
      if (i < N - 1) { const p0 = i * W * 2 + b * 2, p1 = p0 + W * 2; idx.push(p0, p0 + 1, p1, p0 + 1, p1 + 1, p1); }
    }
    const g = new THREE.BufferGeometry();
    const pa = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), ca = new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', pa); g.setAttribute('color', ca); g.setIndex(idx);
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false; mesh.renderOrder = 3;
    const trail: { x: number; y: number; z: number; t: number }[] = [];
    const LIFE = 3.2;
    return {
      obj: mesh,
      update: ({ dt, t, k, a, isl }) => {
        for (const q of trail) q.t += dt;
        while (trail.length && trail[trail.length - 1]!.t > LIFE) trail.pop();
        const head = trail[0];
        if (!head || Math.hypot(a.x - head.x, a.z - head.z) > 0.17) { trail.unshift({ x: a.x, y: a.y, z: a.z, t: 0 }); if (trail.length > N - 1) trail.pop(); }
        // the first point is always at the feet, so the ribbon starts under the player
        const pts = [{ x: a.x, y: a.y, z: a.z, t: 0 }, ...trail];
        for (let i = 0; i < N; i++) {
          const q = pts[Math.min(i, pts.length - 1)]!, q0 = pts[Math.max(0, Math.min(i, pts.length - 1) - 1)]!, q1 = pts[Math.min(pts.length - 1, i + 1)]!;
          let nx = -(q1.z - q0.z), nz = q1.x - q0.x;
          const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
          const age = q.t / LIFE, al = i >= pts.length ? 0 : clamp01((1 - age) * 1.6) * 0.92 * k * clamp01(i / 2.2);
          const wide = 0.62 * (0.55 + 0.45 * clamp01(1 - age)) * k;
          for (let b = 0; b < W; b++) for (const e of [0, 1]) {
            const off = ((b + e) / W - 0.5) * wide, o = i * W * 2 + b * 2 + e;
            const x = q.x + nx * off, z = q.z + nz * off;
            pos[o * 3] = x; pos[o * 3 + 1] = Math.max(q.y, isl.heightAt(x, z)) + 0.055 + Math.sin(t * 3 - i * 0.35) * 0.012; pos[o * 3 + 2] = z;
            col[o * 4 + 3] = al;
          }
        }
        pa.needsUpdate = ca.needsUpdate = true;
      },
      dispose: () => { g.dispose(); mat.dispose(); },
    };
  },

  flowers: () => {
    const N = 34, g = new Geo();
    g.cyl(0.012, 0.012, 0.12, { at: [0, 0.06, 0], c: '#9BE08A' }, 5);
    for (let i = 0; i < 5; i++) { const q = (i / 5) * TAU; g.ball(0.052, { at: [Math.cos(q) * 0.062, 0.135, Math.sin(q) * 0.062], s: [1, 0.45, 1], c: '#FFFFFF' }, 8); }
    g.ball(0.036, { at: [0, 0.15, 0], s: [1, 0.7, 1], c: '#FFD98A' }, 8);
    const m = instanced(g.build(), softMaterial({ wrap: 0.5, selfGlow: 0.12 }), N, PETALS);
    const f = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, t: 99, r: 0, s: 1 }));
    let next = 0, acc = 0, side = 1, still = 0;
    const plant = (x: number, z: number, isl: Island): void => {
      const q = f[next]!; next = (next + 1) % N;
      q.x = x; q.z = z; q.y = isl.heightAt(x, z); q.t = 0; q.r = rand(0, TAU); q.s = rand(1.15, 1.75);
    };
    return {
      obj: m,
      update: ({ dt, k, a, isl, step }) => {
        acc += step;
        if (acc > 0.3) {
          acc = 0; side = -side;
          const s = Math.sin(a.yaw), c = Math.cos(a.yaw);
          plant(a.x - s * 0.18 + c * side * rand(0.14, 0.32), a.z - c * 0.18 - s * side * rand(0.14, 0.32), isl);
        }
        still = step > 0.001 ? 0.5 : still - dt;
        if (still <= 0) { still = 0.55; const an = rand(0, TAU), r = rand(0.42, 0.95); plant(a.x + Math.cos(an) * r, a.z + Math.sin(an) * r, isl); }
        f.forEach((q, i) => {
          q.t += dt;
          const s = q.t < 0.45 ? easeOutBack(q.t / 0.45) : q.t < 6 ? 1 : Math.max(0, 1 - (q.t - 6) / 0.6);
          if (s <= 0) m.setMatrixAt(i, ZERO); else put(m, i, q.x, q.y, q.z, s * q.s * k, 0, q.r, 0);
        });
        m.instanceMatrix.needsUpdate = true;
      },
      dispose: () => { (m.material as THREE.Material).dispose(); free(m); },
    };
  },

  butterflies: () => {
    const N = 7, g = new Geo();
    g.ball(1, { at: [0.075, 0, 0.02], s: [0.075, 0.006, 0.062], c: '#FFFFFF' }, 8);
    g.ball(1, { at: [0.06, 0, -0.055], s: [0.05, 0.006, 0.042], c: '#FFFFFF' }, 8);
    g.ball(1, { at: [0, 0, 0], s: [0.011, 0.011, 0.06], c: '#7A5C8E' }, 6);
    const m = instanced(g.build(), softMaterial({ wrap: 0.6, side: THREE.DoubleSide, selfGlow: 0.25 }), N * 2);
    const cols = ['#FF9CC0', '#FFE27A', '#A8DDF5', '#C9B4F4', '#FFB48A', '#B6ECC4', '#FFFFFF'];
    for (let i = 0; i < N; i++) { _c.set(cols[i]!); m.setColorAt(i * 2, _c); m.setColorAt(i * 2 + 1, _c); }
    const at = Array.from({ length: N }, () => ({ x: NaN, y: 0, z: 0 }));
    return {
      obj: m,
      update: ({ dt, t, k, a, h }) => {
        at.forEach((q, i) => {
          const w = 0.7 + hash01(i) * 0.6, an = t * w * (i % 2 ? 1 : -1) + i * 2.1, r = 0.42 + hash01(i + 5) * 0.42;
          const tx = a.x + Math.cos(an) * r, tz = a.z + Math.sin(an) * r, ty = a.y + (0.45 + hash01(i + 9) * 0.65) * h + Math.sin(t * 2.1 + i) * 0.12;
          if (Number.isNaN(q.x)) { q.x = tx; q.y = ty; q.z = tz; }
          const px = q.x, pz = q.z;
          q.x = damp(q.x, tx, 4.5, dt); q.y = damp(q.y, ty, 4.5, dt); q.z = damp(q.z, tz, 4.5, dt);
          const yaw = Math.atan2(q.x - px, q.z - pz), flap = Math.sin(t * 16 + i * 4) * 0.95 + 0.25;
          for (const s of [1, -1]) {
            _e.set(0, yaw, s * flap, 'YXZ');
            _m.compose(_p.set(q.x, q.y, q.z), _q.setFromEuler(_e), _s.set(s * 1.6 * k, 1.6 * k, 1.6 * k));
            m.setMatrixAt(i * 2 + (s > 0 ? 0 : 1), _m);
          }
        });
        _e.order = 'XYZ';
        m.instanceMatrix.needsUpdate = true;
      },
      dispose: () => { (m.material as THREE.Material).dispose(); free(m); },
    };
  },

  glow: (_p0, c) => {
    const root = new THREE.Group();
    const tex = softSpot();
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: c[1], transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex, color: c[0], transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
    pool.renderOrder = 2;
    const g = new Geo(); g.ball(0.032, { c: '#FFF9C4' }, 7);
    const N = 9, m = instanced(g.build(), softMaterial({ wrap: 0.6, selfGlow: 1.7 }), N);
    root.add(halo, pool, m);
    return {
      obj: root,
      update: ({ t, k, a, h, isl }) => {
        const b = 1 + Math.sin(t * 2.4) * 0.07;
        halo.position.set(a.x, a.y + 0.86 * h, a.z); halo.scale.setScalar(2.05 * b * k * Math.max(0.6, h)); // high enough not to be cut by the ground
        pool.position.set(a.x, isl.heightAt(a.x, a.z) + 0.06, a.z); pool.scale.setScalar(4.6 * b * k);
        for (let i = 0; i < N; i++) {
          const an = t * (0.8 + hash01(i) * 0.7) + i * 1.7, r = 0.45 + hash01(i + 3) * 0.45;
          put(m, i, a.x + Math.cos(an) * r, a.y + (0.2 + hash01(i + 7) * 0.95) * h + Math.sin(t * 1.9 + i * 2) * 0.13, a.z + Math.sin(an) * r, k * (0.75 + 0.45 * Math.sin(t * 5 + i * 2)));
        }
        m.instanceMatrix.needsUpdate = true;
      },
      dispose: () => { halo.material.dispose(); (pool.material as THREE.Material).dispose(); pool.geometry.dispose(); (m.material as THREE.Material).dispose(); free(m); },
    };
  },

  cloud: p => {
    const mesh = new THREE.Mesh(cloudGeo(1.12).build(), MAT.plush);
    mesh.castShadow = true;
    let acc = 0;
    return {
      obj: mesh, hover: 0.46, speed: 1.1,
      update: ({ t, k, a, step }) => {
        mesh.position.set(a.x, a.y + a.hover - 0.1 + Math.sin(t * 2.1) * 0.02, a.z);
        mesh.rotation.y = a.yaw;
        mesh.scale.setScalar(Math.max(0.001, k) * (1 + Math.sin(t * 2.7) * 0.025));
        acc += step;
        if (acc > 0.5) { acc = 0; p.puff(a.x - Math.sin(a.yaw) * 0.4, a.y + a.hover * 0.7, a.z - Math.cos(a.yaw) * 0.4, '#FFFFFF'); }
      },
      dispose: () => mesh.geometry.dispose(),
    };
  },

  snow: p => {
    const root = new THREE.Group();
    const cl = new THREE.Mesh(cloudGeo(0.95).build(), MAT.plush);
    cl.castShadow = false;
    const g = new Geo();
    for (let i = 0; i < 3; i++) g.box(0.078, 0.013, 0.013, { rot: [0, 0, (i / 3) * Math.PI], c: '#FFFFFF' }, 0.005);
    const N = 34, m = instanced(g.build(), softMaterial({ wrap: 0.6, selfGlow: 0.7 }), N);
    root.add(cl, m);
    let cx = NaN, cz = 0, acc = 0;
    const f = Array.from({ length: N }, (_, i) => ({ u: i / N, x: rand(-1, 1), z: rand(-1, 1), v: rand(0.42, 0.7), r: rand(0, TAU), ox: 0, oz: 0 }));
    return {
      obj: root,
      update: ({ dt, t, k, a, h, step }) => {
        if (Number.isNaN(cx)) { cx = a.x; cz = a.z; }
        cx = damp(cx, a.x, 10, dt); cz = damp(cz, a.z, 10, dt);
        const top = 1.42 * h + 0.12;
        cl.position.set(cx, a.y + top + Math.sin(t * 1.7) * 0.03, cz); cl.scale.setScalar(Math.max(0.001, k)); cl.rotation.y = Math.sin(t * 0.5) * 0.4;
        f.forEach((q, i) => {
          q.u += (dt * q.v) / Math.max(0.6, top);
          if (q.u >= 1) { q.u -= 1; q.x = rand(-1, 1); q.z = rand(-1, 1); q.ox = cx; q.oz = cz; }
          const x = lerp(q.ox || cx, cx, 0.25) + q.x * 0.42 + Math.sin(t * 1.6 + q.r) * 0.05, z = lerp(q.oz || cz, cz, 0.25) + q.z * 0.42 + Math.cos(t * 1.4 + q.r) * 0.05;
          put(m, i, x, a.y + top * (1 - q.u), z, k * Math.min(1, (1 - q.u) * 8, q.u * 8 + 0.2), t + q.r, q.r, t * 0.8 + q.r);
        });
        m.instanceMatrix.needsUpdate = true;
        acc += step;
        if (acc > 0.55) { acc = 0; p.puff(a.x, a.y, a.z, '#FFFFFF'); }
      },
      dispose: () => { cl.geometry.dispose(); (m.material as THREE.Material).dispose(); free(m); },
    };
  },

  colors: () => {
    const s = rainbowSkin();
    return { skin: s.mat, update: ({ t, k }) => { s.hue.value = t * 0.22; s.amount.value = k; }, dispose: () => s.mat.dispose() };
  },

  stars: (p, c) => {
    const g = new Geo(); g.star(0.085, 0.032, { c: '#FFFFFF' });
    const N = 8, m = instanced(g.build(), softMaterial({ wrap: 0.6, selfGlow: 0.95 }), N, ['#FFD25E', '#FFE98A', '#C9B4F4', '#A8DDF5']);
    let acc = 0, idle = 0;
    return {
      obj: m,
      update: ({ dt, t, k, a, h, step }) => {
        for (let i = 0; i < N; i++) {
          const an = t * 1.25 + (i / N) * TAU, r = 0.62;
          const y = 0.62 + Math.sin(an) * 0.24;
          put(m, i, a.x + Math.cos(an) * r, a.y + y * h, a.z + Math.sin(an) * r, k * (0.85 + 0.3 * Math.sin(t * 4 + i * 1.7)), 0, t * 1.8 + i, Math.sin(t * 2 + i) * 0.3);
        }
        m.instanceMatrix.needsUpdate = true;
        acc += step; idle -= dt;
        if (acc > 0.3) { acc = 0; p.sparkle(a.x - Math.sin(a.yaw) * 0.3, a.y + rand(0.1, 0.6) * h, a.z - Math.cos(a.yaw) * 0.3, 2, Math.random() < 0.5 ? '#FFE27A' : c[1]); }
        else if (idle <= 0) { idle = 0.7; const an = rand(0, TAU); p.sparkle(a.x + Math.cos(an) * 0.5, a.y + rand(0.2, 1) * h, a.z + Math.sin(an) * 0.5, 1); }
      },
      dispose: () => { (m.material as THREE.Material).dispose(); free(m); },
    };
  },
};

export class PotionFx {
  readonly group = new THREE.Group();
  private fx: Fx | null = null;
  private look: PotionLook | null = null;
  private key = '';
  private k = 0;
  private grow = 1; private hover = 0;
  private lx = NaN; private lz = 0;
  /** How much faster the player goes. */
  speed = 1;

  constructor(private particles: Particles) {}

  get effect(): PotionEffect | null { return this.look?.effect ?? null; }
  /** How big the player is drawn now (the camera gives a giant a little more room). */
  get size(): number { return this.grow; }

  set(look: PotionLook | null, a: Actor): void {
    const key = look ? look.effect + look.colors.join() : '';
    if (key === this.key) return;
    this.key = key; this.look = look;
    if (this.fx) { if (this.fx.obj) this.group.remove(this.fx.obj); this.fx.dispose?.(); if (this.fx.skin) a.critter.setSkin(null); this.fx = null; }
    this.k = 0; this.lx = NaN;
    if (look) {
      this.fx = MAKERS[look.effect](this.particles, look.colors);
      if (this.fx.obj) this.group.add(this.fx.obj);
      if (this.fx.skin) a.critter.setSkin(this.fx.skin);
    }
    this.speed = this.fx?.speed ?? 1;
  }

  /** The moment a potion is drunk (or wears off): a puff of its colours round the player. */
  puff(a: Actor, colors: [string, string, string]): void {
    this.particles.sparkle(a.x, a.y + 0.55, a.z, 16, colors[2]);
    this.particles.sparkle(a.x, a.y + 0.4, a.z, 8, colors[1]);
    this.particles.bubbles(a.x, a.y + 0.3, a.z, 8, 0.35);
  }

  /** `walking` = the player is out on the island and free to move ('explore'). */
  update(dt: number, t: number, a: Actor, isl: Island, walking: boolean, shown: boolean): void {
    const fx = this.fx;
    this.group.visible = shown;
    const g = fx?.grow ?? 1, h = fx?.hover ?? 0;
    this.grow = damp(this.grow, walking ? g : 1 + (g - 1) * 0.12, 4.5, dt);
    this.hover = damp(this.hover, walking ? h : h * 0.35, 3.5, dt);
    a.grow = Math.abs(this.grow - 1) < 0.002 ? 1 : this.grow;
    a.hover = this.hover < 0.004 ? 0 : this.hover + (fx?.hover ? Math.sin(t * 2.1) * 0.02 : 0);
    a.glide = !!fx?.hover;
    if (!fx) return;
    this.k = damp(this.k, 1, 3.2, dt);
    const step = Number.isNaN(this.lx) ? 0 : Math.hypot(a.x - this.lx, a.z - this.lz);
    this.lx = a.x; this.lz = a.z;
    fx.update?.({ dt, t, k: this.k, a, isl, step: step > 2 ? 0 : step, h: this.grow });
  }

  dispose(): void { this.fx?.dispose?.(); this.fx = null; }
}
