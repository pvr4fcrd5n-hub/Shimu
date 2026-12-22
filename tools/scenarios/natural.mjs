/**
 * Zona de papás → Opciones → "Voz natural" (docs/VOICES.md), with the real download from public/voz: before it, the
 * connection lost half way, throwing away what came, on its way, choosing who reads (each one is heard), the device's own voice, a device that is too slow, taking it
 * away. The voice itself is proved by tools/voz/check.mjs.
 *   node tools/play.mjs --port 5173 --stub --preset phone --scenario tools/scenarios/natural.mjs --out shots
 */
export default async function ({ page, shot, s, wait, log }) {
  const ok = (name, yes, extra = '') => { log(`${yes ? 'ok  ' : 'FAIL'} ${name}${extra ? `  (${extra})` : ''}`); if (!yes) throw new Error(name); };
  const row = page.locator('[data-natural]'), is = (x, ms = 60000) => page.waitForFunction(v => document.querySelector('[data-natural]')?.dataset.natural === v, x, { timeout: ms });
  const button = name => row.getByRole('button', { name });
  const look = async name => { await page.locator('.s-parent__section', { has: row }).evaluate(e => e.scrollIntoView({ block: 'center' })); await wait(500); await shot(name); log(`${name}:`, (await row.innerText()).replace(/\n+/g, ' / ')); };
  await page.evaluate(() => {
    const v = window.__v = { plays: 0, device: [] }, play = HTMLMediaElement.prototype.play, speak = speechSynthesis.speak.bind(speechSynthesis);
    HTMLMediaElement.prototype.play = function () { if (this.src.startsWith('blob:')) v.plays++; return play.call(this); };
    speechSynthesis.speak = u => { if (u.text.trim()) v.device.push(u.text); speak(u); };
    Object.assign(window.__shimu.app.audio.natural.limits, { speed: 0.1, startMs: 20000 }); // (a computer without a graphics card)
  });
  await s(async () => { const x = window.__shimu; await x.dev.newGame({ profiles: 1, names: ['Luna'] }); x.actions.setPin('2468'); x.actions.completeSetup(); x.ui.home(); });
  await wait(500);
  for (let i = 0; i < 14 && await s(() => window.__shimu.ui.get().moments.length); i++) { await s(() => window.__shimu.ui.nextMoment()); await wait(150); }
  await s(x => x.ui.open('parent', { page: 'options' })); await wait(700);
  for (const d of '2468') { await page.getByRole('button', { name: d, exact: true }).first().click({ force: true }); await wait(120); }
  await wait(1200);
  if (!(await row.count())) { await page.locator('[role=tab]:visible, .s-parent__rail-btn:visible').filter({ hasText: 'Opciones' }).first().click({ force: true }); await wait(700); }

  await is('none'); await look('before');
  await page.route('**/voz/model-2*', async r => { await new Promise(d => setTimeout(d, 4000)); await r.continue().catch(() => undefined); });
  // no connection at all: the section stays, says it, and knows again what is missing when it comes back
  await button('Descargar').click(); await wait(2500); await page.context().setOffline(true);
  await is('none'); await wait(1000); await look('no-connection');
  ok('cut: the section stays, with its button', await button('Descargar').isVisible() && /Se cortó/.test(await row.innerText()));
  await page.context().setOffline(false); await row.getByText('(').waitFor({ timeout: 10000 });
  ok('the connection comes back: it goes on where it was', true, await button('Descargar').innerText());
  await button('Quitar lo descargado').click(); await wait(600);
  await page.getByRole('button', { name: 'Quitar', exact: true }).click(); await wait(800);
  ok('what came can be thrown away', !(await button('Quitar lo descargado').count()) && await page.evaluate(async () => !(await caches.has('shimu-voz-v1'))), await button('Descargar').innerText());
  await button('Descargar').click(); await is('saving'); await wait(2500); await look('on-its-way');
  await button('Parar').click(); await is('none'); await wait(300);
  ok('stopped: it can go on', await button('Descargar').isVisible(), await button('Descargar').innerText());
  await page.unroute('**/voz/model-2*');
  await button('Descargar').click();
  await is('ready'); await wait(300); await look('here');
  const small = await row.locator('button').evaluateAll(b => b.filter(e => e.getBoundingClientRect().height < 52).map(e => e.innerText));
  ok('everything is big enough to touch', !small.length, small.join(', '));
  await row.getByRole('radio', { name: 'Lalo' }).click();
  await page.waitForFunction(() => window.__v.plays > 0, null, { timeout: 60000 });
  ok('a voice is heard when it is touched', await page.evaluate(() => !window.__v.device.length) && await s(x => x.app.audio.natural.status().voice) === 'lalo');
  await look('another-voice');
  await row.getByRole('radio', { name: 'La voz del dispositivo' }).click(); await is('off'); await wait(300);
  ok('and so is the device\'s own', await page.evaluate(() => window.__v.device.length > 0));
  await s(x => { x.app.audio.natural.limits.speed = 1000; });
  await row.getByRole('radio', { name: 'Yael' }).click(); await is('slow'); await look('slow');
  await s(x => { x.app.audio.natural.limits.speed = 0.1; });
  await button('Probar otra vez').click(); await is('ready');
  await button('Quitar de este dispositivo').click(); await wait(600); await shot('sure');
  await page.getByRole('button', { name: 'Quitar', exact: true }).click(); await is('none'); await wait(300);
  ok('taken away', await page.evaluate(async () => !(await caches.has('shimu-voz-v1')) && localStorage.getItem('shimu.voz') === null));
}
