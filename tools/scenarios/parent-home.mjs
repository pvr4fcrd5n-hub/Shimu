// The first page of the Zona de papás: what a parent can do, one tap away.
//   node tools/play.mjs --port 8787 --scenario tools/scenarios/parent-home.mjs --out <dir> --preset phone
// On a site with the family cloud it also checks the invitation to link devices.
export default async function ({ page, shot, s, wait, log }) {
  const fails = [];
  const check = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) fails.push(name); };
  await wait(500);
  const ids = await s(async x => {
    await x.dev.newGame({ profiles: 1, names: ['Luna'], stages: ['peque'] });
    x.actions.addRoutine('vacaciones'); x.actions.setPin('2468'); x.actions.completeSetup();
    x.dev.give({ xp: 300, pearls: 120, stars: 12 });
    return x.store.get().order.slice();
  });
  await wait(1200);
  for (let i = 0; i < 8; i++) { await s(x => { x.ui.home(); x.ui.nextMoment?.(); }); await wait(120); }
  await s(x => x.ui.open('parent', {}));
  await wait(700);
  for (const d of '2468') { await page.getByRole('button', { name: d, exact: true }).first().click({ force: true }); await wait(120); }
  await wait(1200);
  await shot('inicio');
  const sees = l => l.evaluate(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight; });
  const tile = name => page.locator('.s-parent__tile').filter({ hasText: name });
  check('six things to do', (await page.locator('.s-parent__tile').count()) === 6);
  const small = await page.locator('.s-parent__tile').evaluateAll(els => els.map(e => e.getBoundingClientRect()).filter(r => r.width < 52 || r.height < 52).length);
  check('every tile is a comfortable target', small === 0);
  const cut = await page.locator('.s-parent__tile').evaluateAll(els => els.filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent));
  check('no label is cut', cut.length === 0, cut.join(' | '));
  const home = async () => { await page.locator('[role=tab]:visible, .s-parent__rail-btn:visible').filter({ hasText: 'Inicio' }).first().click({ force: true }); await wait(500); };

  // stars: the tile and the button on the child's card both land on the form, ready to give
  const stars = () => s((x, id) => x.store.get().profiles[id].wallet.stars, ids[0]);
  const before = await stars();
  await page.locator('.s-parent__kid').getByRole('button', { name: 'Dar estrellas' }).click({ force: true });
  await wait(700);
  const give = page.getByRole('button', { name: /^Dar \d estrella/ }).first();
  check('"Dar estrellas" lands on the form', await sees(give));
  await shot('estrellas');
  await page.locator('.s-parent__bonus').getByRole('button', { name: /más|aumentar|\+/i }).first().click({ force: true }).catch(() => log('no plus button'));
  await wait(200);
  await give.click({ force: true });
  await wait(700);
  const got = (await stars()) - before;
  check('the child gets the stars', got === 2, `+${got}`);
  await home();
  await tile('Dar estrellas').click({ force: true });
  await wait(600);
  check('the tile lands on the stars too', await sees(page.getByRole('button', { name: /^Dar \d estrella/ }).first()));

  for (const [name, text, shotName] of [['Nueva tarea', '¿Qué hay que hacer?', 'tarea'], ['Nuevo premio', '¿Cuántas perlas cuesta?', 'premio']]) {
    await home();
    await tile(name).click({ force: true });
    await wait(700);
    check(`"${name}" opens its form`, await page.getByText(text).first().isVisible());
    await shot(shotName);
    await page.locator('.k-sheet, [role=dialog]').last().getByRole('button', { name: 'Cerrar' }).first().click({ force: true });
    await wait(400);
  }
  await home();
  await tile('Lecciones').click({ force: true });
  await wait(500);
  check('"Lecciones" opens Estudio', await page.getByText('Lecciones por día').first().isVisible());
  await home();
  if (await s(x => x.cloud?.status?.()?.available === true)) {
    check('alone on this device: the invitation to link', await page.getByText('¿Alguien más juega en otro dispositivo?').isVisible());
    await page.locator('.s-parent__alert').getByRole('button', { name: 'Enlazar dispositivos' }).click({ force: true });
    await wait(500);
    check('it opens Familia', await page.getByRole('button', { name: 'Crear código de familia' }).isVisible());
  } else log('this site has no family cloud: the invitation was not checked');
  if (fails.length) throw new Error(`${fails.length} failed: ${fails.join('; ')}`);
}
