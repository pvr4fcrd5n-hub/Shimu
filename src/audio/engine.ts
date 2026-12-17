// Shimu audio engine: one lazily created AudioContext, unlocked by the first user gesture.
//
// Graph (built by `buildGraph`, shared with offline renders):
//
//   sfx voices ──► sfx bus ──────────────┐
//                     └─► sfx send ──► reverb ──► reverb return ─┐
//   track gains ─► music bus ─► duck ────┼──────────────────────────► master ─► limiter ─► out
//                                └─► music send ─► reverb (same)
//
// Everything is a no-op when Web Audio is missing. The context is suspended while the page is
// hidden and resumed when it comes back (or on the next gesture when the browser insists).

export interface Graph {
  ctx: BaseAudioContext;
  master: GainNode;
  sfx: GainNode;
  music: GainNode;
  duck: GainNode;
  limiter: DynamicsCompressorNode;
}

/** Music bus gain at full slider, relative to sfx. Keeps music clearly under the sfx. */
export const MUSIC_BASE = 0.85;
const MASTER_GAIN = 0.62;
const SFX_SEND = 0.13;
const MUSIC_SEND = 0.24;
const REVERB_RETURN = 0.55;

export function clamp(v: number, lo: number, hi: number): number {
  return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo;
}

/** Slider (0..1) to linear gain. Squared so the slider feels even to the ear. */
export function volumeCurve(v: number): number {
  const x = clamp(v, 0, 1);
  return x * x;
}

/** Smoothly move an AudioParam to `value` from whatever it is doing now (no clicks). */
export function glideParam(param: AudioParam, value: number, now: number, tau = 0.06): void {
  const p = param as AudioParam & { cancelAndHoldAtTime?: (t: number) => AudioParam };
  if (typeof p.cancelAndHoldAtTime === 'function') {
    p.cancelAndHoldAtTime(now);
  } else {
    const current = param.value;
    param.cancelScheduledValues(now);
    param.setValueAtTime(current, now);
  }
  param.setTargetAtTime(value, now, tau);
}

// ───────────────────────────── reverb ─────────────────────────────

const irCache = new WeakMap<BaseAudioContext, AudioBuffer>();

/** A small, dark, synthesized room (about 1.4 s). Deterministic so offline renders repeat. */
function impulse(ctx: BaseAudioContext): AudioBuffer {
  const cached = irCache.get(ctx);
  if (cached) return cached;
  const rate = ctx.sampleRate;
  const len = Math.floor(rate * 1.4);
  const pre = Math.floor(rate * 0.012);
  const buf = ctx.createBuffer(2, len, rate);
  let seed = 0x2f6b1a3;
  const rnd = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296 * 2 - 1;
  };
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = pre; i < len; i++) {
      const t = (i - pre) / rate;
      // The tail gets darker as it decays: one-pole low-pass whose cutoff falls with time.
      const k = 0.55 - 0.4 * Math.min(1, t / 1.2);
      lp += k * (rnd() - lp);
      d[i] = lp * Math.exp(-t * 4.2) * (t < 0.01 ? t / 0.01 : 1);
    }
  }
  irCache.set(ctx, buf);
  return buf;
}

export function buildGraph(ctx: BaseAudioContext, sfxVolume: number, musicVolume: number): Graph {
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -14;
  limiter.knee.value = 10;
  limiter.ratio.value = 10;
  limiter.attack.value = 0.004;
  limiter.release.value = 0.3;
  limiter.connect(ctx.destination);

  const master = ctx.createGain();
  master.gain.value = MASTER_GAIN;
  master.connect(limiter);

  const sfx = ctx.createGain();
  sfx.gain.value = volumeCurve(sfxVolume);
  sfx.connect(master);

  const music = ctx.createGain();
  music.gain.value = volumeCurve(musicVolume) * MUSIC_BASE;
  const duck = ctx.createGain();
  duck.gain.value = 1;
  music.connect(duck);
  duck.connect(master);

  try {
    const reverb = ctx.createConvolver();
    reverb.buffer = impulse(ctx);
    const ret = ctx.createGain();
    ret.gain.value = REVERB_RETURN;
    reverb.connect(ret);
    ret.connect(master);
    const sSend = ctx.createGain();
    sSend.gain.value = SFX_SEND;
    sfx.connect(sSend);
    sSend.connect(reverb);
    const mSend = ctx.createGain();
    mSend.gain.value = MUSIC_SEND;
    duck.connect(mSend);
    mSend.connect(reverb);
  } catch {
    // No convolver: dry only.
  }
  return { ctx, master, sfx, music, duck, limiter };
}

// ───────────────────────────── live engine ─────────────────────────────

type Ctor = typeof AudioContext;

function contextCtor(): Ctor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: Ctor; webkitAudioContext?: Ctor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

let ctx: AudioContext | null = null;
let graph: Graph | null = null;
let initialized = false;
let failed = false;
let userSuspended = false;
let hidden = false;
let resumeRequestedAt = -1;
const vols = { sfx: 0.8, music: 0.5 };
const listeners = new Set<() => void>();

export function audioSupported(): boolean {
  return !failed && contextCtor() !== null;
}

function notify(): void {
  for (const fn of listeners) {
    try { fn(); } catch { /* a listener must never break audio */ }
  }
}

/** Subscribe to context state changes (running, suspended, hidden…). Returns unsubscribe. */
export function onEngineChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

function ensureContext(): AudioContext | null {
  if (ctx || failed) return ctx;
  const C = contextCtor();
  if (!C) { failed = true; return null; }
  try {
    ctx = new C({ latencyHint: 'interactive' });
  } catch {
    try { ctx = new C(); } catch { failed = true; return null; }
  }
  graph = buildGraph(ctx, vols.sfx, vols.music);
  ctx.onstatechange = () => {
    const c = ctx;
    if (!c) return;
    const state = c.state as string;
    // Safari moves to 'interrupted' (calls, Siri) and then back to 'suspended'.
    if ((state === 'suspended' || state === 'interrupted') && !hidden && !userSuspended) tryResume();
    notify();
  };
  return ctx;
}

/** `fromGesture`: only a resume asked inside a gesture lets sfx play before 'running' arrives. */
function tryResume(fromGesture = false): void {
  if (!ctx) return;
  if (fromGesture) resumeRequestedAt = nowMs();
  try {
    const p = ctx.resume() as Promise<void> | undefined;
    p?.then(notify, () => { /* needs a gesture: the next tap will do it */ });
  } catch { /* old WebKit */ }
}

function trySuspend(): void {
  if (!ctx) return;
  try {
    const p = ctx.suspend() as Promise<void> | undefined;
    p?.then(notify, notify);
  } catch { /* ignore */ }
}

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

/** iOS (old WebKit) only unlocks after a buffer is started inside the gesture. */
function primeSilently(c: AudioContext): void {
  if (c.state === 'running') return;
  try {
    const src = c.createBufferSource();
    src.buffer = c.createBuffer(1, 1, c.sampleRate);
    src.connect(c.destination);
    src.onended = () => src.disconnect();
    src.start(0);
  } catch { /* ignore */ }
}

/** Call from inside a user gesture (the engine also listens for gestures itself). */
export function unlock(): void {
  if (failed || userSuspended || hidden) return;
  const c = ensureContext();
  if (!c) return;
  // Some gestures (pointerdown on iOS) do not count as activation: retry on every one.
  primeSilently(c);
  if (c.state !== 'running') tryResume(true);
}

const GESTURES = ['pointerdown', 'touchend', 'mousedown', 'keydown', 'click'] as const;

export function initEngine(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  if (!contextCtor()) { failed = true; return; }
  const onGesture = (): void => {
    if (!ctx || ctx.state !== 'running') unlock();
  };
  // Listeners stay installed: iOS can drop back to suspended after a call and needs a new tap.
  for (const type of GESTURES) window.addEventListener(type, onGesture, { capture: true, passive: true });
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => setHidden(document.visibilityState === 'hidden'));
    hidden = document.visibilityState === 'hidden';
  }
  window.addEventListener('pagehide', () => setHidden(true));
  window.addEventListener('pageshow', () => setHidden(typeof document !== 'undefined' && document.visibilityState === 'hidden'));
}

function setHidden(h: boolean): void {
  if (hidden === h) return;
  hidden = h;
  if (ctx) {
    if (h) trySuspend();
    else if (!userSuspended) tryResume();
  }
  notify();
}

/** App-level pause (parent area, ?nosound…). Survives visibility changes. */
export function suspendAudio(): void {
  userSuspended = true;
  if (ctx && ctx.state === 'running') trySuspend();
  notify();
}

export function resumeAudio(): void {
  userSuspended = false;
  if (ctx && !hidden) tryResume();
  notify();
}

export function getGraph(): Graph | null {
  return graph;
}

export function getContext(): AudioContext | null {
  return ctx;
}

export function isPageHidden(): boolean {
  return hidden;
}

/**
 * True when sound scheduled now will be heard about now: the context runs, or a resume was just
 * requested inside a gesture (so the very first tap still makes its sound).
 */
export function canPlay(): boolean {
  if (!ctx || hidden || userSuspended) return false;
  if (ctx.state === 'running') return true;
  return resumeRequestedAt >= 0 && nowMs() - resumeRequestedAt < 400;
}

export function isRunning(): boolean {
  return !!ctx && ctx.state === 'running' && !hidden && !userSuspended;
}

export function setVolumes(sfxVolume?: number, musicVolume?: number): void {
  if (sfxVolume !== undefined) vols.sfx = clamp(sfxVolume, 0, 1);
  if (musicVolume !== undefined) vols.music = clamp(musicVolume, 0, 1);
  if (!ctx || !graph) return;
  const now = ctx.currentTime;
  glideParam(graph.sfx.gain, volumeCurve(vols.sfx), now, 0.05);
  glideParam(graph.music.gain, volumeCurve(vols.music) * MUSIC_BASE, now, 0.08);
}

export function getVolumes(): { sfx: number; music: number } {
  return { ...vols };
}
