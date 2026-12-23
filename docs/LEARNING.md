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
generators/      times_table, add_sub, clock, fraction, number_words, compare, column_op, series
words.ts         number words (es/en), clock phrases (es-MX/en), text normalisation
srs.ts           Leitner boxes (recordAnswer, masteryLevel)
boost.ts         "Refuerzo": one or two lessons more a day of one subject (boostSubject, boostCount, planBoostTargets)
wait.ts          packWaitsFor: a pack that waits for another one (`after`); chosen units, isSchool, openAfterOf
session.ts       planStudyTargets (the day's quests) and buildSession (one lesson)
sheet.ts         sheetOf: what every gap of a text shows during a lesson; chat lines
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
play daily during a 3-week holiday). In box 4 the rest grows each time the item is right again: 12,
30, 60 days (`srs.mastered`, `restDays`), so what is mastered does not take the place of what is not.
Day arithmetic uses `addDays` (month and year ends safe). An item is due when `due <= today`. `right`
counts first-try right answers, `wrong` the others, `run` the consecutive first-try rights, `seen` all
recorded answers, `last` the time. Nothing else is saved: the days since an item was practised are
worked out from `due` and its rest (`daysSince`), and an item is "missed" while it is due in box 1
(`isMissed`: its last answer was not a first-try right).

Kid-facing level (`masteryLevel`): box 0 → 0 Nueva, 1-2 → 1 Aprendiendo, 3 → 2 Casi,
4 → 3 Dominada (`MASTERY_LABELS`).

Only the FIRST presentation of an item in a session is recorded; the run tells the caller when
(`AnswerOutcome.record`), comebacks return `record: null`.

## 3. The day's plan: `planStudyTargets(profile, day, rng, count, taken?)`

Packs: those in `profile.study.packs` that the library knows, with their active units (`'all'`
or a list of unit ids; `[]` = turned off). No usable pack → `[]`.

Each target is ONE pack and 1-3 skills (`plan.maxSkillsPerTarget`) of ONE unit. Every skill of the
active units gets a tier (lower is better):

| tier | skill                                                                            |
|------|----------------------------------------------------------------------------------|
| 0    | at least `plan.minDueToLead` (3) items due (or any due item when the pack has no skill left to open) |
| 1    | the skill being opened, already started (see "skills open in order")              |
| 2    | the skill being opened, nothing seen yet: the next new skill                      |
| 3    | a few (1-2) items due                                                             |
| 3.5  | opened, nothing due today, but it still has unseen items (a long skill's rest)    |
| 4    | resting: everything seen and nothing due (practice only when nothing else)        |

Skills open in order: the "skill being opened" is the first skill, in pack order across the active
units, that is not opened yet. A skill is OPENED once `plan.openAfter` (12) of its items were seen,
or all of them when it has fewer. Until then no later skill is offered: a skill with nothing seen
that is not the one being opened is not offered at all. So units and skills are taught in pack
order, one new skill per pack at a time, and a short skill is always seen whole before the next one
starts. A LONG skill (a generator with a hundred facts) does not hold the pack back for weeks: after
12 of its facts the next skill starts, and the rest of the long one keeps arriving a few at a time
whenever it comes up (with its reviews, or beside another skill of its unit).

**Who leads a review: the skill that has waited the longest** (tiers 0 and 3; `waitOf`, `SkillStat.wait`).
The wait is the days since any of its items was last practised, plus `plan.missedWaitDays` (3) for each
of its items that was missed last time and is due. Ties: more due, then the oldest due, then pack order.
Not "the most items due first", as it was before: a big topic then led day after day (the same title up
to 18 lessons in a row, other topics unseen for two months). Resting skills go by soonest due, the
others in pack order.

**Who comes along** (up to `maxSkillsPerTarget` skills in all):
- in a "Repasa", skills of the same unit with tiers 0-3.5 (tier 4 skills only join other tier 4 skills),
  first those with due or new questions that are not about a text (`loose`: a text is asked whole and may
  not fit in what the first skill leaves);
- in an "Aprende", the skills that have waited the longest from ANY unit, when they have something due
  that is not about a text; then the unit's own. So every lesson that teaches something also takes care
  of the topic that is being forgotten, wherever it is in the pack.

`minDueToLead` is a deliberate refinement of "prefer skills with due reviews": with only one or two
items due, the next new skill goes first and the stragglers join a later review, so a trickle of
reviews never blocks new learning.

New material keeps coming (`promoteNew`). While a pack still has unseen items, the skill that brings
them (the skill being opened; when every skill is opened, the first one in pack order that still has
unseen items, e.g. the rest of a long generator) is moved to the front of the pack's ranking, so it
leads the pack's first target today in `'learn'` mode, when:
- the pack's newest finished session in `learning.sessions` is not a `'learn'` one (a review, a free
  practice, or none kept), and
- at most `plan.newLeadMaxDueLessons` (1) lessons' worth of the pack's items are due
  (`newLeadMaxDueLessons × questions`; more than that and the reviews lead as before).
So a pack alternates "Aprende" and "Repasa" while its backlog is small, and leans to reviews while
it is large. On top of that, when the kept history shows no `'learn'` session (any pack) for
`plan.learnWithinDays` (4) days or more and today's plan has none, the first pack dealt today that
has unseen items leads with them whatever its backlog: a backlog slows new material down but never
stops it. The day of a session is read from its id (`s_<day>_…`, §4); a history too short to tell
(its oldest session newer than 4 days) forces nothing.

A big pile of reviews stretches that wait (decided by the lead). When more than
`plan.busyDueLessons` (5) lessons' worth of items were due when the day began, all the child's
active packs together (`busyDueLessons × questions`, 40 items at 8 questions), the child is still
catching up and the wait is `plan.learnWithinDaysBusy` (7) days instead of 4: one forced new thing a
week, not two. Why: with the 4-day rule alone the pile of a child who misses half the answers grew
week after week (three packs, two lessons a day, items due at the start of each week over 84 days:
0, 41, 70, 79, 89, 89, 104, 102, 109, 120, 126, 132); a child who keeps up never reaches the
threshold and is not affected. The pile is counted as it was in the morning (`dueStart`: items due
now, plus items answered today that were already known before today), so reviewing part of it during
the day never brings an "Aprende" forward into a lesson that is still open. That count is an
estimate (known limit, accepted): an item answered today that was not due (practice of a resting
skill, a review filled up with items not yet due) counts as pile, and the answers of a lesson left
half-way are missing until its result is stored. Either can only matter when the pile is right at
the threshold and the last "Aprende" was 4 to 6 days ago, and then only for a lesson added during
the day: open lessons are kept as they are (below). Not done yet (ideas for the
parents' Estudio page): show the pile and suggest one more lesson a day when it is big.

Fair turns between packs. Packs are ordered by how many planned lessons each had in the last
`plan.fairDays` (7) days, today not counted: the pack with the fewest comes first (a pack with none
comes before all of them), then the pack whose last lesson is the oldest day, and a resting pack
(best tier 4: everything seen, nothing due) comes after the packs with work. Ties (a short history,
e.g. a new player; or the same counts) rotate with the day number, so with no history the first
pack still changes every day. Only whole days count, never the position of a session in the
history: the order in which the child finishes the lessons of one day (English first every day,
say) cannot tilt the turns. With two packs and three lessons a day the pack that had two lessons
yesterday has one today. The split is between subjects first (the deal below gives every subject a
target before one gets a second): with two packs of one subject and one of another at two lessons a
day, the lone pack gets as many lessons as the two others together (28 / 14 / 14 in four weeks). A
new pack, or one turned on again, has no lesson in the window and goes first until its count
catches up: with one lesson a day it takes about four days in a row, then the packs alternate.

Extra practice is not a turn. A session finished without a study quest (extra practice, an exam) is
kept in the history with the id prefix `x_` instead of `s_` (`storeResult(learning, result, true)`,
called so by `finishStudy`); the counts above skip it, and it does not take back a turn in a re-plan
(below). So practising a favourite subject is always on top of the plan and never costs that
subject a planned lesson the next day. (A practice kept before this rule has an `s_` id and counts
as a lesson for at most `fairDays` days.) A practice still counts as the pack's "newest finished
session" for the "Aprende" alternation above.

Nothing new is saved for this: the history is the one the game already keeps. It has two shelves
with their own caps: the last `maxSessions` (60) planned lessons and the last `maxPractice` (30)
extra practices. So a child who practises a lot never pushes the planned lessons of the last
`fairDays` days out of it (at most 5 lessons a day: 35 in the window), and the lessons never push
the practice out (the parents' report counts both; a practice is also the pack's "newest finished
session" above, and dropping yesterday's practice during the day would change a pack's open
"Aprende" in a re-plan). Then targets are dealt round-robin, one per subject first, then one
per pack, before any pack gets a second target. A pack can give several targets only if it has
several distinct units/skills to offer. With fewer lessons than packs, every pack gets its turn:
three packs and two lessons a day give each pack a lesson at least every other day.
The rng is not used by the plan (kept in the signature); the plan depends only on the profile and
the day.

Re-planning during the day. The turns, `promoteNew` and the 4-day rule read only sessions of days
before `day` (from the id), so the morning plan and a re-plan later the same day (a parent changes
the plan, also from another device through the family cloud, after the child finished a lesson) start
from the same history. A session of `day` instead takes back its pack's next turn in the round-robin
(the turn it filled in the morning): its skills count as used today and nothing is dealt in that
turn. A pack whose "Aprende" was finished today is not promoted again; any other pack's promotion is
decided again from the same history and this morning's backlog (`dueStart`, not what is due now), so
when the child finishes a pack's second lesson first its open "Aprende" stays. The 4-day rule is not
applied again once any "Aprende" was finished today. A skill that became "the skill being opened" only
because a lesson or a practice of today opened the one before it (an "Aprende", or the few new items a
review keeps for it) is not offered until tomorrow: the frontier is read as it was this morning (items
first answered today count as new). Extra practice of today takes no turn. So the planner asked
again deals the lessons still open in the same order, and an added lesson comes after them; what can
still move a lesson there is the item state itself, e.g. a pack whose reviews all became "not due"
now counts as resting and is dealt later. Measured over 42 and 84 days with the shipped packs (finish
the first lesson, add one): the days on which the planner alone would replace an open lesson went
from 7-11 to 0 for two packs at three lessons and three packs at four
(`tests/learning/plan_replan.test.ts` checks four shapes).

Open lessons are kept, not dealt again. On top of that stability the game does not rely on it:
`replanStudyQuests` keeps every open study quest as it is (same id, pack, skills and kind; only its
number of questions follows the plan) while its pack and units are still in the player's plan, and
hands them to the planner as `taken` (`planStudyTargets(profile, day, rng, count, taken)`), together
with finished quests the history does not show (passed by a parent, or a result no longer kept).
Taken lessons take back their pack's turns after today's finished sessions, their skills count as
used, a taken "Aprende" is today's "Aprende" (its pack is not promoted again and nothing is forced),
and the `count` targets returned are new lessons only. So a child in the middle of a lesson, or with
answers recorded in a lesson left half-way, never sees that lesson swapped because a parent changed
the plan, here or from another device; a parent who lowers the lessons a day removes the last open
ones, and turning a pack or a unit off removes only that pack's or unit's open lessons
(`tests/learning/plan_taken.test.ts`, `tests/learning/plan_taken_prefix.test.ts`,
`tests/core/study_replan_keep.test.ts`, `tests/core/study_replan_turns.test.ts`). The number
of questions is not part of a lesson's draft key (`studyQuestKey`): a lesson not yet begun takes the
new number, one already begun goes on with the questions it was built with, and its card says
"ya empezaste" instead of a number (drafts written before this rule carried the number in their key
and are still found: `tests/app/content.test.ts`). The answers of a lesson left half-way are in no
stored session, so the planner cannot see them: for a taken "Aprende" it therefore holds back the
pack's next brand-new skill until tomorrow, as if the lesson were finished. One known limit remains:
a taken REVIEW that carries a few new items and is left half-way does not hold the next skill back,
so a parent's change at that moment can add an "Aprende" of the same pack on the same day (harmless:
a little more new material that day).

One open lesson is not kept: a lesson whose content is gone. When a pack is taken out of the index,
or rebuilt without the unit a lesson was made from, nobody could ever finish that lesson
(`lessonPlayable` in `src/core/quests.ts`: the pack is in the library and at least one of the
lesson's skills is in that same pack). Every content load ends with `offerPacks`, which then
re-plans the day: the lesson goes; another takes its place when the plan has one to give, otherwise
the day has one lesson less and Día completo counts the lessons that are left. Finished lessons
stay, and what was learned stays (mastery is keyed by item ids). An empty library says nothing (the
content did not arrive or could not be read): then every lesson waits, and its card answers "Sus
preguntas todavía no llegan" (`tests/core/study_content_gone.test.ts`,
`tests/core/study_content_gone_more.test.ts`).

Three cases are not "gone":
- **The lesson on screen.** A child inside a lesson keeps it: the loader passes the open lesson
  screen's quest to `offerPacks({ inUse })` (from the UI stack, `src/app/main.tsx`), so it stays
  while it is in the study plan, and finishing it pays the normal reward and counts for the day.
  Run-time only, never saved.
- **Leaving it unfinished.** When that lesson screen closes (back, the leave dialog, Android back),
  the loader offers again without it (`content.offer()`, `onLessonLeft`): a lesson kept only because
  it was on screen goes then, and nothing changes for a lesson whose content is still there.
- **A pack the index still lists but that could not be loaded** (its request failed or timed out and
  there is no usable stored copy). The loader tells the engine (`setPacks(packs, { missing })`,
  `lib.missing(id)`); its lessons wait as they are ("Esa lección no está lista") and play again when
  the pack is back. The planner never deals a new lesson from it: it has nothing to build it from
  (`tests/core/study_in_use_missing.test.ts`, `tests/app/content_partial_load.test.ts`).

Measured with `tools/sim/planner.sim.test.ts` (real scenario, 42 days): every subject of a
three-pack, two-lessons plan gets 27-29 of 84 lessons and never waits more than one day (before:
6 to 41 lessons, with gaps of up to 35 days), and every player meets new items and gets an "Aprende"
every week while something is unseen.

- `mode`: `'learn'` when the target brings a skill with nothing seen yet, or when the pack's
  new material was moved to the front (above), else `'review'`.
- `questions`: `profile.study.questionsPerSession` clamped to 4-20 (default 8).
- `title`: `"Aprende: <new skill title>"` (the skill that brings the new material) or `"Repasa: <skill title>"` (several skills:
  the unit title). `subtitle`: the pack title. So skill and unit titles are Spanish and read well
  after "Aprende:" ("Aprende: Las tablas revueltas del 2, 5 y 10"); the validator warns about a
  title with ":" or "y y".
- Deterministic for the same (profile, day).

### School work: `pace`

`"pace": "repaso"` is school work the child already saw (a holiday review notebook, a finished book);
`"pace": "clase"` is what the class is seeing now (the book just begun). Both follow the same plan with
these differences (`isSchool`, `isRepaso`, `openAfterOf`):

- **A skill is opened after `plan.openAfterSchool` (3) items**, not 12: one lesson opens it.
- **Lessons bring more that is new**: up to `session.maxNewPerSessionSchool` (8) new items for any
  player; a 'learn' lesson keeps `session.learnNewShareSchool` (75 %) for them; a 'review' keeps
  `session.reviewNewShareSchool` (50 %) while the lesson's skills still have unseen items, opened
  or not, and never less than its first new group (a new passage always fits).
- **Fresh exercises go to the least practised skill** (`evenly`: what is not opened yet first, then the
  fewest items seen, this lesson's included), so the subtractions are not left behind the sums. Once
  every skill was started, the promoted one is also the least practised this morning (`seenMorning`, so a
  re-plan later the same day promotes the same skill).

What each one does while it has a skill left to open:

| | `repaso` | `clase` | no `pace` |
|---|---|---|---|
| after an "Aprende" | another "Aprende" | a "Repasa" that practises it; the next brand-new skill waits for its own lesson | a "Repasa" |
| more than a lesson's worth due | the "Aprende" goes on | the "Aprende" goes on (the class does not wait) | reviews first |
| skills per "Aprende" | two of a unit when it goes well, else one | one | one |

**Two skills in one lesson** (`secondToOpen`, only `repaso`): when the pack's last planned lesson had at
least `plan.twoSkillsFrom` (85 %) right at the first try, and the next skill of the same unit is not
opened either, and the questions that open both fit in one lesson (`costToOpen`). The lesson is then two
halves, each with its own cards (§4). A lesson with misses goes back to one skill at a time.

Packs without `pace` are untouched by all of this. `tests/learning/content.test.ts`,
`tests/learning/pace_repaso.test.ts` and `tests/learning/plan_fair.test.ts` hold the numbers.

### A pack that waits: `after`

A pack with `after: X` is dealt no lesson while X is loaded, is in the player's plan (not `[]`) and has a skill to
open: one of its chosen units' skills with unseen items and fewer than `openAfter` (`openAfterSchool`) of them seen.
`packWaitsFor(lib, profile, id)` returns X or null; it is the only place with the rule, and the planner, `parentReport`
(`packs[].waits`), the parents' page, the extra practice and the race all ask it.

- **The planner looks at X as it was this morning**: items first answered today, in finished lessons, count as new, and
  an "Aprende" of X still open today counts as a skill to open. So the pack that waited begins the day after X's last
  skill was opened, and a re-plan later the same day never slips it in. The screens show the state of now.
- **A lesson that already exists stays** (`taken`), whatever starts or stops waiting.
- **A parent can start it now**: `setStudyPlan(profileId, { now: { [packId]: true } })` (`false`: it waits again), kept as
  `profile.stats['study:now:<packId>'] = 1` (no new saved field). To another device it travels as a `study` command; a
  build that does not know `now` leaves the command waiting until it updates.
- **When it begins, it leads**: the lessons of the pack before it count `plan.nextPackTurns` (2) times in the fair
  turns, so the new book has two lessons for each one of the old book, whose reviews stay alive.
- **In a row**: each pack looks only at the one before it. **In a circle**: the pack of the circle that comes first in the
  library goes, the others wait for it (`tests/learning/wait.test.ts`).

### One or two more lessons: "Refuerzo" (`boost.ts`)

One or two lessons more a day of ONE subject, on top of the plan. `StudyPlan.boost?: SubjectId | 'none'` (missing or unknown:
`boost.byStage`, English for a `peque`, nothing for a `grande`) and `StudyPlan.boostLessons?: 1 | 2` (missing or unknown:
`boost.lessonsByStage`, 2 for a `peque`, 1 for a `grande`). `boostCount` is the number after both: `'none'` is 0 whatever the number says.
`boostSubject` is the subject when it has a pack on in the plan. `planBoostTargets(profile, day, taken)` gives the lessons
still missing (0 to 2), after the normal deal, which never looks at them. Each has a kind (`planBoostTarget(…, kind)`):

| a day | kind | what it is |
|---|---|---|
| 1 | `auto` | **pile small** (at most `boost.learnMaxDueLessons` (1) lessons' worth of the subject due this morning): "Aprende" with the next skill to open; **pile big**: a "Repasa" of the pack with most waiting |
| 2, first | `go` | "Aprende" with the next skill to open, whatever waits; none left to open: a "Repasa" |
| 2, second | `review` | a "Repasa" of what waits; nothing waits: the next skill to open; none left either: no second lesson |

- **Never a skill that another lesson of today has** (`taken`), so the lessons can be done in any order.
- The next skill to open: in `pace: 'repaso'` also when another lesson of today opens one (it goes on from there); in the
  other packs only when they have no "Aprende" today (the book of the class opens one skill a day, no more).
- The pack that waits for another (`after`) never starts the day the last skill of the one before is opened, also when an
  extra lesson opens it.
- `buildSession(…, { …, extra: true })` keeps no places for fresh exercises in its "Repasa". (With the usual half of fresh
  ones the pile of a child with 60 % right grew faster than with one lesson a day.)
- **They take no turn**: their results are kept like extra practice (`x_…`), so the fair turns of the next days do not
  change. In a re-plan they go to `planStudyTargets` as `taken` with `extra: true`: their skills count as used, nothing else.
- **Re-plan** (`replanStudyQuests`, `boostsToKeep`): finished ones stay and count; open ones stay while the plan asks for
  their subject and there is room. One missing beside an "Aprende" is the review, beside a "Repasa" the one that goes on. When one
  of two open ones must go, the one on screen stays, then one already begun, then the kind one a day would be today.
  Ids are `<day>:refuerzo:<n>`, never used twice in a day (`stats['study:refuerzo:next']`). A day that was built with one
  gets its second at the next re-plan, else the next day.

Measured with the shipped packs (three lessons a day, one of them English, 8 questions, from 23 December, 200 days, three runs each: the
day the last skill of each English pack is opened, first-last of the three runs; English questions a day that are reviews, mean
until the last skill is opened; English questions waiting on days 30 / 60 / 120, means):

| right | extra a day | Inglés para empezar | repaso (book 1) | libro nuevo (book 2) | reviews a day | waiting |
|---|---|---|---|---|---|---|
| 90 % | 0 | 22-23 | 47-48 | 116-117 | 3.3 | 166 / 308 / 530 |
| 90 % | 1 | 22 | 43-47 | 111-116 | 10.8 | 150 / 255 / 421 |
| 90 % | 2 | 12-13 | 23-24 | 42-43 | 12.2 | 301 / 396 / 473 |
| 75 % | 0 | 24-28 | 53-56 | 126-129 | 3.3 | 170 / 331 / 545 |
| 75 % | 1 | 25-27 | 52-55 | 122-126 | 11.0 | 176 / 314 / 508 |
| 75 % | 2 | 13-14 | 25-27 | 44-46 | 12.4 | 326 / 467 / 587 |
| 60 % | 0 | 31 | 60-65 | 130-138 | 3.2 | 170 / 333 / 575 |
| 60 % | 1 | 29-31 | 60-64 | 130-132 | 11.0 | 182 / 344 / 557 |
| 60 % | 2 | 15-16 | 28-29 | 47-48 | 12.6 | 340 / 529 / 670 |

So two a day halve the way to the new book: the basics fit in the holidays and the finished book is reviewed in about four
weeks. One a day hardly moves the books: it is a review from the third day on. The price of two: skills
open twice as fast, so in the first two months more questions wait than without it (the reviews done a day are the
same with one or two). After that the pile grows slower, and it is smaller than with none from about day 110 (90 %
right), 150 (75 %) or 190 (60 %). `learnMaxDueLessons` only matters with one a day.
`tests/learning/boost.test.ts`; the weeks as a child lives them: `tests/learning/content.test.ts`.

## 4. One lesson: `buildSession(profile, target, day, rng)`

`target.questions` (clamped 1-40) items drawn from `target.skills` (unknown refs dropped; none left
→ an empty plan, never a throw).

Items are first grouped: questions that share a `passage` form ONE group (in pack order); every
other item or fact is a group of one. A group counts all its questions and is never cut, unless it
alone is larger than the whole session. Such a group is cut to the session size up front, keeping
its most needed questions (due ones, oldest first; then new ones, in pack order; then the rest,
soonest due first), and then competes like any other group. The questions it leaves out come first
another day, so a 5-question reading with `questionsPerSession` 4 is fully asked over two days and
the pack moves on.

'learn' / 'review' selection, in this order, while groups fit:

1. Due reviews, dealt one skill at a time (`inTurns`): the skill with the fewest questions so far in
   this lesson, and of those the one that has waited the longest (`waitOf`, §3). Inside a skill, what
   was missed last time goes first, then what has been due the longest. So every skill of the lesson
   gets its reviews, and a miss comes back in the first lesson that touches its skill.
   In a `'learn'` session a share of the session (`session.learnNewShare` = 50 %, capped at the
   new-item cap, and at least the first new passage group) is kept for new items, so a pile of
   reviews cannot crowd out the skill the quest promised (with two skills to open, room for both).
   In a `'review'` session whose skills include one that is not opened yet, a smaller share
   (`session.reviewNewShare` = 25 %) is kept for its new items, so the child moves forward a little
   every day even with many reviews waiting. A session whose skills are all opened keeps nothing.
   In a `'review'` the first due group is always taken, however long: a text that is due would never
   fit beside the kept places, and its skill would lead every day without being asked.
2. Groups that bring new items: first those of a skill that is not opened yet, then the left-over
   new items of opened (long) skills; in pack order within each (school work: `evenly`, §3);
   brand-new groups and passage groups already begun count (a cut passage keeps its left-out
   questions here). At most `session.maxNewPerSession` (5) new items, or
   `session.maxNewPerSessionGrande` (8) for a 'grande' player, except that one group may pass the cap
   on its own when the session has no new item yet (a passage group is never split to respect the cap).
3. The due reviews that did not fit in step 1.
4. Items in progress that are not due (fill only).
5. More new items, only when nothing else is left (a first lesson is all new).

`'exam'`: a fair sample, no teach cards, every `hint` removed. Per skill a quota proportional to its
material (largest remainder, at least one per skill when the session is big enough: `examQuotas`).
Groups are picked at random within each skill, in three passes:

1. One group for every skill, smallest groups first, so the most skills fit. A passage group that
   is larger than the whole session (the only kind that may be cut) takes the room left, keeping
   one place for each skill still waiting.
2. Each skill is filled toward its quota (largest shortfall first) with groups that do not pass it.
3. Whatever room is left takes any group that fits.

So a reading skill (one 5-question passage) next to a skill of 20 loose items is in every exam of
6 questions or more (whole passage) and of fewer than 5 (cut passage). Whole passage groups are
the rule, so an exam smaller than the sum of each skill's smallest group cannot hold every skill:
`ingles-grande` with [to-100, my-day, tomas-day] holds all three from 7 questions (1 + 1 + 5); with
5 or 6 the 5-question reading would have to be cut although it fits the session, which the rule
does not allow, so one skill is left out of that exam.

Order: groups are interleaved greedily so skills and question types alternate and the same item never
appears twice in a row (exam: shuffled first). Passage questions stay consecutive, in pack order,
and the passages are attached to `plan.passages`.

**Sheets with gaps** (a passage with `{1}`, `{2}`…): its gap questions are asked by `gap` number, then whatever else is
asked about the text. `plan.gaps[passageId][n]` holds the right word of every gap, also of the ones this lesson does not
ask. `sheetOf(plan, index, answers)` says what each gap shows while question `index` is on screen:

| `state` | meaning | `word` |
|---------|---------|--------|
| `now`   | the question on screen asks it | `''`, and once it is answered the same as `done` |
| `done`  | asked before in this lesson | the right word, also after a miss; in an exam the word that was chosen |
| `open`  | comes later in this lesson | `''` |
| `given` | this lesson does not ask it | the right word, from the start |

The run hands it over ready made as `step.sheet` (absent when the text has no gaps), the same after a restore. A missed gap
that comes back at the end shows the rest filled and its own empty.

Teach cards: the cards of every skill that was never taught (`learning.taught`) and brings new items
to this session ('learn'/'review' only). One such skill: its cards open the lesson. Two (`inHalves`): the
lesson is two halves, each one the cards of a skill and then its questions, with the reviews dealt out
between both. `plan.teachAt[i]` says before which question (index in `plan.items`) card `i` comes; the
field is there only when some card comes later than the start.

Generator facts become concrete questions with the session rng, so the same fact can look
different another day. `plan.id` = `s_<day>_<packId>_<rng>`.

### Generators

Each generator (`generators/*.ts`, registry in `generators/index.ts`) lists its facts in teaching
order and makes a question for one fact (`docs/CONTENT_FORMAT.md` §7 has the fields and forms).
Most enumerate every fact of their range (`times_table`, `add_sub`, `clock`, `fraction`,
`number_words`). Three use a fixed, seeded selection instead, cached per range and never depending
on the generator's id, so every device agrees on the facts: `compare` (`compareFacts` pairs, seeded
from `max`), `column_op` (`columnFacts` sums or subtractions, seeded from `op`, `digits`, `regroup`;
3 digits with regrouping in stages: units only, tens only, both, and for subtraction a 0 in the
tens of A only in the last quarter; otherwise growing size in four shuffled quarters) and `series`
(`seriesFacts` starts, seeded from `step`, `max`; the first third on multiples of the step starting
at 0, the rest on other numbers spread over the range; all possible starts when there are fewer).
Changing those config numbers or the selection code changes the facts (new mastery keys).

## 5. The lesson flow: `createSessionRun(plan, opts)`

A pure state machine; the screen drives it and the game stores what it reports.

- Steps: teach cards one at a time (the only way past a card is `next()`) and questions in plan order.
  The cards come first, unless `plan.teachAt` says before which question they belong: then they come
  when that question is about to be asked for the first time (`midway`), and what was missed in the
  first half comes back after them. A teach step has `index` (of all the lesson's cards), `part` and
  `parts` (of the ones shown together: "1 de 3"), `midway`, `card`, `skill` and `lastOfSkill`; a question
  step has `cards` (how many cards were passed so far, for the dots). A draft saved before `teachAt`
  existed shows all its cards first.
- One answer per presentation. Right → praise (`cheer`). Wrong → `correct` (and `explain` when the
  question has one).
- 'learn'/'review': a missed item comes back after `run.comebackGap` (3) other steps, or at the end
  when fewer remain (never between two questions of one sheet with gaps: after the sheet), until answered
  right once, at most `run.maxComebacks` (2) times. A session
  therefore always ends (at most 3 presentations per item).
- Hints (`question.hint`) only in 'learn'/'review'; using one makes the answer not first-try.
- 'exam': nothing comes back, nothing is revealed (`reveal: false`); `missed()` lists the wrong
  answers at the end.
- `AnswerRecord` per item: `tries` = presentations until right (or all of them), `ms` = summed time
  from the `now` values the caller passes, `hint`.
- `progress()`: `done` = teach cards passed + items finished, `total` = teach cards + items; a
  comeback never makes it go backwards.
- `snapshot()` → plain JSON; `restoreSessionRun(plan, snapshot, now?, { learning })` resumes with
  the same continuation (same shuffles, same comebacks). It returns `null` if the snapshot does not
  belong to the plan or is damaged (an item entry that is not an object, missing numbers…), never a
  run that fails later.
- Each item is reported (`AnswerOutcome.record`) once per session, even across a restore: the
  snapshot remembers which items were reported, a restored answered step has `record: null` (it
  was handed out before the snapshot was saved), and with `{ learning: profile.learning }` an item
  whose mastery changed after the run started (`ItemMastery.last >= snapshot.startedAt`) is never
  reported again, even when the draft was saved before that answer.
- Whatever the screen passes to `answer()` is checked first and copied safely: a value that cannot
  be stored as JSON (a function, a BigInt, a cycle) is simply a wrong answer and never corrupts
  the item's state.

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

Choices are exact. Typed answers (fill without bank, spell typed, number) are forgiving
(`typedMatches`): trimmed, case-insensitive, inner spaces collapsed, straight and typographic
apostrophes equal, a trailing period ignored. Spanish accents (á é í ó ú ü) may be left out
("cancion" for "canción"), but an accent that is not in the answer is not forgiven ("rábbit" is not
"rabbit", "cáncion" is not "canción"), other marks (è, ï) are never stripped, and ñ is a letter of
its own. On a question tagged `"acentos"` the accents must be exactly right, and when only they are
wrong `feedback` says «¡Casi! Fíjate en los acentos: se escribe «…».».

Numbers accept digits with thousands written `1,000` or `1 000` (groups of three only: `1 01` is
not 101), decimals (`2.5`, `2,5`), a leading `-` or `−`, and number words in Spanish or English
(`"veintiuno"`, `"dieciseis"`, `"twenty-one"`, `"one hundred and one"`; "and" counts only after
"hundred"). A wrongly shaped answer returns `ok: false`; it never throws. `correct` is the canonical
answer in the same shape (`correctAnswer(q)`).

Spell with tiles (`presentQuestion`): the tiles are the word's letters, plus the plain twin of every
accented letter (ó → o, so the tiles never give the accent away), plus `extraLetters` random
letters that are not in the word.

## 7. Results

- `summarize(plan, answers, startedAt, endedAt)`: `firstTry` = answers right at the first try
  without a hint. Stars: 3 when `firstTry / total >= 0.9`, 2 when `>= 0.7`, else 1 (finishing always
  gives at least 1). Exam: `grade` = 10 × ratio, one decimal (the screen decides whether to show it).
- `storeResult(learning, result, practice?)`: keeps the last 60 planned lessons (`maxSessions`) and the last
  30 extra practices (`maxPractice`), newest last (the same session stored twice counts once), and the best
  exam grade per skill (`learning.bestGrade`).
- `markTaught(learning, skillRef)`.

## 8. Packs reaching a child: `offerPacks(profile)` and `setPacks(packs)`

`offerPacks` adds every loaded pack with `default: true` whose `audience` is `'all'`, missing, or
the profile's play style (`profile.stage`, `'peque'` when missing) to `profile.study.packs` as
`'all'`, only when that key does not exist yet. An existing key is never touched (`[]` means a
parent turned it off). Returns the ids it added. Mutates the profile: call it inside a game action.

`setPacks` replaces the library (invalid packs are left out: `engine.lib.rejected()`; the optional
`{ missing }` names packs the index lists but that could not be loaded, `engine.lib.missing(id)`); mastery is
never touched.

## 9. Reports

- `skillProgress(profile, ref, day)`: total, items per level, `pct` (weighted mastery
  0..1, level / 3), due today, seen.
- `parentReport(profile, day, dayStartHour?)`: packs that are active in the plan or have items seen,
  with units and skills; `trouble`: items with at least 2 misses AND more misses than first-try
  rights among the answers of the sessions of the last 14 days (most missed first, at most 10, with a
  readable prompt: `describeItem` adds what a listening item says, e.g. "Escucha. ¿Qué número es?
  (fourteen)"); `recent`: the last 10 sessions, newest first; `minutesLast7Days` and
  `sessionsLast7Days` from the stored sessions whose end falls within the last 7 game days (today
  included). Days are game days: pass the family's `save.family.options.dayStartHour` (default: the
  game's default, 4), so a session finished at 02:00 counts for the day before, like the rest of the
  game.

## 10. LEARNING_CONFIG

```ts
srs:        { maxBox: 4, knownBox: 2, missBox: 1, intervals: [0, 1, 2, 5, 12], mastered: [12, 30, 60], levelByBox: [0, 1, 1, 2, 3] }
session:    { maxNewPerSession: 5, maxNewPerSessionGrande: 8, maxNewPerSessionSchool: 8,
              learnNewShare: 0.5, learnNewShareSchool: 0.75, reviewNewShare: 0.25, reviewNewShareSchool: 0.5,
              minQuestions: 1, maxQuestions: 40 }
plan:       { minQuestions: 4, maxQuestions: 20, defaultQuestions: 8, maxSkillsPerTarget: 3, minDueToLead: 3,
              missedWaitDays: 3, openAfter: 12, openAfterSchool: 3, twoSkillsFrom: 0.85, nextPackTurns: 2,
              newLeadMaxDueLessons: 1, learnWithinDays: 4, busyDueLessons: 5, learnWithinDaysBusy: 7, fairDays: 7 }
boost:      { byStage: { peque: 'ingles', grande: 'none' }, lessonsByStage: { peque: 2, grande: 1 }, learnMaxDueLessons: 1 }
run:        { comebackGap: 3, maxComebacks: 2 }
stars:      { three: 0.9, two: 0.7 }
gradeScale: 10
maxSessions: 60   maxPractice: 30
report:     { troubleDays: 14, troubleMinWrong: 2, troubleMax: 10, recentSessions: 10, windowDays: 7 }
generators: { mcqOptions: 4, compareFacts: 30, columnFacts: 40, seriesFacts: 24 }
validation: { idMaxLength: 40, mcqMinOptions: 2, mcqMaxOptions: 6, minPairs: 2, maxPairs: 8,
              minGroups: 2, maxGroups: 4, maxExtraLetters: 8,
              peque: { promptMax: 140, optionMax: 60, passageWords: 120 }, grande: { passageWords: 350 },
              minItemsPerSkill: 4, minPassageQuestions: 3, timesTable: { min: 1, max: 12 }, addSubMax: 100,
              denominators: { min: 2, max: 12 }, numberWords: { min: 0, max: 1000 },
              compareMax: { min: 10, max: 100000 }, columnMax: 9999,
              series: { stepMin: 2, stepMax: 100, max: 1000, minSteps: 6 },
              dotsMax: 12, fractionPartsMax: 12, numberlineMaxTicks: 20, sheetGapsMax: 8,
              picture: { max: 14, apart: 0.6, x: 4, z: 2, floats: 0.3, flat: ['rug', 'blanket'],
                         zoom: { min: 1, max: 2 }, high: { min: 12, max: 70 } } }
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
  restoreRun(plan: SessionPlan, snapshot: unknown, now?: Ms, opts?: { learning?: LearningState }): SessionRun | null;
  parentReport(profile: Profile, day: DayKey, dayStartHour?: number): ParentReport;
  teachSkillsOf(plan: SessionPlan): { ref: SkillRef; from: number; count: number }[];
  packWaitsFor(profile: Profile, packId: PackId, opts?: { unstarted?: boolean }): PackId | null;   // §3
  boostSubject(profile: Profile): SubjectId | null; boostOptions(profile: Profile): SubjectId[];   // §3 "One or two more lessons"
  describeItem(key: ItemKey): string;
}
// LearningApi: setPacks, offerPacks, planStudyTargets, planBoostTargets, buildSession, checkAnswer, recordAnswer,
// markTaught, summarize, storeResult, masteryLevel, skillProgress, parentReport
```

Library and validation

```ts
createLibrary(packs?: readonly unknown[]): Library
interface Library extends ContentLibrary {
  item(key): ItemEntry | undefined; question(key, rng): Question | undefined;
  describe(key): string; passage(packId, id): Passage | undefined; rejected(): { id; errors }[];
}
validatePack(raw: unknown, names?: PackNames): { ok: true; pack; warnings } | { ok: false; errors; warnings }    // never throws
interface PackNames { things; held; walls; people; places; acts }   // Sets or lists; the game's: PACK_NAMES in src/data/lessonNames.ts
                                                                    // (without them the pictures are checked by shape only)
validateIndex(raw: unknown): { ok: true; index; warnings } | { ok: false; errors; warnings }  // never throws
skillRefOf(packId, unitId, skillId): SkillRef;  packOfKey(key): string
describeQuestion(q): string;  genContextOf(pack): GenContext
```

Lesson

```ts
buildSession(lib, profile, target, day, rng): SessionPlan          // also on the engine, bound
planStudyTargets(lib, profile, day, rng, count, taken?): StudyTarget[]   // `count` new targets on top of `taken`
teachSkillsOf(lib, plan); examQuotas(sizes: number[], n: number): number[]

createSessionRun(plan: SessionPlan, opts: RunOptions): SessionRun
restoreSessionRun(plan: SessionPlan, snapshot: unknown, now?: Ms, opts?: RestoreOptions): SessionRun | null
interface RestoreOptions { learning?: LearningState }   // items already recorded are never reported again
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
  | { kind: 'question'; index; item: SessionItem; presentation: Presentation; passage?: Passage; sheet?: SheetGap[];
      comeback: number; hintAvailable: boolean; hintUsed: boolean; answered: AnswerOutcome | null }
  | { kind: 'done' }
interface AnswerOutcome {
  reveal: boolean; ok?: boolean; correct?: unknown; explain?: string; feedback?: string;
  cheer?: string; comesBack: boolean; record: { key; ok; firstTry } | null; ignored?: true;
}
interface RunProgress { done: number; total: number; ratio: number }
interface MissedItem { index; key; question; given: unknown; correct: unknown }
```

Sheets with gaps and chats

```ts
interface SheetGap { n: number; state: 'now' | 'done' | 'open' | 'given'; word: string }
sheetOf(plan: SessionPlan, index: number, answers: ReadonlyMap<number, unknown>): SheetGap[]   // §4; [] = no gaps
sheetText(p: { text: string }, sheet?: readonly SheetGap[], blank = '…'): string
gapsOf(text: string | undefined): number[]
chatLine(line: string): { who: string; text: string } | null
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
speakOf(target: { prompt: Question } | { option: ChoiceLike } | { passage: Passage; sheet?: readonly SheetGap[] } | { teach: TeachCard },
        langs: { promptLang: Lang; targetLang: Lang; lexicon?: TargetWords | null }): Speak[]   // also { note: string }: an explanation or a hint
targetWords(lang: Lang): TargetWords | null   // the words of that language in the loaded packs; null when no pack explains it in another one
textSpans(text: string, words: TargetWords | null): Span[]   // the same split, to draw it: { text, mark, target }
unstar(text: string): string               // a teach card's text without the stars around the letters to notice
```

`speakOf` order and languages: prompt in `question.lang ?? promptLang` (fill: then the sentence in
`targetLang`), then `question.say`; option: its `say`, else its text in `targetLang`; passage: title
and text in `passage.lang ?? targetLang` (a gap: its word once `sheet` has one, else a short pause; a chat: one
piece per line, without the names); teach card (without its stars): title and text in `card.lang ?? promptLang`,
each of its `words` in `targetLang` (a `Spoken` with `word: i`, so that its tile lights up; a single letter by its name),
`say`, then `example` in `targetLang`. Texts are cleaned for speech (`speechText`): × ÷ + − (and a
hyphen between numbers) = < > as words ("por", "más", "menos", "es igual a"… / "times", "plus",
"minus", "equals"…), fractions as words ("3/4" → "tres cuartos" / "three quarters"; past 12ths
"7 sobre 20"), thousands commas dropped ("19,704" → "19704", so no voice says "coma"), a blank as a
short pause ("…"), "·" and "→" as a comma, emoji removed. Use `plan.promptLang` /
`plan.targetLang` as `langs`.

**Two languages in one text** (`bilingual.ts`). An English lesson is explained in Spanish: "Pen es pluma, pero hen es
gallina". With `langs.lexicon` such a text (prompt, card, explanation, hint) is cut into pieces and each one is said in
its own language, so a lone word also finds its recording; `textSpans` draws the same cut (the English in violet).
Nobody marks anything in a pack: the English words are the ones of the English texts of all the loaded packs, plus the
`words` of each. A word of both languages ("a", "no", "red", "van", "come") is English only beside an English word it is
known to go with ("a kite"), or where it is the word being explained ("Red es rojo"). In "red = rojo" the sign is not
read. A word spelled out ("b-e-a-c-h", "c, a, t") is said with the English names of its letters.

Checking, mastery, results, reports, offer

```ts
checkAnswer(q, answer): CheckResult        // { ok, correct, accentMiss?, feedback? }
correctAnswer(q): unknown;  matchTyped(input, accepted, keepAccents)
recordAnswer(learning, key, ok, firstTry, day, now): void
masteryLevel(m): 0 | 1 | 2 | 3;  nextBox(m, ok, firstTry);  isDue(m, day);  isNew(m);  MASTERY_LABELS
summarize(plan, answers, startedAt, endedAt): SessionResult
storeResult(learning, result, practice?): void;  markTaught(learning, ref): void
starsFor(firstTry, total): 1 | 2 | 3;  gradeFor(firstTry, total): number;  isFirstTry(a: AnswerRecord)
skillProgress(lib, profile, ref, day);  parentReport(lib, profile, day, dayStartHour?)
offerPacks(lib, profile): PackId[];  audienceFits(audience, stage);  stageOf(profile)
```

Generators and words

```ts
generatorFacts(spec): { id: string }[];  makeFactQuestion(spec, factId, rng, ctx): Question
factLabel(spec, factId): string;  clockMinutes(step): number[]
numberWord(n, lang); parseNumberWords(s); parseNumberAnswer(x); clockPhrase(h, m, lang)
digitalTime(h, m); normalizeText(s, keepAccents?); stripAccents(s); speechText(s, lang); esHour(h)
typedMatches(input, accepted, keepAccents?): boolean;  plainTwin(ch): string | null
fractionWords(n, d, lang): string;  formatNumber(n): string       // 19704 → "19,704"
```

Constants: `LEARNING_CONFIG`, `ACCENT_TAG`, `ID_PATTERN`, `RESERVED_IDS` (`__proto__`,
`constructor`, `prototype`: refused as ids), `QUESTION_TYPES`, `GENERATOR_KINDS`, `SUBJECT_IDS`. Types: `LearningConfig`, `PackValidation`, `IndexValidation`, `Library`,
`ItemEntry`, `CheckResult`, `Presentation`, `PresentOptions`, `SpeakTarget`, `Langs`, the run
types (with `RestoreOptions`), `SessionTargetInput`, `Fact`, `GenContext`, `Generator`, and the
api.ts types.

## 12. Calling sequence for a lesson screen

The run calls nothing. The screen calls the engine to build and drive the lesson, and writes to the
player's learning state only through the game's study actions (`GameActions`: `offerPacks`,
`recordStudyAnswer`, `markTaught`, `finishStudy`, `setStudyPlan`), which work on the active player.
The draft (plan + snapshot) lives outside the save file (`app.drafts`, UI-local storage).

The one rule that keeps mastery right: **save the draft in the same tick as every write**, right
after `answer()` (with its `recordStudyAnswer`), after `next()`, and after `markTaught`; and restore
with `{ learning: profile.learning }`. Then an item is never recorded twice, whenever the app closes.

```ts
import { createLearning, speakOf, mcqAnswer } from '../core/learning';

const learning = createLearning(packs);        // learning.setPacks(packs) when the content updates,
game.actions.offerPacks();                     // then offer the default packs to every local player
                                               // (createProfile already offers the packs known then)

// The child taps a study quest (StudyQuest has packId, skills, mode, questions), or resumes:
const draft = app.drafts.loadDraft(pid, questKey);
let plan = draft?.plan;
let run = draft && learning.restoreRun(draft.plan, draft.snapshot, Date.now(), { learning: profile.learning });
if (!run) {                                                         // no draft, or it does not fit
  plan = learning.buildSession(profile, quest, day, rng);           // rng: seeded, e.g. from quest.id
  run = learning.startRun(plan, { now: Date.now(), typing: profile.stage === 'grande' });
}
const save = () => app.drafts.saveDraft(pid, questKey, { plan, snapshot: run.snapshot() });
save();

function show(step = run.current()) {
  if (step.kind === 'teach') {
    render(step.card); read(speakOf({ teach: step.card }, plan));
  } else if (step.kind === 'question') {
    render(step.passage, step.item.question, step.presentation, progressBar(run.progress()));
    if (step.answered) showFeedback(step.answered);   // a restored step that was already answered
    else read(speakOf({ prompt: step.item.question }, plan));
    // hint button only when step.hintAvailable: const hint = run.useHint();
  } else {
    finish();
  }
}

function onNextCard() {                             // "Siguiente" on a teach card
  const step = run.current();
  run.next(Date.now());
  if (step.kind === 'teach' && step.lastOfSkill && step.skill) game.actions.markTaught(step.skill);
  save();
  show();
}

function onAnswer(displayAnswer) {
  const step = run.current();
  if (step.kind !== 'question' || step.answered) return;
  const answer = mcqAnswer(step.presentation as any, displayAnswer);   // to the original order
  const o = run.answer(answer, Date.now());
  if (o.record) game.actions.recordStudyAnswer(o.record.key, o.record.ok, o.record.firstTry);
  save();                                                              // same tick as the record
  if (o.reveal) showFeedback(o);       // ok, correct, explain, feedback, cheer, comesBack
}

function onContinue() {                             // "Seguir" after the feedback
  run.next(Date.now());
  save();
  show();
}

function finish() {
  const result = learning.summarize(plan, run.answers(), run.startedAt, Date.now());
  game.actions.finishStudy(quest.id, result);       // stores the result and pays; null = extra practice
  app.drafts.clearDraft(pid, questKey);
  showSummary(result.stars, plan.mode === 'exam' ? run.missed() : [], result.grade);
}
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
- Apply only the `record` that `answer()` returns. A restored step's `answered.record` is always
  `null` (it was applied before the draft was saved).
- The parent pages need only `learning.parentReport(profile, day, save.family.options.dayStartHour)`
  and `learning.skillProgress(profile, ref, day)`; `learning.describeItem(key)` gives a readable line
  for any key.
