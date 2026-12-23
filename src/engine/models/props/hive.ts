/**
 * Abecé's house (La abejita que deletrea): a woven hive on a mossy stump, with a daisy for a roof and another for a door,
 * honey that runs down one side, a pot to keep it in and three cells of comb that say a, b, c. Front faces +z.
 * She comes out and flies about, and now and then sits on her daisy to look round.
 */
import * as THREE from 'three';
import { Geo, type Paint, type V3 } from '../../kit/geo';
import { clamp01, easeInOut, smoothstep } from '../../kit/math';
import { col } from '../../kit/palette';
import { Abece } from '../../bee/abece';
import { defineModels, type Dyn, type Model } from '../types';
import { LEAF, MOSS, TAU, WOOD, WOOD_D, WOOD_L, bead, blossom, bush, grad2, lighten, mix, shade } from './common';

const STRAW = '#F6C453', HONEY = '#FFB938', PETAL = '#FFFDF8', PINK = '#FF9CC0';
const syrup: Paint = { y: [mix(HONEY, '#F08A1C', 0.36), lighten(HONEY, 0.32)] };
/** Height of the top of the stump, and of the daisy on the roof. */
const FLOOR = 0.44, ROOF = 1.56;

const hexPath = (r: number): V3[] => Array.from({ length: 6 }, (_, i): V3 => { const a = (i / 6 + 1 / 12) * TAU; return [Math.cos(a) * r, Math.sin(a) * r, 0]; });
/** A cell with a letter in it, looking at +z. */
function letterCell(g: Geo, at: V3, l: 'a' | 'b' | 'c', c: string, r = 0.17): void {
  const t = new Geo(), p = hexPath(r), sides: V3[] = [];
  for (let i = 0; i < 6; i++) { const a = p[i]!, b = p[(i + 1) % 6]!; for (const k of [0.1, 0.5, 0.9]) sides.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, 0]); }
  t.add(new THREE.CylinderGeometry(r * 0.93, r * 0.93, 0.05, 6).rotateX(Math.PI / 2), { at: [0, 0, 0], c: { y: [shade(c, 0.04), lighten(c, 0.22)] } });
  t.tube(sides, 0.026, { c: { y: [mix(STRAW, '#E08A2A', 0.42), lighten(STRAW, 0.22)] } }, 54, 8, true);
  const ink = { c: '#FFFFFF', glow: 0.12 } as const, z = 0.034, w = r * 0.36, thick = 0.0185;
  const arc = (from: number, to: number, x: number, y: number): V3[] => Array.from({ length: 17 }, (_, i): V3 => { const a = from + ((to - from) * i) / 16; return [x + Math.cos(a) * w, y + Math.sin(a) * w, z]; });
  if (l === 'a') { t.tube(arc(0, TAU, -0.008, -0.012).slice(0, -1), thick, ink, 30, 7, true); t.capsule(thick, w * 1.75, { at: [w - 0.006, -0.012, z], ...ink }, 8); }
  if (l === 'b') { t.tube(arc(0, TAU, 0.008, -0.026).slice(0, -1), thick, ink, 30, 7, true); t.capsule(thick, w * 2.9, { at: [-w + 0.006, 0.012, z], ...ink }, 8); }
  if (l === 'c') t.tube(arc(0.75, TAU - 0.75, 0.006, -0.006), thick, ink, 26, 7);
  g.merge(t, { at });
}

/** A daisy: petals that hang (`fall`) round a yellow middle. Faces +y. */
function daisy(g: Geo, n: number, r0: number, r1: number, fall: number, wide: number, mid: number): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, x = Math.sin(a), z = Math.cos(a), y = (k: number): number => 0.05 * Math.sin(k * 2.4) - fall * k * k, at = (k: number): V3 => { const r = r0 + (r1 - r0) * k; return [x * r, y(k) + (i % 2) * 0.012, z * r]; };
    g.blade([at(0), at(0.35), at(0.7), at(1)], t => wide * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t * 1.1 - 0.56) * 1.72, 3)), 0.5) + 0.006, 0.026,
      { c: { fn: p => { const r = Math.hypot(p.x, p.z); return col('#FFE9B8').clone().lerp(col(PETAL), smoothstep(r0, r0 + (r1 - r0) * 0.4, r)).lerp(col('#E9DEF7'), smoothstep(r1 * 0.72, r1 * 1.04, r) * 0.6); } } }, 9);
  }
  g.ball(1, { at: [0, 0.035, 0], s: [mid, mid * 0.6, mid], c: { y: ['#F09A24', '#FFD95E'] } }, 20);
  for (let i = 0; i < 16; i++) { const a = i * 2.4, r = mid * 0.86 * Math.sqrt((i + 0.4) / 16); g.ball(0.017, { at: [Math.sin(a) * r, 0.035 + mid * 0.6 * Math.sqrt(Math.max(0, 1 - (r / mid) ** 2)), Math.cos(a) * r], c: i % 3 ? '#FFC23A' : '#FFE389' }, 6); }
}

function hive(): Model {
  const h = new Geo(), s = new Geo();
  // ── the stump ──
  h.turned([[0.72, 0], [0.6, 0.05], [0.535, 0.16], [0.52, 0.32], [0.545, 0.4], [0.53, FLOOR - 0.012], [0.5, FLOOR], [0, FLOOR]], { c: { fn: p => {
    const a = Math.atan2(p.x, p.z), bark = 0.5 + 0.5 * Math.sin(a * 15 + Math.sin(p.y * 9 + a * 3) * 1.4);
    return p.y > FLOOR - 0.006 ? col(mix('#F3D7A6', WOOD_L, 0.25)) : col(shade(WOOD, 0.16)).clone().lerp(col(lighten(WOOD, 0.12)), bark * 0.7).lerp(col(MOSS), smoothstep(0.14, 0.0, p.y) * 0.75);
  } } }, 44, 3);
  for (const r of [0.16, 0.29, 0.42]) h.ring(r, 0.006, { at: [0, FLOOR + 0.002, 0], c: shade('#E3BE86', 0.06) }, 34, 4);
  // (its roots come out of the bark and sink into the moss)
  const bark = (y: number) => col(shade(WOOD, 0.08)).clone().lerp(col(MOSS), smoothstep(0.13, 0.01, y) * 0.8);
  for (const [a, k] of [[0.62, 1], [2.2, 0.85], [-0.8, 0.9], [-2.3, 1], [3.5, 0.7]] as const) h.taper([[Math.sin(a) * 0.43, 0.25, Math.cos(a) * 0.43], [Math.sin(a) * 0.57, 0.12, Math.cos(a) * 0.57], [Math.sin(a + 0.06) * 0.7, 0.035, Math.cos(a + 0.06) * 0.7], [Math.sin(a + 0.1) * (0.72 + 0.24 * k), -0.03, Math.cos(a + 0.1) * (0.72 + 0.24 * k)]], t => 0.125 * (1 - t * 0.7), { c: { fn: p => bark(p.y) } }, 14, 10);
  // ── the hive: a rope of straw wound round and round ──
  const R = [0.39, 0.435, 0.45, 0.442, 0.41, 0.352, 0.268], T = 0.082;
  R.forEach((r, i) => {
    const n = 46, y = FLOOR + 0.075 + i * 0.138;
    h.ring(r - T * 0.4, T, { at: [0, y, 0], c: { fn: p => { const a = Math.atan2(p.x, p.z), v = 0.5 + 0.5 * Math.cos((a * n) / 2 + p.y * 26); return col(mix(STRAW, '#D98A2B', 0.4)).clone().lerp(col(lighten(STRAW, 0.34)), clamp01(0.5 + p.y * 5.2) * 0.72 + v * 0.26); } } }, n, 9);
  });
  h.cyl(0.24, 0.36, 0.98, { at: [0, FLOOR + 0.5, 0], c: shade(STRAW, 0.2) }, 20);
  // ── the door: a flower to go in through, with a step ──
  const door = new Geo(), dy = FLOOR + 0.33;
  daisy(door, 12, 0.125, 0.262, 0.035, 0.05, 0.001);
  door.cyl(0.142, 0.142, 0.07, { at: [0, 0.0, 0], c: '#6E3F3A' }, 26);
  door.ball(1, { at: [0, 0.031, 0.035], s: [0.118, 0.012, 0.1], c: { fn: p => col('#8A4B3C').clone().lerp(col('#FFC76B'), smoothstep(0.2, 0.95, p.z)) }, glow: 0.5 }, 18);
  door.ring(0.137, 0.022, { at: [0, 0.04, 0], c: lighten(PINK, 0.28) }, 30, 8);
  h.merge(door, { at: [0, dy, 0.468], rot: [Math.PI / 2 - 0.02, 0, 0] });
  h.add(new THREE.CylinderGeometry(0.21, 0.19, 0.045, 24, 1, false, -Math.PI / 2, Math.PI), { at: [0, dy - 0.2, 0.44], c: { y: [WOOD_D, WOOD_L] } });
  // ── two windows with their light on ──
  for (const k of [-1, 1]) {
    const w = new Geo();
    w.cyl(0.072, 0.072, 0.03, { rot: [Math.PI / 2, 0, 0], c: { y: ['#FFC25A', '#FFF0B8'] }, glow: 0.85 }, 20);
    w.hoop(0.075, 0.017, { at: [0, 0, 0.012], c: lighten(WOOD_L, 0.5) }, 22, 7);
    w.capsule(0.0085, 0.125, { at: [0, 0, 0.022], c: lighten(WOOD_L, 0.5) }, 6); w.capsule(0.0085, 0.125, { at: [0, 0, 0.022], rot: [0, 0, Math.PI / 2], c: lighten(WOOD_L, 0.5) }, 6);
    const a = k * 0.86; h.merge(w, { at: [Math.sin(a) * 0.462, FLOOR + 0.61, Math.cos(a) * 0.462], q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.18, a, 0, 'YXZ')) });
  }
  // ── the roof ──
  const roof = new Geo(); daisy(roof, 15, 0.1, 0.56, 0.2, 0.098, 0.17);
  h.merge(roof, { at: [0, ROOF - 0.03, 0], rot: [0.09, 0, -0.07] });
  // honey runs out from under the petals
  for (const [a, y, len, r] of [[-0.62, 1.38, 0.42, 0.046], [-0.98, 1.36, 0.25, 0.038], [-0.28, 1.38, 0.17, 0.034], [1.25, 1.36, 0.2, 0.034]] as const) {
    const at = (q: number): V3 => { const yy = y - len * q, i = (yy - FLOOR - 0.075) / 0.138, lo = Math.max(0, Math.min(R.length - 1, Math.floor(i))), hi = Math.min(R.length - 1, lo + 1), rr = R[lo]! + (R[hi]! - R[lo]!) * clamp01(i - lo) + T * 0.62; return [Math.sin(a) * rr, yy, Math.cos(a) * rr]; };
    s.taper([at(0), at(0.3), at(0.65), at(1)], t => r * (0.7 + 0.42 * t * t), { c: syrup, glow: 0.2 }, 14, 9);
  }
  // ── a, b, c on a branch ──
  h.taper([[0.86, 0, 0.16], [0.88, 0.5, 0.14], [0.84, 0.98, 0.12], [0.88, 1.3, 0.12]], t => 0.046 - t * 0.016, { c: { y: [WOOD_D, WOOD_L] } }, 14, 8);
  bead(h, { at: [0.885, 1.33, 0.12], s: 0.05, c: { y: [shade(PINK, 0.1), lighten(PINK, 0.3)] } }, 10, 8);
  const q = 0.17 * Math.sqrt(3) + 0.012;
  letterCell(h, [0.86 - q / 2, 1.06, 0.2], 'a', '#FF9CC0'); letterCell(h, [0.86 + q / 2, 1.06, 0.2], 'b', '#7FC8EE'); letterCell(h, [0.86, 1.06 - 0.265, 0.21], 'c', '#8FD98A');
  blossom(s, [0.9, 0.05, 0.32], '#FFE27A', 0.085, 0.05); blossom(s, [0.72, 0.045, 0.36], '#FFFFFF', 0.075, 0.05);
  // ── a pot of honey with its dipper ──
  const pot = new Geo();
  pot.turned([[0, 0], [0.1, 0], [0.152, 0.03], [0.17, 0.1], [0.156, 0.17], [0.122, 0.21], [0.12, 0.235]], { c: { y: ['#E79A86', '#FFC9B5'] } }, 26, 3);
  pot.ring(0.122, 0.02, { at: [0, 0.236, 0], c: '#FFE3D6' }, 26, 8);
  pot.ball(1, { at: [0, 0.243, 0], s: [0.115, 0.024, 0.115], c: syrup, glow: 0.2 }, 20);
  for (const [a, l] of [[0.1, 0.11], [0.75, 0.06], [-0.6, 0.075]] as const) pot.taper([[Math.sin(a) * 0.12, 0.24, Math.cos(a) * 0.12], [Math.sin(a) * 0.158, 0.215, Math.cos(a) * 0.158], [Math.sin(a) * 0.178, 0.225 - l, Math.cos(a) * 0.178]], t => 0.019 * (0.75 + 0.45 * t * t), { c: syrup, glow: 0.2 }, 8, 8);
  pot.taper([[0, 0.24, 0], [0.09, 0.4, -0.03], [0.15, 0.51, -0.05]], () => 0.013, { c: WOOD_L }, 6, 7); pot.ball(0.022, { at: [0.153, 0.515, -0.051], c: lighten(WOOD_L, 0.2) }, 10);
  h.merge(pot, { at: [-0.79, 0, 0.4] });
  // ── what grows round it ──
  bush(s, [-0.72, 0, -0.42], 0.3, LEAF, '#FFFFFF', 7, 2); bush(s, [0.66, 0, -0.46], 0.25, mix(LEAF, MOSS, 0.4), PINK, 6, 4);
  for (const [x, z, c, r] of [[-0.5, 0.66, PINK, 0.09], [0.46, 0.7, '#C9B4F4', 0.085], [-1.02, 0.12, '#FFFFFF', 0.08], [0.2, 0.86, '#FFE27A', 0.07], [-0.24, 0.84, '#FFFFFF', 0.075]] as const) blossom(s, [x, 0.045, z], c, r, 0.05);
  for (const [x, z, y, c] of [[-0.98, -0.16, 0.46, PINK], [-1.12, 0.02, 0.34, '#FFE27A'], [1.12, -0.12, 0.4, '#C9B4F4']] as const) {
    s.taper([[x, 0, z], [x + 0.02, y * 0.55, z], [x + 0.01, y, z + 0.02]], () => 0.013, { c: { y: [shade(LEAF, 0.2), LEAF] }, sway: [0, 0.14] }, 6, 6);
    const f = new Geo(); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; f.ball(1, { at: [Math.cos(a) * 0.07, Math.sin(a) * 0.07, 0], rot: [0, 0, a], s: [0.052, 0.03, 0.016], c: { y: [shade(c, 0.08), lighten(c, 0.2)] }, sway: 0.14 }, 7); }
    f.ball(1, { at: [0, 0, 0.012], s: [0.042, 0.042, 0.026], c: grad2('#FFC23A', 0.1, 0.3), sway: 0.14 }, 9);
    s.merge(f, { at: [x + 0.012, y + 0.02, z + 0.035], rot: [-0.35, 0, 0] });
  }

  const dyn = (): Dyn => {
    const bee = new Abece(0.62);
    // she flies a slow eight round her house, and every now and then rests on the daisy
    let k = 6 + Math.random() * 6, rest = 0, sat = 0;
    const p = new THREE.Vector3(), q = new THREE.Vector3(0.75, 1.5, 0.5);
    bee.root.position.copy(q); bee.joy = 0.5;
    return {
      obj: bee.root,
      update(dt, t) {
        k -= dt;
        if (k <= 0) { rest = rest ? 0 : 1; k = rest ? 5.5 : 13 + Math.random() * 7; if (!rest) bee.joy = 0.75; }
        sat = clamp01(sat + (rest ? dt : -dt) / 1.6);
        const e = easeInOut(sat), a = t * 0.42;
        p.set(Math.sin(a) * 0.98, 1.42 + Math.sin(t * 0.9) * 0.16 + Math.sin(a * 2) * 0.16, 0.34 + Math.cos(a) * 0.52);
        // (going behind the hive she rises over the roof)
        p.y += smoothstep(0.1, -0.2, p.z) * 0.42;
        p.lerp(q.set(0, ROOF + 0.4, 0.06), e);
        const v = bee.root.position, dx = p.x - v.x;
        v.copy(p); v.y += Math.sin(t * 7) * 0.012 * (1 - e);
        bee.root.rotation.y = Math.sin(t * 0.5) * 0.3 * (1 - e) + Math.sin(t * 0.8) * 0.5 * e;
        bee.lean(0.08, 0, dt > 0 ? THREE.MathUtils.clamp((-dx / dt) * 0.35, -0.35, 0.35) : 0, dt);
        if (!rest && bee.joy > 0.62 && k < 10) bee.joy = 0.5;
        bee.update(dt, t);
      },
    };
  };
  return { hard: h, soft: s, dyn, radius: 0.72, colliders: [[0, 0, 0.62], [0.86, 0.14, 0.2], [-0.79, 0.4, 0.2]], thumb: { y: 0.95, zoom: 1.15, yaw: 0.2 } };
}

defineModels({ abece_hive: hive });
