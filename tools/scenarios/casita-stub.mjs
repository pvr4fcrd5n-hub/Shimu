// The room screen without 3D (?stub=1): nothing may crash; the tray, Girar, Guardar and Estilo work
// (the stub world keeps the same placing rules). Also a visit, so "Su avance" renders without 3D.
//   node tools/play.mjs --port <p> --scenario tools/scenarios/casita-stub.mjs --out <dir> [--preset tablet]
export default async function ({ page, shot, tap, s, wait, log }) {
  const fails = [];
  const ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) fails.push(name); };
  await page.goto(page.url().replace('?', '?stub=1&'), { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
  await wait(500);
  const room = () => s(x => { const st = x.store.get(), p = st.profiles[st.activeProfile]; const u = x.ui.get(); return { stack: u.stack.map(e => e.id), edit: u.room && u.room.edit, selected: u.room && u.room.selected, placed: p.world.room.placed.map(q => ({ uid: q.uid, item: q.item, rot: q.rot })), wall: p.world.room.wall, floor: p.world.room.floor }; });
  const ids = await s(x => {
    x.dev.newGame({ profiles: 2, names: ['Luna', 'Sol'] });
    const list = x.app.game.data.itemList;
    const st = x.store.get(), p = st.profiles[st.activeProfile];
    const f = list.filter(d => d.kind === 'furniture' && d.furniture.kind === 'floor' && !p.inventory[d.id])[0].id;
    const w = list.find(d => d.kind === 'wall').id;
    x.dev.give({ items: [{ item: f, qty: 1 }, { item: w, qty: 1 }] });
    return { order: st.order.slice(), f, w };
  });
  // use the casita spot (the stub's walkTo with interact fires the spot, as a tap on the island would)
  await s(x => x.world.walkTo({ kind: 'spot', id: 'home', service: 'home' }, { interact: true }));
  await wait(1800);
  let r = await room();
  ok('the casita spot opens the room', r.stack.join() === 'room', JSON.stringify(r.stack));
  await shot('stub-room');
  await tap('Decorar');
  await wait(600);
  await shot('stub-decorar');
  await tap(page.locator(`.s-room__tile[data-item="${ids.f}"] button`));
  await wait(600);
  r = await room();
  const added = r.placed.find(q => q.item === ids.f);
  ok('tray adds a piece', !!added, JSON.stringify(r.placed.length));
  await s((x, uid) => x.world.roomSelect(uid), added.uid);
  await wait(400);
  await shot('stub-picked');
  await tap('Girar');
  await wait(500);
  r = await room();
  ok('Girar works without 3D', r.placed.find(q => q.uid === added.uid).rot !== added.rot);
  await tap(page.locator('.s-room__picked').getByRole('button', { name: 'A la Mochila' }));
  await wait(500);
  r = await room();
  ok('Guardar works without 3D', !r.placed.some(q => q.uid === added.uid));
  await tap(page.locator('.s-room__tab[data-tab="style"]'));
  await wait(400);
  await tap(page.locator(`.s-room__tile[data-style="${ids.w}"] button`));
  await wait(500);
  r = await room();
  ok('Estilo works without 3D', r.wall === ids.w);
  await shot('stub-estilo');
  await tap(page.locator('.s-room__tab[data-tab="wallhang"]'));
  await wait(400);
  ok('an empty tab says where things come from', (await page.locator('.s-room__empty').count()) === 1);
  await shot('stub-empty-tab');
  await tap('¡Listo!');
  await wait(400);
  await tap('Salir');
  await wait(1600);
  r = await room();
  ok('Salir goes back to the island', r.stack.length === 0);
  // a visit without 3D
  await s((x, id) => x.ui.open('room', { owner: id }), ids.order[1]);
  await wait(900);
  ok('a visit renders without 3D', (await page.locator('.s-room__visit').count()) === 1);
  await shot('stub-visit');
  log(fails.length ? `${fails.length} FAILED: ${fails.join(' | ')}` : 'all checks passed');
  if (fails.length) throw new Error('checks failed');
}
