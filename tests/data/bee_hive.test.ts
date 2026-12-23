/** Abecé's hive on the real Isla Shimu, and the Aventura that sends the player there: on the first day already, so it must be in reach and end. */
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/core/config';
import * as sel from '../../src/core/selectors';
import { CATALOGS } from '../../src/data';
import { SHIMU } from '../../src/data/islands/shimu';
import { hasModel } from '../../src/engine/models';
import { Island } from '../../src/engine/world/island';
import { expectOk, localMs, makeGame } from '../integration/helpers';

const hive = SHIMU.spots.find(s => s.id === 'sh_bee')!, prop = SHIMU.props.find(p => p.id === hive.prop)!;
const quests = CATALOGS.questTemplates.filter(t => t.goal.type === 'visit' && t.goal.spot === 'sh_bee');

/** (what the terrain paints on its canvas does not matter here) */
function build(season: 'none' | 'fiesta'): Island {
  const nothing: unknown = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : nothing), apply: () => nothing, set: () => true });
  const g = globalThis as unknown as { document?: unknown }, before = g.document;
  g.document = { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => nothing }) };
  try { const isl = new Island(SHIMU, { texSize: 16 }); isl.setState({ season }); for (const l of SHIMU.spots.filter(s => s.service === 'home')) isl.setPropParams(l.prop!, { roof: '#FF9CC0', stage: CONFIG.room.sizes.length - 1, hidden: false }); return isl; } finally { g.document = before; }
}

describe('the hive of Abecé', () => {
  it('stands once, and is walked to from where a new game begins, in both seasons and with every casita at its biggest', () => {
    expect(SHIMU.spots.filter(s => s.service === 'bee')).toEqual([hive]);
    expect(hasModel(prop.model)).toBe(true);
    for (const isl of [build('none'), build('fiesta')]) {
      const path = isl.nav.path(SHIMU.spawn.x, SHIMU.spawn.z, hive.x, hive.z), end = path?.[path.length - 1];
      expect(end && Math.hypot(end[0] - hive.x, end[1] - hive.z)).toBeLessThan(hive.r ?? 1.6);
    }
  });

  it('its Aventura is offered on the first day of some new games, and going into the garden ends it', () => {
    expect(quests.map(q => q.id)).toEqual(['q_visit_bee']);
    expect(quests[0]).toMatchObject({ island: 'shimu', npc: 'robin' });
    let met = 0;
    for (let d = 0; d < 40; d++) {
      const { game } = makeGame({ start: localMs(2027, 1, 11 + d, 10), data: CATALOGS }), a = game.actions;
      const pid = expectOk(a.createProfile({ name: 'Uno', avatar: { species: 'zorrito', fur: '#F2A65A', belly: '#FFF3E2', accent: '#7A4A2A', eyes: 'dot' } }));
      const mine = () => sel.questLog(game.store.get(), game.env(), pid)!.island.find(q => q.title === quests[0]!.title);
      if (!mine()) continue;
      met++;
      expect(mine()!.status).toBe('open');
      expectOk(a.visitSpot('sh_bee')); expectOk(a.winBee(1, 0)); // (the way in, src/app/bridge.ts, and a jar)
      expect(mine()!.status).not.toBe('open');
    }
    expect(met).toBeGreaterThan(0);
  });
});
