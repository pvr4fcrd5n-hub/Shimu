/** Cristales que cantan: the song that plays by itself keeps its rhythm, also when the device stumbles. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { playTune, songTune } from '../../src/ui/screens/chimes/tune';
import { SONGS, songNotes } from '../../src/data/songs';

/** Plays `id` on a clock that ticks as `tick` says (ms of each frame); when each note sounds, and when it is seen. */
function run(id: string, tick: (k: number) => number) {
  let now = 0, step: (() => void) | null = null;
  vi.stubGlobal('performance', { now: () => now });
  vi.stubGlobal('document', { hidden: false });
  vi.stubGlobal('window', { setInterval: (f: () => void) => { step = f; return 1; }, clearInterval: () => { step = null; } });
  const d = SONGS.find(s => s.id === id)!, notes = songTune(d.lines.map(l => songNotes(l)), d.bpm), heard: number[] = [], seen: number[] = [];
  let ended = false;
  playTune(notes, { ahead: (_x, delay) => heard.push(now + delay * 1000), now: (_x, i) => { expect(i).toBe(seen.length); seen.push(now); }, end: () => { ended = true; } });
  for (let k = 0; k < 20000 && step; k++) { now += tick(k); (step as (() => void) | null)?.(); }
  return { notes, heard, seen, ended };
}

describe('a song played by itself', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('every note comes in its time with frames of up to 120 ms', () => {
    for (const id of ['buns', 'corderito', 'bote', 'granja', 'cuna']) {
      const r = run(id, k => [25, 40, 120, 16, 70][k % 5]!);
      expect(r.ended).toBe(true);
      expect(r.heard.length).toBe(r.notes.length);
      r.heard.forEach((t, i) => { if (i) expect(t - r.heard[i - 1]!).toBeCloseTo(r.notes[i]!.at - r.notes[i - 1]!.at, 3); });
    }
  });
  it('after a stop it goes on where it was: never sooner than its time, never two at once', () => {
    const r = run('bote', k => (k % 40 === 39 ? 900 : 25));
    expect(r.ended).toBe(true);
    r.heard.forEach((t, i) => { if (i) expect(t - r.heard[i - 1]!).toBeGreaterThan(r.notes[i]!.at - r.notes[i - 1]!.at - 0.01); });
  });
});
