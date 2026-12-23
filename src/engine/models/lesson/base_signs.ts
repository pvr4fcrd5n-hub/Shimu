/**
 * Small pictures of the basics of English that are not a thing one can hold: a splash of a colour, what an exercise asks
 * (choose, match, circle, complete), the times of the day, a book that opens, a long and a short caterpillar. Ids: wo_*.
 */
import * as THREE from 'three';
import { Geo, type Paint, type V3 } from '../../kit/geo';
import { lerp } from '../../kit/math';
import { colorP } from '../props/common';
import { defineModels, type Model, type Params } from '../types';
import { G, GOLD, INK, PI, TAU, blob, cord, drop, egg, gloss, hi, lo, metal, mix, pillow, poly, rr, skin, slab, type P2, rbox } from './cosas_parts';

const main = (p: Params, d: string): string => colorP(p, 'c0', d);

/** A splash of paint, seen from the front, with two drops that jumped out. */
function paint(p: Params): Model {
  const c = main(p, '#F2555F'), h = new Geo(), pale = new THREE.Color(c).getHSL({ h: 0, s: 0, l: 0 }).l > 0.93;
  const edge = Array.from({ length: 56 }, (_, i): P2 => { const t = (i / 56) * TAU, r = 0.296 + 0.043 * Math.cos(8 * t + 0.6) * (0.72 + 0.5 * Math.sin(2.1 * t + 1)) + 0.02 * Math.cos(3 * t + 1.1); return [Math.cos(t) * r * 1.04, Math.sin(t) * r * 0.97]; });
  const shade: Paint = pale ? { y: ['#E2DBF0', '#FFFFFF'] } : G(c, 0.07, 0.1), glow = 0.22;
  if (pale) pillow(h, blob(edge.map(([x, y]): P2 => [x * 1.045, y * 1.045]), 120), 0.06, { at: [0, 0, -0.02], c: '#B9AED6' });
  pillow(h, blob(edge, 120), 0.12, { c: shade, glow }, [0, 0], 10, 8, 0.72);
  for (const [x, y, r] of [[0.41, 0.27, 0.052], [-0.4, -0.29, 0.043], [0.36, -0.36, 0.032]] as const) { if (pale) egg(h, [x, y, -0.012], [r * 1.13, r * 1.13, 0.02], '#B9AED6', 18); egg(h, [x, y, 0], [r, r, 0.032], shade, 18); }
  gloss(h, [-0.11, 0.165, 0.058], [0.078, 0.028, 0.006], [0, 0, 0.42]); gloss(h, [-0.195, 0.085, 0.05], [0.018, 0.018, 0.005]);
  return { hard: h, thumb: { yaw: 0.05 } };
}

/** A pencil whose point rests on `tip`, leaning to the right and to the reader. */
function pencilAt(g: Geo, tip: V3, L = 0.36, lean = -0.62): void {
  const b = new Geo(), R = 0.03, hex = poly(Array.from({ length: 6 }, (_, i): P2 => [Math.cos((i / 6) * TAU) * R, Math.sin((i / 6) * TAU) * R]), 0.005);
  b.turned([[0, 0], [0.006, 0.01], [0.012, 0.024]], { c: INK }, 14, 2);
  b.turned([[0.011, 0.022], [0.0285, 0.078]], { c: '#F8D7A4' }, 18, 2);
  slab(b, hex, L - 0.13, { at: [0, 0.076 + (L - 0.13) / 2, 0], rot: [-PI / 2, 0, 0], c: G('#FFC93C', 0.16, 0.1) }, 0.004, 4, 2);
  b.turned([[0.029, L - 0.056], [0.032, L - 0.05], [0.032, L - 0.02], [0.029, L - 0.016]], { c: metal(0.35) }, 18, 2);
  b.turned([[0.029, L - 0.018], [0.03, L + 0.01], [0.022, L + 0.026], [0, L + 0.03]], { c: '#FF8FAE' }, 18, 4);
  g.merge(b, { at: tip, rot: [0.42, 0, lean] });
}

/** A page of the notebook with the exercise done: 0 choose, 1 match, 2 circle, 3 complete. */
function sheet(p: Params): Model {
  const kind = Number(p.kind ?? 0), h = new Geo(), W = 0.6, H = 0.66, z = 0.016;
  const line = (pts: V3[], r: number, c: string, closed = false): void => cord(h, pts.map(q => [q[0], q[1], z + q[2]] as V3), r, { c }, Math.max(10, pts.length * 5), 8, closed, 0.5);
  const flat = (pts: P2[], c: string, r = 0.012, d = 0.018): void => slab(h, poly(pts, r), d, { at: [0, 0, z], c: G(c, 0.08, 0.1) }, 0.005, 5, 2);
  slab(h, rr(W, H, 0.045), 0.03, { c: { y: ['#EDE6F6', '#FFFFFF'] } }, 0.01, 7, 2);
  slab(h, rr(W, 0.07, 0.03), 0.034, { at: [0, H / 2 - 0.035, 0], c: G('#9C8AE6', 0.08, 0.12) }, 0.01, 6, 2);
  for (let i = 0; i < 5; i++) h.ring(0.018, 0.0065, { at: [-0.22 + i * 0.11, H / 2 - 0.004, 0.0], rot: [0, 0, PI / 2], c: metal(0.3) }, 18, 7);
  const star = (x: number, y: number, r: number, c: string): void => { h.star(r, 0.016, { at: [x, y, z + 0.002], c }); };
  const heart = (x: number, y: number, r: number, c: string): void => slab(h, blob([[0, -r], [r * 0.95, 0.05 * r], [r * 0.72, r * 0.82], [0, r * 0.42], [-r * 0.72, r * 0.82], [-r * 0.95, 0.05 * r]], 40), 0.022, { at: [x, y, z], c: G(c, 0.08, 0.1) }, 0.007, 3, 2);
  const square = (x: number, y: number, r: number, c: string): void => slab(h, rr(r * 1.7, r * 1.7, r * 0.3), 0.022, { at: [x, y, z], c: G(c, 0.08, 0.1) }, 0.007, 5, 2);
  if (kind === 0) {
    // three answers, one of them ticked
    [0.13, -0.045, -0.22].forEach((y, i) => {
      const on = i === 1;
      if (on) slab(h, rr(0.52, 0.155, 0.05), 0.012, { at: [0, y, z - 0.002], c: '#DDF6E2' }, 0.004, 5, 1);
      h.ring(0.045, 0.011, { at: [-0.18, y, z + 0.004], rot: [PI / 2, 0, 0], c: on ? '#35A866' : '#B7ACD6' }, 28, 8);
      h.capsule(0.014, 0.2 - (i === 2 ? 0.05 : 0), { at: [0.05 - (i === 2 ? 0.025 : 0), y, z + 0.002], rot: [0, 0, PI / 2], c: on ? '#6BC98A' : '#CFC6E6' }, 8);
    });
    line([[-0.215, -0.035, 0.014], [-0.185, -0.075, 0.018], [-0.1, 0.035, 0.022]], 0.0155, '#1F9A55');
    pencilAt(h, [-0.09, 0.04, z + 0.02]);
  } else if (kind === 1) {
    // two columns, joined by lines
    const y = [0.15, -0.03, -0.21];
    star(-0.2, y[0]!, 0.058, '#FFC93C'); heart(-0.2, y[1]!, 0.055, '#FF7FA3'); square(-0.2, y[2]!, 0.034, '#59B7F2');
    heart(0.2, y[0]!, 0.055, '#FF7FA3'); square(0.2, y[1]!, 0.034, '#59B7F2'); star(0.2, y[2]!, 0.058, '#FFC93C');
    line([[-0.125, y[1]! + 0.012, 0.004], [0, (y[1]! + y[0]!) / 2, 0.006], [0.125, y[0]! - 0.012, 0.004]], 0.0115, '#8E7CF0');
    line([[-0.125, y[2]! + 0.012, 0.004], [0, (y[2]! + y[1]!) / 2 - 0.003, 0.006], [0.125, y[1]! - 0.012, 0.004]], 0.0115, '#8E7CF0');
    line([[-0.125, y[0]! - 0.02, 0.01], [-0.03, 0.035, 0.012], [0.06, -0.08, 0.012]], 0.0115, '#8E7CF0');
    pencilAt(h, [0.062, -0.083, z + 0.02]);
  } else if (kind === 2) {
    // one of the pictures goes inside a ring
    star(-0.17, 0.12, 0.066, '#FFC93C'); square(0.17, 0.13, 0.042, '#59B7F2'); heart(-0.16, -0.17, 0.064, '#FF7FA3');
    egg(h, [0.13, -0.15, z], [0.062, 0.058, 0.016], G('#6BCB77', 0.1, 0.1), 20);
    line(Array.from({ length: 15 }, (_, i): V3 => { const a = -0.45 + (i / 14) * TAU * 1.04, r = 1 + (i / 14) * 0.07; return [-0.17 + Math.cos(a) * 0.118 * r, 0.118 + Math.sin(a) * 0.108 * r, 0.012]; }), 0.0125, '#EF4B5F');
    pencilAt(h, [-0.045, 0.085, z + 0.02]);
  } else {
    // c a t: the letter that was missing is being written
    const arc = (x: number, y: number, r: number, a0: number, a1: number): V3[] => Array.from({ length: 13 }, (_, i): V3 => { const a = a0 + ((a1 - a0) * i) / 12; return [x + Math.cos(a) * r, y + Math.sin(a) * r, 0.004]; });
    slab(h, rr(0.17, 0.2, 0.035), 0.012, { at: [0, 0.02, z - 0.002], c: '#E4DBFB' }, 0.004, 5, 1);
    line(arc(-0.185, 0.02, 0.06, 0.8, TAU - 0.8), 0.0165, INK);
    line([[0.175, 0.135, 0.004], [0.175, -0.01, 0.004], [0.19, -0.043, 0.004], [0.225, -0.038, 0.004]], 0.0165, INK); line([[0.13, 0.075, 0.006], [0.222, 0.075, 0.006]], 0.0155, INK);
    line(arc(-0.008, 0.018, 0.055, 0.5, TAU + 0.2), 0.0175, '#7A5BE0'); line([[0.052, 0.072, 0.006], [0.052, -0.04, 0.006]], 0.0175, '#7A5BE0');
    h.capsule(0.009, 0.14, { at: [0, -0.115, z], rot: [0, 0, PI / 2], c: '#9C8AE6' }, 7);
    for (const [x, w] of [[-0.12, 0.2], [0.1, 0.12]] as const) h.capsule(0.012, w, { at: [x, -0.21, z], rot: [0, 0, PI / 2], c: '#CFC6E6' }, 7);
    pencilAt(h, [0.056, -0.045, z + 0.02]);
  }
  return { hard: h, thumb: { yaw: 0.2 } };
}

/** A ruler, leaning, with its marks. */
function ruler(p: Params): Model {
  const c = main(p, '#FFCF4A'), h = new Geo(), b = new Geo(), W = 0.86, H = 0.17;
  slab(b, rr(W, H, 0.024), 0.034, { c: G(c, 0.14, 0.16) }, 0.01, 6, 3);
  for (let i = 0; i <= 20; i++) { const big = i % 5 === 0, x = -W / 2 + 0.045 + (i / 20) * (W - 0.09); b.capsule(big ? 0.0052 : 0.0036, big ? 0.062 : 0.034, { at: [x, H / 2 - (big ? 0.045 : 0.031), 0.018], c: '#6B4A2E' }, 6); }
  // its numbers: 1, 2, 3 as small dots below the long marks
  for (let k = 1; k <= 3; k++) for (let j = 0; j < k; j++) b.ball(0.0085, { at: [-W / 2 + 0.045 + (k / 4) * (W - 0.09) + (j - (k - 1) / 2) * 0.024, -0.035, 0.018], s: [1, 1, 0.5], c: '#D9583B' }, 10);
  h.merge(b, { rot: [0, 0, 0.42] });
  return { hard: drop(h)[0], thumb: { yaw: 0.16 } };
}

/** The sky at four times of the day, as a small rounded picture: 0 morning, 1 afternoon, 2 evening, 3 night. */
function day(p: Params): Model {
  const when = Number(p.when ?? 0), h = new Geo(), W = 0.84, H = 0.76, y0 = -H / 2;
  const SKY: [string, string] = ([['#FFE3A6', '#9EDCF6'], ['#CFF0FC', '#55B4EE'], ['#FFB36B', '#8C6FD0'], ['#4B4FA6', '#23285F']] as [string, string][])[when]!, HILL = [['#A7DF8C', '#7CCB7A'], ['#8EDB84', '#5DBE6F'], ['#9A7BB0', '#6F5A96'], ['#3E5A8C', '#2C4270']][when]!;
  slab(h, rr(W + 0.07, H + 0.07, 0.15), 0.05, { at: [0, 0, -0.02], c: { y: ['#EFE6FA', '#FFFFFF'] } }, 0.02, 10, 3);
  slab(h, rr(W, H, 0.12), 0.03, { at: [0, 0, 0.012], c: { y: SKY }, glow: when === 3 ? 0.35 : 0.5 }, 0.004, 10, 1);
  const hill = (pts: P2[], c: string, z: number): void => slab(h, blob(pts, 50), 0.026, { at: [0, 0, z], c: G(c, 0.1, 0.12) }, 0.009, 2, 2);
  const sun = (x: number, y: number, r: number, c: string, rays: boolean): void => {
    egg(h, [x, y, 0.034], [r, r, 0.03], { y: [mix(c, '#FF9A3C', 0.25), mix(c, '#FFFFFF', 0.35)] }, 30);
    if (rays) for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.13, R = r * 1.45; h.capsule(0.0125, r * 0.3, { at: [x + Math.cos(a) * R, y + Math.sin(a) * R, 0.032], rot: [0, 0, a - PI / 2], c, glow: 0.4 }, 7); }
  };
  const cloud = (x: number, y: number, s: number, c: string): void => { for (const [dx, dy, r] of [[0, 0, 0.062], [-0.07, -0.012, 0.045], [0.072, -0.012, 0.05], [0.025, 0.03, 0.045]] as const) egg(h, [x + dx * s, y + dy * s, 0.046], [r * s, r * s * 0.82, 0.022], { y: [mix(c, '#B9C6EA', 0.3), c] }, 18); };
  if (when === 0) { sun(0.02, -0.1, 0.15, '#FFC83A', true); cloud(-0.24, 0.2, 0.9, '#FFFFFF'); cloud(0.27, 0.16, 0.7, '#FFFFFF'); }
  else if (when === 1) { sun(0.17, 0.15, 0.125, '#FFC21F', true); cloud(-0.2, 0.12, 1.2, '#FFFFFF'); }
  else if (when === 2) { sun(-0.06, -0.12, 0.17, '#FF8A3A', false); cloud(0.24, 0.05, 0.9, '#FFD3B0'); h.star(0.03, 0.01, { at: [0.27, 0.27, 0.034], c: '#FFF3C4' }); h.star(0.022, 0.008, { at: [-0.29, 0.24, 0.034], c: '#FFF3C4' }); }
  else {
    // the moon, and stars
    slab(h, blob([[0.045, 0.135], [-0.075, 0.105], [-0.125, 0], [-0.075, -0.105], [0.045, -0.135], [-0.02, -0.07], [-0.035, 0], [-0.02, 0.07]], 60), 0.034, { at: [-0.1, 0.12, 0.036], rot: [0, 0, 0.35], c: { y: ['#FFE08A', '#FFF8DC'] }, glow: 0.4 }, 0.012, 2, 3);
    for (const [x, y, r] of [[0.2, 0.25, 0.034], [0.3, 0.08, 0.024], [0.08, 0.06, 0.022], [-0.31, 0.27, 0.026], [-0.32, 0.0, 0.02], [0.17, -0.05, 0.02]] as const) h.star(r, 0.01, { at: [x, y, 0.034], c: '#FFF3B8' });
  }
  hill([[-W / 2 + 0.012, y0 + 0.1], [-0.3, -0.12], [-0.12, -0.185], [0.05, -0.2], [0.18, y0 + 0.05], [0.05, y0 + 0.014], [-0.31, y0 + 0.014]], HILL[0]!, 0.05);
  hill([[-0.12, y0 + 0.014], [0.0, -0.24], [0.2, -0.15], [0.35, -0.17], [W / 2 - 0.012, y0 + 0.11], [0.32, y0 + 0.014]], HILL[1]!, 0.064);
  if (when === 0) for (const [x, y, c] of [[-0.24, -0.25, '#FF8FB4'], [-0.14, -0.29, '#FFFFFF'], [0.2, -0.25, '#FFFFFF'], [0.29, -0.29, '#FF8FB4']] as const) { for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; egg(h, [x + Math.cos(a) * 0.017, y + Math.sin(a) * 0.017, 0.084], [0.012, 0.012, 0.007], c, 10); } egg(h, [x, y, 0.09], [0.0095, 0.0095, 0.007], GOLD, 10); }
  if (when === 2 || when === 3) {
    // a little house with its light on
    slab(h, rr(0.12, 0.095, 0.01), 0.03, { at: [0.2, -0.175, 0.066], c: when === 3 ? '#6F79B4' : '#D9A7C0' }, 0.006, 4, 2);
    slab(h, poly([[0.125, -0.13], [0.275, -0.13], [0.2, -0.055]], 0.012), 0.04, { at: [0, 0, 0.068], c: when === 3 ? '#4F568F' : '#A3557E' }, 0.008, 4, 2);
    slab(h, rr(0.036, 0.04, 0.006), 0.012, { at: [0.2, -0.172, 0.084], c: '#FFE58A', glow: 0.9 }, 0.003, 3, 1);
  }
  return { hard: h, thumb: { yaw: 0.14 } };
}

/** A postcard of a place: 0 the beach, 1 a town, 2 a park, 3 a city. */
function place(p: Params): Model {
  const at = Number(p.at ?? 0), h = new Geo(), W = 0.84, H = 0.76, y0 = -H / 2, x0 = -W / 2;
  slab(h, rr(W + 0.07, H + 0.07, 0.15), 0.05, { at: [0, 0, -0.02], c: { y: ['#EFE6FA', '#FFFFFF'] } }, 0.02, 10, 3);
  slab(h, rr(W, H, 0.12), 0.03, { at: [0, 0, 0.012], c: { y: at === 3 ? ['#FFE0C2', '#8FC9F2'] : ['#D3F2FC', '#63BCEF'] }, glow: 0.5 }, 0.004, 10, 1);
  const flat = (pts: P2[], c: string, z: number, d = 0.026): void => slab(h, blob(pts, 60), d, { at: [0, 0, z], c: G(c, 0.1, 0.12) }, 0.009, 2, 2);
  const box = (x: number, y: number, w: number, k: number, z: number, c: string, r = 0.012): void => slab(h, rr(w, k, r), 0.03, { at: [x, y, z], c: G(c, 0.08, 0.12) }, 0.007, 5, 2);
  const roof = (x: number, y: number, w: number, k: number, z: number, c: string): void => slab(h, poly([[x - w / 2, y], [x + w / 2, y], [x, y + k]], 0.014), 0.04, { at: [0, 0, z], c: G(c, 0.1, 0.12) }, 0.009, 4, 2);
  const lit = (x: number, y: number, z: number, w = 0.032, k = 0.036, c = '#FFF0A8'): void => slab(h, rr(w, k, 0.006), 0.01, { at: [x, y, z], c, glow: 0.35 }, 0.003, 3, 1);
  const cloud = (x: number, y: number, s: number): void => { for (const [dx, dy, r] of [[0, 0, 0.062], [-0.07, -0.012, 0.045], [0.072, -0.012, 0.05], [0.025, 0.03, 0.045]] as const) egg(h, [x + dx * s, y + dy * s, 0.036], [r * s, r * s * 0.82, 0.018], '#FFFFFF', 16); };
  const sun = (x: number, y: number, r: number): void => { egg(h, [x, y, 0.034], [r, r, 0.03], { y: ['#FFB43A', '#FFE58A'] }, 26); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; h.capsule(0.011, r * 0.3, { at: [x + Math.cos(a) * r * 1.5, y + Math.sin(a) * r * 1.5, 0.032], rot: [0, 0, a - PI / 2], c: '#FFC83A', glow: 0.4 }, 7); } };
  const tree = (x: number, y: number, s: number, z: number): void => { h.capsule(0.017 * s, 0.09 * s, { at: [x, y + 0.045 * s, z], c: '#A9714B' }, 8); for (const [dx, dy, r] of [[0, 0.15, 0.085], [-0.06, 0.115, 0.06], [0.06, 0.12, 0.062]] as const) egg(h, [x + dx * s, y + dy * s, z + 0.012], [r * s, r * s, 0.03], { y: ['#4FAE66', '#9BE08A'] }, 20); };
  if (at === 0) {
    sun(0.2, 0.19, 0.085); cloud(-0.12, 0.25, 0.8);
    flat([[x0 + 0.012, 0.03], [0, 0.035], [-x0 - 0.012, 0.03], [-x0 - 0.012, -0.2], [0, -0.23], [x0 + 0.012, -0.2]], '#3FA9DE', 0.046);
    for (const [x, y, w] of [[-0.05, -0.01, 0.12], [0.24, -0.045, 0.1], [0.08, -0.085, 0.14]] as const) h.capsule(0.0075, w, { at: [x, y, 0.064], rot: [0, 0, PI / 2], c: '#DDF6FF' }, 8);
    flat([[x0 + 0.012, -0.09], [-0.2, -0.13], [0.05, -0.2], [0.25, -0.165], [-x0 - 0.012, -0.15], [0.33, y0 + 0.014], [-0.33, y0 + 0.014]], '#FFE1A0', 0.062, 0.03);
    // a palm tree, a parasol and a starfish
    cord(h, [[-0.27, -0.17, 0.086], [-0.262, -0.04, 0.09], [-0.225, 0.09, 0.094]], t => 0.021 - 0.006 * t, { c: { y: ['#9A6A45', '#C79A6B'] } }, 16, 9);
    for (let i = 0; i < 7; i++) { const a = -0.45 + i * 0.68, L = 0.15; cord(h, [[-0.225, 0.09, 0.096], [-0.225 + Math.cos(a) * L * 0.6, 0.1 + Math.sin(a) * L * 0.55 + 0.022, 0.1], [-0.225 + Math.cos(a) * L, 0.075 + Math.sin(a) * L * 0.72, 0.098]], t => 0.02 * Math.sin(Math.min(1, 0.25 + t * 0.78) * PI) + 0.003, { c: i % 2 ? '#46B06A' : '#6CCB74' }, 12, 8); }
    for (let i = 0; i < 6; i++) { const a0 = (i / 6) * PI, a1 = ((i + 1) / 6) * PI, c = i % 2 ? '#FFFFFF' : '#FF6F8B'; slab(h, poly([[0, 0], [Math.cos(a0) * 0.135, Math.sin(a0) * 0.12], [Math.cos(a1) * 0.135, Math.sin(a1) * 0.12]], 0.002), 0.024, { at: [0.17, -0.1, 0.096], rot: [0, 0, 0.16], c }, 0.004, 3, 1); }
    h.capsule(0.0085, 0.13, { at: [0.182, -0.17, 0.09], rot: [0, 0, 0.16], c: '#FFFDF4' }, 8); h.star(0.036, 0.014, { at: [-0.02, -0.29, 0.086], rot: [0, 0, 0.3], c: '#FF9A5C' });
  } else if (at === 3) {
    cloud(-0.25, 0.26, 0.8); cloud(0.2, 0.29, 0.6);
    const tower = (x: number, w: number, k: number, z: number, c: string, n: number, m: number): void => { box(x, y0 + 0.06 + k / 2, w, k, z, c); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) lit(x + (i - (n - 1) / 2) * (w / n) * 0.86, y0 + 0.06 + k - 0.05 - j * 0.062, z + 0.02, 0.024, 0.03, (i * 3 + j) % 4 ? '#FFF3B8' : '#BFE6FA'); };
    tower(-0.3, 0.16, 0.36, 0.05, '#9FA6E8', 2, 5); tower(0.31, 0.15, 0.42, 0.05, '#7FC3E8', 2, 6); tower(0.02, 0.17, 0.52, 0.054, '#F2A2B6', 3, 7); tower(-0.14, 0.15, 0.27, 0.076, '#FFC88A', 2, 3); tower(0.18, 0.15, 0.31, 0.076, '#A6DDB6', 2, 4);
    h.capsule(0.007, 0.07, { at: [0.02, y0 + 0.63, 0.054], c: '#C9BCE0' }, 7); h.ball(0.012, { at: [0.02, y0 + 0.675, 0.054], c: '#FF6F8B', glow: 0.5 }, 10);
    flat([[x0 + 0.012, y0 + 0.1], [0, y0 + 0.105], [-x0 - 0.012, y0 + 0.1], [0.33, y0 + 0.014], [-0.33, y0 + 0.014]], '#9C93B8', 0.096, 0.028);
    for (const x of [-0.2, 0, 0.2]) h.capsule(0.007, 0.07, { at: [x, y0 + 0.056, 0.114], rot: [0, 0, PI / 2], c: '#FFF6D8' }, 7);
  } else {
    sun(-0.24, 0.23, 0.07); cloud(0.17, 0.25, 0.9);
    flat([[x0 + 0.012, -0.02], [-0.2, 0.045], [0.02, -0.01], [0.24, 0.05], [-x0 - 0.012, -0.01], [-x0 - 0.012, -0.24], [x0 + 0.012, -0.24]], '#8FD98A', 0.044);
    flat([[x0 + 0.012, -0.1], [0, -0.13], [-x0 - 0.012, -0.1], [-x0 - 0.02, y0 + 0.09], [0.32, y0 + 0.014], [-0.32, y0 + 0.014], [x0 + 0.02, y0 + 0.09]], '#6CC777', 0.058, 0.03);
    if (at === 1) {
      const house = (x: number, y: number, w: number, k: number, z: number, wall: string, top: string): void => { box(x, y + k / 2, w, k, z, wall); roof(x, y + k - 0.008, w + 0.05, k * 0.62, z + 0.006, top); box(x, y + k * 0.24, w * 0.24, k * 0.48, z + 0.02, '#A9714B', 0.008); for (const s of [-1, 1]) lit(x + s * w * 0.31, y + k * 0.62, z + 0.02, w * 0.2, k * 0.26); };
      house(0.0, -0.1, 0.17, 0.2, 0.072, '#FFF3DE', '#8B7BE0'); box(0.0, 0.2, 0.05, 0.09, 0.066, '#FFF3DE'); roof(0.0, 0.235, 0.09, 0.08, 0.07, '#8B7BE0');
      house(-0.26, -0.17, 0.2, 0.15, 0.092, '#FFD9E2', '#F2707F'); house(0.26, -0.17, 0.2, 0.15, 0.092, '#D8F0FF', '#F0A04B');
      flat([[-0.05, -0.12], [0.05, -0.12], [0.12, -0.24], [0.14, y0 + 0.016], [-0.14, y0 + 0.016], [-0.12, -0.24]], '#F2DDB4', 0.078, 0.02);
    } else {
      tree(-0.27, -0.13, 1.25, 0.08); tree(0.31, -0.09, 0.95, 0.078);
      flat([[0.02, -0.12], [0.1, -0.12], [0.06, -0.22], [0.14, y0 + 0.016], [-0.12, y0 + 0.016], [-0.04, -0.22]], '#F2DDB4', 0.076, 0.02);
      // a slide and a bench
      cord(h, [[0.05, 0.05, 0.1], [0.09, 0.045, 0.104], [0.2, -0.13, 0.112], [0.26, -0.145, 0.112]], 0.019, { c: '#FF7F92' }, 24, 9); for (const x of [0.03, 0.07]) h.capsule(0.009, 0.2, { at: [x, -0.05, 0.094], c: '#7F9BEA' }, 8); for (let i = 0; i < 3; i++) h.capsule(0.007, 0.034, { at: [0.05, -0.11 + i * 0.055, 0.098], rot: [0, 0, PI / 2], c: '#FFF6D8' }, 7);
      for (const y of [-0.215, -0.185]) h.capsule(0.0105, 0.17, { at: [-0.2, y, 0.112], rot: [0, 0, PI / 2], c: '#D9925E' }, 8); for (const x of [-0.26, -0.14]) h.capsule(0.009, 0.06, { at: [x, -0.235, 0.104], c: '#8F6BB0' }, 8);
    }
  }
  return { hard: h, thumb: { yaw: 0.14 } };
}

/** One cherry, with its stem and a leaf. */
function cherry(): Model {
  const h = new Geo();
  egg(h, [0, 0.17, 0], [0.175, 0.165, 0.17], { y: ['#B8203F', '#FF6276'] }, 34); egg(h, [0, 0.325, 0], [0.05, 0.014, 0.05], '#A51C39', 18);
  h.ball(0.034, { at: [-0.07, 0.24, 0.138], s: [1, 1.35, 0.35], rot: [-0.45, -0.4, 0.4], c: '#FFFFFF', glow: 0.35 }, 12);
  cord(h, [[0, 0.32, 0], [0.012, 0.42, 0], [0.05, 0.52, 0], [0.12, 0.61, 0]], t => 0.011 + 0.006 * t * t, { c: { y: ['#7FA44A', '#A6793F'] } }, 18, 9);
  slab(h, blob([[0, 0], [0.07, 0.055], [0.16, 0.05], [0.24, 0], [0.16, -0.045], [0.07, -0.05]], 40), 0.016, { at: [0.11, 0.59, 0.01], rot: [0.1, -0.2, -0.38], c: G('#6CC46A', 0.12, 0.15) }, 0.006, 3, 2);
  return { hard: h, thumb: { yaw: 0.2 } };
}

/** A bent leg with a plaster on its knee, and an arrow to it. */
function knee(): Model {
  const h = new Geo(), fur = { y: ['#D99A66', '#F9CB97'] } as const;
  // shorts, thigh, shin, sock and shoe
  cord(h, [[-0.34, 0.63, 0], [-0.12, 0.665, 0], [0.09, 0.635, 0], [0.165, 0.5, 0], [0.15, 0.3, 0], [0.13, 0.17, 0]], t => 0.115 - 0.03 * t, { c: { y: [...fur.y] } }, 40, 20);
  egg(h, [0.108, 0.6, 0.004], [0.122, 0.118, 0.116], { y: ['#E3A673', '#FBD2A2'] }, 24);
  cord(h, [[-0.42, 0.615, 0], [-0.3, 0.64, 0], [-0.16, 0.662, 0]], 0.142, { c: { y: ['#4F8FD8', '#8EC2F6'] } }, 14, 22); cord(h, [[-0.176, 0.662, 0], [-0.135, 0.665, 0]], 0.15, { c: '#FFF3DE' }, 6, 22);
  cord(h, [[0.15, 0.28, 0], [0.135, 0.13, 0]], 0.098, { c: '#FFFFFF' }, 8, 20); for (const y of [0.268, 0.232]) cord(h, [[0.149, y, 0], [0.147, y - 0.014, 0]], 0.102, { c: '#F2707F' }, 4, 20);
  egg(h, [0.2, 0.085, 0], [0.19, 0.088, 0.112], { y: ['#D94F63', '#FF8C98'] }, 26); egg(h, [0.2, 0.024, 0], [0.198, 0.03, 0.118], '#FFFFFF', 24);
  // the plaster: two strips across, with a heart
  for (const a of [0.75, -0.75]) slab(h, rr(0.062, 0.17, 0.03), 0.016, { at: [0.125, 0.612, 0.112], rot: [-0.12, 0.16, a], c: { y: ['#FFE0B8', '#FFF1DA'] } }, 0.006, 6, 2);
  slab(h, blob([[0, 0.02], [0.024, 0.036], [0.042, 0.018], [0.024, -0.014], [0, -0.036], [-0.024, -0.014], [-0.042, 0.018], [-0.024, 0.036]], 40), 0.012, { at: [0.126, 0.612, 0.126], rot: [-0.12, 0.16, 0], c: '#FF6F8B' }, 0.004, 3, 2);
  const tip = (k: number): P2[] => [[-0.15 - k * 1.5, 0], [-0.01 + k * 0.3, 0.12 + k * 1.6], [-0.01 + k * 0.3, 0.05 + k], [0.15 + k, 0.05 + k], [0.15 + k, -0.05 - k], [-0.01 + k * 0.3, -0.05 - k], [-0.01 + k * 0.3, -0.12 - k * 1.6]];
  slab(h, poly(tip(0.018), 0.012), 0.03, { at: [0.42, 0.74, 0.03], rot: [0, 0, 0.5], c: '#FFFFFF', glow: 0.8 }, 0.01, 4, 2); slab(h, poly(tip(0), 0.01), 0.034, { at: [0.42, 0.74, 0.052], rot: [0, 0, 0.5], c: '#FF5C8A', glow: 0.75 }, 0.01, 4, 2);
  return { soft: h, thumb: { yaw: 0.06 } };
}

/** A box for votes: a paper with a heart goes into its slot. */
function voteBox(): Model {
  const h = new Geo();
  rbox(h, 0.62, 0.42, 0.44, { at: [0, 0.21, 0], c: G('#7FB6F2', 0.14, 0.12) }, 0.05, 4); rbox(h, 0.67, 0.07, 0.49, { at: [0, 0.44, 0], c: G('#5F93DE', 0.1, 0.14) }, 0.03, 4);
  rbox(h, 0.34, 0.012, 0.045, { at: [0, 0.478, 0], c: '#3B4C86' }, 0.005, 2);
  slab(h, rr(0.27, 0.3, 0.02), 0.012, { at: [0, 0.6, 0], rot: [-0.06, 0, 0.05], c: { y: ['#F3EAD8', '#FFFFFF'] } }, 0.004, 5, 2);
  cord(h, [[-0.07, 0.635, 0.018], [-0.02, 0.585, 0.02], [0.085, 0.7, 0.012]], 0.0155, { c: '#46B06A' }, 14, 9);
  slab(h, blob([[0, 0.05], [0.055, 0.085], [0.1, 0.045], [0.06, -0.03], [0, -0.085], [-0.06, -0.03], [-0.1, 0.045], [-0.055, 0.085]], 50), 0.02, { at: [0, 0.21, 0.222], c: '#FFFFFF' }, 0.007, 4, 2);
  return { hard: h, thumb: { yaw: 0.32 } };
}

/** A stop sign on its post. */
function stopSign(): Model {
  const h = new Geo(), R = 0.27, y = 0.62, oct = (r: number): P2[] => Array.from({ length: 8 }, (_, i): P2 => { const a = (i / 8) * TAU + PI / 8; return [Math.cos(a) * r, Math.sin(a) * r]; });
  h.capsule(0.024, 0.62, { at: [0, 0.32, -0.03], c: { y: ['#A79CC0', '#D8D0EA'] } }, 12); h.turned([[0, 0], [0.1, 0], [0.09, 0.03], [0.03, 0.045]], { c: '#A79CC0' }, 22, 3);
  slab(h, poly(oct(R), 0.03), 0.04, { at: [0, y, 0], c: '#FFFFFF' }, 0.012, 6, 2); slab(h, poly(oct(R - 0.028), 0.026), 0.03, { at: [0, y, 0.016], c: G('#F0505C', 0.08, 0.1) }, 0.008, 6, 2);
  const L = (x: number, pts: P2[], closed = false): void => cord(h, pts.map(([u, v]): V3 => [x + u * 0.066, y + v * 0.1, 0.037]), 0.0135, { c: '#FFFFFF', glow: 0.25 }, pts.length * 5, 8, closed, 0.5);
  L(-0.165, [[0.5, 0.72], [0, 0.95], [-0.5, 0.5], [0, 0.02], [0.5, -0.45], [0, -0.95], [-0.52, -0.7]]);
  L(-0.055, [[-0.6, 0.9], [0.6, 0.9]]); L(-0.055, [[0, 0.88], [0, -0.92]]);
  L(0.058, [[0, 0.93], [0.58, 0.5], [0.58, -0.5], [0, -0.93], [-0.58, -0.5], [-0.58, 0.5]], true);
  L(0.168, [[-0.45, -0.92], [-0.45, 0.88]]); L(0.168, [[-0.45, 0.88], [0.25, 0.86], [0.52, 0.42], [0.25, -0.02], [-0.42, -0.04]]);
  return { hard: h, thumb: { yaw: 0.16 } };
}

/** A blue road sign with a white arrow: `way` 0 straight on, -1 to the left, 1 to the right. */
function waySign(p: Params): Model {
  const h = new Geo(), R = 0.28, y = 0.62, way = Number(p.way ?? 0), ring = (r: number): P2[] => Array.from({ length: 40 }, (_, i): P2 => [Math.cos((i / 40) * TAU) * r, Math.sin((i / 40) * TAU) * r]);
  h.capsule(0.024, 0.62, { at: [0, 0.32, -0.03], c: { y: ['#A79CC0', '#D8D0EA'] } }, 12); h.turned([[0, 0], [0.1, 0], [0.09, 0.03], [0.03, 0.045]], { c: '#A79CC0' }, 22, 3);
  slab(h, ring(R), 0.04, { at: [0, y, 0], c: '#FFFFFF' }, 0.012, 6, 2); slab(h, ring(R - 0.026), 0.03, { at: [0, y, 0.016], c: G('#3F8FE8', 0.1, 0.1) }, 0.008, 6, 2);
  // a turn comes up from below and bends, as the street does
  const path: V3[] = way ? [[-way * 0.085, -0.15, 0], [-way * 0.085, -0.02, 0], [-way * 0.06, 0.052, 0], [0, 0.075, 0], [way * 0.05, 0.075, 0]] : [[0, -0.165, 0], [0, 0, 0], [0, 0.075, 0]];
  cord(h, path.map(([a, b]): V3 => [a, y + b, 0.036]), 0.031, { c: '#FFFFFF', glow: 0.3 }, 26, 10, false, 0.4);
  const head: P2[] = way ? [[way * 0.045, 0.175], [way * 0.175, 0.075], [way * 0.045, -0.025]] : [[-0.1, 0.055], [0, 0.185], [0.1, 0.055]];
  slab(h, poly(way > 0 ? head : way < 0 ? [...head].reverse() : [...head].reverse(), 0.018), 0.022, { at: [0, y, 0.036], c: '#FFFFFF', glow: 0.3 }, 0.008, 5, 2);
  return { hard: h, thumb: { yaw: 0.16 } };
}

/** A book that opens (`shut` 0) or closes (1): two arrows say which way its covers go. */
function openBook(p: Params): Model {
  const c = main(p, '#4FB9C9'), shut = !!p.shut, h = new Geo(), A = shut ? 0.95 : 0.3, W = 0.36, H = 0.5;
  for (const s of [-1, 1]) {
    const b = new Geo();
    slab(b, rr(W, H, 0.03), 0.026, { at: [s * W / 2, 0, -0.02], c: G(c, 0.16, 0.1) }, 0.009, 6, 2);
    slab(b, rr(W - 0.03, H - 0.05, 0.02), 0.05, { at: [s * (W / 2 - 0.008), 0, 0.012], c: { y: ['#EFE3CC', '#FFFDF4'] } }, 0.012, 5, 3);
    for (let i = 0; i < 4; i++) b.capsule(0.0075, (i === 3 ? 0.11 : 0.2), { at: [s * W / 2 - (i === 3 ? 0.045 : 0), (s < 0 ? -0.03 : 0.13) - i * 0.052, 0.038], rot: [0, 0, PI / 2], c: '#C9BCE0' }, 6);
    if (s < 0) { egg(b, [-W / 2, 0.12, 0.036], [0.07, 0.058, 0.01], '#BFE7F7', 20); b.star(0.036, 0.008, { at: [-W / 2, 0.12, 0.045], c: '#FFC93C' }); }
    h.merge(b, { rot: [0, -s * A, 0] });
  }
  h.capsule(0.022, H - 0.05, { at: [0, 0, -0.03], c: lo(c, 0.18) }, 12);
  // the arrows, over the top corners
  const arrow = (s: number): void => {
    const g = new Geo(), a0 = shut ? 0.25 : 1.12, a1 = shut ? 1.12 : 0.25, R = 0.34, at = (a: number, r = R): V3 => [s * Math.cos(a) * r, Math.sin(a) * r * 0.62, 0];
    g.tube(Array.from({ length: 9 }, (_, i) => at(a0 + ((a1 - a0) * i) / 8)), 0.019, { c: '#FF5C8A', glow: 0.5 }, 22, 10);
    const e = at(a1), d = at(a1 + (a1 - a0) * 0.02), t = Math.atan2(d[1] - e[1], d[0] - e[0]);
    g.cone(0.052, 0.085, { at: [e[0] + Math.cos(t) * 0.032, e[1] + Math.sin(t) * 0.032, 0], rot: [0, 0, t - PI / 2], c: '#FF5C8A', glow: 0.5 }, 20);
    h.merge(g, { at: [s * 0.05, H / 2 - 0.02, 0.1] });
  };
  arrow(-1); arrow(1);
  return { hard: drop(h)[0], thumb: { yaw: 0.0 } };
}

/** A caterpillar of `n` balls: a long one and a short one. */
function caterpillar(p: Params): Model {
  const n = Number(p.n ?? 8), c = main(p, '#7BD069'), h = new Geo(), step = 0.125, x0 = -((n - 1) * step) / 2;
  for (let i = 0; i < n; i++) {
    const x = x0 + i * step, y = 0.1 + Math.sin(i * 0.95) * 0.018, k = i % 2 ? hi(c, 0.3) : c, head = i === n - 1;
    if (head) continue;
    h.ball(0.095, { at: [x, y, 0], s: [0.86, 1, 1], c: G(k, 0.2, 0.16) }, 24);
    for (const z of [0.055, -0.055]) h.capsule(0.016, 0.03, { at: [x, 0.02, z], c: '#E98B4A' }, 8);
    h.ball(0.017, { at: [x, y + 0.02, 0.09], c: '#FFF3B8' }, 10);
  }
  const X = x0 + (n - 1) * step + 0.02, Y = 0.165;
  h.ball(0.135, { at: [X, Y, 0.02], c: G(hi(c, 0.08), 0.16, 0.2) }, 30);
  for (const s of [-1, 1]) {
    egg(h, [X + s * 0.05, Y + 0.018, 0.143], [0.021, 0.027, 0.012], INK, 14); h.ball(0.008, { at: [X + s * 0.05 - 0.006, Y + 0.029, 0.155], c: '#FFFFFF', glow: 0.5 }, 8);
    egg(h, [X + s * 0.083, Y - 0.025, 0.126], [0.021, 0.013, 0.007], '#FF9FB0', 12);
    cord(h, [[X + s * 0.045, Y + 0.115, 0.02], [X + s * 0.07, Y + 0.17, 0.02], [X + s * 0.1, Y + 0.195, 0.025]], 0.0095, { c: '#6B4A2E' }, 10, 7); h.ball(0.021, { at: [X + s * 0.103, Y + 0.2, 0.026], c: '#FF8A5C' }, 12);
  }
  cord(h, [[X - 0.03, Y - 0.028, 0.15], [X, Y - 0.045, 0.156], [X + 0.03, Y - 0.028, 0.15]], 0.0068, { c: INK }, 10, 7);
  return { hard: h, thumb: { yaw: 0.12 } };
}

/** The flower of November: a round pompom of ruffled petals, on its stem. */
function marigold(p: Params): Model {
  const c = main(p, '#FF9A2E'), h = new Geo(), s = new Geo(), O: V3 = [0, 0.5, 0.03], green = '#6DBE5C';
  cord(h, [[0.02, 0, -0.02], [-0.012, 0.18, -0.01], [0, 0.42, 0]], 0.019, { c: { y: [lo(green, 0.2), green] } }, 18, 10);
  for (const [x, y, a] of [[-0.012, 0.13, 1], [-0.006, 0.23, -1]] as const) for (let i = 0; i < 4; i++) {
    const t = 0.055 + i * 0.05, r = 0.062 - i * 0.011;
    for (const k of [-1, 1]) egg(s, [x + a * t, y + t * 0.52 + k * 0.03, 0.012], [r * 0.95, r * 0.34, 0.014], { fn: q => mix(lo(green, 0.16), hi(green, 0.22), Math.min(1, Math.max(0, 0.5 + q.x * 5))) }, 14, [0, 0, a * (0.48 + k * 0.62)]);
  }
  h.ball(0.066, { at: [0, 0.425, 0], s: [1, 1.05, 1], c: { y: [lo(green, 0.18), hi(green, 0.08)] } }, 20);
  // petals in rows, each with a wavy edge, from the wide skirt behind to the tight heart in front
  const petal = (r0: number, r1: number, wide: number, a: number, z0: number, z1: number, tint: THREE.Color | string): void => {
    const u = [Math.cos(a), Math.sin(a)] as const, rows: V3[][] = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6, r = lerp(r0, r1, t), w = wide * Math.sin(Math.min(1, 0.28 + t * 0.8) * PI * 0.62), row: V3[] = [];
      for (let k = 0; k <= 8; k++) {
        const q = (k / 8) * 2 - 1, out = r - (1 - Math.sqrt(1 - q * q * 0.86)) * (r1 - r0) * 0.42 * t + (t > 0.8 ? 0.006 * Math.cos(q * PI * 2.5) : 0);
        row.push([O[0] + u[0] * out - u[1] * w * q, O[1] + (u[1] * out + u[0] * w * q) * 0.98, O[2] + lerp(z0, z1, Math.pow(t, 0.8)) + 0.014 * (1 - q * q) - 0.03 * Math.pow(Math.max(0, t - 0.6) / 0.4, 2)]);
      }
      rows.push(row);
    }
    skin(s, rows, { c: { fn: q => { const d = Math.hypot(q.x - O[0], q.y - O[1]); return mix(lo(tint, 0.34), hi(tint, 0.3), Math.min(1, Math.max(0, (d - r0) / (r1 - r0)))); } } }, false, false);
  };
  const rings: [number, number, number, number, number, number][] = [[13, 0.07, 0.262, 0.056, -0.02, -0.03], [13, 0.06, 0.225, 0.05, 0.01, 0.03], [11, 0.05, 0.182, 0.045, 0.035, 0.078], [9, 0.035, 0.138, 0.04, 0.06, 0.116], [7, 0.02, 0.094, 0.034, 0.085, 0.142], [5, 0.006, 0.05, 0.026, 0.11, 0.158]];
  h.ball(0.13, { at: O, s: [1.25, 1.25, 0.62], c: lo(c, 0.3) }, 24);
  rings.forEach(([n, r0, r1, w, z0, z1], j) => {
    const tint = mix(c, '#FFC23F', (j / (rings.length - 1)) * 0.75);
    for (let i = 0; i < n; i++) petal(r0, r1 * (1 + 0.04 * Math.sin(i * 2.4 + j)), w, ((i + (j % 2) / 2) / n) * TAU + j * 0.13, z0, z1, tint);
  });
  return { hard: h, soft: s, thumb: { yaw: 0.16 } };
}

defineModels({ wo_knee: knee, wo_cherry: cherry, wo_vote: voteBox, wo_place: place, wo_stop: stopSign, wo_way: waySign, wo_marigold: marigold, wo_paint: paint, wo_sheet: sheet, wo_ruler: ruler, wo_day: day, wo_open_book: openBook, wo_caterpillar: caterpillar });
