/**
 * La abejita que deletrea, held to its rules without 3D (run it with --stub): fingers and keys faster than the bee, a key held
 * down, leaving at bad moments, another player, a level-up in the middle, the contest closed and open, no voice.
 * It checks that nothing stays stuck, that nothing goes on after leaving, and that a round is told exactly once.
 */
export default async function ({ page, s, wait, log }) {
  const bad = [];
  const check = (ok, what) => { log(ok ? 'ok  ' : 'BAD ', what); if (!ok) bad.push(what); };
  const until = async (fn, arg, ms = 6000) => { try { await page.waitForFunction(fn, arg, { timeout: ms, polling: 40 }); return true; } catch { return false; } };
  const phase = () => page.evaluate(() => document.querySelector('.s-abeja')?.dataset.phase ?? null);
  const inPhase = (p, ms) => until(q => (document.querySelector('.s-abeja')?.dataset.phase ?? null) === q && window.__shimu.ui.get().curtain === null, p, ms);
  const press = name => page.getByRole('button', { name }).first().click({ timeout: 4000 });
  const fresh = async () => { await s(async x => { x.ui.home(); await x.dev.newGame({ profiles: 2, names: ['Luna', 'Sol'] }); x.ui.home(); x.app.ui.set({ moments: [], curtain: null }); }); await wait(500); await page.evaluate(() => { window.__opens = 0; window.__won.length = 0; }); };
  const enter = async lv => { await s((x, l) => { if (l === null) x.app.ui.open('bee', {}); else x.dev.bee(l); }, lv ?? null); };
  /** The word on the comb, once its flowers are open. */
  const word = async n => { await until(k => window.__opens >= k, n); return page.evaluate(() => window.__shimu.world.log.filter(l => l.startsWith('bee word ')).pop().slice(9)); };
  /** All the letters at once, as fast as the page can take them. */
  const spell = w => page.evaluate(q => { for (const c of q) window.dispatchEvent(new KeyboardEvent('keydown', { key: c, bubbles: true, cancelable: true })); }, w);
  const round = async (n, from = 0) => { for (let i = from; i < n; i++) { await spell(await word(i + 1)); if (!await until(k => window.__opens >= k || document.querySelector('.s-abeja')?.dataset.phase === 'end', i + 2)) return false; } return inPhase('end'); };
  const stats = () => s(x => { const g = x.store.get(), q = g.profiles[g.activeProfile]; return q.stats; });
  const quiet = () => s(x => { const u = x.app.ui.get(); return !u.cover && !u.tune && u.curtain === null && !u.stack.length; });

  await fresh().catch(() => undefined);
  await page.evaluate(() => {
    const x = window.__shimu, a = x.app.audio;
    window.__opens = 0; window.__won = []; window.__said = []; window.__input = null;
    x.world.on('beeMoment', m => { if (m === 'open') window.__opens++; });
    const input = x.world.setInputEnabled.bind(x.world); x.world.setInputEnabled = v => { window.__input = v; input(v); };
    const win = x.app.actions.winBee; x.app.actions.winBee = (l, m) => { const r = win(l, m); window.__won.push([l, m, r.ok]); return r; };
    for (const k of ['say', 'bee']) { const f = a[k].bind(a); a[k] = (...q) => { window.__said.push(String(q[0])); return f(...q); }; }
  });

  // 0. the way in from the hive counts as the visit of its Aventura
  await fresh(); await page.evaluate(() => { const x = window.__shimu, f = x.app.actions.visitSpot; window.__spots = []; x.app.actions.visitSpot = id => { window.__spots.push(id); return f(id); }; x.world.fire('interact', { target: { kind: 'spot', id: 'sh_bee', service: 'bee' } }); });
  check(await inPhase('shelf'), 'the hive opens the shelf behind the clouds');
  check((await page.evaluate(() => window.__spots)).includes('sh_bee'), 'and is the visit that its Aventura asks for');
  await press('Salir'); await inPhase(null); await wait(400);

  // 1. every letter in the same instant, and the rounds follow each other
  await fresh(); await enter(1); await inPhase('play');
  check(await round(5), 'five words, each spelled in one instant, end the round');
  check(JSON.stringify(await page.evaluate(() => window.__won)) === '[[1,0,true]]', 'the round was told once');
  // 2. a card that waits (a level went up) does not take the flowers from the finger
  await s(x => { const g = x.store.get(); x.app.ui.pushMoment({ type: 'level_up', profile: g.activeProfile, level: 2, reward: {} }); });
  await press('Al frasco 2'); await word(6);
  check(await page.evaluate(() => window.__input) === true, 'fingers reach the flowers while a celebration waits');
  check(!await page.evaluate(() => !!document.querySelector('.h-moment, [class*="h-moment"]')), 'the celebration does not open over the game');
  await spell((await word(6))[0]);
  // 3. Escape twice in the middle
  await page.keyboard.press('Escape'); await wait(60); await page.keyboard.press('Escape');
  await until(() => !window.__shimu.ui.get().stack.length); await wait(700);
  check(await quiet(), 'left in the middle: no screen, cover, tune or curtain');
  check((await stats())['game:bee'] === 1, 'a round left half-way was not told');
  await s(x => x.app.ui.set({ moments: [] }));

  // 4. a key held down is one letter
  await fresh(); await enter(1); let w = await word(1);
  await page.evaluate(c => { for (let i = 0; i < 25; i++) window.dispatchEvent(new KeyboardEvent('keydown', { key: c, repeat: i > 0, bubbles: true, cancelable: true })); }, w[0]);
  await spell(w.slice(1)); await round(5, 1);
  check((await page.evaluate(() => window.__won))[0]?.[1] === 0, 'a key held down is not a rain of wrong flowers');

  // 5. leaving with the last word still being told: the jar is theirs, once, and nothing is heard later
  await press('Otra vez').catch(() => press('Al frasco 2')); for (let i = 6; i < 10; i++) { await spell(await word(i)); await until(k => window.__opens >= k, i + 1); }
  await spell(await word(10)); await page.keyboard.press('Escape');
  await until(() => !window.__shimu.ui.get().stack.length); await wait(400); await page.evaluate(() => { window.__said.length = 0; }); await wait(2600);
  check((await page.evaluate(() => window.__won)).length === 2 && (await stats())['game:bee'] === 2, 'left while the last word is told: told once and kept');
  check(await quiet() && !(await page.evaluate(() => window.__said.length)), 'and nothing is heard after leaving');

  // 6. Android's back
  await enter(1); await word(11); await page.evaluate(() => history.back()); await until(() => !window.__shimu.ui.get().stack.length); await wait(700);
  check(await quiet(), "Android's back leaves behind the curtain");

  // 7. the contest: Escape while the sky changes, and again while the clouds open: it must go on or leave, never stay empty
  await fresh(); await s(x => { for (let l = 1; l <= 10; l++) x.actions.winBee(l, 0); x.app.ui.set({ moments: [] }); });
  await enter(); await inPhase('shelf'); await wait(1200);
  await page.locator('.s-abeja__contest').click(); await page.evaluate(() => { window.__opens = 0; }); await press('¡A deletrear!');
  await until(() => document.querySelector('.s-abeja')?.dataset.phase === 'play'); await page.keyboard.press('Escape');
  check(await until(() => window.__opens > 0 || !window.__shimu.ui.get().stack.length, undefined, 5000), 'back while the lights come on does not leave an empty garden');
  if (!await s(x => x.ui.get().stack.length)) { await enter('concurso'); }
  check(await round(8), 'the contest is won');
  check((await stats())['bee:contest'] === 3, 'its stars are kept');
  check(await page.evaluate(() => window.__shimu.app.ui.get().tune) === 'abejaConcurso', 'its tune plays');
  await press('Ver frascos'); check(await inPhase('shelf'), 'back to the shelf');
  // 8. another player while the sky changes
  await wait(500); await press('¡A deletrear!'); await wait(150);
  await s(x => { const g = x.store.get(); x.actions.selectProfile(Object.keys(g.profiles).find(p => p !== g.activeProfile)); });
  await until(() => !window.__shimu.ui.get().stack.length); await wait(1600);
  check(await quiet(), 'another player while the sky changes: no tune, cover or curtain is left behind');
  await page.evaluate(() => { window.__said.length = 0; }); await wait(1600);
  check(!(await page.evaluate(() => window.__said.length)), 'and nobody speaks for a game that is closed');
  // 9. closed contest, jar 10 again, and a number from a newer version
  check(await s(x => !x.actions.winBee('concurso', 0).ok), 'the contest is closed for who has no jars');
  await enter(); await inPhase('shelf'); await wait(500); check(!await page.locator('.s-abeja__contest').count(), 'and it is not on the shelf'); await press('Salir'); await inPhase(null);
  await enter(10); await wait(300); await page.evaluate(() => { window.__opens = 0; }); await wait(700);
  check(await round(5), 'jar 10 is filled'); check(await page.getByText('¡Se abrió el Gran Concurso!').count() === 1, 'the contest opens, and it is told');
  await press('Otra vez'); check(await until(() => window.__opens >= 6), '"Otra vez" plays jar 10 again');
  await press('Salir'); await inPhase(null); await wait(500);
  check(await quiet(), 'nothing is left behind at the end');
  // 10. no voice at all
  await s(x => { x.app.audio.say = () => false; }); await enter(1); await page.evaluate(() => { window.__opens = 0; }); await wait(300);
  check(await round(5), 'a round goes on when nobody speaks');
  if (bad.length) throw new Error(`${bad.length} wrong: ${bad.join(' | ')}`);
}
