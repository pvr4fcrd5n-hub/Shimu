/** Fresh saves and profiles, per the design's "Defaults" and "New profile" numbers. */
import { CONFIG } from '../config';
import type { Ctx } from '../ctx';
import type {
  AvatarSpec, DayState, DeviceSettings, EquippedOutfit, Family, FamilyOptions, LearningState,
  Profile, ProfileId, SaveFile, StreakState, Ms, IslandId, DayKey,
} from '../types';
import { SAVE_VERSION } from '../types';
import { clone, wornKey } from '../common';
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
  return { day, quests: [], passesUsed: 0, completeClaimed: false, dailyGiftClaimed: false, extraSessions: 0 };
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
      room: { wall: null, floor: null, placed: [] },
      flags: {},
    },
    album: { finds: {}, stickers: [] },
    collectionsClaimed: [],
    story: { introDone: false, beats: {} },
    stats: {},
  };
}

/** The home island: the first island open from the start (0 stars, not `soon`). */
export function homeIsland(ctx: Ctx): IslandId {
  const open = ctx.data.islands.find(i => i.stars <= 0 && !i.soon && !i.season);
  return open?.id ?? ctx.data.islands[0]?.id ?? HOME_ISLAND;
}

/**
 * A new player: starter pearls, the welcome Cajita, the starter outfit (owned and worn) and every
 * island that needs no stars. The day is left unbuilt: call `ensureDay` after adding it.
 */
export function newProfile(input: { id: ProfileId; name: string; avatar: AvatarSpec }, ctx: Ctx): Profile {
  const home = homeIsland(ctx);
  const p = blankProfile(input.id, input.name, input.avatar, ctx.now, home);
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
  return p;
}
