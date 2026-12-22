# Shimu

Original cozy 3D island life-sim study game for one family: two 7–9 year-old twins and an older
sibling (Spanish UI, they learn English at school). The quest log is their real day: chores a
parent adds plus short study sessions built from school material. Static web app, everything
generated in code; the only server part is a small optional "family cloud" that lets the family's
devices share progress (no accounts).

**The children play on the live site, and pushing can publish to it. Read "Going online" below
before you commit or push.**

## Read before working

- `docs/GAME_DESIGN.md` — rules, numbers, glossary (Spanish player-facing terms).
- `docs/ART_BIBLE.md` — look, palette, proportions, originality rule (never imitate an existing
  game's characters, names, art or music).
- `docs/ARCHITECTURE.md` — layers, import rules, engine/app contract, debug API, commands.
- `docs/CONTENT_FORMAT.md` — how to write study packs and remote tasks (the usual follow-up job).
- `docs/STORIES.md` — how to write a story for the Biblioteca Mágica (data only, no code).
- `docs/DEPLOY.md` — how a push becomes the live site, releases, rollback, the family cloud switch.

## Commands

```
npm run dev            # http://127.0.0.1:5173
npm run typecheck      # must be clean
npm test               # vitest: core logic, learning engine, catalogs, world math
npm run build          # dist/ (relative base: works from any sub-path)
node tools/validate-content.mjs                         # validate public/content packs
node tools/shot.mjs --url <url> --out <png> --preset phone|tablet   # look at the result
npm run site:dev       # the site as it runs online (Workers runtime), http://127.0.0.1:8787
npm run site:check     # bundle the Worker and its settings as a deploy would; uploads nothing
node tools/update-rehearsal.cjs <out> . <old-tree>   # the online version, then this one, on a real save
node tools/offline-reload-check.cjs . <old-tree>     # reload with no network right after the update
```

Always look at screenshots after visual changes (headless Chromium renders WebGL in software).

## Rules that are easy to break

- `src/core` is pure logic: no DOM/three/preact, no `Date.now()`/`Math.random()` (use `ctx`).
  Every number lives in `src/core/config.ts`.
- Saved data (`SaveFile` in `src/core/types.ts`) is versioned: changing a persisted field needs a
  migration in `src/core/save/migrations.ts`. Kids' progress must never be lost by an update.
- Item ids in study packs are forever (mastery is keyed by them). Bump the pack `version`,
  never reuse an id for a different question.
- The repository is public: no real names, photos, school names or scanned pages in it. Study
  packs are our own questions about the topics, not copies of textbook pages.
- No ads, purchases, chat, external links or free-text sharing. No dark patterns.
- UI text is Spanish (Mexico), warm, short, readable by a new reader; touch targets >= 52 px.

## Going online (pushing can publish)

Cloudflare builds every push to the main line. `tools/release-gate.mjs` lets a commit go online
only if its **first line starts with `Release: `** (exactly: capital R, colon, space); everything
else fails that build on purpose and the site keeps its last version (`docs/DEPLOY.md`).

- Work in progress: start the first line with `[skip ci]` (`[skip ci] WIP: …`). Push it freely.
- A release: only when the family asked for one in this session, and only from a clean tree
  (nothing uncommitted, nobody else's half-finished work in it) where `npm run typecheck`,
  `npm test`, `node tools/validate-content.mjs` and `npm run site:check` are clean and the game
  was played through in `npm run site:dev` (phone and tablet size). Then a commit whose first line
  is `Release: <what is new>`, as the last commit of the push. Afterwards look at the live site.
- Never start a commit message with `Release: ` for anything else — a commit about the gate, the
  release notes or a "release candidate" is not a release. Never weaken the gate, and never put
  `SHIMU_LOCAL` in a `.env` file.
- Never put the account's ids, tokens or the site's address in the repository.
- The family cloud is ON and online (two lines in `wrangler.jsonc`; the family asked for it). It
  was a one-way switch: the Rollback button cannot return to a version from before it. Families'
  progress lives there: never rename or remove its class, or add a step to `migrations`, without
  the family's yes and `docs/DEPLOY.md` §4. Against the live cloud run only the checks that
  section names.
- A session on the project's cloud environment can ask the platform itself (build logs,
  deployments, settings): `docs/DEPLOY.md` §8. Look there before asking the family for
  screenshots of the dashboard.

## Working cheaply (the family's plan has a usage limit)

Quality goes where the family sees it (art, game feel, the children's progress being safe);
everything else is done the cheapest correct way. The playbook is the skill in
`.claude/skills/family-game-studio`; the short version:

- The lead model keeps art, visuals, game feel, merges and releases. Every helper gets an explicit
  model and effort: Sonnet (low/medium) to run checks and for mechanical edits, Opus (medium/high)
  for code with decisions. At most two helpers at a time.
- A script you run beats a helper for any mechanical check (`tools/play.mjs`, `tools/scenarios/`).
- One targeted check per real risk (saved progress, a release, a one-way step). No repeated review
  rounds, mutation runs or second reviewers unless the change touches saved data or the server.

## Adding study content (most common task)

1. Write or update a pack in `public/content/packs/<id>.json` following `docs/CONTENT_FORMAT.md`.
2. List it in `public/content/index.json` (bump `version` and `updated`).
3. `node tools/validate-content.mjs` and `npm test`.
4. Commit as work in progress (`[skip ci] …`). Putting it online is a release like any other —
   every step of "Going online", not only the validator — when the family asks for it. The app
   fetches `content/index.json` on launch, so new packs then appear without reinstalling.
   Tasks/letters travel the same way through `public/remote/tasks.json`.
