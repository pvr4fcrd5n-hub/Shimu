/**
 * Cumbre Estelar finds: a glowing star fragment (a chipped shard), a small ice crystal and a snow flower.
 * (The mountain's firefly uses the existing `firefly` bug model.) Same scale and framing as the
 * other finds: about 0.1–0.3 tall, resting on y = 0, thumbnail looking at about half height.
 */
import * as THREE from 'three';
import { Geo, type V3 } from '../../kit/geo';
import { mix } from '../../kit/palette';
import { defineModels, type Model } from '../types';
import { C, bead, hi, pose, settle, shine, WHITE } from './common';

defineModels({
  // A chipped, glowing shard of starlight (a faceted nugget, not a five-point star, so it never
  // looks like the stars kids earn for real tasks): a warm cream-gold bipyramid with a smaller chip
  // leaning on it, a bright core and a few sparkles caught on its faces.
  star_fragment: (p): Model => {
    const c = C(p, 0, '#FFD36B');
    const s = new Geo();
    const shard = (r: number, hTop: number, hBot: number): Geo => {
      const k = new Geo();
      k.cone(r, hTop, { at: [0, hTop / 2, 0], c: { y: [mix(c, '#FFF3C4', 0.35), mix(c, '#FFFDF0', 0.8)] }, flat: true, glow: 0.85 }, 5);
      k.cone(r, hBot, { at: [0, -hBot / 2, 0], rot: [Math.PI, 0, 0], c: { y: [mix(c, '#E9A6C8', 0.35), mix(c, '#F2B94E', 0.3)] }, flat: true, glow: 0.7 }, 5);
      return k;
    };
    s.merge(shard(0.06, 0.13, 0.05), { rot: [0.12, 0.3, -0.18] });
    s.merge(shard(0.032, 0.07, 0.03), { at: [0.06, -0.02, 0.025], rot: [0.3, 1.1, -0.9] });
    // the bright core shows through the front faces
    s.ball(0.022, { at: [0.004, 0.03, 0.03], s: [1, 1.2, 0.6], c: '#FFFBE6', glow: 1 }, 8);
    for (const [x, y, z, r] of [[0.05, 0.1, 0.03, 0.008], [-0.055, 0.04, 0.02, 0.007]] as [number, number, number, number][]) {
      bead(s, { at: [x, y, z], s: [r, r * 2.4, r], c: WHITE, glow: 1 }, 5, 4);
      bead(s, { at: [x, y, z], s: [r * 2.4, r, r], c: WHITE, glow: 1 }, 5, 4);
    }
    shine(s, [-0.02, 0.07, 0.04], 0.009, 0.8);
    return { soft: pose(s, [0.1, 0.4, 0.05]), thumb: { y: 0.08 } };
  },

  ice_crystal_item: (p): Model => {
    const c = C(p, 0, '#BCD2FF');
    const g = new Geo();
    const crystal = (r: number, h: number): Geo => {
      const k = new Geo();
      k.cyl(r, r * 1.06, h, { at: [0, h / 2, 0], c: { y: [mix(c, '#8FA6EC', 0.5), hi(c, 0.35)] }, flat: true, glow: 0.45 }, 6);
      k.cone(r, r * 1.9, { at: [0, h + r * 0.95, 0], c: { y: [hi(c, 0.35), hi(c, 0.8)] }, flat: true, glow: 0.55 }, 6);
      // a bright face running up one side
      k.add(new THREE.BoxGeometry(r * 0.5, h * 0.8, 0.004), { at: [0, h * 0.5, r * 0.87], c: hi(c, 0.85), glow: 0.6 });
      return k;
    };
    g.merge(crystal(0.04, 0.16));
    g.merge(crystal(0.02, 0.07), { at: [0.035, 0.0, 0.012], rot: [0.2, 0.5, -0.7] });
    shine(g, [-0.014, 0.12, 0.03], 0.008, 0.6);
    return { soft: pose(g, [0.15, 0.5, 0.35]), thumb: { y: 0.09 } };
  },

  snow_flower: (p): Model => {
    const pc = C(p, 0, '#F7F2FF');
    const g = new Geo();
    // little snow mound, felted stem and two soft leaves
    g.ball(0.06, { at: [0, 0.008, 0], s: [1.35, 0.42, 1.25], c: { y: ['#DCD3F4', '#FFFFFF'] } }, 12);
    const top: V3 = [0.006, 0.24, 0.02];
    g.taper([[0, 0.005, 0], [0.004, 0.13, 0.008], top], t => 0.011 * (1 - t * 0.25), { c: { y: ['#7DA99A', '#B4D6C4'] }, sway: [0, 0.4] }, 8, 6, false);
    for (const [h, a] of [[0.06, 0.9], [0.09, -2.0]] as [number, number][]) {
      const base: V3 = [0.002, h, 0.004];
      const tip: V3 = [base[0] + Math.sin(a) * 0.09, h + 0.05, base[2] + Math.cos(a) * 0.09];
      const m: V3 = [base[0] + Math.sin(a) * 0.045, h + 0.04, base[2] + Math.cos(a) * 0.045];
      g.blade([base, m, tip], u => 0.018 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.92 + 0.05)), 0.7), 0.007,
        { c: { fn: (_p, _n, u) => mix('#8DB8A8', '#D2E8DC', 0.2 + u * 0.6) }, sway: [0.1, 0.4] }, 6);
    }
    // star-shaped woolly petals with lilac tips and a yellow heart
    const h = new Geo();
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const len = i % 2 ? 0.05 : 0.058;
      h.ball(1, { at: [Math.cos(a) * len * 0.62, 0, Math.sin(a) * len * 0.62], rot: [0, -a, 0.06], s: [len * 0.62, 0.011, 0.017],
        c: { fn: (q: THREE.Vector3) => mix(pc, '#C9B4F4', Math.max(0, q.x) * 0.55) } }, 8);
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      h.ball(0.011, { at: [Math.cos(a) * 0.014, 0.008, Math.sin(a) * 0.014], c: { y: ['#F7B34C', '#FFE070'] } }, 6);
    }
    h.ball(0.013, { at: [0, 0.012, 0], c: '#FFE88A' }, 6);
    g.merge(h, { at: top, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.7, 0, 0, 'YXZ')) });
    return { soft: settle(g), thumb: { y: 0.17 } };
  },
});
