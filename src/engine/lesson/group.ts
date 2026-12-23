/**
 * Several things that say one word together, as a small picture: where the cat is (in, on, under), which of the two is
 * the big one, a corner of the kitchen, what is eaten in the morning. The data is in `LESSON_THINGS` (`group`).
 */
import * as THREE from 'three';
import type { Group, LessonThing } from '../../data/lessonThings';
import { roundRect, Geo } from '../kit/geo';
import { MAT } from '../kit/material';
import { mix } from '../kit/palette';
import type { Model } from '../models';
import { person } from './acts';
import { arrowGeo } from './doing';
import { thingObject } from './things';

const RAD = Math.PI / 180;
const PALE = new THREE.Color('#E6E0F0');

/** Washes its colours out: it is there, but it is not the one that is meant. */
function fade(o: THREE.Object3D): void {
  o.traverse(x => {
    const m = x as THREE.Mesh, c = m.isMesh ? m.geometry.getAttribute('color') : null;
    if (!c) return;
    const g = m.geometry.clone(), a = g.getAttribute('color') as THREE.BufferAttribute, k = new THREE.Color();
    for (let i = 0; i < a.count; i++) { k.fromBufferAttribute(a, i); const l = k.r * 0.3 + k.g * 0.59 + k.b * 0.11; k.setRGB(l, l, l).lerp(PALE, 0.62); a.setXYZ(i, k.r, k.g, k.b); }
    m.geometry = g; g.userData.shared = false;
  });
}

function sign(is: NonNullable<Group['signs']>[number]['is']): Geo {
  const g = new Geo();
  if (is === 'mud') for (const [x, y, r] of [[0, 0, 0.075], [0.09, 0.05, 0.045], [-0.08, -0.05, 0.05], [0.05, -0.1, 0.034], [-0.11, 0.07, 0.03]] as const) g.ball(r, { at: [x, y, 0], s: [1.12, 0.92, 0.3], c: { y: ['#6E4A32', '#9A6E4B'] } }, 18);
  else if (is === 'sparkles') for (const [x, y, r] of [[0, 0, 0.085], [0.13, 0.1, 0.05], [-0.1, -0.1, 0.042]] as const) g.star(r, 0.016, { at: [x, y, 0], c: '#FFD95A', glow: 0.7 }, 4, 0.34, 0.05);
  else if (is === 'speed') for (const [x, y, l] of [[0, 0.13, 0.22], [-0.08, 0, 0.3], [0, -0.13, 0.22]] as const) g.capsule(0.0165, l, { at: [x, y, 0], rot: [0, 0, Math.PI / 2], c: '#8E7CF0', glow: 0.5 }, 9);
  else g.merge(arrowGeo(), is === 'down' ? { rot: [0, 0, Math.PI] } : {});
  return g;
}

export function groupThing(d: Group, def: LessonThing): { obj: THREE.Object3D; model: Model; def: LessonThing; dispose(): void } {
  const obj = new THREE.Group(), trash: (() => void)[] = [], yaw = d.yaw ?? 0.2;
  const add = (g: Geo, at: [number, number, number], turn = 0, s = 1, lean = 0): void => {
    const geo = g.build(), m = new THREE.Mesh(geo, MAT.soft); m.position.set(...at); m.rotation.order = 'YXZ'; m.rotation.set(0, turn, lean); m.scale.setScalar(s); obj.add(m); trash.push(() => geo.dispose());
  };
  const arrows: [THREE.Object3D, number][] = [];
  for (const p of d.of) {
    const t = p.who ? person({ who: p.who, does: p.does, holds: p.holds }) : p.is ? thingObject(p.is, { shadows: false, color: p.color }) : null;
    if (!t) continue;
    const o = 'root' in t ? t.root : t.obj;
    o.position.set(p.x ?? 0, p.y ?? 0, p.z ?? 0); o.rotation.y = (p.turn ?? 0) * RAD; if (p.size) o.scale.multiplyScalar(p.size);
    if (p.pale) fade(o);
    obj.add(o); trash.push(t.dispose);
    if (p.arrow) arrows.push([o, p.arrow === true ? 90 : p.arrow]);
  }
  obj.updateMatrixWorld(true);
  for (const [o, from] of arrows) {
    const b = new THREE.Box3().setFromObject(o, true), c = b.getCenter(new THREE.Vector3()), a = from * RAD, far = Math.abs(Math.cos(a)) * (b.max.x - b.min.x) / 2 + Math.abs(Math.sin(a)) * (b.max.y - b.min.y) / 2 + 0.24;
    add(arrowGeo(), [c.x + Math.cos(a) * far, c.y + Math.sin(a) * far, b.max.z * 0.5 + 0.1], yaw, 1, a + Math.PI / 2);
  }
  for (const s of d.signs ?? []) add(sign(s.is), [s.x, s.y, s.z ?? 0.1], s.is === 'mud' ? 0 : yaw, s.size ?? 1);
  if (d.room) {
    // two walls and a floor, as big as what is in them
    const b = new THREE.Box3().setFromObject(obj), w = b.max.x - b.min.x + 0.3, z0 = b.min.z - 0.12, dz = b.max.z - z0 + 0.12, h = Math.max(1.25, b.max.y + 0.22), x = (b.min.x + b.max.x) / 2, g = new Geo(), [floor, wall] = d.room;
    g.box(w, 0.07, dz, { at: [x, -0.036, z0 + dz / 2], c: { y: [mix(floor, '#6B4A7A', 0.22), floor] } }, 0.02);
    for (let i = 1; i < 6; i++) g.box(w - 0.04, 0.004, 0.008, { at: [x, 0.0, z0 + (dz * i) / 6], c: mix(floor, '#6B4A7A', 0.16) }, 0.001);
    g.extrude(roundRect(w, h, 0.05), 0.06, { at: [x, h / 2, z0 - 0.02], c: { y: [mix(wall, '#7A5FA0', 0.1), mix(wall, '#FFFFFF', 0.3)] } }, 0.014);
    g.box(w - 0.03, 0.09, 0.02, { at: [x, 0.05, z0 + 0.05], c: '#FFF8EE' }, 0.006);
    add(g, [0, 0, 0]);
  }
  return { obj, model: { thumb: { yaw } }, def, dispose: () => { for (const f of trash) f(); } };
}
