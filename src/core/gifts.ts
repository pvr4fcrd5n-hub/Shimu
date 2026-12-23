/**
 * Regalos: a wrapped present from one player to another (docs/GAME_DESIGN.md "Regalos").
 *
 * The giver pays the shop's price with their own pearls; the present is a letter with one thing and a
 * `wrap`, so it lives in the receiver's mailbox and travels the same road as a Cariñito
 * (cloud/route.ts). It is unopened while the letter is unclaimed, never expires and cannot be thrown
 * away. The words, papers, ribbons and bows come from the catalogs (`data.gifts`, src/data/gifts.ts).
 *
 * Remembered: the day's count on the giver (`gift@day`), `stats['gift:sent']`, `stats['gift:opened']`
 * (mail.claimLetterGift) and `stats['gift:thx:<letterId>']` on the receiver (it goes with the letter).
 * Nothing counts who gives more, and nobody is told they got none.
 */
import { CONFIG } from './config';
import { fail, ok, type Ctx, type ErrorCode, type Result } from './ctx';
import type { Catalogs } from '../data/schema';
import type { GiftWrap, ItemDef, ItemId, Letter, Ms, Profile, ProfileId, SaveFile } from './types';
import { bumpDaily, bumpStat, dailyCount, getProfile, itemDef, itemInSeason, owned, spendPearls } from './common';
import { grantReward } from './economy';
import { furnitureShopStock, gardenShopStock } from './home';
import { claimLetterGift, deliverLetter, sendSystemLetter, thanksKey } from './mail';
import { boutiqueStock } from './shop';
import { isClothes, wishable, wishesOf } from './wishes';
import { carriesPresent, ctxFor, isLocal } from './cloud/state';
import { here } from './arrive';

type View = Pick<Ctx, 'data' | 'day'> & { now?: Ms };

/** Daily counter (on the giver) of presents sent today, to anyone. */
export const GIFTS_KEY = 'gift';

/** Can this be a present: clothes and furniture the shops sell for pearls (never a ride, never something in no shop). */
export const giftable = (def: ItemDef | undefined): def is ItemDef => wishable(def);

export interface GiftInput { item: ItemId; paper: string; ribbon: string; bow: string; card: number }

export interface GiftRow {
  item: ItemId;
  name: string;
  price: number;
  clothes: boolean;
  /** The sibling wished for it. */
  wish: boolean;
  /** A piece of clothing the sibling already has (as far as this device knows). */
  owned: boolean;
  /** One like it already waits in a letter they have not opened. (Clothes: it cannot be sent again.) */
  coming: boolean;
  canBuy: boolean;
  why?: 'pearls' | 'level' | 'owned' | 'season';
  /** Level the giver needs (1 = none). */
  level: number;
  /** Pearls the giver still lacks. */
  missing: number;
}

/** A present waiting at a door. `wrap` is always one this build can draw when `data` is given. */
export interface WaitingGift {
  letterId: string;
  from: { id?: ProfileId; name: string };
  wrap: GiftWrap;
  item: ItemId;
  /** What the card says. */
  phrase: string;
  sentAt: Ms;
  /** A parent's (core/surprise.ts): who it says it is from. */
  giver?: string;
}

// ───────────── wrapping ─────────────

const known = (list: readonly { id: string }[] | undefined, id: unknown): string =>
  list?.find(x => x.id === id)?.id ?? list?.[0]?.id ?? '';
const pick = (n: number, i: unknown): number => (typeof i === 'number' && Number.isInteger(i) && i >= 0 && i < n ? i : 0);

/** A wrapping this build can draw: a paper, ribbon, bow or phrase it does not know becomes the first one. */
export function wrapFor(data: Pick<Catalogs, 'gifts'>, w: Partial<GiftWrap> | undefined): GiftWrap {
  const g = data.gifts;
  return { paper: known(g?.papers, w?.paper), ribbon: known(g?.ribbons, w?.ribbon), bow: known(g?.bows, w?.bow), card: pick(g?.cards.length ?? 0, w?.card) };
}

// ───────────── what waits at a door ─────────────

const presentOf = (p: Profile | undefined, letterId: string): Letter | undefined => p?.mailbox.find(l => l.id === letterId && here(l) && l.wrap && l.gift?.items?.length);

/** Wrapped presents not opened yet: a parent's, then the siblings', each the oldest first. Give `data` to have a wrapping that can be drawn. */
export function giftsWaiting(save: SaveFile, pid: ProfileId, data?: Pick<Catalogs, 'gifts'>): WaitingGift[] {
  const out: WaitingGift[] = [];
  for (const l of getProfile(save, pid)?.mailbox ?? []) {
    const item = l.gift?.items?.[0]?.item;
    if (!here(l) || !l.wrap || l.claimed || !item) continue;
    out.push({
      letterId: l.id, from: { name: l.from.name, ...(l.from.id ? { id: l.from.id } : {}) },
      wrap: data ? wrapFor(data, l.wrap) : { ...l.wrap }, item, phrase: l.body, sentAt: l.sentAt,
      ...(l.from.kind === 'parent' ? { giver: l.from.id ?? 'otro' } : {}),
    });
  }
  // a parent's come first: only a few stand at the door, and nobody looks for Santa's behind the others
  return out.sort((a, b) => Number(!a.giver) - Number(!b.giver) || a.sentAt - b.sentAt);
}

/** How many of them count for "the door is full": a parent's never take a sibling's place. */
export const siblingsWaiting = (list: WaitingGift[]): number => list.filter(g => !g.giver).length;

/** Things of letters not opened yet. (One that has not arrived is a secret, also from a sibling who chooses the same.) Also without a wrapping: a device on an older version sends a present back as a plain letter. */
const comingTo = (p: Profile): Set<ItemId> => new Set(p.mailbox.flatMap(l => (l.claimed || !here(l) ? [] : (l.gift?.items ?? []).map(g => g.item))));

// ───────────── choosing ─────────────

/** Why this giver cannot buy this for them (limits apart), or null. */
function hurdle(from: Profile, to: Profile, day: View['day'], def: ItemDef, coming: boolean): NonNullable<GiftRow['why']> | null {
  if (isClothes(def) && (coming || owned(to, def.id) > 0)) return 'owned';
  if (!itemInSeason(def, day)) return 'season';
  if ((def.minLevel ?? 1) > from.level) return 'level';
  return from.wallet.pearls < def.price! ? 'pearls' : null;
}
const WHY_ERROR = { owned: 'already_done', season: 'out_of_season', level: 'locked', pearls: 'not_enough_pearls' } as const satisfies Record<NonNullable<GiftRow['why']>, ErrorCode>;

/** What the giver's shops have today, as they stand on their shelves: the Boutique, Muebles, "Para tu jardín". */
function shelvesToday(save: SaveFile, view: View, fromId: ProfileId): ItemDef[] {
  const ctx = view as Ctx;
  const all = [...boutiqueStock(save, ctx, fromId), ...furnitureShopStock(save, ctx, fromId), ...gardenShopStock(save, ctx, fromId)];
  return all.map(e => itemDef(ctx, e.item)).filter(giftable);
}

/** What `fromId` can give `toId` today: the sibling's wishes in their order, then the giver's shelves without them. */
export function giftShelf(save: SaveFile, view: View, fromId: ProfileId, toId: ProfileId): { wishes: GiftRow[]; today: GiftRow[] } {
  const from = getProfile(save, fromId), to = getProfile(save, toId);
  if (!from || !to || fromId === toId) return { wishes: [], today: [] };
  const coming = comingTo(to);
  const row = (def: ItemDef, wish: boolean): GiftRow => {
    const why = hurdle(from, to, view.day, def, coming.has(def.id));
    return {
      item: def.id, name: def.name, price: def.price!, clothes: isClothes(def), wish, owned: isClothes(def) && owned(to, def.id) > 0, coming: coming.has(def.id),
      canBuy: !why, ...(why ? { why } : {}), level: def.minLevel ?? 1, missing: Math.max(0, def.price! - from.wallet.pearls),
    };
  };
  const hearts = wishesOf(to, view);
  return {
    wishes: hearts.map(d => row(d, true)),
    today: shelvesToday(save, view, fromId).filter(d => !hearts.some(h => h.id === d.id)).map(d => row(d, false)),
  };
}

/** Presents this player can still send today. */
export function giftsLeft(save: SaveFile, view: Pick<View, 'day'>, fromId: ProfileId): number {
  const p = getProfile(save, fromId);
  return p ? Math.max(0, CONFIG.gifts.perDay - dailyCount(p, GIFTS_KEY, view.day)) : 0;
}

/**
 * Everything `sendGift` checks, without doing it: `not_found` (a player, or the thing is neither on the
 * giver's shelves today nor a wish of the sibling), `not_allowed` (to oneself, or not something the shops
 * sell), `already_done` (clothes they have or that already wait for them; a double touch),
 * `out_of_season`, `locked` (the giver's level), `limit_reached` (the day's presents, or the door is
 * full), `not_enough_pearls`.
 */
export function canGift(save: SaveFile, view: View, fromId: ProfileId, toId: ProfileId, item: ItemId): Result {
  const from = getProfile(save, fromId), to = getProfile(save, toId);
  const def = itemDef(view as Ctx, item);
  if (!from || !to || !def) return fail('not_found');
  if (fromId === toId || !giftable(def)) return fail('not_allowed');
  const waiting = giftsWaiting(save, toId);
  const again = view.now !== undefined && waiting.some(g => g.item === item && g.from.id === fromId && Math.abs(view.now! - g.sentAt) < CONFIG.gifts.againMs);
  if (again) return fail('already_done');
  const why = hurdle(from, to, view.day, def, comingTo(to).has(item));
  if (why && why !== 'pearls') return fail(WHY_ERROR[why]);
  if (!wishesOf(to, view).some(d => d.id === item) && !shelvesToday(save, view, fromId).some(d => d.id === item)) return fail('not_found');
  if (giftsLeft(save, view, fromId) <= 0 || siblingsWaiting(waiting) >= CONFIG.gifts.waiting) return fail('limit_reached');
  return why ? fail(WHY_ERROR[why]) : ok(undefined);
}

// ───────────── sending, opening, thanking ─────────────

/** Buy, wrap and send. The pearls leave only when the present is at the door. The sibling's wish list is theirs: it changes when they open it. */
export function sendGift(save: SaveFile, ctx: Ctx, fromId: ProfileId, toId: ProfileId, input: GiftInput): Result<{ letter: Letter; spent: number }> {
  if (!input || typeof input.item !== 'string') return fail('invalid');
  const can = canGift(save, ctx, fromId, toId, input.item);
  if (!can.ok) return can;
  const from = getProfile(save, fromId)!;
  const price = itemDef(ctx, input.item)!.price!;
  // (the papers of a parent's present are not on the children's table)
  const theirs = ctx.data.gifts?.papers.some(p => p.id === input.paper && p.parents);
  const wrap = wrapFor(ctx.data, theirs ? { ...input, paper: '' } : input);
  // a copy's letter is shown here silently; cloud/route.ts queues it for the receiver's device
  const sent = deliverLetter(save, ctxFor(save, ctx, toId), toId, {
    from: { kind: 'twin', id: from.id, name: from.name },
    title: `¡Un regalo de ${from.name}!`,
    body: ctx.data.gifts?.cards[wrap.card] ?? '',
    gift: { items: [{ item: input.item, qty: 1 }] },
    wrap,
  });
  if (!sent.ok) return sent;
  spendPearls(from, price);
  bumpStat(from, 'pearlsSpent', price);
  bumpStat(from, 'gift:sent');
  if (bumpDaily(from, GIFTS_KEY, ctx.day) === 1) grantReward(save, ctx, from.id, { xp: CONFIG.gifts.xp }, 'other', 'Regalo');
  return ok({ letter: sent.value, spent: price });
}

/** Unwrap a present (the same as taking its letter's gift). `pearls` > 0: the player already had that piece and gets its price instead. */
export function openGift(save: SaveFile, ctx: Ctx, pid: ProfileId, letterId: string): Result<{ item: ItemId; pearls: number }> {
  const l = presentOf(getProfile(save, pid), letterId);
  if (!l) return fail('not_found');
  const item = l.gift!.items![0]!.item;
  const got = claimLetterGift(save, ctx, pid, letterId);
  if (!got.ok) return got;
  return ok({ item, pearls: got.value.items?.some(g => g.item === item) ? 0 : got.value.pearls ?? 0 });
}

/** The thank-you for this present was sent. */
export const thanked = (save: SaveFile, pid: ProfileId, letterId: string): boolean => (getProfile(save, pid)?.stats[thanksKey(letterId)] ?? 0) > 0;

/** What a thank-you says, with the thing's name in its place. */
export function thanksText(data: Pick<Catalogs, 'gifts' | 'items'>, phrase: number, item: ItemId): string {
  const list = data.gifts?.thanks ?? [];
  return (list[pick(list.length, phrase)] ?? '').replace('{cosa}', data.items[item]?.name ?? 'tu regalo');
}

/**
 * Thank the giver with a letter: an opened present, once. `not_found`: the giver is no longer in the family.
 * A parent's present: no letter (null), the phrase is kept for them (surprise.surprisesSent).
 */
export function thankGift(save: SaveFile, ctx: Ctx, pid: ProfileId, letterId: string, phrase: number): Result<Letter | null> {
  const me = getProfile(save, pid);
  const l = presentOf(me, letterId);
  const giver = l?.from.id;
  const parent = l?.from.kind === 'parent';
  if (!me || !l || (!parent && (!giver || !getProfile(save, giver)))) return fail('not_found');
  if (!l.claimed) return fail('not_allowed');
  if (thanked(save, pid, letterId)) return fail('already_done');
  if (parent || !giver) { me.stats[thanksKey(letterId)] = pick(ctx.data.gifts?.thanks.length ?? 0, phrase) + 1; return ok(null); }
  const sent = deliverLetter(save, ctxFor(save, ctx, giver), giver, {
    from: { kind: 'twin', id: me.id, name: me.name },
    title: '¡Gracias por tu regalo!',
    body: thanksText(ctx.data, phrase, l.gift!.items![0]!.item),
  });
  if (sent.ok) me.stats[thanksKey(letterId)] = 1;
  return sent;
}

/** A present that will not be opened: its price goes back to the giver (when they play on this device), with a letter that says so. */
function returnPresent(save: SaveFile, ctx: Ctx, giver: ProfileId | undefined, item: ItemId | undefined, to: ProfileId): void {
  const price = itemDef(ctx, item ?? '')?.price;
  if (!giver || giver === to || !price || !getProfile(save, giver) || !isLocal(save, giver)) return;
  const name = getProfile(save, to)?.name;
  sendSystemLetter(save, ctx, giver, 'Tu regalo regresó',
    `Mimi no alcanzó a llevar tu regalo${name ? ` a la casita de ${name}` : ''}. Aquí están tus perlas.`, { pearls: price }, 'Mimi');
}

/**
 * This device leaves the family while a present never left it (it was offline), or the family is gone from
 * the server with a present nobody collected: the pearls come back to the giver.
 */
export function returnUnsentPresents(save: SaveFile, ctx: Ctx): void {
  const gone = save.cloud?.problem === 'gone';
  for (const c of save.cloud?.outbox ?? []) {
    if ((c.sent && !gone) || !carriesPresent(c) || c.body.t !== 'letter') continue;
    returnPresent(save, ctx, c.body.letter.from.id, c.body.letter.gift?.items?.[0]?.item, c.to);
  }
}

/** A player is being deleted (call it just before): the presents still wrapped at their door go back to who gave them. */
export function returnDoorPresents(save: SaveFile, ctx: Ctx, pid: ProfileId): void {
  for (const g of giftsWaiting(save, pid)) returnPresent(save, ctx, g.from.id, g.item, pid);
}
