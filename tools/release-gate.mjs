#!/usr/bin/env node
/**
 * The release gate. Cloudflare builds every push to the main line and would put it online, and
 * work in progress is pushed there too (so nothing is lost). This script runs first in that build
 * (wrangler.jsonc → build.command) and stops it — the site keeps its last good version — unless
 * the commit being built says it is a release:
 *
 *   - ONLY a commit whose first line starts with "Release" goes online
 *     ("Release: the island with lessons", "Release 4: …");
 *   - a skip mark anywhere in the message ("[skip ci]", "[no deploy]", …) always wins: not online;
 *   - if the commit message cannot be read, nothing goes online either.
 *
 * A release is then checked once more (types, study packs) before the game is built.
 *
 * The gate is closed unless told otherwise: it does not try to guess whether it runs in
 * Cloudflare's builder. On your own machine, where nothing can go online by accident, say so:
 *
 *   SHIMU_LOCAL=1 npx wrangler dev                # (npm run site:dev does it for you)
 *   SHIMU_LOCAL=1 npx wrangler deploy --dry-run   # (npm run site:check)
 *   node tools/release-gate.mjs --check           # would the last commit go online? (no other checks)
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decide } from './release-rule.mjs';

function main() {
  const check = process.argv.includes('--check');
  if (!check && process.env.SHIMU_LOCAL === '1') return 0;

  let message = '';
  try {
    message = execFileSync('git', ['log', '-1', '--pretty=%B'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (err) {
    console.error('[release-gate] cannot read the commit message, so nothing goes online:', String(err?.message ?? err).split('\n')[0]);
    return 1;
  }
  const verdict = decide(message);
  if (!verdict.release) {
    console.error(`[release-gate] NOT put online: "${verdict.subject}" — ${verdict.why}. The site keeps its last version.`);
    console.error('[release-gate] (this stop is on purpose: only commits whose first line starts with "Release" are published)');
    return 1;
  }
  console.log(`[release-gate] release: "${verdict.subject}"`);
  if (check) return 0;

  // one more look before it goes online
  const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '..');
  for (const [what, cmd, args] of [
    ['types', 'npm', ['run', 'typecheck']],
    ['study packs', 'node', ['tools/validate-content.mjs']],
  ]) {
    console.log(`[release-gate] checking ${what}…`);
    const r = spawnSync(cmd, args, { cwd: root, stdio: 'inherit' });
    if (r.status !== 0) {
      console.error(`[release-gate] NOT put online: the ${what} check failed. The site keeps its last version.`);
      return 1;
    }
  }
  return 0;
}

// always runs: this file is only ever started as a command (the rule itself is in release-rule.mjs)
process.exit(main());
