# Shimu — Architecture

Static web app. Vite 8 + TypeScript 7 (strict) + three.js 0.187 + Preact 11 + immer. No server.
Everything a player sees is generated in code. Read `docs/GAME_DESIGN.md` (rules and numbers)
and `docs/ART_BIBLE.md` (look) before touching anything.

## Layers and who may import what

```
src/core/     pure game logic. NO DOM, NO three, NO preact. Unit-tested.      imports: core + TYPES from data/schema (catalogs arrive through ctx.data)
src/data/     static catalogs as typed plain data (items, NPCs, islands…)     imports: core/types only
src/engine/   three.js world: rendering, characters, islands, input            imports: core/types, data
src/audio/    WebAudio synth (sfx, generative music) and read-aloud (TTS)      imports: core/types
src/ui/       Preact screens, HUD, panels, lesson player, parent area          imports: core, data, audio, engine/api (types + thumbnails only)
src/app/      boot, bridge (engine ↔ core ↔ ui), debug API                     imports: everything
src/dev/      asset/UI galleries for visual checks (not shipped to players)
```

The UI never mutates the save directly and never reaches into engine internals. The engine never
mutates the save: it emits events; `src/app/bridge.ts` turns them into `actions.*` calls.

## Core

- `core/types.ts` is the contract (lead-owned). Saved data is plain JSON, versioned
  (`SAVE_VERSION`), migrated in `core/save/migrations.ts`.
- `core/config.ts` holds every tunable number from the design's "Numbers" section. No magic
  numbers elsewhere.
- Logic modules export **pure functions** over an immer draft:
  `fn(save: SaveFile, ctx: Ctx, ...args)` where
  `Ctx = { now: Ms; day: DayKey; rng: Rng; data: Catalogs; learning: LearningApi; emit(e) }`
  (`src/core/ctx.ts`; catalog shapes in `src/data/schema.ts`, model ids in `src/data/modelKit.ts`).
  Never call `Date.now()` or `Math.random()` inside core logic: use `ctx.now` / `ctx.rng`.
- `core/actions.ts` is the façade the app uses: it builds the `Ctx`, runs the function inside
  `store.update`, then flushes events to the bus. One action = one atomic save update.
- `core/selectors.ts` holds read-only derived data for the UI (today's quests, next quest, level
  progress, collection progress, parent dashboard…). UI subscribes with `useGame(selector)`.
- `core/events.ts` is a typed bus of `GameEvent`s for toasts, fanfares and engine effects.
- Persistence: `localStorage` primary key `shimu.save.v1` plus a rolling backup key, debounced
  autosave, save on `visibilitychange`/`pagehide`, `navigator.storage.persist()` requested,
  export/import as a text code. All storage access is wrapped in try/catch; if storage is
  unavailable the game still runs (in memory) and tells the parent area.
- Content: `public/content/index.json` lists packs; packs are fetched with relative URLs,
  validated (`core/learning/validate.ts`), cached in memory and in storage for offline use.
  `public/remote/tasks.json` is the optional remote feed of tasks/letters.

## Engine ↔ app contract

`src/engine/api.ts` is the source of truth (lead-owned): `WorldApi`, `WorldEvents`, `WorldMode`,
`InteractTarget`, `ThumbRequest`. Summary:

- The app mounts the world on a canvas, loads an island (`loadIsland`), pushes the player's look
  (`setPlayer`), visitors (the twin), collected finds, quest markers and world state.
- Modes (`setMode`): `explore` (free roam), `dialogue`, `wardrobe` and `creator` (studio backdrop
  with the avatar), `lesson` (small stage with the teacher NPC reacting), `cinematic`, `room`,
  `paused`. `setViewInsets` tells the engine which screen area the UI covers so the subject is
  framed in the free area.
- The engine emits `near` / `interact` / `collect` / `shake` / `arrive` / `label` / `stick` /
  `moving`. It never mutates the save: `src/app/bridge.ts` turns events into `actions.*` calls
  and core `GameEvent`s into world effects (`celebrate`, `emote`, markers).
- `renderThumb` returns cached PNG thumbnails of items, avatars and NPCs for the UI grids.
- `src/engine/stub.ts` is a no-3D `WorldApi` (placeholder thumbnails, `fire()` to simulate
  events) so UI screens can be built and screenshot-tested without WebGL.

Islands are pure data (`src/data/islandDef.ts`, lead-owned schema; x east, z south toward the
camera). Models are looked up by string id (`ItemDef.outfit.model`, `furniture.model`,
`find.model`, `PropPlacement.model`): the engine registers a factory per id and a test checks
that every catalog/island model id is registered.

## UI

Preact function components + hooks, plain CSS with design tokens (`src/ui/styles/tokens.css`),
one CSS file per component family. Components are `PascalCase.tsx`, modules `camelCase.ts`.
Non-persistent UI state (open panel, dialogue, running lesson) lives in `src/ui/uiState.ts`.
All player text is Spanish (Mexico), informal, short; terms must match the design's glossary.
Touch targets >= 52 px, body text >= 17 px, safe-area padding, works at 390x844 and 1180x820.
No `alert/confirm/prompt`, no downloads, no external links, no network calls except
same-origin relative `fetch` of `content/` and `remote/`.

## Debug API (`window.__shimu`, always present, used by automated playtests)

```ts
window.__shimu = {
  ready: boolean,                      // true once boot finished (also window.__ready)
  actions, selectors, store,           // core façade
  world,                               // WorldApi
  ui: { open(panel: string): void; close(): void; state(): unknown },
  dev: {
    newGame(opts?: { profiles?: number; skipIntro?: boolean }): void,
    give(reward: Reward): void,        // to the active profile
    setTime(isoOrHour: string | number): void,   // freezes the clock
    advanceDays(n: number): void,
    teleport(x: number, z: number): void,
    finishQuest(id: string): void,
  }
}
```

URL flags: `?debug=1` (fps, stats overlay), `?fresh=1` (ignore the stored save for this visit),
`?time=18.5` (fixed hour), `?nosound=1`.

## Commands

```
npm run dev          # vite dev server (127.0.0.1:5173)
npm run typecheck    # tsc --noEmit — must be clean
npm test             # vitest (core logic, content validation)
npm run build        # production build into dist/ (relative base, works on any sub-path)
node tools/shot.mjs --url <url> --out <png> [--preset phone|tablet] [--eval "js"]   # screenshots
```

Several agents work in this repo at once: only edit files you own, never reformat others'
files, never change `package.json`, `core/types.ts` or docs without the lead's say.
