// The whole road of a study quest, with real taps:
//   the teacher offers "Estudiar" (Talk) → the lesson opens → two answers → X → "Salir" (draft kept)
//   → page reload → the same quest opens again and says "Seguimos donde te quedaste"
//   → double taps on Comprobar and Seguir count once → the lesson ends → rewards paid once
//   → opening the quest again says it is done.
// Run: node tools/play.mjs --port 5262 --stub --keep-save --scenario tools/scenarios/lesson-flow.mjs --out <dir> [--preset tablet]
import { lessonHelpers } from './lesson-lib.mjs';

export default async function (api) {
  const { page, s, tap, shot, log, wait } = api;
  const h = lessonHelpers(api);
  const who = Number(process.env.WHO ?? 0);
  await h.newFamily({ who });

  const plan = await s(x => x.dev.study.plan());
  const card = plan.find(c => c.status === 'open');
  h.check(!!card, 'the player has an open study quest');
  log('quest', card.title, 'with', card.npcName, card.key);
  const start = await h.save();

  // ── the teacher offers the lesson ──
  await s((x, npc) => x.ui.open('talk', { npc }), card.npc);
  await wait(700);
  let offered = false;
  // the teacher's lines are typed out, and slowly when the machine is busy: wait up to half a minute
  for (let i = 0; i < 30 && !offered; i++) {
    await wait(600);
    if (await page.getByRole('button', { name: /^Estudiar/ }).count()) { offered = true; break; }
    if (await page.locator('.k-say__next').count()) await tap(page.locator('.k-say__next'), { after: 400, small: true });
  }
  h.check(offered, 'the teacher offers "Estudiar"');
  await shot('talk-estudiar');
  await tap(page.getByRole('button', { name: /^Estudiar/ }).first(), { after: 900 });
  const st1 = await s(x => x.ui.get().stack.map(e => ({ id: e.id, props: e.props })));
  h.check(st1.length === 1 && st1[0].id === 'lesson' && st1[0].props.quest === card.id, 'Estudiar opens the lesson of that quest: ' + JSON.stringify(st1));

  // ── answer two questions, then leave with the X ──
  let answered = 0;
  for (let n = 0; n < 30 && answered < 2; n++) {
    const c = await h.cur();
    if (c.kind === 'teach') { await tap('¡Entendido!'); continue; }
    if (c.kind !== 'question') break;
    if (await page.getByRole('button', { name: 'Ya lo leí' }).count()) { await tap('Ya lo leí'); continue; }
    if (!c.answered) { await h.answer(c); answered++; }
    await tap('Seguir', { exact: true });
  }
  const before = await h.cur();
  await tap('Salir de la lección');
  await shot('leave-confirm');
  h.check(await page.getByText('Guardamos tu avance para después.').count() > 0, 'the leave dialog says the progress is kept');
  await tap('Salir', { exact: true });
  h.check(!(await h.stack()).includes('lesson'), 'Salir closes the lesson');
  const mid = await h.save();

  // ── reload the page: the draft brings the child back to the same place ──
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 90000 });
  await wait(800);
  await s((x, id) => x.ui.open('lesson', { quest: id }), card.id);
  await wait(500);
  h.check(await page.getByText('Seguimos donde te quedaste').count() > 0, 'the toast says the lesson goes on');
  await shot('resumed');
  const after = await h.cur();
  h.check(after.prog.done === before.prog.done, `same progress after the reload (${before.prog.done} → ${after.prog.done})`);
  const mid2 = await h.save();
  h.check(JSON.stringify(mid.items) === JSON.stringify(mid2.items), 'the reload changed no mastery');

  // ── double taps: Comprobar twice, then Seguir twice ──
  for (let n = 0; n < 20; n++) {
    const c = await h.cur();
    if (c.kind === 'teach') { await tap('¡Entendido!'); continue; }
    if (c.kind !== 'question' || c.answered) { await tap('Seguir', { exact: true }); continue; }
    if (await page.getByRole('button', { name: 'Ya lo leí' }).count()) { await tap('Ya lo leí'); continue; }
    if (c.type === 'memory') { await h.answer(c); await tap('Seguir', { exact: true }); continue; }
    const pre = await h.save();
    await h.answer(c, { submit: false });
    const btn = page.getByRole('button', { name: 'Comprobar', exact: true });
    const box = await btn.boundingBox();
    const x0 = box.x + box.width / 2, y0 = box.y + box.height / 2;
    await page.touchscreen.tap(x0, y0);
    await wait(90);
    await page.touchscreen.tap(x0, y0); // the second finger lands on whatever is there now (the panel's Seguir)
    await wait(500);
    const c2 = await h.cur();
    h.check(c2.kind === 'question' && c2.idx === c.idx && !!c2.answered, 'a double tap on Comprobar does not skip the feedback');
    const post = await h.save();
    const m0 = pre.items[c.key]?.seen ?? 0, m1 = post.items[c.key]?.seen ?? 0;
    h.check(m1 === m0 + 1, `the answer is recorded once (seen ${m0} → ${m1})`);
    await shot('double-tap-feedback');
    const p0 = c2.prog.done;
    const sb = await page.getByRole('button', { name: 'Seguir', exact: true }).boundingBox();
    await page.touchscreen.tap(sb.x + sb.width / 2, sb.y + sb.height / 2);
    await wait(90);
    await page.touchscreen.tap(sb.x + sb.width / 2, sb.y + sb.height / 2);
    await wait(600);
    const c3 = await h.cur();
    h.check(c3.kind === 'done' || (c3.kind === 'question' && !c3.answered), 'a double tap on Seguir moves one step only (the next question waits for an answer)');
    log('progress after double Seguir', p0, '→', c3.prog.done);
    break;
  }

  // ── finish ──
  await h.playLesson({});
  await wait(2600);
  await shot('summary');
  h.check(await page.getByText('¡Lección terminada!').count() > 0, 'the summary shows');
  await tap('¡Listo!');
  const end = await h.save();
  const q = end.quests.find(x => x.id === card.id);
  h.check(q && q.status !== 'open', 'the quest is done: ' + JSON.stringify(q));
  h.check(end.sessions === start.sessions + 1, `one session stored (${start.sessions} → ${end.sessions})`);
  log('pearls', start.pearls, '→', end.pearls, 'stars', start.stars, '→', end.stars);
  h.check(end.pearls > start.pearls, 'the quest paid');

  // ── the same quest again: done, nothing paid twice ──
  await s((x, id) => x.ui.open('lesson', { quest: id }), card.id);
  await wait(600);
  await shot('already-done');
  h.check(await page.getByText('¡Esta lección ya está hecha!').count() > 0, 'opening a finished quest says it is done');
  await tap('¡Listo!');
  const end2 = await h.save();
  h.check(end2.pearls === end.pearls && end2.sessions === end.sessions, 'nothing paid twice');
  h.check(await s((x, k) => localStorage.getItem('shimu.lesson.' + x.store.get().activeProfile), card.key) === null, 'the draft is cleared');
  h.report();
}
