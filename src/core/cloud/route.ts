/**
 * Parent and sibling actions that may target a copy (docs/FAMILY_CLOUD.md §6). When the target is
 * a local player (or the save is not linked) each one is exactly today's action. When it is a copy,
 * the action is applied to the copy for display, silently, and a command goes to the outbox for the
 * device that plays the target. Sender-side effects of sibling actions (the Cariñito daily pair
 * counter, the visit XP and counter) stay on the sender's device; the receiver's device only
 * receives the letter.
 */
import { CONFIG } from '../config';
import { ok, type Ctx, type Result } from '../ctx';
import type { AvatarSpec, Letter, ProfileId, ProfileStage, QuestId, QuestStatus, SaveFile } from '../types';
import { getProfile } from '../common';
import { approveQuest, setStudyPlan, type StudyPlanPatch } from '../quests';
import { deliverCoupon } from '../shop';
import {
  grantBonusStars, pendingApprovals, relookProfile, renameProfile, sendParentLetter, setProfileStage,
  type ParentLetterInput,
} from '../family';
import { sendCarinito } from '../mail';
import { sendGift, thankGift, type GiftInput } from '../gifts';
import { sendSurprise, type SurpriseInput } from '../surprise';
import { visitSibling } from '../siblings';
import { queueCommand } from './commands';
import { ctxFor, isCopy } from './state';

export function routeApproveQuest(save: SaveFile, ctx: Ctx, pid: ProfileId, questId: QuestId, approve: boolean): Result<QuestStatus> {
  const r = approveQuest(save, ctxFor(save, ctx, pid), pid, questId, approve);
  if (r.ok) queueCommand(save, ctx, pid, { t: 'approve', quests: [questId], approve });
  return r;
}

/** Approve every waiting quest of every player (one message per copy). Returns how many. */
export function routeApproveAll(save: SaveFile, ctx: Ctx): number {
  let n = 0;
  const perCopy = new Map<ProfileId, QuestId[]>();
  for (const item of pendingApprovals(save)) {
    const pid = item.profileId;
    if (!approveQuest(save, ctxFor(save, ctx, pid), pid, item.quest.id, true).ok) continue;
    n++;
    if (isCopy(save, pid)) perCopy.set(pid, [...(perCopy.get(pid) ?? []), item.quest.id]);
  }
  for (const [pid, quests] of perCopy) {
    for (let i = 0; i < quests.length; i += CONFIG.cloud.approveMax) {
      queueCommand(save, ctx, pid, { t: 'approve', quests: quests.slice(i, i + CONFIG.cloud.approveMax), approve: true });
    }
  }
  return n;
}

export function routeDeliverCoupon(save: SaveFile, ctx: Ctx, pid: ProfileId, instanceId: string): Result {
  const r = deliverCoupon(save, ctxFor(save, ctx, pid), pid, instanceId);
  if (r.ok) queueCommand(save, ctx, pid, { t: 'coupon', instance: instanceId });
  return r;
}

export function routeSendLetter(save: SaveFile, ctx: Ctx, to: ProfileId | 'all', input: ParentLetterInput): Result<Letter[]> {
  return sendParentLetter(save, ctx, to, input, (pid, letter) => { queueCommand(save, ctx, pid, { t: 'letter', letter }); });
}

export function routeGrantBonusStars(save: SaveFile, ctx: Ctx, pid: ProfileId, stars: number, note?: string): Result<number> {
  const r = grantBonusStars(save, ctxFor(save, ctx, pid), pid, stars, note);
  if (r.ok) queueCommand(save, ctx, pid, { t: 'bonus', stars: r.value, ...(typeof note === 'string' && note.trim() ? { note } : {}) });
  return r;
}

export function routeRenameProfile(save: SaveFile, ctx: Ctx, pid: ProfileId, name: string): Result {
  const r = renameProfile(save, ctx, pid, name);
  if (r.ok) queueCommand(save, ctx, pid, { t: 'profile', name: save.profiles[pid].name });
  return r;
}

export function routeRelookProfile(save: SaveFile, ctx: Ctx, pid: ProfileId, avatar: AvatarSpec): Result {
  const r = relookProfile(save, ctx, pid, avatar);
  if (r.ok) queueCommand(save, ctx, pid, { t: 'profile', avatar: save.profiles[pid].avatar });
  return r;
}

export function routeSetProfileStage(save: SaveFile, ctx: Ctx, pid: ProfileId, stage: ProfileStage): Result {
  const before = getProfile(save, pid)?.stage;
  const r = setProfileStage(save, ctx, pid, stage);
  if (r.ok && before !== stage) queueCommand(save, ctx, pid, { t: 'profile', stage });
  return r;
}

/** The Cariñito: sender counters and XP here; the letter, exactly as built, goes to a copy's device. */
export function routeSendCarinito(save: SaveFile, ctx: Ctx, fromId: ProfileId, toId: ProfileId, message?: number): Result<Letter> {
  const r = sendCarinito(save, ctx, fromId, toId, message);
  if (r.ok) queueCommand(save, ctx, toId, { t: 'letter', letter: r.value });
  return r;
}

/** Visiting a sibling's casita: visit XP and counter here; the owner's note goes to a copy's device. */
export function routeVisitSibling(save: SaveFile, ctx: Ctx, visitorId: ProfileId, ownerId: ProfileId): Result<{ first: boolean }> {
  const r = visitSibling(save, ctx, visitorId, ownerId, note => { queueCommand(save, ctx, ownerId, { t: 'letter', letter: note }); });
  return r.ok ? ok(r.value) : r;
}

/** Parent: a player's study plan (a copy's changes travel as a 'study' command with the cleaned patch). */
export function routeSetStudyPlan(save: SaveFile, ctx: Ctx, pid: ProfileId, patch: StudyPlanPatch): Result<StudyPlanPatch> {
  const r = setStudyPlan(save, ctxFor(save, ctx, pid), pid, patch);
  if (r.ok) queueCommand(save, ctx, pid, { t: 'study', ...r.value });
  return r;
}

/** A wrapped present: pearls, limits and XP here; the letter with it, exactly as built, goes to a copy's device. */
export function routeSendGift(save: SaveFile, ctx: Ctx, fromId: ProfileId, toId: ProfileId, input: GiftInput): Result<{ letter: Letter; spent: number }> {
  const r = sendGift(save, ctx, fromId, toId, input);
  if (r.ok) queueCommand(save, ctx, toId, { t: 'letter', letter: r.value.letter });
  return r;
}

/** A parent's surprise: each letter, exactly as built (with the day it comes), goes to a copy's device. */
export function routeSendSurprise(save: SaveFile, ctx: Ctx, to: ProfileId | 'all', input: SurpriseInput): Result<Letter[]> {
  return sendSurprise(save, ctx, to, input, (pid, letter) => { queueCommand(save, ctx, pid, { t: 'letter', letter }); });
}

/** The thank-you letter goes to the giver's device the same way (for a parent's present there is none). */
export function routeThankGift(save: SaveFile, ctx: Ctx, pid: ProfileId, letterId: string, phrase: number): Result<Letter | null> {
  const giver = getProfile(save, pid)?.mailbox.find(l => l.id === letterId)?.from.id;
  const r = thankGift(save, ctx, pid, letterId, phrase);
  if (r.ok && r.value && giver) queueCommand(save, ctx, giver, { t: 'letter', letter: r.value });
  return r;
}
