# Shimu

Original cozy 3D island life-sim study game for two 7–9 year-old twins (Spanish UI, they learn
English at school). The quest log is their real day: chores a parent adds plus short study
sessions built from school material. Static web app, no server, everything generated in code.

## Read before working

- `docs/GAME_DESIGN.md` — rules, numbers, glossary (Spanish player-facing terms).
- `docs/ART_BIBLE.md` — look, palette, proportions, originality rule (never imitate an existing
  game's characters, names, art or music).
- `docs/ARCHITECTURE.md` — layers, import rules, engine/app contract, debug API, commands.
- `docs/CONTENT_FORMAT.md` — how to write study packs and remote tasks (the usual follow-up job).

## Commands

```
npm run dev            # http://127.0.0.1:5173
npm run typecheck      # must be clean
npm test               # vitest: core logic, learning engine, catalogs, world math
npm run build          # dist/ (relative base: works from any sub-path)
node tools/validate-content.mjs                         # validate public/content packs
node tools/shot.mjs --url <url> --out <png> --preset phone|tablet   # look at the result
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

## Adding study content (most common task)

1. Write or update a pack in `public/content/packs/<id>.json` following `docs/CONTENT_FORMAT.md`.
2. List it in `public/content/index.json` (bump `version` and `updated`).
3. `node tools/validate-content.mjs` and `npm test`.
4. Build and deploy; the app fetches `content/index.json` on launch, so new packs appear without
   reinstalling. Tasks/letters can be pushed the same way through `public/remote/tasks.json`.
