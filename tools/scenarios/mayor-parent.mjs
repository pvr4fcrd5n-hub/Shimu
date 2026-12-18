// The parents' side of the older-sibling features, with real taps: Estilo de juego per player, the
// Mis metas part appearing and disappearing, "¿Para quién?" and the routine "Hermana o hermano mayor"
// only for Mar, own goals in Tareas, the notes in Aprobar.
//   node tools/play.mjs --port 5253 --scenario tools/scenarios/mayor-parent.mjs --out <dir> --preset phone|tablet [--time 21]
import { makeKit } from './mayor-lib.mjs';

export default async function (api) {
  const { page, shot, tap, s, wait, log } = api;
  const k = makeKit(api);
  const { check, press, quest } = k;
  const stages = () => s(x => { const st = x.store.get(); return st.order.map(id => st.profiles[id].name + ':' + st.profiles[id].stage).join(' '); });
  const radioOf = (name, label) => page.locator('.s-parent__player').filter({ hasText: name }).getByRole('radio', { name: label });

  await k.setup({ who: 1 }); // Sol is playing
  await k.openParent('Aprobar');
  const emptyText = await page.locator('.s-parent__page').innerText();
  check('Aprobar (empty) says own goals wait until a parent answers', /metas propias/i.test(emptyText) && /3 días/.test(emptyText), emptyText.replace(/\s+/g, ' ').slice(0, 160));
  await shot('aprobar-vacio');

  // ── Jugadores: Estilo de juego ──
  await k.parentNav('Jugadores');
  await shot('jugadores');
  check('each card shows its style (Luna and Sol Peque, Mar Grande)', await radioOf('Luna', /Peque/).getAttribute('aria-checked') === 'true' && await radioOf('Sol', /Peque/).getAttribute('aria-checked') === 'true' && await radioOf('Mar', /Grande/).getAttribute('aria-checked') === 'true', await stages());
  const txt = await page.locator('.s-parent__page').innerText();
  check('the two choices read "Peque (7 a 9)" and "Grande (10 o más)"', /Peque \(7 a 9\)/.test(txt) && /Grande \(10 o más\)/.test(txt));

  // Sol is a peque: no Mis metas
  await k.openDay();
  check('Sol (peque): no Mis metas on Mi día', !/Mis metas|Agregar una meta/.test(await page.locator('.s-quests').innerText()));
  await shot('sol-peque');

  // the parent makes Sol a 'grande'
  await k.openParent('Jugadores');
  await press(radioOf('Sol', /Grande/));
  await wait(500);
  check('Sol saved as grande', (await stages()).includes('Sol:grande'), await stages());
  await shot('sol-grande-elegido');
  await k.openDay();
  await k.scrollToText('Mis metas');
  check('Sol (grande): Mis metas appears with the add button', /Mis metas/.test(await page.locator('.s-quests').innerText()) && (await page.getByRole('button', { name: /Agregar una meta/ }).count()) === 1);
  await shot('sol-grande');
  await press('Agregar una meta');
  await press('Ordenar mi cuarto');
  await press('¡Listo!');
  await wait(800);
  let r = await k.read();
  check('Sol set a goal', r.own.some(t => t.title === 'Ordenar mi cuarto' && t.who.length === 1));

  // back to peque: the part disappears, the goal stays for the parents
  await k.openParent('Jugadores');
  await press(radioOf('Sol', /Peque/));
  await wait(500);
  await shot('sol-peque-otra-vez');
  check('Sol saved as peque again', (await stages()).includes('Sol:peque'), await stages());
  await k.openDay();
  const solBody = await page.locator('.s-quests').innerText();
  check('Sol (peque again): no Mis metas, no Agregar, no Quitar', !/Mis metas|Agregar una meta|Quitar/.test(solBody));
  await shot('sol-sin-metas');
  r = await k.read();
  check('the goal stays in the family tasks (parents manage it)', r.own.some(t => t.title === 'Ordenar mi cuarto'));
  await k.openParent('Tareas');
  check('Tareas lists it under Metas propias with Sol\'s name', /Metas propias/.test(await page.locator('.s-parent__page').innerText()) && (await page.locator('.s-parent__own').innerText()).includes('Sol'));
  await shot('tareas-meta-de-sol');
  // the parent deletes it (the only thing allowed)
  await press(page.getByRole('button', { name: /Borrar la meta Ordenar mi cuarto de Sol/ }));
  await wait(400);
  await shot('tareas-borrar-meta');
  await press(page.locator('.k-sheet').getByRole('button', { name: 'Borrar' }));
  await wait(700);
  r = await k.read();
  check('the parent deleted the goal', !r.own.length && !r.quests.some(q => q.title === 'Ordenar mi cuarto'));

  // ── Rutinas e ideas: ¿Para quién? and the routine "mayor" ──
  await k.openParent('Tareas');
  await press('Rutinas e ideas');
  await wait(500);
  await shot('rutinas');
  const ideas = await page.locator('.s-parent-ideas__top').innerText();
  check('the sheet asks "¿Para quién?" with Todos and the names', /¿Para quién\?/.test(ideas) && /Todos/.test(ideas) && /Luna/.test(ideas) && /Mar/.test(ideas));
  const firstRoutine = await page.locator('.s-parent-ideas__routine').first().innerText();
  check('the routine for older players comes first, suggested for Mar', /Hermana o hermano mayor/.test(firstRoutine) && /Ideal para Mar/.test(firstRoutine), firstRoutine.replace(/\s+/g, ' ').slice(0, 120));
  await press(page.getByRole('button', { name: /Agregar para Mar/ }));
  await wait(900);
  const mayor = await s(x => { const st = x.store.get(); const mar = st.order[2]; return Object.values(st.family.tasks).map(t => ({ title: t.title, who: t.assignees === 'all' ? 'all' : t.assignees.join(), mar: t.assignees !== 'all' && t.assignees.length === 1 && t.assignees[0] === mar })); });
  check('8 tasks added, every one only for Mar', mayor.length === 8 && mayor.every(t => t.mar), JSON.stringify(mayor.map(t => t.who)));
  await shot('rutina-agregada');
  // pick a name first, then an idea for just that player
  await press(page.getByRole('radio', { name: 'Sol' }).first());
  await press(page.getByRole('radio', { name: /Ideas sueltas/ }));
  await wait(300);
  await shot('ideas-para-sol');
  await press(page.getByRole('button', { name: /Agregar Regar las plantas/ }));
  await wait(700);
  const regar = await s(x => { const st = x.store.get(); const t = Object.values(st.family.tasks).find(t => t.title === 'Regar las plantas'); return t && (t.assignees === 'all' ? 'all' : t.assignees.map(id => st.profiles[id].name).join()); });
  check('an idea picked with "Sol" selected is only for Sol', regar === 'Sol', String(regar));
  await s(x => x.ui.close());
  await wait(300);

  // each player sees only their own: Mar has them, Luna and Sol do not
  const titlesOf = async () => (await page.locator('.s-quests [data-qid] .k-quest__title').allInnerTexts()).join(' | ');
  await k.switchTo('Mar'); await k.openDay();
  const marT = await titlesOf();
  check('Mar sees the routine\'s tasks', /Cuidar a los peques un rato/.test(marT) && /Sacar la basura/.test(marT), marT);
  await shot('mar-con-rutina');
  await k.switchTo('Luna'); await k.openDay();
  const lunaT = await titlesOf();
  check('Luna sees none of them', !/Cuidar a los peques|Sacar la basura|Regar las plantas/.test(lunaT), lunaT);
  await k.switchTo('Sol'); await k.openDay();
  const solT = await titlesOf();
  check('Sol sees only "Regar las plantas"', /Regar las plantas/.test(solT) && !/Cuidar a los peques|Sacar la basura/.test(solT), solT);
  await shot('sol-con-idea');
  k.done();
}
