/**
 * Fiesta season props: festive pine, string lights, papel-picado bunting, star piñata,
 * rosca table, gift pile and a sand snowman. Everything glowing uses warm emissive vertex glow.
 */
import * as THREE from 'three';
import { Geo, type V3 } from '../../kit/geo';
import { defineModels, type Model, type Params } from '../types';
import {
  GOLD, INK, ROPE, SAND, TAU, WOOD, WOOD_D, WOOD_L, bead, colorP, grad, grad2, lbox, lighten, mix, pbox, shade, starfish, upTo,
} from './common';

const PASTELS = ['#FF9CC0', '#FFE27A', '#B6ECC4', '#A8DDF5', '#C9B4F4', '#FF9E8A'];
const BULBS = ['#FF7FA8', '#FFD24A', '#7FE39A', '#6FC8FF', '#B99BFF', '#FF9A5C'];

/** Sagging line between (-3, 2.5) and (3, 2.5), lowest (2.0) in the middle. */
const sagY = (x: number, top = 2.5, low = 2.0): number => low + (top - low) * (x / 3) * (x / 3);
const sagPath = (n = 12): V3[] => Array.from({ length: n + 1 }, (_, i) => { const x = -3 + (6 * i) / n; return [x, sagY(x), 0] as V3; });

/** A wrapped gift with a ribbon cross and a bow. */
function gift(g: Geo, s: Geo, at: V3, w: number, h: number, d: number, c: string, rib: string, yaw = 0, lid = true): void {
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  const P = (x: number, y: number, z: number): V3 => { const v = new THREE.Vector3(x, y, z).applyQuaternion(q); return [at[0] + v.x, at[1] + v.y, at[2] + v.z]; };
  lbox(g, w, h, d, { at: P(0, h / 2, 0), rot: [0, yaw, 0], c: grad2(c, 0.18, 0.08) }, 0.03);
  if (lid) lbox(g, w + 0.04, h * 0.18, d + 0.04, { at: P(0, h * 0.95, 0), rot: [0, yaw, 0], c: lighten(c, 0.12) }, 0.025);
  pbox(g, w * 0.2, h + 0.012, d + (lid ? 0.05 : 0.012), { at: P(0, h / 2 + 0.003, 0), rot: [0, yaw, 0], c: rib });
  pbox(g, w + (lid ? 0.05 : 0.012), h + 0.012, d * 0.2, { at: P(0, h / 2 + 0.003, 0), rot: [0, yaw, 0], c: rib });
  const bw = Math.min(w, d) * 0.3;
  for (const k of [-1, 1]) bead(s, { at: P(k * bw * 0.7, h + bw * 0.45, 0), rot: [0, yaw, k * 0.5], s: [bw * 0.75, bw * 0.45, bw * 0.4], c: { y: [shade(rib, 0.15), lighten(rib, 0.2)] } }, 7, 5);
  bead(s, { at: P(0, h + bw * 0.35, 0), s: bw * 0.3, c: rib }, 6, 4);
}

/** Festive pine, 3.4 tall: ornaments, garland, glowing lights, star on top, gifts at the base. */
function pineFestive(p: Params): Model {
  const gar = colorP(p, 'c0', '#FF9CC0');
  const g = new Geo(), s = new Geo();
  g.cyl(0.16, 0.2, 0.4, { at: [0, 0.2, 0], c: grad(WOOD, 0.16) }, 8);
  // stacked soft tiers
  const tiers: [number, number, number][] = [[0.3, 0.92, 1.1], [1.05, 0.74, 0.95], [1.72, 0.55, 0.8], [2.3, 0.36, 0.7]];
  const G0 = '#3FA772', G1 = '#8FE0A0';
  tiers.forEach(([y, r, h], i) => {
    const c0 = mix(G0, G1, i * 0.18), c1 = mix(G0, G1, 0.55 + i * 0.12);
    s.turned([[0.02, y], [r * 0.82, y + 0.02], [r, y + 0.1], [r * 0.82, y + 0.24], [r * 0.4, y + h * 0.65], [0.02, y + h]], { c: { y: [c0, c1] }, sway: [0.04 + i * 0.02, 0.08 + i * 0.02] }, 14, 2);
  });
  const surf = (y: number): number => {
    for (const [ty, r, h] of tiers.slice().reverse()) if (y >= ty) { const t = Math.min(1, (y - ty) / h); return t < 0.08 ? r : r * Math.max(0.05, 1 - (t - 0.08) * 1.08); }
    return 0.9;
  };
  // garland spiral
  const path: V3[] = [];
  for (let i = 0; i <= 28; i++) {
    const t = i / 28, y = 0.5 + t * 2.3, a = t * TAU * 2.6;
    const r = surf(y) + 0.03;
    path.push([Math.sin(a) * r, y + Math.sin(a * 3) * 0.02, Math.cos(a) * r]);
  }
  s.tube(path, 0.035, { c: { y: [shade(gar, 0.1), lighten(gar, 0.2)] } }, 44, 4);
  // ornaments and lights on the tier surfaces
  for (let i = 0; i < 14; i++) {
    const y = 0.5 + ((i * 0.618) % 1) * 2.1, a = i * 2.4;
    const r = surf(y) + 0.02, c = ['#F0606A', '#FFD25E', '#A9E0FF', '#C9B4F4', '#FFFFFF'][i % 5];
    const at: V3 = [Math.sin(a) * r, y - 0.05, Math.cos(a) * r];
    bead(s, { at, s: 0.075, c: { y: [shade(c, 0.2), lighten(c, 0.15)] } }, 7, 5);
  }
  for (let i = 0; i < 22; i++) {
    const y = 0.45 + ((i * 0.381 + 0.2) % 1) * 2.2, a = i * 1.9 + 0.7;
    const r = surf(y) + 0.015;
    bead(s, { at: [Math.sin(a) * r, y, Math.cos(a) * r], s: 0.038, c: BULBS[i % BULBS.length], glow: 1.2 }, 5, 3);
  }
  // star on top
  g.cyl(0.03, 0.03, 0.2, { at: [0, 3.0, 0], c: GOLD }, 5);
  g.star(0.24, 0.12, { at: [0, 3.18, 0], c: { y: ['#FFC94F', '#FFEC9A'] }, glow: 1.2 }, 5, 0.5, 0.25);
  // gifts at the base
  gift(g, s, [0.55, 0, 0.62], 0.34, 0.26, 0.34, '#A8DDF5', '#FFFFFF', 0.3);
  gift(g, s, [-0.6, 0, 0.55], 0.4, 0.3, 0.32, '#FF9CC0', '#FFE27A', -0.25);
  gift(g, s, [0.05, 0, 0.85], 0.24, 0.2, 0.24, '#FFE27A', '#F0606A', 0.1);
  return { hard: g, soft: s, radius: 0.9, thumb: { y: 1.7 } };
}

/** String of coloured bulbs, 6 long on x (ends at y 2.5, sag to 2.0). No posts. */
function stringLights(): Model {
  const g = new Geo(), s = new Geo();
  g.tube(sagPath(16), 0.018, { c: '#6E5A8E' }, 32, 4);
  for (const x of [-3, 3]) g.ball(0.045, { at: [x, 2.5, 0], c: '#6E5A8E' }, 6);
  const n = 13;
  for (let i = 0; i < n; i++) {
    const x = -2.7 + (5.4 * i) / (n - 1), y = sagY(x);
    g.cyl(0.03, 0.03, 0.06, { at: [x, y - 0.04, 0], c: '#7D6BA0' }, 5);
    s.ball(0.065, { at: [x, y - 0.12, 0], s: [1, 1.25, 1], c: { y: [BULBS[i % BULBS.length], lighten(BULBS[i % BULBS.length], 0.4)] }, glow: 1.2, sway: 0.08 }, 7);
  }
  return { hard: g, soft: s, thumb: { y: 2.2, zoom: 1.2 } };
}

/** Papel-picado flag: scalloped bottom, cut-out holes. */
function picado(w: number, h: number, kind: number): THREE.Shape {
  const sh = new THREE.Shape();
  sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(w / 2, -h + 0.04);
  const n = 4;
  for (let i = 0; i < n; i++) {
    const x0 = w / 2 - (w * i) / n, x1 = w / 2 - (w * (i + 1)) / n;
    sh.quadraticCurveTo((x0 + x1) / 2, -h - 0.05, x1, -h + 0.04);
  }
  sh.lineTo(-w / 2, 0);
  const hole = (cx: number, cy: number, r: number, pts: number): void => {
    const p = new THREE.Path();
    for (let i = 0; i <= pts; i++) {
      const a = Math.PI / 2 + (i / pts) * TAU * (pts > 4 ? -1 : -1), rr = pts > 4 && i % 2 ? r * 0.5 : r;
      const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
      if (i === 0) p.moveTo(x, y); else p.lineTo(x, y);
    }
    sh.holes.push(p);
  };
  if (kind % 2) hole(0, -h * 0.45, w * 0.22, 10); // star
  else hole(0, -h * 0.45, w * 0.2, 4); // diamond
  for (const k of [-1, 1]) hole(k * w * 0.3, -h * 0.8, w * 0.07, 4);
  hole(0, -h * 0.12, w * 0.06, 4);
  return sh;
}

/** Papel-picado bunting on the same sagging span as the string lights. */
function bunting(): Model {
  const g = new Geo(), s = new Geo();
  g.tube(sagPath(16), 0.016, { c: '#FFFFFF' }, 32, 4);
  for (const x of [-3, 3]) g.ball(0.04, { at: [x, 2.5, 0], c: '#FFFFFF' }, 6);
  const n = 10, w = 0.42, h = 0.46;
  for (let i = 0; i < n; i++) {
    const x = -2.6 + (5.2 * i) / (n - 1), y = sagY(x);
    const slope = Math.atan(0.5 * 2 * x / 9);
    const c = PASTELS[i % PASTELS.length];
    s.extrude(picado(w, h, i), 0.012, { at: [x, y + 0.01, 0], rot: [0, 0, slope * 0.6], c: { y: [shade(c, 0.12), lighten(c, 0.1)] }, sway: [0.35, 0.02] }, 0, 2);
  }
  return { hard: g, soft: s, thumb: { y: 2.0, zoom: 1.2 } };
}

/** Seven-point star piñata: round body, striped cone points with tassels; body centre at y 2. */
function pinataStar(p: Params): Model {
  const a = colorP(p, 'c0', '#FF9CC0'), b = colorP(p, 'c1', '#FFE27A');
  const g = new Geo(), s = new Geo();
  const Y = 2.0, R = 0.24;
  s.ball(R, { at: [0, Y, 0], c: { y: [shade(a, 0.15), lighten(a, 0.15)] } }, 14);
  s.hoop(R * 0.98, 0.03, { at: [0, Y, 0.0], rot: [Math.PI / 2, 0, 0], c: b }, 16, 4);
  s.hoop(R * 0.98, 0.03, { at: [0, Y, 0], c: '#A8DDF5' }, 16, 4);
  bead(s, { at: [0, Y, R * 0.98], s: [0.07, 0.07, 0.03], c: '#FFFFFF' }, 8, 5);
  const cols = ['#A8DDF5', '#B6ECC4', '#FFE27A', '#C9B4F4', '#FF9E8A', '#FFFFFF', '#FFB3C8'];
  for (let i = 0; i < 7; i++) {
    const ang = Math.PI / 2 + (i / 7) * TAU;
    const dir: V3 = [Math.cos(ang), Math.sin(ang), 0.18];
    const q = upTo(dir);
    const L = 0.3, base = R * 0.78;
    const P = (t: number): V3 => { const v = new THREE.Vector3(0, base + L * t, 0).applyQuaternion(q); return [v.x, Y + v.y, v.z]; };
    const c1 = cols[i], c2 = '#FFFFFF';
    // two-tone striped cone in three stacked bands
    const bands = 3;
    for (let k = 0; k < bands; k++) {
      const t0 = k / bands, t1 = (k + 1) / bands;
      const r0 = 0.11 * (1 - t0) + 0.012, r1 = 0.11 * (1 - t1) + 0.012;
      s.cyl(r1, r0, L / bands + 0.002, { at: P((t0 + t1) / 2), q, c: k % 2 ? c2 : c1 }, 8, true);
    }
    // tassels at the tip
    const tip = P(1.02);
    for (let k = 0; k < 2; k++) {
      const off = (k - 0.5) * 0.03;
      s.blade([tip, [tip[0] + off, tip[1] - 0.12, tip[2] + 0.01], [tip[0] + off * 2, tip[1] - 0.24, tip[2] + 0.015]], t => 0.014 * (1 - t * 0.3), 0.005, { c: PASTELS[(i + k) % PASTELS.length], sway: [0.1, 0.5] }, 3, [0, 0, 1]);
    }
  }
  // rope up to the hook
  g.tube([[0, Y + R - 0.02, 0], [0.01, Y + 0.5, 0], [0, 2.75, 0]], 0.014, { c: ROPE }, 6, 4);
  return { hard: g, soft: s, thumb: { y: 2.0 } };
}

/** Small table with a tablecloth, a Rosca de Reyes and two mugs. c0 = tablecloth. */
function roscaTable(p: Params): Model {
  const cloth = colorP(p, 'c0', '#FFFFFF');
  const g = new Geo(), s = new Geo();
  for (const [x, z] of [[-0.42, -0.25], [0.42, -0.25], [-0.42, 0.25], [0.42, 0.25]]) g.cyl(0.04, 0.035, 0.5, { at: [x, 0.25, z], c: WOOD_D }, 6);
  lbox(g, 1.1, 0.06, 0.7, { at: [0, 0.52, 0], c: grad(WOOD, 0.1) }, 0.025);
  // tablecloth: draped top with a scalloped edge
  lbox(s, 1.2, 0.03, 0.8, { at: [0, 0.565, 0], c: cloth }, 0.012);
  for (const k of [-1, 1]) {
    pbox(s, 1.2, 0.16, 0.012, { at: [0, 0.49, k * 0.405], c: { y: [shade(cloth, 0.18), cloth] } });
    pbox(s, 0.012, 0.16, 0.82, { at: [k * 0.605, 0.49, 0], c: { y: [shade(cloth, 0.18), cloth] } });
  }
  for (let i = 0; i < 6; i++) bead(s, { at: [-0.5 + i * 0.2, 0.41, 0.41], s: [0.1, 0.035, 0.015], c: i % 2 ? '#FF9CC0' : '#A8DDF5' }, 6, 3);
  // rosca: oval ring of bread
  const top = 0.58, BREAD = '#E8A35E';
  s.ring(0.24, 0.075, { at: [0, top + 0.05, 0], s: [1.3, 0.85, 0.95], c: { y: [shade(BREAD, 0.25), lighten(BREAD, 0.2)] } }, 18, 7);
  // sugar paste stripes and candied fruit strips
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, x = Math.sin(a) * 0.24 * 1.3, z = Math.cos(a) * 0.24 * 0.95;
    if (i % 2) pbox(s, 0.05, 0.02, 0.15, { at: [x, top + 0.115, z], rot: [0, a, 0], c: '#FFF3D8' });
    else {
      pbox(s, 0.11, 0.025, 0.035, { at: [x, top + 0.12, z], rot: [0, a + Math.PI / 2, 0.1], c: ['#F0606A', '#7FD494', '#FFD25E', '#FF9E8A'][(i / 2) % 4] });
      bead(s, { at: [x * 0.92, top + 0.125, z * 0.92], s: 0.022, c: '#F0606A' }, 5, 3);
    }
  }
  // two mugs of hot chocolate
  for (const [x, z, c] of [[0.42, 0.18, '#FF9E8A'], [-0.44, 0.16, '#A8DDF5']] as [number, number, string][]) {
    g.cyl(0.065, 0.058, 0.13, { at: [x, top + 0.065, z], c: grad(c, 0.16) }, 10);
    g.disc(0.056, { at: [x, top + 0.12, z], c: '#9A6B4F' }, 10);
    g.hoop(0.035, 0.013, { at: [x + (x > 0 ? 0.07 : -0.07), top + 0.07, z], c: c }, 8, 4);
    bead(s, { at: [x, top + 0.13, z], s: [0.03, 0.02, 0.03], c: '#FFFFFF' }, 5, 3);
  }
  return { hard: g, soft: s, radius: 0.7, thumb: { y: 0.5 } };
}

/** Four wrapped gifts in a little pile. */
function giftPile(): Model {
  const g = new Geo(), s = new Geo();
  gift(g, s, [-0.18, 0, -0.08], 0.46, 0.36, 0.42, '#C9B4F4', '#FFE27A', 0.2);
  gift(g, s, [0.28, 0, 0.0], 0.34, 0.28, 0.34, '#B6ECC4', '#FF9CC0', -0.3);
  gift(g, s, [-0.1, 0.36, -0.07], 0.28, 0.22, 0.28, '#FF9CC0', '#FFFFFF', -0.15);
  gift(g, s, [0.06, 0, 0.36], 0.26, 0.2, 0.22, '#FFE27A', '#A8DDF5', 0.5, false);
  return { hard: g, soft: s, radius: 0.55, thumb: { y: 0.3 } };
}

/** Sand snowman: three sand balls, shell buttons, scarf, a starfish on its head. 1.2 tall. c0 = scarf. */
function snowmanSand(p: Params): Model {
  const scarf = colorP(p, 'c0', '#FF9E8A');
  const g = new Geo(), s = new Geo();
  const sand = (r: number, y: number): void => { g.ball(r, { at: [0, y, 0], s: [1, 0.94, 1], c: { y: [shade(SAND, 0.18), lighten(SAND, 0.18)] } }, 12); };
  sand(0.31, 0.28); sand(0.225, 0.7); sand(0.17, 0.99);
  const H = 0.99;
  // scarf around the neck, one end hanging
  s.ring(0.14, 0.05, { at: [0, 0.865, 0], s: [1, 0.9, 1], c: grad(scarf, 0.14) }, 14, 5);
  lbox(s, 0.09, 0.22, 0.04, { at: [0.1, 0.76, 0.17], rot: [0.35, 0, 0.2], c: { y: [shade(scarf, 0.14), scarf] }, sway: [0.1, 0] }, 0.018);
  for (let i = 0; i < 3; i++) pbox(s, 0.025, 0.012, 0.012, { at: [0.078 + i * 0.025, 0.655 + i * 0.008, 0.215], rot: [0.35, 0, 0.2], c: '#FFFFFF' });
  // face
  for (const k of [-1, 1]) {
    g.ball(0.026, { at: [k * 0.06, H + 0.035, 0.15], c: INK }, 6);
    g.ball(0.008, { at: [k * 0.06 - 0.008, H + 0.046, 0.174], c: '#FFFFFF' }, 4);
    bead(g, { at: [k * 0.1, H - 0.02, 0.13], rot: [0, k * 0.6, 0], s: [0.028, 0.017, 0.01], c: '#FF9CB0' }, 6, 3);
  }
  g.cone(0.028, 0.09, { at: [0, H, 0.2], rot: [Math.PI / 2, 0, 0], c: '#FFAA5C' }, 6);
  for (let i = 0; i < 5; i++) { const a = -0.7 + i * 0.35; bead(g, { at: [Math.sin(a) * 0.07, H - 0.06 - Math.cos(a) * 0.018 + 0.018, 0.155], s: 0.012, c: '#9A6B4F' }, 4, 3); }
  // shell buttons (little scallops)
  for (const [y, z, c] of [[0.74, 0.215, '#FF9CC0'], [0.63, 0.205, '#FFFFFF'], [0.36, 0.29, '#C9B4F4']] as [number, number, string][]) {
    g.cyl(0.04, 0.04, 0.02, { at: [0, y, z], rot: [Math.PI / 2 - 0.3, 0, 0], s: [1, 1, 0.8], c: { y: [shade(c, 0.15), lighten(c, 0.2)] } }, 8);
    g.ball(0.014, { at: [0, y - 0.03, z + 0.01], c: shade(c, 0.1) }, 4);
  }
  // driftwood arms
  for (const k of [-1, 1]) g.taper([[k * 0.19, 0.74, 0], [k * 0.34, 0.84, 0.02], [k * 0.45, 0.97, 0.0]], t => 0.026 - t * 0.01, { c: grad(WOOD_L, 0.2) }, 5, 4, false);
  // starfish hat
  starfish(g, [0, H + 0.165, 0], 0.13, '#FF9E8A', 0.3);
  return { hard: g, soft: s, radius: 0.4, thumb: { y: 0.6 } };
}

defineModels({
  pine_festive: pineFestive, string_lights: stringLights, bunting, pinata_star: pinataStar,
  rosca_table: roscaTable, gift_pile: giftPile, snowman_sand: snowmanSand,
});
