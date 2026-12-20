// The sums and subtractions in columns (mate2-sumas-restas) as a child meets them: the teach cards
// with the solved operation, then questions with the number pad and with options; and one lesson of
// number series (mate2-series-problemas) when that pack is there. Pictures of every step.
// Run: node tools/play.mjs --port 5180 --stub --scenario tools/scenarios/lesson-columns.mjs --out <dir> [--preset tablet|phone-land]
import { lessonHelpers } from './lesson-lib.mjs';

export default async function (api) {
  const { page, s, tap, shot, log, wait } = api;
  const h = lessonHelpers(api);
  const count = sel => page.locator(sel).count();
  await h.newFamily({ who: 0 });
  await s(x => x.actions.setSettings?.({ voice: false }));
  await wait(4500); // the new game's "llegó una carta" toast leaves before the first tap

  const lesson = async (tag, packId, skill, questions) => {
    const ok = await s((x, o) => x.dev.lesson({ packId: o.packId, skills: [o.skill], mode: 'learn', questions: o.questions }), { packId, skill, questions });
    if (!ok) { log(`${tag}: lesson not opened (pack missing?)`); return false; }
    await wait(900);
    const seen = new Set();
    for (let n = 0; n < 40; n++) {
      if (await count('.s-lsum')) break;
      const c = await h.cur();
      if (c.kind === 'teach') { await shot(`${tag}-teach-${c.prog.done}`); await tap('¡Entendido!'); await wait(350); continue; }
      if (c.kind !== 'question') { await wait(300); continue; }
      if (c.answered) { await tap('Seguir', { exact: true }); await wait(300); continue; }
      const kind = `${c.type}${c.q.visual ? '-' + c.q.visual.kind : ''}`;
      if (!seen.has(kind)) { seen.add(kind); await shot(`${tag}-q-${kind}`); }
      // the first sum written in its boxes gets a wrong answer once: the picture then shows the whole work
      const miss = kind === 'number-column' && !seen.has('missed');
      await h.answer(c, { wrong: miss });
      await wait(700);
      if (miss) { seen.add('missed'); await shot(`${tag}-missed`); }
      else if (!seen.has('answered')) { seen.add('answered'); await shot(`${tag}-answered`); }
    }
    h.check(await count('.s-lsum') === 1, `${tag}: the lesson reaches its summary`);
    await shot(`${tag}-summary`);
    await tap('Listo').catch(() => {});
    await wait(500);
    await s(x => x.ui.home());
    await wait(300);
    return true;
  };

  await lesson('suma2', 'mate2-sumas-restas', 'mate2-sumas-restas/dos-cifras/suma-2', 6);
  await lesson('resta3', 'mate2-sumas-restas', 'mate2-sumas-restas/tres-cifras/resta-3', 5);
  await lesson('serie5', 'mate2-series-problemas', 'mate2-series-problemas/series-2-5/serie-5', 6);
  h.report();
}
