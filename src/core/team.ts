/**
 * Team play at the Faro de Estrellas: the family's lifetime stars light the lighthouse and reach
 * shared milestones; each profile claims its own copy of every reward. No comparisons.
 */
import { CONFIG, type TeamMilestoneConfig } from './config';
import { fail, ok, type Ctx, type Result } from './ctx';
import type { ProfileId, Reward, SaveFile } from './types';
import { clone, getProfile } from './common';
import { grantReward } from './economy';

export function familyStars(save: SaveFile): number {
  let total = 0;
  for (const p of Object.values(save.profiles)) total += Math.max(0, p.wallet.stars);
  return total;
}

/** 0..1 lamp brightness: sqrt so the first stars light it up quickly and it keeps growing all vacation. */
export function lighthouseGlow(save: SaveFile): number {
  return Math.min(1, Math.sqrt(Math.max(0, familyStars(save)) / CONFIG.team.glowFull));
}

export function teamMilestoneReward(ctx: Ctx, m: TeamMilestoneConfig): Reward {
  const r: Reward = {};
  const items: { item: string; qty: number }[] = [];
  if (m.teamPiece !== undefined) {
    const piece = ctx.data.teamPieces[m.teamPiece];
    if (piece) items.push({ item: piece, qty: 1 });
  }
  if (m.sticker) {
    const sticker = ctx.data.stickers[m.sticker];
    if (sticker) items.push({ item: sticker, qty: 1 });
  }
  if (items.length) r.items = items;
  if (m.boxes?.length) r.boxes = m.boxes.slice();
  return r;
}

export interface TeamMilestoneView {
  id: string;
  stars: number;
  reward: Reward;
  reached: boolean;
  claimed: boolean;
}

export function teamMilestones(save: SaveFile, ctx: Ctx, profileId: ProfileId): TeamMilestoneView[] {
  const total = familyStars(save);
  const claimed = save.family.team.claimed[profileId] ?? [];
  return CONFIG.team.milestones.map(m => ({
    id: m.id,
    stars: m.stars,
    reward: teamMilestoneReward(ctx, m),
    reached: total >= m.stars,
    claimed: claimed.includes(m.id),
  }));
}

/** Milestones this profile can claim right now. */
export function claimableMilestones(save: SaveFile, ctx: Ctx, profileId: ProfileId): string[] {
  return teamMilestones(save, ctx, profileId).filter(m => m.reached && !m.claimed).map(m => m.id);
}

export function claimTeamMilestone(save: SaveFile, ctx: Ctx, profileId: ProfileId, milestoneId: string): Result<Reward> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const m = CONFIG.team.milestones.find(x => x.id === milestoneId);
  if (!m) return fail('not_found');
  if (familyStars(save) < m.stars) return fail('locked');
  const list = save.family.team.claimed[profileId] ?? (save.family.team.claimed[profileId] = []);
  if (list.includes(m.id)) return fail('already_done');
  list.push(m.id);
  const reward = teamMilestoneReward(ctx, m);
  ctx.emit({ type: 'team_goal', profile: p.id, milestone: m.id, reward: clone(reward) });
  return grantReward(save, ctx, p.id, reward, 'team_goal', undefined, { silent: true, boxSource: `team:${m.id}` });
}
