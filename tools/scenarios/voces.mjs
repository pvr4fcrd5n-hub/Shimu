/**
 * The recorded voice in the real game (docs/VOICES.md): "Escuchar" plays the recording of the page and the
 * lit word follows it, stopping and turning the page cut it, a recording that is not there is said by the
 * device, a film goes on with its voice, a slower voice is slower, and the parents' row keeps them all.
 * With --stub the words are followed exactly; without it the 3D of a slow machine makes some light late.
 * Needs the recordings of the story `farolito`, the film `film_gota` and their words in public/voces.
 */
export default async function ({ page, shot, s, wait, log }) {
  const until = (fn, arg, ms = 25000) => page.waitForFunction(fn, arg, { timeout: ms, polling: 60 });
  const click = sel => page.locator(sel).first().click({ force: true, timeout: 8000 });
  const inState = p => until(x => document.querySelector('.s-lib')?.dataset.state === x, p);
  const ok = (name, yes, extra = '') => { log(`${yes ? 'ok  ' : 'FAIL'} ${name}${extra ? `  (${extra})` : ''}`); if (!yes) throw new Error(name); };
  // what is played and what the device says, with the time
  await page.evaluate(() => {
    const v = window.__v = { el: null, plays: [], device: [], files: [] };
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { v.el = this; if (this.src.startsWith('blob:')) v.plays.push({ at: performance.now(), src: this.src, rate: this.playbackRate }); return play.call(this); };
    const speak = speechSynthesis.speak.bind(speechSynthesis);
    speechSynthesis.speak = u => { if (u.text.trim()) v.device.push({ at: performance.now(), text: u.text, sounding: !!v.el && !v.el.paused && v.el.src.startsWith('blob:') }); speak(u); };
    const get = window.fetch.bind(window);
    window.fetch = (u, o) => { if (/voces\/.*mp3/.test(String(u))) v.files.push(String(u)); return get(u, o); };
  });
  const seen = () => page.evaluate(() => { const v = window.__v; return { plays: v.plays.length, device: v.device.slice(), files: v.files.length, sounding: !!v.el && !v.el.paused && v.el.src.startsWith('blob:'), t: v.el?.currentTime ?? 0, len: v.el?.duration ?? 0, rate: v.plays.at(-1)?.rate }; });
  const count = await page.evaluate(() => window.__shimu.app.audio.clips.count);
  log('recordings in the list:', count);

  await s(async () => { const x = window.__shimu; await x.dev.newGame({ profiles: 1, names: ['Zutana'] }); x.ui.home(); });
  await wait(700);
  for (let i = 0; i < 14 && await s(() => window.__shimu.ui.get().moments.length); i++) { await s(() => window.__shimu.ui.nextMoment()); await wait(200); }
  await s(x => x.ui.open('library', {})); await inState('shelf'); await wait(1200);
  await click('[data-story="farolito"]'); await inState('pick'); await wait(1500);
  await click('.s-lib__go .k-btn'); await inState('read'); await wait(4000); // (it reads by itself to the youngest)
  await s(x => x.app.audio.stopSay()); await wait(200);

  // ── a page read by its recording, with its words ──
  const listen = page.locator('.s-lib__listen');
  const track = async ms => page.evaluate(async T => {
    const out = [], t0 = performance.now(); let last = null;
    while (performance.now() - t0 < T) {
      const w = document.querySelector('.s-lib__w.is-now')?.textContent ?? null, el = window.__v.el;
      if (w !== last) { out.push([w, +(el?.currentTime ?? 0).toFixed(2)]); last = w; }
      if (out.length > 2 && el.paused) break;
      await new Promise(r => setTimeout(r, 15));
    }
    return out;
  }, ms);
  let a = await seen();
  await listen.click({ force: true });
  const words = await track(9000), b = await seen();
  log('words lit at (s of the recording):', words.map(([w, t]) => `${w ?? '-'}@${t}`).join(' '));
  const all = await page.evaluate(() => [...document.querySelectorAll('.s-lib__w')].map(e => e.textContent));
  const lit = words.map(w => w[0]).filter(Boolean);
  ok('"Escuchar" plays the recording, not the device', b.plays === a.plays + 1 && b.device.length === a.device.length);
  ok('every word was lit in its turn', JSON.stringify(lit) === JSON.stringify(all), `${lit.length} of ${all.length}`);
  ok('and none is lit at the end', words.at(-1)[0] === null);
  await shot('page');

  // ── stop, and turn the page ──
  await listen.click({ force: true }); await wait(900);
  ok('it sounds', (await seen()).sounding);
  await shot('word');
  await listen.click({ force: true }); await wait(150);
  ok('stopped: silence, and no word lit', !(await seen()).sounding && !(await page.locator('.s-lib__w.is-now').count()));
  await listen.click({ force: true }); await wait(700);
  await click('.s-lib__next'); await wait(120);
  ok('turning the page cuts it', !(await seen()).sounding);
  await wait(2000); await s(x => x.app.audio.stopSay()); await wait(200);
  const f0 = (await seen()).files;
  await listen.click({ force: true }); await wait(400);
  ok('the next page was already here', (await seen()).sounding && (await seen()).files === f0);
  await s(x => x.app.audio.stopSay());

  // ── a slower voice ──
  await s(x => x.app.audio.setSettings({ voiceRate: 0.7 }));
  await listen.click({ force: true }); await wait(300);
  ok('a slow voice plays slower', Math.abs((await seen()).rate - 0.7 / 0.95) < 0.01, String((await seen()).rate));
  await s(x => { x.app.audio.stopSay(); x.app.audio.setSettings({ voiceRate: 0.95 }); });

  // ── a recording that is not there ──
  await page.route('**/voces/*.mp3', r => r.fulfill({ status: 404, body: 'not found' }));
  await click('.s-lib__next'); await wait(400); await click('.s-lib__next'); await wait(2200); await s(x => x.app.audio.stopSay()); await wait(200);
  a = await seen();
  await listen.click({ force: true }); await wait(1600);
  const c = await seen();
  const told = c.device.slice(a.device.length), flat = t => t.join(' ').match(/[\p{L}\p{N}]+/gu)?.join(' ');
  ok('404: the device says the page, once', flat(told.map(t => t.text)) === flat(await page.locator('.s-lib__w').allTextContents()) && c.plays === a.plays && told.every(t => !t.sounding), told.map(t => t.text).join(' '));
  await s(x => x.app.audio.stopSay());
  await page.unroute('**/voces/*.mp3');

  // ── a film goes on by itself ──
  await s(x => x.ui.home()); await wait(500);
  a = await seen();
  await s(x => { // one premiere a day: the days before this one's
    const today = () => x.selectors.cinema(x.store.get(), x.app.game.env(), x.store.get().activeProfile).today;
    for (let i = 0; i < 20 && today() !== 'film_gota'; i++) { if (today()) x.actions.finishFilm(today(), 3, 3); x.dev.advanceDays(1); }
    x.ui.home();
  });
  await wait(600); for (let i = 0; i < 30 && await s(() => window.__shimu.ui.get().moments.length); i++) { await s(() => window.__shimu.ui.nextMoment()); await wait(100); }
  await s(x => x.ui.open('cinema', { film: 'film_gota' }));
  await until(() => document.querySelector('.s-cine')?.dataset.state === 'film' || document.querySelector('.s-cine__caption'), undefined, 40000);
  await until(n => window.__v.plays.length >= n + 3, a.plays, 40000);
  const d = await seen();
  const others = d.device.slice(a.device.length).map(t => t.text); // (an English word may have no recording yet)
  ok('the film is told by its recordings', others.every(t => t.split(' ').length < 3), `by the device: ${others.join(', ') || 'nothing'}; ${d.plays - a.plays} recordings, caption "${(await page.locator('.s-cine__caption').innerText()).slice(0, 40)}"`);
  await shot('film');
  await s(x => x.ui.home()); await wait(500);
  ok('leaving the cinema cuts it', !(await seen()).sounding);

  // ── the parents' row ──
  await s(x => { x.actions.setPin('2468'); x.actions.completeSetup(); x.ui.home(); }); await wait(300);
  await s(x => x.ui.open('parent', { page: 'options' })); await wait(700);
  for (const d of '2468') { await page.getByRole('button', { name: d, exact: true }).first().click({ force: true }); await wait(120); }
  await wait(1200);
  if (!(await page.locator('.s-parent__voices').count())) { await page.locator('[role=tab]:visible, .s-parent__rail-btn:visible').filter({ hasText: 'Opciones' }).first().click({ force: true }); await wait(700); }
  const row = page.locator('.s-parent__voices');
  await row.scrollIntoViewIfNeeded(); await wait(400); await shot('row');
  log('row:', (await row.innerText()).replace(/\n+/g, ' / '));
  if (!(await page.locator('[data-voices="saved"]').count())) await row.getByRole('button').click();
  await until(() => document.querySelector('[data-voices="saved"]')); await wait(300); await shot('row-saved');
  const kept = await page.evaluate(async () => { const c = window.__shimu.app.audio.clips; return { ...(await c.saved()), count: c.count, all: c.bytes }; });
  ok('the parents\' row keeps every recording', kept.clips === kept.count && kept.bytes === kept.all, JSON.stringify(kept));
}
