/**
 * Regalo sorpresa: a parent leaves a wrapped present at a child's door, from themselves, from Santa, from
 * the Reyes Magos… (docs/GAME_DESIGN.md "Regalo sorpresa").
 *
 * It is one letter for each child with a thing and a `wrap`, like a present between siblings (core/gifts.ts),
 * so opening it, its pearls when they had that piece already and its place at the door are the same. What
 * is different: nobody pays, `from.kind` is 'parent' and `from.id` one of `data.gifts.givers`, and it may carry
 * the day it comes (`Letter.day`, core/arrive.ts): before that day nothing in a child's game tells it.
 *
 * Remembered: only `stats['gift:thx:<letterId>']` = the phrase of the thank-you + 1 (gifts.thankGift), for the parent.
 */
import { CONFIG } from './config';
import { fail, ok, type Ctx, type Result } from './ctx';
import type { Catalogs, GiftGiver } from '../data/schema';
import type { DayKey, ItemDef, ItemId, Letter, Ms, Profile, ProfileId, SaveFile } from './types';
import { cleanText, getProfile, itemDef, owned } from './common';
import { here } from './arrive';
import { thanked, thanksText, wrapFor } from './gifts';
import { deliverLetter, thanksKey } from './mail';
import { isRidePiece } from './rides';
import { isClothes, isOutdoor, wishesOf } from './wishes';
import { ctxFor } from './cloud/state';
import { addDays, inSeason, isDayKey, monthDay } from './util/time';

type View = Pick<Ctx, 'data' | 'day'>;
export type GiverId = GiftGiver['id'];
export type SurpriseKind = 'ride' | 'clothes' | 'furniture' | 'garden';

export interface SurpriseRow { item: ItemId; name: string; price: number; kind: SurpriseKind }
export interface SurpriseShelf { /** Did they put a heart on anything (also on what cannot be given now)? */ hearts: boolean; wishes: SurpriseRow[]; groups: { rides: SurpriseRow[]; clothes: SurpriseRow[]; furniture: SurpriseRow[]; garden: SurpriseRow[] } }

export interface SurpriseInput {
  item: ItemId;
  giver: GiverId;
  /** Who signs it, only for the giver 'otro'. */
  name?: string;
  /** What the card says ('' = what that giver always says). */
  note?: string;
  paper?: string; ribbon?: string; bow?: string;
  /** The day it appears; without it, today. */
  day?: DayKey;
}

/** One of the presents a parent left, as the Zona de papás shows it. */
export interface SentSurprise {
  letterId: string;
  to: ProfileId;
  item: ItemId;
  name: string;
  giver: GiverId;
  /** Who signed it. */
  from: string;
  note: string;
  /** Not there yet, at the door, or opened. */
  state: 'coming' | 'waiting' | 'open';
  day?: DayKey;
  /** What the child said back. */
  thanks?: string;
  sentAt: Ms;
}

// ───────────── who it comes from ─────────────

/** The giver of a parent's present as the child reads it: `of` ("de Santa") and `name` always say something. An id from a newer version shows as 'otro' with the name it came with. */
export function giverOf(data: Pick<Catalogs, 'gifts'>, from: Letter['from']): GiftGiver | null {
  if (from.kind !== 'parent') return null;
  const list = data.gifts?.givers ?? [], g = list.find(x => x.id === from.id) ?? list.find(x => x.id === 'otro');
  return g ? { ...g, name: g.name || from.name, of: g.of || from.name } : null;
}

// ───────────── what can be given ─────────────

/** Clothes, rides and furniture that the shops sell for pearls. */
export const surprisable = (def: ItemDef | undefined): def is ItemDef =>
  !!def && (def.kind === 'outfit' || def.kind === 'furniture') && def.sources.includes('shop') && typeof def.price === 'number' && def.price > 0;

const kindOf = (d: ItemDef): SurpriseKind => (isRidePiece(d) ? 'ride' : isClothes(d) ? 'clothes' : isOutdoor(d) ? 'garden' : 'furniture');

/** Clothes and rides are had once: not again when they are theirs, wait for them or are on their way. (Only a parent asks: this one does look at what has not arrived.) */
const hasOrGets = (p: Profile, def: ItemDef): boolean =>
  isClothes(def) && (owned(p, def.id) > 0 || p.mailbox.some(l => !l.claimed && l.gift?.items?.some(g => g.item === def.id)));

const targetsOf = (save: SaveFile, to: ProfileId | 'all'): Profile[] =>
  (to === 'all' ? save.order : [to]).map(id => getProfile(save, id)).filter((p): p is Profile => !!p);

/** What a parent can choose: first what they wished for, then everything, from the dearest to the cheapest. For 'all': everybody's wishes, and only what nobody has. */
export function surpriseShelf(save: SaveFile, view: View, to: ProfileId | 'all'): SurpriseShelf {
  const kids = targetsOf(save, to);
  const row = (d: ItemDef): SurpriseRow => ({ item: d.id, name: d.name, price: d.price!, kind: kindOf(d) });
  const can = (d: ItemDef): boolean => surprisable(d) && !kids.some(p => hasOrGets(p, d));
  const wished = kids.flatMap(p => wishesOf(p, view)), hearts = new Map(wished.filter(can).map(d => [d.id, d]));
  const rows = !kids.length ? [] : view.data.itemList.filter(can).map(row).sort((a, b) => b.price - a.price || (a.name < b.name ? -1 : 1));
  const of = (kind: SurpriseKind): SurpriseRow[] => rows.filter(r => r.kind === kind);
  return { hearts: wished.length > 0, wishes: [...hearts.values()].map(row), groups: { rides: of('ride'), clothes: of('clothes'), furniture: of('furniture'), garden: of('garden') } };
}

// ───────────── when ─────────────

/** The next time a day of the year ('12-25') comes: today counts. */
function nextOf(md: string, today: DayKey): DayKey {
  const y = +today.slice(0, 4), day = `${today.slice(0, 4)}-${md}`;
  return day >= today ? day : `${y + 1}-${md}`;
}

/** The day this giver usually comes, when it is near enough to choose it (today counts), or null. */
export function usualDay(giver: Pick<GiftGiver, 'day'>, today: DayKey): DayKey | null {
  const day = giver.day ? nextOf(giver.day, today) : null;
  return day && day <= addDays(today, CONFIG.gifts.surprise.near) ? day : null;
}

/** Days worth a button of their own, after "Hoy" and "Mañana": Christmas Eve in its season, and the giver's day. */
export function surpriseDays(giver: Pick<GiftGiver, 'day'>, today: DayKey): DayKey[] {
  const c = CONFIG.gifts.surprise, days = [inSeason(today, c.season) ? nextOf(c.eve, today) : null, usualDay(giver, today)];
  return [...new Set(days.filter((d): d is DayKey => !!d && d > addDays(today, 1) && d <= addDays(today, c.near)))].sort();
}

/** Who leaves presents about now, for a form that opens with it chosen. */
export function giverOfSeason(today: DayKey): GiverId {
  const md = monthDay(today);
  if (!inSeason(today, CONFIG.gifts.surprise.season)) return 'papas';
  return md >= '12-01' && md <= '12-25' ? 'santa' : 'reyes';
}

// ───────────── leaving it ─────────────

const onTheWay = (p: Profile): number => p.mailbox.filter(l => l.from.kind === 'parent' && l.wrap && !l.claimed).length;

/**
 * Leave a present for one child or for all of them (each their own), for nothing. All or none: `not_found`
 * (a player, or the thing), `not_allowed` (not something the shops sell), `already_done` (clothes or a ride that one of
 * them has or will get), `limit_reached` (too many unopened already), `invalid` (the giver, no name
 * for 'otro', or a day that is not from tomorrow to `daysAhead`; today is today).
 * `after` queues each letter for the device of a copy (cloud/route.ts).
 */
export function sendSurprise(save: SaveFile, ctx: Ctx, to: ProfileId | 'all', input: SurpriseInput, after?: (pid: ProfileId, letter: Letter) => void): Result<Letter[]> {
  const c = CONFIG.gifts.surprise;
  if (!input || typeof input.item !== 'string') return fail('invalid');
  const kids = targetsOf(save, to), def = itemDef(ctx, input.item);
  if (!kids.length || !def) return fail('not_found');
  if (!surprisable(def)) return fail('not_allowed');
  const giver = ctx.data.gifts?.givers.find(g => g.id === input.giver);
  const name = giver?.name || cleanText(input.name, c.nameMax);
  if (!giver || !name) return fail('invalid');
  const day = input.day === undefined || input.day === ctx.day ? undefined : input.day;
  if (day !== undefined && (!isDayKey(day) || day < ctx.day || day > addDays(ctx.day, c.daysAhead))) return fail('invalid');
  if (kids.some(p => hasOrGets(p, def))) return fail('already_done');
  if (kids.some(p => onTheWay(p) >= c.onTheWay)) return fail('limit_reached');
  const has = (list: readonly { id: string }[] | undefined, id: string | undefined, usual: string): string => (list?.some(x => x.id === id) ? id! : usual);
  const g = ctx.data.gifts!;
  const wrap = wrapFor(ctx.data, { paper: has(g.papers, input.paper, giver.paper), ribbon: has(g.ribbons, input.ribbon, giver.ribbon), bow: has(g.bows, input.bow, giver.bow), card: giver.card });
  const note = cleanText(input.note, c.noteMax) || giver.note;
  const out: Letter[] = [];
  for (const p of kids) {
    // on a copy it is kept silently; `after` queues it for that player's device
    const r = deliverLetter(save, ctxFor(save, ctx, p.id), p.id, {
      from: { kind: 'parent', id: giver.id, name },
      title: `¡Un regalo de ${giver.of || name}!`,
      body: note,
      gift: { items: [{ item: def.id, qty: 1 }] },
      wrap,
      ...(day ? { day } : {}),
    });
    if (!r.ok) return r;
    out.push(r.value);
    after?.(p.id, r.value);
  }
  return ok(out);
}

// ───────────── what became of them (only for the parent) ─────────────

/** The presents a parent left this child, the newest first. */
export function surprisesSent(save: SaveFile, view: Pick<Ctx, 'data'>, pid: ProfileId): SentSurprise[] {
  const p = getProfile(save, pid), out: SentSurprise[] = [];
  for (const l of p?.mailbox ?? []) {
    const item = l.gift?.items?.[0]?.item, giver = giverOf(view.data, l.from);
    if (!l.wrap || !item || !giver) continue;
    out.push({
      letterId: l.id, to: pid, item, name: view.data.items[item]?.name ?? item, giver: giver.id, from: l.from.name, note: l.body,
      state: !here(l) ? 'coming' : l.claimed ? 'open' : 'waiting', ...(l.day ? { day: l.day } : {}),
      ...(l.claimed && thanked(save, pid, l.id) ? { thanks: thanksText(view.data, p!.stats[thanksKey(l.id)]! - 1, item) } : {}),
      sentAt: l.sentAt,
    });
  }
  return out.sort((a, b) => b.sentAt - a.sentAt);
}
