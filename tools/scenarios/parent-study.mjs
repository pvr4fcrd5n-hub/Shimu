// Zona de papás → Estudio, with real taps: open the zone through its PIN gate, open Estudio, set
// lessons per day to 0 (Mi día says there are no lessons) and back to 2 (Mi día shows 2), switch the
// English packs off (the last subject stays on) and on again, "Refuerzo" (one or two lessons more of a subject), the report before and after a finished lesson,
// the family cap note and another player's plan.
//   node tools/play.mjs --port 5180 --stub --scenario tools/scenarios/parent-study.mjs --out <dir> --preset phone|tablet
import { makeKit } from './mayor-lib.mjs';
import { lessonHelpers } from './lesson-lib.mjs';

export default async function (api) {
  const { page, shot, tap, s, wait, log } = api;
  const k = makeKit(api);
  const h = lessonHelpers(api);
  const { check, press } = k;
  // the three English packs of the little ones, the one the others wait for first
  const ENGLISH = [['ingles-inicio', 'Inglés para empezar'], ['ingles2-repaso', 'Inglés de 2.º, repaso'], ['ingles2-nuevo', 'Inglés de 2.º, libro nuevo']];
  const body = () => page.locator('.s-parent__page').innerText();
  const plan = () => s(x => { const st = x.store.get(); const p = st.profiles[st.order[0]]; return { perDay: p.study.sessionsPerDay, q: p.study.questionsPerSession, packs: p.study.packs, cap: st.family.options.maxStudyQuestsPerDay }; });
  // the lessons of the plan, and the subject of each one more ("Refuerzo", its id says so)
  const studyQuests = () => s(x => { const st = x.store.get(); const p = st.profiles[st.order[0]]; return p.day.quests.filter(q => q.kind === 'study' && q.day === p.day.day && !q.id.includes(':refuerzo:')).length; });
  const extra = () => s(x => { const st = x.store.get(); const p = st.profiles[st.order[0]]; return p.day.quests.filter(q => q.id.includes(':refuerzo:')).map(q => q.subject).join(); });
  const chip = (name) => page.locator('.s-parent-study__boost').getByRole('radio', { name, exact: true });
  const sw = (name) => page.getByRole('switch', { name: new RegExp(name) }).first();
  const scrollTo = async (sel) => { await page.locator(sel).first().evaluate(el => el.scrollIntoView({ block: 'start' })); await wait(400); };
  const openStudyTab = async () => {
    await k.openDay();
    const tab = page.getByRole('tab', { name: /Estudio/ });
    await tab.evaluate(el => el.scrollIntoView({ block: 'nearest', inline: 'center' })).catch(() => {});
    await press(tab);
    await wait(500);
  };

  await k.setup({ who: 0 }); // Luna (peque) is playing; Sol peque, Mar grande
  const p0 = await plan();
  log('start plan', JSON.stringify(p0));

  // ── open Estudio through the gate ──
  await k.openParent('Estudio');
  await shot('01-estudio');
  let t = await body();
  check('the page shows the player picker with the three names', /¿De quién es el plan\?/.test(t) && /Luna/.test(t) && /Sol/.test(t) && /Mar/.test(t));
  check('Luna is picked (the active player)', await page.getByRole('radio', { name: 'Luna' }).getAttribute('aria-checked') === 'true');
  check('Lecciones por día shows 3 lecciones', /Lecciones por día\s*3 lecciones/.test(t), t.slice(0, 200).replace(/\s+/g, ' '));
  check('no ids on the page', !/mate-tablas|ingles2?-(inicio|repaso|nuevo)|lectura-grande/.test(t));
  check('the subjects say subject and level in words', /Matemáticas · 2\.º y 3\.º de primaria/.test(t) && /Inglés/.test(t));
  check('the English packs that wait say for which one', ENGLISH.slice(1).every(([, title], i) => t.includes(title) && t.includes(`Empieza al terminar «${ENGLISH[i][1]}»`)), t.replace(/\s+/g, ' ').slice(0, 900));
  check('empty report before any lesson', /aún no termina ninguna lección/.test(t));
  await scrollTo('.s-parent-study__report');
  await shot('02-reporte-vacio');

  // ── "Refuerzo": two of English unless a parent says otherwise; one, another subject, none, English again ──
  await page.locator('.s-parent-study__boost').evaluate(el => el.scrollIntoView({ block: 'center' }));
  await wait(400);
  await shot('02b-refuerzo');
  check('Refuerzo starts on Inglés for a little one', await chip('Inglés').getAttribute('aria-checked') === 'true' && (await extra()) === 'ingles,ingles', await extra());
  check('the line of today says it', /Hoy: 3 lecciones \+ 2 de inglés en «Mi día»\./.test(t), t.slice(0, 700).replace(/\s+/g, ' '));
  const chips = await page.locator('.s-parent-study__boost [role=radio]').evaluateAll(els => els.map(e => { const b = e.getBoundingClientRect(); return { t: e.innerText.trim(), w: b.width, h: b.height }; }));
  check('a chip for none, for each subject with a pack on and for how many, all >= 52 px', chips.map(c => c.t).join() === 'Ninguna,Inglés,Matemáticas,Español,1 más,2 más' && chips.every(c => c.h >= 52 && c.w >= 52), JSON.stringify(chips));
  check('two a day, and what they are for', await chip('2 más').getAttribute('aria-checked') === 'true' && /Una enseña algo nuevo y la otra repasa/.test(t));
  await press(chip('1 más')); await wait(400);
  check('one a day: today has one, and the plan stays', (await extra()) === 'ingles' && (await studyQuests()) === 3 && /\+ 1 de inglés/.test(await body()) && /Repasa lo que ya vio\./.test(await body()), await extra());
  await shot('02b2-refuerzo-uno');
  await press(chip('2 más')); await wait(400);
  check('two again: the second comes at once', (await extra()) === 'ingles,ingles' && (await studyQuests()) === 3, await extra());
  check('the toast says two', /Luna: 2 lecciones más de inglés al día/.test(await page.locator('.k-toast').allInnerTexts().then(a => a.join(' '))));
  await press(chip('Matemáticas')); await wait(400);
  check('maths instead: today follows, the plan stays', /^mate(,mate)?$/.test(await extra()) && (await studyQuests()) === 3 && /\+ [12] de matemáticas/.test(await body()), await extra());
  await shot('02c-refuerzo-mate');
  await press(chip('Ninguna')); await wait(400);
  check('none: only the plan', (await extra()) === '' && (await studyQuests()) === 3 && !/\+ \d de/.test(await body()) && await chip('1 más').count() === 0);
  await press(chip('Inglés')); await wait(400);
  check('English again', (await extra()) === 'ingles,ingles');
  await openStudyTab();
  const tags = await page.locator('.s-study__card').evaluateAll(els => els.map(e => e.querySelector('.s-study__tag')?.textContent ?? ''));
  check('Mi día shows them last, with their tag', tags.join() === ',,,Refuerzo,Refuerzo', tags.join());
  await page.locator('.s-study__card').last().evaluate(el => el.scrollIntoView({ block: 'center' }));
  await wait(400);
  await shot('02d-midia-refuerzo');
  await k.openParent('Estudio');

  // ── lessons per day: 3 → 0 ──
  for (let i = 0; i < 3; i++) { await press('Menos Lecciones por día'); await wait(300); }
  let p = await plan();
  check('saved at once: 0 lessons a day', p.perDay === 0, JSON.stringify(p));
  t = await body();
  check('says what 0 means', /Con 0 no salen lecciones/.test(t));
  check('questions stepper is off with 0 lessons', await page.getByRole('button', { name: 'Más Preguntas por lección' }).isDisabled());
  await scrollTo('.s-parent-study__plan');
  await shot('03-cero-lecciones');
  check('no study quests today, and no Refuerzo', (await studyQuests()) === 0 && (await extra()) === '' && await page.locator('.s-parent-study__boost').count() === 0, String(await studyQuests()));
  await openStudyTab();
  check('Mi día → Estudio says there are no lessons', /Hoy no hay lecciones/.test(await page.locator('.s-quests').innerText()));
  await shot('04-midia-sin-lecciones');

  // ── back to 2 ──
  await k.openParent('Estudio');
  for (let i = 0; i < 2; i++) { await press('Más Lecciones por día'); await wait(300); }
  p = await plan();
  check('saved: 2 lessons a day', p.perDay === 2, JSON.stringify(p));
  await press('Más Preguntas por lección'); await wait(300);
  await press('Menos Preguntas por lección'); await wait(300);
  check('questions per lesson back where it was', (await plan()).q === p0.q, String((await plan()).q));
  await shot('05-dos-lecciones');
  check('2 study quests today', (await studyQuests()) === 2, String(await studyQuests()));

  // ── subjects: the second-grade review off (real taps on the long list), then the three English packs off
  //    (the waiting ones first, so the one with today's lesson goes last), the last one stays on, English on again ──
  for (const name of ['Sumas y restas de transformación', 'Series y problemas', 'Verbos de ayer', 'Adjetivos y oraciones', 'Lecturas cortas']) {
    await sw(name).evaluate(el => el.scrollIntoView({ block: 'center' }));
    await press(sw(name));
    await wait(300);
  }
  p = await plan();
  check('the five review packs are off, the tables and the English ones on', ['mate2-sumas-restas', 'mate2-series-problemas', 'esp2-verbos', 'esp2-palabras', 'esp2-lecturas'].every(id => Array.isArray(p.packs[id]) && !p.packs[id].length) && p.packs['mate-tablas'] === 'all' && ENGLISH.every(([id]) => p.packs[id] === 'all'), JSON.stringify(p.packs));
  await wait(2300); // the toasts of the switches go
  for (const [id, title] of [...ENGLISH].reverse()) {
    await sw(title).evaluate(el => el.scrollIntoView({ block: 'center' }));
    await press(sw(title));
    await wait(400);
    p = await plan();
    check(`${title} switched off (kept as [] in the plan)`, Array.isArray(p.packs[id]) && p.packs[id].length === 0, JSON.stringify(p.packs));
    check(`the switch of ${title} reads off`, await sw(title).getAttribute('aria-checked') === 'false');
  }
  t = await body();
  check('the last subject on says so', /Es la única materia encendida/.test(t));
  check('Refuerzo offers only what is on', (await extra()) === '' && await chip('Inglés').count() === 0 && await chip('Ninguna').getAttribute('aria-checked') === 'true');
  await scrollTo('.s-parent-study__subjects');
  await shot('06-ingles-apagado');
  await press(sw('Las tablas de multiplicar'));
  await wait(400);
  p = await plan();
  check('the last subject cannot be switched off while there are lessons', p.packs['mate-tablas'] === 'all', JSON.stringify(p.packs));
  check('a kind toast explains', /al menos una materia/.test(await page.locator('.k-toast').allInnerTexts().then(a => a.join(' '))));
  await shot('07-ultima-materia');
  const lessons = await s(x => { const st = x.store.get(); const p = st.profiles[st.order[0]]; return p.day.quests.filter(q => q.kind === 'study' && q.day === p.day.day && q.status === 'open').map(q => q.packId); });
  check('with Inglés off, today\'s open lessons are all from the tablas', lessons.length >= 1 && lessons.every(id => id === 'mate-tablas'), lessons.join());
  const todayTxt = await page.locator('.s-parent-study__today').innerText();
  check('the page tells how many Mi día has today (and why fewer)', todayTxt.includes(lessons.length === 1 ? 'Hoy: 1 lección' : `Hoy: ${lessons.length} lecciones`) && (lessons.length >= 2 || (/poco a poco/.test(todayTxt) && /otra materia encendida/.test(todayTxt))), todayTxt);
  await wait(2300);
  for (const [, title] of ENGLISH) {
    await sw(title).evaluate(el => el.scrollIntoView({ block: 'center' }));
    await press(sw(title));
    await wait(400);
  }
  p = await plan();
  check('English back in the plan', ENGLISH.every(([id]) => p.packs[id] === 'all'), JSON.stringify(p.packs));
  t = await body();
  check('the two English packs wait their turn again', ENGLISH.slice(0, 2).every(([, title]) => t.includes(`Empieza al terminar «${title}»`)));

  // ── a finished lesson, then the report ──
  await openStudyTab();
  const startN = await page.getByRole('button', { name: 'Empezar' }).count();
  check('Mi día shows 2 study lessons and the two more', startN === 4 && (await extra()) === 'ingles,ingles', String(startN));
  await shot('08-midia-dos');
  await press('Empezar');
  await wait(600);
  await h.playLesson({});
  await wait(2400);
  for (let i = 0; i < 3; i++) { if (await page.getByRole('button', { name: '¡Genial!' }).count()) await tap('¡Genial!', { after: 700 }); }
  await press('¡Listo!');
  await wait(600);
  await k.openParent('Estudio');
  t = await body();
  check('the report now shows what was practised', /Practicó:/.test(t) && /(Hoy toca repasar|Seguir practicando|Lo nuevo que sigue):|(Sigue practicando|Hoy toca repasar) ese tema\./.test(t), t.replace(/\s+/g, ' ').slice(-400));
  check('the week line counts the lesson', /En los últimos 7 días: 1 lección/.test(t));
  check('how it goes is in words', /(Recién empieza|Va aprendiendo|Ya casi lo sabe|Lo sabe muy bien)/.test(t));
  await scrollTo('.s-parent-study__report');
  await shot('09-reporte');

  const nextM = t.match(/(?:Seguir practicando|Hoy toca repasar): ([^.\n]+)\./);
  check('the next line does not repeat the only topic practised', !nextM || !t.includes(`Practicó: ${nextM[1]}.`), nextM ? nextM[0] : 'no topic line');

  // ── a lesson in progress on this device: the page says it stays (unless the change removes it) ──
  await s(x => {
    const st = x.store.get(); const pid = st.order[0]; const p = st.profiles[pid];
    const q = p.day.quests.find(q => q.kind === 'study' && q.day === p.day.day && q.status === 'open');
    if (!q) return;
    // through the app's own drafts store (its clock and day), as the lesson screen saves one
    x.app.drafts.saveDraft(pid, `${q.id}|${q.packId}|${q.mode}|${q.skills.join(',')}`, { plan: { fake: true }, snapshot: null });
  });
  await k.openParent('Estudio');
  t = await body();
  check('a lesson in progress: the page says it stays', /tiene una lección a medias y la termina como está\. Solo se pierde si quitas su materia o bajas las lecciones de hoy/.test(t), t.slice(0, 500).replace(/\s+/g, ' '));
  // a new number of questions does not restart it: the same lesson is still in progress
  const kept = await s(x => {
    const st = x.store.get(); const pid = st.order[0]; const p = st.profiles[pid];
    const key = q => `${q.id}|${q.packId}|${q.mode}|${q.skills.join(',')}`;
    const q0 = p.day.quests.find(q => q.kind === 'study' && q.day === p.day.day && q.status === 'open');
    if (!q0) return null;
    const before = { id: q0.id, key: key(q0), questions: q0.questions };
    const r = x.actions.setStudyPlan(pid, { questionsPerSession: q0.questions >= 12 ? q0.questions - 2 : q0.questions + 2 });
    const p1 = x.store.get().profiles[pid];
    const q1 = p1.day.quests.find(q => q.id === before.id);
    const out = { ok: r.ok, before, after: q1 ? { key: key(q1), questions: q1.questions, status: q1.status } : null, draft: !!x.app.drafts.loadDraft(pid, before.key) };
    x.actions.setStudyPlan(pid, { questionsPerSession: before.questions });
    return out;
  });
  log('questions changed with a lesson in progress', JSON.stringify(kept));
  check('a new number of questions keeps the lesson in progress', !!kept && kept.ok && !!kept.after && kept.after.key === kept.before.key && kept.after.questions !== kept.before.questions && kept.draft, JSON.stringify(kept));
  await scrollTo('.s-parent-study__plan');
  await shot('09b-leccion-a-medias');
  await s(x => { const st = x.store.get(); localStorage.removeItem('shimu.lesson.' + st.order[0]); });
  await k.openParent('Estudio');
  check('no warning without a lesson in progress', !/a medias/.test(await body()));

  // ── touch target of the stepper buttons: what a finger at 4 px outside the face hits ──
  await page.getByRole('button', { name: 'Más Lecciones por día' }).evaluate(el => el.scrollIntoView({ block: 'center' }));
  await wait(300);
  const hit = await page.getByRole('button', { name: 'Más Lecciones por día' }).evaluate(el => {
    const r = el.getBoundingClientRect(); const cx = r.left + r.width / 2;
    const at = (x, y) => { const e = document.elementFromPoint(x, y); return !!e && (e === el || el.contains(e)); };
    return { w: r.width, h: r.height, above: at(cx, r.top - 3), below: at(cx, r.bottom + 6), left: at(r.left - 3, r.top + r.height / 2) };
  });
  log('stepper hit', JSON.stringify(hit));
  check('stepper + button: the touch area reaches past its face (>= 52 px tall)', hit.above && hit.below && hit.left, JSON.stringify(hit));

  // ── the family cap: 5 lessons but the family allows 3 ──
  await scrollTo('.s-parent-study__plan');
  for (let i = 0; i < 3; i++) { await press('Más Lecciones por día'); await wait(300); }
  t = await body();
  check('5 lessons: the cap note shows', /tope de 3 lecciones/.test(t), t.slice(0, 400).replace(/\s+/g, ' '));
  check('the cap note says asked and cap, no third number', /Pediste 5 lecciones, pero la familia tiene un tope de 3 lecciones al día para todos\./.test(t) && !/tendrá 3/.test(t));
  check('the toast does not contradict the stepper', /pediste 5; con el tope de la familia serán 3/.test(await page.locator('.k-toast').allInnerTexts().then(a => a.join(' '))));
  await shot('10-tope');
  await press('Permitir 5 lecciones');
  await wait(500);
  p = await plan();
  check('the family cap rose to 5', p.cap === 5 && p.perDay === 5, JSON.stringify(p));
  const n5 = await studyQuests();
  const today5 = await page.locator('.s-parent-study__today').innerText();
  check('the page says the real number Mi día has today', today5.includes(`Hoy: ${n5} lecciones`) && n5 >= 2 && (n5 === 5 || /poco a poco/.test(today5)), `${n5} · ${today5}`);
  await shot('10b-tope-subido');
  for (let i = 0; i < 3; i++) { await press('Menos Lecciones por día'); await wait(300); }
  check('back to 2', (await plan()).perDay === 2);

  // ── another player ──
  await page.locator('.s-parent-study__who').evaluate(el => el.scrollIntoView({ block: 'center' }));
  await wait(400);
  await press(page.getByRole('radio', { name: 'Mar' }));
  await wait(500);
  t = await body();
  check('Mar has no Refuerzo unless asked', await chip('Ninguna').getAttribute('aria-checked') === 'true');
  check('Mar\'s plan: the grande packs first and on', /Mate para grandes/.test(t) && await sw('Mate para grandes').getAttribute('aria-checked') === 'true' && await sw('Las tablas').getAttribute('aria-checked') === 'false');
  check('Mar has an empty report', /Mar aún no termina ninguna lección/.test(t));
  await page.locator('.s-parent-study__who').evaluate(el => el.scrollIntoView({ block: 'end' }));
  await wait(300);
  await shot('11-mar');
  await scrollTo('.s-parent-study__subjects');
  await shot('12-mar-materias');
  k.done();
}
