// Shimu audio façade. Everything here is safe to call at any time: before unlock (music waits),
// without Web Audio (no-ops) and without speechSynthesis (onEnd still fires).

import {
  audioSupported, initEngine, isRunning, resumeAudio, setVolumes, suspendAudio, unlock as unlockEngine,
} from './engine';
import { type AguaSfx, playAgua } from './sfxAguas';
import { type BeeOpts, type BeeSound, playBee } from './sfxBee';
import { type CrystalOpts, playCrystal } from './crystals';
import { currentMusic, duck, duckHold, duckRelease, MUSIC_TRACKS, type MusicTrack, setMusic, trackInfo } from './music';
import { natural } from './natural';
import { playSfx, SFX_NAMES, type SfxName, type SfxOpts } from './sfx';
import { GIFT_NOISES, type GiftNoise } from './sfxGifts';
import { type PhotoOpts, type PhotoSfx, playPhoto } from './sfxPhoto';
import { playReyes, type ReyesSfx } from './sfxReyes';
import { playUvas, type UvasOpts, type UvasSfx } from './sfxUvas';
import { VISITOR_NOISES, type VisitorNoise } from './sfxVisitors';
import { type Line, siteClips, startVoices } from './voices';
import {
  initTts, prepareSpeech, primeSpeech, setTtsSettings, speak, type SpeakOpts, type SpeechLang, stopSpeaking, ttsAvailable,
} from './tts';

export type { MusicTrack } from './music';
export type { SfxName, SfxOpts } from './sfx';
export type { BeeOpts, BeeSound } from './sfxBee';
export type { GiftNoise } from './sfxGifts';
export type { PhotoOpts, PhotoSfx } from './sfxPhoto';
export type { ReyesSfx } from './sfxReyes';
export type { UvasSfx } from './sfxUvas';
export type { SpeakOpts, SpeechLang } from './tts';
export type { SaveEnd, Saved } from './clipSet';
export type { Line } from './voices';
export type { NaturalState, NaturalStatus } from './natural';
export { MUSIC_TRACKS, SFX_NAMES, trackInfo };

/** Subset of `DeviceSettings` (src/core/types.ts) the audio layer uses. */
export interface AudioSettings {
  sfxVolume: number;   // 0..1
  musicVolume: number; // 0..1
  voice: boolean;      // read-aloud on/off
  voiceRate: number;   // 0.7..1.2
}

export const audio = {
  /** Install gesture/visibility listeners and apply settings. Idempotent. */
  init(settings?: Partial<AudioSettings>): void {
    try {
      initEngine();
      initTts();
      if (settings) audio.setSettings(settings);
    } catch { /* audio is optional */ }
  },

  /** Call inside a tap/click handler (the engine also unlocks itself on the first gesture). */
  unlock(): void {
    try {
      unlockEngine();
      primeSpeech();
    } catch { /* ignore */ }
  },

  sfx(name: SfxName, opts?: SfxOpts): void {
    playSfx(name, opts);
  },

  /** Cross-fade to a track, or to silence with null. Default fade 1200 ms. */
  music(track: MusicTrack | null, opts?: { fadeMs?: number }): void {
    try { setMusic(track, opts); } catch { /* ignore */ }
  },

  /** Lower the music by `amount` (0..1) for `ms` milliseconds. */
  duck(amount: number, ms: number): void {
    try { duck(amount, ms); } catch { /* ignore */ }
  },

  /** Keep the music almost silent until `hush(who, false)`: somebody plays an instrument (Cristales que cantan). */
  hush(who: string, on: boolean): void {
    try { if (on) duckHold(`hush:${who}`, 1); else duckRelease(`hush:${who}`); } catch { /* ignore */ }
  },

  /** A crystal that sings: 1 = do (C5) … 8 = the high do. Any number at once, with no wait at the touch. */
  crystal(n: number, opts?: CrystalOpts): void {
    playCrystal(n, opts);
  },

  /** The drinks stand (sfxAguas.ts): what the world says in `aguaSound`, and the screen's own. `hard` 0 … 1. */
  agua(what: AguaSfx, hard?: number): void {
    playAgua(what, hard);
  },

  /** The wrapped presents (sfxGifts.ts): what the world says in `giftSound`, and the screens' own (`card`, `pick`, `coin`). */
  gift(what: GiftNoise): void {
    playSfx(GIFT_NOISES[what]);
  },
  /** The two nights when somebody crosses the sky (sfxVisitors.ts): what the world says in `visitor`. */
  visitor(what: VisitorNoise): void { playSfx(VISITOR_NOISES[what]); },

  /** The twelve grapes (sfxUvas.ts): what the world says in `uvasSound`, and the screen's own (`pop`, `giggle`, `pick`, `unpick`, `write`). `at` −1 (left) … 1, `hard` 0 … 1. */
  uvas(what: UvasSfx, opts?: UvasOpts): void {
    playUvas(what, opts);
  },

  /** The Rosca de Reyes (sfxReyes.ts): what the world says in `reyesSound`. `at` −1 (left) … 1; `hard` 0 … 1 (for `land`: how full the ring is; for `doll`: which of the three). */
  reyes(what: ReyesSfx, at?: number, hard?: number): void {
    playReyes(what, at, hard);
  },

  /** Modo foto (sfxPhoto.ts): the camera, posing, the picture and its stickers. `at` −1 (left) … 1; `hard` 0 … 1 (for `tick`: how near the shot is). */
  photo(what: PhotoSfx, opts?: PhotoOpts): void {
    playPhoto(what, opts);
  },

  /**
   * La abejita que deletrea (sfxBee.ts). `at` −1 (left) … 1. `place`: `step` = which letter (0, 1, 2 …), `of` = how many the
   * word has, so that the last one arrives home; give `of` to `word` too. `drip`: `step` 0 … 4 = how full the jar is.
   */
  bee(what: BeeSound, opts?: BeeOpts): void {
    playBee(what, opts);
  },

  say(text: string, lang: SpeechLang, opts?: SpeakOpts): void {
    speak(text, lang, opts);
  },

  /**
   * Brings the voice of lines that will be said soon, so they start at once (nothing is heard): their
   * recordings, or how they begin in the natural voice. Each call replaces the one before.
   */
  prepare(lines: Line[]): void {
    prepareSpeech(lines);
  },

  /** The recorded voices (docs/VOICES.md). `start` once, after the first paint; the rest is for the parents' page. */
  clips: {
    start(): void { try { startVoices(); natural.start(); } catch { /* the device's voice says everything */ } },
    /** What there is to keep. `count` 0 = no recordings (or the list has not come yet: `ready`). */
    get count(): number { return siteClips.size; },
    get bytes(): number { return siteClips.bytes; },
    ready: () => siteClips.start(),
    saved: () => siteClips.saved(),
    saveAll: siteClips.saveAll,
  },

  /** The natural voice (./natural.ts, docs/VOICES.md): for the parents' page. */
  natural,

  stopSay(): void {
    stopSpeaking();
  },

  setSettings(s: Partial<AudioSettings>): void {
    try {
      setVolumes(s.sfxVolume, s.musicVolume);
      setTtsSettings(s.voice, s.voiceRate);
    } catch { /* ignore */ }
  },

  /** App-level pause (e.g. ?nosound=1 or the parent area). Also stops speech. */
  suspend(): void {
    try {
      stopSpeaking();
      suspendAudio();
    } catch { /* ignore */ }
  },

  resume(): void {
    try { resumeAudio(); } catch { /* ignore */ }
  },

  /** True while sound is actually running (unlocked, visible, not suspended). */
  get running(): boolean {
    return isRunning();
  },

  get supported(): boolean {
    return audioSupported();
  },

  /** Can anything be read aloud here: by the device, by the recordings or by the natural voice. */
  get ttsAvailable(): boolean {
    return ttsAvailable() || siteClips.size > 0 || natural.ready;
  },

  get currentTrack(): MusicTrack | null {
    return currentMusic();
  },
};

export type Audio = typeof audio;
