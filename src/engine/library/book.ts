/**
 * The books of the Biblioteca Mágica: a closed or open book whose covers are its wings.
 *
 * A book is built open: the spine runs along z at x = 0, pages up (+y), the front cover to the left
 * (its picture on the outside, −y). `open` folds both halves up around the spine: 1 = flat,
 * 0 = closed (standing on its spine). `Q_SHOW` turns a closed book so its front cover faces +z.
 */
import * as THREE from 'three';
import type { EmblemId } from '../../data/stories/types';
import { Geo, heartShape, starShape } from '../kit/geo';
import { softMaterial } from '../kit/material';
import { TAU, damp, hash01, lerp } from '../kit/math';
import { lighten, shade } from '../kit/palette';

export interface CoverLook { color: string; trim: string; emblem: EmblemId }

/** Books glow a little by themselves: they are magic, and it is evening in the library. */
export const BOOK = softMaterial({ wrap: 0.5, rim: 0.9, selfGlow: 0.24 });

const PAGE = '#FFF8E6';

/** The cover's picture, in the XY plane facing +z, about 1 tall. */
export function emblem(g: Geo, id: EmblemId, c: string, k: number, at: [number, number, number], rot: [number, number, number] = [0, 0, 0]): void {
  const e = new Geo(), hi = lighten(c, 0.45), lo = shade(c, 0.16), D = 0.12;
  switch (id) {
    case 'star': e.extrude(starShape(0.5, 5, 0.55, 0.16), D, { c: { y: [lo, hi] } }, 0.03, 8); break;
    case 'moon': {
      const s = new THREE.Shape(), a = 0.7, R = 0.46, kx = 0.25, r2 = Math.hypot(R * Math.cos(a) - kx, R * Math.sin(a)), b = Math.atan2(R * Math.sin(a), R * Math.cos(a) - kx);
      s.absarc(0, 0, R, a, TAU - a, false); s.absarc(kx, 0, r2, -b, b, true);
      e.extrude(s, D, { rot: [0, 0, 0.35], c: { y: [lo, hi] } }, 0.03, 18);
      e.star(0.12, D * 0.8, { at: [0.26, 0.16, 0], c: hi });
      break;
    }
    case 'sun':
      for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; e.extrude([[-0.09, 0], [0.09, 0], [0, 0.19]], D * 0.8, { at: [Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0], rot: [0, 0, a - Math.PI / 2], c }, 0.02); }
      e.ball(1, { s: [0.29, 0.29, D * 0.7], c: hi }, 20);
      break;
    case 'heart': e.extrude(heartShape(0.92), D, { c: { y: [lo, hi] } }, 0.03, 10); break;
    case 'cloud': for (const [x, y, r] of [[0, 0.02, 0.27], [-0.29, -0.08, 0.18], [0.3, -0.07, 0.19], [0.13, 0.2, 0.17]] as const) e.ball(1, { at: [x, y, 0], s: [r, r, D * 0.75], c: { y: [lo, hi] } }, 16); break;
    case 'leaf': {
      const s = new THREE.Shape(); s.moveTo(-0.34, -0.42); s.bezierCurveTo(-0.5, 0.1, -0.1, 0.46, 0.42, 0.44); s.bezierCurveTo(0.44, -0.06, 0.14, -0.46, -0.34, -0.42);
      e.extrude(s, D, { c: { y: [lo, hi] } }, 0.03, 12);
      e.taper([[-0.42, -0.5, 0.05], [-0.1, -0.12, 0.07], [0.24, 0.26, 0.06]], () => 0.022, { c: lo }, 6, 5);
      break;
    }
    case 'flower':
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; e.ball(1, { at: [Math.cos(a) * 0.27, Math.sin(a) * 0.27, 0], s: [0.17, 0.17, D * 0.6], c: { y: [lo, hi] } }, 12); }
      e.ball(1, { s: [0.15, 0.15, D * 0.85], c: '#FFF3C4' }, 14);
      break;
    case 'shell':
      for (let i = 0; i < 7; i++) { const a = lerp(-1.1, 1.1, i / 6); e.capsule(0.075, 0.5, { at: [Math.sin(a) * 0.27, -0.28 + Math.cos(a) * 0.36, 0], rot: [0, 0, -a], c: i % 2 ? c : hi }, 8); }
      e.ball(1, { at: [0, -0.34, 0], s: [0.17, 0.1, D * 0.8], c: lo }, 12);
      break;
    case 'snow':
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + TAU / 12; e.capsule(0.05, 0.62, { at: [Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0], rot: [0, 0, a - Math.PI / 2], c }, 6); for (const s of [-1, 1]) e.capsule(0.03, 0.12, { at: [Math.cos(a) * 0.36 + Math.cos(a + s) * 0.08, Math.sin(a) * 0.36 + Math.sin(a + s) * 0.08, 0], rot: [0, 0, a + s - Math.PI / 2], c: hi }, 6); }
      e.ball(1, { s: [0.13, 0.13, D * 0.8], c: hi }, 12);
      break;
    case 'pixel': ['.##..##.', '.##..##.', '.##..##.', '########', '#.####.#', '########', '.######.'].forEach((r, y) => { for (let x = 0; x < 8; x++) if (r[x] === '#') e.box(0.118, 0.118, D, { at: [(x - 3.5) * 0.122, (3 - y) * 0.122, 0], c }, 0); }); break;
    case 'print': // the footprint of a dinosaur
      for (const [a, l] of [[0.85, 0.76], [0, 0.88], [-0.85, 0.76]] as const) { const x = -Math.sin(a), y = Math.cos(a), q = (u: number, w: number): [number, number] => [x * u - y * w, -0.3 + y * u + x * w]; e.extrude([q(0, 0.08), q(l * 0.3, 0.08), q(l * 0.62, 0.115), q(l * 0.86, 0.07), q(l, 0), q(l * 0.86, -0.07), q(l * 0.62, -0.115), q(l * 0.3, -0.08), q(0, -0.08)], D, { c: { y: [lo, hi] } }, 0.02); }
      e.ball(1, { at: [0, -0.3, 0], s: [0.2, 0.19, D * 0.62], c }, 14);
      break;
    case 'butterfly':
      for (const s of [-1, 1]) {
        e.ball(1, { at: [s * 0.26, 0.15, 0], s: [0.25, 0.19, D * 0.6], rot: [0, 0, s * 0.62], c: { y: [lo, hi] } }, 14);
        e.ball(1, { at: [s * 0.19, -0.2, 0], s: [0.18, 0.14, D * 0.55], rot: [0, 0, -s * 0.7], c }, 12);
        e.ball(1, { at: [s * 0.32, 0.18, D * 0.5], s: [0.07, 0.06, 0.03], c: lo }, 8);
        e.taper([[0, 0.26, 0], [s * 0.05, 0.4, 0], [s * 0.15, 0.48, 0]], () => 0.018, { c: lo }, 6, 5);
      }
      e.capsule(0.05, 0.42, { at: [0, 0.02, D * 0.4], c: lo }, 8);
      break;
    case 'volcano':
      e.extrude([[-0.48, -0.46], [0.48, -0.46], [0.15, 0.1], [0.05, 0.05], [-0.05, 0.05], [-0.15, 0.1]], D, { c: { y: [lo, hi] } }, 0.03);
      e.extrude([[-0.07, 0.06], [0.07, 0.06], [0.1, -0.12], [0.03, -0.3], [-0.02, -0.14], [-0.09, -0.22]], D * 0.6, { at: [0, 0, D * 0.4], c: '#FF7A4A' }, 0.015);
      for (const [x, y, r] of [[0, 0.24, 0.1], [0.13, 0.36, 0.085], [-0.09, 0.4, 0.075]] as const) e.ball(r, { at: [x, y, 0], c: hi }, 10);
      break;
    case 'planet':
      e.ball(1, { s: [0.29, 0.29, D], c: { y: [lo, hi] } }, 20);
      e.hoop(0.44, 0.04, { rot: [1.25, 0.3, 0], c: hi }, 30, 6);
      break;
    case 'bottle':
      e.box(0.36, 0.6, D, { at: [0, -0.18, 0], c: { y: [lo, hi] } }, 0.05); e.extrude([[-0.18, 0.1], [0.18, 0.1], [0.08, 0.27], [-0.08, 0.27]], D, { c: hi }, 0.02);
      e.box(0.15, 0.1, D * 1.1, { at: [0, 0.31, 0], c }, 0.02); e.box(0.19, 0.09, D * 1.3, { at: [0, 0.42, 0], c: lo }, 0.02);
      e.box(0.38, 0.2, D * 1.1, { at: [0, -0.18, 0], c: '#FFFFFF' }, 0.01);
      break;
    case 'cup':
      e.box(0.56, 0.44, D, { at: [-0.06, -0.2, 0], c: { y: [lo, hi] } }, 0.05); e.hoop(0.13, 0.05, { at: [0.28, -0.18, 0], c }, 18, 8);
      e.heart(0.2, 0.05, { at: [-0.06, -0.2, D * 0.55], c: '#F0606A' });
      for (const x of [-0.18, 0.06]) e.taper([[x, 0.1, 0], [x + 0.06, 0.2, 0], [x - 0.02, 0.3, 0], [x + 0.05, 0.42, 0]], t => 0.035 * (1 - t * 0.5), { c: hi }, 10, 6);
      break;
    case 'drop': {
      const s = new THREE.Shape(); s.moveTo(0, 0.52); s.bezierCurveTo(-0.12, 0.2, -0.36, 0.04, -0.34, -0.18); s.bezierCurveTo(-0.32, -0.56, 0.32, -0.56, 0.34, -0.18); s.bezierCurveTo(0.36, 0.04, 0.12, 0.2, 0, 0.52);
      e.extrude(s, D, { c: { y: [lo, hi] } }, 0.03, 12); e.ball(1, { at: [-0.12, -0.12, D * 0.5], s: [0.05, 0.09, 0.02], rot: [0, 0, 0.3], c: '#FFFFFF' }, 8);
      break;
    }
    case 'key':
      e.hoop(0.19, 0.07, { at: [0, 0.25, 0], c }, 22, 8); e.capsule(0.055, 0.52, { at: [0, -0.2, 0], c }, 8);
      for (const y of [-0.26, -0.4]) e.box(0.18, 0.08, D * 0.8, { at: [0.11, y, 0], c: hi }, 0.02);
      break;
    case 'letter':
      e.box(0.88, 0.6, D, { c: { y: [lo, hi] } }, 0.03); e.extrude([[-0.42, 0.28], [0.42, 0.28], [0, -0.06]], 0.03, { at: [0, 0, D * 0.55], c: lo }, 0.008); e.heart(0.17, 0.05, { at: [0, -0.02, D * 0.7], c: '#F0606A' });
      break;
    case 'paw':
      e.ball(1, { at: [0, -0.14, 0], s: [0.27, 0.22, D * 0.7], c: { y: [lo, hi] } }, 16);
      for (const [x, y] of [[-0.29, 0.1], [-0.11, 0.27], [0.11, 0.27], [0.29, 0.1]] as const) e.ball(1, { at: [x, y, 0], s: [0.1, 0.13, D * 0.6], c: hi }, 12);
      break;
    case 'crown':
      e.extrude([[-0.42, -0.3], [0.42, -0.3], [0.47, 0.28], [0.21, 0.02], [0, 0.4], [-0.21, 0.02], [-0.47, 0.28]], D, { c: { y: [lo, hi] } }, 0.03);
      for (const [x, y] of [[-0.47, 0.32], [0, 0.44], [0.47, 0.32]] as const) e.ball(0.065, { at: [x, y, 0], c: '#FFF3C4' }, 8);
      break;
  }
  g.merge(e, { at, rot, s: k });
}

/**
 * The outside of a front cover, facing +z with its centre at the origin and `w` × `h` big: board,
 * gold corners, a frame and the emblem on a round medallion.
 */
export function coverFace(g: Geo, look: CoverLook, w: number, h: number, thick = 0.03): void {
  const { color, trim } = look, k = Math.min(w, h * 0.8);
  g.box(w, h, thick, { c: { y: [shade(color, 0.14), lighten(color, 0.06)] } }, Math.min(0.03, thick * 0.45));
  const z = thick / 2, fw = w * 0.84, fh = h * 0.87, r = k * 0.014;
  for (const s of [-1, 1]) {
    g.box(fw, r * 1.6, r, { at: [0, s * fh / 2, z], c: trim }, 0);
    g.box(r * 1.6, fh, r, { at: [s * fw / 2, 0, z], c: trim }, 0);
    for (const q of [-1, 1]) g.star(k * 0.05, r * 2, { at: [s * fw / 2, q * fh / 2, z + r], c: lighten(trim, 0.3) });
  }
  // the medallion, a little above the middle
  const y = h * 0.09, R = k * 0.31;
  g.ball(1, { at: [0, y, z], s: [R, R, r * 1.8], c: shade(color, 0.26) }, 26);
  g.hoop(R, r * 1.1, { at: [0, y, z + r * 0.4], c: trim }, 30, 6);
  emblem(g, look.emblem, trim, R * 1.34, [0, y, z + r * 1.6]);
  // two little lines where a title would be
  for (const [yy, ww] of [[-0.29, 0.46], [-0.345, 0.3]] as const) g.capsule(r * 0.9, w * ww, { at: [0, h * yy, z], rot: [0, 0, Math.PI / 2], c: trim }, 6);
}

/** One half of an open book lying at y = 0 … thickness: cover outside (below), pages on top. side −1 = left (front cover). */
function half(look: CoverLook, w: number, h: number, side: -1 | 1, pages: number): Geo {
  const g = new Geo(), t = 0.028 * (w / 0.42), x = side * w * 0.5;
  // the cover, its outside looking down; the front one carries the picture
  const face = new Geo();
  if (side < 0) coverFace(face, look, w, h, t);
  else {
    face.box(w, h, t, { c: { y: [shade(look.color, 0.14), lighten(look.color, 0.06)] } }, t * 0.45);
    face.star(w * 0.12, t * 0.6, { at: [0, 0, t / 2], c: look.trim });
  }
  // coverFace looks at +z with its top at +y; here the outside is −y and the top of the page is −z
  g.merge(face, { at: [x, -t / 2, 0], rot: [Math.PI / 2, 0, Math.PI] });
  const pw = w * 0.93, ph = h * 0.92;
  g.box(pw, pages, ph, { at: [side * (pw * 0.5 + w * 0.01), pages / 2, 0], c: { y: ['#EADCC0', PAGE] } }, Math.min(0.012, pages * 0.3));
  // the edges of the leaves
  for (let i = 1; i < 4; i++) g.box(pw + 0.002, pages * 0.05, ph + 0.002, { at: [side * (pw * 0.5 + w * 0.01), (pages * i) / 4, 0], c: '#D9C7A4' }, 0);
  // lines of text and a small picture, just enough to read as a printed page
  for (let i = 0; i < 5; i++) g.box(pw * (i === 4 ? 0.4 : 0.7), 0.002, ph * 0.028, { at: [side * (pw * 0.5 + w * 0.01) - (i === 4 ? pw * 0.15 : 0), pages + 0.001, ph * (0.06 + i * 0.085)], c: '#CBB6D6' }, 0);
  g.disc(pw * 0.2, { at: [side * (pw * 0.5 + w * 0.01), pages + 0.0015, -ph * 0.2], c: look.color }, 14);
  return g;
}

/** Turns a closed book (spine down) so that its front cover looks at +z, upright, spine to the left. */
export const Q_SHOW = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0)));
/** Turns a closed book so that it lies with its front cover up, spine to the left. */
export const Q_LIE = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1)));

export const BOOK_W = 0.42, BOOK_H = 0.56;

/** A book that flies with its covers. Move `root`; set `open` (or let `flap` do it). */
export class FlyingBook {
  readonly root = new THREE.Group();
  /** 0 closed … 1 open flat; more than 1 bends the wings down. */
  open = 1;
  private left = new THREE.Group(); private right = new THREE.Group();
  private geos: THREE.BufferGeometry[] = [];
  private flapT: number;

  constructor(readonly look: CoverLook, readonly seed = 0.4, scale = 1) {
    this.flapT = seed * 9;
    const add = (g: Geo, to: THREE.Object3D): void => { const geo = g.build(); const m = new THREE.Mesh(geo, BOOK); m.castShadow = true; this.geos.push(geo); to.add(m); };
    add(half(look, BOOK_W, BOOK_H, -1, 0.05), this.left);
    add(half(look, BOOK_W, BOOK_H, 1, 0.05), this.right);
    const spine = new Geo();
    spine.box(0.05, 0.028, BOOK_H, { at: [0, -0.014, 0], c: shade(look.color, 0.2) }, 0.01);
    // the ribbon that marks the page
    spine.box(0.026, 0.006, 0.2, { at: [0.014, 0.05, BOOK_H * 0.56], rot: [0.5, 0, 0.1], c: '#F0606A' }, 0);
    add(spine, this.root);
    this.root.add(this.left, this.right);
    this.root.scale.setScalar(scale);
    this.pose();
  }

  /** Beat the covers: `k` 0 = glide … 1 = hard work. */
  flap(dt: number, k: number): void {
    this.flapT += dt * lerp(5, 13, k);
    const beat = Math.sin(this.flapT) * 0.5 + Math.sin(this.flapT * 2 + 0.6) * 0.08;
    this.open = damp(this.open, 0.86 + beat * lerp(0.28, 0.62, k), 22, dt);
    this.pose();
  }

  /** Ease to an opening (0 closed, 1 flat). */
  ease(to: number, dt: number, rate = 7): void { this.open = damp(this.open, to, rate, dt); this.pose(); }

  /** How far the body rises with the last wing beat (add to y while flying). */
  get lift(): number { return -Math.cos(this.flapT) * 0.03; }

  private pose(): void {
    const a = (1 - this.open) * Math.PI * 0.5;
    this.left.rotation.z = -a; this.right.rotation.z = a;
    // closed: the two halves stand side by side, with their pages between them
    const gap = 0.05 * Math.max(0, 1 - this.open);
    this.left.position.x = -gap; this.right.position.x = gap;
  }

  dispose(): void { for (const g of this.geos) g.dispose(); this.root.parent?.remove(this.root); }
}

/** A closed book standing with its cover to the front, for pictures: `coverModel(look)` is 0.42 × 0.56 around the origin. */
export function coverModel(look: CoverLook): THREE.Group {
  const out = new THREE.Group(), g = new Geo();
  const f = new Geo();
  coverFace(f, look, BOOK_W, BOOK_H, 0.028);
  g.merge(f, { at: [0, 0, 0.05] });
  g.box(BOOK_W * 0.95, BOOK_H * 0.93, 0.075, { at: [-0.004, 0, 0], c: { y: ['#EADCC0', PAGE] } }, 0.008);
  g.box(BOOK_W, BOOK_H, 0.028, { at: [0, 0, -0.05], c: shade(look.color, 0.2) }, 0.012);
  g.cyl(0.05, 0.05, BOOK_H, { at: [-BOOK_W * 0.5 + 0.004, 0, 0], s: [0.5, 1, 1.28], c: shade(look.color, 0.18) }, 14);
  g.box(0.032, 0.12, 0.006, { at: [BOOK_W * 0.26, -BOOK_H * 0.54, 0.0], c: '#F0606A' }, 0);
  out.add(new THREE.Mesh(g.build(), BOOK));
  return out;
}

export const bookSeed = (id: string): number => hash01([...id].reduce((a, c) => a * 1.7 + c.charCodeAt(0), 0) % 997);
