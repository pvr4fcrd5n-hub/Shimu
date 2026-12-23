/**
 * Where the pictures of the lessons happen. A set never holds anything a question could ask about (no bench, no
 * bird, no window of its own): only sky, land, walls and light. What counts is in `PictureSpec.things`.
 */
import * as THREE from 'three';
import type { Hex, PicturePlace, PictureSpec } from '../../core/types';
import { Geo } from '../kit/geo';
import { MAT } from '../kit/material';
import { clamp01, lerp, smoothstep, TAU } from '../kit/math';
import { col, darken, lighten, mix, type ColorLike } from '../kit/palette';
import { patternMaterial, setPattern } from '../room/patterns';
import { patches, tuft, type Kit } from './kit';

/** What a place asks of the camera and of whoever stands in it. */
export interface Place {
  /** Degrees the camera looks down. */
  high: number;
  /** The back wall, if there is one (z): what hangs on the wall goes there. */
  wall?: number;
  /** What is written there and has to be read: top, left and right of the board or the banner. */
  sign?: { y: number; x: number; z: number; /** Where its middle is, if not in the middle of the place. */ at?: number };
  /** How much more light there is than outdoors. */
  bright?: number;
  /** Colour of the air: things fade into it with the distance. */
  fog: ColorLike; near: number; far: number;
}

const HAND = "'Andika', ui-rounded, 'Trebuchet MS', sans-serif", BANNER = "'DynaPuff Variable', 'DynaPuff', ui-rounded, 'Trebuchet MS', sans-serif";
/** A few words on a board, a banner or a wooden sign. */
export function words(text: string, o: { w: number; h: number; ink: string; paper?: string; font?: string; chalk?: boolean }): THREE.CanvasTexture {
  const cv = document.createElement('canvas'), k = 220;
  cv.width = Math.round(o.w * k); cv.height = Math.round(o.h * k);
  const c = cv.getContext('2d')!;
  if (o.paper) { c.fillStyle = o.paper; c.fillRect(0, 0, cv.width, cv.height); }
  if (o.chalk) {
    // where it was wiped with the eraser
    for (let i = 0; i < 9; i++) { c.fillStyle = `rgba(255,255,255,${0.018 + (i % 3) * 0.012})`; c.beginPath(); c.ellipse(cv.width * ((i * 0.37) % 1), cv.height * ((i * 0.61) % 1), cv.width * 0.3, cv.height * 0.16, -0.25, 0, TAU); c.fill(); }
  }
  const lines = text.split('\n');
  let px = Math.min(cv.height / (lines.length * 1.24 + 0.24), 150);
  const set = (): void => { c.font = `700 ${px}px ${o.font ?? HAND}`; };
  set();
  while (px > 14 && Math.max(...lines.map(l => c.measureText(l).width)) > cv.width * 0.9) { px -= 2; set(); }
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = o.ink;
  lines.forEach((l, i) => c.fillText(l, cv.width / 2, cv.height / 2 + (i - (lines.length - 1) / 2) * px * 1.2 + px * 0.04));
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

const plainMat = (map: THREE.Texture, transparent = false): THREE.MeshLambertMaterial => new THREE.MeshLambertMaterial({ map, transparent });

/** The wood of a far forest: rows of round and pointed crowns that melt into the air, no single tree to count. */
function woods(k: Kit, z: number, h: number, c: ColorLike, w = 30): void {
  const air = k.time === 'day' ? '#CDEDE4' : k.time === 'sunset' ? '#F3D2BE' : '#6478BC';
  for (let row = 0; row < 2; row++) {
    const far = row === 0, base = mix(c, air, far ? 0.42 : 0.16), gap = h * (far ? 0.42 : 0.33), n = Math.round(w / gap);
    for (let i = 0; i <= n; i++) {
      const x = -w / 2 + i * gap + k.r(-0.25, 0.25) * gap, zz = z - (far ? h * 0.5 : 0) + k.r(-0.3, 0.3), H = h * (far ? k.r(0.86, 1.12) : k.r(0.52, 0.8)), tone = mix(base, k.r(0, 1) > 0.5 ? '#7FC9A6' : '#B9DC9A', k.r(0, 0.22));
      const paint = { y: [mix(tone, air, 0.45), lighten(tone, 0.12)] as [ColorLike, ColorLike] };
      if (k.r(0, 1) > 0.66) {
        const r = h * k.r(0.17, 0.22);
        for (let t = 0; t < 3; t++) k.far.cone(r * (1.12 - t * 0.27), H * 0.5, { at: [x, H * (0.38 + t * 0.24), zz], c: paint }, 12);
      } else {
        const r = h * k.r(0.21, 0.27);
        k.far.ball(r, { at: [x, H - r * 0.9, zz], s: [1.05, 1, 0.8], c: paint }, 14);
        k.far.ball(r * 0.8, { at: [x - r * 0.62, H - r * 1.45, zz + 0.1], s: [1, 1, 0.8], c: paint }, 12);
        k.far.ball(r * 0.84, { at: [x + r * 0.62, H - r * 1.55, zz + 0.05], s: [1, 1, 0.8], c: paint }, 12);
      }
    }
    // low bushes down to the grass
    const low = h * 0.27, m = Math.round(w / (low * 1.15));
    for (let i = 0; i <= m; i++) k.far.ball(low * k.r(0.85, 1.15), { at: [-w / 2 + i * low * 1.15 + k.r(-0.1, 0.1), h * k.r(0.1, 0.24), z - (far ? h * 0.5 : 0) + 0.25], s: [1, 1.05, 0.7], c: { y: [mix(base, air, 0.5), mix(base, '#9FD79C', 0.3)] } }, 12);
  }
}
/** Grass colours for the hour. */
const LAWN = { day: ['#8FD98B', '#B4E79E', '#74C586'], sunset: ['#B9CF86', '#E2D794', '#94B57E'], night: ['#6A9FA6', '#83B5AE', '#557F97'] } as const;

function outdoors(k: Kit, o: { grass?: readonly [string, string, string]; path?: (x: number, z: number) => number; pathC?: [string, string]; to?: number }): void {
  const [g0, g1, g2] = o.grass ?? LAWN[k.time], pat = patches(k.rnd() * 50), a = col(g0), b = col(g1), c = col(g2), p0 = col(o.pathC?.[0] ?? '#F4D9A8'), p1 = col(o.pathC?.[1] ?? '#FBE9C6'), out = new THREE.Color();
  k.ground((x, z) => {
    const n = pat(x, z);
    out.copy(a).lerp(b, smoothstep(0.42, 0.8, n)).lerp(c, smoothstep(0.42, 0.12, n) * 0.7).lerp(b, smoothstep(-2, -12, z) * 0.55);
    if (o.path) { const d = o.path(x, z); if (d < 1) out.lerp(mix(p0, p1, clamp01(pat(x * 2.3 + 4, z * 2.3))), smoothstep(1, 0.78, d)); }
    return out;
  }, { to: o.to });
}
const grassAround = (k: Kit, n: number, c: [ColorLike, ColorLike], off: (x: number, z: number) => boolean = () => false): void =>
  k.sprinkle(n, () => {
    for (let i = 0; i < 12; i++) { const x = k.r(-7.5, 7.5), z = k.r(-3.4, 4.6); if (!off(x, z)) return [x, z]; }
    return [8, -3];
  }, (g, x, z) => tuft(g, x, z, k.r(0.7, 1.25), c));

// ───────────────────────── rooms ─────────────────────────

const WALL_Z = -2.55;
function room(k: Kit, o: { wall: { pattern: string; colors: Hex[] }; floor: { pattern: string; colors: Hex[] }; board: Hex; low?: { h: number; c: [Hex, Hex] }; sun?: string; rain?: boolean }): void {
  const W = 26, H = 7;
  const wm = patternMaterial('wall'); setPattern(wm.userData.u, 'wall', o.wall); k.own(() => wm.dispose());
  const wall = new THREE.PlaneGeometry(W, H), pat = new Float32Array(8), P = wall.getAttribute('position');
  for (let i = 0; i < 4; i++) { pat[i * 2] = P.getX(i) / 0.5 + 60; pat[i * 2 + 1] = (P.getY(i) + H / 2) / 0.5 + 2; }
  wall.setAttribute('aPat', new THREE.BufferAttribute(pat, 2));
  k.mesh(wall, wm, { receive: true, at: [0, H / 2, WALL_Z] });
  const fm = patternMaterial('floor'); setPattern(fm.userData.u, 'floor', o.floor); k.own(() => fm.dispose());
  const D = 13, floor = new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), fp = new Float32Array(8), Q = floor.getAttribute('position');
  for (let i = 0; i < 4; i++) { fp[i * 2] = Q.getX(i) / 0.5 + 60; fp[i * 2 + 1] = Q.getZ(i) / 0.5 + 60; }
  floor.setAttribute('aPat', new THREE.BufferAttribute(fp, 2));
  k.mesh(floor, fm, { receive: true, at: [0, 0, WALL_Z + D / 2] });
  // skirting board, and the lower half of the wall in another colour
  if (o.low) {
    k.hard.box(W, o.low.h, 0.05, { at: [0, o.low.h / 2, WALL_Z + 0.02], c: { y: [o.low.c[1], o.low.c[0]] } }, 0.01);
    k.hard.box(W, 0.075, 0.1, { at: [0, o.low.h + 0.03, WALL_Z + 0.04], c: o.board }, 0.03);
    for (let x = -W / 2; x <= W / 2; x += 0.86) k.hard.box(0.03, o.low.h - 0.16, 0.02, { at: [x, o.low.h / 2 + 0.05, WALL_Z + 0.05], c: darken(o.low.c[0], 0.08) }, 0.01);
  }
  k.hard.box(W, 0.2, 0.09, { at: [0, 0.1, WALL_Z + 0.05], c: o.board }, 0.03);
  if (o.rain) return;
  // the light of a window that is out of the picture, on the wall and on the floor
  const light = k.time === 'night' ? '#A9BBFF' : k.time === 'sunset' ? '#FFC98C' : (o.sun ?? '#FFF0C4');
  const g = new Geo(), skew = 0.3, x0 = 1.5, y0 = 1.16;
  for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
    const s = new THREE.Shape(), w = 0.66, h = 0.72, x = x0 + i * (w + 0.1), y = y0 + j * (h + 0.1);
    const pt = (a: number, b: number): [number, number] => [a + (b - y0) * skew, b];
    s.moveTo(...pt(x, y)); s.lineTo(...pt(x + w, y)); s.lineTo(...pt(x + w, y + h)); s.lineTo(...pt(x, y + h));
    g.add(new THREE.ShapeGeometry(s), { c: light });
  }
  k.mesh(g.build(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: k.time === 'night' ? 0.12 : 0.2, depthWrite: false, blending: THREE.AdditiveBlending }), { at: [0, 0, WALL_Z + 0.02], own: true });
}

/** A string of paper flags along the wall. */
function bunting(k: Kit, y: number, cs: Hex[]): void {
  const at = (x: number): number => y + 0.16 * Math.cos((x * TAU) / 2.6);
  k.soft.tube(Array.from({ length: 41 }, (_, i) => { const x = -7 + i * 0.35; return [x, at(x), WALL_Z + 0.09] as [number, number, number]; }), 0.012, { c: '#FFF6E4' }, 80, 5);
  for (let i = 0; i < 36; i++) {
    const x = -6.9 + i * 0.39, c = cs[i % cs.length]!, yy = at(x);
    k.soft.extrude([[-0.13, 0], [0.13, 0], [0, -0.27]], 0.02, { at: [x, yy - 0.01, WALL_Z + 0.1], rot: [0.05, 0, -Math.sin((x * TAU) / 2.6) * -0.3], c: { y: [darken(c, 0.06), lighten(c, 0.12)] } }, 0.006);
  }
}

/** A wooden sign with a few words, at the back where it hides nobody. */
function signpost(k: Kit, spec: PictureSpec, text: string): NonNullable<Place['sign']> {
  const w = Math.min(2.6, 0.72 + text.length * 0.17), h = 0.56, y = 1.34, z = -1.75, busy = [...(spec.things ?? []), ...(spec.cast ?? [])].filter(t => !t.on).map(t => t.x);
  let at = 0, best = -1;
  for (const x of [0, -0.7, 0.7, -1.4, 1.4, -2.1, 2.1, -2.8, 2.8]) { const free = Math.min(1.7, ...busy.map(b => Math.abs(b - x))) - Math.abs(x) * 0.05; if (free > best) { best = free; at = x; } }
  for (const s of [-1, 1]) k.hard.cyl(0.05, 0.06, y + h * 0.3, { at: [at + s * w * 0.32, (y + h * 0.3) / 2, z - 0.05], c: { y: ['#A9744F', '#C08E62'] } }, 12);
  k.hard.box(w + 0.16, h + 0.16, 0.07, { at: [at, y, z], c: { y: ['#B07C52', '#CB9A6B'] } }, 0.05);
  const t = words(text, { w, h, ink: '#6B4630', paper: '#FFF1CF', font: BANNER });
  k.mesh(new THREE.PlaneGeometry(w, h), plainMat(t), { receive: true, at: [at, y, z + 0.04], own: true }); k.own(() => t.dispose());
  return { x: w / 2 + 0.1, y: y + h / 2 + 0.12, z, at };
}

/** Rain behind whoever is in the picture, and puddles with rings. */
function drizzle(k: Kit): void {
  const g = new Geo();
  for (let i = 0; i < 210; i++) { const z = k.r(-8, -0.9), l = k.r(0.16, 0.3); g.capsule(0.008 + Math.max(0, -z) * 0.0016, l, { at: [k.r(-8.5, 8.5), k.r(0.3, 5.6), z], rot: [0, 0, -0.16], c: '#DDEBFA' }, 5); }
  k.mesh(g.build(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.62, depthWrite: false }), { own: true });
  for (const [x, z, r] of [[-3.2, 1.9, 0.52], [3.4, 2.1, 0.6], [0.7, 2.3, 0.42], [-1.6, -1.5, 0.4], [4.2, -0.9, 0.44]] as const) {
    k.hard.ball(r, { at: [x, 0.004, z], s: [1.25, 0.012, 0.62], c: { y: ['#8FB9DC', '#A9CFEA'] } }, 26);
    for (const q of [0.34, 0.62]) k.hard.ring(r * q, 0.0065, { at: [x + r * 0.1, 0.014, z], s: [1.25, 0.6, 0.62], c: '#E6F3FC' }, 28, 5);
  }
}

// ───────────────────────── the places ─────────────────────────

const AIR = { day: '#DDF2F6', sunset: '#FFD6B0', night: '#5E6DB8' } as const;

export function buildPlace(k: Kit, spec: PictureSpec): Place {
  const T = k.time, air = AIR[T], open = (high: number): Place => ({ high, fog: air, near: 19, far: 62 });
  const hillC = T === 'day' ? ['#A9E0A4', '#BFE8BE', '#CDEBDD'] : T === 'sunset' ? ['#B4CF9A', '#D0CDB0', '#E4C7C2'] : ['#5F8FA6', '#5C82A8', '#5A78AE'];
  const woodC = T === 'day' ? '#8CCFA0' : T === 'sunset' ? '#97B9A0' : '#4F7F9A';
  const rain = !!spec.things?.some(t => t.is === 'rainy_window');
  // it rains outdoors: a grey sky, darker clouds, drops in the air and puddles
  const wet = !!spec.things?.some(t => t.is === 'rain' || t.is === 'storm');
  const sky = (o: Parameters<Kit['sky']>[0]): void => k.sky(wet && T === 'day' ? { tones: ['#8DA3C4', '#AFC1D8', '#D5DFEA'] } : o);
  const cloud = (x: number, y: number, z: number, s: number): void => k.cloud(x, y, z, s, wet && T === 'day' ? ['#8E9FBF', '#CBD6E6'] : undefined);
  const outside = (high: number): Place => {
    const board = spec.sign ? signpost(k, spec, spec.sign) : undefined;
    if (wet) drizzle(k);
    return { ...open(high), ...(wet && T === 'day' ? { fog: '#D0DBE6', bright: 0.95 } : {}), sign: board };
  };
  switch (spec.place as PicturePlace) {
    case 'park': {
      sky({ glow: T === 'day' ? '#FFF6D8' : T === 'sunset' ? '#FFD9A0' : '#8E9AE6' });
      cloud(-7.4, 6.5, -30, 1.35); cloud(4.6, 7.3, -33, 1.6); cloud(12.6, 5.7, -34, 1.15); cloud(-15, 5.6, -35, 1.1);
      k.hill(-13, -28, 14, 4.5, hillC[2]!); k.hill(10, -30, 17, 4.9, hillC[2]!); k.hill(-1, -24, 13, 3.7, hillC[1]!); k.hill(-17, -21, 10, 3.6, hillC[0]!); k.hill(17, -21, 11, 3.7, hillC[0]!);
      woods(k, -16.5, 2.5, woodC, 44); woods(k, -13.4, 1.9, lighten(woodC, 0.05), 44);
      // a sand path that comes from the right and winds to the back
      const path = (x: number, z: number): number => Math.abs(x - (2.6 + Math.sin(z * 0.34 + 0.6) * 2.3 - Math.max(0, z) * 0.4)) / (0.62 + Math.max(0, z + 2) * 0.09);
      outdoors(k, { path });
      grassAround(k, 90, T === 'night' ? ['#4F8290', '#7FB4AE'] : ['#63BE7C', '#A8E39A'], (x, z) => path(x, z) < 1.2 || (Math.abs(x) < 4.4 && z > -1.8 && z < 1.9 && k.rnd() < 0.75));
      return outside(8.5);
    }
    case 'snow': {
      // a white field between snowy pines, with flakes in the air
      k.sky(T === 'day' ? { tones: ['#86B4EA', '#B9D5F3', '#E6F0FA'], glow: '#FFFDF4' } : { glow: T === 'sunset' ? '#FFD9A0' : '#8E9AE6' });
      const lit: ColorLike = T === 'day' ? '#FFFFFF' : T === 'sunset' ? '#FFEBDD' : '#C9D3F6', shade: ColorLike = T === 'day' ? '#CFE0F5' : T === 'sunset' ? '#E3C6DA' : '#8494D2', firs: [ColorLike, ColorLike] = T === 'day' ? ['#6FA9A0', '#8CC4B2'] : T === 'sunset' ? ['#8E9A9E', '#AEB2A8'] : ['#4C6A98', '#5F80AC'];
      k.cloud(-7.4, 6.5, -30, 1.35); k.cloud(5.6, 7.2, -33, 1.6); k.cloud(14, 5.9, -34, 1.2);
      for (const [x, z, w, h] of [[-14, -29, 15, 5.4], [11, -31, 18, 6], [-1, -25, 13, 4.1], [-18, -21, 11, 3.8], [18, -21, 12, 4]] as const) k.hill(x, z, w, h, mix(shade, AIR[T], 0.35), lit);
      // snow lies on whatever looks up
      const pine = (x: number, z: number, h: number, far: number): void => {
        const c0 = mix(firs[0], AIR[T], far), c1 = mix(firs[1], AIR[T], far), g = far > 0.05 ? k.far : k.soft;
        g.cyl(h * 0.035, h * 0.05, h * 0.2, { at: [x, h * 0.08, z], c: mix('#8D6E5E', AIR[T], far) }, 8);
        for (let i = 0; i < 4; i++) { const r = h * (0.27 - i * 0.052), y = h * (0.28 + i * 0.185), th = h * 0.3; g.cone(r, th, { at: [x, y, z], c: { fn: p => mix(mix(c0, c1, clamp01(p.y / th + 0.5)), lit, smoothstep(0.02, 0.24, p.y / th + 0.5 - 0.42 + Math.sin(Math.atan2(p.z, p.x) * 6 + i * 2) * 0.09)) } }, 22); }
      };
      for (let i = 0; i < 24; i++) pine(-19 + i * 1.65 + k.r(-0.4, 0.4), -15.5 + k.r(-1, 1), k.r(2.5, 3.6), 0.42);
      for (let i = 0; i < 18; i++) { const x = -14 + i * 1.65 + k.r(-0.5, 0.5); if (Math.abs(x) > 1.6) pine(x, -11.4 + k.r(-0.8, 0.8), k.r(1.9, 2.9), 0.2); }
      for (const [x, z, h] of [[-5.4, -4.2, 2.7], [5.6, -4.6, 3], [-7, -2.8, 2.1], [7.2, -3, 2.3]] as const) pine(x, z, h, 0);
      const pat = patches(k.rnd() * 50), a = col(lit), b = col(shade), out = new THREE.Color();
      k.ground((x, z) => { const n = pat(x, z); return out.copy(a).lerp(b, 0.16 + smoothstep(0.55, 0.12, n) * 0.62).lerp(a, smoothstep(-3, -13, z) * 0.5); }, { bump: 0.09 });
      for (let i = 0; i < 16; i++) { const x = k.r(-7.5, 7.5), z = k.r(-3.6, 4); if (Math.abs(x) < 4.2 && z > -1.9) continue; const r = k.r(0.18, 0.42); k.hard.ball(r, { at: [x, -r * 0.16, z], s: [1.5, 0.52, 1.1], c: { y: [shade, lit] } }, 20); }
      const flakes = new Geo();
      for (let i = 0; i < 190; i++) { const z = k.r(-9, 1.6), x = k.r(-8, 8), y = k.r(0.2, 5.4); if (z > -0.8 && Math.abs(x) < 3.6 && y < 1.5) continue; flakes.ball(k.r(0.018, 0.045) * (1 + Math.max(0, -z) * 0.09), { at: [x, y, z], c: '#FFFFFF' }, 7); }
      k.mesh(flakes.build(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.92 }), { own: true });
      return { high: 8.5, fog: T === 'day' ? '#E1ECF8' : air, near: 19, far: 66, bright: T === 'day' ? 1.03 : 1, sign: spec.sign ? signpost(k, spec, spec.sign) : undefined };
    }
    case 'forest': {
      k.sky({ glow: T === 'day' ? '#FFFBE0' : undefined, at: [3, 6], stars: false });
      const deep = T === 'day' ? ['#7CC79A', '#97D6AC', '#B6E3C3'] : T === 'sunset' ? ['#A7B07E', '#C3BD90', '#D8C8A2'] : ['#3F6F8C', '#4E7C9A', '#5D88A6'];
      woods(k, -26, 7.2, deep[2]!, 60); woods(k, -20, 4.4, deep[1]!, 50);
      // trunks in the mist, then nearer and darker
      const bark = T === 'night' ? ['#5C6C9C', '#465583'] : ['#B99C86', '#94705A'];
      for (let i = 0; i < 26; i++) {
        const z = -16 + i * 0.36, x = k.r(-15, 15), w = k.r(0.24, 0.42);
        if (Math.abs(x) < 2.2 && z > -10) continue;
        k.far.cyl(w * 0.72, w * 1.15, 13, { at: [x, 6, z], rot: [0, 0, k.r(-0.05, 0.05)], c: mix(bark[1]!, deep[2]!, clamp01((-z - 5) / 12) * 0.8) }, 9);
      }
      // the crowns close the picture from above
      for (let i = 0; i < 16; i++) { const x = -10 + i * 1.34, dy = Math.abs(x) * -0.09; k.far.ball(k.r(1.3, 1.8), { at: [x, 5.5 + dy + k.r(-0.2, 0.4), -5.5 + k.r(-1, 1)], s: [1.15, 0.8, 0.7], c: { y: [deep[0]!, lighten(deep[0]!, 0.28)] } }, 14); }
      // two big trunks at the sides, half out of the picture
      for (const s of [-1, 1]) {
        const x = s * 6.1, z = s < 0 ? -1.6 : -2.4;
        k.hard.taper([[x, -0.1, z], [x + s * 0.06, 2.4, z], [x - s * 0.12, 6.5, z - 0.2]], t => lerp(0.78, 0.46, Math.min(1, t * 1.6)), { c: { y: [bark[1]!, bark[0]!] } }, 14, 14);
        for (const [a, l] of [[0.5, 1.1], [2.1, 0.9], [-0.7, 1]] as const) k.hard.taper([[x + Math.sin(a) * 0.45, 0.42, z + Math.cos(a) * 0.45], [x + Math.sin(a) * 0.95 * l, 0.12, z + Math.cos(a) * 0.95 * l], [x + Math.sin(a) * 1.4 * l, -0.04, z + Math.cos(a) * 1.4 * l]], t => lerp(0.24, 0.06, t), { c: { y: [bark[1]!, bark[0]!] } }, 8, 8);
      }
      const moss: readonly [string, string, string] = T === 'day' ? ['#8CCB86', '#B3DC97', '#74B67F'] : T === 'sunset' ? ['#ACBC7C', '#D0C98C', '#8CA173'] : ['#4F8796', '#699DA2', '#436F8C'];
      outdoors(k, { grass: moss, path: (x, z) => Math.abs(x - Math.sin(z * 0.4) * 1.4) / (1 + Math.max(0, z + 3) * 0.16), pathC: T === 'night' ? ['#8A90B8', '#9CA3C6'] : ['#D9BD95', '#E8D2AE'] });
      grassAround(k, 120, T === 'night' ? ['#3E6F85', '#6FA6A6'] : ['#5DAF74', '#A2D890'], (x, z) => Math.abs(x) < 3.6 && z > -1.8);
      // shafts of light through the leaves
      if (T !== 'night') {
        const g = new Geo();
        for (const [x, w, a] of [[-3.4, 1.1, 0.42], [-0.6, 0.7, 0.36], [2.6, 1.3, 0.4]] as const) g.quad(w, 13, { at: [x + 2.2, 5.6, -6 - w], rot: [0, 0, -a], c: { y: ['#000000', T === 'day' ? '#FFF6CF' : '#FFC98A'] } });
        k.mesh(g.build(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide }), { own: true });
      }
      return { high: 8.5, fog: mix(deep[2]!, air, 0.35), near: 16, far: 42 };
    }
    case 'farm': {
      sky({ glow: T === 'day' ? '#FFF2C8' : T === 'sunset' ? '#FFD39A' : '#8E9AE6', at: [-11, 8] });
      cloud(-4.6, 6.7, -32, 1.5); cloud(7.4, 6.1, -33, 1.25); cloud(15, 7, -35, 1.4); cloud(-14, 6, -35, 1.2);
      k.hill(-15, -31, 18, 4.6, hillC[2]!); k.hill(14, -33, 20, 5, hillC[2]!);
      // fields in rows on the slopes: wheat, lettuce, earth
      const rows = (x: number, z: number, w: number, h: number, c: ColorLike, c2: ColorLike, n: number): void => { k.far.ball(1, { at: [x, -h * 0.5, z], s: [w, h * 1.5, w * 0.42], c: { fn: p => (Math.sin(p.x * n + p.z * 3) > 0 ? mix(c, '#FFFFFF', p.y * 0.12) : mix(c2, '#FFFFFF', p.y * 0.12)) } }, 90); };
      const gold = T === 'night' ? ['#7C86B4', '#6C77AA'] : ['#F6DC8C', '#EBC971'], green = T === 'night' ? ['#5F93A6', '#4F839A'] : ['#B4E199', '#96D18C'];
      rows(-9, -21, 12, 3.5, gold[0]!, gold[1]!, 30); rows(10.5, -22, 13, 3.8, green[0]!, green[1]!, 34); rows(0.5, -17, 9, 2.5, green[1]!, green[0]!, 26);
      woods(k, -26, 3.2, woodC, 64);
      const track = (x: number, z: number): number => Math.abs(x + 1.4 - Math.sin(z * 0.3) * 1.1) / (0.8 + Math.max(0, z + 2) * 0.12);
      outdoors(k, { grass: T === 'day' ? ['#A5DC86', '#C8E89A', '#8DCB7E'] : undefined, path: track, pathC: ['#E9C795', '#F5DDB4'], to: -14 });
      grassAround(k, 100, T === 'night' ? ['#4F8290', '#7FB4AE'] : ['#7CC274', '#C3E68F'], (x, z) => track(x, z) < 1.2 || (Math.abs(x) < 4.2 && z > -1.8 && z < 1.9 && k.rnd() < 0.7));
      return outside(8.5);
    }
    case 'beach': {
      k.sky({ glow: T === 'day' ? '#FFF6D8' : T === 'sunset' ? '#FFC98C' : '#8E9AE6', at: [T === 'sunset' ? 5 : -12, T === 'sunset' ? 4 : 9] });
      k.cloud(-8.4, 6.6, -34, 1.6); k.cloud(5.4, 7.6, -36, 1.8); k.cloud(14.6, 5.8, -38, 1.2);
      k.hill(-15, -38, 9, 3.9, T === 'day' ? '#B5DDD6' : T === 'sunset' ? '#D9B4BE' : '#56689E'); k.hill(16, -40, 7, 3.5, T === 'day' ? '#C3E4DF' : T === 'sunset' ? '#E4BDC0' : '#5C6EA6');
      const sea = T === 'day' ? ['#BDEFE4', '#63CFD6', '#3E9FD8'] : T === 'sunset' ? ['#FFD9C0', '#E79FB4', '#8E86C8'] : ['#7E95D0', '#4A62AE', '#33458E'];
      const sand = T === 'night' ? ['#A5A3CC', '#B9B6DA', '#8B8CC0'] : T === 'sunset' ? ['#F8CFA0', '#FFE2BC', '#E8B48E'] : ['#F8E2B4', '#FFF0CE', '#EFCF98'], pat = patches(k.rnd() * 40), out = new THREE.Color();
      const shore = (x: number): number => -3.1 + Math.sin(x * 0.42 + 0.5) * 0.3 + Math.sin(x * 1.1) * 0.08;
      k.ground((x, z) => {
        const d = shore(x) - z, n = pat(x, z);
        out.copy(col(sand[0]!)).lerp(col(sand[1]!), smoothstep(0.4, 0.8, n)).lerp(col(sand[2]!), smoothstep(-1.1, 0, d) * 0.75 + smoothstep(0.42, 0.1, n) * 0.3);
        if (d > 0) { out.copy(col(sea[0]!)).lerp(col(sea[1]!), smoothstep(0, 3.2, d)).lerp(col(sea[2]!), smoothstep(3, 24, d)); if (Math.sin(z * 2.6 + Math.sin(x * 0.9) * 1.6 + x * 0.2) > 0.93 && d > 1.2) out.lerp(col('#FFFFFF'), 0.34 * smoothstep(16, 2, d)); }
        // the foam, in two lines
        out.lerp(col('#FFFFFF'), 0.95 * smoothstep(0.2, 0.05, Math.abs(d - 0.08)) + 0.5 * smoothstep(0.12, 0.02, Math.abs(d - 0.72 - Math.sin(x * 1.7) * 0.12)));
        return out;
      }, { to: -44, w: 74, dip: 0, bump: 0.02 });
      return { high: 9, fog: T === 'day' ? '#D5EEF3' : air, near: 24, far: 70 };
    }
    case 'street': {
      sky({ glow: T === 'day' ? '#FFF6D8' : undefined });
      cloud(-6.4, 6.7, -30, 1.5); cloud(7.4, 7.4, -32, 1.7);
      // the houses across the road: soft colours, no signs, far enough to be only "the street"
      const cs = T === 'night' ? ['#6E79BC', '#7C82C6', '#6A83BE', '#8781C2'] : T === 'sunset' ? ['#F3C3A8', '#EDB6B4', '#E8C9A2', '#D9B2C4'] : ['#FBDCC8', '#F8E9BE', '#CFE9DA', '#D9DBF4', '#F9D3DC'];
      let x = -14, i = Math.floor(k.r(0, 5));
      while (x < 14) {
        const w = k.r(2.3, 3.1), h = k.r(2.7, 3.9), c = cs[i % cs.length]!, z = -8.6; i++;
        k.far.box(w, h, 1.6, { at: [x + w / 2, h / 2, z], c: { y: [mix(c, '#BFA9D6', 0.12), c] } }, 0.1);
        if (k.rnd() < 0.55) k.far.extrude([[-w / 2 - 0.12, 0], [w / 2 + 0.12, 0], [0, 0.95]], 1.7, { at: [x + w / 2, h - 0.02, z], c: mix(c, T === 'night' ? '#4A4F96' : '#E08E84', 0.5) }, 0.05);
        else k.far.box(w + 0.16, 0.2, 1.75, { at: [x + w / 2, h + 0.06, z], c: mix(c, '#B793A8', 0.3) }, 0.06);
        for (let r = 0; r < Math.floor(h / 1.25); r++) for (const q of [-0.27, 0.27]) {
          const lit = T === 'night' || T === 'sunset';
          k.far.box(0.46, 0.6, 0.06, { at: [x + w / 2 + q * w, 1.05 + r * 1.2, z + 0.82], c: lit ? '#FFE3A0' : { y: ['#BFDDF0', '#E3F4FB'] }, glow: lit ? 0.8 : 0 }, 0.03);
          k.far.box(0.58, 0.06, 0.12, { at: [x + w / 2 + q * w, 0.72 + r * 1.2, z + 0.84], c: '#FFFDF6' }, 0.02);
        }
        x += w + 0.04;
      }
      // road, kerb and pavement
      const road = T === 'night' ? '#6A70A8' : T === 'sunset' ? '#B9A3B4' : '#C3C1D2', slab = T === 'night' ? ['#8C90C2', '#7F84B8'] : T === 'sunset' ? ['#F2D3BC', '#E5C2AE'] : ['#F3E8DC', '#E7DACE'], out = new THREE.Color();
      k.ground((x2, z) => {
        if (z < -6.6) return out.set(slab[1]!);
        if (z < -2.7) { out.set(road); if (Math.abs(z + 4.65) < 0.09 && ((x2 % 1.6) + 1.6) % 1.6 < 0.95) out.lerp(col('#FFFDF6'), 0.8); return out; }
        const line = Math.min(Math.abs(((x2 + 50) % 1.5) - 0.75), 0.75), line2 = Math.abs((((z + 50) % 1.5) + 1.5) % 1.5 - 0.75);
        return out.set(slab[0]!).lerp(col(slab[1]!), Math.max(smoothstep(0.7, 0.75, line), smoothstep(0.7, 0.75, line2)) * 0.9);
      }, { bump: 0, dip: 0, w: 44 });
      k.hard.box(44, 0.12, 0.26, { at: [0, 0.03, -2.66], c: lighten(slab[0]!, 0.3) }, 0.04);
      return outside(9);
    }
    case 'bedroom':
      room(k, { rain, wall: { pattern: 'stars', colors: ['#EFE4FA', '#DCCBF3', '#FFFFFF'] }, floor: { pattern: 'planks', colors: ['#F3D3A6', '#DDB283', '#EBC494'] }, board: '#FFFDF8' });
      return { high: 9.5, wall: WALL_Z, bright: rain ? 1.02 : 1.13, fog: '#EFE4FA', near: 40, far: 90 };
    case 'living':
      room(k, { rain, wall: { pattern: 'leaves', colors: ['#FFF0D8', '#F7DDB8', '#F3CFA4'] }, floor: { pattern: 'planks', colors: ['#E3B283', '#C98F62', '#D8A273'] }, board: '#FFFDF8', low: { h: 0.72, c: ['#CFE9DC', '#B4DCCB'] } });
      return { high: 9.5, wall: WALL_Z, bright: rain ? 1.02 : 1.13, fog: '#FFF0D8', near: 40, far: 90 };
    case 'kitchen':
      room(k, { rain, wall: { pattern: 'checks', colors: ['#FFF8EA', '#FDEBD0', '#FBE2C0'] }, floor: { pattern: 'checks', colors: ['#FFF9EE', '#BFE6DC', '#A9DACE'] }, board: '#FFFDF8', low: { h: 0.92, c: ['#BFE3EE', '#A6D3E4'] } });
      return { high: 9.5, wall: WALL_Z, bright: rain ? 1.02 : 1.13, fog: '#FFF8EA', near: 40, far: 90 };
    case 'bathroom':
      room(k, { rain, wall: { pattern: 'plain', colors: ['#DDF3F1', '#C6E9E8', '#FFFFFF'] }, floor: { pattern: 'checks', colors: ['#FFFDF8', '#F7C9D6', '#F2B7C8'] }, board: '#FFFDF8', low: { h: 1.02, c: ['#FFFDF9', '#E9F2F6'] } });
      // tiles up to the middle of the wall, a row of coloured ones, and bubbles in the air
      for (const y of [0.42, 0.66, 0.9]) k.hard.box(26, 0.016, 0.02, { at: [0, y, WALL_Z + 0.052], c: '#D3E4EC' }, 0.006);
      for (let x = -12.9; x < 13; x += 0.43) k.hard.box(0.016, 0.8, 0.02, { at: [x, 0.62, WALL_Z + 0.052], c: '#D3E4EC' }, 0.006);
      for (let i = 0; i < 60; i++) k.hard.box(0.4, 0.13, 0.03, { at: [-12.7 + i * 0.43, 1.13, WALL_Z + 0.03], c: ['#7FD0DC', '#FFB3C8', '#FFE08A'][i % 3]! }, 0.012);
      for (const [x, y, z, r] of [[-2.5, 1.7, -0.9, 0.1], [-2.2, 2.05, -1, 0.065], [2.45, 1.9, -0.9, 0.09], [2.1, 2.3, -1.1, 0.06], [-0.6, 2.4, -1.1, 0.07], [0.9, 2.05, -1.1, 0.05]] as const) { k.soft.ball(r, { at: [x, y, z], c: { y: ['#C9EAF6', '#FFFFFF'] }, glow: 0.25 }, 14); k.soft.ball(r * 0.22, { at: [x - r * 0.4, y + r * 0.45, z + r * 0.75], c: '#FFFFFF', glow: 0.6 }, 7); }
      return { high: 9.5, wall: WALL_Z, bright: rain ? 1.02 : 1.12, fog: '#DDF3F1', near: 40, far: 90 };
    case 'classroom': {
      room(k, { rain, wall: { pattern: 'plain', colors: ['#FFF3D2', '#FBE6B8', '#F8DDA6'] }, floor: { pattern: 'planks', colors: ['#EFC894', '#D6A573', '#E3B682'] }, board: '#FFFDF8', low: { h: 0.62, c: ['#BFE3EE', '#A3D2E3'] } });
      // the board, with a frame of wood and its ledge
      const w = 3.5, h = 1.3, y = 1.72, wood = '#D9A06B';
      k.hard.box(w + 0.24, h + 0.24, 0.1, { at: [0, y, WALL_Z + 0.06], c: { y: [darken(wood, 0.08), lighten(wood, 0.14)] } }, 0.05);
      k.hard.box(w + 0.1, 0.07, 0.2, { at: [0, y - h / 2 - 0.09, WALL_Z + 0.16], c: lighten(wood, 0.1) }, 0.03);
      for (const [x, c] of [[-1.2, '#FFFDF8'], [-1.02, '#FF9CC0'], [1.3, '#FFE27A']] as const) k.hard.capsule(0.022, 0.11, { at: [x, y - h / 2 - 0.035, WALL_Z + 0.18], rot: [0, 0, Math.PI / 2], c }, 7);
      const t = words(spec.sign ?? '', { w, h, ink: '#FFFDF4', paper: '#4F9C86', chalk: true });
      k.mesh(new THREE.PlaneGeometry(w, h), plainMat(t), { receive: true, at: [0, y, WALL_Z + 0.115], own: true }); k.own(() => t.dispose());
      bunting(k, 2.98, ['#FF9CC0', '#FFE27A', '#7FD494', '#8FC5F0', '#C9B4F4']);
      return { high: 9.5, wall: WALL_Z, bright: rain ? 1.02 : 1.13, sign: spec.sign ? { y: y + h / 2 + 0.16, x: w / 2 + 0.1, z: WALL_Z } : undefined, fog: '#FFF3D2', near: 40, far: 90 };
    }
    case 'stage': {
      // a theatre: curtains, warm planks and three pools of light
      const back = '#6C4FA8', floor = patternMaterial('floor'); setPattern(floor.userData.u, 'floor', { pattern: 'planks', colors: ['#E9B27C', '#CE8F5E', '#DDA06C'] }); k.own(() => floor.dispose());
      const g = new THREE.PlaneGeometry(26, 13).rotateX(-Math.PI / 2), fp = new Float32Array(8), Q = g.getAttribute('position');
      for (let i = 0; i < 4; i++) { fp[i * 2] = Q.getX(i) / 0.5 + 60; fp[i * 2 + 1] = Q.getZ(i) / 0.5 + 60; }
      g.setAttribute('aPat', new THREE.BufferAttribute(fp, 2)); k.mesh(g, floor, { receive: true, at: [0, 0, 3.9] });
      const drape = (x0: number, x1: number, y0: number, y1: number, z: number, c: string, folds: number, amp: number): void => {
        const W = x1 - x0, p = new THREE.PlaneGeometry(W, y1 - y0, Math.round(W * 14), 8), P = p.getAttribute('position'), C = new Float32Array(P.count * 3), lo = darken(c, 0.2), hi = lighten(c, 0.16);
        for (let i = 0; i < P.count; i++) { const f = Math.sin((P.getX(i) + W) * folds), v = 0.5 + 0.5 * f, u = P.getY(i) / (y1 - y0) + 0.5, k2 = mix(lo, hi, v * 0.86).lerp(col('#2E2358'), (1 - u) * 0.1); P.setZ(i, f * amp); C.set([k2.r, k2.g, k2.b], i * 3); }
        p.computeVertexNormals(); p.setAttribute('color', new THREE.BufferAttribute(C, 3)); p.setAttribute('aFx', new THREE.BufferAttribute(new Float32Array(P.count * 2), 2));
        k.mesh(p, MAT.solid, { receive: true, cast: z > -2, at: [(x0 + x1) / 2, (y0 + y1) / 2, z] });
      };
      drape(-10, 10, 0, 7, -3.3, back, 5.2, 0.07);
      drape(-10, -4.7, 0, 7, -1.9, '#E0567F', 6.4, 0.16); drape(4.7, 10, 0, 7, -1.9, '#E0567F', 6.4, 0.16);
      // the valance, in waves, with a gold hem
      for (let i = 0; i < 9; i++) { const x = -8 + i * 2; k.far.ball(1, { at: [x, 3.92, -1.7], s: [1.08, 0.62, 0.2], c: { y: ['#C8436E', '#F0739A'] } }, 22); k.far.tube([[x - 1, 3.74, -1.52], [x - 0.5, 3.38, -1.5], [x, 3.28, -1.49], [x + 0.5, 3.38, -1.5], [x + 1, 3.74, -1.52]], 0.035, { c: '#FFD36A' }, 14, 6); }
      if (spec.sign) {
        const w = 4.2, h = 0.7, y = 2.5, t = words(spec.sign, { w, h, ink: '#7A3E86', paper: '#FFF3D2', font: BANNER });
        k.hard.box(w + 0.2, h + 0.2, 0.08, { at: [0, y, -3.02], c: { y: ['#F0A94A', '#FFD98A'] } }, 0.06);
        k.mesh(new THREE.PlaneGeometry(w, h), plainMat(t), { at: [0, y, -2.97], own: true }); k.own(() => t.dispose());
      }
      // the lights along the edge of the stage, and their beams
      for (let i = 0; i < 13; i++) { const x = -6 + i; k.soft.ball(0.075, { at: [x, 0.07, 3.1], s: [1, 0.9, 1], c: '#FFF0B8', glow: 1 }, 10); }
      const beam = new Geo();
      for (const [x, c] of [[-2.6, '#FFE9A8'], [0, '#FFF6DE'], [2.6, '#FFD9E8']] as const) { beam.disc(1.25, { at: [x, 0.02, 0.5], s: [1, 1, 0.72], c }, 40); beam.add(new THREE.ConeGeometry(1.2, 7, 40, 1, true), { at: [x * 0.86, 3.5, 0.2], rot: [0.04, 0, x * -0.04], c: { y: [mix(c, '#000000', 0.86), mix(c, '#000000', 0.5)] } }); }
      k.mesh(beam.build(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), { own: true });
      return { high: 8.5, wall: -3.1, bright: 1.08, sign: spec.sign ? { y: 2.98, x: 2.2, z: -3 } : undefined, fog: back, near: 40, far: 90 };
    }
    case 'plain':
    default: {
      // a seamless backdrop, like a photographer's
      const c = T === 'night' ? ['#5561AE', '#7885CC'] : T === 'sunset' ? ['#F6B9A2', '#FFE2C2'] : ['#A9DDE9', '#E4F5F0'], pts: [number, number][] = [];
      for (let i = 0; i <= 30; i++) { const t = i / 30; pts.push(t < 0.45 ? [9 - (t / 0.45) * 12.5, 0] : t < 0.62 ? [-3.5 - Math.sin(((t - 0.45) / 0.17) * Math.PI / 2) * 2.4, (1 - Math.cos(((t - 0.45) / 0.17) * Math.PI / 2)) * 2.4] : [-5.9, 2.4 + ((t - 0.62) / 0.38) * 14]); }
      const g = new THREE.PlaneGeometry(1, 1, 1, 30), P = g.getAttribute('position'), C = new Float32Array(P.count * 3);
      for (let i = 0; i < P.count; i++) { const r = Math.floor(i / 2), [z, y] = pts[r]!, k2 = mix(c[1]!, c[0]!, smoothstep(0, 6.5, y)); P.setXYZ(i, (i % 2 ? 1 : -1) * 22, y, z); C.set([k2.r, k2.g, k2.b], i * 3); }
      g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aFx', new THREE.BufferAttribute(new Float32Array(P.count * 2), 2));
      k.mesh(g, MAT.solid, { receive: true });
      return { high: 10, fog: c[0]!, near: 40, far: 90 };
    }
  }
}
