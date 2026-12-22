/**
 * The name of a recorded line. The game and the tools that make the recordings (tools/voces) both
 * compute it from the text itself, so a clip is found without any list of texts: change a line and its
 * id changes, and the old recording is simply no longer asked for. Pure, no imports.
 */

/** NFC, runs of white space as one space, trimmed. Nothing else: capitals and signs change how a line is said. */
export const normalizeLine = (text: string): string => String(text ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();

/** cyrb53: a quick 53-bit hash (three thousand lines collide with a chance of about 1 in 2,000 million). */
function hash53(s: string): number {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return 4294967296 * (2097151 & b) + (a >>> 0);
}

/** The id of a line in a language; `who` = the friend whose own voice says it (none: the narrator). */
export const clipId = (lang: string, text: string, who?: string): string =>
  hash53(`${lang}\n${who ?? ''}\n${normalizeLine(text)}`).toString(36).padStart(11, '0');
