/**
 * The lesson flow: a pure state machine the lesson screen drives (docs/LEARNING.md §5).
 *
 * Steps: the plan's teach cards one at a time, then its questions. One answer per presentation.
 * 'learn'/'review': a miss shows the right answer (+ `explain`) and the item comes back after
 * LEARNING_CONFIG.run.comebackGap other steps (or at the end), at most maxComebacks times, so a
 * session always ends. Hints only in 'learn'/'review'; a hint makes the answer not first-try.
 * 'exam': nothing comes back and nothing is revealed until the end (`reveal: false`).
 *
 * The run calls no game code: it tells the caller when to call recordAnswer / markTaught, and
 * produces the AnswerRecord list for summarize. It can be saved (`snapshot()`) and restored
 * (`restoreSessionRun`) with the same continuation. Time comes from the caller (`now`).
 */
import type { AnswerRecord, Ms, Passage, SessionItem, SessionPlan, TeachCard } from '../types';
import type { SkillRef } from './api';
import { checkAnswer } from './check';
import { LEARNING_CONFIG } from './config';
import { presentQuestion, type Presentation } from './present';
import { createRng, seedFrom } from '../util/rng';

export type RunStep =
  | {
    kind: 'teach';
    /** Index in plan.teach and its length. */
    index: number;
    total: number;
    card: TeachCard;
    /** The skill this card teaches (when known). */
    skill?: SkillRef;
    /** Last card of its skill: after `next()`, call markTaught(learning, skill). */
    lastOfSkill: boolean;
  }
  | {
    kind: 'question';
    /** Index of the item in plan.items. */
    index: number;
    item: SessionItem;
    presentation: Presentation;
    /** The text the question is about (plan.passages), shown above it. */
    passage?: Passage;
    /** 0 the first time, then 1, 2 for comebacks. */
    comeback: number;
    /** A hint can be asked for now. */
    hintAvailable: boolean;
    /** The hint was already shown in this presentation. */
    hintUsed: boolean;
    /** Set once answered (until `next()`). */
    answered: AnswerOutcome | null;
  }
  | { kind: 'done' };

export interface AnswerOutcome {
  /** false in 'exam': show neither right nor wrong (the summary lists what was missed). */
  reveal: boolean;
  /** Right or wrong (only when `reveal`). */
  ok?: boolean;
  /** The right answer in checkAnswer's shape (only when `reveal` and wrong). */
  correct?: unknown;
  /** The question's `explain`, shown after a miss (only when `reveal`). */
  explain?: string;
  /** Extra Spanish feedback (e.g. accents), when there is something to say. */
  feedback?: string;
  /** Kind praise or encouragement for the screen to show / say (Spanish), when `reveal`. */
  cheer?: string;
  /** The item will be asked again later in this session. */
  comesBack: boolean;
  /**
   * First presentation of this item in the session: call
   * `learning.recordAnswer(profile.learning, record.key, record.ok, record.firstTry, day, now)`.
   * null for comebacks (only the first presentation moves the Leitner box).
   */
  record: { key: string; ok: boolean; firstTry: boolean } | null;
  /** The call was ignored (no question waiting for an answer). */
  ignored?: true;
}

export interface RunProgress {
  /** Teach cards passed + items finished. Never goes down (a comeback does not undo progress). */
  done: number;
  total: number;
  /** done / total, 0..1. */
  ratio: number;
}

export interface MissedItem {
  index: number;
  key: string;
  question: SessionItem['question'];
  /** The answer given last (checkAnswer's shape). */
  given: unknown;
  correct: unknown;
}

interface ItemState {
  presentations: number;
  ms: number;
  hint: boolean;
  ok: boolean;
  final: boolean;
  comebacks: number;
  given: unknown;
  correct: unknown;
}

/** Everything needed to resume a run (plain JSON). */
export interface RunSnapshot {
  v: 1;
  planId: string;
  seed: string;
  typing: boolean;
  startedAt: Ms;
  teachIndex: number;
  teachOwners: (SkillRef | null)[];
  queue: number[];
  counter: number;
  stepStart: Ms;
  presentation: Presentation | null;
  hintUsed: boolean;
  answered: AnswerOutcome | null;
  pendingComeback: boolean;
  items: ItemState[];
}

export interface SessionRun {
  readonly plan: SessionPlan;
  readonly startedAt: Ms;
  current(): RunStep;
  /** Leave the current step (a teach card, or an answered question) and return the next one. */
  next(now: Ms): RunStep;
  /** Answer the current question; `answer` in the question's original order (see present.ts helpers). */
  answer(answer: unknown, now: Ms): AnswerOutcome;
  /** Show the hint of the current question ('learn'/'review' only). Returns the hint or null. */
  useHint(): string | null;
  progress(): RunProgress;
  isDone(): boolean;
  /** AnswerRecords of the finished items, in plan order: give them to `summarize`. */
  answers(): AnswerRecord[];
  /** Items not right at first try (exam: wrong ones) with what was answered, for the summary. */
  missed(): MissedItem[];
  /** Skills whose teach cards have all been passed so far. */
  taughtSkills(): SkillRef[];
  snapshot(): RunSnapshot;
}

export interface RunOptions {
  /** When the session starts (the first step is shown). */
  now: Ms;
  /** Seed of the presentation shuffles. Default: the plan id. */
  seed?: string;
  /** Owners of plan.teach cards (from `teachSkillsOf(lib, plan)`), to report markTaught moments. */
  teachSkills?: { ref: SkillRef; from: number; count: number }[];
  /** Spell questions are typed instead of using tiles (e.g. 'grande'). */
  typing?: boolean;
}

const PRAISE = ['¡Muy bien!', '¡Excelente!', '¡Así se hace!', '¡Bien hecho!', '¡Eso es!', '¡Genial!'];
const ENCOURAGE = ['¡Casi! Mira la respuesta.', 'No pasa nada, así se aprende.', '¡Buen intento! Mira cómo es.'];

function ownersFor(plan: SessionPlan, teach?: RunOptions['teachSkills']): (SkillRef | null)[] {
  const owners: (SkillRef | null)[] = plan.teach.map(() => null);
  for (const t of teach ?? []) for (let i = t.from; i < t.from + t.count && i < owners.length; i++) owners[i] = t.ref;
  return owners;
}

function freshState(plan: SessionPlan, opts: RunOptions): RunSnapshot {
  return {
    v: 1,
    planId: plan.id,
    seed: opts.seed ?? plan.id,
    typing: !!opts.typing,
    startedAt: opts.now,
    teachIndex: 0,
    teachOwners: ownersFor(plan, opts.teachSkills),
    queue: plan.items.map((_, i) => i),
    counter: 0,
    stepStart: opts.now,
    presentation: null,
    hintUsed: false,
    answered: null,
    pendingComeback: false,
    items: plan.items.map(() => ({ presentations: 0, ms: 0, hint: false, ok: false, final: false, comebacks: 0, given: null, correct: null })),
  };
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v ?? null)) as T;

function makeRun(plan: SessionPlan, s: RunSnapshot): SessionRun {
  const exam = plan.mode === 'exam';
  const cfg = LEARNING_CONFIG.run;

  const inTeach = () => s.teachIndex < plan.teach.length;
  const ensurePresentation = () => {
    if (inTeach() || !s.queue.length || s.presentation) return;
    const idx = s.queue[0];
    s.counter += 1;
    s.presentation = presentQuestion(plan.items[idx].question, createRng(seedFrom(s.seed, 'present', s.counter)), { typing: s.typing });
  };
  ensurePresentation();

  const current = (): RunStep => {
    if (inTeach()) {
      const i = s.teachIndex;
      const owner = s.teachOwners[i] ?? undefined;
      const lastOfSkill = !!owner && s.teachOwners[i + 1] !== owner;
      return { kind: 'teach', index: i, total: plan.teach.length, card: plan.teach[i], ...(owner ? { skill: owner } : {}), lastOfSkill };
    }
    if (!s.queue.length) return { kind: 'done' };
    ensurePresentation();
    const idx = s.queue[0];
    const item = plan.items[idx];
    const st = s.items[idx];
    const passageId = item.question.passage;
    const passage = passageId ? plan.passages?.find(p => p.id === passageId) : undefined;
    return {
      kind: 'question',
      index: idx,
      item,
      presentation: s.presentation!,
      ...(passage ? { passage } : {}),
      comeback: Math.max(0, st.presentations - (s.answered ? 1 : 0)),
      hintAvailable: !exam && !!item.question.hint && !s.hintUsed && !s.answered,
      hintUsed: s.hintUsed,
      answered: s.answered,
    };
  };

  const run: SessionRun = {
    plan,
    startedAt: s.startedAt,
    current,

    next(now) {
      if (inTeach()) {
        s.teachIndex += 1;
        s.stepStart = now;
        ensurePresentation();
        return current();
      }
      if (!s.queue.length) return current();
      if (!s.answered) return current(); // a question must be answered first
      const idx = s.queue.shift()!;
      if (s.pendingComeback) s.queue.splice(Math.min(cfg.comebackGap, s.queue.length), 0, idx);
      s.pendingComeback = false;
      s.answered = null;
      s.hintUsed = false;
      s.presentation = null;
      s.stepStart = now;
      ensurePresentation();
      return current();
    },

    answer(answer, now) {
      if (inTeach() || !s.queue.length || s.answered) {
        return { reveal: false, comesBack: false, record: null, ignored: true };
      }
      const idx = s.queue[0];
      const item = plan.items[idx];
      const st = s.items[idx];
      const res = checkAnswer(item.question, answer);
      st.presentations += 1;
      st.ms += Math.max(0, now - s.stepStart);
      st.given = clone(answer);
      st.correct = res.correct;
      const first = st.presentations === 1;
      const record = first ? { key: item.key, ok: res.ok, firstTry: res.ok && !s.hintUsed } : null;
      let out: AnswerOutcome;
      if (exam) {
        st.ok = res.ok;
        st.final = true;
        out = { reveal: false, comesBack: false, record };
      } else {
        let comesBack = false;
        if (res.ok) { st.ok = true; st.final = true; }
        else if (st.comebacks < cfg.maxComebacks) { st.comebacks += 1; comesBack = true; }
        else { st.ok = false; st.final = true; }
        s.pendingComeback = comesBack;
        const n = s.counter;
        out = {
          reveal: true,
          ok: res.ok,
          ...(res.ok ? {} : { correct: res.correct }),
          ...(!res.ok && item.question.explain ? { explain: item.question.explain } : {}),
          ...(res.feedback ? { feedback: res.feedback } : {}),
          cheer: res.ok ? PRAISE[n % PRAISE.length] : ENCOURAGE[n % ENCOURAGE.length],
          comesBack,
          record,
        };
      }
      s.answered = out;
      return clone(out);
    },

    useHint() {
      if (exam || inTeach() || !s.queue.length || s.answered) return null;
      const idx = s.queue[0];
      const hint = plan.items[idx].question.hint;
      if (!hint) return null;
      s.hintUsed = true;
      s.items[idx].hint = true;
      return hint;
    },

    progress() {
      const total = plan.teach.length + plan.items.length;
      const done = Math.min(s.teachIndex, plan.teach.length) + s.items.filter(x => x.final).length;
      return { done, total, ratio: total > 0 ? done / total : 1 };
    },

    isDone: () => !inTeach() && s.queue.length === 0,

    answers() {
      const out: AnswerRecord[] = [];
      s.items.forEach((st, i) => {
        if (!st.final) return;
        out.push({ key: plan.items[i].key, ok: st.ok, tries: exam ? 1 : st.presentations, ms: Math.round(st.ms), hint: st.hint });
      });
      return out;
    },

    missed() {
      const out: MissedItem[] = [];
      s.items.forEach((st, i) => {
        if (!st.final) return;
        const firstTry = st.ok && (exam || st.presentations === 1) && !st.hint;
        if (firstTry) return;
        out.push({ index: i, key: plan.items[i].key, question: plan.items[i].question, given: clone(st.given), correct: clone(st.correct) });
      });
      return out;
    },

    taughtSkills() {
      const passed = new Set<SkillRef>();
      s.teachOwners.forEach((o, i) => { if (o && s.teachOwners[i + 1] !== o && i < s.teachIndex) passed.add(o); });
      return [...passed];
    },

    snapshot: () => clone(s),
  };
  return run;
}

/** Start a run over a session plan. */
export function createSessionRun(plan: SessionPlan, opts: RunOptions): SessionRun {
  return makeRun(plan, freshState(plan, opts));
}

/**
 * Resume a run saved with `snapshot()`. Returns null when the snapshot does not belong to this
 * plan (then start again with createSessionRun). With `now`, the time the app was closed is not
 * counted in the current question's `ms`.
 */
export function restoreSessionRun(plan: SessionPlan, snapshot: unknown, now?: Ms): SessionRun | null {
  const s = snapshot as RunSnapshot;
  if (!s || typeof s !== 'object' || s.v !== 1 || s.planId !== plan.id) return null;
  if (!Array.isArray(s.items) || s.items.length !== plan.items.length) return null;
  if (!Array.isArray(s.queue) || s.queue.some(i => !Number.isInteger(i) || i < 0 || i >= plan.items.length)) return null;
  if (!Number.isInteger(s.teachIndex) || s.teachIndex < 0 || s.teachIndex > plan.teach.length) return null;
  const copy = clone(s);
  if (!Array.isArray(copy.teachOwners) || copy.teachOwners.length !== plan.teach.length) copy.teachOwners = plan.teach.map(() => null);
  if (now !== undefined) copy.stepStart = now;
  return makeRun(plan, copy);
}
