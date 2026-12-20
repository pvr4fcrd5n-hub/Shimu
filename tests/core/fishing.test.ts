/**
 * Pesca: the rules of src/core/fishing.ts and the fishing selector, with the real catalog.
 * No save field of its own: "caught today" is the per-day marker `world.collected['fish:<spot>:<slot>']`.
 */
import { describe, expect, it } from 'vitest';
import { catchFish, fishKey, fishingToday, fishLeft, fishSpecies, schoolOf } from '../../src/core/fishing';
import { fishing as fishingView } from '../../src/core/selectors';
import { ensureDay, islandQuestReward } from '../../src/core/quests';
import { CONFIG } from '../../src/core/config';
import { addDays } from '../../src/core/util/time';
import type { DayKey, IslandQuest, SaveFile } from '../../src/core/types';
import { CATALOGS } from '../../src/data';
import { FISHING } from '../../src/data/fishing';
import { createHarness, localMs, prof, type Harness } from './fixtures';

const F = CONFIG.fishing;
const SPOTS = FISHING.map(f => f.spot);
const SH = 'sh_fish_pier';
const isFish = (id: string) => CATALOGS.items[id]?.find?.tag === 'pez';

function harness(): Harness {
  const h = createHarness({ profiles: 2, now: localMs(2027, 3, 1, 10), data: CATALOGS });
  // no Aventuras today: a 'pez' one would pay its own reward in the middle of a catch
  noQuests(h);
  return h;
}

function noQuests(h: Harness, i = 0): void {
  h.run((s, ctx) => {
    ensureDay(s, ctx, h.pid(i));
    s.profiles[h.pid(i)].day.quests = s.profiles[h.pid(i)].day.quests.filter(q => q.kind !== 'island');
  });
}

const fish = (h: Harness, spot: string, slot: number, i = 0) => h.run((s, ctx) => catchFish(s, ctx, h.pid(i), spot, slot));
const day = (h: Harness): DayKey => h.ctx().day;
const DAYS: DayKey[] = Array.from({ length: 400 }, (_, i) => addDays('2027-01-01', i));

describe('schoolOf: the day\'s catches of a spot', () => {
  it('is deterministic, has perSpot catches, no repeats in a day, only items of the spot\'s pool', () => {
    for (const def of FISHING) {
      const pool = new Set(def.pool.map(e => e.item));
      for (const d of DAYS.slice(0, 60)) {
        const a = schoolOf(CATALOGS, d, def.spot);
        expect(a).toEqual(schoolOf(CATALOGS, d, def.spot));
        expect(a).toHaveLength(F.perSpot);
        expect(new Set(a).size, `${def.spot} ${d}`).toBe(a.length);
        for (const id of a) expect(pool.has(id), `${def.spot} ${d} ${id}`).toBe(true);
      }
    }
  });

  it('changes from day to day and from spot to spot', () => {
    for (const spot of SPOTS) {
      const seen = new Set(DAYS.slice(0, 30).map(d => schoolOf(CATALOGS, d, spot).join(',')));
      expect(seen.size, spot).toBeGreaterThan(10);
    }
  });

  it('is the same for every player', () => {
    const h = harness();
    for (const spot of SPOTS) {
      expect(fishingToday(prof(h, 0), CATALOGS, day(h), spot).map(s => s.item))
        .toEqual(fishingToday(prof(h, 1), CATALOGS, day(h), spot).map(s => s.item));
    }
  });

  it('a school never holds more than one catch that is not a fish (an Aventura can count on the rest)', () => {
    let seen = 0;
    for (const spot of SPOTS) {
      for (const d of DAYS) {
        const junk = schoolOf(CATALOGS, d, spot).filter(id => !isFish(id)).length;
        expect(junk, `${spot} on ${d}`).toBeLessThanOrEqual(1);
        seen += junk;
      }
    }
    expect(seen).toBeGreaterThan(0); // the boot and the treasures still come up
  });

  it('an unknown spot has no school', () => {
    expect(schoolOf(CATALOGS, DAYS[0], 'nowhere')).toEqual([]);
    expect(schoolOf(CATALOGS, DAYS[0], 'pier')).toEqual([]);
  });

  it('over a year every catch of a pool turns up, and common ones far more often than the legendary one', () => {
    for (const def of FISHING) {
      const count = new Map<string, number>();
      for (const d of DAYS) for (const id of schoolOf(CATALOGS, d, def.spot)) count.set(id, (count.get(id) ?? 0) + 1);
      for (const e of def.pool) expect(count.get(e.item) ?? 0, `${def.spot} ${e.item}`).toBeGreaterThan(0);
      const fishes = def.pool.filter(e => isFish(e.item));
      const legendary = fishes.find(e => CATALOGS.items[e.item].rarity === 4)!;
      expect(legendary, def.spot).toBeDefined();
      for (const e of fishes.filter(x => CATALOGS.items[x.item].rarity === 1)) {
        expect(count.get(e.item)!, `${def.spot} ${e.item}`).toBeGreaterThan(2 * count.get(legendary.item)!);
      }
    }
  });
});

describe('catchFish', () => {
  it('a catch goes to the Mochila and the Álbum, pays XP, counts as a find and frees nothing else', () => {
    const h = harness();
    const school = schoolOf(CATALOGS, day(h), SH);
    const item = school[0];
    const def = CATALOGS.items[item];
    const p0 = prof(h);
    const xp = p0.xp, finds = p0.stats.finds ?? 0;

    const r = fish(h, SH, 0);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value).toMatchObject({ spot: SH, slot: 0, item, first: true, left: F.perSpot - 1 });
    expect(r.value.english).toBe(def.find!.english);
    expect(r.value.reward.xp).toBe(F.catchXp);
    expect(r.value.species).toBe(isFish(item) ? 1 : 0);
    const p = prof(h);
    expect(p.inventory[item]).toBe(1);
    expect(p.album.finds[item]).toBe(1);
    expect(p.xp - xp).toBe(F.catchXp + CONFIG.world.firstFindXp);
    expect(p.stats.finds).toBe(finds + 1);
    expect(p.world.collected[fishKey(SH, 0)]).toBe(day(h));
    // the twin's water is their own
    expect(fishLeft(prof(h, 1), CATALOGS, day(h), SH)).toBe(F.perSpot);

    // the same slot again: already done, nothing changes
    const before = structuredClone(h.save);
    expect(fish(h, SH, 0)).toEqual({ ok: false, error: 'already_done' });
    expect(h.save).toEqual(before);
  });

  it('the second time a find is caught it is not new and pays only the catch XP', () => {
    const h = harness();
    // find a later day whose school at the pier holds something already caught
    const first = fish(h, SH, 0);
    if (!first.ok) throw new Error(first.error);
    const item = first.value.item;
    let n = 0;
    for (;;) {
      h.advanceDays(1);
      noQuests(h);
      const slot = schoolOf(CATALOGS, day(h), SH).indexOf(item);
      if (slot < 0) { if (++n > 200) throw new Error('never again'); continue; }
      const xp = prof(h).xp;
      const r = fish(h, SH, slot);
      if (!r.ok) throw new Error(r.error);
      expect(r.value.first).toBe(false);
      expect(r.value.species).toBe(first.value.species);
      expect(r.value.reward).toEqual({ xp: F.catchXp });
      expect(prof(h).xp - xp).toBe(F.catchXp);
      expect(prof(h).album.finds[item]).toBe(2);
      break;
    }
  });

  it('a spot empties slot by slot; the next day brings a new school', () => {
    const h = harness();
    for (let s = 0; s < F.perSpot; s++) {
      const r = fish(h, SH, s);
      if (!r.ok) throw new Error(r.error);
      expect(r.value.left).toBe(F.perSpot - 1 - s);
    }
    expect(fishLeft(prof(h), CATALOGS, day(h), SH)).toBe(0);
    h.advanceDays(1);
    expect(fishLeft(prof(h), CATALOGS, day(h), SH)).toBe(F.perSpot);
    expect(fish(h, SH, 0).ok).toBe(true);
  });

  it('unknown spots and bad slots fail and leave the save exactly as it was', () => {
    const h = harness();
    const bad: [string, number, string][] = [
      ['nowhere', 0, 'not_found'], ['pier', 0, 'not_found'], ['', 0, 'not_found'],
      [SH, -1, 'invalid'], [SH, F.perSpot, 'invalid'], [SH, 1.5, 'invalid'], [SH, NaN, 'invalid'], [SH, Infinity, 'invalid'],
    ];
    for (const [spot, slot, error] of bad) {
      const before: SaveFile = structuredClone(h.save);
      expect(fish(h, spot, slot), `${spot} ${slot}`).toEqual({ ok: false, error });
      expect(h.save, `${spot} ${slot}`).toEqual(before);
    }
    // an unknown profile too
    const before = structuredClone(h.save);
    expect(h.run((s, ctx) => catchFish(s, ctx, 'p_nobody', SH, 0))).toEqual({ ok: false, error: 'not_found' });
    expect(h.save).toEqual(before);
  });

  it('boxes at 5, 10 and 15 different fish, once each; the boot and treasures never count', () => {
    const h = harness();
    const boxesAt = new Map<number, string[]>();
    let lastSpecies = 0;
    for (let d = 0; d < 400 && lastSpecies < 18; d++) {
      for (const spot of SPOTS) {
        for (let s = 0; s < F.perSpot; s++) {
          const r = fish(h, spot, s);
          if (!r.ok) throw new Error(r.error);
          const caughtFish = isFish(r.value.item);
          const isNewFish = caughtFish && r.value.first;
          expect(r.value.species, r.value.item).toBe(lastSpecies + (isNewFish ? 1 : 0));
          expect(r.value.species).toBe(fishSpecies(prof(h), CATALOGS));
          if (r.value.reward.boxes?.length) {
            expect(isNewFish, `${r.value.item} paid boxes`).toBe(true);
            expect(boxesAt.has(r.value.species)).toBe(false);
            boxesAt.set(r.value.species, r.value.reward.boxes);
          }
          lastSpecies = r.value.species;
        }
      }
      h.advanceDays(1);
      noQuests(h);
    }
    expect(lastSpecies).toBeGreaterThanOrEqual(15);
    expect(Object.fromEntries(boxesAt)).toEqual(F.milestoneBoxes);
    expect(prof(h).album.finds.f_boot ?? 0).toBeGreaterThan(0); // the boot was caught along the way
  });

  it('a catch counts for "collect" Aventuras with its tag', () => {
    const h = harness();
    const p = prof(h);
    const q: IslandQuest = {
      id: `${p.day.day}:island:q_fish2`, day: p.day.day, kind: 'island', title: 'Pesca 2 peces', icon: 'fish', status: 'open',
      reward: islandQuestReward(), order: 9, template: 'q_fish2', island: 'shimu',
      goal: { type: 'collect', tag: 'pez', count: 2 }, progress: 0, target: 2,
    };
    h.run(s => { s.profiles[p.id].day.quests.push(q); });
    const school = schoolOf(CATALOGS, day(h), SH);
    let fishes = 0;
    school.forEach((item, slot) => {
      fish(h, SH, slot);
      if (isFish(item)) fishes++;
      const now = prof(h).day.quests.find(x => x.id === q.id) as IslandQuest;
      expect(now.progress).toBe(Math.min(2, fishes));
      expect(now.status).toBe(fishes >= 2 ? 'done' : 'open');
    });
  });
});

describe('every fishing Aventura can be finished by fishing', () => {
  const tpls = CATALOGS.questTemplates.filter(t => t.goal.type === 'collect' && t.goal.tag === 'pez');

  it('there are some, on each island with a fishing spot', () => {
    expect(tpls.length).toBeGreaterThanOrEqual(5);
    for (const f of FISHING) expect(tpls.some(t => t.island === f.island), f.island).toBe(true);
  });

  for (const t of tpls) {
    it(`${t.id}: fishing at the places open by then finishes it in a day`, () => {
      const g = t.goal as { type: 'collect'; tag: string; count: number };
      const stars = (id: string) => CATALOGS.islands.find(i => i.id === id)!.stars;
      const spots = FISHING.filter(f => stars(f.island) <= stars(t.island)).map(f => f.spot);
      // the school is the same for everyone: check a month of days (a day may hold a boot or two)
      let finished = 0;
      for (let d = 0; d < 30; d++) {
        const h = createHarness({ profiles: 1, now: localMs(2027, 3, 1 + d, 10), data: CATALOGS });
        noQuests(h);
        const p = prof(h);
        const q: IslandQuest = {
          id: `${p.day.day}:island:${t.id}`, day: p.day.day, kind: 'island', title: t.title, icon: t.icon, status: 'open',
          reward: islandQuestReward(), order: 9, template: t.id, island: t.island, goal: { ...g }, progress: 0, target: g.count,
        };
        h.run(s => { s.profiles[p.id].day.quests.push(q); });
        for (const spot of spots) for (let s = 0; s < F.perSpot; s++) fish(h, spot, s);
        if ((prof(h).day.quests.find(x => x.id === q.id) as IslandQuest).status === 'done') finished++;
      }
      expect(finished, t.id).toBeGreaterThanOrEqual(28);
    });
  }
});

describe('the fishing selector', () => {
  it('shows today\'s school, what is caught, what is new and the species count', () => {
    const h = harness();
    const env = () => ({ data: CATALOGS, day: day(h) });
    const total = CATALOGS.itemList.filter(i => i.find?.tag === 'pez').length;
    let v = fishingView(h.save, env(), h.pid(), SH);
    const school = schoolOf(CATALOGS, day(h), SH);
    expect(v.spot).toBe(SH);
    expect(v.label).toBe(FISHING[0].label);
    expect(v.slots.map(s => s.item)).toEqual(school);
    expect(v.slots.map(s => s.slot)).toEqual(school.map((_, i) => i));
    for (const s of v.slots) {
      expect(s).toMatchObject({ caught: false, isNew: true, name: CATALOGS.items[s.item].name, rarity: CATALOGS.items[s.item].rarity });
      expect([1, 2, 3]).toContain(s.size);
      expect(s.size).toBe(CATALOGS.items[s.item].find!.size);
    }
    expect(v).toMatchObject({ left: F.perSpot, species: 0, speciesTotal: total });

    fish(h, SH, 1);
    v = fishingView(h.save, env(), h.pid(), SH);
    expect(v.slots[1]).toMatchObject({ caught: true, isNew: false });
    expect(v.slots[0].caught).toBe(false);
    expect(v.left).toBe(F.perSpot - 1);
    expect(v.species).toBe(isFish(school[1]) ? 1 : 0);
    // the twin sees the same water, all still in it
    const t = fishingView(h.save, env(), h.pid(1), SH);
    expect(t.slots.map(s => s.item)).toEqual(school);
    expect(t.left).toBe(F.perSpot);
  });

  it('a spot that is not a fishing spot, or an unknown player, gives an empty answer', () => {
    const h = harness();
    const env = { data: CATALOGS, day: day(h) };
    const v = fishingView(h.save, env, h.pid(), 'lighthouse');
    expect(v).toMatchObject({ spot: 'lighthouse', label: '', slots: [], left: 0 });
    expect(fishingView(h.save, env, 'p_nobody', SH)).toMatchObject({ slots: [], left: 0, species: 0 });
  });
});
