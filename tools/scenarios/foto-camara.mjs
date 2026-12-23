/**
 * The camera of the Modo foto, in 3D and with a finger: a sibling and a friend come, one of them changes pose, the light changes,
 * the photo, a frame for pearls, one still locked, a sticker moved, turned and taken off, "Otra" asks first, and it is kept.
 *   node tools/play.mjs --port 5173 --scenario tools/scenarios/foto-camara.mjs --out shots/foto --preset phone
 */
export default async ({ page, shot, s, wait, log }) => {
  let bad = 0;
  page.on('pageerror', e => { bad++; log('PAGEERROR ' + e.message); });
  const ok = (what, yes, more = '') => { if (!yes) bad++; log(`${yes ? 'ok  ' : 'BAD '} ${what}${more ? ` (${more})` : ''}`); };
  await s(x => { x.dev.newGame({ profiles: 3, names: ['Luna', 'Sol', 'Mar'], stages: ['peque', 'peque', 'peque'] }); x.actions.setSettings?.({ voice: false }); });
  await wait(1000);
  await s(x => {
    x.world.setClock({ mode: 'fixed', hour: 11 }); x.actions.talk('tula'); x.actions.devGrant?.({ pearls: 75 }); x.world.teleport({ x: 0, z: 8 });
    while (x.ui.get().moments.length) x.ui.nextMoment();
    x.ui.home();
  });
  await wait(2500);
  await page.locator('.sx-cam').click(); await wait(5200);
  const tile = t => page.locator(`.ph-tile:has-text("${t}")`).first(), tab = t => page.locator(`.ph-tab:has-text("${t}")`).first();
  const word = () => page.evaluate(() => document.querySelector('.ph-word:not(.is-hint)')?.textContent ?? '');
  const toasts = () => page.evaluate(() => document.querySelector('.k-toasts')?.textContent ?? '');
  await tile('Mar').click(); await wait(500); await tile('Tula').click(); await wait(1400); await shot('amigas');

  const w = await page.locator('.ph-win').boundingBox();
  let hit = '';
  for (const k of [0.5, 0.35, 0.65, 0.25, 0.75, 0.42, 0.58]) { await page.mouse.click(w.x + w.width * k, w.y + w.height * 0.72); await wait(350); const q = await word(); if (/:/.test(q)) { hit = q; break; } }
  ok('a touch on a friend gives them another pose', /:/.test(hit), hit);
  await tab('Luz').click(); await wait(300); await tile('Atardecer').click(); await wait(1500); await shot('atardecer');

  await page.locator('.ph-shutter').click(); await wait(3600);
  ok('the photo came out', await page.locator('.ph-print').count() === 1);
  const keep = page.locator('.ph-keep');
  await tile('Película').click(); await wait(500); ok('a frame for pearls can be tried on', /Comprar 60/.test(await keep.innerText()));
  await keep.click(); await wait(700); ok('and bought', /Guardar/.test(await keep.innerText()));
  await tile('Olas').click(); await wait(500); ok('a locked one says how it opens', /Cayo Coral/.test(await toasts()), await toasts());
  await tab('Colores').click(); await wait(300); await tile('Ensueño').click(); await wait(500);

  await tab('Estampas').click(); await wait(2600); await page.locator('.ph-tile').nth(0).click(); await wait(700);
  const stuck = () => page.evaluate(() => [...document.querySelectorAll('.ph-stk')].map(e => { const r = e.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), w: Math.round(e.offsetWidth), t: e.style.transform }; }));
  const a = (await stuck())[0];
  await page.mouse.move(a.x, a.y); await page.mouse.down(); for (let i = 1; i <= 8; i++) await page.mouse.move(a.x + i * 9, a.y - i * 6); await page.mouse.up(); await wait(250);
  const b = (await stuck())[0]; ok('a finger moves a sticker', Math.abs(b.x - a.x - 72) < 6 && Math.abs(b.y - a.y + 48) < 6);
  const h = await page.locator('.ph-knob.is-turn').boundingBox(), hx = h.x + 22, hy = h.y + 22;
  await page.mouse.move(hx, hy); await page.mouse.down(); for (let i = 1; i <= 8; i++) await page.mouse.move(hx + i * 5, hy - i * 2); await page.mouse.up(); await wait(250);
  const c = (await stuck())[0]; ok('its handle makes it bigger and turns it', c.w > b.w + 8 && c.t !== b.t, `${b.w} → ${c.w}`);
  await shot('estampa');
  await page.locator('.ph-knob.is-off').click(); await wait(250); ok('the ✕ takes it off', (await stuck()).length === 0);
  await page.locator('.ph-tile').nth(3).click(); await wait(400); await page.locator('.ph-group').nth(1).click(); await wait(900); await page.locator('.ph-tile').nth(3).click(); await wait(700); await shot('lista');

  await page.locator('.ph-again').click(); await wait(500);
  ok('"Otra" asks first', /Tomar otra/.test(await page.evaluate(() => document.querySelector('[role="dialog"], [role="alertdialog"]')?.textContent ?? '')));
  await page.getByRole('button', { name: 'Seguir con esta' }).click(); await wait(400);
  await keep.click(); await wait(2600);
  ok('it is kept', await s(x => x.app.photos.list(x.store.get().activeProfile).length) === 1);
  await shot('guardada'); await page.locator('.ph-album').click(); await wait(1500); await shot('album');
  if (bad) throw new Error(`${bad} bad`);
};
