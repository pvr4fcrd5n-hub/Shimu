// @ts-nocheck
/**
 * The release gate (tools/release-gate.mjs): which commits Cloudflare may put online.
 *
 * Plain JavaScript on purpose, like the gate itself: it starts real `git` and `node` commands, and
 * the project carries no typings for Node's own modules (hence the line above).
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { decide, inBuilder } from '../../tools/release-rule.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

describe('the release gate', () => {
  it('lets only commits whose first line starts with "Release: " go online', () => {
    for (const yes of ['Release: the island with lessons', 'Release: 4', 'Release: x\n\nlong text', '  Release: padded  ', 'Release: ¡la isla con lecciones!']) {
      expect(decide(yes).release, yes).toBe(true);
    }
    for (const no of [
      '', '   ', '\n\n',
      'Add the lesson screen',
      'WIP checkpoint: lessons',
      'wip: half a screen',
      'Released the kraken',
      'Prerelease: almost',
      'Fix the gate\n\nRelease: not on the first line',
      'Merge branch \'main\' into work',
      'Revert "Release: the island with lessons"',
      // the mark is exact: capital R, colon, space, a name
      'release: lowercase', 'RELEASE: loud', 'Release 4: fixes', 'Release\n\nlong text', 'Release:', 'Release: ', 'Release:no space', 'Release : space before',
      // commits ABOUT releases and about this very tool must never publish
      'Release gate: ignore SHIMU_LOCAL in the builder',
      'release-rule: stricter matching',
      'release-gate.mjs: tidy the messages',
      'Release notes for the parents',
      'Release candidate: do not publish yet',
      'Release prep (not ready)',
      'Release-1', 'Release/2026-12',
      // work in progress, however it is dressed
      'Release WIP: half the lesson screen',
      'Release: wip, half the lesson screen',
      'Release: the island (WIP)',
      // look-alikes
      '\u200bRelease: zero-width start', 'Rеlease: cyrillic e', 'fixup! Release: x', 'squash! Release: x', 'amend! Release: x',
    ]) expect(decide(no).release, JSON.stringify(no)).toBe(false);
  });

  it('a skip mark always wins, wherever it is and however it is spelled', () => {
    for (const no of [
      '[skip ci] Release: not this one',
      'Release: almost [skip ci]',
      'Release: x\n\nsecond thoughts [no deploy]',
      'Release: x [CI Skip]',
      'Release: x [skip-ci]',
      'Release: x [WIP]',
      '[CF-Pages-Skip] Release: x',
      'Release: x [skip  ci]',
      'Release: x [skip_ci]',
      'Release: x [no ci]',
      'Release: x [no-deploy]',
      'Release: x [skip actions]',
      'Release: x [skip build]',
      'Release: x ［skip ci］',
      'Release: x\n\n***NO_CI***',
      'Release: fix (#12)\n\n* [skip ci] WIP: half',
    ]) expect(decide(no).release, no).toBe(false);
    expect(decide('Release: we skip ci talk in plain words').release).toBe(true);
  });

  it('knows when it runs inside Cloudflare\'s builder', () => {
    expect(inBuilder({})).toBe(false);
    expect(inBuilder({ CI: 'true', GITHUB_ACTIONS: 'true', SHIMU_LOCAL: '1' })).toBe(false);
    expect(inBuilder({ WORKERS_CI: '1' })).toBe(true);
    expect(inBuilder({ WORKERS_CI_COMMIT_SHA: 'abc' })).toBe(true);
    expect(inBuilder({ CF_PAGES: '1' })).toBe(true);
  });

  const scratch = mkdtempSync(join(tmpdir(), 'shimu-gate-'));
  afterAll(() => rmSync(scratch, { recursive: true, force: true }));
  /** A clean environment: nothing of the machine (or of a builder) that runs these tests leaks into the gate. */
  const env = (extra = {}) => {
    const base = { ...process.env, GIT_CEILING_DIRECTORIES: dirname(scratch), GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
    for (const k of Object.keys(base)) {
      if (k.startsWith('GIT_') && !['GIT_CEILING_DIRECTORIES', 'GIT_CONFIG_GLOBAL', 'GIT_CONFIG_NOSYSTEM'].includes(k)) delete base[k];
      if (k.startsWith('SHIMU_') || k.startsWith('WORKERS_CI') || k.startsWith('CF_PAGES')) delete base[k];
    }
    return { ...base, ...extra };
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
    expect(plain.stderr).toContain('does not start with "Release: "');
    const about = gate(repoWith('about', 'Release gate: stricter'));
    expect(about.status).toBe(1);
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

  it('never steps aside inside the builder, whatever a .env file or a build variable says', () => {
    const dir = repoWith('builder', 'Add the lesson screen');
    for (const builder of [{ WORKERS_CI: '1' }, { WORKERS_CI: '1', CI: 'true', WORKERS_CI_BRANCH: 'main' }, { WORKERS_CI_COMMIT_SHA: 'abc' }]) {
      const r = gate(dir, [], { ...builder, SHIMU_LOCAL: '1' });
      expect(r.status, JSON.stringify(builder)).toBe(1);
      expect(r.stderr).toContain('ignored');
      expect(r.stderr).toContain('NOT put online');
    }
    // GitHub's own checks are not the builder: they may run the dry-run commands
    expect(gate(dir, [], { CI: 'true', GITHUB_ACTIONS: 'true', SHIMU_LOCAL: '1' }).status).toBe(0);
  });

  it('--check warns when the folder holds more than the commit', () => {
    const dir = repoWith('dirty', 'Release: the island with lessons');
    expect(gate(dir, ['--check']).status).toBe(0);
    writeFileSync(join(dir, 'not-committed.txt'), 'x');
    const r = gate(dir, ['--check']);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('not-committed.txt');
  });

  it('refuses to start its checks from inside its own checks', () => {
    const r = gate(repoWith('nested', 'Release: the island with lessons'), [], { SHIMU_GATE_RUNNING: '1' });
    expect(r.status).toBe(3);
  });
});
