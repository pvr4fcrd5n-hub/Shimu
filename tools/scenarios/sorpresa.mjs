// Regalo sorpresa, whole: a parent leaves a present for the next day from the real form (Zona de papás), the child sees nothing, the
// day turns, the notice, the door, three touches, the thanks, and the parent sees it open.
//   node tools/play.mjs --port <p> --scenario tools/scenarios/sorpresa.mjs --out <dir> --stub [--preset phone|phone-land|tablet]
// LONG=1: three players with long names, many presents left, the other givers and "Otro día" (pictures of the longest texts).
import { layoutFaults } from './laguna-layout.mjs';

export default async function ({ page, shot, tap, s, wait, log }) {
  const fails = [], ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) fails.push(name); };
  const stub = page.url().includes('stub=1'), long = !!process.env.LONG, view = page.viewportSize();
  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 120000 });
  await s(async (x, names) => {
    x.dev.setTime('2026-12-23T19:30:00');
    await x.dev.newGame({ profiles: names.length, names, stages: names.map(() => 'peque') });
    for (const id of x.store.get().order) { x.actions.selectProfile(id); x.actions.setBeat?.('done'); }
    x.actions.selectProfile(x.store.get().order[0]); x.actions.setPin('2468'); x.actions.completeSetup();
    x.actions.wish('o_dress_ribbons', true);
    const some = Object.values(x.app.game.data.items).filter(d => d.price && d.sources.includes('shop') && (d.outfit || d.furniture) && d.outfit?.slot !== 'ride' && d.rarity <= 3);
    x.actions.wish(some[7].id, true); x.actions.wish(some[some.length - 5].id, true); x.ui.home();
  }, long ? ['Maximiliana', 'Guadalupe', 'Montserrat'] : ['Luna', 'Sol']);
  const clear = async () => { await s(x => { for (let i = 0; i < 30; i++) x.ui.nextMoment(); }); await page.waitForFunction(() => !document.querySelector('.k-toast'), null, { timeout: 30000 }).catch(() => {}); };
  const button = name => page.getByRole('button', { name, exact: true });
  const chip = name => page.locator('.s-surp .s-parent__choice').filter({ hasText: name }).first();
  const go = async (loc, after = 450) => { await loc.first().scrollIntoViewIfNeeded(); await wait(120); await tap(loc.first(), { after }); };
  const faults = async (name, root) => { const bad = await layoutFaults(page, root, { skip: '.k-ibtn', scroll: '.s-parent__page' }); ok(`layout: ${name}`, !bad.length, bad.join(' · ')); };
  /** Inside the form everything scrolls: big enough to touch, nothing wider than its place, no word cut, no small text but captions. */
  const formFaults = async name => {
    const bad = await page.evaluate(() => {
      const out = [], root = document.querySelector('.s-surp'), w = innerWidth, say = e => (e.getAttribute('aria-label') || e.textContent).slice(0, 26);
      for (const b of root.querySelectorAll('button, input, textarea')) { const r = b.getBoundingClientRect(); if (!r.width) continue; if (Math.min(r.width, r.height) < 51.5) out.push(`${say(b)} is ${Math.round(r.width)}x${Math.round(r.height)}`); if (r.left < -0.5 || r.right > w + 0.5) out.push(`${say(b)} is cut`); }
      for (const e of root.querySelectorAll('.s-surp__thing > span, .s-parent__choice-label, .k-btn__label, b, p, .s-parent__tag')) if (e.clientWidth && e.scrollWidth > e.clientWidth + 1) out.push(`"${say(e)}" does not fit`);
      for (const e of root.querySelectorAll('*')) if (!/^\d+\/\d+$/.test(e.textContent) && [...e.childNodes].some(c => c.nodeType === 3 && c.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 14.9) out.push(`small text "${say(e)}"`);
      const body = root.closest('.k-panel__body'); if (body && body.scrollWidth > body.clientWidth + 1) out.push('it scrolls sideways');
      return [...new Set(out)];
    });
    ok(`layout: ${name}`, !bad.length, bad.join(' · '));
  };
  /** The whole form in one picture (a very tall screen for a moment), and what the parent really sees at the top of it. */
  const whole = async name => { await wait(400); await formFaults(name); await shot(name); await page.setViewportSize({ width: view.width, height: 2700 }); await wait(stub ? 700 : 5000); await shot(`${name}-whole`); await page.setViewportSize(view); await wait(300); };
  const parent = async (page_) => {
    await s((x, p) => { x.ui.home(); x.ui.open('parent', p ? { page: p } : {}); }, page_ ?? null); await wait(700);
    for (const d of '2468') { await page.getByRole('button', { name: d, exact: true }).first().click({ force: true }); await wait(120); }
    await wait(1100); await page.waitForFunction(() => !document.querySelector('.k-toast'), null, { timeout: 20000 }).catch(() => {});
  };
  const kid = i => s((x, i) => { const st = x.store.get(), id = st.order[i], env = x.app.game.env(); return { mail: x.selectors.mailbox(st, id), hud: x.selectors.hud(st, env, id).badges?.mail ?? 0, door: x.selectors.doorGifts(st, env)[i], held: st.profiles[id].mailbox.filter(l => l.day).length }; }, i);
  await clear();

  // ── the parent ──
  await parent();
  const card = page.locator('.s-parent__alert').filter({ hasText: 'Regalos de Navidad y Reyes' });
  ok('Inicio invites to it', (await card.count()) === 1);
  await card.scrollIntoViewIfNeeded(); await wait(300); await shot('inicio');
  await go(card.getByRole('button', { name: 'Dejar un regalo' }), 900);
  const top = await page.evaluate(() => { const f = document.querySelector('.s-surp').getBoundingClientRect(), b = document.querySelector('.k-panel__body').getBoundingClientRect(); return Math.round(f.top - b.top); });
  ok('and lands on the form', top >= -4 && top < 60, String(top));
  ok('with everything but the thing chosen', (await page.locator('.s-surp [aria-checked=true]').allTextContents()).join('|').includes('Santa'), (await page.locator('.s-surp [aria-checked=true]').allTextContents()).join('|'));
  await whole('form');

  if (long) return longest();

  await go(button('Dejar el regalo'), 900);
  ok('it asks for the thing first', (await page.locator('.s-surp__miss').count()) === 1 && (await page.locator('.k-confirm').count()) === 0); await shot('miss');
  await go(chip('Paseos')); const ride = page.locator('.s-surp__thing').nth(3), what = await ride.getAttribute('data-item'), name = (await ride.textContent()).trim();
  await go(ride); await shot('rides');
  await go(chip('Los Reyes Magos')); ok('another giver brings its paper and day', (await page.locator('.s-surp__paper.is-on').getAttribute('data-paper')) === 'coronas' && (await page.locator('.s-surp__when').first().textContent()).includes('6 de enero')); await shot('reyes');
  await go(chip('Santa')); await go(chip('Mañana'));
  ok('it says when', (await page.locator('.s-surp__when').first().textContent()).replace(/\u00a0/g, ' ') === 'Estará en la puerta de Luna el 24 de diciembre, desde que empiece su día (4:00 a. m.).', await page.locator('.s-surp__when').first().textContent());
  await go(page.locator('[data-ribbon=menta]')); await go(chip('Papás')); ok('what was chosen by hand stays', (await page.locator('.s-surp__ribbon.is-on').getAttribute('data-ribbon')) === 'menta' && (await page.locator('.s-surp__when').first().textContent()).includes('24 de diciembre'));
  await go(chip('Santa')); await whole('ready');
  await go(button('Dejar el regalo'), 700);
  const said = await page.locator('.k-confirm p').first().textContent();
  ok('once more, in a sentence', said === `${name} para Luna, de parte de Santa. Aparecerá en su puerta el 24 de diciembre. No verá nada antes.`, said); await faults('confirm', '.k-confirm'); await shot('confirm');
  await tap(page.locator('.k-confirm').getByRole('button', { name: 'Dejar el regalo' }), { after: 1500 });
  ok('done, and ready for the next child', (await page.locator('.s-surp__done').textContent()) === 'Listo. Es un secreto hasta el 24 de diciembre.' && (await chip('Sol').getAttribute('aria-checked')) === 'true'); await shot('left');
  await go(chip('Los Reyes Magos')); ok('for the next one, another giver starts from their own day and ribbon', (await page.locator('.s-surp__when').first().textContent()).includes('6 de enero') && (await page.locator('.s-surp__ribbon.is-on').getAttribute('data-ribbon')) === 'oro');
  await page.locator('.s-surp__sent').scrollIntoViewIfNeeded(); await wait(400); await shot('sent-coming');

  // ── the child, before ──
  await s(x => x.ui.home()); await wait(900);
  const before = await kid(0);
  ok('the child sees nothing', before.held === 1 && !before.mail.letters.some(l => l.wrap || /Santa/.test(l.title)) && !before.door.length && !(await page.locator('.k-toast').filter({ hasText: 'Santa' }).count()), JSON.stringify({ held: before.held, door: before.door.length, unread: before.mail.unread })); await shot('before');

  // ── its day ──
  await s(x => x.dev.advanceDays(1)); await wait(200);
  for (let i = 0; i < 12; i++) { await s(x => x.ui.nextMoment()); await wait(60); }
  await page.waitForFunction(() => [...document.querySelectorAll('.k-toast')].some(t => t.textContent.includes('¡Santa dejó un regalo en tu puerta!')), null, { timeout: 8000 }).then(() => ok('the notice', true), () => ok('the notice', false));
  await wait(350); await shot('notice');
  const after = await kid(0); ok('it is at the door', after.door.length === 1 && after.door[0].giver === 'santa' && after.held === 0 && after.mail.letters.some(l => l.wrap && !l.read), JSON.stringify([after.door, after.held]));
  await clear(); await s(x => x.ui.open('mail', {})); await wait(700); await shot('mail'); await tap(page.locator('.s-mail__env').first(), { after: 700 }); await shot('mail-letter'); await s(x => x.ui.home()); await wait(300);

  const until = (k, v) => page.waitForFunction(([k, v]) => document.querySelector('.gf')?.dataset[k] === v, [k, v], { timeout: 30000 });
  const look = async n => { await wait(stub ? 700 : 1600); await faults(n, '.gf'); await shot(n); };
  if (stub) await s(x => x.world.fire('interact', { target: { kind: 'gift', id: 'x' } })); else await s((x, l) => x.ui.open('present', { letter: l }), after.door[0].letterId);
  await page.waitForFunction(() => document.querySelector('.gf') && !document.querySelector('.gf-veil'), null, { timeout: 60000 }); await wait(500);
  ok('it says who it is from', (await page.locator('.gf-from').textContent()).includes('Un regalo de Santa')); await look('present');
  for (const n of ['1', '2', '3']) { await tap(page.locator('.gf-open'), { after: 60 }); await until('step', n); }
  ok('it is theirs', await s((x, i) => { const st = x.store.get(); return st.profiles[st.activeProfile].inventory[i] === 1; }, what)); await look('thing');
  await wait(500); await tap(button('¡Subirme!'), { after: 700 }); await look('riding');
  await tap(button('Dar las gracias'), { after: 800 }); await look('thanks'); await tap(page.locator('.gf-thanks .gf-card').first(), { after: 900 });
  ok('Mimi takes the thanks', (await page.locator('.gf-say').textContent()).includes('Polo Norte')); await look('thanked');
  await s(x => x.ui.home()); await wait(300); await s(x => x.ui.open('mail', {})); await wait(700); await tap(page.locator('.s-mail__env').first(), { after: 700 }); await shot('mail-opened');

  // ── the parent, after ──
  await clear(); await parent('letters'); await page.locator('.s-surp__sent').scrollIntoViewIfNeeded(); await wait(500);
  const line = await page.locator('.s-surp__sent li').first().textContent(); ok('the parent sees it open, with the thanks', /Abierto/.test(line) && /Me encantó/.test(line), line); await formFaults('sent'); await shot('sent-open');
  if (fails.length) throw new Error(`${fails.length} failed: ${fails.join(' | ')}`);

  async function longest() {
    await go(chip('Todos')); await go(chip('Otro…')); await page.locator('.s-surp input').first().fill('La abuelita Guadalupe Sol'); await go(chip('Otro día')); await go(chip('Muebles')); await go(button('Ver más')); await go(page.locator('.s-surp__thing').nth(14));
    await whole('long');
    await go(button('Dejar el regalo'), 700); await faults('long confirm', '.k-confirm'); await shot('long-confirm'); await tap(page.locator('.k-confirm').getByRole('button', { name: 'Volver' }), { after: 500 });
    await s(x => {
      const st = x.store.get(), all = Object.values(x.app.game.data.items).filter(d => d.price && d.sources.includes('shop') && (d.outfit || d.furniture)).sort((a, b) => b.name.length - a.name.length), g = ['santa', 'reyes', 'abuelos', 'papas'];
      for (let i = 0; i < 8; i++) x.dev.surprise({ item: all[i].id, giver: g[i % 4], to: st.order[i % 3], ...(i % 2 ? { day: '2027-01-06' } : {}) });
    });
    await wait(500); await page.locator('.s-surp__sent').scrollIntoViewIfNeeded(); await whole('long-sent');
    if (fails.length) throw new Error(`${fails.length} failed: ${fails.join(' | ')}`);
  }
}
