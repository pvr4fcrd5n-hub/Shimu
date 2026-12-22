// Laguna Cristal tour, with real taps where a child would tap:
//   PART=fly|walk|spots|cuarzo|finds node tools/play.mjs --port <p> --scenario tools/scenarios/laguna-tour.mjs --out <dir> [--preset phone|tablet] [--time 21.5]
// fly    Isla Shimu → balloon → Volar → the map → Laguna Cristal; the letter's three things are in sight on arrival
// walk   pictures along the round path, the pier, the islet and the cave, HUD hidden
// spots  every spot used: trees shaken, the balloon, the three games opened, the fishing place, the visits
// cuarzo a talk with Cuarzo and a crystal for him
// finds  one find of each kind picked up by walking onto it, the night butterflies by hour, the Álbum card
// Without PART all of it runs. Checks print PASS/FAIL; any FAIL (or a page error) makes the run fail.
export default async function ({ page, shot, tap, s, wait, log }) {
  const parts = (process.env.PART || 'fly,walk,spots,cuarzo,finds').split(',');
  const fails = [];
  const check = (name, ok, detail = '') => { log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? '  → ' + detail : ''}`); if (!ok) fails.push(name); };
  const state = () => s(x => {
    const st = x.store.get(), p = st.profiles[st.activeProfile], u = x.ui.state();
    return { stack: u.stack.map(e => e.id), moments: u.moments.length, near: u.near && u.near.label, island: p.world.island, inv: p.inventory, collected: p.world.collected, cuarzo: p.friends.cuarzo || null };
  });
  const clear = async () => {
    for (let i = 0; i < 8; i++) {
      const st = await state();
      if (!st.stack.length && !st.moments) return;
      await s(x => { while (x.ui.state().moments.length) x.ui.nextMoment(); x.ui.home(); });
      await wait(300);
    }
  };
  const hud = on => page.evaluate(v => { document.getElementById('app').style.visibility = v ? '' : 'hidden'; }, on);
  const goNear = async (x, z, label) => {
    for (let k = 0; k < 3; k++) {
      if (k) { await s((a, p) => a.dev.teleport(p.x + 3, p.z + 1.5), { x, z }); await wait(600); }
      await s((a, p) => a.dev.teleport(p.x, p.z), { x, z });
      for (let i = 0; i < 12; i++) { await wait(250); if (!label || (await state()).near === label) return true; }
    }
    return false;
  };

  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 120000 });
  await s(x => x.dev.newGame({ profiles: 1, names: ['Nube'] }));
  await s(x => { x.actions.claimDailyGift(); x.ui.home(); });
  await wait(800);
  await s(x => { window.__visits = []; x.world.on('visit', e => window.__visits.push(e.spot)); });
  await s(x => x.actions.devGrant({ stars: 200 }));   // the island's price (src/data/islandMeta.ts)
  await wait(1200);
  await clear();

  if (parts.includes('fly')) {
    const deck = await s(x => { const d = x.world.debug.island().def.spots.find(q => q.service === 'balloon'); return { x: d.x, z: d.z }; });
    check('standing at the balloon on Isla Shimu', await goNear(deck.x, deck.z, 'Globo'));
    await tap(page.locator('.h-act button').first());
    await wait(1000);
    const card = page.locator('article[aria-label="Laguna Cristal"]');
    await card.scrollIntoViewIfNeeded();
    await wait(400);
    await shot('map-laguna');
    await tap(card.getByRole('button', { name: 'Volar' }));
    for (let i = 0; i < 40; i++) { await wait(500); if ((await state()).island === 'numeros') break; }
    await wait(4000);
    check('arrived on Laguna Cristal', (await state()).island === 'numeros');
    await shot('arrival');
    await clear();
  } else {
    await s(async x => { x.actions.travel('numeros'); await x.world.loadIsland('numeros', { instant: true }); });
    await wait(1500);
    await clear();
  }
  await wait(600);
  await shot('spawn');
  const def = await s(x => { const d = x.world.debug.island().def; return { spots: d.spots, finds: d.finds, main: d.paths[0].pts }; });

  if (parts.includes('walk')) {
    await hud(false);
    const stops = [['east', 15.2, 1.6], ['house', 17.4, -2.6], ['bench', 14.8, -7.2], ['north', 3.2, -14.4], ['cave', 0, -17.6], ['willow', -10.6, -11.6], ['chimes', -16, -3], ['alley', -16.2, 7.4], ['pier', -5.2, 8.8], ['islet', 0.6, 2.4], ['west-beach', -11.6, 13]];
    for (const [name, x, z] of stops) { await s((a, p) => a.dev.teleport(p.x, p.z), { x, z }); await wait(1400); await shot('walk-' + name); }
    await hud(true);
  }

  if (parts.includes('spots')) {
    const stand = (sp, back) => s((x, q) => x.world.debug.island().nav.nearestOpen(q.x, q.z + q.back, Math.max(0.6, q.r * 0.7)) || [q.x, q.z], { x: sp.x, z: sp.z, r: sp.r ?? 1.6, back });
    for (const sp of def.spots) {
      if (sp.service === 'balloon') continue;
      await clear();
      const [x, z] = await stand(sp, sp.service === 'tree' ? 1 : sp.service === 'none' ? 0.4 : 0);
      if (sp.service === 'none') {
        await s((a, p) => a.dev.teleport(p.x, p.z), { x, z });
        await wait(1200);
        check(`visit ${sp.id}`, (await s(() => window.__visits)).includes(sp.id));
        continue;
      }
      const near = await goNear(x, z, sp.label);
      check(`near ${sp.id} (${sp.label})`, near, (await state()).near || 'nothing near');
      if (!near) continue;
      const before = await state();
      await tap(page.locator('.h-act button').first());
      await wait(1600);
      let after = await state();
      if (sp.service === 'tree') {
        const shaken = st => Object.keys(st.collected).some(k => k.includes(sp.id) && st.collected[k] !== before.collected[k]);
        for (let i = 0; i < 8 && !shaken(after); i++) { await wait(500); after = await state(); }
        check(`shake ${sp.id}`, shaken(after), `${sp.item} ${before.inv[sp.item] || 0} → ${after.inv[sp.item] || 0}`);
        if (sp.id === 'la_tree1') await shot('tree');
      } else {
        check(`${sp.id} opens ${sp.service}`, after.stack.includes(sp.service), after.stack.join());
        if (sp.service === 'fishing') { await wait(1500); await shot('fishing'); }
      }
      await clear();
      await wait(300);
    }
  }

  if (parts.includes('cuarzo')) {
    const home = await s(x => { const n = x.world.debug.island().def.npcs[0]; return { x: n.x, z: n.z }; });
    let near = false;
    for (const [dx, dz] of [[-1.2, 0.8], [0, 1.4], [-1.4, -0.4], [1.2, 0.8]]) if ((near = await goNear(home.x + dx, home.z + dz, 'Cuarzo'))) break;
    check('near Cuarzo', near, (await state()).near || 'nothing near');
    await shot('cuarzo-near');
    await s(x => x.actions.devGrant({ items: [{ item: 'f_crystal_point', qty: 1 }] }));
    await clear();
    await tap('Hablar');
    await wait(1800);
    await shot('cuarzo-talk');
    for (let i = 0; i < 10 && !(await page.getByRole('button', { name: 'Regalar' }).count()); i++) await tap(page.locator('.s-talk__say').first(), { after: 700 });
    await shot('cuarzo-choices');
    const c0 = (await state()).cuarzo;
    await tap('Regalar');
    await wait(700);
    await tap(page.locator('.s-talk__grid button').first());
    await wait(1800);
    await shot('cuarzo-thanks');
    const c1 = (await state()).cuarzo;
    check('the crystal made Cuarzo happier', !!c1?.lastGiftDay && c1.points > (c0 ? c0.points : 0), `${JSON.stringify(c0)} → ${JSON.stringify(c1)}`);
    await clear();
  }

  if (parts.includes('finds')) {
    const tagOf = await s(x => Object.fromEntries(x.app.game.data.itemList.filter(i => i.kind === 'find').map(i => [i.id, i.find.tag])));
    const count = (inv, tag) => Object.entries(inv).reduce((n, [id, q]) => n + (tagOf[id] === tag ? q : 0), 0);
    for (const tag of ['flor', 'bicho', 'fruta', 'tesoro']) {
      let got = false;
      for (const f of def.finds.filter(q => q.tag === tag && !q.hours)) {
        const before = count((await state()).inv, tag);
        await s((a, p) => a.dev.teleport(p.x + 1.2, p.z + 0.4), f);
        await wait(800);
        await shot(`find-${tag}`);
        await s((a, p) => a.dev.teleport(p.x, p.z), f);
        await wait(1000);
        if (count((await state()).inv, tag) > before) { got = true; break; }
      }
      check(`picked up a ${tag}`, got);
      await clear();
    }
    // the night butterfly: not there at noon, there at nine
    const f = def.finds.find(q => q.id === 'la_f15');
    const has = async hour => {
      await s((a, p) => a.dev.teleport(p.x - 2.4, p.z + 0.8), f); await wait(900);
      await s((a, h) => a.world.setClock({ mode: 'fixed', hour: h }), hour); await wait(1500);
      if (hour > 17) await shot('butterfly');
      const n0 = (await state()).inv.f_light_butterfly || 0;
      await s((a, p) => a.dev.teleport(p.x, p.z), f); await wait(1200);
      return ((await state()).inv.f_light_butterfly || 0) > n0;
    };
    check('no night butterfly at noon', !(await has(12)));
    check('the night butterfly at nine', await has(21));
    await clear();
    await s(x => x.actions.devGrant({ items: ['f_smooth_pebble', 'f_water_lily', 'f_shiny_snail', 'f_crystal_point', 'f_crystal_flower'].map(item => ({ item, qty: 1 })) }));
    await clear();
    await s(x => x.ui.open('album', { tab: 'collections' }));
    await wait(900);
    await page.getByText('Brillos de la Laguna').first().scrollIntoViewIfNeeded();
    await wait(600);
    await shot('album');
    await clear();
  }

  if (fails.length) throw new Error('FAILED: ' + fails.join(', '));
  log('laguna tour: all checks passed');
}
