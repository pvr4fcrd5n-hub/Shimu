// Three players: the casitas on the island (roofs, labels, the empty fourth lot), a visit to a
// sibling's casita (the wave, "Su avance", fold and unfold, a Cariñito), leaving, and the sibling
// finding the visit note and the Cariñito in the Buzón. Real taps and real touches.
//   node tools/play.mjs --port <p> --scenario tools/scenarios/casita-visit.mjs --out <dir> [--preset tablet] [--time 21]
import { roomHelpers } from './casita-lib.mjs';

export default async function (api) {
  const { page, shot, tap, s, wait, log } = api;
  const R = roomHelpers(api);
  const ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) R.fails.push(name); };
  await wait(600);
  const ids = await s(x => {
    x.dev.newGame({ profiles: 3, names: ['Luna', 'Sol', 'Mar'], stages: ['peque', 'peque', 'grande'] });
    const order = x.store.get().order.slice();
    // Sol: a furnished room and a ¡Día completo! today
    x.actions.addRoutine('vacaciones');
    x.actions.selectProfile(order[1]);
    x.dev.furnish(14);
    const log = x.selectors.questLog(x.store.get(), x.app.game.env(), order[1]);
    for (const r of log.life) x.actions.completeQuest(r.quest.id);
    x.actions.approveAll();
    x.actions.claimDayComplete();
    x.actions.selectProfile(order[0]);
    x.ui.home();
    while (x.ui.get().moments.length) x.ui.nextMoment();
    return order;
  });
  await wait(1500);
  const houses = await s((x, me) => x.selectors.houses(x.store.get(), x.app.game.env(), me).map(h => ({ lot: h.lot, who: h.profile && h.profile.name, mine: h.mine, roof: h.roof, done: h.dayComplete })), ids[0]);
  log('houses', JSON.stringify(houses));
  ok('Sol\'s day is complete', houses[1].done === true);

  // ── the lots: look at them, check the labels by walking to each door ──
  const labels = {};
  for (const id of ['home', 'home_twin', 'home_3']) {
    await R.walkToLot(id);
    labels[id] = (await R.state()).near;
    await shot('lot-' + id);
  }
  ok('lot labels', labels.home === 'Mi casita' && labels.home_twin === 'Casita de Sol' && labels.home_3 === 'Casita de Mar', JSON.stringify(labels));
  // the fourth lot is empty: no casita to use, and you can walk right where the house would stand
  await s(x => x.world.walkTo({ x: -5.4, z: 13.6 }));
  await wait(800);
  let st = await R.state();
  ok('the empty lot is walkable and has no casita', Math.hypot(st.pos.x - -5.4, st.pos.z - 13.6) < 0.8 && !(st.near && /casita/i.test(st.near)), JSON.stringify({ pos: st.pos, near: st.near }));
  await shot('empty-lot');

  // ── visit Sol ──
  await R.walkToLot('home_twin');
  await tap('Entrar');
  await wait(300);
  ok('the curtain hides the way in', (await R.state()).curtain !== null);
  await R.waitRoom();
  st = await R.state();
  ok('visiting Sol', st.stack.join() === 'room:' + ids[1] && st.mode === 'room' && st.room.edit === false, JSON.stringify(st));
  await wait(600);
  await shot('visit');
  const toastText = await page.locator('.k-toast').allInnerTexts().catch(() => []);
  log('toasts:', JSON.stringify(toastText));
  ok('first visit of the day is told kindly', toastText.some(t => /visita/i.test(t)));
  ok('no decorating on a visit', (await page.getByRole('button', { name: 'Decorar' }).count()) === 0);
  ok('"Su avance" card', (await page.locator('.s-room__visit').count()) === 1 && (await page.locator('.s-room__chip--done').count()) === 1);

  // fold it down, then tap Sol in the room: it unfolds
  await tap(page.locator('.s-room__visit-head'));
  await wait(600);
  ok('the card folds', (await page.locator('.s-room__visit.is-folded').count()) === 1);
  await shot('visit-folded');
  // (the camera glides to the bigger free area first; Sol may be walking: try a few times)
  await wait(1500);
  await s(x => { window.__ev = []; for (const e of ['roomTap', 'label']) x.world.on(e, p => window.__ev.push([e, p])); });
  let unfolded = false;
  for (let i = 0; i < 4 && !unfolded; i++) {
    const owner = await s(x => { const v = x.world.debug.room(), o = v.debugInfo().owner; return o && v.screenOf(o.x, o.sitting ? 0.35 : 0.5, o.z); });
    if (owner) {
      const top = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? e.tagName + '.' + e.className : null; }, [owner.x, owner.y]);
      log('tap Sol at', Math.round(owner.x), Math.round(owner.y), 'on', top);
      await R.fingerTap(owner);
    }
    await wait(700);
    log('room events', await s(() => JSON.stringify(window.__ev.splice(0))));
    unfolded = (await page.locator('.s-room__visit.is-folded').count()) === 0;
  }
  ok('tapping Sol unfolds the card', unfolded);

  // a Cariñito
  await tap('Mandar un Cariñito');
  await wait(700);
  await shot('carinito-pick');
  await tap(page.locator('.s-room__msg').first());
  await wait(900);
  ok('Cariñito sent', (await page.locator('.s-room__sent').count()) === 1);
  await shot('carinito-sent');

  // leave
  await tap('Salir');
  await R.waitIsland();
  st = await R.state();
  ok('back on the island', st.stack.length === 0 && st.mode === 'explore', JSON.stringify(st));

  // a second visit today: no new note, no toast
  await R.walkToLot('home_twin');
  await tap('Entrar');
  await R.waitRoom();
  const toast2 = await page.locator('.k-toast').allInnerTexts().catch(() => []);
  ok('a second visit is just a visit', !toast2.some(t => /Viniste de visita/i.test(t)), JSON.stringify(toast2));
  ok('Cariñito already sent shows so', (await page.locator('.s-room__sent').count()) === 1);
  await tap('Salir');
  await R.waitIsland();

  // ── Sol finds the note and the Cariñito in the Buzón ──
  await s((x, id) => { x.actions.selectProfile(id); x.ui.home(); }, ids[1]);
  await wait(1500);
  await s(x => { while (x.ui.get().moments.length) x.ui.nextMoment(); });
  // Sol's first time today: Lumi's welcome; skip it with a tap
  if (await page.locator('.h-welcome').count()) { await tap('Saltar'); await wait(600); }
  await s(x => x.world.walkTo({ kind: 'spot', id: 'mailbox', service: 'mailbox' }, { interact: false }));
  await wait(700);
  await shot('sol-at-mailbox');
  await tap('Abrir', { exact: false });
  await wait(1200);
  await shot('sol-mail');
  const mail = await s((x, id) => x.store.get().profiles[id].mailbox.map(l => l.title), ids[1]);
  log('Sol\'s letters:', JSON.stringify(mail));
  ok('Sol has the visit note and the Cariñito', mail.includes('¡Tuviste visita!') && mail.some(t => /cariñito/i.test(t) || t === '¡Un cariñito!'), JSON.stringify(mail));
  R.report();
}
