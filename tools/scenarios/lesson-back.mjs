// Review: Android back (history back) on a running lesson asks first; stay keeps the place; leave closes.
import { lessonHelpers } from './lesson-lib.mjs';
export default async function (api) {
  const { page, s, tap, shot, log, wait } = api;
  const h = lessonHelpers(api);
  await h.newFamily({ who: 0 });
  await s(x => x.ui.open('quests')); await wait(400);
  await s(x => x.dev.lesson({ packId: 'ingles-inicio', mode: 'learn', questions: 6 }));
  await wait(700);
  await page.goBack(); await wait(500);
  h.check(await page.getByRole('button', { name: 'Seguir estudiando' }).count() === 1, 'back asks');
  await shot('back-dialog');
  await tap('Seguir estudiando'); await wait(300);
  h.check((await h.stack()).at(-1) === 'lesson', 'stayed');
  await page.goBack(); await wait(500);
  await tap('Salir', { exact: true }); await wait(500);
  h.check(!(await h.stack()).includes('lesson'), 'left');
  log('stack', JSON.stringify(await h.stack()));
  h.report();
}
