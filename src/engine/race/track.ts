/**
 * What is on the road: little bolts to pick up, pads that push, ramps to fly from, things that roll across. A race
 * is a row of stretches between two questions: first something to do, then a quiet piece of road to read and think.
 */
import * as THREE from 'three';
import { Geo, rng } from '../kit/geo';
import { MAT } from '../kit/material';
import { TAU } from '../kit/math';
import { col, lighten, shade, type ColorLike } from '../kit/palette';
import { LANES, LAP, R, type Course } from './course';
import { roadBall } from './props';

export type ItemKind = 'bolt' | 'pad' | 'ramp' | 'ball';
export interface Item { kind: ItemKind; /** Units from the start line. */ s: number; u: number; h: number; got: boolean; /** Its own beat. */ p: number }
export interface Track { items: Item[]; gates: number[]; length: number }

/** Where the first question waits, how much road is left after the last one, and how long before the bubbles a question shows. */
const FIRST = 84, TAIL = 44;
export const ASK = 62;
/** How far a thing that rolls goes to each side. */
export const SWAY = 2;
/** Something that rolls: where it is sideways now. */
export const rolled = (q: Item, t: number): number => q.u + Math.sin(t * 1.25 + q.p) * SWAY;
/** The flight from a ramp at the usual pace: height after `d` units. */
export const FLY = { up: 5.3, g: 11 } as const;
const arc = (d: number): number => { const t = d / 10; return Math.max(0, FLY.up * t - 0.5 * FLY.g * t * t); };

export function layTrack(laps: number, gates: number, seed: number): Track {
  const r = rng(seed * 101 + 7), length = laps * LAP, items: Item[] = [], at: number[] = [];
  const add = (kind: ItemKind, s: number, u: number, h = 0): void => { items.push({ kind, s, u, h, got: false, p: r() * TAU }); };
  const lane = (not = -1): number => { let k = Math.floor(r() * 3); if (k === not) k = (k + 1 + Math.floor(r() * 2)) % 3; return k; };
  const line = (s: number, k: number, n: number): void => { for (let i = 0; i < n; i++) add('bolt', s + i * 1.9, LANES[k]!); };
  const jump = (s: number, k: number): void => { add('ramp', s, LANES[k]!); for (let i = 0; i < 5; i++) { const d = 2.4 + i * 1.55; add('bolt', s + d, LANES[k]!, arc(d - 1) + 0.15); } };
  /** Something to do, `s` … s + 34. */
  const FUN: ((s: number) => void)[] = [
    s => { const a = lane(), b = lane(a); jump(s, a); jump(s + 17, b); },
    s => { for (let i = 0; i < 3; i++) { add('ball', s + i * 9, 0); } for (let i = 0; i < 9; i++) add('bolt', s + 2.5 + i * 2.6, Math.sin(i * 0.8) * 1.8); },
    s => { const a = lane(), b = lane(a); add('pad', s, LANES[a]!); line(s + 4, a, 4); add('pad', s + 16, LANES[b]!); line(s + 20, b, 5); },
    s => { for (let i = 0; i < 14; i++) add('bolt', s + i * 2, Math.sin(i * 0.52) * 1.9); },
    s => { const a = lane(), b = lane(a); add('ball', s, 0); line(s + 3, b, 3); jump(s + 13, a); add('ball', s + 28, 0); },
  ];
  const gap = gates > 1 ? (length - FIRST - TAIL) / (gates - 1) : 0;
  for (let i = 0; i < gates; i++) at.push(FIRST + i * gap);
  line(12, 1, 5); add('pad', 26, LANES[lane()]!);
  let turn = Math.floor(r() * FUN.length), last = 1;
  at.forEach((g, i) => {
    const next = at[i + 1] ?? length - 8;
    if (next - g > 40) { FUN[turn % FUN.length]!(g + 8); turn += 1 + Math.floor(r() * 2); }
    // quiet road: only bolts, on any lane (they never say which bubble is the good one)
    for (let s = g + 48; s < next - 16; s += 14) { last = lane(last); line(s, last, 4); }
  });
  for (const u of LANES) add('pad', length - 27, u); // the last push
  items.sort((a, b) => a.s - b.s);
  return { items, gates: at, length };
}

// ───────────────────────── their shapes ─────────────────────────

const bolt = (): Geo => new Geo().extrude([[-0.03, 0.3], [0.17, 0.3], [0.07, 0.06], [0.21, 0.06], [-0.1, -0.34], [-0.02, -0.05], [-0.17, -0.05]], 0.09, { c: { y: ['#FFAE2E', '#FFF2A6'] }, glow: 0.75 }, 0.025, 1);

const PAD_A = col('#2E9FC4'), PAD_B = col('#7FE0E6');
/** Three arrows on a plate: they light up one after the other (the shader's own sway does not reach here: the scene moves a light band). */
function pad(): Geo {
  const g = new Geo();
  g.box(1.62, 0.05, 2.5, { at: [0, 0.025, 0], c: { fn: p => PAD_A.clone().lerp(PAD_B, p.z / 2.5 + 0.5) } }, 0.02);
  for (let i = 0; i < 3; i++) {
    const z = -0.72 + i * 0.72;
    g.extrude([[-0.6, -0.26], [0, 0.18], [0.6, -0.26], [0.6, 0.02], [0, 0.46], [-0.6, 0.02]], 0.03, { at: [0, 0.066, z], rot: [Math.PI / 2, 0, Math.PI], s: [1, -1, 1], c: '#FFFFFF', glow: 1.1 }, 0, 1);
  }
  return g;
}

function ramp(): Geo {
  const g = new Geo(), H = 0.72, L = 2.1, W = 1.64, side: [number, number][] = [[-L / 2, 0], [L / 2, 0], [L / 2, H], [L / 2 - 0.12, H]];
  // the slope goes up toward +z; its painted planks are boxes laid on it
  g.extrude(side, W, { at: [0, 0, 0], rot: [0, -Math.PI / 2, 0], c: { y: ['#C98F78', '#F0C08E'] } }, 0, 1);
  const n = 6, a = Math.atan2(H, L - 0.12);
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n, z = -L / 2 + k * (L - 0.12), y = k * H;
    g.box(W + 0.06, 0.07, (L / n) * 1.0, { at: [0, y + 0.035, z], rot: [-a, 0, 0], c: i % 2 ? '#FF9CB4' : '#FFF6E4' }, 0.015);
  }
  for (const s of [-1, 1]) g.capsule(0.05, L * 1.02, { at: [s * (W / 2 + 0.03), H / 2 + 0.09, 0], rot: [Math.PI / 2 - a, 0, 0], c: '#FFD166' }, 8);
  return g;
}

/** The arch over the start line: two striped posts, a banner with flags, balloons and a star. */
export function arch(a: ColorLike, b: ColorLike): Geo {
  const g = new Geo(), X = 3.75, H = 3.7, ca = col(a), white = col('#FFFDF6');
  for (const s of [-1, 1]) {
    g.turned([[0.24, 0], [0.22, H / 2], [0.2, H]], { at: [s * X, 0, 0], c: { fn: p => ((((p.y * 1.6 + Math.atan2(p.x, p.z) / TAU) % 1) + 1) % 1 > 0.5 ? ca : white) } }, 22, 24);
    g.turned([[0.46, 0], [0.46, 0.16], [0.3, 0.3], [0.24, 0.34]], { at: [s * X, 0, 0], c: { y: [shade(b, 0.1), lighten(b, 0.15)] } }, 18, 2);
    g.ball(0.3, { at: [s * X, H + 0.12, 0], c: { y: [shade(b, 0.08), lighten(b, 0.2)] } }, 14);
    for (const [dx, dy, c] of [[0.36, 0.62, '#FF9CC0'], [-0.3, 0.78, '#7FCBEA'], [0.05, 1.12, '#FFE27A']] as const) {
      g.ball(0.27, { at: [s * X + dx, H + dy, 0], s: [1, 1.15, 1], c: { y: [shade(c, 0.1), lighten(c, 0.3)] }, sway: 0.25 }, 14);
      g.tube([[s * X, H + 0.2, 0], [s * X + dx * 0.6, H + dy * 0.55, 0], [s * X + dx, H + dy - 0.3, 0]], 0.012, { c: '#FFFDF6' }, 6, 4);
    }
  }
  g.box(X * 2 - 0.4, 0.98, 0.14, { at: [0, H - 0.42, 0], c: { y: [shade(b, 0.05), lighten(b, 0.12)] } }, 0.1);
  g.box(X * 2 - 0.4, 0.1, 0.2, { at: [0, H + 0.1, 0], c: '#FFFDF6' }, 0.04).box(X * 2 - 0.4, 0.1, 0.2, { at: [0, H - 0.94, 0], c: '#FFFDF6' }, 0.04);
  g.star(0.44, 0.16, { at: [0, H + 0.52, 0], c: { y: ['#F7B94C', '#FFF0A6'] }, glow: 0.4 });
  // a row of little flags under it
  const cs = ['#FF9CB4', '#FFE27A', '#8FD8F0', '#B7E394', '#C9B4F4'];
  for (let i = 0; i < 13; i++) g.extrude([[-0.22, 0], [0.22, 0], [0, -0.36]], 0.02, { at: [-3 + i * 0.5, H - 0.99, 0], c: cs[i % 5]!, sway: 0.5 }, 0, 1);
  return g;
}

/** The word on the banner. */
export function word(text: string, font: string): THREE.Mesh {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 160;
  const x = c.getContext('2d');
  if (x) {
    x.font = `800 128px ${font}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineJoin = 'round'; x.lineWidth = 22; x.strokeStyle = 'rgba(74,59,92,0.35)'; x.strokeText(text, 512, 88);
    x.fillStyle = '#FFFDF6'; x.fillText(text, 512, 84);
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(5.9, 5.9 * (160 / 1024)), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  m.renderOrder = 2;
  return m;
}

const CAP: Record<ItemKind, number> = { bolt: 48, pad: 9, ramp: 5, ball: 6 };
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _e = new THREE.Euler();

/** Draws the things of a track that are near. Lives in the ball. */
export class Things {
  readonly group = new THREE.Group();
  private sets = {} as Record<ItemKind, THREE.InstancedMesh>;
  private lo = 0;

  constructor(private course: Course, private track: Track, ball: string) {
    const make = (k: ItemKind, g: Geo): void => {
      const m = new THREE.InstancedMesh(g.build(), k === 'bolt' ? MAT.soft : MAT.solid, CAP[k]);
      m.frustumCulled = false; m.castShadow = k !== 'pad'; m.receiveShadow = k !== 'bolt'; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.sets[k] = m; this.group.add(m);
    };
    make('bolt', bolt()); make('pad', pad()); make('ramp', ramp()); make('ball', roadBall(ball));
  }

  /** `s` = how far the player has gone. */
  update(t: number, s: number): void {
    const { items } = this.track, C = this.course, n: Record<ItemKind, number> = { bolt: 0, pad: 0, ramp: 0, ball: 0 };
    while (this.lo < items.length && items[this.lo]!.s < s - 9) this.lo++;
    for (let i = this.lo; i < items.length; i++) {
      const q = items[i]!;
      if (q.s > s + 44) break;
      if (q.got && q.kind === 'bolt') continue;
      if (n[q.kind] >= CAP[q.kind]) continue;
      const th = q.s / R, roll = q.kind === 'ball', u = roll ? rolled(q, t) : q.u, side = C.mid(th) + u;
      const h = q.kind === 'bolt' ? q.h + 0.58 + Math.sin(t * 3 + q.s * 0.7) * 0.06 : q.h;
      C.at(th, side, C.road(th) + h, _v); C.stand(th, side, q.kind === 'bolt' ? 0 : Math.atan(C.turn(th)), q.kind === 'bolt' ? 0 : Math.atan(C.climb(th)), _q);
      let k = 1;
      if (q.kind === 'bolt') { _q.multiply(_q2.setFromEuler(_e.set(0, t * 2.6 + q.s * 0.5, -0.12))); k = Math.min(1, Math.max(0.01, (s + 44 - q.s) / 6)) * 1.12; }
      if (roll) { k = 1.22; _q2.setFromEuler(_e.set(0, 0, -u / 0.55)); _v.addScaledVector(C.up(th, side, _s), 0.45 * k); _q.multiply(_q2); _s.set(0, -0.45 * k, 0).applyQuaternion(_q); _v.add(_s); }
      _m.compose(_v, _q, _s.setScalar(k));
      this.sets[q.kind].setMatrixAt(n[q.kind]++, _m);
    }
    for (const k of Object.keys(this.sets) as ItemKind[]) { const m = this.sets[k]; m.count = n[k]; m.visible = n[k] > 0; m.instanceMatrix.needsUpdate = true; }
  }

  dispose(): void { for (const m of Object.values(this.sets)) { m.geometry.dispose(); m.dispose(); } this.group.parent?.remove(this.group); }
}
