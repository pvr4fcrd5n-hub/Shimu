/**
 * Sea and shore props (Batch B): corals, sea rock, tide pool, beach hut, hammock, tiki lamp,
 * surfboard, the big scallop shell landmark and a little crab.
 */
import * as THREE from 'three';
import { Geo, type V3 } from '../../kit/geo';
import { roundWindow } from '../buildings';
import { defineModels, type Model, type Params } from '../types';
import {
  GOLD, INK, LAMP, LEAF, ROPE, SAND, TAU, WOOD, WOOD_D, WOOD_L, bead, blossom, colorP, grad, lbox, lighten, mix, pbox, shade, shine,
  starfish, twoSided,
} from './common';

const ROCK = '#8C88B8', AQUA = '#8FE3E6', STRAW = '#F2CF83';

/** Branching coral on a little rock, 0.9 tall. c0 = coral colour. */
function coralBranch(p: Params): Model {
  const c = colorP(p, 'c0', '#FF9E8A');
  const g = new Geo();
  bead(g, { at: [0, 0.05, 0], s: [0.26, 0.1, 0.22], c: { y: [shade(ROCK, 0.2), lighten(ROCK, 0.15)] } }, 7, 4);
  const cc = { y: [shade(c, 0.22), lighten(c, 0.2)] as [THREE.Color, THREE.Color] };
  const arms: V3[][] = [
    [[0, 0.08, 0], [0.02, 0.4, 0], [-0.02, 0.62, 0.02], [0.0, 0.88, 0.0]],
    [[0, 0.2, 0], [0.16, 0.34, 0.02], [0.24, 0.55, 0.0], [0.24, 0.72, 0.02]],
    [[0, 0.15, 0], [-0.15, 0.28, 0.0], [-0.24, 0.45, 0.04], [-0.26, 0.62, 0.02]],
    [[0.01, 0.4, 0], [0.1, 0.5, 0.1], [0.12, 0.62, 0.16]],
    [[-0.01, 0.48, 0], [-0.1, 0.6, -0.06], [-0.12, 0.74, -0.08]],
  ];
  arms.forEach((a, i) => {
    const r0 = i === 0 ? 0.065 : 0.05;
    g.taper(a, t => r0 * (1 - t * 0.35), { c: cc }, 6, 6, false);
    bead(g, { at: a[a.length - 1], s: r0 * 0.7, c: lighten(c, 0.25) }, 6, 4);
  });
  return { soft: g, radius: 0.3, thumb: { y: 0.45 } };
}

/** Fan coral: a lacy fan on a short stem. c0 = colour. Walk-through. */
function coralFan(p: Params): Model {
  const c = colorP(p, 'c0', '#C9B4F4');
  const g = new Geo();
  const sh = new THREE.Shape();
  const n = 9;
  sh.moveTo(0, 0);
  for (let i = 0; i <= n; i++) {
    const a = -1.05 + (2.1 * i) / n, r = 0.5 + 0.035 * Math.cos(i * 2.7);
    sh.lineTo(Math.sin(a) * r, 0.08 + Math.cos(a) * r);
  }
  sh.lineTo(0, 0);
  for (const [x, y, r] of [[-0.18, 0.3, 0.06], [0.05, 0.38, 0.065], [0.22, 0.26, 0.05], [-0.06, 0.18, 0.045], [0.14, 0.45, 0.04], [-0.24, 0.45, 0.045]]) {
    const h = new THREE.Path(); h.absarc(x, y, r, 0, TAU, true); sh.holes.push(h);
  }
  g.extrude(sh, 0.05, { at: [0, 0.12, 0], rot: [-0.25, 0, 0], c: { y: [shade(c, 0.2), lighten(c, 0.2)] }, sway: [0, 0.12] }, 0.015, 2);
  g.cyl(0.035, 0.05, 0.16, { at: [0, 0.08, 0], c: shade(c, 0.2) }, 6);
  bead(g, { at: [0, 0.03, 0], s: [0.14, 0.05, 0.1], c: ROCK }, 6, 3);
  return { soft: g, thumb: { y: 0.35 } };
}

/** Dark wet sea rock with barnacles and a tiny starfish. */
function seaRock(): Model {
  const g = new Geo(), s = new Geo();
  const R = '#6F6E9E';
  const rc = { y: [shade(R, 0.2), lighten(R, 0.28)] as [THREE.Color, THREE.Color] };
  g.ball(0.55, { at: [0, 0.22, 0], s: [1, 0.72, 0.85], c: rc }, 12);
  g.ball(0.34, { at: [0.42, 0.14, 0.2], s: [1, 0.75, 0.9], c: rc }, 9);
  g.ball(0.26, { at: [-0.45, 0.1, 0.22], s: [1, 0.7, 1], c: rc }, 8);
  // wet shine streak
  bead(g, { at: [-0.12, 0.6, 0.22], rot: [0.6, 0, 0.3], s: [0.16, 0.02, 0.06], c: lighten(R, 0.5) }, 6, 3);
  for (const [x, y, z] of [[0.16, 0.5, 0.33], [0.26, 0.42, 0.38], [0.08, 0.38, 0.45], [0.52, 0.28, 0.42], [-0.3, 0.35, 0.37]] as V3[]) {
    const n = new THREE.Vector3(x, y - 0.1, z).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
    g.cyl(0.025, 0.05, 0.05, { at: [x, y, z], q, c: '#EDE3F2' }, 6);
  }
  starfish(s, [-0.26, 0.48, 0.28], 0.1, '#FFB37A', 0.6);
  bead(s, { at: [0.02, 0.62, -0.05], s: [0.16, 0.035, 0.12], c: '#5DB97A' }, 6, 3);
  return { hard: g, soft: s, radius: 0.6, thumb: { y: 0.3 } };
}

/** Tide pool: ring of stones 1.6 wide, glowing water, a starfish and a shell. Walk-through. */
function tidePool(): Model {
  const g = new Geo(), s = new Geo();
  g.disc(0.74, { at: [0, 0.005, 0], c: '#E8C98E' }, 14);
  g.disc(0.66, { at: [0, 0.05, 0], c: { fn: (q: THREE.Vector3) => mix('#5FC7D8', AQUA, Math.min(1, Math.hypot(q.x, q.z) / 0.66)) }, glow: 0.25 }, 16);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU, r = 0.7 + (i % 3) * 0.03, sz = 0.11 + ((i * 5) % 3) * 0.025;
    bead(g, { at: [Math.sin(a) * r, sz * 0.45, Math.cos(a) * r], rot: [0, a, 0], s: [sz * 1.3, sz * 0.85, sz], c: { y: [shade(ROCK, 0.18), lighten(ROCK, 0.3)] } }, 7, 5);
  }
  starfish(s, [0.15, 0.06, 0.12], 0.13, '#FF9E8A', 0.4);
  // a spiral shell on a stone
  s.ball(0.06, { at: [-0.55, 0.22, 0.42], s: [1, 0.85, 1], c: { y: ['#F7C9D8', '#FFF0F4'] } }, 8);
  s.cone(0.05, 0.08, { at: [-0.55, 0.29, 0.42], c: '#FFE3EC' }, 7);
  bead(s, { at: [-0.1, 0.07, -0.25], s: [0.06, 0.02, 0.04], c: '#B6ECC4' }, 6, 3);
  return { hard: g, soft: s, thumb: { y: 0.05 } };
}

/** Beach hut, 2.8 wide: thatched hip roof, striped curtain door, round glowing window. c0 = curtain stripe. */
function beachHut(p: Params): Model {
  const c = colorP(p, 'c0', '#6FD3D8');
  const g = new Geo(), s = new Geo();
  const W = 2.3, D = 1.9, Hw = 1.55, y0 = 0.3;
  // stilts and deck
  for (const [x, z] of [[-1.05, -0.85], [1.05, -0.85], [-1.05, 1.25], [1.05, 1.25]]) g.cyl(0.08, 0.09, 0.32, { at: [x, 0.16, z], c: WOOD_D }, 6);
  lbox(g, 2.5, 0.1, 2.4, { at: [0, y0 - 0.03, 0.22], c: grad(WOOD_L, 0.14) }, 0.03);
  for (let i = 0; i < 5; i++) pbox(g, 2.48, 0.012, 0.02, { at: [0, y0 + 0.022, -0.7 + i * 0.46], c: shade(WOOD_L, 0.2) });
  // walls: vertical planks in two tones
  lbox(g, W, Hw, D, { at: [0, y0 + Hw / 2, -0.2], c: grad('#F6E7C8', 0.14) }, 0.06);
  for (let i = 0; i < 7; i++) { const x = -W / 2 + 0.16 + i * ((W - 0.32) / 6); if (Math.abs(x) > 0.45) pbox(g, 0.025, Hw - 0.1, 0.02, { at: [x, y0 + Hw / 2, D / 2 - 0.2 + 0.01], c: shade('#F6E7C8', 0.16) }); }
  // door frame and striped curtain
  lbox(g, 0.9, 1.25, 0.08, { at: [0, y0 + 0.62, D / 2 - 0.17], c: WOOD }, 0.03);
  for (let i = 0; i < 5; i++) {
    const cc = i % 2 ? '#FFFFFF' : c;
    pbox(s, 0.14, 1.1, 0.03, { at: [-0.28 + i * 0.14, y0 + 0.6, D / 2 - 0.11], rot: [0, 0, (i - 2) * 0.015], c: { y: [shade(cc, 0.15), cc] }, sway: [0.12, 0] });
  }
  g.cyl(0.025, 0.025, 0.86, { at: [0, y0 + 1.17, D / 2 - 0.09], rot: [0, 0, Math.PI / 2], c: WOOD_D }, 5);
  // round windows on the front and sides
  roundWindow(g, 0.24, [0.78, y0 + 0.95, D / 2 - 0.17]);
  roundWindow(g, 0.24, [W / 2 + 0.01, y0 + 0.9, -0.2], Math.PI / 2);
  roundWindow(g, 0.24, [-W / 2 - 0.01, y0 + 0.9, -0.2], -Math.PI / 2);
  // thatched hip roof: three stacked layers with fringe
  const rt = y0 + Hw - 0.05;
  const layer = (w: number, d: number, h: number, y: number, k: number): void => {
    s.add(new THREE.CylinderGeometry(0.05, 1, h, 4, 1, false, Math.PI / 4), { at: [0, y + h / 2, -0.2], s: [w / Math.SQRT2, 1, d / Math.SQRT2], c: { y: [shade(STRAW, 0.18 - k * 0.04), lighten(STRAW, 0.1 + k * 0.05)] } });
  };
  layer(3.1, 2.7, 0.55, rt, 0);
  layer(2.4, 2.1, 0.6, rt + 0.35, 1);
  layer(1.5, 1.3, 0.6, rt + 0.75, 2);
  // fringe tufts along the lower edge
  for (let i = 0; i < 9; i++) {
    const x = -1.4 + i * 0.35;
    s.cone(0.12, 0.2, { at: [x, rt - 0.02, -0.2 + 1.35], rot: [Math.PI, 0, 0], s: [1, 1, 0.5], c: shade(STRAW, 0.12), sway: [0.06, 0] }, 4);
  }
  s.ball(0.12, { at: [0, rt + 1.38, -0.2], c: '#FF9E8A' }, 8);
  // flower pot and a little lamp
  g.cyl(0.14, 0.11, 0.2, { at: [-0.9, y0 + 0.1, 1.15], c: grad('#E8A08A', 0.12) }, 8);
  bead(s, { at: [-0.9, y0 + 0.28, 1.15], s: [0.17, 0.13, 0.17], c: { y: [shade(LEAF, 0.2), lighten(LEAF, 0.1)] } }, 8, 5);
  blossom(s, [-0.88, y0 + 0.4, 1.2], '#FF9CC0', 0.08);
  blossom(s, [-0.98, y0 + 0.36, 1.12], '#FFE27A', 0.06);
  g.ball(0.1, { at: [-0.62, y0 + 1.25, D / 2 - 0.08], s: [1, 1.15, 1], c: LAMP, glow: 1.3 }, 8);
  g.cyl(0.06, 0.1, 0.06, { at: [-0.62, y0 + 1.38, D / 2 - 0.08], c: WOOD_D }, 8);
  return { hard: g, soft: s, radius: 1.7, thumb: { y: 1.4 } };
}

/** Striped hammock between two posts 2.6 apart. c0 = stripe. */
function hammock(p: Params): Model {
  const c = colorP(p, 'c0', '#FF9CC0');
  const g = new Geo(), s = new Geo();
  for (const k of [-1, 1]) {
    g.cyl(0.09, 0.11, 1.6, { at: [k * 1.3, 0.8, 0], c: grad(WOOD, 0.18) }, 7);
    g.cyl(0.11, 0.09, 0.08, { at: [k * 1.3, 1.62, 0], c: WOOD_L }, 7);
    g.cyl(0.14, 0.16, 0.08, { at: [k * 1.3, 0.04, 0], c: shade(SAND, 0.2) }, 7);
    g.ring(0.1, 0.025, { at: [k * 1.3, 1.3, 0], c: ROPE }, 7, 3);
    for (const z of [-0.18, 0, 0.18]) s.tube([[k * 1.3, 1.3, 0], [k * 1.12, 1.18, z * 0.5], [k * 0.95, 1.06, z]], 0.012, { c: ROPE }, 4, 3);
  }
  // sagging cloth: a grid along x, curled up at the sides
  const nx = 16, nz = 5, X = 0.95, Z = 0.36;
  const cloth = (): THREE.BufferGeometry => {
    const pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
      const u = -1 + (2 * i) / nx, v = -1 + (2 * j) / nz;
      const w = Z * (0.55 + 0.45 * Math.sqrt(Math.max(0, 1 - u * u)));
      pos.push(u * X, 1.06 - 0.5 * (1 - u * u) + 0.16 * v * v * (1 - u * u), v * w);
    }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const a = i * (nz + 1) + j, b = a + nz + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    const h = new THREE.BufferGeometry();
    h.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); h.setIndex(idx); h.computeVertexNormals();
    return h;
  };
  const stripe = (q: THREE.Vector3): THREE.Color => {
    const k = Math.floor((q.x / X + 1) * 3.5);
    return k % 2 ? new THREE.Color().set('#FFFFFF').lerp(new THREE.Color().set(c), 0.05) : lighten(c, 0.05);
  };
  twoSided(s, cloth, { c: { fn: stripe }, sway: 0.06 }, { fn: (q: THREE.Vector3) => shade(stripe(q), 0.18) });
  // pillow
  bead(s, { at: [-0.7, 0.74, 0], rot: [0, 0, 0.5], s: [0.14, 0.07, 0.2], c: '#FFE27A', sway: 0.06 }, 8, 5);
  return { hard: g, soft: s, colliders: [[-1.3, 0, 0.14], [1.3, 0, 0.14]], thumb: { y: 0.9 } };
}

/** Bamboo tiki lamp, 1.5 tall, with a glowing globe (no flames). */
function tikiLamp(): Model {
  const g = new Geo();
  const B = '#C9D67A';
  g.cyl(0.045, 0.055, 1.25, { at: [0, 0.62, 0], c: { y: [shade(B, 0.2), lighten(B, 0.1)] } }, 6);
  for (const y of [0.3, 0.65, 1.0]) g.cyl(0.06, 0.06, 0.04, { at: [0, y, 0], c: shade(B, 0.12) }, 6);
  g.cyl(0.12, 0.06, 0.14, { at: [0, 1.28, 0], c: grad(STRAW, 0.18) }, 8);
  g.ring(0.115, 0.02, { at: [0, 1.31, 0], c: ROPE }, 8, 3);
  g.ball(0.12, { at: [0, 1.4, 0], c: { y: ['#FFD08A', LAMP] }, glow: 1.3 }, 10);
  g.cyl(0.04, 0.05, 0.04, { at: [0, 0.02, 0], c: shade(SAND, 0.2) }, 6);
  return { hard: g, radius: 0.12, thumb: { y: 0.8 } };
}

/** Upright surfboard stuck in the sand, 1.7 tall. c0 = board, c1 = stripe. */
function surfboard(p: Params): Model {
  const c = colorP(p, 'c0', '#A8DDF5'), st = colorP(p, 'c1', '#FFFFFF');
  const g = new Geo();
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  sh.bezierCurveTo(0.2, 0.0, 0.25, 0.5, 0.24, 0.9);
  sh.bezierCurveTo(0.22, 1.4, 0.08, 1.75, 0, 1.82);
  sh.bezierCurveTo(-0.08, 1.75, -0.22, 1.4, -0.24, 0.9);
  sh.bezierCurveTo(-0.25, 0.5, -0.2, 0.0, 0, 0);
  const b = new Geo();
  b.extrude(sh, 0.08, { c: { y: [shade(c, 0.16), lighten(c, 0.15)] } }, 0.03, 5);
  b.extrude([[-0.245, 0.75], [0.245, 0.75], [0.245, 0.88], [-0.245, 0.88]], 0.085, { c: st }, 0, 1);
  b.extrude([[-0.23, 0.95], [0.23, 0.95], [0.23, 1.0], [-0.23, 1.0]], 0.085, { c: lighten(c, 0.5) }, 0, 1);
  b.star(0.07, 0.02, { at: [0, 1.3, 0.045], c: '#FFE27A' });
  b.extrude([[0, 0.12], [0.0, 0.45], [0.02, 0.45], [0.02, 0.12]].map(([x, y]) => [x, y] as [number, number]), 0.03, { at: [0, 0, -0.05], c: shade(c, 0.1) }, 0.008, 1);
  g.merge(b, { at: [0, -0.1, 0], rot: [-0.1, 0.25, 0.08] });
  bead(g, { at: [0, 0.02, 0.02], s: [0.3, 0.07, 0.24], c: { y: [shade(SAND, 0.15), SAND] } }, 8, 4);
  return { soft: g, radius: 0.2, thumb: { y: 0.85 } };
}

/** Landmark: a huge upright scallop shell, 3.6 tall, with a glowing pearl on a cushion in front. */
function shellBig(p: Params): Model {
  const pc = colorP(p, 'c0', '#FFC9DC');
  const g = new Geo(), s = new Geo();
  const nA = 30, nR = 9, ribs = 9, R = 2.75, A = 1.05, hinge = 0.7;
  const fan = (cup: number, lean: number): THREE.BufferGeometry => {
    const pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= nA; i++) for (let j = 0; j <= nR; j++) {
      const a = -A + (2 * A * i) / nA, r = 0.12 + (0.88 * j) / nR;
      const bump = Math.pow(Math.abs(Math.cos((a / A) * ribs * Math.PI / 2)), 0.6);
      const rr = R * r * (1 + 0.05 * bump * r);
      const z = -cup * r * r + 0.16 * bump * r;
      pos.push(Math.sin(a) * rr, Math.cos(a) * rr * (1 - lean) , z + Math.cos(a) * rr * lean);
    }
    for (let i = 0; i < nA; i++) for (let j = 0; j < nR; j++) {
      const a = i * (nR + 1) + j, b = a + nR + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const h = new THREE.BufferGeometry();
    h.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); h.setIndex(idx); h.computeVertexNormals();
    return h;
  };
  const groove = (q: THREE.Vector3): number => 1 - Math.abs(Math.cos((Math.atan2(q.x, q.y) / A) * ribs * Math.PI / 2));
  const pearly = (q: THREE.Vector3): THREE.Color => {
    const r = Math.min(1, Math.hypot(q.x, q.y) / R);
    const c = mix(mix('#FFF4F8', pc, r), '#D9CCFF', 0.25 * Math.max(0, Math.sin(Math.atan2(q.x, q.y) * 3)) * r);
    return mix(c, shade(pc, 0.3), groove(q) * 0.45 * r);
  };
  const outer = (q: THREE.Vector3): THREE.Color => mix(mix(shade(pc, 0.2), lighten(pc, 0.2), Math.min(1, Math.hypot(q.x, q.y) / R)), shade(pc, 0.35), groove(q) * 0.4);
  // upper valve standing up (inside faces +z)
  twoSided(g, () => fan(0.75, 0.1), { at: [0, hinge, -0.35], rot: [-0.12, 0, 0], s: [0.95, 1.13, 1], c: { fn: pearly } }, { fn: outer });
  // lower valve lying as a dish in front
  twoSided(g, () => fan(-0.3, 0), { at: [0, 0.38, -0.25], rot: [Math.PI / 2 - 0.08, 0, 0], s: [0.72, 0.62, 0.5], c: { fn: outer } }, { fn: pearly });
  // hinge ears and a sand mound
  for (const k of [-1, 1]) bead(g, { at: [k * 0.32, hinge - 0.08, -0.32], rot: [0, 0, k * 0.5], s: [0.3, 0.2, 0.18], c: grad(pc, 0.2) }, 8, 5);
  g.turned([[1.6, 0], [1.4, 0.18], [0.8, 0.3], [0, 0.32]], { c: { y: [shade(SAND, 0.15), SAND] } }, 16, 2);
  // cushion and pearl
  s.ball(0.42, { at: [0, 0.56, 0.55], s: [1, 0.42, 1], c: { y: [shade('#C9B4F4', 0.15), lighten('#C9B4F4', 0.15)] } }, 12);
  for (const [x, z] of [[-0.36, 0.2], [0.36, 0.2], [-0.36, 0.9], [0.36, 0.9]]) bead(s, { at: [x, 0.58, z], s: 0.07, c: GOLD }, 6, 4);
  s.ball(0.3, { at: [0, 0.94, 0.55], c: { y: ['#F2E6FF', '#FFFFFF'] }, glow: 0.8 }, 16);
  shine(s, [-0.1, 1.06, 0.8], 0.06);
  // little starfish and shells at the foot
  starfish(s, [1.05, 0.22, 0.75], 0.18, '#FF9E8A', 0.4);
  starfish(s, [-1.15, 0.18, 0.55], 0.14, '#FFE27A', 1.0);
  return { hard: g, soft: s, radius: 1.6, thumb: { y: 1.6 } };
}

/** Little crab, 0.35 wide, dot eyes on stalks, raised claws. c0 = shell. Walk-through. */
function crabDeco(p: Params): Model {
  const c = colorP(p, 'c0', '#FF8F7A');
  const g = new Geo();
  const cc = { y: [shade(c, 0.2), lighten(c, 0.18)] as [THREE.Color, THREE.Color] };
  g.ball(0.12, { at: [0, 0.08, 0], s: [1.15, 0.6, 0.85], c: cc }, 12);
  for (const k of [-1, 1]) {
    // stubby legs
    for (let i = 0; i < 3; i++) bead(g, { at: [k * 0.13, 0.03, -0.05 + i * 0.045], rot: [0, 0, k * 0.5], s: [0.045, 0.018, 0.018], c: shade(c, 0.1) }, 5, 3);
    // claw arm + pincer
    g.cyl(0.018, 0.022, 0.08, { at: [k * 0.14, 0.11, 0.06], rot: [0.3, 0, -k * 0.9], c: c }, 5);
    g.ball(0.05, { at: [k * 0.19, 0.16, 0.09], s: [1, 0.8, 0.8], c: cc }, 8);
    bead(g, { at: [k * 0.21, 0.205, 0.1], rot: [0, 0, -k * 0.5], s: [0.022, 0.035, 0.02], c: lighten(c, 0.1) }, 5, 3);
    // eye stalks
    g.cyl(0.012, 0.014, 0.08, { at: [k * 0.04, 0.16, 0.05], c: c }, 5);
    g.ball(0.026, { at: [k * 0.04, 0.205, 0.055], c: '#FFFFFF' }, 7);
    g.ball(0.015, { at: [k * 0.04, 0.208, 0.075], c: INK }, 5);
    bead(g, { at: [k * 0.075, 0.1, 0.095], s: [0.016, 0.01, 0.006], c: '#FFB3C8' }, 5, 3);
  }
  g.tube([[-0.03, 0.085, 0.1], [0, 0.075, 0.104], [0.03, 0.085, 0.1]], 0.006, { c: INK }, 4, 3);
  return { soft: g, thumb: { y: 0.1 } };
}

defineModels({
  coral_branch: coralBranch, coral_fan: coralFan, sea_rock: seaRock, tide_pool: tidePool, beach_hut: beachHut,
  hammock, tiki_lamp: tikiLamp, surfboard, shell_big: shellBig, crab_deco: crabDeco,
});
