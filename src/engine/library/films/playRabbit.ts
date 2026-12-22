/** Cuadritos, the rabbit of squares: how it stands, jumps, flies away and is built; the strip of drawings, the button and the game it lives in. */
import type * as THREE from 'three';
import type { Geo } from '../../kit/geo';
import { clamp01, hash01, lerp, smoothstep } from '../../kit/math';
import { PAPER, WHITE, type PaperThing, type PropState } from '../paperKit';
import { LIT } from '../lunaria/kit';
import { since } from './lifeKit';
import { CLOUD, POSES, RABBIT, SKYINK, SMALL_CLOUD, STAR, eyesOf, hand, mosaic, rabbit, type Pose } from './playKit';

type Part = PaperThing['parts'][number];
/** The five poses, one part each, in the order of `POSES`; `if` says when they are needed. */
const poses = (c: number, d: number, when: (p: Pose, o: PropState) => boolean = () => true): Part[] =>
  POSES.map(p => ({ mat: PAPER, build: (g: Geo, _c?: string, o: PropState = {}): void => { if (when(p, o)) mosaic(g, rabbit(p), RABBIT, { c, d, edge: c * 0.28 }); } }));
/** Shows one pose of those that start at part `i`, moved to (x, y); `k` squashes it. */
function show(parts: THREE.Object3D[], i: number, pose: Pose, x = 0, y = 0, turn = 0, k = 1, look = 1): void {
  POSES.forEach((p, j) => { const q = parts[i + j]!; q.visible = p === pose; q.position.set(x, y, q.position.z); q.rotation.z = turn; q.scale.set(look * (2 - k), k, 1); });
}
/** One jump, `u` 0 … 1: what the body does and how high it is (0 … 1). */
export function leap(u: number): { pose: Pose; y: number; k: number } {
  if (u < 0.16) return { pose: 'crouch', y: 0, k: 1 - 0.08 * Math.sin((u / 0.16) * Math.PI) };
  if (u < 0.86) { const v = (u - 0.16) / 0.7; return { pose: v < 0.52 ? 'jump' : 'fall', y: 4 * v * (1 - v), k: 1 }; }
  return { pose: 'crouch', y: 0, k: 1 - 0.1 * (1 - (u - 0.86) / 0.14) };
}

const C = 0.05, GROUPS = 9;
/** Which of the groups a square falls with: from the feet up, a little mixed. */
const groupOf = (x: number, row: number, rows: number): number => Math.min(GROUPS - 1, Math.max(0, Math.floor(((rows - 1 - row) / rows + (hash01(x * 3.7 + row * 9.1) - 0.5) * 0.16) * GROUPS)));
/** Cuadritos. `with`: { pose }, { act: 'jump' } = jumps again and again, { act: 'fly' } = goes up among the clouds and does not come down, { build } = it is put together square by square. */
const pixelRabbit: PaperThing = {
  parts: [
    ...poses(C, 0.07, (p, o) => o.act === 'fly' ? false : o.act === 'jump' ? p !== 'run' : p === (o.pose ?? 'stand')),
    { build: (g, _c, o = {}) => { if (o.act) return; const e = eyesOf((o.pose ?? 'stand') as Pose); for (const x of e.xs) { g.box(C, C * 2, 0.004, { at: [x * C, (e.y - 0.5) * C + C * 0.5, 0.074], c: RABBIT.c! }, 0); g.box(C * 1.2, C * 0.36, 0.004, { at: [x * C, (e.y - 0.5) * C, 0.077], c: RABBIT.k! }, 0); } }, mat: PAPER },
    // the board of squares behind it, and its squares in groups that fall one after another
    { build: (g, _c, o = {}) => { if (!o.build) return; const P = rabbit('stand'), w = P[0]!.length + 2, h = P.length + 1; g.box(w * C + 0.05, h * C + 0.05, 0.02, { at: [0, (h * C) / 2, -0.06], c: WHITE }, 0); g.box(w * C, h * C, 0.02, { at: [0, (h * C) / 2, -0.052], c: '#5E54B0' }, 0); for (let i = 1; i < w; i++) g.box(0.005, h * C, 0.004, { at: [(i - w / 2) * C, (h * C) / 2, -0.04], c: '#8A80DC' }, 0); for (let i = 1; i < h; i++) g.box(w * C, 0.005, 0.004, { at: [0, i * C, -0.04], c: '#8A80DC' }, 0); }, mat: PAPER },
    ...Array.from({ length: GROUPS }, (_, k): Part => ({ mat: PAPER, build: (g, _c, o = {}) => { if (!o.build) return; const P = rabbit('stand'); mosaic(g, P.map((r, y) => [...r].map((a, x) => (groupOf(x, y, P.length) === k ? a : '.')).join('')), RABBIT, { c: C, d: 0.05 }); } })),
    // flying away: it, and the clouds that stay behind
    { build: (g, _c, o = {}) => { if (o.act === 'fly') mosaic(g, rabbit('fall', 'wow'), RABBIT, { c: C, y: -0.5, d: 0.07, edge: C * 0.28 }); }, mat: PAPER },
    ...[0, 1, 2].map((k): Part => ({ mat: PAPER, build: (g, _c, o = {}) => { if (o.act === 'fly') mosaic(g, k ? SMALL_CLOUD : CLOUD, SKYINK, { c: k ? 0.034 : 0.036, d: 0.03, edge: 0.012 }); } })),
    { build: (g, _c, o = {}) => { if (o.act === 'fly') for (const [x, y, h] of [[-0.5, -0.2, 0.26], [-0.32, -0.55, 0.2], [0.34, -0.5, 0.26], [0.52, -0.12, 0.2], [0, -0.72, 0.2]] as const) for (let i = 0; i < 4; i++) g.box(0.03, h * 0.2, 0.01, { at: [x, y - i * h * 0.3, -0.05], c: i ? '#D6E2FF' : '#FFFFFF' }, 0); }, mat: LIT },
  ],
  move: (parts, t, o) => {
    const T = since(parts, t), lid = parts[5]!, B = 7, F = B + GROUPS;
    lid.visible = !o.act && t % 3.4 < 0.13;
    if (o.act === 'jump') { const u = (t % 1.9) / 1.35, l = leap(Math.min(1, u)); show(parts, 0, u > 1 ? 'stand' : l.pose, 0, l.y * 0.62, 0, l.k); return; }
    if (o.act === 'fly') {
      const y = 0.85 + 0.1 * Math.sin(t * 1.3), up = smoothstep(0, 1.1, T);
      parts[F]!.position.set(0.05 * Math.sin(t * 0.9), lerp(0.5, y, up), 0.1); parts[F]!.rotation.z = 0.55 * Math.sin(t * 1.1);
      for (let k = 0; k < 3; k++) { const v = (t * (0.32 + k * 0.05) + k * 0.37) % 1, q = parts[F + 1 + k]!; q.position.set([-0.62, 0.66, -0.3][k]!, lerp(2.0, -0.05, v), [-0.14, -0.2, -0.16][k]!); q.scale.setScalar(smoothstep(0, 0.12, v) * smoothstep(1, 0.88, v) + 0.001); }
      parts[F + 4]!.position.set(0, lerp(0.5, y, up), 0); parts[F + 4]!.scale.y = 0.8 + 0.3 * Math.abs(Math.sin(t * 9));
      return;
    }
    if (o.build) {
      const all = T > 0.4 + GROUPS * 0.34 + 0.5; parts[0]!.visible = all; if (!all) lid.visible = false;
      for (let k = 0; k < GROUPS; k++) { const v = clamp01((T - 0.4 - k * 0.34) / 0.45), q = parts[B + k]!; q.visible = v > 0 && !all; q.position.set(0, (1 - v * v) * 0.9, 0.01); }
      parts[0]!.scale.y = 1 + 0.05 * Math.max(0, Math.sin((T - 4) * 9)) * smoothstep(5.2, 4, T); return;
    }
    parts[POSES.indexOf((o.pose ?? 'stand') as Pose)]!.scale.y = 1 + 0.012 * Math.sin(t * 2.6);
  },
};

/** Six drawings of one jump and, over them, the same rabbit: first slowly, one by one, then so quickly that it really jumps. */
const FRAMES: readonly { pose: Pose; y: number }[] = [{ pose: 'stand', y: 0 }, { pose: 'crouch', y: 0 }, { pose: 'jump', y: 0.2 }, { pose: 'jump', y: 0.36 }, { pose: 'fall', y: 0.22 }, { pose: 'crouch', y: 0 }];
const FW = 0.265;
const strip6: PaperThing = {
  parts: [
    { build: g => {
      const W = FW * 6 + 0.06, H = 0.44; g.box(W + 0.04, H + 0.04, 0.016, { at: [0, 0.24, -0.02], c: WHITE }, 0); g.box(W, H, 0.02, { at: [0, 0.24, -0.008], c: '#4A3F86' }, 0);
      for (let i = 0; i < 26; i++) for (const y of [0.045, 0.435]) g.box(0.03, 0.022, 0.003, { at: [(i - 12.5) * 0.063, y, 0.004], c: '#CFC6FF' }, 0);
      FRAMES.forEach((q, i) => { const x = (i - 2.5) * FW; g.box(FW - 0.025, 0.33, 0.003, { at: [x, 0.24, 0.004], c: '#E9F6FF' }, 0); g.box(FW - 0.025, 0.05, 0.003, { at: [x, 0.1, 0.006], c: '#74E6B2' }, 0); mosaic(g, rabbit(q.pose), RABBIT, { c: 0.0082, x, y: 0.115 + q.y * 0.26, z: 0.009 }); });
    }, mat: PAPER },
    { build: g => { const w = FW, h = 0.37, e = 0.018; for (const s of [-1, 1]) { g.box(e, h + e, 0.02, { at: [s * w * 0.5, 0, 0], c: '#FFD23C' }, 0); g.box(w + e, e, 0.02, { at: [0, s * h * 0.5, 0], c: '#FFD23C' }, 0); } }, mat: LIT, at: [0, 0.24, 0.02] },
    { build: g => { g.box(0.72, 0.045, 0.1, { at: [0, 0.515, -0.02], c: '#35BE96' }, 0); g.box(0.72, 0.02, 0.102, { at: [0, 0.535, -0.02], c: '#8FF0B4' }, 0); }, mat: PAPER },
    ...poses(0.034, 0.04, p => p !== 'run'),
  ],
  move: (parts, t) => {
    const T = since(parts, t) % 10, slow = 3.9, f = T < slow ? Math.floor(T / 0.65) : 6 + Math.floor((T - slow) * lerp(5, 11, smoothstep(0, 1.6, T - slow))), i = ((f % 6) + 6) % 6, q = FRAMES[i]!, quick = T > slow + 1.2;
    parts[1]!.position.x = (i - 2.5) * FW;
    if (quick) { const l = leap(((T - slow) * 0.95) % 1); show(parts, 3, l.pose, 0, 0.55 + l.y * 0.4, 0, l.k); } else show(parts, 3, q.pose, 0, 0.55 + q.y);
  },
};

/** A big button that presses itself, and the rabbit that jumps when it does… and stays up there. */
const bigButton: PaperThing = {
  parts: [
    { build: g => { g.cyl(0.42, 0.46, 0.14, { at: [-0.44, 0.07, 0.06], c: { y: ['#4A3F86', '#7464C8'] } }, 32); g.cyl(0.36, 0.36, 0.02, { at: [-0.44, 0.15, 0.06], c: '#33264F' }, 30); mosaic(g, ['gggggggggggg', 'HHHHIHHHHHIH', 'HIHHHHHHIHHH', 'HHHHHIHHHHHH'], { g: '#8FF0B4', H: '#35BE96', I: '#2AA68E' }, { c: 0.055, x: 0.46, d: 0.2, z: -0.1, edge: 0.012 }); }, mat: PAPER },
    { build: g => { g.turned([[0, 0], [0.33, 0], [0.335, 0.08], [0.29, 0.15], [0.16, 0.19], [0, 0.2]], { c: { y: ['#D63A5E', '#FF7C94'] } }, 30, 4); g.ball(1, { at: [-0.1, 0.165, 0.12], rot: [0.5, 0, 0.3], s: [0.09, 0.02, 0.04], c: '#FFD0DA' }, 10); }, mat: PAPER, at: [-0.44, 0.15, 0.06] },
    { build: g => { for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; g.box(0.05, 0.05, 0.02, { at: [Math.cos(a) * 0.5, Math.sin(a) * 0.22, 0], c: i % 2 ? '#FFD23C' : '#FFFFFF' }, 0); } }, mat: LIT, at: [-0.44, 0.24, 0.08] },
    ...poses(0.036, 0.05, p => p !== 'run'),
    { build: g => hand(g, 0, 0, 0, 0.8), mat: PAPER },
  ],
  move: (parts, t) => {
    const T = since(parts, t) % 8, near = smoothstep(0.5, 1.4, T), press = smoothstep(1.4, 1.6, T) * (1 - smoothstep(2.1, 2.4, T)), away = smoothstep(2.3, 3, T);
    parts[1]!.scale.y = 1 - 0.55 * press; parts[8]!.position.set(-0.44 + away * 0.1, 0.36 + (1 - near) * 0.5 - press * 0.09 + away * 0.45, 0.16); parts[8]!.scale.setScalar(Math.max(0.001, near * (1 - away)));
    const u = clamp01((T - 1.55) / 0.8); parts[2]!.scale.setScalar(u > 0 && u < 1 ? 0.6 + u * 0.8 : 0.001); parts[2]!.visible = u > 0 && u < 1;
    const v = T - 1.75; if (v < 0) show(parts, 3, 'stand', 0.46, 0.22); else if (v < 0.25) show(parts, 3, 'crouch', 0.46, 0.22); else { const up = 1 - Math.exp(-(v - 0.25) * 2.4); show(parts, 3, v < 1.3 ? 'jump' : 'fall', 0.46, 0.22 + up * 0.78 + 0.02 * Math.sin(t * 3)); }
  },
};

const SPOT: readonly [number, number][] = [[-0.62, 0.06], [0, 0.26], [0.62, 0.06]];
/** The game when it works: from cloud to cloud, down and up again, and a star over each gap. */
const cloudRun: PaperThing = {
  parts: [
    ...poses(0.025, 0.04, p => p !== 'run'),
    ...SPOT.map(([x, y]): Part => ({ mat: PAPER, at: [x, y, -0.02], build: g => mosaic(g, CLOUD, SKYINK, { c: 0.031, d: 0.05, edge: 0.011 }) })),
    ...[0, 1].map((): Part => ({ mat: LIT, build: g => mosaic(g, STAR, { ...SKYINK, y: '#FFC92E' }, { c: 0.03, d: 0.03, edge: 0.009 }) })),
  ],
  move: (parts, t) => {
    const one = 1.25, T = since(parts, t), n = Math.floor(T / one), u = (T / one) % 1, way = [0, 1, 2, 1], a = way[n % 4]!, b = way[(n + 1) % 4]!, l = leap(u), v = clamp01((u - 0.16) / 0.7), look = b > a ? 1 : -1;
    const top = (i: number): number => SPOT[i]![1] + 0.165; show(parts, 0, l.pose, lerp(SPOT[a]![0], SPOT[b]![0], v), lerp(top(a), top(b), v) + l.y * 0.27, 0, l.k, look);
    SPOT.forEach(([, y], i) => { parts[5 + i]!.position.y = y + 0.012 * Math.sin(t * 1.4 + i * 2) - (i === b && u > 0.84 ? 0.03 * Math.sin(((u - 0.84) / 0.16) * Math.PI) : 0); });
    for (const i of [0, 1]) { const mine = Math.min(a, b) === i, got = mine ? smoothstep(0.42, 0.6, u) : 0, q = parts[8 + i]!; q.position.set(i ? 0.3 : -0.3, 0.76 + 0.02 * Math.sin(t * 2.4 + i) + got * 0.3, 0); q.scale.set(1 - got, 1 - got, 1); q.visible = got < 0.98; }
  },
};

export const RABBIT_PROPS: Record<string, PaperThing> = { pixel_rabbit: pixelRabbit, flip_strip: strip6, big_button: bigButton, cloud_run: cloudRun };
