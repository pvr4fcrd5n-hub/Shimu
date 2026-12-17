/**
 * Isla Shimu — the home island (see docs/WORLD_BRIEF.md). x east, z south (toward the camera).
 * Plaza at the centre, lighthouse hill north, village around, big beach south.
 */
import type { IslandDef } from '../islandDef';

export const SHIMU: IslandDef = {
  id: 'shimu',
  half: 36,
  seed: 7,
  land: [
    { x: 0, z: -1, r: 18 },
    { x: -11, z: -10, r: 13 },
    { x: 11, z: -10, r: 13.5 },
    { x: 0, z: -19, r: 9.5 },
    { x: -14, z: 6, r: 11.5 },
    { x: 14, z: 6, r: 11.5 },
    { x: 0, z: 13, r: 11.5 },
    { x: -21, z: -2, r: 7.5 },
    { x: 22, z: 4, r: 6.5 },
    { x: -9, z: 18, r: 6.5 },
    { x: 10, z: 18, r: 6.5 },
  ],
  hills: [
    { x: 0, z: -20, r: 8, h: 1.35, soft: 0.75 },
    { x: -17, z: -12, r: 6, h: 0.5, soft: 1 },
  ],
  ponds: [{ x: 17, z: -10.5, r: 3 }],
  beach: 2.6,
  beachZones: [
    { x: 0, z: 19, r: 11 },
    { x: -9, z: 20, r: 8 },
    { x: 10, z: 20, r: 8 },
  ],
  colors: {
    grass: '#A5E28C',
    grass2: '#8AD88E',
    sand: '#F9E1AE',
    path: '#F3D6A2',
    cliff: '#7CCB86',
    shallow: '#86E6DD',
    deep: '#3FA9DA',
    plaza: '#FFEFD8',
  },
  paths: [
    // plaza spokes
    { kind: 'sand', w: 2.3, pts: [[0, -7], [0.4, -11], [-0.3, -15], [0, -18.5]] },           // north → lighthouse
    { kind: 'sand', w: 2.1, pts: [[-4, -5.5], [-7.5, -8.5], [-11, -10.5]] },                 // NW → library
    { kind: 'sand', w: 2.1, pts: [[4, -5.5], [7.5, -8.5], [11, -10.5]] },                    // NE → workshop
    { kind: 'sand', w: 2.2, pts: [[5, -2], [9, -2.6], [13, -2], [16.5, -2.5]] },             // east → nest school
    { kind: 'sand', w: 2.2, pts: [[-5, -2], [-9, -2.6], [-13, -2], [-17, -2.5]] },           // west → café
    { kind: 'sand', w: 2.5, pts: [[0, 3], [0.3, 6.5], [0, 10], [0, 13.5]] },                 // south → beach
    { kind: 'sand', w: 2.1, pts: [[0, 8], [-4, 8.6], [-8, 8], [-12, 8.8]] },                 // → casitas
    { kind: 'sand', w: 2.1, pts: [[0, 8], [4, 8.6], [8, 8], [12, 8.6], [16, 7.5], [20, 6]] }, // → shops, balloon
    // outer loop
    { kind: 'stone', w: 1.5, pts: [[-17, -2.5], [-17.5, 2], [-15, 6], [-12, 8.8]] },
    { kind: 'stone', w: 1.5, pts: [[16.5, -2.5], [17.5, 1], [16.5, 4.5], [16, 7.5]] },
    { kind: 'stone', w: 1.4, pts: [[11, -10.5], [13.5, -7], [16.5, -2.5]] },
    { kind: 'stone', w: 1.4, pts: [[-11, -10.5], [-14.5, -7], [-17, -2.5]] },
  ],
  pads: [
    { x: 0, z: -2, r: 5.4, kind: 'plaza' },
    { x: 21.5, z: 5, r: 2.9, kind: 'wood' },
  ],
  props: [],
  scatter: [],
  spots: [],
  npcs: [],
  finds: [],
  spawn: { x: 0, z: 5.5, face: Math.PI },
  ambient: { music: { day: 'home_day', evening: 'home_evening', night: 'home_night' }, butterflies: 8, birds: 3, fireflies: true },
};
