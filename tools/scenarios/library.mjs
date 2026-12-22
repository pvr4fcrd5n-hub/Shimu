/**
 * Biblioteca Mágica: in by the curtain, the shelves, a book called from the shelf and one called by
 * touching it in the air, a whole story read (a marked word, a swipe), a wrong answer that opens the
 * page and the right ones, the ending card, reading it again, the shelf's prize; then the book that
 * flew away: it flits off twice, gets tired, is caught and shows itself in the library.
 * PART=1 (reading), PART=2 (the runaway book) or PART=3 (the shelf's prize) runs only that part.
 * PART=4: a story by chapters: the first one read, its question, its card, another day, going on.
 */
export default async function ({ page, shot, s, wait, log }) {
  const until = async (fn, arg, ms = 25000) => { await page.waitForFunction(fn, arg, { timeout: ms, polling: 120 }); };
  const state = () => s(() => document.querySelector('.s-lib')?.dataset.state ?? null);
  const inState = p => until(x => document.querySelector('.s-lib')?.dataset.state === x, p);
  const click = sel => page.locator(sel).first().click({ force: true, timeout: 8000 });
  /** Taps until it counts: what just came up does not listen for a moment. */
  const press = async (sel, done) => { for (let i = 0; i < 24 && !(await done()); i++) { await click(sel).catch(() => {}); await wait(350); } if (!(await done())) throw new Error('nothing happened after pressing ' + sel); };
  const me = () => page.evaluate(() => { const g = window.__shimu.store.get(); return g.profiles[g.activeProfile]; });
  const clear = async () => { for (let i = 0; i < 14 && await s(() => window.__shimu.ui.get().moments.length); i++) { await s(() => window.__shimu.ui.nextMoment()); await wait(250); } };
  const lifted = () => until(() => window.__shimu.ui.get().curtain === null && document.querySelector('.s-lib'), undefined, 40000);
  const part = process.env.PART ?? '';

  await s(async () => {
    const x = window.__shimu;
    await x.dev.newGame({ profiles: 2, names: ['Luna', 'Sol'] });
    x.ui.home();
  });
  await wait(700); await clear();

  if (!part || part === '1') {
    // through the door, as a player does
    await s(() => window.__shimu.dev.teleport(-10.3, -9.4));
    await until(() => window.__shimu.ui.get().near?.target?.service === 'library');
    await wait(400); await shot('01-door');
    await s(() => window.__shimu.world.useNearest());
    await lifted(); await wait(1500); await shot('02-shelf');
    // a book is called by touching its cover
    await click('[data-story="farolito"]'); await inState('pick'); await wait(1700); await shot('03-pick');
    await click('.s-lib__go .k-btn'); await inState('read'); await wait(3200); await shot('04-page1');
    await click('.s-lib__mark'); await wait(700); await shot('05-word');
    await click('.s-lib__next'); await wait(2600); await shot('06-page2');
    // a finger that goes left turns the page
    const v = page.viewportSize(), y = v.width > v.height ? v.height * 0.45 : v.height * 0.32, x0 = v.width > v.height ? v.width * 0.36 : v.width * 0.75;
    await page.mouse.move(x0, y); await page.mouse.down(); await page.mouse.move(x0 - 60, y, { steps: 4 }); await page.mouse.move(x0 - 140, y, { steps: 4 }); await page.mouse.up();
    await until(() => document.querySelector('.s-lib')?.dataset.page === '3', undefined, 9000).catch(() => { throw new Error('the swipe did not turn the page'); });
    await wait(2600); await shot('07-page3');
    // away and back: it remembers the page
    await click('.s-lib__exit'); await inState('pick'); await wait(2300); await shot('08-bookmark');
    const label = await page.locator('.s-lib__go .k-btn').first().innerText();
    if (!/3/.test(label)) throw new Error('the bookmark is not there: ' + label);
    await click('.s-lib__go .k-btn'); await inState('read'); await wait(2200);
    for (let n = 3; n < 8; n++) { await click('.s-lib__next'); await until(q => document.querySelector('.s-lib')?.dataset.page === String(q), n + 1, 8000); await wait(500); }
    await wait(1500); await shot('09-last');
    await click('.s-lib__next'); await inState('quiz'); await wait(900); await shot('10-quiz');
    await press('.s-lib__option:not([data-right])', () => s(() => !!document.querySelector('.s-lib__look'))); await wait(2300); await shot('11-look');
    await press('.s-lib__quiz .k-btn', () => s(() => !document.querySelector('.s-lib__look'))); await wait(500); await shot('12-again');
    for (let q = 0; q < 3; q++) {
      const ask = await page.locator('.s-lib__ask .s-lib__line').innerText();
      await press('.s-lib__option[data-right]', () => s((x, a) => !!document.querySelector('.s-lib__option.is-yes') || document.querySelector('.s-lib__ask .s-lib__line')?.textContent !== a, ask));
      if (q < 2) await until(a => { const t = document.querySelector('.s-lib__ask .s-lib__line')?.textContent; return t && t !== a; }, ask);
    }
    await inState('done'); await wait(1500); await shot('13-done');
    const p = await me();
    log('read', JSON.stringify(p.library), 'wallet', JSON.stringify(p.wallet ?? null), 'xp', p.xp);
    if (p.library?.read?.farolito?.n !== 1 || p.library.read.farolito.right !== 2) throw new Error('the story was not written down right');
    await clear();
    await click('.s-lib__go .k-btn'); await inState('shelf'); await wait(2400); await shot('14-shelf-read');
    // a book called by touching it in the air
    const at = await s(() => { const lib = window.__shimu.world.lib, cam = window.__shimu.world.stage.camera, el = document.querySelector('canvas').getBoundingClientRect(); const p = document.querySelector('.s-lib__panel').getBoundingClientRect(); const out = []; for (const f of lib.flyers) { const v = f.pos.clone().add(lib.group.position).project(cam); const X = el.left + (v.x + 1) / 2 * el.width, Y = el.top + (1 - v.y) / 2 * el.height; if (X > 30 && X < el.width - 30 && Y > 80 && !(X > p.left && X < p.right && Y > p.top)) out.push([X, Y, f.id]); } return out; }).catch(() => null);
    if (at?.length) { await page.mouse.click(at[0][0], at[0][1]); await inState('pick').catch(() => log('the book in the air was not touched')); await wait(1700); await shot('15-air'); }
    await click('.s-lib__exit').catch(() => {}); await inState('shelf');
    await click('.s-lib__exit'); await until(() => !document.querySelector('.s-lib') && window.__shimu.ui.get().curtain === null, undefined, 15000); await wait(700); await shot('16-back');
  }

  /** Every story of the first shelf read but `but` (as the rules would, without the pages). */
  const readShelf = but => s((x, skip) => {
    const id = () => x.store.get().activeProfile, lib = () => x.store.get().profiles[id()].library;
    const all = ['farolito', 'moneda', 'semilla', 'calcetin', 'castillo', 'pulpo', 'carta', 'bosque'].filter(k => k !== skip);
    // (one book a day flies off: a few days go by until each was caught)
    for (let day = 0; day < 12 && all.some(k => !lib()?.read[k]); day++) {
      const loose = x.selectors.library(x.store.get(), x.app.game.env(), id())?.wild;
      if (loose) x.actions.catchBook(loose);
      for (const k of all) if (!lib()?.read[k]) x.actions.finishStory(k, 3, 3);
      x.dev.advanceDays(1);
    }
    return Object.keys(lib().read);
  }, but);

  if (!part || part === '2') {
    // after the first story, one book a day flies off over the island
    await s(x => x.actions.finishStory('farolito', 3, 3)); await wait(600); await clear();
    await until(() => !!window.__shimu.world.runaway, undefined, 15000);
    const spots = await s(x => x.world.runaway.at.map(q => [q.x, q.z]));
    await s((x, q) => x.dev.teleport(q[0] + 1.6, q[1] + 3.6), spots[0]); await wait(1300); await shot('21-loose');
    for (let i = 0; i < spots.length; i++) {
      await s((x, q) => { void x.world.walkTo({ x: q[0], z: q[1] }); }, spots[i]);
      if (i < spots.length - 1) { await until(k => window.__shimu.world.runaway?.i === k, i + 1, 25000); await wait(450); await shot(`22-hop${i + 1}`); await until(() => window.__shimu.world.runaway?.flit === 0, undefined, 15000); }
    }
    await until(() => window.__shimu.ui.get().near?.target?.kind === 'book', undefined, 25000); await wait(700); await shot('23-tired');
    await s(x => x.world.useNearest()); await wait(500); await shot('24-caught');
    await lifted(); await wait(2200); await shot('25-caught-library');
    const p = await me(); log('caught', JSON.stringify(p.library?.caught));
    if (p.library?.caught?.length !== 1) throw new Error('the book was not kept');
    await click('.s-lib__exit'); await inState('shelf'); await wait(1300); await shot('26-shelf-after');
    // the one of tomorrow is still a shadow
    await click('.s-lib__cover.is-wild'); await inState('pick'); await wait(700); await shot('27-wild-card');
  }

  if (!part || part === '3') {
    // the last story of a shelf pays its prize; and a big reader's shelves
    const got = await readShelf('moneda'); await wait(500); await clear();
    log('read by now', got.join(' '));
    await s(x => x.ui.open('library', {})); await until(() => document.querySelector('.s-lib')); await wait(2600); await shot('31-shelves');
    await click('.s-lib__gift'); await wait(500); await shot('32-prize-told');
    await click('[data-story="moneda"]'); await inState('pick'); await wait(900);
    await click('.s-lib__go .k-btn'); await inState('read'); await wait(1500);
    for (let n = 1; n < 12 && await state() === 'read'; n++) { await click('.s-lib__next'); await wait(500); }
    await inState('quiz');
    for (let q = 0; q < 3 && await state() === 'quiz'; q++) {
      const ask = await page.locator('.s-lib__ask .s-lib__line').innerText();
      await press('.s-lib__option[data-right]', () => s((x, a) => !!document.querySelector('.s-lib__option.is-yes') || document.querySelector('.s-lib__ask .s-lib__line')?.textContent !== a, ask));
      await until(a => { const e = document.querySelector('.s-lib__ask .s-lib__line'); return !e || e.textContent !== a; }, ask);
    }
    await inState('done'); await wait(1700); await shot('33-prize');
    const p = await me(); log('library', JSON.stringify(p.library?.prizes), 'boxes', JSON.stringify(p.boxes ?? null).slice(0, 80), 'lamp', p.inventory?.fu_book_lamp ?? 0);
  }
  log('state', await state());

  if (!part || part === '4') {
    await clear(); await s(x => x.ui.open('library', {})); await inState('shelf'); await wait(1500);
    const at = q => s((x, k) => document.querySelector('.s-lib')?.dataset.state === k, q);
    await press('[data-story="lu_espejo"]', () => at('pick')); await wait(1700); await shot('41-tale');
    await press('.s-lib__go .k-btn', () => at('read')); await wait(3000); await shot('42-chapter1');
    await press('.s-lib__next', () => at('quiz')); await press('.s-lib__option[data-right]', () => s(() => document.querySelector('.s-lib')?.dataset.state !== 'quiz' || !!document.querySelector('.s-lib__option.is-yes')));
    await inState('chapter'); await wait(1800); await shot('43-moon');
    await press('.s-lib__card .k-btn >> nth=1', () => at('pick')); await wait(1500); await shot('44-another-day');
    const m = (await me()).library.marks.lu_espejo;
    if (m?.done !== 1 || m.right !== 1 || m.of !== 1) throw new Error('the chapter was not written down: ' + JSON.stringify(m));
    await press('.s-lib__go .k-btn', () => at('read'));
    if (await s(() => document.querySelector('.s-lib').dataset.page) !== String(m.page)) throw new Error('it did not go on where it was');
  }
}
