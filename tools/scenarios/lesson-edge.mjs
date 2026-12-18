// Review scenario: impatience and edge cases of the lesson screen, all with real taps.
//   Mi día → Estudio → Empezar; triple tap Comprobar / Seguir; Escape; Android back; reload;
//   switching player mid-lesson; the day rolling over mid-lesson. Run with --keep-save.
import { lessonHelpers } from './lesson-lib.mjs';
export default async function (api) {
  const { page, s, tap, shot, log, wait } = api;
  const h = lessonHelpers(api);
  await h.newFamily({ who: 0 });
  await s(x => x.ui.open('quests'));
  await wait(500);
  const tab = page.getByRole('tab', { name: /Estudio/ });
  await tab.evaluate(el => el.scrollIntoView({ block: 'nearest', inline: 'center' })).catch(() => {});
  await tap(tab, { after: 600 });
  await wait(300);
  await shot('studylist');
  await tap('Empezar');
  await wait(900);
  h.check((await h.stack()).includes('lesson'), 'lesson opened from Mi día');
  const start = await h.save();
  // teach cards if any
  for (let i = 0; i < 12; i++) { const c = await h.cur(); if (c.kind !== 'teach') break; await tap('¡Entendido!'); }
  // answer one question rightly with triple Comprobar
  let c = await h.cur();
  log('first question', c.kind, c.type);
  if (page.getByRole('button',{name:'Ya lo leí'}).count && await page.getByRole('button',{name:'Ya lo leí'}).count()) await tap('Ya lo leí');
  await h.answer(c, { submit: false });
  const loc = page.getByRole('button', { name: 'Comprobar', exact: true }).first();
  const box = await loc.boundingBox();
  for (let i = 0; i < 3; i++) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await wait(500);
  let sv = await h.save();
  const seenDelta = Object.entries(sv.items).reduce((a, [k, v]) => a + v.seen - (start.items[k]?.seen ?? 0), 0);
  h.check(seenDelta === 1, 'triple tap on Comprobar counts one answer, got ' + seenDelta);
  // triple Seguir
  const b2 = await page.getByRole('button', { name: 'Seguir', exact: true }).first().boundingBox();
  const p0 = (await h.cur()).prog.done;
  for (let i = 0; i < 3; i++) await page.touchscreen.tap(b2.x + b2.width / 2, b2.y + b2.height / 2);
  await wait(600);
  const p1 = (await h.cur()).prog;
  log('progress', p0, '->', p1.done, 'of', p1.total);
  // Escape → dialog → stay
  await page.keyboard.press('Escape'); await wait(400);
  await shot('escape-dialog');
  h.check(await page.getByText('Seguir estudiando', { exact: false }).count() > 0 || await page.locator('.k-dialog, [role=dialog]').count() > 0, 'Escape asks');
  log('dialog buttons', JSON.stringify(await page.locator('[role=dialog] button, .k-dialog button').allInnerTexts()));
  // tap on the cancel
  const btns = await page.locator('[role=dialog] button, .k-dialog button').allInnerTexts();
  // Android back while dialog open
  await page.goBack().catch(() => {}); await wait(500);
  log('stack after goBack with dialog', JSON.stringify(await h.stack()));
  await shot('after-back');
  // reload mid-lesson
  const before = await h.cur();
  await page.reload(); await page.waitForFunction(() => window.__ready === true); await wait(1500);
  log('after reload stack', JSON.stringify(await h.stack()));
  await shot('after-reload');
  // reopen lesson
  const info = await s(x => x.dev.study.plan());
  log('plan', JSON.stringify(info.map(q => q.status)));
  // Switch player mid-lesson
  await s(x => { x.ui.home(); });
  await wait(300);
  await s(x => x.dev.lesson({ packId: undefined }));
  await wait(900);
  log('lesson stack', JSON.stringify(await h.stack()));
  const lp = await s(x => x.store.get().activeProfile);
  await s(x => { const st = x.store.get(); x.actions.selectProfile(st.order[1]); });
  await wait(700);
  log('after switch stack', JSON.stringify(await h.stack()));
  await shot('switched');
  const drafts = await s(x => Object.keys(localStorage).filter(k => k.startsWith('shimu.lesson')).map(k => [k, JSON.parse(localStorage.getItem(k)).plan?.packId]));
  log('drafts', JSON.stringify(drafts));
  // day roll
  await s(x => x.actions.selectProfile(x.store.get().order[0]));
  await wait(500);
  await s(x => x.advanceDays ? 0 : x.dev.advanceDays(1));
  await wait(1200);
  log('after day roll stack', JSON.stringify(await h.stack()));
  await shot('dayroll');
  const sp = await page.locator('.s-lsum, .s-lesson').count();
  log('lesson elements', sp);
  h.report();
}
