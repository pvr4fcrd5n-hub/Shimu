// Escondidas with real taps: a whole game, and another one left half-way.
//   node tools/play.mjs --port <p> [--stub] --scenario tools/scenarios/hide.mjs --out <dir> [--preset phone|tablet|phone-land]
// New game → walk to Miss Robin's base → the HUD offers "Jugar" → her card → "¡A contar!" → the numbers
// (each said in English, a tap brings the next) → the friends are at their hiding places and nothing else
// on the island can be used → hints (one tap says it, two make the place sparkle) → walk to each friend and
// press "¡Te encontré!" (the second one: a tap on the friend) → the line behind the player → the party, the place words, the prize → "Otra vez"
// → one friend found → "Terminar" → everybody is back exactly where they were and no prize was paid.
// LEVEL=10 plays that level. The stub world has no island: there the robot tells the screen who was found.
export default async function ({ page, shot, tap, s, wait, log }) {
  const fails = [];
  const ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) fails.push(name); };
  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 120000 });
  await s(x => x.dev.newGame({ profiles: 1, names: ['Luna'] }));
  await wait(900);
  const stub = await page.evaluate(() => new URLSearchParams(location.search).has('stub'));
  const level = Math.max(1, Math.min(10, Number(process.env.LEVEL) || 1));
  if (level > 1) await s((x, best) => { const st = structuredClone(x.store.get()); st.profiles[st.activeProfile].stats['game:hide'] = best; x.store.replace(st); }, level - 1);
  // what the game says aloud (the robot's browser has no sound)
  await s(x => { window.__said = []; const say = x.app.audio.say.bind(x.app.audio); x.app.audio.say = (t, l, o) => { window.__said.push(`${l}:${t}`); return say(t, l, o); }; });
  const said = () => page.evaluate(() => window.__said.splice(0));

  const info = () => s(x => {
    const st = x.store.get(), pid = st.activeProfile, p = st.profiles[pid], h = x.selectors.hide(st, x.app.game.env(), pid);
    return { best: h.game.best, paid: h.game.paidToday, wins: h.wins, pearls: p.wallet.pearls, xp: p.xp + p.level * 100000, stars: p.wallet.stars, boxes: p.boxes.length, stack: x.ui.get().stack.map(e => e.id), friends: JSON.stringify(p.friends) };
  });
  const view = () => page.evaluate(() => { const d = document.querySelector('.s-hide')?.dataset; return d ? { phase: d.phase, level: +d.level, found: +d.found, of: +d.of } : null; });
  const where = () => (stub ? Promise.resolve([]) : s(x => x.world.debug.friends().map(f => ({ id: f.id, x: +f.x.toFixed(2), z: +f.z.toFixed(2) }))));
  /** Everything that can be tapped is on the screen, at least 52 px, and not covered by its neighbours. */
  const layout = async name => {
    const bad = await page.evaluate(() => {
      const out = [], vis = [...document.querySelectorAll('.s-hide button')].filter(b => !b.classList.contains('s-hide__eyes') && b.getBoundingClientRect().width > 0);
      const card = document.querySelector('.s-hide__card');
      for (const b of vis) {
        const r = b.getBoundingClientRect(), n = b.getAttribute('aria-label') || b.textContent;
        if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) out.push(`${n} is cut`);
        if (Math.min(r.width, r.height) < 51.5) out.push(`${n} is ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
      for (const [i, a] of vis.entries()) for (const b of vis.slice(i + 1)) {
        const p = a.getBoundingClientRect(), q = b.getBoundingClientRect();
        if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1) out.push(`${a.textContent} over ${b.textContent}`);
      }
      if (card && card.scrollHeight > card.clientHeight + 1) out.push(`the card scrolls (${card.scrollHeight} > ${card.clientHeight})`);
      for (const e of document.querySelectorAll('.s-hide *')) {
        if ([...e.childNodes].some(c => c.nodeType === 3 && c.data.trim()) && !e.closest('[aria-hidden="true"]') && parseFloat(getComputedStyle(e).fontSize) < 16.9) out.push(`small text "${e.textContent.slice(0, 20)}"`);
      }
      return out;
    });
    ok(`layout: ${name}`, bad.length === 0, bad.join(' · '));
  };
  const count = async () => {
    await page.waitForSelector('.s-hide__digit', { timeout: 5000 });
    ok('counting starts at one', (await page.locator('.s-hide__word').textContent()) === 'one');
    let n = 1, taps = 0;
    for (let i = 0; i < 20 && n < 10; i++) {
      const was = n;
      // a real touch in the middle of the curtain
      await page.touchscreen.tap(page.viewportSize().width / 2, page.viewportSize().height * 0.8);
      await wait(90);
      n = Number(await page.evaluate(() => document.querySelector('.s-hide__digit')?.textContent ?? 10));
      if (n > was) taps++;
      if (was < 7 && n >= 7) { await wait(450); await shot('count'); }
    }
    ok('a tap brings the next number', taps >= 6, String(taps));
    await page.waitForSelector('.s-hide__call', { timeout: 6000 });
    await wait(500);
    await shot('ready-or-not');
    const words = (await said()).filter(t => t.startsWith('en:')).map(t => t.slice(3));
    ok('one … ten and "Ready or not" are said in English', words.join(' ') === 'one two three four five six seven eight nine ten Ready or not, here I come!', words.join(' '));
    await page.waitForFunction(() => document.querySelector('.s-hide')?.dataset.phase === 'seek', null, { timeout: 8000 });
    await wait(900);
  };
  const faces = () => page.evaluate(() => [...document.querySelectorAll('.s-hide__face')].map(f => ({ id: f.dataset.friend, found: f.classList.contains('is-found') })));
  const findOne = async (id, name, byHand = false) => {
    if (stub) { await s((x, f) => x.world.fire('interact', { target: { kind: 'hider', id: f } }), id); await wait(300); return true; }
    let got = false;
    for (let t = 0; t < 3 && !got; t++) { got = await s((x, f) => x.dev.hide.walkTo(f), id); await wait(150); }
    const button = page.getByRole('button', { name: '¡Te encontré!' });
    const offered = await button.isVisible({ timeout: 3000 }).catch(() => false);
    if (name) await shot(name);
    if (!offered) { log(`  no button near ${id}`); return false; }
    if (byHand) {
      // a finger on the friend instead of the button
      const at = await s((x, f) => {
        const w = x.world, cam = w.debug.stage().camera, h = w.debug.hidden().find(q => q.id === f), a = w.friends.find(q => q.id === f).actor;
        cam.updateMatrixWorld();
        const v = a.critter.root.getWorldPosition(cam.position.clone()); v.y += 0.45; v.project(cam);
        return h && { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight };
      }, id);
      await page.touchscreen.tap(at.x, at.y);
      await wait(700);
      return true;
    }
    await tap('¡Te encontré!', { after: 350 });
    return true;
  };

  // ── to the base ──
  const home = await where();
  const before = await info();
  if (!stub) { await s(x => x.dev.teleport(20, 2)); await wait(1500); } else await s(x => x.ui.set({ near: { target: { kind: 'spot', id: 'sh_hide', service: 'hide' }, label: 'Escondidas' } }));
  const offered = await page.getByRole('button', { name: 'Jugar' }).first().isVisible({ timeout: 6000 }).catch(() => false);
  ok('the HUD offers "Jugar" at the base', offered);
  await shot('base');
  if (offered) await tap('Jugar', { after: 900 }); else await s(x => x.ui.open('hide', {}));
  ok('Miss Robin invites', (await view())?.phase === 'invite');
  await layout('her card');
  await shot('invite');

  // ── counting ──
  await tap('¡A contar!', { after: 100 });
  await count();
  const g = await view();
  const want = await s((x, l) => x.config.hide.friends[l - 1], level);
  ok(`level ${level}: ${want} friends hide`, g.level === level && g.of === want && (await faces()).length === want, JSON.stringify(g));
  await layout('seeking');
  await shot('seek');
  const ids = (await faces()).map(f => f.id);
  if (!stub) {
    const now = await where(), hid = await s(x => x.dev.hide.hidden());
    ok('they are at their hiding places, not at home', ids.every(id => hid.some(h => h.id === id)) && ids.every(id => { const a = home.find(f => f.id === id), b = now.find(f => f.id === id); return Math.hypot(a.x - b.x, a.z - b.z) > 1; }));
    // nothing else reacts: stand in front of the Tiendita, and next to somebody who did not hide
    await s(x => x.dev.teleport(13.4, 7.9)); await wait(700);
    const near = await s(x => x.ui.get().near?.target ?? null);
    ok('shops do not react', !near || near.kind === 'hider', JSON.stringify(near));
  }

  // ── hints ──
  await said();
  const face = id => page.locator(`.s-hide__face[data-friend="${id}"]`);
  await tap(face(ids[0]), { after: 500 });
  const en = await page.locator('.s-hide__hint b').textContent(), es = await page.locator('.s-hide__hint span').first().textContent();
  ok('a portrait says its hint in English, with the Spanish under it', /^Look .+\.$/.test(en) && /^Mira .+\.$/.test(es) && (await said()).join() === `en:${en}`, `${en} / ${es}`);
  await layout('a hint');
  await shot('hint');
  await tap('Escuchar otra vez', { after: 250 });
  ok('the speaker says it again', (await said()).join() === `en:${en}`);
  await tap(face(ids[0]), { after: 700 });
  if (!stub) { await shot('sparkle'); }

  // ── find them all ──
  for (const [i, id] of ids.entries()) {
    ok(`found ${id}${i === 1 ? ' (a tap on the friend)' : ''}`, await findOne(id, i === 0 ? 'near' : i === ids.length - 1 ? 'last' : null, i === 1) && (await view()).found === i + 1, JSON.stringify(await view()));
    if (i === 0) { await shot('jump'); await wait(700); await shot('found'); await layout('somebody found'); }
    if (i === ids.length - 2 && !stub) {
      // a walk with the line behind
      const at = await s(x => x.world.playerPos());
      await wait(1300);
      await s((x, p) => { void x.world.walkTo({ x: p.x, z: p.z }); }, { x: at.x > 0 ? 3 : -3, z: 8.2 });
      await wait(2600);
      await shot('line');
    }
  }
  const won = await info();
  ok('the prize is paid at once', won.best === level && won.paid && won.wins === 1 && won.pearls > before.pearls && won.stars === before.stars, JSON.stringify(won));
  ok('no change to friendship', won.friends === before.friends);
  await page.waitForSelector('.s-hide__end', { timeout: 9000 });
  await wait(1900);
  await layout('the end');
  await shot('end');
  ok('the place words of the game', (await page.locator('.s-hide__chip').count()) >= Math.min(3, want));
  await said();
  await tap(page.locator('.s-hide__chip').first(), { after: 250 });
  ok('a word is said', (await said())[0]?.startsWith('en:'));

  // ── again, and leave half-way ──
  await tap('Otra vez', { after: 100 });
  await count();
  const two = await view();
  ok('"Otra vez" plays the level that opened', two.level === Math.min(10, level + 1) && two.found === 0, JSON.stringify(two));
  const first = (await faces())[0].id;
  ok('one friend found', await findOne(first) && (await view()).found === 1);
  await wait(900);
  await tap('Terminar', { after: 600 });
  await shot('leave');
  await tap(page.locator('.k-confirm').getByRole('button', { name: 'Terminar' }), { after: 900 });
  const after = await info();
  ok('the game is over without a prize', after.stack.length === 0 && after.wins === 1 && after.pearls === won.pearls && after.xp === won.xp && after.best === won.best, JSON.stringify(after));
  if (!stub) {
    const back = await where();
    const away = home.filter(h => h.id !== 'mimi' && !back.some(b => b.id === h.id && Math.hypot(b.x - h.x, b.z - h.z) < 0.05)).map(h => h.id);
    // Mimi strolls about the plaza by herself: she must be there, not on one exact spot
    const m = back.find(b => b.id === 'mimi');
    if (Math.hypot(m.x + 2.6, m.z - 1.2) > 3) away.push('mimi');
    ok('everybody is back at their place', away.length === 0, away.join(' '));
    await s(x => x.dev.teleport(13.4, 7.9)); await wait(900);
    ok('shops react again', (await s(x => x.ui.get().near?.target.id)) === 'tiendita', JSON.stringify(await s(x => x.ui.get().near)));
    ok('the HUD is back', await page.getByRole('button', { name: 'Mi día' }).isVisible());
    await shot('after');
  }
  if (fails.length) throw new Error(`${fails.length} failed: ${fails.join(' · ')}`);
}
