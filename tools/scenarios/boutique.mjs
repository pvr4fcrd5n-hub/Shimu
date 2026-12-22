// The Boutique played by tapping: put a heart on a piece of the Catálogo, next day it is the first on
// the shelf, buy it, paint it in the Taller de color, and see it painted on the character, on the
// island and by the sibling. Each step says ok/FAIL; the pictures are for looking.
//
//   node tools/play.mjs --port 5173 --scenario tools/scenarios/boutique.mjs --out <dir> --preset phone
//   (add --stub to test only the steps, in seconds)
export default async function ({ page, shot, tap: press, s, wait, log }) {
  // (a toast can lie over a button on a short screen: a finger waits for it to go)
  const tap = async (t, o) => { await page.waitForFunction(() => !document.querySelector('.k-toast'), null, { timeout: 9000 }).catch(() => {}); await press(t, o); };
  let fails = 0;
  const need = (ok, what) => { log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails++; };
  const calm = () => s(x => { x.ui.home(); while (x.ui.get().moments.length) x.ui.nextMoment(); });
  const me = () => s(x => { const st = x.store.get(), p = st.profiles[st.activeProfile]; return { pearls: p.wallet.pearls, stats: p.stats, inv: p.inventory, outfit: p.outfit }; });
  const top = () => s(x => x.ui.get().stack.at(-1)?.id ?? null);
  const tab = name => page.getByRole('tab', { name });

  await s(x => x.dev.newGame({ profiles: 2, names: ['Luna', 'Sol'], stages: ['peque', 'peque'] }));
  await wait(700);
  await s(x => x.dev.give({ pearls: 260 }));
  await calm();

  // ---- the catalogue and a heart
  await s(x => x.ui.open('boutique', {})); await wait(1500);
  await shot('today');
  await tap(tab('Catálogo')); await wait(2600);
  await shot('catalogue');
  const item = await s(x => {
    const today = new Set([...document.querySelectorAll('.bq-card.is-today')].map(e => e.dataset.piece));
    const row = [...document.querySelectorAll('.bq-card')].find(e => { const d = x.app.game.data.items[e.dataset.piece]; return !today.has(d.id) && !x.store.get().profiles[x.store.get().activeProfile].inventory[d.id] && (d.minLevel ?? 1) === 1 && d.outfit.slot === 'body' && d.price <= 200; });
    return row?.dataset.piece ?? null;
  });
  const def = await s((x, id) => x.app.game.data.items[id], item);
  need(!!item, `a piece to wish: ${def?.name} (${def?.price})`);
  const heart = page.locator(`[data-heart="${item}"]`);
  await heart.evaluate(e => e.scrollIntoView({ block: 'center' })); await wait(1500);
  await shot('catalogue-below');
  await tap(heart); await wait(500);
  need(await page.getByText('Mañana llega a la Boutique').count() > 0, 'it says "Mañana llega a la Boutique"');
  need(!!(await me()).stats[`wish:${item}`], 'the wish is saved');
  await shot('wished');
  await tap(page.locator(`.bq-card[data-piece="${item}"] .bq-card__pick`)); await wait(1200);
  await shot('sheet-wished');
  await page.keyboard.press('Escape'); await wait(400);

  // ---- three hearts at most
  const more = await s((x, id) => [...document.querySelectorAll('.bq-heart')].map(e => e.dataset.heart).filter(i => i !== id).slice(0, 3), item);
  for (const m of more) { const h = page.locator(`[data-heart="${m}"]`); await h.evaluate(e => e.scrollIntoView({ block: 'center' })); await wait(150); await tap(h); }
  need(Object.keys((await me()).stats).filter(k => k.startsWith('wish:')).length === 3, 'three wishes, the fourth waits');
  await s(() => document.querySelector('.k-panel__body')?.scrollTo(0, 0)); await wait(1200);
  await shot('three-wishes');

  // ---- the next day
  await calm();
  await s(x => x.dev.advanceDays(1)); await wait(500); await calm();
  await s(x => x.ui.open('boutique', {})); await wait(1800);
  const first = page.locator('.s-btq__card').first();
  need(await first.getAttribute('data-item') === item, 'the next day it is the first of the shelf');
  need(await first.getByText('¡Lo pediste!').count() === 1, 'with its ribbon');
  await shot('asked');
  await tap(first); await wait(1200);
  await shot('sheet-buy');
  const p0 = (await me()).pearls;
  await tap(page.getByRole('button', { name: /^Comprar por/ })); await wait(900);
  need((await me()).inv[item] === 1 && (await me()).pearls === p0 - def.price, `bought for ${def.price}`);
  await shot('bought');
  await tap(page.getByRole('button', { name: 'Ponérmelo' })); await wait(300);

  // ---- the Taller de color
  await tap(page.locator('.k-sheet').getByRole('button', { name: 'Pintar', exact: true })); await wait(2600);
  need(await top() === 'dye', 'the Taller de color opens');
  await shot('taller');
  const p1 = (await me()).pearls;
  await tap(page.locator('[data-dye-pot="13"]')); await wait(500);
  need((await me()).pearls === p1, 'trying a colour is free');
  if (def.outfit.colors.length > 1) { await tap(page.locator('[data-part="1"]')); await tap(page.locator('[data-dye-pot="9"]')); }
  await wait(1500);
  await shot('trying');
  const cost = +(await page.locator('[data-dye]').getAttribute('data-dye'));
  need(cost === (def.outfit.colors.length > 1 ? 30 : 15), `the button says ${cost} pearls`);
  if (cost > p1) await s((x, n) => x.dev.give({ pearls: n }), cost);
  const p2 = (await me()).pearls;
  await tap(page.locator('[data-dye]'), { after: 420 });
  await shot('painted');
  const packed = (await me()).stats[`dye:${item}`];
  need(packed > 0 && (await me()).pearls === p2 - cost, `painted (${packed}) for ${cost}`);
  await wait(1500);
  await shot('painted-after');

  // ---- seen everywhere
  await calm(); await wait(2500);
  await shot('island');
  need((await me()).outfit[def.outfit.slot] === item, 'what is saved as worn is the plain piece');
  const seen = await s((x, id) => { const st = x.store.get(); x.actions.selectProfile(st.order[1]); const c = x.selectors.visitCard(x.store.get(), x.app.game.env(), st.order[0]); return Object.values(c.outfit).some(v => v.startsWith(id + '~')); }, item);
  need(seen, 'the sibling sees it painted');
  await calm(); await wait(400);
  await s(x => x.ui.open('visitor', { profile: x.store.get().order[0] })); await wait(2500);
  await shot('visitor');
  await calm();
  await s(x => { x.actions.selectProfile(x.store.get().order[0]); x.ui.open('boutique', { tab: 'paint' }); }); await wait(2600);
  await shot('table');

  // ---- back to the original, free
  const mine = page.locator(`[data-paint="${item}"]`);
  await mine.evaluate(e => e.scrollIntoView({ block: 'center' })); await wait(300);
  await tap(mine); await wait(1200);
  const p3 = (await me()).pearls;
  await tap(page.locator('[data-original]')); await wait(300);
  await tap(page.locator('[data-dye]')); await wait(400);
  need(!(await me()).stats[`dye:${item}`] && (await me()).pearls === p3, 'back to the original colours, for free');
  await shot('original');
  await calm(); await wait(300);
  await s(x => x.ui.open('wardrobe', { slot: 'body' })); await wait(1500);
  await shot('wardrobe');
  log(fails ? `${fails} FAILED` : 'all good');
  if (fails) throw new Error(`${fails} steps failed`);
}
