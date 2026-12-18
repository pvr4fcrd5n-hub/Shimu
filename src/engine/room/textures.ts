/**
 * Tiny textures for the room's soft decals (shadows, light pools, footprint tiles, the sun patch),
 * computed pixel by pixel once (no canvas filters: they are missing on older iPads).
 * White with alpha: the decal's colour comes from its material / instance colour.
 */
import * as THREE from 'three';

const cache = new Map<string, THREE.Texture>();

const smooth = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Signed distance to a rounded box centred on 0 (half size b, corner r). */
const sdBox = (x: number, y: number, b: number, r: number): number => {
  const qx = Math.abs(x) - b + r, qy = Math.abs(y) - b + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
};

/** `alpha(u, v)` with u, v in [-1, 1]. */
function make(key: string, size: number, alpha: (u: number, v: number) => number): THREE.Texture {
  let t = cache.get(key);
  if (t) return t;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = ((x + 0.5) / size) * 2 - 1, v = ((y + 0.5) / size) * 2 - 1;
    const i = (y * size + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = 255;
    data[i + 3] = Math.round(Math.min(1, Math.max(0, alpha(u, v))) * 255);
  }
  t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  cache.set(key, t);
  return t;
}

/** Radial falloff (centre opaque → edge clear), for light pools and halos. */
export const radialTex = (): THREE.Texture => make('radial', 128, (u, v) => {
  const r = Math.hypot(u, v);
  return Math.pow(Math.max(0, 1 - r), 1.6);
});

/** Soft rounded square, for contact shadows under pieces. */
export const softRectTex = (): THREE.Texture => make('softrect', 64, (u, v) => 1 - smooth(-0.32, 0.22, sdBox(u, v, 0.72, 0.35)));

/** Rounded tile with a brighter rim, for footprint tiles while decorating. */
export const tileTex = (): THREE.Texture => make('tile', 128, (u, v) => {
  const d = sdBox(u, v, 0.9, 0.34);
  const inside = 1 - smooth(-0.015, 0.015, d);
  const rim = 1 - smooth(0.06, 0.1, Math.abs(d + 0.1));
  return inside * (0.55 + 0.45 * rim);
});

/** Four soft window panes: the patch of sun the window throws on the floor. */
export const panesTex = (): THREE.Texture => make('panes', 128, (u, v) => {
  let a = 0;
  for (const cx of [-0.42, 0.42]) for (const cy of [-0.42, 0.42]) a = Math.max(a, 1 - smooth(-0.1, 0.06, sdBox(u - cx, v - cy, 0.36, 0.12)));
  return a;
});
