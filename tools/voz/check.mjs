#!/usr/bin/env node
/**
 * The natural voice in a real browser, on the built site with its real headers (docs/VOICES.md):
 *   npm run build && node tools/voz/check.mjs [--wav <folder>]
 * A device without it asks for nothing; the download is cut and goes on; a Spanish and an English line are read by
 * it and not by the device; again with no connection; an update keeps it; and it is deleted.
 * `--wav` saves what was heard, to listen to it. The speed limits are loosened: a loaded computer without a
 * screen card is slower than a tablet.
 */
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = Number(process.env.PORT || 5289), root = new URL('../../dist/', import.meta.url).pathname;
const wavs = process.argv.includes('--wav') ? process.argv[process.argv.indexOf('--wav') + 1] : null;
if (!existsSync(join(root, 'voz/index.json'))) { console.error('run `npm run build` first'); process.exit(2); }

// ── the site, with the headers of public/_headers, and a newer build of it ──
const headers = Object.fromEntries(readFileSync(join(root, '_headers'), 'utf8').split('\n/*\n')[1].split('\n\n')[0].split('\n').map(l => l.trim().match(/^([\w-]+): (.*)$/).slice(1)));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
const next = mkdtempSync(join(tmpdir(), 'shimu-voz-')) + '/', list = JSON.parse(readFileSync(join(root, 'asset-list.json'), 'utf8')), NEW = 'feedfacecafe';
cpSync(root, next, { recursive: true, filter: f => !f.startsWith(join(root, 'voz')) });
for (const f of ['sw.js', 'index.html', 'asset-list.json']) writeFileSync(join(next, f), readFileSync(join(next, f), 'utf8').replaceAll(list.build, NEW));
let served = root, cut = '', asked = [];
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (path.startsWith('/voz/')) asked.push(path);
  let file = join(path.startsWith('/voz/') ? root : served, path);
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) { res.writeHead(404); res.end('not found'); return; }
  const body = readFileSync(file);
  res.writeHead(200, { ...headers, 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'content-length': body.length, 'cache-control': 'no-cache' });
  if (cut && path.includes(cut)) { res.write(body.subarray(0, body.length >> 1)); setTimeout(() => res.destroy(), 50); return; }
  res.end(body);
});
await new Promise(r => server.listen(PORT, '127.0.0.1', r));

const results = [];
const check = (name, ok, extra = '') => { results.push(ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${extra ? `  (${extra})` : ''}`); };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=user-gesture-required'] });
const context = await browser.newContext({ viewport: { width: 390, height: 700 } });
const page = await context.newPage(), errors = [], refused = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (/Content Security Policy/i.test(m.text())) refused.push(m.text()); });
const ready = async () => {
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 90000 });
  await page.evaluate(() => Object.assign(window.__shimu.app.audio.natural.limits, { speed: 0.2, startMs: 20000 }));
};
const state = () => page.evaluate(() => window.__shimu.app.audio.natural.status().state);
const until = (s, ms = 120000) => page.waitForFunction(x => window.__shimu.app.audio.natural.status().state === x, s, { timeout: ms }).then(() => true, () => false);
let n = 0;
/** Says a line: who said it, its words, and whether it got to its end. */
const hear = async (text, lang, opts = {}) => {
  await page.mouse.click(5, 5);
  const r = await page.evaluate(([text, lang, opts]) => new Promise(done => {
    const { audio } = window.__shimu.app, play = HTMLMediaElement.prototype.play, speak = speechSynthesis.speak, out = { natural: [], device: 0, words: [], ends: 0, first: 0 }, t = performance.now();
    HTMLMediaElement.prototype.play = function () { return play.call(this).then(() => { if (this.src.startsWith('blob:')) { window.__heardAt = this.playbackRate; out.first ||= Math.round(performance.now() - t); out.natural.push(fetch(this.src).then(x => x.arrayBuffer()).then(b => btoa(new Uint8Array(b).reduce((s, c) => s + String.fromCharCode(c), '')))); } }); };
    speechSynthesis.speak = u => { if (u.text.trim()) out.device++; setTimeout(() => u.onend?.(), 50); };
    audio.say(text, lang, { ...opts, onWord: i => out.words.push(i), onEnd: () => { out.ends++; setTimeout(async () => { HTMLMediaElement.prototype.play = play; speechSynthesis.speak = speak; out.ms = Math.round(performance.now() - t); done({ ...out, natural: await Promise.all(out.natural) }); }, 400); } });
  }), [text, lang, opts]);
  const seconds = r.natural.map(b => (Buffer.from(b, 'base64').length - 44) / 48000);
  if (wavs) { mkdirSync(wavs, { recursive: true }); for (const b of r.natural) writeFileSync(join(wavs, `${String(n++).padStart(2, '0')}.wav`), Buffer.from(b, 'base64')); }
  return { ...r, natural: r.natural.length, seconds };
};
const count = text => text.match(/[\p{L}\p{N}]+/gu).length;
const heardWell = async (name, text, lang, opts) => {
  const r = await hear(text, lang, opts), all = Array.from({ length: count(text) }, (_, i) => i);
  check(name, r.natural > 0 && !r.device && r.ends === 1 && r.words.length > all.length * 0.6 && r.words.every((w, i) => !i || w > r.words[i - 1]) && r.ms > r.seconds.reduce((a, s) => a + s, 0) * 900,
    `${r.natural} pieces, ${r.seconds.map(s => s.toFixed(1)).join(' + ')} s, first sound after ${r.first} ms, words ${r.words.join(' ')}`);
};
const byDevice = async (name) => { const r = await hear('Hola, Mar.', 'es'); check(name, r.device === 1 && !r.natural && r.ends === 1); };
const ES = 'Mar, faltan 21 flores 🌸 y una concha. ¿Vamos a buscarlas (sin prisa)?', EN = "Luna, can you find the red ball? It's under the table!";

try {
  await page.goto(`http://127.0.0.1:${PORT}/`);
  await ready();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 60000 });
  await page.waitForTimeout(4000);
  check('without the download: nothing of it is asked for or kept', !asked.length && await page.evaluate(async () => !(await caches.has('shimu-voz-v1')) && localStorage.getItem('shimu.voz') === null) && await state() === 'none', asked.join(' '));
  check('and it is not in the list of files of the build', !list.files.some(f => /^voz\/|phonon|\.wasm/.test(f)));
  await byDevice('the device says the lines');

  // ── the download: cut half way, then to its end ──
  cut = 'model-2';
  await page.evaluate(() => window.__shimu.app.audio.natural.save());
  const first = await page.evaluate(() => window.__shimu.app.audio.natural.status());
  check('a cut download says so', first.end === 'network' && first.state === 'none', JSON.stringify([first.state, first.end]));
  cut = ''; const had = new Set(asked.filter(p => !/index|model-2/.test(p))); asked = [];
  await page.evaluate(() => window.__shimu.app.audio.natural.save());
  check('it goes on where it was', !asked.some(p => had.has(p)) && asked.some(p => p.includes('model-3')), `${had.size} files before, ${asked.length} after`);
  check('only one of the two programs comes', [...had, ...asked].filter(p => p.endsWith('.wasm')).length === 1);
  check('it starts by itself', await until('ready'), `${(await page.evaluate(() => window.__shimu.app.audio.natural.speed)).toFixed(2)} times real time here`);
  asked = [];
  await heardWell('a line in Spanish', ES, 'es');
  await heardWell('a line in English', EN, 'en');
  await heardWell('a friend with their own voice', 'Uno, dos y tres. ¡Listo, Sol!', 'es', { who: 'castor' });
  await heardWell('a small friend in English, higher and at the same speed', 'I am a fast little bird! Fly with me, Sol! Red house, blue house!', 'en', { who: 'mimi' });
  check('that is another pitch, not another speed', await page.evaluate(() => { const a = window.__heardAt; return a > 0.7 && a < 0.9; }), `played at ${await page.evaluate(() => window.__heardAt?.toFixed(2))}`);
  const again = await hear(ES, 'es');
  check('what was made already starts at once', again.first < 400, `${again.first} ms`);
  check('nothing is asked of the site any more', !asked.some(p => !p.endsWith('index.json')), asked.join(' '));

  // ── no connection ──
  served = join(tmpdir(), 'shimu-nothing-here') + '/';
  await context.setOffline(true);
  await page.reload(); await ready();
  check('no connection: it starts', await until('ready'));
  await heardWell('no connection: Spanish', ES, 'es');
  await heardWell('no connection: English', EN, 'en');
  await context.setOffline(false);

  // ── an update ──
  served = next; asked = [];
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()));
  await page.waitForFunction(() => navigator.serviceWorker.getRegistration().then(r => !!r.waiting), null, { timeout: 60000 });
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => { r.waiting.postMessage('activate'); return new Promise(d => navigator.serviceWorker.addEventListener('controllerchange', d, { once: true })); }));
  await page.waitForTimeout(1000);
  await page.reload(); await ready();
  check('the update is in', await page.evaluate(() => document.querySelector('meta[name="shimu-build"]').content) === NEW);
  check('the update keeps the voice', await until('ready'));
  await heardWell('after the update', ES, 'es');
  check('and downloads none of it again', !asked.some(p => !p.endsWith('index.json')), asked.join(' '));

  // ── a device whose download is from before two of the voices ──
  const NEWER = ['voice-hadley', 'voice-micah'];
  await page.evaluate(async newer => {
    const cache = await caches.open('shimu-voz-v1'), at = new URL('voz/index.json', location.href).href, ix = await (await cache.match(at)).json();
    for (const k of newer) { await cache.delete(new URL(`voz/${ix.files[k][0]}`, location.href).href); delete ix.files[k]; }
    ix.voices = ix.voices.filter(v => !newer.includes(`voice-${v.id}`)); ix.version = 'before';
    await cache.put(at, Response.json(ix));
  }, NEWER);
  asked = []; await page.reload(); await ready();
  check('an older download still works', await until('ready'));
  await heardWell('and a friend without their voice borrows one', 'Zoom! Here comes a letter for you!', 'en', { who: 'mimi' });
  await page.waitForTimeout(48000);
  check('the two new voices came by themselves, and nothing else', asked.filter(p => p.endsWith('.bin')).length === 2 && NEWER.every(k => asked.some(p => p.includes(k))), asked.join(' '));
  await page.reload(); await ready(); await until('ready');
  check('and they are used from the next start on', await page.evaluate(async () => { const ix = await (await (await caches.open('shimu-voz-v1')).match(new URL('voz/index.json', location.href).href)).json(); return ix.version !== 'before' && !!ix.files['voice-hadley']; }));

  // ── a start that never ended, twice ──
  await page.evaluate(() => { const m = JSON.parse(localStorage.getItem('shimu.voz')); localStorage.setItem('shimu.voz', JSON.stringify({ ...m, starting: 2 })); });
  await page.reload(); await ready(); await page.waitForTimeout(4500);
  check('two starts that did not end: it stays off', await state() === 'failed');
  await byDevice('and the device reads');
  await page.evaluate(() => window.__shimu.app.audio.natural.retry());
  check('and it can be tried again', await until('ready'));

  await page.evaluate(() => window.__shimu.app.audio.natural.remove());
  check('deleted: nothing is left', await page.evaluate(async () => !(await caches.has('shimu-voz-v1')) && localStorage.getItem('shimu.voz') === null) && await state() === 'none');
  await byDevice('and the device reads again');
  check('the headers let it all through', !refused.length, refused[0]);
  check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
} catch (err) {
  check('run finished', false, String(err).split('\n')[0]);
  console.log(errors.concat(refused).slice(0, 5).join('\n'));
} finally {
  await browser.close();
  server.close();
  rmSync(next, { recursive: true, force: true });
}
process.exit(results.every(Boolean) ? 0 : 1);
