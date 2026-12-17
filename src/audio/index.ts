// Shimu audio façade. Everything here is safe to call at any time: before unlock (music waits),
// without Web Audio (no-ops) and without speechSynthesis (onEnd still fires).

import {
  audioSupported, initEngine, isRunning, resumeAudio, setVolumes, suspendAudio, unlock as unlockEngine,
} from './engine';
import { currentMusic, duck, MUSIC_TRACKS, type MusicTrack, setMusic, trackInfo } from './music';
import { playSfx, SFX_NAMES, type SfxName, type SfxOpts } from './sfx';
import {
  initTts, primeSpeech, setTtsSettings, speak, type SpeakOpts, type SpeechLang, stopSpeaking, ttsAvailable,
} from './tts';

export type { MusicTrack } from './music';
export type { SfxName, SfxOpts } from './sfx';
export type { SpeakOpts, SpeechLang } from './tts';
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

  say(text: string, lang: SpeechLang, opts?: SpeakOpts): void {
    speak(text, lang, opts);
  },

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

  get ttsAvailable(): boolean {
    return ttsAvailable();
  },

  get currentTrack(): MusicTrack | null {
    return currentMusic();
  },
};

export type Audio = typeof audio;
