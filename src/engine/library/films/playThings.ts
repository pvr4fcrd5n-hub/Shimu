/** The things of the workshop: the sketch pad, a screen under a lens, three lights, a head of triangles, the cards of the code and the bug. */
import * as THREE from 'three';
import type { Geo, V3 } from '../../kit/geo';
import { TAU, hash01, lerp, smoothstep } from '../../kit/math';
import { lighten, shade, type ColorLike } from '../../kit/palette';
import { INK, PAPER, WHITE, type PaperThing, type PropState } from '../paperKit';
import { HALO, LIT, VEIL } from '../lunaria/kit';
import { aura, button, face, since, whole, type P2 } from './lifeKit';
import { RABBIT, STAR, SKYINK, hand, mosaic, rabbit, screenshot, type Ink } from './playKit';

type Part = PaperThing['parts'][number];
/** Shows only the first part (0 … 1) of what was drawn, in the order it was drawn. */
function drawn(o: THREE.Object3D, k: number): number { const m = o as THREE.Mesh, n = m.geometry?.index?.count ?? 0, q = Math.floor((n * Math.min(1, Math.max(0, k))) / 3) * 3; m.geometry?.setDrawRange(0, q); return q; }

// ───────────────────────────── the sketch pad ─────────────────────────────

/** A line of pencil or crayon, piece after piece. */
function pen(g: Geo, P: readonly P2[], c: ColorLike, w = 0.013, z = 0.03): void {
  for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i]!, [x, y] = P[i + 1]!, L = Math.hypot(x - a, y - b); g.add(new THREE.PlaneGeometry(L + w * 0.8, w * (0.8 + 0.4 * hash01(i * 3.1 + a * 9))), { at: [(a + x) / 2, (b + y) / 2, z + (i % 2) * 0.0006], rot: [0, 0, Math.atan2(y - b, x - a)], c }); }
}
const arc = (x: number, y: number, rx: number, ry: number, a0: number, a1: number, n = 14): P2[] => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n); return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; });
const GRAPHITE = '#5E5776';
const cloudLine = (x: number, y: number, s: number): P2[] => [...arc(x - 0.13 * s, y, 0.07 * s, 0.06 * s, -1.6, -4.6, 8), ...arc(x, y + 0.05 * s, 0.1 * s, 0.09 * s, 2.7, 0.4, 10), ...arc(x + 0.14 * s, y, 0.075 * s, 0.065 * s, 1.5, -1.6, 8), [x - 0.13 * s, y - 0.06 * s]];
/** A round pencil rabbit in the air, the great-grandparent of Cuadritos. */
function pencilRabbit(g: Geo, x: number, y: number, s: number, c: ColorLike = GRAPHITE): void {
  const q = (P: P2[]): P2[] => P.map(([a, b]) => [x + a * s, y + b * s]);
  pen(g, q(arc(0, 0.12, 0.13, 0.11, 2.1, 2.1 + TAU, 18)), c); for (const d of [-1, 1]) pen(g, q([[d * 0.09, 0.2], [d * 0.12 - 0.05, 0.38], [d * 0.05 - 0.05, 0.42], [d * 0.02, 0.23]]), c);
  pen(g, q(arc(0, -0.09, 0.1, 0.11, 1.9, 1.9 + TAU, 16)), c); for (const d of [-1, 1]) { pen(g, q([[d * 0.09, -0.04], [d * 0.2, 0.03]]), c); pen(g, q([[d * 0.05, -0.18], [d * 0.1, -0.27], [d * 0.16, -0.26]]), c); pen(g, q([[d * 0.045, 0.15], [d * 0.045, 0.11]]), c, 0.02); } pen(g, q(arc(0, 0.085, 0.03, 0.02, Math.PI, TAU, 5)), c);
}
const arrow = (g: Geo, P: P2[], c: ColorLike): void => { for (let i = 0; i < P.length - 1; i += 2) pen(g, [P[i]!, P[i + 1]!], c, 0.016); const [x, y] = P[P.length - 1]!, [a, b] = P[P.length - 3]!, t = Math.atan2(y - b, x - a); for (const s of [2.5, -2.5]) pen(g, [[x, y], [x + Math.cos(t + s) * 0.06, y + Math.sin(t + s) * 0.06]], c, 0.016); };
/** `with`: { draw: 'idea' | 'jump' | 'rules' } = a light bulb; a rabbit from cloud to cloud; somebody new and its three rules. */
const pad: PaperThing = {
  parts: [
    { build: g => {
      g.box(1.3, 0.94, 0.03, { at: [0, 0.56, -0.03], c: '#3F8EA0' }, 0.01); for (const [i, c] of [WHITE, '#F2E9D8', '#FFFDF6'].entries()) g.box(1.24 - i * 0.008, 0.88 - i * 0.008, 0.008, { at: [i * 0.004, 0.55 - i * 0.004, -0.006 + i * 0.008], c }, 0);
      for (let i = 0; i < 12; i++) { const x = (i - 5.5) * 0.098; g.box(0.02, 0.028, 0.002, { at: [x, 0.95, 0.016], c: '#6B5E86' }, 0); g.hoop(0.036, 0.008, { at: [x, 0.99, 0.0], rot: [0, Math.PI / 2, 0], c: '#B9C2DA' }, 10, 5); }
      for (const s of [-1, 1]) g.box(0.05, 0.3, 0.03, { at: [s * 0.46, 0.12, -0.1], rot: [0.3, 0, 0], c: '#C98A5A' }, 0); g.box(1.2, 0.05, 0.1, { at: [0, 0.075, 0.02], c: '#D99A64' }, 0);
      g.box(0.11, 0.055, 0.05, { at: [-0.42, 0.128, 0.04], rot: [0, 0, 0.06], c: '#FF9AB4' }, 0.008); g.box(0.045, 0.057, 0.052, { at: [-0.45, 0.127, 0.04], rot: [0, 0, 0.06], c: '#6E8CE0' }, 0.006);
      for (let i = 0; i < 9; i++) g.box(0.012, 0.008, 0.01, { at: [-0.32 + hash01(i * 3.1) * 0.26, 0.106, 0.03 + hash01(i * 5.3) * 0.04], rot: [0, 0, i], c: '#E88AA2' }, 0);
    }, mat: PAPER },
    { build: (g, _c, o = {}) => {
      if (o.draw === 'jump') {
        pen(g, cloudLine(-0.38, 0.32, 1.15), '#6E8CE0'); pen(g, cloudLine(0.4, 0.38, 1.15), '#6E8CE0'); pencilRabbit(g, 0, 0.6, 0.72);
        arrow(g, arc(-0.03, 0.42, 0.32, 0.42, 2.85, 0.42, 21), '#2FA8A2');
      } else if (o.draw === 'rules') {
        // somebody new: a star with boots and a cape
        const S: P2[] = Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * TAU, r = i % 2 ? 0.095 : 0.19; return [-0.32 + Math.sin(a) * r, 0.62 + Math.cos(a) * r]; });
        pen(g, S, '#F2A02E', 0.022); pen(g, [[-0.36, 0.65], [-0.36, 0.61]], GRAPHITE, 0.024); pen(g, [[-0.28, 0.65], [-0.28, 0.61]], GRAPHITE, 0.024); pen(g, arc(-0.32, 0.585, 0.04, 0.03, Math.PI, TAU, 6), GRAPHITE, 0.014);
        for (const s of [-1, 1]) pen(g, [[-0.32 + s * 0.07, 0.47], [-0.32 + s * 0.08, 0.36], [-0.32 + s * 0.15, 0.36]], '#E8566E', 0.024); pen(g, [[-0.44, 0.56], [-0.56, 0.4], [-0.44, 0.42], [-0.4, 0.5]], '#7C5CE0', 0.022);
        // rule 1: jump; rule 2: catch stars; rule 3: watch out for the puddle
        for (const [i, c] of ['#2FA8A2', '#F2A02E', '#5B78E0'].entries()) { const y = 0.79 - i * 0.24; for (let k = 0; k <= i; k++) pen(g, [[0.03, y + 0.04 - k * 0.04], [0.045, y + 0.04 - k * 0.04]], GRAPHITE, 0.022); if (i === 0) { pen(g, arc(0.27, y - 0.06, 0.13, 0.15, 2.9, 0.4, 10), c, 0.02); pen(g, [[0.31, y + 0.05], [0.395, y - 0.01], [0.41, y + 0.09]], c, 0.02); } else if (i === 1) for (const x of [0.17, 0.31, 0.45]) pen(g, Array.from({ length: 11 }, (_, j): P2 => { const a = (j / 10) * TAU, r = j % 2 ? 0.024 : 0.055; return [x + Math.sin(a) * r, y + Math.cos(a) * r]; }), c, 0.014); else { pen(g, arc(0.3, y - 0.03, 0.17, 0.045, 0, TAU, 14), c, 0.02); pen(g, [[0.24, y + 0.1], [0.36, y - 0.0]], '#E8566E', 0.022); pen(g, [[0.36, y + 0.1], [0.24, y - 0.0]], '#E8566E', 0.022); } }
      } else {
        pen(g, [...arc(0, 0.6, 0.17, 0.17, -1.1, 4.24, 22)], GRAPHITE, 0.017); pen(g, [[-0.075, 0.45], [-0.07, 0.36], [0.07, 0.36], [0.075, 0.45]], GRAPHITE, 0.017); pen(g, [[-0.06, 0.32], [0.06, 0.32]], GRAPHITE, 0.017); pen(g, [[-0.06, 0.46], [-0.05, 0.6], [0, 0.54], [0.05, 0.6], [0.06, 0.46]], '#F2A02E', 0.015);
        for (let i = 0; i < 7; i++) { const a = lerp(-0.5, Math.PI + 0.5, i / 6); pen(g, [[Math.cos(a) * 0.23, 0.6 + Math.sin(a) * 0.23], [Math.cos(a) * 0.31, 0.6 + Math.sin(a) * 0.31]], '#F2A02E', 0.02); }
      }
    }, mat: PAPER },
    { build: g => { g.cone(0.026, 0.07, { at: [0, 0.035, 0], rot: [Math.PI, 0, 0], c: '#F2CFA0' }, 8); g.cone(0.01, 0.026, { at: [0, 0.012, 0], rot: [Math.PI, 0, 0], c: INK }, 6); g.cyl(0.026, 0.026, 0.3, { at: [0, 0.22, 0], c: '#FFC23C' }, 8); g.cyl(0.028, 0.028, 0.04, { at: [0, 0.385, 0], c: '#C9D2E2' }, 8); g.cyl(0.026, 0.026, 0.04, { at: [0, 0.42, 0], c: '#FF8FA8' }, 8); }, mat: PAPER },
    { build: (g, _c, o = {}) => { if ((o.draw ?? 'idea') === 'idea') aura(g, [0, 0.6, 0.02], 0.36, '#FFC23C', 0.34); }, mat: HALO },
  ],
  move: (parts, t, o) => {
    const T = since(parts, t), k = smoothstep(0.3, 1, (T + 0.9) / 4.4) * 1.0, line = parts[1] as THREE.Mesh, q = drawn(line, k), P = line.geometry?.getAttribute('position'), I = line.geometry?.index, p = parts[2]!;
    if (P && I && q > 2 && k < 1) { const i = I.getX(q - 1); p.position.set(P.getX(i), P.getY(i), 0.05); p.rotation.set(0.5, 0, -0.6 + 0.12 * Math.sin(t * 17)); }
    else { const u = smoothstep(3.5, 4.2, T); p.position.set(lerp(0.36, 0.5, u), 0.13, 0.1); p.rotation.set(0.25, 0, lerp(-0.6, -0.25, u)); }
    const on = o.draw && o.draw !== 'idea' ? 0 : smoothstep(3.3, 3.8, T) * (0.92 + 0.08 * Math.sin(t * 4)); parts[3]!.visible = on > 0.01; parts[3]!.scale.setScalar(1); parts[3]!.position.z = 0.004 * on;
  },
};

// ───────────────────────────── screens and light ─────────────────────────────

const SC = 0.0285, SX = 40 * SC, SY = 26 * SC, S0 = 0.14;
/** A tablet with the game on it. `with`: { lens } = a magnifying glass comes near, and there are the squares. */
const lens: PaperThing = {
  parts: [
    { build: g => { g.box(SX + 0.17, SY + 0.17, 0.02, { at: [0, S0 + SY / 2, -0.03], c: WHITE }, 0); g.box(SX + 0.13, SY + 0.13, 0.05, { at: [0, S0 + SY / 2, -0.022], c: { y: ['#3A3170', '#5A4FA6'] } }, 0.02); button(g, SX / 2 + 0.034, S0 + SY / 2, 0.004, 0.014, 0.014, 0.006, '#8E84D6', 8); for (const s of [-1, 1]) g.box(0.08, 0.14, 0.03, { at: [s * 0.4, 0.05, -0.1], rot: [0.3, 0, 0], c: '#C98A5A' }, 0); }, mat: PAPER },
    { build: g => { const s = screenshot(); mosaic(g, s.P, s.ink, { c: SC, y: S0, z: 0.008 }); }, mat: PAPER },
    { build: (g, _c, o = {}) => { if (!o.lens) return;
      const { P, ink } = screenshot(), K = 0.088; button(g, 0, 0, 0, 0.335, 0.335, 0.002, '#241C48', 34);
      for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const d = Math.hypot(i * K, j * K); if (d > 0.325) continue; const a = P[12 - j]?.[21 + i] ?? 'C', s = K - 0.012; g.add(new THREE.PlaneGeometry(s, s), { at: [i * K, j * K, 0.006], c: ink[a]! }); g.add(new THREE.PlaneGeometry(s * 0.5, s * 0.22), { at: [i * K - s * 0.16, j * K + s * 0.28, 0.008], c: lighten(ink[a]!, 0.35) }); } }, mat: LIT },
    { build: (g, _c, o = {}) => { if (!o.lens) return; g.hoop(0.35, 0.034, { at: [0, 0, 0.01], c: '#FFC23C' }, 36, 8); g.hoop(0.35, 0.018, { at: [0, 0, 0.034], c: '#FFE9A6' }, 36, 5); g.capsule(0.045, 0.3, { at: [0.4, -0.4, 0.01], rot: [0, 0, Math.PI / 4], c: '#7C5CE0' }, 10); g.capsule(0.05, 0.05, { at: [0.29, -0.29, 0.01], rot: [0, 0, Math.PI / 4], c: '#FFC23C' }, 10); }, mat: PAPER },
  ],
  move: (parts, t, o) => { if (!o.lens) return; const T = since(parts, t), k = smoothstep(0.7, 2.1, T), x = lerp(0.86, 0.04, k) + 0.012 * Math.sin(t * 1.1), y = lerp(0.95, S0 + 13.5 * SC, k) + 0.012 * Math.sin(t * 1.5); for (const i of [2, 3]) { parts[i]!.position.set(x, y, 0.09); parts[i]!.scale.setScalar(lerp(0.7, 1, k)); } },
};

/** One square of a screen, made huge: its red, green and blue lights cross and make new colours. */
const rgb: PaperThing = {
  parts: [
    { build: g => { g.box(1.36, 1.24, 0.02, { at: [0, 0.68, -0.05], c: WHITE }, 0); g.box(1.3, 1.18, 0.04, { at: [0, 0.68, -0.045], c: '#3B3078' }, 0.04); g.box(1.18, 1.06, 0.01, { at: [0, 0.68, -0.018], c: '#0C0820' }, 0); for (const s of [-1, 1]) g.box(0.16, 0.12, 0.12, { at: [s * 0.42, 0.05, -0.04], c: '#5A4FA6' }, 0); for (const [i, c] of ['#FF4A4A', '#3FE07A', '#4A7CFF'].entries()) button(g, (i - 1) * 0.1, 0.12, -0.02, 0.026, 0.026, 0.02, c, 12); }, mat: PAPER },
    ...([[1, 0.02, 0.015], [0.015, 0.86, 0.05], [0.04, 0.12, 1]] as const).map((c, i): Part => ({ mat: HALO, build: g => { const k = new THREE.Color(c[0], c[1], c[2]); g.add(new THREE.CircleGeometry(0.3, 44), { at: [0, 0, 0.004 * i], c: k }); } })),
  ],
  move: (parts, t) => {
    const T = since(parts, t) % 9, apart = 1 - smoothstep(1.3, 2.8, T) + smoothstep(7.9, 8.9, T), r = lerp(0.25, 0.35, apart) * (1 - smoothstep(5.8, 6.8, T) + smoothstep(7.9, 8.9, T)), turn = 0.12 * Math.sin(t * 0.7);
    for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + (i * TAU) / 3 + turn; parts[1 + i]!.position.set(Math.cos(a) * r * 0.92, 0.65 + Math.sin(a) * r * 0.8, 0); parts[1 + i]!.scale.setScalar(lerp(1, 0.55, apart)); }
  },
};

/** An animal's head of triangles, like folded paper: first its edges, then one side after another. */
const PINKS = ['#FFB0C8', '#F48FB4', '#FFC6D6', '#E87AA8', '#FF9CBC'];
function shell(add: (geo: THREE.BufferGeometry, at: V3, s: V3, rot: V3, cs: readonly string[]) => void): void {
  add(new THREE.IcosahedronGeometry(1, 1), [0, 0.46, 0], [0.42, 0.38, 0.36], [0, 0.2, 0], PINKS); add(new THREE.IcosahedronGeometry(1, 0), [0, 0.36, 0.3], [0.17, 0.12, 0.14], [0.3, 0, 0], ['#FFE6EC', '#FFD3DF', '#FFF2F4']);
  for (const s of [-1, 1]) { add(new THREE.ConeGeometry(1, 1, 5, 2), [s * 0.2, 0.96, -0.02], [0.17, 0.44, 0.1], [0, 0.4, -s * 0.16], PINKS); add(new THREE.ConeGeometry(1, 1, 4, 1), [s * 0.205, 0.93, 0.06], [0.09, 0.3, 0.05], [0, 0.78, -s * 0.16], ['#FF7FA8', '#F2689A']); }
}
const poly: PaperThing = {
  parts: [
    { build: g => shell((geo, at, s, rot, cs) => { const q = geo.index ? geo.toNonIndexed() : geo; g.add(q, { at, s, rot, flat: true, c: { fn: (_p, n) => new THREE.Color(cs[Math.floor(hash01(Math.round(n.x * 40) * 1.7 + Math.round(n.y * 40) * 5.3 + Math.round(n.z * 40) * 9.1) * cs.length) % cs.length]!) } }); }), mat: PAPER },
    { build: g => shell((geo, at, s, rot) => {
      const m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...s)), e = new THREE.EdgesGeometry(geo, 1), P = e.getAttribute('position'), a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
      for (let i = 0; i < P.count; i += 2) { a.fromBufferAttribute(P, i).applyMatrix4(m); b.fromBufferAttribute(P, i + 1).applyMatrix4(m); const d = b.clone().sub(a), L = d.length(); if (L < 0.01) continue; g.add(new THREE.CylinderGeometry(0.0055, 0.0055, L, 4, 1, true), { at: [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2], q: new THREE.Quaternion().setFromUnitVectors(up, d.normalize()), c: '#FFFDF6' }); }
    }), mat: LIT },
    { build: g => { for (const s of [-1, 1]) { g.ball(1, { at: [s * 0.17, 0.5, 0.325], rot: [0, s * 0.45, 0], s: [0.05, 0.068, 0.03], c: INK }, 9); g.ball(1, { at: [s * 0.17 + 0.018, 0.53, 0.355], s: [0.018, 0.022, 0.01], c: '#FFFFFF' }, 6); } g.add(new THREE.OctahedronGeometry(1, 0), { at: [0, 0.42, 0.44], s: [0.045, 0.03, 0.025], flat: true, c: '#E0567A' }); }, mat: PAPER },
    { build: g => { g.cyl(0.36, 0.4, 0.07, { at: [0, 0.035, 0], c: { y: ['#4A3F86', '#7464C8'] } }, 6); g.cyl(0.33, 0.33, 0.012, { at: [0, 0.075, 0], c: '#9DF2E0' }, 6); }, mat: PAPER },
  ],
  move: (parts, t) => { const T = since(parts, t), y = 0.09 + 0.02 * Math.sin(t * 1.6), r = Math.sin(t * 0.62) * 0.75; for (let i = 0; i < 3; i++) { parts[i]!.rotation.y = r; parts[i]!.position.y = y; } drawn(parts[0]!, smoothstep(0.1, 1, (T - 0.5) / 2.4)); parts[2]!.visible = T > 2.5; parts[2]!.scale.y = t % 3.7 < 0.12 ? 0.97 : 1; parts[3]!.rotation.y = t * 0.3; },
};

// ───────────────────────────── the code ─────────────────────────────

const CW = 0.5, CH = 0.72, CARD: readonly string[] = ['#7C5CE0', '#22A89C', '#F2902E'];
const bigArrow = (g: Geo, x: number, y: number, up: 1 | -1, c: ColorLike, z: number): void => { const P: P2[] = [[-0.03, -0.09], [0.03, -0.09], [0.03, 0.01], [0.075, 0.01], [0, 0.1], [-0.075, 0.01], [-0.03, 0.01]]; const Q = P.map(([a, b]): P2 => [x + a * up, y + b * up]); g.extrude(Q, 0.012, { at: [0, 0, z], c }, 0); };
/** One instruction: a finger on a button, up, or down. */
function card(g: Geo, i: number): void {
  const c = CARD[i]!; g.box(CW + 0.03, CH + 0.03, 0.02, { at: [0, CH / 2, -0.012], c: WHITE }, 0.004); g.box(CW, CH, 0.03, { at: [0, CH / 2, 0], c: { y: [shade(c, 0.12), lighten(c, 0.1)] } }, 0.02); g.box(CW - 0.07, CH - 0.17, 0.006, { at: [0, CH / 2 + 0.045, 0.016], c: '#FFFBF0' }, 0);
  for (let k = 0; k <= i; k++) button(g, (k - i / 2) * 0.07, 0.062, 0.016, 0.02, 0.02, 0.008, '#FFFFFF', 10);
  const y = CH / 2 + 0.03;
  if (i === 0) { g.box(0.3, 0.05, 0.02, { at: [0, y - 0.15, 0.03], c: '#5A4FA6' }, 0.004); g.ball(1, { at: [0, y - 0.125, 0.03], s: [0.115, 0.075, 0.03], c: { y: ['#D63A5E', '#FF7C94'] } }, 18); hand(g, 0, y - 0.075, 0.075, 0.6); }
  else { mosaic(g, rabbit(i === 1 ? 'jump' : 'fall'), RABBIT, { c: 0.0145, x: -0.055, y: y - (i === 1 ? 0.09 : 0.19), z: 0.026, d: 0.008 }); g.box(0.3, 0.02, 0.006, { at: [-0.03, y - 0.215, 0.022], c: '#35BE96' }, 0); bigArrow(g, 0.15, y, i === 1 ? 1 : -1, c, 0.024); }
}
const slot = (i: number, o: PropState): number => (o.hole || o.fix ? (i - 1) * 0.6 : (i - 0.5) * 0.64);
/** The code of the game, in cards. `with`: nothing = two cards that light up in order, { hole } = the place of the third is empty, { bug } = somebody looks out of it, { fix } = the third card clicks in. */
const code: PaperThing = {
  parts: [
    { build: (g, _c, o = {}) => { const w = o.hole || o.fix ? 1.86 : 1.28; g.box(w + 0.03, 0.075, 0.16, { at: [0, 0.03, 0], c: WHITE }, 0); g.box(w, 0.07, 0.17, { at: [0, 0.035, 0.01], c: { y: ['#8E5A40', '#C98A5A'] } }, 0.01); if (o.hole || o.fix) { const x = slot(2, o), y = 0.1 + CH / 2; g.box(CW - 0.02, CH - 0.02, 0.004, { at: [x, y, -0.02], c: '#4A3F86' }, 0); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { if (i < 7) g.box(0.045, 0.02, 0.008, { at: [x + (i - 3) * 0.076, y + (s * CH) / 2, 0.0], c: '#FFFFFF' }, 0); g.box(0.02, 0.045, 0.008, { at: [x + (s * CW) / 2, y + (i - 4) * 0.082, 0.0], c: '#FFFFFF' }, 0); } } }, mat: PAPER },
    { build: g => card(g, 0), mat: PAPER }, { build: g => card(g, 1), mat: PAPER }, { build: (g, _c, o = {}) => { if (o.fix) card(g, 2); }, mat: PAPER },
    ...[0, 1, 2].map((i): Part => ({ mat: LIT, build: (g, _c, o = {}) => { if (i === 2 && !o.fix) return; const e = 0.034; for (const s of [-1, 1]) { g.box(e, CH + e * 2, 0.03, { at: [(s * (CW + e)) / 2, CH / 2, 0], c: '#FFE04A' }, 0); g.box(CW + e * 2, e, 0.03, { at: [0, CH / 2 + (s * (CH + e)) / 2, 0], c: '#FFE04A' }, 0); } } })),
    { build: (g, _c, o = {}) => { if (o.bug) bugHead(g, 0, 0, 0.17); }, mat: PAPER },
    { build: (g, _c, o = {}) => { if (o.bug) g.box(CW + 0.06, 0.16, 0.05, { at: [slot(2, o), 0.03, 0.09], c: '#A86C46' }, 0.01); }, mat: PAPER },
  ],
  move: (parts, t, o) => {
    const T = since(parts, t), n = o.fix ? 3 : 2, step = 1.05, start = o.fix ? 1.9 : 0.5, now = T < start ? -1 : Math.floor((T - start) / step) % (n + 1);
    for (let i = 0; i < 3; i++) { const on = now === i, x = slot(i, o), drop = i === 2 ? 1 - smoothstep(0.5, 1.2, T) : 0, y = 0.07 + (on ? 0.045 : 0) + drop * 0.9 + (i === 2 && T > 1.2 && T < 1.5 ? 0.03 * Math.sin(((T - 1.2) / 0.3) * Math.PI) : 0); parts[1 + i]!.position.set(x, y, 0.02); parts[1 + i]!.rotation.z = drop * 0.4; parts[4 + i]!.position.set(x, y, 0.02); parts[4 + i]!.visible = on; }
    if (o.bug) { const k = smoothstep(0.9, 1.5, T); parts[7]!.position.set(slot(2, o), lerp(-0.1, 0.36, k) + 0.02 * Math.sin(t * 2.2), 0.045); parts[7]!.rotation.z = 0.12 * Math.sin(t * 1.7) * k; }
  },
};

/** The face of the bug, with its glasses and its two feelers. */
function bugHead(g: Geo, x: number, y: number, r: number): void {
  g.ball(1, { at: [x, y, 0], s: [r * 1.12, r, r * 0.6], c: { y: ['#5B48B8', '#9A84F2'] } }, 20);
  face(g, [x, y, 0], r, { flat: r * 0.6, wide: 0.44, mood: 'happy' });
  for (const s of [-1, 1]) { g.hoop(r * 0.34, r * 0.06, { at: [x + s * r * 0.44, y + r * 0.1, r * 0.66], c: '#FFD23C' }, 20, 6); g.taper([[x + s * r * 0.3, y + r * 0.85, 0], [x + s * r * 0.5, y + r * 1.35, 0], [x + s * r * 0.95, y + r * 1.5, 0]], () => r * 0.05, { c: '#4A3B9A' }, 8, 5); g.ball(r * 0.13, { at: [x + s * r * 0.98, y + r * 1.5, 0], c: '#9DF2E0' }, 8); }
  g.box(r * 0.22, r * 0.07, r * 0.07, { at: [x, y + r * 0.12, r * 0.68], c: '#FFD23C' }, 0);
}
/** A small friendly bug that waves. */
const bug: PaperThing = {
  parts: [
    { build: g => {
      g.ball(1, { at: [0, 0.36, -0.06], s: [0.36, 0.31, 0.24], c: { y: ['#189A92', '#5FE0C8'] } }, 24); g.box(0.012, 0.4, 0.02, { at: [0, 0.4, 0.176], rot: [-0.25, 0, 0], c: '#0F7A78' }, 0);
      for (const [a, b, r] of [[-0.19, 0.48, 0.05], [0.19, 0.48, 0.05], [-0.23, 0.29, 0.045], [0.23, 0.29, 0.045]] as const) g.ball(1, { at: [a, b, 0.115], rot: [0, a * 2.4, 0], s: [r, r, 0.03], c: '#FFE27A' }, 10);
      for (const s of [-1, 1]) for (const [y, dy] of [[0.3, -0.12], [0.2, -0.16]] as const) g.taper([[s * 0.28, y, 0], [s * 0.42, y - 0.02, 0.03], [s * 0.47, Math.max(0.02, y + dy), 0.05]], () => 0.024, { c: '#4A3B9A' }, 8, 6);
      for (const s of [-1, 1]) g.ball(1, { at: [s * 0.13, 0.05, 0.06], s: [0.08, 0.045, 0.09], c: '#4A3B9A' }, 10); g.taper([[-0.3, 0.42, 0.02], [-0.43, 0.4, 0.06], [-0.47, 0.3, 0.1]], () => 0.026, { c: '#4A3B9A' }, 8, 6);
    }, mat: PAPER },
    { build: g => bugHead(g, 0, 0, 0.235), mat: PAPER, at: [0, 0.76, 0.06] },
    { build: g => { g.taper([[0, 0, 0], [0.1, 0.12, 0.03], [0.14, 0.27, 0.05]], () => 0.027, { c: '#4A3B9A' }, 8, 6); g.ball(0.045, { at: [0.14, 0.29, 0.05], c: '#6E58D0' }, 9); }, mat: PAPER, at: [0.3, 0.44, 0.02] },
    { build: g => { for (const s of [-1, 1]) button(g, s * 0.235 * 0.44, 0.235 * 0.1, 0.235 * 0.66, 0.235 * 0.33, 0.235 * 0.33, 0.004, '#DDF6FF', 16); }, mat: VEIL, at: [0, 0.76, 0.06] },
  ],
  move: (parts, t) => { const a = 0.08 * Math.sin(t * 1.9); for (const i of [1, 3]) parts[i]!.rotation.z = a; parts[2]!.rotation.z = -0.15 + 0.38 * Math.sin(t * 6.5) * smoothstep(-0.4, 0.4, Math.sin(t * 1.3)); whole(parts).position.y = 0.012 * Math.abs(Math.sin(t * 2.6)); },
};

/** A small computer with the code of a game in blocks of colour. */
const computer: PaperThing = {
  parts: [
    { build: g => { g.box(0.98, 0.7, 0.02, { at: [0, 0.6, -0.03], c: WHITE }, 0); g.box(0.94, 0.66, 0.05, { at: [0, 0.6, -0.02], c: { y: ['#4A3F86', '#7464C8'] } }, 0.02); g.box(0.84, 0.54, 0.004, { at: [0, 0.61, 0.008], c: '#241C48' }, 0); g.box(0.14, 0.2, 0.05, { at: [0, 0.18, -0.04], c: '#5A4FA6' }, 0); g.box(0.5, 0.04, 0.26, { at: [0, 0.06, -0.02], c: '#5A4FA6' }, 0.01); g.box(0.8, 0.045, 0.26, { at: [0, 0.03, 0.26], c: '#F2EEFF' }, 0.01); for (let i = 0; i < 27; i++) g.box(0.062, 0.02, 0.05, { at: [((i % 9) - 4) * 0.082, 0.055, 0.18 + Math.floor(i / 9) * 0.075], c: i % 7 === 3 ? '#FF8FB4' : i % 5 === 2 ? '#9DF2E0' : '#CFC6FF' }, 0); }, mat: PAPER },
    { build: g => { const cs = ['#5FE0C8', '#FFC86A', '#FF8FB4', '#9CB4FF']; for (let i = 0; i < 8; i++) { let x = -0.37 + (i % 3) * 0.055; for (let k = 0; k < 2 + (i % 2); k++) { const L = 0.07 + 0.12 * hash01(i * 3.1 + k * 7); if (x + L > 0.1) break; g.box(L, 0.032, 0.004, { at: [x + L / 2, 0.82 - i * 0.058, 0.014], c: cs[(i + k) % 4]! }, 0); x += L + 0.022; } } const ink: Ink = { ...RABBIT, ...SKYINK }; mosaic(g, rabbit('jump'), ink, { c: 0.0135, x: 0.25, y: 0.5, z: 0.014 }); mosaic(g, STAR, ink, { c: 0.012, x: 0.34, y: 0.42, z: 0.014 }); }, mat: LIT },
    { build: g => { g.box(0.014, 0.04, 0.005, { at: [0.12, 0.414, 0.016], c: '#FFFFFF' }, 0); }, mat: LIT },
  ],
  move: (parts, t) => { parts[2]!.visible = t % 1 < 0.55; },
};

export const THING_PROPS: Record<string, PaperThing> = { sketch_pad: pad, pixel_lens: lens, rgb_lights: rgb, poly_head: poly, code_cards: code, code_bug: bug, code_screen: computer };
