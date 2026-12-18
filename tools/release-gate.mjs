#!/usr/bin/env node
/**
 * The release gate. Cloudflare builds every push to the main line and would put it online, and
 * work in progress is pushed there too (so nothing is lost). This script runs first in that build
 * (wrangler.jsonc → build.command) and stops it — the site keeps its last good version — unless
 * the commit being built says it is a release:
 *
 *   - ONLY a commit whose first line starts with "Release: " goes online
 *     ("Release: the island with lessons"). Exactly that: capital R, colon, space;
 *   - a skip mark anywhere in the message ("[skip ci]", "[no deploy]", …) always wins: not online;
 *   - if the commit message cannot be read, nothing goes online either.
 *
 * A release is then checked once more (types, every test, study packs) before the game is built:
 * a red check stops it, and the site keeps its last version.
 *
 * The gate is closed unless told otherwise. On your own machine, where nothing can go online by
 * accident, say so:
 *
 *   SHIMU_LOCAL=1 npx wrangler dev                # (npm run site:dev does it for you)
 *   SHIMU_LOCAL=1 npx wrangler deploy --dry-run   # (npm run site:check)
 *   node tools/release-gate.mjs --check           # would the last commit go online? (no other checks)
 *
 * Inside Cloudflare's builder SHIMU_LOCAL is ignored: wrangler loads .env files into the
 * environment, and neither such a file nor a build variable may open the gate. Never put
 * SHIMU_LOCAL in a .env file or in the dashboard.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decide, inBuilder } from './release-rule.mjs';

const git = args => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

function main() {
  const check = process.argv.includes('--check');
  if (!check && process.env.SHIMU_LOCAL === '1') {
    if (!inBuilder(process.env)) return 0;
    console.error('[release-gate] SHIMU_LOCAL is set inside the builder: ignored (remove it from .env files and build variables).');
  }

  let message = '';
  try {
    message = git(['log', '-1', '--pretty=%B']);
  } catch (err) {
    console.error('[release-gate] cannot read the commit message, so nothing goes online:', String(err?.message ?? err).split('\n')[0]);
    return 1;
  }
  const verdict = decide(message);
  if (!verdict.release) {
    console.error(`[release-gate] NOT put online: "${verdict.subject}" — ${verdict.why}. The site keeps its last version.`);
    console.error('[release-gate] (this stop is on purpose: only commits whose first line starts with "Release: " are published)');
    return 1;
  }
  console.log(`[release-gate] release: "${verdict.subject}"`);
  if (check) {
    // the checks before a release look at the files on disk; the builder gets only what is committed
    let dirty = '';
    try { dirty = git(['status', '--porcelain']).trim(); } catch { /* not a repository any more: nothing to add */ }
    if (dirty) {
      const lines = dirty.split('\n');
      console.error(`[release-gate] WARNING: ${lines.length} file(s) differ from this commit or are not in it. Cloudflare builds the commit, not your folder:`);
      console.error(lines.slice(0, 12).map(l => '    ' + l).join('\n'));
      return 2;
    }
    return 0;
  }

  // one more look before it goes online
  if (process.env.SHIMU_GATE_RUNNING === '1') {
    console.error('[release-gate] started from inside its own checks: stopped (a test must use --check).');
    return 3;
  }
  const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '..');
  for (const [what, cmd, args] of [
    ['types', 'npm', ['run', 'typecheck']],
    ['tests', 'npm', ['test']],
    ['study packs', 'node', ['tools/validate-content.mjs']],
  ]) {
    console.log(`[release-gate] checking ${what}…`);
    const r = spawnSync(cmd, args, { cwd: root, stdio: 'inherit', env: { ...process.env, SHIMU_GATE_RUNNING: '1' } });
    if (r.status !== 0) {
      console.error(`[release-gate] NOT put online: the ${what} check failed. The site keeps its last version.`);
      return 1;
    }
  }
  return 0;
}

// always runs: this file is only ever started as a command (the rule itself is in release-rule.mjs)
process.exit(main());
