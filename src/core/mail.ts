/** Buzón: letters from parents, friends, the twin and the system; gifts; the daily Cariñito. */
import { CONFIG } from './config';
import { fail, ok, okVoid, type Ctx, type Result } from './ctx';
import type { Letter, ProfileId, Reward, SaveFile } from './types';
import { bumpDaily, clone, cleanText, dailyCount, getProfile } from './common';
import { grantReward, isEmptyReward, normalizeReward } from './economy';
import { uid } from './util/id';

export interface LetterInput {
  from: Letter['from'];
  title: string;
  body: string;
  gift?: Reward;
  /** Stable id (remote letters); generated when absent. */
  id?: string;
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
  };
  p.mailbox.push(letter);
  pruneMailbox(p.mailbox);
  ctx.emit({ type: 'letter', profile: p.id, letter: clone(letter) });
  return ok(clone(letter));
}

/** Keep the mailbox bounded: drop the oldest letters that are read and have nothing to claim. */
function pruneMailbox(box: Letter[]): void {
  let excess = box.length - CONFIG.limits.mailboxMax;
  for (let i = 0; i < box.length && excess > 0;) {
    if (box[i].read && box[i].claimed) { box.splice(i, 1); excess--; } else i++;
  }
}

export function readLetter(save: SaveFile, _ctx: Ctx, profileId: ProfileId, letterId: string): Result {
  const p = getProfile(save, profileId);
  const l = p?.mailbox.find(x => x.id === letterId);
  if (!p || !l) return fail('not_found');
  l.read = true;
  return okVoid;
}

export function unreadCount(save: SaveFile, profileId: ProfileId): number {
  return getProfile(save, profileId)?.mailbox.filter(l => !l.read || !l.claimed).length ?? 0;
}

export function claimLetterGift(save: SaveFile, ctx: Ctx, profileId: ProfileId, letterId: string): Result<Reward> {
  const p = getProfile(save, profileId);
  const l = p?.mailbox.find(x => x.id === letterId);
  if (!p || !l) return fail('not_found');
  if (!l.gift) return fail('empty');
  if (l.claimed) return fail('already_done');
  l.claimed = true;
  l.read = true;
  return grantReward(save, ctx, p.id, clone(l.gift), 'letter', l.title);
}

export function deleteLetter(save: SaveFile, _ctx: Ctx, profileId: ProfileId, letterId: string): Result {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const i = p.mailbox.findIndex(x => x.id === letterId);
  if (i < 0) return fail('not_found');
  if (!p.mailbox[i].claimed) return fail('not_allowed');
  p.mailbox.splice(i, 1);
  return okVoid;
}

/** Fixed Cariñito messages the sender picks from (no free text). */
export const CARINITO_MESSAGES: readonly { title: string; body: string }[] = [
  { title: '¡Un cariñito!', body: '¡Te mando un abrazo de oso! Que tengas un día bonito.' },
  { title: '¡Eres lo máximo!', body: 'Me gusta mucho jugar contigo. ¡Echándole ganas!' },
  { title: '¡Hola, hola!', body: 'Pasé por tu casita a dejarte unas perlitas. ¡Disfrútalas!' },
  { title: '¡Hagámoslo en equipo!', body: 'Hoy hacemos nuestras tareas y luego vamos a la playa, ¿va?' },
];

export const CARINITO_KEY = 'carinito';
/** Daily counter of Cariñitos received (one a day per receiver too: more profiles never mean more pearls). */
export const CARINITO_IN_KEY = 'carinitoIn';

/** Can `fromId` still send today's Cariñito? */
export function canSendCarinito(save: SaveFile, ctx: Ctx, fromId: ProfileId): boolean {
  const p = getProfile(save, fromId);
  return !!p && dailyCount(p, CARINITO_KEY, ctx.day) === 0;
}

/** Can `toId` still receive a Cariñito today? */
export function canReceiveCarinito(save: SaveFile, ctx: Ctx, toId: ProfileId): boolean {
  const p = getProfile(save, toId);
  return !!p && dailyCount(p, CARINITO_IN_KEY, ctx.day) === 0;
}

/**
 * Send the twin a Cariñito: a system-made letter with pearls for the receiver. Nothing leaves the
 * sender's wallet; the sender gets a little XP. Once per day per sender and once per day per
 * receiver (with more than two profiles nobody can collect one from everybody).
 */
export function sendCarinito(save: SaveFile, ctx: Ctx, fromId: ProfileId, toId: ProfileId, message = 0): Result<Letter> {
  const from = getProfile(save, fromId);
  const to = getProfile(save, toId);
  if (!from || !to) return fail('not_found');
  if (fromId === toId) return fail('not_allowed');
  if (dailyCount(from, CARINITO_KEY, ctx.day) > 0) return fail('limit_reached');
  if (dailyCount(to, CARINITO_IN_KEY, ctx.day) > 0) return fail('limit_reached');
  const msg = CARINITO_MESSAGES[Math.abs(Math.floor(message)) % CARINITO_MESSAGES.length] ?? CARINITO_MESSAGES[0];
  bumpDaily(from, CARINITO_KEY, ctx.day);
  bumpDaily(to, CARINITO_IN_KEY, ctx.day);
  const sent = deliverLetter(save, ctx, to.id, {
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
