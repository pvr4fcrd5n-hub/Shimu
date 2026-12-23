/**
 * The books in English of the Biblioteca Mágica: Miss Robin's shelf, a book picked (its title in both languages), read
 * with "¿Qué dice?" (the page in Spanish and back), a marked word that makes its thing jump, the questions with their
 * help, the ending card, and the shelf's prize: the reading nest, put in the casita to sit in.
 * PART=1 (reading) or PART=2 (the prize) runs only that part; PART=3 (only when asked for): the hall with every book flying; STORY picks the book of part 1.
 */
import { roomHelpers } from './casita-lib.mjs';

export default async function ({ page, shot, tap, s, wait, log }) {
  const until = async (fn, arg, ms = 25000) => { await page.waitForFunction(fn, arg, { timeout: ms, polling: 120 }); };
  const at = p => page.evaluate(q => document.querySelector('.s-lib')?.dataset.state === q, p);
  const inState = p => until(x => document.querySelector('.s-lib')?.dataset.state === x, p);
  const click = sel => page.locator(sel).first().click({ force: true, timeout: 8000 });
  const press = async (sel, done) => { for (let i = 0; i < 24 && !(await done()); i++) { await click(sel).catch(() => {}); await wait(350); } if (!(await done())) throw new Error('nothing happened after pressing ' + sel); };
  const me = () => page.evaluate(() => { const g = window.__shimu.store.get(); return g.profiles[g.activeProfile]; });
  const clear = async () => { for (let i = 0; i < 14 && await page.evaluate(() => window.__shimu.ui.get().moments.length); i++) { await page.evaluate(() => window.__shimu.ui.nextMoment()); await wait(250); } };
  const text = sel => page.locator(sel).first().innerText();
  const part = process.env.PART ?? '', id = process.env.STORY ?? 'en_van';
  const spanish = t => /[áéíóúñ¿¡]|\b(el|la|los|las|una?|que|con|de)\b/i.test(t);
  const inPanel = sel => page.evaluate(q => { const el = document.querySelector(q), p = document.querySelector('.s-lib__panel'); if (!el || !p) return null; const a = el.getBoundingClientRect(), b = p.getBoundingClientRect(); return a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= Math.min(b.bottom, innerHeight) + 1; }, sel);

  await page.evaluate(async () => { const x = window.__shimu; await x.dev.newGame({ profiles: 2, names: ['Luna', 'Sol'] }); x.ui.home(); });
  await wait(700); await clear();
  const said = []; await page.exposeFunction('__said', q => { said.push(q); });
  await page.evaluate(() => { const a = window.__shimu.app.audio, say = a.say.bind(a); a.say = (t, l, o) => { void window.__said([l, t]); return say(t, l, o); }; });

  if (!part || part === '1') {
    // a book that ran away is put back on its shelf first (only today's can be caught, and only after a first story)
    if (!await page.evaluate(q => window.__shimu.dev.shelve(q), id)) throw new Error(`${id} is not on the shelf`);
    await page.evaluate(() => window.__shimu.ui.open('library', {})); await inState('shelf'); await wait(1800);
    await page.evaluate(() => document.querySelector('[data-shelf="ingles"]')?.scrollIntoView({ block: 'start' })); await wait(500); await shot('01-shelf');
    await page.evaluate(q => { const el = document.querySelector(`[data-story="${q}"]`); el.scrollIntoView({ inline: 'center', block: 'nearest' }); el.click(); }, id);
    await inState('pick'); await wait(1900); await shot('02-pick');
    // (on a busy machine the frames are few: she comes when the book is on its way)
    await until(() => window.__shimu.world.lib?.host === 'robin').catch(() => { throw new Error('Miss Robin did not come'); });
    await press('.s-lib__go .k-btn', () => at('read')); await wait(3200); await shot('03-page1');
    const en = await text('.s-lib__text');
    await click('.s-lib__tongue'); await wait(500); await shot('04-in-spanish');
    const es = await text('.s-lib__text');
    log('page 1:', JSON.stringify(en), '→', JSON.stringify(es));
    if (en === es || !spanish(es)) throw new Error('"¿Qué dice?" did not say it in Spanish');
    await click('.s-lib__tongue'); await wait(400);
    if (await text('.s-lib__text') !== en) throw new Error('it did not come back to English');
    // every marked word of the book names something of its page: tapping it says it and makes the thing jump
    const still = [], report = [];
    // (a page stands when the book is open at it and no leaf is turning: only then can its things jump)
    const stands = n => until(q => { const p = window.__shimu.world.lib?.popup; return !!p && p.cur === q && p.phase === 'open'; }, n, 30000);
    for (let n = 1; ; n++) {
      await stands(n).catch(() => { throw new Error(`page ${n} never stood up`); });
      const marks = await page.locator('.s-lib__mark').count(), seen = [];
      for (let k = 0; k < marks; k++) {
        const w = await page.locator('.s-lib__mark').nth(k).innerText();
        const moved = await page.evaluate(q => { const p = window.__shimu.world.lib.popup, was = p.point; let r = false; p.point = v => (r = was.call(p, v)); try { document.querySelectorAll('.s-lib__mark')[q].click(); } finally { delete p.point; } return r; }, k);
        seen.push(`${w} ${moved ? 'jumps' : 'NOTHING JUMPS'}`);
        if (!moved) still.push(`${n}: ${w}`);
        if (n === 1 && k === 0) { await wait(500); await shot('05-word'); }
      }
      report.push(`page ${n}: ${seen.join(', ')}`);
      if (!(await inPanel('.s-lib__text'))) await shot(`tight-${n}`);
      if (n === 4) { await wait(1200); await shot('06-page4'); }
      await click('.s-lib__next'); await wait(700);
      if (await at('quiz')) break;
      await until(q => document.querySelector('.s-lib')?.dataset.page === String(q), n + 1, 9000);
      if (n > 14) throw new Error('the book has no end');
    }
    for (const r of report) log(r);
    log('pages', report.length, '·', 'words whose thing stays still:', still.join(' · ') || 'none');
    await wait(900); await shot('07-quiz');
    const q1 = await text('.s-lib__ask .s-lib__line');
    await click('.s-lib__tongue'); await wait(400); await shot('08-quiz-spanish');
    if (await text('.s-lib__ask .s-lib__line') === q1) throw new Error('the question has no Spanish');
    await click('.s-lib__tongue'); await wait(300);
    await press('.s-lib__option:not([data-right])', () => page.evaluate(() => !!document.querySelector('.s-lib__look'))); await wait(2300); await shot('09-look');
    await press('.s-lib__quiz .k-btn', () => page.evaluate(() => !document.querySelector('.s-lib__look'))); await wait(500);
    for (let q = 0; q < 4 && await at('quiz'); q++) {
      const ask = await text('.s-lib__ask .s-lib__line');
      await press('.s-lib__option[data-right]', () => page.evaluate(a => !!document.querySelector('.s-lib__option.is-yes') || document.querySelector('.s-lib__ask .s-lib__line')?.textContent !== a, ask));
      await until(a => { const e = document.querySelector('.s-lib__ask .s-lib__line'); return !e || e.textContent !== a; }, ask);
    }
    await inState('done'); await wait(1500); await shot('10-done');
    const p = await me(); log('read', JSON.stringify(p.library?.read));
    if (p.library?.read?.[id]?.n !== 1) throw new Error('the book was not written down');
    const wrong = said.filter(([l, t]) => (l === 'en' ? spanish(t) : !spanish(t) && t.length > 12));
    log('said', said.length, 'lines;', wrong.length ? 'in the wrong language: ' + JSON.stringify(wrong.slice(0, 5)) : 'each in its language');
    await clear(); await click('.s-lib__go .k-btn'); await inState('shelf'); await wait(2200);
    if (await page.evaluate(() => window.__shimu.world.lib?.host) !== 'tula') throw new Error('Tula did not come back');
    await click('.s-lib__exit'); await until(() => !document.querySelector('.s-lib') && window.__shimu.ui.get().curtain === null, undefined, 15000);
  }

  if (!part || part === '2') {
    // the whole shelf read but one book, by the rules; the last one in its pages: the card gives the prize
    const last = 'en_drum';
    await page.evaluate(skip => {
      const x = window.__shimu, me = () => x.store.get().activeProfile, lib = () => x.store.get().profiles[me()].library;
      const all = x.selectors.library(x.store.get(), x.app.game.env(), me()).shelves.find(k => k.id === 'ingles').stories.map(k => k.id).filter(k => k !== skip);
      for (let day = 0; day < 40 && all.some(k => !lib()?.read[k]); day++) {
        const loose = x.selectors.library(x.store.get(), x.app.game.env(), me())?.wild;
        if (loose) x.actions.catchBook(loose);
        for (const k of all) if (!lib()?.read[k]) x.actions.finishStory(k, 3, 3);
        x.dev.advanceDays(1);
      }
    }, last);
    await wait(600); await clear();
    if ((await me()).library?.prizes?.includes('ingles')) throw new Error('the prize came before the last book');
    await page.evaluate(() => window.__shimu.ui.open('library', {})); await inState('shelf'); await wait(1500);
    await press(`[data-story="${last}"]`, () => at('pick')); await wait(900);
    await press('.s-lib__go .k-btn', () => at('read'));
    for (let i = 0; i < 40 && await at('read'); i++) { await click('.s-lib__next').catch(() => {}); await wait(450); }
    await inState('quiz');
    for (let q = 0; q < 4 && await at('quiz'); q++) {
      const ask = await text('.s-lib__ask .s-lib__line');
      await press('.s-lib__option[data-right]', () => page.evaluate(a => !!document.querySelector('.s-lib__option.is-yes') || document.querySelector('.s-lib__ask .s-lib__line')?.textContent !== a, ask));
      await until(a => { const e = document.querySelector('.s-lib__ask .s-lib__line'); return !e || e.textContent !== a; }, ask);
    }
    await inState('done'); await wait(1700); await shot('21-prize');
    const p = await me(); log('prizes', JSON.stringify(p.library?.prizes), 'nest', p.inventory?.fu_reading_nest ?? 0);
    if (!p.library?.prizes?.includes('ingles') || !p.inventory?.fu_reading_nest) throw new Error('the shelf gave no nest');
    await clear(); await click('.s-lib__go .k-btn'); await inState('shelf'); await wait(1800);
    await page.evaluate(() => document.querySelector('[data-shelf="ingles"]')?.scrollIntoView({ block: 'start' })); await wait(500); await shot('22-shelf-complete');
    await click('.s-lib__exit'); await until(() => !document.querySelector('.s-lib') && window.__shimu.ui.get().curtain === null, undefined, 20000); await clear();

    // at home: the nest in the casita, and a tap on it sits the player in it
    const R = roomHelpers({ page, shot, tap, s, wait, log });
    const put = await s(x => x.actions.placeFurniture('fu_reading_nest'));
    if (!put.ok) throw new Error('the nest found no place: ' + put.error);
    await s(x => x.ui.open('room')); await R.waitPlace('house'); await R.clearCards();
    const nest = (await R.pieces()).find(q => q.item === 'fu_reading_nest');
    if (!nest) throw new Error('the nest is not in the room');
    await R.fingerTap(await R.pieceAt(nest.uid));
    await until(() => window.__shimu.world.debug.room().debugInfo().owner?.sitting, undefined, 20000).catch(() => { throw new Error('nobody sat in the nest'); });
    const o = await s(x => x.world.debug.room().debugInfo().owner);
    log('nest', JSON.stringify(nest), 'player', JSON.stringify(o));
    if (Math.hypot(o.x - nest.x, o.z - nest.z) > 0.6) throw new Error('the player sits somewhere else');
    await wait(500); await shot('23-nest');
  }

  if (part === '3') {
    // every shelf open: all the books on the wing at once
    log('books', await s(x => { const all = x.selectors.library(x.store.get(), x.app.game.env(), x.store.get().activeProfile).shelves.flatMap(k => k.stories.map(q => q.id)); return `${all.filter(q => x.dev.shelve(q)).length} of ${all.length}`; }));
    await s(x => x.ui.open('library', {})); await inState('shelf'); await wait(2500);
    log('flying', await s(x => x.world.lib.flyers.length)); await shot('31-hall');
    await page.evaluate(() => document.querySelector('[data-shelf="ingles"]')?.scrollIntoView({ block: 'start' })); await wait(2500); await shot('32-hall-english');
  }
}
