/**
 * Secretos (docs/GAME_DESIGN.md "Secretos"): hidden surprises on the islands and twelve rubber ducks.
 *
 *  - The world decides that a secret happened; the rules only count it. The first time it pays once
 *    (`CONFIG.secrets.reward`) and may bring a box or a prize; after that it is free fun for ever.
 *  - Nothing on the screen speaks of secrets until the player has found one (`secretBook().open`).
 *  - Nothing here depends on luck or on a date: a wish at the fountain goes down a fixed list.
 *
 * No save field of its own. `Profile.stats` (a missing number is 0; an older version ignores them):
 *   'sec:<id>'  times that secret was seen        'duck:<id>'  1 = that duck swims in the pond
 *   'sec:boots' boots given to Don Pulpo          'sec:wishes' pearls thrown into the fountain
 *   'sec:big'   1 = the Pato Enorme has arrived
 */
import { CONFIG } from './config';
import { fail, ok, type Ctx, type Result } from './ctx';
import type { Catalogs, DuckDef, SecretDef, WishDef } from '../data/schema';
import type { ItemId, Profile, ProfileId, Reward, SaveFile } from './types';
import { bumpStat, getProfile, itemDef, owned, removeItem, spendPearls } from './common';
import { grantReward } from './economy';
import { recordFind } from './world';

export const secretKey = (id: string): string => `sec:${id}`;
export const duckKey = (id: string): string => `duck:${id}`;
const BOOTS = 'sec:boots', WISHES = 'sec:wishes', BIG = 'sec:big';
/** Counters that share the 'sec:' prefix: no secret may take these ids (checked by a test). */
export const RESERVED_IDS: readonly string[] = ['boots', 'wishes', 'big'];

const count = (p: Profile, key: string): number => Math.max(0, Math.floor(Number(p.stats[key]) || 0));
const secretsOf = (data: Catalogs): SecretDef[] => data.secrets?.secrets ?? [];
const ducksOf = (data: Catalogs): DuckDef[] => data.secrets?.ducks ?? [];

export const secretSeen = (p: Profile, id: string): number => count(p, secretKey(id));
export const duckFound = (p: Profile, id: string): boolean => count(p, duckKey(id)) > 0;
export const secretsFound = (p: Profile, data: Catalogs): number => secretsOf(data).filter(s => secretSeen(p, s.id) > 0).length;
export const ducksFound = (p: Profile, data: Catalogs): DuckDef[] => ducksOf(data).filter(d => duckFound(p, d.id));
export const allDucks = (p: Profile, data: Catalogs): boolean => ducksOf(data).length > 0 && ducksFound(p, data).length === ducksOf(data).length;
export const bootsGiven = (p: Profile): number => Math.min(CONFIG.secrets.boots, count(p, BOOTS));

export interface SecretResult {
  id: string;
  /** Found just now (it paid). */
  first: boolean;
  found: number;
  total: number;
  /** What came with it: the pay, a box, the secret's own gift, the prize for all of them. */
  reward: Reward;
}

/** A secret was seen to its end. The first time it pays and may complete a count. */
export function seeSecret(save: SaveFile, ctx: Ctx, pid: ProfileId, id: string): Result<SecretResult> {
  const p = getProfile(save, pid);
  const def = secretsOf(ctx.data).find(s => s.id === id);
  if (!p || !def) return fail('not_found');
  const total = secretsOf(ctx.data).length;
  const first = secretSeen(p, id) === 0;
  bumpStat(p, secretKey(id));
  const found = secretsFound(p, ctx.data);
  if (!first) return ok({ id, first, found, total, reward: {} });
  const reward: Reward = { ...CONFIG.secrets.reward };
  const box = CONFIG.secrets.boxes.find(b => b.found === found);
  if (box) reward.boxes = [box.box];
  const items = [def.gift, found === total ? ctx.data.secrets!.prizes.secrets : undefined].filter((i): i is ItemId => !!i && !!itemDef(ctx, i) && owned(p, i) <= 0);
  if (items.length) reward.items = items.map(item => ({ item, qty: 1 }));
  const r = grantReward(save, ctx, p.id, reward, 'other', def.title);
  return r.ok ? ok({ id, first, found, total, reward: r.value }) : r;
}

export interface DuckResult {
  id: string;
  first: boolean;
  found: number;
  total: number;
  /** The hat, with the last one. */
  prize: ItemId | null;
}

/** A duck was found: from now on it swims in the pond. The last one brings the hat (and the Pato Enorme). */
export function findDuck(save: SaveFile, ctx: Ctx, pid: ProfileId, id: string): Result<DuckResult> {
  const p = getProfile(save, pid);
  const ducks = ducksOf(ctx.data);
  if (!p || !ducks.some(d => d.id === id)) return fail('not_found');
  const first = !duckFound(p, id);
  if (first) p.stats[duckKey(id)] = 1;
  const found = ducksFound(p, ctx.data).length;
  let prize: ItemId | null = null;
  if (first && found === ducks.length) {
    const hat = ctx.data.secrets!.prizes.ducks;
    if (itemDef(ctx, hat) && owned(p, hat) <= 0) {
      prize = hat;
      grantReward(save, ctx, p.id, { items: [{ item: hat, qty: 1 }] }, 'other', 'Patitos');
    }
  }
  return ok({ id, first, found, total: ducks.length, prize });
}

/** The player watched the Pato Enorme arrive: from now on it is simply there. */
export function seeBigDuck(save: SaveFile, ctx: Ctx, pid: ProfileId): Result<null> {
  const p = getProfile(save, pid);
  if (!p) return fail('not_found');
  if (!allDucks(p, ctx.data)) return fail('not_allowed');
  p.stats[BIG] = 1;
  return ok(null);
}

/** One old boot out of the Mochila for Don Pulpo. With the last one his secret is found when he has danced (`seeSecret`). */
export function giveBoot(save: SaveFile, ctx: Ctx, pid: ProfileId): Result<{ boots: number; of: number }> {
  const p = getProfile(save, pid);
  const boot = ctx.data.secrets?.boots.item;
  if (!p || !boot) return fail('not_found');
  if (bootsGiven(p) >= CONFIG.secrets.boots) return fail('already_done');
  if (!removeItem(p, boot)) return fail('not_owned');
  bumpStat(p, BOOTS);
  return ok({ boots: bootsGiven(p), of: CONFIG.secrets.boots });
}

export interface WishResult { wish: WishDef }

/** A pearl into the fountain: the next answer of the list, in turn. */
export function throwPearl(save: SaveFile, ctx: Ctx, pid: ProfileId): Result<WishResult> {
  const p = getProfile(save, pid);
  const list = ctx.data.secrets?.wishes ?? [];
  if (!p || !list.length) return fail('not_found');
  if (!spendPearls(p, CONFIG.secrets.wishPearls)) return fail('not_enough_pearls');
  const wish = list[count(p, WISHES) % list.length]!;
  bumpStat(p, WISHES);
  if (wish.back) p.wallet.pearls += CONFIG.secrets.wishPearls; // the very same pearl: not a reward
  if (wish.item && itemDef(ctx, wish.item)) {
    grantReward(save, ctx, p.id, { items: [{ item: wish.item, qty: 1 }] }, 'find', itemDef(ctx, wish.item)!.name, { silent: true });
    recordFind(save, ctx, p, wish.item);
  }
  return ok({ wish: { ...wish } });
}

// ───────────── what the notebook and the world show ─────────────

export interface SecretPage {
  id: string;
  title: string;
  line: string;
}
export interface SecretRiddle {
  id: string;
  riddle: string;
  /** Only for the long one: boots given so far, of how many. */
  boots?: { n: number; of: number };
}
export interface DuckPage {
  id: string;
  name: string;
  costume: string;
  found: boolean;
  /** The clue (null while its island is closed). */
  riddle: string | null;
}
export interface SecretBook {
  /** False until something was found: then nothing may speak of secrets. */
  open: boolean;
  found: SecretPage[];
  next: SecretRiddle[];
  /** Secrets that are neither found nor among the riddles: "???". */
  hidden: number;
  total: number;
  ducks: DuckPage[];
  ducksFound: number;
  boots: number;
  /** All the ducks are home; and has their giant friend been seen arriving? */
  bigDuck: 'none' | 'new' | 'here';
}

const openFor = (p: Profile, island: string | undefined): boolean => !island || p.islands.unlocked.includes(island);

/** The riddles a player can be told now: not found, on an open island, in the catalogue's order. */
export function riddlesOpen(p: Profile, data: Catalogs): SecretDef[] {
  return secretsOf(data).filter(s => secretSeen(p, s.id) === 0 && openFor(p, s.island));
}

export function secretBookOf(p: Profile, data: Catalogs): SecretBook {
  const all = secretsOf(data);
  const found = all.filter(s => secretSeen(p, s.id) > 0);
  const boots = bootsGiven(p), long = data.secrets?.boots.secret;
  const next = riddlesOpen(p, data).slice(0, CONFIG.secrets.riddles);
  // a pile of boots already begun is always in sight
  if (boots > 0 && !next.some(s => s.id === long)) {
    const s = riddlesOpen(p, data).find(x => x.id === long);
    if (s) next[Math.min(next.length, CONFIG.secrets.riddles - 1)] = s;
  }
  const ducks = ducksOf(data).map(d => {
    const got = duckFound(p, d.id);
    return { id: d.id, name: d.name, costume: d.costume, found: got, riddle: got || openFor(p, d.island) ? d.riddle : null };
  });
  const n = ducks.filter(d => d.found).length;
  return {
    open: found.length > 0 || n > 0,
    found: found.map(s => ({ id: s.id, title: s.title, line: s.line })),
    next: next.map(s => ({ id: s.id, riddle: s.riddle, ...(s.id === long && boots > 0 ? { boots: { n: boots, of: CONFIG.secrets.boots } } : {}) })),
    hidden: Math.max(0, all.length - found.length - next.length),
    total: all.length,
    ducks, ducksFound: n, boots,
    bigDuck: !allDucks(p, data) ? 'none' : count(p, BIG) > 0 ? 'here' : 'new',
  };
}

/**
 * What the giant shell whispers next: the riddle of a secret (then of a duck) this player has not found,
 * a different one each time, going round. null = there is nothing left to tell.
 */
export function whisperOf(p: Profile, data: Catalogs): string | null {
  const list = [
    ...riddlesOpen(p, data).filter(s => s.id !== 'concha').map(s => s.riddle),
    ...ducksOf(data).filter(d => !duckFound(p, d.id) && openFor(p, d.island)).map(d => d.riddle),
  ];
  return list.length ? list[secretSeen(p, 'concha') % list.length]! : null;
}
