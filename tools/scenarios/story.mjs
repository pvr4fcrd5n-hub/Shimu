// "El secreto del Faro" with real taps (works with and without --stub).
//   node tools/play.mjs --port <p> [--stub] --scenario tools/scenarios/story.mjs --out <dir> [--preset phone|tablet|phone-land]
// The notebook opens from the HUD → chapter 1 whole: the opening, the walk to the Faro, Tula, the hat from the
// wardrobe, three trees, Rojo home, its card → the next chapter asks for two tasks and opens with them → with a
// prepared save, one step of each other kind: find, still, follow, catch, event, count, a piece in the casita, an
// island far away (the map marks it) and one that is still closed → the last scene, "Fin", and Bruma's line of the day.
// Then a scene left half-way or waiting far from its place, and a finger that taps on and on.
// PART=chapter|kinds|end|away plays only that. PART=nadie: the ninth chapter whole, from its sealed page to its card, then the
// notebook, what is said at the Faro and the glasses taken off (FROM=0 … 7 starts at that step, 7 = after it; TO stops before one).
export default async function ({ page, shot, tap, s, wait, log }) {
  const part = process.env.PART ?? 'all';
  const fails = [];
  const ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) fails.push(name); };
  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 120000 });
  await s(x => x.dev.newGame({ profiles: 1, names: ['Luna'] }));
  await s(x => { x.actions.addRoutine('vacaciones'); x.ui.home(); });
  await wait(900);
  const stub = await page.evaluate(() => new URLSearchParams(location.search).has('stub'));

  const now = () => s(x => {
    const st = x.store.get(), pid = st.activeProfile, p = st.profiles[pid];
    const n = x.selectors.campaignNow(st, x.app.game.env(), pid);
    return { ...n, stack: x.ui.get().stack.map(e => e.id), moments: x.ui.get().moments.map(m => m.event.type), island: p.world.island, to: n.island, pearls: p.wallet.pearls };
  });
  /** Puts the story at a step, on an island, as if everything before it had been played. */
  const put = async (ch, st, { island = 'shimu', on = 1, met = 0, at } = {}) => {
    await s(x => x.ui.home());
    if ((await now()).island !== island) { await s((x, i) => x.actions.travel(i), island); await page.waitForFunction(i => window.__shimu.world.island?.() === i && window.__shimu.ui.get().worldReady, island, { timeout: 90000 }); await wait(stub ? 200 : 2500); }
    await s((x, o) => {
      const save = structuredClone(x.store.get()), p = save.profiles[save.activeProfile];
      Object.assign(p.stats, { 'camp:ch': o.ch, 'camp:st': o.st, 'camp:on': o.on, 'camp:n': 0, 'camp:met': o.met, 'camp:from': o.on ? p.stats[o.stat] ?? 0 : p.stats.questsDone ?? 0 });
      x.store.replace(save);
      x.actions.savePosition(x.world.playerPos());
      while (x.ui.get().moments.length) x.ui.nextMoment();
    }, { ch, st, on, met, stat: { 32: 'hides', 61: 'games', 84: 'songs', 85: 'bowl:ends' }[`${ch}${st}`] ?? 'none' });
    if (at) await s((x, p) => x.dev.teleport(p.x, p.z), at);
    await wait(500);
  };
  // (asked again and again from here: the site lets nobody turn a text into code inside the page)
  const waitFor = async (fn, arg, ms = 60000) => { for (const end = Date.now() + ms; Date.now() < end; await wait(120)) if (await s(fn, arg)) return true; return false; };
  const sceneOpen = () => page.waitForSelector('.s-scene [class*="k-say"]', { timeout: 60000 }).then(() => true, () => false);
  const fits = sel => page.evaluate(q => [...document.querySelectorAll(q)].filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && (r.top < -0.5 || r.left < -0.5 || r.bottom > innerHeight + 0.5 || r.right > innerWidth + 0.5); }).map(el => String(el.className).slice(0, 60)), sel);
  let odd = [];
  /**
   * Plays the scene on screen to its end with taps. `pick` chooses the answers (their place in the list),
   * `pics` = the beats to photograph: a number, 'ask', 'clue' or 'gift'.
   */
  const play = async (name, { pick = [], pics = [], last = 'on' } = {}) => {
    const picks = [...pick], taken = new Set();
    for (const t0 = Date.now(); Date.now() - t0 < 240000;) {
      const st = await page.evaluate(() => {
        const el = document.querySelector('.s-scene');
        return el && (el.classList.contains('is-over') ? { over: true } : { key: el.dataset.scene, i: +el.dataset.beat, wait: 'wait' in el.dataset, text: document.querySelector('.s-scene .k-say__text')?.textContent ?? '', asks: !!document.querySelector('.s-scene .is-ask'), clue: !!document.querySelector('.s-scene__clue:not(.is-flying)'), gift: !!document.querySelector('.s-scene__gift'), says: !!document.querySelector('.s-scene .k-say') });
      });
      if (!st) return true;
      if (st.over) { await wait(100); continue; }
      if (st.wait || !st.says) { if (!st.says && pics.includes('cue') && !taken.has(`c${st.i}`)) { taken.add(`c${st.i}`); await wait(stub ? 0 : 900); await shot(`${name}-cue${st.i}`); } await wait(120); continue; }
      // a first tap shows the whole line; the answers come with it
      await page.locator('.s-scene .k-say__card').first().tap({ force: true, position: { x: 24, y: 40 } }).catch(() => {});
      await wait(120);
      const here = await page.evaluate(() => ({ asks: document.querySelectorAll('.s-scene .is-ask .k-say__choices button').length, two: [...document.querySelectorAll('.s-scene .k-say__choices button')].map(b => b.textContent), clue: !!document.querySelector('.s-scene__clue:not(.is-flying)'), i: +(document.querySelector('.s-scene')?.dataset.beat ?? -1) }));
      const what = here.asks ? 'ask' : here.clue ? 'clue' : st.gift ? 'gift' : null;
      if ((pics.includes(st.i) || (what && pics.includes(what))) && !taken.has(st.i)) { taken.add(st.i); await wait(stub ? 350 : 700); await shot(`${name}-${what ?? st.i}`); }
      odd.push(...await fits('.s-scene .k-say__card, .s-scene .k-btn, .s-scene__clue:not(.is-flying), .s-scene__gift, .s-scene .k-ibtn, .s-scene__title'));
      if (here.two.length) await wait(650); // (answers are taken once the finger rested)
      if (here.asks) { await page.locator('.s-scene .is-ask .k-say__choices button').nth(picks.shift() ?? 0).tap({ force: true }); await wait(200); continue; }
      if (here.two.length) { await page.locator('.s-scene .k-say__choices button').nth(last === 'talk' ? 1 : 0).tap({ force: true }); await wait(300); continue; }
      if (here.i === st.i && here.i >= 0) await page.locator('.s-scene .k-say__card').first().tap({ force: true, position: { x: 24, y: 40 } }).catch(() => {});
      await wait(160);
    }
    return false;
  };
  const closeMoments = async () => { for (let i = 0; i < 8 && (await s(x => x.ui.get().moments.length)); i++) { await s(x => x.ui.nextMoment()); await wait(150); } };
  const step = async () => { const n = await now(); return `${n.chapter}:${n.step}${n.scene ? '!' : ''}`; };
  /** Uses a friend or a place of the island, as a tap on it does once the player is there. */
  const use = async target => { if (stub) await s((x, t) => x.world.fire('interact', { target: t }), target); else { await s((x, t) => { void x.world.walkTo(t, { interact: true }); }, target); } await wait(300); };

  // ───────────── chapter 1, whole ─────────────
  if (part === 'all' || part === 'chapter') {
    ok('a new player finds the notebook on the HUD', await page.locator('.h-story__btn').isVisible() && (await now()).state === 'ready');
    ok('the next-task card is still there', (await page.locator('.k-hudlayer__card').count()) === 1 && (await fits('.h-story__btn, .h-story__ribbon, .k-hudlayer__card > *')).length === 0);
    await shot('hud');
    await tap(page.locator('.h-story__btn'), { after: 900 });
    ok('it opens', (await now()).stack.includes('story'));
    await shot('notebook-new');
    await tap(page.locator('.s-story__go'), { after: 700 });
    ok('chapter 1 begins with Lumi', await sceneOpen());
    ok('the opening is told', await play('opening', { pics: [1] }));
    ok('the first step is open', (await step()) === '0:0');
    await wait(700);
    await shot('hud-step');
    await tap(page.locator('.h-story__ribbon'), { after: 800 });
    ok('the ribbon opens the notebook', (await now()).stack.includes('story'));
    await shot('notebook-step');
    await tap(page.getByRole('button', { name: '¡Vamos!' }).first(), { after: 600 });
    ok('"¡Vamos!" closes the notebook', !(await now()).stack.length);
    if (stub) await use({ kind: 'spot', id: 'lighthouse', service: 'none' });
    else { await wait(1500); await shot('walking'); await waitFor(x => !x.ui.get().moving, null, 60000); if (!(await now()).scene) await use({ kind: 'spot', id: 'lighthouse', service: 'none' }); }
    ok('the scene at the Faro begins', await sceneOpen());
    ok('it is told with its clue and its question', await play('faro', { pick: [1], pics: [0, 'clue', 'ask'] }));
    ok('Tula is next', (await step()) === '0:1');
    await use({ kind: 'npc', id: 'tula' });
    ok('Tula tells it instead of chatting', await sceneOpen() && !(await now()).stack.includes('talk'));
    // left in the middle: nothing is lost, and it starts again from the first line
    await wait(600);
    await tap(page.getByRole('button', { name: 'Luego' }), { after: 500 });
    ok('left in the middle, the scene waits', (await step()) === '0:1!');
    await tap(page.locator('.h-story__btn'), { after: 800 });
    await shot('notebook-scene-waits');
    await tap(page.locator('.s-story__page .k-btn').first(), { after: 700 });
    if (!(await now()).stack.includes('scene')) await use({ kind: 'npc', id: 'tula' });
    ok('and it is told again from the start', await sceneOpen() && (await page.locator('.s-scene').getAttribute('data-beat')) === '0');
    ok('Tula gives the hat', await play('tula', { pics: ['gift', 2] }));
    ok('the hat is next', (await step()) === '0:2');
    await wait(500);
    await tap(page.locator('.h-story__btn'), { after: 800 });
    await tap(page.getByRole('button', { name: '¡Vamos!' }).first(), { after: 1600 });
    ok('the wardrobe opens with the hat at hand', (await now()).stack.includes('wardrobe') && (await page.locator('.s-wr__cell.is-asked').count()) === 1);
    await shot('wardrobe');
    await tap(page.locator('.s-wr__cell.is-asked button').first(), { after: 900 });
    ok('the hat on, the wardrobe closes and the scene follows', await sceneOpen());
    ok('it is told', await play('hat', { pics: [0, 'clue'] }));
    ok('the trees are next', (await step()) === '0:3');
    for (let i = 0; i < 3; i++) { await s(x => x.actions.shakeTree('tree_0', 'f_apple')); await wait(500); if (i === 0) await shot('ribbon-count'); }
    ok('three trees and Rojo falls out', await sceneOpen(), await step());
    ok('it is told', await play('trees', { pics: [0, 'ask'] }));
    ok('Rojo goes along', (await now()).along === 'rojo');
    const before = (await now()).pearls;
    await s(x => x.dev.teleport(3.3, -13));
    await wait(stub ? 200 : 1500);
    await shot('along');
    await use({ kind: 'spot', id: 'lighthouse', service: 'none' });
    ok('at the Faro the lamp is filled', await sceneOpen() && await play('home', { pics: ['cue', 'clue'] }));
    ok('the end of the chapter is a card', await page.waitForSelector('.m-card', { timeout: 9000 }).then(() => true, () => false));
    await wait(1600);
    ok('the card fits', (await fits('.m-card, .m-card .k-btn')).length === 0, String(await fits('.m-card, .m-card .k-btn')));
    await shot('chapter-end');
    ok('it pays', (await now()).pearls >= before + 25, `${before} → ${(await now()).pearls}`);
    await closeMoments();
    // the light of the next one
    await tap(page.locator('.h-story__btn'), { after: 900 });
    ok('the next chapter waits for the light of the tasks', (await now()).state === 'light');
    await shot('notebook-light');
    await s(x => x.ui.home());
    await s(x => { const st = x.store.get(), pid = st.activeProfile; x.selectors.questLog(st, x.app.game.env(), pid).life.filter(r => r.quest.status === 'open').slice(0, 2).forEach(r => x.actions.completeQuest(r.quest.id)); });
    await closeMoments();
    await wait(700);
    ok('two tasks open it', (await now()).state === 'ready' && (await page.locator('.h-story__btn.is-calling').count()) === 1);
    await shot('hud-ready');
    await s(x => x.ui.open('quests', {})); await wait(700);
    await page.getByRole('tab', { name: /Aventuras/ }).tap(); await wait(500);
    ok('Mi día has it on top of the Aventuras', await page.locator('.t-story').isVisible());
    await shot('mi-dia');
    await s(x => x.ui.home());
  }

  // ───────────── one step of each other kind ─────────────
  if (part === 'all' || part === 'kinds') {
    // every island open, and what that says out of the way
    await s(x => x.actions.devGrant({ stars: 200 })); await wait(7000);
    // a piece for the casita
    await put(1, 4);
    await tap(page.locator('.h-story__btn'), { after: 900 });
    await tap(page.getByRole('button', { name: '¡Vamos!' }).first(), { after: stub ? 2500 : 6000 });
    ok('the casita opens with the lamp at hand', (await now()).stack.includes('room') && (await page.locator('.s-room__cell.is-asked').count()) === 1);
    await shot('room');
    await tap(page.locator('.s-room__cell.is-asked button').first(), { after: 900 });
    ok('the lamp is in', (await step()) === '1:4!');
    await s(x => x.ui.home());
    ok('back outside Naranja wakes up', await sceneOpen() && await play('lamp', { pick: [1], pics: ['ask', 5] }));

    // another island, and one that is closed
    await put(4, 0);
    await tap(page.locator('.h-story__btn'), { after: 900 });
    await shot('notebook-far');
    await tap(page.getByRole('button', { name: '¡Vamos!' }).first(), { after: 1200 });
    ok('"¡Vamos!" to another island is the map with that island marked', (await now()).stack.includes('map') && (await page.locator('.s-map__card.is-marked').count()) === 1);
    await shot('map');

    // find
    await put(2, 3, { island: 'coral', at: { x: -9.2, z: 5.4 } });
    await wait(stub ? 200 : 1500);
    await shot('find');
    for (let i = 0; i < 3; i++) {
      if (stub) await s((x, i) => x.world.fire('storyPick', { id: i }), i);
      else { const at = [[-9.2, 3.4], [2.6, 6.2], [10.4, -1.4]][i]; await s((x, a) => { void x.world.walkTo({ x: a[0], z: a[1] }); }, at); await waitFor((x, n) => { const st = x.store.get(); return x.selectors.campaignNow(st, x.app.game.env(), st.activeProfile).have >= n; }, i + 1, 40000); }
      await wait(200);
      if (i === 1) await shot('find-2');
    }
    ok('three shells found', (await step()) === '2:3!', await step());
    ok('and their scene', await sceneOpen() && await play('shells', {}));

    // catch
    await put(2, 5, { island: 'coral' });
    await s(x => x.ui.open('fishing', { spot: 'co_fish_pier' })); await wait(1500);
    await shot('fishing');
    const big = page.locator('.s-fish__btn');
    for (let k = 0; k < 160 && !(await now()).stack.includes('scene'); k++) {
      const ph = await page.evaluate(() => document.querySelector('.s-fish')?.getAttribute('data-state'));
      if (ph === 'ready' || ph === 'bite' || ph === 'reel') await big.tap({ force: true, timeout: 1500 }).catch(() => {});
      await wait(ph === 'reel' ? 90 : 120);
    }
    ok('the first bite is Azul, without a fish card', await sceneOpen() && (await page.locator('.s-fish__card').count()) === 0);
    ok('it is told', await play('azul', { pics: [0] }));

    // still
    await put(4, 3, { island: 'bosque' });
    await tap(page.locator('.h-story__btn'), { after: 900 });
    await tap(page.getByRole('button', { name: '¡Vamos!' }).first(), { after: 600 });
    if (stub) await s(x => x.dev.teleport(0, -13.6));
    await waitFor(x => x.ui.get().story?.still != null, null, 60000);
    await waitFor(x => (x.ui.get().story?.still ?? 0) > 0.15);
    ok('standing still fills the ring', (await s(x => x.ui.get().story?.still ?? 0)) > 0.15, String(await s(x => x.ui.get().story?.still)));
    await shot('still');
    ok('and Verde shows up', await sceneOpen() && await play('verde', { pick: [0, 0], pics: [0] }));

    // count and event: other screens do them, and the scene follows on the island
    await put(3, 1);
    await s(x => { x.actions.winGame('hide', 1); }); await closeMoments();
    ok('a round of Escondidas counts', await sceneOpen() && await play('hides', {}));
    await s(x => { const st = x.store.get(), lib = x.selectors.library(st, x.app.game.env(), st.activeProfile); x.actions.finishStory(lib.shelves.flatMap(q => q.stories).find(q => q.open).id, 1, 1); }); await closeMoments();
    ok('a story of the library counts', await sceneOpen() && await play('library', {}));
    ok('the story went on', (await step()) === '3:3', await step());
  }

  // ───────────── the end ─────────────
  if (part === 'all' || part === 'end') {
    await put(7, 1, { at: { x: 3.4, z: -13 } });
    await wait(stub ? 200 : 1500);
    await shot('follow');
    if (stub) { for (const left of [3, 2, 1, 0]) { await s((x, l) => x.world.fire('storyHop', { left: l }), left); await wait(200); if (left === 2) await shot('line'); } await s(x => x.world.fire('interact', { target: { kind: 'story', id: '7:1' } })); }
    else {
      for (const p of [[3.4, -19.4], [4.8, -8.6], [-4.6, 2.2], [3.6, 11.6]]) { const hop = page.evaluate(() => new Promise(r => { const off = window.__shimu.world.on('storyHop', () => { off(); r(true); }); setTimeout(() => r(false), 45000); })); await s((x, a) => { void x.world.walkTo({ x: a[0], z: a[1] }); }, p); ok('Bruma flits on', await hop); await wait(900); await shot(`follow-${p[1]}`); }
      ok('the drops lead to where she is', await s(x => x.ui.get().story.hop === 4));
      await s(x => { void x.world.walkTo({ x: -2.8, z: 20.4 }); }); await waitFor(x => { const p = x.world.playerPos(); return x.ui.get().near?.target?.kind === 'story' && Math.hypot(p.x + 2.8, p.z - 20.4) < 1.5; }, null, 60000); await shot('bruma-near'); await s(x => x.world.useNearest()); // (not while she flits past)
    }
    ok('Bruma waits to be spoken to', await sceneOpen());
    ok('she says yes', await play('bruma', { pick: [2], pics: [0, 'ask'] }));
    ok('she goes along', (await now()).along === 'bruma');
    await s(x => x.dev.teleport(3.3, -13)); await wait(stub ? 200 : 1500);
    await use({ kind: 'spot', id: 'lighthouse', service: 'none' });
    ok('the last scene', await sceneOpen());
    ok('the light is seen', await play('light', { pics: [0, 'ask', 'cue', 4, 6, 12, 'gift'] }));
    ok('"¡Caso resuelto!"', await page.waitForSelector('.m-card.is-big', { timeout: 9000 }).then(() => true, () => false));
    await wait(2800);
    ok('the card fits', (await fits('.m-card, .m-card .k-btn, .m-cast > *')).length === 0, String(await fits('.m-card, .m-card .k-btn, .m-cast > *')));
    await shot('fin');
    await tap(page.locator('.m-card .k-btn').last(), { after: 500 });
    await closeMoments();
    await wait(1200);
    ok('Bruma lives at the Faro, and one more chapter waits', (await now()).lit && (await now()).chapter === 8, (await now()).state);
    await shot('over');
    await use({ kind: 'story', id: 'bruma' }); // (by name: a friend may stand nearer)
    ok('Bruma has something to say today', await page.waitForSelector('.h-line', { timeout: 30000 }).then(() => true, () => false));
    await shot('bruma-line');
    await tap(page.locator('.h-story__btn'), { after: 900 });
    await shot('notebook-over');
  }

  // ───────────── a scene and its place, and fast fingers ─────────────
  if (part === 'all' || part === 'away') {
    if (part === 'away') { await s(x => x.actions.devGrant({ stars: 200 })); await wait(7000); }
    const go = async () => { await tap(page.locator('.h-story__btn'), { after: 900 }); await tap(page.locator('.s-story__go'), { after: 900 }); };
    const stays = async ms => { for (let i = 0; i < ms / 200; i++) { if ((await now()).stack.length) return false; await wait(200); } return true; };
    // Azul: fished up, left with "Luego"
    await put(2, 5, { island: 'coral' });
    await s(x => { x.dev.teleport(21, -1); x.ui.open('fishing', { spot: 'co_fish_pier' }); }); await wait(700);
    await s(x => { x.actions.storyReach('catch'); x.app.ui.replace('scene', {}); });
    ok('Azul speaks', await sceneOpen());
    await wait(500);
    await tap(page.getByRole('button', { name: 'Luego' }), { after: 300 });
    ok('left once, her scene waits', await stays(3500));
    // Rojo's homecoming waits on another island
    await put(0, 4, { island: 'coral', met: 1 });
    ok('the light of the Faro is not told on another island', await stays(3000));
    await shot('away');
    await go();
    ok('the notebook shows the island on the map', (await now()).stack.includes('map') && (await page.locator('.s-map__card.is-marked').count()) === 1);
    await shot('away-map');
    await put(0, 4, { met: 1, at: { x: 0, z: 8 } });
    if (!stub) {
      ok('nor far from the Faro', await stays(2500));
      await shot('away-far');
      await go();
      ok('"¡A ver qué pasa!" walks there and it begins', await sceneOpen() && (await s(x => { const p = x.world.playerPos(); return p.z < -10; })), JSON.stringify(await s(x => x.world.playerPos())));
    } else await go();
    // a finger on the bubble that never stops: the card of the chapter is still there to be seen
    const c = await page.locator('.s-scene .k-say__card').first().boundingBox().catch(() => null);
    let card = false;
    for (const t0 = Date.now(); Date.now() - t0 < 180000 && !card;) {
      card = (await page.locator('.m-card__title').count()) > 0;
      if (!card) await page.touchscreen.tap(c.x + c.width / 2, c.y + c.height / 2);
      await wait(120);
    }
    for (let k = 0; k < 4; k++) { await page.touchscreen.tap(c.x + c.width / 2, c.y + c.height / 2); await wait(120); }
    ok('the card of the chapter is still there', card && (await page.locator('.m-card__title').textContent()) === 'La noche gris');
    await wait(1600);
    await shot('fast-card');
    await closeMoments();
    // the same finger where an answer comes up: nothing is chosen until it rests
    await put(0, 0, { met: 1, at: { x: 1, z: -13 } });
    ok('the scene at the Faro, near it, begins by itself', await sceneOpen());
    // (tapped from inside the page, from the moment the answers come up: a slow machine would space real taps out)
    const beat = () => page.evaluate(() => document.querySelector('.s-scene')?.dataset.beat);
    await page.evaluate(() => {
      window.__fast = new Promise(done => {
        let n = 0, last = 0, gap = 0, from = null;
        const id = setInterval(() => {
          const b = document.querySelector('.s-scene .is-ask .k-say__choices button'), at = document.querySelector('.s-scene')?.dataset.beat;
          if (!b && !n) return;
          const t = performance.now();
          if (n) gap = Math.max(gap, t - last); else from = at;
          last = t;
          if (n && at !== from) { clearInterval(id); done({ n, gap, held: false }); return; }
          b.click();
          if (++n >= 12) { clearInterval(id); setTimeout(() => done({ n, gap, held: document.querySelector('.s-scene')?.dataset.beat === from }), 60); }
        }, 90);
      });
    });
    let fast = null;
    void page.evaluate(() => window.__fast).then(r => { fast = r; });
    for (const t0 = Date.now(); Date.now() - t0 < 120000 && !fast;) { if (!(await page.locator('.s-scene .is-ask .k-say__choices').count())) await page.locator('.s-scene .k-say__card').first().tap({ force: true, position: { x: 24, y: 40 } }).catch(() => {}); await wait(120); }
    ok('a finger that never rests answers nothing', !!fast?.held, JSON.stringify(fast));
    await shot('fast-ask');
    const was = await beat();
    await wait(800);
    await page.locator('.s-scene .is-ask .k-say__choices button').first().tap({ force: true });
    await wait(900);
    ok('one tap after a rest does', (await beat()) !== was);
    // following Bruma: "¡Vamos!" goes to where she is now
    if (!stub) {
      await put(7, 1, { at: { x: 3.4, z: -13 } });
      await s(x => { void x.world.walkTo({ x: 3.4, z: -19 }); });
      ok('Bruma flits on', await waitFor(x => x.ui.get().story.hop === 1, null, 60000));
      await waitFor(x => !x.ui.get().moving); await wait(600);
      await shot('hop-trail');
      await go();
      ok('"¡Vamos!" leads to where she is', await waitFor(x => x.ui.get().story.hop >= 2, null, 60000), JSON.stringify(await s(x => x.world.playerPos())));
    }
  }
  // ───────────── chapter 9: Nadie vive en la cueva ─────────────
  if (part === 'nadie') {
    const from = Number(process.env.FROM ?? 0), to = Number(process.env.TO ?? 9), at = n => from <= n && to > n;
    const LAG = 'numeros', CAVE = { x: 0, z: -18.2 };
    await s(x => { window.__sounds = []; const f = x.app.audio.sfx.bind(x.app.audio); x.app.audio.sfx = (n, o) => { window.__sounds.push(n); return f(n, o); }; });
    const heard = async (n, k = 1) => ok(`"${n}" is heard`, (await page.evaluate(q => window.__sounds.splice(0).filter(v => v === q).length, n)) >= k);
    /** Watches the scene go by: every [name on the tag, how much of her is seen]. */
    const watched = async fn => {
      await page.evaluate(() => { window.__ultra = []; window.__there = []; clearInterval(window.__eye); window.__eye = setInterval(() => { const f = document.querySelector('.s-scene .f-face--ultra'); if (f) { const v = `${document.querySelector('.s-scene .k-say__name')?.textContent}/${f.dataset.look}`; if (!window.__ultra.includes(v)) window.__ultra.push(v); } const t = window.__shimu.world.tale, u = t?.scene && t.who('ultra')?.s.look; if (u && !window.__there.includes(u)) window.__there.push(u); }, 40); });
      const done = await fn();
      return { done, ...(await page.evaluate(() => { clearInterval(window.__eye); return { seen: window.__ultra, there: window.__there.join() }; })) };
    };
    const book = async name => { await tap(page.locator('.h-story__btn'), { after: 900 }); if (name) { await shot(name); ok(`${name} fits`, !(await fits('.s-story__name, .r-bow__face, .s-story__go')).length || (await page.evaluate(() => innerHeight < 500))); } };
    const vamos = async (after = 700) => tap(page.locator('.s-story__go'), { after });
    /** "¡Vamos!" to another island: the map marks it, and its balloon flies there. */
    const fly = async (id, name) => {
      await book(); await vamos(1200);
      ok(`"¡Vamos!" is the map with ${id} marked`, (await now()).stack.includes('map') && (await page.locator('.s-map__card.is-marked').count()) === 1);
      if (name) await shot(name);
      await page.locator('.s-map__card.is-marked .k-btn').scrollIntoViewIfNeeded(); await wait(400);
      await tap(page.locator('.s-map__card.is-marked .k-btn').first(), { after: 500 });
      ok(`the balloon goes to ${id}`, await waitFor((x, i) => x.world.island?.() === i && x.ui.get().worldReady && x.ui.get().curtain === null && !x.ui.get().stack.length, id, 90000));
      await closeMoments(); await wait(stub ? 300 : 2500);
    };
    /** To the place of the step with "¡Vamos!", and what is there is used. */
    const go = async (target, near) => { await book(); await vamos(600); ok('"¡Vamos!" closes the notebook', !(await now()).stack.length); if (stub) { if (near) await s((x, p) => x.dev.teleport(p.x, p.z), near); } else await waitFor(x => !x.ui.get().moving, null, 60000); if (target) await use(target); };
    const wear = on => s((x, on) => { const save = structuredClone(x.store.get()), p = save.profiles[save.activeProfile]; if (on) { p.inventory.o_camp_specs = 1; p.outfit.face = 'o_camp_specs'; } else delete p.outfit.face; x.store.replace(save); }, on);

    if (at(0)) {
      await put(8, 0, { on: 0 });
      ok('without its stars the ninth waits for its island', (await now()).state === 'island', JSON.stringify(await now()));
      ok('and nothing tells of an eighth', !(await now()).hidden);
      await book('sealed'); await s(x => x.ui.home());
    }
    await s(x => x.actions.devGrant({ stars: 200 })); await wait(stub ? 2500 : 7000); await closeMoments();
    if (at(0)) {
      await s(x => { const save = structuredClone(x.store.get()), p = save.profiles[save.activeProfile]; p.stats.questsDone = (p.stats['camp:from'] ?? 0) + 2; x.store.replace(save); }); await wait(400);
      ok('with them it can begin', (await now()).state === 'ready');
      await book('ready'); await vamos();
      ok('Lumi reads the message', await sceneOpen() && await play('opening9', { pics: [1] }));
      ok('Cuarzo is first', (await step()) === '8:0');
      await wait(500); await shot('hud-9');
      await fly(LAG, 'map-9');
      await go({ kind: 'npc', id: 'cuarzo' });
      ok('Cuarzo tells it', await sceneOpen() && await play('cuarzo', { pick: [1], pics: [0, 'ask'] }));
    }
    if (at(1)) {
      if (from === 1) await put(8, 1, { island: LAG });
      await go(null, CAVE);
      ok('in the cave the scene begins by itself', await sceneOpen());
      const r = await watched(() => play('cave', { pick: [1], pics: ['cue', 3, 5, 6, 'ask', 'clue'] }));
      ok('it is told', r.done); ok('nobody is seen, under the name she has then', r.seen.join() === '¿…?/unseen,Nadie/unseen', r.seen.join());
      if (!stub) ok('nor in the world: only her light', r.there === 'none', r.there);
      await heard('glint', 2);
      ok('Doctora Luna is next', (await step()) === '8:2');
    }
    if (at(2)) {
      if (from === 2) await put(8, 2, { island: LAG });
      await fly('shimu');
      await go({ kind: 'npc', id: 'luna' });
      ok('she explains it and gives the glasses', await sceneOpen() && await play('luna', { pick: [0, 1], pics: ['ask', 'clue', 'gift'] }));
    }
    if (at(3)) {
      if (from === 3) await put(8, 3);
      await book('glasses-step'); await vamos(1800);
      ok('the wardrobe opens with the glasses at hand', (await now()).stack.includes('wardrobe') && (await page.locator('.s-wr__cell.is-asked').count()) === 1);
      await shot('wardrobe-9');
      await tap(page.locator('.s-wr__cell.is-asked button').first(), { after: 900 });
      ok('on, and Lumi speaks', await sceneOpen() && await play('glasses', { pics: ['ask'] }));
    }
    if (at(4)) {
      if (from === 4) { await wear(true); await put(8, 4); }
      await fly(LAG);
      await go({ kind: 'spot', id: 'la_chimes', service: 'chimes' });
      ok('the crystals open', await waitFor(x => x.ui.get().stack.some(e => e.id === 'chimes')));
      await wait(700);
      await s(x => { const st = x.store.get(); x.actions.finishSong({ song: x.selectors.chimes(st, x.app.game.env(), st.activeProfile).songs[0].id, misses: 0 }); }); await wait(1500);
      ok('the scene waits for the crystals to close', !(await now()).stack.includes('scene') && (await step()) === '8:4!', await step());
      await s(x => x.ui.home()); await closeMoments();
      ok('then it begins', await sceneOpen());
      await page.evaluate(() => { window.__sounds.length = 0; });
      const r = await watched(() => play('song', { pics: ['cue', 2, 4, 'ask', 'clue'] }));
      ok('it is told', r.done); ok('there she is, whole', r.seen.join() === 'Nadie/whole', r.seen.join());
      if (!stub) ok('and in the world', r.there === 'whole', r.there);
      await heard('seen');
    }
    if (at(5)) {
      if (from === 5) { await wear(true); await put(8, 5, { island: LAG }); }
      await go({ kind: 'spot', id: 'la_lane', service: 'bowling' });
      ok('the alley opens', await waitFor(x => x.ui.get().stack.some(e => e.id === 'bowling')));
      await wait(700);
      ok('a lost game', await s(x => { const r = x.actions.finishBowling({ level: 1, right: 0, pins: 2 }); return r.ok && !r.value.won; })); await wait(1500);
      ok('counts, and its scene waits too', !(await now()).stack.includes('scene') && (await step()) === '8:5!', await step());
      await s(x => x.ui.home()); await closeMoments();
      // the glasses come off on the way: she is an outline
      if (process.env.OFF) await wear(false);
      ok('then it begins', await sceneOpen());
      const r = await watched(() => play('bowling', { pick: [1, 2], pics: [0, 'ask', 8] }));
      const k = process.env.OFF ? 'lines' : 'whole';
      ok('it is told', r.done); ok(`she gets her name (${k})`, r.seen.join() === `Nadie/${k},Ultravioleta/${k}`, r.seen.join());
    }
    if (at(6)) {
      if (from === 6) { await wear(!process.env.OFF); await put(8, 6, { island: LAG }); }
      ok('she goes along', (await now()).along === 'ultra');
      await wait(400); await shot('along-9');
      await fly('shimu');
      await go(null, { x: 3.3, z: -13 });
      if (!(await now()).stack.includes('scene')) await use({ kind: 'spot', id: 'lighthouse', service: 'none' });
      ok('at the Faro', await sceneOpen());
      await page.evaluate(() => { window.__sounds.length = 0; });
      ok('the light of the eighth', await play('eight', { pick: [0, 1], pics: [0, 2, 'cue', 'ask', 14] }));
      await heard('bloom');
      ok('the card', await page.waitForSelector('.m-card', { timeout: 9000 }).then(() => true, () => false));
      await wait(2800);
      ok('it fits', !(await fits('.m-card, .m-card .k-btn')).length && /Ultravioleta/.test(await page.locator('.m-card').textContent()));
      await shot('card-9');
      await tap(page.locator('.m-card .k-btn').last(), { after: 500 }); await closeMoments(); await wait(700);
    }
    if (to > 7) {
      if (from === 7) { await wear(true); await put(9, 0, { on: 0 }); }
      ok('the story is over, all eight at home', (await now()).state === 'over' && (await now()).hidden);
      await shot('hud-after');
      await book('notebook-eight');
      ok('all eight', /Los ocho/.test(await page.locator('.s-story__color').textContent()));
      await tap(page.locator('.r-bow__face[data-hidden]'), { after: 600 });
      ok('her face says her name in English', /ultraviolet/.test(await page.locator('.s-story__name').textContent()));
      const wide = await page.evaluate(() => { const b = document.querySelector('.s-story__book').getBoundingClientRect(); return [...document.querySelectorAll('.s-story__name, .s-story__name > *, .r-bow, .s-story__page')].filter(e => { const r = e.getBoundingClientRect(); return r.right > b.right || r.left < b.left; }).map(e => String(e.className || e.tagName)); });
      ok('her name stays on the page', !wide.length, wide.join());
      await shot('notebook-name');
      await page.locator('.s-story__old').first().scrollIntoViewIfNeeded(); await tap(page.locator('.s-story__old').first(), { after: 500 });
      ok('her stamp', (await page.locator('.s-story__old .f-face--ultra').count()) === 1);
      await shot('notebook-stamp');
      await s(x => x.ui.home()); await wait(400);
      // the lines of the days after: Bruma's, then hers
      for (const [day, who] of [[0, 'bruma'], [1, 'ultra']]) {
        await s((x, d) => { const save = structuredClone(x.store.get()), p = save.profiles[save.activeProfile]; p.stats['camp:day'] = Math.round((Date.parse(`${x.app.game.env().day}T00:00:00Z`) - Date.UTC(2000, 0, 1)) / 864e5) - d; x.store.replace(save); }, day);
        await use({ kind: 'story', id: 'bruma' });
        ok(`${who} speaks at the Faro`, await page.waitForSelector(`.h-line .f-face--${who}`, { timeout: 30000 }).then(() => true, () => false));
        await wait(500); await shot(`line-${who}`);
      }
      await wear(false); await wait(400);
      ok('without the glasses she is an outline', (await page.locator('.h-line .f-face--ultra').getAttribute('data-look')) === 'lines');
      await shot('line-off');
      await book('notebook-off');
      ok('in the notebook too', (await page.locator('.r-bow .f-face--ultra').getAttribute('data-look')) === 'lines');
      await s(x => x.ui.home()); await s(x => x.ui.open('quests', {})); await wait(700);
      await page.getByRole('tab', { name: /Aventuras/ }).tap(); await wait(500); await shot('mi-dia-9'); await s(x => x.ui.home());
    }
  }

  odd = [...new Set(odd)];
  ok('nothing of a scene ever leaves the screen', !odd.length, odd.join(', '));
  if (fails.length) throw new Error(`${fails.length} checks failed: ${fails.join(' | ')}`);
}
