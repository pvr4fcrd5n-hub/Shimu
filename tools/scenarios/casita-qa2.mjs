// QA pass 2: the back key and Android back inside a casita (¡Listo! first, then the clouds and out),
// the midnight roll-over while inside (looking and decorating), leaving in the middle of a drag, a
// visit to a sibling with a 12-letter name (title, card, sheet, toast).
//   node tools/play.mjs --port <p> --keep-save --scenario tools/scenarios/casita-qa2.mjs --out <dir> [--preset tablet] [--time 21]
import { roomHelpers } from './casita-lib.mjs';
import { AUDIT } from './casita-qa.mjs';

export default async function (api) {
  const { page, shot, tap, s, wait, log } = api;
  const R = roomHelpers(api);
  const ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) R.fails.push(name); };
  const audit = async label => { const a = await page.evaluate(`(${AUDIT.toString()})()`); log(`audit ${label}: small=${JSON.stringify(a.small)} clipped=${JSON.stringify(a.clipped)} covered=${JSON.stringify(a.covered)}`); return a; };
  const cdp = await page.context().newCDPSession(page);
  /** A real, trusted Escape key (what the back key does on a tablet with a keyboard / Android back). */
  const escape = async () => { for (const type of ['keyDown', 'keyUp']) await cdp.send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await wait(700); };
  await wait(600);
  const ids = await s(x => {
    x.dev.newGame({ profiles: 3, names: ['Luna', 'Solecito12', 'Maríaluisa12'], stages: ['peque', 'peque', 'grande'] });
    const order = x.store.get().order.slice();
    x.dev.furnish(14);
    x.actions.selectProfile(order[2]); x.dev.furnish(10);
    x.actions.selectProfile(order[0]); x.ui.home();
    while (x.ui.get().moments.length) x.ui.nextMoment();
    return order;
  });
  await wait(1200);
  const me = ids[0];
  const snap = () => s((x, id) => { const p = x.store.get().profiles[id]; return JSON.stringify({ room: p.world.room, inv: p.inventory }); }, me);

  // ── the back key ──
  await R.walkToLot('home');
  await tap('Entrar');
  await R.waitRoom();
  await escape();
  ok('Escape in the room leaves behind the clouds', (await R.state()).curtain !== null || (await R.state()).stack.length === 0);
  await R.waitIsland();
  let st = await R.state();
  ok('…and the player is at the door', st.stack.length === 0 && st.mode === 'explore' && Math.hypot(st.pos.x + 12, st.pos.z - 8) < 0.7, JSON.stringify(st.pos));
  await wait(500);
  await tap('Entrar');
  await R.waitRoom();
  await tap('Decorar');
  await wait(800);
  await escape();
  st = await R.state();
  ok('Escape while decorating = ¡Listo!', st.stack.join() === 'room' && st.room.edit === false, JSON.stringify(st.room));
  await escape();
  await R.waitIsland();
  st = await R.state();
  ok('a second Escape leaves', st.stack.length === 0, JSON.stringify(st.stack));
  // Android back (popstate)
  await tap('Entrar');
  await R.waitRoom();
  await page.evaluate(() => history.back());
  await wait(500);
  await R.waitIsland();
  st = await R.state();
  ok('Android back leaves the casita', st.stack.length === 0 && st.mode === 'explore', JSON.stringify(st));
  // back with the Guardar todo question open closes the question only
  await tap('Entrar');
  await R.waitRoom();
  await tap('Decorar');
  await wait(800);
  await tap('Guardar todo');
  await wait(500);
  await escape();
  st = await R.state();
  ok('Escape with a question open closes only the question', st.stack.join() === 'room' && st.room.edit === true && (await page.getByText('¿Guardar todos los muebles?').count()) === 0, JSON.stringify(st.room));
  // back over the wardrobe goes back to the room, not out
  await tap('¡Listo!');
  await wait(600);
  await tap('Ropa');
  await wait(1200);
  await escape();
  st = await R.state();
  ok('Escape over Ropa returns to the room', st.stack.join() === 'room', JSON.stringify(st.stack));

  // ── midnight while inside, looking ──
  const before = await snap();
  await s(x => x.dev.advanceDays(1));
  await wait(1500);
  st = await R.state();
  ok('midnight while looking: still in the room, mode room', st.stack.join() === 'room' && st.mode === 'room', JSON.stringify(st));
  await shot('midnight-look');
  await audit('midnight-look');
  ok('midnight does not touch the room', (await snap()) === before);
  // ── midnight while decorating ──
  await tap('Decorar');
  await wait(800);
  await s(x => x.dev.advanceDays(1));
  await wait(1500);
  st = await R.state();
  ok('midnight while decorating: still decorating', st.stack.join() === 'room' && st.room.edit === true && st.mode === 'room', JSON.stringify(st));
  await shot('midnight-edit');
  // the standing piece nearest the front of the room (nothing stands in front of it: a finger gets it)
  const uid = await s(x => {
    const st = x.store.get(), room = st.profiles[st.activeProfile].world.room, defs = x.app.game.data.itemList;
    const stand = room.placed.filter(p => { const d = defs.find(q => q.id === p.item); return d && d.furniture && (d.furniture.kind === 'floor' || d.furniture.kind === 'surface'); });
    stand.sort((a, b) => (b.x + b.z) - (a.x + a.z));
    return stand.map(p => p.uid);
  }).then(async uids => {
    // not a piece the owner's own critter stands in front of: the critter wins the touch there
    // (engine request: in Decorar a finger should get the piece, see the review report)
    const owner = await s(x => { const v = x.world.debug.room(), o = v.debugInfo().owner; return o ? v.screenOf(o.x, 0.3, o.z) : null; });
    for (const u of uids) { const a = await R.pieceAt(u); if (!owner || Math.hypot(a.x - owner.x, a.y - owner.y) > 50) return u; }
    return uids[0];
  });
  // ── a drag after the roll-over still works ──
  const pc = await R.placedPiece(uid);
  const target = await R.freeSpotFor(uid, 2.5);
  if (target) {
    await R.drag(await R.pieceAt(uid), await R.cellScreen(uid, target));
    await wait(900);
    const p = await R.placedPiece(uid);
    ok('drag after midnight saves', p && p.x === target.x && p.z === target.z, JSON.stringify({ was: pc, now: p, target }));
  }

  // ── leaving in the middle of a drag: finger down on a piece, moving, and the back key pressed ──
  {
    const touch = async (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1, radiusX: 8, radiusY: 8, force: 1 }] });
    const t2 = await R.freeSpotFor(uid, 4);
    const was = await R.placedPiece(uid);
    const a = await R.pieceAt(uid);
    const b = t2 ? await R.cellScreen(uid, t2) : { x: a.x + 40, y: a.y + 20 };
    await touch('touchStart', a.x, a.y);
    await wait(80);
    for (let k = 1; k <= 6; k++) { await touch('touchMove', a.x + (b.x - a.x) * k / 12, a.y + (b.y - a.y) * k / 12); await wait(40); }
    await escape(); // ¡Listo! while the finger is still down
    await shot('mid-drag-listo');
    await escape(); // and out
    await touch('touchMove', b.x, b.y);
    await wait(100);
    await touch('touchEnd');
    await R.waitIsland();
    st = await R.state();
    const now = await R.placedPiece(uid);
    ok('leaving mid-drag: out on the island, no half-moved piece', st.stack.length === 0 && st.mode === 'explore' && now && (now.x === was.x && now.z === was.z || (now.x === t2?.x && now.z === t2?.z)), JSON.stringify({ was, now, stack: st.stack }));
    await shot('mid-drag-island');
  }

  // ── a visit with a 12-letter name ──
  await R.walkToLot('home_3');
  const near = (await R.state()).near;
  ok('label with a 12-letter name is the name alone (the pill is short)', near === 'Maríaluisa12', near);
  await shot('island-long-label');
  await tap('Entrar');
  await R.waitRoom();
  await wait(700);
  await shot('visit-long');
  await audit('visit-long');
  await tap('Mandar un Cariñito');
  await wait(700);
  await shot('visit-long-sheet');
  await audit('visit-long-sheet');
  const msgs = page.locator('.s-room__msg');
  // a double tap on a message sends one Cariñito, not two
  {
    const box = await msgs.first().boundingBox();
    const x0 = box.x + box.width / 2, y0 = box.y + box.height / 2;
    await page.touchscreen.tap(x0, y0); await wait(80); await page.touchscreen.tap(x0, y0); await wait(900);
  }
  const mails = await s((x, id) => x.store.get().profiles[id].mailbox.filter(l => /cari/i.test(l.title)).length, ids[2]);
  ok('a double tap on a message sends one Cariñito', mails === 1, String(mails));
  await shot('visit-long-sent');
  const toastTxt = await page.locator('.k-toast').allInnerTexts().catch(() => []);
  log('toasts', JSON.stringify(toastTxt));
  await tap('Salir');
  await R.waitIsland();
  R.report();
}
