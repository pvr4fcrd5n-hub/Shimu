/**
 * Mi mascota: the rules of src/core/pet.ts (needs over real time, mood, Cariño levels and their
 * rewards, care with its daily limits, food, accessories, the daily gift, the egg and its quest
 * counter), the `pet` selector, and the saved field `Profile.pet` (load repairs, migration, cloud
 * text round trip).
 */
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/core/config';
import {
  asksFor, bathePet, bondLevel, bondProgress, choosePet, dressPet, feedPet, hatchPet, moodOf, namePet, needsAt, patPet,
  payPetLevels, petDailyGift, petGiftReward, playPet,
} from '../../src/core/pet';
import { addTask } from '../../src/core/family';
import { approveQuest, claimDayComplete, completeLifeQuest, ensureDay, finishStudy, islandEvent, QUESTS_DONE_STAT } from '../../src/core/quests';
import { badges, pet as petView, type SelectorEnv } from '../../src/core/selectors';
import { migrate } from '../../src/core/save/migrations';
import { loadSave, writeSave } from '../../src/core/save/persist';
import { packPlayer, unpackPlayer } from '../../src/core/cloud';
import { createNullLearning } from '../../src/core/learning';
import type { LearningApi } from '../../src/core/learning/api';
import {
  SAVE_VERSION, type IslandQuest, type LifeQuest, type PetSpeciesId, type PetState, type Profile, type SaveFile, type SessionResult,
} from '../../src/core/types';
import { MemoryStorage } from '../integration/helpers';
import { createHarness, localMs, prof, type Harness } from './fixtures';

const P = CONFIG.pet;
const HOUR = 3_600_000;
const T0 = localMs(2027, 3, 1, 10);

const harness = (profiles = 2): Harness => createHarness({ profiles, now: T0 });
const env = (h: Harness, now = h.now): SelectorEnv => ({ data: h.data, day: h.ctx().day, now });
const snapshot = (h: Harness) => JSON.stringify(h.save);
const petOf = (h: Harness, i = 0): PetState => prof(h, i).pet!;
const ok = <T>(r: { ok: true; value: T } | { ok: false; error: string }): T => {
  if (!r.ok) throw new Error(`expected ok, got ${r.error}`);
  return r.value;
};

/** Give the player `n` more completed quests (the counter the egg reads). */
function addDone(h: Harness, n: number, i = 0): void {
  h.run(s => { const p = s.profiles[h.pid(i)]; p.stats[QUESTS_DONE_STAT] = (p.stats[QUESTS_DONE_STAT] ?? 0) + n; });
}

/** Choose an egg and hatch it. */
function hatchOne(h: Harness, species: PetSpeciesId = 'pollito', i = 0): void {
  ok(h.run((s, ctx) => choosePet(s, ctx, h.pid(i), species)));
  addDone(h, P.hatchQuests, i);
  ok(h.run((s, ctx) => hatchPet(s, ctx, h.pid(i))));
}

/** Overwrite fields of the pet (setup for a test). */
function setPet(h: Harness, patch: Partial<PetState>, i = 0): void {
  h.run(s => { Object.assign(s.profiles[h.pid(i)].pet!, patch); });
}

function give(h: Harness, item: string, qty = 1, i = 0): void {
  h.run(s => { const p = s.profiles[h.pid(i)]; p.inventory[item] = (p.inventory[item] ?? 0) + qty; });
}

const feed = (h: Harness, item: string | null, i = 0) => h.run((s, ctx) => feedPet(s, ctx, h.pid(i), item));
const bathe = (h: Harness, i = 0) => h.run((s, ctx) => bathePet(s, ctx, h.pid(i)));
const play = (h: Harness, i = 0) => h.run((s, ctx) => playPet(s, ctx, h.pid(i)));
const pat = (h: Harness, i = 0) => h.run((s, ctx) => patPet(s, ctx, h.pid(i)));
const gift = (h: Harness, i = 0) => h.run((s, ctx) => petDailyGift(s, ctx, h.pid(i)));
const petBoxes = (h: Harness, i = 0) => prof(h, i).boxes.filter(b => b.source.startsWith('pet'));

// ───────────────────────────── needs and mood ─────────────────────────────

describe('needs over real time', () => {
  it('go down in a straight line: empty after 40 / 72 / 48 hours, never below 0', () => {
    const at = 1_000_000;
    const full = { needs: { food: 100, clean: 100, fun: 100 }, at };
    expect(needsAt(full, at)).toEqual({ food: 100, clean: 100, fun: 100 });
    const n = needsAt(full, at + 20 * HOUR);
    expect(n.food).toBeCloseTo(50, 9);
    expect(n.clean).toBeCloseTo(100 - (20 / 72) * 100, 9);
    expect(n.fun).toBeCloseTo(100 - (20 / 48) * 100, 9);
    expect(needsAt(full, at + 40 * HOUR).food).toBeCloseTo(0, 9);
    expect(needsAt(full, at + 1000 * HOUR)).toEqual({ food: 0, clean: 0, fun: 0 });
    // from a lower start: the same slope
    expect(needsAt({ needs: { food: 70, clean: 70, fun: 70 }, at }, at + 4 * HOUR).food).toBeCloseTo(60, 9);
  });

  it('a clock that went backwards, and damaged numbers, are clamped', () => {
    expect(needsAt({ needs: { food: 80, clean: 50, fun: 20 }, at: 5000 }, 1000)).toEqual({ food: 80, clean: 50, fun: 20 });
    expect(needsAt({ needs: { food: 180, clean: -4, fun: Number.NaN }, at: 0 }, 0)).toEqual({ food: 100, clean: 0, fun: 0 });
  });

  it('mood by the lowest need, and it asks for the lowest one under 30', () => {
    expect(moodOf({ food: 60, clean: 90, fun: 100 })).toBe('happy');
    expect(moodOf({ food: 59.9, clean: 90, fun: 100 })).toBe('ok');
    expect(moodOf({ food: 30, clean: 90, fun: 100 })).toBe('ok');
    expect(moodOf({ food: 29, clean: 90, fun: 100 })).toBe('low');
    expect(asksFor({ food: 30, clean: 90, fun: 100 })).toBeNull();
    expect(asksFor({ food: 29, clean: 10, fun: 100 })).toBe('clean');
    expect(asksFor({ food: 5, clean: 5, fun: 5 })).toBe('food');
  });
});

// ───────────────────────────── Cariño ─────────────────────────────

describe('Cariño levels', () => {
  it('levels start at 0, 20, 50, 90, 140, 200, 270, 350, 440, 540', () => {
    expect(P.levels).toEqual([0, 20, 50, 90, 140, 200, 270, 350, 440, 540]);
    P.levels.forEach((start, i) => {
      expect(bondLevel(start)).toBe(i + 1);
      if (start > 0) expect(bondLevel(start - 1)).toBe(i);
    });
    expect(bondLevel(99999)).toBe(10);
    expect(bondProgress(65)).toEqual({ points: 65, level: 3, max: false, into: 15, span: 40 });
    expect(bondProgress(600)).toEqual({ points: 600, level: 10, max: true, into: 60, span: 0 });
  });

  it('each level pays its box once: small, except 5 and 8 (medium) and 10 (big); tricks at 2 and 5', () => {
    const h = harness();
    hatchOne(h);
    const paid: { level: number; boxes: string[] }[] = [];
    for (let level = 2; level <= 10; level++) {
      setPet(h, { bond: P.levels[level - 1] - 1, today: { day: h.ctx().day, feed: 0, bath: 0, play: 0, pat: 0, gift: false } });
      const r = ok(pat(h));
      expect(r.bondGain).toBe(1);
      expect(r.levelUp).not.toBeNull();
      expect(r.levelUp!.level).toBe(level);
      expect(r.levelUp!.from).toBe(level - 1);
      paid.push({ level, boxes: r.levelUp!.reward.boxes ?? [] });
      if (level === 2) expect(r.levelUp!.trick).toBe('spin');
      else if (level === 5) expect(r.levelUp!.trick).toBe('dance');
      else expect(r.levelUp!.trick).toBeUndefined();
      expect(!!r.levelUp!.giftOpened).toBe(level === 3);
      // the next caress inside the level pays nothing more
      const again = ok(pat(h));
      expect(again.levelUp).toBeNull();
    }
    expect(paid.map(p => p.boxes.join())).toEqual(['small', 'small', 'small', 'medium', 'small', 'small', 'medium', 'small', 'big']);
    expect(petBoxes(h).map(b => b.tier)).toEqual(['small', 'small', 'small', 'medium', 'small', 'small', 'medium', 'small', 'big']);
    // at the top nothing more is ever paid
    setPet(h, { today: { day: h.ctx().day, feed: 0, bath: 0, play: 0, pat: 0, gift: false } });
    expect(ok(pat(h)).levelUp).toBeNull();
    expect(petBoxes(h)).toHaveLength(9);
  });

  it('two levels crossed at once pay both (boxes, both tricks, the gift)', () => {
    const h = harness();
    hatchOne(h);
    const r = h.run((s, ctx) => payPetLevels(s, ctx, s.profiles[h.pid()], 1, 5));
    expect(r).not.toBeNull();
    expect(r!.level).toBe(5);
    expect(r!.from).toBe(1);
    expect(r!.reward.boxes).toEqual(['small', 'small', 'small', 'medium']);
    expect(r!.tricks).toEqual(['spin', 'dance']);
    expect(r!.trick).toBe('dance');
    expect(r!.giftOpened).toBe(true);
    expect(petBoxes(h).map(b => b.tier)).toEqual(['small', 'small', 'small', 'medium']);
    expect(h.run((s, ctx) => payPetLevels(s, ctx, s.profiles[h.pid()], 5, 5))).toBeNull();
  });
});

// ───────────────────────────── care ─────────────────────────────

describe('care and its daily limits', () => {
  it('Cariño per day: 2 meals x 4, 1 bath x 6, 1 game x 6, 4 caresses x 1; a new game day starts again', () => {
    const h = harness();
    hatchOne(h);
    const meal = () => { setPet(h, { needs: { ...petOf(h).needs, food: 10 }, at: h.now }); return ok(feed(h, null)); };
    expect(meal().bondGain).toBe(4);
    expect(meal().bondGain).toBe(4);
    expect(meal().bondGain).toBe(0);
    setPet(h, { needs: { ...petOf(h).needs, clean: 10 } });
    expect(ok(bathe(h)).bondGain).toBe(6);
    setPet(h, { needs: { ...petOf(h).needs, clean: 10 } });
    expect(ok(bathe(h)).bondGain).toBe(0);
    setPet(h, { needs: { ...petOf(h).needs, fun: 10 } });
    expect(ok(play(h)).bondGain).toBe(6);
    setPet(h, { needs: { ...petOf(h).needs, fun: 10 } });
    expect(ok(play(h)).bondGain).toBe(0);
    expect([1, 2, 3, 4, 5, 6].map(() => ok(pat(h)).bondGain)).toEqual([1, 1, 1, 1, 0, 0]);
    expect(petOf(h).bond).toBe(4 + 4 + 6 + 6 + 4);
    expect(petOf(h).today).toMatchObject({ day: h.ctx().day, feed: 3, bath: 2, play: 2, pat: 6 });
    expect(petView(h.save, env(h), h.pid()).today).toEqual({ feedLeft: 0, bathLeft: 0, playLeft: 0, patLeft: 0 });
    h.advanceDays(1);
    expect(petView(h.save, env(h), h.pid()).today).toEqual({ feedLeft: 2, bathLeft: 1, playLeft: 1, patLeft: 4 });
    expect(ok(pat(h)).bondGain).toBe(1);
    expect(petOf(h).today).toEqual({ day: h.ctx().day, feed: 0, bath: 0, play: 0, pat: 1, gift: false });
  });

  it('every care writes the needs as they are now, with at = now', () => {
    const h = harness();
    hatchOne(h);
    h.now += 10 * HOUR;
    const r = ok(pat(h));
    expect(petOf(h).at).toBe(h.now);
    expect(petOf(h).needs.food).toBeCloseTo(P.bornNeeds - (10 / 40) * 100, 2);
    expect(petOf(h).needs.fun).toBeCloseTo(P.bornNeeds - (10 / 48) * 100 + P.pat, 2);
    expect(r.needs).toEqual({ food: Math.round(petOf(h).needs.food), clean: Math.round(petOf(h).needs.clean), fun: Math.round(petOf(h).needs.fun) });
  });

  it('bath only when Limpieza is under 90 (back to 100); a game only under 95 (+45)', () => {
    const h = harness();
    hatchOne(h);
    setPet(h, { needs: { food: 50, clean: 90, fun: 95 }, at: h.now });
    const before = snapshot(h);
    expect(bathe(h)).toEqual({ ok: false, error: 'clean' });
    expect(play(h)).toEqual({ ok: false, error: 'played' });
    expect(snapshot(h)).toBe(before);
    setPet(h, { needs: { food: 50, clean: 89.5, fun: 94.5 } });
    expect(ok(bathe(h)).needs.clean).toBe(100);
    expect(ok(play(h)).needs.fun).toBe(100);
    setPet(h, { needs: { food: 50, clean: 50, fun: 20 } });
    expect(ok(play(h)).needs.fun).toBe(65);
  });

  it('a caress at any time: +3 Alegría, never above 100', () => {
    const h = harness();
    hatchOne(h);
    setPet(h, { needs: { food: 50, clean: 50, fun: 99 }, at: h.now });
    expect(ok(pat(h)).needs.fun).toBe(100);
    expect(ok(pat(h)).needs.fun).toBe(100);
    setPet(h, { needs: { food: 50, clean: 50, fun: 10 } });
    expect(ok(pat(h)).needs.fun).toBe(13);
  });

  it('care is refused without a pet, for an egg and for an unknown player, changing nothing', () => {
    const h = harness();
    const before = snapshot(h);
    for (const f of [() => feed(h, null), () => bathe(h), () => play(h), () => pat(h), () => gift(h)]) expect(f()).toEqual({ ok: false, error: 'no_pet' });
    expect(h.run((s, ctx) => patPet(s, ctx, 'p_nadie'))).toEqual({ ok: false, error: 'not_found' });
    ok(h.run((s, ctx) => choosePet(s, ctx, h.pid(), 'ranita')));
    const egg = snapshot(h);
    for (const f of [() => feed(h, null), () => bathe(h), () => play(h), () => pat(h), () => gift(h)]) expect(f()).toEqual({ ok: false, error: 'egg' });
    expect(h.run((s, ctx) => namePet(s, ctx, h.pid(), 'Lola'))).toEqual({ ok: false, error: 'egg' });
    expect(h.run((s, ctx) => dressPet(s, ctx, h.pid(), 'head', null))).toEqual({ ok: false, error: 'egg' });
    expect(snapshot(h)).toBe(egg);
    expect(before).not.toBe(egg);
  });
});

// ───────────────────────────── food ─────────────────────────────

describe('feeding', () => {
  it('Croquetas are free and always there (+25); food from the Mochila +40 and used up; a favourite +55 and love', () => {
    const h = harness();
    hatchOne(h, 'dragoncito'); // loves flor
    give(h, 'apple', 2);
    give(h, 'daisy', 1);
    setPet(h, { needs: { food: 0, clean: 50, fun: 50 }, at: h.now });
    const c = ok(feed(h, null));
    expect(c.needs.food).toBe(25);
    expect(c.love).toBeUndefined();
    expect(c.item).toBeNull();
    setPet(h, { needs: { food: 0, clean: 50, fun: 50 } });
    const a = ok(feed(h, 'apple'));
    expect(a.needs.food).toBe(40);
    expect(prof(h).inventory.apple).toBe(1);
    setPet(h, { needs: { food: 0, clean: 50, fun: 50 }, today: { day: h.ctx().day, feed: 0, bath: 0, play: 0, pat: 0, gift: false } });
    const d = ok(feed(h, 'daisy'));
    expect(d.needs.food).toBe(55);
    expect(d.love).toBe(true);
    expect(d.bondGain).toBe(6);
    expect(prof(h).inventory.daisy).toBeUndefined();
    expect(feed(h, 'daisy')).toEqual({ ok: false, error: 'not_owned' });
  });

  it('edible: finds tagged fruta or pez, and the species\u2019 favourite tag; anything else is not food', () => {
    const h = harness();
    hatchOne(h, 'pollito'); // loves fruta
    for (const id of ['daisy', 'bug_a', 'shell_a', 'gem', 'cupcake', 'st_cap', 'nope']) give(h, id);
    setPet(h, { needs: { food: 0, clean: 50, fun: 50 }, at: h.now });
    const before = snapshot(h);
    for (const id of ['daisy', 'bug_a', 'shell_a', 'gem', 'cupcake', 'st_cap', 'nope']) expect(feed(h, id), id).toEqual({ ok: false, error: 'not_food' });
    expect(snapshot(h)).toBe(before);
    give(h, 'apple');
    expect(ok(feed(h, 'apple')).love).toBe(true);
    // a ranita eats bichos (its favourite) and fruta, not flowers
    const r = harness();
    hatchOne(r, 'ranita');
    give(r, 'bug_a'); give(r, 'daisy'); give(r, 'carrot', 3);
    setPet(r, { needs: { food: 0, clean: 50, fun: 50 }, at: r.now });
    expect(feed(r, 'daisy')).toEqual({ ok: false, error: 'not_food' });
    expect(petView(r.save, env(r), r.pid()).foods).toEqual([
      { item: 'bug_a', count: 1, love: true }, { item: 'carrot', count: 3, love: false },
    ]);
    expect(petView(r.save, env(r), r.pid()).favourite).toBe('bicho');
    expect(ok(feed(r, 'bug_a')).love).toBe(true);
  });

  it('no meal while Pancita is 95 or more ("está llenito"), not even Croquetas', () => {
    const h = harness();
    hatchOne(h);
    give(h, 'apple');
    setPet(h, { needs: { food: 95, clean: 50, fun: 50 }, at: h.now });
    const before = snapshot(h);
    expect(feed(h, null)).toEqual({ ok: false, error: 'not_hungry' });
    expect(feed(h, 'apple')).toEqual({ ok: false, error: 'not_hungry' });
    expect(snapshot(h)).toBe(before);
    expect(petView(h.save, env(h), h.pid()).can.feed).toBe(false);
    // a little later Pancita went down: it can eat again, up to 100
    h.now += HOUR;
    expect(petView(h.save, env(h), h.pid()).can.feed).toBe(true);
    expect(ok(feed(h, 'apple')).needs.food).toBe(100);
  });
});

// ───────────────────────────── gift ─────────────────────────────

describe('daily gift', () => {
  it('opens at Cariño level 3, once per game day', () => {
    const h = harness();
    hatchOne(h);
    setPet(h, { bond: P.levels[1] });
    expect(gift(h)).toEqual({ ok: false, error: 'locked' });
    expect(petView(h.save, env(h), h.pid()).gift).toBe('locked');
    setPet(h, { bond: P.levels[2] });
    expect(petView(h.save, env(h), h.pid()).gift).toBe('ready');
    const pearls0 = prof(h).wallet.pearls;
    const inv0 = { ...prof(h).inventory };
    const r = ok(gift(h)).reward;
    if (r.pearls) {
      expect(r.pearls).toBeGreaterThanOrEqual(4);
      expect(r.pearls).toBeLessThanOrEqual(8);
      expect(prof(h).wallet.pearls).toBe(pearls0 + r.pearls);
    } else {
      expect(r.items).toHaveLength(1);
      const id = r.items![0].item;
      expect(prof(h).inventory[id]).toBe((inv0[id] ?? 0) + 1);
    }
    expect(gift(h)).toEqual({ ok: false, error: 'taken' });
    expect(petView(h.save, env(h), h.pid()).gift).toBe('taken');
    h.advanceDays(1);
    expect(petView(h.save, env(h), h.pid()).gift).toBe('ready');
    expect(gift(h).ok).toBe(true);
  });

  it('the same player and day give the same gift; over many days both kinds come, finds only common concha/flor/fruta from opened islands', () => {
    const a = harness();
    const b = harness();
    hatchOne(a); hatchOne(b);
    expect(a.pid()).toBe(b.pid());
    let pearls = 0, items = 0;
    const data = a.data;
    const p: Profile = prof(a);
    for (let d = 0; d < 80; d++) {
      const day = `2027-04-${String((d % 28) + 1).padStart(2, '0')}`;
      const r = petGiftReward(p, data, `${2027 + Math.floor(d / 28)}${day.slice(4)}`);
      expect(petGiftReward(prof(b), b.data, `${2027 + Math.floor(d / 28)}${day.slice(4)}`)).toEqual(r);
      if (r.pearls) { pearls++; expect(r.pearls).toBeGreaterThanOrEqual(4); expect(r.pearls).toBeLessThanOrEqual(8); }
      else {
        items++;
        const def = data.items[r.items![0].item]!;
        expect(def.rarity).toBe(1);
        expect(['concha', 'flor', 'fruta']).toContain(def.find!.tag);
        expect(def.find!.islands.some(i => p.islands.unlocked.includes(i))).toBe(true);
      }
    }
    expect(pearls).toBeGreaterThan(10);
    expect(items).toBeGreaterThan(10);
    // with no opened island holding such a find, the gift is Perlas
    const none = { ...p, islands: { ...p.islands, unlocked: ['nowhere'] } };
    for (let d = 1; d <= 20; d++) expect(petGiftReward(none, data, `2027-05-${String(d).padStart(2, '0')}`).pearls).toBeGreaterThan(0);
  });
});

// ───────────────────────────── accessories ─────────────────────────────

describe('dressing the pet', () => {
  it('only pet slots, only outfit pieces of that slot the player owns; null takes it off; wearing uses nothing up', () => {
    const h = harness();
    hatchOne(h);
    // st_cap: head (owned at start); o_r1_1: face; o_r1_3: body (not a pet slot)
    give(h, 'o_r1_1'); give(h, 'o_r1_3');
    const before = snapshot(h);
    expect(h.run((s, ctx) => dressPet(s, ctx, h.pid(), 'body', 'o_r1_3'))).toEqual({ ok: false, error: 'bad_slot' });
    expect(h.run((s, ctx) => dressPet(s, ctx, h.pid(), 'nose' as never, null))).toEqual({ ok: false, error: 'bad_slot' });
    expect(h.run((s, ctx) => dressPet(s, ctx, h.pid(), 'head', 'o_r1_1'))).toEqual({ ok: false, error: 'bad_slot' });
    expect(h.run((s, ctx) => dressPet(s, ctx, h.pid(), 'head', 'apple'))).toEqual({ ok: false, error: 'bad_slot' });
    expect(h.run((s, ctx) => dressPet(s, ctx, h.pid(), 'neck', 'tula_1'))).toEqual({ ok: false, error: 'not_owned' });
    expect(snapshot(h)).toBe(before);
    expect(ok(h.run((s, ctx) => dressPet(s, ctx, h.pid(), 'head', 'st_cap'))).outfit).toEqual({ head: 'st_cap' });
    expect(ok(h.run((s, ctx) => dressPet(s, ctx, h.pid(), 'face', 'o_r1_1'))).outfit).toEqual({ head: 'st_cap', face: 'o_r1_1' });
    expect(prof(h).inventory.st_cap).toBe(1);
    expect(prof(h).outfit.head).toBe('st_cap'); // the player wears the same cap
    expect(ok(h.run((s, ctx) => dressPet(s, ctx, h.pid(), 'head', null))).outfit).toEqual({ face: 'o_r1_1' });
  });

  it('an item the player no longer has does not show on the pet', () => {
    const h = harness();
    hatchOne(h);
    give(h, 'o_r1_1');
    ok(h.run((s, ctx) => dressPet(s, ctx, h.pid(), 'face', 'o_r1_1')));
    expect(petView(h.save, env(h), h.pid()).outfit).toEqual({ face: 'o_r1_1' });
    h.run(s => { delete s.profiles[h.pid()].inventory.o_r1_1; });
    expect(petView(h.save, env(h), h.pid()).outfit).toEqual({});
  });
});

// ───────────────────────────── name, egg, hatching ─────────────────────────────

describe('naming', () => {
  it('cleaned like a player\u2019s name, at most 12 characters; renaming works; empty is refused', () => {
    const h = harness();
    hatchOne(h);
    expect(ok(h.run((s, ctx) => namePet(s, ctx, h.pid(), '  Copo   de \u202Enieve  ')))).toEqual({ name: 'Copo de niev' });
    expect(petOf(h).name).toBe('Copo de niev');
    expect(ok(h.run((s, ctx) => namePet(s, ctx, h.pid(), 'Pipo')))).toEqual({ name: 'Pipo' });
    for (const bad of ['', '   ', '\u200B', 42 as never]) expect(h.run((s, ctx) => namePet(s, ctx, h.pid(), bad))).toEqual({ ok: false, error: 'invalid' });
    expect(petOf(h).name).toBe('Pipo');
  });
});

describe('the egg', () => {
  it('choose: a known species, only without a pet; a variant in range; counts from the quests done now', () => {
    const h = harness();
    addDone(h, 7);
    expect(h.run((s, ctx) => choosePet(s, ctx, h.pid(), 'gatito' as never))).toEqual({ ok: false, error: 'invalid' });
    const r = ok(h.run((s, ctx) => choosePet(s, ctx, h.pid(), 'pinguinito')));
    expect(r.egg).toEqual({ done: 0, need: 3, ready: false });
    expect(r.variant).toBeGreaterThanOrEqual(0);
    expect(r.variant).toBeLessThan(P.variants);
    expect(petOf(h)).toMatchObject({ species: 'pinguinito', variant: r.variant, stage: 'egg', eggFrom: 7, name: '', bond: 0, outfit: {} });
    expect(h.run((s, ctx) => choosePet(s, ctx, h.pid(), 'pollito'))).toEqual({ ok: false, error: 'has_pet' });
    // variants: every one comes up over many choices
    const seen = new Set<number>();
    for (let seed = 0; seed < 40; seed++) {
      const x = createHarness({ profiles: 1, now: T0, seed });
      seen.add(ok(x.run((s, ctx) => choosePet(s, ctx, x.pid(), 'pollito'))).variant);
    }
    expect([...seen].sort()).toEqual([0, 1, 2]);
  });

  it('hatches after 3 more quests of any kind (life, approved life, study, island); needs start at 70', () => {
    const base = createNullLearning();
    const learning: LearningApi = {
      ...base,
      planStudyTargets: (_p, _d, _r, count) => Array.from({ length: count }, (_, i) => ({
        subject: 'ingles', packId: 'pk', skills: [`pk/u/s${i}`], mode: 'review', questions: 8, title: `Repasa ${i}`, subtitle: '',
      })),
    };
    const h = createHarness({ profiles: 1, now: T0, learning });
    const quickTask = (title: string, needsApproval: boolean) =>
      ok(h.run((s, ctx) => addTask(s, ctx, { title, icon: 'star', category: 'hogar', effort: 1, schedule: { kind: 'daily' }, needsApproval })));
    quickTask('Barrer', false);
    quickTask('Tender', true);
    ok(h.run((s, ctx) => choosePet(s, ctx, h.pid(), 'pollito')));
    const egg = () => petView(h.save, env(h), h.pid()).egg;
    expect(egg()).toEqual({ done: 0, need: 3, ready: false });
    expect(h.run((s, ctx) => hatchPet(s, ctx, h.pid()))).toEqual({ ok: false, error: 'not_ready' });
    const life = () => prof(h).day.quests.filter((q): q is LifeQuest => q.kind === 'life');
    // a life quest done
    ok(h.run((s, ctx) => completeLifeQuest(s, ctx, h.pid(), life().find(q => q.title === 'Barrer')!.id)));
    expect(egg()!.done).toBe(1);
    // a life quest waiting for a parent counts at once, and only once
    const wait = life().find(q => q.title === 'Tender')!;
    ok(h.run((s, ctx) => completeLifeQuest(s, ctx, h.pid(), wait.id)));
    expect(egg()!.done).toBe(2);
    ok(h.run((s, ctx) => approveQuest(s, ctx, h.pid(), wait.id, true)));
    expect(egg()!.done).toBe(2);
    expect(petView(h.save, env(h), h.pid()).grow).toBeCloseTo(2 / 3, 9);
    // a study quest
    const study = prof(h).day.quests.find(q => q.kind === 'study')!;
    const result: SessionResult = { id: 's', packId: 'pk', skills: [], mode: 'learn', startedAt: 0, endedAt: 60000, total: 8, firstTry: 8, stars: 3, answers: [] };
    ok(h.run((s, ctx) => finishStudy(s, ctx, h.pid(), study.id, result)));
    expect(egg()).toEqual({ done: 3, need: 3, ready: true });
    // an island Aventura counts too (the egg view stops at 3)
    const p = prof(h);
    const q: IslandQuest = {
      id: `${p.day.day}:island:x`, day: p.day.day, kind: 'island', title: 'Conchas', icon: 'shell', status: 'open',
      reward: { pearls: 10 }, order: 9, template: 't_shells', island: 'shimu', goal: { type: 'collect', tag: 'concha', count: 1 }, progress: 0, target: 1,
    };
    h.run(s => { s.profiles[h.pid()].day.quests.push(q); });
    const n0 = prof(h).stats[QUESTS_DONE_STAT];
    expect(h.run((s, ctx) => islandEvent(s, ctx, h.pid(), { type: 'collect', tag: 'concha' }))).toEqual([q.id]);
    expect(prof(h).stats[QUESTS_DONE_STAT]).toBe(n0 + 1);
    expect(egg()).toEqual({ done: 3, need: 3, ready: true });
    // hatch
    h.now += 5 * HOUR;
    const r = ok(h.run((s, ctx) => hatchPet(s, ctx, h.pid())));
    expect(r.needs).toEqual({ food: 70, clean: 70, fun: 70 });
    expect(petOf(h)).toMatchObject({ stage: 'pet', born: h.ctx().day, at: h.now, needs: { food: 70, clean: 70, fun: 70 } });
    expect(h.run((s, ctx) => hatchPet(s, ctx, h.pid()))).toEqual({ ok: false, error: 'already_done' });
    expect(h.run((s, ctx) => hatchPet(s, ctx, 'p_nadie'))).toEqual({ ok: false, error: 'not_found' });
  });

  it('never waits for something the player cannot do: a whole day done opens it, that day or later', () => {
    const h = createHarness({ profiles: 1, now: T0 });
    const task = (title: string, needsApproval: boolean) =>
      ok(h.run((s, ctx) => addTask(s, ctx, { title, icon: 'star', category: 'hogar', effort: 1, schedule: { kind: 'daily' }, needsApproval })));
    task('Barrer', false); task('Tender', false); task('Leer', true);
    const egg = () => petView(h.save, env(h), h.pid()).egg;
    const finish = (title: string) => ok(h.run((s, ctx) => completeLifeQuest(s, ctx, h.pid(), prof(h).day.quests.find(q => q.title === title)!.id)));
    // the first one is done before the egg is chosen, so only two are left: 2 of 3 and nothing else to do
    finish('Barrer');
    ok(h.run((s, ctx) => choosePet(s, ctx, h.pid(), 'ranita')));
    expect(egg()).toEqual({ done: 0, need: 3, ready: false });
    finish('Tender');
    expect(egg()).toEqual({ done: 1, need: 3, ready: false });
    finish('Leer'); // (still waits for a grown-up's OK)
    expect(egg()).toEqual({ done: 3, need: 3, ready: true });
    // the next day, prize claimed or not, it is still ready
    ok(h.run((s, ctx) => claimDayComplete(s, ctx, h.pid())));
    h.now += 24 * HOUR;
    h.run((s, ctx) => ensureDay(s, ctx, h.pid()));
    expect(prof(h).day.quests.filter(q => q.status === 'open').length).toBeGreaterThan(0);
    expect(egg()).toEqual({ done: 3, need: 3, ready: true });
    ok(h.run((s, ctx) => hatchPet(s, ctx, h.pid())));
    expect(petOf(h).stage).toBe('pet');
  });

  it('a whole day finished before the egg was chosen does not open it', () => {
    const h = createHarness({ profiles: 1, now: T0 });
    ok(h.run((s, ctx) => addTask(s, ctx, { title: 'Barrer', icon: 'star', category: 'hogar', effort: 1, schedule: { kind: 'daily' }, needsApproval: false })));
    ok(h.run((s, ctx) => completeLifeQuest(s, ctx, h.pid(), prof(h).day.quests.find(q => q.title === 'Barrer')!.id)));
    ok(h.run((s, ctx) => claimDayComplete(s, ctx, h.pid())));
    h.now += 24 * HOUR;
    h.run((s, ctx) => ensureDay(s, ctx, h.pid()));
    ok(h.run((s, ctx) => choosePet(s, ctx, h.pid(), 'pollito')));
    expect(petView(h.save, env(h), h.pid()).egg).toEqual({ done: 0, need: 3, ready: false });
  });
});

// ───────────────────────────── selector ─────────────────────────────

describe('the pet selector', () => {
  it('none, egg and pet; works for another player\u2019s id and for an unknown one', () => {
    const h = harness();
    const none = petView(h.save, env(h), h.pid());
    expect(none).toMatchObject({ state: 'none', species: null, egg: null, needs: { food: 0, clean: 0, fun: 0 }, asks: null, gift: 'locked', foods: [] });
    expect(petView(h.save, env(h), 'p_nadie').state).toBe('none');
    ok(h.run((s, ctx) => choosePet(s, ctx, h.pid(1), 'dragoncito')));
    const egg = petView(h.save, env(h), h.pid(1));
    expect(egg).toMatchObject({ state: 'egg', species: 'dragoncito', egg: { done: 0, need: 3, ready: false }, needs: { food: 0, clean: 0, fun: 0 }, grow: 0 });
    hatchOne(h, 'pollito', 0);
    addDone(h, 3, 1);
    ok(h.run((s, ctx) => hatchPet(s, ctx, h.pid(1))));
    ok(h.run((s, ctx) => namePet(s, ctx, h.pid(1), 'Chispa')));
    // looked at from player 0's screen, the sibling's pet
    const sib = petView(h.save, env(h), h.pid(1));
    expect(sib).toMatchObject({ state: 'pet', species: 'dragoncito', name: 'Chispa', needs: { food: 70, clean: 70, fun: 70 }, mood: 'happy', asks: null });
    expect(sib.bond).toEqual({ points: 0, level: 1, max: false, into: 0, span: 20 });
    expect(sib.grow).toBe(0);
    expect(sib.tricks).toEqual([]);
    expect(sib.can).toEqual({ feed: true, bathe: true, play: true });
    expect(sib.favourite).toBe('flor');
  });

  it('needs go down with the env\u2019s time: mood, what it asks, how grown, tricks', () => {
    const h = harness();
    hatchOne(h);
    setPet(h, { bond: P.levels[4] + 3 });
    const later = petView(h.save, env(h, h.now + 30 * HOUR), h.pid());
    // 30 hours: Pancita 70 - 75 → 0, Limpieza 70 - 41.7 → 28, Alegría 70 - 62.5 → 8 (whole numbers)
    expect(later.needs).toEqual({ food: 0, clean: 28, fun: 8 });
    expect(later.mood).toBe('low');
    expect(later.asks).toBe('food');
    expect(later.bond.level).toBe(5);
    expect(later.grow).toBeCloseTo(4 / 9, 9);
    expect(later.tricks).toEqual(['spin', 'dance']);
    // without a time in the env: the save's last change (no decay since then)
    const noTime = petView(h.save, { data: h.data, day: h.ctx().day }, h.pid());
    expect(noTime.needs).toEqual({ food: 70, clean: 70, fun: 70 });
  });

  it('the HUD badge: no button for a brand-new player, then a dot whenever the pet has something to say', () => {
    const h = harness();
    const badge = (now = h.now) => badges(h.save, env(h, now), h.pid())!.pet;
    expect(prof(h).level).toBe(1);
    expect(badge()).toEqual({ show: false, dot: false });
    // the first quest done: the button appears, with a dot ("choose your egg")
    addDone(h, 1);
    expect(badge()).toEqual({ show: true, dot: true });
    // an egg that waits says nothing; an egg that can be opened does
    ok(h.run((s, ctx) => choosePet(s, ctx, h.pid(), 'ranita')));
    expect(badge()).toEqual({ show: true, dot: false });
    addDone(h, P.hatchQuests - 1);
    expect(badge()).toEqual({ show: true, dot: false });
    addDone(h, 1);
    expect(badge()).toEqual({ show: true, dot: true });
    // a newborn is content; a day and a bit later it asks for something
    ok(h.run((s, ctx) => hatchPet(s, ctx, h.pid())));
    expect(badge()).toEqual({ show: true, dot: false });
    expect(badge(h.now + 30 * HOUR)).toEqual({ show: true, dot: true });
    // a gift that waits is a dot too, until it is taken
    setPet(h, { bond: P.levels[P.gift.level - 1] });
    expect(petView(h.save, env(h), h.pid()).gift).toBe('ready');
    expect(badge()).toEqual({ show: true, dot: true });
    ok(gift(h));
    expect(badge()).toEqual({ show: true, dot: false });
  });

  it('the HUD badge: a player who already has a level sees the button without a new quest', () => {
    const h = harness();
    h.run(s => { s.profiles[h.pid()].level = 2; });
    expect(badges(h.save, env(h), h.pid())!.pet).toEqual({ show: true, dot: true });
    // a player this device does not know has no badges at all
    expect(badges(h.save, env(h), 'p_nadie')).toBeNull();
  });
});

// ───────────────────────────── saved data ─────────────────────────────

describe('saved data: Profile.pet', () => {
  function withPet(): Harness {
    const h = harness();
    hatchOne(h, 'ranita');
    ok(h.run((s, ctx) => namePet(s, ctx, h.pid(), 'Lola')));
    ok(h.run((s, ctx) => dressPet(s, ctx, h.pid(), 'head', 'st_cap')));
    ok(pat(h));
    return h;
  }

  it('survives writeSave + loadSave exactly', () => {
    const h = withPet();
    const disk = new MemoryStorage();
    expect(writeSave(disk, h.save, h.now)).toBe(true);
    const back = loadSave(disk, h.now);
    expect(back.status).toBe('loaded');
    expect(back.save.profiles[h.pid()].pet).toEqual(petOf(h));
    expect(back.save.profiles[h.pid(1)].pet).toBeUndefined();
    expect('pet' in back.save.profiles[h.pid(1)]).toBe(false);
    expect(back.save.v).toBe(SAVE_VERSION);
  });

  it('a version 5 save (no pets) loads unchanged except its version', () => {
    const h = harness();
    const now = JSON.parse(JSON.stringify(h.save)) as SaveFile;
    const old = JSON.parse(JSON.stringify(now));
    old.v = 5;
    const m = migrate(old, h.now)!;
    expect(m).toEqual({ ...now, v: SAVE_VERSION });
    for (const id of m.order) expect('pet' in m.profiles[id]).toBe(false);
  });

  it('a damaged pet is repaired', () => {
    const h = withPet();
    const raw = JSON.parse(JSON.stringify(h.save));
    raw.profiles[h.pid()].pet = {
      species: 'ranita', variant: 9, name: '  Lola\u202E la rana grande ', stage: 'what', eggFrom: 99999, born: 'ayer',
      needs: { food: 250, clean: -30, fun: 'x' }, at: 'later', bond: -5.5, outfit: { head: 'st_cap', body: 'st_shirt', face: 'not_mine' },
      today: { day: 12, feed: -1, bath: 2.7, play: 'x', gift: 'yes' }, extra: { keep: true },
    };
    const m = migrate(raw, h.now)!;
    const pet = m.profiles[h.pid()].pet!;
    expect(pet).toEqual({
      species: 'ranita', variant: 9, name: 'Lola la rana', stage: 'egg', eggFrom: prof(h).stats[QUESTS_DONE_STAT],
      needs: { food: 100, clean: 0, fun: P.bornNeeds }, at: h.now, bond: 0, outfit: { head: 'st_cap' },
      today: { day: '', feed: 0, bath: 2, play: 0, pat: 0, gift: false }, extra: { keep: true },
    });
    // a hatched pet without a valid stage stays hatched; fractional bond floors
    raw.profiles[h.pid()].pet = { ...raw.profiles[h.pid()].pet, stage: 7, born: '2027-03-01', bond: 33.9, variant: 2, at: 123 };
    const m2 = migrate(raw, h.now)!.profiles[h.pid()].pet!;
    expect(m2).toMatchObject({ stage: 'pet', born: '2027-03-01', bond: 33, variant: 2, at: 123 });
    // and the repaired save plays on
    const g = createHarness({ profiles: 0, now: h.now });
    g.save = migrate(raw, h.now)!;
    expect(g.run((s, ctx) => patPet(s, ctx, h.pid())).ok).toBe(true);
  });

  it('what is not a pet at all is dropped; the player stays', () => {
    const h = withPet();
    const huge = { ...petOf(h), species: 'unicornio', junk: 'x'.repeat(5000) };
    for (const bad of ['pet', 42, null, [], { ...petOf(h), species: 7 }, { ...petOf(h), species: 'Uni Cornio!' }, { ...petOf(h), species: 'x'.repeat(40) }, huge]) {
      const raw = JSON.parse(JSON.stringify(h.save));
      raw.profiles[h.pid()].pet = bad;
      const m = migrate(raw, h.now)!;
      expect('pet' in m.profiles[h.pid()]).toBe(false);
      expect(m.profiles[h.pid()].wallet).toEqual(prof(h).wallet);
    }
  });

  it('a variant this version has no colours for is kept (the look wraps); a broken one becomes 0', () => {
    const h = withPet();
    const load = (variant: unknown) => {
      const raw = JSON.parse(JSON.stringify(h.save));
      raw.profiles[h.pid()].pet.variant = variant;
      return migrate(raw, h.now)!.profiles[h.pid()].pet!.variant;
    };
    expect(load(P.variants + 2)).toBe(P.variants + 2);
    for (const broken of [-1, 1e9, 'x', null]) expect(load(broken)).toBe(0);
    expect(load(1.7)).toBe(1);
  });

  it('a pet of a species this version does not know (a newer version’s) is kept as it is and left alone', () => {
    const h = withPet();
    const future = { ...JSON.parse(JSON.stringify(petOf(h))), species: 'unicornio', variant: 7, stage: 'pet', horn: { glow: true }, needs: { food: 50, clean: 50, fun: 50, magic: 9 } };
    const raw = JSON.parse(JSON.stringify(h.save));
    raw.profiles[h.pid()].pet = future;
    // loading, saving and the family cloud's text all carry it unchanged
    const m = migrate(raw, h.now)!;
    expect(m.profiles[h.pid()].pet).toEqual(future);
    const st = new MemoryStorage();
    writeSave(st, m);
    const back = loadSave(st, h.now + 1000);
    expect(back.save.profiles[h.pid()].pet).toEqual(future);
    const viaCloud = unpackPlayer(packPlayer(m.profiles[h.pid()]), h.pid());
    expect(viaCloud.ok && viaCloud.value.pet).toEqual(future);
    // this version shows no pet and no button, and nothing can touch or replace it
    const g = createHarness({ profiles: 0, now: h.now });
    g.save = m;
    const e: SelectorEnv = { data: g.data, day: g.ctx().day, now: g.now };
    expect(petView(g.save, e, h.pid()).state).toBe('none');
    expect(badges(g.save, e, h.pid())!.pet).toEqual({ show: false, dot: false });
    const before = JSON.stringify(g.save);
    const pid = h.pid();
    const tries = [
      g.run((s, ctx) => choosePet(s, ctx, pid, 'pollito')),
      g.run((s, ctx) => hatchPet(s, ctx, pid)),
      g.run((s, ctx) => feedPet(s, ctx, pid, null)),
      g.run((s, ctx) => bathePet(s, ctx, pid)),
      g.run((s, ctx) => playPet(s, ctx, pid)),
      g.run((s, ctx) => patPet(s, ctx, pid)),
      g.run((s, ctx) => namePet(s, ctx, pid, 'Otro')),
      g.run((s, ctx) => dressPet(s, ctx, pid, 'head', null)),
      g.run((s, ctx) => petDailyGift(s, ctx, pid)),
    ];
    for (const r of tries) expect(r.ok).toBe(false);
    expect(JSON.stringify(g.save)).toBe(before);
  });

  it('the family cloud\u2019s player text carries the pet unchanged', () => {
    const h = withPet();
    const p = prof(h);
    const back = unpackPlayer(packPlayer(p), p.id);
    expect(back.ok && back.value).toEqual(p);
    expect(back.ok && back.value.pet).toEqual(p.pet);
  });
});
