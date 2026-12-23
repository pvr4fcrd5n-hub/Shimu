/**
 * How each frame of the Modo foto is drawn (which ones there are: src/data/photo.ts). A frame is paper round the
 * photo, with the game's own 3D things on it: everything is drawn in a square of 1000 × 1000 units, so the button's
 * little picture and the photo that is kept come from the same lines.
 */
import { artNow, type ArtKey } from './art';
import { DISPLAY, TEXT } from './words';

type C = CanvasRenderingContext2D;
/** What a frame can write: where and when the photo was taken. */
export interface Caption { place: string; date: string }

const U = 1000, TAU = Math.PI * 2;

// ───────────── tools ─────────────

/** The same "random" numbers every time: a frame never changes between the preview and the photo. */
function dice(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function box(c: C, x: number, y: number, w: number, h: number, r: number | [number, number, number, number]): void {
  const [a, b, d, e] = typeof r === 'number' ? [r, r, r, r] : r;
  c.moveTo(x + a, y); c.lineTo(x + w - b, y); c.arcTo(x + w, y, x + w, y + b, b); c.lineTo(x + w, y + h - d); c.arcTo(x + w, y + h, x + w - d, y + h, d);
  c.lineTo(x + e, y + h); c.arcTo(x, y + h, x, y + h - e, e); c.lineTo(x, y + a); c.arcTo(x, y, x + a, y, a); c.closePath();
}

type Paint = string | CanvasGradient | CanvasPattern;
interface Hole { x: number; y: number; w: number; h: number; r: number | [number, number, number, number] }
const hole = (l: number, t: number, r: number, b: number, round: Hole['r']): Hole => ({ x: l, y: t, w: U - l - r, h: U - t - b, r: round });

/** Paper with a window, and the soft shade of its thickness on the photo. */
function paper(c: C, o: Hole, fill: Paint, shade = 'rgba(70,45,110,.34)'): void {
  c.save();
  c.beginPath(); box(c, o.x, o.y, o.w, o.h, o.r); c.clip();
  c.shadowColor = shade; c.shadowBlur = c.getTransform().a * 26; c.shadowOffsetY = c.getTransform().a * 7;
  c.fillStyle = '#fff'; c.beginPath(); c.rect(-90, -90, U + 180, U + 180); box(c, o.x, o.y, o.w, o.h, o.r); c.fill('evenodd');
  c.restore();
  c.save();
  c.fillStyle = fill; c.beginPath(); c.rect(-2, -2, U + 4, U + 4); box(c, o.x, o.y, o.w, o.h, o.r); c.fill('evenodd');
  c.restore();
}
/** A line along the window, `d` units outside of it (negative = on the photo). */
function rim(c: C, o: Hole, d: number, width: number, color: Paint, dash?: number[]): void {
  c.save(); c.beginPath();
  const r = typeof o.r === 'number' ? o.r + d : (o.r.map(v => v + d) as [number, number, number, number]);
  box(c, o.x - d, o.y - d, o.w + d * 2, o.h + d * 2, r);
  c.lineWidth = width; c.strokeStyle = color; c.lineCap = 'round'; if (dash) c.setLineDash(dash); c.stroke(); c.restore();
}
/** Draws only on the paper, never on the photo. */
function onPaper(c: C, o: Hole, draw: () => void): void {
  c.save(); c.beginPath(); c.rect(-2, -2, U + 4, U + 4); box(c, o.x, o.y, o.w, o.h, o.r); c.clip('evenodd'); draw(); c.restore();
}
function sky(c: C, stops: [number, string][], x0 = 0, y0 = 0, x1 = 0, y1 = U): CanvasGradient {
  const g = c.createLinearGradient(x0, y0, x1, y1); for (const [at, color] of stops) g.addColorStop(at, color); return g;
}
function cast(c: C, blur = 16, down = 7, color = 'rgba(70,45,110,.36)'): void { const k = c.getTransform().a; c.shadowColor = color; c.shadowBlur = blur * k; c.shadowOffsetY = down * k; }

/** One of the game's things, `w` units wide, standing or turned (rad). Nothing when it is not loaded yet. */
function put(c: C, key: ArtKey, x: number, y: number, w: number, turn = 0, o: { flip?: boolean; tall?: boolean; flat?: boolean } = {}): void {
  const a = artNow(key, false); if (!a) return;
  const k = w / (o.tall ? a.height : a.width);
  c.save(); c.translate(x, y); c.rotate(turn); if (o.flip) c.scale(-1, 1); if (!o.flat) cast(c);
  c.drawImage(a, (-a.width * k) / 2, (-a.height * k) / 2, a.width * k, a.height * k); c.restore();
}

function star(c: C, x: number, y: number, r: number, color: Paint, turn = 0, points = 5, inner = 0.5): void {
  c.beginPath();
  for (let i = 0; i < points * 2; i++) { const a = turn - Math.PI / 2 + (i / (points * 2)) * TAU, k = i % 2 ? r * inner : r; if (i) c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); else c.moveTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
  c.closePath(); c.fillStyle = color; c.strokeStyle = color; c.lineJoin = 'round'; c.lineWidth = r * 0.24; c.stroke(); c.fill();
}
/** A four-pointed twinkle. */
function twinkle(c: C, x: number, y: number, r: number, color: Paint): void {
  c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x + r * 0.12, y - r * 0.12, x + r, y); c.quadraticCurveTo(x + r * 0.12, y + r * 0.12, x, y + r); c.quadraticCurveTo(x - r * 0.12, y + r * 0.12, x - r, y); c.quadraticCurveTo(x - r * 0.12, y - r * 0.12, x, y - r);
  c.fillStyle = color; c.fill();
}
function heart(c: C, x: number, y: number, s: number, color: Paint, turn = 0): void {
  c.save(); c.translate(x, y); c.rotate(turn); c.scale(s, s); c.beginPath(); c.moveTo(0, 0.42);
  c.bezierCurveTo(-0.62, 0.02, -0.52, -0.46, -0.2, -0.44); c.bezierCurveTo(-0.08, -0.43, 0, -0.32, 0, -0.24); c.bezierCurveTo(0, -0.32, 0.08, -0.43, 0.2, -0.44); c.bezierCurveTo(0.52, -0.46, 0.62, 0.02, 0, 0.42);
  c.closePath(); c.fillStyle = color; c.fill(); c.restore();
}
/** A leaf of cut paper with its fold, growing from (x, y) in the direction `turn`. */
function leaf(c: C, x: number, y: number, len: number, wide: number, turn: number, dark: string, light: string): void {
  c.save(); c.translate(x, y); c.rotate(turn); cast(c, 9, 4, 'rgba(50,60,60,.3)');
  c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(len * 0.25, -wide, len * 0.75, -wide * 0.8, len, 0); c.bezierCurveTo(len * 0.75, wide * 0.8, len * 0.25, wide, 0, 0); c.closePath(); c.fillStyle = dark; c.fill();
  c.shadowColor = 'transparent';
  c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(len * 0.25, -wide, len * 0.75, -wide * 0.8, len, 0); c.quadraticCurveTo(len * 0.5, wide * 0.1, 0, 0); c.closePath(); c.fillStyle = light; c.fill();
  c.restore();
}
function paw(c: C, x: number, y: number, s: number, turn: number, color: string): void {
  c.save(); c.translate(x, y); c.rotate(turn); c.scale(s, s); c.fillStyle = color;
  c.beginPath(); c.ellipse(0, 0.2, 0.34, 0.27, 0, 0, TAU); c.fill();
  for (const [px, py, r] of [[-0.4, -0.1, 0.13], [-0.16, -0.32, 0.145], [0.16, -0.32, 0.145], [0.4, -0.1, 0.13]] as const) { c.beginPath(); c.ellipse(px, py, r, r * 1.25, px * 0.6, 0, TAU); c.fill(); }
  c.restore();
}
/** Points along the edge of the photo, `d` units from the outside, about `gap` units apart, with the direction towards the middle. */
function around(d: number, gap: number): { x: number; y: number; in: number }[] {
  const out: { x: number; y: number; in: number }[] = [], side = U - d * 2, n = Math.max(2, Math.round(side / gap));
  for (let e = 0; e < 4; e++) for (let i = 0; i < n; i++) {
    const t = d + (side * i) / n, [x, y] = e === 0 ? [t, d] : e === 1 ? [U - d, t] : e === 2 ? [U - t, U - d] : [d, U - t];
    out.push({ x, y, in: Math.PI / 2 + (e * Math.PI) / 2 });
  }
  return out;
}
function words(c: C, text: string, x: number, y: number, size: number, color: string, most: number, font = DISPLAY, weight = 700, align: CanvasTextAlign = 'left'): void {
  c.save(); c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = color;
  let s = size; c.font = `${weight} ${s}px ${font}`;
  const w = c.measureText(text).width; if (w > most) { s *= most / w; c.font = `${weight} ${s}px ${font}`; }
  c.fillText(text, x, y); c.restore();
}

// ───────────── the frames ─────────────

type Draw = (c: C, say: Caption) => void;
/** `art`: the things it needs loaded before it is drawn. */
interface FrameArt { art: ArtKey[]; draw: Draw }

const postal: FrameArt = {
  art: ['m:lighthouse'],
  draw(c, say) {
    const o = hole(52, 52, 52, 188, 16);
    paper(c, o, sky(c, [[0, '#FFFDF6'], [1, '#FFF1DC']]));
    // the striped edge of a letter that travels
    c.save(); c.beginPath(); c.rect(0, 0, U, U); c.rect(26, 26, U - 52, U - 52); c.clip('evenodd');
    for (let i = -20; i < 44; i++) { c.fillStyle = ['#FF9DB5', '#FFFDF6', '#8CCBF2', '#FFFDF6'][((i % 4) + 4) % 4]!; c.beginPath(); c.moveTo(i * 50, 0); c.lineTo(i * 50 + 50, 0); c.lineTo(i * 50 + 50 - 400, U); c.lineTo(i * 50 - 400, U); c.fill(); }
    c.restore();
    words(c, say.place, 66, 872, 62, '#5B4B8A', 610);
    words(c, say.date, 68, 934, 36, '#8D7FB2', 610, TEXT, 400);
    // the stamp, and the mark that says it travelled
    c.save(); c.translate(842, 886); c.rotate(0.09); cast(c, 10, 4);
    c.fillStyle = '#fff'; c.beginPath(); const w = 150, h = 178, n = 9, m = 11;
    c.rect(-w / 2, -h / 2, w, h); c.fill(); c.shadowColor = 'transparent';
    c.globalCompositeOperation = 'source-over'; c.fillStyle = '#FFF4E0';
    for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { c.beginPath(); c.arc(-w / 2 + (w * i) / n, (s * h) / 2, 6, 0, TAU); c.fill(); }
    for (let i = 0; i <= m; i++) for (const s of [-1, 1]) { c.beginPath(); c.arc((s * w) / 2, -h / 2 + (h * i) / m, 6, 0, TAU); c.fill(); }
    c.fillStyle = sky(c, [[0, '#8FD0F5'], [0.68, '#D8F1FB'], [0.7, '#7ED0C4'], [1, '#62BDB8']], 0, -70, 0, 70); c.fillRect(-59, -73, 118, 146);
    c.restore();
    put(c, 'm:lighthouse', 838, 880, 138, 0.09, { tall: true, flat: true });
    c.save(); c.translate(742, 862); c.rotate(-0.24); c.strokeStyle = 'rgba(91,75,138,.42)'; c.lineWidth = 5;
    for (const r of [44, 56]) { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); }
    for (let i = 0; i < 4; i++) { c.beginPath(); for (let x = 60; x <= 170; x += 4) c.lineTo(x, -27 + i * 18 + Math.sin(x * 0.12) * 5); c.stroke(); }
    c.fillStyle = 'rgba(91,75,138,.42)'; star(c, 0, 0, 20, 'rgba(91,75,138,.42)');
    c.restore();
  },
};

const flores: FrameArt = {
  art: ['m:bloom_daisy', 'm:bloom_rose', 'm:bloom_dahlia', 'm:bloom_sunflower', 'm:ladybug', 'm:light_butterfly'],
  draw(c) {
    const o = hole(50, 50, 50, 50, 74), rnd = dice(41);
    paper(c, o, sky(c, [[0, '#EAF8E6'], [1, '#FDEFF6']], 0, 0, U, U));
    rim(c, o, 14, 4, 'rgba(110,180,130,.55)', [2, 13]);
    // a vine of leaves in two corners
    const greens: [string, string][] = [['#5DB98A', '#93DBA6'], ['#74C68C', '#B2E8B4'], ['#4FAE8A', '#86D3AC']];
    const vine = (cx: number, cy: number, sx: number, sy: number, long: number): void => {
      for (let i = 0; i < long; i++) {
        const t = 90 + i * 42, [d, l] = greens[Math.floor(rnd() * 3)]!, len = 78 - i * 3.4 + rnd() * 12;
        leaf(c, cx + sx * t, cy + sy * (34 + rnd() * 10), len, len * 0.32, Math.atan2(sy * (i % 2 ? 0.62 : -0.18), sx), d, l);
        leaf(c, cx + sx * (34 + rnd() * 10), cy + sy * t, len, len * 0.32, Math.atan2(sy, sx * (i % 2 ? 0.62 : -0.18)), d, l);
      }
    };
    vine(0, U, 1, -1, 10); vine(U, 0, -1, 1, 7);
    for (const [k, x, y, w, r] of [
      ['m:bloom_daisy', 212, 940, 92, 0.3], ['m:bloom_sunflower', 62, 776, 96, 0.2], ['m:bloom_rose', 132, 868, 176, -0.2], ['m:bloom_dahlia', 48, 938, 130, 0.5], ['m:bloom_daisy', 332, 952, 70, -0.4], ['m:bloom_dahlia', 50, 648, 62, 0.2],
      ['m:bloom_dahlia', 872, 54, 92, 0], ['m:bloom_daisy', 952, 176, 92, 0.6], ['m:bloom_rose', 932, 74, 142, 0.6], ['m:bloom_daisy', 764, 44, 62, 0.1],
    ] as const) put(c, k, x, y, w, r);
    put(c, 'm:ladybug', 446, 962, 56, -0.06); put(c, 'm:light_butterfly', 918, 300, 84, 0.35);
  },
};

const RAINBOW = ['#FF9AA8', '#FFC38A', '#FFE48A', '#A9E6A2', '#93D3F7', '#C6B2FB'];
const arcoiris: FrameArt = {
  art: ['t:cloud', 'm:star', 't:sun'],
  draw(c) {
    const band = 17, o = hole(28 + band * 6, 28 + band * 6, 28 + band * 6, 44, [330, 330, 34, 34]);
    paper(c, o, sky(c, [[0, '#BFE4FC'], [0.7, '#E9F5FE'], [1, '#FDEBF5']]));
    for (let i = 0; i < 6; i++) rim(c, o, (5 - i) * band + band / 2, band + 1, RAINBOW[i]!);
    rim(c, o, 1, 5, 'rgba(255,255,255,.9)'); rim(c, o, band * 6 + 2, 5, 'rgba(255,255,255,.9)');
    // clouds of paper under both ends
    const puff = (x: number, y: number, s: number): void => {
      c.save(); cast(c, 16, 5, 'rgba(90,110,170,.32)'); c.fillStyle = sky(c, [[0, '#FFFFFF'], [1, '#E3ECFB']], 0, y - s * 0.6, 0, y + s * 0.5);
      c.beginPath(); for (const [dx, dy, r] of [[-0.75, 0.12, 0.34], [-0.32, -0.12, 0.46], [0.22, -0.16, 0.5], [0.72, 0.1, 0.36], [0, 0.2, 0.42]] as const) { c.moveTo(x + dx * s + r * s, y + dy * s); c.arc(x + dx * s, y + dy * s, r * s, 0, TAU); } c.fill(); c.restore();
    };
    puff(66, 962, 118); puff(930, 966, 124); puff(248, 1004, 84); puff(770, 1006, 78);
    put(c, 't:cloud', 116, 926, 176, -0.05); put(c, 't:sun', 928, 82, 128, 0.12);
    for (const [x, y, r] of [[56, 92, 22], [128, 44, 13], [40, 210, 12], [962, 236, 13], [866, 40, 11]] as const) star(c, x, y, r, '#FFFFFF', 0.2);
  },
};

const estrellas: FrameArt = {
  art: ['t:moon', 'm:fu_plush_star', 'm:star'],
  draw(c) {
    const o = hole(58, 58, 58, 58, 78), rnd = dice(7);
    paper(c, o, sky(c, [[0, '#2F2B6B'], [0.6, '#5647A0'], [1, '#8A63B8']], 0, 0, U * 0.5, U), 'rgba(30,20,70,.5)');
    onPaper(c, o, () => { for (let i = 0; i < 150; i++) { c.fillStyle = `rgba(255,244,214,${0.35 + rnd() * 0.6})`; c.beginPath(); c.arc(rnd() * U, rnd() * U, 1.2 + rnd() * 2.8, 0, TAU); c.fill(); } });
    rim(c, o, 6, 5, '#FFE08A'); rim(c, o, 17, 2.5, 'rgba(255,224,138,.55)');
    // a constellation of our own on each side
    const line = (pts: [number, number][]): void => { c.save(); c.strokeStyle = 'rgba(255,236,180,.5)'; c.lineWidth = 2.5; c.beginPath(); pts.forEach(([x, y], i) => { if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.stroke(); for (const [x, y] of pts) twinkle(c, x, y, 13, '#FFF3C4'); c.restore(); };
    line([[34, 250], [22, 340], [36, 420], [20, 500]]); line([[968, 520], [980, 610], [964, 690]]); line([[330, 30], [430, 20], [520, 34], [600, 20]]);
    put(c, 't:moon', 906, 96, 176, 0.12); put(c, 'm:fu_plush_star', 96, 906, 178, -0.16);
    put(c, 'm:star', 224, 958, 62, 0.3); put(c, 'm:star', 52, 762, 46, -0.3); put(c, 'm:star', 770, 34, 40, 0.2); put(c, 'm:star', 944, 236, 50, 0.4);
    for (const [x, y, r] of [[120, 48, 24], [952, 880, 26], [860, 962, 16], [620, 968, 14], [40, 130, 15]] as const) twinkle(c, x, y, r, '#FFFFFF');
  },
};

const BULBS = ['#FF7E8E', '#FFD25E', '#7FD9A6', '#7CC5F6', '#C9A6FF'];
const navidad: FrameArt = {
  art: ['m:pine_festive', 'm:gift_pile', 't:ribbon', 'm:snowman', 'm:candy'],
  draw(c) {
    const o = hole(58, 58, 58, 58, 46);
    paper(c, o, '#FFF6EE');
    onPaper(c, o, () => { for (let i = -10; i < 34; i++) { c.fillStyle = i % 2 ? '#F0697C' : '#FFF6EE'; c.beginPath(); c.moveTo(i * 62, -4); c.lineTo(i * 62 + 62, -4); c.lineTo(i * 62 + 62 - 580, U + 4); c.lineTo(i * 62 - 580, U + 4); c.fill(); } });
    rim(c, o, 3, 9, '#FFFDF8'); rim(c, o, 55, 7, 'rgba(255,253,248,.85)');
    // the string of lights, hanging a little between its pins
    const top = (x: number): number => 70 + Math.abs(Math.sin((x / U) * Math.PI * 4)) * 34;
    c.save(); c.strokeStyle = '#4E8C6E'; c.lineWidth = 6; c.beginPath(); for (let x = 0; x <= U; x += 10) c.lineTo(x, top(x)); c.stroke();
    for (let i = 0; i < 17; i++) {
      const x = 30 + i * 58.8, y = top(x) + 14, k = BULBS[i % 5]!;
      const g = c.createRadialGradient(x, y + 8, 2, x, y + 8, 38); g.addColorStop(0, k); g.addColorStop(1, `${k}00`); c.globalAlpha = 0.55; c.fillStyle = g; c.beginPath(); c.arc(x, y + 8, 38, 0, TAU); c.fill(); c.globalAlpha = 1;
      c.fillStyle = '#4E8C6E'; c.fillRect(x - 6, y - 16, 12, 12); c.fillStyle = k; c.beginPath(); c.ellipse(x, y + 7, 12, 17, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(x - 4, y + 1, 3.4, 5.4, 0.3, 0, TAU); c.fill();
    }
    c.restore();
    // snow along the bottom
    c.save(); cast(c, 14, -3, 'rgba(110,120,180,.32)'); c.fillStyle = sky(c, [[0, '#FFFFFF'], [1, '#DDE8FA']], 0, 900, 0, U); c.beginPath(); c.moveTo(-10, U + 10); c.lineTo(-10, 936); c.bezierCurveTo(90, 890, 200, 912, 300, 942); c.bezierCurveTo(430, 976, 560, 968, 680, 938); c.bezierCurveTo(800, 906, 920, 902, 1010, 934); c.lineTo(1010, U + 10); c.fill(); c.restore();
    put(c, 'm:pine_festive', 98, 836, 270, 0, { tall: true }); put(c, 'm:gift_pile', 884, 892, 178); put(c, 'm:snowman', 232, 902, 134, 0, { tall: true }); put(c, 't:ribbon', 500, 62, 160); put(c, 'm:candy', 716, 950, 78, -0.2);
  },
};

const olas: FrameArt = {
  art: ['m:shell_fan', 'm:shell_spiral', 'm:starfish', 'm:crab_deco', 'm:fish_clown', 'm:seahorse', 'm:coral_branch'],
  draw(c) {
    const o = hole(42, 42, 42, 42, 56);
    paper(c, o, sky(c, [[0, '#D6F3FB'], [0.6, '#A9E3EE'], [1, '#7FD0DD']]));
    rim(c, o, 4, 6, 'rgba(255,255,255,.92)');
    onPaper(c, o, () => { const rnd = dice(3); for (let i = 0; i < 40; i++) { c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2.5; c.beginPath(); c.arc(rnd() * U, rnd() * 820, 4 + rnd() * 9, 0, TAU); c.stroke(); } });
    // three waves of paper, one before the other
    const wave = (y: number, high: number, long: number, off: number, a: string, b: string): void => {
      c.save(); cast(c, 12, -4, 'rgba(30,90,120,.3)'); c.fillStyle = sky(c, [[0, a], [1, b]], 0, y - high, 0, U);
      c.beginPath(); c.moveTo(-20, U + 10); let x = -20 - off; c.lineTo(x, y);
      while (x < U + 40) { c.bezierCurveTo(x + long * 0.34, y - high * 0.1, x + long * 0.42, y - high, x + long * 0.66, y - high); c.bezierCurveTo(x + long * 0.9, y - high, x + long * 0.92, y - high * 0.34, x + long * 0.8, y - high * 0.24); c.bezierCurveTo(x + long * 0.9, y - high * 0.06, x + long * 0.96, y, x + long, y); x += long; }
      c.lineTo(U + 60, U + 10); c.fill(); c.shadowColor = 'transparent'; c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 7; c.lineJoin = 'round'; c.stroke(); c.restore();
    };
    wave(902, 74, 214, 96, '#8FE0E2', '#5FC5D2'); put(c, 'm:fish_clown', 716, 880, 112, -0.16);
    wave(948, 66, 246, 20, '#5FC8D8', '#3FA9CB'); wave(996, 60, 200, 130, '#48AFD4', '#3E8FC9');
    put(c, 'm:coral_branch', 66, 850, 190, -0.05, { tall: true }); put(c, 'm:shell_spiral', 176, 928, 116, -0.2); put(c, 'm:crab_deco', 894, 904, 176, 0.04); put(c, 'm:starfish', 306, 962, 98, 0.35);
    put(c, 'm:shell_fan', 938, 66, 126, 0.5); put(c, 'm:starfish', 834, 42, 74, 0.1); put(c, 'm:seahorse', 52, 116, 170, 0.06, { tall: true, flip: true });
  },
};

const bosque: FrameArt = {
  art: ['m:mushroom', 'm:acorn', 'm:snail', 'm:firefly', 'm:pinecone', 'm:mushroom_small_glow'],
  draw(c) {
    const o = hole(52, 52, 52, 52, 80), rnd = dice(19);
    paper(c, o, sky(c, [[0, '#8CCB92'], [1, '#4E9A7C']]));
    const greens: [string, string][] = [['#4FA277', '#7CC98F'], ['#5FB27C', '#A3DC9C'], ['#3F8F74', '#6FBF92'], ['#8CC46E', '#C4E79A'], ['#E8B45C', '#FAD98E']];
    // leaves all round, the longest outside
    for (const [d, gap, size] of [[6, 44, 104], [30, 52, 84]] as const) for (const p of around(d, gap)) {
      const [a, b] = greens[Math.floor(rnd() * (rnd() < 0.14 ? 5 : 4))]!, len = size * (0.75 + rnd() * 0.5);
      leaf(c, p.x + (rnd() - 0.5) * 16, p.y + (rnd() - 0.5) * 16, len, len * (0.26 + rnd() * 0.1), p.in + (rnd() - 0.5) * 2.1, a, b);
    }
    for (const [x, y] of [[950, 330], [60, 420], [420, 46], [930, 700]] as const) { const g = c.createRadialGradient(x, y, 2, x, y, 44); g.addColorStop(0, 'rgba(255,240,150,.95)'); g.addColorStop(0.3, 'rgba(255,232,130,.5)'); g.addColorStop(1, 'rgba(255,232,130,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, 44, 0, TAU); c.fill(); }
    put(c, 'm:mushroom', 96, 886, 170, -0.08); put(c, 'm:mushroom', 206, 936, 104, 0.12); put(c, 'm:acorn', 306, 954, 78, 0.3); put(c, 'm:snail', 900, 918, 162); put(c, 'm:pinecone', 772, 956, 76, 0.2); put(c, 'm:mushroom_small_glow', 926, 82, 142, 0.12); put(c, 'm:firefly', 92, 92, 124, -0.2);
  },
};

function flake(c: C, x: number, y: number, r: number, color: string, turn: number): void {
  c.save(); c.translate(x, y); c.rotate(turn); c.strokeStyle = color; c.lineWidth = r * 0.13; c.lineCap = 'round';
  for (let i = 0; i < 6; i++) { c.rotate(TAU / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -r); for (const [t, l] of [[0.52, 0.3], [0.78, 0.2]] as const) { c.moveTo(0, -r * t); c.lineTo(r * l, -r * (t + l * 0.72)); c.moveTo(0, -r * t); c.lineTo(-r * l, -r * (t + l * 0.72)); } c.stroke(); }
  c.restore();
}
const nieve: FrameArt = {
  art: ['t:snowman', 'm:pine_snowy', 'm:sled', 'm:snow_flower'],
  draw(c) {
    const o = hole(56, 56, 56, 56, 70), rnd = dice(23);
    paper(c, o, sky(c, [[0, '#9CC6F2'], [0.55, '#C3DEFA'], [1, '#E8E6FB']]));
    onPaper(c, o, () => { for (let i = 0; i < 46; i++) flake(c, rnd() * U, rnd() * U, 11 + rnd() * 20, `rgba(255,255,255,${0.55 + rnd() * 0.45})`, rnd() * 2); });
    rim(c, o, 4, 7, '#FFFFFF');
    // snow lying on the upper edge, and dunes of it below
    const g = sky(c, [[0, '#FFFFFF'], [1, '#D9E4FA']], 0, 0, 0, 120);
    c.save(); cast(c, 10, 5, 'rgba(90,110,170,.3)'); c.fillStyle = g; c.beginPath(); c.moveTo(-10, -10); c.lineTo(-10, 34); let x = -10; const drip = [30, 62, 40, 84, 46, 58, 34, 74, 50, 40, 66, 38]; for (const d of drip) { c.bezierCurveTo(x + 12, 34 + d, x + 66, 34 + d, x + 86, 36); x += 86; } c.lineTo(U + 20, -10); c.fill(); c.restore();
    const dune = (y: number, a: string, b: string, k: number): void => { c.save(); cast(c, 14, -4, 'rgba(100,110,180,.3)'); c.fillStyle = sky(c, [[0, a], [1, b]], 0, y - 50, 0, U); c.beginPath(); c.moveTo(-10, U + 10); c.lineTo(-10, y); c.bezierCurveTo(160, y - 60 * k, 340, y + 40, 520, y + 16); c.bezierCurveTo(700, y - 6, 830, y - 62 * k, 1010, y - 14); c.lineTo(1010, U + 10); c.fill(); c.restore(); };
    dune(914, '#F6FAFF', '#D3E0F8', 1); put(c, 'm:pine_snowy', 930, 812, 240, 0, { tall: true }); put(c, 'm:pine_snowy', 826, 866, 160, 0, { tall: true }); put(c, 't:snowman', 104, 834, 184);
    dune(958, '#FFFFFF', '#E2EAFB', -0.5); put(c, 'm:sled', 262, 926, 124, 0.04); put(c, 'm:snow_flower', 700, 926, 104, 0, { tall: true });
  },
};

const cristales: FrameArt = {
  art: ['m:crystal_bunch', 'm:crystal_point', 'm:ice_crystal', 'm:light_butterfly', 'm:mini_geode', 'm:gem', 'm:crystal_flower'],
  draw(c) {
    const o = hole(54, 54, 54, 54, 60), rnd = dice(77);
    paper(c, o, sky(c, [[0, '#BFF0EE'], [0.4, '#CFC8FB'], [0.75, '#F4C6EA'], [1, '#FCE0D6']], 0, 0, U, U));
    // facets: triangles of light on the paper
    onPaper(c, o, () => { for (const p of around(27, 74)) { c.fillStyle = `rgba(255,255,255,${0.16 + rnd() * 0.34})`; c.beginPath(); for (let i = 0; i < 3; i++) { const a = rnd() * TAU, r = 34 + rnd() * 44; c.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); } c.fill(); } });
    rim(c, o, 4, 7, 'rgba(255,255,255,.95)'); rim(c, o, 15, 2.5, 'rgba(150,120,220,.4)');
    put(c, 'm:crystal_bunch', 108, 880, 226, -0.1); put(c, 'm:crystal_point', 240, 938, 112, 0.14, { tall: true }); put(c, 'm:mini_geode', 52, 716, 84, 0.2); put(c, 'm:gem', 334, 966, 62, -0.12);
    put(c, 'm:ice_crystal', 896, 98, 196, 0.62); put(c, 'm:gem', 958, 236, 56, 0.3); put(c, 'm:light_butterfly', 108, 100, 146, -0.24); put(c, 'm:crystal_flower', 926, 868, 210, 0.1, { tall: true });
    for (const [x, y, r] of [[230, 44, 20], [964, 420, 18], [36, 330, 22], [780, 962, 22], [650, 36, 15], [500, 966, 13]] as const) twinkle(c, x, y, r, '#FFFFFF');
  },
};

const pelicula: FrameArt = {
  art: ['m:cinema_popcorn', 't:ticket', 'm:star', 't:popcorn'],
  draw(c) {
    const o = hole(104, 40, 104, 40, 22);
    paper(c, o, sky(c, [[0, '#54407F'], [1, '#3B2E66']], 0, 0, U, U), 'rgba(30,20,60,.5)');
    // the holes at both sides, lit from behind
    for (let i = 0; i < 13; i++) for (const x of [28, U - 28 - 48]) { const y = 22 + i * 75; c.fillStyle = sky(c, [[0, '#FFF3D2'], [1, '#FFD9A8']], 0, y, 0, y + 46); c.beginPath(); box(c, x, y, 48, 46, 13); c.fill(); }
    rim(c, o, 5, 4, 'rgba(255,226,160,.8)');
    put(c, 't:ticket', 888, 92, 214, 0.3); put(c, 't:popcorn', 104, 878, 190, -0.08); put(c, 'm:star', 906, 924, 96, 0.2); put(c, 'm:star', 822, 966, 52, -0.2); put(c, 'm:star', 72, 70, 74, -0.25);
  },
};

const huellitas: FrameArt = {
  art: ['t:ribbon', 't:heart'],
  draw(c) {
    const o = hole(74, 74, 74, 74, 92);
    paper(c, o, sky(c, [[0, '#FFF6E6'], [1, '#FFE9EE']]));
    rim(c, o, 13, 4, 'rgba(230,150,170,.5)', [2, 14]);
    // a walk all round the photo: left, right, left…
    const tones = ['#F7A6BD', '#F9C08A', '#9AD3B0', '#93C8F0', '#C3AEF3'], path = around(37, 84);
    path.forEach((p, i) => { if (Math.hypot(p.x - 500, p.y - 37) < 110) return; const along = p.in - Math.PI / 2, off = i % 2 ? 13 : -13; paw(c, p.x + Math.cos(p.in) * off, p.y + Math.sin(p.in) * off, 40, along + Math.PI / 2, tones[i % 5]!); });
    put(c, 't:ribbon', 500, 50, 168); put(c, 't:heart', 926, 924, 118, 0.2);
  },
};

const corazones: FrameArt = {
  art: ['t:heart', 'm:heart'],
  draw(c) {
    const o = hole(74, 74, 74, 74, 70), rnd = dice(5);
    paper(c, o, sky(c, [[0, '#FFC2D8'], [1, '#FF9DBE']], 0, 0, U, U));
    onPaper(c, o, () => { for (let i = 0; i < 60; i++) heart(c, rnd() * U, rnd() * U, 22 + rnd() * 26, `rgba(255,255,255,${0.2 + rnd() * 0.25})`, (rnd() - 0.5) * 0.9); });
    // lace: scallops of white paper with a hole each
    c.save(); cast(c, 9, 3, 'rgba(170,50,100,.3)'); c.fillStyle = '#FFFDFD'; c.beginPath(); for (const p of around(62, 41)) { c.moveTo(p.x + 25, p.y); c.arc(p.x, p.y, 25, 0, TAU); } c.fill(); c.restore();
    c.fillStyle = '#FFB3CD'; for (const p of around(56, 41)) { c.beginPath(); c.arc(p.x, p.y, 6.5, 0, TAU); c.fill(); }
    // (the lace ends where the photo begins)
    rim(c, o, 1, 9, '#FFFDFD');
    for (const [k, x, y, w, r] of [['t:heart', 104, 890, 184, -0.2], ['m:heart', 232, 944, 92, 0.3], ['m:heart', 54, 738, 74, 0.2], ['t:heart', 916, 92, 150, 0.25], ['m:heart', 800, 48, 70, -0.2], ['m:heart', 948, 226, 58, -0.1], ['m:heart', 946, 936, 66, 0.2]] as const) put(c, k, x, y, w, r);
  },
};

const dulces: FrameArt = {
  art: ['t:donut', 't:lollipop', 'm:cupcake', 'm:candy', 'm:strawberry', 'm:cookie', 't:ice_cream'],
  draw(c) {
    const o = hole(54, 54, 54, 54, 62), rnd = dice(12);
    paper(c, o, '#FFF4EA');
    onPaper(c, o, () => { for (let i = -10; i < 40; i++) { c.fillStyle = ['#FFD3E2', '#FFF4EA', '#D3F0E6', '#FFF4EA'][((i % 4) + 4) % 4]!; c.beginPath(); c.moveTo(i * 44, 0); c.lineTo(i * 44 + 44, 0); c.lineTo(i * 44 + 44 - 300, U); c.lineTo(i * 44 - 300, U); c.fill(); } });
    rim(c, o, 3, 7, '#FFFFFF');
    // strawberry icing that drips from the top, with its sprinkles
    c.save(); cast(c, 12, 6, 'rgba(170,60,110,.34)'); c.fillStyle = sky(c, [[0, '#FFB1CB'], [1, '#FF8DB2']], 0, 0, 0, 160); c.beginPath(); c.moveTo(-10, -10); c.lineTo(-10, 60); let x = -10;
    for (const d of [70, 34, 96, 40, 64, 30, 84, 44, 108, 36, 62]) { c.lineTo(x, 48); c.bezierCurveTo(x + 4, 52 + d, x + 60, 52 + d, x + 64, 50); c.quadraticCurveTo(x + 80, 34, x + 94, 48); x += 94; }
    c.lineTo(U + 20, -10); c.fill(); c.restore();
    for (let i = 0; i < 54; i++) { c.save(); c.translate(rnd() * U, 6 + rnd() * 48); c.rotate(rnd() * 3); c.fillStyle = ['#FFE07A', '#8FDCC0', '#8CC9F6', '#FFFFFF', '#C6A9FF'][i % 5]!; c.beginPath(); box(c, -10, -3.5, 20, 7, 3.5); c.fill(); c.restore(); }
    put(c, 't:donut', 92, 906, 172, -0.2); put(c, 'm:strawberry', 212, 950, 84, 0.25); put(c, 'm:cookie', 44, 768, 80, 0.2); put(c, 't:ice_cream', 926, 852, 250, 0.16, { tall: true }); put(c, 'm:cupcake', 808, 926, 128, -0.06); put(c, 'm:candy', 690, 962, 80, 0.2); put(c, 't:lollipop', 70, 176, 216, -0.24, { tall: true });
  },
};

const cumple: FrameArt = {
  art: ['t:cake', 't:gifts', 'm:pinata_star', 'm:box_medium'],
  draw(c) {
    const o = hole(46, 46, 46, 46, 60), rnd = dice(31), tones = ['#FF8FB0', '#FFC768', '#8FDDB4', '#86C8F7', '#C2A6FB'];
    paper(c, o, sky(c, [[0, '#FFF0CF'], [1, '#FFDCE8']]));
    onPaper(c, o, () => { for (let i = 0; i < 120; i++) { c.save(); c.translate(rnd() * U, rnd() * U); c.rotate(rnd() * 3); c.fillStyle = tones[i % 5]!; if (i % 3) c.fillRect(-7, -3.5, 14, 7); else { c.beginPath(); c.arc(0, 0, 5, 0, TAU); c.fill(); } c.restore(); } });
    rim(c, o, 3, 7, '#FFFFFF');
    // two strings of flags
    const flags = (x0: number, x1: number, y: number, sag: number, n: number, from: number): void => {
      const at = (t: number): [number, number] => [x0 + (x1 - x0) * t, y + Math.sin(t * Math.PI) * sag];
      for (let i = 0; i < n; i++) { const [ax, ay] = at(i / n), [bx, by] = at((i + 1) / n); c.save(); cast(c, 7, 4, 'rgba(120,60,110,.28)'); c.fillStyle = tones[(i + from) % 5]!; c.beginPath(); c.moveTo(ax + 3, ay); c.lineTo(bx - 3, by); c.lineTo((ax + bx) / 2, (ay + by) / 2 + 74); c.closePath(); c.lineJoin = 'round'; c.lineWidth = 6; c.strokeStyle = c.fillStyle; c.stroke(); c.fill(); c.restore(); }
      c.save(); c.strokeStyle = '#FFFFFF'; c.lineWidth = 8; c.beginPath(); for (let t = 0; t <= 1.001; t += 0.05) { const [px, py] = at(t); c.lineTo(px, py); } c.stroke(); c.restore();
    };
    flags(-10, 505, 14, 56, 7, 0); flags(495, 1010, 14, 56, 7, 2);
    // balloons, each a colour
    const balloon = (x: number, y: number, r: number, k: string, lean: number): void => {
      c.save(); c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 4; c.beginPath(); c.moveTo(x, y + r * 1.2); c.bezierCurveTo(x + lean * 40, y + r * 1.9, x - lean * 34, y + r * 2.5, x + lean * 14, y + r * 3.3); c.stroke();
      cast(c, 14, 7); const g = c.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.1, x, y, r * 1.25); g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.24, k); g.addColorStop(1, k); c.fillStyle = g;
      c.beginPath(); c.ellipse(x, y, r, r * 1.16, 0, 0, TAU); c.fill(); c.shadowColor = 'transparent'; c.fillStyle = k; c.beginPath(); c.moveTo(x, y + r * 1.1); c.lineTo(x - 11, y + r * 1.3); c.lineTo(x + 11, y + r * 1.3); c.fill(); c.restore();
    };
    balloon(66, 660, 56, '#86C8F7', 1); balloon(142, 742, 50, '#FFC768', -1); balloon(56, 800, 46, '#FF8FB0', 1);
    put(c, 't:cake', 878, 876, 222); put(c, 'm:box_medium', 118, 934, 128, -0.08); put(c, 'm:pinata_star', 930, 210, 128, 0.1);
  },
};

const oro: FrameArt = {
  art: ['t:gem', 't:crown'],
  draw(c, say) {
    const o = hole(104, 104, 104, 126, 10);
    const gold = (a: number): CanvasGradient => sky(c, [[0, '#FFF1B8'], [0.22, '#F3C75A'], [0.5, '#FFE79A'], [0.74, '#DDA53C'], [1, '#FBDD84']], Math.cos(a) * -200, 0, U + 200, U);
    paper(c, o, gold(0), 'rgba(80,50,20,.55)');
    // mouldings: light above, shade below, one inside the other
    for (const [d, w, k] of [[96, 10, '#B97F28'], [88, 9, '#FFF3C2'], [70, 16, '#E9B64A'], [56, 7, '#C68A2E'], [48, 7, '#FFF1B5'], [16, 9, '#B97F28'], [7, 9, '#FFF6CF']] as const) rim(c, { ...o, r: 14 }, d, w, k);
    // beads all round
    for (const p of around(66, 33)) { const g = c.createRadialGradient(p.x - 3, p.y - 4, 1, p.x, p.y, 11); g.addColorStop(0, '#FFFBE4'); g.addColorStop(0.5, '#F6CC62'); g.addColorStop(1, '#C48A2E'); c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, 10, 0, TAU); c.fill(); }
    // curls in the corners, and a stone in each
    for (const [x, y, a] of [[64, 64, 0], [U - 64, 64, 1], [U - 64, U - 64, 2], [64, U - 64, 3]] as const) {
      c.save(); c.translate(x, y); c.rotate((a * Math.PI) / 2); cast(c, 12, 5, 'rgba(110,70,20,.5)');
      const g = c.createRadialGradient(-10, -14, 6, 0, 0, 96); g.addColorStop(0, '#FFF7D2'); g.addColorStop(0.5, '#F2C455'); g.addColorStop(1, '#C98F33'); c.fillStyle = g; c.strokeStyle = '#B67C28'; c.lineWidth = 4;
      c.beginPath(); c.moveTo(-58, -58); c.bezierCurveTo(10, -80, 60, -52, 118, -44); c.bezierCurveTo(150, -40, 156, 2, 122, 6); c.bezierCurveTo(94, 8, 92, -20, 112, -18); c.bezierCurveTo(80, -28, 44, 8, 34, 34); c.bezierCurveTo(8, 44, -28, 80, -18, 112); c.bezierCurveTo(-20, 92, 8, 94, 6, 122); c.bezierCurveTo(2, 156, -40, 150, -44, 118); c.bezierCurveTo(-52, 60, -80, 10, -58, -58); c.closePath(); c.fill(); c.stroke(); c.restore();
      put(c, 't:gem', x - (a === 1 || a === 2 ? -4 : 4), y - (a > 1 ? -4 : 4), 62, 0, { flat: true });
    }
    // the little plate of a museum
    c.save(); cast(c, 9, 4, 'rgba(110,70,20,.5)'); c.fillStyle = sky(c, [[0, '#FFF6CE'], [1, '#EDBD55']], 0, 900, 0, 966); c.beginPath(); box(c, 262, 896, 476, 74, 16); c.fill(); c.restore();
    c.save(); c.strokeStyle = 'rgba(150,100,30,.6)'; c.lineWidth = 3; c.beginPath(); box(c, 271, 905, 458, 56, 11); c.stroke(); c.restore();
    words(c, say.place, 500, 934, 38, '#7A5316', 424, DISPLAY, 700, 'center');
    put(c, 't:crown', 500, 58, 150);
  },
};

export const FARO_COLORS = ['#FF8A8A', '#FFB36B', '#FFE07A', '#96DE9C', '#7FD4E6', '#8FA8F7', '#C89CF5'];
const faro: FrameArt = {
  art: ['m:lighthouse', 'm:star'],
  draw(c) {
    const o = hole(60, 60, 60, 60, 74), rnd = dice(88);
    paper(c, o, sky(c, [[0, '#3A3583'], [0.6, '#5B4BA8'], [1, '#7D62BE']]), 'rgba(30,20,70,.5)');
    // the seven colours leave the lamp and go all round
    onPaper(c, o, () => {
      const lx = 98, ly = 742, n = 28;
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = a + TAU / n * 0.72; c.fillStyle = FARO_COLORS[i % 7]!; c.globalAlpha = 0.86; c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx + Math.cos(a) * 1600, ly + Math.sin(a) * 1600); c.lineTo(lx + Math.cos(b) * 1600, ly + Math.sin(b) * 1600); c.fill(); }
      c.globalAlpha = 1; for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(255,250,225,${0.4 + rnd() * 0.6})`; c.beginPath(); c.arc(rnd() * U, rnd() * U, 1.5 + rnd() * 2.6, 0, TAU); c.fill(); }
    });
    rim(c, o, 5, 6, '#FFF3C9');
    // the seven sparks, home
    FARO_COLORS.forEach((k, i) => { const x = 330 + i * 92, y = 966 - Math.sin((i / 6) * Math.PI) * 14; const g = c.createRadialGradient(x, y, 2, x, y, 44); g.addColorStop(0, k); g.addColorStop(1, `${k}00`); c.fillStyle = g; c.beginPath(); c.arc(x, y, 44, 0, TAU); c.fill(); star(c, x, y, 19, '#FFFFFF', 0); star(c, x, y, 15, k, 0); });
    const g = c.createRadialGradient(98, 744, 6, 98, 744, 150); g.addColorStop(0, 'rgba(255,247,200,.98)'); g.addColorStop(0.35, 'rgba(255,238,170,.55)'); g.addColorStop(1, 'rgba(255,238,170,0)'); c.fillStyle = g; c.beginPath(); c.arc(98, 744, 150, 0, TAU); c.fill();
    put(c, 'm:lighthouse', 100, 840, 316, 0, { tall: true }); put(c, 'm:star', 930, 78, 104, 0.25); put(c, 'm:star', 846, 44, 52, -0.2);
  },
};

export const FRAME_ART: Readonly<Record<string, FrameArt>> = { postal, flores, arcoiris, estrellas, navidad, olas, bosque, nieve, cristales, pelicula, huellitas, corazones, dulces, cumple, oro, faro };

/** Draws a frame over what is there, `size` pixels wide. */
export function drawFrame(c: CanvasRenderingContext2D, id: string | null, size: number, say: Caption): void {
  const f = id ? FRAME_ART[id] : null; if (!f) return;
  c.save(); c.setTransform(size / U, 0, 0, size / U, 0, 0); f.draw(c, say); c.restore();
}
