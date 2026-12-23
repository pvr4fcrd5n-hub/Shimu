/**
 * The photos in the Álbum: kept by the real IndexedDB after the page is loaded again, the scrapbook, one photo big (arrows,
 * a finger, "Borrar"), the parents' row and the deletion of a player. No 3D needed; without --fresh the game keeps its save:
 *   node tools/play.mjs --port 5361 --stub --keep-save --preset phone --scenario tools/scenarios/fotos-album.mjs --out shots/fotos
 * PHOTOS=<folder of png> puts real pictures in it (else drawn ones). ONLY=page (the Álbum's page) · size (every page once, any --size) · camera (in 3D, without --stub: from the Álbum to the camera and back).
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const NAMES = ['Muelle', null, 'Faro de Estrellas', 'Café de Nana Coco', 'Fuente', null, 'Huerto', 'Biblioteca', 'Taller de Castor', 'Plaza', 'Tiendita', null];
const WHO = [['Tula', 'Lumi'], [], ['Doctora Luna', 'Miss Robin', 'Tula', 'Chispa', 'Lumi'], ['Nana Coco'], ['Sol'], ['Mora', 'Lumi']];

export default async ({ page, shot, tap, s, wait, log }) => {
  const ONLY = process.env.ONLY ?? '', DIR = process.env.PHOTOS;
  const real = DIR && existsSync(DIR) ? readdirSync(DIR).filter(f => /^p-.*\.png$/.test(f)).slice(0, 12).map(f => `data:image/png;base64,${readFileSync(`${DIR}/${f}`).toString('base64')}`) : [];
  let bad = 0;
  const ok = (what, yes, more = '') => { if (!yes) bad++; log(`${yes ? 'ok  ' : 'BAD '} ${what}${more ? ` (${more})` : ''}`); };
  const count = () => s(x => x.app.photos.list(x.store.get().activeProfile).length);
  const album = async () => { await s(x => { x.ui.home(); x.ui.open('album', { tab: 'photos' }); }); await wait(1500); };
  const add = (n, from = 0, now = false) => s(async (x, a) => {
    const save = x.store.get(), out = [];
    for (let i = a.from; i < a.from + a.n; i++) {
      const pic = async size => {
        const c = document.createElement('canvas'); c.width = c.height = size;
        const g = c.getContext('2d');
        if (a.real.length) { const img = new Image(); img.src = a.real[i % a.real.length]; await img.decode(); g.drawImage(img, 0, 0, size, size); } else {
          g.fillStyle = ['#A8DDF5', '#FFC9A3', '#B6ECC4', '#C9B4F4'][i % 4]; g.fillRect(0, 0, size, size);
          g.fillStyle = '#FF9CC0'; g.beginPath(); g.arc(size * 0.5, size * 0.6, size * (0.2 + (i % 3) * 0.05), 0, 7); g.fill();
        }
        return new Promise(done => c.toBlob(done, 'image/jpeg', 0.88));
      };
      const at = x.app.game.clock.now() - (a.from + a.n - i) * 5 * 3600e3 - 3600e3;
      const r = await x.app.photos.add({ profile: save.activeProfile, at: a.now ? x.app.game.clock.now() : at, island: i % 5 === 1 ? 'coral' : 'shimu', place: a.names[i % a.names.length], who: a.who[i % a.who.length] }, await pic(1080), await pic(360));
      out.push(r.ok ? r.photo.id : r.why);
    }
    return out;
  }, { n, from, now, real, names: NAMES, who: WHO });

  const tabsFit = async () => { const t = await page.evaluate(() => [...document.querySelectorAll('.s-album .k-tab')].filter(t => t.scrollWidth > t.clientWidth + 1 || t.querySelector('.k-tab__label').scrollWidth > t.querySelector('.k-tab__label').clientWidth + 1).map(t => t.innerText).join(' ')); ok('the names of the tabs fit', !t, t); };
  const parents = async () => {
    await s(x => { x.ui.home(); x.ui.open('parent', { page: 'players' }); }); await wait(700);
    for (const d of '2468') await tap(d, { exact: true, after: 160 });
    await wait(900);
    const skip = page.getByRole('button', { name: /Saltar|Más tarde|Empezar/ }).first(); if (await skip.count()) { await skip.click(); await wait(500); await page.getByRole('tab', { name: 'Jugadores' }).click(); await wait(500); }
    await page.locator('.pf-row').first().scrollIntoViewIfNeeded(); await wait(300);
  };
  const bigFits = async () => {
    ok('nothing of the big photo is cut', await page.evaluate(() => ['.pf-big__print', '.pf-big__words', '.pf-big__nav', '.pf-big__close', '.pf-big__count'].every(q => { const r = document.querySelector(q).getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; })));
    ok('nothing of it lies on something else', await page.evaluate(() => { const R = ['.pf-big__print .pf-paper', '.pf-big__words', '.pf-big__nav', '.pf-big__close', '.pf-big__count'].map(q => document.querySelector(q).getBoundingClientRect()); return !R.some((a, i) => R.some((b, j) => i < j && a.left < b.right - 6 && b.left < a.right - 6 && a.top < b.bottom - 6 && b.top < a.bottom - 6)); }));
  };

  await page.waitForFunction(() => window.__shimu?.app.photos.state() !== 'loading');
  await s(x => { x.dev.newGame({ profiles: 2, names: ['Luna', 'Sol'], stages: ['peque', 'peque'] }); x.actions.setPin('2468'); x.actions.finishSetup?.(); });
  await wait(600);

  if (!ONLY || ONLY === 'page') {
    await album(); await shot('vacio');
    await tabsFit();
    await add(9); await wait(1600); await shot('pagina');
    await page.evaluate(() => { const b = document.querySelector('.s-album .k-panel__body'); b.scrollTop = b.scrollHeight; }); await wait(500); await shot('pagina-fin');
    await page.evaluate(() => { document.querySelector('.s-album .k-panel__body').scrollTop = 0; });
    await tap(page.locator('.pf-print').nth(1), { after: 1200 }); await shot('grande');
    await tap('La foto que sigue', { after: 900 }); await shot('grande-2');
    await bigFits();
    // a finger to the left: the next one
    const n0 = await page.locator('.pf-big__count').innerText(), r = await page.locator('.pf-big__print').boundingBox();
    await page.mouse.move(r.x + r.width * 0.7, r.y + r.height / 2); await page.mouse.down(); await page.mouse.move(r.x + r.width * 0.4, r.y + r.height / 2, { steps: 4 }); await page.mouse.up(); await wait(700);
    ok('a finger turns to the next one', (await page.locator('.pf-big__count').innerText()) !== n0, `${n0} -> ${await page.locator('.pf-big__count').innerText()}`);
    await tap(page.locator('.pf-big__nav').getByRole('button', { name: 'Borrar' }), { after: 700 }); await shot('borrar');
    await tap('Mejor la dejo', { after: 500 }); ok('it stays when they change their mind', (await count()) === 9);
    await tap(page.locator('.pf-big__nav').getByRole('button', { name: 'Borrar' }), { after: 600 }); await tap(page.getByRole('button', { name: 'Borrar', exact: true }).last(), { after: 900 });
    ok('it goes when they say so', (await count()) === 8); await shot('despues-de-borrar');
    await tap(page.locator('.pf-big__close'), { after: 700 });
    ok('the big photo closed and the Álbum stays', (await page.locator('.pf-big').count()) === 0 && (await page.locator('.pf').count()) === 1);
    if (ONLY) { if (bad) throw new Error(`${bad} bad`); return; }
  }
  if (ONLY === 'size') { // (with a secret found: the Álbum has five parts)
    await s(x => { x.actions.seeSecret('lumi'); }); await album(); await wait(2500); await shot('vacio'); await add(9); await wait(1500); await tabsFit(); await shot('pagina');
    await page.evaluate(() => document.querySelector('.pf-print').scrollIntoView({ block: 'center' })); await wait(300); await tap(page.locator('.pf-print').first(), { after: 1000 }); await bigFits(); await shot('grande'); await tap(page.locator('.pf-big__close'));
    await parents(); await shot('papas-fila'); await tap('Fotos (9)', { after: 1000 }); await shot('papas-hoja'); await tap(page.locator('.pf-parent__one').first(), { after: 900 }); await shot('papas-una');
    ok('the button of the parents is whole', await page.evaluate(() => { const b = document.querySelector('.pf-parent__foot .k-btn:last-child'), r = b.getBoundingClientRect(), t = b.querySelector('span').getBoundingClientRect(); return t.left >= r.left && t.right <= r.right && r.right <= innerWidth && r.bottom <= innerHeight; }));
    if (bad) throw new Error(`${bad} bad`);
    return;
  }

  if (ONLY === 'camera') { // in 3D: from the Álbum to the camera, a photo, and back to see it fall into its page
    const keep = async () => { await tap('Tomar la foto', { after: 4500 }); await tap('¡Guardar!', { after: 2500 }); };
    await album(); await tap('Tomar una foto', { after: 5000 }); await shot('camara'); await keep(); await shot('guardada');
    ok('it is kept', (await count()) === 1);
    await page.getByRole('button', { name: /^Mi Álbum de fotos/ }).click(); await wait(500); await shot('cae'); await wait(1500); await shot('en-su-lugar');
    await tap('Tomar una foto', { after: 2500 }); await shot('camara-otra-vez');
    ok('one camera only', (await s(x => x.ui.get().stack.map(e => e.id).join())) === 'album,photo', await s(x => x.ui.get().stack.map(e => e.id).join()));
    // the Aventura's button
    await s(x => { x.ui.home(); x.app.game.store.update(d => { const p = d.profiles[d.activeProfile]; const q = p.day.quests.find(z => z.kind === 'island'); Object.assign(q, { title: 'Una foto en la isla', goal: { type: 'photo' }, target: 1, progress: 0 }); }); x.ui.open('quests', { tab: 'island' }); }); await wait(1200); await shot('aventura');
    await tap(page.getByRole('button', { name: /Tomar foto/ }).first(), { after: 3000 }); ok('the Aventura opens the camera', (await s(x => x.ui.get().stack.map(e => e.id).join())) === 'photo'); await keep();
    ok('and is counted', await s(x => { const p = x.store.get().profiles[x.store.get().activeProfile]; return p.day.quests.some(q => q.goal?.type === 'photo' && q.progress === 1) && p.stats['photo:taken'] === 2; }));
    await shot('contada'); if (bad) throw new Error(`${bad} bad`); return;
  }

  // the page is loaded again: everything is still there, and the big ones can be read
  if (!(await count())) await add(4);
  const before = await count();
  await s(x => { x.app.game.flush(); }); await page.reload(); await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
  await page.waitForFunction(() => window.__shimu?.app.photos.state() !== 'loading');
  ok('still there after closing the game', (await count()) === before && (await s(x => x.app.photos.state())) === 'ready', `${before}`);
  ok('and their pictures too', await s(async x => { for (const p of x.app.photos.list(x.store.get().activeProfile)) { const im = new Image(); im.src = await x.app.photos.url(p.id, 'full'); await im.decode(); if (im.naturalWidth !== 1080) return false; } return true; }));
  ok('nothing of them in the save', await page.evaluate(() => !JSON.stringify({ ...localStorage }).includes('Doctora Luna","Miss Robin')));

  // one taken a moment ago drops from higher up, once
  await add(1, 12, true); const drops = []; for (let i = 0; i < 2; i++) { await album(); drops.push(await page.locator('.pf-print.is-new').count()); }
  ok('the new one drops in, only the first time', drops.join() === '1,0', drops.join());

  // the limit
  await add(39 - before, 20);
  ok('forty, and not one more', (await count()) === 40 && (await add(1, 60))[0] === 'full');
  await album(); await shot('llena');

  // the parents: the row, the sheet, and the file
  await parents();
  ok('only the child with photos has the row', (await page.locator('.pf-row').count()) === 1);
  await shot('papas-fila');
  await tap('Fotos (40)', { after: 1200 }); await shot('papas-hoja');
  await tap(page.locator('.pf-parent__one').first(), { after: 900 }); await shot('papas-una');
  const [file] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), tap('Guardar en este aparato', { after: 200 })]);
  ok('the file has the day and no name', /^shimu-foto-\d{4}-\d\d-\d\d\.jpg$/.test(file.suggestedFilename()), file.suggestedFilename());

  // deleting the player on this device deletes the photos; a restored save finds them otherwise
  const pid = await s(x => x.store.get().activeProfile);
  const code = await s(x => x.actions.exportCode());
  await s((x, id) => { x.actions.deleteProfile(id); }, pid);
  ok('a player who is only missing from the save keeps the photos', (await s((x, id) => x.app.photos.list(id).length, pid)) === 40);
  await s((x, c) => { x.actions.importCode(c); }, code); await wait(500);
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await wait(600);
  await s(x => { x.ui.home(); x.ui.open('parent', { page: 'players' }); }); await wait(700);
  if (await page.getByRole('button', { name: '4', exact: true }).count()) { for (const d of '2468') await tap(d, { exact: true, after: 160 }); await wait(900); }
  await page.locator('.s-parent__danger-ghost').first().scrollIntoViewIfNeeded(); await tap(page.locator('.s-parent__danger-ghost').first(), { after: 700 });
  await page.locator('.k-sheet input').fill('Luna'); await wait(300); await shot('papas-borrar'); await tap('Sí, borrar', { after: 1200 });
  ok('deleted by the parent: the photos went too', (await s((x, id) => x.app.photos.list(id).length, pid)) === 0);
  const left = await page.evaluate(() => new Promise(done => { const q = indexedDB.open('shimu-photos'); q.onsuccess = () => { const c = q.result.transaction('bytes').objectStore('bytes').count(); c.onsuccess = () => { q.result.close(); done(c.result); }; }; }));
  ok('and nothing of them is left on the device', left === 0, String(left));
  if (bad) throw new Error(`${bad} bad`);
};
