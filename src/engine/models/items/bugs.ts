/** Friendly little bugs, perched, head toward +z (the viewer). No realistic legs. */
import * as THREE from 'three';
import { Geo, type Paint, type V3 } from '../../kit/geo';
import { mix, type ColorLike } from '../../kit/palette';
import { defineModels, type Model } from '../types';
import { C, add, eyes, grad, hi, lo, norm, onEllipsoid, pose, qFrom, rotV, settle, shine, spiralShell, spot, INK } from './common';

/** A flat wing: an ellipsoid whose long axis points along `dir` from `root`. Returns its quaternion and centre. */
function wing(g: Geo, root: V3, dir: V3, len: number, w: number, c: Paint, th = 0.008, glow = 0): { q: THREE.Quaternion; at: V3 } {
  const d = norm(dir);
  // build each side from its own +-x so both wings keep their flat side up (no 180-degree flips)
  const sx = d[0] < 0 ? -1 : 1;
  const q = qFrom([sx, 0, 0], d);
  if (sx < 0 && 'fn' in (c as object)) {
    const fn = (c as { fn: (p: THREE.Vector3, n: THREE.Vector3, t: number) => THREE.Color }).fn;
    const flip = new THREE.Vector3();
    c = { fn: (p, n, t) => fn(flip.set(-p.x, p.y, p.z), n, t) };
  }
  const at = add(root, d, len);
  g.ball(1, { at, q, s: [len, th, w], c, glow }, 12);
  return { q, at };
}
/** Paint that runs along a wing's long axis (local x of the unit ellipsoid). */
const along = (a: ColorLike, b: ColorLike): Paint => ({ fn: (p) => mix(a, b, Math.max(0, Math.min(1, (p.x + 1) / 2))) });

/** Two short, thick antennae with ball tips. */
function antennae(g: Geo, base: V3, spread: number, c: ColorLike, tip: ColorLike, len = 0.07): void {
  for (const s of [-1, 1]) {
    const a: V3 = [base[0] + s * spread * 0.4, base[1], base[2]];
    const m: V3 = [base[0] + s * spread, base[1] + len * 0.6, base[2] + len * 0.25];
    const e: V3 = [base[0] + s * spread * 1.5, base[1] + len, base[2] + len * 0.2];
    g.tube([a, m, e], 0.0075, { c }, 6, 5);
    g.ball(0.016, { at: e, c: tip }, 8);
  }
}

const dir = (s: number, fwd: number, el: number): V3 => [s * Math.cos(el) * Math.cos(fwd), Math.sin(el), Math.cos(el) * Math.sin(fwd)];

defineModels({
  butterfly: (p): Model => {
    const wc = C(p, 0, '#FFA8CF'), sc = C(p, 1, '#FFE27A');
    const g = new Geo();
    const body = '#6E5A8C';
    const yb = 0.045;
    g.capsule(0.022, 0.09, { at: [0, yb, -0.015], rot: [Math.PI / 2, 0, 0], c: { y: [hi(body, 0.15), lo(body, 0.1)] } }, 10);
    g.ball(0.036, { at: [0, yb + 0.012, 0.062], c: { y: [body, hi(body, 0.3)] } }, 12);
    eyes(g, [0, yb + 0.018, 0.092], 0.016, 0.0085, '#2E2440');
    g.ball(0.008, { at: [-0.024, yb + 0.004, 0.088], s: [1, 0.7, 0.6], c: '#FF8FB0' }, 6);
    g.ball(0.008, { at: [0.024, yb + 0.004, 0.088], s: [1, 0.7, 0.6], c: '#FF8FB0' }, 6);
    antennae(g, [0, yb + 0.042, 0.066], 0.016, body, sc, 0.065);
    for (const s of [-1, 1]) {
      const el = 0.3;
      const up = wing(g, [s * 0.012, yb + 0.012, 0.012], dir(s, 0.38, el), 0.095, 0.07, along(lo(wc, 0.12), hi(wc, 0.3)), 0.008);
      const n = rotV(up.q, [0, 1, 0]);
      const upn: V3 = n[1] < 0 ? [-n[0], -n[1], -n[2]] : n;
      // spots on top of the upper wing, a tiny one on the lower
      const sp = add(add(up.at, dir(s, 0.38, el), 0.03), upn, 0.007);
      g.ball(1, { at: sp, q: up.q, s: [0.03, 0.006, 0.026], c: sc }, 10);
      g.ball(1, { at: add(sp, dir(s, 0.38, el), -0.052), q: up.q, s: [0.012, 0.006, 0.012], c: hi(sc, 0.4) }, 8);
      const lw = wing(g, [s * 0.012, yb + 0.006, -0.02], dir(s, -0.55, el * 0.8), 0.062, 0.044, along(lo(wc, 0.25), wc), 0.008);
      const ln = rotV(lw.q, [0, 1, 0]);
      const lwn: V3 = ln[1] < 0 ? [-ln[0], -ln[1], -ln[2]] : ln;
      g.ball(1, { at: add(add(lw.at, dir(s, -0.55, el * 0.8), 0.02), lwn, 0.007), q: lw.q, s: [0.018, 0.006, 0.016], c: hi(sc, 0.2) }, 8);
    }
    return { soft: pose(g, [0.3, 0, 0]), thumb: { y: 0.06, zoom: 1.05 } };
  },

  ladybug: (p): Model => {
    const red = C(p, 0, '#F2605E');
    const g = new Geo();
    const head = '#55456E';
    const sc: V3 = [0, 0.01, -0.012], sr: V3 = [0.1, 0.085, 0.112];
    g.dome(1, { at: sc, s: sr, c: grad(red, 0.25, 0.2) }, 18);
    // seam down the back
    const seam: V3[] = [];
    for (let i = 0; i <= 8; i++) {
      const a = 0.35 + (i / 8) * (Math.PI - 0.55);
      seam.push([0, sc[1] + Math.sin(a) * sr[1] * 1.01, sc[2] + Math.cos(a) * sr[2] * 1.01]);
    }
    g.tube(seam, 0.0065, { c: INK }, 10, 5);
    const spots: [number, number, number][] = [[0.55, 0.85, 0.022], [-0.55, 0.85, 0.022], [1.35, 0.5, 0.02], [-1.35, 0.5, 0.02], [2.3, 0.75, 0.018], [-2.3, 0.75, 0.018], [0.3, 0.28, 0.016], [-0.3, 0.28, 0.016]];
    for (const [az, el, r] of spots) {
      const { p: at, n } = onEllipsoid(sc, sr, az, el);
      spot(g, at, n, r, INK, 0.3, 10);
    }
    // head
    g.ball(0.05, { at: [0, 0.038, 0.088], s: [1.05, 0.85, 0.85], c: { y: [head, hi(head, 0.2)] } }, 12);
    for (const s of [-1, 1]) {
      g.ball(0.015, { at: [s * 0.021, 0.046, 0.123], c: '#FFF8EC' }, 10);
      g.ball(0.009, { at: [s * 0.021, 0.046, 0.134], c: INK }, 8);
      g.ball(0.0035, { at: [s * 0.021 + 0.003, 0.05, 0.142], c: '#FFFFFF' }, 5);
    }
    g.ball(0.007, { at: [-0.032, 0.033, 0.122], s: [1, 0.7, 0.6], c: '#FF8FA8' }, 6);
    g.ball(0.007, { at: [0.032, 0.033, 0.122], s: [1, 0.7, 0.6], c: '#FF8FA8' }, 6);
    antennae(g, [0, 0.072, 0.11], 0.012, head, head, 0.04);
    shine(g, [-0.04, 0.072, 0.03], 0.013);
    return { soft: pose(g, [0, -0.45, 0]), thumb: { y: 0.05 } };
  },

  bee: (): Model => {
    const g = new Geo();
    const brown = '#7A5140';
    const bc: V3 = [0, 0.085, -0.02];
    g.ball(1, { at: bc, s: [0.082, 0.078, 0.098], c: { y: ['#F7B23E', '#FFE68A'] } }, 12);
    for (const [z, k] of [[0.0, 0.0], [-0.05, 0.0]] as const) {
      const R = Math.sqrt(Math.max(0, 1 - ((z - bc[2]) / 0.098) ** 2));
      g.hoop(1, 0.016 + k, { at: [0, bc[1], z], s: [0.083 * R, 0.079 * R, 1], c: { y: [lo(brown, 0.1), hi(brown, 0.15)] } }, 16, 6);
    }
    g.cone(0.02, 0.03, { at: [0, bc[1] - 0.004, bc[2] - 0.106], rot: [-Math.PI / 2, 0, 0], c: brown }, 8);
    // head
    g.ball(0.05, { at: [0, 0.1, 0.075], c: { y: ['#F7C24E', '#FFEDA6'] } }, 12);
    eyes(g, [0, 0.105, 0.118], 0.02, 0.0095);
    g.ball(0.009, { at: [-0.031, 0.09, 0.112], s: [1, 0.7, 0.6], c: '#FF9C8A' }, 6);
    g.ball(0.009, { at: [0.031, 0.09, 0.112], s: [1, 0.7, 0.6], c: '#FF9C8A' }, 6);
    antennae(g, [0, 0.142, 0.085], 0.013, brown, brown, 0.05);
    // wings: up and back
    for (const s of [-1, 1]) {
      wing(g, [s * 0.02, 0.155, -0.015], [s * 0.7, 0.75, -0.35], 0.05, 0.034, along('#DDF1FF', '#FDFBFF'), 0.008);
      wing(g, [s * 0.02, 0.15, -0.04], [s * 0.75, 0.5, -0.75], 0.036, 0.024, along('#D3EAFA', '#F6FAFF'), 0.008);
    }
    shine(g, [-0.035, 0.14, 0.01], 0.012);
    return { soft: pose(g, [0, -0.5, 0]), thumb: { y: 0.08 } };
  },

  snail: (p): Model => {
    const shell = C(p, 0, '#F2A27E'), body = C(p, 1, '#F6DDA8');
    const s = new Geo();
    // body: a soft slug rising into the head at the front (+z)
    s.taper([[0, 0.022, -0.1], [0, 0.026, -0.02], [0, 0.03, 0.05], [0, 0.07, 0.095]], t => 0.022 + 0.018 * Math.sin(Math.min(1, t * 1.3) * Math.PI * 0.5), { c: grad(body, 0.18, 0.22) }, 12, 8);
    s.ball(0.04, { at: [0, 0.085, 0.1], c: grad(body, 0.1, 0.3) }, 12);
    for (const k of [-1, 1]) {
      const tip: V3 = [k * 0.026, 0.155, 0.11];
      s.taper([[k * 0.012, 0.11, 0.1], [k * 0.02, 0.135, 0.108], tip], t => 0.009 - t * 0.002, { c: hi(body, 0.1) }, 6, 6, false);
      s.ball(0.017, { at: tip, c: INK }, 10);
      s.ball(0.006, { at: [tip[0] + 0.005, tip[1] + 0.007, tip[2] + 0.012], c: '#FFFFFF' }, 6);
    }
    s.ball(0.009, { at: [-0.028, 0.08, 0.13], s: [1, 0.7, 0.6], c: '#FF9CA8' }, 6);
    s.ball(0.009, { at: [0.028, 0.08, 0.13], s: [1, 0.7, 0.6], c: '#FF9CA8' }, 6);
    s.hoop(0.012, 0.0045, { at: [0, 0.075, 0.137], rot: [0.2, 0, Math.PI], c: '#C2706A' }, 8, 4, Math.PI);
    // shell on the back, spiral facing +x (and a mirror spiral on -x so both sides read)
    const sh = new Geo();
    spiralShell(sh, { r0: 0.009, r1: 0.06, turns: 2.4, fat: 0.62, rise: 0.025, c: grad(shell, 0.22, 0.25), stripe: hi(shell, 0.45), start: -Math.PI * 0.7 });
    s.merge(sh, { at: [0.006, 0.105, -0.035], rot: [0, Math.PI / 2, 0] });
    s.ball(0.06, { at: [0, 0.105, -0.035], s: [0.5, 1.05, 1.05], c: grad(shell, 0.2, 0.2) }, 12);
    shine(s, [0.04, 0.15, -0.01], 0.011);
    const g = pose(s, [0, -0.75, 0]);
    return { soft: g, thumb: { y: 0.08 } };
  },

  dragonfly: (p): Model => {
    const bc = C(p, 0, '#5FC2D8'), wc = C(p, 1, '#D4F1FF');
    const g = new Geo();
    const y = 0.04;
    // long tail along -z with soft bands
    g.taper([[0, y, -0.02], [0, y + 0.004, -0.1], [0, y + 0.012, -0.19]], t => 0.016 - t * 0.006, { c: { y: [lo(bc, 0.15), hi(bc, 0.2)] } }, 12, 8);
    for (let i = 1; i <= 4; i++) {
      const t = i / 5;
      g.hoop(0.0155 - t * 0.006, 0.0042, { at: [0, y + 0.012 * t * t * 0.8 + 0.001, -0.02 - t * 0.17], c: lo(bc, 0.35) }, 10, 4);
    }
    g.ball(0.028, { at: [0, y + 0.004, 0.012], s: [1, 0.95, 1.2], c: grad(bc, 0.15, 0.25) }, 12);
    g.ball(0.032, { at: [0, y + 0.012, 0.055], c: grad(bc, 0.1, 0.3) }, 12);
    // big round eyes
    for (const s of [-1, 1]) {
      g.ball(0.019, { at: [s * 0.022, y + 0.026, 0.07], c: INK }, 10);
      g.ball(0.0065, { at: [s * 0.022 + 0.005, y + 0.035, 0.085], c: '#FFFFFF' }, 6);
    }
    g.hoop(0.01, 0.0035, { at: [0, y + 0.003, 0.085], rot: [0.3, 0, Math.PI], c: lo(bc, 0.4) }, 8, 4, Math.PI);
    // four long wings, nearly flat, slightly swept
    for (const s of [-1, 1]) {
      wing(g, [s * 0.012, y + 0.025, 0.022], dir(s, 0.18, 0.12), 0.085, 0.024, along(hi(wc, 0.1), lo(wc, 0.12)), 0.007);
      wing(g, [s * 0.012, y + 0.023, 0.0], dir(s, -0.22, 0.1), 0.078, 0.022, along(hi(wc, 0.1), lo(wc, 0.15)), 0.007);
    }
    shine(g, [-0.012, y + 0.04, 0.06], 0.008);
    return { soft: settle(g), thumb: { y: 0.04, zoom: 1.05 } };
  },

  firefly: (): Model => {
    const g = new Geo();
    const body = '#6C5A8E', head = '#FFA38A';
    // glowing tail
    g.ball(0.056, { at: [0, 0.062, -0.07], s: [1, 0.95, 1.1], c: { y: ['#FFCF45', '#FFF6B0'] }, glow: 0.8 }, 12);
    g.ball(0.03, { at: [0.01, 0.09, -0.08], c: '#FFFBD8', glow: 0.8 }, 10);
    // body with wing covers
    g.ball(0.045, { at: [0, 0.06, 0.0], s: [1, 0.9, 1.15], c: { y: [body, hi(body, 0.2)] } }, 12);
    for (const s of [-1, 1]) {
      g.ball(1, { at: [s * 0.022, 0.085, -0.02], rot: [0.25, s * 0.25, s * -0.3], s: [0.03, 0.014, 0.062], c: { y: [body, hi(body, 0.3)] } }, 12);
      wing(g, [s * 0.015, 0.098, -0.01], [s * 0.7, 0.55, -0.5], 0.032, 0.02, along('#DDEEFF', '#FDFBFF'), 0.007);
    }
    g.ball(0.042, { at: [0, 0.07, 0.06], c: { y: [lo(head, 0.1), hi(head, 0.3)] } }, 12);
    eyes(g, [0, 0.076, 0.096], 0.017, 0.0085);
    g.ball(0.008, { at: [-0.027, 0.062, 0.092], s: [1, 0.7, 0.6], c: '#FF7E8E' }, 6);
    g.ball(0.008, { at: [0.027, 0.062, 0.092], s: [1, 0.7, 0.6], c: '#FF7E8E' }, 6);
    antennae(g, [0, 0.105, 0.07], 0.012, body, '#FFE27A', 0.05);
    return { soft: pose(g, [0, -0.95, 0]), thumb: { y: 0.06 } };
  },

  beetle: (p): Model => {
    const shell = C(p, 0, '#4FBFA6');
    const g = new Geo();
    const dark = mix(shell, '#3A2A55', 0.42);
    const sc: V3 = [0, 0.008, -0.025], sr: V3 = [0.085, 0.08, 0.1];
    // round shiny wing cases with a seam down the middle
    g.dome(1, { at: sc, s: sr, c: grad(shell, 0.35, 0.3) }, 18);
    const seam: V3[] = [];
    for (let i = 0; i <= 8; i++) {
      const a = 0.25 + (i / 8) * (Math.PI - 0.45);
      seam.push([0, sc[1] + Math.sin(a) * sr[1] * 1.01, sc[2] + Math.cos(a) * sr[2] * 1.01]);
    }
    g.tube(seam, 0.0065, { c: dark }, 10, 5);
    g.ring(1, 0.008, { at: [0, sc[1] + 0.004, sc[2]], s: [sr[0], 1, sr[2]], c: lo(shell, 0.35) }, 16, 5);
    // thorax and head
    g.ball(0.05, { at: [0, 0.042, 0.075], s: [1.1, 0.78, 0.7], c: { y: [dark, hi(dark, 0.25)] } }, 12);
    g.ball(0.035, { at: [0, 0.04, 0.11], c: { y: [dark, hi(dark, 0.22)] } }, 12);
    // a rounded little horn
    g.taper([[0, 0.058, 0.128], [0, 0.095, 0.15], [0, 0.125, 0.138]], t => 0.014 - t * 0.005, { c: { y: [dark, hi(shell, 0.2)] } }, 8, 7);
    for (const s of [-1, 1]) {
      g.ball(0.012, { at: [s * 0.022, 0.046, 0.135], c: '#FFF8EC' }, 8);
      g.ball(0.0075, { at: [s * 0.022, 0.046, 0.143], c: INK }, 8);
      g.ball(0.003, { at: [s * 0.022 + 0.0025, 0.05, 0.149], c: '#FFFFFF' }, 5);
    }
    g.ball(0.007, { at: [-0.032, 0.032, 0.128], s: [1, 0.7, 0.6], c: '#FF8FA8' }, 6);
    g.ball(0.007, { at: [0.032, 0.032, 0.128], s: [1, 0.7, 0.6], c: '#FF8FA8' }, 6);
    // gloss
    shine(g, [-0.04, 0.07, 0.0], 0.012);
    g.ball(1, { at: [0.038, 0.072, -0.02], rot: [0.55, 0, -0.35], s: [0.008, 0.004, 0.024], c: hi(shell, 0.75) }, 8);
    return { soft: pose(g, [0, -0.45, 0]), thumb: { y: 0.05 } };
  },
});
