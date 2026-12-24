/**
 * The game façade: the single mutation surface for the UI, the engine bridge and the debug API.
 *
 *   const game = createGame({ storage: localStorage, data: CATALOGS });
 *   game.actions.completeQuest(id);            // → Result<…>
 *   game.store.subscribe(save => …);           // re-render
 *   game.bus.on(event => …);                   // toasts, fanfares, world effects
 *   selectors.hud(game.store.get(), game.env(), pid);
 *
 * Every action: builds a Ctx (time from the clock, the game day from the family's day start hour,
 * a seeded rng derived from the save so a reloaded game continues identically), runs the pure core
 * function inside ONE immer update, emits the collected GameEvents after the update committed, then
 * autosaves (debounced; at once after important events and parent actions; `flush()` on demand —
 * the app calls it on `visibilitychange`/`pagehide`).
 *
 * Actions on "the active profile" take no profile id; parent-area actions take one.
 * Actions never throw: logic errors are logged and returned as `{ ok: false, error: 'invalid' }`
 * (pass `strict: true` in tests to rethrow).
 */
import { produce, type Draft } from 'immer';
import { CONFIG } from './config';
import { fail, ok, type Ctx, type ErrorCode, type Result } from './ctx';
import type { Catalogs, GrapeWish, RoscaTop, TaskTemplate } from '../data/schema';
import type {
  AvatarSpec, BoxLoot, CouponDef, CouponInstance, DeviceSettings, EquippedOutfit, FamilyOptions, GameEvent, IslandId, ItemId,
  HomePlace, Letter, Ms, NpcId, OutfitSlot, PackId, PetSpeciesId, PlacedFurniture, ProfileId, ProfileStage, QuestId, QuestStatus, Reward, SaveFile,
  SessionResult, TaskDef, TaskId, Vec2,
} from './types';
import type { LearningApi } from './learning/api';
import { createNullLearning } from './learning';
import { createStore, type Store } from './store';
import { createBus, type Bus } from './events';
import { getProfile, summaryFor } from './common';
import { grantReward } from './economy';
import * as quests from './quests';
import * as world from './world';
import * as friends from './friends';
import * as shop from './shop';
import * as wardrobe from './wardrobe';
import * as boxes from './boxes';
import * as mail from './mail';
import * as team from './team';
import * as family from './family';
import * as siblings from './siblings';
import * as home from './home';
import * as cloud from './cloud';
import * as telescope from './telescope';
import * as fishing from './fishing';
import * as secrets from './secrets';
import * as potions from './potions';
import * as town from './town';
import * as library from './library';
import * as cinema from './cinema';
import * as games from './games';
import * as geodes from './geodes';
import * as race from './race';
import * as chimes from './chimes';
import * as bowling from './bowling';
import * as aguas from './aguas';
import * as bee from './bee';
import * as chats from './chats';
import * as grapes from './grapes';
import * as rosca from './rosca';
import * as photo from './photo';
import * as pet from './pet';
import { dyeItem } from './dye';
import { setWish } from './wishes';
import { openGift, type GiftInput } from './gifts';
import type { SurpriseInput } from './surprise';
import * as campaign from './campaign';
import { loadSave, newDeviceId, writeSave, exportCode as encodeSave, importCode as decodeSave, type LoadStatus, type StorageLike } from './save/persist';
import { newSave } from './save/defaults';
import { createRng, seedFrom } from './util/rng';
import { gameDay, makeEnv, type SelectorEnv } from './selectors';

export type { StorageLike, LoadStatus };

// ───────────── clock and scheduler ─────────────

export interface Clock { now(): Ms }

/** The device clock. The only place the game reads real time. */
export const systemClock: Clock = { now: () => Date.now() };

/** A clock the debug API and tests can set (`setTime`, `advanceDays`). */
export interface ManualClock extends Clock { set(ms: Ms): void; advance(ms: Ms): void }

export function createManualClock(start: Ms): ManualClock {
  let t = start;
  return { now: () => t, set: ms => { t = ms; }, advance: ms => { t += ms; } };
}

/** Timer used for the debounced autosave (defaults to the global setTimeout). */
export interface Scheduler { set(fn: () => void, ms: number): unknown; clear(handle: unknown): void }

const defaultScheduler: Scheduler | null = typeof setTimeout === 'function'
  ? { set: (fn, ms) => setTimeout(fn, ms), clear: h => clearTimeout(h as ReturnType<typeof setTimeout>) }
  : null;

// ───────────── options and the Game object ─────────────

export interface GameOptions {
  /** localStorage (or any StorageLike). null = play in memory only. */
  storage: StorageLike | null;
  data: Catalogs;
  clock?: Clock;
  /** Base seed for every action's rng (default: fixed; the save's device id and clock also feed it). */
  seed?: number | string;
  /** The learning engine (later layer). Default: the null engine (no study quests). */
  learning?: LearningApi;
  /** Autosave timer. null = no timer (only important events and `flush()` save). */
  scheduler?: Scheduler | null;
  /** Rethrow logic errors instead of logging them (tests). */
  strict?: boolean;
}

export interface Game {
  store: Store<SaveFile>;
  /**
   * Game events. The launch rollover runs inside `createGame`; its events (new day, Comodín toast,
   * auto-approved quests…) are replayed to every listener that subscribes before the first action.
   */
  bus: Bus;
  /**
   * How the save was loaded: 'new' | 'loaded' | 'recovered' (from the backup) | 'memory' (no storage,
   * or it could not be read: this session is never written to storage; tell the parent).
   */
  status: LoadStatus;
  clock: Clock;
  data: Catalogs;
  actions: GameActions;
  /** Selector environment for "now" (catalogs, game day, time in steps of `CONFIG.pet.clockStepMs`). Same object while those do not change. */
  env(): SelectorEnv;
  /** Write the save now if anything changed since the last write. */
  flush(): void;
  /** Flush, stop the autosave timer and drop bus/store listeners added through the game. */
  dispose(): void;
}

/** Input of `collectFind`: the spawn as defined in the island data (`FindSpawn`). */
export interface SpawnRef { id: string; items: readonly ItemId[]; chance?: number }

export interface GameActions {
  // ── loop ──
  /** Roll every profile over to the current day if needed (streak, carried approvals, new quests). Cheap and safe to call often (on launch, on resume, every minute). */
  tick(): Result<{ rolled: ProfileId[] }>;
  /** Count play time for the active profile (call about once a minute while the island is on screen; capped per call). */
  playTick(seconds: number): Result<{ minutesToday: number }>;

  // ── profiles ──
  /** Create a profile (first one becomes active); its day is built at once. `stage` = play style (default 'peque'). */
  createProfile(input: { name: string; avatar: AvatarSpec; stage?: ProfileStage }): Result<ProfileId>;
  /** Pick who plays (null = back to the profile picker). Builds that profile's day. */
  selectProfile(pid: ProfileId | null): Result;
  /** Parent: rename a profile. */
  renameProfile(pid: ProfileId, name: string): Result;
  /** Parent or creator: new look for a profile. */
  relookProfile(pid: ProfileId, avatar: AvatarSpec): Result;
  /** Parent: delete a profile for good (confirm first). Tasks only for it are paused and set back to everyone; its own goals (Mis metas) are deleted. */
  deleteProfile(pid: ProfileId): Result;
  /** Parent: change a player's play style ('peque' | 'grande'). Clears their own read-aloud choice. */
  setProfileStage(pid: ProfileId, stage: ProfileStage): Result;
  /** The active player's own read-aloud choice (the device `voice` setting still rules). See `selectors.readAloud`. */
  setReadAloud(on: boolean): Result;
  /** Mark a story / tutorial beat done for the active profile ('intro' also sets introDone). */
  setBeat(beat: string): Result;
  /** Store a small app flag on the active profile (null removes it). Reserved game keys are refused. */
  setFlag(key: string, value: number | string | boolean | null): Result;

  // ── Mi día ──
  /** "¡Ya lo hice!" on a life quest: pays at once, or waits for the parents (Esperando a papás). */
  completeQuest(questId: QuestId): Result<quests.CompleteResult>;
  /** "Hoy no" on a life quest (limited per day). */
  passQuest(questId: QuestId): Result;
  /** Claim ¡Día completo! (Cajita + pearls + star + XP). Call when `completeQuest` says `dayCompleteReady`. */
  claimDayComplete(): Result<Reward>;
  /** Mis metas ('grande' players only): add a goal for myself; today's list gains it at once. */
  addOwnTask(input: siblings.OwnTaskInput): Result<TaskDef>;
  /** Mis metas: remove one of my own goals (an open quest for it today goes; a done one stays paid). */
  removeOwnTask(taskId: TaskId): Result;
  /** Lumi's Regalo del día (once a day, 7-step cycle). */
  claimDailyGift(): Result<Reward>;

  // ── Estudio (docs/LEARNING.md §12: the lesson screen's calls) ──
  /**
   * Offer the loaded default packs to every LOCAL player (never a copy; never re-adding a pack a parent
   * turned off), then plan today's study quests for each of them whose quests of today hold no study
   * quest at all (the content arrived after the day was built), or that hold an open lesson whose
   * content is gone (`quests.offerAndPlan`). Safe to call often (the content loader calls it after
   * every load). `inUse`: study quests on screen right now (an open lesson screen); they belong to the
   * active player, the only one who can be in a lesson on this device, and are kept for them even
   * when their content is gone. Run-time only, never saved.
   */
  offerPacks(opts?: { inUse?: readonly QuestId[] }): Result<{ added: Record<ProfileId, PackId[]>; planned: ProfileId[] }>;
  /** One answered item of a lesson (`AnswerOutcome.record`): spaced repetition for the active player. `not_allowed` for a copy. */
  recordStudyAnswer(key: string, ok: boolean, firstTry: boolean): Result;
  /** The active player passed the last teach card of a skill (`step.lastOfSkill && step.skill`). */
  markTaught(skillRef: string): Result;
  /**
   * A lesson ended (`learning.summarize(...)`): stores the result and pays. `questId` = one of today's
   * study quests (`already_done` the second time), or null for extra practice (pearls + XP for the
   * first few per day, `extra: true`).
   */
  finishStudy(questId: QuestId | null, result: SessionResult): Result<{ reward: Reward; extra: boolean }>;
  /**
   * Parent: change a player's study plan. `packs` is merged per pack id ('all', unit ids, or [] = known
   * but off); `sessionsPerDay` is clamped to 0..5 and `questionsPerSession` to 4..20 (CONFIG.study).
   * Today's study quests follow: finished ones stay, open ones are replaced by a fresh plan so that
   * finished + open = the sessions per day (capped by the family's `maxStudyQuestsPerDay`).
   * For a player who lives on another device the change travels as a command.
   */
  setStudyPlan(profileId: ProfileId, patch: quests.StudyPlanPatch): Result;

  // ── island (from world events) ──
  /** Picked up a find at a spawn (pass the island's FindSpawn). Feeds collect Aventuras. */
  collectFind(spawn: SpawnRef): Result<world.CollectResult>;
  /** Shook a fruit tree (once a day per tree). `fruit` is the tree's fruit item. */
  shakeTree(spotId: string, fruit: ItemId): Result<world.ShakeResult>;
  /** Talked to a friend: dialogue lines to show; the first talk of the day pays friendship + XP. */
  talk(npc: NpcId): Result<friends.TalkResult>;
  /** Give one item to a friend (one paid gift per friend per day; also hands in "deliver" Aventuras). */
  giveGift(npc: NpcId, item: ItemId): Result<friends.GiftResult>;
  /** Plant a seed from the Mochila in a garden plot. */
  plantSeed(plotId: string, seed: ItemId): Result;
  /** Water a planted plot (once a day; each watered day grows one stage). */
  waterPlot(plotId: string): Result<{ stage: number; ripe: boolean }>;
  /** Harvest a ripe plot (2–3 produce into the Mochila and Álbum). */
  harvestPlot(plotId: string): Result<{ item: ItemId; qty: number }>;
  /** Reached a spot on the island (feeds "visit" Aventuras). Returns quests completed. */
  visitSpot(spotId: string): Result<QuestId[]>;
  /** Did an emote near a friend (feeds "emote" Aventuras). Returns quests completed. */
  emoteNear(npc: NpcId): Result<QuestId[]>;
  /** Hit the piñata (fiesta season, once a day). */
  hitPinata(): Result<world.PinataResult>;
  /** La Rosca de Reyes: it was adorned, cut and shared (pays once a day of its season). */
  shareRosca(input: { tops: (RoscaTop | null)[]; found: boolean }): Result<rosca.RoscaResult>;
  /** Las doce uvas: the twelfth grape was eaten (pays once a day of the party). */
  eatGrapes(): Result<grapes.GrapesResult>;
  /** Las doce uvas: the three wishes for the year that begins. */
  makeWishes(ids: string[]): Result<GrapeWish[]>;
  /** Gran Telescopio: joined every star of today's constellation `id` (once a day; written at once). */
  observeConstellation(id: string): Result<telescope.TelescopeResult>;
  /** Pesca: the catch in `slot` of the fishing spot is out of the water (once a day per slot; written at once). */
  catchFish(spot: string, slot: number): Result<fishing.CatchResult>;
  /** Pociones de Mora: brew a potion from the finds dropped in the cauldron (one entry per unit; written at once). */
  brewPotion(item: ItemId, used: ItemId[]): Result<potions.BrewResult>;
  /** Drink a bottle from the Mochila: its effect lasts 10 minutes (written at once). */
  drinkPotion(item: ItemId): Result<potions.DrinkResult>;
  /** End the potion's effect now (written at once). */
  stopPotion(): Result<null>;
  /** El pueblo: put pearls into a project (never more than is missing); saved at once. */
  giveToTown(id: town.TownId, amount: number): Result<town.TownPaid>;
  /** El pueblo: the active player has watched what stands now being built. */
  seeTown(id: town.TownId): Result<{ stage: number }>;
  /** Biblioteca Mágica: a story was read to the end, `right` of `of` questions at the first try (written at once). */
  finishStory(id: string, right: number, of: number): Result<library.StoryResult>;
  /** A story with chapters: the page they are on, the chapters they finished (each pays once) and their answers so far. */
  markStory(id: string, at: { page: number; chapter: number; right: number; of: number }): Result<library.MarkResult>;
  /** Today's runaway book was caught on the island (written at once). */
  catchBook(id: string): Result<library.CatchBookResult>;
  /** Cine Luciérnaga: a film was watched to the end, `right` of `of` questions at the first try (written at once). */
  finishFilm(id: string, right: number, of: number): Result<cinema.FilmResult>;
  /** Juegos de pensar, Escondidas (`'hide'`) and Mapas del tesoro (`'maps'`): a round of `id` at `level` was won (levels 1 … best + 1; pays today's reward once a day per game). */
  winGame<I extends games.LevelGameId>(id: I, level: number): Result<games.GameResult<I>>;
  /** Geodas: the three stones of a round are open (its gems, its stars, and what any small game pays). */
  winGeodes(round: geodes.GeodeRound): Result<geodes.GeodesResult>;
  /** Carrera de Planetitas: a race was finished (stars, planets that open, and what it pays). */
  finishRace(end: race.RaceEnd): Result<race.RaceResult>;
  /** Buy a cart with pearls (it becomes the chosen one), or choose one that is already theirs. Only a look. */
  buyRaceCart(cart: race.RaceCartId): Result<{ cart: race.RaceCartId; cost: number }>;
  chooseRaceCart(cart: race.RaceCartId): Result<{ cart: race.RaceCartId }>;
  /** Cristales que cantan: a song was played to its end; a round of the echo of `length` notes was repeated well. */
  finishSong(end: { song: string; misses: number }): Result<chimes.SongResult>;
  finishEcho(length: number): Result<{ best: number; record: boolean; reward: Reward }>;
  /** Boliche de Cuarzo: a game was played to its end (won or not). */
  finishBowling(end: bowling.BowlEnd): Result<bowling.BowlResult>;
  // ── Puesto de Aguas Frescas (core/aguas.ts) ──
  /** Every customer was served: hearts, the prize if the level was won, and what they paid goes into the piggy bank. */
  finishAguas(end: aguas.AguasEnd): Result<aguas.AguasResult>;
  /** Something for the stand, paid from the piggy bank (pretend pesos). */
  buyStand(id: aguas.StandId): Result<{ id: aguas.StandId; cost: number; caja: number }>;
  /** A shape of glass, paid with pearls (it becomes the chosen one), or one that is already theirs. */
  buyGlass(id: aguas.GlassId): Result<{ id: aguas.GlassId; cost: number }>;
  chooseGlass(id: aguas.GlassId): Result<{ id: aguas.GlassId }>;
  /** "Inventa tu agua": is this drink one of the secret recipes? (the first time it pays). */
  tryRecipe(drink: aguas.Drink): Result<{ recipe: aguas.RecipeId | null; first: boolean; reward: Reward }>;
  /** La abejita que deletrea (core/bee.ts): every word of a round was spelled, with so many wrong flowers. */
  winBee(level: bee.BeeRound, misses: number): Result<bee.BeeResult>;
  /** Pláticas en inglés (core/chats.ts): a chat was had to its end, with so many wrong answers. */
  finishChat(id: string, misses: number): Result<chats.ChatResult>;
  // ── El secreto del Faro (core/campaign.ts) ──
  /** The next chapter's opening was seen: its first step begins. */
  startChapter(): Result<{ chapter: number }>;
  /** The goal of the open step was reached on the island (its scene waits, also after closing the app). */
  storyReach(what: campaign.StoryReach): Result;
  /** Picked up the thing number `i` of the open step. */
  storyPick(i: number): Result<{ have: number; need: number }>;
  /** The scene of that step was seen to the end: its gift, the next step, or the end of the chapter with its prize. */
  sceneSeen(at: { chapter: number; step: number }): Result<{ ended: boolean }>;
  // ── Mi mascota (core/pet.ts) ──
  /** Choose an egg (only without a pet; for keeps). */
  petChoose(species: PetSpeciesId): Result<pet.PetChooseResult>;
  /** Open the egg once enough quests were done since it was chosen. */
  petHatch(): Result<pet.PetHatchResult>;
  /** Name or rename the pet (cleaned like a player's name). */
  petName(name: string): Result<{ name: string }>;
  /** Feed the pet: a food from the Mochila (used up), or Croquetas with null. */
  petFeed(item: ItemId | null): Result<pet.PetCareResult & { item: ItemId | null }>;
  /** Bath (Limpieza back to full). */
  petBathe(): Result<pet.PetCareResult>;
  /** A game of ball (+Alegría). */
  petPlay(): Result<pet.PetCareResult>;
  /** A caress (+a little Alegría, at any time). */
  petPat(): Result<pet.PetCareResult>;
  /** Put an owned outfit piece on the pet in a pet slot, or take it off with null. */
  petDress(slot: OutfitSlot, item: ItemId | null): Result<{ outfit: EquippedOutfit }>;
  /** The pet's daily gift (from Cariño level 3, once a game day). */
  petGift(): Result<{ reward: Reward }>;
  /** Fly the balloon to an unlocked island (in season). */
  travel(island: IslandId): Result;
  /** Remember where the player stands (call on pause / every few seconds while walking). */
  savePosition(pos: Vec2): Result;

  // ── shops ──
  /** Buy from today's Boutique, the Tiendita, Tito's Muebles or Castor's wallpapers and floors (outfit pieces, wallpapers and floors once only). */
  buy(item: ItemId, qty?: number): Result<{ spent: number }>;
  /** Sell finds to Tito: as many whole units as fit in today's basket ('limit_reached' when none fit). */
  sell(item: ItemId, qty?: number): Result<shop.SellResult>;
  /** Sell several finds in one tap ("vender todo"), in order, until the basket is full. Unknown or unsellable entries are skipped. */
  sellMany(list: { item: ItemId; qty: number }[]): Result<shop.SellManyResult>;
  /** Buy a real-life Premio with pearls (weekly limit). */
  buyCoupon(couponId: string): Result<CouponInstance>;
  /** Taller de color: paint an owned piece, a colour number per part (0 = its own colour); each newly coloured part costs pearls, all zeros is free. */
  dye(item: ItemId, parts: number[]): Result<{ spent: number; parts: number[] }>;
  /** "Lo quiero": put a heart on something the shops sell (three at most, `limit_reached`), or take it off. It comes to its shelf the next day. */
  wish(item: ItemId, on: boolean): Result<{ wishes: ItemId[] }>;

  // ── Ropa, cajas, colecciones ──
  /** Wear an owned outfit piece (also clears its "nuevo" mark; feeds "wear" Aventuras). */
  equip(item: ItemId): Result<{ slot: OutfitSlot; changed: boolean }>;
  /** Take off the piece in a slot. */
  unequip(slot: OutfitSlot): Result;
  /** Save the current look (append, or replace the one at `index`). Returns its index. */
  saveOutfit(name?: string, index?: number): Result<number>;
  /** Put on a saved look. */
  wearOutfit(index: number): Result;
  /** Delete a saved look. */
  deleteOutfit(index: number): Result;
  /** Open a gift box: pieces (no duplicates) + pearls. */
  openBox(boxId: string): Result<BoxLoot>;
  /** Claim a completed Colección's bonus (once). */
  claimCollection(collectionId: string): Result<Reward>;
  /** Clear "nuevo" marks (some items or all). */
  markSeen(items: ItemId[] | 'all'): Result;

  // ── Buzón ──
  /** Mark a letter read. */
  readLetter(letterId: string): Result;
  /** Take a letter's gift. */
  claimLetter(letterId: string): Result<Reward>;
  /** Throw away a letter (its gift must be claimed first). */
  deleteLetter(letterId: string): Result;
  /** Send a sibling today's Cariñito (one per sibling per day; `to` may be omitted when there is exactly one other profile). `message` picks one of the fixed messages. */
  sendCarinito(to?: ProfileId, message?: number): Result<Letter>;
  // ── Regalos (core/gifts.ts); each one is written at once ──
  /** Buy something for a sibling with my pearls, wrap it and send it: it waits at their door until they open it. */
  sendGift(toId: ProfileId, input: GiftInput): Result<{ letter: Letter; spent: number }>;
  /** Unwrap a present: the thing is mine. `pearls` > 0: I already had that piece and got its price instead. */
  openGift(letterId: string): Result<{ item: ItemId; pearls: number }>;
  /** A thank-you letter for an opened present (once each): one of the fixed phrases (`data.gifts.thanks`). For a parent's present there is no letter (null): they see it in the Zona de papás. */
  thankGift(letterId: string, phrase: number): Result<Letter | null>;

  // ── siblings ──
  /** Walk into a sibling's casita. The first visit of the day to them pays a little XP and leaves them a note. Feeds "visit_home" Aventuras. */
  visitSibling(ownerId: ProfileId): Result<{ first: boolean }>;

  // ── Mi casita (Decorar); every change is saved at once ──
  /**
   * Put an owned piece in the room, or in "Mi jardín" with `where: 'garden'` (needs a copy standing
   * in neither: `not_owned`). Without `at` it goes to the free spot nearest the middle (a tap in the
   * tray). `not_allowed` = it does not fit there (ask `selectors.placeCheck` why), `limit_reached` =
   * the place holds its most pieces (`room.placeMax`), `invalid` = a `where` that is neither place.
   */
  placeFurniture(item: ItemId, at?: home.FurnitureSpot, where?: HomePlace): Result<PlacedFurniture>;
  /** Drag a standing piece (in either place) somewhere else (`z`, `rot` and `wall` default to its own). The piece stays put when it does not fit. */
  moveFurniture(uid: string, to: Partial<home.FurnitureSpot> & { x: number }): Result<PlacedFurniture>;
  /** The turn button: the next quarter turn that fits where it stands (wall pieces do not turn). */
  turnFurniture(uid: string): Result<PlacedFurniture>;
  /** Guardar: the piece goes back to the Mochila (it stays owned). */
  storeFurniture(uid: string): Result<PlacedFurniture>;
  /** Guardar todo: every piece of the room (or of the garden) goes back to the Mochila. */
  storeAllFurniture(where?: HomePlace): Result<{ stored: number }>;
  /**
   * Papel tapiz / Piso: an owned 'wall' / 'floor' item, or null for the plain default; a key left out
   * stays. In the garden (`where: 'garden'`) `wall` holds an owned 'fence' and `floor` an owned 'ground'.
   */
  setRoomStyle(patch: { wall?: ItemId | null; floor?: ItemId | null }, where?: HomePlace): Result<{ wall: ItemId | null; floor: ItemId | null }>;
  /** Ampliar mi casita (Castor): the next room size for its pearls, from its level; the garden grows with it for free. */
  expandRoom(): Result<{ size: number; spent: number; moved: number; stored: number }>;

  // ── Faro ──
  /** Claim this profile's copy of a reached team milestone. */
  claimTeamMilestone(milestoneId: string): Result<Reward>;

  // ── Zona de papás ──
  /** True when `pin` is the parent PIN (no state change). */
  checkPin(pin: string): boolean;
  /** Set or change the 4-digit PIN. */
  setPin(pin: string): Result;
  /** A two-digit × two-digit multiplication to reset a forgotten PIN. */
  pinChallenge(): family.PinChallenge;
  /**
   * Answer the challenge. Without `newPin` only checks it; with `newPin` a right answer replaces the
   * PIN in one step (never a moment without one). `not_allowed` on a device in a family cloud.
   */
  resetPin(challenge: family.PinChallenge, answer: number, newPin?: string): Result;
  /** "Forgot the PIN" on a device in a family cloud: the family code; as `resetPin` (checks, or replaces the PIN in one step). */
  resetPinWithCode(code: string, newPin?: string): Result;
  /** First setup done (also creates the suggested Premios, inactive). */
  completeSetup(): Result;
  /** Create a task. */
  addTask(input: family.TaskInput): Result<TaskDef>;
  /** Edit a task (today's open quests follow; done ones never change). */
  updateTask(id: TaskId, patch: Partial<family.TaskInput>): Result<TaskDef>;
  /** Pause or resume a task. */
  setTaskActive(id: TaskId, active: boolean): Result;
  /** Delete a task. */
  deleteTask(id: TaskId): Result;
  /** Add a starter routine in one tap (skips tasks already there). Returns how many were added. */
  addRoutine(routineId: string, assignees?: TaskDef['assignees']): Result<number>;
  /** Add one suggested task. */
  addSuggestion(tpl: TaskTemplate, assignees?: TaskDef['assignees']): Result<TaskDef>;
  /** Approve a pending quest (pays, also for older days) or say "aún no" (approve = false). */
  approveQuest(pid: ProfileId, questId: QuestId, approve: boolean): Result<QuestStatus>;
  /** Approve every pending quest. Returns how many. */
  approveAll(): Result<number>;
  /** Change family options (approval default, passes, day start hour, quiet hours…). */
  setOptions(patch: Partial<FamilyOptions>): Result<FamilyOptions>;
  /** Create a Premio. */
  addCoupon(input: Omit<CouponDef, 'id'>): Result<CouponDef>;
  /** Edit a Premio (turn it on/off, price, weekly limit…). */
  updateCoupon(id: string, patch: Partial<Omit<CouponDef, 'id'>>): Result<CouponDef>;
  /** Delete a Premio. */
  deleteCoupon(id: string): Result;
  /** Mark a bought Premio as delivered in real life. */
  deliverCoupon(pid: ProfileId, instanceId: string): Result;
  /** Write a letter to one child or all (optional gift: up to 100 pearls and/or a Cajita). */
  sendLetter(to: ProfileId | 'all', input: family.ParentLetterInput): Result<Letter[]>;
  /** Regalo sorpresa (core/surprise.ts): a wrapped present at their door, free, from whom the parent says, today or on a later day (a secret until then). */
  sendSurprise(to: ProfileId | 'all', input: SurpriseInput): Result<Letter[]>;
  /** Give bonus stars with a note (1–5 per grant, 10 per child per day). Returns stars given. */
  grantBonusStars(pid: ProfileId, stars: number, note?: string): Result<number>;
  /** Import `remote/tasks.json` (the app fetches it). Idempotent by id. */
  applyRemoteFeed(feed: unknown): Result<{ tasks: number; letters: number }>;
  /** The backup text code of the whole save (no state change). */
  exportCode(): string;
  /** Replace the whole save with a backup code (confirm first). */
  importCode(code: string): Result;
  /** Erase everything and start over (confirm first). */
  resetGame(): Result;

  // ── device ──
  /** Sound, voice, quality, motion settings. */
  updateSettings(patch: Partial<DeviceSettings>): Result<DeviceSettings>;
  /** Remember that a tutorial tip was shown on this device. */
  markTipSeen(tip: string): Result;

  // ── Secretos (docs/GAME_DESIGN.md "Secretos") ──
  /** A secret was seen to its end (pays the first time; written at once). */
  seeSecret(id: string): Result<secrets.SecretResult>;
  /** A rubber duck was found: it goes to the pond. */
  findDuck(id: string): Result<secrets.DuckResult>;
  /** The Pato Enorme was seen arriving. */
  seeBigDuck(): Result<null>;
  /** An old boot from the Mochila for Don Pulpo. */
  giveBoot(): Result<{ boots: number; of: number }>;
  /** A pearl into the plaza's fountain: the next thing on the list happens. */
  throwPearl(): Result<secrets.WishResult>;

  // ── Modo foto (core/photo.ts) ──
  /** A photo was kept in the Álbum (`first`: the first one ever; `closer`: the friends it brought closer). */
  takePhoto(shot: photo.PhotoShot): Result<{ first: boolean; closer: NpcId[] }>;
  /** Buy a frame with pearls, once and for good. */
  buyPhotoFrame(id: string): Result<{ id: string; cost: number }>;

  // ── family cloud (docs/FAMILY_CLOUD.md; the network client src/app/cloud.ts calls these) ──
  /** "Crear código de familia": `POST /families` gave `code`; every player becomes local. Also "upload the family again" after `problem: 'gone'`. */
  cloudLink(code: string): Result<{ code: string }>;
  /** "Unirme con un código": `snapshot` = the listing with `data` for every non-deleted player. `limit_reached` / `locked` (newer version) / `invalid` change nothing. */
  cloudJoin(input: { code: string; snapshot: unknown }): Result<cloud.CloudJoinResult>;
  /** "Desconectar este dispositivo": copies go, local players stay. `not_allowed` while there is parked progress, unless `discardParked`. */
  cloudUnlink(opts?: { discardParked?: boolean }): Result;
  /** One round's step 3 (atomic): document merge, copies, deletes, moves, commands for local players, outbox upkeep. */
  cloudPull(snapshot: unknown): Result<cloud.CloudPullResult>;
  /** `PUT …/p/<id>` answered `{ rev }` for the upload whose fingerprint was `sum`. */
  cloudPushed(id: ProfileId, rev: number, sum: string): Result;
  /** `PUT …/doc` answered `{ rev }` for `body`. */
  cloudDocPushed(rev: number, body: string): Result;
  /** `PUT …/doc` answered 409 `{ rev, body }`: merge it, then push `selectors.cloudDocPush` again. */
  cloudMergeDoc(conflict: { rev: number; body: string }): Result<{ doc: cloud.DocMerge }>;
  /** `POST …/commands` succeeded for these ids. */
  cloudSent(ids: string[]): Result<number>;
  /** `DELETE …/p/<id>` succeeded. */
  cloudRemoved(id: ProfileId): Result;
  /** 'gone' (404 on the code), 'update', or null. */
  cloudProblem(problem: 'update' | 'gone' | null): Result;
  /** A player the client claimed on the server (bring here / use parked) becomes local with `data` at revision `rev`. */
  cloudAdopt(input: cloud.AdoptInput): Result;
  /** "Descartar" a player's parked progress. */
  cloudDropParked(id: ProfileId): Result;

  // ── debug ──
  /** Debug API only (`__shimu.dev.give`): grant a reward to a profile (default: the active one). */
  devGrant(reward: Reward, pid?: ProfileId): Result<Reward>;
}

/**
 * The game's bus. Events emitted while `createGame` boots (the launch rollover: new days, the
 * Comodín toast, auto-approved quests and their level-ups…) happen before the app can subscribe, so
 * they are kept and replayed to every listener that subscribes before the first action runs.
 */
interface BootBus extends Bus { endBoot(): void }

function createBootBus(): BootBus {
  const inner = createBus();
  let held: GameEvent[] | null = [];
  const replay = (fn: (e: GameEvent) => void, filter?: GameEvent['type']) => {
    for (const e of held ?? []) {
      if (filter && e.type !== filter) continue;
      try { fn(e); } catch (err) { console.error('[bus] listener failed', err); }
    }
  };
  return {
    emit(e) {
      if (held) held.push(e);
      inner.emit(e);
    },
    on(fn) {
      const off = inner.on(fn);
      replay(fn);
      return off;
    },
    onType(type, fn) {
      const off = inner.onType(type, fn);
      replay(fn as (e: GameEvent) => void, type);
      return off;
    },
    endBoot() { held = null; },
  };
}

/** Events after which the save is written at once instead of debounced. */
const IMPORTANT = new Set<GameEvent['type']>([
  'quest_done', 'quest_pending', 'day_complete', 'level_up', 'box_opened', 'island_unlocked', 'team_goal',
  'collection_complete', 'friend_level', 'letter', 'streak', 'room_expanded', 'story_chapter',
]);

// ───────────── createGame ─────────────

export function createGame(opts: GameOptions): Game {
  const clock = opts.clock ?? systemClock;
  const data = opts.data;
  const learning = opts.learning ?? createNullLearning();
  const scheduler = opts.scheduler === undefined ? defaultScheduler : opts.scheduler;
  const baseSeed = opts.seed ?? 'shimu';

  const loaded = loadSave(opts.storage, clock.now());
  // Storage that could not even be read at launch is never written this session: the save in memory
  // is a blank one and would overwrite the kids' real save if a later write went through.
  const storage = loaded.status === 'memory' ? null : opts.storage;
  const store = createStore<SaveFile>(loaded.save);
  const bus = createBootBus();

  // ── persistence ──
  let dirty = loaded.status === 'recovered';
  let timer: unknown = null;
  let saveFailing = false;
  /** The next write replaces whatever is stored (after resetGame / importCode). */
  let replaceStored = false;

  const writeNow = () => {
    if (timer !== null && scheduler) { scheduler.clear(timer); timer = null; }
    if (!dirty || !storage) return;
    const okWrite = writeSave(storage, store.get(), clock.now(), { guard: !replaceStored });
    if (okWrite) {
      dirty = false;
      saveFailing = false;
      replaceStored = false;
    } else if (!saveFailing) {
      saveFailing = true;
      bus.emit({ type: 'save_error', message: 'No se pudo guardar. Tu progreso sigue aquí mientras el juego esté abierto.' });
    }
  };

  const schedule = () => {
    if (!scheduler || !storage || timer !== null) return;
    timer = scheduler.set(() => { timer = null; writeNow(); }, CONFIG.persist.saveDebounceMs);
  };

  const unsubStore = store.subscribe(() => { dirty = true; schedule(); });

  // ── the action runner ──
  const strict = !!opts.strict;
  let readCounter = 0;
  let booting = false;

  function run<T>(name: string, fallback: T, fn: (s: SaveFile, ctx: Ctx) => T, important = false): T {
    if (!booting) bus.endBoot();
    const now = clock.now();
    const prev = store.get();
    const events: GameEvent[] = [];
    const ctx: Ctx = {
      now,
      day: gameDay(prev, now),
      rng: createRng(seedFrom(baseSeed, prev.deviceId, prev.updatedAt, now, name)),
      data,
      learning,
      emit: e => { events.push(e); },
    };
    let result: T = fallback;
    let next: SaveFile;
    try {
      next = produce(prev, (d: Draft<SaveFile>) => { result = fn(d as SaveFile, ctx); });
      if (next !== prev) {
        // logical clock: strictly increasing, so every change gets a fresh rng seed
        next = produce(next, (d: Draft<SaveFile>) => { d.updatedAt = Math.max(now, prev.updatedAt + 1); });
      }
    } catch (err) {
      if (strict) throw err;
      console.error(`[game] action ${name} failed`, err);
      return fallback;
    }
    if (next !== prev) store.replace(next);
    // a copy (a player of another device) is shown here silently: its own device celebrates
    for (const e of events) if (!cloud.aboutCopy(next, e)) bus.emit(e);
    if (important || events.some(e => IMPORTANT.has(e.type))) writeNow();
    return result;
  }

  const invalid = fail('invalid');
  /** A full-save action returning a Result. */
  const act = <T>(name: string, fn: (s: SaveFile, ctx: Ctx) => Result<T>, important = false): Result<T> =>
    run<Result<T>>(name, invalid as Result<T>, fn, important);

  /** An action on the active profile: resolves it and makes sure its day is current first. */
  const mine = <T>(name: string, fn: (s: SaveFile, ctx: Ctx, pid: ProfileId) => Result<T>, important = false): Result<T> =>
    act<T>(name, (s, ctx) => {
      const pid = s.activeProfile;
      if (!pid || !getProfile(s, pid)) return fail('not_found');
      quests.ensureDay(s, ctx, pid);
      const keep = chats.keepChats(s.profiles[pid], ctx.data, ctx.day); // today's two chats stay, whatever this changes
      const r = fn(s, ctx, pid);
      keep();
      campaign.settleStory(s, ctx, s.profiles[pid]);
      return r;
    }, important);

  /** An island-quest world event on the active profile. */
  const worldEvent = (name: string, ev: quests.IslandWorldEvent) =>
    mine<QuestId[]>(name, (s, ctx, pid) => ok(quests.islandEvent(s, ctx, pid, ev)));

  const okVoid = (): Result => ok(undefined);

  const actions: GameActions = {
    tick: () => act('tick', (s, ctx) => {
      const rolled: ProfileId[] = [];
      for (const pid of s.order) {
        const r = quests.ensureDay(s, ctx, pid);
        if (r.ok && r.value.rolled) rolled.push(pid);
      }
      return ok({ rolled });
    }),

    playTick: seconds => mine('playTick', (s, ctx, pid) => {
      const p = s.profiles[pid];
      const sec = Math.min(CONFIG.limits.playTickMaxSeconds, Math.max(0, Math.floor(Number(seconds) || 0)));
      const summary = summaryFor(p, ctx.day);
      if (sec > 0) {
        p.stats.playSeconds = (p.stats.playSeconds ?? 0) + sec;
        const carry = (p.stats.playCarry ?? 0) + sec;
        summary.minutes += Math.floor(carry / 60);
        p.stats.playCarry = carry % 60;
      }
      return ok({ minutesToday: summary.minutes });
    }),

    // profiles
    createProfile: input => act('createProfile', (s, ctx) => {
      const r = family.createProfile(s, ctx, input);
      // the packs known right now, so the first day already has its study quests
      if (r.ok) quests.offerAndPlan(s, ctx, r.value);
      return r;
    }, true),
    selectProfile: pid => act('selectProfile', (s, ctx) => family.setActiveProfile(s, ctx, pid), true),
    renameProfile: (pid, name) => act('renameProfile', (s, ctx) => cloud.routeRenameProfile(s, ctx, pid, name), true),
    relookProfile: (pid, avatar) => act('relookProfile', (s, ctx) => cloud.routeRelookProfile(s, ctx, pid, avatar), true),
    deleteProfile: pid => act('deleteProfile', (s, ctx) => family.deleteProfile(s, ctx, pid), true),
    setProfileStage: (pid, stage) => act('setProfileStage', (s, ctx) => cloud.routeSetProfileStage(s, ctx, pid, stage), true),
    setReadAloud: on => mine('setReadAloud', (s, ctx, pid) => siblings.setReadAloud(s, ctx, pid, on), true),
    setBeat: beat => mine('setBeat', (s, ctx, pid) => world.setBeat(s, ctx, pid, beat)),
    setFlag: (key, value) => mine('setFlag', (s, ctx, pid) => world.setFlag(s, ctx, pid, key, value)),

    // Mi día
    completeQuest: questId => mine('completeQuest', (s, ctx, pid) => quests.completeLifeQuest(s, ctx, pid, questId)),
    passQuest: questId => mine('passQuest', (s, ctx, pid) => quests.passQuest(s, ctx, pid, questId), true),
    claimDayComplete: () => mine('claimDayComplete', (s, ctx, pid) => quests.claimDayComplete(s, ctx, pid)),
    claimDailyGift: () => mine('claimDailyGift', (s, ctx, pid) => quests.claimDailyGift(s, ctx, pid), true),
    addOwnTask: input => mine('addOwnTask', (s, ctx, pid) => siblings.addOwnTask(s, ctx, pid, input), true),
    removeOwnTask: taskId => mine('removeOwnTask', (s, ctx, pid) => siblings.removeOwnTask(s, ctx, pid, taskId), true),

    // Estudio
    offerPacks: opts => act('offerPacks', (s, ctx) => {
      const added: Record<ProfileId, PackId[]> = {};
      const planned: ProfileId[] = [];
      const inUse = Array.isArray(opts?.inUse) ? opts.inUse : [];
      for (const pid of s.order) {
        if (!getProfile(s, pid) || !cloud.isLocal(s, pid)) continue;
        const r = quests.offerAndPlan(s, ctx, pid, pid === s.activeProfile ? { inUse } : undefined);
        if (!r.ok) continue;
        if (r.value.added.length) added[pid] = r.value.added;
        if (r.value.planned) planned.push(pid);
      }
      return ok({ added, planned });
    }),
    recordStudyAnswer: (key, right, firstTry) => mine('recordStudyAnswer', (s, ctx, pid) => {
      if (cloud.isCopy(s, pid)) return fail('not_allowed');
      if (typeof key !== 'string' || !key || key.length > CONFIG.study.keyMax) return fail('invalid');
      ctx.learning.recordAnswer(s.profiles[pid].learning, key, right === true, firstTry === true, ctx.day, ctx.now);
      return okVoid();
    }),
    markTaught: skillRef => mine('markTaught', (s, ctx, pid) => {
      if (cloud.isCopy(s, pid)) return fail('not_allowed');
      if (typeof skillRef !== 'string' || !skillRef || skillRef.length > CONFIG.study.keyMax) return fail('invalid');
      ctx.learning.markTaught(s.profiles[pid].learning, skillRef);
      return okVoid();
    }),
    finishStudy: (questId, result) => mine('finishStudy', (s, ctx, pid) => {
      if (cloud.isCopy(s, pid)) return fail('not_allowed');
      if (questId !== null && (typeof questId !== 'string' || !questId)) return fail('invalid');
      if (!isSessionResult(result)) return fail('invalid');
      return quests.finishStudy(s, ctx, pid, questId, result);
    }, true),
    setStudyPlan: (profileId, patch) => act('setStudyPlan', (s, ctx) => {
      const r = cloud.routeSetStudyPlan(s, ctx, profileId, patch);
      return r.ok ? okVoid() : r;
    }, true),

    // island
    collectFind: spawn => mine('collectFind', (s, ctx, pid) => {
      if (!spawn || typeof spawn.id !== 'string' || !Array.isArray(spawn.items)) return fail('invalid');
      return world.collectFind(s, ctx, pid, spawn.id, spawn.items, spawn.chance ?? 1);
    }),
    shakeTree: (spotId, fruit) => mine('shakeTree', (s, ctx, pid) => world.shakeTree(s, ctx, pid, spotId, fruit)),
    talk: npc => mine('talk', (s, ctx, pid) => friends.talk(s, ctx, pid, npc)),
    giveGift: (npc, item) => mine('giveGift', (s, ctx, pid) => friends.gift(s, ctx, pid, npc, item), true),
    plantSeed: (plotId, seed) => mine('plantSeed', (s, ctx, pid) => world.plantSeed(s, ctx, pid, plotId, seed)),
    waterPlot: plotId => mine('waterPlot', (s, ctx, pid) => world.waterPlot(s, ctx, pid, plotId)),
    harvestPlot: plotId => mine('harvestPlot', (s, ctx, pid) => world.harvestPlot(s, ctx, pid, plotId)),
    visitSpot: spotId => worldEvent('visitSpot', { type: 'visit', spot: spotId }),
    emoteNear: npc => worldEvent('emoteNear', { type: 'emote', npc }),
    hitPinata: () => mine('hitPinata', (s, ctx, pid) => world.hitPinata(s, ctx, pid), true),
    shareRosca: input => mine('shareRosca', (s, ctx, pid) => rosca.shareRosca(s, ctx, pid, input), true),
    eatGrapes: () => mine('eatGrapes', (s, ctx, pid) => grapes.eatGrapes(s, ctx, pid), true),
    makeWishes: ids => mine('makeWishes', (s, ctx, pid) => grapes.makeWishes(s, ctx, pid, ids), true),
    observeConstellation: id => mine('observeConstellation', (s, ctx, pid) => telescope.observeConstellation(s, ctx, pid, id), true),
    brewPotion: (item, used) => mine('brewPotion', (s, ctx, pid) => potions.brewPotion(s, ctx, pid, item, used), true),
    drinkPotion: item => mine('drinkPotion', (s, ctx, pid) => potions.drinkPotion(s, ctx, pid, item), true),
    stopPotion: () => mine('stopPotion', (s, ctx, pid) => potions.stopPotion(s, ctx, pid), true),
    giveToTown: (id, amount) => mine('giveToTown', (s, ctx, pid) => town.giveToTown(s, ctx, pid, id, amount), true),
    seeTown: id => mine('seeTown', (s, ctx, pid) => town.seeTown(s, ctx, pid, id)),
    finishStory: (id, right, of) => mine('finishStory', (s, ctx, pid) => library.finishStory(s, ctx, pid, id, right, of), true),
    markStory: (id, at) => mine('markStory', (s, ctx, pid) => library.markStory(s, ctx, pid, id, at), true),
    catchBook: id => mine('catchBook', (s, ctx, pid) => library.catchBook(s, ctx, pid, id), true),
    finishFilm: (id, right, of) => mine('finishFilm', (s, ctx, pid) => cinema.finishFilm(s, ctx, pid, id, right, of), true),
    seeSecret: id => mine('seeSecret', (s, ctx, pid) => secrets.seeSecret(s, ctx, pid, id), true),
    findDuck: id => mine('findDuck', (s, ctx, pid) => secrets.findDuck(s, ctx, pid, id), true),
    seeBigDuck: () => mine('seeBigDuck', (s, ctx, pid) => secrets.seeBigDuck(s, ctx, pid), true),
    giveBoot: () => mine('giveBoot', (s, ctx, pid) => secrets.giveBoot(s, ctx, pid), true),
    throwPearl: () => mine('throwPearl', (s, ctx, pid) => secrets.throwPearl(s, ctx, pid), true),
    takePhoto: shot => mine('takePhoto', (s, ctx, pid) => photo.takePhoto(s, ctx, pid, shot), true),
    buyPhotoFrame: id => mine('buyPhotoFrame', (s, ctx, pid) => photo.buyPhotoFrame(s, ctx, pid, id), true),
    catchFish: (spot, slot) => mine('catchFish', (s, ctx, pid) => fishing.catchFish(s, ctx, pid, spot, slot), true),
    winGame: (id, level) => mine('winGame', (s, ctx, pid) => games.winGame(s, ctx, pid, id, level), true),
    winGeodes: round => mine('winGeodes', (s, ctx, pid) => geodes.winGeodes(s, ctx, pid, round), true),
    finishRace: end => mine('finishRace', (s, ctx, pid) => race.finishRace(s, ctx, pid, end), true),
    buyRaceCart: cart => mine('buyRaceCart', (s, ctx, pid) => race.buyRaceCart(s, ctx, pid, cart), true),
    chooseRaceCart: cart => mine('chooseRaceCart', (s, ctx, pid) => race.chooseRaceCart(s, ctx, pid, cart)),
    finishSong: end => mine('finishSong', (s, ctx, pid) => chimes.finishSong(s, ctx, pid, end), true),
    finishEcho: length => mine('finishEcho', (s, ctx, pid) => chimes.finishEcho(s, ctx, pid, length), true),
    finishBowling: end => mine('finishBowling', (s, ctx, pid) => bowling.finishBowling(s, ctx, pid, end), true),
    finishAguas: end => mine('finishAguas', (s, ctx, pid) => aguas.finishAguas(s, ctx, pid, end), true),
    buyStand: id => mine('buyStand', (s, ctx, pid) => aguas.buyStand(s, ctx, pid, id), true),
    buyGlass: id => mine('buyGlass', (s, ctx, pid) => aguas.buyGlass(s, ctx, pid, id), true),
    chooseGlass: id => mine('chooseGlass', (s, ctx, pid) => aguas.chooseGlass(s, ctx, pid, id)),
    tryRecipe: drink => mine('tryRecipe', (s, ctx, pid) => aguas.tryRecipe(s, ctx, pid, drink), true),
    winBee: (level, misses) => mine('winBee', (s, ctx, pid) => bee.winBee(s, ctx, pid, level, misses), true),
    finishChat: (id, misses) => mine('finishChat', (s, ctx, pid) => chats.finishChat(s, ctx, pid, id, misses), true),
    startChapter: () => mine('startChapter', (s, ctx, pid) => campaign.startChapter(s, ctx, pid), true),
    storyReach: what => mine('storyReach', (s, ctx, pid) => campaign.storyReach(s, ctx, pid, what), true),
    storyPick: i => mine('storyPick', (s, ctx, pid) => campaign.storyPick(s, ctx, pid, i), true),
    sceneSeen: at => mine('sceneSeen', (s, ctx, pid) => campaign.sceneSeen(s, ctx, pid, at), true),
    petChoose: species => mine('petChoose', (s, ctx, pid) => pet.choosePet(s, ctx, pid, species), true),
    petHatch: () => mine('petHatch', (s, ctx, pid) => pet.hatchPet(s, ctx, pid), true),
    petName: name => mine('petName', (s, ctx, pid) => pet.namePet(s, ctx, pid, name), true),
    petFeed: item => mine('petFeed', (s, ctx, pid) => pet.feedPet(s, ctx, pid, item), true),
    petBathe: () => mine('petBathe', (s, ctx, pid) => pet.bathePet(s, ctx, pid), true),
    petPlay: () => mine('petPlay', (s, ctx, pid) => pet.playPet(s, ctx, pid), true),
    // caresses come in quick taps: the usual debounced save (and the flush on pagehide)
    petPat: () => mine('petPat', (s, ctx, pid) => pet.patPet(s, ctx, pid)),
    petDress: (slot, item) => mine('petDress', (s, ctx, pid) => pet.dressPet(s, ctx, pid, slot, item), true),
    petGift: () => mine('petGift', (s, ctx, pid) => pet.petDailyGift(s, ctx, pid), true),
    travel: island => mine('travel', (s, ctx, pid) => world.travel(s, ctx, pid, island)),
    savePosition: pos => mine('savePosition', (s, ctx, pid) => world.setPosition(s, ctx, pid, pos)),

    // shops
    buy: (item, qty = 1) => mine('buy', (s, ctx, pid) => shop.buyItem(s, ctx, pid, item, qty), true),
    sell: (item, qty = 1) => mine('sell', (s, ctx, pid) => shop.sellItem(s, ctx, pid, item, qty), true),
    sellMany: list => mine('sellMany', (s, ctx, pid) => shop.sellMany(s, ctx, pid, list), true),
    buyCoupon: couponId => mine('buyCoupon', (s, ctx, pid) => shop.buyCoupon(s, ctx, pid, couponId), true),
    dye: (item, parts) => mine('dye', (s, ctx, pid) => dyeItem(s, ctx, pid, item, parts), true),
    wish: (item, on) => mine('wish', (s, ctx, pid) => setWish(s, ctx, pid, item, on === true), true),

    // wardrobe, boxes, collections
    equip: item => mine('equip', (s, ctx, pid) => wardrobe.equip(s, ctx, pid, item)),
    unequip: slot => mine('unequip', (s, ctx, pid) => wardrobe.unequip(s, ctx, pid, slot)),
    saveOutfit: (name, index) => mine('saveOutfit', (s, ctx, pid) => wardrobe.saveOutfit(s, ctx, pid, name, index)),
    wearOutfit: index => mine('wearOutfit', (s, ctx, pid) => wardrobe.wearSavedOutfit(s, ctx, pid, index)),
    deleteOutfit: index => mine('deleteOutfit', (s, ctx, pid) => wardrobe.deleteSavedOutfit(s, ctx, pid, index)),
    openBox: boxId => mine('openBox', (s, ctx, pid) => boxes.openBox(s, ctx, pid, boxId)),
    claimCollection: id => mine('claimCollection', (s, ctx, pid) => wardrobe.claimCollection(s, ctx, pid, id), true),
    markSeen: items => mine('markSeen', (s, ctx, pid) => wardrobe.markSeen(s, ctx, pid, items)),

    // mail
    readLetter: id => mine('readLetter', (s, ctx, pid) => mail.readLetter(s, ctx, pid, id)),
    claimLetter: id => mine('claimLetter', (s, ctx, pid) => mail.claimLetterGift(s, ctx, pid, id), true),
    deleteLetter: id => mine('deleteLetter', (s, ctx, pid) => mail.deleteLetter(s, ctx, pid, id)),
    sendCarinito: (to, message = 0) => mine('sendCarinito', (s, ctx, pid) => {
      let target = to;
      if (target === undefined) {
        const others = s.order.filter(id => id !== pid && s.profiles[id]);
        if (others.length !== 1) return fail(others.length === 0 ? 'not_found' : 'invalid');
        target = others[0];
      }
      return cloud.routeSendCarinito(s, ctx, pid, target, message);
    }, true),
    sendGift: (toId, input) => mine('sendGift', (s, ctx, pid) => cloud.routeSendGift(s, ctx, pid, toId, input), true),
    openGift: id => mine('openGift', (s, ctx, pid) => openGift(s, ctx, pid, id), true),
    thankGift: (id, phrase) => mine('thankGift', (s, ctx, pid) => cloud.routeThankGift(s, ctx, pid, id, phrase), true),

    // siblings
    visitSibling: ownerId => mine('visitSibling', (s, ctx, pid) => {
      const r = cloud.routeVisitSibling(s, ctx, pid, ownerId);
      if (r.ok) quests.islandEvent(s, ctx, pid, { type: 'visit_home', owner: ownerId });
      return r;
    }),

    // Mi casita
    placeFurniture: (item, at, where) => mine('placeFurniture', (s, ctx, pid) => home.placeFurniture(s, ctx, pid, item, at, where), true),
    moveFurniture: (uid, to) => mine('moveFurniture', (s, ctx, pid) => home.moveFurniture(s, ctx, pid, uid, to), true),
    turnFurniture: uid => mine('turnFurniture', (s, ctx, pid) => home.turnFurniture(s, ctx, pid, uid), true),
    storeFurniture: uid => mine('storeFurniture', (s, ctx, pid) => home.storeFurniture(s, ctx, pid, uid), true),
    storeAllFurniture: where => mine('storeAllFurniture', (s, ctx, pid) => home.storeAllFurniture(s, ctx, pid, where), true),
    setRoomStyle: (patch, where) => mine('setRoomStyle', (s, ctx, pid) => home.setRoomStyle(s, ctx, pid, patch, where), true),
    expandRoom: () => mine('expandRoom', (s, ctx, pid) => home.expandRoom(s, ctx, pid), true),

    // lighthouse
    claimTeamMilestone: id => mine('claimTeamMilestone', (s, ctx, pid) => team.claimTeamMilestone(s, ctx, pid, id)),

    // parent area
    checkPin: pin => family.checkPin(store.get(), pin),
    setPin: pin => act('setPin', (s, ctx) => family.setPin(s, ctx, pin), true),
    pinChallenge: () => family.pinChallenge({
      now: clock.now(), day: gameDay(store.get(), clock.now()), data, learning, emit: () => {},
      rng: createRng(seedFrom(baseSeed, 'pin', clock.now(), readCounter++)),
    }),
    resetPin: (challenge, answer, newPin) => act('resetPin', (s, ctx) => family.resetPin(s, ctx, challenge, answer, newPin), true),
    resetPinWithCode: (code, newPin) => act('resetPinWithCode', (s, ctx) => family.resetPinWithCode(s, ctx, code, newPin), true),
    completeSetup: () => act('completeSetup', (s, ctx) => {
      family.seedCoupons(s, ctx);
      family.completeSetup(s);
      return okVoid();
    }, true),
    addTask: input => act('addTask', (s, ctx) => family.addTask(s, ctx, input), true),
    updateTask: (id, patch) => act('updateTask', (s, ctx) => family.updateTask(s, ctx, id, patch), true),
    setTaskActive: (id, active) => act('setTaskActive', (s, ctx) => family.setTaskActive(s, ctx, id, active), true),
    deleteTask: id => act('deleteTask', (s, ctx) => family.deleteTask(s, ctx, id), true),
    addRoutine: (routineId, assignees = 'all') => act('addRoutine', (s, ctx) => family.addRoutine(s, ctx, routineId, assignees), true),
    addSuggestion: (tpl, assignees = 'all') => act('addSuggestion', (s, ctx) => family.addSuggestion(s, ctx, tpl, assignees), true),
    approveQuest: (pid, questId, approve) => act('approveQuest', (s, ctx) => cloud.routeApproveQuest(s, ctx, pid, questId, approve), true),
    approveAll: () => act('approveAll', (s, ctx) => ok(cloud.routeApproveAll(s, ctx)), true),
    setOptions: patch => act('setOptions', (s, ctx) => family.setOptions(s, ctx, patch), true),
    addCoupon: input => act('addCoupon', (s, ctx) => family.addCoupon(s, ctx, input), true),
    updateCoupon: (id, patch) => act('updateCoupon', (s, ctx) => family.updateCoupon(s, ctx, id, patch), true),
    deleteCoupon: id => act('deleteCoupon', (s, ctx) => family.deleteCoupon(s, ctx, id), true),
    deliverCoupon: (pid, instanceId) => act('deliverCoupon', (s, ctx) => cloud.routeDeliverCoupon(s, ctx, pid, instanceId), true),
    sendLetter: (to, input) => act('sendLetter', (s, ctx) => cloud.routeSendLetter(s, ctx, to, input), true),
    sendSurprise: (to, input) => act('sendSurprise', (s, ctx) => cloud.routeSendSurprise(s, ctx, to, input), true),
    grantBonusStars: (pid, stars, note) => act('grantBonusStars', (s, ctx) => cloud.routeGrantBonusStars(s, ctx, pid, stars, note), true),
    applyRemoteFeed: feed => act('applyRemoteFeed', (s, ctx) => family.applyRemoteFeed(s, ctx, feed), true),
    exportCode: () => encodeSave(store.get()),
    importCode: code => {
      const r = decodeSave(code, clock.now());
      if (!r.ok) return fail(r.error);
      bus.endBoot();
      // a backup never brings a family-cloud link (persist.importCode leaves it out)
      store.replace(r.value);
      dirty = true;
      replaceStored = true;
      actions.tick();
      writeNow();
      return okVoid();
    },
    resetGame: () => {
      const now = clock.now();
      bus.endBoot();
      store.replace(newSave(now, newDeviceId(now)));
      dirty = true;
      replaceStored = true;
      writeNow();
      return okVoid();
    },

    // device
    updateSettings: patch => act('updateSettings', s => ok(family.updateSettings(s, patch)), true),
    markTipSeen: tip => act('markTipSeen', s => {
      if (typeof tip !== 'string' || !tip) return fail('invalid');
      family.markTipSeen(s, tip);
      return okVoid();
    }),

    // family cloud: every answer is written at once (a confirmation may follow right after)
    cloudLink: code => act('cloudLink', (s, ctx) => cloud.cloudLink(s, ctx, code), true),
    cloudJoin: input => act('cloudJoin', (s, ctx) => cloud.cloudJoin(s, ctx, input?.code, input?.snapshot), true),
    cloudUnlink: opts => act('cloudUnlink', (s, ctx) => cloud.cloudUnlink(s, ctx, opts), true),
    cloudPull: snapshot => act('cloudPull', (s, ctx) => cloud.cloudPull(s, ctx, snapshot), true),
    cloudPushed: (id, rev, sum) => act('cloudPushed', (s, ctx) => cloud.cloudPushed(s, ctx, id, rev, sum), true),
    cloudDocPushed: (rev, body) => act('cloudDocPushed', (s, ctx) => cloud.cloudDocPushed(s, ctx, rev, body), true),
    cloudMergeDoc: conflict => act('cloudMergeDoc', (s, ctx) => cloud.cloudMergeDoc(s, ctx, conflict), true),
    cloudSent: ids => act('cloudSent', (s, ctx) => cloud.cloudSent(s, ctx, ids), true),
    cloudRemoved: id => act('cloudRemoved', (s, ctx) => cloud.cloudRemoved(s, ctx, id), true),
    cloudProblem: problem => act('cloudProblem', (s, ctx) => cloud.cloudProblem(s, ctx, problem), true),
    cloudAdopt: input => act('cloudAdopt', (s, ctx) => cloud.cloudAdopt(s, ctx, input), true),
    cloudDropParked: id => act('cloudDropParked', (s, ctx) => cloud.cloudDropParked(s, ctx, id), true),

    // debug
    devGrant: (reward, pid) => act('devGrant', (s, ctx) => {
      const id = pid ?? s.activeProfile;
      if (!id) return fail('not_found');
      return grantReward(s, ctx, id, reward, 'other', 'dev');
    }, true),
  };

  // ── env cache ──
  let envCache: SelectorEnv | null = null;
  const env = (): SelectorEnv => {
    const e = makeEnv(store.get(), data, clock.now());
    // the same object while the day and the env's minute (`CONFIG.pet.clockStepMs`) do not change
    if (envCache && envCache.day === e.day && envCache.now === e.now && envCache.data === data) return envCache;
    envCache = e;
    return e;
  };

  // build today's quests for everyone right away (streak settled, approvals carried); the events of
  // this boot tick wait for the app's listeners (see createBootBus)
  booting = true;
  actions.tick();
  booting = false;

  const disposers: (() => void)[] = [unsubStore];
  return {
    store, bus, status: loaded.status, clock, data, actions, env,
    flush: () => { writeNow(); },
    dispose: () => {
      writeNow();
      for (const d of disposers) d();
      if (timer !== null && scheduler) { scheduler.clear(timer); timer = null; }
    },
  };
}

/** A lesson result as `learning.summarize` builds it (enough of it to store and pay safely). */
function isSessionResult(v: unknown): v is SessionResult {
  if (!v || typeof v !== 'object') return false;
  const r = v as Partial<SessionResult>;
  return typeof r.id === 'string' && !!r.id && typeof r.packId === 'string' && Array.isArray(r.skills) &&
    (r.mode === 'learn' || r.mode === 'review' || r.mode === 'exam') && (r.stars === 1 || r.stars === 2 || r.stars === 3) &&
    Number.isFinite(r.startedAt) && Number.isFinite(r.endedAt) && Number.isFinite(r.total) && Number.isFinite(r.firstTry) &&
    Array.isArray(r.answers);
}

/** Error codes a UI can map to kid-friendly Spanish. Re-exported for convenience. */
export type { ErrorCode, Result };
