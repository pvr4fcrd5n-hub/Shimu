/**
 * The paper made for the books in English of the Biblioteca Mágica (src/data/stories/text/en_*.ts): a stage with its
 * curtain, Castor's machine, eggs that open, a hat that becomes a nest, a balloon with its ropes, somebody small and blue.
 * What each `with` takes is said beside each one.
 */
import * as THREE from 'three';
import { Geo, rng, type V3 } from '../kit/geo';
import { TAU, lerp } from '../kit/math';
import { lighten, mix, shade } from '../kit/palette';
import { cuarzoBall } from '../models/props/laguna';
import { INK, PAPER, WHITE, type CutoutDef, type PaperThing, type PropPainter, type PropState } from './paperKit';

const on = (o: PropState | undefined, k: string): boolean => !!o?.[k];
const num = (o: PropState | undefined, k: string, d = 0): number => (typeof o?.[k] === 'number' ? (o[k] as number) : d);

/** A wheel with teeth, flat on z, round its own middle. */
function gear(g: Geo, r: number, teeth: number, c: string, hub = '#FFF6E4'): void {
  const pts: [number, number][] = [], n = teeth * 4;
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, k = i % 4 < 2 ? r * 1.16 : r * 0.94; pts.push([Math.cos(a) * k, Math.sin(a) * k]); }
  g.extrude(pts, 0.05, { c: { y: [shade(c, 0.12), lighten(c, 0.14)] } }, 0.012);
  g.cyl(r * 0.5, r * 0.5, 0.075, { rot: [Math.PI / 2, 0, 0], c: hub }, 20);
  g.cyl(r * 0.2, r * 0.2, 0.1, { rot: [Math.PI / 2, 0, 0], c: shade(c, 0.24) }, 12);
}

/** The strokes of each digit, in a box one unit tall round x = 0. */
const DIGITS: Record<string, [number, number][][]> = {
  0: [[[0, 1], [-0.2, 0.88], [-0.26, 0.5], [-0.2, 0.12], [0, 0], [0.2, 0.12], [0.26, 0.5], [0.2, 0.88], [0, 1]]],
  1: [[[-0.16, 0.76], [-0.02, 0.88], [0.06, 1]], [[0.06, 1], [0.06, 0.5], [0.06, 0]]],
  2: [[[-0.25, 0.72], [-0.17, 0.93], [0.03, 1], [0.22, 0.86], [0.2, 0.6], [0, 0.32], [-0.26, 0.02]], [[-0.26, 0.02], [0, 0.02], [0.27, 0.02]]],
  3: [[[-0.22, 0.9], [0, 1], [0.22, 0.84], [0.16, 0.6], [-0.04, 0.53]], [[-0.04, 0.53], [0.2, 0.44], [0.26, 0.2], [0.08, 0], [-0.14, 0.02], [-0.26, 0.14]]],
  4: [[[0.08, 1], [-0.1, 0.65], [-0.28, 0.3]], [[-0.28, 0.3], [0, 0.3], [0.28, 0.3]], [[0.12, 0.62], [0.12, 0.3], [0.12, 0]]],
  5: [[[0.22, 0.98], [0, 0.98], [-0.18, 0.98]], [[-0.18, 0.98], [-0.2, 0.76], [-0.22, 0.56]], [[-0.22, 0.56], [0, 0.64], [0.22, 0.52], [0.26, 0.28], [0.12, 0.04], [-0.08, 0], [-0.26, 0.12]]],
  6: [[[0.16, 0.97], [-0.06, 0.86], [-0.22, 0.6], [-0.25, 0.3], [-0.1, 0.04], [0.1, 0.02], [0.25, 0.22], [0.2, 0.48], [0, 0.57], [-0.18, 0.48], [-0.25, 0.3]]],
  7: [[[-0.26, 0.98], [0, 0.98], [0.26, 0.98]], [[0.26, 0.98], [0.08, 0.5], [-0.06, 0]]],
  8: [[[0, 0.54], [-0.19, 0.68], [-0.17, 0.9], [0, 1], [0.17, 0.9], [0.19, 0.68], [0, 0.54]], [[0, 0.54], [-0.24, 0.36], [-0.22, 0.1], [0, 0], [0.22, 0.1], [0.24, 0.36], [0, 0.54]]],
  9: [[[-0.16, 0.03], [0.06, 0.14], [0.22, 0.4], [0.25, 0.7], [0.1, 0.96], [-0.1, 0.98], [-0.25, 0.78], [-0.2, 0.52], [0, 0.43], [0.18, 0.52], [0.25, 0.7]]],
};
/** A number written with a fat pencil on a flat sheet, its middle at `at`. */
function figure(g: Geo, n: number, at: V3, size: number, c: string, fat = 0.085, rot: V3 = [0, 0, 0]): void {
  const t = String(n), step = 0.66, wide = (ch: string): number => (ch === '1' ? 0.42 : step), all = [...t].reduce((k, ch) => k + wide(ch), 0);
  let x = -all / 2;
  for (const ch of t) {
    const mid = x + wide(ch) / 2 - (ch === '1' ? 0.02 : 0); x += wide(ch);
    for (const line of DIGITS[ch] ?? []) g.taper(line.map(([px, py]): V3 => [(px + mid) * size, (py - 0.5) * size, 0]), () => fat * size, { at, rot, s: [1, 1, 0.45], c }, Math.max(3, line.length * 3 - 3), 7);
  }
}

/** An egg from its foot to its tip, [radius, height], and how wide it is at a height. */
const EGG: [number, number][] = [[0, 0], [0.12, 0.015], [0.205, 0.09], [0.245, 0.2], [0.228, 0.33], [0.165, 0.45], [0.085, 0.525], [0, 0.555]];
function eggWide(y: number): number {
  const i = Math.max(1, EGG.findIndex(q => q[1] >= y)), a = EGG[i - 1]!, b = EGG[i]!;
  return lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1]));
}
/** Half of an egg, open above, with the zigzag it broke along. */
function brokenShell(rim: number, teeth: number): THREE.BufferGeometry {
  const pos: number[] = [], ix: number[] = [], n = teeth * 2, m = 9;
  for (let j = 0; j <= m; j++) for (let i = 0; i < n; i++) {
    const y = (rim + (i % 2 ? 0.055 : 0)) * Math.pow(j / m, 1.35), a = (i / n) * TAU, r = eggWide(Math.max(0.002, y));
    pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
  }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + ((i + 1) % n), c = a + n, d = b + n; ix.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
  return g;
}

/** Folds of a hanging curtain: `w` wide, from `y0` up to `y1`, gathered to the side `s` when it is open. */
function curtain(g: Geo, x: number, w: number, y0: number, y1: number, c: string, open: boolean, s: -1 | 1): void {
  const n = open ? 4 : 6, step = w / n;
  for (let i = 0; i < n; i++) {
    const px = x + s * (i + 0.5) * step, tie = open ? s * (n - i - 0.5) * step * 0.42 : 0, col = i % 2 ? c : lighten(c, 0.1);
    g.taper([[px, y0, 0], [px + tie * 0.4, (y0 + y1) * 0.36, 0.01], [px + tie * 0.9, (y0 + y1) * 0.5, 0.01], [px, (y0 + y1) * 0.7, 0], [px, y1, -0.01]], () => step * 0.62, { s: [1, 1, 0.42], c: { y: [shade(col, 0.16), lighten(col, 0.06)] } }, 16, 9);
  }
  if (open) g.ball(1, { at: [x + s * w * 0.62, (y0 + y1) * 0.48, 0.05], s: [w * 0.5, 0.035, 0.05], c: '#FFD978' }, 12);
}

export const ENGLISH_PROPS: Record<string, PropPainter | PaperThing> = {
  /** A small wooden stage for the back of the page. with: open (default) or { closed: true }. */
  stage: (g, c = '#E8607A', o) => {
    const closed = on(o, 'closed');
    g.box(1.78, 0.12, 0.62, { at: [0, 0.06, 0], c: { y: ['#B9764A', '#E2AC74'] } }, 0.022);
    for (let i = -3; i <= 3; i++) g.box(0.012, 0.006, 0.6, { at: [i * 0.25, 0.123, 0], c: '#C48A58' }, 0);
    for (const s of [-1, 1] as const) {
      g.cyl(0.042, 0.05, 1.22, { at: [s * 0.84, 0.7, -0.12], c: { y: ['#C98F5E', '#EBC08C'] } }, 12);
      g.ball(0.066, { at: [s * 0.84, 1.35, -0.12], c: '#FFD25E', glow: 0.2 }, 14);
      curtain(g, s * (closed ? 0.01 : 0.3), closed ? 0.8 : 0.5, 0.13, 1.2, c, !closed, s);
    }
    // what hangs across the top, in scallops
    for (let i = 0; i < 7; i++) g.ball(1, { at: [-0.72 + i * 0.24, 1.2, -0.04], s: [0.135, 0.1, 0.06], c: { y: [shade(c, 0.2), c] } }, 14);
    g.box(1.76, 0.09, 0.09, { at: [0, 1.27, -0.06], c: { y: [shade(c, 0.1), lighten(c, 0.08)] } }, 0.03);
    g.star(0.13, 0.05, { at: [0, 1.27, 0.02], c: '#FFE27A', glow: 0.35 });
  },
  /** Tin cans to drum on. with: { n } how many (3). */
  tins: (g, c = '#BFD4E6', o) => {
    const n = num(o, 'n', 3), P: [number, number, number, string][] = [[-0.2, 0, 0.04, '#FF9C8A'], [0.2, 0, 0, '#8FC8F5'], [0, 0.31, 0.02, '#FFD978']];
    for (let i = 0; i < Math.min(3, n); i++) {
      const [x, y, z, band] = n === 1 ? [0, 0, 0, P[0]![3]] as [number, number, number, string] : P[i]!;
      g.cyl(0.155, 0.155, 0.29, { at: [x, y + 0.15, z], c: { y: [shade(c, 0.1), lighten(c, 0.25)] } }, 24);
      g.cyl(0.159, 0.159, 0.15, { at: [x, y + 0.15, z], c: band }, 24);
      for (const k of [0.012, 0.29]) g.ring(0.152, 0.012, { at: [x, y + k, z], c: lighten(c, 0.35) }, 26, 6);
      g.star(0.05, 0.012, { at: [x, y + 0.15, z + 0.158], c: WHITE });
    }
  },
  /** Castor's machine. with: { on } its wheels turn and its lamp is lit; { shake } it trembles; { sneeze } its pipe goes up and swells. */
  machine: {
    parts: [
      { build: (g, c = '#7FB8E8', o) => {
        const lit = on(o, 'on');
        for (const s of [-1, 1]) g.box(0.14, 0.12, 0.3, { at: [s * 0.36, 0.06, 0], c: '#8A5A3C' }, 0.03);
        g.box(1.02, 0.66, 0.46, { at: [0, 0.43, 0], c: { y: [shade(c, 0.12), lighten(c, 0.1)] } }, 0.09);
        g.box(1.06, 0.07, 0.5, { at: [0, 0.2, 0], c: '#FFD978' }, 0.03);
        // the funnel where things go in
        g.turned([[0.06, 0.74], [0.08, 0.86], [0.25, 1.08], [0.27, 1.1], [0.23, 1.09], [0.06, 0.9]], { at: [-0.24, 0, 0], c: { y: ['#FF9C8A', '#FFC2B2'] } }, 26, 4);
        // the lamp and the pipe where they come out
        g.cyl(0.07, 0.085, 0.08, { at: [0.16, 0.8, 0], c: '#E9B94E' }, 16);
        g.ball(0.105, { at: [0.16, 0.9, 0], c: lit ? '#FFF2A8' : '#E6EDF4', glow: lit ? 0.95 : 0.05 }, 18);
        if (on(o, 'sneeze')) {
          g.taper([[0.4, 0.72, 0], [0.4, 0.98, 0], [0.47, 1.2, 0.01], [0.42, 1.42, 0.02], [0.47, 1.62, 0.03]], t => 0.066 + 0.05 * Math.sin(Math.PI * Math.min(1, t * 1.15)) + 0.02 * t, { c: { y: ['#8FD8B4', '#FFB3A6'] } }, 26, 14, false);
          g.ring(0.098, 0.028, { at: [0.472, 1.625, 0.03], rot: [Math.PI / 2 - 0.1, 0, 0], c: '#FFF6E4' }, 22, 8);
          for (const [x, y, r] of [[0.36, 1.8, 0.045], [0.5, 1.88, 0.06], [0.62, 1.79, 0.04]] as const) g.ball(r, { at: [x, y, 0.03], c: '#FFFFFF' }, 12);
        } else {
          g.taper([[0.4, 0.72, 0], [0.45, 0.92, 0], [0.62, 0.95, 0.02], [0.7, 0.78, 0.04]], () => 0.066, { c: { y: ['#8FD8B4', '#C4F0D6'] } }, 20, 12);
          g.ring(0.082, 0.024, { at: [0.71, 0.765, 0.042], rot: [0.05, 0, -0.35], c: '#FFF6E4' }, 20, 8);
        }
        // buttons, a dial and a mouth-like slot
        for (const [x, k] of [[-0.36, '#FF7E8E'], [-0.22, '#FFD25E'], [-0.08, '#7FD07A']] as const) g.cyl(0.044, 0.05, 0.04, { at: [x, 0.33, 0.245], rot: [Math.PI / 2, 0, 0], c: k, glow: lit ? 0.35 : 0 }, 16);
        g.cyl(0.1, 0.1, 0.024, { at: [0.34, 0.56, 0.238], rot: [Math.PI / 2, 0, 0], c: '#FFFBEE' }, 24);
        g.capsule(0.013, 0.075, { at: [0.355, 0.585, 0.256], rot: [0, 0, lit ? -0.8 : 0.7], c: '#E8606A' }, 6);
        for (const s of [-1, 1]) for (const y of [0.3, 0.62]) g.ball(0.018, { at: [s * 0.455, y, 0.225], c: lighten(c, 0.4) }, 8);
      } },
      { at: [-0.22, 0.56, 0.27], build: g => gear(g, 0.13, 9, '#F2B24E') },
      { at: [0.045, 0.52, 0.262], build: g => gear(g, 0.095, 7, '#F58FA8') },
      { at: [0.56, 0.42, 0.02], build: g => { // the crank
        g.ring(0.15, 0.028, { rot: [0, 0, Math.PI / 2], c: '#E8806A' }, 26, 8);
        for (let i = 0; i < 4; i++) g.capsule(0.017, 0.24, { rot: [(i * Math.PI) / 4, 0, 0], c: '#FFF6E4' }, 6);
        g.ball(0.042, { at: [0.05, 0.15, 0], c: '#FFD25E' }, 12);
      } },
    ],
    move: (parts, t, o) => {
      const k = on(o, 'on') ? 1 : 0, j = on(o, 'shake') ? 1 : 0;
      parts[1]!.rotation.z = t * 1.7 * k; parts[2]!.rotation.z = -t * 2.32 * k + 0.2; parts[3]!.rotation.x = t * 2.4 * k;
      for (const p of parts) { const g = p.parent; if (g && p === parts[0]) g.rotation.z = j * Math.sin(t * 31) * 0.018 + k * Math.sin(t * 9) * 0.006; }
    },
  },
  /** One big egg. Its colour is `color`. with: { dots } spots, { stripes }, { crack: 1 | 2 } somebody is coming, { open } half a shell on the ground, { ball } it was a ball all the time ({ ear } a bit of him sticks out, { feet } he walks). */
  egg: {
    parts: [
      { build: (g, c = '#FFF3DC', o) => {
        if (on(o, 'open')) return;
        if (on(o, 'ball')) {
          const up = on(o, 'feet') ? 0.07 : 0;
          g.merge(cuarzoBall(c, '#F1CDB0', 0.25, !on(o, 'ear')), { at: [0, 0.275 + up, 0], s: [0.94, 1.12, 0.94] });
          if (up) for (const s of [-1, 1]) { g.ball(1, { at: [s * 0.095, 0.045, 0.075], s: [0.07, 0.05, 0.1], c: { y: ['#E2B08E', '#F6D9C2'] } }, 14); for (const k of [-1, 0, 1]) g.ball(0.013, { at: [s * 0.095 + k * 0.03, 0.04, 0.168], c: '#FFF6E4' }, 7); }
          return;
        }
        const spots = mix(c, '#6E5AA8', 0.34), R = rng(7);
        g.turned(EGG, { c: { y: [shade(c, 0.12), lighten(c, 0.22)] } }, 30, 5);
        if (on(o, 'dots')) for (let i = 0; i < 17; i++) { const a = i * 2.4, y = 0.1 + ((i * 0.618) % 1) * 0.36, k = 0.03 + R() * 0.016, r = eggWide(y) - k * 0.72; g.ball(k, { at: [Math.cos(a) * r, y, Math.sin(a) * r], c: spots }, 12); }
        if (on(o, 'stripes')) for (const y of [0.13, 0.25, 0.37]) g.ring(eggWide(y) - 0.004, 0.014, { at: [0, y, 0], s: [1, 1.6, 1], c: spots }, 34, 6);
        const crack = num(o, 'crack');
        if (crack > 0) {
          const z = (x: number, y: number): number => Math.sqrt(Math.max(0, eggWide(y) ** 2 - x * x)) + 0.004;
          const line = (l: [number, number][]): void => void g.taper(l.map(([x, y]): V3 => [x, y, z(x, y)]), t => 0.011 * (1 - t * 0.45), { c: INK }, l.length * 3, 5);
          line([[0.02, 0.5], [-0.05, 0.42], [0.04, 0.36], [-0.03, 0.29]]);
          if (crack > 1) { line([[-0.05, 0.42], [-0.13, 0.38], [-0.12, 0.31]]); line([[0.04, 0.36], [0.13, 0.35], [0.15, 0.27]]); line([[-0.03, 0.29], [0.03, 0.22], [-0.02, 0.15]]); }
        }
      } },
      { mat: PAPER, build: (g, c = '#FFF3DC', o) => {
        if (!on(o, 'open')) return;
        // two halves: one like a bowl, and the other one leaning beside it
        const paint = { y: [shade(c, 0.08), lighten(c, 0.24)] as [THREE.ColorRepresentation, THREE.ColorRepresentation] };
        g.add(brokenShell(0.24, 7), { at: [-0.2, 0, 0], rot: [0, 0, 0.16], c: paint as never });
        g.add(brokenShell(0.2, 7), { at: [0.26, 0.05, 0.04], rot: [0.12, 0.5, -0.72], c: paint as never });
      } },
    ],
    move: (parts, t, o) => { const k = num(o, 'crack'); parts[0]!.rotation.z = k ? Math.sin(t * 13) * 0.05 * k * Math.max(0, Math.sin(t * 1.9)) : on(o, 'feet') ? Math.sin(t * 5.4) * 0.07 : 0; },
  },
  /** A straw hat with a ribbon. with: { nest } upside down in the branches, with three chicks in it; { nest, worn } the same on somebody's head. */
  straw_hat: {
    parts: [
      { build: (g, c = '#F2C76E', o) => {
        const nest = on(o, 'nest');
        if (nest && on(o, 'worn')) {
          g.turned([[0, 0.02], [0.2, 0.03], [0.27, 0.1], [0.3, 0.22], [0.5, 0.27], [0.51, 0.295], [0.29, 0.26], [0.23, 0.16], [0, 0.12]], { c: { y: [shade(c, 0.14), lighten(c, 0.16)] } }, 34, 3);
          g.ring(0.292, 0.032, { at: [0, 0.18, 0], s: [1, 1.5, 1], c: '#E8607A' }, 34, 8);
          for (const [x, z, k, lean] of [[-0.21, 0.05, 1, 0.2], [0.21, 0.05, 0.97, -0.2], [0, -0.02, 1.16, 0]] as const) {
            const y = 0.4 * k, W: V3 = [0, 0, lean];
            g.ball(1, { at: [x, y, z], s: [0.155, 0.17, 0.145], c: { y: ['#FFC94A', '#FFEB96'] } }, 20);
            for (const s of [-1, 1]) { g.ball(0.024, { at: [x + s * 0.055, y + 0.035, z + 0.133], c: INK }, 10); g.ball(0.008, { at: [x + s * 0.055 - 0.008, y + 0.044, z + 0.155], c: WHITE, glow: 0.6 }, 6); g.ball(1, { at: [x + s * 0.09, y - 0.012, z + 0.112], s: [0.026, 0.017, 0.012], c: '#FFAA9A' }, 8); }
            g.cone(0.034, 0.066, { at: [x, y - 0.004, z + 0.168], rot: [Math.PI / 2, 0, 0], c: '#FF9A4E' }, 9);
            g.taper([[x, y + 0.155, z], [x + 0.03, y + 0.225, z], [x + 0.075, y + 0.235, z]], t => 0.017 * (1 - t * 0.5), { c: '#FFC94A', rot: [0, 0, 0] }, 7, 6);
            for (const s of [-1, 1]) g.ball(1, { at: [x + s * 0.15, y - 0.04, z + 0.02], rot: [0, 0, s * 0.5 + W[2]], s: [0.045, 0.085, 0.07], c: '#FFC23E' }, 12);
          }
          return;
        }
        if (nest) {
          for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; g.taper([[Math.cos(a) * 0.3, 0.02, Math.sin(a) * 0.24], [Math.cos(a + 0.5) * 0.36, 0.06, Math.sin(a + 0.5) * 0.3], [Math.cos(a + 1) * 0.31, 0.1, Math.sin(a + 1) * 0.25]], () => 0.016, { c: i % 2 ? '#B9824E' : '#D9A66C' }, 6, 5); }
          g.turned([[0, 0.02], [0.2, 0.03], [0.26, 0.12], [0.28, 0.3], [0.5, 0.36], [0.51, 0.385], [0.27, 0.34], [0.23, 0.2], [0, 0.14]], { c: { y: [shade(c, 0.14), lighten(c, 0.16)] } }, 34, 3);
          g.ring(0.272, 0.034, { at: [0, 0.25, 0], s: [1, 1.5, 1], c: '#E8607A' }, 34, 8);
          for (const [x, z, k] of [[-0.13, 0.04, 1], [0.12, 0.05, 0.95], [0, -0.08, 1.08]] as const) {
            g.ball(1, { at: [x, 0.4 * k, z], s: [0.105, 0.115, 0.1], c: { y: ['#FFC94A', '#FFE88A'] } }, 16);
            for (const s of [-1, 1]) g.ball(0.016, { at: [x + s * 0.036, 0.425 * k, z + 0.094], c: INK }, 8);
            g.cone(0.024, 0.045, { at: [x, 0.4 * k, z + 0.118], rot: [Math.PI / 2, 0, 0], c: '#FF9A4E' }, 8);
            g.taper([[x, 0.5 * k, z], [x + 0.02, 0.55 * k, z], [x + 0.05, 0.56 * k, z]], t => 0.012 * (1 - t * 0.5), { c: '#FFC94A' }, 6, 5);
          }
          return;
        }
        g.turned([[0.5, 0.02], [0.52, 0.045], [0.27, 0.075], [0.255, 0.2], [0.2, 0.29], [0, 0.315]], { c: { y: [shade(c, 0.12), lighten(c, 0.2)] } }, 36, 4);
        for (const r of [0.34, 0.42]) g.ring(r, 0.007, { at: [0, 0.071 - (r - 0.27) * 0.1, 0], c: shade(c, 0.16) }, 36, 5);
        g.ring(0.262, 0.03, { at: [0, 0.115, 0], s: [1, 1.7, 1], c: '#E8607A' }, 34, 8);
        for (const s of [-1, 1]) g.blade([[0.2, 0.12, 0.17], [0.27 + s * 0.05, 0.1 - s * 0.02, 0.26], [0.33 + s * 0.1, 0.06, 0.3]], t => 0.036 * (1 - t * 0.3), 0.012, { c: '#E8607A' }, 8);
      } },
    ],
  },
  /** Water jumping up. with: { big }. */
  splash: {
    parts: [
      { build: (g, c = '#7FD0F2', o) => {
        const k = on(o, 'big') ? 1.45 : 1, n = 11, R = rng(3);
        for (let ring = 0; ring < 2; ring++) for (let i = 0; i < n; i++) {
          const a = ((i + ring * 0.5) / n) * TAU, r0 = 0.2 + ring * 0.1, h = (0.44 - ring * 0.17 + R() * 0.12) * k, out = 0.13 + ring * 0.09;
          g.taper([[Math.cos(a) * r0, 0, Math.sin(a) * r0 * 0.7], [Math.cos(a) * (r0 + out * 0.4), h * 0.6, Math.sin(a) * (r0 + out * 0.4) * 0.7], [Math.cos(a) * (r0 + out), h, Math.sin(a) * (r0 + out) * 0.7]], t => 0.055 * (1 - t * 0.72) * k, { c: { y: [c, '#F2FCFF'] }, glow: 0.12 }, 10, 8);
          if (i % 2) g.ball(0.03 * k, { at: [Math.cos(a) * (r0 + out * 1.3), h * 1.13, Math.sin(a) * (r0 + out) * 0.7], c: '#EAFAFF', glow: 0.15 }, 10);
        }
        g.ring(0.4 * k, 0.035, { at: [0, 0.012, 0], s: [1, 0.5, 0.7], c: '#E6F9FF' }, 36, 6);
      } },
    ],
    move: (parts, t) => { const k = 1 + Math.sin(t * 5.2) * 0.05; parts[0]!.scale.set(1 / k, k, 1 / k); },
  },
  /** One board. with: { flat } lying on the water, else standing in the sand. */
  surf: (g, c = '#FF9C8A', o) => {
    const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.2, 0.08, 0.2, 0.82, 0, 1.1); s.bezierCurveTo(-0.2, 0.82, -0.2, 0.08, 0, 0);
    const flat = on(o, 'flat'), T = { rot: (flat ? [-Math.PI / 2, 0, Math.PI / 2] : [-0.08, 0, 0]) as V3 }, at: V3 = flat ? [0.55, 0.06, 0] : [0, 0, 0];
    g.extrude(s, 0.05, { ...T, at, c: { y: [c, lighten(c, 0.3)] } }, 0.018, 20);
    const st = new THREE.Shape(); st.moveTo(-0.028, 0.06); st.lineTo(0.028, 0.06); st.lineTo(0.02, 1.0); st.lineTo(-0.02, 1.0);
    const up: V3 = flat ? [0.55, 0.095, 0] : [0, 0.002, 0.036];
    g.extrude(st, 0.012, { ...T, at: up, c: '#FFFBEE' }, 0);
    for (const y of [0.42, 0.55, 0.68]) { const at2: V3 = flat ? [0.55 - y, 0.1, 0] : [0, y * Math.cos(0.08), 0.045 - y * Math.sin(0.08)]; g.star(0.066, 0.014, { rot: T.rot, at: at2, c: '#FFD25E' }); }
  },
  /** A round striped balloon with ropes under it: whatever flies hangs 0.62 below its `y` (put the van at the balloon's y − 0.62). */
  big_balloon: {
    parts: [{ build: (g, c = '#F0707E') => {
      const cs = [c, '#FFF6E4', '#FFD25E', '#FFF6E4'], n = 16;
      const side = new THREE.CatmullRomCurve3([[0.13, 0.12], [0.25, 0.24], [0.41, 0.46], [0.505, 0.72], [0.46, 0.96], [0.29, 1.13], [0.1, 1.185], [0, 1.19]].map(([x, y]) => new THREE.Vector3(x, y, 0))).getPoints(28).map(q => new THREE.Vector2(Math.max(0, q.x), q.y));
      for (let i = 0; i < n; i++) {
        // one gore after another, so the stripes run from the crown to the mouth
        const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU, geo = new THREE.LatheGeometry(side, 4, a0, a1 - a0);
        g.add(geo, { c: { y: [shade(cs[i % 4]!, 0.12), lighten(cs[i % 4]!, 0.12)] } });
      }
      g.ring(0.13, 0.022, { at: [0, 0.12, 0], c: '#C98F5E' }, 22, 7);
      g.ball(0.04, { at: [0, 1.2, 0], c: '#FFD25E' }, 10);
      for (const s of [-1, 1]) for (const z of [-1, 1]) g.taper([[s * 0.1, 0.12, z * 0.08], [s * 0.24, -0.02, z * 0.12], [s * 0.36, -0.14, z * 0.14]], () => 0.011, { c: '#B9824E' }, 8, 5);
    } }],
    move: (parts, t) => { parts[0]!.position.y = Math.sin(t * 1.3) * 0.018; parts[0]!.rotation.z = Math.sin(t * 0.9) * 0.012; },
  },
  /** A sheet with a few lines and a drawing. with: { by: 'heart' | 'shell' | 'cup' | 'question' | 'rules' } what is drawn on it. */
  note: (g, c = '#FFFBEE', o) => {
    const by = String(o?.by ?? 'heart'), O: V3 = [-0.16, 0, 0], Z = (y: number): number => 0.022 - (y - 0.3) * Math.sin(0.16) + 0.004;
    g.box(0.46, 0.56, 0.02, { at: [0, 0.29, 0], rot: O, c: { y: [shade(c, 0.07), c] } }, 0.008);
    if (by === 'rules') {
      // one, two, three; and the third one is the one that matters: a nose, and a line across it
      ([[0.49, 0.22], [0.37, 0.26]] as const).forEach(([y, w], i) => { figure(g, i + 1, [-0.155, y, Z(y)], 0.085, '#8E6BC4', 0.1, O); g.box(w, 0.018, 0.006, { at: [-0.08 + w / 2, y, Z(y)], rot: O, c: '#A9B8DE' }, 0); });
      figure(g, 3, [-0.155, 0.2, Z(0.2)], 0.1, '#E8506A', 0.12, O);
      g.ball(1, { at: [0.05, 0.2, Z(0.2)], s: [0.088, 0.066, 0.016], c: '#5A4038' }, 16); g.ball(1, { at: [0.025, 0.225, Z(0.2) + 0.014], s: [0.02, 0.012, 0.005], c: '#FFFFFF' }, 8);
      g.hoop(0.125, 0.017, { at: [0.05, 0.2, Z(0.2) + 0.012], rot: O, c: '#E8506A' }, 28, 6); g.capsule(0.017, 0.2, { at: [0.05, 0.2, Z(0.2) + 0.016], rot: [-0.16, 0, 0.8], c: '#E8506A' }, 6);
      return;
    }
    for (const [y, w] of [[0.47, 0.3], [0.41, 0.34], [0.35, 0.22]] as const) g.box(w, 0.016, 0.006, { at: [(w - 0.34) / 2, y, Z(y)], rot: O, c: '#A9B8DE' }, 0);
    if (by === 'heart') g.heart(0.075, 0.02, { at: [0, 0.18, Z(0.18)], rot: O, c: '#F0606A' });
    if (by === 'cup') { g.cyl(0.075, 0.055, 0.1, { at: [-0.01, 0.17, Z(0.17)], s: [1, 1, 0.3], c: '#4F9BE0' }, 16); g.hoop(0.034, 0.011, { at: [0.08, 0.175, Z(0.17)], c: '#4F9BE0' }, 14, 5); }
    if (by === 'shell') g.ball(1, { at: [0, 0.17, Z(0.17)], s: [0.08, 0.065, 0.014], c: '#F5A8C0' }, 14);
    if (by === 'question') { g.taper([[-0.055, 0.22, 0], [0, 0.265, 0], [0.055, 0.215, 0], [0.005, 0.165, 0], [0, 0.13, 0]].map(([x, y]): V3 => [x!, y!, Z(y!)]), () => 0.015, { c: '#8E6BC4' }, 16, 6); g.ball(0.018, { at: [0, 0.09, Z(0.09)], c: '#8E6BC4' }, 8); }
  },
  /** A clock with bells, on a little cloud when it hangs in the sky. with: { h: 1 … 12 } the hour, { half } past it, { cloud }. */
  clock: {
    parts: [{ build: (g, c = '#FF8FA8', o) => {
      const h = num(o, 'h', 3), half = on(o, 'half') ? 0.5 : 0, y = 0.54, Z = 0.1, at = (k: number, r: number): [number, number] => { const a = (k / 12) * TAU; return [Math.sin(a) * r, y + Math.cos(a) * r]; };
      if (on(o, 'cloud')) for (const [x, cy, z, r] of [[-0.34, 0.08, 0.06, 0.16], [-0.12, 0.04, 0.14, 0.18], [0.13, 0.05, 0.13, 0.17], [0.35, 0.08, 0.05, 0.15], [0, 0.1, -0.1, 0.2]] as const) g.ball(1, { at: [x, cy, z], s: [r, r * 0.78, r * 0.85], c: '#FFFFFF' }, 16);
      else for (const s of [-1, 1]) g.taper([[s * 0.2, 0.2, 0], [s * 0.27, 0.07, 0.02], [s * 0.31, 0.03, 0.03]], t => 0.045 * (1 - t * 0.2), { c: '#E9B94E' }, 8, 9);
      for (const s of [-1, 1]) { g.ball(1, { at: [s * 0.25, y + 0.42, 0], rot: [0, 0, s * -0.55], s: [0.15, 0.105, 0.11], c: { y: ['#E9A93E', '#FFE08A'] } }, 18); g.ball(0.028, { at: [s * 0.31, y + 0.53, 0], c: '#E9A93E' }, 8); }
      g.taper([[-0.1, y + 0.46, 0], [0, y + 0.58, 0], [0.1, y + 0.46, 0]], () => 0.02, { c: '#E9A93E' }, 12, 7);
      g.cyl(0.44, 0.44, 0.17, { at: [0, y, 0], rot: [Math.PI / 2, 0, 0], c: c }, 44); g.hoop(0.425, 0.05, { at: [0, y, 0.085], c: { y: [shade(c, 0.08), lighten(c, 0.2)] } }, 44, 10);
      g.cyl(0.385, 0.385, 0.02, { at: [0, y, 0.09], rot: [Math.PI / 2, 0, 0], c: '#FFFDF4' }, 44);
      // every hour a dot; the quarters in numbers; the hour it is now, big and in colour
      for (let k = 1; k <= 12; k++) {
        const [x, ky] = at(k, 0.305);
        if (k === h) { g.cyl(0.088, 0.088, 0.012, { at: [x, ky, Z + 0.004], rot: [Math.PI / 2, 0, 0], c: '#F0506E' }, 24); figure(g, k, [x, ky, Z + 0.016], 0.108, '#FFFFFF', 0.11); }
        else if (k % 3 === 0) figure(g, k, [x, ky, Z + 0.004], 0.088, '#6E7BA8', 0.1);
        else g.ball(0.0135, { at: [x, ky, Z], c: '#A9B4D6' }, 8);
      }
      const hand = (k: number, len: number, fat: number, col: string, z: number): void => { const a = (k / 12) * TAU, tip: V3 = [Math.sin(a) * len, y + Math.cos(a) * len, z]; g.taper([[0, y, z], [tip[0] * 0.5, y + (tip[1] - y) * 0.5, z], tip], t => fat * (1 - t * 0.35), { c: col }, 6, 8); };
      hand(half ? 6 : 12, 0.25, 0.019, '#4E5A8E', Z + 0.024); hand(h + half, 0.185, 0.03, '#F0506E', Z + 0.036);
      g.ball(0.035, { at: [0, y, Z + 0.036], c: '#4E5A8E' }, 12);
    } }],
    move: (parts, t, o) => { parts[0]!.position.y = on(o, 'cloud') ? Math.sin(t * 1.5) * 0.02 : 0; parts[0]!.rotation.z = Math.sin(t * 2.2) * 0.025; },
  },
  /** A judge's card on a stick. with: { n } the points. */
  score: {
    parts: [{ build: (g, c = '#FF9C5E', o) => {
      const n = num(o, 'n');
      g.capsule(0.026, 0.36, { at: [0, 0.18, 0], c: '#E9C08E' }, 8);
      g.cyl(0.29, 0.29, 0.04, { at: [0, 0.6, 0], rot: [Math.PI / 2, 0, 0], c }, 36); g.cyl(0.235, 0.235, 0.02, { at: [0, 0.6, 0.02], rot: [Math.PI / 2, 0, 0], c: '#FFFDF4' }, 36);
      figure(g, n, [0, 0.6, 0.036], 0.29, n ? '#4E5A8E' : '#F0506E', 0.105);
    } }],
    move: (parts, t) => { parts[0]!.rotation.z = Math.sin(t * 6) * 0.07; },
  },
  /** Sunglasses with nobody behind them. */
  shades: (g, c = '#4FC4D2') => {
    for (const s of [-1, 1]) {
      g.ball(1, { at: [s * 0.175, 0.13, 0], s: [0.155, 0.125, 0.03], c }, 26); g.ball(1, { at: [s * 0.175, 0.128, 0.014], s: [0.125, 0.097, 0.026], c: { y: ['#2F7F9E', '#1F4E78'] } }, 24);
      g.capsule(0.011, 0.07, { at: [s * 0.175 - 0.04, 0.16, 0.039], rot: [0, 0, -0.8], c: '#DFF8FF', glow: 0.4 }, 6);
      g.taper([[s * 0.32, 0.16, 0], [s * 0.35, 0.165, -0.06], [s * 0.345, 0.15, -0.2]], () => 0.016, { c }, 8, 7);
    }
    g.taper([[-0.04, 0.16, 0.005], [0, 0.178, 0.01], [0.04, 0.16, 0.005]], () => 0.02, { c }, 8, 8);
  },
  /** A wave to stand on: its crest is 0.6 high in the middle. */
  big_wave: {
    parts: [
      { build: (g, c = '#4FB4E8') => {
        const hump = (w: number, h: number, z: number, lo: THREE.ColorRepresentation, hi: THREE.ColorRepresentation, foam: number, seed: number): void => {
          const top = (x: number): number => h * Math.pow(Math.max(0, Math.cos((x / w) * Math.PI * 0.5)), 0.72) * (1 + Math.sin(x * 9 + seed) * 0.035), pts: [number, number][] = [[-w, 0]];
          for (let i = 0; i <= 44; i++) { const x = lerp(-w, w, i / 44); pts.push([x, top(x)]); }
          pts.push([w, 0]);
          g.extrude(pts, 0.07, { at: [0, 0, z], c: { y: [lo, hi] } }, 0.012);
          // foam along the edge: puffs that touch, big ones and small ones
          const R = rng(seed), n = Math.round((w * 2) / (foam * 1.05));
          if (foam) for (let i = 0; i <= n; i++) { const x = lerp(-w * 0.985, w * 0.985, i / n), r = foam * (0.72 + R() * 0.6) * (0.55 + 0.45 * Math.cos((x / w) * 1.4)); g.ball(1, { at: [x, top(x) - r * 0.28, z + 0.018], s: [r * 1.2, r, 0.07], c: '#FFFFFF' }, 14); }
        };
        hump(1.12, 0.6, -0.12, shade(c, 0.26), shade(c, 0.02), 0.1, 2);
        hump(1.02, 0.4, 0.04, shade(c, 0.1), lighten(c, 0.12), 0.062, 5);
        hump(0.88, 0.2, 0.18, lighten(c, 0.08), lighten(c, 0.36), 0.05, 9);
        // the lip that curls over at one side, with foam on its back
        const at = (k: number, out = 0): V3 => { const a = 1.35 + k * 4.9, r = lerp(0.31, 0.07, k) + out; return [-0.88 + Math.cos(a) * r * 1.05, 0.4 + Math.sin(a) * r, 0.03 + k * 0.05]; };
        g.taper(Array.from({ length: 17 }, (_, i) => at(i / 16)), t => 0.115 * (1 - t * 0.66), { s: [1, 1, 0.8], c: { y: [shade(c, 0.08), lighten(c, 0.3)] } }, 34, 12);
        for (let i = 0; i < 8; i++) { const r = 0.075 - i * 0.005; g.ball(1, { at: at(i / 15, 0.085), s: [r, r, r * 0.9], c: '#FFFFFF' }, 12); }
      } },
      { at: [0, 0, 0], build: g => { const R = rng(4); for (let i = 0; i < 9; i++) g.ball(0.022 + R() * 0.022, { at: [lerp(-0.95, 0.95, i / 8), 0.5 + R() * 0.32 - Math.abs(i - 4) * 0.05, 0.1], c: '#F2FCFF', glow: 0.15 }, 9); } },
    ],
    move: (parts, t) => { parts[0]!.position.y = Math.sin(t * 2.1) * 0.012; parts[1]!.position.y = Math.abs(Math.sin(t * 2.6)) * 0.05; },
  },
  /** What a very old van has been mended with: it goes at the same place, turn and size as the van. */
  van_patches: (g) => {
    const patch = (at: V3, rot: V3, w: number, h: number, c: string, dots: string): void => {
      g.box(w, h, 0.02, { at, rot, c }, 0.02);
      const e = new THREE.Euler(...rot), put = (x: number, y: number, z = 0.014): V3 => { const v = new THREE.Vector3(x, y, z).applyEuler(e); return [at[0] + v.x, at[1] + v.y, at[2] + v.z]; };
      for (const [x, y] of [[-0.25, 0.2], [0.2, 0.22], [0.02, -0.04], [-0.24, -0.24], [0.26, -0.2]] as const) g.ball(1, { at: put(x * w, y * h), rot, s: [w * 0.09, w * 0.09, 0.006], c: dots }, 8);
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { g.capsule(0.008, 0.035, { at: put(lerp(-0.36, 0.36, i / 3) * w, s * h * 0.5), rot, c: '#6B4A3C' }, 5); g.capsule(0.008, 0.035, { at: put(s * w * 0.5, lerp(-0.34, 0.34, i / 3) * h), rot: [rot[0], rot[1], rot[2] + Math.PI / 2], c: '#6B4A3C' }, 5); }
    };
    for (const s of [-1, 1] as const) {
      patch([s * 0.507, 0.4, -0.2], [0, s * Math.PI / 2, 0], 0.27, 0.22, '#FFB45E', '#FFF1CF');
      patch([s * 0.5, 0.72, -0.86], [0, s * Math.PI / 2, 0.12], 0.17, 0.17, '#F58FB0', '#FFE3EC');
    }
    patch([-0.24, 0.55, 0.955], [-0.1, 0, 0.1], 0.2, 0.15, '#FFD25E', '#FF9C5E');
    // the bumper is tied on, and one mirror is held with a sticking plaster
    g.hoop(0.075, 0.016, { at: [0.33, 0.25, 0.92], rot: [0, Math.PI / 2, 0], c: '#C98F5E' }, 16, 6); g.taper([[0.33, 0.31, 0.985], [0.39, 0.35, 1.0], [0.42, 0.29, 1.0]], () => 0.014, { c: '#C98F5E' }, 8, 6); g.taper([[0.33, 0.31, 0.985], [0.27, 0.35, 1.0], [0.24, 0.28, 1.0]], () => 0.014, { c: '#C98F5E' }, 8, 6);
    for (const r of [0.6, -0.6]) g.box(0.12, 0.035, 0.012, { at: [-0.58, 0.77, 0.835], rot: [0, 0, r], c: '#FFE6CF' }, 0.004);
  },
  /** A tub full of soapy water. with: { pink } the colour that came off. */
  bathtub: (g, c = '#FFFFFF', o) => {
    const water = on(o, 'pink') ? '#FFC2DE' : '#BFE8FB';
    for (const s of [-1, 1]) for (const z of [-1, 1]) g.ball(0.055, { at: [s * 0.36, 0.05, z * 0.18], c: '#FFD25E' }, 12);
    g.turned([[0.3, 0.06], [0.44, 0.14], [0.52, 0.42], [0.555, 0.46], [0.52, 0.475], [0.47, 0.43], [0.4, 0.18], [0, 0.16]], { s: [1, 1, 0.62], c: { y: [mix(c, '#C9DDF2', 0.5), c] } }, 40, 3);
    g.cyl(0.475, 0.475, 0.02, { at: [0, 0.4, 0], s: [1, 1, 0.62], c: water }, 36);
    const R = rng(12);
    for (let i = 0; i < 20; i++) { const a = R() * TAU, r = 0.2 + R() * 0.26; g.ball(0.05 + R() * 0.045, { at: [Math.cos(a) * r, 0.43 + R() * 0.04, Math.sin(a) * r * 0.6], c: i % 3 ? '#FFFFFF' : lighten(water, 0.4) }, 12); }
  },
};

export const ENGLISH_CUTOUTS: Record<'cupcrab', CutoutDef> = {
  /** Somebody small and blue: a crab who lives in a tea cup. Its `color` is the cup's. */
  cupcrab: {
    face: [0, 0.27, 0.3], fs: 0.78, h: 0.86, build: (g, c) => {
      const body = '#FF9C7E';
      // the cup, upside down over its back, with its handle and a little star
      g.turned([[0.3, 0.3], [0.335, 0.33], [0.32, 0.42], [0.26, 0.68], [0.215, 0.76], [0.12, 0.785], [0, 0.79]], { at: [0, 0, -0.08], c: { y: [shade(c, 0.1), lighten(c, 0.22)] } }, 34, 4);
      g.ring(0.325, 0.026, { at: [0, 0.325, -0.08], c: lighten(c, 0.4) }, 36, 8);
      g.ring(0.13, 0.02, { at: [0, 0.79, -0.08], c: lighten(c, 0.35) }, 26, 7);
      g.hoop(0.12, 0.036, { at: [0.36, 0.54, -0.08], s: [0.9, 1.1, 1], c: { y: [shade(c, 0.08), lighten(c, 0.2)] } }, 24, 9);
      g.star(0.075, 0.03, { at: [-0.02, 0.58, 0.2], rot: [-0.26, 0, 0], c: '#FFFBEE' });
      // the crab under it
      g.ball(1, { at: [0, 0.24, 0.05], s: [0.33, 0.19, 0.25], c: { y: [shade(body, 0.08), lighten(body, 0.14)] } }, 24);
      for (const s of [-1, 1]) {
        g.taper([[s * 0.29, 0.2, 0.12], [s * 0.42, 0.23, 0.18], [s * 0.47, 0.33, 0.2]], () => 0.045, { c: body }, 10, 8);
        g.ball(1, { at: [s * 0.485, 0.4, 0.2], s: [0.1, 0.1, 0.075], c: { y: [body, lighten(body, 0.14)] } }, 16);
        // two fingers to pinch with
        g.taper([[s * 0.44, 0.44, 0.2], [s * 0.405, 0.53, 0.2], [s * 0.455, 0.6, 0.2]], t => 0.055 * (1 - t * 0.72), { c: lighten(body, 0.12) }, 9, 9);
        g.taper([[s * 0.53, 0.44, 0.2], [s * 0.58, 0.53, 0.2], [s * 0.52, 0.605, 0.2]], t => 0.055 * (1 - t * 0.72), { c: lighten(body, 0.12) }, 9, 9);
        // four to walk with: with the claws, ten in all (somebody is going to count them)
        for (let i = 0; i < 4; i++) { const a = [0.62, 0.27, -0.08, -0.42][i]!, x = Math.cos(a), z = Math.sin(a), far = [0.44, 0.52, 0.56, 0.56][i]!; g.taper([[s * x * 0.24, 0.14, 0.05 + z * 0.24], [s * x * (far - 0.1), 0.17, 0.05 + z * (far - 0.1)], [s * x * far, 0.01, 0.05 + z * far]], t => 0.032 * (1 - t * 0.45), { c: { y: [shade(body, 0.12), body] } }, 9, 7); }
      }
    },
  },
};
