/**
 * Paper characters of the Cuentos de Lunaria. They are sad or lonely, never frightening: soft shapes, big
 * calm eyes, and one thing each that says who they are (a curl of light, wound thread, a mouth, a bell, buttons).
 */
import * as THREE from 'three';
import type { CutoutId } from '../../../data/stories/types';
import { Geo, starShape, withDetail, type Paint, type V3 } from '../../kit/geo';
import { TAU, clamp01, hash01, lerp, smoothstep } from '../../kit/math';
import { lighten, mix, shade, type ColorLike } from '../../kit/palette';
import { softMaterial } from '../../kit/material';
import { INK, TOY, type CutoutDef } from '../paperKit';

type LunariaCutoutId = Extract<CutoutId, 'spark' | 'spark_out' | 'weaver' | 'swallower' | 'echo' | 'pillow'>;

/** Lit from inside, like a lamp behind paper. */
const EMBER = softMaterial({ wrap: 0.75, rim: 0.9, selfGlow: 0.4 });

// ───────────────────────────── shapes ─────────────────────────────

/** A closed skin of (n + 1) × (m + 1) points: `f(u, v)` with u round it (it closes) and v from one pole to the other. */
function skin(g: Geo, n: number, m: number, f: (u: number, v: number) => V3, c: Paint, glow = 0): void {
  const pos: number[] = [], idx: number[] = [], w = n;
  for (let j = 0; j <= m; j++) for (let i = 0; i < n; i++) pos.push(...f(i / n, j / m));
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const a = j * w + i, b = j * w + ((i + 1) % n), d = a + w, e = b + w;
    idx.push(a, d, b, b, d, e);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  g.add(geo, { c, ...(glow ? { glow } : {}) });
}

// ───────────────────────────── Chispa ─────────────────────────────

/** A star like fresh bread: five fat round tips. `tired` = 0 … 1, how much the tips hang. */
function bunStar(g: Geo, c: string, tired: number, glow: number): void {
  const Y = 0.47, R = 0.47, T = 0.235;
  const out = (a: number): number => { const k = 0.5 + 0.5 * Math.cos(5 * (a - Math.PI / 2)); return R * (0.63 + 0.37 * Math.pow(k, 0.85)); };
  const mid = lighten(c, 0.2), crust = mix(c, '#F4803C', 0.62);
  const pale = lighten(c, 0.3), dim = mix(c, '#8E88A6', 0.36);
  skin(g, 60, 16, (u, v) => {
    // from the middle of the front, round the edge, to the middle of the back
    const a = u * TAU, p = v * Math.PI, s = Math.sin(p), r = lerp(R * 0.7, out(a), smoothstep(0.3, 1, s)) * Math.pow(s, 0.8);
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    return [x * (1 + 0.02 * tired), Y + y - tired * 0.34 * x * x * (y > -0.15 ? 1 : 0.2), T * Math.sign(Math.cos(p)) * Math.pow(Math.abs(Math.cos(p)), 0.62)];
  }, { fn: p => {
    const d = Math.min(1, Math.hypot(p.x, p.y - Y) / R), k = smoothstep(0.3, 1.02, d);
    return glow ? mix(mid, crust, k) : mix(pale, dim, k * 0.9);
  } }, glow);
  // a soft shine on its shoulder
  g.ball(1, { at: [-0.13, Y + 0.17, T * 0.86], s: [0.06, 0.032, 0.012], rot: [-0.3, -0.2, 0.55], c: glow ? '#FFFFFF' : lighten(c, 0.55) }, 10);
}

/** The tiny curl on its head: round like a snail when it shines, fallen to one side when it does not. */
function curlOn(g: Geo, c: ColorLike, tip: ColorLike, up: boolean, glow: number): void {
  const pts: V3[] = [[0, 0.88, 0.02]];
  if (up) for (let i = 0; i <= 9; i++) { const t = i / 9, a = -0.4 + t * 5.4, r = 0.085 * (1 - t * 0.62); pts.push([0.0 + r * Math.sin(a) + 0.03, 1.055 - r * Math.cos(a), 0.02 + t * 0.03]); }
  else pts.push([0.02, 0.97, 0.03], [0.09, 1.0, 0.05], [0.16, 0.95, 0.07], [0.17, 0.87, 0.08], [0.13, 0.83, 0.09]);
  g.taper(pts, t => 0.03 * (1 - t * 0.35), { c, glow }, 22, 8);
  g.ball(0.034, { at: pts[pts.length - 1], c: tip, glow }, 10);
}

// ───────────────────────────── thread ─────────────────────────────

/** A loose thread that ends in a little knot. */
function thread(g: Geo, path: V3[], r: number, c: Paint, seg: number, sway: [number, number]): void {
  g.taper(path, t => r * (0.82 + 0.2 * t), { c, sway }, seg, 5, false);
  const e = path[path.length - 1];
  g.ball(1, { at: [e[0], Math.max(r, e[1]), e[2]], s: [r * 1.22, r * 1.05, r * 1.22], c, sway: sway[0] }, 6);
}

/** One thread wound round a body: `r(y)` its half width, from y0 up to y1, `turns` times. */
function wind(g: Geo, r: (y: number) => number, y0: number, y1: number, turns: number, th: number, c: (i: number) => ColorLike, zk = 0.86, tilt = 0.05): void {
  // (each turn its own piece, so neighbours can have different greys)
  for (let k = 0; k < turns; k++) {
    const path: V3[] = [];
    for (let i = 0; i <= 14; i++) {
      const u = (k + i / 14) / turns, a = i / 14 * TAU + 0.6 * k, y = lerp(y0, y1, u) + Math.sin(a + k * 1.3) * tilt;
      const R = r(lerp(y0, y1, u));
      path.push([Math.sin(a) * R, y, Math.cos(a) * R * zk]);
    }
    g.tube(path, th, { c: c(k) }, 14, 5);
  }
}

// ───────────────────────────── the six of them ─────────────────────────────

export const LUNARIA_CUTOUTS: Record<LunariaCutoutId, CutoutDef> = {
  // a star born this week, warm as fresh bread
  spark: {
    face: [0, 0.45, 0.232], fs: 1.02, h: 1.12, float: 0.06, mat: EMBER, build: (g, c) => {
      bunStar(g, c, 0, 0.5);
      curlOn(g, mix(c, '#F4803C', 0.5), lighten(c, 0.35), true, 0.7);
    },
  },
  spark_out: {
    face: [0, 0.43, 0.232], fs: 1.02, h: 1, float: 0.02, mat: TOY, build: (g, c) => {
      bunStar(g, c, 1, 0);
      curlOn(g, mix(c, '#8E88A6', 0.4), mix(c, '#8E88A6', 0.2), false, 0);
    },
  },

  // the Weaver of Shadows: wound thread from head to foot
  weaver: {
    face: [0, 0.95, 0.222], fs: 0.92, h: 1.38, mat: TOY, build: (g, c) => withDetail(0.66, () => {
      const pale = lighten(c, 0.46), dark = shade(mix(c, '#5B567E', 0.3), 0.1), light = lighten(c, 0.26);
      const tone = (i: number): ColorLike => [c, light, shade(c, 0.14), lighten(c, 0.12)][i % 4];
      // the skirt: loose threads that hang over a dark inside, longer at the back
      g.turned([[0, 0.04], [0.3, 0.05], [0.31, 0.12], [0.25, 0.32], [0.17, 0.52], [0.1, 0.62]], { s: [1, 1, 0.84], c: { y: [shade(dark, 0.25), dark] } }, 22, 3);
      for (let i = 0; i < 23; i++) {
        const a = (i / 23) * TAU, X = Math.sin(a), Z = Math.cos(a) * 0.86, w = hash01(i * 3.7), end = 0.36 + w * 0.05, y = 0.01 + hash01(i * 1.9) * 0.06;
        thread(g, [[X * 0.13, 0.58, Z * 0.13], [X * 0.215, 0.42, Z * 0.215], [X * (0.29 + w * 0.02), 0.2, Z * 0.3], [X * end, y + 0.02, Z * end]], 0.036, { y: [tone(i + 1), tone(i)] }, 7, [0.5, 0]);
      }
      // the body, a skein wound tight
      const waist = (y: number): number => 0.128 + 0.035 * Math.sin((y - 0.52) * 9);
      g.turned([[0.1, 0.5], [0.13, 0.6], [0.14, 0.7], [0.08, 0.8]], { s: [1, 1, 0.86], c: dark }, 16, 3);
      wind(g, waist, 0.54, 0.78, 6, 0.026, tone, 0.88, 0.018);
      // the head: a soft ball of felt, with thread wound over the top of it
      g.ball(1, { at: [0, 0.97, 0.02], s: [0.262, 0.235, 0.215], c: { y: [shade(pale, 0.08), pale] } }, 24);
      // long hair: a parting in the middle, two curtains that fall past the hands, and a knot on top
      for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
        const k = i / 6, z = lerp(0.2, -0.15, k), out = lerp(0.235, 0.29, Math.sin(k * 2.4)), low = 0.3 - k * 0.12 + hash01(i * 5.1 + s) * 0.1;
        thread(g, [[s * 0.012, 1.215 - k * 0.02, lerp(0.1, -0.12, k)], [s * (0.125 + k * 0.02), 1.165, z * 0.92 + 0.02], [s * out, 1.0, z * 0.72 + 0.01], [s * (out + 0.035), 0.76, z * 0.7], [s * (out + 0.03 + k * 0.03), 0.52, z * 0.75], [s * (out + 0.075 - k * 0.02), low, z * 0.8]], 0.031, { y: [tone(i + 2), tone(i + (s > 0 ? 0 : 1))] }, 11, [0.42, 0]);
      }
      g.ball(1, { at: [0, 1.0, -0.06], s: [0.262, 0.235, 0.2], c: shade(c, 0.12) }, 16);
      g.ball(0.085, { at: [0, 1.255, -0.02], s: [1.1, 0.92, 1], c: shade(c, 0.1) }, 12);
      for (let i = 0; i < 3; i++) g.ring(0.082 - Math.abs(i - 1) * 0.012, 0.02, { at: [0, 1.225 + i * 0.032, -0.02], rot: [0.25, 0, 0.2 - i * 0.18], c: tone(i) }, 16, 5);
      // her long wooden needle through the knot
      g.capsule(0.014, 0.36, { at: [0.02, 1.27, 0.02], rot: [0, 0, 1.05], c: '#E6C49A' }, 7);
      g.ball(0.03, { at: [-0.155, 1.355, 0.02], c: '#F2A7B5' }, 9);
      // thin arms of thread that end in mittens, with one bright thread between them
      for (const s of [-1, 1]) {
        g.taper([[s * 0.12, 0.74, 0.03], [s * 0.225, 0.62, 0.14], [s * 0.165, 0.555, 0.28]], () => 0.027, { c: light }, 12, 7);
        g.ball(1, { at: [s * 0.142, 0.555, 0.31], s: [0.055, 0.06, 0.05], c: pale }, 12);
        g.ball(1, { at: [s * 0.098, 0.588, 0.325], rot: [0, 0, s * 0.7], s: [0.022, 0.034, 0.024], c: pale }, 8);
      }
      for (const dy of [0, 0.034]) g.tube([[-0.14, 0.565 + dy, 0.355], [-0.05, 0.525 + dy * 1.4, 0.375], [0.05, 0.525 + dy * 0.4, 0.375], [0.14, 0.565 + dy, 0.355]], 0.0085, { c: '#FFF3C4', glow: 0.8 }, 12, 5);
    }),
  },

  // the Name Swallower: nearly all mouth, with the names swimming in it like little fish of light
  swallower: {
    face: [0, 1.09, 0.415], fs: 1.62, h: 1.5, mat: TOY, build: (g, c) => {
      const lo = mix(c, '#7A74A8', 0.55), hi = lighten(c, 0.26);
      // one soft heap of fog: a body that spills over the ground in slow folds, never a ball with bumps
      skin(g, 36, 19, (u, v) => {
        const a = u * TAU, p = v * Math.PI, y = 0.74 + 0.76 * Math.cos(p), low = smoothstep(0.75, 0.0, y);
        const roll = 1 + 0.05 * Math.sin(3 * a + 0.8 + y * 2.4) * (1 - low * 0.4) + 0.085 * low * Math.sin(5 * a + 1.1) + 0.035 * Math.sin(y * 11 + Math.sin(a * 2) * 1.6) * Math.sin(p);
        const r = Math.pow(Math.sin(p), 0.62) * (0.54 + 0.2 * low * (1 - 0.95 * Math.max(0, Math.cos(a)))) * roll;
        return [Math.sin(a) * r, Math.max(0.015, y), Math.cos(a) * r * 0.72];
      }, { fn: (p, n) => mix(mix(lo, c, smoothstep(0.02, 0.85, p.y)), hi, clamp01(0.25 + 0.55 * n.y + 0.2 * p.y)) });
      // puffs behind it, all of different sizes: it has no shape of its own
      for (const [x, y, z, r] of [[-0.37, 1.13, -0.13, 0.27], [0.4, 1.0, -0.14, 0.25], [0.2, 1.27, -0.14, 0.2], [-0.52, 0.7, -0.12, 0.23], [0.55, 0.62, -0.1, 0.21], [-0.61, 0.24, 0.0, 0.21], [0.64, 0.2, 0.0, 0.18], [0.82, 0.085, 0.06, 0.09], [-0.81, 0.08, 0.06, 0.075], [-0.46, 0.12, 0.2, 0.14], [0.47, 0.11, 0.2, 0.13]] as const) g.ball(1, { at: [x, y, z], s: [r * 1.12, r, r], c: { fn: (_p, n) => mix(mix(lo, c, smoothstep(0, 0.9, y)), hi, clamp01(0.3 + 0.6 * n.y)) } }, 11);
      // one wisp that never lies flat
      g.taper([[0.0, 1.42, -0.02], [0.02, 1.54, -0.02], [0.11, 1.6, -0.02], [0.17, 1.54, 0]], t => 0.075 * (1 - t * 0.62), { c: { y: [c, hi] }, sway: [0, 0.4] }, 12, 8);
      // the mouth: a still pool, wide open, with a soft lip that is part of the fog
      const my = 0.63, mw = 0.385, mh = 0.4;
      g.ball(1, { at: [0, my, 0.33], s: [mw, mh, 0.17], c: { fn: p => mix('#6A6FB4', '#3A3160', smoothstep(-0.9, 0.25, p.y)) } }, 20);
      const lip = lighten(c, 0.3);
      skin(g, 8, 36, (u, v) => {
        const a = v * TAU, b = u * TAU, fat = 0.062 + 0.022 * Math.sin(a * 2 + 2.2) + 0.014 * (1 - Math.sin(a)) - 0.008, R = 1 + 0.025 * Math.sin(a * 3);
        const X = Math.cos(a), Yy = Math.sin(a), k = Math.cos(b) * fat;
        return [X * (mw * R + k), my + Yy * (mh * R + k), 0.385 - 0.02 * Yy + Math.sin(b) * fat * 0.95];
      }, { fn: (_p, n) => mix(mix(c, lo, 0.15), lip, clamp01(0.5 + 0.5 * n.y + 0.25 * n.z)) });
      // a soft fold over the lip, where a nose would be (the shared mouth hides behind it when the eyes blink)
      g.ball(1, { at: [0, 1.045, 0.385], s: [0.125, 0.055, 0.075], c: { y: [c, lighten(c, 0.3)] } }, 14);
      // names, still alight
      const fish: [number, number, number, string, number][] = [[-0.17, 0.72, 0.075, '#FFD25E', 0.35], [0.14, 0.6, 0.085, '#FFE9A6', -0.3], [-0.09, 0.45, 0.065, '#7FD6F5', 0.15], [0.19, 0.8, 0.05, '#FFA6C0', 0.5]];
      for (const [x, y, s, k, a] of fish) {
        const d = x > 0 ? -1 : 1, z = 0.33 + 0.17 * Math.sqrt(Math.max(0, 1 - (x / mw) ** 2 - ((y - my) / mh) ** 2)) + 0.022, C = Math.cos(a), S = Math.sin(a);
        g.ball(1, { at: [x, y, z], rot: [0, 0, a], s: [s, s * 0.6, 0.022], c: k, glow: 0.35, sway: 0.55 }, 10);
        for (const u of [-1, 1]) g.ball(1, { at: [x - d * C * s * 1.25 - u * S * s * 0.3, y - d * S * s * 1.25 + u * C * s * 0.3, z - 0.004], rot: [0, 0, a - d * u * 0.6], s: [s * 0.5, s * 0.22, 0.014], c: k, glow: 0.35, sway: 0.7 }, 6);
      }
    },
  },

  // the same creature with a name of its own: the crier of Lunaria, a bell that walks
  echo: {
    face: [0, 1.0, 0.262], fs: 1.0, h: 1.42, mat: TOY, build: (g, c) => withDetail(0.6, () => {
      const lo = mix(c, '#8FA0DC', 0.42), hi = lighten(c, 0.45), gold = '#FFD06A', cloth = '#E8788A';
      // still a little cloud at its foot
      for (const [x, z, r] of [[-0.27, 0.05, 0.13], [0.28, 0.04, 0.125], [0, 0.17, 0.13], [-0.15, 0.14, 0.12], [0.16, 0.14, 0.12], [0, -0.14, 0.14]] as const) g.ball(1, { at: [x, 0.085, z], s: [r * 1.15, r * 0.72, r], c: { y: [lo, hi] } }, 12);
      // the bell
      g.turned([[0, 0.08], [0.33, 0.09], [0.355, 0.15], [0.3, 0.24], [0.235, 0.4], [0.2, 0.58], [0.185, 0.7], [0.1, 0.76]], { s: [1, 1, 0.86], c: { y: [lo, c] } }, 28, 2);
      g.ring(0.335, 0.034, { at: [0, 0.165, 0], s: [1, 1, 0.87], c: gold }, 32, 8);
      for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45, r = 0.262; g.extrude(starShape(0.034), 0.014, { at: [Math.sin(a) * r, 0.335, Math.cos(a) * r * 0.87], rot: [-0.25, a, 0], c: '#FFE9A8', glow: 0.5 }, 0, 2); }
      // head: round, with a singing mouth
      g.ball(1, { at: [0, 0.97, 0], s: [0.285, 0.265, 0.255], c: { y: [lo, hi], pow: 0.7 } }, 26);
      const my = 0.897;
      g.ball(1, { at: [0, my, 0.226], s: [0.084, 0.1, 0.036], c: mix(c, '#FFB3C4', 0.35) }, 18);
      g.ball(1, { at: [0, my, 0.25], s: [0.07, 0.088, 0.034], c: INK }, 18);
      g.ball(1, { at: [0, my - 0.04, 0.272], s: [0.044, 0.026, 0.014], c: '#FF9DB2' }, 12);
      // the crier's hat, folded up in front, with a star
      g.ball(1, { at: [0, 1.17, -0.02], s: [0.2, 0.15, 0.19], c: { y: ['#4F5FA8', '#7688D0'] } }, 18);
      g.taper([[-0.36, 1.19, 0.02], [-0.21, 1.15, 0.13], [0, 1.2, 0.185], [0.21, 1.15, 0.13], [0.36, 1.19, 0.02]], t => 0.03 + 0.05 * Math.sin(Math.PI * t), { c: { y: ['#4F5FA8', '#7E90D8'] } }, 22, 9);
      g.tube([[-0.36, 1.21, 0.02], [-0.2, 1.215, 0.14], [0, 1.285, 0.2], [0.2, 1.215, 0.14], [0.36, 1.21, 0.02]], 0.014, { c: gold }, 22, 6);
      g.extrude(starShape(0.058), 0.026, { at: [0, 1.21, 0.262], c: '#FFF0B8', glow: 0.7 }, 0.006, 2);
      // the wisp it always had, through the top of the hat
      g.taper([[0, 1.28, -0.02], [0.01, 1.38, -0.02], [0.08, 1.43, -0.02], [0.13, 1.38, -0.01]], t => 0.042 * (1 - t * 0.6), { c: hi, sway: [0, 0.35] }, 10, 7);
      // the scarf, blown by its own voice
      g.ring(0.175, 0.056, { at: [0, 0.735, 0.0], s: [1, 0.9, 0.95], c: { y: [shade(cloth, 0.12), cloth] } }, 24, 9);
      g.blade([[-0.13, 0.72, 0.13], [-0.26, 0.62, 0.17], [-0.4, 0.6, 0.12], [-0.53, 0.67, 0.08]], t => 0.05 + 0.02 * t, 0.018, { c: { y: [shade(cloth, 0.06), lighten(cloth, 0.12)] }, sway: 0.4 }, 12, [0, 0, 1]);
      g.ball(0.05, { at: [-0.12, 0.725, 0.15], c: cloth }, 10);
      // one hand on the heart and the other one rings a little gold bell
      g.taper([[-0.17, 0.62, 0.05], [-0.23, 0.5, 0.14], [-0.12, 0.47, 0.23]], () => 0.036, { c: { y: [lo, c] } }, 10, 8);
      g.ball(0.05, { at: [-0.095, 0.475, 0.235], c: hi }, 11);
      g.taper([[0.17, 0.63, 0.04], [0.3, 0.6, 0.09], [0.385, 0.72, 0.13]], () => 0.036, { c: { y: [lo, c] } }, 10, 8);
      g.ball(0.052, { at: [0.395, 0.755, 0.135], c: hi }, 11);
      g.capsule(0.018, 0.09, { at: [0.405, 0.83, 0.14], rot: [0, 0, -0.18], c: '#B98556' }, 7);
      // (held by its handle, mouth up to the sky as it swings)
      const bell = { at: [0.45, 1.07, 0.15] as V3, rot: [0, 0, Math.PI - 0.5] as V3 };
      g.turned([[0.115, 0], [0.118, 0.018], [0.086, 0.06], [0.07, 0.13], [0.04, 0.165], [0, 0.172]], { ...bell, c: { y: ['#FFE396', '#F0AE48'] }, glow: 0.35 }, 18, 3);
      g.ring(0.113, 0.014, { ...bell, c: '#FFEDB4' }, 20, 6);
      g.ball(1, { ...bell, s: [0.1, 0.008, 0.1], c: '#B9793A' }, 14);
      g.ball(0.03, { at: [0.455, 1.085, 0.155], c: '#8A5A34' }, 9);
    }),
  },

  // the Nimodo: an old pillow. It would be so easy to lean on it
  pillow: {
    face: [0, 0.44, 0.386], fs: 1.3, h: 0.95, mat: TOY, build: (g, c) => {
      const W = 0.54, H = 0.45, T = 0.36, Y = 0.455, lo = mix(c, '#7C769C', 0.42), hi = lighten(c, 0.3);
      // u, v in −1 … 1 over the cloth → where it is: the sides are drawn in, the foot is wide and the corners flop
      const lay = (x: number, y: number): [number, number] => {
        const pinch = 1 - 0.13 * (1 - Math.abs(y) ** 2.4), pinchY = 1 - 0.15 * (1 - Math.abs(x) ** 2.4), heavy = 1 + 0.1 * (1 - y) * 0.5;
        const X = x * W * pinch * heavy, y0 = y * H * pinchY, flop = y > 0 ? 0.17 * Math.abs(x) ** 4 * y ** 3 - 0.03 * y * (1 - x * x) : -0.02 * Math.abs(x) ** 4;
        return [X + 0.07 * x ** 5 * smoothstep(0.3, 1, y), Y + y0 - flop + 0.012 * Math.sin(x * 4 + 1) * y];
      };
      const puff = (x: number, y: number): number => {
        const e = Math.pow(Math.max(0, 1 - x ** 2), 0.46) * Math.pow(Math.max(0, 1 - y ** 2), 0.46);
        const low = 1 + 0.14 * Math.max(0, -y - 0.05); // the filling has gone down to the bottom
        let z = T * e * low;
        for (const [bx, by] of BUTTONS) z -= 0.06 * Math.exp(-((x - bx) ** 2 * 60 + (y - by) ** 2 * 34)); // the dents of its buttons
        return z;
      };
      const BUTTONS: [number, number][] = [[-0.58, 0.6], [0.4, 0.74]];
      const N = 18;
      for (const side of [1, -1]) {
        const pos: number[] = [], idx: number[] = [];
        for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
          // closer together near the edges, where it curves the most
          const x = Math.sin((i / N - 0.5) * Math.PI), y = Math.sin((j / N - 0.5) * Math.PI), [X, YY] = lay(x, y);
          pos.push(X, YY, side * puff(x, y));
        }
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, d = a + N + 1, e = d + 1; if (side > 0) idx.push(a, b, d, b, e, d); else idx.push(a, d, b, b, d, e); }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
        // wide faded stripes, as old pillows have
        const pale = lighten(c, 0.2);
        g.add(geo, { c: { fn: (p, _n, t) => mix(mix(lo, hi, clamp01(0.15 + 0.35 * t + 0.5 * Math.abs(p.z) / T)), pale, 0.5 * smoothstep(0.55, 0.8, Math.sin(p.x * 21))) } });
      }
      // the seam round it, and a tuft on each corner
      const edge: V3[] = [];
      for (let k = 0; k < 4; k++) for (let i = 0; i < 10; i++) { const s = Math.sin((i / 10 - 0.5) * Math.PI), [x, y] = k === 0 ? [s, -1] : k === 1 ? [1, s] : k === 2 ? [-s, 1] : [-1, -s], [X, YY] = lay(x, y); edge.push([X, YY, 0]); }
      g.tube(edge, 0.021, { c: lighten(c, 0.46) }, 60, 5, true);
      for (const [x, y] of [[-1, 1], [1, 1], [-1, -1], [1, -1]] as const) {
        const [X, YY] = lay(x, y);
        g.ball(0.04, { at: [X, YY, 0], c: lighten(c, 0.46) }, 9);
        for (let i = -1; i <= 1; i++) g.taper([[X, YY, 0], [X + x * 0.05 + i * 0.02, YY - 0.035, 0.02], [X + x * 0.07 + i * 0.045, Math.max(0.012, YY - 0.115 - (i ? 0 : 0.02)), 0.03]], t => 0.022 * Math.sqrt(Math.max(0.01, 1 - t ** 6)), { c: i ? lighten(c, 0.3) : lighten(c, 0.46), sway: [0.35, 0] }, 5, 5, false);
      }
      // buttons (one is not like the others), and a patch somebody sewed on long ago
      for (const [i, [x, y]] of BUTTONS.entries()) {
        const [X, YY] = lay(x, y), z = puff(x, y) + 0.016, ry = x * 0.4, rx = -y * 0.75, k = i === 1 ? '#D79AA6' : '#7A7498';
        const n = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')), b = new Geo();
        b.ball(1, { s: [0.055, 0.055, 0.022], c: { y: [shade(k, 0.15), lighten(k, 0.15)] } }, 14);
        for (const u of [-1, 1]) for (const v of [-1, 1]) b.ball(0.007, { at: [u * 0.013, v * 0.013, 0.02], c: INK }, 6);
        b.ring(0.044, 0.008, { at: [0, 0, 0.012], rot: [Math.PI / 2, 0, 0], c: lighten(k, 0.25) }, 16, 5);
        g.merge(b, { at: [X, YY, z], q: n });
      }
      // a patch somebody sewed on with care
      const px = -0.3, py = -0.62, [PX, PY] = lay(px, py), patch = new Geo(), pq = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.62, px * 0.75, 0.16, 'YXZ'));
      patch.box(0.17, 0.14, 0.02, { c: '#C99BB4' }, 0.009);
      for (const [x, y, r] of [[-0.085, 0.03, 1], [-0.085, -0.03, 1], [0.085, 0.03, 1], [0.085, -0.03, 1], [-0.04, 0.07, 0], [0.04, 0.07, 0], [-0.04, -0.07, 0], [0.04, -0.07, 0]] as const) patch.capsule(0.006, 0.03, { at: [x, y, 0.01], rot: [0, 0, r ? Math.PI / 2 : 0], c: '#FFF1DC' }, 5);
      g.merge(patch, { at: [PX, PY, puff(px, py) + 0.012], q: pq });
      // heavy eyelids: whatever it feels, it is half asleep
      for (const s of [-1, 1]) {
        g.dome(1, { at: [s * 0.171, 0.503, 0.384], rot: [0.12, 0, -s * 0.3], s: [0.068, 0.054, 0.04], c: { y: [lighten(c, 0.1), lighten(c, 0.34)] } }, 16);
        g.capsule(0.0075, 0.112, { at: [s * 0.171, 0.503, 0.42], rot: [0, 0, Math.PI / 2 - s * 0.3], c: INK }, 6);
      }
    },
  },
};
