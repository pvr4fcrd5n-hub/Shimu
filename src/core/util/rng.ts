/** Seedable random numbers (mulberry32) and string hashing for deterministic picks. */
import type { Rng } from '../ctx';

/** 32-bit FNV-1a hash of a string, then avalanche-mixed. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  // final mix (murmur3 fmix32) so close strings give far-apart seeds
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** Deterministic seed from parts, e.g. `seedFrom('find', day, spawnId)`. */
export function seedFrom(...parts: (string | number | boolean | null | undefined)[]): number {
  return hashString(parts.map(p => String(p)).join('|'));
}

export function createRng(seed: number | string): Rng {
  let a = typeof seed === 'string'
    ? hashString(seed)
    : Number.isInteger(seed) ? (seed >>> 0) : hashString(String(seed));

  const next = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const int = (min: number, max: number): number => {
    const lo = Math.ceil(Math.min(min, max));
    const hi = Math.floor(Math.max(min, max));
    if (hi <= lo) return lo;
    return lo + Math.floor(next() * (hi - lo + 1));
  };

  const rng: Rng = {
    next,
    int,
    pick<T>(arr: readonly T[]): T {
      if (arr.length === 0) throw new Error('rng.pick on an empty array');
      return arr[int(0, arr.length - 1)];
    },
    shuffle<T>(arr: readonly T[]): T[] {
      const out = arr.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = int(0, i);
        const tmp = out[i];
        out[i] = out[j];
        out[j] = tmp;
      }
      return out;
    },
    chance(p: number): boolean {
      if (p >= 1) return true;
      if (p <= 0) return false;
      return next() < p;
    },
    weighted<T>(items: readonly T[], weight: (item: T) => number): T {
      if (items.length === 0) throw new Error('rng.weighted on an empty array');
      let total = 0;
      for (const it of items) total += Math.max(0, weight(it) || 0);
      if (total <= 0) return rng.pick(items);
      let r = next() * total;
      for (const it of items) {
        const w = Math.max(0, weight(it) || 0);
        if (w <= 0) continue;
        if (r < w) return it;
        r -= w;
      }
      // floating point edge: last item with weight
      for (let i = items.length - 1; i >= 0; i--) if (Math.max(0, weight(items[i]) || 0) > 0) return items[i];
      return items[items.length - 1];
    },
  };
  return rng;
}
