/**
 * Which packs of a player wait for another one (`ContentPack.after`), and the pieces of the plan that
 * question needs: the units chosen and when a skill counts as opened. docs/LEARNING.md §3 "A pack that waits".
 */
import type { ContentPack, ItemMastery, PackId, Profile } from '../types';
import type { ContentLibrary, ItemKey } from './api';
import { LEARNING_CONFIG } from './config';
import { isNew } from './srs';

/** A pack of school work, seen before (`pace: 'repaso'`) or being seen in class ('clase'): it moves on faster than brand-new material. */
export function isSchool(pack: ContentPack | undefined): boolean {
  return pack?.pace !== undefined;
}

/** School work the child already saw: every lesson opens a skill while one is left to open. */
export function isRepaso(pack: ContentPack | undefined): boolean {
  return pack?.pace === 'repaso';
}

/** Items of a skill that must be seen before the next skill may start (see plan.openAfter). */
export function openAfterOf(pack: ContentPack | undefined): number {
  return isSchool(pack) ? LEARNING_CONFIG.plan.openAfterSchool : LEARNING_CONFIG.plan.openAfter;
}

/** The units of a pack a study plan has on; null: the pack is not in the plan, or turned off. */
export function chosenUnits(pack: ContentPack, plan: unknown): 'all' | string[] | null {
  if (!plan || typeof plan !== 'object' || !Object.prototype.hasOwnProperty.call(plan, pack.id)) return null;
  const raw = (plan as Record<string, unknown>)[pack.id];
  if (raw === 'all') return 'all';
  if (!Array.isArray(raw)) return null;
  const units = raw.filter((u): u is string => pack.units.some(x => x.id === u));
  return units.length ? units : null; // [] = turned off; unknown units only = nothing to do
}

/** `profile.stats` key: a parent started this pack without waiting for the one before (1; missing = it waits its turn). */
export const startNowKey = (id: PackId): string => `study:now:${id}`;
export const startedNow = (p: Pick<Profile, 'stats'> | undefined, id: PackId): boolean => (p?.stats?.[startNowKey(id)] ?? 0) > 0;

export interface WaitOptions {
  /** As if no parent had started it: which pack would it wait for? (the parents' page, to offer "Que espere") */
  unstarted?: boolean;
  /** How many of an item's answers are of today: with it, the pack before counts as it was this morning. */
  answeredToday?: ReadonlyMap<ItemKey, number>;
  /** Packs with an "Aprende" of today still open: a topic was left to open this morning, whatever was answered since. */
  opening?: ReadonlySet<PackId>;
}

/**
 * The pack this one waits for today, or null when it goes on as usual. It waits while the pack of its `after`
 * is loaded, is in the player's plan and still has a skill to open among its chosen units, unless a parent
 * started it (`startNowKey`). In a circle of waits the pack that comes first in the library goes.
 */
export function packWaitsFor(lib: ContentLibrary, profile: Profile, id: PackId, opts: WaitOptions = {}): PackId | null {
  const plan = profile?.study?.packs;
  const items: Record<string, ItemMastery> = profile?.learning?.items ?? {};
  const seen = (k: ItemKey): boolean => !isNew(items[k]) && items[k]!.seen > (opts.answeredToday?.get(k) ?? 0);
  /** The pack before, while it holds this one back (circles not looked at yet). */
  const before = (pid: PackId): PackId | null => {
    const pack = lib.pack(pid);
    const prev = pack?.after ? lib.pack(pack.after) : undefined;
    if (!pack || !prev || prev.id === pid || !chosenUnits(pack, plan)) return null;
    if (startedNow(profile, pid) && !(opts.unstarted && pid === id)) return null;
    const units = chosenUnits(prev, plan);
    if (!units) return null;
    const toOpen = opts.opening?.has(prev.id) || lib.skillRefs(prev.id, units).some(ref => {
      const keys = lib.itemKeys(ref);
      return keys.filter(seen).length < Math.min(keys.length, openAfterOf(prev));
    });
    return toOpen ? prev.id : null;
  };
  const first = before(id);
  const path = [id];
  for (let at = first; at; at = before(at)) {
    if (at === id) { // a circle: somebody has to begin
      return lib.packs().find(p => path.includes(p.id))?.id === id ? null : first;
    }
    if (path.includes(at)) break;
    path.push(at);
  }
  return first;
}
