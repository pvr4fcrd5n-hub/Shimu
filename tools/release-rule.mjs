/**
 * The rule of the release gate (tools/release-gate.mjs), alone, so tests can call it:
 * which commits may go online.
 */
const SKIP_MARK = /\[\s*(skip[ -]ci|ci[ -]skip|no[ -]deploy|skip[ -]deploy|cf-pages-skip|wip)\s*\]/i;

/**
 * @param {string} message the whole commit message
 * @returns {{ release: boolean, subject: string, why: string }}
 */
export function decide(message) {
  const text = String(message ?? '').replace(/\r/g, '').trim();
  const subject = (text.split('\n')[0] ?? '').trim();
  if (!subject) return { release: false, subject, why: 'the commit message is empty' };
  if (SKIP_MARK.test(text)) return { release: false, subject, why: 'the commit message carries a skip mark' };
  if (/^wip\b/i.test(subject)) return { release: false, subject, why: 'it is work in progress' };
  if (!/^release\b/i.test(subject)) return { release: false, subject, why: 'its first line does not start with "Release"' };
  return { release: true, subject, why: 'its first line starts with "Release"' };
}
