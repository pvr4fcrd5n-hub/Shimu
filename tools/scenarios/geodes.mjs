// Geodas, whole: Cuarzo's card, a round with a mistake and an undo, the gems, the prize, an English level, all twelve.
//   node tools/play.mjs --port <p> --scenario tools/scenarios/geodes.mjs --out <dir> --stub [--preset phone|tablet|phone-land]
// New game → card → a closed level says when it opens → "¡A martillar!" → too many, and the stone closes → a blow taken
// back → exactly there → the three open → the end pays what the card said → "Mis gemas" → "Otra ronda" at the next level →
// leaving half-way changes nothing → English → three tries and the ghosts → the last gem of the twelve.
// LEVELS=1 looks at every level of both play styles instead. Without --stub: one round in 3D, with pictures of every moment.
// CALM=1 asks for less movement.
export default async function ({ page, shot, tap, s, wait, log }) {
  const fails = [];
  const ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) fails.push(name); };
  const done = () => { if (fails.length) throw new Error(`${fails.length} checks failed: ${fails.join(' | ')}`); };
  const stub = page.url().includes('stub=1');
  if (process.env.CALM) await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 120000 });
  await s(x => x.dev.newGame({ profiles: 2, names: ['Luna', 'Sol'] }));
  await wait(500);
  await s(async x => { x.ui.home(); await x.world.loadIsland('numeros', { instant: true }); });
  await s(x => {
    window.__said = []; window.__cues = []; window.__sounds = [];
    const say = x.app.audio.say.bind(x.app.audio), sfx = x.app.audio.sfx.bind(x.app.audio), cue = x.world.spotGame.bind(x.world);
    x.app.audio.say = (t, l, o) => { window.__said.push(`${l}:${t}`); return say(t, l, o); };
    x.app.audio.sfx = (n, o) => { window.__sounds.push(n); return sfx(n, o); };
    x.world.spotGame = (g, c) => { window.__cues.push(c.op); return cue(g, c); };
  });
  const me = () => s(x => { const st = x.store.get(), p = st.profiles[st.activeProfile]; return { stats: { ...p.stats }, pearls: p.wallet.pearls, xp: p.xp ?? 0, stack: x.ui.get().stack.map(e => e.id), info: x.selectors.geodes(st, x.app.game.env(), st.activeProfile) }; });
  const stats = (o, stage) => s((x, [o, stage]) => { const st = structuredClone(x.store.get()), p = st.profiles[st.activeProfile]; Object.assign(p.stats, o); if (stage) p.stage = stage; x.store.replace(st); }, [o, stage]);
  const open = async () => { await s(x => { x.ui.home(); x.ui.open('geodes', {}); }); await page.waitForSelector('.s-geodes[data-phase="card"]', { timeout: 60000 }); await wait(stub ? 700 : 5000); };
  const layout = async name => {
    const bad = await page.evaluate(() => {
      const out = [], text = b => (b.getAttribute('aria-label') || b.textContent).slice(0, 30);
      const vis = [...document.querySelectorAll('.s-geodes button:not(.s-geodes__next)')].filter(b => b.getBoundingClientRect().width > 0);
      for (const b of vis) { const r = b.getBoundingClientRect(); if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) out.push(`${text(b)} is cut`); if (Math.min(r.width, r.height) < 51.5) out.push(`${text(b)} is ${Math.round(r.width)}x${Math.round(r.height)}`); }
      if (!document.querySelector('.k-sheet')) for (const [i, a] of vis.entries()) for (const b of vis.slice(i + 1)) { const p = a.getBoundingClientRect(), q = b.getBoundingClientRect(); if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 4 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 4) out.push(`${text(a)} over ${text(b)}`); }
      const card = document.querySelector('.s-geodes__card'); if (card && card.scrollHeight > card.clientHeight + 1 && getComputedStyle(card).overflowY !== 'visible') out.push(`the card scrolls (${card.scrollHeight} > ${card.clientHeight})`);
      const box = q => document.querySelector(q)?.getBoundingClientRect(), hits = (a, b) => { const p = box(a), q = box(b); if (p && q && Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1) out.push(`${a} over ${b}`); };
      if (card && box('.s-geodes__card').top < 0) out.push('the card is too tall');
      const end = box('.s-geodes__ribbon'); if (end && end.top < 0) out.push('the ribbon is cut');
      const pl = box('.s-geodes__plate'); if (pl && (pl.left < 0 || pl.right > innerWidth || pl.top < 0)) out.push('the plate is cut');
      hits('.s-geodes__plate', '.s-geodes__out'); hits('.s-geodes__plate', '.s-geodes__card');
      const bl = box('.s-geodes__blocks'); if (bl) for (const g of document.querySelectorAll('.s-geodes__blocks rect, .s-geodes__label')) { const r = g.getBoundingClientRect(); if (r.left < bl.left - 1 || r.right > bl.right + 1) { out.push('the blocks do not fit'); break; } }
      for (const e of document.querySelectorAll('.s-geodes b, .s-geodes .k-btn__label, .s-geodes__target small, .s-geodes__prize span')) if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth) out.push(`"${e.textContent}" does not fit`);
      for (const e of document.querySelectorAll('.s-geodes *, .s-geodes-gems *')) if ([...e.childNodes].some(c => c.nodeType === 3 && c.data.trim()) && !e.closest('[aria-hidden="true"], .u-sr-only') && parseFloat(getComputedStyle(e).fontSize) < 16.9) out.push(`small text "${e.textContent.slice(0, 20)}"`);
      return [...new Set(out)];
    });
    ok(`layout: ${name}`, bad.length === 0, bad.join(' · '));
  };
  const stone = () => page.evaluate(() => { const w = document.querySelector('.s-geodes__work'), t = [...document.querySelectorAll('.s-geodes__tool')].map(b => +b.dataset.tool); return { state: w?.dataset.state, total: +w?.dataset.total, target: +w?.dataset.target, tools: t, blocks: document.querySelectorAll('.s-geodes__block').length, ghosts: document.querySelectorAll('.s-geodes__ghost').length, kind: document.querySelector('.s-geodes__target')?.dataset.kind }; });
  const press = by => page.locator(`.s-geodes__tool[data-tool="${by}"]`).dispatchEvent('pointerdown', { button: 0, bubbles: true });
  /** (the first blow counts once the stone has landed) */
  const playing = async () => { await page.waitForSelector('.s-geodes__work[data-state="play"]', { timeout: 30000 }); await wait(420); };
  /** Strike as few times as possible until `left` is missing. */
  const until = async (left = 0) => { let q = await stone(), n = q.target - q.total - left; for (const t of q.tools) while (n >= t) { await press(t); n -= t; } return q; };
  const opened = () => page.waitForSelector('.s-geodes__work[data-state="open"]', { timeout: 30000 });
  /** On (a slow machine may find that it went on by itself). */
  const goOn = () => page.locator('.s-geodes__gem .k-btn').click({ timeout: 2500 }).catch(() => {});
  const round = async (looks) => {
    for (let i = 0; i < 3; i++) { await playing(); await wait(60); await until(); await opened(); if (looks && i === 2) { await wait(700); await shot(`${looks}-open`); await layout(`${looks}: open`); } await goOn(); await wait(750); }
    await page.waitForSelector('.s-geodes[data-phase="end"]', { timeout: 30000 });
  };
  const said = () => page.evaluate(() => window.__said.splice(0));

  if (process.env.LEVELS) {
    for (const stage of ['peque', 'grande']) for (let l = 1; l <= 10; l++) {
      await stats({ 'game:geodes': 10 }, stage); await open();
      await page.locator(`[data-level="${l}"]`).click(); await wait(120);
      if (l === 1) await shot(`${stage}-card`);
      await layout(`${stage} ${l}: card`);
      await tap('¡A martillar!', { after: 700 }); await playing();
      const q = await stone(); await until(q.tools.at(-1)); await wait(420);
      await layout(`${stage} ${l}: ${await page.locator('.s-geodes__target b').innerText()}`);
      if (stage === 'grande' || l > 4) await shot(`${stage}-${l}`);
      await press(q.tools.at(-1)); await opened(); await wait(350); await layout(`${stage} ${l}: open`);
      if (l === 7 || l === 10) await shot(`${stage}-${l}-open`);
    }
    return done();
  }

  // ── the card ──
  if (!stub) { await s(x => x.dev.teleport(15.2, -7.4)); await wait(3500); }
  await open();
  await layout('the card, first time'); await shot('card');
  const before = await me();
  ok('nothing yet', before.info.game.best === 0 && before.info.found === 0 && before.info.fresh.next);
  await page.locator('[data-level="4"]').click(); await wait(300);
  ok('a closed level says when it opens', (await page.locator('.s-geodes__about').innerText()).includes('nivel 3'));
  await said();
  await tap('¡A martillar!', { after: 300 });
  await playing(); await wait(stub ? 500 : 2500); await layout('a stone'); await shot('stone');
  ok('nothing is read to those who read alone, or the number is', (await said()).every(t => t.startsWith('es:Se abre con')));

  // ── a mistake, an undo ──
  let q = await stone();
  await press(10); await wait(330); await shot('hit'); await wait(300);
  for (let i = 10; i <= q.target; i += 10) await press(10);
  await wait(560); await shot('over'); await playing(); await wait(500);
  let z = await stone();
  ok('one too many: the same stone, empty', z.target === q.target && z.total === 0 && z.state === 'play' && z.blocks === 0, JSON.stringify(z));
  ok('and it says so', (await page.locator('.s-geodes__oops').innerText()).includes(`Era ${q.target}`)); await layout('after a mistake'); await shot('oops');
  await until(1); await press(1); // (that one opens it, unless…)
  await opened();
  ok('a star for the fewest', (await page.locator('.s-geodes__jewel i').count()) === 1 && (await page.locator('.s-geodes__how').innerText()).includes('No se puede con menos'));
  await wait(900); await layout('open'); await shot('open');
  await page.mouse.click(30, 200); await wait(800); // a touch anywhere goes on
  await playing(); q = await stone();
  await press(1); await press(1); await press(1); await wait(300);
  await page.locator('.s-geodes__undo').click(); await wait(300); z = await stone();
  ok('a blow taken back', z.total === 2 && z.blocks === 2, JSON.stringify(z)); await shot('undo');
  for (let i = 2; i < q.target; i++) { await press(1); }
  await opened();
  ok('no star, and the better way is told', (await page.locator('.s-geodes__jewel i').count()) === 0 && (await page.locator('.s-geodes__how').innerText()).includes('También se podía'));
  await wait(900); await shot('open-slow'); await layout('open the slow way');
  await page.waitForFunction(() => document.querySelectorAll('.s-geodes__three .is-open').length === 2 && document.querySelector('.s-geodes__work')?.dataset.state === 'play', null, { timeout: 12000 });
  ok('it goes on by itself', true);
  await wait(400); await shot('big-one');
  // twenty fingers at once: nothing is lost, nothing is counted twice
  await until(); await opened(); await wait(900); await shot('open-big');
  await goOn();
  await page.waitForSelector('.s-geodes[data-phase="end"]', { timeout: 30000 }); await wait(2600); await layout('the end'); await shot('end');
  const after = await me();
  ok('three gems, two stars, one level, one prize', after.info.found === 3 && after.stats['geode:star:1'] === 2 && after.info.game.best === 1 && after.stats.geodes === 1 && after.pearls - before.pearls >= 5, JSON.stringify([after.info.found, after.stats['geode:star:1'], after.pearls - before.pearls]));
  ok('the world has them', stub ? (await s(x => x.world.log?.some?.(l => String(l).includes('setGems 3')) ?? true)) : true);
  const sounds = await page.evaluate(() => [...new Set(window.__sounds)]);
  ok('the stones sound', ['geodeBig', 'geodeSmall', 'geodeCrack', 'geodeOpen', 'geodeGem', 'geodeOver', 'geodeDrop'].every(n => sounds.includes(n)), sounds.join());
  if (!stub) { await s(x => x.ui.home()); await wait(2500); await shot('island'); return done(); }

  // ── another round, and out half-way ──
  await tap('Otra ronda', { after: 500 }); await playing();
  ok('the next level at once', (await stone()).target > 20);
  await press(10); await page.keyboard.press('Escape'); await wait(500);
  let m = await me();
  ok('leaving half-way asks nothing and changes nothing', m.stack.length === 0 && m.stats.geodes === 1 && m.pearls === after.pearls, JSON.stringify(m.stack));
  await open(); await layout('the card, paid'); await shot('card-paid');
  await tap('Mis gemas', { after: 600 }); await layout('my gems'); await shot('gems');
  await said(); await page.locator('button.s-geodes-gems__gem').first().click(); await wait(500);
  ok('a gem says its name', (await said()).some(t => t.startsWith('es:'))); await shot('gems-touched');
  await page.keyboard.press('Escape'); await wait(500);
  ok('Escape closes only the gems', (await me()).stack.includes('geodes') && !(await page.locator('.k-sheet').count()));

  // ── English, and three tries ──
  await stats({ 'game:geodes': 6 }); await open(); await said(); await layout('level seven'); await shot('card-7');
  await tap('¡A martillar!', { after: 800 }); await playing();
  ok('the English number is said', (await said()).some(t => t.startsWith('en:')), await page.locator('.s-geodes__target b').innerText());
  await layout('English'); await shot('english');
  q = await stone();
  for (let t = 0; t < 3; t++) { await playing(); for (let i = 0; i <= q.target; i += 10) await press(10); await wait(1400); }
  await playing(); await press(10); await wait(500); z = await stone();
  ok('after three tries, the ghosts', z.ghosts > 0, JSON.stringify(z)); await layout('ghosts'); await shot('ghosts');
  await round('english'); await wait(2300); await shot('english-end'); await layout('the end of level seven');

  // ── out while the big stone opens: it was won ──
  const was = await me(); await open(); await tap('¡A martillar!', { after: 200 });
  for (let i = 0; i < 3; i++) { await playing(); await until(); if (i < 2) { await opened(); await wait(420); await goOn(); await wait(750); } }
  await page.keyboard.press('Escape'); await wait(400); const got = await me();
  ok('leaving as the big stone opens keeps its gem', got.stack.length === 0 && got.stats.geodes === was.stats.geodes + 1 && got.info.found === was.info.found + 1, JSON.stringify([got.info.found, was.info.found]));

  // ── the twelfth ──
  const all = Object.fromEntries((await me()).info.gems.map(g => [`gem:${g.id}`, 1]));
  const lastOne = (await me()).info.gems.find(g => !g.n).id; delete all[`gem:${lastOne}`]; all['game:geodes'] = 9;
  await stats(all); await open(); await shot('card-10'); await layout('level ten');
  await tap('¡A martillar!', { after: 500 }); await round(); await wait(2600); await layout('all twelve'); await shot('all');
  m = await me();
  ok('all twelve', m.info.found === 12 && m.info.game.best === 10);
  await s(x => { x.ui.home(); x.ui.open('album', { tab: 'finds', section: 'gemas' }); }); await wait(1500); await shot('album');
  done();
}
