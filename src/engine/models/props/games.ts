/**
 * Juegos de pensar: Doctora Luna's games table. A round wooden table with a painted board and four
 * chunky pieces (the shapes of "¿Qué sigue?"), two mushroom stools, and a post with a hanging puzzle
 * piece (it swings a little) and a cord of three little lanterns that light up at night ("Luces de
 * Lumi"). Front faces +z. c0 = the puzzle piece.
 */
import * as THREE from 'three';
import { Geo, roundRect } from '../../kit/geo';
import { defineModels, type Model, type Params } from '../types';
import { CREAM, ROPE, STONE, WOOD, WOOD_D, WOOD_L, bead, colorP, grad, grad2, lbox, lighten, shade } from './common';

const BERRY = '#E86A9E', HONEY = '#F7B94C', TEAL = '#3FAFC0', LEAF_C = '#7FD494', VIOLET = '#9B84DC', CORAL = '#FF9E8A';
const TILES = ['#C9B4F4', '#FFE9B8', '#B6ECC4', '#FFE9B8', '#A8DDF5', '#FFE9B8', '#FFC9A3', '#FFE9B8', '#FF9CC0'];

/** A jigsaw piece about `s` wide: a knob on the right and on top, a bite on the left and below. */
function pieceShape(s: number): THREE.Shape {
  const h = s / 2, k = s * 0.15, d = s * 0.105;          // knob radius; how far its centre sits past the edge
  const w = Math.sqrt(k * k - d * d);                      // half the neck
  const a = Math.asin(d / k), b = Math.acos(d / k);
  const sh = new THREE.Shape();
  sh.moveTo(-h, -h);
  sh.lineTo(-w, -h); sh.absarc(0, -h + d, k, Math.PI + a, -a, true);                 // bite below
  sh.lineTo(h, -h);
  sh.lineTo(h, -w); sh.absarc(h + d, 0, k, Math.PI + b, Math.PI - b, false);         // knob right
  sh.lineTo(h, h);
  sh.lineTo(w, h); sh.absarc(0, h + d, k, -a, Math.PI + a, false);                   // knob on top
  sh.lineTo(-h, h);
  sh.lineTo(-h, w); sh.absarc(-h + d, 0, k, Math.PI - b, Math.PI + b, true);         // bite left
  sh.lineTo(-h, -h);
  return sh;
}

/** A mushroom stool, 0.36 tall: pale stem, cushion cap with pale dots. */
function stool(g: Geo, s: Geo, x: number, z: number, c: string, turn: number): void {
  g.turned([[0.13, 0], [0.105, 0.05], [0.088, 0.2], [0.11, 0.27], [0, 0.275]], { at: [x, 0, z], c: { y: [shade('#FFF1DC', 0.16), '#FFF1DC'] } }, 10, 2);
  s.turned([[0.215, 0.215], [0.225, 0.262], [0.17, 0.33], [0.07, 0.36], [0, 0.365]], { at: [x, 0, z], c: { y: [shade(c, 0.1), lighten(c, 0.16)] } }, 14, 3);
  s.disc(0.215, { at: [x, 0.216, z], rot: [Math.PI, 0, 0], c: shade(c, 0.22) }, 14);
  for (let i = 0; i < 4; i++) {
    const a = turn + i * 2.1, r = i === 3 ? 0.012 : 0.118, top = i === 3;
    bead(s, { at: [x + Math.sin(a) * r, top ? 0.363 : 0.338, z + Math.cos(a) * r], s: [top ? 0.03 : 0.04, 0.014, top ? 0.03 : 0.04], c: '#FFF6EC' }, 7, 3);
  }
}

/** A little hanging lantern: cord, cap, glowing globe with a pale band, tassel. `at` = where it hangs from. */
function lamp(s: Geo, at: [number, number, number], c: string, drop: number, sway: [number, number]): void {
  const [x, y, z] = at, cy = y - drop, r = 0.088;
  s.cyl(0.006, 0.006, drop - r, { at: [x, y - (drop - r) / 2, z], c: ROPE, sway }, 5);
  s.cyl(0.026, 0.058, 0.032, { at: [x, cy + r * 1.1, z], c: WOOD, sway }, 10);
  s.ball(r, { at: [x, cy, z], s: [1, 1.12, 1], c: { y: [c, lighten(c, 0.5)] }, glow: 1.3, sway }, 12);
  s.ring(r * 1.02, 0.0075, { at: [x, cy, z], c: lighten(c, 0.62), glow: 0.9, sway }, 16, 5);
  s.cyl(0.042, 0.026, 0.026, { at: [x, cy - r * 1.16, z], c: WOOD, sway }, 10);
  s.ball(0.02, { at: [x, cy - r * 1.6, z], s: [1, 1.5, 1], c: lighten(c, 0.3), sway }, 5);
}

function gamesTable(p: Params): Model {
  const c = colorP(p, 'c0', VIOLET);
  const g = new Geo(), s = new Geo();

  // ── the table: foot, turned leg, round top with a pale rim ──
  g.cyl(0.24, 0.29, 0.05, { at: [0, 0.025, 0], c: grad(WOOD, 0.2) }, 16);
  g.turned([[0.13, 0.05], [0.075, 0.14], [0.065, 0.3], [0.11, 0.42], [0.17, 0.47], [0, 0.47]], { c: grad(WOOD, 0.16) }, 10, 2);
  g.cyl(0.66, 0.62, 0.07, { at: [0, 0.505, 0], c: grad(WOOD_L, 0.12) }, 24);
  g.ring(0.66, 0.028, { at: [0, 0.54, 0], c: lighten(WOOD_L, 0.22) }, 28, 5);

  // ── the board (a little turned on the table): cream frame, nine painted tiles ──
  const top = 0.542, yaw = 0.2, cs = Math.cos(yaw), sn = Math.sin(yaw), cell = 0.245;
  const on = (x: number, z: number): [number, number] => [x * cs + z * sn, -x * sn + z * cs];
  lbox(g, 0.82, 0.03, 0.82, { at: [0, top + 0.015, 0], rot: [0, yaw, 0], c: CREAM }, 0.012);
  TILES.forEach((tile, i) => {
    const [x, z] = on(((i % 3) - 1) * cell, (Math.floor(i / 3) - 1) * cell);
    lbox(g, 0.22, 0.012, 0.22, { at: [x, top + 0.034, z], rot: [0, yaw, 0], c: tile }, 0.006);
  });
  // ── five chunky pieces standing on it: star, heart, ball, cone, cube ──
  const y = top + 0.04;
  { const [x, z] = on(-cell, -cell); s.star(0.11, 0.064, { at: [x, y + 0.11, z], rot: [0, 0.5, 0], c: grad2(HONEY, 0.1, 0.18) }); }
  { const [x, z] = on(cell, -cell); s.heart(0.195, 0.064, { at: [x, y + 0.1, z], rot: [0, -0.35, 0], c: grad2(BERRY, 0.1, 0.16) }); }
  { const [x, z] = on(0, 0); s.ball(0.088, { at: [x, y + 0.086, z], c: grad2(TEAL, 0.14, 0.24) }, 12); bead(s, { at: [x - 0.03, y + 0.14, z + 0.044], s: [0.022, 0.015, 0.012], c: '#FFFFFF' }, 6, 4); }
  { const [x, z] = on(-cell, cell); s.cone(0.086, 0.195, { at: [x, y + 0.097, z], c: grad2(LEAF_C, 0.14, 0.2) }, 12); }
  { const [x, z] = on(cell, cell); lbox(s, 0.13, 0.13, 0.13, { at: [x, y + 0.065, z], rot: [0, yaw + 0.5, 0], c: grad2(CORAL, 0.1, 0.14) }, 0.028); }

  // ── two mushroom stools ──
  stool(g, s, -0.95, 0.32, CORAL, 0.4);
  stool(g, s, 0.95, 0.32, '#B7A2EE', 1.3);

  // ── behind: a tall post with the hanging puzzle piece, a short post, and the lantern cord between them ──
  const px = -0.86, pz = -0.6, qx = 0.9, ph = 1.92, qh = 1.5;
  g.cyl(0.058, 0.078, ph, { at: [px, ph / 2, pz], c: grad(WOOD, 0.18) }, 8);
  g.ball(0.082, { at: [px, ph + 0.02, pz], s: [1, 0.8, 1], c: WOOD_D }, 8);
  g.cyl(0.11, 0.13, 0.07, { at: [px, 0.035, pz], c: grad(STONE, 0.2) }, 8);
  g.cyl(0.05, 0.066, qh, { at: [qx, qh / 2, pz], c: grad(WOOD, 0.18) }, 8);
  g.ball(0.07, { at: [qx, qh + 0.016, pz], s: [1, 0.8, 1], c: WOOD_D }, 8);
  g.cyl(0.095, 0.112, 0.06, { at: [qx, 0.03, pz], c: grad(STONE, 0.2) }, 8);
  // the arm and the piece (front and back painted the same: a pale plate and a star in the middle)
  const size = 0.44, ay = 1.7, hx = px + 0.36, hy = ay - 0.19 - size / 2;
  lbox(g, 0.66, 0.062, 0.062, { at: [px + 0.28, ay, pz], c: grad(WOOD_L, 0.1) }, 0.018);
  g.ball(0.038, { at: [px + 0.61, ay, pz], c: WOOD_D }, 6);
  const hang: [number, number] = [0.42, 0.06];
  for (const dx of [-0.15, 0.15]) s.cyl(0.0075, 0.0075, 0.2, { at: [hx + dx, ay - 0.115, pz], c: ROPE, sway: [0.16, 0.06] }, 5);
  s.extrude(pieceShape(size), 0.06, { at: [hx, hy, pz], c: grad2(c, 0.16, 0.12), sway: hang }, 0.018, 6);
  for (const z of [0.032, -0.032]) {
    s.extrude(roundRect(size * 0.44, size * 0.44, size * 0.1), 0.006, { at: [hx, hy, pz + z], c: lighten(c, 0.34), sway: hang }, 0.002, 4);
    s.star(size * 0.17, 0.014, { at: [hx, hy - 0.004, pz + z * 1.22], rot: [0, z > 0 ? 0 : Math.PI, 0], c: '#FFE27A', sway: hang });
  }
  // the cord sags between the two posts; three lanterns hang from it, clear of the piece
  const y0 = ph - 0.06, y1 = qh - 0.04;
  const sag = (t: number): [number, number, number] => [px + (qx - px) * t, y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * 0.16, pz];
  s.tube([0, 0.2, 0.42, 0.62, 0.82, 1].map(sag), 0.008, { c: ROPE, sway: 0.05 }, 14, 5);
  ([[0.5, HONEY], [0.69, '#5CC8D6'], [0.88, '#F285B0']] as [number, string][]).forEach(([t, lc], i) => lamp(s, sag(t), lc, 0.2, [0.3 + i * 0.03, 0.05]));

  return {
    hard: g, soft: s, radius: 0.68,
    colliders: [[-0.95, 0.32, 0.22], [0.95, 0.32, 0.22], [px, pz, 0.12], [qx, pz, 0.1]],
    thumb: { y: 0.85, zoom: 1.25 },
  };
}

defineModels({ games_table: gamesTable });
