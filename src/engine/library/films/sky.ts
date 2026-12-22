/** The places, things and characters of the films about the sky and the Earth, in paper. Cut with ../paperKit.ts and ../lunaria/kit.ts. */
import type { SkyCutoutId, SkySetId } from '../../../data/stories/films/sky';
import type { CutoutDef, PaperThing, PropPainter, SetMaker } from '../paperKit';

export const SKY_SETS: Record<SkySetId, SetMaker> = {};
export const SKY_PROPS: Record<string, PropPainter | PaperThing> = {};
export const SKY_CUTOUTS: Record<SkyCutoutId, CutoutDef> = {};
