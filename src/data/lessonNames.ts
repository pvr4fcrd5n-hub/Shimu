/**
 * The names a study pack may use in its 3D pictures, as the validator wants them (`validatePack(raw, PACK_NAMES)`):
 * the core cannot import this folder, so whoever loads packs hands them over (src/app/content.ts, tools/validate-content.mjs).
 */
import type { PackNames } from '../core/learning/validate';
import { LESSON_ACTS, LESSON_PEOPLE, LESSON_PLACES, LESSON_THINGS } from './lessonThings';
import { NPC_LIST } from './npcs';

const things = Object.keys(LESSON_THINGS);

export const PACK_NAMES: PackNames = {
  things: new Set(things),
  held: new Set(things.filter(id => LESSON_THINGS[id]!.held)),
  walls: new Set(things.filter(id => LESSON_THINGS[id]!.wall)),
  // the children of the lessons and their families, the island friends, and the player's own character
  people: new Set([...Object.keys(LESSON_PEOPLE), ...NPC_LIST.map(n => n.id), 'you']),
  places: new Set<string>(LESSON_PLACES),
  acts: new Set<string>(LESSON_ACTS),
};
