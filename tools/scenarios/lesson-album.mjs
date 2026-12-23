// Every card, text and question of some skills, one picture each, as a player meets them: to look at new lessons.
//   SKILLS=pack/unit/skill,…   (or a whole unit: pack/unit)      ITEMS=id,id   only these questions
//   AFTER=1  also a picture once each question is answered       WRONG=1  answered wrong (to see what a miss says)
//   STAGE=grande                                     CARDS=1  only the teaching cards (and the first question)
// Run: SKILLS=ingles2-repaso/talentos/d-t node tools/play.mjs --port 5370 --scenario tools/scenarios/lesson-album.mjs --out <dir> --preset phone
import { layoutFaults } from './laguna-layout.mjs';
import { lessonHelpers } from './lesson-lib.mjs';

export default async function (api) {
  const { page, s, tap, shot, log, wait } = api;
  const h = lessonHelpers(api);
  const only = process.env.ITEMS?.split(','), after = !!process.env.AFTER, wrong = !!process.env.WRONG, cards = !!process.env.CARDS;
  await h.newFamily({ names: ['Luna'], stages: [process.env.STAGE ?? 'peque'] });
  await s(x => x.actions.setSettings?.({ voice: false }));
  const refs = await s((x, want) => want.flatMap(w => { const [p] = w.split('/'); return x.learning.lib.skillRefs(p).filter(r => r === w || r.startsWith(w + '/')); }), (process.env.SKILLS ?? '').split(',').filter(Boolean));
  if (!refs.length) throw new Error('SKILLS names nothing');

  /** The pictures and things of the page are drawn. */
  const drawn = () => page.waitForFunction(() => !document.querySelector('.s-lscene__wait, .s-lthing__wait, .s-lteacher__wait') && [...document.images].every(i => i.complete), null, { timeout: 60000 })
    .catch(() => log('  (something was not drawn)'));

  for (const ref of refs) {
    const made = await s((x, [ref, only, cards]) => {
      const pid = x.store.get().activeProfile, [packId, unit, skill] = ref.split('/'), pack = x.learning.lib.pack(packId);
      const sk = pack.units.find(u => u.id === unit).skills.find(k => k.id === skill), qs = (sk.items ?? []).filter((q, i) => (!only || only.includes(q.id)) && (!cards || i === 0));
      const used = new Set(qs.map(q => q.passage).filter(Boolean)), gaps = {};
      for (const q of sk.items ?? []) if (q.passage && q.gap) (gaps[q.passage] ??= {})[q.gap] = typeof q.options[q.answer] === 'string' ? q.options[q.answer] : q.options[q.answer].text;
      const plan = {
        id: 'album', packId, packTitle: pack.title, subject: pack.subject, mode: 'learn', skills: [ref], promptLang: pack.promptLang, targetLang: pack.targetLang,
        teach: only ? [] : sk.teach ?? [], items: qs.map(question => ({ key: `${ref}/${question.id}`, question, skill: ref })),
        passages: (pack.passages ?? []).filter(p => used.has(p.id)), gaps,
      };
      if (!plan.items.length) return 0;
      const run = x.learning.startRun(plan, { now: Date.now() });
      x.ui.home();
      x.app.drafts.saveDraft(pid, `practice:${packId}`, { plan, snapshot: run.snapshot() });
      x.ui.open('lesson', { practice: { packId, skills: [ref], mode: 'learn', questions: plan.items.length } });
      return plan.items.length;
    }, [ref, only, cards]);
    if (!made) continue;
    await wait(900);
    const name = ref.split('/').pop();
    for (let n = 0; n < 90; n++) {
      if (await page.locator('.s-lsum').count()) break;
      const c = await h.cur();
      if (c.kind === 'none' || c.kind === 'done') { await wait(300); continue; }
      await drawn(); await wait(450);
      const reading = await page.getByRole('button', { name: 'Ya lo leí' }).count();
      const what = c.kind === 'teach' ? `${name}-card${c.prog.done + 1}` : reading ? `${name}-text-${c.passage}` : c.q.id;
      const bad = await layoutFaults(page, '.s-lesson', { skip: '.s-lesson__scroll *' });
      if (bad.length) log(`  ${what}: ${bad.join(' · ')}`);
      await shot(what);
      if (c.kind === 'teach') { await tap('¡Entendido!', { after: 700 }); continue; }
      if (reading) { await tap('Ya lo leí', { after: 700 }); continue; }
      await h.answer(c, { wrong }); await wait(500);
      if (after) await shot(`${what}-after`);
      await wait(400); await tap('Seguir', { exact: true, after: 500 });
    }
    log(`${ref}: ${made} questions`);
  }
}
