/**
 * Escondidas: Miss Robin's base, where the player covers their eyes and counts. A chunky wooden
 * board with a round top between two posts, painted with the hand prints of everybody who has
 * played, a big soft heart on top and a ring of painted stones. Front faces +z. c0 = the heart.
 */
import * as THREE from 'three';
import { Geo } from '../../kit/geo';
import { defineModels, type Model, type Params } from '../types';
import { CREAM, STONE, WOOD, WOOD_D, WOOD_L, bead, blossom, colorP, grad, grad2, lbox, lighten, shade } from './common';

const PRINTS = ['#E86A9E', '#F7B94C', '#3FAFC0', '#7FD494', '#9B84DC', '#FF9E8A'];

/** An upright plank `w` wide and `h` tall whose top is a half circle. */
function archShape(w: number, h: number): THREE.Shape {
  const r = w / 2, sh = new THREE.Shape();
  sh.moveTo(-r, 0); sh.lineTo(r, 0); sh.lineTo(r, h - r); sh.absarc(0, h - r, r, 0, Math.PI, false); sh.lineTo(-r, 0);
  return sh;
}

/** A small painted hand: a palm and four round fingers, on a face at `z` that looks at +z. */
function print(g: Geo, x: number, y: number, z: number, r: number, turn: number, c: string): void {
  const cs = Math.cos(turn), sn = Math.sin(turn);
  const dot = (u: number, v: number, w: number, h: number, a = 0): void =>
    bead(g, { at: [x + u * cs - v * sn, y + u * sn + v * cs, z], rot: [0, 0, turn + a], s: [w, h, 0.012], c }, 8, 5);
  dot(0, 0, r * 0.62, r * 0.56);
  dot(-r * 0.52, r * 0.72, r * 0.17, r * 0.36, 0.32);
  dot(-r * 0.17, r * 0.92, r * 0.17, r * 0.4, 0.08);
  dot(r * 0.2, r * 0.9, r * 0.17, r * 0.38, -0.1);
  dot(r * 0.78, r * 0.22, r * 0.17, r * 0.34, -0.95);
}

function hideBase(p: Params): Model {
  const heart = colorP(p, 'c0', '#F58AB0');
  const g = new Geo(), s = new Geo();
  // the board: a wooden arch with a cream painted face
  g.extrude(archShape(1.06, 1.36), 0.2, { at: [0, 0.04, 0], c: grad(WOOD, 0.2) }, 0.045, 14);
  g.extrude(archShape(0.84, 1.16), 0.03, { at: [0, 0.12, 0.118], c: { y: [shade(CREAM, 0.08), CREAM] } }, 0.012, 14);
  // two posts with round heads hold it
  for (const k of [-1, 1]) {
    g.cyl(0.075, 0.095, 1.02, { at: [k * 0.6, 0.51, 0], c: grad(WOOD_L, 0.2) }, 10);
    g.ball(0.115, { at: [k * 0.6, 1.07, 0], s: [1, 0.86, 1], c: { y: [shade(PRINTS[k < 0 ? 2 : 1], 0.12), lighten(PRINTS[k < 0 ? 2 : 1], 0.2)] } }, 12);
    g.ring(0.09, 0.02, { at: [k * 0.6, 0.93, 0], c: WOOD_D }, 12, 5);
  }
  // hand prints, big and small, each its own colour
  const zf = 0.142;
  ([[-0.22, 0.34, 0.15, 0.22, 0], [0.2, 0.42, 0.17, -0.18, 2], [-0.17, 0.7, 0.13, -0.12, 1], [0.24, 0.79, 0.11, 0.3, 4], [0.02, 0.2, 0.1, -0.3, 5], [-0.02, 0.98, 0.12, 0.08, 3]] as [number, number, number, number, number][])
    .forEach(([x, y, r, turn, c]) => print(g, x, y, zf, r, turn, PRINTS[c]));
  // the heart on top, puffy, with a shine
  s.heart(0.42, 0.17, { at: [0, 1.5, 0], c: grad2(heart, 0.12, 0.2) });
  bead(s, { at: [-0.1, 1.6, 0.095], rot: [0, 0, 0.6], s: [0.045, 0.026, 0.012], c: '#FFFFFF' }, 6, 4);
  // the step where one stands to count, and painted stones round it
  g.cyl(0.62, 0.68, 0.05, { at: [0, 0.02, 0.62], s: [1, 1, 0.62], c: grad(WOOD_L, 0.14) }, 22);
  g.ring(0.5, 0.018, { at: [0, 0.048, 0.62], s: [1, 1, 0.62], c: lighten(WOOD_L, 0.28) }, 22, 4);
  for (let i = 0; i < 7; i++) {
    const a = -1.45 + (i / 6) * 2.9, x = Math.sin(a) * 0.86, z = 0.55 + Math.cos(a) * 0.62;
    bead(g, { at: [x, 0.035, z], rot: [0, a, 0], s: [0.095, 0.06, 0.078], c: { y: [shade(STONE, 0.1), lighten(PRINTS[i % PRINTS.length], 0.35)] } }, 8, 5);
  }
  blossom(s, [-0.74, 0.12, 0.16], '#FFB7D2', 0.08, 0.05);
  blossom(s, [0.76, 0.1, 0.14], '#FFE27A', 0.075, 0.05);
  lbox(g, 0.3, 0.05, 0.05, { at: [0, 0.07, 0.13], c: WOOD_D }, 0.015);
  return { hard: g, soft: s, radius: 0.55, colliders: [[-0.45, 0, 0.24], [0, 0, 0.24], [0.45, 0, 0.24]], thumb: { y: 0.8, zoom: 1.3 } };
}

defineModels({ hide_base: hideBase });
