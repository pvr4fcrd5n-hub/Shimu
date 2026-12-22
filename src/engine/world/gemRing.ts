/** Laguna Cristal: the gems the player has found, each in its own place on the ring round the Great Crystal. */
import * as THREE from 'three';
import { Geo } from '../kit/geo';
import { GEM_IDS, gemCut, type GemId } from '../kit/cut';
import { MAT } from '../kit/material';
import { TAU } from '../kit/math';
import type { Island } from './island';

export class GemRing {
  readonly group = new THREE.Group();
  private bits: { m: THREE.Mesh; a: number }[] = [];
  private isl: Island | null = null; private key = '';

  set(gems: readonly GemId[], isl: Island | null): void {
    const home = isl?.props.find(p => p.def.model === 'great_crystal') ?? null, key = home ? [...gems].sort().join() : '';
    if (key === this.key && isl === this.isl) return;
    this.key = key; this.isl = isl;
    for (const b of this.bits) { this.group.remove(b.m); b.m.geometry.dispose(); }
    this.bits = [];
    this.group.visible = !!home;
    if (!home) return;
    this.group.position.set(home.x, home.y, home.z); this.group.rotation.y = home.def.rot ?? 0;
    GEM_IDS.forEach((id, i) => {
      if (!gems.includes(id)) return;
      const g = new Geo(); gemCut(g, id, { s: 0.25, glow: 0.9 });
      const m = new THREE.Mesh(g.build(), MAT.solid), a = (i / GEM_IDS.length) * TAU; m.castShadow = true;
      m.position.set(Math.sin(a) * 1.44, 0.48, Math.cos(a) * 1.44); this.group.add(m); this.bits.push({ m, a });
    });
  }

  update(t: number): void {
    for (const { m, a } of this.bits) { m.position.y = 0.48 + Math.sin(t * 1.3 + a * 2) * 0.035; m.rotation.y = t * 0.7 + a; }
  }
}
