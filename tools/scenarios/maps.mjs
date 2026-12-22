// Mapas del tesoro with real taps: a whole map with a wrong hole in it, and another one left half-way.
//   node tools/play.mjs --port <p> --scenario tools/scenarios/maps.mjs --out <dir> [--preset phone|tablet|phone-land]
// New game → walk to Capitán Brisa's table → the HUD offers "Ver mapas" → his card → "¡Abrir el mapa!" →
// the map and its clue → "¡A buscar!" → nothing else on the island can be used → a wrong hole (three taps:
// something silly, and Cold, Warm or Hot) → the little scroll shows the map again → the flag and the counted
// steps, on the maps that have them → the right hole → the chest → the end card, the treasure is ours and
// the prize is paid → "Otro mapa" → "Terminar" → no prize, and the shops react again.
// LEVEL=9 plays that map; WRONG=5 digs five wrong holes first (the simpler clue, then the stars). LEVEL=10 also
// completes the set of treasures: its card waits until the hunt is closed.
export default async function ({ page, shot, tap, s, wait, log }) {
  const fails = [];
  const ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) fails.push(name); };
  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 120000 });
  await s(x => x.dev.newGame({ profiles: 1, names: ['Luna'] }));
  await wait(900);
  const level = Math.max(1, Math.min(10, Number(process.env.LEVEL) || 1)), wrongs = Math.max(1, Number(process.env.WRONG) || 1);
  if (level > 1) await s((x, best) => { const st = structuredClone(x.store.get()); const p = st.profiles[st.activeProfile]; p.stats['game:maps'] = best; for (const t of x.config.maps.treasures.slice(0, best)) p.inventory[t] = 1; x.store.replace(st); }, level - 1);
  // what the game says aloud (the robot's browser has no sound)
  await s(x => { window.__said = []; const say = x.app.audio.say.bind(x.app.audio); x.app.audio.say = (t, l, o) => { window.__said.push(`${l}:${t}`); return say(t, l, o); }; });
  const said = () => page.evaluate(() => window.__said.splice(0));

  const info = () => s(x => {
    const st = x.store.get(), pid = st.activeProfile, p = st.profiles[pid], m = x.selectors.maps(st, x.app.game.env(), pid);
    return { best: m.game.best, paid: m.game.paidToday, wins: m.wins, pearls: p.wallet.pearls, xp: p.xp + p.level * 100000, stars: p.wallet.stars, stack: x.ui.get().stack.map(e => e.id), treasures: x.config.maps.treasures.filter(id => p.inventory[id]) };
  });
  const view = () => page.evaluate(() => { const d = document.querySelector('.s-maps')?.dataset; return d ? { ...d } : null; });
  const phase = p => page.waitForFunction(q => document.querySelector('.s-maps')?.dataset.phase === q, p, { timeout: 40000 });
  /** What the hunt adds to draw, here and now: with it and without it. */
  const extra = async what => {
    await wait(1500); // (the camera is still)
    const n = await s(async x => {
      const g = x.world.hunt.group, up = g.parent, two = () => new Promise(r => { let n = 0; const f = () => (++n > 3 ? r() : requestAnimationFrame(f)); f(); });
      const on = x.world.stats().drawCalls; up.remove(g); await two(); const off = x.world.stats().drawCalls; up.add(g); await two();
      return on - off;
    });
    ok(`at most 12 more things to draw: ${what}`, n <= 12, String(n));
  };
  /** Everything that can be tapped is on the screen, at least 52 px, and not covered by its neighbours. */
  const layout = async name => {
    // (a card that is still coming up is not where it will be)
    await page.waitForFunction(() => { const e = document.querySelector('.s-maps__card, .s-maps__clue'); if (!e) return true; const t = e.getBoundingClientRect().top, was = window.__top; window.__top = t; return was === t; }, null, { polling: 250, timeout: 6000 }).catch(() => {});
    const bad = await page.evaluate(() => {
      const out = [], vis = [...document.querySelectorAll('.s-maps button')].filter(b => b.getBoundingClientRect().width > 0), card = document.querySelector('.s-maps__card');
      const text = b => (b.getAttribute('aria-label') || b.textContent).slice(0, 30);
      for (const b of vis) {
        const r = b.getBoundingClientRect();
        if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) out.push(`${text(b)} is cut`);
        if (Math.min(r.width, r.height) < 51.5) out.push(`${text(b)} is ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
      for (const [i, a] of vis.entries()) for (const b of vis.slice(i + 1)) {
        const p = a.getBoundingClientRect(), q = b.getBoundingClientRect();
        if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 4 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 4) out.push(`${text(a)} over ${text(b)}`);
      }
      const clue = document.querySelector('.s-maps__clue')?.getBoundingClientRect(), sheet = document.querySelector('.s-maps__sheet')?.getBoundingClientRect();
      if (clue && sheet && (clue.bottom > innerHeight || sheet.top < 0 || sheet.left < 0 || (clue.top < sheet.bottom - 6 && clue.left < sheet.right - 6))) out.push('the map and its clue do not fit');
      if (card && card.scrollHeight > card.clientHeight + 1) out.push(`the card scrolls (${card.scrollHeight} > ${card.clientHeight})`);
      for (const e of document.querySelectorAll('.s-maps *')) if ([...e.childNodes].some(c => c.nodeType === 3 && c.data.trim()) && !e.closest('[aria-hidden="true"]') && parseFloat(getComputedStyle(e).fontSize) < 16.9) out.push(`small text "${e.textContent.slice(0, 20)}"`);
      return out;
    });
    ok(`layout: ${name}`, bad.length === 0, bad.join(' · '));
  };
  const walk = async (x, z) => { let got = false; for (let i = 0; i < 4 && !got; i++) { got = await s((w, p) => w.dev.maps.walkTo(p.x, p.z), { x, z }); await wait(120); } return got; };
  const where = () => s(x => x.world.playerPos());
  /** Three taps on the shovel. */
  const dig = async name => {
    // (a slow robot: the last silly thing may still be going to sleep)
    await page.getByRole('button', { name: 'Cavar' }).waitFor({ timeout: 60000 });
    for (let i = 0; i < 3; i++) { await tap('Cavar', { after: 430 }); if (i === 1 && name) await shot(name); }
  };

  // ── his table, his card ──
  await s(x => x.dev.teleport(18.3, 5.2)); await wait(1500);
  const offered = await page.getByRole('button', { name: 'Ver mapas' }).first().isVisible({ timeout: 6000 }).catch(() => false);
  ok('the HUD offers "Ver mapas" at the table', offered);
  await shot('table');
  const before = await info();
  if (offered) await tap('Ver mapas', { after: 1300 }); else await s(x => x.ui.open('maps', {}));
  await layout('his card');
  await shot('card');
  ok('ten maps on the string', (await page.locator('.s-maps__peg').count()) === 10 && (await page.locator('.s-maps__peg.is-done').count()) === level - 1);
  ok('the captain says hello', (await said()).some(t => t.startsWith('es:')));

  // ── the map ──
  await tap('¡Abrir el mapa!', { after: 330 });
  await shot('unroll');
  await wait(1500);
  let v = await view();
  ok(`map ${level} is open`, v.phase === 'map' && +v.level === level, JSON.stringify(v));
  await layout('the map');
  await shot('map');
  ok('the clue is said', (await said()).length === 1);
  if (level === 8) { await tap(page.locator('.s-maps__en'), { after: 250 }); ok('a tap shows it in Spanish', (await page.locator('.s-maps__en span').textContent()).startsWith('Ve al banderín')); await shot('map-spanish'); }
  // a tap on the lighthouse says its name
  const box = await page.locator('.s-maps__paper canvas').boundingBox();
  await page.touchscreen.tap(box.x + box.width * 0.5, box.y + box.height * 0.13); await wait(300);
  ok('a tap on a drawing says its name', (await said()).join() === 'en:the lighthouse');
  await shot('map-name');
  await tap('¡A buscar!', { after: 100 });
  await phase('hunt'); await wait(900);
  await layout('the hunt');
  await shot('hunt');
  const h = await s(x => x.dev.maps.hunt());
  await extra('the hunt');

  // nothing else reacts: in front of the Tiendita
  await s(x => x.dev.teleport(13.4, 7.9)); await wait(700);
  ok('shops wait', !(await s(x => x.ui.get().near)), JSON.stringify(await s(x => x.ui.get().near)));

  // ── wrong holes ──
  const holes = await s((x, h) => {
    const isl = x.world.debug.island(), out = [];
    for (let r = 0; r < 400 && out.length < 5; r++) {
      const px = ((r * 7) % 41) - 20, pz = ((r * 13) % 33) - 14, d = Math.hypot(px - h.at.x, pz - h.at.z);
      if (d > 5 && d < 30 && isl.nav.free(px, pz) && [[0.86, 0], [-0.86, 0], [0, 0.86], [0, -0.86]].every(([a, b]) => isl.canDig(px + a, pz + b)) && !out.some(o => Math.hypot(o[0] - px, o[1] - pz) < 4)) out.push([px, pz]);
    }
    return out;
  }, h);
  for (let n = 0; n < wrongs; n++) {
    await s((x, p) => x.dev.teleport(p[0], p[1]), holes[n % holes.length]); await wait(700);
    await dig(n ? null : 'digging');
    await page.waitForFunction(k => +document.querySelector('.s-maps').dataset.wrong === k, n + 1, { timeout: 20000 });
    if (n === 0) {
      ok('a word tells how near', /^(Cold|Warm|Hot)$/.test(await page.locator('.s-maps__heat b').textContent({ timeout: 2000 }).catch(() => '')));
      await wait(250); await shot('wrong'); await wait(200); await shot('silly');
    }
    await wait(3300);
    if (n + 1 === 3) { ok('after three, the clue is simpler', await page.locator('.s-maps__bubble').isVisible().catch(() => false)); await shot('simpler'); await tap('Ver el mapa', { after: 1200 }); await layout('the map with help'); await shot('map-help'); await tap('Seguir buscando', { after: 1100 }); }
    if (n + 1 === 5) { await wait(700); await shot('stars'); }
  }
  ok('something silly has a name in both languages', (await said()).filter(t => t.startsWith('es:') || t.startsWith('en:')).length >= 2);
  // the scroll shows the map again
  if (wrongs < 3) { await tap('Ver el mapa', { after: 1100 }); ok('the scroll opens the map again', (await view()).phase === 'map'); await shot('map-again'); await tap('Seguir buscando', { after: 1100 }); }

  // ── to the treasure ──
  if (h.flag) {
    await s((x, p) => x.dev.teleport(p.x, p.z), { x: h.flag.x + 1.6, z: h.flag.z + 0.6 }); await wait(900);
    await shot('flag');
    await said();
    await walk(h.flag.x, h.flag.z); await wait(500);
    ok('the flag starts the count', (await view()).steps === '' && (await said()).some(t => t.includes('Aquí empieza')), JSON.stringify(await view()));
    await shot('start');
    const dx = h.at.x - h.flag.x, dz = h.at.z - h.flag.z;
    await walk(h.flag.x, h.at.z); if (dx) await shot('steps');
    await walk(h.at.x, h.at.z); await wait(500);
    const legs = [dz ? `${dz < 0 ? 'Norte' : 'Sur'} ${Math.abs(dz)}` : '', dx ? `${dx > 0 ? 'Este' : 'Oeste'} ${Math.abs(dx)}` : ''].filter(Boolean).join(' · ');
    ok('the steps are counted', (await view()).steps === legs, `${(await view()).steps} = ${legs}`);
    await extra('the counted steps');
    await shot('counted');
  } else {
    await s((x, p) => x.dev.teleport(p.x, p.z), { x: h.at.x + 2.2, z: h.at.z + 0.8 }); await wait(900);
    await shot('near');
    await walk(h.at.x, h.at.z); await wait(500);
  }
  await dig('right-hole');
  await phase('chest');
  for (const [ms, name] of [[500, 'chest-glow'], [650, 'chest-hop'], [700, 'chest-land'], [500, 'chest-open'], [700, 'chest-rise'], [600, 'chest-treasure']]) { await wait(ms); await shot(name); }
  const won = await info(), covered = async () => (await page.locator('.m-host').count()) > 0;
  ok('no celebration card over the chest', !(await covered()));
  ok('the prize is paid at once', won.best === level && won.paid && won.wins === 1 && won.pearls > before.pearls && won.stars === before.stars, JSON.stringify(won));
  ok('the treasure is ours', won.treasures.length === level && won.treasures.at(-1) === await s((x, l) => x.config.maps.treasures[l - 1], level), won.treasures.join());
  await page.waitForSelector('.s-maps__end', { timeout: 60000 });
  await wait(1900);
  await layout('the end');
  ok('nor over the end card', !(await covered()));
  await shot('end');
  await said();
  await tap(page.locator('.s-maps__chip'), { after: 250 });
  ok('its English word is said', (await said())[0]?.startsWith('en:'));

  // ── another one, left half-way ──
  await tap('Otro mapa', { after: 1500 });
  v = await view();
  ok('"Otro mapa" opens the next one', v.phase === 'map' && (level === 10 ? +v.level >= 6 : +v.level === level + 1), JSON.stringify(v));
  await tap('¡A buscar!', { after: 900 });
  await tap('Terminar', { after: 600 });
  await shot('leave');
  await tap(page.locator('.k-confirm').getByRole('button', { name: 'Terminar' }), { after: 900 });
  // what the prize brought (the whole set, with the tenth; a new level) is celebrated now
  const cards = [];
  await wait(600);
  while (await covered()) { cards.push(await page.locator('.m-card__title').textContent()); await shot('celebration'); await tap(page.locator('.m-card__ok'), { after: 900 }); }
  if (level === 10) ok('the whole set is celebrated after the hunt', cards.includes('Tesoros del Capitán') || cards.some(c => /completa/i.test(c)), cards.join(' · '));
  const after = await info();
  ok('the hunt is over without a prize', after.stack.length === 0 && after.wins === 1 && after.pearls === won.pearls && after.best === won.best && !(await s(x => x.dev.maps.hunt())), JSON.stringify(after));
  await s(x => x.dev.teleport(13.4, 7.9)); await wait(900);
  ok('shops react again', (await s(x => x.ui.get().near?.target.id)) === 'tiendita', JSON.stringify(await s(x => x.ui.get().near)));
  ok('the HUD is back', await page.getByRole('button', { name: 'Mi día' }).isVisible());
  await s(x => x.dev.teleport(18.3, 5.2)); await wait(700);
  await tap('Ver mapas', { after: 1300 });
  ok('the solved map hangs open', (await page.locator('.s-maps__peg.is-done').count()) === level);
  await shot('card-after');
  if (fails.length) throw new Error(`${fails.length} failed: ${fails.join(' · ')}`);
}
