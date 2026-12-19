# Spending usage where it matters

The family's plan has a usage limit per five hours. On this project it was reached in 10–20
minutes, more than once, and each time helpers were cut off mid-task and their work was lost.
None of that bought quality. This page is how not to repeat it.

## Where the usage went

1. **Helpers at the wrong tier.** Helpers with no explicit effort inherited "max" from the session,
   even for jobs like "run the tests and report".
2. **Too many helpers at once.** Three or four in parallel, each with its own browser and test
   suite, on a 4-core machine: slow, and all of them billed at the same time.
3. **Review on top of review.** Review → fix → re-review → mutation run → second reviewer, for
   changes whose real risk was small. Two reviewers once used about half a million tokens and were
   cut off by the limit before writing a single finding.
4. **Agents doing a script's job.** A helper that runs a scripted play-through and reads the log
   costs thousands of tokens; the same shell command costs nothing.
5. **The lead's own turns.** A long conversation is re-read on every turn. Many small turns
   (polling, one command at a time, dumping logs) cost more than the helpers.

## Rules

- **Explicit tier on every helper** — `model` and `effort`, in the Agent tool and in a workflow's
  `agent()` call alike.

  | Job | Model | Effort |
  | --- | --- | --- |
  | Run checks, play-throughs, collect pictures, report numbers | sonnet | low |
  | Mechanical edits, renames, docs, content in a fixed format | sonnet | medium |
  | Feature or fix with clear scope | opus | medium |
  | Bug with unknown cause, saved data, server, security, one review of risky logic | opus | high |
  | Art, visuals, game feel, balance, merge and release decisions | the lead | — |

- **Script first.** If a check can be written as a command, write the command, run it in the
  background, and read only its summary (`grep -c FAIL`, the last lines). Keep the scripts in the
  repository's `tools/` so the next session does not write them again.
- **Small teams.** Two helpers at a time at most; one if it uses a browser. More only for work that
  is truly independent and large (three look-dev variants, a big batch of dialogue lines).
- **One writer per working copy.** Give each helper that edits files its own git worktree. Two
  fixers in one copy produced "flaky" tests that were only each other's half-finished edits.
  Helpers never run git commands that change state; the lead commits and merges.
- **Narrow briefs.** A helper knows only its prompt. Give it: the goal in one sentence, the files
  to read, what is already ruled out, what not to touch, when to stop, and the report format
  (short; facts, file paths, numbers). Ask it to **write findings to a file as it goes**, so a
  cut-off loses nothing.
- **Never pay twice.** Resume an interrupted workflow from its run id; read a helper's journal
  before re-running it; do not re-verify what the test suite already covers after a clean merge.
- **Fewer, fuller lead turns.** Batch commands; print summaries, not logs; `grep` before reading a
  whole file; let background jobs notify instead of polling.
- **Save, then start fresh.** Push a work-in-progress commit at each milestone. When a phase ends,
  tell the family a new session will be cheaper: the docs and this skill hold the knowledge.

## When a multi-agent workflow is worth it

Worth it: a wide design space where variants are compared (look-dev A/B/C judged by the lead);
large batches of independent content; big modules with a written contract between them.

Not worth it: a one-file fix, CSS, docs, re-running checks, a second opinion on something cosmetic.

If the user's session has an "always use workflows" mode on (Ultracode), it makes workflows the
default and treats cost as no object. Still choose the smallest team and explicit tiers, and if the
user worries about limits, tell them that mode is the biggest multiplier and can be switched off
for routine work such as adding lessons.

## Brief template

```
Goal: <one sentence>.
Work in: <path of your own working copy>. Read first: <2–4 files>.
Already known / ruled out: <facts>.
Do not: run git commands that change anything; touch <files>; start more than one server
(use port <n>, stop it by its PID when done).
Stop when: <condition>. Do not go beyond this scope.
As you work, append findings to <file>. Final report: at most 25 lines — what changed (paths),
checks run with their numbers, anything the lead must decide.
```
