/** Tools for the things of the Cuentos de Lunaria (./props.ts): flat dabs of colour, sparkles, soft light, steam, glass. */
import * as THREE from 'three';
import { Geo, heartShape, starShape, type Part as Look, type V3, type Xf } from '../../kit/geo';
import { softMaterial } from '../../kit/material';
import { TAU } from '../../kit/math';
import { col, lighten, shade, type ColorLike } from '../../kit/palette';
import { INK, type PaperThing, type PropPainter, type PropState } from '../paperKit';
import { HALO, VEIL, band } from './kit';

export type Things = Record<string, PropPainter | PaperThing>;
type Part = PaperThing['parts'][number];

/** Clear glass one can see through; the shines on it are painted apart. */
export const CLEAR = softMaterial({ wrap: 0.9, rim: 2.6, selfGlow: 0.35, transparent: true, opacity: 0.3, depthWrite: false });
/** Skin of the creatures made of light. */
export const GLOW_SKIN = softMaterial({ wrap: 0.9, rim: 1.6, selfGlow: 0.62, transparent: true, opacity: 0.8, side: THREE.DoubleSide });

export const WOOD = '#D9995E', DARK_WOOD = '#A8683F', GOLD = '#FFCB52', CLAY = '#E98450', CREAM = '#FFF8E6';
export const SILVER: [ColorLike, ColorLike] = ['#A9B4E6', '#F4F6FF'];

/** A gradient of one colour: a little violet below, a little light above. */
export const soft = (c: ColorLike, d = 0.14, l = 0.16): { y: [ColorLike, ColorLike] } => ({ y: [shade(c, d), lighten(c, l)] });
export const flag = (o: PropState | undefined, k: string): boolean => o?.[k] === true;
export const word = (o: PropState | undefined, k: string, otherwise: string): string => { const v = o?.[k]; return typeof v === 'string' ? v : otherwise; };
export const fract = (x: number): number => x - Math.floor(x);
/** Builds something apart and puts it in place, turned as one piece. */
export const place = (g: Geo, x: Xf, build: (g: Geo) => void): void => { const o = new Geo(); build(o); g.merge(o, x); };

/** A flat dab of colour facing the reader. */
export const dab = (g: Geo, x: number, y: number, z: number, rx: number, ry: number, c: ColorLike, rot = 0, glow = 0, n = 14): void => {
  g.add(new THREE.CircleGeometry(1, n), { at: [x, y, z], rot: [0, 0, rot], s: [rx, ry, 1], c, glow });
};
/** A star and a heart cut out of card (light meshes: there are many of them). */
export const star = (g: Geo, r: number, depth: number, o: Look): void => { g.extrude(starShape(r, 5, 0.52, 0.2), depth, o, 0, 2); };
export const heart = (g: Geo, size: number, depth: number, o: Look): void => { g.extrude(heartShape(size), depth, o, 0, 4); };
/** A flat outline facing the reader. */
export const flat = (g: Geo, pts: [number, number][] | THREE.Shape, z: number, c: ColorLike | [ColorLike, ColorLike], glow = 0, n = 10): void => {
  g.add(new THREE.ShapeGeometry(pts instanceof THREE.Shape ? pts : new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), n), { at: [0, 0, z], c: Array.isArray(c) ? { y: c } : c, glow });
};
/** A flat line that bends, `w` wide. */
export const line = (g: Geo, pts: [number, number][], w: number, z: number, c: ColorLike, glow = 0, n = 14): void => flat(g, band(pts, () => w / 2, n), z, c, glow);
/** "Writing": a wavy line with no letters in it. */
export const scribble = (g: Geo, x0: number, x1: number, y: number, z: number, w: number, c: ColorLike, amp = 0.012, step = 0.045): void => {
  const n = Math.max(3, Math.round((x1 - x0) / (step / 2)));
  line(g, Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, y + (i % 2 ? amp : -amp)] as [number, number]), w, z, c, 0, n * 3);
};

const twinklePts = (s: number, k: number): [number, number][] => Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4, r = i % 2 ? s * k : s; return [Math.sin(a) * r, Math.cos(a) * r * (i % 4 === 0 ? 1.15 : 0.92)] as [number, number]; });
/** A sparkle of four points. */
export const twinkle = (g: Geo, at: V3, s: number, c: ColorLike = '#FFFFFF', glow = 0.9): void => { g.extrude(twinklePts(s, 0.3), 0.008, { at, c, glow }, 0); };

/** How bright an added light is on screen, 0 … 1 (colours are linear, eyes are not). */
export const bright = (c: ColorLike, k: number): THREE.Color => col(c).clone().multiplyScalar(Math.pow(Math.max(0, k), 2.2));

/** Soft light round something (for HALO): full in the middle, nothing at its edge. Put it behind the thing that shines. */
export const shineAt = (g: Geo, at: V3, r: number, c: ColorLike, k = 0.6, squash = 1): void => {
  g.add(new THREE.RingGeometry(0.0001, r, 24, 6), { at, s: [1, squash, 1], c: { fn: p => bright(c, k * Math.pow(1 - Math.min(1, Math.hypot(p.x, p.y) / r), 1.5)) } });
};
/** The same light lying on the ground. */
export const poolAt = (g: Geo, at: V3, r: number, c: ColorLike, k = 0.6, squash = 0.8): void => {
  g.add(new THREE.RingGeometry(0.0001, r, 24, 6), { at, rot: [-Math.PI / 2, 0, 0], s: [1, squash, 1], c: { fn: p => { const u = Math.min(1, Math.hypot(p.x, p.y) / r); return bright(c, k * (1 - u * u)); } } });
};
export const halo = (at: V3, r: number, c: ColorLike, k = 0.6, when: (o?: PropState) => boolean = () => true): Part => ({ at, mat: HALO, build: (g, _c, o) => { if (when(o)) shineAt(g, [0, 0, 0], r, c, k); } });

/** A wisp of steam; `steamMove` makes it rise and thin out. */
export const steam = (at: V3, h: number, when: (o?: PropState) => boolean = () => true): Part => ({ at, mat: VEIL, build: (g, _c, o) => {
  if (when(o)) g.extrude(band([[0, 0], [h * 0.16, h * 0.28], [-h * 0.12, h * 0.6], [h * 0.06, h]], t => h * 0.12 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)), 12), 0.008, { c: '#FFFFFF' }, 0);
} });
export const steamMove = (m: THREE.Object3D, at: V3, h: number, t: number, i: number): void => {
  const k = fract(t * 0.24 + i * 0.37);
  m.position.set(at[0] + Math.sin(t * 0.9 + i * 2) * h * 0.06, at[1] + k * h * 0.34, at[2]);
  m.scale.set(0.12 + 0.88 * Math.sin(Math.PI * Math.min(1, k * 0.9 + 0.1)), 0.86 + 0.2 * k, 1);
};

/** A straight stick or thread between two points. */
export const stick = (g: Geo, a: V3, b: V3, r: number, c: ColorLike, glow = 0, n = 5): void => {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length();
  g.add(new THREE.CylinderGeometry(r, r, l, n, 1, true), { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), c, glow });
};
/** A sheet of cloth: `at(u, v)` says where each point goes (u, v 0 … 1), `c(u, v)` its colour. For PAPER or LIT (two sides). */
export const sheet = (g: Geo, nu: number, nv: number, at: (u: number, v: number) => V3, c: (u: number, v: number) => ColorLike, glow = 0): void => {
  const pg = new THREE.PlaneGeometry(1, 1, nu, nv), P = pg.getAttribute('position') as THREE.BufferAttribute, uv: [number, number][] = [];
  for (let i = 0; i < P.count; i++) { const u = P.getX(i) + 0.5, v = P.getY(i) + 0.5; uv.push([u, v]); P.setXYZ(i, ...at(u, v)); }
  pg.computeVertexNormals();
  let i = 0;
  g.add(pg, { c: { fn: () => { const [u, v] = uv[i++]; return col(c(u, v)); } }, glow });
};

/** Two small eyes: awake, or asleep with their lids down. */
export const eyes = (g: Geo, y: number, z: number, gap: number, s: number, asleep = false, tilt = 0): void => {
  for (const d of [-1, 1]) {
    if (asleep) g.hoop(s * 0.95, s * 0.27, { at: [d * gap, y + s * 0.4, z], rot: [tilt, d * 0.25, Math.PI], c: INK }, 10, 5, Math.PI);
    else { g.ball(1, { at: [d * gap, y, z], s: [s * 0.8, s * 1.1, s * 0.4], c: INK }, 12); g.ball(1, { at: [d * gap - s * 0.2, y + s * 0.42, z + s * 0.36], s: [s * 0.32, s * 0.36, s * 0.14], c: '#FFFFFF', glow: 0.6 }, 8); }
  }
};

/** A drum painted in stripes, standing on y = 0. */
export const stripes = (g: Geo, r: number, h: number, at: V3, a: ColorLike, b: ColorLike, n = 14): void => {
  for (let i = 0; i < n; i++) g.add(new THREE.CylinderGeometry(r, r, h, 3, 1, true, (i / n) * TAU, TAU / n), { at: [at[0], at[1] + h / 2, at[2]], c: i % 2 ? soft(a, 0.1, 0.1) : soft(b, 0.1, 0.1) });
};
/** A turned piece of pottery or wood from its outline. */
export const pot = (g: Geo, pts: [number, number][], at: V3, c: ColorLike, seg = 22, rot?: V3): void => { g.turned(pts, { at, c: soft(c), ...(rot ? { rot } : {}) }, seg, 3); };
/** A flower of flat petals, as embroidered. */
export const flower = (g: Geo, x: number, y: number, z: number, r: number, c: ColorLike, heart: ColorLike, n = 6, turn = 0): void => {
  for (let i = 0; i < n; i++) { const a = turn + (i / n) * TAU; dab(g, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, z, r * 0.42, r * 0.27, c, a, 0, 10); }
  dab(g, x, y, z + 0.004, r * 0.3, r * 0.3, heart, 0, 0, 12);
};
