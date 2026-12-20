// Tito's furniture and Castor's workshop played by tapping, then what level 15 brings: the talk
// choices, buying a piece, buying a wallpaper and putting it up, making the casita bigger, the
// level-up card with its gift, the "next gift" line in the menu and the three shelves.
// Each step says ok/FAIL; the pictures are for looking.
//
//   node tools/play.mjs --port 5173 --scenario tools/scenarios/shops-flow.mjs --out <dir> --preset phone
export default async function ({ page, shot, s, wait, log }) {
  let fails = 0;
  const need = (ok, what) => { log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails++; };
  // `force`: the "next" arrow of a speech bubble bobs for ever, so it never counts as standing still
  const press = async (loc, after = 600, force = false) => { try { await loc.first().tap({ timeout: 3000, force }); await wait(after); return true; } catch { return false; } };
  const calm = () => s(x => { x.ui.home(); while (x.ui.get().moments.length) x.ui.nextMoment(); });
  const me = () => s(x => {
    const st = x.store.get(), pid = st.activeProfile, p = st.profiles[pid], r = p.world.room;
    return { level: p.level, pearls: p.wallet.pearls, size: r.size, wall: r.wall, floor: r.floor, inv: p.inventory };
  });
  const toChoices = async () => { for (let i = 0; i < 12 && !(await page.locator('.k-say__choices').count()); i++) await press(page.locator('.k-say__next'), 450, true); };
  const btn = name => page.getByRole('button', { name });
  const top = () => s(x => x.ui.get().stack.at(-1)?.id ?? null);
  // XP to stand exactly at `level` from level 1 (the curve of CONFIG.levels: 50, 75, 100, …)
  const xpTo = level => { let n = 0; for (let l = 1; l < level; l++) n += 50 + 25 * (l - 1); return n; };

  await s(x => x.dev.newGame({ profiles: 2, names: ['Luna', 'Sol'], stages: ['peque', 'peque'] }));
  await wait(1500);
  await s((x, xp) => x.dev.give({ pearls: 3000, xp }), xpTo(4));
  await wait(400); await calm(); await wait(400);
  need((await me()).level === 4, 'the player stands at level 4');

  // ---- Castor: the talk choices lead to the workshop, which opens on "Ampliar" when it can be done
  await s(x => x.ui.open('talk', { npc: 'castor' })); await wait(1800);
  await toChoices(); await wait(700);
  await shot('01-castor-choices');
  need(await btn(/^Taller/).count() > 0, 'Castor offers "Taller"');
  await press(btn(/^Taller/), 1500);
  await shot('02-workshop-opens');
  need(await page.locator('.s-wk').count() > 0, 'the workshop opened');
  need(await btn(/Ampliar mi casita/).count() > 0, 'it opened on Ampliar with the button ready');
  await press(btn(/Ampliar mi casita/), 800);
  await shot('03-grow-confirm');
  const before = await me();
  await press(page.locator('.k-confirm, [role=alertdialog], [role=dialog]').getByRole('button', { name: /Ampliar|Sí/ }).last(), 1800);
  await shot('04-grown');
  const after = await me();
  need(after.size === 10 && before.size === 8, `the casita grew 8 → 10 (was ${before.size}, is ${after.size})`);
  need(before.pearls - after.pearls === 400, `it cost 400 pearls (cost ${before.pearls - after.pearls})`);
  need(await btn(/Ir a mi casita/).count() > 0, '"Ir a mi casita" is offered');
  await press(btn(/Ir a mi casita/), 3200);
  await shot('05-casita-after');
  need((await top()) === 'room', `the casita is the open screen (it is "${await top()}")`);

  // ---- Castor: buy a wallpaper or floor and put it up
  await calm();
  await s(x => x.ui.open('workshop', { tab: 'styles' })); await wait(1500);
  await shot('06-styles');
  const cards = await page.locator('.s-wk__card').count();
  need(cards >= 2, `Castor shows ${cards} wallpapers and floors`);
  await press(page.locator('.s-wk__card'), 900);
  const p0 = await me();
  await press(btn(/^Comprar por/), 1600);
  await shot('07-style-bought');
  const p1 = await me();
  need(p1.pearls < p0.pearls, `buying took pearls (${p0.pearls} → ${p1.pearls})`);
  need(await btn(/Ponerlo ahora/).count() > 0, '"Ponerlo ahora" is offered after buying');
  await press(btn(/Ponerlo ahora/), 1200);
  await shot('08-style-put');
  const p2 = await me();
  need(p2.wall !== p1.wall || p2.floor !== p1.floor, `the casita wears it (wall ${p2.wall}, floor ${p2.floor})`);
  await press(page.locator('.k-sheet').getByRole('button', { name: /Cerrar|Listo|Seguir/ }), 600);

  // ---- Tito: the talk choices lead to the shop; Muebles sells a piece
  await calm();
  await s(x => x.ui.open('talk', { npc: 'tito' })); await wait(1800);
  await toChoices(); await wait(700);
  await shot('09-tito-choices');
  await press(btn(/^Tienda|^Tiendita|^Comprar/), 1500);
  need(await page.getByRole('tab', { name: /Muebles/ }).count() > 0, 'the shop has a "Muebles" tab');
  await press(page.getByRole('tab', { name: /Muebles/ }), 1500);
  await shot('10-muebles');
  const pieces = await page.locator('.s-shop__card--piece').count();
  need(pieces >= 4, `Tito shows ${pieces} pieces`);
  // the cheapest piece, so the purse is enough whatever today's shelf holds
  await press(page.locator('.s-shop__card--piece').last(), 900);
  await shot('11-piece-sheet');
  const q0 = await me();
  await press(btn(/^Comprar por/), 1600);
  await shot('12-piece-bought');
  const q1 = await me();
  need(q1.pearls < q0.pearls, `the piece was bought (${q0.pearls} → ${q1.pearls})`);
  need(Object.keys(q1.inv ?? {}).length > Object.keys(q0.inv ?? {}).length || JSON.stringify(q1.inv) !== JSON.stringify(q0.inv), 'it is in the Mochila');

  // ---- from the casita: the notes in Decorar are one tap away from the shop they talk about
  await calm();
  await s((x, xp) => x.dev.give({ xp, pearls: 1500 }), xpTo(9) - xpTo(4));
  await wait(500); await calm(); await wait(300);
  await s(x => x.ui.open('room', { edit: true })); await wait(3000);
  await shot('12b-decorar');
  // the end of the Muebles shelf says where more comes from
  need(await press(page.locator('.s-room__shelf-go[data-go=furniture]'), 1500), 'Decorar: "Ver Muebles" is there to tap');
  need((await top()) === 'shop' && await page.locator('.s-shop__card--piece').count() > 0, `it opened Tito's Muebles (top is "${await top()}")`);
  await press(page.locator('.s-shop').getByRole('button', { name: /Cerrar/ }), 1500);
  need((await top()) === 'room', 'closing the shop returns to the casita');
  await press(page.locator('.s-room__tab[data-tab=style]'), 900);
  await shot('12c-decorar-estilo');
  need(await press(page.locator('.s-room__shelf-go[data-go=styles]'), 1500), 'Decorar, Estilo: "Ir al Taller" is there to tap');
  need((await top()) === 'workshop' && await page.locator('.s-wk__card').count() > 0, 'it opened Castor\'s Papel y pisos');
  await press(page.locator('.s-wk').getByRole('button', { name: /Cerrar/ }), 1500);
  need((await top()) === 'room', 'closing the workshop returns to the casita');
  await press(page.locator('.s-room__tab[data-tab=style]'), 900);
  need(await press(page.locator('.s-room__grow.is-tap'), 1500), 'Decorar, Estilo: the size card is there to tap');
  need(await btn(/Ampliar mi casita/).count() > 0, 'it opened "Ampliar" with the button ready (level 9, 1200 pearls)');
  await press(btn(/Ampliar mi casita/), 800);
  await press(page.locator('.k-confirm, [role=alertdialog], [role=dialog]').getByRole('button', { name: /Ampliar|Sí/ }).last(), 1800);
  await press(btn(/Ir a mi casita/), 3500);
  await shot('12d-casita-12');
  need((await me()).size === 12 && (await top()) === 'room', `the casita is 12×12 and open (size ${(await me()).size}, top "${await top()}")`);
  need(await s(x => x.ui.get().stack.filter(e => e.id === 'room').length) === 1, 'one casita is open, not two');
  await press(page.locator('.s-room__tab[data-tab=style]'), 900);
  await shot('12e-estilo-max');
  need(await page.locator('.s-room__grow.is-tap').count() === 0 && await page.locator('.s-room__grow[data-grow=max]').count() === 1, 'at the biggest size the card is no longer a button');

  // ---- level 15: the card with the gift, the menu line, the shelves with the new things first
  await calm();
  await s((x, xp) => x.dev.give({ xp }), xpTo(14) - xpTo(9));
  await wait(500); await calm(); await wait(300);
  need((await me()).level === 14, 'the player stands at level 14');
  await s(x => x.ui.open('menu')); await wait(900);
  await shot('13-menu-level-14');
  await calm();
  await s((x, xp) => x.dev.give({ xp }), xpTo(15) - xpTo(14));
  await wait(2200);
  await shot('14-levelup-15');
  const now = await me();
  need(now.level === 15, 'the player reached level 15');
  need((now.inv?.o_aurora_wings ?? 0) > 0 || JSON.stringify(now.inv).includes('o_aurora_wings'), 'the level 15 gift is owned');
  await calm();
  await s(x => x.ui.open('menu')); await wait(900);
  await shot('15-menu-level-15');
  await calm();
  await s(x => x.ui.open('boutique')); await wait(1800);
  await shot('16-boutique-15');
  await calm();
  await s(x => x.ui.open('shop', { tab: 'furniture' })); await wait(1800);
  await shot('17-muebles-15');
  need(await page.locator('.s-shop__new').count() > 0, 'Tito marks what is new ("Nuevo")');
  await calm();
  await s(x => x.ui.open('workshop', { tab: 'styles' })); await wait(1500);
  await shot('18-styles-15');
  await calm();
  await s(x => { x.actions.equip('o_aurora_wings'); x.ui.open('wardrobe'); }); await wait(2200);
  await shot('19-wardrobe-aurora');
  await calm();
  log(fails ? `TOTAL: ${fails} step(s) failed` : 'TOTAL: every step worked');
}
