/**
 * Plays notes in time. The sound is given to the audio a moment before it is due (`ahead`, with how long to wait),
 * so a slow frame never breaks the rhythm; what is seen happens at its own time (`now`). After a longer stop
 * (a very slow frame, a page that was away) it goes on where it was: two notes never come out together.
 */
import type { SongNote } from '../../../data/songs';

export interface TuneNote { n: number; /** From the start (ms). */ at: number; /** How long it is held (s). */ hold: number; /** Loudness (1 = a touch). */ gain?: number }

/** The notes of a song at its speed; the first one of each line leans in a little. */
export function songTune(lines: readonly (readonly SongNote[])[], bpm: number): TuneNote[] {
  const beat = 60_000 / bpm, out: TuneNote[] = [];
  let at = 0;
  for (const line of lines) line.forEach((x, i) => { out.push({ n: x.n, at, hold: (x.beats * beat) / 1000, gain: i ? 0.88 : 1 }); at += x.beats * beat; });
  return out;
}
/** Notes one after the other, all the same length. */
export const evenTune = (notes: readonly number[], stepMs: number): TuneNote[] => notes.map((n, i) => ({ n, at: i * stepMs, hold: stepMs / 1000 }));

const TICK = 25, AHEAD = 150;
/** Starts at once; the function that comes back stops it. `end` comes when the last note has been held. */
export function playTune(notes: readonly TuneNote[], on: { ahead(x: TuneNote, delay: number): void; now(x: TuneNote, i: number): void; end(): void }): () => void {
  let t0 = performance.now() + 60, last = performance.now(), told = 0, shown = 0;
  const over = notes.length ? notes[notes.length - 1]!.at + notes[notes.length - 1]!.hold * 1000 : 0;
  const timer = window.setInterval(() => {
    const now = performance.now(), gap = now - last;
    last = now;
    if (document.hidden) { t0 += gap; return; }
    if (gap > AHEAD) t0 += gap - AHEAD; // (everything up to here was told already)
    while (told < notes.length && notes[told]!.at <= now - t0 + AHEAD) { const x = notes[told++]!; on.ahead(x, Math.max(0, x.at - (now - t0)) / 1000); }
    while (shown < notes.length && notes[shown]!.at <= now - t0) { on.now(notes[shown]!, shown); shown++; }
    if (now - t0 >= over) { window.clearInterval(timer); on.end(); }
  }, TICK);
  return () => window.clearInterval(timer);
}
