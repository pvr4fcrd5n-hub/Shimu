---
name: family-game-studio
description: Playbook for building, polishing, checking and releasing a polished web game or kids' study app (three.js, Preact, Vite, Cloudflare Workers) with a lead model directing cheaper helper agents, without burning the plan's usage limit. Use it whenever you work on Shimu or start a similar family game or learning app; whenever you plan helpers, subagents or workflows for a build; before deciding what to test or review; before any commit or push that could publish to a site children use; when adding islands, characters, screens or study content; and whenever usage limits, cost or speed come up, even if nobody asks for a playbook.
---

# Family game studio

How one lead model and a few cheaper helpers built and shipped an original cozy 3D island game
with a study engine for one family, and what that taught us. The family loved the quality and hit
their plan's usage limit in minutes. So the rule of this playbook is:

**Spend the best model where the family can see it — art, game feel, the children's progress being
safe — and do everything else the cheapest way that is still correct.**

Read the reference that fits the moment; do not read them all.

| When | Read |
| --- | --- |
| Planning helpers, a workflow, or the user mentions limits or cost | `references/budget-and-helpers.md` |
| Deciding what to test or review; before a release | `references/verification.md` |
| A commit could go online; rollback; a one-way step; a new app's deploy | `references/release-and-deploy.md` |
| Designing a game or a screen, art direction, kids' UX, pacing | `references/game-craft.md` |
| Starting a new app, or changing saved data, content packs, the debug API | `references/architecture.md` |

## Starting a session

1. Read the repository's `CLAUDE.md` and only the docs it names for the task. Do not re-analyse
   finished work or old versions; the docs are the memory.
2. Look at the state before planning: `git status`, the last commits, what is online (the build id
   of the live site), whether a helper's leftover working copy exists, and whether the session can
   ask the hosting platform itself (`references/release-and-deploy.md`, "Ask the platform").
3. Say the plan in two or three lines, then start. Ask only what is truly the family's to decide
   (a one-way step, something they would not expect); pick sensible defaults for the rest.

## Who does what

| Work | Who | Why |
| --- | --- | --- |
| Art direction, looking at every picture, game feel, numbers that change how it plays, merges, releases, talking to the family | The lead (best model) | This is the quality the family notices; it cannot be delegated |
| Code that needs decisions: a feature, a bug with unknown cause, saved-data migrations, the server, one review of risky logic | Opus helper, effort medium or high | Strong enough; a fraction of the lead's cost |
| Mechanical work: running suites and scripted play-throughs, gathering screenshots, renames, doc updates, content in a fixed format, grep sweeps | Sonnet helper, effort low or medium — or better, a script | No judgement needed |
| Anything repeatable | A script the lead runs | Costs no model usage while it runs |

Every helper gets an explicit `model` and `effort`. A helper without them inherits the session's
(often the best model at max effort) and quietly burns the budget. At most two helpers at a time;
one if it drives a browser.

## The loop that worked

1. **Decide on paper first.** Rules and numbers in a design doc, look and proportions in an art
   bible, layers and contracts in an architecture doc. Helpers then build against the docs instead
   of against each other.
2. **Build in slices that can be seen.** Each slice ends in a picture or a scripted play-through.
3. **The lead looks.** Screenshots at phone and tablet size, by day and by night, as a contact
   sheet (`scripts/sheet.py`). Most real problems were found by looking, not by tests.
4. **Check the one thing that could hurt** (see `references/verification.md`), not everything.
5. **Save early.** A work-in-progress commit, pushed, at every milestone: the cloud machine is
   thrown away, and a usage limit can cut a helper off mid-task with nothing kept.
6. **Release on purpose**, never by accident (`references/release-and-deploy.md`).

## Rules that protect the family

- **Their progress survives every update.** Saved data is versioned; a changed field needs a
  migration and a test with a save written by the released version.
- **Nothing private in a public repository**: no real names, photos, school names, scanned pages,
  the site's address, account ids or tokens. Players type their names on the device. Check what is
  staged before each commit (`scripts/staged-check.sh`); the list of private words is itself
  private and stays out of the repository.
- **Original work.** A game in a loved genre, never a copy of a specific game's characters, names,
  art, music or look.
- **Kind to children.** No ads, purchases, chat, links out or dark patterns; no punishing fail
  states; the parent area behind a gate.
- **Never ask for a secret in chat.** A token goes into the environment's own settings.

## Talking to the family

- Their language, short and plain; no jargon, no internal ids.
- A few words of progress while long work runs; at the end, what is online, what is new, what is
  saved but not published, and how to undo it.
- Say plainly whenever the live site was replaced.
- A one-way decision is asked as its own clear question, and waits for a clear yes.
- When a phase ends, suggest a fresh session: a long conversation costs more on every turn, and
  `CLAUDE.md`, the docs and this skill carry everything forward.

## Bundled scripts

- `scripts/shot.mjs` — screenshot of a URL at phone/tablet/landscape sizes; headless Chromium with
  software WebGL, so 3D scenes render without a GPU.
- `scripts/sheet.py` — many screenshots into one contact sheet, so the lead looks once.
- `scripts/fits.mjs` — opens a page at several screen sizes and lists every button that is cut off
  and cannot be scrolled to. It found buttons hidden below the screen on a phone held sideways,
  in a version that was already published.
- `scripts/staged-check.sh` — looks for private words, e-mail addresses and scratch paths in what
  is about to be committed.
