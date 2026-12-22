/** The dinosaurs of the film, as plump paper puppets: the long neck, the one from Coahuila with its crest like a comma, and the little one with feathers that ends up being a bird. */
import type * as THREE from 'three';
import { Geo } from '../../kit/geo';
import { TAU, clamp01, hash01, lerp, smoothstep } from '../../kit/math';
import { lighten, mix, shade } from '../../kit/palette';
import { WHITE, type PaperThing, type PropState } from '../paperKit';
import { LIT, VEIL } from '../lunaria/kit';
import { arc, bend, blinks, drape, eye, hide, lid, limb, plume, puppet, round, SKIN, spots, surface, wide } from './dinoKit';
import { button, type P2 } from './lifeKit';
import { glide, num, recall } from './skyKit';

/** Several of the same one can be on a page, each with its own memory. */
const own = (name: string, o: PropState): string => `${name}${o.flip ? 1 : 0}`;
const turned = (o: THREE.Object3D, x: number, y: number, a: number): void => { o.position.x = x; o.position.y = y; o.rotation.z = -a; };

// ───────────────────────────── the long neck ─────────────────────────────

const LN = '#9C93E6', LN_BELLY = '#FDEBDD', LN_SPOT = '#7468CC', NECK = 1.06, TAIL = 0.95;
/** Stretched out it is as long as three little buses in a row (2.9). */
const longNeck: PaperThing = {
  parts: [
    { build: g => { // the legs of the other side
      for (const [x, k] of [[0.42, -0.05], [-0.4, 0.05]] as const) limb(g, [[x, 0.72], [x + k, 0.36], [x + k * 0.6, 0.0]], round(wide(0.15, 0.115, 0.13), 0.1, 0.06), { c: { y: [shade(LN, 0.3), shade(LN, 0.18)] }, z: -0.07, back: -0.1, n: 10, ring: 6 });
    }, mat: SKIN },
    { build: g => { // the body and the legs of this side
      const B: P2[] = [[-0.8, 0.62], [-0.46, 0.8], [-0.05, 0.86], [0.3, 0.86], [0.62, 0.92]], w = round(wide(0.11, 0.29, 0.37, 0.33, 0.13), 0.06, 0.1); limb(g, B, w, { c: hide(LN, LN_BELLY), n: 22, ring: 12, flat: 0.55, back: -0.05 });
      for (const [x, k] of [[0.24, 0.03], [-0.5, -0.03]] as const) {
        limb(g, [[x, 0.8], [x + k, 0.4], [x + k * 0.4, 0.0]], round(wide(0.17, 0.135, 0.12, 0.145), 0.16, 0.05), { c: { y: [lighten(LN, 0.12), LN] }, z: 0.12, back: 0.1, n: 14, ring: 8, edge: 0.012 });
        for (const u of [-0.075, 0, 0.075]) button(g, x + k * 0.4 + u, 0.03, 0.18 - Math.abs(u) * 0.3, 0.034, 0.032, 0.02, '#FFF3E0', 8);
      }
      spots(g, [[-0.5, 1.0, 0.05], [-0.34, 0.9, 0.034], [-0.28, 1.09, 0.06], [-0.08, 0.98, 0.045], [-0.02, 1.15, 0.05], [0.16, 1.05, 0.055], [0.33, 1.1, 0.04], [0.4, 0.97, 0.032]], LN_SPOT, surface(B, w, 0.55));
    }, mat: SKIN },
    { build: g => { // the tail
      limb(g, [[0, -0.06], [0, TAIL * 0.5], [0, TAIL]], round(t => lerp(0.2, 0.018, Math.pow(t, 0.75)), 0.04, 0.03), { c: hide(LN, LN_BELLY, [1, 0]), n: 20, ring: 8, back: -0.052 });
      spots(g, [[0.05, 0.12, 0.034], [0.03, 0.27, 0.028], [0.02, 0.42, 0.02]], LN_SPOT, x => 0.092 - x * 0.5);
    }, mat: SKIN, at: [-0.68, 0.71, 0] },
    { build: g => { // the neck
      limb(g, [[0, -0.1], [0, NECK * 0.5], [0, NECK]], round(wide(0.21, 0.15, 0.115, 0.095, 0.092), 0.08, 0.02), { c: hide(LN, LN_BELLY, [-1, 0]), n: 24, ring: 9, back: -0.052 });
      spots(g, [[-0.05, 0.14, 0.036], [-0.02, 0.29, 0.03], [-0.045, 0.43, 0.028], [-0.02, 0.57, 0.024], [-0.035, 0.7, 0.02]], LN_SPOT, (x, y) => 0.1 - y * 0.05 + x * 0.55);
    }, mat: SKIN, at: [0.42, 0.9, 0.01] },
    { build: g => { // the head, from the end of the neck
      limb(g, [[-0.08, 0.0], [0.06, 0.05], [0.2, 0.02], [0.33, -0.02]], round(wide(0.08, 0.125, 0.1, 0.092), 0.3, 0.2), { c: hide(LN, LN_BELLY, [0, 1], 4), n: 14, ring: 10, flat: 0.7, back: -0.053 });
      eye(g, 0.07, 0.085, 0.078, 0.05, LN); arc(g, 0.22, 0.03, 0.085, 0.013, Math.PI + 0.45, TAU - 0.35, '#6A5AA8', 0.072); button(g, 0.36, 0.028, 0.045, 0.011, 0.014, 0.006, '#6A5AA8', 6);
    }, mat: SKIN },
    { build: g => lid(g, 0.05, LN), mat: SKIN },
  ],
  move(p, t, o) {
    puppet(p, o);
    const { v, dt } = recall(own('neck', o), t, [num(o.up, 1), o.sky ? 1 : 0]); v[0] = glide(v[0]!, num(o.up, 1), 1.3, dt); v[1] = glide(v[1]!, o.sky ? 1 : 0, 1.6, dt);
    const u = v[0]!, sway = Math.sin(t * 0.7) * 0.05 * (0.3 + 0.7 * u), breath = Math.sin(t * 1.3);
    p[1]!.scale.y = 1 + 0.008 * breath;
    bend(p[2]!, TAIL, s => -1.6 - 0.18 * u - lerp(0.02, -0.35, u) * s + Math.sin(t * 1.1 - s * 2.6) * 0.09 * s);
    const n = bend(p[3]!, NECK, s => lerp(lerp(1.3, 1.56, s), lerp(0.92, -0.06, smoothstep(0, 0.8, s)), u) + sway * (0.4 + s));
    const x = 0.42 + n.x, y = 0.9 + n.y, a = lerp(n.a - 1.5, 0.06 + sway * 0.8, u) - 0.42 * v[1]! + Math.sin(t * 0.9 + 1) * 0.03, X = Math.cos(a), Y = Math.sin(a);
    turned(p[4]!, x, y, a); p[4]!.position.z = 0.02; turned(p[5]!, x + 0.07 * X + 0.085 * Y, y - 0.07 * Y + 0.085 * X, a); p[5]!.position.z = 0.092;
    p[5]!.visible = blinks(t, o.flip ? 2 : 0);
  },
};

// ───────────────────────────── the crest like a comma ─────────────────────────────

const CD = '#F4A65C', CD_BELLY = '#FFF1D2', CD_SPOT = '#D9743E', CREST = '#E4526E', CT = 0.86;
const crestDino: PaperThing = {
  parts: [
    { build: g => {
      limb(g, [[-0.06, 0.62], [0.02, 0.36], [-0.08, 0.16], [0.04, 0.03]], round(wide(0.15, 0.11, 0.07, 0.075), 0.15, 0.1), { c: shade(CD, 0.24), z: -0.07, back: -0.1, n: 12, ring: 6 });
      limb(g, [[0.32, 0.76], [0.42, 0.58], [0.53, 0.55]], round(wide(0.07, 0.05, 0.05), 0.2, 0.2), { c: shade(CD, 0.24), z: -0.07, back: -0.1, n: 8, ring: 5 });
    }, mat: SKIN },
    { build: g => {
      const B: P2[] = [[-0.42, 0.56], [-0.14, 0.64], [0.14, 0.78], [0.33, 0.98], [0.4, 1.24]], w = round(wide(0.17, 0.29, 0.26, 0.145, 0.115), 0.1, 0.05), Z = surface(B, w, 0.55); limb(g, B, w, { c: hide(CD, CD_BELLY, [-0.5, 0.87], 2), n: 24, ring: 12, flat: 0.55, back: -0.05 });
      // stripes over its back
      for (const [x, y, a, l] of [[-0.36, 0.69, 0.1, 0.13], [-0.22, 0.79, 0.25, 0.17], [-0.07, 0.88, 0.42, 0.18], [0.07, 0.99, 0.62, 0.16], [0.19, 1.11, 0.9, 0.12]] as const) { const X = Math.sin(a), Y = -Math.cos(a), P = (u: number, v: number): P2 => [x + X * u * l - Y * v, y + Y * u * l + X * v]; drape(g, [P(-0.05, 0), P(0.12, 0.034), P(0.5, 0.03), P(1, 0), P(0.5, -0.026), P(0.12, -0.034)], Z, CD_SPOT); }
      limb(g, [[-0.26, 0.6], [-0.1, 0.36], [-0.24, 0.17], [-0.1, 0.03]], round(wide(0.2, 0.17, 0.085, 0.085), 0.2, 0.08), { c: { y: [shade(CD, 0.06), lighten(CD, 0.08)] }, z: 0.13, back: 0.1, n: 16, ring: 8, edge: 0.012 });
      limb(g, [[0.22, 0.78], [0.29, 0.58], [0.42, 0.55]], round(wide(0.085, 0.06, 0.055), 0.2, 0.2), { c: { y: [shade(CD, 0.06), lighten(CD, 0.08)] }, z: 0.14, back: 0.115, n: 10, ring: 6, edge: 0.011 });
      limb(g, [[-0.22, 0.05], [-0.06, 0.05], [0.06, 0.035]], round(wide(0.06, 0.062, 0.05), 0.3, 0.3), { c: { y: [shade(CD, 0.06), lighten(CD, 0.08)] }, z: 0.14, back: 0.1, n: 9, ring: 7, edge: 0.012, flat: 0.8 }); for (const x of [0.075, 0.03, -0.02]) button(g, x, 0.022, 0.185 - Math.abs(x - 0.03) * 0.25, 0.024, 0.022, 0.016, '#FFF3E0', 7);
    }, mat: SKIN },
    { build: g => limb(g, [[0, -0.08], [0, CT * 0.5], [0, CT]], round(t => lerp(0.17, 0.02, Math.pow(t, 0.85)), 0.05, 0.04), { c: hide(CD, CD_BELLY, [1, 0], 2), n: 18, ring: 8, back: -0.052 }), mat: SKIN, at: [-0.4, 0.57, 0] },
    { build: g => { // the head, from the top of the neck, with its crest: a comma that curls, like the ones that mean “it speaks” in the old codices
      const comma: P2[] = [[0.1, 0.08], [0.03, 0.27], [-0.12, 0.43], [-0.31, 0.44], [-0.4, 0.3], [-0.32, 0.18], [-0.22, 0.22]], w = round(wide(0.1, 0.115, 0.125, 0.115, 0.085, 0.05, 0.028), 0.04, 0.1);
      limb(g, comma, w, { c: { fn: p => mix('#C93A62', '#FF8A7A', clamp01((p.y - 0.05) / 0.48)) }, n: 30, ring: 7, flat: 0.45, z: -0.02, back: -0.053 });
      limb(g, comma.slice(0, 6).map(([x, y]): P2 => [x, y]), t => 0.03 * Math.sin(Math.PI * clamp01(0.1 + t * 0.85)), { c: '#FFD9A0', n: 18, ring: 2, flat: 0.2, z: 0.036, edge: 0 });
      limb(g, [[-0.1, -0.03], [0.05, 0.05], [0.2, 0.01], [0.33, -0.05]], round(wide(0.1, 0.135, 0.095, 0.075), 0.3, 0.2), { c: hide(CD, CD_BELLY, [0, 1], 3), n: 14, ring: 10, flat: 0.7, back: -0.053 });
      limb(g, [[0.25, -0.02], [0.35, -0.055], [0.46, -0.075]], round(wide(0.074, 0.076, 0.092), 0.3, 0.24), { c: { y: ['#C9824E', '#F0C07A'] }, n: 9, ring: 7, flat: 0.62, z: 0.02, back: -0.05 }); // its bill, like a duck's
      arc(g, 0.3, 0.07, 0.15, 0.014, Math.PI + 0.75, TAU - 0.42, '#9A5638', 0.082); button(g, 0.42, -0.022, 0.07, 0.013, 0.016, 0.006, '#9A5638', 6);
      eye(g, 0.07, 0.075, 0.086, 0.054, CD);
    }, mat: SKIN },
    { build: g => lid(g, 0.054, CD), mat: SKIN },
    // what it says: three curls of paper and two rings
    ...(['#4FC3D9', '#FFC83E', '#F27DA6'] as const).map((c, i): PaperThing['parts'][number] => ({ build: g => { const pts: P2[] = [[-0.2, -0.13], [-0.02, -0.12], [0.15, 0.0], [0.12, 0.17], [-0.03, 0.19], [-0.07, 0.07], [0.02, 0.05]]; limb(g, pts, round(wide(0.02, 0.045, 0.055, 0.045, 0.034, 0.026, 0.02), 0.1, 0.1), { c, n: 22, ring: 3, flat: 0.3, edge: 0.018 }); }, mat: LIT })),
    ...[0, 1].map((): PaperThing['parts'][number] => ({ build: g => { arc(g, 0, 0, 0.5, 0.035, 0.05, 1.5, '#FFFFFF', 0); arc(g, 0, 0, 0.38, 0.022, 0.15, 1.4, '#FFFFFF', 0); }, mat: VEIL })),
  ],
  move(p, t, o) {
    puppet(p, o);
    const { v, dt } = recall(own('crest', o), t, [o.call ? 1 : 0, o.sky ? 1 : 0]); v[0] = glide(v[0]!, o.call ? 1 : 0, 2, dt); v[1] = glide(v[1]!, o.sky ? 1 : 0, 1.6, dt);
    const call = v[0]!, breath = Math.sin(t * 1.5);
    p[1]!.scale.y = 1 + 0.008 * breath;
    bend(p[2]!, CT, s => -1.72 + 0.3 * s + Math.sin(t * 1.3 - s * 2.4) * 0.12 * s);
    const a = -0.3 * call * (0.8 + 0.2 * Math.sin(t * 2.4)) - 0.36 * v[1]! + Math.sin(t * 0.9) * 0.045, x = 0.4, y = 1.22 + 0.008 * breath, X = Math.cos(a), Y = Math.sin(a);
    turned(p[3]!, x, y, a); p[3]!.position.z = 0.03; turned(p[4]!, x + 0.07 * X + 0.075 * Y, y - 0.07 * Y + 0.075 * X, a); p[4]!.position.z = 0.112; p[4]!.visible = blinks(t, 1);
    for (let i = 0; i < 3; i++) { const q = p[5 + i]!, u = (t * 0.26 + i / 3) % 1, w = 0.35 + 0.3 * (i - 1) + 0.12 * Math.sin(t + i * 2); q.visible = call > 0.05; q.position.set(0.72 + Math.cos(w) * u * 0.85, 1.42 + Math.sin(w) * u * 0.62 + 0.03 * Math.sin(t * 2 + i), 0.08); q.scale.setScalar(Math.max(0.001, call * (0.55 + 0.75 * u) * smoothstep(0, 0.12, u) * smoothstep(1, 0.8, u))); q.rotation.z = 0.2 * Math.sin(t * 1.2 + i); }
    for (let i = 0; i < 2; i++) { const q = p[8 + i]!, u = (t * 0.4 + i / 2) % 1; q.visible = call > 0.05; q.position.set(0.3, 1.5, -0.03); q.scale.setScalar(Math.max(0.001, call * (0.5 + 1.5 * u) * smoothstep(1, 0.86, u))); }
  },
};

// ───────────────────────────── the one with feathers ─────────────────────────────

const FD = '#2FB3A8', FD_BELLY = '#FFF6DA', PINK = '#F0568C', GOLD = '#FFC64A';
const featherDino: PaperThing = {
  parts: [
    { build: g => { // the body
      
      for (let i = 0; i < 7; i++) { const u = i / 6; plume(g, lerp(-0.26, 0.17, u), lerp(0.7, 0.93, u * u), 0.9 - u * 0.3, 0.13, 0.042, [FD, '#8FE3C8'], -0.03, 0.012); }
      limb(g, [[-0.32, 0.55], [-0.1, 0.55], [0.1, 0.62], [0.2, 0.78], [0.22, 0.96]], round(wide(0.13, 0.2, 0.18, 0.115, 0.1), 0.14, 0.05), { c: hide(FD, FD_BELLY, [-0.55, 0.83], 5), n: 20, ring: 10, flat: 0.6, back: -0.05, edge: 0.02 });
      for (let i = 0; i < 6; i++) plume(g, 0.27 - 0.018 * i, 0.9 - i * 0.038, Math.PI + 0.3 + (i % 2) * 0.5, 0.075, 0.034, [PINK, '#FF9CB8'], 0.055 + 0.004 * i, 0);
    }, mat: SKIN },
    { build: g => { // its long tail, with feathers on both sides
      
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) plume(g, -0.24 - i * 0.075, 0.03 + i * 0.012, 1.45 + s * 0.5, 0.17, 0.042, [i % 2 ? '#1F8E9C' : FD, i % 2 ? '#7FDCD0' : '#F6D37A'], -0.02 + i * 0.002, 0.012);
      limb(g, [[0.04, 0], [-0.3, 0.04], [-0.72, 0.13]], round(wide(0.115, 0.055, 0.02), 0.06, 0.06), { c: hide(FD, FD_BELLY, [0.1, 1]), n: 12, ring: 6, back: -0.052, edge: 0.018, z: 0.01 });
    }, mat: SKIN, at: [-0.28, 0.56, 0] },
    { build: g => {  for (let i = 0; i < 5; i++) plume(g, 0, 0, 1.0 + i * 0.22, 0.42 - Math.abs(i - 2) * 0.02, 0.06, [i % 2 ? '#1F8E9C' : FD, i % 2 ? '#7FDCD0' : '#F6D37A'], -0.02 + i * 0.004, 0.012); }, mat: SKIN, at: [-0.26, 0.57, 0] },
    { build: g => { // the wing: long feathers, then short ones
      
      for (let i = 0; i < 6; i++) plume(g, 0.02 - i * 0.02, 0, 1.75 + i * 0.2, 0.36 - i * 0.028, 0.05, [i % 2 ? '#1F8E9C' : '#27A3A6', i % 2 ? '#8FE3D4' : '#F6D37A'], i * 0.005, 0.01);
      for (let i = 0; i < 4; i++) plume(g, 0.03 - i * 0.03, 0.02, 1.85 + i * 0.26, 0.2 - i * 0.014, 0.045, [FD, '#A5EBD2'], 0.036 + i * 0.004, 0.006);
      button(g, 0.02, 0.01, 0.055, 0.07, 0.062, 0.03, '#49C6B4', 10);
    }, mat: SKIN, at: [0.07, 0.68, 0.11] },
    { build: g => { // the head
      
      for (let i = 0; i < 4; i++) plume(g, -0.05 - i * 0.012, 0.09 - i * 0.018, 0.35 + i * 0.32, 0.18 - i * 0.012, 0.034, [PINK, i % 2 ? GOLD : '#FFB0C4'], -0.03 + i * 0.004, 0.011);
      limb(g, [[-0.12, 0.0], [0.0, 0.03], [0.13, 0.01]], round(wide(0.115, 0.15, 0.1), 0.42, 0.42), { c: hide(FD, FD_BELLY, [0, 1], 6), n: 14, ring: 10, flat: 0.75, back: -0.053, edge: 0.02 });
      eye(g, 0.035, 0.045, 0.107, 0.056, FD);
    }, mat: SKIN },
    { build: g => {  limb(g, [[0, 0.01], [0.12, -0.01], [0.23, -0.02]], round(wide(0.085, 0.066, 0.05), 0.1, 0.3), { c: hide(FD, FD_BELLY, [0, 1], 6), n: 9, ring: 7, flat: 0.7, back: -0.053, edge: 0.02 }); arc(g, 0.09, 0.03, 0.1, 0.012, Math.PI + 0.6, TAU - 0.3, '#1F6E78', 0.055); button(g, 0.21, 0.008, 0.032, 0.01, 0.012, 0.005, '#1F6E78', 6); }, mat: SKIN },
    { build: g => {  limb(g, [[0, 0.0], [0.09, -0.005], [0.2, -0.045]], round(wide(0.066, 0.045, 0.012), 0.12, 0.1), { c: { y: ['#F09A3A', '#FFD46A'] }, n: 9, ring: 7, flat: 0.7, back: -0.053, edge: 0.018 }); limb(g, [[0.0, -0.012], [0.08, -0.018], [0.15, -0.034]], () => 0.006, { c: '#C96F2A', n: 5, ring: 2, z: 0.045, edge: 0 }); }, mat: SKIN },
    { build: g => { lid(g, 0.056, FD); }, mat: SKIN },
    ...[0, 1].map((k): PaperThing['parts'][number] => ({ build: g => { // the legs: `k` 1 = the near one
      const c = k ? '#FFC05A' : '#D9964A';
      limb(g, [[-0.02, -0.21], [-0.075, -0.33], [0.0, -0.46]], round(wide(0.034, 0.026, 0.028), 0.1, 0.1), { c, n: 9, ring: 5, back: -0.02, edge: 0.013 });
      for (const [dx, dy] of [[0.12, -0.005], [0.105, 0.025], [-0.06, 0.0]] as const) limb(g, [[-0.005, -0.465], [dx * 0.6, -0.468 + dy], [dx, -0.475 + dy]], round(() => 0.02, 0.2, 0.3), { c, n: 5, ring: 3, z: 0.01, back: -0.018, edge: 0.013 });
      limb(g, [[0.02, 0.05], [0.03, -0.1], [-0.03, -0.24]], round(wide(0.11, 0.095, 0.04), 0.3, 0.15), { c: k ? { y: ['#7FDCC4', FD] } : shade(FD, 0.22), n: 11, ring: 7, back: -0.02, edge: 0.013 });
    }, mat: SKIN, at: [k ? -0.08 : 0.04, 0.49, k ? 0.13 : -0.07] })),
  ],
  move(p, t, o) {
    const w = puppet(p, o), { v, dt } = recall(own('feather', o), t, [o.pose === 'run' ? 1 : 0, o.pose === 'show' ? 1 : 0, num(o.bird, 0)]);
    v[0] = glide(v[0]!, o.pose === 'run' ? 1 : 0, 3, dt); v[1] = glide(v[1]!, o.pose === 'show' ? 1 : 0, 2, dt); v[2] = glide(v[2]!, num(o.bird, 0), 0.9, dt);
    const [run, show, bird] = v as [number, number, number], q = t * 9.5, hop = Math.abs(Math.sin(q)) * 0.05 * run, tip = 0.05 * run;
    w.position.y = hop; w.rotation.z = -tip;
    p[0]!.scale.y = 1 + 0.01 * Math.sin(t * 2.2);
    p[1]!.scale.setScalar(Math.max(0.001, 1 - bird)); p[1]!.visible = bird < 0.98; p[1]!.rotation.z = -0.1 - 0.1 * run + Math.sin(t * 1.7) * 0.07 + Math.sin(q) * 0.05 * run;
    p[2]!.scale.setScalar(Math.max(0.001, smoothstep(0.15, 1, bird))); p[2]!.visible = bird > 0.16; p[2]!.rotation.z = Math.sin(t * 1.9) * 0.06;
    const flap = smoothstep(0.5, 1, bird) * Math.max(0, Math.sin(t * 0.9)) * Math.sin(t * 16) * 0.35; // now and then it tries its wings
    p[3]!.scale.setScalar(1 + 0.32 * bird + 0.25 * show); p[3]!.rotation.z = -0.1 * Math.sin(t * 1.4) + run * (0.35 + 0.18 * Math.sin(q)) - show * (0.95 + 0.12 * Math.sin(t * 5)) + flap;
    const a = -0.12 * show + 0.06 * Math.sin(t * 1.1) - 0.05 * run + 0.1 * smoothstep(0.93, 1, Math.sin(t * 0.8)), x = 0.24, y = 1.03, X = Math.cos(a), Y = Math.sin(a), on = (m: THREE.Object3D, u: number, h: number, z: number): void => { turned(m, x + u * X + h * Y, y - u * Y + h * X, a); m.position.z = z; };
    on(p[4]!, 0, 0, 0.03); on(p[5]!, 0.1, 0.01, 0.045); on(p[6]!, 0.12, 0.012, 0.045); on(p[7]!, 0.035, 0.045, 0.137);
    p[5]!.scale.setScalar(Math.max(0.001, 1 - smoothstep(0.2, 0.7, bird))); p[5]!.visible = bird < 0.69; p[6]!.scale.setScalar(Math.max(0.001, smoothstep(0.35, 0.85, bird))); p[6]!.visible = bird > 0.36;
    p[7]!.visible = blinks(t, 3);
    for (const k of [0, 1]) p[8 + k]!.rotation.z = Math.sin(q + k * Math.PI) * 0.62 * run;
  },
};

/** The picture of a great-great-great-grandmother, on the wall. */
const portrait: PaperThing = {
  parts: [
    { build: g => {
      const oval = (e: number): P2[] => Array.from({ length: 36 }, (_, i): P2 => { const a = (i / 36) * TAU; return [Math.cos(a) * (0.36 + e), 0.5 + Math.sin(a) * (0.44 + e)]; });
      g.extrude(oval(0.1), 0.03, { at: [0, 0, -0.05], c: WHITE }, 0.006); g.extrude(oval(0.08), 0.05, { at: [0, 0, -0.04], c: { y: ['#C97F3A', '#F7C865'] } }, 0.015); g.extrude(oval(0), 0.01, { at: [0, 0, -0.012], c: { y: ['#FBE3C0', '#CFEFE6'] } }, 0);
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; button(g, Math.cos(a) * 0.4, 0.5 + Math.sin(a) * 0.48, -0.012, 0.018, 0.018, 0.012, '#FFE9A8', 8); }
      const N: P2[] = [[-0.12, 0.12], [-0.09, 0.3], [-0.06, 0.52]]; limb(g, N, wide(0.17, 0.12, 0.1), { c: hide(FD, FD_BELLY, [-0.98, 0.2], 5), n: 12, ring: 8, flat: 0.5, back: -0.004, edge: 0.016 });
      for (let i = 0; i < 6; i++) plume(g, 0.0 - 0.012 * i, 0.45 - i * 0.05, Math.PI + 0.3 + (i % 2) * 0.5, 0.085, 0.036, [PINK, '#FF9CB8'], 0.05 + 0.004 * i, 0);
      g.merge(cutHead(), { at: [-0.05, 0.6, 0.05], s: [1, 1, 0.6] });
    }, mat: SKIN },
    { build: g => lid(g, 0.056, FD), mat: SKIN, at: [-0.015, 0.645, 0.125] },
  ],
  move(p, t) { p[1]!.visible = blinks(t, 6); }, // it is a very good picture: it blinks
};
const cutHead = (): Geo => { const g = new Geo(); for (const i of [4, 5]) { const h = new Geo(); featherDino.parts[i]!.build(h); g.merge(h, i === 5 ? { at: [0.1, 0.01, 0.015] } : undefined); } return g; };

// ───────────────────────────── its great-great-grandchildren ─────────────────────────────

/** A plump little bird. `fly` = it flies over there. */
const bird: PaperThing = {
  parts: [
    { build: (g, c = '#F2705E') => {
      for (let i = 0; i < 3; i++) plume(g, -0.26, 0.32, 1.35 + i * 0.22, 0.26, 0.045, [shade(c, 0.16), lighten(c, 0.3)], -0.03 + i * 0.004, 0.011);
      limb(g, [[-0.28, 0.3], [-0.05, 0.3], [0.13, 0.42], [0.17, 0.52]], round(wide(0.1, 0.19, 0.17, 0.15), 0.3, 0.4), { c: hide(c, '#FFF3DC', [-0.4, 0.9], 3), n: 16, ring: 9, flat: 0.65, back: -0.05 });
      limb(g, [[0.28, 0.54], [0.36, 0.53], [0.43, 0.51]], round(wide(0.045, 0.03, 0.01), 0.1, 0.1), { c: '#FFB648', n: 6, ring: 5, back: -0.05, edge: 0.014 });
      eye(g, 0.19, 0.555, 0.093, 0.04, c); for (const x of [-0.04, 0.05]) limb(g, [[x, 0.14], [x + 0.005, 0.07], [x + 0.03, 0.0]], () => 0.013, { c: '#E09040', n: 4, ring: 3, z: 0.02, back: 0, edge: 0.008 });
    }, mat: SKIN },
    { build: (g, c = '#F2705E') => { for (let i = 0; i < 4; i++) plume(g, 0, 0, 1.5 + i * 0.27, 0.3 - i * 0.03, 0.055, [shade(c, 0.12), lighten(c, 0.34)], i * 0.005, 0.01); button(g, 0, 0, 0.024, 0.06, 0.055, 0.02, lighten(c, 0.1), 9); }, mat: SKIN, at: [0.05, 0.38, 0.12] },
    { build: (g, c = '#F2705E') => lid(g, 0.04, c), mat: SKIN, at: [0.19, 0.555, 0.105] },
  ],
  move(p, t, o) {
    const w = puppet(p, o), s = num(o.fly, 0) * 1.0, k = hash01(num(o.n, 1) * 3.7) * 9;
    w.position.y = s ? 0.1 * Math.sin(t * 2 + k) : Math.abs(Math.sin(t * 3 + k)) * 0.05 * smoothstep(0.3, 1, Math.sin(t * 0.8 + k)); w.position.x = s ? 0.12 * Math.sin(t * 0.8 + k) : 0; w.rotation.z = s ? 0.12 * Math.sin(t * 2 + k + 1) * (o.flip ? -1 : 1) : 0;
    p[1]!.rotation.z = s ? -0.75 + Math.sin(t * 13 + k) * 0.75 : 0.06 * Math.sin(t * 2 + k); p[2]!.visible = blinks(t, k);
  },
};

// ───────────────────────────── a hen ─────────────────────────────

const HEN = '#FFF4E2';
const hen: PaperThing = {
  parts: [
    { build: g => {
      for (let i = 0; i < 5; i++) plume(g, -0.26, 0.42, 0.25 + i * 0.27, 0.34 - i * 0.02, 0.07, [i % 2 ? '#C9824E' : '#E9A35E', '#FFE3B8'], -0.03 + i * 0.004, 0.014);
      limb(g, [[-0.32, 0.42], [-0.08, 0.34], [0.14, 0.42], [0.2, 0.62]], round(wide(0.14, 0.27, 0.23, 0.12), 0.3, 0.1), { c: hide('#F3D9B4', HEN, [-0.3, 0.95], 2), n: 18, ring: 10, flat: 0.6, back: -0.05 });
      for (let i = 0; i < 4; i++) plume(g, 0.06 - i * 0.02, 0.44, 1.7 + i * 0.22, 0.3 - i * 0.03, 0.06, ['#D9985E', '#FFE9C8'], 0.15 + i * 0.005, 0.009);
      for (const x of [-0.09, 0.05]) { limb(g, [[x, 0.14], [x, 0.03]], () => 0.018, { c: '#F2A23C', n: 3, ring: 3, z: 0.02, back: 0, edge: 0.01 }); limb(g, [[x - 0.04, 0.018], [x + 0.09, 0.018]], round(() => 0.018, 0.3, 0.3), { c: '#F2A23C', n: 4, ring: 3, z: 0.03, back: 0.01, edge: 0.01 }); }
    }, mat: SKIN },
    { build: g => {
      for (const [x, y, r] of [[-0.05, 0.135, 0.04], [0.015, 0.16, 0.05], [0.08, 0.13, 0.038]] as const) { button(g, x, y, -0.03, r + 0.014, r * 1.2 + 0.014, 0.006, WHITE, 10); button(g, x, y, -0.02, r, r * 1.2, 0.03, '#E8485E', 10); }
      limb(g, [[-0.04, -0.12], [0.0, 0.0], [0.04, 0.05]], round(wide(0.13, 0.125, 0.12), 0.06, 0.5), { c: { y: [HEN, '#FFFFFF'] }, n: 12, ring: 9, flat: 0.7, back: -0.045 });
      limb(g, [[0.13, 0.03], [0.2, 0.02], [0.26, 0.0]], round(wide(0.048, 0.034, 0.012), 0.1, 0.1), { c: '#FFB23E', n: 6, ring: 5, back: -0.045, edge: 0.014 });
      button(g, 0.15, -0.055, 0.03, 0.03, 0.05, 0.02, '#E8485E', 9); eye(g, 0.055, 0.045, 0.086, 0.036, HEN);
    }, mat: SKIN },
    { build: g => lid(g, 0.036, HEN), mat: SKIN },
  ],
  move(p, t, o) {
    puppet(p, o);
    const peck = smoothstep(0.55, 0.9, Math.sin(t * 0.9)) * (0.7 + 0.3 * Math.sin(t * 9)), a = 1.0 * peck + 0.05 * Math.sin(t * 2), x = 0.21 + 0.06 * peck, y = 0.74 - 0.26 * peck, X = Math.cos(a), Y = Math.sin(a);
    turned(p[1]!, x, y, a); p[1]!.position.z = 0.04; turned(p[2]!, x + 0.055 * X + 0.045 * Y, y - 0.055 * Y + 0.045 * X, a); p[2]!.position.z = 0.135; p[2]!.visible = blinks(t, 5);
  },
};

export const HERD_PROPS: Record<string, PaperThing> = { long_neck: longNeck, crest_dino: crestDino, feather_dino: featherDino, dino_portrait: portrait, paper_bird: bird, hen };
