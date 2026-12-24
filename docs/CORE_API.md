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

**Save version:** `SAVE_VERSION` 9 (each step is told in `src/core/save/migrations.ts`). v1 → v2 adds `Profile.stage` ('peque'), `RoomState.size` (the starting size) and `FamilyOptions.selfTasksNeedApproval` (true); v2 → v3 adds `Profile.received` (`[]`) and the optional `SaveFile.cloud` (family cloud, see "Family cloud" below); old saves load with all their progress. v8 → v9 adds optional parts only: `LibraryState.marks` (`{}`), `.premiere` and `.rewatched` (`null`), and `FamilyOptions.storyFamily` (absent).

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

**Estudio** (the lesson screen's calls: docs/LEARNING.md §12; the engine is `app.learning`)
| Action | What it does | Events |
| --- | --- | --- |
| `offerPacks(opts?: {inUse?: QuestId[]}): Result<{added: Record<ProfileId, PackId[]>, planned: ProfileId[]}>` | For every LOCAL player (never a copy): adds the loaded default packs that fit their play style (`learning.offerPacks`; a pack a parent turned off, `[]`, is never re-added), then plans today's study quests for each of them whose quests of today hold no study quest at all. An existing study quest is touched only when it is open and its content is gone (`lessonPlayable`; a pack listed but not loaded is not gone): it goes, replaced when the plan has another. `inUse`: the active player's lessons on screen, kept even then. Safe to call often (the content loader calls it after every load); a second call changes nothing. | `new_day` (possible) |
| `recordStudyAnswer(key, ok, firstTry): Result` | Active player: one answered item (`AnswerOutcome.record`), spaced repetition with the game day and the clock. `invalid` for an empty key, `not_allowed` for a copy. | none |
| `markTaught(skillRef): Result` | Active player: the teach cards of a skill were seen (`step.lastOfSkill && step.skill`). | none |
| `finishStudy(questId \| null, result: SessionResult): Result<{reward, extra}>` | Active player: stores the result (`learning.storeResult`) and pays. With one of today's study quests: done, `studyReward(result)` (`already_done` the second time, `not_allowed` for another day's quest); over the family's `maxStudyQuestsPerDay` or with `null`: extra practice, `{pearls: 6, xp: 8}` for the first 5 a day, then `{}` (`extra: true`). `invalid` for a malformed result. | `quest_done` + R; `streak` |
| `setStudyPlan(pid, {packs?, sessionsPerDay?, questionsPerSession?, now?, boost?, boostLessons?}): Result` | Parent. `boost`: "Refuerzo", a subject or `'none'`; `boostLessons`: how many a day, 1 or 2 (LEARNING.md §3). `packs` merged per pack id (`'all'`, unit ids, or `[]` = known but off; ids `[a-z0-9_-]`); `sessionsPerDay` clamped to 0–5, `questionsPerSession` to 4–20 (`CONFIG.study`). Then today's study quests follow (`quests.replanStudyQuests`): finished ones stay, open ones are replaced by a fresh plan so that finished + open = min(sessionsPerDay, `maxStudyQuestsPerDay`); an open quest the new plan proposes again keeps its id. Deterministic for the same day and plan. `invalid` when nothing in the patch is usable. A copy: shown here, a `study` command goes to its device. | none |

`createProfile` also offers the packs loaded at that moment and plans the new player's study quests.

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
| `shareRosca({tops, found}): Result<{first, reward, crown, doll}>` | Rosca de Reyes, Jan 5–10; pays once a day. | `reward`; `item_new` |
| `travel(island): Result` | Resets `pos` to 0,0; the engine places the player at the island spawn. | none |
| `savePosition(pos): Result` | Remembers where the player stands. | none |

**Shops**
| Action | What it does | Events |
| --- | --- | --- |
| `buy(item, qty=1): Result<{spent}>` | Boutique, Tiendita, Tito's Muebles (`furnitureStock`) or Castor's Papel tapiz y pisos (`styleStock`). Outfit pieces, wallpapers and floors are owned once (`already_done` "¡Ya lo tienes! Escoge otra cosa."); furniture can be bought again, any quantity. | `item_new` |
| `sell(item, qty=1): Result<{pearls}>` | Sells finds to Tito. | `reward` (sell) |
| `sellMany([{item, qty}]): Result<{pearls, sold}>` | "Vender todo" in one tap. | `reward` (sell) |
| `buyCoupon(couponId): Result<CouponInstance>` | Buys a Premio. | none |
| `dye(item, parts): Result<{spent, parts}>` | Paints an owned piece: a colour number of `data.dyes` per part (0 = its own colour). Saved as `stats['dye:<item>']` (core/dye.ts); whatever draws clothes uses `dressed(save, pid)` / `drawnOutfit` / `drawId`, whose drawing ids (`o_cap_mint~1204`) only src/data understands and no rule accepts. | none |
| `wish(item, on): Result<{wishes}>` | A heart on or off, three at most (`limit_reached`). Saved as `stats['wish:<item>']` (core/wishes.ts); `core/catalogue.ts` has `catalogue`, `wishes`, `pearlsAway`. | none |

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

**Biblioteca Mágica y Cine Luciérnaga** (docs/GAME_DESIGN.md; all written at once)
| Action | What it does | Events |
| --- | --- | --- |
| `finishStory(id, right, of): Result<StoryResult>` | A story read to the end: `{story, first, times, perfect, reward, shelfDone, prize}`. Its mark goes. `not_found` (also for a film), `locked` (still flying), `invalid` (impossible quiz numbers, or the first reading of a story in chapters with a chapter before the last one unread). | `quest_done` (goal `story`) + R |
| `markStory(id, {page, chapter, right, of}): Result<MarkResult>` | Stories in chapters only: the page they are on, chapters finished in this reading, answers so far → `{story, page, done, reward}`. Each chapter pays `CONFIG.library.chapter` once, on the first reading only; starting over (`chapter: 0`) keeps `done`. `invalid`: no chapters, more than `done + 1`, the last chapter (that is `finishStory`), a page past `maxPages`. | R |
| `catchBook(id): Result<CatchBookResult>` | Today's runaway book (`locked` for any other). | `quest_done` (goal `book`) + R |
| `finishFilm(id, right, of): Result<FilmResult>` | A film watched to the end: `{film, first, times, perfect, reward, shelfDone, prize}`. `not_found` (also for a story), `locked` (not seen yet and not today's), `invalid`. | `quest_done` (goal `film`) + R |

**El secreto del Faro** (docs/GAME_DESIGN.md; all written at once)
| Action | What it does | Events |
| --- | --- | --- |
| `startChapter(): Result<{chapter}>` | The opening was seen: the chapter begins. `locked` (its light or an island is missing), `already_done`. | none |
| `storyReach(what): Result` | A goal only the island sees was reached (`meet`, `go`, `home`, `still`, `follow`, `catch`). `invalid` when the step is another one. | none |
| `storyPick(i): Result<{have, need}>` | Thing number `i` of a `find` step. `already_done` when it was picked up before. | none |
| `sceneSeen({chapter, step}): Result<{ended}>` | The step's scene was seen to its end: gives its gift, and begins the next step or ends the chapter and pays it. `not_ready`, `already_done` (a double tap). | `story_chapter {chapter, reward}` + R at the end of a chapter |

The other goals count by themselves inside the actions that do them (`equip`, `placeFurniture`, `shakeTree`, `finishStory`,
`finishFilm`, `brewPotion`, any counter of `stats`).

**Buzón**
| Action | What it does | Events |
| --- | --- | --- |
| `readLetter(id)`, `deleteLetter(id): Result` | A letter's gift must be claimed before it can be deleted. | none |
| `claimLetter(id): Result<Reward>` | Takes the letter's gift. | `reward` (letter) + R |
| `sendGift(toId, {item, paper, ribbon, bow, card}): Result<{letter, spent}>` | A wrapped present for a sibling, paid with my pearls (`core/gifts.ts`). `already_done` (clothes they have or that already wait; a double touch), `out_of_season`, `locked` (my level), `limit_reached` (the day, or the door is full), `not_enough_pearls`, `not_found` (neither a wish nor on my shelves today). | `letter` (to the sibling); `reward` (other, XP, first of the day) |
| `openGift(id): Result<{item, pearls}>` | Unwraps it (as `claimLetter`). `pearls` > 0: I already had that piece and got its price instead. | `reward` (letter) + R |
| `thankGift(id, phrase): Result<Letter>` | Once for each opened present; `not_found` when the giver left the family. | `letter` (to the giver) |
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
| `resetPin(challenge, answer, newPin?): Result` | Without `newPin` only checks the answer; with it a right answer replaces the PIN in one step (never a moment without one). `not_allowed` on a device in a family cloud. | none |
| `resetPinWithCode(code, newPin?): Result` | The same on a device in a family cloud, with the family code (compared on the device). | none |
| `completeSetup(): Result` | Also seeds the suggested Premios, inactive. | none |
| `addTask(input): Result<TaskDef>` | Creates a task. | `new_day` (possible) |
| `updateTask(id, patch): Result<TaskDef>` | Today's open quests follow the edit. | `new_day` (possible) |
| `setTaskActive(id, bool)`, `deleteTask(id): Result` | Pause, resume, delete. | `new_day` (possible) |
| `addRoutine(routineId, assignees='all'): Result<number>` | Returns how many tasks were added. | `new_day` (possible) |
| `addSuggestion(tpl, assignees='all'): Result<TaskDef>` | Adds one suggested task. | `new_day` (possible) |
| `approveQuest(pid, questId, approve): Result<QuestStatus>` | Approve, or "aún no". `LifeQuest.self?: true` marks a quest from the player's own goal; it waits for this call for as long as it takes. | `quest_done` + R |
| `approveAll(): Result<number>` | Returns how many were approved. | `quest_done` + R |
| `setOptions(patch): Result<FamilyOptions>` | Family options. `selfTasksNeedApproval` (Mis metas wait for a parent's OK) also updates every existing goal and today's open quests for them. `storyFamily` (who is who in the Cuentos de Lunaria: `a`, `b`, `c` = `{id}` or `{name}`; `bro`, `pa`, `ma`, `fox`, `boy` = names) is replaced whole and stored clean (names of at most `limits.storyNameMax` 18, empty parts left out); `undefined`, `null` or nothing chosen clears it. | none |
| `addCoupon(input): Result<CouponDef>`, `updateCoupon(id, patch): Result<CouponDef>` | Create or edit a Premio. | none |
| `deleteCoupon(id)`, `deliverCoupon(pid, instanceId): Result` | Delete a Premio; mark a bought one delivered. | none |
| `sendLetter(to: pid \| 'all', {title, body, pearls?, box?, from?}): Result<Letter[]>` | Gift: up to 100 pearls and/or one Cajita. | `letter` |
| `grantBonusStars(pid, stars, note?): Result<number>` | 1–5 per grant, 10 per child per day; returns stars given. | `reward` (parent) + R |
| `applyRemoteFeed(feed): Result<{tasks, letters}>` | Imports `remote/tasks.json`; idempotent by id. | `letter`; `new_day` |
| `exportCode(): string` | Backup code; no state change. | none |
| `importCode(code): Result` | Replaces the whole save, then ticks and saves. | tick events |
| `resetGame(): Result` | Erases everything. | none |

**Modo foto** (`core/photo.ts`; the pictures are not here: docs/ARCHITECTURE.md "Photos")
| Action | What it does | Events |
| --- | --- | --- |
| `takePhoto({island, npcs, siblings, pet, lumi, hour}): Result<{first, closer}>` | A photo was kept in the Álbum. `closer`: friends who came closer now (once a day each). Counts for photo Aventuras; the 20th gives a sticker. | `reward`, `friend_…` when it applies |
| `buyPhotoFrame(id): Result<{id, cost}>` | Once, for good. `already_done`, `locked` (not for pearls), `not_enough_pearls`. | none |

Selector: `photoFrames(save, env, pid) → {id, name, en, have, price?, short?, how?}[]` (one of the season only while it lasts).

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
- `profileList(save) → ProfileCard[]` with `ProfileCard = {id, name, avatar, outfit, level, active, stage, here, seenAt}` (`stage`: `'peque'` \| `'grande'`; `here`: played on this device, always true when not linked; `seenAt`: for a copy, when its device last uploaded it on this device's clock, else null)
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
  - `{kind:'story', now}`
  - `{kind:'done'}`

  Priority: gift, then day complete, then the first open Tarea, Estudio, the story, Aventura, then boxes, then claims, then done. Tested.
- `questLog(save, env, pid) → {day, stale, life: LifeRow[], study, island, passesLeft, status: DayCompleteStatus, allDone} | null`
  - `LifeRow = {quest, timeOfDay: 'manana'|'tarde'|'noche'|null, carried}`, in design order; pending quests carried from earlier days come last.
  - `allDone` drives the "ya terminaste por hoy" state.
- `dayProgress(save, env, pid) → {settled, total, pct, ready, claimed, today: DaySummary|null} | null`
- `dailyGift(save, env, pid) → {claimed, preview, step (0–6), cycle} | null`

**Estudio**
- `studyToday(save, env, pid) → {day, cards: StudyCard[], open, done, perDay, extraPays, extraLeft, extraReward} | null`
  - `StudyCard = {id, key, title, subtitle?, icon, subject, packId, skills, mode, questions, npc, npcName, status, stars: 1|2|3|null, grade: number|null, reward, quest}`. `key = studyQuestKey(quest)` (id + pack + mode + questions + skills): key lesson drafts by it, a re-plan can give an id to a different lesson. `npc`/`npcName` = the subject's teacher. `stars`/`grade` once done. `extraPays` = a lesson without a quest still pays today (`extraLeft` more times, `extraReward` each).
- `studyPlanInfo(save, env, pid) → {packs, sessionsPerDay, questionsPerSession, maxStudyQuestsPerDay, perDay, limits: {sessionsPerDay: {min, max}, questionsPerSession: {min, max}}, here} | null`. Pack titles, units and progress come from the engine (`app.learning.lib.packs()`, `parentReport`, `skillProgress`).
- `studyQuestKey(quest) → string`.

**World**
- `islandList(save, env, pid) → (IslandView & {tagline, accent, starsMissing, current, visited, season?})[]`, where `state` is `'open'|'locked'|'soon'|'out_of_season'`.
- `lighthouse(save, env, pid) → {familyStars, glow, milestones: TeamMilestoneView[], claimable, next: {id, stars, missing} | null}`
- `worldState(save, env) → {lighthouse: 0..1, season: 'none'|'fiesta'}`, for `world.setWorldState`.
- `fiesta(save, env, pid) → {active, canHitPinata, hits, nextPieceAt}`
- `rosca(save, env, pid) → {open, first, today, days, dolls, next, lucky, tops} | null`
- `spawnStates(save, env, pid, spawns) → {id, item|null, collected}[]`
- `hiddenSpawns(save, env, pid, spawns) → string[]`, for `world.setCollected`.
- `treesShaken(save, env, pid) → spotId[]`
- `garden(save, env, pid, plotIds) → {plots: PlotView[], seeds: BagItem[]}`
- `isQuietTime(save, now) → boolean`

**Biblioteca Mágica y Cine Luciérnaga**
- `library(save, env, pid) → {shelves: ShelfInfo[], read, total, wild}` (films never in it). Each `StoryInfo` has `mark: {page, done, right, of} | null`, `parts`, `chapterPays: Reward | null` (what each chapter still unread before the last pays; `null` when none is left or there are no chapters) and `chaptersPaid` (chapters finished; `parts` once the story was read).
- `cinema(save, env, pid) → CinemaInfo = {films: FilmInfo[], today, seen, total, shelf, prize, prizeName, prizeWon}`; `FilmInfo = {id, title, english, cover, state: 'seen'|'today'|'later', times, pays}`. `today` = the premiere still waiting today, or `null`; `shelf` is an id. All empty while the catalogue has no films.
- `campaign(save, env, pid) → StoryBook | null`: the notebook, `{title, now, chapters: ChapterView[], clues, light, island}`.
- `campaignNow(save, env, pid) → StoryNow | null`: `{state: 'going'|'ready'|'light'|'island'|'over', chapter, title, step, todo, goal, have, need, scene, island, place, door, lamp, along}`; `scene` = the goal was reached and its scene waits. `null` when the catalog has no story.
- `faroLine(data, player, today) → AfterLine | null`: who greets at the Faro today and what they say, once the story is over (Bruma, and Ultravioleta after chapter 9).
- `storyFamily(save) → StoryFamilyView`: who is who in the Cuentos de Lunaria, decided (names are `''` where the book's own stays).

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
- `gifts(save, env, pid) → {pearls, left, perDay, siblings: {card, wishes: GiftRow[], today: GiftRow[], waiting, full}[]}`: the giving screen. `doorGifts(save, env) → WaitingGift[][]`: per lot (as `houses`), the presents at that door, the oldest first, 3 at most. `present(save, env, pid, letterId)`: one present for the opening screen (null = not a present).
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
- `npcServices(save, env, pid, npc) → NpcService[]` with `NpcService = {id: NpcServiceId, label, available}` and `NpcServiceId = 'shop'|'furniture'|'boutique'|'balloon'|'mail'|'cafe'|'quests'|'expand'|'styles'|'potions'|'library'|'cinema'`. The talk screen's buttons, in order: the friend's own `NpcDef.service`; Tito (`'shop'`) adds `'furniture'` ("Muebles"); the builder `CONFIG.room.builderNpc` (Castor) adds `'expand'` ("Ampliar mi casita", `available: false` at the biggest size) and `'styles'` ("Papel tapiz y pisos"). Empty for an unknown friend.
- Error texts: `errorText(code, action)` knows `placeFurniture`, `moveFurniture`, `turnFurniture`, `storeFurniture`, `setRoomStyle` and `expandRoom` (e.g. `expandRoom`/`locked` "Castor podrá ampliar tu casita cuando subas de nivel. ¡Sigue así!", `not_enough_pearls` "Te faltan perlas para ampliar tu casita. ¡Sigue juntando!").

**Gift boxes and Aventuras**
- The box pool is outfit pieces AND furniture with source `'box'` (in season), only pieces the player does not own yet, with the same rarity roll, pity, and pearls once everything is owned. A furniture piece counts as owned once the player has one. `BoxLoot` is unchanged.
- Two island Aventuras use the room: `q_home_decorate` "Estrena un mueble en tu casita" (goal `{type:'decorate'}`, done by `placeFurniture`; offered only when the player owns furniture) and `q_home_visit` "Visita una casita de tu familia" (goal `{type:'visit_home'}`, done by `visitSibling`; offered only when there is another player).

**Parent area**
- `approvals(save) → {profileId, profileName, quest}[]`
- `premiosToDeliver(save)`
- `taskList(save, env) → {task, who, today}[]`
- `parentOverview(save, env) → ChildOverview[]`, each `{id, name, level, pearls, stars, streak, today: {done, pending, passed, open, total, claimed}, last7: {day, summary|null}[], stars7, pendingApprovals, premiosToDeliver, bonusStarsLeft}`.

## Family cloud

Rules: `docs/FAMILY_CLOUD.md`. Code: `src/core/cloud/` (pure: `state`, `text`, `merge`,
`commands`, `route`, `pull`, `select`), exposed as `game.actions.cloud*` and `selectors.cloud*`.
A save without `cloud` is today's game: every `cloud*` action except `cloudLink`/`cloudJoin`
returns `not_found` and changes nothing, the selectors return `null` / `[]`, and no other action
behaves differently. All cloud actions save at once.

**Words.** Linked = `save.cloud` exists. Local player = in `cloud.local` (played and uploaded
here). Copy = any other player of a linked save: read-only, replaced by the server's version,
rolled to today silently, never uploaded. `isLinked(save)`, `isLocal(save, pid)`,
`isCopy(save, pid)` (from `core/cloud`).

**What changes for today's actions on a linked save**
- `selectProfile(copy)` → `not_allowed` ("Ese jugador juega en otro dispositivo.": `errorText('not_allowed', 'selectProfile')`, also `CLOUD_TEXT.playsElsewhere`).
- `createProfile` makes a local player. `deleteProfile` also records the id in `cloud.removed` (the server is told in a round) and drops what the cloud kept for it.
- Events about a copy are never emitted (the façade filters them; `cloud_moved`/`cloud_removed` pass). `tick` rolls copies silently. The game day ignores copies' days.
- Parent and sibling actions aimed at a copy are applied to the copy at once (silently, so the parent sees "approved") and queue a command for the device that plays it: `approveQuest`, `approveAll` (one message per copy, at most `approveMax` quests each), `deliverCoupon`, `sendLetter`, `grantBonusStars`, `renameProfile`, `relookProfile`, `setProfileStage`, `setStudyPlan` (body `{t: 'study', packs?, sessionsPerDay?, questionsPerSession?}`, cleaned like the action; the receiving device re-plans that player's study quests of its own day), `sendCarinito`, `sendGift`, `thankGift`, `visitSibling`. `recordStudyAnswer`, `markTaught` and `finishStudy` are refused for a copy (`not_allowed`): a lesson is only played where the player lives. Sender-side effects (Cariñito pair counter and XP, visit XP and counter) stay on the sender's device; the receiver only gets the letter exactly as the sender built it. Aimed at a local player they are exactly today's actions.
- The receiving device applies each command at most once (`Profile.received`), with its normal events ("¡Te aprobaron…!"); unknown or malformed bodies are consumed and ignored; a bonus keeps the receiver's own daily cap.
- `applyRemoteFeed` on a linked save: a feed task is added once per family (`feed` travels in the family document; the merge never brings back a feed task another device deleted); a feed letter goes only to local players, each remembering `feed:letter:<id>` in `received`, so it reaches every player once, on the device that plays them. Linking, joining and creating a player mark the family's earlier feed letters as received.
- `exportCode` leaves `cloud` out; `importCode` and `resetGame` give an unlinked save (copies stay as ordinary players).

**Saved data** (`src/core/types.ts`)
```ts
SaveFile.cloud?: CloudState
CloudState = { code; local: ProfileId[]; device?: string /* this device's id for the family, fresh per link/join */;
  docRev; docBase /* server text last merged, '' before the first */;
  seen: Record<ProfileId, { rev; at /* device clock */; device; sum? /* fingerprint of our last upload */ }>;
  outbox: CloudCommand[]; removed: ProfileId[]; parked: Record<ProfileId, { at; data /* packed player */ }>;
  lastSyncAt: Ms|null; problem: null|'update'|'gone'; pending?: ProfileId[] /* listed, data not here yet */ }
CloudCommand = { id; to; at; sent; body: CommandBody }
CommandBody = {t:'approve'; quests; approve} | {t:'coupon'; instance} | {t:'letter'; letter} | {t:'bonus'; stars; note?}
  | {t:'profile'; name?; avatar?; stage?}
Profile.received: string[]   // command ids applied (newest last, at most 300; ids the server still lists are
                             // never dropped to make room, so up to 300 + 400), and feed:letter:<id>
GameEvent += { type:'cloud_moved'; profile; name }    // now plays on another device; activeProfile became null if it was playing
           | { type:'cloud_removed'; profile; name }  // deleted on another device; gone from this save
```

**Text formats** (`core/cloud/text`, all carry `v` = `SAVE_VERSION`; an older `v` is migrated with
the save migrations, a newer one is refused with `'update'`, junk with `'invalid'`):
`packDocText(FamilyDoc)` / `unpackDoc(text)` (`FamilyDoc = {pin, setupDone, options, tasks, coupons, team, feed, order}`, stable key order; `''` → null),
`packPlayer(profile)` / `unpackPlayer(text, id)` (`packText(JSON.stringify({v, profile}))`),
`packCard(profile)` / `unpackCard(text)` (`{v, name, stage, avatar, outfit, level}`),
`profileSum(profile)` (fingerprint of the stable JSON: same player → same sum, whatever the key order or a reload).

**Actions** (`game.actions`, all `Result`, never throw, atomic, safe to repeat)
| Action | When the client calls it | Result / errors |
| --- | --- | --- |
| `cloudLink(code)` | after `POST /families` → `{code}`; also "upload the family again" when `problem === 'gone'` (copies leave, parked stays) | `{code}`; `invalid` (not a code), `already_done` (linked and not 'gone') |
| `cloudJoin({code, snapshot})` | "Unirme con un código": snapshot = listing with `data` on every non-deleted row | `{local, copies, parked, renamed?}` (`renamed`: old id → new id of our players whose id the family once deleted; they keep playing under the new id); `invalid`, `already_done`, `locked` (newer version), `limit_reached` (more than 4 players). Nothing changes on failure. The server document (if not empty) replaces the family settings except Mis metas of players that come along; a player on both sides: the server version becomes a copy, ours is parked unless identical (`cloud_moved`) |
| `cloudUnlink({discardParked?})` | "Desconectar este dispositivo" | copies removed, local stay, `cloud` deleted; `not_allowed` while parked progress exists (unless `discardParked`) |
| `cloudPull(snapshot)` | round step 3 | `CloudPullResult = {moved, removed, refreshed, adopted, applied, need, doc: 'merged'\|'same'\|'update'\|'invalid', problem, again}`; `invalid` (listing unreadable: nothing changed). Emits `cloud_moved`/`cloud_removed` and the normal events of applied commands. `need` = listed players whose data was needed and missing (fetch them; `again` is true). `adopted` = copies whose row carries this device's id: a claim whose answer never arrived (the app closed between claim and `cloudAdopt`); they become local exactly as `cloudAdopt` makes them. A message from a newer game version (`body.v > SAVE_VERSION`) is left waiting (not applied, not confirmed) and sets problem 'update'. Parked progress and old outbox entries only age while the device clock is within a day of the server's `now` |
| `cloudPushed(id, rev, sum)` | `PUT …/p/<id>` → `{rev}` (`sum` from `cloudUploads`) | `not_found` (not local any more), `already_done` (a late older answer) |
| `cloudDocPushed(rev, body)` | `PUT …/doc` → `{rev}` with the `body` sent | |
| `cloudMergeDoc({rev, body})` | `PUT …/doc` → 409: merge, then push `cloudDocPush` again (at most `docTries`) | `{doc}`; `locked` (newer: problem 'update') |
| `cloudSent(ids)` | `POST …/commands` succeeded | number marked |
| `cloudRemoved(id)` | `DELETE …/p/<id>` succeeded | |
| `cloudProblem('gone'\|'update'\|null)` | 404 on the family code → 'gone' (never unlink by itself) | |
| `cloudAdopt({id, rev, at?, data})` | after claiming a player on the server: "Traer aquí" (PUT the fetched `data` with `cloudRequest().device` and the fetched `rev`; 409 → fetch again) or "Usar este avance" (PUT `cloudParked().data` with `force: true`) | the player becomes local with `data`; parked progress equal to `data` is used up; our unsent messages for it are applied here; `locked`, `invalid` |
| `cloudDropParked(id)` | "Descartar" | `not_found` |

`snapshot` = the listing of `GET /f/<code>?…` as the server sent it, with `data` (and the fresh
`rev`/`device`/`at`) filled in on the rows the client fetched:
`{ now, doc: {rev, body?}, profiles: [{id, rev, at, device, deleted, card?, data?}], commands: [{id, to, at, body}] }`.
Malformed rows and commands are skipped one by one; a listing without `doc.rev`, `profiles[]` or
`commands[]` is refused. Server times are converted to the device clock with `now`.

**Selectors**
- `cloudRequest(save) → {code, docRev, have: Record<id, rev>, query, device} | null`: `GET /api/v1/f/<code>?<query>`; `device` goes in every player PUT.
- `cloudNeeds(save, listing) → ProfileId[]`: rows to fetch with `GET …/p/<id>` before `cloudPull`.
- `cloudUploads(save) → {id, rev, card, data, sum}[]`: `PUT …/p/<id>` `{rev, device, card, data}`; on 200 `cloudPushed(id, json.rev, sum)`; 409 or 410 → another round. Call `game.flush()` first.
- `cloudDocPush(save) → {rev, body} | null` (null while `problem === 'update'`).
- `cloudOutbox(save) → {id, to, body}[]`: unsent messages (`body` = JSON text with this build's `v`, at most 4,000 bytes), post at most 20 at a time, then `cloudSent`.
- `cloudAcks(save, listing.commands, listing.profiles?) → string[]`: ids to `POST …/ack` (at most 30 at a time): applied here AND the player's current data is uploaded; with `profiles`, also messages for a deleted player (nobody can ever apply them).
- `cloudParked(save, id) → {id, at, data, card: {name, stage, avatar, outfit, level} | null} | null`.
- `cloudStatus(save)` and `cloudInfo(save, env?) → {linked, code, codeText /* "ABCDE-FGHJK" */, problem, lastSyncAt, waiting, removing, players: [{card: ProfileCard, here, seenAt, parkedAt}]}`. Never log `code`.
- `errorText(code, action)` knows `selectProfile`, `cloudLink`, `cloudJoin`, `cloudUnlink`, `cloudAdopt`.

**A round** (docs/FAMILY_CLOUD.md §4, as `tests/integration/cloud_sim.ts` does it): `cloudRequest` →
GET listing (404 → `cloudProblem('gone')`) → `cloudNeeds` → GET each player, put `data` on its
row → `cloudPull` → `flush()` → `cloudUploads` (PUT, `cloudPushed`) → `cloudDocPush` (PUT,
`cloudDocPushed` / 409 `cloudMergeDoc`) → `cloudOutbox` (POST, `cloudSent`) → `cloudAcks` (POST
ack) → `save.cloud.removed` (DELETE, `cloudRemoved`). Any step may fail or lose its answer: the
next round repairs it (tested step by step, also with the app restarting between steps, and with the
storage copied at any instant of a round or a move: `tests/app/cloud_review.test.ts`). A fetched player
older than its listing row (an old answer served again by a cache) must not be put on the row.
