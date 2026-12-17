/** Treats and gifts for friends: sweets, Mexican goodies, warm drinks, a bouquet, honey. */
import * as THREE from 'three';
import { Geo, type Paint, type V3 } from '../../kit/geo';
import { mix, type ColorLike } from '../../kit/palette';
import { defineModels, type Model } from '../types';
import { C, lbox, bead, flowerHead, grad, hi, lo, pose, settle, shine, WHITE } from './common';

/** Vertical stripes around y (by angle), for paper liners, wrappers, mugs. */
const stripes = (a: ColorLike, b: ColorLike, n: number, shadeY = 0.2): Paint => ({
  fn: (p, _n, t) => {
    const s = Math.sin(Math.atan2(p.z, p.x) * n) > 0 ? a : b;
    return mix(lo(s, shadeY), hi(s, 0.15), t);
  },
});

/** A mug body with a handle on +x; returns rim height. */
function mug(g: Geo, c: Paint, handle: ColorLike, r: number, h: number): number {
  g.turned([[0, 0], [r * 0.85, 0.0], [r * 0.97, 0.012], [r, h * 0.5], [r * 1.03, h - 0.008], [r * 1.0, h]], { c }, 14, 3);
  g.ring(r * 0.98, 0.011, { at: [0, h, 0], c: handle }, 16, 6);
  g.hoop(h * 0.3, 0.014, { at: [r + h * 0.12, h * 0.52, 0], s: [0.9, 1.1, 1], c: handle }, 14, 6, Math.PI * 1.25);
  return h;
}

defineModels({
  cupcake: (p): Model => {
    const icing = C(p, 0, '#FF9CC0'), liner = C(p, 1, '#A8DDF5');
    const g = new Geo();
    g.cyl(0.085, 0.065, 0.09, { at: [0, 0.045, 0], c: stripes(liner, hi(liner, 0.45), 9) }, 18);
    g.ball(0.088, { at: [0, 0.09, 0], s: [1, 0.35, 1], c: '#E2A86A' }, 12);
    // swirl of icing: three shrinking rings and a peak
    g.ring(0.07, 0.03, { at: [0, 0.112, 0], c: grad(icing, 0.15, 0.25) }, 16, 6);
    g.ring(0.048, 0.027, { at: [0, 0.145, 0.002], rot: [0.08, 0, 0.05], c: grad(icing, 0.1, 0.3) }, 16, 6);
    g.ring(0.026, 0.022, { at: [0, 0.173, 0.003], c: grad(icing, 0.05, 0.35) }, 14, 6);
    g.cone(0.022, 0.035, { at: [0, 0.2, 0.004], rot: [0.2, 0, 0.15], c: hi(icing, 0.35) }, 10);
    // cherry on top
    g.ball(0.024, { at: [0.008, 0.228, 0.008], c: grad('#E8486E', 0.2, 0.2) }, 12);
    g.tube([[0.008, 0.248, 0.008], [0.014, 0.265, 0.0], [0.026, 0.275, -0.006]], 0.004, { c: '#6FB55A' }, 5, 4);
    shine(g, [0.0, 0.238, 0.026], 0.007);
    // sprinkles
    const sp = ['#FFE27A', '#7FD494', '#FFFFFF', '#9B84DC', '#FF9E8A'];
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4, ring = i % 3;
      const R = [0.074, 0.05, 0.028][ring], y = [0.13, 0.163, 0.188][ring];
      bead(g, { at: [Math.cos(a) * R, y, Math.sin(a) * R], rot: [a, a * 1.3, 0.8], s: [0.0045, 0.009, 0.0045], c: sp[i % sp.length] }, 5, 4);
    }
    return { soft: settle(g), thumb: { y: 0.12 } };
  },

  cookie: (): Model => {
    const g = new Geo();
    const dough: [string, string] = ['#D9984F', '#F5C98A'];
    const chips = (cg: Geo, R: number, y: number): void => {
      const pts: [number, number][] = [[0.02, 0.01], [-0.04, 0.03], [0.05, -0.03], [-0.02, -0.055], [0.06, 0.045], [-0.065, -0.01], [0.0, 0.065], [-0.03, 0.0]];
      for (const [x, z] of pts) cg.ball(0.011, { at: [x * R / 0.1, y, z * R / 0.1], s: [1, 0.65, 1], c: { y: ['#5E3A2E', '#8A5A44'] } }, 7);
    };
    // bottom cookie flat, top cookie leaning on it
    g.turned([[0, 0], [0.095, 0.002], [0.105, 0.014], [0.098, 0.026], [0.05, 0.032], [0, 0.033]], { c: { y: dough } }, 14, 2);
    chips(g, 0.1, 0.031);
    const t = new Geo();
    t.turned([[0, 0], [0.095, 0.002], [0.105, 0.014], [0.098, 0.026], [0.05, 0.032], [0, 0.033]], { c: { y: dough } }, 14, 2);
    chips(t, 0.1, 0.031);
    t.ball(0.02, { at: [0.06, 0.03, 0.05], s: [1, 0.3, 1], c: '#FFE3B0' }, 8);
    g.merge(t, { at: [0.02, 0.05, 0.035], rot: [0.65, 0.3, 0.12] });
    return { soft: settle(g), thumb: { y: 0.06 } };
  },

  pan_dulce: (p): Model => {
    const top = C(p, 0, '#FFC7DA');
    const g = new Geo();
    // round soft bread
    g.turned([[0, 0], [0.1, 0.002], [0.115, 0.025], [0.105, 0.06], [0.06, 0.088], [0, 0.094]], { c: { y: ['#D98A44', '#F2B66E'] } }, 14, 3);
    // sugar shell on top
    g.turned([[0, 0.05], [0.106, 0.05], [0.112, 0.06], [0.098, 0.085], [0.055, 0.107], [0, 0.112]], { c: grad(top, 0.08, 0.3) }, 14, 3);
    // shell-pattern grooves: arcs fanning from the back across the top
    const groove = mix(lo(top, 0.25), '#E9A35E', 0.55);
    const surf = (x: number, z: number): number => {
      const r = Math.hypot(x, z) / 0.108;
      return 0.05 + 0.062 * Math.sqrt(Math.max(0, 1 - r * r)) + 0.003;
    };
    for (let i = 0; i < 6; i++) {
      const a = -0.95 + (i / 5) * 1.9;
      const pts: V3[] = [];
      for (let k = 0; k <= 6; k++) {
        const d = -0.08 + (k / 6) * 0.17;
        const x = Math.sin(a) * (d + 0.08) * 0.95, z = -0.08 + Math.cos(a) * (d + 0.08);
        if (Math.hypot(x, z) > 0.1) continue;
        pts.push([x, surf(x, z), z]);
      }
      if (pts.length > 2) g.tube(pts, 0.0055, { c: groove }, 10, 5);
    }
    for (let k = 1; k <= 2; k++) {
      const pts: V3[] = [];
      const R = 0.05 * k + 0.0;
      for (let j = 0; j <= 8; j++) {
        const a = -1.1 + (j / 8) * 2.2;
        const x = Math.sin(a) * R, z = -0.08 + Math.cos(a) * R;
        if (Math.hypot(x, z) > 0.1) continue;
        pts.push([x, surf(x, z), z]);
      }
      if (pts.length > 2) g.tube(pts, 0.005, { c: groove }, 12, 5);
    }
    // a few sugar sparkles
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4, r = 0.02 + (i % 4) * 0.02;
      bead(g, { at: [Math.cos(a) * r, surf(Math.cos(a) * r, Math.sin(a) * r) + 0.001, Math.sin(a) * r], s: 0.004, c: WHITE }, 5, 3);
    }
    return { soft: settle(g), thumb: { y: 0.07 } };
  },

  tamal: (): Model => {
    const s = new Geo();
    const husk: [string, string] = ['#CDBB6A', '#F2E7A6'];
    // husk parcel lying along x, the folded ends taper and flare a bit
    s.ball(1, { at: [0, 0.05, 0], s: [0.1, 0.05, 0.06], c: { y: husk } }, 12);
    for (const sd of [-1, 1]) {
      s.taper([[sd * 0.07, 0.05, 0], [sd * 0.115, 0.044, 0], [sd * 0.145, 0.04, 0]], t => (0.042 - t * 0.03) * (t > 0.85 ? 1.3 : 1), { s: [1, 0.85, 1.1], c: { y: husk } }, 6, 10, false);
    }
    // husk veins
    for (const z of [-0.035, 0.0, 0.035]) {
      s.tube([[-0.12, 0.05 + 0.03 * (1 - Math.abs(z) / 0.05), z * 0.8], [0, 0.05 + 0.045 * (1 - Math.abs(z) / 0.06), z * 1.03], [0.12, 0.05 + 0.03 * (1 - Math.abs(z) / 0.05), z * 0.8]], 0.003, { c: '#E3CC88' }, 10, 4);
    }
    // a peek of yellow masa at the open end
    s.ball(0.028, { at: [0.13, 0.044, 0], s: [0.5, 0.8, 1], c: { y: ['#F7C64A', '#FFE48A'] } }, 10);
    // tied with a husk strip
    s.hoop(1, 0.009, { at: [-0.045, 0.05, 0], rot: [0, Math.PI / 2, 0], s: [0.06, 0.053, 1], c: '#C9A866' }, 16, 5);
    s.ball(0.013, { at: [-0.045, 0.104, 0.008], s: [1.2, 0.7, 1], c: '#C9A866' }, 8);
    s.blade([[-0.045, 0.104, 0.01], [-0.03, 0.1, 0.04], [-0.02, 0.085, 0.065]], t => 0.008 - t * 0.003, 0.004, { c: '#C9A866' }, 5);
    const g = pose(new Geo().merge(s, { s: 1.15 }), [0, -0.4, 0]);
    return { soft: g, thumb: { y: 0.06 } };
  },

  hot_chocolate: (p): Model => {
    const cup = C(p, 0, '#FF9E8A');
    const g = new Geo();
    const h = mug(g, grad(cup, 0.2, 0.25), hi(cup, 0.25), 0.08, 0.13);
    g.cyl(0.076, 0.076, 0.006, { at: [0, h - 0.008, 0], c: '#8A5A44' }, 18);
    // foam
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05;
      g.ball(0.03, { at: [Math.cos(a) * 0.04, h + 0.0, Math.sin(a) * 0.04], s: [1, 0.45, 1], c: '#FFF1DC' }, 8);
    }
    g.ball(0.04, { at: [0, h + 0.004, 0], s: [1, 0.4, 1], c: '#FFF6E8' }, 10);
    // marshmallows
    g.cyl(0.02, 0.02, 0.026, { at: [-0.02, h + 0.022, 0.02], rot: [0.5, 0.3, 0.4], c: { y: ['#FFE0EA', '#FFFFFF'] } }, 10);
    g.cyl(0.018, 0.018, 0.024, { at: [0.025, h + 0.022, -0.008], rot: [-0.3, 0, -0.6], c: { y: ['#FFD3E2', '#FFF6FA'] } }, 10);
    // a cocoa sprinkle
    for (let i = 0; i < 5; i++) bead(g, { at: [Math.cos(i * 2.4) * 0.03, h + 0.02, Math.sin(i * 2.4) * 0.03 + 0.01], s: 0.004, c: '#8A5A44' }, 4, 3);
    // a little heart on the mug
    g.heart(0.04, 0.008, { at: [0, 0.065, 0.081], rot: [-0.03, 0, 0], c: hi(cup, 0.55) });
    shine(g, [-0.055, 0.1, 0.055], 0.01);
    return { soft: pose(g, [0, -0.5, 0]), thumb: { y: 0.09 } };
  },

  bouquet: (p): Model => {
    const fc = C(p, 0, '#FF9CC0'), paper = C(p, 1, '#FFF1C9');
    const s = new Geo();
    // paper cone, point down, open flared top
    s.lathe([[0.012, 0], [0.03, 0.04], [0.07, 0.17], [0.1, 0.24], [0.108, 0.25]], { c: { y: [lo(paper, 0.2), hi(paper, 0.2)] } }, 12);
    s.ball(0.012, { at: [0, 0.004, 0], c: lo(paper, 0.2) }, 8);
    s.ring(0.104, 0.008, { at: [0, 0.248, 0], c: hi(paper, 0.3) }, 16, 5);
    // greens
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      s.blade([[Math.cos(a) * 0.04, 0.22, Math.sin(a) * 0.04], [Math.cos(a) * 0.08, 0.27, Math.sin(a) * 0.08], [Math.cos(a) * 0.12, 0.29, Math.sin(a) * 0.12]], t => 0.022 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)), 0.007,
        { c: { fn: (_p, _n, t) => mix('#4FAE7B', '#9BE08A', t) } }, 6);
    }
    // flowers: main colour, a lighter one, a lemon accent
    const heads: [V3, ColorLike, number][] = [
      [[0, 0.3, 0], fc, 1.0], [[0.055, 0.285, 0.035], hi(fc, 0.4), 0.85], [[-0.055, 0.285, 0.03], '#FFE27A', 0.8],
      [[0.035, 0.29, -0.05], mix(fc, '#C9B4F4', 0.5), 0.85], [[-0.04, 0.285, -0.045], hi(fc, 0.25), 0.8],
    ];
    for (const [at, c, k] of heads) flowerHead(s, at, c, 0.042 * k);
    // ribbon bow on the cone
    s.ring(0.05, 0.009, { at: [0, 0.1, 0], c: fc }, 14, 5);
    for (const sd of [-1, 1]) s.hoop(0.02, 0.008, { at: [sd * 0.022, 0.104, 0.054], rot: [0, sd * 0.3, sd * 0.4], s: [1.2, 0.8, 0.6], c: fc }, 12, 5);
    s.ball(0.011, { at: [0, 0.102, 0.056], c: lo(fc, 0.15) }, 8);
    const g = pose(s, [0.42, 0, -0.22]);
    return { soft: g, thumb: { y: 0.09 } };
  },

  honey_jar: (): Model => {
    const g = new Geo();
    const honey: [string, string] = ['#E8962E', '#FFCF5C'];
    g.turned([[0, 0], [0.07, 0.0], [0.085, 0.02], [0.09, 0.08], [0.082, 0.13], [0.062, 0.15], [0.062, 0.16]], { c: { y: honey } }, 14, 3);
    // cloth lid: a puffy dotted cloth with a frilly skirt, tied with a ribbon
    const cloth = '#FF9AA6';
    g.ball(0.08, { at: [0, 0.16, 0], s: [1, 0.36, 1], c: grad(cloth, 0.1, 0.25) }, 12);
    g.turned([[0.062, 0.158], [0.082, 0.152], [0.094, 0.13], [0.098, 0.112], [0.1, 0.104]], { c: { y: [lo(cloth, 0.2), cloth] } }, 14, 2);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, r = i === 0 ? 0 : 0.028 + (i % 3) * 0.018;
      bead(g, { at: [Math.cos(a) * r, 0.187 - r * r * 4, Math.sin(a) * r], s: [0.0075, 0.0038, 0.0075], c: '#FFF6E4' }, 6, 3);
    }
    g.ring(0.066, 0.008, { at: [0, 0.152, 0], c: '#E86A7E' }, 16, 5);
    g.ball(0.011, { at: [0, 0.152, 0.068], s: [1.3, 0.8, 0.8], c: '#E86A7E' }, 8);
    // label with a honey drop
    g.cyl(0.05, 0.05, 0.006, { at: [0, 0.075, 0.087], rot: [Math.PI / 2 - 0.05, 0, 0], c: '#FFF6E4' }, 18);
    const drop = new THREE.Shape();
    drop.moveTo(0, 0.022); drop.quadraticCurveTo(0.018, -0.002, 0.012, -0.012); drop.quadraticCurveTo(0, -0.024, -0.012, -0.012); drop.quadraticCurveTo(-0.018, -0.002, 0, 0.022);
    g.extrude(drop, 0.006, { at: [0, 0.074, 0.091], c: '#F2A93A' }, 0.002);
    // drips over the rim
    for (const [a, l] of [[0.95, 0.04]] as const) {
      g.capsule(0.009, l, { at: [Math.sin(a) * 0.078, 0.128 - l * 0.4, Math.cos(a) * 0.078], c: '#FFC24A' }, 6);
    }
    shine(g, [-0.058, 0.11, 0.06], 0.012);
    g.ball(1, { at: [-0.075, 0.07, 0.045], rot: [0, 0.6, 0], s: [0.006, 0.03, 0.006], c: '#FFF3C4' }, 6);
    return { soft: settle(g), thumb: { y: 0.1 } };
  },

  tea: (p): Model => {
    const cup = C(p, 0, '#B6E3F5');
    const g = new Geo();
    // saucer
    g.turned([[0, 0], [0.1, 0.004], [0.125, 0.016], [0.13, 0.022], [0.06, 0.018], [0, 0.02]], { c: grad(cup, 0.15, 0.3) }, 14, 2);
    // cup
    g.turned([[0, 0.02], [0.04, 0.02], [0.062, 0.035], [0.078, 0.07], [0.085, 0.1], [0.087, 0.105]], { c: grad(cup, 0.2, 0.25) }, 14, 3);
    g.ring(0.085, 0.008, { at: [0, 0.105, 0], c: '#FFF6E4' }, 16, 5);
    g.ring(0.07, 0.007, { at: [0, 0.07, 0], s: [1.1, 1, 1.1], c: hi(cup, 0.5) }, 16, 5);
    g.cyl(0.08, 0.08, 0.004, { at: [0, 0.098, 0], c: { y: ['#C9803E', '#E8A65A'] } }, 18);
    g.hoop(0.026, 0.011, { at: [0.09, 0.07, 0], s: [0.9, 1.05, 1], c: grad(cup, 0.1, 0.3) }, 12, 6, Math.PI * 1.3);
    // tea bag tag over the rim
    g.tube([[0.03, 0.1, -0.06], [0.04, 0.115, -0.075], [0.05, 0.09, -0.088]], 0.002, { c: '#FFF6E4' }, 6, 3);
    lbox(g, 0.03, 0.026, 0.006, { at: [0.05, 0.075, -0.092], rot: [0.1, 0.4, 0], c: '#FFE27A' }, 0.003);
    // steam curls
    g.tube([[-0.01, 0.12, 0], [-0.02, 0.15, 0.005], [0.0, 0.175, 0], [-0.01, 0.2, 0]], 0.007, { c: '#FFFFFF' }, 10, 5);
    g.tube([[0.02, 0.12, 0.01], [0.03, 0.14, 0.015], [0.018, 0.16, 0.01]], 0.006, { c: '#FFFFFF' }, 8, 5);
    shine(g, [-0.05, 0.085, 0.06], 0.01);
    return { soft: pose(g, [0, -0.45, 0]), thumb: { y: 0.09 } };
  },

  candy: (p): Model => {
    const cc = C(p, 0, '#FF9CC0'), wrap = C(p, 1, '#FFE27A');
    const g = new Geo();
    // round candy with a swirl, wrapped with twisted fans on both sides
    g.ball(0.06, { at: [0, 0.06, 0], s: [1.15, 1, 1], c: { fn: (q, _n, t) => {
      const sw = Math.sin(Math.atan2(q.y, q.z) * 3 + q.x * 3) > 0.2 ? '#FFF6F0' : cc;
      return mix(lo(sw, 0.2), hi(sw, 0.15), t);
    } } }, 18);
    for (const sd of [-1, 1]) {
      g.cone(0.022, 0.03, { at: [sd * 0.078, 0.06, 0], rot: [0, 0, sd * Math.PI / 2], c: lo(wrap, 0.15) }, 8);
      g.lathe([[0.012, 0], [0.025, 0.02], [0.045, 0.045], [0.05, 0.05]], { at: [sd * 0.085, 0.06, 0], rot: [0, 0, -sd * Math.PI / 2], c: { y: [lo(wrap, 0.1), hi(wrap, 0.3)] }, flat: true }, 7);
      g.ring(0.0115, 0.006, { at: [sd * 0.085, 0.06, 0], rot: [0, 0, Math.PI / 2], c: wrap }, 8, 4);
    }
    shine(g, [-0.025, 0.095, 0.04], 0.012);
    bead(g, { at: [0.0, 0.08, 0.055], s: 0.005, c: WHITE }, 5, 4);
    return { soft: pose(g, [0.25, 0.3, 0.1]), thumb: { y: 0.07 } };
  },

  ponche: (): Model => {
    const g = new Geo();
    const clay = '#C9744C';
    // jarrito de barro with a cream painted band
    g.turned([[0, 0], [0.065, 0.0], [0.08, 0.025], [0.088, 0.07], [0.078, 0.11], [0.074, 0.125], [0.082, 0.135]], { c: { y: [lo(clay, 0.15), hi(clay, 0.15)] } }, 14, 3);
    g.ring(0.087, 0.009, { at: [0, 0.07, 0], c: '#FFE9B8' }, 16, 5);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      bead(g, { at: [Math.cos(a) * 0.087, 0.05, Math.sin(a) * 0.087], s: [0.007, 0.007, 0.0042], c: '#FFF6E4' }, 5, 3);
    }
    g.hoop(0.032, 0.012, { at: [0.09, 0.075, 0], s: [0.8, 1.1, 1], c: hi(clay, 0.1) }, 12, 6, Math.PI * 1.25);
    // warm punch with fruit pieces
    g.cyl(0.074, 0.074, 0.006, { at: [0, 0.124, 0], c: { y: ['#D9603E', '#F0884E'] } }, 18);
    g.ball(0.018, { at: [-0.03, 0.128, 0.02], s: [1, 0.6, 1], c: '#FFC94D' }, 8); // guava
    g.ball(0.014, { at: [0.025, 0.128, 0.03], c: '#FF8A3C' }, 8); // tejocote
    g.ball(0.013, { at: [0.0, 0.128, -0.035], c: '#FF9A48' }, 8);
    lbox(g, 0.018, 0.012, 0.03, { at: [0.035, 0.13, -0.01], rot: [0, 0.5, 0], c: '#F5E6B0' }, 0.004); // sugarcane
    lbox(g, 0.014, 0.012, 0.026, { at: [-0.04, 0.13, -0.025], rot: [0, -0.4, 0], c: '#E8D49A' }, 0.004);
    // cinnamon stick
    g.cyl(0.011, 0.011, 0.13, { at: [0.012, 0.175, -0.005], rot: [0.15, 0, -0.45], c: { y: ['#8A5A3E', '#B07A55'] } }, 8);
    g.ring(0.011, 0.004, { at: [0.012, 0.175, -0.005], rot: [0.15, 0, -0.45], c: '#7A4E36' }, 8, 4);
    // steam
    g.tube([[-0.02, 0.15, 0], [-0.03, 0.18, 0.005], [-0.012, 0.205, 0], [-0.022, 0.23, 0]], 0.007, { c: '#FFFFFF' }, 10, 5);
    shine(g, [-0.055, 0.1, 0.055], 0.01);
    return { soft: pose(g, [0, -0.5, 0]), thumb: { y: 0.1 } };
  },

  rosca_slice: (): Model => {
    const s = new Geo();
    const R = 0.2, arc = 0.72, tr = 0.078;
    const crust: [string, string] = ['#C9783A', '#F2B566'];
    // a curved wedge of the ring bread, oval cross-section, centred on +z
    const torus = new THREE.TorusGeometry(R, tr, 10, 14, arc).rotateX(Math.PI / 2).rotateY(arc / 2 - Math.PI / 2);
    s.add(torus, { s: [1, 0.7, 1], c: { y: crust } });
    // soft crumb on the two cut faces
    for (const sd of [-1, 1]) {
      const a = Math.PI / 2 + sd * arc / 2;
      const at: V3 = [Math.cos(a) * R, 0, Math.sin(a) * R];
      const tangent: V3 = [-Math.sin(a), 0, Math.cos(a)];
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(tangent[0] * sd, 0, tangent[2] * sd));
      s.ball(tr * 0.97, { at, q, s: [1, 0.7, 0.15], c: { y: ['#FFE0A8', '#FFF6DE'] } }, 12);
      for (let k = 0; k < 4; k++) bead(s, { at: [at[0] + Math.cos(a) * (k - 1.5) * 0.03, (k % 2 ? 0.012 : -0.01), at[2] + Math.sin(a) * (k - 1.5) * 0.03], s: 0.006, c: '#F2D29A' }, 4, 3);
    }
    // across the top: wide sugar-paste bands and candied fruit strips (ate), like a real rosca
    const top = (a: number, dy = 0): V3 => [Math.cos(a) * R, tr * 0.7 + dy, Math.sin(a) * R];
    const bands: [number, ColorLike, number][] = [[-0.25, '#FFF3DC', 1], [-0.08, '#F0505E', 0.7], [0.08, '#FFF3DC', 1], [0.25, '#6CCB7C', 0.7]];
    for (const [da, c, w] of bands) {
      const a = Math.PI / 2 + da;
      const radial = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), radial);
      s.ball(1, { at: top(a, -0.006), q, s: [tr * 1.05, 0.012, 0.03 * w], c: { y: [lo(c, 0.08), hi(c, 0.2)] } }, 12);
    }
    bead(s, { at: top(Math.PI / 2 + 0.33, 0.004), s: [0.014, 0.01, 0.014], c: '#FFAA3C' }, 7, 5);
    bead(s, { at: top(Math.PI / 2 - 0.33, 0.004), s: [0.012, 0.009, 0.012], c: '#FFAA3C' }, 7, 5);
    for (let i = 0; i < 9; i++) bead(s, { at: [Math.cos(Math.PI / 2 - 0.3 + i * 0.075) * (R + ((i % 3) - 1) * 0.03), tr * 0.72 + 0.004, Math.sin(Math.PI / 2 - 0.3 + i * 0.075) * (R + ((i % 3) - 1) * 0.03)], s: 0.004, c: WHITE }, 4, 3);
    const g = pose(s, [0.2, 0.75, 0]);
    return { soft: g, thumb: { y: 0.06 } };
  },
});
