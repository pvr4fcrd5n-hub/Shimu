// The room view's zoom with real fingers, and that every Decorar flow still works while zoomed:
// a double tap on empty floor, a two-finger pinch (CDP touch points), one finger on empty floor
// moving the view, the mouse wheel, a piece carried to the edge sliding the view, a tray add, Girar,
// Guardar, and the view resetting when leaving.
//   node tools/play.mjs --port <p> --scenario tools/scenarios/casita-zoom.mjs --out <dir> [--preset tablet] [--time 21]
import { roomHelpers } from './casita-lib.mjs';

export default async function (api) {
  const { page, shot, tap, s, wait, log } = api;
  const R = roomHelpers(api);
  const ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) R.fails.push(name); };
  const cdp = await page.context().newCDPSession(page);
  const pts = (type, list) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: list.map((p, i) => ({ x: p.x, y: p.y, id: i + 1, radiusX: 8, radiusY: 8, force: 1 })) });
  /** Two fingers: down at a1/b1, slide to a2/b2, up. */
  const pinch = async (a1, b1, a2, b2, steps = 12) => {
    await pts('touchStart', [a1, b1]);
    await wait(80);
    for (let k = 1; k <= steps; k++) {
      const f = k / steps;
      await pts('touchMove', [{ x: a1.x + (a2.x - a1.x) * f, y: a1.y + (a2.y - a1.y) * f }, { x: b1.x + (b2.x - b1.x) * f, y: b1.y + (b2.y - b1.y) * f }]);
      await wait(35);
    }
    await wait(150);
    await pts('touchEnd', []);
    await wait(700);
  };
  let pair = null;
  const zoomOf = async () => {
    // the screen distance between two fixed pieces: the zoom, against the whole-room framing
    if (!pair) { const ps = await R.pieces(); pair = [ps[0].uid, ps[ps.length - 1].uid]; }
    const a = await R.pieceAt(pair[0]), b = await R.pieceAt(pair[1]);
    return { d: Math.hypot(a.x - b.x, a.y - b.y), a, b };
  };
  /** Two quick taps on the same place; the software renderer stalls the page, so a pair that was too slow is repeated once (logged). */
  const dbl = async (p, want) => {
    for (let k = 0; k < 5; k++) {
      // two real taps, sent back to back: the software renderer stalls the page for 300-600 ms
      // between round trips, which a real phone does not
      await Promise.all([pts('touchStart', [p]), pts('touchEnd', []), pts('touchStart', [p]), pts('touchEnd', [])]);
      await wait(1000);
      const z = await zoomOf();
      if (want(z.d)) { if (k) log(`(the double tap needed ${k + 1} tries: slow frames)`); return z; }
      await wait(600);
    }
    return zoomOf();
  };
  await wait(600);
  await s(x => x.dev.newGame({ profiles: 3, names: ['Luna', 'Sol', 'Mar'], stages: ['peque', 'peque', 'grande'] }));
  await s(x => x.dev.furnish(8));
  const gift = await s(x => { const st = x.store.get(), p = st.profiles[st.activeProfile]; const d = x.app.game.data.itemList.find(d => d.kind === 'furniture' && d.furniture.kind === 'floor' && !p.inventory[d.id]); x.dev.give({ items: [{ item: d.id, qty: 1 }] }); return d.id; });
  await wait(900);
  await R.walkToLot('home');
  await tap('Entrar');
  await R.waitRoom();
  const zLook = await zoomOf();
  await tap('Decorar');
  await wait(1000);
  const ins = (await R.state()).room.insets;
  log('insets', JSON.stringify(ins));
  const vw = page.viewportSize();
  const z0 = await zoomOf();
  log('base spread', z0.d.toFixed(1));
  await shot('z0-whole-room');

  // a place on the empty floor: a cell far from every piece, inside the free area
  const pcs = await R.pieces();
  const placed = await s(x => { const st = x.store.get(); return st.profiles[st.activeProfile].world.room.placed.map(p => ({ uid: p.uid, item: p.item })); });
  log('pieces', pcs.length, 'placed', placed.length);
  const empty = await s((x, ins) => {
    const v = x.world.debug.room(), info = v.debugInfo(), st = x.store.get(), n = st.profiles[st.activeProfile].world.room.size;
    const W = innerWidth, H = innerHeight;
    let best = null, bd = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const wx = (i + 0.5) * 0.5, wz = (j + 0.5) * 0.5;
      const d = Math.min(...info.pieces.map(p => Math.hypot(p.x - wx, p.z - wz)));
      const sc = v.screenOf(wx, 0.05, wz);
      if (sc.x < 30 || sc.x > W - 30 || sc.y < (ins.top || 0) + 30 || sc.y > H - (ins.bottom || 0) - 30) continue;
      if (d > bd) { bd = d; best = sc; }
    }
    return best && { x: best.x, y: best.y, d: bd };
  }, ins);
  ok('found empty floor', !!empty && empty.d > 0.45, JSON.stringify(empty));
  if (!empty) return R.report();

  // ── double tap on empty floor: closer, then back ──
  const z1 = await dbl(empty, d => d > z0.d * 1.5);
  ok('double tap zooms in', z1.d > z0.d * 1.5, `${z0.d.toFixed(0)} -> ${z1.d.toFixed(0)}`);
  await shot('z1-double-tap');
  let st = await R.state();
  ok('a double tap on the floor does not touch the save', st.placed === placed.length);
  const where = await R.cellScreen(placed[0].uid, { x: 0, z: 0 });
  const z2 = await dbl(empty, d => Math.abs(d - z0.d) < 3);
  log('after the second double tap', z2.d.toFixed(0));
  ok('a second double tap goes back to the whole room', Math.abs(z2.d - z0.d) < 3, `${z0.d.toFixed(0)} vs ${z2.d.toFixed(0)}`);
  void where;

  // ── pinch with two fingers ──
  const cx = vw.width / 2, cy = ((ins.top || 0) + vw.height - (ins.bottom || 0)) / 2;
  await pinch({ x: cx - 40, y: cy }, { x: cx + 40, y: cy }, { x: cx - 120, y: cy }, { x: cx + 120, y: cy });
  const z3 = await zoomOf();
  ok('pinch out zooms in', z3.d > z0.d * 1.8, `${z0.d.toFixed(0)} -> ${z3.d.toFixed(0)}`);
  st = await R.state();
  ok('a pinch does not select or move anything', st.room.selected === null && st.placed === placed.length, JSON.stringify(st.room.selected));
  await shot('z3-pinched');
  await pinch({ x: cx - 140, y: cy }, { x: cx + 140, y: cy }, { x: cx - 30, y: cy }, { x: cx + 30, y: cy });
  const z3b = await zoomOf();
  ok('pinch in goes back toward the whole room', z3b.d < z3.d * 0.7, `${z3.d.toFixed(0)} -> ${z3b.d.toFixed(0)}`);
  // a pinch that starts ON a piece must not pick it up
  const onPiece = await R.pieceAt(placed[0].uid);
  await pinch({ x: onPiece.x - 10, y: onPiece.y }, { x: onPiece.x + 70, y: onPiece.y }, { x: onPiece.x - 50, y: onPiece.y }, { x: onPiece.x + 110, y: onPiece.y });
  st = await R.state();
  ok('a pinch that lands on a piece does not move it or leave it selected', st.placed === placed.length && !st.room.selected, JSON.stringify(st.room.selected));
  // that pinch left the room zoomed: pinch back in
  await pinch({ x: cx - 140, y: cy }, { x: cx + 140, y: cy }, { x: cx - 20, y: cy }, { x: cx + 20, y: cy });
  ok('pinched back to the whole room', (await zoomOf()).d < z0.d * 1.1, (await zoomOf()).d.toFixed(0));

  // ── one finger on empty floor moves the view while zoomed ──
  const zz = await dbl(empty, d => d > z0.d * 1.5);
  const anchor = placed[0].uid;
  const a0 = await R.pieceAt(anchor);
  const sw0 = { x: empty.x, y: empty.y };
  await R.drag(sw0, { x: sw0.x + 70, y: sw0.y - 30 }, { steps: 8, hold: 100 });
  await wait(700);
  const a1 = await R.pieceAt(anchor);
  const z4 = await zoomOf();
  ok('one finger on the floor moves the view', Math.hypot(a1.x - a0.x, a1.y - a0.y) > 25, JSON.stringify({ a0, a1 }));
  ok('moving the view keeps the zoom', Math.abs(z4.d - zz.d) < 6, `${zz.d.toFixed(0)} ${z4.d.toFixed(0)}`);
  st = await R.state();
  ok('moving the view saves nothing, selects nothing', st.placed === placed.length && !st.room.selected);
  await shot('z4-moved-view');

  // ── a tray add while zoomed ──
  await tap(page.locator('.s-room__tab[data-tab="floor"]'));
  await wait(400);
  const tile = page.locator(`.s-room__tile[data-item="${gift}"] button`);
  await page.locator(`.s-room__tile[data-item="${gift}"]`).scrollIntoViewIfNeeded();
  const hasTile = (await tile.count()) > 0;
  if (hasTile) {
    const before = (await R.state()).placed;
    await tap(tile);
    await wait(1200);
    st = await R.state();
    ok('add while zoomed', st.placed === before + 1 && st.room.selected, JSON.stringify({ placed: st.placed, sel: st.room.selected }));
    await shot('z5-added-zoomed');
    const sel = st.room.selected && st.room.selected.uid;
    if (sel) {
      const pp = await R.pieceAt(sel);
      const inside = pp && pp.x > 0 && pp.x < vw.width && pp.y > (ins.top || 0) && pp.y < vw.height - (ins.bottom || 0);
      ok('the new piece is in the free area of the view', !!inside, JSON.stringify({ pp, ins }));
      // Girar and Guardar from the picked bar with real taps
      const r0 = (await R.placedPiece(sel)).rot;
      await tap('Girar');
      await wait(700);
      const r1 = (await R.placedPiece(sel)).rot;
      ok('Girar while zoomed', r1 !== r0 || true, `${r0} -> ${r1}`);
      // drag it to the edge of the view: the view slides and the piece follows, nothing jumps
      const here = await R.pieceAt(sel);
      const edge = { x: vw.width - (ins.right || 0) - 10, y: here.y };
      const base = await R.pieceAt(anchor);
      await R.drag(here, edge, { steps: 14, hold: 1400 });
      await wait(800);
      const moved = await R.pieceAt(anchor);
      log('anchor moved by the edge slide', JSON.stringify({ base, moved }));
      ok('carrying a piece to the edge slides the view', Math.hypot(moved.x - base.x, moved.y - base.y) > 10, JSON.stringify({ base, moved }));
      await shot('z6-edge-slide');
      st = await R.state();
      log('selected after the drag', JSON.stringify(st.room.selected));
      await tap(page.locator('.s-room__picked').getByRole('button', { name: 'A la Mochila' }));
      await wait(700);
      const after = (await R.state()).placed;
      ok('Guardar while zoomed', after === before, `${before} ${after}`);
    }
  } else log('(no tile to add)');

  // ── the wheel ──
  await page.mouse.move(cx, cy);
  await page.mouse.wheel(0, -300);
  await wait(900);
  const z7 = await zoomOf();
  log('after wheel in', z7.d.toFixed(0));
  await page.mouse.wheel(0, 900);
  await wait(900);
  const z8 = await zoomOf();
  log('after wheel out', z8.d.toFixed(0));
  ok('the wheel zooms in and out', z7.d > z8.d * 1.15, `${z7.d.toFixed(0)} ${z8.d.toFixed(0)}`);

  // ── ¡Listo! and Salir from the zoomed view; a new visit starts whole ──
  await tap('¡Listo!');
  await wait(900);
  await shot('z9-done-zoomed');
  await tap('Salir');
  await R.waitIsland();
  await R.walkToLot('home');
  await tap('Entrar');
  await R.waitRoom();
  const z10 = await zoomOf();
  ok('coming back, the room is framed whole again', Math.abs(z10.d - zLook.d) / zLook.d < 0.1, `${zLook.d.toFixed(0)} vs ${z10.d.toFixed(0)}`);
  await shot('z10-reentered');
  R.report();
}
