// Mi jardín with real taps and touches: into my casita, out by the "Jardín" button, decorate (a piece
// from every tray tab, drag one, a fence and a ground). The door, the shops and visits: garden-door.mjs.
//   node tools/play.mjs --port <p> --scenario tools/scenarios/garden.mjs --out <dir> [--preset tablet] [--time 21]
import { roomHelpers } from './casita-lib.mjs';

export default async function (api) {
  const { page, shot, tap, s, wait, log } = api;
  const R = roomHelpers(api);
  const ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) R.fails.push(name); };
  const garden = () => s(x => { const st = x.store.get(); return st.profiles[st.activeProfile].world.garden; });
  const at = async place => ok(`now in the ${place}`, await R.waitPlace(place));

  await wait(600);
  await s(x => x.dev.newGame({ profiles: 2, names: ['Luna', 'Sol'], stages: ['peque', 'peque'] }));
  await s(x => { x.dev.furnish(1, { where: 'garden', size: 12 }); });
  const gift = await s(x => {
    const list = x.app.game.data.itemList, st = x.store.get(), p = st.profiles[st.activeProfile];
    const pick = (kind, out) => list.filter(d => d.kind === 'furniture' && d.furniture.kind === kind && !!d.furniture.outdoor === out && !p.inventory[d.id]).sort((a, b) => b.rarity - a.rarity || a.id.localeCompare(b.id))[0].id;
    const g = { plants: pick('floor', true), paths: pick('rug', true), surface: pick('surface', true), floor: pick('floor', false) };
    x.dev.give({ pearls: 500, xp: 700, items: [...Object.values(g), 'fe_rosas', 'gr_margaritas'].map(item => ({ item, qty: 1 })) });
    return g;
  });
  log('gift', JSON.stringify(gift));
  await R.clearCards();
  await s(x => x.ui.home());
  await wait(500);

  await R.walkToLot('home');
  await R.clearCards();
  await tap('Entrar');
  await R.waitRoom();
  await shot('house');
  await tap(page.locator('.s-room__door button'));
  await at('garden');
  await shot('garden');

  // ── Decorar ──
  await tap('Decorar');
  await wait(900);
  await shot('decorar');
  for (const id of ['plants', 'paths', 'surface', 'floor']) {
    await tap(page.locator(`.s-room__tab[data-tab="${id}"]`));
    await wait(450);
    const before = (await garden()).placed.length;
    await page.locator(`.s-room__tile[data-item="${gift[id]}"]`).scrollIntoViewIfNeeded();
    await tap(page.locator(`.s-room__tile[data-item="${gift[id]}"] button`));
    await wait(1000);
    const g = await garden(), st = await R.state();
    ok(`add from ${id}`, g.placed.length === before + 1 && st.room.selected?.item === gift[id], JSON.stringify({ n: g.placed.length, sel: st.room.selected }));
    if (id === 'plants') {
      await shot('added');
      const uid = st.room.selected.uid, from = await R.pieceAt(uid), to = await R.freeSpotFor(uid, 5);
      const was = await R.placedPiece(uid);
      await R.drag(from, await R.cellScreen(uid, to));
      await wait(900);
      const now = await R.placedPiece(uid);
      ok('dragged to another place', !!now && (now.x !== was.x || now.z !== was.z), JSON.stringify({ was, now }));
    }
  }
  await tap(page.locator('.s-room__tab[data-tab="style"]'));
  await wait(400);
  await shot('style');
  for (const id of ['fe_rosas', 'gr_margaritas']) {
    await page.locator(`.s-room__tile[data-style="${id}"]`).scrollIntoViewIfNeeded();
    await tap(page.locator(`.s-room__tile[data-style="${id}"] button`));
    await wait(500);
  }
  const g = await garden();
  ok('fence and ground are on', g.wall === 'fe_rosas' && g.floor === 'gr_margaritas', JSON.stringify({ wall: g.wall, floor: g.floor }));
  await tap('¡Listo!');
  await wait(1300);
  await shot('garden-done');
  R.report();
}
