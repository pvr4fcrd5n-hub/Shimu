/**
 * What a rocket draws in the sky when it opens (Las doce uvas), and the same drawings on the buttons that launch
 * them. Each one is a handful of strokes laid out as points of light, all about as far from each other, so it reads
 * from far away. Units: the drawing fits in −1 … 1, y up. Pure numbers: no canvas, no three.
 */
import type { FireShape } from './schema';

export interface FirePoint { x: number; y: number; c: string }
type P = [number, number];
/** A line of lights: its colour (or several, along the way), its points, and how far apart the lights are (1 = as usual). */
interface Stroke { c: string | string[]; at: P[]; gap?: number }

const TAU = Math.PI * 2;
const C = {
  gold: '#FFD35C', lemon: '#FFF0A0', white: '#FFF9EC', pink: '#FF7DB8', rose: '#FFB3D6', berry: '#FF4F9A', coral: '#FF8A6B', peach: '#FFC08A',
  lilac: '#B99BFF', violet: '#8F6BFF', sky: '#74CBFF', aqua: '#5FEBE0', mint: '#7DF5B4', leaf: '#6FE07C',
};

// ───────────────────────────── drawing ─────────────────────────────

const arc = (x: number, y: number, r: number, from = 0, to = TAU, ry = r): P[] => {
  const n = Math.max(8, Math.round(Math.abs(to - from) * 10));
  return Array.from({ length: n + 1 }, (_, i): P => { const a = from + ((to - from) * i) / n; return [x + Math.cos(a) * r, y + Math.sin(a) * ry]; });
};
/** A path in the words of SVG (M, L, Q, C, Z; absolute), on a square of 100 with y down, as one draws an icon. */
function path(d: string): P[] {
  const out: P[] = [], w = d.match(/[MLQCZ]|-?\d+(?:\.\d+)?/g) ?? [];
  let i = 0, op = 'M', x = 0, y = 0, x0 = 0, y0 = 0;
  const num = (): number => Number(w[i++]), put = (a: number, b: number): void => { x = a; y = b; out.push([a / 50 - 1, 1 - b / 50]); };
  while (i < w.length) {
    if (/[A-Z]/.test(w[i]!)) op = w[i++]!;
    if (op === 'Z') { put(x0, y0); continue; }
    if (op === 'M' || op === 'L') { const a = num(), b = num(); if (op === 'M') { x0 = a; y0 = b; } put(a, b); continue; }
    const ax = x, ay = y, p = Array.from({ length: op === 'Q' ? 4 : 6 }, num);
    for (let k = 1; k <= 14; k++) {
      const t = k / 14, u = 1 - t;
      if (op === 'Q') put(u * u * ax + 2 * u * t * p[0]! + t * t * p[2]!, u * u * ay + 2 * u * t * p[1]! + t * t * p[3]!);
      else put(u ** 3 * ax + 3 * u * u * t * p[0]! + 3 * u * t * t * p[2]! + t ** 3 * p[4]!, u ** 3 * ay + 3 * u * u * t * p[1]! + 3 * u * t * t * p[3]! + t ** 3 * p[5]!);
    }
  }
  return out;
}
const move = (at: P[], x: number, y: number, s = 1, turn = 0): P[] => { const c = Math.cos(turn) * s, n = Math.sin(turn) * s; return at.map(([a, b]): P => [x + a * c - b * n, y + a * n + b * c]); };
const heart = (s = 1, x = 0, y = 0): P[] => Array.from({ length: 61 }, (_, i): P => { const t = (i / 60) * TAU; return [x + (s * 16 * Math.sin(t) ** 3) / 17, y + (s * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2)) / 17]; });
const star = (r: number, q: number, n = 5): P[] => Array.from({ length: n * 2 + 1 }, (_, i): P => { const a = Math.PI / 2 + (i * Math.PI) / n, k = i % 2 ? q : r; return [Math.cos(a) * k, Math.sin(a) * k]; });
const dot = (x: number, y: number, c: string): Stroke => ({ c, at: [[x, y]] });

const SHAPES: Record<FireShape, () => Stroke[]> = {
  heart: () => [{ c: [C.berry, C.pink, C.berry], at: heart(0.98) }, { c: C.rose, at: heart(0.56, 0, 0.02), gap: 1.15 }],
  hearts: () => [{ c: C.berry, at: heart(0.6, 0, -0.22) }, { c: C.pink, at: move(heart(0.34), -0.62, 0.5, 1, 0.3) }, { c: C.rose, at: move(heart(0.34), 0.62, 0.5, 1, -0.3) }],
  star: () => [{ c: C.gold, at: star(1, 0.46) }, { c: C.white, at: star(0.52, 0.24), gap: 1.2 }],
  flower: () => [
    { c: C.pink, at: Array.from({ length: 91 }, (_, i): P => { const a = (i / 90) * TAU, r = 0.36 + 0.26 * Math.abs(Math.cos(a * 2.5)); return [Math.sin(a) * r, 0.36 + Math.cos(a) * r]; }) },
    { c: C.gold, at: arc(0, 0.36, 0.17) }, { c: C.leaf, at: path('M50 64 C49 76 51 88 50 99') }, { c: C.mint, at: path('M50 90 C38 90 30 82 27 72 C40 72 48 80 50 90'), gap: 1.1 }, { c: C.mint, at: path('M50 90 C62 90 70 82 73 72 C60 72 52 80 50 90'), gap: 1.1 },
  ],
  cat: () => [
    { c: C.peach, at: path('M16 46 L15 8 L38 21 Q50 17 62 21 L85 8 L84 46 C88 74 70 92 50 92 C30 92 12 74 16 46') },
    { c: C.white, at: arc(-0.34, -0.02, 0.13, 0.25, Math.PI - 0.25, 0.16), gap: 0.9 }, { c: C.white, at: arc(0.34, -0.02, 0.13, 0.25, Math.PI - 0.25, 0.16), gap: 0.9 },
    dot(0, -0.24, C.berry), { c: C.pink, at: path('M38 68 Q44 75 50 66 Q56 75 62 68'), gap: 0.9 },
    { c: C.sky, at: path('M8 58 L-6 55'), gap: 1.1 }, { c: C.sky, at: path('M8 68 L-5 72'), gap: 1.1 }, { c: C.sky, at: path('M92 58 L106 55'), gap: 1.1 }, { c: C.sky, at: path('M92 68 L105 72'), gap: 1.1 },
  ],
  smile: () => [{ c: C.gold, at: arc(0, 0, 0.98) }, { c: C.white, at: arc(-0.34, 0.24, 0.1, 0, TAU, 0.17), gap: 0.8 }, { c: C.white, at: arc(0.34, 0.24, 0.1, 0, TAU, 0.17), gap: 0.8 }, { c: C.coral, at: arc(0, 0.02, 0.56, Math.PI * 1.12, Math.PI * 1.88) }, dot(-0.68, -0.12, C.pink), dot(0.68, -0.12, C.pink)],
  spiral: () => [{ c: [C.berry, C.lilac, C.sky, C.mint, C.gold], at: Array.from({ length: 121 }, (_, i): P => { const t = i / 120, a = t * TAU * 2.6, r = 0.06 + 0.92 * t; return [Math.cos(a) * r, Math.sin(a) * r]; }) }],
  grapes: () => [
    ...([[-0.5, 0.26], [0, 0.3], [0.5, 0.26], [-0.26, -0.16], [0.26, -0.16], [0, -0.6]] as P[]).map(([x, y], i): Stroke => ({ c: i % 2 ? C.violet : C.lilac, at: arc(x, y, 0.235), gap: 0.92 })),
    { c: C.leaf, at: path('M50 24 C50 14 54 6 62 2') }, { c: C.mint, at: path('M52 16 C62 2 80 0 90 8 C80 22 64 24 52 16') },
  ],
  moon: () => [{ c: C.lemon, at: path('M62 4 C26 4 4 30 6 56 C9 84 34 100 60 95 C74 92 85 84 91 72 C64 78 40 62 40 38 C40 23 48 11 62 4') }, { c: C.white, at: move(star(0.2, 0.08, 4), 0.52, 0.42), gap: 0.7 }, dot(0.84, 0.06, C.sky), dot(0.28, 0.08, C.pink)],
  butterfly: () => [
    { c: C.lilac, at: path('M49 48 C40 14 10 2 4 20 C-2 42 24 56 49 54') }, { c: C.lilac, at: path('M51 48 C60 14 90 2 96 20 C102 42 76 56 51 54') },
    { c: C.sky, at: path('M49 56 C30 56 12 66 18 84 C26 98 44 84 49 62') }, { c: C.sky, at: path('M51 56 C70 56 88 66 82 84 C74 98 56 84 51 62') },
    dot(-0.54, 0.34, C.pink), dot(0.54, 0.34, C.pink), { c: C.gold, at: path('M50 40 L50 78') }, { c: C.lemon, at: path('M49 36 C46 24 41 16 34 12'), gap: 1.1 }, { c: C.lemon, at: path('M51 36 C54 24 59 16 66 12'), gap: 1.1 },
  ],
  book: () => [
    { c: C.sky, at: path('M50 28 C38 16 18 16 4 22 L4 78 C18 72 38 72 50 84') }, { c: C.sky, at: path('M50 28 C62 16 82 16 96 22 L96 78 C82 72 62 72 50 84') }, { c: C.white, at: path('M50 34 L50 78') },
    { c: C.pink, at: path('M15 36 C24 33 33 35 40 39'), gap: 1.1 }, { c: C.pink, at: path('M15 52 C24 49 33 51 40 55'), gap: 1.1 }, { c: C.gold, at: path('M85 36 C76 33 67 35 60 39'), gap: 1.1 }, { c: C.gold, at: path('M85 52 C76 49 67 51 60 55'), gap: 1.1 },
  ],
  bike: () => [
    { c: C.sky, at: arc(-0.58, -0.34, 0.4) }, { c: C.sky, at: arc(0.58, -0.34, 0.4) }, dot(-0.58, -0.34, C.white), dot(0.58, -0.34, C.white),
    { c: C.berry, at: path('M21 67 L38 34 L68 34 L49 67 L21 67') }, { c: C.berry, at: path('M35 27 L49 67') }, { c: C.berry, at: path('M65 20 L79 67') }, { c: C.gold, at: path('M27 26 L44 26') }, { c: C.gold, at: path('M65 20 C72 16 80 18 82 24') },
  ],
  fish: () => [
    { c: C.aqua, at: path('M6 52 C18 24 48 18 72 50 C48 84 18 80 6 52') }, { c: C.sky, at: path('M72 50 L96 28 C90 42 90 60 96 74 L72 50') }, { c: C.white, at: arc(-0.52, 0.12, 0.075), gap: 0.75 },
    { c: C.mint, at: path('M32 40 C40 48 40 58 32 64'), gap: 1.1 }, { c: C.coral, at: path('M38 24 C46 10 56 12 60 26') }, dot(-0.98, 0.42, C.white), dot(-0.84, 0.68, C.white),
  ],
  palette: () => [
    { c: C.peach, at: path('M50 8 C22 8 4 28 4 52 C4 76 24 92 46 92 C58 92 56 80 54 74 C52 66 60 62 70 64 C84 66 96 60 96 46 C96 24 76 8 50 8') },
    ...([[-0.52, 0.2, C.berry], [-0.2, 0.52, C.gold], [0.24, 0.52, C.mint], [0.56, 0.18, C.sky], [-0.56, -0.24, C.violet]] as [number, number, string][]).map(([x, y, c]): Stroke => ({ c, at: arc(x, y, 0.105), gap: 0.72 })),
  ],
  note: () => [
    { c: C.lilac, at: arc(-0.56, -0.66, 0.26, 0, TAU, 0.21) }, { c: C.lilac, at: arc(0.42, -0.5, 0.26, 0, TAU, 0.21) }, { c: C.violet, at: path('M35 82 L35 20') }, { c: C.violet, at: path('M84 74 L84 8') }, { c: C.pink, at: path('M35 20 L84 8') }, { c: C.pink, at: path('M35 34 L84 22') },
  ],
  cake: () => [
    { c: C.sky, at: path('M18 60 L28 96 L72 96 L82 60') }, { c: C.pink, at: path('M12 58 C8 44 22 38 28 42 C30 28 44 24 50 32 C56 24 70 28 72 42 C78 38 92 44 88 58 L12 58') },
    { c: C.white, at: path('M50 28 L50 14'), gap: 0.9 }, { c: C.gold, at: path('M50 13 C43 8 47 2 50 -4 C53 2 57 8 50 13'), gap: 0.75 }, { c: C.aqua, at: path('M42 68 L44 88'), gap: 1.1 }, { c: C.aqua, at: path('M58 68 L56 88'), gap: 1.1 },
  ],
  paw: () => [
    { c: C.coral, at: path('M50 46 C34 46 20 64 20 78 C20 92 36 94 50 88 C64 94 80 92 80 78 C80 64 66 46 50 46') },
    ...([[-0.74, 0.14, 0.4], [-0.3, 0.6, 0.12], [0.3, 0.6, -0.12], [0.74, 0.14, -0.4]] as P3[]).map(([x, y, a]): Stroke => ({ c: C.peach, at: move(arc(0, 0, 0.18, 0, TAU, 0.27), x, y, 1, a) })),
  ],
  ball: () => [{ c: [C.berry, C.gold, C.mint, C.sky, C.berry], at: arc(0, 0, 0.96) }, { c: C.white, at: path('M50 2 C34 24 34 76 50 98') }, { c: C.sky, at: path('M10 26 C34 38 66 38 90 26') }, { c: C.gold, at: path('M8 72 C34 60 66 60 92 72') }],
  house: () => [
    { c: C.coral, at: path('M4 50 L50 8 L96 50 L4 50') }, { c: C.peach, at: path('M16 50 L16 94 L84 94 L84 50') }, { c: C.sky, at: path('M42 94 L42 70 Q50 60 58 70 L58 94') }, { c: C.gold, at: path('M66 62 L78 62 L78 76 L66 76 L66 62'), gap: 0.8 }, { c: C.gold, at: path('M22 62 L34 62 L34 76 L22 76 L22 62'), gap: 0.8 },
    { c: C.pink, at: move(heart(0.13), 0, 0.3), gap: 0.7 },
  ],
};
type P3 = [number, number, number];

const DIGITS = [
  'M50 6 C24 6 20 30 20 50 C20 70 24 94 50 94 C76 94 80 70 80 50 C80 30 76 6 50 6', 'M30 24 L54 6 L54 94', 'M22 30 C22 2 78 -2 78 30 C78 52 34 66 20 94 L80 94', 'M22 20 C34 0 78 0 76 28 C75 44 60 48 46 48 C62 48 80 54 80 70 C80 98 34 102 20 78',
  'M66 94 L66 6 L18 66 L84 66', 'M76 6 L30 6 L26 44 C40 34 80 34 80 64 C80 98 34 102 20 78', 'M70 8 C40 14 20 40 20 66 C20 104 80 104 80 68 C80 38 34 36 22 62', 'M20 6 L80 6 L42 94',
  'M50 48 C20 46 20 6 50 6 C80 6 80 46 50 48 C14 50 14 94 50 94 C86 94 86 50 50 48', 'M78 38 C66 64 20 62 20 32 C20 -4 80 -4 80 34 C80 60 60 86 30 92',
];

// ───────────────────────────── points ─────────────────────────────

const rgb = (h: string): number[] => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function along(c: string | string[], k: number): string {
  if (typeof c === 'string') return c;
  const t = Math.min(0.9999, Math.max(0, k)) * (c.length - 1), i = Math.floor(t), a = rgb(c[i]!), b = rgb(c[i + 1]!);
  return '#' + a.map((v, j) => Math.round(v + (b[j]! - v) * (t - i)).toString(16).padStart(2, '0')).join('').toUpperCase();
}
/** Lights along a stroke, evenly spaced whatever the curve; a closed one does not double its first light. */
function lights(s: Stroke, gap: number): FirePoint[] {
  const len = [0];
  for (let i = 1; i < s.at.length; i++) len.push(len[i - 1]! + Math.hypot(s.at[i]![0] - s.at[i - 1]![0], s.at[i]![1] - s.at[i - 1]![1]));
  const all = len[len.length - 1]!, first = s.at[0]!, last = s.at[s.at.length - 1]!;
  if (all < 1e-6) return [{ x: first[0], y: first[1], c: along(s.c, 0) }];
  const closed = Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.02, n = Math.max(2, Math.round(all / (gap * (s.gap ?? 1)))), out: FirePoint[] = [];
  for (let k = 0, i = 1; k < (closed ? n : n + 1); k++) {
    const d = Math.min(all, (all * k) / n);
    while (i < len.length - 1 && len[i]! < d) i++;
    const u = (d - len[i - 1]!) / Math.max(1e-6, len[i]! - len[i - 1]!), a = s.at[i - 1]!, b = s.at[i]!;
    out.push({ x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, c: along(s.c, k / n) });
  }
  return out;
}

/** How far apart the lights of a drawing are, for a big one in the sky. */
export const FIRE_GAP = 0.1;
/** The lights of a drawing. A bigger `gap` leaves fewer of them (a small button, a slow device). */
export const firePoints = (shape: FireShape, gap = FIRE_GAP): FirePoint[] => SHAPES[shape]().flatMap(s => lights(s, gap));
/** A number in lights: one list for each figure, each one in its own −1 … 1 (a little narrower than tall). */
export const fireDigits = (n: number, gap = FIRE_GAP): FirePoint[][] => [...String(Math.max(0, Math.round(n)))].map(d => lights({ c: [C.gold, C.lemon, C.gold], at: path(DIGITS[Number(d)]!) }, gap));
export const FIRE_SHAPES = Object.keys(SHAPES) as FireShape[];
