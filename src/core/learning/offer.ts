/** Offering default packs to a player (mutates the profile's study plan; call inside a game action). */
import type { PackId, Profile, ProfileStage } from '../types';
import type { ContentLibrary } from './api';

/** The player's play style ('peque' when missing). */
export const stageOf = (p: Profile): ProfileStage => (p?.stage === 'grande' ? 'grande' : 'peque');

/** Does a pack's audience fit this play style? (missing audience = everyone) */
export function audienceFits(audience: unknown, stage: ProfileStage): boolean {
  return audience === undefined || audience === 'all' || audience === stage;
}

/**
 * Every loaded pack with `default: true` whose audience fits the player and that the player's plan
 * has no key for is added as 'all'. A key that exists is never touched (`[]` = a parent turned it off).
 * Returns the ids added.
 */
export function offerPacks(lib: ContentLibrary, profile: Profile): PackId[] {
  if (!profile || typeof profile !== 'object') return [];
  if (!profile.study || typeof profile.study !== 'object') return [];
  if (!profile.study.packs || typeof profile.study.packs !== 'object') profile.study.packs = {};
  const plan = profile.study.packs;
  const stage = stageOf(profile);
  const added: PackId[] = [];
  for (const pack of lib.packs()) {
    if (pack.default !== true || !audienceFits(pack.audience, stage)) continue;
    if (Object.prototype.hasOwnProperty.call(plan, pack.id)) continue;
    plan[pack.id] = 'all';
    added.push(pack.id);
  }
  return added;
}
