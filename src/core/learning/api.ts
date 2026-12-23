/**
 * The seam between the learning engine (src/core/learning/**) and the rest of the game
 * (lead-owned contract). The learning engine implements `LearningApi`; game logic only ever
 * talks to it through `ctx.learning`, so each side can be tested with fakes.
 */
import type {
  AnswerRecord, ContentPack, DayKey, ItemMastery, LearningState, Ms, PackId, Profile, Question,
  SessionPlan, SessionResult, Skill, StudyMode, SubjectId, Unit,
} from '../types';
import type { Rng } from '../ctx';

/** Skill reference: "packId/unitId/skillId". Item key: "packId/itemId" or "packId/genId:factId". */
export type SkillRef = string;
export type ItemKey = string;

export interface ContentLibrary {
  packs(): ContentPack[];
  pack(id: PackId): ContentPack | undefined;
  /** Skill refs of a pack, optionally limited to some units. Unknown pack → []. */
  skillRefs(packId: PackId, units?: 'all' | string[]): SkillRef[];
  skill(ref: SkillRef): { pack: ContentPack; unit: Unit; skill: Skill } | undefined;
  /** Every item key of a skill, including each generator fact. */
  itemKeys(ref: SkillRef): ItemKey[];
  /**
   * A pack the content index still lists but that could not be loaded this time (request failed or
   * timed out, no usable stored copy): not gone, only late (`setPacks(packs, { missing })`). Never
   * true for a pack in the library. Optional: a library without it has no missing packs.
   */
  missing?(id: PackId): boolean;
}

/** One study quest the planner proposes for today. */
export interface StudyTarget {
  subject: SubjectId;
  packId: PackId;
  skills: SkillRef[];
  mode: StudyMode;
  questions: number;
  /** Kid-facing, Spanish: "Repasa: Las horas en inglés". */
  title: string;
  subtitle: string;
}

export interface SkillProgress {
  ref: SkillRef;
  title: string;
  total: number;
  /** Count of items at mastery level 0, 1, 2, 3. */
  byLevel: [number, number, number, number];
  /** 0..1 weighted mastery. */
  pct: number;
  /** Items due for review today. */
  due: number;
  seen: number;
}

export interface ParentReport {
  packs: {
    packId: PackId;
    title: string;
    subject: SubjectId;
    pct: number;
    units: { id: string; title: string; pct: number; skills: SkillProgress[] }[];
    /** In the plan, but no lesson of it is dealt until this other pack has no skill left to open (`ContentPack.after`). */
    waits?: { packId: PackId; title: string };
  }[];
  /** Items the child keeps missing (most missed first). */
  trouble: { key: ItemKey; prompt: string; wrong: number; right: number }[];
  recent: SessionResult[];
  minutesLast7Days: number;
  sessionsLast7Days: number;
}

/** Result of checking one answer. `correct` is the canonical right answer, for feedback. */
export interface Checked { ok: boolean; correct: unknown }

export interface LearningApi {
  lib: ContentLibrary;
  /**
   * Replace the content (packs arrive from the network after launch, and again when they are
   * updated). Mastery is keyed by item ids, so nothing a child learned is lost. `missing`: ids the
   * content index lists but that could not be loaded this time (`lib.missing`); kept in memory only.
   */
  setPacks(packs: ContentPack[], opts?: { missing?: readonly PackId[] }): void;
  /**
   * Offer new packs to a player: every pack marked `default` whose `audience` fits the player's play
   * style and that their study plan has never seen is added to `profile.study.packs` as 'all'
   * (mutates the profile, call it inside a game action). Returns the ids it added.
   */
  offerPacks(profile: Profile): PackId[];
  /**
   * Choose up to `count` study quests for today from the profile's study plan: prefers skills with
   * due reviews, then skills in progress, then the next new skill; spreads across subjects.
   * Returns [] when the plan has no usable pack. `taken`: lessons of today that already exist and
   * stay as they are (open quests; finished ones the history does not show): they keep their turns
   * and skills, and the `count` targets returned are new ones on top of them.
   */
  planStudyTargets(profile: Profile, day: DayKey, rng: Rng, count: number, taken?: readonly (Pick<StudyTarget, 'packId' | 'skills' | 'mode'> & { extra?: boolean })[]): StudyTarget[];
  /**
   * "Refuerzo": the lessons more of today that are still missing (0 to 2, in their order), of the subject the plan asks
   * for (`StudyPlan.boost`, `boostLessons`), after `taken`: every other lesson of today, with `extra` on the ones that are
   * "Refuerzo" already. Fewer than asked when the subject has nothing else to offer. (Method missing: no such lessons.)
   */
  planBoostTargets?(profile: Profile, day: DayKey, taken: readonly (Pick<StudyTarget, 'packId' | 'skills' | 'mode'> & { extra?: boolean })[]): StudyTarget[];
  /** Build the question list for a session (due reviews first, then new items; teach cards when first seen). `extra`: the "Refuerzo", whose "Repasa" keeps no places for new items. */
  buildSession(
    profile: Profile,
    target: { packId: PackId; skills: SkillRef[]; mode: StudyMode; questions: number; extra?: boolean },
    day: DayKey,
    rng: Rng,
  ): SessionPlan;
  /**
   * Check an answer. Answer shapes by question type:
   *  mcq: number (option index, in the question's original order) · tf: boolean ·
   *  match: number[] (for each left index, the chosen right index) · order: string[] (tokens in chosen order) ·
   *  fill: string[] (one per blank) · spell: string · number: number ·
   *  sort: number[] (for each item in groups-flattened order, the chosen group index) · memory: true (completed)
   */
  checkAnswer(q: Question, answer: unknown): Checked;
  /** Update spaced-repetition state for one answered item. Call as the child answers. */
  recordAnswer(learning: LearningState, key: ItemKey, ok: boolean, firstTry: boolean, day: DayKey, now: Ms): void;
  /** Mark a skill's teach cards as seen. */
  markTaught(learning: LearningState, ref: SkillRef): void;
  /** Build the session result (stars 1-3, grade 0-10 in exam mode). */
  summarize(plan: SessionPlan, answers: AnswerRecord[], startedAt: Ms, endedAt: Ms): SessionResult;
  /**
   * Store a finished session in the learning state (history cap, best grade). `practice`: it was
   * not one of the day's planned lessons, so the plan's turns do not count it.
   */
  storeResult(learning: LearningState, result: SessionResult, practice?: boolean): void;
  /** Kid-facing mastery 0-3 from the Leitner box. */
  masteryLevel(m: ItemMastery | undefined): 0 | 1 | 2 | 3;
  skillProgress(profile: Profile, ref: SkillRef, day: DayKey): SkillProgress | undefined;
  parentReport(profile: Profile, day: DayKey): ParentReport;
}
