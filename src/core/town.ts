/**
 * El pueblo: big things the family builds together, pearl by pearl (docs/GAME_DESIGN.md §7c). Only one
 * for now, la Rueda de la Fortuna ('wheel').
 *
 * What each player has put in lives in that player's own `stats` (`town:<id>`), so it travels with the
 * player through the family cloud and the same pearls can never count twice; what is built is the sum
 * over the players this save knows. `town:<id>:seen` is the last stage whose little show that player has
 * watched. It is also a floor: a stage somebody has seen stays built, even if a player leaves the family
 * or a brother's or sister's progress has not reached this device yet.
 */
import type { Ctx, Result } from './ctx';
import type { AvatarSpec, Profile, ProfileId, SaveFile } from './types';
import { fail, ok } from './ctx';
import { CONFIG } from './config';
import { getProfile, spendPearls } from './common';

export type TownId = keyof typeof CONFIG.town.projects;
export const TOWN_IDS = Object.keys(CONFIG.town.projects) as TownId[];

export const townKey = (id: TownId): string => `town:${id}`;
export const townSeenKey = (id: TownId): string => `town:${id}:seen`;
const count = (p: Profile, key: string): number => Math.max(0, Math.floor(Number(p.stats[key]) || 0));

export interface TownState {
  id: TownId;
  /** Pearls the whole thing takes, and what the family has put in (it may be more than the total when two devices paid the last ones at once). */
  total: number;
  given: number;
  /** What is still missing of the total. */
  missing: number;
  /** Stages built, 0 … 4. */
  stage: number;
  stages: number;
  done: boolean;
  /** The stage being paid now: its number (0 = the first one), what it costs, what is in and what it lacks. Null when built. */
  next: { index: number; cost: number; have: number; missing: number } | null;
}

/** How a project stands, summing every player of the family. */
export function townState(save: SaveFile, id: TownId): TownState {
  const costs = CONFIG.town.projects[id];
  const people = save.order.map(q => save.profiles[q]).filter((p): p is Profile => !!p);
  const total = costs.reduce((a, b) => a + b, 0);
  const given = people.reduce((a, p) => a + count(p, townKey(id)), 0);
  let paid = 0, up = 0;
  while (paid < costs.length && given >= up + costs[paid]!) up += costs[paid++]!;
  const stage = Math.min(costs.length, Math.max(paid, ...people.map(p => count(p, townSeenKey(id)))));
  const from = costs.slice(0, stage).reduce((a, b) => a + b, 0);
  const cost = costs[stage] ?? 0;
  // (with a player gone the sum can be behind what stands: the next stage then asks for all that is missing up to it)
  const lacks = Math.max(0, from + cost - given);
  return {
    id, total, given, missing: Math.max(0, total - given), stage, stages: costs.length, done: stage >= costs.length,
    next: stage >= costs.length ? null : { index: stage, cost: Math.max(cost, lacks), have: Math.max(cost, lacks) - lacks, missing: lacks },
  };
}

export interface TownGiver { id: ProfileId; name: string; avatar: AvatarSpec; given: number }
/** Who has put in how much, in the family's own order (never a ranking). */
export function townGivers(save: SaveFile, id: TownId): TownGiver[] {
  return save.order.flatMap(q => { const p = save.profiles[q]; return p ? [{ id: p.id, name: p.name, avatar: p.avatar, given: count(p, townKey(id)) }] : []; });
}

/** The amounts to offer: 10, 50 and 100 while they fit in the stage being paid, and exactly what it lacks. */
export function townOffers(st: TownState): number[] {
  if (!st.next) return [];
  const lacks = st.next.missing;
  return [...CONFIG.town.steps.filter(n => n < lacks), lacks];
}

export interface TownPaid { put: number; state: TownState; /** This payment finished a stage. */ finished: boolean }

/** Put pearls into a project: whole pearls, never more than is missing, only what the player has. */
export function giveToTown(save: SaveFile, _ctx: Ctx, profileId: ProfileId, id: TownId, amount: number): Result<TownPaid> {
  const p = getProfile(save, profileId);
  if (!p || !CONFIG.town.projects[id]) return fail('not_found');
  if (!Number.isInteger(amount) || amount <= 0) return fail('invalid');
  const was = townState(save, id);
  if (was.done || was.missing <= 0) return fail('already_done');
  const put = Math.min(amount, was.missing);
  if (!spendPearls(p, put)) return fail('not_enough_pearls');
  p.stats[townKey(id)] = count(p, townKey(id)) + put;
  p.stats.pearlsSpent = (p.stats.pearlsSpent ?? 0) + put;
  const state = townState(save, id);
  return ok({ put, state, finished: state.stage > was.stage });
}

/** The stage this player has watched being built (its show plays once for each player). */
export function townSeen(p: Profile, id: TownId): number { return count(p, townSeenKey(id)); }

/** This player has watched the show up to the stage that stands now. */
export function seeTown(save: SaveFile, _ctx: Ctx, profileId: ProfileId, id: TownId): Result<{ stage: number }> {
  const p = getProfile(save, profileId);
  if (!p || !CONFIG.town.projects[id]) return fail('not_found');
  const { stage } = townState(save, id);
  if (townSeen(p, id) >= stage) return ok({ stage });
  p.stats[townSeenKey(id)] = stage;
  return ok({ stage });
}
