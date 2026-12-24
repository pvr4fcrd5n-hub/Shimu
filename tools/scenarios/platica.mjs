/**
 * Pláticas en inglés: a whole chat with a friend, with a wrong answer first in every turn; the stamp and what it paid; then the same one again.
 *   CHAT=<id>   which one (robin-1)      HAT=1     the player with the biggest hat      DOOR=1   by talking to the friend, not straight in
 *   FAST=1      no second time           NAME=…    the player's name                    FIRST=n  only the first n turns, then leaves with Escape
 *   FROM=n      looks (and is wrong) only from that turn on: a slow machine does a chat in two halves
 *   ALL=all  every chat, turn and answer, one after the other, only to measure them (with --stub: seconds); ALL=1, 2 or 3 only that level
 *   BLIND=1     no wrong answers         STAGE=grande   the older player                HOUR=21  at that time of the day
 * At every step: nothing is off the screen, every button is big enough, and neither face is under anything.
 */
import { readFileSync } from 'node:fs';
/** The English word of every thing, read from the source (the built site has no sources to ask). */
const THINGS = Object.fromEntries([...readFileSync(new URL('../../src/data/lessonThings.ts', import.meta.url), 'utf8').matchAll(/(\w+): \w+\('[^']+', '([^']+)'/g)].map(m => [m[1], m[2]]));

export default async function ({ page, s, shot, wait, log, tap }) {
  const id = process.env.CHAT ?? 'robin-1', name = process.env.NAME ?? 'Luna', bad = [];
  const until = (fn, arg, ms = 25000) => page.waitForFunction(fn, arg, { timeout: ms, polling: 50 });
  await s(async (x, o) => { await x.dev.newGame({ profiles: 2, names: [o.name, 'Sol'], ...(o.stage ? { stages: [o.stage, o.stage] } : {}) }); x.ui.home(); if (o.hour) x.world.setClock({ mode: 'fixed', hour: o.hour }); }, { name, stage: process.env.STAGE, hour: Number(process.env.HOUR ?? 0) });
  await wait(500);
  const said = []; await page.exposeFunction('__said', q => { said.push(q); });
  await page.evaluate(() => { const a = window.__shimu.app.audio, say = a.say.bind(a); a.say = (t, l, o) => { void window.__said(`${l} ${o?.who ?? '-'}: ${t}`); return say(t, l, o); }; });
  const clear = async () => { for (let i = 0; i < 14 && await s(x => x.ui.get().moments.length); i++) { await s(x => x.ui.nextMoment()); await wait(120); } };
  await clear();
  if (process.env.HAT) log('hat', JSON.stringify(await s(x => { x.app.actions.devGrant({ items: [{ item: 'o_sombrero_feria', qty: 1 }] }); return x.app.actions.equip('o_sombrero_feria'); })));
  const def = await s((x, i) => x.app.game.data.chats.list.find(c => c.id === i), id);
  if (!def) throw new Error(`no chat ${id}`);

  /** What is cut, too small, or on somebody's face. */
  const look = async where => {
    // (on a slow machine the answers are still sliding in)
    await page.waitForFunction(() => !document.querySelector('.s-chat')?.getAnimations({ subtree: true }).some(a => a.playState === 'running' && Number.isFinite(a.effect.getComputedTiming().endTime)), null, { timeout: 8000 }).catch(() => {});
    const out = await page.evaluate(all => {
      const w = innerWidth, h = innerHeight, res = [], seen = el => { const r = el.getBoundingClientRect(); return r.width > 0 && getComputedStyle(el).visibility !== 'hidden' ? r : null; };
      for (const el of document.querySelectorAll('.s-chat button, .s-chat__bubble, .s-chat__text, .s-chat__line, .s-chat__prog, .s-chat__hint, .s-chat__card-end')) {
        const r = seen(el); if (!r) continue; const what = String(el.className).slice(0, 40) + ' «' + (el.textContent ?? '').slice(0, 22) + '»';
        if (el.getAnimations().some(a => a.playState === 'running' && Number.isFinite(a.effect.getComputedTiming().endTime))) continue; // (it is still coming in)
        if (r.left < -1 || r.top < -1 || r.right > w + 1 || r.bottom > h + 1) res.push(`off the screen: ${what} ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`);
        if (el.tagName === 'BUTTON' && (el.offsetWidth < 52 || el.offsetHeight < 52)) res.push(`small: ${what} ${el.offsetWidth}x${el.offsetHeight}`); // (as big as it ends, not while it is still growing)
        const inside = /k-ibtn|s-chat__bubble|card-end/.test(el.className) ? 0 : 1; // (their edges poke out on purpose)
        if (inside && !el.classList.contains('is-do') && el.scrollWidth > el.clientWidth + 2 && el.clientWidth) res.push(`its words do not fit: ${what} ${el.scrollWidth} > ${el.clientWidth}`);
      }
      const ways = [...document.querySelectorAll('.s-chat__bubble, .s-chat__option, .s-chat__card, .s-chat__tile, .s-chat__line, .s-chat__go, .s-chat__hint')].map(el => [el, el.getBoundingClientRect()]);
      const col = document.querySelector('.s-chat__answers')?.getBoundingClientRect(), top = document.querySelector('.is-friend.s-chat__bubble')?.getBoundingClientRect();
      if (col && top && col.top < top.bottom - 1 && col.left < top.right && col.right > top.left) res.push('the answers are under the bubble');
      const heads = all ? null : window.__shimu.world.chatHeads(); // (without the world their places are made up: how far the paper reaches is told instead)
      const far = window.__far ??= { bubble: 0, answers: h }; if (top) far.bubble = Math.max(far.bubble, Math.round(top.bottom)); if (col?.height) far.answers = Math.min(far.answers, Math.round(col.top));
      if (heads) for (const [who, c] of Object.entries(heads)) for (const [el, r] of ways) { const dx = Math.max(r.left - c.x, 0, c.x - r.right), dy = Math.max(r.top - c.y, 0, c.y - r.bottom); if (Math.hypot(dx, dy) < c.r * 0.8) res.push(`${who}'s face (${Math.round(c.x)},${Math.round(c.y)} r${Math.round(c.r)}) under ${String(el.className).slice(0, 40)}`); }
      return res;
    }, !!process.env.ALL);
    for (const o of new Set(out)) { bad.push(`${where}: ${o}`); log('!!', where, o); }
  };
  const see = async (n, ms = 700) => { await wait(ms); await look(n); await shot(n); };
  const phase = p => until(q => document.querySelector('.s-chat')?.dataset.phase === q, p);
  const go = () => page.evaluate(() => { const b = document.querySelector('.s-chat__go'); if (!b) throw new Error('no way on'); b.click(); });

  const round = async whole => {
    const from = Number(process.env.FROM ?? 1);
    let pic = whole && from < 2;
    await phase('hello');
    if (pic) { await until(() => window.__shimu.world.chatHeads()); await see('hello', 3200); log('heads', JSON.stringify(await s(x => x.world.chatHeads()))); }
    else await wait(500);
    if (pic) await tap(page.locator('.s-chat__go')); else await go();
    const n = Math.min(def.turns.length, Number(process.env.FIRST ?? 9));
    for (let k = 0; k < n; k++) {
      const t = def.turns[k];
      pic = whole && k + 1 >= from;
      await until(q => { const d = document.querySelector('.s-chat')?.dataset; return d?.phase === 'ask' && d.at === String(q); }, k);
      await wait(400);
      if (pic) {
        if (t.kind === 'give' || t.kind === 'do') await until(q => document.querySelectorAll('.s-chat__card img').length === q, t.options.length, 60000);
        await see(`${k + 1}-${t.kind}`, 900);
      }
      const pickCard = async (i) => {
        const c = t.kind === 'say' ? page.locator('.s-chat__pick', { hasText: t.options[i].en.replace('{you}', name) }).first() : page.locator('.s-chat__card').nth(await cardAt(t, i));
        if (pic) await tap(c, { after: 120 }); else await c.evaluate(el => el.click());
      };
      if (t.kind === 'build') {
        const word = async w => { const b = page.locator('.s-chat__pool .s-chat__tile:not(.is-gone)', { hasText: new RegExp('^' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') }).first(); await b.evaluate(el => el.click()); await wait(90); };
        const ws = t.words.map(w => w.replace('{you}', name));
        if (pic && !process.env.BLIND) {
          for (const w of [...ws].reverse()) await word(w);
          await wait(420); await shot(`${k + 1}-build-shakes`); await wait(900);
          for (const w of ws.slice(0, 2)) await word(w);
          const left = await page.locator('.s-chat__tile.is-put').count(); if (left < 2) throw new Error(`a tile did not stay: ${left}`);
          await see(`${k + 1}-build-half`, 400);
          await tap(page.locator('.s-chat__tile.is-put').last()); // (a touch takes it back)
          for (const w of ws.slice(1)) await word(w);
        } else for (const w of ws) await word(w);
        if (pic) { await phase('act'); await see(`${k + 1}-build-said`, 300); }
      } else {
        const right = t.options.findIndex(o => o.ok), wrong = t.options.findIndex(o => !o.ok);
        if (pic && !process.env.BLIND && wrong >= 0) {
          await wait(350); await pickCard(wrong);
          if (t.kind !== 'do') await see(`${k + 1}-${t.kind}-wrong-act`, t.kind === 'give' ? 500 : 300);
          await phase('back'); await see(`${k + 1}-${t.kind}-wrong`, 900);
          if (k === 1 || t.kind === 'give') { await tap('¿Qué dice?'); await see(`${k + 1}-spanish`, 400); await tap('In English'); }
          await go(); await phase('ask'); await wait(450);
          await see(`${k + 1}-${t.kind}-again`, 300);
        }
        await wait(350); await pickCard(right);
      }
      await phase('back');
      if (pic) await see(`${k + 1}-${t.kind}-right`, 1100); else await wait(380);
      await go();
    }
    if (process.env.FIRST) return false;
    pic = whole;
    await phase('bye'); if (pic) await see('bye', 1200); else await wait(400);
    await go(); await phase('end');
    if (pic) { await wait(640); await shot('stamp-falls'); }
    await see(pic ? 'end' : 'end-again', 1900);
    return true;
  };
  /** In which place the option `i` was put (its label says what it is). */
  const cardAt = async (t, i) => {
    const labels = await page.locator('.s-chat__card').evaluateAll(els => els.map(e => e.getAttribute('aria-label')));
    const same = await page.evaluate(({ t, i, acts }) => { const o = t.options[i]; return o.act ? acts[o.act] : [o.thing.n > 1 ? o.thing.n : '', o.thing.color ?? ''].filter(Boolean).join(' '); }, { t, i, acts: ACTS });
    if (t.kind === 'do') return labels.indexOf(same);
    const en = THINGS[t.options[i].thing.is] ?? t.options[i].thing.is;
    return labels.indexOf([same, en].filter(Boolean).join(' '));
  };

  if (process.env.ALL) {
    // every line, answer and tile at its longest, in every state: nothing moves, so it is only looked at
    const list = await s((x, l) => { for (const c of x.app.game.data.chats.list) for (const n of c.needs) x.app.actions.markTaught(n); return x.app.game.data.chats.list.filter(c => !l || c.level === l).map(c => ({ id: c.id, npc: c.npc, turns: c.turns })); }, Number(process.env.ALL) || 0);
    const at = async p => { await phase(p); await wait(60); }, press = q => page.evaluate(q => { const b = document.querySelector(q); if (!b) throw new Error(`no ${q}`); b.click(); }, q);
    const calm = '.s-chat, .s-chat * { animation: none !important; transition: none !important; }';
    await page.addStyleTag({ content: calm });
    await page.evaluate(() => { const now = performance.now.bind(performance); performance.now = () => now() * 8; const set = window.setTimeout.bind(window); window.setTimeout = (f, ms, ...a) => set(f, ms > 500 ? ms / 8 : ms, ...a); }); // (the pauses are for people)
    await s(x => { const a = x.app.audio; x.__say = a.say; a.say = (t, l, o) => { setTimeout(() => o?.onEnd?.(), 20); }; });
    let shots = 0;
    for (const c of list) {
      await s((x, o) => x.ui.open('chat', { npc: o.npc, id: o.id }), c);
      await at('hello'); await look(`${c.id} hello`); await go();
      for (let k = 0; k < c.turns.length; k++) {
        const t = c.turns[k];
        await until(q => { const d = document.querySelector('.s-chat')?.dataset; return d?.phase === 'ask' && d.at === String(q); }, k); await wait(60);
        await look(`${c.id} ${k + 1} ${t.kind}`);
        await press('.s-lib__tongue'); await wait(60); await look(`${c.id} ${k + 1} in Spanish`); await press('.s-lib__tongue'); await wait(60);
        if (t.kind === 'build') {
          for (const w of t.words) { await page.evaluate(w => [...document.querySelectorAll('.s-chat__pool .s-chat__tile:not(.is-gone)')].find(b => b.textContent === w).click(), w.replaceAll('{you}', name)); }
          await wait(60); await look(`${c.id} ${k + 1} all the words`);
        } else {
          const order = t.options.map((o, i) => i).sort((a, b) => !!t.options[a].ok - !!t.options[b].ok), last = order.findIndex(i => t.options[i].ok);
          for (const i of order.slice(0, last + 1)) {
            const n = t.kind === 'say' ? await page.locator('.s-chat__pick').evaluateAll((l, w) => l.findIndex(b => b.textContent === w), t.options[i].en.replaceAll('{you}', name)) : await cardAt(t, i);
            await page.evaluate(([q, n]) => document.querySelectorAll(q)[n].click(), [t.kind === 'say' ? '.s-chat__pick' : '.s-chat__card', n]);
            await at('back'); await look(`${c.id} ${k + 1} ${t.kind} answer ${i + 1}`);
            await press('.s-lib__tongue'); await wait(60); await look(`${c.id} ${k + 1} answer ${i + 1} in Spanish`);
            if (!t.options[i].ok) { await go(); await at('ask'); await look(`${c.id} ${k + 1} again`); }
          }
        }
        await at('back'); await look(`${c.id} ${k + 1} right`); await go();
      }
      await at('bye'); await look(`${c.id} bye`); await go(); await phase('end'); await wait(60); await look(`${c.id} end`);
      if (shots++ < 1 || await page.locator('.has-prize').count()) { await wait(900); await shot(`end-${c.id}`); }
      await s(x => x.ui.home()); await clear(); await wait(40);
    }
    log('chats', list.length, 'the bubble reaches down to, the answers up to', JSON.stringify(await page.evaluate(() => window.__far)));
    if (bad.length) throw new Error(`${bad.length} things to look at`);
    return;
  }

  // ── in ──
  if (process.env.DOOR) {
    await s((x, d) => { for (const n of d.needs) x.app.actions.markTaught(n); x.world.meet(d.npc); x.ui.open('talk', { npc: d.npc }); }, def);
    await wait(2600);
    for (let i = 0; i < 8 && !await page.getByRole('button', { name: 'En inglés' }).count(); i++) { await page.locator('.k-say__card').click({ position: { x: 150, y: 60 } }); await wait(500); }
    await wait(500); await shot('door'); await tap('En inglés');
  } else if (!await s((x, i) => x.dev.chat ? x.dev.chat(i) : (x.ui.open('chat', { npc: i.split('-')[0], id: i }), true), id)) throw new Error('it did not open');
  const wallet = () => s(x => { const q = x.app.game.store.get(), p = q.profiles[q.activeProfile]; return { pearls: p.wallet.pearls, xp: p.xp ?? p.level?.xp ?? null, stats: Object.fromEntries(Object.entries(p.stats).filter(([k]) => k.startsWith('chat'))) }; });
  const before = await wallet();
  const whole = await round(!process.env.QUICK);
  if (!whole) {
    await wait(600); await page.keyboard.press('Escape'); await wait(700);
    if (await s(x => x.ui.get().stack.length)) throw new Error('Escape did not leave');
    const after = await wallet(); if (JSON.stringify(after) !== JSON.stringify(before)) throw new Error('leaving half-way wrote something');
    await shot('left');
  } else {
    const after = await wallet(); log('paid', JSON.stringify({ before, after }));
    if (after.pearls - before.pearls !== 12 || after.stats[`chat:${id}`] !== 1) throw new Error('the first time pays 12 pearls and its stamp');
    if (!process.env.FAST) {
      await tap('Salir'); await wait(700);
      if (await s(x => x.ui.get().stack.length)) throw new Error('it did not go back to the island');
      await clear();
      // the same one again, quickly: one of today's two is paid once a day, the stamp stays
      await s((x, i) => x.ui.open('chat', { npc: i.split('-')[0], id: i }), id);
      await round(false);
      const again = await wallet(); log('again', JSON.stringify(again));
      if (![0, 3].includes(again.pearls - after.pearls) || again.stats[`chat:${id}`] !== 2) throw new Error('the second time is not paid as it should');
    }
  }
  log('said', JSON.stringify(said.slice(0, 40)));
  if (bad.length) throw new Error(`${bad.length} things to look at: ${bad.slice(0, 6).join(' | ')}`);
}
const ACTS = { jump: 'Saltar', turn: 'Dar una vuelta', dance: 'Bailar', sit: 'Sentarse', lie: 'Acostarse', sleep: 'Dormir', wave: 'Saludar con la mano', fly: 'Volar como avión', star: 'Hacer una estrella', heart: 'Hacer un corazón', hug: 'Darse un abrazo', hide: 'Taparse los ojos', hands_up: 'Manos arriba', think: 'Pensar' };
