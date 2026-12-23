/** Letters of the spelling garden, painted once each in the type the children learn to read with. */
import * as THREE from 'three';

const SIZE = 256;
const cache = new Map<string, { t: THREE.CanvasTexture; draw(): void }>();
let asked = false;

/**
 * One letter on nothing. `on: 'line'` keeps it on the writing line (b, p and g go up and down as in a word), `'own'`
 * puts its own middle in the middle of the square, as on a flower.
 */
export function letterTexture(l: string, ink: string, on: 'line' | 'own' = 'line'): THREE.CanvasTexture {
  const key = l + ink + on, old = cache.get(key);
  if (old) return old.t;
  const cv = document.createElement('canvas');
  cv.width = cv.height = SIZE;
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const draw = (): void => {
    const c = cv.getContext('2d');
    if (!c) return;
    c.clearRect(0, 0, SIZE, SIZE);
    c.font = "700 208px 'Andika', ui-rounded, 'Trebuchet MS', sans-serif";
    c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = ink;
    const m = c.measureText(l), up = m.actualBoundingBoxAscent ?? 110, down = m.actualBoundingBoxDescent ?? 0;
    c.fillText(l, SIZE / 2, on === 'own' ? SIZE / 2 + (up - down) / 2 : SIZE * 0.69);
    t.needsUpdate = true;
  };
  draw();
  cache.set(key, { t, draw });
  // (painted before the type had arrived: once more when it is there)
  if (!asked && typeof document !== 'undefined' && document.fonts) {
    asked = true;
    void document.fonts.load("700 64px 'Andika'").then(() => { for (const q of cache.values()) q.draw(); }, () => undefined);
  }
  return t;
}

const plane = new THREE.PlaneGeometry(1, 1);
plane.userData.shared = true;

/** A letter to put on something: a square that faces +z and shows on top of what is right behind it. */
export function letterMesh(size: number, ink: string, on: 'line' | 'own' = 'line'): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> & { write(l: string): void } {
  const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false });
  const m = new THREE.Mesh(plane, mat) as unknown as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> & { write(l: string): void };
  m.scale.setScalar(size); m.visible = false; m.renderOrder = 2;
  m.write = (l: string): void => { m.visible = !!l; if (l) { mat.map = letterTexture(l, ink, on); mat.needsUpdate = true; } };
  return m;
}
