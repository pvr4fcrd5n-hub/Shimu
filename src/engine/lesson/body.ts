/**
 * The parts of the body for the lessons: somebody with a ring of light round the part that is asked, and an arrow to it.
 * Each part is shown on whoever has it plainest (long ears, a big nose, a bushy tail), so the word is about the part and not about the animal.
 */
import * as THREE from 'three';
import type { CritterLook } from '../../core/types';
import type { BodyPart, LessonThing } from '../../data/lessonThings';
import { Critter } from '../critter/rig';
import { Geo } from '../kit/geo';
import { MAT } from '../kit/material';
import type { Model } from '../models';

type Spot = Parameters<Critter['spot']>[0];
interface Point {
  who: CritterLook; spot: Spot;
  /** Both of them, or only one: the one at its left (our right). */
  both?: boolean;
  /** Half width and half height of the ring, and how it leans (rad; the other side leans the other way). */
  r: [number, number]; lean?: number;
  /** Where the arrow comes from (degrees; 0 = from the right, 90 = from above). Two parts: an arrow for each. */
  from?: number;
  /** Only this much of it is framed: from the top, or from the feet up. */
  top?: number; low?: number;
  /** How far it turns to show it (deg), and the pose it keeps. */
  turn?: number; pose?: Critter['ridePose']['keys'];
  eyes?: 'open' | 'happy' | 'wide'; mouth?: 'open' | 'o';
}

const cat: CritterLook = { species: 'gatito', fur: '#F9C58E', accent: '#E9995A', belly: '#FFF3E0', eyes: 'sparkle', marking: 'stripes' };
const rabbit: CritterLook = { species: 'conejito', fur: '#EDE4F8', accent: '#C9B4EC', belly: '#FFFFFF', eyes: 'sparkle' };
const bear: CritterLook = { species: 'osito', fur: '#C99567', accent: '#A87345', belly: '#F9E2C0', eyes: 'sparkle' };
const dog: CritterLook = { species: 'perrito', fur: '#F3DEC0', accent: '#B98457', belly: '#FFFDF6', eyes: 'sparkle', marking: 'patch' };
const fox: CritterLook = { species: 'zorrito', fur: '#F2935C', accent: '#6B4A4E', belly: '#FFF6E8', eyes: 'sparkle' };
const panda: CritterLook = { species: 'panda', fur: '#FFFDF8', accent: '#4C4763', belly: '#FFFFFF', eyes: 'sparkle' };

const OUT = { armLr: 1.5, armRr: 1.5, armLs: 0.1, armRs: 0.1 };
const HI = { armLr: 2.3, armRr: 2.3, armLs: 0.35, armRs: 0.35 };
const APART = { legLr: 0.3, legRr: 0.3, armLr: 0.5, armRr: 0.5 };
const POINTS: Record<BodyPart, Point> = {
  head: { who: cat, spot: 'head', r: [0.42, 0.37], from: 38 },
  eyes: { who: cat, spot: 'eye', both: true, r: [0.072, 0.085], from: 20, top: 0.62, eyes: 'open' },
  eye: { who: cat, spot: 'eye', r: [0.078, 0.092], from: 14, top: 0.62, eyes: 'open' },
  ears: { who: rabbit, spot: 'ear', both: true, r: [0.105, 0.2], lean: -0.16, from: 25, top: 0.72 },
  ear: { who: rabbit, spot: 'ear', r: [0.105, 0.2], lean: -0.16, from: 18, top: 0.72 },
  nose: { who: dog, spot: 'nose', r: [0.078, 0.07], from: -28, top: 0.62 },
  mouth: { who: bear, spot: 'mouth', r: [0.092, 0.074], from: -24, top: 0.62, mouth: 'open' },
  tummy: { who: bear, spot: 'tummy', r: [0.158, 0.148], from: -4, low: 0.66, pose: { armLr: 1.35, armRr: 1.35 } },
  arms: { who: panda, spot: 'arm', both: true, r: [0.142, 0.085], from: 84, pose: OUT, eyes: 'happy', mouth: 'open' },
  arm: { who: panda, spot: 'arm', r: [0.142, 0.085], from: 84, pose: OUT, eyes: 'happy', mouth: 'open' },
  hands: { who: bear, spot: 'hand', both: true, r: [0.09, 0.09], from: -72, pose: HI, eyes: 'happy', mouth: 'open' },
  hand: { who: bear, spot: 'hand', r: [0.09, 0.09], from: -72, pose: HI, eyes: 'happy', mouth: 'open' },
  legs: { who: panda, spot: 'leg', both: true, r: [0.09, 0.118], lean: 0.3, from: 14, low: 0.6, pose: APART, eyes: 'happy' },
  leg: { who: panda, spot: 'leg', r: [0.09, 0.118], lean: 0.3, from: 14, low: 0.6, pose: APART, eyes: 'happy' },
  feet: { who: rabbit, spot: 'foot', both: true, r: [0.092, 0.07], from: 18, low: 0.46, pose: APART },
  foot: { who: rabbit, spot: 'foot', r: [0.092, 0.07], from: 18, low: 0.46, pose: APART },
  tail: { who: fox, spot: 'tail', r: [0.17, 0.21], from: 14, turn: -122, pose: { headY: 0.75 } },
};

const PITCH = 0.26, GOLD = '#FFB81F', RIM = '#FFFFFF';

export function bodyThing(part: BodyPart, def: LessonThing, shadows = true): { obj: THREE.Object3D; model: Model; def: LessonThing; dispose(): void } {
  const P = POINTS[part], yaw = 0.1, c = new Critter(P.who, { shadows, seed: 0.31 }), obj = new THREE.Group();
  obj.add(c.root); c.root.rotation.y = ((P.turn ?? 0) * Math.PI) / 180;
  c.ridePose.w = 1; Object.assign(c.ridePose.keys, P.pose ?? {}); c.mien = { eyes: P.eyes, mouth: P.mouth };
  for (let i = 0; i < 26; i++) c.update(1 / 30, 2.2);
  const s = c.root.scale.x, fwd = new THREE.Vector3(Math.sin(yaw) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(yaw) * Math.cos(PITCH)), at = new THREE.Vector3();
  // the marks lie flat in front of the part, turned to whoever looks
  const face = new THREE.Matrix4().lookAt(fwd, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)), q = new THREE.Quaternion().setFromRotationMatrix(face), geos: THREE.BufferGeometry[] = [];
  for (const side of P.both ? [1, -1] as const : [1] as const) {
    const g = new Geo(), [rx, ry] = P.r, lean = (P.lean ?? 0) * side, pts = (k: number, z: number): [number, number, number][] => Array.from({ length: 41 }, (_, i) => {
      const a = (i / 40) * Math.PI * 2, x = Math.cos(a) * (rx + k), y = Math.sin(a) * (ry + k);
      return [x * Math.cos(lean) - y * Math.sin(lean), x * Math.sin(lean) + y * Math.cos(lean), z];
    });
    g.tube(pts(0, -0.012), 0.026, { c: RIM, glow: 0.8 }, 80, 10);
    g.tube(pts(0, 0.012), 0.0175, { c: GOLD, glow: 0.85 }, 80, 10);
    if (P.from !== undefined) {
      // a chubby arrow whose point almost touches the ring
      const a = ((side === 1 ? P.from : 180 - P.from) * Math.PI) / 180, d = 0.034 + 1 / Math.hypot(Math.cos(a - lean) / rx, Math.sin(a - lean) / ry), x = Math.cos(a) * d, y = Math.sin(a) * d;
      const arrow = (k: number): [number, number][] => [[0 - k * 1.6, 0], [0.085 + k * 0.4, 0.08 + k * 1.5], [0.085 + k * 0.4, 0.034 + k], [0.2 + k, 0.034 + k], [0.2 + k, -0.034 - k], [0.085 + k * 0.4, -0.034 - k], [0.085 + k * 0.4, -0.08 - k * 1.5]];
      g.extrude(arrow(0.014), 0.02, { at: [x, y, -0.014], rot: [0, 0, a], c: RIM, glow: 0.8 }, 0.01);
      g.extrude(arrow(0), 0.024, { at: [x, y, 0.004], rot: [0, 0, a], c: '#FF5C8A', glow: 0.75 }, 0.01);
    }
    const geo = g.build(), m = new THREE.Mesh(geo, MAT.soft); geos.push(geo);
    c.spot(P.spot, side, at); m.position.copy(at).addScaledVector(fwd, 0.24 * s); m.quaternion.copy(q); m.scale.setScalar(s); m.renderOrder = 4; obj.add(m);
  }
  return { obj, model: { thumb: { yaw } }, def: { ...def, top: P.top, low: P.low }, dispose: () => { for (const g of geos) g.dispose(); c.dispose(); } };
}
