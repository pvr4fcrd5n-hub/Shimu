/**
 * What a chat in English asks for (src/data/chats): one thing of the lessons, or up to five of them together, painted in
 * a colour. Stands on y = 0, its middle over the origin; `r` is the radius of the ball that holds it.
 */
import * as THREE from 'three';
import type { Hex } from '../../core/types';
import type { ChatColor } from '../../data/schema';
import { thingObject, type Thing } from './things';

export const CHAT_PAINT: Readonly<Record<ChatColor, Hex>> = {
  red: '#E8505B', orange: '#FF9A4D', yellow: '#FFD23F', green: '#63BE6B', blue: '#4C8FE0', purple: '#9A78DE', pink: '#FF8FB8', brown: '#9C6B48', white: '#FFFFFF', black: '#4A4458',
};
/** Where each one stands, in widths of one: near each other, never one behind the other. */
const PLACES: readonly (readonly [x: number, z: number, turn: number])[][] = [
  [[0, 0, 0]],
  [[-0.54, 0.04, 0.2], [0.54, -0.04, -0.25]],
  [[-0.56, 0.3, 0.2], [0.56, 0.3, -0.25], [0, -0.52, 0.1]],
  [[-0.6, 0.42, 0.2], [0.6, 0.42, -0.25], [-0.6, -0.56, 0.35], [0.6, -0.56, -0.1]],
  [[-1.08, 0.42, 0.25], [0, 0.5, -0.1], [1.08, 0.42, -0.3], [-0.55, -0.52, 0.1], [0.55, -0.52, -0.2]],
];

export interface ThingSet { obj: THREE.Group; r: number; first: Thing; dispose(): void }

const ROWS = [[1], [2], [1, 2], [2, 2], [2, 3]] as const;
/**
 * For a small picture: three or more are counted at a glance when none stands behind another, so they go as the dots
 * of a die, all seen from the same side. `right` and `up`: how the picture is seen.
 */
export function asOnADie(set: ThingSet, right: THREE.Vector3, up: THREE.Vector3): void {
  const all = set.obj.children, v = new THREE.Vector3(); let w = 0, h = 0, k = 0;
  for (const o of all) { o.position.set(0, 0, 0); o.rotation.y = 0; }
  set.obj.updateMatrixWorld(true);
  all[0]!.traverse(o => {
    const m = o as THREE.Mesh, P = m.isMesh ? m.geometry.getAttribute('position') : null; if (!P) return;
    for (let i = 0; i < P.count; i += 3) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); w = Math.max(w, Math.abs(v.dot(right))); h = Math.max(h, v.dot(up)); }
  });
  (ROWS[Math.min(5, all.length) - 1] ?? [all.length]).forEach((n, row) => { for (let i = 0; i < n; i++) all[k++]?.position.addScaledVector(right, (i - (n - 1) / 2) * w * 2.1).addScaledVector(up, -row * h * 1.12); });
}

export function thingSet(is: string, n = 1, color?: ChatColor, shadows = true): ThingSet | null {
  const places = PLACES[Math.min(5, Math.max(1, Math.floor(n))) - 1]!, made: Thing[] = [], obj = new THREE.Group();
  const box = new THREE.Box3(), size = new THREE.Vector3();
  for (let i = 0; i < places.length; i++) {
    const t = thingObject(is, { shadows, seed: 3 + i, ...(color ? { color: CHAT_PAINT[color] } : {}) });
    if (!t) { made.forEach(m => m.dispose()); return null; }
    made.push(t);
  }
  box.setFromObject(made[0]!.obj).getSize(size);
  // (round things a little closer: their boxes have empty corners)
  const step = Math.max(size.x, size.z * 0.8) * 1.02;
  made.forEach((t, i) => { const [x, z, turn] = places[i]!; t.obj.position.x += x * step; t.obj.position.z += z * step; if (places.length > 1) t.obj.rotation.y += turn; obj.add(t.obj); });
  box.setFromObject(obj);
  const mid = box.getCenter(new THREE.Vector3());
  for (const t of made) { t.obj.position.x -= mid.x; t.obj.position.z -= mid.z; t.obj.position.y -= box.min.y; }
  return { obj, r: box.getSize(size).length() / 2, first: made[0]!, dispose: () => made.forEach(t => t.dispose()) };
}
