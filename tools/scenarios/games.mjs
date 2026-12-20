// Juegos de pensar at Doctora Luna's games table, with real taps (works with and without --stub).
//   node tools/play.mjs --port <p> [--stub] --scenario tools/scenarios/games.mjs --out <dir> [--preset phone|tablet|phone-land]
// New game → walk to the table → the HUD offers "Jugar" → the hub with the three games → Parejas won
// by trying pairs: the card pays the day's reward and opens level 2 → Luces de Lumi won by watching
// the lanterns → ¿Qué sigue? (the dev server tells the robot the answer and it wins; on a built site
// the robot guesses, and a "¡Casi!" must change nothing) → a second win of Parejas the same day pays
// nothing → the hub shows the levels and "Premio de hoy: listo".
// LEVEL=5 starts every game at that level (to look at a harder round).
const SPOT = 'sh_games';
const TARGET = { kind: 'spot', id: SPOT, service: 'games' };

export default async function ({ page, shot, tap, s, wait, log }) {
  const fails = [];
  const ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) fails.push(name); };
  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 120000 });
  await s(x => x.dev.newGame({ profiles: 1, names: ['Luna'] }));
  await wait(800);
  const stub = await page.evaluate(() => new URLSearchParams(location.search).has('stub'));
  const startLevel = Math.max(1, Math.min(10, Number(process.env.LEVEL) || 1));
  if (startLevel > 1) {
    await s((x, best) => {
      const st = structuredClone(x.store.get());
      const p = st.profiles[st.activeProfile ?? st.order[0]];
      for (const id of ['parejas', 'luces', 'patron']) p.stats['game:' + id] = best;
      x.store.replace(st);
    }, startLevel - 1);
  }

  const info = () => s(x => {
    const st = x.store.get(), env = x.app.game.env(), pid = st.activeProfile ?? st.order[0];
    const p = st.profiles[pid];
    const g = x.selectors.games(st, env, pid);
    return {
      games: Object.fromEntries(g.games.map(q => [q.id, { best: q.best, level: q.level, paid: q.paidToday }])),
      wins: g.wins, pearls: p.wallet.pearls, xp: p.xp + p.level * 100000, stack: x.ui.get().stack.map(e => e.id),
    };
  });
  const view = () => page.evaluate(() => document.querySelector('.s-games')?.getAttribute('data-view') ?? null);
  const endCard = page.locator('.s-games__end');
  const fits = sel => page.evaluate(q => {
    const vis = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.top >= -0.5 && r.left >= -0.5 && r.bottom <= innerHeight + 0.5 && r.right <= innerWidth + 0.5; };
    const els = [...document.querySelectorAll(q)];
    return els.length > 0 && els.every(vis);
  }, sel);

  // ── walk to the table: the HUD offers "Jugar" ──
  const before = await info();
  ok('three games, none paid today', Object.keys(before.games).join() === 'parejas,luces,patron' && Object.values(before.games).every(g => !g.paid && g.level === startLevel), JSON.stringify(before.games));
  await s(x => x.dev.teleport(10.6, -7.9));
  await wait(stub ? 300 : 1700);
  // the stub world never says what is near: tell the HUD the way the real world does
  if (stub) await s((x, t) => x.ui.set({ near: { target: t, label: 'Mesa de juegos' } }), TARGET);
  const offered = await page.getByRole('button', { name: 'Jugar' }).first().isVisible({ timeout: 6000 }).catch(() => false);
  ok('the HUD offers "Jugar"', offered);
  if (!stub) await shot('table');
  if (offered) await tap('Jugar', { after: 600 });
  if (!(await info()).stack.includes('games')) await s(x => x.ui.open('games', {}));
  await page.waitForSelector('.s-games[data-view="hub"]', { timeout: 8000 });
  await wait(500);
  ok('the hub shows three games', (await page.locator('.s-games__card').count()) === 3);
  ok('Doctora Luna says hello', await page.getByText('Aquí se juega con la cabeza').isVisible());
  ok('the hub fits on screen', await fits('.s-games__card'));
  await shot('hub');

  // ── the three robots ──
  /** Turn a card, then try the others one by one until its partner shows. */
  const playParejas = async (pic) => {
    const cards = page.locator('.g-par__card');
    const n = await cards.count();
    const stateOf = i => cards.nth(i).getAttribute('data-state');
    let taken = !pic;
    for (let i = 0; i < n; i++) {
      if (await stateOf(i) !== 'down') continue;
      for (let j = i + 1; j < n; j++) {
        if (await stateOf(j) !== 'down') continue;
        await cards.nth(i).click(); await wait(240);
        await cards.nth(j).click(); await wait(520);
        if (!taken) { await shot(pic); taken = true; }
        await wait(700);
        if (await stateOf(i) === 'done') break;
        await wait(260);
      }
    }
  };
  /** Watch which lantern lights up, in order, then tap them the same way; again for every longer turn. */
  const playLuces = async (pic) => {
    const lamps = page.locator('.g-luz__lamp');
    let taken = !pic;
    for (let turn = 0; turn < 40; turn++) {
      if (await endCard.count()) return;
      const order = [];
      let last = -1;
      const t0 = Date.now();
      while (Date.now() - t0 < 30000) {
        const phase = await page.locator('.g-luz').getAttribute('data-phase').catch(() => null);
        if (phase === 'input' || phase === null) break;
        const on = await lamps.evaluateAll(els => els.findIndex(e => e.getAttribute('data-on') === '1'));
        if (on !== last) { if (on >= 0) order.push(on); last = on; }
        await wait(40);
      }
      if (!order.length) return;
      if (!taken) { await shot(pic); taken = true; }
      for (const lamp of order) { await lamps.nth(lamp).click(); await wait(300); }
      await wait(1500);
    }
  };
  /** Six rows. The dev server says which option is right; a built site does not, so the robot guesses. */
  const playPatron = async (pic) => {
    for (let k = 0; k < 6; k++) {
      if (await endCard.count()) return;
      if (k === 0 && pic) await shot(pic);
      const right = await page.evaluate(() => window.__patron ?? -1);
      await page.locator('.g-pat__opt').nth(right >= 0 ? right : 0).click();
      await page.waitForFunction(() => !!document.querySelector('.g-pat__opt[data-state="right"]'), null, { timeout: 4000 }).catch(() => {});
      const good = await page.locator('.g-pat__opt[data-state="wrong"]').count() === 0;
      await wait(good ? 1500 : 2400);
    }
  };
  const robots = { parejas: playParejas, luces: playLuces, patron: playPatron };

  /** From the hub: open a game, play it, wait for its end card. */
  const play = async (game, pic) => {
    await tap(page.locator(`.s-games__card[data-game="${game}"]`), { after: 700 });
    ok(`${game}: the round opens`, (await view()) === game);
    await robots[game](pic);
    const shown = await endCard.waitFor({ timeout: 15000 }).then(() => true, () => false);
    ok(`${game}: the round ends with a card`, shown);
    await wait(900);
    return {
      result: await endCard.getAttribute('data-result').catch(() => null),
      title: (await page.locator('.s-games__end-title').textContent().catch(() => '')) ?? '',
    };
  };
  const toHub = async () => {
    await tap('Otros juegos', { after: 600 });
    ok('"Otros juegos" → the hub', (await view()) === 'hub');
  };

  // ── Parejas: the first win of the day pays and opens the next level ──
  let end = await play('parejas', 'parejas-two-up');
  let now = await info();
  await shot('parejas-win');
  ok('Parejas is won', end.result === 'win', JSON.stringify(end));
  ok('the card names the level', end.title === (startLevel < 10 ? `¡Nivel ${startLevel} logrado!` : '¡Lograste todos los niveles!'), end.title);
  ok('the level is saved and the next one opens', now.games.parejas.best === startLevel && now.games.parejas.level === Math.min(10, startLevel + 1), JSON.stringify(now.games.parejas));
  ok('the day\'s reward is paid once', now.games.parejas.paid && now.pearls - before.pearls >= 5 && now.xp > before.xp, `pearls ${before.pearls}→${now.pearls}`);
  ok('the card shows the reward', (await page.locator('.s-games__end-reward .s-games__stat').count()) >= 2);
  ok('the card and its buttons fit on screen', await fits('.s-games__end-card, .s-games__end-actions button'));
  await toHub();

  // ── Luces de Lumi ──
  end = await play('luces', 'luces-turn');
  now = await info();
  await shot('luces-win');
  ok('Luces de Lumi is won', end.result === 'win' && now.games.luces.best === startLevel && now.games.luces.paid, JSON.stringify({ end, g: now.games.luces }));
  await toHub();

  // ── ¿Qué sigue?: a win pays like the others; a "¡Casi!" changes nothing ──
  const mid = await info();
  end = await play('patron', 'patron-ask');
  now = await info();
  await shot(`patron-${end.result}`);
  if (end.result === 'win') {
    ok('¿Qué sigue? is won', now.games.patron.best === startLevel && now.games.patron.paid, JSON.stringify(now.games.patron));
  } else {
    ok('¿Qué sigue? ends with "¡Casi!"', end.result === 'lose' && end.title === '¡Casi!', JSON.stringify(end));
    ok('a lost round changes nothing', JSON.stringify(now.games) === JSON.stringify(mid.games) && now.pearls === mid.pearls && now.xp === mid.xp && now.wins === mid.wins);
    ok('the card says so', await page.getByText('No pierdes nada por intentar.').isVisible());
  }
  ok('the card and its buttons fit on screen (2)', await fits('.s-games__end-card, .s-games__end-actions button'));
  await toHub();

  // ── a second win the same day: the level goes up, the reward does not come again ──
  const paid = await info();
  end = await play('parejas', null);
  now = await info();
  const box = [3, 6, 10].includes(Math.min(10, startLevel + 1));
  ok('Parejas is won again', end.result === 'win' && now.games.parejas.best === Math.min(10, startLevel + 1), JSON.stringify({ end, g: now.games.parejas }));
  ok('no second reward today', box || (now.pearls === paid.pearls && now.xp === paid.xp), `pearls ${paid.pearls}→${now.pearls}`);
  if (!box) ok('the card says the reward is already theirs', await page.getByText('El premio de hoy ya es tuyo').isVisible());
  await shot('parejas-again');
  await toHub();

  // ── the hub afterwards ──
  await wait(400);
  ok('the hub marks today\'s rewards', (await page.locator('.s-games__card-prize.is-paid').count()) >= 2);
  ok('wins are counted', now.wins >= 3, String(now.wins));
  await shot('hub-after');
  await tap(page.locator('.s-games__top button').first(), { after: 500 });
  ok('the arrow closes the games', !(await info()).stack.includes('games'));

  if (fails.length) throw new Error('FAILED: ' + fails.join(', '));
}
