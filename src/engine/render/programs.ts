/**
 * A material's program (what the graphics chip runs to draw it) is thrown away together with the last material that
 * uses it, and then made again, just the same, for the next one: every face in a small picture, every island's
 * ground. Making one stops the game for a moment, so the ones already made are kept: they are small and few.
 */
import type * as THREE from 'three';

const kept = new WeakSet<object>();

export function keepPrograms(renderer: THREE.WebGLRenderer): void {
  for (const p of renderer.info.programs ?? []) {
    if (kept.has(p)) continue;
    kept.add(p);
    p.usedTimes++;
  }
}
