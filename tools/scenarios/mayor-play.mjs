// The older player's Mis metas, end to end with real taps (play style 'grande' = Mar; Luna and Sol are 'peque').
//   node tools/play.mjs --port 5253 --scenario tools/scenarios/mayor-play.mjs --out <dir> --preset phone|tablet [--time 21]
import { makeKit } from './mayor-lib.mjs';

export default async function (api) {
  const { page, shot, tap, s, wait, log } = api;
  const k = makeKit(api);
  const { check, press, quest, sheet } = k;

  await k.setup();
  await k.openDay();
  await k.scrollToText('Mis metas');
  await shot('mis-metas-vacio');
  const first = await k.ownInfo();
  check('Mar (grande) may have goals, none yet', first.allowed && first.canAdd && first.titles.length === 0, JSON.stringify(first));

  // ── a suggested goal ──
  await press('Agregar una meta');
  await wait(500);
  await shot('ideas');
  await press('Leer 20 minutos');
  await wait(400);
  await shot('cuando');
  check('the sheet says the parents will see it', /Tus papás la verán/.test(await sheet().innerText()));
  await sheet().evaluate(el => el.querySelector('.k-sheet__body')?.scrollTo(0, 9999));
  await wait(300);
  await shot('cuando-abajo');
  await press('¡Listo!');
  await wait(900);
  let r = await k.read();
  const leer = r.own.find(t => t.title === 'Leer 20 minutos');
  check('suggested goal saved as a self task, needs approval, only for Mar', !!leer && leer.needsApproval && leer.who.length === 1 && leer.sched === 'once' && leer.tod === 'tarde' && leer.effort === 2, JSON.stringify(leer));
  check('its quest is open and marked self', r.quests.some(q => q.title === 'Leer 20 minutos' && q.status === 'open' && q.self));
  await shot('primera-meta');

  // ── a written goal (the rules clean the text) ──
  await press('Agregar una meta');
  await press('Escribir la mía');
  await wait(400);
  await shot('escribir');
  await tap(page.locator('.s-quests-goal input'));
  await page.keyboard.type('  Terminar    mi   libro  ');
  await wait(200);
  await press(page.getByRole('radio', { name: 'Libro' }));
  await shot('escribir-listo');
  await press('Siguiente');
  await wait(400);
  await press(page.getByRole('radio', { name: /Todos los días/ }));
  await press(page.getByRole('radio', { name: /Grande/ }));
  await press(page.getByRole('radio', { name: /Noche/ }));
  await shot('cuando-escrita');
  await press('¡Listo!');
  await wait(900);
  r = await k.read();
  const libro = r.own.find(t => t.title === 'Terminar mi libro');
  check('written goal: text cleaned, daily, effort 3, noche', !!libro && libro.sched === 'daily' && libro.effort === 3 && libro.tod === 'noche', JSON.stringify(libro));

  // ── do the first one: it waits for the parents, no pearls yet ──
  const before = r.pearls;
  await k.scrollToText('Mis metas');
  await shot('dos-metas');
  await press(quest('Leer 20 minutos').getByRole('button', { name: '¡Ya lo hice!' }));
  await wait(1500);
  r = await k.read();
  check('doing it makes it wait (pending), pays nothing yet', r.quests.find(q => q.title === 'Leer 20 minutos')?.status === 'pending' && r.pearls === before, `pearls ${before} → ${r.pearls}`);
  await k.scrollToText('Mis metas');
  await shot('esperando');

  // ── a third goal (the day's last), then the limit ──
  await press('Agregar una meta');
  await press('Hacer ejercicio');
  await press(page.getByRole('radio', { name: /Todos los días/ }));
  await press('¡Listo!');
  await wait(900);
  let info = await k.ownInfo();
  check('three goals added today: the add button is locked', !info.canAdd && info.addedToday === 3, JSON.stringify(info));
  await k.scrollToText('Mis metas');
  await wait(300);
  await shot('limite-hoy');
  await press(page.locator('.s-quests__addgoal'));
  await wait(500);
  await shot('limite-aviso');
  check('tapping the locked button explains, does not open the sheet', (await k.top()).join() === 'quests' && !(await page.locator('.s-quests-goal').count()));

  // ── remove the written one (with a confirm); the limit does not come back ──
  await press(quest('Terminar mi libro').getByRole('button', { name: 'Quitar' }));
  await wait(500);
  await shot('quitar-confirm');
  await press(page.locator('.k-sheet').getByRole('button', { name: 'Mejor la dejo' }));
  await wait(500);
  r = await k.read();
  check('"Mejor la dejo" keeps the goal', r.own.some(t => t.title === 'Terminar mi libro'));
  await press(quest('Terminar mi libro').getByRole('button', { name: 'Quitar' }));
  await press(page.locator('.k-sheet').getByRole('button', { name: 'Quitar' }));
  await wait(900);
  r = await k.read();
  check('removed for good (task and quest gone)', !r.own.some(t => t.title === 'Terminar mi libro') && !r.quests.some(q => q.title === 'Terminar mi libro'));
  info = await k.ownInfo();
  check('removing does not give the day\'s slot back', !info.canAdd && info.addedToday === 3 && info.active === 2, JSON.stringify(info));
  await shot('quitada');

  // ── the parent sees it and approves: the reward arrives once ──
  await k.openParent('Aprobar');
  await shot('parent-aprobar');
  const txt = await page.locator('.s-parent__page').innerText();
  check('Aprobar marks it "Meta propia", with Mar\'s name', /Meta propia/.test(txt) && /Mar/.test(txt) && /Leer 20 minutos/.test(txt));
  check('the note says own goals wait until a parent answers', /metas propias/i.test(txt) && /hasta que/.test(txt));
  const p0 = (await k.read()).pearls, s0 = (await k.read()).stars;
  await press(page.locator('.s-parent__approval').filter({ hasText: 'Leer 20 minutos' }).getByRole('button', { name: 'Aprobar' }));
  await wait(1200);
  r = await k.read();
  check('approved: +14 perlas +2 estrellas, once', r.pearls === p0 + 14 && r.stars === s0 + 2 && r.quests.find(q => q.title === 'Leer 20 minutos')?.status === 'done', `${p0}→${r.pearls}, ${s0}→${r.stars}`);
  await wait(1500);
  const again = await k.read();
  check('nothing more arrives later', again.pearls === r.pearls && again.stars === r.stars);
  await shot('parent-aprobada');

  await k.parentNav('Tareas');
  await shot('parent-tareas');
  const tt = await page.locator('.s-parent__page').innerText();
  check('Tareas: own goals in their own group with the name, not editable', /Metas propias/.test(tt) && /Mar/.test(tt) && !(await page.locator('.s-parent__own button[aria-label^="Editar"]').count()));

  // ── the option off: the goal pays at once ──
  await k.parentNav('Opciones');
  await shot('parent-opciones');
  await press(page.getByRole('switch', { name: /metas propias/i }));
  await wait(500);
  r = await k.read();
  check('option off saved, existing goals follow', r.opt === false && r.own.every(t => t.needsApproval === false), JSON.stringify({ opt: r.opt, own: r.own.map(t => t.needsApproval) }));
  await shot('parent-opcion-apagada');
  await k.openDay();
  const p1 = (await k.read()).pearls;
  await k.scrollToText('Mis metas');
  await press(quest('Hacer ejercicio').getByRole('button', { name: '¡Ya lo hice!' }));
  await wait(1600);
  r = await k.read();
  check('with the option off it pays at once (+14)', r.quests.find(q => q.title === 'Hacer ejercicio')?.status === 'done' && r.pearls === p1 + 14, `${p1}→${r.pearls}`);
  await k.scrollToText('Mis metas');
  await shot('hecha-al-momento');

  // ── the next day: what repeats and what does not ──
  await s(x => x.dev.advanceDays(1));
  await wait(1200);
  await k.openDay();
  r = await k.read();
  const titles = r.quests.map(q => q.title);
  check('next day: the daily goal is back, open', r.quests.find(q => q.title === 'Hacer ejercicio')?.status === 'open');
  check('next day: "solo hoy" and removed goals are gone', !titles.includes('Leer 20 minutos') && !titles.includes('Terminar mi libro'), titles.join(' | '));
  info = await k.ownInfo();
  check('next day: slots are back', info.canAdd && info.addedToday === 0, JSON.stringify(info));
  await k.scrollToText('Mis metas');
  await shot('dia-siguiente');

  // option off: the sheet promises the prize at once
  await press('Agregar una meta');
  await press('Practicar inglés');
  await sheet().evaluate(el => el.querySelector('.k-sheet__body')?.scrollTo(0, 9999));
  await wait(300);
  check('option off: the sheet says the prize comes at once', /al momento/.test(await sheet().innerText()));
  await shot('cuando-sin-ok');
  await press('¡Listo!');
  await wait(800);
  await k.scrollToText('Mis metas');
  await shot('dos-metas-dia2');

  // ── own goals never auto-approve; a parent-made waiting task does after 3 days ──
  await s(x => { x.actions.setOptions({ selfTasksNeedApproval: true }); x.actions.addTask({ title: 'Tender mi cama', effort: 1, assignees: [x.store.get().activeProfile], schedule: { kind: 'once', day: x.app.game.env().day }, needsApproval: true, category: 'hogar' }); });
  await wait(600);
  await k.openDay();
  await press(quest('Practicar inglés').getByRole('button', { name: '¡Ya lo hice!' }));
  await wait(900);
  await press(quest('Tender mi cama').getByRole('button', { name: '¡Ya lo hice!' }));
  await wait(900);
  r = await k.read();
  check('both wait', ['Practicar inglés', 'Tender mi cama'].every(t => r.quests.find(q => q.title === t)?.status === 'pending'), JSON.stringify(r.quests.map(q => [q.title, q.status])));
  const b4 = await k.read();
  await s(x => x.dev.advanceDays(4));
  await wait(1200);
  r = await k.read();
  const waiting = await s(x => x.selectors.approvals(x.store.get()).map(a => a.quest.title));
  check('after 4 days the parent task was approved on its own (+8 perlas)', r.pearls === b4.pearls + 8 && !waiting.includes('Tender mi cama'), `${b4.pearls}→${r.pearls}, waiting: ${waiting.join(' | ')}`);
  check('after 4 days the own goal still waits for a parent', waiting.length === 1 && waiting[0] === 'Practicar inglés', waiting.join(' | '));
  await k.openDay();
  await k.scrollToText('Mis metas');
  await shot('sigue-esperando');

  // ── a 'peque' sees none of it ──
  await k.switchTo('Luna');
  const lunaInfo = await k.ownInfo();
  await k.openDay();
  const body = await page.locator('.s-quests').innerText();
  check('Luna (peque): selector says not allowed and the screen shows no Mis metas', !lunaInfo.allowed && !/Mis metas|Agregar una meta/.test(body), JSON.stringify(lunaInfo));
  await shot('peque');
  k.done();
}
