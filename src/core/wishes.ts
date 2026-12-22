/**
 * Deseos ("Lo quiero"): up to three hearts on things of the shops, and how a wished thing gets to the
 * shelf (docs/GAME_DESIGN.md "Catálogo y deseos"). One list for the Boutique and Tito's Muebles.
 *
 * Every day each shelf brings, before its usual pieces, the oldest wish that the player's level
 * allows; what was wished today comes tomorrow, and it stays there until it is bought or its heart is
 * taken off. The rest of the shelf is the day's rotation, untouched and the same for everyone.
 *
 * Saved in `profile.stats['wish:<itemId>']`, one number: a wish is (day it was made × 10 + its place
 * among that day's), so the first one asked comes first; once bought it is minus the day of the
 * purchase, and the thing keeps its place on the shelf for the rest of that day. 0 or missing = no wish.
 */
import { CONFIG } from './config';
import { fail, ok, type Ctx, type Result } from './ctx';
import type { DayKey, ItemDef, ItemId, Profile, ProfileId, SaveFile } from './types';
import { getProfile, itemDef, itemInSeason, owned } from './common';
import { diffDays } from './util/time';
import { isRidePiece } from './rides';

const PREFIX = 'wish:';
export const wishKey = (item: ItemId): string => PREFIX + item;

type View = Pick<Ctx, 'data' | 'day'>;

const dayNumber = (day: DayKey): number => Math.max(1, diffDays('2020-01-01', day));

/** Things a heart can be put on: clothes and furniture that the shops sell. */
export const wishable = (def: ItemDef | undefined): def is ItemDef =>
  !!def && !isRidePiece(def) && (def.kind === 'outfit' || def.kind === 'furniture') && def.sources.includes('shop') && typeof def.price === 'number' && def.price > 0 && def.rarity <= 3;

const levelOk = (p: Profile, def: ItemDef): boolean => (def.minLevel ?? 1) <= p.level;

const wishValue = (p: Profile, item: ItemId): number => {
  const v = Object.prototype.hasOwnProperty.call(p.stats, wishKey(item)) ? p.stats[wishKey(item)] : 0;
  return typeof v === 'number' && Number.isFinite(v) ? Math.trunc(v) : 0;
};

/** The player's wishes, the oldest first. A piece of clothing that is already theirs is no longer a wish. */
export function wishesOf(p: Profile, view: Pick<Ctx, 'data'>): ItemDef[] {
  const out: { def: ItemDef; v: number }[] = [];
  for (const key of Object.keys(p.stats)) {
    if (!key.startsWith(PREFIX)) continue;
    const id = key.slice(PREFIX.length), v = wishValue(p, id);
    if (v <= 0) continue;
    const def = itemDef(view as Ctx, id);
    if (!wishable(def) || (def.kind === 'outfit' && owned(p, id) > 0)) continue;
    out.push({ def, v });
  }
  return out.sort((a, b) => a.v - b.v || (a.def.id < b.def.id ? -1 : 1)).slice(0, CONFIG.wishes.max).map(x => x.def);
}

export const isWished = (p: Profile, view: Pick<Ctx, 'data'>, item: ItemId): boolean => wishesOf(p, view).some(d => d.id === item);

/** The wish that this shelf brings today (`own` = what the shelf sells), or one bought from it today; null = none. */
export function askedToday(p: Profile, view: View, own: (def: ItemDef) => boolean): ItemDef | null {
  const today = dayNumber(view.day);
  for (const key of Object.keys(p.stats)) {
    if (!key.startsWith(PREFIX) || wishValue(p, key.slice(PREFIX.length)) !== -today) continue;
    const def = itemDef(view as Ctx, key.slice(PREFIX.length));
    if (wishable(def) && own(def)) return def;
  }
  return wishesOf(p, view).find(d => own(d) && levelOk(p, d) && itemInSeason(d, view.day) && Math.floor(wishValue(p, d.id) / 10) !== today) ?? null;
}

/** A shelf with the wished thing first; everything else stays as the day's rotation left it. */
export function withAsked(shelf: ItemDef[], asked: ItemDef | null): ItemDef[] {
  return asked ? [asked, ...shelf.filter(d => d !== asked && d.id !== asked.id)] : shelf;
}

/**
 * When a wish comes: 'here' = on the shelf now; 'tomorrow'; 'queue' = after `after`, the wish just before
 * it in the same shop (`turn` = how many go before it); 'level' = from its level on; 'season' = when its season returns.
 */
export type WishWhen = { when: 'here' | 'tomorrow' | 'level' | 'season' } | { when: 'queue'; after: ItemDef; turn: number };

export function wishWhen(p: Profile, view: View, def: ItemDef): WishWhen {
  if (!levelOk(p, def)) return { when: 'level' };
  if (!itemInSeason(def, view.day)) return { when: 'season' };
  const own = shopOf(def);
  if (askedToday(p, view, own)?.id === def.id) return { when: 'here' };
  const line = wishesOf(p, view).filter(d => own(d) && levelOk(p, d) && itemInSeason(d, view.day));
  const i = line.findIndex(d => d.id === def.id);
  return i > 0 ? { when: 'queue', after: line[i - 1]!, turn: i } : { when: 'tomorrow' };
}

/** Which shelf a thing belongs to: the Boutique, Tito's Muebles or his "Para tu jardín". */
export const isClothes = (d: ItemDef): boolean => d.kind === 'outfit';
export const isIndoor = (d: ItemDef): boolean => d.kind === 'furniture' && !d.furniture?.outdoor;
export const isOutdoor = (d: ItemDef): boolean => d.kind === 'furniture' && !!d.furniture?.outdoor;
const shopOf = (d: ItemDef): ((x: ItemDef) => boolean) => (isClothes(d) ? isClothes : isOutdoor(d) ? isOutdoor : isIndoor);

/** Put a heart on a thing of the shops, or take it off (`on` false, always allowed). */
export function setWish(save: SaveFile, ctx: Ctx, profileId: ProfileId, item: ItemId, on: boolean): Result<{ wishes: ItemId[] }> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const def = itemDef(ctx, item);
  if (!def) return fail('not_found');
  const today = dayNumber(ctx.day);
  if (on) {
    if (!wishable(def)) return fail('not_allowed');
    if (def.kind === 'outfit' && owned(p, item) > 0) return fail('already_done');
    const now = wishesOf(p, ctx);
    if (!now.some(d => d.id === item)) {
      if (now.length >= CONFIG.wishes.max) return fail('limit_reached');
      // tidy: wishes that came true before today
      for (const key of Object.keys(p.stats)) {
        const v = key.startsWith(PREFIX) ? wishValue(p, key.slice(PREFIX.length)) : 0;
        if (v < 0 && v !== -today) delete p.stats[key];
      }
      const last = Math.max(-1, ...now.map(d => wishValue(p, d.id)).filter(v => Math.floor(v / 10) === today).map(v => v % 10));
      p.stats[wishKey(item)] = today * 10 + Math.min(9, last + 1);
    }
  } else delete p.stats[wishKey(item)];
  return ok({ wishes: wishesOf(p, ctx).map(d => d.id) });
}

/**
 * The wished thing was bought: the wish came true. The one that was on the shelf for its heart (`asked`) keeps its
 * place for the rest of the day; one that was there by the day's luck does not take the place of the asked one.
 */
export function wishGranted(p: Profile, ctx: Ctx, item: ItemId, asked: boolean): void {
  if (wishValue(p, item) <= 0) return;
  if (asked) p.stats[wishKey(item)] = -dayNumber(ctx.day); else delete p.stats[wishKey(item)];
}
