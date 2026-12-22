/** The places, things and characters of the films about the sky and the Earth, in paper: ./skyKit.ts has the tools, ./skyMap.ts the printed skins, the others the things. */
import type { SkyCutoutId } from '../../../data/stories/films/sky';
import type { CutoutDef, PaperThing, PropPainter } from '../paperKit';
import { BODY_PROPS } from './skyBodies';
import { EARTHLY_CUTOUTS, EARTHLY_PROPS } from './skyEarthly';
import { PLANET_PROPS } from './skyPlanets';

export { SKY_SETS } from './skySets';
export const SKY_PROPS: Record<string, PropPainter | PaperThing> = { ...BODY_PROPS, ...PLANET_PROPS, ...EARTHLY_PROPS };
export const SKY_CUTOUTS: Record<SkyCutoutId, CutoutDef> = EARTHLY_CUTOUTS;
