#!/usr/bin/env node
/**
 * Runs the site locally exactly as it is deployed: the same server code (dist-worker/worker.js),
 * the same built files with the same headers, and the family cloud on a local SQLite database.
 *
 *   npm run build && node tools/build-worker.mjs && node tools/serve-worker.mjs [--port 8787]
 *                                                   [--db shimu-family.sqlite] [--no-db]
 *
 * Two browsers pointed at it behave like two devices of one family.
 */
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Readable } from 'node:stream';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i < 0 ? def : args[i + 1]; };
const port = Number(opt('port', '8787'));
const out = resolve(root, opt('out', 'dist-worker'));

let upload;
try { upload = JSON.parse(readFileSync(resolve(out, 'upload.json'), 'utf8')); } catch { console.error('Nothing packed yet: run "npm run build && node tools/build-worker.mjs" first.'); process.exit(1); }
const { createWorker } = await import(pathToFileURL(resolve(out, 'worker.js')).href);
const files = new Map(upload.site.map(f => [f.url, { body: readFileSync(resolve(root, f.file)), type: f.type, etag: f.etag }]));
const worker = createWorker(files);

let DB;
if (!args.includes('--no-db')) {
  process.removeAllListeners('warning'); // Node's "SQLite is experimental" notice
  const { memoryD1 } = await import(pathToFileURL(resolve(out, 'dev-d1.js')).href);
  DB = memoryD1(opt('db', ':memory:'));
}

createServer(async (req, res) => {
  try {
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
    if (!headers.has('cf-connecting-ip')) headers.set('cf-connecting-ip', req.socket.remoteAddress ?? 'local');
    const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
    const request = new Request(`http://${req.headers.host ?? '127.0.0.1:' + port}${req.url}`, {
      method: req.method, headers, body: hasBody ? Readable.toWeb(req) : undefined, duplex: hasBody ? 'half' : undefined,
    });
    const response = await worker.fetch(request, { DB });
    const out = {};
    response.headers.forEach((v, k) => { out[k] = v; });
    res.writeHead(response.status, out);
    res.end(response.body ? Buffer.from(await response.arrayBuffer()) : undefined);
  } catch (err) {
    console.error(err);
    res.writeHead(500, { 'content-type': 'text/plain' });
    res.end('server error');
  }
}).listen(port, '127.0.0.1', () => console.log(`Shimu (as deployed) on http://127.0.0.1:${port}  ·  family cloud: ${DB ? 'on' : 'off'}`));
