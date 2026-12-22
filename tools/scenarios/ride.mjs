// Paseos with real taps: buying a ride in the Boutique's "Para pasear", trying it in Ropa, riding it about the
// island, and getting off by itself for everything else.
//   node tools/play.mjs --port <p> --scenario tools/scenarios/ride.mjs --out <dir> [--preset phone|tablet|phone-land]
// RIDE=o_ride_bee rides that one (default o_ride_skate). PART=shop | world plays only half (each is a long half).
export default async function ({ page, shot, tap, s, wait, log }) {
  const fails = [];
  const ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) fails.push(name); };
  const ride = process.env.RIDE || 'o_ride_skate', part = process.env.PART || 'all';
  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 120000 });
  await s(x => x.dev.newGame({ profiles: 2, names: ['Luna', 'Sol'] }));
  await wait(900);
  await s(x => { x.dev.give({ xp: 40000 }); x.dev.give({ pearls: 5000 }); });
  await wait(600);
  // (levels gained: their cards go by)
  await s(x => x.ui.set({ moments: [] }));
  const me = () => s(x => { const st = x.store.get(), p = st.profiles[st.activeProfile]; return { pearls: p.wallet.pearls, level: p.level, outfit: { ...p.outfit }, inv: { ...p.inventory } }; });
  const free = () => s(x => { x.ui.set({ moments: [] }); });

  if (part !== 'world') {
    await s(x => x.ui.open('boutique', {}));
    await wait(1200); await free();
    const card = page.locator(`[data-ride="${ride}"]`);
    await card.scrollIntoViewIfNeeded();
    ok('ten rides on their shelf', (await page.locator('[data-ride]').count()) === 10);
    await page.waitForFunction(() => document.querySelectorAll('[data-ride] img').length >= 8, null, { timeout: 60000 }).catch(() => undefined);
    await wait(500); await shot('shelf');
    const small = await page.evaluate(() => [...document.querySelectorAll('.s-ride *')].filter(e => [...e.childNodes].some(c => c.nodeType === 3 && c.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 14).length);
    ok('nothing on the shelf is tiny', small === 0, String(small));
    const had = await me(), price = await s((x, id) => x.app.game.data.items[id].price, ride);
    await tap(card, { after: 900 });
    await page.waitForFunction(() => document.querySelectorAll('.s-btq__stage img').length >= 2, null, { timeout: 30000 }).catch(() => undefined);
    await wait(500); await shot('sheet');
    await tap(page.getByRole('button', { name: /^Comprar por/ }).first());
    const has = await me();
    ok('bought for its price', has.inv[ride] === 1 && had.pearls - has.pearls === price, `${had.pearls} -> ${has.pearls}`);
    await wait(800); await tap('Usarlo');
    ok('worn', (await me()).outfit.ride === ride);
    await wait(500); await shot('worn');
    await s(x => x.ui.home());
    await wait(700);
    await s(x => x.ui.open('wardrobe', { slot: 'ride' }));
    await wait(2500); await free(); await wait(300); await shot('wardrobe');
    await s(x => x.ui.home());
  } else {
    await s((x, id) => { const st = structuredClone(x.store.get()); st.profiles[st.activeProfile].inventory[id] = 1; st.profiles[st.activeProfile].outfit.ride = id; const sib = st.order.find(q => q !== st.activeProfile); st.profiles[sib].inventory.o_ride_cloud = 1; st.profiles[sib].outfit.ride = 'o_ride_cloud'; x.store.replace(st); }, ride);
  }
  if (part !== 'shop') {
    await free();
    const p = () => s(x => { const a = x.world.debug.player(); return { x: +a.x.toFixed(2), z: +a.z.toFixed(2), on: a.mounted, speed: +a.speed.toFixed(2), up: +(a.critter.root.position.y - a.y).toFixed(2) }; });
    await s(x => x.dev.teleport(-2, 6)); await wait(1500);
    // walk with the keys, as the stick does
    await page.keyboard.down('ArrowRight'); await wait(2500);
    const go = await p(); await shot('riding'); await wait(1500);
    const go2 = await p(); await page.keyboard.up('ArrowRight');
    ok('walking puts it on the ride', go.on && go2.on, JSON.stringify(go2));
    await page.keyboard.down('ArrowDown'); await wait(1800); await shot('riding-front'); await page.keyboard.up('ArrowDown');
    await wait(1800); const still = await p(); await shot('standing');
    ok('standing it stays on', still.on, JSON.stringify(still));
    await s(x => x.world.emote('dance')); await wait(1500);
    ok('an emote is done on its own feet', !(await p()).on); await shot('emote');
    await wait(4500);
    await page.keyboard.down('ArrowLeft'); await wait(1500); ok('and walking on it rides again', (await p()).on); await page.keyboard.up('ArrowLeft');
    await s(x => x.ui.open('talk', { npc: 'tula' })); await wait(3000);
    ok('talking is done on foot', !(await p()).on, JSON.stringify(await p())); await shot('talk');
    await s(x => x.ui.home()); await wait(1200);
    ok('after talking it waits to walk on', !(await p()).on);
    await free(); await page.keyboard.down('ArrowDown'); await wait(1500); ok('it rides on', (await p()).on); await page.keyboard.up('ArrowDown');
    await free(); await s(x => x.world.setPotion({ effect: 'cloud', colors: ['#FFFFFE', '#C6DBF8'] })); await wait(1500);
    await page.keyboard.down('ArrowDown'); await wait(900); ok('a potion that floats: no ride', !(await p()).on); await page.keyboard.up('ArrowDown');
    await free(); await wait(600); await shot('potion'); await s(x => x.world.setPotion(null));
  }
  if (fails.length) throw new Error(`${fails.length} failed: ${fails.join(' | ')}`);
}
