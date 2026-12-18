/** Fresh saves and profiles, per the design's "Defaults" and "New profile" numbers. */
import { CONFIG } from '../config';
import type { Ctx } from '../ctx';
import type {
  AvatarSpec, DayState, DeviceSettings, EquippedOutfit, Family, FamilyOptions, LearningState,
  Profile, ProfileId, ProfileStage, SaveFile, StreakState, Ms, IslandId, DayKey, ItemId,
} from '../types';
import { SAVE_VERSION } from '../types';
import { clone, wornKey } from '../common';
import { canPlace, firstFreeSpot, furnitureOf, placedCount, placePiece, type Placement } from '../room';
import { uid } from '../util/id';

export function defaultFamilyOptions(): FamilyOptions {
  return clone(CONFIG.familyOptions);
}

export function defaultSettings(): DeviceSettings {
  return clone(CONFIG.settings);
}

export function defaultFamily(): Family {
  return {
    pin: null,
    setupDone: false,
    options: defaultFamilyOptions(),
    tasks: {},
    coupons: {},
    team: { claimed: {} },
    remote: { applied: [], lastFetchAt: null },
  };
}

export function newSave(now: Ms, deviceId: string): SaveFile {
  return {
    v: SAVE_VERSION,
    createdAt: now,
    updatedAt: now,
    deviceId,
    family: defaultFamily(),
    profiles: {},
    order: [],
    activeProfile: null,
    settings: defaultSettings(),
  };
}

/** A day state that has not been built yet (`ensureDay` builds it). */
export function emptyDay(day: DayKey = ''): DayState {
  return { day, quests: [], passesUsed: 0, completeClaimed: false, dailyGiftClaimed: false, extraSessions: 0, soldPearls: 0 };
}

export function defaultStreak(): StreakState {
  return { current: 0, best: 0, lastDay: null, freezes: CONFIG.streak.startFreezes, lastFreezeGrant: null };
}

export function emptyLearning(): LearningState {
  return { items: {}, taught: {}, sessions: [], bestGrade: {} };
}

export const DEFAULT_AVATAR: AvatarSpec = {
  species: 'gatito', fur: '#F2B880', belly: '#FFF3E2', accent: '#F49AC1', eyes: 'dot',
};

export const HOME_ISLAND: IslandId = 'shimu';

/**
 * A profile with every field present and nothing granted. Used by migrations to fill gaps; new
 * players get `newProfile` (starter pearls, box and outfit).
 */
export function blankProfile(id: ProfileId, name: string, avatar: AvatarSpec, now: Ms, home: IslandId = HOME_ISLAND): Profile {
  return {
    id,
    name,
    createdAt: now,
    stage: 'peque',
    avatar: clone(avatar),
    outfit: {},
    savedOutfits: [],
    wallet: { pearls: 0, stars: 0 },
    xp: 0,
    level: 1,
    inventory: {},
    fresh: [],
    boxes: [],
    islands: { unlocked: [home], visited: [home] },
    day: emptyDay(),
    history: {},
    streak: defaultStreak(),
    friends: {},
    mailbox: [],
    coupons: [],
    study: {
      packs: {},
      sessionsPerDay: CONFIG.study.defaultSessionsPerDay,
      questionsPerSession: CONFIG.study.defaultQuestionsPerSession,
    },
    learning: emptyLearning(),
    world: {
      island: home,
      pos: { x: 0, z: 0 },
      collected: {},
      plants: {},
      room: { size: CONFIG.room.sizes[0], wall: null, floor: null, placed: [] },
      flags: {},
    },
    album: { finds: {}, stickers: [] },
    collectionsClaimed: [],
    story: { introDone: false, beats: {} },
    stats: {},
    questSeen: {},
    received: [],
  };
}

/** The home island: the first island open from the start (0 stars, not `soon`). */
export function homeIsland(ctx: Ctx): IslandId {
  const open = ctx.data.islands.find(i => i.stars <= 0 && !i.soon && !i.season);
  return open?.id ?? ctx.data.islands[0]?.id ?? HOME_ISLAND;
}

/**
 * A new player: starter pearls, the welcome Cajita, the starter outfit (owned and worn) and every
 * island that needs no stars; play style `stage` (default 'peque'). The day is left unbuilt: call
 * `ensureDay` after adding it.
 */
export function newProfile(input: { id: ProfileId; name: string; avatar: AvatarSpec; stage?: ProfileStage }, ctx: Ctx): Profile {
  const home = homeIsland(ctx);
  const p = blankProfile(input.id, input.name, input.avatar, ctx.now, home);
  if (input.stage) p.stage = input.stage;
  p.wallet.pearls = CONFIG.newProfile.pearls;
  p.islands.unlocked = ctx.data.islands.filter(i => i.stars <= 0 && !i.soon).map(i => i.id);
  if (!p.islands.unlocked.includes(home)) p.islands.unlocked.unshift(home);
  const outfit: EquippedOutfit = {};
  for (const id of ctx.data.starterOutfit) {
    p.inventory[id] = (p.inventory[id] ?? 0) + 1;
    const slot = ctx.data.items[id]?.outfit?.slot;
    if (slot && !outfit[slot]) outfit[slot] = id;
  }
  p.outfit = outfit;
  // the starter look counts as worn ("estrena algo nuevo" Aventuras need a piece never worn)
  for (const id of Object.values(outfit)) if (id) p.stats[wornKey(id)] = 1;
  p.boxes = CONFIG.newProfile.boxes.map(tier => ({ id: uid('box', ctx.rng), tier, source: 'welcome', at: ctx.now }));
  furnishStarterRoom(p, ctx);
  return p;
}

/**
 * `world.flags` key: the player already got the starter furniture (a new player at once, a player
 * from an older save the next time their day is ensured). Never given twice.
 */
export const ROOM_STARTER_FLAG = 'roomStarter';

/**
 * The starter furniture (docs/GAME_DESIGN.md §8b): the pieces of `ctx.data.starterFurniture` owned and
 * standing as `ctx.data.starterRoom`. Idempotent (`ROOM_STARTER_FLAG`) and careful with older saves:
 * a room that already has pieces is never touched (only the flag is set), and a starter piece the
 * player already owns is placed instead of given again. A spot that no longer fits falls back to the
 * nearest free one; a piece with no room at all stays in the Mochila. Returns true when it furnished
 * the room. Does nothing (and sets no flag) when the catalog has no starter furniture.
 */
export function furnishStarterRoom(p: Profile, ctx: Ctx): boolean {
  if (p.world.flags[ROOM_STARTER_FLAG]) return false;
  const starter = ctx.data.starterFurniture;
  if (!starter || !starter.length) return false;
  p.world.flags[ROOM_STARTER_FLAG] = true;
  const room = p.world.room;
  if (room.placed.length > 0) return false;
  const items = ctx.data.items;
  const want = new Map<ItemId, number>();
  for (const id of starter) if (furnitureOf(items, id)) want.set(id, (want.get(id) ?? 0) + 1);
  for (const [id, n] of want) {
    const have = p.inventory[id] ?? 0;
    if (have < n) p.inventory[id] = n;
  }
  const spots = (ctx.data.starterRoom ?? []).filter(s => want.has(s.item));
  // pieces listed in starterFurniture but without a spot go to the nearest free spot
  for (const [id, n] of want) {
    const listed = spots.filter(s => s.item === id).length;
    for (let i = listed; i < n; i++) spots.push({ item: id, x: -1, z: -1, rot: 0 });
  }
  for (const s of spots) {
    if (placedCount(room, s.item) >= (p.inventory[s.item] ?? 0)) continue;
    const at: Placement = { item: s.item, x: s.x, z: s.z, rot: s.rot, ...(s.wall !== undefined ? { wall: s.wall } : {}) };
    const spot = canPlace(room, items, at).ok ? at : firstFreeSpot(room, items, s.item);
    if (spot) placePiece(room, items, spot, newPieceUid(room, ctx));
  }
  return true;
}

/** A fresh piece uid (unique in the room) from the action's rng. */
export function newPieceUid(room: { placed: { uid: string }[] }, ctx: Ctx): string {
  let id = uid('fu', ctx.rng);
  while (room.placed.some(o => o.uid === id)) id = uid('fu', ctx.rng);
  return id;
}
