/**
 * Plays one recording at a time on ONE <audio> element (an element keeps the voice's pitch when it is
 * played faster or slower). iOS lets an element start by itself only once it was started inside a
 * gesture, so the same one is kept for ever, unlocked with a moment of silence at the first touch, and
 * only its `src` changes. It is given blob addresses: Safari asks for a file in pieces, and an answer
 * from the service worker's cache does not come in pieces.
 */
import type { LoadedClip } from './clipSet';

/** Not sounding after this long: the line is said by the device instead. */
export const START_MS = 1200;
/** Sounding, and not moving for this long: it is over. */
const STUCK_MS = 4000;
/** 10 ms of silence. */
const SILENCE = 'data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';

export interface PlayOpts {
  rate: number;
  /** How long it may take to sound (START_MS). */
  startMs?: number;
  onWord?: (index: number) => void;
  /** It sounded and it is over (`cut`: from outside, or it got stuck). */
  onEnd: (cut: boolean) => void;
  /** It never sounded. `broken`: the file came, and the browser cannot play it. */
  onFail: (broken: boolean) => void;
}

type Pitchy = HTMLAudioElement & { webkitPreservesPitch?: boolean };
let el: Pitchy | null = null, unlocked = false, playing = false;

function element(): Pitchy | null {
  if (el) return el;
  try {
    if (typeof Audio === 'undefined') return null;
    el = new Audio();
    el.preload = 'auto';
    el.preservesPitch = true;
    el.webkitPreservesPitch = true;
  } catch { el = null; }
  return el;
}

/** Call inside a gesture (again and again until it answers true: not every gesture counts for iOS). */
export function unlockPlayer(): boolean {
  if (unlocked || playing) return unlocked;
  const a = element();
  if (!a) return true;
  try {
    a.src = SILENCE;
    a.play()?.then(() => { unlocked = true; }, () => undefined);
  } catch { /* the next touch will do */ }
  return false;
}

/** Plays what `load` brings. Exactly one of `onEnd` and `onFail` is called, once, unless it is stopped. Returns the stop. */
export function playClip(load: () => Promise<LoadedClip>, o: PlayOpts): () => void {
  const a = element();
  let state: 'waiting' | 'sounding' | 'over' = 'waiting', url = '', starts: readonly number[] = [], word = -1, held = false;
  let last = -1, still = 0;
  let deadline: ReturnType<typeof setTimeout> | undefined, next: ReturnType<typeof setTimeout> | undefined, guard: ReturnType<typeof setInterval> | undefined;

  /** What waits for the page to be seen. */
  let later: (() => void) | null = null;
  const hidden = (): boolean => typeof document !== 'undefined' && document.visibilityState === 'hidden';
  const seen = (then: () => void): void => { if (hidden()) later = then; else then(); };
  const arm = (): void => { clearTimeout(deadline); deadline = setTimeout(() => fail(), o.startMs ?? START_MS); };

  const over = (then?: () => void): void => {
    if (state === 'over') return;
    state = 'over';
    clearTimeout(deadline); clearTimeout(next); clearInterval(guard);
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onHide);
    if (a && url) {
      a.onplaying = a.onended = a.onerror = a.onpause = null;
      try { a.pause(); } catch { /* ignore */ }
      URL.revokeObjectURL(url);
    }
    playing = false;
    then?.();
  };
  const fail = (broken = false): void => over(() => o.onFail(broken));
  const end = (cut = false): void => over(() => o.onEnd(cut));

  /** The word that is being said now, and a look again when the next one starts. */
  const words = (): void => {
    if (state !== 'sounding' || !a || !starts.length) return;
    clearTimeout(next);
    const t = a.currentTime + 0.02;
    let i = word;
    while (i + 1 < starts.length && starts[i + 1] <= t) i++;
    if (i !== word) { word = i; o.onWord?.(i); }
    if (i + 1 < starts.length) next = setTimeout(words, Math.min(200, Math.max(15, ((starts[i + 1] - t) / o.rate) * 1000)));
  };
  const sounding = (): void => {
    if (state !== 'waiting') return;
    state = 'sounding';
    unlocked = true;
    clearTimeout(deadline);
    guard = setInterval(() => {
      if (!a || held) return;
      if (a.currentTime !== last) { last = a.currentTime; still = 0; } else if ((still += 500) >= STUCK_MS) end(true);
    }, 500);
    if (hidden()) { held = true; a?.pause(); return; } // (it was left between the order and the sound)
    if (o.onWord) words();
  };
  // the app goes to the background: the voice waits, as the music does
  const onHide = (): void => {
    if (!a) return;
    if (state === 'waiting') {
      if (hidden()) { clearTimeout(deadline); return; }
      const then = later;
      later = null; arm(); then?.();
      return;
    }
    if (document.visibilityState === 'hidden') { held = true; a.pause(); } else if (held) {
      held = false; still = 0;
      a.play()?.then(words, () => end(true));
    }
  };

  if (!a) { queueMicrotask(() => fail()); return () => over(); }
  playing = true;
  if (!hidden()) arm();
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onHide);
  load().then(c => seen(() => {
    if (state !== 'waiting') return;
    starts = c.starts;
    url = URL.createObjectURL(c.blob);
    a.onplaying = sounding;
    a.onended = () => end();
    a.onerror = () => { if (a.src === url) { if (state === 'waiting') fail(true); else end(true); } };
    // paused by somebody else (a call, the headphones): the line ends there
    a.onpause = () => { if (state === 'sounding' && !held && !a.ended) end(true); };
    a.src = url;
    // (a new src puts the speed back to the default one)
    a.defaultPlaybackRate = a.playbackRate = o.rate;
    const p = a.play();
    p?.then(sounding, (e: unknown) => seen(() => { if (state === 'waiting') fail((e as Error | null)?.name === 'NotSupportedError'); }));
  })).catch(() => seen(fail));
  return () => over();
}
