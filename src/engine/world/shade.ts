/**
 * The soft shade that things leave on the ground right under them, whatever the light: a dark foot, and something lighter
 * under a crown or a roof. With the sun's shadows it only settles things on the ground; on a device too slow for shadows
 * (`Quality` 'low') it is what keeps them from floating. One small picture of the island seen from above, read by the
 * ground's own material (`SoftOpts.shade`), so it costs nothing while playing.
 */
import * as THREE from 'three';

export interface ShadeDisc { x: number; z: number; /** Where it has faded away. */ r: number; /** How dark in the middle (0 … 1). */ k: number }

const SIZE = 512;

/** Paints the discs over `out` (size × size, from -half to half): where two meet, the darker one stays. */
export function paintShade(out: Uint8Array, size: number, half: number, discs: Iterable<ShadeDisc>): void {
  out.fill(0);
  const cell = (half * 2) / size;
  for (const d of discs) {
    const i0 = Math.max(0, Math.floor((d.x - d.r + half) / cell)), i1 = Math.min(size - 1, Math.ceil((d.x + d.r + half) / cell));
    const j0 = Math.max(0, Math.floor((d.z - d.r + half) / cell)), j1 = Math.min(size - 1, Math.ceil((d.z + d.r + half) / cell));
    const top = d.k * 255, rr = d.r * d.r;
    for (let j = j0; j <= j1; j++) {
      const dz = -half + (j + 0.5) * cell - d.z;
      for (let i = i0; i <= i1; i++) {
        const dx = -half + (i + 0.5) * cell - d.x, q = (dx * dx + dz * dz) / rr;
        if (q >= 1) continue;
        const t = Math.max(0, (Math.sqrt(q) - 0.4) / 0.6), v = top * (1 - t * t * (3 - 2 * t)), at = j * size + i;
        if (v > out[at]!) out[at] = v;
      }
    }
  }
}

export class GroundShade {
  private data = new Uint8Array(SIZE * SIZE);
  readonly tex = new THREE.DataTexture(this.data, SIZE, SIZE, THREE.RedFormat, THREE.UnsignedByteType);

  constructor(private half: number) {
    this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter;
    this.tex.needsUpdate = true;
  }

  paint(discs: Iterable<ShadeDisc>): void { paintShade(this.data, SIZE, this.half, discs); this.tex.needsUpdate = true; }

  dispose(): void { this.tex.dispose(); }
}
