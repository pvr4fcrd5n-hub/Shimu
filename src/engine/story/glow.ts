/**
 * Light and mist for "El secreto del Faro": the glow round a little light, the mist, the lamp of the Faro with
 * its seven bands, and the seven beams. All of it is flat sheets that turn to the camera, or drawn on a plain
 * tube, so it costs next to nothing. Colours here are what reaches the screen (sRGB), added on top of the picture.
 */
import * as THREE from 'three';
import { col, type ColorLike } from '../kit/palette';
import { FX } from '../kit/material';
import { clamp01, damp, TAU } from '../kit/math';

const rgb = (c: ColorLike): THREE.Vector3 => { const k = col(c).clone().convertLinearToSRGB(); return new THREE.Vector3(k.r, k.g, k.b); };
const QUAD = new THREE.PlaneGeometry(2, 2);

/** `solid` 0 = only adds light, 1 = covers like paint. */
const overlay = (o: THREE.ShaderMaterialParameters): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, ...o,
});

const NOISE = /* glsl */ `
float h2( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float n2( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h2( i ), h2( i + vec2( 1.0, 0.0 ) ), f.x ), mix( h2( i + vec2( 0.0, 1.0 ) ), h2( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }
`;

/** A round glow that faces the camera, or lies on the ground. */
export class Halo {
  readonly mesh: THREE.Mesh;
  private u = { uColor: { value: new THREE.Vector3() }, uK: { value: 0 }, uSize: { value: 1 }, uSolid: { value: 0.25 }, uOver: { value: 0 }, uLean: { value: new THREE.Vector3() } };
  /** On a slope it leans with the ground (what it climbs per unit in x and in z, and a little lift): flat, the hill cuts it with a hard edge. */
  lean(x: number, z: number, lift: number): void { this.u.uLean.value.set(x, z, lift); }
  /** How far it comes forward when it is seen from above, so that a floor under it does not cut it in half. */
  over(d: number): void { this.u.uOver.value = d; }
  constructor(color: ColorLike, flat = false) {
    this.u.uColor.value.copy(rgb(color));
    const mat = overlay({
      uniforms: this.u, side: THREE.DoubleSide, polygonOffset: flat, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: flat
        ? /* glsl */ `uniform float uSize; uniform vec3 uLean; varying vec2 vP; varying float vUp; void main() { vP = position.xy; vUp = 0.0; vec2 q = vec2( position.x, -position.y ) * uSize; gl_Position = projectionMatrix * modelViewMatrix * vec4( q.x, dot( uLean.xy, q ) + uLean.z, q.y, 1.0 ); }`
        : /* glsl */ `uniform float uSize, uOver; varying vec2 vP; varying float vUp; void main() { vP = position.xy; vec4 mv = modelViewMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ); mv.xy += position.xy * uSize; vUp = min( 1.0, uOver ) * smoothstep( 0.3, 0.5, viewMatrix[ 1 ][ 2 ] ); mv.xyz *= 1.0 - uOver * vUp / max( length( mv.xyz ), uOver * 2.0 + 0.01 ); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uK, uSolid; varying vec2 vP; varying float vUp; void main() { float d = length( vP ); if ( d > 1.0 ) discard; float a = ( 1.0 - d ) * ( 1.0 - d ) * uK * ( 1.0 - 0.7 * vUp ); gl_FragColor = vec4( uColor * a, a * uSolid ); }`,
    });
    this.mesh = new THREE.Mesh(QUAD, mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = flat ? 2 : 4; this.mesh.visible = false;
  }
  tint(c: ColorLike): void { this.u.uColor.value.copy(rgb(c)); }
  set(size: number, k: number, solid = 0.25): void { this.u.uSize.value = size; this.u.uK.value = k; this.u.uSolid.value = solid; this.mesh.visible = k > 0.004; }
  dispose(): void { this.mesh.parent?.remove(this.mesh); (this.mesh.material as THREE.Material).dispose(); }
}

/** Pools of light lying on the ground, all in one draw: the dew that shows the way. */
export class Pools {
  readonly mesh: THREE.Mesh;
  private at: Float32Array; private k: Float32Array;
  private geo = new THREE.InstancedBufferGeometry();
  private u = { uColor: { value: new THREE.Vector3() } };
  constructor(color: ColorLike, readonly max = 10) {
    this.u.uColor.value.copy(rgb(color));
    this.at = new Float32Array(max * 4); this.k = new Float32Array(max);
    this.geo.index = QUAD.index; this.geo.setAttribute('position', QUAD.getAttribute('position'));
    const attr = (name: string, a: Float32Array, n: number): void => { const b = new THREE.InstancedBufferAttribute(a, n); b.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute(name, b); };
    attr('aAt', this.at, 4); attr('aK', this.k, 1);
    this.geo.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.geo, overlay({
      uniforms: this.u, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: /* glsl */ `attribute vec4 aAt; attribute float aK; varying vec2 vP; varying float vK; void main() { vP = position.xy; vK = aK; gl_Position = projectionMatrix * viewMatrix * vec4( aAt.x + position.x * aAt.w, aAt.y, aAt.z - position.y * aAt.w, 1.0 ); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; varying vec2 vP; varying float vK;
        void main() {
          float d = length( vP ); if ( d > 1.0 ) discard;
          // a soft pool, and a ring that opens as the light goes by
          float pool = ( 1.0 - d ) * ( 1.0 - d ), rim = smoothstep( 0.16, 0.0, abs( d - 0.3 - 0.5 * clamp( vK - 0.5, 0.0, 0.5 ) * 1.6 ) );
          float a = clamp( ( pool * 0.9 + rim * 0.55 ) * vK, 0.0, 1.0 );
          gl_FragColor = vec4( mix( uColor, vec3( 1.0 ), pool * 0.6 ) * a, a * 0.72 );
        }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
  }
  put(i: number, x: number, y: number, z: number, size: number, k: number): void { this.at.set([x, y, z, size], i * 4); this.k[i] = k; }
  show(n: number): void {
    this.geo.instanceCount = Math.min(n, this.max); this.mesh.visible = n > 0;
    (this.geo.getAttribute('aAt') as THREE.BufferAttribute).needsUpdate = true; (this.geo.getAttribute('aK') as THREE.BufferAttribute).needsUpdate = true;
  }
  dispose(): void { this.mesh.parent?.remove(this.mesh); this.geo.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}

// ───────────────────────── mist ─────────────────────────

interface Puff { x: number; y: number; z: number; vx: number; vy: number; vz: number; size: number; grow: number; a: number; t: number; life: number; seed: number; tint: number }
const MIST = 150;
const TINTS = ['#FFFFFF', '#FF8E92', '#FFB374', '#FFE07A', '#A2E493', '#84C8FA', '#9AA4FF', '#CFA6FF'].map(rgb);

/** Soft puffs of mist: the ones that live a while and fade, and the ones somebody holds in place every frame. */
export class Mist {
  readonly mesh: THREE.Mesh;
  private list: Puff[] = [];
  private held = 0;
  private at = new Float32Array(MIST * 4); private tone = new Float32Array(MIST * 4); private seed = new Float32Array(MIST);
  private geo = new THREE.InstancedBufferGeometry();
  private u = { uAir: { value: new THREE.Vector3(1, 1, 1) }, uLow: { value: new THREE.Vector3(1, 1, 1) }, uTime: FX.uTime };

  constructor() {
    this.geo.index = QUAD.index; this.geo.setAttribute('position', QUAD.getAttribute('position'));
    const attr = (name: string, a: Float32Array, n: number): void => { const b = new THREE.InstancedBufferAttribute(a, n); b.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute(name, b); };
    attr('aAt', this.at, 4); attr('aTone', this.tone, 4); attr('aSeed', this.seed, 1);
    this.geo.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.geo, overlay({
      uniforms: this.u,
      vertexShader: /* glsl */ `
        attribute vec4 aAt; attribute vec4 aTone; attribute float aSeed; varying vec2 vP; varying vec4 vTone; varying float vSeed; uniform float uTime;
        void main() {
          vP = position.xy; vTone = aTone; vSeed = aSeed;
          vec4 mv = modelViewMatrix * vec4( aAt.xyz, 1.0 );
          mv.xy += position.xy * aAt.w;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vP; varying vec4 vTone; varying float vSeed; uniform vec3 uAir, uLow; uniform float uTime;
        ${NOISE}
        void main() {
          vec2 q = vP * 1.5 + vSeed * 17.0; q += vec2( uTime * 0.07, -uTime * 0.05 );
          float n = n2( q ) * 0.65 + n2( q * 2.3 + 4.0 ) * 0.35;
          float d = length( vP ), a = smoothstep( 1.0, 0.0, d + ( n - 0.5 ) * 0.5 * smoothstep( 0.0, 0.6, d ) ) * smoothstep( 1.0, 0.6, d ) * vTone.a;
          if ( a < 0.004 ) discard;
          // white mist takes the light of the hour; mist with a colour in it has a light of its own
          float own = smoothstep( 0.02, 0.2, 1.0 - min( vTone.r, min( vTone.g, vTone.b ) ) );
          vec3 c = mix( mix( uLow, uAir, smoothstep( -0.7, 0.6, vP.y + ( n - 0.5 ) * 0.8 ) ), vec3( 0.95 ), own ) * vTone.rgb;
          gl_FragColor = vec4( c * a, a * ( 1.0 - 0.55 * own ) );
        }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false;
  }

  /** One puff that drifts, swells and fades. */
  add(x: number, y: number, z: number, o: { size?: number; grow?: number; a?: number; life?: number; vx?: number; vy?: number; vz?: number; tint?: number } = {}): void {
    if (this.list.length > MIST - 34) this.list.shift();
    this.list.push({ x, y, z, vx: o.vx ?? 0, vy: o.vy ?? 0.12, vz: o.vz ?? 0, size: o.size ?? 0.3, grow: o.grow ?? 0.35, a: o.a ?? 0.7, t: 0, life: o.life ?? 1.1, seed: Math.random(), tint: o.tint ?? 0 });
  }
  /** A burst in every direction: somebody was here. */
  burst(x: number, y: number, z: number, n = 12, r = 0.35, power = 1): void {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + Math.random() * 0.5, u = Math.random() * 1.4 - 0.5, k = Math.sqrt(1 - Math.min(1, u * u));
      this.add(x + Math.cos(a) * k * r, y + u * r * 0.8, z + Math.sin(a) * k * r, { vx: Math.cos(a) * k * power * 0.9, vy: u * power * 0.6 + 0.15, vz: Math.sin(a) * k * power * 0.9, size: 0.24 + Math.random() * 0.2, grow: 0.5, a: 0.8, life: 0.8 + Math.random() * 0.6 });
    }
  }

  begin(): void { this.held = 0; }
  /** This frame only: a puff somebody holds where it is. */
  hold(x: number, y: number, z: number, size: number, a: number, seed: number, tint?: THREE.Vector3): void { this.write(this.held++, x, y, z, size, a, seed, tint ?? TINTS[0]!); }

  private write(i: number, x: number, y: number, z: number, size: number, a: number, seed: number, c: THREE.Vector3): void {
    if (i >= MIST) return;
    this.at.set([x, y, z, size], i * 4); this.tone.set([c.x, c.y, c.z, a], i * 4); this.seed[i] = seed;
  }

  end(dt: number): void {
    const night = FX.uGlow.value;
    this.u.uAir.value.set(1 - night * 0.4, 1 - night * 0.34, 1 - night * 0.13); this.u.uLow.value.set(0.84 - night * 0.42, 0.88 - night * 0.4, 0.97 - night * 0.28);
    this.list = this.list.filter(p => (p.t += dt) < p.life);
    let i = this.held;
    for (const p of this.list) {
      const k = p.t / p.life, drag = Math.exp(-2.2 * dt);
      p.vx *= drag; p.vy *= drag; p.vz *= drag;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      this.write(i++, p.x, p.y, p.z, p.size + p.grow * (1 - (1 - k) * (1 - k)), p.a * Math.min(1, k * 7) * (1 - k) * (1 - k * 0.4), p.seed, TINTS[p.tint]!);
    }
    const n = Math.min(MIST, i);
    this.geo.instanceCount = n; this.mesh.visible = n > 0;
    if (n) for (const key of ['aAt', 'aTone', 'aSeed']) (this.geo.getAttribute(key) as THREE.InstancedBufferAttribute).needsUpdate = true;
  }
  clear(): void { this.list = []; }
  dispose(): void { this.mesh.parent?.remove(this.mesh); this.geo.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}

// ───────────────────────── the lamp ─────────────────────────

/** The lamp of the Faro: grey glass that fills with one band of light for each colour that is home. */
export class Lamp {
  readonly group = new THREE.Group();
  private u: Record<string, { value: unknown }>;
  private lit: number[]; private want: number[];
  private halo = new Halo('#FFFFFF');
  private flashV = 0; private dimV = 0; private dimTo = 0;
  private k = 0;
  private winks = new THREE.Vector2(-1, 0); private winkT = 9;
  on = false;

  constructor(private colors: ColorLike[], light: ColorLike[]) {
    const n = colors.length;
    this.lit = colors.map(() => 0); this.want = colors.map(() => 0);
    this.u = { uCol: { value: colors.map(rgb) }, uLight: { value: light.map(rgb) }, uLit: { value: this.lit }, uFlash: { value: 0 }, uNight: FX.uGlow, uTime: FX.uTime, uDim: { value: 0 }, uWink: { value: this.winks } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: /* glsl */ `varying vec3 vP; varying vec3 vN; varying vec3 vV; void main() { vP = position; vec4 mv = modelViewMatrix * vec4( position, 1.0 ); vN = normalize( normalMatrix * normal ); vV = normalize( -mv.xyz ); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */ `
        varying vec3 vP; varying vec3 vN; varying vec3 vV; uniform vec3 uCol[ ${n} ]; uniform vec3 uLight[ ${n} ]; uniform float uLit[ ${n} ]; uniform float uFlash, uNight, uTime, uDim; uniform vec2 uWink;
        void main() {
          float v = ( 0.9 - vP.y ) / 0.88 * ${n}.0, f = fract( v ); int b = int( floor( v ) );
          float nv = clamp( dot( vN, vV ), 0.0, 1.0 ), a = atan( vP.x, vP.z );
          // glass with nobody home: cool, a little milky, with the sky in it
          vec3 glass = mix( vec3( 0.66, 0.7, 0.8 ), vec3( 0.86, 0.89, 0.95 ), smoothstep( 0.1, 0.95, nv ) * 0.7 + 0.3 * vP.y ) * mix( 1.0, 0.46, uNight );
          glass += 0.12 * smoothstep( 0.05, 0.0, abs( sin( a * 1.5 + vP.y * 0.9 ) ) - 0.02 ) * ( 1.0 - 0.6 * uNight );
          vec3 c = glass;
          for ( int i = 0; i < ${n}; i ++ ) if ( i == b ) {
            float lit = uLit[ i ], beat = 0.5 + 0.5 * sin( uTime * 1.7 + float( i ) * 0.9 );
            vec3 on = mix( uCol[ i ], uLight[ i ], ( 0.32 + 0.28 * beat ) * smoothstep( 0.0, 0.5, 0.5 - abs( f - 0.5 ) ) + 0.3 * pow( nv, 3.0 ) );
            on += 0.16 * smoothstep( 0.86, 1.0, sin( a * 3.0 - uTime * 1.4 + float( i ) * 0.5 ) );
            c = mix( glass, on * mix( 1.0, 0.5, uDim ), lit );
            c += vec3( 1.0 ) * lit * ( 1.0 - lit ) * 2.0;
            if ( abs( float( i ) - uWink.x ) < 0.5 ) c += 0.4 * uWink.y * lit;
          }
          // a fine lead line between the bands
          c = mix( c, c * 0.82, smoothstep( 0.07, 0.03, min( f, 1.0 - f ) ) * 0.8 );
          c = mix( c, vec3( 1.0 ), clamp( uFlash, 0.0, 1.0 ) );
          gl_FragColor = vec4( c, 1.0 );
        }`,
    });
    // (the glass of the lantern room, a hair wider than the yellow one it covers: src/engine/models/buildings.ts)
    const g = new THREE.CylinderGeometry(0.832, 0.832, 1, 28, 1, true); g.translate(0, 0.5, 0);
    this.halo.over(1.8);
    const tube = new THREE.Mesh(g, mat); tube.scale.y = 1.06; tube.position.y = -0.53;
    this.group.add(tube, this.halo.mesh);
    this.group.visible = false;
  }

  /** Which are home. `now` = without the glow of an arrival. */
  set(lamp: readonly boolean[], now = false): void { lamp.forEach((b, i) => { this.want[i] = b ? 1 : 0; if (now) this.lit[i] = this.want[i]!; }); }
  light(i: number): void { this.want[i] = 1; this.flash(0.9); }
  flash(k = 1): void { this.flashV = Math.max(this.flashV, k); }
  /** One of them says something from inside. */
  wink(i: number): void { this.winks.x = i; this.winkT = 0; }
  /** The light holds its breath. */
  dim(k: number): void { this.dimTo = k; }

  update(dt: number): void {
    this.k = damp(this.k, this.on ? 1 : 0, 6, dt);
    this.group.visible = this.k > 0.01;
    this.winkT += dt; this.winks.y = this.winkT < 2.6 ? Math.abs(Math.sin(this.winkT * 4.8)) * (1 - this.winkT / 2.6) : 0;
    this.flashV = damp(this.flashV, 0, 2.6, dt); this.dimV = damp(this.dimV, this.dimTo, 5, dt);
    let r = 0, g = 0, b = 0, n = 0;
    this.lit.forEach((v, i) => { const k = this.lit[i] = damp(v, this.want[i]!, 3.2, dt); const c = (this.u.uCol!.value as THREE.Vector3[])[i]!; r += c.x * k; g += c.y * k; b += c.z * k; n += k; });
    this.u.uFlash!.value = this.flashV; this.u.uDim!.value = this.dimV;
    const night = FX.uGlow.value;
    if (n > 0.05) { const m = 0.35 * clamp01((n - 3) / 4); this.halo.tint(new THREE.Color().setRGB(r / n + (1 - r / n) * m, g / n + (1 - g / n) * m, b / n + (1 - b / n) * m, THREE.SRGBColorSpace)); }
    const s = n / this.lit.length;
    this.halo.set(1.5 + 1.5 * s + this.flashV * 3.4, (0.18 + 0.6 * night) * (0.3 + 0.7 * s) * (n > 0.05 ? 1 : 0) * (1 - this.dimV * 0.8) + this.flashV * 0.9, 0.1);
  }
  dispose(): void { this.group.parent?.remove(this.group); this.halo.dispose(); const m = this.group.children[0] as THREE.Mesh | undefined; if (m) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }
}

// ───────────────────────── the beams ─────────────────────────

/** The colours as light: purer than as paint, because they are seen against the night. */
const RAYS = ['#FF3B52', '#FF8420', '#FFC81E', '#3FD65A', '#2AA6FF', '#5A62FF', '#B347FF'].map(rgb);

/**
 * The seven beams. Closed (no step between them) they lie on top of each other and their colours add up to white,
 * as light does. Opened one over the other, red the highest, they are a rainbow across the sky; opened all the
 * way round, a wheel that turns over the island. What is seen in them is the mist.
 */
export class Beams {
  readonly mesh: THREE.Mesh;
  /** Which way the middle one goes (0 = towards +z), how far apart they are round the tower and one over the other, and how high the middle one points. */
  turn = 0; around = 0; above = 0; pitch = 0;
  /** How strong; how much of it goes out the other side too; how far and how wide. */
  k = 0; twin = 0; length = 26; wide = 2.6;
  private winks = new THREE.Vector2(-1, 0); private winkT = 9;
  /** One of them says something: it beats for a while. */
  wink(i: number): void { this.winks.x = i; this.winkT = 0; }
  private u: Record<string, { value: unknown }>;

  constructor() {
    const n = RAYS.length, SEG = 14;
    const pos: number[] = [], idx: number[] = [];
    for (let i = 0; i < n * 2; i++) for (let s = 0; s <= SEG; s++) for (const side of [-1, 1]) pos.push(side, s / SEG, i);
    for (let i = 0; i < n * 2; i++) for (let s = 0; s < SEG; s++) { const a = (i * (SEG + 1) + s) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    // the seven together are white
    const sum = RAYS.reduce((a, v) => a.add(v), new THREE.Vector3());
    this.u = {
      uCol: { value: RAYS }, uSum: { value: new THREE.Vector3(1 / sum.x, 1 / sum.y, 1 / sum.z) }, uAround: { value: 0 }, uAbove: { value: 0 }, uPitch: { value: 0 }, uTurn: { value: 0 }, uK: { value: 0 }, uTwin: { value: 0 },
      uLen: { value: 1 }, uWide: { value: 1 }, uOpen: { value: 0 }, uTime: FX.uTime, uWink: { value: this.winks },
    };
    this.mesh = new THREE.Mesh(g, overlay({
      uniforms: this.u, side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        uniform vec3 uCol[ ${n} ]; uniform vec3 uSum; uniform vec2 uWink; uniform float uAround, uAbove, uPitch, uTurn, uLen, uWide, uTwin, uOpen; varying vec2 vP; varying vec3 vCol; varying float vI; varying float vK;
        void main() {
          float back = step( ${n}.0 - 0.5, position.z ), i = position.z - back * ${n}.0, t = position.y, from = ${((n - 1) / 2).toFixed(1)};
          float a = uTurn + ( i - from ) * uAround + back * 3.14159265, e = uPitch + ( from - i ) * uAbove;
          vec3 dir = vec3( sin( a ) * cos( e ), sin( e ), cos( a ) * cos( e ) );
          vec3 at = ( modelMatrix * vec4( dir * ( 0.55 + t * uLen ), 1.0 ) ).xyz;
          vec3 across = normalize( cross( dir, cameraPosition - at ) + vec3( 1e-5 ) );
          at += across * position.x * mix( 0.3, uWide, t );
          vP = vec2( position.x, t ); vI = i; vK = mix( 1.0, uTwin, back );
          vec3 c = uCol[ int( i + 0.5 ) ];
          vCol = mix( c * uSum * 1.5, c, uOpen ) * ( 1.0 + 0.9 * uWink.y * step( abs( i - uWink.x ), 0.5 ) );
          gl_Position = projectionMatrix * viewMatrix * vec4( at, 1.0 );
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vP; varying vec3 vCol; varying float vI; varying float vK; uniform float uK, uTime, uLen, uOpen;
        ${NOISE}
        void main() {
          float across = 1.0 - vP.x * vP.x, far = 1.0 - vP.y;
          // the droplets drifting through it
          float n = n2( vec2( vP.x * 1.4 + vI * 7.0 * uOpen, vP.y * uLen * 0.3 - uTime * 0.5 ) ) * 0.6 + n2( vec2( vP.x * 3.4 - vI * 3.0 * uOpen, vP.y * uLen * 0.8 - uTime * 0.8 ) ) * 0.4;
          float a = across * across * ( 1.0 - pow( vP.y, 1.7 ) ) * ( 0.66 + 0.6 * n ) * mix( 1.0, 0.62, vP.y ) * uK * vK;
          if ( a < 0.003 ) discard;
          gl_FragColor = vec4( vCol * a, a * 0.62 * uOpen );
        }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.visible = false;
  }
  update(dt = 0): void {
    const u = this.u;
    this.winkT += dt; this.winks.y = this.winkT < 3 ? Math.abs(Math.sin(this.winkT * 4.2)) * (1 - this.winkT / 3) : 0;
    u.uAround!.value = this.around; u.uAbove!.value = this.above; u.uPitch!.value = this.pitch; u.uTurn!.value = this.turn; u.uK!.value = this.k; u.uTwin!.value = this.twin; u.uLen!.value = this.length; u.uWide!.value = this.wide;
    u.uOpen!.value = clamp01(Math.max(Math.abs(this.above) / 0.12, Math.abs(this.around) / 0.4));
    this.mesh.visible = this.k > 0.004;
  }
  dispose(): void { this.mesh.parent?.remove(this.mesh); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}

/**
 * The seven lights going over the ground at night, under the beams of the lamp: what is left on the island when the
 * story is over (the camera of a walk looks down and never sees the sky). Seven sheets laid on the terrain, whose
 * heights are read once.
 */
export class Sweep {
  readonly mesh: THREE.Mesh;
  k = 0; turn = 0;
  private pos: THREE.BufferAttribute;
  private high: Float32Array;
  private u = { uK: { value: 0 }, uCol: { value: RAYS } };
  private static A = 96; private static R = 15; private static FROM = 3.7; private static STEP = 2;

  constructor(private x: number, private z: number, height: (x: number, z: number) => number) {
    const { A, R, FROM, STEP } = Sweep;
    this.high = new Float32Array(A * R);
    for (let a = 0; a < A; a++) for (let r = 0; r < R; r++) { const q = (a / A) * TAU, d = FROM + r * STEP; this.high[a * R + r] = Math.max(height(x + Math.sin(q) * d, z + Math.cos(q) * d), 0.05) + 0.07; }
    const n = RAYS.length, COLS = 5, at: number[] = [], idx: number[] = [];
    for (let i = 0; i < n; i++) for (let r = 0; r < R; r++) for (let c = 0; c < COLS; c++) at.push((c / (COLS - 1)) * 2 - 1, r / (R - 1), i);
    for (let i = 0; i < n; i++) for (let r = 0; r < R - 1; r++) for (let c = 0; c < COLS - 1; c++) { const q = (i * R + r) * COLS + c; idx.push(q, q + 1, q + COLS, q + 1, q + COLS + 1, q + COLS); }
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(at.length), 3); this.pos.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos); g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, overlay({
      uniforms: this.u, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      vertexShader: /* glsl */ `attribute vec3 aAt; uniform vec3 uCol[ ${n} ]; varying vec2 vP; varying vec3 vCol; void main() { vP = aAt.xy; vCol = uCol[ int( aAt.z + 0.5 ) ]; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); }`,
      fragmentShader: /* glsl */ `
        uniform float uK; varying vec2 vP; varying vec3 vCol;
        void main() {
          float across = 1.0 - vP.x * vP.x, a = smoothstep( 0.0, 0.85, across ) * across * smoothstep( 0.0, 0.16, vP.y ) * ( 1.0 - smoothstep( 0.55, 1.0, vP.y ) ) * uK;
          if ( a < 0.004 ) discard;
          gl_FragColor = vec4( vCol * a, a * 0.12 );
        }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.mesh.visible = false;
  }
  update(): void {
    this.u.uK.value = this.k; this.mesh.visible = this.k > 0.01;
    if (!this.mesh.visible) return;
    const { A, R, FROM, STEP } = Sweep, at = this.mesh.geometry.getAttribute('aAt'), n = RAYS.length, p = this.pos.array as Float32Array;
    for (let v = 0; v < at.count; v++) {
      const c = at.getX(v), d = FROM + at.getY(v) * (R - 1) * STEP, wide = 0.42 + d * 0.07;
      const q = this.turn + (at.getZ(v) - (n - 1) / 2) * (TAU / n) + (c * wide) / d;
      const f = ((((q / TAU) % 1) + 1) % 1) * A, i = Math.floor(f), w = f - i, r = Math.round((d - FROM) / STEP);
      p[v * 3] = this.x + Math.sin(q) * d; p[v * 3 + 1] = this.high[(i % A) * R + r]! * (1 - w) + this.high[((i + 1) % A) * R + r]! * w; p[v * 3 + 2] = this.z + Math.cos(q) * d;
    }
    this.pos.needsUpdate = true;
  }
  dispose(): void { this.mesh.parent?.remove(this.mesh); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}

/** A ring of light that runs over the ground of a whole island, up its hills and down to the water. */
export class Wave {
  readonly mesh: THREE.Mesh;
  /** How far it has come. */
  r = 0;
  private from = 1.5; private span = 1; private t = -1;
  private pos: THREE.BufferAttribute; private high: Float32Array;
  private u = { uK: { value: 0 }, uTime: FX.uTime };
  private static A = 112; private static STEP = 1.5; private static ROWS = [-7, -3.4, -1.4, -0.4, 0.15, 0.7, 1.6];
  private R: number;

  constructor(private x: number, private z: number, private far: number, height: (x: number, z: number) => number) {
    const { A, STEP, ROWS } = Wave, R = (this.R = Math.ceil((far + 3) / STEP) + 1), n = ROWS.length;
    this.high = new Float32Array(A * R);
    for (let a = 0; a < A; a++) for (let r = 0; r < R; r++) { const q = (a / A) * TAU, d = r * STEP; this.high[a * R + r] = Math.max(height(x + Math.sin(q) * d, z + Math.cos(q) * d), 0.05) + 0.09; }
    const at: number[] = [], idx: number[] = [];
    for (let a = 0; a <= A; a++) for (let c = 0; c < n; c++) at.push(a / A, ROWS[c]!);
    for (let a = 0; a < A; a++) for (let c = 0; c < n - 1; c++) { const q = a * n + c; idx.push(q, q + n, q + 1, q + 1, q + n, q + n + 1); }
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array((A + 1) * n * 3), 3); this.pos.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos); g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 2)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, overlay({
      uniforms: this.u, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      vertexShader: /* glsl */ `attribute vec2 aAt; varying vec2 vAt; void main() { vAt = aAt; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); }`,
      fragmentShader: /* glsl */ `
        uniform float uK, uTime; varying vec2 vAt;
        ${NOISE}
        void main() {
          // a bright edge that goes first, and the light it leaves behind it
          float edge = exp( -vAt.y * vAt.y * 5.0 ), behind = vAt.y < 0.0 ? pow( 1.0 + vAt.y / 7.0, 2.0 ) : 0.0;
          float foam = 0.7 + 0.5 * n2( vec2( vAt.x * 90.0, vAt.y * 1.6 - uTime * 2.0 ) );
          vec3 c = vec3( 0.9, 0.86, 1.0 ) * edge * 0.8 + vec3( 0.5, 0.34, 1.0 ) * ( behind * 0.55 * foam + 0.55 * exp( -vAt.y * vAt.y * 1.2 ) );
          gl_FragColor = vec4( c, 0.3 * edge ) * uK * smoothstep( 1.6, 0.9, vAt.y );
        }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.mesh.visible = false;
  }
  /** Off it goes, all the way in so many seconds. */
  run(seconds: number): void { this.t = 0; this.span = seconds; this.r = this.from; }
  stop(): void { this.t = -1; this.r = 0; this.mesh.visible = false; }
  update(dt: number): void {
    if (this.t < 0) return;
    this.t = Math.min(this.span, this.t + dt);
    const k = this.t / this.span, r = (this.r = this.from + (this.far - this.from) * k * (0.45 + 0.55 * k));
    this.u.uK.value = Math.min(1, k * 14) * (1 - clamp01((k - 0.82) / 0.18)); this.mesh.visible = k < 1;
    if (!this.mesh.visible) return;
    const { A, STEP, ROWS } = Wave, R = this.R, p = this.pos.array as Float32Array; let v = 0;
    for (let a = 0; a <= A; a++) for (const c of ROWS) {
      const d = Math.max(0.05, r + c), f = Math.min(R - 1.001, d / STEP), i = Math.floor(f), w = f - i, o = (a % A) * R, q = (a / A) * TAU;
      p[v++] = this.x + Math.sin(q) * d; p[v++] = this.high[o + i]! * (1 - w) + this.high[o + i + 1]! * w; p[v++] = this.z + Math.cos(q) * d;
    }
    this.pos.needsUpdate = true;
  }
  dispose(): void { this.mesh.parent?.remove(this.mesh); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}

// ───────────────────────── asleep ─────────────────────────

/** The z's of somebody fast asleep, rising and swaying. */
export class Snore {
  readonly mesh: THREE.InstancedMesh;
  private list: { x: number; y: number; z: number; t: number; side: number }[] = [];
  private side = 1;

  constructor() {
    const s = new THREE.Shape();
    s.moveTo(-0.5, 0.5); s.lineTo(0.5, 0.5); s.lineTo(0.5, 0.3); s.lineTo(-0.14, -0.28); s.lineTo(0.5, -0.28); s.lineTo(0.5, -0.5); s.lineTo(-0.5, -0.5); s.lineTo(-0.5, -0.3); s.lineTo(0.14, 0.28); s.lineTo(-0.5, 0.28);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.06, bevelSegments: 2, curveSegments: 1 });
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#8E7FD6', transparent: true, opacity: 0.95 }), 8);
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = 7;
  }
  add(x: number, y: number, z: number): void { this.side = -this.side; if (this.list.length > 7) this.list.shift(); this.list.push({ x, y, z, t: 0, side: this.side }); }
  update(dt: number, cam: THREE.Vector3): void {
    this.list = this.list.filter(q => (q.t += dt) < 1.9);
    this.list.forEach((q, i) => {
      const k = q.t / 1.9, s = (0.09 + 0.12 * k) * Math.min(1, k * 7) * Math.min(1, (1 - k) * 4);
      _o.position.set(q.x + k * 0.3 + Math.sin(k * 5) * 0.06 * q.side, q.y + k * 0.75, q.z);
      _o.lookAt(cam); _o.rotateZ(0.22 * q.side * Math.sin(k * 4 + 1)); _o.scale.setScalar(Math.max(0.0001, s)); _o.updateMatrix();
      this.mesh.setMatrixAt(i, _o.matrix);
    });
    this.mesh.count = this.list.length; this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear(): void { this.list = []; }
}
const _o = new THREE.Object3D();
