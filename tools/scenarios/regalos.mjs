// Regalos, whole: a wish, giving it wrapped, the presents at the door and in the Buzón, opening with the button and with the
// finger, thanks, a present of something owned, a full door, not enough pearls, and closing half-way.
//   node tools/play.mjs --port <p> --scenario tools/scenarios/regalos.mjs --out <dir> --stub [--preset phone|tablet|phone-land|tablet-small|tablet-port | --size 360x640]
// Without --stub the real table answers (its moments are waited for). ONLY=give,open,home,doors: some parts.
// LONG=1 instead: four players with the longest names, the longest things and five-digit pearls; every state photographed and measured.
import { layoutFaults } from './laguna-layout.mjs';

export default async function ({ page, shot, tap, s, wait, log }) {
  const fails = [], ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) fails.push(name); };
  const stub = page.url().includes('stub=1'), long = !!process.env.LONG, only = process.env.ONLY?.split(','), part = p => !only || only.includes(p);
  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 120000 });
  const names = long ? ['Maximiliana', 'Guadalupe Sol', 'Montserrat M', 'Bernardita W'].map(n => n.slice(0, 12)) : ['Luna', 'Sol'];
  await s(async (x, names) => {
    await x.dev.newGame({ profiles: names.length, names, stages: names.map(() => 'peque') });
    for (const id of x.store.get().order) { x.actions.selectProfile(id); x.actions.setBeat?.('done'); }
    x.actions.selectProfile(x.store.get().order[0]); x.actions.devGrant({ pearls: 1000 }); x.ui.home();
    window.__said = []; const say = x.app.say.bind(x.app); x.app.say = (t, l, o) => { window.__said.push(t); return say(t, l, o); };
    window.__noise = []; const g = x.app.audio.gift.bind(x.app.audio); x.app.audio.gift = n => { window.__noise.push(n); return g(n); };
  }, names);
  const clear = async () => { await s(x => { for (let i = 0; i < 30; i++) x.ui.nextMoment(); }); await page.waitForFunction(() => !document.querySelector('.k-toast'), null, { timeout: 30000 }).catch(() => {}); };
  const view = () => page.evaluate(() => ({ ...document.querySelector('.gf')?.dataset }));
  const until = (k, v, ms = 30000) => page.waitForFunction(([k, v]) => String(document.querySelector('.gf')?.dataset[k]) === String(v), [k, v], { timeout: ms });
  const lifted = () => page.waitForFunction(() => document.querySelector('.gf') && !document.querySelector('.gf-veil'), null, { timeout: 60000 }).then(() => wait(500));
  const look = async name => {
    await wait(stub ? 700 : 1600);
    const bad = await layoutFaults(page, '.gf', { skip: '.gf-body button' });
    // what stands inside the scrolling part: big enough, readable, and nothing wider than it
    bad.push(...await page.evaluate(() => { const b = document.querySelector('.gf-body'), out = []; if (!b) return out; if (b.scrollWidth > b.clientWidth + 1) out.push('the panel scrolls sideways'); if (document.querySelector('.gf-panel.is-free') && b.scrollHeight > b.clientHeight + 1) out.push(`the panel scrolls (${b.scrollHeight} > ${b.clientHeight})`); for (const e of b.querySelectorAll('button')) { const r = e.getBoundingClientRect(); if (Math.min(r.width, r.height) < 51.5) out.push(`${e.textContent} is ${Math.round(r.width)}x${Math.round(r.height)}`); } for (const e of b.querySelectorAll('.gf-thing__name, .gf-thing__tag, .gf-card__text, .gf-tab span')) if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') out.push(`"${e.textContent}" does not fit`); const free = document.querySelector('.gf-line'), p = document.querySelector('.gf-panel'); if (free && p) { const a = free.getBoundingClientRect(), c = p.getBoundingClientRect(); if (Math.min(a.right, c.right) > Math.max(a.left, c.left) + 1 && Math.min(a.bottom, c.bottom) > Math.max(a.top, c.top) + 1) out.push('the line is over the panel'); } return out; }));
    ok(`layout: ${name}`, bad.length === 0, bad.join(' · '));
    await shot(name);
  };
  const button = (name, o = {}) => page.getByRole('button', { name, exact: true, ...o }), touch = (loc, after = 650) /* (a new panel's buttons rest a moment: useCalm) */ => tap(loc, { after });
  const pick = async sel => { await page.locator(sel).first().scrollIntoViewIfNeeded(); await touch(page.locator(sel).first()); };
  const me = i => s((x, i) => { x.actions.selectProfile(x.store.get().order[i]); x.ui.home(); }, i);
  const purse = i => s((x, i) => { const st = x.store.get(); return st.profiles[st.order[i]].wallet.pearls; }, i);
  const letters = i => s((x, i) => { const st = x.store.get(); return st.profiles[st.order[i]].mailbox.filter(l => l.wrap).map(l => ({ id: l.id, claimed: !!l.claimed, item: l.gift?.items?.[0]?.item ?? null })); }, i);
  const open = (screen, props) => s((x, [a, b]) => x.ui.open(a, b), [screen, props]);
  const id = i => s((x, i) => x.store.get().order[i], i);
  const row = (i, why) => s((x, [i, why]) => { const st = x.store.get(), t = x.selectors.gifts(st, x.app.game.env(), st.activeProfile).siblings.find(q => q.card.id === st.order[i]); return [...t.wishes, ...t.today].find(r => (why ? r.why === why : r.canBuy)) ?? null; }, [i, why ?? null]);
  /** A finger on the present itself. */
  const finger = async () => {
    if (stub) return s(x => x.world.fire('giftTouch', undefined));
    const c = await s(x => x.ui.get().cover ?? {}), v = page.viewportSize(); const w = v.width - (c.right ?? 0), h = v.height - (c.bottom ?? 0);
    await page.touchscreen.tap(w / 2, (c.top ?? 0) + (h - (c.top ?? 0)) * 0.55);
  };
  await clear();

  if (long) return longest();

  if (part('give')) {
    await me(0); await clear();
    await open('gift', {}); await lifted(); // one sibling: straight to choosing
    ok('no "for whom" with one sibling', (await view()).phase === 'what');
    await look('what-no-wishes');
    await s(x => x.ui.home());
    const wish = await s(x => { const st = x.store.get(), id = st.order[1]; x.actions.selectProfile(id); const def = Object.values(x.app.game.data.items).find(d => d.outfit && d.price && d.price <= 200 && !d.level && !st.profiles[id].inventory?.[d.id] && x.actions.wish(d.id, true).ok); x.actions.selectProfile(st.order[0]); return def?.id; });
    ok('a wish', !!wish, wish);
    await open('gift', { to: await id(1), item: wish }); await lifted();
    ok('the thing the door named is on the table', (await view()).item === wish);
    await look('what-wish');
    // something too dear
    await s(x => { const p = x.store.get().profiles[x.store.get().order[0]]; window.__pearls = p.wallet.pearls; });
    await touch(button('Envolver'), 1100);
    const first = (await view()).wrap;
    await look('wrap-paper');
    for (const t of ['ribbon', 'bow', 'card']) { await touch(page.locator(`[data-tab=${t}]`)); await page.evaluate(() => { document.querySelector('.gf-body').scrollTop = 0; }); await touch(t === 'card' ? page.locator('.gf-cells button').nth(1) : page.locator('.gf-cells button:not(.is-on)').first()); await look(`wrap-${t}`); }
    ok('each touch wraps it again', (await view()).wrap !== first && (await view()).wrap.endsWith('|1'), `${first} -> ${(await view()).wrap}`);
    ok('the English of the paper things and the card are said', await page.evaluate(() => window.__said.length >= 3), (await page.evaluate(() => window.__said.join(' / '))));
    const kept = (await view()).wrap, was = await purse(0);
    await touch(button('Atrás')); ok('"Atrás" loses nothing', (await view()).phase === 'what' && (await view()).item === wish && (await purse(0)) === was);
    // (the finger comes down where it was: no waiting for a slow picture)
    const was2 = await button('Envolver').boundingBox(), spot = [was2.x + was2.width / 2, was2.y + was2.height / 2];
    await page.touchscreen.tap(...spot); await page.touchscreen.tap(...spot); await wait(1200);
    ok('a finger still tapping "Envolver" does not send it', (await view()).phase === 'wrap' && (await letters(1)).length === 0);
    ok('the wrapping waited', (await view()).wrap === kept, `${kept} -> ${(await view()).wrap}`);
    // Escape goes one step back, and closing half-way costs nothing
    await page.keyboard.press('Escape'); await wait(650); ok('Escape: back to choosing', (await view()).phase === 'what');
    await touch(button('Envolver'), 1000); await touch(button('Cerrar'), 900); ok('closed half-way, nothing spent', (await purse(0)) === was && !(await view()).phase);
    await open('gift', { to: await id(1), item: wish }); await lifted(); await touch(button('Envolver'), 1000);
    const price = Number(await page.locator('.gf-send').getAttribute('data-send'));
    const b = await page.locator('.gf-send').boundingBox();
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    await wait(120); ok('the controls leave the table', (await view()).phase === 'fly'); await shot('fly');
    await until('phase', 'done'); await look('done');
    ok('a double touch sends and pays once', (await letters(1)).length === 1 && (await purse(0)) === was - price, `${was} -> ${await purse(0)}`);
    await touch(button('Hacer otro regalo')); ok('another one', (await view()).phase === 'what' && (await view()).item === '');
    // half-way through the flight: it was sent already
    const next = await row(1); await pick(`.gf-thing[data-item="${next.item}"]`); await touch(button('Envolver'), 1000);
    await page.locator('.gf-send').tap(); await s(x => x.ui.home()); await wait(300);
    ok('closing during the flight loses nothing', (await letters(1)).length === 2);
    // not enough pearls
    await s(x => x.store.update(d => { d.profiles[d.activeProfile].wallet.pearls = 12; }));
    await open('gift', {}); await lifted();
    const poor = await row(1, 'pearls');
    if (poor) { await pick(`.gf-thing[data-item="${poor.item}"]`); await look('not-enough'); ok('it says how many are missing, and cannot be wrapped', (await page.locator('.gf-why').count()) === 1 && (await button('Envolver').count()) === 0); } else ok('something too dear on the shelf', false);
    await s(x => x.ui.home());
    // the day's third, then no more today
    await s(x => x.actions.devGrant({ pearls: 3000 }));
    await s(x => { const st = x.store.get(), id = st.order[1], r = x.selectors.gifts(st, x.app.game.env(), st.activeProfile).siblings[0].today.find(r => r.canBuy); return x.actions.sendGift(id, { item: r.item, paper: 'mar', ribbon: 'oro', bow: 'rosa', card: 4 }).ok; });
    await open('gift', {}); await lifted(); ok('three a day', (await view()).phase === 'rest'); await look('rest'); await touch(button('Volver'));
  }

  if (part('open')) {
    // presents for Luna (0) from Sol (1): two different things, and one she has
    await me(0); await clear();
    const has = await s(x => { const st = x.store.get(), def = Object.values(x.app.game.data.items).find(d => d.outfit && d.price && !d.level && d.price < 200 && !st.profiles[st.order[0]].inventory?.[d.id]); return def.id; });
    const sent = await s((x, has) => x.dev.presents(1, { card: 4 }).concat(x.dev.presents(1)).concat(x.dev.presents(1, { item: has })), has);
    await s((x, has) => x.actions.devGrant({ items: [{ item: has, qty: 1 }] }), has); await clear();
    ok('three presents wait', sent.length === 3, sent.join(' '));
    if (stub) await s(x => x.world.fire('interact', { target: { kind: 'gift', id: 'x' } })); else await open('present', { letter: sent[0] });
    await lifted();
    ok('the door opens the oldest', (await view()).letter === sent[0]); await look('closed');
    // the button: once, half-way out, and in again
    await tap(page.locator('.gf-open')); await until('step', 1); await look('bow-off');
    await touch(button('Cerrar')); ok('left before the third touch: it is still wrapped', (await letters(0)).find(l => l.id === sent[0]).claimed === false);
    await open('present', { letter: sent[0] }); await lifted(); ok('and starts again', (await view()).step === '0');
    for (const n of [1, 2, 3]) { await tap(page.locator('.gf-open'), { after: 50 }); await until('step', n); }
    ok('opened with the button', (await letters(0)).find(l => l.id === sent[0]).claimed); await look('thing-1');
    const act = page.getByRole('button', { name: /¡Ponérmelo!|Ponerlo en mi/ }).first(); if (await act.count()) { await touch(act, 700); await look('thing-1-used'); }
    await touch(button('Dar las gracias')); await look('thanks'); const mail = await s(x => { const st = x.store.get(); return st.profiles[st.order[1]].mailbox.length; });
    await page.keyboard.press('Escape'); await wait(650); ok('Escape: back to the thing', (await view()).phase === 'thing');
    { const b = await button('Dar las gracias').boundingBox(), at = [b.x + b.width / 2, b.y + b.height / 2]; await page.touchscreen.tap(...at); await wait(130); await page.touchscreen.tap(...at); await wait(700); ok('a double touch on "Dar las gracias" chooses no phrase', (await view()).phase === 'thanks'); } await touch(page.locator('.gf-thanks .gf-card').nth(2), 700); await look('thanked');
    ok('the thanks are in the other Buzón, once', (await s(x => { const st = x.store.get(); return st.profiles[st.order[1]].mailbox.length; })) === mail + 1 && (await button('Dar las gracias').count()) === 0);
    await touch(page.getByRole('button', { name: /^Abrir otro/ }), 300);
    ok('the next one, without leaving the table', (await view()).letter === sent[1] && (await view()).step === '0'); await wait(500);
    // the finger, impatient: one more is remembered, not three
    await finger(); await finger(); await finger(); await finger(); await until('step', 2); await wait(stub ? 700 : 6000);
    ok('eager touches count at most once', (await view()).step === '2'); await finger(); await until('step', 3); await look('thing-2');
    await touch(page.getByRole('button', { name: /^Abrir otro/ }), 700);
    const before = await purse(0);
    for (const n of [1, 2, 3]) { await finger(); await until('step', n); }
    await wait(2600); await look('pearls'); const worth = (await purse(0)) - before; ok('something she had: its pearls', worth > 0, `+${worth}`);
    ok('nothing else waits', (await page.getByRole('button', { name: /^Abrir otro/ }).count()) === 0);
    await touch(button('Cerrar'));
    await open('present', { letter: sent[0] }); await wait(900); ok('an opened one does not open again', !(await view()).phase);
  }

  if (part('home')) {
    // furniture: in the casita, in the garden, and with no room for it
    await me(0); await clear(); if (!only) { await s(x => x.dev.advanceDays(1)); await clear(); } // (a day allows three presents: the parts before used them)
    const things = await s(x => { const f = Object.values(x.app.game.data.items).filter(d => d.furniture && d.price && !d.level && d.price < 200); return [f.find(d => !d.furniture.outdoor).id, f.find(d => d.furniture.outdoor)?.id, f.filter(d => !d.furniture.outdoor)[1].id]; });
    const sent = await s((x, list) => list.map(i => x.dev.presents(1, { item: i })[0]), things); await clear();
    ok('three pieces wait', sent.every(Boolean), things.join(' '));
    for (const [i, where] of ['casita', 'jardín', 'full'].entries()) {
      if (i === 2) await s(x => { const fake = () => ({ ok: false, error: 'limit_reached' }); x.app.actions.placeFurniture = fake; });
      await open('present', { letter: sent[i] }); await lifted();
      for (const n of [1, 2, 3]) { await tap(page.locator('.gf-open'), { after: 50 }); await until('step', n); }
      await wait(700); await touch(page.getByRole('button', { name: /^Ponerlo en mi/ }), 600); await look(`home-${where}`);
      const says = await page.locator('.gf-say').textContent(); ok(`it says where it is: ${where}`, where === 'full' ? /Mochila/.test(says) : says.includes(where), says);
      if (i < 2) { await touch(page.getByRole('button', { name: /^Ver mi/ }), 1200); ok(`"Ver mi ${where}" goes there`, await s((x, g) => x.ui.get().stack?.at(-1)?.id === 'room' && x.ui.get().room?.place === g, i ? 'garden' : 'house')); await s(x => x.ui.home()); }
    }
    await s(x => x.ui.home());
  }

  if (part('doors')) {
    await me(0); await clear(); if (!only) { await s(x => x.dev.advanceDays(1)); await clear(); }
    const sent = await s(x => x.dev.presents(2)); await clear();
    if (!sent.length) { log('  (Sol already sent three today: the day is turned)'); }
    await open('mail', {}); await wait(600); await shot('mail');
    const env = page.locator('.s-mail__envGift .gf-pic'); ok('the wrapped present shows in the Buzón', sent.length === 0 || (await env.count()) > 0);
    if (sent.length) {
      await s((x, id) => x.app.ui.replace('mail', { letter: id }), sent[0]); await wait(700); await shot('mail-letter');
      if (!(await button('Abrir mi regalo').count())) await page.locator('.s-mail__env', { has: env }).first().tap();
      await wait(500); await shot('mail-letter-open'); await touch(button('Abrir mi regalo'), 600); await lifted(); ok('the letter leads to the table', (await view()).phase === 'closed');
      for (const n of [1, 2, 3]) { await finger(); await until('step', n); }
      await wait(700); await touch(button('Cerrar'), 500); await wait(500); await shot('mail-letter-opened');
      const t = button('Dar las gracias'); ok('an opened one can be thanked for in the Buzón', (await t.count()) === 1); await touch(t, 600); await shot('mail-thanks'); await touch(page.locator('.k-sheet-root .gf-card').first(), 800); ok('thanked', (await button('Dar las gracias').count()) === 0);
    }
    await s(x => x.ui.home());
    await open('mail', {}); await wait(500); await clear(); await touch(page.locator('[data-gift-to]').first(), 500); ok('Buzón -> gift', !!(await view()).phase); await s(x => x.ui.home());
    await open('visitor', { profile: await id(1) }); await wait(700); await page.locator('.gf-strip').scrollIntoViewIfNeeded(); await wait(200); await shot('visitor'); await clear(); await touch(page.locator('.gf-strip'), 500); ok('visitor -> gift', !!(await view()).phase); await s(x => x.ui.home());
    if (stub) { await open('room', { owner: await id(1) }); await wait(1200); await shot('visit-room'); await touch(page.locator('.gf-strip'), 500); ok('room -> gift', !!(await view()).phase); await s(x => x.ui.home()); }
    await s(x => x.dev.presents(0)); await s(x => x.actions.devGrant({ pearls: 3000 }));
    for (const [screen, props, card] of [['boutique', {}, '.s-bout__piece, [data-item]'], ['shop', { tab: 'furniture' }, '.s-ppl__card, [data-item], .s-shop__piece']]) {
      await open(screen, props); await wait(900); const cards = page.locator(`.k-modal ${card}, .app-frame ${card}`); let found = false;
      for (let i = 0; i < Math.min(8, await cards.count()) && !found; i++) { await cards.nth(i).tap({ timeout: 3000 }).catch(() => {}); await wait(500); found = (await page.locator('.gf-give').count()) > 0; if (!found) { await page.keyboard.press('Escape'); await wait(350); } }
      log(`  ${screen} ${props.tab ?? ''}: ${found ? 'gives' : 'no door found'}`); await shot(`${screen}-${props.tab ?? 'piece'}`);
      if (found) { await clear(); await page.locator('.gf-give').scrollIntoViewIfNeeded(); await touch(page.locator('.gf-give'), 600); ok(`${screen} ${props.tab ?? ''} -> gift`, !!(await view()).phase); }
      await s(x => x.ui.home()); await wait(200);
    }
    // a full door (its owner has not opened five)
    await s(x => x.store.update(d => { const box = d.profiles[d.order[1]].mailbox, one = d.profiles[d.order[0]].mailbox.find(l => l.wrap); for (let i = 0; i < 5; i++) box.unshift({ ...one, id: `full${i}`, claimed: false, read: false }); }));
    await open('gift', { to: await id(1) }); await lifted(); ok('a full door is said kindly', (await view()).phase === 'full', (await view()).phase); await look('full');
  }

  if (fails.length) throw new Error(`${fails.length} failed: ${fails.join(' | ')}`);

  async function longest() {
    const odd = await s(x => {
      const st = x.store.get(), [me, ...rest] = st.order, by = t => Object.values(x.app.game.data.items).filter(d => d.price && (t === 'o' ? d.outfit : d.furniture)).sort((a, b) => b.name.length - a.name.length).slice(0, 3).map(d => d.id), wants = [...by('o'), ...by('f')];
      for (const id of rest) { x.actions.selectProfile(id); x.actions.devGrant({ xp: 30000 }); for (const w of wants) x.actions.wish(w, true); }
      x.actions.selectProfile(me); x.actions.devGrant({ xp: 30000, pearls: 98000 });
      return wants;
    });
    for (let i = 0; i < 40; i++) await clear();
    log('wants', odd.join(' '));
    await open('gift', {}); await lifted(); await look('long-who');
    await touch(page.locator('.gf-who__card').nth(0), 500); await look('long-what');
    await pick(`.gf-thing[data-item="${odd[0]}"]`); await look('long-what-on');
    await page.evaluate(() => { const b = document.querySelector('.gf-body'); b.scrollTop = b.scrollHeight; }); await look('long-what-end');
    await touch(button('Envolver'), 1100); await look('long-wrap'); await touch(page.locator('[data-tab=card]')); await pick('.gf-cells button:nth-child(8)'); await look('long-card');
    await page.locator('.gf-send').tap(); await until('phase', 'done'); await look('long-done');
    await touch(button('Volver'));
    // full doors: everybody sends to player 1 until it is full
    await s(x => { const st = x.store.get(), to = st.order[1]; for (const id of [st.order[2], st.order[3]]) for (let k = 0; k < 2; k++) x.dev.presents(0); for (const id of [st.order[2], st.order[3]]) { x.actions.selectProfile(id); x.actions.devGrant({ pearls: 5000 }); for (let k = 0; k < 3; k++) { const t = x.selectors.gifts(x.store.get(), x.app.game.env(), id).siblings.find(q => q.card.id === to), r = [...t.wishes, ...t.today].find(r => r.canBuy); if (r) x.actions.sendGift(to, { item: r.item, paper: 'noche', ribbon: 'uva', bow: 'rizos', card: k }); } } x.actions.selectProfile(st.order[0]); });
    await clear();
    await open('gift', {}); await lifted(); ok('a full door cannot be chosen', (await page.locator('.gf-who__card.is-full').count()) === 1); await look('long-full');
    await s(x => x.ui.home()); await open('gift', { to: await id(1) }); await lifted(); ok('a full door leads to the others', (await view()).phase === 'who'); await s(x => x.ui.home());
    // opening the longest thing
    await me(1); await clear(); const mine = (await letters(1)).filter(l => !l.claimed); ok('five wait', mine.length === 5, String(mine.length));
    await open('present', { letter: mine[0].id }); await lifted(); await look('long-closed');
    for (const n of [1, 2, 3]) { await finger(); await until('step', n); } await look('long-thing');
    const act = page.getByRole('button', { name: /¡Ponérmelo!|Ponerlo en mi/ }).first(); if (await act.count()) { await touch(act, 700); await look('long-used'); }
    await touch(button('Dar las gracias')); await look('long-thanks'); await touch(page.locator('.gf-thanks .gf-card').first(), 500); await look('long-thanked');
    await touch(button('Cerrar'));
    await open('mail', {}); await wait(700); await shot('long-mail'); await s(x => x.ui.home());
    await open('visitor', { profile: await id(2) }); await wait(700); await shot('long-visitor');
    if (fails.length) throw new Error(`${fails.length} failed: ${fails.join(' | ')}`);
  }
}
