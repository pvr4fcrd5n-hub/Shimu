/** La segunda vida de una botella: the bottle in all its lives, the bins, the machines, and what comes before recycling. */
import type { Geo } from '../../kit/geo';
import { TAU, clamp01, hash01, lerp, smoothstep } from '../../kit/math';
import { lighten, shade, type ColorLike } from '../../kit/palette';
import { PAPER, WHITE, type PaperThing, type PropState } from '../paperKit';
import { HALO, LIT, VEIL, cut, strip } from '../lunaria/kit';
import { aura, face, put, since, whole, type P2 } from './lifeKit';

const CAP = '#3F8EDC', LABEL = '#5FC48A';
const FLAKES = ['#BFEBFA', '#8FD6F0', '#E4F8FF', '#6FC4E8'];

/** The clear body of a bottle, standing on (0, 0). `k` = squeezed flat. */
function bottleBody(g: Geo, k = 1): void {
  g.turned([[0, 0.02], [0.16, 0.01], [0.2, 0.05], [0.185, 0.16], [0.205, 0.22], [0.205, 0.52], [0.185, 0.6], [0.195, 0.66], [0.12, 0.82], [0.072, 0.9], [0.07, 0.97]], { s: [1, k, 1], c: { y: ['#6FC4E8', '#DFF6FF'] } }, 26, 3);
}
/** Stickers of a bottle: cap, label with its face, dirt. */
function bottleTop(g: Geo, o: { k?: number; label?: boolean; mood?: 'happy' | 'glad' | 'wow' | 'sad'; dirt?: boolean; cap?: ColorLike } = {}): void {
  const k = o.k ?? 1; g.cyl(0.085, 0.085, 0.08, { at: [0, 0.98 * k, 0], c: o.cap ?? CAP }, 18); for (let i = 0; i < 9; i++) { const a = -1.4 + i * 0.35; g.box(0.01, 0.07, 0.008, { at: [Math.sin(a) * 0.086, 0.98 * k, Math.cos(a) * 0.086], rot: [0, a, 0], c: lighten(CAP, 0.3) }, 0); }
  if (o.label !== false) { g.cyl(0.211, 0.211, 0.26 * k, { at: [0, 0.37 * k, 0], c: { y: [shade(LABEL, 0.1), lighten(LABEL, 0.22)] } }, 28, true); for (const y of [0.245, 0.495]) g.cyl(0.213, 0.213, 0.014, { at: [0, y * k, 0], c: '#FFF6E4' }, 28, true); }
  face(g, [0, 0.37 * k, 0], 0.215, { mood: o.mood ?? 'happy', wide: 0.36 });
  if (o.dirt) for (const [a, y, r] of [[-0.7, 0.62, 0.05], [0.8, 0.12, 0.06], [0.5, 0.7, 0.035], [-0.9, 0.2, 0.04]] as const) g.ball(1, { at: [Math.sin(a) * 0.2, y, Math.cos(a) * 0.2], rot: [0, a, 0], s: [r, r * 0.75, 0.014], c: '#A8825E' }, 9);
}
function flakes(g: Geo, n: number, r: number, h: number, y = 0): void {
  for (let i = 0; i < n; i++) { const u = Math.sqrt((i + 0.4) / n), a = i * 2.4, R = r * u, Y = y + h * (1 - u * u) * (0.35 + 0.65 * hash01(i * 3.1)) + 0.015, s = 0.032 + hash01(i * 7.7) * 0.026; g.extrude(put([[-s, -s * 0.6], [s * 0.7, -s], [s, s * 0.5], [-s * 0.4, s]], 0, 0, hash01(i) * 6), 0.008, { at: [Math.cos(a) * R, Y, Math.sin(a) * R * 0.7], rot: [-0.7 + hash01(i * 1.7) * 1.1, hash01(i * 5.1) * 2 - 1, 0], c: FLAKES[i % 4]!, glow: 0.2 }, 0); }
}
/** A soft blanket folded over itself, with fringes and stripes. */
function blanket(g: Geo): void {
  const P: P2[] = [[-0.52, 0.08], [0.52, 0.08], [0.5, 0.5], [0.46, 0.86], [-0.46, 0.86], [-0.5, 0.5]]; cut(g, P, ['#5FAFD8', '#9ADCF2'], 0, { edge: 0.018 });
  for (const [y, c, h] of [[0.2, '#FFE27A', 0.06], [0.33, '#FFFFFF', 0.03], [0.63, '#5FC48A', 0.06], [0.76, '#FF9CC0', 0.04]] as const) { const w = lerp(0.52, 0.46, (y - 0.08) / 0.78); g.extrude([[-w, y], [w, y], [w - 0.003, y + h], [-w + 0.003, y + h]], 0.008, { at: [0, 0, 0.008], c }, 0); }
  for (let i = 0; i < 17; i++) g.extrude(put([[-0.012, 0], [0.012, 0], [0.018, -0.08], [-0.018, -0.08]], -0.5 + i * 0.0625, 0.085, (hash01(i * 3.3) - 0.5) * 0.3), 0.006, { at: [0, 0, 0.004], c: '#FFF6E4' }, 0);
  face(g, [0, 0.48, 0], 0.2, { flat: 0.016, mood: 'glad' });
}
type Life = 'empty' | 'dirty' | 'old' | 'flat' | 'clean' | 'flakes' | 'thread' | 'cloth';
const lifeOf = (o: PropState): Life => (typeof o.as === 'string' ? o.as : 'empty') as Life;
/** The bottle. `with`: { as: 'empty' | 'dirty' | 'old' | 'flat' | 'clean' | 'flakes' | 'thread' | 'cloth' }, { float } on water, { roll }, { toss } = jumps into the bins at the same x and z, { mood }. */
const bottle: PaperThing = {
  parts: [
    { build: (g, _c, o = {}) => { const s = lifeOf(o); if (s === 'empty' || s === 'dirty' || s === 'clean' || s === 'old') bottleBody(g); else if (s === 'flat') bottleBody(g, 0.45); }, mat: VEIL },
    { build: (g, _c, o = {}) => {
      const s = lifeOf(o), mood = (typeof o.mood === 'string' ? o.mood : undefined) as 'sad' | undefined;
      if (s === 'empty') bottleTop(g, { mood }); else if (s === 'dirty') bottleTop(g, { dirt: true, mood: mood ?? 'sad' }); else if (s === 'clean') bottleTop(g, { label: false, mood: 'glad' }); else if (s === 'flat') bottleTop(g, { k: 0.45, mood: 'glad' });
      else if (s === 'old') bottleTop(g, { label: false, dirt: true, mood: 'sad', cap: '#A9B8C9' });
      else if (s === 'flakes') { flakes(g, 90, 0.5, 0.5); face(g, [0, 0.24, 0.28], 0.2, { flat: 0.1, mood: 'wow' }); }
      else if (s === 'thread') { for (const y of [0.06, 0.8]) g.cyl(0.3, 0.3, 0.07, { at: [0, y, 0], c: { y: ['#C98F5E', '#E2B07E'] } }, 28); g.cyl(0.22, 0.22, 0.68, { at: [0, 0.43, 0], c: '#7FCBEA' }, 26); for (let i = 0; i < 15; i++) g.ring(0.222, 0.017, { at: [0, 0.12 + i * 0.044, 0], rot: [0.05 * (i % 2 ? 1 : -1), 0, 0], c: i % 2 ? '#A9E0F5' : '#8FD2F0' }, 24, 5); face(g, [0, 0.44, 0.02], 0.225, { mood: 'happy' }); }
      else if (s === 'cloth') blanket(g);
    }, mat: PAPER },
    { build: (g, _c, o = {}) => { // bits that come off in the sea and never go away
      if (lifeOf(o) === 'old') { for (let i = 0; i < 14; i++) { const s = 0.02 + hash01(i * 3.3) * 0.026; g.extrude(put([[-s, -s * 0.6], [s, -s * 0.4], [s * 0.3, s]], (hash01(i * 7.1) - 0.5) * 1.5, 0.1 + hash01(i * 2.9) * 1.1, i), 0.008, { at: [0, 0, 0.1], c: FLAKES[i % 4]! }, 0); } strip(g, [[-0.12, 0.7], [-0.04, 0.6], [-0.1, 0.52], [0.0, 0.44]], () => 0.008, '#FFFFFF', 0.2, { edge: 0, n: 10 }); }
      if (lifeOf(o) === 'clean') for (const [x, y, r] of [[-0.26, 0.86, 0.06], [0.27, 0.62, 0.05], [-0.28, 0.3, 0.045]] as const) g.star(r, 0.012, { at: [x, y, 0.12], c: '#FFFFFF', glow: 1 }, 4, 0.3);
    }, mat: LIT },
  ],
  move: (parts, t, o) => {
    const g = whole(parts), s = lifeOf(o);
    if (o.float) { g.position.y = Math.sin(t * 1.5) * 0.06 - 0.1; g.rotation.z = 0.9 + Math.sin(t * 1.2) * 0.12; }
    else if (o.roll) { g.position.y = 0.17 + Math.abs(Math.sin(t * 3)) * 0.02; g.rotation.z = 1.35 + Math.sin(t * 2.2) * 0.12; }
    else if (o.toss) { const T = since(parts, t), k = clamp01((T - 1) / 1.1); g.position.set(lerp(-0.78, 0, k), lerp(0, 0.55, k) + Math.sin(k * Math.PI) * 0.95, lerp(0.6, 0, k)); g.rotation.z = -k * 6.28 + Math.sin(t * 5) * 0.06 * (1 - k); g.visible = k < 0.97; }
    else if (s === 'old') { g.position.y = 0.05 + Math.sin(t * 0.8) * 0.03; g.rotation.z = 0.5 + Math.sin(t * 0.6) * 0.06; }
    else g.rotation.z = Math.sin(t * 1.6) * 0.03;
    parts[2]!.rotation.z = s === 'old' ? -0.5 + Math.sin(t * 0.4) * 0.1 : 0; parts[2]!.position.y = s === 'old' ? Math.sin(t * 0.9) * 0.04 : 0;
    if (s === 'clean') parts[2]!.scale.setScalar(0.96 + 0.05 * Math.sin(t * 4)); if (s === 'flakes') parts[1]!.scale.y = 1 + 0.02 * Math.sin(t * 3);
  },
};

/** Three arrows that follow each other. */
export function arrows(g: Geo, x: number, y: number, r: number, c: ColorLike, z: number): void {
  for (let i = 0; i < 3; i++) { const a0 = (i / 3) * TAU + 0.4, n = 9, w = r * 0.17, out: P2[] = [], inn: P2[] = []; for (let k = 0; k <= n; k++) { const a = a0 + (k / n) * 1.25; out.push([x + Math.cos(a) * (r + w), y + Math.sin(a) * (r + w)]); inn.unshift([x + Math.cos(a) * (r - w), y + Math.sin(a) * (r - w)]); } const e = a0 + 1.25, tip = e + 0.52; g.extrude([...out, [x + Math.cos(e) * (r + w * 2.2), y + Math.sin(e) * (r + w * 2.2)], [x + Math.cos(tip) * r, y + Math.sin(tip) * r], [x + Math.cos(e) * (r - w * 2.2), y + Math.sin(e) * (r - w * 2.2)], ...inn], 0.012, { at: [0, 0, z], c }, 0); }
}
/** Three bins: for leftovers of food, for what can be recycled, for the rest. `with`: { open } = the middle one is open. */
const bins: PaperThing = {
  parts: [
    { build: g => {
      for (const [x, c, k] of [[-0.46, '#5FB46A', 0], [0, '#3F8EDC', 1], [0.46, '#9A8EA8', 2]] as const) {
        g.box(0.4, 0.66, 0.3, { at: [x, 0.36, 0], c: { y: [shade(c, 0.16), lighten(c, 0.1)] } }, 0.05); g.box(0.43, 0.05, 0.33, { at: [x, 0.68, 0], c: lighten(c, 0.24) }, 0.014); for (const s of [-1, 1]) g.cyl(0.05, 0.05, 0.05, { at: [x + s * 0.14, 0.04, 0.12], rot: [Math.PI / 2, 0, 0], c: '#4A3B5C' }, 12);
        g.ball(1, { at: [x, 0.4, 0.152], s: [0.14, 0.14, 0.012], c: '#FFFDF6' }, 22);
        if (k === 1) arrows(g, x, 0.4, 0.075, '#3F8EDC', 0.168); else if (k === 0) { g.ball(1, { at: [x, 0.385, 0.166], s: [0.07, 0.066, 0.01], c: '#E8564A' }, 14); g.box(0.012, 0.05, 0.01, { at: [x, 0.465, 0.168], c: '#8A5A3E' }, 0); g.ball(1, { at: [x + 0.03, 0.475, 0.168], rot: [0, 0, 0.5], s: [0.03, 0.014, 0.006], c: '#6FBF6A' }, 8); } else { for (const a of [0.78, -0.78]) g.box(0.026, 0.17, 0.01, { at: [x, 0.4, 0.168], rot: [0, 0, a], c: '#9A8EA8' }, 0.004); }
      }
      for (const [x, c] of [[-0.46, '#5FB46A'], [0.46, '#9A8EA8']] as const) g.box(0.44, 0.07, 0.34, { at: [x, 0.74, 0], c: lighten(c, 0.12) }, 0.03);
    }, mat: PAPER },
    { build: g => { g.box(0.44, 0.07, 0.34, { at: [0, 0, 0.17], c: lighten('#3F8EDC', 0.16) }, 0.03); }, mat: PAPER, at: [0, 0.74, -0.17] },
  ],
  move: (parts, t, o) => { const T = since(parts, t); parts[1]!.rotation.x = o.open ? -1.25 * (smoothstep(0, 0.35, T) - 0.92 * smoothstep(2.3, 2.7, T)) : 0; },
};

// ───────────────────────────── the plant ─────────────────────────────

const LANE = 6;
/** A belt with bottles and cans that ride along; a claw of card picks the plastic. */
const belt: PaperThing = {
  parts: [
    { build: g => { g.box(1.56, 0.12, 0.42, { at: [0, 0.4, 0], c: { y: ['#5A5478', '#7E78A0'] } }, 0.05); g.box(1.5, 0.02, 0.36, { at: [0, 0.465, 0], c: '#4A4566' }, 0.004); for (const x of [-0.6, 0, 0.6]) g.box(0.08, 0.36, 0.3, { at: [x, 0.18, 0], c: { y: ['#C98A3C', '#F7C25E'] } }, 0.014); for (let i = 0; i < 9; i++) { g.cyl(0.038, 0.038, 0.02, { at: [-0.68 + i * 0.17, 0.4, 0.215], rot: [Math.PI / 2, 0, 0], c: '#FFD98A' }, 12); } }, mat: PAPER },
    ...Array.from({ length: LANE }, (_, i) => ({ mat: i % 2 ? PAPER : VEIL, build: (g: Geo): void => { if (i % 2) { const c = ['#E8705E', '#F2B23C', '#8E6BC4'][(i - 1) / 2]!; g.cyl(0.085, 0.085, 0.24, { at: [0, 0.12, 0], c: { y: [shade(c, 0.1), lighten(c, 0.16)] } }, 16); for (const y of [0.01, 0.24]) g.cyl(0.078, 0.078, 0.02, { at: [0, y, 0], c: '#D9DCE8' }, 16); } else { g.turned([[0, 0], [0.085, 0], [0.09, 0.2], [0.05, 0.31], [0.03, 0.35]], { c: { y: ['#6FC4E8', '#DFF6FF'] } }, 16, 3); g.cyl(0.036, 0.036, 0.034, { at: [0, 0.365, 0], c: [CAP, '#5FC48A', '#F2569A'][i / 2]! }, 10); } } })),
    { build: g => { g.box(0.03, 0.4, 0.03, { at: [0, 0.32, 0], c: '#D9DCE8' }, 0.004); g.ball(0.06, { at: [0, 0.12, 0], c: '#FFC23C' }, 12); for (const s of [-1, 1]) g.taper([[s * 0.03, 0.1, 0], [s * 0.13, 0.02, 0], [s * 0.08, -0.12, 0]], () => 0.018, { c: '#FFC23C' }, 8, 7); }, mat: PAPER },
  ],
  move: (parts, t) => {
    const v = t * 0.16; let best = 9, bx = 0;
    for (let i = 0; i < LANE; i++) { const u = (v + i / LANE) % 1, x = lerp(-0.74, 0.74, u), p = parts[1 + i]!; p.position.set(x, 0.475 + Math.abs(Math.sin(t * 9 + i)) * 0.006, (i % 3 - 1) * 0.05); p.scale.setScalar(smoothstep(0, 0.05, u) * smoothstep(1, 0.95, u) + 0.001); if (i % 2 === 0 && Math.abs(x - 0.1) < best) { best = Math.abs(x - 0.1); bx = x; } }
    const k = smoothstep(0.24, 0.05, best); parts[LANE + 1]!.position.set(lerp(0.1, bx, k), lerp(1.18, 0.98, k), 0);
  },
};
/** The great washing drum with its round window. */
const washer: PaperThing = {
  parts: [
    { build: g => { for (const s of [-1, 1]) g.box(0.14, 0.1, 0.36, { at: [s * 0.4, 0.05, 0], c: '#5A5478' }, 0.02); g.box(1.12, 1.02, 0.44, { at: [0, 0.6, -0.06], c: { y: ['#5FB8AE', '#9ADFD2'] } }, 0.08); g.cyl(0.4, 0.4, 0.05, { at: [0, 0.58, 0.17], rot: [Math.PI / 2, 0, 0], c: WHITE }, 34); g.cyl(0.345, 0.345, 0.054, { at: [0, 0.58, 0.175], rot: [Math.PI / 2, 0, 0], c: '#3F8EC4' }, 32); for (const [x, c] of [[-0.42, '#FFC23C'], [-0.3, '#FF7FA8'], [0.4, '#FFFFFF']] as const) g.ball(0.035, { at: [x, 1.04, 0.17], c }, 10); g.cyl(0.07, 0.07, 0.24, { at: [0.36, 1.2, -0.06], c: '#C2D9DE' }, 14); }, mat: PAPER },
    { build: g => { for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; const [x, y] = put([[0, 0.17]], 0, 0, a)[0]!; g.ball(1, { at: [x, y, 0], rot: [0, 0, a + 1.2], s: [0.075, 0.13, 0.02], c: { y: ['#8FD6F0', '#E4F8FF'] } }, 14); const [cx, cy] = put([[0, 0.14]], x, y, a + 1.2)[0]!; g.box(0.05, 0.05, 0.03, { at: [cx, cy, 0], rot: [0, 0, a + 1.2], c: [CAP, '#F2569A', '#FFC23C'][i]! }, 0.004); } for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 1; g.box(0.02, 0.26, 0.01, { at: [Math.cos(a) * 0.21, Math.sin(a) * 0.21, -0.015], rot: [0, 0, a + Math.PI / 2], c: '#7FC4E4' }, 0); } }, mat: PAPER, at: [0, 0.58, 0.225] },
    { build: g => { g.extrude([[-0.33, -0.08], [-0.2, -0.04], [-0.05, -0.09], [0.1, -0.04], [0.25, -0.08], [0.33, -0.05], [0.29, -0.18], [0.18, -0.28], [0, -0.335], [-0.18, -0.28], [-0.29, -0.18]], 0.01, { c: '#BFEBFA' }, 0); }, mat: VEIL, at: [0, 0.58, 0.255] },
    ...[0, 1, 2, 3, 4, 5].map(i => ({ mat: VEIL, build: (g: Geo): void => { const r = 0.045 + hash01(i * 3.3) * 0.04; g.ball(r, { at: [0, 0, 0], c: { y: ['#C6ECFA', '#FFFFFF'] } }, 12); g.ball(r * 0.22, { at: [-r * 0.35, r * 0.4, r * 0.8], c: '#FFFFFF', glow: 0.8 }, 6); } })),
  ],
  move: (parts, t) => { parts[1]!.rotation.z = -t * 1.9; parts[2]!.position.x = Math.sin(t * 2.4) * 0.012; parts[2]!.rotation.z = Math.sin(t * 2.4) * 0.06; for (let i = 0; i < 6; i++) { const u = (t * 0.2 + i / 6) % 1; parts[3 + i]!.position.set((i % 2 ? 0.5 : -0.5) * (0.7 + hash01(i) * 0.5) + Math.sin(t + i) * 0.04, 0.7 + u * 0.75, 0.22); parts[3 + i]!.scale.setScalar(smoothstep(0, 0.2, u) * smoothstep(1, 0.86, u) + 0.001); } whole(parts).position.x = Math.sin(t * 21) * 0.003; },
};
/** The mill that chops the bottles into flakes; the heap under it grows. */
const mill: PaperThing = {
  parts: [
    { build: g => { for (const s of [-1, 1]) g.box(0.07, 0.62, 0.3, { at: [s * 0.42, 0.31, 0], c: { y: ['#C98A3C', '#F7C25E'] } }, 0.014); cut(g, [[-0.5, 1.2], [-0.34, 0.86], [0.34, 0.86], [0.5, 1.2]], ['#8E6BC4', '#C2A8EC'], -0.06, { edge: 0.016 }); g.box(0.94, 0.34, 0.36, { at: [0, 0.72, -0.02], c: { y: ['#6B57A8', '#9A86D4'] } }, 0.05); g.box(0.7, 0.2, 0.02, { at: [0, 0.73, 0.166], c: '#3E3468' }, 0.01); g.box(0.4, 0.07, 0.24, { at: [0, 0.54, 0.02], c: '#5A4A8E' }, 0.02); }, mat: PAPER },
    ...[-0.17, 0.17].map(x => ({ mat: PAPER, at: [x, 0.73, 0.185] as [number, number, number], build: (g: Geo): void => { const P: P2[] = []; for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU, r = i % 2 ? 0.13 : 0.09; P.push([Math.cos(a) * r, Math.sin(a) * r]); } g.extrude(P, 0.02, { c: { y: ['#B9C2DA', '#EDF1FA'] } }, 0); g.ball(1, { at: [0, 0, 0.012], s: [0.035, 0.035, 0.01], c: '#FFC23C' }, 10); } })),
    ...[0, 1, 2].map(k => ({ mat: LIT, build: (g: Geo): void => { for (let i = 0; i < 9; i++) { const s = 0.026, j = i + k * 9; g.extrude(put([[-s, -s * 0.6], [s * 0.7, -s], [s, s * 0.5], [-s * 0.4, s]], (hash01(j * 3.3) - 0.5) * 0.36, -hash01(j * 5.9) * 0.2, j), 0.007, { at: [0, 0, 0.06 + hash01(j) * 0.08], c: FLAKES[j % 4]!, glow: 0.3 }, 0); } } })),
    { build: g => flakes(g, 70, 0.4, 0.26), mat: PAPER },
  ],
  move: (parts, t) => { parts[1]!.rotation.z = -t * 3.4; parts[2]!.rotation.z = t * 3.4 + 0.16; for (let k = 0; k < 3; k++) { const u = (t * 0.9 + k / 3) % 1; parts[3 + k]!.position.y = lerp(0.52, 0.16, u * u); } const q = smoothstep(0, 5, since(parts, t)); parts[6]!.scale.set(lerp(0.6, 1, q), lerp(0.35, 1, q), lerp(0.6, 1, q)); whole(parts).position.x = Math.sin(t * 25) * 0.003; },
};
/** A hot pot: the flakes melt and come out as threads that wind round a spool. */
const spinner: PaperThing = {
  parts: [
    { build: g => { g.box(0.62, 0.42, 0.34, { at: [-0.26, 0.98, 0], c: { y: ['#C9544A', '#F28C6E'] } }, 0.06); g.box(0.42, 0.16, 0.02, { at: [-0.26, 1.02, 0.172], c: '#6B2E3A' }, 0.01); g.box(0.36, 0.06, 0.28, { at: [-0.26, 0.75, 0], c: '#8E3E44' }, 0.012); for (const s of [-0.52, 0.0]) g.box(0.06, 0.8, 0.12, { at: [s, 0.4, -0.12], c: { y: ['#C98A3C', '#F7C25E'] } }, 0.012); cut(g, [[-0.42, 1.36], [-0.34, 1.19], [-0.18, 1.19], [-0.1, 1.36]], ['#8E6BC4', '#C2A8EC'], -0.05, { edge: 0.012 }); for (const y of [0.08, 0.52]) g.cyl(0.2, 0.2, 0.05, { at: [0.44, y, 0.08], c: { y: ['#C98F5E', '#E2B07E'] } }, 24); g.cyl(0.03, 0.03, 0.62, { at: [0.44, 0.32, 0.08], c: '#A86C42' }, 10); }, mat: PAPER },
    { build: g => { g.box(0.36, 0.1, 0.012, { at: [-0.26, 1.0, 0.186], c: { y: ['#FF7A1E', '#FFE07A'] }, glow: 1 }, 0.004); }, mat: LIT },
    { build: g => aura(g, [-0.26, 1.0, 0.2], 0.4, '#FF8A2E', 0.3), mat: HALO },
    { build: g => { for (let i = 0; i < 7; i++) { const x = -0.38 + i * 0.04; g.taper([[x, 0.72, 0.06], [x + 0.02, 0.48, 0.07], [0.0 + i * 0.012, 0.3, 0.09], [0.26, 0.24 + i * 0.025, 0.12]], () => 0.006, { c: i % 2 ? '#A9E0F5' : '#DFF6FF' }, 14, 5); } }, mat: LIT },
    { build: g => { g.cyl(0.13, 0.13, 0.38, { at: [0, 0, 0], c: '#7FCBEA' }, 22); for (let i = 0; i < 9; i++) g.ring(0.132, 0.015, { at: [0, -0.17 + i * 0.043, 0], rot: [0.09 * (i % 2 ? 1 : -1), 0, 0.05], c: i % 2 ? '#C6EDFA' : '#8FD2F0' }, 20, 5); }, mat: PAPER, at: [0.44, 0.3, 0.08] },
  ],
  move: (parts, t) => { const q = smoothstep(0, 5, since(parts, t)); parts[4]!.rotation.y = t * 5; parts[4]!.scale.set(lerp(0.75, 1.3, q), 1, lerp(0.75, 1.3, q)); parts[3]!.position.x = Math.sin(t * 15) * 0.003; parts[1]!.scale.y = 1 + 0.05 * Math.sin(t * 4); parts[2]!.position.z = 0.01 * Math.sin(t * 3); },
};

// ───────────────────────────── what comes first ─────────────────────────────

/** A bottle that is filled again and again. `with`: { fill } = water falls into it. */
const flask: PaperThing = {
  parts: [
    { build: (g, c = '#F2A03C') => { g.turned([[0, 0.01], [0.17, 0.01], [0.19, 0.05], [0.19, 0.56], [0.16, 0.66], [0.1, 0.71], [0.1, 0.76]], { c: { y: [shade(c, 0.12), lighten(c, 0.2)] } }, 26, 3); g.cyl(0.196, 0.196, 0.05, { at: [0, 0.1, 0], c: '#FFF6E4' }, 26, true); g.star(0.07, 0.02, { at: [0, 0.56, 0.19], c: '#FFF3C4' }); face(g, [0, 0.33, 0], 0.195, { mood: 'happy', wide: 0.38 }); }, mat: PAPER },
    { build: (g, _c, o = {}) => { if (o.fill) return; g.cyl(0.115, 0.115, 0.1, { at: [0, 0.8, 0], c: '#4A5A8E' }, 20); g.hoop(0.055, 0.017, { at: [0, 0.88, 0], c: '#4A5A8E' }, 16, 7); }, mat: PAPER },
    { build: (g, _c, o = {}) => { if (o.fill) { g.turned([[0, 0], [0.2, 0.01], [0.27, 0.14], [0.22, 0.34], [0.13, 0.44], [0.16, 0.52]], { at: [0, 0, 0], c: { y: ['#C9683E', '#EFA468'] } }, 24, 4); g.taper([[-0.17, 0.44, 0], [-0.36, 0.4, 0], [-0.34, 0.22, 0], [-0.25, 0.14, 0]], () => 0.03, { c: '#C9683E' }, 12, 7); for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45; g.ball(1, { at: [Math.sin(a) * 0.262, 0.17, Math.cos(a) * 0.262], s: [0.028, 0.028, 0.01], c: '#FFF0D0' }, 8); } } }, mat: PAPER },
    { build: (g, _c, o = {}) => { if (o.fill) g.taper([[0, 0, 0], [0.004, -0.2, 0], [0, -0.44, 0]], t => 0.032 - t * 0.008, { c: '#A9E4FF', glow: 0.3 }, 10, 8); }, mat: LIT },
  ],
  move: (parts, t, o) => { if (!o.fill) { parts[1]!.rotation.y = Math.sin(t * 1.4) * 0.2; return; } const a = -1.95 + 0.05 * Math.sin(t * 1.3), mx = 0, my = 1.14, L = 0.5, R = 0.15; parts[2]!.rotation.z = a; parts[2]!.position.set(mx + Math.sin(a) * L - Math.cos(a) * R, my - Math.cos(a) * L - Math.sin(a) * R, 0); parts[3]!.position.set(mx, my, 0); parts[3]!.scale.x = 1 + 0.14 * Math.sin(t * 14); },
};
/** Reduce, reuse, recycle: three steps, the first one the tallest. `with`: { on: 1 | 2 | 3 } lights up to that one. */
const steps: PaperThing = {
  parts: [0, 1, 2].map(i => ({ mat: PAPER, at: [(i - 1) * 0.52, 0, 0] as [number, number, number], build: (g: Geo): void => {
    const c = ['#5FC48A', '#F2A03C', '#3F8EDC'][i]!, h = [1.12, 0.86, 0.62][i]!; cut(g, [[-0.225, 0], [0.225, 0], [0.225, h - 0.05], [0.17, h], [-0.17, h], [-0.225, h - 0.05]], [shade(c, 0.1), lighten(c, 0.2)], 0, { edge: 0.018 }); g.ball(1, { at: [0, h - 0.23, 0.01], s: [0.165, 0.165, 0.014], c: '#FFFDF6' }, 24);
    const y = h - 0.23;
    if (i === 0) { g.ball(1, { at: [0, y, 0.026], s: [0.06, 0.06, 0.01], c }, 14); for (const [a, r] of [[0.5, 0.115], [2.6, 0.115], [4.7, 0.115]] as const) g.extrude(put([[-0.035, 0.03], [0.035, 0.03], [0, -0.025]], Math.cos(a) * r, y + Math.sin(a) * r, a - Math.PI / 2), 0.01, { at: [0, 0, 0.026], c }, 0); }
    else if (i === 1) { g.box(0.1, 0.15, 0.012, { at: [0, y - 0.015, 0.026], c }, 0.02); g.box(0.055, 0.04, 0.012, { at: [0, y + 0.085, 0.026], c: '#4A5A8E' }, 0.006); g.heart(0.06, 0.008, { at: [0, y - 0.01, 0.036], c: '#FFFDF6' }); }
    else arrows(g, 0, y, 0.09, c, 0.028);
    for (let k = 0; k <= i; k++) g.ball(1, { at: [(k - i / 2) * 0.075, 0.09, 0.012], s: [0.024, 0.024, 0.008], c: '#FFFDF6' }, 10);
  } })),
  move: (parts, t) => { const T = since(parts, t); parts.forEach((p, i) => { const k = smoothstep(0.1 + i * 0.5, 0.5 + i * 0.5, T); p.scale.set(1, Math.max(0.02, k * (1 + 0.012 * Math.sin(t * 2 - i))), 1); }); },
};

export const BOTTLE_PROPS: Record<string, PaperThing> = { pet_bottle: bottle, bins, sort_belt: belt, washer, bottle_mill: mill, thread_maker: spinner, flask, three_steps: steps };
