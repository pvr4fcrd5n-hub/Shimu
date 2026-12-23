/**
 * The study layer: the learning engine (`createLearning`) plus everything a lesson screen and the
 * parent pages need. docs/LEARNING.md documents the rules, the API and the calling sequence.
 *
 * Pure: no DOM, no clock, no Math.random (day, now and rng always come from the caller).
 */
import type { ContentPack, DayKey, Lang, LearningState, Ms, PackId, Profile, Question, SessionPlan, SubjectId } from '../types';
import type { Rng } from '../ctx';
import type { ItemKey, LearningApi, ParentReport, SkillRef } from './api';
import { createLibrary, type Library } from './library';
import { checkAnswer, type CheckResult } from './check';
import { buildSession, planStudyTargets, teachSkillsOf, type SessionTargetInput, type TakenTarget } from './session';
import { masteryLevel, recordAnswer } from './srs';
import { markTaught, storeResult, summarize } from './results';
import { parentReport, skillProgress } from './report';
import { offerPacks } from './offer';
import { packWaitsFor } from './wait';
import { targetWords, type TargetWords } from './bilingual';
import { boostOptions, boostSubject, planBoostTargets } from './boost';
import { createSessionRun, restoreSessionRun, type RestoreOptions, type RunOptions, type SessionRun } from './run';

export { createNullLearning } from './null';
export type {
  ContentLibrary, ItemKey, SkillRef, StudyTarget, SkillProgress, ParentReport, Checked, LearningApi,
} from './api';

export { LEARNING_CONFIG, ACCENT_TAG, ID_PATTERN, RESERVED_IDS, QUESTION_TYPES, GENERATOR_KINDS, SUBJECT_IDS } from './config';
export type { LearningConfig } from './config';
export { validatePack, validateIndex, choiceKey, audienceIncludesPeque, accentsCount } from './validate';
export type { PackValidation, IndexValidation, PackNames, NameList } from './validate';
export { createLibrary, describeQuestion, skillRefOf, packOfKey, genContextOf } from './library';
export type { Library, ItemEntry } from './library';
export { checkAnswer, correctAnswer, matchTyped } from './check';
export type { CheckResult } from './check';
export {
  presentQuestion, normalizeChoice, speakOf, wordSpeak, spokenChoices, mcqAnswer, matchAnswer, sortAnswer, orderAnswer, spellAnswer, fillAnswer, memoryMatch,
} from './present';
export type { Presentation, PresentOptions, SpeakTarget, Spoken, Langs } from './present';
export { bilingual, targetWords, textSpans } from './bilingual';
export type { Span, TargetWords } from './bilingual';
export { sheetOf, sheetText, gapsOf, chatLine } from './sheet';
export type { SheetGap } from './sheet';
export { packWaitsFor, startedNow, startNowKey } from './wait';
export type { WaitOptions } from './wait';
export { boostCount, boostOptions, boostSubject, boostWish, cleanBoost, cleanBoostLessons, planBoostTarget, planBoostTargets, type BoostKind } from './boost';
export { createSessionRun, restoreSessionRun } from './run';
export type { SessionRun, RunStep, RunOptions, RestoreOptions, RunSnapshot, RunProgress, AnswerOutcome, MissedItem } from './run';
export { buildSession, planStudyTargets, teachSkillsOf, examQuotas } from './session';
export type { SessionTargetInput } from './session';
export { recordAnswer, masteryLevel, nextBox, isDue, isNew, MASTERY_LABELS } from './srs';
export { summarize, storeResult, markTaught, starsFor, gradeFor, isFirstTry } from './results';
export { skillProgress, parentReport } from './report';
export { offerPacks, audienceFits, stageOf } from './offer';
export { generatorFacts, makeFactQuestion, factLabel, clockMinutes } from './generators';
export type { Fact, GenContext, Generator } from './generators';
export {
  numberWord, parseNumberWords, parseNumberAnswer, clockPhrase, digitalTime, normalizeText, stripAccents, speechText, unstar, esHour,
  typedMatches, plainTwin, fractionWords, formatNumber, isLetter,
} from './words';

/** The real engine: `LearningApi` plus helpers bound to the current library. */
export interface LearningEngine extends LearningApi {
  /** The current library (replaced by setPacks). */
  readonly lib: Library;
  /** Like LearningApi.checkAnswer, with accent feedback. */
  checkAnswer(q: Question, answer: unknown): CheckResult;
  /** Start a lesson run for a plan, with the teach-card owners filled in (for markTaught). */
  startRun(plan: SessionPlan, opts: Omit<RunOptions, 'teachSkills'>): SessionRun;
  /**
   * Resume a saved run (null if the snapshot does not fit the plan). Pass
   * `{ learning: profile.learning }` so an item already given to recordAnswer is never reported twice.
   */
  restoreRun(plan: SessionPlan, snapshot: unknown, now?: Ms, opts?: RestoreOptions): SessionRun | null;
  /**
   * LearningApi.parentReport, plus the family's `dayStartHour` (save.family.options.dayStartHour)
   * so sessions played after midnight count for the right game day.
   */
  parentReport(profile: Profile, day: DayKey, dayStartHour?: number): ParentReport;
  /** Which skills the plan's teach cards belong to. */
  teachSkillsOf(plan: SessionPlan): { ref: SkillRef; from: number; count: number }[];
  /** The pack this one waits for today (`ContentPack.after`), or null. `unstarted`: as if no parent had started it. */
  packWaitsFor(profile: Profile, packId: PackId, opts?: { unstarted?: boolean }): PackId | null;
  /** "Refuerzo": the subject that gets more lessons a day (null: none), and the ones a parent can choose. */
  boostSubject(profile: Profile): SubjectId | null;
  boostOptions(profile: Profile): SubjectId[];
  /** One readable line for an item key (parents' pages). */
  describeItem(key: ItemKey): string;
  /** The words of a language that some loaded pack teaches from another one (`Langs.lexicon`), or null. */
  targetWords(lang: Lang): TargetWords | null;
}

/** Create the learning engine over some packs (invalid packs are left out; see `lib.rejected()`). */
export function createLearning(packs: ContentPack[] = []): LearningEngine {
  let lib: Library = createLibrary(packs);
  let words: Partial<Record<Lang, TargetWords | null>> = {};
  const engine: LearningEngine = {
    get lib() { return lib; },
    setPacks(next: ContentPack[], opts?: { missing?: readonly PackId[] }) { lib = createLibrary(Array.isArray(next) ? next : [], { missing: opts?.missing }); words = {}; },
    offerPacks: (profile: Profile) => offerPacks(lib, profile),
    planStudyTargets: (profile: Profile, day: DayKey, rng: Rng, count: number, taken?: readonly TakenTarget[]) =>
      planStudyTargets(lib, profile, day, rng, count, taken),
    planBoostTargets: (profile, day, taken) => planBoostTargets(lib, profile, day, taken),
    boostSubject: profile => boostSubject(lib, profile),
    boostOptions: profile => boostOptions(lib, profile),
    buildSession: (profile: Profile, target: SessionTargetInput, day: DayKey, rng: Rng) => buildSession(lib, profile, target, day, rng),
    checkAnswer,
    recordAnswer: (learning: LearningState, key: ItemKey, ok: boolean, firstTry: boolean, day: DayKey, now: Ms) =>
      recordAnswer(learning, key, ok, firstTry, day, now),
    markTaught,
    summarize,
    storeResult,
    masteryLevel,
    skillProgress: (profile, ref, day) => skillProgress(lib, profile, ref, day),
    parentReport: (profile: Profile, day: DayKey, dayStartHour?: number) => parentReport(lib, profile, day, dayStartHour),
    startRun: (plan, opts) => createSessionRun(plan, { ...opts, teachSkills: teachSkillsOf(lib, plan) }),
    restoreRun: (plan, snapshot, now, opts) => restoreSessionRun(plan, snapshot, now, opts),
    teachSkillsOf: plan => teachSkillsOf(lib, plan),
    packWaitsFor: (profile, packId, opts) => packWaitsFor(lib, profile, packId, opts),
    describeItem: key => lib.describe(key),
    targetWords: lang => (words[lang] === undefined ? words[lang] = targetWords(lib.packs(), lang) : words[lang]!),
  };
  return engine;
}
