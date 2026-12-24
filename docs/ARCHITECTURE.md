# Shimu — Architecture

Static web app. Vite 8 + TypeScript 7 (strict) + three.js 0.187 + Preact 11 + immer. No server.
Everything a player sees is generated in code. Read `docs/GAME_DESIGN.md` (rules and numbers)
and `docs/ART_BIBLE.md` (look) before touching anything.

## Layers and who may import what

```
src/core/     pure game logic. NO DOM, NO three, NO preact. Unit-tested.      imports: core + TYPES from data/schema (catalogs arrive through ctx.data)
src/data/     static catalogs as typed plain data (items, NPCs, islands…)     imports: core/types only
src/engine/   three.js world: rendering, characters, islands, input            imports: core/types, data
src/audio/    WebAudio synth (sfx, generative music) and read-aloud (recordings, natural voice, TTS)  imports: core/types
src/ui/       Preact screens, HUD, panels, lesson player, parent area          imports: core, data, audio, engine/api (types + thumbnails only)
src/app/      boot, bridge (engine ↔ core ↔ ui), debug API                     imports: everything
src/dev/      asset/UI galleries for visual checks (not shipped to players)
```

The UI never mutates the save directly and never reaches into engine internals. The engine never
mutates the save: it emits events; `src/app/bridge.ts` turns them into `actions.*` calls.

The page's entry is `src/app/start.ts`: the tab says that it is now the one that plays (it writes
its id under `shimu.tab`, `src/app/tabOwner.ts`) and only then loads `main.tsx`, the real boot.
The newest tab always plays. An older tab of the same site notices (the `storage` event, a look
before every write and every cloud request, a look when it is shown again), stops writing and
sending for good and shows a card ("Shimu se abrió en otra pestaña." with "Jugar aquí", which
reloads it; `src/app/TabAway.tsx`), so two tabs never write over each other's save and nobody is
ever kept out by a tab left open somewhere.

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
  `fishing` (the player with a rod at a 'fishing' spot, camera on the player and the water, input
  off), `brew` (the player and Mora at a 'potions' spot, camera on the cauldron, input on so a finger
  can stir), `pet` (the pet's corner: its cushion, bowl and ball in a small garden), `library` (the hall of the
  Biblioteca Mágica, its code loaded the first time), `cinema` (the stage of the Cine Luciérnaga, the same way), `wheel` (la Rueda de la Fortuna: up in a cabin, or a stage of it being built), `story` (a scene of El secreto del Faro on the island), `paused`. `setViewInsets` tells the engine which screen area the UI covers so the subject is
  framed in the free area.
- The engine emits `near` / `interact` / `collect` / `shake` / `arrive` / `label` / `stick` /
  `moving`. It never mutates the save: `src/app/bridge.ts` turns events into `actions.*` calls
  and core `GameEvent`s into world effects (`celebrate`, `emote`, markers).
- The picture: in `setQuality('auto')` (the default) `src/engine/render/detail.ts` chooses the detail from how long the
  frames take: it goes down one step at a time while they are slow, comes back up when that did not help (a tablet that
  saves its battery gives 30 frames a second whatever is drawn), remembers what it settled on this device
  (`localStorage` `shimu-detail`, not part of anybody's game) and tries a step up now and then while the island changes.
  After a change that makes the picture cheaper, raise `DETAIL_RULES` so that every device tries again from the top.
  `loadIsland` prepares every material before the island appears, behind the curtain. `picture()` tells the parents
  (Zona de papás → Opciones → "Imagen en este dispositivo"). What stands on an island also leaves a soft
  shade painted on the ground (`world/shade.ts`): a touch of it with shadows, all of it without them (`setShade`).
- Pesca: `setFishing(schools)` gives the fish still in the water today by fishing spot id (slot
  and shadow size, `FishShadow`); their shadows swim around each spot's `cast` point in `explore`
  and `fishing` alike, and each call replaces the previous list. In `fishing` mode
  `fishing(cue)` shows the next moment of a catch (`cast` with a slot, `nibble`, `bite`, `reel`
  with how far in, `catch` with the item, `miss`, `idle`). The fishing screen owns the rules and
  the timing; the world only draws, so any cue is safe at any time and in any order. Setting the
  mode again for the same spot (the covered area changed) keeps the scene as it is.
- Juegos de pensar: no world API of its own. The games table is a prop (`games_table`, model in
  `src/engine/models/props/games.ts`) with a spot of service `games` (`sh_games`); the bridge opens
  the screen `games` (`src/ui/screens/Games.tsx`, its parts in `src/ui/screens/games/`) and counts
  the visit. Rules and rounds are pure in `src/core/games.ts`; the screen reads the selector
  `games()` and reports only a win, through the action `winGame(id, level)`.
- Escondidas: `setHide(show)` hides island friends at places (`null` ends the game: everybody goes back
  to where they were, also on leaving the island); while it is on, `info.near` and taps only give
  `{kind: 'hider', id}` targets. `hide(cue)`: `seek` (the wiggles start), `found` (jumps out and joins the
  line), `spark` (the place shines, stars lead there), `party`. Event `hideRustle {id, near}` (near 0–1, for the
  giggle's volume). `HideGame` is `src/engine/world/hide.ts`; the base is the prop `hide_base` with the spot
  `sh_hide` (service `hide`). The screen `hide` stays open while the player walks about: it sets
  `ui.walk`, and the bridge then leaves the joystick on under it. `IslandDef.keepClear` keeps scattered plants
  away from the hiding places. Core only deals (`dealHide`) and pays (`winGame('hide', level)`, selector `hide()`).
- Mapas del tesoro: `setMaps(show)` starts a hunt on the island (`null` ends it, also on leaving the island); while
  it is on nothing else can be used, as in Escondidas. `maps(cue)`: `dig` (one blow of the shovel), `silly`
  (something jumps out, with the ring of its heat), `stars` (they lead to the X), `chest`. Events: `mapsAt` (each
  step, square or change of ground: where, whether it can be dug, whether steps are counted), `mapsHole` (a hole is
  finished: the screen decides what is in it) and `mapsMoment` (the beats of the chest, for the sounds and the
  card). `MapsGame` is `src/engine/world/maps.ts`; the table is the prop `maps_table` with the spot `sh_maps`
  (service `maps`). The screen `maps` walks with `ui.walk`, as `hide`. The map itself is a 2D canvas drawn once by
  `src/ui/screens/maps/draw.ts` from `IslandDef` data only. Core deals (`dealMap`), says how near a hole is
  (`heatOf`) and counts steps (`stepsFrom`); it is paid by `winGame('maps', level)`, selector `maps()`.
- Carrera de Planetitas: mode `race`, a scene of its own loaded the first time. `setRace(show)` says planet, seed, carts,
  drivers and what the bubbles carry (send it **before** the mode changes; the event `raceReady` = it is drawn; sending it again goes
  back to the planet seen from space). `race(cue)`: `go`, `skip` (straight to the start line), `lane`, `turbo`, `hold`
  (the world stands still until `on: false`: the pause, a locked screen). The world runs the race and tells it (`raceCount`, `raceAsk`, `raceGate`,
  `racePick`, `raceLap`, `racePlace`, `raceAt`, `raceSound`, `raceDone`). The screen deals (`src/ui/screens/race/deal.ts`,
  core `raceGates`/`raceRivals`), shows, and calls `finishRace` once. While driving `ui.walk` lets the fingers through to the world.
  Selector `race()`. Thumbnails of the carts: `renderThumb({ kind: 'cart', cart })`.
- Geodas: mode `spotgame`, `spotGame('geodes', cue)` (every cue in `GeodeCue`, src/engine/api.ts). The screen `geodes` counts, core deals (`dealGeodes`)
  and pays once (`winGeodes`), selector `geodes()`; the bridge sends the found gems with `setGems`. The gems of the screens are drawn in SVG (`geodes/GemPic.tsx`).
- Laguna Cristal, `spotgame` mode, `spotGame(game, cue)`: `chimes` tells `chimeTap {n, slide}` and the screen makes the sound
  (`audio.crystal(n, {gain, hold, delay})`, one voice per crystal; a show with `hands` takes every finger at once, each with its own slide; `audio.hush(who, on)` holds the music down); `crystalTips()` = the tips on the
  screen, for the names over them. `bowling` tells `bowlGo`, `bowlRolled {fell, up}` and `bowlSound`; the screen counts with core `bowlAsk`. Told once each:
  `finishSong` (at the last note), `finishEcho` (each round), `finishBowling`. Selectors `chimes()`, `bowling()`. Without 3D the screen draws eight keys and the stub rolls.
- Puesto de Aguas Frescas (Cayo Coral), the same mode: `spotGame('aguas', cue)` (every cue in `AguaCue`, src/engine/api.ts) tells `aguaPour {jar, marks}`, `aguaFull`, `aguaAt` (a customer came, drank, went…) and
  `aguaSound {what, hard}`, which the screen hands to `audio.agua(what, hard)`: the water runs from 'open' to 'close' and always ends by itself. `jarTags()` = where the names of the jars go. Core deals (`aguaRound`), compares (`missing`) and is told
  once (`finishAguas`); selector `aguas()`; the bridge shows what was bought (`stand:<id>`). Without 3D the stub pours.
- Las doce uvas (Isla Shimu, Dec 31 – Jan 6), the same mode: `spotGame('uvas', cue)` (every cue in `GrapeCue`, src/engine/api.ts) tells `uvasAt` ('awake', 'up', 'year', 'done' of midnight; 'open' of a wish) and `uvasSound {what, at, hard}`, which the
  screen `uvas` hands to `audio.uvas(what, {at, hard})`. The screen asks (`grapeRound`), is told once (`eatGrapes`, `makeWishes`) and in the sky covers only its buttons: every other touch is the world's rocket. No event is waited for longer than `WAIT` (Grapes.tsx).
  Selector `grapes()`. The bridge shows `uvas_table` and `uvas_moon` only in those days and changes `uvas` for `uvasFiesta` when the year begins. `FireArt` draws the points of `firePoints` on buttons and cards.
- La Rosca de Reyes (Isla Shimu, Jan 5 – Jan 10), the same mode: `spotGame('reyes', cue)` (every cue in `RoscaCue`, src/engine/api.ts) tells `reyesAt`, `reyesTouch {what, at}` and `reyesSound`; `roscaAt()` = where a place, a mark, a piece or a seat is on the screen. The round is dealt once (`roscaRound`) and told once (`shareRosca`); selector `rosca()`. The bridge changes `rosca_small` for `reyes_table` in those days and gives it `tops` (16 digits, `topsCode`) and `cut` (today's was shared).
- The sounds of the Rosca de Reyes: `reyesSound {what, at, hard}` → `audio.reyes(what, at, hard)` (src/audio/sfxReyes.ts), one recipe for each word of `RoscaSound`, all in A major like its tune, the track `reyes`; `hard` of `land` = how
  full the ring is (it climbs sixteen notes), of `doll` = which of the three. `REYES_MOST` = how many of each at once. `audio.sfx('stamp')` = the stamp of the English passport. In a track, `by` gives one section to another instrument.
- El secreto del Faro: `setStory(show)` says what the story has on this island (`lamp`, the colours home; `along`, who floats
  beside the player; `waits`, who stands at a place; `things` to pick up; `flees`, Bruma's points; `trail`, where the dots
  lead; `over`), and `story(cue)` plays a scene in `story` mode (`open`, `say`, `cue`, `close`). Events: `storyPick {id}`,
  `storyHop {left}`, `storyDone {cue}`; target `{kind: 'story', id}`; marker `'story'`. The world only draws
  (`src/engine/world/story.ts`, `src/engine/story/`). `src/app/story.ts` is the bridge's part: it notices the places
  reached, fills the ring of standing still, starts the scenes on a calm island and shows the lines on the way
  (`ui.story`: `still`, `line`, `way`). Screens: `story` (the notebook, `src/ui/screens/Story.tsx`) and `scene`
  (`Scene.tsx`), shared parts in `src/ui/screens/story/` (`goStory` is every "¡Vamos!"); the HUD's in
  `src/ui/hud/StoryHud.tsx`. In a scene a `cue` always goes to the world before the `say` of the same line, and the screen
  never waits for `storyDone` more than `cueMaxMs`. `ui.open('map', {mark})`, `('wardrobe', {item})` and `('room', {edit, item})` open
  those screens with the story's island or piece at hand; at the pier of a `catch` step `Fishing.tsx` hooks the story's fish first.
- Mi mascota: `setPet(look)` puts the player's hatched pet behind the avatar in `explore` (an egg
  stays at home), and a visitor's entry may carry a `pet` look too. `setPetScene(look)` sets what
  stands on the cushion in `pet` mode (an egg or a pet, `PetLook`), and `pet(cue)` plays a moment
  there (`eat`, `bath`, `scrub` with how much foam, `rinse`, `throw`, `pat`, `trick`, `cheer`,
  `wobble`, `hatch`, `idle`). The world only draws: rules are in `src/core/pet.ts`, the screen
  `pet` (`src/ui/screens/Pet.tsx`, texts in `src/ui/screens/pet/model.ts`) owns the timing and
  calls the `pet*` actions. Events: `petTouch` (`tap` or `rub`, a finger on the pet in `pet` mode)
  and `petTap` (the player's own follower was tapped in `explore`; the bridge opens the screen).
  The HUD shows the pet button from the selector's `badges().pet` (`show`, `dot`).
- Pociones: in `brew` mode `brew(cue)` shows the next moment at the cauldron (`start` with the
  potion's colours, bottle and number of finds, `drop` with the find and where on the screen it was
  tapped, `stir` with the way the arrows go round, `turn`, `power`, `word`, `finish`, `idle`), drawn by
  `BrewScene` (`src/engine/world/brew.ts`). A finger going round the pot comes back as the event
  `brewStir {by}` in turns (+ = to the right). The screen `potions` (`src/ui/screens/Potions.tsx`) owns
  the steps and calls `brewPotion` only at the end. `setPotion(look)` shows the potion working on the
  player (`PotionFx`, `src/engine/world/potion.ts`: size, speed, hover, a skin, things that follow);
  the bridge sets it when no screen covers the island and ends it on time. As with Pesca, setting the
  mode again for the same spot keeps the scene as it is.
- Cine Luciérnaga: `setCinema({ you, pet, family })` says who sits in front and `cinema(cue)` what happens
  (`CinemaCue`: `lobby`, `load` a story, `lead` 3-2-1, `page` n, `end`, `popcorn`, `cheer`); cues sent before the
  stage is built wait in a line. The world answers with `cinemaReady` and `cinemaSound` (`curtain`, `turn`, `pop`).
  `CinemaScene` (`src/engine/world/cinema.ts`) is a proscenium with a bare `PopupBook` inside: the frame and the
  camera stay still, and the paper is scaled and slid behind the opening after `page.shot`, so nothing behind the
  scenery is ever seen (`PopupBook.scenery`: on the stage it is bigger than a page, and as tall for the wide opening
  as for the upright one, so both show the same heights); an iris covers a change of place. The place on the island is made of the `cinema_*` models
  (`src/engine/models/cinema.ts`). The screen is `src/ui/screens/Cinema.tsx`: every timer belongs to a turn and a
  new turn forgets the old one; how long a scene stays is `src/ui/screens/cinema/pace.ts` (tested, no DOM).
- Paseos: an `Actor` whose outfit has a `ride` owns a `Ride` (`src/engine/world/ride.ts`): a group beside the critter
  root, with the rider's pose blended in through `critter.ridePose`. `actor.rideOff` puts it on foot (the world sets it
  for everything but walking about). The world emits `ride {ride, sound}`; `showRide(on)` puts the previewed
  character on its ride in the studio.
- La Rueda de la Fortuna: the wheel is the prop `town_wheel` (`src/engine/models/wheel.ts`) with a `stage`
  parameter the bridge sets to what the active player has seen built; it turns by the world's clock
  (`wheelAngle(t)`), so `WheelScene` (`src/engine/world/wheel.ts`) can seat riders in the cabins. Mode `wheel` +
  `wheel(cue)`: `ride`, or `show` a stage being built (`wheelSound`: `hammer`, `built`, `top`; the screen calls
  `seeTown` at `built`, inside the dust, and the new parameter rebuilds the prop). Its lights are one instanced draw, their
  gleam on the water another. Rules `src/core/town.ts`, screens `src/ui/screens/Wheel.tsx`.
- Regalos (GAME_DESIGN "Regalos"): rules `src/core/gifts.ts`, words `src/data/gifts.ts` (`giftPaper`, `giftRibbon`, `giftBow` always give something to draw); a present is a `Letter` with `wrap`, and
  `selectors.doorGifts` tells the island what stands at each house lot (the bridge, `setDoorGifts`, only when it changes).
  Mode `gift` is the wrapping table: screens `gift` and `present` (`src/ui/screens/Gift.tsx`, `Present.tsx`, parts in `src/ui/screens/gift/`) call `setGift(table)` and `gift(cue)` and wait for `giftMoment`,
  each with a time limit so that nothing gets stuck without 3D; `ui.cover` says what the panel leaves free. `GIFT_EMBLEMS` is the drawing of each card, on the screen and on the 3D card.
  `GiftStrip` and `GiveThing` (`gift/door.tsx`) are the ways in. `__shimu.dev.presents(n, {item, from})` has a sibling send some.
- La abejita que deletrea (GAME_DESIGN has the rules): mode `bee`, a garden of its own (`BeeScene`, `src/engine/bee/`) built the first time somebody goes in. `setBee({player, contest})` says who spells, and day or dusk;
  `bee(cue)` (every cue in `BeeCue`, src/engine/api.ts: `rest`, `word`, `right`, `wrong`, `hint`, `done`, `full`, `say`, `cheer`) plays the next moment; cues sent before the garden is built wait in a line. Events: `beeReady` (it is drawn),
  `beeTap` (a flower, the thing, Miss Robin or Abecé, when the finger comes down; every finger counts), `beeMoment` (`open`, `spelled`, `poured`, `full`) and `beeSound`, which the screen hands to `audio.bee`.
  The spelling is in the screen (`src/ui/screens/Abeja.tsx`, parts in `src/ui/screens/abeja/`), never behind the drawing: right letters wait in a line for the bee. It deals (`dealBee`) and tells core once, at the last letter
  (`winBee`); selector `bee()`. In, out and the change of light go behind the clouds (`abeja/enter.ts`); while they are closed nobody leaves. `ui.tune` is the track a screen asks for instead of its own (the contest's); whoever sets it clears it.
  Checks: `tools/scenarios/abeja.mjs` (`LEVEL=<n>`, `CONTEST=1`, `FAST=1`) plays it, `abeja-firme.mjs` with `--stub` tries to break it. `__shimu.dev.bee(level)` opens it.
- Pláticas en inglés (GAME_DESIGN has the rules): `dialogue` mode with that friend, and `chat(cue)` for what the two do (`ChatCue`, src/engine/api.ts: `feel`, `act`, `give`, `rest`; a new cue ends the one before). Event `chatMoment` (`given`, `back`);
  the drawing is `src/engine/world/chat.ts`, the words and the order are the screen's. Screens `chat` (`{npc, id?}`, tells core once, at the end: `finishChat`) and `passport` (`{npc?, stamp?}`). Selectors `chats()` and `friendChat()`; marker `'english'`,
  the last one the bridge adds. `keepChats` goes around every action of the active player (`mine` in game.ts), so today's two do not change in the day; it writes only when one would. `await __shimu.dev.chat(id)` opens one, locked or not.
- A celebration card stops the fingers on the world only while it can be on screen: under the screens of `holdsMoments` (`src/ui/hud/Moments.tsx`), and when it is a sibling's, it waits and the world goes on listening.
- Biblioteca Mágica: `setLibrary(show)` says which stories fly and what the hall shows (`LibraryShow`:
  the shelf, one book picked, a story open at a page), and the world answers with `libraryReady` (the hall is built)
  and `libraryTap` (a flying book, a thing of the page with its two names, or a swipe). `LibraryScene`
  (`src/engine/world/library.ts`) holds the hall (`library/hall.ts`), the flying books (`library/book.ts`)
  and the open one (`library/popup.ts`, its paper in `library/paper.ts`); a story is data
  (`src/data/stories/`), its text loaded with `loadStory(id)`. The screen is `src/ui/screens/Library.tsx`,
  its parts and the way in and out (cloud curtain) in `src/ui/screens/library/`. `setRunaway(book)` puts the
  runaway book on the island (`src/engine/world/runaway.ts`, places in `src/data/stories/perches.ts`):
  `bookHop {left}` when it flits, and `interact` with a `book` target once it is tired.
- **The pop-up book as a theatre** (`library/popup.ts`): in a story with `theatre`, pages with the same place keep the
  paper up (`Stage`, one per `set` + `time`) and `play()` matches what was there with what comes: characters walk along
  a lane of their own (`send`), things go to their new spot, newcomers enter one after another from the `wings`. A
  place's cast is drawn at one size, the one its most crowded page needs. `bare` builds only the paper, without the book
  (the cinema). `onSound` says what to play: `open`, `turn`, `pop`, `close`, `magic`.
- What stories are drawn with is split by world, each with its names in `src/data/stories/<world>/` and its drawing in
  `src/engine/library/<world>/`: `lunaria` (places, people, things, the Moon Mirror) and `films` (`sky*` and `life*`).
  A place is a `PaperSet` (ground, standing panels, light), a thing a `PropPainter` or a `PaperThing` of several parts
  with its own `move` (it gets the page's `with` and can glide from the last one: `calm` in `propDef.ts`).
- **The family in the stories**: a story file only has roles (`{a}`, `on('a', …)`). `familyCast` and `familyNames`
  (`src/data/stories/family.ts`) turn `FamilyOptions.storyFamily` and the players into looks and names when the page is
  shown, and `storyText` (`read.ts`) fills them in. Names never leave the family's devices and its own cloud.
- `ui.cover` (UiState): a `bare` screen over the live world sets it while something covers more of
  the scene than its fixed `insets` say (the card of a catch); the bridge merges it into the insets
  and the camera frames the subject in what is left. The screen that sets it clears it.
- `renderThumb` returns cached PNG thumbnails of items, avatars and NPCs for the UI grids.
- **Mi casita and Mi jardín** are one `RoomView` (`src/engine/room/view.ts`) with two shells that
  implement `PlaceShell`: `RoomShell` (`shell.ts`) and `GardenShell` (`garden.ts`, built the first
  time it is needed). `RoomState.outdoor` picks one. Same grid, pieces, picking and dragging; the
  shell only supplies walls or fences, the ground, `doorBoxes()` and the camera frame. The view emits
  `roomDoor {to}` when the door is tapped and `src/app/bridge.ts` changes `ui.room.place`.
- A model that carries a character (`Ride` in `src/engine/models/types.ts`: swing,
  trampoline) says where its seat is every frame; `Dweller.goSit` / `goTo` are the taps.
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
No `alert/confirm/prompt`, no downloads (but one: a parent saving a photo, behind the PIN), no external links, no network calls except
same-origin relative `fetch` of `content/`, `remote/`, `voces/` and, when a parent asks, `voz/`.

## Photos (`src/app/photos.ts`)

`app.photos` (`PhotoShelf`, `src/ui/app/context.ts`; in the UI `usePhotos(profile)`) keeps the pictures of the Modo foto in IndexedDB `shimu-photos`, on this device only:
never in the save, the backup or the family cloud. Two stores: `photos` (what is known of each one) and `bytes` (`<id>/full` 1080 px and `<id>/small` 360 px, as ArrayBuffers: old Safari loses Blobs).
- `add` answers `full` at 40 a player and `space` when the device has no room, and writes both stores in one transaction: never half a photo. After the first one it asks for `navigator.storage.persist()`.
- With no IndexedDB, or one that does not answer in 4 s, photos live in memory and `state()` is `'memory'` (the page says so); a database that answers late is taken up then. Tabs tell each other over a `BroadcastChannel`.
- `url` makes the address of a picture (`blob:`) and forgets the big ones, keeping four.
- Only the parents' page deletes with the player. A player missing from the save (a restored backup, a move to another device) keeps theirs here, and finds them again.
- `?fresh=1` uses a shelf in memory, so automated plays never touch the real one.

**The camera** (world mode `photo`, `src/engine/world/photo.ts`). `world.setPhoto(set)` says who is in it, their pose and face and the hour of its light; `rowOf` lines them up (pure, tested), whoever
stands in the way on the island is hidden, and what is between them and the lens is seen through. The sky takes the hour asked for, and `Stage.portrait` brings the sun behind the camera, stronger and whiter,
so that faces are never dark. `world.snapPhoto(window, size)` draws once more on the game's own canvas and copies the window out of it. A finger turns the camera, two fingers or the wheel come closer, a touch on somebody changes their pose (`photoTap`).
The screen: `src/ui/screens/Photo.tsx` (camera and countdown) and `src/ui/screens/photo/`: `Decorate` (frame, colour, stickers), `Board` (stickers under a finger), `frames`, `filters` and `words` (drawn on a canvas, blend modes only: old
Safari has no `ctx.filter`), `compose` (all of it, 1080 px), `people` (who can come). `gallery.html?view=marcos|colores|estampas` shows them all.

## Read-aloud (docs/VOICES.md)

`app.say(text, lang?, { who?, plain? })` → `audio.say` → `src/audio/tts.ts` `speak()`: a recorded line when there is
one (`voices.ts` finds it by the hash of its text, `clipSet.ts` fetches it, `clipPlayer.ts` plays it on one
`<audio>`), the natural voice where a parent downloaded it (`natural.ts`, a neural voice in a worker, played by the same
`<audio>`), the device's voice otherwise. `onEnd` fires exactly once either way. Screens call `audio.prepare(lines)`
for what comes next. Sentences a screen puts together itself live in `src/ui/spoken.ts`, shared with the tools
that make the recordings (`tools/voces/`). `public/voces/` is outside the build's list of files: the service
worker keeps it in its own cache (`shimu-voces-v1`), which updates do not touch. So is `public/voz/` (the natural
voice and its code): the page keeps it in `shimu-voz-v1`, and `sw.js` only answers from there.

## Family cloud (optional sync between the family's devices)

Rules and wire format: `docs/FAMILY_CLOUD.md`. Layers:

```
server/                  Cloudflare Worker (cloudflare.ts): /api/v1/… = api.ts + store.ts, kept by one
                         Durable Object with SQLite (do-sql.ts). The built game is served by the
                         platform as static files (public/_headers). How it goes online: docs/DEPLOY.md
src/core/cloud/          pure rules: merge, pull, moves, commands, selectors; client.ts = the client's
                         contract (CloudClient, CloudClientStatus, CloudError) and cloudErrorText()
src/app/cloud.ts         the network client: createCloudClient({ game, fetch, timers, online, visible, base })
src/app/main.tsx         creates it with window.fetch/setTimeout/online/visibility, start(); app.cloud
src/ui/…                 "Familia y dispositivos" and the title-screen join, through app.cloud + selectors
```

- The client only talks and decides WHEN: every change to the save goes through `game.actions.cloud*`,
  everything it sends comes from `selectors.cloud*`. Every server answer is shape-checked first;
  a request never throws (no network / timeout / HTTP error / garbage become a `CloudResult`).
- A save without `cloud` makes no request at all, not even the ping, until the parent area calls
  `cloud.available()`.
- Rounds (§4): at start, 3 s after an important game event or a family/outbox/room/premio change
  (`CONFIG.cloud.eventDelayMs`), every 2 min while visible (`intervalMs`), at once on `online` /
  back to the foreground, a last quick round when the page is hidden (`quickTimeoutMs`,
  `keepalive`), and `syncNow()`. One at a time, at most `roundsMax` chained; failures back off
  (`backoffMs`). A family code the server does not know sets `problem: 'gone'` and stops the
  automatic rounds (never unlinks by itself).
- Flows for the UI: `available`, `create`, `join(code)`, `bringHere(id)`, `useParked(id)`,
  `unlink({discardParked?})`, `deleteFamily({discardParked?})`; `status.get()/subscribe()`.
  Word errors with `cloudErrorText(error, flow)` (core/cloud). Never log the family code.
- Tests: `tests/app/cloud*.test.ts` run the client against the code that really goes online,
  in-process (the Worker of `server/cloudflare.ts` and its Durable Object over an in-memory SQLite,
  `server/dev/do-sqlite.ts`) through a fetch that can fail, time out, lose answers or answer
  garbage (`tests/app/cloud_rig.ts`), plus a seeded soak. `tests/server/api.test.ts` runs the API
  on both databases (plain SQLite and the Durable Object adapter).
- Run it as deployed (the real Workers runtime, on this machine), two browsers = two devices of
  one family:

  ```
  npm run site:dev                                         # http://127.0.0.1:8787 (builds first)
  node tools/cloud-http-check.mjs http://127.0.0.1:8787    # 30 checks of the API over real HTTP
  ```

  The cloud only answers at the origin root (`/api/v1/…`): the game is served from the root of the
  site (the relative `api/v1` base then resolves there). `npm run dev` has no API: the client
  simply reports `available() → false` there, as would a site whose `wrangler.jsonc` did not
  declare the family cloud (ours declares it: docs/DEPLOY.md §4).

## Study content (`src/app/content.ts`, engine in `src/core/learning`, docs/LEARNING.md)

- `main.tsx` creates ONE engine (`createLearning([])`), passes it to `createGame({ learning })` and
  exposes it as `app.learning`.
- `createContentLoader({ game, learning, fetch, storage, now })` (`app.content`): GET
  `content/index.json` (`cache: 'no-store'`, 6 s timeout), `validateIndex`; each listed pack comes
  from local storage when its stored `version` equals the index's, else from `content/<file>`
  (`validatePack`; a bad pack is dropped with `console.warn`, an older stored copy is kept). Last
  good copies: `shimu.content.index`, `shimu.pack.<id>` (a full storage keeps them in memory).
  Then `learning.setPacks(packs, { missing })` (`missing`: listed packs that could not be loaded)
  and `game.actions.offerPacks({ inUse })` (`inUse`: the quest of an open lesson screen, read from
  the UI stack; `content.offer()` runs the same offer again when that screen closes), then `remote/tasks.json` →
  `applyRemoteFeed` (once per new text). Runs at launch, when the page is visible again after
  30 min, and when the game day changes. Status: `{ state: 'loading'|'ready'|'offline'|'empty',
  packs, updated }` ('offline' = stored copies after a failed request; 'empty' = no packs, no study
  quests). Paths are relative; every failure is quiet.
- `createLessonDrafts` (`app.drafts`): one lesson in progress per player in `shimu.lesson.<pid>`
  (`saveDraft/loadDraft/clearDraft`, keyed by `StudyCard.key`), never in the save file; a draft of
  another day or older than 3 days is dropped.
- Writes to a player's learning state only through the actions `recordStudyAnswer`, `markTaught`,
  `finishStudy`; parents change plans with `setStudyPlan` (routed to a copy's device).
- Tests: `tests/core/study_actions.test.ts` (actions with the shipped packs),
  `tests/app/content.test.ts` (loader with a fake fetch, drafts).

## Debug API (`window.__shimu`, always present, used by automated playtests)

```ts
window.__shimu = {
  ready: boolean,                      // true once boot finished (also window.__ready)
  actions, selectors, store,           // core façade
  world,                               // WorldApi
  ui: { open(panel: string): void; close(): void; state(): unknown },
  learning,                            // the learning engine (app.learning)
  content: { status(), get(), refresh() },   // study content (app.content)
  dev: {
    newGame(opts?: { profiles?: number; names?: string[]; stages?: ProfileStage[] }): Promise<void>,  // packs offered, study planned
    lesson(opts?: { packId?, skills?, mode?, questions? }): boolean,   // opens the lesson screen (first open study quest, or practice)
    study: { plan() },                 // today's study quests of the active player
    give(reward: Reward): void,        // to the active profile
    setTime(isoOrHour: string | number): void,   // freezes the clock
    advanceDays(n: number): void,
    teleport(x: number, z: number): void,
    finishQuest(id: string): void,
    hide: {                            // Escondidas
      start(level?), places(), hidden(),   // open her card · every hiding place · who hides where now
      walkTo(friend): Promise<boolean>, find(),   // walk up to a hidden friend · press the button
      show(place | null, friend?),     // one friend at one place, without a game (to look at it)
    },
    chat(id?): Promise<boolean>,       // Pláticas en inglés: that chat now, on its friend's island (its lessons count as begun)
    maps: { start(level?), hunt(), walkTo(x, z) },   // Mapas del tesoro: open the map of a level · where its X is · walk there
  },
  cloud: {                             // the family-cloud client (src/app/cloud.ts)
    status(), syncNow(), available(), create(), join(code), unlink(opts?), bringHere(id), useParked(id),
    client,                            // the CloudClient itself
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
node tools/play.mjs --port 5173 --scenario tools/scenarios/<name>.mjs --out <dir> --preset phone|tablet|phone-land
                     # play a script in a real browser against the dev server (`--old`: without what an iPad that stopped at
                     # iPadOS 15 lacks; the game must open and work there, see tests/app/old_devices.test.ts); the two general ones:
                     #   screens-sweep  every screen, what is cut off, one picture each
                     #   shops-flow     Tito's and Castor's shops by tapping, then level 15 (ok/FAIL per step)
                     #   hide           Escondidas: a whole game with taps, and one left half-way (LEVEL=10)
                     #   maps           Mapas del tesoro: a whole map with a wrong hole, and one left half-way (LEVEL=9, WRONG=5)
                     #   race           Carrera de Planetitas: with --stub a whole race (WRONG=2); in 3D its start (FULL=1: to the end)
                     #   chimes         Cristales que cantan: a song, the echo and free play with --stub; in 3D by touching the crystals
                     #   bowling        Boliche de Cuarzo: whole games with --stub (BIG=1, LEVEL=9, WRONG=2); in 3D two turns
                     #   aguas          Puesto de Aguas Frescas: a whole game with a wrong glass and a wrong sum, the shop, a recipe (STAGE=grande, LEVEL=9, KINDS=1)
                     #   regalos        Regalos: a wish given, three touches, thanks, the Buzón, every way in (ONLY=give,open,home,doors; LONG=1: four players, longest names)
                     #   uvas           Las doce uvas: a whole first night, a second visit, the older one's round, the parent's task (ONLY=night,again,older,clock,leave,season,parent,longest)
                     #   foto-camara    the camera with a finger: friends come and pose, the light, the photo, frames, stickers, kept in the Álbum
                     #   fotos-album    the photos of the Álbum in the real IndexedDB: kept after a reload, 40 at most, deleted, the parents' file (with --stub --keep-save; ONLY=page|size, or camera in 3D; PHOTOS=<folder>)
                     #   hide-places    every hiding place from 6 units away, how much of the friend shows
                     #   story          El secreto del Faro: chapter 1, one step of each kind and the end (PART=chapter|kinds|end|away, or nadie: the ninth)
npm run site:dev     # the site as it runs online (Workers runtime, 127.0.0.1:8787); docs/DEPLOY.md
npm run site:check   # bundle the Worker and its settings as a deploy would; uploads nothing
```

Several agents work in this repo at once: only edit files you own, never reformat others'
files, never change `package.json`, `core/types.ts` or docs without the lead's say.
