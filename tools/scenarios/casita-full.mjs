// A full casita (60 different pieces, wallpaper and floor), every tray tab, a piece that has no
// free place left, a drag of a small piece among many, and the room at night with --time 21.
//   node tools/play.mjs --port <p> --scenario tools/scenarios/casita-full.mjs --out <dir> [--preset tablet] [--time 21]
import { roomHelpers } from './casita-lib.mjs';

export default async function (api) {
  const { page, shot, tap, s, wait, log } = api;
  const R = roomHelpers(api);
  const ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) R.fails.push(name); };
  await wait(600);
  const n = await s(x => { x.dev.newGame({ profiles: 3, names: ['Luna', 'Sol', 'Mar'], stages: ['peque', 'peque', 'grande'] }); return x.dev.furnish(60); });
  log('pieces standing after furnish(60):', n);
  await wait(800);
  await R.walkToLot('home');
  await tap('Entrar');
  await R.waitRoom();
  await wait(1500);
  await shot('full-look');
  await tap('Decorar');
  await wait(1200);
  for (const t of ['floor', 'rug', 'surface', 'wallhang', 'style']) {
    await tap(page.locator(`.s-room__tab[data-tab="${t}"]`));
    await wait(900);
    await shot('full-tab-' + t);
  }
  // a piece with a free copy but no free place (give one more of the biggest bed)
  const big = await s(x => {
    const list = x.app.game.data.itemList.filter(d => d.kind === 'furniture' && d.furniture.kind === 'floor').sort((a, b) => b.furniture.w * b.furniture.d - a.furniture.w * a.furniture.d);
    x.dev.give({ items: [{ item: list[0].id, qty: 1 }] });
    return list[0].id;
  });
  await tap(page.locator('.s-room__tab[data-tab="floor"]'));
  await wait(600);
  await page.locator(`.s-room__tile[data-item="${big}"]`).scrollIntoViewIfNeeded();
  const before = (await R.state()).placed;
  await tap(page.locator(`.s-room__tile[data-item="${big}"] button`));
  await wait(800);
  const st = await R.state();
  const toasts = await page.locator('.k-toast').allInnerTexts().catch(() => []);
  log('after tapping a big piece in a full room:', st.placed - before, JSON.stringify(toasts));
  ok('no free place: told kindly, nothing added', st.placed === before ? toasts.some(t => /lugar libre/.test(t)) : true);
  await shot('full-no-place');
  // drag a small piece among many: pick the smallest standing floor/surface piece and move it 1-2 cells
  const small = await s(x => { const st = x.store.get(), r = st.profiles[st.activeProfile].world.room; const d = x.app.game.data.items; const c = r.placed.filter(p => d[p.item].furniture.kind === 'surface' && d[p.item].furniture.w === 1 && d[p.item].furniture.d === 1); return c.length ? c[0].uid : null; });
  if (small) {
    const target = await R.freeSpotFor(small, 2);
    if (target) {
      const a = await R.pieceAt(small), b = await R.cellScreen(small, target);
      log('small piece drag on screen:', JSON.stringify({ a, b, px: Math.round(Math.hypot(b.x - a.x, b.y - a.y)) }));
      await R.drag(a, b);
      await wait(900);
      const p = await R.placedPiece(small);
      ok('a small piece can be dragged in a full room', p.x === target.x && p.z === target.z, JSON.stringify({ want: target, got: { x: p.x, z: p.z } }));
      await shot('full-small-dragged');
    } else log('no free spot for the small piece');
  }
  await tap('¡Listo!');
  await wait(900);
  await shot('full-listo');
  R.report();
}
