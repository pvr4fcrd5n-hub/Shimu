/**
 * Cuarto de Dinosaurios: six shapes for a friendly prehistoric room. Broken eggshells, lava that
 * glows, big leaves and three-toed prints; nothing with teeth. Same toy look as the rest of the
 * furniture. Front = +z, footprint w x d cells of 0.5; the wall piece has its back on z = 0 and
 * y = 0 at its middle.
 * Moving part (`dyn`): the sparks that climb out of the volcano.
 */
import * as THREE from 'three';
import { Geo, rng, type Paint, type V3 } from '../../kit/geo';
import { MAT } from '../../kit/material';
import { mix, type ColorLike } from '../../kit/palette';
import { defineModels, type Dyn, type Model, type Params } from '../types';
import { CREAM, INK, TAU, bead, blossom, colorP, grad, grad2, lighten, shade } from '../props/common';
import { ext, gloss, puff } from './big_parts';
import { BLUSH, sleepyFace } from './small_parts';

const PI = Math.PI;

/**
 * An eggshell broken all around: a round egg standing on y = 0, cut at the height `cut(a)` (a = 0 at
 * +z) by a zigzag of `teeth` points. Thick, with a pale inside. `r` radius, `h` height of the whole egg,
 * `sink` how much of it is under the floor (its foot is flat and wide then).
 */
/** Radius of an egg (radius r, height h, `sink` of it below y = 0) at a height. */
const eggR = (r: number, h: number, sink: number, y: number): number => r * Math.pow(Math.max(0, Math.sin(PI * Math.pow(Math.min(1, Math.max(0, (y + sink) / h)), 0.86))), 0.62);

export function brokenShell(g: Geo, o: { r: number; h: number; cut: (a: number) => number; teeth: number; amp: number; thick?: number; sink?: number }, c: ColorLike, inside: ColorLike, seg = 4): void {
  const N = o.teeth * seg, M = 14, th = o.thick ?? 0.035;
  const pos: number[] = [], col: THREE.Color[] = [], idx: number[] = [];
  const deep = shade(c, 0.26), top = lighten(c, 0.14), inT = lighten(inside, 0.1), inB = shade(inside, 0.2);
  const rAt = (y: number, k: number): number => eggR(o.r, o.h, o.sink ?? 0, y) - k;
  const yCut = (i: number): number => {
    const a = (i / N) * TAU, f = (i % seg) / seg, z = Math.abs(f - 0.5) * 2; // 1 at the points, 0 in the valleys
    const jag = ((Math.floor(i / seg + 0.5) * 7) % 5) / 5;
    return o.cut(a) + (z - 0.5) * o.amp * (0.75 + jag * 0.5);
  };
  const base = 0.05;
  // rows: outside from the ground to the cut, then inside back down
  for (let side = 0; side < 2; side++) for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
    const a = (i / N) * TAU, t = side ? 1 - j / M : j / M, yc = yCut(i % N), k = side ? th : 0;
    const y = (side ? base + 0.02 : 0) + (yc - (side ? base + 0.02 : 0)) * t, r = j === (side ? M : 0) ? (side ? 0 : rAt(0.035, 0)) : Math.max(0.01, rAt(Math.max(0.035, y + (side ? 0.012 : 0)), k));
    pos.push(Math.sin(a) * r, side ? y - 0.004 * (1 - t) : y, Math.cos(a) * r);
    col.push(side ? mix(inB, inT, t) : mix(deep, top, Math.min(1, y / ((o.h - (o.sink ?? 0)) * 0.75))));
  }
  const W = N + 1;
  for (let j = 0; j < 2 * M + 1; j++) for (let i = 0; i < N; i++) { const a = j * W + i, b = a + 1, d = a + W, e = d + 1; idx.push(a, b, d, b, e, d); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // the seam at a = 0 shares its normal
  const nm = geo.getAttribute('normal') as THREE.BufferAttribute;
  for (let j = 0; j < 2 * M + 2; j++) { const a = j * W, b = a + N, x = nm.getX(a) + nm.getX(b), y = nm.getY(a) + nm.getY(b), z = nm.getZ(a) + nm.getZ(b), l = Math.hypot(x, y, z) || 1; nm.setXYZ(a, x / l, y / l, z / l); nm.setXYZ(b, x / l, y / l, z / l); }
  // the colours are painted vertex by vertex: look each one up by its place
  const key = (x: number, y: number, z: number): string => [x, y, z].map(v => Math.round(v * 2e4) + 0).join();
  const at = new Map<string, THREE.Color>();
  for (let i = 0; i < col.length; i++) at.set(key(pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!), col[i]!);
  g.add(geo, { c: { fn: p => at.get(key(p.x, p.y, p.z)) ?? top } });
}

/** A flat spot that lies on the outside of an egg (same egg as `brokenShell`). */
function shellSpot(g: Geo, r: number, h: number, sink: number, a: number, y: number, size: number, c: ColorLike): void {
  const rAt = (v: number): number => eggR(r, h, sink, v);
  const R = rAt(y), up = (rAt(y + 0.02) - rAt(y - 0.02)) / 0.04, n = new THREE.Vector3(Math.sin(a), -up, Math.cos(a)).normalize();
  bead(g, { at: [Math.sin(a) * R, y, Math.cos(a) * R], q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n), s: [size, size * 0.86, 0.011], c }, 12, 8);
}

/** A big soft leaf: a blade with a paler rib. `path` goes from the stem to the tip. */
function leaf(g: Geo, path: V3[], w: number, c: ColorLike, sway = 0.08, up: V3 = [0, 1, 0]): void {
  g.blade(path, t => w * Math.pow(Math.sin(Math.min(1, t * 0.93 + 0.07) * PI), 0.7) + 0.003, 0.016, { c: { fn: (_p, n, t) => mix(shade(c, 0.2), lighten(c, 0.18), Math.min(1, 0.35 + 0.4 * t + 0.25 * Math.max(0, n.y))) }, sway: [0, sway] }, 16, up);
  const rib = path.map(([x, y, z]): V3 => [x + up[0] * 0.012, y + up[1] * 0.012, z + up[2] * 0.012]);
  g.taper(rib, t => 0.0095 * (1 - t * 0.7), { c: lighten(c, 0.4), sway: [0, sway] }, 16, 5);
}

/** A three-toed print standing on y = 0 (facing +z): a pad and three round toes. */
function printShape(s: number): THREE.Shape {
  const sh = new THREE.Shape();
  sh.moveTo(-0.13 * s, 0);
  sh.bezierCurveTo(-0.2 * s, 0.12 * s, -0.24 * s, 0.2 * s, -0.31 * s, 0.33 * s);
  sh.bezierCurveTo(-0.4 * s, 0.5 * s, -0.26 * s, 0.6 * s, -0.17 * s, 0.48 * s);
  sh.bezierCurveTo(-0.14 * s, 0.43 * s, -0.115 * s, 0.43 * s, -0.11 * s, 0.5 * s);
  sh.bezierCurveTo(-0.13 * s, 0.86 * s, 0.13 * s, 0.86 * s, 0.11 * s, 0.5 * s);
  sh.bezierCurveTo(0.115 * s, 0.43 * s, 0.14 * s, 0.43 * s, 0.17 * s, 0.48 * s);
  sh.bezierCurveTo(0.26 * s, 0.6 * s, 0.4 * s, 0.5 * s, 0.31 * s, 0.33 * s);
  sh.bezierCurveTo(0.24 * s, 0.2 * s, 0.2 * s, 0.12 * s, 0.13 * s, 0);
  sh.closePath();
  return sh;
}

// ───────────────────────────── egg bed ─────────────────────────────

/** Bed inside a broken egg, 3 x 3: the shell is low at the front and rises behind the pillow; a nest of twigs around it. */
function bedEgg(p: Params): Model {
  const shell = colorP(p, 'c0', '#FFF1D6'), spots = colorP(p, 'c1', '#93DDB4'), quilt = colorP(p, 'c2', '#FFAA8A');
  const h = new Geo(), s = new Geo(), R = 0.62, H = 1.5, SINK = 0.33;
  // front low, back high: a smooth step from one to the other
  const cut = (a: number): number => { const k = 0.5 - 0.5 * Math.cos(a), t = k * k * (3 - 2 * k); return 0.36 + 0.55 * t; };
  brokenShell(h, { r: R, h: H, cut, sink: SINK, teeth: 15, amp: 0.1, thick: 0.04 }, shell, mix(shell, '#FFD9B8', 0.4), 4);
  for (const [a, y, r] of [[0.35, 0.2, 0.062], [-0.42, 0.24, 0.05], [0.02, 0.125, 0.04], [0.95, 0.27, 0.05], [1.25, 0.15, 0.06], [-1.05, 0.17, 0.065], [-1.45, 0.33, 0.048], [1.75, 0.38, 0.062], [2.25, 0.22, 0.055], [2.5, 0.58, 0.07], [-2.05, 0.5, 0.07], [-2.6, 0.27, 0.06], [3.1, 0.42, 0.055], [-2.85, 0.68, 0.052]] as const) shellSpot(h, R, H, SINK, a, y, r, spots);
  // the nest: rings of twigs and a few leaves tucked in
  const rnd = rng(11), twig = ['#C79A6E', '#D9B48A', '#B98A6B', '#E6C79C'];
  for (let i = 0; i < 66; i++) {
    const row = i % 4, a = (i / 66) * TAU + rnd() * 0.14, y = [0.022, 0.03, 0.062, 0.096][row]! + rnd() * 0.01, r = [0.655, 0.6, 0.632, 0.615][row]! + rnd() * 0.012, len = 0.15 + rnd() * 0.12, tilt = (rnd() - 0.5) * 0.34;
    const at = (d: number, k: number): V3 => [Math.sin(a + d) * (r + Math.abs(d) * 0.05), Math.max(0.02, y + k), Math.cos(a + d) * (r + Math.abs(d) * 0.05)];
    h.taper([at(-len, -tilt * 0.12), at(0, 0.006), at(len, tilt * 0.12)], () => 0.021, { c: { y: [shade(twig[(i * 7) % 4]!, 0.16), lighten(twig[(i * 7) % 4]!, 0.12)] } }, 5, 7);
  }
  for (const [a, k] of [[0.55, 0.3], [-0.75, -0.3], [2.0, 0.2], [-2.3, -0.2]] as const) {
    const x = Math.sin(a), z = Math.cos(a);
    leaf(s, [[x * 0.62, 0.11, z * 0.62], [x * 0.655 + z * k * 0.12, 0.15, z * 0.655 - x * k * 0.12], [x * 0.67 + z * k * 0.34, 0.12, z * 0.67 - x * k * 0.34]], 0.05, '#7FD494', 0);
  }
  // mattress and quilt fill the egg
  bead(s, { at: [0, 0.26, 0.02], s: [0.555, 0.13, 0.545], c: grad(CREAM, 0.1) }, 28, 12);
  bead(s, { at: [0, 0.285, 0.13], s: [0.55, 0.15, 0.43], c: { fn: (q, _n, t) => { const u = Math.sin(q.x * 9 + 1.6) * Math.cos(q.z * 7); return mix(shade(quilt, 0.16), lighten(quilt, 0.16 + 0.1 * u), t); } } }, 32, 14);
  // the turned-back edge of the quilt, a row of little prints on it
  s.taper([[-0.5, 0.33, -0.13], [-0.25, 0.41, -0.165], [0, 0.432, -0.175], [0.25, 0.41, -0.165], [0.5, 0.33, -0.13]], t => 0.05 * Math.pow(Math.sin(PI * (0.12 + t * 0.76)), 0.4), { c: lighten(quilt, 0.45) }, 20, 9);
  for (const [x, z, a] of [[-0.24, 0.08, 0.3], [0.02, 0.2, -0.15], [0.26, 0.06, 0.25], [-0.13, 0.32, -0.2], [0.2, 0.34, 0.1]] as const) {
    const y = 0.285 + 0.15 * Math.sqrt(Math.max(0, 1 - (x / 0.55) ** 2 - ((z - 0.13) / 0.43) ** 2));
    const n = new THREE.Vector3(x / 0.3025, (y - 0.285) / 0.0225, (z - 0.13) / 0.185).normalize();
    const g = new Geo(); ext(g, printShape(0.15), 0.012, { at: [0, -0.055, 0], c: lighten(quilt, 0.55) }, 0.004, 4);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a));
    s.merge(g, { at: [x + n.x * 0.004, y + n.y * 0.004, z + n.z * 0.004], q });
  }
  puff(s, [0, 0.42, -0.33], [0.3, 0.1, 0.15], grad2('#FFF9EC', 0.12, 0.1), { rot: [0.25, 0, 0] }, 16, 10);
  puff(s, [0, 0.465, -0.22], [0.16, 0.075, 0.08], grad2(spots, 0.12, 0.24), { rot: [0.3, 0, 0.05] }, 14, 9);
  gloss(s, [-0.04, 0.53, -0.225], [0.055, 0.014, 0.025], lighten(spots, 0.2));
  // a piece of shell that fell by the nest
  const bit = new Geo(); brokenShell(bit, { r: 0.12, h: 0.24, cut: () => 0.085, teeth: 6, amp: 0.05, thick: 0.014 }, shell, mix(shell, '#FFD9B8', 0.4), 4);
  h.merge(bit, { at: [0.6, 0.012, 0.6], rot: [0.35, 0.4, -0.3] });
  return { hard: h, soft: s, thumb: { yaw: 0.45, zoom: 0.98 } };
}

// ───────────────────────────── volcano lamp ─────────────────────────────

/** Little volcano lamp for a table, 1 x 1: lava that glows and runs down, a ring of cloud and a sleepy face. */
function lampVolcano(p: Params): Model {
  const rock = colorP(p, 'c0', '#B98A9B'), lava = colorP(p, 'c1', '#FF9E5E'), cloud = colorP(p, 'c2', '#FFF6E4');
  const h = new Geo(), s = new Geo();
  const hot = mix(lava, '#FFE27A', 0.6);
  // foot of grass and round stones
  h.turned([[0, 0], [0.205, 0], [0.215, 0.016], [0.19, 0.036], [0, 0.04]], { c: { y: [shade('#93DDA0', 0.2), '#A6E5A6'] } }, 24, 3);
  // mountain with soft ridges
  const prof: [number, number][] = [[0.178, 0.025], [0.17, 0.06], [0.142, 0.125], [0.112, 0.2], [0.09, 0.262], [0.082, 0.29], [0.07, 0.297], [0.058, 0.288], [0.05, 0.262]];
  const curve = new THREE.CatmullRomCurve3(prof.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'catmullrom', 0.4).getPoints(24).map(q => new THREE.Vector2(q.x, q.y));
  const m = new THREE.LatheGeometry(curve, 40), mp = m.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < mp.count; i++) { const x = mp.getX(i), z = mp.getZ(i), k = 1 + 0.045 * Math.cos(Math.atan2(z, x) * 7 + 0.4) * Math.max(0, 1 - mp.getY(i) / 0.29); mp.setXYZ(i, x * k, mp.getY(i), z * k); }
  m.computeVertexNormals();
  h.add(m, { c: { y: [shade(rock, 0.2), lighten(rock, 0.24)] } });
  // lava: the lake at the top and tongues that run down
  bead(h, { at: [0, 0.284, 0], s: [0.062, 0.02, 0.062], c: hot, glow: 2 }, 18, 8);
  h.ring(0.07, 0.013, { at: [0, 0.296, 0], c: { y: [lava, hot] }, glow: 1.8 }, 26, 7);
  const rOn = (y: number): number => { for (let i = 1; i < curve.length; i++) if (curve[i]!.y >= y) { const a = curve[i - 1]!, b = curve[i]!, t = (y - a.y) / Math.max(1e-5, b.y - a.y); return a.x + (b.x - a.x) * t; } return 0.08; };
  for (const [a, y1, w] of [[0.72, 0.13, 0.021], [-0.62, 0.17, 0.018], [1.65, 0.19, 0.016], [-1.75, 0.12, 0.02], [2.75, 0.16, 0.019], [0.08, 0.225, 0.017]] as const) {
    const path: V3[] = [];
    for (let i = 0; i <= 5; i++) { const y = 0.292 + (y1 - 0.292) * (i / 5), r = rOn(y) + 0.003, b = a + Math.sin(i * 1.1 + a) * 0.05; path.push([Math.sin(b) * r, y, Math.cos(b) * r]); }
    h.taper(path, t => w * (0.72 + 0.5 * t * t), { c: { y: [lava, hot] }, glow: 1.7 }, 12, 8);
  }
  sleepyFace(h, [0, 0.1, 0.163], 0.092);
  // a ring of cloud around the top, open so the lava shows
  for (let i = 0; i < 7; i++) {
    const a = -1.9 - (i / 6) * (TAU - 3.0) + 0.2, r = 0.118 + (i % 2) * 0.012;
    puff(s, [Math.sin(a) * r, 0.262 + (i % 3) * 0.014, Math.cos(a) * r], [0.043 + (i % 3) * 0.007, 0.036 + (i % 2) * 0.006, 0.041], { y: [shade(cloud, 0.1), lighten(cloud, 0.35)] }, {}, 12, 9);
  }
  // pebbles and two little ferns at the foot
  for (const [a, r, c] of [[0.6, 0.019, rock], [-0.85, 0.024, lighten(rock, 0.2)], [2.4, 0.022, rock], [-2.2, 0.018, lighten(rock, 0.25)]] as const) bead(h, { at: [Math.sin(a) * 0.185, 0.04, Math.cos(a) * 0.185], s: [r, r * 0.75, r], c: grad(c, 0.14) }, 9, 6);
  for (const a of [1.2, -1.45]) for (const d of [-0.5, 0, 0.5]) {
    const x = Math.sin(a) * 0.178, z = Math.cos(a) * 0.178;
    s.taper([[x, 0.035, z], [x + Math.sin(a + d) * 0.014, 0.068, z + Math.cos(a + d) * 0.014], [x + Math.sin(a + d) * 0.03, 0.082 - Math.abs(d) * 0.02, z + Math.cos(a + d) * 0.03]], t => 0.011 * Math.sin((t * 0.85 + 0.15) * PI) + 0.002, { c: { y: ['#4FAE7B', '#93DDA0'] } }, 7, 6);
  }
  const dyn = (): Dyn => {
    const grp = new THREE.Group();
    const g = new Geo(); bead(g, { s: 1, c: { y: [lava, lighten(hot, 0.3)] }, glow: 2 }, 10, 8);
    const geo = g.build();
    const sparks = Array.from({ length: 6 }, (_, i) => { const me = new THREE.Mesh(geo, MAT.soft); me.castShadow = false; grp.add(me); return { me, ph: (i * 0.618) % 1, a: i * 2.4 }; });
    const step = (t: number): void => {
      for (const k of sparks) {
        const u = (t * 0.26 + k.ph) % 1, r = 0.012 + u * 0.05;
        k.me.position.set(Math.sin(k.a + u * 1.5) * r, 0.3 + u * 0.15, Math.cos(k.a + u * 1.5) * r);
        k.me.scale.setScalar(0.0165 * Math.min(1, u * 8) * (1 - u * u));
      }
    };
    step(0);
    return { obj: grp, update: (_dt, t) => step(t) };
  };
  return { hard: h, soft: s, dyn, thumb: { yaw: 0.25 } };
}

// ───────────────────────────── footprint chair ─────────────────────────────

/** Chair 2 x 2 whose back is a three-toed print, on four stubby feet with little claws. */
function chairPrint(p: Params): Model {
  const skin = colorP(p, 'c0', '#93DDB4'), cush = colorP(p, 'c1', '#FFE27A'), claw = colorP(p, 'c2', '#FFF6E4');
  const s = new Geo();
  // feet: round paws with three claws
  for (const x of [-0.25, 0.25]) for (const z of [-0.2, 0.22]) {
    s.turned([[0, 0.005], [0.075, 0.005], [0.092, 0.03], [0.085, 0.07], [0.066, 0.13], [0.07, 0.22], [0, 0.23]], { at: [x, 0, z], c: { y: [shade(skin, 0.2), skin] } }, 16, 3);
    if (z > 0) puff(s, [x, 0.036, z + 0.055], [0.078, 0.036, 0.062], grad2(skin, 0.18, 0.06), {}, 14, 8);
    for (const d of [-0.045, 0, 0.045]) bead(s, { at: [x + d, 0.024, z + (z > 0 ? 0.112 : 0.085) - Math.abs(d) * 0.35], s: [0.0175, 0.018, 0.024], c: { y: [shade(claw, 0.12), claw] } }, 9, 7);
  }
  // seat: a fat body and a round cushion with a rolled edge
  bead(s, { at: [0, 0.255, 0.01], s: [0.4, 0.105, 0.37], c: { y: [shade(skin, 0.2), lighten(skin, 0.08)] } }, 28, 14);
  bead(s, { at: [0, 0.325, 0.03], s: [0.315, 0.07, 0.29], c: { y: [shade(cush, 0.16), lighten(cush, 0.16)] } }, 26, 12);
  s.ring(0.305, 0.017, { at: [0, 0.325, 0.03], s: [1, 1, 0.92], c: lighten(cush, 0.32) }, 32, 7);
  for (const [x, z] of [[-0.12, -0.02], [0.12, -0.02], [0, 0.13]] as const) bead(s, { at: [x, 0.391, z], s: [0.017, 0.009, 0.017], c: lighten(cush, 0.55) }, 8, 5);
  // back: the print, thick, with a softer pad inside each toe
  const back = new Geo();
  ext(back, printShape(0.93), 0.12, { c: { y: [shade(skin, 0.14), lighten(skin, 0.16)] } }, 0.042, 8);
  const pad: Paint = { y: [shade(cush, 0.06), lighten(cush, 0.2)] };
  puff(back, [0, 0.23, 0.058], [0.135, 0.15, 0.03], pad, {}, 18, 12);
  puff(back, [0, 0.57, 0.058], [0.068, 0.115, 0.028], pad, {}, 14, 10);
  for (const x of [-1, 1]) puff(back, [x * 0.24, 0.4, 0.058], [0.052, 0.09, 0.026], pad, { rot: [0, 0, -x * 0.5] }, 14, 10);
  // claws on the toes
  puff(back, [0, 0.735, 0.012], [0.045, 0.05, 0.036], { y: [shade(claw, 0.1), lighten(claw, 0.2)] }, {}, 12, 9);
  for (const x of [-1, 1]) puff(back, [x * 0.322, 0.51, 0.012], [0.038, 0.044, 0.032], { y: [shade(claw, 0.1), lighten(claw, 0.2)] }, { rot: [0, 0, -x * 0.5] }, 12, 9);
  s.merge(back, { at: [0, 0.26, -0.29], rot: [-0.1, 0, 0] });
  // arms: two short rolls, like little front paws
  for (const x of [-1, 1]) {
    s.taper([[x * 0.33, 0.3, -0.18], [x * 0.385, 0.42, -0.06], [x * 0.37, 0.415, 0.1], [x * 0.335, 0.36, 0.2]], t => 0.066 - 0.008 * Math.sin(t * PI), { c: { y: [shade(skin, 0.12), lighten(skin, 0.12)] } }, 14, 12);
    for (const d of [-0.026, 0.004, 0.034]) bead(s, { at: [x * 0.33 + d - 0.004, 0.335, 0.257], s: [0.013, 0.015, 0.016], c: claw }, 8, 6);
  }
  // a short round tail behind and three plates
  s.taper([[0, 0.24, -0.3], [0.02, 0.2, -0.38], [0.07, 0.2, -0.43]], t => 0.07 * (1 - t) + 0.02, { c: grad(skin, 0.12) }, 10, 10);
  for (const [x, y, r] of [[-0.17, 0.3, 0.036], [0.17, 0.3, 0.036]] as const) puff(s, [x, y - 0.03, 0.345], [r, r * 0.8, 0.014], lighten(skin, 0.3), { rot: [-0.25, x, 0] }, 10, 7);
  return { soft: s, thumb: { yaw: 0.42 } };
}

// ───────────────────────────── fossil ─────────────────────────────

/** Fossil on the wall, 2 x 1: the bones of a happy long-necked dinosaur in a round-edged stone. */
function fossil(p: Params): Model {
  const stone = colorP(p, 'c0', '#D9B48A'), bone = colorP(p, 'c1', '#FFF6E4');
  const h = new Geo();
  // the slab: an uneven round outline, a paler bed inside it
  const outline = (k: number, dy = 0): THREE.Shape => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, j = 1 + [0.02, -0.035, 0.03, 0, -0.03, 0.035, -0.01, 0.03, -0.035, 0.01, 0.035, -0.025, 0.02, -0.02][i]!; const c = Math.cos(a), si = Math.sin(a), sq = Math.pow(c ** 4 + si ** 4, -0.25); pts.push(new THREE.Vector2(c * sq * 0.4 * k * j, si * sq * 0.305 * k * j + dy)); }
    const sh = new THREE.Shape(); sh.setFromPoints(new THREE.SplineCurve([...pts, pts[0]!]).getPoints(56)); return sh;
  };
  ext(h, outline(1.0), 0.07, { at: [0, 0, 0.04], c: { y: [shade(stone, 0.2), lighten(stone, 0.12)] } }, 0.026, 1);
  ext(h, outline(0.9), 0.02, { at: [0, 0, 0.074], c: { y: [lighten(stone, 0.2), lighten(stone, 0.42)] } }, 0.008, 1);
  const Z = 0.092, bp: Paint = { y: [shade(bone, 0.1), lighten(bone, 0.4)] };
  // a bone: a short bar with two knobs at each end
  const boneBar = (a: [number, number], b: [number, number], r: number): void => {
    h.taper([[a[0], a[1], Z], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Z + 0.002], [b[0], b[1], Z]], t => r * (0.85 + 0.35 * Math.abs(t * 2 - 1) ** 2), { c: bp }, 8, 8);
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    for (const e of [a, b]) for (const q of [-1, 1]) bead(h, { at: [e[0] + nx * q * r * 0.8, e[1] + ny * q * r * 0.8, Z], s: [r * 1.05, r * 1.05, r * 0.95], c: bp }, 9, 6);
  };
  // spine: vertebrae from the tail's tip, over the back, up the neck
  const spine = new THREE.CatmullRomCurve3([[-0.325, 0.03], [-0.27, -0.045], [-0.19, -0.02], [-0.09, 0.05], [0.02, 0.05], [0.1, 0.0], [0.155, 0.055], [0.165, 0.14]].map(([x, y]) => new THREE.Vector3(x, y, Z)));
  for (let i = 0; i <= 17; i++) {
    const t = i / 17, q = spine.getPointAt(t), k = 0.0125 + 0.0135 * Math.sin(Math.min(0.72, t) * PI) ** 0.8;
    bead(h, { at: [q.x, q.y, q.z], s: [k * 0.98, k, 0.017], c: bp }, 9, 7);
    if (t > 0.18 && t < 0.98) { const g = spine.getTangentAt(t); bead(h, { at: [q.x - g.y * k * 1.15, q.y + g.x * k * 1.15, q.z - 0.002], rot: [0, 0, Math.atan2(g.y, g.x)], s: [k * 0.42, k * 0.75, 0.011], c: bp }, 7, 5); }
  }
  // ribs
  for (const [x, y, l] of [[-0.085, 0.04, 0.085], [-0.045, 0.045, 0.108], [-0.003, 0.043, 0.112], [0.038, 0.03, 0.095]] as const) h.taper([[x, y, Z], [x + 0.022, y - l * 0.5, Z + 0.012], [x + 0.002, y - l, Z + 0.004]], t => 0.0105 * (1 - t * 0.45), { c: bp }, 12, 7);
  // legs with round toes
  boneBar([-0.125, 0.01], [-0.145, -0.085], 0.016); boneBar([-0.145, -0.1], [-0.12, -0.175], 0.0135);
  boneBar([0.082, -0.03], [0.1, -0.11], 0.0145); boneBar([0.102, -0.122], [0.085, -0.182], 0.012);
  for (const [x, y] of [[-0.12, -0.196], [0.085, -0.2]] as const) for (const d of [-0.018, 0.004, 0.026]) bead(h, { at: [x + d, y, Z], s: [0.0115, 0.0105, 0.012], c: bp }, 7, 5);
  // skull: big and round, with a dark eye, a smile and a pink cheek
  bead(h, { at: [0.205, 0.185, Z + 0.004], rot: [0, 0, -0.12], s: [0.082, 0.062, 0.028], c: bp }, 20, 12);
  bead(h, { at: [0.268, 0.163, Z + 0.004], rot: [0, 0, -0.12], s: [0.052, 0.036, 0.024], c: bp }, 16, 10);
  bead(h, { at: [0.196, 0.196, Z + 0.03], s: [0.017, 0.02, 0.006], c: INK }, 12, 8);
  bead(h, { at: [0.201, 0.204, Z + 0.036], s: [0.0055, 0.0055, 0.003], c: '#FFFFFF' }, 7, 5);
  bead(h, { at: [0.292, 0.176, Z + 0.024], s: [0.0065, 0.0055, 0.004], c: shade(stone, 0.35) }, 7, 5);
  h.taper([[0.222, 0.151, Z + 0.029], [0.25, 0.14, Z + 0.029], [0.282, 0.146, Z + 0.026]], () => 0.0042, { c: INK }, 9, 6);
  bead(h, { at: [0.223, 0.172, Z + 0.029], s: [0.014, 0.0095, 0.004], c: BLUSH }, 9, 6);
  // around it: a spiral shell, a leaf print and a few raised dots
  const sp: V3[] = [];
  for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * TAU * 2.1, r = 0.006 + 0.05 * t; sp.push([-0.25 + Math.cos(a) * r, 0.17 + Math.sin(a) * r, Z - 0.004]); }
  h.taper(sp, t => 0.005 + 0.0115 * t, { c: { y: [shade(stone, 0.06), lighten(stone, 0.12)] } }, 52, 7);
  for (let i = -2; i <= 2; i++) h.capsule(0.0062, 0.034, { at: [0.235 + i * 0.017, -0.125 - Math.abs(i) * 0.004 + i * 0.012, Z - 0.006], rot: [0, 0, -0.9 + i * 0.02], c: shade(stone, 0.14) }, 6);
  h.taper([[0.185, -0.17, Z - 0.004], [0.24, -0.125, Z - 0.003], [0.29, -0.09, Z - 0.004]], t => 0.0065 * (1 - t * 0.5), { c: shade(stone, 0.1) }, 8, 6);
  for (const [x, y, r] of [[-0.3, -0.15, 0.013], [-0.265, -0.185, 0.009], [0.02, 0.22, 0.011], [-0.03, 0.2, 0.008], [0.325, 0.045, 0.011], [0.3, 0.015, 0.007], [-0.05, -0.2, 0.009]] as const) bead(h, { at: [x, y, Z - 0.006], s: [r, r, 0.008], c: shade(stone, 0.04) }, 8, 5);
  return { hard: h, thumb: { yaw: 0.16, zoom: 0.96 } };
}

// ───────────────────────────── giant plant ─────────────────────────────

/** Giant plant 2 x 2 in a half eggshell: arching leaves, curled ferns and one round flower; a baby dinosaur looks out. */
function plantGiant(p: Params): Model {
  const pot = colorP(p, 'c0', '#FFF1D6'), green = colorP(p, 'c1', '#4FAE7B'), flower = colorP(p, 'c2', '#FF9E8A');
  const h = new Geo(), s = new Geo();
  brokenShell(h, { r: 0.285, h: 0.7, sink: 0.1, cut: () => 0.36, teeth: 10, amp: 0.075, thick: 0.03 }, pot, shade(pot, 0.1), 4);
  const dot = mix(green, '#B6ECC4', 0.5);
  for (const [a, y, r] of [[0.1, 0.17, 0.042], [0.75, 0.25, 0.032], [-0.7, 0.12, 0.034], [-0.35, 0.27, 0.026], [1.5, 0.14, 0.04], [-1.6, 0.24, 0.038], [2.5, 0.2, 0.04], [-2.4, 0.15, 0.034], [0.5, 0.085, 0.024], [3.1, 0.27, 0.03]] as const) shellSpot(h, 0.285, 0.7, 0.1, a, y, r, dot);
  bead(h, { at: [0, 0.3, 0], s: [0.25, 0.04, 0.25], c: { y: ['#8A6048', '#B07F5E'] } }, 20, 8);
  // big arching leaves in two rounds
  const dark = green, light = mix(green, '#C9EDA8', 0.45);
  const L: [number, number, number, number, number][] = [
    // angle, reach, height, how early it turns down (1 = only at the tip), width
    [0.62, 0.42, 1.0, 0.8, 0.15], [-0.78, 0.43, 0.95, 0.78, 0.155], [2.2, 0.42, 1.02, 0.8, 0.15], [-2.3, 0.42, 0.92, 0.78, 0.145],
    [1.42, 0.43, 0.7, 0.7, 0.13], [-1.52, 0.43, 0.74, 0.7, 0.135], [3.05, 0.42, 0.7, 0.72, 0.13], [-0.1, 0.4, 0.66, 0.7, 0.115],
    [0.5, 0.21, 1.42, 1.0, 0.14], [-2.0, 0.24, 1.34, 0.96, 0.14],
  ];
  L.forEach(([a, reach, top, turn, w], i) => {
    const x = Math.sin(a), z = Math.cos(a), path: V3[] = [];
    for (let k = 0; k <= 8; k++) { const t = k / 8, u = 0.04 + reach * Math.pow(t, 1.7); path.push([x * u, 0.3 + (top - 0.3) * (1 - (1 - t / turn) ** 2), z * u]); }
    leaf(s, path, w, i % 3 === 1 ? light : i % 3 === 2 ? mix(dark, light, 0.5) : dark, 0.05, [-x * 0.36, 0.93, -z * 0.36]);
  });
  // curled ferns: a stem that ends in a spiral
  for (const [a, y, r, reach] of [[-0.42, 0.92, 0.075, 0.24], [1.15, 1.16, 0.085, 0.2], [2.8, 1.22, 0.08, 0.2], [-1.25, 0.66, 0.06, 0.3]] as const) {
    const x = Math.sin(a), z = Math.cos(a), path: V3[] = [[x * 0.05, 0.3, z * 0.05], [x * reach * 0.5, 0.3 + (y - 0.3) * 0.55, z * reach * 0.5], [x * reach * 0.72, y - r * 1.9, z * reach * 0.72]];
    for (let i = 0; i <= 14; i++) { const t = i / 14, b = -PI * 0.12 + t * TAU * 1.35, q = r * (1 - t * 0.78); const u = reach * 0.8 + r - Math.cos(b) * q; path.push([x * u, y + Math.sin(b) * q, z * u]); }
    s.taper(path, t => 0.0195 * (1 - t * 0.5), { c: { y: [shade(light, 0.16), lighten(light, 0.24)] }, sway: [0, 0.05] }, 40, 8);
  }
  // one round flower that leans to the front, with a stem of its own
  s.taper([[0.03, 0.3, 0.05], [0.09, 0.52, 0.17], [0.12, 0.66, 0.26]], () => 0.014, { c: light, sway: [0, 0.03] }, 10, 7);
  const f = new Geo();
  for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU; puff(f, [Math.cos(a) * 0.062, 0, Math.sin(a) * 0.062], [0.046, 0.017, 0.034], { y: [shade(flower, 0.06), lighten(flower, 0.22)] }, { rot: [0, -a, 0.25] }, 11, 7); }
  puff(f, [0, 0.012, 0], [0.037, 0.024, 0.037], { y: ['#F7B94C', '#FFE88F'] }, {}, 12, 8);
  s.merge(f, { at: [0.125, 0.68, 0.285], rot: [0.95, 0.25, 0] });
  // the baby looks over the edge of the pot
  const skin = mix(flower, '#FFE9B8', 0.4);
  const b = new Geo();
  bead(b, { at: [0, 0, 0], s: [0.085, 0.076, 0.078], c: { y: [shade(skin, 0.12), lighten(skin, 0.18)] } }, 20, 14);
  bead(b, { at: [0, -0.02, 0.05], s: [0.054, 0.036, 0.046], c: lighten(skin, 0.4) }, 16, 10);
  for (const x of [-1, 1]) {
    bead(b, { at: [x * 0.04, 0.018, 0.0655], s: [0.012, 0.0155, 0.007], c: INK }, 11, 8);
    bead(b, { at: [x * 0.04 + 0.0035, 0.0245, 0.0715], s: [0.0045, 0.0045, 0.003], c: '#FFFFFF' }, 7, 5);
    bead(b, { at: [x * 0.064, -0.008, 0.045], s: [0.0135, 0.0095, 0.007], c: BLUSH }, 8, 6);
    bead(b, { at: [x * 0.013, -0.01, 0.094], s: [0.0042, 0.0035, 0.003], c: shade(skin, 0.4) }, 6, 4);
    puff(b, [x * 0.062, -0.068, 0.062], [0.021, 0.017, 0.024], { y: [shade(skin, 0.06), lighten(skin, 0.15)] }, {}, 10, 7);
  }
  for (const [y, z, r] of [[0.078, 0.02, 0.017], [0.077, -0.022, 0.019], [0.056, -0.06, 0.017]] as const) b.cone(r, r * 2, { at: [0, y, z], rot: [z < -0.05 ? -0.8 : -0.15, 0, 0], s: [0.55, 1, 1], c: lighten(dot, 0.2) }, 9);
  s.merge(b, { at: [-0.1, 0.405, 0.2], rot: [0.05, -0.32, 0.06] });
  return { hard: h, soft: s, thumb: { yaw: 0.2, zoom: 0.98 } };
}

// ───────────────────────────── stump table ─────────────────────────────

/** Table 2 x 2: an old stump that stands on its roots, with moss, mushrooms and an egg asleep in its hollow. */
function tableRoots(p: Params): Model {
  const bark = colorP(p, 'c0', '#B98A6B'), wood = colorP(p, 'c1', '#F6D9A0'), egg = colorP(p, 'c2', '#A8DDF5');
  const h = new Geo(), s = new Geo(), TOP = 0.5;
  // trunk: waisted, with ridges in the bark; the top spreads into the table
  const prof: [number, number][] = [[0.3, 0.0], [0.265, 0.05], [0.235, 0.14], [0.24, 0.25], [0.29, 0.35], [0.375, 0.415], [0.41, 0.45], [0.405, 0.482], [0.38, 0.492]];
  const pts = new THREE.CatmullRomCurve3(prof.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'catmullrom', 0.4).getPoints(26).map(q => new THREE.Vector2(q.x, q.y));
  const g = new THREE.LatheGeometry(pts, 54), pos = g.getAttribute('position') as THREE.BufferAttribute;
  const wave = (a: number): number => Math.cos(a * 9 + 0.6) * 0.6 + Math.cos(a * 5 - 1) * 0.4;
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i), k = 1 + 0.035 * wave(Math.atan2(z, x)) * Math.min(1, (TOP - pos.getY(i)) * 8 + 0.35); pos.setXYZ(i, x * k, pos.getY(i), z * k); }
  g.computeVertexNormals();
  h.add(g, { c: { fn: (q, _n, t) => mix(shade(bark, 0.24), lighten(bark, 0.16), Math.min(1, Math.max(0, 0.35 + 0.35 * t + 0.28 * wave(Math.atan2(q.z, q.x))))) } });
  // table top: pale wood with rings
  h.turned([[0, 0.47], [0.372, 0.47], [0.388, 0.486], [0.376, TOP - 0.002], [0, TOP]], { c: { fn: q => mix(wood, shade(wood, 0.16), 0.5 + 0.5 * Math.sin(Math.hypot(q.x - 0.02, q.z) * 95)) } }, 40, 2);
  for (const [r, w] of [[0.315, 0.006], [0.235, 0.005], [0.155, 0.005], [0.08, 0.005]] as const) h.ring(r, w, { at: [0.012 * (0.32 - r) * 9, TOP - 0.002, 0], s: [1, 0.5, 0.97], c: shade(wood, 0.17) }, 40, 5);
  bead(h, { at: [0.03, TOP - 0.002, 0], s: [0.028, 0.005, 0.026], c: shade(wood, 0.2) }, 12, 5);
  // roots that spread on the floor
  for (const [a, l, r] of [[0.62, 0.445, 0.07], [-0.72, 0.45, 0.075], [1.75, 0.44, 0.068], [-1.85, 0.44, 0.07], [2.7, 0.44, 0.068], [-2.75, 0.45, 0.066]] as const) {
    const x = Math.sin(a), z = Math.cos(a), sx = Math.cos(a) * 0.05, sz = -Math.sin(a) * 0.05;
    h.taper([[x * 0.18, 0.2, z * 0.18], [x * 0.27, 0.085, z * 0.27], [x * 0.36 + sx * 0.5, 0.034, z * 0.36 + sz * 0.5], [x * l + sx, 0.018, z * l + sz]], t => r * (1 - t) ** 0.8 + 0.018, { c: { y: [shade(bark, 0.2), lighten(bark, 0.12)] } }, 14, 10);
  }
  // the hollow at the front, its nest and the egg asleep
  bead(h, { at: [0, 0.185, 0.222], s: [0.125, 0.125, 0.035], c: shade(bark, 0.42) }, 22, 14);
  h.hoop(0.125, 0.024, { at: [0, 0.185, 0.237], c: { y: [shade(bark, 0.06), lighten(bark, 0.24)] } }, 28, 8);
  for (let i = 0; i < 9; i++) { const a = -1.15 + (i / 8) * 2.3; h.taper([[Math.sin(a) * 0.105 - 0.03, 0.098 + (i % 2) * 0.014, 0.262], [Math.sin(a) * 0.1, 0.1 + (i % 2) * 0.014, 0.285], [Math.sin(a) * 0.105 + 0.035, 0.098 + (i % 3) * 0.008, 0.268]], () => 0.0085, { c: i % 2 ? '#E6C79C' : '#D9B48A' }, 5, 5); }
  s.turned([[0, 0], [0.045, 0.006], [0.066, 0.045], [0.06, 0.09], [0.036, 0.13], [0, 0.142]], { at: [0.005, 0.1, 0.262], rot: [0, 0, 0.1], c: { y: [shade(egg, 0.12), lighten(egg, 0.3)] } }, 20, 4);
  for (const [x, y, r] of [[-0.03, 0.2, 0.012], [0.036, 0.212, 0.009], [0.012, 0.226, 0.007]] as const) bead(s, { at: [x, y, 0.262 + 0.05 - (y - 0.17) * 0.35], s: [r, r, 0.006], c: lighten(egg, 0.6) }, 8, 5);
  sleepyFace(s, [0.002, 0.166, 0.3275], 0.027);
  // moss that hangs over the edge, mushrooms and a flower
  for (const [a, w, d] of [[1.0, 0.1, 0.05], [1.28, 0.075, 0.035], [-1.35, 0.09, 0.045], [-1.05, 0.07, 0.03], [2.6, 0.1, 0.04], [-2.4, 0.08, 0.04]] as const) {
    const x = Math.sin(a), z = Math.cos(a);
    puff(s, [x * 0.385, 0.478, z * 0.385], [w * 0.86, 0.026, 0.045], { y: ['#5FBE86', '#A6E5A6'] }, { rot: [0, a, 0] }, 14, 8);
    puff(s, [x * 0.402, 0.478 - d * 0.75, z * 0.402], [w * 0.42, d, 0.024], { y: ['#4FAE7B', '#8FD99A'] }, { rot: [0, a, 0] }, 11, 8);
  }
  const mush = (x: number, y: number, z: number, k: number, c: ColorLike): void => {
    s.turned([[0, 0], [0.016, 0], [0.012, 0.03], [0.014, 0.05], [0, 0.052]], { at: [x, y, z], s: k, c: grad(CREAM, 0.12) }, 10, 2);
    s.turned([[0, 0.04], [0.04, 0.038], [0.045, 0.048], [0.034, 0.07], [0, 0.083]], { at: [x, y, z], s: k, c: { y: [shade(c, 0.1), lighten(c, 0.16)] } }, 16, 3);
    for (const [a, r] of [[0.4, 0.024], [2.4, 0.022], [4.4, 0.026]] as const) bead(s, { at: [x + Math.sin(a) * r * k, y + 0.0725 * k, z + Math.cos(a) * r * k], s: [0.007 * k, 0.004 * k, 0.007 * k], c: '#FFFDF6' }, 6, 4);
  };
  mush(0.235, 0.04, 0.27, 1.25, '#FF8F86'); mush(0.3, 0.03, 0.21, 0.85, '#FFAA8A'); mush(-0.31, 0.03, 0.2, 1, '#C9B4F4');
  blossom(s, [-0.385, 0.512, 0.1], '#FF9CC0', 0.028);
  return { hard: h, soft: s, thumb: { yaw: 0.35 } };
}

defineModels({
  fu_bed_egg: bedEgg, fu_lamp_volcano: lampVolcano, fu_chair_print: chairPrint,
  fu_fossil: fossil, fu_plant_giant: plantGiant, fu_table_roots: tableRoots,
});
