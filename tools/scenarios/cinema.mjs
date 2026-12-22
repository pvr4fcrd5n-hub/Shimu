/**
 * Cine Luciérnaga: to the beach and in, today's film from the lobby (3, 2, 1, the curtains, the first
 * scene going on by itself, pause, popcorn, the buttons), to the end, a wrong answer that shows its scene
 * again, the right ones, the ticket punched; then "Mañana hay otra película" and out.
 * PART=place only walks there (day or night with --time); PART=lobby stops there; PART=film stops after the first scenes;
 * PART=quiz hurries through the film to its questions and the result.
 */
export default async function ({ page, shot, s, wait, log }) {
  const until = async (fn, arg, ms = 30000) => { await page.waitForFunction(fn, arg, { timeout: ms, polling: 100 }); };
  const inState = p => until(x => document.querySelector('.s-cine')?.dataset.state === x, p);
  const click = (sel, ms = 8000) => page.locator(sel).first().click({ force: true, timeout: ms });
  const press = async (sel, done) => { for (let i = 0; i < 24 && !(await done()); i++) { await click(sel, 2500).catch(() => {}); await wait(200); } if (!(await done())) throw new Error('nothing happened after pressing ' + sel); };
  const clear = async () => { for (let i = 0; i < 14 && await s(() => window.__shimu.ui.get().moments.length); i++) { await s(() => window.__shimu.ui.nextMoment()); await wait(200); } };
  // (on a busy computer a touch can count and still be reported late: `done` says whether it did)
  const button = async (label, done, tries = 5) => { try { await once(label); } catch (e) { if (done && await done()) return; if (!tries) throw e; await button(label, done, tries - 1); } };
  const paused = () => s(() => !!document.querySelector('.s-cine[data-paused]'));
  const once = async label => { if (!await s(l => !!document.querySelector(`.s-cine__controls [aria-label="${l}"]`), label)) { await click('.s-cine__touch'); await wait(150); } await page.locator(`.s-cine__controls [aria-label="${label}"]`).click({ force: true, timeout: 900 }); };

  await s(async () => {
    const x = window.__shimu;
    await x.dev.newGame({ profiles: 2, names: ['Luna', 'Sol'] });
    x.ui.home();
    // a grown pet, to see it on its cushion (choosing and hatching one is pet.mjs)
    x.store.update(g => { g.profiles[g.activeProfile].pet = { species: 'pollito', variant: 0, name: 'Nube', stage: 'pet', eggFrom: 0, needs: { food: 90, clean: 90, fun: 90 }, at: Date.now(), bond: 5, outfit: {}, today: { day: '2020-01-01', feed: 0, bath: 0, play: 0, pat: 0, gift: false } }; });
  });
  await wait(600); await clear();
  if (page.url().includes('stub=1')) await s(() => window.__shimu.ui.open('cinema')); // (nothing to walk on)
  else {
    await s(() => window.__shimu.dev.teleport(10.6, 17.6));
    await until(() => window.__shimu.ui.get().near?.target?.service === 'cinema');
    await wait(1200); await shot('place');
    if (process.env.PART === 'place') return;
    await s(() => window.__shimu.world.useNearest());
  }
  await until(() => window.__shimu.ui.get().curtain === null && document.querySelector('.s-cine'), undefined, 40000);
  await wait(1200); await shot('lobby');
  if (process.env.PART === 'lobby') return;

  const fast = process.env.PART === 'quiz';
  await click('.s-cine__today .k-btn'); await inState('leader');
  if (fast) { await wait(300); await click('.s-cine__touch'); await inState('film'); } else {
  await wait(1500); await shot('leader');
  await inState('film'); await wait(1100); await shot('curtains'); await wait(2200); await shot('scene1');
  await until(() => document.querySelector('.s-cine')?.dataset.page === '2', undefined, 20000); // by itself
  await wait(2600); await shot('scene2');
  await click('.s-cine__corn'); await wait(420); await shot('popcorn');
  await button('Pausa', paused); await wait(300); await shot('paused');
  if (!await paused()) throw new Error('it did not pause');
  await button('Seguir', async () => !(await paused()));
  }
  const last = await s(() => document.querySelectorAll('.s-cine__dots i').length);
  if (process.env.PART === 'film') return;
  const page_ = () => s(() => Number(document.querySelector('.s-cine')?.dataset.page));
  for (let n = await page_(); n < last; n = await page_()) {
    if (fast) await page.keyboard.press('ArrowRight'); else await button('Escena que sigue');
    await until(q => Number(document.querySelector('.s-cine')?.dataset.page) > q, n, 9000);
    if (n % 4 === 0 && !fast) { await wait(2600); await shot('scene' + (n + 1)); }
  }
  // (the last scene may end by itself meanwhile)
  await page.keyboard.press('ArrowRight'); await until(() => ['end', 'quiz'].includes(document.querySelector('.s-cine')?.dataset.state)); await wait(2700); await shot('fin');
  await inState('quiz'); await wait(900); await shot('quiz');
  await press('.s-cine__option:not([data-right])', () => s(() => document.querySelector('.s-cine')?.dataset.state === 'look')); await wait(3300); await shot('look');
  await press('.s-cine__back .k-btn', () => s(() => document.querySelector('.s-cine')?.dataset.state === 'quiz')); await wait(900); await shot('again');
  const of = await s(() => document.querySelectorAll('.s-cine__count i').length);
  for (let q = 0; q < of; q++) {
    const ask = await page.locator('.s-cine__ask p').innerText();
    await press('.s-cine__option[data-right]', () => s((x, a) => !!document.querySelector('.s-cine__option.is-yes') || document.querySelector('.s-cine__ask p')?.textContent !== a, ask));
    if (q === 0) { await wait(500); await shot('right'); }
    if (q < of - 1) await until(a => { const t = document.querySelector('.s-cine__ask p')?.textContent; return t && t !== a; }, ask);
  }
  await inState('done'); await wait(2200); await shot('done');
  const lib = await s(x => { const g = x.store.get(); return g.profiles[g.activeProfile].library; });
  log('library', JSON.stringify(lib));
  const id = Object.keys(lib.read)[0];
  if (lib.read[id].n !== 1 || lib.read[id].right !== of - 1) throw new Error('the film was not written down right');
  await clear();
  await click('.s-cine__go .k-btn'); await inState('lobby'); await wait(1200); await shot('tomorrow');
  await click('.s-cine__top .k-ibtn'); await until(() => !document.querySelector('.s-cine') && window.__shimu.ui.get().curtain === null, undefined, 15000); await wait(500); await shot('back');
}
