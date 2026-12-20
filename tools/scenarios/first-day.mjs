// A brand-new player: the very first minutes of the game, with real taps.
export default async function ({ page, shot, tap, s, wait, log }) {
  const buttons = async () => (await page.getByRole('button').allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const state = () => s(x => { const st = x.store.get(); const p = st.profiles[st.activeProfile]; return { stack: x.ui.state().stack.map(e => e.id), near: x.ui.state().near && x.ui.state().near.label, moments: x.ui.state().moments.length, pos: x.world.playerPos(), pearls: p && p.wallet.pearls }; });
  const size = page.viewportSize();
  /** Real finger drag on the world (floating joystick). */
  const drag = async (dx, dy, ms = 1200, from = [size.width * 0.5, size.height * 0.45]) => {
    const cdp = await page.context().newCDPSession(page);
    const pt = (x, y) => [{ x, y, id: 1, radiusX: 8, radiusY: 8, force: 1 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(from[0], from[1]) });
    const steps = 8;
    for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(from[0] + (dx * i) / steps, from[1] + (dy * i) / steps) }); await wait(30); }
    await wait(ms);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
  };
  await wait(800);
  // a site with the family cloud asks a new device first who plays (create a character or join the
  // family); without it the creator opens at once
  await page.getByRole('button', { name: /Crear mi personaje|Conejito/ }).first().waitFor({ timeout: 15000 });
  if (await page.getByRole('button', { name: /Crear mi personaje/ }).count()) { await tap('Crear mi personaje'); await wait(900); }
  await tap('Conejito');
  await tap('Siguiente');
  await tap(page.locator('.app-frame.is-top button').filter({ hasNotText: /./ }).nth(9)).catch(() => log('no swatch tapped'));
  await tap('Siguiente');
  await page.locator('input').first().fill('Nube');
  await tap('¡Listo!');
  await wait(2500);

  // Lumi's welcome (once per player): a look at it, then "Saltar"
  if (await page.getByRole('button', { name: 'Saltar' }).count()) {
    await shot('lumi-welcome');
    await tap('Saltar');
    await wait(600);
  } else log('no welcome from Lumi');

  // the daily gift
  await tap('Abrir', { exact: true });
  await wait(700);
  await shot('mi-dia');
  await tap('¡Abrir!');
  await wait(700);
  await shot('gift-1');
  await wait(1600);
  await shot('gift-2');
  log('gift:', JSON.stringify(await state()), '| buttons:', (await buttons()).join(' | '));
  // close whatever is open and go back to the island
  for (let i = 0; i < 4; i++) {
    const st = await state();
    if (!st.stack.length && !st.moments) break;
    const close = page.getByRole('button', { name: /Cerrar|¡Genial!|Listo|Seguir|OK|Continuar/ }).first();
    if (await close.count()) await tap(close).catch(() => undefined); else await s(x => x.ui.home());
    await wait(500);
  }
  await shot('back-on-island');
  log('island:', JSON.stringify(await state()), '| buttons:', (await buttons()).join(' | '));

  // walk with a finger: drag up-left (toward the fountain)
  await drag(-40, -70, 900);
  await shot('walking');
  log('after drag:', JSON.stringify(await state()));

  // go to Mimi and talk (the walk is scripted, the taps are real)
  await s(x => { void x.world.walkTo({ kind: 'npc', id: 'mimi' }, { interact: false }); });
  for (let i = 0; i < 20; i++) { await wait(400); if ((await state()).near === 'Mimi') break; }
  await wait(500);
  await shot('near-mimi');
  await tap('Hablar');
  await wait(1200);
  await shot('talk-1');
  log('talk:', JSON.stringify(await state()), '| buttons:', (await buttons()).join(' | '));
  // tap through the dialogue
  for (let i = 0; i < 8; i++) {
    const st = await state();
    if (!st.stack.includes('talk')) break;
    const b = await buttons();
    log(`talk step ${i}:`, b.join(' | '));
    await page.touchscreen.tap(size.width / 2, size.height * 0.8);
    await wait(900);
    if (i < 4) await shot('talk-step-' + i);
  }
  await shot('after-talk');
  log('after talk:', JSON.stringify(await state()), '| buttons:', (await buttons()).join(' | '));
}
