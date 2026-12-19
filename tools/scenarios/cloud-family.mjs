// The parents' "Familia" page against a real family cloud, with real taps: create a family, read the
// code from the page (never printed), copy it, sync now, unlink, join again with the code, bring a
// player here in "¿Quién juega aquí?", then delete the family from the cloud.
// (mayor-lib's setup: three players, Luna, Sol and Mar, and a PIN.)
// Needs a local site with the cloud on (`npm run site:dev`; never the live site), e.g.:
//   node tools/play.mjs --port 8787 --stub --scenario tools/scenarios/cloud-family.mjs --out <dir> --preset phone|tablet
// The family code is a secret: this scenario only prints whether things match, never the code.
import { makeKit } from './mayor-lib.mjs';

export default async function (api) {
  const { page, shot, s, wait } = api;
  const k = makeKit(api);
  const { check, press } = k;
  const apiCalls = [];
  page.on('request', r => { if (/\/api\//.test(r.url())) apiCalls.push(new URL(r.url()).pathname.replace(/\/f\/[^/]+/, '/f/<code>')); });
  const linked = () => s(x => !!x.store.get().cloud);
  const status = () => s(x => { const c = x.cloud.status(); return c && { linked: c.linked, state: c.state, available: c.available, problem: c.problem }; });
  const pageText = () => page.locator('.s-parent__page').innerText();
  const until = async (fn, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return true; await wait(300); } return false; };

  await k.setup({ who: 0 });
  check('no request to the cloud while playing unlinked', apiCalls.length === 0, apiCalls.join(' '));

  // ── the tab appears after one ping ──
  await k.openParent();
  await until(async () => (await status())?.available !== null, 8000);
  // at most one ping per page load: none here when the launch of this (then empty) device asked already
  check('at most one request when the parent area opens: the ping', apiCalls.length <= 1 && apiCalls.every(p => p.endsWith('/ping')) && (await status())?.available === true, apiCalls.join(' ') || '(asked at launch)');
  await k.parentNav('Familia');
  await shot('intro');
  check('intro texts', /Nube de familia/.test(await pageText()) && /Sin cuentas ni correos/.test(await pageText()));

  // ── create ──
  await press('Crear código de familia');
  await shot('create-confirm');
  await press('Sí, crear');
  check('linked after create', await until(linked));
  await until(async () => (await status())?.state === 'ok');
  await wait(600);
  await shot('linked');
  const shown = (await page.locator('.s-family__code').innerText()).replace(/[^A-Z0-9]/g, '');
  const saved = await s(x => x.store.get().cloud?.code ?? '');
  check('the page shows the family code (10 characters, same as the save)', shown.length === 10 && shown === saved);
  check('status line says up to date', /Al día/.test(await pageText()), (await page.locator('.s-family__status').innerText()).replace(/\s+/g, ' '));

  // ── copy ──
  await press('Copiar');
  await wait(400);
  const copiedOk = await page.getByRole('button', { name: '¡Copiado!' }).count();
  const toastText = await page.locator('.k-toast').allInnerTexts().catch(() => []);
  check('Copiar answers (copied, or the long-press hint)', copiedOk > 0 || /Mantén presionado/.test(toastText.join(' ')), copiedOk ? 'copied' : toastText.join(' '));
  await shot('copied');

  // ── sync now ──
  await press('Sincronizar ahora');
  check('sync result shown', await until(async () => (await page.locator('.s-family__sync-note').count()) > 0, 10000));
  await shot('synced');

  // ── players ──
  const players = await page.locator('.s-family__player').allInnerTexts();
  check('the three players listed as "Juega aquí"', players.length === 3 && players.every(t => /Juega aquí/.test(t)), players.map(t => t.replace(/\s+/g, ' ')).join(' | '));

  // ── unlink ──
  await press('Más opciones');
  await shot('more');
  await press(page.locator('.s-family__more').getByRole('button', { name: 'Desconectar', exact: true }));
  await shot('unlink-confirm');
  await press(page.locator('.k-confirm').getByRole('button', { name: 'Desconectar' }));
  check('unlinked', await until(async () => !(await linked())));
  await wait(500);
  await shot('unlinked');
  check('back to the intro', /Crear código de familia/.test(await pageText()));

  // ── join again with the code ──
  await press('Tengo un código');
  await shot('join-empty');
  await page.locator('.s-cloud-code__input').focus();
  // typed forgivingly: lower case, a dash in the middle
  await page.keyboard.type(`${saved.slice(0, 5).toLowerCase()}-${saved.slice(5).toLowerCase()}`, { delay: 30 });
  await wait(300);
  const boxes = (await page.locator('.s-cloud-code__box').allInnerTexts()).join('');
  check('the boxes read the typed code', boxes === saved);
  await shot('join-typed');
  await press('Unirme');
  check('linked after join', await until(linked));
  await until(async () => (await page.locator('.s-cloud-who').count()) > 0, 8000);
  await wait(600);
  await shot('who');
  const who = await page.locator('.s-cloud-who__card').allInnerTexts();
  check('"¿Quién juega aquí?" lists the family', who.length === 3, who.map(t => t.replace(/\s+/g, ' ')).join(' | '));
  const bringBtn = page.locator('.s-cloud-who__card').filter({ hasText: 'Traer aquí' }).first().getByRole('button', { name: 'Traer aquí' });
  if (await bringBtn.count()) {
    await press(bringBtn);
    await shot('who-confirm');
    await press(page.locator('.k-confirm').getByRole('button', { name: 'Sí, traer' }));
    await until(async () => (await page.locator('.s-cloud-who__card.is-here').count()) > 0, 10000);
    await shot('who-brought');
    check('a player now plays here', (await page.locator('.s-cloud-who__card.is-here').count()) > 0);
  } else {
    check('players already here after the join', (await page.locator('.s-cloud-who__card.is-here').count()) > 0);
  }
  await press(page.locator('.s-cloud-who__more').getByRole('button').last());
  await wait(600);
  await shot('linked-again');
  check('linked page after "Listo"', (await page.locator('.s-family__code').count()) === 1);
  check('"¡Copiado!" of the earlier link is gone (the button says "Copiar")', (await page.getByRole('button', { name: '¡Copiado!' }).count()) === 0, (await page.locator('.s-family__code-row button').innerText()).trim());

  // ── delete the family ──
  await press('Más opciones');
  await press(page.locator('.s-family__more').getByRole('button', { name: 'Borrar familia' }));
  await shot('delete1');
  await press('Sí, seguir');
  await shot('delete2');
  await wait(1300); // the last "Sí, borrar" ignores taps for a moment after it opens
  await press('Sí, borrar');
  check('unlinked after delete', await until(async () => !(await linked())));
  await wait(500);
  await shot('deleted');
  // copies leave with the link; the one player brought here stays
  const left = await s(x => x.store.get().order.length);
  check('this device keeps the player who plays here', left === 1, `${left}`);
  const gone = await page.evaluate(async c => (await fetch(`api/v1/f/${c}`, { headers: { 'x-shimu': '1' } })).status, saved);
  check('the server forgot the family (404)', gone === 404, `${gone}`);
  check('no code in any request but the family path', apiCalls.every(p => !p.includes(saved)));
  k.done();
}
