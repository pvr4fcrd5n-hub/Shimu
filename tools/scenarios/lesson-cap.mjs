// Review: extra practice pays for the first 5 of a day and then stops; the summary says so.
import { lessonHelpers } from './lesson-lib.mjs';
export default async function (api) {
  const { page, s, tap, shot, log, wait } = api;
  const h = lessonHelpers(api);
  await h.newFamily({ who: 0 });
  for (let i = 1; i <= 7; i++) {
    const b = await h.save();
    await s(x => x.dev.lesson({ packId: 'mate-tablas', mode: 'learn', questions: 4 }));
    await wait(700);
    await h.playLesson({});
    await wait(1800);
    const txt = (await page.locator('.s-lsum').innerText().catch(() => '')).replace(/\n+/g, ' | ');
    if (i >= 5) await shot('practice-' + i);
    const a = await h.save();
    log(`#${i} pearls ${b.pearls} -> ${a.pearls} | ${txt.slice(0, 220)}`);
    for (let k = 0; k < 3 && await page.getByRole('button', { name: '¡Genial!' }).count(); k++) await tap('¡Genial!', { after: 700 });
    await tap('¡Listo!');
    await wait(500);
  }
}
