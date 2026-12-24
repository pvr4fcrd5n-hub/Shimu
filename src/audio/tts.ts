// Read-aloud: a recorded clip when there is one for the line (./voices.ts), then the natural voice where
// a parent downloaded it (./natural.ts), and window.speechSynthesis for everything else and whenever the
// one before does not sound. Never two at once; only the natural voice may hand over half way, between
// two sentences. Never throws; when speech is missing or turned off, `onEnd` still fires (asynchronously)
// so the UI never waits forever.
//
// Browser quirks handled here:
// - voices arrive late (voiceschanged) and may be empty on the first call;
// - Chrome stops long utterances after ~15 s: text is chunked by sentence;
// - Chrome can garbage-collect an utterance and never fire `end`: we keep a reference, and a
//   watchdog moves on if `end` never comes;
// - cancel() before speaking; speaking right after cancel() can be dropped, so we wait a tick;
// - iOS needs the first speak() inside a gesture: `primeSpeech()` is called from unlock().

import { duckHold, duckRelease } from './music';
import { natural } from './natural';
import { chunkText, countWords } from './say';
import { betterWhole, findClip, type Line, playFound, prepareClips } from './voices';

export type SpeechLang = 'es' | 'en';

export interface SpeakOpts {
  /** 0.5..1.5; defaults to the voiceRate setting */
  rate?: number;
  /** Called once when speech finishes, fails, is stopped or is replaced. */
  onEnd?: () => void;
  /** The word being said now, counted from 0 (words = runs of letters and digits). Not every voice tells. */
  onWord?: (index: number) => void;
  /** The friend who says it (npc id, or `cuento`: a page of a story or a film): their own recorded voice first, then the narrator's. */
  who?: string;
  /**
   * The same line without the player's name ("¡Hola! Soy Lumi." for "¡Hola, Ana! Soy Lumi."). Names are
   * never recorded: this is only looked for among the recordings, and then it is what is heard.
   */
  plain?: string;
  /** Only this voice of the natural ones (a sample): no recording is looked for. */
  voice?: string;
}

const settings = { enabled: true, rate: 0.95 };
const DUCK_KEY = 'tts';
const DUCK_AMOUNT = 0.6;

let voices: SpeechSynthesisVoice[] = [];
let initialized = false;
let primed = false;
let session = 0;
let pendingEnd: (() => void) | null = null;
let currentUtterance: SpeechSynthesisUtterance | null = null;
let stopClip: (() => void) | null = null;
let watchdog: ReturnType<typeof setTimeout> | null = null;
let startTimer: ReturnType<typeof setTimeout> | null = null;

function synth(): SpeechSynthesis | null {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    if (typeof SpeechSynthesisUtterance === 'undefined') return null;
    return window.speechSynthesis;
  } catch {
    return null;
  }
}

export function ttsAvailable(): boolean {
  return synth() !== null;
}

function loadVoices(): void {
  const s = synth();
  if (!s) return;
  try { voices = s.getVoices() ?? []; } catch { voices = []; }
}

export function initTts(): void {
  if (initialized) return;
  initialized = true;
  const s = synth();
  if (!s) return;
  loadVoices();
  try {
    if (typeof s.addEventListener === 'function') s.addEventListener('voiceschanged', loadVoices);
    else s.onvoiceschanged = loadVoices;
  } catch { /* ignore */ }
  // Chrome can keep speaking (or stay "speaking") across reloads.
  try { s.cancel(); } catch { /* ignore */ }
}

export function setTtsSettings(enabled?: boolean, rate?: number): void {
  if (enabled !== undefined) {
    settings.enabled = enabled;
    if (!enabled) stopSpeaking();
    natural.allow(enabled);
  }
  if (rate !== undefined && Number.isFinite(rate)) settings.rate = Math.min(1.5, Math.max(0.5, rate));
}

// Novelty voices on Apple systems: never pick these for kids' reading.
const NOVELTY = /^(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|deranged|hysterical|pipe organ)\b/i;
const QUALITY = /(natural|neural|enhanced|premium|online|google|siri)/i;
const LATAM = /^es-(mx|us|419|co|ar|cl|pe|ve|ec|gt|cr|pa|do|pr|uy|py|bo|sv|hn|ni|cu)$/;

function scoreVoice(v: SpeechSynthesisVoice, lang: SpeechLang): number {
  const l = (v.lang || '').replace('_', '-').toLowerCase();
  if (!l.startsWith(lang)) return -1;
  let s: number;
  if (lang === 'es') {
    if (l === 'es-mx') s = 100;
    else if (l === 'es-us' || l === 'es-419') s = 85;
    else if (LATAM.test(l)) s = 70;
    else if (l === 'es-es') s = 50;
    else s = 40;
  } else {
    if (l === 'en-us') s = 100;
    else if (l === 'en-gb') s = 85;
    else s = 60;
  }
  if (NOVELTY.test(v.name)) s -= 80;
  if (QUALITY.test(v.name)) s += 8;
  if (v.localService) s += 2; // works offline, starts faster
  if (v.default) s += 1;
  return s;
}

export function pickVoice(lang: SpeechLang): SpeechSynthesisVoice | null {
  if (voices.length === 0) loadVoices();
  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -1;
  for (const v of voices) {
    const sc = scoreVoice(v, lang);
    if (sc > bestScore) { best = v; bestScore = sc; }
  }
  return bestScore >= 0 ? best : null;
}

function clearTimers(): void {
  if (watchdog) { clearTimeout(watchdog); watchdog = null; }
  if (startTimer) { clearTimeout(startTimer); startTimer = null; }
}

function finish(): void {
  clearTimers();
  currentUtterance = null;
  stopClip = null;
  duckRelease(DUCK_KEY);
  const cb = pendingEnd;
  pendingEnd = null;
  if (cb) {
    try { cb(); } catch { /* the caller's problem, not ours */ }
  }
}

/** Speak `text`. Replaces whatever is being spoken. */
export function speak(text: string, lang: SpeechLang, opts?: SpeakOpts): void {
  try {
    initTts();
    const s = synth();
    let busy = false;
    try { busy = !!s && (s.speaking || s.pending || currentUtterance !== null); } catch { /* ignore */ }
    stopSpeaking();
    const id = ++session;
    pendingEnd = opts?.onEnd ?? null;
    const line: Line = { text, lang, who: opts?.who, plain: opts?.plain }, able = settings.enabled && !!text;
    const rate = clampRate(opts?.rate), heard = {
      onWord: opts?.onWord && ((i: number) => { if (id === session) try { opts.onWord!(i); } catch { /* the caller's problem */ } }),
      onEnd: () => { if (id === session) finish(); },
    };
    const byDevice = (): void => speakByDevice(id, busy, text, lang, opts);
    const byNatural = (or: () => void): void => {
      stopClip = able ? natural.say(line, { ...heard, rate, voice: opts?.voice, onFail: (rest, words) => { if (id === session) { stopClip = null; speakByDevice(id, busy, rest, lang, opts, words); } } }) : null;
      if (stopClip) duckHold(DUCK_KEY, DUCK_AMOUNT); else or();
    };
    const clip = able && !opts?.voice ? findClip(line) : null;
    if (!clip) { byNatural(byDevice); return; }
    const byClip = (): void => {
      duckHold(DUCK_KEY, DUCK_AMOUNT);
      stopClip = playFound(clip, rate, { ...heard, onFail: () => { if (id === session) byNatural(byDevice); } });
    };
    if (betterWhole(line, clip)) byNatural(byClip); else byClip();
  } catch {
    finish();
  }
}

/** Brings the voice of lines that will be said soon (nothing is heard). A new call replaces the last one. */
export function prepareSpeech(lines: Line[]): void {
  try { if (settings.enabled) { prepareClips(lines); natural.prepare(lines); } } catch { /* it only saves time */ }
}

const clampRate = (rate = settings.rate): number => Math.min(1.5, Math.max(0.5, rate));

/** The device's own voice. `id` is the session it belongs to; `said`: the words of the line that were said already. */
function speakByDevice(id: number, busy: boolean, text: string, lang: SpeechLang, opts?: SpeakOpts, said = 0): void {
  try {
    const s = synth();
    const chunks = chunkText(text ?? '');
    if (!s || !settings.enabled || chunks.length === 0) {
      setTimeout(() => { if (id === session) finish(); }, 0);
      return;
    }
    const voice = pickVoice(lang);
    const rate = clampRate(opts?.rate);
    duckHold(DUCK_KEY, DUCK_AMOUNT);

    const sayChunk = (i: number): void => {
      if (id !== session) return;
      if (i >= chunks.length) { finish(); return; }
      clearTimers();
      const u = new SpeechSynthesisUtterance(chunks[i]);
      u.lang = voice?.lang?.replace('_', '-') ?? (lang === 'es' ? 'es-MX' : 'en-US');
      if (voice) u.voice = voice;
      u.rate = rate;
      u.pitch = 1;
      u.volume = 1;
      if (opts?.onWord) {
        const before = said + chunks.slice(0, i).reduce((a, c) => a + countWords(c), 0);
        u.onboundary = (e) => {
          if (id !== session || (e.name && e.name !== 'word')) return;
          try { opts.onWord!(before + countWords(chunks[i].slice(0, e.charIndex))); } catch { /* the caller's problem */ }
        };
      }
      let done = false;
      const next = (): void => {
        if (done || id !== session) return;
        done = true;
        sayChunk(i + 1);
      };
      u.onend = next;
      u.onerror = (e) => {
        if (id !== session) return;
        const err = (e as SpeechSynthesisErrorEvent).error;
        if (err === 'interrupted' || err === 'canceled') { if (!done) { done = true; finish(); } return; }
        next(); // skip a chunk that failed (e.g. synthesis-failed) and keep going
      };
      currentUtterance = u;
      // If 'end' never arrives (GC bug, stuck engine), move on after a generous estimate.
      const expectMs = (chunks[i].length / (13 * rate)) * 1000 + 5000;
      watchdog = setTimeout(() => {
        if (id !== session || done) return;
        done = true; // so the 'interrupted' error fired by cancel() does not end the session
        try { s.cancel(); } catch { /* ignore */ }
        startTimer = setTimeout(() => sayChunk(i + 1), 80);
      }, expectMs);
      try {
        if (s.paused) s.resume();
        s.speak(u);
      } catch {
        next();
      }
    };

    // Speaking right after cancel() is dropped by some engines; when idle, speak at once so
    // the call stays inside the user's gesture (iOS).
    if (busy) {
      startTimer = setTimeout(() => sayChunk(0), 80);
    } else {
      sayChunk(0);
    }
  } catch {
    finish();
  }
}

export function stopSpeaking(): void {
  session++;
  clearTimers();
  stopClip?.();
  const s = synth();
  if (s) {
    try { if (s.speaking || s.pending || currentUtterance) s.cancel(); } catch { /* ignore */ }
  }
  finish();
}

/** iOS: the first speak() must happen inside a user gesture. Speak an empty, silent utterance. */
export function primeSpeech(): void {
  if (primed) return;
  const s = synth();
  if (!s) return;
  primed = true;
  initTts();
  try {
    if (s.speaking || s.pending) return;
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    s.speak(u);
  } catch { /* ignore */ }
}

export function isSpeaking(): boolean {
  return currentUtterance !== null || stopClip !== null;
}
