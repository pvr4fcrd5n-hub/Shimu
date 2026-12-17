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

**Saving:**
- Small changes are saved after a 1.5 s debounce.
- The save is written at once after an important event (`quest_done`, `quest_pending`, `day_complete`, `level_up`, `box_opened`, `island_unlocked`, `team_goal`, `collection_complete`, `friend_level`, `letter`, `streak`) and after every parent or profile action.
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
| `tick(): Result<{rolled: ProfileId[]}>` | Rolls every profile to today. Cheap; call on launch, on resume and every minute. | `new_day`; `toast` "¡Un Comodín cuidó tu racha!"; `quest_done` + R for auto-approved quests |
| `playTick(seconds): Result<{minutesToday}>` | Play time; at most 120 s per call. | none |

**Profiles**
| Action | What it does | Events |
| --- | --- | --- |
| `createProfile({name, avatar}): Result<ProfileId>` | The first profile becomes active; its day is built. | `new_day` |
| `selectProfile(pid \| null): Result` | `null` goes back to the profile picker. | `new_day` (if rolled) |
| `renameProfile(pid, name)`, `relookProfile(pid, avatar)`, `deleteProfile(pid): Result` | Parent tools. | none |
| `setBeat(beat)`, `setFlag(key, value \| null): Result` | `setBeat('intro')` also sets `introDone`; reserved game flags are refused. | none |

**Mi día**
| Action | What it does | Events |
| --- | --- | --- |
| `completeQuest(questId): Result<{status, dayCompleteReady}>` | ¡Ya lo hice! | `quest_done` + R, or `quest_pending`; `streak` (milestones add R) |
| `passQuest(questId): Result` | Hoy no. | none |
| `claimDayComplete(): Result<Reward>` | ¡Día completo! | `day_complete` + R |
| `claimDailyGift(): Result<Reward>` | Regalo del día. | `reward` (daily_gift) + R |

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
| `buy(item, qty=1): Result<{spent}>` | Boutique or Tiendita. | `item_new` |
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
| `sendCarinito(to?, message=0): Result<Letter>` | `to` can be left out when there is exactly one twin. | `letter` (to the twin); `reward` (other, sender XP) |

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
| `approveQuest(pid, questId, approve): Result<QuestStatus>` | Approve, or "aún no". | `quest_done` + R |
| `approveAll(): Result<number>` | Returns how many were approved. | `quest_done` + R |
| `setOptions(patch): Result<FamilyOptions>` | Family options. | none |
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
- `profileList(save) → ProfileCard[]` with `ProfileCard = {id, name, avatar, outfit, level, active}`
- `otherProfiles(save, pid) → ProfileCard[]`
- `levelInfo(profile) → {level, xp, into, needed, pct, max}`
- `streakInfo(save, env, pid) → {current, best, freezes, countedToday, next: {days, boxes, sticker?} | null} | null`

**HUD and Mi día**
- `hud(save, env, pid) → {profile, pearls, stars, level, streak, badges, next} | null`
- `badges(save, env, pid) → {quests, adventures, mail, wardrobe, bag, boxes, lighthouse, collections, dailyGift, dayComplete} | null`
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
- `collections(save, env, pid) → (CollectionProgress & {claimable})[]`, claimable first.
- `inventory(save, env, pid) → {finds, gifts, seeds, stickers, other: BagItem[], outfits: number}`, with `BagItem = {item, name, kind, rarity, qty, fresh, sell}`.
- `boxList(save, pid) → {boxes, small, medium, big}`
- `album(save, env, pid) → {sections: {tag, entries: {item, name, rarity, found, english?, islands}[], found, total}[], found, total, stickers}`

**Shops**
- `boutique(save, env, pid)`, `tiendita(save, env, pid) → ShopEntry[]` with `ShopEntry = {item, price, owned, name, kind, rarity, affordable, canBuy}`.
- `sellable(save, env, pid) → {item, name, rarity, qty, price, total}[]`
- `premios(save, env, pid) → {offers: CouponView[], mine: CouponInstance[]}`

**Mail and friends**
- `mailbox(save, pid) → {letters (newest first), unread}`
- `carinito(save, env, pid) → {canSend, targets, messages}`
- `friendInfo(save, env, pid, npc) → {npc, name, role, island, met, hearts, progress, talkedToday, canGift, knownLoves, reachable} | null`
- `friendList(save, env, pid)`: every friend, in catalog order.

**Parent area**
- `approvals(save) → {profileId, profileName, quest}[]`
- `premiosToDeliver(save)`
- `taskList(save, env) → {task, who, today}[]`
- `parentOverview(save, env) → ChildOverview[]`, each `{id, name, level, pearls, stars, streak, today: {done, pending, passed, open, total, claimed}, last7: {day, summary|null}[], stars7, pendingApprovals, premiosToDeliver, bonusStarsLeft}`.
