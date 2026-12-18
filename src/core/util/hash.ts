/** Short stable keys for content (dialogue lines…): the same text always gives the same key. */
import { hashString } from './rng';

/**
 * Key of a dialogue line (its bubbles joined): 32-bit hash in base 36, at most 7 characters.
 * Depends only on the text, so adding or reordering lines never shifts the keys of the others.
 */
export function lineKey(lines: readonly string[]): string {
  return hashString(lines.join('\n')).toString(36);
}
