// Mi casita with real taps and real touches: walk to my casita, enter behind the clouds, decorate
// (a piece from every tray tab, drag to a free place, drag onto another piece: it glides back, turn,
// put away, wallpaper and floor, Guardar todo, ¡Listo!), Ropa and back, leave, reload: the room is
// as it was. Run at phone and tablet, by day and at night (--time 21). Needs --keep-save (the
// browser context starts empty anyway; without it nothing is stored and the reload check fails):
//   node tools/play.mjs --port <p> --keep-save --scenario tools/scenarios/casita-own.mjs --out <dir> [--preset tablet] [--time 21]
import { roomHelpers } from './casita-lib.mjs';

export default async function (api) {
  const { page, shot, tap, s, wait, log } = api;
  const R = roomHelpers(api);
  const ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) R.fails.push(name); };
  await wait(600);
  await s(x => x.dev.newGame({ profiles: 3, names: ['Luna', 'Sol', 'Mar'], stages: ['peque', 'peque', 'grande'] }));
  // a few new things of every kind (one of them twice), a wallpaper and a floor
  const gift = await s(x => {
    const list = x.app.game.data.itemList;
    const st = x.store.get(), p = st.profiles[st.activeProfile];
    const pick = kind => list.filter(d => d.kind === 'furniture' && d.furniture.kind === kind && !p.inventory[d.id]).sort((a, b) => a.rarity - b.rarity || a.id.localeCompare(b.id)).slice(0, 2).map(d => d.id);
    const g = { floor: pick('floor'), rug: pick('rug'), surface: pick('surface'), wallhang: pick('wallhang'), wall: list.find(d => d.kind === 'wall').id, floorStyle: list.find(d => d.kind === 'floor').id };
    x.dev.give({ items: [...g.floor, ...g.rug, ...g.surface, ...g.wallhang, g.wall, g.floorStyle].map((item, i) => ({ item, qty: i === 0 ? 2 : 1 })) });
    return g;
  });
  log('gift', JSON.stringify(gift));
  await wait(800);

  // ── walk to my casita and go in ──
  await R.walkToLot('home');
  const near = (await R.state()).near;
  ok('my casita is labelled "Mi casita"', near === 'Mi casita', near);
  await shot('near-casita');
  await tap('Entrar');
  await wait(300);
  ok('the curtain hides the way in', (await R.state()).curtain !== null);
  await R.waitRoom();
  let st = await R.state();
  ok('room open, world in room mode', st.stack.join() === 'room' && st.mode === 'room', JSON.stringify(st));
  await shot('room-look');

  // ── Decorar ──
  await tap('Decorar');
  await wait(900);
  st = await R.state();
  ok('decorating', st.room.edit === true && st.placed === 5);
  await shot('decorar-start');

  // a piece from every furniture tab
  const added = {};
  for (const [kind, label] of [['floor', 'Muebles'], ['rug', 'Tapetes'], ['surface', 'Adornos'], ['wallhang', 'Pared']]) {
    await tap(page.locator(`.s-room__tab[data-tab="${kind}"]`));
    await wait(500);
    const item = gift[kind][0];
    const before = (await R.state()).placed;
    await page.locator(`.s-room__tile[data-item="${item}"]`).scrollIntoViewIfNeeded(); // (a swipe along the row)
    await tap(page.locator(`.s-room__tile[data-item="${item}"] button`));
    await wait(1100);
    st = await R.state();
    added[kind] = st.room.selected && st.room.selected.uid;
    ok(`add from ${label}`, st.placed === before + 1 && st.room.selected && st.room.selected.item === item, JSON.stringify({ placed: st.placed, sel: st.room.selected }));
    await shot('added-' + kind);
  }
  // the first floor piece was given twice: one copy is still free (×1 left, so no "×" and not "En tu cuarto")
  await tap(page.locator('.s-room__tab[data-tab="floor"]'));
  await wait(400);
  const capFloor = await page.locator(`.s-room__tile[data-item="${gift.floor[0]}"] .s-room__tile-cap`).innerText({ timeout: 2000 }).catch(() => '?');
  log('caption of the twice-owned piece after placing one:', capFloor);

  // ── drag the new floor piece to a free place (real finger on the canvas) ──
  const mover = added.floor;
  const target = await R.freeSpotFor(mover, 2.5);
  if (target) {
    const a = await R.pieceAt(mover);
    const b = await R.cellScreen(mover, target);
    await R.drag(a, b);
    await wait(900);
    const p = await R.placedPiece(mover);
    ok('drag to a free place saves it', p && p.x === target.x && p.z === target.z, JSON.stringify({ want: target, got: p }));
    await shot('dragged');
  } else ok('drag to a free place saves it', false, 'no free spot found');

  // ── drag it onto the bed: it glides back and nothing changes ──
  {
    const bed = await s(x => { const st = x.store.get(); return st.profiles[st.activeProfile].world.room.placed.find(p => /bed/.test(p.item)).uid; });
    const before = await R.placedPiece(mover);
    const a = await R.pieceAt(mover), b = await R.pieceAt(bed);
    await R.drag(a, b, { hold: 400 });
    await wait(1100);
    const after = await R.placedPiece(mover);
    const shown = await R.pieceAt(mover);
    ok('drop on another piece glides back', after && before && after.x === before.x && after.z === before.z && Math.hypot(shown.x - a.x, shown.y - a.y) < 6, JSON.stringify({ before, after, a, shown }));
    await shot('glided-back');
  }
  // the hint is gone after the first drag
  ok('first-time hint gone after a drag', (await page.locator('.s-room__tip').count()) === 0);

  // ── turn it (Girar) ──
  {
    await s((x, uid) => x.world.roomSelect(uid), mover); // pick it (a tap is tested by the engine's own room-touch tool)
    await wait(400);
    const before = await R.placedPiece(mover);
    await tap('Girar');
    await wait(900);
    const after = await R.placedPiece(mover);
    ok('Girar turns the piece', after && after.rot !== before.rot, JSON.stringify({ before: before.rot, after: after && after.rot }));
    await shot('turned');
  }
  // a wall piece: no Girar
  {
    await s((x, uid) => x.world.roomSelect(uid), added.wallhang);
    await wait(500);
    ok('a wall piece shows no Girar', (await page.getByRole('button', { name: 'Girar' }).count()) === 0);
    await shot('wall-picked');
  }
  // ── Guardar: back to the tray ──
  {
    await s((x, uid) => x.world.roomSelect(uid), mover);
    await wait(400);
    const before = (await R.state()).placed;
    await tap(page.locator('.s-room__picked').getByRole('button', { name: 'A la Mochila' }));
    await wait(900);
    st = await R.state();
    ok('Guardar puts it away', st.placed === before - 1 && !st.room.selected && !(await R.placedPiece(mover)), JSON.stringify(st.room));
    await shot('stored');
  }

  // ── Estilo: wallpaper and floor ──
  await tap(page.locator('.s-room__tab[data-tab="style"]'));
  await wait(600);
  await shot('estilo');
  await tap(page.locator(`.s-room__tile[data-style="${gift.wall}"] button`));
  await wait(700);
  await page.locator(`.s-room__tile[data-style="${gift.floorStyle}"]`).scrollIntoViewIfNeeded();
  await tap(page.locator(`.s-room__tile[data-style="${gift.floorStyle}"] button`));
  await wait(900);
  st = await R.state();
  ok('wallpaper and floor applied', st.wall === gift.wall && st.floor === gift.floorStyle, JSON.stringify({ wall: st.wall, floor: st.floor }));
  await shot('styled');
  const grow = await page.locator('.s-room__grow').innerText().catch(() => '');
  log('grow card:', grow.replace(/\s+/g, ' '));

  // ── Guardar todo (with its confirm) ──
  await tap('Guardar todo');
  await wait(500);
  await shot('guardar-todo-ask');
  await tap('Sí, guardar');
  await wait(900);
  st = await R.state();
  ok('Guardar todo empties the room', st.placed === 0, String(st.placed));
  await shot('empty-room');
  // put two back so the room is not bare, then ¡Listo!
  await tap(page.locator('.s-room__tab[data-tab="floor"]'));
  await wait(400);
  await page.locator(`.s-room__tile[data-item="${gift.floor[0]}"]`).scrollIntoViewIfNeeded();
  await tap(page.locator(`.s-room__tile[data-item="${gift.floor[0]}"] button`));
  await wait(900);
  await tap(page.locator('.s-room__tab[data-tab="rug"]'));
  await wait(400);
  await page.locator(`.s-room__tile[data-item="${gift.rug[0]}"]`).scrollIntoViewIfNeeded();
  await tap(page.locator(`.s-room__tile[data-item="${gift.rug[0]}"] button`));
  await wait(900);
  await tap('¡Listo!');
  await wait(800);
  st = await R.state();
  ok('¡Listo! ends decorating', st.room.edit === false && st.placed === 2, JSON.stringify(st.room));
  await shot('listo');

  // ── tap a piece outside Decorar: its word ──
  {
    const uid = await s(x => { const st = x.store.get(); return st.profiles[st.activeProfile].world.room.placed[0].uid; });
    const p = await R.pieceAt(uid);
    await R.fingerTap(p);
    await wait(700);
    const word = await s(x => x.ui.get().word);
    ok('tapping a piece shows its word', !!word && (await page.locator('.h-word').count()) === 1, JSON.stringify(word));
    await shot('word');
  }

  // ── Ropa over the room, and back ──
  await tap('Ropa');
  await wait(1200);
  st = await R.state();
  ok('Ropa opens over the room', st.stack.join() === 'room,wardrobe' && st.mode === 'wardrobe', JSON.stringify(st));
  await shot('ropa');
  await tap('Cerrar');
  await wait(1200);
  st = await R.state();
  const shownPieces = (await R.pieces()).length;
  ok('back from Ropa: the room is there and right', st.stack.join() === 'room' && st.mode === 'room' && shownPieces === st.placed, JSON.stringify({ st, shownPieces }));
  await shot('back-from-ropa');

  // ── Salir: back at the door ──
  const me = await s(x => x.store.get().activeProfile);
  const snapshot = await s((x, id) => JSON.stringify(x.store.get().profiles[id].world.room), me);
  await tap('Salir');
  await wait(300);
  ok('the curtain hides the way out', (await R.state()).curtain !== null);
  await R.waitIsland();
  st = await R.state();
  ok('back on the island at the door', st.stack.length === 0 && st.mode === 'explore' && Math.hypot(st.pos.x - -12.2, st.pos.z - 7.6) < 0.6, JSON.stringify(st.pos));
  await shot('back-on-island');

  // ── reload: the room is as it was ──
  await s(x => x.app.game.flush());
  const url = page.url().replace('&fresh=1', '').replace('fresh=1&', '');
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 90000 });
  await wait(1500);
  const after = await s((x, id) => { const p = x.store.get().profiles[id]; return p ? JSON.stringify(p.world.room) : null; }, me);
  ok('after a reload the room is as it was', after === snapshot, after === snapshot ? '' : `${snapshot} → ${after}`);
  await shot('after-reload');
  R.report();
}
