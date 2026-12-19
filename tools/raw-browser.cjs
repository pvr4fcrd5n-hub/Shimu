// A Chromium that has no debugger on its service workers. tools/update-rehearsal.cjs and
// tools/offline-reload-check.cjs use it for everything that concerns a worker update or a load
// without network.
//
// Why not the browser library: it keeps a DevTools session on every service worker, and with one
// attached Chromium stops an old worker that has to make way for a new one even while that worker is
// answering a page load. The load then never finishes ("the game hangs without network right after
// an update"). A device has no such session: there the old worker finishes its answer first. Measured
// in December 2026 with the same state both ways: 3 of 3 loads opened with no session on the
// workers, 0 of 2 with one.
//
// So: pages are opened through the browser's own HTTP endpoint, and a DevTools session goes on a
// page only, never on a worker, and only while something has to be read or asked.
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const sleep = ms => new Promise(r => setTimeout(r, ms));

/** A DevTools session on one page. */
async function attach(tab) {
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('no DevTools connection to the page')); });
  let id = 0;
  const pending = new Map();
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    const p = m.id ? pending.get(m.id) : null;
    if (!p) return;
    pending.delete(m.id);
    if (m.error) p.rej(new Error(m.error.message)); else p.res(m.result);
  };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  /** The value of an expression (promises are awaited); 'TIMEOUT' when the page does not answer in `ms`. */
  const evaluate = async (expression, ms = 8000) => {
    const r = await Promise.race([send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }).catch(e => ({ failed: String(e) })), sleep(ms).then(() => null)]);
    if (!r) return 'TIMEOUT';
    if (r.failed) return 'FAILED ' + r.failed.slice(0, 160);
    if (r.exceptionDetails) return 'THREW ' + String(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text).slice(0, 200);
    return r.result.value;
  };
  /** True once `expression` is true, false after `ms`. */
  const until = async (expression, ms) => {
    const t = Date.now();
    while (Date.now() - t < ms) { if (await evaluate(expression, 2500) === true) return true; await sleep(200); }
    return false;
  };
  const screenshot = async file => {
    const r = await Promise.race([send('Page.captureScreenshot', { format: 'png' }).catch(() => null), sleep(8000).then(() => null)]);
    if (r?.data) fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
    return !!r?.data;
  };
  const close = () => new Promise(r => { ws.onclose = r; ws.close(); setTimeout(r, 1500); });
  return { send, evaluate, until, screenshot, close };
}

/**
 * Starts the browser. `userDataDir` continues an existing profile (a closed one); without it a
 * temporary profile is made and removed again.
 */
async function launchRaw({ userDataDir = null, size = [390, 844] } = {}) {
  const dir = userDataDir ?? fs.mkdtempSync(path.join(os.tmpdir(), 'shimu-raw-'));
  const exe = require('playwright').chromium.executablePath();
  const proc = spawn(exe, [
    '--headless=new', '--no-sandbox', '--enable-unsafe-swiftshader', '--mute-audio', '--no-first-run',
    // with the trial settings this test build ships, a page's update check waits until its tab closes
    '--disable-field-trial-config',
    '--disable-back-forward-cache', `--window-size=${size[0]},${size[1]}`,
    '--remote-debugging-port=0', `--user-data-dir=${dir}`, 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  const port = await new Promise((res, rej) => {
    let buf = '';
    proc.stderr.on('data', d => { buf += d; const m = buf.match(/DevTools listening on ws:\/\/[^:]+:(\d+)\//); if (m) res(m[1]); });
    proc.on('exit', () => rej(new Error('the browser did not start: ' + buf.slice(-300))));
    setTimeout(() => rej(new Error('the browser did not start in time')), 30000);
  });
  const api = p => `http://127.0.0.1:${port}${p}`;
  return {
    /** Opens a tab on `url`; nothing is attached to it. */
    open: async url => (await fetch(api('/json/new?' + url), { method: 'PUT' })).json(),
    closeTab: async tab => { await fetch(api('/json/close/' + tab.id)).catch(() => undefined); },
    attach,
    close: async () => {
      const gone = new Promise(r => proc.once('exit', r));
      try { proc.kill('SIGTERM'); } catch { /* already gone */ }
      await Promise.race([gone, sleep(5000)]);
      try { proc.kill('SIGKILL'); } catch { /* already gone */ }
      if (!userDataDir) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* best effort */ } }
    },
  };
}

module.exports = { launchRaw, attach, sleep };
