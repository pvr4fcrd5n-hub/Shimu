// Every screen, one after another, at the size the play tool was started with: lists the controls
// that the screen edge (or a box that clips them) cuts off with no way to scroll to them (CUT), and
// the boxes whose content came out wider than they are (WIDE), and saves a picture of each screen. It also opens a sibling's room right after the own one (two rooms
// mounted at once froze the page once).
// The list finds what cannot be reached; the pictures are for looking (make a contact sheet).
//
//   node tools/play.mjs --port 5173 --scenario tools/scenarios/screens-sweep.mjs --out <dir> --preset phone-land
//   node tools/play.mjs ... --size 667x375        (a small phone held sideways)
//   SWEEP_ONLY='title|parent' node tools/play.mjs ...   only the screens whose picture name matches
//
// The lesson's question kinds have their own scenario (lesson-widgets.mjs); run it at the same size.
export default async function ({ page, shot, s, wait, log }) {
  let bad = 0;
  // What is left of every control after the screen edge and every ancestor that clips: a control
  // that loses more than 2 px with no way to scroll that way is listed (which way, and how much).
  const cutOff = () => page.evaluate(() => {
    const vw = innerWidth, vh = innerHeight, out = [];
    for (const el of document.querySelectorAll('button,[role=button],[role=tab],[role=radio],[role=switch],a[href],input,select,textarea')) {
      const r = el.getBoundingClientRect(), st = getComputedStyle(el);
      if (!r.width || !r.height || st.visibility === 'hidden' || st.display === 'none' || +st.opacity === 0) continue;
      if (el.closest('[inert],[aria-hidden="true"],[hidden],.is-leaving')) continue;
      let l = r.left, t = r.top, rt = r.right, b = r.bottom, sx = false, sy = false;
      for (let p = el.parentElement; p; p = p.parentElement) {
        const ps = getComputedStyle(p), pr = p.getBoundingClientRect();
        if (/(auto|scroll)/.test(ps.overflowX) && p.scrollWidth > p.clientWidth + 1) sx = true;
        if (/(auto|scroll)/.test(ps.overflowY) && p.scrollHeight > p.clientHeight + 1) sy = true;
        if (ps.overflowX !== 'visible' && !sx) { l = Math.max(l, pr.left); rt = Math.min(rt, pr.right); }
        if (ps.overflowY !== 'visible' && !sy) { t = Math.max(t, pr.top); b = Math.min(b, pr.bottom); }
      }
      if (!sx) { l = Math.max(l, 0); rt = Math.min(rt, vw); }
      if (!sy) { t = Math.max(t, 0); b = Math.min(b, vh); }
      const lostX = Math.round(r.width - Math.max(0, rt - l)), lostY = Math.round(r.height - Math.max(0, b - t));
      if (lostX <= 2 && lostY <= 2) continue;
      const label = (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 36);
      out.push(`"${label}" [${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}]${lostX > 2 ? ` -${lostX}px wide` : ''}${lostY > 2 ? ` -${lostY}px tall` : ''}`);
    }
    return out;
  });
  // Boxes that scroll sideways. The ones meant to (tab strips, shelves of tiles, the room tray) are
  // known by class; any other is content that came out wider than its box, which the list above
  // cannot see (a box that overflows sideways counts as "can be scrolled to").
  const SIDEWAYS_OK = /k-tabs|k-seg|__shelf|__strip|__scroller|__rail|s-parent__nav|s-map__grid|t-cards|s-lsn/;
  const sideways = () => page.evaluate(okSrc => {
    const ok = new RegExp(okSrc), out = [];
    for (const el of document.querySelectorAll('body *')) {
      if (el.scrollWidth <= el.clientWidth + 2 || !el.clientWidth) continue;
      const st = getComputedStyle(el);
      if (!/(auto|scroll)/.test(st.overflowX) || st.visibility === 'hidden') continue;
      if (el.closest('[inert],[aria-hidden="true"],[hidden],.is-leaving')) continue;
      const cls = typeof el.className === 'string' ? el.className : '';
      if (ok.test(cls)) continue;
      out.push(`${el.tagName.toLowerCase()}.${cls.trim().split(/\s+/).slice(0, 3).join('.')} +${el.scrollWidth - el.clientWidth}px`);
    }
    return out;
  }, process.env.SWEEP_SIDEWAYS_ALL ? '^$' : SIDEWAYS_OK.source); // SWEEP_SIDEWAYS_ALL=1 lists the known ones too
  const only = process.env.SWEEP_ONLY ? new RegExp(process.env.SWEEP_ONLY) : null;
  const wanted = name => !only || only.test(name);
  // `open` only notes which screen comes next; `check` opens it when its picture is wanted, so a
  // filter (SWEEP_ONLY) skips the screens it leaves out instead of photographing the island.
  // (celebrations queued by the seeding or by a screen, an island opening at 12 stars for one, would cover the next screens: skip them)
  let next = null;
  const open = (id, props) => { next = { id, props: props ?? {} }; };
  const openNow = (id, props) => s((x, a) => { x.ui.home(); while (x.ui.get().moments.length) x.ui.nextMoment(); x.ui.open(a.id, a.props); }, { id, props: props ?? {} });
  const check = async (name, ms = 900) => {
    const todo = next;
    next = null;
    if (!wanted(name)) return;
    if (todo) await openNow(todo.id, todo.props);
    await wait(ms);
    const cut = await cutOff();
    const wide = await sideways();
    await shot(name);
    bad += cut.length + wide.length;
    log((cut.length ? 'CUT ' : 'ok  ') + name + (cut.length ? ': ' + cut.join(' | ') : ''));
    if (wide.length) log('WIDE ' + name + ': ' + wide.join(' | '));
  };
  const press = async (loc, after = 500) => { try { await loc.first().tap({ timeout: 3000 }); await wait(after); return true; } catch { return false; } };

  // a family of three with something in every screen
  await s(x => x.dev.newGame({ profiles: 3, names: ['Luna', 'Sol', 'Mar'], stages: ['peque', 'peque', 'grande'] }));
  await wait(1500);
  const who = await s(x => {
    x.actions.setPin('1234');
    x.dev.give({ pearls: 900, stars: 60, boxes: ['small', 'medium', 'big'] });
    x.dev.furnish(14);
    const st = x.store.get();
    return { order: st.order, pack: x.dev.study.plan()[0]?.packId ?? null };
  });
  await wait(600);
  await s(x => { x.ui.home(); while (x.ui.get().moments.length) x.ui.nextMoment(); });
  await check('00-island', 2500);

  await open('title', { reason: 'switch' }); await check('01-title');
  await open('creator', {}); await check('02-creator');
  if (wanted('02-creator') && await press(page.getByRole('button', { name: /Siguiente|Continuar/ }))) await check('02b-creator-next');
  await open('menu'); await check('03-menu');
  for (const tab of ['life', 'island', 'study']) { await open('quests', { tab }); await check('04-quests-' + tab); }
  await open('wardrobe'); await check('05-wardrobe', 1800);
  for (const tab of ['finds', 'seeds', 'boxes', 'other']) { await open('bag', { tab }); await check('06-bag-' + tab); }
  for (const tab of ['finds', 'collections', 'stickers']) { await open('album', { tab }); await check('07-album-' + tab); }
  await open('box'); await check('08-box', 1500);
  await open('map'); await check('09-map');
  for (const tab of ['buy', 'furniture', 'sell']) { await open('shop', { tab }); await check('10-shop-' + tab, tab === 'furniture' ? 1800 : 900); }
  if (wanted('10b-shop-piece')) {
    await openNow('shop', { tab: 'furniture' }); await wait(1200);
    if (await press(page.locator('.s-shop__card--piece'), 900)) await check('10b-shop-piece', 900); else log('?? no furniture card to tap');
  }
  for (const tab of ['styles', 'expand']) { await open('workshop', { tab }); await check('10c-workshop-' + tab, 1500); }
  if (wanted('10d-workshop-style')) {
    await openNow('workshop', { tab: 'styles' }); await wait(1200);
    if (await press(page.locator('.s-wk__card'), 900)) await check('10d-workshop-style', 900); else log('?? no wallpaper card to tap');
  }
  await open('talk', { npc: 'castor' }); await check('10e-talk-castor', 2200);
  await open('boutique'); await check('11-boutique');
  await open('premios'); await check('12-premios');
  await open('mail'); await check('13-mail');
  await open('mail', { compose: true }); await check('13b-mail-compose');
  await open('lighthouse'); await check('14-lighthouse');
  await open('friends'); await check('15-friends');
  await open('talk', { npc: 'tula' }); await check('16-talk-tula', 2200);
  await open('talk', { npc: 'tito' }); await check('16b-talk-tito', 2200);
  await open('visitor', { profile: who.order[1] }); await check('17-visitor', 1500);
  await open('garden', { plot: 'plot_1' }); await check('18-garden', 1500);
  await open('room'); await check('19-room', 2500);
  await open('room', { edit: true }); await check('19b-room-edit', 2500);
  await open('room', { owner: who.order[1] }); await check('19c-room-visit', 2500);
  await open('pinata'); await check('20-pinata', 1500);
  await open('rosca'); await check('21-rosca', 1500);
  await open('settings'); await check('22-settings');
  await open('telescope'); await check('23-telescope', 1500);
  if (who.pack && wanted('24-lesson')) { await s((x, packId) => { x.ui.home(); x.dev.lesson({ packId }); }, who.pack); await check('24-lesson', 1500); }

  // the full-screen celebrations
  const me = who.order[0];
  const moments = [
    { type: 'level_up', profile: me, level: 5, reward: { pearls: 40, boxes: ['small'] } },
    { type: 'day_complete', profile: me, reward: { pearls: 30, stars: 1, boxes: ['small'] } },
    { type: 'island_unlocked', profile: me, island: 'cumbre' },
    { type: 'collection_complete', profile: me, collection: 'col_cozy' },
    { type: 'friend_level', profile: me, npc: 'tula', level: 3 },
    { type: 'streak', profile: me, days: 7, milestone: true },
    { type: 'team_goal', profile: me, milestone: 'team100', reward: { boxes: ['big'] } },
  ];
  for (const m of moments) {
    if (!wanted('30-moment-' + m.type)) continue;
    await s((x, ev) => { x.ui.home(); while (x.ui.get().moments.length) x.ui.nextMoment(); x.ui.pushMoment(ev); }, m);
    await check('30-moment-' + m.type, 1600);
  }
  await s(x => { while (x.ui.get().moments.length) x.ui.nextMoment(); });

  // Zona de papás: the gate, then every page
  if (!wanted('40-parent')) { log(bad ? `TOTAL: ${bad} finding(s)` : 'TOTAL: nothing cut off'); return; }
  await openNow('parent', { page: 'home' }); await check('40-parent-gate');
  for (const d of '1234') await press(page.locator('.k-pin__key').filter({ hasText: new RegExp(`^${d}$`) }), 200);
  await check('41-parent-home');
  const pages = await page.locator('.s-parent nav button, .s-parent [role=tab], .s-parent__nav button').allInnerTexts().catch(() => []);
  log('parent pages: ' + JSON.stringify(pages.map(t => t.trim().replace(/\s+/g, ' '))));
  for (const name of ['Tareas', 'Estudio', 'Aprobar', 'Premios', 'Cartas', 'Jugadores', 'Familia', 'Opciones', 'Respaldo']) {
    const ok = await press(page.locator('.s-parent').getByRole('button', { name: new RegExp('^' + name) }).or(page.locator('.s-parent').getByRole('tab', { name: new RegExp('^' + name) })));
    if (ok) await check('42-parent-' + name.toLowerCase()); else log('?? no parent page button "' + name + '"');
  }
  log(bad ? `TOTAL: ${bad} finding(s)` : 'TOTAL: nothing cut off');
}
