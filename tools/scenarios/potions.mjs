/**
 * Pociones de Mora: the recipe book (open and closed pages), one potion made from start to end (chips,
 * stirring with a finger and with the button, a wrong word and the right one), the card, drinking it and
 * its button on the HUD, the Mochila, the page's prize, leaving halfway without losing anything.
 * PART=1 (the first potion) or PART=2 (the page's prize, the Mochila, Mora) runs only that half, so the
 * two can run side by side.
 */
export default async function ({ page, shot, tap, s, wait, log }) {
  const until = async (fn, arg, ms = 20000) => { await page.waitForFunction(fn, arg, { timeout: ms, polling: 120 }); };
  const state = () => s(() => document.querySelector('.s-brew')?.dataset.state ?? null);
  const inState = p => until(x => document.querySelector('.s-brew')?.dataset.state === x, p);
  const click = sel => page.locator(sel).first().click({ force: true, timeout: 8000 });
  const qty = it => page.evaluate(i => { const g = window.__shimu.store.get(); return g.profiles[g.activeProfile].inventory[i] ?? 0; }, it);
  /** Taps until it counts: the words do not listen for a moment after they come up. */
  const pick = async (sel, done) => { for (let i = 0; i < 20 && !(await done()); i++) { await click(sel).catch(() => {}); await wait(400); } };
  const part = process.env.PART ?? '';
  const settle = () => wait(900);

  await s(async () => {
    const x = window.__shimu;
    await x.dev.newGame({ profiles: 2, names: ['Luna', 'Sol'] });
    x.ui.home();
    x.dev.give({ stars: 45, items: [
      { item: 'f_shell_fan', qty: 9 }, { item: 'f_shell_cone', qty: 2 }, { item: 'f_daisy', qty: 9 }, { item: 'f_apple', qty: 8 }, { item: 'f_feather', qty: 4 },
      { item: 'f_mushroom', qty: 1 },
    ] });
  });
  const clear = async () => { for (let i = 0; i < 12 && await s(() => window.__shimu.ui.get().moments.length); i++) { await s(() => window.__shimu.ui.nextMoment()); await wait(150); } };
  await wait(800); await clear();
  await s(() => window.__shimu.dev.teleport(-4.9, -17.9));
  await wait(1200); await clear();
  await shot('clearing');

  if (part !== '2') {
  // the book
  await s(() => window.__shimu.ui.open('potions', {}));
  await inState('book'); await settle(); await wait(900);
  await shot('book-1');
  for (const i of [2, 3]) { await click(`.s-brew__mark >> nth=${i}`); await settle(); await shot(`book-${i + 1}`); }
  await click('.s-brew__mark >> nth=0'); await settle();

  // leaving halfway loses nothing
  const shells = await qty('f_shell_fan');
  await click('[data-item="po_burbujas"] .k-btn:has-text("Preparar")'); await inState('add');
  await click('.s-brew__find:not(.is-in)'); await wait(400);
  await click('.s-brew__exit'); await inState('book');
  if (await qty('f_shell_fan') !== shells) throw new Error('going back to the book used up a find');

  // Poción Burbujas, start to end
  await click('[data-item="po_burbujas"] .k-btn:has-text("Preparar")'); await inState('add'); await settle();
  await shot('add');
  await click('.s-brew__find:not(.is-in)'); await wait(260); await shot('drop');
  for (let i = 0; i < 2; i++) { await click('.s-brew__find:not(.is-in)'); await wait(350); }
  await inState('stir'); await settle(); await wait(900);
  await shot('stir');
  // a finger round the pot, first the wrong way
  const box = await s(() => { const c = document.querySelector('canvas').getBoundingClientRect(), v = window.__shimu.ui.get().cover ?? {}; return { x: (c.width - (v.right ?? 0)) / 2, y: ((v.top ?? 0) + c.height - (v.bottom ?? 0)) / 2 }; });
  const circle = async (from, to, steps) => {
    const R = 76, at = a => [box.x + 8 + Math.sin(a) * R, box.y - 16 - Math.cos(a) * R * 0.62];
    await page.mouse.move(...at(from)); await page.mouse.down();
    for (let i = 1; i <= steps; i++) { await page.mouse.move(...at(from + (to - from) * i / steps)); await wait(24); }
    await page.mouse.up();
  };
  await circle(0, -5, 14); await wait(200);
  log('after the wrong way', await s(() => document.querySelector('.s-brew__line')?.textContent));
  await circle(0, 7, 24); await wait(250);
  const turned = await s(() => document.querySelector('.s-brew__count b')?.textContent ?? 'done');
  log('whole turns after one round and a bit with the finger', turned);
  await shot('stirring');
  for (let i = 0; i < 12 && await state() === 'stir'; i++) { await click('.s-brew__stirbtn').catch(() => {}); await wait(170); }
  // a finger still tapping "Revolver" when the words come up under it does not answer by accident
  const hurried = await s(() => new Promise(done => {
    const look = () => {
      const b = document.querySelector('.s-brew__word[data-right]');
      if (!b) { requestAnimationFrame(look); return; }
      b.click();
      setTimeout(() => done(!!document.querySelector('.s-brew__word.is-yes')), 250);
    };
    look();
  }));
  if (hurried) throw new Error('a hurried tap answered the word');
  await inState('word'); await settle();
  await shot('word');
  await pick('.s-brew__word:not([data-right])', () => page.locator('.s-brew__word.is-no').count());
  await wait(500);
  await shot('word-wrong');
  await pick('.s-brew__word[data-right]', async () => await state() !== 'word' || await page.locator('.s-brew__word.is-yes').count());
  await inState('magic'); await wait(1500);
  await shot('magic');
  await inState('done'); await settle();
  await shot('card');
  if (await qty('po_burbujas') !== 1) throw new Error('no bottle in the Mochila');
  if (await qty('f_daisy') !== 8) throw new Error('the finds were not used once');

  // drink it: the effect starts on the island, its button is on the HUD
  await click('.s-brew__card-go .k-btn:has-text("¡Tomar!")');
  await until(() => !window.__shimu.ui.get().stack.length && !!document.querySelector('.h-potion')); await wait(1500);
  await shot('drunk');
  await clear();
  await click('.h-potion'); await wait(600);
  await shot('stop-ask');
  await page.locator('.k-btn:has-text("Seguir así")').click({ force: true });

  } else await s(() => { window.__shimu.actions.brewPotion('po_burbujas', ['f_shell_fan', 'f_shell_fan', 'f_daisy']); });
  if (part === '1') return;

  // the other two by the rules, then the page's prize on the last one
  await s(() => { const x = window.__shimu; x.actions.brewPotion('po_chiquita', ['f_apple', 'f_apple', 'f_daisy']); });
  await wait(300); await clear();
  await s(() => window.__shimu.ui.open('potions', {})); await inState('book'); await settle();
  await click('[data-item="po_veloz"] .k-btn:has-text("Preparar")'); await inState('add'); await settle();
  for (let i = 0; i < 3; i++) { await click('.s-brew__find:not(.is-in)'); await wait(300); }
  await inState('stir');
  for (let i = 0; i < 16 && await state() === 'stir'; i++) { await click('.s-brew__stirbtn').catch(() => {}); await wait(170); }
  await inState('word'); await pick('.s-brew__word[data-right]', async () => await state() !== 'word' || await page.locator('.s-brew__word.is-yes').count());
  await inState('done'); await settle();
  await shot('page-done');
  await click('.s-brew__card-go .k-btn:has-text("Guardar")'); await inState('book'); await settle();
  await shot('book-done');

  // the Mochila
  await click('.s-brew__exit'); await wait(500); await clear();
  await s(() => window.__shimu.ui.open('bag', { tab: 'potions' })); await settle(); await wait(500);
  await shot('bag');
  await page.locator('.s-bag__potion-go').first().click({ force: true });
  await until(() => !window.__shimu.ui.get().stack.length); await wait(1800);
  await shot('second-drunk');
  log('on now', await s(() => { const g = window.__shimu.store.get(); return g.profiles[g.activeProfile].potions; }));
  // it ends on time, with a word
  await s(() => { const x = window.__shimu; x.actions.stopPotion(); }); await wait(700);
  if (await s(() => !!document.querySelector('.h-potion'))) throw new Error('the potion button stayed');

  // Mora herself
  await s(() => window.__shimu.ui.open('talk', { npc: 'mora' })); await wait(2600);
  await shot('mora');
}
