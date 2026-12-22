/**
 * Laguna Cristal: what Cuarzo gives (the half of a geode on a cord, a shell like his with crystals on it) and the
 * crown of the twelve gems, for whoever finds them all.
 */
import * as THREE from 'three';
import { gemCut, type GemId } from '../../kit/cut';
import { crystal } from '../../kit/gem';
import { Geo, type V3 } from '../../kit/geo';
import { TAU } from '../../kit/math';
import { lighten, mix, shade, type ColorLike } from '../../kit/palette';
import { upTo } from '../../models/props/common';
import { geodeBack, geodeFace } from '../../models/props/laguna';
import { TORSO_Z } from '../rig';
import { straps } from './back';
import { SKZ, def, ellipse, pick, torsoFront, torsoR } from './fit';

const pair = (c: ColorLike): [ColorLike, ColorLike] => [shade(c, 0.12), lighten(c, 0.34)];

// ── the half of a geode, on a cord ──
def('neck', 'geode_pendant', colors => {
  const gem = pick(colors, 0, '#A88BEA'), cord = pick(colors, 1, '#B9825A'), gold = pick(colors, 2, '#FFD36A');
  const g = new Geo(), y0 = 0.425, y1 = 0.35, rx = torsoR(y0) + 0.026;
  // the cord: round the neck, lower in front
  const loop: V3[] = ellipse(y0, rx, rx * TORSO_Z, 26).map(([x, y, z]) => { const f = Math.max(0, z / (rx * TORSO_Z)), d = Math.pow(f, 2.2); return [x * (1 - 0.35 * d), y - (y0 - y1) * d, z + 0.03 * d] as V3; });
  g.tube(loop, 0.0085, { c: { y: [shade(cord, 0.12), lighten(cord, 0.12)] } }, 44, 6, true);
  for (const s of [-1, 1]) { const x = s * 0.062; g.ball(0.0145, { at: [x, 0.372, torsoFront(x, 0.372) + 0.018], c: gold }, 10); g.ball(0.0115, { at: [s * 0.084, 0.388, torsoFront(s * 0.084, 0.388) + 0.016], c: lighten(gem, 0.2), glow: 0.3 }, 8); }
  // the stone
  const h = new Geo(), k = { cx: 0, cy: 0, rx: 0.066, ry: 0.06, z: 0, seed: 7 };
  geodeFace(h, k, { gem: [pair(gem), pair(mix(gem, '#FF9CC8', 0.45))], bands: [[0.93, gold], [0.88, '#FFF7EC'], [0.82, mix(gem, '#FFFFFF', 0.55)], [0.77, '#FFF3FA'], [0.72, mix(gem, '#FFFFFF', 0.25)]], n: 9, depth: 0.03, size: 0.036, seg: 26, glow: 0.9 });
  geodeBack(h, k, 0.03, { seg: 22, rough: 0.05 });
  h.ring(0.013, 0.0045, { at: [0, 0.068, -0.004], c: gold }, 12, 6);
  g.merge(h, { at: [0, 0.29, torsoFront(0, 0.29) + 0.036], rot: [-0.2, 0, 0] });
  return { torso: g };
});

// ── a banded shell with crystals growing on it ──
def('back', 'shell_crystal', colors => {
  const shell = pick(colors, 0, '#8E9BE4'), a = pick(colors, 1, '#FF9CC8'), b = pick(colors, 2, '#8FD8F7');
  const g = new Geo(), C: V3 = [0, 0.28, -0.115], R: V3 = [0.205, 0.21, 0.135], lo = shade(shell, 0.16), hi = lighten(shell, 0.16);
  // bands from side to side, each a little over the next one
  const N = 7, W = 22;
  for (let i = 0; i < N; i++) {
    const v0 = -0.94 + (i / N) * 1.88, v1 = v0 + (1.88 / N) * 1.16, rows: V3[][] = [];
    for (let j = 0; j <= 5; j++) {
      const t = j / 5, v = v0 + (v1 - v0) * t, puff = 1 + 0.05 * Math.sin(Math.PI * Math.min(1, t * 1.1)) + 0.02 * (1 - t), q = Math.sqrt(Math.max(0, 1 - v * v));
      rows.push(Array.from({ length: W + 1 }, (_, m) => { const u = -Math.PI / 2 + (m / W) * Math.PI; return [C[0] + Math.sin(u) * q * R[0] * puff, C[1] + v * R[1] * puff, C[2] - Math.cos(u) * q * R[2] * puff] as V3; }));
    }
    const geo = new THREE.BufferGeometry(), pos: number[] = [], ix: number[] = [];
    rows.forEach(r => r.forEach(p => pos.push(...p)));
    for (let j = 0; j < rows.length - 1; j++) for (let m = 0; m < W; m++) { const p = j * (W + 1) + m, q = p + W + 1; ix.push(p, q, p + 1, p + 1, q, q + 1); }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(ix); geo.computeVertexNormals();
    const base = C[1] + v0 * R[1], top = C[1] + v1 * R[1];
    g.add(geo, { c: { fn: p => mix(lo, hi, 0.25 + 0.75 * Math.min(1, Math.max(0, (p.y - base) / (top - base)))) } });
  }
  g.tube(ellipse(0, R[0] + 0.003, R[1] + 0.003, 28).map(([x, , z]) => [C[0] + x, C[1] + z, C[2] - 0.004] as V3), 0.02, { c: { y: [shade(shell, 0.26), shade(shell, 0.08)] } }, 40, 7, true);
  // the crystals: three bunches along its back
  const grow: [number, number, number, ColorLike, number][] = [[0, 0.3, 0.12, a, 1], [0.05, 0.46, 0.085, b, 2], [-0.055, 0.44, 0.08, '#FFE08A', 3], [0.0, -0.18, 0.09, b, 4], [0.07, -0.05, 0.06, a, 5], [-0.07, -0.02, 0.066, '#B7F0CF', 6], [0.0, 0.72, 0.06, a, 7]];
  for (const [x, v, h, c, seed] of grow) {
    const u = x / R[0], w = Math.sqrt(Math.max(0.05, 1 - u * u - v * v)), n = new THREE.Vector3(u / R[0], v / R[1] + 1.2, -w / R[2]).normalize();
    crystal(g, { h, r: h * 0.27, c: pair(c), at: [C[0] + x, C[1] + v * R[1], C[2] - w * R[2] * 1.0 + 0.012], q: upTo([n.x + x * 3, n.y, n.z]), seed, gem: 2, glow: 0.8 });
  }
  straps(g, shade(shell, 0.34), 0.39);
  return { torso: g, hideTail: true };
});

// ── the crown of the twelve gems: two waves of gold, a gem on every crest, the tallest in front ──
/** Round the head from the middle of the front. */
const CROWN: GemId[] = ['rose_quartz', 'sapphire', 'amethyst', 'emerald', 'topaz', 'jade', 'moonstone', 'opal', 'amber', 'turquoise', 'ruby', 'diamond'];
def('head', 'gem_crown', colors => {
  const gold = pick(colors, 0, '#FFCF5C'), pearl = pick(colors, 1, '#FFF6E4');
  const g = new Geo(), n = CROWN.length, rx = 0.146, rz = rx * SKZ, W = n * 8;
  const front = (a: number): number => 0.5 + 0.5 * Math.cos(a), shine = { y: [shade(gold, 0.24), lighten(gold, 0.24)] as [ColorLike, ColorLike] };
  const at = (a: number, y: number, out: number): V3 => [Math.sin(a) * (rx + out), y, Math.cos(a) * (rz + out)];
  // the band
  g.tube(ellipse(0, rx, rz, 28), 0.0125, { c: shine }, 52, 7, true); g.tube(ellipse(0.03, rx + 0.003, rz + 0.003, 28), 0.009, { c: shine }, 52, 6, true);
  for (let i = 0; i < n * 2; i++) g.ball(0.0085, { at: at((i / (n * 2)) * TAU, 0.0155, 0.004), c: lighten(gold, 0.42) }, 8);
  // the waves
  const crest = (a: number): number => 0.034 + 0.034 + 0.056 * front(a);
  for (const k of [0, 1]) {
    const path = Array.from({ length: W }, (_, i) => { const a = (i / W) * TAU, up = Math.pow(0.5 + 0.5 * Math.cos(a * n + k * Math.PI), 0.85); return at(a, 0.034 + (k ? 0.02 + 0.02 * front(a) : crest(a) - 0.034) * up, 0.005 + (k ? 0.008 : 0.022) * up); });
    g.tube(path, k ? 0.0052 : 0.0068, { c: { y: [shade(gold, 0.12), lighten(gold, 0.3)] } }, W * 2, 5, true);
  }
  for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * TAU; g.ball(0.0105, { at: at(a, 0.062 + 0.02 * front(a), 0.014), c: { y: [shade(pearl, 0.12), lighten(pearl, 0.5)] } }, 10); }
  // the gems, each facing out in its cup of gold
  CROWN.forEach((id, i) => {
    const a = (i / n) * TAU, s = 0.05 + 0.032 * front(a), h = new Geo(), lean = new Geo();
    gemCut(h, id, { rot: [Math.PI / 2, 0, 0], s, glow: 0.85 });
    h.ball(1, { at: [0, -s * 0.5, -s * 0.12], s: [s * 0.26, s * 0.17, s * 0.22], c: { y: [shade(gold, 0.16), lighten(gold, 0.2)] } }, 10);
    lean.merge(h, { rot: [-0.16, 0, 0] });
    g.merge(lean, { at: at(a, crest(a) + s * 0.42, 0.03), rot: [0, a, 0] });
  });
  const out = new Geo();
  out.merge(g, { at: [0, 0.219, 0.012], rot: [0.02, 0, 0] });
  return { head: out, open: true };
});
