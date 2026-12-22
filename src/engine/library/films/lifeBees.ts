/** Las abejas y las flores: the bee, the flower of the squash cut open, the dance and its map, the comb. */
import * as THREE from 'three';
import type { Geo, V3 } from '../../kit/geo';
import { TAU, clamp01, hash01, lerp, smoothstep } from '../../kit/math';
import { col, lighten, mix, shade } from '../../kit/palette';
import { PAPER, WHITE, type PaperThing, type PropState } from '../paperKit';
import { HALO, LIT, VEIL, cut, strip } from '../lunaria/kit';
import { aura, daisy, face, leaf, paperLeaf, put, since, whole, type P2 } from './lifeKit';

const BROWN = '#6B4636';

// ───────────────────────────── the bee ─────────────────────────────

/** Body, face and legs, looking at +z; its middle is 0.42 above the ground. */
function beeBody(g: Geo, o: PropState): void {
  g.ball(1, { at: [0, 0.4, -0.12], rot: [Math.PI / 2, 0, 0], s: [0.2, 0.29, 0.2], c: { fn: p => { const v = (1 - p.y) / 2; return col((v > 0.36 && v < 0.5) || (v > 0.62 && v < 0.76) || v > 0.9 ? BROWN : '#FFBE2E'); } } }, 28);
  // a soft collar of little hairs
  for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU; g.ball(0.05, { at: [Math.cos(a) * 0.12, 0.44 + Math.sin(a) * 0.115, 0.1], c: i % 2 ? '#FFF0C0' : '#FFE59A' }, 8); }
  const H: V3 = [0, 0.48, 0.22];
  g.ball(0.165, { at: H, c: { y: ['#FFB62A', '#FFD25E'] } }, 20);
  face(g, H, 0.165, { mood: o.sip ? 'glad' : o.mood === 'wow' ? 'wow' : 'happy' });
  for (const s of [-1, 1]) { g.taper([[s * 0.05, 0.62, 0.22], [s * 0.08, 0.7, 0.27], [s * 0.13, 0.73, 0.33]], () => 0.011, { c: BROWN }, 7, 5); g.ball(0.024, { at: [s * 0.13, 0.735, 0.335], c: BROWN }, 8); }
  for (const s of [-1, 1]) for (const [z, l] of [[0.06, 0.13], [-0.08, 0.14], [-0.22, 0.17]] as const) g.taper([[s * 0.09, 0.27, z], [s * 0.15, 0.2, z], [s * 0.13, 0.27 - l, z + 0.03]], () => 0.014, { c: BROWN }, 6, 5);
}
/** Yellow dust on the hairs, and a full basket on each back leg. */
function beePollen(g: Geo, o: PropState): void {
  const n = Number(o.pollen ?? 0);
  if (!n) return;
  if (n > 1) for (const s of [-1, 1]) g.ball(1, { at: [s * 0.145, 0.17, -0.2], s: [0.06, 0.075, 0.07], c: { y: ['#F2811A', '#FF9E2C'] } }, 12);
  for (let i = 0; i < 34 * Math.min(1.4, n); i++) {
    const a = hash01(i * 3.7) * Math.PI * 1.7 - 0.6, z = lerp(-0.32, 0.14, hash01(i * 5.1)), r = 0.205 * Math.sqrt(Math.max(0.1, 1 - ((z + 0.12) / 0.3) ** 2));
    g.ball(0.017 + hash01(i * 1.3) * 0.015, { at: [Math.cos(a) * r, 0.4 + Math.sin(a) * r, z], c: i % 3 ? '#FFF27A' : '#FFFBC4', glow: 0.8 }, 6);
  }
}
const wing = (s: 1 | -1) => (g: Geo): void => {
  for (const [L, W, a] of [[0.36, 0.11, 0.95], [0.25, 0.08, 1.5]] as const) g.blade([[0, 0, 0], [s * Math.sin(a) * L * 0.5, Math.cos(a) * L * 0.5 + 0.03, -0.02], [s * Math.sin(a) * L, Math.cos(a) * L, -0.05]], t => W * Math.sin(Math.PI * Math.min(1, t * 0.72 + 0.2)), 0.008, { c: '#EAF6FF', glow: 0.3 }, 8, [0, 0, 1]);
};
/** `with`: { pollen: 0 | 1 | 2, sip, mood: 'wow', still } — it hums in the air, or drinks with its long tongue. */
const bee: PaperThing = {
  parts: [
    { build: (g, _c, o = {}) => beeBody(g, o), mat: PAPER },
    { build: wing(1), mat: VEIL, at: [0.07, 0.56, -0.04] }, { build: wing(-1), mat: VEIL, at: [-0.07, 0.56, -0.04] },
    { build: (g, _c, o = {}) => beePollen(g, o), mat: LIT },
    { build: (g, _c, o = {}) => { if (o.sip) g.taper([[0, 0.38, 0.36], [0, 0.32, 0.43], [0, 0.18, 0.45], [0, 0.02, 0.44]], t => 0.017 - t * 0.007, { c: '#E8705E' }, 12, 6); }, mat: LIT },
    { build: (g, _c, o = {}) => { if (o.pollen && !o.sip) for (let i = 0; i < 7; i++) g.ball(0.013, { at: [(hash01(i * 3.3) - 0.5) * 0.3, hash01(i * 7.7) * 0.5, -0.1 - hash01(i * 2.1) * 0.35], c: '#FFC52E', glow: 0.8 }, 5); }, mat: LIT },
  ],
  move: (parts, t, o) => {
    const g = whole(parts), sip = !!o.sip, still = !!o.still, f = still ? 0.12 : 1;
    // when it drinks, the tip of its tongue is where the thing is put; it looks to the right
    if (sip) { g.rotation.set(0, 0.95, 0); g.position.set(-0.36, -0.02 + Math.sin(t * 5) * 0.012, -0.05); }
    else { g.position.set(still ? 0 : Math.sin(t * 1.7) * 0.02, still ? 0 : Math.sin(t * 3.1) * 0.035, 0); g.rotation.set(0, 0, Math.sin(t * 2.3) * 0.05); }
    const w = (sip || still ? 0.1 : 0.42) * Math.sin(t * (still ? 5 : 41)) * f;
    parts[1]!.rotation.z = w; parts[2]!.rotation.z = -w;
    if (sip) { const k = 0.9 + 0.14 * Math.sin(t * 6); parts[4]!.scale.set(1, k, 1); parts[4]!.position.y = 0.38 * (1 - k); }
    const d = parts[5]!; d.position.y = -((t * 0.22) % 0.42); d.scale.setScalar(1 - ((t * 0.22) % 0.42) * 1.2);
  },
};

// ───────────────────────────── the flower ─────────────────────────────

const CUP = '#7CC46A';
/** The back petals of a squash flower, open like a star; middle of the cup at (0, y). */
function blossom(g: Geo, y: number, k: number): void {
  for (const [a, L, z] of [[1.0, 0.5, -0.03], [-1.0, 0.5, -0.03], [0.5, 0.6, -0.018], [-0.5, 0.6, -0.018], [0, 0.63, -0.006]] as const) {
    cut(g, put(leaf(L * k, 0.2 * k, 0.6, 10), 0, y - 0.06, a), ['#F0701A', '#FFAE3E'], z, { edge: 0.013 });
    for (const d of [-0.12, 0, 0.12]) g.extrude(put([[-0.007, 0.12 * k], [0.007, 0.12 * k], [0, L * k * (d ? 0.66 : 0.86)]], 0, y - 0.06, a + d * 0.7), 0.005, { at: [0, 0, z + 0.007], c: '#E8641A' }, 0);
  }
}
/** The cup of the flower with a window cut in it: what is inside can be seen. */
function cup(g: Geo, y: number): void {
  const out: P2[] = [[-0.3, 0.2], [-0.27, 0.06], [-0.19, -0.1], [-0.09, -0.2], [0.09, -0.2], [0.19, -0.1], [0.27, 0.06], [0.3, 0.2], [0.16, 0.14], [0, 0.12], [-0.16, 0.14]];
  cut(g, put(out, 0, y), ['#EE7A1C', '#FFA63A'], 0.05, { edge: 0.013 });
  cut(g, put([[-0.2, 0.1], [-0.17, -0.02], [-0.08, -0.13], [0.08, -0.13], [0.17, -0.02], [0.2, 0.1], [0, 0.075]], 0, y), ['#FFC98A', '#FFE3B4'], 0.062, { edge: 0.01 });
  for (const s of [-1, 1]) for (const a of [0.5, 1.15]) cut(g, put(leaf(0.17, 0.035, 0.4, 6), 0, y - 0.2, s * a), [shade(CUP, 0.1), CUP], 0.066, { edge: 0.006 });
}
const LOOK = { pollen: { y: 0.78 }, seed: { y: 0.82 } } as const;
const kindOf = (o: PropState): 'pollen' | 'seed' => (o.kind === 'seed' ? 'seed' : 'pollen');

/** A squash, whole or cut open: ribs, a stem, and seeds in the middle. */
function squash(g: Geo, r: number, c: string, open: boolean): void {
  if (!open) for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; g.ball(1, { at: [Math.sin(a) * r * 0.5, 0, Math.cos(a) * r * 0.44], s: [r * 0.52, r * 0.78, r * 0.48], c: { y: [mix(c, '#D9501E', 0.3), mix(c, '#FFD25E', 0.34)] } }, 14); }
  else {
    g.ball(1, { at: [0, 0, -r * 0.2], s: [r * 1.04, r * 0.8, r * 0.5], c: { y: [shade(c, 0.14), c] } }, 26);
    const E = (k: number, col0: string, z: number): void => { g.ball(1, { at: [0, 0, z], s: [r * k * 1.03, r * k * 0.79, 0.012], c: col0 }, 30); };
    E(1.03, WHITE, r * 0.2); E(0.98, c, r * 0.21); E(0.9, '#FFC266', r * 0.225); E(0.62, '#F59A34', r * 0.24);
    for (let i = 0; i < 15; i++) { const a = i * 2.4, q = r * 0.5 * Math.sqrt((i + 0.6) / 15); g.ball(1, { at: [Math.cos(a) * q, Math.sin(a) * q * 0.76, r * 0.27], rot: [0, 0, a + 1.2], s: [r * 0.062, r * 0.1, 0.014], c: { y: ['#F3DDAE', '#FFFBEA'] } }, 9); }
  }
  g.taper([[0, r * 0.66, 0], [r * 0.03, r * 0.88, 0], [r * 0.16, r * 1.02, 0]], t => r * (0.11 - t * 0.03), { c: { y: ['#6FA85A', '#8FCB72'] } }, 8, 7);
}

/**
 * The flower of the squash, cut open so what it keeps can be seen. `with`: { kind: 'pollen' | 'seed' } (the one
 * with yellow dust, the one with a tiny squash under it), nectar (it shines), got (grains fell on its middle),
 * grow (the petals dry and the squash grows), open (the squash, cut in half).
 */
const flower: PaperThing = {
  parts: [
    { build: (g, _c, o = {}) => { // stem and leaves
      if (o.open) return;
      const y = LOOK[kindOf(o)].y;
      strip(g, [[0.02, 0], [-0.05, y * 0.3], [0.03, y * 0.55], [0, y - 0.17]], t => 0.03 - t * 0.008, ['#5FA85C', '#8FD27A'], -0.012, { edge: 0.008, n: 16 });
      paperLeaf(g, -0.02, y * 0.18, 1.15, 0.36, 0.13, '#6FBF6A', 0.0); paperLeaf(g, 0.0, y * 0.26, -1.05, 0.33, 0.12, '#7FCB74', 0.004);
      strip(g, [[0.02, y * 0.44], [0.14, y * 0.52], [0.2, y * 0.44], [0.15, y * 0.38], [0.12, y * 0.44]], () => 0.008, '#8FD27A', 0.004, { edge: 0.004, n: 20 });
    } },
    { build: (g, _c, o = {}) => { if (!o.open) { const y = LOOK[kindOf(o)].y; blossom(g, y, 1); cup(g, y); } }, mat: PAPER },
    { build: (g, _c, o = {}) => { // what is in the middle: a rod full of dust, or three soft little cushions
      if (o.open || o.grow) return;
      const k = kindOf(o), y = LOOK[k].y;
      if (k === 'pollen') { g.capsule(0.036, 0.26, { at: [0, y + 0.11, 0.075], c: { y: ['#FFE9A8', '#FFD04A'] } }, 10); for (let i = 0; i < 34; i++) { const a = hash01(i * 3.1) * TAU, h = hash01(i * 7.3); g.ball(0.016, { at: [Math.cos(a) * 0.046, y + 0.08 + h * 0.21, 0.08 + Math.abs(Math.sin(a)) * 0.04], c: i % 3 ? '#FFBE1E' : '#FFF07A', glow: 0.6 }, 5); } }
      else { g.capsule(0.03, 0.12, { at: [0, y + 0.03, 0.075], c: '#FFF0B8' }, 10); for (const [x, h] of [[-0.05, 0.13], [0.05, 0.13], [0, 0.165]] as const) g.ball(1, { at: [x, y + h, 0.085], s: [0.05, 0.046, 0.034], c: { y: ['#FF9E4A', '#FFC98A'] } }, 12); }
    }, mat: LIT },
    { build: (g, _c, o = {}) => { // nectar at the bottom
      if (o.open || o.grow) return;
      const y = LOOK[kindOf(o)].y - 0.075;
      g.ball(1, { at: [0, y, 0.08], s: [0.105, 0.045, 0.016], c: { y: ['#D9700E', '#FFA92A'] }, glow: 0.4 }, 16);
      for (const [x, h, r] of [[-0.07, 0.045, 0.02], [0.075, 0.05, 0.017], [0.02, 0.03, 0.013]] as const) g.ball(r, { at: [x, y + h, 0.09], c: '#FFB02E', glow: 0.5 }, 8);
    }, mat: LIT },
    { build: (g, _c, o = {}) => { if (o.nectar) aura(g, [0, LOOK[kindOf(o)].y - 0.07, 0.11], 0.26, '#FFA02A', 0.5); }, mat: HALO },
    { build: (g, _c, o = {}) => { // the grains that came with the bee
      if (o.got) for (let i = 0; i < 9; i++) g.ball(0.019, { at: [(hash01(i * 4.7) - 0.5) * 0.15, 0.82 + 0.17 + hash01(i * 2.9) * 0.04, 0.115 + hash01(i) * 0.02], c: i % 2 ? '#FFC21E' : '#FFF07A', glow: 0.9 }, 6);
    }, mat: LIT },
    { build: (g, _c, o = {}) => { if (o.open) squash(g, 0.46, '#F2802A', true); else if (kindOf(o) === 'seed') squash(g, o.grow ? 0.44 : 0.115, o.grow ? '#F2862A' : '#8FCB5E', false); }, mat: PAPER },
  ],
  move: (parts, t, o) => {
    const T = since(parts, t), g = whole(parts), fruit = parts[6]!;
    g.rotation.z = o.open || o.grow ? 0 : Math.sin(t * 1.1) * 0.018;
    parts[4]!.scale.setScalar(1); const pulse = 0.8 + 0.2 * Math.sin(t * 3); parts[4]!.position.set(0, (1 - pulse) * 0.7, 0); parts[4]!.scale.setScalar(pulse);
    if (o.got) { const k = smoothstep(0, 1.1, T); parts[5]!.position.y = (1 - k) * 0.22; }
    if (o.open) { fruit.position.set(0, 0.36, 0.05); fruit.rotation.z = 0; fruit.scale.setScalar(1 + 0.02 * Math.sin(t * 2)); return; }
    fruit.position.set(0, 0.52, 0.03); fruit.rotation.z = Math.PI;
    if (o.grow) {
      const k = smoothstep(0.5, 3.4, T), dry = 1 - smoothstep(0.1, 2, T);
      // the heavy squash lies down: what held it from below ends on top
      fruit.scale.setScalar(lerp(0.26, 1, k)); fruit.position.set(0, lerp(0.52, 0.34, k), lerp(0.03, 0.2, k)); fruit.rotation.z = lerp(Math.PI, 0, smoothstep(2.2, 3.6, T));
      parts[1]!.scale.set(dry, dry, 1); parts[1]!.position.set(0, 0.62 * (1 - dry) + k * 0.12, 0); parts[1]!.rotation.z = (1 - dry) * 0.25;
      parts[1]!.visible = dry > 0.02;
    }
  },
};

// ───────────────────────────── the hive ─────────────────────────────

export const hexagon = (r: number, a = 0): P2[] => Array.from({ length: 6 }, (_, i) => [Math.cos((i / 6) * TAU + a) * r, Math.sin((i / 6) * TAU + a) * r]);
/** Cells of wax in the shape `keep`; `full(i)` 0 … 1 = how it is filled (honey, a lid of wax, pollen). */
export function cells(g: Geo, r: number, box: [number, number, number, number], z: number, keep: (x: number, y: number, i: number) => boolean, paint: (x: number, y: number, i: number) => [string | THREE.Color, number]): void {
  const w = r * Math.sqrt(3), h = r * 1.5;
  let i = 0;
  for (let y = box[1], k = 0; y < box[3]; y += h, k++) for (let x = box[0] + (k % 2 ? w / 2 : 0); x < box[2]; x += w, i++) {
    if (!keep(x, y, i)) continue;
    const [c, lit] = paint(x, y, i);
    g.extrude(put(hexagon(r * 0.86, Math.PI / 6), x, y), 0.008, { at: [0, 0, z], c: { y: [mix(c, '#A85A1E', 0.14), mix(c, '#FFF0B8', 0.24)] }, glow: lit }, 0);
    if (lit > 0.2) g.ball(1, { at: [x - r * 0.25, y + r * 0.3, z + 0.006], s: [r * 0.2, r * 0.13, 0.003], c: '#FFFBE0', glow: 0.6 }, 6);
  }
}
/** A bee seen from above, its head up. */
function topBee(g: Geo, o: { pollen?: boolean } = {}): void {
  g.ball(1, { at: [0, -0.07, 0.02], s: [0.075, 0.12, 0.05], c: { fn: p => col(Math.sin(p.y * 9 + 1) > 0 ? '#FFD257' : BROWN) } }, 18);
  g.ball(0.055, { at: [0, 0.065, 0.025], c: '#FFE9A8' }, 12); g.ball(1, { at: [0, 0.135, 0.02], s: [0.055, 0.045, 0.04], c: '#FFC94A' }, 12);
  for (const s of [-1, 1]) { g.ball(0.017, { at: [s * 0.036, 0.15, 0.045], c: BROWN }, 7); g.taper([[s * 0.02, 0.17, 0.03], [s * 0.04, 0.215, 0.04], [s * 0.075, 0.23, 0.04]], () => 0.006, { c: BROWN }, 6, 4); }
  if (o.pollen) for (const s of [-1, 1]) g.ball(0.028, { at: [s * 0.075, -0.05, 0.03], c: '#FF9E1C' }, 8);
}
const topWings = (s: 1 | -1) => (g: Geo): void => { g.blade([[0, 0, 0], [s * 0.08, -0.05, 0.01], [s * 0.13, -0.14, 0.01]], t => 0.045 * Math.sin(Math.PI * Math.min(1, t * 0.74 + 0.2)), 0.005, { c: '#EAF6FF', glow: 0.3 }, 7, [0, 0, 1]); };

/** The way of the dance: straight on shaking the tail, round by one side, straight on again, round by the other. */
const RUN = 0.5, LOOP = 0.26;
function danceAt(u: number, lean: number): { x: number; y: number; a: number; run: boolean } {
  const s = (u * 2) % 2, side = s < 1 ? 1 : -1, v = s % 1;
  let x = 0, y = 0, a = 0, run = false;
  if (v < 0.42) { const k = v / 0.42; y = lerp(-RUN / 2, RUN / 2, k); run = true; }
  else { const k = (v - 0.42) / 0.58, th = k * Math.PI; x = side * Math.sin(th) * LOOP; y = Math.cos(th) * RUN * 0.5; a = -side * th; const n = side * Math.max(0, Math.sin(th)); x = n * LOOP; }
  const c = Math.cos(-lean), n = Math.sin(-lean);
  return { x: x * c - y * n, y: x * n + y * c, a: a - lean, run };
}
const LEAN = 0.62, DANCE_Y = 0.66;
/** The dance floor: a piece of comb with a bee on it that goes round in an eight. `with`: { arrow } = the way it points lights up. */
const dance: PaperThing = {
  parts: [
    { build: g => { topBee(g, { pollen: true }); }, mat: PAPER },
    { build: topWings(1), mat: VEIL, at: [0.03, 0.05, 0.05] }, { build: topWings(-1), mat: VEIL, at: [-0.03, 0.05, 0.05] },
    { build: g => {
      const R = (e: number): P2[] => Array.from({ length: 30 }, (_, i) => { const a = (i / 30) * TAU, r = 0.56 + 0.025 * Math.sin(a * 5 + 1) + e; return [Math.cos(a) * r, DANCE_Y + Math.sin(a) * r]; });
      g.extrude(R(0.028), 0.03, { at: [0, 0, -0.03], c: WHITE }, 0); g.extrude(R(0), 0.03, { at: [0, 0, -0.02], c: { y: ['#C9782A', '#E8A03C'] } }, 0);
      cells(g, 0.062, [-0.56, DANCE_Y - 0.54, 0.6, DANCE_Y + 0.58], 0.0, (x, y) => Math.hypot(x, y - DANCE_Y) < 0.5, (_x, _y, i) => [mix('#D98E30', '#EDAE4C', hash01(i * 3.3)), 0]);
    }, mat: PAPER },
    { build: (g, _c, o = {}) => { // the way it leaves behind
      for (let i = 0; i < 46; i++) { const p = danceAt(i / 46, LEAN); g.ball(p.run ? 0.017 : 0.012, { at: [p.x, DANCE_Y + p.y, 0.016], c: p.run ? '#FFFFFF' : '#FFF3C4', glow: 0.8 }, 6); }
      if (o.arrow) { const a = -LEAN; g.extrude(put([[-0.02, 0.24], [0.02, 0.24], [0.02, 0.42], [0.065, 0.42], [0, 0.52], [-0.065, 0.42], [-0.02, 0.42]], 0, DANCE_Y, a), 0.012, { at: [0, 0, 0.02], c: '#FF7A3C', glow: 0.7 }, 0); }
    }, mat: LIT },
    { build: g => { g.box(0.05, 0.16, 0.05, { at: [0, 0.07, -0.05], c: '#A86A34' }, 0.01); g.ball(1, { at: [0, 0.015, -0.03], s: [0.24, 0.035, 0.12], c: '#C98A4A' }, 14); } },
  ],
  move: (parts, t) => {
    const p = danceAt((t * 0.16) % 1, LEAN), w = p.run ? Math.sin(t * 34) * 0.2 : 0;
    parts[0]!.position.set(p.x, DANCE_Y + p.y, 0.05); parts[0]!.rotation.z = p.a + w; parts[0]!.scale.setScalar(1.3);
    for (const [i, s] of [[1, 1], [2, -1]] as const) {
      const c = Math.cos(p.a + w), n = Math.sin(p.a + w), lx = s * 0.04, ly = 0.04; parts[i]!.scale.setScalar(1.3);
      parts[i]!.position.set(p.x + lx * c - ly * n, DANCE_Y + p.y + lx * n + ly * c, 0.1); parts[i]!.rotation.z = p.a + w + s * (0.1 + Math.sin(t * 40) * (p.run ? 0.22 : 0.08));
    }
  },
};

/** What the dance means: the hive, the sun above, and the flowers as far to one side of it as the dance leans. */
const danceMap: PaperThing = {
  parts: [
    { build: g => {
      const card = (e: number): P2[] => [[-0.52 - e, 0.06 - e], [0.52 + e, 0.06 - e], [0.52 + e, 1.24 + e], [-0.52 - e, 1.24 + e]];
      g.extrude(card(0.028), 0.02, { at: [0, 0, -0.02], c: WHITE }, 0.004); g.extrude(card(0), 0.016, { at: [0, 0, 0], c: { y: ['#A9DCF2', '#8CCBEE'] } }, 0);
      g.extrude([[-0.52, 0.06], [0.52, 0.06], [0.52, 0.32], [0.2, 0.4], [-0.15, 0.34], [-0.52, 0.42]], 0.008, { at: [0, 0, 0.012], c: { y: ['#66B964', '#8ED27C'] } }, 0);
      // the hive
      for (const [y, w, h] of [[0.2, 0.15, 0.06], [0.27, 0.16, 0.06], [0.34, 0.13, 0.055], [0.4, 0.08, 0.05]] as const) g.ball(1, { at: [-0.18, y, 0.03], s: [w, h, 0.03], c: { y: ['#D9933A', '#F7C766'] } }, 14);
      g.ball(1, { at: [-0.18, 0.24, 0.06], s: [0.04, 0.036, 0.01], c: BROWN }, 10);
      // the sun, right above it
      for (let i = 0; i < 10; i++) g.extrude(put([[-0.022, 0.12], [0.022, 0.12], [0, 0.175]], -0.18, 1.05, (i / 10) * TAU), 0.008, { at: [0, 0, 0.014], c: '#FFB24E' }, 0);
      g.ball(1, { at: [-0.18, 1.05, 0.02], s: [0.1, 0.1, 0.014], c: { y: ['#FFC04A', '#FFE07A'] }, glow: 0.5 }, 20);
      const D = 0.62, fx = -0.18 + Math.sin(LEAN) * D, fy = 0.4 + Math.cos(LEAN) * D;
      for (const [dx, dy, r, c] of [[0, 0, 0.1, '#FF9CC0'], [0.13, -0.08, 0.075, '#FFFFFF'], [0.02, -0.17, 0.07, '#C9A4F2'], [0.16, 0.09, 0.06, '#FFC23C']] as const) daisy(g, fx + dx, fy + dy, r, 7, c, '#FFD25E', 0.02, { edge: 0.005 });
      for (let i = 0; i < 9; i++) g.ball(0.011, { at: [-0.18, 0.5 + i * 0.048, 0.018], c: '#FFFFFF' }, 6);
    }, mat: PAPER },
    { build: g => { for (let i = 0; i < 6; i++) { const d = 0.12 + i * 0.062; g.extrude(put([[-0.014, -0.02], [0.014, -0.02], [0.014, 0.02], [-0.014, 0.02]], -0.18 + Math.sin(LEAN) * d, 0.4 + Math.cos(LEAN) * d, -LEAN), 0.01, { at: [0, 0, 0.026], c: '#FF7A3C', glow: 0.6 }, 0); } }, mat: LIT },
    { build: g => { g.ball(0.034, { at: [0, 0, 0], s: [0.8, 1.3, 0.8], c: '#FFD257' }, 10); g.ball(1, { at: [0, -0.012, 0.008], s: [0.029, 0.01, 0.026], c: BROWN }, 8); for (const s of [-1, 1]) g.ball(1, { at: [s * 0.035, 0.012, 0.005], s: [0.03, 0.016, 0.006], c: '#EAF6FF' }, 8); }, mat: LIT },
  ],
  move: (parts, t) => { const u = (t * 0.32) % 1, d = 0.1 + clamp01(u * 1.25) * 0.44; parts[2]!.position.set(-0.18 + Math.sin(LEAN) * d + Math.sin(t * 9) * 0.008, 0.4 + Math.cos(LEAN) * d, 0.06); parts[2]!.rotation.z = -LEAN; parts[2]!.scale.setScalar(smoothstep(0, 0.08, u) * smoothstep(1, 0.94, u)); },
};

/** A comb that fills with honey, one cell after another, while a bee works on it. */
const comb: PaperThing = {
  parts: [
    { build: g => {
      const out = (e: number): P2[] => [[-0.52 - e, 1.12 + e], [0.52 + e, 1.12 + e], [0.55 + e, 0.72], [0.4 + e, 0.3 - e * 0.5], [0.1, 0.06 - e], [-0.22, 0.12 - e], [-0.48 - e, 0.42 - e * 0.5]];
      g.extrude(out(0.028), 0.03, { at: [0, 0, -0.03], c: WHITE }, 0); g.extrude(out(0), 0.03, { at: [0, 0, -0.02], c: { y: ['#C9782A', '#EDA944'] } }, 0);
      g.box(1.2, 0.09, 0.09, { at: [0, 1.16, -0.02], c: { y: ['#A86A34', '#C98A4E'] } }, 0.014); for (const s of [-1, 1]) g.box(0.06, 1.16, 0.06, { at: [s * 0.62, 0.58, -0.03], c: { y: ['#A86A34', '#C98A4E'] } }, 0.012);
    } },
    ...[0, 1, 2].map(k => ({ mat: k ? LIT : PAPER, build: (g: Geo): void => { cells(g, 0.075, [-0.5, 0.14, 0.56, 1.1], 0.0, (x, y, i) => inComb(x, y) && (k === 0 || (y > 0.36 && Math.floor(hash01(i * 5.3) * 2.6) + 1 === k)), () => (k === 0 ? ['#C97A2C', 0] : ['#FFA514', 0.4])); } })),
  ],
  move: (parts, t) => { const T = since(parts, t); for (const k of [2, 3]) { const a = smoothstep((k - 2) * 1.4 + 0.3, (k - 2) * 1.4 + 1.5, T); parts[k]!.position.z = lerp(-0.03, 0.004, a); } },
};
function inComb(x: number, y: number): boolean { return y > 0.2 + Math.max(0, x - 0.05) * 0.75 + Math.max(0, -x - 0.2) * 0.9 && Math.abs(x + 0.01) < 0.47 && y < 1.08; }

/** A flower pot. `with`: { kind: 0 … 3 } the flowers; { grow } = they come up. */
const pot: PaperThing = {
  parts: [
    { build: (g, c = '#D9774A') => {
      g.turned([[0, 0], [0.17, 0], [0.2, 0.1], [0.25, 0.3], [0.255, 0.31]], { c: { y: [shade(c, 0.14), lighten(c, 0.1)] } }, 24, 3); g.cyl(0.29, 0.275, 0.08, { at: [0, 0.33, 0], c: lighten(c, 0.14) }, 24); g.cyl(0.25, 0.25, 0.02, { at: [0, 0.365, 0], c: '#7A5238' }, 20);
      for (let i = 0; i < 7; i++) { const a = -1.2 + i * 0.4; g.ball(1, { at: [Math.sin(a) * 0.225, 0.17, Math.cos(a) * 0.225], s: [0.02, 0.02, 0.012], c: '#FFF3D6' }, 7); }
    } },
    { build: (g, _c, o = {}) => {
      const k = Number(o.kind ?? 0), cs = [['#FF9CC0', '#FFFFFF', '#FF7FA8'], ['#FFC23C', '#FF9E2C', '#FFDD6E'], ['#B9A2F5', '#8FB8F5', '#D9C6FF'], ['#FF8A74', '#F5F0FF', '#FFC23C']][k % 4]!;
      for (const [x, h, r, i] of [[0, 0.62, 0.15, 0], [-0.2, 0.42, 0.13, 1], [0.2, 0.46, 0.13, 2], [-0.09, 0.26, 0.09, 2], [0.12, 0.22, 0.09, 1]] as const) {
        strip(g, [[x * 0.3, 0], [x * 0.7, h * 0.5], [x, h]], () => 0.012, '#6FBF6A', -0.03 + i * 0.012, { edge: 0, n: 8 });
        paperLeaf(g, x * 0.5, h * 0.36, x < 0 ? 0.9 : -0.9, 0.16, 0.05, '#7FCB74', -0.02 + i * 0.012, { edge: 0.006, vein: false });
        daisy(g, x, h, r, 9, cs[i]!, k === 1 ? '#B5643A' : '#FFC23C', i * 0.022, { edge: 0.007, turn: i });
      }
    }, mat: PAPER, at: [0, 0.36, 0.02] },
  ],
  move: (parts, t, o) => { const k = o.grow ? 0.15 + 0.85 * smoothstep(0.4, 2.4, since(parts, t)) : 1; parts[1]!.scale.setScalar(k); parts[1]!.rotation.z = Math.sin(t * 1.3) * 0.03; },
};

export const BEE_PROPS: Record<string, PaperThing> = { film_bee: bee, squash_flower: flower, bee_dance: dance, bee_map: danceMap, honeycomb: comb, flower_pot: pot };
