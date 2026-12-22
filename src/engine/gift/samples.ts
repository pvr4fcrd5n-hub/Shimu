/** Regalos: what the buttons of the wrapping table show. A sheet of paper that comes off its roll, a spool of ribbon, a bow, or the whole present. */
import * as THREE from 'three';
import type { GiftLook } from '../api';
import { giftRibbon } from '../../data/gifts';
import { Geo } from '../kit/geo';
import { MAT } from '../kit/material';
import { TAU } from '../kit/math';
import { col, darken, lighten } from '../kit/palette';
import { BOX, bowGeo, Cloth, paperMat, Parcel, SATIN } from './parcel';
import { TILE } from './papers';

export function giftSample(part: 'paper' | 'ribbon' | 'bow' | 'present', look: GiftLook): THREE.Group {
  const root = new THREE.Group(), put = (g: THREE.BufferGeometry, m: THREE.Material): void => { root.add(new THREE.Mesh(g, m)); };
  if (part === 'present') { root.add(new Parcel(look, [0.5, 0.37, 0.44], false).root); root.rotation.y = 0.42; return root; }
  if (part === 'bow') { const [satin, solid] = bowGeo(look.bow, look.ribbon, BOX); put(satin, SATIN); put(solid, MAT.soft); return root; }
  if (part === 'ribbon') {
    // the spool a little on its side, so the satin shows, and its loose end that waves
    const g = new Geo(), satin = new Cloth(), c = giftRibbon(look.ribbon).color, lo = darken(c, 0.08), hi = lighten(c, 0.34), R = 0.1, H = 0.17;
    for (const s of [0, 1]) { g.cyl(0.12, 0.12, 0.018, { at: [0, s * H, 0], c: { y: ['#F3DDB6', '#FFF6E4'] } }, 36); g.ring(0.112, 0.012, { at: [0, s * H, 0], c: '#FFF6E4' }, 36, 7); }
    g.cyl(0.036, 0.036, 0.012, { at: [0, H + 0.012, 0], c: '#C9976B' }, 20); g.cyl(0.022, 0.022, 0.014, { at: [0, H + 0.0125, 0], c: '#8E6540' }, 16);
    satin.patch(44, 6, (u, v) => { const q = -(u / 44) * TAU, w = v / 6, rr = R + 0.004 * Math.sin(w * Math.PI * 3) + (v === 0 || v === 6 ? -0.008 : 0); return { p: [Math.sin(q) * rr, 0.012 + w * (H - 0.024), Math.cos(q) * rr], c: v === 0 || v === 6 ? lo : v === 3 ? hi : col(c).clone().lerp(hi, 0.25) }; });
    satin.patch(3, 22, (u, v) => { const k = v / 22, a = 0.95 - k * 0.35, d = R + 0.002 + k * 0.17, w = (u / 3 - 0.5) * 0.08; return { p: [Math.sin(a) * d + k * 0.02, 0.08 + w + Math.sin(k * 7) * 0.02 * k - k * k * 0.05, Math.cos(a) * d], c: col(c).clone().lerp(hi, 0.3 + 0.5 * Math.sin(k * 7) ** 2) }; });
    put(g.build(), MAT.soft); put(satin.build(), SATIN);
    root.rotation.set(0.06, 0, 0.1);
    return root;
  }
  // the sheet hangs from its roll, and its foot curls up
  const cloth = new Cloth(), back = new Cloth(), ends = new Geo(), W = 0.4, r = 0.042, top = 0.33, foot = 0.05;
  const line: [number, number][] = [];
  for (let k = 0; k <= 16; k++) { const a = Math.PI * 2.1 - (k / 16) * Math.PI * 2.1; line.push([top + Math.sin(a) * r * (1 - 0.04 * (1 - k / 16)), Math.cos(a) * r]); }
  for (let k = 1; k <= 14; k++) { const q = k / 14; line.push([top - q * (top - foot), r + Math.sin(q * Math.PI) * -0.014 + q * q * 0.02]); }
  for (let k = 1; k <= 7; k++) { const a = (k / 7) * 2.5; line.push([foot - Math.sin(a) * foot * 0.9, r + 0.02 + (1 - Math.cos(a)) * foot * 0.9]); }
  const long = [0];
  for (let i = 1; i < line.length; i++) long.push(long[i - 1]! + Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1]));
  const at = (i: number, j: number): { p: [number, number, number]; uv: [number, number]; c: THREE.Color } => { const x = (i / 4 - 0.5) * W, [y, z] = line[j]!; return { p: [x, y, z], uv: [x / TILE + 0.5, 1 - long[j]! / TILE], c: col('#FFFFFF') }; };
  cloth.patch(4, line.length - 1, (i, j) => at(4 - i, j));
  back.patch(4, line.length - 1, (i, j) => { const q = at(i, j); return { p: q.p, c: col(j > 30 ? '#FFFFFF' : '#FFF3DC') }; });
  for (const s of [-1, 1]) {
    ends.ring(r * 0.72, r * 0.2, { at: [s * W * 0.5, top, 0], rot: [0, Math.PI / 2, 0], c: '#FFF3DC' }, 18, 5);
    ends.ring(r * 0.36, r * 0.18, { at: [s * W * 0.5, top, 0], rot: [0, Math.PI / 2, 0], c: '#E0C196' }, 14, 5);
  }
  put(cloth.build(true), paperMat(look.paper)); put(back.build(), MAT.soft); put(ends.build(), MAT.soft);
  root.rotation.set(0, 0.24, 0.05);
  return root;
}
