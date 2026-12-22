import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/core/config';
import { grantReward } from '../../src/core/economy';
import { migrate } from '../../src/core/save/migrations';
import { giveToTown, seeTown, townGivers, townKey, townOffers, townSeenKey, townState } from '../../src/core/town';
import { TOWN_PROJECTS } from '../../src/data/town';
import { SHIMU } from '../../src/data/islands/shimu';
import { createHarness, prof, type Harness } from './fixtures';

const rich = (h: Harness, i: number, pearls: number): void => { h.run((s, ctx) => grantReward(s, ctx, h.pid(i), { pearls }, 'other')); };
const pay = (h: Harness, i: number, n: number) => h.run((s, ctx) => giveToTown(s, ctx, h.pid(i), 'wheel', n));
const state = (h: Harness) => townState(h.save, 'wheel');

describe('La Rueda de la Fortuna: the family builds it together', () => {
  it('costs 300 + 600 + 700 + 800, has words for every stage, and stands on the island', () => {
    expect([...CONFIG.town.projects.wheel]).toEqual([300, 600, 700, 800]);
    const def = TOWN_PROJECTS.wheel;
    expect(def.stages).toHaveLength(4);
    expect(SHIMU.spots.find(q => q.id === def.spot)).toMatchObject({ service: 'wheel', prop: def.prop });
    expect(SHIMU.props.some(q => q.id === def.prop)).toBe(true);
  });

  it('adds up what two players put in, each from their own pearls, and says who put in how much', () => {
    const h = createHarness({ profiles: 2 });
    rich(h, 0, 500); rich(h, 1, 500);
    const [a0, b0] = [prof(h, 0).wallet.pearls, prof(h, 1).wallet.pearls];
    expect(pay(h, 0, 100)).toMatchObject({ ok: true, value: { put: 100, finished: false } });
    expect(pay(h, 1, 150)).toMatchObject({ ok: true, value: { put: 150, finished: false } });
    expect(state(h)).toMatchObject({ total: 2400, given: 250, missing: 2150, stage: 0, done: false, next: { index: 0, cost: 300, have: 250, missing: 50 } });
    expect(townOffers(state(h))).toEqual([10, 50]);
    expect(pay(h, 0, 50)).toMatchObject({ ok: true, value: { put: 50, finished: true, state: { stage: 1, next: { index: 1, have: 0 } } } });
    expect(townOffers(state(h))).toEqual([10, 50, 100, 600]);
    expect([a0 - prof(h, 0).wallet.pearls, b0 - prof(h, 1).wallet.pearls]).toEqual([150, 150]);
    expect(townGivers(h.save, 'wheel').map(g => g.given)).toEqual([150, 150]);
  });

  it('never takes more than is missing, more than a player has, or a strange amount', () => {
    const h = createHarness({ profiles: 2 });
    rich(h, 0, 5000);
    const poor = prof(h, 1).wallet.pearls;
    expect(pay(h, 1, poor + 1)).toEqual({ ok: false, error: 'not_enough_pearls' });
    expect(prof(h, 1).wallet.pearls).toBe(poor);
    for (const n of [0, -10, 2.5, NaN, Infinity]) expect(pay(h, 0, n)).toEqual({ ok: false, error: 'invalid' });
    expect(pay(h, 0, 2360)).toMatchObject({ ok: true, value: { state: { stage: 3, missing: 40 } } });
    expect(townOffers(state(h))).toEqual([10, 40]);
    const had = prof(h, 0).wallet.pearls;
    expect(pay(h, 0, 100)).toMatchObject({ ok: true, value: { put: 40, finished: true, state: { done: true, missing: 0, next: null } } });
    expect(had - prof(h, 0).wallet.pearls).toBe(40);
    expect(pay(h, 0, 10)).toEqual({ ok: false, error: 'already_done' });
    expect(townOffers(state(h))).toEqual([]);
  });

  it('two devices that paid the last pearls at once: more than the total is fine, and nothing is lost', () => {
    const h = createHarness({ profiles: 2 });
    h.run(s => { s.profiles[h.pid(0)].stats[townKey('wheel')] = 2000; s.profiles[h.pid(1)].stats[townKey('wheel')] = 900; });
    expect(state(h)).toMatchObject({ given: 2900, missing: 0, done: true, stage: 4 });
    expect(townGivers(h.save, 'wheel').map(g => g.given)).toEqual([2000, 900]);
  });

  it('a sibling whose progress is not here: what somebody saw built stays built, and new pearls still count', () => {
    const h = createHarness({ profiles: 2 });
    h.run(s => { s.profiles[h.pid(0)].stats[townKey('wheel')] = 400; s.profiles[h.pid(1)].stats[townKey('wheel')] = 500; });
    expect(state(h).stage).toBe(2);
    h.run((s, ctx) => seeTown(s, ctx, h.pid(0), 'wheel'));
    expect(prof(h, 0).stats[townSeenKey('wheel')]).toBe(2);
    const gone = h.pid(1);
    h.run(s => { s.order = s.order.filter(q => q !== gone); delete s.profiles[gone]; });
    expect(state(h)).toMatchObject({ given: 400, stage: 2, done: false, next: { index: 2, missing: 1200 } });
    rich(h, 0, 200);
    expect(pay(h, 0, 100)).toMatchObject({ ok: true, value: { put: 100, state: { given: 500, stage: 2, next: { missing: 1100 } } } });
    // an id left in the order without its player (a half-arrived save) is simply not counted
    h.run(s => { s.order.push('p_missing'); });
    expect(state(h).given).toBe(500);
  });

  it('is kept by the save as it is written and read again', () => {
    const h = createHarness({ profiles: 1 });
    rich(h, 0, 400);
    pay(h, 0, 300); h.run((s, ctx) => seeTown(s, ctx, h.pid(), 'wheel'));
    const back = migrate(JSON.parse(JSON.stringify(h.save)), h.now)!;
    expect(townState(back, 'wheel')).toMatchObject({ given: 300, stage: 1 });
    expect(back.profiles[h.pid()].stats[townSeenKey('wheel')]).toBe(1);
  });
});
