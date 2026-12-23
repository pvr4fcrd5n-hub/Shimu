/** Every Aventura of Laguna Cristal, taken as they come over some weeks, with only what the island itself holds that day. */
import { expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { LAGUNA } from '../../src/data/islands/laguna';
import * as sel from '../../src/core/selectors';
import { expectOk, localMs, makeGame, moveDays } from './helpers';

it('each Aventura of the lagoon is offered, can be finished that same day before dark, and ends', () => {
  const { game, clock } = makeGame({ start: localMs(2027, 1, 11, 10), data: CATALOGS });
  const a = game.actions, pid = expectOk(a.createProfile({ name: 'Uno', avatar: { species: 'zorrito', fur: '#F2A65A', belly: '#FFF3E2', accent: '#7A4A2A', eyes: 'dot' } }));
  expectOk(a.devGrant({ stars: 200 })); expectOk(a.travel('numeros'));
  const log = () => sel.questLog(game.store.get(), game.env(), pid)!.island.filter(q => q.island === 'numeros');
  const offered = new Set<string>(), stuck: string[] = [], said: string[] = [];
  for (let d = 0; d < 90; d++) {
    moveDays(clock, 1, 11); expectOk(a.tick());
    const today = log();
    // a whole visit by day: every find that is out, the trees, the fishing place, every spot, Cuarzo
    for (const f of LAGUNA.finds) if (!f.hours) a.collectFind(f);
    for (const s of LAGUNA.spots) if (s.service === 'tree') a.shakeTree(s.id, s.item!); else if (s.service !== 'balloon' && s.service !== 'fishing') a.visitSpot(s.id);
    for (const f of sel.fishing(game.store.get(), game.env(), pid, 'la_fish').slots) a.catchFish('la_fish', f.slot);
    const t = expectOk(a.talk('cuarzo')); if (t.kind === 'daily') said.push(t.lines.join(' / '));
    a.giveGift('cuarzo', 'f_crystal_point'); a.emoteNear('cuarzo'); a.takePhoto({ island: 'numeros', npcs: ['cuarzo'], siblings: [], pet: false, lumi: true, hour: 11 });
    for (const q of log()) { offered.add(q.title); if (q.status === 'open' && today.some(t => t.id === q.id)) stuck.push(`day ${d}: ${q.title}`); }
  }
  expect(stuck).toEqual([]);
  // his line of the day: none comes back until all of them were heard
  const n = CATALOGS.dialogue.cuarzo!.daily.length;
  expect(new Set(said.slice(0, n)).size).toBe(n);
  expect([...offered].sort()).toEqual(CATALOGS.questTemplates.filter(q => q.island === 'numeros').map(q => q.title).sort());
});
