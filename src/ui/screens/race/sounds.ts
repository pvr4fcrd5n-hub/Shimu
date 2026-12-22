/** The moments of a race the world tells → their sounds. Bolts picked one after the other climb a scale. */
import type { RaceSound } from '../../../engine/api';
import type { App } from '../../app/context';

/** A major scale without the notes that rub (semitones): the ten bolts of the bar walk up it. */
const STEPS = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
/** Bolts farther apart than this start again from the bottom. */
const ROW_MS = 1500;

export function raceSounds(audio: Pick<App['audio'], 'sfx'>): (what: RaceSound) => void {
  let row = 0, last = 0;
  return what => {
    switch (what) {
      case 'count': audio.sfx('raceCount'); break;
      case 'go': row = 0; audio.sfx('raceGo'); break;
      case 'bolt': {
        const now = performance.now();
        row = now - last < ROW_MS ? Math.min(row + 1, STEPS.length - 1) : 0;
        last = now;
        audio.sfx('raceBolt', { pitch: 2 ** (STEPS[row]! / 12) });
        break;
      }
      case 'full': audio.sfx('raceFull'); break;
      case 'turbo': row = 0; audio.sfx('raceTurbo'); break;
      case 'pad': audio.sfx('racePad'); break;
      case 'jump': audio.sfx('raceJump'); break;
      case 'land': audio.sfx('raceLand'); break;
      case 'bump': audio.sfx('raceBump'); break;
      case 'right': audio.sfx('raceRight'); break;
      case 'wrong': audio.sfx('raceWrong'); break;
      case 'lap': audio.sfx('raceLap'); break;
      case 'pass': audio.sfx('racePass'); break;
      case 'finish': audio.sfx('raceFinish'); break;
    }
  };
}
