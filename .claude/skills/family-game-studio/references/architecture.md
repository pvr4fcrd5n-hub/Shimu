# Architecture that made the rest cheap

Each choice here exists because it made checking, changing or handing work to a helper cheaper.

## Layers, one direction

```
core   pure logic: rules, quests, rewards, learning engine, save + migrations
data   catalogs: islands, items, friends, dialogue (typed, validated by tests)
engine three.js world behind a small API
audio  sound and voice behind a small API
ui     Preact screens built from a kit
app    wires them together; the only layer that touches storage, network, time
```

- **Core is pure**: no DOM, no three, no `Date.now()`, no `Math.random()`. Time and randomness come
  in through a context object. That is what makes unit tests instant, a pacing simulation
  possible, and "what happens at midnight" a one-line test.
- **Every number in one config file.** Balance changes are one-file diffs the lead can review.
- **Engine/app contract written down** before helpers build either side.

## Saved data

- One versioned save object. Changing a persisted field means: bump the version, write a
  migration, add a test that loads a save written by the released version (keep those saves as
  fixtures, one per release).
- Write with a debounce, flush when the page hides, keep a backup copy and a "corrupt" copy rather
  than overwriting on a failed read.
- Run-time facts (what is on screen, what failed to load this time) are never saved.
- Ids are forever: quest content, study items, catalog entries. Mastery and progress are keyed by
  them; a new question gets a new id.

## A debug door for scripted play

- A global object (`window.__game`) exposing the store, actions, selectors and a few `dev`
  helpers (new game, give items, advance days, open a screen), switched on by URL flags:
  `debug=1`, `fresh=1` (ignore the stored save), `stub=1` (no 3D), `time=11`, `nosound=1`.
- Scenario files (`tools/scenarios/<name>.mjs`) that play a path and assert outcomes, run by one
  tool (`tools/play.mjs --scenario … --preset phone|tablet`). A tiny shell runner executes a list
  and prints one summary line per scenario.
- Galleries (a page showing every state of a component) for looking at UI without playing to it.

## Content that arrives without reinstalling

- Study packs are JSON files listed in an index with a version; the app fetches the index at
  launch and keeps the last good copy of each pack.
- A validator script checks every pack; the same rules run in tests.
- Late is not gone: a pack that failed to download keeps its lessons waiting; a pack removed from
  the index releases them. A lesson on screen is never taken away mid-play.

## Several tabs, several devices

- The newest tab plays; an older tab stops writing and offers "play here".
- Without accounts: a family code and a parent PIN; each device keeps playing offline and syncs
  when it can; a player belongs to one device at a time and can be brought to another.

## Working copies

- One git worktree per helper that edits files, with `node_modules` linked in; the lead merges.
- Throwaway copies of each released version are kept during a session for update rehearsals.
