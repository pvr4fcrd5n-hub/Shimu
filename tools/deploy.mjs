#!/usr/bin/env node
/**
 * Puts the site online as a Cloudflare Worker (the game's files travel inside it).
 *
 *   node tools/deploy.mjs --name shimu-preview [--d1 shimu-family [--create-d1] | --d1-id <uuid>]
 *                         [--account <id>] [--no-build] [--dry-run]
 *
 *   --name       Worker name. A new name makes a new site at https://<name>.<subdomain>.workers.dev
 *                and touches nothing else; the live site is only replaced by naming its Worker.
 *   --d1         name of the D1 database for the family cloud (sync between devices). Without it
 *                the site works and simply does not offer sync.
 *   --create-d1  create that database when it does not exist yet
 *   --d1-id      use the database with this id (skips looking it up by name)
 *   --dry-run    build and pack, print what would be uploaded, talk to nobody
 *
 * Needs a Cloudflare API token with "Workers Scripts: Edit" (and "D1: Edit" for --d1) in the
 * CLOUDFLARE_API_TOKEN environment variable. The token is only ever sent to api.cloudflare.com and
 * never printed. Nothing account-specific is stored in the repository.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = name => args.includes('--' + name);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i < 0 || args[i + 1] === undefined || args[i + 1].startsWith('--') ? def : args[i + 1]; };

const name = opt('name');
if (!name || !/^[a-z0-9][a-z0-9-]{0,62}$/.test(name)) { console.error('usage: deploy.mjs --name <worker-name> [--d1 <database> [--create-d1] | --d1-id <uuid>] [--account <id>] [--no-build] [--dry-run]'); process.exit(2); }
const d1Name = opt('d1');
const d1Id = opt('d1-id');
if (d1Id && !/^[0-9a-f-]{32,36}$/.test(d1Id)) { console.error('--d1-id must be the database id (a uuid)'); process.exit(2); }
const API = 'https://api.cloudflare.com/client/v4';
const token = process.env.CLOUDFLARE_API_TOKEN || 'proxy-injected';

const run = (cmd, argv) => { const r = spawnSync(cmd, argv, { cwd: root, stdio: 'inherit' }); if (r.status !== 0) process.exit(r.status ?? 1); };

if (!flag('no-build')) {
  run('npm', ['run', 'build', '--silent']);
  run('node', ['tools/build-worker.mjs']);
}
const upload = JSON.parse(readFileSync(join(root, 'dist-worker', 'upload.json'), 'utf8'));
const mb = n => (n / 1048576).toFixed(2) + ' MB';
console.log(`packed: ${upload.summary.files} files, ${mb(upload.summary.bytes)}`);
if (flag('dry-run')) { console.log(`dry run: would upload Worker "${name}"${d1Name || d1Id ? ` with database "${d1Name ?? d1Id}"` : ' without the family cloud'}`); process.exit(0); }

const work = mkdtempSync(join(tmpdir(), 'shimu-deploy-'));
/** One API call through curl (which follows the machine's proxy settings). Returns the parsed answer. */
function api(method, path, { json, form } = {}) {
  const cfg = [`url = "${API}${path}"`, `request = "${method}"`, 'silent', 'show-error', `header = "Authorization: Bearer ${token}"`, 'max-time = 300'];
  if (json !== undefined) {
    const file = join(work, 'body.json');
    writeFileSync(file, JSON.stringify(json));
    cfg.push('header = "Content-Type: application/json"', `data-binary = "@${file}"`);
  }
  for (const f of form ?? []) cfg.push(`form = "${f}"`);
  const cfgFile = join(work, 'curl.cfg');
  writeFileSync(cfgFile, cfg.join('\n') + '\n', { mode: 0o600 });
  const r = spawnSync('curl', ['--config', cfgFile], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  rmSync(cfgFile, { force: true });
  let body = null;
  try { body = JSON.parse(r.stdout); } catch { /* not JSON */ }
  if (r.status !== 0 || !body || body.success === false) {
    const why = body?.errors?.map(e => `${e.code ?? ''} ${e.message ?? ''}`.trim()).join('; ') || r.stderr.trim() || r.stdout.slice(0, 300) || `curl exit ${r.status}`;
    throw new Error(`${method} ${path.replace(/accounts\/[0-9a-f]+/, 'accounts/…')}: ${why}`);
  }
  return body.result;
}

try {
  // which account?
  let account = opt('account') ?? process.env.CLOUDFLARE_ACCOUNT_ID;
  if (!account) {
    const accounts = api('GET', '/accounts?per_page=50');
    if (accounts.length !== 1) throw new Error(`this token reaches ${accounts.length} accounts: pass --account <id>`);
    account = accounts[0].id;
  }

  // the family cloud database
  const bindings = [];
  if (d1Id) {
    bindings.push({ type: 'd1', name: 'DB', id: d1Id });
  } else if (d1Name) {
    let db = api('GET', `/accounts/${account}/d1/database?name=${encodeURIComponent(d1Name)}`).find(d => d.name === d1Name);
    if (!db && flag('create-d1')) { db = api('POST', `/accounts/${account}/d1/database`, { json: { name: d1Name } }); console.log(`database "${d1Name}" created`); }
    if (!db) throw new Error(`no D1 database called "${d1Name}" (add --create-d1 to make it)`);
    bindings.push({ type: 'd1', name: 'DB', id: db.uuid });
  }

  // the Worker itself: one multipart upload
  const metadata = join(work, 'metadata.json');
  writeFileSync(metadata, JSON.stringify({ main_module: upload.main, compatibility_date: upload.compatibilityDate, bindings }));
  const form = [`metadata=@${metadata};type=application/json`, ...upload.modules.map(m => `${m.name}=@${resolve(root, m.file)};filename=${m.name};type=${m.type}`)];
  api('PUT', `/accounts/${account}/workers/scripts/${name}`, { form });
  console.log(`Worker "${name}" uploaded${bindings.length ? ' with the family cloud' : ''}`);

  // reachable at <name>.<subdomain>.workers.dev
  api('POST', `/accounts/${account}/workers/scripts/${name}/subdomain`, { json: { enabled: true, previews_enabled: false } });
  const sub = api('GET', `/accounts/${account}/workers/subdomain`);
  console.log(`online: https://${name}.${sub.subdomain}.workers.dev`);
} catch (err) {
  console.error(String(err.message ?? err));
  process.exitCode = 1;
} finally {
  rmSync(work, { recursive: true, force: true });
}
