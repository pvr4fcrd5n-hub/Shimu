/** Words as stickers: a bubble, a ribbon, a burst or a cloud with the word in it, cut out of white paper. */
import type { PhotoWord } from '../../../data/photo';

const H = 190, EDGE = 16, FONT = 84;

export const DISPLAY = "'DynaPuff Variable', 'DynaPuff', ui-rounded, 'Arial Rounded MT Bold', system-ui, sans-serif";
export const TEXT = "'Andika', ui-rounded, 'Trebuchet MS', system-ui, sans-serif";

function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16), to = k < 0 ? [70, 40, 90] : [255, 255, 255], a = Math.abs(k);
  const ch = [n >> 16, (n >> 8) & 255, n & 255].map((v, i) => Math.round(v + (to[i]! - v) * a));
  return `rgb(${ch.join(',')})`;
}

function shape(c: CanvasRenderingContext2D, kind: PhotoWord['shape'], x: number, y: number, w: number, h: number): void {
  c.beginPath();
  if (kind === 'bubble') {
    const r = h * 0.46;
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.arcTo(x + w, y, x + w, y + r, r); c.arcTo(x + w, y + h, x + w - r, y + h, r);
    c.lineTo(x + w * 0.36, y + h); c.quadraticCurveTo(x + w * 0.27, y + h * 1.16, x + w * 0.16, y + h * 1.24); c.quadraticCurveTo(x + w * 0.22, y + h * 1.1, x + w * 0.21, y + h);
    c.lineTo(x + r, y + h); c.arcTo(x, y + h, x, y + r, r); c.arcTo(x, y, x + r, y, r);
  } else if (kind === 'banner') {
    // a ribbon, a little higher in the middle, with its two cut ends
    const t = h * 0.13, e = h * 0.36;
    c.moveTo(x, y + t * 1.7); c.quadraticCurveTo(x + w / 2, y - t * 1.4, x + w, y + t * 1.7); c.lineTo(x + w - e, y + h * 0.56); c.lineTo(x + w, y + h - t * 0.4);
    c.quadraticCurveTo(x + w / 2, y + h - t * 3.2, x, y + h - t * 0.4); c.lineTo(x + e, y + h * 0.56);
  } else if (kind === 'burst') {
    const n = 18, cx = x + w / 2, cy = y + h / 2;
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2 - 0.1, k = i % 2 ? 0.86 : 1.06;
      const px = cx + Math.cos(a) * (w / 2) * k, py = cy + Math.sin(a) * (h / 2) * k * 1.12;
      if (i) c.lineTo(px, py); else c.moveTo(px, py);
    }
  } else {
    const n = Math.max(5, Math.round(w / (h * 0.42))), cx = x + w / 2, cy = y + h / 2;
    for (let i = 0; i < n; i++) {
      // puffs all round, bigger below
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, p = (a: number, k: number): [number, number] => [cx + Math.cos(a) * (w / 2) * k, cy + Math.sin(a) * (h / 2) * k];
      const [sx, sy] = p(a0, 0.94), [ex, ey] = p(a1, 0.94), [qx, qy] = p((a0 + a1) / 2, 1.24);
      if (!i) c.moveTo(sx, sy);
      c.quadraticCurveTo(qx, qy, ex, ey);
    }
  }
  c.closePath();
}

export async function wordArt(word: PhotoWord): Promise<HTMLCanvasElement> {
  const font = `700 ${FONT}px ${DISPLAY}`;
  await document.fonts?.load(font, word.text).catch(() => undefined);
  const cv = document.createElement('canvas'), c = cv.getContext('2d')!;
  c.font = font;
  const wide = c.measureText(word.text).width, pad = { bubble: 58, banner: 92, burst: 74, cloud: 66 }[word.shape];
  const w = Math.max(wide + pad * 2, H * 1.15), m = EDGE + 26, tail = word.shape === 'bubble' ? 44 : 0;
  cv.width = Math.ceil(w + m * 2); cv.height = H + m * 2 + tail;
  const [bg, ink] = word.colors;
  c.lineJoin = 'round'; c.lineCap = 'round';
  shape(c, word.shape, m, m, w, H);
  c.lineWidth = EDGE * 2; c.strokeStyle = '#fff'; c.stroke();
  const g = c.createLinearGradient(0, m, 0, m + H);
  g.addColorStop(0, shade(bg, 0.28)); g.addColorStop(0.55, bg); g.addColorStop(1, shade(bg, -0.12));
  c.fillStyle = g; c.fill();
  // a stitched line inside, as on the cards of the game
  c.save(); c.clip(); c.lineWidth = 5; c.setLineDash([16, 15]); c.strokeStyle = bg === '#FFFFFF' ? 'rgba(120,96,170,.22)' : 'rgba(255,255,255,.62)';
  shape(c, word.shape, m + 15, m + 14, w - 30, H - 28); c.stroke(); c.restore();
  c.font = `700 ${FONT}px ${DISPLAY}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ink;
  c.fillText(word.text, m + w / 2, m + H / 2 + (word.shape === 'banner' ? -7 : 5));
  return cv;
}
