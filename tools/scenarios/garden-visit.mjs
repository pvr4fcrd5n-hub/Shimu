// Mi jardín, around it: the garden shelves of Tito and Castor, a full garden, and a visit to the sibling's.
//   node tools/play.mjs --port <p> --scenario tools/scenarios/garden-visit.mjs --out <dir> [--preset tablet] [--time 21]
import { roomHelpers } from './casita-lib.mjs';

export default async function (api) {
  const { page, shot, tap, s, wait, log } = api;
  const R = roomHelpers(api);
  const ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) R.fails.push(name); };
  const at = async place => ok(`now in the ${place}`, await R.waitPlace(place));

  await wait(600);
  await s(x => x.dev.newGame({ profiles: 2, names: ['Luna', 'Sol'], stages: ['peque', 'peque'] }));
  await s(x => { x.dev.furnish(5, { where: 'garden', size: 12 }); x.dev.give({ pearls: 400 }); });
  await s(x => x.ui.home());
  await R.clearCards();

  await s(x => x.ui.open('shop', { tab: 'furniture', section: 'garden' }));
  await wait(1000);
  await shot('shop-garden');
  await s(x => { x.ui.home(); x.ui.open('workshop', { tab: 'styles' }); });
  await wait(900);
  await page.locator('[data-section="garden"]').scrollIntoViewIfNeeded();
  await wait(300);
  await shot('workshop-garden');
  await s(x => { x.ui.home(); });
  await wait(500);

  await R.clearCards();
  await s(x => x.ui.open('room', { place: 'garden' }));
  await at('garden');
  await R.clearCards();
  await shot('garden');
  await tap('Salir');
  await R.waitIsland();

  await s(x => { const st = x.store.get(); x.ui.open('room', { owner: st.order.find(id => id !== st.activeProfile) }); });
  await R.waitRoom();
  await tap(page.locator('.s-room__door button'));
  await at('garden');
  await shot('visit');
  const st = await R.state();
  ok('a visit never decorates', !st.room.edit && await page.locator('.s-room__decorate').count() === 0);
  await tap('Salir');
  await R.waitIsland();
  ok('back on the island', !(await R.state()).stack.length);
  R.report();
}
