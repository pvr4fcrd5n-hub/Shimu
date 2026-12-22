/**
 * Regalos: the sheet of paper under the box, that folds itself up. Four flaps; each one bends at its foot
 * and again at the edge of the box, and trails a little through the air, as paper does.
 * Closed, it lies exactly where the finished paper is (`bodyGeo`), so one can take the place of the other.
 */
import * as THREE from 'three';
import type { V3 } from '../kit/geo';
import { col, mix } from '../kit/palette';
import { clamp01, smoothstep } from '../kit/math';
import { BOX, COLS, flaps, INSIDE, paperMat, round, rows } from './parcel';
import { TILE } from './papers';

const NU = COLS.length;

export class Sheet {
  readonly root = new THREE.Group();
  private outer: THREE.Mesh; private geo = new THREE.BufferGeometry();
  private P: Float32Array; private N: Float32Array;
  private parts: { at: number; V: number[]; f: ReturnType<typeof flaps>[number]; key: string }[] = [];
  constructor(paper: string, private size: V3 = BOX) {
    const uv: number[] = [], colr: number[] = [], idx: number[] = [], white = col('#FFFFFF'), under = mix('#FFFFFF', '#A48BD0', 0.1);
    let at = 0;
    flaps(size).forEach((f, k) => {
      const V = rows(size[1], f.far);
      this.parts.push({ at, V, f, key: '' });
      V.forEach((v, j) => COLS.forEach((s, i) => {
        const over = Math.max(0, v - size[1]), a = s * f.half * (1 - over / f.far), c = i === 0 || i === NU - 1 ? under : white;
        uv.push(a / TILE + k * 0.37 + 0.5, v / TILE + 0.06); colr.push(c.r, c.g, c.b);
        if (i && j) { const d = at + j * NU + i, b = d - NU; idx.push(b - 1, b, d - 1, b, d, d - 1); }
      }));
      at += V.length * NU;
    });
    // what lies under the box
    const [w, , d] = size;
    this.P = new Float32Array((at + 4) * 3); this.N = new Float32Array((at + 4) * 3);
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([x, z], i) => { this.P.set([(x! * w) / 2, 0.002, (z! * d) / 2], (at + i) * 3); this.N.set([0, -1, 0], (at + i) * 3); uv.push(0, 0); colr.push(1, 1, 1); });
    idx.push(at, at + 2, at + 1, at + 1, at + 2, at + 3);
    const g = this.geo;
    g.setAttribute('position', new THREE.BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
    g.setAttribute('aFx', new THREE.Float32BufferAttribute(new Float32Array((at + 4) * 2), 2)); g.setIndex(idx);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.2, 0), 1.4);
    this.outer = new THREE.Mesh(g, paperMat(paper));
    const inner = new THREE.Mesh(g, INSIDE);
    inner.frustumCulled = false; // (it is measured once, and it moves)
    this.outer.castShadow = true; inner.receiveShadow = true;
    this.root.add(this.outer, inner);
    for (let k = 0; k < 4; k++) this.fold(k, 0, 0, 0);
  }
  paper(id: string): void { this.outer.material = paperMat(id); }

  /**
   * Flap `k` (front, right, back, left): `up` 0 = flat on the table … 1 = against the side of the box;
   * `over` 0 … 1 = lying on its top. `lag` bends its tip back, in radians. Over 1 it goes past and springs.
   */
  fold(k: number, up: number, over: number, lag: number): void {
    const part = this.parts[k]!, key = up.toFixed(4) + over.toFixed(4) + lag.toFixed(4);
    if (part.key === key) return;
    part.key = key;
    const { V, f, at } = part, [, h] = this.size, L = V[V.length - 1]!, P = this.P, N = this.N, tight = smoothstep(0.86, 1, Math.min(up, over)), q = new THREE.Vector3();
    let out = f.far, y = 0.004, v0 = 0;
    const angle = (v: number): number => (Math.PI / 2) * (up * smoothstep(-0.004, 0.02, v) + over * smoothstep(h - 0.018, h + 0.014, v)) - lag * (v / L) ** 1.4;
    V.forEach((v, j) => {
      const n = Math.max(1, Math.ceil((v - v0) / 0.012)), dv = (v - v0) / n;
      for (let m = 0; m < n; m++) { const a = angle(v0 + (m + 0.5) * dv); out += Math.cos(a) * dv; y += Math.sin(a) * dv; }
      v0 = v;
      const top = Math.max(0, v - h), wide = f.half * (1 - top / f.far), flat = (1 - clamp01(up * 1.6)) * (v / L) ** 2;
      for (let i = 0; i < NU; i++) {
        const s = COLS[i]!, a = s * wide, o = (at + j * NU + i) * 3;
        // (a sheet that comes off a roll never lies quite flat)
        const lift = flat * (0.035 + 0.05 * s * s);
        let x = f.right[0] * a + f.out[0] * out, py = Math.max(0.003, y + lift), z = f.right[2] * a + f.out[2] * out;
        if (tight > 0) {
          round([f.right[0] * a + f.out[0] * (f.far - top), Math.min(v, h), f.right[2] * a + f.out[2] * (f.far - top)], this.size, top > 0 && k % 2 === 0 ? 0.0035 : 0, q);
          x += (q.x - x) * tight; py += (q.y - py) * tight; z += (q.z - z) * tight;
        }
        P[o] = x; P[o + 1] = py; P[o + 2] = z;
      }
    });
    // where each point looks: across × along
    const rowsN = V.length;
    for (let j = 0; j < rowsN; j++) for (let i = 0; i < NU; i++) {
      // (its last row is a single point: it looks where the row before does)
      const jj = j === rowsN - 1 ? j - 1 : j, b = at + jj * NU, l = (b + Math.max(0, i - 1)) * 3, r = (b + Math.min(NU - 1, i + 1)) * 3, d = (at + Math.max(0, jj - 1) * NU + i) * 3, u = (at + Math.min(rowsN - 1, jj + 1) * NU + i) * 3;
      const ax = P[r]! - P[l]!, ay = P[r + 1]! - P[l + 1]!, az = P[r + 2]! - P[l + 2]!, bx = P[u]! - P[d]!, by = P[u + 1]! - P[d + 1]!, bz = P[u + 2]! - P[d + 2]!;
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, m = Math.hypot(nx, ny, nz) || 1, o = (at + j * NU + i) * 3;
      N[o] = nx / m; N[o + 1] = ny / m; N[o + 2] = nz / m;
    }
    this.geo.getAttribute('position').needsUpdate = true; this.geo.getAttribute('normal').needsUpdate = true;
  }
  dispose(): void { this.geo.dispose(); }
}
