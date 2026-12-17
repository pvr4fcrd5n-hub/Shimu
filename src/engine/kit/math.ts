/** Small math helpers shared by the engine. */

export const TAU = Math.PI * 2;

export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export function smoothstep(a: number, b: number, v: number): number {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/** Frame-rate independent approach of `cur` to `target` (`rate` ≈ 1/time-constant). */
export function damp(cur: number, target: number, rate: number, dt: number): number {
  return target + (cur - target) * Math.exp(-rate * dt);
}

/** Shortest signed angle from a to b. */
export function angleDelta(a: number, b: number): number {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

export function dampAngle(cur: number, target: number, rate: number, dt: number): number {
  return cur + angleDelta(cur, target) * (1 - Math.exp(-rate * dt));
}

export const easeInOut = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const easeOut = (t: number): number => 1 - (1 - t) * (1 - t);
export const easeOutBack = (t: number): number => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };

/** A damped spring value (angle, offset…). */
export class Spring {
  v = 0;
  constructor(public x = 0, public k = 120, public d = 12) {}
  step(target: number, dt: number): number {
    // semi-implicit Euler, sub-stepped for stability on slow frames
    const n = dt > 0.02 ? 2 : 1;
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += (this.k * (target - this.x) - this.d * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
}

/** Deterministic hash → [0,1). */
export function hash01(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
