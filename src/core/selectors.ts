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
  BoxInstance, BoxTier, CouponInstance, DayKey, DaySummary, EquippedOutfit, IslandId, IslandQuest, ItemDef,
  ItemId, ItemKind, Letter, LifeQuest, Ms, NpcId, OutfitSlot, Profile, ProfileId, Quest, Rarity, Reward,
  SaveFile, StudyQuest, TaskDef, AvatarSpec,
} from './types';
import { OUTFIT_SLOTS } from './types';
import { getProfile } from './common';
import { levelProgress, type LevelProgress } from './economy';
import {
  DAILY_GIFT_STAT, dailyGiftPreview, dayCompleteStatus, passesLeft, sortTasks, storedDayTrusted, type DayCompleteStatus,
} from './quests';
import { canHitPinata, fiestaActive, islandViews, plotView, roscaAvailable, spawnItem, type IslandView, type PlotView, type SpawnInput, type SpawnView } from './world';
import { boutiqueStock, couponList, pendingCoupons, sellPrice, tienditaStock, type CouponView, type StockEntry } from './shop';
import { canGift, friendProgress, knownLoves, type FriendProgress } from './friends';
import { CARINITO_MESSAGES, canReceiveCarinito, canSendCarinito, unreadCount } from './mail';
import { familyStars, lighthouseGlow, teamMilestones, type TeamMilestoneView } from './team';
import { collectionProgress, type CollectionProgress } from './wardrobe';
import { scheduledTasks, streakMilestone } from './streak';
import { bonusStarsLeft, pendingApprovals, type ApprovalItem } from './family';
import { createNullLearning } from './learning';
import { createRng, seedFrom } from './util/rng';
import { addDays, dayKey, isDayKey, isQuietHour } from './util/time';

// ───────────── environment ─────────────

/** What selectors need besides the save: the catalogs and the current game day. */
export interface SelectorEnv { data: Catalogs; day: DayKey }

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
    const p = save.profiles[pid];
    const d = p?.day.day;
    if (d && isDayKey(d) && d > day && storedDayTrusted(save, p, now)) day = d;
  }
  return day;
}

export function makeEnv(save: SaveFile, data: Catalogs, now: Ms): SelectorEnv {
  return { data, day: gameDay(save, now) };
}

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

export interface ProfileCard { id: ProfileId; name: string; avatar: AvatarSpec; outfit: EquippedOutfit; level: number; active: boolean }

/** Profiles in display order (profile picker). */
export function profileList(save: SaveFile): ProfileCard[] {
  return save.order.filter(id => save.profiles[id]).map(id => {
    const p = save.profiles[id];
    return { id, name: p.name, avatar: p.avatar, outfit: p.outfit, level: p.level, active: save.activeProfile === id };
  });
}

/** The other profiles (the twin strolling on the island, Cariñito targets). */
export function otherProfiles(save: SaveFile, pid: ProfileId | null): ProfileCard[] {
  return profileList(save).filter(c => c.id !== pid);
}

// ───────────── level, wallet, streak ─────────────

export interface LevelInfo extends LevelProgress { xp: number }

export function levelInfo(p: Profile): LevelInfo {
  return { ...levelProgress(p.xp), level: p.level, xp: p.xp };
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
    ready: st.ready, claimed: st.claimed, today: p.history[env.day] ?? null,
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
  const island = log.island.find(q => q.status === 'open');
  if (island) return { kind: 'quest', quest: island };
  if (p.boxes.length) return { kind: 'boxes', count: p.boxes.length };
  const ctx = readCtx(env);
  const milestone = teamMilestones(save, ctx, pid).find(m => m.reached && !m.claimed);
  if (milestone) return { kind: 'claim', what: 'lighthouse', id: milestone.id };
  const col = collectionProgress(save, ctx, pid).find(c => c.complete && !c.claimed);
  if (col) return { kind: 'claim', what: 'collection', id: col.id };
  const letter = p.mailbox.find(l => !l.claimed);
  if (letter) return { kind: 'claim', what: 'letter', id: letter.id };
  return { kind: 'done' };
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
  /** New non-outfit items (Mochila). */
  bag: number;
  /** Unopened gift boxes. */
  boxes: number;
  /** Team milestones this profile can claim (Faro). */
  lighthouse: number;
  /** Complete collections with an unclaimed bonus. */
  collections: number;
  dailyGift: boolean;
  dayComplete: boolean;
}

export function badges(save: SaveFile, env: SelectorEnv, pid: ProfileId): Badges | null {
  const p = getProfile(save, pid);
  if (!p) return null;
  const ctx = readCtx(env);
  const today = p.day.day === env.day;
  const open = (q: Quest) => today && q.day === env.day && q.status === 'open';
  let wardrobe = 0, bag = 0;
  for (const id of p.fresh) {
    if (itemOf(env, id)?.kind === 'outfit') wardrobe++; else bag++;
  }
  return {
    quests: p.day.quests.filter(q => q.kind !== 'island' && open(q)).length,
    adventures: p.day.quests.filter(q => q.kind === 'island' && open(q)).length,
    mail: unreadCount(save, pid),
    wardrobe, bag,
    boxes: p.boxes.length,
    lighthouse: teamMilestones(save, ctx, pid).filter(m => m.reached && !m.claimed).length,
    collections: collectionProgress(save, ctx, pid).filter(c => c.complete && !c.claimed).length,
    dailyGift: today && !p.day.dailyGiftClaimed,
    dayComplete: dayCompleteStatus(save, ctx, pid).ready,
  };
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

export interface CollectionInfo extends CollectionProgress { claimable: boolean }

/** Colecciones with progress; claimable ones first, then by progress. */
export function collections(save: SaveFile, env: SelectorEnv, pid: ProfileId): CollectionInfo[] {
  if (!getProfile(save, pid)) return [];
  return collectionProgress(save, readCtx(env), pid)
    .map(c => ({ ...c, claimable: c.complete && !c.claimed }))
    .sort((a, b) => Number(b.claimable) - Number(a.claimable) || Number(a.claimed) - Number(b.claimed) || b.owned - a.owned);
}

export interface BagItem { item: ItemId; name: string; kind: ItemKind; rarity: Rarity; qty: number; fresh: boolean; /** Tiendita buys it for this (0 = not sellable). */ sell: number }

export interface Inventory {
  finds: BagItem[];
  /** Treats and gifts for friends (includes the piñata candy). */
  gifts: BagItem[];
  seeds: BagItem[];
  stickers: BagItem[];
  other: BagItem[];
  /** Outfit pieces owned (they live in Ropa). */
  outfits: number;
}

/** Mochila grouped by kind. */
export function inventory(save: SaveFile, env: SelectorEnv, pid: ProfileId): Inventory {
  const out: Inventory = { finds: [], gifts: [], seeds: [], stickers: [], other: [], outfits: 0 };
  const p = getProfile(save, pid);
  if (!p) return out;
  for (const [id, qty] of Object.entries(p.inventory)) {
    if (qty <= 0) continue;
    const def = itemOf(env, id);
    if (!def) continue;
    if (def.kind === 'outfit') { out.outfits++; continue; }
    const row: BagItem = { item: id, name: def.name, kind: def.kind, rarity: def.rarity, qty, fresh: p.fresh.includes(id), sell: sellPrice(def) };
    const list = def.kind === 'find' ? out.finds : def.kind === 'gift' ? out.gifts : def.kind === 'seed' ? out.seeds
      : def.kind === 'sticker' ? out.stickers : out.other;
    list.push(row);
  }
  const sort = (a: BagItem, b: BagItem) => Number(b.fresh) - Number(a.fresh) || a.name.localeCompare(b.name, 'es');
  for (const k of ['finds', 'gifts', 'seeds', 'stickers', 'other'] as const) out[k].sort(sort);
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
  /** Can be bought right now (affordable, and an outfit piece not owned yet). */
  canBuy: boolean;
}

function shopRows(p: Profile, env: SelectorEnv, stock: StockEntry[]): ShopEntry[] {
  return stock.map(e => {
    const def = itemOf(env, e.item)!;
    const affordable = p.wallet.pearls >= e.price;
    return { ...e, name: def.name, kind: def.kind, rarity: def.rarity, affordable, canBuy: affordable && !(def.kind === 'outfit' && e.owned > 0) };
  });
}

/** Today's Boutique (8 pieces, same rotation for both twins, filtered by level and season). */
export function boutique(save: SaveFile, env: SelectorEnv, pid: ProfileId): ShopEntry[] {
  const p = getProfile(save, pid);
  return p ? shopRows(p, env, boutiqueStock(save, readCtx(env), pid)) : [];
}

/** Tiendita de Tito: seeds and treats in season. */
export function tiendita(save: SaveFile, env: SelectorEnv, pid: ProfileId): ShopEntry[] {
  const p = getProfile(save, pid);
  return p ? shopRows(p, env, tienditaStock(save, readCtx(env), pid)) : [];
}

export interface SellEntry { item: ItemId; name: string; rarity: Rarity; qty: number; price: number; total: number }

/** Finds the Tiendita buys, with the price each and for all. */
export function sellable(save: SaveFile, env: SelectorEnv, pid: ProfileId): SellEntry[] {
  return inventory(save, env, pid).finds.filter(f => f.sell > 0)
    .map(f => ({ item: f.item, name: f.name, rarity: f.rarity, qty: f.qty, price: f.sell, total: f.sell * f.qty }));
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

const TAG_ORDER = ['concha', 'bicho', 'pez', 'fruta', 'flor', 'tesoro'];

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
      entries.sort((a, b) => a.rarity - b.rarity || a.name.localeCompare(b.name, 'es'));
      return { tag, entries, found: entries.filter(e => e.found > 0).length, total: entries.length };
    });
  return {
    sections,
    found: sections.reduce((n, s) => n + s.found, 0),
    total: sections.reduce((n, s) => n + s.total, 0),
    stickers: p?.album.stickers.slice() ?? [],
  };
}

// ───────────── mail ─────────────

export function mailbox(save: SaveFile, pid: ProfileId): { letters: Letter[]; unread: number } {
  const p = getProfile(save, pid);
  if (!p) return { letters: [], unread: 0 };
  return { letters: p.mailbox.slice().sort((a, b) => b.sentAt - a.sentAt), unread: unreadCount(save, pid) };
}

export interface CarinitoInfo {
  canSend: boolean;
  /** Other profiles that can still receive a Cariñito today (each gets at most one a day). */
  targets: ProfileCard[];
  messages: readonly { title: string; body: string }[];
}

export function carinito(save: SaveFile, env: SelectorEnv, pid: ProfileId): CarinitoInfo {
  const ctx = readCtx(env);
  const targets = otherProfiles(save, pid).filter(c => canReceiveCarinito(save, ctx, c.id));
  return { canSend: targets.length > 0 && canSendCarinito(save, ctx, pid), targets, messages: CARINITO_MESSAGES };
}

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
  /** The Rosca de Reyes table is up and this profile has not cut it yet. */
  rosca: boolean;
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
    rosca: !!p && roscaAvailable(save, ctx, pid),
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
};

/** What an error means for a given action (keys are `GameActions` names), when it says more than the generic text. */
export const ACTION_ERROR_TEXT: Readonly<Record<string, Partial<Record<ErrorCode, string>>>> = {
  plantSeed: { limit_reached: 'Tu jardín está lleno. Cosecha una planta primero.', already_done: 'Aquí ya hay una plantita.' },
  saveOutfit: { limit_reached: 'Ya guardaste 6 atuendos. Borra uno para guardar otro.' },
  buyCoupon: { limit_reached: 'Ya lo canjeaste esta semana. ¡Pronto podrás otra vez!' },
  giveGift: { limit_reached: 'Hoy ya le diste un regalo. ¡Mañana puedes darle otro!' },
  sendCarinito: { limit_reached: 'Hoy ya hubo Cariñito. ¡Mañana mandas otro!' },
  grantBonusStars: { limit_reached: 'Hoy ya diste todas las estrellas extra.' },
  createProfile: { limit_reached: 'Ya no caben más perfiles.' },
  claimDailyGift: { already_done: 'Ya abriste tu Regalo del día. ¡Mañana hay otro!' },
  hitPinata: { already_done: 'Hoy ya le pegaste a la piñata. ¡Mañana otra vez!' },
  shakeTree: { already_done: 'Este árbol ya dio su fruta hoy. ¡Mañana tendrá más!' },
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
  today: { done: number; pending: number; passed: number; open: number; total: number; claimed: boolean };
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
      today: { done: st.done, pending: st.pending, passed: st.passed, open: st.open, total: st.total, claimed: st.claimed },
      last7,
      stars7: last7.reduce((n, d) => n + (d.summary?.stars ?? 0), 0),
      pendingApprovals: approvalsAll.filter(a => a.profileId === id).length,
      premiosToDeliver: p.coupons.filter(c => c.status === 'pending').length,
      bonusStarsLeft: bonusStarsLeft(save, ctx, id),
    };
  });
}
