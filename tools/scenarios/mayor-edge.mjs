// Review pass for Mis metas: odd texts, the 6-active limit, the same title as a parent task, changing the
// play style with goals on the list, "Aún no", a fast double tap on Aprobar. Real taps only (see mayor-lib.mjs).
//   node tools/play.mjs --port 5254 --scenario tools/scenarios/mayor-edge.mjs --out <dir> --preset phone|tablet [--time 21]
import { makeKit } from './mayor-lib.mjs';

export default async function (api) {
  const { page, shot, tap, s, wait } = api;
  const k = makeKit(api);
  const { check, press, quest, sheet } = k;

  await k.setup();
  await k.openDay();
  await k.scrollToText('Mis metas');

  const openWrite = async () => {
    await press('Agregar una meta');
    await press('Escribir la mía');
    await wait(350);
  };
  const typeGoal = async (text, { insert = false } = {}) => {
    await tap(page.locator('.s-quests-goal input'));
    if (insert) await page.keyboard.insertText(text); else await page.keyboard.type(text, { delay: 0 });
    await wait(200);
  };

  // ── only spaces: nothing to add ──
  await openWrite();
  await typeGoal('      ');
  await shot('solo-espacios');
  const nextBtn = page.getByRole('button', { name: 'Siguiente' });
  check('only spaces: "Siguiente" is disabled', await nextBtn.isDisabled());
  await page.keyboard.press('Enter');
  await wait(300);
  check('only spaces: Enter does not move on', /Escribe tu meta/.test(await sheet().innerText()));

  // ── a very long text is cut at the limit and still reads well on the card ──
  await sheet().locator('input').fill('');
  const long = 'Leer el libro de los dinosaurios y contar a mi familia lo que pasó en cada capítulo hasta la página cien';
  await typeGoal(long);
  const typed = await sheet().locator('input').inputValue();
  check('long text: the field stops at 60 letters', typed.length <= 60, `${typed.length}`);
  await shot('texto-largo');
  await press('Siguiente');
  await wait(300);
  await shot('texto-largo-cuando');
  await press('¡Listo!');
  await wait(1200);
  let r = await k.read();
  check('long goal saved, cut at 60', r.own.some(t => t.title.length > 40 && t.title.length <= 60), JSON.stringify(r.own.map(t => t.title)));
  await k.scrollToText('Mis metas');
  await shot('texto-largo-tarjeta');

  // ── emoji ──
  await openWrite();
  await typeGoal('Leer 📚 con papá ⭐', { insert: true });
  await press('Siguiente');
  await wait(300);
  await shot('emoji-cuando');
  const noteBox = await page.locator('.s-quests-goal__next').boundingBox();
  check('the line about what happens next is in sight without scrolling', !!noteBox && noteBox.y > 0 && noteBox.y + noteBox.height <= page.viewportSize().height, JSON.stringify(noteBox));
  await press('¡Listo!');
  await wait(1200);
  r = await k.read();
  check('emoji goal saved intact', r.own.some(t => t.title === 'Leer 📚 con papá ⭐'), JSON.stringify(r.own.map(t => t.title)));
  await k.scrollToText('Mis metas');
  await shot('emoji-tarjeta');

  // ── writing a goal that is already on the list is gently refused ──
  await openWrite();
  await typeGoal('  leer 📚 CON papá ⭐ ', { insert: true });
  await shot('meta-repetida');
  check('a written goal that already exists: Siguiente disabled and a kind line', await page.getByRole('button', { name: 'Siguiente' }).isDisabled() && /Ya tienes esa meta/.test(await sheet().innerText()));
  await page.keyboard.press('Enter');
  await wait(300);
  check('Enter does not move on either', /Escribe tu meta/.test(await sheet().innerText()));
  await press(sheet().getByRole('button', { name: 'Ver las ideas' }));
  await press(page.locator('.k-sheet').last().getByRole('button', { name: /Cerrar/ }));
  await wait(500);

  // ── the same title as a parent task: both stay, each in its own place ──
  await s(x => { const pid = x.store.get().activeProfile; x.actions.addTask({ title: 'Ordenar mi cuarto', effort: 2, assignees: [pid], schedule: { kind: 'daily' }, needsApproval: true, category: 'hogar', timeOfDay: 'tarde' }); });
  await wait(600);
  await k.openDay();
  await k.scrollToText('Mis metas');
  // the add day's limit is 3 and we already added 2; the third is the same title as the parent's
  await press('Agregar una meta');
  await wait(400);
  await shot('idea-igual-que-tarea');
  await press('Ordenar mi cuarto');
  await press('¡Listo!');
  await wait(1200);
  r = await k.read();
  const dup = r.quests.filter(q => q.title === 'Ordenar mi cuarto');
  check('parent task and own goal with the same title are two quests, one marked self', dup.length === 2 && dup.filter(q => q.self).length === 1, JSON.stringify(dup));
  await k.openDay();
  const mis = await page.locator('.s-quests__card.is-own').count();
  check('Mis metas shows only the own ones (3)', mis === 3, `${mis}`);
  await shot('mismo-titulo');
  // doing each one by tapping the right card
  const ownCard = page.locator('.s-quests__card.is-own').filter({ hasText: 'Ordenar mi cuarto' });
  await press(ownCard.getByRole('button', { name: '¡Ya lo hice!' }));
  await wait(1200);
  r = await k.read();
  check('the own one became pending, the parent one is still open', r.quests.filter(q => q.title === 'Ordenar mi cuarto').map(q => q.self + ':' + q.status).sort().join() === 'false:open,true:pending', JSON.stringify(r.quests.filter(q => q.title === 'Ordenar mi cuarto')));
  await k.openDay();
  await shot('mismo-titulo-esperando');

  // ── the parent answers "Aún no" to an own goal; the kid sees it open again with a kind line ──
  await k.openParent('Aprobar');
  await shot('aprobar-meta-igual');
  await press(page.locator('.s-parent__approval.is-own').getByRole('button', { name: 'Aún no' }));
  await wait(1200);
  await shot('aun-no');
  r = await k.read();
  check('"Aún no": the own goal is open again', r.quests.filter(q => q.title === 'Ordenar mi cuarto' && q.self).every(q => q.status === 'open'), JSON.stringify(r.quests.filter(q => q.title === 'Ordenar mi cuarto')));

  // ── double tap on Aprobar pays once ──
  await k.closeAll();
  await k.openDay();
  await k.scrollToText('Mis metas');
  await press(quest('Leer 📚 con papá ⭐').getByRole('button', { name: '¡Ya lo hice!' }));
  await wait(1200);
  await k.openParent('Aprobar');
  const p0 = await k.read();
  const btn = page.locator('.s-parent__approval').filter({ hasText: 'Leer 📚' }).getByRole('button', { name: 'Aprobar' });
  await btn.waitFor();
  await btn.evaluate(el => el.scrollIntoView({ block: 'center' }));
  await wait(400);
  const box = await btn.boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.touchscreen.tap(cx, cy);
  await page.touchscreen.tap(cx, cy);
  await wait(1500);
  const p1 = await k.read();
  const paid = p1.pearls - p0.pearls;
  check('double tap on Aprobar paid once', paid === 14 && p1.stars - p0.stars === 2, `+${paid} perlas, +${p1.stars - p0.stars} estrellas`);
  await shot('doble-toque');

  // ── "Aprobar todo" right after a single approve must not show an error ──
  // (an approve is still sliding out when "Aprobar todo" is pressed)

  // ── the limit of 6 active goals (3 per day: add 3 today, 3 tomorrow) ──
  await s(x => x.dev.advanceDays(1));
  await wait(1000);
  await k.openDay();
  r = await k.read();
  const info1 = await k.ownInfo();
  console.log('  day 2 info', JSON.stringify(info1));
  await s(x => x.actions.setOptions({ selfTasksNeedApproval: false }));
  let added = 0;
  for (const idea of ['Hacer ejercicio', 'Practicar inglés', 'Repasar mis apuntes', 'Ayudar en casa', 'Practicar mi música', 'Dibujar o inventar algo']) {
    const inf = await k.ownInfo();
    if (!inf.canAdd) { await s(x => x.dev.advanceDays(1)); await wait(900); await k.openDay(); }
    const now = await k.ownInfo();
    if (now.active >= now.maxActive) break;
    await k.scrollToText('Mis metas');
    await press('Agregar una meta');
    await wait(350);
    const idl = sheet().getByRole('button', { name: new RegExp('^' + idea) });
    if (await idl.isDisabled().catch(() => true)) { await press(sheet().getByRole('button', { name: /Cerrar|Close/ }).first()).catch(() => {}); continue; }
    await press(idl);
    await press(page.getByRole('radio', { name: /Todos los días/ }));
    await press('¡Listo!');
    await wait(900);
    added++;
  }
  const full = await k.ownInfo();
  console.log('  full info', JSON.stringify(full));
  check('six active goals reached', full.active === full.maxActive, JSON.stringify(full));
  await s(x => x.dev.advanceDays(1));
  await wait(900);
  await k.openDay();
  await k.scrollToText('Mis metas');
  const lim = await page.locator('.s-quests__addgoal').innerText();
  check('at 6: the tile says "Ya tienes 6 metas..." and is locked', /Ya tienes 6 metas/.test(lim), lim.replace(/\n/g, ' | '));
  await shot('limite-seis');
  await page.locator('.s-quests__addgoal').evaluate(el => el.scrollIntoView({ block: 'center' }));
  await shot('limite-seis-abajo');
  k.done();
}
