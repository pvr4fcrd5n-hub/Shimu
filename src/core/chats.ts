/**
 * Pláticas en inglés (docs/GAME_DESIGN.md): short chats in English with the friends of the islands (src/data/chats).
 *
 *  - A chat opens once every lesson whose words it uses was begun (`ChatDef.needs`). Whoever is `grande` has all of them.
 *  - Each day two friends wear the "Hi!" sign: the first open chats without a stamp, in the catalogue's order, one a friend and only
 *    on islands one can go to. With no new one left they are two of the old ones, others each day. Any open chat can be had at any time.
 *    Once chosen they stay for that day whatever is learned, had or opened meanwhile (`keepChats`, around every action); while
 *    there are fewer than two, one that opens joins them at once.
 *  - The first time it is had to its end it leaves its stamp in the passport and pays `CONFIG.chats.first`. One of today's two, had
 *    again, pays `again` once that day. Nothing is lost by a wrong answer: only the ink changes (gold with hardly a miss).
 *  - So many stamps bring a thing each (`ChatCatalog.prizes`), once. One that was missed (the catalogue got it later) comes with
 *    the next chat, one at a time.
 *
 * No save field of its own. `Profile.stats` (a missing number is 0; an older version ignores them):
 *   'chat:<id>'       times it was had to its end      'chat:gold:<id>'  1 = its stamp is golden
 *   'chat:day:<id>'   the last day it was had, in days since 1970
 *   'chat:pick:<id>'  the last day its place was kept         'chat:prize:<item>'  1 = the passport brought it
 */
import type { Catalogs, ChatDef, ChatLevel } from '../data/schema';
import { getProfile, itemDef, owned } from './common';
import { CONFIG } from './config';
import { fail, ok, type Ctx, type Result } from './ctx';
import { grantReward } from './economy';
import type { DayKey, ItemId, NpcId, Profile, ProfileId, Reward, SaveFile } from './types';
import { diffDays } from './util/time';

const C = CONFIG.chats;

/** Saved keys. Never change their shape: saves hold them. */
export const chatKey = (id: string): string => `chat:${id}`;
export const chatGoldKey = (id: string): string => `chat:gold:${id}`;
export const chatDayKey = (id: string): string => `chat:day:${id}`;
export const chatPickKey = (id: string): string => `chat:pick:${id}`;
export const chatPrizeKey = (item: ItemId): string => `chat:prize:${item}`;

const num = (p: Profile, key: string): number => { const v = p.stats[key]; return typeof v === 'number' && v > 0 && v < Infinity ? Math.floor(v) : 0; };
/** Never under 1: a missing number is 0, and a device that lost its clock may say 1969. */
const ordinal = (day: DayKey): number => Math.max(1, diffDays('1970-01-01', day));

export interface ChatInfo {
  id: string;
  npc: NpcId;
  level: ChatLevel;
  title: string;
  /** Its lessons were begun: it can be had. */
  open: boolean;
  /** Its friend lives on an island this player can go to. */
  near: boolean;
  /** Times it was had to its end: with one, its stamp is in the passport. */
  times: number;
  gold: boolean;
  /** One of today's two. */
  today: boolean;
  /** It was had today. */
  done: boolean;
}

export interface ChatsInfo {
  /** Every chat, in the order in which they open. */
  list: ChatInfo[];
  /** Today's two (fewer when fewer are open), also those that were had already. */
  today: ChatInfo[];
  stamps: number;
  golden: number;
  /** The next thing the passport brings, and how many stamps are missing. */
  next: { at: number; item: ItemId; left: number } | null;
}

const begun = (p: Profile, c: ChatDef): boolean => p.stage === 'grande' || c.needs.every(n => p.learning.taught?.[n] === true);

/** Today's two: the ones chosen before today, then the first ones without a stamp; without any, old ones in turn. */
function pickToday(list: ChatInfo[], day: number, p: Profile): Set<string> {
  const out: ChatInfo[] = [], can = list.filter(c => c.open && c.near);
  const add = (c: ChatInfo): void => { if (out.length < C.perDay && !out.some(q => q.npc === c.npc)) out.push(c); };
  can.filter(c => num(p, chatPickKey(c.id)) === day).forEach(add);
  can.filter(c => !c.times).forEach(add);
  // the friends take turns, and each time it is a friend's turn it is with another of their chats
  const old = can.filter(c => c.times > 0 && !out.some(q => q.npc === c.npc)), friends = [...new Set(old.map(c => c.npc))];
  const n = friends.length, places = Math.min(n, C.perDay - out.length);
  for (let i = 0; i < places; i++) {
    const turn = day * places + i, his = old.filter(c => c.npc === friends[turn % n]);
    add(his[Math.floor(turn / n) % his.length]!);
  }
  return new Set(out.map(c => c.id));
}

export function chatsInfo(p: Profile, data: Catalogs, day: DayKey): ChatsInfo {
  const today = ordinal(day), islands = new Set(p.islands.unlocked);
  const list: ChatInfo[] = (data.chats?.list ?? []).map(c => ({
    id: c.id, npc: c.npc, level: c.level, title: c.title, open: begun(p, c) || num(p, chatKey(c.id)) > 0, near: islands.has(data.npcs[c.npc]?.island ?? 'shimu'),
    times: num(p, chatKey(c.id)), gold: num(p, chatGoldKey(c.id)) > 0, today: false, done: num(p, chatKey(c.id)) > 0 && num(p, chatDayKey(c.id)) === today,
  }));
  const picked = pickToday(list, today, p);
  for (const c of list) c.today = picked.has(c.id);
  const stamps = list.filter(c => c.times > 0).length;
  const at = Object.keys(data.chats?.prizes ?? {}).map(Number).sort((a, b) => a - b).find(n => n > stamps);
  return {
    list, today: list.filter(c => c.today), stamps, golden: list.filter(c => c.gold).length,
    next: at === undefined ? null : { at, item: data.chats!.prizes[at]!, left: at - stamps },
  };
}

const twoOf = (p: Profile, data: Catalogs, day: DayKey): string[] => chatsInfo(p, data, day).today.map(c => c.id);

/**
 * Around anything the player does (`mine` in game.ts): call it before, and what it returns after. If one of today's two would
 * have lost its place, they are written down and stay. Nothing is written otherwise: a save that only waited is not "progress"
 * for the family cloud (`progressSum`).
 */
export function keepChats(p: Profile, data: Catalogs, day: DayKey): () => void {
  const before = twoOf(p, data, day);
  return () => {
    const now = twoOf(p, data, day);
    if (before.some(id => !now.includes(id))) for (const id of before) p.stats[chatPickKey(id)] = ordinal(day);
  };
}

/** The next thing that so many stamps have earned and that was not given yet. */
function duePrize(p: Profile, ctx: Ctx, stamps: number): ItemId | null {
  const prizes = ctx.data.chats?.prizes ?? {};
  for (const at of Object.keys(prizes).map(Number).sort((a, b) => a - b)) {
    const item = prizes[at]!;
    if (at > stamps || !itemDef(ctx, item) || num(p, chatPrizeKey(item))) continue;
    p.stats[chatPrizeKey(item)] = 1;
    if (owned(p, item) <= 0) return item;
  }
  return null;
}

/** The chat this friend has now: today's, else the first open one without a stamp, else the one had longest ago. null = none is open yet. */
export function friendChat(p: Profile, info: ChatsInfo, npc: NpcId): ChatInfo | null {
  const his = info.list.filter(c => c.npc === npc && c.open), last = (c: ChatInfo): number => num(p, chatDayKey(c.id));
  return his.find(c => c.today && !c.done) ?? his.find(c => !c.times) ?? [...his].sort((a, b) => last(a) - last(b))[0] ?? null;
}

export interface ChatResult {
  id: string;
  /** Its stamp is new. */
  first: boolean;
  /** The stamp is golden, and it became so now. */
  gold: boolean;
  goldNow: boolean;
  /** What was paid (nothing for an old one that is not of today). */
  reward: Reward | null;
  stamps: number;
  /** What that many stamps brought, when it was given now (it is not in `reward`). */
  prize: ItemId | null;
}

/** A chat was had to its end, with so many wrong answers. */
export function finishChat(save: SaveFile, ctx: Ctx, profileId: ProfileId, id: string, misses: number): Result<ChatResult> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const info = chatsInfo(p, ctx.data, ctx.day), c = info.list.find(q => q.id === id);
  if (!c) return fail('not_found');
  if (!c.open) return fail('locked');
  if (!Number.isInteger(misses) || misses < 0) return fail('invalid');
  const keep = keepChats(p, ctx.data, ctx.day);
  const first = !c.times, gold = c.gold || misses <= C.goldMisses;
  p.stats[chatKey(id)] = c.times + 1;
  if (gold) p.stats[chatGoldKey(id)] = 1;
  p.stats[chatDayKey(id)] = ordinal(ctx.day);
  keep();
  const pays: Reward | null = first ? { pearls: C.first.pearls, xp: C.first.xp, friendship: { npc: c.npc, points: C.first.friendship } } : c.today && !c.done ? { pearls: C.again.pearls, xp: C.again.xp } : null;
  const paid = pays ? grantReward(save, ctx, p.id, pays, 'other', 'Plática en inglés') : null, reward = paid?.ok ? paid.value : null;
  const stamps = info.stamps + (first ? 1 : 0), prize = duePrize(p, ctx, stamps);
  if (prize) grantReward(save, ctx, p.id, { items: [{ item: prize, qty: 1 }] }, 'other', 'Pasaporte de inglés');
  return ok({ id, first, gold, goldNow: gold && !c.gold, reward, stamps, prize });
}
