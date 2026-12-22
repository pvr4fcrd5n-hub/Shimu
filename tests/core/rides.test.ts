import { describe, expect, it } from 'vitest';
import { grantReward, xpForLevel } from '../../src/core/economy';
import { openBox } from '../../src/core/boxes';
import { rideShelf } from '../../src/core/rides';
import { boutiqueRotation, boutiqueStock, buyItem } from '../../src/core/shop';
import { equip, unequip } from '../../src/core/wardrobe';
import { migrate } from '../../src/core/save/migrations';
import { CATALOGS } from '../../src/data';
import { createHarness, prof } from './fixtures';

const isRide = (id: string): boolean => CATALOGS.items[id]?.outfit?.slot === 'ride';

describe('Paseos', () => {
  it('always on their shelf; bought once the level opens them, worn, taken off, and kept in the save', () => {
    const h = createHarness({ profiles: 1, data: CATALOGS });
    const pid = h.pid();
    const shelf = () => h.run((s, ctx) => rideShelf(s, ctx, pid));
    expect(shelf()).toHaveLength(10);
    expect(shelf().some(e => e.open)).toBe(false);
    h.run((s, ctx) => grantReward(s, ctx, pid, { pearls: 2000 }, 'other'));
    expect(h.run((s, ctx) => buyItem(s, ctx, pid, 'o_ride_skate'))).toEqual({ ok: false, error: 'not_found' });
    h.run((s, ctx) => grantReward(s, ctx, pid, { xp: xpForLevel(2) }, 'other'));
    expect(shelf().filter(e => e.open).map(e => e.item)).toEqual(['o_ride_skate']);
    const had = prof(h).wallet.pearls;
    expect(h.run((s, ctx) => buyItem(s, ctx, pid, 'o_ride_skate'))).toEqual({ ok: true, value: { spent: 220 } });
    expect(prof(h).wallet.pearls).toBe(had - 220);
    expect(h.run((s, ctx) => buyItem(s, ctx, pid, 'o_ride_skate'))).toEqual({ ok: false, error: 'already_done' });
    expect(h.run((s, ctx) => equip(s, ctx, pid, 'o_ride_skate'))).toEqual({ ok: true, value: { slot: 'ride', changed: true } });
    const back = migrate(JSON.parse(JSON.stringify(h.save)), h.now)!;
    expect(back.profiles[pid].outfit.ride).toBe('o_ride_skate');
    expect(back.profiles[pid].inventory.o_ride_skate).toBe(1);
    h.run((s, ctx) => unequip(s, ctx, pid, 'ride'));
    expect(prof(h).outfit.ride ?? null).toBeNull();
  });

  it('no daily rotation and no gift box ever has one', () => {
    const h = createHarness({ profiles: 1, data: CATALOGS });
    const pid = h.pid();
    h.run((s, ctx) => grantReward(s, ctx, pid, { xp: xpForLevel(20) }, 'other'));
    for (let d = 0; d < 40; d++) {
      expect(h.run((_s, ctx) => boutiqueRotation(ctx)).some(x => isRide(x.id))).toBe(false);
      expect(h.run((s, ctx) => boutiqueStock(s, ctx, pid)).some(e => isRide(e.item))).toBe(false);
      h.advanceDays(1);
    }
    for (let i = 0; i < 60; i++) {
      h.run((s, ctx) => grantReward(s, ctx, pid, { boxes: ['big'] }, 'other'));
      const box = prof(h).boxes.at(-1)!;
      h.run((s, ctx) => openBox(s, ctx, pid, box.id));
    }
    expect(Object.keys(prof(h).inventory).some(isRide)).toBe(false);
  });
});
