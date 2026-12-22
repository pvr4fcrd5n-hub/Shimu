/**
 * Terrain: turns an IslandDef into a height field, a painted ground texture (grass, sand, paths,
 * plazas drawn on a canvas), the ground mesh and a shore-distance texture for the sea shader.
 * Pure helpers (field/height/noise) are exported for nav and tests.
 */
import * as THREE from 'three';
import type { IslandDef, PathDef } from '../../data/islandDef';
import { col, mix } from '../kit/palette';
import { softMaterial } from '../kit/material';
import { GroundShade } from './shade';
import { createPondMaterial } from '../render/water';

export const SEA_Y = 0;
export const LAND_Y = 1;
export const SAND_Y = 0.5;
export const POND_Y = 0.84;
const CELL = 0.5;

// ───────────────────────── noise ─────────────────────────

function hash2(ix: number, iz: number, seed: number): number {
  let h = (ix * 374761393 + iz * 668265263 + seed * 1442695041) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return ((h >>> 0) % 100000) / 100000;
}

export function vnoise(x: number, z: number, seed: number): number {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz, seed), b = hash2(ix + 1, iz, seed), c = hash2(ix, iz + 1, seed), d = hash2(ix + 1, iz + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm(x: number, z: number, seed: number, oct = 3): number {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += vnoise(x * f, z * f, seed + i * 17) * a; n += a; a *= 0.5; f *= 2.03; }
  return s / n;
}

/**
 * `vnoise` for points visited in order (a grid): the corners of a cell are worked out once, not again at
 * every point in it. The numbers are the same.
 */
export function gridNoise(seed: number): (x: number, z: number) => number {
  let ci = NaN, cj = NaN, a = 0, b = 0, c = 0, d = 0;
  return (x, z) => {
    const ix = Math.floor(x), iz = Math.floor(z);
    if (ix !== ci || iz !== cj) {
      ci = ix; cj = iz;
      a = hash2(ix, iz, seed); b = hash2(ix + 1, iz, seed); c = hash2(ix, iz + 1, seed); d = hash2(ix + 1, iz + 1, seed);
    }
    const fx = x - ix, fz = z - iz, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}

/** `fbm` for points visited in order. */
export function gridFbm(seed: number, oct = 3): (x: number, z: number) => number {
  const waves = Array.from({ length: oct }, (_, i) => gridNoise(seed + i * 17));
  return (x, z) => {
    let s = 0, a = 0.5, f = 1, n = 0;
    for (let i = 0; i < oct; i++) { s += waves[i]!(x * f, z * f) * a; n += a; a *= 0.5; f *= 2.03; }
    return s / n;
  };
}

/** Plain distance (`Math.hypot` guards against numbers no island has, and is many times slower). */
const dist = (x: number, z: number): number => Math.sqrt(x * x + z * z);

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function smax(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
}

// ───────────────────────── field and height ─────────────────────────

/** Signed "distance" to the shoreline: > 0 on land, < 0 in the sea (approximate). */
export function landField(def: IslandDef, x: number, z: number, noise?: (x: number, z: number) => number): number {
  let f = -1e9;
  for (const b of def.land) f = smax(f, b.r - dist(x - b.x, z - b.z), 4);
  const u = x * 0.11 + 31, v = z * 0.11 - 7;
  return f + ((noise ? noise(u, v) : fbm(u, v, def.seed)) - 0.5) * 2.4;
}

function beachZone(def: IslandDef, x: number, z: number): number {
  let k = 0;
  if (def.beachZones) for (const b of def.beachZones) k = Math.max(k, smooth(b.r, b.r - 3.5, dist(x - b.x, z - b.z)));
  return k;
}

/** Width of the eased rim around a levelled pad. */
const LEVEL_RIM = 1.6;
/** Levelled pad -> the height it is levelled to (the highest unlevelled ground under it). */
const levelCache = new WeakMap<object, number>();
function padLevel(def: IslandDef, p: NonNullable<IslandDef['pads']>[number]): number {
  let y = levelCache.get(p);
  if (y === undefined) {
    y = -1e9;
    for (let r = 0; r <= p.r + 1e-6; r += p.r / 8) for (let a = 0; a < 32; a++) {
      const x = p.x + Math.cos((a / 32) * Math.PI * 2) * r, z = p.z + Math.sin((a / 32) * Math.PI * 2) * r;
      y = Math.max(y, heightFromField(def, landField(def, x, z), x, z, false));
    }
    levelCache.set(p, y);
  }
  return y;
}

export function heightFromField(def: IslandDef, f: number, x: number, z: number, levelPads = true): number {
  let y: number;
  if (f <= 0) y = Math.max(-1.9, f * 0.34);
  else if (f < def.beach) { const t = 1 - f / def.beach; y = SAND_Y * (1 - t * t); }
  else {
    const g = (f - def.beach) * (1 - beachZone(def, x, z));
    y = SAND_Y + (LAND_Y - SAND_Y) * smooth(0, 1.15, g);
  }
  if (def.hills) for (const h of def.hills) {
    const t0 = Math.max(0, 1 - dist(x - h.x, z - h.z) / h.r);
    const t = h.flat ? Math.min(1, t0 / (1 - Math.min(0.95, h.flat))) : t0;
    if (t > 0) y += h.h * Math.pow(t * t * (3 - 2 * t), 0.55 + (h.soft ?? 0.5));
  }
  if (def.ponds) for (const p of def.ponds) {
    const d = dist(x - p.x, z - p.z);
    if (d < p.r + 0.8) y += (0.4 - y) * smooth(p.r + 0.7, p.r - 0.7, d);
  }
  if (levelPads && def.pads) for (const p of def.pads) {
    if (!p.level) continue;
    const k = smooth(p.r + LEVEL_RIM, p.r + 0.15, dist(x - p.x, z - p.z));
    if (k > 0) y += (padLevel(def, p) - y) * k;
  }
  return y;
}

// ───────────────────────── paths ─────────────────────────

/** Catmull-Rom resample of a polyline (smooth, organic paths). */
export function smoothPath(pts: [number, number][], step = 0.35): [number, number][] {
  if (pts.length < 3) return densify(pts, step);
  const v = pts.map(p => new THREE.Vector3(p[0], 0, p[1]));
  const curve = new THREE.CatmullRomCurve3(v, false, 'centripetal', 0.5);
  const n = Math.max(4, Math.ceil(curve.getLength() / step));
  return curve.getSpacedPoints(n).map(p => [p.x, p.z] as [number, number]);
}

function densify(pts: [number, number][], step: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
    for (let j = 0; j < n; j++) out.push([ax + ((bx - ax) * j) / n, az + ((bz - az) * j) / n]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export type GroundKind = 'sea' | 'wet' | 'sand' | 'bank' | 'grass' | 'path' | 'pad' | 'pond';

export interface Terrain {
  def: IslandDef;
  half: number;
  n: number;
  heights: Float32Array;
  field: Float32Array;
  mesh: THREE.Mesh;
  /** Still-water discs for ponds (add to the scene with the ground). */
  ponds: THREE.Mesh[];
  sdf: THREE.DataTexture;
  paths: { def: PathDef; pts: [number, number][] }[];
  /** The soft shade of what stands on the ground (painted by the island, which knows what does). */
  shade: GroundShade;
  heightAt(x: number, z: number): number;
  fieldAt(x: number, z: number): number;
  kindAt(x: number, z: number): GroundKind;
  /** Distance to the nearest path centre line minus its half width (< 0 = on a path). */
  pathDist(x: number, z: number): number;
  dispose(): void;
}

export function buildTerrain(def: IslandDef, texSize = 2048): Terrain {
  const half = def.half;
  const n = Math.round((half * 2) / CELL) + 1;
  const heights = new Float32Array(n * n);
  const field = new Float32Array(n * n);
  const shore = gridFbm(def.seed);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = -half + i * CELL, z = -half + j * CELL;
    const f = landField(def, x, z, shore);
    field[j * n + i] = f;
    heights[j * n + i] = heightFromField(def, f, x, z);
  }
  const sample = (arr: Float32Array, x: number, z: number): number => {
    const gx = Math.min(n - 1.001, Math.max(0, (x + half) / CELL)), gz = Math.min(n - 1.001, Math.max(0, (z + half) / CELL));
    const i = Math.floor(gx), j = Math.floor(gz), u = gx - i, v = gz - j;
    const a = arr[j * n + i], b = arr[j * n + i + 1], c = arr[(j + 1) * n + i], d = arr[(j + 1) * n + i + 1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const heightAt = (x: number, z: number): number => sample(heights, x, z);
  const fieldAt = (x: number, z: number): number => sample(field, x, z);

  const paths = def.paths.map(p => ({ def: p, pts: smoothPath(p.pts) }));
  const pathDist = (x: number, z: number): number => {
    let best = 1e9;
    for (const p of paths) {
      const hw = p.def.w / 2;
      for (let i = 0; i < p.pts.length; i += 2) {
        const d = dist(x - p.pts[i][0], z - p.pts[i][1]) - hw;
        if (d < best) best = d;
      }
    }
    return best;
  };
  const padAt = (x: number, z: number): boolean => !!def.pads?.some(p => Math.hypot(x - p.x, z - p.z) < p.r);
  const pondAt = (x: number, z: number): boolean => !!def.ponds?.some(p => Math.hypot(x - p.x, z - p.z) < p.r);
  const kindAt = (x: number, z: number): GroundKind => {
    const y = heightAt(x, z);
    if (pondAt(x, z)) return 'pond';
    if (y < 0.02) return 'sea';
    if (padAt(x, z)) return 'pad';
    if (pathDist(x, z) < 0) return 'path';
    if (y < 0.12) return 'wet';
    if (y < 0.58) return 'sand';
    if (y < 0.95) return 'bank';
    return 'grass';
  };

  // ── ground mesh ──
  const pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i;
    const x = -half + i * CELL, z = -half + j * CELL;
    pos[k * 3] = x; pos[k * 3 + 1] = heights[k]; pos[k * 3 + 2] = z;
    const hl = heights[j * n + Math.max(0, i - 1)], hr = heights[j * n + Math.min(n - 1, i + 1)];
    const hu = heights[Math.max(0, j - 1) * n + i], hd = heights[Math.min(n - 1, j + 1) * n + i];
    const nx = hl - hr, nz = hu - hd, ny = 2 * CELL;
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz);
    nor[k * 3] = nx / l; nor[k * 3 + 1] = ny / l; nor[k * 3 + 2] = nz / l;
    uv[k * 2] = i / (n - 1); uv[k * 2 + 1] = j / (n - 1);
  }
  const idx = new Uint32Array((n - 1) * (n - 1) * 6);
  let q = 0;
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d;
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geom.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geom.setIndex(new THREE.BufferAttribute(idx, 1));
  geom.computeBoundingSphere();

  const canvas = paintGround(def, paths, texSize, heightAt);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  const shade = new GroundShade(half);
  const mat = softMaterial({ map: tex, vertexColors: false, rim: 0.35, shade: shade.tex });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.receiveShadow = true;
  mesh.name = 'ground';

  // ── shore distance texture for the sea ──
  const S = 256;
  const data = new Uint8Array(S * S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = -half + ((i + 0.5) / S) * half * 2, z = -half + ((j + 0.5) / S) * half * 2;
    data[j * S + i] = Math.round(Math.min(1, Math.max(0, (fieldAt(x, z) + 7) / 8)) * 255);
  }
  const sdf = new THREE.DataTexture(data, S, S, THREE.RedFormat, THREE.UnsignedByteType);
  sdf.magFilter = THREE.LinearFilter; sdf.minFilter = THREE.LinearFilter;
  sdf.wrapS = sdf.wrapT = THREE.ClampToEdgeWrapping;
  sdf.needsUpdate = true;

  const pondMat = createPondMaterial(def.colors.pond?.shallow ?? def.colors.shallow, def.colors.pond?.deep ?? def.colors.deep);
  const ponds = (def.ponds ?? []).map(p => {
    const R = p.r + 0.45;
    const geo = new THREE.CircleGeometry(R, 40).rotateX(-Math.PI / 2);
    // the pond shader reads the distance from the middle out of the uv: 1 = the bank (radius p.r)
    const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + (uv.getX(i) - 0.5) * (R / p.r), 0.5 + (uv.getY(i) - 0.5) * (R / p.r));
    const m = new THREE.Mesh(geo, pondMat);
    m.position.set(p.x, POND_Y, p.z);
    m.renderOrder = -4;
    return m;
  });

  return {
    def, half, n, heights, field, mesh, ponds, sdf, paths, shade, heightAt, fieldAt, kindAt, pathDist,
    dispose() { shade.dispose(); geom.dispose(); tex.dispose(); mat.dispose(); sdf.dispose(); pondMat.dispose(); ponds.forEach(m => m.geometry.dispose()); },
  };
}

// ───────────────────────── ground painting ─────────────────────────

function css(c: THREE.Color, a = 1): string {
  const h = c.getHexString('srgb');
  return a >= 1 ? '#' + h : `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`;
}

/** From light (0 … 1) to the byte a picture stores, as `getHex('srgb')` does, out of a table: the ground alone asks 800,000 times. */
let bytes: Uint8ClampedArray | null = null;
const LIGHTS = 8191;
function byteOf(v: number): number {
  if (!bytes) {
    const c = new THREE.Color();
    bytes = Uint8ClampedArray.from({ length: LIGHTS + 1 }, (_, i) => c.setRGB(0, 0, i / LIGHTS).getHex('srgb') & 255);
  }
  return bytes[v <= 0 ? 0 : v >= 1 ? LIGHTS : Math.round(v * LIGHTS)]!;
}

/** `c` a little lighter or darker: `offsetHSL(0, 0, by)` without going to a hue and back. */
function lighten(c: THREE.Color, by: number): void {
  const l = (Math.max(c.r, c.g, c.b) + Math.min(c.r, c.g, c.b)) / 2, to = Math.min(1, Math.max(0, l + by));
  const room = 1 - Math.abs(2 * l - 1), k = room > 1e-6 ? (1 - Math.abs(2 * to - 1)) / room : 1;
  c.r = to + (c.r - l) * k; c.g = to + (c.g - l) * k; c.b = to + (c.b - l) * k;
}

function paintGround(def: IslandDef, paths: { def: PathDef; pts: [number, number][] }[], size: number, heightAt: (x: number, z: number) => number): HTMLCanvasElement {
  const half = def.half;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const ppu = size / (half * 2);
  const X = (x: number): number => (x + half) * ppu;
  const Z = (z: number): number => (z + half) * ppu;
  const C = def.colors;

  // base colours at 512², from the height field
  const B = 512;
  const base = document.createElement('canvas');
  base.width = base.height = B;
  const bctx = base.getContext('2d')!;
  const img = bctx.createImageData(B, B);
  const grassA = col(C.grass), grassB = col(C.grass2), sand = col(C.sand), cliff = col(C.cliff);
  const sandLight = mix(C.sand, '#FFFFFF', 0.25), wet = mix(C.sand, '#B9905F', 0.42), seabed = mix(C.sand, C.shallow, 0.55);
  const hillTop = mix(C.grass, '#F4FFB8', 0.35);
  const rockCol = C.high ? col(C.high.rock) : null, snowCol = C.high ? col(C.high.snow) : null;
  const rockDark = C.high ? mix(C.high.rock, '#6F5BA8', 0.45) : null;
  const tmp2 = new THREE.Color();
  /** Rise per unit walked, from the height field. */
  const slopeAt = (x: number, z: number): number =>
    Math.hypot(heightAt(x + 0.5, z) - heightAt(x - 0.5, z), heightAt(x, z + 0.5) - heightAt(x, z - 0.5));
  /** Painted grass (blotches, blades, flowers) stops where the bare rock starts. */
  const grassTop = C.high ? C.high.rockAt - 0.15 : Infinity;
  const pondBank = mix(C.cliff, '#3F9E7A', 0.35), pondBed = mix(C.pond?.shallow ?? C.shallow, '#3FA6B8', 0.45);
  const tmp = new THREE.Color(), bank = new THREE.Color();
  const wide = gridFbm(def.seed + 3), fine = gridNoise(def.seed + 9);
  for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) {
    const x = -half + ((i + 0.5) / B) * half * 2, z = -half + ((j + 0.5) / B) * half * 2;
    const y = heightAt(x, z);
    const n1 = wide(x * 0.09, z * 0.09);
    const n2 = fine(x * 0.55, z * 0.55);
    let pond = 0;
    for (const p of def.ponds ?? []) pond = Math.max(pond, smooth(p.r + 0.9, p.r - 0.5, dist(x - p.x, z - p.z)));
    if (pond > 0.02 && y < 0.99) {
      const g = tmp.copy(grassA).lerp(grassB, 0.5);
      g.lerp(pondBank, smooth(0.0, 0.5, pond)).lerp(pondBed, smooth(0.45, 0.95, pond));
    }
    else if (y < 0.0) tmp.copy(wet).lerp(seabed, smooth(0, -0.7, y));
    else if (y < 0.13) tmp.copy(wet).lerp(sand, smooth(0.02, 0.13, y));
    else if (y < 0.56) tmp.copy(sand).lerp(sandLight, n2 * 0.5);
    else {
      const g = tmp.copy(grassA).lerp(grassB, smooth(0.38, 0.62, n1));
      g.lerp(hillTop, smooth(1.15, 2.2, y) * 0.8);
      lighten(g, (n2 - 0.5) * 0.035);
      if (C.high) {
        // mountain: steep faces are bare rock at any height; above the lines everything is rock, then
        // snow (which does not stick to the steep faces). The lines wander with the noise.
        const yy = y + (n1 - 0.5) * 0.7 + (n2 - 0.5) * 0.25;
        const steep = smooth(0.34, 0.62, slopeAt(x, z)) * smooth(1.0, 1.35, y);
        const strata = 0.5 + 0.5 * Math.sin(y * 9 + n1 * 5);          // level bands across a rock face
        const face = tmp2.copy(rockCol!).lerp(rockDark!, strata * 0.55 * steep);
        g.lerp(face, Math.max(steep, smooth(C.high.rockAt - 0.3, C.high.rockAt + 0.3, yy)));
        g.lerp(snowCol!, smooth(C.high.snowAt - 0.28, C.high.snowAt + 0.28, yy) * (1 - steep * 0.8));
      }
      if (y < 0.97) {
        const t = (y - 0.56) / 0.41;
        bank.copy(cliff).lerp(g, smooth(0.55, 1, t));
        tmp.copy(sand).lerp(bank, smooth(0, 0.22, t));
      }
    }
    const k = (j * B + i) * 4;
    img.data[k] = byteOf(tmp.r); img.data[k + 1] = byteOf(tmp.g); img.data[k + 2] = byteOf(tmp.b); img.data[k + 3] = 255;
  }
  bctx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(base, 0, 0, size, size);

  // deterministic scatter helper
  let seed = def.seed * 9973 + 11;
  const rnd = (): number => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const pathNear = (x: number, z: number, margin: number): boolean => {
    for (const p of paths) for (let i = 0; i < p.pts.length; i += 3) if (dist(x - p.pts[i][0], z - p.pts[i][1]) < p.def.w / 2 + margin) return true;
    return !!def.pads?.some(p => Math.hypot(x - p.x, z - p.z) < p.r + margin);
  };

  // grass: soft lighter blotches, blade tufts and tiny flowers
  const area = (half * 2) * (half * 2);
  ctx.lineCap = 'round';
  const blotch = [css(mix(C.grass, '#FFFFD0', 0.5), 0.1), css(mix(C.grass2, '#2E8F6A', 0.3), 0.08)] as const;
  const blade = [css(mix(C.grass2, '#2E8F6A', 0.35), 0.5), css(mix(C.grass, '#FFFFD0', 0.55), 0.6)] as const;
  const speck = [css(mix(C.sand, '#A9784A', 0.5), 0.28), css(col('#FFFFFF'), 0.4)] as const;
  for (let i = 0; i < area * 0.5; i++) {
    const x = (rnd() * 2 - 1) * half, z = (rnd() * 2 - 1) * half;
    const y = heightAt(x, z);
    if (y < 0.98 || y > grassTop) continue;
    const r = (0.5 + rnd() * 1.1) * ppu;
    ctx.fillStyle = rnd() < 0.5 ? blotch[0] : blotch[1];
    ctx.beginPath(); ctx.ellipse(X(x), Z(z), r, r * (0.5 + rnd() * 0.4), rnd() * 3.1, 0, 6.3); ctx.fill();
  }
  for (let i = 0; i < area * 2.4; i++) {
    const x = (rnd() * 2 - 1) * half, z = (rnd() * 2 - 1) * half;
    const yb = heightAt(x, z);
    if (yb < 0.99 || yb > grassTop) continue;
    const px = X(x), pz = Z(z), s = ppu * (0.1 + rnd() * 0.09);
    ctx.strokeStyle = rnd() < 0.6 ? blade[0] : blade[1];
    ctx.lineWidth = Math.max(1, ppu * 0.035);
    ctx.beginPath();
    ctx.moveTo(px - s * 0.5, pz); ctx.lineTo(px - s * 0.7, pz - s);
    ctx.moveTo(px, pz); ctx.lineTo(px, pz - s * 1.25);
    ctx.moveTo(px + s * 0.5, pz); ctx.lineTo(px + s * 0.7, pz - s);
    ctx.stroke();
  }
  const petals = ['#FFFFFF', '#FFF3A6', '#FFC2DA', '#D9C8FF'];
  for (let i = 0; i < area * 0.2; i++) {
    const x = (rnd() * 2 - 1) * half, z = (rnd() * 2 - 1) * half;
    const yf = heightAt(x, z);
    if (yf < 0.99 || yf > grassTop || pathNear(x, z, 0.3)) continue;
    const px = X(x), pz = Z(z), r = ppu * 0.06;
    ctx.fillStyle = petals[Math.floor(rnd() * petals.length)];
    for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283; ctx.beginPath(); ctx.arc(px + Math.cos(a) * r, pz + Math.sin(a) * r, r * 0.75, 0, 6.3); ctx.fill(); }
    ctx.fillStyle = '#FFD25E'; ctx.beginPath(); ctx.arc(px, pz, r * 0.6, 0, 6.3); ctx.fill();
  }

  // sand: speckles and soft ripples
  for (let i = 0; i < area * 1.5; i++) {
    const x = (rnd() * 2 - 1) * half, z = (rnd() * 2 - 1) * half;
    const y = heightAt(x, z);
    if (y < 0.06 || y > 0.55) continue;
    ctx.fillStyle = rnd() < 0.5 ? speck[0] : speck[1];
    ctx.beginPath(); ctx.arc(X(x), Z(z), ppu * (0.025 + rnd() * 0.035), 0, 6.3); ctx.fill();
  }

  // mountain: flecks and cracks on the bare rock, sparkles and soft blue drifts on the snow
  if (C.high) {
    const H = C.high;
    const crack = css(mix(H.rock, '#5E4B96', 0.55), 0.35), fleck = [css(mix(H.rock, '#5E4B96', 0.5), 0.22), css(col('#FFFFFF'), 0.3)] as const;
    const hollow = css(mix(H.snow, '#9DB6F2', 0.5), 0.16), spark = [css(col('#FFFFFF'), 0.9), css(col('#BFD0FF'), 0.55)] as const;
    for (let i = 0; i < area * 1.6; i++) {
      const x = (rnd() * 2 - 1) * half, z = (rnd() * 2 - 1) * half;
      const y = heightAt(x, z);
      if (y < 1.2) continue;
      const steep = slopeAt(x, z) > 0.45;
      const snow = y > H.snowAt + 0.25 && !steep, rock = !snow && (steep || y > H.rockAt + 0.2);
      const px = X(x), pz = Z(z);
      if (rock) {
        if (rnd() < 0.35) {           // a short crack
          ctx.strokeStyle = crack; ctx.lineWidth = Math.max(1, ppu * 0.03);
          const a = rnd() * 3.14, l = ppu * (0.15 + rnd() * 0.3);
          ctx.beginPath(); ctx.moveTo(px, pz); ctx.lineTo(px + Math.cos(a) * l, pz + Math.sin(a) * l * 0.5); ctx.stroke();
        } else {
          ctx.fillStyle = rnd() < 0.5 ? fleck[0] : fleck[1];
          ctx.beginPath(); ctx.ellipse(px, pz, ppu * (0.04 + rnd() * 0.08), ppu * (0.03 + rnd() * 0.05), rnd() * 3, 0, 6.3); ctx.fill();
        }
      } else if (snow) {
        if (rnd() < 0.12) {           // a soft blue hollow
          ctx.fillStyle = hollow;
          ctx.beginPath(); ctx.ellipse(px, pz, ppu * (0.4 + rnd() * 0.7), ppu * (0.18 + rnd() * 0.25), rnd() * 3, 0, 6.3); ctx.fill();
        } else {
          ctx.fillStyle = rnd() < 0.5 ? spark[0] : spark[1];
          ctx.beginPath(); ctx.arc(px, pz, ppu * (0.015 + rnd() * 0.02), 0, 6.3); ctx.fill();
        }
      }
    }
  }

  // paths
  const trace = (pts: [number, number][]): void => {
    ctx.beginPath();
    ctx.moveTo(X(pts[0][0]), Z(pts[0][1]));
    for (let i = 1; i < pts.length; i++) ctx.lineTo(X(pts[i][0]), Z(pts[i][1]));
  };
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (const p of paths) {
    if (p.def.kind !== 'sand') continue;
    trace(p.pts); ctx.strokeStyle = css(mix(C.path, '#A46F3F', 0.42), 0.55); ctx.lineWidth = (p.def.w + 0.42) * ppu; ctx.stroke();
  }
  for (const p of paths) {
    if (p.def.kind !== 'sand') continue;
    trace(p.pts); ctx.strokeStyle = css(col(C.path)); ctx.lineWidth = p.def.w * ppu; ctx.stroke();
  }
  for (const p of paths) {
    if (p.def.kind !== 'sand') continue;
    trace(p.pts); ctx.strokeStyle = css(mix(C.path, '#FFFFFF', 0.4)); ctx.lineWidth = p.def.w * 0.5 * ppu; ctx.stroke();
  }
  for (const p of paths) {
    if (p.def.kind === 'sand') {
      // pebbles and worn spots
      for (let i = 0; i < p.pts.length; i += 2) {
        const [x, z] = p.pts[i];
        for (let k = 0; k < 2; k++) {
          const a = rnd() * 6.283, d = rnd() * p.def.w * 0.46;
          ctx.fillStyle = rnd() < 0.5 ? css(mix(C.path, '#A46F3F', 0.4), 0.45) : css(col('#FFFFFF'), 0.55);
          ctx.beginPath(); ctx.ellipse(X(x + Math.cos(a) * d), Z(z + Math.sin(a) * d), ppu * (0.05 + rnd() * 0.07), ppu * (0.04 + rnd() * 0.04), rnd() * 3, 0, 6.3); ctx.fill();
        }
      }
    } else if (p.def.kind === 'stone') {
      const stone = col('#EDE6F2');
      let acc = 0;
      for (let i = 1; i < p.pts.length; i++) {
        acc += Math.hypot(p.pts[i][0] - p.pts[i - 1][0], p.pts[i][1] - p.pts[i - 1][1]);
        if (acc < 0.95) continue;
        acc = 0;
        const [x, z] = p.pts[i];
        const ang = Math.atan2(p.pts[i][1] - p.pts[i - 1][1], p.pts[i][0] - p.pts[i - 1][0]);
        const off = (rnd() - 0.5) * p.def.w * 0.3;
        const cx = X(x - Math.sin(ang) * off), cz = Z(z + Math.cos(ang) * off);
        const rw = ppu * p.def.w * (0.3 + rnd() * 0.08), rh = ppu * (0.3 + rnd() * 0.08);
        let tilt = ang + 1.57 + (rnd() - 0.5) * 0.3, rx = rw, ry = rh;
        const tone = rnd();
        rnd();   // (keeps the random sequence of the rest of the texture as it was)
        // The texture is painted from above, so on a slope a stone would be smeared into a tall oval
        // (worst on a face that looks at the camera). There it becomes a smaller step stone, squashed
        // along the slope. Its long axis lies across the path: test the centre and both ends (a stone
        // on a crest drapes over the riser beside it).
        const sx = x - Math.sin(ang) * off, sz = z + Math.cos(ang) * off, ex = -Math.sin(ang) * (rw / ppu), ez = Math.cos(ang) * (rw / ppu);
        const sl = Math.max(slopeAt(sx, sz), slopeAt(sx + ex, sz + ez), slopeAt(sx - ex, sz - ez));
        if (sl > 0.28) {
          const gx = heightAt(sx + 0.5, sz) - heightAt(sx - 0.5, sz), gz = heightAt(sx, sz + 0.5) - heightAt(sx, sz - 0.5);
          const k = Math.min(1, (sl - 0.28) / 0.3), r0 = ppu * (0.34 + (1 - k) * 0.12);
          tilt = Math.atan2(gz, gx); rx = r0 / (1 + sl); ry = Math.max(r0, rw * (1 - k * 0.55));
        }
        // On the mountain (pale rock and snow) the stones are pale lavender, a little deeper than the
        // snow so the path still reads (snow is never grey)
        const high = C.high && heightAt(x, z) > C.high.rockAt - 0.2;
        ctx.fillStyle = high ? css(mix(stone, '#A898DC', 0.45), 0.4) : css(mix(stone, '#8C7BA8', 0.5), 0.5);
        ctx.beginPath(); ctx.ellipse(cx, cz + ppu * 0.05, rx, ry, tilt, 0, 6.3); ctx.fill();
        ctx.fillStyle = css(high ? mix(stone, '#C7B8F0', 0.35 + tone * 0.2) : mix(stone, C.path, tone * 0.3));
        ctx.beginPath(); ctx.ellipse(cx, cz, rx, ry, tilt, 0, 6.3); ctx.fill();
      }
    } else {
      // planks across the path direction
      let acc = 0;
      for (let i = 1; i < p.pts.length; i++) {
        acc += Math.hypot(p.pts[i][0] - p.pts[i - 1][0], p.pts[i][1] - p.pts[i - 1][1]);
        if (acc < 0.42) continue;
        acc = 0;
        const [x, z] = p.pts[i];
        const ang = Math.atan2(p.pts[i][1] - p.pts[i - 1][1], p.pts[i][0] - p.pts[i - 1][0]);
        ctx.save(); ctx.translate(X(x), Z(z)); ctx.rotate(ang);
        ctx.fillStyle = css(mix('#E6BE8E', '#C9976B', rnd() * 0.6));
        ctx.strokeStyle = css(col('#A8774F'), 0.7); ctx.lineWidth = ppu * 0.03;
        const w = ppu * 0.36, h = ppu * p.def.w;
        ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, ppu * 0.06); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    }
  }

  // pads
  for (const pad of def.pads ?? []) {
    const cx = X(pad.x), cz = Z(pad.z), R = pad.r * ppu;
    if (pad.kind === 'plaza') {
      const baseC = col(C.plaza ?? '#FFEFD6');
      ctx.fillStyle = css(mix(baseC, '#B08A6A', 0.45), 0.6);
      ctx.beginPath(); ctx.arc(cx, cz, R + ppu * 0.28, 0, 6.3); ctx.fill();
      ctx.fillStyle = css(mix(baseC, '#B98F6C', 0.5));
      ctx.beginPath(); ctx.arc(cx, cz, R, 0, 6.3); ctx.fill();
      // concentric cobbles
      const tints = [baseC, mix(baseC, '#FFB98F', 0.55), mix(baseC, '#FFFFFF', 0.4), mix(baseC, '#C3AEF0', 0.45), mix(baseC, '#FFD98A', 0.5), mix(baseC, '#FFA9B8', 0.35)];
      const ringW = 0.62;
      for (let r = pad.r - ringW * 0.55, ri = 0; r > 0.25; r -= ringW, ri++) {
        const count = Math.max(5, Math.round((r * 6.283) / 0.78));
        for (let k = 0; k < count; k++) {
          const a = ((k + (ri % 2) * 0.5) / count) * 6.283;
          ctx.save();
          ctx.translate(cx + Math.cos(a) * r * ppu, cz + Math.sin(a) * r * ppu);
          ctx.rotate(a + Math.PI / 2);
          const w = ((r * 6.283) / count) * ppu * 0.86, h = ringW * ppu * 0.84;
          ctx.fillStyle = css(tints[Math.floor(rnd() * tints.length)]);
          ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, Math.min(w, h) * 0.38); ctx.fill();
          ctx.restore();
        }
      }
      // rim stones
      ctx.strokeStyle = css(mix(baseC, '#FFFFFF', 0.6)); ctx.lineWidth = ppu * 0.16;
      ctx.beginPath(); ctx.arc(cx, cz, R - ppu * 0.03, 0, 6.3); ctx.stroke();
    } else if (pad.kind === 'wood') {
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cz, R, 0, 6.3); ctx.clip();
      for (let x = -R; x < R; x += ppu * 0.5) {
        ctx.fillStyle = css(mix('#E6BE8E', '#C9976B', rnd() * 0.7));
        ctx.fillRect(cx + x, cz - R, ppu * 0.47, R * 2);
      }
      ctx.restore();
      ctx.strokeStyle = css(col('#A8774F')); ctx.lineWidth = ppu * 0.14;
      ctx.beginPath(); ctx.arc(cx, cz, R, 0, 6.3); ctx.stroke();
    } else {
      ctx.fillStyle = css(mix('#EDE6F2', '#8C7BA8', 0.35));
      ctx.beginPath(); ctx.arc(cx, cz, R, 0, 6.3); ctx.fill();
      for (let k = 0; k < pad.r * pad.r * 3; k++) {
        const a = rnd() * 6.283, d = Math.sqrt(rnd()) * (pad.r - 0.3);
        ctx.fillStyle = css(mix('#EDE6F2', '#FFFFFF', rnd() * 0.6));
        ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * d * ppu, cz + Math.sin(a) * d * ppu, ppu * (0.25 + rnd() * 0.2), ppu * (0.2 + rnd() * 0.12), rnd() * 3, 0, 6.3); ctx.fill();
      }
    }
  }
  return canvas;
}
