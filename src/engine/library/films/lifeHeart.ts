/** Tu corazón nunca descansa: the pump and its two sides, the body with its rivers, a red blood cell, the pulse. */
import type { Geo, V3 } from '../../kit/geo';
import { heartShape } from '../../kit/geo';
import { clamp01, lerp, smoothstep } from '../../kit/math';
import { lighten, mix, shade, type ColorLike } from '../../kit/palette';
import { PAPER, WHITE, type PaperThing, type PropState } from '../paperKit';
import { HALO, LIT, VEIL, band, cut, strip } from '../lunaria/kit';
import { aura, face, put, since, whole, type P2 } from './lifeKit';

const RED = '#E8465A', WINE = '#9E3A5E';

/** Pum-pum: 0 … 1 at the time `t`, for so many beats a minute. */
export function beat(t: number, bpm: number): number {
  const u = (t * bpm / 60) % 1, a = (x: number, w: number): number => Math.exp(-(((u - x) / w) ** 2));
  return a(0.1, 0.055) + 0.55 * a(0.32, 0.07);
}
const bpmOf = (o: PropState): number => Number(o.bpm ?? 80);
/** A point at `u` (0 … 1) along straight pieces, measured by length. */
function along(P: readonly P2[], u: number): P2 {
  const L = P.slice(1).map((p, i) => Math.hypot(p[0] - P[i]![0], p[1] - P[i]![1])), sum = L.reduce((a, b) => a + b, 0); let d = clamp01(u) * sum;
  for (let i = 0; i < L.length; i++) { if (d <= L[i]!) { const k = d / L[i]!; return [lerp(P[i]![0], P[i + 1]![0], k), lerp(P[i]![1], P[i + 1]![1], k)]; } d -= L[i]!; }
  return P[P.length - 1]!;
}
const smoothPath = (P: readonly P2[]): P2[] => { const b = band(P as P2[], () => 0, 28); return b.slice(0, 29).map((p, i): P2 => [(p[0] + b[57 - i]![0]) / 2, (p[1] + b[57 - i]![1]) / 2]); };

// ───────────────────────────── the heart ─────────────────────────────

const HC = 0.62;
/** Where the blood goes: down into one side and up out of it. */
const SIDE: readonly [P2[], P2[]] = [smoothPath([[-0.4, 1.34], [-0.36, 0.98], [-0.27, 0.62], [-0.15, 0.5], [-0.13, 0.78], [-0.17, 1.38]]), smoothPath([[0.42, 1.2], [0.36, 0.94], [0.27, 0.62], [0.14, 0.42], [0.11, 0.78], [0.09, 1.42]])];
/** `with`: { bpm }, { face }, { cut } = its two sides can be seen, { side: 1 | 2 } = the one that sends blood to the lungs or to the body, { flow }. */
const heart: PaperThing = {
  parts: [
    { build: (g, _c, o = {}) => {
      // the pipes on top
      for (const [P, w, c] of [[[[0.06, 0.85], [0.08, 1.2], [0.02, 1.36], [-0.12, 1.36]], 0.07, RED], [[[-0.14, 0.85], [-0.17, 1.12], [-0.12, 1.24], [0.2, 1.22]], 0.058, WINE], [[[-0.34, 0.8], [-0.4, 1.05], [-0.4, 1.34]], 0.055, shade(WINE, 0.08)], [[[0.3, 0.86], [0.4, 0.98], [0.5, 1.08]], 0.05, shade(RED, 0.06)]] as const) strip(g, P.map((p): P2 => [p[0], p[1]]), () => w, [shade(c, 0.12), lighten(c, 0.16)], w === 0.07 ? -0.02 : -0.05, { edge: 0.012, n: 18 });
      const S = heartShape(1.14); g.extrude(S, 0.3, { at: [0, HC, -0.03], s: [1.05, 1.05, 0.1], c: WHITE }, 0, 24);
      g.extrude(S, 0.26, { at: [0, HC, 0], c: { y: ['#C93452', '#FF7A86'] } }, 0.09, 24);
      if (!o.cut) { g.ball(1, { at: [-0.3, HC + 0.28, 0.13], rot: [0, 0, 0.7], s: [0.11, 0.055, 0.02], c: '#FFC6CC' }, 12); strip(g, [[0.3, HC + 0.3], [0.37, HC + 0.12], [0.3, HC - 0.1]], t => 0.014 * (1 - t * 0.6), '#B52E4C', 0.135, { edge: 0, n: 12 }); strip(g, [[0.36, HC + 0.14], [0.43, HC + 0.1], [0.46, HC + 0.02]], t => 0.01 * (1 - t * 0.6), '#B52E4C', 0.135, { edge: 0, n: 10 }); face(g, [-0.02, HC + 0.03, 0], 0.27, { mood: o.mood === 'sleep' ? 'sleep' : 'happy', flat: 0.15 }); }
      else {
        const room = (s: 1 | -1): P2[] => ([[0.045, 0.24], [0.045, -0.4], [0.13, -0.36], [0.33, -0.12], [0.42, 0.1], [0.38, 0.26], [0.24, 0.32], [0.12, 0.27]] as P2[]).map(([x, y]) => [x * s, HC + y]);
        const lit = Number(o.side ?? 0);
        cut(g, room(-1).reverse(), lit === 2 ? ['#C98AA0', '#DDAABA'] : ['#7E2A4E', '#B5567A'], 0.14, { edge: 0.014 }); cut(g, room(1), lit === 1 ? ['#EFA0A8', '#F7C2C6'] : ['#D92E48', '#FF7484'], 0.14, { edge: 0.014 });
        // the little doors between the rooms
        for (const s of [-1, 1]) { g.box(0.095, 0.03, 0.012, { at: [s * 0.095, HC + 0.07, 0.156], c: '#FF9AA2' }, 0.004); g.box(0.1, 0.03, 0.012, { at: [s * 0.36, HC + 0.07, 0.156], c: '#FF9AA2' }, 0.004); for (const d of [-1, 1]) g.extrude(put([[-0.009, 0], [0.009, 0], [0.004, -0.085], [-0.004, -0.085]], s * 0.225 + d * 0.08, HC + 0.066, -d * 0.7), 0.008, { at: [0, 0, 0.16], c: '#FFF0E8' }, 0); }
      }
    }, mat: PAPER },
    { build: (g, _c, o = {}) => { if (o.side) { const s = Number(o.side) === 1 ? -1 : 1, P = SIDE[s < 0 ? 0 : 1], e = P[28]!, d = P[25]!, a = Math.atan2(-(e[0] - d[0]), e[1] - d[1]); g.extrude(put([[-0.03, 0], [0.03, 0], [0.03, 0.08], [0.085, 0.08], [0, 0.2], [-0.085, 0.08], [-0.03, 0.08]], e[0], e[1] - 0.02, a), 0.02, { at: [0, 0, 0.1], c: s < 0 ? '#8E6BC4' : '#FFC23C', glow: 0.3 }, 0); } }, mat: LIT },
    ...Array.from({ length: 12 }, (_, i) => ({ mat: PAPER, build: (g: Geo, _c?: string, o: PropState = {}): void => { const s = i % 2, on = o.flow || o.cut ? !o.side || Number(o.side) === s + 1 : false; if (on) { g.ball(1, { at: [0, 0, 0], s: [0.042, 0.042, 0.026], c: s ? '#FF5A6A' : '#A83E66' }, 12); g.ball(1, { at: [0, 0, 0.018], s: [0.02, 0.02, 0.012], c: s ? '#FFA0A8' : '#CE7296' }, 8); } } })),
  ],
  move: (parts, t, o) => {
    const b = beat(t, bpmOf(o)), g = whole(parts), k = 1 + b * 0.07;
    g.scale.set(k, 1 + b * 0.05, k); g.rotation.z = Math.sin(t * 0.9) * 0.02;
    parts[1]!.position.y = b * 0.04;
    for (let i = 0; i < 12; i++) { const s = i % 2, u = (t * bpmOf(o) / 420 + Math.floor(i / 2) / 6) % 1, [x, y] = along(SIDE[s]!, u), p = parts[2 + i]!; p.position.set(x, y, 0.19); p.scale.setScalar(smoothstep(0, 0.08, u) * smoothstep(1, 0.92, u) + 0.001); }
  },
};

/** A hand closed: as big as the heart next to it. */
const fist: PaperThing = {
  parts: [{ build: (g, c = '#D99A72') => {
    const hi = lighten(c, 0.16), lo = mix(c, '#A85A4A', 0.3);
    g.cyl(0.2, 0.22, 0.3, { at: [0, 0.14, -0.02], c: '#5B86D8' }, 22); g.cyl(0.235, 0.235, 0.07, { at: [0, 0.29, -0.02], c: '#8FB8F2' }, 22);
    g.box(0.54, 0.46, 0.3, { at: [0, 0.56, -0.05], c: { y: [lo, c] } }, 0.1);
    for (let i = 0; i < 4; i++) { const x = -0.2 + i * 0.133, h = [0.02, 0.05, 0.04, 0][i]!; g.capsule(0.07, 0.2, { at: [x, 0.64 + h, 0.1], c: { y: [c, hi] } }, 12); }
    g.taper([[-0.28, 0.44, 0.06], [-0.16, 0.42, 0.18], [0.02, 0.45, 0.2]], t => 0.078 - t * 0.012, { c: { y: [c, hi] } }, 10, 10); g.ball(1, { at: [0.035, 0.46, 0.262], s: [0.035, 0.04, 0.014], c: lighten(c, 0.5) }, 8);
  }, mat: PAPER }],
};

// ───────────────────────────── the body and its rivers ─────────────────────────────

/** Loops from the heart (0.04, 1.02) and back: head, both arms, both legs. The first half is the way out. */
const LOOPS: P2[][] = ([
  [[0.03, 1.02], [0.05, 1.2], [0.17, 1.36], [0.16, 1.56], [0.0, 1.645], [-0.16, 1.56], [-0.17, 1.36], [-0.05, 1.2], [0.0, 1.02]],
  [[0.05, 1.03], [0.2, 1.1], [0.36, 0.9], [0.47, 0.7], [0.42, 0.66], [0.31, 0.84], [0.18, 1.0], [0.03, 0.98]],
  [[0.0, 1.03], [-0.16, 1.11], [-0.35, 0.92], [-0.47, 0.71], [-0.42, 0.66], [-0.3, 0.84], [-0.16, 1.0], [0.0, 0.98]],
  [[0.05, 1.0], [0.07, 0.72], [0.15, 0.5], [0.17, 0.12], [0.11, 0.1], [0.09, 0.46], [0.02, 0.72], [0.01, 1.0]],
  [[0.03, 1.0], [-0.03, 0.72], [-0.15, 0.5], [-0.17, 0.12], [-0.11, 0.1], [-0.09, 0.46], [-0.06, 0.72], [0.0, 1.0]],
] as P2[][]).map(smoothPath);
const PER = 5;
/** A child of paper with its heart, its lungs and the rivers of blood. `with`: { bpm }. */
const body: PaperThing = {
  parts: [
    { build: g => {
      for (const [e, c, z] of [[0.026, WHITE, -0.02], [0, '#F7D9C6', 0]] as const) {
        const C: ColorLike | { y: [ColorLike, ColorLike] } = e ? c : { y: ['#D99C8E', '#F4C6AE'] };
        g.ball(1, { at: [0, 1.46, z], s: [0.25 + e, 0.235 + e, 0.012], c: C }, 30);
        for (const s of [-1, 1]) { g.extrude(band([[s * 0.12, 1.12], [s * 0.36, 0.92], [s * 0.5, 0.66]], t => 0.082 - t * 0.012 + e, 16), 0.02, { at: [0, 0, z], c: C }, 0); g.ball(1, { at: [s * 0.5, 0.65, z], s: [0.078 + e, 0.078 + e, 0.012], c: C }, 16); g.extrude(band([[s * 0.1, 0.66], [s * 0.14, 0.36], [s * 0.15, 0.08]], () => 0.092 + e, 14), 0.02, { at: [0, 0, z], c: C }, 0); g.ball(1, { at: [s * 0.17, 0.08, z], s: [0.12 + e, 0.075 + e, 0.012], c: C }, 16); }
        g.extrude([[-0.2 - e, 1.16 + e], [0.2 + e, 1.16 + e], [0.23 + e, 0.9], [0.22 + e, 0.58 - e], [-0.22 - e, 0.58 - e], [-0.23 - e, 0.9]], 0.02, { at: [0, 0, z], c: C }, 0); g.box(0.16 + e * 2, 0.16, 0.02, { at: [0, 1.2, z], c: C }, 0);
      }
      // lungs, and the rivers: bright on the way out, dark on the way back
      LOOPS.forEach(P => { const h = Math.round(P.length * 0.52); g.extrude(band(P.slice(0, h + 1).filter((_, i) => i % 3 === 0 || i === h), () => 0.0125, 24), 0.006, { at: [0, 0, 0.016], c: '#E8364E' }, 0); g.extrude(band(P.slice(h).filter((_, i, A) => i % 3 === 0 || i === A.length - 1), () => 0.0125, 24), 0.006, { at: [0, 0, 0.016], c: '#8E3E66' }, 0); });
      face(g, [0, 1.47, 0], 0.17, { flat: 0.022 });
    }, mat: PAPER },
    { build: g => { for (const s of [-1, 1]) g.ball(1, { at: [s * 0.125, 0.99, 0.03], rot: [0, 0, s * 0.18], s: [0.072, 0.13, 0.014], c: { y: ['#F28CA8', '#FFC2D2'] } }, 18); }, mat: PAPER },
    { build: g => { g.heart(0.17, 0.05, { at: [0, 0, 0], c: '#E0304C' }); }, mat: PAPER, at: [0.03, 1.0, 0.06] },
    ...Array.from({ length: LOOPS.length * PER * 2 }, (_, i) => ({ mat: LIT, build: (g: Geo): void => { g.ball(1, { at: [0, 0, 0], s: [0.024, 0.024, 0.014], c: i % 2 ? WINE : '#FF3E56', glow: 0.3 }, 9); } })),
  ],
  move: (parts, t, o) => {
    const v = bpmOf(o) / 80, b = beat(t, bpmOf(o));
    parts[1]!.scale.set(1 + 0.05 * Math.sin(t * 1.4 * v), 1 + 0.02 * Math.sin(t * 1.4 * v), 1); parts[2]!.scale.setScalar(1 + b * 0.2);
    for (let l = 0; l < LOOPS.length; l++) for (let k = 0; k < PER; k++) {
      const u = (t * 0.13 * v + k / PER + l * 0.07) % 1, [x, y] = along(LOOPS[l]!, u), out = u < 0.52;
      for (const d of [0, 1]) { const p = parts[3 + (l * PER + k) * 2 + d]!; p.visible = d === (out ? 0 : 1); p.position.set(x, y, 0.04); }
    }
  },
};

/** A red blood cell: a soft round cushion with a dent. `with`: { air } = it carries oxygen and is bright red; { mood }. */
const cell: PaperThing = {
  parts: [
    { build: (g, _c, o = {}) => {
      const a = o.air ? '#D92E44' : '#9A2640', b = o.air ? '#FF7A84' : '#D2566C';
      g.turned([[0, -0.07], [0.14, -0.085], [0.28, -0.13], [0.38, -0.1], [0.42, 0], [0.38, 0.1], [0.28, 0.13], [0.14, 0.085], [0, 0.07]], { at: [0, 0.44, 0], rot: [Math.PI / 2, 0, 0], c: { fn: p => mix(a, b, clamp01(Math.hypot(p.x, p.z) / 0.42) ** 2 * 0.8) } }, 34, 3);
      face(g, [0, 0.44, 0], 0.27, { flat: 0.1, mood: o.mood === 'wow' ? 'wow' : o.mood === 'glad' ? 'glad' : 'happy' });
      for (const s of [-1, 1]) { g.taper([[s * 0.36, 0.38, 0.03], [s * 0.48, 0.34 + (o.air ? 0.1 : 0), 0.08], [s * 0.52, 0.42 + (o.air ? 0.12 : -0.08), 0.1]], () => 0.034, { c: b }, 8, 7); g.taper([[s * 0.13, 0.08, 0], [s * 0.14, 0.02, 0.02], [s * 0.2, 0.01, 0.06]], () => 0.034, { c: b }, 6, 7); }
    }, mat: PAPER },
    ...[[-0.55, 0.68, 0.12], [0.57, 0.7, 0.13], [-0.16, 0.98, 0.1], [0.2, 0.97, 0.11]].map(([x, y, r]) => ({ mat: VEIL, at: [x, y, 0.08] as V3, build: (g: Geo, _c?: string, o: PropState = {}): void => { if (o.air) { g.ball(r!, { at: [0, 0, 0], c: { y: ['#8FD6F7', '#E4F8FF'] } }, 16); g.ball(1, { at: [-r! * 0.35, r! * 0.4, r! * 0.8], s: [r! * 0.24, r! * 0.16, 0.01], c: '#FFFFFF', glow: 0.8 }, 8); } } })),
  ],
  move: (parts, t, o) => {
    const T = since(parts, t), g = whole(parts); g.position.y = Math.sin(t * 2) * 0.03; g.rotation.set(0, Math.sin(t * 0.9) * 0.18, Math.sin(t * 1.3) * 0.06);
    if (o.air) for (let i = 0; i < 4; i++) { const k = smoothstep(0.2 + i * 0.35, 0.8 + i * 0.35, o.fresh ? T : 9), p = parts[1 + i]!, B = [[-0.55, 0.68], [0.57, 0.7], [-0.16, 0.98], [0.2, 0.97]][i]!; p.position.set(B[0]! * lerp(1.5, 1, k), lerp(1.7, B[1]!, k) + Math.sin(t * 2.2 + i) * 0.02, 0.08); p.scale.setScalar(k + 0.001); }
  },
};

/** A bundle of muscle that waits for its oxygen. `with`: { fed } = the bubbles reach it and it is strong again. */
const muscle: PaperThing = {
  parts: [
    { build: g => {
      const P: P2[] = [[-0.62, 0.36], [-0.3, 0.42], [0, 0.44], [0.3, 0.42], [0.62, 0.36]], w = (t: number): number => 0.07 + 0.2 * Math.sin(Math.PI * clamp01(t * 0.94 + 0.03));
      strip(g, P, w, ['#D9566E', '#FF9CA6'], 0, { edge: 0.018, n: 34 }); for (const d of [-0.6, -0.3, 0, 0.3, 0.6]) g.extrude(band(P.map(([x, y], i): P2 => [x, y + d * w(i / 4)]), () => 0.007, 24), 0.006, { at: [0, 0, 0.014], c: '#C9405C' }, 0);
      for (const s of [-1, 1]) strip(g, [[s * 0.6, 0.36], [s * 0.74, 0.32], [s * 0.84, 0.26]], () => 0.05, '#FFF0DC', -0.008, { edge: 0.012, n: 8 });
      face(g, [0, 0.44, 0], 0.2, { flat: 0.026, mood: 'glad' });
    }, mat: PAPER },
    ...[0, 1, 2, 3].map(i => ({ mat: VEIL, build: (g: Geo, _c?: string, o: PropState = {}): void => { if (o.fed) g.ball(0.085 + i * 0.008, { at: [0, 0, 0], c: { y: ['#8FD6F7', '#E4F8FF'] } }, 14); } })),
    { build: (g, _c, o = {}) => { if (o.fed) aura(g, [0, 0.44, 0.03], 0.5, '#FFB45E', 0.3); }, mat: HALO },
  ],
  move: (parts, t, o) => {
    const k = o.fed ? 0.5 + 0.5 * Math.sin(t * 3) : 0.1 * Math.sin(t); parts[0]!.scale.set(1 - k * 0.07, 1 + k * 0.16, 1); parts[0]!.position.y = -k * 0.06;
    for (let i = 0; i < 4; i++) { const u = (t * 0.33 + i * 0.25) % 1; parts[1 + i]!.position.set(lerp(-0.72, -0.1 + i * 0.1, u), lerp(0.98, 0.5, u * u) + Math.sin(u * Math.PI) * 0.1, 0.12); parts[1 + i]!.scale.setScalar(smoothstep(0, 0.12, u) * smoothstep(1, 0.8, u) + 0.001); }
  },
};

/** Two fingers on the wrist, by the thumb, and the little knocks they feel. */
const pulse: PaperThing = {
  parts: [
    { build: (g, c = '#D99A72') => {
      const hi = lighten(c, 0.18);
      // the arm lies with its palm up
      strip(g, [[-0.78, 0.34], [-0.3, 0.36], [0.12, 0.37], [0.3, 0.38]], t => 0.15 - 0.03 * Math.sin(Math.PI * clamp01(t * 1.1 - 0.05)) , [mix(c, '#A85A4A', 0.2), hi], 0, { edge: 0.016, n: 22 });
      cut(g, [[-0.86, 0.16], [-0.56, 0.18], [-0.56, 0.54], [-0.86, 0.56]], ['#3F8E6E', '#6FC49A'], 0.012, { edge: 0.012 }); cut(g, [[-0.6, 0.165], [-0.54, 0.17], [-0.54, 0.55], [-0.6, 0.555]], '#BFEBD0', 0.02, { edge: 0 });
      g.ball(1, { at: [0.42, 0.39, 0.006], s: [0.2, 0.185, 0.02], c: { y: [c, hi] } }, 24);
      for (const [y, L, a] of [[0.27, 0.23, -0.16], [0.36, 0.29, -0.04], [0.45, 0.28, 0.07]] as const) { const e = put([[0, L]], 0.56, y, -Math.PI / 2 + a)[0]!; g.taper([[0.52, y, 0.006], [e[0], e[1], 0.01]], () => 0.043, { s: [1, 1, 0.6], c: hi }, 5, 8); g.ball(1, { at: [e[0], e[1], 0.006], s: [0.043, 0.043, 0.028], c: hi }, 10); }
      g.taper([[0.34, 0.5, 0.01], [0.42, 0.64, 0.01], [0.52, 0.7, 0.01]], () => 0.05, { s: [1, 1, 0.6], c: hi }, 8, 8); g.ball(1, { at: [0.52, 0.7, 0.006], s: [0.05, 0.05, 0.03], c: hi }, 10);
      strip(g, [[0.36, 0.52], [0.42, 0.42], [0.38, 0.28]], t => 0.007 * Math.sin(Math.PI * t), mix(c, '#8E4A3E', 0.4), 0.03, { edge: 0, n: 12 });
      strip(g, [[-0.5, 0.42], [-0.1, 0.43], [0.14, 0.45], [0.3, 0.44]], () => 0.014, '#F0808A', 0.016, { edge: 0, n: 16 });
    }, mat: PAPER },
    { build: g => { for (const r of [0.09, 0.15, 0.21]) g.hoop(r, 0.009, { at: [0, 0, 0], c: '#FF5A6E' }, 26, 5); }, mat: LIT, at: [0.09, 0.45, 0.04] },
    { build: (g, c = '#D99A72') => { // the other hand comes from above with two fingers
      const hi = lighten(c, 0.2);
      for (const x of [0, 0.105]) { g.taper([[x, 0.0, 0.08], [x + 0.015, 0.2, 0.1], [x - 0.01, 0.36, 0.09]], () => 0.05, { c: { y: [hi, c] } }, 8, 9); g.ball(1, { at: [x, 0.0, 0.125], s: [0.028, 0.032, 0.014], c: lighten(c, 0.5) }, 8); }
      g.box(0.3, 0.28, 0.13, { at: [0.09, 0.46, 0.07], c: { y: [c, hi] } }, 0.06); for (const x of [0.2, 0.245]) g.ball(1, { at: [x, 0.32, 0.12], s: [0.05, 0.07, 0.045], c }, 10);
      g.cyl(0.15, 0.13, 0.26, { at: [0.1, 0.72, 0.06], c: '#F2A03C' }, 18); g.cyl(0.155, 0.155, 0.06, { at: [0.1, 0.6, 0.06], c: '#FFD98A' }, 18);
    }, mat: PAPER, at: [0.03, 0.47, 0] },
  ],
  move: (parts, t, o) => { const b = beat(t, bpmOf(o)), u = (t * bpmOf(o) / 60) % 1; parts[1]!.scale.setScalar(0.5 + u * 0.9); parts[1]!.visible = u < 0.72; parts[2]!.position.y = 0.47 + b * 0.022; },
};

export const HEART_PROPS: Record<string, PaperThing> = { heart_pump: heart, fist, body_map: body, red_cell: cell, muscle, pulse };
