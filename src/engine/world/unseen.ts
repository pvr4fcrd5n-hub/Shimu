/**
 * Where the light nobody sees is ("El secreto del Faro", chapter 9), three round places at most: hers, the one of the
 * Lentes de Abeja, and the Faro's. The stones, the lamps and the ground answer in the shared shader
 * (`FX.uUltra`, src/engine/kit/material.ts); the flowers, in ./blooms.ts. It lives only on the islands: whoever
 * leaves them calls `off`.
 */
import * as THREE from 'three';
import { FX } from '../kit/material';
import { smoothstep } from '../kit/math';
import { Blooms } from './blooms';

export const HER = 0, GLASSES = 1, FARO = 2;

export class Unseen {
  readonly group = new THREE.Group();
  readonly blooms = new Blooms();
  private s = FX.uUltra.value;

  /** Source `i` is there, this wide and this strong. */
  put(i: number, x: number, z: number, r: number, k: number): void { this.s[i]!.set(x, z, r, k); }
  strength(i: number): number { return this.s[i]!.w; }

  /** How much of the light reaches a place: the same sum the shader does (`ultraAt`). */
  readonly reach = (x: number, z: number): number => {
    let k = 0;
    for (const s of this.s) if (s.w > 0.003) k = Math.max(k, s.w * (1 - smoothstep(Math.max(s.z * 0.45, s.z - 5.5), s.z, Math.hypot(x - s.x, z - s.y))));
    return k;
  };

  update(dt: number, cam: THREE.Vector3): void {
    const lit = this.s.some(s => s.w > 0.003);
    FX.uUltraOn.value = lit ? 1 : 0;
    this.blooms.update(dt, lit, this.reach, cam, this.group);
  }
  /** Another scene, a room, no island: nothing of it. */
  off(): void { FX.uUltraOn.value = 0; }
  clear(): void { for (const s of this.s) s.set(0, 0, 1, 0); this.off(); }
}
