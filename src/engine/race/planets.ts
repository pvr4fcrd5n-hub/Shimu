/** What each little planet is like: its light, its ground, its road and what grows there. */
import type { ColorLike } from '../kit/palette';
import type { Params } from '../models/types';
import type { Wave } from './course';

import type { RacePlanet } from '../api';

export type PlanetId = RacePlanet;

export interface Plant {
  model: string; params?: Params;
  /** How many round the whole planet. */ n: number;
  size: [number, number];
  /** How far from the edge of the road. */ from: number; to: number;
  /** Room it needs. */ gap: number;
  /** Looks at the road (houses, signs). */ faces?: boolean;
  /** Only on dry land. */ dry?: boolean;
}

export interface PlanetLook {
  /** The hour of its light (the game's own moods). */ hour: number;
  /** The sky: at the planet's edge, in the middle, overhead. */ sky: [string, string, string];
  stars: number;
  /** Soft light on everything, so night still reads. */ glow: number;
  bends: Wave[]; hills: Wave[];
  /** How high the land rises away from the road, and from what height it is under water. */ rise: number; water: { level: number; shallow: string; deep: string } | null;
  ground: { lo: ColorLike; hi: ColorLike; edge: ColorLike; spot: ColorLike };
  road: [ColorLike, ColorLike]; dash: ColorLike; kerb: [ColorLike, ColorLike];
  pennants: ColorLike[];
  plants: Plant[];
  cloud: string;
  /** What rolls about on the road. */ ball: string;
}

const w = (a: number, k: number, p = 0): Wave => ({ a, k, p });

export const PLANETS: Record<PlanetId, PlanetLook> = {
  pradera: {
    hour: 10.5, sky: ['#EAF9FF', '#A9E0FA', '#5DB4F2'], stars: 0, glow: 0,
    bends: [w(4.6, 3), w(1.8, 7, 1)], hills: [w(0.8, 4, 0.5), w(0.35, 9, 2)],
    rise: 1.5, water: { level: -1.05, shallow: '#9BEBE4', deep: '#5CC5E6' },
    ground: { lo: '#7FD082', hi: '#B9EE94', edge: '#EBD9A0', spot: '#FFF3B8' },
    road: ['#F1DDB0', '#E9CF9B'], dash: '#FFFDF2', kerb: ['#FF9CB4', '#FFF6E4'],
    pennants: ['#FF9CB4', '#FFD166', '#7FCBEA', '#B7E394', '#C9B4F4'],
    plants: [
      { model: 'windmill', n: 5, size: [1.5, 1.7], from: 5.5, to: 10, gap: 5, faces: true, dry: true },
      { model: 'cottage', n: 9, size: [1.15, 1.35], from: 3.6, to: 8, gap: 4.4, faces: true, dry: true },
      { model: 'tree_round', n: 46, size: [0.9, 1.35], from: 2.6, to: 17, gap: 2.7, dry: true },
      { model: 'tree_puff', n: 24, size: [0.85, 1.15], from: 2.4, to: 15, gap: 2.4, dry: true },
      { model: 'hay', n: 16, size: [0.9, 1.1], from: 1.2, to: 9, gap: 1.6, dry: true },
      { model: 'bush', n: 40, size: [0.7, 1.05], from: 1.1, to: 12, gap: 1.3, dry: true },
      { model: 'tulips', n: 46, size: [1.1, 1.5], from: 0.7, to: 5, gap: 1.1, dry: true },
      { model: 'flower_patch', n: 46, size: [1.1, 1.5], from: 0.7, to: 7, gap: 1.1, dry: true },
    ],
    cloud: '#FFFFFF', ball: 'hay',
  },
  playa: {
    hour: 16.6, sky: ['#FFF1D2', '#FFC9B4', '#7FC4EE'], stars: 0, glow: 0,
    bends: [w(5.2, 2, 0.6), w(2.2, 5)], hills: [w(0.5, 3), w(0.35, 8, 1)],
    rise: 1.0, water: { level: -0.35, shallow: '#8CEBE0', deep: '#36B4DC' },
    ground: { lo: '#F3D79B', hi: '#FFEBBD', edge: '#FFF2D0', spot: '#A6DF8E' },
    road: ['#E3B98A', '#D9AB7A'], dash: '#FFF6E4', kerb: ['#6FD3D8', '#FFF6E4'],
    pennants: ['#6FD3D8', '#FF9E8A', '#FFE27A', '#FF9CC0'],
    plants: [
      { model: 'palm', n: 60, size: [0.9, 1.3], from: 1.8, to: 13, gap: 2.4, dry: true },
      { model: 'parasol', n: 20, size: [1, 1.15], from: 1.9, to: 6, gap: 2.4, dry: true },
      { model: 'sandcastle', n: 14, size: [1.1, 1.5], from: 1.3, to: 6, gap: 2, faces: true, dry: true },
      { model: 'coral_branch', n: 22, size: [0.9, 1.3], from: 1.1, to: 9, gap: 1.6 },
      { model: 'starfish_deco', n: 26, size: [1.2, 1.7], from: 0.8, to: 6, gap: 1.2, dry: true },
      { model: 'bush', n: 22, size: [0.6, 0.9], from: 1.4, to: 10, gap: 1.6, dry: true },
      { model: 'rock', n: 18, size: [1.1, 1.9], from: 1.6, to: 14, gap: 1.8 },
    ],
    cloud: '#FFF0E2', ball: 'beach_ball',
  },
  dulce: {
    hour: 17.6, sky: ['#FFE3EC', '#F9BEDD', '#A9A4F0'], stars: 0.25, glow: 0.08,
    bends: [w(4.2, 4, 0.3), w(1.6, 9)], hills: [w(0.95, 5), w(0.3, 11, 1)],
    rise: 1.9, water: { level: -0.95, shallow: '#FFD9E8', deep: '#F59CC4' },
    ground: { lo: '#F7A9CB', hi: '#FFD6E4', edge: '#FFF1DC', spot: '#FFFFFF' },
    road: ['#D9A06B', '#CC8F5B'], dash: '#FFF6E4', kerb: ['#F0606A', '#FFFFFF'],
    pennants: ['#F0606A', '#FFFFFF', '#7FD494', '#7DB6F2', '#FFE27A'],
    plants: [
      { model: 'ginger_house', n: 9, size: [1.2, 1.4], from: 3.6, to: 8, gap: 4.4, faces: true, dry: true },
      { model: 'lollipop', n: 52, size: [0.9, 1.4], from: 1.7, to: 14, gap: 2, faces: true, dry: true },
      { model: 'cotton_tree', n: 30, size: [0.9, 1.3], from: 2.4, to: 15, gap: 2.6, dry: true },
      { model: 'cane', n: 34, size: [0.9, 1.3], from: 1.1, to: 9, gap: 1.8, faces: true, dry: true },
      { model: 'gumdrops', n: 52, size: [0.9, 1.4], from: 0.8, to: 9, gap: 1.3, dry: true },
      { model: 'cupcake', n: 18, size: [1, 1.5], from: 1.6, to: 9, gap: 2, dry: true },
    ],
    cloud: '#FFE9F4', ball: 'gumball',
  },
  nieve: {
    hour: 8.2, sky: ['#FBEFF6', '#C6DDF7', '#7DA9E6'], stars: 0, glow: 0,
    bends: [w(4.8, 3, 0.8), w(2.0, 6)], hills: [w(1.1, 4), w(0.35, 9, 1)],
    rise: 2.1, water: { level: -1.0, shallow: '#D3F1FB', deep: '#9CCFEE' },
    ground: { lo: '#D8E4F8', hi: '#FFFFFF', edge: '#F2F6FF', spot: '#C9DBF5' },
    road: ['#C9D7EE', '#BCCDE8'], dash: '#FFFFFF', kerb: ['#7DB6F2', '#FFFFFF'],
    pennants: ['#7DB6F2', '#FF9CC0', '#FFE27A', '#B6ECC4'],
    plants: [
      { model: 'igloo', n: 10, size: [1, 1.25], from: 3.2, to: 8, gap: 4, faces: true, dry: true },
      { model: 'pine_snowy', n: 74, size: [0.85, 1.4], from: 2.2, to: 16, gap: 2.2, dry: true },
      { model: 'snowman', n: 16, size: [0.95, 1.25], from: 1.5, to: 6, gap: 2.4, faces: true, dry: true },
      { model: 'ice', n: 30, size: [0.8, 1.4], from: 1.4, to: 12, gap: 1.8 },
      { model: 'snow_heap', n: 40, size: [0.8, 1.5], from: 0.9, to: 10, gap: 1.5, dry: true },
    ],
    cloud: '#FFFFFF', ball: 'snowball',
  },
  luna: {
    hour: 21.5, sky: ['#6C5BB5', '#3D3A86', '#1E1F55'], stars: 1, glow: 0.2,
    bends: [w(5.0, 3, 1.2), w(2.2, 5), w(0.8, 11)], hills: [w(1.0, 5), w(0.4, 9, 1)],
    rise: 1.7, water: null,
    ground: { lo: '#6B63B8', hi: '#9A8FDE', edge: '#C9B4F4', spot: '#5A52A6' },
    road: ['#8FA8F0', '#7D96E6'], dash: '#FFF3C4', kerb: ['#FFE27A', '#FFFFFF'],
    pennants: ['#FFE27A', '#FF9CC0', '#8FE6E0', '#C9B4F4'],
    plants: [
      { model: 'crystal', n: 60, size: [0.8, 1.5], from: 1.4, to: 14, gap: 1.8 },
      { model: 'crater', n: 34, size: [0.8, 1.7], from: 2.0, to: 14, gap: 2.6 },
      { model: 'star_lamp', n: 34, size: [0.95, 1.15], from: 0.9, to: 3, gap: 3, faces: true },
      { model: 'moon_tree', n: 40, size: [0.9, 1.35], from: 2.2, to: 14, gap: 2.4 },
      { model: 'dome', n: 7, size: [1.1, 1.3], from: 3.6, to: 8, gap: 4.6, faces: true },
    ],
    cloud: '#A79CE8', ball: 'moonball',
  },
};
