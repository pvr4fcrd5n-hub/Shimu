/**
 * The captain's hand: a pen that never draws the same straight line twice and a brush of watercolour
 * that does not quite reach the ink. Used by the treasure map (draw.ts) and nothing else.
 */
import type { Rng } from '../../../core/ctx';

export type P2 = [number, number];
export const INK = '#5b4030';

export class Pen {
  /** Origin and size of the little drawing being made (`at`). */
  private ox = 0; private oy = 0; private k = 1;
  constructor(readonly c: CanvasRenderingContext2D, private rng: Rng, /** Width of a normal line, in pixels. */ readonly w: number) {
    c.lineCap = 'round'; c.lineJoin = 'round';
  }
  /** Draw from here on around (x, y), `k` pixels to the unit. */
  at(x: number, y: number, k: number): this { this.ox = x; this.oy = y; this.k = k; return this; }
  j(n: number): number { return (this.rng.next() * 2 - 1) * n; }

  /** Trace points as a soft hand-made line (through the middles, so corners are round), or with corners. */
  private trace(pts: readonly P2[], closed: boolean, sharp: boolean, shake: number, dx = 0, dy = 0): void {
    const { c, k } = this, q = pts.map(([x, y]): P2 => [this.ox + (x + this.j(shake)) * k + dx, this.oy + (y + this.j(shake)) * k + dy]);
    c.beginPath();
    if (sharp || q.length < 3) { c.moveTo(...q[0]!); for (const p of q.slice(1)) c.lineTo(...p); if (closed) c.closePath(); return; }
    const mid = (a: P2, b: P2): P2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const n = q.length;
    if (closed) { c.moveTo(...mid(q[n - 1]!, q[0]!)); for (let i = 0; i < n; i++) c.quadraticCurveTo(...q[i]!, ...mid(q[i]!, q[(i + 1) % n]!)); c.closePath(); }
    else { c.moveTo(...q[0]!); for (let i = 1; i < n - 1; i++) c.quadraticCurveTo(...q[i]!, ...(i === n - 2 ? q[n - 1]! : mid(q[i]!, q[i + 1]!))); }
  }

  /** A line of ink. */
  line(pts: readonly P2[], o: { w?: number; c?: string; closed?: boolean; sharp?: boolean; a?: number } = {}): this {
    const { c } = this;
    this.trace(pts, !!o.closed, !!o.sharp, 0.025);
    c.strokeStyle = o.c ?? INK; c.lineWidth = this.w * (o.w ?? 1); c.globalAlpha = o.a ?? 0.92; c.stroke(); c.globalAlpha = 1;
    return this;
  }
  /** A shape: its colour first, a little to one side, then the line round it. */
  shape(pts: readonly P2[], fill: string | null, o: { w?: number; sharp?: boolean; ink?: boolean; a?: number } = {}): this {
    const { c } = this;
    if (fill) {
      // a pale ground first, so what stands behind does not show through
      this.trace(pts, true, !!o.sharp, 0); c.fillStyle = '#fbeecb'; c.fill();
      const off = this.w * 0.55;
      this.trace(pts, true, !!o.sharp, 0.035, off, off * 0.8); c.fillStyle = fill; c.globalAlpha = o.a ?? 0.86; c.fill(); c.globalAlpha = 1;
    }
    if (o.ink !== false) this.line(pts, { closed: true, sharp: o.sharp, w: o.w });
    return this;
  }
  round(x: number, y: number, rx: number, ry: number, fill: string | null, o: { w?: number; ink?: boolean; bumps?: number; a?: number } = {}): this {
    const n = o.bumps ? o.bumps * 2 : 10;
    return this.shape(Array.from({ length: n }, (_, i): P2 => {
      const a = (i / n) * Math.PI * 2 + 0.2, r = o.bumps ? (i % 2 ? 0.86 : 1.14) : 1.05;
      return [x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r];
    }), fill, o);
  }
  box(x: number, y: number, w: number, h: number, fill: string | null, o: { w?: number; a?: number } = {}): this {
    return this.shape([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], fill, { sharp: true, ...o });
  }
  dot(x: number, y: number, r: number, fill = INK, a = 1): this {
    const { c, k } = this;
    c.beginPath(); c.ellipse(this.ox + x * k, this.oy + y * k, r * k, r * k * (0.9 + this.rng.next() * 0.2), 0, 0, Math.PI * 2); c.fillStyle = fill; c.globalAlpha = a; c.fill(); c.globalAlpha = 1;
    return this;
  }
}
