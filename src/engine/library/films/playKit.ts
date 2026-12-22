/** Pictures made of squares, for the film about making games: how to cut them and the poses of Cuadritos, the rabbit. */
import * as THREE from 'three';
import type { Geo } from '../../kit/geo';
import { lighten, type ColorLike } from '../../kit/palette';
import { WHITE } from '../paperKit';

export type Pixels = readonly string[];
export type Ink = Readonly<Record<string, ColorLike>>;

/** The colours of Cuadritos. */
export const RABBIT: Ink = { c: '#F4C890', s: '#DDA46C', l: '#FFF3DC', p: '#FF8FAE', n: '#E0567A', k: '#33264F', w: '#FFFFFF', t: '#22B5A8', d: '#178C8C', o: '#7A4A55' };

/** Same-coloured squares side by side (and the same run one row below) become one rectangle: x, y, width, height in squares, y from the top. */
function runs(P: Pixels, same: (a: string) => string): { x: number; y: number; w: number; h: number; k: string }[] {
  const out: { x: number; y: number; w: number; h: number; k: string }[] = [], open = new Map<string, (typeof out)[number]>();
  P.forEach((row, y) => {
    const now = new Map<string, (typeof out)[number]>();
    for (let x = 0; x < row.length;) {
      const k = same(row[x]!); let e = x + 1; while (e < row.length && same(row[e]!) === k) e++;
      if (k !== '.') { const id = `${x}:${e}:${k}`, up = open.get(id); if (up) { up.h++; now.set(id, up); } else { const r = { x, y, w: e - x, h: 1, k }; out.push(r); now.set(id, r); } }
      x = e;
    }
    open.clear(); now.forEach((v, k) => open.set(k, v));
  });
  return out;
}
export interface MosaicAt { /** Side of a square. */ c: number; x?: number; y?: number; z?: number; /** Thickness; 0 = printed, only the front. */ d?: number; /** White of the card round it. */ edge?: number; glow?: number }
/** A picture of squares standing on `y`, its middle at `x`. Neighbours of one colour are one piece, so it is light. */
export function mosaic(g: Geo, P: Pixels, ink: Ink, o: MosaicAt): void {
  const { c, x = 0, y = 0, z = 0, d = 0, edge = 0 } = o, W = P[0]!.length, H = P.length;
  if (edge) for (const r of runs(P, a => (a === '.' ? '.' : '#'))) g.box(r.w * c + edge * 2, r.h * c + edge * 2, 0.008, { at: [x + (r.x + r.w / 2 - W / 2) * c, (y === 0 ? edge * 0.4 : y) + (H - r.y - r.h / 2) * c, z - 0.006], c: WHITE }, 0);
  for (const r of runs(P, a => a)) {
    const at: [number, number, number] = [x + (r.x + r.w / 2 - W / 2) * c, y + (H - r.y - r.h / 2) * c, z + d / 2], paint = ink[r.k] ?? '#FF00FF', glow = o.glow ? { glow: o.glow } : {};
    if (d) g.box(r.w * c, r.h * c, d, { at, c: paint, ...glow }, 0); else g.add(new THREE.PlaneGeometry(r.w * c, r.h * c), { at, c: paint, ...glow });
  }
}
/** A line of squares all round a picture: every empty square that touches it. */
export function outlined(P: Pixels, k = 'o'): string[] {
  const W = P[0]!.length + 2, pad = ['.'.repeat(W), ...P.map(r => `.${r}.`), '.'.repeat(W)], at = (x: number, y: number): boolean => (pad[y]?.[x] ?? '.') !== '.';
  return pad.map((r, y) => [...r].map((a, x) => (a !== '.' ? a : at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1) ? k : '.')).join(''));
}
/** Puts one picture on another with its top left square at (x, y). */
export const stamp = (base: Pixels, P: Pixels, x: number, y: number): string[] => base.map((r, j) => [...r].map((a, i) => { const q = P[j - y]?.[i - x]; return q && q !== '.' ? q : a; }).join(''));

// ───────────────────────────── Cuadritos ─────────────────────────────

const UP = ['.....c....c.....', '....cpc..cpc....', '....cpc..cpc....', '....cpc..cpc....', '....cpc..cpc....', '....cpc..cpc....', '....cpc..cpc....'];
const WIDE_EARS = ['..cc........cc..', '.cppc......cppc.', '.cpppc....cpppc.', '..cppc....cppc..', '...cppc..cppc...', '....cpc..cpc....'];
/** Going up, the air lays the ears back: three squares more on each side. */
const BACK = ['..cccc................', '.cppppccc.............', '..cccpppppcc..........', '.....cccppppcc........', 'cccc...ccccccccc......', 'cppppccccccccccccc....', '.ccpppcccckccckcc.....', '...ccccccckccckcc.....', '......ccpcccnccpc.....', '......sccccccccc......'];
const HEAD = ['....ccccccccc...', '...ccccccccccc..', '...cccckccckcc..', '...cccckccckcc..', '...ccpcccnccpc..', '...sccccccccc...'];
const WOW = ['....ccccccccc...', '...cccwwccwwcc..', '...cccwkccwkcc..', '...cccwwccwwcc..', '...ccpcccncccp..', '...scccccnccc...'];
const BODY = {
  stand: ['...dttttttttt...', '.dttttttttttt...', '.dt.cccccccc....', '....cclllcccc...', '.ss.cclllcccc...', '.ssccclllccc....', '....cccccccc....', '....ccc.cccc....'],
  crouch: ['...dttttttttt...', 'dttttttttttttt..', 'dt.cccccccccccc.', '.sscccllllccccc.', '.sscccllllcccc..', '..ccccc..ccccc..'],
  jump: ['ddttttttttttt.cc', 'ddt.dttttttttccc', '....cccccccccc..', '...sccclllcc....', '..ssccclllc.....', '..ccccccccc.....', '.cccc..cccc.....', '.ccc....ccc.....'],
  fall: ['.dt.tttttttt....', 'ccc.ttttttttt.cc', '.cccccccccccccc.', '...sccclllccc...', '..ssccclllccc...', '....ccccccccc...', '...cccc...cccc..'],
  run: ['...dttttttttt...', 'ddtttttttttttt..', 'dt.ccccccccccccc', '...sccclllcccc..', '..ssccclllccc...', '..cccccccccccc..', '.cccc.....cccc..', '.cc.........cc..'],
};
export type Pose = keyof typeof BODY;
export const POSES: readonly Pose[] = ['stand', 'crouch', 'jump', 'fall', 'run'];
/** The rabbit in one pose, 18 (24 with its ears back) squares wide with its outline. `eyes`: 'wow' = wide open. */
export const rabbit = (pose: Pose, eyes?: 'wow'): string[] =>
  outlined(pose === 'jump' || pose === 'run' ? [...BACK, ...BODY[pose].map(r => `...${r}...`)] : [...(pose === 'fall' ? WIDE_EARS : UP), ...(eyes === 'wow' ? WOW : HEAD), ...BODY[pose]]);
/** Height of the squares of its eyes over the feet, in squares, and where their middles are, from the middle of the picture. */
export const eyesOf = (pose: Pose): { y: number; xs: readonly number[] } => ({ y: 1 + BODY[pose].length + 3, xs: [-0.5, 3.5] });

// ───────────────────────────── the world it lives in ─────────────────────────────

export const CLOUD: Pixels = ['.....wwww.......', '...wwwwwwww.....', '..wwwwwwwwwwww..', 'wwwwwwwwwwwwwwww', 'vvwwwwwwwwwwwwvv', '..vvvvvvvvvvvv..'];
export const SMALL_CLOUD: Pixels = ['...www....', '.wwwwwww..', 'wwwwwwwwww', '.vvvvvvvv.'];
export const STAR: Pixels = ['...y...', '..yyy..', 'yyyyyyy', '.yyyyy.', '.yy.yy.'];
export const SKYINK: Ink = { w: '#FFFFFF', v: '#C9C2F7', y: '#FFD23C', g: '#FFF0A0' };
/** The picture on a screen: the game, 40 × 26 squares. `who` = the rabbit is in it. */
export function screenshot(who = true): { P: string[]; ink: Ink } {
  const W = 40, H = 26, hill = (x: number, k: number): number => (k ? 5 + Math.round(2.2 * Math.sin(x * 0.22 + 1)) : 9 + Math.round(3 * Math.sin(x * 0.17 + 4)));
  let P = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => { const h = H - y; return h <= hill(x, 1) ? (h === hill(x, 1) ? 'G' : (x + y) % 5 ? 'H' : 'I') : h <= hill(x, 0) ? 'M' : y < 6 ? 'A' : y < 12 ? 'B' : 'C'; }).join(''));
  P = stamp(P, CLOUD.map(r => r.slice(1, 15)), 1, 3); P = stamp(P, SMALL_CLOUD, 28, 9); P = stamp(P, ['yyyy', 'ygyy', 'yyyy', 'yyyy'], 33, 2);
  if (who) P = stamp(P, rabbit('stand'), 11, H - 25); P = stamp(P, STAR, 31, 15);
  return { P, ink: { ...RABBIT, ...SKYINK, A: '#6C8CF2', B: '#74B4F7', C: '#8EDCF7', M: '#8E7CE0', G: '#7FEBA0', H: '#35BE96', I: '#2AA68E' } };
}
export const bright = (ink: Ink, k: number): Ink => Object.fromEntries(Object.entries(ink).map(([a, c]) => [a, lighten(c, k)]));
/** A hand whose finger points down at (x, y): what presses the buttons. */
export function hand(g: Geo, x: number, y: number, z: number, s: number): void {
  const c = '#EDBE98', lo = '#D99F7A', P = (a: number, b: number, d = 0): [number, number, number] => [x + a * s, y + b * s, z + d * s];
  g.box(0.3 * s, 0.2 * s, 0.09 * s, { at: P(0.1, 0.36), c: { y: [c, lo] } }, 0.045 * s); g.capsule(0.05 * s, 0.24 * s, { at: P(0, 0.17, 0.01), c }, 10); g.box(0.05 * s, 0.045 * s, 0.01 * s, { at: P(0, 0.05, 0.06), c: '#FFE6DA' }, 0);
  for (const [i, h] of [0.255, 0.262, 0.28].entries()) g.capsule(0.043 * s, 0.05 * s, { at: P(0.093 + i * 0.076, h, 0.025), c: i % 2 ? c : lo }, 9);
  g.capsule(0.043 * s, 0.12 * s, { at: P(-0.075, 0.33, 0.03), rot: [0, 0, 0.75], c }, 9); g.box(0.27 * s, 0.13 * s, 0.13 * s, { at: P(0.1, 0.52), c: '#22A89C' }, 0.02 * s); g.box(0.3 * s, 0.045 * s, 0.15 * s, { at: P(0.1, 0.46), c: '#9DF2E0' }, 0.01 * s);
}
