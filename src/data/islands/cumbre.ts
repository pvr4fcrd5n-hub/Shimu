/**
 * Cumbre Estelar — LAB DRAFT of the terrain only (lead's lookdev). A mountain whose long south face
 * looks at the camera; the summit with the observatory stands at the far north, the sea right behind.
 */
import type { IslandDef, PropPlacement } from '../islandDef';

const L = (es: string, en: string): { es: string; en: string } => ({ es, en });
const pine = (x: number, z: number, s = 1): PropPlacement => ({ model: 'tree_pine', x, z, s, rot: x * 3.7 });
const crag = (x: number, z: number, s = 1): PropPlacement => ({ model: 'rock_big', x, z, s, rot: x * 1.9 + z });

/** The stone path from the balloon up to the summit. */
const MAIN: [number, number][] = [
  [3.6, 12.6], [2.6, 9.2], [0.6, 5.6], [-2.6, 2.6], [-5.6, -0.4], [-6.6, -3.8], [-4.6, -6.8], [-1, -7.7], [2.6, -7.5], [4.7, -9], [3.7, -10.8], [1.3, -11.6],
];

export const CUMBRE: IslandDef = {
  id: 'cumbre',
  half: 32,
  seed: 29,
  land: [
    { x: 0, z: -4, r: 15.5 },
    { x: 1.5, z: 10.5, r: 8.5 },
    { x: -11.5, z: 3, r: 8.5 },
    { x: 12, z: 2.5, r: 8.5 },
    { x: -18.5, z: 9, r: 3.2 }, { x: -21, z: 12.5, r: 2.4 },
    { x: 19, z: 9, r: 3.4 }, { x: 22, z: 12, r: 2.4 },
    { x: 8, z: 17, r: 3.5 }, { x: -6, z: 17.5, r: 3.2 },
    { x: -9, z: -15, r: 4 }, { x: 9, z: -15, r: 4 },
  ],
  hills: [
    { x: 0, z: -6.5, r: 17, h: 2.3, soft: 0.85 },
    { x: 0, z: -8, r: 10.5, h: 1.4, soft: 0.1, flat: 0.72 },
    { x: 0, z: -11, r: 5.4, h: 1.3, soft: 0.1, flat: 0.6 },
    { x: 12.5, z: 3, r: 5, h: 0.45, soft: 0.6 },
  ],
  ponds: [{ x: -12, z: 4.5, r: 1.7 }],
  beach: 3.2,
  colors: {
    grass: '#C4E8C2', grass2: '#A8DCCB', sand: '#E9E3F5', path: '#DDD2F0', cliff: '#B9A8E0',
    shallow: '#A9DDF7', deep: '#5A8EDD', plaza: '#F4EFFF',
    high: { rockAt: 3.0, rock: '#C3B4E6', snowAt: 4.3, snow: '#FBFAFF' },
  },
  paths: [
    { kind: 'stone', w: 2.2, pts: MAIN },
    { kind: 'stone', w: 1.9, pts: [[-1, 4], [-5, 5], [-9, 5.2]] },
    { kind: 'stone', w: 1.9, pts: [[1.5, 6.5], [5.5, 5], [9.5, 4]] },
  ],
  pads: [{ x: 5.8, z: 13.2, r: 2.8, kind: 'wood' }, { x: 0, z: -11.6, r: 2.6, kind: 'stone' }],

  props: [
    { model: 'balloon', x: 6.8, z: 12.6, label: L('globo', 'balloon') },
    // pines round the foot of the mountain
    pine(-9, 10, 1.1), pine(-13, 9.5), pine(-16, 4, 1.15), pine(-15, -1), pine(-12, -5, 1.1), pine(-13.5, -8.5),
    pine(10, 9.5), pine(14, 8.5, 1.1), pine(17, 3.5), pine(15.5, -2, 1.15), pine(12.5, -6), pine(13, -9.5, 1.1),
    pine(-9.5, -2.5, 0.9), pine(9, -3, 0.9),
    // crags behind the summit: the mountain's silhouette, and nobody walks round the back
    crag(-8, -13.5, 1.8), crag(-5, -15, 2.2), crag(-1.5, -15.6, 2.6), crag(2.5, -15.4, 2.3), crag(6, -14.6, 2), crag(9, -12.8, 1.7),
    crag(-10.5, -11, 1.5), crag(11, -10.5, 1.5),
    // lanterns along the way up
    ...([[1.2, 9.6], [-0.9, 4.4], [-4.9, 1.8], [-7.9, -2.6], [-6.2, -6.6], [-1.4, -9.1], [4.1, -6.4], [5.6, -10.4]] as [number, number][])
      .map(([x, z], i): PropPlacement => ({ model: 'stone_lantern', x, z, s: 1.3, rot: i * 1.9, label: L('farol', 'lantern') })),
  ],
  scatter: [
    { models: ['grass_tuft'], count: 110, area: 'grass', minDist: 1.1, s: [0.8, 1.25], seed: 1 },
    { models: ['flower_patch'], count: 16, area: 'grass', minDist: 2.6, seed: 2 },
    { models: ['rock'], count: 14, area: 'all', minDist: 3.5, seed: 5 },
  ],
  spots: [
    { id: 'balloon_deck', service: 'balloon', x: 5.4, z: 14.4, r: 1.8, label: 'Globo', top: 2.6 },
    { id: 'summit', service: 'none', x: 0, z: -11.6, r: 2.4, label: 'Cumbre' },
  ],
  npcs: [],
  finds: [],
  spawn: { x: 3.6, z: 12.4 },
  ambient: { music: { day: 'bosque', evening: 'bosque', night: 'bosque' }, butterflies: 2, birds: 3, fireflies: false, snow: true },
};
