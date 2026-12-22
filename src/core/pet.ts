/**
 * Mi mascota (docs/GAME_DESIGN.md "Mi mascota"): one pet per player, hatched from an egg.
 *
 *  - The player chooses one of four eggs (the species is a surprise; a colour variant is drawn with
 *    the game's rng). It hatches after `CONFIG.pet.hatchQuests` more quests of any kind (or a whole
 *    day finished, see `eggProgress`): the count
 *    is `stats.questsDone` (core/quests.ts) minus the count when the egg was chosen (`eggFrom`).
 *  - Needs (Pancita, Limpieza, Alegría) are stored with the time they were written (`needs`, `at`)
 *    and go down in a straight line with real time, never below 0. Nothing bad ever happens to a
 *    pet: a pet left alone is only sleepy and asks for what it needs.
 *  - Care (feed, bathe, play, pat) writes the needs as they are now plus the care, counts today's
 *    care, and adds Cariño (`bond`) within the per-day limits. Cariño only goes up; reaching a
 *    level pays its box once (levels are derived from the points, so a level is crossed only once),
 *    teaches tricks, and level 3 opens the daily gift.
 *
 * Saved: `Profile.pet` (`PetState`, absent until an egg is chosen; repaired on load in
 * save/migrations.ts). The care scenes live in the UI; core is told when each is done.
 */
import { CONFIG } from './config';
import { fail, ok, type Ctx, type Result } from './ctx';
import type { Catalogs } from '../data/schema';
import type {
  DayKey, EquippedOutfit, ItemId, Ms, OutfitSlot, PetNeed, PetSpeciesId, PetState, PetTrick, Profile, ProfileId, Reward, SaveFile,
} from './types';
import { PET_NEEDS, PET_SLOTS, PET_SPECIES } from './types';
import { cleanText, getProfile, owned, removeItem } from './common';
import { addRewards, grantReward } from './economy';
import { dayStatusOf, QUESTS_DONE_STAT } from './quests';
import { createRng, seedFrom } from './util/rng';

const P = CONFIG.pet;
const HOUR = 3_600_000;

export const isPetSpecies = (v: unknown): v is PetSpeciesId => typeof v === 'string' && (PET_SPECIES as readonly string[]).includes(v);
export const isPetSlot = (v: unknown): v is OutfitSlot => typeof v === 'string' && (PET_SLOTS as readonly string[]).includes(v);

const clampNeed = (v: number): number => Math.min(P.full, Math.max(0, Number.isFinite(v) ? v : 0));
/** Stored needs keep three decimals (a tidy save; whole numbers are only for showing). */
const tidy = (v: number): number => Math.round(clampNeed(v) * 1000) / 1000;
const wholeNeeds = (n: Record<PetNeed, number>): Record<PetNeed, number> =>
  ({ food: Math.round(n.food), clean: Math.round(n.clean), fun: Math.round(n.fun) });

// ───────────────────────────── needs and mood ─────────────────────────────

/** The needs at `now`: the stored ones minus a straight line of real time since `at`, clamped 0..100. */
export function needsAt(pet: Pick<PetState, 'needs' | 'at'>, now: Ms): Record<PetNeed, number> {
  const elapsed = Math.max(0, (Number.isFinite(now) ? now : 0) - (Number.isFinite(pet.at) ? pet.at : 0));
  const out = {} as Record<PetNeed, number>;
  for (const k of PET_NEEDS) {
    const stored = clampNeed(typeof pet.needs?.[k] === 'number' ? pet.needs[k] : 0);
    out[k] = clampNeed(stored - (elapsed / (P.hours[k] * HOUR)) * P.full);
  }
  return out;
}

export type PetMood = 'happy' | 'ok' | 'low';

/** By the lowest need: `happyAt` or more "feliz", `askBelow` or more "tranquila", less "necesita algo". */
export function moodOf(needs: Record<PetNeed, number>): PetMood {
  const low = Math.min(...PET_NEEDS.map(k => needs[k]));
  return low >= P.happyAt ? 'happy' : low >= P.askBelow ? 'ok' : 'low';
}

/** Under `askBelow` the pet asks for its lowest need (the first in `PET_NEEDS` order on a tie). */
export function asksFor(needs: Record<PetNeed, number>): PetNeed | null {
  let best: PetNeed | null = null;
  for (const k of PET_NEEDS) if (needs[k] < P.askBelow && (best === null || needs[k] < needs[best])) best = k;
  return best;
}

// ───────────────────────────── Cariño ─────────────────────────────

export const PET_MAX_LEVEL = P.levels.length;

/** The Cariño level (1 … 10) of `points`. */
export function bondLevel(points: number): number {
  const pts = Math.max(0, Number.isFinite(points) ? points : 0);
  let level = 1;
  while (level < P.levels.length && pts >= P.levels[level]) level++;
  return level;
}

export interface BondProgress {
  points: number;
  level: number;
  max: boolean;
  /** Points earned inside the level, and how many the level takes (0 at the top level). */
  into: number;
  span: number;
}

export function bondProgress(points: number): BondProgress {
  const pts = Math.max(0, Math.floor(Number.isFinite(points) ? points : 0));
  const level = bondLevel(pts);
  const max = level >= P.levels.length;
  const start = P.levels[level - 1];
  return { points: pts, level, max, into: pts - start, span: max ? 0 : P.levels[level] - start };
}

/** Tricks known at a level. */
export function petTricks(level: number): PetTrick[] {
  return Object.keys(P.tricks).map(Number).filter(l => l <= level).sort((a, b) => a - b).map(l => P.tricks[l]);
}

/** What reaching a level pays. */
export function petLevelReward(level: number): Reward {
  const boxes = P.levelBoxes[level];
  return boxes?.length ? { boxes: boxes.slice() } : {};
}

export interface PetLevelUp {
  /** The level reached (the highest, when several were crossed at once) and the one before. */
  level: number;
  from: number;
  /** Everything paid for the levels crossed (exactly what `grantReward` applied). */
  reward: Reward;
  /** The newest trick learned now, and every trick learned now (in order). */
  trick?: PetTrick;
  tricks: PetTrick[];
  /** The daily gift opened with this level. */
  giftOpened?: boolean;
}

/**
 * Pays every level from `from + 1` to `to` in one reward (care calls it with the levels before and
 * after its Cariño; a level is only ever crossed going up, so each is paid once).
 */
export function payPetLevels(save: SaveFile, ctx: Ctx, p: Profile, from: number, to: number): PetLevelUp | null {
  if (to <= from) return null;
  let reward: Reward = {};
  const tricks: PetTrick[] = [];
  let giftOpened = false;
  for (let l = from + 1; l <= to; l++) {
    reward = addRewards(reward, petLevelReward(l));
    if (P.tricks[l]) tricks.push(P.tricks[l]);
    if (l === P.gift.level) giftOpened = true;
  }
  const paid = grantReward(save, ctx, p.id, reward, 'other', `Cariño de ${p.pet?.name || 'tu mascota'}`, { boxSource: `pet${to}` });
  return {
    level: to, from, reward: paid.ok ? paid.value : reward, tricks,
    ...(tricks.length ? { trick: tricks[tricks.length - 1] } : {}),
    ...(giftOpened ? { giftOpened: true } : {}),
  };
}

// ───────────────────────────── egg ─────────────────────────────

/** Quests of any kind completed ever (`stats.questsDone`). */
export function questsDone(p: Profile): number {
  const n = p.stats[QUESTS_DONE_STAT];
  return typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
}

export interface EggProgress { done: number; need: number; ready: boolean }

/**
 * How close the egg is to opening. It never waits for something the player cannot do:
 *  - a quest that waits for a grown-up's OK counts from the moment the player says "¡Ya lo hice!";
 *  - a whole day finished since the egg was chosen opens it, however few quests that day had.
 */
export function eggProgress(p: Profile): EggProgress | null {
  const pet = p.pet;
  if (!pet || pet.stage !== 'egg') return null;
  const waiting = p.day.quests.filter(q => q.status === 'pending').length;
  const done = wholeDaySince(p, pet.today.day) ? P.hatchQuests : Math.min(P.hatchQuests, Math.max(0, questsDone(p) - pet.eggFrom) + waiting);
  return { done, need: P.hatchQuests, ready: done >= P.hatchQuests };
}

/** Was there a day, from `day` on, with nothing left to do? (Today, or one the history remembers.) */
export function wholeDaySince(p: Profile, day: DayKey): boolean {
  if (p.day.day >= day && dayStatusOf(p, p.day.day).complete) return true;
  return Object.entries(p.history).some(([d, s]) => {
    const total = s.lifeTotal + s.studyTotal;
    return d >= day && (s.complete || (total > 0 && s.lifeDone + s.studyDone >= total));
  });
}

// ───────────────────────────── today, food, outfit, gift ─────────────────────────────

export type PetToday = PetState['today'];

export const freshToday = (day: DayKey): PetToday => ({ day, feed: 0, bath: 0, play: 0, pat: 0, gift: false });

/** Today's care counts (zero when the stored ones are of another game day). */
export function todayOf(pet: PetState, day: DayKey): PetToday {
  return pet.today && pet.today.day === day ? { ...pet.today } : freshToday(day);
}

export interface PetTodayLeft { feedLeft: number; bathLeft: number; playLeft: number; patLeft: number }

export function todayLeft(pet: PetState, day: DayKey): PetTodayLeft {
  const t = todayOf(pet, day);
  const d = P.bond.perDay;
  return {
    feedLeft: Math.max(0, d.feed - t.feed), bathLeft: Math.max(0, d.bath - t.bath),
    playLeft: Math.max(0, d.play - t.play), patLeft: Math.max(0, d.pat - t.pat),
  };
}

/** The find tag a species loves. */
export const favouriteOf = (species: PetSpeciesId): string | null => P.favourite[species] ?? null;

/** Whether `item` is food for this species (any find tagged `CONFIG.pet.food`, or its favourite tag); null when it is not. */
export function petFood(data: Catalogs, species: PetSpeciesId, item: ItemId): { love: boolean } | null {
  const def = Object.prototype.hasOwnProperty.call(data.items, item) ? data.items[item] : undefined;
  const tag = def?.kind === 'find' ? def.find?.tag : undefined;
  if (!tag) return null;
  const love = tag === favouriteOf(species);
  return love || P.food.includes(tag) ? { love } : null;
}

export interface PetFoodEntry { item: ItemId; count: number; love: boolean }

/** Foods in the Mochila this pet can eat: favourites first, then by how many there are (then by id). */
export function petFoods(p: Profile, data: Catalogs): PetFoodEntry[] {
  const pet = p.pet;
  if (!pet || !isPetSpecies(pet.species)) return [];
  const out: PetFoodEntry[] = [];
  for (const item of Object.keys(p.inventory)) {
    const count = owned(p, item);
    if (count <= 0) continue;
    const f = petFood(data, pet.species, item);
    if (f) out.push({ item, count, love: f.love });
  }
  return out.sort((a, b) => Number(b.love) - Number(a.love) || b.count - a.count || (a.item < b.item ? -1 : a.item > b.item ? 1 : 0));
}

/** An outfit piece of `slot` (a pet slot) that exists in the catalog. */
function fitsSlot(data: Catalogs, item: ItemId, slot: OutfitSlot): boolean {
  const def = Object.prototype.hasOwnProperty.call(data.items, item) ? data.items[item] : undefined;
  return !!def && def.kind === 'outfit' && def.outfit?.slot === slot;
}

/** What the pet wears now: only pet slots, only pieces of that slot the player still owns. */
export function petOutfit(p: Profile, data: Catalogs): EquippedOutfit {
  const out: EquippedOutfit = {};
  const worn = p.pet?.outfit;
  if (!worn) return out;
  for (const slot of PET_SLOTS) {
    const id = worn[slot];
    if (typeof id === 'string' && owned(p, id) > 0 && fitsSlot(data, id, slot)) out[slot] = id;
  }
  return out;
}

export type PetGiftState = 'locked' | 'ready' | 'taken';

export function giftState(pet: PetState, day: DayKey): PetGiftState {
  if (pet.stage !== 'pet' || bondLevel(pet.bond) < P.gift.level) return 'locked';
  return todayOf(pet, day).gift ? 'taken' : 'ready';
}

/**
 * Today's gift of a player's pet: drawn from a seed of (player, day), so it is the same however
 * often it is looked at. Half of the time Perlas, else a common find with one of the gift tags from
 * an island the player has opened (Perlas when there is none).
 */
export function petGiftReward(p: Profile, data: Catalogs, day: DayKey): Reward {
  const g = P.gift;
  const rng = createRng(seedFrom('pet-gift', p.id, day));
  const pearls = (): Reward => ({ pearls: rng.int(g.pearls[0], g.pearls[1]) });
  if (rng.chance(g.pearlsChance)) return pearls();
  const opened = new Set(p.islands.unlocked);
  const pool = Object.keys(data.items).sort().filter(id => {
    const d = data.items[id];
    return d?.kind === 'find' && !!d.find && d.rarity === g.rarity && g.tags.includes(d.find.tag) && d.find.islands.some(i => opened.has(i));
  });
  return pool.length ? { items: [{ item: rng.pick(pool), qty: 1 }] } : pearls();
}

// ───────────────────────────── operations ─────────────────────────────

/** The player and their hatched pet, or the refusal. */
function hatched(save: SaveFile, pid: ProfileId): Result<{ p: Profile; pet: PetState }> {
  const p = getProfile(save, pid);
  if (!p) return fail('not_found');
  // a pet of a species this version does not know (a newer version's) is kept and left alone
  if (!p.pet || !isPetSpecies(p.pet.species)) return fail('no_pet');
  if (p.pet.stage !== 'pet') return fail('egg');
  return ok({ p, pet: p.pet });
}

export interface PetChooseResult { species: PetSpeciesId; variant: number; egg: EggProgress }

/** Choose an egg (only when the player has no pet; the choice is for keeps). */
export function choosePet(save: SaveFile, ctx: Ctx, pid: ProfileId, species: PetSpeciesId): Result<PetChooseResult> {
  const p = getProfile(save, pid);
  if (!p) return fail('not_found');
  if (!isPetSpecies(species)) return fail('invalid');
  if (p.pet) return fail('has_pet');
  const variant = ctx.rng.int(0, P.variants - 1);
  p.pet = {
    species, variant, name: '', stage: 'egg', eggFrom: questsDone(p),
    needs: { food: P.bornNeeds, clean: P.bornNeeds, fun: P.bornNeeds }, at: ctx.now,
    bond: 0, outfit: {}, today: freshToday(ctx.day),
  };
  return ok({ species, variant, egg: eggProgress(p)! });
}

export interface PetHatchResult { species: PetSpeciesId; variant: number; needs: Record<PetNeed, number> }

/** Open the egg (only when enough quests were done since it was chosen). Needs start at `bornNeeds`. */
export function hatchPet(save: SaveFile, ctx: Ctx, pid: ProfileId): Result<PetHatchResult> {
  const p = getProfile(save, pid);
  if (!p) return fail('not_found');
  const pet = p.pet;
  if (!pet || !isPetSpecies(pet.species)) return fail('no_pet');
  if (pet.stage !== 'egg') return fail('already_done');
  if (!eggProgress(p)?.ready) return fail('not_ready');
  pet.stage = 'pet';
  pet.born = ctx.day;
  pet.needs = { food: P.bornNeeds, clean: P.bornNeeds, fun: P.bornNeeds };
  pet.at = ctx.now;
  pet.today = freshToday(ctx.day);
  return ok({ species: pet.species, variant: pet.variant, needs: wholeNeeds(pet.needs) });
}

/** Name (or rename) the pet: cleaned like a player's name, at most `CONFIG.pet.nameMax` characters. */
export function namePet(save: SaveFile, _ctx: Ctx, pid: ProfileId, name: string): Result<{ name: string }> {
  const r = hatched(save, pid);
  if (!r.ok) return r;
  const n = cleanText(name, P.nameMax);
  if (!n) return fail('invalid');
  r.value.pet.name = n;
  return ok({ name: n });
}

export interface PetCareResult {
  /** Needs right after the care, whole numbers. */
  needs: Record<PetNeed, number>;
  /** Cariño this care gave (0 past today's limit) and the total now. */
  bondGain: number;
  bond: number;
  /** A favourite food: "¡le encanta!". */
  love?: boolean;
  levelUp: PetLevelUp | null;
}

type CareKind = 'feed' | 'bath' | 'play' | 'pat';

/** Write the needs as they are now plus the care, count it today, add Cariño, pay levels. */
function care(save: SaveFile, ctx: Ctx, p: Profile, pet: PetState, kind: CareKind, needs: Record<PetNeed, number>, points: number): PetCareResult {
  pet.needs = { food: tidy(needs.food), clean: tidy(needs.clean), fun: tidy(needs.fun) };
  pet.at = ctx.now;
  const today = todayOf(pet, ctx.day);
  const gain = today[kind] < P.bond.perDay[kind] ? points : 0;
  today[kind] += 1;
  pet.today = today;
  const before = bondLevel(pet.bond);
  pet.bond = Math.max(0, Math.floor(pet.bond)) + gain;
  const levelUp = payPetLevels(save, ctx, p, before, bondLevel(pet.bond));
  return { needs: wholeNeeds(pet.needs), bondGain: gain, bond: pet.bond, levelUp };
}

/**
 * Feed: `item` null = Croquetas (free, always there); otherwise a food from the Mochila, which is
 * used up. `not_hungry` while Pancita is at `fullAt` or more; `not_food` for something this pet does not
 * eat; `not_owned` when the Mochila has none.
 */
export function feedPet(save: SaveFile, ctx: Ctx, pid: ProfileId, item: ItemId | null): Result<PetCareResult & { item: ItemId | null }> {
  const r = hatched(save, pid);
  if (!r.ok) return r;
  const { p, pet } = r.value;
  if (item !== null && typeof item !== 'string') return fail('invalid');
  const needs = needsAt(pet, ctx.now);
  if (needs.food >= P.fullAt) return fail('not_hungry');
  let love = false;
  if (item !== null) {
    const f = petFood(ctx.data, pet.species, item);
    if (!f) return fail('not_food');
    if (owned(p, item) <= 0) return fail('not_owned');
    love = f.love;
  }
  // every check before the first write: a failed action leaves the save as it was
  if (item !== null) removeItem(p, item, 1);
  needs.food = clampNeed(needs.food + (item === null ? P.feed.croquetas : love ? P.feed.favourite : P.feed.food));
  const res = care(save, ctx, p, pet, 'feed', needs, love ? P.bond.favourite : P.bond.feed);
  return ok({ ...res, ...(love ? { love: true } : {}), item });
}

/** Bath: Limpieza back to full. `clean` while it is at `cleanAt` or more. */
export function bathePet(save: SaveFile, ctx: Ctx, pid: ProfileId): Result<PetCareResult> {
  const r = hatched(save, pid);
  if (!r.ok) return r;
  const { p, pet } = r.value;
  const needs = needsAt(pet, ctx.now);
  if (needs.clean >= P.cleanAt) return fail('clean');
  needs.clean = P.full;
  return ok(care(save, ctx, p, pet, 'bath', needs, P.bond.bath));
}

/** A game of ball: +`play` Alegría. `played` while Alegría is at `playedAt` or more. */
export function playPet(save: SaveFile, ctx: Ctx, pid: ProfileId): Result<PetCareResult> {
  const r = hatched(save, pid);
  if (!r.ok) return r;
  const { p, pet } = r.value;
  const needs = needsAt(pet, ctx.now);
  if (needs.fun >= P.playedAt) return fail('played');
  needs.fun = clampNeed(needs.fun + P.play);
  return ok(care(save, ctx, p, pet, 'play', needs, P.bond.play));
}

/** A caress: +`pat` Alegría, at any time. */
export function patPet(save: SaveFile, ctx: Ctx, pid: ProfileId): Result<PetCareResult> {
  const r = hatched(save, pid);
  if (!r.ok) return r;
  const { p, pet } = r.value;
  const needs = needsAt(pet, ctx.now);
  needs.fun = clampNeed(needs.fun + P.pat);
  return ok(care(save, ctx, p, pet, 'pat', needs, P.bond.pat));
}

/**
 * Put `item` on the pet in `slot` (a pet slot; the item an outfit piece of that slot the player
 * owns; wearing does not use it up), or take off what is there with null.
 */
export function dressPet(save: SaveFile, ctx: Ctx, pid: ProfileId, slot: OutfitSlot, item: ItemId | null): Result<{ outfit: EquippedOutfit }> {
  const r = hatched(save, pid);
  if (!r.ok) return r;
  const { p, pet } = r.value;
  if (!isPetSlot(slot)) return fail('bad_slot');
  if (item === null) {
    delete pet.outfit[slot];
  } else {
    if (typeof item !== 'string' || !fitsSlot(ctx.data, item, slot)) return fail('bad_slot');
    if (owned(p, item) <= 0) return fail('not_owned');
    pet.outfit[slot] = item;
  }
  return ok({ outfit: petOutfit(p, ctx.data) });
}

/** The daily gift (from Cariño level `gift.level`, once per game day): Perlas or a common find. */
export function petDailyGift(save: SaveFile, ctx: Ctx, pid: ProfileId): Result<{ reward: Reward }> {
  const r = hatched(save, pid);
  if (!r.ok) return r;
  const { p, pet } = r.value;
  const state = giftState(pet, ctx.day);
  if (state === 'locked') return fail('locked');
  if (state === 'taken') return fail('taken');
  const reward = petGiftReward(p, ctx.data, ctx.day);
  const today = todayOf(pet, ctx.day);
  today.gift = true;
  pet.today = today;
  const paid = grantReward(save, ctx, p.id, reward, 'other', `Regalo de ${pet.name || 'tu mascota'}`);
  return ok({ reward: paid.ok ? paid.value : reward });
}
