// Every answer widget with its undo path, the hint, and exam mode, with real taps.
//   Part 1 (Luna, peque): practice of ingles-inicio familia + animales (mcq, tf, match, order, fill,
//          spell, sort, memory): before answering, each widget is used and undone; then the right answer.
//   Part 2: a question with a hint: the lightbulb shows it in the teacher's bubble; that answer is not
//          "first try" (no star pip).
//   Part 3 (Mar, grande): an exam of mate-grande (number pad with erase): neutral "¡Anotado!", never
//          "Casi…", and the summary lists what to review.
// Run: node tools/play.mjs --port 5262 --stub --scenario tools/scenarios/lesson-widgets.mjs --out <dir> [--preset tablet]
import { lessonHelpers } from './lesson-lib.mjs';

export default async function (api) {
  const { page, s, tap, shot, log, wait } = api;
  const h = lessonHelpers(api);
  const count = sel => page.locator(sel).count();
  const into = async loc => { await loc.evaluate(el => el.scrollIntoView({ block: 'nearest' })).catch(() => {}); return loc; };
  const tapIn = async (loc, o) => tap(await into(loc), o);

  await h.newFamily({ who: 0 });
  await s(x => x.actions.setSettings?.({ voice: false }));

  // ───────────── part 1: every widget, undo first ─────────────
  const ok = await s(x => x.dev.lesson({ packId: 'ingles-inicio', skills: ['ingles-inicio/familia/familia', 'ingles-inicio/animales/animales'], mode: 'review', questions: 14 }));
  h.check(ok, 'practice opened');
  await wait(800);
  const undone = new Set();
  for (let n = 0; n < 60; n++) {
    if (await count('.s-lsum')) break;
    const c = await h.cur();
    if (c.kind === 'teach') { await tap('¡Entendido!'); continue; }
    if (c.kind !== 'question') { await wait(300); continue; }
    if (c.answered) { await tap('Seguir', { exact: true }); continue; }
    const t = c.type;
    if (!undone.has(t)) {
      const nth = (sel, i) => page.locator(sel).nth(i);
      switch (t) {
        case 'mcq': {
          const right = c.p.order.indexOf(c.correct);
          await tapIn(nth('.s-lmcq__cell .s-lopt', (right + 1) % c.p.options.length));
          h.check(await count('.s-lopt.is-selected') === 1, 'mcq: one option selected');
          break;
        }
        case 'tf':
          await tapIn(page.locator(c.correct ? '.s-ltf__card.is-false' : '.s-ltf__card.is-true'));
          h.check(await count('.s-ltf__card.is-selected') === 1, 'tf: one card selected');
          break;
        case 'match': {
          const n2 = c.p.left.length;
          await tapIn(nth('.s-lmatch__card', 0), { after: 200 });
          await tapIn(nth('.s-lmatch__card', n2), { after: 250 });
          h.check(await count('.s-lmatch__card.is-paired') === 2, 'match: a pair takes a colour');
          await shot('w-match-paired');
          await tapIn(nth('.s-lmatch__card', 0), { after: 250 });
          h.check(await count('.s-lmatch__card.is-paired') === 0, 'match: tapping a paired card undoes the pair');
          break;
        }
        case 'order':
          await tapIn(nth('.s-lorder .s-lpool .s-ltile', 0));
          h.check(await count('.s-lrow .s-ltile') === 1, 'order: the tile moves to the row');
          await tapIn(page.locator('.s-lrow .s-ltile').first());
          h.check(await count('.s-lrow .s-ltile') === 0, 'order: tapping it in the row sends it back');
          break;
        case 'fill':
          if (!c.p.bank) break;
          await tapIn(nth('.s-lfill .s-lpool .s-ltile', 0));
          h.check(await count('.s-lfill__slot.is-filled') === 1, 'fill: the word fills the slot');
          await tapIn(page.locator('.s-lfill__slot.is-filled').first());
          h.check(await count('.s-lfill__slot.is-filled') === 0, 'fill: tapping the slot empties it');
          break;
        case 'spell':
          if (c.p.typing) break;
          await tapIn(nth('.s-lpool--letters .s-ltile', 0), { small: true });
          h.check(await count('.s-lspell__slot.is-filled') === 1, 'spell: the letter fills a slot');
          await tapIn(page.locator('.s-lspell__slot.is-filled').first(), { small: true });
          h.check(await count('.s-lspell__slot.is-filled') === 0, 'spell: tapping the slot gives it back');
          break;
        case 'sort': {
          const before = await count('.s-lsort__pool .s-ltile');
          await tapIn(page.locator('.s-lsort__pool .s-ltile').first(), { after: 200 });
          h.check(await count('.s-ltile.is-lifted') === 1, 'sort: the picked item is lifted');
          await shot('w-sort-lifted');
          await tapIn(nth('.s-lbasket__head', 0), { after: 250 });
          h.check(await count('.s-lbasket__body .s-ltile') === 1, 'sort: the item goes into the basket');
          await tapIn(page.locator('.s-lbasket__body .s-ltile').first(), { after: 250 });
          h.check(await count('.s-lsort__pool .s-ltile') === before, 'sort: tapping it in the basket takes it out');
          break;
        }
        case 'memory': {
          const a = 0, b = c.p.cards.findIndex((cd, i) => i > 0 && cd.pair !== c.p.cards[0].pair);
          await tapIn(nth('.s-lmem__card', a), { after: 120 });
          await tapIn(nth('.s-lmem__card', b), { after: 200 });
          h.check(await count('.s-lmem__card.is-up') === 2, 'memory: two cards flip up');
          await shot('w-memory-miss');
          await wait(1500);
          h.check(await count('.s-lmem__card.is-up') === 0, 'memory: a miss flips back after a moment');
          break;
        }
      }
      undone.add(t);
    }
    await wait(200);
    if (!undone.has(t + ':shot')) { undone.add(t + ':shot'); await shot(`w-${t}`); }
    await h.answer(c);
    await wait(300);
    if (c.type === 'mcq') h.check(await count('.s-lopt.is-right') === 1, 'mcq: the right option glows');
    await tap('Seguir', { exact: true });
  }
  log('widgets used and undone:', [...undone].filter(x => !x.includes(':')).join(', '));
  for (const t of ['mcq', 'tf', 'match', 'order', 'fill', 'spell', 'sort', 'memory']) h.check(undone.has(t), `widget ${t} was played`);
  await wait(2000);
  await shot('w-summary');
  await tap('¡Listo!');

  // ───────────── part 2: the hint ─────────────
  await s(x => x.dev.lesson({ packId: 'ingles-inicio', skills: ['ingles-inicio/colores/colores'], mode: 'review', questions: 9 }));
  await wait(800);
  let hinted = false;
  for (let n = 0; n < 40 && !hinted; n++) {
    if (await count('.s-lsum')) break;
    const c = await h.cur();
    if (c.kind === 'teach') { await tap('¡Entendido!'); continue; }
    if (c.kind !== 'question') { await wait(300); continue; }
    if (c.answered) { await tap('Seguir', { exact: true }); continue; }
    if (c.q.hint && await page.getByRole('button', { name: 'Una pista' }).count()) {
      const stars0 = await count('.s-lpip--star');
      await tap('Una pista');
      await wait(400);
      h.check(await page.locator('.s-lbubble__hint').count() === 1, 'the hint shows in the teacher bubble');
      await shot('hint');
      await h.answer(c);
      await wait(300);
      h.check(await count('.s-lpip--star') === stars0, 'an answer after a hint is not a star');
      hinted = true;
      await tap('Seguir', { exact: true });
      break;
    }
    await h.answer(c);
    await tap('Seguir', { exact: true });
  }
  h.check(hinted, 'a hint was used');
  await tap('Salir de la lección');
  await tap('Salir', { exact: true });

  // ───────────── part 3: exam (grande) ─────────────
  await s(x => { const st = x.store.get(); x.actions.selectProfile(st.order[2]); x.ui.home(); });
  await wait(300);
  await s(x => x.dev.lesson({ packId: 'mate-grande', skills: ['mate-grande/problemas/problemas-cortos', 'mate-grande/tablas/seis-a-ocho'], mode: 'exam', questions: 6 }));
  await wait(800);
  let erased = false, k = 0;
  for (let n = 0; n < 40; n++) {
    if (await count('.s-lsum')) break;
    const c = await h.cur();
    if (c.kind === 'teach') { await tap('¡Entendido!'); continue; }
    if (c.kind !== 'question') { await wait(300); continue; }
    if (c.answered) { await tap('Seguir', { exact: true }); continue; }
    if (c.type === 'number' && !erased) {
      await tap(page.locator('.s-lkey[aria-label="7"]'), { after: 150 });
      await tap(page.locator('.s-lkey[aria-label="Borrar"]'), { after: 150 });
      h.check((await page.locator('.s-lnum__value').innerText()).trim() === '', 'number: erase empties the display');
      erased = true;
    }
    await h.answer(c, { wrong: k++ % 2 === 0 });
    await wait(300);
    h.check(await page.getByText('¡Anotado!').count() === 1, 'exam: a neutral "¡Anotado!"');
    h.check(await page.getByText('Casi…').count() === 0, 'exam: never "Casi…"');
    if (k === 1) await shot('exam-noted');
    await tap('Seguir', { exact: true });
  }
  await wait(2200);
  await shot('exam-summary');
  h.check(await page.getByText('Para repasar').count() > 0, 'the exam summary lists what to review');
  await page.locator('.s-lesson__scroll').evaluate(el => el.scrollTo({ top: el.scrollHeight }));
  await wait(300);
  await shot('exam-summary-bottom');
  await tap('¡Listo!');
  h.report();
}
