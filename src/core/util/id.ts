import type { Rng } from '../ctx';

const ALPHABET = '0123456789abcdefghijkmnpqrstuvwxyz';

/** Short random id like "ltr_k3f9x2ma" drawn from the given rng (deterministic under a seed). */
export function uid(prefix: string, rng: Rng, length = 8): string {
  let s = '';
  for (let i = 0; i < length; i++) s += ALPHABET[rng.int(0, ALPHABET.length - 1)];
  return `${prefix}_${s}`;
}
