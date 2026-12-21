/**
 * Mi jardín, the built half: things to play on, places to sit and little buildings
 * (src/data/modelKit.ts, GARDEN_MODELS). Conventions as in ../furniture.ts. The swing and the
 * trampoline own a `ride`: the room reads from it where the character sitting on them goes.
 */
import * as THREE from 'three';
import { Geo, type V3 } from '../../kit/geo';
import { MAT } from '../../kit/material';
import { col, mix, type ColorLike } from '../../kit/palette';
import { defineModels, type Dyn, type Model, type Ride } from '../types';
import { GOLD, INK, LAMP, LEAF, MOSS, ROPE, SAND, TAU, WOOD, WOOD_D, WOOD_L, bead, blossom, colorP, grad, grad2, lbox, lighten, pbox, shade, twoSided, wedge } from '../props/common';
import { gableRoof, gableEnd } from '../buildings';
import { BLUSH, cbox, heart5, star5 } from './small_parts';
import { crown, rose, swarm } from './garden_plants';

const PI = Math.PI;
const LEAF_L = '#9BDB8C', STEM = '#5FBE80';

// ───────────────────────── shared bits ─────────────────────────

/** A round post with a softly lit top. */
export const post = (g: Geo, x: number, z: number, h: number, r: number, c: ColorLike, y = 0): void => {
  g.cyl(r * 0.94, r, h, { at: [x, y + h / 2, z], c: { y: [shade(c, 0.2), lighten(c, 0.08)] } }, 8);
};

/** A straight bar between two points. */
export function bar(g: Geo, a: V3, b: V3, r: number, c: ColorLike, seg = 7): void {
  g.taper([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], b], () => r, { c: { y: [shade(c, 0.16), lighten(c, 0.08)] } }, 2, seg);
}

/** Leaves and small flowers winding along a path. */
function garland(s: Geo, at: (t: number) => V3, n: number, leaf: ColorLike, c: ColorLike, r = 0.04, every = 3): void {
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : i / (n - 1), p = at(t), a = i * 2.39996;
    const q: V3 = [p[0] + Math.cos(a) * r * 0.55, p[1] + Math.sin(a * 1.7) * r * 0.4, p[2] + Math.sin(a) * r * 0.75];
    if (i % every === 1) rose(s, [q[0], q[1], q[2] + r * 0.3], r * 0.82, i % (every * 2) === 1 ? c : lighten(c, 0.4), [0.15 * Math.cos(a), 0.3, 1], 0.04);
    else bead(s, { at: q, rot: [a, a * 0.7, 0.5], s: [r * 1.15, r * 0.5, r * 0.75], c: { y: [shade(leaf, 0.2), lighten(leaf, 0.2)] }, sway: 0.04 }, 6, 4);
  }
}

/** Glowing little bulbs hanging on a sagging string from a to b. */
export function bulbs(h: Geo, a: V3, b: V3, sag: number, n: number, colours: ColorLike[] = [LAMP, '#FFC4DC', '#BFE9FF', '#FFE27A']): void {
  const at = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * PI) * sag, a[2] + (b[2] - a[2]) * t];
  h.tube([at(0), at(0.25), at(0.5), at(0.75), at(1)], 0.006, { c: '#8D7BA6' }, 10, 4);
  for (let i = 0; i < n; i++) {
    const p = at((i + 0.5) / n);
    bead(h, { at: [p[0], p[1] - 0.026, p[2]], s: [0.022, 0.027, 0.022], c: colours[i % colours.length], glow: 1.5 }, 7, 5);
  }
}

const solo = (g: Geo, shadow = true): THREE.Mesh => { const m = new THREE.Mesh(g.build(), MAT.soft); m.castShadow = shadow; return m; };

/** Eased 0..1 follower for a ride that starts and stops. */
const toward = (v: number, to: number, dt: number, k: number): number => v + (to - v) * (1 - Math.exp(-dt * k));

defineModels({
  // ───────────────────────── to play ─────────────────────────

  ga_swing: (p): Model => {
    const wood = colorP(p, 'c0', '#D9A877'), seat = colorP(p, 'c1', '#FFC4DC'), fl = colorP(p, 'c2', '#FF9CC0');
    const h = new Geo(), s = new Geo();
    const TOP = 1.46, X = 0.63;
    for (const x of [-X, X]) {
      for (const z of [-0.4, 0.4]) {
        bar(h, [x * 1.06, 0.02, z], [x, TOP, z * 0.06], 0.04, wood, 8);
        bead(h, { at: [x * 1.06, 0.022, z], s: [0.065, 0.03, 0.065], c: shade(wood, 0.24) }, 8, 5);
      }
      bar(h, [x * 1.03, 0.62, -0.235], [x * 1.03, 0.62, 0.235], 0.026, lighten(wood, 0.12));
      bead(h, { at: [x * 1.09, TOP + 0.02, 0], s: 0.062, c: grad2(lighten(wood, 0.25), 0.1, 0.1) }, 9, 7);
    }
    h.cyl(0.045, 0.045, X * 2.12, { at: [0, TOP + 0.02, 0], rot: [0, 0, PI / 2], c: { y: [shade(wood, 0.1), lighten(wood, 0.12)] } }, 10);
    garland(s, t => [-X + t * X * 2, TOP + 0.065 + Math.sin(t * PI) * 0.03, 0.03], 23, LEAF, fl, 0.062);
    for (const x of [-X, X]) garland(s, t => [x * (1 + t * 0.045), TOP - 0.06 - t * 0.62, 0.05 + t * 0.17], 9, LEAF, fl, 0.046, 4);
    const ride: Ride = { busy: false, y: 0.4, z: 0, tilt: 0 };
    const dyn = (): Dyn => {
      const g = new Geo(), L = TOP - 0.36;
      for (const x of [-0.33, 0.33]) {
        g.cyl(0.013, 0.013, L, { at: [x, -L / 2, 0], c: { y: [ROPE, lighten(ROPE, 0.2)] } }, 6);
        g.hoop(0.055, 0.01, { at: [x, -0.012, 0], rot: [0, PI / 2, 0], c: GOLD }, 12, 5);
        for (let i = 0; i < 5; i++) {
          const y = -0.2 - i * 0.16;
          if (i % 2) rose(g, [x, y, 0.024], 0.03, i % 4 === 1 ? fl : lighten(fl, 0.4), [0, 0.2, 1], 0);
          else bead(g, { at: [x + 0.016, y, 0.016], rot: [0, 0, 0.7 * (x < 0 ? 1 : -1)], s: [0.036, 0.014, 0.02], c: LEAF_L }, 6, 4);
        }
        bead(g, { at: [x, -L - 0.03, 0], s: 0.02, c: ROPE }, 6, 4);
      }
      lbox(g, 0.8, 0.04, 0.3, { at: [0, -L, 0], c: grad2(lighten(wood, 0.1), 0.2, 0.12) }, 0.018);
      g.box(0.62, 0.06, 0.27, { at: [0, -L + 0.034, 0], c: grad2(seat, 0.14, 0.14) }, 0.028);
      for (const x of [-0.16, 0, 0.16]) bead(g, { at: [x, -L + 0.064, 0], s: [0.016, 0.006, 0.016], c: lighten(seat, 0.5) }, 6, 3);
      const m = solo(g);
      m.position.set(0, TOP, 0);
      let amp = 0.07, phase = 0.9;
      const update = (dt: number): void => {
        amp = toward(amp, ride.busy ? 0.46 : 0.055, dt, ride.busy ? 0.9 : 0.7);
        phase += dt * 2.75;
        const a = Math.sin(phase) * amp;
        // the rope swings to +z by `a`: the seat leans back along it
        m.rotation.x = -a;
        ride.y = TOP - Math.cos(a) * (L - 0.06); ride.z = Math.sin(a) * (L - 0.06); ride.tilt = -a;
      };
      update(0);
      return { obj: m, update, ride };
    };
    return { hard: h, soft: s, dyn };
  },

  ga_slide: (p): Model => {
    const bed = colorP(p, 'c0', '#FFC4DC'), ladder = colorP(p, 'c1', '#FFE27A'), rail = colorP(p, 'c2', '#A8DDF5');
    const h = new Geo();
    const Y = 0.86, W = 0.46;
    // platform and its four legs
    lbox(h, 0.46, 0.07, 0.62, { at: [-0.5, Y, 0], c: grad2(ladder, 0.18, 0.12) }, 0.025);
    for (const x of [-0.68, -0.32]) for (const z of [-0.26, 0.26]) post(h, x, z, Y - 0.02, 0.036, ladder);
    for (const z of [-0.26, 0.26]) bar(h, [-0.68, 0.18, z], [-0.32, 0.62, z], 0.02, lighten(ladder, 0.24));
    // rounded side rails with a star
    for (const z of [-0.285, 0.285]) {
      h.tube([[-0.7, Y, z], [-0.7, Y + 0.3, z], [-0.62, Y + 0.4, z], [-0.42, Y + 0.4, z], [-0.31, Y + 0.3, z], [-0.31, Y, z]], 0.026, { c: { y: [rail, lighten(rail, 0.24)] } }, 18, 7);
      star5(h, 0.085, 0.034, { at: [-0.505, Y + 0.2, z], c: grad2(GOLD, 0.1, 0.16) });
      h.cyl(0.014, 0.014, 0.4, { at: [-0.505, Y + 0.2, z], c: rail }, 6);
    }
    // ladder
    for (const z of [-0.2, 0.2]) h.tube([[-0.95, 0.02, z], [-0.82, 0.5, z], [-0.72, Y, z], [-0.69, Y + 0.26, z]], 0.026, { c: { y: [shade(ladder, 0.12), lighten(ladder, 0.12)] } }, 10, 7);
    for (let i = 0; i < 4; i++) {
      const t = (i + 0.7) / 4.4, y = Y * t, x = -0.945 + 0.225 * t;
      lbox(h, 0.1, 0.034, 0.42, { at: [x, y, 0], c: grad2(lighten(rail, 0.1), 0.14, 0.12) }, 0.014);
    }
    // the bed: one smooth slope with plump borders
    const line: [number, number][] = [[-0.34, Y + 0.03], [-0.2, Y + 0.015], [-0.02, Y - 0.12], [0.2, Y - 0.34], [0.42, Y - 0.55], [0.62, 0.17], [0.8, 0.115], [0.96, 0.115]];
    const curve = new THREE.CatmullRomCurve3(line.map(([x, y]) => new THREE.Vector3(x, y, 0))).getPoints(22);
    const ribbon = (lo: number, hi: number): [number, number][] => {
      const up: [number, number][] = [], dn: [number, number][] = [];
      curve.forEach((q, i) => {
        const a = curve[Math.max(0, i - 1)], b = curve[Math.min(curve.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l;
        up.push([q.x + nx * hi, q.y + ny * hi]); dn.push([q.x + nx * lo, q.y + ny * lo]);
      });
      return [...dn, ...up.reverse()];
    };
    h.extrude(ribbon(-0.03, 0.012), W, { c: { y: [lighten(bed, 0.06), lighten(bed, 0.2)] } }, 0.008, 1);
    for (const z of [-W / 2, W / 2]) h.extrude(ribbon(-0.045, 0.1), 0.055, { at: [0, 0, z], c: { y: [shade(bed, 0.12), lighten(bed, 0.06)] } }, 0.016, 1);
    for (const z of [-0.17, 0.17]) bar(h, [0.58, 0.015, z], [0.5, 0.26, z], 0.026, rail);
    // a landing mat so the end reads soft
    lbox(h, 0.2, 0.035, 0.6, { at: [0.88, 0.018, 0], c: grad2(rail, 0.12, 0.2) }, 0.016);
    // pennant on the high side
    h.cyl(0.011, 0.011, 0.34, { at: [-0.68, Y + 0.44, -0.285], c: '#FDFBFF' }, 6);
    h.extrude([[0, 0.075], [0.17, 0], [0, -0.075]], 0.014, { at: [-0.665, Y + 0.54, -0.285], c: grad2(GOLD, 0.06, 0.14) }, 0.004, 1);
    return { hard: h };
  },

  ga_sandbox: (p, rnd): Model => {
    const wood = colorP(p, 'c0', '#FFC9A3'), sand = colorP(p, 'c1', SAND), tool = colorP(p, 'c2', '#7FD6D9');
    const h = new Geo(), s = new Geo();
    const H = 0.15, E = 0.7;
    for (const [x, z, w, d] of [[0, -E, 1.4, 0.09], [0, E, 1.4, 0.09], [-E, 0, 0.09, 1.4], [E, 0, 0.09, 1.4]] as const) {
      lbox(h, w, H, d, { at: [x, H / 2, z], c: grad2(wood, 0.22, 0.08) }, 0.025);
      lbox(h, w + 0.02, 0.028, d + 0.05, { at: [x, H + 0.004, z], c: grad2(lighten(wood, 0.24), 0.08, 0.06) }, 0.012);
    }
    for (const x of [-E, E]) for (const z of [-E, E]) {
      h.cyl(0.085, 0.092, H + 0.05, { at: [x, (H + 0.05) / 2, z], c: grad2(wood, 0.22, 0.12) }, 12);
      star5(h, 0.05, 0.02, { at: [x, H + 0.055, z], rot: [-PI / 2, 0, 0], c: lighten(tool, 0.3) });
    }
    // sand with soft dunes
    const top = new THREE.PlaneGeometry(1.34, 1.34, 14, 14).rotateX(-PI / 2);
    const V = top.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < V.count; i++) {
      const x = V.getX(i), z = V.getZ(i), edge = 1 - Math.max(Math.abs(x), Math.abs(z)) / 0.67;
      V.setY(i, 0.095 + Math.min(1, edge * 3) * (0.018 * Math.sin(x * 7 + z * 4) + 0.014 * Math.cos(z * 9 - x * 3)) + 0.03 * Math.exp(-((x + 0.16) ** 2 + (z + 0.2) ** 2) * 9));
    }
    top.computeVertexNormals();
    h.add(top, { c: { fn: v => mix(shade(sand, 0.08), lighten(sand, 0.24), Math.min(1, Math.max(0, (v.y - 0.075) / 0.06))) } });
    // the castle
    const wet = shade(sand, 0.1), cs = { y: [shade(wet, 0.12), lighten(sand, 0.12)] as [ColorLike, ColorLike] };
    const tower = (x: number, z: number, r: number, ht: number, y = 0.1): void => {
      h.cyl(r * 0.9, r, ht, { at: [x, y + ht / 2, z], c: cs }, 14);
      h.cyl(r * 1.04, r * 0.94, 0.03, { at: [x, y + ht + 0.005, z], c: lighten(sand, 0.14) }, 14);
      for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; lbox(h, 0.032, 0.036, 0.032, { at: [x + Math.cos(a) * r * 0.86, y + ht + 0.034, z + Math.sin(a) * r * 0.86], rot: [0, -a, 0], c: lighten(sand, 0.18) }, 0.008); }
    };
    tower(-0.2, -0.24, 0.13, 0.2); tower(0.08, -0.33, 0.09, 0.13); tower(-0.42, -0.02, 0.09, 0.12); tower(-0.2, -0.24, 0.075, 0.12, 0.31);
    bar(h, [-0.12, 0.13, -0.27], [0.04, 0.13, -0.33], 0.045, wet); bar(h, [-0.26, 0.12, -0.18], [-0.39, 0.12, -0.05], 0.045, wet);
    h.add(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 12, 1, false, PI / 2, PI), { at: [-0.175, 0.13, -0.115], rot: [PI / 2, 0, 0], c: shade(sand, 0.42) });
    for (const x of [-0.24, -0.16]) bead(h, { at: [x, 0.25, -0.128], s: [0.014, 0.02, 0.008], c: shade(sand, 0.42) }, 6, 4);
    h.cyl(0.007, 0.007, 0.16, { at: [-0.2, 0.54, -0.24], c: '#FDFBFF' }, 5);
    h.extrude([[0, 0.042], [0.105, 0], [0, -0.042]], 0.01, { at: [-0.193, 0.575, -0.24], c: '#FF9CC0' }, 0.003, 1);
    // bucket, shovel, a star made with a mould, a shell and a ball
    const b = new Geo();
    b.turned([[0, 0], [0.078, 0], [0.09, 0.07], [0.106, 0.14], [0.094, 0.142], [0.088, 0.12], [0, 0.115]], { c: { y: [shade(tool, 0.18), lighten(tool, 0.14)] } }, 16, 2);
    b.ring(0.102, 0.011, { at: [0, 0.138, 0], c: '#FFFFFF' }, 18, 5);
    b.disc(0.09, { at: [0, 0.122, 0], c: lighten(sand, 0.1) }, 14);
    b.hoop(0.098, 0.0085, { at: [0, 0.14, 0], rot: [0.5, 0, 0], c: '#FFFFFF' }, 14, 5, PI);
    heart5(b, 0.055, 0.014, { at: [0, 0.07, 0.094], c: '#FFFFFF' });
    h.merge(b, { at: [0.32, 0.1, 0.1], rot: [0, 0.4, -0.06] });
    const v = new Geo();
    v.cyl(0.013, 0.013, 0.2, { at: [0, 0.1, 0], c: '#FFE27A' }, 7);
    v.hoop(0.034, 0.012, { at: [0, 0.225, 0], c: '#FFE27A' }, 12, 5);
    v.box(0.09, 0.11, 0.022, { at: [0, -0.03, 0], c: grad2(tool, 0.12, 0.2) }, 0.01);
    h.merge(v, { at: [0.12, 0.16, 0.36], rot: [-0.5, 0.5, 0.42] });
    star5(h, 0.085, 0.05, { at: [-0.14, 0.13, 0.34], rot: [-PI / 2, 0, 0.3], c: cs });
    for (let i = 0; i < 5; i++) bead(h, { at: [-0.44 + i * 0.022, 0.118, 0.32], rot: [0, 0, (i - 2) * 0.32], s: [0.016, 0.02, 0.036], c: i % 2 ? '#FFC4DC' : '#FFF0F6' }, 6, 4);
    s.ball(0.085, { at: [0.45, 0.17, -0.32], c: { fn: q => (Math.floor(((Math.atan2(q.z, q.x) + PI) / TAU) * 6) % 2 ? col('#FFFFFF') : col('#FF9E8A')) } }, 18);
    for (let i = 0; i < 6; i++) bead(h, { at: [(rnd() - 0.5) * 1.1, 0.1, 0.2 + rnd() * 0.35], s: [0.018, 0.012, 0.018], c: shade(sand, 0.16) }, 5, 3);
    return { hard: h, soft: s };
  },

  ga_trampoline: (p): Model => {
    const mat = colorP(p, 'c0', '#A8DDF5'), edge = colorP(p, 'c1', '#FF9CC0'), legs = colorP(p, 'c2', '#FDFBFF');
    const h = new Geo();
    const R = 0.66, Y = 0.34;
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.5) / 6) * TAU, x = Math.sin(a) * (R - 0.02), z = Math.cos(a) * (R - 0.02);
      bar(h, [x, 0.02, z], [x, Y, z], 0.032, legs, 8);
      bead(h, { at: [x, 0.02, z], s: [0.055, 0.024, 0.055], c: shade(edge, 0.1) }, 8, 5);
    }
    h.ring(R, 0.02, { at: [0, 0.1, 0], c: lighten(legs, 0.04) }, 30, 6);
    // padded ring in two colours
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      h.ring(R, 0.058, { at: [0, Y, 0], s: [1, 0.72, 1], rot: [0, a, 0], c: { y: [shade(i % 2 ? '#FFFFFF' : edge, 0.16), i % 2 ? '#FFFFFF' : lighten(edge, 0.12)] } }, 5, 9, TAU / 12);
    }
    const ride: Ride = { busy: false, y: Y, z: 0, tilt: 0, pose: 'jump' };
    const dyn = (): Dyn => {
      const g = new Geo();
      // a bowl one unit deep: scaling its height is how far the cloth gives way
      const rings = 6, seg = 32, pos: number[] = [], idx: number[] = [];
      for (let r = 0; r <= rings; r++) for (let k = 0; k <= seg; k++) { const u = r / rings, a = (k / seg) * TAU, d = u * (R - 0.035); pos.push(Math.cos(a) * d, u * u - 1, -Math.sin(a) * d); }
      for (let r = 0; r < rings; r++) for (let k = 0; k < seg; k++) { const a = r * (seg + 1) + k, b = a + seg + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
      const sh = new THREE.BufferGeometry();
      sh.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sh.setIndex(idx); sh.computeVertexNormals();
      g.add(sh, { c: { fn: v => { const d = Math.hypot(v.x, v.z) / R; return d > 0.8 ? lighten(mat, 0.3) : d > 0.72 ? col('#FFFFFF') : mix(lighten(mat, 0.1), mat, d); } } });
      const cloth = solo(g, false);
      cloth.position.y = Y + 0.008;
      const sg = new Geo();
      star5(sg, 0.23, 0.02, { rot: [-PI / 2, 0, 0], c: '#FFFFFF' });
      star5(sg, 0.16, 0.026, { rot: [-PI / 2, 0, 0], c: lighten(edge, 0.12) });
      const star = solo(sg, false);
      const grp = new THREE.Group();
      grp.add(cloth, star);
      let k = 0, phase = 0;
      const update = (dt: number): void => {
        k = toward(k, ride.busy ? 1 : 0, dt, 2.2);
        phase = (phase + dt * 1.12) % 1;
        // up in the air most of the time, a short deep push into the cloth
        const air = phase < 0.72 ? Math.sin((phase / 0.72) * PI) : 0, push = phase >= 0.72 ? Math.sin(((phase - 0.72) / 0.28) * PI) : 0;
        const dip = 0.022 + k * push * 0.17 + (ride.busy ? 0.02 : 0);
        cloth.scale.y = dip;
        star.position.y = Y + 0.012 - dip + 0.01;
        ride.y = Y - (dip - 0.022) + k * air * 0.42; ride.tilt = k * Math.sin(phase * TAU) * 0.08;
      };
      update(0);
      return { obj: grp, update, ride };
    };
    return { hard: h, dyn };
  },

  ga_treehouse: (p, rnd): Model => {
    const wall = colorP(p, 'c0', '#D9A877'), roof = colorP(p, 'c1', '#F2686A'), leaf = colorP(p, 'c2', LEAF);
    const h = new Geo(), s = new Geo();
    const bark = '#B97F5C', Y = 1.04;
    // the trunk goes up behind the hut and carries the crown
    s.taper([[0, 0, -0.06], [0.03, 0.4, -0.08], [-0.02, 1.0, -0.22], [0, 1.6, -0.42], [0.02, 2.0, -0.44]], t => (0.27 - 0.13 * t) * (t < 0.14 ? 1.45 - t * 3.2 : 1), { c: { y: [shade(bark, 0.22), lighten(bark, 0.1)] } }, 12, 12, false);
    for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.3; s.taper([[Math.cos(a) * 0.2, 0.16, -0.06 + Math.sin(a) * 0.2], [Math.cos(a) * 0.36, 0.05, -0.06 + Math.sin(a) * 0.36], [Math.cos(a) * 0.5, 0.0, -0.06 + Math.sin(a) * 0.5]], t => 0.085 * (1 - t * 0.75), { c: { y: [shade(bark, 0.24), bark] } }, 4, 7); }
    for (const [x, z] of [[-0.62, 0.42], [0.62, 0.42], [0.62, -0.42], [-0.62, -0.42]] as const) bar(h, [x * 0.18, 0.5, z * 0.2 - 0.06], [x, Y - 0.05, z], 0.045, shade(wall, 0.1), 7);
    // deck of planks with a rim
    for (let i = 0; i < 9; i++) {
      const x = -0.8 + i * 0.2, half = Math.sqrt(Math.max(0, 0.93 * 0.93 - x * x));
      lbox(h, 0.19, 0.05, half * 1.84, { at: [x, Y, 0], c: grad2(mix(wall, i % 2 ? '#FFFFFF' : WOOD_D, 0.14), 0.18, 0.1) }, 0.016);
    }
    h.ring(0.9, 0.036, { at: [0, Y - 0.012, 0], s: [1, 1, 0.99], c: shade(wall, 0.2) }, 36, 7);
    // rail, open where the ladder arrives
    const rail = lighten(wall, 0.3), RR = 0.86, a0 = 0.62, a1 = TAU - 0.02; // angle from +z toward +x
    const ra = (a: number, y: number): V3 => [Math.sin(a) * RR, y, Math.cos(a) * RR];
    const pts: V3[] = [];
    for (let i = 0; i <= 26; i++) pts.push(ra(a0 + ((a1 - a0) * i) / 26, Y + 0.3));
    h.tube(pts, 0.024, { c: { y: [rail, lighten(rail, 0.2)] } }, 52, 6);
    for (let i = 0; i <= 13; i++) { const q = ra(a0 + ((a1 - a0) * i) / 13, 0); post(h, q[0], q[2], 0.3, 0.02, rail, Y); }
    // the hut
    const W = 0.94, D = 0.7, H = 0.56, z0 = -0.08, base = Y + 0.02;
    cbox(h, W, H, D, { at: [0, base + H / 2, z0], c: { y: [shade(wall, 0.12), lighten(wall, 0.16)] } }, 0.03);
    for (let i = 1; i < 5; i++) pbox(h, W + 0.006, 0.01, D + 0.006, { at: [0, base + (H * i) / 5, z0], c: shade(wall, 0.2) });
    const big = new Geo();
    gableEnd(big, W / 0.42, D / 0.42, 0, 0.98, lighten(wall, 0.12));
    gableRoof(big, W / 0.42, D / 0.42, 0, 0.98, roof, { over: 0.3, overZ: 0.26, thick: 0.2, tiles: 4 });
    h.merge(big, { at: [0, base + H, z0], s: 0.42 });
    // door with a heart, a round glowing window, a lamp
    const zf = z0 + D / 2;
    const arch = (w: number, ht: number): THREE.Shape => { const r = w / 2, q = new THREE.Shape(); q.moveTo(-r, 0); q.lineTo(r, 0); q.lineTo(r, ht - r); q.absarc(0, ht - r, r, 0, PI, false); q.lineTo(-r, 0); return q; };
    h.extrude(arch(0.3, 0.46), 0.03, { at: [0.2, base, zf + 0.006], c: '#FFF6E4' }, 0.008, 5);
    h.extrude(arch(0.24, 0.42), 0.05, { at: [0.2, base, zf + 0.006], c: grad2(roof, 0.12, 0.12) }, 0.01, 5);
    heart5(h, 0.085, 0.016, { at: [0.2, base + 0.27, zf + 0.036], c: LAMP, glow: 1 });
    bead(h, { at: [0.28, base + 0.17, zf + 0.036], s: 0.014, c: GOLD }, 6, 4);
    h.cyl(0.105, 0.105, 0.035, { at: [-0.22, base + 0.3, zf + 0.008], rot: [PI / 2, 0, 0], c: LAMP, glow: 1.1 }, 18);
    h.hoop(0.105, 0.022, { at: [-0.22, base + 0.3, zf + 0.022], c: '#FFF6E4' }, 20, 6);
    pbox(h, 0.21, 0.016, 0.03, { at: [-0.22, base + 0.3, zf + 0.02], c: '#FFF6E4' }); pbox(h, 0.016, 0.21, 0.03, { at: [-0.22, base + 0.3, zf + 0.02], c: '#FFF6E4' });
    lbox(h, 0.26, 0.05, 0.07, { at: [-0.22, base + 0.16, zf + 0.035], c: grad2(WOOD, 0.16, 0.08) }, 0.014);
    for (let i = 0; i < 4; i++) { bead(s, { at: [-0.31 + i * 0.06, base + 0.2, zf + 0.04], s: 0.028, c: LEAF }, 6, 4); bead(s, { at: [-0.31 + i * 0.06, base + 0.228, zf + 0.05], s: 0.02, c: i % 2 ? '#FFE27A' : '#FF9CC0' }, 6, 4); }
    pbox(h, 0.1, 0.1, 0.012, { at: [0, base + H + 0.18, zf + 0.012], c: '#FFF6E4' });
    star5(h, 0.075, 0.03, { at: [0, base + H + 0.18, zf + 0.026], c: GOLD });
    // ladder at the front left opening
    const lx = Math.sin(0.3) * 0.88, lz = Math.cos(0.3) * 0.86;
    const L = new Geo();
    for (const x of [-0.13, 0.13]) L.cyl(0.026, 0.028, 1.2, { at: [x, 0.58, 0], c: { y: [shade(wall, 0.16), lighten(wall, 0.18)] } }, 7);
    for (let i = 0; i < 6; i++) L.cyl(0.02, 0.02, 0.27, { at: [0, 0.14 + i * 0.17, 0], rot: [0, 0, PI / 2], c: lighten(wall, 0.3) }, 6);
    h.merge(L, { at: [lx, 0, lz + 0.06], rot: [-0.09, 0.3, 0] });
    // crown: behind, above and at both sides of the roof
    crown(s, [0.0, 2.2, -0.5], 0.5, rnd, leaf, 7, 0.12);
    crown(s, [-0.62, 1.86, -0.42], 0.34, rnd, lighten(leaf, 0.05), 5, 0.12);
    crown(s, [0.64, 1.9, -0.44], 0.36, rnd, shade(leaf, 0.04), 5, 0.12);
    // lights from the crown to the rail, a tin bucket on a rope
    bulbs(h, [-0.72, 1.84, -0.1], [-0.66, Y + 0.32, 0.55], 0.06, 5);
    bulbs(h, [-0.5, base + H - 0.02, zf + 0.12], [0.5, base + H - 0.02, zf + 0.12], 0.07, 7);
    h.cyl(0.006, 0.006, 0.62, { at: [0.8, Y - 0.24, 0.32], c: ROPE }, 5);
    h.turned([[0, 0], [0.055, 0], [0.072, 0.11], [0.064, 0.112], [0, 0.1]], { at: [0.8, 0.36, 0.32], c: grad2('#A8DDF5', 0.16, 0.14) }, 12, 2);
    h.hoop(0.066, 0.006, { at: [0.8, 0.47, 0.32], c: '#8D7BA6' }, 12, 4, PI);
    for (const [x, z] of [[-0.6, 0.55], [0.55, 0.6], [-0.72, -0.3]] as const) for (let k = 0; k < 4; k++) s.cone(0.016, 0.1 + rnd() * 0.05, { at: [x + (k - 1.5) * 0.028, 0.05, z + rnd() * 0.04], rot: [0, 0, (k - 1.5) * -0.3], c: { y: [STEM, LEAF_L] }, sway: [0, 0.1] }, 4);
    return { hard: h, soft: s };
  },

  // ───────────────────────── to sit ─────────────────────────

  ga_bench: (p): Model => {
    const wood = colorP(p, 'c0', '#D9A877'), iron = colorP(p, 'c1', '#B4A7CC'), pad = colorP(p, 'c2', '#FF9CC0');
    const h = new Geo();
    const c = grad2(wood, 0.2, 0.12);
    for (let i = 0; i < 3; i++) lbox(h, 0.94, 0.04, 0.105, { at: [0, 0.31, -0.1 + i * 0.115], c }, 0.016);
    // curled sides: one piece from the arm to the foot
    for (const x of [-0.42, 0.42]) {
      h.tube([[x, 0.02, 0.2], [x, 0.12, 0.15], [x, 0.29, 0.17], [x, 0.44, 0.2], [x, 0.5, 0.13], [x, 0.49, -0.06], [x, 0.52, -0.17]], 0.021, { c: { y: [shade(iron, 0.18), lighten(iron, 0.14)] } }, 22, 7);
      h.tube([[x, 0.02, -0.22], [x, 0.16, -0.14], [x, 0.3, -0.15], [x, 0.5, -0.18], [x, 0.7, -0.215]], 0.021, { c: { y: [shade(iron, 0.18), lighten(iron, 0.14)] } }, 16, 7);
      h.hoop(0.05, 0.013, { at: [x, 0.4, 0.13], rot: [0, PI / 2, 0], c: lighten(iron, 0.14) }, 14, 5);
      for (const z of [-0.22, 0.2]) bead(h, { at: [x, 0.018, z], s: [0.03, 0.018, 0.034], c: shade(iron, 0.16) }, 7, 4);
      bead(h, { at: [x, 0.715, -0.218], s: 0.032, c: GOLD }, 7, 5);
    }
    // the back: two rails with little bars and a heart
    for (const y of [0.45, 0.66]) lbox(h, 0.86, y > 0.6 ? 0.07 : 0.05, 0.034, { at: [0, y, -0.175 - (y - 0.45) * 0.16], rot: [-0.15, 0, 0], c }, 0.014);
    for (const x of [-0.31, -0.21, 0.21, 0.31]) h.cyl(0.013, 0.013, 0.18, { at: [x, 0.555, -0.192], rot: [-0.15, 0, 0], c: lighten(iron, 0.14) }, 6);
    heart5(h, 0.17, 0.03, { at: [0, 0.555, -0.19], rot: [-0.15, 0, 0], c: grad2(pad, 0.12, 0.14) });
    h.box(0.76, 0.06, 0.3, { at: [0, 0.35, 0.015], c: grad2(lighten(pad, 0.14), 0.14, 0.12) }, 0.028);
    for (const x of [-0.24, 0, 0.24]) bead(h, { at: [x, 0.38, 0.015], s: [0.014, 0.006, 0.014], c: '#FFFFFF' }, 6, 3);
    h.box(0.2, 0.18, 0.07, { at: [-0.28, 0.45, -0.08], rot: [-0.3, 0.2, 0.1], c: grad2('#FFF6E4', 0.12, 0) }, 0.034);
    return { hard: h };
  },

  ga_picnic: (p): Model => {
    const wood = colorP(p, 'c0', '#D9A877'), cloth = colorP(p, 'c1', '#FDFBFF'), ink = colorP(p, 'c2', '#F0606A');
    const h = new Geo();
    const TOP = 0.52, W = 1.42, D = 0.8;
    for (const z of [-0.41, 0.41]) lbox(h, 1.36, 0.045, 0.16, { at: [0, 0.255, z], c: grad2(lighten(wood, 0.08), 0.18, 0.12) }, 0.02);
    for (const x of [-0.5, 0.5]) {
      for (const k of [-1, 1]) bar(h, [x, 0.02, k * 0.36], [x, TOP - 0.05, k * -0.18], 0.032, wood, 7);
      bar(h, [x, 0.225, -0.42], [x, 0.225, 0.42], 0.026, shade(wood, 0.06));
      for (const z of [-0.36, 0.36]) bead(h, { at: [x, 0.018, z], s: [0.045, 0.02, 0.045], c: shade(wood, 0.28) }, 7, 4);
    }
    lbox(h, W, 0.05, D, { at: [0, TOP - 0.04, 0], c: grad2(wood, 0.2, 0.1) }, 0.018);
    // gingham cloth: squares on top, scallops hanging in front and behind
    const nx = 13, nz = 7, cw = W / nx, cd = (D + 0.03) / nz;
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) h.quad(cw * 1.002, cd * 1.002, { at: [-W / 2 + cw * (i + 0.5), TOP, -(D + 0.03) / 2 + cd * (j + 0.5)], rot: [-PI / 2, 0, 0], c: mix(cloth, ink, (i % 2 ? 0 : 0.45) + (j % 2 ? 0 : 0.45)) });
      const c = mix(cloth, ink, i % 2 ? 0 : 0.6);
      for (const k of [-1, 1]) {
        pbox(h, cw * 1.002, 0.07, 0.014, { at: [-W / 2 + cw * (i + 0.5), TOP - 0.034, k * (D / 2 + 0.014)], c });
        h.add(new THREE.CylinderGeometry(cw / 2, cw / 2, 0.014, 9, 1, false, -PI / 2, PI), { at: [-W / 2 + cw * (i + 0.5), TOP - 0.068, k * (D / 2 + 0.014)], rot: [PI / 2, 0, 0], c: { y: [shade(c, 0.1), c] } });
      }
    }
    for (const k of [-1, 1]) for (let j = 0; j < nz; j++) pbox(h, 0.014, 0.08, cd * 1.002, { at: [k * (W / 2 + 0.006), TOP - 0.039, -(D + 0.03) / 2 + cd * (j + 0.5)], c: mix(cloth, ink, j % 2 ? 0 : 0.6) });
    return { hard: h };
  },

  ga_kiosk: (p): Model => {
    const roof = colorP(p, 'c0', '#FF9CC0'), posts = colorP(p, 'c1', '#FDFBFF'), floor = colorP(p, 'c2', '#D9A877');
    const h = new Geo(), s = new Geo();
    const N = 8, R = 0.86, EAVE = 1.52, off = PI / N;
    const at = (i: number, r: number, y: number): V3 => { const a = off + (i / N) * TAU; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
    // floor, with a step at the front (the side i = N−1 … 0 faces +z)
    h.cyl(0.95, 0.98, 0.12, { at: [0, 0.06, 0], rot: [0, off, 0], c: { y: [shade(floor, 0.22), lighten(floor, 0.06)] } }, N);
    h.cyl(0.88, 0.88, 0.012, { at: [0, 0.124, 0], rot: [0, off, 0], c: { fn: v => mix(lighten(floor, 0.24), floor, Math.round((v.x + 1) * 7) % 2 ? 0.2 : 0.65) } }, N);
    for (let i = 0; i < 8; i++) pbox(h, 0.012, 0.004, 1.5 - Math.abs(i - 3.5) * 0.1, { at: [-0.7 + i * 0.2, 0.132, 0], c: shade(floor, 0.14) });
    lbox(h, 0.52, 0.06, 0.18, { at: [0, 0.03, 0.93], c: grad2(lighten(floor, 0.1), 0.18, 0.1) }, 0.02);
    for (let i = 0; i < N; i++) {
      const a = at(i, R, 0), b = at((i + 1) % N, R, 0);
      h.turned([[0.05, 0], [0.05, 0.06], [0.03, 0.1], [0.032, 0.7], [0.028, 1.28], [0.045, 1.34], [0.045, 1.4]], { at: [a[0], 0.12, a[2]], c: { y: [shade(posts, 0.14), lighten(posts, 0.04)] } }, 9, 2);
      // little curved brackets under the eave
      const mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2;
      h.tube([[a[0], EAVE - 0.2, a[2]], [a[0] * 0.75 + mx * 0.25, EAVE - 0.075, a[2] * 0.75 + mz * 0.25], [mx, EAVE - 0.04, mz], [b[0] * 0.75 + mx * 0.25, EAVE - 0.075, b[2] * 0.75 + mz * 0.25], [b[0], EAVE - 0.2, b[2]]], 0.014, { c: posts }, 12, 5);
      if (i !== N - 1) { // the front stays open
        bar(h, [a[0], 0.5, a[2]], [b[0], 0.5, b[2]], 0.026, lighten(roof, 0.26));
        bar(h, [a[0], 0.2, a[2]], [b[0], 0.2, b[2]], 0.018, posts);
        for (let k = 1; k < 5; k++) { const t = k / 5; h.cyl(0.011, 0.011, 0.3, { at: [a[0] + (b[0] - a[0]) * t, 0.35, a[2] + (b[2] - a[2]) * t], c: posts }, 5); }
      }
      bead(h, { at: [mx * 1.13, EAVE - 0.1, mz * 1.13], s: [0.032, 0.038, 0.032], c: [LAMP, '#FFC4DC', '#BFE9FF', '#FFE27A'][i % 4], glow: 1.6 }, 8, 6);
    }
    // striped roof in two slopes, scallops on the eave
    const st = 16, da = TAU / st;
    for (let i = 0; i < st; i++) {
      const c = i % 2 ? '#FFFFFF' : roof, k = off + i * da;
      wedge(h, 0.44, 1.0, 0.36, k, da * 1.002, { at: [0, EAVE + 0.18, 0], c: { y: [shade(c, 0.1), c] } }, 2);
      wedge(h, 0.05, 0.44, 0.3, k, da * 1.002, { at: [0, EAVE + 0.51, 0], c: { y: [c, lighten(c, 0.12)] } }, 2);
      const a = k + da / 2;
      const sc = new Geo();
      sc.add(new THREE.CylinderGeometry(0.195, 0.195, 0.03, 10, 1, false, -PI / 2, PI), { rot: [PI / 2, 0, 0], s: [1, 1, 0.55], c: { y: [shade(c, 0.06), c] } });
      h.merge(sc, { at: [Math.sin(a) * 0.985, EAVE + 0.004, Math.cos(a) * 0.985], rot: [0, a, 0] });
    }
    h.cyl(0.96, 0.98, 0.02, { at: [0, EAVE + 0.004, 0], c: shade(roof, 0.3) }, 24);
    h.turned([[0.07, 0], [0.05, 0.05], [0.026, 0.08], [0.046, 0.13], [0, 0.17]], { at: [0, EAVE + 0.64, 0], c: grad2(GOLD, 0.12, 0.14) }, 10, 3);
    star5(h, 0.09, 0.035, { at: [0, EAVE + 0.87, 0], c: grad2(GOLD, 0.06, 0.2), glow: 0.4 });
    // inside: a round table with a teapot and a lantern
    h.turned([[0.13, 0], [0.13, 0.02], [0.03, 0.05], [0.028, 0.26], [0.25, 0.29], [0.26, 0.315], [0, 0.318]], { at: [0, 0.13, -0.05], c: { y: [shade(posts, 0.1), posts] } }, 20, 2);
    h.ball(0.066, { at: [-0.04, 0.505, -0.05], s: [1.1, 0.92, 1], c: grad2(roof, 0.12, 0.16) }, 12);
    bead(h, { at: [-0.04, 0.572, -0.05], s: 0.018, c: GOLD }, 6, 4);
    h.taper([[0.02, 0.5, -0.05], [0.06, 0.52, -0.05], [0.085, 0.555, -0.05]], t => 0.016 - 0.007 * t, { c: roof }, 4, 6);
    h.hoop(0.036, 0.009, { at: [-0.115, 0.505, -0.05], c: roof }, 12, 5);
    for (const [x, z] of [[0.12, 0.04], [-0.12, 0.1]] as const) { h.cyl(0.03, 0.02, 0.036, { at: [x, 0.466, z], c: '#FFFFFF' }, 10); h.cyl(0.045, 0.04, 0.008, { at: [x, 0.45, z], c: lighten(roof, 0.4) }, 12); }
    h.cyl(0.006, 0.006, 0.2, { at: [0, EAVE - 0.12, 0], c: '#8D7BA6' }, 5);
    h.ball(0.085, { at: [0, EAVE - 0.28, 0], s: [1, 1.12, 1], c: { y: [mix(LAMP, '#FFD08A', 0.4), LAMP] }, glow: 1.6 }, 12);
    // flowers at the foot of the posts by the entrance
    for (const i of [0, N - 1]) {
      const q = at(i, 0.97, 0);
      s.ball(0.085, { at: [q[0], 0.075, q[2] - 0.02], s: [1.1, 0.9, 0.9], c: { y: [shade(LEAF, 0.2), LEAF_L] } }, 9);
      for (let k = 0; k < 6; k++) { const a = k * 2.4; rose(s, [q[0] + Math.cos(a) * 0.055, 0.12 + (k % 3) * 0.02, q[2] - 0.02 + Math.sin(a) * 0.055], 0.026, k % 2 ? roof : '#FFFFFF', [Math.cos(a), 1.2, Math.sin(a)], 0); }
    }
    return { hard: h, soft: s };
  },

  ga_campfire: (p, rnd): Model => {
    const stone = colorP(p, 'c0', '#D6CCE2'), log = colorP(p, 'c1', '#B97F5C'), fire = colorP(p, 'c2', '#F7A54C');
    const h = new Geo();
    h.cyl(0.3, 0.32, 0.02, { at: [0, 0.01, 0], c: '#7C6478' }, 18);
    for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU, k = 0.85 + rnd() * 0.3; bead(h, { at: [Math.cos(a) * 0.32, 0.04, Math.sin(a) * 0.32], rot: [0, -a, 0], s: [0.066 * k, 0.062 * k, 0.092 * k], c: grad2(mix(stone, '#FFFFFF', rnd() * 0.3), 0.22, 0.1) }, 8, 6); }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + 0.3, dx = Math.cos(a), dz = Math.sin(a);
      h.taper([[dx * 0.24, 0.035, dz * 0.24], [dx * 0.12, 0.11, dz * 0.12], [dx * -0.03, 0.2, dz * -0.03]], () => 0.034, { c: { y: [shade(log, 0.24), lighten(log, 0.12)] } }, 3, 8);
      bead(h, { at: [dx * 0.255, 0.033, dz * 0.255], s: 0.03, c: lighten(log, 0.42) }, 7, 5);
    }
    // embers
    for (let i = 0; i < 7; i++) { const a = i * 2.4; bead(h, { at: [Math.cos(a) * 0.09, 0.035, Math.sin(a) * 0.09], s: [0.036, 0.024, 0.036], c: '#FF7A5C', glow: 1.4 }, 6, 4); }
    // three sticks with a marshmallow each, leaning toward the fire
    for (const a of [0.5, 2.3, 4.5]) {
      const x = Math.cos(a), z = Math.sin(a);
      h.taper([[x * 0.46, 0.0, z * 0.46], [x * 0.37, 0.24, z * 0.37], [x * 0.24, 0.42, z * 0.24]], () => 0.0095, { c: WOOD_D }, 3, 5);
      h.capsule(0.03, 0.026, { at: [x * 0.225, 0.435, z * 0.225], rot: [Math.sin(a) * 0.55, 0, -Math.cos(a) * -0.55], c: { y: ['#F5D9B8', '#FFFDF6'] } }, 9);
    }
    const dyn = (): Dyn => {
      const flame = (r: number, ht: number, c: ColorLike, glow: number): THREE.Mesh => {
        const g = new Geo();
        g.turned([[0, 0], [r * 0.8, ht * 0.08], [r, ht * 0.26], [r * 0.66, ht * 0.55], [r * 0.24, ht * 0.82], [0, ht]], { c: { y: [c, lighten(c, 0.3)] }, glow }, 10, 3);
        return solo(g, false);
      };
      const list: [THREE.Mesh, number, number, number][] = [
        [flame(0.115, 0.4, fire, 1.5), 0, 0, 0], [flame(0.075, 0.27, mix(fire, '#FF7A5C', 0.5), 1.4), 0.085, 0.03, 1.7], [flame(0.07, 0.25, mix(fire, '#FF7A5C', 0.3), 1.4), -0.08, -0.03, 3.1],
        [flame(0.07, 0.25, '#FFE27A', 1.9), 0.01, 0.045, 4.4], [flame(0.055, 0.2, mix(fire, '#FF7A5C', 0.6), 1.4), 0.0, -0.085, 5.6],
      ];
      const grp = new THREE.Group();
      for (const [m, x, z] of list) { m.position.set(x, 0.05, z); grp.add(m); }
      const sg = new Geo();
      bead(sg, { s: 0.011, c: '#FFD98A', glow: 2 }, 5, 4);
      const sparks = swarm(sg.build(), 7, (i, t, q, _e, k) => {
        const u = (t * (0.42 + (i % 3) * 0.06) + i * 0.143) % 1, a = i * 2.4 + u * 2;
        q.set(Math.cos(a) * (0.03 + u * 0.09), 0.2 + u * 0.55, Math.sin(a) * (0.03 + u * 0.09)); k.setScalar(1.2 * (1 - u) * Math.min(1, u * 9));
      });
      grp.add(sparks.obj);
      const update = (dt: number, t: number): void => {
        for (const [m, , , ph] of list) {
          const f = Math.sin(t * 9 + ph) * 0.5 + Math.sin(t * 14.3 + ph * 2) * 0.5;
          m.scale.set(1 - f * 0.07, 1 + f * 0.13, 1 - f * 0.07);
          m.rotation.set(Math.sin(t * 6.1 + ph) * 0.07, t * 0.6 + ph, Math.cos(t * 7.2 + ph) * 0.07);
        }
        sparks.update?.(dt, t);
      };
      update(0, 0);
      return { obj: grp, update };
    };
    return { hard: h, dyn };
  },

  // ───────────────────────── little buildings and garden things ─────────────────────────

  ga_arch: (p, rnd): Model => {
    const wood = colorP(p, 'c0', '#FDFBFF'), leaf = colorP(p, 'c1', MOSS), c = colorP(p, 'c2', '#FF9CC0');
    const h = new Geo(), s = new Geo();
    const X = 0.6, SP = 1.1, R = X; // springing height of the half circle
    const pt = (t: number, r = 0, z = 0): V3 => { // t from the left foot, over the top, to the right foot
      const Lh = SP, La = PI * R, d = t * (Lh * 2 + La);
      if (d < Lh) return [-X - r, d, z];
      if (d > Lh + La) return [X + r, Lh * 2 + La - d, z];
      const a = PI - (d - Lh) / R; return [Math.cos(a) * (R + r), SP + Math.sin(a) * (R + r), z];
    };
    for (const z of [-0.17, 0.17]) { const q: V3[] = []; for (let i = 0; i <= 30; i++) q.push(pt(i / 30, 0, z)); h.tube(q, 0.03, { c: { y: [shade(wood, 0.16), wood] } }, 54, 7); }
    for (let i = 0; i <= 22; i++) { const q = pt(0.03 + (i / 22) * 0.94); lbox(h, 0.026, 0.026, 0.34, { at: q, c: grad2(wood, 0.1, 0) }, 0.008); }
    // lattice on both sides
    for (const x of [-X, X]) for (let i = 0; i < 4; i++) for (const k of [-1, 1]) bar(h, [x, 0.12 + i * 0.25, k * 0.15], [x, 0.37 + i * 0.25, -k * 0.15], 0.011, wood, 5);
    for (const x of [-X, X]) for (const z of [-0.17, 0.17]) bead(h, { at: [x, 0.02, z], s: [0.05, 0.026, 0.05], c: shade(wood, 0.2) }, 8, 4);
    // leaves thick on top, thinner toward the ground, roses between them
    const lo = shade(leaf, 0.22), hi = mix(lighten(leaf, 0.3), '#FFFFD0', 0.25);
    for (let i = 0; i < 230; i++) {
      const t = 0.03 + ((i + rnd()) / 230) * 0.94, top = Math.sin(t * PI), a = rnd() * TAU;
      const r = (0.036 + (i % 5) * 0.006) * (0.75 + top * 0.6);
      const q = pt(t, 0.012 + Math.cos(a) * (0.04 + top * 0.035), Math.sin(a) * 0.19);
      s.ball(r, { at: q, s: [1, 0.85, 1], c: { fn: (_v, n) => mix(lo, hi, Math.min(1, Math.max(0, 0.25 + n.y * 0.35 + top * 0.3 + (i % 3) * 0.08))) }, sway: 0.03 + top * 0.04 }, 6);
    }
    for (let i = 0; i < 44; i++) {
      const t = 0.045 + (i / 43) * 0.91, a = i * 2.39996 + 1, front = i % 3 !== 2, top = Math.sin(t * PI);
      const q = pt(t, 0.02 + Math.cos(a) * (0.045 + top * 0.03), front ? 0.21 + (i % 2) * 0.02 : -0.21);
      rose(s, q, 0.038 + (i % 3) * 0.009, i % 4 === 1 ? lighten(c, 0.5) : i % 7 === 3 ? '#FFFFFF' : c, [Math.cos(a) * 0.4, 0.4, front ? 1 : -1], 0.05);
    }
    // a small wooden sign with a heart
    for (const x of [-0.1, 0.1]) h.cyl(0.006, 0.006, 0.13, { at: [x, SP + R - 0.1, 0.17], c: ROPE }, 4);
    lbox(h, 0.36, 0.13, 0.03, { at: [0, SP + R - 0.21, 0.17], c: grad2(WOOD_L, 0.16, 0.06) }, 0.02);
    heart5(h, 0.085, 0.018, { at: [0, SP + R - 0.21, 0.19], c });
    for (const x of [-0.11, 0.11]) bead(h, { at: [x, SP + R - 0.21, 0.188], s: [0.018, 0.018, 0.006], c: lighten(c, 0.4) }, 7, 4);
    for (const x of [-X, X]) for (let k = 0; k < 4; k++) s.cone(0.018, 0.12, { at: [x + (k - 1.5) * 0.035, 0.05, 0.2], rot: [0, 0, (k - 1.5) * -0.3], c: { y: [STEM, LEAF_L] }, sway: [0, 0.1] }, 4);
    return { hard: h, soft: s };
  },

  ga_well: (p, rnd): Model => {
    const stone = colorP(p, 'c0', '#D6CCE2'), roof = colorP(p, 'c1', '#C8A2F0'), pail = colorP(p, 'c2', WOOD_L);
    const h = new Geo(), s = new Geo();
    const R = 0.36;
    h.cyl(R * 0.98, R * 1.04, 0.42, { at: [0, 0.21, 0], c: shade(stone, 0.22) }, 20);
    // three courses of rounded stones
    for (let r = 0; r < 3; r++) for (let i = 0; i < 10; i++) {
      const a = ((i + (r % 2) * 0.5) / 10) * TAU, c = mix(stone, i % 3 ? '#FFFFFF' : '#A79BC4', 0.1 + rnd() * 0.18);
      lbox(h, 0.21, 0.125, 0.1, { at: [Math.sin(a) * R * 1.0, 0.07 + r * 0.135, Math.cos(a) * R * 1.0], rot: [0, a, 0], c: grad2(c, 0.18, 0.08) }, 0.036);
    }
    h.ring(R * 0.98, 0.062, { at: [0, 0.445, 0], s: [1, 0.72, 1], c: { y: [shade(stone, 0.1), lighten(stone, 0.26)] } }, 26, 8);
    h.disc(R * 0.86, { at: [0, 0.432, 0], c: { fn: v => mix('#8FE3EC', '#3E86B8', Math.min(1, Math.hypot(v.x, v.z) / (R * 0.8))) }, glow: 0.2 }, 22);
    for (const [x, z] of [[0.1, 0.08], [-0.12, 0.02], [0.02, -0.14]] as const) h.cyl(0.026, 0.026, 0.006, { at: [x, 0.437, z], c: GOLD, glow: 0.35 }, 10);
    for (const x of [-0.34, 0.34]) { post(h, x, 0, 0.86, 0.036, WOOD, 0.36); lbox(h, 0.1, 0.05, 0.1, { at: [x, 0.47, 0], c: grad(WOOD_D) }, 0.014); }
    const big = new Geo();
    gableEnd(big, 0.8 / 0.42, 0.42 / 0.42, 0, 0.72, WOOD_L);
    gableRoof(big, 0.8 / 0.42, 0.42 / 0.42, 0, 0.72, roof, { over: 0.24, overZ: 0.2, thick: 0.17, tiles: 3 });
    h.merge(big, { at: [0, 1.17, 0], s: 0.42 });
    // the crank with its rope and the bucket
    h.cyl(0.034, 0.034, 0.7, { at: [0, 0.98, 0], rot: [0, 0, PI / 2], c: grad2(WOOD, 0.2, 0.1) }, 9);
    for (let i = 0; i < 6; i++) h.hoop(0.038, 0.011, { at: [-0.06 + i * 0.024, 0.98, 0], rot: [0, PI / 2, 0], c: ROPE }, 12, 5);
    h.tube([[0.36, 0.98, 0], [0.43, 0.98, 0], [0.43, 0.88, 0], [0.48, 0.88, 0]], 0.014, { c: '#8D7BA6' }, 8, 6);
    h.cyl(0.008, 0.008, 0.26, { at: [0, 0.83, 0.03], c: ROPE }, 5);
    const b = new Geo();
    b.turned([[0, 0], [0.076, 0], [0.098, 0.15], [0.088, 0.152], [0.08, 0.13], [0, 0.125]], { c: { y: [shade(pail, 0.2), lighten(pail, 0.1)] } }, 14, 2);
    for (const y of [0.035, 0.115]) b.ring(0.082 + y * 0.12, 0.009, { at: [0, y, 0], c: '#8D7BA6' }, 16, 5);
    b.hoop(0.09, 0.007, { at: [0, 0.145, 0], c: '#8D7BA6' }, 12, 4, PI);
    h.merge(b, { at: [0, 0.5, 0.03], rot: [0, 0.5, 0] });
    for (let i = 0; i < 9; i++) { const a = i * 0.8 + 0.4; bead(s, { at: [Math.sin(a) * 0.43, 0.035, Math.cos(a) * 0.43], s: [0.05, 0.045, 0.05], c: { y: [shade(LEAF, 0.2), LEAF_L] } }, 6, 4); if (i % 2) bead(s, { at: [Math.sin(a) * 0.45, 0.078, Math.cos(a) * 0.45], s: 0.022, c: i % 4 === 1 ? '#FF9CC0' : '#FFE27A' }, 6, 4); }
    return { hard: h, soft: s };
  },

  ga_windmill: (p): Model => {
    const tower = colorP(p, 'c0', '#FDFBFF'), sail = colorP(p, 'c1', '#FF9CC0'), cap = colorP(p, 'c2', '#A8DDF5');
    const h = new Geo(), s = new Geo();
    h.cyl(0.4, 0.42, 0.09, { at: [0, 0.045, 0], c: grad2('#D6CCE2', 0.2, 0.1) }, 20);
    h.turned([[0.37, 0.08], [0.34, 0.3], [0.27, 0.95], [0.235, 1.35], [0.25, 1.4]], { c: { y: [shade(tower, 0.1), lighten(tower, 0.06)] } }, 22, 3);
    h.ring(0.35, 0.022, { at: [0, 0.3, 0], c: sail }, 24, 6);
    h.ring(0.27, 0.02, { at: [0, 0.96, 0], c: sail }, 22, 6);
    // cap like a flower bell
    h.turned([[0.31, 1.38], [0.3, 1.44], [0.26, 1.6], [0.15, 1.78], [0.04, 1.87], [0, 1.88]], { c: { y: [shade(cap, 0.14), lighten(cap, 0.16)] } }, 22, 3);
    h.ring(0.305, 0.032, { at: [0, 1.4, 0], c: lighten(cap, 0.36) }, 24, 7);
    bead(h, { at: [0, 1.92, 0], s: 0.042, c: GOLD }, 8, 6);
    // door, window, a heart over the door
    const arch = (w: number, ht: number): THREE.Shape => { const r = w / 2, q = new THREE.Shape(); q.moveTo(-r, 0); q.lineTo(r, 0); q.lineTo(r, ht - r); q.absarc(0, ht - r, r, 0, PI, false); q.lineTo(-r, 0); return q; };
    h.extrude(arch(0.23, 0.36), 0.05, { at: [0, 0.09, 0.345], rot: [-0.08, 0, 0], c: '#FFF6E4' }, 0.01, 5);
    h.extrude(arch(0.17, 0.31), 0.07, { at: [0, 0.09, 0.347], rot: [-0.08, 0, 0], c: grad2(WOOD, 0.16, 0.12) }, 0.01, 5);
    bead(h, { at: [0.05, 0.22, 0.38], s: 0.013, c: GOLD }, 6, 4);
    h.cyl(0.066, 0.066, 0.04, { at: [0, 0.72, 0.285], rot: [PI / 2 - 0.1, 0, 0], c: LAMP, glow: 1 }, 14);
    h.hoop(0.066, 0.016, { at: [0, 0.72, 0.302], rot: [-0.1, 0, 0], c: cap }, 16, 5);
    for (const x of [-1, 1]) for (let k = 0; k < 4; k++) { const a = x * (0.5 + k * 0.28); bead(s, { at: [Math.sin(a) * 0.42, 0.07 + (k % 2) * 0.02, Math.cos(a) * 0.42], s: [0.055, 0.06, 0.055], c: { y: [shade(LEAF, 0.2), LEAF_L] } }, 7, 5); rose(s, [Math.sin(a) * 0.45, 0.125 + (k % 2) * 0.02, Math.cos(a) * 0.45], 0.026, k % 2 ? sail : '#FFE27A', [Math.sin(a), 1, Math.cos(a)], 0); }
    const dyn = (): Dyn => {
      const g = new Geo();
      for (let k = 0; k < 4; k++) {
        const v = new Geo();
        lbox(v, 0.028, 0.58, 0.022, { at: [0, 0.29, 0], c: WOOD_D }, 0.008);
        // cloth between thin laths
        v.extrude([[0.018, 0.12], [0.165, 0.14], [0.165, 0.55], [0.018, 0.57]], 0.016, { at: [0, 0, 0.004], c: { y: [sail, lighten(sail, 0.3)] } }, 0.005, 1);
        for (let i = 0; i < 4; i++) pbox(v, 0.15, 0.013, 0.012, { at: [0.09, 0.18 + i * 0.115, 0.018], c: '#FFFFFF' });
        g.merge(v, { rot: [0, 0, (k * PI) / 2] });
      }
      g.cyl(0.055, 0.055, 0.06, { rot: [PI / 2, 0, 0], c: GOLD }, 12);
      bead(g, { at: [0, 0, 0.034], s: [0.036, 0.036, 0.02], c: '#FFFFFF' }, 8, 5);
      const m = solo(g);
      m.position.set(0, 1.3, 0.36);
      const update = (_dt: number, t: number): void => { m.rotation.set(-0.05, 0, -(t * 0.7 + Math.sin(t * 0.35) * 0.9)); };
      update(0, 0.45);
      return { obj: m, update };
    };
    h.cyl(0.03, 0.03, 0.16, { at: [0, 1.3, 0.29], rot: [PI / 2, 0, 0], c: WOOD_D }, 8);
    return { hard: h, soft: s, dyn };
  },

  ga_pethouse: (p): Model => {
    const wall = colorP(p, 'c0', '#FFC9A3'), roof = colorP(p, 'c1', '#7FD6D9'), paw = colorP(p, 'c2', '#FF9CC0');
    const h = new Geo();
    const W = 0.76, D = 0.7, H = 0.46, z0 = -0.06, zf = z0 + D / 2;
    lbox(h, W + 0.1, 0.06, D + 0.1, { at: [0, 0.03, z0], c: grad2('#FFF6E4', 0.18, 0) }, 0.022);
    cbox(h, W, H, D, { at: [0, 0.05 + H / 2, z0], c: { y: [shade(wall, 0.14), lighten(wall, 0.12)] } }, 0.03);
    for (let i = 1; i < 4; i++) pbox(h, W + 0.006, 0.009, D + 0.006, { at: [0, 0.05 + (H * i) / 4, z0], c: shade(wall, 0.18) });
    const big = new Geo();
    gableEnd(big, W / 0.42, D / 0.42, 0, 0.86, lighten(wall, 0.1));
    gableRoof(big, W / 0.42, D / 0.42, 0, 0.86, roof, { over: 0.26, overZ: 0.22, thick: 0.2, tiles: 4 });
    h.merge(big, { at: [0, 0.05 + H, z0], s: 0.42 });
    // round doorway, dark and warm inside, with a cushion
    const arch = (w: number, ht: number): THREE.Shape => { const r = w / 2, q = new THREE.Shape(); q.moveTo(-r, 0); q.lineTo(r, 0); q.lineTo(r, ht - r); q.absarc(0, ht - r, r, 0, PI, false); q.lineTo(-r, 0); return q; };
    h.extrude(arch(0.44, 0.42), 0.03, { at: [0, 0.055, zf + 0.004], c: '#FFF6E4' }, 0.01, 7);
    h.extrude(arch(0.36, 0.375), 0.036, { at: [0, 0.055, zf + 0.006], c: { y: ['#8A5E55', '#5F4256'] } }, 0.006, 7);
    h.box(0.33, 0.07, 0.1, { at: [0, 0.09, zf + 0.03], c: grad2(paw, 0.12, 0.2) }, 0.03);
    // paw print over the door, a name board with a bone
    bead(h, { at: [0, 0.6, zf + 0.022], s: [0.052, 0.042, 0.016], c: paw }, 10, 6);
    for (const [x, y] of [[-0.055, 0.648], [-0.02, 0.674], [0.02, 0.674], [0.055, 0.648]] as const) bead(h, { at: [x, y, zf + 0.022], s: [0.018, 0.022, 0.014], c: paw }, 7, 5);
    // a bowl with little biscuits, a ball
    h.turned([[0, 0], [0.085, 0], [0.095, 0.02], [0.08, 0.055], [0.068, 0.055], [0.06, 0.035], [0, 0.03]], { at: [0.31, 0, 0.39], c: grad2(roof, 0.12, 0.2) }, 16, 2);
    for (let i = 0; i < 6; i++) bead(h, { at: [0.31 + Math.cos(i * 1.1) * 0.036, 0.05, 0.39 + Math.sin(i * 1.1) * 0.036], s: [0.02, 0.014, 0.02], c: '#C98A5C' }, 5, 4);
    h.ball(0.058, { at: [-0.32, 0.058, 0.4], c: { fn: q => (Math.abs(q.y) < 0.016 ? col('#FFFFFF') : col(paw)) } }, 14);
    return { hard: h };
  },

  ga_lamp: (p): Model => {
    const iron = colorP(p, 'c0', '#8D7BA6'), light = colorP(p, 'c1', '#FFE27A');
    const h = new Geo(), s = new Geo();
    h.turned([[0, 0], [0.13, 0], [0.135, 0.035], [0.07, 0.075], [0.045, 0.14], [0.03, 0.2], [0.026, 0.62], [0.036, 0.66], [0.024, 0.7], [0.022, 1.08]], { c: { y: [shade(iron, 0.2), lighten(iron, 0.14)] } }, 14, 2);
    h.tube([[0, 1.06, 0], [0.005, 1.24, 0], [0.07, 1.34, 0], [0.16, 1.32, 0], [0.18, 1.23, 0]], 0.02, { c: { y: [iron, lighten(iron, 0.2)] } }, 18, 7);
    h.tube([[0.02, 1.13, 0], [0.09, 1.16, 0], [0.105, 1.23, 0], [0.06, 1.25, 0]], 0.011, { c: lighten(iron, 0.2) }, 12, 5);
    bead(h, { at: [0.0, 1.27, 0], s: 0.026, c: GOLD }, 7, 5);
    // lantern: cap, glowing glass with thin bars
    h.cyl(0.025, 0.115, 0.07, { at: [0.18, 1.19, 0], c: { y: [shade(iron, 0.1), lighten(iron, 0.16)] } }, 12);
    h.turned([[0.055, 0.93], [0.09, 0.98], [0.1, 1.07], [0.085, 1.155]], { at: [0.18, 0, 0], c: { y: [mix(light, '#FFB56B', 0.35), lighten(light, 0.3)] }, glow: 1.7 }, 14, 3);
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; h.tube([[0.18 + Math.cos(a) * 0.055, 0.93, Math.sin(a) * 0.055], [0.18 + Math.cos(a) * 0.104, 1.06, Math.sin(a) * 0.104], [0.18 + Math.cos(a) * 0.088, 1.16, Math.sin(a) * 0.088]], 0.0075, { c: iron }, 6, 4); }
    h.cyl(0.06, 0.04, 0.035, { at: [0.18, 0.918, 0], c: iron }, 10);
    bead(h, { at: [0.18, 0.89, 0], s: 0.02, c: GOLD }, 6, 4);
    garland(s, t => [Math.cos(t * 9) * 0.038, 0.1 + t * 0.62, Math.sin(t * 9) * 0.038], 13, LEAF, '#FFC4DC', 0.034, 4);
    return { hard: h, soft: s, thumb: { yaw: 0.2 } };
  },

  ga_beehive: (p): Model => {
    const hive = colorP(p, 'c0', '#FFD25E'), roof = colorP(p, 'c1', '#FDFBFF'), legs = colorP(p, 'c2', '#D9A877');
    const h = new Geo(), s = new Geo();
    for (const x of [-0.14, 0.14]) for (const z of [-0.12, 0.12]) bar(h, [x * 1.18, 0.01, z * 1.18], [x, 0.3, z], 0.022, legs);
    lbox(h, 0.42, 0.045, 0.4, { at: [0, 0.31, 0], c: grad2(legs, 0.18, 0.12) }, 0.016);
    const R = [0.17, 0.182, 0.176, 0.152, 0.112, 0.062];
    R.forEach((r, i) => h.ring(r - 0.042, 0.046, { at: [0, 0.365 + i * 0.072, 0], c: { y: [shade(hive, 0.16), lighten(hive, i % 2 ? 0.24 : 0.1)] } }, 22, 8));
    h.cyl(0.1, 0.15, 0.4, { at: [0, 0.54, 0], c: shade(hive, 0.1) }, 14);
    // small door and a smile
    h.cyl(0.042, 0.042, 0.02, { at: [0, 0.4, 0.176], rot: [PI / 2, 0, 0], c: '#8A5E45' }, 12);
    h.hoop(0.044, 0.0095, { at: [0, 0.4, 0.186], c: lighten(hive, 0.5) }, 14, 5);
    for (const x of [-1, 1]) { bead(h, { at: [x * 0.045, 0.545, 0.172], s: [0.012, 0.016, 0.008], c: INK }, 6, 4); bead(h, { at: [x * 0.082, 0.52, 0.158], s: [0.017, 0.011, 0.006], c: BLUSH }, 6, 3); }
    h.tube([[-0.02, 0.523, 0.18], [0, 0.509, 0.183], [0.02, 0.523, 0.18]], 0.005, { c: INK }, 5, 4);
    // a little hat of a roof
    h.turned([[0.16, 0.74], [0.165, 0.76], [0.1, 0.83], [0.03, 0.9], [0, 0.905]], { c: { y: [shade(roof, 0.12), roof] } }, 18, 2);
    heart5(h, 0.06, 0.018, { at: [0, 0.94, 0], c: '#FF9CC0' });
    for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.3; bead(s, { at: [Math.sin(a) * 0.19, 0.03, Math.cos(a) * 0.19], s: [0.04, 0.035, 0.04], c: { y: [shade(LEAF, 0.2), LEAF_L] } }, 6, 4); bead(s, { at: [Math.sin(a) * 0.2, 0.068, Math.cos(a) * 0.2], s: 0.018, c: i % 2 ? '#FF9CC0' : '#FFFFFF' }, 5, 4); }
    const dyn = (): Dyn => {
      const g = new Geo();
      bead(g, { s: [0.022, 0.021, 0.03], c: { fn: q => (Math.floor((q.z + 0.03) / 0.0125) % 2 ? col('#6B4A3E') : col('#FFD75E')) } }, 9, 8);
      bead(g, { at: [0, 0.004, 0.03], s: 0.017, c: '#FFD75E' }, 7, 5);
      for (const x of [-1, 1]) { bead(g, { at: [x * 0.008, 0.008, 0.044], s: 0.0045, c: INK }, 4, 3); bead(g, { at: [x * 0.022, 0.024, -0.002], rot: [0.2, 0, x * 0.5], s: [0.022, 0.004, 0.014], c: '#FFFFFF' }, 6, 3); }
      return swarm(g.build(), 3, (i, t, q, e, k) => {
        const w = 0.9 + i * 0.17, a = t * w + i * 2.1, r = 0.27 + Math.sin(t * 0.8 + i) * 0.05;
        q.set(Math.cos(a) * r, 0.52 + i * 0.12 + Math.sin(t * 2.3 + i * 2) * 0.05, Math.sin(a) * r * 0.9);
        e.set(0, -a, Math.sin(t * 24 + i) * 0.12); k.setScalar(1.15);
      });
    };
    return { hard: h, soft: s, dyn };
  },

  ga_wheelbarrow: (p): Model => {
    const tray = colorP(p, 'c0', '#8FD8A0'), a = colorP(p, 'c1', '#FF9CC0'), b = colorP(p, 'c2', '#FFE27A');
    const h = new Geo(), s = new Geo();
    // tray: a tapered box open at the top
    const wall = (w0: number, w1: number): THREE.BufferGeometry => new THREE.CylinderGeometry(w1, w0, 0.19, 4, 1, true, PI / 4);
    twoSided(h, () => wall(0.7071, 1), { at: [0.03, 0.31, 0], s: [0.3, 1, 0.215], c: { y: [shade(tray, 0.16), lighten(tray, 0.12)] } }, shade(tray, 0.2));
    lbox(h, 0.44, 0.03, 0.31, { at: [0.03, 0.222, 0], c: shade(tray, 0.2) }, 0.012);
    for (const [x, z, w, d] of [[0.03, -0.215, 0.62, 0.03], [0.03, 0.215, 0.62, 0.03], [-0.27, 0, 0.03, 0.44], [0.33, 0, 0.03, 0.44]] as const) lbox(h, w, 0.03, d, { at: [x, 0.405, z], c: lighten(tray, 0.36) }, 0.012);
    for (const z of [-0.15, 0.15]) {
      h.tube([[0.4, 0.14, z * 0.35], [0.16, 0.2, z * 0.9], [-0.22, 0.27, z], [-0.46, 0.33, z * 1.05]], 0.018, { c: grad2(WOOD, 0.16, 0.12) }, 14, 6);
      h.capsule(0.024, 0.07, { at: [-0.43, 0.322, z * 1.045], rot: [0, 0, PI / 2 + 0.24], c: lighten(a, 0.1) }, 8);
      bar(h, [-0.2, 0.26, z], [-0.24, 0.01, z], 0.018, WOOD_D);
    }
    h.hoop(0.105, 0.034, { at: [0.39, 0.138, 0], c: '#7C6488' }, 20, 8);
    h.cyl(0.075, 0.075, 0.03, { at: [0.39, 0.138, 0], rot: [PI / 2, 0, 0], c: lighten(b, 0.1) }, 14);
    h.cyl(0.018, 0.018, 0.12, { at: [0.39, 0.138, 0], rot: [PI / 2, 0, 0], c: GOLD }, 8);
    lbox(h, 0.52, 0.05, 0.36, { at: [0.03, 0.375, 0], c: '#A9785A' }, 0.02);
    // heaped with flowers
    for (let i = 0; i < 17; i++) {
      const u = i * 2.39996, r = Math.sqrt((i + 0.4) / 17), x = 0.03 + Math.cos(u) * r * 0.24, z = Math.sin(u) * r * 0.15, y = 0.41 + (1 - r) * 0.09;
      s.ball(0.052, { at: [x, y - 0.012, z], c: { y: [shade(LEAF, 0.18), LEAF_L] } }, 6);
      if (i % 3 === 1) rose(s, [x, y + 0.034, z], 0.042, a, [Math.cos(u) * r * 0.7, 1, Math.sin(u) * r * 0.9 + 0.25], 0.03);
      else blossom(s, [x, y + 0.048, z], i % 3 ? b : '#FFFFFF', 0.06, 0.03);
    }
    return { hard: h, soft: s };
  },

  ga_scarecrow: (p): Model => {
    const shirt = colorP(p, 'c0', '#FF9E8A'), hat = colorP(p, 'c1', '#D9A877'), jeans = colorP(p, 'c2', '#A8DDF5');
    const h = new Geo(), s = new Geo();
    const straw = '#FFE09A', sack = '#F5D9B0';
    h.cyl(0.024, 0.028, 0.5, { at: [0, 0.22, -0.02], c: grad(WOOD_D) }, 7);
    h.cyl(0.02, 0.02, 0.66, { at: [0, 0.83, -0.01], rot: [0, 0, PI / 2], c: WOOD_D }, 7);
    // trousers with patches
    for (const x of [-0.052, 0.052]) {
      h.taper([[x, 0.62, 0], [x * 1.3, 0.42, 0.012], [x * 1.6, 0.26, 0.02]], t => 0.062 - 0.006 * t, { c: { y: [shade(jeans, 0.2), lighten(jeans, 0.06)] } }, 4, 9);
      for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; s.cone(0.013, 0.08, { at: [x * 1.65 + Math.cos(a) * 0.03, 0.215, 0.02 + Math.sin(a) * 0.03], rot: [PI + Math.sin(a) * -0.3, 0, Math.cos(a) * -0.3], c: straw }, 4); }
    }
    lbox(h, 0.06, 0.06, 0.016, { at: [-0.075, 0.42, 0.072], rot: [0, 0, 0.15], c: '#FFE27A' }, 0.008);
    // shirt with a scarf and buttons
    h.turned([[0.088, 0.56], [0.118, 0.6], [0.125, 0.72], [0.1, 0.86], [0.05, 0.93]], { c: { y: [shade(shirt, 0.18), lighten(shirt, 0.08)] } }, 14, 3);
    for (const y of [0.64, 0.72, 0.8]) h.ring(0.119 - (y - 0.64) * 0.08, 0.0075, { at: [0, y, 0], c: lighten(shirt, 0.42) }, 18, 4);
    for (const x of [-1, 1]) {
      h.taper([[x * 0.07, 0.86, 0], [x * 0.17, 0.845, 0], [x * 0.27, 0.825, 0.0]], t => 0.054 + 0.004 * t, { c: { y: [shade(shirt, 0.16), lighten(shirt, 0.1)] } }, 4, 9);
      h.hoop(0.055, 0.012, { at: [x * 0.272, 0.825, 0], rot: [0, PI / 2, 0], c: lighten(shirt, 0.42) }, 12, 5);
      for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; s.cone(0.012, 0.085, { at: [x * 0.312, 0.825 + Math.cos(a) * 0.026, Math.sin(a) * 0.026], rot: [Math.sin(a) * 0.35, 0, x * (-PI / 2) + Math.cos(a) * 0.35], c: straw }, 4); }
    }
    for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU; bead(h, { at: [Math.cos(a) * 0.06, 0.925, Math.sin(a) * 0.06], rot: [0, -a, 0.4], s: [0.04, 0.022, 0.03], c: k % 2 ? '#7FD6D9' : '#A6E8E4' }, 6, 4); }
    lbox(h, 0.05, 0.11, 0.02, { at: [0.045, 0.86, 0.105], rot: [0.12, 0, 0.18], c: '#7FD6D9' }, 0.008);
    // a kind face
    h.ball(0.128, { at: [0, 1.05, 0.005], s: [1, 0.96, 0.94], c: { y: [shade(sack, 0.12), lighten(sack, 0.16)] } }, 16);
    for (const x of [-1, 1]) {
      bead(h, { at: [x * 0.044, 1.066, 0.115], s: [0.0145, 0.019, 0.008], c: INK }, 7, 5);
      bead(h, { at: [x * 0.041, 1.074, 0.122], s: 0.0055, c: '#FFFFFF' }, 4, 3);
      bead(h, { at: [x * 0.079, 1.026, 0.099], s: [0.021, 0.014, 0.007], c: BLUSH }, 7, 4);
      for (let k = 0; k < 4; k++) s.cone(0.012, 0.1, { at: [x * (0.108 + k * 0.006), 1.045 - k * 0.012, 0.03 - k * 0.028], rot: [0, 0, x * (PI - 0.55 - k * 0.1)], c: straw }, 4);
    }
    h.cone(0.017, 0.052, { at: [0, 1.036, 0.138], rot: [PI / 2, 0, 0], c: '#FF9A45' }, 7);
    h.tube([[-0.042, 1.0, 0.112], [0, 0.982, 0.119], [0.042, 1.0, 0.112]], 0.006, { c: INK }, 8, 4);
    // straw hat with a flower
    const top = new Geo();
    top.turned([[0.21, -0.04], [0.215, -0.03], [0.125, -0.012], [0.112, 0.036], [0.092, 0.096], [0.03, 0.121], [0, 0.122]], { c: { y: [shade(hat, 0.12), lighten(hat, 0.2)] } }, 20, 2);
    top.ring(0.116, 0.015, { at: [0, 0.004, 0], c: shirt }, 20, 6);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; bead(top, { at: [0.06 + Math.cos(a) * 0.026, 0.022 + Math.sin(a) * 0.026, 0.112], rot: [0, 0, a], s: [0.02, 0.013, 0.007], c: '#FFFFFF' }, 6, 3); }
    bead(top, { at: [0.06, 0.022, 0.118], s: 0.014, c: GOLD }, 6, 4);
    h.merge(top, { at: [0, 1.158, -0.012], rot: [-0.16, 0, 0.06] });
    // a small friend on one arm
    const bird = '#8FC7F2';
    bead(h, { at: [-0.2, 0.925, 0.0], s: [0.036, 0.036, 0.044], c: { y: [lighten(bird, 0.5), bird] } }, 9, 6);
    bead(h, { at: [-0.2, 0.965, 0.024], s: 0.028, c: lighten(bird, 0.14) }, 8, 5);
    h.cone(0.009, 0.02, { at: [-0.2, 0.963, 0.057], rot: [PI / 2, 0, 0], c: '#FFAA5C' }, 5);
    for (const x of [-1, 1]) bead(h, { at: [-0.2 + x * 0.016, 0.973, 0.044], s: 0.0045, c: INK }, 5, 3);
    h.blade([[-0.2, 0.925, -0.035], [-0.2, 0.94, -0.065], [-0.2, 0.95, -0.09]], () => 0.014, 0.006, { c: shade(bird, 0.14) }, 3);
    for (let k = 0; k < 6; k++) { const a = k * 1.05; s.cone(0.014, 0.1, { at: [Math.cos(a) * 0.07, 0.045, Math.sin(a) * 0.07], rot: [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35], c: { y: [STEM, LEAF_L] }, sway: [0, 0.1] }, 4); }
    return { hard: h, soft: s };
  },
});
