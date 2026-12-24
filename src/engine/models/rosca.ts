/**
 * What the long table of the Rosca de Reyes is made of. The table that waits on the plaza (props/reyes.ts) and its game
 * (world/reyes.ts) are the same pieces. The bread is counted in turns: `f` 0 = its far side, clockwise to 1. Its middle is
 * the origin of everything here; +z looks at whoever plays.
 */
import * as THREE from 'three';
import type { RoscaTop } from '../../data/schema';
import { Geo, type V3 } from '../kit/geo';
import { clamp01, smoothstep } from '../kit/math';
import { lighten, mix, shade } from '../kit/palette';
import { finish } from './aguaKit';
import { GOLD, TAU, WOOD, WOOD_D, WOOD_L, bead, grad, grad2, lbox } from './props/common';
import { toppingGeo } from './reyesBits';

/** The top of the table (half its length and half its depth) and the ring of bread on its platter. */
export const TABLE = { y: 0.44, a: 1.62, b: 1.24 }, RING = { R: 0.6, r: 0.172, y: 0.472 }, PLACES = 16;
/** Eight places round the table, in the order in which they are taken: the player, Nana Coco, and the rest to both sides. */
export const SEATS = [-16.4, 16.4, -49, 49, -82, 82, -115, 115].map(d => {
  const a = (d * Math.PI) / 180, s = Math.sin(a), c = Math.cos(a), x = s * 1.92, z = -c * 1.52;
  return { x, z, yaw: Math.atan2(-x, -z) * 0.7, plate: [s * 1.33, TABLE.y, -c * 1.035] as V3, a };
});
/** A point of the ring, `out` from its middle and `y` over the platter. */
export const onRing = (f: number, out: number, y: number): V3 => [Math.sin(f * TAU) * out, y, -Math.cos(f * TAU) * out];

// ───────────────────────────── the bread ─────────────────────────────

const lumps = (f: number, a: number): number => 0.5 * Math.sin(TAU * 5 * f + 1.3 + Math.sin(a) * 1.2) + 0.3 * Math.sin(TAU * 9 * f - 2 * a + 0.6) + 0.2 * Math.sin(TAU * 16 * f + 3 * a + 2.1);
const FOOT = 0.058;
/** The skin of the bread at turn `f` and `a` round it (0 = outwards, π/2 = up): how far from the middle, how high. `k` 0 = raw dough … 1 = baked. */
function skin(f: number, a: number, k: number): [number, number] {
  const c = Math.cos(a), s = Math.sin(a), r = RING.r * (0.8 + 0.2 * k) * (1 + (0.014 + 0.032 * k) * lumps(f, a));
  return [RING.R + c * r, FOOT + (s >= 0 ? Math.pow(s, 0.95) * r * (0.8 + 0.16 * k) : -Math.pow(-s, 0.5) * FOOT)];
}
/** How high the bread is there. */
export const crest = (f: number, k: number): number => skin(f, Math.PI / 2, k)[1];

const C = (h: string): THREE.Color => new THREE.Color(h), RAW = [C('#EBCB98'), C('#F9E6C2'), C('#FFF6E0')] as const, BAKED = [C('#F6CF90'), C('#E8A152'), C('#C2702F'), C('#A9561F')] as const, PALE = C('#FBE0AC');
function crust(p: THREE.Vector3, k: number): THREE.Color {
  const f = Math.atan2(p.x, -p.z) / TAU, out = Math.hypot(p.x, p.z) - RING.R, a = Math.atan2(p.y - FOOT, out), n = lumps(f, a);
  const raw = p.y / 0.17, q = clamp01(p.y / 0.225 + n * 0.09);
  const dough = raw < 0.5 ? RAW[0].clone().lerp(RAW[1], smoothstep(0, 0.5, raw)) : RAW[1].clone().lerp(RAW[2], smoothstep(0.5, 1, raw + n * 0.18));
  if (k <= 0) return dough;
  const gold = q < 0.42 ? BAKED[0].clone().lerp(BAKED[1], smoothstep(0.06, 0.42, q)) : q < 0.8 ? BAKED[1].clone().lerp(BAKED[2], smoothstep(0.42, 0.8, q)) : BAKED[2].clone().lerp(BAKED[3], smoothstep(0.8, 1.08, q));
  // where it swelled the most the crust opened, and the crumb shows paler
  const open = Math.pow(Math.max(0, Math.sin(TAU * 11 * f + 2.4 * Math.sin(TAU * 3 * f) + a * 1.4)), 5) * smoothstep(0.2, 0.36, q) * (1 - smoothstep(0.6, 0.8, q));
  gold.lerp(PALE, open * 0.62);
  return k >= 1 ? gold : dough.lerp(gold, k);
}
const seeded = (i: number, s: number): number => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

/** A piece of the bread, from turn `from` to `to` (a whole ring when they are a turn apart), where it lies. Its shape has the same corners for every `k`. `bite` = how deep teeth went into its `from` end. */
export function breadGeo(from: number, to: number, k: number, bite = 0): Geo {
  const g = new Geo(), whole = to - from > 0.9999, nf = Math.max(4, Math.round((to - from) * 96)), na = 20, cols = whole ? nf : nf + 1, pos: number[] = [], idx: number[] = [];
  const teeth = (j: number): number => (bite / (TAU * RING.R)) * (0.15 + 0.85 * Math.abs(Math.sin((j / na) * TAU * 1.5 + 0.35)));
  for (let i = 0; i < cols; i++) for (let j = 0; j < na; j++) { const f = from + ((to - from) * i) / nf + (i < 4 ? teeth(j) * (1 - i / 4) : 0); { const [o, y] = skin(f, (j / na) * TAU, k); pos.push(...onRing(f, o, y)); } }
  for (let i = 0; i < nf; i++) for (let j = 0; j < na; j++) { const a = i * na + j, b = i * na + ((j + 1) % na), c = ((i + 1) % cols) * na + j, d = ((i + 1) % cols) * na + ((j + 1) % na); idx.push(a, b, d, a, d, c); }
  const shell = new THREE.BufferGeometry(); shell.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); shell.setIndex(idx);
  g.add(shell, { c: { fn: p => crust(p, k) } });
  if (!whole) for (const end of [0, 1]) { // the crumb, where it was cut
    const f = end ? to : from, cp: number[] = [], ci: number[] = [], cc: THREE.Color[] = [], S = [1, 0.93, 0.82, 0.58, 0.3], t: V3 = [Math.cos(f * TAU), 0, Math.sin(f * TAU)], way = end ? 1 : -1;
    S.forEach((q, r) => { for (let j = 0; j < na; j++) {
      const [o, y] = skin(f, (j / na) * TAU, k), n = seeded(j + r * 31, end + Math.round(f * 48)), dent = r > 1 ? (n - 0.5) * 0.008 * way : 0, at = onRing(end ? f : f + teeth(j) * q + (bite / (TAU * RING.R)) * 1.05 * (1 - q), RING.R + (o - RING.R) * q, 0.1 + (y - 0.1) * q);
      cp.push(at[0] + t[0] * dent, at[1], at[2] + t[2] * dent);
      cc.push(r === 0 ? crust(new THREE.Vector3(...at), k).clone() : r === 1 ? C('#EDB56A') : C('#FFEFC6').lerp(C('#F3D394'), n * 0.75));
    } });
    cp.push(...onRing(end ? f : f + (bite / (TAU * RING.R)) * 1.05, RING.R, 0.1)); cc.push(C('#FCE6B4'));
    const mid = S.length * na;
    const tri = (a: number, b: number, c: number): void => { if (end) ci.push(a, b, c); else ci.push(a, c, b); };
    for (let r = 0; r < S.length; r++) for (let j = 0; j < na; j++) { const a = r * na + j, b = r * na + ((j + 1) % na); if (r === S.length - 1) tri(a, b, mid); else { tri(a, b, b + na); tri(a, b + na, a + na); } }
    const cap = new THREE.BufferGeometry(); cap.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); cap.setIndex(ci);
    let i = 0; g.add(cap, { c: { fn: () => cc[i++]! } });
    if (!bite || end) for (let n = 0; n < 9; n++) { // its little holes
      const o = (seeded(n, 7 + end) - 0.5) * 0.2, y = 0.045 + seeded(n, 3 + end) * 0.12, at = onRing(f, RING.R + o, y);
      bead(g, { at: [at[0] + t[0] * 0.001 * way, at[1], at[2] + t[2] * 0.001 * way], rot: [0, -f * TAU, 0], s: [0.0035, 0.007 + seeded(n, 5) * 0.007, 0.008 + seeded(n, 9) * 0.008], c: '#E9BE78' }, 6, 4);
    }
  }
  // sugar that was thrown over it before it went into the oven
  for (let i = 0; i < 230; i++) {
    const f = (i + seeded(i, 1)) / 230, at = [f, f + 1, f - 1].find(q => q > from + 0.004 && q < to - 0.004); if (at === undefined) continue;
    const u = seeded(i, 2) + seeded(i, 8) - 1, a = Math.PI * (0.5 + 0.36 * u), [o, y] = skin(at, a, k), s = Math.max(0.0001, 0.0066 * k * (0.6 + 0.8 * seeded(i, 4)));
    g.add(new THREE.OctahedronGeometry(1, 0), { at: onRing(at, o, y + 0.002), rot: [seeded(i, 5) * 3, seeded(i, 6) * 3, 0], s, c: '#FFFDF6', glow: 0.12 });
  }
  return g;
}

/** Baked crust and candied fruit shine; raw dough does not (`gloss` 0). */
export function glaze(gloss: { value: number } = { value: 1 }): THREE.MeshLambertMaterial {
  return finish({ wrap: 0.42, rim: 0.7 }, { key: 'glaze', uniforms: { uGloss: gloss }, pars: 'uniform float uGloss;', code: /* glsl */ `
{
  vec3 vd = normalize( vViewPosition ); float s = saturate( dot( normal, normalize( vd + normalize( vec3( -0.42, 0.8, 0.42 ) ) ) ) ), lum = saturate( dot( outgoingLight, vec3( 0.5 ) ) );
  outgoingLight += vec3( 1.0, 0.95, 0.85 ) * ( smoothstep( 0.86, 1.0, s ) * 0.09 + pow( s, 110.0 ) * 0.42 ) * uGloss * ( 0.15 + lum );
}
` });
}

const bentOver = new Map<RoscaTop, Geo>();
/** A topping as it lies over the round back of the bread: its foot on the crest at the origin, x across the ring. */
export function toppingOn(what: RoscaTop): Geo {
  let g = bentOver.get(what);
  if (!g) {
    g = toppingGeo(what); const r = RING.r * 1.02, P = g.pos, N = g.nor;
    for (let i = 0; i < P.length; i += 3) {
      const x = Math.max(-r * 0.92, Math.min(r * 0.92, P[i]!)), y = P[i + 1]!, a = Math.asin(x / r), s = Math.sin(a), c = Math.cos(a), nx = N[i]!, ny = N[i + 1]!;
      P[i] = s * (r + y); P[i + 1] = (c * (r + y) - r) * 0.96; N[i] = nx * c + ny * s; N[i + 1] = ny * c - nx * s;
    }
    bentOver.set(what, g);
  }
  return g;
}
export const SHINY: ReadonlySet<RoscaTop> = new Set<RoscaTop>(['cherry', 'red', 'green', 'orange', 'fig']);
/** The turn of a topping round y so that its x goes across the ring there. */
export const across = (f: number): number => Math.PI / 2 - f * TAU;
/** Where the topping of place `n` lies when the bread is cut at `cuts` (turns): never under the knife. */
export function placeAt(n: number, cuts: readonly number[]): number {
  const f = (n + 0.5) / PLACES, room = 0.019;
  let near = 1; for (const c of cuts) { const d = f - c - Math.round(f - c); if (Math.abs(d) < Math.abs(near)) near = d; }
  return Math.abs(near) < room ? f + (near < 0 ? -room - near : room - near) : f;
}

// ───────────────────────────── the table ─────────────────────────────

/** A closed line round the table, `s` times its size, moved by `w` (its own folds). */
const edge = (t: number, s = 1, w = 0): [number, number] => { const c = Math.cos(t), n = Math.sin(t), p = 2 / 2.25; return [(TABLE.a * s + w) * Math.sign(c) * Math.abs(c) ** p, (TABLE.b * s + w) * Math.sign(n) * Math.abs(n) ** p]; };
function loft(g: Geo, rows: ((t: number) => V3)[], c: string | { fn: (p: THREE.Vector3, n: THREE.Vector3, t: number) => THREE.Color }, seg = 160): void { // (from near, fewer sides are seen as corners)
  const pos: number[] = [], idx: number[] = [];
  for (const r of rows) for (let i = 0; i < seg; i++) pos.push(...r((i / seg) * TAU));
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < seg; i++) { const a = r * seg + i, b = r * seg + ((i + 1) % seg); idx.push(a, a + seg, b + seg, a, b + seg, b); }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); g.add(q, { c });
}
/** A flat little flower: petals and its heart, on whatever it is turned to (its face is +y). */
function flower(g: Geo, at: V3, r: number, c: string, rot: V3 = [0, 0, 0], n = 5, heart = '#FFD75E'): void {
  const f = new Geo();
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; f.disc(r * 0.46, { at: [Math.sin(a) * r * 0.55, 0.0012 * (i % 2), Math.cos(a) * r * 0.55], c }, 9); }
  f.disc(r * 0.34, { at: [0, 0.0035, 0], c: heart }, 9);
  g.merge(f, { at, rot });
}

const CLOTH = '#FFF9EE', BAND = '#EF6C93';
const folds = (t: number): number => 0.5 * Math.sin(t * 14) + 0.3 * Math.sin(t * 9 + 1.7) + 0.2 * Math.sin(t * 23 + 0.4);
/** Four legs and the white cloth with its embroidered border. */
export function tableGeo(): Geo {
  const g = new Geo(), Y = TABLE.y;
  for (const [x, z] of [[-1.1, -0.72], [1.1, -0.72], [-1.1, 0.72], [1.1, 0.72]] as const) g.turned([[0.05, 0], [0.062, 0.03], [0.04, 0.08], [0.058, Y * 0.42], [0.05, Y * 0.7], [0.066, Y - 0.05]], { at: [x, 0, z], c: grad2(WOOD_D, 0.14, 0.1) }, 10, 3);
  const flat = (s: number, y: number) => (t: number): V3 => { const [x, z] = edge(t, s); return [x, y, z]; };
  const hang = (y: number, out: number, wave: number) => (t: number): V3 => { const [x, z] = edge(t, 1, out + folds(t) * wave); return [x, y, z]; };
  loft(g, [flat(0.87, Y), flat(0.5, Y), flat(0.001, Y)], CLOTH, 100);
  loft(g, [flat(0.992, Y + 0.001), flat(0.87, Y + 0.001)], BAND);
  loft(g, [flat(0.876, Y + 0.004), flat(0.864, Y + 0.004)], '#FFD25E');
  const fall = (lo: string, hi: string) => ({ fn: (p: THREE.Vector3): THREE.Color => { const k = folds(Math.atan2(p.z / TABLE.b, p.x / TABLE.a)); return mix(lo, hi, clamp01(0.55 + k * 0.6)); } });
  loft(g, [hang(Y - 0.165, 0.05, 0.022), hang(Y - 0.07, 0.03, 0.012), hang(Y - 0.02, 0.014, 0.004), flat(0.992, Y + 0.001)], fall(shade(CLOTH, 0.1).getStyle(), CLOTH));
  loft(g, [hang(Y - 0.235, 0.062, 0.03), hang(Y - 0.165, 0.0505, 0.022)], fall(shade(BAND, 0.14).getStyle(), BAND));
  // the hem: half moons in five colours, like cut paper; and flowers over the border
  const HEM = ['#FFD25E', '#5EC6D8', '#FF9C6B', '#7ED08F', '#B49AF0'], n = 44;
  const around = (i: number, of: number, y: number, out: number, wave: number): { at: V3; yaw: number } => {
    const t = (i / of) * TAU, [x, z] = edge(t, 1, out + folds(t) * wave), [x1, z1] = edge(t + 0.01, 1, out + folds(t + 0.01) * wave); return { at: [x, y, z], yaw: Math.atan2(-(z1 - z), x1 - x) + Math.PI };
  };
  for (let i = 0; i < n; i++) { const q = around(i, n, Y - 0.235, 0.064, 0.03); const m = new Geo(); m.add(new THREE.CircleGeometry(0.098, 10, Math.PI, Math.PI), { s: [1, 0.72, 1], c: HEM[i % 5]! }); g.merge(m, { at: q.at, rot: [0, q.yaw, 0] }); }
  for (let i = 0; i < 26; i++) { const t = ((i + 0.5) / 26) * TAU, [x, z] = edge(t, 0.932); flower(g, [x, Y + 0.005, z], 0.052, i % 2 ? '#FFFFFF' : '#FFE9A8', [0, t * 3, 0], 5, i % 2 ? '#FFD25E' : '#FF8A5C'); }
  return g;
}

const COBALT = '#3D66C9', GLAZED = '#FDFBFF';
/** The big platter of painted clay, as from Puebla: blue leaves round its rim and a flower in the middle, where the ring leaves it to be seen. */
export function platterGeo(): Geo {
  const g = new Geo(), y = TABLE.y;
  g.turned([[0, 0.006], [0.5, 0.008], [0.78, 0.016], [0.86, 0.036], [0.872, 0.043], [0.866, 0.036], [0.78, 0.004], [0.5, 0]], { at: [0, y + 0.002, 0], c: GLAZED }, 56, 3);
  const top = (r: number): number => y + 0.0045 + (r < 0.5 ? 0.0065 + r * 0.004 : r < 0.78 ? 0.0085 + ((r - 0.5) / 0.28) * 0.008 : 0.0165 + ((r - 0.78) / 0.08) * 0.02);
  g.ring(0.868, 0.0085, { at: [0, y + 0.0445, 0], c: COBALT }, 64, 6);
  for (let i = 0; i < 36; i++) { const a = (i / 36) * TAU, s = Math.sin(a), c = Math.cos(a), leaf = i % 3 !== 0;
    if (leaf) g.blade([[s * 0.795, top(0.795) + 0.001, c * 0.795], [s * 0.82, top(0.82) + 0.001, c * 0.82], [s * 0.85, top(0.85) + 0.001, c * 0.85]], t => 0.022 * Math.sin(Math.PI * (0.12 + t * 0.8)), 0.0012, { c: i % 3 === 1 ? COBALT : '#5E8BE0' }, 4);
    else flower(g, [s * 0.822, top(0.822) + 0.002, c * 0.822], 0.028, '#FFC53D', [0, a, 0], 5, '#E8713C'); }
  // the flower inside
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, s = Math.sin(a), c = Math.cos(a), t = top(0.2) + 0.001;
    g.blade([[s * 0.07, t, c * 0.07], [s * 0.18, t, c * 0.18], [s * 0.315, t, c * 0.315]], q => 0.068 * Math.sin(Math.PI * Math.min(1, 0.08 + q * 0.9)), 0.0012, { c: i % 2 ? COBALT : '#5E8BE0' }, 7);
    g.blade([[s * 0.11, t + 0.0014, c * 0.11], [s * 0.18, t + 0.0014, c * 0.18], [s * 0.25, t + 0.0014, c * 0.25]], q => 0.024 * Math.sin(Math.PI * (0.1 + q * 0.85)), 0.001, { c: '#DCE8FF' }, 5);
    const b = a + TAU / 16; g.disc(0.02, { at: [Math.sin(b) * 0.33, t + 0.0005, Math.cos(b) * 0.33], c: '#FFC53D' }, 10); }
  g.disc(0.074, { at: [0, top(0) + 0.0025, 0], c: '#FFC53D' }, 20); g.disc(0.042, { at: [0, top(0) + 0.0045, 0], c: '#E8713C' }, 16);
  return g;
}

export const PLATE_COLORS = ['#EF6C93', '#3D9BE0', '#F5A623', '#4FB878', '#9B7FE0', '#EF6C93', '#3D9BE0', '#F5A623'];
/** A little plate and its mug of hot chocolate (`mug` = which side it stands on; 0 = none), base at y = 0. */
export function plateGeo(c: string, mug: -1 | 0 | 1): Geo {
  const g = new Geo();
  g.turned([[0, 0.006], [0.1, 0.007], [0.142, 0.018], [0.15, 0.023], [0.143, 0.014], [0.1, 0], [0, 0]], { c: GLAZED }, 28, 2);
  g.ring(0.146, 0.0055, { at: [0, 0.0225, 0], c }, 30, 5);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; g.disc(0.0085, { at: [Math.sin(a) * 0.121, 0.0155, Math.cos(a) * 0.121], rot: [0.2 * Math.cos(a), 0, -0.2 * Math.sin(a)], c: i % 2 ? '#FFC53D' : c }, 7); }
  if (mug) {
    const m = new Geo();
    m.turned([[0.03, 0], [0.043, 0.006], [0.052, 0.04], [0.05, 0.085], [0.054, 0.096], [0.048, 0.094]], { c: { y: [shade(c, 0.2), lighten(c, 0.08)] } }, 18, 3);
    m.hoop(0.026, 0.0085, { at: [0.063, 0.05, 0], c: shade(c, 0.06) }, 14, 6);
    m.disc(0.0485, { at: [0, 0.086, 0], c: '#8A5A3C' }, 16);
    for (const [x, z, r] of [[0.012, 0.004, 0.019], [-0.016, 0.012, 0.015], [-0.006, -0.018, 0.014]] as const) bead(m, { at: [x, 0.09, z], s: [r, 0.008, r], c: '#FFF3E2' }, 8, 4);
    g.merge(m, { at: [0.2 * mug, 0, 0.035], rot: [0, mug > 0 ? 0.5 : Math.PI - 0.5, 0] });
  }
  return g;
}

/** Bowls of clay with what goes on the bread, along the near side. */
export function bowlsGeo(): Geo {
  const g = new Geo();
  const bowl = (x: number, z: number, c: string, fill: (b: Geo) => void): void => {
    const b = new Geo();
    b.turned([[0.05, 0], [0.07, 0.006], [0.098, 0.045], [0.108, 0.075], [0.1, 0.077], [0.088, 0.05], [0.04, 0.02]], { c: { y: [shade(c, 0.18), lighten(c, 0.1)] } }, 22, 3);
    b.ring(0.104, 0.007, { at: [0, 0.077, 0], c: lighten(c, 0.3) }, 24, 5);
    fill(b); g.merge(b, { at: [x, TABLE.y + 0.002, z] });
  };
  const heap = (b: Geo, what: RoscaTop, n: number, s: number): void => { for (let i = 0; i < n; i++) { const a = i * 2.4, r = 0.013 * i ** 0.62 + (i ? 0.02 : 0); b.merge(toppingGeo(what), { at: [Math.sin(a) * r, 0.078 - r * 0.32, Math.cos(a) * r], rot: [0.3 * Math.sin(a * 3), a * 1.7, 0.25 * Math.cos(a * 2)], s }); } };
  // (along the near side: nobody sits there)
  bowl(-0.74, 0.92, '#4FB0C9', b => heap(b, 'cherry', 9, 0.62)); bowl(0.74, 0.92, '#F2A33C', b => { heap(b, 'red', 6, 0.6); heap(b, 'green', 5, 0.55); });
  bowl(-0.4, 1.045, '#EF6C93', b => { b.ball(0.095, { at: [0, 0.052, 0], s: [1, 0.55, 1], c: { y: ['#EFE4F0', '#FFFFFF'] } }, 14); b.capsule(0.009, 0.15, { at: [0.045, 0.12, 0.01], rot: [0, 0, -0.75], c: grad(WOOD, 0.1) }, 6); });
  bowl(0.4, 1.045, '#7E9BE8', b => heap(b, 'orange', 6, 0.6));
  return g;
}

/** The glass bell it bakes under, base at y = 0: the glass itself, and its golden rim and knob. */
export function domeGeo(): { glass: Geo; gold: Geo } {
  const glass = new Geo(), gold = new Geo();
  glass.turned([[0.845, 0], [0.85, 0.12], [0.8, 0.3], [0.64, 0.46], [0.4, 0.555], [0.12, 0.592], [0.001, 0.595]], { c: '#E9F6FF' }, 56, 6);
  gold.ring(0.848, 0.016, { at: [0, 0.012, 0], c: { y: ['#D99A2B', '#FFE08A'] } }, 64, 8);
  gold.turned([[0.001, 0.587], [0.075, 0.59], [0.05, 0.612], [0.026, 0.63], [0.05, 0.655], [0.058, 0.685], [0.04, 0.712], [0.001, 0.72]], { c: { y: ['#D99A2B', '#FFE8A6'] } }, 22, 3);
  gold.star(0.06, 0.024, { at: [0, 0.772, 0], c: { y: [GOLD, '#FFF3C2'] }, glow: 0.25 }, 5, 0.5);
  return { glass, gold };
}

/** The bread knife: its edge down along x, the tip at −x, the middle of the blade at the origin. */
export function knifeGeo(): Geo {
  const g = new Geo(), o: [number, number][] = [[0.24, 0.046], [-0.2, 0.046], [-0.25, 0.03], [-0.262, 0.012]];
  for (let i = 0; i <= 16; i++) o.push([-0.25 + i * 0.0306, i % 2 ? 0.011 : 0]);
  g.extrude(o, 0.012, { at: [0, 0, 0], c: { y: ['#FFFFFF', '#C9D8EC'] } }, 0.0025, 1);
  g.capsule(0.027, 0.17, { at: [0.35, 0.03, 0], rot: [0, 0, Math.PI / 2 - 0.05], s: [1, 1, 0.72], c: { y: [WOOD_D, WOOD_L] } }, 12);
  for (const x of [0.3, 0.35, 0.4]) bead(g, { at: [x, 0.031, 0.0185], s: [0.008, 0.008, 0.004], c: GOLD }, 8, 5);
  lbox(g, 0.024, 0.062, 0.026, { at: [0.245, 0.024, 0], c: GOLD }, 0.007);
  return g;
}

/** Where it can be cut: a dashed line of icing over the back of the bread, across it (x, outwards), and a bead beside it on the platter. The foot at the crest. */
export function markGeo(): Geo {
  const g = new Geo(), r = RING.r + 0.006;
  for (let i = -2; i <= 2; i++) { const a = i * 0.36; g.capsule(0.0098, 0.03, { at: [Math.sin(a) * r, (Math.cos(a) * r - RING.r) * 0.97, 0], rot: [0, 0, -(Math.PI / 2 + a)], c: '#FFFFFF', glow: 0.4 }, 9); }
  const x = RING.r + 0.092, y = 0.024 - crest(0, 1);
  bead(g, { at: [x, y, 0], s: 0.029, c: { y: ['#F2558F', '#FF93BE'] }, glow: 0.3 }, 16, 12); g.ring(0.031, 0.0065, { at: [x, y - 0.012, 0], c: '#FFFFFF', glow: 0.3 }, 6, 18);
  return g;
}

/** A slit in the crust: a line of crumb over the bread's section there, thin along the ring (z). Its foot at the platter. */
export function slitGeo(f: number): Geo {
  const path = Array.from({ length: 15 }, (_, i): V3 => { const [o, y] = skin(f, Math.PI * (0.06 + (0.88 * i) / 14), 1); return [o - RING.R, y - 0.004, 0]; });
  return new Geo().taper(path, t => 0.021 * Math.sin(Math.PI * (0.08 + 0.84 * t)) ** 0.5, { c: '#FFE6B4', glow: 0.3 }, 10);
}
/** The arrow that shows a good place to cut, its tip at the origin. */
export function arrowGeo(): Geo {
  const g = new Geo(), gold = { y: ['#FFB52E', '#FFE489'] as [string, string] };
  g.cone(0.056, 0.08, { at: [0, 0.04, 0], rot: [Math.PI, 0, 0], c: gold, glow: 0.5 }, 14);
  g.capsule(0.019, 0.05, { at: [0, 0.1, 0], c: gold, glow: 0.5 }, 10);
  return g;
}
