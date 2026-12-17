/** Extra models only Cayo Coral needs (landmarks, set pieces). Register them with `defineModels`. */
import { Geo, type V3 } from '../../kit/geo';
import { defineModels, type Model, type Params } from '../types';
import { LEAF, bead, lighten, mix, shade } from './common';

/**
 * Banana plant, 2.5 tall: a soft trunk of rolled leaf sheaths, six wide arching leaves and a
 * hanging bunch of ripe bananas with a purple flower bud. About 1500 triangles.
 */
function bananaPlant(_p: Params, rnd: () => number): Model {
  const g = new Geo();
  const h = 1.55 + rnd() * 0.15;
  const stem: V3[] = [[0, 0, 0], [0.04, h * 0.5, 0], [0.1, h, 0]];
  g.taper(stem, t => 0.2 - 0.07 * t + (t < 0.1 ? 0.06 - t * 0.6 : 0), { c: { y: ['#8FCB7E', '#C6EB98'] }, sway: [0, 0.3] }, 9, 8, false);
  for (const y of [0.35, 0.7, 1.05]) g.ring(0.19 - 0.06 * (y / h), 0.02, { at: [0.1 * (y / h) * 0.9, y, 0], c: '#7DB871' }, 10, 4);
  const top: V3 = [0.1, h, 0];
  // big arching leaves, a little lighter toward the tips
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.3 + rnd() * 0.25;
    const len = 1.55 + rnd() * 0.3, droop = 0.8 + rnd() * 0.35;
    const ca = Math.cos(a), sa = Math.sin(a);
    const pt = (t: number): V3 => [top[0] + ca * len * t, top[1] + 0.05 + 0.55 * Math.sin(t * 1.9) - droop * t * t, top[2] + sa * len * t];
    g.blade([pt(0), pt(0.3), pt(0.65), pt(1)], t => 0.1 + 0.46 * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.04)) ** 0.7, 0.03,
      { c: { fn: (_q, _n, t) => mix(i % 2 ? '#4FB873' : '#62C77C', '#B9EC86', 0.15 + t * 0.55) }, sway: [0.5, 1.6] }, 9);
  }
  // hanging bunch: flower bud on a curved stalk and two hands of bananas
  const bud: V3[] = [[top[0], top[1] - 0.1, top[2] + 0.05], [top[0] + 0.12, top[1] - 0.45, top[2] + 0.22], [top[0] + 0.1, top[1] - 0.8, top[2] + 0.26]];
  g.tube(bud, 0.03, { c: '#8FCB7E', sway: 0.2 }, 6, 5);
  bead(g, { at: [top[0] + 0.1, top[1] - 0.95, top[2] + 0.27], s: [0.1, 0.16, 0.1], c: { y: ['#B04F86', '#E27BB3'] }, sway: 0.2 }, 7, 5);
  const yellow = '#FFD95A';
  for (let hand = 0; hand < 2; hand++) {
    const y0 = top[1] - 0.5 - hand * 0.17, x0 = top[0] + 0.12;
    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2 + hand * 0.8, rx = Math.cos(ang) * 0.1, rz = Math.sin(ang) * 0.1;
      const path: V3[] = [[x0 + rx, y0, top[2] + 0.22 + rz], [x0 + rx * 1.6, y0 - 0.12, top[2] + 0.22 + rz * 1.6], [x0 + rx * 1.6, y0 - 0.27, top[2] + 0.22 + rz * 1.5], [x0 + rx * 1.15, y0 - 0.38, top[2] + 0.22 + rz * 1.1]];
      g.taper(path, t => 0.045 + 0.03 * Math.sin(Math.PI * t) - 0.01 * t, { c: { y: [shade(yellow, 0.12), lighten(yellow, 0.1)] }, sway: 0.25 }, 6, 6, true);
      bead(g, { at: path[3], s: 0.025, c: '#7A5A3F', sway: 0.25 }, 5, 4);
    }
  }
  // grass-green sucker next to the trunk
  g.cone(0.06, 0.5, { at: [0.3, 0.25, 0.1], rot: [0, 0, -0.35], c: { y: [LEAF, '#B9EC86'] }, sway: [0, 0.6] }, 6);
  return { soft: g, radius: 0.3, thumb: { y: 1.2, zoom: 1.4 } };
}

defineModels({ banana_plant: bananaPlant });
