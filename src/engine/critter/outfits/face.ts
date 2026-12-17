/** Face slot: glasses, goggles, mustache, nose (eye-line space or skull space, see ../outfits.ts). */
import * as THREE from 'three';
import { Geo, heartShape, starShape, type V3 } from '../../kit/geo';
import { lighten, shade } from '../../kit/palette';
import { SKZ, def, extrudeGeo, faceAt, framed, pick, skullR, softPoly } from './fit';

/** Temples and bridge shared by the glasses (eye-line space). */
function arms(g: Geo, frame: string, half: number, y = 0.004): void {
  for (const s of [-1, 1]) g.tube([[s * (0.118 + half - 0.004), y, 0.25], [s * 0.262, y + 0.008, 0.16], [s * 0.306, y + 0.012, 0.03]], 0.0075, { c: frame }, 8, 5);
}

/** A framed lens shape placed over each eye. */
function lensFrames(g: Geo, outer: () => THREE.Shape, inner: () => THREE.Shape, frame: string, depth = 0.016, y = 0): void {
  for (const s of [-1, 1]) {
    g.add(extrudeGeo(framed(outer(), inner()), depth, 0.005, 10), { at: [s * 0.118, y, 0.262], rot: [0, s * 0.36, 0], c: { y: [shade(frame, 0.12), lighten(frame, 0.08)] } });
  }
}

def('face', 'glasses_star', colors => {
  const frame = pick(colors, 0, '#FFD45E');
  const g = new Geo();
  lensFrames(g, () => starShape(0.098, 5, 0.6, 0.28), () => starShape(0.077, 5, 0.6, 0.3), frame, 0.016, 0.006);
  g.tube([[-0.04, 0.026, 0.282], [0, 0.034, 0.29], [0.04, 0.026, 0.282]], 0.008, { c: frame }, 6, 5);
  arms(g, frame, 0.07, 0.01);
  // tiny sparkle on one tip
  g.ball(0.008, { at: [-0.118 - 0.02, 0.09, 0.27], c: '#FFFFFF', glow: 0.5 }, 6);
  return { face: g };
});

def('face', 'glasses_heart', colors => {
  const frame = pick(colors, 0, '#E86A9E');
  const g = new Geo();
  lensFrames(g, () => heartShape(0.165), () => heartShape(0.126), frame, 0.016, -0.004);
  g.tube([[-0.05, 0.03, 0.28], [0, 0.036, 0.29], [0.05, 0.03, 0.28]], 0.008, { c: frame }, 6, 5);
  arms(g, frame, 0.07, 0.016);
  return { face: g };
});

def('face', 'shades', colors => {
  const frame = pick(colors, 0, '#4A3B5C'), lens = pick(colors, 1, '#3B3A78');
  const g = new Geo();
  const lensShape = (m: number): THREE.Shape => {
    const pts: [number, number][] = [[-0.07, 0.042], [0.07, 0.048], [0.062, -0.03], [0.02, -0.052], [-0.05, -0.048], [-0.07, -0.02]];
    return softPoly((m > 0 ? pts : pts.map(([x, y]) => [-x, y] as [number, number]).reverse()), 0.03);
  };
  for (const s of [-1, 1]) {
    const shp = lensShape(s);
    const at: V3 = [s * 0.12, 0.002, 0.266];
    g.add(extrudeGeo(shp, 0.016, 0.006, 10), { at, rot: [0, s * 0.34, 0], s: [1.1, 1.1, 1], c: { y: [shade(lens, 0.1), lighten(lens, 0.2)] } });
    // frame top bar and a glint
    g.tube([[s * 0.05, 0.046, 0.285], [s * 0.12, 0.054, 0.282], [s * 0.19, 0.046, 0.242]], 0.011, { c: frame }, 10, 6);
    g.capsule(0.006, 0.03, { at: [s * 0.12 - 0.022, 0.016, 0.284], rot: [0, s * 0.34, -0.7], c: '#FFFFFF', glow: 0.3 }, 6);
    g.ball(0.005, { at: [s * 0.12 + 0.008, -0.012, 0.288], c: '#FFFFFF', glow: 0.3 }, 6);
  }
  g.tube([[-0.05, 0.036, 0.285], [0, 0.044, 0.292], [0.05, 0.036, 0.285]], 0.009, { c: frame }, 6, 5);
  arms(g, frame, 0.07, 0.034);
  return { face: g };
});

def('face', 'goggles', colors => {
  const frame = pick(colors, 0, '#FFAA5C'), lens = pick(colors, 1, '#A8DDF5'), strap = pick(colors, 2, '#4A3B5C');
  const g = new Geo();
  for (const s of [-1, 1]) {
    const at: V3 = [s * 0.12, 0, 0.262];
    const rot: V3 = [0, s * 0.36, 0];
    // chunky round rim (a short tube), a lens ring and a glint at the edge (the eyes stay visible)
    g.add(new THREE.CylinderGeometry(0.08, 0.08, 0.034, 22, 1, true).rotateX(Math.PI / 2), { at, rot, c: { y: [shade(frame, 0.15), frame] } });
    const ring = new Geo();
    ring.hoop(0.08, 0.02, { at: [0, 0, 0.016], c: { y: [shade(frame, 0.1), lighten(frame, 0.12)] } }, 24, 7);
    ring.hoop(0.06, 0.008, { at: [0, 0, 0.02], c: lens }, 22, 5);
    ring.hoop(0.05, 0.0055, { at: [0, 0, 0.02], rot: [0, 0, 0.5], c: '#FFFFFF', glow: 0.3 }, 10, 4, 1.1);
    ring.ball(0.012, { at: [0.08, 0.004, 0.016], s: [0.8, 1.6, 0.8], c: shade(frame, 0.2) }, 8);
    g.merge(ring, { at, rot });
    g.add(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 22, 1, true).rotateX(Math.PI / 2), { at: [at[0], at[1], at[2] - 0.004], rot, c: shade(frame, 0.3) });
  }
  g.tube([[-0.05, 0.012, 0.29], [0, 0.026, 0.296], [0.05, 0.012, 0.29]], 0.012, { c: frame }, 6, 6);
  // the strap goes round the back of the head (skull space)
  const h = new Geo();
  const y = -0.012, rx = skullR(y) + 0.012;
  const path: V3[] = [];
  for (let i = 0; i <= 20; i++) {
    const a = 1.0 + (i / 20) * (Math.PI * 2 - 2.0);
    path.push([Math.sin(a) * rx, y, Math.cos(a) * rx * SKZ]);
  }
  h.tube(path, 0.018, { s: [1, 1.2, 1], c: { y: [shade(strap, 0.1), strap] } }, 30, 7);
  for (const s of [-1, 1]) {
    const a = s * 1.0;
    g.tube([[s * 0.19, 0.0, 0.232], [s * 0.235, 0.0, 0.2], [Math.sin(a) * rx * 1.0, 0.0, Math.cos(a) * rx * SKZ * 0.98]], 0.017, { s: [1, 1.15, 1], c: strap }, 6, 6);
  }
  return { face: g, head: h };
});

def('face', 'mustache', (colors, sp) => {
  const c = pick(colors, 0, '#9A6B4F');
  const g = new Geo();
  const f = sp.face;
  const y = f.noseY - 0.018;
  const grad = { y: [shade(c, 0.16), lighten(c, 0.08)] as [THREE.Color, THREE.Color] };
  for (const s of [-1, 1]) {
    const pts: V3[] = [];
    const xs = [0.004, 0.032, 0.064, 0.092, 0.106];
    const ys = [0, -0.008, -0.011, -0.002, 0.018];
    xs.forEach((x, i) => { const p = faceAt(sp, s * x, y + ys[i], 0.012); pts.push(p); });
    g.taper(pts, t => 0.022 * Math.sin(Math.PI * (0.18 + t * 0.7)) + 0.005, { c: grad }, 14, 8, false);
    // the curl at the tip
    const tip = faceAt(sp, s * 0.103, y + 0.026, 0.008);
    g.ball(0.01, { at: tip, c: c }, 8);
  }
  const mid = faceAt(sp, 0, y + 0.002, 0.012);
  g.ball(1, { at: mid, s: [0.02, 0.017, 0.014], c: c }, 10);
  return { head: g };
});

def('face', 'nose_red', (colors, sp) => {
  const c = pick(colors, 0, '#F0606A');
  const g = new Geo();
  const p = faceAt(sp, 0, sp.face.noseY, 0.012);
  g.ball(0.038, { at: p, c: { y: [shade(c, 0.22), lighten(c, 0.08)] } }, 16);
  g.ball(1, { at: [p[0] - 0.012, p[1] + 0.014, p[2] + 0.026], rot: [0, 0, 0.6], s: [0.009, 0.006, 0.004], c: '#FFFFFF', glow: 0.4 }, 8);
  return { head: g };
});
