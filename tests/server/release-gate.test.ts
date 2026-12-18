// @ts-nocheck
/**
 * The release gate (tools/release-gate.mjs): which commits Cloudflare may put online.
 *
 * Plain JavaScript on purpose, like the gate itself: it starts real `git` and `node` commands, and
 * the project carries no typings for Node's own modules (hence the line above).
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { decide } from '../../tools/release-rule.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

describe('the release gate', () => {
  it('lets only commits that say "Release" go online', () => {
    for (const yes of ['Release: the island with lessons', 'release 4: fixes', 'Release\n\nlong text', '  Release: padded  ', 'RELEASE: loud']) {
      expect(decide(yes).release, yes).toBe(true);
    }
    for (const no of [
      '', '   ', '\n\n',
      'Add the lesson screen',
      'WIP checkpoint: lessons',
      'wip: half a screen',
      'Released the kraken',                                  // "Release" must be a whole word
      'Prerelease: almost',
      'Fix the gate\n\nRelease: not on the first line',
      'Merge branch \'main\' into work',
      'Revert "Release: the island with lessons"',
    ]) expect(decide(no).release, JSON.stringify(no)).toBe(false);
  });

  it('a skip mark always wins, wherever it is', () => {
    for (const no of [
      '[skip ci] Release: not this one',
      'Release: almost [skip ci]',
      'Release: x\n\nsecond thoughts [no deploy]',
      'Release: x [CI Skip]',
      'Release: x [skip-ci]',
      'Release: x [WIP]',
      '[CF-Pages-Skip] Release: x',
    ]) expect(decide(no).release, no).toBe(false);
    expect(decide('Release: we skip ci talk in plain words').release).toBe(true);
  });

  const scratch = mkdtempSync(join(tmpdir(), 'shimu-gate-'));
  afterAll(() => rmSync(scratch, { recursive: true, force: true }));
  const env = (extra = {}) => {
    const base = { ...process.env, GIT_CEILING_DIRECTORIES: dirname(scratch), GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', ...extra };
    for (const k of Object.keys(base)) if (k.startsWith('GIT_') && !['GIT_CEILING_DIRECTORIES', 'GIT_CONFIG_GLOBAL', 'GIT_CONFIG_NOSYSTEM'].includes(k)) delete base[k];
    if (!('SHIMU_LOCAL' in extra)) delete base.SHIMU_LOCAL;
    return base;
  };
  const gate = (cwd, args = [], extra = {}) =>
    spawnSync(process.execPath, [join(ROOT, 'tools/release-gate.mjs'), ...args], { cwd, env: env(extra), encoding: 'utf8' });
  const repoWith = (name, message) => {
    const dir = join(scratch, name);
    const git = (...args) => execFileSync('git', args, { cwd: dir, env: env(), stdio: 'pipe' });
    execFileSync('git', ['init', '-q', dir], { env: env(), stdio: 'pipe' });
    git('-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgsign=false', 'commit', '-q', '--allow-empty', '-m', message);
    return dir;
  };

  it('is closed by default: work in progress stops the build', () => {
    const r = gate(repoWith('wip', '[skip ci] WIP checkpoint: lessons'));
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('NOT put online');
    const plain = gate(repoWith('plain', 'Add the lesson screen'));
    expect(plain.status).toBe(1);
    expect(plain.stderr).toContain('does not start with "Release"');
  });

  it('stops the build when there is no commit to read', () => {
    const empty = join(scratch, 'nowhere');
    execFileSync('mkdir', ['-p', empty]);
    const r = gate(empty);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('cannot read the commit message');
  });

  it('opens for a release, and steps aside on a machine that says it is local', () => {
    const release = repoWith('release', 'Release: the island with lessons');
    const ok = gate(release, ['--check']);
    expect(ok.status).toBe(0);
    expect(ok.stdout).toContain('release: "Release: the island with lessons"');
    // local: no question asked, whatever the commit is
    expect(gate(repoWith('local', 'WIP anything'), [], { SHIMU_LOCAL: '1' }).status).toBe(0);
    // …but only the exact word counts
    expect(gate(repoWith('local2', 'WIP anything'), [], { SHIMU_LOCAL: 'yes' }).status).toBe(1);
  });
});
