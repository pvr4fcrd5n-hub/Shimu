// Mi día → Estudio, with real taps: the study cards, "Empezar" opens the lesson, leaving keeps a
// draft so the card says "Seguir", finishing shows the card done with its stars, and when every
// lesson is done the "Práctica extra" card opens a practice.
// Run: node tools/play.mjs --port 5262 --stub --keep-save --scenario tools/scenarios/lesson-studylist.mjs --out <dir> [--preset tablet]
import { lessonHelpers } from './lesson-lib.mjs';

export default async function (api) {
  const { page, s, tap, shot, log, wait } = api;
  const h = lessonHelpers(api);
  const who = Number(process.env.WHO ?? 0);
  await h.newFamily({ who });
  const plan = await s(x => x.dev.study.plan());
  log('study quests:', plan.map(c => `${c.title} (${c.npcName})`).join(' · '));

  // a level-up moment may come over the summary: the child taps it away first
  const listo = async () => {
    for (let i = 0; i < 3; i++) {
      if (await page.getByRole('button', { name: '¡Genial!' }).count()) { await tap('¡Genial!', { after: 700 }); continue; }
      break;
    }
    await tap('¡Listo!');
  };
  const openStudy = async () => {
    await s(x => x.ui.open('quests'));
    await wait(700);
    const tab = page.getByRole('tab', { name: /Estudio/ });
    await tab.evaluate(el => el.scrollIntoView({ block: 'nearest', inline: 'center' })).catch(() => {});
    await tap(tab, { after: 600 });
  };

  await openStudy();
  await shot('estudio');
  h.check(await page.getByRole('button', { name: 'Empezar' }).count() === plan.length, 'one "Empezar" per study quest');

  // Empezar → the lesson of the first card
  await tap('Empezar');
  await wait(600);
  const st = await s(x => x.ui.get().stack.map(e => ({ id: e.id, props: e.props })));
  h.check(st.at(-1).id === 'lesson' && st.at(-1).props.quest === plan[0].id, 'Empezar opens the lesson of that card');
  // one answer, then leave
  for (let n = 0; n < 12; n++) {
    const c = await h.cur();
    if (c.kind === 'teach') { await tap('¡Entendido!'); continue; }
    if (await page.getByRole('button', { name: 'Ya lo leí' }).count()) { await tap('Ya lo leí'); continue; }
    if (c.kind === 'question' && !c.answered) { await h.answer(c); await tap('Seguir', { exact: true }); break; }
    await tap('Seguir', { exact: true });
  }
  await tap('Salir de la lección');
  await tap('Salir', { exact: true });
  await wait(500);
  h.check((await h.stack()).at(-1) === 'quests', 'back on Mi día');
  h.check(await page.getByRole('button', { name: 'Seguir', exact: true }).count() === 1, 'the card with a draft says "Seguir"');
  await shot('estudio-seguir');

  // Seguir → resumes, then finish every lesson of the day from Mi día
  await tap('Seguir', { exact: true });
  await wait(500);
  h.check(await page.getByText('Seguimos donde te quedaste').count() > 0, 'Seguir resumes the lesson');
  await h.playLesson({});
  await wait(2400);
  await listo();
  await wait(500);
  for (let k = 1; k < plan.length; k++) {
    if (!(await page.getByRole('button', { name: 'Empezar' }).count())) break;
    await tap('Empezar');
    await wait(500);
    await h.playLesson({});
    await wait(2400);
    await listo();
    await wait(500);
  }
  // the last lesson of the day can bring a level-up over the list: the child taps it away
  for (let i = 0; i < 3 && await page.getByRole('button', { name: '¡Genial!' }).count(); i++) await tap('¡Genial!', { after: 800 });
  await page.locator('.s-quests__body, .s-quests__scroll, .k-screen__body').first().evaluate(el => el.scrollTo({ top: 0 })).catch(() => {});
  await shot('estudio-done');
  h.check(await page.locator('.s-study__stars').count() === plan.length, 'every done card shows its stars');
  h.check(await page.getByText('Práctica extra').count() === 1, 'the "Práctica extra" card shows when all are done');

  // Práctica extra
  const before = await h.save();
  await tap('Practicar');
  await wait(600);
  const st2 = await s(x => x.ui.get().stack.map(e => ({ id: e.id, props: e.props })));
  h.check(st2.at(-1).id === 'lesson' && !!st2.at(-1).props.practice, 'Practicar opens a practice');
  await h.playLesson({});
  await wait(2400);
  await shot('practice-summary');
  await listo();
  const after = await h.save();
  log('practice paid pearls', before.pearls, '→', after.pearls, 'extra', before.extra, '→', after.extra);
  h.check(after.pearls > before.pearls, 'the first practice of the day pays');
  h.report();
}
