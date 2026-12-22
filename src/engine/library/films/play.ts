/** The places and things of the film about making games, in paper. Cut with ../paperKit.ts, ./lifeKit.ts and ./playKit.ts. */
import type { PlaySetId } from '../../../data/stories/films/play';
import type { PaperThing, SetMaker } from '../paperKit';
import { RABBIT_PROPS } from './playRabbit';
import { PLAY_SETS as SETS } from './playSets';
import { THING_PROPS } from './playThings';

export const PLAY_SETS: Record<PlaySetId, SetMaker> = SETS;
export const PLAY_PROPS: Record<string, PaperThing> = { ...RABBIT_PROPS, ...THING_PROPS };
