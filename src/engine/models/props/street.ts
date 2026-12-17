/**
 * Village street furniture: bench, lamp post, signpost, mailbox, planter, fence, arch, café table,
 * crates, mannequin, rope post, windsock. Fronts face +z; `hard` = wood/stone/metal, `soft` = cloth,
 * leaves, fruit.
 */
import * as THREE from 'three';
import { Geo, roundedPoly } from '../../kit/geo';
import { defineModels, type Model, type Params } from '../types';
import {
  CREAM, GOLD, LEAF, ROPE, STONE, TAU, WOOD, WOOD_D, WOOD_L, bead, blossom, bush, colorP, grad, grad2,
  lantern, lbox, lighten, pbox, shade, shine, twoSided, wedge,
} from './common';

const V2 = (x: number, y: number): THREE.Vector2 => new THREE.Vector2(x, y);

/** Park bench, 1.5 wide, seat at 0.32. c0 = painted frame. */
function bench(p: Params): Model {
  const fr = colorP(p, 'c0', '#7CC8A0');
  const g = new Geo();
  const seat = lighten(WOOD, 0.12);
  lbox(g, 1.5, 0.08, 0.36, { at: [0, 0.32, 0], c: grad(seat, 0.12) }, 0.03);
  pbox(g, 1.44, 0.012, 0.025, { at: [0, 0.362, 0], c: shade(seat, 0.18) });
  // backrest: one chunky board leaning back
  lbox(g, 1.46, 0.22, 0.07, { at: [0, 0.62, -0.2], rot: [-0.16, 0, 0], c: grad(seat, 0.1) }, 0.03);
  pbox(g, 1.4, 0.012, 0.02, { at: [0, 0.62, -0.16], rot: [-0.16, 0, 0], c: shade(seat, 0.18) });
  // painted frame: chunky side slabs, back posts and armrests
  for (const s of [-1, 1]) {
    const x = s * 0.6;
    lbox(g, 0.09, 0.3, 0.38, { at: [x, 0.15, 0], c: grad(fr, 0.2) }, 0.03);
    pbox(g, 0.07, 0.5, 0.07, { at: [x, 0.55, -0.18], rot: [-0.16, 0, 0], c: grad(fr, 0.12) });
    pbox(g, 0.09, 0.05, 0.38, { at: [s * 0.7, 0.5, -0.02], c: lighten(fr, 0.12) });
    pbox(g, 0.05, 0.16, 0.05, { at: [s * 0.7, 0.41, 0.14], c: fr });
  }
  return { hard: g, colliders: [[-0.5, 0, 0.32], [0, 0, 0.32], [0.5, 0, 0.32]], thumb: { y: 0.35 } };
}

/** Street lamp, 2.6 tall, curved arm, round glowing lantern. c0 = paint. */
function lampPost(p: Params): Model {
  const c = colorP(p, 'c0', '#7D8BD0');
  const g = new Geo();
  g.cyl(0.15, 0.2, 0.22, { at: [0, 0.11, 0], c: grad(c, 0.2) }, 10);
  g.cyl(0.11, 0.14, 0.1, { at: [0, 0.27, 0], c: lighten(c, 0.15) }, 10);
  g.cyl(0.055, 0.07, 2.1, { at: [0, 1.35, 0], c: { y: [shade(c, 0.12), lighten(c, 0.1)] } }, 8);
  g.cyl(0.075, 0.075, 0.05, { at: [0, 1.0, 0], c: GOLD }, 8);
  g.ball(0.09, { at: [0, 2.42, 0], c: lighten(c, 0.12) }, 8);
  g.tube([[0, 2.36, 0], [0.08, 2.56, 0], [0.32, 2.58, 0], [0.46, 2.48, 0], [0.5, 2.36, 0]], 0.04, { c }, 8, 5);
  g.ball(0.05, { at: [-0.01, 2.53, 0], c: GOLD }, 6);
  lantern(g, [0.5, 2.12, 0], 0.17, 1.4, c);
  return { hard: g, radius: 0.16, thumb: { y: 1.4 } };
}

/** Signpost with two arrow boards (left / right) carrying a star and a heart, no text. */
function signpost(p: Params): Model {
  const a = colorP(p, 'c0', '#FF9CC0'), b = colorP(p, 'c1', '#A8DDF5');
  const g = new Geo();
  g.cyl(0.07, 0.08, 1.42, { at: [0, 0.71, 0], c: grad(WOOD, 0.16) }, 8);
  g.cone(0.1, 0.12, { at: [0, 1.48, 0], c: WOOD_D }, 8);
  g.ball(0.05, { at: [0, 1.55, 0], c: GOLD }, 6);
  g.cyl(0.12, 0.13, 0.08, { at: [0, 0.04, 0], c: grad(STONE, 0.2) }, 8);
  const arrow = (dir: number): THREE.Shape => roundedPoly(
    [V2(-0.12 * dir, -0.13), V2(0.42 * dir, -0.13), V2(0.58 * dir, 0), V2(0.42 * dir, 0.13), V2(-0.12 * dir, 0.13)].map(v => (dir < 0 ? V2(v.x, -v.y) : v)), 0.05);
  // left board (star), right board (heart)
  g.extrude(arrow(-1), 0.07, { at: [0, 1.18, 0.07], rot: [0, 0.12, 0.04], c: grad(a, 0.16) }, 0.025, 2);
  g.extrude(arrow(1), 0.07, { at: [0, 0.86, 0.07], rot: [0, -0.12, -0.04], c: grad(b, 0.16) }, 0.025, 2);
  g.star(0.085, 0.035, { at: [-0.3, 1.19, 0.14], rot: [0, 0.12, 0.04], c: GOLD }, 5, 0.5, 0.25);
  g.heart(0.16, 0.035, { at: [0.3, 0.86, 0.14], rot: [0, -0.12, -0.04], c: '#FFFFFF' });
  for (const [x, y] of [[-0.02, 1.18], [0.02, 0.86]]) g.ball(0.025, { at: [x, y, 0.12], c: WOOD_D }, 5);
  return { hard: g, radius: 0.14, thumb: { y: 0.9 } };
}

/** Chunky mailbox on a post, flag up, heart emblem. c0 = body. */
function mailbox(p: Params): Model {
  const c = colorP(p, 'c0', '#F58F86');
  const g = new Geo();
  g.cyl(0.13, 0.15, 0.08, { at: [0, 0.04, 0], c: grad(STONE, 0.2) }, 8);
  lbox(g, 0.13, 0.82, 0.13, { at: [0, 0.45, 0], c: grad(WOOD, 0.16) }, 0.03);
  lbox(g, 0.3, 0.06, 0.42, { at: [0, 0.86, 0], c: WOOD_D }, 0.025);
  const arch = (w: number, h: number): THREE.Shape => {
    const r = w / 2, s = new THREE.Shape();
    s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, Math.PI, false); s.lineTo(-r, 0);
    return s;
  };
  // body: arch profile extruded along z
  g.extrude(arch(0.42, 0.38), 0.58, { at: [0, 0.88, 0], c: grad2(c, 0.18, 0.1) }, 0.04, 8);
  g.extrude(arch(0.34, 0.31), 0.04, { at: [0, 0.915, 0.3], c: lighten(c, 0.22) }, 0.012, 8);
  g.heart(0.15, 0.04, { at: [0, 1.06, 0.33], c: '#FFFFFF' });
  g.ball(0.025, { at: [0, 0.95, 0.335], c: GOLD }, 6);
  // flag (up) on the right side
  g.cyl(0.022, 0.022, 0.42, { at: [0.235, 1.1, -0.05], c: WOOD_D }, 6);
  lbox(g, 0.04, 0.12, 0.2, { at: [0.235, 1.25, 0.04], c: grad('#FFD25E', 0.12) }, 0.018);
  g.ball(0.03, { at: [0.235, 0.92, -0.05], c: GOLD }, 6);
  return { hard: g, radius: 0.3, thumb: { y: 0.8 } };
}

/** Round stone planter, 0.9 wide, with a flowering bush. c0 = flowers. */
function planter(p: Params): Model {
  const f = colorP(p, 'c0', '#FF9CC0');
  const g = new Geo(), s = new Geo();
  g.lathe([[0.32, 0], [0.42, 0.04], [0.45, 0.2], [0.46, 0.34], [0.43, 0.4], [0.36, 0.38]], { c: grad(STONE, 0.24) }, 12);
  g.disc(0.38, { at: [0, 0.36, 0], c: '#9A6B4F' }, 12);
  bush(s, [0, 0.3, 0], 0.32, LEAF, f, 7, 0.4);
  return { hard: g, soft: s, radius: 0.45, thumb: { y: 0.45 } };
}

/** One fence segment, 1.6 long on x, 0.45 tall, rounded pickets. c0 = paint. */
function fenceLow(p: Params): Model {
  const c = colorP(p, 'c0', CREAM);
  const g = new Geo();
  const pk = new THREE.Shape();
  pk.moveTo(-0.07, 0); pk.lineTo(0.07, 0); pk.lineTo(0.07, 0.36); pk.absarc(0, 0.36, 0.07, 0, Math.PI, false); pk.lineTo(-0.07, 0);
  for (let i = 0; i < 5; i++) {
    const x = -0.64 + i * 0.32;
    g.extrude(pk, 0.05, { at: [x, 0, 0], c: { y: [shade(c, 0.2), c] } }, 0.015, 3);
  }
  for (const y of [0.14, 0.3]) pbox(g, 1.64, 0.06, 0.05, { at: [0, y, -0.05], c: grad(WOOD_L, 0.18) });
  return { hard: g, colliders: [[-0.6, 0, 0.2], [-0.2, 0, 0.2], [0.2, 0, 0.2], [0.6, 0, 0.2]], thumb: { y: 0.25 } };
}

/** Walk-under wooden arch: posts at x = ±1.4, 2.7 tall, a hook under the beam, flowering vines. */
function archPost(p: Params): Model {
  const f = colorP(p, 'c0', '#FF9CC0');
  const g = new Geo(), s = new Geo();
  for (const sx of [-1, 1]) {
    const x = sx * 1.4;
    g.cyl(0.2, 0.22, 0.14, { at: [x, 0.07, 0], c: grad(STONE, 0.2) }, 7, true);
    lbox(g, 0.24, 2.5, 0.24, { at: [x, 1.32, 0], c: grad(WOOD, 0.18) }, 0.034);
    pbox(g, 0.28, 0.08, 0.28, { at: [x, 0.3, 0], c: WOOD_D });
    pbox(g, 0.1, 0.5, 0.12, { at: [x - sx * 0.2, 2.34, 0], rot: [0, 0, sx * 0.78], c: grad(WOOD, 0.1) });
  }
  // beam: gently arched round log with rounded ends
  g.tube([[-1.72, 2.56, 0], [-0.8, 2.65, 0], [0, 2.68, 0], [0.8, 2.65, 0], [1.72, 2.56, 0]], 0.13, { c: grad(WOOD_L, 0.14) }, 12, 6);
  for (const sx of [-1, 1]) g.ball(0.13, { at: [sx * 1.72, 2.56, 0], c: WOOD_L }, 6);
  // hook under the middle
  g.cyl(0.03, 0.03, 0.16, { at: [0, 2.48, 0.02], c: '#9E86C9' }, 5);
  g.hoop(0.08, 0.03, { at: [0, 2.32, 0.02], rot: [0, 0, Math.PI * 0.5], c: '#9E86C9' }, 10, 5, Math.PI * 1.5);
  g.ball(0.035, { at: [0.08, 2.32, 0.02], c: '#9E86C9' }, 5);
  // a vine winds up each post and along the beam, with leaves and flowers
  for (const sx of [-1, 1]) {
    const path: [number, number, number][] = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6, a = t * TAU * 1.25 + (sx > 0 ? 1.2 : 0.2);
      path.push([sx * 1.4 + Math.sin(a) * 0.16, 0.3 + t * 2.25, Math.cos(a) * 0.16]);
    }
    path.push([sx * 1.1, 2.76, 0.1], [sx * 0.6, 2.8, 0.1]);
    s.tube(path, 0.035, { c: '#5DB97A', sway: 0.04 }, 12, 4);
    for (let i = 2; i < path.length; i++) {
      const [x, y, z] = path[i];
      const out = Math.atan2(x - sx * 1.4, z);
      bead(s, { at: [x + Math.sin(out) * 0.08, y + 0.04, z + Math.cos(out) * 0.08 + 0.03], rot: [0.5, out, 0], s: [0.1, 0.045, 0.14], c: { y: [shade(LEAF, 0.22), lighten(LEAF, 0.15)] }, sway: 0.1 }, 5, 4);
    }
    blossom(s, [sx * 1.25, 2.82, 0.12], sx > 0 ? '#FFE27A' : f, 0.12, 0.08);
    blossom(s, [sx * 0.75, 2.86, 0.1], f, 0.1, 0.08);
  }
  return { hard: g, soft: s, colliders: [[-1.4, 0, 0.14], [1.4, 0, 0.14]], thumb: { y: 1.4 } };
}

/** Café table with a striped parasol and two stools. c0 = parasol stripe. */
function cafeTable(p: Params): Model {
  const c = colorP(p, 'c0', '#FF9E8A');
  const g = new Geo(), s = new Geo();
  // table
  g.cyl(0.42, 0.42, 0.06, { at: [0, 0.48, 0], c: grad(CREAM, 0.12) }, 16);
  g.ring(0.42, 0.025, { at: [0, 0.48, 0], c: WOOD_L }, 16, 4);
  g.cyl(0.045, 0.06, 0.45, { at: [0, 0.24, 0], c: WOOD_D }, 8);
  g.cyl(0.2, 0.24, 0.05, { at: [0, 0.025, 0], c: grad(WOOD_D, 0.1) }, 10);
  // parasol
  g.cyl(0.03, 0.03, 1.55, { at: [0, 1.25, 0], c: WOOD_D }, 6);
  const n = 8, R = 0.85, H = 0.36, y0 = 1.72;
  for (let i = 0; i < n; i++) {
    const cc = i % 2 ? '#FFFFFF' : c;
    wedge(s, 0.02, R, H, (i / n) * TAU, TAU / n, { at: [0, y0 + H / 2, 0], c: { y: [shade(cc, 0.12), lighten(cc, 0.1)] }, sway: 0.04 }, 3);
    const a = ((i + 0.5) / n) * TAU;
    bead(s, { at: [Math.sin(a) * R * 0.96, y0 - 0.01, Math.cos(a) * R * 0.96], rot: [0, a, 0], s: [0.17, 0.06, 0.04], c: cc, sway: 0.04 }, 6, 4);
  }
  s.ball(0.05, { at: [0, y0 + H + 0.02, 0], c: GOLD }, 6);
  // two stools
  for (const [x, z, cu] of [[-0.62, 0.32, '#FFE27A'], [0.62, 0.32, '#B6ECC4']] as [number, number, string][]) {
    g.cyl(0.035, 0.05, 0.26, { at: [x, 0.13, z], c: WOOD_D }, 6);
    g.cyl(0.17, 0.17, 0.05, { at: [x, 0.27, z], c: grad(WOOD, 0.1) }, 10);
    s.cyl(0.16, 0.17, 0.06, { at: [x, 0.32, z], c: grad2(cu, 0.1, 0.15) }, 10);
  }
  // a cup and a little plate
  g.cyl(0.05, 0.04, 0.07, { at: [0.15, 0.545, 0.1], c: '#FFFFFF' }, 8);
  g.cyl(0.09, 0.08, 0.015, { at: [-0.15, 0.52, 0.08], c: '#FFFFFF' }, 10);
  s.ball(0.05, { at: [-0.15, 0.55, 0.08], s: [1, 0.7, 1], c: '#F7B94C' }, 6);
  return { hard: g, soft: s, radius: 0.75, thumb: { y: 0.9 } };
}

/** Three crates, the top one open with fruit. */
function crateStack(p: Params): Model {
  const fruit = colorP(p, 'c0', '#F0606A');
  const g = new Geo(), s = new Geo();
  const crate = (x: number, y: number, z: number, yaw: number, w: number, open = false): void => {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    const P = (dx: number, dy: number, dz: number): [number, number, number] => {
      const v = new THREE.Vector3(dx, dy, dz).applyQuaternion(q);
      return [x + v.x, y + v.y, z + v.z];
    };
    if (!open) lbox(g, w, w * 0.82, w, { at: P(0, w * 0.41, 0), rot: [0, yaw, 0], c: grad(WOOD, 0.16) }, 0.03);
    else {
      lbox(g, w, 0.06, w, { at: P(0, 0.03, 0), rot: [0, yaw, 0], c: WOOD_D }, 0.02);
      for (const sx of [-1, 1]) {
        pbox(g, 0.05, w * 0.7, w, { at: P(sx * (w / 2 - 0.025), w * 0.35, 0), rot: [0, yaw, 0], c: grad(WOOD, 0.16) });
        pbox(g, w, w * 0.7, 0.05, { at: P(0, w * 0.35, sx * (w / 2 - 0.025)), rot: [0, yaw, 0], c: grad(WOOD, 0.16) });
      }
      const r = w * 0.15;
      for (let i = 0; i < 9; i++) {
        const fx = ((i % 3) - 1) * w * 0.29, fz = (Math.floor(i / 3) - 1) * w * 0.29;
        const fc = i === 4 ? '#FFE27A' : i === 2 || i === 6 ? '#FFAA5C' : fruit;
        s.ball(r, { at: P(fx, w * 0.62 + (i === 4 ? 0.04 : 0), fz), c: { y: [shade(fc, 0.18), lighten(fc, 0.12)] } }, 8);
        if (i % 2 === 0) shine(s, P(fx - r * 0.35, w * 0.62 + r * 0.6, fz + r * 0.45), r * 0.22);
      }
      bead(s, { at: P(0.05, w * 0.62 + r * 1.3, 0), rot: [0, 0, 0.5], s: [0.06, 0.02, 0.035], c: LEAF }, 6, 4);
    }
    // planks: horizontal bands on the front and sides
    for (const fy of [0.22, 0.6]) {
      pbox(g, w + 0.02, 0.07, 0.03, { at: P(0, w * fy, w / 2), rot: [0, yaw, 0], c: WOOD_L });
      pbox(g, 0.03, 0.07, w + 0.02, { at: P(w / 2, w * fy, 0), rot: [0, yaw, 0], c: WOOD_L });
    }
  };
  crate(-0.27, 0, 0.02, 0.12, 0.5);
  crate(0.29, 0, -0.04, -0.18, 0.48);
  crate(0.0, 0.41, 0.0, 0.05, 0.48, true);
  return { hard: g, soft: s, radius: 0.55, thumb: { y: 0.45 } };
}

/** Dress form on a stand with a little cape and hat. c0 = cape and hat. */
function mannequin(p: Params): Model {
  const c = colorP(p, 'c0', '#C9B4F4');
  const g = new Geo(), s = new Geo();
  g.cyl(0.24, 0.27, 0.06, { at: [0, 0.03, 0], c: grad(WOOD, 0.14) }, 12);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    g.cyl(0.03, 0.03, 0.24, { at: [Math.sin(a) * 0.12, 0.09, Math.cos(a) * 0.12], rot: [Math.cos(a) * 1.3, 0, -Math.sin(a) * 1.3], c: WOOD_D }, 5);
  }
  g.cyl(0.03, 0.035, 0.42, { at: [0, 0.27, 0], c: WOOD_D }, 6);
  g.ball(0.04, { at: [0, 0.48, 0], c: GOLD }, 6);
  // torso: hourglass dress form
  g.turned([[0.0, 0.46], [0.15, 0.48], [0.19, 0.56], [0.15, 0.68], [0.17, 0.8], [0.2, 0.88], [0.16, 0.95], [0.06, 0.98], [0.0, 0.985]], { c: { y: ['#F2DCCB', '#FFF0E4'] } }, 14, 2);
  g.cyl(0.035, 0.04, 0.06, { at: [0, 1.0, 0], c: WOOD_D }, 6);
  g.ball(0.07, { at: [0, 1.06, 0], c: '#FFF0E4' }, 8);
  // tape-measure band
  g.ring(0.155, 0.015, { at: [0, 0.68, 0], c: '#FFE27A' }, 14, 4);
  // cape draped over the shoulders, open at the front
  const lo = shade(c, 0.2);
  twoSided(s, () => new THREE.CylinderGeometry(0.13, 0.27, 0.34, 12, 1, true, Math.PI * 0.2, Math.PI * 1.6), { at: [0, 0.8, 0], c: { y: [lo, lighten(c, 0.1)] }, sway: [0.08, 0] }, shade(c, 0.32));
  s.ring(0.12, 0.028, { at: [0, 0.96, 0], c: lighten(c, 0.25) }, 12, 4);
  bead(s, { at: [0, 0.94, 0.12], s: 0.04, c: GOLD }, 6, 4);
  // hat: small cloche with a band and a flower
  s.turned([[0.12, 1.08], [0.115, 1.12], [0.09, 1.17], [0.0, 1.18]], { c: grad2(c, 0.12, 0.15) }, 12, 3);
  s.cyl(0.17, 0.16, 0.022, { at: [0, 1.085, 0], c: grad(c, 0.14) }, 12);
  s.cyl(0.118, 0.12, 0.03, { at: [0, 1.11, 0], c: '#FFFFFF' }, 12);
  blossom(s, [0.07, 1.13, 0.08], '#FF9CC0', 0.05);
  return { hard: g, soft: s, radius: 0.3, thumb: { y: 0.6 } };
}

/** Rope bollard, 0.7 tall, with a coiled rope ring. */
function ropePost(): Model {
  const g = new Geo();
  g.turned([[0.13, 0], [0.12, 0.3], [0.1, 0.5], [0.12, 0.6], [0.13, 0.64], [0.1, 0.7], [0.0, 0.71]], { c: grad(WOOD, 0.18) }, 10, 2);
  g.ring(0.115, 0.03, { at: [0, 0.4, 0], c: ROPE }, 10, 5);
  g.ring(0.11, 0.03, { at: [0, 0.46, 0], rot: [0.08, 0, 0], c: lighten(ROPE, 0.15) }, 10, 5);
  return { hard: g, radius: 0.14, thumb: { y: 0.35 } };
}

/** Windsock: 2.6 pole with a striped sock blowing toward +x. */
function windsock(p: Params): Model {
  const c = colorP(p, 'c0', '#FF9E8A');
  const g = new Geo(), s = new Geo();
  g.cyl(0.11, 0.13, 0.1, { at: [0, 0.05, 0], c: grad(STONE, 0.2) }, 8);
  g.cyl(0.035, 0.045, 2.5, { at: [0, 1.3, 0], c: { y: [shade(WOOD, 0.1), WOOD_L] } }, 6);
  g.ball(0.06, { at: [0, 2.58, 0], c: GOLD }, 6);
  g.hoop(0.16, 0.02, { at: [0.08, 2.4, 0], rot: [0, Math.PI / 2, 0], c: GOLD }, 12, 4);
  g.cyl(0.015, 0.015, 0.1, { at: [0.04, 2.4, 0], rot: [0, 0, Math.PI / 2], c: GOLD }, 4);
  const n = 5, L = 0.95;
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n;
    const r0 = 0.16 - 0.08 * t0, r1 = 0.16 - 0.08 * t1;
    const cc = i % 2 ? '#FFFFFF' : c, len = L / n;
    const xm = 0.08 + L * (t0 + t1) / 2, droop = -0.12 * Math.pow((t0 + t1) / 2, 1.6);
    s.cyl(r1, r0, len + 0.004, { at: [xm, 2.4 + droop, 0], rot: [0, 0, Math.PI / 2 + 0.12 * (t0 + t1)], c: { y: [lighten(cc, 0.08), shade(cc, 0.1)] }, sway: [0.15 + t1 * 0.5, 0.15 + t0 * 0.5] }, 10, true);
  }
  return { hard: g, soft: s, radius: 0.12, thumb: { y: 1.5 } };
}

defineModels({
  bench, lamp_post: lampPost, signpost, mailbox, planter, fence_low: fenceLow, arch_post: archPost,
  cafe_table: cafeTable, crate_stack: crateStack, mannequin, rope_post: ropePost, windsock,
});
