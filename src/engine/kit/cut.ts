/**
 * The twelve gems of the geodes, each with its own cut: a ruby cushion, an emerald with steps, a heart of
 * rose quartz… Every gem is about 1 wide, its middle at the origin, its face up (+y).
 */
import * as THREE from 'three';
import type { ColorLike } from './palette';
import { col, mix, shade } from './palette';
import type { Geo, Part, V3 } from './geo';
import { crystal } from './gem';
import { TAU, hash01 } from './math';

export type GemId = 'ruby' | 'emerald' | 'sapphire' | 'amethyst' | 'topaz' | 'diamond' | 'amber' | 'turquoise' | 'jade' | 'opal' | 'rose_quartz' | 'moonstone';
export const GEM_IDS: GemId[] = ['ruby', 'emerald', 'sapphire', 'amethyst', 'topaz', 'diamond', 'amber', 'turquoise', 'jade', 'opal', 'rose_quartz', 'moonstone'];

/** Deep, clear, and the colour of its light. */
export const GEM_LOOK: Record<GemId, [string, string, string]> = {
  ruby: ['#B80E45', '#FF3F78', '#FF5C8D'],
  emerald: ['#057A50', '#2FDB95', '#3FE0A0'],
  sapphire: ['#1B3FBE', '#4C8CFF', '#5B93FF'],
  amethyst: ['#6A2BC6', '#C58BFF', '#B27BFF'],
  topaz: ['#E07F06', '#FFC53A', '#FFC84A'],
  diamond: ['#9CD6F4', '#F4FCFF', '#D8F4FF'],
  amber: ['#D86A0C', '#FFCB6B', '#FFA640'],
  turquoise: ['#1FA9A6', '#7CEBE2', '#4FD9D2'],
  jade: ['#3FA76B', '#B9F0C6', '#7FDFA0'],
  opal: ['#E9DDF6', '#FFFFFF', '#FFD9F2'],
  rose_quartz: ['#EC6FA3', '#FFB9D3', '#FFA9CB'],
  moonstone: ['#BFD0FF', '#FFFFFF', '#CFE0FF'],
};

type Ring = { y: number; s: number; half?: boolean };
type Outline = (a: number) => [number, number];
const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** A cut stone: rings of corners joined by flat faces (every second ring is turned half a face). */
function facets(out: Outline, n: number, rings: Ring[], low: number, top: number): THREE.BufferGeometry {
  const pos: number[] = [], P = (r: Ring, i: number): V3 => { const [x, z] = out(((i + (r.half ? 0.5 : 0)) / n) * TAU); return [x * r.s, r.y, z * r.s]; };
  const tri = (a: V3, b: V3, c: V3): void => { pos.push(...a, ...b, ...c); };
  const first = rings[0]!, last = rings[rings.length - 1]!;
  for (let i = 0; i < n; i++) tri([0, top, 0], P(first, i), P(first, i + 1));
  for (let j = 0; j < rings.length - 1; j++) {
    const a = rings[j]!, b = rings[j + 1]!;
    for (let i = 0; i < n; i++) {
      if (!!a.half === !!b.half) { tri(P(a, i), P(b, i), P(b, i + 1)); tri(P(a, i), P(b, i + 1), P(a, i + 1)); }
      else if (b.half) { tri(P(a, i), P(b, i), P(a, i + 1)); tri(P(a, i + 1), P(b, i), P(b, i + 1)); }
      else { tri(P(a, i), P(b, i), P(b, i + 1)); tri(P(a, i), P(b, i + 1), P(a, i + 1)); }
    }
  }
  for (let i = 0; i < n; i++) tri(P(last, i), [0, low, 0], P(last, i + 1));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

const oval = (rx: number, rz: number): Outline => a => [Math.sin(a) * rx, Math.cos(a) * rz];
const cushion = (r: number, p: number): Outline => a => { const s = Math.sin(a), c = Math.cos(a), k = Math.pow(Math.pow(Math.abs(s), p) + Math.pow(Math.abs(c), p), -1 / p); return [s * k * r, c * k * r]; };
const pear: Outline = a => { const t = (1 - Math.cos(a)) / 2; return [Math.sin(a) * 0.42 * (0.55 + 0.45 * Math.sin(Math.min(1, t * 1.25) * Math.PI / 2)), Math.cos(a) * 0.54 - 0.04]; };
/** A heart seen from above, its point toward +z. */
const heart: Outline = a => { const s = Math.sin(a), c = Math.cos(a); return [-0.5 * s * s * s, -(0.8125 * c - 0.3125 * Math.cos(2 * a) - 0.125 * Math.cos(3 * a) - 0.0625 * Math.cos(4 * a)) * 0.5]; };
const BRILLIANT: Ring[] = [{ y: 0.24, s: 0.56 }, { y: 0.15, s: 0.8, half: true }, { y: 0.025, s: 1 }, { y: -0.03, s: 1 }, { y: -0.26, s: 0.56, half: true }];

/** Add the gem `id` to `g`. `s` = its width. */
export function gemCut(g: Geo, id: GemId, o: { at?: V3; rot?: V3; s?: number; glow?: number } = {}): void {
  const [lo, hi] = GEM_LOOK[id], s = o.s ?? 1, glow = o.glow ?? 0.7, place: Omit<Part, 'c'> = { at: o.at, rot: o.rot, s };
  const cut = (geo: THREE.BufferGeometry, y0 = -0.45, y1 = 0.25): void => { const a = col(lo).clone(), b = col(hi).clone(), out = new THREE.Color(); 
    // every face has its own light, the next one is darker: that is what makes a cut stone flash
    let i = 0; g.add(geo, { ...place, flat: true, gem: 2, glow, c: { fn: p => { const f = Math.floor(i++ / 3), k = hash01(f * 7.31 + 2); return out.copy(a).lerp(b, Math.min(1, Math.max(0, smooth(y0, y1, p.y) * 0.62 + (f % 2 ? 0.34 : 0.04) + (k - 0.5) * 0.4))); } } });
  };
  const E = new THREE.Euler(...(o.rot ?? [0, 0, 0])), shift = (v: V3): V3 => { const q = new THREE.Vector3(...v).multiplyScalar(s).applyEuler(E); return [q.x + (o.at?.[0] ?? 0), q.y + (o.at?.[1] ?? 0), q.z + (o.at?.[2] ?? 0)]; };
  switch (id) {
    case 'ruby': cut(facets(cushion(0.44, 3.2), 16, BRILLIANT, -0.46, 0.25)); break;
    case 'sapphire': cut(facets(oval(0.5, 0.38), 14, BRILLIANT, -0.46, 0.25)); break;
    case 'diamond': cut(facets(oval(0.48, 0.48), 16, [{ y: 0.2, s: 0.54 }, { y: 0.13, s: 0.78, half: true }, { y: 0.02, s: 1 }, { y: -0.02, s: 1 }, { y: -0.27, s: 0.6, half: true }], -0.56, 0.205)); break;
    case 'topaz': cut(facets(pear, 16, BRILLIANT, -0.44, 0.25)); break;
    case 'rose_quartz': cut(facets(heart, 26, [{ y: 0.2, s: 0.62 }, { y: 0.12, s: 0.85, half: true }, { y: 0, s: 1 }, { y: -0.05, s: 1 }, { y: -0.22, s: 0.6, half: true }], -0.36, 0.21), -0.3); break;
    case 'emerald': {
      // steps: an octagon with long sides, smaller and smaller
      const k: [number, number][] = [[0.3, 0.5], [0.4, 0.38], [0.4, -0.38], [0.3, -0.5], [-0.3, -0.5], [-0.4, -0.38], [-0.4, 0.38], [-0.3, 0.5]], out: Outline = a => k[((Math.round((a / TAU) * 8) % 8) + 8) % 8]!;
      cut(facets(out, 8, [{ y: 0.24, s: 0.56 }, { y: 0.19, s: 0.72 }, { y: 0.11, s: 0.87 }, { y: 0.01, s: 1 }, { y: -0.04, s: 1 }, { y: -0.17, s: 0.78 }, { y: -0.29, s: 0.5 }], -0.38, 0.245)); break;
    }
    case 'amethyst':
      ([[0, -0.4, 0, 0.5, 0.17, 0, 0], [0.2, -0.38, 0.05, 0.28, 0.12, 0.05, -0.42], [-0.2, -0.38, 0.03, 0.34, 0.12, 0.05, 0.4], [0.03, -0.4, 0.18, 0.2, 0.1, 0.5, -0.06], [-0.05, -0.38, -0.16, 0.26, 0.1, -0.42, 0.1]] as const).forEach(([x, y, z, h, r, a, b], i) => {
        const q = new THREE.Quaternion().setFromEuler(E).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(a, 0, b)));
        crystal(g, { h: h * 0.8, r, c: [lo, hi], at: shift([x, y, z]), q, s, seed: 3 + i, tip: 1.5, gem: 2, glow });
      });
      break;
    case 'amber': {
      // a drop of honey with a little fern asleep in it
      const b = new THREE.SphereGeometry(0.44, 36, 28), P = b.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), t = smooth(0.1, -0.44, z), k = 1 - 0.46 * t; P.setXYZ(i, x * k, y * 0.62 * k, z * 1.16 - t * 0.08); }
      b.computeVertexNormals();
      const a0 = col(lo).clone(), b0 = col(hi).clone(), out = new THREE.Color(); g.add(b, { ...place, gem: 2, glow, c: { fn: p => out.copy(a0).lerp(b0, smooth(-0.3, 0.26, p.y + p.z * 0.2)) } });
      for (let i = 0; i < 9; i++) { const t = i / 8, x = (i % 2 ? 1 : -1) * 0.055 * (1 - t * 0.7), z = 0.2 - t * 0.42; g.ball(1, { at: shift([x, 0.262 - 0.16 * (z - 0.02) ** 2 * 4, z]), rot: [E.x, E.y + (i % 2 ? -0.7 : 0.7), E.z], s: [0.055 * (1 - t * 0.6) * s, 0.012 * s, 0.022 * s], c: '#8A4B12' }, 8); }
      break;
    }
    case 'turquoise': case 'opal': {
      // a smooth dome in a ring of gold
      const b = new THREE.SphereGeometry(0.42, 40, 24, 0, TAU, 0, Math.PI / 2), P = b.getAttribute('position') as THREE.BufferAttribute, wide = id === 'turquoise' ? 1.14 : 1.02;
      for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) * wide, P.getY(i) * 0.7, P.getZ(i) * 0.94);
      b.computeVertexNormals();
      const a0 = col(lo).clone(), b0 = col(hi).clone(), out = new THREE.Color(), vein = col('#8C6338'), hue = new THREE.Color();
      g.add(b, { ...place, glow: id === 'opal' ? 0.5 : 0.25, c: { fn: p => {
        out.copy(a0).lerp(b0, smooth(-0.1, 0.34, p.y + p.x * -0.25));
        if (id === 'turquoise') { const w = Math.abs(Math.sin(p.x * 7 + Math.sin(p.z * 9) * 1.3) * 0.6 + Math.sin(p.z * 8 - p.x * 4 + 1) * 0.4); return out.lerp(vein, 0.72 * (1 - smooth(0.02, 0.1, w))); }
        const q = Math.sin(p.x * 13 + Math.sin(p.z * 11) * 1.6) + Math.sin(p.z * 15 - p.x * 6 + 2); hue.setHSL(((q * 0.2 + p.x * 0.7 + 1) % 1 + 1) % 1, 0.85, 0.72);
        return out.lerp(hue, 0.62 * smooth(0.1, 0.9, Math.abs(q)));
      } } });
      const rx = 0.44 * wide, rz = 0.44 * 0.94, ring = new THREE.TorusGeometry(1, 0.075, 12, 44), R = ring.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < R.count; i++) { const x = R.getX(i), y = R.getY(i), z = R.getZ(i); R.setXYZ(i, x * rx, z * 0.62, -y * rz); }
      ring.computeVertexNormals(); g.add(ring, { ...place, c: { y: ['#D99A2B', '#FFE08A'] } });
      g.cyl(rx * 0.98, rx * 0.86, 0.09, { at: shift([0, -0.05, 0]), rot: o.rot, s: [s, s, s * (rz / rx)], c: '#E3A83C' }, 30);
      break;
    }
    case 'jade': {
      // a ring of jade, soft as soap, with a small leaf carved on it
      const t = new THREE.TorusGeometry(0.3, 0.17, 22, 46), P = t.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); P.setXYZ(i, x, z * 0.72, -y); }
      t.computeVertexNormals();
      const a0 = col(lo).clone(), b0 = col(hi).clone(), out = new THREE.Color(); g.add(t, { ...place, glow: 0.35, c: { fn: p => out.copy(a0).lerp(b0, smooth(-0.14, 0.15, p.y) * (0.8 + 0.2 * Math.sin(p.x * 11 + p.z * 7))) } });
      for (const k of [-1, 1]) g.ball(1, { at: shift([k * 0.075, 0.13, 0.32]), rot: [E.x, E.y + k * 0.9, E.z], s: [0.1 * s, 0.022 * s, 0.045 * s], c: '#E6FBEA' }, 12);
      break;
    }
    case 'moonstone': {
      // a half moon that keeps a little of the night's light
      const m = new THREE.Shape(), R = 0.48, q = 0.4, dx = 0.24; const a = Math.acos((dx * dx + R * R - q * q) / (2 * dx * R)), b = Math.acos((dx * dx + q * q - R * R) / (2 * dx * q));
      m.absarc(0, 0, R, a, TAU - a, false); m.absarc(dx, 0, q, Math.PI + b, Math.PI - b, true);
      const e = new THREE.ExtrudeGeometry(m, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.075, bevelSegments: 7, curveSegments: 40, steps: 1 });
      e.translate(0.1, 0, -0.05); e.rotateX(-Math.PI / 2); e.computeVertexNormals();
      const a0 = col(lo).clone(), b0 = col(hi).clone(), blue = col('#8FB2FF'), out = new THREE.Color();
      g.add(e, { ...place, glow: 1, c: { fn: p => out.copy(a0).lerp(b0, smooth(-0.16, 0.16, p.y)).lerp(blue, 0.4 * smooth(0.12, 0.5, Math.abs(p.z)) ) } });
      break;
    }
  }
}

/** A lighter and a darker colour of a gem, for sparks and rays. */
export const gemLight = (id: GemId): string => GEM_LOOK[id][2];
export const gemTints = (id: GemId): [ColorLike, ColorLike] => [shade(GEM_LOOK[id][0], 0.1), mix(GEM_LOOK[id][1], '#FFFFFF', 0.4)];
