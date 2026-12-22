// La Rueda de la Fortuna with real taps: putting pearls in, a stage being built, a brother or sister who sees it
// later, and the ride.
// PET=1: with a pet and a ride.
//   node tools/play.mjs --port <p> --scenario tools/scenarios/wheel.mjs --out <dir> [--preset phone|tablet|phone-land] [--time 21]
// PART=pay   from nothing: the sheet, a payment, the one that finishes the first stage, its show
// PART=kin   what the sister finished is built when the other player comes near (GIVEN=300|900|1600|2400: how far)
// PART=ride  (default) finished: step in, a turn, down (LONG=1: more pictures round the turn)
export default async function ({ page, shot, tap, s, wait, log }) {
  const fails = [];
  const ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) fails.push(name); };
  const part = process.env.PART || 'ride';
  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 120000 });
  await s(x => x.dev.newGame({ profiles: 3, names: ['Luna', 'Sol', 'Mar'] }));
  await wait(700);
  await s(x => { x.dev.give({ pearls: 1000 }); x.ui.set({ moments: [] }); });
  // the active player's pet comes along, and the ride they came on waits below
  if (process.env.PET) await s(x => { const st = structuredClone(x.store.get()); st.profiles[st.activeProfile].inventory.o_ride_snail = 1; st.profiles[st.activeProfile].outfit.ride = 'o_ride_snail'; st.profiles[st.activeProfile].pet = { species: 'pollito', variant: 0, name: 'Nube', stage: 'pet', eggFrom: 0, needs: { food: 90, clean: 90, fun: 90 }, at: Date.now(), bond: 5, outfit: {}, today: { day: '2020-01-01', feed: 0, bath: 0, play: 0, pat: 0, gift: false } }; x.store.replace(st); });
  const free = () => s(x => { x.ui.set({ moments: [] }); });
  /** What each player has put in, and what the active one has seen built. */
  const put = (given, seen) => s((x, [given, seen]) => {
    const st = structuredClone(x.store.get());
    st.order.forEach((q, i) => { st.profiles[q].stats['town:wheel'] = given[i] ?? 0; });
    st.profiles[st.activeProfile].stats['town:wheel:seen'] = seen;
    x.store.replace(st);
  }, [given, seen]);
  const me = () => s(x => { const st = x.store.get(), p = st.profiles[st.activeProfile]; return { pearls: p.wallet.pearls, given: p.stats['town:wheel'] ?? 0, seen: p.stats['town:wheel:seen'] ?? 0 }; });
  const top = () => s(x => x.ui.get().stack.at(-1)?.id ?? null);
  const at = (x, z) => s((w, p) => w.dev.teleport(p[0], p[1]), [x, z]);

  if (part === 'pay') {
    await put([0, 120, 80], 0);
    await at(-26.6, -6.2); await wait(2500); await free(); await shot('site');
    await at(-28.3, -8.4); await wait(1800); await free();
    await tap(page.getByRole('button', { name: /Ayudar/ }).first(), { after: 1500 });
    ok('the sheet opens from the button', (await top()) === 'wheel', String(await top()));
    await shot('sheet');
    ok('the family sum', (await page.locator('.s-whl__num').innerText()).replace(/\s+/g, ' ').includes('200 de 2,400'), await page.locator('.s-whl__num').innerText());
    const amounts = await page.locator('.s-whl__amount').count();
    ok('10, 50 and 100 (which is also what is missing)', amounts === 3, String(amounts));
    const big = await page.evaluate(() => [...document.querySelectorAll('.s-whl button')].every(b => b.getBoundingClientRect().height >= 51));
    ok('every button can be hit', big);
    const had = await me();
    await tap(page.locator('.s-whl__amount').nth(1), { after: 700 }); await shot('confirm');
    ok('asks before', await page.getByText('¿Poner 50 perlas?').isVisible());
    await tap('Sí, ponerlas', { after: 900 }); await shot('paid');
    const has = await me();
    ok('fifty go in and leave the wallet', has.given === 50 && had.pearls - has.pearls === 50, JSON.stringify(has));
    await tap(page.locator('.s-whl__amount').last(), { after: 600 });
    await tap('Sí, ponerlas', { after: 1200 });
    ok('the last fifty start the show', (await top()) === 'wheelShow', String(await top()));
    await shot('hammers');
    await page.waitForFunction(() => document.querySelector('.s-wshow__card'), null, { timeout: 60000 });
    await shot('dust'); await wait(2500); await shot('built');
    const end = await me();
    ok('seen, and nothing more was taken', end.seen === 1 && end.given === 100 && had.pearls - end.pearls === 100, JSON.stringify(end));
    await tap('¡Genial!', { after: 1500 }); await shot('after');
    ok('back on the island', (await top()) === null);
  } else if (part === 'kin') {
    const given = +(process.env.GIVEN || 900), was = { 300: 0, 900: 1, 1600: 2, 2400: 3 }[given] ?? 0;
    await put([0, given - 100, 100], was);
    await at(-18, -1.2); await wait(1500); await free();
    ok('from far away nothing happens yet', (await top()) === null);
    await at(-26.4, -6.4); await wait(2500);
    ok('coming near starts the show', (await top()) === 'wheelShow', String(await top()));
    await wait(700); await shot('hammers');
    await page.waitForFunction(() => document.querySelector('.s-wshow__card'), null, { timeout: 60000 });
    await wait(3000); await shot('built');
    ok('seen', (await me()).seen === was + 1);
    await tap(page.locator('.s-wshow__go button').first(), { after: 2500 }); await free(); await shot('after');
    await wait(1600); ok('only once', (await top()) === null);
  } else {
    await put([900, 800, 700], 4);
    await at(-26.2, -5.6); await wait(3000); await free(); await shot('near');
    await at(-28.3, -8.4); await wait(1800); await free();
    await tap(page.getByRole('button', { name: /Subir/ }).first(), { after: 300 });
    ok('up it goes', (await top()) === 'wheelRide', String(await top()));
    ok('one button and nothing else', (await page.locator('.s-wride button').count()) === 1 && (await page.locator('.h-dock').count()) === 0);
    const y = () => s(x => +x.world.debug.player().critter.root.position.y.toFixed(2));
    let peak = 0;
    for (const n of process.env.LONG ? [1, 2, 3, 4, 5, 6, 7] : [1, 2, 3]) { await wait(process.env.LONG ? 3600 : 6000); peak = Math.max(peak, await y()); await shot(`ride-${n}`); }
    // (a slow machine turns it slower than real time)
    for (let i = 0; i < 40 && peak < 8; i++) { await wait(1500); peak = Math.max(peak, await y()); }
    await shot('top');
    ok('high over the island', peak > 8, String(peak));
    await tap('Bajar', { after: 2600 });
    ok('down again, on the stage', (await top()) === null && (await y()) < 1.2, String(await y()));
    await shot('down');
    log(JSON.stringify(await s(x => { const r = x.world.debug.stage().renderer.info.render; return { calls: r.calls, tris: r.triangles }; })));
  }
  if (fails.length) throw new Error(`${fails.length} failed: ${fails.join(' | ')}`);
}
