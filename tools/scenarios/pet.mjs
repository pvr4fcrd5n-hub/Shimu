// Mi mascota from the first quest to the first trick, with real taps (works with and without --stub).
//   node tools/play.mjs --port <p> [--stub] --scenario tools/scenarios/pet.mjs --out <dir> [--preset phone|tablet|phone-land]
// New game → no pet button yet → one quest done: the HUD shows "Mi mascota" with a dot → four eggs,
// one is kept (the choice asks first) → the egg waits for three more quests → "¡Abrir el huevo!" →
// it gets a name → Comer, Bañar (seven rubs, then the rinse), Jugar, Vestir → four caresses reach
// Cariño nivel 2: the card stays under a hurried finger and the trick "Girar" appears → a third meal
// the same day gives no more Cariño → five days without care: the pet only asks, nothing is lost.
// SPECIES=pollito|dragoncito|pinguinito|ranita picks the egg (default: the third one on screen).
const PIECE = 'o_straw_beach';

export default async function ({ page, shot, tap, s, wait, log }) {
  const fails = [];
  const ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) fails.push(name); };
  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 120000 });
  await s(x => x.dev.newGame({ profiles: 1, names: ['Luna'] }));
  await s(x => { x.actions.addRoutine('vacaciones'); x.ui.home(); });
  await wait(800);
  const stub = await page.evaluate(() => new URLSearchParams(location.search).has('stub'));

  const info = () => s(x => {
    const st = x.store.get(), pid = st.activeProfile ?? st.order[0];
    const p = x.selectors.pet(st, x.app.game.env(), pid);
    const b = x.selectors.badges(st, x.app.game.env(), pid);
    return {
      state: p.state, species: p.species, name: p.name, egg: p.egg, needs: p.needs, asks: p.asks, mood: p.mood,
      points: p.bond.points, level: p.bond.level, today: p.today, tricks: p.tricks, outfit: p.outfit, gift: p.gift,
      badge: b.pet, stack: x.ui.get().stack.map(e => e.id), pearls: st.profiles[pid].wallet.pearls,
    };
  });
  /** Clears the celebration cards a finished quest queues (they are not what this script looks at). */
  const clear = async () => {
    for (let i = 0; i < 14; i++) { if (!(await s(x => x.ui.get().moments.length))) break; await s(x => x.ui.nextMoment()); await wait(120); }
  };
  /** Completes `n` of today's open tasks the way a tap on "¡Listo!" does. */
  const finish = async n => {
    const done = await s((x, n) => {
      const st = x.store.get(), pid = st.activeProfile ?? st.order[0];
      const open = x.selectors.questLog(st, x.app.game.env(), pid).life.filter(r => r.quest.status === 'open');
      let done = 0;
      for (const r of open) { if (done >= n) break; if (x.actions.completeQuest(r.quest.id)?.ok !== false) done++; }
      return done;
    }, n);
    await clear();
    return done;
  };
  const fits = sel => page.evaluate(q => {
    const vis = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.top >= -0.5 && r.left >= -0.5 && r.bottom <= innerHeight + 0.5 && r.right <= innerWidth + 0.5; };
    const els = [...document.querySelectorAll(q)];
    return els.length > 0 && els.every(vis);
  }, sel);
  const state = () => page.evaluate(() => document.querySelector('.s-pet')?.getAttribute('data-state') ?? null);
  // a pulsing button never "settles": tap without waiting for it to
  const press = async (loc, after = 450) => { await loc.tap({ force: true, timeout: 5000 }); await wait(after); };
  const act = label => page.locator(`.s-pet__act[data-act="${label}"]`);
  /** Waits until the pet is free again (a meal, a rinse, a game or a trick has ended). */
  const idle = () => page.waitForFunction(() => { const el = document.querySelector('.s-pet'); return !!el && !el.classList.contains('is-busy') && el.getAttribute('data-state') === 'care'; }, null, { timeout: 12000 });

  /**
   * A caress. The real world wants a finger on the pet: it stands in the middle of the part of the
   * screen the panels leave free. The stub world draws nothing, so it is told directly.
   */
  let spot = null;
  const pat = async () => {
    if (stub) { await s(x => x.world.fire('petTouch', { kind: 'tap' })); await wait(470); return true; }
    const before = (await info()).needs.fun;
    const free = await page.evaluate(() => {
      const box = q => document.querySelector(q)?.getBoundingClientRect();
      const t = box('.s-pet__top'), b = box('.s-pet__bottom');
      if (!t || !b) return null;
      // panels above and below (upright) or at the two sides (a phone lying down)
      return t.width > innerWidth * 0.6 ? { x: innerWidth / 2, y: (t.bottom + b.top) / 2, h: b.top - t.bottom } : { x: (t.right + b.left) / 2, y: innerHeight / 2, h: innerHeight };
    });
    if (!free) return false;
    const tries = spot ? [spot] : [0.06, 0, 0.14, -0.08].map(k => ({ x: free.x, y: free.y + free.h * k }));
    for (const at of tries) {
      await page.touchscreen.tap(at.x, at.y);
      await wait(470);
      const now = await info();
      if (now.needs.fun > before || now.level > 1 || now.today.patLeft < 4) { spot = at; return true; }
    }
    return false;
  };

  // ── before the first quest: no pet, no button ──
  let now = await info();
  ok('a new player has no pet and no pet button', now.state === 'none' && !now.badge.show && (await page.locator('.h-pet').count()) === 0, JSON.stringify(now.badge));

  // ── one quest done: the HUD offers Mi mascota ──
  ok('one task finished', (await finish(1)) === 1);
  await wait(500);
  now = await info();
  const hudPet = page.locator('.h-pet');
  ok('the HUD shows the pet button with a dot', now.badge.show && now.badge.dot && (await hudPet.isVisible().catch(() => false)) && (await page.locator('.h-pet__dot').count()) === 1, JSON.stringify(now.badge));
  ok('the pet button is a full touch target', await hudPet.evaluate(el => { const r = el.getBoundingClientRect(); return Math.min(r.width, r.height) >= 52; }).catch(() => false));
  await shot('hud-no-pet');
  await tap(hudPet, { after: 700 });
  ok('the button opens Mi mascota', (await info()).stack.includes('pet'));

  // ── four eggs: one is kept, and the choice asks first ──
  await page.waitForSelector('.s-pet[data-state="choose"]', { timeout: 8000 });
  await wait(stub ? 300 : 1500);
  const eggs = page.getByRole('radio');
  ok('four eggs to choose from', (await eggs.count()) === 4);
  ok('the eggs and "¡Quiero este!" fit on screen', await fits('.s-pet__egg, .s-pet__main, .s-pet__exit'));
  const wanted = process.env.SPECIES ? page.locator(`.s-pet__egg[data-egg="${process.env.SPECIES}"]`) : eggs.nth(2);
  const species = await wanted.getAttribute('data-egg');
  await press(wanted, 500);
  ok('tapping an egg selects it', (await wanted.getAttribute('aria-checked')) === 'true' && (await page.locator('.s-pet').getAttribute('data-egg')) === species, String(species));
  await shot('choose');
  await press(page.getByRole('button', { name: '¡Quiero este!' }), 600);
  ok('keeping an egg asks first', (await info()).state === 'none' && await page.getByRole('button', { name: '¡Sí, este!' }).isVisible().catch(() => false));
  await press(page.getByRole('button', { name: 'Ver los otros' }), 500);
  ok('"Ver los otros" keeps nothing', (await info()).state === 'none');
  await press(page.getByRole('button', { name: '¡Quiero este!' }), 600);
  await press(page.getByRole('button', { name: '¡Sí, este!' }), 800);
  now = await info();
  ok('the egg is kept', now.state === 'egg' && now.species === species && now.egg.done === 0 && now.egg.need === 3 && !now.egg.ready, JSON.stringify(now.egg));

  // ── the egg waits for three more quests ──
  await page.waitForSelector('.s-pet[data-state="egg"]', { timeout: 8000 });
  await wait(stub ? 300 : 1200);
  ok('the waiting egg shows "Ver Mi día" on screen', await fits('.s-pet__main, .s-pet__exit') && await page.getByRole('button', { name: 'Ver Mi día' }).isVisible().catch(() => false));
  ok('an egg that waits has no dot', !now.badge.dot);
  await shot('egg-waiting');
  await tap(page.locator('.s-pet__exit'), { after: 500 });
  ok('the arrow closes Mi mascota', !(await info()).stack.includes('pet'));
  ok('two more tasks finished', (await finish(2)) === 2);
  now = await info();
  ok('two of three: the egg still waits', now.state === 'egg' && now.egg.done === 2 && !now.egg.ready && !now.badge.dot, JSON.stringify(now.egg));
  ok('a third task finished', (await finish(1)) === 1);
  await wait(400);
  now = await info();
  ok('three quests later the egg is ready and the button has a dot', now.egg.ready && now.badge.dot, JSON.stringify(now.egg));

  // ── it hatches and gets a name ──
  await tap(hudPet, { after: 700 });
  await page.waitForSelector('.s-pet[data-state="egg"][data-ready]', { timeout: 8000 });
  await wait(stub ? 300 : 1200);
  ok('"¡Abrir el huevo!" fits on screen', await fits('.s-pet__open'));
  await shot('egg-ready');
  await press(page.locator('.s-pet__open'), 900);
  now = await info();
  ok('the egg hatched', now.state === 'pet' && now.species === species && now.level === 1 && now.points === 0, now.state);
  ok('a newborn starts at 70 / 70 / 70', now.needs.food === 70 && now.needs.clean === 70 && now.needs.fun === 70, JSON.stringify(now.needs));
  if (!stub) await shot('hatching');
  const idea = page.locator('.s-pet__idea').first();
  await idea.waitFor({ state: 'visible', timeout: 9000 });
  await wait(500);
  const petName = (await idea.textContent()).trim();
  ok('the naming sheet offers ideas and fits', petName.length > 0 && await fits('.s-pet__idea, .s-pet__name-ok'));
  await shot('naming');
  await press(idea, 300);
  await press(page.locator('.s-pet__name-ok'), 700);
  now = await info();
  ok('the pet has its name', now.name === petName, now.name);

  // ── the care screen ──
  await page.waitForSelector('.s-pet[data-state="care"]', { timeout: 8000 });
  await wait(stub ? 300 : 1200);
  ok('three needs, four care buttons, all on screen', (await page.locator('.s-pet__meter').count()) === 3 && (await page.locator('.s-pet__act').count()) === 4 && await fits('.s-pet__meter, .s-pet__act, .s-pet__exit, .s-pet__name, .s-pet__bond'));
  ok('the care buttons are full touch targets', await page.evaluate(() => [...document.querySelectorAll('.s-pet__act')].every(el => { const r = el.getBoundingClientRect(); return Math.min(r.width, r.height) >= 52; })));
  await shot('care');

  // ── Comer: with nothing to eat in the Mochila it is Croquetas, without asking ──
  await tap(act('Comer'), { after: 500 });
  ok('Croquetas: +25 Pancita, +4 Cariño', (now = await info()).needs.food === 95 && now.points === 4 && now.today.feedLeft === 1, JSON.stringify({ n: now.needs, p: now.points, t: now.today }));
  if (!stub) { await wait(700); await shot('eating'); }
  await idle();

  // ── Bañar: into the tub, seven rubs, the rinse ──
  await tap(act('Bañar'), { after: 700 });
  ok('the bath opens', (await state()) === 'bath' && await fits('.s-pet__foam, .s-pet__scrub, .s-pet__leave-bath'));
  const scrub = page.locator('.s-pet__scrub');
  for (let i = 0; i < 6; i++) await press(scrub, 170);
  ok('six rubs are not enough for the rinse', (await page.locator('.s-pet__rinse').count()) === 0 && (await info()).needs.clean === 70);
  if (!stub) await shot('bath-foam');
  await press(scrub, 300);
  const rinse = page.locator('.s-pet__rinse');
  ok('the seventh rub offers "¡Enjuagar!"', await rinse.isVisible().catch(() => false) && await fits('.s-pet__rinse'));
  await press(rinse, 500);
  ok('the bath: Limpieza 100, +6 Cariño', (now = await info()).needs.clean === 100 && now.points === 10 && now.today.bathLeft === 0, JSON.stringify({ n: now.needs, p: now.points }));
  if (!stub) { await wait(900); await shot('rinse'); }
  await idle();

  // ── Jugar ──
  await tap(act('Jugar'), { after: 500 });
  ok('the game: Alegría 100, +6 Cariño', (now = await info()).needs.fun === 100 && now.points === 16 && now.today.playLeft === 0, JSON.stringify({ n: now.needs, p: now.points }));
  if (!stub) { await wait(600); await shot('playing'); }
  await idle();

  // ── Vestir: what the player owns in the pet's three slots ──
  await s((x, item) => x.dev.give({ items: [{ item, qty: 1 }] }), PIECE);
  await wait(300);
  await tap(act('Vestir'), { after: 600 });
  const piece = page.locator(`.s-pet__tile[data-piece="${PIECE}"]`);
  ok('the tray shows the new hat', await piece.isVisible().catch(() => false) && await fits('.s-pet__tray-close'));
  await press(piece, 600);
  ok('the pet wears it', (now = await info()).outfit.head === PIECE && (await piece.getAttribute('aria-pressed')) === 'true', JSON.stringify(now.outfit));
  await shot('dress');
  await press(piece, 500);
  ok('a second tap takes it off', !(await info()).outfit.head);
  await press(piece, 500);
  await press(page.locator('.s-pet__tray-close'), 500);
  ok('"Listo" closes the tray with the hat on', (await page.locator('.s-pet__tray').count()) === 0 && (await info()).outfit.head === PIECE);

  // ── four caresses: Cariño nivel 2, and the card stays under a hurried finger ──
  let touched = 0;
  for (let i = 0; i < 4; i++) if (await pat()) touched++;
  now = await info();
  ok('four caresses reach Cariño nivel 2', touched === 4 && now.points === 20 && now.level === 2 && now.today.patLeft === 0, JSON.stringify({ touched, p: now.points, l: now.level, t: now.today }));
  const levelOk = page.locator('.s-pet__level-ok');
  await levelOk.waitFor({ state: 'visible', timeout: 6000 });
  // one more tap right away, where the pet is (now behind the card's scrim)
  if (spot) await page.touchscreen.tap(spot.x, spot.y);
  await wait(900);
  ok('the level card stays open under a hurried finger', await levelOk.isVisible().catch(() => false) && await fits('.s-pet__level-ok'));
  ok('the card says what the level gives', (await page.locator('.s-pet__perks li').count()) >= 2);
  await shot('level-2');
  await press(levelOk, 800);
  ok('"¡Qué bien!" closes the card', (await page.locator('.s-pet__level-ok').count()) === 0);
  const trick = page.locator('.s-pet__chip[data-trick="spin"]');
  ok('the trick "Girar" appears', (now = await info()).tricks.includes('spin') && await trick.isVisible().catch(() => false) && await fits('.s-pet__chip'), JSON.stringify(now.tricks));
  await press(trick, 400);
  ok('the pet does its trick', await page.locator('.s-pet.is-busy').count() === 1);
  if (!stub) { await wait(500); await shot('trick'); }
  await idle();

  // ── the day's limits: Cariño comes from care, not from tapping all day ──
  await tap(page.locator('.s-pet__exit'), { after: 500 });
  const fed = await s(x => {
    const out = [];
    // two days later it is hungry again: two meals count, the third does not
    x.dev.advanceDays(2);
    while (x.ui.get().moments.length) x.ui.nextMoment();
    const pts = () => { const st = x.store.get(); return x.selectors.pet(st, x.app.game.env(), st.activeProfile ?? st.order[0]).bond.points; };
    for (let i = 0; i < 3; i++) { const before = pts(); const r = x.actions.petFeed(null); out.push({ ok: r.ok, gain: pts() - before }); }
    return out;
  });
  ok('two meals a day give Cariño, a third does not', fed[0].gain === 4 && fed[1].gain === 4 && (fed[2].ok === false || fed[2].gain === 0), JSON.stringify(fed));

  // ── five days without care: it asks, nothing is lost ──
  const kept = await info();
  await s(x => { x.dev.advanceDays(5); while (x.ui.get().moments.length) x.ui.nextMoment(); });
  await wait(600);
  now = await info();
  ok('after five days it asks for something', now.state === 'pet' && now.asks !== null && now.badge.dot, JSON.stringify({ needs: now.needs, asks: now.asks }));
  ok('nothing was lost: name, Cariño, hat and Perlas are still there', now.name === petName && now.points === kept.points && now.level === kept.level && now.outfit.head === PIECE && now.pearls >= kept.pearls && Object.values(now.needs).every(v => v >= 0), JSON.stringify({ p: now.points, l: now.level }));
  await wait(stub ? 200 : 900);
  await shot('hud-asking');
  await tap(hudPet, { after: 700 });
  await page.waitForSelector('.s-pet[data-state="care"]', { timeout: 8000 });
  await wait(stub ? 300 : 1300);
  ok('the screen shows what it asks for', (await page.locator('.s-pet__act-dot').count()) >= 1 && (await page.locator('.s-pet__meter.is-low').count()) >= 1);
  await shot('asking');
  await tap(page.locator('.s-pet__exit'), { after: 400 });

  if (fails.length) throw new Error('FAILED: ' + fails.join(', '));
}
