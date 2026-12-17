/**
 * Where critters can walk: terrain limits (no sea, no ponds), round colliders with smooth sliding,
 * and grid A* path finding with line-of-sight smoothing. Pure math (unit-tested).
 */
export interface Collider { x: number; z: number; r: number }

export interface NavGround {
  half: number;
  /** True where the ground itself can be walked on (ignoring colliders). */
  ground(x: number, z: number): boolean;
}

export const NAV_CELL = 0.5;
const SQRT2 = Math.SQRT2;

export class Nav {
  readonly half: number;
  readonly n: number;
  /** 1 = an agent's centre may be in this cell. */
  readonly grid: Uint8Array;
  private g: Float32Array;
  private from: Int32Array;
  private stamp: Uint32Array;
  private closed: Uint32Array;
  private run = 0;

  constructor(private env: NavGround, readonly colliders: Collider[], readonly agentR = 0.3) {
    const half = (this.half = env.half);
    const n = (this.n = Math.floor((half * 2) / NAV_CELL) + 1);
    this.grid = new Uint8Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) this.grid[j * n + i] = env.ground(-half + i * NAV_CELL, -half + j * NAV_CELL) ? 1 : 0;
    for (const c of colliders) {
      const R = c.r + agentR + 0.05;
      const i0 = Math.max(0, Math.floor((c.x - R + half) / NAV_CELL)), i1 = Math.min(n - 1, Math.ceil((c.x + R + half) / NAV_CELL));
      const j0 = Math.max(0, Math.floor((c.z - R + half) / NAV_CELL)), j1 = Math.min(n - 1, Math.ceil((c.z + R + half) / NAV_CELL));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        if (Math.hypot(-half + i * NAV_CELL - c.x, -half + j * NAV_CELL - c.z) < R) this.grid[j * n + i] = 0;
      }
    }
    this.g = new Float32Array(n * n);
    this.from = new Int32Array(n * n);
    this.stamp = new Uint32Array(n * n);
    this.closed = new Uint32Array(n * n);
  }

  private cell(x: number, z: number): number {
    const i = Math.round((x + this.half) / NAV_CELL), j = Math.round((z + this.half) / NAV_CELL);
    if (i < 0 || j < 0 || i >= this.n || j >= this.n) return -1;
    return j * this.n + i;
  }
  private cx(k: number): number { return -this.half + (k % this.n) * NAV_CELL; }
  private cz(k: number): number { return -this.half + Math.floor(k / this.n) * NAV_CELL; }

  /** Grid test (coarse): used by path finding and for picking wander targets. */
  open(x: number, z: number): boolean { const k = this.cell(x, z); return k >= 0 && this.grid[k] === 1; }

  /** Exact test: ground is walkable and no collider is touched. */
  free(x: number, z: number): boolean {
    if (!this.env.ground(x, z)) return false;
    for (const c of this.colliders) { const R = c.r + this.agentR; const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz < R * R) return false; }
    return true;
  }

  /** Move `p` by (dx, dz), sliding around colliders and along shores. Returns true if it moved. */
  move(p: { x: number; z: number }, dx: number, dz: number): boolean {
    let x = p.x + dx, z = p.z + dz;
    for (let pass = 0; pass < 2; pass++) for (const c of this.colliders) {
      const ox = x - c.x, oz = z - c.z, R = c.r + this.agentR, d2 = ox * ox + oz * oz;
      if (d2 < R * R) { const d = Math.sqrt(d2) || 1e-4; x = c.x + (ox / d) * R; z = c.z + (oz / d) * R; }
    }
    if (this.env.ground(x, z)) { const moved = x !== p.x || z !== p.z; p.x = x; p.z = z; return moved; }
    if (dx !== 0 && this.free(p.x + dx, p.z)) { p.x += dx; return true; }
    if (dz !== 0 && this.free(p.x, p.z + dz)) { p.z += dz; return true; }
    return false;
  }

  /** Nearest open cell centre to a point (spiral search), or null. */
  nearestOpen(x: number, z: number, maxR = 6): [number, number] | null {
    if (this.open(x, z)) return [x, z];
    const steps = Math.ceil(maxR / NAV_CELL);
    let best: [number, number] | null = null, bd = Infinity;
    for (let r = 1; r <= steps && !best; r++) {
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        const px = x + i * NAV_CELL, pz = z + j * NAV_CELL;
        if (!this.open(px, pz)) continue;
        const d = i * i + j * j;
        if (d < bd) { bd = d; const k = this.cell(px, pz); best = [this.cx(k), this.cz(k)]; }
      }
    }
    return best;
  }

  /** Straight walk possible between two points (sampled on the grid). */
  clear(ax: number, az: number, bx: number, bz: number): boolean {
    const d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(d / (NAV_CELL * 0.5)));
    for (let i = 0; i <= n; i++) { const t = i / n; if (!this.open(ax + (bx - ax) * t, az + (bz - az) * t)) return false; }
    return true;
  }

  /** A* from a to b. Returns waypoints (excluding the start), or null when unreachable. */
  path(ax: number, az: number, bx: number, bz: number): [number, number][] | null {
    const start = this.nearestOpen(ax, az, 3), goal = this.nearestOpen(bx, bz, 6);
    if (!start || !goal) return null;
    const exact = this.open(bx, bz);
    const s = this.cell(start[0], start[1]), e = this.cell(goal[0], goal[1]);
    if (s === e) return [exact ? [bx, bz] : goal];
    if (this.clear(start[0], start[1], goal[0], goal[1])) return [exact ? [bx, bz] : goal];
    const n = this.n, run = ++this.run;
    const { g, from, stamp, closed, grid } = this;
    const ex = e % n, ez = Math.floor(e / n);
    const h = (k: number): number => { const dx = Math.abs((k % n) - ex), dz = Math.abs(Math.floor(k / n) - ez); return (dx + dz + (SQRT2 - 2) * Math.min(dx, dz)) * 1.001; };
    // binary heap of [f, cell]
    const hk: number[] = [], hf: number[] = [];
    const push = (k: number, f: number): void => {
      let i = hk.length; hk.push(k); hf.push(f);
      while (i > 0) { const p = (i - 1) >> 1; if (hf[p] <= f) break; hk[i] = hk[p]; hf[i] = hf[p]; i = p; }
      hk[i] = k; hf[i] = f;
    };
    const pop = (): number => {
      const top = hk[0], lk = hk.pop()!, lf = hf.pop()!;
      const len = hk.length;
      if (len) {
        let i = 0;
        for (;;) {
          let c = i * 2 + 1; if (c >= len) break;
          if (c + 1 < len && hf[c + 1] < hf[c]) c++;
          if (hf[c] >= lf) break;
          hk[i] = hk[c]; hf[i] = hf[c]; i = c;
        }
        hk[i] = lk; hf[i] = lf;
      }
      return top;
    };
    g[s] = 0; from[s] = -1; stamp[s] = run; push(s, h(s));
    let found = false, guard = 0;
    while (hk.length && guard++ < 60000) {
      const k = pop();
      if (closed[k] === run) continue;
      closed[k] = run;
      if (k === e) { found = true; break; }
      const ki = k % n, kj = Math.floor(k / n);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const i = ki + di, j = kj + dj;
        if (i < 0 || j < 0 || i >= n || j >= n) continue;
        const q = j * n + i;
        if (!grid[q] || closed[q] === run) continue;
        if (di && dj && (!grid[kj * n + i] || !grid[j * n + ki])) continue; // no corner cutting
        const ng = g[k] + (di && dj ? SQRT2 : 1);
        if (stamp[q] !== run || ng < g[q]) { g[q] = ng; from[q] = k; stamp[q] = run; push(q, ng + h(q)); }
      }
    }
    if (!found) return null;
    const cells: number[] = [];
    for (let k = e; k !== -1; k = from[k]) cells.push(k);
    cells.reverse();
    // string pulling
    const pts: [number, number][] = cells.map(k => [this.cx(k), this.cz(k)]);
    const out: [number, number][] = [];
    let a = 0;
    while (a < pts.length - 1) {
      let b = pts.length - 1;
      while (b > a + 1 && !this.clear(pts[a][0], pts[a][1], pts[b][0], pts[b][1])) b--;
      out.push(pts[b]);
      a = b;
    }
    if (exact) out[out.length - 1] = [bx, bz];
    return out;
  }
}
