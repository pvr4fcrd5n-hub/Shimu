/**
 * Lámpara Geoda, the prize of the collection "Brillos de la Laguna": a stone cut in two on a wooden foot. Its hollow is
 * full of crystals that light the room, and three of them grew outside. Front = +z, one cell of 0.5.
 */
import { Geo } from '../../kit/geo';
import { crystal } from '../../kit/gem';
import { mix, type ColorLike } from '../../kit/palette';
import { geodeBack, geodeFace } from '../props/laguna';
import { defineModels, type Model, type Params } from '../types';
import { colorP, lighten, shade, upTo } from '../props/common';

function lampGeode(p: Params): Model {
  const wood = colorP(p, 'c0', '#C98F62'), gem = colorP(p, 'c1', '#8A62DC'), g = new Geo();
  g.turned([[0, 0], [0.165, 0], [0.178, 0.018], [0.165, 0.042], [0.1, 0.054], [0.085, 0.075], [0, 0.078]], { c: { y: [shade(wood, 0.22), lighten(wood, 0.24)] } }, 26, 3);
  g.ring(0.166, 0.0075, { at: [0, 0.034, 0], c: { y: ['#E2A23C', '#FFE08A'] } }, 28, 6);
  const k = { cx: 0, cy: 0, rx: 0.188, ry: 0.176, z: 0, seed: 3.4 }, one = new Geo(), tip = lighten(gem, 0.72), pink = mix(gem, '#FF7FB4', 0.55), inside: [ColorLike, ColorLike][] = [[gem, tip], [pink, '#FFE3F0'], [gem, tip]];
  geodeFace(one, k, { gem: inside, bands: [[0.94, '#9C82AE'], [0.89, '#FFF7EC'], [0.84, '#F3B892'], [0.79, '#FFE9D2'], [0.75, '#C99AE0'], [0.7, '#F3E6FF']], n: 11, seg: 36, size: 0.074, depth: 0.085, small: 2, glow: 0.55 });
  geodeBack(one, k, 0.125, { seg: 30 });
  // the light itself, deep in the hollow
  one.ball(0.062, { at: [0, 0, -0.088], s: [1, 1, 0.4], c: '#FFE6FA', glow: 0.9 }, 12);
  for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.3; crystal(one, { h: 0.034, r: 0.012, c: inside[i % 3]!, at: [Math.sin(a) * 0.03, Math.cos(a) * 0.03, -0.07], q: upTo([Math.sin(a) * 0.45, Math.cos(a) * 0.45, 1]), seed: 21 + i, gem: 2, glow: 0.6 }); }
  g.merge(one, { at: [0, 0.238, -0.005], rot: [-0.2, 0, 0] });
  [[-0.115, 0.1, -0.55, 0.075], [-0.075, 0.13, -0.28, 0.05], [0.13, 0.07, 0.6, 0.06]].forEach(([x, z, r, h], i) => crystal(g, { h: h!, r: 0.0175 - i * 0.002, c: inside[i]!, at: [x!, 0.036, z!], rot: [0.35, 0, -r!], seed: 6 + i, gem: 2, glow: 0.45 }));
  return { hard: g, thumb: { y: 0.21, zoom: 1.05 } };
}

defineModels({ fu_lamp_geode: lampGeode });
