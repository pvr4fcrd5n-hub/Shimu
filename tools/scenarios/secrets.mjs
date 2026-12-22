// Secretos with real taps, by parts (each one starts a new game and takes well under a minute and a half).
//   PART=<part> node tools/play.mjs --port <p> [--stub] --scenario tools/scenarios/secrets.mjs --out <dir> [--preset phone|tablet|phone-land]
//   screens  (also with --stub)  nothing speaks of secrets before the first; the title's five letters; Lumi's sneeze;
//            the card; the notebook with riddles, "???" and ducks; every size of text and button
//   shimu    a duck, the dancing fountain, two wishes (paid, and the fish gives it back), the Moon, a screen that opens in the middle
//   boots    Don Pulpo: "Hoy no", eight boots, the dance, and his greeting
//   potions  the tiny door at both sizes, the giant's footprints, the double rainbow
//   coral    the shell's whisper        bosque   the polite house, the fairies, the sheep
//   cumbre   the snowman and the shooting stars
// The world's clock is moved by hand, so that a slow machine sees the same thing as a fast one.
export default async function ({ page, shot, tap, s, wait, log }) {
  const part = process.env.PART || 'screens', fails = [];
  const ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) fails.push(name); };
  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 120000 });
  await s(x => x.dev.newGame({ profiles: 1, names: ['Luna'] }));
  await wait(500);
  const patch = src => s((x, q) => { const st = structuredClone(x.store.get()); new Function('p', 'st', q)(st.profiles[st.activeProfile], st); x.store.replace(st); }, src);
  await patch('st.settings.seenTips.walk = true; p.wallet.pearls = 100; p.xp = 0');
  const info = () => s(x => { const st = x.store.get(), p = st.profiles[st.activeProfile]; return { pearls: p.wallet.pearls, stats: p.stats, inv: p.inventory, stack: x.ui.get?.().stack?.map(e => e.id) ?? [], book: x.selectors.secretBook(st, x.app.game.env(), st.activeProfile) }; });
  const text = () => page.evaluate(() => document.body.innerText);
  const pressed = name => page.getByRole('button', { name, exact: false }).first().isVisible().catch(() => false);
  /** Moves the world by hand from now on. */
  const hold = () => s(x => {
    const w = x.world, st = w.stage;
    if (window.__step) return;
    const loop = w.loop, r = st.renderer, draw = r.render.bind(r), raf = window.requestAnimationFrame.bind(window), pump = w.thumbs.pump.bind(w.thumbs);
    let now = performance.now(), quiet = false;
    r.render = (...q) => { if (!quiet) draw(...q); };
    w.thumbs.pump = ms => { const q = quiet; quiet = false; pump(ms); quiet = q; };
    window.requestAnimationFrame = f => (f === loop ? 0 : raf(f));
    cancelAnimationFrame(w.raf);
    window.__step = sec => { const n = Math.max(1, Math.round(sec / 0.05)); for (let i = 0; i < n; i++) { quiet = i < n - 1; now += 50; w.last = now - 50; loop(now); } };
  });
  const go = async sec => { await s((x, k) => { while (x.ui.get().moments.length) x.ui.nextMoment(); window.__step(k); }, sec); await wait(30); };
  const at = async (x, z) => { await s((q, p) => q.dev.teleport(p.x, p.z), { x, z }); await go(0.6); };
  const hour = h => s((x, v) => x.world.setClock({ mode: 'fixed', hour: v }), h);
  const fly = async id => { await s((x, i) => x.dev.fly(i), id); for (let k = 0; k < 400; k++) { if (await s((x, i) => { window.__step?.(0.1); return x.world.island() === i && x.ui.state().worldReady && !x.ui.state().curtain; }, id)) break; await wait(100); } await wait(700); };
  const gesture = async name => { await tap('Gestos', { after: 260 }); await tap(name, { after: 60 }); };
  const seen = async id => ((await info()).stats['sec:' + id] ?? 0);
  /** Goes on until the secret is counted. */
  const until = async (id, was, max) => { for (let t = 0; t < max; t += 1) { await go(1); if ((await seen(id)) > was) return t + 1; } return 0; };

  const layout = async (name, root) => {
    const bad = await page.evaluate(sel => {
      const out = [], el = document.querySelector(sel);
      if (!el) return ['not on the screen'];
      for (const b of [...el.querySelectorAll('button'), ...(el.matches('button') ? [el] : [])]) {
        const r = b.getBoundingClientRect(), n = (b.getAttribute('aria-label') || b.textContent).slice(0, 24);
        if (!r.width) continue;
        if (Math.min(r.width, r.height) < 51.5) out.push(`${n} is ${Math.round(r.width)}x${Math.round(r.height)}`);
        if (r.left < -0.5 || r.right > innerWidth + 0.5) out.push(`${n} is cut`);
      }
      for (const e of el.querySelectorAll('*')) {
        if (![...e.childNodes].some(c => c.nodeType === 3 && c.data.trim()) || e.closest('[aria-hidden="true"], .u-sr-only') || !e.getBoundingClientRect().width) continue;
        if (parseFloat(getComputedStyle(e).fontSize) < 16.9) out.push(`small text "${e.textContent.slice(0, 20)}"`);
        if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline') out.push(`cut text "${e.textContent.slice(0, 20)}"`);
      }
      return out;
    }, root);
    ok(`layout: ${name}`, bad.length === 0, bad.join(' · '));
  };

  if (part === 'screens') {
    ok('nothing says that there are secrets', !/secreto|patito/i.test(await text()));
    await tap('Álbum', { after: 900 });
    ok('nor in the Álbum', !/secreto|patito/i.test(await text()));
    await s(x => x.ui.home()); await wait(500);
    // the title: five letters in order, for whoever enters next
    await s(x => x.ui.open('title', { reason: 'switch' })); await wait(1200);
    for (const l of ['S, do', 'i, mi', 'S, do', 'h, re', 'i, mi', 'm, fa', 'u, sol']) await tap(l, { after: 200 });
    await wait(1500);
    ok('the logo dances', await page.locator('.lsing.is-dancing').count() === 1);
    await shot('title-dance');
    ok('it belongs to nobody yet', (await seen('titulo')) === 0);
    await tap('Luna', { after: 1500 });
    ok('and it counts for who enters', (await seen('titulo')) === 1);
    ok('the card is there', await page.locator('.sx-card').isVisible());
    await wait(500); await shot('card'); await layout('card', '.sx-card');
    const pearls = (await info()).pearls;
    ok('it paid once', pearls === 125, String(pearls));
    // Lumi
    const lumi = page.locator('.lt__star').first();
    for (let i = 0; i < 6; i++) await tap(lumi, { after: 130 });
    ok('six tickles are only tickles', (await page.locator('.lt__say').count()) === 0);
    await tap(lumi, { after: 900 }); await shot('lumi-a');
    await wait(1100); await shot('lumi-sneeze'); await wait(1200); await shot('lumi-dizzy');
    await wait(2300);
    ok('the sneeze counts', (await seen('lumi')) === 1);
    // the notebook, from the card
    const next = page.locator('.sx-card', { hasText: 'Estornudo' });
    ok('the next card came after the first', await next.waitFor({ timeout: 12000 }).then(() => true, () => false));
    await tap(next, { after: 1200 });
    ok('the card opens the notebook', await page.locator('.nb').isVisible());
    await shot('notebook'); await layout('notebook', '.nb');
    let b = (await info()).book;
    ok('the names of the four parts are whole', await page.evaluate(() => [...document.querySelectorAll('.k-tab')].every(t => t.scrollWidth <= t.clientWidth + 1)));
    ok('three riddles, of open islands', b.next.length === 3 && (await page.locator('.nb__riddle').count()) === 3);
    ok('and the rest are "???"', b.found.length === 2 && b.hidden === 10 && (await page.locator('.nb__hidden span').count()) === 10);
    await patch("for (const d of ['capitan','lector','hongo','luna']) p.stats['duck:'+d]=1; p.stats['sec:boots']=3; p.islands.unlocked=['shimu','coral']; for (const i of ['fuente','deseo','luna','raton','pulpo'].slice(0,4)) p.stats['sec:'+i]=1");
    await wait(900); await shot('notebook-more'); await layout('notebook, more', '.nb');
    ok('Don Pulpo\'s pile is counted', /3 de 8 botas/.test(await page.locator('.nb').innerText()));
    await tap(page.getByRole('tab', { name: /Patitos/ }), { after: 900 }); await shot('ducks'); await layout('ducks', '.nb');
    ok('ducks of closed islands say so', (await page.locator('.nb__duck', { hasText: 'aún no abres' }).count()) === 4);
    await s(x => x.ui.home()); await wait(400);
    await tap('Gestos', { after: 400 }); await shot('gestures'); await layout('gestures', '.sx-gest');
  } else {
    await hold(); await go(1);
  }

  if (part === 'shimu') {
    await at(3, 20.6); await go(1); await shot('duck'); await go(4.5);
    ok('the Pato Capitán is found', (await info()).stats['duck:capitan'] === 1); await shot('duck-card');
    await at(0.9, 0.9); await go(1);
    await gesture('Bailar'); await go(5); await shot('fountain');
    ok('the fountain dances for twelve seconds', (await until('fuente', 0, 12)) > 4);
    const p0 = (await info()).pearls;
    await go(3);
    await tap('Echar una perla', { after: 60 }); await go(3); await shot('wish-fish');
    ok('the first wish counts', (await until('deseo', 0, 8)) > 0);
    let i = await info();
    ok('the fish gave the pearl back', i.pearls === p0 + 25, `${p0} → ${i.pearls}`);
    await go(2); await tap('Echar una perla', { after: 60 }); await go(4); await shot('wish-bubbles'); await until('deseo', 1, 12);
    i = await info();
    ok('the second costs one and pays nothing', i.pearls === p0 + 24 && i.stats['sec:deseo'] === 2, String(i.pearls));
    // a screen in the middle: the dance ends quietly and is not counted
    await go(2); await gesture('Bailar'); await go(2);
    await tap('Mochila', { after: 500 }); await go(1);
    ok('a screen ends it', !(await s(x => x.world.secrets.busy)));
    await s(x => x.ui.home()); await wait(400); await go(1);
    ok('and it did not count', (await seen('fuente')) === 1);
    await hour(21.5); await at(0, 28.4); await go(1.5); await shot('moon');
    for (let k = 0; k < 3; k++) {
      const m = await s(x => { const c = x.world.debug.stage().camera, v = c.position.clone().set(-2.3, 0.05, 29.2).project(c); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; });
      await page.touchscreen.tap(m.x, m.y); await wait(60); await go(0.5);
    }
    await go(2.4); await shot('moon-wink');
    ok('the Moon keeps the secret', (await until('luna', 0, 6)) > 0);
  }

  if (part === 'boots') {
    await patch('p.inventory.f_boot = 9');
    await at(0, 26.6); await go(3); await wait(900); await shot('asks');
    ok('a tentacle asks for the boot', /¿Me la regalas\?/.test(await text()));
    await layout('the question', '.sx-ask');
    await tap('Hoy no', { after: 60 }); await go(3);
    ok('"Hoy no" costs nothing', (await info()).inv.f_boot === 9);
    for (let n = 1; n <= 8; n++) {
      await at(0, 17); await go(1); await at(0, 26.6); await go(2.6); await wait(700);
      await tap('Sí', { after: 60 }); await go(3); if (n === 1 || n === 3) await shot(`boot-${n}`);
      await go(4);
      const i = await info();
      if (i.stats['sec:boots'] !== n || i.inv.f_boot !== 9 - n) { ok(`boot ${n}`, false, JSON.stringify([i.stats['sec:boots'], i.inv.f_boot])); break; }
    }
    ok('eight boots, one each time', (await info()).stats['sec:boots'] === 8);
    ok('it counts only when he has danced', (await seen('pulpo')) === 0);
    await go(1); await shot('octopus-out'); await go(4.5); await shot('octopus-dance');
    ok('Don Pulpo dances', (await until('pulpo', 0, 24)) > 0);
    ok('the ninth boot is still in the Mochila', (await info()).inv.f_boot === 1);
    await at(0, 17); await go(1); await at(0, 26.6); await go(3); await shot('greets');
    ok('nobody asks any more', !/¿Me la regalas\?/.test(await text()));
  }

  if (part === 'potions') {
    await at(-11.2, -10.6); await go(1);
    await tap('Tocar', { after: 60 }); await go(1.6); await wait(400); await shot('no-fit');
    ok('at normal size: «¡No cabes!»', /No cabes/.test(await text()));
    ok('which is not the secret', (await seen('raton')) === 0);
    const drink = async i => { await s((x, q) => { x.actions.stopPotion(); x.dev.give({ items: [{ item: q, qty: 1 }] }); x.actions.drinkPotion(q); }, i); await wait(60); await go(1.6); };
    await go(4); await at(-7, -7); await drink('po_chiquita'); await at(-11.1, -10.95); await go(9.5); await shot('tea');
    ok('tea with Migaja', (await until('raton', 0, 14)) > 0);
    ok('and a chair of hers', (await info()).inv.fu_mouse_chair === 1);
    await at(-7, 14); await drink('po_grandota'); await at(-9, 18.6);
    await page.keyboard.down('d'); await go(3.4); await page.keyboard.up('d'); await go(3.6); await shot('crab');
    ok('the crab has something to say', (await until('huella', 0, 8)) > 0);
    await at(0, 24); await drink('po_arcoiris'); await at(0, 28.6); await gesture('Bailar'); await go(5.4); await shot('rainbow'); await go(2.2); await shot('slide');
    ok('two rainbows and a fish', (await until('arcoiris', 0, 9)) > 0);
  }

  if (part === 'coral') {
    await fly('coral'); await go(1);
    await at(1.2, -11.6); await go(1); await tap('Escuchar', { after: 60 }); await go(4); await wait(1600); await shot('whisper');
    const said = await page.locator('.sx-say .u-sr-only').innerText().catch(() => '');
    const riddles = (await s(x => x.app.game.data.secrets.secrets.map(q => q.riddle)));
    ok('it whispers a riddle not found yet', riddles.some(r => said.includes(r)), said);
    ok('the shell counts', (await until('concha', 0, 8)) > 0);
    await go(2); await tap('Escuchar', { after: 60 }); await go(4);
    const again = await page.locator('.sx-say .u-sr-only').innerText().catch(() => '');
    ok('the next time, another one', !!again && again !== said, again);
  }

  if (part === 'bosque') {
    await fly('bosque'); await go(1);
    await at(-12.4, -5.2); await go(1);
    for (let k = 1; k <= 3; k++) { await tap('Tocar', { after: 60 }); await go(2.2); await wait(300); if (k < 3) { ok(`knock ${k} is not enough`, (await seen('ocupado')) === 0); await go(1); } }
    await go(3.4); await shot('hand');
    ok('a tiny hand with a flower', (await until('ocupado', 0, 7)) > 0);
    await at(14.6, -15.2); await go(1); await gesture('Bailar'); await go(5); await shot('fairies');
    ok('the fairies dance', (await until('hadas', 0, 10)) > 0);
    await at(-12.6, 8); await go(1); await gesture('Sentarse'); await go(4.5);
    ok('the sheep wait six seconds', !(await s(x => x.world.secrets.busy)));
    await go(4.6); await shot('sheep');
    ok('ten sheep', (await until('borregos', 0, 22)) > 0);
    await shot('sheep-ten');
  }

  if (part === 'cumbre') {
    await fly('cumbre'); await go(1);
    await at(5, -2.6); await go(1); await gesture('Saludar'); await go(2); await shot('snowman-waves'); await go(5.4); await shot('snowman-bird');
    ok('the snowman waves back', (await until('muneco', 0, 8)) > 0);
    await at(12.8, 2.8); await go(1); await gesture('Sentarse'); await go(3);
    ok('no stars by day', !(await s(x => x.world.secrets.busy)));
    await hour(21.5); await go(6.5); // (still sitting there when the night falls)
    await shot('stars');
    ok('a rain of stars', (await until('estrellas', 0, 10)) > 0);
  }

  log(fails.length ? `FAILED: ${fails.join(' | ')}` : `all good (${part})`);
  if (fails.length) process.exitCode = 1;
}
