import { lessonHelpers } from './lesson-lib.mjs';
// Packs change while the day is running (the real content loader fetches the new index):
//  (a) Luna is inside her English lesson when that pack leaves the index: the lesson stays on screen
//      and on her day, and finishing it pays the normal lesson reward (not extra practice);
//  (b) Sol opens a lesson, its pack leaves, Sol goes back without finishing: right then "Mi día" no
//      longer shows it (replaced by a playable one, or gone) and every card left opens to questions;
//  (c) Mar's lesson of a pack the index still lists, whose file now answers 404 and has no stored
//      copy: the lesson stays on "Mi día" (the pack is late, not gone).
// Screens only: run with --stub.
export default async (api) => {
  const { page, shot, s, wait, log, tap } = api;
  const h = lessonHelpers(api);
  await h.newFamily();
  const quests = () => s(x => { const st = x.store.get(); const p = st.profiles[st.activeProfile]; return p.day.quests.filter(q => q.kind === 'study').map(q => ({ id: q.id, pack: q.packId, title: q.title, status: q.status })); });
  const select = (i) => s((x, i) => { const st = x.store.get(); x.actions.selectProfile(st.order[i]); x.ui.home(); }, i);
  const studyInfo = () => s(x => { const st = x.store.get(); const i = x.selectors.studyToday(st, x.app.game.env(), st.activeProfile); return { done: i.done, open: i.open }; });
  const lessonText = async () => (await page.locator('.s-lesson').last().innerText()).replace(/\n+/g, ' | ').slice(0, 500);
  const notReady = /no está lista|ya no está|todavía no tiene/;

  // the index the server answers with leaves out these packs (none at first)
  const leftOut = new Set();
  await page.route('**/content/index.json*', async route => {
    const res = await route.fetch();
    const j = await res.json();
    j.packs = j.packs.filter(p => !leftOut.has(p.id));
    j.version = (j.version || 1) + leftOut.size;
    await route.fulfill({ response: res, body: JSON.stringify(j), headers: { ...res.headers(), 'content-type': 'application/json' } });
  });

  // ───────── (a) the lesson on screen when its pack leaves ─────────
  const before = await quests();
  log('before: ' + JSON.stringify(before));
  // which English pack that is depends on the index (one waits for another), so it is read from the day
  const eng = before.find(q => q.pack.startsWith('ingles'));
  h.check(!!eng, 'the day starts with an English lesson');
  log('English pack of the day: ' + eng.pack);

  // the child begins the English lesson and passes the first teach cards
  await s(x => x.ui.open('quests', { tab: 'study' })); await wait(700);
  await shot('list-before');
  await s((x, id) => x.ui.open('lesson', { quest: id }), eng.id); await wait(900);
  for (let i = 0; i < 3; i++) {
    const c = await h.cur();
    if (c.kind !== 'teach') break;
    await tap('¡Entendido!'); await wait(300);
  }
  await shot('lesson-open');
  const stepsBefore = await h.cur();
  log('in lesson: ' + JSON.stringify({ kind: stepsBefore.kind, prog: stepsBefore.prog }));

  // the index now lists every pack but that one; the 30-minute refresh runs
  leftOut.add(eng.pack);
  await s(x => x.content.refresh());
  await wait(600);
  const after = await quests();
  log('after: ' + JSON.stringify(after));
  log('content: ' + JSON.stringify(await s(x => x.content.get())));
  h.check(after.some(q => q.id === eng.id && q.status === 'open'), 'the lesson on screen stays on the day while the child is in it');
  h.check(after.filter(q => q.status === 'open').length >= 1, 'the day still has an open lesson');
  await shot('lesson-still-open');
  h.check((await h.stack()).includes('lesson'), 'the lesson the child is in stays on screen');

  // the child plays the lesson to its end: a normal lesson, with its normal reward
  const w0 = await h.save();
  const lvl0 = await s(x => { const st = x.store.get(); return st.profiles[st.activeProfile].level; });
  const info0 = await studyInfo();
  await h.playLesson({ tag: 'gone' });
  await wait(900);
  await shot('summary-after-pack-left');
  const sum = await lessonText();
  log('summary: ' + sum);
  const w1 = await h.save();
  const lvl1 = await s(x => { const st = x.store.get(); return st.profiles[st.activeProfile].level; });
  const doneQ = await s((x, id) => { const st = x.store.get(); const q = st.profiles[st.activeProfile].day.quests.find(q => q.id === id); return q ? { status: q.status, reward: q.reward, stars: q.result ? q.result.stars : null, mode: q.mode } : null; }, eng.id);
  // the expected reward, from the game's own numbers (CONFIG.study through window.__shimu.config),
  // the same rule as studyReward in src/core/quests.ts: base pearls + pearlsPerExtraStar for each
  // star above one; base stars (+ examBonusStars for an exam); base xp
  const want = await s((x, q) => {
    const c = x.config.study;
    return { pearls: c.pearls + c.pearlsPerExtraStar * Math.max(0, Math.min(3, q.stars) - 1), stars: c.stars + (q.mode === 'exam' ? c.examBonusStars : 0), xp: c.xp, extraPearls: c.extraPearls };
  }, doneQ ?? { stars: 1, mode: 'review' });
  log('wallet: ' + JSON.stringify({ before: [w0.pearls, w0.stars], after: [w1.pearls, w1.stars], want, level: [lvl0, lvl1], quest: doneQ, sessions: [w0.sessions, w1.sessions], extra: [w0.extra, w1.extra] }));
  h.check(w1.sessions === w0.sessions + 1, 'the finished lesson is stored as a session');
  h.check(!!doneQ && doneQ.status === 'done', 'the lesson quest is done (not extra practice)');
  h.check(w1.extra === w0.extra, 'no extra practice was counted');
  h.check(!/práctica extra/i.test(sum), 'the summary does not say "práctica extra"');
  h.check(!!doneQ && doneQ.reward && doneQ.reward.pearls === want.pearls && doneQ.reward.stars === want.stars, `the quest paid the lesson reward ${JSON.stringify(want)}`);
  const dp = w1.pearls - w0.pearls, ds = w1.stars - w0.stars;
  // a level-up on the way adds its own prize on top; without one the wallet grows by exactly the reward
  if (lvl1 === lvl0) h.check(dp === want.pearls && ds === want.stars, `the wallet grew by the lesson reward (${dp} pearls, ${ds} stars)`);
  else h.check(dp >= want.pearls && ds >= want.stars, `the wallet grew by at least the lesson reward (${dp} pearls, ${ds} stars, level up)`);
  const info1 = await studyInfo();
  h.check(info1.done === info0.done + 1, `Mi día counts it (${info0.done} → ${info1.done} done)`);

  // the child leaves the lesson; Mi día shows it done, and every open card opens
  await s(x => x.ui.home()); await wait(500);
  await s(x => x.ui.open('quests', { tab: 'study' })); await wait(700);
  await shot('list-after');
  log('list: ' + (await page.locator('.k-screen, .s-quests').last().innerText()).replace(/\n+/g, ' | ').slice(0, 400));
  h.check(await page.locator('.s-study__card.is-done').count() === info1.done, 'Mi día shows the finished lesson as done');
  const afterA = (await quests()).filter(q => q.status === 'open');
  for (const q of afterA) {
    await s((x, id) => x.ui.open('lesson', { quest: id }), q.id); await wait(900);
    const txt = (await lessonText()).slice(0, 160);
    h.check(!notReady.test(txt), `lesson "${q.title}" opens: ${txt}`);
    await shot('opens-' + q.pack);
    await s(x => x.ui.home()); await wait(400);
  }

  // ───────── (b) leaving unfinished a lesson whose pack left ─────────
  await select(1); // Sol
  const solBefore = (await quests()).filter(q => q.status === 'open');
  log('Sol before: ' + JSON.stringify(solBefore));
  h.check(solBefore.length >= 1, 'Sol has an open lesson');
  const victim = solBefore[0];
  await s((x, id) => x.ui.open('lesson', { quest: id }), victim.id); await wait(900);
  h.check(!notReady.test(await lessonText()), 'Sol\'s lesson opens');
  leftOut.add(victim.pack);
  await s(x => x.content.refresh());
  await wait(600);
  h.check((await quests()).some(q => q.id === victim.id && q.status === 'open'), 'while Sol is in it, the lesson stays');
  await shot('sol-in-lesson');
  // Android back, then "Salir" in the leave dialog
  await page.goBack(); await wait(500);
  await tap('Salir', { exact: true }); await wait(600);
  h.check(!(await h.stack()).includes('lesson'), 'Sol left the lesson');
  const solAfter = await quests();
  log('Sol after: ' + JSON.stringify(solAfter));
  h.check(!solAfter.some(q => q.id === victim.id && q.pack === victim.pack && q.status === 'open'), 'the lesson whose pack left is no longer on Sol\'s day');
  h.check(!solAfter.some(q => q.pack === victim.pack && q.status === 'open'), 'no open lesson of that pack is left');
  await s(x => x.ui.open('quests', { tab: 'study' })); await wait(700);
  await shot('sol-list-after-leaving');
  const solOpen = solAfter.filter(q => q.status === 'open');
  const shownOpen = await page.locator('.s-study__card:not(.is-done):not(.s-study__extra)').count();
  log('Sol list: ' + (await page.locator('.k-screen, .s-quests').last().innerText()).replace(/\n+/g, ' | ').slice(0, 300));
  h.check(shownOpen === solOpen.length, `Mi día shows the open lessons left (${shownOpen} cards, ${solOpen.length} open)`);
  for (const q of solOpen) {
    await s((x, id) => x.ui.open('lesson', { quest: id }), q.id); await wait(900);
    const txt = (await lessonText()).slice(0, 160);
    h.check(!notReady.test(txt), `Sol's lesson "${q.title}" opens: ${txt}`);
    await shot('sol-opens-' + q.pack);
    await s(x => x.ui.home()); await wait(400);
  }

  // ───────── (c) a pack the index still lists, but its file is 404 and nothing is stored ─────────
  await select(2); // Mar
  const marBefore = (await quests()).filter(q => q.status === 'open' && !leftOut.has(q.pack));
  log('Mar before: ' + JSON.stringify(marBefore));
  h.check(marBefore.length >= 1, 'Mar has an open lesson of a listed pack');
  const late = marBefore[0];
  await page.route(`**/content/packs/${late.pack}.json*`, route => route.fulfill({ status: 404, body: 'not found' }));
  // no stored copy of that pack (content.ts: CONTENT_KEYS.pack(id) = 'shimu.pack.<id>')
  await s((x, id) => localStorage.removeItem('shimu.pack.' + id), late.pack);
  await s(x => x.content.refresh());
  await wait(600);
  log('content: ' + JSON.stringify(await s(x => x.content.get())));
  h.check(await s((x, id) => !x.learning.lib.pack(id) && x.learning.lib.missing(id), late.pack), 'the pack is listed but not loaded');
  const marAfter = await quests();
  h.check(marAfter.some(q => q.id === late.id && q.pack === late.pack && q.status === 'open'), 'the lesson of the late pack stays on Mar\'s day');
  await s(x => x.ui.open('quests', { tab: 'study' })); await wait(700);
  await shot('mar-list-pack-late');
  await s(x => x.ui.home()); await wait(300);
  await s((x, id) => x.ui.open('lesson', { quest: id }), late.id); await wait(900);
  const lateTxt = (await lessonText()).slice(0, 160);
  log('late lesson: ' + lateTxt);
  h.check(/no está lista/.test(lateTxt), 'it opens to "Esa lección no está lista" while the pack is late');
  await shot('mar-lesson-late');
  await s(x => x.ui.home()); await wait(300);
  // the pack answers again: the same lesson plays
  await page.unroute(`**/content/packs/${late.pack}.json*`);
  await s(x => x.content.refresh());
  await wait(600);
  h.check((await quests()).some(q => q.id === late.id && q.status === 'open'), 'the lesson is still there when the pack is back');
  await s((x, id) => x.ui.open('lesson', { quest: id }), late.id); await wait(900);
  const backTxt = (await lessonText()).slice(0, 160);
  h.check(!notReady.test(backTxt), `the late lesson opens to questions once its pack is back: ${backTxt}`);
  await shot('mar-lesson-back');
  await s(x => x.ui.home()); await wait(300);
  h.report();
};
