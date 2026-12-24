/**
 * The recorded voice: which recording says a line, the few kept at hand, and the first touch that lets
 * them sound. `speak()` (./tts.ts) asks here before it uses the device's voice; no screen has to know.
 */
import { clipId } from './clipId';
import { playClip, unlockPlayer } from './clipPlayer';
import { ClipGone, createSiteClips, type Clip, type ClipSource, type LoadedClip, type SiteClips } from './clipSet';

export type VoiceLang = 'es' | 'en';
/** A line as the game says it. */
export interface Line {
  text: string; lang: VoiceLang;
  /** The friend who says it: their own voice first, then the narrator's. */
  who?: string;
  /** The same line without the player's name: only looked for among the recordings, and then what is heard. */
  plain?: string;
}
/** `words`: when the recording is of `plain`, which word of the whole line each of its words is. */
export interface Found { source: ClipSource; clip: Clip; words: number[] | null }

/** The setting's normal speed; recordings are made at it. */
export const NORMAL_RATE = 0.95;
const KEEP = 24, KEEP_BYTES = 8e6;

/** Asked in this order. */
const sources: ClipSource[] = [];
const broken = new Set<string>();

const WORD = /[\p{L}\p{N}]+/gu;
/** plain "¡Hola! Soy Lumi" → whole "¡Hola, Ana! Soy Lumi": 0 2 3. */
export function wordMap(plain: string, whole: string): number[] {
  const all: string[] = whole.toLowerCase().match(WORD) ?? [];
  let at = 0;
  return (plain.toLowerCase().match(WORD) ?? []).map(w => {
    const i = all.indexOf(w, at);
    if (i >= 0) at = i + 1;
    return i >= 0 ? i : Math.max(0, at - 1);
  });
}

/** The recording of a line, or null: the device says it. */
export function findClip(l: Line): Found | null {
  if (!sources.some(s => s.size)) return null;
  for (const text of [l.text, l.plain]) {
    if (!text) continue;
    for (const who of l.who ? [l.who, undefined] : [undefined]) {
      const id = clipId(l.lang, text, who);
      for (const source of sources) {
        const clip = source.find(id);
        if (clip && !broken.has(clip.file)) return { source, clip, words: text === l.text ? null : wordMap(text, l.text) };
      }
    }
  }
  return null;
}

/**
 * The recording leaves out the player's name, and it was made with the natural voice itself (the chats in English,
 * docs/VOICES.md): where that voice lives on the device, it says the line whole.
 */
export const betterWhole = (l: Line, f: Found | null): boolean => !!f?.words && l.lang === 'en';

// ───────────── the ones at hand ─────────────

/** Oldest first. */
const kept = new Map<string, { bytes: number; got: Promise<LoadedClip> }>();

function get(f: Found): Promise<LoadedClip> {
  const k = f.clip.file, old = kept.get(k);
  if (old) { kept.delete(k); kept.set(k, old); return old.got; }
  const got = f.source.load(f.clip);
  kept.set(k, { bytes: f.clip.bytes, got });
  got.catch(e => { kept.delete(k); if (e instanceof ClipGone) broken.add(k); });
  let sum = 0;
  for (const x of kept.values()) sum += x.bytes;
  for (const [key, x] of kept) { if (kept.size <= KEEP && sum <= KEEP_BYTES || key === k) break; kept.delete(key); sum -= x.bytes; }
  return got;
}

let queue: Found[] = [], bringing = false, wanted: Line[] | null = null;
/** Brings the recordings of what is going to be said, one after another, without playing them. A new call forgets the rest of the last one. */
export function prepareClips(lines: Line[]): void {
  wanted = lines;
  const found = lines.slice(0, KEEP - 2).map(findClip).filter((f): f is Found => !!f);
  for (const { clip: { file } } of found) { const k = kept.get(file); if (k) { kept.delete(file); kept.set(file, k); } }
  queue = found.filter(f => !kept.has(f.clip.file));
  if (bringing || !queue.length) return;
  bringing = true;
  void (async () => {
    for (let f = queue.shift(); f; f = queue.shift()) await get(f).catch(() => undefined);
    bringing = false;
  })();
}

/** Plays a recording. `onFail`: nothing was heard, so the device can still say the line. Returns the stop. */
export function playFound(f: Found, rate: number, o: { onWord?: (i: number) => void; onEnd: () => void; onFail: () => void }): () => void {
  const { words } = f, onWord = o.onWord;
  return playClip(() => get(f), {
    rate: Math.min(1.6, Math.max(0.6, rate / NORMAL_RATE)),
    ...(onWord ? { onWord: (i: number) => onWord(words ? words[i] ?? i : i) } : {}),
    onEnd: o.onEnd,
    onFail: bad => { if (bad) { broken.add(f.clip.file); kept.delete(f.clip.file); } o.onFail(); },
  });
}

// ───────────── the site's own set ─────────────

export const siteClips: SiteClips = createSiteClips({
  base: 'voces/',
  fetch: (url, init) => fetch(url, init),
  caches: () => (typeof caches === 'undefined' ? null : caches),
  estimate: async () => navigator.storage?.estimate?.(),
});

const GESTURES = ['pointerdown', 'touchend', 'click', 'keydown'] as const;
const TIDY_MS = 25_000;
let started = false, armed = false;

/** The first touch unlocks the element that plays the recordings and the natural voice. */
export function armPlayer(): void {
  if (!armed && typeof window !== 'undefined') {
    armed = true;
    const touch = (): void => { if (unlockPlayer()) for (const g of GESTURES) window.removeEventListener(g, touch, { capture: true }); };
    for (const g of GESTURES) window.addEventListener(g, touch, { capture: true, passive: true });
  }
}
/** There are recordings: they may sound, and what a screen asked for is brought. */
function arm(): void {
  if (!sources.some(s => s.size)) return;
  armPlayer();
  if (wanted) prepareClips(wanted);
}

/** Adds a set of recordings (asked after the ones that are there). */
export function addClipSource(s: ClipSource): void {
  if (!sources.includes(s)) sources.push(s);
  arm();
}

/** Looks for the site's recordings. Called once, after the first screen is painted. */
export function startVoices(): void {
  if (started) return;
  started = true;
  const look = (): void => {
    void siteClips.start().then(() => {
      addClipSource(siteClips);
      setTimeout(() => void siteClips.tidy(), TIDY_MS);
    });
  };
  look();
  // (opened with no connection, and it comes back)
  window.addEventListener('online', () => { if (!siteClips.size) look(); });
}

/** For tests. */
export function resetVoices(): void { sources.length = 0; broken.clear(); kept.clear(); queue = []; wanted = null; }
