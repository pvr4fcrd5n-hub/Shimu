// Boliche de Cuarzo, whole: the card, five turns with a wrong answer, the end, the next level, and a level of two rolls.
//   node tools/play.mjs --port <p> --scenario tools/scenarios/bowling.mjs --out <dir> --stub [--preset phone|tablet|phone-land]
// Without --stub it is the short one in 3D: the card, aiming with a finger, two turns with their questions, and out.
// CALM=1 asks for less movement; BIG=1 plays as the older sister, at LEVEL (1 … 10); WRONG = how many go wrong (1).
import { layoutFaults } from './laguna-layout.mjs';

export default async function ({ page, shot, tap, s, wait, log }) {
  const fails = [], ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) fails.push(name); };
  const stub = page.url().includes('stub=1'), level = Number(process.env.LEVEL ?? 1), wrongs = Number(process.env.WRONG ?? 1);
  if (process.env.CALM) await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 120000 });
  await s(async (x, stage) => { x.dev.newGame({ profiles: 2, names: ['Luna', 'Sol'], stages: [stage, 'peque'] }); x.ui.home(); await x.world.loadIsland('numeros', { instant: true }); }, process.env.BIG ? 'grande' : 'peque');
  if (level > 1) for (let i = 1; i < level; i++) await s((x, n) => x.app.actions.finishBowling({ level: n, right: 5, pins: 5 }), i);
  await s(x => { window.__sounds = []; const f = x.app.audio.sfx.bind(x.app.audio); x.app.audio.sfx = (n, o) => { window.__sounds.push(n); return f(n, o); }; });
  const view = () => page.evaluate(() => ({ ...document.querySelector('.s-bowl')?.dataset }));
  const until = (k, v, ms = 90000) => page.waitForFunction(([k, v]) => document.querySelector('.s-bowl')?.dataset[k] === v, [k, v], { timeout: ms });
  const info = () => s(x => { const st = x.store.get(), pid = st.activeProfile, i = x.selectors.bowling(st, x.app.game.env(), pid); return { best: i.best, level: i.game.level, wins: i.wins, stage: i.stage, pearls: st.profiles[pid].wallet.pearls }; });
  const layout = async name => { const bad = await layoutFaults(page, '.s-bowl', { skip: '.s-bowl__levels button' }); ok(`layout: ${name}`, bad.length === 0, bad.join(' · ')); };
  const finger = async (from, to, y) => { const v = page.viewportSize(); await page.mouse.move(v.width * from, v.height * y); await page.mouse.down(); for (let i = 1; i <= 4; i++) await page.mouse.move(v.width * (from + ((to - from) * i) / 4), v.height * y); await wait(500); };

  await s(x => x.ui.open('bowling', {})); await until('phase', 'card'); await wait(stub ? 900 : 7000);
  await layout('the card'); await shot('card');
  const before = await info();
  log(`plays as ${before.stage}`);
  await tap('¡A jugar!', { after: 300 });

  /** One question: the right answer, or another one. */
  const answer = async (good, name) => {
    await until('step', 'ask'); await wait(stub ? 500 : 2500);
    if (name) { await shot(`${name}-ask`); await layout(`the question ${name}`); }
    const v = await view(), n = good ? Number(v.right) : (Number(v.right) + 1) % 3;
    await page.locator('.s-bowl__options button').nth(n).click(); await wait(good ? 420 : 3600);
    if (name) { await shot(`${name}-${good ? 'right' : 'wrong'}`); await layout(`the answer ${name}`); }
    if (!good) await tap('Seguir', { after: 200 });
  };
  if (!stub) {
    await until('step', 'aim'); await wait(1500); await shot('aim'); await layout('the lane');
    await finger(0.5, 0.42, 0.55); await shot('finger'); await page.mouse.up();
    await until('step', 'roll', 20000).catch(() => {}); await wait(1500); await shot('roll');
    await page.waitForFunction(() => ['ask', 'done', 'set'].includes(document.querySelector('.s-bowl')?.dataset.step), null, { timeout: 90000 }); await shot('fell');
    log(`fell ${(await view()).fell}`);
    if ((await view()).turn === '0') await answer(false, 'first');
    await until('step', 'aim'); await tap('¡Rueda!', { after: 400 }); ok('the button rolls him', (await view()).step === 'roll');
    await page.waitForFunction(() => document.querySelector('.s-bowl')?.dataset.step !== 'roll', null, { timeout: 90000 }); await wait(500);
    log(`fell ${(await view()).fell}`); await shot('second');
    const heard = await page.evaluate(() => [...new Set(window.__sounds.filter(n => n.startsWith('bowl')))]);
    ok('it sounds', ['bowlCurl', 'bowlStand', 'bowlStop'].every(n => heard.includes(n)), heard.join());
    await tap('Salir del juego', { after: 1500 }); await until('phase', 'card'); await tap('Volver a la isla', { after: 3000 }); await shot('island');
    const out = await s(x => ({ stack: x.ui.get().stack.length, cover: x.ui.get().cover }));
    ok('leaving half-way pays nothing and gives the island back', out.stack === 0 && !out.cover && (await info()).pearls === before.pearls, JSON.stringify(out));
    if (fails.length) throw new Error(`${fails.length} checks failed: ${fails.join(' | ')}`);
    return;
  }

  // ── a whole game ──
  const game = async (tag, bad) => {
    for (let t = 0, asked = 0; t < 5; t++) {
      await until('turn', String(t));
      for (;;) {
        await page.waitForFunction(() => ['aim', 'ask'].includes(document.querySelector('.s-bowl')?.dataset.step), null, { timeout: 20000 });
        if ((await view()).step === 'ask') break;
        if (t === 0 && !(await view()).fell) { await shot(`${tag}-aim`); await layout('the lane'); }
        await tap('¡Rueda!', { after: 1150 });
        const v = await view();
        if (t === 1 || v.step === 'set') { await shot(`${tag}-turn${t + 1}`); }
        if (v.step === 'done') { await page.waitForFunction(k => { const d = document.querySelector('.s-bowl')?.dataset; return d.step === 'ask' || d.turn !== k || d.phase === 'end'; }, String(t)); if ((await view()).step !== 'ask') break; }
      }
      if ((await view()).step === 'ask') { const good = asked >= bad; await answer(good, asked < bad + 1 ? `${tag}-q${t + 1}` : ''); asked++; }
      if (t < 4) await until('turn', String(t + 1));
    }
    await until('phase', 'end'); await wait(1100); await shot(`${tag}-end`); await layout('the end');
  };
  await game('one', wrongs);
  const after = await info();
  if (wrongs <= 1) {
    ok('the level is won and pays what it says', after.wins === before.wins + 1 && (level > 1 || (after.pearls - before.pearls === 5 && (await page.locator('.cz-got').innerText()).includes('+5'))), JSON.stringify(after));
    if (level < 10) {
      await tap('Siguiente nivel', { after: 400 }); await until('level', String(level + 1));
      if (level === 1) { await game('two', 0); }
    }
  } else { ok('the level is not won, and it can be tried again', after.wins === before.wins); await tap('Otra partida', { after: 400 }); }
  const total = await info();
  if ((await view()).phase === 'end') await tap('Salir', { after: 900 }); else { await page.keyboard.press('Escape'); await until('phase', 'card'); await shot('card-again'); await tap('Volver a la isla', { after: 900 }); }
  const out = await s(x => ({ stack: x.ui.get().stack.length, cover: x.ui.get().cover }));
  ok('the island is as it was', out.stack === 0 && !out.cover && total.best > 0, JSON.stringify({ ...out, ...total }));
  if (fails.length) throw new Error(`${fails.length} checks failed: ${fails.join(' | ')}`);
}
