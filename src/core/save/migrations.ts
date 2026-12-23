/**
 * Save migrations. `migrate` takes anything (parsed JSON or a JSON string) and returns a valid
 * `SaveFile`, or null if it is not a Shimu save at all. It never throws:
 *  - upgrades older versions step by step (STEPS),
 *  - validates every field defensively, filling missing or broken ones with defaults,
 *  - keeps unknown fields (a save written by a newer version keeps its extra data),
 *  - never lowers progress it can read (pearls, stars, XP, items, levels).
 */
import { CONFIG } from '../config';
import type {
  BoxInstance, BoxTier, CloudCommand, CloudSeen, CloudState, CommandBody, CouponInstance, DayKey, DayState, DaySummary, FriendState, IslandGoal, GiftWrap, Letter, LibraryState,
  Ms, OutfitSlot, PetNeed, PetSpeciesId, PetState, PlacedFurniture, PlantState, PotionState, Profile, ProfileStage, Quest, QuestKind, QuestStatus,
  RoomState, SaveFile, StoryMark, StudyMode, SubjectId, TaskDef, TaskCategory,
} from '../types';
import { OUTFIT_SLOTS, PET_NEEDS, PET_SLOTS, PET_SPECIES, PROFILE_STAGES, SAVE_VERSION } from '../types';
import { levelForXp, normalizeReward } from '../economy';
import { cleanText, gardenSizeFor, wornKey } from '../common';
import { isDayKey } from '../util/time';
import { blankProfile, defaultFamily, defaultSettings, emptyDay, HOME_ISLAND } from './defaults';
import { bool, cleanStoryFamily, isObj, num, sanitizeAvatar, sanitizeCoupon, sanitizeTask, str, TASK_CATEGORIES } from './validate';
import { parseHm } from '../util/time';
import { normalizeCode } from '../cloud/state';

type Raw = Record<string, unknown>;

/** Upgrade steps: each takes the raw object at version `to - 1` and returns it at version `to`. */
const STEPS: { to: number; up: (raw: Raw) => Raw }[] = [
  // v0 (unversioned prototypes) → v1: same shape; normalization fills the gaps.
  { to: 1, up: raw => raw },
  // v1 → v2: players get a play style (`stage`, every existing player is 'peque'), rooms get a
  // `size` (the starting size), the family gets `selfTasksNeedApproval` (Mis metas wait for a
  // parent's OK). Normalization then validates these like every other field.
  { to: 2, up: upToV2 },
  // v2 → v3 (family cloud): players get `received` (ids of cloud commands already applied, empty);
  // `SaveFile.cloud` is optional (absent = not linked). Normalization validates both.
  { to: 3, up: upToV3 },
  // v3 → v4 (variety): friends get `heard` (lines heard in the current round, empty) and `heardDay`
  // (null); players get `questSeen` (Aventura template → last day offered, empty). Nothing else
  // changes; normalization validates the three fields.
  { to: 4, up: upToV4 },
  // v4 → v5 (Tito's daily basket): each player's day gets `soldPearls` (pearls earned by selling
  // today; 0, so a loaded day starts with an empty basket). Normalization validates it.
  { to: 5, up: upToV5 },
  // v5 → v6 (Mi mascota): players may have `pet` (absent = no egg chosen yet, so nothing is added
  // here). Normalization repairs a damaged pet and drops one of an unknown species.
  { to: 6, up: raw => raw },
  // v6 → v7 (the house grows into a mansion; Mi jardín): rooms may have the two new sizes and a
  // player's world may have `garden`. Nothing is added here (normalization gives an empty garden of
  // the right size); the number only tells a version from before them, which would shrink such a
  // room to its own biggest size, to ask for an update instead of taking the player over (cloud/pull).
  { to: 7, up: raw => raw },
  // v7 → v8 (Biblioteca Mágica): players may have `library` (absent = nothing read yet, so nothing
  // is added here). Normalization repairs a damaged one.
  { to: 8, up: raw => raw },
  // v8 → v9 (stories in chapters; Cine Luciérnaga): a library may have `marks`, `premiere` and
  // `rewatched`, and the family options `storyFamily` (absent = the books' own names). All start empty,
  // so nothing is added here: normalization fills the library's and cleans what is there.
  { to: 9, up: raw => raw },
];

function upToV5(raw: Raw): Raw {
  if (!isObj(raw.profiles)) return raw;
  const profiles: Raw = {};
  for (const [id, p] of Object.entries(raw.profiles)) {
    if (!isObj(p) || !isObj(p.day)) { profiles[id] = p; continue; }
    profiles[id] = { ...p, day: { ...p.day, soldPearls: 'soldPearls' in p.day ? p.day.soldPearls : 0 } };
  }
  return { ...raw, profiles };
}

function upToV4(raw: Raw): Raw {
  if (!isObj(raw.profiles)) return raw;
  const profiles: Raw = {};
  for (const [id, p] of Object.entries(raw.profiles)) {
    if (!isObj(p)) { profiles[id] = p; continue; }
    let friends = p.friends;
    if (isObj(p.friends)) {
      const next: Raw = {};
      for (const [npc, f] of Object.entries(p.friends)) {
        next[npc] = isObj(f) ? { ...f, heard: 'heard' in f ? f.heard : [], heardDay: 'heardDay' in f ? f.heardDay : null } : f;
      }
      friends = next;
    }
    profiles[id] = { ...p, friends, questSeen: 'questSeen' in p ? p.questSeen : {} };
  }
  return { ...raw, profiles };
}

function upToV3(raw: Raw): Raw {
  if (!isObj(raw.profiles)) return raw;
  const profiles: Raw = {};
  for (const [id, p] of Object.entries(raw.profiles)) {
    profiles[id] = isObj(p) && !('received' in p) ? { ...p, received: [] } : p;
  }
  return { ...raw, profiles };
}

function upToV2(raw: Raw): Raw {
  const out: Raw = { ...raw };
  if (isObj(raw.profiles)) {
    const profiles: Raw = {};
    for (const [id, p] of Object.entries(raw.profiles)) {
      if (!isObj(p)) { profiles[id] = p; continue; }
      const world = isObj(p.world) ? p.world : null;
      const room = world && isObj(world.room) ? world.room : null;
      profiles[id] = {
        ...p,
        stage: 'stage' in p ? p.stage : 'peque',
        ...(world ? { world: { ...world, ...(room ? { room: { ...room, size: 'size' in room ? room.size : CONFIG.room.sizes[0] } } : {}) } } : {}),
      };
    }
    out.profiles = profiles;
  }
  if (isObj(raw.family) && isObj(raw.family.options) && !('selfTasksNeedApproval' in raw.family.options)) {
    out.family = { ...raw.family, options: { ...raw.family.options, selfTasksNeedApproval: CONFIG.familyOptions.selfTasksNeedApproval } };
  }
  return out;
}

export function migrate(raw: unknown, now: Ms): SaveFile | null {
  try {
    let data: unknown = raw;
    if (typeof data === 'string') data = JSON.parse(data);
    if (!isObj(data)) return null;
    if (!('profiles' in data) && !('family' in data) && !('v' in data)) return null;
    let obj: Raw = data;
    let v = Math.floor(num(obj.v, 0));
    for (const step of STEPS) {
      if (v < step.to) { obj = step.up(obj); v = step.to; }
    }
    return normalizeSave(obj, now);
  } catch {
    return null;
  }
}

// ───────────── helpers ─────────────

const nonNegInt = (v: unknown, f = 0): number => Math.max(0, Math.floor(num(v, f)));
const strArr = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))] : []);
const dayOrNull = (v: unknown): DayKey | null => (isDayKey(v) ? v : null);

function recordOf<T>(v: unknown, fn: (val: unknown, key: string) => T | null | undefined): Record<string, T> {
  const out: Record<string, T> = {};
  if (!isObj(v)) return out;
  for (const [k, val] of Object.entries(v)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    const r = fn(val, k);
    if (r !== null && r !== undefined) out[k] = r;
  }
  return out;
}

function arrOf<T>(v: unknown, fn: (val: unknown) => T | null | undefined): T[] {
  if (!Array.isArray(v)) return [];
  const out: T[] = [];
  for (const x of v) {
    const r = fn(x);
    if (r !== null && r !== undefined) out.push(r);
  }
  return out;
}

// ───────────── root ─────────────

function normalizeSave(raw: Raw, now: Ms): SaveFile {
  const createdAt = num(raw.createdAt, now);
  const family = normalizeFamily(raw.family);
  const profiles = recordOf(raw.profiles, (val, key) => normalizeProfile(val, key, now));
  const order = strArr(raw.order).filter(id => Object.prototype.hasOwnProperty.call(profiles, id));
  for (const id of Object.keys(profiles)) if (!order.includes(id)) order.push(id);
  const cloud = normalizeCloud(raw.cloud, profiles);
  // tasks may only name existing profiles; a player's own goal (Mis metas) whose player is gone goes
  // too. Not on a linked device: the family settings are shared, and a task may name a player whose
  // copy has not arrived here yet (deleted players are tidied by the sync itself).
  if (!cloud) for (const t of Object.values(family.tasks)) {
    if (t.assignees !== 'all') {
      t.assignees = t.assignees.filter(id => profiles[id]);
      if (!t.assignees.length) {
        if (t.source === 'self') delete family.tasks[t.id];
        else t.assignees = 'all';
      }
    }
  }
  const isLocal = (id: string): boolean => !cloud || cloud.local.includes(id);
  // a copy (a player of another device) never plays here
  const active = typeof raw.activeProfile === 'string' && profiles[raw.activeProfile] && isLocal(raw.activeProfile)
    ? raw.activeProfile
    : cloud ? (raw.activeProfile === null ? null : order.find(isLocal) ?? null) : order[0] ?? null;
  const out = {
    ...raw,
    v: SAVE_VERSION,
    createdAt,
    updatedAt: num(raw.updatedAt, createdAt),
    deviceId: str(raw.deviceId, '') || `dev_${Math.floor(createdAt).toString(36)}`,
    family,
    profiles,
    order,
    activeProfile: active,
    settings: normalizeSettings(raw.settings),
  } as SaveFile;
  if (cloud) out.cloud = cloud; else delete out.cloud;
  return out;
}

// ───────────── family cloud ─────────────

/**
 * `SaveFile.cloud` as stored, or undefined when it is missing or cannot be trusted (no valid code,
 * or no list of local players: guessing which players are played here could turn a child's player
 * into a read-only copy). The device is then simply not linked; nothing is deleted. Other fields
 * are repaired one by one (bad entries dropped).
 */
export function normalizeCloud(v: unknown, profiles: Record<string, Profile>): CloudState | undefined {
  if (!isObj(v) || typeof v.code !== 'string' || normalizeCode(v.code) !== v.code || !Array.isArray(v.local)) return undefined;
  if (!v.local.every(x => typeof x === 'string')) return undefined;
  const local = strArr(v.local).filter(id => profiles[id]);
  const seen = recordOf(v.seen, (val): CloudSeen | null => {
    if (!isObj(val) || !isRev(val.rev) || typeof val.device !== 'string') return null;
    return { rev: val.rev, at: num(val.at, 0), device: val.device, ...(typeof val.sum === 'string' ? { sum: val.sum } : {}) };
  });
  const outbox = arrOf(v.outbox, (val): CloudCommand | null => {
    if (!isObj(val) || typeof val.id !== 'string' || !val.id || typeof val.to !== 'string' || !isObj(val.body) || typeof val.body.t !== 'string') return null;
    return { id: val.id, to: val.to, at: num(val.at, 0), sent: bool(val.sent, false), body: val.body as unknown as CommandBody };
  });
  const parked = recordOf(v.parked, val => (isObj(val) && typeof val.data === 'string' && val.data ? { at: num(val.at, 0), data: val.data } : null));
  const out = {
    ...v,
    code: v.code,
    local,
    docRev: isRev(v.docRev) ? v.docRev : 0,
    docBase: typeof v.docBase === 'string' ? v.docBase : '',
    seen,
    outbox,
    removed: strArr(v.removed).filter(id => !profiles[id]),
    parked,
    lastSyncAt: typeof v.lastSyncAt === 'number' && Number.isFinite(v.lastSyncAt) ? v.lastSyncAt : null,
    problem: v.problem === 'update' || v.problem === 'gone' ? v.problem : null,
  } as CloudState;
  if (typeof v.device === 'string' && /^[A-Za-z0-9_.:-]{1,64}$/.test(v.device)) out.device = v.device; else delete out.device;
  const pending = strArr(v.pending).filter(id => !profiles[id]);
  if (pending.length) out.pending = pending; else delete out.pending;
  return out;
}

const isRev = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

function normalizeSettings(v: unknown): SaveFile['settings'] {
  const d = defaultSettings();
  const r = isObj(v) ? v : {};
  const unit = (x: unknown, f: number) => Math.min(1, Math.max(0, num(x, f)));
  const [lo, hi] = CONFIG.limits.voiceRate;
  return {
    ...r,
    sfxVolume: unit(r.sfxVolume, d.sfxVolume),
    musicVolume: unit(r.musicVolume, d.musicVolume),
    voice: bool(r.voice, d.voice),
    voiceRate: Math.min(hi, Math.max(lo, num(r.voiceRate, d.voiceRate))),
    quality: ['auto', 'low', 'medium', 'high'].includes(r.quality as string) ? r.quality as SaveFile['settings']['quality'] : d.quality,
    reducedMotion: bool(r.reducedMotion, d.reducedMotion),
    haptics: bool(r.haptics, d.haptics),
    seenTips: recordOf(r.seenTips, val => (val === true ? true : null)),
  };
}

function normalizeFamily(v: unknown): SaveFile['family'] {
  const d = defaultFamily();
  const r = isObj(v) ? v : {};
  const { storyFamily, ...o } = (isObj(r.options) ? r.options : {}) as Raw;
  const cast = cleanStoryFamily(storyFamily);
  const q = isObj(o.quietHours) ? o.quietHours : {};
  const options = {
    ...o,
    approvalDefault: bool(o.approvalDefault, d.options.approvalDefault),
    dailyPasses: Math.min(CONFIG.passes.max, Math.max(CONFIG.passes.min, Math.round(num(o.dailyPasses, d.options.dailyPasses)))),
    dayStartHour: Math.min(CONFIG.limits.dayStartHourMax, Math.max(0, Math.round(num(o.dayStartHour, d.options.dayStartHour)))),
    quietHours: {
      enabled: bool(q.enabled, d.options.quietHours.enabled),
      from: typeof q.from === 'string' && parseHm(q.from) !== null ? q.from : d.options.quietHours.from,
      to: typeof q.to === 'string' && parseHm(q.to) !== null ? q.to : d.options.quietHours.to,
    },
    showGradeToChild: bool(o.showGradeToChild, d.options.showGradeToChild),
    maxStudyQuestsPerDay: Math.min(CONFIG.limits.maxStudyQuestsPerDayMax, Math.max(0, Math.round(num(o.maxStudyQuestsPerDay, d.options.maxStudyQuestsPerDay)))),
    selfTasksNeedApproval: bool(o.selfTasksNeedApproval, d.options.selfTasksNeedApproval),
    ...(cast ? { storyFamily: cast } : {}),
  };
  const tasks = recordOf(r.tasks, (val, key) => {
    if (!isObj(val)) return null;
    const source = TASK_SOURCES.includes(val.source as never) ? val.source as TaskDef['source'] : 'parent';
    // keep assignee ids as-is here; normalizeSave filters them once profiles are known
    const ids = Array.isArray(val.assignees) ? strArr(val.assignees) : [];
    const t = sanitizeTask(val, { id: key, createdAt: num(val.createdAt, 0), source }, ids, options.approvalDefault);
    return t;
  });
  const coupons = recordOf(r.coupons, (val, key) => sanitizeCoupon(val, key));
  const team = isObj(r.team) ? r.team : {};
  const remote = isObj(r.remote) ? r.remote : {};
  return {
    ...r,
    pin: typeof r.pin === 'string' && /^\d{4}$/.test(r.pin) ? r.pin : null,
    setupDone: bool(r.setupDone, false),
    options,
    tasks,
    coupons,
    team: { ...team, claimed: recordOf(team.claimed, val => strArr(val)) },
    remote: { ...remote, applied: strArr(remote.applied), lastFetchAt: typeof remote.lastFetchAt === 'number' ? remote.lastFetchAt : null },
  } as SaveFile['family'];
}

const TASK_SOURCES: readonly TaskDef['source'][] = ['parent', 'template', 'remote', 'self'];

// ───────────── profile ─────────────

/**
 * Outfit pieces on the profile now (worn and in saved looks) were worn before: mark them
 * (`stats[wornKey(item)]`). Idempotent; covers saves from before the marks.
 */
function markWornPieces(p: Profile): Profile {
  for (const outfit of [p.outfit, ...p.savedOutfits.map(o => o.outfit)]) {
    for (const id of Object.values(outfit)) if (typeof id === 'string' && !(p.stats[wornKey(id)] > 0)) p.stats[wornKey(id)] = 1;
  }
  return p;
}

function normalizeProfile(v: unknown, id: string, now: Ms): Profile | null {
  const p = normalizeProfileFields(v, id, now);
  return p ? markWornPieces(p) : null;
}

function normalizeProfileFields(v: unknown, id: string, now: Ms): Profile | null {
  if (!isObj(v)) return null;
  const createdAt = num(v.createdAt, now);
  const name = typeof v.name === 'string' && v.name.trim() ? v.name.trim().slice(0, CONFIG.limits.nameMax) : 'Perfil';
  const b = blankProfile(id, name, sanitizeAvatar(v.avatar), createdAt);
  const wallet = isObj(v.wallet) ? v.wallet : {};
  const xp = nonNegInt(v.xp);
  const storedLevel = Math.floor(num(v.level, 0));
  const level = Math.min(CONFIG.levels.max, Math.max(1, storedLevel >= 1 ? storedLevel : levelForXp(xp)));
  const islands = isObj(v.islands) ? v.islands : {};
  const unlocked = strArr(islands.unlocked);
  if (!unlocked.length) unlocked.push(HOME_ISLAND);
  const world = isObj(v.world) ? v.world : {};
  const pos = isObj(world.pos) ? world.pos : {};
  const album = isObj(v.album) ? v.album : {};
  const story = isObj(v.story) ? v.story : {};
  const study = isObj(v.study) ? v.study : {};
  const learning = isObj(v.learning) ? v.learning : {};
  const streak = isObj(v.streak) ? v.streak : {};

  const out = {
    ...v,
    id,
    name,
    createdAt,
    stage: PROFILE_STAGES.includes(v.stage as ProfileStage) ? v.stage as ProfileStage : 'peque',
    avatar: b.avatar,
    outfit: normalizeOutfit(v.outfit),
    savedOutfits: arrOf(v.savedOutfits, s => isObj(s) ? { name: str(s.name, 'Atuendo').slice(0, CONFIG.limits.outfitNameMax), outfit: normalizeOutfit(s.outfit) } : null)
      .slice(0, CONFIG.limits.savedOutfits),
    wallet: { pearls: nonNegInt(wallet.pearls), stars: nonNegInt(wallet.stars) },
    xp,
    level,
    inventory: recordOf(v.inventory, val => { const n = nonNegInt(val); return n > 0 ? n : null; }),
    fresh: strArr(v.fresh),
    boxes: arrOf(v.boxes, normalizeBox),
    islands: { unlocked, visited: strArr(islands.visited) },
    day: normalizeDay(v.day),
    history: recordOf(v.history, (val, key) => (isDayKey(key) ? normalizeSummary(val) : null)),
    streak: {
      current: nonNegInt(streak.current),
      best: Math.max(nonNegInt(streak.best), nonNegInt(streak.current)),
      lastDay: dayOrNull(streak.lastDay),
      freezes: Math.min(CONFIG.streak.maxFreezes, nonNegInt(streak.freezes, CONFIG.streak.startFreezes)),
      lastFreezeGrant: dayOrNull(streak.lastFreezeGrant),
    },
    friends: recordOf(v.friends, normalizeFriend),
    mailbox: arrOf(v.mailbox, normalizeLetter),
    coupons: arrOf(v.coupons, normalizeCouponInstance),
    study: {
      ...study,
      packs: recordOf(study.packs, val => (val === 'all' ? 'all' : Array.isArray(val) ? strArr(val) : null)),
      sessionsPerDay: Math.min(10, nonNegInt(study.sessionsPerDay, b.study.sessionsPerDay)),
      questionsPerSession: Math.min(50, Math.max(1, nonNegInt(study.questionsPerSession, b.study.questionsPerSession))),
    },
    learning: {
      ...learning,
      items: recordOf(learning.items, val => (isObj(val) && typeof val.box === 'number' ? val as never : null)),
      taught: recordOf(learning.taught, val => (val === true ? true : null)),
      sessions: arrOf(learning.sessions, val => (isObj(val) && typeof val.id === 'string' ? val as never : null)),
      bestGrade: recordOf(learning.bestGrade, val => (typeof val === 'number' && Number.isFinite(val) ? val : null)),
    },
    world: {
      ...world,
      island: str(world.island, unlocked[0]) || unlocked[0],
      pos: { x: num(pos.x, 0), z: num(pos.z, 0) },
      collected: recordOf(world.collected, val => dayOrNull(val)),
      plants: recordOf(world.plants, normalizePlant),
      ...storedPlaces(world),
      flags: recordOf(world.flags, val => (typeof val === 'number' || typeof val === 'string' || typeof val === 'boolean' ? val : null)),
    },
    album: {
      finds: recordOf(album.finds, val => { const n = nonNegInt(val); return n > 0 ? n : null; }),
      stickers: strArr(album.stickers),
    },
    collectionsClaimed: strArr(v.collectionsClaimed),
    story: { introDone: bool(story.introDone, false), beats: recordOf(story.beats, val => (val === true ? true : null)) },
    stats: recordOf(v.stats, val => (typeof val === 'number' && Number.isFinite(val) ? val : null)),
    questSeen: recordOf(v.questSeen, val => (isDayKey(val) ? val : null)),
    received: strArr(v.received).slice(-(CONFIG.cloud.receivedMax + CONFIG.cloud.serverWaitingMax)),
  } as unknown as Profile;
  // Mi mascota: absent stays absent; a damaged pet is repaired, one that cannot be is dropped
  const pet = 'pet' in v ? normalizePet(v.pet, out, now) : null;
  if (pet) out.pet = pet; else delete out.pet;
  // Pociones de Mora: absent stays absent; a damaged one is repaired field by field
  if ('potions' in v && v.potions !== undefined && v.potions !== null) out.potions = normalizePotions(v.potions);
  else delete out.potions;
  // Biblioteca Mágica: the same
  if ('library' in v && v.library !== undefined && v.library !== null) out.library = normalizeLibrary(v.library);
  else delete out.library;
  return out;
}

/**
 * Mora's recipe book made valid: counts are whole numbers ≥ 0 under non-empty ids (an id this version
 * does not know is kept: a newer version may), `on` is a potion with a finite end or null, `prizes`
 * are unique whole numbers ≥ 0 and `paid` a day with a count or null. Never throws, and a bad part
 * only loses itself.
 */
export function normalizePotions(v: unknown): PotionState {
  const s = isObj(v) ? v : {};
  const on = isObj(s.on) && typeof s.on.item === 'string' && s.on.item !== '' && typeof s.on.until === 'number' && Number.isFinite(s.on.until)
    ? { item: s.on.item, until: s.on.until } : null;
  const prizes = Array.isArray(s.prizes)
    ? [...new Set(s.prizes.filter((x): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0))] : [];
  const paid = isObj(s.paid) && isDayKey(s.paid.day) && typeof s.paid.n === 'number' && Number.isFinite(s.paid.n)
    ? { day: s.paid.day, n: Math.max(0, Math.floor(s.paid.n)) } : null;
  return {
    made: recordOf(s.made, (val, key) => (key !== '' && typeof val === 'number' && Number.isInteger(val) && val >= 0 ? val : null)),
    on, prizes, paid,
  };
}

/**
 * The library card made valid: story and shelf ids this version does not know are kept (a newer
 * version may), a story that was read stays read even with broken numbers, lists have no repeats. A
 * mark with no real page or chapter count is dropped; its answers are only put within bounds.
 * Never throws, and a bad part only loses itself.
 */
export function normalizeLibrary(v: unknown): LibraryState {
  const L = CONFIG.library;
  const s = isObj(v) ? v : {};
  const int = (x: unknown, min: number, max: number): number => Math.min(max, Math.max(min, Math.floor(num(x, min))));
  const ids = (x: unknown): string[] => strArr(x).filter(id => id !== '');
  const read = recordOf(s.read, (val, key) => {
    if (key === '' || !isObj(val)) return null;
    const of = int(val.of, 0, L.maxQuestions);
    // a lost date must not lose the story: any past day does
    return { n: int(val.n, 1, L.maxCount), last: isDayKey(val.last) ? val.last : '1970-01-01', right: int(val.right, 0, of), of };
  });
  const paid = (x: unknown): LibraryState['again'] => (isObj(x) && isDayKey(x.day) ? { day: x.day, ids: ids(x.ids) } : null);
  const whole = (x: unknown, min: number, max: number): x is number => typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max;
  const marks = recordOf(s.marks, (val, key): StoryMark | null => {
    if (key === '' || !isObj(val) || !whole(val.page, 1, L.maxPages) || !whole(val.done, 0, L.maxParts)) return null;
    const of = int(val.of, 0, L.maxQuestions);
    return { page: val.page, done: val.done, right: int(val.right, 0, of), of };
  });
  const premiere = isObj(s.premiere) && isDayKey(s.premiere.day) && typeof s.premiere.id === 'string' && s.premiere.id !== ''
    ? { day: s.premiere.day, id: s.premiere.id } : null;
  return {
    read, caught: ids(s.caught), caughtDay: dayOrNull(s.caughtDay), prizes: ids(s.prizes), again: paid(s.again),
    marks, premiere, rewatched: paid(s.rewatched),
  };
}

/** A pet of a species this version does not know is kept as stored up to this many characters of JSON. */
const UNKNOWN_PET_MAX = 4000;

/**
 * A stored pet made valid against its (already normalized) player, or null when it is not a pet
 * at all (no object, no species name). Needs clamped to 0..100, `at` a finite time, Cariño a whole
 * number ≥ 0, the outfit only owned pieces in pet slots, `today` well formed, and an egg never
 * counting from more quests than the player has done. Unknown fields are kept (a newer version's
 * extra data), and so is a whole-number variant this version has no colours for (the look wraps).
 *
 * A pet of a species this version does not know is most likely a newer version's pet seen after a
 * rollback: it is kept exactly as stored and simply not shown (every reader asks `isPetSpecies`),
 * so going back a version can never delete a child's pet.
 */
export function normalizePet(v: unknown, p: Profile, now: Ms): PetState | null {
  if (!isObj(v)) return null;
  if (!PET_SPECIES.includes(v.species as PetSpeciesId)) {
    if (typeof v.species !== 'string' || !/^[a-z][a-z0-9_]{1,31}$/.test(v.species)) return null;
    let size = Infinity;
    try { size = JSON.stringify(v).length; } catch { /* not plain data: not a pet */ }
    return size <= UNKNOWN_PET_MAX ? (v as unknown as PetState) : null;
  }
  const P = CONFIG.pet;
  const rawNeeds = isObj(v.needs) ? v.needs : {};
  const needs = {} as Record<PetNeed, number>;
  for (const k of PET_NEEDS) needs[k] = Math.min(P.full, Math.max(0, num(rawNeeds[k], P.bornNeeds)));
  const at = num(v.at, now);
  const variant = Math.floor(num(v.variant, 0));
  const rawOutfit = isObj(v.outfit) ? v.outfit : {};
  const outfit: Profile['outfit'] = {};
  for (const slot of PET_SLOTS) {
    const id = rawOutfit[slot];
    if (typeof id === 'string' && Object.prototype.hasOwnProperty.call(p.inventory, id) && p.inventory[id] > 0) outfit[slot] = id;
  }
  const t = isObj(v.today) ? v.today : {};
  const born = dayOrNull(v.born);
  const stage = v.stage === 'egg' || v.stage === 'pet' ? v.stage : born ? 'pet' : 'egg';
  const done = Math.max(0, Math.floor(num(p.stats.questsDone, 0))); // quests.QUESTS_DONE_STAT
  const pet: PetState = {
    ...v,
    species: v.species as PetSpeciesId,
    variant: variant >= 0 && variant < 100 ? variant : 0,
    name: cleanText(v.name, P.nameMax),
    stage,
    eggFrom: Math.min(nonNegInt(v.eggFrom), done),
    needs,
    at: at >= 0 ? at : now,
    bond: nonNegInt(v.bond),
    outfit,
    today: {
      day: dayOrNull(t.day) ?? '',
      feed: nonNegInt(t.feed), bath: nonNegInt(t.bath), play: nonNegInt(t.play), pat: nonNegInt(t.pat),
      gift: t.gift === true,
    },
  };
  if (born) pet.born = born; else delete pet.born;
  return pet;
}

/**
 * A room as stored (catalog checks such as "does this piece still exist / fit" happen in
 * core/room.normalizeRoom). `size` must be one of CONFIG.room.sizes: a listed size is kept as it
 * is; a missing or unknown one becomes the starting size, or the largest listed size not above it
 * (a room that was paid for is never made smaller than a size the game knows), grown if needed to
 * the smallest listed size whose cells reach every stored piece's corner cell.
 */
export function normalizeStoredRoom(v: unknown, outdoor = false): RoomState {
  const room = isObj(v) ? v : {};
  const sizes = (outdoor ? CONFIG.garden.sizes : CONFIG.room.sizes).slice().sort((a, b) => a - b);
  const raw = num(room.size, NaN);
  const seen = new Set<string>();
  const placed = arrOf(room.placed, (val): PlacedFurniture | null => {
    if (!isObj(val) || typeof val.uid !== 'string' || !val.uid || typeof val.item !== 'string' || seen.has(val.uid)) return null;
    seen.add(val.uid);
    const piece: PlacedFurniture = {
      uid: val.uid,
      item: val.item,
      x: Math.round(num(val.x, 0)),
      z: Math.round(num(val.z, 0)),
      rot: ([0, 1, 2, 3].includes(val.rot as number) ? val.rot : 0) as 0 | 1 | 2 | 3,
    };
    if (val.wall === 0 || val.wall === 1) piece.wall = val.wall;
    return piece;
  });
  let size = raw;
  if (!sizes.includes(raw)) {
    const reach = placed.reduce((n, pc) => Math.max(n, pc.x + 1, pc.wall === undefined ? pc.z + 1 : 0), 0);
    const notAbove = [...sizes].reverse().find(x => x <= raw) ?? sizes[0];
    size = Math.max(notAbove, sizes.find(x => x >= reach) ?? sizes[sizes.length - 1]);
  }
  const { outdoor: _drop, ...rest } = room;
  return {
    ...rest,
    size,
    wall: typeof room.wall === 'string' ? room.wall : null,
    floor: typeof room.floor === 'string' ? room.floor : null,
    placed,
    ...(outdoor ? { outdoor: true as const } : {}),
  };
}

/**
 * The room and the garden of a stored world. A missing or broken garden is an empty one of the size
 * that goes with the house. Piece uids are unique across both places: a garden piece that repeats a
 * house piece exactly is the same piece twice and is dropped; one that only shares the uid keeps its
 * place under a new uid. (A piece left out here would still be a copy in the inventory: nothing is lost.)
 */
function storedPlaces(world: Raw): { room: RoomState; garden: RoomState } {
  const room = normalizeStoredRoom(world.room);
  if (!isObj(world.garden)) return { room, garden: { size: gardenSizeFor(room.size), wall: null, floor: null, placed: [], outdoor: true } };
  const garden = normalizeStoredRoom(world.garden, true);
  const used = new Set(room.placed.map(o => o.uid));
  const same = (a: PlacedFurniture, b: PlacedFurniture) => a.item === b.item && a.x === b.x && a.z === b.z && a.rot === b.rot && a.wall === b.wall;
  const kept: PlacedFurniture[] = [];
  for (const piece of garden.placed) {
    if (used.has(piece.uid)) {
      if (room.placed.some(o => o.uid === piece.uid && same(o, piece))) continue;
      let n = 2, id = `${piece.uid}-g`;
      while (used.has(id) || garden.placed.some(o => o.uid === id)) id = `${piece.uid}-g${n++}`;
      piece.uid = id;
    }
    used.add(piece.uid);
    kept.push(piece);
  }
  garden.placed = kept;
  return { room, garden };
}

function normalizeOutfit(v: unknown): Profile['outfit'] {
  const out: Profile['outfit'] = {};
  if (!isObj(v)) return out;
  for (const slot of OUTFIT_SLOTS) if (typeof v[slot] === 'string') out[slot as OutfitSlot] = v[slot] as string;
  return out;
}

const BOX_TIERS: readonly BoxTier[] = ['small', 'medium', 'big'];

function normalizeBox(v: unknown): BoxInstance | null {
  if (!isObj(v) || typeof v.id !== 'string' || !BOX_TIERS.includes(v.tier as BoxTier)) return null;
  return { id: v.id, tier: v.tier as BoxTier, source: str(v.source, 'other'), at: num(v.at, 0) };
}

function normalizeSummary(v: unknown): DaySummary | null {
  if (!isObj(v)) return null;
  return {
    lifeDone: nonNegInt(v.lifeDone), lifeTotal: nonNegInt(v.lifeTotal), studyDone: nonNegInt(v.studyDone),
    studyTotal: nonNegInt(v.studyTotal), islandDone: nonNegInt(v.islandDone), stars: nonNegInt(v.stars),
    pearls: nonNegInt(v.pearls), minutes: nonNegInt(v.minutes), complete: bool(v.complete, false),
  };
}

function normalizeFriend(v: unknown): FriendState | null {
  if (!isObj(v)) return null;
  return {
    points: nonNegInt(v.points),
    level: Math.min(CONFIG.friendship.levels.length, nonNegInt(v.level)),
    met: bool(v.met, false),
    lastTalkDay: dayOrNull(v.lastTalkDay),
    lastGiftDay: dayOrNull(v.lastGiftDay),
    seen: strArr(v.seen),
    heard: strArr(v.heard),
    heardDay: dayOrNull(v.heardDay),
  };
}

/** A stored (or received) letter made valid, or null when it has no id. */
export function normalizeLetter(v: unknown): Letter | null {
  if (!isObj(v) || typeof v.id !== 'string') return null;
  const from = isObj(v.from) ? v.from : {};
  const kind = (['parent', 'npc', 'twin', 'system'] as const).includes(from.kind as never) ? from.kind as Letter['from']['kind'] : 'system';
  const gift = isObj(v.gift) ? normalizeReward(v.gift as never) : undefined;
  const hasGift = !!gift && Object.keys(gift).length > 0;
  return {
    id: v.id,
    from: { kind, name: str(from.name, 'Shimu'), ...(typeof from.id === 'string' ? { id: from.id } : {}) },
    title: str(v.title, ''),
    body: str(v.body, ''),
    ...(hasGift ? { gift } : {}),
    sentAt: num(v.sentAt, 0),
    read: bool(v.read, false),
    claimed: hasGift ? bool(v.claimed, false) : true,
    // a wrapping without a thing inside is no present
    ...(gift?.items?.length && isObj(v.wrap) ? { wrap: normalizeWrap(v.wrap) } : {}),
    // (not arrived yet: core/arrive.ts)
    ...(isDayKey(v.day) ? { day: v.day } : {}),
  };
}

/** The wrapping of a present. An id nobody knows here stays as it is: a newer build knows it (it is shown as the first one, core/gifts.wrapFor). */
function normalizeWrap(v: Record<string, unknown>): GiftWrap {
  const id = (x: unknown): string => (typeof x === 'string' && /^[a-z0-9_]{1,24}$/.test(x) ? x : '');
  return { paper: id(v.paper), ribbon: id(v.ribbon), bow: id(v.bow), card: Math.min(99, nonNegInt(v.card)) };
}

function normalizeCouponInstance(v: unknown): CouponInstance | null {
  if (!isObj(v) || typeof v.id !== 'string' || typeof v.couponId !== 'string') return null;
  const status = v.status === 'delivered' ? 'delivered' : 'pending';
  return {
    id: v.id, couponId: v.couponId, title: str(v.title, ''), boughtAt: num(v.boughtAt, 0), status,
    ...(status === 'delivered' && typeof v.deliveredAt === 'number' ? { deliveredAt: v.deliveredAt } : {}),
  };
}

function normalizePlant(v: unknown): PlantState | null {
  if (!isObj(v) || typeof v.seed !== 'string' || !isDayKey(v.plantedDay)) return null;
  return { seed: v.seed, plantedDay: v.plantedDay, wateredDay: dayOrNull(v.wateredDay), stage: nonNegInt(v.stage) };
}

// ───────────── day and quests ─────────────

function normalizeDay(v: unknown): DayState {
  if (!isObj(v)) return emptyDay();
  const day = isDayKey(v.day) ? v.day : '';
  return {
    day,
    quests: day ? arrOf(v.quests, normalizeQuest) : [],
    passesUsed: nonNegInt(v.passesUsed),
    completeClaimed: bool(v.completeClaimed, false),
    dailyGiftClaimed: bool(v.dailyGiftClaimed, false),
    extraSessions: nonNegInt(v.extraSessions),
    // never more than a full basket (a bigger value means the same: nothing more sells that day)
    soldPearls: Math.min(nonNegInt(v.soldPearls), CONFIG.prices.sellPearlsPerDay),
  };
}

const KINDS: readonly QuestKind[] = ['life', 'study', 'island'];
const STATUSES: readonly QuestStatus[] = ['open', 'pending', 'done', 'passed', 'rejected'];
// 'decorate' and 'visit_home' are the Mi casita Aventuras (core/quests.RoomGoal): without them a
// reload dropped today's room Aventura, done or not.
const GOALS = ['collect', 'deliver', 'talk', 'water', 'shake', 'visit', 'emote', 'wear', 'decorate', 'visit_home', 'brew', 'story', 'book', 'film', 'race', 'photo'];
const MODES: readonly StudyMode[] = ['learn', 'review', 'exam'];
const SUBJECTS: readonly SubjectId[] = ['ingles', 'mate', 'espanol', 'ciencias', 'otros'];

function normalizeQuest(v: unknown): Quest | null {
  if (!isObj(v) || typeof v.id !== 'string' || !isDayKey(v.day)) return null;
  if (!KINDS.includes(v.kind as QuestKind) || !STATUSES.includes(v.status as QuestStatus)) return null;
  const base = {
    ...v,
    id: v.id,
    day: v.day,
    title: str(v.title, ''),
    icon: str(v.icon, 'star'),
    status: v.status as QuestStatus,
    reward: normalizeReward(isObj(v.reward) ? v.reward as never : {}),
    order: num(v.order, 0),
    ...(typeof v.doneAt === 'number' ? { doneAt: v.doneAt } : {}),
  };
  if (v.kind === 'life') {
    if (typeof v.taskId !== 'string') return null;
    const effort = (v.effort === 2 || v.effort === 3 ? v.effort : 1) as 1 | 2 | 3;
    return {
      ...base, kind: 'life', taskId: v.taskId,
      category: TASK_CATEGORIES.includes(v.category as TaskCategory) ? v.category as TaskCategory : 'otro',
      effort, needsApproval: bool(v.needsApproval, false),
      ...(v.self === true ? { self: true as const } : {}),
    };
  }
  if (v.kind === 'island') {
    const g = isObj(v.goal) ? v.goal : null;
    if (!g || !GOALS.includes(g.type as string) || typeof v.template !== 'string') return null;
    if (g.type === 'talk' && !Array.isArray(g.npcs)) return null;
    const target = Math.max(1, nonNegInt(v.target, 1));
    return {
      ...base, kind: 'island', template: v.template, island: str(v.island, HOME_ISLAND),
      goal: g as unknown as IslandGoal, progress: Math.min(target, nonNegInt(v.progress)), target,
      ...(typeof v.npc === 'string' ? { npc: v.npc } : {}),
    };
  }
  if (typeof v.packId !== 'string') return null;
  return {
    ...base, kind: 'study',
    subject: SUBJECTS.includes(v.subject as SubjectId) ? v.subject as SubjectId : 'otros',
    packId: v.packId,
    skills: strArr(v.skills),
    mode: MODES.includes(v.mode as StudyMode) ? v.mode as StudyMode : 'learn',
    questions: Math.max(1, nonNegInt(v.questions, 1)),
    npc: str(v.npc, ''),
  } as Quest;
}
