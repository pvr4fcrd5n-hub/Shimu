// "Refuerzo" with two lessons more a day: the card of the Zona de papás, and a day with the lessons of the plan done and
// the two extra ones open (Inicio, Mi día before and after ¡Reclamar!), one done, and the second lesson opened.
//   node tools/play.mjs --port 5180 --stub --scenario tools/scenarios/refuerzo.mjs --out <dir> --preset phone|phone-land|tablet
import { makeKit } from './mayor-lib.mjs';

export default async function (api) {
  const { page, shot, s, wait } = api;
  const k = makeKit(api);
  const { check, press } = k;
  /** Finish today's open lessons of the plan, or the first `n` of the "Refuerzo". */
  const finish = (extra, n = 9) => s((x, a) => {
    const st = x.store.get(), pid = st.order[0], p = st.profiles[pid], now = Date.now();
    let i = 0;
    for (const q of p.day.quests.filter(q => q.kind === 'study' && q.status === 'open' && q.id.includes(':refuerzo:') === a.extra).slice(0, a.n)) {
      const r = x.actions.finishStudy(q.id, { id: `s_${p.day.day}_${q.packId}_z${a.extra}${i++}`, packId: q.packId, skills: q.skills, mode: q.mode, startedAt: now, endedAt: now + 60000, total: 8, firstTry: 8, stars: 3, answers: [] });
      if (!r.ok) return -1;
    }
    while (x.ui.get().moments.length) x.ui.nextMoment();
    return i;
  }, { extra, n });
  const study = async () => { await k.openDay(); await press(page.getByRole('tab', { name: /Estudio/ })); await wait(700); };
  const mood = () => page.locator('.s-quests__mood').innerText().then(t => t.replace(/\s+/g, ' ').trim());

  await k.setup({ who: 0 });
  await k.openParent('Estudio');
  const card = page.locator('.s-parent-study__boost');
  await card.evaluate(el => el.scrollIntoView({ block: 'center' }));
  await wait(400);
  await shot('1-tarjeta');
  const cut = await card.evaluate(el => [...el.querySelectorAll('p, h4, button, .k-field__label')].filter(e => !e.classList.contains('u-sr-only')).filter(e => e.scrollWidth > e.clientWidth + 1 || parseFloat(getComputedStyle(e).fontSize) < 17).map(e => `${e.textContent} ${e.scrollWidth}>${e.clientWidth} ${getComputedStyle(e).fontSize}`));
  check('nothing cut off or small in the card', cut.length === 0, cut.join(' | '));

  await study();
  check('the day starts with 0 of 5', /0 de 5 lecciones/.test(await mood()), await mood());
  await shot('2-midia-cinco');
  await page.locator('.s-study__card').last().evaluate(el => el.scrollIntoView({ block: 'end' }));
  await wait(400);
  await shot('2b-midia-cinco-abajo');

  check('three finished', await finish(false) === 3);
  await wait(800);
  await k.openParent('Inicio');
  await wait(400);
  let t = await page.locator('.s-parent__kid').first().innerText();
  check('Inicio: ready, two of the "Refuerzo" left', /Día completo por reclamar/.test(t) && /Quedan 2 lecciones de refuerzo/.test(t) && !/Falta/.test(t), t.replace(/\s+/g, ' '));
  await page.locator('.s-parent__kid').first().evaluate(el => el.scrollIntoView({ block: 'center' }));
  await wait(300);
  await shot('3-inicio');

  await study();
  check('3 of 5: it celebrates and asks for nothing', /¡Lo lograste!.*Lo que queda es extra\./.test(await mood()), await mood());
  await shot('4-midia-tres');
  await press('¡Reclamar!');
  await wait(1200);
  await s(x => { while (x.ui.get().moments.length) x.ui.nextMoment(); });
  await study();
  check('claimed: the same', /¡Día completo!.*Lo que queda es extra\./.test(await mood()), await mood());
  await shot('5-midia-reclamado');

  check('one of the two done', await finish(true, 1) === 1);
  await k.openParent('Inicio');
  t = await page.locator('.s-parent__kid').first().innerText();
  check('Inicio: one left', /Queda el refuerzo/.test(t) && /4\s*\/5/.test(t), t.replace(/\s+/g, ' '));
  await study();
  await page.locator('.s-study__card').first().getByRole('button', { name: 'Empezar' }).click();
  await wait(1200);
  await shot('6-leccion');
  await s(x => x.ui.home());
  check('the last one done', await finish(true) === 1);
  await study();
  check('all five', /¡Día completo! 5 de 5 lecciones/.test(await mood()), await mood());
  k.done();
}
