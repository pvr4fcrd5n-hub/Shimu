/**
 * The map of a town: a little model of it on a board, seen from above. Two streets that cross in the middle and
 * four blocks of grass: buildings go at z -1.3 and 1.3, and at x -4.1, -2.6, -1.1, 1.1, 2.6 and 4.1.
 */
import * as THREE from 'three';
import type { PictureSpec } from '../../core/types';
import { MAT } from '../kit/material';
import { smoothstep } from '../kit/math';
import { col } from '../kit/palette';
import { patches, tuft, type Kit } from './kit';
import type { Place } from './places';

const HALF = 0.46, EDGE: [number, number] = [5.15, 3.05];
const inBlock = (x: number, z: number, m = 0): boolean => Math.abs(x) > HALF + m && Math.abs(z) > HALF + m && Math.abs(x) < EDGE[0] - m && Math.abs(z) < EDGE[1] - m;

export function buildMap(k: Kit, spec: PictureSpec): Place {
  const night = k.time === 'night', grass = night ? ['#5F93A6', '#7DB0B2', '#4F839A'] : ['#A6DF93', '#C3EBA4', '#8ED08C'], road = night ? '#6A70A8' : '#CBC8DA', line = '#FFFDF6';
  // the table it stands on
  const c = night ? ['#4C57A6', '#7480C4'] : ['#BFE4EE', '#F0FAF6'], back = new THREE.PlaneGeometry(60, 40, 30, 20).rotateX(-Math.PI / 2), P = back.getAttribute('position'), C = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) { const q = col(c[1]!).clone().lerp(col(c[0]!), smoothstep(3, 15, Math.hypot(P.getX(i) * 0.8, P.getZ(i)))); C.set([q.r, q.g, q.b], i * 3); }
  back.setAttribute('color', new THREE.BufferAttribute(C, 3)); back.setAttribute('aFx', new THREE.BufferAttribute(new Float32Array(P.count * 2), 2));
  k.mesh(back, MAT.solid, { receive: true, at: [0, -0.34, 0] });
  // the board, the streets on it, and the blocks a step higher
  const [ex, ez] = EDGE, slab = (w: number, d: number, r: number): [number, number][] => {
    const out: [number, number][] = [];
    for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]] as const) for (let i = 0; i <= 6; i++) { const a = (a0 + i / 6) * Math.PI / 2; out.push([sx * (w / 2 - r) + Math.cos(a) * r, sz * (d / 2 - r) + Math.sin(a) * r]); }
    return out;
  };
  const flat = (w: number, d: number, r: number, x: number, z: number, y: number, h: number, paint: string | { y: [string, string] }): void => { k.hard.extrude(slab(w, d, r), h, { at: [x, y, z], rot: [-Math.PI / 2, 0, 0], c: paint }, 0.02); };
  flat(ex * 2 + 0.36, ez * 2 + 0.36, 0.42, 0, 0, -0.17, 0.3, night ? '#8C93CE' : '#FFF3DC');
  flat(ex * 2, ez * 2, 0.3, 0, 0, -0.045, 0.09, road);
  const pat = patches(k.rnd() * 40);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = ex - HALF, d = ez - HALF, x = sx * (HALF + w / 2), z = sz * (HALF + d / 2);
    flat(w, d, 0.24, x, z, 0.0, 0.06, night ? '#A9ADDA' : '#FBF1E2');
    flat(w - 0.24, d - 0.24, 0.17, x, z, 0.016, 0.06, grass[0]!);
    // softer and stronger greens, in round patches
    for (let i = 0; i < 9; i++) { const px = x + k.r(-0.42, 0.42) * w, pz = z + k.r(-0.36, 0.36) * d, r = k.r(0.16, 0.34); if (inBlock(px, pz, 0.2 + r)) k.hard.disc(r, { at: [px, 0.0475 + i * 0.0004, pz], s: [1.4, 1, 1], c: pat(px * 2, pz * 2) > 0.5 ? grass[1]! : grass[2]! }, 22); }
  }
  // the lines of the street and the crossings
  const dash = (x: number, z: number, w: number, d: number): void => { k.hard.box(w, 0.012, d, { at: [x, 0.006, z], c: line }, 0.003); };
  for (let x = 0.95; x < ex - 0.1; x += 0.46) for (const s of [-1, 1]) dash(s * x, 0, 0.24, 0.045);
  for (let z = 0.95; z < ez - 0.1; z += 0.46) for (const s of [-1, 1]) dash(0, s * z, 0.045, 0.24);
  for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) { dash(s * 0.62, i * 0.115, 0.17, 0.06); dash(i * 0.115, s * 0.62, 0.06, 0.17); }
  const g: [string, string] = night ? ['#4F8290', '#7FB4AE'] : ['#63BE7C', '#A8E39A'];
  for (let i = 0; i < 46; i++) { const x = k.r(-ex, ex), z = k.r(-ez, ez); if (inBlock(x, z, 0.3)) tuft(k.soft, x, z, 0.62, g); }
  return { high: spec.view?.high ?? 58, fog: c[0]!, near: 60, far: 120 };
}
