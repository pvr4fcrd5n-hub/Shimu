# Shimu — UI brief (screens, HUD, flows)

Read with `docs/GAME_DESIGN.md` (rules, glossary: use the Spanish terms exactly),
`docs/CORE_API.md` (every action and selector), `src/ui/kit/README.md` (components and tokens).

## How the UI is wired

```
src/app/main.tsx        boot (lead)          src/app/bridge.ts   world ↔ rules ↔ UI (lead)
src/ui/app/uiState.ts   ScreenProps, UiApi   (contract)          src/app/debug.ts    window.__shimu (lead)
src/ui/app/screens.ts   defineScreen         (contract)
src/ui/app/context.ts   useApp and hooks     (contract)
src/ui/app/Root.tsx     frames, hosts        (shell)             src/ui/hud/*        HUD, moments, Lumi (shell)
src/ui/screens/*.tsx    one module per screen, auto-loaded; each calls defineScreen at top level
```

- A screen is a component `({ props, close })` registered with
  `defineScreen({ id, layout, world?, insets?, component })`. Ids and props are fixed in
  `ScreenProps` (`src/ui/app/uiState.ts`). Open another screen with `app.ui.open(id, props)`,
  go back with `close()`, back to the island with `app.ui.home()`.
- Layouts (the frame gives a box, the screen fills it, normally with a kit `<Panel title onClose>`):
  `full` whole viewport, opaque, world paused · `sheet` bottom 56% in portrait / 440 px right
  panel in landscape, world visible · `modal` centred card ≤ 560 px over a scrim · `bare` the
  screen draws itself over the live world (dialogue, wardrobe studio, creator, title).
- Read data with `useSave((save, env) => selector(save, env, pid), [pid])`; `useProfileId()` /
  `useProfile()` give the player. Change things only through `app.actions.*`, unwrapped with
  `app.ok(result)` (it shows the kind error toast and returns null on failure).
- Thumbnails: `useThumb({ kind: 'item', item })`, `{ kind: 'avatar', avatar, outfit, pose }`,
  `{ kind: 'npc', npc }` → PNG url rendered by the 3D engine (undefined while rendering: show
  the tile empty, never a spinner per tile).
- English words are read aloud with `app.say(word, 'en')`; Spanish with `app.say(text)`.
- Who reacts to what, so nothing is done twice:
  - **bridge**: turns world events into actions; opens the right screen when the kid uses a
    friend or a spot; plays the sound and the 3D celebration for game events; queues moments;
    sets the world mode and music from the top screen.
  - **shell**: toasts for the game events `reward` (with a `rewardBurst` toward the chip),
    `toast`, `quest_pending`, `letter`, `item_new`, `save_error`; the moment cards. The shell also
    decides where toasts sit (`toastSpot` in `app/Root.tsx`), so they never cover a button: above
    an open dialog or bottom sheet (its buttons are at its bottom edge), above a screen's footer,
    and under the header of a screen that marks it with `data-toast-under` (the lesson: its big
    button is at the bottom of a busy page). A letter that arrives during a lesson is announced
    when the lesson closes.
  - **screens**: the feedback of their own buttons (a bought item, an opened box…).
- Never import engine internals or `src/app` from the UI. Never edit contract files, core, data,
  kit or another screen's files; if a contract or the kit lacks something, say so in the report.

## Rules for every screen

- Spanish (Mexico), informal "tú", warm, short. A 7-year-old must understand every label.
  Never gendered ("¡Bien hecho!"). Glossary terms exactly (Perlas, Estrellas, Mochila, Ropa…).
- Works at 390×844 (phone portrait) and 1180×820 (tablet landscape) and anything between;
  safe areas; touch targets ≥ 52 px; reading text ≥ 17 px; no hover-only affordances.
- A phone held sideways is a size of its own (844×390, 667×375, 640×360): low and wide. Its rules
  go in one block per file, after the base rules, under
  `@media (max-height: 500px) and (min-aspect-ratio: 1/1)`: two columns instead of a tall stack,
  smaller pictures, every button on the screen or one scroll away, and over the island nothing
  in front of the player (who stands a little under the middle of the screen).
- Kit components and tokens only (tones, radii, shadows). One CSS file next to the screen,
  classes prefixed with the screen (`.s-shop__…`). No raw hex colours except in illustrations.
- Big item pictures, few words. Lists of things are grids of `ItemTile`s with thumbnails.
- Every state designed: empty ("Aún no tienes…" with what to do), not enough pearls (disabled
  price + gentle shake), locked, already done today, loading thumbs.
- Buttons give feedback at once (kit sounds are built in). Use `rewardBurst` toward the HUD chip
  when pearls/stars are earned inside a screen, `confetti` for big moments.
- No `alert/confirm/prompt`, no external links, no free text shown to another person except the
  parent's letters. Numbers with `formatNumber`.
- Respect `prefers-reduced-motion` (kit helpers).

## Checking your work

Start your own dev server (your port and cache dir are in your task). Useful URL:
`http://127.0.0.1:<port>/?fresh=1&debug=1&nosound=1&stub=1` (`stub=1` = no 3D, instant; drop it to
see the real island behind sheets). Drive it with `node tools/shot.mjs --url … --out … --preset
phone|tablet --eval "<js>"` where the js can use the debug API:

```js
__shimu.dev.newGame({ profiles: 2 });            // two players, intro skipped, first one active
__shimu.dev.give({ pearls: 500, stars: 20, xp: 300, boxes: ['small'], items: [{ item: 'f_apple', qty: 3 }] });
__shimu.actions.addRoutine('vacaciones');        // parent tasks → Tareas de hoy
__shimu.ui.open('quests', { tab: 'life' });      // any ScreenId
__shimu.dev.advanceDays(1); __shimu.dev.setTime(19.5);
```

Look at every screenshot you take. A screen is done when each state listed below was seen at
both sizes, the page logs no errors, and `npx tsc --noEmit` prints nothing.

Two scenarios check sizes for you (`node tools/play.mjs --port <port> --scenario … --out <dir>
--preset phone|tablet|… | --size 667x375`):

- `tools/scenarios/screens-sweep.mjs` (with `--stub`): opens every screen, saves a picture of each
  and lists the controls that are cut off with no way to scroll to them (CUT) and the boxes whose
  content is wider than they are (WIDE). `SWEEP_ONLY='<regex on picture names>'` runs a part.
- `tools/scenarios/island-hud.mjs` (with the 3D world): the island's own controls through the
  states of the next-step card, next to a friend and with an English word up; fails when a piece
  leaves the screen, stands in front of the player or has a button under 52 px. `HUD_SAFE=1` adds
  the notch and home bar of a phone held sideways.

## Screens

### Shell: `src/ui/app/Root.tsx`, `src/ui/hud/*`, screens `Title`, `Creator`, `Menu`, `Settings`

- **Root**: frames with enter/exit motion, scrim taps close modals, Android back / Escape closes
  the top screen, the travel curtain (soft clouds closing and opening with the text), hosts.
- **HUD** (only while no screen is open) on the kit `HudLayer`:
  - top-left: the avatar (`AvatarFrame` with a bust thumbnail) with the `LevelChip` → opens `menu`.
  - top-right: `Chip`s Perlas and Estrellas (`fxTarget` 'pearl' / 'star'), the Racha chip from 2
    days on; a round mail button with its count only when there is unread mail.
  - top-left, under the avatar: Mi mascota, the potion working now, and the notebook of El secreto del Faro (seven
    dots, the colours home, and an eighth when Ultravioleta is found; it sparkles when a chapter can be opened or a
    scene waits; a ribbon with what to do now).
  - next-step card (from `hud(save, env, pid).next`): one line + one big button. `daily_gift` →
    "¡Tu regalo del día!" opens `quests`; `day_complete` → "¡Día completo!" claims it; `quest`
    (life) → the task title with **¡Ya lo hice!** (completes it right there); `quest` (island) →
    title + progress; `boxes` → "Tienes N cajas" opens `box`; `claim` → opens the screen that
    claims it; `done` → a small "¡Todo listo por hoy!" pill.
    `story` → El secreto del Faro, after today's tasks and before the Aventuras ("¡Vamos!", or "Abrir" the notebook). Lumi (below) sits on this card.
  - dock: Mi día (`quests`, badge), Mochila (`bag`), Ropa (`wardrobe`), Álbum (`album`),
    Amigos (`friends`).
  - layout (`kit/hud.css`): phones upright stack the card over the dock; tablets centre both
    with the action button beside the dock; a phone held sideways gets one low bar (the dock at
    the left, the card at the right, compact: no step picture under 760 px wide, the note and the
    prizes on one line) with the action button above its right end, the wallet in one row, and
    the first hint and the word bubble up under the top row. Under 600 px wide, sideways, the card
    is left out (the dock keeps the bar; the next step is in "Mi día").
  - action button (lower right) when `ui.near` is set: verb by target (friend "Hablar", tablón
    "Ver misiones", tienda "Entrar", árbol "Sacudir", huerto "Cuidar", buzón "Abrir", globo
    "Volar", faro "Ver el faro", casita "Entrar", piñata "¡Pegarle!", default "Ver") with the
    target's label; tap → `app.world.useNearest()`.
  - the floating joystick drawn from `ui.stick` (soft ring + thumb), the **word bubble** from
    `ui.word` (English word big, Spanish small, speaker button repeats it, hides after 3.5 s),
    first-run hint "Arrastra para caminar · toca para ir" until the player moves once
    (`markTipSeen`).
- **Lumi**: the guide, a soft rounded five-point star, lemon yellow, dot eyes, small smile,
  pink cheeks, gentle bob; an SVG component with a few moods (happy, cheer, sleepy). Original
  design, no resemblance to existing mascots.
- **Moments** (`ui.moments[0]`, one at a time, big and joyful, confetti, "¡Genial!" button →
  `ui.nextMoment()`): `level_up` (new level, the box and pearls it paid), `day_complete`,
  `island_unlocked` (island name and tagline, "¡Volar ahora!" opens `map`), `collection_complete`,
  `friend_level` (friend thumbnail, hearts), `streak` milestone, `team_goal`.
  `story_chapter` (the rainbow with its new band and who came home; at the end of the story, everybody and "Fin"). A moment waits for
  a calm screen (`hud/Moments.tsx`): never over the Zona de papás, the title, the creator, a lesson
  or a chat with a friend (a new heart shows when they say goodbye), and a little later over a
  screen that celebrates the same reward itself (`ownsRewards`).
- **Title** (`bare`, world `cinematic`: the live island turns slowly behind): the Shimu logo
  (drawn in type, DynaPuff, with Lumi), "¿Quién juega hoy?", a card per profile (thumbnail,
  name, level) → `selectProfile` then `ui.home()`; "Nuevo jugador" (while the family has room,
  see `CONFIG`) → `creator`; a small "Zona de papás" button → `parent`.
- **Creator** (`bare`, world `creator`: the preview avatar stands in the 3D studio, call
  `app.world.setPreview(avatar)` on every change): pick the species (8, with thumbnails), fur /
  belly / accent colours from friendly swatches, eyes; then the name (max 12 letters) and
  "¡Listo!". With `props.profile` it edits that profile's look (`relookProfile`). Declare
  `insets` so the avatar is framed above (portrait) or left of (landscape) the panel.
- **Menu** (`modal`): Cambiar de jugador, Ajustes, Zona de papás. **Settings** (`modal`): sound
  and music sliders, read-aloud toggle, quality, reduced motion (`updateSettings`).

### Mi día: screens `Quests`, `Lighthouse`, `Map`, `Friends`, `Premios`

- **Quests** `quests` (`full`): header "Mi día" with the day ring (`dayProgress`) and the racha.
  The Regalo del día card on top until claimed (`dailyGift`: the 7-step strip, today's preview →
  `claimDailyGift`). Tabs: **Tareas de hoy** (`questLog().life`, grouped Mañana / Tarde / Noche,
  `QuestCard` with ¡Ya lo hice! and Hoy no with the passes left; pending shows "Esperando a
  papás"), **Aventuras** (`questLog().island`, progress bars, a hint of where to go),
  **Estudio** only when there are study quests. When the day is ready the ¡Día completo! banner
  claims it (`claimDayComplete`). No tasks yet → a kind empty state that sends to Zona de papás; no
  home tasks but study quests → "Hoy no hay tareas de casa" with "Ir a Estudio". On phones the first tab reads
  "Tareas" and the three tabs (with counts) fit 390 px without scrolling sideways. Zona de papás has 8 tabs,
  so its phone row scrolls and fades at the edge where more tabs wait. Día completo needs the study quests too.
  - **Mis metas** (only when `ownTasks(...).allowed`, i.e. play style 'grande'; a 'peque' sees nothing
    of it): inside Tareas de hoy, after the open parent tasks, its own group with the player's goals
    as quest cards (the quests with `self: true`): to do (¡Ya lo hice! and **Quitar**, which asks first
    and says a daily goal will not come back tomorrow), waiting (Esperando a papás, no deadline),
    done. No "Hoy no" on them. A carried goal still waiting from an older day says "De otro día".
    The tile **Agregar una meta** closes the group: it opens a sheet (`quests/OwnGoals.tsx`) with 8
    picture ideas (`quests/goalIdeas.ts`) + "Escribir la mía" (text capped at `taskTitleMax`, a
    picture), then Cuándo (solo hoy / todos los días), A qué hora, Qué tan grande, the prize, one line
    on what happens next ("Tus papás la verán…" or "…llega al momento", from `needsApproval`) and
    ¡Listo! (`addOwnTask`). The prize chips sit in the goal's card at the top and the "what happens next"
    line sits in the footer above ¡Listo!, so neither needs scrolling (tablet dialog included). A written
    goal that is already on the list ("leer 📚" vs "Leer 📚", spaces ignored) is refused with "Ya tienes
    esa meta" (Siguiente disabled, Enter too). At the limit (`canAdd` false) the tile is locked and says why
    (6 active / 3 added today; removing does not give the day's slot back). Ideas already on the list
    are marked "Ya la tienes". A goal whose player turned 'peque' later shows as a normal task.
- **Lighthouse** `lighthouse` (`sheet`): the family's stars together (never per child), the
  light level, the milestone track, "Reclamar" on reached ones (`claimTeamMilestone`).
- **Map** `map` (`full`): the islands as big cards (`islandList`): open → "Volar"
  (`actions.travel(id)` then `ui.home()`), current → "Estás aquí", locked → stars missing with a
  progress bar, `soon` → "Próximamente", out of season → when it returns.
- **Friends** `friends` (`full`): every friend (`friendList`) with thumbnail, role, hearts, what
  they love once known; unmet friends as a "?" card saying where to find them.
- **Premios** `premios` (`full`): real-life coupons the parents offer (`premios`): buy with
  pearls (`buyCoupon`, confirm first), "Mis premios" waiting to be delivered.

### Things: screens `Wardrobe`, `Bag`, `Box`, `Album`

- **Wardrobe** `wardrobe` (`bare`, world `wardrobe`: the player stands in the 3D studio and
  changes clothes live; dragging the canvas turns them): slot tabs (cabeza, cara, cuello, cuerpo,
  espalda, mano, pies), the pieces owned for the slot (`wardrobe`), tap = `equip` / tap again =
  `unequip`, "Nuevo" marks cleared with `markSeen`, saved looks (`saveOutfit`, `wearOutfit`,
  `deleteOutfit`). Declare `insets`.
- **Bag** `bag` (`full`): tabs Hallazgos, Semillas, Cajas, Otros (`inventory`, `boxList`); tap an
  item for its card (picture, name, English word with speaker, rarity, how many, what it is
  for); boxes open in `box`.
- **Box** `box` (`modal`): the gift box bounces, three taps open it (`openBox`), the pieces fly
  out one by one with their rarity, pearls go to the chip; "Ponérmelo" (`equip`), "Abrir otra".
- **Album** `album` (`full`): tabs Hallazgos (`album`: by kind, found ones with picture, Spanish
  and English name and a speaker button, missing ones as silhouettes), Colecciones
  (`collections`, claim with `claimCollection`), Estampas (stickers).

### Mi casita: screen `Room` (+ `src/ui/screens/room/*`), wired by `src/app/bridge.ts`

- **The lots** (bridge): lot i of Isla Shimu (spots and props `home`, `home_twin`, `home_3`,
  `home_4`) belongs to the i-th player (`houses()`): roof = the owner's colour, label "Mi casita" /
  "Casita de <name>"; an empty lot hides its casita and its `<lot>_*` garden props and its spot is
  off (walkable). A sibling's ¡Día completo! puts the rosette marker (`party`) over their casita. A name longer than
  14 characters with "Casita de" is shown alone over the door (`lotLabel`).
- **Going in** (bridge): using a casita spot closes the cloud curtain ("Entrando a tu casita…" /
  "Visitando a Sol…"), opens `room` (`{}` mine, `{ owner }` a sibling's), lifts the curtain once the
  room is on screen. Leaving ("Salir") does the same the other way and the player stands at the
  door again. While a `room` screen is in the stack the bridge keeps `world.setRoom` in step with
  the save (owner, guest on a visit, `edit` = `ui.room.edit`, never on a visit); with `room` on top
  the world mode is `room`, the insets are `ui.room.insets` and fingers reach the room; a screen
  opened over it (Ropa) takes the world and gives it back. `roomPlace` → `placeFurniture` /
  `moveFurniture` (sound `land`; refused → the rule's text in a toast and the piece glides back);
  `roomSelect` → `ui.room.selected`. A visit calls `visitSibling` once (first of the day: a kind
  toast). No island logic (finds, trees, position saving) runs while a room is open.
- **Room** `room` (`bare`, world `room`), over the live 3D room. The screen measures its own
  controls (`data-inset="top" | "bottom" | "dock"`) and writes `ui.room.insets` and `ui.room.edit`.
  - My room: "Salir", "Mi casita", big **Decorar** (badge = new furniture) and **Ropa** (opens
    `wardrobe` over the room). Tapping a piece: its word bubble (the screen draws the HUD's
    `WordBubble`, the HUD is hidden while a screen is open).
  - **Decorar**: "¡Listo!", the counter `count/max`, "Guardar todo" (broom, with a confirm). The
    tray: phones upright a bottom strip (tabs + one sideways row of tiles), landscape ≥ 540 px a
    side panel with a grid (340 px, at most 47% of the width, so a phone held sideways keeps half
    the screen for the room). Tabs Muebles, Tapetes, Adornos, Pared, Estilo. A tile: thumbnail,
    "×N" free copies, "Nuevo" dot, "En tu cuarto" (dimmed; a tap picks that piece in the room).
    A tile with a free copy → `world.roomAdd` (the piece pops in selected); no place → a kind toast.
    With a piece picked: a bar with its name, **Girar** (`roomRotate`; hidden for wall pieces) and
    **Guardar** (`storeFurniture`) — in the sky above the room on phones, at the bottom of the free
    area on tablets. Estilo: Papel tapiz and Piso (plain one first, the current one marked; a tap =
    `setRoomStyle`) and a card with the size and what Castor can do (`room().expansion`). First-time
    hint "Toca un mueble y arrástralo con tu dedo" until the first drag (tip `room_drag`). "Nuevo"
    marks clear when the kid leaves a tab or finishes.
  - A visit (`props.owner`): "Salir", "Casita de <name>", the **Su avance** card (`visitCard`):
    portrait, name, Nivel, Estrellas, Racha, ¡Día completo!, a grid (Álbum, Colecciones, Corazones,
    Islas, Ropa, Muebles, Días completos) and **Mandar un Cariñito** (a sheet with the messages, one
    tap sends; then "¡Cariñito enviado!"). Phones: a bottom card that folds to a small tab; tablets:
    a side card. Tapping the sibling in the room (`roomTap`) unfolds it.
  - The back key / Android back (the screen listens first, in capture): ¡Listo! while decorating,
    else "Salir" with the cloud curtain; overlays, dialogs and the celebration card keep their own back.
  - The view (engine): a two-finger pinch zooms 1x to 2.6x, one finger on empty floor moves the view
    when zoomed, a double tap on empty floor zooms in and out (two taps within 420 ms), the wheel
    zooms, a carried piece at the edge of the free area slides the view. It resets when the room
    is closed.
  - Works with `?stub=1` (no 3D): tray, Girar, Guardar, Estilo, the visit card.
  - Regression scenarios: `tools/scenarios/casita-own.mjs` (needs `--keep-save`), `casita-visit.mjs`,
    `casita-full.mjs`, `casita-stub.mjs`, `casita-zoom.mjs` (the view), and the QA passes
    `casita-qa.mjs` (no-op sequences, double taps, audit of small/clipped/covered controls),
    `casita-qa2.mjs` (back key, midnight inside, leaving mid-drag, a 12-letter name; `--keep-save`),
    `casita-qa3.mjs` (one player, four players, empty tray). Helpers in `casita-lib.mjs`.

### Friends and shops: screens `Talk`, `Visitor`, `Shop`, `Boutique`, `Mail`, `Garden`, `Fiesta`

- **Talk** `talk` (`bare`, world `dialogue`: the camera frames both): on open
  `actions.talk(npc)` gives the lines; show them in the kit `SpeechBubble` (tap to continue).
  Then choices: Regalar (pick from the Mochila → `giveGift`, the friend's reaction line, hearts
  fly when loved), the friend's service (Tito → `shop`, Brisa → `map`, Mimi → `mail`, Nana Coco
  → `premios`), Saludar (`app.world.emote('wave')` + `actions.emoteNear(npc)`), Adiós. Hearts and
  name on top (`friendInfo`).
- **Visitor** `visitor` (`modal`): the twin: send today's Cariñito (`carinito`, `sendCarinito`).
- **Shop** `shop` (`full`): Tiendita de Tito: Comprar (`tiendita`), Vender (`sellable`, one or
  "Vender todo" with `sellMany` after a confirm that shows the total).
- **Boutique** `boutique` (`full`): today's pieces (`boutique`), rarity, price, owned mark, buy
  (`buy`) then offer "Ponérmelo". Tabs Hoy, Catálogo (hearts, `wish`) and Pintar.
- **Dye** `dye` (`bare`, world creator): Taller de color, the piece worn live (`setPreview`), `dye`.
- **Mail** `mail` (`full`): letters newest first (`mailbox`), read (`readLetter`), take the gift
  (`claimLetter`), delete; the Cariñito for the twin.
- **Garden** `garden` (`sheet`): this plot (`garden(save, env, pid, [plot])`): empty → pick a
  seed (`plantSeed`) or "Compra semillas con Tito"; growing → stage and Regar (`waterPlot`) or
  "Ya la regaste hoy"; ripe → Cosechar (`harvestPlot`).
- **Fiesta** `pinata`, `rosca` (`modal`): the piñata (`fiesta`: once a day, `hitPinata`, the
  hits so far and the next gift) and the little table that says when the Rosca de
  Reyes comes (from Jan 5 on its place is taken by the game `reyes`).

### Zona de papás: screen `Parent` (+ `src/ui/screens/parent/*`)

For the adult, same kit, calmer and denser, still touch-first. `full` layout.
- Gate: `PinPad` (`checkPin`); no PIN yet → create one (`setPin`) and a 3-step welcome (what the
  game is, add the "Vacaciones" routine in one tap with `addRoutine`, done → `completeSetup`);
  forgot → the multiplication challenge (`pinChallenge`, `resetPin`; on a device in a family cloud
  the family code, `resetPinWithCode`), then the new PIN replaces the old one in one step
  (docs/FAMILY_CLOUD.md §7).
- Inicio: a card per child (`parentOverview`): today's progress, racha, pending approvals,
  stars this week; quick buttons Aprobar todo, Nueva tarea, Carta.
- Tareas: list (`taskList`) with pause / edit / delete; the editor (title, icon picker,
  category, effort 1–3 with its reward shown, who, schedule once / daily / weekdays, time of
  day, needs approval); routines and suggestions in one tap (`addRoutine`, `addSuggestion`).
- Aprobar: pending quests (`approvals`) → approve / "Aún no" (`approveQuest`), `approveAll`.
- Premios: coupons (`addCoupon`, `updateCoupon`, `deleteCoupon`), bought ones to deliver
  (`premiosToDeliver`, `deliverCoupon`).
- Cartas y estrellas: write a letter with an optional gift (`sendLetter`), bonus stars with a
  note (`grantBonusStars`, shows what is left today).
- Estudio (`parent/StudyPage.tsx`, words in `parent/studyText.ts`): one player at a time (a
  «¿De quién es el plan?» picker when there are several; the active player first). **Lecciones de
  <name>**: steppers "Lecciones por día" and "Preguntas por lección" within `studyPlanInfo(...).limits`,
  saved at once with `setStudyPlan` (errors: `errorText(code, 'setStudyPlan')`); one line on what 0
  means and how long a lesson takes; "Hoy: N lecciones en «Mi día»" from `studyToday` (and why fewer
  when new topics are still opening); over the family cap (`maxStudyQuestsPerDay`) a honey note with
  "Permitir N lecciones" (`setOptions`, for everyone). **Materias**: a `Toggle` per pack of
  `app.learning.lib.packs()` (title, subject and grade in words, never an id; the ones for the
  player's play style first, the others under "Para grandes (10 o más)" / "Para peques (7 a 9)");
  on = `'all'`, off = `[]`; the last one on stays on while lessons per day > 0 (it says "Es la única
  materia encendida" and a tap explains). A player on another device: a note that the change travels.
  **Cómo va <name>**: `app.learning.parentReport(profile, day, dayStartHour)` → per started subject a
  card (level in words: "Recién empieza", "Va aprendiendo", "Ya casi lo sabe", "Lo sabe muy bien",
  a bar, "Practicó: …", "Hoy toca repasar / Seguir practicando / Lo nuevo que sigue: …"), the week's
  lessons and minutes, subjects not started yet, "Para repasar juntos" (up to 3 missed questions);
  nothing studied yet → a sky note. Phone: one column; tablet: switches and cards in two columns.
  Scenario: `tools/scenarios/parent-study.mjs` (real taps; 0 and back to 2 lessons, a subject off
  and on, the report before and after a lesson, the cap, another player).
- Opciones: `setOptions` (approval default, passes per day, day start hour, quiet hours).
- Jugadores: rename, new look (opens `creator` with the profile), delete with a typed confirm, and
  **Estilo de juego** per player: "Peque (7 a 9)" / "Grande (10 o más)" with one line on what changes
  (`setProfileStage`; a toast says the Mis metas part appears, or that the goals stay in Tareas).
- Mis metas in the parent area: Opciones has the switch `selfTasksNeedApproval` (explained in one line,
  it also updates the goals that already exist). Tareas shows the players' own goals in their own
  lilac group **Metas propias** (the player's name, "Meta propia"; read-only, only delete) and never
  mixes them into the parents' groups or counts. Aprobar marks them "Meta propia" and says they wait
  until a parent answers (no auto-approval, unlike the other tasks after `approvalAutoDays`).
  Rutinas e ideas asks **¿Para quién?** (Todos or a name) before adding; the routine `mayor`
  ("Hermana o hermano mayor") goes first and is offered "Agregar para <name>" when someone plays in
  'grande' style.
- Respaldo: show the backup code (`exportCode`) with a copy button, restore from a code
  (`importCode`), erase everything (`resetGame`, double confirm). The save status when it is
  `memory` or `recovered` (`app.game.status`).

### Estudio: screen `Lesson` (+ `src/ui/screens/lesson/*`), `quests/StudyList.tsx`, Talk "Estudiar"

"El cuaderno de la isla": a calm `full` page (`ownsRewards`), cream paper with a dot grid, a top band
in the subject's tone (mate sky, espanol coral, ingles lilac, ciencias leaf, else honey). It drives
the learning engine exactly as docs/LEARNING.md §12 says and never checks an answer itself.
- **Open** `lesson` with `{ quest }` (one of today's study quests: `studyToday` card; its `key` is
  the draft key) or `{ practice: { packId, skills, mode, questions } }` (draft key
  `practice:<packId>`, resumed only for the same skills). A quest that is gone (re-planned, another
  day) or already done shows a kind page instead. Packs still loading: a spinner until they arrive.
- **Drafts**: `app.drafts.saveDraft` in the same tick as every `answer()` (+ `recordStudyAnswer`),
  `next()` and `markTaught`; on open `restoreRun(plan, snapshot, now, { learning })`; the teacher's
  bubble then says "Seguimos donde te quedaste" (never a toast: it would cover the button). The
  draft is cleared when the lesson ends.
- **Top bar**: X (asks "¿Salir de la lección? Guardamos tu avance para después."; Escape and Android
  back do the same), the pips (a book per teach card, a dot per item, a star for right at the first
  try without a hint; never back), the lightbulb when `hintAvailable` (`useHint()` shows in the
  bubble; that answer is not a star).
- **The teacher** (`useThumb` npc portrait) with a bubble that holds the prompt (peque bigger);
  speaker reads `speakOf(...)` in the right languages; peque prompts and `autoSay` stimuli are read
  when shown if the voice setting is on. Stimulus visuals are inline SVG
  (`lesson/visuals/*`: emoji, text, clock, fraction, dots, numberline, icon).
- **Readings**: the first question of a passage group shows the book page ("Lee con calma", "Ya lo
  leí"); then "Ver la lectura" opens it in a sheet; on wide landscape it stays in the left column.
- **Widgets** (`lesson/widgets/*`, one per presentation type; the engine's `mcqAnswer`,
  `matchAnswer`, `sortAnswer`, `orderAnswer`, `spellAnswer`, `fillAnswer`, `memoryMatch` convert):
  every one has an undo by tapping again (selected option, a pair, a tile in the row or a slot, an
  item in a basket, the erase key); the number pad is the game's own (never the device keyboard);
  typing fields only where the presentation says (grande). A `number` question with a `column`
  picture is answered in the picture's own boxes (`lesson/columnEntry.ts` shares the digits between
  the picture and the pad through the question key): one digit per box from the units leftwards,
  tap a box to fix it, erase steps back; after a miss the picture shows the solved work and the pad
  hides on upright screens so the whole operation stays in view. After a revealed answer the widget shows
  the right answer itself (pool hidden, tiles in place, right option glowing).
- **Feedback** slides up: right = mint + cheer + confetti; wrong = peach "Casi…", the right answer
  (a line for mcq/tf/fill/spell/number; match/sort/order show it in the widget), `feedback` /
  `explain`, "La vemos otra vez al ratito." when it comes back. Exam: a neutral "¡Anotado!".
  The big button ignores a second tap within 650 ms (a double tap never skips the feedback).
- **End**: `summarize` → `finishStudy` once (a re-planned quest pays as practice) → summary: stars,
  "N de M a la primera", the grade for exams when `showGradeToChild`, rewards flying to counters,
  the teacher's closing line (three kind tones), "Para repasar" from `run.missed()`, "¡Listo!".
- **Layout**: phone portrait one column with the button fixed above the safe area; wide screens
  (min-width 700 px, landscape; and phones held sideways from 560 px wide) two columns: teacher,
  prompt, stimulus or reading | widget and button. Phones held sideways: number pad in two rows of
  six, feedback one row, the answer column stays in view while the prompt scrolls, and under
  760 px wide the teacher's picture is left out. Tablets, lying
  down (min-width 900 px and min-height 640 px) or standing up (min-width 700 px and min-height
  900 px): the lesson root gets the class `is-roomy` (`useRoomy()` in `lesson/visuals`, the block
  "tablets: a size up" in `Lesson.css`) and words, tiles, cards, keys, pictures, the teacher and
  the big button all grow one size; the number pad, match cards and memory board follow the page
  height so they never need scrolling. A tablet standing up keeps one column, 720 px wide and
  centred in the page's height; with a number question the picture shrinks so the four rows of
  keys stay above the button. Check with `tools/play.mjs --preset tablet | tablet-small |
  tablet-port` and the scenario `lesson-widgets`.
- **Mi día → Estudio** (`quests/StudyList.tsx`): a card per study quest (subject icon and tone,
  "Con <maestro> · N preguntas", rewards; "Empezar", or "Seguir" when a draft exists; "Examen"
  tag); done cards show their stars instead of the stamp; when all are done a "Práctica extra"
  card (says whether it still pays today) opens a practice of today's skills; no lessons → "Hoy no
  hay lecciones. ¡A jugar!".
- **Talk**: a teacher with an open study quest of the active player adds an inviting line and the
  first choice "Estudiar: <title>" (`ui.replace('lesson', { quest })`). The bridge puts the 'study'
  marker over that teacher.
- Scenarios (real taps): `tools/scenarios/lesson-smoke.mjs` (one pack, env PACK/WHO/N/WRONG/MODE),
  `lesson-flow.mjs` (Talk → lesson → leave → reload → resume → double taps → paid once; needs
  `--keep-save`), `lesson-widgets.mjs` (every widget with undo, hint, exam), `lesson-columns.mjs` (sums and
  subtractions in columns answered in the boxes of the picture, a miss with the solved work, series), `lesson-long.mjs`
  (12-letter name, longest prompt and option per pack), `lesson-studylist.mjs` (Mi día; `--keep-save`).
