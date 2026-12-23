/**
 * Buzón: letters from parents, friends, the other players and the system; gifts; the daily Cariñito.
 * A letter from another player (Cariñito, a visit note) has `from.kind: 'twin'`: the persisted word
 * for "another player on this device", whoever they are.
 */
import { CONFIG } from './config';
import { fail, ok, okVoid, type Ctx, type Result } from './ctx';
import type { GiftWrap, ItemGrant, Letter, Profile, ProfileId, Reward, SaveFile } from './types';
import { bumpDaily, bumpStat, clone, cleanText, dailyCount, getProfile, itemDef, owned } from './common';
import { grantReward, isEmptyReward, normalizeReward } from './economy';
import { ownedOnce } from './shop';
import { wishGranted } from './wishes';
import { uid } from './util/id';
import { normalizeLetter } from './save/migrations';
import { ctxFor } from './cloud/state';
import { here } from './arrive';

export interface LetterInput {
  from: Letter['from'];
  title: string;
  body: string;
  gift?: Reward;
  /** Stable id (remote letters); generated when absent. */
  id?: string;
  /** A present from another player (core/gifts.ts): only with a thing in `gift`. */
  wrap?: GiftWrap;
  /** It arrives on this day, not before (core/surprise.ts): until then it is kept without a word. */
  day?: Letter['day'];
}

/** Put a letter in a profile's mailbox and announce it. */
export function deliverLetter(save: SaveFile, ctx: Ctx, profileId: ProfileId, input: LetterInput): Result<Letter> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const gift = input.gift ? normalizeReward(input.gift) : undefined;
  const hasGift = !!gift && !isEmptyReward(gift);
  const id = input.id ?? uid('ltr', ctx.rng);
  if (p.mailbox.some(l => l.id === id)) return fail('already_done');
  const letter: Letter = {
    id,
    from: { kind: input.from.kind, name: cleanText(input.from.name, CONFIG.limits.nameMax * 2) || 'Shimu', ...(input.from.id ? { id: input.from.id } : {}) },
    title: cleanText(input.title, CONFIG.limits.letterTitleMax),
    body: typeof input.body === 'string' ? input.body.trim().slice(0, CONFIG.limits.letterBodyMax) : '',
    ...(hasGift ? { gift } : {}),
    sentAt: ctx.now,
    read: false,
    claimed: !hasGift,
    ...(input.wrap && gift?.items?.length ? { wrap: { ...input.wrap } } : {}),
    ...(input.day && input.day > ctx.day ? { day: input.day } : {}),
  };
  p.mailbox.push(letter);
  pruneMailbox(p);
  if (here(letter)) ctx.emit({ type: 'letter', profile: p.id, letter: clone(letter) });
  return ok(clone(letter));
}

/**
 * Family cloud: a letter another device built for this player (a parent's letter, a Cariñito, a
 * visit note), delivered exactly as it was built: same id, sender, words and gift. Only its shape
 * is checked; the sender's limits were checked on the sender's device and are never checked again.
 * Unread, and unclaimed when it has a gift. `already_done` when this letter is already here.
 * One with a `day` still ahead is kept without a word; on that day or later it arrives now.
 */
export function receiveLetter(save: SaveFile, ctx: Ctx, profileId: ProfileId, raw: unknown): Result<Letter> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const valid = normalizeLetter(raw);
  if (!valid || !valid.id) return fail('invalid');
  if (p.mailbox.some(l => l.id === valid.id)) return fail('already_done');
  const letter: Letter = {
    ...valid,
    from: { ...valid.from, name: cleanText(valid.from.name, CONFIG.limits.nameMax * 2) || 'Shimu' },
    title: cleanText(valid.title, CONFIG.limits.letterTitleMax),
    body: valid.body.trim().slice(0, CONFIG.limits.letterBodyMax),
    read: false,
    claimed: !valid.gift,
  };
  if (letter.day && letter.day <= ctx.day) { delete letter.day; letter.sentAt = ctx.now; }
  p.mailbox.push(letter);
  pruneMailbox(p);
  if (here(letter)) ctx.emit({ type: 'letter', profile: p.id, letter: clone(letter) });
  return ok(clone(letter));
}

/** `Profile.stats` key: the thank-you for this present was sent (core/gifts.ts). It goes with the letter. */
export const thanksKey = (letterId: string): string => `gift:thx:${letterId}`;

/** Keep the mailbox bounded: drop the oldest letters that are read and have nothing to claim. */
function pruneMailbox(p: Profile): void {
  const box = p.mailbox;
  let excess = box.length - CONFIG.limits.mailboxMax;
  for (let i = 0; i < box.length && excess > 0;) {
    if (here(box[i]) && box[i].read && box[i].claimed) { delete p.stats[thanksKey(box[i].id)]; box.splice(i, 1); excess--; } else i++;
  }
}

export function readLetter(save: SaveFile, _ctx: Ctx, profileId: ProfileId, letterId: string): Result {
  const p = getProfile(save, profileId);
  const l = p?.mailbox.find(x => x.id === letterId);
  if (!p || !l || !here(l)) return fail('not_found');
  l.read = true;
  return okVoid;
}

export function unreadCount(save: SaveFile, profileId: ProfileId): number {
  return getProfile(save, profileId)?.mailbox.filter(l => here(l) && (!l.read || !l.claimed)).length ?? 0;
}

export function claimLetterGift(save: SaveFile, ctx: Ctx, profileId: ProfileId, letterId: string): Result<Reward> {
  const p = getProfile(save, profileId);
  const l = p?.mailbox.find(x => x.id === letterId);
  if (!p || !l || !here(l)) return fail('not_found');
  if (!l.gift) return fail('empty');
  if (l.claimed) return fail('already_done');
  l.claimed = true;
  l.read = true;
  const gift = usefulGift(p, ctx, clone(l.gift));
  // the thing was a wish: it came true
  for (const g of l.gift.items ?? []) wishGranted(p, ctx, g.item, false);
  if (l.wrap) bumpStat(p, 'gift:opened');
  return grantReward(save, ctx, p.id, gift, 'letter', l.title);
}

/** What a letter's gift really gives: a second copy of something that is owned once becomes its price in pearls. */
function usefulGift(p: Profile, ctx: Ctx, gift: Reward): Reward {
  const items: ItemGrant[] = [];
  let pearls = gift.pearls ?? 0;
  for (const g of gift.items ?? []) {
    const def = itemDef(ctx, g.item);
    if (!def || !ownedOnce(def)) { items.push(g); continue; }
    const keep = owned(p, g.item) > 0 || items.some(x => x.item === g.item) ? 0 : 1;
    if (keep) items.push({ item: g.item, qty: 1 });
    pearls += (g.qty - keep) * (def.price ?? CONFIG.boxes.ownedAllPearls[def.rarity - 1] ?? 0);
  }
  return { ...gift, items, pearls };
}

export function deleteLetter(save: SaveFile, _ctx: Ctx, profileId: ProfileId, letterId: string): Result {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const i = p.mailbox.findIndex(x => x.id === letterId);
  if (i < 0 || !here(p.mailbox[i])) return fail('not_found');
  if (!p.mailbox[i].claimed) return fail('not_allowed');
  p.mailbox.splice(i, 1);
  delete p.stats[thanksKey(letterId)];
  return okVoid;
}

/** Fixed Cariñito messages the sender picks from (no free text). */
export const CARINITO_MESSAGES: readonly { title: string; body: string }[] = [
  { title: '¡Un cariñito!', body: '¡Te mando un abrazo de oso! Que tengas un día bonito.' },
  { title: '¡Eres lo máximo!', body: 'Me gusta mucho jugar contigo. ¡Echándole ganas!' },
  { title: '¡Hola, hola!', body: 'Pasé por tu casita a dejarte unas perlitas. ¡Disfrútalas!' },
  { title: '¡Hagámoslo en equipo!', body: 'Hoy hacemos nuestras tareas y luego vamos a la playa, ¿va?' },
];

/** Daily counter (on the sender) of Cariñitos sent today, to anyone. */
export const CARINITO_KEY = 'carinito';
/** Daily counter (on the receiver) of Cariñitos received today, from anyone. */
export const CARINITO_IN_KEY = 'carinitoIn';
/** Daily counter key (on the sender) of the Cariñito to one receiver: one per sender and receiver pair per day. */
export const carinitoPairKey = (toId: ProfileId): string => `carinitoTo:${toId}`;

/** Has `fromId` already sent `toId` today's Cariñito? */
export function sentCarinitoTo(save: SaveFile, ctx: Ctx, fromId: ProfileId, toId: ProfileId): boolean {
  const p = getProfile(save, fromId);
  return !!p && dailyCount(p, carinitoPairKey(toId), ctx.day) > 0;
}

/** Can `fromId` send `toId` a Cariñito right now (both exist, not the same, not sent today)? */
export function canSendCarinitoTo(save: SaveFile, ctx: Ctx, fromId: ProfileId, toId: ProfileId): boolean {
  return fromId !== toId && !!getProfile(save, fromId) && !!getProfile(save, toId) && !sentCarinitoTo(save, ctx, fromId, toId);
}

/** Can `fromId` still send a Cariñito today: is there at least one sibling they have not sent one to? */
export function canSendCarinito(save: SaveFile, ctx: Ctx, fromId: ProfileId): boolean {
  if (!getProfile(save, fromId)) return false;
  return save.order.some(id => canSendCarinitoTo(save, ctx, fromId, id));
}

/** Can `toId` still receive a Cariñito today: is there at least one sibling who has not sent them one? */
export function canReceiveCarinito(save: SaveFile, ctx: Ctx, toId: ProfileId): boolean {
  if (!getProfile(save, toId)) return false;
  return save.order.some(id => canSendCarinitoTo(save, ctx, id, toId));
}

/**
 * Send a sibling a Cariñito: a system-made letter with pearls for the receiver. Nothing leaves the
 * sender's wallet; the sender gets a little XP. One per sender and receiver pair per day (with three
 * players each one can send two and receive two a day).
 */
export function sendCarinito(save: SaveFile, ctx: Ctx, fromId: ProfileId, toId: ProfileId, message = 0): Result<Letter> {
  const from = getProfile(save, fromId);
  const to = getProfile(save, toId);
  if (!from || !to) return fail('not_found');
  if (fromId === toId) return fail('not_allowed');
  if (sentCarinitoTo(save, ctx, fromId, toId)) return fail('limit_reached');
  const msg = CARINITO_MESSAGES[Math.abs(Math.floor(Number(message) || 0)) % CARINITO_MESSAGES.length] ?? CARINITO_MESSAGES[0];
  bumpDaily(from, carinitoPairKey(to.id), ctx.day);
  bumpDaily(from, CARINITO_KEY, ctx.day);
  bumpDaily(to, CARINITO_IN_KEY, ctx.day);
  // a copy's letter is shown here silently; the sender's action queues it for the receiver's device
  const sent = deliverLetter(save, ctxFor(save, ctx, to.id), to.id, {
    from: { kind: 'twin', id: from.id, name: from.name },
    title: msg.title,
    body: msg.body,
    gift: { pearls: CONFIG.carinito.receiverPearls, xp: CONFIG.carinito.receiverXp },
  });
  grantReward(save, ctx, from.id, { xp: CONFIG.carinito.senderXp }, 'other', 'Cariñito');
  return sent;
}

/** A letter written by the game itself (milestones, new islands…). */
export function sendSystemLetter(
  save: SaveFile, ctx: Ctx, profileId: ProfileId, title: string, body: string, gift?: Reward, from = 'Lumi',
): Result<Letter> {
  return deliverLetter(save, ctx, profileId, { from: { kind: 'system', name: from }, title, body, gift });
}
