// Las doce uvas, whole: the letter, the table, twelve grapes with a mistake and the hint, midnight, three wishes, the prize, the sky.
//   node tools/play.mjs --port <p> --scenario tools/scenarios/uvas.mjs --out <dir> --stub [--preset phone|tablet|phone-land|tablet-small|tablet-port | --size 360x640]
// ONLY=night,again,older,clock,season,leave,parent,longest: some parts (without: all of them; each one under 100 s). Without --stub the real party answers (its moments are waited for).
import { layoutFaults } from './laguna-layout.mjs';

export default async function ({ page, shot, tap, s, wait, log }) {
  const fails = [], ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) fails.push(name); };
  const stub = page.url().includes('stub=1'), only = process.env.ONLY?.split(','), part = p => !only || only.includes(p);
  if (process.env.CALM) await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 120000 });
  // (without 3D: a night behind the screen, to see its colours as they will be)
  if (stub) await page.addStyleTag({ content: 'body:has(.s-uvas) canvas:not(.k-confetti) { background: radial-gradient(circle at 34% 22%, #fff3cf 0 7vmin, #ffe9ad55 7.4vmin, transparent 22vmin), linear-gradient(#1d2358, #3b3f8c 46%, #7b6bb5 60%, #d9b98c 61%, #b8946f) !important; }' });

  const begin = async (iso, stages = ['peque', 'peque']) => {
    await s(x => x.ui.home());
    await s(async (x, [iso, stages]) => {
      x.dev.setTime(iso);
      await x.dev.newGame({ profiles: stages.length, names: ['Luna', 'Sol', 'Mar'].slice(0, stages.length), stages });
      const list = x.store.get().order;
      for (const id of [...list].reverse()) { x.actions.selectProfile(id); x.actions.setBeat?.('done'); }
      x.ui.home();
      window.__said = []; window.__cues = []; window.__heard = [];
      if (!window.__spied) {
        window.__spied = true;
        const say = x.app.say.bind(x.app); x.app.say = (t, l, o) => { window.__said.push([t, l ?? 'es', o?.who ?? '']); return say(t, l, o); };
        const sg = x.world.spotGame.bind(x.world); x.world.spotGame = (g, c) => { if (g === 'uvas') window.__cues.push(c); return sg(g, c); };
        const u = x.app.audio.uvas.bind(x.app.audio); x.app.audio.uvas = (w, o) => { window.__heard.push(w); return u(w, o); };
      }
    }, [iso, stages]);
    await clear();
  };
  const clear = async () => { await s(x => { for (let i = 0; i < 30; i++) x.ui.nextMoment(); }); await page.waitForFunction(() => !document.querySelector('.k-toast'), null, { timeout: 30000 }).catch(() => {}); };
  const view = () => page.evaluate(() => ({ ...document.querySelector('.s-uvas')?.dataset }));
  const until = (k, v, ms = 60000) => page.waitForFunction(([k, v]) => String(document.querySelector('.s-uvas')?.dataset[k]) === String(v), [k, v], { timeout: ms });
  const info = () => s(x => { const st = x.store.get(), g = x.selectors.grapes(st, x.app.game.env(), st.activeProfile); return { ...g, wishes: g.wishes.map(w => w.id) }; });
  const purse = () => s(x => { const st = x.store.get(), p = st.profiles[st.activeProfile]; return { pearls: p.wallet.pearls, hat: p.inventory.o_midnight_hat ?? 0, clock: p.inventory.fu_moon_clock ?? 0, worn: Object.values(p.outfit ?? {}).includes('o_midnight_hat') }; });
  const cues = () => page.evaluate(() => window.__cues), said = () => page.evaluate(() => window.__said), heard = () => page.evaluate(() => window.__heard);
  const layout = async name => {
    const bad = await layoutFaults(page, '.s-uvas', { skip: '.s-uvas__grape' });
    bad.push(...await page.evaluate(() => {
      const out = [], W = innerWidth, H = innerHeight, phone = W >= 390 && H >= 390;
      for (const g of document.querySelectorAll('.s-uvas__grape:not(.is-gone)')) {
        const r = g.getBoundingClientRect(), b = g.querySelector('b'), w = b.getBoundingClientRect(), size = parseFloat(getComputedStyle(b).fontSize);
        if (r.width < 60) out.push(`the grape ${b.textContent} is ${Math.round(r.width)}`);
        if (r.left < -1 || r.right > W + 1 || r.bottom > H + 1) out.push(`the grape ${b.textContent} is cut`);
        if (w.width > r.width * 0.97) out.push(`${b.textContent} does not fit its grape (${Math.round(w.width)} in ${Math.round(r.width)})`);
        if (size < (phone ? 17 : 14.5)) out.push(`${b.textContent} is written at ${size.toFixed(1)}px`);
      }
      const ask = document.querySelector('.s-uvas__ask p'); if (ask && ask.scrollWidth > ask.clientWidth + 1) out.push(`the question "${ask.textContent}" does not fit`);
      for (const e of document.querySelectorAll('.s-uvas__shout, .s-uvas__bubble, .s-uvas__tip, .s-uvas__word, .s-uvas__ask, .cz-ribbon')) { const r = e.getBoundingClientRect(); if (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1) out.push(`${e.className} is cut (${[r.left, r.top, r.right, r.bottom].map(Math.round)})`); }
      for (const e of document.querySelectorAll('.s-uvas__wishes span')) { const r = e.getBoundingClientRect(), b = e.closest('button').getBoundingClientRect(); if (r.left < b.left || r.right > b.right || r.bottom > b.bottom) out.push(`"${e.textContent}" does not fit its card`); }
      return out;
    }));
    // (on the smallest phones the names of the months may be a little smaller: the 14.5 px above is their limit)
    const small = page.viewportSize().width < 390 ? /^small text "(January|February|August|September|October|November|December)"/ : null, left = [...new Set(bad)].filter(b => !small?.test(b));
    ok(`layout: ${name}`, left.length === 0, left.join(' · '));
  };
  const look = async (name, ms = stub ? 650 : 1500) => { await wait(ms); await layout(name); await shot(name); };
  const touch = (loc, after = 150) => tap(loc, { after });
  /** (a finger goes to a grape that hangs still: on a slow machine the bunch may still be coming in) */
  const grape = async m => {
    const at = () => page.locator(`.s-uvas__grape[data-month="${m}"]`).boundingBox();
    let b = await at();
    for (let i = 0; i < 40; i++) { await wait(60); const c = await at(); const still = Math.hypot(c.x - b.x, c.y - b.y) < 1.5; b = c; if (still) break; }
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  };
  const asked = async at => { await until('at', at); await page.waitForFunction(() => document.querySelector('.s-uvas')?.dataset.want !== undefined, null, { timeout: 60000 }); return Number((await view()).want); };
  const open = async () => { await s(x => { x.ui.home(); x.ui.open('uvas', {}); }); await until('phase', 'hello'); await wait(stub ? 500 : 5000); };
  const eat = async (upTo = 12, from = 0) => { for (let i = from; i < upTo; i++) await grape(await asked(i)); };
  const sky = async () => { const v = page.viewportSize(); await page.touchscreen.tap(v.width * 0.4, v.height * 0.3); };

  if (part('night')) {
    await begin('2026-12-31T19:30:00');
    const mail = await s(x => { const st = x.store.get(); return st.profiles[st.activeProfile].mailbox.map(l => l.title); });
    ok('Miss Robin\'s letter is in the Buzón', mail.includes('¡Hoy se acaba el año!'), mail.join(' | '));
    ok('the table is out', await s(x => x.selectors.grapes(x.store.get(), x.app.game.env(), x.store.get().activeProfile).open));
    await open(); await look('hello', stub ? 2200 : 2500);
    const before = await purse();
    await touch(page.getByRole('button', { name: '¡Empezar!' }));
    ok('the year begins in January', await asked(0) === 0); await look('question');
    // a mistake: it says who it is, the right one glows after the second
    await grape(8); await look('mistake', 420); ok('it was September', (await said()).some(([t, l]) => t === 'September' && l === 'en') && (await heard()).includes('giggle'));
    await wait(200); await grape(7); await wait(350); ok('the right one glows after two', await page.locator('.s-uvas__grape.is-glow').getAttribute('data-month') === '0'); await shot('hint');
    ok('nothing was eaten', (await view()).eaten === '0');
    await grape(0); await wait(260); await shot('off'); await until('eaten', 1);
    // a finger that is faster than the bell: February at once
    const t = Date.now(); await wait(150); await grape(1); await until('eaten', 2, 5000); ok('a fast finger is not held back', Date.now() - t < (stub ? 2200 : 6000), `${Date.now() - t} ms`);
    ok('the third question comes', await asked(2) === 2);
    await wait(stub ? 7300 : 9000); ok('it glows after a while', await page.locator('.s-uvas__grape.is-glow').count() === 1);
    await eat(6, 2); await wait(1100); await layout('half'); await shot('half'); await eat(8, 6); await asked(8); await look('september');
    await eat(11, 8); await wait(1100); await shot('last'); const m = await asked(11); ok('December is the last one', m === 11);
    await look('one-left'); await grape(m); await wait(250);
    const paid = await purse(); ok('paid at once', paid.pearls > before.pearls && paid.hat === 1, `${before.pearls} → ${paid.pearls}`);
    await until('phase', 'midnight'); await page.waitForSelector('.s-uvas__shout b', { timeout: 60000 }); await wait(stub ? 700 : 900); await layout('the year'); await shot('year');
    ok('the year is written', (await cues()).some(c => c.op === 'midnight' && c.year === 2027) && (await heard()).includes('write'));
    ok('nobody skips the first time', await page.locator('.s-uvas__skip').count() === 0);
    await until('phase', 'wishes'); await look('wishes');
    const card = id => page.locator(`[data-wish="${id}"]`);
    for (const id of ['familia', 'leer', 'bici']) await touch(card(id));
    await touch(card('jugar')); ok('a fourth takes nobody\'s place', await page.locator('.s-uvas__wishes .is-on').count() === 3); await look('wishes-three');
    await touch(card('leer')); ok('one can be let go', await page.locator('.s-uvas__wishes .is-on').count() === 2); await touch(card('jugar'));
    await touch(page.getByRole('button', { name: '¡Pedir mis deseos!' }));
    for (let i = 0; i < 3; i++) { await until('up', i); await wait(500); if (i === 0) { await layout('a wish goes up'); await shot('rise'); } }
    ok('each one in its shape', JSON.stringify((await cues()).filter(c => c.op === 'wish').map(c => c.shape)) === '["hearts","bike","ball"]');
    await until('up', 'last'); await look('wished', 700);
    ok('they are kept', (await info()).wishes.join() === 'familia,bici,jugar');
    await until('phase', 'prize'); await look('prize', 1100);
    await touch(page.getByRole('button', { name: '¡Ponérmelo!' })); ok('it is on', (await purse()).worn); await look('prize-worn', 900);
    await touch(page.getByRole('button', { name: '¡A los cohetes!' })); await until('phase', 'sky'); await look('sky', 900);
    await sky(); await wait(300); ok('the bubble goes with the first rocket', await page.locator('.s-uvas__bubble').count() === 0);
    await touch(page.locator('[data-shape="cat"]')); await wait(200); await layout('a shape'); await shot('sky-shape'); await sky(); await wait(200); await sky();
    ok('rockets', (await heard()).filter(w => w === 'launch').length >= 6 && (await cues()).some(c => c.op === 'shape' && c.shape === 'cat'));
    ok('its name in English', (await said()).some(([t, l]) => t === 'cat' && l === 'en'));
    await touch(page.getByRole('button', { name: '¡Listo!' })); await wait(700); ok('back on the island', await s(x => x.ui.get().stack.length === 0) && (await cues()).at(-1).op === 'idle');
  }

  if (part('again')) {
    await begin('2026-12-31T19:30:00'); await s(x => { x.actions.eatGrapes(); }); await clear(); const before = await purse();
    await open(); await look('again-no-wishes'); ok('the wishes are still offered', await page.getByRole('button', { name: 'Pedir mis tres deseos' }).count() === 1);
    await s(x => x.actions.makeWishes(['amistades', 'familia', 'animales'])); await wait(200); await look('again');
    await touch(page.getByRole('button', { name: 'Mis deseos' })); await until('phase', 'mine'); await look('mine');
    await touch(page.getByRole('button', { name: 'Cambiarlos' })); await until('phase', 'wishes');
    // the ones they had are marked: off they go, and three others
    for (const id of ['amistades', 'familia', 'animales', 'nadar', 'musica', 'cocinar']) await touch(page.locator(`[data-wish="${id}"]`));
    await touch(page.getByRole('button', { name: '¡Pedir mis deseos!' })); await until('phase', 'sky', 90000); ok('they were changed', (await info()).wishes.join() === 'nadar,musica,cocinar');
    await open(); await touch(page.getByRole('button', { name: 'Fuegos artificiales' })); await until('phase', 'sky'); ok('straight to the sky', (await cues()).some(c => c.op === 'sky')); await touch(page.getByRole('button', { name: '¡Listo!' }), 500);
    await open(); await touch(page.getByRole('button', { name: 'Las doce uvas' })); await until('phase', 'play'); let clues = 0;
    for (let i = 0; i < 12; i++) { const m = await asked(i); if ((await view()).how !== 'name' && !clues++) await look('clue'); await grape(m); }
    ok('half of them with a clue', clues === 6, `${clues}`);
    await until('phase', 'midnight'); await page.waitForSelector('.s-uvas__skip button', { timeout: 20000 }); await shot('skip'); await touch(page.getByRole('button', { name: 'Seguir' }));
    await until('phase', 'sky'); ok('no second pay, no card', (await purse()).pearls === before.pearls);
  }

  if (part('older')) {
    await begin('2027-01-02T18:00:00', ['grande', 'peque']); await open(); await look('older-hello', stub ? 2200 : 2500);
    await touch(page.getByRole('button', { name: '¡Empezar!' })); const how = [];
    for (let i = 0; i < 12; i++) { const m = await asked(i); how.push((await view()).how); if (how.filter(h => h === 'en').length === 1 && how.at(-1) === 'en') await look('older-english'); await grape(m); }
    ok('all with a clue, half in English', how.filter(h => h === 'en').length === 6 && !how.includes('name'), how.join(' '));
    await until('phase', 'wishes'); await wait(900); await touch(page.getByRole('button', { name: 'Luego' })); await until('phase', 'prize'); ok('the wishes wait', (await info()).wishes.length === 0);
  }

  if (part('clock')) {
    await begin('2026-12-31T19:30:00'); await s(x => { x.actions.eatGrapes(); x.actions.makeWishes(['leer', 'bici', 'nadar']); x.dev.advanceDays(1); }); await s(x => { x.actions.eatGrapes(); x.dev.advanceDays(1); }); await clear();
    await open(); await touch(page.getByRole('button', { name: 'Las doce uvas' })); await eat();
    await until('phase', 'prize', 90000); await look('clock', 1100); ok('the clock of the third day', (await purse()).clock === 1);
    await touch(page.getByRole('button', { name: '¡A los cohetes!' })); await until('phase', 'sky');
  }

  if (part('leave')) {
    await begin('2027-01-01T18:00:00'); await open(); await touch(page.getByRole('button', { name: '¡Empezar!' })); await eat(3); await touch(page.getByRole('button', { name: 'Volver' })); await until('phase', 'hello'); ok('from the bunch to the card, nothing paid', (await info()).eaten === false && (await cues()).at(-1).op === 'idle');
    await wait(400); await touch(page.getByRole('button', { name: 'Seguir: van 3 de 12' })); await eat(12, 3); await until('phase', 'midnight');
    await s(x => x.ui.close()); await wait(600); await shot('left'); ok('leaving in the middle loses nothing', (await info()).eaten && (await purse()).hat === 1 && (await cues()).at(-1).op === 'idle');
    ok('it says what was won', await page.locator('.k-toast').count() > 0);
  }

  if (part('season')) {
    for (const [iso, on] of [['2026-12-30T12:00:00', false], ['2026-12-31T12:00:00', true], ['2027-01-06T12:00:00', true], ['2027-01-07T12:00:00', false]]) {
      await begin(iso); ok(`${iso.slice(0, 10)}: ${on ? 'open' : 'closed'}`, (await info()).open === on);
    }
    if (!stub) { const near = await s(x => { const p = x.world.island(); return p; }); log(`  (on ${near}: look at the beach in the picture)`); await shot('out-of-season'); }
  }

  if (part('parent')) {
    await begin('2026-12-31T19:30:00');
    const unlock = async () => {
      await s(x => { if (!x.store.get().family.pinHash) x.actions.setPin('2468'); x.ui.home(); x.ui.open('parent', {}); }); await wait(700);
      for (const d of '2468') { await page.getByRole('button', { name: d, exact: true }).first().click({ force: true }); await wait(100); }
      await wait(1000); await page.locator('[role=tab]:visible, .s-parent__rail-btn:visible').filter({ hasText: 'Jugadores' }).first().click({ force: true }); await wait(700);
    };
    await parentPart(unlock);
  }

  async function parentPart(unlock) {
    await unlock(); await shot('parent-none'); ok('nothing without wishes', await page.locator('.s-parent__uvas').count() === 0);
    await s(x => { const [a, b] = x.store.get().order; x.ui.home(); x.actions.selectProfile(a); x.actions.eatGrapes(); x.actions.makeWishes(['leer', 'familia', 'amistades']); x.actions.selectProfile(b); x.dev.advanceDays(120); }); await clear();
    await unlock(); await page.locator('.s-parent__uvas').first().scrollIntoViewIfNeeded(); await wait(400); await shot('parent-wishes');
    ok('the wishes of who asked for them, in May too', await page.locator('.s-parent__uvas').count() === 1 && await page.locator('.s-parent__uvas li').count() === 3);
    const tasks = () => s(x => Object.values(x.store.get().family.tasks).map(t => ({ title: t.title, category: t.category, who: t.assignees }))); const n = (await tasks()).length;
    await page.locator('.s-parent__uvas li button').nth(1).click(); await wait(700); await shot('parent-editor'); ok('nothing is made before saving', (await tasks()).length === n);
    await page.getByRole('button', { name: 'Guardar' }).click(); await wait(600);
    const t = (await tasks()).find(q => q.title === 'Dar un abrazo a alguien de la familia'); ok('the task of a wish, for who asked', t?.category === 'familia' && t.who.length === 1 && t.who !== 'all', JSON.stringify(t));
    await page.locator('.s-parent__uvas').first().scrollIntoViewIfNeeded(); await wait(300); await shot('parent-made'); ok('it is known that it is a task', await page.locator('.s-parent__uvas .is-made').count() === 1);
    // a device of the family cloud where nobody plays: the copies are there and no one is chosen
    await s(x => { x.ui.home(); x.actions.selectProfile(null); }); await unlock(); await shot('parent-nobody');
    ok('with nobody playing on this device too', await s(x => x.store.get().activeProfile) === null && await page.locator('.s-parent__uvas li').count() === 3);
  }

  if (part('longest')) {
    // every month, clue and size of the question, without playing: the longest ones
    await begin('2027-01-02T18:00:00', ['grande']); await open(); await touch(page.getByRole('button', { name: '¡Empezar!' })); await asked(0);
    const texts = await s(async () => { const m = await import('/src/data/grapes.ts'); return m.GRAPE_MONTHS.flatMap(x => [...x.clues.map(c => [c, 'es']), [x.clueEn, 'en']]).sort((a, b) => b[0].length - a[0].length); });
    let worst = null; const bad = [];
    for (const [t, l] of texts) { const r = await page.evaluate(([t, l]) => { const p = document.querySelector('.s-uvas__ask p'); p.className = t.length > 36 ? 'is-long' : 'is-clue'; p.lang = l; p.textContent = t; return { h: p.getBoundingClientRect().height, over: p.scrollWidth > p.clientWidth + 1 }; }, [t, l]); if (!worst || r.h > worst.h) worst = { ...r, t }; if (r.over) bad.push(t); }
    ok('every clue fits', !bad.length, `tallest ${Math.round(worst.h)} px: ${worst.t}`);
    await page.evaluate(t => { const p = document.querySelector('.s-uvas__ask p'); p.className = 'is-long'; p.textContent = t; }, worst.t); await look('longest-clue');
  }
  if (fails.length) throw new Error(`${fails.length} checks failed: ${fails.join(' | ')}`);
}
