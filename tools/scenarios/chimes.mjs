// Cristales que cantan, whole: Cuarzo's card, the songs, a song with a mistake, the show, the end, the echo and free play.
//   node tools/play.mjs --port <p> --scenario tools/scenarios/chimes.mjs --out <dir> --stub [--preset phone|tablet|phone-land]
// Without --stub it is the short one in 3D: the card, the first line by touching the crystals themselves, the names over them.
// CALM=1 asks for less movement; BIG=1 plays as the older sister.
import { layoutFaults } from './laguna-layout.mjs';

export default async function ({ page, shot, tap, s, wait, log }) {
  const fails = [], ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) fails.push(name); };
  const stub = page.url().includes('stub=1');
  if (process.env.CALM) await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 120000 });
  await s(async (x, stage) => { x.dev.newGame({ profiles: 2, names: ['Luna', 'Sol'], stages: [stage, 'peque'] }); x.ui.home(); await x.world.loadIsland('numeros', { instant: true }); }, process.env.BIG ? 'grande' : 'peque');
  await s(x => {
    window.__cues = []; window.__notes = [];
    const cue = x.world.spotGame.bind(x.world), c = x.app.audio.crystal.bind(x.app.audio);
    x.world.spotGame = (g, q) => { window.__cues.push(q.op + (q.n ?? '')); return cue(g, q); };
    x.app.audio.crystal = (n, o) => { window.__notes.push(n); return c(n, o); };
  });
  const view = () => page.evaluate(() => ({ ...document.querySelector('.s-chimes')?.dataset }));
  const until = (k, v, ms = 60000) => page.waitForFunction(([k, v]) => document.querySelector('.s-chimes')?.dataset[k] === v, [k, v], { timeout: ms });
  const info = () => s(x => { const st = x.store.get(), pid = st.activeProfile, i = x.selectors.chimes(st, x.app.game.env(), pid); return { done: i.done, echo: i.echo, paid: i.paidToday, open: i.songs.filter(q => q.open).length, stars: i.songs[0].stars, pearls: st.profiles[pid].wallet.pearls }; });
  const layout = async name => { const bad = await layoutFaults(page, '.s-chimes', { skip: '.s-chimes__keys button, .s-chimes__skip', scroll: '.s-chimes__list ul' }); ok(`layout: ${name}`, bad.length === 0, bad.join(' · ')); };
  /** Touch crystal n: the drawn key, or the crystal of the lagoon itself. */
  const touch = async n => {
    if (stub) { const b = await page.locator(`[data-key="${n}"]`).boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.7); return; }
    const p = await s((x, i) => x.world.crystalTips()?.[i], n - 1);
    await page.mouse.click(p.x, p.y + 12);
  };

  await s(x => x.ui.open('chimes', {})); await until('phase', 'card'); await wait(stub ? 900 : 7000);
  await layout('the card'); await shot('card');
  const before = await info();
  if (!stub) {
    await touch(1); await wait(300); await touch(5); await wait(500);
    ok('the crystals ring before anything is chosen', (await page.evaluate(() => window.__notes.join())) === '1,5', await page.evaluate(() => window.__notes.join()));
  }
  await tap('Sigue la estrella', { after: stub ? 700 : 3500 }); await until('phase', 'list');
  await layout('the songs'); await shot('songs');
  ok('three songs are open', before.open === 3);
  if (stub) {
    await page.locator('li[data-song="buns"] .s-chimes__hear').click(); await wait(1500);
    ok('"Escuchar" plays it', (await page.evaluate(() => window.__notes.length)) >= 2); await shot('listening');
    await page.locator('li[data-song="buns"] .s-chimes__hear').click(); await wait(100);
  }
  await page.evaluate(() => { window.__notes = []; });
  await tap('¡A tocar!', { after: stub ? 700 : 4500 }); await until('phase', 'play'); await layout('a song'); await shot('song');
  const want = async () => Number((await view()).want);
  if (!stub) {
    for (let i = 0; i < 4; i++) { const n = await want(), at = Number((await view()).at); await touch(n); await page.waitForFunction(a => Number(document.querySelector('.s-chimes')?.dataset.at) > a, at, { timeout: 15000 }).catch(() => ok(`a touch on crystal ${n} is heard`, false)); if (i === 2) await shot('song-line'); }
    ok('the song goes on by touching the crystals of the lagoon', (await view()).at === '4', `${JSON.stringify(await view())} notes ${await page.evaluate(() => window.__notes.join())}`);
    const bad = (await want()) === 8 ? 7 : 8; await touch(bad); await wait(900); await shot('song-wrong'); ok('a wrong one costs nothing', (await view()).at === '4');
    await page.keyboard.press('Escape'); await until('phase', 'list'); await page.keyboard.press('Escape'); await until('phase', 'card'); await wait(1200);
    await tap('Tocar libre', { after: 4500 }); await page.getByRole('radio', { name: 'do re mi' }).click(); await wait(1500); await touch(4); await wait(300); await shot('free');
    ok('the names stand over the crystals', await page.evaluate(() => { const t = [...document.querySelectorAll('.s-chimes__tags b')].map(b => b.getBoundingClientRect()); return t.length === 8 && t.every((r, i) => r.left >= 0 && r.right <= innerWidth && (!i || r.left > t[i - 1].left)); }));
    await tap('Volver', { after: 1500 });
    await tap('Escucha y repite', { after: 500 }); await until('turn', 'mine', 90000); await shot('echo'); await layout('the echo');
    for (const n of (await view()).notes.split(' ').map(Number)) { await touch(n); await wait(700); }
    await page.waitForFunction(() => document.querySelector('.s-chimes')?.dataset.notes?.split(' ').length === 3, null, { timeout: 60000 });
    ok('an echo of two is kept at once', (await info()).echo === 2);
    await tap('Volver', { after: 800 }); await tap('Volver a la isla', { after: 2500 }); await shot('island');
    ok('back on the island', (await s(x => x.ui.get().stack.length)) === 0);
    if (fails.length) throw new Error(`${fails.length} checks failed: ${fails.join(' | ')}`);
    return;
  }

  // ── a whole song, with one mistake ──
  await touch((await want()) === 1 ? 2 : 1); await wait(150); await shot('wrong');
  ok('a wrong one costs nothing', (await view()).at === '0');
  let touches = 0;
  for (let i = 0; i < 40 && (await view()).phase === 'play' && (await view()).want; i++) { touches++; if (i === 5) { await wait(200); await shot('song-half'); await layout('half a song'); } await touch(await want()); await wait(60); }
  ok('one touch, one note', touches === 17, String(touches));
  const told = await info();
  ok('the song is told at its last note', told.done === 1 && told.stars === 2 && told.open === 4 && told.paid, JSON.stringify(told));
  await until('phase', 'show'); await wait(1800); await shot('show');
  await touch(3); await until('phase', 'end'); await wait(1900); await shot('end'); await layout('the end');
  ok('it paid what it says', told.pearls - before.pearls === 5 && (await page.locator('.cz-got').innerText()).includes('+5'));
  await tap('Otra canción', { after: 900 }); await shot('new-song'); await layout('the songs again');
  ok('the new song is shown', (await page.locator('.is-fresh').count()) === 1 && (await page.locator('.is-open').getAttribute('data-song')) === 'estrellita');
  await page.locator('.is-open').getByRole('radio', { name: 'Español' }).click();
  await tap('¡A tocar!', { after: 600 }); await shot('spanish'); await layout('a song in Spanish');
  ok('the words are in Spanish', (await page.locator('.s-chimes__now').innerText()).includes('Es'));
  await page.keyboard.press('Escape'); await until('phase', 'list'); await page.keyboard.press('Escape'); await until('phase', 'card'); await wait(700); // (the card is still coming up)

  // ── the echo ──
  await tap('Escucha y repite', { after: 1700 }); await shot('echo-listen');
  for (let len = 2; len <= 4; len++) {
    await page.waitForFunction(n => { const d = document.querySelector('.s-chimes')?.dataset; return d?.turn === 'mine' && d.notes.split(' ').length === n; }, len, { timeout: 30000 });
    if (len === 3) { await wait(300); await shot('echo-mine'); await layout('the echo'); }
    for (const n of (await view()).notes.split(' ').map(Number)) { await touch(n); await wait(90); }
  }
  ok('four notes are kept', (await info()).echo === 4);
  for (let k = 0; k < 2; k++) { await until('turn', 'mine'); if (!k) await until('turn', 'mine'); const first = Number((await view()).notes.split(' ')[0]); await touch(first === 2 ? 3 : 2); await wait(200); if (!k) await shot('echo-slower'); }
  await until('phase', 'echoEnd'); await wait(900); await shot('echo-end'); await layout('the end of the echo');
  await tap('Otro juego', { after: 700 });

  // ── free play ──
  await tap('Tocar libre', { after: 700 });
  await page.getByRole('radio', { name: 'do re mi' }).click(); await tap('Grabar', { after: 200 });
  for (const n of [1, 3, 5, 8]) { await touch(n); await wait(160); }
  await shot('recording'); await layout('free play');
  await page.locator('.s-chimes__tape button').first().click(); await page.evaluate(() => { window.__notes = []; });
  await tap('Escuchar lo mío', { after: 1300 }); ok('it plays what was recorded', (await page.evaluate(() => window.__notes.join())) === '1,3,5,8', await page.evaluate(() => window.__notes.join())); await shot('free-played');
  await page.keyboard.press('Escape'); await wait(400); await tap('Volver a la isla', { after: 900 });
  const out = await s(x => ({ stack: x.ui.get().stack.length, cover: x.ui.get().cover }));
  ok('the island is as it was', out.stack === 0 && !out.cover, JSON.stringify(out));
  if (fails.length) throw new Error(`${fails.length} checks failed: ${fails.join(' | ')}`);
}
