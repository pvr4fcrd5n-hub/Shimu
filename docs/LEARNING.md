# Shimu: the learning engine

The study layer is pure TypeScript in `src/core/learning/` (no DOM, no clock, no `Math.random`;
day, time and rng always come from the caller). It turns study packs (`public/content/packs/*.json`,
format in `docs/CONTENT_FORMAT.md`) into the day's study quests, lesson sessions, a lesson flow a
screen can drive, and the reports parents see.

Everything is exported from `src/core/learning/index.ts`. Every number lives in
`src/core/learning/config.ts` as `LEARNING_CONFIG`.

```
config.ts        LEARNING_CONFIG and the id/subject/type lists
validate.ts      validatePack, validateIndex (also used by tools/validate-content.mjs)
library.ts       createLibrary: validated packs, item keys, generated questions
generators/      times_table, add_sub, clock, fraction, number_words, compare
words.ts         number words (es/en), clock phrases (es-MX/en), text normalisation
srs.ts           Leitner boxes (recordAnswer, masteryLevel)
session.ts       planStudyTargets (the day's quests) and buildSession (one lesson)
present.ts       shuffled presentation + mapping back, normalizeChoice, speakOf
check.ts         checkAnswer (exact choices, forgiving typed answers)
run.ts           createSessionRun / restoreSessionRun: the lesson state machine
results.ts       summarize, storeResult, markTaught, stars and grades
report.ts        skillProgress, parentReport
offer.ts         offerPacks
null.ts          createNullLearning (the engine-less default of createGame)
index.ts         createLearning and the re-exports
```

## 1. Keys

- Skill ref: `"packId/unitId/skillId"`.
- Item key: `"packId/itemId"` for a written question, `"packId/genId:factId"` for a generator fact
  (for example `"mate-tablas/t3:3x7"`). Mastery (`profile.learning.items`) is keyed by these, so
  ids are stable forever.
- Content that disappears (a pack removed or an item deleted) is ignored everywhere: plans and
  reports skip unknown keys, and the mastery saved for them is left untouched.

## 2. Mastery (Leitner)

Boxes 0-4. `recordAnswer(learning, key, ok, firstTry, day, now)`:

| situation                                   | new box         |
|---------------------------------------------|-----------------|
| new item (never seen), right at first try   | 2 (`knownBox`: it was already known) |
| seen item, right at first try               | box + 1, max 4  |
| anything else (wrong, right after a hint, right on a comeback) | 1 (`missBox`) |

Days until due by box: 1 → 1, 2 → 2, 3 → 5, 4 → 12 (`srs.intervals`; short, because the children
play daily during a 3-week holiday). Day arithmetic uses `addDays` (month and year ends safe).
An item is due when `due <= today`. `right` counts first-try right answers, `wrong` the others,
`run` the consecutive first-try rights, `seen` all recorded answers, `last` the time.

Kid-facing level (`masteryLevel`): box 0 → 0 Nueva, 1-2 → 1 Aprendiendo, 3 → 2 Casi,
4 → 3 Dominada (`MASTERY_LABELS`).

Only the FIRST presentation of an item in a session is recorded; the run tells the caller when
(`AnswerOutcome.record`), comebacks return `record: null`.

## 3. The day's plan: `planStudyTargets(profile, day, rng, count)`

Packs: those in `profile.study.packs` that the library knows, with their active units (`'all'`
or a list of unit ids; `[]` = turned off). No usable pack → `[]`.

Each target is ONE pack and 1-3 skills (`plan.maxSkillsPerTarget`) of ONE unit. Every skill of the
active units gets a tier (lower is better):

| tier | skill                                                                            |
|------|----------------------------------------------------------------------------------|
| 0    | at least `plan.minDueToLead` (3) items due (or any due item when the pack has no new skill to open) |
| 1    | in progress: some items seen, none due, still has new items                       |
| 2    | the next new skill of its unit (see "skills open in order")                       |
| 3    | a few (1-2) items due                                                             |
| 4    | resting: everything seen and nothing due (practice only when nothing else)        |

Skills open in order: the "next new skill" is the first skill, in pack order across the active
units, that still has unseen items. If it is already started it is simply in progress (tier 1), and
no later skill opens until every item of it has been seen once; a skill with nothing seen and not
the next one is not offered at all. So units and skills are taught strictly in pack order, one new
skill per pack at a time. The best-ranked skill gives the target its unit; up to two more skills of
the same unit with tiers 0-3 join it (tier 4 skills only join other tier 4 skills). Within a tier:
more due first (then oldest due), resting skills by soonest due, others in pack order.

`minDueToLead` is a deliberate refinement of "prefer skills with due reviews": with only one or two
items due, the next new skill goes first and the stragglers join a later review, so a trickle of
reviews never blocks new learning.

Spread: packs are ordered by their best tier (ties broken by the rng), then targets are dealt
round-robin, one per subject first, then one per pack, before any pack gets a second target.
A pack can give several targets only if it has several distinct units/skills to offer.

- `mode`: `'learn'` when the target brings a skill with nothing seen yet, else `'review'`.
- `questions`: `profile.study.questionsPerSession` clamped to 4-20 (default 8).
- `title`: `"Aprende: <new skill title>"` or `"Repasa: <skill title>"` (several skills:
  the unit title). `subtitle`: the pack title.
- Deterministic for the same (profile, day, rng seed).

## 4. One lesson: `buildSession(profile, target, day, rng)`

`target.questions` (clamped 1-40) items drawn from `target.skills` (unknown refs dropped; none left
→ an empty plan, never a throw).

Items are first grouped: questions that share a `passage` form ONE group (in pack order); every
other item or fact is a group of one. A group counts all its questions and is never cut, unless it
alone is larger than the whole session and nothing else could be chosen.

'learn' / 'review' selection, in this order, while groups fit:

1. Due reviews, oldest due first. In a `'learn'` session a share of the session
   (`session.learnNewShare` = 50 %, capped at `maxNewPerSession`, and at least the first new passage
   group) is kept for new items, so a pile of reviews cannot crowd out the skill the quest promised.
2. New items in pack order, at most `session.maxNewPerSession` (5).
3. The due reviews that did not fit in step 1.
4. Items in progress that are not due (fill only).
5. More new items, only when nothing else is left (a first lesson is all new).

`'exam'`: a fair sample. Per skill a quota proportional to its size (largest remainder, at least one
per skill when the session is big enough: `examQuotas`), groups picked at random within each skill,
passage groups intact, no teach cards, every `hint` removed.

Order: groups are interleaved greedily so skills and question types alternate and the same item never
appears twice in a row (exam: shuffled first). Passage questions stay consecutive, in pack order,
and the passages are attached to `plan.passages`.

Teach cards: the cards of every skill that was never taught (`learning.taught`) and brings new items
to this session, before the questions ('learn'/'review' only).

Generator facts become concrete questions with the session rng, so the same fact can look
different another day. `plan.id` = `s_<day>_<packId>_<rng>`.

## 5. The lesson flow: `createSessionRun(plan, opts)`

A pure state machine; the screen drives it and the game stores what it reports.

- Steps: the plan's teach cards one at a time (the only way past a card is `next()`), then the
  questions in plan order.
- One answer per presentation. Right → praise (`cheer`). Wrong → `correct` (and `explain` when the
  question has one).
- 'learn'/'review': a missed item comes back after `run.comebackGap` (3) other steps, or at the end
  when fewer remain, until answered right once, at most `run.maxComebacks` (2) times. A session
  therefore always ends (at most 3 presentations per item).
- Hints (`question.hint`) only in 'learn'/'review'; using one makes the answer not first-try.
- 'exam': nothing comes back, nothing is revealed (`reveal: false`); `missed()` lists the wrong
  answers at the end.
- `AnswerRecord` per item: `tries` = presentations until right (or all of them), `ms` = summed time
  from the `now` values the caller passes, `hint`.
- `progress()`: `done` = teach cards passed + items finished, `total` = teach cards + items; a
  comeback never makes it go backwards.
- `snapshot()` → plain JSON; `restoreSessionRun(plan, snapshot)` resumes with the same continuation
  (same shuffles, same comebacks). It returns `null` if the snapshot does not belong to the plan.

## 6. Checking answers: `checkAnswer(question, answer)`

Answer shapes (always in the question's ORIGINAL order; the presentation helpers convert):

| type   | answer                                                                   |
|--------|--------------------------------------------------------------------------|
| mcq    | `number`: option index                                                   |
| tf     | `boolean`                                                                |
| match  | `number[]`: for each left index, the chosen right index                  |
| order  | `string[]`: the chosen tokens in order                                   |
| fill   | `string[]`: one per blank                                                |
| spell  | `string`                                                                 |
| number | `number` (or a string: digits or number words)                           |
| sort   | `number[]`: for each item (groups flattened in order), the chosen group  |
| memory | `true` once every pair was found                                         |

Choices are exact. Typed answers (fill without bank, spell typed, number) are forgiving: trimmed,
case-insensitive, inner spaces collapsed, straight and typographic apostrophes equal, a trailing
period ignored, Spanish accents optional, unless the question is tagged `"acentos"`: then they count
and `feedback` says «¡Casi! Fíjate en los acentos: se escribe «…».». Numbers accept `1 000`,
`1,000`, decimals and number words in Spanish or English (`"veintiuno"`, `"twenty-one"`,
`"one hundred and one"`). A wrongly shaped answer returns `ok: false`; it never throws.
`correct` is the canonical answer in the same shape (`correctAnswer(q)`).

## 7. Results

- `summarize(plan, answers, startedAt, endedAt)`: `firstTry` = answers right at the first try
  without a hint. Stars: 3 when `firstTry / total >= 0.9`, 2 when `>= 0.7`, else 1 (finishing always
  gives at least 1). Exam: `grade` = 10 × ratio, one decimal (the screen decides whether to show it).
- `storeResult(learning, result)`: keeps the last 60 sessions (`maxSessions`, newest last, the same
  session stored twice counts once) and the best exam grade per skill (`learning.bestGrade`).
- `markTaught(learning, skillRef)`.

## 8. Packs reaching a child: `offerPacks(profile)` and `setPacks(packs)`

`offerPacks` adds every loaded pack with `default: true` whose `audience` is `'all'`, missing, or
the profile's play style (`profile.stage`, `'peque'` when missing) to `profile.study.packs` as
`'all'`, only when that key does not exist yet. An existing key is never touched (`[]` means a
parent turned it off). Returns the ids it added. Mutates the profile: call it inside a game action.

`setPacks` replaces the library (invalid packs are left out: `engine.lib.rejected()`); mastery is
never touched.

## 9. Reports

- `skillProgress(profile, ref, day)`: total, items per level, `pct` (weighted mastery
  0..1, level / 3), due today, seen.
- `parentReport(profile, day)`: packs that are active in the plan or have items seen, with units and
  skills; `trouble`: items with at least 2 misses AND more misses than first-try rights among the
  answers of the sessions of the last 14 days (most missed first, at most 10, with a readable prompt);
  `recent`: the last 10 sessions, newest first; `minutesLast7Days` and `sessionsLast7Days` from the
  stored sessions whose end falls within the last 7 days (today included).

## 10. LEARNING_CONFIG

```ts
srs:        { maxBox: 4, knownBox: 2, missBox: 1, intervals: [0, 1, 2, 5, 12], levelByBox: [0, 1, 1, 2, 3] }
session:    { maxNewPerSession: 5, learnNewShare: 0.5, minQuestions: 1, maxQuestions: 40 }
plan:       { minQuestions: 4, maxQuestions: 20, defaultQuestions: 8, maxSkillsPerTarget: 3, minDueToLead: 3 }
run:        { comebackGap: 3, maxComebacks: 2 }
stars:      { three: 0.9, two: 0.7 }
gradeScale: 10
maxSessions: 60
report:     { troubleDays: 14, troubleMinWrong: 2, troubleMax: 10, recentSessions: 10, windowDays: 7 }
generators: { mcqOptions: 4, compareFacts: 30 }
validation: { idMaxLength: 40, mcqMinOptions: 2, mcqMaxOptions: 6, minPairs: 2, maxPairs: 8,
              minGroups: 2, maxGroups: 4, maxExtraLetters: 8,
              peque: { promptMax: 140, optionMax: 60, passageWords: 120 }, grande: { passageWords: 350 },
              minItemsPerSkill: 4, timesTable: { min: 1, max: 12 }, addSubMax: 100,
              denominators: { min: 2, max: 12 }, numberWords: { min: 0, max: 1000 },
              compareMax: { min: 10, max: 100000 }, dotsMax: 12, fractionPartsMax: 12, numberlineMaxTicks: 20 }
```

## 11. Exported API (`src/core/learning/index.ts`)

Engine

```ts
createLearning(packs?: ContentPack[]): LearningEngine
createNullLearning(): LearningApi                       // no packs, no study quests

interface LearningEngine extends LearningApi {          // LearningApi: src/core/learning/api.ts
  readonly lib: Library;
  checkAnswer(q: Question, answer: unknown): CheckResult;            // + accentMiss, feedback
  startRun(plan: SessionPlan, opts: { now: Ms; seed?: string; typing?: boolean }): SessionRun;
  restoreRun(plan: SessionPlan, snapshot: unknown, now?: Ms): SessionRun | null;
  teachSkillsOf(plan: SessionPlan): { ref: SkillRef; from: number; count: number }[];
  describeItem(key: ItemKey): string;
}
// LearningApi: setPacks, offerPacks, planStudyTargets, buildSession, checkAnswer, recordAnswer,
// markTaught, summarize, storeResult, masteryLevel, skillProgress, parentReport
```

Library and validation

```ts
createLibrary(packs?: readonly unknown[]): Library
interface Library extends ContentLibrary {
  item(key): ItemEntry | undefined; question(key, rng): Question | undefined;
  describe(key): string; passage(packId, id): Passage | undefined; rejected(): { id; errors }[];
}
validatePack(raw: unknown): { ok: true; pack; warnings } | { ok: false; errors; warnings }
validateIndex(raw: unknown): { ok: true; index; warnings } | { ok: false; errors; warnings }
skillRefOf(packId, unitId, skillId): SkillRef;  packOfKey(key): string
describeQuestion(q): string;  genContextOf(pack): GenContext
```

Lesson

```ts
buildSession(lib, profile, target, day, rng): SessionPlan          // also on the engine, bound
planStudyTargets(lib, profile, day, rng, count): StudyTarget[]
teachSkillsOf(lib, plan); examQuotas(sizes: number[], n: number): number[]

createSessionRun(plan: SessionPlan, opts: RunOptions): SessionRun
restoreSessionRun(plan: SessionPlan, snapshot: unknown, now?: Ms): SessionRun | null
interface RunOptions { now: Ms; seed?: string; teachSkills?: {...}[]; typing?: boolean }
interface SessionRun {
  readonly plan: SessionPlan; readonly startedAt: Ms;
  current(): RunStep; next(now: Ms): RunStep;
  answer(answer: unknown, now: Ms): AnswerOutcome; useHint(): string | null;
  progress(): RunProgress; isDone(): boolean;
  answers(): AnswerRecord[]; missed(): MissedItem[]; taughtSkills(): SkillRef[];
  snapshot(): RunSnapshot;
}
type RunStep =
  | { kind: 'teach'; index; total; card: TeachCard; skill?: SkillRef; lastOfSkill: boolean }
  | { kind: 'question'; index; item: SessionItem; presentation: Presentation; passage?: Passage;
      comeback: number; hintAvailable: boolean; hintUsed: boolean; answered: AnswerOutcome | null }
  | { kind: 'done' }
interface AnswerOutcome {
  reveal: boolean; ok?: boolean; correct?: unknown; explain?: string; feedback?: string;
  cheer?: string; comesBack: boolean; record: { key; ok; firstTry } | null; ignored?: true;
}
interface RunProgress { done: number; total: number; ratio: number }
interface MissedItem { index; key; question; given: unknown; correct: unknown }
```

Presentation and read-aloud

```ts
presentQuestion(q: Question, rng: Rng, opts?: { typing?: boolean }): Presentation
// mapping back to the question's original order (what checkAnswer / run.answer take):
mcqAnswer(p, displayIndex): number
matchAnswer(p, rightDisplayByLeft: number[]): number[]
sortAnswer(p, groupByDisplayItem: number[]): number[]
orderAnswer(p, tappedDisplay: number[]): string[]
spellAnswer(p, tappedTiles: number[]): string
fillAnswer(p, bankDisplayByBlank: number[]): string[]
memoryMatch(p, d1, d2): boolean            // two cards a pair? (answer `true` when all found)
normalizeChoice(c: ChoiceLike): Choice
speakOf(target: { prompt: Question } | { option: ChoiceLike } | { passage: Passage } | { teach: TeachCard },
        langs: { promptLang: Lang; targetLang: Lang }): Speak[]
```

`speakOf` order and languages: prompt in `question.lang ?? promptLang` (fill: then the sentence in
`targetLang`), then `question.say`; option: its `say`, else its text in `targetLang`; passage: title
and text in `passage.lang ?? targetLang`; teach card: title and text in `card.lang ?? promptLang`,
`say`, then `example` in `targetLang`. Texts are cleaned for speech (× → "por"/"times", blanks →
"espacio"/"blank", emoji removed). Use `plan.promptLang` / `plan.targetLang` as `langs`.

Checking, mastery, results, reports, offer

```ts
checkAnswer(q, answer): CheckResult        // { ok, correct, accentMiss?, feedback? }
correctAnswer(q): unknown;  matchTyped(input, accepted, keepAccents)
recordAnswer(learning, key, ok, firstTry, day, now): void
masteryLevel(m): 0 | 1 | 2 | 3;  nextBox(m, ok, firstTry);  isDue(m, day);  isNew(m);  MASTERY_LABELS
summarize(plan, answers, startedAt, endedAt): SessionResult
storeResult(learning, result): void;  markTaught(learning, ref): void
starsFor(firstTry, total): 1 | 2 | 3;  gradeFor(firstTry, total): number;  isFirstTry(a: AnswerRecord)
skillProgress(lib, profile, ref, day);  parentReport(lib, profile, day)
offerPacks(lib, profile): PackId[];  audienceFits(audience, stage);  stageOf(profile)
```

Generators and words

```ts
generatorFacts(spec): { id: string }[];  makeFactQuestion(spec, factId, rng, ctx): Question
factLabel(spec, factId): string;  clockMinutes(step): number[]
numberWord(n, lang); parseNumberWords(s); parseNumberAnswer(x); clockPhrase(h, m, lang)
digitalTime(h, m); normalizeText(s, keepAccents?); stripAccents(s); speechText(s, lang); esHour(h)
```

Constants: `LEARNING_CONFIG`, `ACCENT_TAG`, `ID_PATTERN`, `QUESTION_TYPES`, `GENERATOR_KINDS`,
`SUBJECT_IDS`. Types: `LearningConfig`, `PackValidation`, `IndexValidation`, `Library`,
`ItemEntry`, `CheckResult`, `Presentation`, `PresentOptions`, `SpeakTarget`, `Langs`, the run
types, `SessionTargetInput`, `Fact`, `GenContext`, `Generator`, and the api.ts types.

## 12. Calling sequence for a lesson screen

The run calls nothing. The screen calls the engine and stores what it reports through game
actions (every write to `profile.learning` happens inside a store update). Today the game has
`createGame({ learning })` and the reward function `finishStudy` in `src/core/quests.ts`; the
actions marked (*) below do not exist yet in `GameActions` (see the report to the lead).

```ts
import { createLearning, speakOf, mcqAnswer, matchAnswer } from '../core/learning';

const learning = createLearning(packs);        // and learning.setPacks(packs) when content updates
// once per profile on launch / content update / profile creation:   (*) offerPacks action
game.store.update(d => learning.offerPacks(d.profiles[pid]));

// The child taps a study quest (StudyQuest has packId, skills, mode, questions):
const plan = learning.buildSession(profile, quest, day, rng);       // rng: seeded, e.g. from quest.id
const run = learning.startRun(plan, { now: Date.now(), typing: profile.stage === 'grande' });
saveDraft(run.snapshot());                                           // keep it outside the save file

function show(step = run.current()) {
  if (step.kind === 'teach') {
    render(step.card); read(speakOf({ teach: step.card }, plan));
    // on "Siguiente":
    //   run.next(now)
    //   if (step.lastOfSkill && step.skill) game.store.update(d => learning.markTaught(d.profiles[pid].learning, step.skill));   (*)
  } else if (step.kind === 'question') {
    render(step.passage, step.item.question, step.presentation, progressBar(run.progress()));
    read(speakOf({ prompt: step.item.question }, plan));
    // hint button only when step.hintAvailable: const hint = run.useHint();
  } else {
    finish();
  }
}

function onAnswer(displayAnswer) {
  const step = run.current();
  if (step.kind !== 'question') return;
  // convert the display answer to the original order, e.g. for mcq:
  const answer = mcqAnswer(step.presentation as any, displayAnswer);
  const o = run.answer(answer, Date.now());
  if (o.record) {
    const { key, ok, firstTry } = o.record;
    game.store.update(d => learning.recordAnswer(d.profiles[pid].learning, key, ok, firstTry, day, Date.now()));   (*)
  }
  if (o.reveal) showFeedback(o.ok, o.correct, o.explain, o.feedback, o.cheer, o.comesBack);
  // on "Seguir": run.next(Date.now()); saveDraft(run.snapshot()); show();
}

function finish() {
  const result = learning.summarize(plan, run.answers(), run.startedAt, Date.now());
  // finishStudy stores the result (learning.storeResult) and pays the quest:     (*) finishStudy action
  game.actions.finishStudy(quest.id, result);          // quest id, or null for extra practice
  showSummary(result.stars, plan.mode === 'exam' ? run.missed() : [], result.grade);
  clearDraft();
}

// Resume after the app was closed mid-lesson (keep the plan with the snapshot):
const resumed = learning.restoreRun(savedPlan, savedSnapshot, Date.now());   // null → start again
```

Notes for the screen:

- `answer()` while no question waits returns `{ ignored: true }`; `next()` on an unanswered
  question does nothing (the child cannot skip a question; teach cards are passed with `next()`).
- `progress().ratio` never goes down; a comeback shows the same item with `comeback > 0`.
- In 'exam' `o.reveal` is false: show a neutral "Listo" and move on; at the end show `run.missed()`.
- Memory: use `memoryMatch(p, d1, d2)` for each pair of flipped cards; answer `true` when all are
  found. Any other value counts as a miss, so a screen may send `false` when the child gives up
  or flips far too many cards; a plain "all found" is right.
- Spell with tiles: `spellAnswer(p, tappedTiles)`; slots that are not null (spaces, apostrophes) are
  shown and skipped. With `typing`, pass the typed string.
- The parent pages need only `learning.parentReport(profile, day)` and
  `learning.skillProgress(profile, ref, day)`; `learning.describeItem(key)` gives a readable line for
  any key.
