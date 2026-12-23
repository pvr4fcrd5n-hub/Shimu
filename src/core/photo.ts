/**
 * Modo foto (docs/GAME_DESIGN.md "Modo foto"): what the game remembers of the photos, and the frames.
 * The pictures themselves stay on the device (src/app/photos.ts) and are nowhere in here.
 *
 *  - Photos cost nothing and there is no limit a day. Being in one brings each friend a little closer, once a day.
 *  - Frames come from the start, with an island, with the story, in the season, or for pearls (once, for good).
 *
 * Remembered in `Profile.stats` (an older version of the game keeps the numbers without knowing them):
 *   photo:taken        photos kept in the Álbum, ever
 *   photo:frame:<id>   1 once that frame was bought
 *   photo:with:<npc>   the last day a photo brought that friend closer, as a number
 */
import { CONFIG } from './config';
import { fail, ok, type Ctx, type Result } from './ctx';
import type { Catalogs, PhotoFrameDef } from '../data/schema';
import type { DayKey, IslandGoal, IslandId, NpcId, Profile, ProfileId, SaveFile } from './types';
import { stat, storyAt } from './campaignStep';
import { bumpStat, getProfile, spendPearls } from './common';
import { grantReward } from './economy';
import { addFriendPoints } from './friends';
import { islandEvent } from './quests';
import { diffDays, inSeason } from './util/time';

export const PHOTOS_STAT = 'photo:taken';
export const photoFrameKey = (id: string): string => `photo:frame:${id}`;
const withKey = (npc: NpcId): string => `photo:with:${npc}`;
const dayNumber = (day: DayKey): number => Math.max(1, diffDays('2000-01-01', day));

/** What is in a photo that was kept. */
export interface PhotoShot {
  island: IslandId;
  npcs: NpcId[];
  siblings: ProfileId[];
  pet: boolean;
  lumi: boolean;
  /** 0–24: the light in the picture, whatever the clock of the island says. */
  hour: number;
}

export type PhotoGoal = Extract<IslandGoal, { type: 'photo' }>;

/** A photo was kept in the Álbum. `closer`: the friends it brought closer now. */
export function takePhoto(save: SaveFile, ctx: Ctx, profileId: ProfileId, shot: PhotoShot): Result<{ first: boolean; closer: NpcId[] }> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  if (!ctx.data.islands.some(i => i.id === shot.island) || !Number.isFinite(shot.hour)) return fail('invalid');
  const C = CONFIG.photo;
  const npcs = [...new Set(shot.npcs)].filter(id => Object.prototype.hasOwnProperty.call(ctx.data.npcs, id)).slice(0, C.guests);
  const siblings = [...new Set(shot.siblings)].filter(id => id !== p.id && !!getProfile(save, id)).slice(0, C.guests - npcs.length);

  const first = stat(p, PHOTOS_STAT) === 0;
  bumpStat(p, PHOTOS_STAT);
  const today = dayNumber(ctx.day);
  const closer = npcs.filter(id => p.friends[id]?.met && stat(p, withKey(id)) !== today);
  for (const id of closer) {
    p.stats[withKey(id)] = today;
    addFriendPoints(save, ctx, p.id, id, C.friendPoints);
  }
  const sticker = ctx.data.stickers[C.sticker];
  if (sticker && stat(p, PHOTOS_STAT) >= C.stickerAt && !p.album.stickers.includes(sticker)) {
    grantReward(save, ctx, p.id, { items: [{ item: sticker, qty: 1 }] }, 'other', 'Modo foto');
  }
  islandEvent(save, ctx, p.id, { type: 'photo', island: shot.island, npcs: npcs.length, siblings: siblings.length, pet: shot.pet, lumi: shot.lumi, hour: shot.hour });
  return ok({ first, closer });
}

// ───────────── frames ─────────────

export interface PhotoFrameInfo {
  id: string;
  name: string;
  en: string;
  have: boolean;
  /** Pearls it costs, for one that is bought and is not theirs yet; and how many are missing (0 = none). */
  price?: number;
  short?: number;
  /** How to get it, for one that is not bought ("Se abre con Cayo Coral"). */
  how?: string;
}

type View = { data: Catalogs; day: DayKey };

function hasFrame(p: Profile, view: View, f: PhotoFrameDef): boolean {
  const from = f.from;
  if (from === 'start') return true;
  if (from === 'fiesta') return inSeason(view.day, CONFIG.fiesta.season);
  if (from === 'story') { const at = storyAt(view.data, p); return !!at && at.ch >= at.story.lit; }
  if ('island' in from) return p.islands.unlocked.includes(from.island);
  return stat(p, photoFrameKey(f.id)) > 0;
}

/** Every frame, in the catalogue's order. One of the season is only there while it lasts. */
export function photoFrames(save: SaveFile, view: View, pid: ProfileId): PhotoFrameInfo[] {
  const p = getProfile(save, pid);
  if (!p) return [];
  return (view.data.photoFrames ?? []).flatMap((f): PhotoFrameInfo[] => {
    const { id, name, en, from } = f, have = hasFrame(p, view, f), base = { id, name, en, have };
    if (have) return [base];
    if (from === 'fiesta' || from === 'start') return [];
    if (from === 'story') return [{ ...base, how: 'Se abre con la historia del Faro' }];
    if ('island' in from) return [{ ...base, how: `Se abre con ${view.data.islands.find(i => i.id === from.island)?.name ?? 'otra isla'}` }];
    return [{ ...base, price: from.pearls, short: Math.max(0, from.pearls - p.wallet.pearls) }];
  });
}

/** Buy a frame: once, for good. `locked`: it is not for pearls. */
export function buyPhotoFrame(save: SaveFile, ctx: Ctx, profileId: ProfileId, id: string): Result<{ id: string; cost: number }> {
  const p = getProfile(save, profileId);
  const f = ctx.data.photoFrames?.find(x => x.id === id);
  if (!p || !f) return fail('not_found');
  if (hasFrame(p, ctx, f)) return fail('already_done');
  if (typeof f.from === 'string' || !('pearls' in f.from)) return fail('locked');
  const cost = f.from.pearls;
  if (!spendPearls(p, cost)) return fail('not_enough_pearls');
  p.stats.pearlsSpent = (p.stats.pearlsSpent ?? 0) + cost;
  p.stats[photoFrameKey(id)] = 1;
  return ok({ id, cost });
}
