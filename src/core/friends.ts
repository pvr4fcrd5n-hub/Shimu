/**
 * Amistad: talking (first talk of the day pays), gifts (one per friend per day, loved gifts pay
 * double), heart levels and their rewards. Dialogue choice is returned as data for the UI.
 */
import { CONFIG } from './config';
import { fail, ok, type Ctx, type Result } from './ctx';
import type { DayKey, FriendState, ItemId, NpcId, Profile, ProfileId, Reward, SaveFile } from './types';
import { clone, getProfile, itemDef, removeItem } from './common';
import { grantReward } from './economy';
import { deliverLetter } from './mail';
import { islandEvent } from './quests';
import { createRng, seedFrom } from './util/rng';
import { lineKey } from './util/hash';
import { inSeason } from './util/time';
import type { NpcDialogue } from '../data/schema';

export function friendLevelFor(points: number): number {
  let level = 0;
  for (const need of CONFIG.friendship.levels) if (points >= need) level++;
  return level;
}

export interface FriendProgress { level: number; points: number; into: number; needed: number; pct: number; max: boolean }

export function friendProgress(f: FriendState | undefined): FriendProgress {
  const points = f?.points ?? 0;
  const level = friendLevelFor(points);
  const levels = CONFIG.friendship.levels;
  if (level >= levels.length) return { level, points, into: 0, needed: 0, pct: 1, max: true };
  const from = level === 0 ? 0 : levels[level - 1];
  const needed = levels[level] - from;
  const into = points - from;
  return { level, points, into, needed, pct: Math.min(1, into / needed), max: false };
}

export function ensureFriend(p: Profile, npc: NpcId): FriendState {
  let f = p.friends[npc];
  if (!f) {
    f = { points: 0, level: 0, met: false, lastTalkDay: null, lastGiftDay: null, seen: [], heard: [], heardDay: null };
    p.friends[npc] = f;
  }
  return f;
}

export function friendLevelReward(ctx: Ctx, npc: NpcId, level: number): Reward {
  const spec = CONFIG.friendship.levelRewards[level];
  if (!spec) return {};
  const r: Reward = {};
  if (spec.pearls) r.pearls = spec.pearls;
  if (spec.boxes?.length) r.boxes = spec.boxes.slice();
  const items: { item: ItemId; qty: number }[] = [];
  const gifts = ctx.data.friendGifts[npc];
  if (spec.piece && gifts) {
    const piece = spec.piece === 1 ? gifts.piece1 : gifts.piece2;
    if (piece) items.push({ item: piece, qty: 1 });
  }
  if (spec.sticker) {
    const sticker = ctx.data.stickers[`friend:${npc}`];
    if (sticker) items.push({ item: sticker, qty: 1 });
  }
  if (items.length) r.items = items;
  return r;
}

/** Add friendship points; pays every heart level reached. Unknown NPCs are ignored. */
export function addFriendPoints(save: SaveFile, ctx: Ctx, profileId: ProfileId, npc: NpcId, points: number): number {
  const p = getProfile(save, profileId);
  const def = ctx.data.npcs[npc];
  if (!p || !def || !(points > 0)) return 0;
  const f = ensureFriend(p, npc);
  f.points += Math.floor(points);
  const target = Math.min(friendLevelFor(f.points), CONFIG.friendship.levels.length);
  while (f.level < target) {
    f.level += 1;
    const lvl = f.level;
    ctx.emit({ type: 'friend_level', profile: p.id, npc, level: lvl });
    grantReward(save, ctx, p.id, friendLevelReward(ctx, npc, lvl), 'friend', def.name, { boxSource: `friend:${npc}` });
    if (CONFIG.friendship.levelRewards[lvl]?.letter) {
      deliverLetter(save, ctx, p.id, {
        from: { kind: 'npc', id: npc, name: def.name },
        title: '¡Ya tenemos amistad!',
        body: `Me encanta platicar contigo. Gracias por visitarme tan seguido. ¡Nos vemos pronto!\n\n${def.name}`,
      });
    }
  }
  return f.points;
}

// ───────────── talk ─────────────

export interface TalkResult {
  npc: NpcId;
  /** Which dialogue set the lines come from. */
  kind: 'first' | 'level' | 'fiesta' | 'daily';
  lines: string[];
  /** Heart level of the beat, for kind 'level'. */
  level?: number;
  /** True when this was the first talk of the day (friendship and XP paid). */
  paid: boolean;
  reward?: Reward;
  /** Optional extra encouragement bubble (tasks left / day complete). */
  cheer?: string;
}

function seededPick<T>(arr: readonly T[] | undefined, ...seed: (string | number)[]): T | undefined {
  if (!arr || arr.length === 0) return undefined;
  return createRng(seedFrom(...seed)).pick(arr);
}

export function talk(save: SaveFile, ctx: Ctx, profileId: ProfileId, npc: NpcId): Result<TalkResult> {
  const p = getProfile(save, profileId);
  const def = ctx.data.npcs[npc];
  if (!p || !def) return fail('not_found');
  const dlg = ctx.data.dialogue[npc];
  const f = ensureFriend(p, npc);
  const firstMeeting = !f.met;
  f.met = true;

  let paid = false;
  let reward: Reward | undefined;
  if (f.lastTalkDay !== ctx.day) {
    f.lastTalkDay = ctx.day;
    paid = true;
    const c = CONFIG.friendship;
    const points = f.level < c.earlyBelowLevel ? c.talkPointsEarly : c.talkPoints;
    reward = { xp: c.talkXp, friendship: { npc, points } };
    grantReward(save, ctx, p.id, reward, 'friend', def.name);
  }
  islandEvent(save, ctx, p.id, { type: 'talk', npc });

  let out: TalkResult;
  if (firstMeeting) {
    if (!f.seen.includes('first')) f.seen.push('first');
    out = { npc, kind: 'first', lines: dlg?.first?.slice() ?? [], paid };
  } else {
    const unseen = levelBeatToShow(f, dlg?.levels);
    if (unseen !== null) {
      // the beat of the heart level reached; older beats still pending are left out (a line that
      // says "two hearts!" would be wrong at five, and the gifts have arrived with the level cards)
      for (let lvl = 1; lvl <= unseen; lvl++) if (!f.seen.includes(`level:${lvl}`)) f.seen.push(`level:${lvl}`);
      out = { npc, kind: 'level', level: unseen, lines: dlg?.levels?.[unseen]?.slice() ?? [], paid };
    } else {
      const line = pickTalkLine(f, dlg, ctx.day, p.id, npc, inSeason(ctx.day, CONFIG.fiesta.season));
      out = { npc, kind: line?.kind ?? 'daily', lines: line?.lines.slice() ?? [], paid };
    }
    const todo = p.day.day === ctx.day && p.day.quests.some(q => q.day === ctx.day && q.kind !== 'island' && q.status === 'open');
    const cheer = todo ? seededPick(dlg?.cheerTodo, 'cheer', ctx.day, npc)
      : p.day.completeClaimed ? seededPick(dlg?.cheerDone, 'cheer', ctx.day, npc) : undefined;
    if (cheer && (out.kind === 'daily' || out.kind === 'fiesta')) out.cheer = cheer;
  }
  if (reward) out.reward = clone(reward);
  return ok(out);
}

interface PoolLine { lines: string[]; kind: 'daily' | 'fiesta'; key: string }

/**
 * The friend's line of the day (docs/GAME_DESIGN.md §10, "Amistad"): no line repeats until every
 * line of the pool was heard (`FriendState.heard`); the pool is the daily lines, plus the fiesta
 * lines in season (an unheard fiesta line weighs CONFIG.friendship.fiestaLineWeight against 1).
 * Later talks the same day repeat the day's line. A new round never starts with the line heard
 * last. Keys of lines the friend no longer has are dropped. Updates `heard` / `heardDay`.
 */
export function pickTalkLine(
  f: FriendState, dlg: NpcDialogue | undefined, day: DayKey, profileId: ProfileId, npc: NpcId, season: boolean,
): PoolLine | null {
  const daily = (dlg?.daily ?? []).map(lines => ({ lines, kind: 'daily' as const, key: lineKey(lines) }));
  const fiesta = (dlg?.fiesta ?? []).map(lines => ({ lines, kind: 'fiesta' as const, key: lineKey(lines) }));
  // forget lines the friend no longer has at all (a fiesta line out of season stays remembered)
  const known = new Set([...daily, ...fiesta].map(l => l.key));
  f.heard = (f.heard ?? []).filter(k => known.has(k));
  const pool: PoolLine[] = [];
  const inPool = new Set<string>();
  for (const l of season ? [...daily, ...fiesta] : daily) {
    if (l.lines.length && !inPool.has(l.key)) { inPool.add(l.key); pool.push(l); }
  }
  if (!pool.length) return null;
  const last = f.heard.length ? f.heard[f.heard.length - 1] : undefined;
  if (f.heardDay === day && last !== undefined) {
    const same = pool.find(l => l.key === last);
    if (same) return same;
  }
  const heard = new Set(f.heard);
  let candidates = pool.filter(l => !heard.has(l.key));
  if (!candidates.length) {
    // every line was heard: a new round, but never the line heard last
    f.heard = [];
    candidates = pool.filter(l => l.key !== last);
    if (!candidates.length) candidates = pool;
  }
  const weight = CONFIG.friendship.fiestaLineWeight;
  const chosen = createRng(seedFrom('line', day, profileId, npc)).weighted(candidates, l => (l.kind === 'fiesta' ? weight : 1));
  f.heard.push(chosen.key);
  f.heardDay = day;
  return chosen;
}

/** Highest reached heart level whose beat was not shown yet (only if the dialogue has it). */
function levelBeatToShow(f: FriendState, levels: Record<number, string[]> | undefined): number | null {
  for (let lvl = f.level; lvl >= 1; lvl--) {
    if (!f.seen.includes(`level:${lvl}`) && levels?.[lvl]?.length) return lvl;
  }
  return null;
}

// ───────────── gifts ─────────────

const GIFTABLE = new Set(['find', 'gift', 'seed', 'material']);

/** `FriendState.seen` entry recording that the kid discovered a loved item. */
export const lovedKey = (item: ItemId): string => `loved:${item}`;

/** Loved items of a friend the kid has discovered by giving them. */
export function knownLoves(f: FriendState | undefined, loves: readonly ItemId[]): ItemId[] {
  return f ? loves.filter(item => f.seen.includes(lovedKey(item))) : [];
}

export interface GiftResult {
  loved: boolean;
  /** Friendship points gained from the gift itself (0 when it only delivered a quest item). */
  points: number;
  /** An island quest "deliver" was completed with this gift. */
  delivered: boolean;
  line?: string;
}

export function canGift(save: SaveFile, ctx: Ctx, profileId: ProfileId, npc: NpcId): boolean {
  const f = getProfile(save, profileId)?.friends[npc];
  return !f || f.lastGiftDay !== ctx.day;
}

/**
 * Give one item to a friend. One gift per friend per day pays friendship (loved items double).
 * An item an open "deliver" quest asks for can always be handed over (the quest pays).
 */
export function gift(save: SaveFile, ctx: Ctx, profileId: ProfileId, npc: NpcId, item: ItemId): Result<GiftResult> {
  const p = getProfile(save, profileId);
  const npcDef = ctx.data.npcs[npc];
  const def = itemDef(ctx, item);
  if (!p || !npcDef || !def) return fail('not_found');
  if (!GIFTABLE.has(def.kind)) return fail('not_allowed');
  if ((p.inventory[item] ?? 0) <= 0) return fail('not_owned');
  const f = ensureFriend(p, npc);
  const wantsDelivery = p.day.day === ctx.day && p.day.quests.some(q =>
    q.kind === 'island' && q.status === 'open' && q.day === ctx.day &&
    q.goal.type === 'deliver' && q.goal.item === item && q.goal.npc === npc);
  const giftAvailable = f.lastGiftDay !== ctx.day;
  if (!giftAvailable && !wantsDelivery) return fail('limit_reached');

  removeItem(p, item, 1);
  const loved = npcDef.loves.includes(item);
  // the kid now knows this friend loves it (shown in the friend card)
  if (loved && !f.seen.includes(lovedKey(item))) f.seen.push(lovedKey(item));
  let points = 0;
  if (giftAvailable) {
    f.lastGiftDay = ctx.day;
    f.met = true;
    points = loved ? CONFIG.friendship.lovedGiftPoints : CONFIG.friendship.giftPoints;
    grantReward(save, ctx, p.id, { friendship: { npc, points } }, 'friend', npcDef.name);
  }
  const done = wantsDelivery ? islandEvent(save, ctx, p.id, { type: 'deliver', item, npc }) : [];
  const dlg = ctx.data.dialogue[npc];
  const line = seededPick(loved ? dlg?.giftLoved : dlg?.giftLiked, 'gift', ctx.day, npc, item);
  return ok({ loved, points, delivered: done.length > 0, ...(line ? { line } : {}) });
}
