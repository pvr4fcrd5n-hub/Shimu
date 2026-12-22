/** The places, things and characters of the films about living things and us, in paper. Cut with ../paperKit.ts, ../lunaria/kit.ts and ./lifeKit.ts. */
import type { LifeCutoutId, LifeSetId } from '../../../data/stories/films/life';
import type { CutoutDef, PaperThing, PropPainter, SetMaker } from '../paperKit';
import { BEE_PROPS } from './lifeBees';
import { BOTTLE_PROPS } from './lifeBottle';
import { CACAO_PROPS } from './lifeCacao';
import { HEART_PROPS } from './lifeHeart';
import { INSIDE_SETS } from './lifeInside';
import { MONARCH_PROPS } from './lifeMonarch';
import { OLD_SETS } from './lifeOldSets';
import { GARDEN_SETS } from './lifeSets';
import { WILD_SETS } from './lifeWild';

export const LIFE_SETS: Record<LifeSetId, SetMaker> = { ...GARDEN_SETS, ...WILD_SETS, ...OLD_SETS, ...INSIDE_SETS };
export const LIFE_PROPS: Record<string, PropPainter | PaperThing> = { ...BEE_PROPS, ...MONARCH_PROPS, ...CACAO_PROPS, ...HEART_PROPS, ...BOTTLE_PROPS };
export const LIFE_CUTOUTS: Record<LifeCutoutId, CutoutDef> = {};
