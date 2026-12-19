import { lessonHelpers } from './lesson-lib.mjs';
// A pack leaves the index while the day is running (the real content loader fetches the new index):
// the open lesson made from it is replaced, the others stay, and a child who was inside that lesson
// finishes it as extra practice. Screens only: run with --stub.
export default async (api) => {
  const { page, shot, s, wait, log, tap } = api;
  const h = lessonHelpers(api);
  await h.newFamily();
  const quests = () => s(x => { const st = x.store.get(); const p = st.profiles[st.activeProfile]; return p.day.quests.filter(q => q.kind === 'study').map(q => ({ id: q.id, pack: q.packId, title: q.title, status: q.status })); });
  const before = await quests();
  log('before: ' + JSON.stringify(before));
  h.check(before.some(q => q.pack === 'ingles-inicio'), 'the day starts with an English lesson');

  // the child begins the English lesson and answers two steps
  await s(x => x.ui.open('quests', { tab: 'study' })); await wait(700);
  await shot('list-before');
  const eng = before.find(q => q.pack === 'ingles-inicio');
  await s((x, id) => x.ui.open('lesson', { quest: id }), eng.id); await wait(900);
  for (let i = 0; i < 3; i++) {
    const c = await h.cur();
    if (c.kind === 'teach') { await h.next ? await h.next() : await tap(page.locator('.s-lesson__primary, .s-lesson .k-btn--primary').last()); continue; }
    break;
  }
  await shot('lesson-open');
  const stepsBefore = await h.cur();
  log('in lesson: ' + JSON.stringify({ kind: stepsBefore.kind, prog: stepsBefore.prog }));

  // the index now lists every pack but that one
  await page.route('**/content/index.json*', async route => {
    const res = await route.fetch();
    const j = await res.json();
    j.packs = j.packs.filter(p => p.id !== 'ingles-inicio');
    j.version = (j.version || 1) + 1;
    await route.fulfill({ response: res, body: JSON.stringify(j), headers: { ...res.headers(), 'content-type': 'application/json' } });
  });
  await s(x => x.content.refresh());
  await wait(600);
  const after = await quests();
  log('after: ' + JSON.stringify(after));
  log('content: ' + JSON.stringify(await s(x => x.content.get ? x.content.get() : x.app.content.get())));
  h.check(!after.some(q => q.pack === 'ingles-inicio' && q.status === 'open'), 'no open lesson of the pack that left');
  h.check(after.filter(q => q.status === 'open').length >= 1, 'the day still has an open lesson');
  await shot('lesson-still-open');
  h.check((await h.stack()).includes('lesson'), 'the lesson the child is in stays on screen');

  // the child plays the lesson to its end: it counts as extra practice and says so kindly
  const w0 = await h.save();
  await h.playLesson({ tag: 'gone' });
  await wait(900);
  await shot('summary-after-pack-left');
  const sum = (await page.locator('.s-lesson').last().innerText()).replace(/\n+/g, ' | ').slice(0, 500);
  log('summary: ' + sum);
  const w1 = await h.save();
  log('wallet: ' + JSON.stringify({ before: [w0.pearls, w0.stars], after: [w1.pearls, w1.stars], sessions: [w0.sessions, w1.sessions], extra: [w0.extra, w1.extra] }));
  h.check(w1.sessions === w0.sessions + 1, 'the finished lesson is stored as a session');
  // the child leaves the lesson; Mi día shows the new plan and every card opens
  await s(x => x.ui.home()); await wait(500);
  await s(x => x.ui.open('quests', { tab: 'study' })); await wait(700);
  await shot('list-after');
  log('list: ' + (await page.locator('.k-screen, .s-quests').last().innerText()).replace(/\n+/g, ' | ').slice(0, 400));
  for (const q of after.filter(q => q.status === 'open')) {
    await s((x, id) => x.ui.open('lesson', { quest: id }), q.id); await wait(900);
    const txt = (await page.locator('.s-lesson').last().innerText()).replace(/\n+/g, ' | ').slice(0, 160);
    h.check(!/no está lista|ya no está|todavía no tiene/.test(txt), `lesson "${q.title}" opens: ${txt}`);
    await shot('opens-' + q.pack);
    await s(x => x.ui.home()); await wait(400);
  }
  h.report();
};
