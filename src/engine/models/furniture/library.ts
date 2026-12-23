/** The library's prizes for the casita: a lamp that is an open book, the Moon Mirror of the Cuentos de Lunaria, and Miss Robin's reading nest. */
import * as THREE from 'three';
import { Geo, rng, type V3 } from '../../kit/geo';
import { CY, RX, RY, frame, moons, plates } from '../../library/lunaria/mirrorShapes';
import { MAT } from '../../kit/material';
import { TAU } from '../../kit/math';
import { defineModels, type Model, type Params } from '../types';
import { GOLD, colorP, grad2, lighten, mix, shade } from '../props/common';
import type { P2 } from './cozy_parts';

/** Story lamp, 1 × 1 cells, 0.5 tall: a thick open book, a moon on a gold stem and stars that go round it. c0 cover, c1 light. */
function bookLamp(p: Params): Model {
  const cover = colorP(p, 'c0', '#7C62C8'), light = colorP(p, 'c1', '#FFE9A0');
  const h = new Geo(), s = new Geo(), lift = 0.17;
  // the pages are warm and bright in the middle, where the light comes out
  const inner = new THREE.Color(lighten(light, 0.35)), outer = new THREE.Color(mix('#F3DDB4', light, 0.4)), out = new THREE.Color();
  // two covers and two fans of pages that open like a flower; the page edges are gold
  for (const m of [-1, 1]) {
    h.box(0.235, 0.02, 0.3, { at: [m * 0.117, 0.028, 0], rot: [0, 0, m * lift], c: grad2(cover, 0.22, 0.1) }, 0.009);
    for (const z of [-1, 1]) h.star(0.02, 0.01, { at: [m * 0.212, 0.057, z * 0.128], rot: [-Math.PI / 2, 0, 0], c: GOLD });
    for (let i = 0; i < 5; i++) {
      const a = lift + 0.05 + i * 0.13, L = 0.205 - i * 0.008;
      s.box(L, 0.012, 0.268, { at: [m * Math.cos(a) * L * 0.5, 0.04 + Math.sin(a) * L * 0.5 + i * 0.003, 0], rot: [0, 0, m * a], c: { fn: q => out.copy(inner).lerp(outer, Math.min(1, Math.max(0, 0.5 + (m * q.x) / L))) }, glow: 0.22 + i * 0.05 }, 0.004);
    }
  }
  h.capsule(0.016, 0.3, { at: [0, 0.022, 0], rot: [Math.PI / 2, 0, 0], c: shade(cover, 0.24) }, 8);
  // a ribbon that hangs out of the front
  h.taper([[0.03, 0.05, 0.12], [0.035, 0.035, 0.17], [0.05, 0.008, 0.2]], () => 0.009, { c: '#FF7F9E' }, 8, 5);
  // the stem and the moon
  h.taper([[0, 0.05, 0], [0.012, 0.14, 0], [0, 0.25, 0]], u => 0.011 - u * 0.004, { c: GOLD }, 10, 6);
  const moon = new THREE.Shape(), a = 0.7, R = 0.1, kx = 0.055, r2 = Math.hypot(R * Math.cos(a) - kx, R * Math.sin(a)), b = Math.atan2(R * Math.sin(a), R * Math.cos(a) - kx);
  moon.absarc(0, 0, R, a, TAU - a, false); moon.absarc(kx, 0, r2, -b, b, true);
  s.extrude(moon, 0.04, { at: [-0.01, 0.35, 0], rot: [0, 0, 0.35], c: { y: [mix(light, '#FFC27A', 0.4), lighten(light, 0.35)] }, glow: 0.85 }, 0.014, 14);
  return {
    hard: h, soft: s, thumb: { y: 0.22 },
    dyn: () => {
      const grp = new THREE.Group(), g = new Geo();
      g.star(0.032, 0.02, { c: lighten(light, 0.3), glow: 0.95 });
      const geo = g.build();
      const stars = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(geo, MAT.lit); m.castShadow = false; grp.add(m); return m; });
      const update = (_dt: number, t: number): void => stars.forEach((m, i) => {
        const q = t * 0.45 + (i / 4) * TAU, y = 0.24 + ((t * 0.05 + i * 0.27) % 1) * 0.2;
        m.position.set(Math.sin(q) * 0.15, y, Math.cos(q) * 0.13);
        m.rotation.set(0, q + Math.sin(t + i) * 0.4, Math.sin(t * 1.3 + i) * 0.3);
        m.scale.setScalar(0.75 + 0.3 * Math.sin(t * 1.7 + i * 2.1));
      });
      update(0, 0.6);
      return { obj: grp, update };
    },
  };
}

/** The Moon Mirror, 2 × 1 cells, 1.3 tall, with its seven moons. c0 silver, c1 glass. Every now and then the glass moves like a pond. */
function moonMirror(p: Params): Model {
  const silver = colorP(p, 'c0', '#D9DAF0'), water = colorP(p, 'c1', '#8FB4EC'), K = 0.94;
  const h = new Geo(), s = new Geo(), a = new Geo(), b = new Geo();
  frame(a, silver); plates(a, 7, silver);
  moons(b, 7, { foxes: true });
  const deep = new THREE.Color(shade(water, 0.12)), top = new THREE.Color(lighten(water, 0.62)), out = new THREE.Color(), white = new THREE.Color('#FFFFFF');
  b.add(new THREE.RingGeometry(0.0001, 1, 48, 12), { at: [0, CY, 0.022], s: [RX + 0.004, RY + 0.004, 1], glow: 0.35, c: { fn: q => {
    const u = Math.min(1, Math.max(0, (q.y + q.x * 0.4 + 1) / 2)), w = Math.abs(q.x * 0.8 + q.y * 0.6 - 0.18); // a slanted gleam across the glass
    return out.copy(deep).lerp(top, u).lerp(white, w < 0.14 ? 0.6 : w < 0.2 ? 0.25 : 0);
  } } });
  h.merge(a, { s: K }); s.merge(b, { s: K });
  return {
    hard: h, soft: s, thumb: { y: 0.66 },
    dyn: () => {
      const grp = new THREE.Group(), ring = new Geo(), star = new Geo();
      ring.add(new THREE.TorusGeometry(1, 0.05, 5, 40), { c: '#F3F0FF', glow: 0.7 });
      star.star(0.03, 0.012, { c: '#FFF3C0', glow: 0.95 });
      const rg = ring.build(), sg = star.build();
      const make = (g: THREE.BufferGeometry): THREE.Mesh => { const m = new THREE.Mesh(g, MAT.lit); m.castShadow = false; m.visible = false; grp.add(m); return m; };
      const rings = [0, 1, 2].map(() => make(rg)), stars = [0, 1, 2, 3, 4].map(() => make(sg));
      grp.position.set(0, CY * K, 0.03 * K);
      const update = (_dt: number, t: number): void => {
        const u = (t % 13) / 4.5; // it wakes for a few seconds and goes back to sleep
        rings.forEach((m, i) => { const k = u * 1.5 - i * 0.28; m.visible = k > 0.02 && k < 1; if (m.visible) m.scale.set(RX * K * k * 0.94, RY * K * k * 0.94, Math.max(0.03, 0.22 * (1 - k))); });
        stars.forEach((m, i) => { const k = u * 1.3 - 0.15 - i * 0.09, q = i * 2.4; m.visible = k > 0 && k < 1; if (m.visible) { m.position.set(Math.sin(q) * RX * (0.2 + k * 0.45), Math.cos(q) * RY * (0.2 + k * 0.45), 0.03 + k * 0.12); m.rotation.z = t + i; m.scale.setScalar(Math.sin(k * Math.PI)); } });
      };
      update(0, 2.2);
      return { obj: grp, update };
    },
  };
}

const clamp1 = (v: number): number => Math.min(1, Math.max(0, v));

/**
 * Reading nest, 2 × 2 cells, 1.16 tall: a big woven nest with a high back to curl up in, a cushion (seat 0.31), an
 * open book on its rim, a speckled egg to hug and a bellflower lamp on a bent twig. c0 twigs, c1 cushion, c2 lamp.
 */
function readingNest(p: Params): Model {
  const straw = colorP(p, 'c0', '#D9A86C'), cloth = colorP(p, 'c1', '#8CCBEE'), bell = colorP(p, 'c2', '#FFB3CF');
  const h = new Geo(), s = new Geo(), rnd = rng(77), PI = Math.PI;
  /** How far round to the back (0 in front, 1 behind). */
  const back = (a: number): number => Math.pow((1 - Math.cos(a)) / 2, 1.5);
  const rim = (a: number): number => 0.325 + 0.335 * back(a);
  // the wall seen in a cut, from under the nest, over the rim and down inside; the back leans out and is taller
  const wall = (a: number, v: number, out = 0): V3 => {
    const H = rim(a), k = back(a), ctrl: P2[] = [[0.17, 0.05], [0.35, 0.085], [0.452, 0.205], [0.448 + k * 0.02, H * 0.78 + 0.02], [0.418 + k * 0.02, H], [0.362 + k * 0.02, H * 0.9], [0.345, 0.2]];
    const x = clamp1(v) * (ctrl.length - 1), i = Math.min(ctrl.length - 2, Math.floor(x)), u = x - i;
    const at = (j: number): P2 => ctrl[Math.min(ctrl.length - 1, Math.max(0, j))]!;
    const cr = (q: 0 | 1): number => { const [A, B, C, D] = [at(i - 1)[q], at(i)[q], at(i + 1)[q], at(i + 2)[q]]; return 0.5 * (2 * B + (C - A) * u + (2 * A - 5 * B + 4 * C - D) * u * u + (3 * B - A - 3 * C + D) * u * u * u); };
    const tan = (q: 0 | 1): number => at(i + 1)[q] - at(i)[q];
    const n = Math.hypot(tan(0), tan(1)) || 1, r = cr(0) + (tan(1) / n) * out, y = cr(1) - (tan(0) / n) * out;
    return [Math.sin(a) * r, y, Math.cos(a) * r];
  };
  // the dark inside of the weave
  const A = 40, V = 16, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= A; i++) for (let j = 0; j <= V; j++) pos.push(...wall((i / A) * TAU, j / V));
  for (let i = 0; i < A; i++) for (let j = 0; j < V; j++) { const q = i * (V + 1) + j, w = q + V + 1; idx.push(q, w, q + 1, w, w + 1, q + 1); }
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); shell.setIndex(idx); shell.computeVertexNormals();
  h.add(shell, { c: { y: [mix(straw, '#6B4030', 0.72), mix(straw, '#8A5638', 0.55)] } });
  // the twigs, laid round and over each other; a few stick out
  const tones = [straw, lighten(straw, 0.2), shade(straw, 0.16), mix(straw, '#F6DDAE', 0.6), mix(straw, '#8E5F45', 0.35), lighten(straw, 0.08)];
  const rows = 17, N = 144;
  for (let i = 0; i < N; i++) {
    // in rows, closer together where the wall is tall
    const behind = i >= rows * 7, row = behind ? i % 9 : i % rows, a0 = behind ? PI + (rnd() - 0.5) * 2.2 : Math.floor(i / rows) * (TAU / 7) + row * 1.9 + rnd() * 0.4;
    const len = 0.6 + rnd() * 0.75, v = behind ? 0.3 + (row / 8) * 0.36 : 0.05 + (row / (rows - 1)) * 0.8 + (rnd() - 0.5) * 0.03, tilt = (rnd() - 0.5) * 0.17, loose = i % 8 === 0, pts: V3[] = [], n = 5;
    for (let k = 0; k <= n; k++) {
      const u = k / n, end = Math.pow(Math.abs(u - 0.5) * 2, 4);
      pts.push(wall(a0 + (u - 0.5) * len, v + tilt * (u - 0.5), 0.008 + rnd() * 0.008 + (loose ? end * 0.045 : 0)));
    }
    const r = 0.0105 + rnd() * 0.0065, c = tones[i % tones.length]!;
    h.taper(pts, t => r * (1 - 0.55 * Math.pow(Math.abs(t - 0.5) * 2, 3)), { c: { y: [shade(c, 0.12), lighten(c, 0.08)] } }, 8, 5);
  }
  // it stands on three stubby branches
  for (const a of [0.5, 2.6, 4.7]) h.taper([[Math.sin(a) * 0.2, 0.12, Math.cos(a) * 0.2], [Math.sin(a) * 0.32, 0.06, Math.cos(a) * 0.32], [Math.sin(a) * 0.37, 0.0, Math.cos(a) * 0.37]], t => 0.044 - t * 0.008, { c: { y: ['#7C5647', '#A97B5C'] } }, 5, 7);
  // the cushion, piped, and a pillow that leans on the back like a folded wing
  s.turned([[0, 0.16], [0.3, 0.17], [0.352, 0.225], [0.325, 0.283], [0.2, 0.31], [0, 0.297]], { c: { y: [shade(cloth, 0.18), lighten(cloth, 0.16)] } }, 26, 3);
  s.ring(0.349, 0.011, { at: [0, 0.236, 0], c: lighten(cloth, 0.5) }, 30, 5);
  s.star(0.045, 0.014, { at: [0, 0.304, 0.03], rot: [-PI / 2, 0, 0], c: lighten(cloth, 0.55) });
  for (let i = 0; i < 5; i++) {
    const u = (i - 2) / 2, w = Math.abs(u);
    s.ball(1, { at: [u * 0.2, 0.43 - w * 0.035, -0.292 + w * w * 0.085], rot: [-0.2, -u * 0.42, -u * 0.36], s: [0.082, 0.185 - w * 0.02, 0.055], c: { y: [shade(cloth, 0.14), lighten(cloth, i % 2 ? 0.26 : 0.42)] } }, 14);
  }
  s.ball(0.03, { at: [0, 0.335, -0.222], s: [1, 1, 0.6], c: lighten(cloth, 0.6) }, 8);
  // a speckled egg to hug
  const egg = new Geo();
  egg.turned([[0, -0.1], [0.055, -0.088], [0.088, -0.03], [0.08, 0.04], [0.046, 0.1], [0, 0.12]], { c: { y: ['#EBC9A0', '#FFF6E2'] } }, 18, 3);
  for (const [a, y, r] of [[0.2, 0.03, 0.011], [-0.6, -0.01, 0.014], [0.9, -0.02, 0.01], [0.55, 0.07, 0.009], [-1.2, 0.05, 0.012], [-0.15, 0.085, 0.008], [1.7, 0.035, 0.012], [0.25, -0.045, 0.009], [2.6, 0.02, 0.012], [-2.2, 0.03, 0.011]] as const) {
    const w = 0.0865 * Math.sqrt(Math.max(0, 1 - ((y + 0.01) / 0.118) ** 2));
    egg.ball(r, { at: [Math.sin(a) * w, y, Math.cos(a) * w], s: [1, 1, 0.35], rot: [0, a, 0], c: '#C98F62' }, 6);
  }
  s.merge(egg, { at: [-0.215, 0.375, -0.035], rot: [0.12, 0.5, 0.42] });
  // an open book left on the rim, with a red feather for a bookmark
  const book = new Geo();
  for (const m of [-1, 1]) {
    book.box(0.125, 0.012, 0.165, { at: [m * 0.061, 0.012, 0], rot: [0, 0, m * 0.16], c: grad2('#F2636B', 0.18, 0.08) }, 0.005);
    book.box(0.116, 0.02, 0.15, { at: [m * 0.06, 0.028, 0], rot: [0, 0, m * 0.2], c: { y: ['#EADBC0', '#FFFDF4'] } }, 0.008);
    for (let i = 0; i < 4; i++) book.box(0.07 - (i === 3 ? 0.03 : 0), 0.003, 0.008, { at: [m * 0.06 - (i === 3 ? 0.014 : 0), 0.0405 + (m * m * 0.0), -0.045 + i * 0.027], rot: [0, 0, m * 0.2], c: '#B9A9C9' }, 0);
  }
  h.merge(book, { at: [0.315, 0.36, 0.235], rot: [0.12, 0.92, 0], s: 1.04 });
  s.blade([[0.262, 0.4, 0.262], [0.22, 0.392, 0.33], [0.205, 0.352, 0.392]], t => 0.021 * Math.sin(PI * (0.1 + t * 0.85)), 0.004, { c: { y: ['#D9453F', '#FF8A6B'] } }, 8);
  // the lamp: a bent twig out of the back with a bellflower
  h.taper([[0.3, 0.42, -0.3], [0.37, 0.72, -0.35], [0.345, 1.0, -0.27], [0.2, 1.115, -0.1], [0.085, 1.075, 0.02]], t => 0.021 - t * 0.0125, { c: { y: ['#8A6149', '#B98A66'] } }, 18, 6);
  h.taper([[0.362, 0.84, -0.33], [0.43, 0.93, -0.36], [0.45, 1.0, -0.35]], t => 0.0095 - t * 0.005, { c: '#A97B5C' }, 6, 5);
  const petals = new THREE.Color(), dark = new THREE.Color(shade(bell, 0.08)), light = new THREE.Color(lighten(bell, 0.5));
  const cup = new Geo();
  cup.turned([[0.112, -0.16], [0.083, -0.11], [0.078, -0.06], [0.05, -0.014], [0.012, 0.0]], { c: { fn: (q, _n, t) => petals.copy(light).lerp(dark, clamp1((1 - t) * 0.85 + (Math.cos(Math.atan2(q.z, q.x) * 5) > 0.55 ? 0.18 : 0))) }, glow: 0.5 }, 20, 3);
  cup.turned([[0.0, -0.02], [0.068, -0.06], [0.075, -0.108], [0.108, -0.158]], { c: '#FFF1C4', glow: 0.9 }, 16, 3);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; cup.ball(0.026, { at: [Math.sin(a) * 0.108, -0.163, Math.cos(a) * 0.108], s: [1, 0.55, 0.8], rot: [0, a, 0], c: light, glow: 0.45 }, 6); }
  cup.ball(0.037, { at: [0, -0.135, 0], c: '#FFF7D6', glow: 1.25 }, 9);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; cup.blade([[0, 0.004, 0], [Math.sin(a) * 0.045, 0.0, Math.cos(a) * 0.045], [Math.sin(a) * 0.076, -0.034, Math.cos(a) * 0.076]], t => 0.015 * Math.sin(PI * (0.2 + t * 0.78)), 0.004, { c: '#6FC28A' }, 5); }
  s.merge(cup, { at: [0.082, 1.072, 0.024], rot: [0.12, 0, 0.1], s: 1.18 });
  // leaves that the nest kept
  const leaf = (at: V3, yaw: number, up: number, L: number, c: string): void => {
    const x = Math.sin(yaw), z = Math.cos(yaw);
    s.blade([at, [at[0] + x * L * 0.55, at[1] + up * 0.7, at[2] + z * L * 0.55], [at[0] + x * L, at[1] + up * 0.55, at[2] + z * L]], t => L * 0.27 * Math.sin(PI * (0.06 + t * 0.92)) + 0.002, 0.006, { c: { y: [shade(c, 0.16), lighten(c, 0.2)] }, sway: 0.03 }, 8);
  };
  leaf([-0.33, 0.33, 0.26], -0.75, 0.05, 0.15, '#7FD494'); leaf([-0.36, 0.34, 0.2], -1.35, 0.06, 0.13, '#5FBF8A');
  leaf([0.44, 0.985, -0.35], 1.9, 0.05, 0.12, '#7FD494'); leaf([0.447, 0.99, -0.35], 0.5, 0.045, 0.1, '#5FBF8A'); leaf([0.3, 1.05, -0.21], 2.6, 0.05, 0.11, '#8CDB9B');
  leaf([-0.29, 0.6, -0.31], -2.2, 0.06, 0.14, '#6CCB8E');
  return { hard: h, soft: s, thumb: { y: 0.5 } };
}

defineModels({ fu_book_lamp: bookLamp, fu_moon_mirror: moonMirror, fu_reading_nest: readingNest });
