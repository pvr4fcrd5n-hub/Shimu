/**
 * The paper moon of Las doce uvas: a lantern of paper gores, asleep under its nightcap, in a golden hoop with twelve
 * grapes of glass (a lamp for each month, January where a clock says one). Two ribbons keep it from flying away.
 * It breathes, sways and mumbles by itself; the party (world/uvas.ts) lights its lamps, wakes it up and lets it go.
 */
import * as THREE from 'three';
import { Geo, rng, sg, withDetail, type V3 } from '../kit/geo';
import { FX, MAT, softMaterial } from '../kit/material';
import { TAU, clamp01, damp, easeOutBack, lerp, smoothstep } from '../kit/math';
import { col } from '../kit/palette';
import { halo, lightMaterial } from '../world/spotShow';

/** The paper ball, the hoop round it, and how high its middle floats over the ground when it is tied. */
export const MOON = { r: 0.76, hoop: 1.13, y: 2.72 } as const;
const GORES = 13, GOLD = '#FFCF52', PLUM = '#4B2E72';
/** Where the ribbons are tied: on the hoop, and on the edge of the table (from the moon's foot). */
const KNOTS: [V3, V3][] = [[[-0.8, -0.8, 0.02], [-0.46, 0.81, 0.4]], [[0.8, -0.8, 0.02], [0.46, 0.81, 0.4]]];

/** Craters: where they are, and how wide (rad). */
const CRATERS = ([[-0.62, 0.36, 0.66, 0.17], [-0.44, 0.52, 0.72, 0.075], [0.7, 0.2, 0.66, 0.1], [0.7, -0.46, 0.5, 0.2], [0.46, -0.6, 0.62, 0.085], [-0.74, -0.34, 0.5, 0.13], [-0.5, -0.66, 0.5, 0.17], [0.05, -0.86, 0.5, 0.1], [-0.92, 0.1, -0.3, 0.22], [0.5, 0.25, -0.8, 0.26], [-0.3, -0.3, -0.9, 0.2], [0.9, -0.04, -0.36, 0.15], [-0.2, 0.5, -0.8, 0.13]] as const)
  .map(([x, y, z, w]) => { const l = Math.hypot(x, y, z); return { u: 0.5 + Math.atan2(x, z) / TAU, v: Math.acos(y / l) / Math.PI, w }; });

/** The paper it is made of, painted once: strips glued one over the next, pale seas, craters, and the fibres of the paper. */
let paper: THREE.CanvasTexture | null = null;
function moonPaper(): THREE.CanvasTexture {
  if (paper) return paper;
  const W = 1024, H = 512, RAD = H / Math.PI, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d'), dice = rng(12);
  if (x) {
    const sky = x.createLinearGradient(0, 0, 0, H); [[0, '#FFFEF8'], [0.42, '#FFF9E8'], [0.72, '#FFF0CE'], [1, '#FBDCA2']].forEach(([k, c]) => sky.addColorStop(k as number, c as string));
    x.fillStyle = sky; x.fillRect(0, 0, W, H);
    // (what is round on the ball is wider on the sheet the nearer it is to a pole; what falls off one side comes in at the other)
    const round = (u: number, v: number, draw: () => void): void => { for (const o of [-1, 0, 1]) { x.save(); x.translate((u + o) * W, v * H); x.scale(1 / Math.max(0.3, Math.sin(v * Math.PI)), 1); draw(); x.restore(); } };
    for (let i = 0; i < 26; i++) { const r = (0.16 + dice() * 0.3) * RAD; round(dice(), 0.2 + dice() * 0.66, () => { const g = x.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, 'rgba(240,212,158,.34)'); g.addColorStop(0.6, 'rgba(240,212,158,.2)'); g.addColorStop(1, 'rgba(240,212,158,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill(); }); }
    for (const c of CRATERS) { const r = c.w * RAD; round(c.u, c.v, () => {
      const g = x.createRadialGradient(r * 0.2, r * 0.25, r * 0.1, 0, 0, r); g.addColorStop(0, '#FBEBC6'); g.addColorStop(0.8, '#F3DBA9'); g.addColorStop(1, '#EDCF97');
      x.fillStyle = g; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill(); x.lineCap = 'round';
      x.lineWidth = Math.max(2, r * 0.13); x.strokeStyle = 'rgba(206,160,98,.4)'; x.beginPath(); x.arc(0, 0, r * 0.95, Math.PI * 0.95, Math.PI * 1.75); x.stroke();
      x.lineWidth = Math.max(2.4, r * 0.15); x.strokeStyle = 'rgba(255,254,246,.8)'; x.beginPath(); x.arc(0, 0, r * 1.05, -0.12, Math.PI * 0.68); x.stroke();
    }); }
    for (let i = 0; i < 420; i++) { const a = dice() * TAU, l = 5 + dice() * 15, px = dice() * W, py = dice() * H; x.strokeStyle = dice() < 0.5 ? 'rgba(186,140,82,.12)' : 'rgba(255,255,255,.4)'; x.lineWidth = 0.8 + dice() * 0.7; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a) * l * 0.5 + 3, py + Math.sin(a) * l * 0.5, px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
    for (let i = 0; i <= GORES; i++) { const u = (i / GORES) * W; x.fillStyle = 'rgba(222,180,112,.2)'; x.fillRect(u - 1, 0, 11, H); x.fillStyle = 'rgba(196,146,82,.5)'; x.fillRect(u - 1.2, 0, 2.4, H); x.fillStyle = 'rgba(255,255,255,.85)'; x.fillRect(u - 4, 0, 2.6, H); }
    // its rosy cheeks, brushed on last
    for (const k of [-1, 1]) { const r = 0.21 * RAD; round(0.5 + (k * 0.617) / TAU, 0.5 + 0.165 / Math.PI, () => { x.scale(1, 0.8); const g = x.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, 'rgba(255,138,150,.95)'); g.addColorStop(0.45, 'rgba(255,150,160,.8)'); g.addColorStop(1, 'rgba(255,170,176,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill(); }); }
  }
  paper = new THREE.CanvasTexture(cv); paper.colorSpace = THREE.SRGBColorSpace; paper.wrapS = THREE.RepeatWrapping; paper.anisotropy = 4;
  return paper;
}

/** The ball: strips that swell between their seams (less where the face is), lit from the lamp inside. */
function paperBall(R: number): THREE.BufferGeometry {
  const U = GORES * sg(6, 4), V = sg(40, 20), pos: number[] = [], uv: number[] = [], col: number[] = [], fx: number[] = [], ix: number[] = [];
  for (let v = 0; v <= V; v++) for (let u = 0; u <= U; u++) {
    const f = (u / U - 0.5) * TAU, h = lerp(0.03, Math.PI - 0.03, v / V), x = Math.sin(h) * Math.sin(f), y = Math.cos(h), z = Math.sin(h) * Math.cos(f), face = smoothstep(0.7, 0.86, z);
    const r = R * (1 - 0.05 * (1 - Math.sin(Math.PI * ((u / U) * GORES % 1)) ** 0.6) * Math.sin(h) ** 0.5 * (1 - 0.72 * face));
    pos.push(x * r, y * r, z * r); uv.push(u / U, 1 - h / Math.PI); col.push(1, 1, 1);
    fx.push(0, 0.36 + 0.34 * Math.exp(-(((y + 0.45) / 0.5) ** 2)));
  }
  const n = U + 1; for (let v = 0; v < V; v++) for (let u = 0; u < U; u++) { const a = v * n + u; ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aFx', new THREE.Float32BufferAttribute(fx, 2)); g.setIndex(ix); g.computeVertexNormals();
  return g;
}

/** A place on the face, `off` in front of the paper. */
const on = (x: number, y: number, off = 0): V3 => [x, y, Math.sqrt(Math.max(0.01, (MOON.r * 0.988) ** 2 - x * x - y * y)) + off];
/** Turned to stand flat on the paper there. */
const flat = (x: number, y: number): THREE.Quaternion => { const p = on(x, y); return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(p[0], p[1], p[2]).normalize()); };
const bow = (x: number, y: number, w: number, h: number, n = 9): V3[] => Array.from({ length: n }, (_, i): V3 => { const a = -1 + (2 * i) / (n - 1); return on(x + a * w, y + (a * a - 0.5) * h, 0.012); });

/** The mouth of the lantern, where the light looks out. */
function mouthGeo(): Geo {
  const g = new Geo();
  g.ring(0.17, 0.026, { at: [0, -MOON.r * 0.955, 0], c: GOLD, glow: 0.25 }, 20, 6);
  g.disc(0.16, { at: [0, -MOON.r * 0.95, 0], rot: [Math.PI, 0, 0], c: '#FFF3B8', glow: 1.3 }, 18);
  return g;
}
function asleepGeo(): Geo {
  const g = new Geo();
  for (const k of [-1, 1]) {
    const x = k * 0.245, y = 0.045;
    g.tube(bow(x, y, 0.105, 0.075), 0.0185, { c: PLUM }, 14, 6);
    for (const a of [-0.75, 0, 0.75]) { const px = x + a * 0.105, py = y + (a * a - 0.5) * 0.075; g.tube([on(px, py, 0.01), on(px + a * 0.03 + k * 0.008, py - 0.05, 0.016)], 0.0125, { c: PLUM }, 3, 5); }
  }
  g.tube(bow(0.0, -0.17, 0.07, 0.045), 0.0165, { c: '#B0526E' }, 10, 6);
  return g;
}
/** Eyes open: two big shiny ones. */
function eyesGeo(): Geo {
  const g = new Geo();
  for (const k of [-1, 1]) {
    const x = k * 0.245, y = 0.05, q = flat(x, y);
    g.ball(0.115, { at: on(x, y, -0.012), q, s: [0.86, 1.14, 0.34], c: { y: ['#8E63DA', '#3E2464'], pow: 0.8 }, glow: 0.12 }, 18);
    g.ball(0.036, { at: on(x - 0.03, y + 0.05, 0.03), q, s: [1, 1.1, 0.4], c: '#FFFFFF', glow: 0.7 }, 10);
    g.ball(0.018, { at: on(x + 0.036, y - 0.045, 0.026), q, s: [1, 1, 0.4], c: '#FFFFFF', glow: 0.6 }, 8);
  }
  return g;
}
function smileGeo(): Geo {
  const g = new Geo(), q = flat(0, -0.185);
  const lip: [number, number][] = [[-0.105, 0.03], [-0.05, 0.012], [0.05, 0.012], [0.105, 0.03], [0.085, -0.045], [0.04, -0.088], [-0.04, -0.088], [-0.085, -0.045]];
  g.extrude(lip, 0.02, { at: on(0, -0.185, 0.004), q, c: '#A63E62' }, 0.008);
  g.ball(0.048, { at: on(0, -0.235, 0.016), q, s: [1.1, 0.55, 0.28], c: '#FF8FA6' }, 10);
  for (const k of [-1, 1]) g.tube([on(k * 0.35, 0.225, 0.012), on(k * 0.27, 0.262, 0.012), on(k * 0.18, 0.25, 0.012)], 0.0135, { c: '#C08A5A' }, 6, 5);
  return g;
}
/** Its nightcap: a soft brim, a bag that falls to one side, gold stars. */
function capGeo(): Geo {
  const g = new Geo(), night = { y: ['#4C4FB0', '#8E8BF0'] as [string, string] };
  g.turned([[0.5, 0.535], [0.485, 0.66], [0.4, 0.79], [0.24, 0.89], [0.02, 0.93]], { c: night, glow: 0.1 }, 30);
  g.taper([[0.02, 0.74, 0], [0.13, 0.83, 0.07], [0.31, 0.83, 0.2], [0.48, 0.7, 0.36], [0.56, 0.53, 0.46]], t => lerp(0.3, 0.05, t ** 0.7), { c: { y: ['#4C4FB0', '#8582EA'] }, glow: 0.1 }, 18, 14);
  g.ring(0.5, 0.085, { at: [0, 0.55, 0], s: [1, 0.9, 1], c: { y: ['#FFE9C9', '#FFFDF4'] }, glow: 0.16 }, 34, 10);
  const star = (x: number, y: number, z: number, r: number, q: V3): void => { g.star(r, 0.02, { at: [x, y, z], q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...q).normalize()), c: { y: ['#FFC93C', '#FFF0A8'] }, glow: 0.7 }); };
  star(-0.2, 0.745, 0.375, 0.062, [-0.4, 0.55, 0.75]); star(0.03, 0.7, 0.45, 0.046, [0.1, 0.45, 0.9]); star(-0.4, 0.68, 0.205, 0.045, [-0.85, 0.4, 0.42]); star(0.34, 0.78, 0.45, 0.05, [0.12, 0.42, 0.9]);
  return g;
}
const CAP_TIP: V3 = [0.565, 0.51, 0.47];
const pomGeo = (): Geo => { const g = new Geo(); g.tube([[0, 0.01, 0], [0, -0.06, 0]], 0.012, { c: GOLD }, 3, 5); for (let i = 0; i < 9; i++) { const a = i * 2.4, y = -0.13 + ((i % 3) - 1) * 0.034; g.ball(0.062, { at: [Math.sin(a) * 0.035, y, Math.cos(a) * 0.035], c: { y: ['#FFC24D', '#FFF1B4'] }, glow: 0.3 }, 9); } return g; };

function hoopGeo(): Geo {
  const g = new Geo(), H = MOON.hoop;
  g.hoop(H, 0.03, { c: { y: ['#F0A93A', '#FFE28A'] }, glow: 0.24 }, 84, 9);
  g.hoop(H - 0.058, 0.011, { c: '#FFE9A8', glow: 0.24 }, 72, 6);
  // what holds the ball in it
  for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * TAU + TAU / 24, x = Math.sin(a), y = Math.cos(a); g.tube([[x * MOON.r * 0.9, y * MOON.r * 0.9, 0], [x * (H - 0.03), y * (H - 0.03), 0]], 0.012, { c: GOLD, glow: 0.2 }, 3, 6); }
  for (let i = 0; i < 12; i++) { const [x, y] = lampAt(i), a = ((i + 1) / 12) * TAU; g.cyl(0.05, 0.062, 0.05, { at: [x * 0.965, y * 0.965, 0], rot: [0, 0, -a], c: '#FFD968', glow: 0.24 }, 12); g.blade([[x * 1.07, y * 1.07, 0.01], [x * 1.13 + 0.05 * Math.cos(a), y * 1.13 - 0.05 * Math.sin(a), 0.03], [x * 1.15 + 0.1 * Math.cos(a), y * 1.15 - 0.1 * Math.sin(a), 0.02]], t => 0.032 * Math.sin(Math.PI * Math.min(1, 0.14 + t * 0.86)), 0.008, { c: '#7FD08A', glow: 0.12 }, 6, [0, 0, 1]); }
  return g;
}
/** Lamp `i` (0 = January) on the hoop: one o'clock, two o'clock … twelve. */
export const lampAt = (i: number): [number, number] => { const a = ((i + 1) / 12) * TAU; return [Math.sin(a) * MOON.hoop, Math.cos(a) * MOON.hoop]; };
const LIT = ['#C98BFF', '#B4F56A'], HALO = ['#B06BFF', '#8FE04A'], DIM = ['#7D6ABF', '#7FA886'];

/** A ribbon: points that follow each other, held at one end or both. */
class Ribbon {
  readonly mesh: THREE.Mesh;
  private p: THREE.Vector3[] = []; private o: THREE.Vector3[] = [];
  private pos: THREE.BufferAttribute; private seg: number;
  held = true;
  constructor(private a: THREE.Vector3, private b: THREE.Vector3, color: string, private n = 9, private wide = 0.02) {
    this.seg = (a.distanceTo(b) * 1.02) / (n - 1);
    for (let i = 0; i < n; i++) { const q = a.clone().lerp(b, i / (n - 1)); this.p.push(q); this.o.push(q.clone()); }
    const g = new THREE.BufferGeometry(), c = col(color), ix: number[] = [], cs: number[] = [], nor: number[] = [], fx: number[] = [];
    for (let i = 0; i < n; i++) for (const k of [0, 1]) { cs.push(c.r * (k ? 1 : 0.9), c.g * (k ? 1 : 0.9), c.b * (k ? 1 : 0.9)); nor.push(0, 0.2, 1); fx.push(0, 0.3); }
    for (let i = 0; i < n - 1; i++) { const j = i * 2; ix.push(j, j + 2, j + 1, j + 1, j + 2, j + 3); }
    this.pos = new THREE.Float32BufferAttribute(new Float32Array(n * 6), 3); this.pos.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); g.setAttribute('aFx', new THREE.Float32BufferAttribute(fx, 2)); g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, MAT.thin); this.mesh.frustumCulled = false;
  }
  /** Both ends back in their knots. */
  tie(a: THREE.Vector3): void { this.held = true; this.p.forEach((q, i) => { q.copy(a).lerp(this.b, i / (this.n - 1)); this.o[i]!.copy(q); }); }
  update(dt: number, t: number, a: THREE.Vector3, air: number): void {
    const { p, o, n } = this, h = Math.min(dt, 1 / 30);
    for (let i = 1; i < n; i++) {
      const q = p[i]!, w = o[i]!, x = q.x - w.x, y = q.y - w.y, z = q.z - w.z; w.copy(q);
      const gust = Math.sin(t * 3.1 + i * 0.9 + this.b.x * 7) * (this.held ? 0.25 : 1.6) * air;
      q.x += x * 0.96 + gust * h * h * 2; q.y += y * 0.96 - (this.held ? 1.2 : 3.4) * h * h; q.z += z * 0.96 + Math.cos(t * 2.3 + i) * 0.8 * air * h * h;
    }
    // (tied, it is always as long as it must be; loose, as long as it was)
    const seg = this.held ? Math.max(this.seg, (a.distanceTo(this.b) * 1.015) / (n - 1)) : this.seg;
    for (let k = 0; k < 6; k++) {
      p[0]!.copy(a); if (this.held) p[n - 1]!.copy(this.b);
      for (let i = 0; i < n - 1; i++) { const u = p[i]!, v = p[i + 1]!, x = v.x - u.x, y = v.y - u.y, z = v.z - u.z, d = Math.hypot(x, y, z) || 1, e = (d - seg) / d, w = i === 0 ? 0 : 0.5; u.x += x * e * w; u.y += y * e * w; u.z += z * e * w; v.x -= x * e * (1 - w); v.y -= y * e * (1 - w); v.z -= z * e * (1 - w); }
    }
    for (let i = 0; i < n; i++) {
      const u = p[Math.max(0, i - 1)]!, v = p[Math.min(n - 1, i + 1)]!, x = v.x - u.x, y = v.y - u.y, d = Math.hypot(x, y) || 1, twist = this.held ? 1 : 0.55 + 0.45 * Math.cos(t * 2 + i * 0.8), w = this.wide * twist, q = p[i]!;
      this.pos.setXYZ(i * 2, q.x - (y / d) * w, q.y + (x / d) * w, q.z); this.pos.setXYZ(i * 2 + 1, q.x + (y / d) * w, q.y - (x / d) * w, q.z + 0.004);
    }
    this.pos.needsUpdate = true;
  }
}

const _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _c = new THREE.Color();

export class PaperMoon {
  /** Stands on the ground under the moon. */
  readonly group = new THREE.Group();
  /** The moon itself, wherever it floats. */
  readonly body = new THREE.Group();
  /** 0 asleep … 1 awake; `lit` = how much each lamp shines. */
  awake = 0; readonly lit = new Float32Array(12);
  /** The lamps that should be on. */
  readonly want = new Uint8Array(12);
  /** 0 = tied over the table … 1 = up in the sky, at `sky` (from its foot). */
  free = 0; readonly sky = new THREE.Vector3(0, 12, -3);
  /** Where its eyes go: −1 … 1. */
  readonly gaze = new THREE.Vector2();
  /** Something is said in its sleep (seconds since). */
  private mum = 9; private pop = 0; private popV = 0; private open = 0; private blinkT = 2;
  private skin = softMaterial({ wrap: 0.55, rim: 1.1, map: moonPaper() }); private ball!: THREE.Mesh;
  private lampMat = softMaterial({ wrap: 0.5, selfGlow: 0.3 }); private lamps!: THREE.InstancedMesh; private glows!: THREE.InstancedMesh;
  private asleep!: THREE.Mesh; private eyes!: THREE.Group; private smile!: THREE.Mesh; private pom!: THREE.Group;
  private star!: THREE.Mesh; private starA = 0; private starFrom = 0; private starTo = 0; private starT = 9; private onLand: (() => void) | null = null;
  private pomA = 0; private pomV = 0; private lastX = 0;
  private ribbons: Ribbon[] = []; private aura!: THREE.Mesh; private auraMat = lightMaterial('#FFE7A6');

  constructor(detail = 1) {
    withDetail(detail, () => {
      const m = (g: Geo, mat: THREE.Material, to: THREE.Object3D = this.body): THREE.Mesh => { const x = new THREE.Mesh(g.build(), mat); x.castShadow = mat !== this.auraMat; to.add(x); return x; };
      this.ball = new THREE.Mesh(paperBall(MOON.r), this.skin); this.ball.castShadow = true; this.body.add(this.ball);
      m(mouthGeo(), MAT.soft).castShadow = false; m(hoopGeo(), MAT.soft); m(capGeo(), MAT.soft);
      this.asleep = m(asleepGeo(), MAT.soft); this.asleep.castShadow = false;
      this.eyes = new THREE.Group(); m(eyesGeo(), MAT.soft, this.eyes).castShadow = false; this.body.add(this.eyes);
      this.smile = m(smileGeo(), MAT.soft); this.smile.castShadow = false;
      this.pom = new THREE.Group(); this.pom.position.set(...CAP_TIP); m(pomGeo(), MAT.soft, this.pom); this.body.add(this.pom);
      const grape = new Geo(); grape.ball(0.102, { c: '#FFFFFF' }, 14); grape.ball(0.026, { at: [-0.036, 0.042, 0.075], s: [1, 1, 0.5], c: '#FFFFFF', glow: 1 }, 7);
      this.lamps = new THREE.InstancedMesh(grape.build(), this.lampMat, 12);
      const st = new Geo(); st.star(0.135, 0.06, { c: { y: ['#FFB92E', '#FFF2AE'] }, glow: 0.9 }); this.star = m(st, MAT.soft);
    });
    const glow = lightMaterial(); glow.opacity = 1;
    this.glows = new THREE.InstancedMesh(halo(20), glow, 12); this.glows.renderOrder = 3;
    for (let i = 0; i < 12; i++) { const [x, y] = lampAt(i); this.lamps.setMatrixAt(i, _m.makeTranslation(x * 1.0, y * 1.0, 0.035)); this.lamps.setColorAt(i, _c.set(DIM[i % 2]!)); this.glows.setMatrixAt(i, _m.makeScale(0, 0, 0)); this.glows.setColorAt(i, _c.set('#000000')); }
    this.lamps.frustumCulled = this.glows.frustumCulled = false;
    this.body.add(this.lamps, this.glows);
    this.aura = new THREE.Mesh(halo(), this.auraMat); this.aura.position.z = -0.4; this.aura.renderOrder = -1; this.body.add(this.aura);
    this.group.add(this.body);
    for (const [a, b] of KNOTS) { const r = new Ribbon(_v.set(a[0], a[1] + MOON.y, a[2]).clone(), new THREE.Vector3(...b), '#FF7FB0'); this.ribbons.push(r); this.group.add(r.mesh); }
    this.reset(false);
  }

  /** Back over the table: asleep with its lamps out, or awake with all of them lit. */
  reset(awake: boolean): void {
    this.awake = this.open = awake ? 1 : 0; this.free = 0; this.mum = 9; this.pop = this.popV = 0;
    this.want.fill(awake ? 1 : 0); this.lit.fill(awake ? 1 : 0);
    this.starA = this.starFrom = this.starTo = 0; this.starT = 9; this.onLand = null; this.gaze.set(0, 0);
    this.body.position.set(0, MOON.y, 0); this.body.rotation.set(0, 0, 0); this.body.scale.setScalar(1); this.tie();
  }

  /** The star runs round the hoop to a month's lamp and lights it. */
  light(month: number, landed?: () => void): void {
    this.onLand?.(); // (a quick hand: the one before is lit at once)
    this.starFrom = this.starA; let d = (((month + 1) / 12) * TAU - this.starFrom) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU;
    this.starTo = this.starFrom + d; this.starT = 0;
    this.onLand = () => { this.want[month] = 1; this.lit[month] = 1.8; this.popV += 0.5; this.onLand = null; landed?.(); };
  }
  mumble(): void { this.mum = 0; }
  /** It opens its eyes. */
  wake(): void { this.open = 1; this.popV += 2.2; this.blinkT = 0.9; }
  /** Tied to the table again. */
  tie(): void { this.ribbons.forEach((r, i) => { r.mesh.visible = true; r.tie(_v.set(KNOTS[i]![0][0], KNOTS[i]![0][1] + MOON.y, KNOTS[i]![0][2])); }); }
  /** The knots come undone. */
  loose(): void { for (const r of this.ribbons) r.held = false; this.popV += 1.4; }
  /** Where lamp `i` is in the world. */
  lamp(i: number, out: THREE.Vector3): THREE.Vector3 { const [x, y] = lampAt(i); return this.body.localToWorld(out.set(x, y, 0.1)); }

  update(dt: number, t: number): void {
    const b = this.body, up = this.free;
    this.mum += dt; this.blinkT -= dt;
    // it breathes in its sleep, sways with the air, and shakes a little when it talks
    this.popV += (-this.pop * 190 - this.popV * 11) * dt; this.pop += this.popV * dt;
    const breath = Math.sin(t * 1.35) * lerp(0.014, 0.007, this.awake), talk = this.mum < 1 ? Math.sin(this.mum * 21) * 0.085 * (1 - this.mum) : 0, p = Math.max(-0.16, Math.min(0.16, this.pop));
    // (up there it drifts wider, a little bigger, and looks down at them)
    b.position.set(this.sky.x * up + Math.sin(up * Math.PI) * 0.5 + Math.sin(t * 0.7) * lerp(0.035, 0.22, up), lerp(MOON.y, this.sky.y, up) + Math.sin(t * 1.1) * lerp(0.045, 0.13, up), this.sky.z * up);
    b.rotation.set(up * 0.36, Math.sin(t * 0.41) * 0.12, Math.sin(t * 0.83) * lerp(0.035, 0.08, up) + talk - Math.sin(up * Math.PI) * 0.16); b.scale.setScalar(1 + 0.35 * up);
    const k = 1 + breath + p; this.ball.scale.set(k, 1 + breath * 0.6 - p * 0.5, k);

    this.awake = damp(this.awake, this.open, 9, dt);
    if (this.open > 0 && this.blinkT < -0.14) this.blinkT = 2.2 + ((t * 7.3) % 2.4);
    const shut = this.blinkT < 0 ? Math.sin((clamp01(-this.blinkT / 0.14)) * Math.PI) : 0, e = clamp01((this.awake - 0.45) / 0.5);
    this.eyes.visible = this.smile.visible = e > 0.02; this.asleep.visible = !this.eyes.visible;
    this.eyes.scale.set(1, Math.max(0.06, easeOutBack(e) * (1 - shut * 0.94)), 1); this.eyes.position.set(this.gaze.x * 0.045, 0.05 * (1 - this.eyes.scale.y) + this.gaze.y * 0.04, 0);
    this.smile.scale.setScalar(Math.max(0.05, easeOutBack(e)) * (1 + Math.max(0, p) * 2)); this.smile.position.y = -0.185 * (1 - this.smile.scale.y); this.smile.position.z = MOON.r * 0.97 * (1 - this.smile.scale.z);
    // by night it is dim while it sleeps, and every month that is lit fills it with light
    let full = 0; for (const l of this.lit) full += Math.min(1, l) / 12;
    const s = lerp(1, 0.3 + 0.42 * full + 0.28 * this.awake, FX.uGlow.value);
    this.skin.color.setRGB(lerp(0.6, 1, s), lerp(0.56, 1, s), lerp(0.86, 1, s));
    (this.skin.userData.uSelfGlow as { value: number }).value = (0.12 * full + 0.2 * this.awake) * FX.uGlow.value + Math.max(0, p) * 0.4;

    // the star, and the lamps
    this.starT += dt;
    if (this.onLand && this.starT >= 0.34) this.onLand();
    const q = clamp01(this.starT / 0.34), u = q * q * (3 - 2 * q); this.starA = lerp(this.starFrom, this.starTo, u);
    const out = MOON.hoop + 0.2 + Math.sin(q * Math.PI) * 0.22 + (q >= 1 ? Math.abs(Math.sin(t * 2.6)) * 0.03 : 0);
    this.star.position.set(Math.sin(this.starA) * out, Math.cos(this.starA) * out, 0.06); this.star.rotation.z = -this.starA + (1 - q) * 3 * Math.sign(this.starTo - this.starFrom) + Math.sin(t * 2.1) * 0.1;
    for (let i = 0; i < 12; i++) {
      const l = (this.lit[i] = damp(this.lit[i]!, this.want[i]! * (0.92 + 0.08 * Math.sin(t * 2.3 + i * 1.7)), 4, dt)), [x, y] = lampAt(i), v = i % 2;
      this.lamps.setColorAt(i, _c.set(DIM[v]!).lerp(_c2.set(LIT[v]!), clamp01(l)).multiplyScalar(1 + l * 0.3));
      const g = l * 0.33; this.glows.setMatrixAt(i, _m.compose(_v.set(x, y, 0.12), _q.identity(), _s.setScalar(Math.max(0.0001, g)))); this.glows.setColorAt(i, _c.set(HALO[v]!).multiplyScalar(Math.min(0.9, l * 0.5)));
    }
    this.lamps.instanceColor!.needsUpdate = this.glows.instanceColor!.needsUpdate = this.glows.instanceMatrix.needsUpdate = true;
    this.aura.scale.setScalar(1.75 + breath * 2); this.auraMat.opacity = 0.16 + this.awake * 0.24;

    // the bobble hangs from the cap and swings with it
    const vx = (b.position.x - this.lastX) / Math.max(dt, 0.004); this.lastX = b.position.x;
    this.pomV += (-(this.pomA + b.rotation.z) * 34 - this.pomV * 2.4 - vx * 5) * dt; this.pomA += this.pomV * dt; this.pom.rotation.z = Math.max(-1.1, Math.min(1.1, this.pomA)); this.pom.rotation.x = Math.sin(t * 1.35) * 0.05;

    b.updateMatrix();
    this.ribbons.forEach((r, i) => { r.update(dt, t, _w.set(...KNOTS[i]![0]).applyMatrix4(b.matrix), 1 + this.free); });
  }

  dispose(): void { this.group.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); }); }
}
const _c2 = new THREE.Color();
