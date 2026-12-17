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
    `toast`, `quest_pending`, `letter`, `item_new`, `save_error`; the moment cards.
  - **screens**: the feedback of their own buttons (a bought item, an opened box…).
- Never import engine internals or `src/app` from the UI. Never edit contract files, core, data,
  kit or another screen's files; if a contract or the kit lacks something, say so in the report.

## Rules for every screen

- Spanish (Mexico), informal "tú", warm, short. A 7-year-old must understand every label.
  Never gendered ("¡Bien hecho!"). Glossary terms exactly (Perlas, Estrellas, Mochila, Ropa…).
- Works at 390×844 (phone portrait) and 1180×820 (tablet landscape) and anything between;
  safe areas; touch targets ≥ 52 px; reading text ≥ 17 px; no hover-only affordances.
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

## Screens

### Shell: `src/ui/app/Root.tsx`, `src/ui/hud/*`, screens `Title`, `Creator`, `Menu`, `Settings`

- **Root**: frames with enter/exit motion, scrim taps close modals, Android back / Escape closes
  the top screen, the travel curtain (soft clouds closing and opening with the text), hosts.
- **HUD** (only while no screen is open) on the kit `HudLayer`:
  - top-left: the avatar (`AvatarFrame` with a bust thumbnail) with the `LevelChip` → opens `menu`.
  - top-right: `Chip`s Perlas and Estrellas (`fxTarget` 'pearl' / 'star'), the Racha chip from 2
    days on; a round mail button with its count only when there is unread mail.
  - next-step card (from `hud(save, env, pid).next`): one line + one big button. `daily_gift` →
    "¡Tu regalo del día!" opens `quests`; `day_complete` → "¡Día completo!" claims it; `quest`
    (life) → the task title with **¡Ya lo hice!** (completes it right there); `quest` (island) →
    title + progress; `boxes` → "Tienes N cajas" opens `box`; `claim` → opens the screen that
    claims it; `done` → a small "¡Todo listo por hoy!" pill. Lumi (below) sits on this card.
  - dock: Mi día (`quests`, badge), Mochila (`bag`), Ropa (`wardrobe`), Álbum (`album`),
    Amigos (`friends`).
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
  claims it (`claimDayComplete`). No tasks yet → a kind empty state that sends to Zona de papás.
- **Lighthouse** `lighthouse` (`sheet`): the family's stars together (never per child), the
  light level, the milestone track, "Reclamar" on reached ones (`claimTeamMilestone`).
- **Map** `map` (`full`): the islands as big cards (`islandList`): open → "Volar"
  (`actions.travel(id)` then `ui.home()`), current → "Estás aquí", locked → stars missing with a
  progress bar, `soon` → "Próximamente", out of season → when it returns.
- **Friends** `friends` (`full`): every friend (`friendList`) with thumbnail, role, hearts, what
  they love once known; unmet friends as a "?" card saying where to find them.
- **Premios** `premios` (`full`): real-life coupons the parents offer (`premios`): buy with
  pearls (`buyCoupon`, confirm first), "Mis premios" waiting to be delivered.

### Things: screens `Wardrobe`, `Bag`, `Box`, `Album`, `Home`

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
- **Home** `home` (`modal`): "Mi casita": Ropa, looks guardados; decorating says "Próximamente".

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
  (`buy`) then offer "Ponérmelo".
- **Mail** `mail` (`full`): letters newest first (`mailbox`), read (`readLetter`), take the gift
  (`claimLetter`), delete; the Cariñito for the twin.
- **Garden** `garden` (`sheet`): this plot (`garden(save, env, pid, [plot])`): empty → pick a
  seed (`plantSeed`) or "Compra semillas con Tito"; growing → stage and Regar (`waterPlot`) or
  "Ya la regaste hoy"; ripe → Cosechar (`harvestPlot`).
- **Fiesta** `pinata`, `rosca` (`modal`): the piñata (`fiesta`: once a day, `hitPinata`, the
  hits so far and the next gift) and the Rosca de Reyes (`cutRosca`, Jan 5–6).

### Zona de papás: screen `Parent` (+ `src/ui/screens/parent/*`)

For the adult, same kit, calmer and denser, still touch-first. `full` layout.
- Gate: `PinPad` (`checkPin`); no PIN yet → create one (`setPin`) and a 3-step welcome (what the
  game is, add the "Vacaciones" routine in one tap with `addRoutine`, done → `completeSetup`);
  forgot → the multiplication challenge (`pinChallenge`, `resetPin`).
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
- Opciones: `setOptions` (approval default, passes per day, day start hour, quiet hours).
- Jugadores: rename, new look (opens `creator` with the profile), delete with a typed confirm.
- Respaldo: show the backup code (`exportCode`) with a copy button, restore from a code
  (`importCode`), erase everything (`resetGame`, double confirm). The save status when it is
  `memory` or `recovered` (`app.game.status`).
