/** "Brillos de la Laguna": a collection of finds counts what is in the Álbum, so selling or giving away never takes anything back. */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import * as sel from '../../src/core/selectors';
import { expectOk, localMs, makeGame, moveDays } from '../integration/helpers';

const SET = CATALOGS.collections.find(c => c.id === 'col_laguna')!;

describe('the collection of Laguna Cristal', () => {
  it('counts a find after it was sold, is announced once, pays the lamp once', () => {
    const { game, clock, events } = makeGame({ start: localMs(2027, 1, 10, 10), data: CATALOGS });
    const a = game.actions, pid = expectOk(a.createProfile({ name: 'Uno', avatar: { species: 'zorrito', fur: '#F2A65A', belly: '#FFF3E2', accent: '#7A4A2A', eyes: 'dot' } }));
    const told = () => events.flatMap(e => (e.type === 'collection_complete' ? [e.collection] : []));
    expectOk(a.devGrant({ stars: 200 })); expectOk(a.travel('numeros'));
    const p = () => game.store.get().profiles[pid]!, card = () => sel.collections(game.store.get(), game.env(), pid).find(c => c.id === SET.id)!;
    expect(card()).toMatchObject({ kind: 'find', owned: 0, total: 8, claimable: false });
    SET.pieces.forEach((id, i) => {
      expect(told(), id).toEqual([]);
      expectOk(a.collectFind({ id: `la_x${i}`, items: [id] }));
      expect(card().owned).toBe(i + 1);
      if (i === 2) { expectOk(a.sell(id)); expect(p().inventory[id] ?? 0).toBe(0); expect(card().owned).toBe(3); }
    });
    expect(told()).toEqual([SET.id]);
    // found again another day: nothing is announced twice
    moveDays(clock, 1, 10); expectOk(a.tick());
    expectOk(a.collectFind({ id: 'la_x2', items: [SET.pieces[2]!] }));
    expect(told()).toEqual([SET.id]);
    const pearls = p().wallet.pearls;
    expect(expectOk(a.claimCollection(SET.id)).items).toEqual(SET.bonus.items);
    expect(p().inventory.fu_lamp_geode).toBe(1);
    expect(p().wallet.pearls).toBeGreaterThanOrEqual(pearls + SET.bonus.pearls!); // and a level-up may add its own
    expect(a.claimCollection(SET.id)).toEqual({ ok: false, error: 'already_done' });
  });
});
