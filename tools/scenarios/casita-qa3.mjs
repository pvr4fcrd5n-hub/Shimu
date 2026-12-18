// QA pass 3: one player alone (three empty lots), four players (four roofs, four labels), an empty
// tray (nothing in the Mochila yet: every tab shows its friendly line), and entering every casita.
//   node tools/play.mjs --port <p> --scenario tools/scenarios/casita-qa3.mjs --out <dir> [--preset tablet] [--time 21]
import { roomHelpers } from './casita-lib.mjs';
import { AUDIT } from './casita-qa.mjs';

export default async function (api) {
  const { page, shot, tap, s, wait, log } = api;
  const R = roomHelpers(api);
  const ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) R.fails.push(name); };
  const audit = async label => { const a = await page.evaluate(`(${AUDIT.toString()})()`); log(`audit ${label}: small=${JSON.stringify(a.small)} clipped=${JSON.stringify(a.clipped)} covered=${JSON.stringify(a.covered)}`); return a; };
  const houses = () => s(x => { const st = x.store.get(); return x.selectors.houses(st, x.app.game.env(), st.activeProfile).map(h => ({ lot: h.lot, who: h.profile && h.profile.name, mine: h.mine, roof: h.roof })); });
  await wait(600);

  // ── one player alone ──
  await s(x => { x.dev.newGame({ profiles: 1, names: ['Luna'], stages: ['peque'] }); while (x.ui.get().moments.length) x.ui.nextMoment(); });
  await wait(1200);
  let hs = await houses();
  ok('one player: one casita, three empty lots', hs.filter(h => h.who).length === 1 && hs.length === 4, JSON.stringify(hs));
  await R.walkToLot('home');
  await shot('alone-door');
  // look at the island from the middle of the village: the empty lots have no house
  await s(x => x.world.walkTo({ x: -5.4, z: 13.6 }));
  await wait(900);
  await shot('alone-empty-lot');
  await R.walkToLot('home');
  await tap('Entrar');
  await R.waitRoom();
  await shot('alone-room');
  // an empty tray: the starter room has 5 pieces and the Mochila holds no furniture
  await tap('Decorar');
  await wait(900);
  for (const tab of ['floor', 'rug', 'surface', 'wallhang', 'style']) {
    await tap(page.locator(`.s-room__tab[data-tab="${tab}"]`));
    await wait(500);
    await shot('alone-tray-' + tab);
    await audit('alone-tray-' + tab);
  }
  await tap('¡Listo!');
  await wait(600);
  await tap('Salir');
  await R.waitIsland();

  // ── four players ──
  await s(x => { x.dev.newGame({ profiles: 4, names: ['Luna', 'Sol', 'Mar', 'Nube'], stages: ['peque', 'peque', 'grande', 'peque'] }); while (x.ui.get().moments.length) x.ui.nextMoment(); });
  await wait(1500);
  hs = await houses();
  log('houses', JSON.stringify(hs));
  ok('four players: four casitas, four different roofs', hs.every(h => h.who) && new Set(hs.map(h => h.roof)).size === 4, JSON.stringify(hs));
  const want = { home: 'Mi casita', home_twin: 'Casita de Sol', home_3: 'Casita de Mar', home_4: 'Casita de Nube' };
  for (const id of Object.keys(want)) {
    await R.walkToLot(id);
    const near = (await R.state()).near;
    ok(`lot ${id} reads "${want[id]}"`, near === want[id], near);
    await shot('four-' + id);
    // go in with a real tap on Entrar and come out again
    await tap('Entrar');
    await R.waitRoom();
    const st = await R.state();
    ok(`inside ${id}`, st.stack.length === 1 && st.stack[0].startsWith('room'), JSON.stringify(st.stack));
    await wait(500);
    await shot('four-in-' + id);
    await tap('Salir');
    await R.waitIsland();
    const back = await R.state();
    ok(`out of ${id}, at its door`, back.stack.length === 0 && back.mode === 'explore', JSON.stringify(back.pos));
  }
  R.report();
}
