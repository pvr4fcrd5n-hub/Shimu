// The house that grows: buy every upgrade at Castor's with real taps (casita → mansión), checking the
// names, the prices, the pictures of the player's own house and the house on its lot; then the
// biggest room, furnished.
//   node tools/play.mjs --port <p> --scenario tools/scenarios/house-grow.mjs --out <dir> --preset phone
//   ONLY_LOOK=1: only the pictures of the workshop's card (now → next) at three stages.
export default async function ({ page, shot, tap, s, wait, log }) {
  const fails = [];
  const ok = (name, cond, detail = '') => { if (!cond) { fails.push(name); log(`FAIL ${name} ${detail}`); } else log(`ok ${name}`); };
  const quiet = async () => {
    for (let i = 0; i < 60; i++) {
      const st = await s(x => ({ stack: x.ui.state().stack.length, moments: x.ui.state().moments?.length ?? 0 }));
      if (!st.stack && !st.moments) return;
      await s(x => { x.ui.nextMoment?.(); x.ui.home(); });
      await wait(120);
    }
  };
  const flat = t => t.replace(/\s+/g, ' ').slice(0, 140);
  const card = page.locator('.s-wk__grow');
  const pictures = async n => {
    await page.waitForFunction(k => document.querySelectorAll('.s-wk__grow img').length >= k && [...document.querySelectorAll('.s-wk__grow img')].every(i => i.complete && i.naturalWidth > 0), n, { timeout: 15000 }).catch(() => {});
    return page.locator('.s-wk__grow img').count();
  };
  await wait(500);
  await s(x => x.dev.newGame({ profiles: 1, names: ['Luna'] }));
  await wait(1500);
  await quiet();
  await s(x => x.dev.give({ xp: 30000, pearls: 9000 }));
  await wait(400);
  await quiet();
  const room = () => s(x => { const st = x.store.get(); const p = st.profiles[st.activeProfile]; return { size: p.world.room.size, pearls: p.wallet.pearls, level: p.level }; });
  const open = async () => { await s(x => x.ui.open('workshop', { tab: 'expand' })); await wait(700); };
  const names = ['Casita amplia', 'Casa', 'Casa grande', 'Mansión'];
  const sizes = [10, 12, 14, 16];
  const prices = [400, 1200, 2000, 4000];

  if (process.env.ONLY_LOOK) {
    for (const size of [8, 12, 16]) {
      if (size > 8) { await s((x, a) => x.dev.furnish(0, { size: a }), size); await wait(300); await quiet(); }
      await open();
      const n = await pictures(6);
      ok(`size ${size}: every picture is there`, n === (size === 16 ? 6 : 7), String(n));
      await wait(500);
      await shot(`card-${size}`);
      await quiet();
    }
    if (fails.length) throw new Error(`FAILED: ${fails.join(' | ')}`);
    return;
  }

  for (let i = 0; i < 4; i++) {
    const before = await room();
    await open();
    ok(`step ${i}: the pictures are there (now, next and the five houses)`, (await pictures(7)) === 7);
    const next = await page.locator('.s-wk__house.is-next').innerText();
    const text = await page.locator('.s-wk__text').innerText();
    ok(`step ${i}: the card names the next house (${names[i]})`, next.trim() === names[i] && text.includes(`${sizes[i]}×${sizes[i]}`), flat(`${next} | ${text}`));
    if (i === 3) await shot('offer-mansion');
    await tap(page.getByRole('button', { name: 'Ampliar mi casita' }), { force: true });
    await wait(400);
    const dlg = await page.getByRole('dialog').last().innerText().catch(() => '');
    ok(`step ${i}: the question names it and its price`, dlg.includes(names[i]) && dlg.replace(/[.,\s]/g, '').includes(String(prices[i])), flat(dlg));
    await tap(page.getByRole('button', { name: '¡Sí, ampliar!' }), { force: true });
    await wait(1000);
    const after = await room();
    ok(`step ${i}: the room is ${sizes[i]} and ${prices[i]} pearls were paid`, after.size === sizes[i] && before.pearls - after.pearls === prices[i], JSON.stringify({ before, after }));
    ok(`step ${i}: the card says what it is now`, (await page.locator('.s-wk__text').innerText().catch(() => '')).includes(names[i]));
    if (i === 3) await shot('done-mansion');
    await quiet();
  }
  await open();
  ok('at the mansion nothing more is sold', /Mansión/.test(await page.locator('.s-wk__h').innerText()) && !(await page.getByRole('button', { name: 'Ampliar mi casita' }).count()), flat(await card.innerText()));
  await quiet();
  const stage = await s(x => x.selectors.houses(x.store.get(), x.app.game.env(), x.store.get().activeProfile)[0].stage).catch(e => String(e));
  ok('the lot shows stage 4', stage === 4, String(stage));
  const placed = await s(x => x.dev.furnish(45));
  await s(x => x.ui.open('room'));
  await wait(2200);
  await shot('room-16');
  log('placed', placed, JSON.stringify(await room()));
  await quiet();
  await wait(500);
  await shot('island-after');
  if (fails.length) throw new Error(`FAILED: ${fails.length} check(s): ${fails.join(' | ')}`);
}
