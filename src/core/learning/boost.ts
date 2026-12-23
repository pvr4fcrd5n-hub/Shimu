/**
 * "Refuerzo": one or two lessons more a day of ONE subject, on top of the day's plan (docs/LEARNING.md §3 "One or two
 * more lessons"). Which subject (`boostWish`, `boostSubject`, `boostOptions`), how many (`boostCount`) and which lessons
 * (`planBoostTargets`, one by one `planBoostTarget`). The normal plan (`planStudyTargets`) is dealt first and never
 * looks at any of this.
 */
import type { ContentPack, DayKey, ItemMastery, PackId, Profile, StudyPlan, SubjectId } from '../types';
import type { StudyTarget } from './api';
import type { Library } from './library';
import { LEARNING_CONFIG, SUBJECT_IDS } from './config';
import { diffDays } from '../util/time';
import { stageOf } from './offer';
import { answeredOn, costToOpen, nextTarget, rankStats, sessionDay, sessionsOf, skillStats, type PackPlan, type SkillStat, type TakenTarget } from './session';
import { chosenUnits, isRepaso, openAfterOf, packWaitsFor } from './wait';

/** A value of `StudyPlan.boost` this build knows; anything else (missing, or of a newer version) is undefined. */
export const cleanBoost = (v: unknown): StudyPlan['boost'] =>
  (v === 'none' || SUBJECT_IDS.includes(v as SubjectId) ? v as SubjectId | 'none' : undefined);

/** A value of `StudyPlan.boostLessons` this build knows; anything else is undefined. */
export const cleanBoostLessons = (v: unknown): StudyPlan['boostLessons'] => (v === 1 || v === 2 ? v : undefined);

/** The subject a player's plan asks more lessons of, whatever content is loaded. A plan that says nothing: English for a `peque`. */
export function boostWish(profile: Profile): SubjectId | null {
  const v = cleanBoost(profile?.study?.boost) ?? LEARNING_CONFIG.boost.byStage[stageOf(profile)];
  return v === 'none' ? null : v;
}

/** How many lessons more a day the plan asks for: 0 with `boost: 'none'`, whatever the number says. A plan that says nothing: the default of the play style. */
export function boostCount(profile: Profile): 0 | 1 | 2 {
  return boostWish(profile) ? cleanBoostLessons(profile?.study?.boostLessons) ?? LEARNING_CONFIG.boost.lessonsByStage[stageOf(profile)] : 0;
}

/** Subjects a parent can choose: the ones with a pack that is on in the player's plan, in the usual order. */
export function boostOptions(lib: Library, profile: Profile): SubjectId[] {
  const on = new Set(lib.packs().filter(p => chosenUnits(p, profile?.study?.packs)).map(p => p.subject));
  return SUBJECT_IDS.filter(s => on.has(s));
}

/** The subject that gets the extra lessons today, or null (none asked, or its packs are off or not here). */
export function boostSubject(lib: Library, profile: Profile): SubjectId | null {
  const s = boostWish(profile);
  return s && boostOptions(lib, profile).includes(s) ? s : null;
}

const sum = (list: SkillStat[], of: (s: SkillStat) => number): number => list.reduce((n, s) => n + of(s), 0);

/**
 * What an extra lesson is for. `auto` (the only one of the day): it goes on while little waits, else it reviews.
 * With two a day each has its own work: `go` opens the next skill whatever waits, `review` is for what waits.
 */
export type BoostKind = 'auto' | 'go' | 'review';

/**
 * The extra lessons of `day` still missing, in their order (none, one or two). `taken`: every other lesson of today,
 * finished or open; the ones with `extra` are the extra lessons the day already has. With one of two there, the missing
 * one is of the other kind: the review when that one is an "Aprende", the one that goes on when it is a "Repasa".
 */
export function planBoostTargets(lib: Library, profile: Profile, day: DayKey, taken: readonly TakenTarget[] = []): StudyTarget[] {
  const have = taken.filter(t => t.extra), count = boostCount(profile);
  if (have.length >= count) return [];
  const kinds: BoostKind[] = count === 1 ? ['auto'] : !have.length ? ['go', 'review'] : [have[0]!.mode === 'learn' ? 'review' : 'go'];
  const out: StudyTarget[] = [];
  for (const kind of kinds) {
    const t = planBoostTarget(lib, profile, day, [...taken, ...out], kind);
    if (t) out.push(t);
  }
  return out;
}

/**
 * One extra lesson of `day`: the subject's own next one after `taken`, every other lesson of today (finished or
 * open). Never a skill one of those already has, so they can be done in any order. Null when the subject has
 * nothing (else) to offer.
 * `auto`:
 *  - A small pile of reviews: the next skill to open, from where the first lesson leaves off (`pace: 'repaso'`: always;
 *    the other packs: only when they have no "Aprende" today). Nothing to open: a "Repasa".
 *  - A big one (more than `boost.learnMaxDueLessons` lessons' worth due this morning): a "Repasa" of what waits, with no
 *    fresh exercises while something is due (`buildSession`, `extra`).
 * `go`: as with a small pile, always. `review`: a "Repasa" while something waits; when nothing does, the next skill to
 * open, and with none left to open no lesson.
 */
export function planBoostTarget(lib: Library, profile: Profile, day: DayKey, taken: readonly TakenTarget[] = [], kind: BoostKind = 'auto'): StudyTarget | null {
  const subject = boostSubject(lib, profile);
  if (!subject) return null;
  const P = LEARNING_CONFIG.plan;
  const n = Math.round(Number(profile.study.questionsPerSession));
  const questions = Number.isFinite(n) ? Math.max(P.minQuestions, Math.min(P.maxQuestions, n)) : P.defaultQuestions;
  const items: Record<string, ItemMastery> = profile.learning?.items ?? {};
  const answeredToday = answeredOn(profile.learning, day);
  const used = new Set(taken.flatMap(t => (Array.isArray(t.skills) ? t.skills : [])));
  const learning = new Set<PackId>(taken.filter(t => t.mode === 'learn').map(t => t.packId));
  // how much each pack was studied lately (any session): the least studied one first
  const lately = (pack: ContentPack): number => taken.filter(t => t.packId === pack.id).length + sessionsOf(profile.learning).filter(s => {
    const d = s.packId === pack.id ? sessionDay(s) : null;
    return !!d && d < day && diffDays(d, day) <= P.fairDays;
  }).length;

  const plans = lib.packs().flatMap(pack => {
    const units = pack.subject === subject ? chosenUnits(pack, profile.study.packs) : null;
    if (!units || packWaitsFor(lib, profile, pack.id, { answeredToday, opening: learning })) return [];
    const stats = skillStats(lib, pack, units, items, day, answeredToday);
    const free = stats.filter(s => !used.has(s.ref));
    const openAfter = openAfterOf(pack);
    return [{
      pack, stats, lately: lately(pack),
      open: isRepaso(pack) || !learning.has(pack.id) ? free.find(s => s.fresh > 0 && s.seen < Math.min(s.total, openAfter)) : undefined,
      // met before, what waits for a review first
      seen: rankStats(free.filter(s => s.seen > 0)).sort((a, b) => Number(b.due > 0) - Number(a.due > 0)),
      due: sum(free, s => s.due),
    }];
  });
  type Plan = (typeof plans)[number];
  const target = (p: Plan, ranked: SkillStat[], promoted?: SkillStat): StudyTarget | null => {
    const pp: PackPlan = {
      pack: p.pack, stats: p.stats, ranked, used: new Set(used), toOpen: ref => costToOpen(lib, ref, items, openAfterOf(p.pack), day),
      ...(promoted ? { promoted: promoted.ref } : {}),
    };
    return nextTarget(pp, questions);
  };
  const learn = (): StudyTarget | null => {
    const p = plans.filter(x => x.open).sort((a, b) => a.lately - b.lately)[0];
    return p ? target(p, [p.open!, ...p.seen.filter(s => s !== p.open)], p.open) : null;
  };
  const review = (): StudyTarget | null => {
    const p = plans.filter(x => x.seen.length).sort((a, b) => b.due - a.due || a.lately - b.lately)[0];
    return p ? target(p, p.seen) : null;
  };
  const waits = plans.some(p => p.due > 0);
  if (kind === 'review') return waits ? review() : learn();
  const pile = plans.reduce((m, p) => m + sum(p.stats, s => s.dueStart), 0);
  const big = kind === 'auto' && pile > LEARNING_CONFIG.boost.learnMaxDueLessons * questions && waits;
  return (big ? null : learn()) ?? review();
}
