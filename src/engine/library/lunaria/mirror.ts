/**
 * The Moon Mirror: old silver, an oval glass and the moons carved round it, one for each person of the
 * family who has crossed it. It is the heart of the six stories, so it changes with them:
 *
 *   moons: 2 (default) · 3 · 6 · 7   half: the last one is only half carved   foxes: two little fox prints
 *   cloth: true = under its white sheet, 'floor' = the sheet at its foot
 *   ripple: the glass moves like a pond, it can be crossed   crack: a thin crack
 */
import * as THREE from 'three';
import { TAU, hash01, lerp, smoothstep } from '../../kit/math';
import { col, mix } from '../../kit/palette';
import { TOY, type PaperThing, type PropPainter } from '../paperKit';
import { GLASS, HALO, LIT, RIPPLE } from './kit';
import { CY, RX, RY, frame, moons, plates } from './mirrorShapes';

/** The glass itself: a pond of moonlight; the light on it comes from its material. */
const glass = (alive: boolean): PropPainter => (g, _c, o = {}) => {
  if (!!o.ripple !== alive || (o.cloth && o.cloth !== 'floor')) return;
  const geo = new THREE.CircleGeometry(1, 48);
  const deep = col(alive ? '#5B48C8' : '#7FA3DA'), top = col(alive ? '#A48CF0' : '#CFE6FA');
  g.add(geo, { at: [0, CY, 0.022], s: [RX + 0.004, RY + 0.004, 1], c: { fn: p => deep.clone().lerp(top, smoothstep(-0.9, 0.9, p.y + p.x * 0.3)) }, glow: alive ? 0.3 : 0.1 });
  if (alive) for (let i = 0; i < 16; i++) { const a = hash01(i * 3.7) * TAU, r = Math.sqrt(hash01(i * 5.1 + 1)) * 0.84; g.star(0.009 + hash01(i * 2.1) * 0.012, 0.004, { at: [Math.cos(a) * r * RX, CY + Math.sin(a) * r * RY, 0.026], c: '#FFF6D0', glow: 1 }); }
  if (o.crack) {
    const line = (pts: [number, number][]): void => { for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; g.box(Math.hypot(x1 - x0, y1 - y0) + 0.006, 0.0075, 0.004, { at: [(x0 + x1) / 2, CY + (y0 + y1) / 2, 0.027], rot: [0, 0, Math.atan2(y1 - y0, x1 - x0)], c: '#FFFFFF', glow: 0.6 }, 0); } };
    line([[0.05, 0.42], [0.02, 0.27], [0.08, 0.14], [0.01, 0.02], [0.05, -0.12]]); line([[0.08, 0.14], [0.17, 0.08], [0.2, -0.03]]); line([[0.02, 0.27], [-0.09, 0.2]]);
  }
};

const sheet: PropPainter = (g, _c, o = {}) => {
  if (!o.cloth) return;
  const white = col('#FFFFFF'), fold = col('#B9B6E0');
  if (o.cloth === 'floor') { // a soft heap beside its foot
    for (const [x, y, z, a, b, r] of [[0.36, 0.05, 0.2, 0.24, 0.06, 0.2], [0.46, 0.1, 0.18, 0.15, 0.07, -0.3], [0.26, 0.075, 0.24, 0.13, 0.06, 0.4], [0.4, 0.13, 0.2, 0.1, 0.05, 0.9]] as const) g.ball(1, { at: [x, y, z], s: [a, b, 0.11], rot: [0.1, r, r * 0.3], c: { y: [mix('#FFFFFF', '#B9B6E0', 0.75), '#FFFFFF'] } }, 16);
    return;
  }
  const A = 46, B = 18, P = new Float32Array((A + 1) * (B + 1) * 3), C: number[] = [], I: number[] = [];
  for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) {
    const t = j / B, a = lerp(-2.25, 2.25, i / A), wave = Math.sin(a * 6.5 + Math.sin(t * 4) * 0.5), k = j * (A + 1) + i;
    const w = (RX + 0.13) * Math.sqrt(smoothstep(-0.02, 0.36, t)) * (1 + 0.16 * t), d = (0.1 + 0.1 * t) * Math.min(1, 0.25 + t * 5), y = lerp(CY + RY + 0.13, 0.05 + 0.035 * Math.sin(a * 3 + 1), t);
    P[k * 3] = Math.sin(a) * w * (1 + wave * 0.035 * t); P[k * 3 + 1] = y; P[k * 3 + 2] = Math.cos(a) * d + wave * 0.028 * t + 0.03;
    C.push(0.5 + 0.5 * wave * smoothstep(0, 0.5, t));
    if (i < A && j < B) I.push(k, k + A + 1, k + 1, k + 1, k + A + 1, k + A + 2);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setIndex(I); geo.computeVertexNormals();
  let i = 0; g.add(geo, { c: { fn: () => fold.clone().lerp(white, 0.35 + 0.65 * C[i++]) } });
};

const shine: PropPainter = (g, _c, o = {}) => {
  if (!o.ripple) return;
  const geo = new THREE.RingGeometry(0.0001, 1, 36, 8), c = col('#A99BFF');
  g.add(geo, { s: [RX + 0.42, RY + 0.42, 1], c: { fn: p => { const u = Math.min(1, Math.hypot(p.x, p.y)); return c.clone().multiplyScalar(0.62 * (1 - u) * (1 - u)); } } });
};

export const moonMirror: PaperThing = {
  parts: [{ build: g => frame(g) }, { build: (g, _c, o = {}) => plates(g, Number(o.moons ?? 2)) }, { build: (g, _c, o = {}) => moons(g, Number(o.moons ?? 2), { half: !!o.half, foxes: !!o.foxes }), mat: LIT }, { build: glass(false), mat: GLASS }, { build: glass(true), mat: RIPPLE }, { build: sheet, mat: TOY }, { build: shine, mat: HALO, at: [0, CY, -0.07] }],
  move(parts, t, o) { if (o.ripple) parts[6].scale.setScalar(1 + Math.sin(t * 2.1) * 0.05); },
};
