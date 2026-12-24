/**
 * English, spelled for the natural voice: it has no table of sounds, so a word it says wrong is given to it in a spelling
 * with which it says it right. Nobody sees this. Pure and without imports: the game uses it for what the device says
 * (naturalLine.ts), and tools/voces/pack.mjs for what is recorded with the same voice.
 */

/**
 * The words the voice says wrong in English, written the way it says them right (nobody sees this). Each one was heard
 * before and after (docs/VOICES.md): one word for one word, so the light stays on its word.
 */
const SAID_EN: Record<string, string> = {
  // people of the lessons and the islands: "Loop", "Carol", "Bado", "Alida"
  lupe: 'loopay', caro: 'káro', beto: 'bayto', olita: 'ohleeta', olitas: 'ohleetas',
  // "peer", "cloth", "close it", "Kate", "tackle", "hand", "all", "girl"
  pear: 'pair', pears: 'pairs', clothes: 'cloze', closet: 'closset', kite: 'kyte', kites: 'kytes', taco: 'tahco', tacos: 'tahcos',
  hen: 'henn', hens: 'henns', owl: 'owel', owls: 'owels', growl: 'growel', growls: 'growels',
};
/** The ones that are only unclear when they are the whole text (a word to touch in a lesson). */
const ALONE_EN: Record<string, string> = { the: 'thee', at: 'att', were: 'wur', howl: 'howl!.', sixth: 'sixth!.', salad: 'salad!.' };
/** "read" is "red" after these. */
const PAST = /\b(?:yesterday|last|ago|have|has|had|was|were|he|she|it)\b/i;

/** One sentence or two, in the spelling to give to the voice. */
export function englishFor(piece: string): string {
  const own = (o: Record<string, string>, w: string): string => (Object.prototype.hasOwnProperty.call(o, w) ? o[w] : '');
  const alone = own(ALONE_EN, piece.replace(/\.$/, '').toLowerCase());
  if (alone) return /\.$/.test(alone) ? alone : `${alone}.`;
  const present = !PAST.test(piece);
  return piece
    // ("…," says Leo.) a sentence that begins with it: "say's"
    .replace(/^says\b/i, w => (w[0] === 'S' ? 'Sez' : 'sez'))
    // "no." at the end of a sentence is taken for "number"
    .replace(/(\p{L} no)\.(?=\s|$)/giu, '$1h.')
    .replace(/\p{L}+/gu, w => {
      const low = w.toLowerCase(), said = low === 'read' && present ? 'reed' : own(SAID_EN, low);
      return !said ? w : w === low ? said : said[0].toUpperCase() + said.slice(1);
    })
    // with a capital it is "soap" (and the first word of all always has one)
    .replace(/Soup\b/g, (w, at: number) => (at ? 'soup' : 'Soupe'))
    // the last letter of a word with a gap: "p … n"
    .replace(/(^\p{L}… )n\.$/iu, '$1en.')
    // it adds a sound after a colon, and one more word after the last dots
    .replace(/:(?=\s)/g, ',')
    .replace(/([.!?]?)…$/, (_, end: string) => end || '.');
}
