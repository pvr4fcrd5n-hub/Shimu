/**
 * Pesca: what marks a fishing place. `fishing_sign` is a painted wooden fish hanging from a post
 * (it swings a little in the wind) with a pail at its foot. Front faces +z; the fish looks to +x.
 * c0 = the fish, c1 = the pail.
 */
import * as THREE from 'three';
import { Geo, roundedPoly } from '../../kit/geo';
import { defineModels, type Model, type Params } from '../types';
import { ROPE, STONE, WOOD, WOOD_D, WOOD_L, colorP, grad, grad2, lbox, lighten, shade } from './common';

const V2 = (x: number, y: number): THREE.Vector2 => new THREE.Vector2(x, y);

/** The outline of the hanging fish (nose at +x, forked tail at -x), about 0.62 long. */
const FISH: [number, number][] = [
  [-0.31, 0.135], [-0.17, 0.035], [-0.03, 0.118], [0.13, 0.135], [0.26, 0.065], [0.31, -0.005],
  [0.26, -0.07], [0.13, -0.135], [-0.03, -0.118], [-0.17, -0.035], [-0.31, -0.135], [-0.262, 0],
];

function fishingSign(p: Params): Model {
  const c = colorP(p, 'c0', '#4FC3D9'), pail = colorP(p, 'c1', '#FF9E8A');
  const g = new Geo(), s = new Geo();
  // post, cap, stone foot, arm
  g.cyl(0.058, 0.074, 1.34, { at: [-0.36, 0.67, 0], c: grad(WOOD, 0.18) }, 8);
  g.ball(0.078, { at: [-0.36, 1.36, 0], s: [1, 0.78, 1], c: WOOD_D }, 8);
  g.cyl(0.105, 0.125, 0.07, { at: [-0.36, 0.035, 0], c: grad(STONE, 0.2) }, 8);
  lbox(g, 0.9, 0.066, 0.066, { at: [0.03, 1.2, 0], c: grad(WOOD_L, 0.1) }, 0.02);
  g.ball(0.04, { at: [0.49, 1.2, 0], c: WOOD_D }, 6);
  // the fish: board, belly, eye, three painted scales; it hangs from two cords and swings from them
  const hang: [number, number] = [0.5, 0.1];
  for (const x of [-0.03, 0.27]) s.cyl(0.0075, 0.0075, 0.2, { at: [x, 1.07, 0], c: ROPE, sway: [0.2, 0.08] }, 5);
  const board = roundedPoly(FISH.map(([x, y]) => V2(x, y)), 0.034);
  s.extrude(board, 0.052, { at: [0.12, 0.855, -0.026], c: grad2(c, 0.16, 0.1), sway: hang }, 0.014, 3);
  for (const z of [0.03, -0.03]) {
    s.ball(1, { at: [0.15, 0.8, z], s: [0.17, 0.045, 0.006], c: lighten(c, 0.42), sway: hang }, 10);
    s.ball(1, { at: [0.315, 0.885, z], s: [0.034, 0.034, 0.008], c: '#FFFFFF', sway: hang }, 10);
    s.ball(1, { at: [0.322, 0.885, z * 1.2], s: [0.017, 0.017, 0.006], c: '#3B2F4A', sway: hang }, 8);
    for (const [x, y] of [[0.17, 0.885], [0.07, 0.875], [0.12, 0.925]] as const) s.hoop(0.028, 0.006, { at: [x, y, z * 0.95], rot: [0, 0, -Math.PI / 2], c: shade(c, 0.2), sway: hang }, 8, 4, Math.PI);
  }
  // pail with water and a float waiting in it
  g.cyl(0.125, 0.098, 0.2, { at: [0.2, 0.1, 0.13], c: grad2(pail, 0.16, 0.08) }, 12, true);
  g.ring(0.125, 0.012, { at: [0.2, 0.2, 0.13], c: lighten(pail, 0.3) }, 14, 5);
  g.disc(0.118, { at: [0.2, 0.165, 0.13], c: '#8FE0F0' }, 12);
  g.disc(0.098, { at: [0.2, 0.002, 0.13], c: shade(pail, 0.25) }, 12);
  s.hoop(0.118, 0.008, { at: [0.2, 0.2, 0.13], rot: [-0.5, 0, 0], c: STONE }, 12, 4, Math.PI);
  g.ball(0.034, { at: [0.235, 0.178, 0.15], c: '#FFFFFF' }, 8);
  g.ball(0.035, { at: [0.235, 0.192, 0.15], s: [1, 0.6, 1], c: '#F0606A' }, 8);
  return { hard: g, soft: s, radius: 0.12, thumb: { y: 0.75, zoom: 1.05 } };
}

defineModels({ fishing_sign: fishingSign });
