/**
 * Crystals that grow: a six-sided column with its own worn edges and a tip that is never quite in the middle.
 * The edges are narrow faces of a lighter colour, so they shine at any distance (material.ts `FRAG_GEM`).
 */
import * as THREE from 'three';
import type { Geo, Part, V3 } from './geo';
import { rng } from './geo';
import { TAU } from './math';
import { col, mix, type ColorLike } from './palette';

export interface CrystalOpts {
  /** Height without the tip, and half its width. */
  h: number; r: number;
  /** Colour at the root and at the tip. */
  c: [ColorLike, ColorLike];
  at?: V3; rot?: V3; q?: Part['q']; s?: number | V3;
  seed?: number;
  /** How long the tip is, in half widths (default 1.7). */
  tip?: number;
  /** How much wider or narrower it is at the top (default 0.92). */
  taper?: number;
  sides?: number;
  /** A second tip at the foot, in half widths (a crystal that floats). */
  foot?: number;
  /** Light at night (default 0.6). */
  glow?: number;
  /** 2 = small or it moves. */
  gem?: 1 | 2;
}

/** One crystal, standing on y = 0. Returns where its tip is, in its own space. */
export function crystal(g: Geo, o: CrystalOpts): V3 {
  const n = o.sides ?? 6, rnd = rng(Math.round((o.seed ?? 1) * 977) + 3), wide: number[] = [], thin: number[] = [];
  const bevel = 0.16, tipH = o.r * (o.tip ?? 1.7), top = o.taper ?? 0.92, turn = rnd() * TAU;
  // each side has its own width and its own height where the tip begins
  const step = Array.from({ length: n }, () => 0.78 + rnd() * 0.44), sum = step.reduce((a, b) => a + b, 0);
  const apex: V3 = [(rnd() - 0.5) * o.r * 0.75, o.h + tipH, (rnd() - 0.5) * o.r * 0.75];
  let a = turn; const cor = step.map(k => { const w = (k / sum) * TAU, from = a; a += w; return { a0: from + w * bevel * 0.5, a1: from + w * (1 - bevel * 0.5), y: o.h - rnd() * tipH * 0.62 }; });
  const P = (an: number, r: number, y: number): V3 => [Math.sin(an) * r, y, Math.cos(an) * r];
  const tri = (out: number[], p: V3, q: V3, s: V3): void => { out.push(...p, ...q, ...s); };
  const quad = (out: number[], p: V3, q: V3, s: V3, t: V3): void => { tri(out, p, q, s); tri(out, p, s, t); };
  cor.forEach((k, i) => {
    const m = cor[(i + 1) % n]!, a2 = i === n - 1 ? m.a0 + TAU : m.a0;
    quad(wide, P(k.a0, o.r, 0), P(k.a1, o.r, 0), P(k.a1, o.r * top, k.y), P(k.a0, o.r * top, k.y));
    quad(thin, P(k.a1, o.r, 0), P(a2, o.r, 0), P(a2, o.r * top, m.y), P(k.a1, o.r * top, k.y));
    tri(wide, P(k.a0, o.r * top, k.y), P(k.a1, o.r * top, k.y), apex);
    tri(thin, P(k.a1, o.r * top, k.y), P(a2, o.r * top, m.y), apex);
  });
  if (o.foot) {
    const low: V3 = [(rnd() - 0.5) * o.r * 0.4, -o.foot * o.r, (rnd() - 0.5) * o.r * 0.4];
    cor.forEach((k, i) => { const a2 = i === n - 1 ? cor[0]!.a0 + TAU : cor[i + 1]!.a0; tri(wide, P(k.a1, o.r, 0), P(k.a0, o.r, 0), low); tri(thin, P(a2, o.r, 0), P(k.a1, o.r, 0), low); });
  }
  const lo = col(o.c[0]).clone(), hi = col(o.c[1]).clone(), pale = [mix(o.c[0], '#FFFFFF', 0.5), mix(o.c[1], '#FFFFFF', 0.72)].map(q => col(q).clone()), out = new THREE.Color();
  const full = o.h + tipH, soft = (t: number): number => t * t * (3 - 2 * t);
  const put = (pos: number[], c0: THREE.Color, c1: THREE.Color): void => {
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.add(b, { at: o.at, rot: o.rot, q: o.q, s: o.s, flat: true, gem: o.gem ?? 1, glow: o.glow ?? 0.6, c: { fn: p => out.copy(c0).lerp(c1, soft(Math.min(1, Math.max(0, p.y / full)))) } });
  };
  put(wide, lo, hi); put(thin, pale[0]!, pale[1]!);
  return apex;
}

/** A bunch that grows from one place: a tall one, its sisters leaning away, and little ones at the foot. */
export function cluster(g: Geo, o: { h: number; r: number; c: [ColorLike, ColorLike][]; n?: number; small?: number; seed?: number; at?: V3; glow?: number; gem?: 1 | 2; lean?: number }): V3 {
  const rnd = rng(Math.round((o.seed ?? 1) * 613) + 7), n = o.n ?? 5, at = o.at ?? [0, 0, 0], start = rnd() * TAU;
  let tip: V3 = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const main = i === 0, k = main ? 1 : 0.42 + rnd() * 0.36, an = start + (i / Math.max(1, n - 1)) * TAU + (rnd() - 0.5) * 0.5, d = main ? 0 : o.r * (0.95 + rnd() * 0.5), lean = main ? (rnd() - 0.5) * 0.14 : (o.lean ?? 0.42) * (0.7 + rnd() * 0.6);
    const p: V3 = [at[0] + Math.sin(an) * d, at[1] - o.r * 0.3, at[2] + Math.cos(an) * d], rot: V3 = [Math.cos(an) * lean, 0, -Math.sin(an) * lean];
    const top = crystal(g, { h: o.h * k, r: o.r * (main ? 1 : 0.5 + k * 0.38), c: o.c[i % o.c.length]!, at: p, rot, seed: (o.seed ?? 1) * 7 + i, glow: o.glow, gem: o.gem });
    if (main) { const v = new THREE.Vector3(...top).applyEuler(new THREE.Euler(...rot)); tip = [p[0] + v.x, p[1] + v.y, p[2] + v.z]; }
  }
  for (let i = 0; i < (o.small ?? 4); i++) {
    const an = rnd() * TAU, d = o.r * (1.7 + rnd() * 1.1), lean = 0.5 + rnd() * 0.5;
    crystal(g, { h: o.h * (0.1 + rnd() * 0.12), r: o.r * (0.22 + rnd() * 0.14), c: o.c[(i + 1) % o.c.length]!, at: [at[0] + Math.sin(an) * d, at[1] - o.r * 0.12, at[2] + Math.cos(an) * d], rot: [Math.cos(an) * lean, 0, -Math.sin(an) * lean], seed: (o.seed ?? 1) * 31 + i, glow: o.glow, gem: o.gem });
  }
  return tip;
}
