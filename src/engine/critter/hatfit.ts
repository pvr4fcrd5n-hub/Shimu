/**
 * How a hat sits on a head: how far off the skull it starts and ends in every direction. It is measured from the
 * hat itself, so a new hat needs no notes: hair lies under it, and an ear that would leave only a stub stays inside.
 */
import * as THREE from 'three';
import { xfMatrix, type Geo, type Xf } from '../kit/geo';
import type { HeadCtx, PartPlace } from './species';

/** Cells round the head and from its top down. */
const AZ = 40, TH = 24;
/** An ear that shows less than this part of its length stays in the hat. */
const STUB = 0.42;

const _p = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();

export class HatFit {
  private lo = new Float32Array(AZ * TH).fill(Infinity);
  private hi = new Float32Array(AZ * TH).fill(-Infinity);

  constructor(hat: Geo, xf: Xf, private H: HeadCtx) {
    const m = xfMatrix(xf, new THREE.Matrix4()), at = (i: number, out: THREE.Vector3): THREE.Vector3 => out.fromArray(hat.pos, i * 3).applyMatrix4(m);
    for (let i = 0; i < hat.idx.length; i += 3) {
      at(hat.idx[i], _a); at(hat.idx[i + 1], _b); at(hat.idx[i + 2], _c);
      const n = Math.min(12, Math.max(1, Math.ceil(Math.max(_a.distanceTo(_b), _b.distanceTo(_c), _c.distanceTo(_a)) / 0.03)));
      for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) {
        _p.copy(_a).multiplyScalar(u / n).addScaledVector(_b, v / n).addScaledVector(_c, (n - u - v) / n);
        const [k, off] = this.cell(_p);
        if (off < this.lo[k]) this.lo[k] = off;
        if (off > this.hi[k]) this.hi[k] = off;
      }
    }
    // a lock has a width of its own: each cell speaks for the ones beside it (at the top they are all neighbours)
    const lo = this.lo.slice();
    for (let t = 0; t < TH; t++) for (let z = 0; z < AZ; z++) {
      let v = Infinity; const w = t === 0 ? AZ / 2 : t < 3 ? 3 : 1;
      for (let i = -1; i <= 1; i++) for (let j = -w; j <= w; j++) if (t + i >= 0 && t + i < TH) v = Math.min(v, lo[(t + i) * AZ + ((z + j + AZ) % AZ)]);
      this.lo[t * AZ + z] = v;
    }
  }

  /** Which cell a point is in, and how far off the skull it is. */
  private cell(p: THREE.Vector3): [number, number] {
    const H = this.H, x = p.x / H.a, y = (p.y - H.cy) / H.b, z = (p.z - H.cz) / H.c, l = Math.hypot(x, y, z) || 1, s = H.D(x / l, y / l, z / l);
    return [this.key(x / l, y / l, z / l), Math.hypot(p.x - s[0], p.y - s[1], p.z - s[2]) * (l < 1 ? -1 : 1)];
  }

  private key(x: number, y: number, z: number): number {
    const t = Math.min(TH - 1, Math.floor((Math.acos(Math.min(1, Math.max(-1, y))) / Math.PI) * TH)), a = Math.atan2(x, z) / (Math.PI * 2);
    return t * AZ + (Math.floor((a + 1) * AZ) % AZ);
  }

  /** Where the hat starts over the skull in a direction; Infinity where there is no hat. */
  room(x: number, y: number, z: number): number {
    const l = Math.hypot(x, y, z) || 1;
    return this.lo[this.key(x / l, y / l, z / l)];
  }

  /** Would this ear only show its very tip through the hat? */
  stub(ear: Geo, place: PartPlace): boolean {
    let far = 0, k = 0;
    for (let i = 0; i < ear.pos.length; i += 3) { const d = Math.hypot(ear.pos[i], ear.pos[i + 1], ear.pos[i + 2]); if (d > far) { far = d; k = i; } }
    const r = place.rot ?? [0, 0, 0];
    _p.fromArray(ear.pos, k).applyEuler(new THREE.Euler(r[0], r[1], r[2])).add(_a.fromArray(place.at));
    const [c, off] = this.cell(_p), hat = this.hi[c];
    return hat > -Infinity && off - hat < far * STUB;
  }
}
