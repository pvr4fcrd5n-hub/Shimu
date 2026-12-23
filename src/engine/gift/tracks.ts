/**
 * Regalo sorpresa: what whoever left a present at the door left behind. Santa came with his sleigh (its two
 * lines, small hooves, big boots, all of them of snow) and ate the cookie. The Kings came with their camels
 * (golden steps that end in stars) and there are two little shoes with hay, as on every sixth of January.
 *
 * Everything is one mesh for each door, laid on the ground of the island. Places are from the middle of the
 * house, x towards the window (a mirrored house mirrors them), z towards the south.
 */
import * as THREE from 'three';
import type { DoorMark } from '../api';
import { Geo, rng, type Paint, type V3 } from '../kit/geo';
import { MAT, softMaterial } from '../kit/material';
import { TAU } from '../kit/math';
import { col, darken, lighten } from '../kit/palette';

/** The ground under a house: how high it is, and whether something can be left there. */
export interface Ground { x: number; z: number; /** 1, or -1 in a mirrored house. */ m: number; height(x: number, z: number): number; free(x: number, z: number): boolean }

type P2 = [number, number];
const SNOW: Paint = { y: ['#C4D8F4', '#FFFFFF'] }, GOLD: Paint = { y: ['#E9A53A', '#FFE58F'] };
/** The tracks shine a little at night: they are not of this island. */
const MAT_TRACK = softMaterial({ wrap: 0.5, rim: 0.6, selfGlow: 0.16 });

/** A round shape with `n` corners; `sq` above 2 makes it squarer. */
const oval = (rx: number, ry: number, n = 12, at: P2 = [0, 0], turn = 0, sq = 2): P2[] => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * TAU, c = Math.cos(a), s = Math.sin(a), k = Math.pow(Math.pow(Math.abs(c), sq) + Math.pow(Math.abs(s), sq), -1 / sq), x = c * k * rx, y = s * k * ry;
  return [at[0] + x * Math.cos(turn) - y * Math.sin(turn), at[1] + x * Math.sin(turn) + y * Math.cos(turn)] as P2;
});
/** The sole of a boot, its toe towards +y: the front, and the heel apart. */
const SOLE: P2[] = [[-0.05, -0.045], [-0.066, 0.02], [-0.07, 0.085], [-0.05, 0.14], [0, 0.16], [0.05, 0.14], [0.07, 0.085], [0.066, 0.02], [0.05, -0.045], [0, -0.055]];

/** The pad of a camel's foot, wide and round. */
const PAD = oval(0.084, 0.07, 14, [0, -0.024], 0, 2.2);

const LAID = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2), UP = new THREE.Vector3(0, 1, 0);

/** Lays flat shapes on the ground, one after another, in one geometry. */
class Tracks {
  readonly g = new Geo();
  constructor(private ground: Ground, private thick: number) {}

  /** Is there ground there for a step? */
  ok(x: number, z: number): boolean { const { ground: q } = this, wx = q.x + x * q.m, wz = q.z + z; return q.free(wx, wz) && q.height(wx, wz) > 0.12; }

  /** A shape drawn looking to +y, laid at (x, z) looking along `a` (0 = to the south, π/2 = towards the window). */
  lay(outline: P2[], x: number, z: number, a: number, c: Paint, size = 1): void {
    const { ground: q } = this, wx = q.x + x * q.m, wz = q.z + z;
    this.g.extrude(outline.map(p => [p[0] * size, p[1] * size] as P2), this.thick, {
      at: [wx, q.height(wx, wz) + this.thick * 0.3, wz], q: new THREE.Quaternion().setFromAxisAngle(UP, a * q.m + Math.PI).multiply(LAID), c, glow: 0.12,
    }, 0.007, 3);
  }

  star(x: number, z: number, r: number, turn: number, c: Paint): void {
    const { ground: q } = this, wx = q.x + x * q.m, wz = q.z + z;
    this.g.star(r, this.thick, { at: [wx, q.height(wx, wz) + this.thick * 0.35, wz], q: new THREE.Quaternion().setFromAxisAngle(UP, turn).multiply(LAID), c, glow: 0.4 }, 5, 0.52, 0.2);
  }

  crumb(x: number, z: number, r: number, c: Paint): void {
    const { ground: q } = this, wx = q.x + x * q.m, wz = q.z + z;
    this.g.ball(r, { at: [wx, q.height(wx, wz) + r * 0.1, wz], s: [1, 0.55, 1], c, glow: 0.12 }, 6);
  }

  /** A long line on the ground, thin at both ends. */
  line(pts: P2[], r: number, c: Paint): void {
    const { ground: q } = this, n = 26, curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], 0, p[1]))), v = new THREE.Vector3(), path: V3[] = [];
    for (let i = 0; i <= n; i++) { curve.getPoint(i / n, v); const wx = q.x + v.x * q.m, wz = q.z + v.z; path.push([wx, q.height(wx, wz) - r * 0.45, wz]); }
    this.g.taper(path, t => r * Math.min(1, Math.sin(Math.PI * Math.min(1, Math.max(0, t))) * 2.6 + 0.06), { c, glow: 0.12 }, 44, 6);
  }

  mesh(): THREE.Mesh { const m = new THREE.Mesh(this.g.build(), MAT_TRACK); m.receiveShadow = true; m.matrixAutoUpdate = false; return m; }
}

/** Where glints jump now and then (world places). */
export interface Left { group: THREE.Group; glints: V3[]; colors: [string, string]; /** What was left beside the door: it hops when it is touched. */ treat: THREE.Object3D; dispose(): void }

function santa(t: Tracks): P2[] {
  const rnd = rng(24), spots: P2[] = [];
  // the sleigh came down on one side and went up on the other
  const way = (x: number): number => 3.5 + Math.sin(x * 0.62) * 0.12;
  for (const side of [-0.33, 0.33]) t.line(Array.from({ length: 7 }, (_, i) => { const x = -2.35 + i * 0.8; return [x, way(x) + side] as P2; }), 0.05, SNOW);
  // the hooves, two by two, further apart as they run
  for (let k = 0, x = -2.2; x < 3.25; k++) {
    for (const [side, late] of [[-0.14, 0], [0.14, 0.15]] as const) {
      const hx = x + late, hz = way(hx) + side + (rnd() - 0.5) * 0.03, fly = Math.max(0, hx - 2.2), size = 1 - fly * 0.42;
      if (!t.ok(hx, hz) || size < 0.4) continue;
      for (const q of [-1, 1]) t.lay(oval(0.02, 0.052, 9, [q * 0.026, 0], q * -0.22), hx, hz, Math.PI / 2 - 0.05, SNOW, size * 1.4);
      if (k % 3 === 0) spots.push([hx, hz]);
    }
    x += 0.3 + Math.max(0, x) * 0.075;
  }
  // the boots: out of the sleigh, to look at the door, to the presents, and back
  const walk: P2[] = [[-1.5, 3.04], [-1.2, 2.76], [-0.86, 2.54], [-0.48, 2.46], [-0.1, 2.52], [0.3, 2.62], [0.7, 2.6], [1.08, 2.62], [1.38, 2.82], [1.5, 3.1]];
  walk.forEach((p, i) => {
    const n = walk[Math.min(walk.length - 1, i + 1)]!, l = walk[Math.max(0, i - 1)]!, a = Math.atan2(n[0] - l[0], n[1] - l[1]), side = (i % 2 ? 1 : -1) * 0.1, x = p[0] + Math.cos(a) * side, z = p[1] - Math.sin(a) * side;
    if (!t.ok(x, z)) return;
    t.lay(SOLE, x, z, a, SNOW, 1.36);
    t.lay(oval(0.05, 0.042, 10), x - Math.sin(a) * 0.158, z - Math.cos(a) * 0.158, a, SNOW, 1.36);
    if (i % 2) spots.push([x, z]);
  });
  // the snow that it shook off when it landed, and as it left
  for (let i = 0; i < 46; i++) { const x = i < 16 ? -2.4 + rnd() * 0.9 : -2.2 + rnd() * 4.9, z = way(x) + (rnd() - 0.5) * (i < 16 ? 1.0 : 1.25); if (t.ok(x, z)) t.crumb(x, z, (i < 16 ? 0.024 : 0.013) + rnd() * 0.03, SNOW); }
  return spots;
}

function kings(t: Tracks): P2[] {
  const rnd = rng(6), spots: P2[] = [];
  // three camels in a row, each with its own step, that walk up into the sky
  for (let c = 0; c < 3; c++) {
    const lane = 2.94 + c * 0.5, from = [-2.35, -2.75, -2.5][c]!, leaves = [1.0, 1.5, 0.7][c]!, stride = [0.43, 0.47, 0.41][c]!;
    for (let k = 0; k < 13; k++) {
      const x = from + k * stride, side = (k % 2 ? 1 : -1) * 0.075, z = lane + Math.sin(x * 0.8 + c * 2.1) * 0.1 + side, up = Math.max(0, x - leaves);
      if (up > 1.75 || !t.ok(x, z)) continue;
      if (up > 0.62) { t.star(x, z, 0.082 - (up - 0.62) * 0.03, rnd() * TAU, GOLD); spots.push([x, z]); continue; }
      // a camel's foot: a wide soft pad and two round toes
      const size = (1 - up * 0.2) * 1.12, a = Math.PI / 2 + (rnd() - 0.5) * 0.22;
      t.lay(PAD, x, z, a, GOLD, size);
      for (const q of [-1, 1]) t.lay(oval(0.029, 0.034, 9, [q * 0.038, 0.088], q * -0.25), x, z, a, GOLD, size);
      if (k % 4 === c) spots.push([x, z]);
    }
  }
  // small stars that fell from the big one
  for (let i = 0; i < 15; i++) { const x = -2.4 + rnd() * 4.9, z = 2.68 + rnd() * 1.6; if (t.ok(x, z)) t.star(x, z, 0.024 + rnd() * 0.022, rnd() * TAU, GOLD); }
  for (let i = 0; i < 18; i++) { const x = -2.4 + rnd() * 4.9, z = 2.7 + rnd() * 1.5; if (t.ok(x, z)) t.crumb(x, z, 0.01 + rnd() * 0.012, GOLD); }
  return spots;
}

/** A plate with a bitten cookie and its crumbs, a glass with the last of the milk, and what the reindeer left of a carrot. */
function snack(): Geo {
  const g = new Geo(), dough = '#E3A866', rim = '#8FD6DA';
  g.lathe([[0, 0.012], [0.13, 0.012], [0.185, 0.042], [0.2, 0.05], [0.198, 0.06], [0.176, 0.054], [0.125, 0.028], [0, 0.026]], { c: '#FFFDF8' }, 28);
  g.ring(0.192, 0.0085, { at: [0, 0.056, 0], c: rim }, 28, 6);
  // the cookie, with three bites out of it
  const R = 0.09, bites = [-0.62, -0.02, 0.56].map(q => [Math.cos(q) * R * 0.98, Math.sin(q) * R * 0.98, 0.036] as const), edge = (a: number): number => bites.reduce((r, [x, y, b]) => {
    const along = Math.cos(a) * x + Math.sin(a) * y, off = b * b - (x * x + y * y - along * along);
    return off > 0 && along > 0 ? Math.min(r, along - Math.sqrt(off)) : r;
  }, R);
  g.extrude(Array.from({ length: 84 }, (_, i) => { const a = (i / 84) * TAU, r = edge(a); return [Math.cos(a) * r, Math.sin(a) * r] as P2; }), 0.034, { at: [-0.03, 0.05, 0.01], rot: [-Math.PI / 2, 0, 0], c: { y: [darken(dough, 0.16), lighten(dough, 0.1)] } }, 0.01, 4);
  for (const [x, z] of [[-0.09, 0.0], [-0.034, 0.05], [-0.075, 0.052], [-0.036, -0.004], [-0.066, -0.044], [-0.02, -0.05]] as const) g.ball(0.0135, { at: [x, 0.068, z], s: [1, 0.6, 1], c: '#6B4433' }, 9);
  for (const [x, z, r] of [[0.075, 0.03, 0.011], [0.098, -0.01, 0.008], [0.06, -0.035, 0.007], [0.088, 0.062, 0.007]] as const) g.ball(r, { at: [x, 0.036, z], c: dough }, 6);
  // the glass: a white moustache of milk is left
  const milk = col('#FFFFFF'), clear = col('#BFE3F2'), pale = col('#DDF2FA');
  g.lathe([[0, 0.004], [0.044, 0.004], [0.0475, 0.03], [0.0505, 0.072], [0.0508, 0.0735], [0.058, 0.17], [0.053, 0.17], [0.0465, 0.074], [0, 0.074]], { at: [0.27, 0, -0.06], c: { fn: (p, n) => (p.y < 0.0732 || (p.y < 0.076 && n.y > 0.5) ? milk : p.y > 0.165 ? pale : clear) } }, 24);
  g.ring(0.0515, 0.0045, { at: [0.27, 0.138, -0.06], c: '#FFFFFF' }, 20, 5);
  // what is left of a carrot: its fat end, with the leaves
  g.turned([[0.012, -0.03], [0.024, -0.026], [0.032, 0.012], [0.03, 0.03], [0.012, 0.042]], { at: [-0.265, 0.031, 0.1], rot: [0, 0.5, Math.PI / 2], c: { y: ['#FFC27E', '#F58B38'] } }, 14, 3);
  for (const q of [-1, 0, 1]) g.taper([[-0.3, 0.032, 0.12], [-0.335, 0.052 + (q ? 0 : 0.02), 0.138 + q * 0.018], [-0.385, 0.036 + (q ? 0 : 0.03), 0.166 + q * 0.045]], k => 0.0055 + Math.sin(k * Math.PI) * 0.007, { c: { y: ['#4FAE7B', '#8ADB94'] } }, 8, 6);
  return g;
}

/** Two little shoes, as they are left out for the Kings: hay for the camels in one, a star in the other. */
function shoes(): Geo {
  const g = new Geo(), leather = '#E8705C', sole = '#FFF1D6', hay = ['#EBD488', '#D6BC5C', '#F7EBB4', '#C9C878'], rnd = rng(9);
  for (const s of [-1, 1]) {
    const x = s * 0.092, turn = s * 0.16, one = new Geo();
    one.ball(0.075, { at: [0, 0.016, 0.02], s: [1, 0.24, 1.72], c: sole }, 20);
    one.ball(0.07, { at: [0, 0.05, 0.06], s: [0.98, 0.72, 1.08], c: { y: [darken(leather, 0.1), lighten(leather, 0.08)] } }, 20);
    one.lathe([[0.056, 0.02], [0.062, 0.05], [0.055, 0.1], [0.061, 0.125], [0.052, 0.128], [0.045, 0.1], [0.045, 0.05]], { at: [0, 0, -0.05], c: { y: [darken(leather, 0.1), lighten(leather, 0.06)] } }, 16);
    one.ring(0.0585, 0.0085, { at: [0, 0.126, -0.05], c: sole }, 16, 6);
    one.ball(0.011, { at: [0, 0.094, 0.018], c: sole }, 7);
    for (let i = 0; i < (s < 0 ? 34 : 22); i++) {
      const a = (i / 34) * TAU * 3 + rnd(), r = rnd() * 0.034, lean = 0.02 + rnd() * 0.085, h = 0.06 + rnd() * 0.075, at = (k: number, up: number): V3 => [Math.cos(a) * (r + k), 0.085 + up, -0.05 + Math.sin(a) * (r + k)];
      one.taper([at(0, 0), at(lean * 0.35, h * 0.72), at(lean * 0.8, h), at(lean * 1.35, h * (0.98 - lean * 3.2))], k => 0.0036 * (1 - k * 0.45), { c: hay[i % 4]! }, 6, 4);
    }
    if (s > 0) one.star(0.056, 0.026, { at: [0.006, 0.2, -0.046], rot: [-0.15, -0.2, 0.18], c: { y: ['#F5B93E', '#FFE68F'] }, glow: 0.5 });
    g.merge(one, { at: [x, 0, 0], rot: [0, turn, 0] });
  }
  for (let i = 0; i < 16; i++) { const a = rnd() * TAU, r = 0.16 + rnd() * 0.12; g.taper([[Math.cos(a) * r, 0.008, Math.sin(a) * r], [Math.cos(a) * r + (rnd() - 0.5) * 0.09, 0.012, Math.sin(a) * r + (rnd() - 0.5) * 0.09]], () => 0.0036, { c: hay[i % 4]! }, 2, 4); }
  return g;
}

/** Beside the door, on the other side of the presents. */
const TREAT: P2 = [-1.42, 2.06];

export function leave(mark: DoorMark, ground: Ground): Left {
  const t = new Tracks(ground, mark === 'santa' ? 0.026 : 0.022), spots = (mark === 'santa' ? santa : kings)(t), group = new THREE.Group(), tracks = t.mesh();
  const wx = ground.x + TREAT[0] * ground.m, wz = ground.z + TREAT[1], treat = new THREE.Mesh((mark === 'santa' ? snack() : shoes()).build(), MAT.soft);
  treat.position.set(wx, ground.height(wx, wz), wz); treat.rotation.y = 0.28 * ground.m; treat.scale.setScalar(1.35); treat.castShadow = treat.receiveShadow = true;
  group.add(tracks, treat);
  return {
    group, treat, colors: mark === 'santa' ? ['#FFFFFF', '#BFE3FF'] : ['#FFE27A', '#FFF6D0'],
    glints: spots.map(([x, z]) => { const gx = ground.x + x * ground.m, gz = ground.z + z; return [gx, ground.height(gx, gz) + 0.08, gz] as V3; }),
    dispose: () => { tracks.geometry.dispose(); treat.geometry.dispose(); },
  };
}

/** (the look-dev page shows them near) */
export const TREATS: Record<DoorMark, () => Geo> = { santa: snack, reyes: shoes };
