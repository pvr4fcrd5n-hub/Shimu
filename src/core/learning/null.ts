/**
 * Placeholder learning engine for v1: an empty library. `planStudyTargets` returns [], so days
 * are made of life quests + island quests. The real engine (later layer) implements the same
 * `LearningApi` and replaces this one in the Ctx.
 */
import type { ItemMastery, Profile, SessionPlan, SessionResult } from '../types';
import type { LearningApi } from './api';

export function createNullLearning(): LearningApi {
  return {
    lib: {
      packs: () => [],
      pack: () => undefined,
      skillRefs: () => [],
      skill: () => undefined,
      itemKeys: () => [],
      missing: () => false,
    },
    setPacks: () => {},
    offerPacks: () => [],
    planStudyTargets: () => [],
    buildSession(_profile, target): SessionPlan {
      return {
        id: `session_${target.packId}`,
        packId: target.packId,
        packTitle: '',
        subject: 'otros',
        mode: target.mode,
        skills: target.skills.slice(),
        teach: [],
        items: [],
        promptLang: 'es',
        targetLang: 'es',
      };
    },
    checkAnswer: () => ({ ok: false, correct: null }),
    recordAnswer: () => {},
    markTaught: () => {},
    summarize(plan, answers, startedAt, endedAt): SessionResult {
      const total = answers.length;
      const firstTry = answers.filter(a => a.ok && a.tries <= 1).length;
      const ratio = total > 0 ? firstTry / total : 0;
      const stars: 1 | 2 | 3 = ratio >= 0.9 ? 3 : ratio >= 0.6 ? 2 : 1;
      return {
        id: plan.id, packId: plan.packId, skills: plan.skills.slice(), mode: plan.mode,
        startedAt, endedAt, total, firstTry, stars,
        ...(plan.mode === 'exam' ? { grade: Math.round(ratio * 100) / 10 } : {}),
        answers: answers.slice(),
      };
    },
    storeResult: () => {},
    masteryLevel(m: ItemMastery | undefined) {
      if (!m) return 0;
      return m.box >= 4 ? 3 : m.box >= 2 ? 2 : m.box >= 1 ? 1 : 0;
    },
    skillProgress: () => undefined,
    parentReport: (_p: Profile) => ({ packs: [], trouble: [], recent: [], minutesLast7Days: 0, sessionsLast7Days: 0 }),
  };
}
