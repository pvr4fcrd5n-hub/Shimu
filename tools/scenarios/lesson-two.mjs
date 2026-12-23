// Two skills in one lesson, as a child meets them: day 1 brings one topic and everything goes right, so another day
// brings two. The dots, the greeting half-way and the second topic's cards; then the child leaves in the middle of those
// cards, comes back to the same place and finishes. PACK picks the study pack (default ingles2-repaso).
import { lessonHelpers } from './lesson-lib.mjs';

export default async function (api) {
  const { page, s, tap, shot, log, wait } = api;
  const h = lessonHelpers(api), pack = process.env.PACK || 'ingles2-repaso';
  await h.newFamily({ who: 0 });
  const quest = () => s((x, pack) => x.dev.study.plan().find(q => q.status === 'open' && q.packId === pack)?.id ?? null, pack);
  const open = async id => { await s((x, id) => x.ui.open('lesson', { quest: id }), id); await wait(900); };
  const draft = () => s(x => { const d = JSON.parse(localStorage.getItem('shimu.lesson.' + x.store.get().activeProfile) || 'null'); return d && { teach: d.plan.teach.length, at: d.plan.teachAt ?? null, items: d.plan.items.length, skills: d.plan.skills ?? null, teachIndex: d.snapshot?.teachIndex, done: d.snapshot?.items.filter(i => i.final).length }; });
  let two = null;
  for (let day = 1; day <= 6 && !two; day++) {
    const id = await quest();
    if (id) {
      await open(id);
      const d = await draft();
      log(`day ${day}:`, JSON.stringify(d));
      if (d?.at?.some(n => n > 0)) { two = d; break; }
      await h.playLesson({});
      await wait(1200);
      await tap('¡Listo!').catch(() => {});
      await wait(500);
    } else log(`day ${day}: no lesson of ${pack}`);
    await s(x => { x.ui.home(); while (x.ui.get().moments.length) x.ui.nextMoment(); x.dev.advanceDays(1); });
    await wait(900);
    await s(x => { x.ui.home(); while (x.ui.get().moments.length) x.ui.nextMoment(); });
  }
  h.check(!!two, 'a lesson with two topics came');
  if (!two) return h.report();
  await shot('first-card');
  const half = two.at.find(n => n > 0);
  let greeted = false, left = false, cards = 0;
  await h.playLesson({
    onStep: async c => {
      if (c.kind !== 'teach' || !c.prog || (await draft()).done < half) return;
      cards++;
      if (!greeted) { greeted = true; await wait(500); await shot('half-way'); }
      if (cards === 2 && !left) {
        left = true;
        const before = await draft();
        await tap('Salir de la lección'); await wait(400);
        await tap('Salir', { exact: true }); await wait(500);
        await open(await quest());
        const after = await draft();
        h.check(after.teachIndex === before.teachIndex && after.done === before.done, `back at the same card (${JSON.stringify(before)} -> ${JSON.stringify(after)})`);
        await shot('back');
      }
    },
  });
  h.check(greeted, 'the second topic brought its cards half-way');
  await wait(2600);
  await shot('summary');
  log('summary', (await page.locator('.s-lsum').innerText().catch(() => '(none)')).replace(/\n/g, ' | '));
  h.report();
}
