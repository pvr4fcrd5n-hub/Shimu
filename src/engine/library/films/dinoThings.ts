/** The things of the film about the dinosaurs: the little buses that measure, the rock from space, the dust, who hid under the ground, the flowers that came back, and what is left in the stone. */
import * as THREE from 'three';
import type { Geo } from '../../kit/geo';
import { TAU, clamp01, hash01, lerp, smoothstep } from '../../kit/math';
import { lighten, mix, shade } from '../../kit/palette';
import { WHITE, noise2, ridge, type PaperThing } from '../paperKit';
import { HALO, LIT, VEIL, band, cut } from '../lunaria/kit';
import { SKIN, arc, blinks, eye, fernTrunk, frond, hide, lid, limb, print3, puppet, round, spots, wide } from './dinoKit';
import { button, flat, grass, since, type P2 } from './lifeKit';
import { glide, num, recall, shine } from './skyKit';

type Part = PaperThing['parts'][number];

// ───────────────────────────── to measure with ─────────────────────────────

/** A little bus of the city, 0.94 long; with `row`, three of them one behind the other: 2.9, like the long neck. */
const oneBus = (n: number): Part[] => { const X = n * 0.97; return [
    { build: (g, tint, o) => {
      if (n && !o?.row) return;
      const c = o?.row ? ['#F2B33D', '#3FA99A', '#E8788E'][n + 1]! : tint ?? '#3FA99A';
      const W = 0.47, body = (e: number): P2[] => [[-W - e, 0.1 - e], [W + e, 0.1 - e], [W + e, 0.3], [W - 0.03 + e, 0.44 + e], [W - 0.08 + e * 0.5, 0.47 + e], [-W + 0.05 - e * 0.5, 0.47 + e], [-W - e, 0.43 + e * 0.5]];
      g.extrude(body(0.022), 0.02, { at: [0, 0, -0.03], c: WHITE }, 0); g.extrude(body(0), 0.12, { at: [0, 0, 0.03], c: { y: [shade(c, 0.08), lighten(c, 0.12)] } }, 0.02);
      flat(g, [[-W + 0.012, 0.19], [W - 0.012, 0.19], [W - 0.012, 0.235], [-W + 0.012, 0.235]], 0.092, '#FFF6E0');
      for (let i = 0; i < 5; i++) { const x = -0.385 + i * 0.142; g.box(0.112, 0.125, 0.012, { at: [x, 0.345, 0.09], c: { y: ['#8FD3EE', '#E6F8FF'] }, glow: 0.2 }, 0.01); }
      g.box(0.1, 0.27, 0.012, { at: [0.33, 0.275, 0.09], c: { y: ['#8FD3EE', '#E6F8FF'] }, glow: 0.2 }, 0.01); g.box(0.012, 0.27, 0.008, { at: [0.33, 0.275, 0.098], c: shade(c, 0.12) }, 0);
      button(g, W - 0.028, 0.17, 0.088, 0.02, 0.026, 0.014, '#FFE68A', 8); g.box(0.2, 0.034, 0.05, { at: [0.1, 0.488, 0.02], c: lighten(c, 0.3) }, 0.01);
    }, mat: SKIN, at: [X, 0, 0] },
    ...[-0.27, 0.24].map((x): Part => ({ build: (g, _c, o) => { if (n && !o?.row) return; button(g, 0, 0, 0, 0.085, 0.085, 0.02, '#4A4468', 16); button(g, 0, 0, 0.014, 0.046, 0.046, 0.014, '#D9DCEC', 12); for (let i = 0; i < 4; i++) button(g, Math.cos(i * 1.57) * 0.026, Math.sin(i * 1.57) * 0.026, 0.026, 0.008, 0.008, 0.004, '#8E92B0', 6); }, mat: SKIN, at: [X + x, 0.095, 0.09] })),
  ]; };
const bus: PaperThing = {
  parts: [0, -1, 1].flatMap(oneBus),
  move(p, t) { for (let i = 0; i < 9; i++) if (i % 3) p[i]!.rotation.z = -t * 1.2; else p[i]!.position.y = 0.006 * Math.abs(Math.sin(t * 7 + i)); },
};

// ───────────────────────────── from space ─────────────────────────────

/** A rock as big as a mountain, with a soft tail of light. It turns very slowly. */
const asteroid: PaperThing = {
  parts: [
    { build: g => {
      const q = new THREE.IcosahedronGeometry(0.4, 5), P = q.getAttribute('position') as THREE.BufferAttribute, v = new THREE.Vector3(), pits = [[0.6, 0.35, 0.72, 0.3], [-0.5, 0.5, 0.7, 0.22], [-0.2, -0.55, 0.8, 0.26], [0.75, -0.5, 0.4, 0.2], [0.1, 0.05, 1, 0.16], [-0.85, -0.1, 0.5, 0.2], [0.2, 0.9, 0.2, 0.24], [-0.3, 0.2, -0.9, 0.3], [0.6, -0.3, -0.7, 0.26]].map(([x, y, z, r]) => ({ d: new THREE.Vector3(x, y, z).normalize(), r: r! }));
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).normalize(); let k = 1 + 0.16 * Math.sin(v.x * 3.1 + 1) * Math.cos(v.y * 2.7) + 0.09 * Math.sin(v.z * 5 + v.y * 4);
        for (const c of pits) { const a = v.angleTo(c.d) / c.r; k += a < 1 ? -0.1 * (1 - a * a) : 0.035 * Math.exp(-((a - 1.1) ** 2) * 20); }
        v.multiplyScalar(0.4 * k); P.setXYZ(i, v.x * 1.15, v.y * 0.95, v.z);
      }
      const m = q; m.computeVertexNormals();
      g.add(m, { c: { fn: p => { const d = p.clone().normalize(); let k = 0; for (const c of pits) k = Math.max(k, smoothstep(1, 0.55, d.angleTo(c.d) / c.r)); return mix(mix('#B7A2C2', '#DCC9D2', noise2(p.x * 6 + 4, p.y * 6)), '#7E6A98', k * 0.75); } } });
    }, mat: SKIN, at: [0, 0.6, 0] },
    { build: g => shine(g, 0.78, [0, 0, -0.04], '#FFC98A', 0.42, 0.3), mat: HALO, at: [0, 0.6, 0] },
    { build: g => { // the tail, up and to the left
      for (const [w, l, k, c] of [[0.36, 1.7, 0.3, '#FFB27A'], [0.24, 2.1, 0.34, '#FFE0A8'], [0.11, 2.4, 0.4, '#FFFFFF']] as const) {
        const q = new THREE.PlaneGeometry(1, 1, 24, 8), full = new THREE.Color(c); q.translate(0.5, 0, 0);
        const P = q.getAttribute('position') as THREE.BufferAttribute; for (let i = 0; i < P.count; i++) { const u = P.getX(i); P.setXY(i, u * l, P.getY(i) * 2 * w * (1 - u * 0.55) + 0.05 * Math.sin(u * 5) * u); P.setZ(i, u); }
        g.add(q, { rot: [0, 0, Math.PI * 0.84], s: [1, 1, 0.0001], c: { fn: p => { const u = p.z, y = Math.abs(p.y) / (w * (1 - u * 0.55)); return full.clone().multiplyScalar(k * Math.pow(1 - u, 1.5) * Math.max(0, 1 - y * y)); } } });
      }
    }, mat: HALO, at: [0, 0.6, -0.1] },
    ...Array.from({ length: 5 }, (_, i): Part => ({ build: g => button(g, 0, 0, 0, 0.022 + 0.008 * (i % 3), 0.02 + 0.008 * (i % 3), 0.02, '#D9C4DC', 7), mat: LIT })),
  ],
  move(p, t) {
    const y = 0.6 + Math.sin(t * 0.8) * 0.03; p[0]!.rotation.set(t * 0.09, t * 0.16, 0.2); for (const i of [0, 1, 2]) p[i]!.position.y = y; p[2]!.scale.setScalar(1 + 0.04 * Math.sin(t * 2.1));
    for (let i = 0; i < 5; i++) { const u = (t * 0.12 + i * 0.21) % 1, r = 0.5 + u * 1.3, a = Math.PI * 0.84 + (hash01(i * 3.3) - 0.5) * 0.5; p[3 + i]!.position.set(Math.cos(a) * r, y + Math.sin(a) * r, 0.02); p[3 + i]!.scale.setScalar(Math.max(0.001, Math.sin(Math.PI * u))); }
  },
};
/** Where Yucatán is on `film_earth` when it looks at us at longitude −89 (same units, same place). */
const YUC: [number, number, number] = [0.065, 0.93, 0.62];
const impact: PaperThing = {
  parts: [
    { build: g => shine(g, 0.2, [0, 0, 0], '#FFD98A', 0.9), mat: HALO, at: YUC },
    { build: g => shine(g, 0.06, [0, 0, 0.004], '#FFFFFF', 1.4), mat: HALO, at: YUC },
    ...[0, 1, 2].map((): Part => ({ build: g => { const full = new THREE.Color('#FFC27A'); g.add(new THREE.RingGeometry(0.72, 1, 48, 6), { rot: [-0.3, 0, 0], c: { fn: p => full.clone().multiplyScalar(0.42 * Math.sin(Math.PI * clamp01((Math.hypot(p.x, p.y) - 0.72) / 0.28)) ** 2) } }); }, mat: HALO, at: YUC })),
  ],
  move(p, t) {
    const s = since(p, t), on = smoothstep(0.2, 0.9, s); // it opens once, and then the rings go on, very softly
    p[0]!.scale.setScalar(Math.max(0.001, on * (1 + 0.5 * Math.exp(-((s - 1.1) ** 2) * 3) + 0.06 * Math.sin(t * 2.3)))); p[1]!.scale.setScalar(Math.max(0.001, on * (1 + 0.1 * Math.sin(t * 5))));
    for (let i = 0; i < 3; i++) { const u = (Math.max(0, s - 0.7) * 0.26 + i / 3) % 1, seen = s - 0.7 > (1 - i / 3) / 0.26 - 3.9; p[2 + i]!.visible = s > 0.7 && seen; p[2 + i]!.scale.setScalar(Math.max(0.001, 0.05 + 0.3 * u) * smoothstep(1, 0.7, u) + 0.001); }
  },
};
/** Soft banks of dust that go by, all along the page. */
const dust: PaperThing = {
  parts: Array.from({ length: 7 }, (_, i): Part => ({ build: g => {
    const c = ['#B7A6B4', '#C9B5B0', '#A79AB6'][i % 3]!;
    for (const [x, y, r] of [[0, 0, 0.36], [-0.42, -0.05, 0.26], [0.42, -0.03, 0.29], [0.18, 0.18, 0.26], [-0.18, 0.15, 0.25], [0.74, -0.09, 0.17], [-0.7, -0.1, 0.16]] as const) button(g, x, y, r * 0.1, r * 1.25, r * 0.8, 0.05, { y: [shade(c, 0.08), lighten(c, 0.24)] }, 16);
  }, mat: VEIL })),
  move(p, t, o) {
    const { v, dt } = recall('dust', t, [0]); v[0] = glide(v[0]!, num(o.thick, 1), 0.7, dt);
    p.forEach((q, i) => { const w = 5.2, x = ((hash01(i * 3.7) * w + i * 0.74 + t * (0.07 + 0.03 * (i % 3))) % w) - w / 2, rim = smoothstep(w / 2, w / 2 - 0.7, Math.abs(x)); q.position.set(x, 0.35 + (i % 4) * 0.52 + 0.05 * Math.sin(t * 0.6 + i), -0.2 + (i % 3) * 0.12); q.scale.setScalar(Math.max(0.001, v[0]! * rim * (0.85 + 0.3 * hash01(i * 7.1)))); });
  },
};

// ───────────────────────────── the valley ─────────────────────────────

/** A tree fern. `droop` 0 … 1 = without light its leaves hang; `low` = the leaves alone, from the ground. */
const treeFern: PaperThing = {
  parts: [
    { build: (g, _c, o) => { if (!o?.low) fernTrunk(g, 0, 0, 1.62, 0.07, '#A8765E', 0); } },
    ...Array.from({ length: 9 }, (_, i): Part => ({ build: (g, _c, o) => { const u = i / 8 - 0.5, k = num(o?.droop, 0); frond(g, 0, 0, -u * 2.7, (o?.low ? 0.62 : 0.86) * (1 - Math.abs(u) * 0.12), 0.75 + 0.5 * Math.abs(u), mix(i % 2 ? '#4FB878' : '#6CCB82', '#8E9C8E', k * 0.8), 0.02 + (i % 2) * 0.012 - Math.abs(u) * 0.01); }, mat: SKIN })),
  ],
  move(p, t, o) {
    const { v, dt } = recall(`fern${o.low ? 1 : 0}`, t, [o.droop ? 0.1 : 0]); v[0] = glide(v[0]!, num(o.droop, 0), 0.7, dt);
    const y = o.low ? 0.02 : 1.6, x = o.low ? 0 : 0.08;
    for (let i = 0; i < 9; i++) { const u = i / 8 - 0.5, q = p[1 + i]!; q.position.set(x, y, 0.01); q.rotation.z = Math.sin(t * 1.1 + i * 0.9) * 0.025 - v[0]! * (u === 0 ? 0.5 : Math.sign(u) * (1.0 - Math.abs(u) * 1.1)); q.scale.y = 1 - 0.1 * v[0]!; }
  },
};
/** The first flowers and ferns when the light comes back. `grow` 0 … 1. */
const newFlowers: PaperThing = {
  parts: Array.from({ length: 9 }, (_, i): Part => ({ build: g => {
    const h = 0.42 + 0.3 * hash01(i * 3.7), l = (hash01(i * 5.3) - 0.5) * 0.2, c = ['#FFB0CC', '#FFF3E6', '#FFD36A', '#C9A6F5'][i % 4]!;
    if (i % 3 === 2) { for (const a of [-0.9, -0.3, 0.35, 0.95]) frond(g, 0, 0, a, h * 0.85, 0.9, '#5FC47E', 0.01 + Math.abs(a) * 0.004, { n: 8, edge: 0.01 }); return; }
    limb(g, [[0, 0], [l * 0.3, h * 0.5], [l, h]], t => 0.016 * (1 - t * 0.3), { c: '#5FB56E', n: 6, ring: 3, edge: 0.008 });
    for (const s of [-1, 1]) limb(g, [[l * 0.2, h * 0.25], [l * 0.2 + s * 0.08, h * 0.42], [l * 0.2 + s * 0.17, h * 0.45]], round(() => 0.034, 0.4, 0.5), { c: { y: ['#4FA968', '#8FDB8E'] }, n: 5, ring: 3, flat: 0.2, edge: 0.007 });
    // like a magnolia: wide petals round a golden heart
    for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU, d: P2 = [Math.sin(a), Math.cos(a)]; limb(g, [[l, h], [l + d[0] * 0.065, h + d[1] * 0.065], [l + d[0] * 0.13, h + d[1] * 0.13]], round(wide(0.02, 0.048, 0.044), 0.2, 0.45), { c: { fn: p => mix(shade(c, 0.12), lighten(c, 0.4), clamp01(Math.hypot(p.x - l, p.y - h) / 0.13)) }, n: 5, ring: 3, flat: 0.3, z: 0.02 + (k % 2) * 0.006, edge: 0.008, back: 0.014 + (k % 2) * 0.006 }); }
    button(g, l, h, 0.036, 0.034, 0.034, 0.018, { y: ['#F29A3A', '#FFE08A'] }, 9);
  }, mat: SKIN, at: [lerp(-1.0, 1.0, i / 8) + (hash01(i) - 0.5) * 0.12, 0, (i % 3) * 0.14 - 0.14] })),
  move(p, t, o) {
    const { v, dt } = recall('flowers', t, [0]); v[0] = glide(v[0]!, num(o.grow, 1), 0.75, dt);
    p.forEach((q, i) => { const k = smoothstep(0, 1, clamp01(v[0]! * 1.7 - hash01(i * 2.9) * 0.7)); q.scale.set(0.25 + 0.75 * k, Math.max(0.001, k * (1 + 0.12 * Math.sin(Math.PI * k))), 0.3 + 0.7 * k); q.rotation.z = Math.sin(t * 1.4 + i * 1.3) * 0.045; });
  },
};
const MUD = '#6E5A78';
/** Three-toed footprints that go away, one after the other, from the reader to the hills. */
const footprints: PaperThing = {
  parts: Array.from({ length: 9 }, (_, i): Part => {
    const u = i / 8, x = -0.7 + 1.15 * Math.sin(u * 1.7) + (i % 2 ? 0.12 : -0.12), z = 0.75 - 1.95 * u, a = -0.62 + 0.5 * u, s = 0.34 - 0.08 * u;
    return { build: g => { print3(g, 0, 0, s, a, '#EFE6F0', 0, 0.035); print3(g, 0, 0, s, a, MUD, 0.006); print3(g, -0.012, -0.012, s * 0.86, a, '#8A7494', 0.011, -0.03); }, mat: LIT, at: [x, 0.02, z] };
  }),
  move(p, t) { const s = since(p, t); p.forEach((q, i) => { q.rotation.x = -Math.PI / 2; q.scale.setScalar(Math.max(0.001, smoothstep(0, 0.45, s - 0.3 - i * 0.32))); }); },
};

// ───────────────────────────── those who held on ─────────────────────────────

const turtle: PaperThing = {
  parts: [
    { build: g => {
      for (const [x, c] of [[-0.3, '#8FC487'], [0.24, '#8FC487']] as const) limb(g, [[x, 0.2], [x + (x > 0 ? 0.05 : -0.05), 0.0]], round(() => 0.085, 0.2, 0.15), { c: { y: [shade(c, 0.1), lighten(c, 0.1)] }, n: 7, ring: 6, z: 0.08, back: 0.02, edge: 0.013 });
      limb(g, [[-0.42, 0.13], [-0.56, 0.08]], t => 0.05 * (1 - t * 0.8), { c: '#8FC487', n: 5, ring: 4, edge: 0.012 });
      const sh = (e: number): P2[] => [[-0.48 - e, 0.13 - e], ...Array.from({ length: 21 }, (_, i): P2 => { const a = Math.PI * (1 - i / 20); return [Math.cos(a) * (0.47 + e), 0.16 + Math.sin(a) * (0.36 + e)]; }), [0.48 + e, 0.13 - e]];
      g.extrude(sh(0.02), 0.014, { at: [0, 0, -0.03], c: WHITE }, 0); g.add(new THREE.SphereGeometry(1, 22, 9, 0, Math.PI, 0, Math.PI / 2), { at: [0, 0.16, -0.02], s: [0.47, 0.36, 0.22], c: { y: ['#C9824E', '#EDB878'] } });
      for (const [x, y, r] of [[0, 0.36, 0.1], [-0.2, 0.3, 0.075], [0.2, 0.3, 0.075], [-0.34, 0.21, 0.05], [0.34, 0.21, 0.05], [-0.1, 0.2, 0.06], [0.1, 0.2, 0.06]] as const) { const zz = -0.02 + 0.22 * Math.sqrt(Math.max(0, 1 - (x / 0.47) ** 2 - ((y - 0.16) / 0.36) ** 2)); button(g, x, y, zz - 0.006, r, r * 0.86, 0.022, '#A8623E', 6); button(g, x, y, zz + 0.004, r * 0.74, r * 0.62, 0.02, '#F2C68A', 6); }
      limb(g, [[-0.47, 0.145], [0, 0.13], [0.47, 0.145]], round(() => 0.034, 0.06, 0.06), { c: '#F6DFA8', n: 8, ring: 4, z: 0.16, edge: 0, flat: 0.8 });
    }, mat: SKIN },
    { build: g => { limb(g, [[-0.18, -0.06], [0.0, 0.0], [0.09, 0.07], [0.17, 0.08]], round(wide(0.075, 0.07, 0.1, 0.09), 0.1, 0.35), { c: hide('#8FC487', '#F4F2C6', [-0.2, 1]), n: 14, ring: 8, flat: 0.8, back: -0.03 }); eye(g, 0.12, 0.1, 0.066, 0.034, '#8FC487'); arc(g, 0.19, 0.075, 0.05, 0.01, Math.PI + 0.5, TAU - 0.5, '#4F8A5E', 0.062); }, mat: SKIN, at: [0.48, 0.24, 0.03] },
    { build: g => lid(g, 0.034, '#8FC487'), mat: SKIN },
  ],
  move(p, t, o) { puppet(p, o); const k = 0.5 + 0.5 * Math.sin(t * 0.7), x = 0.42 + 0.07 * k, y = 0.22 + 0.03 * k; p[1]!.position.set(x, y, 0.03); p[2]!.position.set(x + 0.12, y + 0.1, 0.108); p[2]!.visible = blinks(t, 2); },
};
const frog: PaperThing = {
  parts: [
    { build: g => {
      const c = '#7CC95E', belly = '#F7F6CE';
      for (const s of [-1, 1]) { limb(g, [[s * 0.16, 0.12], [s * 0.33, 0.24], [s * 0.36, 0.06], [s * 0.3, 0.02]], round(wide(0.08, 0.09, 0.05, 0.04), 0.2, 0.1), { c: { y: [shade(c, 0.12), c] }, n: 12, ring: 6, z: -0.02, back: -0.04, edge: 0.014 }); for (const d of [-0.05, 0.01, 0.07]) limb(g, [[s * 0.31, 0.03], [s * (0.33 + d), 0.0]], round(() => 0.018, 0.2, 0.4), { c: lighten(c, 0.15), n: 4, ring: 3, z: 0.06, edge: 0 }); }
      limb(g, [[0, 0.02], [0, 0.18], [0, 0.4]], round(wide(0.2, 0.24, 0.2), 0.3, 0.4), { c: { fn: (p, n) => mix(c, belly, smoothstep(0.35, 0.75, n.z) * smoothstep(0.26, 0.16, p.y)) }, n: 14, ring: 12, flat: 0.75, back: -0.045 });
      for (const s of [-1, 1]) { limb(g, [[s * 0.1, 0.14], [s * 0.13, 0.02]], round(() => 0.032, 0.2, 0.3), { c, n: 5, ring: 4, z: 0.15, back: 0.13, edge: 0.008 }); button(g, s * 0.12, 0.41, 0.0, 0.086, 0.086, 0.07, c, 12); button(g, s * 0.12, 0.42, 0.05, 0.056, 0.06, 0.03, WHITE, 12); button(g, s * 0.115, 0.415, 0.072, 0.036, 0.042, 0.016, '#4A3B5C', 12); button(g, s * 0.115 + 0.012, 0.433, 0.084, 0.012, 0.014, 0.006, '#FFFFFF', 7); button(g, s * 0.165, 0.27, 0.115, 0.034, 0.022, 0.008, '#FF9DB2', 9); }
      arc(g, 0, 0.36, 0.13, 0.014, Math.PI + 0.55, TAU - 0.55, '#4F8A3E', 0.17); spots(g, [[-0.03, 0.41, 0.02], [0.03, 0.44, 0.015]], '#5FA84A', () => 0.07);
    }, mat: SKIN },
    { build: g => button(g, 0, 0, 0, 0.13, 0.095, 0.09, { y: ['#FFF9D6', '#F4EFB8'] }, 14), mat: SKIN, at: [0, 0.155, 0.13] },
    { build: g => { for (const s of [-1, 1]) lidOver(g, s * 0.12); }, mat: SKIN, at: [0, 0.415, 0.08] },
  ],
  move(p, t) { const k = 0.5 + 0.5 * Math.sin(t * 5), on = smoothstep(-0.2, 0.3, Math.sin(t * 0.8)); p[1]!.scale.setScalar(0.72 + 0.4 * k * on); p[0]!.scale.y = 1 + 0.02 * Math.sin(t * 2.5); p[2]!.visible = blinks(t, 4); },
};
function lidOver(g: Geo, x: number): void { button(g, x, 0, 0, 0.06, 0.064, 0.02, '#7CC95E', 12); arc(g, x, 0.016, 0.042, 0.012, Math.PI + 0.3, TAU - 0.3, '#4A3B5C', 0.022); }

/** One of the little furry ones, asleep and curled up. */
const curled = (c: string, belly: string): PaperThing['parts'][number]['build'] => g => {
  limb(g, [[0.18, 0.02], [0.33, 0.06], [0.33, 0.2], [0.18, 0.27]], round(t => 0.05 * (1 - t * 0.45), 0.05, 0.3), { c: { y: [shade(c, 0.1), lighten(c, 0.2)] }, n: 12, ring: 5, z: -0.02, back: -0.04, edge: 0.012 });
  limb(g, [[-0.16, 0.12], [0.0, 0.17], [0.18, 0.12]], round(wide(0.12, 0.17, 0.12), 0.45, 0.45), { c: hide(c, belly), n: 14, ring: 10, flat: 0.8, back: -0.045 });
  for (const [x, y] of [[-0.24, 0.235], [-0.12, 0.25]] as const) { button(g, x, y, 0.03, 0.054, 0.056, 0.02, shade(c, 0.05), 10); button(g, x, y, 0.045, 0.032, 0.034, 0.012, '#FFB9C4', 9); }
  limb(g, [[-0.34, 0.09], [-0.22, 0.13], [-0.08, 0.14]], round(wide(0.045, 0.1, 0.11), 0.2, 0.45), { c: hide(c, belly, [0, 1], 4), n: 12, ring: 8, flat: 0.8, z: 0.09, back: 0.04, edge: 0.01 });
  button(g, -0.335, 0.098, 0.125, 0.02, 0.018, 0.014, '#E4728A', 8); arc(g, -0.21, 0.165, 0.034, 0.011, Math.PI + 0.3, TAU - 0.3, '#4A3B5C', 0.178); button(g, -0.17, 0.1, 0.17, 0.026, 0.018, 0.008, '#FF9DB2', 8);
};
/** The ground cut like a cake: a warm round room with two little furry ones asleep. 2.5 wide; its grass is at 0.98. */
const TOP = 0.98;
const burrow: PaperThing = {
  parts: [
    { build: g => {
      const top = (x: number): number => TOP + 0.05 * Math.sin(x * 2.3 + 1) * smoothstep(1.3, 0.9, Math.abs(x));
      ridge(g, 1.28, top, { y: ['#6E5470', '#B08A78'] }, 0, 30, 0.03);
      for (const [y, c, s] of [[0.78, '#96707A', 0.6], [0.5, '#7E5E76', 2.1], [0.2, '#664C6C', 3.4]] as const) { const pts: P2[] = [[-1.28, 0]]; for (let i = 0; i <= 26; i++) { const x = lerp(-1.28, 1.28, i / 26); pts.push([x, y + 0.035 * Math.sin(x * 3 + s)]); } pts.push([1.28, 0]); flat(g, pts, 0.008 + (0.8 - y) * 0.006, { y: [shade(c, 0.08), lighten(c, 0.1)] }); }
      for (let i = 0; i < 15; i++) { const x = (hash01(i * 3.7) * 2 - 1) * 1.18, y = 0.08 + hash01(i * 7.3) * 0.75; if (Math.abs(x) > 0.86 || y < 0.1) button(g, x, y, 0.016, 0.03 + 0.03 * hash01(i), 0.024 + 0.016 * hash01(i + 3), 0.01, '#C2A6AC', 7, i); }
      // the way in, and the room
      const way: P2[] = [[0.42, 0.42], [0.72, 0.6], [0.86, 0.8], [0.93, 0.965]]; g.extrude(band(way, () => 0.135, 16), 0.004, { at: [0, 0, 0.02], c: '#D9B49A' }, 0); g.extrude(band(way, () => 0.11, 16), 0.004, { at: [0, 0, 0.024], c: { y: ['#5E4260', '#8A6478'] } }, 0);
      button(g, 0, 0.42, 0.019, 0.78, 0.385, 0.004, '#D9B49A', 32); button(g, 0, 0.42, 0.026, 0.75, 0.355, 0.004, { y: ['#A8746A', '#5E4260'] }, 32);
      grass(g, -1.26, 0.78, 34, 0.13, '#7FAE84', 0.03, 4, top); grass(g, 1.08, 1.26, 5, 0.12, '#7FAE84', 0.03, 8, top);
      for (const [x, l] of [[-0.5, 0.17], [-0.16, 0.12], [0.24, 0.15]] as const) limb(g, [[x, 0.86], [x + 0.03, 0.86 - l * 0.6], [x - 0.02, 0.86 - l]], t => 0.014 * (1 - t * 0.7), { c: '#C9A08A', n: 5, ring: 3, z: 0.03, edge: 0 });
      // a bed of dry leaves
      for (let i = 0; i < 17; i++) { const x = lerp(-0.6, 0.6, i / 16), y = 0.42 - 0.355 * Math.sqrt(1 - (x / 0.75) ** 2) + 0.012; limb(g, [[x - 0.07, y + 0.02], [x, y + 0.05 + 0.02 * hash01(i)], [x + 0.08, y + 0.02]], round(() => 0.03, 0.4, 0.4), { c: ['#A98A6E', '#947463', '#BCA07C'][i % 3]!, n: 5, ring: 3, flat: 0.3, z: 0.05 + (i % 3) * 0.02, edge: 0.005 }); }
    }, mat: SKIN },
    { build: g => shine(g, 0.56, [0, 0, 0], '#FFA35A', 0.1), mat: HALO, at: [0, 0.4, 0.04] },
    { build: curled('#B98A6E', '#F9E6CE'), mat: SKIN, at: [-0.27, 0.1, 0.1] },
    { build: g => { const h = curled('#8E8AA8', '#EDE9F4'); h(g); }, mat: SKIN, at: [0.28, 0.1, 0.14] },
  ],
  move(p, t) { p[1]!.scale.setScalar(1 + 0.03 * Math.sin(t * 1.2)); [2, 3].forEach((i, k) => { const b = Math.sin(t * 1.5 + k * 1.1); p[i]!.scale.set((k ? -1.24 : 1.24) * (1 + 0.012 * b), 1.24 * (1 + 0.045 * b), 1.2); }); },
};

// ───────────────────────────── what is left ─────────────────────────────

const BONE = '#FFF3DA', BONE_LO = '#D9BC94';
const bone = (g: Geo, pts: P2[], w: (t: number) => number, z = 0.05, n = 12): void => limb(g, pts, w, { c: { fn: (_p, k) => mix(BONE_LO, BONE, smoothstep(-0.7, 0.35, k.y * 0.6 + k.z * 0.5 - 0.1)) }, n, ring: 5, flat: 0.55, z, back: z - 0.018, edge: 0.012, edgeC: '#A8744E' });
/** A slab of the desert's rock with somebody in it. `shown` 0 … 1 = how much sand the brush has taken away. */
const slab: PaperThing = {
  parts: [
    { build: g => {
      const e: P2[] = [[-1.02, 0.02], [-1.08, 0.4], [-0.98, 0.86], [-0.9, 1.18], [-0.5, 1.3], [-0.05, 1.26], [0.42, 1.34], [0.86, 1.2], [1.0, 0.8], [1.08, 0.36], [1.0, 0.02]];
      cut(g, e, ['#B9744E', '#EDB584'], 0, { edge: 0.03 }); cut(g, e.map(([x, y]): P2 => [x * 0.93, 0.045 + y * 0.93]), ['#D9986A', '#F4C89A'], 0.012, { edge: 0 });
      for (const [y, c, s] of [[0.98, '#EBB07C', 0.4], [0.62, '#E2A06E', 1.9], [0.27, '#D28E62', 3.1]] as const) limb(g, Array.from({ length: 7 }, (_, i): P2 => [lerp(-0.94, 0.94, i / 6), y + 0.03 * Math.sin(i * 1.3 + s)]), round(() => 0.035, 0.05, 0.05), { c, n: 20, ring: 2, flat: 0.1, z: 0.018, edge: 0 });
      // the skull, with its crest like a comma
      const S = (x: number, y: number): P2 => [0.2 + x * 1.5, 0.72 + y * 1.5];
      bone(g, [S(0.1, 0.08), S(0.03, 0.22), S(-0.1, 0.32), S(-0.25, 0.3), S(-0.3, 0.18), S(-0.22, 0.12), S(-0.17, 0.17)], round(wide(0.12, 0.115, 0.115, 0.1, 0.075, 0.045, 0.03), 0.05, 0.12), 0.05, 26);
      bone(g, [S(-0.09, -0.02), S(0.05, 0.05), S(0.2, 0.0), S(0.36, -0.07)], round(wide(0.13, 0.19, 0.12, 0.1), 0.25, 0.2), 0.06, 16); bone(g, [S(-0.06, -0.1), S(0.1, -0.12), S(0.3, -0.14)], round(wide(0.06, 0.055, 0.05), 0.2, 0.2), 0.055, 10);
      button(g, ...S(0.055, 0.065), 0.158, 0.075, 0.075, 0.006, '#A8683F', 14); button(g, ...S(0.06, 0.06), 0.163, 0.052, 0.052, 0.006, '#7E4A38', 12); button(g, ...S(0.25, 0.0), 0.122, 0.035, 0.022, 0.006, '#A8683F', 9);
      // its neck and its back, bone by bone, and some ribs
      for (let i = 0; i < 10; i++) { const u = i / 9, x = lerp(0.0, -0.84, u), y = 0.62 - 0.24 * Math.sin(u * 2.3) + 0.06 * u, a = 0.9 - u * 1.1; bone(g, [[x - 0.035 * Math.sin(a) * 0, y - 0.05], [x, y + 0.05]], round(() => 0.044 - 0.012 * u, 0.3, 0.3), 0.045, 5); }
      for (let i = 0; i < 5; i++) { const x = -0.3 - i * 0.11, y = 0.37 + i * 0.008; bone(g, [[x, y], [x - 0.05, y - 0.11], [x + 0.01, y - 0.22 + i * 0.02]], t => 0.02 * (1 - t * 0.4), 0.04, 6); }
      print3(g, 0.72, 0.24, 0.2, -0.35, '#A8683F', 0.024);
    }, mat: SKIN },
    ...([[-0.62, 0.42, 0.42, 0.34], [-0.2, 0.92, 0.36, 0.3], [0.24, 1.0, 0.36, 0.3], [0.14, 0.52, 0.38, 0.28], [0.62, 0.62, 0.34, 0.34], [-0.3, 0.3, 0.34, 0.2]] as const).map(([x, y, a, b], i): Part => ({ build: g => { button(g, 0, 0, 0, a, b, 0.05, { y: ['#E2A874', '#F7D3A2'] }, 18); button(g, a * 0.5, -b * 0.4, 0.004, a * 0.55, b * 0.5, 0.05, '#F2C690', 14); for (let k = 0; k < 6; k++) button(g, (hash01(k * 3.1 + i) - 0.5) * a * 1.3, (hash01(k * 5.3 + i) - 0.5) * b * 1.2, 0.048, 0.014, 0.011, 0.006, '#C98E5E', 6); }, mat: SKIN, at: [x, y, 0.13] })),
    { build: g => { // the brush
      limb(g, [[0.05, 0.05], [0.2, 0.22], [0.36, 0.4]], round(wide(0.03, 0.024, 0.032), 0.05, 0.15), { c: { y: ['#C9583E', '#F08A5E'] }, n: 8, ring: 6, flat: 0.9, z: 0, edge: 0.012 }); limb(g, [[0.075, 0.08], [0.035, 0.035]], () => 0.045, { c: '#E3DCEB', n: 3, ring: 5, z: 0.004, edge: 0.01 });
      limb(g, [[0.04, 0.04], [-0.03, -0.035], [-0.1, -0.075]], wide(0.045, 0.062, 0.03), { c: { y: ['#FFF3D6', '#D9A86A'] }, n: 7, ring: 6, z: 0, edge: 0.012 });
    }, mat: SKIN },
  ],
  move(p, t, o) {
    const { v, dt } = recall('slab', t, [0]); v[0] = glide(v[0]!, num(o.shown, 1), 0.42, dt, 0.36);
    for (let i = 0; i < 6; i++) { const k = 1 - smoothstep(0, 1, clamp01(v[0]! * 6.2 - i)); p[1 + i]!.scale.set(Math.max(0.001, k), Math.max(0.001, k), Math.max(0.001, k)); p[1 + i]!.visible = k > 0.01; }
    const u = clamp01(v[0]!) * 5, i = Math.min(4, Math.floor(u)), k = smoothstep(0, 1, u - i), S = [[-0.62, 0.42], [-0.2, 0.92], [0.24, 1.0], [0.14, 0.52], [0.62, 0.62], [0.86, 0.5]] as const, busy = v[0]! < 0.97 ? 1 : 0.35;
    p[7]!.position.set(lerp(S[i]![0], S[i + 1]![0], k) + 0.1 * Math.sin(t * 6) * busy, lerp(S[i]![1], S[i + 1]![1], k) + 0.03 * Math.cos(t * 6) * busy, 0.27); p[7]!.rotation.z = 0.16 * Math.sin(t * 6 + 0.6) * busy;
  },
};

/** Longitude and latitude on the map of Yucatán. */
const XY = (lon: number, lat: number): P2 => [(lon + 89.0) * 0.56, 0.79 + (lat - 21.05) * 0.6];
const COAST = ([[-90.98, 19.2], [-90.7, 19.4], [-90.55, 19.85], [-90.48, 20.4], [-90.42, 20.86], [-90.28, 21.06], [-90.03, 21.17], [-89.66, 21.29], [-89.3, 21.33], [-88.9, 21.4], [-88.5, 21.5], [-88.15, 21.6], [-87.7, 21.52], [-87.35, 21.54], [-87.1, 21.6], [-86.84, 21.4], [-86.82, 21.05], [-87.06, 20.65], [-87.42, 20.25], [-87.46, 19.85], [-87.62, 19.5], [-87.6, 19.2]] as const).map(([a, b]) => XY(a, b));
const HOLE = XY(-89.55, 21.29), HR = 0.5;
/** Yucatán seen from above. `ring` 0 … 1: the cenotes light up one by one, and then the dots that go on under the sea. */
const craterMap: PaperThing = {
  parts: [
    { build: g => {
      const W = 1.26, H = 1.62, card = (e: number): P2[] => [[-W - e, 0.04 - e], [W + e, 0.04 - e], [W + e, H + e], [-W - e, H + e]];
      g.extrude(card(0.05), 0.03, { at: [0, 0, -0.03], c: { y: ['#EFE2CC', '#FFFDF6'] } }, 0.01);
      const sea = new THREE.PlaneGeometry(2 * W, H - 0.04, 40, 26); g.add(sea, { at: [0, (H + 0.04) / 2, -0.008], c: { fn: p => mix('#6CCBE4', '#3F97CC', clamp01(0.42 + 0.5 * p.y + 0.35 * (noise2(p.x * 3 + 5, p.y * 3 + 2) - 0.5))) } });
      const land: P2[] = [...new THREE.SplineCurve(COAST.map(q => new THREE.Vector2(q[0], q[1]))).getPoints(88).map((q): P2 => [q.x, Math.max(0.045, q.y)]), [COAST[COAST.length - 1]![0], 0.045], [COAST[0]![0], 0.045]];
      const push = (e: number): P2[] => land.map(([x, y]) => { const d = Math.hypot(x, y - 0.4) || 1; return [x + (x / d) * e, Math.max(0.045, y + ((y - 0.4) / d) * e)]; });
      flat(g, push(0.075), -0.004, '#A9E4EC'); flat(g, push(0.034), 0.0, '#FFF1CC'); g.extrude(land, 0.012, { at: [0, 0, 0.006], c: { fn: p => mix('#7FCB7C', '#B8E494', noise2(p.x * 5 + 3, p.y * 5)) } }, 0);
      for (let i = 0; i < 30; i++) { const x = lerp(-0.72, 0.72, hash01(i * 3.7)), y = lerp(0.1, 0.72, hash01(i * 7.1)); if (Math.hypot(x - HOLE[0], y - HOLE[1]) > HR + 0.09 && x > -0.72 + (y > 0.6 ? 0.04 : 0)) { button(g, x, y, 0.014, 0.03, 0.03, 0.022, i % 2 ? '#4FA96A' : '#63BC74', 8); } }
      for (const [x, y] of [[-1.0, 1.35], [0.62, 1.38], [1.02, 0.98], [-1.05, 0.7], [1.0, 0.4], [0.16, 1.46]] as const) for (const k of [0, 1]) arc(g, x + k * 0.075, y, 0.036, 0.011, 0.3, Math.PI - 0.3, '#E6F8FC', 0.0);
      // the hole that nobody sees: just a softer round shade over the ground and the sea
      const shadeRing = new THREE.RingGeometry(0.0001, HR, 40, 4); g.add(shadeRing, { at: [HOLE[0], HOLE[1], 0.016], c: { fn: p => mix('#6FB98E', '#8FCB92', clamp01(Math.hypot(p.x, p.y) / HR)) } });
      const north: P2[] = []; for (let i = 0; i <= 24; i++) { const a = lerp(0.24, Math.PI + 0.3, i / 24); north.push([HOLE[0] + Math.cos(a) * HR, HOLE[1] + Math.sin(a) * HR]); }
      flat(g, [...north, [HOLE[0] - 0.36, HOLE[1] - 0.06], [HOLE[0] - 0.02, HOLE[1] + 0.012], [HOLE[0] + 0.32, HOLE[1] + 0.07]], 0.019, '#4A9CCB');
    }, mat: SKIN },
    ...Array.from({ length: 4 }, (_, k): Part => ({ build: g => { for (let i = 0; i < 4; i++) { const a = Math.PI + 0.42 + ((k * 4 + i) / 15) * (Math.PI - 0.32), x = HOLE[0] + Math.cos(a) * HR, y = HOLE[1] + Math.sin(a) * HR; button(g, x, y, 0.02, 0.046, 0.046, 0.006, WHITE, 14); button(g, x, y, 0.025, 0.034, 0.034, 0.012, { y: ['#1F7FC0', '#4FC6E8'] }, 14); button(g, x - 0.01, y + 0.012, 0.038, 0.01, 0.007, 0.004, '#FFFFFF', 6); } }, mat: LIT })),
    ...Array.from({ length: 3 }, (_, k): Part => ({ build: g => { for (let i = 0; i < 5; i++) { const a = lerp(0.24, Math.PI + 0.2, (14 - k * 5 - i + 0.3) / 14.6); limb(g, [[HOLE[0] + Math.cos(a - 0.05) * HR, HOLE[1] + Math.sin(a - 0.05) * HR], [HOLE[0] + Math.cos(a + 0.05) * HR, HOLE[1] + Math.sin(a + 0.05) * HR]], round(() => 0.014, 0.2, 0.2), { c: '#FFFFFF', n: 3, ring: 2, z: 0.022, edge: 0 }); } }, mat: LIT })),
  ],
  move(p, t, o) {
    const { v, dt } = recall('crater', t, [0]); v[0] = glide(v[0]!, num(o.ring, 1), 2.4, dt, 0.32);
    for (let i = 0; i < 7; i++) { const k = smoothstep(0, 1, clamp01(v[0]! * 7.2 - i)); p[1 + i]!.visible = k > 0.02; p[1 + i]!.scale.z = Math.max(0.01, k * (1 + 0.6 * Math.max(0, Math.sin(t * 2.4 - i * 0.7)))); p[1 + i]!.position.z = 0.02 * (k - 1) + 0.002; }
  },
};

export const DINO_THINGS: Record<string, PaperThing> = {
  little_bus: bus, asteroid, impact_glow: impact, dust_veil: dust, tree_fern: treeFern, new_flowers: newFlowers, footprints, turtle_paper: turtle, frog_paper: frog, burrow, fossil_slab: slab, crater_map: craterMap,
};
