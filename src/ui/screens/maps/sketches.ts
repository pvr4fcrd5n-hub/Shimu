/**
 * The little ink drawings of the treasure map: one per kind of thing that stands on the island.
 * Each is drawn round its foot (0, 0), y down, in world units a little bigger than life.
 */
import type { PropPlacement } from '../../../data/islandDef';
import type { P2, Pen } from './ink';
import { INK } from './ink';

const GREEN = '#9fc98a', DEEP = '#7fb389', PINK = '#f1a8bd', WOOD = '#d9a878', CREAM = '#fff4d6', RED = '#e8877a', GOLD = '#f3c766', SKY = '#a9d6dc', LILAC = '#c3b2e6';

/** A house: walls, a roof with a chimney or not, a door. `front` adds what tells it from the others. */
function house(p: Pen, w: number, h: number, wall: string, roof: string, front?: () => void): void {
  p.box(-w / 2, -h, w, h, wall);
  p.shape([[-w / 2 - 0.35, -h + 0.05], [-w * 0.3, -h - w * 0.36], [w * 0.3, -h - w * 0.36], [w / 2 + 0.35, -h + 0.05]], roof, { sharp: true });
  if (front) front(); else p.shape([[-0.4, 0], [-0.4, -0.85], [0, -1.15], [0.4, -0.85], [0.4, 0]], WOOD, { w: 0.8 });
}
/** An awning with stripes. */
function awning(p: Pen, x: number, y: number, w: number, h: number, c: string): void {
  const n = 5, s = w / n;
  for (let i = 0; i < n; i++) p.shape([[x + i * s, y], [x + (i + 1) * s, y], [x + (i + 1) * s, y + h * 0.8], [x + (i + 0.5) * s, y + h * 1.15], [x + i * s, y + h * 0.8]], i % 2 ? CREAM : c, { w: 0.7, sharp: true });
}

const KINDS: Record<string, (p: Pen, q: PropPlacement) => void> = {
  tree_round: p => { p.line([[0, 0], [0.05, -0.9]], { w: 1.5 }); p.round(0, -1.6, 0.95, 0.9, GREEN, { bumps: 6 }); p.line([[-0.35, -1.35], [-0.1, -1.2], [0.2, -1.3]], { w: 0.7, a: 0.6 }); },
  tree_puff: p => { p.line([[0, 0], [-0.05, -0.9]], { w: 1.5 }); p.round(0, -1.6, 0.95, 0.9, PINK, { bumps: 6 }); p.line([[-0.2, -1.8], [0.05, -1.95], [0.3, -1.8]], { w: 0.7, a: 0.6 }); },
  tree_pine: p => { p.line([[0, 0], [0, -0.6]], { w: 1.5 }); p.shape([[-0.95, -0.5], [-0.45, -1.35], [-0.65, -1.35], [0, -2.7], [0.65, -1.35], [0.45, -1.35], [0.95, -0.5]], DEEP, { sharp: true }); },
  tree_fruit: (p, q) => {
    const c = { apple: '#e8736a', orange: '#f0a04b', mango: '#f3bf4d' }[String(q.params?.fruit)] ?? RED;
    p.line([[0, 0], [0.05, -0.8]], { w: 1.5 }); p.round(0, -1.45, 0.95, 0.85, GREEN, { bumps: 6 });
    for (const [x, y] of [[-0.45, -1.3], [0.1, -1.8], [0.45, -1.2], [-0.05, -1.15]] as P2[]) p.dot(x, y, 0.17, c);
  },
  palm: p => {
    p.shape([[-0.14, 0], [0.02, -1.1], [0.38, -2.05], [0.55, -2.0], [0.28, -1], [0.16, 0]], WOOD, { w: 0.8 });
    for (const [x, y] of [[-0.75, -1.75], [-0.6, -2.55], [0.45, -3.0], [1.35, -2.5], [1.35, -1.7]] as P2[]) p.shape([[0.45, -2.0], [(x + 0.45) / 2 - 0.05, (y - 2.1) / 2 - 0.5], [x * 1.12, y + 0.05], [x * 1.05, y + 0.2], [(x + 0.45) / 2, (y - 2.1) / 2 + 0.32]], GREEN, { w: 0.8 });
    p.dot(0.35, -1.95, 0.13, INK, 0.8); p.dot(0.58, -1.9, 0.13, INK, 0.8);
  },
  bush: p => { p.round(0, -0.4, 0.65, 0.42, GREEN, { bumps: 5, w: 0.8 }); },
  bush_berry: p => { p.round(0, -0.4, 0.65, 0.42, GREEN, { bumps: 5, w: 0.8 }); for (const x of [-0.3, 0.05, 0.35]) p.dot(x, -0.42 + Math.abs(x) * 0.3, 0.1, '#8d6bb5'); },
  lighthouse: p => {
    p.shape([[-1.05, 0], [-0.72, -3.7], [0.72, -3.7], [1.05, 0]], CREAM, { sharp: true });
    for (const [a, b] of [[0.18, 0.4], [0.62, 0.84]] as P2[]) { const w = (t: number): number => 1.05 - 0.33 * t; p.shape([[-w(a), -3.7 * a], [-w(b), -3.7 * b], [w(b), -3.7 * b], [w(a), -3.7 * a]], RED, { sharp: true, w: 0.7 }); }
    p.box(-0.55, -4.6, 1.1, 0.9, '#ffe48f'); p.shape([[-0.85, -4.55], [0, -5.5], [0.85, -4.55]], RED, { sharp: true });
    for (const [x, y] of [[-1.3, -4.6], [-1.15, -4.05], [1.3, -4.6], [1.15, -4.05]] as P2[]) p.line([[x, y + (y > -4.3 ? 0.05 : 0)], [x * 1.65, y + (y > -4.3 ? 0.25 : -0.25)]], { w: 0.9, c: '#c98a2e' });
    p.shape([[-0.3, 0], [-0.3, -0.6], [0, -0.85], [0.3, -0.6], [0.3, 0]], WOOD, { w: 0.7 });
  },
  fountain_star: p => {
    p.shape([[-1.55, -0.45], [-1.2, 0.35], [1.2, 0.35], [1.55, -0.45]], LILAC); p.round(0, -0.5, 1.5, 0.42, SKY);
    p.line([[0, -0.55], [0, -1.5]], { w: 1.6 }); p.shape(star(0, -1.95, 0.62), GOLD, { sharp: true });
    for (const k of [-1, 1]) p.line([[k * 0.25, -1.4], [k * 0.7, -1.45], [k * 0.9, -0.7]], { c: '#5fa9b8', w: 0.9 });
  },
  library_books: p => house(p, 3.6, 1.9, CREAM, RED, () => {
    p.shape([[0, -0.55], [-0.5, -0.8], [-1.1, -0.7], [-1.1, -1.5], [-0.5, -1.6], [0, -1.35], [0.5, -1.6], [1.1, -1.5], [1.1, -0.7], [0.5, -0.8]], '#ffffff', { sharp: true }); p.line([[0, -1.35], [0, -0.55]], { w: 0.8 });
    for (const y of [-1.05, -1.28]) for (const k of [-1, 1]) p.line([[k * 0.25, y + 0.05], [k * 0.85, y - 0.06]], { w: 0.6, a: 0.7 });
  }),
  workshop_castor: p => house(p, 3.5, 1.9, WOOD, SKY, () => {
    p.line([[0.05, -0.25], [0.05, -1.2]], { w: 2.2, c: '#8a5e45' }); p.shape([[-0.55, -1.15], [-0.55, -1.6], [0.65, -1.6], [0.65, -1.15]], '#c9cfe0', { sharp: true });
  }),
  observatory: p => {
    p.box(-1.5, -1.5, 3, 1.5, LILAC); p.shape([[-1.55, -1.5], [-1.35, -2.6], [-0.5, -3.25], [0.5, -3.25], [1.35, -2.6], [1.55, -1.5]], '#8fa6d8');
    p.shape([[0.1, -2.7], [1.35, -3.9], [1.75, -3.5], [0.5, -2.3]], GOLD, { sharp: true }); p.shape(star(-0.55, -2.35, 0.32), '#fff3b8', { sharp: true, w: 0.6 });
    p.shape([[-0.35, 0], [-0.35, -0.7], [0, -0.95], [0.35, -0.7], [0.35, 0]], WOOD, { w: 0.7 });
  },
  nest_school: p => {
    p.shape([[-1.7, -0.1], [-1.75, -1.1], [-1.2, -1.75], [1.2, -1.75], [1.75, -1.1], [1.7, -0.1], [0.9, 0.12], [-0.9, 0.12]], WOOD);
    for (const y of [-0.45, -0.9, -1.35]) p.line([[-1.5, y], [-0.6, y + 0.12], [0.5, y - 0.05], [1.5, y + 0.08]], { w: 0.7, a: 0.75 });
    p.shape([[-1.35, -1.75], [-1, -2.6], [0, -3], [1, -2.6], [1.35, -1.75]], RED); p.line([[0, -3], [0, -3.9]]); p.shape([[0, -3.9], [0.85, -3.6], [0, -3.3]], GOLD, { sharp: true, w: 0.8 });
    p.shape([[-0.4, 0.1], [-0.4, -0.7], [0, -1], [0.4, -0.7], [0.4, 0.1]], CREAM, { w: 0.8 });
  },
  cafe_teapot: p => {
    p.shape([[1.35, -1.6], [2.0, -1.95], [2.35, -2.6], [1.95, -2.65], [1.65, -2.1], [1.1, -1.9]], PINK); // spout
    p.line([[-1.5, -2.3], [-2.25, -2.2], [-2.3, -1.2], [-1.5, -0.85]], { w: 1.7 });
    p.round(0, -1.45, 1.62, 1.42, PINK); p.round(0, -2.85, 0.75, 0.26, CREAM, { w: 0.8 }); p.dot(0, -3.2, 0.2);
    p.shape([[-0.42, -0.05], [-0.42, -0.85], [0, -1.15], [0.42, -0.85], [0.42, -0.05]], WOOD, { w: 0.8 });
    p.line([[-0.1, -3.7], [-0.35, -4.0], [0, -4.3], [-0.2, -4.65]], { w: 0.8, a: 0.6 });
  },
  casita: (p, q) => house(p, 2.7, 1.5, CREAM, String(q.params?.roof ?? '#f0988a')),
  boutique: p => house(p, 3.0, 1.75, '#f9d3dd', LILAC, () => p.shape([[-0.2, -1.5], [0.2, -1.5], [0.25, -1.05], [0.7, -0.2], [-0.7, -0.2], [-0.25, -1.05]], '#ee7fa2', { sharp: true })),
  market_stall: p => {
    p.box(-1.35, -0.85, 2.7, 0.85, WOOD); for (const x of [-1.3, 1.3]) p.line([[x, -0.85], [x, -2]]); awning(p, -1.6, -2.55, 3.2, 0.7, '#8fcf9b');
    for (const [x, c] of [[-0.8, '#e8736a'], [-0.35, '#f0a04b'], [0.15, '#f3cf55'], [0.6, '#8fcf9b'], [0.98, '#e8736a']] as [number, string][]) { p.dot(x, -1.0, 0.24, INK); p.dot(x, -1.0, 0.18, c); }
  },
  balloon: p => {
    for (const k of [-1, 1]) p.line([[k * 0.85, -1.9], [k * 0.42, -0.75]], { w: 0.8 });
    p.shape([[-0.5, -1.7], [-1.45, -2.9], [-1.3, -4.2], [0, -4.85], [1.3, -4.2], [1.45, -2.9], [0.5, -1.7]], RED);
    p.shape([[-0.18, -1.75], [-0.55, -3], [-0.45, -4.3], [0, -4.75], [0.45, -4.3], [0.55, -3], [0.18, -1.75]], CREAM, { w: 0.7 });
    p.box(-0.45, -0.8, 0.9, 0.75, WOOD);
  },
  quest_board: p => { for (const x of [-0.6, 0.6]) p.line([[x, 0], [x, -1]], { w: 1.4 }); p.box(-0.85, -1.75, 1.7, 1.05, WOOD); p.box(-0.6, -1.55, 0.45, 0.55, '#ffffff', { w: 0.6 }); p.box(0.1, -1.5, 0.45, 0.5, '#fff3a8', { w: 0.6 }); },
  signpost: p => { p.line([[0, 0], [0, -1.9]], { w: 1.6 }); p.shape([[-0.1, -1.8], [0.7, -1.8], [1.0, -1.55], [0.7, -1.3], [-0.1, -1.3]], WOOD, { sharp: true, w: 0.8 }); p.shape([[0.1, -1.15], [-0.7, -1.15], [-1.0, -0.9], [-0.7, -0.65], [0.1, -0.65]], CREAM, { sharp: true, w: 0.8 }); },
  mailbox: p => { p.line([[0, 0], [0, -0.7]], { w: 1.4 }); p.shape([[-0.45, -0.65], [-0.45, -1.15], [0, -1.35], [0.45, -1.15], [0.45, -0.65]], RED, { w: 0.8 }); },
  scarecrow_friend: p => {
    p.line([[0, 0], [0, -1.5]], { w: 1.4 }); p.line([[-0.85, -1.05], [0.85, -1.05]], { w: 1.4 });
    p.shape([[-0.5, -1.2], [0.5, -1.2], [0.55, -0.45], [-0.55, -0.45]], SKY, { sharp: true, w: 0.8 }); p.round(0, -1.6, 0.38, 0.36, '#f8dd9b', { w: 0.8 });
    p.shape([[-0.65, -1.85], [-0.28, -1.95], [0, -2.5], [0.28, -1.95], [0.65, -1.85]], GOLD, { w: 0.8, sharp: true }); p.dot(-0.12, -1.6, 0.06); p.dot(0.14, -1.6, 0.06);
  },
  garden_plot: p => { p.box(-0.62, -0.5, 1.24, 0.85, '#d2a076', { w: 0.6, a: 0.6 }); for (const x of [-0.3, 0.05, 0.38]) p.line([[x, 0.12], [x - 0.08, -0.28]], { c: '#5f9a5c', w: 1.1 }); },
  sandcastle: p => {
    p.shape([[-0.95, 0], [-0.85, -0.95], [-0.45, -0.95], [-0.42, -0.6], [0.42, -0.6], [0.45, -0.95], [0.85, -0.95], [0.95, 0]], '#f4d08a', { sharp: true }); p.shape([[-0.32, -0.6], [-0.28, -1.3], [0.28, -1.3], [0.32, -0.6]], '#f4d08a', { sharp: true, w: 0.8 });
    p.line([[0, -1.3], [0, -1.95]], { w: 0.8 }); p.shape([[0, -1.95], [0.5, -1.75], [0, -1.55]], RED, { sharp: true, w: 0.6 }); p.shape([[-0.2, 0], [-0.18, -0.3], [0, -0.42], [0.18, -0.3], [0.2, 0]], WOOD, { w: 0.6 });
  },
  beach_ball: p => { p.round(0, -0.55, 0.58, 0.56, CREAM); p.shape([[-0.1, -1.1], [-0.5, -0.8], [-0.5, -0.3], [-0.1, 0], [-0.25, -0.55]], RED, { w: 0.6 }); p.shape([[0.1, -1.1], [0.5, -0.8], [0.5, -0.3], [0.1, 0], [0.25, -0.55]], SKY, { w: 0.6 }); },
  parasol: (p, q) => {
    const c = q.params?.c0 ? '#f29ab8' : '#f6cf58';
    p.line([[0, 0], [0.12, -1.6]], { w: 1.3 });
    for (const [a, b, col] of [[-1.15, -0.4, c], [-0.4, 0.45, CREAM], [0.45, 1.2, c]] as [number, number, string][]) p.shape([[a, -1.15 - 0.12 * a], [(a + b) / 2, -1.02 - 0.12 * a], [b, -1.15 - 0.12 * b], [0.15 + (a + b) * 0.28, -1.9], [0.14, -2.05]], col, { w: 0.8 });
  },
  pier: () => undefined,
  rowboat: p => { p.shape([[-1, -0.45], [1, -0.45], [0.65, 0.1], [-0.65, 0.1]], WOOD, { sharp: true }); p.line([[-0.5, -0.45], [-0.95, 0.3]], { w: 0.9 }); },
  cinema_screen: p => { for (const x of [-1.5, 1.5]) p.line([[x, 0], [x, -2.5]], { w: 1.5 }); p.box(-1.5, -2.55, 3, 1.75, '#ffffff'); p.shape(star(0, -1.68, 0.55), GOLD, { sharp: true, w: 0.8 }); },
  cauldron_big: p => { p.round(0, -0.65, 0.95, 0.72, '#8d7bb0'); p.round(0, -1.15, 0.8, 0.22, '#9fdcb0', { w: 0.8 }); for (const [x, y, r] of [[-0.25, -1.65, 0.17], [0.2, -1.95, 0.13], [0.35, -1.5, 0.1]] as const) p.round(x, y, r, r, '#c9efce', { w: 0.6 }); },
  witch_hut: p => { p.box(-1.2, -1.35, 2.4, 1.35, WOOD); p.shape([[-1.75, -1.25], [-0.75, -2.1], [-0.35, -3.1], [0.5, -4.0], [0.95, -3.75], [0.45, -3.2], [0.85, -2.1], [1.75, -1.25]], '#a594d8', { sharp: true }); p.shape([[-0.35, 0], [-0.35, -0.65], [0, -0.92], [0.35, -0.65], [0.35, 0]], CREAM, { w: 0.7 }); p.shape(star(0.1, -2.1, 0.28), GOLD, { sharp: true, w: 0.6 }); },
  games_table: p => { p.line([[0, 0], [0, -0.6]], { w: 1.7 }); p.round(0, -0.75, 1.0, 0.32, WOOD); p.dot(-0.4, -0.85, 0.15, '#e8736a'); p.dot(0.05, -0.75, 0.15, '#4aa7b0'); p.dot(0.45, -0.85, 0.15, '#f0b13c'); },
  hide_base: p => { p.shape([[-0.6, 0], [-0.6, -1], [0, -1.55], [0.6, -1], [0.6, 0]], WOOD); p.shape([[0, -0.3], [-0.38, -0.7], [-0.3, -0.98], [0, -0.85], [0.3, -0.98], [0.38, -0.7]], PINK, { w: 0.6 }); },
  log: p => { p.shape([[-0.85, -0.05], [-0.85, -0.5], [0.75, -0.55], [0.8, -0.05]], WOOD); p.round(0.8, -0.3, 0.18, 0.26, CREAM, { w: 0.7 }); },
  stump: p => { p.box(-0.4, -0.45, 0.8, 0.45, WOOD, { w: 0.8 }); },
  mushrooms: p => { p.line([[0, 0], [0, -0.4]], { w: 1.6 }); p.shape([[-0.5, -0.35], [-0.3, -0.85], [0.3, -0.85], [0.5, -0.35]], RED, { w: 0.8 }); },
  rock_big: p => { p.shape([[-0.95, 0], [-0.85, -0.65], [-0.2, -1.1], [0.55, -0.9], [0.95, -0.35], [0.85, 0]], '#cfc6d8'); p.line([[-0.2, -0.75], [0.15, -0.45], [0.1, -0.2]], { w: 0.7, a: 0.6 }); },
  maps_table: p => { p.shape([[-0.42, 0], [-0.52, -0.4], [-0.42, -0.8], [0.42, -0.8], [0.52, -0.4], [0.42, 0]], WOOD, { w: 0.8 }); p.line([[-0.3, -0.8], [-0.3, -1.9]], { w: 0.9 }); p.shape([[-0.3, -1.9], [0.4, -1.65], [-0.3, -1.4]], RED, { sharp: true, w: 0.7 }); },
  race_globe: p => {
    p.line([[0, 0], [0, -0.6]], { w: 1.7 }); p.shape([[-0.6, 0.05], [-0.45, -0.22], [0.45, -0.22], [0.6, 0.05]], WOOD, { w: 0.8 }); p.round(0, -1.3, 0.78, 0.74, GREEN); p.shape([[-0.2, -2.0], [0.1, -1.3], [-0.12, -0.6], [0.24, -0.6], [0.44, -1.3], [0.16, -2.0]], CREAM, { w: 0.7 });
    for (const k of [-1, 1]) { p.line([[k * 0.85, -0.1], [k * 1.05, -1.75]], { w: 0.8 }); p.shape([[k * 1.05, -1.75], [k * 1.6, -1.55], [k * 1.0, -1.32]], RED, { sharp: true, w: 0.7 }); }
  },
  fishing_sign: p => { p.line([[0, 0], [0, -1.1]], { w: 1.3 }); p.shape([[-0.6, -1.4], [-0.1, -1.7], [0.4, -1.4], [0.7, -1.65], [0.7, -1.15], [0.4, -1.4], [-0.1, -1.1]], SKY, { w: 0.7, sharp: true }); },
  cafe_table: p => { p.line([[0, 0], [0, -1.1]]); p.shape([[-0.8, -1], [0, -1.6], [0.8, -1]], PINK, { w: 0.8, sharp: true }); },
};
/** Colour variants and the like share a drawing. */
KINDS.potion_table = KINDS.stump!;

function star(x: number, y: number, r: number): P2[] {
  return Array.from({ length: 10 }, (_, i): P2 => { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, k = i % 2 ? r * 0.48 : r; return [x + Math.cos(a) * k, y + Math.sin(a) * k]; });
}

export const hasSketch = (model: string): boolean => model in KINDS;
export function sketch(p: Pen, q: PropPlacement): void { KINDS[q.model]?.(p, q); }
