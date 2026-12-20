// Pesca at the Isla Shimu pier, with real taps (works with and without --stub).
//   node tools/play.mjs --port <p> [--stub] --scenario tools/scenarios/fishing.mjs --out <dir> [--preset phone|tablet|phone-land]
// New game → walk to the pier → the HUD offers "Pescar" → one full catch with a picture in each state
// (ready, wait, bite, reel, card) → the catch is in the Mochila and one pip is marked → an early tap
// during the wait goes back to ready and loses nothing → the other two catches → reopening shows the
// empty state. ONLY_CARD=1: just play one catch and take the card picture (for other screen sizes).
const SPOT = 'sh_fish_pier';
const TARGET = { kind: 'spot', id: SPOT, service: 'fishing' };

export default async function ({ page, shot, tap, s, wait, log }) {
  const fails = [];
  const ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) fails.push(name); };
  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 120000 });
  await s(x => x.dev.newGame({ profiles: 1, names: ['Luna'] }));
  await wait(800);
  const stub = await page.evaluate(() => new URLSearchParams(location.search).has('stub'));

  const info = () => s((x, spot) => {
    const st = x.store.get(), env = x.app.game.env();
    const f = x.selectors.fishing(st, env, st.activeProfile, spot);
    const p = st.profiles[st.activeProfile];
    return { left: f.left, slots: f.slots.map(q => ({ item: q.item, caught: q.caught, inBag: p.inventory[q.item] || 0 })), stack: x.ui.get().stack.map(e => e.id) };
  }, SPOT);
  const state = () => page.evaluate(() => document.querySelector('.s-fish')?.getAttribute('data-state') ?? null);
  const waitState = (want, timeout = 12000) => page.waitForFunction(w => w.includes(document.querySelector('.s-fish')?.getAttribute('data-state')), [want].flat(), { timeout });
  const btn = page.locator('.s-fish__btn');
  const caughtPips = () => page.locator('.s-fish__pip.is-caught').count();

  // ── walk to the pier: the HUD offers "Pescar" ──
  const school = await info();
  ok('three fish at the pier today', school.slots.length === 3 && school.left === 3, JSON.stringify(school.slots.map(q => q.item)));
  const open = async () => {
    await s(x => x.ui.home());
    await s(x => x.dev.teleport(0.5, 28.0));
    await wait(stub ? 300 : 1500);
    // the stub world never says what is near: tell the HUD the way the real world does
    if (stub) await s((x, t) => x.ui.set({ near: { target: t, label: 'Lugar de pesca' } }), TARGET);
    const offered = await page.getByRole('button', { name: 'Pescar' }).first().isVisible({ timeout: 6000 }).catch(() => false);
    if (offered) await tap('Pescar', { after: 600 });
    if (!(await info()).stack.includes('fishing')) await s((x, t) => x.world.walkTo(t, { interact: true }), TARGET); // the stub's useNearest is a no-op
    await page.waitForSelector('.s-fish[data-state]', { timeout: 8000 });
    return offered;
  };
  ok('the HUD offers "Pescar"', await open());
  await waitState(['ready']);
  ok('opens in ready with "Lanzar"', (await state()) === 'ready' && await page.getByRole('button', { name: 'Lanzar' }).isVisible());
  ok('the hint says how', await page.getByText('Toca Lanzar para pescar.').isVisible());
  ok('no fish name before the catch', !(await Promise.all(school.slots.map(q => s((x, id) => document.body.innerText.includes(x.app.game.data.items[id].name), q.item)))).some(Boolean));
  await shot('ready');

  /** One full catch: cast, wait, the bite, pulls until the card. */
  const catchOne = async (pics) => {
    // a slow software-rendered picture can eat the whole bite window: the fish lets go, the tap then
    // counts as an early pull (→ ready) and nothing is lost, so cast again without the pictures
    for (let attempt = 0; attempt < 4; attempt++) {
      const pic = pics && attempt === 0;
      await tap(btn, { after: 100 });
      await waitState(['wait']);
      if (attempt === 0) ok('wait hint', await page.getByText('Espera a que el flotador se hunda').isVisible());
      if (pic) await shot('wait');
      await waitState(['bite'], 12000);
      if (pic) await shot('bite');
      if (attempt === 0) ok('bite: the button says ¡Jala!', await page.getByRole('button', { name: '¡Jala!' }).isVisible());
      await tap(btn, { after: 120 });
      if ((await state()) !== 'ready') break;
      log(`  (the bite was missed while taking a picture: casting again, attempt ${attempt + 2})`);
    }
    let n = 0;
    if (pics && (await state()) === 'reel') await shot('reel');
    while ((await state()) === 'reel' && n++ < 12) {
      if (await btn.count() === 0) break;
      const busy = await page.evaluate(() => document.querySelector('.s-fish__hint')?.textContent === '¡Lo sacaste!');
      if (busy) break;
      await tap(btn, { after: 140 });
    }
    await waitState(['card'], 6000);
    await wait(700);
  };

  await catchOne(!process.env.ONLY_CARD);
  await shot('card');
  let st = await info();
  const got = st.slots.filter(q => q.caught);
  ok('one catch, in the Mochila', got.length === 1 && got[0].inBag === 1, JSON.stringify(st.slots));
  ok('the pips show one caught', (await caughtPips()) === 1);
  ok('the card shows the name and "Pesca: N de M"', await page.getByText(await s((x, id) => x.app.game.data.items[id].name, got[0].item)).first().isVisible() && await page.getByText(/Pesca: \d+ de \d+/).isVisible());
  ok('"¡Nuevo!" on a first catch', await page.getByText('¡Nuevo!').isVisible());
  const cardOk = await page.evaluate(() => {
    const vis = el => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight + 0.5 && r.right <= innerWidth + 0.5; };
    return [...document.querySelectorAll('.s-fish__actions button')].every(vis) && vis(document.querySelector('.s-fish__card'));
  });
  ok('the card and its buttons fit on screen', cardOk);
  if (process.env.ONLY_CARD) { if (fails.length) throw new Error('FAILED: ' + fails.join(', ')); return; }

  await tap('¡Otra vez!', { after: 500 });
  ok('¡Otra vez! → ready', (await state()) === 'ready');

  // ── an early tap during the wait: back to ready, nothing lost ──
  await tap(btn, { after: 100 });
  await waitState(['wait']);
  await tap(btn, { after: 400 });
  ok('early tap → ready', (await state()) === 'ready' && await page.getByText('Todavía no picaba').isVisible());
  st = await info();
  ok('the early tap lost no fish', st.left === 2, String(st.left));
  await shot('early-tap');

  // ── the other two ──
  await catchOne(false);
  await tap('¡Otra vez!', { after: 500 });
  await catchOne(false);
  st = await info();
  ok('all three caught and in the Mochila', st.left === 0 && st.slots.every(q => q.inBag >= 1), JSON.stringify(st.slots));
  ok('last card says "Listo" (no ¡Otra vez!)', await page.getByRole('button', { name: 'Listo' }).isVisible() && !(await page.getByRole('button', { name: '¡Otra vez!' }).count()));
  await shot('last-card');
  await tap('Listo', { after: 700 });
  ok('Listo closes', !(await info()).stack.length);

  // ── reopen: empty ──
  await open();
  await waitState(['empty']);
  ok('empty state', await page.getByText('Ya pescaste todo aquí por hoy. ¡Mañana habrá más!').isVisible() && !(await btn.count()));
  await shot('empty');
  await tap('Listo', { after: 600 });
  ok('Listo closes the empty state', !(await info()).stack.length);

  if (fails.length) throw new Error('FAILED: ' + fails.join(', '));
}
