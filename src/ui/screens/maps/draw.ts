/**
 * The treasure map: Isla Shimu drawn by hand on old paper, from the island's own data (its coast,
 * pond, paths, plazas, pier and things: src/data/islands/shimu.ts), so it is always true. North is up.
 * It is drawn once, to a canvas; nothing of it runs while the player walks about.
 */
import { CONFIG } from '../../../core/config';
import type { MapClue, Spot2 } from '../../../core/maps';
import { createRng } from '../../../core/util/rng';
import type { IslandDef } from '../../../data/islandDef';
import { SHIMU } from '../../../data/islands/shimu';
import { mapPlace } from '../../../data/maps';
import { INK, Pen, type P2 } from './ink';
import { hasSketch, sketch } from './sketches';

/** What the paper shows of the world: its middle, and half its side (world units). */
export const VIEW = { x: 0, z: 0, half: 33.5 };
/** A point of the island as a part (0–1) of the paper. */
export const onPaper = (p: Spot2): { u: number; v: number } => ({ u: (p.x - VIEW.x) / (VIEW.half * 2) + 0.5, v: (p.z - VIEW.z) / (VIEW.half * 2) + 0.5 });
export const fromPaper = (u: number, v: number): Spot2 => ({ x: VIEW.x + (u - 0.5) * VIEW.half * 2, z: VIEW.z + (v - 0.5) * VIEW.half * 2 });

export interface MapDrawing {
  clue: MapClue;
  at: Spot2;
  flag?: Spot2;
  /** The lots of the casitas, by prop id: the colour of the roof, or null while nobody lives there. */
  lots?: Record<string, string | null>;
  /** Mark the treasure (levels with an X, and any map once it is solved). */
  x: boolean;
  /** Pixels of the canvas to one of the screen: letters stay readable on a small one. */
  dpr: number;
}

/** How far inside the coast a point is (as the island's ground is made: discs that melt together). */
function inland(def: IslandDef, x: number, z: number): number {
  let f = -1e9;
  for (const b of def.land) { const d = b.r - Math.hypot(x - b.x, z - b.z), h = Math.max(4 - Math.abs(f - d), 0) / 4; f = Math.max(f, d) + h * h; }
  return f;
}
/** The line where a point is `level` inside the coast, walking round the island. */
function coast(def: IslandDef, level: number): P2[] {
  return Array.from({ length: 150 }, (_, i): P2 => {
    const a = (i / 150) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
    let r = 44;
    while (r > 4 && inland(def, dx * r, dz * r) < level) r -= 0.15;
    return [dx * r, dz * r];
  });
}

export function drawMap(canvas: HTMLCanvasElement, size: number, m: MapDrawing): void {
  const c = canvas.getContext('2d');
  if (!c) return;
  canvas.width = canvas.height = size;
  const def = SHIMU, rng = createRng(11), S = size / (VIEW.half * 2), W = Math.max(1.1, size / 560);
  const X = (x: number): number => (x - VIEW.x + VIEW.half) * S, Z = (z: number): number => (z - VIEW.z + VIEW.half) * S;
  const pen = new Pen(c, rng, W), j = (n: number): number => (rng.next() * 2 - 1) * n;
  const smooth = (pts: readonly P2[], shake = 0): void => {
    const q = pts.map(([x, z]): P2 => [X(x + j(shake)), Z(z + j(shake))]), n = q.length;
    c.beginPath(); c.moveTo((q[n - 1]![0] + q[0]![0]) / 2, (q[n - 1]![1] + q[0]![1]) / 2);
    for (let i = 0; i < n; i++) { const a = q[i]!, b = q[(i + 1) % n]!; c.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
    c.closePath();
  };
  const wash = (x: number, z: number, r: number, col: string, a: number): void => {
    const g = c.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), r * S);
    g.addColorStop(0, col); g.addColorStop(0.7, col); g.addColorStop(1, `${col}00`);
    c.globalAlpha = a; c.fillStyle = g; c.beginPath(); c.arc(X(x), Z(z), r * S, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
  };

  paper(c, size, rng);

  // ── the sea: two washes that hug the coast and dry unevenly ──
  const shore = coast(def, 0), h = VIEW.half - 1.7;
  c.save(); c.beginPath(); c.rect(X(-h), Z(-h), h * 2 * S, h * 2 * S); c.clip();
  for (const [out, a, col] of [[-6.4, 0.26, '#8fd0d2'], [-4.2, 0.3, '#7cc6cc'], [-2.1, 0.34, '#66b9c4']] as const) { smooth(coast(def, out), 0.16); c.globalAlpha = a; c.fillStyle = col; c.fill(); c.globalAlpha = 1; }
  for (let i = 0; i < 46; i++) { const a = rng.next() * 7, r = 30 + rng.next() * 9; wash(Math.cos(a) * r, Math.sin(a) * r, 1.5 + rng.next() * 3, '#9fd8d6', 0.13); }
  // little waves, where there is room for one
  for (let i = 0, k = 0; k < 40 && i < 900; i++) {
    const x = j(31), z = j(31), f = inland(def, x, z);
    if (f > -2.6 || (Math.abs(x) < 3.4 && z > 20) || (x > 21 && z < -21) || (x < -17 && z > 25.5)) continue;
    if (k++ % 1) continue;
    pen.at(X(x), Z(z), S).line([[-0.9, 0], [-0.5, -0.38], [0, 0], [0.45, -0.36], [0.9, 0]], { w: 0.85, c: '#3f8794', a: 0.55 });
  }
  c.restore();

  // ── the land: sand all over, green inside, both a little blotchy ──
  smooth(shore); c.fillStyle = '#f7dfa4'; c.fill();
  c.save(); smooth(shore); c.clip();
  smooth(coast(def, 2.7), 0.12); c.fillStyle = '#c7dc9c'; c.globalAlpha = 0.95; c.fill(); c.globalAlpha = 1;
  for (const b of def.beachZones ?? []) wash(b.x, b.z, b.r * 0.98, '#f7dfa4', 0.95);
  for (let i = 0; i < 70; i++) { const x = j(27), z = -4 + j(23); if (inland(def, x, z) > 4 && !(z > 12)) wash(x, z, 1.2 + rng.next() * 2.4, rng.next() < 0.5 ? '#aecf86' : '#dbe8b4', 0.24); }
  for (let i = 0; i < 26; i++) wash(j(18), 18 + j(6), 1 + rng.next() * 2, rng.next() < 0.5 ? '#efcd85' : '#fdeec4', 0.3);
  // hills as short strokes of the pen on their south side
  for (const q of def.hills ?? []) for (let i = 0; i < 9; i++) { const a = 0.35 + (i / 8) * 2.45, r = q.r * 0.96; pen.at(X(q.x + Math.cos(a) * r), Z(q.z + Math.sin(a) * r * 0.86), S).line([[0, 0], [-Math.cos(a) * 0.95, -Math.sin(a) * 0.85]], { w: 0.75, a: 0.42 }); }
  c.restore();

  // ── the coast: a firm line, and a thin one that follows it on the water side ──
  for (const [pts, w, a, shake] of [[shore, 1.75, 0.95, 0.07], [coast(def, -0.85), 0.8, 0.5, 0.12]] as const) { smooth(pts, shake); c.strokeStyle = INK; c.lineWidth = W * w; c.globalAlpha = a; c.stroke(); c.globalAlpha = 1; }

  // ── pond, plazas, pier, and the ways as dots ──
  for (const p of def.ponds ?? []) { pen.at(X(p.x), Z(p.z), S).round(0, 0, p.r, p.r * 0.92, '#8fd0d6'); for (const [x, y] of [[-1, -0.5], [0.6, 0.4], [-0.5, 1.2]] as P2[]) pen.line([[x - 0.55, y], [x, y - 0.25], [x + 0.55, y]], { w: 0.75, c: '#3f8794', a: 0.7 }); }
  for (const p of def.pads ?? []) {
    pen.at(X(p.x), Z(p.z), S).round(0, 0, p.r, p.r * 0.96, p.kind === 'wood' ? '#e3b988' : '#f6e3c4', { w: 0.9, a: 0.8 });
    if (p.kind === 'wood') for (let i = -2; i <= 2; i++) pen.line([[-Math.sqrt(p.r ** 2 - i * i) * 0.95, i], [Math.sqrt(p.r ** 2 - i * i) * 0.95, i + 0.05]], { w: 0.6, a: 0.45 });
    else pen.round(0, 0, p.r * 0.7, p.r * 0.67, null, { w: 0.65 });
  }
  for (const p of def.paths) if (p.kind !== 'plank') dots(p.pts, p.kind === 'stone' ? 0.95 : 1.15, p.kind === 'stone' ? 0.17 : 0.23);
  const planks = (x: number, z0: number, z1: number, w: number): void => { pen.at(X(x), 0, 1); const y0 = Z(z0), y1 = Z(z1), q = (w / 2) * S; pen.shape([[-q, y0], [q, y0], [q, y1], [-q, y1]], '#dcae7c', { sharp: true }); for (let y = y0 + 0.75 * S; y < y1 - 2; y += 0.95 * S) pen.line([[-q, y], [q, y + j(1)]], { w: 0.65, a: 0.6 }); };
  for (const p of def.paths) if (p.kind === 'plank') planks(0, p.pts[0]![1], 22.8, p.w * 0.85);
  for (const d of def.decks ?? []) planks(d.x, d.z - d.d / 2, d.z + d.d / 2, d.w * 1.15);
  function dots(pts: readonly P2[], step: number, r: number): void {
    let left = step * 0.5;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i]!, [bx, bz] = pts[i + 1]!, d = Math.hypot(bx - ax, bz - az);
      for (; left < d; left += step) {
        const x = ax + ((bx - ax) * left) / d + j(0.08), z = az + ((bz - az) * left) / d + j(0.08);
        if ((def.pads ?? []).some(p => Math.hypot(p.x - x, p.z - z) < p.r)) continue;
        pen.at(X(x), Z(z), S).dot(0, 0, r, '#9a6238', 0.85);
      }
      left -= d;
    }
  }

  // ── the things, from the far ones to the near ones ──
  const K = S * 1.14;
  // (a square of the grid is read through them, and a small thing beside the X would hide it)
  for (const q of [...def.props].filter(p => hasSketch(p.model) && m.lots?.[p.id ?? ''] !== null).sort((a, b) => a.z - b.z)) sketch(pen.at(X(q.x), Z(q.z + 0.3), K * (q.s ?? 1)), m.lots?.[q.id ?? ''] ? { ...q, params: { roof: m.lots[q.id!]! } } : q);

  if (m.clue.kind === 'grid') grid(c, pen, X, Z, S, Math.max(17 * m.dpr, S * 2.5));
  const least = 17 * m.dpr, squares = m.clue.kind === 'grid';
  rose(c, pen, X(squares ? 25.2 : 26), Z(squares ? -23.4 : -25.6), S * (squares ? 0.62 : 1), Math.max(least, S * 2.3));
  if (!squares) scale(c, pen, X(-25), Z(28.4), S, Math.max(least, S * 2));
  friends(pen, X, Z, S);
  if (m.flag && m.clue.kind === 'steps' && !m.clue.place) flag(pen.at(X(m.flag.x), Z(m.flag.z), S * 1.5));
  if (m.x) cross(c, X(m.at.x), Z(m.at.z), S, W);
}

/** A ring of coral pencil round the places a clue names (the simpler way of saying it). */
export function ringPlaces(canvas: HTMLCanvasElement, clue: MapClue): void {
  const c = canvas.getContext('2d'), S = canvas.width / (VIEW.half * 2);
  const ids = clue.kind === 'near' ? [clue.place] : clue.kind === 'between' ? [clue.a, clue.b] : clue.kind === 'steps' && clue.place ? [clue.place] : [];
  if (!c) return;
  for (const id of ids) {
    const p = onPaper(mapPlace(id)), x = p.u * canvas.width, y = p.v * canvas.width - 1.3 * S;
    c.strokeStyle = '#e0574a'; c.lineWidth = Math.max(2, S * 0.3); c.lineCap = 'round'; c.globalAlpha = 0.85;
    c.beginPath(); c.ellipse(x, y, 3.3 * S, 3 * S, -0.2, 0.3, Math.PI * 2 + 0.75); c.stroke(); c.globalAlpha = 1;
  }
}

// ───────────────────────────── paper ─────────────────────────────

function paper(c: CanvasRenderingContext2D, size: number, rng: ReturnType<typeof createRng>): void {
  const j = (n: number): number => (rng.next() * 2 - 1) * n, e = size * 0.012, n = 26;
  // an edge torn by hand, with two bitten corners
  const pts: P2[] = [];
  for (let s = 0; s < 4; s++) for (let i = 0; i < n; i++) {
    const t = i / n, a = e * 0.9 + rng.next() * e * 0.75 + (i === 0 ? e * 1.1 : 0);
    pts.push(s === 0 ? [t * size + (i === 0 ? e : 0), a] : s === 1 ? [size - a, t * size + (i === 0 ? e : 0)] : s === 2 ? [size - t * size - (i === 0 ? e : 0), size - a] : [a, size - t * size - (i === 0 ? e : 0)]);
  }
  const edge = (): void => { c.beginPath(); c.moveTo(...pts[0]!); for (let i = 1; i < pts.length; i++) c.lineTo(...pts[i]!); c.closePath(); };
  c.clearRect(0, 0, size, size);
  edge();
  const g = c.createRadialGradient(size * 0.47, size * 0.44, size * 0.1, size / 2, size / 2, size * 0.74);
  g.addColorStop(0, '#fdf1cf'); g.addColorStop(0.62, '#f8e4b5'); g.addColorStop(0.88, '#eecf94'); g.addColorStop(1, '#dcb272');
  c.fillStyle = g; c.fill();
  c.save(); c.clip();
  // stains of tea, fibres, and the folds it has been carried in
  for (let i = 0; i < 24; i++) { const x = rng.next() * size, y = rng.next() * size, r = size * (0.02 + rng.next() * 0.08), q = c.createRadialGradient(x, y, 0, x, y, r); const col = rng.next() < 0.6 ? '214,164,96' : '255,248,222'; q.addColorStop(0, `rgba(${col},0.13)`); q.addColorStop(0.8, `rgba(${col},0.09)`); q.addColorStop(1, `rgba(${col},0)`); c.fillStyle = q; c.fillRect(x - r, y - r, r * 2, r * 2); }
  c.lineWidth = Math.max(0.6, size / 1100);
  for (let i = 0; i < 240; i++) { const x = rng.next() * size, y = rng.next() * size, a = rng.next() * 3, l = size * 0.006 * (1 + rng.next()); c.strokeStyle = rng.next() < 0.5 ? 'rgba(160,110,55,0.13)' : 'rgba(255,255,240,0.3)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
  for (const t of [1 / 3, 2 / 3]) for (const flip of [false, true]) {
    const k = size * 0.012, line = (d: number, col: string): void => { c.strokeStyle = col; c.lineWidth = k * 0.55; c.beginPath(); for (let i = 0; i <= 12; i++) { const u = (i / 12) * size, v = t * size + d + Math.sin(i * 1.7 + t * 9) * k * 0.12; if (i) c.lineTo(flip ? v : u, flip ? u : v); else c.moveTo(flip ? v : u, flip ? u : v); } c.stroke(); };
    line(-k * 0.3, 'rgba(150,100,45,0.10)'); line(k * 0.28, 'rgba(255,252,232,0.42)');
  }
  // a corner that has been folded down
  const f = size * 0.075;
  c.fillStyle = 'rgba(120,75,30,0.16)'; c.beginPath(); c.moveTo(0, size - f * 1.12); c.quadraticCurveTo(f * 1.15, size - f * 1.2, f * 1.12, size); c.closePath(); c.fill();
  c.restore();
  c.save(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.moveTo(0, size - f); c.lineTo(f, size); c.lineTo(0, size); c.closePath(); c.fill(); c.restore();
  const q = c.createLinearGradient(f * 0.4, size - f * 0.4, f, size - f); q.addColorStop(0, '#e7c48a'); q.addColorStop(1, '#fbeac0');
  c.fillStyle = q; c.beginPath(); c.moveTo(e * 0.6, size - f - e * 0.4); c.quadraticCurveTo(f * 0.8, size - f * 1.05, f * 0.92, size - f * 0.92); c.quadraticCurveTo(f * 1.0, size - f * 0.6, f + e * 0.3, size - e * 0.6); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(120,75,35,0.55)'; c.lineWidth = Math.max(1, size / 800); c.stroke();
  // the rim, and three ink blots
  edge(); c.save(); c.clip(); c.strokeStyle = 'rgba(165,110,50,0.35)'; c.lineWidth = e * 1.2; edge(); c.stroke(); c.restore();
  for (const [x, y, r] of [[0.905, 0.86, 0.0085], [0.925, 0.878, 0.004], [0.887, 0.884, 0.003], [0.075, 0.33, 0.006], [0.088, 0.343, 0.0028], [0.42, 0.965, 0.0045]] as const) { c.fillStyle = 'rgba(74,50,36,0.72)'; c.beginPath(); c.ellipse(x * size, y * size, r * size, r * size * 0.86, j(1), 0, 7); c.fill(); }
}

// ───────────────────────────── what a map has on it ─────────────────────────────

const LETTER = (c: CanvasRenderingContext2D, px: number): void => { c.font = `700 ${Math.round(px)}px "DynaPuff Variable", "DynaPuff", ui-rounded, system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; };
/** A letter written with ink on a pale halo, so it reads over anything. */
function letter(c: CanvasRenderingContext2D, t: string, x: number, y: number, px: number, col = INK): void {
  LETTER(c, px); c.lineJoin = 'round'; c.strokeStyle = '#fdf1cf'; c.lineWidth = px * 0.26; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y);
}

function rose(c: CanvasRenderingContext2D, pen: Pen, x: number, y: number, S: number, px: number): void {
  pen.at(x, y, S);
  pen.round(0, 0, 3.15, 3.15, '#fdf3d4', { w: 0.9, a: 0.9 });
  const ray = (a: number, r: number, k: number, dark: string, pale: string): void => {
    const t: P2 = [Math.sin(a) * r, -Math.cos(a) * r], l = (s: number): P2 => [Math.sin(a + s * 0.78) * k, -Math.cos(a + s * 0.78) * k];
    pen.shape([[0, 0], l(-1), t], pale, { sharp: true, w: 0.7 }); pen.shape([[0, 0], l(1), t], dark, { sharp: true, w: 0.7 });
  };
  for (let i = 0; i < 4; i++) ray(Math.PI / 4 + (i * Math.PI) / 2, 2.0, 0.6, '#c9b98f', '#f3e6bf');
  for (let i = 0; i < 4; i++) ray((i * Math.PI) / 2, 2.85, 0.8, i ? '#5aa7ac' : '#df6656', '#fff6dc');
  const d = 3.1 * S + px * 0.42;
  for (const [t, dx, dy] of [['N', 0, -1], ['S', 0, 1], ['E', 1, 0], ['O', -1, 0]] as const) letter(c, t, x + dx * d, y + dy * d + px * 0.06, px, t === 'N' ? '#c9483a' : INK);
}

/** Five steps, one after another, as long as five steps of the island. */
function scale(c: CanvasRenderingContext2D, pen: Pen, x: number, y: number, S: number, px: number): void {
  const s = CONFIG.maps.step;
  pen.at(x, y, S);
  for (let i = 0; i < 5; i++) pen.box(i * s, -0.32, s, 0.64, i % 2 ? '#fff6dc' : '#df8a5f', { w: 0.8 });
  letter(c, '5 pasos', x + 2.5 * S, y - 0.75 * S - px * 0.5, px);
}

/** Somebody lives in this sea: a whale with a smile, and the wind. */
function friends(pen: Pen, X: (x: number) => number, Z: (z: number) => number, S: number): void {
  pen.at(X(26.4), Z(25.4), S);
  pen.shape([[-3.1, 0.35], [-2.7, -1], [-1, -1.75], [0.9, -1.25], [2.2, -0.35], [2.6, -1.3], [3.6, -1.75], [3.1, -0.6], [3.7, 0.1], [2.4, 0.3], [1, 0.6], [-1.4, 0.75]], '#8fbfd6');
  pen.line([[-3.0, 0.1], [-2.2, 0.42], [-1.5, 0.15]], { w: 0.9 }); pen.dot(-1.9, -0.55, 0.17); pen.dot(-1.35, -0.1, 0.24, '#f3a0a4', 0.75);
  pen.line([[-1.2, -1.8], [-1.3, -2.7], [-2, -3.0]], { w: 0.9, c: '#3f8794' }); pen.line([[-1.15, -1.8], [-1.0, -2.75], [-0.3, -3.05]], { w: 0.9, c: '#3f8794' });
  for (const x of [-2.6, 0, 2.4]) pen.line([[x - 0.8, 1.25], [x - 0.3, 0.95], [x + 0.2, 1.25], [x + 0.7, 0.98]], { w: 0.8, c: '#3f8794', a: 0.7 });
  pen.at(X(-24), Z(-26.6), S);
  pen.shape([[-3, 0.5], [-3.2, -0.5], [-2.2, -1.1], [-1.4, -2], [0, -1.9], [0.7, -1.2], [1.8, -1.2], [2.1, -0.2], [1.6, 0.5], [0, 0.65], [-1.6, 0.6]], '#fffaf0', { a: 0.9 });
  pen.line([[-0.3, -0.75], [0, -0.6], [0.3, -0.75]], { w: 0.9 }); pen.line([[0.85, -0.75], [1.12, -0.6], [1.4, -0.75]], { w: 0.9 }); pen.dot(0.6, -0.15, 0.16, INK, 0.9); pen.dot(-0.35, -0.2, 0.24, '#f3a0a4', 0.75);
  for (const [y, l] of [[0.15, 3.6], [0.75, 2.6], [1.35, 3.2]] as const) pen.line([[2.6, y], [2.6 + l * 0.5, y - 0.25], [2.6 + l, y + 0.2], [2.6 + l * 0.92, y + 0.75], [2.6 + l * 0.72, y + 0.45]], { w: 0.8, a: 0.55 });
}

function flag(pen: Pen): void {
  const f: P2[] = [[0, -2.6], [1.75, -2.0], [0, -1.35]];
  // a pale halo first: it may stand on a deck, or in front of a house
  for (const l of [[[0, 0.05], [0, -2.7]], [...f, f[0]!]] as P2[][]) pen.line(l, { w: 6, c: '#fdf1cf', sharp: true, a: 1 });
  pen.line([[0, 0], [0, -2.6]], { w: 1.8 }); pen.shape(f, '#ec5b4d', { sharp: true, w: 1.2, a: 1 }); pen.dot(0, -2.7, 0.2, '#c98a2e');
}

/** The X: two strokes of a fat brush. */
function cross(c: CanvasRenderingContext2D, x: number, y: number, S: number, W: number): void {
  const r = Math.max(1.25 * S, 9);
  c.lineCap = 'round';
  for (const [w, col] of [[r * 0.72, '#fdf1cf'], [r * 0.42, '#d93f36']] as const) {
    c.strokeStyle = col; c.lineWidth = w;
    c.beginPath(); c.moveTo(x - r, y - r * 0.85); c.quadraticCurveTo(x - r * 0.1, y - r * 0.05, x + r, y + r * 0.95); c.moveTo(x + r * 0.95, y - r); c.quadraticCurveTo(x + r * 0.05, y - r * 0.05, x - r * 0.95, y + r * 0.85); c.stroke();
  }
  c.strokeStyle = 'rgba(255,190,170,0.75)'; c.lineWidth = W; c.beginPath(); c.moveTo(x - r * 0.85, y - r * 0.85); c.lineTo(x - r * 0.2, y - r * 0.25); c.stroke();
}

/** Six by six squares, the letters on top and the numbers down the side. */
function grid(c: CanvasRenderingContext2D, pen: Pen, X: (x: number) => number, Z: (z: number) => number, S: number, px: number): void {
  const { side, cell } = CONFIG.maps.grid, h = (side * cell) / 2;
  pen.at(0, 0, 1);
  for (let i = 0; i <= side; i++) {
    const p = i * cell - h, end = i === 0 || i === side;
    for (const v of [true, false]) pen.line(Array.from({ length: 7 }, (_, k): P2 => { const q = (k / 6) * h * 2 - h; return v ? [X(p) + pen.j(S * 0.08), Z(q)] : [X(q), Z(p) + pen.j(S * 0.08)]; }), { w: end ? 1.4 : 1.15, c: '#b5483c', a: end ? 0.75 : 0.62 });
  }
  for (let i = 0; i < side; i++) {
    const p = (i + 0.5) * cell - h;
    letter(c, 'ABCDEF'[i]!, X(p), Z(-h) + px * 0.1, px, '#a83a30'); letter(c, String(i + 1), X(-h) + px * 0.12, Z(p), px, '#a83a30');
  }
}
