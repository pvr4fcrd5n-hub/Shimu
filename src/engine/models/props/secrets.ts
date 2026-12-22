/**
 * Who lives in the secrets: Don Pulpo and his eight boots, Migaja the mouse with her door and her tea,
 * the crab with a sign, the Moon taking a bath, cloud sheep, the bird under the hat… (Secretos,
 * src/engine/world/secrets.ts moves them), and the little pictures of the notebook (`sec_pic_<id>`).
 * The builders are exported apart so the world can move a head, a door leaf or a boot by itself.
 */
import * as THREE from 'three';
import { Geo, type V3, type Xf } from '../../kit/geo';
import { buildModel, defineModels, type Model } from '../types';
import { CREAM, GOLD, INK, STONE, TAU, WOOD, WOOD_D, bead, blossom, grad, lbox, lighten, mix, shade } from './common';

const WHITE = '#FFFFFF';
export const OCTO = '#C58BE6', OCTO_IN = '#FFC4DC';
export const RAINBOW = ['#FF8FA3', '#FFB870', '#FFE37A', '#93E0A0', '#86CDF6', '#BDA2F4'];

const soft = (g: Geo, thumb?: Model['thumb']): Model => ({ soft: g, thumb });
/** Any other model of the game, inside this one. */
const use = (g: Geo, id: string, x: Xf, p: Record<string, string | number | boolean> = {}): void => {
  const m = buildModel(id, p, () => 0.4);
  if (m.hard) g.merge(m.hard, x);
  if (m.soft) g.merge(m.soft, x);
};

// ───────────── Don Pulpo ─────────────

const octoSkin = { fn: (p: THREE.Vector3, n: THREE.Vector3): THREE.Color => mix(mix(shade(OCTO, 0.12), '#E08FC8', 0.45), lighten(OCTO, 0.2), Math.min(1, Math.max(0, 0.5 + n.y * 0.55 + p.y * 0.1))) };

/** Head and shoulders: 1.2 tall, the legs join under y = 0.12. `lids`: 0 wide awake … 1 asleep; `look` moves the eyes. */
export function octoHead(lids = 0.24, look: [number, number] = [0, 0], smile = 1): Geo {
  const g = new Geo();
  g.ball(0.5, { at: [0, 0.72, -0.06], s: [1, 1.02, 0.94], c: octoSkin }, 34);
  g.ball(0.36, { at: [0, 0.32, 0.02], s: [1.08, 0.86, 1], c: octoSkin }, 28);
  // freckles on the forehead: thoughts
  for (const [a, e, r] of [[-0.5, 1.02, 0.07], [-0.05, 1.2, 0.05], [0.35, 1.05, 0.06], [2.3, 0.6, 0.09], [3.4, 0.5, 0.08], [4.0, 0.9, 0.07], [1.6, 0.85, 0.06]] as const) {
    const n = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
    g.ball(r, { at: [n.x * 0.495, 0.72 + n.y * 0.505, -0.06 + n.z * 0.465], q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n), s: [1, 0.22, 1], c: '#E7BDF6' }, 10);
  }
  for (const k of [-1, 1]) {
    const E = new Geo();
    E.ball(0.17, { c: { y: ['#F1E8FB', WHITE] } }, 18);
    // a deep violet eye with two lights, looking a little up: he is always wondering something
    const gaze = (yaw: number, pitch: number, r: number): THREE.Vector3 => new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(r);
    const gx = k * -0.08 + look[0] * 0.3, gy = 0.04 + look[1] * 0.3;
    E.add(new THREE.SphereGeometry(0.1735, 20, 8, 0, TAU, 0, 0.72), { q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), gaze(gx, gy, 1)), c: { fn: p => mix(INK, '#8A62C9', Math.max(0, Math.min(1, (0.05 - p.z) / 0.16))) } });
    const l1 = gaze(gx + 0.24, gy + 0.26, 0.173), l2 = gaze(gx - 0.26, gy - 0.22, 0.174);
    bead(E, { at: [l1.x, l1.y, l1.z], s: [0.032, 0.036, 0.012], c: WHITE }, 9, 6);
    bead(E, { at: [l2.x, l2.y, l2.z], s: [0.016, 0.017, 0.008], c: '#E9D6FF' }, 7, 5);
    // the heavy upper lid
    if (lids > 0.01) E.add(new THREE.SphereGeometry(0.181, 18, 9, 0, TAU, 0, Math.PI * (0.1 + 0.44 * lids)), { rot: [0.3, 0, k * -0.2], c: { y: [shade(OCTO, 0.12), lighten(OCTO, 0.12)] } });
    g.merge(E, { at: [k * 0.215, 0.665, 0.335], rot: [-0.08, k * 0.3, 0] });
    g.taper([[k * 0.13, 0.985, 0.345], [k * 0.215, 0.99, 0.315], [k * 0.305, 0.935, 0.262]], t => 0.014 + Math.sin(t * Math.PI) * 0.009, { c: '#9A66C6' }, 8, 6);
    g.ball(0.065, { at: [k * 0.325, 0.475, 0.262], rot: [0, k * 0.85, 0], s: [1.15, 0.72, 0.35], c: '#FF9FC6' }, 10);
  }
  if (smile > 0.5) g.tube([[-0.075, 0.468, 0.362], [0, 0.432, 0.378], [0.075, 0.468, 0.362]], 0.014, { c: '#7A4A9E' }, 14, 6);
  else g.ball(0.042, { at: [0, 0.445, 0.365], s: [0.9, 1.1, 0.5], c: '#8D4C8F' }, 10);
  return g;
}

/** A tentacle through these points (still: for pictures). The world bends its own (src/engine/world/octopus.ts). */
export function octoLeg(g: Geo, path: V3[], r0 = 0.12, r1 = 0.055): void {
  g.taper(path, t => r0 + (r1 - r0) * t, { c: octoSkin }, 14, 9);
}

/** The eight boots, no two alike. Sole on y = 0, toe to +z, the leg goes in at y ≈ 0.27. */
export function bootGeo(i: number): Geo {
  const g = new Geo();
  const boot = (c: string, sole: string, h = 0.27, w = 1): void => {
    g.turned([[0.1 * w, 0.02], [0.105 * w, 0.12], [0.1 * w, h - 0.05], [0.118 * w, h], [0.1 * w, h + 0.004], [0.085 * w, h - 0.03]], { c: { y: [shade(c, 0.14), lighten(c, 0.12)] } }, 14, 3);
    g.ball(0.115 * w, { at: [0, 0.085, 0.1], s: [0.95, 0.72, 1.18], c: { y: [shade(c, 0.12), lighten(c, 0.16)] } }, 14);
    g.box(0.22 * w, 0.045, 0.35, { at: [0, 0.022, 0.055], c: sole }, 0.02);
  };
  switch (i % 8) {
    case 0: boot('#FFD65C', '#E7A93C'); g.ring(0.112, 0.016, { at: [0, 0.265, 0], c: '#FFF0B0' }, 16, 5); break;
    case 1: // the old one from the fishing rod, with its patch
      boot('#B98A66', '#8A6A55'); g.box(0.08, 0.075, 0.02, { at: [0.1, 0.13, 0.04], rot: [0, 1.35, 0.15], c: '#9CC7A0' }, 0.008);
      for (const y of [0.13, 0.17, 0.21]) g.box(0.09, 0.014, 0.012, { at: [0, y, 0.108 - (y - 0.13) * 0.1], rot: [0, 0, 0.3], c: CREAM }, 0); break;
    case 2: boot('#FF9CC0', '#FFFFFF', 0.24); g.heart(0.09, 0.03, { at: [0, 0.175, 0.105], c: '#F0697A' }); g.ring(0.105, 0.024, { at: [0, 0.24, 0], c: '#FFE3EE' }, 16, 6); break;
    case 3: // a cowboy's
      boot('#E09A62', '#9A6547', 0.31); g.cone(0.06, 0.12, { at: [0, 0.055, 0.235], rot: [Math.PI / 2, 0, 0], c: grad('#E09A62') }, 10); g.box(0.12, 0.05, 0.09, { at: [0, 0.0, -0.075], c: '#9A6547' }, 0.01); g.star(0.055, 0.025, { at: [0, 0.2, 0.105], c: GOLD }); break;
    case 4: // for the snow
      boot('#7FB2EE', '#5B79C4', 0.24, 1.08);
      for (let k = 0; k < 9; k++) g.ball(0.047, { at: [Math.sin((k / 9) * TAU) * 0.1, 0.25, Math.cos((k / 9) * TAU) * 0.1], c: { y: ['#EAE2F5', WHITE] } }, 8); break;
    case 5: // a frog
      boot('#84D08F', '#4FA673', 0.22);
      for (const k of [-1, 1]) { g.ball(0.042, { at: [k * 0.055, 0.17, 0.16], c: '#A5E3A2' }, 8); bead(g, { at: [k * 0.055, 0.176, 0.19], s: [0.02, 0.024, 0.014], c: INK }, 7, 5); }
      g.tube([[-0.05, 0.085, 0.236], [0, 0.07, 0.246], [0.05, 0.085, 0.236]], 0.008, { c: INK }, 5, 4); break;
    case 6: // a runner's
      boot('#F0697A', '#FFFFFF', 0.25); g.ball(0.085, { at: [0, 0.07, 0.17], s: [1, 0.7, 0.8], c: WHITE }, 10);
      for (const y of [0.13, 0.17, 0.21]) g.capsule(0.009, 0.09, { at: [0, y, 0.125 - (y - 0.13) * 0.35], rot: [0, 0, Math.PI / 2], c: WHITE }, 5);
      for (const k of [-1, 1]) bead(g, { at: [k * 0.045, 0.235, 0.115], rot: [0, 0, k * 0.5], s: [0.045, 0.02, 0.014], c: WHITE }, 7, 4); break;
    default: // a slipper with a bunny tail
      g.ball(0.12, { at: [0, 0.075, 0.07], s: [1, 0.66, 1.4], c: { y: ['#A992E2', '#D6C6FA'] } }, 14); g.ring(0.09, 0.03, { at: [0, 0.13, -0.01], c: '#EFE7FF' }, 14, 6);
      g.box(0.2, 0.04, 0.33, { at: [0, 0.02, 0.05], c: '#FFF1DC' }, 0.018); g.ball(0.055, { at: [0, 0.165, 0.165], c: { y: ['#FFE9F1', WHITE] } }, 9);
  }
  return g;
}

function octopusStill(): Geo {
  const g = new Geo();
  g.merge(octoHead(0.22, [0.1, 0.3]), { at: [0, 0.42, 0] });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + TAU / 16, x = Math.sin(a), z = Math.cos(a), r = 0.62;
    octoLeg(g, [[x * 0.18, 0.62, z * 0.18], [x * 0.46, 0.66, z * 0.42], [x * (r + 0.05), 0.46, z * r * 0.9], [x * r, 0.24, z * r * 0.88]]);
    g.merge(bootGeo(i), { at: [x * r, 0, z * r * 0.88], rot: [0, a, 0], s: 1.05 });
  }
  return g;
}

/** A curl of tentacle out of the water. */
function tentacleBust(): Geo {
  const g = new Geo();
  octoLeg(g, [[0, 0, 0], [0.02, 0.45, 0.02], [0.1, 0.85, 0.02], [0.34, 1.08, 0.05], [0.56, 0.95, 0.08], [0.5, 0.76, 0.1]], 0.2, 0.075);
  for (const [x, y, z, r] of [[0.15, 0.4, 0.13, 0.05], [0.18, 0.62, 0.12, 0.045], [0.28, 0.8, 0.13, 0.04], [0.42, 0.88, 0.13, 0.034]] as const) bead(g, { at: [x, y, z], s: [r, r, 0.03], c: OCTO_IN }, 9, 6);
  g.ring(0.42, 0.03, { at: [0, 0.03, 0], c: '#E9FBFF' }, 24, 5);
  g.disc(0.75, { at: [0, 0.0, 0], c: '#8FDCE8' }, 28);
  return g;
}

// ───────────── Migaja ─────────────

const FUR = '#EBCBA6', FUR_L = '#FFF3E2', VEST = '#6FC3A4';

/** Migaja, 1 tall: round ears, a waistcoat with two buttons. Arms are apart (`mouseArm`). */
export function mouseGeo(eyes: 'open' | 'happy' = 'open'): Geo {
  const g = new Geo();
  const fur = { y: [shade(FUR, 0.14), lighten(FUR, 0.12)] as [THREE.Color, THREE.Color] };
  g.turned([[0.12, 0.03], [0.235, 0.1], [0.25, 0.24], [0.19, 0.42], [0.1, 0.5]], { c: fur }, 18, 3);
  g.turned([[0.245, 0.12], [0.262, 0.24], [0.205, 0.42], [0.13, 0.485]], { c: { y: [shade(VEST, 0.14), lighten(VEST, 0.14)] } }, 20, 3);
  g.ball(0.15, { at: [0, 0.29, 0.13], s: [0.62, 1.15, 0.92], c: FUR_L }, 12);
  for (const y of [0.24, 0.34]) for (const k of [-1, 1]) bead(g, { at: [k * 0.1, y, 0.235 - (y - 0.24) * 0.3], s: [0.02, 0.02, 0.01], c: GOLD }, 7, 5);
  for (const k of [-1, 1]) bead(g, { at: [k * 0.052, 0.475, 0.185], rot: [0, 0, k * 0.25], s: [0.055, 0.04, 0.025], c: '#F0697A' }, 8, 5);
  bead(g, { at: [0, 0.475, 0.2], s: 0.022, c: '#D9506A' }, 7, 5);
  // head
  g.ball(0.235, { at: [0, 0.665, 0.03], s: [1.04, 0.94, 1], c: fur }, 18);
  g.ball(0.105, { at: [0, 0.612, 0.215], s: [1.05, 0.78, 0.9], c: FUR_L }, 12);
  bead(g, { at: [0, 0.645, 0.31], s: [0.034, 0.026, 0.022], c: '#FF7F9C' }, 8, 6);
  g.tube([[-0.035, 0.592, 0.302], [0, 0.578, 0.31], [0.035, 0.592, 0.302]], 0.007, { c: INK }, 5, 4);
  for (const k of [-1, 1]) {
    if (eyes === 'happy') g.tube([[k * 0.065, 0.69, 0.242], [k * 0.1, 0.715, 0.232], [k * 0.137, 0.69, 0.215]], 0.0095, { c: INK }, 6, 4);
    else { g.ball(0.036, { at: [k * 0.1, 0.695, 0.226], s: [0.9, 1.25, 0.55], c: INK }, 10); bead(g, { at: [k * 0.1 + 0.012, 0.714, 0.247], s: 0.011, c: WHITE }, 6, 4); }
    bead(g, { at: [k * 0.165, 0.625, 0.185], rot: [0, k * 0.7, 0], s: [0.034, 0.022, 0.012], c: '#FFA9B6' }, 7, 4);
    g.ball(0.145, { at: [k * 0.195, 0.875, -0.015], rot: [0.1, k * 0.15, 0], s: [1, 1, 0.34], c: fur }, 14);
    g.ball(0.105, { at: [k * 0.197, 0.872, 0.022], rot: [0.1, k * 0.15, 0], s: [1, 1, 0.26], c: '#FFB3C4' }, 12);
    for (const y of [0, 0.03]) g.tube([[k * 0.09, 0.6 + y * 0.6, 0.29], [k * 0.21, 0.6 + y * 1.6, 0.285]], 0.0035, { c: '#C9A98A' }, 2, 3);
    bead(g, { at: [k * 0.1, 0.03, 0.12], s: [0.075, 0.035, 0.11], c: '#FFB3C4' }, 9, 6);
  }
  g.tube([[0, 0.09, -0.2], [0.12, 0.05, -0.36], [0.3, 0.09, -0.36], [0.4, 0.24, -0.27]], 0.019, { c: '#FFB3C4' }, 16, 6);
  return g;
}
/** One arm hanging from its shoulder at the origin, hand down. */
export function mouseArm(): Geo {
  const g = new Geo();
  g.capsule(0.046, 0.11, { at: [0, -0.08, 0], c: { y: [FUR, lighten(FUR, 0.1)] } }, 8);
  g.ball(0.046, { at: [0, -0.175, 0], c: '#FFB3C4' }, 8);
  return g;
}

/** Her door at the foot of the wall: 0.62 tall. `part` = the frame with its step and lamp, the leaf (hinged on its left edge), or both. */
export function mouseDoor(part: 'frame' | 'leaf' | 'all' = 'all'): Geo {
  const g = new Geo();
  const arch = (w: number, h: number): THREE.Shape => { const s = new THREE.Shape(), r = w / 2; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, Math.PI, false); s.lineTo(-r, 0); return s; };
  if (part !== 'leaf') {
    g.extrude(arch(0.5, 0.62), 0.09, { at: [0, 0, 0], c: { y: [shade(WOOD_D, 0.05), lighten(WOOD, 0.14)] } }, 0.02, 10);
    g.extrude(arch(0.36, 0.53), 0.02, { at: [0, 0.03, 0.045], c: { y: ['#FFB65E', '#FFE6A6'] }, glow: 0.9 }, 0.004, 10);
    // a matchbox for a step, a button for a bell, and a thimble with a daisy
    lbox(g, 0.44, 0.05, 0.2, { at: [0, 0.025, 0.14], c: grad('#8FBDE8', 0.1) }, 0.012);
    lbox(g, 0.36, 0.052, 0.16, { at: [0, 0.027, 0.15], c: CREAM }, 0.01);
    g.cyl(0.035, 0.035, 0.02, { at: [0.215, 0.33, 0.052], rot: [Math.PI / 2, 0, 0], c: '#F0697A' }, 12);
    g.turned([[0.055, 0], [0.05, 0.08], [0.058, 0.09]], { at: [0.33, 0, 0.13], c: { y: ['#C6BFE2', '#F1EDFC'] } }, 12, 2);
    g.tube([[0.33, 0.07, 0.13], [0.335, 0.17, 0.13]], 0.008, { c: '#7CC48A' }, 3, 4);
    const f = new Geo(); blossom(f, [0, 0, 0], WHITE, 0.055); g.merge(f, { at: [0.335, 0.18, 0.13], rot: [0.7, 0, 0] });
  }
  if (part !== 'frame') {
    const x = part === 'leaf' ? 0.18 : 0, z = part === 'leaf' ? 0 : 0.065, y = 0.03;
    g.extrude(arch(0.355, 0.525), 0.035, { at: [x, y, z], c: { y: [shade('#F58F86', 0.12), lighten('#F58F86', 0.12)] } }, 0.01, 10);
    g.heart(0.12, 0.02, { at: [x, y + 0.35, z + 0.02], c: '#FFE6A6', glow: 0.9 });
    for (const d of [-0.09, 0.09]) lbox(g, 0.11, 0.17, 0.012, { at: [x + d * 0.85, y + 0.14, z + 0.018], c: lighten('#F58F86', 0.2) }, 0.01);
    bead(g, { at: [x + 0.13, y + 0.25, z + 0.035], s: 0.022, c: GOLD }, 8, 6);
  }
  return g;
}

/** Tea for two: a thimble for a table, acorn cups, a crumb of cake on a button. 0.3 tall. */
export function teaTable(): Geo {
  const g = new Geo(), m: [string, string] = ['#C9C2E6', '#F4F0FE'];
  g.turned([[0.135, 0], [0.142, 0.02], [0.125, 0.05], [0.112, 0.2], [0.09, 0.235], [0, 0.245]], { c: { y: m } }, 20, 3);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 11; i++) { const a = ((i + (r % 2) * 0.5) / 11) * TAU, R = 0.122 - r * 0.0045; bead(g, { at: [Math.sin(a) * R, 0.08 + r * 0.045, Math.cos(a) * R], s: 0.0085, c: '#B3AAD8' }, 5, 4); }
  g.cyl(0.2, 0.2, 0.024, { at: [0, 0.255, 0], c: { y: ['#FFB9D2', '#FFDCE9'] } }, 26);
  for (const [x, z] of [[-0.02, -0.02], [0.02, -0.02], [-0.02, 0.02], [0.02, 0.02]] as const) bead(g, { at: [x, 0.268, z], s: [0.008, 0.004, 0.008], c: '#D98AAA' }, 5, 4);
  g.cyl(0.055, 0.055, 0.045, { at: [0, 0.292, 0], c: { y: ['#C98A5A', '#FFF1DC'] } }, 10);
  bead(g, { at: [0, 0.326, 0], s: 0.018, c: '#F0697A' }, 8, 6);
  return g;
}
export function acornCup(): Geo {
  const g = new Geo();
  g.lathe([[0.0, 0], [0.03, 0.004], [0.05, 0.03], [0.054, 0.062], [0.046, 0.062], [0.04, 0.03], [0, 0.026]], { c: { y: ['#A97850', '#DDB083'] } }, 14);
  g.disc(0.044, { at: [0, 0.052, 0], c: '#F2A65C' }, 12);
  g.hoop(0.02, 0.006, { at: [0.064, 0.032, 0], c: '#C99467' }, 10, 5);
  return g;
}

// ───────────── the others ─────────────

/** The crab and its sign (the words are drawn on it by the world). 0.75 tall. */
export function crabSign(board = true): Geo {
  const g = new Geo();
  use(g, 'crab_deco', { s: 1.55 });
  if (board) {
    g.cyl(0.018, 0.018, 0.55, { at: [0.3, 0.42, 0.13], c: grad(WOOD, 0.1) }, 7);
    lbox(g, 0.78, 0.36, 0.04, { at: [0.18, 0.72, 0.14], rot: [0, 0, -0.05], c: { y: [WOOD_D, WOOD] } }, 0.03);
    lbox(g, 0.71, 0.29, 0.04, { at: [0.18, 0.72, 0.148], rot: [0, 0, -0.05], c: '#FFF6E0' }, 0.02);
  }
  return g;
}

/** The Moon's face lying on the water (seen from +z and above; its top is −z). r = 1. */
export function moonFace(state: 'sleep' | 'peek' | 'wink'): Geo {
  const g = new Geo(), m = new Geo();
  const glow = 0.28;
  m.ball(1, { s: [1, 1, 0.16], c: { fn: p => mix('#FFF6D2', '#FFD470', Math.min(1, Math.hypot(p.x, p.y)) ** 3) }, glow }, 40);
  for (const [x, y, r] of [[-0.55, 0.5, 0.13], [0.62, 0.34, 0.1], [0.35, 0.68, 0.07], [-0.3, -0.72, 0.1], [0.6, -0.45, 0.12]] as const) m.ball(r, { at: [x, y, 0.105 + (1 - Math.hypot(x, y)) * 0.03], s: [1, 1, 0.12], c: '#FFD98A', glow: 0.4 }, 14);
  const z = 0.158, ink = '#7D66A8';
  for (const k of [-1, 1]) {
    const open = (state === 'peek' && k === 1) || (state === 'wink' && k === -1);
    if (open) {
      m.ball(0.125, { at: [k * 0.3, 0.1, z - 0.01], s: [0.85, 1.2, 0.18], c: ink, glow: 0.5 }, 16);
      bead(m, { at: [k * 0.3 + 0.035, 0.165, z + 0.018], s: [0.036, 0.042, 0.01], c: WHITE, glow: 1 }, 8, 5);
    } else {
      const up = state === 'wink' ? 0.09 : -0.08; // asleep: lashes down; the wink curves up
      m.tube([[k * 0.17, 0.09, z], [k * 0.3, 0.09 + up, z + 0.004], [k * 0.43, 0.09, z]], 0.026, { c: ink, glow: 0.5 }, 10, 5);
    }
    m.ball(0.12, { at: [k * 0.52, -0.13, z - 0.045], s: [1.1, 0.7, 0.2], c: '#FF9F9A', glow: 0.35 }, 12);
  }
  if (state === 'sleep') m.ball(0.05, { at: [0, -0.2, z - 0.005], s: [1, 0.8, 0.3], c: ink, glow: 0.5 }, 10);
  else m.tube([[-0.13, -0.17, z], [0, -0.26, z], [0.13, -0.17, z]], 0.026, { c: ink, glow: 0.5 }, 10, 5);
  g.merge(m, { rot: [-Math.PI / 2, 0, 0] });
  return g;
}

/** A cloud that is a sheep, 0.7 tall. */
export function sheepGeo(asleep = false): Geo {
  const g = new Geo(), wool = { y: ['#D9DDF6', WHITE] as [string, string], pow: 0.7 };
  const dy = asleep ? -0.13 : 0;
  for (const [x, y, z, r] of [[0, 0.37, -0.04, 0.24], [-0.17, 0.35, 0.05, 0.16], [0.17, 0.35, 0.05, 0.16], [-0.15, 0.34, -0.2, 0.17], [0.15, 0.34, -0.2, 0.17], [0, 0.5, -0.1, 0.18], [0, 0.32, -0.3, 0.16], [0, 0.32, 0.12, 0.17], [-0.12, 0.5, 0.02, 0.12], [0.12, 0.5, 0.02, 0.12]] as const) g.ball(r, { at: [x, y + dy, z], c: wool }, 12);
  const fc = '#8E86C4';
  const f = new Geo();
  f.ball(0.135, { s: [0.9, 1, 0.82], c: { y: [shade(fc, 0.1), lighten(fc, 0.14)] } }, 14);
  for (const k of [-1, 1]) {
    f.ball(0.06, { at: [k * 0.14, 0.05, -0.02], rot: [0, 0, k * -0.5], s: [1.2, 0.6, 0.6], c: lighten(fc, 0.12) }, 8);
    if (asleep) f.tube([[k * 0.03, 0.02, 0.112], [k * 0.056, 0.002, 0.108], [k * 0.084, 0.02, 0.098]], 0.0085, { c: '#FFF6E8' }, 5, 4);
    else { f.ball(0.027, { at: [k * 0.052, 0.025, 0.1], s: [1, 1.25, 0.5], c: WHITE }, 8); f.ball(0.016, { at: [k * 0.05, 0.022, 0.113], s: [1, 1.2, 0.5], c: INK }, 7); }
    bead(f, { at: [k * 0.075, -0.035, 0.085], s: [0.022, 0.014, 0.01], c: '#F7AFCB' }, 6, 4);
  }
  for (const [x, y] of [[0, 0.13], [-0.07, 0.1], [0.07, 0.1]] as const) f.ball(0.06, { at: [x, y, 0.02], c: wool }, 9);
  g.merge(f, { at: [0, 0.42 + dy * 1.35, 0.29], rot: asleep ? [0.3, 0, 0.22] : [-0.05, 0, 0] });
  if (!asleep) for (const [x, z] of [[-0.12, 0.08], [0.12, 0.08], [-0.12, -0.2], [0.12, -0.2]] as const) g.capsule(0.032, 0.12, { at: [x, 0.11, z], c: fc }, 7);
  return g;
}

/** The little bird that was asleep under the hat. 0.22 tall. */
export function birdGeo(asleep: boolean): Geo {
  const g = new Geo(), c = '#7FC4E8';
  g.ball(0.105, { at: [0, 0.095, 0], s: [1, 0.92, 1.1], c: { y: ['#FFE6B8', c], pow: 0.8 } }, 14);
  g.ball(0.075, { at: [0, 0.18, 0.04], c: { y: [c, lighten(c, 0.2)] } }, 12);
  g.cone(0.022, 0.05, { at: [0, 0.172, 0.122], rot: [Math.PI / 2, 0, 0], c: '#FFA552' }, 7);
  g.ball(0.05, { at: [0, 0.12, -0.12], rot: [0.6, 0, 0], s: [0.7, 0.4, 1.4], c: shade(c, 0.08) }, 8);
  for (const k of [-1, 1]) {
    if (asleep) g.tube([[k * 0.018, 0.192, 0.108], [k * 0.034, 0.182, 0.106], [k * 0.05, 0.192, 0.097]], 0.005, { c: INK }, 5, 4);
    else { g.ball(0.013, { at: [k * 0.034, 0.19, 0.104], s: [1, 1.2, 0.6], c: INK }, 7); }
    g.ball(0.055, { at: [k * 0.093, 0.1, -0.02], rot: [0.3, 0, 0], s: [0.35, 0.7, 1.15], c: shade(c, 0.06) }, 8);
  }
  g.cone(0.018, 0.05, { at: [0, 0.262, 0.03], rot: [-0.4, 0, 0], c: lighten(c, 0.2) }, 6);
  return g;
}

/** The snowman's bucket hat, brim on y = 0 (as in props/cumbre.ts), and his waving twig (shoulder at the origin, reaching +x). */
export function bucketHat(): Geo {
  const g = new Geo(), c = '#FF9E8A';
  g.cyl(0.13, 0.17, 0.2, { at: [0, 0.095, 0], c: { y: [shade(c, 0.12), lighten(c, 0.15)] } }, 14);
  g.ring(0.17, 0.02, { at: [0, 0, 0], c: shade(c, 0.25) }, 14, 4);
  g.hoop(0.16, 0.012, { at: [0, 0.065, 0], c: '#C9974A' }, 12, 4, Math.PI);
  return g;
}
export function twigArm(): Geo {
  const g = new Geo(), b = '#9A7663', l = '#B98F78';
  g.taper([[0, 0, 0], [0.24, 0.16, 0.04], [0.38, 0.3, 0.03]], t => 0.032 - t * 0.012, { c: { y: [b, l] } }, 6, 6, false);
  g.taper([[0.24, 0.16, 0.04], [0.36, 0.18, 0.1], [0.42, 0.16, 0.14]], t => 0.02 - t * 0.008, { c: l }, 3, 4, false);
  g.taper([[0.31, 0.225, 0.035], [0.3, 0.33, 0.04], [0.27, 0.38, 0.04]], t => 0.018 - t * 0.008, { c: l }, 3, 4, false);
  return g;
}

/** A tiny polite hand with a flower (the arm goes back into the window at the origin, reaching +z). */
export function handFlower(flower = true): Geo {
  const g = new Geo(), skin = '#FFD9BE', sleeve = '#8FCFB0';
  g.taper([[0, 0, -0.1], [0, 0.03, 0.14], [0, 0.1, 0.32]], () => 0.05, { c: { y: [sleeve, lighten(sleeve, 0.2)] } }, 8, 9, true);
  g.ring(0.055, 0.02, { at: [0, 0.105, 0.33], rot: [1.15, 0, 0], c: WHITE }, 12, 5);
  g.ball(0.066, { at: [0, 0.135, 0.4], c: skin }, 12);
  for (const [x, y] of [[-0.045, 0.02], [0, 0.045], [0.045, 0.02]] as const) g.capsule(0.019, 0.03, { at: [x, 0.16 + y, 0.45], rot: [0.9, 0, 0], c: skin }, 6);
  if (flower) {
    g.tube([[0, 0.02, 0.45], [0, 0.2, 0.455], [0.02, 0.42, 0.44]], 0.011, { c: '#7CC48A' }, 8, 5);
    const f = new Geo(); blossom(f, [0, 0, 0], '#FF8FB1', 0.12);
    g.merge(f, { at: [0.02, 0.45, 0.45], rot: [0.95, 0, 0] });
  }
  return g;
}

/** A music note, 0.5 tall. */
export function noteGeo(c: string, two = false): Geo {
  const g = new Geo(), p = { y: [shade(c, 0.12), lighten(c, 0.15)] as [THREE.Color, THREE.Color] };
  const head = (x: number): void => { g.ball(0.1, { at: [x, 0.08, 0], rot: [0, 0, 0.35], s: [1.15, 0.85, 0.6], c: p }, 12); g.capsule(0.02, 0.32, { at: [x + 0.09, 0.26, 0], c: p }, 7); };
  head(0);
  if (two) { head(0.28); g.capsule(0.032, 0.25, { at: [0.23, 0.44, 0], rot: [0, 0, Math.PI / 2 + 0.12], c: p }, 7); } else g.taper([[0.09, 0.44, 0], [0.2, 0.37, 0], [0.22, 0.26, 0]], t => 0.036 * (1 - t * 0.6), { c: p }, 6, 6);
  return g;
}

/** A sparkle of four points facing +z. */
const spark = (g: Geo, at: V3, r: number, c: string, glow = 0.8): void => { g.star(r, r * 0.35, { at, c, glow }, 4, 0.34, 0.1); };
const water = (g: Geo, r = 0.95): void => {
  g.cyl(r, r * 0.97, 0.08, { at: [0, -0.04, 0], c: '#86D6E6' }, 40);
  g.ring(r * 0.93, 0.02, { at: [0, 0.005, 0], c: '#E9FBFF' }, 40, 5);
};
const ground = (g: Geo, c: string, r = 0.95): void => { g.cyl(r, r * 0.95, 0.12, { at: [0, -0.06, 0], c: { y: [shade(c, 0.2), c] } }, 40); };
/** Half a rainbow ring standing in the XY plane. */
export function rainbowArc(g: Geo, R: number, w: number, at: V3, flip = false, glow = 0.35): void {
  RAINBOW.forEach((c, i) => { const r = R - (flip ? RAINBOW.length - 1 - i : i) * w; g.hoop(r, w * 0.55, { at, c, glow }, 36, 6, Math.PI); });
}

// ───────────── the pictures of the notebook ─────────────

const PICS: Record<string, (g: Geo) => void> = {
  lumi: g => {
    g.star(0.55, 0.32, { at: [0, 0.55, 0], c: { y: ['#FFCB55', '#FFF0A0'] }, glow: 0.4 });
    for (const k of [-1, 1]) {
      g.tube([[k * 0.09, 0.67, 0.17], [k * 0.19, 0.62, 0.175], [k * 0.09, 0.57, 0.17]], 0.018, { c: INK }, 8, 5); // > <
      g.ball(0.05, { at: [k * 0.25, 0.5, 0.15], s: [1.1, 0.7, 0.4], c: '#FF9FB0' }, 9);
    }
    g.ball(0.07, { at: [0, 0.47, 0.16], s: [0.9, 1.1, 0.5], c: '#C8586E' }, 12);
    for (const [x, y, r, c] of [[-0.66, 0.95, 0.11, '#FF9CC0'], [0.68, 0.98, 0.13, '#A8DDF5'], [0.74, 0.3, 0.09, '#FFE27A'], [-0.72, 0.28, 0.08, '#C9B4F4'], [0.05, 1.22, 0.09, '#9FE3B4']] as const) spark(g, [x, y, 0.1], r, c);
  },
  fuente: g => {
    g.lathe([[0.72, -0.05], [0.78, 0.05], [0.78, 0.22], [0.68, 0.24], [0.62, 0.16]], { c: grad(STONE, 0.16) }, 30);
    g.disc(0.66, { at: [0, 0.17, 0], c: '#8FE3E6' }, 30);
    g.cyl(0.08, 0.13, 0.42, { at: [0, 0.35, 0], c: grad(STONE, 0.14) }, 14);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.5, x = Math.sin(a), z = Math.cos(a); g.taper([[x * 0.05, 0.55, z * 0.05], [x * 0.22, 1.1, z * 0.22], [x * 0.42, 0.9, z * 0.42], [x * 0.52, 0.2, z * 0.52]], t => 0.05 - t * 0.02, { c: RAINBOW[i]!, glow: 0.3 }, 14, 7); }
    g.merge(noteGeo('#FF8FB1', true), { at: [-0.62, 0.95, 0.2], rot: [0, 0, 0.2], s: 0.7 }); g.merge(noteGeo('#8E7CE0'), { at: [0.6, 1.0, 0.2], rot: [0, 0, -0.2], s: 0.75 });
  },
  deseo: g => {
    water(g, 0.8);
    use(g, 'fish_koi', { at: [0, 0.55, 0], rot: [0, 0.5, 0.75], s: 1.5 });
    g.ball(0.13, { at: [0.5, 1.02, 0.12], c: { y: ['#E3D3F8', WHITE] }, glow: 0.5 }, 16);
    for (const [x, z] of [[-0.3, 0.3], [0.32, 0.25], [0.1, -0.3]] as const) for (let i = 0; i < 3; i++) bead(g, { at: [x * (1 + i * 0.25), 0.12 + i * 0.12, z], s: 0.05 - i * 0.01, c: '#E9FBFF' }, 8, 6);
    g.ring(0.4, 0.025, { at: [0, 0.02, 0], c: '#F2FEFF' }, 28, 5);
  },
  luna: g => {
    g.cyl(1.02, 1.0, 0.08, { at: [0, -0.05, 0], c: '#5E6FC4' }, 44);
    for (const r of [0.78, 0.93]) g.ring(r, 0.016, { at: [0, 0, 0], c: '#A9B8F2' }, 44, 5);
    g.merge(moonFace('wink'), { at: [0, 0.03, 0], s: 0.62 });
    for (const [x, z] of [[-0.75, -0.45], [0.72, -0.5], [0.8, 0.35]] as const) bead(g, { at: [x, 0.02, z], s: 0.03, c: '#FFF3C4', glow: 1 }, 6, 4);
  },
  ocupado: g => {
    use(g, 'mushroom_house', { at: [0.15, 0, -0.1], rot: [0, 0.55, 0], s: 0.34 });
    ground(g, '#A9DE94', 0.85);
    g.merge(handFlower(), { at: [-0.0, 0.36, 0.28], rot: [0, 0.15, 0], s: 1.25 });
  },
  raton: g => {
    g.merge(mouseGeo('happy'), { at: [-0.1, 0, 0], s: 1 });
    for (const [k, r] of [[-1, 0.4], [1, -1.4]] as const) g.merge(mouseArm(), { at: [-0.1 + k * 0.225, 0.42, 0.05], rot: [r, 0, k * 0.35] });
    g.merge(acornCup(), { at: [0.23, 0.44, 0.3], s: 1.9 });
    g.merge(teaTable(), { at: [0.5, 0, 0.12], s: 1.05 });
  },
  titulo: g => {
    const cs = ['#FF8FA3', '#FFB870', '#FFD95E', '#7FD39A', '#A48BEA'];
    cs.forEach((c, i) => g.merge(noteGeo(c, i % 2 === 1), { at: [-0.85 + i * 0.4, 0.12 + Math.sin(i * 1.25) * 0.28 + i * 0.09, i % 2 ? 0.12 : 0], rot: [0, 0, -0.15 + (i % 2) * 0.25], s: 0.88 }));
    spark(g, [-0.5, 1.02, 0], 0.12, '#FFE27A'); spark(g, [0.35, 0.06, 0.1], 0.1, '#A8DDF5');
  },
  pulpo: g => g.merge(octopusStill()),
  huella: g => {
    ground(g, '#F6D9A0');
    const f = new THREE.Color('#D9AE72');
    g.ball(0.33, { at: [-0.2, -0.01, 0.12], rot: [0, 0.3, 0], s: [0.85, 0.09, 1.15], c: f }, 20);
    for (let i = 0; i < 4; i++) g.ball(0.105, { at: [-0.52 + i * 0.185, -0.005, -0.29 - Math.sin((i / 3) * Math.PI) * 0.11], s: [0.9, 0.2, 1.1], c: f }, 12);
    g.merge(crabSign(), { at: [0.18, 0.02, 0.18], rot: [0, 0.1, 0], s: 1.25 });
  },
  arcoiris: g => {
    water(g, 1.0);
    rainbowArc(g, 0.92, 0.045, [0, 0, -0.12]); rainbowArc(g, 0.55, 0.036, [0, 0, 0.02], true);
    use(g, 'fish_koi', { at: [0.42, 0.62, 0.12], rot: [0, 0.4, -0.85], s: 0.85 });
    for (const x of [-0.75, 0.75]) for (const [dx, y] of [[-0.12, 0.05], [0, 0.1], [0.12, 0.05]] as const) g.ball(0.1, { at: [x + dx, y, 0.1], c: { y: ['#DDEBFA', WHITE] } }, 9);
  },
  concha: g => {
    use(g, 'shell_big', { at: [-0.1, 0, 0], rot: [0, 0.35, 0], s: 0.3 });
    for (let i = 0; i < 3; i++) g.hoop(0.2 + i * 0.14, 0.022, { at: [0.35, 0.5, 0.35], rot: [0, 0.3, -0.75], c: ['#FF9CC0', '#C9B4F4', '#A8DDF5'][i]!, glow: 0.4 }, 18, 6, Math.PI / 2);
  },
  muneco: g => {
    ground(g, '#F2F4FF', 0.75);
    use(g, 'snowman', { at: [0, 0, 0], s: 0.78 }, { bare: true });
    g.merge(twigArm(), { at: [0.2, 0.71, 0.02], rot: [0, 0, 0.35], s: 0.8 });
    g.merge(twigArm(), { at: [-0.2, 0.71, 0.02], rot: [0, Math.PI, 0], s: 0.78 });
    g.merge(bucketHat(), { at: [0.47, 1.08, 0.04], rot: [0, 0, -0.5], s: 0.82 });
    g.merge(birdGeo(false), { at: [0, 1.09, 0], s: 1.1 });
  },
  hadas: g => {
    ground(g, '#8FCF9A', 0.95);
    use(g, 'fairy_ring', { at: [0, 0, 0], s: 1.05 });
    [['#FFE27A', -0.45, 0.62], ['#FF9CC0', 0.1, 0.85], ['#A8DDF5', 0.52, 0.55], ['#C9B4F4', -0.12, 0.42], ['#9FE3B4', 0.38, 1.0]].forEach(([c, x, y]) => fairy(g, [x as number, y as number, 0.1], c as string));
  },
  borregos: g => {
    ground(g, '#A9DE94', 0.95);
    g.merge(sheepGeo(true), { at: [-0.35, 0, 0.25], rot: [0, 0.35, 0], s: 0.95 });
    g.merge(sheepGeo(), { at: [0.35, 0.52, -0.1], rot: [0.2, 0.9, 0], s: 0.85 });
    for (const [x, y, s] of [[-0.62, 0.62, 0.09], [-0.76, 0.82, 0.12], [-0.72, 1.08, 0.15]] as const) zed(g, [x, y, 0.3], s);
  },
  estrellas: g => {
    g.ball(0.95, { at: [0, -0.62, 0], s: [1, 0.75, 0.6], c: { y: ['#7F8FE0', '#EEF0FF'] } }, 30);
    for (const [x, y, r, c] of [[0.42, 0.72, 0.19, '#FFE27A'], [-0.22, 1.02, 0.14, '#FFF3C4'], [0.78, 1.15, 0.1, '#FFC9DC']] as const) {
      g.taper([[x - r * 0.2, y + r * 0.2, -0.03], [x - r * 2.2, y + r * 1.9, -0.06], [x - r * 4.2, y + r * 3.6, -0.09]], t => r * 0.55 * (1 - t) + 0.006, { c: { fn: () => new THREE.Color('#CFE0FF') }, glow: 0.7 }, 10, 6);
      g.star(r, r * 0.5, { at: [x, y, 0], rot: [0, 0, 0.3], c: { y: [shade(c, 0.05), lighten(c, 0.2)] }, glow: 0.8 });
    }
  },
};

/** A drop of light with two wings. */
export function fairy(g: Geo, at: V3, c: string): void {
  g.ball(0.085, { at, c: mix(c, WHITE, 0.12), glow: 0.5 }, 12);
  for (const k of [-1, 1]) { g.ball(0.07, { at: [at[0] + k * 0.075, at[1] + 0.045, at[2] - 0.03], rot: [0, 0, k * -0.7], s: [0.55, 1.1, 0.18], c: mix(c, WHITE, 0.5), glow: 0.25 }, 10); }
}
export function zed(g: Geo, at: V3, s: number, c = '#8E7CE0'): void {
  const z = new Geo();
  z.capsule(0.13, 0.7, { at: [0, 0.5, 0], rot: [0, 0, Math.PI / 2], c }, 7); z.capsule(0.13, 0.7, { at: [0, -0.5, 0], rot: [0, 0, Math.PI / 2], c }, 7); z.capsule(0.13, 1.0, { rot: [0, 0, -0.72], c }, 7);
  g.merge(z, { at, s: [s, s, s * 0.7] });
}

defineModels({
  sec_octopus: () => soft(octopusStill(), { y: 0.72, zoom: 0.95, yaw: 0.3 }),
  sec_octopus_bust: () => soft(octoHead(0.22, [0.2, 0.35]), { y: 0.66, zoom: 1.0, yaw: 0.25 }),
  sec_tentacle_bust: () => soft(tentacleBust(), { y: 0.55, zoom: 0.95, yaw: 0.1 }),
  sec_mouse_bust: () => { const g = new Geo(); g.merge(mouseGeo()); for (const k of [-1, 1]) g.merge(mouseArm(), { at: [k * 0.225, 0.42, 0.03], rot: [-0.3, 0, k * 0.3] }); return soft(g, { y: 0.58, zoom: 0.9, yaw: 0.3 }); },
  sec_mouse_door: () => soft(mouseDoor(), { y: 0.33, zoom: 0.95, yaw: 0.35 }),
  sec_crab_bust: () => { const g = new Geo(); g.merge(crabSign(false)); return soft(g, { y: 0.18, zoom: 0.95, yaw: 0.2 }); },
  sec_moon_bust: () => { const g = new Geo(); g.merge(moonFace('wink'), { rot: [Math.PI / 2 - 0.1, 0, 0], at: [0, 1, 0] }); return soft(g, { y: 1, zoom: 0.92, yaw: 0.15 }); },
  sec_fish_bust: () => { const g = new Geo(); use(g, 'fish_koi', { rot: [0, 0, 0.2] }); g.ball(0.08, { at: [0.28, 0.22, 0.05], c: { y: ['#E3D3F8', WHITE] } }, 12); return soft(g, { y: 0.15, yaw: 0.3 }); },
  sec_sheep: () => soft(sheepGeo(), { y: 0.36, zoom: 0.95, yaw: 0.5 }),
  sec_crab: () => soft(crabSign(), { y: 0.45, yaw: 0.1 }),
  sec_moon: () => soft(moonFace('sleep'), { y: 0 }),
  sec_tea: () => { const g = teaTable(); for (const k of [-1, 1]) g.merge(acornCup(), { at: [k * 0.13, 0.268, 0.03] }); return soft(g, { y: 0.17 }); },
  sec_hello_boot: () => { const g = new Geo(); g.merge(bootGeo(0), { at: [0, -0.2, 0] }); return soft(g, { y: 0 }); },
  sec_boots: () => { const g = new Geo(); for (let i = 0; i < 8; i++) g.merge(bootGeo(i), { at: [-1.05 + (i % 4) * 0.7, 0, i < 4 ? -0.3 : 0.4], rot: [0, 0.5, 0], s: 1.6 }); return soft(g, { y: 0.2 }); },
  ...Object.fromEntries(Object.entries(PICS).map(([id, fn]) => [`sec_pic_${id}`, (): Model => { const g = new Geo(); fn(g); return soft(g, { y: 0.45, zoom: 0.92, yaw: 0.12 }); }])),
});
