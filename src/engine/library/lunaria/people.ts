import type { CutoutId } from '../../../data/stories/types';
import { TOY, type CutoutDef } from '../paperKit';
type LunariaCutoutId = Extract<CutoutId, 'spark' | 'spark_out' | 'weaver' | 'swallower' | 'echo' | 'pillow'>;
const blob: CutoutDef = { face: [0, 0.5, 0.4], fs: 1, h: 1, mat: TOY, build: (g, c) => { g.ball(0.42, { at: [0, 0.46, 0], c }, 20); } };
export const LUNARIA_CUTOUTS: Record<LunariaCutoutId, CutoutDef> = { spark: blob, spark_out: blob, weaver: blob, swallower: blob, echo: blob, pillow: blob };
