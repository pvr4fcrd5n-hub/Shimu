// La Rosca de Reyes, whole: the bread is adorned, baked, cut in equal parts as people arrive, a piece for everybody, the bites, the prize.
//   node tools/play.mjs --port <p> --scenario tools/scenarios/rosca.mjs --out <dir> --stub [--preset phone|tablet|phone-land|tablet-small|tablet-port | --size 320x568]
// ONLY=first,second,leave,older,finger,season: some parts (without: all; each under 100 s). COST=1: what each moment costs to draw. Without --stub the real table answers (use one part at a time).
// With --stub a drawing stands in for the table, so that a picture says how much room is left. THUMBS=<json of name → data URL>: real portraits and toppings in it.
import { readFileSync } from 'node:fs';
import { layoutFaults } from './laguna-layout.mjs';

export default async function ({ page, shot, tap, s, wait, log }) {
  const fails = [], ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) fails.push(name); };
  const stub = page.url().includes('stub=1'), only = process.env.ONLY?.split(','), part = p => !only || only.includes(p), T = stub ? 1 : 5;
  if (process.env.CALM) await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 120000 });
  const thumbs = process.env.THUMBS ? JSON.parse(readFileSync(process.env.THUMBS, 'utf8')) : null;

  const begin = async (iso, stages = ['peque', 'peque']) => {
    await s(x => x.ui.home());
    await s(async (x, [iso, stages]) => {
      x.dev.setTime(iso);
      await x.dev.newGame({ profiles: stages.length, names: ['Luna', 'Sol', 'Mar'].slice(0, stages.length), stages });
      for (const id of [...x.store.get().order].reverse()) { x.actions.selectProfile(id); x.actions.setBeat?.('done'); }
      x.ui.home(); window.__said = []; window.__cues = []; window.__heard = [];
      if (window.__spied) return;
      window.__spied = true;
      const say = x.app.say.bind(x.app); x.app.say = (t, l, o) => { window.__said.push([t, l ?? 'es', o?.who ?? '']); return say(t, l, o); };
      const sg = x.world.spotGame.bind(x.world); x.world.spotGame = (g, c) => { if (g === 'reyes') { window.__cues.push(c); window.__draw?.(c); } return sg(g, c); };
      const r = x.app.audio.reyes?.bind(x.app.audio); if (r) x.app.audio.reyes = (w, a, h) => { window.__heard.push(w); return r(w, a, h); };
    }, [iso, stages]);
    if (stub && !process.env.PLAIN) await scene();
    await clear();
  };
  /** The stand-in for the table: drawn in what the screen leaves free, and `roscaAt` answers from it. */
  const scene = () => s((x, thumbs) => {
    if (window.__draw) return;
    if (thumbs) { const old = x.world.renderThumb.bind(x.world); x.world.renderThumb = async r => thumbs[r.item ?? r.model ?? r.npc ?? (r.avatar ? r.avatar.species + JSON.stringify(r.avatar) : '')] ?? old(r); }
    const st = { tops: [], cuts: [], of: 16, marks: 0, glow: [], who: [], raw: true, on: false, mine: null, ate: [] }, svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('style', 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none'); document.querySelector('canvas').after(svg);
    const box = () => { const c = x.ui.get().cover ?? {}, l = 0, r = innerWidth - (c.right ?? 0), t = c.top ?? 0, b = innerHeight - (c.bottom ?? 0); const R = Math.min((r - l) * 0.33, (b - t) * 0.44); return { cx: (l + r) / 2, cy: t + (b - t) * 0.6, R }; };
    const on = (k, wide = 1) => { const { cx, cy, R } = box(), a = k * Math.PI * 2; return { x: cx + Math.sin(a) * R * wide, y: cy - Math.cos(a) * R * wide * 0.66, r: 24 }; };
    const seat = i => (i === 0 ? on(0.5, 1.4) : on((i - (st.who.length + 1) / 2) * Math.min(0.13, 0.62 / Math.max(1, st.who.length)), 1.42));
    x.world.roscaAt = (w, of) => (!st.on ? null : w.what === 'seat' ? (w.at <= st.who.length ? seat(w.at) : null) : w.what === 'piece' ? on(((st.cuts[w.at] ?? 0) + (st.cuts[w.at + 1] ?? st.of)) / 2 / st.of) : on(w.at / (of ?? (w.what === 'place' ? 16 : st.of))));
    window.__draw = c => {
      if (c.op === 'idle') st.on = false; else st.on = true;
      if (c.op === 'dough') Object.assign(st, { tops: [...c.tops], cuts: [], marks: 0, glow: [], who: [], raw: true });
      if (c.op === 'top') st.tops[c.at] = c.top; if (c.op === 'bake') st.raw = false;
      if (c.op === 'bread') Object.assign(st, { tops: [...c.tops], cuts: [...c.cuts], of: c.of, raw: false, marks: 0, who: [] });
      if (c.op === 'marks') { st.marks = c.of; st.glow = c.glow ?? []; } if (c.op === 'cut' && c.ok) { st.of = c.of; st.cuts = [...new Set([...st.cuts, c.at])].sort((a, b) => a - b); } if (c.op === 'guests') st.who = c.who;
    };
    const frame = () => {
      requestAnimationFrame(frame);
      if (!st.on) { svg.innerHTML = '<rect width="100%" height="100%" fill="#bfe0c4"/><rect width="100%" height="42%" fill="#cfe9f7"/>'; return; }
      const { cx, cy, R } = box(), el = (r, a) => `<ellipse cx="${cx}" cy="${cy}" rx="${R * r}" ry="${R * r * 0.66}" ${a}/>`, pic = (p, w, src) => `<image href="${src}" x="${p.x - w / 2}" y="${p.y - w / 2}" width="${w}" height="${w}"/>`, img = k => thumbs?.[k] ?? '';
      svg.innerHTML = `<rect width="100%" height="100%" fill="#e9cfa6"/><rect width="100%" height="${cy - R * 0.7}" fill="#cfe9f7"/>` + el(1.75, 'fill="#fff3e0"') + el(1, `fill="none" stroke="${st.raw ? '#f7e3b8' : '#e9a95c'}" stroke-width="${R * 0.42}"`)
        + st.who.map((w, i) => pic(seat(i + 1), 52, img(w.npc ?? w.look.species + JSON.stringify(w.look)))).join('') + st.tops.map((t, i) => (t ? pic(on(i / st.tops.length), R * 0.36, img('rosca_top_' + t)) : st.raw ? `<circle cx="${on(i / 16).x}" cy="${on(i / 16).y}" r="4" fill="#e4c48c"/>` : '')).join('')
        + st.cuts.map(c => { const a = on(c / st.of, 0.74), b = on(c / st.of, 1.26); return `<path d="M${a.x} ${a.y}L${b.x} ${b.y}" stroke="#fff6e4" stroke-width="7" stroke-linecap="round"/>`; }).join('')
        + Array.from({ length: st.marks }, (_, i) => { const p = on(i / st.marks, 1.3); return `<circle cx="${p.x}" cy="${p.y}" r="${st.glow.includes(i) ? 9 : 5}" fill="${st.glow.includes(i) ? '#ffc533' : '#fff'}"/>`; }).join('');
    };
    frame();
  }, thumbs);
  const clear = async () => { await s(x => { for (let i = 0; i < 30; i++) x.ui.nextMoment(); }); await page.waitForFunction(() => !document.querySelector('.k-toast'), null, { timeout: 30000 }).catch(() => {}); };
  const view = () => page.evaluate(() => ({ ...document.querySelector('.s-reyes')?.dataset }));
  const until = (k, v, ms = stub ? 60000 : 240000) => page.waitForFunction(([k, v]) => { const d = document.querySelector('.s-reyes')?.dataset[k]; return v === '*' ? d !== undefined : String(d) === String(v); }, [k, v], { timeout: ms, polling: 60 });
  const info = () => s(x => { const st = x.store.get(); return x.selectors.rosca(st, x.app.game.env(), st.activeProfile); });
  const purse = () => s(x => { const st = x.store.get(), p = st.profiles[st.activeProfile]; return { pearls: p.wallet.pearls, crown: p.inventory[x.app.game.data.rosca.crown] ?? 0, slices: p.inventory.t_rosca ?? 0, worn: Object.values(p.outfit ?? {}).includes(x.app.game.data.rosca.crown) }; });
  const cues = () => page.evaluate(() => window.__cues), said = () => page.evaluate(() => window.__said), words = () => page.locator('.s-reyes__words').textContent();
  const layout = async name => {
    const bad = await layoutFaults(page, '.s-reyes');
    bad.push(...await page.evaluate(() => {
      const out = [], W = innerWidth, H = innerHeight, r = e => e.getBoundingClientRect(), panel = document.querySelector('.s-reyes__panel'), top = document.querySelector('.s-reyes__top');
      if (panel && W < H && r(panel).height > H * 0.345) out.push(`the panel takes ${Math.round(r(panel).height / H * 100)} % (${Math.round(r(panel).height)})`);
      if (panel && W > H && r(panel).width > W * 0.4) out.push(`the panel takes ${Math.round(r(panel).width / W * 100)} % of the width`);
      if (top && r(top).height > H * (H < 600 && W < H ? 0.2 : W < H ? 0.17 : W < 740 ? 0.29 : 0.24)) out.push(`Nana Coco takes ${Math.round(r(top).height)}`);
      for (const e of document.querySelectorAll('.s-reyes__say, .s-reyes__bubble, .s-reyes__shout b, .s-reyes__shout span, .s-reyes__pattern, .s-reyes__tag, .cz-ribbon, .s-reyes__people, .s-reyes__knives, .s-reyes__that')) { const b = r(e); if (b.width && (b.left < -1 || b.right > W + 1 || b.top < -1 || b.bottom > H + 1)) out.push(`${e.className || e.tagName} is cut (${[b.left, b.top, b.right, b.bottom].map(Math.round)})`); }
      for (const e of document.querySelectorAll('.s-reyes__card, .s-reyes__panel')) for (const c of e.querySelectorAll('*')) { const b = r(c), p = r(e); if (b.width && !c.closest('svg, .cz-x, .cz-ribbon, .s-reyes__tag, .s-reyes__toppic') && (b.left < p.left - 1 || b.right > p.right + 1 || b.bottom > p.bottom + 1)) out.push(`${c.className || c.tagName} sticks out of its card`); }
      const a = document.querySelector('.s-reyes__pattern'), z = top && r(top); if (a && z && r(a).top < z.bottom) out.push('the pattern is over Nana Coco'); if (a && panel && W < H && r(a).bottom > r(panel).top - 4) out.push('the pattern is over the panel');
      return out;
    }));
    // (captions under the icons, and the smallest phones, may be a little smaller)
    const left = [...new Set(bad)].filter(b => !/^small text "(Quitar|Sorpréndeme)"|^"¡.*encontr.* is cut/.test(b));
    ok(`layout: ${name}`, left.length === 0, left.join(' · '));
  };
  const look = async (name, ms = 600) => { await wait(ms * (stub ? 1 : 2)); await layout(name); await shot(name); if (process.env.COST) log(`cost ${name}`, await s(x => x.world.stats())); };
  const touch = (loc, after = 120) => tap(loc, { after, timeout: 40000 }), btn = name => page.getByRole('button', { name });
  /** A finger on the bread: where the world says it is, or, in the drawing, what the world would tell. */
  const finger = async (what, at, of) => {
    if (stub && !process.env.PLAIN) { await s((x, t) => { window.dispatchEvent(new PointerEvent('pointerdown')); x.world.fire('reyesTouch', t); }, { what, at }); return; }
    const spot = () => s((x, [w, of]) => x.world.roscaAt(w, of), [{ what, at }, of]);
    let p = await spot();
    // (a slow machine draws three pictures a second: the camera has to be still, as it is for a finger that touches what it sees)
    for (let i = 0; i < 40; i++) { await wait(160); const q = await spot(); if (p && q && Math.hypot(p.x - q.x, p.y - q.y) < 1.5) break; p = q; }
    if (!p) throw new Error(`${what} ${at} cannot be seen`);
    await page.touchscreen.tap(p.x, p.y);
  };
  /** A cut that is not one: until Nana Coco has said why (the real knife goes in and the bread closes first). */
  const wrong = async at => { const was = await words(); await finger('mark', at); await page.waitForFunction(was => document.querySelector('.s-reyes__words')?.textContent !== was, was, { timeout: 30000, polling: 50 }).catch(() => {}); await wait(250); };
  const open = async () => { await s(x => { x.ui.home(); x.ui.open('reyes', {}); }); await until('phase', 'hello'); await wait(stub ? 500 : 5000); };
  const start = async (label = '¡A la cocina!') => { await touch(btn(label)); await until('phase', 'adorn'); await wait(450); if ((await view()).same === '1') await touch(btn('Una nueva'), 470); };
  /** The dough goes into the oven, and Nana Coco cuts it once. */
  const bake = async () => { await touch(btn('¡Al horno!')); await until('phase', 'cut'); await until('ready', 1); };
  const wants = async () => ((await view()).want || '').split(' ').filter(Boolean).map(Number);
  const cutAll = async () => { for (;;) { const w = await wants(); if (!w.length) break; const n = w.length; await finger('mark', w[0]); await page.waitForFunction(n => (document.querySelector('.s-reyes')?.dataset.want || '').split(' ').filter(Boolean).length < n, n, { timeout: 30000, polling: 50 }); await wait(60); } await until('phase', 'name'); };
  const RIGHT = { 2: 'half', 3: 'third', 4: 'quarter', 6: 'sixth', 8: 'eighth' };
  const nameIt = async n => { await wait(430); await touch(page.locator(`[data-part="${RIGHT[n]}"]`)); await until('quiz', 'right'); };
  const any = async () => { await wait(450); await touch(btn('El que sea')); };
  /** "Seguir", or nothing when the game has gone on by itself. */
  const goOn = async () => { if (await btn('Seguir').isVisible().catch(() => false)) await touch(btn('Seguir')).catch(() => {}); };
  const hurry = async () => { await wait(420); const v = page.viewportSize(); await page.touchscreen.tap(v.width * 0.35, v.height * 0.55); };

  if (part('first')) {
    await begin('2027-01-05T17:00:00');
    ok('the table is out', (await info()).open && (await info()).first && (await info()).lucky);
    await open(); await look('hello', 1500); const before = await purse();
    await touch(btn('¡A la cocina!')); await until('phase', 'adorn'); await look('adorn');
    ok('her card is read', (await said()).some(([t, l, w]) => w === 'coco' && l === 'es' && t.startsWith('Escoge')));
    await touch(btn('¡Al horno!')); ok('not with an empty ring', (await view()).phase === 'adorn' && (await words()).includes('faltan ocho')); await look('few', 400);
    for (let i = 0; i < 6; i += 2) await finger('place', i);
    ok('cherries', (await view()).tops === '3'); await finger('place', 4); ok('the same one takes it off', (await view()).tops === '2'); await finger('place', 4);
    await touch(page.locator('[data-top="sugar"]')); ok('its name in English', (await said()).some(([t, l]) => t === 'sugar' && l === 'en'));
    for (let i = 1; i < 6; i += 2) await finger('place', i); await look('adorn-some', 300);
    await touch(btn('Quitar')); await finger('place', 5); await finger('place', 9); await look('off', 300); ok('one less', (await view()).tops === '5');
    await touch(btn('Sorpréndeme'), 900); ok('the ring is full', (await view()).tops === '16'); await wait(500);
    for (let i = 0; i < 40 && !/cereza, azúcar|azúcar, cereza/i.test(await words()); i++) await wait(150);
    ok('it goes on with the pattern', /cereza, azúcar|azúcar, cereza/i.test(await words()), await words()); await look('pattern', 500);
    await touch(btn('¡Al horno!')); await until('phase', 'hide'); await look('hide', 350); await until('phase', 'bake'); await look('bake', 350); await until('phase', 'cut'); await look('first-cut', 500);
    await until('ready', 1); ok('two at the table', (await view()).people === '2'); await look('cut-2');
    // wrong: she says why; after two the right one shines
    await wrong(5); ok('why not there', /5.*11|11.*5/.test(await words()), await words()); await look('uneven', 300);
    await wrong(0); ok('there is a cut already', (await words()).startsWith('Ahí ya hay'));
    await wrong(7); ok('almost', (await view()).glow === '1' && (await cues()).some(c => c.op === 'marks' && c.glow?.[0] === 8), await words()); await look('hint', 200);
    ok('nothing was cut', (await view()).made === '0');
    await finger('mark', 8); await wait(330); await shot('right'); await until('phase', 'name'); await look('name-2');
    const other = await page.locator('.s-reyes__option').evaluateAll(l => l.map(b => b.dataset.part).filter(p => p !== 'half')); await touch(page.locator(`[data-part="${other[0]}"]`)); await look('name-no', 500);
    ok('it only rests', await page.locator('.s-reyes__option.is-no').count() === 1); await nameIt(2); await look('answer-2', 900); await wait(2100); ok('in English', (await said()).some(([t, l]) => t === 'one half' && l === 'en'));
    await hurry(); await until('people', 4); await look('arrive-4', 550); await until('ready', 1); await look('cut-4', 500); await touch(btn('Pista')); await look('pista', 400); await cutAll(); await look('name-4'); await nameIt(4); await hurry();
    await until('people', 8); await until('ready', 1); await look('cut-8', 600); await wrong(1); await look('uneven-8', 300); await cutAll(); await nameIt(8); await look('answer-8', 700); await goOn();
    await until('phase', 'choose'); await look('choose'); await finger('piece', 3); await until('phase', 'bite'); ok('the third piece', (await cues()).some(c => c.op === 'mine' && c.piece === 3));
    await until('seat', '*'); let n = 0;
    while ((await view()).seat !== '0' && n < 8) { const at = (await view()).seat; await page.waitForSelector('.s-reyes__bubble p span', { timeout: 30000 }); if (n < 2 || await page.locator('.s-reyes__shout').count()) await look(`bite-${n}${await page.locator('.s-reyes__shout').count() ? '-found' : ''}`, 420); n++; await hurry(); await page.waitForFunction(at => document.querySelector('.s-reyes')?.dataset.seat !== at, at, { timeout: 30000 }); }
    { const ate = (await cues()).filter(c => c.op === 'bite' && c.seat !== 0).length; ok('the player is the last', ate === 7, `${ate}`); } await look('my-bite', 500); await touch(btn('¡Muerde!'), 700); await look('second-bite', 300); ok('not paid yet', (await purse()).pearls === before.pearls);
    await touch(btn('¡Otra mordida!'), 200); await page.waitForSelector('.s-reyes__shout', { timeout: 30000 }); await look('found', 700);
    const paid = await purse(); ok('paid', paid.pearls === before.pearls + 40 && paid.crown === 1 && paid.slices === 2, JSON.stringify(paid));
    await until('phase', 'prize'); await look('prize', 1300); ok('one doll', (await info()).dolls.length === 1);
    await touch(btn('Ponérmela')); ok('the crown is on', (await purse()).worn); await look('prize-worn', 500);
    await touch(btn('¡Listo!')); const out = await s(async x => { for (let i = 0; i < 100 && x.ui.get().stack.length; i++) await new Promise(r => setTimeout(r, 100)); return x.ui.get().stack.length === 0; }); ok('back on the island', out && (await cues()).some(c => c.op === 'idle'), JSON.stringify((await cues()).slice(-2)));
  }

  if (part('second')) {
    await begin('2027-01-05T17:00:00'); await s(x => { x.actions.shareRosca({ tops: Array.from({ length: 16 }, (_, i) => (i % 2 ? 'fig' : 'pink')), found: true }); }); await clear();
    await open(); await look('again', 1000); ok('for fun', (await page.locator('.cz-host__say').textContent()).includes('puro gusto'));
    await s(x => { x.ui.home(); x.dev.setTime('2027-01-06T10:00:00'); }); await wait(400); await clear(); const before = await purse(), lucky = (await info()).lucky;
    await open(); await look('hello-2', 1000); await touch(btn('¡A la cocina!')); await until('same', 1); await look('same'); await touch(btn('¡Sí, igual!')); await wait(300); ok('as last time', (await view()).tops === '16');
    await bake(); ok('three at the table', (await view()).people === '3'); await look('cut-3', 500); await wrong(6); ok('halves are not thirds', (await words()).includes('somos tres'), await words()); await look('thirds-no', 300);
    await wait(stub ? 9200 : 12000); ok('it shines after a while', (await view()).glow === '1');
    await cutAll(); await look('name-3'); await nameIt(3); await hurry(); await until('people', 6); await until('ready', 1); await look('cut-6', 500); await cutAll(); await nameIt(6); await hurry();
    await until('phase', 'choose'); await any(); await until('seat', '*');
    // everybody, without hurrying one of them
    for (let n = 0; (await view()).phase === 'bite' && n < 9; n++) {
      const at = (await view()).seat; log(`seat ${at}`);
      if (at === '0') { await wait(450); await touch(page.locator('.s-reyes__bitebtn'), 800); await touch(page.locator('.s-reyes__bitebtn'), 600); if (!lucky) { for (let i = 0; i < 50 && !(await words()).startsWith('¡Pura miga'); i++) await wait(150); ok('only bread', (await words()).startsWith('¡Pura miga'), await words()); await look('crumbs', 200); } }
      else { await page.waitForSelector('.s-reyes__bubble p span', { timeout: 30000 }); if (await page.locator('.s-reyes__shout').count()) await look('theirs', 400); }
      await page.waitForFunction(at => { const d = document.querySelector('.s-reyes')?.dataset; return d?.phase !== 'bite' || d.seat !== at; }, at, { timeout: 30000 });
    }
    await until('phase', 'prize'); await look('prize-2', 1000); ok('ten pearls', (await purse()).pearls === before.pearls + 10); ok('as it was told', (await info()).dolls.length === (lucky ? 2 : 1));
    await touch(btn('Partir otra')); await until('phase', 'adorn'); ok('another one, at once', (await view()).same === '1'); await touch(btn('Volver')); await until('phase', 'hello'); await look('hello-kept', 700);
  }

  if (part('leave')) {
    await begin('2027-01-05T17:00:00'); await open(); await start(); await touch(btn('Sorpréndeme'), 1200); await touch(btn('Volver')); await until('phase', 'hello'); await look('kept', 700);
    await touch(btn('Seguir con mi rosca')); await until('phase', 'adorn'); ok('the toppings wait', (await view()).tops === '16'); await bake(); await cutAll(); await nameIt(2); await hurry(); await until('people', 4); await until('ready', 1); await finger('mark', 4); await until('made', '0 4 8'); await wait(100);
    // out of the screen altogether, and back
    await s(x => x.ui.home()); await wait(500); await open(); await touch(btn('Seguir con mi rosca')); await until('ready', 1); const v = await view(); ok('the bread waits as it was cut', v.made === '0 4 8' && v.people === '4', JSON.stringify(v)); ok('shown at once', (await cues()).some(c => c.op === 'bread' && c.cuts.join() === '0,4,8'));
    await cutAll(); await nameIt(4); await touch(btn('Volver')); await touch(btn('Seguir con mi rosca')); await until('phase', 'name'); await nameIt(4); await hurry(); await until('people', 8); await until('ready', 1); await cutAll(); await nameIt(8); await hurry(); await until('phase', 'choose');
    await any(); await until('seat', '*'); await touch(btn('Volver')); await touch(btn('Seguir con mi rosca')); await until('phase', 'choose'); await until('ready', 1); await any(); await until('seat', '*');
    while ((await view()).seat !== '0') { const at = (await view()).seat; await hurry(); await page.waitForFunction(at => document.querySelector('.s-reyes')?.dataset.seat !== at, at, { timeout: 30000 }).catch(() => {}); }
    await touch(btn('¡Muerde!'), 800); await touch(btn('¡Otra mordida!'), 0);
    // (gone the moment it is paid, before the card with the prize)
    for (let i = 0; i < 400 && !(await info()).dolls.length; i++) await wait(60);
    await s(x => x.ui.home()); await wait(500); await shot('left-with-the-prize');
    ok('they hear what it was', await page.locator('.k-toast').count() > 0 && (await info()).dolls.length === 1); await clear(); await open(); ok('nothing half-way', await btn('Seguir con mi rosca').count() === 0);
  }

  if (part('older')) {
    await begin('2027-01-08T17:00:00', ['grande', 'peque', 'peque']); await s(x => { const st = x.store.get(); x.actions.selectProfile(st.order.find(id => st.profiles[id].stage === 'grande')); }); await clear(); await open(); await start(); await touch(btn('Sorpréndeme'), 1300); await bake(); await look('sisters', 400);
    ok('nothing is read aloud', !(await said()).some(([, l]) => l === 'es'));
    await cutAll(); await look('names-en'); await nameIt(2); await hurry(); await until('people', 4); await until('ready', 1);
    ok('the sisters before the friends', (await cues()).filter(c => c.op === 'guests').at(-1).who.filter(w => w.look).length === 2); await cutAll(); await nameIt(4); await hurry(); await until('people', 8); await until('ready', 1);
    // a hurried finger: the next one while the knife is still in the bread
    const w = await wants(), t = Date.now(); await finger('mark', w[0]); await wait(60); await finger('mark', w[1]); await until('made', [0, 4, 8, 12, w[0], w[1]].sort((a, b) => a - b).join(' '), 9000); ok('a fast finger is not held back', Date.now() - t < (stub ? 2500 : 30000), `${Date.now() - t} ms`);
    await cutAll(); await nameIt(8); await hurry(); await until('quiz', 'many'); await look('many'); await touch(page.locator('[data-many="3"]')); await look('many-no', 400); await touch(page.locator('[data-many="2"]')); await until('quiz', 'right'); await look('many-right', 900);
    await hurry(); await page.waitForFunction(() => ['choose', 'bite'].includes(document.querySelector('.s-reyes')?.dataset.phase), null, { timeout: 240000 }); if ((await view()).phase === 'choose') await any(); await until('seat', '*'); const sib = await s(x => x.store.get().order.length); let seen = 0;
    while ((await view()).seat !== '0') { const at = (await view()).seat; await page.waitForSelector('.s-reyes__bubble p span', { timeout: 30000 }); if (Number(at) < sib && !seen++) await look('a-sister', 350); await hurry(); await page.waitForFunction(at => document.querySelector('.s-reyes')?.dataset.seat !== at, at, { timeout: 30000 }).catch(() => {}); }
    ok('a sister bites', seen > 0);
  }

  // (PLAIN=1: the stub's own ring, touched for real on the canvas)
  if (part('finger') && process.env.PLAIN) {
    await begin('2027-01-05T17:00:00'); await open(); await start(); for (let i = 0; i < 9; i++) { await finger('place', (i + 11) % 16); await wait(60); } ok('real touches land', (await view()).tops === '9', (await view()).tops); await touch(btn('¡Al horno!')); await until('ready', 1); await finger('mark', 8, 16); await until('phase', 'name'); await shot('finger');
  }

  if (part('season')) {
    await begin('2027-01-04T17:00:00'); ok('not on the 4th', !(await info()).open); await s(x => x.dev.setTime('2027-01-11T10:00:00')); await wait(300); ok('nor on the 11th', !(await info()).open);
  }
  const small = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight + 1); ok('no scrollbars', !small);
  if (fails.length) throw new Error(`${fails.length} failed: ${fails.join(' | ')}`);
}
