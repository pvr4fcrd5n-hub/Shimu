/**
 * What lies on the ground is what the player gets: the world draws each island's finds with the rules' own answer
 * (core/world.ts `spawnItem`). They were drawn twice once, and a child could see a geode and be given a pebble.
 */
import { describe, expect, it } from 'vitest';
import { spawnItem } from '../../src/core/world';
import { ISLAND_DEFS } from '../../src/data/islands';
import { Island } from '../../src/engine/world/island';

describe('finds of every island', () => {
  it('same find and same empty places on the ground as in the rules, every day', () => {
    let seen = 0;
    for (const def of Object.values(ISLAND_DEFS)) {
      const isl = {
        day: '', props: [], findGroup: { add: () => 0, remove: () => 0 },
        finds: def.finds.map(f => ({ def: f, item: null as string | null, obj: null, x: f.x, y: 0, z: f.z, lift: 0, taken: false, pop: 0 })),
      };
      for (const day of ['2027-01-04', '2027-01-05', '2027-02-11', '2027-03-20', '2027-04-02']) {
        Island.prototype.setFinds.call(isl as never, day, []); // the engine's own method, on finds without the painted ground
        expect(isl.finds.map(f => f.item), `${def.id} ${day}`).toEqual(def.finds.map(f => spawnItem(day, f.id, f.items, f.chance ?? 1)));
        seen += isl.finds.filter(f => f.item).length;
      }
    }
    expect(seen).toBeGreaterThan(300);
  });
});
