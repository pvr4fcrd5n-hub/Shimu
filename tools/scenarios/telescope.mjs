// Gran Telescopio, "Constelación del día", with real taps (works with --stub: the screen needs no 3D).
//   node tools/play.mjs --port <p> --stub --scenario tools/scenarios/telescope.mjs --out <dir> [--preset phone|tablet|phone-land]
// First visit (Estela's line) → every star tapped in order with one wrong tap on the way → the card →
// ¡Qué bonita! → reopen (done today: card, "Mañana…", Mis constelaciones, a tile) → next day → the next
// constellation → done → "Ver mi Álbum" (the Constelaciones section).
// ALL12=1: instead, one picture of each constellation complete (debug prop `preview`, never pays).
export default async function ({ page, shot, tap, s, wait, log }) {
  const fails = [];
  const ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) fails.push(name); };
  // the screens load after `__ready` on a cold dev server: wait for the UI to be up
  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 120000 });
  await s(x => x.dev.newGame({ profiles: 2, names: ['Luna', 'Sol'] }));
  await wait(600);
  const ids = await s(x => (x.app.game.data.constellations || []).map(c => c.id));

  if (process.env.ALL12) {
    for (const id of ids) {
      await s((x, id) => { x.ui.home(); x.ui.open('telescope', { preview: id }); }, id);
      await wait(1400);
      await shot(`all-${id}`);
    }
    const st = await s(x => { const st = x.store.get(), p = st.profiles[st.activeProfile]; return { pearls: p.wallet.pearls, collected: p.world.collected }; });
    ok('preview never pays', !Object.keys(st.collected).some(k => k.startsWith('cu_telescope')), JSON.stringify(st));
    if (fails.length) throw new Error('FAILED: ' + fails.join(', '));
    return;
  }

  const state = () => s(x => {
    const st = x.store.get(), p = st.profiles[st.activeProfile];
    const list = x.app.game.data.constellations || [];
    return {
      stack: x.ui.get().stack.map(e => e.id),
      pearls: p.wallet.pearls, stars: p.wallet.stars, xp: p.xp,
      found: list.filter(c => (p.album.finds[c.item] || 0) > 0).map(c => c.id),
      inBag: list.filter(c => (p.inventory[c.item] || 0) > 0).length,
      collected: p.world.collected.cu_telescope || null,
    };
  });
  const star = n => page.locator(`.s-tel__star[data-star="${n}"]`);
  const count = () => page.locator('.s-tel__star').count();

  // ── first visit ──
  await s(x => x.ui.open('telescope', {}));
  await wait(900);
  const before = await state();
  ok('opens the telescope', before.stack.join() === 'telescope', before.stack.join());
  ok('Estela explains the first time', await page.getByText('Une las estrellas en orden').isVisible());
  await shot('first-visit');
  const n1 = await count();
  ok('the first constellation has 7 stars (La Osa Mayor)', n1 === 7, String(n1));

  await tap(star(1), { after: 500 });
  await tap(star(3), { after: 250 }); // wrong: only wiggles
  await shot('wrong-tap');
  let st = await state();
  ok('a wrong tap changes nothing', st.pearls === before.pearls && st.collected === null);
  for (let i = 2; i < n1; i++) await tap(star(i), { after: 380 });
  await shot('almost');
  await tap(star(n1), { after: 300 });
  st = await state();
  ok('paid at once when the chain completes', st.collected !== null && st.pearls === before.pearls + 8, JSON.stringify(st));
  ok('never stars, never the Mochila', st.stars === before.stars && st.inBag === 0);
  ok('discovered: Osa Mayor in the Álbum', st.found.join() === 'osa_mayor', st.found.join());
  await shot('finished');
  await wait(2200);
  await shot('card');
  ok('the card shows the names', await page.getByText('La Osa Mayor').first().isVisible() && await page.getByText('The Great Bear').isVisible());
  ok('"Nueva en tu Álbum"', await page.getByText('Nueva en tu Álbum').isVisible());
  await tap('¡Qué bonita!', { after: 700 });
  st = await state();
  ok('¡Qué bonita! closes', st.stack.length === 0, st.stack.join());

  // ── reopen: done today ──
  await s(x => x.ui.open('telescope', {}));
  await wait(1000);
  ok('done state says tomorrow', await page.getByText('Mañana el telescopio te enseña otra.').isVisible());
  ok('Mis constelaciones', await page.getByText('Mis constelaciones').isVisible() && await page.getByText('Faltan 11').isVisible());
  await shot('done-today');
  const again = await state();
  ok('reopening pays nothing', again.pearls === st.pearls);

  // ── next day ──
  await s(x => { x.ui.home(); x.dev.advanceDays(1); });
  await wait(400);
  await s(x => x.ui.open('telescope', {}));
  await wait(900);
  const n2 = await count();
  ok('next day: La Reina (5 stars), no Estela line', n2 === 5 && !(await page.getByText('Une las estrellas en orden').isVisible()), String(n2));
  await shot('day2-start');
  const b2 = await state();
  for (let i = 1; i <= n2; i++) await tap(star(i), { after: 380 });
  await wait(2200);
  await shot('day2-card');
  st = await state();
  ok('day 2 discovered Casiopea', st.found.join() === 'osa_mayor,casiopea' && st.pearls === b2.pearls + 8, JSON.stringify(st));
  await tap('¡Qué bonita!', { after: 700 });

  // ── done again: a tile of Mis constelaciones, then the Álbum ──
  await s(x => x.ui.open('telescope', {}));
  await wait(900);
  await page.locator('.s-tel__tile').first().evaluate(el => { const b = el.closest('.s-tel__side'); b.scrollTop = b.scrollHeight; }); // a finger scrolls
  await wait(300);
  await tap(page.locator('.s-tel__tile').first(), { after: 900 });
  ok('a tile shows that one complete', await page.getByText('The Great Bear').isVisible());
  await shot('tile-review');
  await tap('Volver', { after: 700 });
  await page.locator('.s-tel__side').evaluate(b => { b.scrollTop = 0; });
  await wait(300);
  await tap('Ver mi Álbum', { after: 1400 });
  st = await state();
  ok('"Ver mi Álbum" opens the Álbum', st.stack.join() === 'album', st.stack.join());
  await shot('album-constellations');
  ok('the Álbum has the Constelaciones section', await page.getByText('Constelaciones').first().isVisible());

  if (fails.length) throw new Error('FAILED: ' + fails.join(', '));
}
