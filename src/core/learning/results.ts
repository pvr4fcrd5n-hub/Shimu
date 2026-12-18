/** Session results: stars, exam grade, history (pure). */
import type { AnswerRecord, LearningState, Ms, SessionPlan, SessionResult } from '../types';
import { LEARNING_CONFIG } from './config';

/** An answer counts as first-try when it was right on the first presentation without a hint. */
export const isFirstTry = (a: AnswerRecord): boolean => a.ok && a.tries <= 1 && !a.hint;

/** Stars 1-3 from the first-try ratio (finishing always gives at least 1). */
export function starsFor(firstTry: number, total: number): 1 | 2 | 3 {
  const ratio = total > 0 ? firstTry / total : 0;
  return ratio >= LEARNING_CONFIG.stars.three ? 3 : ratio >= LEARNING_CONFIG.stars.two ? 2 : 1;
}

/** Exam grade 0-10 with one decimal. */
export function gradeFor(firstTry: number, total: number): number {
  const ratio = total > 0 ? firstTry / total : 0;
  return Math.round(ratio * LEARNING_CONFIG.gradeScale * 10) / 10;
}

export function summarize(plan: SessionPlan, answers: AnswerRecord[], startedAt: Ms, endedAt: Ms): SessionResult {
  const list = (Array.isArray(answers) ? answers : []).map(a => ({
    key: String(a.key), ok: !!a.ok, tries: Math.max(1, Math.round(Number(a.tries) || 1)), ms: Math.max(0, Math.round(Number(a.ms) || 0)), hint: !!a.hint,
  }));
  const total = list.length;
  const firstTry = list.filter(isFirstTry).length;
  return {
    id: plan.id,
    packId: plan.packId,
    skills: plan.skills.slice(),
    mode: plan.mode,
    startedAt,
    endedAt: Math.max(startedAt, endedAt),
    total,
    firstTry,
    stars: starsFor(firstTry, total),
    ...(plan.mode === 'exam' ? { grade: gradeFor(firstTry, total) } : {}),
    answers: list,
  };
}

/** Id prefix of a session kept as extra practice (a planned lesson keeps the plan's `s_`). */
export const PRACTICE_PREFIX = 'x_';

/** Was this kept session extra practice (not one of the day's planned lessons)? */
export const isPractice = (s: Pick<SessionResult, 'id'> | undefined): boolean => typeof s?.id === 'string' && s.id.startsWith(PRACTICE_PREFIX);

/**
 * Keep the result (the last maxSessions planned lessons and the last maxPractice extra practices;
 * a result with the same id replaces the old one) and the best exam grade per skill. `practice`: the session was not one of the day's planned lessons
 * (extra practice, an exam): it is kept under the practice prefix, so the study plan's turns, which
 * count planned lessons only, never change because of it.
 */
export function storeResult(learning: LearningState, result: SessionResult, practice = false): void {
  if (!Array.isArray(learning.sessions)) learning.sessions = [];
  if (!learning.bestGrade || typeof learning.bestGrade !== 'object') learning.bestGrade = {};
  const copy = JSON.parse(JSON.stringify(result)) as SessionResult;
  if (practice && typeof copy.id === 'string' && copy.id.startsWith('s_')) copy.id = PRACTICE_PREFIX + copy.id.slice(2);
  const i = learning.sessions.findIndex(s => s.id === copy.id && s.startedAt === copy.startedAt);
  if (i >= 0) learning.sessions.splice(i, 1);
  learning.sessions.push(copy);
  // two shelves, each with its own cap: the planned lessons and the extra practice. However much a
  // child practises, the planned lessons of the last days stay whole (the study plan's turns count
  // them), and lessons never push the practice out either (the parents' report counts both)
  const mine = isPractice(copy);
  let over = learning.sessions.reduce((n, s) => n + (isPractice(s) === mine ? 1 : 0), 0)
    - (mine ? LEARNING_CONFIG.maxPractice : LEARNING_CONFIG.maxSessions);
  for (let j = 0; over > 0 && j < learning.sessions.length - 1;) {
    if (isPractice(learning.sessions[j]) === mine) { learning.sessions.splice(j, 1); over--; } else j++;
  }
  if (copy.mode === 'exam' && typeof copy.grade === 'number' && Number.isFinite(copy.grade)) {
    for (const ref of copy.skills) {
      const prev = learning.bestGrade[ref];
      if (prev === undefined || copy.grade > prev) learning.bestGrade[ref] = copy.grade;
    }
  }
}

/** Mark a skill's teach cards as seen. */
export function markTaught(learning: LearningState, ref: string): void {
  if (!learning.taught || typeof learning.taught !== 'object') learning.taught = {};
  if (typeof ref === 'string' && ref) learning.taught[ref] = true;
}
