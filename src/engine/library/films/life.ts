/** The places, things and characters of the films about living things and us, in paper. Cut with ../paperKit.ts and ../lunaria/kit.ts. */
import type { LifeCutoutId, LifeSetId } from '../../../data/stories/films/life';
import type { CutoutDef, PaperThing, PropPainter, SetMaker } from '../paperKit';

export const LIFE_SETS: Record<LifeSetId, SetMaker> = {};
export const LIFE_PROPS: Record<string, PropPainter | PaperThing> = {};
export const LIFE_CUTOUTS: Record<LifeCutoutId, CutoutDef> = {};
