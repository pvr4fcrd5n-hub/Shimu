/**
 * The single door through which rewards enter a profile, plus level math.
 * Pearls, lifetime stars, XP (with level-ups and their rewards), items ("fresh" marks), boxes and
 * friendship all go through `grantReward`, which also keeps the day's summary, unlocks islands
 * and announces team milestones that became claimable.
 */
import { CONFIG } from './config';
import { fail, ok, type Ctx, type Result } from './ctx';
import type { Catalogs } from '../data/schema';
import type { BoxTier, DayKey, ItemGrant, ItemId, Profile, ProfileId, Reward, RewardReason, SaveFile } from './types';
import { addItem, clone, collectedPiece, getProfile, owned, summaryFor } from './common';
import { uid } from './util/id';
import { addFriendPoints } from './friends';
import { sendSystemLetter } from './mail';
import { checkIslandUnlocks } from './world';
import { familyStars } from './team';

// ───────────── levels ─────────────

/** XP needed to go from `level` to `level + 1`. */
export function xpToNext(level: number): number {
  const { base, step } = CONFIG.levels;
  return base + step * (Math.max(1, level) - 1);
}

/** Total XP needed to reach `level` from level 1. */
export function xpForLevel(level: number): number {
  const L = Math.min(Math.max(1, Math.floor(level)), CONFIG.levels.max);
  const n = L - 1;
  // sum_{k=1..n} (base + step·(k−1)) = n·base + step·n(n−1)/2
  return n * CONFIG.levels.base + (CONFIG.levels.step * n * (n - 1)) / 2;
}

export function levelForXp(xp: number): number {
  let level = 1;
  while (level < CONFIG.levels.max && xp >= xpForLevel(level + 1)) level++;
  return level;
}

export interface LevelProgress {
  level: number;
  /** XP earned inside the current level. */
  into: number;
  /** XP the current level needs in total (0 at max level). */
  needed: number;
  /** 0..1 (1 at max level). */
  pct: number;
  max: boolean;
}

export function levelProgress(xp: number): LevelProgress {
  const level = levelForXp(xp);
  if (level >= CONFIG.levels.max) return { level, into: xp - xpForLevel(level), needed: 0, pct: 1, max: true };
  const into = xp - xpForLevel(level);
  const needed = xpToNext(level);
  return { level, into, needed, pct: Math.min(1, Math.max(0, into / needed)), max: false };
}

/** The gift piece of a level (CONFIG.levels.gifts → `data.levelGifts`), when the catalog has it. */
export function levelGiftItem(data: Pick<Catalogs, 'levelGifts' | 'items'>, level: number): ItemId | null {
  const g = CONFIG.levels.gifts.find(x => x.level === level);
  const id = g ? data.levelGifts?.[g.piece] : undefined;
  return id && Object.prototype.hasOwnProperty.call(data.items, id) ? id : null;
}

/** What reaching `level` pays: a box and pearls, plus the level's gift piece when `data` is given and has one. */
export function levelUpReward(level: number, data?: Pick<Catalogs, 'levelGifts' | 'items'>): Reward {
  const big = CONFIG.levels.bigLevels.includes(level);
  const r = big ? CONFIG.levels.bigReward : CONFIG.levels.reward;
  const out: Reward = { pearls: r.pearls, boxes: r.boxes.slice() };
  const gift = data ? levelGiftItem(data, level) : null;
  if (gift) out.items = [{ item: gift, qty: 1 }];
  return out;
}

/**
 * Gift pieces of levels the player already has but whose piece it does not own: given now, with a
 * letter from Lumi. Happens when the level was reached on a version without the gift (a device that
 * had not updated yet). The piece is owned once and never sold, so this runs any number of times.
 */
export function checkLevelGifts(save: SaveFile, ctx: Ctx, profileId: ProfileId): ItemId[] {
  const p = getProfile(save, profileId);
  if (!p) return [];
  const given: ItemId[] = [];
  for (const g of CONFIG.levels.gifts) {
    if (g.level > p.level) continue;
    const id = levelGiftItem(ctx.data, g.level);
    if (!id || owned(p, id) > 0) continue;
    addItem(ctx, p, id, 1);
    announceCollections(ctx, p, id);
    given.push(id);
    sendSystemLetter(save, ctx, p.id, `¡Tu regalo del nivel ${g.level}!`,
      `Llegaste al nivel ${g.level} y te guardé un regalo: ${ctx.data.items[id]!.name}. Ya está en tu Ropa. ¡Con cariño, Lumi!`);
  }
  return given;
}

// ───────────── rewards ─────────────

const nonNeg = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
const BOX_TIERS: readonly BoxTier[] = ['small', 'medium', 'big'];

/** A clean copy of a reward: whole non-negative numbers, valid boxes, positive item quantities. */
export function normalizeReward(r: Reward | undefined | null): Reward {
  const out: Reward = {};
  if (!r || typeof r !== 'object') return out;
  const pearls = nonNeg(r.pearls), stars = nonNeg(r.stars), xp = nonNeg(r.xp);
  if (pearls) out.pearls = pearls;
  if (stars) out.stars = stars;
  if (xp) out.xp = xp;
  const items: ItemGrant[] = Array.isArray(r.items)
    ? r.items.filter(g => g && typeof g.item === 'string' && nonNeg(g.qty) > 0).map(g => ({ item: g.item, qty: nonNeg(g.qty) }))
    : [];
  if (items.length) out.items = items;
  const boxes = Array.isArray(r.boxes) ? r.boxes.filter(b => BOX_TIERS.includes(b)) : [];
  if (boxes.length) out.boxes = boxes;
  if (r.friendship && typeof r.friendship.npc === 'string' && nonNeg(r.friendship.points) > 0) {
    out.friendship = { npc: r.friendship.npc, points: nonNeg(r.friendship.points) };
  }
  return out;
}

export function isEmptyReward(r: Reward): boolean {
  return !r.pearls && !r.stars && !r.xp && !r.items?.length && !r.boxes?.length && !r.friendship;
}

/** Sum rewards (for displays and combined payouts). */
export function addRewards(...rs: (Reward | undefined)[]): Reward {
  const out: Reward = {};
  for (const r0 of rs) {
    const r = normalizeReward(r0);
    if (r.pearls) out.pearls = (out.pearls ?? 0) + r.pearls;
    if (r.stars) out.stars = (out.stars ?? 0) + r.stars;
    if (r.xp) out.xp = (out.xp ?? 0) + r.xp;
    if (r.items) out.items = [...(out.items ?? []), ...r.items];
    if (r.boxes) out.boxes = [...(out.boxes ?? []), ...r.boxes];
    if (r.friendship) out.friendship = r.friendship;
  }
  return out;
}

export interface GrantOptions {
  /** Day whose summary gets the pearls/stars (default today; approvals of older quests pass the quest's day). */
  day?: DayKey;
  /** Skip the generic `reward` event (when a specific event like level_up/day_complete carries it). */
  silent?: boolean;
  /** Source tag for boxes granted by this reward (default: the reason). */
  boxSource?: string;
}

/**
 * Give a reward to a profile. Returns the normalized reward actually applied.
 * Never takes anything away: negative or malformed amounts are ignored.
 */
export function grantReward(
  save: SaveFile, ctx: Ctx, profileId: ProfileId, reward: Reward, reason: RewardReason,
  label?: string, opts: GrantOptions = {},
): Result<Reward> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const r = normalizeReward(reward);
  if (isEmptyReward(r)) return ok(r);
  if (!opts.silent) {
    ctx.emit({ type: 'reward', profile: p.id, reward: clone(r), reason, ...(label ? { label } : {}) });
  }
  const day = opts.day ?? ctx.day;
  const summary = summaryFor(p, day);

  if (r.pearls) {
    p.wallet.pearls = Math.max(0, p.wallet.pearls + r.pearls);
    summary.pearls += r.pearls;
  }

  if (r.stars) {
    const teamBefore = familyStars(save);
    p.wallet.stars += r.stars;
    summary.stars += r.stars;
    checkIslandUnlocks(save, ctx, p.id);
    announceTeamMilestones(ctx, teamBefore, familyStars(save));
  }

  for (const g of r.items ?? []) {
    const isNew = addItem(ctx, p, g.item, g.qty);
    if (isNew) announceCollections(ctx, p, g.item);
  }

  for (const tier of r.boxes ?? []) {
    p.boxes.push({ id: uid('box', ctx.rng), tier, source: opts.boxSource ?? reason, at: ctx.now });
  }

  if (r.friendship) addFriendPoints(save, ctx, p.id, r.friendship.npc, r.friendship.points);

  if (r.xp) addXp(save, ctx, p, r.xp, day);

  return ok(r);
}

function addXp(save: SaveFile, ctx: Ctx, p: Profile, xp: number, day: DayKey): void {
  p.xp += xp;
  const target = levelForXp(p.xp);
  while (p.level < target) {
    p.level += 1;
    const reward = levelUpReward(p.level, ctx.data);
    // a gift piece is owned once: one that arrived earlier (checkLevelGifts) is not given again
    if (reward.items) {
      reward.items = reward.items.filter(g => owned(p, g.item) <= 0);
      if (!reward.items.length) delete reward.items;
    }
    ctx.emit({ type: 'level_up', profile: p.id, level: p.level, reward: clone(reward) });
    // level rewards carry no XP, so this never recurses into another level-up
    grantReward(save, ctx, p.id, reward, 'level_up', undefined, { day, silent: true, boxSource: `level${p.level}` });
  }
}

function announceTeamMilestones(ctx: Ctx, before: number, after: number): void {
  for (const m of CONFIG.team.milestones) {
    if (before < m.stars && after >= m.stars) {
      ctx.emit({ type: 'toast', text: '¡El Faro de Estrellas brilla más! Hay un regalo para cada quien.', icon: 'faro', tone: 'good' });
      return;
    }
  }
}

function announceCollections(ctx: Ctx, p: Profile, item: string): void {
  for (const c of ctx.data.collections) {
    if (!c.pieces.includes(item) || p.collectionsClaimed.includes(c.id)) continue;
    if ((p.album.finds[item] ?? 0) > 0) continue; // found before (and sold): it was told then
    if (c.pieces.every(id => collectedPiece(ctx, p, id))) {
      ctx.emit({ type: 'collection_complete', profile: p.id, collection: c.id });
    }
  }
}
