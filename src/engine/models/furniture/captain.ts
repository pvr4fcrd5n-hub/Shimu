/**
 * "Tesoros del Capitán": the ten treasures of Mapas del tesoro, one for each level. Brass, warm wood
 * and sea colours, each with one thing that makes it a wonder. Front = +z, footprint w × d cells of 0.5.
 */
import * as THREE from 'three';
import { Geo } from '../../kit/geo';
import { MAT, flatMaterial, softMaterial } from '../../kit/material';
import { TAU } from '../../kit/math';
import { defineModels, type Dyn, type Model, type Params } from '../types';
import { CREAM, INK, bead, colorP, flip, grad, grad2, lbox, lighten, mix, shade, starfish } from '../props/common';
import { CHEST_HINGE, chestBox, chestLid } from '../props/maps';

const PI = Math.PI;
let glassMat: THREE.Material | null = null;
const glass = (): THREE.Material => (glassMat ??= softMaterial({ wrap: 0.5, transparent: true, opacity: 0.32, depthWrite: false }));

/** A moving (or see-through) part made of one mesh. */
function part(g: Geo, mat: THREE.Material, update?: (m: THREE.Mesh, t: number) => void): Dyn {
  const m = new THREE.Mesh(g.build(), mat);
  m.castShadow = false;
  if (mat === glass()) m.renderOrder = 2;
  update?.(m, 1);
  return { obj: m, ...(update ? { update: (_dt: number, t: number): void => update(m, t) } : {}) };
}
const paw = (g: Geo, x: number, y: number, z: number, r: number, c: string | THREE.Color): void => {
  bead(g, { at: [x, y - r * 0.3, z], s: [r * 0.62, r * 0.5, 0.012], c }, 10, 6);
  for (const [a, k] of [[-0.95, 0.82], [-0.32, 1], [0.32, 1], [0.95, 0.82]] as const) bead(g, { at: [x + Math.sin(a) * r * 0.92, y - r * 0.1 + Math.cos(a) * r * 0.75 * k, z], s: [r * 0.22, r * 0.27, 0.011], c }, 8, 5);
};

/** Giant coin on a small wooden stand, with a paw on its face. c0 gold, c1 wood. */
function coin(p: Params): Model {
  const gold = colorP(p, 'c0', '#FFC94A'), wood = colorP(p, 'c1', '#C9976B'), g = new Geo(), C = new Geo(), R = 0.215;
  C.cyl(R, R, 0.075, { rot: [PI / 2, 0, 0], c: grad2(gold, 0.12, 0.16) }, 34);
  C.hoop(R - 0.012, 0.03, { c: grad2(gold, 0.16, 0.32) }, 36, 8);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; bead(C, { at: [Math.sin(a) * (R - 0.052), Math.cos(a) * (R - 0.052), 0.04], s: [0.009, 0.009, 0.006], c: lighten(gold, 0.5) }, 5, 4); }
  C.cyl(R - 0.07, R - 0.07, 0.085, { rot: [PI / 2, 0, 0], c: shade(lighten(gold, 0.08), 0.06) }, 30);
  paw(C, 0, 0.005, 0.046, 0.105, lighten(gold, 0.55));
  g.merge(C, { at: [0, 0.3, 0], rot: [-0.09, 0.14, 0] });
  for (const k of [-1, 1]) lbox(g, 0.05, 0.12, 0.17, { at: [k * 0.115, 0.1, 0], rot: [0, 0, k * -0.45], c: grad(wood, 0.16) }, 0.02);
  lbox(g, 0.38, 0.055, 0.2, { at: [0, 0.0275, 0], c: grad2(wood, 0.2, 0.06) }, 0.022);
  g.star(0.026, 0.012, { at: [0, 0.03, 0.103], c: gold });
  return { hard: g, thumb: { y: 0.27, zoom: 0.95 } };
}

/** Spyglass on a turned wooden stand, looking at the sky. c0 brass, c1 leather, c2 wood. */
function spyglass(p: Params): Model {
  const brass = colorP(p, 'c0', '#F2B84B'), skin = colorP(p, 'c1', '#E86A5E'), wood = colorP(p, 'c2', '#9A6B4F'), g = new Geo(), S = new Geo();
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; g.taper([[0, 0.16, 0], [Math.sin(a) * 0.1, 0.1, Math.cos(a) * 0.1], [Math.sin(a) * 0.19, 0.025, Math.cos(a) * 0.19]], t => 0.032 - t * 0.008, { c: grad(wood, 0.12) }, 8, 8); g.ball(0.03, { at: [Math.sin(a) * 0.195, 0.028, Math.cos(a) * 0.195], c: brass }, 9); }
  g.turned([[0.045, 0.14], [0.055, 0.2], [0.03, 0.26], [0.034, 0.4], [0.052, 0.47], [0.03, 0.51], [0, 0.52]], { c: grad2(wood, 0.16, 0.12) }, 14, 3);
  g.hoop(0.075, 0.017, { at: [0, 0.57, 0], rot: [0, 0, PI], c: grad2(brass, 0.1, 0.2) }, 16, 7, PI);
  // three tubes, the middle one in stitched leather
  const tube = (r: number, l: number, x: number, c: string): void => { S.cyl(r, r, l, { at: [x, 0, 0], rot: [0, 0, PI / 2], c: { y: [shade(c, 0.1), lighten(c, 0.16)] } }, 18); };
  tube(0.047, 0.15, -0.17, brass); tube(0.058, 0.19, -0.02, skin); tube(0.07, 0.13, 0.135, brass);
  for (const [x, r] of [[-0.245, 0.054], [-0.105, 0.064], [0.072, 0.074], [0.2, 0.082]] as const) tube(r, 0.026, x, lighten(brass, 0.3) as unknown as string);
  S.cyl(0.066, 0.066, 0.012, { at: [0.212, 0, 0], rot: [0, 0, PI / 2], c: '#BFEFF5' }, 18);
  bead(S, { at: [0.218, 0.022, 0.018], s: [0.004, 0.018, 0.014], c: '#FFFFFF' }, 6, 4);
  for (let i = 0; i < 5; i++) bead(S, { at: [-0.09 + i * 0.035, 0.0, 0.058], s: [0.009, 0.004, 0.004], c: CREAM }, 5, 3);
  g.merge(S, { at: [0, 0.66, 0], rot: [0, -0.7, 0.36] });
  return { hard: g, thumb: { y: 0.44 } };
}

/** The captain's compass: an open brass case, big enough to read from the bed. Its needle never stays quite still. c0 brass, c1 dial, c2 needle. */
function compass(p: Params): Model {
  const brass = colorP(p, 'c0', '#F2B84B'), dial = colorP(p, 'c1', '#FFF6E4'), red = colorP(p, 'c2', '#E8574F'), h = new Geo(), B = new Geo();
  const R = 0.195, tilt = 0.5;
  B.cyl(R, R * 0.92, 0.075, { at: [0, 0, 0], c: grad2(brass, 0.2, 0.1) }, 30);
  B.ring(R - 0.008, 0.02, { at: [0, 0.04, 0], c: lighten(brass, 0.24) }, 32, 7);
  B.cyl(R - 0.03, R - 0.03, 0.012, { at: [0, 0.036, 0], c: dial }, 28);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, big = i % 4 === 0; bead(B, { at: [Math.sin(a) * 0.142, 0.043, Math.cos(a) * 0.142], rot: [0, a, 0], s: [big ? 0.011 : 0.005, 0.003, big ? 0.017 : 0.01], c: big ? '#3FAFC0' : shade(dial, 0.35) }, 5, 3); }
  for (let i = 0; i < 4; i++) B.extrude([[-0.018, 0], [0, 0.092], [0.018, 0]], 0.004, { at: [0, 0.044, 0], rot: [-PI / 2, 0, (i / 4) * TAU + PI / 4], c: i % 2 ? '#CDEBE8' : '#A9DAD9' }, 0.001, 1);
  h.merge(B, { at: [0, 0.135, 0.02], rot: [tilt, 0, 0] });
  // the lid stands behind, with a balloon on it
  const L = new Geo();
  L.cyl(R, R, 0.03, { rot: [PI / 2, 0, 0], c: grad2(brass, 0.1, 0.12) }, 30);
  L.hoop(R - 0.012, 0.014, { at: [0, 0, 0.012], c: lighten(brass, 0.3) }, 30, 6);
  L.ball(0.07, { at: [0, 0.035, 0.018], s: [1, 1.08, 0.24], c: { y: [red, lighten(red, 0.2)] } }, 14);
  bead(L, { at: [0, 0.04, 0.026], s: [0.022, 0.074, 0.012], c: CREAM }, 8, 6);
  lbox(L, 0.042, 0.034, 0.016, { at: [0, -0.078, 0.02], c: '#C9976B' }, 0.008);
  h.merge(L, { at: [0, 0.335, -0.155], rot: [-0.14, 0, 0] });
  lbox(h, 0.08, 0.03, 0.035, { at: [0, 0.18, -0.15], c: shade(brass, 0.18) }, 0.01);
  h.box(0.36, 0.03, 0.34, { at: [0, 0.015, 0.0], c: grad('#9A6B4F', 0.16) }, 0.012);
  lbox(h, 0.2, 0.08, 0.05, { at: [0, 0.055, -0.07], c: '#9A6B4F' }, 0.015);
  return {
    hard: h, thumb: { y: 0.24, zoom: 0.92 },
    dyn: () => {
      const g = new Geo();
      g.extrude([[-0.017, 0], [0, 0.128], [0.017, 0]], 0.012, { rot: [-PI / 2, 0, 0], c: red }, 0.004, 1);
      g.extrude([[-0.017, 0], [0, 0.112], [0.017, 0]], 0.012, { rot: [-PI / 2, 0, PI], c: '#4F7FC4' }, 0.004, 1);
      g.ball(0.018, { c: lighten(brass, 0.3) }, 8);
      const d = part(g, MAT.soft), o = new THREE.Group();
      o.position.set(0, 0.135 + 0.056 * Math.cos(tilt), 0.02 + 0.056 * Math.sin(tilt)); o.rotation.x = tilt; o.add(d.obj);
      return { obj: o, update: (_dt, t) => { d.obj.rotation.y = -0.35 + Math.sin(t * 0.9) * 0.13 + Math.sin(t * 2.3) * 0.05; } };
    },
  };
}

/** A little ship sailing inside a bottle on two cradles. c0 hull, c1 sails, c2 sea. */
function bottle(p: Params): Model {
  const hull = colorP(p, 'c0', '#C9764F'), sail = colorP(p, 'c1', '#FFF6E4'), sea = colorP(p, 'c2', '#5FC3D6'), h = new Geo(), wood = '#9A6B4F', cy = 0.185, R = 0.128;
  for (const x of [-0.12, 0.09]) { lbox(h, 0.035, 0.09, 0.22, { at: [x, 0.055, 0], c: grad(wood, 0.14) }, 0.012); for (const z of [-1, 1]) h.ball(0.022, { at: [x, 0.1, z * 0.1], c: '#F2B84B' }, 8); }
  lbox(h, 0.42, 0.03, 0.2, { at: [-0.01, 0.015, 0], c: grad2(wood, 0.18, 0.1) }, 0.012);
  // the sea fills the bottom of the bottle
  const sg = new THREE.SphereGeometry(1, 20, 8, 0, TAU, PI * 0.56, PI * 0.44);
  h.add(sg, { at: [-0.035, cy, 0], s: [0.168, R - 0.006, R - 0.006], c: { y: [shade(sea, 0.18), sea] } });
  h.disc(1, { at: [-0.035, cy - 0.024, 0], s: [0.164, 1, 0.121], c: lighten(sea, 0.18) }, 20);
  for (const [x, z] of [[-0.13, 0.05], [0.05, 0.06], [-0.02, 0.085]] as const) bead(h, { at: [x, cy - 0.021, z], s: [0.024, 0.006, 0.007], c: '#FFFFFF' }, 6, 4);
  // cork and neck ring
  h.cyl(0.03, 0.034, 0.05, { at: [0.232, cy, 0], rot: [0, 0, PI / 2], c: '#D9A574' }, 12);
  h.ring(0.043, 0.009, { at: [0.2, cy, 0], rot: [0, 0, PI / 2], c: '#F2B84B' }, 14, 6);
  return {
    hard: h, thumb: { y: 0.18, zoom: 0.85 },
    dyn: () => {
      const s = new Geo(), o = new THREE.Group();
      const hs = new THREE.Shape(); hs.moveTo(-0.075, 0.032); hs.lineTo(0.085, 0.036); hs.quadraticCurveTo(0.06, -0.018, 0.02, -0.018); hs.lineTo(-0.045, -0.018); hs.quadraticCurveTo(-0.07, -0.01, -0.075, 0.032);
      s.extrude(hs, 0.052, { c: grad2(hull, 0.12, 0.14) }, 0.01, 6);
      lbox(s, 0.16, 0.009, 0.066, { at: [0.004, 0.034, 0], c: CREAM }, 0.004);
      s.cyl(0.0045, 0.0055, 0.135, { at: [0, 0.095, 0], c: '#9A6B4F' }, 6);
      s.extrude([[0.008, 0.05], [0.074, 0.055], [0.008, 0.145]], 0.008, { c: grad2(sail, 0.06, 0.1) }, 0.004, 2);
      s.extrude([[-0.008, 0.05], [-0.066, 0.055], [-0.008, 0.13]], 0.008, { c: grad2('#F58AB0', 0.05, 0.2) }, 0.004, 2);
      s.star(0.013, 0.006, { at: [0.03, 0.08, 0.008], c: '#FFD75E' });
      const ship = part(s, MAT.soft), G = new Geo();
      // the glass: a round body that narrows to its neck, and two gleams
      const prof: [number, number][] = [[0.0, -0.215], [0.07, -0.21], [0.115, -0.17], [R, -0.1], [R, 0.02], [0.105, 0.09], [0.05, 0.145], [0.038, 0.17], [0.038, 0.205]];
      G.turned(prof, { rot: [0, 0, -PI / 2], c: '#E6FBFF' }, 24, 3);
      for (const [x, l] of [[-0.09, 0.1], [0.02, 0.04]] as const) G.capsule(0.007, l, { at: [x, 0.088, 0.093], rot: [0, 0, PI / 2], c: '#FFFFFF' }, 6);
      const gl = part(G, glass());
      gl.obj.position.set(0, cy, 0); ship.obj.position.set(-0.035, cy - 0.012, 0);
      o.add(ship.obj, gl.obj);
      return { obj: o, update: (_dt, t) => { ship.obj.rotation.z = Math.sin(t * 1.1) * 0.07; ship.obj.position.y = cy - 0.012 + Math.sin(t * 1.4) * 0.004; } };
    },
  };
}

/** An explorer's globe as tall as a child: old-map colours in a wooden stand, and a tiny balloon that goes round it. c0 sea, c1 land, c2 wood. */
function worldGlobe(p: Params): Model {
  const sea = colorP(p, 'c0', '#BFE3DC'), land = colorP(p, 'c1', '#E9B872'), wood = colorP(p, 'c2', '#A8704A'), h = new Geo(), Y = 0.6, R = 0.185;
  for (let i = 0; i < 4; i++) { const a = PI / 4 + (i / 4) * TAU, x = Math.sin(a), z = Math.cos(a); h.taper([[x * 0.21, 0.6, z * 0.21], [x * 0.185, 0.36, z * 0.185], [x * 0.12, 0.2, z * 0.12], [x * 0.2, 0.02, z * 0.2]], () => 0.021, { c: grad2(wood, 0.16, 0.1) }, 14, 8); }
  h.cyl(0.13, 0.13, 0.03, { at: [0, 0.2, 0], c: grad(wood, 0.14) }, 20);
  h.ring(0.214, 0.024, { at: [0, Y, 0], s: [1, 0.8, 1], c: grad2(lighten(wood, 0.12), 0.1, 0.14) }, 30, 7);
  h.hoop(R + 0.017, 0.01, { at: [0, Y, 0], rot: [0, 0.4, 0], c: '#F2B84B' }, 32, 6);
  h.ball(0.02, { at: [0, Y + R + 0.03, 0], c: '#FFD75E' }, 8);
  return {
    hard: h, thumb: { y: 0.46 },
    dyn: () => {
      const g = new Geo(), up = new THREE.Vector3(0, 1, 0);
      g.ball(R, { c: { y: [shade(sea, 0.12), lighten(sea, 0.16)] } }, 24);
      for (const [az, el, r, k] of [[0.2, 0.35, 0.075, 1.2], [0.62, 0.05, 0.05, 0.8], [-0.9, -0.2, 0.06, 1.3], [1.9, 0.3, 0.075, 0.9], [2.7, -0.3, 0.06, 1], [-2.1, 0.45, 0.07, 1.1], [-1.6, 0.02, 0.035, 1], [0.15, -0.65, 0.05, 1.4]] as const) {
        const d = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
        bead(g, { at: [d.x * R * 0.985, d.y * R * 0.985, d.z * R * 0.985], q: new THREE.Quaternion().setFromUnitVectors(up, d), s: [r, 0.013, r * k], c: { y: [shade(land, 0.1), lighten(land, 0.1)] } }, 18, 6);
      }
      const b = new Geo();
      b.ball(0.036, { at: [0, 0.03, 0], s: [1, 1.08, 1], c: { y: ['#E8574F', '#F58A72'] } }, 12);
      for (const k of [0, 1, 2]) b.hoop(0.0365, 0.004, { at: [0, 0.03, 0], rot: [0, (k / 3) * PI, 0], s: [1, 1.08, 1], c: CREAM }, 16, 4);
      lbox(b, 0.024, 0.02, 0.024, { at: [0, -0.028, 0], c: '#C9976B' }, 0.006);
      for (const x of [-1, 1]) b.cyl(0.002, 0.002, 0.03, { at: [x * 0.011, -0.01, 0], c: CREAM }, 4);
      const o = new THREE.Group(), w = part(g, MAT.soft), bal = part(b, MAT.soft);
      w.obj.position.y = Y; w.obj.rotation.z = 0.3; o.add(w.obj, bal.obj);
      const update = (_dt: number, t: number): void => {
        w.obj.rotation.y = t * 0.22;
        const a = 0.9 - t * 0.4; bal.obj.position.set(Math.sin(a) * 0.205, Y + 0.13 + Math.sin(t * 1.2) * 0.012, Math.cos(a) * 0.205);
      };
      update(0, 0);
      return { obj: o, update };
    },
  };
}

/** A fan of ribs, the half of a scallop shell, opening toward +y. */
function shell(g: Geo, r: number, at: [number, number, number], rot: [number, number, number], c: string, inside: string): void {
  const S = new Geo(), n = 9;
  for (let i = 0; i < n; i++) {
    const a = ((i / (n - 1)) - 0.5) * 2.3, l = r * (1 - Math.abs(a) * 0.1);
    S.taper([[0, 0, 0], [Math.sin(a) * l * 0.55, Math.cos(a) * l * 0.55, -0.05], [Math.sin(a) * l, Math.cos(a) * l, -0.01]], t => 0.012 + t * r * 0.17, { c: { fn: (_q, nn) => (nn.z > 0.15 ? new THREE.Color(lighten(inside, 0.1)) : new THREE.Color(i % 2 ? lighten(c, 0.2) : c)) } }, 7, 8);
  }
  g.merge(S, { at, rot });
}

/** Music box in a shell: it opens on a pearl, and two little fish dance round it. c0 shell, c1 inside, c2 box. */
function musicBox(p: Params): Model {
  const c = colorP(p, 'c0', '#F58AB0'), inner = colorP(p, 'c1', '#FFE3EC'), box = colorP(p, 'c2', '#7FC4D8'), h = new Geo();
  h.cyl(0.19, 0.205, 0.09, { at: [0, 0.055, 0], c: grad2(box, 0.18, 0.08) }, 28);
  for (const y of [0.018, 0.1]) h.ring(0.2, 0.013, { at: [0, y, 0], c: '#F2B84B' }, 30, 6);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.2; bead(h, { at: [Math.sin(a) * 0.2, 0.058, Math.cos(a) * 0.2], s: 0.016, c: '#FFFDF6' }, 7, 5); }
  shell(h, 0.2, [0, 0.12, 0.05], [1.42, 0, PI], c, inner);
  shell(h, 0.23, [0, 0.125, -0.12], [-0.28, 0, 0], c, inner);
  // the crank
  h.cyl(0.009, 0.009, 0.05, { at: [0.215, 0.06, 0.02], rot: [0, 0, PI / 2], c: '#F2B84B' }, 6);
  h.cyl(0.008, 0.008, 0.045, { at: [0.236, 0.08, 0.02], c: '#F2B84B' }, 6); h.ball(0.016, { at: [0.236, 0.106, 0.02], c: '#E8574F' }, 8);
  return {
    hard: h, thumb: { y: 0.2, zoom: 0.9 },
    dyn: () => {
      const g = new Geo();
      g.ball(0.055, { at: [0, 0.05, 0], c: { y: ['#EFE6F6', '#FFFFFF'] }, glow: 0.5 }, 16);
      for (const k of [0, 1]) {
        const F = new Geo(), fc = k ? '#FFB04A' : '#6FD3D8';
        bead(F, { s: [0.034, 0.024, 0.016], c: { y: [fc, lighten(fc, 0.35)] } }, 10, 7);
        F.cone(0.02, 0.028, { at: [-0.042, 0, 0], rot: [0, 0, -PI / 2], s: [1, 1, 0.35], c: lighten(fc, 0.2) }, 6);
        for (const z of [-1, 1]) bead(F, { at: [0.016, 0.006, z * 0.013], s: [0.005, 0.006, 0.004], c: INK }, 5, 4);
        const a = k * PI; g.merge(F, { at: [Math.sin(a) * 0.105, 0.05 + k * 0.03, Math.cos(a) * 0.105], rot: [0, a, 0.15] });
      }
      return part(g, MAT.soft, (m, t) => { m.position.set(0, 0.135 + Math.sin(t * 1.6) * 0.006, -0.01); m.rotation.y = t * 0.9; });
    },
  };
}

/** Hourglass with twisted posts and sea-coloured sand that never runs out. c0 wood, c1 sand. */
function hourglass(p: Params): Model {
  const wood = colorP(p, 'c0', '#A8704A'), sand = colorP(p, 'c1', '#F58AB0'), h = new Geo(), H = 0.44;
  for (const y of [0.025, H - 0.02]) { h.cyl(0.165, 0.165, 0.045, { at: [0, y, 0], c: grad2(wood, 0.16, 0.1) }, 26); h.ring(0.163, 0.013, { at: [0, y, 0], c: '#F2B84B' }, 28, 6); }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + PI, x = Math.sin(a) * 0.132, z = Math.cos(a) * 0.132;
    for (let k = 0; k < 7; k++) bead(h, { at: [x, 0.075 + k * 0.048, z], s: [0.02, 0.028, 0.02], c: grad2(k % 2 ? wood : lighten(wood, 0.22), 0.08, 0.1) }, 9, 6);
  }
  // sand below in a heap, and above in a funnel
  h.turned([[0.074, 0.056], [0.084, 0.085], [0.06, 0.115], [0.014, 0.15], [0, 0.152]], { c: { y: [shade(sand, 0.12), lighten(sand, 0.2)] } }, 20, 3);
  h.turned([[0.004, 0.222], [0.03, 0.255], [0.078, 0.305], [0, 0.312]], { c: { y: [sand, lighten(sand, 0.26)] } }, 20, 3);
  bead(h, { at: [0.02, 0.137, 0.03], s: 0.013, c: '#FFFFFF' }, 6, 4);
  return {
    hard: h, thumb: { y: 0.22, zoom: 0.9 },
    dyn: () => {
      const g = new Geo(), o = new THREE.Group(), n = new Geo();
      g.turned([[0.03, 0.05], [0.088, 0.06], [0.102, 0.105], [0.07, 0.17], [0.016, 0.218], [0.07, 0.266], [0.102, 0.33], [0.088, 0.378], [0.03, 0.388]], { c: '#EFFBFF' }, 24, 3);
      for (const [y, l] of [[0.33, 0.045], [0.105, 0.045]] as const) g.capsule(0.007, l, { at: [-0.052, y, 0.08], rot: [0, 0, 0.15], c: '#FFFFFF' }, 6);
      for (let i = 0; i < 5; i++) n.ball(0.0055, { at: [0, i * 0.014, 0], c: lighten(sand, 0.2) }, 5);
      const fall = part(n, MAT.soft); o.add(fall.obj, part(g, glass()).obj);
      return { obj: o, update: (_dt, t) => { fall.obj.position.y = 0.152 + (1 - ((t * 1.6) % 1)) * 0.014; } };
    },
  };
}

/** Coral crown with pearls, resting on a tasselled cushion. c0 coral, c1 cushion. */
function crown(p: Params): Model {
  const c = colorP(p, 'c0', '#FF7F72'), cu = colorP(p, 'c1', '#8E7BEA'), h = new Geo(), s = new Geo(), Y = 0.155;
  // the cushion: plump, sunk in the middle, a cord and four tassels
  const q = new THREE.SphereGeometry(1, 22, 12), P = q.getAttribute('position') as THREE.BufferAttribute;
  const sq = (v: number): number => Math.sign(v) * Math.pow(Math.abs(v), 0.55);
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); P.setXYZ(i, sq(x) * 0.205, y * (0.075 + 0.02 * (Math.abs(sq(x) * sq(z)))), sq(z) * 0.205); }
  q.computeVertexNormals();
  s.add(q, { at: [0, 0.085, 0], c: grad2(cu, 0.2, 0.16) });
  for (const x of [-1, 1]) for (const z of [-1, 1]) { s.ball(0.02, { at: [x * 0.19, 0.075, z * 0.19], c: '#FFD75E' }, 8); s.cone(0.02, 0.05, { at: [x * 0.2, 0.04, z * 0.2], c: { y: ['#F2B84B', '#FFE58A'] } }, 8); }
  // the crown: a ring and branches with round tips, seven pearls
  h.ring(0.118, 0.021, { at: [0, Y + 0.012, 0], s: [1, 1.2, 1], c: grad2(c, 0.1, 0.12) }, 26, 8);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU, x = Math.sin(a), z = Math.cos(a), k = i % 2 ? 0.8 : 1.05;
    const at = (r: number, y: number, side = 0): [number, number, number] => [x * r + z * side, Y + y, z * r - x * side];
    h.taper([at(0.118, 0.01), at(0.122, 0.06 * k), at(0.13, 0.125 * k)], t => 0.017 - t * 0.004, { c: grad2(c, 0.06, 0.16) }, 7, 7);
    for (const m of [-1, 1]) { h.taper([at(0.121, 0.05 * k), at(0.126, 0.078 * k, m * 0.026), at(0.13, 0.104 * k, m * 0.03)], t => 0.012 - t * 0.003, { c: grad2(c, 0.02, 0.2) }, 6, 6); h.ball(0.0125, { at: at(0.13, 0.104 * k, m * 0.03), c: lighten(c, 0.35) }, 6); }
    h.ball(0.018, { at: at(0.131, 0.13 * k), c: { y: ['#EADFF2', '#FFFFFF'] } }, 9);
    bead(h, { at: at(0.14, 0.014), s: 0.013, c: i % 2 ? '#FFFFFF' : '#7FD8D2' }, 7, 5);
  }
  return { hard: h, soft: s, thumb: { y: 0.16, zoom: 0.85 } };
}

/** Sea lantern: a ship's lamp on a curly post, with a little moon-jelly of light inside. c0 brass, c1 light, c2 post. */
function seaLantern(p: Params): Model {
  const brass = colorP(p, 'c0', '#F2B84B'), light = colorP(p, 'c1', '#8CEBE0'), wood = colorP(p, 'c2', '#6F87B8'), h = new Geo(), X = 0.07, Y = 0.6;
  h.turned([[0.16, 0], [0.165, 0.03], [0.12, 0.065], [0.05, 0.09], [0.03, 0.13]], { at: [-0.05, 0, 0], c: grad2(wood, 0.18, 0.1) }, 22, 3);
  h.taper([[-0.05, 0.1, 0], [-0.075, 0.42, 0], [-0.07, 0.78, 0], [0.0, 0.9, 0], [X, 0.86, 0]], t => 0.024 - t * 0.008, { c: grad2(wood, 0.14, 0.14) }, 22, 9);
  for (let i = 0; i < 9; i++) h.ring(0.029, 0.009, { at: [-0.052 - i * 0.0026, 0.14 + i * 0.02, 0], rot: [0.12, 0, 0], c: '#E9C98F' }, 12, 5);
  starfish(h, [0.05, 0.05, 0.11], 0.045, '#FF9E8A', 0.4);
  h.hoop(0.026, 0.006, { at: [X, Y + 0.225, 0], c: brass }, 12, 5);
  h.turned([[0.115, Y + 0.115], [0.09, Y + 0.15], [0.04, Y + 0.17], [0.03, Y + 0.2], [0, Y + 0.205]], { at: [X, 0, 0], c: grad2(brass, 0.12, 0.18) }, 20, 3);
  h.cyl(0.105, 0.115, 0.045, { at: [X, Y - 0.125, 0], c: grad2(brass, 0.18, 0.1) }, 22);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.26; h.taper([[X + Math.sin(a) * 0.1, Y - 0.11, Math.cos(a) * 0.1], [X + Math.sin(a) * 0.128, Y, Math.cos(a) * 0.128], [X + Math.sin(a) * 0.1, Y + 0.115, Math.cos(a) * 0.1]], () => 0.007, { c: brass }, 8, 5); }
  return {
    hard: h, thumb: { y: 0.5 },
    dyn: () => {
      const g = new Geo(), gl = new Geo(), o = new THREE.Group();
      g.dome(0.055, { at: [0, 0, 0], s: [1, 0.9, 1], c: { y: [light, lighten(light, 0.6)] }, glow: 1 }, 14);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.taper([[Math.sin(a) * 0.034, 0.004, Math.cos(a) * 0.034], [Math.sin(a) * 0.026, -0.03, Math.cos(a) * 0.026], [Math.sin(a) * 0.036, -0.062, Math.cos(a) * 0.036]], t => 0.0085 - t * 0.004, { c: lighten(light, 0.4), glow: 1 }, 6, 5); }
      for (const x of [-1, 1]) bead(g, { at: [x * 0.017, 0.018, 0.05], s: [0.005, 0.0065, 0.004], c: INK }, 5, 4);
      gl.ball(0.118, { s: [1, 1.02, 1], c: lighten(light, 0.45), glow: 0.6 }, 18);
      const j = part(g, MAT.lit); o.add(j.obj, part(gl, glass()).obj); o.position.set(X, Y, 0);
      return { obj: o, update: (_dt, t) => { const k = Math.sin(t * 2); j.obj.position.y = 0.01 + Math.sin(t * 1.0) * 0.02; j.obj.scale.set(1 + k * 0.05, 1 - k * 0.07, 1 + k * 0.05); j.obj.rotation.y = Math.sin(t * 0.5) * 0.4; } };
    },
  };
}

/** The captain's own chest, open, brimming with treasure and with a warm light coming out of it. c0 gold, c1 gems. */
function openChest(p: Params): Model {
  const gold = colorP(p, 'c0', '#FFD75E'), gem = colorP(p, 'c1', '#F58AB0'), h = new Geo(), K = 0.82, kz = 0.66;
  h.merge(chestBox().hard!, { s: [1, K, K * 0.95], at: [0, 0, 0.01] });
  h.merge(chestLid().hard!, { s: [1, K * 0.95, kz * 0.8], at: [0, CHEST_HINGE.y * K, -0.2], rot: [-1.35, 0, 0] });
  const top = 0.3;
  // a heap of coins, a goblet, a string of pearls that falls over the edge, gems
  bead(h, { at: [0.02, top - 0.02, 0.01], s: [0.36, 0.11, 0.17], c: { y: [mix(gold, '#F29A3C', 0.4), lighten(gold, 0.2)] }, glow: 0.7 }, 18, 9);
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i / 26); h.cyl(0.042, 0.042, 0.014, { at: [Math.cos(a) * r * 0.34, top + 0.09 - r * r * 0.07, 0.01 + Math.sin(a) * r * 0.155], rot: [Math.sin(i * 1.7) * 0.7, 0, Math.cos(i * 2.3) * 0.7], c: i % 3 ? gold : lighten(gold, 0.45), glow: 0.6 }, 12); }
  h.turned([[0.045, 0], [0.04, 0.012], [0.012, 0.025], [0.012, 0.06], [0.045, 0.085], [0.055, 0.13], [0.046, 0.13], [0, 0.1]], { at: [-0.2, top + 0.045, -0.02], rot: [0, 0, 0.22], c: grad2('#F2B84B', 0.1, 0.4) }, 16, 3);
  for (let i = 0; i < 12; i++) { const t = i / 11; bead(h, { at: [0.12 + t * 0.12, top + 0.075 - Math.max(0, t - 0.45) * 0.32, 0.08 + Math.min(1, t * 1.9) * 0.165], s: 0.018, c: { y: ['#E8DDF0', '#FFFFFF'] } }, 8, 6); }
  for (const [x, z, c, r] of [[-0.05, 0.09, gem, 0.042], [0.28, -0.03, '#7FC9F2', 0.036], [0.07, -0.06, '#8FE0A8', 0.04]] as const) h.ball(r, { at: [x, top + 0.09, z], s: [1, 1.15, 1], c: { y: [c, lighten(c, 0.5)] }, glow: 0.4, flat: true }, 7);
  h.star(0.055, 0.03, { at: [-0.31, top + 0.06, 0.09], rot: [-0.5, 0.2, 0.2], c: lighten(gold, 0.3), glow: 0.7 });
  return {
    hard: h, thumb: { y: 0.3, zoom: 0.95 },
    dyn: () => {
      const g = new Geo(), o = new THREE.Group(), st = new Geo();
      // light that rises and fades: brightest at the brim
      const cone = (): THREE.BufferGeometry => new THREE.CylinderGeometry(1.15, 0.8, 0.5, 24, 1, true);
      const glowC = { fn: (_q: THREE.Vector3, _n: THREE.Vector3, t: number): THREE.Color => new THREE.Color('#FFD98A').multiplyScalar((1 - t) * (1 - t) * 0.07) };
      g.add(cone(), { s: [0.38, 1, 0.17], c: glowC }); g.add(flip(cone()), { s: [0.38, 1, 0.17], c: glowC });
      const ray = new THREE.Mesh(g.build(), rayMat()); ray.position.set(0, top + 0.3, 0.01); ray.castShadow = false; ray.renderOrder = 3;
      st.star(0.022, 0.01, { c: '#FFF1B0', glow: 1 });
      const sg = st.build(), stars = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(sg, MAT.lit); m.castShadow = false; o.add(m); return m; });
      o.add(ray);
      const update = (_dt: number, t: number): void => {
        ray.scale.setScalar(1 + Math.sin(t * 1.3) * 0.03);
        stars.forEach((m, i) => { const k = (t * 0.16 + i * 0.27) % 1; m.position.set(Math.sin(i * 2.2 + t * 0.4) * 0.28, top + 0.12 + k * 0.38, 0.04 + Math.cos(i * 1.7) * 0.08); m.rotation.set(0, t + i, 0); m.scale.setScalar(Math.sin(k * PI) * 1.2); });
      };
      update(0, 1);
      return { obj: o, update };
    },
  };
}
let rays: THREE.Material | null = null;
const rayMat = (): THREE.Material => (rays ??= flatMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));

defineModels({
  fu_cap_coin: coin, fu_cap_spyglass: spyglass, fu_cap_compass: compass, fu_cap_bottle: bottle, fu_cap_globe: worldGlobe,
  fu_cap_music: musicBox, fu_cap_hourglass: hourglass, fu_cap_crown: crown, fu_cap_lantern: seaLantern, fu_cap_chest: openChest,
});
