/** The 3D pictures of the lessons. A chunk of its own: only a lesson that has one brings it in. */
import { itemDef, npcDef } from '../../data';
import { LESSON_PEOPLE, LESSON_THINGS } from '../../data/lessonThings';
import type { ThumbRequest } from '../api';

export { PictureJob, type PictureAsk } from './picture';
export { thingObject, type Thing } from './things';
export { asOnADie, thingSet, type ThingSet } from './set';
export { LESSON_THINGS };

/** What is already in the game (its things, its friends, the children of the lessons) has the picture it has everywhere. */
export function sameAs(is: string, size?: number): ThumbRequest | null {
  const kid = LESSON_PEOPLE[is], def = LESSON_THINGS[is];
  if (kid) return { kind: 'avatar', avatar: kid.avatar, outfit: kid.outfit, size };
  // (clothes and what goes in a hand are shown on a doll in the shops: here they are by themselves, so the word is the thing)
  if (def) return def.item && itemDef(def.item) && itemDef(def.item)!.kind !== 'outfit' && !def.colors ? { kind: 'item', item: def.item, size } : null;
  return npcDef(is) ? { kind: 'npc', npc: is, size } : null;
}
