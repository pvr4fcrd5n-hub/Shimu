// Who crosses the sky: the sleigh on the night of the 24th of December and the three Kings on that of the 5th of January; a finger on
// them, and nobody on any other night, by day, or over a screen. Needs the real world (no --stub).
//   node tools/play.mjs --port <p> --scenario tools/scenarios/visitas.mjs --out <dir> [--preset phone|tablet|phone-land]
// ONLY=sleigh,kings,nobody: some parts. ISLAND=coral: on another island.
export default async function ({ page, shot, s, wait, log }) {
  const fails = [], ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) fails.push(name); };
  const only = (process.env.ONLY || undefined)?.split(','), part = p => !only || only.includes(p), island = process.env.ISLAND;
  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 120000 });
  const start = async (when, hour) => {
    await s(async (x, [when, hour, island]) => {
      await x.dev.newGame({ profiles: 1, names: ['Luna'] });
      x.dev.setTime(when);
      for (let i = 0; i < 30; i++) x.ui.nextMoment();
      x.actions.setBeat?.('done'); x.actions.devGrant({ stars: 300 });
      if (island) x.actions.travel(island);
      x.ui.home(); for (let i = 0; i < 40; i++) x.ui.nextMoment();
      x.world.setClock({ mode: 'fixed', hour });
      if (!window.__sky) { window.__sky = []; x.world.on('visitor', e => window.__sky.push(e.what)); window.__bells = []; const v = x.app.audio.visitor.bind(x.app.audio); x.app.audio.visitor = n => { window.__bells.push(n); return v(n); }; }
      window.__sky.length = 0; window.__bells.length = 0;
    }, [when, hour, island]);
  };
  const came = (what, ms = 150000) => page.waitForFunction(w => window.__sky.includes(w), what, { timeout: ms }).then(() => true, () => false);
  /** Where a finger reaches one of them now: in sight, and with no button over it. `n` = how many of them are. */
  const spot = () => page.evaluate(() => {
    const w = window.__shimu.world, at = [];
    for (const r of w.sky?.riders ?? []) {
      if (!r.root.visible) continue;
      const p = r.root.position.clone(); p.y += 0.55; p.project(w.stage.camera);
      const x = (p.x * 0.5 + 0.5) * innerWidth, y = (0.5 - p.y * 0.5) * innerHeight;
      if (p.z < 1 && x > 8 && y > 8 && x < innerWidth - 8 && y < innerHeight - 8 && document.elementFromPoint(x, y)?.tagName === 'CANVAS') at.push({ x: Math.round(x), y: Math.round(y) });
    }
    return at.length ? { ...at[0], n: at.length } : null;
  });
  const parade = async (who, name) => {
    ok(`${name}: they come by themselves`, await came(who));
    let at = null; for (let i = 0; i < 300 && !(at?.n >= 2); i++) { at = await spot(); if (!(at?.n >= 2)) await wait(120); }
    ok(`${name}: they are seen`, !!at, JSON.stringify(at));
    await shot(`${name}-1`);
    for (let i = 0; i < 12 && !(await page.evaluate(() => window.__sky.includes('hello'))); i++) { const now = await spot(); if (now) await page.touchscreen.tap(now.x, now.y); await wait(200); }
    ok(`${name}: a finger, and they say hello`, await page.evaluate(() => window.__sky.includes('hello')));
    await shot(`${name}-2`);
    ok(`${name}: with their bells`, await page.evaluate(w => window.__bells.includes(w) && window.__bells.includes('hello'), who));
    const gone = await page.waitForFunction(() => !window.__shimu.world.sky.group.visible, null, { timeout: 150000 }).then(() => true, () => false);
    ok(`${name}: they go away`, gone);
  };
  if (part('sleigh')) { await start('2026-12-24T21:00:00', 21); await parade('sleigh', 'sleigh'); }
  if (part('kings')) { await start('2027-01-05T20:30:00', 20.5); await parade('kings', 'kings'); }
  if (part('nobody')) {
    for (const [when, hour, name] of [['2026-12-23T21:00:00', 21, 'the night before'], ['2026-12-24T12:00:00', 12, 'by day']]) {
      await start(when, hour);
      ok(`nobody: ${name}`, !(await came('sleigh', 16000)));
    }
  }
  if (fails.length) throw new Error(`${fails.length} failed: ${fails.join(' · ')}`);
}
