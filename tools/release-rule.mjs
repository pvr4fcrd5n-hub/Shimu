/**
 * The rule of the release gate (tools/release-gate.mjs), alone, so tests can call it:
 * which commits may go online.
 *
 * The mark is exact on purpose — the first line must start with "Release: " (capital R, a colon,
 * a space, then the name of the release) — so that a commit ABOUT releases ("Release gate: …",
 * "release-rule: …", "Release notes for …") never publishes by accident.
 */

/**
 * Marks that mean "do not build this": the ones Cloudflare and GitHub understand, and the
 * near misses a person might type ("[skip  ci]", "[skip_ci]", "[no ci]", "[skip actions]").
 */
const SKIP_MARK = /[[［]\s*(?:(?:skip|no)[\s_-]*(?:ci|deploy|actions|build)|ci[\s_-]*skip|cf-pages-skip|wip)\s*[\]］]|\*\*\*NO_CI\*\*\*/i;

/** The one way to say "this is a release". Case matters. */
const RELEASE_MARK = /^Release: \S/;

/**
 * @param {string} message the whole commit message
 * @returns {{ release: boolean, subject: string, why: string }}
 */
export function decide(message) {
  const text = String(message ?? '').replace(/\r/g, '').trim();
  const subject = (text.split('\n')[0] ?? '').trim();
  if (!subject) return { release: false, subject, why: 'the commit message is empty' };
  if (SKIP_MARK.test(text)) return { release: false, subject, why: 'the commit message carries a skip mark' };
  if (/\bwip\b/i.test(subject)) return { release: false, subject, why: 'its first line says it is work in progress' };
  if (!RELEASE_MARK.test(subject)) return { release: false, subject, why: 'its first line does not start with "Release: "' };
  return { release: true, subject, why: 'its first line starts with "Release: "' };
}

/**
 * True inside Cloudflare's builder (Workers Builds sets WORKERS_CI and friends). There the gate
 * never steps aside, whatever SHIMU_LOCAL says: a committed .env file or a build variable in the
 * dashboard must not be able to open it.
 * @param {Record<string, string | undefined>} env
 */
export function inBuilder(env) {
  return Object.keys(env).some(k => k === 'WORKERS_CI' || k.startsWith('WORKERS_CI_') || k === 'CF_PAGES' || k.startsWith('CF_PAGES_'));
}
