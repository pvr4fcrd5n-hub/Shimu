/**
 * Fireworks: rockets that go up and open in a drawing (src/data/fireShapes.ts), a figure, or one of the old ones
 * (a peony, a ring, a golden willow…). A light is born with a push and the graphics chip does the rest: where it is,
 * the tail it leaves, how it twinkles and goes out. So a rocket costs something only when it opens, and hundreds of
 * lights are one single call.
 *
 * Colours are the ones of the picture (no light, no fog): they stand on a dark sky, and keep their own hue on it.
 */
import * as THREE from 'three';
import { fireDigits, firePoints, type FirePoint } from '../../data/fireShapes';
import type { FireShape } from '../../data/schema';
import { TAU, clamp01 } from '../kit/math';

/** The ones that are no drawing. */
export type Burst = 'peony' | 'double' | 'ring' | 'willow' | 'crackle' | 'palm' | 'bouquet';
export const BURSTS: Burst[] = ['peony', 'double', 'ring', 'willow', 'crackle', 'palm', 'bouquet'];
export type FireSound = 'launch' | 'burst' | 'crackle' | 'willow';

export interface Rocket {
  /** Where it opens, and where it comes from (default: the ground right under that, a little to a side). */
  to: THREE.Vector3; from?: THREE.Vector3;
  /** Half of the drawing's height, in metres. */
  size: number;
  what: FireShape | Burst | { digit: number };
  /** Seconds on its way up (0 = it opens now) and how long the drawing stays (default 1.9). */
  up?: number; hold?: number;
  colors?: readonly string[];
  /** No whistle on the way up (many at once). */
  hush?: boolean;
  opened?: () => void;
}

const PALETTES: readonly (readonly [string, string])[] = [
  ['#FF7DB8', '#FFD35C'], ['#74CBFF', '#FFF0A0'], ['#B99BFF', '#7DF5B4'], ['#FF8A6B', '#FFE9C9'], ['#5FEBE0', '#FF9CCB'], ['#FFD35C', '#FF7DB8'], ['#7DF5B4', '#FFF0A0'],
];
const GOLD = '#FFD35C', CREAM = '#FFF3D0';

/** Numbers of one light: from (3), born; push (3), life; colour (3), seed; second colour (3), size; drag, weight, tail (s), twinkle (−1 = a soft glow). */
const N = 20;
const SECTIONS = 4;

const VERT = /* glsl */ `
uniform float uNow; uniform float uPx;
attribute vec4 aFrom; attribute vec4 aPush; attribute vec4 aCol; attribute vec4 aCol2; attribute vec4 aDyn;
varying vec2 vP; varying float vL; varying vec3 vCol; varying float vA; varying float vSoft;
vec3 at( float t ) {
  float e = ( 1.0 - exp( - aDyn.x * t ) ) / aDyn.x;
  vec3 p = aFrom.xyz + aPush.xyz * e;
  p.y -= aDyn.y * ( t - e ) / aDyn.x;
  return ( viewMatrix * vec4( p, 1.0 ) ).xyz;
}
void main() {
  float t = uNow - aFrom.w, q = t / aPush.w;
  vP = vec2( 0.0 ); vL = 0.0; vCol = vec3( 0.0 ); vA = 0.0; vSoft = step( aDyn.w, -0.5 );
  if ( t < 0.0 || q >= 1.0 ) { gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); return; }
  float seed = aCol.w, tail = min( aDyn.z, t );
  // (what weighs nothing is a rocket on its way: it shines until it opens)
  float out1 = 1.0 - smoothstep( aDyn.y > 0.001 ? 0.6 : 0.94, 1.0, q ), blink = 0.5 + 0.5 * sin( uNow * ( 17.0 + seed * 15.0 ) + seed * 40.0 );
  float tw = max( 0.0, aDyn.w ) * smoothstep( 0.35, 0.7, q );
  vA = smoothstep( 0.0, 0.03, t ) * out1 * mix( 1.0, blink * blink * 1.5, tw );
  if ( vSoft > 0.5 ) vA = ( 1.0 - q ) * ( 1.0 - q ) * smoothstep( 0.0, 0.05, t );
  // white the instant it is born, then its own colour, and towards the end its second one
  vCol = mix( mix( aCol.rgb, aCol2.rgb, smoothstep( 0.22, 0.6, q ) ), vec3( 1.0 ), 0.75 * exp( - t * 11.0 ) * ( 1.0 - vSoft ) );
  float s = position.x, d = 0.12;
  vec3 c = at( t - tail * ( 1.0 - s ) ), a = at( max( 0.0, t - tail * ( 1.0 - s + d ) ) ), b = at( max( 0.0, t - tail * ( 1.0 - s - d ) ) );
  vec3 tip = at( t ), last = at( t - tail );
  float r = max( aCol2.w * ( vSoft > 0.5 ? 0.5 + 0.5 * sqrt( q ) : 0.62 + 0.38 * out1 ), - c.z * uPx * 3.4 );
  // a long tail bends with its way; a light that is almost still is a dot, whatever turns it takes
  float whole = distance( tip.xy, last.xy ) / r, end = s < 0.01 ? -1.0 : s > 0.99 ? 1.0 : 0.0;
  vec2 all = tip.xy - last.xy, way = mix( all, ( b.xy - a.xy ) * 4.0, smoothstep( 1.2, 3.0, whole ) );
  float len = length( way );
  way = len > 0.02 * r ? way / len : vec2( 0.0, 1.0 );
  if ( whole < 0.4 ) c = mix( last, tip, s );
  c.xy += way * end * r + vec2( - way.y, way.x ) * position.y * r;
  vP = vec2( s * whole + end, position.y ); vL = whole;
  gl_Position = projectionMatrix * vec4( c, 1.0 );
}`;

const FRAG = /* glsl */ `
varying vec2 vP; varying float vL; varying vec3 vCol; varying float vA; varying float vSoft;
void main() {
  float x = vP.x < 0.0 ? vP.x : max( 0.0, vP.x - vL ), d = length( vec2( x, vP.y ) );
  if ( d >= 1.0 || vA <= 0.003 ) discard;
  float fall = 1.0 - d, core = smoothstep( 0.42, 0.24, d ), glow = fall * fall * 0.72;
  if ( vSoft > 0.5 ) { float g = fall * fall * vA; gl_FragColor = vec4( vCol * g, g * 0.35 ); return; }
  float along = clamp( vP.x / max( vL, 0.001 ), 0.0, 1.0 ), trail = mix( 1.0, along * along, clamp( vL * 0.6, 0.0, 1.0 ) );
  float a = min( 1.0, core + glow ) * min( 1.0, vA ) * trail;
  vec3 c = mix( vCol * 1.06, vec3( 1.0, 0.99, 0.95 ), smoothstep( 0.26, 0.0, d ) * 0.6 * along );
  gl_FragColor = vec4( c * a, a * 0.82 );
}`;

const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;
const rgbs = new Map<string, readonly [number, number, number]>();
/** The numbers of a colour as the screen shows it. */
function rgb(h: string): readonly [number, number, number] {
  let c = rgbs.get(h);
  if (!c) { c = [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; rgbs.set(h, c); }
  return c;
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();

export class Fireworks {
  readonly mesh: THREE.Mesh;
  onSound: (what: FireSound, at: number, hard: number) => void = () => undefined;
  /** One has opened: its colour, and how much light it throws (0 … 1). */
  onOpen: (color: string, k: number) => void = () => undefined;
  /** 1 = all the lights of a drawing; less on a slow device. */
  density = 1;
  private now = 0;
  private data: THREE.InstancedInterleavedBuffer;
  private head = 0; private high = 0; private lastDies = 0;
  private uniforms = { uNow: { value: 0 }, uPx: { value: 0.001 } };
  private due: { at: number; fn: () => void }[] = [];
  private up = 0;
  /** The camera's right and up: a drawing opens facing whoever looks. */
  private right = new THREE.Vector3(1, 0, 0); private over = new THREE.Vector3(0, 1, 0);
  private cam: THREE.Camera | null = null;
  // the light being written
  private s = { x: 0, y: 0, z: 0, born: 0, vx: 0, vy: 0, vz: 0, life: 1, c: GOLD, c2: GOLD, size: 0.3, drag: 3, weight: 1, tail: 0, twinkle: 0 };

  constructor(private readonly cap = 3200) {
    const g = new THREE.InstancedBufferGeometry(), pos: number[] = [], ix: number[] = [];
    for (let j = 0; j <= SECTIONS; j++) pos.push(j / SECTIONS, -1, 0, j / SECTIONS, 1, 0);
    for (let j = 0; j < SECTIONS; j++) { const a = j * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix);
    this.data = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * N), N, 1);
    this.data.setUsage(THREE.DynamicDrawUsage);
    ['aFrom', 'aPush', 'aCol', 'aCol2', 'aDyn'].forEach((name, i) => g.setAttribute(name, new THREE.InterleavedBufferAttribute(this.data, 4, i * 4)));
    g.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide, fog: false });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.visible = false;
  }

  /** How many are on their way up. */
  get flying(): number { return this.up; }
  /** Nothing in the sky, nothing to come. */
  get dark(): boolean { return this.now > this.lastDies && !this.due.length; }

  clear(): void { this.due.length = 0; this.up = 0; this.head = this.high = 0; this.now = this.lastDies = 0; (this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = 0; this.mesh.visible = false; }

  update(dt: number): void {
    this.now += dt;
    for (let i = 0; i < this.due.length; i++) if (this.due[i]!.at <= this.now) { const [d] = this.due.splice(i--, 1); d!.fn(); }
    this.uniforms.uNow.value = this.now;
    if (this.high && this.dark) { this.head = this.high = 0; this.now = this.lastDies = 0; }
    (this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = this.high;
    this.mesh.visible = this.high > 0;
  }

  /** From where it is looked at (every frame). `px` = height of the picture in its own pixels. */
  look(cam: THREE.PerspectiveCamera, px: number): void {
    this.cam = cam;
    this.right.setFromMatrixColumn(cam.matrixWorld, 0); this.over.setFromMatrixColumn(cam.matrixWorld, 1);
    this.uniforms.uPx.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / Math.max(1, px);
  }

  // ───────────────────────────── one light ─────────────────────────────

  private put(): void {
    const s = this.s, o = this.head * N, d = this.data.array as Float32Array, a = rgb(s.c), b = rgb(s.c2);
    d[o] = s.x; d[o + 1] = s.y; d[o + 2] = s.z; d[o + 3] = s.born;
    d[o + 4] = s.vx; d[o + 5] = s.vy; d[o + 6] = s.vz; d[o + 7] = s.life;
    d[o + 8] = a[0]; d[o + 9] = a[1]; d[o + 10] = a[2]; d[o + 11] = Math.random();
    d[o + 12] = b[0]; d[o + 13] = b[1]; d[o + 14] = b[2]; d[o + 15] = s.size;
    d[o + 16] = s.drag; d[o + 17] = s.weight; d[o + 18] = s.tail; d[o + 19] = s.twinkle;
    this.data.addUpdateRange(o, N); this.data.needsUpdate = true;
    this.lastDies = Math.max(this.lastDies, s.born + s.life);
    this.head = (this.head + 1) % this.cap; this.high = Math.min(this.cap, Math.max(this.high, this.head || this.cap));
  }
  private light(p: THREE.Vector3, v: THREE.Vector3, o: Partial<Fireworks['s']>): void {
    Object.assign(this.s, { x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, born: this.now, tail: 0, twinkle: 0, weight: 1, c2: o.c ?? this.s.c }, o);
    this.put();
  }
  /** A soft glow that fills the air for an instant. */
  private flash(p: THREE.Vector3, size: number, c: string, life = 0.34): void { this.light(p, _d.set(0, 0, 0), { c, size, life, drag: 1, weight: 0, twinkle: -1 }); }

  /** A little light left hanging where a finger goes by. */
  dust(p: THREE.Vector3, c: string, size: number): void {
    for (let i = 0; i < 2; i++) this.light(p, _d.set(rand(-1, 1), rand(-0.6, 1), rand(-0.4, 0.4)), { c: i ? '#FFF3D0' : c, c2: c, size: size * (i ? 0.45 : 1), life: rand(0.9, 1.7), drag: 2.2, weight: 0.9, twinkle: 0.8 });
  }

  // ───────────────────────────── a rocket ─────────────────────────────

  launch(r: Rocket): void {
    const up = r.up ?? 0.62;
    if (up <= 0) { this.open(r); return; }
    const from = r.from ?? _a.set(r.to.x + rand(-0.9, 0.9), 0.4, r.to.z + rand(-0.5, 0.5)), k = 2.4, reach = (1 - Math.exp(-k * up)) / k;
    const v = _b.copy(r.to).sub(from).divideScalar(reach), thick = Math.max(0.1, r.size * 0.055);
    this.light(from, v, { c: CREAM, c2: GOLD, size: thick * 1.5, life: up * 1.02, drag: k, weight: 0, tail: 0.16 });
    // the sparks it leaves behind are written now, each to be born when the rocket goes by
    const n = Math.round(24 * this.density), x = from.x, y = from.y, z = from.z, vx = v.x, vy = v.y, vz = v.z;
    for (let i = 0; i < n; i++) {
      const t = (up * (i + Math.random())) / n, e = (1 - Math.exp(-k * t)) / k;
      this.light(_a.set(x + vx * e, y + vy * e, z + vz * e), _d.set(rand(-0.5, 0.5), rand(-1.4, 0), rand(-0.5, 0.5)), { c: GOLD, c2: '#FF8A6B', size: thick * rand(0.5, 0.95), life: rand(0.25, 0.6), born: this.now + t, drag: 1.4, weight: 1.6, twinkle: 0.7 });
    }
    if (!r.hush) this.onSound('launch', this.pan(r.to), clamp01(r.size / 6));
    this.up++;
    const spec = { ...r, to: r.to.clone() };
    this.due.push({ at: this.now + up, fn: () => { this.up--; this.open(spec); } });
  }

  private pan(p: THREE.Vector3): number { return this.cam ? Math.max(-1, Math.min(1, _d.copy(p).project(this.cam).x)) : 0; }

  private open(r: Rocket): void {
    const p = r.to, R = r.size, hard = clamp01(R / 6), at = this.pan(p), c = r.colors ?? pick(PALETTES), what = r.what;
    let light: string = c[0]!;
    if (typeof what === 'object') { this.draw(fireDigits(what.digit, 0.1 / Math.max(0.6, this.density))[0]!, p, R, r.hold ?? 3, 0, 0.115); light = GOLD; }
    else if ((BURSTS as string[]).includes(what)) this.burst(what as Burst, p, R, c, r.hold ?? 0);
    else { const pts = firePoints(what as FireShape, 0.1 / Math.max(0.6, this.density)); light = pts[0]!.c; this.draw(pts, p, R, r.hold ?? 1.9, rand(-0.07, 0.07)); }
    this.flash(p, R * 1.7, light);
    this.onOpen(light, clamp01(0.35 + hard * 0.75));
    this.onSound('burst', at, hard);
    if (what === 'willow') this.onSound('willow', at, hard);
    if (what === 'crackle') this.due.push({ at: this.now + 0.75, fn: () => this.onSound('crackle', at, hard) });
    r.opened?.();
  }

  /** A drawing: every light flies to its place, waits there and goes out, not quite with the others. */
  private draw(pts: FirePoint[], p: THREE.Vector3, R: number, hold: number, turn: number, fat = 0.082): void {
    const k = 5.2, co = Math.cos(turn), si = Math.sin(turn), size = R * fat;
    for (const q of pts) {
      const x = (q.x * co - q.y * si) * R * k, y = (q.x * si + q.y * co) * R * k;
      _d.set(0, 0, 0).addScaledVector(this.right, x).addScaledVector(this.over, y);
      this.light(p, _d, { c: q.c, c2: q.c, size, life: hold * rand(0.92, 1.1), drag: k, weight: 1.1, tail: 0.09, twinkle: 0.55 });
    }
    this.spray(p, R * 1.15, Math.round(26 * this.density), [pts[0]!.c, CREAM], 0.8);
  }

  /** Small sparks in every direction. */
  private spray(p: THREE.Vector3, R: number, n: number, c: readonly string[], life: number): void {
    for (let i = 0; i < n; i++) {
      this.ball(i + Math.random() * 0.6, n, _d).multiplyScalar(R * 4 * rand(0.55, 1.05));
      this.light(p, _d, { c: c[i % c.length]!, c2: c[i % c.length]!, size: R * rand(0.03, 0.05), life: life * rand(0.6, 1.1), drag: 4, weight: 2.4, tail: 0.1, twinkle: 0.9 });
    }
  }
  /** Direction `i` of `n` spread evenly over a ball. */
  private ball(i: number, n: number, out: THREE.Vector3): THREE.Vector3 { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996; return out.set(Math.cos(a) * r, y, Math.sin(a) * r); }

  private burst(b: Burst, p: THREE.Vector3, R: number, c: readonly string[], hold: number): void {
    const D = this.density, many = (n: number): number => Math.max(8, Math.round(n * D)), c0 = c[0]!, c1 = c[1] ?? CREAM;
    const globe = (n: number, r: number, a: string, z: string, o: Partial<Fireworks['s']> = {}): void => {
      const k = o.drag ?? 3.1;
      for (let i = 0; i < n; i++) { this.ball(i, n, _d).multiplyScalar(r * k * rand(0.94, 1.04)); this.light(p, _d, { c: a, c2: z, size: R * 0.075, life: rand(1.5, 1.95) + hold, drag: k, weight: 2.6, tail: 0.24, twinkle: 0.35, ...o }); }
    };
    switch (b) {
      case 'peony': globe(many(116), R, c0, c1); break;
      case 'double': globe(many(100), R, c0, c0); globe(many(34), R * 0.48, c1, CREAM, { size: R * 0.085 }); break;
      case 'ring': {
        // a hoop seen from a slant, with a heart of sparks
        const n = many(46), tilt = rand(-0.9, 0.9), lean = rand(0.35, 0.8);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU, x = Math.cos(a), y = Math.sin(a) * lean;
          _d.set(0, 0, 0).addScaledVector(this.right, (x * Math.cos(tilt) - y * Math.sin(tilt)) * R * 3.4).addScaledVector(this.over, (x * Math.sin(tilt) + y * Math.cos(tilt)) * R * 3.4);
          this.light(p, _d, { c: c0, c2: c1, size: R * 0.085, life: rand(1.35, 1.6) + hold, drag: 3.4, weight: 2, tail: 0.1, twinkle: 0.4 });
        }
        globe(many(40), R * 0.42, c1, CREAM); break;
      }
      // long golden branches that bend and rain down
      case 'willow': { const n = many(78); for (let i = 0; i < n; i++) { this.ball(i, n, _d); _d.y = _d.y * 0.8 + 0.25; _d.multiplyScalar(R * 2.1 * rand(0.72, 1.04)); this.light(p, _d, { c: '#FFE08A', c2: '#FFB43D', size: R * 0.056, life: rand(2.5, 3.3) + hold, drag: 1.75, weight: 4.6, tail: 0.62, twinkle: 0.5 }); } break; }
      case 'crackle': globe(many(110), R, c0, CREAM, { twinkle: 1, life: 2.1 + hold, size: R * 0.07 }); break;
      case 'palm': {
        const n = Math.max(7, many(12));
        for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rand(-0.12, 0.12); _d.set(0, 0, 0).addScaledVector(this.right, Math.cos(a) * R * 2.7).addScaledVector(this.over, (Math.sin(a) * 0.85 + 0.35) * R * 2.7); this.light(p, _d, { c: GOLD, c2: c0, size: R * 0.13, life: rand(1.8, 2.1) + hold, drag: 2.6, weight: 4, tail: 0.5, twinkle: 0.2 }); }
        this.spray(p, R * 0.6, many(26), [c1, CREAM], 1); break;
      }
      case 'bouquet': {
        // it opens in seven, and each of them opens again
        globe(many(30), R * 0.45, CREAM, c0, { life: 0.7 });
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * TAU + 0.3, q = p.clone().addScaledVector(this.right, Math.cos(a) * R * 0.86).addScaledVector(this.over, Math.sin(a) * R * 0.86), col = PALETTES[i % PALETTES.length]![0];
          this.light(p, _d.copy(q).sub(p).multiplyScalar(4.4), { c: GOLD, c2: GOLD, size: R * 0.09, life: 0.42, drag: 4.4, weight: 0, tail: 0.14 });
          this.due.push({ at: this.now + 0.34 + i * 0.05, fn: () => { const n = many(26); for (let j = 0; j < n; j++) { this.ball(j, n, _d).multiplyScalar(R * 0.42 * 4); this.light(q, _d, { c: col, c2: CREAM, size: R * 0.062, life: rand(0.9, 1.3) + hold, drag: 4, weight: 2, tail: 0.09, twinkle: 0.6 }); } this.flash(q, R * 0.7, col, 0.26); if (i % 3 === 0) this.onSound('burst', this.pan(q), 0.25); } });
        }
        break;
      }
    }
    if (b !== 'willow' && b !== 'palm') this.spray(p, R * 0.7, many(16), [CREAM], 0.6);
  }
}
