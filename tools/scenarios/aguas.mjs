// Puesto de Aguas Frescas, whole: the card, a game with one wrong drink and one wrong payment, the end, the shop, a glass and a secret recipe.
//   node tools/play.mjs --port <p> --scenario tools/scenarios/aguas.mjs --out <dir> --stub [--preset phone|tablet|phone-land]
// STAGE=peque|grande, LEVEL=1 … 10 (the level of the whole game). CALM=1 asks for less movement.
// KINDS=1 instead: every level (FROM … TO) is opened and its orders and moneys photographed. SIB=0: nobody of the family.
import { layoutFaults } from './laguna-layout.mjs';

export default async function ({ page, shot, tap, s, wait, log }) {
  const fails = [], ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) fails.push(name); };
  const stage = process.env.STAGE ?? 'peque', level = Number(process.env.LEVEL ?? 1), stub = page.url().includes('stub=1');
  if (process.env.CALM) await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 120000 });
  await s(async (x, [stage, sib]) => { x.dev.newGame({ profiles: sib ? 2 : 1, names: ['Luna', 'Sol'], stages: [stage, 'peque'].slice(0, sib ? 2 : 1) }); x.ui.home(); x.actions.devGrant({ stars: 40 }); x.actions.travel('coral'); await x.world.loadIsland('coral', { instant: true }); }, [stage, process.env.SIB !== '0']);
  await s(x => {
    // what is heard, and the labels of the pretend world in the part of the picture that is free, as the real one does
    window.__heard = []; const f = x.app.audio.agua.bind(x.app.audio); x.app.audio.agua = (n, o) => { window.__heard.push(n); return f(n, o); };
    window.__said = []; const say = x.app.say.bind(x.app); x.app.say = (t, l, o) => { window.__said.push([t, l ?? 'es', o?.who ?? '']); return say(t, l, o); };
    if (new URLSearchParams(location.search).get('stub') === '1') { const tags = x.world.jarTags; x.world.jarTags = () => { const c = x.ui.get().cover ?? {}, w = innerWidth - (c.right ?? 0), h = innerHeight - (c.top ?? 0) - (c.bottom ?? 0), gap = Math.min(124, (w - 16) / 4); return tags() && [0, 1, 2, 3].map(i => ({ x: w / 2 + (i - 1.5) * gap, y: (c.top ?? 0) + h * 0.36, w: gap * 0.8 })); }; }
  });
  const view = () => page.evaluate(() => ({ ...document.querySelector('.s-agua')?.dataset }));
  const until = (k, v, ms = 60000) => page.waitForFunction(([k, v]) => String(document.querySelector('.s-agua')?.dataset[k]) === String(v), [k, v], { timeout: ms });
  const info = () => s(x => { const st = x.store.get(), pid = st.activeProfile; return x.selectors.aguas(st, x.app.game.env(), pid); });
  /** The longest bill there can be (a glass and its four extras), whatever this customer asked for. */
  const longest = async name => {
    const more = await page.evaluate(() => { const ul = document.querySelector('.s-agua__slate:not(.is-note) ul, .s-agua__slate'), li = [...(ul?.querySelectorAll('li') ?? [])]; if (li.length < 2) return 0; for (let i = li.length; i < 5; i++) { const c = li.at(-1).cloneNode(true); c.dataset.extra = ''; li[0].parentElement.append(c); } return 5 - li.length; });
    if (!more) return;
    await layout(name); if (process.env.SHOW) await shot('five-rows'); await page.evaluate(() => document.querySelectorAll('[data-extra]').forEach(e => e.remove()));
  };
  const layout = async name => { const bad = await layoutFaults(page, '.s-agua', { skip: '.s-agua__levels button', scroll: '.s-agua__words' }); ok(`layout: ${name}`, bad.length === 0, bad.join(' · ')); };
  const jar = i => page.locator('.s-agua__jars button').nth(i), button = name => page.getByRole('button', { name, exact: true });
  const touch = async loc => { const b = await loc.boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await wait(90); };
  const wins = async (stage, upTo) => { for (let i = 1; i < upTo; i++) await s((x, n) => x.app.actions.finishAguas({ level: n, clients: x.config.aguas.clients, hearts: 10, pesos: 0 }), i); };

  /** Fills the glass as it is ordered; `spoil` puts something wrong in it. */
  const fill = async (hold, spoil) => {
    await page.waitForFunction(() => !document.querySelector('.k-toast'), null, { timeout: 20000 }); // (a notice on its way takes the first tap)
    const v = await view(), [pours, ice, slices, straw, umbrella] = v.order.split('|'), list = pours.split(',').map(p => p.split(':').map(Number));
    if (spoil) { const other = [0, 1, 2, 3].find(i => !list.some(([j]) => j === i)); await touch(jar(other)); await page.waitForFunction(() => document.querySelector('.s-agua').dataset.marks === '1'); return; }
    let sum = 0;
    for (const [j, marks] of list) {
      if (hold && marks > 1) { const b = await jar(j).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); const heard = n => page.waitForFunction(n => window.__heard.filter(h => h === 'mark').length >= n, n, { timeout: 20000 }), was = await page.evaluate(() => window.__heard.filter(h => h === 'mark').length);
        if (stub) await wait(260 * (marks - 1) + 120); else { await heard(was + marks - 1); await wait(250); } await shot('pouring'); await page.mouse.up(); sum += marks; await until('marks', sum, 25000).catch(() => {}); if (Number((await view()).marks) !== sum) { log(`  (held: ${(await view()).marks} marks instead of ${sum})`); await tap('Vaciar'); await until('step', 'pour'); return fill(false); } hold = false; continue; }
      for (let k = 0; k < marks; k++) { await touch(jar(j)); sum++; await until('marks', sum, 25000); }
    }
    for (let k = 0; k < +ice; k++) await touch(button('Poner hielo'));
    for (let k = 0; k < +slices; k++) await touch(button('Poner rodaja'));
    if (+straw) await touch(button('Popote')); if (+umbrella) await touch(button('Sombrillita'));
  };
  /** The money, right or not at first. */
  const pay = async (wrong, name) => {
    const v = await view();
    if (v.kind === 'none') { await wait(1500); if (name) { await shot(`${name}-money`); await layout(`money ${v.kind}`); } return; }
    await wait(700); if (name) { await shot(`${name}-money`); await layout(`money ${v.kind}`); }
    if (!v.target) {
      const n = wrong ? (Number(v.right) + 1) % 3 : Number(v.right);
      await touch(page.locator('.s-agua__options button').nth(n));
      if (wrong) { await wait(450); await shot(`${name}-money-wrong`); await layout(`the answer of ${v.kind}`); if (v.kind === 'sum') await longest('the answer of the longest bill'); await tap('Seguir', { after: 50 }); }
      return;
    }
    const target = Number(v.target), place = '.s-agua__purse button, .s-agua__till button', coins = await page.$$eval(place, l => l.map(b => +b.dataset.value)), purse = v.kind === 'take';
    let pick = null;
    if (purse) { const go = (i, left, got) => { if (pick || left < 0) return; if (!left) { pick = got; return; } for (let k = i; k < coins.length; k++) go(k + 1, left - coins[k], [...got, k]); }; go(0, target, []); }
    else { let left = target; pick = []; const by = coins.map((c, i) => [c, i]).sort((a, b) => b[0] - a[0]); for (const [c, i] of by) while (c <= left + 1e-9) { pick.push(i); left -= c; } }
    if (!pick) throw new Error(`no way to make ${target} with ${coins}`);
    const put = i => touch(page.locator(place).nth(i)), charge = () => touch(page.locator('.s-agua__charge'));
    if (wrong) { const one = coins.findIndex(c => c !== target); await put(one); await wait(350); await charge(); await wait(450); await shot(`${name}-money-wrong`); await layout(`the plate of ${v.kind}`); await touch(page.locator('.s-agua__plate button').first()); }
    for (const i of pick) await put(i);
    if (name) { await wait(380); await shot(`${name}-plate`); await layout(`the plate of ${v.kind}`); }
    await charge(); if (name) { await wait(300); await shot(`${name}-just`); }
  };
  const open = async () => { await s(x => { x.ui.home(); x.ui.open('aguas', {}); }); await until('phase', 'card'); await wait(stub ? 700 : 6000); };

  if (process.env.KINDS) {
    await wins(stage, 11);
    for (let n = Number(process.env.FROM ?? 1); n <= Number(process.env.TO ?? 10); n++) {
      await open(); await touch(page.locator('.s-agua__levels button').nth(n - 1)); await tap('¡Abrir el puesto!', { after: 100 });
      const seen = new Set();
      for (let at = 0; at < 4; at++) {
        await until('at', at); await until('step', 'pour'); const v = await view();
        if (seen.has(v.kind) && at > 0) break;
        const name = `${stage}${n}-${v.kind}`; seen.add(v.kind);
        await wait(500); await shot(`${name}-order`); await layout(`${name}, the order`);
        const help = page.locator('.s-agua__help'); if (at === 0 && await help.count()) { await touch(help); await wait(300); await shot(`${name}-words`); await layout(`${name}, the words`); await touch(help); }
        await fill(false); await touch(button('¡Listo!')); await until('step', 'pay'); await pay(at === 0 && v.kind !== 'none', name);
        const last = (await view()).phase === 'end'; if (last) break;
      }
      await s(x => x.ui.home()); await wait(150);
    }
    if (fails.length) throw new Error(`${fails.length} checks failed: ${fails.join(' | ')}`);
    return;
  }

  // ── a whole game ──
  await wins(stage, level);
  await open(); await layout('the card'); await shot('card');
  const before = await info();
  await tap('¡Abrir el puesto!', { after: 120 }); await shot('coming');
  const clients = await page.locator('.s-agua__strip li').count();
  for (let at = 0; at < clients; at++) {
    await until('at', at); await until('step', 'pour'); const name = at < 2 ? `c${at + 1}` : '';
    if (name) { await wait(500); await shot(`${name}-order`); await layout(`the order ${name}`); }
    if (at === 0) {
      await fill(false, true); await touch(button('¡Listo!')); await page.waitForFunction(() => document.querySelector('.s-agua__bubble.is-miss')); await wait(450); await shot('c1-wrong'); await layout('what is missing');
      ok('emptying is what can help', await page.locator('.s-agua__empty.is-pulse').count() === 1);
      await tap('Vaciar', { after: 60 }); await until('step', 'pour'); await until('marks', 0);
    }
    await fill(at === 0); if (name) { await shot(`${name}-ready`); await layout(`the full glass ${name}`); }
    if (at === 0 && (await view()).marks === (await page.evaluate(() => String(document.querySelector('.s-agua').dataset.order.split('|')[0].split(',').reduce((n, p) => n + +p.split(':')[1], 0)))) && level < 3) { await touch(jar(0)); await wait(250); await shot('full'); ok('a full glass takes no more', (await view()).marks === '2' && await page.locator('.s-agua__full span').count() === 1); }
    await touch(button('¡Listo!')); if (name) { await wait(420); await shot(`${name}-thanks`); }
    await until('step', 'pay'); await pay(at === 1, name || (at === 1 ? 'x' : ''));
    if (at === 0) { await until('step', 'leave'); await wait(100); await shot('leaving'); }
  }
  await until('phase', 'end'); await wait(2700); await shot('end'); await layout('the end');
  const after = await info(), money = level > 1 || stage === 'grande';
  ok('the level is won, one drink and one payment missed', after.wins === before.wins + 1 && (await page.locator('.s-agua__hearts b').innerText()).startsWith(String(clients * 2 - (money ? 2 : 1))), await page.locator('.s-agua__hearts b').innerText());
  ok('the pesos are in the piggy bank', after.caja > before.caja && after.served === before.served + clients, `$${after.caja}`);
  if (level === 1) ok('today\'s prize is paid', after.pearls === before.pearls + after.daily.pearls, String(after.pearls));
  const heard = await page.evaluate(() => [...new Set(window.__heard)]); ok('it sounds', ['bell', 'till', 'heart', 'open'].every(n => heard.includes(n)), heard.join());
  const said = await page.evaluate(() => window.__said); if (stage === 'peque') ok('it is read aloud, everybody in their voice', said.some(x => x[2] === 'coco') && said.length > 10, String(said.length));

  // ── the shop: a piece with pesos, a glass with pearls ──
  await s(x => { const st = structuredClone(x.store.get()), p = st.profiles[st.activeProfile]; p.stats['aguas:caja'] = p.stats['aguas:caja'] < 200 ? 200 : p.stats['aguas:caja']; p.wallet.pearls = 90; x.store.replace(st); });
  await touch(page.locator('.s-agua__end .is-new, .s-agua__end .cz-actions > div button').first()); await until('phase', 'shop'); await wait(500); await shot('shop'); await layout('the shop');
  const had = (await info()).caja; await touch(page.locator('.s-agua__detail .k-btn')); await wait(900); await shot('shop-bought'); await layout('something new');
  const now = await info(); ok('a piece was bought with pesos', now.stand[0].owned && now.caja === had - now.stand[0].cost, `$${had} → $${now.caja}`);
  await touch(page.locator('.s-agua__tiles button').last()); await wait(400); await shot('shop-far'); await layout('what is missing for it');
  await touch(page.getByRole('tab', { name: 'Vasos' })); await wait(400); await touch(page.locator('.s-agua__tiles button').nth(2)); await wait(350); await shot('glasses'); await layout('the glasses');
  await touch(page.locator('.s-agua__detail .k-btn')); await wait(600); await shot('glass-ask'); await tap('Sí, comprar', { after: 900 }); await shot('glass-bought');
  const g = await info(); ok('a glass was bought with pearls and is in use', g.glasses[2].owned && g.glasses[2].on && g.pearls === 90 - g.glasses[2].price, String(g.pearls));
  await tap('Volver', { after: 500 }); ok('back to the end', (await view()).phase === 'end'); await shot('end-again');
  await page.keyboard.press('Escape'); await until('phase', 'card'); await wait(500); await shot('card-after');

  // ── a secret recipe ──
  await wins(stage, 7); await tap('Inventa tu agua', { after: 300 }); await until('step', 'pour'); await wait(500); await shot('mix'); await layout('the inventing table');
  await tap('Otras frutas', { after: 700 }); await shot('fruits');
  await page.evaluate(() => 0); for (const f of ['mango', 'fresa']) { const b = page.locator('.s-agua__fruits button', { hasText: f }); if (await b.getAttribute('aria-pressed') !== 'true') await touch(b); }
  await wait(200); await shot('fruits-chosen'); await touch(page.locator('.k-sheet .k-btn', { hasText: '¡Estas!' })); await wait(600);
  const at = async f => (await page.$$eval('.s-agua__jars button', (l, f) => l.findIndex(b => b.textContent.trim() === f), f));
  await touch(jar(await at('mango'))); await touch(jar(await at('mango'))); await touch(jar(await at('fresa'))); await until('marks', 3);
  await touch(button('Poner hielo')); await touch(button('Popote')); await wait(300); await shot('mix-poured'); await layout('a mixture');
  const p0 = (await info()).pearls; await tap('Probar', { after: 100 }); await until('step', 'told'); await wait(800); await shot('secret'); await layout('a secret recipe');
  const r = await info(); ok('the recipe is found and paid', r.recipes[0].found && r.pearls === p0 + 4, `${p0} → ${r.pearls}`);
  await tap('Otra mezcla', { after: 300 }); await until('step', 'pour'); await page.waitForSelector('.s-agua__jars.is-in'); await wait(250); await touch(jar(0)); await until('marks', 1); await tap('Probar', { after: 100 }); await until('step', 'told'); await wait(600); await shot('yum'); await layout('any other water'); ok('nothing is paid for it', (await info()).pearls === r.pearls);
  await tap('Otra mezcla', { after: 300 }); await touch(page.locator('.s-agua__tools button').last()); await wait(700); await shot('notebook'); await page.keyboard.press('Escape'); await wait(500); ok('the notebook closes by itself', (await view()).phase === 'mix');
  await tap('Volver', { after: 500 }); await until('phase', 'card');

  // ── out half-way: nothing is paid, nothing is left ──
  const p1 = await info(); await tap('¡Abrir el puesto!', { after: 200 }); await until('step', 'pour'); await touch(jar(0)); await tap('Salir del juego', { after: 400 }); await until('phase', 'card'); await tap('Volver a la isla', { after: 700 });
  const p2 = await info(), out = await s(x => ({ stack: x.ui.get().stack.length, cover: x.ui.get().cover })); await shot('island');
  ok('leaving half-way pays nothing and gives the island back', out.stack === 0 && !out.cover && p2.caja === p1.caja && p2.served === p1.served && p2.pearls === p1.pearls, JSON.stringify(out));
  if (fails.length) throw new Error(`${fails.length} checks failed: ${fails.join(' | ')}`);
}
