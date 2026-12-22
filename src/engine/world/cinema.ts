/**
 * Cine Luciérnaga, the scene of 'cinema' mode: a little picture palace under the stars. Inside its frame
 * of bulbs the bare paper stage of the pop-up book plays the film; in front, seen from behind, the player
 * and the pet sit on their cushions with a bucket of popcorn.
 *
 * What moves for the camera's sake is the paper, not the camera: a shot slides and enlarges the stage
 * behind its frame, so the frame and the audience stay put, as in a real cinema, and the edges of the
 * scenery always stay behind the frame.
 *
 * Driven by `cue` (src/engine/api.ts CinemaCue); every cue is safe at any moment and in any order.
 */
import * as THREE from 'three';
import type { StoryPage } from '../../data/stories/types';
import type { CinemaCue, CinemaShow, CinemaSound } from '../api';
import { Critter } from '../critter/rig';
import { Geo, roundRect, type V3 } from '../kit/geo';
import { FX, flatMaterial, softMaterial } from '../kit/material';
import { TAU, clamp, clamp01, damp, easeInOut, hash01, lerp, smoothstep } from '../kit/math';
import { lighten, shade } from '../kit/palette';
import { TALL } from '../library/paperKit';
import { PopupBook } from '../library/popup';
import { VELVET, bucket, cushion, signBoard } from '../models/cinema';
import { wearParts } from './actor';
import type { Particles } from './fx';

/** Far from the island and from the other closed scenes. */
export const CINEMA_AT = { x: 140, y: 300, z: 0 };

/** Height of the stage's floor, where the paper ends and where the curtains hang; how much bigger than on a book the paper is. */
const GY = 1.2, FRONT = 0.8, CURTAIN_Z = 0.9, WALL_Z = 1.0, BASE = 1.1;
/** The wide opening is lower: there the camera stays this much further, so it shows the same heights as the upright one (and more to the sides). */
const LOW = 0.86;
/** The audience: how far in front, how low and how big. */
const SEAT_Z = 2.3, SEAT_Y = GY - 0.56, SEAT_S = 0.62;
/** Half width and height of the opening, for upright and lying screens. */
const OPEN = { tall: { w: 0.92, h: 1.58 }, wide: { w: 1.32, h: 1.36 } } as const;

const PALACE = softMaterial({ wrap: 0.5, rim: 0.5, selfGlow: 0.2 });
const DRAPE = softMaterial({ wrap: 0.35, rim: 0.7, selfGlow: 0.13, side: THREE.DoubleSide });
const CUSHION = softMaterial({ wrap: 0.6, rim: 0.8, selfGlow: 0.1 });

const VERT = /* glsl */ `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`;
const lin = (hex: string): string => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };

/** The night round the frame, with hills at its foot. It is also what hides the paper that does not fit in the frame. */
const nightMaterial = (): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  uniforms: { uTime: FX.uTime, uLit: { value: 1 } }, vertexShader: VERT,
  fragmentShader: /* glsl */ `
    uniform float uTime; uniform float uLit; varying vec2 vP;
    float hash( vec2 p ) { return fract( sin( dot( p, vec2( 12.98, 78.23 ) ) ) * 43758.54 ); }
    void main() {
      float y = vP.y;
      vec3 c = mix( ${lin('#6A4C9C')}, ${lin('#2C2E72')}, smoothstep( -0.5, 1.5, y ) );
      c = mix( c, ${lin('#191C4E')}, smoothstep( 1.2, 3.4, y ) );
      c += ${lin('#F2A0B8')} * 0.16 * exp( -abs( y + 0.35 ) * 2.4 );
      for ( int i = 0; i < 3; i++ ) {
        float k = 2.6 + float( i ) * 2.1;
        vec2 q = vP * k + vec2( float( i ) * 7.3, uTime * 0.004 ), id = floor( q ), f = fract( q ) - 0.5;
        float h = hash( id + float( i ) * 31.0 );
        vec2 d = abs( f - ( vec2( h, hash( id + 9.0 ) ) - 0.5 ) * 0.7 );
        float r = 0.05 + 0.05 * hash( id + 3.0 );
        float s = smoothstep( r, 0.0, d.x + d.y + 9.0 * d.x * d.y ) * step( 0.5, h );
        c += ${lin('#FFF1C4')} * s * ( 0.55 + 0.45 * sin( uTime * ( 0.8 + h * 2.2 ) + h * 50.0 ) );
      }
      float far = -0.12 + 0.1 * sin( vP.x * 1.9 + 0.6 ) + 0.05 * sin( vP.x * 4.3 );
      float near = -0.36 + 0.07 * sin( vP.x * 2.7 + 2.0 ) + 0.05 * abs( sin( vP.x * 6.0 ) );
      c = mix( c, ${lin('#3D4488')}, smoothstep( 0.012, -0.012, y - far ) );
      c = mix( c, ${lin('#264A62')}, smoothstep( 0.012, -0.012, y - near ) );
      gl_FragColor = vec4( c * mix( 0.42, 1.0, uLit ), 1.0 );
      #include <colorspace_fragment>
    }`,
});

/** A dark sheet with a round hole that closes and opens between two places. */
const irisMaterial = (): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  uniforms: { uR: { value: 3 } }, vertexShader: VERT, transparent: true, depthWrite: false,
  fragmentShader: /* glsl */ `
    uniform float uR; varying vec2 vP;
    void main() {
      float d = length( vP ), a = smoothstep( uR - 0.012, uR + 0.012, d );
      vec3 c = mix( ${lin('#FFD98A')}, ${lin('#241F4E')}, smoothstep( uR + 0.02, uR + 0.045, d ) );
      gl_FragColor = vec4( c, a );
      #include <colorspace_fragment>
    }`,
});

/** 3, 2, 1: light thrown on the closed curtains. */
function leaderMaterial(): THREE.ShaderMaterial {
  const c = document.createElement('canvas'); c.width = 768; c.height = 256;
  const x = c.getContext('2d');
  if (x) { x.fillStyle = '#fff'; x.font = "700 210px 'DynaPuff Variable', 'DynaPuff', ui-rounded, 'Trebuchet MS', sans-serif"; x.textAlign = 'center'; x.textBaseline = 'middle'; for (const n of [1, 2, 3]) x.fillText(String(n), (n - 1) * 256 + 128, 136); }
  const tex = new THREE.CanvasTexture(c);
  return new THREE.ShaderMaterial({
    uniforms: { uTex: { value: tex }, uN: { value: 3 }, uT: { value: 0 }, uA: { value: 0 } }, vertexShader: VERT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex; uniform float uN; uniform float uT; uniform float uA; varying vec2 vP;
      void main() {
        float d = length( vP ), a = fract( atan( vP.x, vP.y ) / 6.28318 + 1.0 );
        float disc = smoothstep( 0.5, 0.485, d );
        float ring = smoothstep( 0.012, 0.004, abs( d - 0.47 ) ) + smoothstep( 0.01, 0.003, abs( d - 0.38 ) );
        float swept = step( a, uT );
        vec2 uv = vP / 0.62 + 0.5;
        float n = all( greaterThan( uv, vec2( 0.0 ) ) ) && all( lessThan( uv, vec2( 1.0 ) ) ) ? texture2D( uTex, vec2( ( uv.x + uN - 1.0 ) / 3.0, uv.y ) ).a : 0.0;
        float l = disc * ( 0.2 + 0.16 * swept ) + ring * 0.5 + n * 0.95;
        gl_FragColor = vec4( ${lin('#FFEFC4')} * l * uA, 1.0 );
        #include <colorspace_fragment>
      }`,
  });
}

/** One half of the velvet curtain: a sheet of folds that gathers to its side. Its shape is worked out again while it moves. */
class Curtain {
  readonly mesh: THREE.Mesh;
  private P: THREE.BufferAttribute; private N: THREE.BufferAttribute;
  private static COLS = 73; private static ROWS = [0, 0.2, 0.42, 0.64, 0.84, 0.925, 0.93, 1];
  constructor(private side: -1 | 1, private w: number, private h: number) {
    const C = Curtain.COLS, R = Curtain.ROWS.length, n = C * R, g = new THREE.BufferGeometry(), col = new Float32Array(n * 3), fx = new Float32Array(n * 2), idx: number[] = [];
    const red = new THREE.Color(VELVET), dark = new THREE.Color(shade(VELVET, 0.42)), gold = new THREE.Color('#FFD25E'), gd = new THREE.Color('#C98A35'), c = new THREE.Color();
    for (let r = 0; r < R; r++) for (let i = 0; i < C; i++) {
      const f = 0.5 + 0.5 * Math.sin((i / (C - 1)) * TAU * 9);
      if (r >= R - 2) c.copy(gd).lerp(gold, f); else c.copy(dark).lerp(red, 0.15 + 0.85 * f).multiplyScalar(1 - Curtain.ROWS[r]! * 0.12);
      c.toArray(col, (r * C + i) * 3);
      if (r && i) { const a = r * C + i; if (side > 0) idx.push(a - C - 1, a - 1, a, a - C - 1, a, a - C); else idx.push(a - C - 1, a, a - 1, a - C - 1, a - C, a); } // (its face to the front, or the light would fall on the back of the left one)
    }
    this.P = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.N = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    g.setAttribute('position', this.P); g.setAttribute('normal', this.N); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aFx', new THREE.BufferAttribute(fx, 2)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, DRAPE); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
    this.pose(0, 0, 0);
  }
  /** `o` 0 closed … 1 open; `v` = how fast it is going (the foot of the cloth comes behind). */
  pose(o: number, v: number, t: number): void {
    const C = Curtain.COLS, R = Curtain.ROWS.length, { side: s, w, h } = this, out = w + 0.1;
    for (let r = 0; r < R; r++) {
      const q = Curtain.ROWS[r]!, oo = clamp01(o - v * q * q * 0.1), inner = lerp(-0.03, w - 0.075, oo) + Math.sin(t * 0.9 + q * 2) * 0.006 * q, amp = lerp(0.028, 0.052, oo) * (0.75 + 0.35 * q), wd = out - inner;
      for (let i = 0; i < C; i++) {
        const u = i / (C - 1), a = u * TAU * 9, k = r * C + i, slope = (amp * TAU * 9 * Math.cos(a)) / wd, l = Math.hypot(1, slope);
        this.P.setXYZ(k, s * (inner + u * wd), h * (1 - q), Math.sin(a) * amp + Math.sin(t * 0.7 + u * 7) * 0.008 * q);
        this.N.setXYZ(k, (-s * slope) / l, 0, 1 / l);
      }
    }
    this.P.needsUpdate = this.N.needsUpdate = true;
  }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.parent?.remove(this.mesh); }
}

interface Watcher { critter: Critter; key: string; x: number; busy: number; look: THREE.Vector3 }

const _v = new THREE.Vector3(), _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
const BITS = 7;

export class CinemaScene {
  readonly group = new THREE.Group();
  readonly popup: PopupBook;
  private palace = new THREE.Group();
  private hall = new THREE.Group();
  private night = nightMaterial(); private iris = irisMaterial(); private leader = leaderMaterial();
  private curtains: Curtain[] = [];
  private bulbs: THREE.InstancedMesh | null = null; private bulbN = 0;
  private flies: THREE.Points; private bits: THREE.InstancedMesh; private bitT: number[] = new Array<number>(BITS).fill(9); private bitTo = 0;
  private geos: THREE.BufferGeometry[] = [];
  private watchers: Watcher[] = [];
  private you: CinemaShow['you'] = null; private pet: CinemaShow['pet'] = null; private family: CinemaShow['family'];
  private wide = false; private time = 0;
  /** Curtains 0 closed … 1 open, and where they go; the lights of the house 1 … 0. */
  private open = 0; private openTo = 0; private speed = 0; private house = 1; private houseTo = 1;
  /** The film is over for good: it is put away once the curtains are shut. */
  private done = false;
  private pages: readonly StoryPage[] = []; private page = 0; private place = '';
  /** What is waiting for the iris to be shut. */
  private hidden: (() => void) | null = null; private irisR = 3; private irisTo = 3; private irisWait = 0;
  private lead = 0; private leadT = 0;
  /** The shot, as it is now and since when this page is on. */
  private shot = { x: 0, y: 0, zoom: 1 }; private shotT = 0;

  constructor(private particles: Particles, private sound: (what: CinemaSound) => void) {
    this.group.position.set(CINEMA_AT.x, CINEMA_AT.y, CINEMA_AT.z);
    this.group.visible = false;
    this.popup = new PopupBook(particles, true);
    this.popup.onSound = what => { if (what === 'pop') { this.sound('pop'); this.startle(); } else if (what === 'turn') this.sound('turn'); };
    this.group.add(this.palace, this.hall, this.popup.group);
    this.buildHall();
    const n = 16, fp = new Float32Array(n * 3), fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); this.geos.push(fg);
    this.flies = new THREE.Points(fg, new THREE.PointsMaterial({ color: '#FFF08A', size: 0.055, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.flies.frustumCulled = false;
    const kernel = new Geo();
    kernel.ball(0.024, { c: '#FFFBEA' }, 6); kernel.ball(0.018, { at: [0.018, 0.012, 0], c: '#F7DE9A' }, 5); kernel.ball(0.017, { at: [-0.014, 0.012, 0.01], c: '#FFFFFF' }, 5);
    const kg = kernel.build(); this.geos.push(kg);
    this.bits = new THREE.InstancedMesh(kg, CUSHION, BITS); this.bits.frustumCulled = false; this.bits.visible = false;
    this.group.add(this.flies, this.bits);
    this.buildPalace();
  }

  // ───────── building ─────────

  private mesh(g: Geo, mat: THREE.Material, shadow = false): THREE.Mesh {
    const geo = g.build(); this.geos.push(geo);
    const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true;
    return m;
  }

  /** The meadow in front, the blanket, the cushions and the popcorn. */
  private buildHall(): void {
    const g = new Geo();
    const grass = new THREE.Color('#2E5A62'), lit = new THREE.Color('#4F8F7C'), c = new THREE.Color();
    g.add(new THREE.CircleGeometry(9, 48).rotateX(-Math.PI / 2), { at: [0, SEAT_Y - 0.02, 3], c: { fn: p => c.copy(lit).lerp(grass, smoothstep(0.1, 0.4, Math.hypot(p.x, p.z + 0.6) / 9)) } });
    for (let i = 0; i < 46; i++) { // tufts
      const a = hash01(i * 3.3) * TAU, r = 0.95 + hash01(i * 7.1) * 2.4, x = Math.sin(a) * r, z = SEAT_Z + Math.cos(a) * r * 0.55;
      if (z < 1.5) continue;
      for (const k of [-1, 0, 1]) g.cone(0.016, 0.09 + 0.04 * hash01(i + k), { at: [x + k * 0.02, SEAT_Y + 0.03, z], rot: [0, 0, -k * 0.4], c: { y: ['#2E5A62', '#69AF8C'] } }, 4);
    }
    const b = new Geo(), tones = ['#F6A9BB', '#FFE0A6', '#BFE0D2', '#C9C4F0'];
    b.extrude(roundRect(1.66, 0.8, 0.14), 0.03, { at: [0, SEAT_Y, SEAT_Z + 0.02], rot: [-Math.PI / 2, 0, 0], c: '#FFF3DC' }, 0.01, 4);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) b.box(0.24, 0.012, 0.22, { at: [-0.645 + i * 0.258, SEAT_Y + 0.016, SEAT_Z - 0.22 + j * 0.24], c: tones[(i + j * 2) % 4]! }, 0);
    cushion(b, -0.4, SEAT_Y + 0.02, SEAT_Z, 0.26, '#FF9CB4');
    cushion(b, 0.42, SEAT_Y + 0.02, SEAT_Z, 0.24, '#8FD0C0');
    bucket(b, 0.02, SEAT_Y + 0.02, SEAT_Z - 0.06, 0.92);
    this.hall.add(this.mesh(g, CUSHION), this.mesh(b, CUSHION, true));
  }

  /** The frame with its bulbs, the sign, the apron and the curtains, in the shape of the screen. */
  private buildPalace(): void {
    for (const c of this.curtains) c.dispose();
    this.curtains = [];
    this.palace.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); });
    this.palace.clear();
    const { w, h } = this.wide ? OPEN.wide : OPEN.tall, mid = GY + h / 2, r = 0.2;
    const add = (o: THREE.Object3D): void => { this.palace.add(o); };
    const own = (g: Geo, mat: THREE.Material): THREE.Mesh => { const m = new THREE.Mesh(g.build(), mat); m.receiveShadow = true; return m; };
    // the night, with the opening cut out of it
    const sky = new THREE.Shape(); sky.moveTo(-9, -3); sky.lineTo(9, -3); sky.lineTo(9, 9); sky.lineTo(-9, 9); sky.closePath();
    const hole = new THREE.Path(roundRect(w * 2 + 0.06, h + 0.06, r).getPoints(8).map(p => new THREE.Vector2(p.x, p.y + h / 2)));
    sky.holes.push(hole);
    const nightMesh = new THREE.Mesh(new THREE.ShapeGeometry(sky), this.night);
    nightMesh.position.set(0, GY, WALL_Z); add(nightMesh);
    // behind the scenery, for whatever peeps out over its top
    const back = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), flatPlain('#2A2660')); back.position.set(0, GY + 1, -3.4); add(back);
    const f = new Geo(), s = new Geo();
    const ring = (o: number, i: number, depth: number, z: number, c: Parameters<Geo['extrude']>[2]['c'], bevel = 0.02): void => {
      const sh = roundRect(w * 2 + o * 2, h + o * 2, r + o * 0.8);
      sh.holes.push(new THREE.Path(roundRect(w * 2 + i * 2, h + i * 2, r + i * 0.8).getPoints(8)));
      f.extrude(sh, depth, { at: [0, mid, z], c }, bevel, 8);
    };
    ring(0.155, 0.0, 0.14, WALL_Z + 0.05, { y: ['#C7435F', '#E8647C'] }, 0.03);
    ring(0.185, 0.135, 0.2, WALL_Z + 0.06, { y: ['#E0A23F', '#FFE08A'] }, 0.02);
    ring(0.03, -0.012, 0.19, WALL_Z + 0.06, { y: ['#E0A23F', '#FFE08A'] }, 0.012);
    // the sign on top and two stars at the shoulders
    signBoard(f, s, [0, GY + h + 0.17, WALL_Z + 0.17], this.wide ? 0.62 : 0.58);
    for (const x of [-1, 1]) s.star(0.11, 0.05, { at: [x * (w + 0.09), GY + h + 0.1, WALL_Z + 0.2], rot: [0, 0, x * -0.2], c: '#FFE27A', glow: 0.9 });
    // the apron of the stage, scalloped, with a row of little shells for lights
    const aw = w * 2 + 0.62, n = this.wide ? 13 : 9;
    f.box(aw, 0.1, 0.42, { at: [0, GY - 0.065, WALL_Z + 0.16], c: { y: ['#B9803F', '#EAB868'] } }, 0.03);
    f.box(aw - 0.1, 0.52, 0.3, { at: [0, GY - 0.36, WALL_Z + 0.14], c: { y: ['#5A3F8E', '#7C5BB4'] } }, 0.03);
    for (let i = 0; i < n; i++) {
      const cw = (aw - 0.06) / n, x = -aw / 2 + 0.03 + cw * (i + 0.5);
      f.add(new THREE.CylinderGeometry(cw / 2, cw / 2, 0.035, 14, 1, false, -Math.PI / 2, Math.PI), { at: [x, GY - 0.11, WALL_Z + 0.35], rot: [Math.PI / 2, 0, 0], c: i % 2 ? '#FFF0D2' : '#E05A73' });
      s.dome(0.062, { at: [x, GY - 0.015, WALL_Z + 0.31], s: [1, 0.85, 0.7], rot: [0.25, 0, 0], c: { y: ['#FFB65E', '#FFF0B4'] }, glow: 0.9 }, 10);
    }
    // the valance: swags of velvet with a gold cord
    const v = new Geo(), sw = this.wide ? 7 : 5, step = (w * 2 + 0.1) / sw;
    v.box(w * 2 + 0.12, 0.1, 0.05, { at: [0, GY + h - 0.03, CURTAIN_Z + 0.06], c: shade(VELVET, 0.2) }, 0.01);
    for (let i = 0; i < sw; i++) for (let j = 0; j < 5; j++) {
      const x0 = -w - 0.05 + i * step, sag = (0.034 + j * 0.029) * (this.wide ? 0.8 : 1), path: V3[] = [0, 0.15, 0.32, 0.5, 0.68, 0.85, 1].map(u => [x0 + u * step, GY + h - 0.02 - Math.sin(u * Math.PI) * sag, CURTAIN_Z + 0.075 + (j % 2) * 0.012]);
      v.tube(path, j === 4 ? 0.014 : 0.03, { c: j === 4 ? '#FFD25E' : { y: [shade(VELVET, 0.26), lighten(VELVET, 0.06)] } }, 14, 6);
    }
    // velvet wings inside, on both sides of the paper
    for (const sd of [-1, 1]) {
      const P: V3[] = Array.from({ length: 27 }, (_, i) => { const u = i / 26; return [sd * (w + 0.12 + u * 0.32 + Math.sin(u * TAU * 5) * 0.035), 0, lerp(FRONT, -1.2, u)]; });
      const g = new THREE.BufferGeometry(), pos: number[] = [], ix: number[] = [];
      P.forEach(([x, , z], i) => { pos.push(x, GY - 0.1, z, x, GY + h + 0.4, z); if (i) { const a = i * 2; ix.push(a - 2, a, a - 1, a, a + 1, a - 1); } });
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
      v.add(g, { c: { y: [shade(VELVET, 0.5), shade(VELVET, 0.3)] } });
    }
    add(own(f, PALACE)); add(own(s, PALACE)); add(own(v, DRAPE));
    for (const sd of [-1, 1] as const) { const c = new Curtain(sd, w, h + 0.02); c.mesh.position.set(0, GY - 0.01, CURTAIN_Z); add(c.mesh); this.curtains.push(c); }
    // the iris and the countdown, two sheets in the opening
    const sheet = (mat: THREE.Material, z: number, order: number): THREE.Mesh => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 2 + 0.3, h + 0.3), mat); m.position.set(0, mid, z); m.renderOrder = order; return m; };
    this.irisMesh = sheet(this.iris, FRONT + 0.02, 6); this.leadMesh = sheet(this.leader, CURTAIN_Z + 0.07, 7);
    add(this.irisMesh); add(this.leadMesh);
    // bulbs that run round the frame
    const pts = roundRect(w * 2 + 0.165, h + 0.165, r + 0.07).getSpacedPoints(this.wide ? 52 : 44); pts.pop();
    const bg = new THREE.SphereGeometry(0.034, 8, 6), bm = new THREE.MeshBasicMaterial({ fog: false });
    this.bulbs?.dispose();
    this.bulbs = new THREE.InstancedMesh(bg, bm, pts.length); this.bulbN = pts.length; this.bulbs.frustumCulled = false;
    pts.forEach((p, i) => { this.bulbs!.setMatrixAt(i, _m.makeTranslation(p.x, mid + p.y, WALL_Z + 0.15)); this.bulbs!.setColorAt(i, _c.set('#FFFFFF')); });
    add(this.bulbs);
  }
  private irisMesh!: THREE.Mesh; private leadMesh!: THREE.Mesh;

  // ───────── who is there ─────────

  show(s: CinemaShow): void {
    this.you = s.you; this.pet = s.pet; this.family = s.family;
    const want: { key: string; x: number; make: () => Critter }[] = [];
    if (s.you) { const y = s.you; want.push({ key: 'you' + JSON.stringify(y), x: s.pet ? -0.4 : -0.4, make: () => { const c = new Critter(y.avatar, { seed: 0.62, blob: true, shadows: true, bare: true }); wearParts(c, y.outfit); return c; } }); }
    if (s.pet) { const p = s.pet; want.push({ key: 'pet' + JSON.stringify(p), x: 0.42, make: () => { const c = new Critter(p.look, { seed: 0.27, blob: true, shadows: true, bare: true }); wearParts(c, p.outfit); return c; } }); }
    this.watchers = this.watchers.filter(w => { if (want.some(q => q.key === w.key)) return true; w.critter.dispose(); return false; });
    for (const q of want) {
      if (this.watchers.some(w => w.key === q.key)) continue;
      const critter = q.make();
      critter.root.scale.multiplyScalar(SEAT_S);
      critter.play('sit', { hold: true });
      this.group.add(critter.root);
      this.watchers.push({ critter, key: q.key, x: q.x, busy: 0, look: new THREE.Vector3(0, GY + 0.6, 0) });
    }
    this.watchers.sort((a, b) => a.x - b.x);
  }

  // ───────── moments ─────────

  enter(wide: boolean): void { this.setWide(wide); this.toLobby(true); }
  leave(): void { this.popup.unload(); this.pages = []; this.hidden = null; }

  setWide(wide: boolean): void {
    if (wide === this.wide) return;
    this.wide = wide;
    this.popup.setFormat(wide);
    this.buildPalace();
  }

  private toLobby(now = false): void {
    this.move(0); this.houseTo = 1; this.lead = 0; this.hidden = null; this.irisTo = 3; this.done = true;
    if (now) { this.open = 0; this.house = 1; this.speed = 0; this.popup.unload(); this.pages = []; }
  }

  private move(to: 0 | 1): void { if (this.openTo !== to) { this.openTo = to; this.sound('curtain'); } }

  cue(c: CinemaCue): void {
    switch (c.op) {
      case 'lobby': this.toLobby(); break;
      case 'load':
        this.toLobby(); this.houseTo = 0; this.done = false;
        this.popup.load(c.story, { you: this.you, pet: this.pet, family: this.family });
        this.popup.setFormat(this.wide);
        this.pages = c.story.pages; this.page = 0; this.place = '';
        break;
      case 'lead': this.lead = c.n; this.leadT = 0; break;
      case 'page': this.toPage(c.n); break;
      case 'end': this.move(0); this.houseTo = 1; this.lead = 0; break;
      case 'popcorn': this.eat(); break;
      case 'cheer':
        if (this.openTo) this.popup.cheer();
        for (const w of this.watchers) { w.busy = 1.6; w.critter.play('cheer', { hold: false, onEnd: () => w.critter.play('sit', { hold: true }) }); w.critter.boing(); }
        _v.set(0, GY + 1, WALL_Z + 0.4).add(this.group.position); this.particles.sparkle(_v.x, _v.y, _v.z, 16);
        break;
    }
  }

  private toPage(n: number): void {
    const p = this.pages[n - 1];
    if (!p) return;
    this.lead = 0; this.houseTo = 0;
    const place = `${p.scene.set}:${p.scene.time ?? 'day'}`, first = !this.popup.isOpen && !this.popup.busy;
    const go = (): void => { this.page = n; this.shotT = 0; this.shot = { x: 0, y: 0, zoom: 1 }; this.popup.show(n); };
    if (!this.openTo) { // the curtains go up on it
      if (first || this.page !== n) go();
      this.irisR = this.irisTo = 3; this.move(1);
    } else if (place !== this.place) { this.hidden = go; this.irisTo = 0; this.sound('turn'); }
    else { if (this.hidden) { this.hidden = go; } else { this.page = n; this.shotT = 0; this.popup.show(n); } }
    this.place = place;
  }

  private startle(): void {
    if (this.open < 0.5) return;
    const w = this.watchers[Math.floor(hash01(this.time * 3.1) * this.watchers.length)];
    if (w && w.busy <= 0) w.critter.boing(0.1);
  }

  private eat(): void {
    if (this.bitT[0]! < 0.5) return;
    this.bitTo = (this.bitTo + 1) % Math.max(1, this.watchers.length);
    for (let i = 0; i < BITS; i++) this.bitT[i] = -i * 0.07;
    const w = this.watchers[this.bitTo];
    if (!w || w.busy > 0) return;
    w.busy = 1.5;
    w.critter.play('eat', { hold: true });
  }

  // ───────── the picture ─────────

  /** What the camera frames (the world adds the room the screen's panels take). */
  view(): { x: number; y: number; z: number; yaw: number; pitch: number; across: number; tall: number; range: number } {
    // (from the cushions to the top of the marquee)
    const o = this.wide ? OPEN.wide : OPEN.tall, at = CINEMA_AT, low = this.wide ? -0.75 : -1.08, up = o.h + 0.72;
    return { x: at.x + Math.sin(this.time * 0.13) * 0.03, y: at.y + GY + (low + up) / 2, z: at.z + WALL_Z, yaw: Math.sin(this.time * 0.11) * 0.02, pitch: 0.15, across: o.w * 2 + 0.42, tall: up - low, range: 4 };
  }

  /** The house's warm light, or the light of the film on the faces of who watches. */
  lamp(l: THREE.PointLight): void {
    const at = CINEMA_AT, k = this.house;
    l.position.set(at.x, at.y + GY + lerp(1.35, 1.6, k), at.z + lerp(1.9, 2.5, k));
    l.color.set('#FFD0A0').lerp(this.popup.light, 1 - k);
    l.intensity = lerp(1.2 + 4.4 * this.popup.lightPower * smoothstep(0.1, 0.7, this.open) * smoothstep(0, 0.6, this.irisR), 4.6, k);
    l.distance = 9;
  }

  /** The paper slides and grows behind the frame; how far it may is worked out from what the frame shows. */
  private aim(dt: number): void {
    const p = this.pages[this.page - 1], s = p?.shot, P = this.popup.format, S = this.popup.scenery, o = this.wide ? OPEN.wide : OPEN.tall;
    this.shotT += dt;
    const drift = clamp01(this.shotT / 16), to = s ? { x: s.x ?? 0, y: s.y ?? 0.35, zoom: clamp(s.zoom ?? 1.15, 1, 1.8) } : { x: 0, y: 0.35, zoom: 1 };
    const zoom = to.zoom + 0.07 * drift, k = 0.75;
    this.shot.x = damp(this.shot.x, to.x, k, dt); this.shot.y = damp(this.shot.y, to.y, k, dt); this.shot.zoom = damp(this.shot.zoom, zoom, k, dt);
    const K = BASE * (this.wide ? Math.max(0.9, this.shot.zoom * LOW) : this.shot.zoom), z = FRONT - P.hd * K, D = 6.2, far = z - P.hd * K, spread = (D + WALL_Z - far) / D;
    const freeX = Math.max(0, 0.95 * S.hw * K - o.w * spread), top = o.h - 0.05 * (WALL_Z - far), freeY = Math.max(0, (S.back - 0.18) * K - top - 0.035);
    const x = clamp(-this.shot.x * P.hw * 0.84 * K, -freeX, freeX), y = clamp(o.h * 0.48 - this.shot.y * TALL.back * K, -freeY, 0);
    this.popup.group.position.set(x, GY + y - 0.035, z); this.popup.group.scale.setScalar(K);
  }

  update(dt: number, t: number): void {
    this.time = t;
    // curtains: they start gently, run and settle
    const was = this.open, dir = Math.sign(this.openTo - this.open);
    this.speed = damp(this.speed, dir * 0.62, 4, dt);
    if (Math.abs(this.openTo - this.open) < 0.004) { this.open = this.openTo; this.speed = 0; } else this.open = clamp01(this.open + this.speed * dt * (0.25 + Math.min(1, Math.abs(this.openTo - this.open) * 3.4)));
    const v = (this.open - was) / Math.max(dt, 0.001);
    for (const c of this.curtains) c.pose(easeInOut(this.open) * 0.35 + this.open * 0.65, v, t);
    if (this.openTo === 0 && this.open === 0 && this.done && this.pages.length) { this.popup.unload(); this.pages = []; }
    this.house = damp(this.house, this.houseTo, 2.2, dt);
    this.night.uniforms.uLit!.value = this.house;
    // (the frame and the velvet go dark with the house, so the film is the brightest thing there is)
    PALACE.color.setScalar(lerp(0.5, 1, this.house)); DRAPE.color.setScalar(lerp(0.62, 1, this.house));
    // the iris
    this.irisR = this.irisTo ? Math.min(3, this.irisR + dt * (this.irisR < 1.4 ? 2.1 : 9)) : Math.max(0, Math.min(this.irisR, 1.35) - dt * 3.6);
    if (this.hidden && this.irisR <= 0) { const go = this.hidden; this.hidden = null; go(); this.irisWait = 0.52; }
    if (!this.irisTo && !this.hidden) { this.irisWait -= dt; if (this.irisWait <= 0) this.irisTo = 3; }
    this.iris.uniforms.uR!.value = this.irisR; this.irisMesh.visible = this.irisR < 2.2;
    // the countdown
    this.leadT += dt;
    const U = this.leader.uniforms; U.uA!.value = damp(U.uA!.value as number, this.lead ? 1 : 0, 9, dt); U.uT!.value = clamp01(this.leadT); if (this.lead) U.uN!.value = this.lead;
    this.leadMesh.visible = (U.uA!.value as number) > 0.02;
    this.aim(dt);
    this.popup.update(dt, t);
    // bulbs: a slow run of light, softer while the film is on
    if (this.bulbs) {
      const base = lerp(0.42, 0.62, this.house), amp = lerp(0.34, 0.5, this.house);
      for (let i = 0; i < this.bulbN; i++) { const w = Math.max(0, Math.sin((i / this.bulbN) * TAU * 6 - t * 1.5)); const l = base + amp * w * w; this.bulbs.setColorAt(i, _c.setRGB(1.15 * l + 0.05, 0.66 * l + 0.16 * w, 0.24 * l + 0.24 * w * w)); }
      if (this.bulbs.instanceColor) this.bulbs.instanceColor.needsUpdate = true;
    }
    const F = this.flies.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < F.count; i++) { const a = hash01(i * 3.7) * TAU, sd = i % 2 ? 1 : -1; F.setXYZ(i, sd * (1.15 + hash01(i * 9.1) * 1.3) + Math.sin(t * 0.4 + a) * 0.25, GY - 0.35 + hash01(i * 5.3) * 2.3 + Math.sin(t * 0.55 + a * 2) * 0.18, 1.5 + hash01(i * 2.9) * 1.2 + Math.cos(t * 0.33 + a) * 0.2); }
    F.needsUpdate = true;
    (this.flies.material as THREE.PointsMaterial).opacity = 0.65 + 0.3 * Math.sin(t * 1.7);
    this.audience(dt, t);
  }

  private audience(dt: number, t: number): void {
    const film = this.openTo === 1 && this.pages[this.page - 1]?.shot?.x || 0;
    for (const w of this.watchers) {
      const c = w.critter;
      if (w.busy > 0) { w.busy -= dt; if (w.busy <= 0 && c.emoting === 'eat') c.play('sit', { hold: true }); }
      const eating = c.emoting === 'eat' ? 1 : 0;
      c.root.position.set(w.x, damp(c.root.position.y || SEAT_Y + 0.17, SEAT_Y + 0.17 - eating * 0.06, 9, dt), SEAT_Z);
      c.root.rotation.y = Math.PI + (w.x < 0 ? -0.1 : 0.1);
      // eyes on the film; now and then a look at each other
      const glance = Math.sin(t * 0.37 + (w.x < 0 ? 0 : 2.4)) > 0.93 && this.watchers.length > 1;
      if (glance) _v.set(-w.x * 1.5, SEAT_Y + 0.5, SEAT_Z - 0.35); else _v.set(film * 0.7 + Math.sin(t * 0.5 + w.x) * 0.15, GY + 0.75, 0);
      w.look.lerp(_v, 1 - Math.exp(-3 * dt));
      c.lookAt(_v.copy(w.look).add(this.group.position));
      c.update(dt, t + w.x);
    }
    // popcorn on its way
    let any = false;
    const to = this.watchers[this.bitTo];
    for (let i = 0; i < BITS; i++) {
      const u = (this.bitT[i]! += dt) / 0.55, on = u > 0 && u < 1 && !!to;
      if (on) any = true;
      const x = lerp(0.02, (to?.x ?? 0) * 0.92, u) + (hash01(i * 4.1) - 0.5) * 0.12 * (1 - u), y = lerp(SEAT_Y + 0.22, SEAT_Y + 0.5, u) + Math.sin(clamp01(u) * Math.PI) * (0.24 + hash01(i) * 0.16);
      this.bits.setMatrixAt(i, _m.compose(_v.set(x, y, SEAT_Z - 0.06 - u * 0.14), _q.setFromAxisAngle(_s.set(0.3, 0.6, 0.74), u * 7 + i), _s.setScalar(on ? 1 : 0.0001)));
    }
    this.bits.visible = any; this.bits.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    for (const w of this.watchers) w.critter.dispose();
    for (const c of this.curtains) c.dispose();
    for (const g of this.geos) g.dispose();
    this.palace.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); });
    this.night.dispose(); this.iris.dispose(); (this.leader.uniforms.uTex!.value as THREE.Texture).dispose(); this.leader.dispose();
    this.popup.dispose();
    this.group.parent?.remove(this.group);
  }
}

function flatPlain(c: string): THREE.MeshBasicMaterial { const m = flatMaterial({ fog: false }); m.vertexColors = false; m.color.set(c); return m; }
