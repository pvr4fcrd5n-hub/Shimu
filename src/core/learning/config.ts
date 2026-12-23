/**
 * Every number of the study layer (docs/LEARNING.md describes the rules that use them).
 * Pure data: imported by the engine, the validator and the content CLI (tools/validate-content.mjs
 * loads this file with Node's native type stripping, so keep it free of path aliases and of
 * non-erasable TypeScript syntax such as enums).
 */

import type { ProfileStage, SubjectId } from '../types';

export interface LearningConfig {
  /** Leitner boxes 0 (new) … 4 (mastered). */
  srs: {
    maxBox: 4;
    /** A brand-new item answered right at first try was already known: it jumps to this box. */
    knownBox: 2;
    /** A miss (wrong, or right only after a hint or a second try) sends the item to this box. */
    missBox: 1;
    /** Days until an item is due again, by box (index = box). Box 0 is never stored after an answer. */
    intervals: readonly [number, number, number, number, number];
    /**
     * The same in the last box, by how many times in a row it was right there: 1, 2, 3 or more. What is
     * mastered comes back less and less, so it does not take the place of what is not.
     */
    mastered: readonly number[];
    /** Kid-facing mastery level by box: 0 nueva, 1 aprendiendo, 2 casi, 3 dominada. */
    levelByBox: readonly [0, 1, 1, 2, 3];
  };
  session: {
    /** New items allowed in one 'learn'/'review' session (more only when nothing else is left). */
    maxNewPerSession: number;
    /** The same for a 'grande' player (10 or older): they read faster and are mostly reviewing school work. */
    maxNewPerSessionGrande: number;
    /** The same in a pack of school work (`pace`: seen before, or being seen now in class), any player. */
    maxNewPerSessionSchool: number;
    /**
     * In a 'learn' session (the target brings a new skill) this share of the questions is kept for
     * new items, so due reviews cannot crowd the new skill out (at least room for its first passage group).
     */
    learnNewShare: number;
    /** The same in a pack of school work (`pace`): the lesson on a skill is mostly that skill. */
    learnNewShareSchool: number;
    /**
     * In a 'review' session whose skills include one that is not opened yet (plan.openAfter), this
     * share of the questions is kept for its new items, so a pile of due reviews never stops the
     * child from moving forward a little every day.
     */
    reviewNewShare: number;
    /**
     * In a 'review' session of a pack of school work (`pace`), this share is kept for new items while
     * the skills still have some (opened or not): practising a procedure means fresh exercises, not
     * the same few sums again. A whole new passage always fits.
     */
    reviewNewShareSchool: number;
    /** Hard bounds of a session's question count (buildSession clamps the target to these). */
    minQuestions: number;
    maxQuestions: number;
  };
  plan: {
    /** profile.study.questionsPerSession is clamped to this range for planned targets. */
    minQuestions: number;
    maxQuestions: number;
    /** Used when the profile has no usable questionsPerSession. */
    defaultQuestions: number;
    /** Skills in one target (always from one unit). */
    maxSkillsPerTarget: number;
    /**
     * A skill leads a target for its reviews only with at least this many items due; with fewer,
     * the next new skill goes first (the few due items wait a day or join a later target), so
     * a trickle of reviews never stops new learning.
     */
    minDueToLead: number;
    /**
     * Which skill leads a review: the one that has waited the longest since it was last practised, in
     * days, and every missed item it has waiting counts as this many days more. (Not the one with the
     * most items due: a big topic would then lead day after day while the others are never seen.)
     */
    missedWaitDays: number;
    /**
     * A skill counts as opened once this many of its items were seen (or all of them, when it has
     * fewer): the next skill may start then. The rest of a big skill (a generator with a hundred
     * facts) keeps arriving a few at a time with its reviews, so one long skill never holds the
     * whole pack back for weeks.
     */
    openAfter: number;
    /**
     * `openAfter` in a pack of school work (`pace`): one lesson opens a skill (a 'learn' lesson keeps
     * `session.learnNewShareSchool` of its questions for new items, so this must not be more than
     * that share of `minQuestions`).
     */
    openAfterSchool: number;
    /**
     * A pack with `pace: 'repaso'` opens TWO skills of a unit in one lesson when its last planned
     * lesson had at least this share right at the first try (what is remembered is only looked at
     * again; after a lesson with misses they come back first, and one skill at a time is enough).
     */
    twoSkillsFrom: number;
    /**
     * A pack that waited for another one (`after`) gets this many lessons for each one of the pack
     * before it: the new book leads, the review of the old one stays alive.
     */
    nextPackTurns: number;
    /**
     * New material keeps coming: when a pack's last finished lesson was a review and the pack
     * still has unseen items, its next lesson is an "Aprende" (the skill with new items leads),
     * unless more than this many lessons' worth of the pack's items are due (this × the questions
     * per lesson; then reviews go first until the backlog shrinks). A pack with `pace: 'repaso'`
     * skips both conditions while it has a skill left to open: every lesson is an "Aprende"; one with
     * `pace: 'clase'` skips the second one (the class goes on): "Aprende", "Repasa", "Aprende"…
     * Picked with tools/sim/planner.sim.test.ts.
     */
    newLeadMaxDueLessons: number;
    /**
     * ...but when the child has had no "Aprende" (any pack) for this many days while something
     * is still new, the first pack of the day with unseen items leads with them whatever is due,
     * so a backlog slows new material down but never stops it.
     */
    learnWithinDays: number;
    /**
     * A big pile of reviews (more than `busyDueLessons` lessons' worth of items due when the day
     * began, all the child's packs together) means the child is still catching up: the wait above
     * becomes `learnWithinDaysBusy` days, so new material arrives once a week instead of twice.
     */
    busyDueLessons: number;
    learnWithinDaysBusy: number;
    /**
     * Fair turns between packs: each pack's finished lessons of the last this-many days are counted
     * (today excluded) and the pack with the fewest goes first. Whole days only, so the order in
     * which the child finishes the lessons of one day never matters.
     */
    fairDays: number;
  };
  /** "Refuerzo": one or two lessons more a day of one subject (boost.ts). */
  boost: {
    /** The subject of a player whose plan says nothing, by play style. */
    byStage: Record<ProfileStage, SubjectId | 'none'>;
    /** How many lessons more a day when the plan says no number, by play style (none at all while the subject is 'none'). */
    lessonsByStage: Record<ProfileStage, 1 | 2>;
    /**
     * Only with ONE lesson more a day (of two, the first always goes on and the second always reviews): with more than this many lessons' worth of the subject's items due this morning, the extra lesson is a "Repasa" of
     * what waits instead of one more new skill. (The normal plan has its own: `plan.newLeadMaxDueLessons`.) Higher: the
     * books go faster and more is left to review.
     */
    learnMaxDueLessons: number;
  };
  run: {
    /** A missed item comes back after this many other steps (or at the end if fewer remain). */
    comebackGap: number;
    /** At most this many comebacks per item, so a session always ends. */
    maxComebacks: number;
  };
  stars: {
    /** First-try ratio for 3 stars. */
    three: number;
    /** First-try ratio for 2 stars (below: 1 star; finishing always gives at least 1). */
    two: number;
  };
  /** Exam grade = scale × first-try ratio, rounded to one decimal. */
  gradeScale: number;
  /** Planned lessons kept in LearningState.sessions (newest last). */
  maxSessions: number;
  /** Extra practice (and exams outside the plan) kept in LearningState.sessions, on top of `maxSessions`. */
  maxPractice: number;
  report: {
    /** Trouble list: answers from sessions of the last N days count as "the recent past". */
    troubleDays: number;
    /** Trouble list: at least this many misses in the recent past… (and more misses than first-try rights). */
    troubleMinWrong: number;
    troubleMax: number;
    /** Sessions shown in ParentReport.recent (newest first). */
    recentSessions: number;
    /** Minutes / sessions are summed over this many days, today included. */
    windowDays: number;
  };
  generators: {
    /** Options of a generated multiple-choice question. */
    mcqOptions: number;
    /** Facts of a `compare` generator (a fixed, seeded selection of pairs). */
    compareFacts: number;
    /** Facts of a `column_op` generator (a fixed, seeded selection of sums or subtractions). */
    columnFacts: number;
    /** Facts (series starts) of a `series` generator (a fixed, seeded selection). */
    seriesFacts: number;
  };
  /** Limits checked by validatePack (errors) and authoring advice (warnings). */
  validation: {
    idMaxLength: number;
    mcqMinOptions: number;
    mcqMaxOptions: number;
    minPairs: number;
    maxPairs: number;
    minGroups: number;
    maxGroups: number;
    maxExtraLetters: number;
    /** Warn when a teach card has more words than this. */
    cardWordsMax: number;
    /** Warnings for packs whose audience includes 'peque' (new readers). */
    peque: { promptMax: number; optionMax: number; passageWords: number };
    grande: { passageWords: number };
    /** Warn when a skill without a generator has fewer items than this. */
    minItemsPerSkill: number;
    /** Warn when fewer questions than this use a passage (a text is worth 3-5 questions). */
    minPassageQuestions: number;
    timesTable: { min: number; max: number };
    addSubMax: number;
    denominators: { min: number; max: number };
    numberWords: { min: number; max: number };
    compareMax: { min: number; max: number };
    /** Biggest number of a `column` visual. */
    columnMax: number;
    /** `series` generator: step range, biggest `max`, and `max` ≥ step × minSteps. */
    series: { stepMin: number; stepMax: number; max: number; minSteps: number };
    dotsMax: number;
    fractionPartsMax: number;
    numberlineMaxTicks: number;
    /** Warn when a sheet has more gaps than this. */
    sheetGapsMax: number;
    /**
     * 3D pictures (warnings): how many things and people a phone shows at a glance, how near two of them may
     * stand (characters), the half width and depth of the scene, from what height something floats, and the
     * things that lie flat (anything may stand on them).
     */
    picture: { max: number; apart: number; x: number; z: number; floats: number; flat: readonly string[]; shelter: readonly string[]; heap: number; zoom: { min: number; max: number }; high: { min: number; max: number } };
  };
}

export const LEARNING_CONFIG: LearningConfig = {
  srs: {
    maxBox: 4,
    knownBox: 2,
    missBox: 1,
    // short intervals: the children play daily during a 3-week school holiday
    intervals: [0, 1, 2, 5, 12],
    mastered: [12, 30, 60],
    levelByBox: [0, 1, 1, 2, 3],
  },
  session: {
    maxNewPerSession: 5,
    maxNewPerSessionGrande: 8,
    maxNewPerSessionSchool: 8,
    learnNewShare: 0.5,
    learnNewShareSchool: 0.75,
    reviewNewShare: 0.25,
    reviewNewShareSchool: 0.5,
    minQuestions: 1,
    maxQuestions: 40,
  },
  plan: {
    minQuestions: 4,
    maxQuestions: 20,
    defaultQuestions: 8,
    maxSkillsPerTarget: 3,
    minDueToLead: 3,
    missedWaitDays: 3,
    openAfter: 12,
    openAfterSchool: 3,
    twoSkillsFrom: 0.85,
    nextPackTurns: 2,
    newLeadMaxDueLessons: 1,
    learnWithinDays: 4,
    busyDueLessons: 5,
    learnWithinDaysBusy: 7,
    fairDays: 7,
  },
  boost: { byStage: { peque: 'ingles', grande: 'none' }, lessonsByStage: { peque: 2, grande: 1 }, learnMaxDueLessons: 1 },
  run: {
    comebackGap: 3,
    maxComebacks: 2,
  },
  stars: { three: 0.9, two: 0.7 },
  gradeScale: 10,
  maxSessions: 60,
  maxPractice: 30,
  report: {
    troubleDays: 14,
    troubleMinWrong: 2,
    troubleMax: 10,
    recentSessions: 10,
    windowDays: 7,
  },
  generators: {
    mcqOptions: 4,
    compareFacts: 30,
    columnFacts: 40,
    seriesFacts: 24,
  },
  validation: {
    idMaxLength: 40,
    mcqMinOptions: 2,
    mcqMaxOptions: 6,
    minPairs: 2,
    maxPairs: 8,
    minGroups: 2,
    maxGroups: 4,
    maxExtraLetters: 8,
    cardWordsMax: 12,
    peque: { promptMax: 140, optionMax: 60, passageWords: 120 },
    grande: { passageWords: 350 },
    minItemsPerSkill: 4,
    minPassageQuestions: 3,
    timesTable: { min: 1, max: 12 },
    addSubMax: 100,
    denominators: { min: 2, max: 12 },
    numberWords: { min: 0, max: 1000 },
    compareMax: { min: 10, max: 100000 },
    columnMax: 9999,
    series: { stepMin: 2, stepMax: 100, max: 1000, minSteps: 6 },
    dotsMax: 12,
    fractionPartsMax: 12,
    numberlineMaxTicks: 20,
    sheetGapsMax: 8,
    picture: { max: 14, apart: 0.6, x: 4, z: 2, floats: 0.3, flat: ['rug', 'blanket'], shelter: ['table'], heap: 3, zoom: { min: 1, max: 2 }, high: { min: 12, max: 70 } },
  },
};

/** Valid id: lowercase letters, digits, "_" and "-", 1-40 characters (and not one of RESERVED_IDS). */
export const ID_PATTERN = /^[a-z0-9_-]+$/;
/** Ids that would clash with JavaScript object internals when used as keys (e.g. in a study plan). */
export const RESERVED_IDS: readonly string[] = ['__proto__', 'constructor', 'prototype'];

export const SUBJECT_IDS = ['ingles', 'mate', 'espanol', 'ciencias', 'otros'] as const;
export const LANGS = ['es', 'en'] as const;
export const AUDIENCES = ['peque', 'grande', 'all'] as const;
export const QUESTION_TYPES = ['mcq', 'tf', 'match', 'order', 'fill', 'spell', 'number', 'sort', 'memory'] as const;
export const GENERATOR_KINDS = ['times_table', 'add_sub', 'clock', 'fraction', 'number_words', 'compare', 'column_op', 'series'] as const;
/** Tag that makes Spanish accents count when checking a typed answer. */
export const ACCENT_TAG = 'acentos';
