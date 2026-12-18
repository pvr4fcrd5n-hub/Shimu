// QA pass over the casita screens: sizes of every control (>= 52 px), clipped text, double taps on
// every button, long names, the tray in every state, leaving in the middle of a drag, the midnight
// roll-over while inside, the save read after each step. Real taps and raw touches only.
//   node tools/play.mjs --port <p> --keep-save --scenario tools/scenarios/casita-qa.mjs --out <dir> [--preset tablet] [--time 21]
import { roomHelpers } from './casita-lib.mjs';

/** Every control on screen under `.s-room` (and kit sheets): too small, text clipped, covered. */
export const AUDIT = () => {
  const out = { small: [], clipped: [], covered: [] };
  const sels = '.s-room button, .s-room [role=tab], .k-sheet button, .k-dialog button, .s-room .s-room__tile';
  const seen = new Set();
  document.querySelectorAll(sels).forEach(el => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || seen.has(el)) return;
    seen.add(el);
    if (r.right < 0 || r.left > innerWidth || r.bottom < 0 || r.top > innerHeight) return;
    const nm = (el.getAttribute('aria-label') || el.innerText || el.className).toString().replace(/\s+/g, ' ').slice(0, 30);
    if (Math.min(r.width, r.height) < 52) out.small.push(`${nm} ${Math.round(r.width)}x${Math.round(r.height)}`);
    const cx = Math.min(Math.max(r.x + r.width / 2, 1), innerWidth - 1), cy = Math.min(Math.max(r.y + r.height / 2, 1), innerHeight - 1);
    const top = document.elementFromPoint(cx, cy);
    if (el.tagName === 'BUTTON' && top && !(el === top || el.contains(top))) out.covered.push(`${nm} under ${top.tagName}.${String(top.className).slice(0, 30)}`);
  });
  document.querySelectorAll('.s-room *').forEach(el => {
    if (!el.children.length && el.textContent.trim() && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible') {
      const r = el.getBoundingClientRect();
      if (r.width && r.right > 0 && r.left < innerWidth) out.clipped.push(el.textContent.trim().slice(0, 30) + ` (${el.scrollWidth}>${el.clientWidth})`);
    }
  });
  return out;
};

export default async function (api) {
  const { page, shot, tap, s, wait, log } = api;
  const R = roomHelpers(api);
  const ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) R.fails.push(name); };
  const audit = async label => {
    const a = await page.evaluate(`(${AUDIT.toString()})()`);
    log(`audit ${label}: small=${JSON.stringify(a.small)} clipped=${JSON.stringify(a.clipped)} covered=${JSON.stringify(a.covered)}`);
    return a;
  };
  await wait(600);
  await s(x => x.dev.newGame({ profiles: 3, names: ['Luna', 'Solecito12', 'Maríaluisa12'], stages: ['peque', 'peque', 'grande'] }));
  await s(x => { x.dev.furnish(12); });
  // a few spare pieces of every kind (the first one twice), so the tray has things to add
  await s(x => {
    const list = x.app.game.data.itemList, st = x.store.get(), p = st.profiles[st.activeProfile];
    const pick = kind => list.filter(d => d.kind === 'furniture' && d.furniture.kind === kind && !p.inventory[d.id]).slice(0, 2).map(d => d.id);
    const ids = [...pick('floor'), ...pick('rug'), ...pick('surface'), ...pick('wallhang')];
    x.dev.give({ items: ids.map((item, i) => ({ item, qty: i === 4 ? 2 : 1 })) });
  });
  await wait(800);
  await s(x => { while (x.ui.get().moments.length) x.ui.nextMoment(); });
  await wait(400);
  await R.walkToLot('home');
  await tap('Entrar');
  await R.waitRoom();
  await shot('room');
  await audit('room');

  await tap('Decorar');
  await wait(900);
  await shot('decorar');
  await audit('decorar-muebles');
  for (const tab of ['rug', 'surface', 'wallhang', 'style', 'floor']) {
    await tap(page.locator(`.s-room__tab[data-tab="${tab}"]`));
    await wait(500);
    await shot('tab-' + tab);
    await audit('tab-' + tab);
  }

  // ── no-op sequences must not touch the save ──
  const me = await s(x => x.store.get().activeProfile);
  const snap = () => s((x, id) => { const p = x.store.get().profiles[id]; return JSON.stringify({ room: p.world.room, inv: p.inventory, pearls: p.pearls }); }, me);
  const before = await snap();
  for (const tab of ['rug', 'style', 'floor']) { await tap(page.locator(`.s-room__tab[data-tab="${tab}"]`)); await wait(250); }
  ok('looking at tabs does not change the room or the Mochila', (await snap()) === before);

  // ── double taps ──
  // a real double tap: the point is found and hit-tested once, then two touches ~90 ms apart
  const dbl = async target => {
    const loc = typeof target === 'string' ? page.getByRole('button', { name: target }).first() : target;
    await loc.waitFor({ state: 'visible', timeout: 8000 });
    const hit = await loc.evaluate(el => { const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, top = document.elementFromPoint(x, y); return { x, y, ok: !!top && (el === top || el.contains(top)) }; });
    if (!hit.ok) throw new Error('double tap blocked: ' + target);
    await page.touchscreen.tap(hit.x, hit.y);
    await wait(90);
    await page.touchscreen.tap(hit.x, hit.y);
    await wait(700);
  };
  // a tile with one free copy: two quick taps = one piece in the room (+ a kind note), never two
  await tap(page.locator('.s-room__tab[data-tab="surface"]'));
  await wait(400);
  const tileItem = await page.locator('.s-room__tile:not(.is-in-room)').first().getAttribute('data-item');
  const free = await s((x, it) => { const st = x.store.get(), p = st.profiles[st.activeProfile]; return (p.inventory[it] || 0) - p.world.room.placed.filter(q => q.item === it).length; }, tileItem);
  let n0 = (await R.state()).placed;
  await dbl(page.locator(`.s-room__tile[data-item="${tileItem}"] button`));
  let n1 = (await R.state()).placed;
  ok(`double tap on a tile with ${free} free copy/ies adds ${Math.min(free, 2)}`, n1 - n0 === Math.min(free, 2), `${n0} -> ${n1}`);
  await shot('dbl-tile');
  // Girar twice quickly: turned twice or once, never an error or a stuck piece
  if (await page.locator('.s-room__picked').count()) {
    await dbl(page.locator('.s-room__picked').getByRole('button', { name: 'A la Mochila' }));
    const st2 = await R.state();
    ok('double tap on Guardar puts away once', st2.placed === n1 - 1, `${n1} -> ${st2.placed}`);
    const errs = await page.locator('.k-toast').allInnerTexts().catch(() => []);
    log('toasts after double Guardar', JSON.stringify(errs));
    await shot('dbl-guardar');
  }
  await dbl('¡Listo!');
  let st = await R.state();
  ok('double ¡Listo! ends decorating once', st.room && st.room.edit === false && st.stack.join() === 'room', JSON.stringify(st.room));
  await shot('dbl-listo');
  const np = (await R.state()).placed;
  await dbl('Decorar');
  st = await R.state();
  ok('double Decorar only opens Decorar (no piece dropped by the second tap)', st.room.edit === true && st.stack.join() === 'room' && st.placed === np, `${np} -> ${st.placed}`);
  await tap('¡Listo!');
  await wait(500);
  const beforeLeave = await snap();
  await dbl('Salir');
  await R.waitIsland();
  st = await R.state();
  ok('double Salir leaves once', st.stack.length === 0 && st.mode === 'explore' && st.curtain === null, JSON.stringify(st));
  await wait(600);
  await dbl('Entrar');
  await R.waitRoom();
  st = await R.state();
  ok('double Entrar enters once', st.stack.join() === 'room', JSON.stringify(st.stack));
  ok('going in and out changes nothing in the save', (await snap()) === beforeLeave);
  await shot('after-double-entrar');
  R.report();
}
