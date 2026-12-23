/**
 * Regalos: the wrapping papers (src/data/gifts.ts), painted in code. One square tile each, that repeats
 * without a seam, as a texture for everything made of that paper: a present, a sheet, a roll.
 */
import * as THREE from 'three';
import { giftPaper } from '../../data/gifts';
import type { GiftPaper } from '../../data/schema';
import { rng } from '../kit/geo';
import { hexOf, mix } from '../kit/palette';

/** How much paper one tile covers (metres). */
export const TILE = 0.4;
const S = 512;
type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const blend = (a: string, b: string, t: number): string => hexOf(mix(a, b, t));

/** Draws something at (x, y), and again on the other side when it reaches over an edge of the tile. */
function at(c: Ctx, x: number, y: number, r: number, draw: () => void): void {
  for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
    const px = x + dx, py = y + dy;
    if (px < -r || px > S + r || py < -r || py > S + r) continue;
    c.save(); c.translate(px, py); draw(); c.restore();
  }
}

function heart(c: Ctx, s: number): void {
  c.beginPath();
  c.moveTo(0, s * 0.95);
  c.bezierCurveTo(-s * 0.35, s * 0.6, -s * 1.15, s * 0.05, -s, -s * 0.48);
  c.bezierCurveTo(-s * 0.9, -s * 1.02, -s * 0.22, -s * 1.08, 0, -s * 0.52);
  c.bezierCurveTo(s * 0.22, -s * 1.08, s * 0.9, -s * 1.02, s, -s * 0.48);
  c.bezierCurveTo(s * 1.15, s * 0.05, s * 0.35, s * 0.6, 0, s * 0.95);
  c.closePath(); c.fill();
}

/** A chubby star: its points are rounded by a line of its own colour. */
function star(c: Ctx, r: number, inner = 0.56): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * inner : r; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
  c.closePath();
  c.lineJoin = 'round'; c.lineWidth = r * 0.42; c.strokeStyle = c.fillStyle; c.stroke(); c.fill();
}

function dot(c: Ctx, r: number, x = 0, y = 0): void { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }

/** Places far enough from one another, on a tile that repeats. */
function scatter(seed: number, n: number, near: number, taken: [number, number, number][] = []): [number, number, number][] {
  const rnd = rng(seed), out: [number, number, number][] = [];
  for (let k = 0; k < 4000 && out.length < n; k++) {
    const x = rnd() * S, y = rnd() * S;
    const ok = [...taken, ...out].every(([a, b, r]) => {
      const dx = Math.min(Math.abs(a - x), S - Math.abs(a - x)), dy = Math.min(Math.abs(b - y), S - Math.abs(b - y));
      return Math.hypot(dx, dy) > r + near;
    });
    if (ok) out.push([x, y, near]);
  }
  return out;
}

const PAINT: Record<string, (c: Ctx, col: string[]) => void> = {
  /** Candy stripes on the slant, each with a thin one beside it. */
  rayas(c, [a, b]) {
    c.fillStyle = b!; c.fillRect(0, 0, S, S);
    const P = 128, slant = (x: number, w: number, color: string): void => {
      c.fillStyle = color;
      for (let k = 0; k <= S * 2; k += P) { c.beginPath(); c.moveTo(k + x, 0); c.lineTo(k + x + w, 0); c.lineTo(k + x + w - S, S); c.lineTo(k + x - S, S); c.closePath(); c.fill(); }
    };
    slant(0, 66, a!);
    slant(8, 9, blend(a!, '#FFFFFF', 0.5));
    slant(92, 11, blend(a!, '#E86A9E', 0.42));
  },
  /** Big round dots and tiny ones between them. */
  lunares(c, [a, b]) {
    c.fillStyle = a!; c.fillRect(0, 0, S, S);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const x = i * 128 + 32 + (j % 2) * 64, y = j * 128 + 64;
      at(c, x, y, 40, () => { c.fillStyle = blend(a!, '#5C8FD6', 0.22); dot(c, 34, 3, 4); c.fillStyle = b!; dot(c, 33); });
      at(c, x + 64, y, 14, () => { c.fillStyle = blend(a!, '#FFFFFF', 0.62); dot(c, 10); });
      at(c, x, y + 64, 14, () => { c.fillStyle = blend(a!, '#5C8FD6', 0.3); dot(c, 7); });
    }
  },
  /** A clear night: chubby stars, small ones and a moon. */
  estrellas(c, [a, b, d]) {
    c.fillStyle = a!; c.fillRect(0, 0, S, S);
    const rnd = rng(5), moons: [number, number, number][] = [[128, 150, 70], [392, 404, 70]];
    for (const [x, y, q] of moons) at(c, x, y, 70, () => {
      c.rotate(-0.45); c.fillStyle = blend(b!, '#FFFFFF', 0.25); dot(c, q * 0.52);
      c.fillStyle = a!; dot(c, q * 0.44, q * 0.24, -q * 0.08);
    });
    const big = scatter(11, 8, 58, moons), small = scatter(17, 14, 27, [...moons, ...big]), dust = scatter(23, 34, 13, [...moons, ...big, ...small]);
    for (const [x, y] of big) { const r = 24 + rnd() * 9, t = rnd() * 0.8 - 0.4; at(c, x, y, 50, () => { c.rotate(t); c.fillStyle = blend(a!, '#4A3B7C', 0.3); c.translate(2, 4); star(c, r); c.translate(-2, -4); c.fillStyle = b!; star(c, r); }); }
    for (const [x, y] of small) { const r = 8 + rnd() * 5, t = rnd(); at(c, x, y, 20, () => { c.rotate(t); c.fillStyle = blend(d!, '#FFFFFF', 0.3); star(c, r); }); }
    for (const [x, y] of dust) at(c, x, y, 6, () => { c.fillStyle = blend(d!, '#FFFFFF', 0.15); dot(c, 2.6 + (x % 2)); });
  },
  /** Hearts that lean one way and the other. */
  corazones(c, [a, b, d]) {
    c.fillStyle = a!; c.fillRect(0, 0, S, S);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const x = i * 128 + 64 * (j % 2) + 32, y = j * 128 + 64, lean = (i + j) % 2 ? 0.2 : -0.2;
      at(c, x, y, 52, () => {
        c.rotate(lean); c.fillStyle = blend(a!, d!, 0.4); c.translate(3, 5); heart(c, 35); c.translate(-3, -5);
        c.fillStyle = b!; heart(c, 34);
        c.strokeStyle = blend(b!, '#FFFFFF', 0.6); c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.arc(-15, -13, 11, Math.PI * 0.95, Math.PI * 1.45); c.stroke();
      });
      at(c, x + 64, y, 22, () => { c.rotate(-lean); c.fillStyle = d!; heart(c, 14); });
      at(c, x + 30, y + 64, 8, () => { c.fillStyle = blend(d!, '#FFFFFF', 0.25); dot(c, 5); });
    }
  },
  /** Daisies and little leaves in the grass. */
  flores(c, [a, b, d]) {
    c.fillStyle = a!; c.fillRect(0, 0, S, S);
    const rnd = rng(8), leaf = blend(a!, '#4FAE7B', 0.5), big = scatter(31, 9, 62), buds = scatter(37, 12, 26, big), dust = scatter(41, 26, 13, [...big, ...buds]);
    const sprig = (r: number): void => { for (const q of [-1, 1]) { c.save(); c.rotate(q * 0.55); c.beginPath(); c.ellipse(0, r, r * 0.3, r * 0.62, 0, 0, TAU); c.fill(); c.restore(); } };
    for (const [x, y] of big) {
      const r = 34 + rnd() * 9, t = rnd() * TAU;
      at(c, x, y, 66, () => {
        c.rotate(t);
        c.fillStyle = leaf; sprig(r * 1.12);
        c.fillStyle = blend(a!, '#4FAE7B', 0.3); c.translate(2, 4); for (let i = 0; i < 8; i++) { c.save(); c.rotate((i * TAU) / 8); c.beginPath(); c.ellipse(0, -r * 0.62, r * 0.27, r * 0.42, 0, 0, TAU); c.fill(); c.restore(); } c.translate(-2, -4);
        for (let i = 0; i < 8; i++) { c.save(); c.rotate((i * TAU) / 8); c.fillStyle = b!; c.beginPath(); c.ellipse(0, -r * 0.62, r * 0.27, r * 0.42, 0, 0, TAU); c.fill(); c.restore(); }
        c.fillStyle = d!; dot(c, r * 0.31); c.fillStyle = blend(d!, '#FFFFFF', 0.5); dot(c, r * 0.1, -r * 0.09, -r * 0.1);
      });
    }
    for (const [x, y] of buds) { const t = rnd() * TAU; at(c, x, y, 30, () => { c.rotate(t); c.fillStyle = leaf; sprig(12); c.fillStyle = '#FF9CC0'; for (let i = 0; i < 5; i++) { const q = (i * TAU) / 5; dot(c, 6.4, Math.cos(q) * 7, Math.sin(q) * 7); } c.fillStyle = blend(d!, '#FFFFFF', 0.3); dot(c, 4.6); }); }
    for (const [x, y] of dust) at(c, x, y, 6, () => { c.fillStyle = blend(a!, '#FFFFFF', 0.65); dot(c, 3.4); });
  },
  /** Round waves, one row behind the other. */
  olas(c, [a, b, d]) {
    c.fillStyle = b!; c.fillRect(0, 0, S, S);
    const R = 64, rings: [number, string][] = [[1, b!], [0.9, a!], [0.7, b!], [0.61, blend(a!, d!, 0.45)], [0.42, b!], [0.33, d!]];
    for (let j = -4; j <= 20; j++) for (let i = -1; i <= 4; i++) {
      const x = i * R * 2 + (j & 1 ? R : 0) + R, y = j * 32 + 32;
      for (const [k, color] of rings) { c.fillStyle = color; dot(c, R * k, x, y); }
    }
  },
  /** Picnic cloth: two sets of see-through stripes, with the weave showing where only one passes. */
  cuadros(c, [a, b]) {
    c.fillStyle = a!; c.fillRect(0, 0, S, S);
    const P = 64, half = blend(a!, b!, 0.52);
    c.fillStyle = half;
    for (let k = 0; k < S; k += P) { c.fillRect(k, 0, P / 2, S); c.fillRect(0, k, S, P / 2); }
    c.fillStyle = blend(b!, '#F2706B', 0.12);
    for (let y = 0; y < S; y += P) for (let x = 0; x < S; x += P) c.fillRect(x, y, P / 2, P / 2);
    c.strokeStyle = blend(a!, '#FFFFFF', 0.5); c.globalAlpha = 0.42; c.lineWidth = 1.6;
    for (let k = -S; k < S; k += 8) { c.beginPath(); c.moveTo(k, S); c.lineTo(k + S, 0); c.stroke(); }
    c.globalAlpha = 1;
  },
  /** Strings of cut-paper flags, as in a fiesta. */
  papel_picado(c, [a, b, d]) {
    c.fillStyle = a!; c.fillRect(0, 0, S, S);
    const W = 112, H = 92, tones = [b!, '#FFF6E4', d!, blend(b!, '#FFAA5C', 0.65)];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const x = i * 128 + 64 + (j % 2) * 64, y = j * 128 + 14, tone = tones[(i + j * 2 + (j >> 1)) % 4]!;
      at(c, x, y + 60, 90, () => {
        c.translate(0, -60);
        // the string, and the flag with its scalloped edge
        c.strokeStyle = blend(a!, '#FFFFFF', 0.72); c.lineWidth = 4; c.beginPath(); c.moveTo(-64, 0); c.lineTo(64, 0); c.stroke();
        c.fillStyle = blend(a!, '#7A1F5C', 0.25); c.beginPath(); c.rect(-W / 2 + 4, 5, W, H - 12); c.fill();
        c.fillStyle = tone; c.beginPath(); c.rect(-W / 2, 0, W, H - 14); c.fill();
        for (let k = 0; k < 4; k++) dot(c, W / 8, -W / 2 + W / 8 + (k * W) / 4, H - 14);
        // what was cut out of it
        c.fillStyle = a!;
        for (let k = 0; k < 4; k++) dot(c, 4.6, -W / 2 + W / 8 + (k * W) / 4, H - 13);
        for (const s of [-1, 1]) for (const q of [14, 62]) { c.save(); c.translate(s * 40, q); c.rotate(Math.PI / 4); c.fillRect(-6, -6, 12, 12); c.restore(); }
        c.save(); c.translate(0, 38);
        if ((i + j) % 2) heart(c, 19);
        else { for (let k = 0; k < 6; k++) { c.save(); c.rotate((k * TAU) / 6); c.beginPath(); c.ellipse(0, -13, 6.4, 10, 0, 0, TAU); c.fill(); c.restore(); } c.fillStyle = tone; dot(c, 5.4); }
        c.restore();
        for (const s of [-1, 1]) { c.fillStyle = a!; c.beginPath(); c.ellipse(s * 33, 38, 5, 11, s * 0.5, 0, TAU); c.fill(); }
      });
    }
  },
  /** Fat snowflakes on Christmas red, with little gold stars among them. */
  copos(c, [a, b, d]) {
    c.fillStyle = a!; c.fillRect(0, 0, S, S);
    const rnd = rng(12), big = scatter(47, 8, 64), mid = scatter(53, 9, 33, big), dust = scatter(61, 34, 12, [...big, ...mid]);
    const flake = (r: number, kind: number): void => {
      c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = r * 0.19;
      for (let i = 0; i < 6; i++) {
        c.save(); c.rotate((i * TAU) / 6);
        c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -r * 0.86);
        if (kind === 0) { for (const q of [-1, 1]) { c.moveTo(0, -r * 0.4); c.lineTo(q * r * 0.29, -r * 0.68); } }
        else { for (const q of [-1, 1]) { c.moveTo(0, -r * 0.62); c.lineTo(q * r * 0.23, -r * 0.84); } }
        c.stroke();
        if (kind === 1) dot(c, r * 0.115, 0, -r * 1.02);
        c.restore();
      }
      if (kind === 1) { c.beginPath(); for (let i = 0; i < 6; i++) { const q = (i * TAU) / 6 + TAU / 12; c[i ? 'lineTo' : 'moveTo'](Math.cos(q) * r * 0.36, Math.sin(q) * r * 0.36); } c.closePath(); c.stroke(); }
      else dot(c, r * 0.19);
    };
    big.forEach(([x, y], i) => {
      const r = 45 + rnd() * 9, t = rnd() * TAU;
      at(c, x, y, 72, () => {
        c.translate(2, 5); c.save(); c.rotate(t); c.strokeStyle = c.fillStyle = blend(a!, '#8E1F45', 0.36); flake(r, i % 2); c.restore();
        c.translate(-2, -5); c.rotate(t); c.strokeStyle = c.fillStyle = b!; flake(r, i % 2);
      });
    });
    mid.forEach(([x, y], i) => {
      const t = rnd() * TAU;
      at(c, x, y, 34, () => { c.rotate(t); if (i % 3 === 0) { c.strokeStyle = c.fillStyle = blend(a!, '#FFFFFF', 0.62); flake(21, 0); } else { c.fillStyle = d!; star(c, 13 + (i % 2) * 3); } });
    });
    dust.forEach(([x, y], i) => at(c, x, y, 8, () => { c.fillStyle = blend(a!, '#FFFFFF', i % 3 ? 0.5 : 0.8); dot(c, 3 + (i % 3)); }));
  },
  /** The night the Kings travel: their three crowns, and the star that they follow. */
  coronas(c, [a, b, d]) {
    c.fillStyle = a!; c.fillRect(0, 0, S, S);
    const gems = ['#FF7FA8', '#7FE0D0', '#FFFFFF'], pale = blend(b!, '#FFFFFF', 0.55), deep = blend(b!, '#C9762B', 0.42);
    const outline = (r: number, kind: number): void => {
      c.beginPath();
      if (kind === 0) { // three tall points
        c.moveTo(-r, r * 0.62); c.lineTo(-r * 1.04, -r * 0.42); c.lineTo(-r * 0.46, r * 0.02); c.lineTo(0, -r * 0.78); c.lineTo(r * 0.46, r * 0.02); c.lineTo(r * 1.04, -r * 0.42); c.lineTo(r, r * 0.62);
      } else if (kind === 1) { // five round petals
        c.moveTo(-r, r * 0.62); c.lineTo(-r, 0);
        for (let k = 0; k < 4; k++) c.quadraticCurveTo(-r + (k + 0.5) * r * 0.5, -r * (k === 1 || k === 2 ? 1.15 : 0.85), -r + (k + 1) * r * 0.5, -r * (k === 3 ? 0 : 0.06));
        c.lineTo(r, r * 0.62);
      } else { // a dome closed by its hoops
        c.moveTo(-r * 0.94, r * 0.62); c.lineTo(-r * 0.94, r * 0.05); c.bezierCurveTo(-r * 0.9, -r * 0.72, -r * 0.34, -r * 0.86, 0, -r * 0.6); c.bezierCurveTo(r * 0.34, -r * 0.86, r * 0.9, -r * 0.72, r * 0.94, r * 0.05); c.lineTo(r * 0.94, r * 0.62);
      }
      c.closePath();
    };
    const crown = (r: number, kind: number): void => {
      c.lineJoin = 'round'; c.lineCap = 'round';
      outline(r, kind); c.fillStyle = c.strokeStyle = b!; c.lineWidth = r * 0.2; c.stroke(); c.fill();
      if (kind === 2) { c.strokeStyle = deep; c.lineWidth = r * 0.1; for (const q of [-0.42, 0.42]) { c.beginPath(); c.moveTo(q * r * 1.05, r * 0.2); c.quadraticCurveTo(q * r * 1.1, -r * 0.4, 0, -r * 0.6); c.stroke(); } }
      const tips: [number, number][] = kind === 0 ? [[-1.06, -0.6], [0, -0.98], [1.06, -0.6]] : kind === 1 ? [[-0.75, -0.66], [-0.25, -0.86], [0.25, -0.86], [0.75, -0.66]] : [[0, -0.84]];
      tips.forEach(([x, y], k) => { c.fillStyle = kind === 2 ? pale : k % 2 ? gems[0]! : pale; dot(c, r * (kind === 2 ? 0.2 : 0.15), x * r, y * r); });
      // the band and its stones
      c.fillStyle = deep; c.beginPath(); c.rect(-r * 1.02, r * 0.3, r * 2.04, r * 0.38); c.fill();
      [-0.62, 0, 0.62].forEach((x, k) => { c.fillStyle = gems[(k + kind) % 3]!; dot(c, r * 0.135, x * r, r * 0.49); });
      c.fillStyle = blend(b!, '#FFFFFF', 0.45); c.beginPath(); c.ellipse(-r * 0.6, -r * 0.02, r * 0.07, r * 0.2, 0.25, 0, TAU); c.fill();
    };
    // the star they follow, twice, with its long tail
    const guide: [number, number, number][] = [[388, 118, 78], [132, 374, 78]], crowns = scatter(83, 6, 60, guide), small = scatter(89, 12, 24, [...guide, ...crowns]), dust = scatter(97, 40, 11, [...guide, ...crowns, ...small]);
    for (const [x, y] of guide) at(c, x, y, 130, () => {
      c.rotate(-0.62);
      for (const [w, l, k] of [[17, 104, 0.3], [10, 84, 0.55], [5, 60, 0.85]] as const) { c.fillStyle = blend(a!, d!, k * 0.8); c.beginPath(); c.moveTo(0, -w); c.quadraticCurveTo(-l * 0.55, -w * 0.7, -l, 0); c.quadraticCurveTo(-l * 0.55, w * 0.7, 0, w); c.fill(); }
      c.rotate(0.62); c.fillStyle = b!; star(c, 30); c.fillStyle = pale; star(c, 13);
    });
    crowns.forEach(([x, y], i) => at(c, x, y, 74, () => {
      const lean = [0.16, -0.14, 0.08, -0.2, 0.12, -0.06][i % 6]!, r = 40 + (i % 3) * 3;
      c.rotate(lean); c.translate(0, 5); c.globalAlpha = 0.42; c.fillStyle = c.strokeStyle = blend(a!, '#1E1B55', 0.7); outline(r, i % 3); c.lineWidth = r * 0.24; c.lineJoin = 'round'; c.stroke(); c.fill(); c.globalAlpha = 1; c.translate(0, -5);
      crown(r, i % 3);
    }));
    small.forEach(([x, y], i) => at(c, x, y, 20, () => { c.rotate(i * 0.7); c.fillStyle = i % 3 ? blend(b!, '#FFFFFF', 0.35) : blend(a!, '#FFFFFF', 0.7); star(c, 8 + (i % 3) * 1.6); }));
    dust.forEach(([x, y], i) => at(c, x, y, 6, () => { c.fillStyle = blend(a!, d!, i % 2 ? 0.55 : 0.85); dot(c, 2.4 + (i % 2)); }));
  },
};

/** Paints one tile of a paper on a canvas of `size` × `size`. */
export function paintPaper(c: Ctx, paper: GiftPaper, size: number): void {
  c.save();
  c.scale(size / S, size / S);
  (PAINT[paper.pattern] ?? PAINT.lunares!)(c, paper.colors);
  c.restore();
}

const textures = new Map<string, THREE.CanvasTexture>();
/** The paper as a repeating texture (painted once, kept for the whole visit). */
export function paperTexture(id: string): THREE.Texture {
  const paper = giftPaper(id);
  let t = textures.get(paper.id);
  if (!t) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = S;
    paintPaper(canvas.getContext('2d')!, paper, S);
    t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    textures.set(paper.id, t);
  }
  return t;
}
