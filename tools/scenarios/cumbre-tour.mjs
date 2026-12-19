// Cumbre Estelar tour, with real taps where a child would tap:
//   node tools/play.mjs --port <p> --scenario tools/scenarios/cumbre-tour.mjs --out <dir> [--preset phone|tablet] [--time 21]
// Isla Shimu → walk to the balloon → Volar → the map → Cumbre Estelar → Volar (stars granted first).
// Then: the arrival view, the stone path from the balloon to the summit (a picture every few units,
// HUD hidden), every spot used (Sacudir, Sentarse, Mirar, the visit spots walked into), one find of each
// kind picked up by walking onto it, a talk with Estela and a gift. Checks print PASS/FAIL; any FAIL
// (or a page error, see tools/play.mjs) makes the run fail.
// WALK=0 skips the path pictures (faster).
export default async function ({ page, shot, tap, s, wait, log }) {
  const fails = [];
  const check = (name, ok, detail = '') => { log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? '  → ' + detail : ''}`); if (!ok) fails.push(name); };
  const state = () => s(x => {
    const st = x.store.get(), p = st.profiles[st.activeProfile], u = x.ui.state();
    return { stack: u.stack.map(e => e.id), moments: u.moments.length, near: u.near && u.near.label, island: p.world.island, inv: p.inventory, collected: p.world.collected, estela: p.friends.estela || null, emote: x.world.debug.player().critter.emoting };
  });
  const clear = async () => {
    for (let i = 0; i < 8; i++) {
      const st = await state();
      if (!st.stack.length && !st.moments) return;
      await s(x => { while (x.ui.state().moments.length) x.ui.nextMoment(); x.ui.home(); });
      await wait(400);
    }
  };
  const hud = on => page.evaluate(v => { document.getElementById('app').style.visibility = v ? '' : 'hidden'; }, on);
  const goNear = async (x, z, label) => {
    for (let k = 0; k < 3; k++) {
      // step away and back in, like a child walking up to it again
      if (k) { await s((a, p) => a.dev.teleport(p.x + 3, p.z + 1.5), { x, z }); await wait(600); }
      await s((a, p) => a.dev.teleport(p.x, p.z), { x, z });
      for (let i = 0; i < 12; i++) { await wait(300); if (!label || (await state()).near === label) return true; }
    }
    return false;
  };

  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 120000 });
  await s(x => x.dev.newGame({ profiles: 1, names: ['Nube'] }));
  await s(x => { x.actions.claimDailyGift(); x.ui.home(); });
  await wait(1200);
  await clear();
  await s(x => { window.__visits = []; x.world.on('visit', e => window.__visits.push(e.spot)); });

  // ── Isla Shimu → the real balloon map → Cumbre Estelar ──
  await s(x => x.actions.devGrant({ stars: 130 }));   // the island's price (src/data/islandMeta.ts)
  await wait(1500);
  await clear(); // the new islands and the lighthouse gift pop up first
  await wait(800);
  await clear();
  const deck = await s(x => { const d = x.world.debug.island().def.spots.find(q => q.service === 'balloon'); return { x: d.x, z: d.z }; });
  check('standing at the balloon on Isla Shimu', await goNear(deck.x, deck.z, 'Globo'));
  await shot('shimu-balloon');
  await tap(page.locator('.h-act button').first());
  await wait(1200);
  check('the map opens', (await state()).stack.includes('map'));
  const card = page.locator('article[aria-label="Cumbre Estelar"]');
  await card.scrollIntoViewIfNeeded();
  await wait(500);
  await shot('map-cumbre');
  await tap(card.getByRole('button', { name: 'Volar' }));
  for (let i = 0; i < 30; i++) { await wait(500); if ((await state()).island === 'cumbre') break; }
  await wait(4500);
  check('arrived on Cumbre Estelar', (await state()).island === 'cumbre');
  await shot('arrival');
  await clear();
  await wait(800);
  await shot('spawn');

  const def = await s(x => { const d = x.world.debug.island().def; return { spots: d.spots, finds: d.finds, spawn: d.spawn, main: d.paths[0].pts }; });

  // ── the stone path, every ~4 units from the balloon to the summit ──
  if (process.env.WALK !== '0') {
    const pts = [];
    const main = def.main;
    let carry = 0;
    for (let i = 0; i + 1 < main.length; i++) {
      const [ax, az] = main[i], [bx, bz] = main[i + 1], len = Math.hypot(bx - ax, bz - az);
      for (let d = carry; d < len; d += 4) pts.push([ax + ((bx - ax) * d) / len, az + ((bz - az) * d) / len]);
      carry = (carry - len) % 4; if (carry < 0) carry += 4;
    }
    pts.push(main[main.length - 1]);
    await hud(false);
    for (const [k, [x, z]] of pts.entries()) {
      await s((a, p) => a.dev.teleport(p.x, p.z), { x, z });
      await wait(1600);
      await shot(`walk-${String(k).padStart(2, '0')}`);
    }
    await hud(true);
  }

  // ── every spot ──
  const stand = (sp, back = 0.6) => s((x, q) => {
    const nav = x.world.debug.island().nav;
    return nav.nearestOpen(q.x, q.z + q.back, Math.max(0.6, q.r * 0.7)) || [q.x, q.z];
  }, { x: sp.x, z: sp.z, r: sp.r ?? 1.6, back });
  for (const sp of def.spots) {
    if (sp.service === 'balloon') continue; // flying away is tested above
    await clear();
    const [x, z] = await stand(sp, sp.service === 'tree' ? 1.0 : sp.service === 'none' ? 0.4 : 0);
    if (sp.service === 'none') {
      await s((a, p) => a.dev.teleport(p.x, p.z), { x, z });
      await wait(1500);
      const visits = await s(() => window.__visits);
      check(`visit ${sp.id}`, visits.includes(sp.id));
      await shot(`spot-${sp.id}`);
      continue;
    }
    const near = await goNear(x, z, sp.label);
    check(`near ${sp.id} (${sp.label})`, near, (await state()).near || 'nothing near');
    if (!near) continue;
    const before = await state();
    const verb = { tree: 'Sacudir', bench: 'Sentarse', telescope: 'Mirar' }[sp.service];
    await tap(verb);
    await wait(1800);
    let after = await state();
    if (sp.service === 'tree') {
      // a shaken tree mostly drops plums, sometimes pearls or a small treasure; either way it is marked shaken today
      // (the drop lands after the shake animation: on a slow machine that can take a few seconds)
      const shaken = st => Object.keys(st.collected).find(k => k.includes(sp.id) && st.collected[k] !== before.collected[k]);
      for (let i = 0; i < 8 && !shaken(after); i++) { await wait(500); after = await state(); }
      const key = shaken(after);
      check(`shake ${sp.id}`, !!key, `plums ${before.inv.f_plum || 0} → ${after.inv.f_plum || 0}`);
    } else if (sp.service === 'bench') {
      check(`sit at ${sp.id}`, after.emote === 'sit', String(after.emote));
    } else if (sp.service === 'telescope') {
      check('the Gran Telescopio opens', after.stack.includes('telescope'), after.stack.join());
    }
    await shot(`spot-${sp.id}`);
    await clear();
  }

  // ── one find of each kind, picked up by walking onto it ──
  const tagOf = await s(x => Object.fromEntries(x.app.game.data.itemList.filter(i => i.kind === 'find').map(i => [i.id, i.find.tag])));
  const count = (inv, tag) => Object.entries(inv).reduce((n, [id, q]) => n + (tagOf[id] === tag ? q : 0), 0);
  for (const tag of ['flor', 'bicho', 'fruta', 'tesoro']) {
    let got = false;
    for (const f of def.finds.filter(q => q.tag === tag)) {
      const before = count((await state()).inv, tag);
      await s((a, p) => a.dev.teleport(p.x + 1.2, p.z + 0.4), f);
      await wait(700);
      await s((a, p) => a.dev.teleport(p.x, p.z), f);
      await wait(1100);
      if (count((await state()).inv, tag) > before) { got = true; await shot(`find-${tag}-${f.id}`); break; }
    }
    check(`picked up a ${tag}`, got);
    await clear();
  }

  // ── Estela: talk, then a gift ──
  check('near Estela', await goNear(1.7, -8.9, 'Estela'));
  await tap('Hablar');
  await wait(1500);
  await shot('estela-talk');
  for (let i = 0; i < 10; i++) {
    if (await page.getByRole('button', { name: 'Regalar' }).count()) break;
    // tap the speech bubble to go on (it finishes the line first, then the next one)
    await tap(page.locator('.s-talk__say').first(), { after: 700 });
  }
  await shot('estela-choices');
  const e0 = (await state()).estela;
  await tap('Regalar');
  await wait(900);
  await shot('estela-gift-sheet');
  await tap(page.locator('.s-talk__grid button').first());
  await wait(2000);
  await shot('estela-thanks');
  const e1 = (await state()).estela;
  check('the gift made Estela happier', !!e1 && !!e1.lastGiftDay && e1.points > (e0 ? e0.points : 0), `${JSON.stringify(e0)} → ${JSON.stringify(e1)}`);
  await clear();

  if (fails.length) throw new Error('FAILED: ' + fails.join(', '));
  log('cumbre tour: all checks passed');
}
