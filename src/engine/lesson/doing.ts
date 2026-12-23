/**
 * Somebody who does it, or feels it: the small picture of a verb ("jump") or of a mood ("hungry"). The pose is the one
 * of the scenes (acts.ts); here it gets what it needs to be understood alone: a trunk to climb, water to swim in…
 */
import * as THREE from 'three';
import type { PictureAct } from '../../core/types';
import type { Doing, LessonThing } from '../../data/lessonThings';
import { Geo } from '../kit/geo';
import { MAT } from '../kit/material';
import type { Model } from '../models';
import { actTurn, person } from './acts';
import { thingObject } from './things';

type V3 = [number, number, number];

/** The pink arrow of the lessons, with its white edge, pointing up; about 0.3 tall. */
export function arrowGeo(): Geo {
  const shape = (k: number): [number, number][] => [[0, 0.15 + k * 1.5], [0.12 + k * 1.6, 0.01 - k * 0.3], [0.05 + k, 0.01 - k * 0.3], [0.05 + k, -0.15 - k], [-0.05 - k, -0.15 - k], [-0.05 - k, 0.01 - k * 0.3], [-0.12 - k * 1.6, 0.01 - k * 0.3]];
  const g = new Geo();
  g.extrude(shape(0.018), 0.03, { at: [0, 0, -0.018], c: '#FFFFFF', glow: 0.8 }, 0.012);
  g.extrude(shape(0), 0.034, { at: [0, 0, 0.006], c: '#FF5C8A', glow: 0.75 }, 0.012);
  return g;
}

/** Alone it is seen from nearer: the arm beside the head, not behind it. */
const ALONE: Partial<Record<PictureAct, NonNullable<Parameters<typeof person>[0]['keys']>>> = {
  wave: { armRr: 0.35, armRs: 0.1, armLr: 2.42, armLs: 0.24, headZ: 0.3, roll: 0.14 }, dance: { roll: 0.24, headZ: -0.2, armLr: 1.95, armRr: 1.1, legLr: 0.6 }, jump: { armLr: 1.9, armRr: 1.9, armLs: 0.4, armRs: 0.4 },
};

export function doingThing(d: Doing, def: LessonThing): { obj: THREE.Object3D; model: Model; def: LessonThing; dispose(): void } | null {
  const who = person({ who: d.who, does: d.does, holds: d.holds, wears: d.wears, seated: d.chair === 'down', keys: ALONE[d.does] });
  if (!who) return null;
  const obj = new THREE.Group(), trash: (() => void)[] = [who.dispose], sc = who.critter.root.scale.x;
  who.root.rotation.y = ((d.turn ?? actTurn(d.does)) * Math.PI) / 180;
  obj.add(who.root);
  const add = (g: Geo, at: V3 = [0, 0, 0], s = 1): void => {
    const geo = g.build(), m = new THREE.Mesh(geo, MAT.soft); m.position.set(...at); m.scale.setScalar(s); obj.add(m); trash.push(() => geo.dispose());
  };
  const put = (is: string, at: V3, s = 1, turn = 0): THREE.Object3D | null => {
    const t = thingObject(is, { shadows: false }); if (!t) return null;
    t.obj.position.set(...at); t.obj.rotation.y = turn; t.obj.scale.multiplyScalar(s); obj.add(t.obj); trash.push(t.dispose);
    return t.obj;
  };
  /** Which way to go. */
  const arrow = (x: number, y: number, up: boolean): void => {
    const geo = arrowGeo().build(), m = new THREE.Mesh(geo, MAT.soft); m.position.set(x, y, 0.1); m.rotation.z = up ? 0 : Math.PI; obj.add(m); trash.push(() => geo.dispose());
  };

  if (d.chair) {
    if (d.chair === 'down') { put('chair', [0, 0, -0.05]); who.root.position.set(0, 0.29, 0.03); arrow(0.56, 0.5, false); }
    else { put('chair', [-0.38, 0, -0.16], 1, 0.3); who.root.position.set(0.16, 0, 0.1); arrow(0.66, 0.5, true); }
  }
  if (d.does === 'climb') {
    // the trunk it holds on to, with a few leaves over it
    const g = new Geo(), at = (y: number): V3 => [Math.sin(y * 1.9) * 0.02, y, 0];
    who.root.position.set(0.02, 0.4, 0.3);
    g.tube([at(-0.02), at(0.4), at(0.8), at(1.2), at(1.62)], 0.155, { c: { y: ['#9A6B4B', '#C2926B'] } }, 30, 18);
    for (const [x, z] of [[-0.12, 0.08], [0.14, 0.06], [0.02, 0.15]] as const) g.ball(0.085, { at: [x, 0.03, z], s: [1.25, 0.6, 1.1], c: '#9A6B4B' }, 12);
    for (const [y, a] of [[0.3, 0.5], [0.86, -0.7], [1.3, 0.25]] as const) g.tube([[Math.sin(a) * 0.15, y, Math.cos(a) * 0.15], [Math.sin(a + 0.35) * 0.158, y + 0.012, Math.cos(a + 0.35) * 0.158], [Math.sin(a + 0.7) * 0.153, y - 0.004, Math.cos(a + 0.7) * 0.153]], 0.0095, { c: '#7C5238' }, 10, 6);
    for (const [x, y, z, r] of [[0, 1.74, -0.02, 0.27], [-0.24, 1.6, 0.02, 0.2], [0.25, 1.62, 0.0, 0.21], [0.08, 1.6, 0.18, 0.17], [-0.1, 1.86, 0.02, 0.18]] as const) g.ball(r, { at: [x, y, z], s: [1, 0.86, 0.95], c: { y: ['#4FB477', '#A6E08B'] } }, 22);
    add(g);
  }
  if (d.does === 'swim') {
    // a round piece of the sea
    const g = new Geo();
    g.turned([[0, -0.3], [0.5, -0.3], [0.57, -0.27], [0.6, -0.2], [0.6, -0.04], [0.585, -0.008], [0.55, 0], [0, 0]], { c: { y: ['#2E9FD0', '#7FDDEB'] } }, 48, 3);
    for (const [x, z, r, a] of [[-0.4, 0.33, 0.1, 0.3], [0.38, -0.2, 0.09, -0.2], [0.42, 0.24, 0.07, 0.1]] as const) g.tube([[x - r, 0.004, z - a * r], [x - r * 0.4, 0.007, z + r * 0.22], [x + r * 0.3, 0.007, z - r * 0.1], [x + r, 0.004, z + a * r]], 0.0085, { c: '#E9FCFF' }, 16, 6);
    add(g);
  }
  if (d.does === 'cook') {
    // the pot on its burner, in reach of the spoon
    const g = new Geo(); g.turned([[0, 0], [0.24, 0], [0.265, 0.02], [0.265, 0.2], [0.245, 0.226], [0, 0.23]], { c: { y: ['#8B7FC4', '#C5BCEB'] } }, 36, 4);
    g.ring(0.17, 0.014, { at: [0, 0.236, 0], c: '#FF8A4C', glow: 0.7 }, 34, 8); for (let i = -1; i <= 1; i++) g.ball(0.024, { at: [i * 0.085, 0.115, 0.258 - Math.abs(i) * 0.014], s: [1, 1, 0.5], c: i ? '#FFF6E4' : '#FFC93C' }, 12);
    add(g, [0.03, 0, 0.56]); put('pot', [0.03, 0.24, 0.56], 0.62);
    const steam = new Geo(); for (const [x, h] of [[-0.09, 0.11], [0.02, 0.15], [0.12, 0.1]] as const) steam.tube([[x, 0, 0], [x + 0.025, h * 0.35, 0], [x - 0.015, h * 0.7, 0], [x + 0.012, h, 0]], 0.0125, { c: '#FFFFFF', glow: 0.5 }, 18, 7); add(steam, [0.3, 0.5, 0.5]);
  }
  if (d.does === 'jump' || d.does === 'run' || d.does === 'dance' || d.does === 'sing' || d.does === 'wave') {
    const g = new Geo();
    if (d.does === 'jump') {
      // the floor it left, and the way up
      g.ring(0.2, 0.016, { at: [0, 0.012, 0], c: '#B9A7E8' }, 34, 7); g.ring(0.3, 0.01, { at: [0, 0.01, 0], c: '#D9CFF4' }, 38, 6);
      for (const [x, y, h] of [[-0.24, 0.12, 0.15], [0.24, 0.12, 0.15], [0, 0.07, 0.13]] as const) g.capsule(0.0135, h, { at: [x, y + h / 2, 0.06], c: '#8E7CF0', glow: 0.5 }, 9);
    } else if (d.does === 'run') {
      // the air it leaves behind, and a puff of dust
      for (const [x, y, l] of [[-0.52, 0.72, 0.2], [-0.6, 0.5, 0.26], [-0.5, 0.29, 0.2]] as const) g.capsule(0.0145, l, { at: [x, y, -0.05], rot: [0, 0, Math.PI / 2], c: '#8E7CF0', glow: 0.5 }, 9);
      for (const [x, y, r] of [[-0.36, 0.05, 0.062], [-0.46, 0.04, 0.045], [-0.4, 0.115, 0.04]] as const) g.ball(r, { at: [x, y, 0], c: { y: ['#E6D3B8', '#FFF8EA'] } }, 14);
    } else if (d.does === 'wave') {
      // its paw goes from side to side
      for (const [r, a0, a1] of [[0.15, -0.5, 0.75], [0.215, -0.35, 0.6]] as const) g.tube(Array.from({ length: 7 }, (_, i): V3 => { const a = a0 + ((a1 - a0) * i) / 6; return [0.4 + Math.cos(a) * r, 0.66 + Math.sin(a) * r, 0.06]; }), 0.0135, { c: '#FFB31F', glow: 0.6 }, 20, 8);
    } else {
      // notes of music
      const note = (x: number, y: number, s: number, c: string, lean: number): void => {
        const n = new Geo(); n.ball(0.052, { at: [0, 0, 0], s: [1.2, 0.92, 0.55], rot: [0, 0, 0.35], c, glow: 0.35 }, 16); n.capsule(0.0125, 0.17, { at: [0.05, 0.1, 0], c, glow: 0.35 }, 8);
        n.tube([[0.05, 0.19, 0], [0.09, 0.165, 0], [0.122, 0.125, 0], [0.112, 0.085, 0]], 0.0155, { c, glow: 0.35 }, 14, 8);
        g.merge(n, { at: [x, y, 0.05], rot: [0, 0, lean], s: [s, s, s] });
      };
      if (d.does === 'dance') { note(-0.55, 0.72, 1, '#6C63D9', -0.12); note(0.5, 0.3, 0.86, '#FF7FA3', 0.18); note(-0.46, 0.22, 0.7, '#F2A93B', 0.2); }
      else { note(0.46, 0.72, 1, '#6C63D9', 0.12); note(0.6, 0.98, 0.78, '#FF7FA3', -0.14); }
    }
    add(g);
  }
  if (d.thinks) {
    // a cloud over the head with what it would like
    const g = new Geo(), x = 0.46, y = 1.13;
    for (const [dx, dy, r] of [[0, 0, 0.235], [-0.2, -0.05, 0.16], [0.2, -0.04, 0.17], [-0.1, 0.13, 0.16], [0.11, 0.13, 0.165], [-0.03, -0.12, 0.15], [0.12, -0.12, 0.13]] as const) g.ball(r, { at: [x + dx, y + dy, -0.06], s: [1, 1, 0.45], c: '#FFFFFF', glow: 0.45 }, 24);
    g.ball(0.062, { at: [x - 0.215, y - 0.27, -0.03], s: [1, 1, 0.6], c: '#FFFFFF', glow: 0.45 }, 16); g.ball(0.038, { at: [x - 0.29, y - 0.375, 0], s: [1, 1, 0.6], c: '#FFFFFF', glow: 0.45 }, 14);
    add(g);
    const t = put(d.thinks, [0, 0, 0]);
    if (t) {
      // as big as the cloud allows, in its middle and in front of it
      t.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(t), size = box.getSize(new THREE.Vector3()), k = 0.27 / Math.max(size.x, size.y, 0.01), mid = box.getCenter(new THREE.Vector3());
      t.scale.multiplyScalar(k); t.position.set(x - mid.x * k, y - mid.y * k, 0.14 - mid.z * k);
    }
  }
  return { obj, model: { thumb: { yaw: 0.12 } }, def, dispose: () => { for (const f of trash) f(); } };
}
