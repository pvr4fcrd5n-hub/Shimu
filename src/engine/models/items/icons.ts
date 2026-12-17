/** Gift boxes (three clearly different sizes) and icon-like things: pearl, star, heart, sticker, seed bag. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Geo, heartShape, type Part, type V3 } from '../../kit/geo';
import { mix, type ColorLike } from '../../kit/palette';
import { defineModels, type Model } from '../types';
import { C, lbox, bead, grad, hi, lo, pose, settle, shine, WHITE } from './common';

/** Light rounded box (fewer segments than Geo.box): for ribbons, stripes and big flat panels. */
function rbox(g: Geo, w: number, h: number, d: number, o: Part, r = Math.min(w, h, d) * 0.3, seg = 1): void {
  g.add(new RoundedBoxGeometry(w, h, d, seg, Math.min(r, Math.min(w, h, d) / 2 - 0.0005)), o);
}

/** A ribbon bow: `loops` loops fanning around `at`, a knot, and two tails. */
function bow(g: Geo, at: V3, size: number, c: ColorLike, loops = 2, tails = true): void {
  const paint = { y: [lo(c, 0.2), hi(c, 0.25)] as [THREE.Color, THREE.Color] };
  const R = 0.034 * size, r = 0.012 * size;
  if (loops === 2) {
    for (const sd of [-1, 1]) g.hoop(R, r, { at: [at[0] + sd * R * 1.05, at[1] + R * 0.55, at[2]], rot: [0, sd * 0.35, sd * 0.45], s: [1.25, 0.85, 0.7], c: paint }, 14, 6);
  } else {
    // fancy: big side loops, smaller front/back loops, and a little upright pair on top
    for (const sd of [-1, 1]) {
      g.hoop(R, r, { at: [at[0] + sd * R * 1.05, at[1] + R * 0.55, at[2]], rot: [0, sd * 0.25, sd * 0.4], s: [1.3, 0.85, 0.7], c: paint }, 14, 6);
      g.hoop(R * 0.8, r * 0.95, { at: [at[0], at[1] + R * 0.45, at[2] + sd * R * 0.85], rot: [sd * 0.45, Math.PI / 2, 0], s: [1.25, 0.8, 0.7], c: { y: [lo(c, 0.28), hi(c, 0.15)] as [THREE.Color, THREE.Color] } }, 14, 6);
      g.hoop(R * 0.55, r * 0.85, { at: [at[0] + sd * R * 0.45, at[1] + R * 1.15, at[2] + 0.005], rot: [0, 0, sd * 0.3], s: [1, 1.1, 0.7], c: paint }, 12, 6);
    }
  }
  g.ball(r * 1.5, { at: [at[0], at[1] + r * 0.9, at[2] + r * 0.4], s: [1.1, 0.9, 0.9], c: hi(c, 0.1) }, 10);
  if (tails) {
    for (const sd of [-1, 1]) {
      const pts: V3[] = [[at[0] + sd * r, at[1] + r * 0.5, at[2] + r], [at[0] + sd * R * 0.9, at[1] + 0.003, at[2] + R * 1.2], [at[0] + sd * R * 1.6, at[1] - 0.004, at[2] + R * 2.1]];
      g.blade(pts, t => (0.009 + 0.004 * t) * size, 0.004 * Math.max(1, size * 0.8), { c: paint }, 6);
    }
  }
}

/** Ribbon bands crossing over a box top and down the four sides. */
function ribbons(g: Geo, w: number, h: number, d: number, y0: number, c: ColorLike, band: number): void {
  const paint = { y: [lo(c, 0.15), hi(c, 0.2)] as [THREE.Color, THREE.Color] };
  const t = band * 0.35;
  g.box(band, t, d + t * 2, { at: [0, y0 + h + t / 2 - 0.002, 0], c: hi(c, 0.15) }, 0);
  g.box(w + t * 2, t, band, { at: [0, y0 + h + t / 2 - 0.001, 0], c: hi(c, 0.15) }, 0);
  g.box(band, h, t, { at: [0, y0 + h / 2, d / 2 + t / 2 - 0.002], c: paint }, 0);
  g.box(band, h, t, { at: [0, y0 + h / 2, -d / 2 - t / 2 + 0.002], c: paint }, 0);
  g.box(t, h, band, { at: [w / 2 + t / 2 - 0.002, y0 + h / 2, 0], c: paint }, 0);
  g.box(t, h, band, { at: [-w / 2 - t / 2 + 0.002, y0 + h / 2, 0], c: paint }, 0);
}

defineModels({
  /** Small: a round hatbox with a round lid and a simple little bow. */
  box_small: (p): Model => {
    const box = C(p, 0, '#A8DDF5'), rib = C(p, 1, '#FF9CC0');
    const g = new Geo();
    const R = 0.148, H = 0.17;
    g.cyl(R, R * 0.97, H, { at: [0, H / 2, 0], c: grad(box, 0.18, 0.25) }, 22);
    // round lid with a soft rolled edge
    g.cyl(R + 0.014, R + 0.014, 0.045, { at: [0, H + 0.01, 0], c: grad(box, 0.05, 0.38) }, 22);
    g.ring(R + 0.014, 0.012, { at: [0, H - 0.01, 0], c: hi(box, 0.2) }, 16, 6);
    g.ring(R + 0.006, 0.012, { at: [0, H + 0.032, 0], c: hi(box, 0.45) }, 16, 6);
    // ribbon: two vertical bands crossing the lid
    const rp = { y: [lo(rib, 0.15), hi(rib, 0.2)] as [THREE.Color, THREE.Color] };
    rbox(g, 0.04, 0.012, (R + 0.016) * 2, { at: [0, H + 0.036, 0], c: hi(rib, 0.15) }, 0.005);
    rbox(g, (R + 0.016) * 2, 0.012, 0.04, { at: [0, H + 0.037, 0], c: hi(rib, 0.15) }, 0.005);
    for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) rbox(g, 0.04, H + 0.02, 0.012, { at: [Math.sin(a) * (R + 0.008), H / 2 + 0.01, Math.cos(a) * (R + 0.008)], rot: [0, a, 0], c: rp }, 0.005);
    bow(g, [0, H + 0.045, 0], 1.1, rib, 2, false);
    // tiny hearts dotted around
    for (let i = 0; i < 4; i++) {
      const a = -0.75 + i * 0.6 + 0.4;
      g.extrude(heartShape(0.028), 0.008, { at: [Math.sin(a) * (R + 0.002), H * 0.48, Math.cos(a) * (R + 0.002)], rot: [0, a, 0], c: hi(box, 0.55) }, 0.003, 3);
    }
    shine(g, [-0.09, H + 0.04, 0.09], 0.012);
    return { soft: settle(g), thumb: { y: 0.13 } };
  },

  /** Medium: a classic square box, flat lid, ribbon cross and a bow with tails, polka dots. */
  box_medium: (p): Model => {
    const box = C(p, 0, '#FF9CC0'), rib = C(p, 1, '#FFE27A');
    const g = new Geo();
    const W = 0.42, H = 0.28, D = 0.4;
    rbox(g, W, H, D, { at: [0, H / 2, 0], c: grad(box, 0.2, 0.2) }, 0.04, 2);
    rbox(g, W + 0.04, 0.075, D + 0.04, { at: [0, H + 0.012, 0], c: grad(box, 0.05, 0.35) }, 0.03, 2);
    // polka dots on the visible faces
    const dot = hi(box, 0.55);
    for (const [x, y] of [[-0.13, 0.09], [0.12, 0.17], [-0.03, 0.2], [0.14, 0.06], [-0.15, 0.2]] as const) {
      if (Math.abs(x) < 0.04) continue;
      bead(g, { at: [x, y, D / 2 + 0.002], s: [0.022, 0.022, 0.0066], c: dot }, 9, 4);
      bead(g, { at: [W / 2 + 0.002, y, -x], s: [0.0066, 0.022, 0.022], c: dot }, 9, 4);
      bead(g, { at: [-W / 2 - 0.002, y, x], s: [0.0066, 0.022, 0.022], c: dot }, 9, 4);
    }
    ribbons(g, W + 0.04, 0.075, D + 0.04, H - 0.025, rib, 0.06);
    ribbons(g, W, H - 0.045, D, 0.012, rib, 0.06);
    bow(g, [0, H + 0.06, 0.0], 1.7, rib, 2, true);
    shine(g, [-0.16, H + 0.05, 0.16], 0.013);
    return { soft: settle(g), thumb: { y: 0.2 } };
  },

  /** Big: a tall striped box, a lid with a frilly scalloped edge, a huge layered bow, a gift tag. */
  box_big: (p): Model => {
    const box = C(p, 0, '#C9B4F4'), rib = C(p, 1, '#FF9E8A');
    const g = new Geo();
    const W = 0.6, H = 0.46, D = 0.56;
    rbox(g, W, H, D, { at: [0, H / 2, 0], c: grad(box, 0.2, 0.2) }, 0.05, 2);
    // lighter vertical stripes on front and sides
    const stripe = hi(box, 0.4);
    for (const x of [-0.22, -0.11, 0.11, 0.22]) {
      g.box(0.04, H - 0.05, 0.01, { at: [x, H / 2, D / 2 + 0.002], c: { y: [lo(stripe, 0.1), stripe] } }, 0);
      g.box(0.01, H - 0.05, 0.04, { at: [W / 2 + 0.002, H / 2, x * D / W], c: { y: [lo(stripe, 0.1), stripe] } }, 0);
      g.box(0.01, H - 0.05, 0.04, { at: [-W / 2 - 0.002, H / 2, x * D / W], c: { y: [lo(stripe, 0.1), stripe] } }, 0);
    }
    // lid and its scalloped frill
    const LH = 0.1;
    rbox(g, W + 0.05, LH, D + 0.05, { at: [0, H + 0.02, 0], c: grad(box, 0.02, 0.38) }, 0.035, 2);
    const scal = mix(rib, '#FFFFFF', 0.55);
    const per = 5;
    for (const [ax, len, off, rotY] of [[0, W + 0.05, (D + 0.05) / 2, 0], [0, W + 0.05, -(D + 0.05) / 2, Math.PI], [1, D + 0.05, (W + 0.05) / 2, Math.PI / 2], [1, D + 0.05, -(W + 0.05) / 2, -Math.PI / 2]] as const) {
      for (let i = 0; i < per; i++) {
        const u = -len / 2 + (i + 0.5) * (len / per);
        const at: V3 = ax === 0 ? [u, H - 0.03, off] : [off, H - 0.03, u];
        bead(g, { at, rot: [0, rotY, 0], s: [len / per * 0.55, len / per * 0.41, len / per * 0.19], c: { y: [lo(scal, 0.1), scal] } }, 8, 4);
      }
    }
    ribbons(g, W + 0.05, LH, D + 0.05, H - 0.03, rib, 0.085);
    ribbons(g, W, H - 0.055, D, 0.014, rib, 0.085);
    bow(g, [0, H + 0.075, 0], 2.6, rib, 4, true);
    // gift tag hanging on the front-right with a little star
    g.tube([[0.2, H + 0.06, D / 2 + 0.02], [0.23, H - 0.02, D / 2 + 0.035], [0.24, H - 0.07, D / 2 + 0.03]], 0.004, { c: '#FFF6E4' }, 6, 4);
    rbox(g, 0.085, 0.06, 0.012, { at: [0.245, H - 0.1, D / 2 + 0.03], rot: [0.05, 0, -0.18], c: '#FFF6E4' }, 0.006);
    g.star(0.018, 0.006, { at: [0.25, H - 0.102, D / 2 + 0.038], rot: [0.05, 0, -0.18], c: '#FFC94D' });
    shine(g, [-0.22, H + 0.07, 0.24], 0.016);
    return { soft: settle(g), thumb: { y: 0.3 } };
  },

  pearl: (): Model => {
    const g = new Geo();
    const R = 0.085;
    g.ball(R, { at: [0, R * 0.98, 0], c: { fn: (q, n, t) => mix(mix('#E9D8F5', '#FFF8F6', t), '#FFE3EC', Math.max(0, n.x) * 0.35) }, glow: 0.3 }, 18);
    shine(g, [-R * 0.38, R * 1.5, R * 0.62], 0.02, 0.5);
    bead(g, { at: [R * 0.4, R * 0.55, R * 0.78], s: 0.008, c: WHITE, glow: 0.4 }, 6, 4);
    return { soft: settle(g), thumb: { y: 0.08 } };
  },

  star: (): Model => {
    const s = new Geo();
    s.star(0.13, 0.075, { c: { y: ['#FFC43D', '#FFF1A0'] }, glow: 0.7 }, 5, 0.55, 0.28);
    s.ball(0.06, { at: [0, 0, 0.012], s: [1, 1, 0.55], c: '#FFF2A8', glow: 0.75 }, 12);
    shine(s, [-0.04, 0.05, 0.04], 0.014, 0.8);
    bead(s, { at: [-0.065, 0.03, 0.03], s: 0.007, c: WHITE, glow: 0.8 }, 6, 4);
    const g = pose(s, [-0.2, 0.25, 0.06]);
    return { soft: g, thumb: { y: 0.12 } };
  },

  heart: (): Model => {
    const s = new Geo();
    s.heart(0.25, 0.085, { c: { y: ['#E8507E', '#FF9CC0'] }, glow: 0.25 });
    s.ball(0.045, { at: [-0.05, 0.05, 0.016], s: [1, 1, 0.5], c: '#FFB0C8' }, 12);
    shine(s, [-0.06, 0.07, 0.04], 0.015);
    bead(s, { at: [-0.085, 0.045, 0.035], s: 0.007, c: WHITE }, 6, 4);
    const g = pose(s, [-0.2, 0.3, -0.06]);
    return { soft: g, thumb: { y: 0.12 } };
  },

  sticker: (p): Model => {
    const bg = C(p, 0, '#FFE27A'), art = C(p, 1, '#E86A9E');
    const s = new Geo();
    const R = 0.11;
    // a round badge standing up with a white rim and a star drawn on it
    s.cyl(R, R, 0.022, { rot: [Math.PI / 2, 0, 0], c: '#FFF6E4' }, 26);
    s.hoop(R, 0.012, { c: '#FFFFFF' }, 16, 6);
    s.cyl(R - 0.014, R - 0.014, 0.026, { rot: [Math.PI / 2, 0, 0], c: { y: [lo(bg, 0.12), hi(bg, 0.25)] } }, 26);
    s.star(0.062, 0.012, { at: [0, 0.002, 0.016], c: { y: [lo(art, 0.1), hi(art, 0.2)] } }, 5, 0.5, 0.25);
    for (const [x, y, r] of [[-0.06, 0.05, 0.008], [0.065, -0.045, 0.007], [0.06, 0.055, 0.006]] as const) s.ball(r, { at: [x, y, 0.014], s: [1, 1, 0.5], c: hi(art, 0.35) }, 6);
    // a peeling corner
    s.ball(1, { at: [R * 0.68, -R * 0.68, 0.006], rot: [0.5, 0.5, Math.PI / 4], s: [0.03, 0.022, 0.006], c: '#FFFFFF' }, 8);
    shine(s, [-0.05, -0.04, 0.016], 0.008);
    const g = pose(s, [-0.35, 0.25, 0.05]);
    return { soft: g, thumb: { y: 0.1 } };
  },

  seed_bag: (p): Model => {
    const bag = C(p, 0, '#F2D49B'), art = C(p, 1, '#6CCB7C');
    const g = new Geo();
    const W = 0.17, H = 0.2, D = 0.08;
    // paper bag, slightly wider at the bottom, folded top
    g.add(new THREE.CylinderGeometry(0.5, 0.56, 1, 4, 1).rotateY(Math.PI / 4), { at: [0, H / 2, 0], s: [W * 1.41, H, D * 1.41], c: grad(bag, 0.2, 0.2) });
    lbox(g, W * 0.98, 0.05, D * 0.95, { at: [0, H + 0.012, -0.004], rot: [-0.1, 0, 0], c: grad(bag, 0.05, 0.3) }, 0.015);
    lbox(g, W * 1.0, 0.03, 0.012, { at: [0, H - 0.008, D * 0.5 + 0.004], rot: [0.2, 0, 0], c: lo(bag, 0.1) }, 0.005);
    // little leaf drawing: a sprout with two leaves on the front
    const zf = D * 0.5 + 0.005;
    lbox(g, 0.008, 0.06, 0.004, { at: [0, 0.075, zf], c: lo(art, 0.15) }, 0.002);
    for (const sd of [-1, 1]) {
      const leaf = new THREE.Shape();
      leaf.moveTo(0, 0); leaf.quadraticCurveTo(sd * 0.02, 0.022, sd * 0.045, 0.012); leaf.quadraticCurveTo(sd * 0.025, -0.012, 0, 0);
      g.extrude(leaf, 0.006, { at: [0, 0.1, zf + 0.002], c: art }, 0.002);
    }
    g.ball(0.014, { at: [0, 0.045, zf], s: [2.2, 0.8, 0.3], c: '#B98462' }, 8);
    // a few seeds spilling out
    for (const [x, z, a] of [[0.12, 0.05, 0.3], [0.15, 0.0, 1.4], [0.105, 0.09, 2.2]] as const) bead(g, { at: [x, 0.008, z], rot: [0, a, 0], s: [0.012, 0.008, 0.008], c: '#A8774E' }, 6, 4);
    return { soft: pose(g, [0, -0.35, 0]), thumb: { y: 0.11 } };
  },
});
