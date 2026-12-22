/** What the film about the dinosaurs is drawn with (its list is src/data/stories/films/dino.ts). */
import type { PaperThing } from '../paperKit';
import { HERD_PROPS } from './dinoHerd';
import { DINO_THINGS } from './dinoThings';

export { DINO_SETS } from './dinoSets';
export const DINO_PROPS: Record<string, PaperThing> = { ...HERD_PROPS, ...DINO_THINGS };
