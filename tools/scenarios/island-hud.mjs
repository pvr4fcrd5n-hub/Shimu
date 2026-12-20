// The island's own controls (the HUD) with the real world behind them, at the size the play tool
// was started with: every piece stays on the screen, nothing stands in front of the player, and
// every button keeps its 52 px. It walks through the states of the next-step card (the daily
// gift, a short chore, a long chore that the parents check, a lesson, ¡Día completo!), the action
// button next to a friend and the English word bubble, and saves a picture of each.
// Run it with the 3D world (no --stub): the pictures are for looking.
//
//   node tools/play.mjs --port 5173 --scenario tools/scenarios/island-hud.mjs --out <dir> --size 667x375 --time 11
//   HUD_SAFE=1 node tools/play.mjs ... --size 844x390     (with the notch and home bar of a phone held sideways)
export default async function ({ page, shot, s, wait, log }) {
  const size = page.viewportSize();
  const rects = () => page.evaluate(() => {
    const q = sel => { const el = document.querySelector(sel); if (!el || !el.firstElementChild) return null; const r = el.firstElementChild.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; };
    const one = sel => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; };
    return { word: one('.h-word'), tl: q('.k-hudlayer__tl'), tr: q('.k-hudlayer__tr'), card: q('.k-hudlayer__card'), dock: q('.k-hudlayer__dock'), action: q('.k-hudlayer__action'), tip: (() => { const e = document.querySelector('.h-tip'); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; })() };
  });
  // the player: the camera aims 0.6 above the feet and shows that point 7% of the height under the middle
  const me = { l: size.width / 2 - 34, r: size.width / 2 + 34, t: size.height * 0.57 - 46, b: size.height * 0.57 + 30 };
  let bad = 0;
  const look = async name => {
    await wait(700);
    const r = await rects();
    const out = [];
    for (const [k, v] of Object.entries(r)) {
      if (!v) continue;
      if (v[0] < 0 || v[1] < 0 || v[2] > size.width || v[3] > size.height) out.push(`${k} leaves the screen ${JSON.stringify(v)}`);
      if (v[0] < me.r && v[2] > me.l && v[1] < me.b && v[3] > me.t) out.push(`${k} is in front of the player ${JSON.stringify(v)}`);
    }
    bad += out.length;
    await shot(name);
    log((out.length ? 'BAD ' : 'ok  ') + name + ' ' + JSON.stringify(r) + (out.length ? ' :: ' + out.join(' | ') : ''));
  };
  const small = [];
  const targets = async name => {
    const t = await page.evaluate(() => [...document.querySelectorAll('.k-hudlayer button')].map(b => { const r = b.getBoundingClientRect(); const grow = b.classList.contains('k-chip') ? 8 : 0; return [(b.getAttribute('aria-label') || b.textContent || '').trim().slice(0, 24), Math.round(r.width) + grow, Math.round(r.height) + grow]; }).filter(x => x[1] && (x[1] < 52 || x[2] < 52)));
    if (t.length) { small.push(name + ': ' + JSON.stringify(t)); bad += t.length; }
  };

  // HUD_SAFE=1: the notch and the home bar of a phone held sideways (47 px at the sides, 21 px below)
  if (process.env.HUD_SAFE) await page.addStyleTag({ content: ':root{--safe-l:47px !important;--safe-r:47px !important;--safe-b:21px !important;}' });
  await s(x => x.dev.newGame({ profiles: 3, names: ['Luna', 'Sol', 'Mar'], stages: ['peque', 'peque', 'grande'] }));
  await wait(2500);
  await s(x => { x.actions.setBeat('intro'); x.ui.home(); while (x.ui.get().moments.length) x.ui.nextMoment(); });
  await wait(800);
  await look('gift-card');
  await targets('gift-card');

  // two chores from a parent: a short one, and a long one that the parents check
  await s(x => {
    x.actions.claimDailyGift();
    x.actions.addTask({ title: 'Tender la cama' });
    x.actions.addTask({ title: 'Guardar mis juguetes en la caja', needsApproval: true });
    x.ui.home(); while (x.ui.get().moments.length) x.ui.nextMoment();
  });
  await wait(900);
  await s(x => { x.ui.home(); while (x.ui.get().moments.length) x.ui.nextMoment(); });
  await look('chore-card');
  await targets('chore-card');

  // next to a friend: the action button
  await s(x => { void x.world.walkTo({ kind: 'npc', id: 'mimi' }, { interact: false }); });
  for (let i = 0; i < 24; i++) { await wait(500); if (await s(x => !!x.ui.get().near)) break; }
  await wait(900);
  await look('near-friend');
  await targets('near-friend');

  // an English word pops up over the island
  await s(x => x.ui.set({ word: { id: 999, es: 'la mariposa', en: 'butterfly' } }));
  await look('word');
  await targets('word');
  await s(x => x.ui.set({ word: null }));

  // the long chore (parents check it)
  const hasCard = await page.locator('.k-hudlayer__card').first().isVisible().catch(() => false);
  const tick = async () => { if (hasCard) await page.getByRole('button', { name: '¡Ya lo hice!' }).first().tap(); else await s(x => { const st = x.store.get(); const p = st.profiles[st.activeProfile]; const q = p.day.quests.find(q => q.kind === 'life' && q.status === 'open'); if (q) x.actions.completeQuest(q.id); }); };
  await tick();
  await wait(300);
  await look('chore-done-note');
  await wait(1600);
  await look('chore-long');
  await tick().catch(() => log('no second chore button'));
  await wait(1900);
  await s(x => { x.ui.home(); while (x.ui.get().moments.length) x.ui.nextMoment(); });
  await look('after-chores');
  await targets('after-chores');

  // no lessons today: the island quest with its progress bar, then walking
  await s(x => { const st = x.store.get(); x.actions.setStudyPlan(st.activeProfile, { sessionsPerDay: 0 }); x.ui.home(); while (x.ui.get().moments.length) x.ui.nextMoment(); });
  await wait(700);
  await look('island-quest');
  await s(x => { void x.world.walkTo({ kind: 'npc', id: 'tito' }, { interact: false }); });
  await wait(1200);
  await look('walking');
  if (small.length) log('SMALL TARGETS ' + small.join(' || '));
  log(`TOTAL ${bad} finding(s)`);
  if (bad) throw new Error(`${bad} finding(s) on the island's controls`);
}
