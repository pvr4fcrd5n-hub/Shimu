// Carrera de Planetitas, whole: its table, the card, a race with right and wrong answers, the end, and another one.
//   node tools/play.mjs --port <p> --scenario tools/scenarios/race.mjs --out <dir> --stub [--preset phone|tablet|phone-land]
// New game → the HUD offers "Carreras" → Castor's card → the closed planets → a cart is bought → "¡A correr!" →
// 3, 2, 1, ¡YA! → seven questions (WRONG=2 of them on the wrong lane) → the pause asks, and going on goes on →
// the turbo → the end card: place, stars, prize, what was missed → "Otra carrera" → leaving half-way pays nothing.
// Without --stub it is the short one in 3D: the card, the start, the first question, and out again. FULL=1 plays that
// one to the end (fast) and starts another. CALM=1 asks for less movement.
export default async function ({ page, shot, tap, s, wait, log }) {
  const fails = [];
  const ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) fails.push(name); };
  const stub = page.url().includes('stub=1'), wrongs = Math.min(6, Math.max(0, Number(process.env.WRONG ?? 2)));
  if (process.env.CALM) await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 120000 });
  await s(x => x.dev.newGame({ profiles: 1, names: ['Luna'] }));
  await wait(700);
  await s(x => x.dev.give({ pearls: 400 }));
  await s(x => {
    window.__said = []; window.__cues = []; window.__sounds = [];
    const say = x.app.audio.say.bind(x.app.audio), sfx = x.app.audio.sfx.bind(x.app.audio), cue = x.world.race.bind(x.world);
    x.app.audio.say = (t, l, o) => { window.__said.push(`${l}:${t}`); return say(t, l, o); };
    x.app.audio.sfx = (n, o) => { window.__sounds.push(n); return sfx(n, o); };
    x.world.race = c => { window.__cues.push(c.op); return cue(c); };
  });
  const info = () => s(x => { const st = x.store.get(), pid = st.activeProfile, p = st.profiles[pid], r = x.selectors.race(st, x.app.game.env(), pid); return { races: r.races, stars: r.stars, cart: r.cart, pay: r.pay, open: r.planets.filter(d => d.open).map(d => d.id), pearls: p.wallet.pearls, stack: x.ui.get().stack.map(e => e.id), walk: x.ui.get().walk }; });
  const view = () => page.evaluate(() => ({ ...document.querySelector('.s-race')?.dataset }));
  const phase = p => page.waitForFunction(q => document.querySelector('.s-race')?.dataset.phase === q, p, { timeout: 60000 });
  /** Everything that can be tapped is on the screen, at least 52 px and not covered; no small text; nothing cut. */
  const layout = async (name, scroll = false) => {
    const bad = await page.evaluate(scroll => {
      const out = [], text = b => (b.getAttribute('aria-label') || b.textContent).slice(0, 30);
      const vis = [...document.querySelectorAll('.s-race button:not(.s-race__skip), .k-modal button')].filter(b => b.getBoundingClientRect().width > 0 && !b.closest('.s-race__missed'));
      for (const b of vis) { const r = b.getBoundingClientRect(); if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) out.push(`${text(b)} is cut`); if (Math.min(r.width, r.height) < 51.5) out.push(`${text(b)} is ${Math.round(r.width)}x${Math.round(r.height)}`); }
      for (const [i, a] of vis.entries()) for (const b of vis.slice(i + 1)) { const p = a.getBoundingClientRect(), q = b.getBoundingClientRect(); if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 4 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 4) out.push(`${text(a)} over ${text(b)}`); }
      const card = document.querySelector('.s-race__card'); if (!scroll && card && card.scrollHeight > card.clientHeight + 1 && getComputedStyle(card).overflowY !== 'visible') out.push(`the card scrolls (${card.scrollHeight} > ${card.clientHeight})`);
      if (card && card.getBoundingClientRect().top < 0) out.push('the card is too tall');
      for (const sel of ['.s-race__ask', '.s-race__place', '.s-race__stop', '.s-race__track', '.s-race__power']) { const r = document.querySelector(sel)?.getBoundingClientRect(); if (r && (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight)) out.push(`${sel} is cut`); }
      const over = (a, b) => { const p = document.querySelector(a)?.getBoundingClientRect(), q = document.querySelector(b)?.getBoundingClientRect(); if (p && q && Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1) out.push(`${a} over ${b}`); };
      over('.s-race__ask', '.s-race__place'); over('.s-race__ask', '.s-race__stop'); over('.s-race__ask', '.s-race__power'); over('.s-race__ask', '.s-race__road'); over('.s-race__track', '.s-race__place'); over('.s-race__track', '.s-race__stop');
      for (const e of document.querySelectorAll('.s-race__chip b, .s-race__name b, .s-race__prompt b, .k-btn__label')) if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth) out.push(`"${e.textContent}" does not fit`);
      for (const e of document.querySelectorAll('.s-race *')) if ([...e.childNodes].some(c => c.nodeType === 3 && c.data.trim()) && !e.closest('[aria-hidden="true"]') && parseFloat(getComputedStyle(e).fontSize) < 16.9) out.push(`small text "${e.textContent.slice(0, 20)}"`);
      return [...new Set(out)];
    }, scroll);
    ok(`layout: ${name}`, bad.length === 0, bad.join(' · '));
  };
  const said = () => page.evaluate(() => window.__said.splice(0));

  // ── the table, the card ──
  await s(x => x.dev.teleport(4, -7.4)); await wait(1500);
  if (stub) await s(x => x.world.fire('interact', { target: { kind: 'spot', id: 'sh_race', service: 'race' } }));
  else {
    await shot('spot');
    ok('the HUD offers "Carreras" at the globe', await page.getByRole('button', { name: 'Carreras' }).first().isVisible({ timeout: 6000 }).catch(() => false));
    await tap('Carreras', { after: 300 });
  }
  await phase('card');
  await page.waitForFunction(() => window.__shimu.ui.get().curtain === null, null, { timeout: 60000 });
  await wait(stub ? 700 : 2500);
  await layout('the card'); await shot('card');
  ok('Castor tells how to steer the first time', (await said()).some(t => t.includes('cambiar de carril')));
  const before = await info();
  ok('one planet open, the first cart', before.open.length === 1 && before.cart === 'cajon', before.open.join());
  await tap('Planeta anterior', { after: stub ? 300 : 6000 });
  ok('a closed planet says what opens it', (await page.locator('.s-race__closed').innerText()).includes('9 estrellas') && !(await page.getByRole('button', { name: '¡A correr!' }).isVisible().catch(() => false)));
  await layout('a closed planet'); await shot('closed');
  await tap('Planeta siguiente', { after: stub ? 300 : 6000 });
  await page.locator('[data-cart="taza"]').click(); await wait(300);
  await layout('a cart for sale'); await shot('cart-for-sale');
  await page.locator('.s-race__about button').click(); await wait(500);
  const bought = await info();
  ok('the cart costs what it said and is driven', bought.cart === 'taza' && bought.pearls === before.pearls - 120, `${bought.cart} ${before.pearls} → ${bought.pearls}`);
  await shot('cart-bought');

  // ── the race ──
  /** Drive to the lane of the right answer (or to another one), and wait for the bubbles. */
  let lane = 1;
  const answer = async (gate, right, name) => {
    await page.waitForFunction(g => document.querySelector('.s-race')?.dataset.gate === String(g), gate, { timeout: 60000 });
    const v = await view(), want = right ? Number(v.right) : (Number(v.right) + 1) % 3;
    for (; lane !== want; lane += Math.sign(want - lane)) await s((x, by) => x.world.race({ op: 'lane', by }), Math.sign(want - lane));
    if (name) { await wait(430); await shot(`${name}-ask`); await layout(`question ${gate}`); }
    await page.waitForSelector('.s-race__ask.is-done', { timeout: 60000 });
    if (name) { await wait(330); await shot(`${name}-answer`); }
  };
  await tap('¡A correr!', { after: stub ? 200 : 1500 });
  ok('fingers steer now', (await info()).walk === true);
  if (!stub) { await shot('down'); await page.locator('.s-race__skip').click().catch(() => {}); }
  await page.waitForSelector('.s-race__count', { timeout: 60000 }); await wait(250); await shot('count');
  await said();
  await answer(0, true, 'q1');
  log(`read aloud: ${(await said()).join(' | ') || 'nothing'}`);
  if (!stub && process.env.FULL) {
    // the rest of the race quickly, with the world's own driver at the wheel
    await s(x => { const r = x.world.racing; r.auto = true; let t = 1000; window.__pump = setInterval(() => { for (let i = 0; i < 6; i++) r.update(0.05, t += 0.05); }, 60); });
    for (const n of ['mid', 'later']) { await wait(4000); await shot(n); }
    await phase('end'); await page.evaluate(() => clearInterval(window.__pump)); await wait(2600); await shot('end'); await layout('the end', true);
    const got = await info(), paid = Number((await page.locator('.s-race__got .is-paid').first().innerText()).replace(/\D/g, ''));
    ok('the 3D race ends in its card, and pays what it says', got.races === 1 && got.pearls - bought.pearls === paid, `${paid} · ${got.pearls - bought.pearls} · ${got.stars} stars`);
    await tap('Otra carrera', { after: 200 }); await phase('start'); await wait(1500); await shot('again');
    if (fails.length) throw new Error(`${fails.length} checks failed: ${fails.join(' | ')}`);
    return;
  }
  if (!stub) {
    // steering by hand: a tap on a side of the road, the arrows, and the turbo, which does not steer
    const want = () => s(x => x.world.racing.me.want), size = page.viewportSize(), y = Math.round(size.height * 0.62);
    await page.mouse.click(size.width * 0.8, y); await wait(150);
    const u0 = await want(); await page.mouse.click(size.width * 0.12, y); await wait(150); const u1 = await want();
    await page.mouse.click(size.width * 0.8, y); await wait(150); const u2 = await want();
    await page.keyboard.press('ArrowLeft'); await wait(150); const u3 = await want();
    ok('a tap on a side and the arrows change lane', u1 < u0 && u2 > u1 && u3 < u2, [u0, u1, u2, u3].join(' '));
    await s(x => { x.world.racing.bolts = 10; }); const u4 = await want();
    await page.locator('.s-race__turbo').click({ force: true }); await wait(200);
    ok('the turbo button spends the bolts and does not steer', (await s(x => x.world.racing.me.push)) > 0 && (await want()) === u4);
    await tap('Pausa', { after: 900 }); await shot('pause');
    await tap('Salir', { after: 2600 });
    await page.waitForFunction(() => window.__shimu.ui.get().curtain === null, null, { timeout: 60000 }); await wait(1200);
    ok('back on the island, nothing paid', (await info()).stack.length === 0 && (await info()).races === 0); await shot('island');
    if (fails.length) throw new Error(`${fails.length} checks failed: ${fails.join(' | ')}`);
    return;
  }
  for (let g = 1; g < 7; g++) {
    if (g === 3) {
      await tap('Pausa', { after: 400 }); await shot('pause'); await layout('the pause');
      await wait(3600);
      ok('the race waits while it asks', (await view()).gate !== '3' && (await info()).stack.includes('race'));
      await tap('Seguir corriendo', { after: 200 });
    }
    if (g === 5) {
      // the phone is locked for a while: the race waits, and says so
      await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
      await wait(3600);
      ok('a locked screen holds the race', (await view()).gate !== '5' && await page.getByRole('button', { name: 'Seguir corriendo' }).isVisible());
      await tap('Seguir corriendo', { after: 200 });
    }
    await answer(g, g > wrongs, g === 1 ? 'wrong' : g === 6 ? 'last' : '');
    if (g === 4) {
      await page.waitForFunction(() => document.querySelector('.s-race')?.dataset.bolts === '10', null, { timeout: 9000 }); await wait(250); await shot('turbo-full');
      await page.keyboard.press(' '); await wait(250);
      ok('the space bar spends the turbo', (await view()).bolts !== '10');
    }
  }
  await page.waitForSelector('.s-race__count.is-home', { timeout: 20000 }); await wait(300); await shot('goal');
  await page.keyboard.press('Escape'); // (past the goal, going back does not lose the prize)
  await phase('end'); await wait(2300);
  await shot('end'); await layout('the end', true);
  const after = await info(), right = 7 - wrongs;
  ok('one race, its stars and its prize', after.races === 1 && after.stars === (right === 7 ? 3 : right >= 5 ? 2 : 1), JSON.stringify({ races: after.races, stars: after.stars, open: after.open }));
  const shown = Number((await page.locator('.s-race__got .is-paid').first().innerText()).replace(/\D/g, ''));
  // (some days a race is also one of today's Aventuras: that one pays apart, with its own celebration)
  const adventures = await s(x => { const st = x.store.get(); return st.profiles[st.activeProfile].day.quests.filter(q => q.goal?.type === 'race' && q.status === 'done').reduce((n, q) => n + (q.reward?.pearls ?? 0), 0); });
  ok('what the card says is what was paid', after.pearls - bought.pearls - adventures === shown, `${shown} · ${after.pearls - bought.pearls} · Aventuras ${adventures}`);
  ok('every missed one with its answer', (await page.locator('.s-race__missed li').count()) === wrongs);
  if (wrongs) { await said(); await page.locator('.s-race__missed button').first().click(); await wait(200); ok('its speaker reads it', (await said()).length === 1); }
  const sounds = await page.evaluate(() => window.__sounds.filter(n => n.startsWith('race')));
  ok('the race sounds', ['raceCount', 'raceGo', 'raceBolt', 'raceRight', 'raceLap', 'raceFinish'].every(n => sounds.includes(n)), [...new Set(sounds)].join());

  // ── another planet, another race, and out ──
  await tap(after.open.length > 1 ? 'Planeta nuevo' : 'Otro planeta', { after: 700 }); await shot('other'); await layout('the card again');
  if (after.open.length > 1) ok('the planet that just opened is shown first', (await view()).planet === after.open[before.open.length]);
  await tap('¡A correr!', { after: 200 }); lane = 1;
  await page.waitForFunction(() => document.querySelector('.s-race')?.dataset.gate === '0', null, { timeout: 60000 });
  const goal = Number((await view()).right); await page.locator('.s-race__chip').nth(goal).click({ force: true }); // (now: the pretend race gives it less than a second)
  await page.waitForSelector('.s-race__ask.is-done', { timeout: 60000 });
  ok('touching an answer drives to it', await page.locator('.s-race__was.is-ok').isVisible());
  await tap('Pausa', { after: 400 }); await tap('Salir', { after: 2200 });
  const out = await info();
  ok('leaving half-way pays nothing and gives the island back', out.stack.length === 0 && out.races === 1 && out.pearls === after.pearls && !out.walk, JSON.stringify(out.stack));
  await shot('island');
  if (fails.length) throw new Error(`${fails.length} checks failed: ${fails.join(' | ')}`);
}
