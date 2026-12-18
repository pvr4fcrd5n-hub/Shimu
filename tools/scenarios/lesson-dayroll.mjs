// Review: the day rolls over while a lesson is open, then the child finishes it. Nothing may be lost
// or paid twice, and the summary must still make sense. Also: every answer wrong and exam grade.
import { lessonHelpers } from './lesson-lib.mjs';
export default async function (api) {
  const { page, s, tap, shot, log, wait } = api;
  const h = lessonHelpers(api);
  await h.newFamily({ who: 0 });
  const plan = await s(x => x.dev.study.plan());
  await s(x => x.ui.open('lesson', { quest: x.dev.study.plan().find(q => q.status === 'open').id }));
  await wait(800);
  const b = await h.save();
  let n = 0;
  await h.playLesson({ onStep: async (c, i) => { if (i === 2) { await s(x => x.dev.advanceDays(1)); await wait(800); log('day rolled; stack', JSON.stringify(await h.stack())); await shot('rolled'); } } });
  await wait(2500);
  await shot('summary');
  const a = await h.save();
  log('pearls', b.pearls, '->', a.pearls, 'stars', b.stars, '->', a.stars);
  log('quests', JSON.stringify(a.quests), 'sessions', a.sessions);
  log('summary text', (await page.locator('.s-lsum').innerText().catch(() => '(none)')).replace(/\n/g, ' | '));
  await tap('¡Listo!').catch(() => log('no Listo'));
  await wait(500);
  log('stack', JSON.stringify(await h.stack()));
  h.report();
}
