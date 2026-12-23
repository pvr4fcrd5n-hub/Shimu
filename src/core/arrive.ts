/**
 * Letters that have not arrived yet (`Letter.day`, a parent's "Regalo sorpresa": core/surprise.ts).
 *
 * THE SECRET: such a letter is in the mailbox only so that it travels and is saved with the player. Whoever
 * reads a mailbox for a child asks `here(letter)` first; nobody but the Zona de papás may tell that it exists.
 * A leaf on purpose (types only): the Buzón, the presents, the selectors and the turn of the day all use it.
 */
import type { Ctx } from './ctx';
import type { Letter, Profile } from './types';

/** This letter is in the Buzón for real. */
export const here = (l: Pick<Letter, 'day'>): boolean => !l.day;

/**
 * The letters whose day has come arrive: now, and announced as any new one. Part of `ensureDay`, every
 * time and not only when the day turns: a player can come back from the cloud with today's day already built.
 */
export function arriveLetters(ctx: Ctx, p: Profile): void {
  for (const l of p.mailbox) {
    if (!l.day || l.day > ctx.day) continue;
    delete l.day;
    l.sentAt = ctx.now;
    ctx.emit({ type: 'letter', profile: p.id, letter: JSON.parse(JSON.stringify(l)) as Letter });
  }
}
