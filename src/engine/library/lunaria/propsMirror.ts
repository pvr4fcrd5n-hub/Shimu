/** Mirrors whole, empty and in pieces. (The Moon Mirror is ./mirror.ts.) */
import * as THREE from 'three';
import type { Geo, V3 } from '../../kit/geo';
import { TAU, hash01, lerp } from '../../kit/math';
import { mix } from '../../kit/palette';
import { GLASS, LIT } from './kit';
import { dab, flag, flat, halo, line, place, soft, stick, twinkle, type Things } from './propsKit';

// the opening of the frame
const RX = 0.262, RY = 0.35, CY = 0.485, LEAN: V3 = [-0.1, 0, 0.045];
const SHADE = '#94A8DC', LIGHT = '#F8FBFF', EDGE = '#C6D4F4';
const rim = (a: number, k = 1): [number, number] => [Math.cos(a) * RX * k, CY + Math.sin(a) * RY * k];

/** A scroll of silver: a stem that ends in a spiral. */
const scroll = (g: Geo, x: number, y: number, s: number, turn: number, d: 1 | -1, r = 0.017): void => {
  const pts: V3[] = [];
  for (let i = 0; i <= 14; i++) { const t = i / 14, a = t * 7.4, k = s * (1 - t * 0.86), X = (1 - t * 0.35) * s - Math.cos(a) * k, Y = Math.sin(a) * k; pts.push([x + d * (X * Math.cos(turn) - Y * Math.sin(turn)), y + X * Math.sin(turn) + Y * Math.cos(turn), 0.01]); }
  g.taper(pts, t => r * (1 - t * 0.45), { c: { y: [SHADE, LIGHT] } }, 20, 5, false); g.ball(r * 1.15, { at: pts[14], c: LIGHT }, 7);
};
/** The oval silver frame with its scrolls, its feet and a blue drop on top. */
function frame(g: Geo): void {
  g.hoop(1, 0.15, { at: [0, CY, -0.004], s: [RX + 0.032, RY + 0.032, 0.24], c: { y: [SHADE, LIGHT] } }, 40, 7); g.hoop(1, 0.055, { at: [0, CY, 0.022], s: [RX + 0.004, RY + 0.004, 0.24], c: { y: ['#7E8AC6', EDGE] } }, 36, 5);
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU + 0.12, [x, y] = [Math.cos(a) * (RX + 0.036), CY + Math.sin(a) * (RY + 0.036)]; g.ball(0.0135, { at: [x, y, 0.036], c: i % 2 ? '#FFFFFF' : '#C9D2F8' }, 6); }
  for (const d of [1, -1] as const) {
    scroll(g, d * 0.045, CY + RY + 0.055, 0.052, 0.12, d); scroll(g, d * 0.2, CY + RY * 0.84, 0.045, -0.5, d, 0.015); scroll(g, d * (RX + 0.055), CY - 0.075, 0.036, 1.35, d, 0.013);
    // feet
    scroll(g, d * 0.1, 0.105, 0.062, -0.5, d, 0.023); g.ball(1, { at: [d * 0.19, 0.03, 0.01], s: [0.055, 0.03, 0.07], c: soft(EDGE) }, 12);
  }
  g.ball(1, { at: [0, CY + RY + 0.075, 0.012], s: [0.036, 0.05, 0.022], c: { y: ['#4F9FE8', '#C4F0FF'] }, glow: 0.4 }, 14); g.hoop(1, 0.2, { at: [0, CY + RY + 0.075, 0.008], s: [0.042, 0.056, 0.05], c: LIGHT }, 18, 6);
  g.ball(1, { at: [0, CY - RY - 0.035, 0.028], s: [0.05, 0.026, 0.02], c: soft(EDGE) }, 12);
}

/** A piece of mirror with its bright cut edge, facing the reader. */
const shard = (g: Geo, pts: [number, number][], z: number, tone = 0): void => {
  const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length, my = pts.reduce((s, p) => s + p[1], 0) / pts.length, inner = pts.map(([x, y]) => [mx + (x - mx) * 0.86, my + (y - my) * 0.86] as [number, number]);
  g.extrude(pts, 0.016, { at: [0, 0, z], c: { y: ['#C6D6FA', '#FFFFFF'] } }, 0); g.extrude(inner, 0.006, { at: [0, 0, z + 0.011], c: { y: [mix('#7FB4EA', '#A694EC', tone), mix('#DDF5FF', '#EBDDFF', tone)] } }, 0);
  const s = Math.hypot(pts[0][0] - mx, pts[0][1] - my) * 0.3; line(g, [[mx - s, my - s * 0.8], [mx + s, my + s * 0.9]], s * 0.36, z + 0.017, '#FFFFFF', 0, 1); line(g, [[mx - s * 0.1, my - s * 1.0], [mx + s * 0.9, my - s * 0.05]], s * 0.16, z + 0.017, '#FFFFFF', 0, 1);
};
/** A bit of the oval that still hangs from the frame: its arc and the broken side. */
const hanging = (a0: number, a1: number, broken: [number, number][]): [number, number][] => [...Array.from({ length: 11 }, (_, i) => rim(lerp(a0, a1, i / 10), 0.99)), ...broken];
/** Broken pieces on the ground. */
const PIECES: readonly { at: V3; rot: V3; s: number; k: number }[] = [
  { at: [-0.3, 0.02, 0.02], rot: [-1.15, 0.1, 0.4], s: 0.15, k: 0 }, { at: [-0.08, 0.03, 0.1], rot: [-1.1, -0.2, -0.3], s: 0.15, k: 0.6 }, { at: [0.19, 0.02, 0.0], rot: [-1.05, 0.25, 0.9], s: 0.16, k: 0.2 }, { at: [0.36, 0.015, 0.12], rot: [-1.2, 0, 0.1], s: 0.1, k: 0.9 },
  { at: [0.07, 0.015, 0.2], rot: [-1.25, 0, 0.6], s: 0.095, k: 0.1 }, { at: [-0.2, 0.012, 0.2], rot: [-1.2, 0, -0.6], s: 0.08, k: 0.8 }, { at: [-0.4, 0.012, 0.16], rot: [-1.2, 0, 1.2], s: 0.065, k: 0.3 }, { at: [0.02, 0.02, -0.08], rot: [-1.05, 0, 0.2], s: 0.12, k: 0.45 },
];
const scatter = (g: Geo, dx: number, k: number, some = PIECES.length): void => { for (let i = 0; i < some; i++) { const P = PIECES[i], n = i % 3 === 2 ? 4 : 3; place(g, { at: [dx + P.at[0] * k, P.at[1] + P.s * 0.32, P.at[2]], rot: P.rot, s: P.s }, p => shard(p, Array.from({ length: n }, (_, j) => { const a = ((j + hash01(i * 7 + j) * 0.55) / n) * TAU, r = 0.62 + hash01(i * 3 + j * 5) * 0.42; return [Math.cos(a) * r * 1.35, Math.sin(a) * r * 0.95] as [number, number]; }), 0, P.k)); } };
const GLINTS: readonly V3[] = [[-0.27, 0.12, 0.08], [0.2, 0.14, 0.07], [0.05, 0.08, 0.24], [0.38, 0.07, 0.16]];
const glints = GLINTS.map(at => ({ at, mat: LIT, build: (g: Geo) => twinkle(g, [0, 0, 0], 0.055, '#FFFFFF') }));
const blink = (m: THREE.Object3D, t: number, i: number): void => { m.scale.setScalar(Math.max(0.001, Math.pow(Math.max(0, Math.sin(t * 1.5 + i * 1.7)), 3))); m.rotation.z = t * 0.3; };

// ───────────────────────────── the mirror sewn with silver ─────────────────────────────

const HUB: [number, number] = [-0.085, CY + 0.13], SEAMS = [0.55, 1.4, 2.3, 3.2, 4.1, 4.9, 5.75];
const seamAt = (i: number, t: number): [number, number] => { const [x, y] = rim(SEAMS[i], 0.985), w = Math.sin(t * Math.PI) * 0.022 * (i % 2 ? 1 : -1); return [lerp(HUB[0], x, t) + w * Math.sin(SEAMS[i]), lerp(HUB[1], y, t) - w * Math.cos(SEAMS[i])]; };
function stitches(g: Geo, z: number): void {
  SEAMS.forEach((_, i) => {
    line(g, Array.from({ length: 6 }, (_u, k) => seamAt(i, k / 5)), 0.0085, z, '#EEF2FF', 0, 12);
    const l = Math.hypot(seamAt(i, 1)[0] - HUB[0], seamAt(i, 1)[1] - HUB[1]), n = Math.round(l / 0.05);
    for (let k = 1; k < n; k++) { const p = seamAt(i, k / n), q = seamAt(i, (k + 0.3) / n), a = Math.atan2(q[1] - p[1], q[0] - p[0]) + 1.25, h = 0.018; stick(g, [p[0] - Math.cos(a) * h, p[1] - Math.sin(a) * h, z + 0.004], [p[0] + Math.cos(a) * h, p[1] + Math.sin(a) * h, z + 0.004], 0.0048, '#FFFFFF', 0, 5); }
  });
  for (const t of [0.34, 0.66]) SEAMS.forEach((_, i) => { const a = seamAt(i, t), b = seamAt((i + 1) % SEAMS.length, t), m: [number, number] = [lerp((a[0] + b[0]) / 2, HUB[0], 0.16), lerp((a[1] + b[1]) / 2, HUB[1], 0.16)]; line(g, [a, m, b], 0.006, z, '#DCE5FF', 0, 8); });
}
const dew = (g: Geo, z: number): void => { for (const t of [0.34, 0.66]) SEAMS.forEach((_, i) => { const [x, y] = seamAt(i, t), r = 0.0115 + 0.006 * hash01(i * 3 + t * 9); g.ball(r, { at: [x, y, z], c: { y: ['#8FD0FA', '#FFFFFF'] } }, 6); }); g.ball(0.017, { at: [HUB[0], HUB[1], z], c: '#FFFFFF' }, 9); };
/** What the sewn mirror shows: a room with its lamp on. */
function room(g: Geo): void {
  const z = 0.004, fl = CY - 0.2;
  g.add(new THREE.RingGeometry(0.0001, 1, 36, 7), { at: [0, CY, z], s: [RX, RY, 1], c: { fn: p => { const y = CY + p.y * RY, x = p.x * RX, d = Math.hypot((x - 0.06) / 0.26, (y - CY - 0.02) / 0.3); return mix(y < fl ? '#D9804E' : '#F6A65A', '#FFF0B4', Math.max(0, 1 - d) * (y < fl ? 0.5 : 1)); } } });
  // a window with the night in it, a table, the lamp and an armchair
  dab(g, -0.115, CY + 0.1, z + 0.004, 0.066, 0.078, '#FFF6E0', 0, 0, 20); dab(g, -0.115, CY + 0.1, z + 0.007, 0.054, 0.065, '#5A62C4', 0, 0, 20); dab(g, -0.1, CY + 0.12, z + 0.01, 0.018, 0.018, '#FFF1C0', 0, 0, 10); flat(g, [[-0.119, CY + 0.034], [-0.111, CY + 0.034], [-0.111, CY + 0.166], [-0.119, CY + 0.166]], z + 0.011, '#FFF6E0');
  flat(g, [[0.0, fl + 0.075], [0.16, fl + 0.075], [0.16, fl + 0.1], [0, fl + 0.1]], z + 0.008, '#9A5A48'); for (const x of [0.02, 0.13]) flat(g, [[x, fl - 0.03], [x + 0.016, fl - 0.03], [x + 0.016, fl + 0.08], [x, fl + 0.08]], z + 0.006, '#8A4E44');
  flat(g, [[0.072, fl + 0.1], [0.092, fl + 0.1], [0.088, fl + 0.18], [0.076, fl + 0.18]], z + 0.009, '#E8705E'); flat(g, [[0.018, fl + 0.17], [0.146, fl + 0.17], [0.112, fl + 0.262], [0.052, fl + 0.262]], z + 0.012, ['#FFFBE0', '#FFDF7A']);
  dab(g, -0.105, fl + 0.05, z + 0.008, 0.075, 0.085, '#E0607E', 0, 0, 16); dab(g, -0.105, fl + 0.0, z + 0.011, 0.085, 0.045, '#F58FA6', 0, 0, 16); dab(g, 0.12, fl + 0.12, z + 0.011, 0.018, 0.02, '#5FB8C8', 0, 0, 8);
}

export const MIRRORS: Things = {
  empty_frame: g => place(g, { at: [0, 0, 0.03], rot: LEAN }, frame),

  broken_mirror: {
    parts: [
      { build: g => place(g, { at: [0, 0, 0.0], rot: LEAN }, frame) },
      { build: g => {
        place(g, { at: [0, 0, 0.0], rot: LEAN }, s => {
          shard(s, hanging(2.55, 4.1, [[-0.06, CY - 0.21], [0.0, CY - 0.1], [-0.1, CY - 0.06], [-0.13, CY + 0.06]]), -0.004, 0.2); shard(s, hanging(0.1, 1.35, [[0.08, CY + 0.2], [0.05, CY + 0.12], [0.14, CY + 0.08]]), -0.004, 0.7);
        });
        place(g, { at: [0, 0, 0.13] }, s => scatter(s, 0, 0.86, 7));
      } },
      ...glints.map(b => ({ ...b, at: [b.at[0], b.at[1], b.at[2] + 0.14] as V3 })),
    ],
    move: (p, t) => GLINTS.forEach((_, i) => blink(p[2 + i], t, i)),
  },

  shards: { parts: [{ build: g => scatter(g, 0, 1) }, ...glints], move: (p, t) => GLINTS.forEach((_, i) => blink(p[1 + i], t, i)) },

  stitched_mirror: {
    parts: [
      { build: g => place(g, { rot: LEAN, s: 1.08 }, frame) },
      { mat: GLASS, build: (g, _c, o) => { if (!flag(o, 'lit')) place(g, { rot: LEAN, s: 1.08 }, s => { s.add(new THREE.RingGeometry(0.0001, 1, 36, 5), { at: [0, CY, 0.004], s: [RX, RY, 1], c: { fn: p => mix('#6F7ED0', '#D3ECFF', Math.max(0, Math.min(1, 0.5 + p.y * 0.45 + p.x * 0.2))) } }); }); } },
      { mat: LIT, build: (g, _c, o) => place(g, { rot: LEAN, s: 1.08 }, s => { s.quad(0, 0, { c: '#FFFFFF' }); if (flag(o, 'lit')) room(s); stitches(s, 0.022); dew(s, 0.03); }) },
      halo([0, 0.55, -0.12], 0.74, '#FFB85A', 0.62, o => flag(o, 'lit')), halo([0, 0.55, -0.12], 0.62, '#9FB6FF', 0.4, o => !flag(o, 'lit')),
      ...([[-0.05, 0.6, 0.02], [0.13, 0.74, 0.0], [0.09, 0.36, 0.05]] as V3[]).map(at => ({ at, mat: LIT, build: (g: Geo) => twinkle(g, [0, 0, 0], 0.05) })),
    ],
    move: (p, t) => { p[3].scale.setScalar(1 + 0.05 * Math.sin(t * 2)); for (let i = 0; i < 3; i++) blink(p[5 + i], t * 0.8, i); },
  },

  mirror_piece: {
    parts: [
      { build: g => place(g, { at: [0, 0.115, 0], rot: [-0.25, 0.1, 0.18] }, s => { // the sea and many pockets have rounded its edges
        const pts: [number, number][] = Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * TAU, r = 0.1 * (1 + 0.16 * Math.cos(a * 3 + 0.6) + 0.07 * Math.cos(a * 5)); return [Math.cos(a) * r * 0.88, Math.sin(a) * r]; });
        s.extrude(pts, 0.03, { c: { y: ['#A9BCF0', '#FFFFFF'] } }, 0.01); s.extrude(pts.map(([x, y]) => [x * 0.84, y * 0.84] as [number, number]), 0.006, { at: [0, 0, 0.017], c: { y: ['#7FA8EC', '#E4F8FF'] }, glow: 0.4 }, 0);
        line(s, [[-0.045, -0.02], [0.025, 0.055]], 0.022, 0.022, '#FFFFFF', 0, 1); line(s, [[-0.022, -0.042], [0.045, 0.028]], 0.009, 0.022, '#FFFFFF', 0, 1);
      }) },
      { at: [0.05, 0.185, 0.03], mat: LIT, build: g => twinkle(g, [0, 0, 0], 0.06) }, halo([0, 0.12, -0.05], 0.24, '#9FC4FF', 0.45),
    ],
    move: (p, t) => { p[1].scale.setScalar(0.55 + 0.45 * Math.sin(t * 1.8)); p[1].rotation.z = 0.25 * Math.sin(t); },
  },
};
