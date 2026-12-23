/**
 * La abejita que deletrea: from the hive on the island into the garden, a jar spelled letter by letter (a real finger on
 * a flower, a wrong flower, the rest with the keyboard), its card, the next jar, and with CONTEST=1 the Gran Concurso.
 * LEVEL=<n> starts with that jar; FAST=1 takes no pictures between words.
 */
export default async function ({ page, s, shot, wait, log, tap }) {
  const until = async (fn, arg, ms = 30000) => { await page.waitForFunction(fn, arg, { timeout: ms, polling: 100 }); };
  const phase = () => page.evaluate(() => document.querySelector('.s-abeja')?.dataset.phase ?? null);
  const level = Number(process.env.LEVEL ?? 1), contest = !!process.env.CONTEST, fast = !!process.env.FAST;
  const said = []; await page.exposeFunction('__said', q => { said.push(q); });
  await s(async x => { await x.dev.newGame({ profiles: 2, names: ['Luna', 'Sol'] }); x.ui.home(); });
  await wait(600);
  await page.evaluate(() => { const a = window.__shimu.app.audio, say = a.say.bind(a); a.say = (t, l, o) => { void window.__said(`${l}${o?.who ? ' ' + o.who : ''}: ${t}`); return say(t, l, o); }; });
  const clear = async () => { for (let i = 0; i < 14 && await s(x => x.ui.get().moments.length); i++) { await s(x => x.ui.nextMoment()); await wait(150); } };
  await page.evaluate(() => { window.__beeOpen = 0; window.__shimu.world.on('beeMoment', m => { if (m === 'open') window.__beeOpen++; }); });
  await clear();

  // the hive on the island
  if (!contest && level === 1) {
    await s(x => { x.world.setClock({ mode: 'fixed', hour: 10.5 }); x.world.teleport({ x: 14.1, z: -6.4 }); }); await wait(2600); await shot('00-hive');
    const near = await s(x => x.ui.get().near?.target); log('near', JSON.stringify(near));
    if (near?.id !== 'sh_bee') throw new Error('the hive is not what is near');
    await s(x => x.world.useNearest()); // the button of the HUD
  } else await s((x, l) => x.dev.bee(l), contest ? 'concurso' : level);
  await until(() => document.querySelector('.s-abeja') && window.__shimu.ui.get().curtain === null && !!window.__shimu.world.spelling);
  await wait(1500);
  if (!contest && level === 1) { await shot('01-shelf'); await tap('¡A deletrear!'); }

  /** Where flower `i` is on the screen. */
  const flower = i => page.evaluate(k => { const w = window.__shimu.world, f = w.spelling.flowers[k]; const v = f.root.position.clone(); f.root.parent.updateWorldMatrix(true, false); (f.head ?? f.root).getWorldPosition(v); v.project(w.stage.camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; }, i);
  const turnNow = () => page.evaluate(() => { const g = window.__shimu.world.spelling; return { word: g.word, petals: g.petals ?? null }; });
  const n = contest ? 8 : 5;
  for (let w = 0; w < n; w++) {
    await until(k => document.querySelector('.s-abeja')?.dataset.at === String(k), w);
    await until(k => window.__beeOpen === k + 1, w);
    await wait(fast ? 250 : 900);
    const t = await turnNow();
    if (!fast || w === 0) await shot(`w${w}-open-${t.word}`);
    for (let k = 0; k < t.word.length; k++) {
      if (w === 0 && k === 0) {
        const petals = await page.evaluate(() => window.__shimu.world.spelling.flowers.map(f => f.letter ?? f.l ?? null));
        const right = petals.indexOf(t.word[0]), wrong = petals.findIndex(l => l && !t.word.includes(l));
        log('petals', JSON.stringify(petals), 'right', right, 'wrong', wrong);
        if (wrong >= 0) { const p = await flower(wrong); await page.touchscreen.tap(p.x, p.y); await wait(700); await shot('wrong'); }
        const p = await flower(right); log('touch', JSON.stringify(p)); await page.touchscreen.tap(p.x, p.y); await wait(300);
        continue;
      }
      await page.keyboard.press(t.word[k]); await wait(fast ? 60 : 260);
      if (w === 0 && k === 1) await shot('carrying');
    }
    await until(() => !!document.querySelector('.s-abeja__chip'), undefined, 20000);
    if (!fast || w === 0) { await wait(700); await shot(`w${w}-done`); }
    log(`${t.word}: "${await page.locator('.s-abeja__chip').innerText().catch(() => '')}"`.replace(/\n/g, ' '));
  }
  await until(() => document.querySelector('.s-abeja')?.dataset.phase === 'end', undefined, 40000); await wait(2600); await shot('end');
  const p = await s(x => { const g = x.store.get(), q = g.profiles[g.activeProfile]; return { bee: Object.fromEntries(Object.entries(q.stats).filter(([k]) => k.includes('bee'))), have: Object.keys(q.inventory).filter(k => /honey|comb/.test(k)) }; });
  log('saved', JSON.stringify(p));
  if (contest ? !p.bee['bee:contest'] : p.bee['game:bee'] !== level) throw new Error('the jar was not written down');
  log('said', JSON.stringify(said.slice(0, 26)));
  if (contest) { await tap('Ver frascos'); await until(() => document.querySelector('.s-abeja')?.dataset.phase === 'shelf'); await wait(1800); await shot('shelf-full'); }
  await tap('Salir'); await until(() => !document.querySelector('.s-abeja') && window.__shimu.ui.get().curtain === null, undefined, 15000); await wait(700); await clear(); await shot('back');
  if (await phase()) throw new Error('still in the garden');
}
