/**
 * The world of the Cuentos de Lunaria, in paper: the attic with the Moon Mirror, the violet land where the
 * rivers run up, the forest that whispers, the bridge of mist, the tower of jars… and who lives there.
 * Drawn with ./paperKit.ts; ./paper.ts puts them next to the rest of the library's places.
 */
import type { CutoutId, SetId } from '../../data/stories/types';
import { TOY, backCard, lerpC, noise2, type CutoutDef, type PageFormat, type PaperSet, type PropPainter } from './paperKit';

export type LunariaSetId = Extract<SetId, 'attic' | 'lunaria' | 'lunaria_gray' | 'lunaria_snow' | 'whispers' | 'mist' | 'tower' | 'loom' | 'dining' | 'silence' | 'lookout'>;
type LunariaCutoutId = Extract<CutoutId, 'spark' | 'spark_out' | 'weaver' | 'swallower' | 'echo' | 'pillow'>;

const plain = (a: string, b: string, sky: [string, string, string]) => (f: PageFormat): PaperSet => ({
  light: { color: '#E8DDFF', k: 0.85 },
  ground: (x, z) => lerpC(a, b, noise2(x * 3, z * 3)),
  panels: [backCard(f, sky)],
});

export const LUNARIA_SETS: Record<LunariaSetId, (f: PageFormat, seed: number) => PaperSet> = {
  attic: plain('#C99A6A', '#E0B688', ['#E9CFA8', '#C9A27A', '#8E6A5A']),
  lunaria: plain('#8E7BC9', '#B6A4E6', ['#D9C2FF', '#9A7FDC', '#5B4AA8']),
  lunaria_gray: plain('#8C8AA0', '#A9A8BA', ['#CFCEDC', '#9C9AB0', '#6A6884']),
  lunaria_snow: plain('#C9CBE0', '#E6E8F4', ['#C6C8E6', '#8E90C0', '#55588E']),
  whispers: plain('#5E7F86', '#7FA59C', ['#A9C9D0', '#5E7FA0', '#33456E']),
  mist: plain('#A9B8E0', '#D3DDF6', ['#E6EDFF', '#A9B4E6', '#6A6FB8']),
  tower: plain('#8E6E8E', '#A98AA4', ['#6A5A92', '#4E4280', '#2E2A5E']),
  loom: plain('#6E6A92', '#8E8AB2', ['#6A6696', '#4A4676', '#2C2A52']),
  dining: plain('#D9A878', '#EBC59A', ['#FFE9C6', '#FFDFB4', '#F6CFA0']),
  silence: plain('#9A9AAE', '#B6B6C6', ['#C6C6D4', '#8E8EA6', '#5C5C78']),
  lookout: plain('#6E6AB4', '#918ED2', ['#8E86D8', '#4E4AA0', '#282860']),
};

export const LUNARIA_PROPS: Record<string, PropPainter> = {};

const blob: CutoutDef = { face: [0, 0.5, 0.4], fs: 1, h: 1, mat: TOY, build: (g, c) => { g.ball(0.42, { at: [0, 0.46, 0], c }, 20); } };
export const LUNARIA_CUTOUTS: Record<LunariaCutoutId, CutoutDef> = { spark: blob, spark_out: blob, weaver: blob, swallower: blob, echo: blob, pillow: blob };
