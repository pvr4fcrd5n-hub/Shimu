// Review: the lesson under a fake notch (47 px) and home bar (34 px): question and summary.
import { lessonHelpers } from './lesson-lib.mjs';
export default async function (api) {
  const { page, s, shot, wait } = api;
  const h = lessonHelpers(api);
  await h.newFamily({ who: 0 });
  await page.addStyleTag({ content: ':root{--safe-t:47px;--safe-b:34px}' });
  await s(x => x.dev.lesson({ packId: 'ingles-inicio', mode: 'learn', questions: 6 }));
  await wait(800);
  await shot('teach');
  await h.playLesson({ onStep: async (c, i) => { if (c.kind === 'question' && !c.answered && i < 6) { await wait(100); } } });
  await wait(2500);
  await shot('summary');
}
