/**
 * Beach and shore props: pier, rowboat, parasol, sandcastle, beach ball, lying starfish.
 */
import * as THREE from 'three';
import { Geo, type V3 } from '../../kit/geo';
import { defineModels, type Model, type Params } from '../types';
import {
  GOLD, ROPE, SAND, TAU, WOOD, WOOD_D, WOOD_L, bead, colorP, grad, grad2, lantern, lbox, lighten, mix, numP, pbox, shade, starfish, twoSided,
} from './common';

/** Wooden pier: deck x ∈ [-1, 1], z ∈ [0, 7], top at y 0.1, posts down to -1.8, lantern at the far end. */
function pier(): Model {
  const g = new Geo(), s = new Geo();
  // planks across the deck, two tones
  const n = 14, pw = 7 / n;
  for (let i = 0; i < n; i++) {
    const c = i % 2 ? WOOD_L : lighten(WOOD, 0.1);
    pbox(g, 1.96 - (i % 3) * 0.03, 0.1, pw - 0.035, { at: [0, 0.05, pw * (i + 0.5)], c: grad(c, 0.12) });
  }
  // side beams under the plank ends
  for (const k of [-1, 1]) lbox(g, 0.14, 0.16, 7.0, { at: [k * 0.95, -0.03, 3.5], c: grad(WOOD_D, 0.1) }, 0.03);
  // piles and rope posts
  const zs = [0.3, 2.5, 4.7, 6.75];
  for (const z of zs) for (const k of [-1, 1]) {
    g.cyl(0.12, 0.13, 1.95, { at: [k * 1.03, -0.78, z], c: { y: [shade(WOOD_D, 0.25), WOOD] } }, 7, true);
    if (z < 6) {
      g.cyl(0.1, 0.11, 0.6, { at: [k * 1.03, 0.4, z], c: grad(WOOD, 0.14) }, 7);
      g.cyl(0.06, 0.115, 0.07, { at: [k * 1.03, 0.735, z], c: WOOD_L }, 7);
      g.ring(0.11, 0.025, { at: [k * 1.03, 0.55, z], c: ROPE }, 7, 3);
    }
  }
  // sagging side ropes
  for (const k of [-1, 1]) for (let i = 0; i < 2; i++) {
    const z0 = zs[i], z1 = zs[i + 1];
    s.tube([[k * 1.03, 0.55, z0], [k * 1.03, 0.4, (z0 + z1) / 2], [k * 1.03, 0.55, z1]], 0.022, { c: ROPE, sway: 0.03 }, 8, 3);
  }
  // far end: lantern post (left) and rope post (right)
  g.cyl(0.08, 0.1, 1.85, { at: [-0.78, 1.0, 6.75], c: grad(WOOD, 0.14) }, 7);
  g.cyl(0.13, 0.15, 0.1, { at: [-0.78, 0.15, 6.75], c: WOOD_D }, 7);
  g.tube([[-0.78, 1.85, 6.75], [-0.7, 1.98, 6.75], [-0.5, 1.98, 6.75], [-0.42, 1.88, 6.75]], 0.03, { c: WOOD_D }, 6, 4);
  lantern(g, [-0.42, 1.66, 6.75], 0.15, 1.4);
  g.cyl(0.1, 0.11, 0.6, { at: [0.85, 0.4, 6.75], c: grad(WOOD, 0.14) }, 7);
  g.cyl(0.06, 0.115, 0.07, { at: [0.85, 0.735, 6.75], c: WOOD_L }, 7);
  // life ring hanging on the near rope post
  s.hoop(0.2, 0.06, { at: [1.13, 0.4, 2.5], rot: [0, Math.PI / 2, 0], c: '#FF9E8A' }, 10, 5);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    pbox(s, 0.03, 0.06, 0.13, { at: [1.13 + 0.002, 0.4 + Math.sin(a) * 0.2, 2.5 + Math.cos(a) * 0.2], rot: [-a, 0, 0], c: '#FFFFFF' });
  }
  g.cyl(0.11, 0.09, 0.16, { at: [-0.5, 0.18, 1.3], c: grad('#A8DDF5', 0.15) }, 9);
  return { hard: g, soft: s, colliders: [[-0.78, 6.75, 0.15]], thumb: { y: 0.3, zoom: 1.1 } };
}

/** Rowboat, 1.9 long on x, waterline at y 0, two oars, a painted stripe. c0 = stripe. */
function rowboat(p: Params): Model {
  const st = colorP(p, 'c0', '#FF9E8A');
  const g = new Geo(), s = new Geo();
  const L = 0.95, W = 0.46, D = 0.42, top = 0.2;
  // pointier bow toward +x
  const narrow = (x: number): number => (x > 0 ? 1 - 0.62 * x * x : 1 - 0.18 * x * x);
  const hull = (): THREE.BufferGeometry => {
    const h = new THREE.SphereGeometry(1, 16, 6, 0, TAU, Math.PI / 2, Math.PI / 2);
    const P = h.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < P.count; i++) P.setZ(i, P.getZ(i) * narrow(P.getX(i)));
    h.computeVertexNormals();
    return h;
  };
  const HULL = '#FFF6E4';
  twoSided(g, hull, { at: [0, top, 0], s: [L, D, W], c: { fn: (q: THREE.Vector3) => (q.y > -0.16 ? new THREE.Color().set(HULL) : q.y > -0.5 ? lighten(st, 0.05) : mix(st, '#B9A6E0', 0.3)) } }, { y: [shade(WOOD, 0.25), WOOD_L] });
  // floorboards (hide the water plane inside)
  g.disc(1, { at: [-0.04, 0.035, 0], s: [L * 0.86, 1, W * 0.84], c: shade(WOOD, 0.08) }, 16);
  for (const z of [-0.12, 0.12]) pbox(g, L * 1.4, 0.006, 0.014, { at: [-0.05, 0.04, z], c: shade(WOOD, 0.25) });
  // rim
  const rim: V3[] = [];
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, x = Math.cos(a); rim.push([x * L, top, Math.sin(a) * narrow(x) * W]); }
  g.tube(rim, 0.035, { c: WOOD_L }, 32, 5, true);
  // seats
  for (const x of [-0.38, 0.2]) pbox(g, 0.16, 0.05, 2 * W * narrow(x / L) * Math.sqrt(1 - (x / L) ** 2) * 0.9, { at: [x, top - 0.08, 0], c: grad(WOOD_L, 0.12) });
  // oars resting along the boat, blades poking out over the stern
  for (const k of [-1, 1]) {
    const o = new Geo();
    o.cyl(0.028, 0.028, 1.15, { rot: [0, 0, Math.PI / 2], c: WOOD }, 6);
    bead(o, { at: [-0.66, 0, 0], s: [0.2, 0.025, 0.085], c: grad(WOOD_L, 0.1) }, 8, 4);
    o.ball(0.04, { at: [0.58, 0, 0], c: WOOD_D }, 6);
    g.merge(o, { at: [-0.12, top + 0.02, k * 0.16], rot: [0, k * 0.12, -0.12] });
  }
  // little bow ring and a buoy
  g.hoop(0.05, 0.014, { at: [L - 0.02, top + 0.04, 0], rot: [0, Math.PI / 2, 0], c: GOLD }, 8, 4);
  s.ball(0.07, { at: [-0.6, top - 0.05, 0.1], c: { y: ['#FFE27A', '#FFF3B8'] } }, 8);
  return { hard: g, soft: s, radius: 0.8, thumb: { y: 0.15 } };
}

/** The middle of the parasol's towel, from its pole, and how far the towel reaches from there. */
export const TOWEL = { x: 0.55, z: 0.35, rx: 0.36, rz: 0.56 } as const;

/**
 * Beach parasol, 2.2 tall, tilted, striped canopy, with a towel on the sand. c0 = canopy stripe, c1 = towel. The island tells
 * how the sand lies under the towel (`ty` its height there, `tx` and `tz` how it climbs each way): else half of it is buried.
 */
function parasol(p: Params): Model {
  const c = colorP(p, 'c0', '#FFE27A'), tw = colorP(p, 'c1', '#A8DDF5');
  const g = new Geo(), s = new Geo();
  const u = new Geo(), us = new Geo();
  u.cyl(0.028, 0.032, 2.1, { at: [0, 1.05, 0], c: { y: [shade(WOOD_L, 0.15), '#FFFFFF'] } }, 6);
  const n = 10, R = 1.0, H = 0.34, y0 = 1.82;
  for (let i = 0; i < n; i++) {
    const cc = i % 2 ? '#FFFFFF' : c;
    twoSided(us, () => new THREE.CylinderGeometry(0.03, R, H, 2, 1, true, (i / n) * TAU, TAU / n), { at: [0, y0 + H / 2, 0], c: { y: [shade(cc, 0.1), lighten(cc, 0.1)] }, sway: 0.05 }, shade(cc, 0.25));
  }
  us.ball(0.06, { at: [0, y0 + H + 0.02, 0], c: '#FF9E8A' }, 6);
  g.merge(u, { rot: [0.12, 0, 0.2] });
  s.merge(us, { rot: [0.12, 0, 0.2] });
  g.cyl(0.07, 0.09, 0.06, { at: [0, 0.03, 0], c: shade(SAND, 0.15) }, 7);
  // towel with stripes, lying beside
  const t = new Geo();
  pbox(t, 0.62, 0.02, 1.1, { at: [0, 0.012, 0], rot: [0, 0.25, 0], c: tw });
  for (const dz of [-0.38, 0.38]) pbox(t, 0.63, 0.022, 0.08, { at: [Math.sin(0.25) * dz, 0.013, Math.cos(0.25) * dz], rot: [0, 0.25, 0], c: '#FFFFFF' });
  lbox(t, 0.3, 0.07, 0.16, { at: [-Math.sin(0.25) * 0.4, 0.05, -Math.cos(0.25) * 0.4], rot: [0, 0.25, 0], c: '#FFFFFF' }, 0.03);
  s.merge(t, { at: [TOWEL.x, numP(p, 'ty', 0), TOWEL.z], q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-numP(p, 'tx', 0), 1, -numP(p, 'tz', 0)).normalize()) });
  return { hard: g, soft: s, radius: 0.2, thumb: { y: 1.0 } };
}

/** Sandcastle 0.75 tall: keep, four towers, flags, shells. */
function sandcastle(p: Params): Model {
  const fl = colorP(p, 'c0', '#FF9CC0');
  const g = new Geo(), s = new Geo();
  const SC = { y: [shade(SAND, 0.2), lighten(SAND, 0.15)] as [THREE.Color, THREE.Color] };
  g.turned([[0.5, 0], [0.48, 0.06], [0.42, 0.1], [0.0, 0.11]], { c: SC }, 14, 2);
  lbox(g, 0.42, 0.3, 0.34, { at: [0, 0.25, 0], c: SC }, 0.03);
  for (let i = 0; i < 3; i++) for (const z of [-0.14, 0.14]) pbox(g, 0.08, 0.07, 0.07, { at: [-0.14 + i * 0.14, 0.43, z], c: lighten(SAND, 0.1) });
  g.cyl(0.13, 0.15, 0.32, { at: [0, 0.56, -0.02], c: SC }, 10);
  g.cone(0.17, 0.2, { at: [0, 0.82, -0.02], c: { y: [SAND, lighten(SAND, 0.25)] } }, 10);
  for (const [x, z] of [[-0.25, -0.18], [0.25, -0.18], [-0.25, 0.18], [0.25, 0.18]]) {
    g.cyl(0.09, 0.105, 0.38, { at: [x, 0.29, z], c: SC }, 8);
    for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + 0.4; pbox(g, 0.05, 0.05, 0.05, { at: [x + Math.sin(a) * 0.075, 0.5, z + Math.cos(a) * 0.075], rot: [0, a, 0], c: lighten(SAND, 0.1) }); }
  }
  // door
  g.extrude([[-0.06, 0], [0.06, 0], [0.06, 0.08], [0.0, 0.13], [-0.06, 0.08]], 0.03, { at: [0, 0.1, 0.17], c: '#C9976B' }, 0.008, 1);
  // flags
  for (const [x, y, z, c] of [[0, 0.92, -0.02, fl], [0.25, 0.48, 0.18, '#A8DDF5'], [-0.25, 0.48, -0.18, '#FFE27A']] as [number, number, number, string][]) {
    g.cyl(0.008, 0.008, 0.2, { at: [x, y + 0.1, z], c: WOOD_D }, 4);
    s.extrude([[0, 0], [0.12, -0.035], [0, -0.07]], 0.012, { at: [x + 0.008, y + 0.19, z], c, sway: [0.3, 0.3] }, 0, 1);
  }
  // shells and a pebble around the base
  for (const [x, z, c, a] of [[0.38, 0.22, '#FFB3C8', 0.3], [-0.36, 0.28, '#FFFFFF', -0.4], [0.1, 0.42, '#C9B4F4', 0.1]] as [number, number, string, number][]) {
    g.cyl(0.05, 0.05, 0.02, { at: [x, 0.13, z], rot: [-1.0, a, 0], s: [1, 1, 0.8], c: { y: [shade(c, 0.15), lighten(c, 0.2)] } }, 8);
  }
  bead(g, { at: [-0.12, 0.13, 0.4], s: [0.05, 0.03, 0.04], c: '#B7A8D6' }, 6, 4);
  return { hard: g, soft: s, radius: 0.45, thumb: { y: 0.35 } };
}

/** Beach ball, r 0.32, pastel panels. */
function beachBall(): Model {
  const g = new Geo();
  const R = 0.32, cols = ['#FF9CC0', '#FFFFFF', '#A8DDF5', '#FFFFFF', '#FFE27A', '#FFFFFF'];
  const b = new Geo();
  for (let i = 0; i < 6; i++) b.add(new THREE.SphereGeometry(R, 3, 9, (i / 6) * TAU, TAU / 6), { c: { y: [shade(cols[i], 0.14), lighten(cols[i], 0.1)] } });
  b.cyl(0.07, 0.07, 0.02, { at: [0, R - 0.002, 0], c: '#FFFFFF' }, 8);
  b.ball(0.06, { at: [-0.13, 0.2, 0.2], s: [1, 0.7, 0.4], c: '#FFFFFF' }, 6);
  g.merge(b, { at: [0, R, 0], rot: [0.35, 0.3, 0.25] });
  return { soft: g, radius: 0.3, thumb: { y: 0.3 } };
}

/** Starfish lying on the sand, 0.45 wide. c0 = colour. */
function starfishDeco(p: Params): Model {
  const c = colorP(p, 'c0', '#FF9E8A');
  const g = new Geo();
  starfish(g, [0, 0.035, 0], 0.225, c, 0.2);
  return { soft: g, thumb: { y: 0.05 } };
}

defineModels({ pier, rowboat, parasol, sandcastle, beach_ball: beachBall, starfish_deco: starfishDeco });
