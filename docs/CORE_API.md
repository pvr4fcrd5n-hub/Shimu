# Shimu — Core API (actions and selectors)

Reference for UI and app code. The façade is `createGame` in `src/core/game.ts`; screens reach it
through `useApp()` (`app.actions`, `app.game`) and read derived data with `useSave(selector)`.
Every action returns a `Result` (`{ ok: true, value } | { ok: false, error }`) and never throws:
unwrap with `app.ok(result)`, which shows the kind Spanish message on failure.

## Game object
```ts
createGame(opts: { storage: StorageLike|null; data: Catalogs; clock?: Clock; seed?: number|string;
  learning?: LearningApi; scheduler?: Scheduler|null; strict?: boolean }): Game

Game = { store: Store<SaveFile>; bus: Bus; status: 'new'|'loaded'|'recovered'|'memory'; clock: Clock;
  data: Catalogs; actions: GameActions; env(): SelectorEnv; flush(): void; dispose(): void }
```

**Exports:**
- `Clock = { now(): Ms }`
- `systemClock`: the only `Date.now()` in core. A test enforces this.
- `createManualClock(start)` returns `{ now, set, advance }`, for the debug `setTime` and `advanceDays`.
- `Scheduler = { set(fn, ms), clear(h) }`
- `SpawnRef = { id; items; chance? }`. An island's `FindSpawn` fits it as is.

**How every action works:**
- It builds the Ctx: `now` from the clock, `day = gameDay(save, now)`, and an rng seeded from `(seed, deviceId, updatedAt, now, actionName)`.
- It runs the core function inside one immer update and commits.
- After the commit it emits the collected events on the bus.
- `updatedAt` becomes a strictly increasing logical clock: `max(now, prev+1)`. That gives every change a fresh seed, so a game reloaded from storage continues exactly the same (tested).

**Save version:** `SAVE_VERSION` 2. v1 → v2 adds `Profile.stage` ('peque'), `RoomState.size` (the starting size) and `FamilyOptions.selfTasksNeedApproval` (true); old saves load with all their progress.

**Saving:**
- Small changes are saved after a 1.5 s debounce.
- The save is written at once after an important event (`quest_done`, `quest_pending`, `day_complete`, `level_up`, `box_opened`, `island_unlocked`, `team_goal`, `collection_complete`, `friend_level`, `letter`, `streak`) and after every parent or profile action. Every Mi casita action (`placeFurniture` … `expandRoom`) is also saved at once (`room_expanded` is an important event).
- The app must call `flush()` on `visibilitychange` and `pagehide`.
- A failed write emits one `save_error` until a write succeeds again.

**Days and errors:**
- `gameDay` never goes earlier than a day a profile already reached. If the clock moves backwards, the game stays on the latest day: nothing is rebuilt and nothing pays twice.
- Actions never throw: a logic error is logged and returns `{ok:false, error:'invalid'}`. `strict: true` rethrows (tests use it).
- `createGame` runs `tick()` once at boot.

## `game.actions`
Actions without a profile id act on the active profile and roll its day first. Errors come back as a `Result`.

**R** below means the reward cascade any payout can add: `reward` (except silent grants), `level_up`, `island_unlocked` plus a `letter` from Capitán Brisa, `toast` ("¡El Faro de Estrellas brilla más!…"), `item_new`, `collection_complete`, `friend_level` (with its reward, and at heart level 1 a `letter`). Any write can also emit `save_error`.

**Loop**
| Action | What it does | Events |
| --- | --- | --- |
| `tick(): Result<{rolled: ProfileId[]}>` | Rolls every profile to today. Cheap; call on launch, on resume and every minute. | `new_day`; `toast` "¡Un Comodín cuidó tu racha!"; `quest_done` + R for auto-approved quests (waiting parent-made quests only: a quest with `self: true`, from Mis metas, never auto-approves) |
| `playTick(seconds): Result<{minutesToday}>` | Play time; at most 120 s per call. | none |

**Profiles**
| Action | What it does | Events |
| --- | --- | --- |
| `createProfile({name, avatar, stage?}): Result<ProfileId>` | The first profile becomes active; its day is built. `stage` = play style `'peque'` (default) or `'grande'`; anything else fails `invalid`. | `new_day` |
| `selectProfile(pid \| null): Result` | `null` goes back to the profile picker. | `new_day` (if rolled) |
| `renameProfile(pid, name)`, `relookProfile(pid, avatar)`, `deleteProfile(pid): Result` | Parent tools. `deleteProfile` also deletes that player's own goals (Mis metas) and the other players' daily Cariñito/visit marks for them. | none |
| `setProfileStage(pid, stage): Result` | Parent: play style `'peque'` \| `'grande'`. Clears the player's own read-aloud choice, so the new style's default applies. Their goals stay (parents manage them in Tareas). | none |
| `setReadAloud(on: boolean): Result` | The active player's own read-aloud choice, stored per player in `world.flags.readAloud`. The device `voice` setting still rules (see `readAloud`). | none |
| `setBeat(beat)`, `setFlag(key, value \| null): Result` | `setBeat('intro')` also sets `introDone`; reserved game flags are refused. | none |

**Mi día**
| Action | What it does | Events |
| --- | --- | --- |
| `completeQuest(questId): Result<{status, dayCompleteReady}>` | ¡Ya lo hice! | `quest_done` + R, or `quest_pending`; `streak` (milestones add R) |
| `passQuest(questId): Result` | Hoy no. | none |
| `claimDayComplete(): Result<Reward>` | ¡Día completo! | `day_complete` + R |
| `claimDailyGift(): Result<Reward>` | Regalo del día. | `reward` (daily_gift) + R |
| `addOwnTask({title, effort, repeat, icon?, note?, timeOfDay?, category?}): Result<TaskDef>` | **Mis metas**, `'grande'` players only (else `not_allowed`). `effort` 1–3 and `repeat` `'today'` ("solo hoy") \| `'daily'` ("todos los días"), else `invalid`. Makes a `TaskDef` with `source: 'self'`, `assignees: [me]`, `needsApproval` = `family.options.selfTasksNeedApproval`, `category` `'otro'` unless given, `schedule` once(today) or daily; today's list gains its quest at once. `limit_reached` at 6 active goals (paused and run-out "solo hoy" goals do not count) or 3 added today (removing one does not give it back). Run-out "solo hoy" goals of this player are tidied away when a new one is added. | `new_day` (possible) |
| `removeOwnTask(taskId): Result` | Mis metas: only my own `'self'` goals, only `'grande'` (`not_allowed` otherwise; `not_found` for an unknown id). Today's open quest for it goes; a done one stays paid; a waiting one still waits. | none |

**Island**
| Action | What it does | Events |
| --- | --- | --- |
| `collectFind(spawn: SpawnRef): Result<{item, first, english?}>` | Picks up a find. | `item_new`; `reward` (find), plus the first-find XP reward; `quest_done` + R |
| `shakeTree(spotId, fruit): Result<{kind:'fruit',item,qty} \| {kind:'pearls',pearls} \| {kind:'treasure',item}>` | Once a day per tree. | same as `collectFind` |
| `talk(npc): Result<TalkResult>` | `TalkResult = {npc, kind:'first'\|'level'\|'fiesta'\|'daily', lines, level?, paid, reward?, cheer?}` | `reward` (friend) on the first talk of the day; `friend_level`; `quest_done` |
| `giveGift(npc, item): Result<{loved, points, delivered, line?}>` | One paid gift per friend per day; also hands in "deliver" Aventuras. | `reward` (friend); `friend_level`; `quest_done` |
| `plantSeed(plotId, seed): Result` | Plants a seed from the Mochila. | none |
| `waterPlot(plotId): Result<{stage, ripe}>` | Once a day. | `reward` (other, XP); `quest_done` |
| `harvestPlot(plotId): Result<{item, qty}>` | Harvests a ripe plot. | `reward` (find); `item_new` |
| `visitSpot(spotId)`, `emoteNear(npc): Result<QuestId[]>` | Feed "visit" and "emote" Aventuras; return the quests they completed. | `quest_done` + R |
| `hitPinata(): Result<{pearls, items, hit}>` | Fiesta season, once a day. | `reward`; `item_new`; `collection_complete` |
| `cutRosca(): Result<ItemId>` | Jan 5–6, once. | `reward`; `item_new` |
| `travel(island): Result` | Resets `pos` to 0,0; the engine places the player at the island spawn. | none |
| `savePosition(pos): Result` | Remembers where the player stands. | none |

**Shops**
| Action | What it does | Events |
| --- | --- | --- |
| `buy(item, qty=1): Result<{spent}>` | Boutique, Tiendita, Tito's Muebles (`furnitureStock`) or Castor's Papel tapiz y pisos (`styleStock`). Outfit pieces, wallpapers and floors are owned once (`already_done` "¡Ya lo tienes! Escoge otra cosa."); furniture can be bought again, any quantity. | `item_new` |
| `sell(item, qty=1): Result<{pearls}>` | Sells finds to Tito. | `reward` (sell) |
| `sellMany([{item, qty}]): Result<{pearls, sold}>` | "Vender todo" in one tap. | `reward` (sell) |
| `buyCoupon(couponId): Result<CouponInstance>` | Buys a Premio. | none |

**Ropa, boxes, collections**
| Action | What it does | Events |
| --- | --- | --- |
| `equip(item): Result<{slot, changed}>` | Wears a piece; clears its "nuevo" mark. | `quest_done` (wear) |
| `unequip(slot): Result` | Takes off a piece. | none |
| `saveOutfit(name?, index?): Result<number>` | Saves the current look. | none |
| `wearOutfit(index)`, `deleteOutfit(index): Result` | Saved looks. `wearOutfit` can complete a "wear" Aventura. | `quest_done` (`wearOutfit` only) |
| `openBox(boxId): Result<BoxLoot>` | Opens a gift box. | `box_opened`; `item_new`; `collection_complete` |
| `claimCollection(id): Result<Reward>` | Collection bonus, once. | `reward` (collection) + R |
| `markSeen(items \| 'all'): Result` | Clears "nuevo" marks. | none |

**Buzón**
| Action | What it does | Events |
| --- | --- | --- |
| `readLetter(id)`, `deleteLetter(id): Result` | A letter's gift must be claimed before it can be deleted. | none |
| `claimLetter(id): Result<Reward>` | Takes the letter's gift. | `reward` (letter) + R |
| `sendCarinito(to?, message=0): Result<Letter>` | One per sender → receiver pair per day (`limit_reached` for the same sibling twice). `to` can be left out when there is exactly one other player. | `letter` (to the sibling, `from.kind: 'twin'`); `reward` (other, sender XP) |

**Hermanos**
| Action | What it does | Events |
| --- | --- | --- |
| `visitSibling(ownerId): Result<{first}>` | Walked into a sibling's casita. Any successful visit also completes today's "Visita una casita de tu familia" Aventura (goal `visit_home`). `not_allowed` for my own, `not_found` for an unknown one. The first visit of the day to that sibling pays me `CONFIG.siblings.visitXp` XP and leaves them a note ("¡Tuviste visita!" / "<Name> visitó tu casita.", `from.kind: 'twin'`, no gift); later visits that day return `first: false` and change nothing. | `reward` (other, "Visita"); `letter` (to the owner); `quest_done` + R (the visit Aventura) |

**Mi casita** (active player; docs/GAME_DESIGN.md §8b)

The Mochila rule: `inventory[item]` counts every copy owned, standing or not; copies free to place = owned − standing (`room().tray[i].free`, `freeFurniture`). Placing or storing never changes the inventory, so Colecciones, gift boxes and the visit card count standing pieces as owned. Every action reads the room through `core/room.normalizeRoom` first, so pieces of deleted items or a broken saved room are quietly tidied (their copies stay in the Mochila).

`FurnitureSpot = {x, z, rot: 0|1|2|3, wall?: 0|1}`: cells from the back corner. Wall pieces (`furniture.kind === 'wallhang'`) need `wall` (0 or 1, see `core/room`) and use `x` as the position along that wall (`z` and `rot` are stored as 0).

| Action | What it does | Events |
| --- | --- | --- |
| `placeFurniture(item, at?: FurnitureSpot): Result<PlacedFurniture>` | Puts a free copy in the room; without `at`, at the nearest free spot to the room's middle (`firstFreeSpot`). Clears its "nuevo" mark. `uid` = `'fu_…'` from ctx.rng. Errors: `invalid` (not furniture, bad numbers), `not_owned` (no free copy: "Ya no tienes más de ese mueble."), `limit_reached` (70 standing: "Tu casita ya está llena. Guarda algo primero."), `not_allowed` (does not fit: "No cabe ahí. Prueba en otro lugar."). Use `placeCheck` for the exact reason while dragging. | `quest_done` + R ("Estrena un mueble" Aventura) |
| `moveFurniture(uid, to: Partial<FurnitureSpot> & {x}): Result<PlacedFurniture>` | Moves a standing piece; same uid and list position; `z`, `rot` and `wall` default to the piece's own. A wall piece can move to the other wall. Small things that stood on it stay where they are, on the floor. `not_found`, `not_allowed`. | none |
| `turnFurniture(uid): Result<PlacedFurniture>` | Turns a piece a quarter on the spot (tries +1, +2, +3; a long piece with no room to turn sideways turns around, which always fits, so a floor, rug or small piece always turns). Wall pieces never turn: `not_allowed` ("Lo que cuelga en la pared no se puede girar."); hide the button for `kind: 'wallhang'`. | none |
| `storeFurniture(uid): Result<PlacedFurniture>` | Guardar: back to the Mochila (returns the piece that was standing). `not_found`. | none |
| `storeAllFurniture(): Result<{stored}>` | Guardar todo. | none |
| `setRoomStyle({wall?, floor?}): Result<{wall, floor}>` | Papel tapiz / Piso: an owned item of kind `'wall'` / `'floor'`, or `null` for the plain default; a key left out stays. `invalid` (wrong kind), `not_owned`. Clears the "nuevo" mark. | none |
| `expandRoom(): Result<{size, spent, moved, stored}>` | Ampliar mi casita (Castor): to the next `CONFIG.room.sizes` size for `CONFIG.room.expansions[i].pearls` at `.level`. Cells are anchored at the back corner, so pieces keep their cells; a piece that would now cover the new window, door or doorway moves to the nearest free spot (`moved`, same uid, goes last in the list) or back to the Mochila (`stored`). Errors: `already_done` (biggest size), `locked` (level), `not_enough_pearls`. | `room_expanded {profile, size}` |

New players start with the five starter pieces (`CATALOGS.starterFurniture`) owned and standing as `CATALOGS.starterRoom`. A player from an older save whose room is empty gets the same pieces once, the next time their day is ensured, plus a letter from Castor ("¡Muebles para tu casita!"); the reserved flag `world.flags.roomStarter` makes it happen once, and a room that already has pieces is never touched.

**Faro**
| Action | What it does | Events |
| --- | --- | --- |
| `claimTeamMilestone(id): Result<Reward>` | This profile's copy of a reached milestone. | `team_goal`; `item_new` |

**Zona de papás**
| Action | What it does | Events |
| --- | --- | --- |
| `checkPin(pin): boolean` | No state change. | none |
| `setPin(pin): Result` | Sets or changes the 4-digit PIN. | none |
| `pinChallenge(): {a, b}` | Two-digit × two-digit question for a forgotten PIN. | none |
| `resetPin(challenge, answer): Result` | A right answer clears the PIN. | none |
| `completeSetup(): Result` | Also seeds the suggested Premios, inactive. | none |
| `addTask(input): Result<TaskDef>` | Creates a task. | `new_day` (possible) |
| `updateTask(id, patch): Result<TaskDef>` | Today's open quests follow the edit. | `new_day` (possible) |
| `setTaskActive(id, bool)`, `deleteTask(id): Result` | Pause, resume, delete. | `new_day` (possible) |
| `addRoutine(routineId, assignees='all'): Result<number>` | Returns how many tasks were added. | `new_day` (possible) |
| `addSuggestion(tpl, assignees='all'): Result<TaskDef>` | Adds one suggested task. | `new_day` (possible) |
| `approveQuest(pid, questId, approve): Result<QuestStatus>` | Approve, or "aún no". `LifeQuest.self?: true` marks a quest from the player's own goal; it waits for this call for as long as it takes. | `quest_done` + R |
| `approveAll(): Result<number>` | Returns how many were approved. | `quest_done` + R |
| `setOptions(patch): Result<FamilyOptions>` | Family options. `selfTasksNeedApproval` (Mis metas wait for a parent's OK) also updates every existing goal and today's open quests for them. | none |
| `addCoupon(input): Result<CouponDef>`, `updateCoupon(id, patch): Result<CouponDef>` | Create or edit a Premio. | none |
| `deleteCoupon(id)`, `deliverCoupon(pid, instanceId): Result` | Delete a Premio; mark a bought one delivered. | none |
| `sendLetter(to: pid \| 'all', {title, body, pearls?, box?, from?}): Result<Letter[]>` | Gift: up to 100 pearls and/or one Cajita. | `letter` |
| `grantBonusStars(pid, stars, note?): Result<number>` | 1–5 per grant, 10 per child per day; returns stars given. | `reward` (parent) + R |
| `applyRemoteFeed(feed): Result<{tasks, letters}>` | Imports `remote/tasks.json`; idempotent by id. | `letter`; `new_day` |
| `exportCode(): string` | Backup code; no state change. | none |
| `importCode(code): Result` | Replaces the whole save, then ticks and saves. | tick events |
| `resetGame(): Result` | Erases everything. | none |

**Device and debug**
| Action | What it does | Events |
| --- | --- | --- |
| `updateSettings(patch): Result<DeviceSettings>` | Sound, voice, quality, motion. | none |
| `markTipSeen(tip): Result` | Remembers a shown tip. | none |
| `devGrant(reward, pid?): Result<Reward>` | For `__shimu.dev.give` only. | `reward` + R |

## Selectors
All are pure and never mutate.

**Environment and helpers**
- `SelectorEnv = { data, day }`. Get it from `game.env()`, which returns the same object all day.
- `gameDay(save, now)`, `makeEnv(save, data, now)`.
- `memoLast(fn)` caches the last result while every argument is the same reference.
- `ERROR_TEXT` and `errorText(code)`: kind Spanish for every `ErrorCode`.

**Profiles and progress**
- `activeProfile(save) → Profile | null`
- `profileList(save) → ProfileCard[]` with `ProfileCard = {id, name, avatar, outfit, level, active, stage}` (`stage`: `'peque'` \| `'grande'`)
- `otherProfiles(save, pid) → ProfileCard[]`
- `levelInfo(profile) → {level, xp, into, needed, pct, max}`
- `streakInfo(save, env, pid) → {current, best, freezes, countedToday, next: {days, boxes, sticker?} | null} | null`

**HUD and Mi día**
- `hud(save, env, pid) → {profile, pearls, stars, level, streak, badges, next} | null`
- `badges(save, env, pid) → {quests, adventures, mail, wardrobe, bag, room, boxes, lighthouse, collections, dailyGift, dayComplete} | null`. `room` = new ("nuevo") furniture, wallpapers and floors (they also still count in `bag`).
- `nextStep(save, env, pid) → NextStep`, one of:
  - `{kind:'daily_gift'}`
  - `{kind:'day_complete'}`
  - `{kind:'quest', quest}`
  - `{kind:'boxes', count}`
  - `{kind:'claim', what: 'lighthouse'|'collection'|'letter', id}`
  - `{kind:'done'}`

  Priority: gift, then day complete, then the first open Tarea, Estudio, Aventura, then boxes, then claims, then done. Tested.
- `questLog(save, env, pid) → {day, stale, life: LifeRow[], study, island, passesLeft, status: DayCompleteStatus, allDone} | null`
  - `LifeRow = {quest, timeOfDay: 'manana'|'tarde'|'noche'|null, carried}`, in design order; pending quests carried from earlier days come last.
  - `allDone` drives the "ya terminaste por hoy" state.
- `dayProgress(save, env, pid) → {settled, total, pct, ready, claimed, today: DaySummary|null} | null`
- `dailyGift(save, env, pid) → {claimed, preview, step (0–6), cycle} | null`

**World**
- `islandList(save, env, pid) → (IslandView & {tagline, accent, starsMissing, current, visited, season?})[]`, where `state` is `'open'|'locked'|'soon'|'out_of_season'`.
- `lighthouse(save, env, pid) → {familyStars, glow, milestones: TeamMilestoneView[], claimable, next: {id, stars, missing} | null}`
- `worldState(save, env) → {lighthouse: 0..1, season: 'none'|'fiesta'}`, for `world.setWorldState`.
- `fiesta(save, env, pid) → {active, canHitPinata, hits, nextPieceAt, rosca}`
- `spawnStates(save, env, pid, spawns) → {id, item|null, collected}[]`
- `hiddenSpawns(save, env, pid, spawns) → string[]`, for `world.setCollected`.
- `treesShaken(save, env, pid) → spotId[]`
- `garden(save, env, pid, plotIds) → {plots: PlotView[], seeds: BagItem[]}`
- `isQuietTime(save, now) → boolean`

**Ropa, Mochila, Álbum**
- `wardrobe(save, env, pid) → {slot, equipped, pieces: {item, name, rarity, worn, fresh, collection?}[]}[]`, new pieces first.
- `collections(save, env, pid) → (CollectionProgress & {claimable, kind: 'outfit'|'furniture'})[]`, claimable first. Furniture sets (Cuarto de Nubes …) complete and pay exactly like outfit ones; a standing piece counts as owned.
- `inventory(save, env, pid) → {finds, gifts, seeds, stickers, other: BagItem[], outfits: number, furniture: FurnitureBagItem[], styles: StyleBagItem[]}`, with `BagItem = {item, name, kind, rarity, qty, fresh, sell}`, `FurnitureBagItem = BagItem & {placed, free}` (`qty` = owned, standing or not) and `StyleBagItem = BagItem & {on}` (wallpapers and floors; `on` = in the room now). Furniture and styles are not in `other`.
- `boxList(save, pid) → {boxes, small, medium, big}`
- `album(save, env, pid) → {sections: {tag, entries: {item, name, rarity, found, english?, islands}[], found, total}[], found, total, stickers}`

**Shops**
- `boutique(save, env, pid)`, `tiendita(save, env, pid) → ShopEntry[]` with `ShopEntry = {item, price, owned, name, kind, rarity, affordable, canBuy}`.
- `furnitureStock(save, env, pid) → ShopEntry[]`: Tito's Muebles of the day, `CONFIG.room.shopSize` (6) pieces, the same seeded rotation for everyone (seed `'muebles'` + day), up to the player's level. While a season is on, the list starts with every in-season seasonal piece the level allows (at most `CONFIG.room.shopSeasonMax` = 8; the Cuarto de Posada pieces in the fiesta), followed by the 6 of the daily rotation (so up to 14 entries). `owned` = copies owned; `canBuy` ignores `owned` (furniture can be bought again).
- `styleStock(save, env, pid) → ShopEntry[]`: Castor's Papel tapiz y pisos of the day, `CONFIG.room.styleShopSize` (4) wallpapers/floors (seed `'estilos'`), up to the level. Owned ones show `owned: 1`, `canBuy: false`.
- `sellable(save, env, pid) → {item, name, rarity, qty, price, total}[]`
- `premios(save, env, pid) → {offers: CouponView[], mine: CouponInstance[]}`

**Mail and friends**
- `mailbox(save, pid) → {letters (newest first), unread}`
- `carinito(save, env, pid) → {canSend, targets, messages, all}`: `canSend` = there is a sibling I have not sent one to today; `targets` = those siblings; `all: (ProfileCard & {sentToday})[]` = every sibling in display order.
- `friendInfo(save, env, pid, npc) → {npc, name, role, island, met, hearts, progress, talkedToday, canGift, knownLoves, reachable} | null`
- `friendList(save, env, pid)`: every friend, in catalog order.

**Hermanos (play style, Mis metas, casitas, visits)**
- `readAloud(save, pid) → boolean`: device `settings.voice` AND (the player's own `setReadAloud` choice if any, else on for `'peque'`, off for `'grande'`).
- `ownTasks(save, env, pid) → {allowed, tasks: {task, repeat: 'today'|'daily'|'other', quest: LifeQuest|null}[], canAdd, active, maxActive, addedToday, maxPerDay, needsApproval}`. `tasks` = my goals that have not run out, paused ones included, in quest order; `quest` = today's quest for it (any status).
- `houses(save, env, pid) → {lot, profile: ProfileCard|null, mine, roof: Hex|null, dayComplete}[]`: always 4 lots; lot i belongs to `save.order[i]`; `roof` = the owner's accent colour; `dayComplete` = the owner's day is ¡Día completo! today (claimed, or every real quest settled).
- `visitCard(save, env, ownerId) → VisitCard | null` (`VisitCard` from `core/siblings`, plain JSON): `{id, name, stage, avatar, outfit, level, stars, streak, roof, room (deep copy, normalized: pieces of unknown items and a bad wallpaper/floor are left out), stats: {finds, findsTotal, stickers, collections, collectionsTotal, friendHearts, islands, outfitPieces, furniturePieces, daysComplete}, today: {done, total, complete}, updatedAt}`. `collections` = complete Colecciones; `outfitPieces`/`furniturePieces` = different pieces owned (furniture: in the Mochila or standing in the room); `updatedAt` = the save's last change (not live).

**Mi casita**
- `room(save, env, pid) → RoomInfo | null`, everything the Decorar screen needs (read through `normalizeRoom`, so a deleted item or a broken room never breaks it):
  ```ts
  RoomInfo = { size; wall: ItemId|null; floor: ItemId|null; placed: RoomPiece[]; count; max /* 70 */;
    tray: TrayItem[]; walls: StyleOption[]; floors: StyleOption[];
    expansion: ExpansionInfo & { can: boolean }; features: RoomFeatures /* window, door, doorway */ }
  RoomPiece = PlacedFurniture /* {uid, item, x, z, rot, wall?} */ & { name; kind: 'floor'|'rug'|'surface'|'wallhang';
    rarity; model; colors: Hex[]; w; d /* footprint at rot 0 */; glow; seat; top: number|null }
  TrayItem = { item; name; kind; rarity; owned; placed; free /* owned − placed */; fresh; model; colors; w; d; collection? }
  StyleOption = { item: ItemId|null /* null = plain default, always first */; name /* PLAIN_STYLE_NAME.wall 'Pared sencilla' | .floor 'Piso sencillo' for null */;
    owned; on; fresh; pattern: string|null; colors: Hex[] }
  ExpansionInfo = { next: number|null; pearls; level; levelOk; canAfford }   // can = next !== null && levelOk && canAfford
  ```
  `placed` is in saved order. `tray` = every furniture item owned, grouped by kind (floor, rug, surface, wallhang), then pieces with free copies, new ones, by name.
- `roomState(save, env, pid) → RoomState | null`: the normalized room itself, for the engine.
- `placeCheck(save, env, pid, item, at: FurnitureSpot, ignoreUid?) → {ok: true} | {ok: false, error: PlaceError, text}`: drag feedback. `PlaceError` = `'not_furniture'|'out_of_room'|'blocked'|'door'|'window'|'full'`; `text` from `PLACE_ERROR_TEXT` (e.g. door: "Deja libre la puerta para poder pasar.", window: "Ahí está la ventana. Prueba en otro lado."). Pass the dragged piece's uid as `ignoreUid` when moving it.
- `freeFurniture(save, pid, item) → number`: copies that can still be placed.
- `npcServices(save, env, pid, npc) → NpcService[]` with `NpcService = {id: NpcServiceId, label, available}` and `NpcServiceId = 'shop'|'furniture'|'boutique'|'balloon'|'mail'|'cafe'|'quests'|'expand'|'styles'`. The talk screen's buttons, in order: the friend's own `NpcDef.service`; Tito (`'shop'`) adds `'furniture'` ("Muebles"); the builder `CONFIG.room.builderNpc` (Castor) adds `'expand'` ("Ampliar mi casita", `available: false` at the biggest size) and `'styles'` ("Papel tapiz y pisos"). Empty for an unknown friend.
- Error texts: `errorText(code, action)` knows `placeFurniture`, `moveFurniture`, `turnFurniture`, `storeFurniture`, `setRoomStyle` and `expandRoom` (e.g. `expandRoom`/`locked` "Castor podrá ampliar tu casita cuando subas de nivel. ¡Sigue así!", `not_enough_pearls` "Te faltan perlas para ampliar tu casita. ¡Sigue juntando!").

**Gift boxes and Aventuras**
- The box pool is outfit pieces AND furniture with source `'box'` (in season), only pieces the player does not own yet, with the same rarity roll, pity, and pearls once everything is owned. A furniture piece counts as owned once the player has one. `BoxLoot` is unchanged.
- Two island Aventuras use the room: `q_home_decorate` "Estrena un mueble en tu casita" (goal `{type:'decorate'}`, done by `placeFurniture`; offered only when the player owns furniture) and `q_home_visit` "Visita una casita de tu familia" (goal `{type:'visit_home'}`, done by `visitSibling`; offered only when there is another player).

**Parent area**
- `approvals(save) → {profileId, profileName, quest}[]`
- `premiosToDeliver(save)`
- `taskList(save, env) → {task, who, today}[]`
- `parentOverview(save, env) → ChildOverview[]`, each `{id, name, level, pearls, stars, streak, today: {done, pending, passed, open, total, claimed}, last7: {day, summary|null}[], stars7, pendingApprovals, premiosToDeliver, bonusStarsLeft}`.
