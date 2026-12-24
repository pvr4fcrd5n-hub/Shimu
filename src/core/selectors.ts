/**
 * Read-only derived data for the UI and the app bridge. Every selector is a pure function of the
 * save (plus `SelectorEnv`: the catalogs and the game day) and never mutates it, so results can be
 * memoized by reference: the store uses immer, so an unchanged profile keeps its identity.
 *
 * Conventions: `pid` defaults to nothing — pass `save.activeProfile` (or use `activeProfile`).
 * Selectors return `null` / empty lists for an unknown profile instead of throwing.
 */
import { CONFIG } from './config';
import type { Ctx, ErrorCode } from './ctx';
import type { Catalogs } from '../data/schema';
import type {
  BoxInstance, BoxTier, CouponInstance, DayKey, DaySummary, EquippedOutfit, FurnitureSpec, IslandId, IslandQuest, ItemDef,
  ItemId, ItemKind, Letter, LifeQuest, Ms, NpcId, OutfitSlot, PackId, PlacedFurniture, Profile, ProfileId, ProfileStage, Quest,
  QuestId, QuestStatus, Rarity, Reward, RoomState, SaveFile, StudyMode, StudyQuest, SubjectId, TaskDef, AvatarSpec, Hex,
  PetNeed, PetSpeciesId, PetTrick, HomePlace, PotionEffect, Heroine, HeroineView, StoryFamilyView, StoryMark,
} from './types';
import { OUTFIT_SLOTS } from './types';
import { getProfile, shopTierOf } from './common';
import { levelGiftItem, levelProgress, type LevelProgress } from './economy';
import {
  DAILY_GIFT_STAT, dailyGiftPreview, dayCompleteStatus, isBoostQuest, passesLeft, sortTasks, storedDayTrusted, studyQuestCount, type DayCompleteStatus,
} from './quests';
import { canHitPinata, fiestaActive, islandViews, plotView, spawnItem, type IslandView, type PlotView, type SpawnInput, type SpawnView } from './world';
import {
  boutiqueStock, couponList, ownedOnce, pendingCoupons, sellBasket, sellPreview, sellPrice, sellQty, tienditaStock,
  type CouponView, type SellBasket, type SellManyResult, type StockEntry,
} from './shop';
import { rideShelf } from './rides';
import { townGivers, townOffers, townSeen, townState, type TownGiver, type TownId, type TownState } from './town';
import {
  checkSpot, expansionInfo, freeCopies, furnitureShopStock, gardenShopStock, gardenStyleShopStock, houseName, houseStage, npcServices as npcServiceList, PLACE_ERROR_TEXT, roomView,
  styleShopStock, type ExpansionInfo, type FurnitureSpot, type NpcService,
} from './home';
import { placedCount, placeMax, roomFeatures, type PlaceError, type RoomFeatures } from './room';
import { canGift, friendProgress, knownLoves, type FriendProgress } from './friends';
import { CARINITO_MESSAGES, canSendCarinitoTo, sentCarinitoTo, unreadCount } from './mail';
import {
  buildVisitCard, dayCompleteToday, ownTasksInfo, readAloudFor, roofOf, stageOf, type OwnTasksInfo, type VisitCard,
} from './siblings';
import { familyStars, lighthouseGlow, teamMilestones, type TeamMilestoneView } from './team';
import { collectionProgress, type CollectionProgress } from './wardrobe';
import { scheduledTasks, streakMilestone } from './streak';
import { bonusStarsLeft, pendingApprovals, type ApprovalItem } from './family';
import { createNullLearning, startedNow } from './learning';
import { createRng, seedFrom } from './util/rng';
import { addDays, dayKey, isDayKey, isQuietHour } from './util/time';
import { CLOUD_TEXT, isCopy } from './cloud/state';
import { cloudStatus, type CloudStatus } from './cloud/select';
import { discoveredList, telescopeReward, telescopeToday, type TelescopeToday } from './telescope';
import type { ConstellationDef, GiftGiver, StoryMeta } from '../data/schema';
import { fishingSpot, fishingToday, fishSpecies } from './fishing';
import { secretBookOf, whisperOf, type SecretBook } from './secrets';
import { owned } from './common';
import { dressed, drawnOutfit } from './dye';
import { isWished } from './wishes';
import { madeOf, pageOpen, partOf, partsStatus, potionOn, recipeReady, roomForBottle } from './potions';
import { chaptersDone, payFor, shelfOf, storyOpen, timesRead, wildBook } from './library';
import { filmPays, filmsOf, premiereFilm } from './cinema';
import { GAME_IDS, GEODES_GAME, GEODES_WON_STAT, HIDE_GAME, HIDES_WON_STAT, MAPS_GAME, MAPS_WON_STAT, gameInfo, type GameInfo } from './games';
import { GEMS, gemCount, gemDue, gemsFound, geodeStars, type GemId } from './geodes';
import { chimesInfo, type ChimesInfo } from './chimes';
import { bowlingInfo, type BowlingInfo } from './bowling';
import { here } from './arrive';
import { giverOf } from './surprise';
import { giftShelf, giftsLeft, giftsWaiting, siblingsWaiting, thanked, thanksText, wrapFor, type GiftRow, type WaitingGift } from './gifts';
import { aguasInfo, type AguasInfo } from './aguas';
import { beeInfo, type BeeInfo } from './bee';
import { chatsInfo, friendChat as chatOf, type ChatInfo, type ChatsInfo } from './chats';
export type { ChatInfo, ChatsInfo } from './chats';
import { grapesInfo, type GrapesInfo } from './grapes';
import { roscaInfo, type RoscaInfo } from './rosca';
import { RACE_STAT, hasRaceCart, raceCart, racePay, racePlanets, raceStars, type RaceCartId, type RacePay, type RacePlanetInfo } from './race';
import { storyBook, storyNow, type StoryBook, type StoryNow } from './campaign';
import {
  asksFor, bondProgress, eggProgress, favouriteOf, giftState, isPetSpecies, moodOf, needsAt, petFoods, petOutfit, petTricks,
  questsDone, todayLeft, type BondProgress, type PetFoodEntry, type PetGiftState, type PetMood, type PetTodayLeft,
} from './pet';

export { cloudAcks, cloudDocPush, cloudNeeds, cloudOutbox, cloudParked, cloudRequest, cloudStatus, cloudUploads } from './cloud/select';
export type { CloudOutgoing, CloudParkedInfo, CloudPlayerInfo, CloudRequest, CloudStatus, CloudUpload } from './cloud/select';

// ───────────── environment ─────────────

/**
 * What selectors need besides the save: the catalogs, the current game day and, from `makeEnv`,
 * the moment it was made (`now`, in steps of `CONFIG.pet.clockStepMs`: Mi mascota's needs go down
 * with real time). Without `now`, selectors that need the time use the save's last change.
 */
export interface SelectorEnv { data: Catalogs; day: DayKey; now?: Ms }

/**
 * The game day for a moment: the local day (rolling over at the family's `dayStartHour`), but never
 * earlier than a day a profile already reached — if the device clock goes backwards the game stays
 * on the latest day instead of replaying an earlier one (no double pay, nothing rebuilt).
 * Exception: a built day far ahead of a clock that has stayed behind it past a short grace is a
 * clock error (the clock had jumped forward), so it no longer holds the game (`storedDayTrusted`).
 */
export function gameDay(save: SaveFile, now: Ms): DayKey {
  let day = dayKey(now, save.family.options.dayStartHour);
  for (const pid of save.order) {
    // a copy's day comes from its own device's clock: it never moves this device's day
    if (isCopy(save, pid)) continue;
    const p = save.profiles[pid];
    const d = p?.day.day;
    if (d && isDayKey(d) && d > day && storedDayTrusted(save, p, now)) day = d;
  }
  return day;
}

export function makeEnv(save: SaveFile, data: Catalogs, now: Ms): SelectorEnv {
  return { data, day: gameDay(save, now), now: envNow(now) };
}

/** The time a selector environment carries: `now` rounded down to a step of `CONFIG.pet.clockStepMs`. */
export const envNow = (now: Ms): Ms => Math.floor(now / CONFIG.pet.clockStepMs) * CONFIG.pet.clockStepMs;

const NULL_LEARNING = createNullLearning();

/** A Ctx for read-only core helpers (no events, deterministic rng). */
function readCtx(env: SelectorEnv): Ctx {
  return {
    now: 0, day: env.day, rng: createRng(seedFrom('view', env.day)), data: env.data, learning: NULL_LEARNING,
    emit: () => {},
  };
}

/** Cache the last result while every argument is the same reference (for `useGame`-style hooks). */
export function memoLast<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  let lastArgs: A | null = null;
  let last: R;
  return (...args: A) => {
    if (lastArgs && lastArgs.length === args.length && lastArgs.every((a, i) => Object.is(a, args[i]))) return last;
    last = fn(...args);
    lastArgs = args;
    return last;
  };
}

const itemOf = (env: SelectorEnv, id: ItemId): ItemDef | undefined =>
  Object.prototype.hasOwnProperty.call(env.data.items, id) ? env.data.items[id] : undefined;

// ───────────── profiles ─────────────

export function activeProfile(save: SaveFile): Profile | null {
  return save.activeProfile ? getProfile(save, save.activeProfile) ?? null : null;
}

export interface ProfileCard {
  id: ProfileId; name: string; avatar: AvatarSpec; outfit: EquippedOutfit; level: number; active: boolean;
  /** Play style: 'peque' (new reader, read aloud) or 'grande' (to-do list, Mis metas). */
  stage: ProfileStage;
  /** Played on this device (always true when the family cloud is not linked); false = a copy of another device's player. */
  here: boolean;
  /** For a copy: when its device last uploaded it, on this device's clock (show "hace 2 h" with `now - seenAt`); null otherwise. */
  seenAt: Ms | null;
}

function cardOf(save: SaveFile, p: Profile): ProfileCard {
  const copy = isCopy(save, p.id);
  return {
    id: p.id, name: p.name, avatar: p.avatar, outfit: dressed(save, p.id), level: p.level, active: save.activeProfile === p.id, stage: stageOf(p),
    here: !copy, seenAt: copy ? save.cloud?.seen[p.id]?.at ?? null : null,
  };
}

/** Profiles in display order (profile picker). */
export function profileList(save: SaveFile): ProfileCard[] {
  return save.order.filter(id => save.profiles[id]).map(id => cardOf(save, save.profiles[id]));
}

/** The other profiles (the siblings strolling on the island, Cariñito targets), in display order. */
export function otherProfiles(save: SaveFile, pid: ProfileId | null): ProfileCard[] {
  return profileList(save).filter(c => c.id !== pid);
}

// ───────────── level, wallet, streak ─────────────

export interface LevelInfo extends LevelProgress { xp: number }

export function levelInfo(p: Profile): LevelInfo {
  return { ...levelProgress(p.xp), level: p.level, xp: p.xp };
}

/** The next level gift a player can look forward to ("Regalo del nivel 15"). */
export interface LevelGiftInfo { level: number; item: ItemId; name: string }

/** The gift piece of the next gift level above the player's level; null after the last one. */
export function nextLevelGift(save: SaveFile, env: Pick<SelectorEnv, 'data'>, pid: ProfileId): LevelGiftInfo | null {
  const p = getProfile(save, pid);
  if (!p) return null;
  for (const g of [...CONFIG.levels.gifts].sort((a, b) => a.level - b.level)) {
    if (g.level <= p.level) continue;
    const item = levelGiftItem(env.data, g.level);
    if (item) return { level: g.level, item, name: env.data.items[item]!.name };
  }
  return null;
}

/** What reaching `level` opens besides its reward (for the level-up card): a shop tier, a bigger casita. */
export interface LevelNews { shops: boolean; room: boolean }

export function levelNews(level: number): LevelNews {
  return {
    shops: level > 1 && CONFIG.levels.shopTiers.includes(level),
    room: CONFIG.room.expansions.some(e => e.level === level),
  };
}

export interface StreakInfo {
  current: number;
  best: number;
  /** Comodines held. */
  freezes: number;
  /** Today already counts for the streak. */
  countedToday: boolean;
  /** Next streak length that pays, and what. */
  next: { days: number; boxes: BoxTier[]; sticker?: string } | null;
}

export function streakInfo(save: SaveFile, env: SelectorEnv, pid: ProfileId): StreakInfo | null {
  const p = getProfile(save, pid);
  if (!p) return null;
  const s = p.streak;
  let next: StreakInfo['next'] = null;
  for (let d = s.current + 1; d <= s.current + 60; d++) {
    const m = streakMilestone(d);
    if (m) { next = { days: m.days, boxes: m.boxes.slice(), ...(m.sticker ? { sticker: m.sticker } : {}) }; break; }
  }
  return { current: s.current, best: s.best, freezes: s.freezes, countedToday: s.lastDay === env.day, next };
}

// ───────────── Mi día ─────────────

export interface LifeRow {
  quest: LifeQuest;
  /** From the task (null = any time). Use it to group Tareas de hoy into mañana / tarde / noche. */
  timeOfDay: 'manana' | 'tarde' | 'noche' | null;
  /** A pending quest from an earlier day still waiting for the parents. */
  carried: boolean;
}

export interface QuestLog {
  day: DayKey;
  /** The profile's quest list is not built for the game day yet (call `actions.tick()`). */
  stale: boolean;
  /** Tareas de hoy, in the design's order (mañana, tarde, noche, any time; then creation); carried-over pending ones last. */
  life: LifeRow[];
  /** Estudio (later layer; empty in v1). */
  study: StudyQuest[];
  /** Aventuras, in order. */
  island: IslandQuest[];
  passesLeft: number;
  status: DayCompleteStatus;
  /**
   * "Ya terminaste por hoy": the real-life day is claimed (or there was nothing to do). Aventuras are
   * optional island play and never hold this back.
   */
  allDone: boolean;
}

const byOrder = (a: Quest, b: Quest) => a.order - b.order;

export function questLog(save: SaveFile, env: SelectorEnv, pid: ProfileId): QuestLog | null {
  const p = getProfile(save, pid);
  if (!p) return null;
  const ctx = readCtx(env);
  const quests = p.day.quests;
  const life = quests.filter((q): q is LifeQuest => q.kind === 'life')
    .map(q => ({
      quest: q,
      timeOfDay: save.family.tasks[q.taskId]?.timeOfDay ?? null,
      carried: q.day !== p.day.day,
    }))
    .sort((a, b) => Number(a.carried) - Number(b.carried) || (a.carried ? a.quest.day.localeCompare(b.quest.day) : 0) || byOrder(a.quest, b.quest));
  const study = quests.filter((q): q is StudyQuest => q.kind === 'study').sort(byOrder);
  const island = quests.filter((q): q is IslandQuest => q.kind === 'island').sort(byOrder);
  const status = dayCompleteStatus(save, ctx, pid);
  return {
    day: env.day,
    stale: p.day.day !== env.day,
    life, study, island,
    passesLeft: passesLeft(save, ctx, pid),
    status,
    allDone: status.claimed || status.total === 0,
  };
}

export interface DayProgress {
  /** Real (life/study) quests of today that are done, waiting or passed. */
  settled: number;
  total: number;
  /** 0..1 for the progress bar. */
  pct: number;
  /** Día completo can be claimed now. */
  ready: boolean;
  claimed: boolean;
  /** The player's own goals ("Mis metas") still open today: they never block Día completo. */
  ownOpen: number;
  /** Pearls / stars earned today so far. */
  today: DaySummary | null;
}

export function dayProgress(save: SaveFile, env: SelectorEnv, pid: ProfileId): DayProgress | null {
  const p = getProfile(save, pid);
  if (!p) return null;
  const st = dayCompleteStatus(save, readCtx(env), pid);
  const settled = st.done + st.pending + st.passed;
  return {
    settled, total: st.total, pct: st.total ? settled / st.total : 0,
    ready: st.ready, claimed: st.claimed, ownOpen: st.open - st.neededOpen - st.extraOpen, today: p.history[env.day] ?? null,
  };
}

export interface DailyGiftInfo {
  claimed: boolean;
  /** What the next claim gives. */
  preview: Reward;
  /** Position in the 7-step cycle (0–6) of the next claim. */
  step: number;
  cycle: Reward[];
}

export function dailyGift(save: SaveFile, env: SelectorEnv, pid: ProfileId): DailyGiftInfo | null {
  const p = getProfile(save, pid);
  if (!p) return null;
  const n = p.stats[DAILY_GIFT_STAT] ?? 0;
  return {
    claimed: p.day.day === env.day && p.day.dailyGiftClaimed,
    preview: dailyGiftPreview(save, pid),
    step: n % CONFIG.dailyGift.length,
    cycle: CONFIG.dailyGift.map(r => ({ ...r, ...(r.boxes ? { boxes: r.boxes.slice() } : {}) })),
  };
}

/** The one thing the HUD's big button suggests. */
export type NextStep =
  | { kind: 'daily_gift' }
  | { kind: 'day_complete' }
  | { kind: 'quest'; quest: Quest }
  /** El secreto del Faro: something to do, a chapter to open or a scene to see. */
  | { kind: 'story'; now: StoryNow }
  | { kind: 'boxes'; count: number }
  | { kind: 'claim'; what: 'lighthouse' | 'collection' | 'letter'; id: string }
  | { kind: 'done' };

export function nextStep(save: SaveFile, env: SelectorEnv, pid: ProfileId): NextStep {
  const p = getProfile(save, pid);
  if (!p) return { kind: 'done' };
  const log = questLog(save, env, pid)!;
  if (!log.stale && !p.day.dailyGiftClaimed) return { kind: 'daily_gift' };
  if (log.status.ready) return { kind: 'day_complete' };
  const life = log.life.find(r => !r.carried && r.quest.status === 'open');
  if (life) return { kind: 'quest', quest: life.quest };
  const study = log.study.find(q => q.status === 'open');
  if (study) return { kind: 'quest', quest: study };
  const story = storyNow(save, readCtx(env), pid);
  if (story && (story.state === 'going' || story.state === 'ready')) return { kind: 'story', now: story };
  const island = log.island.find(q => q.status === 'open');
  if (island) return { kind: 'quest', quest: island };
  if (p.boxes.length) return { kind: 'boxes', count: p.boxes.length };
  const ctx = readCtx(env);
  const milestone = teamMilestones(save, ctx, pid).find(m => m.reached && !m.claimed);
  if (milestone) return { kind: 'claim', what: 'lighthouse', id: milestone.id };
  const col = collectionProgress(save, ctx, pid).find(c => c.complete && !c.claimed);
  if (col) return { kind: 'claim', what: 'collection', id: col.id };
  const letter = p.mailbox.find(l => !l.claimed && here(l));
  if (letter) return { kind: 'claim', what: 'letter', id: letter.id };
  return { kind: 'done' };
}

// ───────────── Estudio ─────────────

/**
 * Identifies one study quest's lesson exactly (id + what it asks for). A study quest's id can be
 * reused after a re-plan (`setStudyPlan`), so lesson drafts are keyed by this, never by the id alone.
 * The number of questions is NOT part of it: a lesson already begun keeps the questions it was built
 * with when a parent changes that number (its draft holds them).
 */
export function studyQuestKey(q: Pick<StudyQuest, 'id' | 'packId' | 'skills' | 'mode'>): string {
  return `${q.id}|${q.packId}|${q.mode}|${q.skills.join(',')}`;
}

/** One study quest card (Mi día → Estudio, the lesson screen's header). */
export interface StudyCard {
  id: QuestId;
  /** `studyQuestKey(quest)`: the key for lesson drafts. */
  key: string;
  title: string;
  /** The pack's title. */
  subtitle?: string;
  icon: string;
  subject: SubjectId;
  packId: PackId;
  skills: string[];
  mode: StudyMode;
  questions: number;
  /** Teacher friend who gives the lesson (empty when the catalog has none). */
  npc: NpcId;
  npcName: string;
  status: QuestStatus;
  /** Stars (1-3) and exam grade (0-10) of the finished lesson; null while open. */
  stars: 1 | 2 | 3 | null;
  grade: number | null;
  /** What it pays when open; what it paid when done. */
  reward: Reward;
  /** A "Refuerzo" of today: a lesson more of a subject, on top of the plan. */
  extra: boolean;
  /** The quest itself (for `finishStudy(quest.id, …)` and `learning.buildSession(profile, quest, …)`). */
  quest: StudyQuest;
}

export interface StudyTodayInfo {
  day: DayKey;
  cards: StudyCard[];
  open: number;
  done: number;
  /** How many study quests the plan gives a day (sessions per day, capped by the family rule). */
  perDay: number;
  /** Extra practice (a lesson without a quest) still pays pearls + XP today, and how many more times. */
  extraPays: boolean;
  extraLeft: number;
  /** What one paid extra practice gives. */
  extraReward: Reward;
}

/** The player's study quests of today, in order, with what a card needs. */
export function studyToday(save: SaveFile, env: SelectorEnv, pid: ProfileId): StudyTodayInfo | null {
  const p = getProfile(save, pid);
  if (!p) return null;
  const current = p.day.day === env.day;
  const quests = current ? p.day.quests.filter((q): q is StudyQuest => q.kind === 'study' && q.day === env.day).sort(byOrder) : [];
  const cards = quests.map((q): StudyCard => {
    const npc = q.npc && Object.prototype.hasOwnProperty.call(env.data.npcs, q.npc) ? env.data.npcs[q.npc] : undefined;
    return {
      id: q.id, key: studyQuestKey(q), title: q.title, ...(q.subtitle ? { subtitle: q.subtitle } : {}), icon: q.icon,
      subject: q.subject, packId: q.packId, skills: q.skills.slice(), mode: q.mode, questions: q.questions,
      npc: q.npc, npcName: npc?.name ?? '', status: q.status,
      stars: q.status === 'done' && q.result ? q.result.stars : null,
      grade: q.status === 'done' && q.result && typeof q.result.grade === 'number' ? q.result.grade : null,
      reward: q.reward, extra: isBoostQuest(q), quest: q,
    };
  });
  const used = current ? p.day.extraSessions : 0;
  const extraLeft = Math.max(0, CONFIG.study.maxPaidExtraPerDay - used);
  return {
    day: env.day, cards,
    open: cards.filter(c => c.status === 'open').length,
    done: cards.filter(c => c.status === 'done').length,
    perDay: studyQuestCount(save, p),
    extraPays: extraLeft > 0, extraLeft,
    extraReward: { pearls: CONFIG.study.extraPearls, xp: CONFIG.study.extraXp },
  };
}

/** A player's study plan as the parent pages need it (pack titles and progress: `app.learning`). */
export interface StudyPlanInfo {
  /** packId → 'all', unit ids, or [] (known but turned off). */
  packs: Record<PackId, 'all' | string[]>;
  sessionsPerDay: number;
  questionsPerSession: number;
  /** The family rule (Opciones) that caps the study quests of a day. */
  maxStudyQuestsPerDay: number;
  /** Study quests a day after the cap: min(sessionsPerDay, maxStudyQuestsPerDay). */
  perDay: number;
  limits: { sessionsPerDay: { min: number; max: number }; questionsPerSession: { min: number; max: number } };
  /** Played on this device (false = a copy: the change travels to its device). */
  here: boolean;
  /** Packs a parent started without waiting for the one before (which packs wait: `app.learning.packWaitsFor`). */
  startedNow: PackId[];
}

export function studyPlanInfo(save: SaveFile, _env: SelectorEnv, pid: ProfileId): StudyPlanInfo | null {
  const p = getProfile(save, pid);
  if (!p) return null;
  const c = CONFIG.study;
  const packs: Record<PackId, 'all' | string[]> = {};
  for (const [id, units] of Object.entries(p.study.packs ?? {})) packs[id] = units === 'all' ? 'all' : Array.isArray(units) ? units.slice() : [];
  return {
    packs,
    sessionsPerDay: p.study.sessionsPerDay,
    questionsPerSession: p.study.questionsPerSession,
    maxStudyQuestsPerDay: save.family.options.maxStudyQuestsPerDay,
    perDay: studyQuestCount(save, p),
    limits: {
      sessionsPerDay: { min: c.sessionsPerDayMin, max: c.sessionsPerDayMax },
      questionsPerSession: { min: c.questionsMin, max: c.questionsMax },
    },
    here: !isCopy(save, pid),
    startedNow: Object.keys(packs).filter(id => startedNow(p, id)),
  };
}

// ───────────── HUD badges ─────────────

export interface Badges {
  /** Open Tareas de hoy + Estudio (Mi día button). */
  quests: number;
  /** Open Aventuras. */
  adventures: number;
  /** Letters unread or with an unclaimed gift (Buzón). */
  mail: number;
  /** New outfit pieces not looked at yet (Ropa). */
  wardrobe: number;
  /** New non-outfit items (Mochila; furniture, wallpapers, floors, fences and grounds included). */
  bag: number;
  /** New indoor furniture, wallpapers and floors not looked at yet (Decorar; also counted in `bag`). */
  room: number;
  /** New garden pieces, fences and grounds not looked at yet (Jardín; also counted in `bag`). */
  garden: number;
  /** Unopened gift boxes. */
  boxes: number;
  /** Team milestones this profile can claim (Faro). */
  lighthouse: number;
  /** Complete collections with an unclaimed bonus. */
  collections: number;
  dailyGift: boolean;
  dayComplete: boolean;
  /** Mi mascota: `show` once its button belongs on screen (a pet or an egg, or a first finished
   *  quest); `dot` while something waits there (an egg to choose or to open, a wish, its gift). */
  pet: { show: boolean; dot: boolean };
  /** Pociones de Mora: 1 only as a first invitation (nothing brewed yet and a recipe is ready), else 0. */
  potions: number;
}

export function badges(save: SaveFile, env: SelectorEnv, pid: ProfileId): Badges | null {
  const p = getProfile(save, pid);
  if (!p) return null;
  const ctx = readCtx(env);
  const today = p.day.day === env.day;
  const open = (q: Quest) => today && q.day === env.day && q.status === 'open';
  let wardrobe = 0, bag = 0, room = 0, garden = 0;
  for (const id of p.fresh) {
    const kind = itemOf(env, id)?.kind;
    if (kind === 'outfit') wardrobe++; else bag++;
    const def = itemOf(env, id);
    if (kind === 'fence' || kind === 'ground' || (kind === 'furniture' && def?.furniture?.outdoor)) garden++;
    else if (kind === 'furniture' || kind === 'wall' || kind === 'floor') room++;
  }
  return {
    quests: p.day.quests.filter(q => q.kind !== 'island' && open(q)).length,
    adventures: p.day.quests.filter(q => q.kind === 'island' && open(q)).length,
    mail: unreadCount(save, pid),
    wardrobe, bag, room, garden,
    boxes: p.boxes.length,
    lighthouse: teamMilestones(save, ctx, pid).filter(m => m.reached && !m.claimed).length,
    collections: collectionProgress(save, ctx, pid).filter(c => c.complete && !c.claimed).length,
    dailyGift: today && !p.day.dailyGiftClaimed,
    dayComplete: dayCompleteStatus(save, ctx, pid).ready,
    pet: petBadge(save, env, p),
    potions: potionsBadge(p, env),
  };
}

function potionsBadge(p: Profile, env: SelectorEnv): number {
  const book = env.data.potions;
  if (!book || Object.values(p.potions?.made ?? {}).some(n => n > 0)) return 0;
  return book.recipes.some(r => recipeReady(p, env.data, r)) ? 1 : 0;
}

function petBadge(save: SaveFile, env: SelectorEnv, p: Profile): Badges['pet'] {
  const info = pet(save, env, p.id);
  // a stored pet this version cannot show (a newer version's species): no button, and no new egg over it
  if (info.state === 'none' && p.pet) return { show: false, dot: false };
  if (info.state === 'none') { const show = p.level >= 2 || questsDone(p) >= 1; return { show, dot: show }; }
  if (info.state === 'egg') return { show: true, dot: !!info.egg?.ready };
  return { show: true, dot: info.asks !== null || info.gift === 'ready' };
}

/** Everything the always-visible HUD shows, in one object. */
export interface HudInfo {
  profile: ProfileCard;
  pearls: number;
  stars: number;
  level: LevelInfo;
  streak: StreakInfo;
  badges: Badges;
  next: NextStep;
}

export function hud(save: SaveFile, env: SelectorEnv, pid: ProfileId): HudInfo | null {
  const p = getProfile(save, pid);
  if (!p) return null;
  return {
    profile: profileList(save).find(c => c.id === pid)!,
    pearls: p.wallet.pearls,
    stars: p.wallet.stars,
    level: levelInfo(p),
    streak: streakInfo(save, env, pid)!,
    badges: badges(save, env, pid)!,
    next: nextStep(save, env, pid),
  };
}

// ───────────── islands and the lighthouse ─────────────

export interface IslandInfo extends IslandView {
  tagline: string;
  accent: string;
  /** Lifetime stars still missing to unlock (0 when unlocked or reachable). */
  starsMissing: number;
  /** The profile is on this island now. */
  current: boolean;
  visited: boolean;
  season?: { from: string; to: string };
}

/** Balloon map: every island with its state (open / locked / soon / out_of_season). */
export function islandList(save: SaveFile, env: SelectorEnv, pid: ProfileId): IslandInfo[] {
  const p = getProfile(save, pid);
  if (!p) return [];
  return islandViews(save, readCtx(env), pid).map(v => {
    const meta = env.data.islands.find(m => m.id === v.id)!;
    return {
      ...v,
      tagline: meta.tagline,
      accent: meta.accent,
      starsMissing: v.unlocked || meta.soon ? 0 : Math.max(0, meta.stars - p.wallet.stars),
      current: p.world.island === v.id,
      visited: p.islands.visited.includes(v.id),
      ...(meta.season ? { season: { ...meta.season } } : {}),
    };
  });
}

export interface LighthouseInfo {
  /** Sum of every profile's lifetime stars. */
  familyStars: number;
  /** 0..1 lamp brightness. */
  glow: number;
  milestones: TeamMilestoneView[];
  /** Milestone ids this profile can claim now. */
  claimable: string[];
  /** Next milestone not reached yet. */
  next: { id: string; stars: number; missing: number } | null;
}

export function lighthouse(save: SaveFile, env: SelectorEnv, pid: ProfileId): LighthouseInfo {
  const total = familyStars(save);
  const milestones = getProfile(save, pid) ? teamMilestones(save, readCtx(env), pid) : [];
  const nextM = CONFIG.team.milestones.find(m => m.stars > total);
  return {
    familyStars: total,
    glow: lighthouseGlow(save),
    milestones,
    claimable: milestones.filter(m => m.reached && !m.claimed).map(m => m.id),
    next: nextM ? { id: nextM.id, stars: nextM.stars, missing: nextM.stars - total } : null,
  };
}

/** World dressing for the engine (`world.setWorldState`). */
export function worldState(save: SaveFile, env: SelectorEnv): { lighthouse: number; season: 'none' | 'fiesta' } {
  return { lighthouse: lighthouseGlow(save), season: fiestaActive(readCtx(env)) ? 'fiesta' : 'none' };
}

// ───────────── wardrobe, collections, inventory ─────────────

export interface OwnedPiece { item: ItemId; name: string; rarity: Rarity; worn: boolean; fresh: boolean; collection?: string }

export interface WardrobeSlot { slot: OutfitSlot; equipped: ItemId | null; pieces: OwnedPiece[] }

/** Ropa: owned pieces per slot (new ones first, then by rarity, then name). */
export function wardrobe(save: SaveFile, env: SelectorEnv, pid: ProfileId): WardrobeSlot[] {
  const p = getProfile(save, pid);
  if (!p) return [];
  const bySlot = new Map<OutfitSlot, OwnedPiece[]>(OUTFIT_SLOTS.map(s => [s, []]));
  for (const [id, qty] of Object.entries(p.inventory)) {
    const def = itemOf(env, id);
    if (!def || def.kind !== 'outfit' || !def.outfit || qty <= 0) continue;
    bySlot.get(def.outfit.slot)?.push({
      item: id, name: def.name, rarity: def.rarity, worn: p.outfit[def.outfit.slot] === id, fresh: p.fresh.includes(id),
      ...(def.outfit.collection ? { collection: def.outfit.collection } : {}),
    });
  }
  return OUTFIT_SLOTS.map(slot => ({
    slot,
    equipped: p.outfit[slot] ?? null,
    pieces: bySlot.get(slot)!.sort((a, b) => Number(b.fresh) - Number(a.fresh) || b.rarity - a.rarity || a.name.localeCompare(b.name, 'es')),
  }));
}

export interface CollectionInfo extends CollectionProgress {
  claimable: boolean;
  /** 'furniture' = a furniture set (every piece is furniture), 'find' = what an island hides, else an outfit collection. */
  kind: 'outfit' | 'furniture' | 'find';
}

/** Colecciones (outfit collections and furniture sets) with progress; claimable ones first, then by progress. */
export function collections(save: SaveFile, env: SelectorEnv, pid: ProfileId): CollectionInfo[] {
  if (!getProfile(save, pid)) return [];
  return collectionProgress(save, readCtx(env), pid)
    .map(c => ({
      ...c, claimable: c.complete && !c.claimed,
      kind: ((['furniture', 'find'] as const).find(k => c.pieces.length > 0 && c.pieces.every(x => itemOf(env, x.item)?.kind === k)) ?? 'outfit') as CollectionInfo['kind'],
    }))
    .sort((a, b) => Number(b.claimable) - Number(a.claimable) || Number(a.claimed) - Number(b.claimed) || b.owned - a.owned);
}

export interface BagItem { item: ItemId; name: string; kind: ItemKind; rarity: Rarity; qty: number; fresh: boolean; /** Tiendita buys it for this (0 = not sellable). */ sell: number }

/** A furniture row of the Mochila: `qty` = copies owned, `placed` = standing in the room or the garden, `free` = the rest; `outdoor` = it lives in the garden. */
export interface FurnitureBagItem extends BagItem { placed: number; free: number; outdoor: boolean }

/** A wallpaper, floor, fence or ground row of the Mochila (owned once); `on` = it is the current one of the room (the garden for fences and grounds). */
export interface StyleBagItem extends BagItem { on: boolean }

/** A potion bottle of the Mochila. */
export interface PotionBagItem { item: ItemId; name: string; qty: number; effect: PotionEffect }

export interface Inventory {
  finds: BagItem[];
  /** Treats and gifts for friends (includes the piñata candy). */
  gifts: BagItem[];
  seeds: BagItem[];
  stickers: BagItem[];
  /** Anything else (furniture and the wallpaper, floor, fence and ground styles have their own lists). */
  other: BagItem[];
  /** Potion bottles (Pociones de Mora), with what each does. */
  potions: PotionBagItem[];
  /** Outfit pieces owned (they live in Ropa). */
  outfits: number;
  /** Muebles owned (standing in the room or the garden, or not). */
  furniture: FurnitureBagItem[];
  /** Papel tapiz, Piso, Cerca and Suelo del jardín owned. */
  styles: StyleBagItem[];
}

/** Mochila grouped by kind. */
export function inventory(save: SaveFile, env: SelectorEnv, pid: ProfileId): Inventory {
  const out: Inventory = { finds: [], gifts: [], seeds: [], stickers: [], other: [], potions: [], outfits: 0, furniture: [], styles: [] };
  const p = getProfile(save, pid);
  if (!p) return out;
  const room = roomView(p, env);
  const garden = roomView(p, env, 'garden');
  for (const [id, qty] of Object.entries(p.inventory)) {
    if (qty <= 0) continue;
    const def = itemOf(env, id);
    if (!def) continue;
    if (def.kind === 'outfit') { out.outfits++; continue; }
    if (def.kind === 'potion' && def.potion) { out.potions.push({ item: id, name: def.name, qty, effect: def.potion.effect }); continue; }
    const row: BagItem = { item: id, name: def.name, kind: def.kind, rarity: def.rarity, qty, fresh: p.fresh.includes(id), sell: sellPrice(def) };
    if (def.kind === 'furniture') {
      const placed = Math.min(qty, placedCount(room, id) + placedCount(garden, id));
      out.furniture.push({ ...row, placed, free: qty - placed, outdoor: !!def.furniture?.outdoor });
      continue;
    }
    if (def.kind === 'wall' || def.kind === 'floor' || def.kind === 'fence' || def.kind === 'ground') {
      const on = def.kind === 'wall' ? room.wall === id : def.kind === 'floor' ? room.floor === id : def.kind === 'fence' ? garden.wall === id : garden.floor === id;
      out.styles.push({ ...row, on });
      continue;
    }
    const list = def.kind === 'find' ? out.finds : def.kind === 'gift' ? out.gifts : def.kind === 'seed' ? out.seeds
      : def.kind === 'sticker' ? out.stickers : out.other;
    list.push(row);
  }
  const sort = (a: BagItem, b: BagItem) => Number(b.fresh) - Number(a.fresh) || a.name.localeCompare(b.name, 'es');
  for (const k of ['finds', 'gifts', 'seeds', 'stickers', 'other', 'furniture', 'styles'] as const) out[k].sort(sort);
  out.potions.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  return out;
}

/** Gift boxes waiting to be opened, oldest first, with counts per tier. */
export function boxList(save: SaveFile, pid: ProfileId): { boxes: BoxInstance[]; small: number; medium: number; big: number } {
  const boxes = getProfile(save, pid)?.boxes ?? [];
  const n = (t: BoxTier) => boxes.filter(b => b.tier === t).length;
  return { boxes, small: n('small'), medium: n('medium'), big: n('big') };
}

// ───────────── shops ─────────────

export interface ShopEntry extends StockEntry {
  name: string;
  kind: ItemKind;
  rarity: Rarity;
  affordable: boolean;
  /** Can be bought right now (affordable, and not an outfit piece, wallpaper, floor, fence or ground already owned). */
  canBuy: boolean;
  /** A piece of the player's newest shop tier (above the first) that it does not own yet: the "Nuevo" ribbon. */
  newTier: boolean;
  /** It has the player's heart ("Lo quiero"). (`asked` = it is on the shelf because of it.) */
  wish: boolean;
}

function shopRows(p: Profile, env: SelectorEnv, stock: StockEntry[]): ShopEntry[] {
  const tier = shopTierOf(p.level);
  return stock.map(e => {
    const def = itemOf(env, e.item)!;
    const affordable = p.wallet.pearls >= e.price;
    return {
      ...e, name: def.name, kind: def.kind, rarity: def.rarity, affordable,
      canBuy: affordable && !(ownedOnce(def) && e.owned > 0),
      newTier: tier > 1 && (def.minLevel ?? 1) === tier && e.owned <= 0,
      wish: isWished(p, env, e.item),
    };
  });
}

/** Today's Boutique (10 pieces, same rotation for every player, filtered by level and season). */
export function boutique(save: SaveFile, env: SelectorEnv, pid: ProfileId): ShopEntry[] {
  const p = getProfile(save, pid);
  return p ? shopRows(p, env, boutiqueStock(save, readCtx(env), pid)) : [];
}

export interface RideRow extends ShopEntry { /** Level it opens at. */ level: number; open: boolean }

/** Boutique, "Para pasear": every ride, always, with the level each one opens at. */
export function rides(save: SaveFile, env: SelectorEnv, pid: ProfileId): RideRow[] {
  const p = getProfile(save, pid);
  if (!p) return [];
  const shelf = rideShelf(save, readCtx(env), pid);
  return shopRows(p, env, shelf).map((r, i) => ({ ...r, level: shelf[i]!.level, open: shelf[i]!.open, canBuy: r.canBuy && shelf[i]!.open, newTier: false }));
}

/** Tiendita de Tito: seeds and treats in season. */
export function tiendita(save: SaveFile, env: SelectorEnv, pid: ProfileId): ShopEntry[] {
  const p = getProfile(save, pid);
  return p ? shopRows(p, env, tienditaStock(save, readCtx(env), pid)) : [];
}

/** Tito's Muebles today (CONFIG.room.shopSize pieces, the same rotation for every player, by level and season). Furniture can be bought again. */
export function furnitureStock(save: SaveFile, env: SelectorEnv, pid: ProfileId): ShopEntry[] {
  const p = getProfile(save, pid);
  return p ? shopRows(p, env, furnitureShopStock(save, readCtx(env), pid)) : [];
}

/** Tito's "Para tu jardín" today (CONFIG.garden.shopSize pieces, the same rotation for every player, by level and season). Can be bought again. */
export function gardenStock(save: SaveFile, env: SelectorEnv, pid: ProfileId): ShopEntry[] {
  const p = getProfile(save, pid);
  return p ? shopRows(p, env, gardenShopStock(save, readCtx(env), pid)) : [];
}

/** Castor's fences and grounds today (CONFIG.garden.styleShopSize, by level); owned ones show `owned: 1`, `canBuy: false`. */
export function gardenStyleStock(save: SaveFile, env: SelectorEnv, pid: ProfileId): ShopEntry[] {
  const p = getProfile(save, pid);
  return p ? shopRows(p, env, gardenStyleShopStock(save, readCtx(env), pid)) : [];
}

/** Castor's wallpapers and floors today (CONFIG.room.styleShopSize, by level); owned ones show `owned: 1`, `canBuy: false`. */
export function styleStock(save: SaveFile, env: SelectorEnv, pid: ProfileId): ShopEntry[] {
  const p = getProfile(save, pid);
  return p ? shopRows(p, env, styleShopStock(save, readCtx(env), pid)) : [];
}

export interface SellEntry { item: ItemId; name: string; rarity: Rarity; qty: number; price: number; total: number }

/** Finds the Tiendita buys, with the price each and for all. */
export function sellable(save: SaveFile, env: SelectorEnv, pid: ProfileId): SellEntry[] {
  const p = getProfile(save, pid);
  return (p ? inventory(save, env, pid).finds : [])
    .map(f => ({ item: f.item, name: f.name, rarity: f.rarity, qty: sellQty(p!, env.data, f.item), price: f.sell }))
    .filter(f => f.price > 0 && f.qty > 0).map(f => ({ ...f, total: f.price * f.qty }));
}

/** How many kinds of finds Tito leaves in the bag, because Mora needs them for the potion of the story. */
export function keptFinds(save: SaveFile, env: SelectorEnv, pid: ProfileId): number {
  const p = getProfile(save, pid);
  return p ? inventory(save, env, pid).finds.filter(f => f.sell > 0 && f.qty > sellQty(p, env.data, f.item)).length : 0;
}

/** Tito's daily basket: { cap, sold, left } pearls for today. */
export function sellInfo(save: SaveFile, env: SelectorEnv, pid: ProfileId): SellBasket {
  return sellBasket(save, readCtx(env), pid);
}

/** What "vender todo" with `list` would sell today (rows in order until the basket is full). */
export function sellAllPreview(save: SaveFile, env: SelectorEnv, pid: ProfileId, list: readonly { item: ItemId; qty: number }[]): SellManyResult {
  return sellPreview(save, readCtx(env), pid, list);
}

export interface SellToday {
  basket: SellBasket;
  /** Every sellable find: their pearls and units if all were sold (no basket). */
  total: number;
  count: number;
  /** What "vender todo" sells today (the basket decides). */
  today: SellManyResult;
  /** Nothing more sells today: the basket is full, or it has room but no find you have fits. */
  closed: boolean;
  /** Some sells today, the rest waits for tomorrow. */
  partial: boolean;
}

/**
 * The Vender tab in one go: the basket, the totals and what fits today. With finds but none that
 * fit (20 pearls of room, only a 25-pearl find) the basket counts as closed, the same as full.
 */
export function sellToday(save: SaveFile, env: SelectorEnv, pid: ProfileId): SellToday {
  const finds = sellable(save, env, pid);
  const basket = sellInfo(save, env, pid);
  const today = sellAllPreview(save, env, pid, finds.map(f => ({ item: f.item, qty: f.qty })));
  const total = finds.reduce((n, f) => n + f.total, 0);
  const count = finds.reduce((n, f) => n + f.qty, 0);
  const closed = basket.left <= 0 || (finds.length > 0 && today.sold === 0);
  return { basket, total, count, today, closed, partial: !closed && today.capped };
}

export interface PremiosInfo {
  /** Active Premios with this week's count and whether the kid can buy now. */
  offers: CouponView[];
  /** Premios this profile bought, newest first. */
  mine: CouponInstance[];
}

export function premios(save: SaveFile, env: SelectorEnv, pid: ProfileId): PremiosInfo {
  const p = getProfile(save, pid);
  if (!p) return { offers: [], mine: [] };
  return { offers: couponList(save, readCtx(env), pid), mine: p.coupons.slice().sort((a, b) => b.boughtAt - a.boughtAt) };
}

// ───────────── Álbum ─────────────

export interface AlbumEntry { item: ItemId; name: string; rarity: Rarity; found: number; english?: string; islands: IslandId[] }
export interface AlbumSection { tag: string; entries: AlbumEntry[]; found: number; total: number }

const TAG_ORDER = ['concha', 'bicho', 'pez', 'fruta', 'flor', 'tesoro', 'constelacion'];

/** Álbum by find tag: every find in the catalog, found or not (found = times collected). */
export function album(save: SaveFile, env: SelectorEnv, pid: ProfileId): { sections: AlbumSection[]; found: number; total: number; stickers: ItemId[] } {
  const p = getProfile(save, pid);
  const tags = new Map<string, AlbumEntry[]>();
  for (const def of env.data.itemList) {
    if (def.kind !== 'find' || !def.find) continue;
    const list = tags.get(def.find.tag) ?? [];
    list.push({
      item: def.id, name: def.name, rarity: def.rarity, found: p?.album.finds[def.id] ?? 0,
      ...(def.find.english ? { english: def.find.english } : {}), islands: def.find.islands.slice(),
    });
    tags.set(def.find.tag, list);
  }
  const sections = [...tags.entries()]
    .sort((a, b) => (TAG_ORDER.indexOf(a[0]) + 99) % 99 - (TAG_ORDER.indexOf(b[0]) + 99) % 99)
    .map(([tag, entries]) => {
      // constellations keep the telescope's order (easy to harder); other finds go by rarity and name
      if (tag !== 'constelacion') entries.sort((a, b) => a.rarity - b.rarity || a.name.localeCompare(b.name, 'es'));
      return { tag, entries, found: entries.filter(e => e.found > 0).length, total: entries.length };
    });
  return {
    sections,
    found: sections.reduce((n, s) => n + s.found, 0),
    total: sections.reduce((n, s) => n + s.total, 0),
    stickers: p?.album.stickers.slice() ?? [],
  };
}

// ───────────── Gran Telescopio ─────────────

export interface TelescopeInfo {
  /** Today's constellation (null: none in the catalog). */
  today: TelescopeToday | null;
  /** What joining today's pays (null once done today). */
  reward: Reward | null;
  /** "Mis constelaciones": the discovered ones, in catalog order. */
  discovered: ConstellationDef[];
  total: number;
  /** Nothing discovered and nothing done today: Estela explains the game. */
  firstTime: boolean;
}

/** The telescope screen: today's constellation, its reward and the discovered ones. */
export function telescope(save: SaveFile, env: SelectorEnv, pid: ProfileId): TelescopeInfo {
  const p = getProfile(save, pid);
  const total = env.data.constellations?.length ?? 0;
  if (!p) return { today: null, reward: null, discovered: [], total, firstTime: false };
  const today = telescopeToday(p, env.data, env.day);
  const discovered = discoveredList(p, env.data);
  const reward = today && !today.done
    ? telescopeReward(env.data, today.isNew, discovered.length + (today.isNew ? 1 : 0))
    : null;
  return { today, reward, discovered, total, firstTime: discovered.length === 0 && !today?.done };
}

// ───────────── Pesca ─────────────

/** One catch of today's school at a fishing spot. */
export interface FishingSlotInfo {
  slot: number;
  item: ItemId;
  name: string;
  rarity: Rarity;
  /** Shadow size in the water: 1 small, 2 medium, 3 big. */
  size: 1 | 2 | 3;
  caught: boolean;
  /** Not in the Álbum yet: catching it is a first time. */
  isNew: boolean;
}

export interface FishingInfo {
  spot: string;
  /** Kid-facing name of the place ("Muelle"). Empty when `spot` is not a fishing spot. */
  label: string;
  /** Today's school, slot by slot (empty when `spot` is not a fishing spot). */
  slots: FishingSlotInfo[];
  /** Catches still in the water here today. */
  left: number;
  /** Different fish in the Álbum, and how many exist. */
  species: number;
  speciesTotal: number;
}

/** The fishing screen: today's school at `spot` for this player. */
export function fishing(save: SaveFile, env: SelectorEnv, pid: ProfileId, spot: string): FishingInfo {
  const p = getProfile(save, pid);
  const def = fishingSpot(env.data, spot);
  let speciesTotal = 0;
  for (const id of Object.keys(env.data.items)) if (env.data.items[id]?.find?.tag === 'pez') speciesTotal++;
  if (!p || !def) return { spot, label: def?.label ?? '', slots: [], left: 0, species: p ? fishSpecies(p, env.data) : 0, speciesTotal };
  const slots: FishingSlotInfo[] = [];
  for (const s of fishingToday(p, env.data, env.day, spot)) {
    const it = env.data.items[s.item];
    if (!it) continue;
    slots.push({
      slot: s.slot, item: s.item, name: it.name, rarity: it.rarity, size: it.find?.size ?? 2,
      caught: s.caught, isNew: (p.album.finds[s.item] ?? 0) === 0,
    });
  }
  return { spot, label: def.label, slots, left: slots.filter(s => !s.caught).length, species: fishSpecies(p, env.data), speciesTotal };
}

// ───────────── Pociones de Mora ─────────────

export interface PotionPartInfo {
  id: string;
  one: string;
  many: string;
  english: [string, string];
  need: number;
  /** Owned finds that fit this part. */
  have: number;
  /** Picture of the part: its first (commonest) find. */
  icon: ItemId;
  /** Owned finds of this part, most owned first. */
  options: { item: ItemId; name: string; english: string; qty: number; rarity: Rarity }[];
}

export interface PotionRecipeInfo {
  item: ItemId;
  name: string;
  english: string;
  desc: string;
  effect: PotionEffect;
  /** Times brewed so far (0 = the recipe is still a secret page of the book). */
  made: number;
  /** Bottles owned. */
  bottles: number;
  /** At `maxEach` bottles: no more room. */
  full: boolean;
  /** `brewPotion` would accept some choice of finds right now. */
  ready: boolean;
  parts: PotionPartInfo[];
  stir: { turns: number; dir: 'right' | 'left' };
  word: { en: string; es: string; others: [{ en: string; es: string }, { en: string; es: string }] };
}

export interface PotionPageInfo {
  name: string;
  island: IslandId;
  islandName: string;
  open: boolean;
  prize: ItemId;
  prizeName: string;
  prizeWon: boolean;
  /** Recipes of the page brewed at least once, and how many it has. */
  brewed: number;
  total: number;
  recipes: PotionRecipeInfo[];
}

export interface PotionBook { pages: PotionPageInfo[]; brewed: number; total: number; /** Recipes that can be brewed now. */ ready: number }

/** Mora's recipe book for a player: pages, recipes, what is owned for each ingredient and what is ready. */
export function potionBook(save: SaveFile, env: SelectorEnv, pid: ProfileId): PotionBook {
  const p = getProfile(save, pid);
  const book = env.data.potions;
  const out: PotionBook = { pages: [], brewed: 0, total: 0, ready: 0 };
  if (!p || !book) return out;
  book.pages.forEach((pg, page) => {
    const recipes: PotionRecipeInfo[] = [];
    for (const r of book.recipes.filter(x => x.page === page)) {
      const def = itemOf(env, r.item);
      if (!def?.potion) continue;
      const parts: PotionPartInfo[] = partsStatus(p, env.data, r).map(s => {
        const part = partOf(env.data, s.part)!;
        return {
          id: part.id, one: part.one, many: part.many, english: part.english, need: s.need, have: s.have, icon: part.items[0],
          options: s.options.map(o => ({
            item: o.item, name: itemOf(env, o.item)?.name ?? o.item, english: itemOf(env, o.item)?.find?.english ?? '', qty: o.qty, rarity: o.rarity as Rarity,
          })),
        };
      });
      const bottles = owned(p, r.item);
      recipes.push({
        item: r.item, name: def.name, english: def.potion.english, desc: def.desc ?? '', effect: def.potion.effect,
        made: madeOf(p, r.item), bottles, full: !roomForBottle(p, env.data, r.item), ready: recipeReady(p, env.data, r),
        parts, stir: r.stir, word: r.word,
      });
    }
    const prize = itemOf(env, pg.prize);
    out.pages.push({
      name: pg.name, island: pg.island, islandName: env.data.islands.find(i => i.id === pg.island)?.name ?? pg.island,
      open: pageOpen(p, env.data, page), prize: pg.prize, prizeName: prize?.name ?? pg.prize, prizeWon: !!p.potions?.prizes.includes(page),
      brewed: recipes.filter(x => x.made > 0).length, total: recipes.length, recipes,
    });
  });
  for (const pg of out.pages) { out.brewed += pg.brewed; out.total += pg.total; out.ready += pg.recipes.filter(x => x.ready).length; }
  return out;
}

export interface ActivePotion { item: ItemId; name: string; effect: PotionEffect; colors: [Hex, Hex, Hex]; until: Ms; leftMs: Ms }

/** The potion working now (null when none, or it ran out). `env.now` moves in steps: good enough for a countdown. */
export function activePotion(save: SaveFile, env: SelectorEnv, pid: ProfileId): ActivePotion | null {
  const p = getProfile(save, pid);
  if (!p) return null;
  const on = env.now === undefined ? null : potionOn(p, env.data, env.now);
  const def = on ? itemOf(env, on.item) : undefined;
  if (!on || !def?.potion) return null;
  return { item: on.item, name: def.name, effect: on.effect, colors: def.potion.colors, until: on.until, leftMs: Math.min(on.left, CONFIG.potions.lastsMs) };
}

// ───────────── mail ─────────────

export function mailbox(save: SaveFile, pid: ProfileId): { letters: Letter[]; unread: number } {
  const p = getProfile(save, pid);
  if (!p) return { letters: [], unread: 0 };
  return { letters: p.mailbox.filter(here).sort((a, b) => b.sentAt - a.sentAt), unread: unreadCount(save, pid) };
}

export interface CarinitoInfo {
  /** There is at least one sibling this player has not sent today's Cariñito to. */
  canSend: boolean;
  /** The siblings this player can still send a Cariñito to today (one per sibling per day). */
  targets: ProfileCard[];
  messages: readonly { title: string; body: string }[];
  /** Every sibling, in display order, with whether this player already sent them one today. */
  all: (ProfileCard & { sentToday: boolean })[];
}

export function carinito(save: SaveFile, env: SelectorEnv, pid: ProfileId): CarinitoInfo {
  const ctx = readCtx(env);
  const me = !!getProfile(save, pid);
  const all = otherProfiles(save, pid).map(c => ({ ...c, sentToday: me && sentCarinitoTo(save, ctx, pid, c.id) }));
  const targets = me ? otherProfiles(save, pid).filter(c => canSendCarinitoTo(save, ctx, pid, c.id)) : [];
  return { canSend: targets.length > 0, targets, messages: CARINITO_MESSAGES, all };
}

// ───────────── brothers and sisters: play style, Mis metas, casitas, visits ─────────────

/**
 * Read text aloud to this player? The device `voice` setting must be on; then the player's own
 * choice (`actions.setReadAloud`) if they made one, else on for 'peque' and off for 'grande'.
 */
export function readAloud(save: SaveFile, pid: ProfileId): boolean {
  return readAloudFor(save, pid);
}

/** Mis metas of a player: their own goals, the limits and whether they can add one now. */
export function ownTasks(save: SaveFile, env: SelectorEnv, pid: ProfileId): OwnTasksInfo {
  return ownTasksInfo(save, readCtx(env), pid);
}

export interface HouseInfo {
  /** House lot 0..3 on Isla Shimu (the player in that position of the list owns it). */
  lot: number;
  /** The owner, or null for an empty lot (show nothing there). */
  profile: ProfileCard | null;
  /** The owner is `pid` ("Mi casita"); otherwise "Casita de <name>". */
  mine: boolean;
  /** Roof colour: the owner's accent colour (null for an empty lot). */
  roof: Hex | null;
  /** How far the house has grown (core/home.houseStage of the owner's room): 0 casita … 4 mansión. */
  stage: number;
  /** The owner's day is ¡Día completo! today. */
  dayComplete: boolean;
}

/** The four house lots, from `pid`'s point of view. */
export function houses(save: SaveFile, env: SelectorEnv, pid: ProfileId | null): HouseInfo[] {
  const ctx = readCtx(env);
  const owners = save.order.filter(id => save.profiles[id]);
  return Array.from({ length: CONFIG.limits.maxProfiles }, (_, lot) => {
    const id = owners[lot];
    const p = id ? save.profiles[id] : undefined;
    if (!p) return { lot, profile: null, mine: false, roof: null, stage: 0, dayComplete: false };
    return { lot, profile: cardOf(save, p), mine: p.id === pid, roof: roofOf(p), stage: houseStage(roomView(p, ctx).size), dayComplete: dayCompleteToday(save, ctx, p.id) };
  });
}

/** What a visitor sees in a sibling's casita: look, room and the "Su avance" card (null = unknown profile). */
export function visitCard(save: SaveFile, env: SelectorEnv, ownerId: ProfileId): VisitCard | null {
  return buildVisitCard(save, readCtx(env), ownerId);
}

export type { OwnTasksInfo, OwnTaskRow, VisitCard } from './siblings';

// ───────────── Mi casita (Decorar) ─────────────

/** A piece standing in the room, with what the room screen and the 3D room need to show it. */
export interface RoomPiece extends PlacedFurniture {
  name: string;
  /** How it stands: 'floor' | 'rug' | 'wallhang' | 'surface'. */
  kind: FurnitureSpec['kind'];
  rarity: Rarity;
  /** Furniture shape (model kit id) and its colours. */
  model: string;
  colors: Hex[];
  /** Footprint at rot 0 (cells). */
  w: number;
  d: number;
  glow: boolean;
  seat: boolean;
  /** Height small things stand at on it (null = no top). */
  top: number | null;
  /** It lives in the garden. */
  outdoor: boolean;
}

/** One furniture item in the Decorar tray. */
export interface TrayItem {
  item: ItemId;
  name: string;
  kind: FurnitureSpec['kind'];
  rarity: Rarity;
  /** Copies owned, standing in this place, standing in the other one, and free to place (owned − placed − elsewhere). */
  owned: number;
  placed: number;
  elsewhere: number;
  free: number;
  /** It lives in the garden (so it cannot go in the house). */
  outdoor: boolean;
  /** "Nuevo": not looked at yet. */
  fresh: boolean;
  model: string;
  colors: Hex[];
  w: number;
  d: number;
  /** Furniture set (Colección) id, if any. */
  collection?: string;
}

/** A wallpaper or floor choice (owned ones plus the plain default, item null). */
export interface StyleOption {
  item: ItemId | null;
  name: string;
  owned: boolean;
  /** It is the room's current one. */
  on: boolean;
  fresh: boolean;
  /** Procedural pattern and colours (null / [] = the plain default). */
  pattern: string | null;
  colors: Hex[];
}

export interface RoomInfo {
  /** Which place this is: the room of the house or "Mi jardín". */
  where: HomePlace;
  /** Cells per side. */
  size: number;
  wall: ItemId | null;
  floor: ItemId | null;
  /** Standing pieces, in saved order. */
  placed: RoomPiece[];
  /** Pieces standing, and the most this place can hold (room.placeMax). */
  count: number;
  max: number;
  /** Every furniture item this place can hold, grouped by kind (floor, rug, surface, wallhang), then free ones, new ones, by name; in the garden the outdoor pieces come first. */
  tray: TrayItem[];
  /** Wallpapers (garden: fences), with the plain default. */
  walls: StyleOption[];
  /** Floors (garden: grounds), with the plain default. */
  floors: StyleOption[];
  /** Ampliar mi casita (always about the house, also seen from the garden): `can` = next size exists, level ok and affordable; `name` = what the bigger house is called. */
  expansion: ExpansionInfo & { can: boolean; name: string | null };
  /** What the house is called at its size ("Casita", "Casa grande", "Mansión"). */
  house: string;
  /** The window, the door and the doorway of this place at this size. */
  features: RoomFeatures;
}

const KIND_ORDER: Record<FurnitureSpec['kind'], number> = { floor: 0, rug: 1, surface: 2, wallhang: 3 };

/** The plain default wallpaper / floor / fence / ground names. */
export const PLAIN_STYLE_NAME = { wall: 'Pared sencilla', floor: 'Piso sencillo', fence: 'Cerquita blanca', ground: 'Pasto' } as const;

/**
 * Everything the Decorar screen needs for a player's room. Read through core/room.normalizeRoom, so
 * a deleted item or a broken saved room can never break it (such pieces are simply not shown, and
 * their copies count as free in the tray).
 */
export function room(save: SaveFile, env: SelectorEnv, pid: ProfileId, where: HomePlace = 'house'): RoomInfo | null {
  const p = getProfile(save, pid);
  if (!p) return null;
  const garden = where === 'garden';
  const other = roomView(p, env, garden ? 'house' : 'garden');
  const r = roomView(p, env, garden ? 'garden' : 'house');
  const styleKinds = garden ? { wall: 'fence', floor: 'ground' } as const : { wall: 'wall', floor: 'floor' } as const;
  const placed: RoomPiece[] = r.placed.map(o => {
    const def = itemOf(env, o.item)!;
    const f = def.furniture!;
    return {
      ...o, name: def.name, kind: f.kind, rarity: def.rarity, model: f.model, colors: (f.colors ?? []).slice(),
      w: f.w, d: f.d, glow: !!f.glow, seat: !!f.seat, top: f.top ?? null, outdoor: !!f.outdoor,
    };
  });
  const tray: TrayItem[] = [];
  const walls: StyleOption[] = [{ item: null, name: PLAIN_STYLE_NAME[styleKinds.wall], owned: true, on: r.wall === null, fresh: false, pattern: null, colors: [] }];
  const floors: StyleOption[] = [{ item: null, name: PLAIN_STYLE_NAME[styleKinds.floor], owned: true, on: r.floor === null, fresh: false, pattern: null, colors: [] }];
  for (const [id, qty] of Object.entries(p.inventory)) {
    if (qty <= 0) continue;
    const def = itemOf(env, id);
    if (!def) continue;
    const fresh = p.fresh.includes(id);
    if (def.kind === 'furniture' && def.furniture) {
      const f = def.furniture;
      // the house never shows outdoor pieces, the garden never the ones that hang on a wall
      if (garden ? f.kind === 'wallhang' : f.outdoor) continue;
      const n = Math.min(qty, placedCount(r, id));
      const elsewhere = Math.min(qty - n, placedCount(other, id));
      tray.push({
        item: id, name: def.name, kind: f.kind, rarity: def.rarity, owned: qty, placed: n, elsewhere, free: qty - n - elsewhere, outdoor: !!f.outdoor, fresh,
        model: f.model, colors: (f.colors ?? []).slice(), w: f.w, d: f.d, ...(f.collection ? { collection: f.collection } : {}),
      });
    } else if (def.kind === styleKinds.wall || def.kind === styleKinds.floor) {
      (def.kind === styleKinds.wall ? walls : floors).push({
        item: id, name: def.name, owned: true, on: (def.kind === styleKinds.wall ? r.wall : r.floor) === id, fresh,
        pattern: def.style?.pattern ?? null, colors: (def.style?.colors ?? []).slice(),
      });
    }
  }
  tray.sort((a, b) => Number(b.outdoor && garden) - Number(a.outdoor && garden) || KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || Number(b.free > 0) - Number(a.free > 0) ||
    Number(b.fresh) - Number(a.fresh) || a.name.localeCompare(b.name, 'es'));
  const byName = (a: StyleOption, b: StyleOption) => Number(a.item !== null) - Number(b.item !== null) || a.name.localeCompare(b.name, 'es');
  walls.sort(byName);
  floors.sort(byName);
  const exp = expansionInfo(p, env);
  const houseSize = garden ? roomView(p, env).size : r.size;
  return {
    where: garden ? 'garden' : 'house',
    size: r.size, wall: r.wall, floor: r.floor, placed, count: placed.length, max: placeMax(r), tray, walls, floors,
    expansion: { ...exp, can: exp.next !== null && exp.levelOk && exp.canAfford, name: exp.next === null ? null : houseName(exp.next) },
    house: houseName(houseSize),
    features: roomFeatures(r.size, garden),
  };
}

/** A player's room (or garden) as plain `RoomState`, made valid for the current catalog (for the 3D room). null = unknown player. */
export function roomState(save: SaveFile, env: SelectorEnv, pid: ProfileId, where: HomePlace = 'house'): RoomState | null {
  const p = getProfile(save, pid);
  return p ? roomView(p, env, where) : null;
}

export type PlaceCheckInfo = { ok: true } | { ok: false; error: PlaceError; text: string };

/**
 * Would `item` fit at `at` in the player's room or garden (`where`; leave out `ignoreUid`, the piece being dragged)?
 * For drag feedback: `text` says why not, kindly ("Deja libre la puerta para poder pasar.").
 */
export function placeCheck(save: SaveFile, env: SelectorEnv, pid: ProfileId, item: ItemId, at: FurnitureSpot, ignoreUid?: string, where: HomePlace = 'house'): PlaceCheckInfo {
  const p = getProfile(save, pid);
  if (!p) return { ok: false, error: 'not_furniture', text: PLACE_ERROR_TEXT.not_furniture };
  const c = checkSpot(p, env, item, at, ignoreUid, where);
  return c.ok ? c : { ok: false, error: c.error, text: PLACE_ERROR_TEXT[c.error] };
}

/** Copies of a furniture item the player can still place (owned − standing in the room − standing in the garden). */
export function freeFurniture(save: SaveFile, pid: ProfileId, item: ItemId): number {
  const p = getProfile(save, pid);
  return p ? freeCopies(p, item) : 0;
}

/**
 * What a friend offers in the talk screen (`NpcService = {id, label, available}`), in order: their
 * own service from `NpcDef.service` (Tito: 'shop' then 'furniture' = Muebles), and for the builder
 * (Castor) 'expand' (Ampliar mi casita; `available: false` once the room is as big as it gets) and
 * 'styles' (Papel tapiz y pisos). Empty for an unknown friend.
 */
export function npcServices(save: SaveFile, env: SelectorEnv, pid: ProfileId, npc: NpcId): NpcService[] {
  return npcServiceList(save, readCtx(env), pid, npc);
}

export type { ExpansionInfo, FurnitureSpot, NpcService, NpcServiceId } from './home';
export { PLACE_ERROR_TEXT } from './home';

// ───────────── friends ─────────────

export interface FriendInfo {
  npc: NpcId;
  name: string;
  role: string;
  island: IslandId;
  met: boolean;
  /** Heart level 0–5. */
  hearts: number;
  progress: FriendProgress;
  /** The first talk of today was already paid. */
  talkedToday: boolean;
  /** Today's gift is still available. */
  canGift: boolean;
  /** Loved items the kid has discovered (by giving them). */
  knownLoves: ItemId[];
  /** The friend lives on an island this profile has unlocked. */
  reachable: boolean;
}

export function friendInfo(save: SaveFile, env: SelectorEnv, pid: ProfileId, npc: NpcId): FriendInfo | null {
  const p = getProfile(save, pid);
  const def = env.data.npcs[npc];
  if (!p || !def) return null;
  const f = p.friends[npc];
  const prog = friendProgress(f);
  return {
    npc, name: def.name, role: def.role, island: def.island,
    met: !!f?.met, hearts: prog.level, progress: prog,
    talkedToday: f?.lastTalkDay === env.day,
    canGift: canGift(save, readCtx(env), pid, npc),
    knownLoves: knownLoves(f, def.loves),
    reachable: p.islands.unlocked.includes(def.island),
  };
}

/** Every friend in catalog order. */
export function friendList(save: SaveFile, env: SelectorEnv, pid: ProfileId): FriendInfo[] {
  return env.data.npcList.map(n => friendInfo(save, env, pid, n.id)).filter((x): x is FriendInfo => !!x);
}

// ───────────── world: finds, trees, garden, fiesta ─────────────

/** Which find spawns hold something today and which this profile already collected. */
export function spawnStates(save: SaveFile, env: SelectorEnv, pid: ProfileId, spawns: readonly SpawnInput[]): SpawnView[] {
  const p = getProfile(save, pid);
  return spawns.map(s => ({
    id: s.id,
    item: spawnItem(env.day, s.id, s.items, s.chance ?? 1),
    collected: p?.world.collected[s.id] === env.day,
  }));
}

/** Spawn ids to hide in the world today: collected by this profile, or empty today. */
export function hiddenSpawns(save: SaveFile, env: SelectorEnv, pid: ProfileId, spawns: readonly SpawnInput[]): string[] {
  return spawnStates(save, env, pid, spawns).filter(s => s.collected || s.item === null).map(s => s.id);
}

/** Tree spot ids this profile already shook today. */
export function treesShaken(save: SaveFile, env: SelectorEnv, pid: ProfileId): string[] {
  const p = getProfile(save, pid);
  if (!p) return [];
  return Object.entries(p.world.collected).filter(([k, d]) => k.startsWith('tree:') && d === env.day).map(([k]) => k.slice(5));
}

export interface GardenInfo { plots: PlotView[]; seeds: BagItem[] }

/** The garden plots (ids from the island data) and the seeds the kid owns. */
export function garden(save: SaveFile, env: SelectorEnv, pid: ProfileId, plotIds: readonly string[]): GardenInfo {
  const ctx = readCtx(env);
  return { plots: plotIds.map(id => plotView(save, ctx, pid, id)), seeds: inventory(save, env, pid).seeds };
}

export interface FiestaInfo {
  /** Fiesta season (Dec 16 – Jan 6) is on: dress the island. */
  active: boolean;
  canHitPinata: boolean;
  /** Piñata hits this season. */
  hits: number;
  /** Hit count that pays the next fiesta piece (null = all given or season over). */
  nextPieceAt: number | null;
}

export function fiesta(save: SaveFile, env: SelectorEnv, pid: ProfileId): FiestaInfo {
  const ctx = readCtx(env);
  const p = getProfile(save, pid);
  const active = fiestaActive(ctx);
  const hits = p && active ? Number(p.world.flags.pinataHits) || 0 : 0;
  const nextPieceAt = active ? CONFIG.fiesta.pieceHitDays.find(h => h > hits) ?? null : null;
  return {
    active,
    canHitPinata: !!p && canHitPinata(save, ctx, pid),
    hits,
    nextPieceAt,
  };
}

/** Short, kind Spanish for an action's error (toasts). Generic: true for every action that returns it. */
export const ERROR_TEXT: Record<ErrorCode, string> = {
  not_found: 'No encontramos eso.',
  not_allowed: 'Eso no se puede ahora.',
  not_enough_pearls: 'Te faltan perlas. ¡Sigue juntando!',
  not_owned: 'Todavía no lo tienes.',
  already_done: '¡Eso ya está hecho!',
  no_passes: 'Hoy ya no quedan “Hoy no”.',
  locked: 'Todavía no se abre. ¡Junta más estrellas!',
  limit_reached: 'Por ahora ya llegaste al límite.',
  invalid: 'Algo no salió bien. Intenta otra vez.',
  wrong_pin: 'Ese no es. Intenta otra vez.',
  out_of_season: 'Eso solo aparece en su temporada.',
  empty: 'Aquí no hay nada por ahora.',
  no_pet: 'Todavía no tienes mascota. ¡Escoge un huevo!',
  has_pet: '¡Ya tienes tu mascota!',
  egg: 'Tu huevo todavía no se abre.',
  not_ready: 'Tu huevo todavía no está listo. ¡Haz más misiones!',
  not_hungry: '¡Tiene la pancita llena! Dale de comer más tarde.',
  clean: '¡Ya está reluciente! El baño puede esperar.',
  played: '¡Ya jugó mucho! Ahora quiere descansar.',
  not_food: 'Eso no se come.',
  bad_slot: 'Eso no le queda a tu mascota.',
  taken: 'Hoy ya te dio su regalo. ¡Mañana hay otro!',
};

/** What an error means for a given action (keys are `GameActions` names), when it says more than the generic text. */
export const ACTION_ERROR_TEXT: Readonly<Record<string, Partial<Record<ErrorCode, string>>>> = {
  plantSeed: { limit_reached: 'Tu jardín está lleno. Cosecha una planta primero.', already_done: 'Aquí ya hay una plantita.' },
  saveOutfit: { limit_reached: 'Ya guardaste 6 atuendos. Borra uno para guardar otro.' },
  buyCoupon: { limit_reached: 'Ya lo canjeaste esta semana. ¡Pronto podrás otra vez!' },
  giveGift: { limit_reached: 'Hoy ya le diste un regalo. ¡Mañana puedes darle otro!' },
  sendCarinito: { limit_reached: 'Hoy ya le mandaste un Cariñito. ¡Mañana le mandas otro!' },
  sendGift: {
    limit_reached: 'Ya van muchos regalos en camino. ¡Mañana mandas otro!', already_done: 'Eso ya lo tiene, o ya va en camino. Escoge otra cosa.',
    locked: 'Eso lo podrás regalar cuando subas de nivel.', not_found: 'Hoy eso no está en las tiendas. Escoge otra cosa.',
  },
  openGift: { already_done: '¡Este regalo ya está abierto!' },
  thankGift: { already_done: '¡Ya diste las gracias!', not_allowed: 'Primero abre tu regalo.' },
  addOwnTask: { limit_reached: 'Por ahora ya no caben más metas. Quita una o espera a mañana.', not_allowed: 'Mis metas se abren en el modo grande.' },
  removeOwnTask: { not_allowed: 'Esa meta no se puede quitar aquí.' },
  visitSibling: { not_allowed: 'Esa es tu casita.' },
  buy: { already_done: '¡Ya lo tienes! Escoge otra cosa.' },
  wish: { limit_reached: 'Ya tienes tres deseos. Quita un corazón para pedir otra cosa.', already_done: '¡Ya es tuyo!' },
  sell: { limit_reached: 'A la canasta de Tito ya no le cabe eso hoy. ¡Mañana te lo compra!' },
  sendSurprise: { limit_reached: 'Ya tiene muchos regalos sin abrir. Deja que abra algunos.', already_done: 'Eso ya lo tiene, o ya va en camino. Escoge otra cosa.', invalid: 'Revisa de parte de quién es y qué día aparece.' },
  sellMany: { limit_reached: 'A la canasta de Tito ya no le cabe nada hoy. ¡Mañana te compra más!' },
  placeFurniture: {
    not_allowed: 'No cabe ahí. Prueba en otro lugar.',
    not_owned: 'Ya no tienes más de ese mueble.',
    limit_reached: 'Ya no cabe nada más. Guarda algo primero.',
    invalid: 'Eso no se puede poner ahí.',
  },
  moveFurniture: { not_allowed: 'No cabe ahí. Prueba en otro lugar.', not_found: 'Ese mueble ya no está ahí.' },
  turnFurniture: { not_allowed: 'Lo que cuelga en la pared no se puede girar.', not_found: 'Ese mueble ya no está ahí.' },
  storeFurniture: { not_found: 'Ese mueble ya está guardado.' },
  setRoomStyle: { not_owned: 'Todavía no lo tienes.', invalid: 'Eso no va ahí.' },
  expandRoom: {
    locked: 'Castor podrá ampliar tu casita cuando subas de nivel. ¡Sigue así!',
    not_enough_pearls: 'Te faltan perlas para ampliar tu casita. ¡Sigue juntando!',
    already_done: '¡Tu casita ya está en su tamaño más grande!',
  },
  grantBonusStars: { limit_reached: 'Hoy ya diste todas las estrellas extra.' },
  createProfile: { limit_reached: 'Ya no caben más perfiles.' },
  claimDailyGift: { already_done: 'Ya abriste tu Regalo del día. ¡Mañana hay otro!' },
  eatGrapes: { out_of_season: 'Las doce uvas vuelven el 31 de diciembre.' },
  makeWishes: { out_of_season: 'Las doce uvas vuelven el 31 de diciembre.', not_allowed: 'Primero cómete las doce uvas.', invalid: 'Escoge tres deseos.' },
  shareRosca: { out_of_season: 'La Rosca de Reyes vuelve el 5 de enero.' },
  hitPinata: { already_done: 'Hoy ya le pegaste a la piñata. ¡Mañana otra vez!' },
  shakeTree: { already_done: 'Este árbol ya dio su fruta hoy. ¡Mañana tendrá más!' },
  selectProfile: { not_allowed: CLOUD_TEXT.playsElsewhere },
  cloudLink: { invalid: 'Ese código no se ve bien. Revísalo, por favor.', already_done: 'Este dispositivo ya está en una familia.' },
  cloudJoin: {
    invalid: 'No pudimos leer esa familia. Intenta de nuevo en un ratito.',
    already_done: 'Este dispositivo ya está en una familia.',
    limit_reached: 'En esa familia ya no caben más jugadores.',
    locked: 'Primero hay que actualizar Shimu: ciérralo y vuelve a abrirlo.',
  },
  cloudUnlink: { not_allowed: 'Primero decide qué hacer con el avance guardado de este dispositivo.' },
  cloudAdopt: { locked: 'Primero hay que actualizar Shimu: ciérralo y vuelve a abrirlo.' },
  recordStudyAnswer: { not_allowed: CLOUD_TEXT.playsElsewhere },
  markTaught: { not_allowed: CLOUD_TEXT.playsElsewhere },
  finishStudy: {
    already_done: '¡Esta lección ya está hecha! Tus premios ya son tuyos.',
    not_allowed: 'Esa lección ya no es de hoy.',
    not_found: 'Esa lección ya no está en tu día.',
  },
  petGift: { locked: 'Cuando se quieran más, tu mascota te traerá regalos.' },
  petName: { invalid: 'Escribe un nombre para tu mascota.' },
  petDress: { not_owned: 'Ya no tienes esa prenda.' },
  setStudyPlan: { invalid: 'Ese cambio no se pudo guardar. Revisa e intenta otra vez.', not_found: 'Ese jugador ya no está.' },
};

/** Kind Spanish for an error; pass the action's name (`'plantSeed'`…) for the specific wording. */
export const errorText = (code: ErrorCode, action?: string): string =>
  (action ? ACTION_ERROR_TEXT[action]?.[code] : undefined) ?? ERROR_TEXT[code] ?? ERROR_TEXT.invalid;

/** Quiet hours are on and it is inside them now (the UI shows a "hora de descansar" screen). */
export function isQuietTime(save: SaveFile, now: Ms): boolean {
  return isQuietHour(now, save.family.options.quietHours);
}

// ───────────── parent area ─────────────

/** Pending approvals across profiles, oldest first. */
export function approvals(save: SaveFile): ApprovalItem[] {
  return pendingApprovals(save);
}

/** Premios bought and not delivered yet, across profiles. */
export function premiosToDeliver(save: SaveFile): { profileId: ProfileId; profileName: string; coupon: CouponInstance }[] {
  return pendingCoupons(save).map(x => ({ ...x, profileName: save.profiles[x.profileId]?.name ?? '' }));
}

export interface TaskRow {
  task: TaskDef;
  /** Names of the assignees ("Todos" when 'all'). */
  who: string[];
  /** Scheduled today for at least one profile. */
  today: boolean;
}

/** The family's tasks in quest order (paused ones last). */
export function taskList(save: SaveFile, env: SelectorEnv): TaskRow[] {
  const all = sortTasks(Object.values(save.family.tasks));
  const todayIds = new Set(save.order.flatMap(pid => scheduledTasks(save, pid, env.day).map(t => t.id)));
  return all
    .map(task => ({
      task,
      who: task.assignees === 'all' ? ['Todos'] : task.assignees.map(id => save.profiles[id]?.name).filter((n): n is string => !!n),
      today: todayIds.has(task.id),
    }))
    .sort((a, b) => Number(b.task.active) - Number(a.task.active));
}

export interface ChildOverview {
  id: ProfileId;
  name: string;
  level: number;
  pearls: number;
  stars: number;
  streak: number;
  /** Today's real quests. */
  today: {
    done: number; pending: number; passed: number; open: number; total: number; claimed: boolean;
    /** Día completo can be claimed now (own goals may still be open). */
    ready: boolean;
    /** Own goals ("Mis metas") still open: part of `open`, never block Día completo. */
    ownOpen: number;
    /** Lessons of the "Refuerzo" still open: the same. */
    extraOpen: number;
  };
  /** The last 7 game days, oldest first (summary null = the app was not opened that day). */
  last7: { day: DayKey; summary: DaySummary | null }[];
  /** Stars earned in those 7 days. */
  stars7: number;
  pendingApprovals: number;
  premiosToDeliver: number;
  bonusStarsLeft: number;
}

/** Zona de papás home: one card per child. */
export function parentOverview(save: SaveFile, env: SelectorEnv): ChildOverview[] {
  const ctx = readCtx(env);
  const approvalsAll = pendingApprovals(save);
  return save.order.filter(id => save.profiles[id]).map(id => {
    const p = save.profiles[id];
    const st = dayCompleteStatus(save, ctx, id);
    const last7 = Array.from({ length: 7 }, (_, i) => {
      const day = addDays(env.day, i - 6);
      return { day, summary: p.history[day] ?? null };
    });
    return {
      id, name: p.name, level: p.level, pearls: p.wallet.pearls, stars: p.wallet.stars, streak: p.streak.current,
      today: { done: st.done, pending: st.pending, passed: st.passed, open: st.open, total: st.total, claimed: st.claimed, ready: st.ready, ownOpen: st.open - st.neededOpen - st.extraOpen, extraOpen: st.extraOpen },
      last7,
      stars7: last7.reduce((n, d) => n + (d.summary?.stars ?? 0), 0),
      pendingApprovals: approvalsAll.filter(a => a.profileId === id).length,
      premiosToDeliver: p.coupons.filter(c => c.status === 'pending').length,
      bonusStarsLeft: bonusStarsLeft(save, ctx, id),
    };
  });
}

// ───────────── family cloud ─────────────

/** "Familia y dispositivos": a player with their card, where they play and parked progress. */
export interface CloudInfoPlayer { card: ProfileCard; here: boolean; seenAt: Ms | null; parkedAt: Ms | null }
export interface CloudInfo extends Omit<CloudStatus, 'players'> { players: CloudInfoPlayer[] }

/**
 * Everything the parent area shows about the family cloud: `{ linked, code, codeText, problem,
 * lastSyncAt, waiting, removing, players: [{ card, here, seenAt, parkedAt }] }`. Not linked: every
 * player is `here`. The code is only for the parent area; never log it.
 */
export function cloudInfo(save: SaveFile, _env?: SelectorEnv): CloudInfo {
  const st = cloudStatus(save);
  return {
    ...st,
    players: st.players.map(pl => ({ card: cardOf(save, save.profiles[pl.id]), here: pl.here, seenAt: pl.seenAt, parkedAt: pl.parkedAt })),
  };
}

// ───────────── Juegos de pensar ─────────────

export interface GamesInfo {
  /** The three games in their fixed order, each with the player's level and whether today's reward is paid. */
  games: GameInfo[];
  /** Today's reward (the same for every game). */
  daily: Reward;
  /** Wins ever, of any game. */
  wins: number;
}

/** The games screen: levels and today's rewards for this player. */
export function games(save: SaveFile, env: SelectorEnv, pid: ProfileId): GamesInfo {
  const p = getProfile(save, pid);
  const daily: Reward = { pearls: CONFIG.games.daily.pearls, xp: CONFIG.games.daily.xp };
  if (!p) return { games: GAME_IDS.map(id => ({ id, best: 0, level: 1, max: CONFIG.games.maxLevel, paidToday: false })), daily, wins: 0 };
  return { games: GAME_IDS.map(id => gameInfo(p, env.day, id)), daily, wins: Math.max(0, Math.floor(p.stats.games ?? 0)) };
}

// ───────────── Escondidas, Mapas del tesoro ─────────────

/** A game with its own card on the island: this player's level and whether today's reward is paid. */
export interface LevelGameInfo<I extends 'hide' | 'maps'> {
  game: GameInfo<I>;
  /** The first win of the day pays this (as in the thinking games). */
  daily: Reward;
  /** Games won ever. */
  wins: number;
}
export type HideInfo = LevelGameInfo<'hide'>;
export type MapsInfo = LevelGameInfo<'maps'>;

function levelGame<I extends 'hide' | 'maps'>(save: SaveFile, env: SelectorEnv, pid: ProfileId, id: I, won: string): LevelGameInfo<I> {
  const p = getProfile(save, pid);
  const daily: Reward = { pearls: CONFIG.games.daily.pearls, xp: CONFIG.games.daily.xp };
  if (!p) return { game: { id, best: 0, level: 1, max: CONFIG.games.maxLevel, paidToday: false }, daily, wins: 0 };
  return { game: gameInfo(p, env.day, id), daily, wins: Math.max(0, Math.floor(p.stats[won] ?? 0)) };
}
export const hide = (save: SaveFile, env: SelectorEnv, pid: ProfileId): HideInfo => levelGame(save, env, pid, HIDE_GAME, HIDES_WON_STAT);
export const maps = (save: SaveFile, env: SelectorEnv, pid: ProfileId): MapsInfo => levelGame(save, env, pid, MAPS_GAME, MAPS_WON_STAT);

// ───────────── Geodas (Laguna Cristal) ─────────────

export interface GeodesInfo {
  game: GameInfo<'geodes'>;
  /** The first round won of the day pays this (as in the thinking games). */
  daily: Reward;
  /** Rounds won ever. */
  wins: number;
  /** Best stars of each level, 1 … max. */
  stars: number[];
  /** The twelve gems, and how many of each the player has. */
  gems: { id: GemId; n: number }[];
  found: number;
  /** The big stone holds a gem they do not have yet: in a round at the next level, and in one at a level already cleared. */
  fresh: { next: boolean; again: boolean };
}
/** Cuarzo's card, the gems in the Álbum and those round the Great Crystal (null without that player). */
export function geodes(save: SaveFile, env: SelectorEnv, pid: ProfileId): GeodesInfo | null {
  const p = getProfile(save, pid);
  if (!p) return null;
  const game = gameInfo(p, env.day, GEODES_GAME), found = gemsFound(p).length;
  return {
    game, daily: { pearls: CONFIG.games.daily.pearls, xp: CONFIG.games.daily.xp }, wins: Math.max(0, Math.floor(p.stats[GEODES_WON_STAT] ?? 0)),
    stars: Array.from({ length: game.max }, (_, i) => geodeStars(p, i + 1)), gems: GEMS.map(id => ({ id, n: gemCount(p, id) })), found,
    fresh: { next: gemDue(p, env.day, game.level), again: gemDue(p, env.day, 1) },
  };
}

// ───────────── Carrera de Planetitas ─────────────

export interface RaceInfo {
  planets: RacePlanetInfo[];
  /** Stars of all planets together. */
  stars: number;
  /** What a race finished now pays. */
  pay: RacePay;
  /** The cart they drive, and all of them with their price. */
  cart: RaceCartId;
  carts: { id: RaceCartId; price: number; owned: boolean }[];
  pearls: number;
  /** Races finished ever. */
  races: number;
}

/** The race's start card (null without that player). */
export function race(save: SaveFile, env: SelectorEnv, pid: ProfileId): RaceInfo | null {
  const p = getProfile(save, pid);
  if (!p) return null;
  return {
    planets: racePlanets(p), stars: raceStars(p), pay: racePay(p, env.day), cart: raceCart(p),
    carts: CONFIG.race.carts.map(c => ({ id: c.id, price: c.price, owned: hasRaceCart(p, c.id) })),
    pearls: p.wallet.pearls, races: Math.max(0, Math.floor(p.stats[RACE_STAT] ?? 0)),
  };
}

// ───────────── Laguna Cristal: Cristales que cantan, Boliche de Cuarzo ─────────────

/** The crystals' card: songs with their stars, the longest echo, today's prize (null without that player). */
export function chimes(save: SaveFile, env: SelectorEnv, pid: ProfileId): ChimesInfo | null {
  const p = getProfile(save, pid);
  return p ? chimesInfo(p, env.day) : null;
}
/** The alley's card: the level, today's prize, the most pins of a game, and how it asks (null without that player). */
export function bowling(save: SaveFile, env: SelectorEnv, pid: ProfileId): BowlingInfo | null {
  const p = getProfile(save, pid);
  return p ? bowlingInfo(p, env.day) : null;
}

/** Las doce uvas for this player: whether the party is on, and the wishes for the year. */
export function grapes(save: SaveFile, env: SelectorEnv, pid: ProfileId): GrapesInfo | null {
  const p = getProfile(save, pid);
  return p && env.data.grapes ? grapesInfo(p, env.day, env.data.grapes.wishes) : null;
}

/** La Rosca de Reyes for this player: whether the table is out, today's round, the dolls, and how they adorned it. */
export function rosca(save: SaveFile, env: SelectorEnv, pid: ProfileId): RoscaInfo | null {
  const p = getProfile(save, pid);
  return p && env.data.rosca ? roscaInfo(p, env.day, env.data.rosca) : null;
}

/** Nana Coco's drinks stand: the level, today's prize, the piggy bank, what the stand and the shelf of glasses have, the recipes found. */
export function aguas(save: SaveFile, env: SelectorEnv, pid: ProfileId): AguasInfo | null {
  const p = getProfile(save, pid);
  return p ? aguasInfo(p, env.day) : null;
}

/** La abejita que deletrea: the jars with their stars, the level that comes next, today's prize and the contest. */
export function bee(save: SaveFile, env: SelectorEnv, pid: ProfileId): BeeInfo | null {
  const p = getProfile(save, pid);
  return p ? beeInfo(p, env.day) : null;
}

/** Pláticas en inglés: every chat, today's two, and the passport's stamps. */
export function chats(save: SaveFile, env: SelectorEnv, pid: ProfileId): ChatsInfo | null {
  const p = getProfile(save, pid);
  return p && env.data.chats ? chatsInfo(p, env.data, env.day) : null;
}

/** The chat in English that this friend has now, or null while none of theirs is open. `sign`: wears the "Hi!" sign for it. */
export function friendChat(save: SaveFile, env: SelectorEnv, pid: ProfileId, npc: NpcId): { chat: ChatInfo; sign: boolean } | null {
  const p = getProfile(save, pid), info = chats(save, env, pid), chat = p && info ? chatOf(p, info, npc) : null;
  return chat ? { chat, sign: chat.today && !chat.done } : null;
}

// ───────────── Mi mascota ─────────────

export interface PetInfo {
  state: 'none' | 'egg' | 'pet';
  species: PetSpeciesId | null;
  variant: number;
  name: string;
  /** Egg: quests done since it was chosen, how many it takes, whether it can be opened now. */
  egg: { done: number; need: number; ready: boolean } | null;
  /** Needs right now, whole numbers 0..100 (all 0 for an egg or no pet). */
  needs: Record<PetNeed, number>;
  mood: PetMood;
  asks: PetNeed | null;
  /** Cariño and the progress inside its level. */
  bond: BondProgress;
  /** 0..1: egg = how close to hatching; pet = how grown ((level - 1) / 9). */
  grow: number;
  /** What it wears now: only items the player still owns, only pet slots. */
  outfit: EquippedOutfit;
  /** The same as the world draws it: with the paint its player put on each piece (core/dye.ts). */
  drawn: EquippedOutfit;
  tricks: PetTrick[];
  can: { feed: boolean; bathe: boolean; play: boolean };
  /** Care that still gives Cariño today. */
  today: PetTodayLeft;
  gift: PetGiftState;
  /** Foods in the Mochila this pet can eat: favourites first, then by how many there are. */
  foods: PetFoodEntry[];
  /** The find tag it loves. */
  favourite: string | null;
}

const NO_NEEDS: Record<PetNeed, number> = { food: 0, clean: 0, fun: 0 };

/** A player's pet as the screens show it; works for any player (a sibling's pet is shown too). */
export function pet(save: SaveFile, env: SelectorEnv, pid: ProfileId): PetInfo {
  const p = getProfile(save, pid);
  const st = p?.pet;
  const none: PetInfo = {
    state: 'none', species: null, variant: 0, name: '', egg: null, needs: { ...NO_NEEDS }, mood: 'happy', asks: null,
    bond: bondProgress(0), grow: 0, outfit: {}, drawn: {}, tricks: [], can: { feed: false, bathe: false, play: false },
    today: { feedLeft: 0, bathLeft: 0, playLeft: 0, patLeft: 0 }, gift: 'locked', foods: [], favourite: null,
  };
  if (!p || !st || !isPetSpecies(st.species)) return none;
  const base = { ...none, species: st.species, variant: st.variant, name: st.name, favourite: favouriteOf(st.species) };
  if (st.stage !== 'pet') {
    const egg = eggProgress(p) ?? { done: 0, need: CONFIG.pet.hatchQuests, ready: false };
    return { ...base, state: 'egg', egg, grow: egg.need > 0 ? egg.done / egg.need : 1 };
  }
  const now = env.now ?? Math.max(save.updatedAt, st.at);
  const exact = needsAt(st, now);
  const needs = { food: Math.round(exact.food), clean: Math.round(exact.clean), fun: Math.round(exact.fun) };
  const bond = bondProgress(st.bond);
  return {
    ...base,
    state: 'pet',
    needs,
    mood: moodOf(needs),
    asks: asksFor(needs),
    bond,
    grow: (bond.level - 1) / (CONFIG.pet.levels.length - 1),
    outfit: petOutfit(p, env.data),
    drawn: drawnOutfit(p, petOutfit(p, env.data)),
    tricks: petTricks(bond.level),
    // the same exact values the actions check
    can: { feed: exact.food < CONFIG.pet.fullAt, bathe: exact.clean < CONFIG.pet.cleanAt, play: exact.fun < CONFIG.pet.playedAt },
    today: todayLeft(st, env.day),
    gift: giftState(st, env.day),
    foods: petFoods(p, env.data),
  };
}

// ───────────── Biblioteca Mágica ─────────────

export interface StoryInfo {
  id: string;
  title: string;
  english: string;
  /** A book in English: `title` is English too, and `spanish` says what it means. */
  lang: 'en' | null;
  spanish: string | null;
  level: StoryMeta['level'];
  cover: StoryMeta['cover'];
  /** Level 4: how many chapters, and who is in it ('Con {a} y {b}'). */
  parts: number;
  starring: string | null;
  /** Where they left it (stories with chapters only). */
  mark: StoryMark | null;
  open: boolean;
  /** Still flying around, not on the shelf. */
  wild: boolean;
  times: number;
  last: DayKey | null;
  right: number;
  of: number;
  /** What finishing it now would pay, without the perfect bonus. */
  pays: Reward;
  /** Level 4: what each chapter not read yet pays, before the last (that one pays `pays`). Null when none is left or it has no chapters. */
  chapterPays: Reward | null;
  /** Level 4: chapters already finished, for the lit moons (all of `parts` once the story was read; 0 without chapters). */
  chaptersPaid: number;
}

export interface ShelfInfo {
  id: string;
  name: string;
  /** Its books are in English (Miss Robin's shelf). */
  lang: 'en' | null;
  prize: ItemId;
  prizeName: string;
  prizeWon: boolean;
  read: number;
  total: number;
  stories: StoryInfo[];
}

export interface LibraryInfo { shelves: ShelfInfo[]; read: number; total: number; /** Today's runaway book. */ wild: string | null }

/**
 * Who is who in the Cuentos de Lunaria. What Zona de papás says goes first; a heroine nobody chose is
 * the next player in order: the two twins from the younger ones, the cousin from the older one.
 */
export function storyFamily(save: SaveFile): StoryFamilyView {
  const set = save.family.options.storyFamily ?? {};
  const chosen = (h: Heroine | undefined): Profile | null => (h && 'id' in h ? getProfile(save, h.id) : null) ?? null;
  const taken = new Set([set.a, set.b, set.c].map(h => chosen(h)?.id).filter(Boolean));
  const free = save.order.map(id => getProfile(save, id)).filter((p): p is Profile => !!p && !taken.has(p.id));
  const take = (stage: ProfileStage): Profile | null => { const i = free.findIndex(p => p.stage === stage); return i < 0 ? null : free.splice(i, 1)[0]!; };
  const view = (h: Heroine | undefined, stage: ProfileStage): HeroineView => {
    if (h && 'name' in h) return { id: null, name: h.name, avatar: null, outfit: {} };
    const p = chosen(h) ?? take(stage);
    return p ? { id: p.id, name: p.name, avatar: p.avatar, outfit: dressed(save, p.id) } : { id: null, name: '', avatar: null, outfit: {} };
  };
  return {
    a: view(set.a, 'peque'), b: view(set.b, 'peque'), c: view(set.c, 'grande'),
    bro: set.bro ?? '', pa: set.pa ?? '', ma: set.ma ?? '', fox: set.fox ?? '', boy: set.boy ?? '',
  };
}

/** The library card of a player: shelves, covers, what was read and what reading pays today. */
export function library(save: SaveFile, env: SelectorEnv, pid: ProfileId): LibraryInfo {
  const p = getProfile(save, pid);
  const cat = env.data.library;
  const out: LibraryInfo = { shelves: [], read: 0, total: 0, wild: null };
  if (!p || !cat) return out;
  for (const sh of cat.shelves.filter(s => !s.film)) {
    const stories: StoryInfo[] = cat.stories.filter(x => shelfOf(env.data, x.id)?.id === sh.id).map(x => {
      const times = timesRead(p, x.id);
      const r = times ? p.library!.read[x.id] : null;
      const open = storyOpen(p, env.data, x.id);
      const parts = x.parts ?? 0, before = Math.max(0, parts - 1), done = Math.min(before, chaptersDone(p, x.id));
      return {
        id: x.id, title: x.title, english: x.english, lang: x.lang ?? null, spanish: x.spanish ?? null, level: x.level, cover: x.cover, parts, starring: x.starring ?? null, mark: p.library?.marks[x.id] ?? null, open, wild: !open,
        chapterPays: times === 0 && done < before ? { ...CONFIG.library.chapter } : null, chaptersPaid: times ? parts : done,
        times, last: r?.last ?? null, right: r?.right ?? 0, of: r?.of ?? 0, pays: payFor(p, x, env.day),
      };
    });
    const read = stories.filter(x => x.times > 0).length;
    out.shelves.push({
      id: sh.id, name: sh.name, lang: sh.lang ?? null, prize: sh.prize, prizeName: itemOf(env, sh.prize)?.name ?? sh.prize,
      prizeWon: !!p.library?.prizes.includes(sh.id), read, total: stories.length, stories,
    });
    out.read += read;
    out.total += stories.length;
  }
  out.wild = wildBook(p, env.data, env.day)?.id ?? null;
  return out;
}

// ───────────── Cine Luciérnaga ─────────────

export interface FilmInfo {
  id: string;
  title: string;
  english: string;
  cover: StoryMeta['cover'];
  /** Seen (always open), today's premiere, or for another day (closed until then). */
  state: 'seen' | 'today' | 'later';
  times: number;
  /** What watching it to the end pays now (a `later` one: the day it opens), without the perfect bonus. */
  pays: Reward;
}

export interface CinemaInfo {
  films: FilmInfo[];
  /** Today's premiere while it waits; null once seen today, or when there are no new ones. */
  today: string | null;
  seen: number;
  total: number;
  /** The film shelf (its id, as in `FilmResult.shelfDone`) and its prize for seeing all of it. */
  shelf: string | null;
  prize: ItemId | null;
  prizeName: string;
  prizeWon: boolean;
}

/** The cinema's programme for a player, in catalogue order (empty while the catalogue has no films). */
export function cinema(save: SaveFile, env: SelectorEnv, pid: ProfileId): CinemaInfo {
  const p = getProfile(save, pid);
  const out: CinemaInfo = { films: [], today: null, seen: 0, total: 0, shelf: null, prize: null, prizeName: '', prizeWon: false };
  const all = p ? filmsOf(env.data) : [];
  if (!p || !all.length) return out;
  out.today = premiereFilm(p, env.data, env.day)?.id ?? null;
  out.films = all.map(x => {
    const times = timesRead(p, x.id);
    return {
      id: x.id, title: x.title, english: x.english, cover: x.cover, state: times ? 'seen' : x.id === out.today ? 'today' : 'later',
      times, pays: filmPays(p, x.id, env.day),
    };
  });
  out.seen = out.films.filter(x => x.times > 0).length;
  out.total = all.length;
  // with several film shelves (one today): the first one whose prize is still to win, else the last
  const won = (id: string): boolean => !!p.library?.prizes.includes(id);
  const shelves = env.data.library!.shelves.filter(s => s.film && all.some(x => x.shelf === s.id));
  const sh = shelves.find(s => !won(s.id)) ?? shelves[shelves.length - 1]!;
  out.shelf = sh.id;
  out.prize = sh.prize;
  out.prizeName = itemOf(env, sh.prize)?.name ?? sh.prize;
  out.prizeWon = won(sh.id);
  return out;
}

// ───────────── el pueblo (core/town.ts) ─────────────

export interface TownView extends TownState {
  /** Who has put in how much, in the family's order. */
  givers: TownGiver[];
  /** Amounts to offer now. */
  offers: number[];
  /** Pearls the player has. */
  pearls: number;
  /** Stages this player has watched being built. */
  seen: number;
}

/** A project of the town as this player sees it. */
export function town(save: SaveFile, pid: ProfileId, id: TownId): TownView | null {
  const p = getProfile(save, pid);
  if (!p) return null;
  const st = townState(save, id);
  return { ...st, givers: townGivers(save, id), offers: townOffers(st), pearls: p.wallet.pearls, seen: townSeen(p, id) };
}

// ───────────── Secretos ─────────────

/** The notebook of secrets and the ducks' page of a player (`open: false` = nothing may speak of them yet). */
export function secretBook(save: SaveFile, env: SelectorEnv, pid: ProfileId): SecretBook | null {
  const p = getProfile(save, pid);
  return p ? secretBookOf(p, env.data) : null;
}

/** What the giant shell of Cayo Coral whispers next (null = this player knows it all). */
export function whisper(save: SaveFile, env: SelectorEnv, pid: ProfileId): string | null {
  const p = getProfile(save, pid);
  return p ? whisperOf(p, env.data) : null;
}

// ───────────── El secreto del Faro ─────────────

export type { ChapterView, StoryBook, StoryLight, StoryNow, StoryState } from './campaign';
export { faroLine } from './campaign';

/** The notebook of the story: every chapter with its state, the clues found, the colours at home. */
export const campaign = (save: SaveFile, env: SelectorEnv, pid: ProfileId): StoryBook | null => storyBook(save, readCtx(env), pid);

/** Where the story is now (the HUD, the island): what to do and where, or what it waits for. */
export const campaignNow = (save: SaveFile, env: SelectorEnv, pid: ProfileId): StoryNow | null => storyNow(save, readCtx(env), pid);

// ───────────── Regalos (core/gifts.ts) ─────────────

export type { GiftInput, GiftRow, WaitingGift } from './gifts';

/** A sibling on the giving screen. */
export interface GiftTarget {
  card: ProfileCard;
  /** Their wishes, in their order. */
  wishes: GiftRow[];
  /** The giver's shelves of today, without repeating the wishes. */
  today: GiftRow[];
  /** Presents of siblings waiting unopened at their door; `full` = no more fit today. */
  waiting: number;
  full: boolean;
}

export interface GiftsInfo {
  /** Pearls the player has, and presents they can still send today. */
  pearls: number;
  left: number;
  perDay: number;
  siblings: GiftTarget[];
}

/** Everything the giving screen needs, for every sibling (none = there is nobody to give to). */
export function gifts(save: SaveFile, env: SelectorEnv, pid: ProfileId): GiftsInfo {
  const p = getProfile(save, pid);
  const siblings = !p ? [] : otherProfiles(save, pid).map(card => {
    const waiting = siblingsWaiting(giftsWaiting(save, card.id));
    return { card, ...giftShelf(save, env, pid, card.id), waiting, full: waiting >= CONFIG.gifts.waiting };
  });
  return { pearls: p?.wallet.pearls ?? 0, left: giftsLeft(save, env, pid), perDay: CONFIG.gifts.perDay, siblings };
}

/** The presents standing at each house (lot 0..3, as in `houses`), the oldest first, `CONFIG.gifts.atDoor` at most: players of this device and copies alike. */
export function doorGifts(save: SaveFile, env: SelectorEnv): WaitingGift[][] {
  const owners = save.order.filter(id => save.profiles[id]);
  return Array.from({ length: CONFIG.limits.maxProfiles }, (_, lot) => (owners[lot] ? giftsWaiting(save, owners[lot]!, env.data).slice(0, CONFIG.gifts.atDoor) : []));
}

/** One present of the player, for the opening screen. */
export interface PresentInfo extends WaitingGift {
  name: string;
  clothes: boolean;
  opened: boolean;
  /** Before opening: the player already has this piece, so its price in pearls comes out. (After: what `openGift` answered.) */
  duplicate: boolean;
  thanked: boolean;
  /** Who a parent's present comes from (seal, "de Santa", what is said once thanked); null = a sibling's. */
  by: GiftGiver | null;
  /** "Dar las gracias" can be offered: opened, not thanked yet, and the giver is in the family (or it is a parent's). */
  canThank: boolean;
  /** The thank-you phrases, ready to read, in `thankGift` order. */
  thanks: string[];
}

/** A present by its letter, opened or not (null = that letter is not a present). */
export function present(save: SaveFile, env: SelectorEnv, pid: ProfileId, letterId: string): PresentInfo | null {
  const p = getProfile(save, pid);
  const l = p?.mailbox.find(x => x.id === letterId);
  const item = l?.gift?.items?.[0]?.item;
  if (!p || !l?.wrap || !item || !here(l)) return null;
  const def = itemOf(env, item), done = thanked(save, pid, letterId);
  return {
    letterId, from: { name: l.from.name, ...(l.from.id ? { id: l.from.id } : {}) }, wrap: wrapFor(env.data, l.wrap), item, phrase: l.body, sentAt: l.sentAt,
    name: def?.name ?? item, clothes: def?.kind === 'outfit', opened: l.claimed, duplicate: !l.claimed && def?.kind === 'outfit' && owned(p, item) > 0,
    ...(l.from.kind === 'parent' ? { giver: l.from.id ?? 'otro' } : {}), by: giverOf(env.data, l.from),
    thanked: done, canThank: l.claimed && !done && (l.from.kind === 'parent' || (!!l.from.id && !!getProfile(save, l.from.id))),
    thanks: (env.data.gifts?.thanks ?? []).map((_, i) => thanksText(env.data, i, item)),
  };
}

// ───────────── Modo foto ─────────────

/** The frames of the Modo foto, in order: the player's, and how the others are got (core/photo.ts). */
export { photoFrames, type PhotoFrameInfo } from './photo';
