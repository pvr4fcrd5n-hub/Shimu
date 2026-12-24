// Audio lab (dev only): a button per sfx and per track, volume sliders, a TTS test, and an
// offline renderer exposed as window.__audioLab for automated measurement.

import { audio, MUSIC_TRACKS, type MusicTrack, SFX_NAMES, type SfxName, trackInfo } from '../audio';
import { buildGraph } from '../audio/engine';
import { crystalInto } from '../audio/crystals';
import { waterInto } from '../audio/aguas';
import { renderTrackInto } from '../audio/music';
import { renderSfxInto } from '../audio/sfx';
import { REYES_SFX, type ReyesSfx, ReyesVoices } from '../audio/sfxReyes';
import { UVAS_SFX, type UvasSfx, UvasVoices } from '../audio/sfxUvas';
import { pickVoice } from '../audio/tts';

interface Render {
  sampleRate: number;
  peak: number;
  rms: number;
  seconds: number;
  /** mono mix-down */
  samples: Float32Array;
}

const RATE = 44100;
const DEFAULTS = { sfx: 0.8, music: 0.5 };

function analyse(buf: AudioBuffer, trimTail: boolean): Render {
  const chans = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i));
  let len = buf.length;
  if (trimTail) {
    const floor = 1e-4;
    while (len > 1 && chans.every((c) => Math.abs(c[len - 1]) < floor)) len--;
  }
  const mono = new Float32Array(len);
  let peak = 0;
  let sum = 0;
  for (const c of chans) {
    for (let i = 0; i < len; i++) {
      const v = c[i];
      const a = Math.abs(v);
      if (a > peak) peak = a;
      sum += v * v;
      mono[i] += v / chans.length;
    }
  }
  const rms = Math.sqrt(sum / Math.max(1, len * chans.length));
  return { sampleRate: buf.sampleRate, peak, rms, seconds: len / buf.sampleRate, samples: mono };
}

async function renderSfx(name: SfxName, opts?: { pitch?: number; gain?: number }): Promise<Render> {
  const ctx = new OfflineAudioContext(2, RATE * 8, RATE);
  const g = buildGraph(ctx, DEFAULTS.sfx, DEFAULTS.music);
  renderSfxInto(ctx, g.sfx, name, 0.01, opts);
  return analyse(await ctx.startRendering(), true);
}

/** Crystals that sing: [which, when (s), held (s)?], as they sound in the game. */
async function renderCrystals(notes: [number, number, number?][], seconds = 5): Promise<Render> {
  const ctx = new OfflineAudioContext(2, RATE * seconds, RATE), g = buildGraph(ctx, DEFAULTS.sfx, DEFAULTS.music);
  for (const [n, at, hold] of notes) crystalInto(ctx, g.sfx, n, 0.01 + at, { hold });
  return analyse(await ctx.startRendering(), true);
}

/** Water into a glass: how full it is at each moment [seconds, 0 … 1]; the finger is lifted at `lift`. */
async function renderWater(levels: [number, number][], lift: number): Promise<Render> {
  const ctx = new OfflineAudioContext(2, Math.ceil(RATE * (lift + 2)), RATE), g = buildGraph(ctx, DEFAULTS.sfx, DEFAULTS.music);
  const w = waterInto(ctx, g.sfx, 0.01, levels[0]![1]);
  for (const [at, full] of levels.slice(1)) w.level(full, 0.01 + at);
  w.close(0.01 + lift);
  return analyse(await ctx.startRendering(), true);
}

/** What is heard at the two tables of the season, as it sounds in the game: [what, when (s), hard]. */
async function renderReyes(notes: [ReyesSfx, number, number?][], seconds = 5): Promise<Render> {
  const ctx = new OfflineAudioContext(2, RATE * seconds, RATE), v = new ReyesVoices(ctx, buildGraph(ctx, DEFAULTS.sfx, DEFAULTS.music).sfx);
  for (const [what, at, hard] of notes) v.play(what, 0.01 + at, 0, hard);
  return analyse(await ctx.startRendering(), true);
}
async function renderUvas(what: UvasSfx, hard?: number): Promise<Render> {
  const ctx = new OfflineAudioContext(2, RATE * 11, RATE);
  new UvasVoices(ctx, buildGraph(ctx, DEFAULTS.sfx, DEFAULTS.music).sfx).play(what, 0.01, { hard });
  return analyse(await ctx.startRendering(), true);
}

async function renderMusic(track: MusicTrack, seconds: number): Promise<Render> {
  const ctx = new OfflineAudioContext(2, Math.ceil(RATE * seconds), RATE);
  const g = buildGraph(ctx, DEFAULTS.sfx, DEFAULTS.music);
  renderTrackInto(ctx, g.music, track, 0, seconds);
  return analyse(await ctx.startRendering(), false);
}

/** 16-bit PCM as base64, for pulling renders out of the page. */
function toPcm16Base64(samples: Float32Array): string {
  const bytes = new Uint8Array(samples.length * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < samples.length; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(i * 2, Math.round(v * 32767), true);
  }
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

// ───────────────────────────── page ─────────────────────────────

function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: Array<Node | string>): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  Object.assign(e, attrs);
  for (const k of kids) e.append(k);
  return e;
}

const css = `
  body { margin: 0; font: 17px/1.4 system-ui, sans-serif; background: #FFF6E4; color: #4a3f5c; }
  #audio-lab { padding: 16px; max-width: 1100px; margin: 0 auto; }
  h1 { font-size: 24px; margin: 4px 0 12px; } h2 { font-size: 19px; margin: 20px 0 8px; }
  .grid { display: flex; flex-wrap: wrap; gap: 8px; }
  button { min-height: 52px; min-width: 52px; padding: 0 14px; border: 0; border-radius: 16px;
    background: #ffd9b3; color: #4a3f5c; font: inherit; cursor: pointer; }
  button.music { background: #cde9f6; } button.on { outline: 3px solid #7b6bd6; }
  button.primary { background: #b9e4c0; }
  label { display: flex; align-items: center; gap: 10px; margin: 6px 0; }
  input[type=range] { width: 220px; }
  textarea { width: 100%; max-width: 600px; min-height: 70px; font: inherit; border-radius: 12px; padding: 8px; }
  table { border-collapse: collapse; font-size: 14px; } td, th { padding: 2px 10px; text-align: right; }
  td:first-child, th:first-child { text-align: left; }
  .status { font-size: 14px; opacity: 0.8; }
`;

function slider(label: string, value: number, onInput: (v: number) => void, min = 0, max = 1, step = 0.01): HTMLLabelElement {
  const out = el('span', { textContent: value.toFixed(2) });
  const input = el('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(value) });
  input.addEventListener('input', () => { const v = parseFloat(input.value); out.textContent = v.toFixed(2); onInput(v); });
  return el('label', {}, label, input, out);
}

function buildPage(): void {
  document.head.append(el('style', { textContent: css }));
  const root = document.getElementById('audio-lab') ?? document.body;
  root.textContent = '';
  audio.init({ sfxVolume: DEFAULTS.sfx, musicVolume: DEFAULTS.music, voice: true, voiceRate: 0.95 });

  const status = el('div', { className: 'status' });
  const refresh = (): void => {
    status.textContent = `Audio: ${audio.supported ? (audio.running ? 'sonando' : 'en espera (toca un botón)') : 'no disponible'} · Voz: ${audio.ttsAvailable ? 'sí' : 'no'} · Música: ${audio.currentTrack ?? '—'}`;
  };
  setInterval(refresh, 500);
  refresh();

  let pitch = 1;
  let streak = 0;
  root.append(
    el('h1', { textContent: 'Shimu · Laboratorio de audio' }),
    status,
    el('div', { className: 'grid' },
      el('button', { className: 'primary', textContent: 'Activar sonido', onclick: () => audio.unlock() }),
      el('button', { textContent: 'Pausar todo', onclick: () => audio.suspend() }),
      el('button', { textContent: 'Reanudar', onclick: () => audio.resume() }),
    ),
    slider('Efectos', DEFAULTS.sfx, (v) => audio.setSettings({ sfxVolume: v })),
    slider('Música', DEFAULTS.music, (v) => audio.setSettings({ musicVolume: v })),
    slider('Tono (pitch)', 1, (v) => { pitch = v; }, 0.5, 2, 0.01),
  );

  root.append(el('h2', { textContent: 'Efectos' }));
  const sfxGrid = el('div', { className: 'grid' });
  for (const name of SFX_NAMES) {
    sfxGrid.append(el('button', { textContent: name, onclick: () => audio.sfx(name, { pitch }) }));
  }
  sfxGrid.append(
    el('button', { textContent: 'correct ×racha', onclick: () => { audio.sfx('correct', { pitch: Math.pow(2, Math.min(streak, 7) * 2 / 12) }); streak++; } }),
    el('button', { textContent: 'racha = 0', onclick: () => { streak = 0; } }),
    el('button', { textContent: 'typewriter frase', onclick: () => {
      const text = '¡Hola! Soy Lumi.';
      [...text].forEach((ch, i) => setTimeout(() => { if (ch.trim()) audio.sfx('typewriter', { pitch: 1 + ((ch.charCodeAt(0) * 7) % 5) * 0.04 }); }, i * 55));
    } }),
  );
  root.append(sfxGrid);

  root.append(el('h2', { textContent: 'Cristales' }), el('div', { className: 'grid' }, ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => el('button', { textContent: String(n), onpointerdown: () => { audio.unlock(); audio.crystal(n); } }))));

  // hold it as in the game: a mark every 0.45 s, until the glass is full
  let full = 0, drip = 0; const lift = (): void => { if (drip) { clearInterval(drip); drip = 0; audio.agua('close'); } };
  root.append(el('h2', { textContent: 'Agua (mantén el dedo)' }), el('div', { className: 'grid' }, ...[2, 3, 4].map((parts) => el('button', {
    textContent: `vaso de ${parts}`, onpointerdown: () => {
      audio.unlock(); lift(); full = 1; audio.agua('open', full / parts); audio.agua('mark', full / parts);
      drip = window.setInterval(() => { if (full >= parts) { lift(); audio.agua('full'); return; } full++; audio.agua('mark', full / parts); }, 450);
    }, onpointerup: lift, onpointercancel: lift, onpointerleave: lift,
  }))));

  // the bell goes up one lamp each time; the last button is a finger in the sky
  let lamps = 0;
  root.append(el('h2', { textContent: 'Las doce uvas' }), el('div', { className: 'grid' }, ...UVAS_SFX.map((w) => el('button', {
    textContent: w, onclick: () => { audio.unlock(); if (w === 'bell') lamps = lamps % 12 + 1; audio.uvas(w, { hard: w === 'bell' ? lamps / 12 : 0.4 + Math.random() * 0.6 }); },
  })), el('button', { textContent: 'cohete', onclick: () => {
    audio.unlock(); const at = Math.random() * 2 - 1; audio.uvas('launch', { at });
    setTimeout(() => { audio.uvas('burst', { at, hard: 0.4 + Math.random() * 0.6 }); setTimeout(() => audio.uvas(Math.random() < 0.6 ? 'crackle' : 'willow', { at }), 150); }, 650);
  } })));

  // the topping climbs one place each time
  let places = 0, doll = 0;
  root.append(el('h2', { textContent: 'Rosca de Reyes' }), el('div', { className: 'grid' }, ...REYES_SFX.map((w) => el('button', {
    textContent: w, onclick: () => { audio.unlock(); audio.reyes(w, 0, w === 'land' ? places++ % 16 / 15 : w === 'doll' ? (doll++ % 3 + 1) / 3 : 0.6); },
  }))));

  root.append(el('h2', { textContent: 'Música' }));
  const musicGrid = el('div', { className: 'grid' });
  const musicButtons: HTMLButtonElement[] = [];
  for (const t of MUSIC_TRACKS) {
    const info = trackInfo(t);
    const b = el('button', {
      className: 'music', textContent: t, title: `${info.key} · ${info.bpm} bpm · ${info.meter} · ${info.bars} compases`,
      onclick: () => { audio.unlock(); audio.music(t); musicButtons.forEach((x) => x.classList.toggle('on', x === b)); },
    });
    musicButtons.push(b);
    musicGrid.append(b);
  }
  musicGrid.append(
    el('button', { textContent: 'Silencio', onclick: () => { audio.music(null); musicButtons.forEach((x) => x.classList.remove('on')); } }),
    el('button', { textContent: 'Duck 2 s', onclick: () => audio.duck(0.6, 2000) }),
  );
  root.append(musicGrid);

  root.append(el('h2', { textContent: 'Voz' }));
  const ta = el('textarea', { value: '¡Hola! Hoy vamos a repasar inglés. ¿Lista para empezar? Lee con calma y toca la respuesta.' });
  const voiceInfo = el('div', { className: 'status' });
  const showVoices = (): void => {
    voiceInfo.textContent = `es → ${pickVoice('es')?.name ?? '(ninguna)'} · en → ${pickVoice('en')?.name ?? '(ninguna)'}`;
  };
  showVoices();
  setTimeout(showVoices, 1500);
  let rate = 0.95;
  root.append(
    ta,
    slider('Velocidad', rate, (v) => { rate = v; audio.setSettings({ voiceRate: v }); }, 0.7, 1.2, 0.05),
    el('div', { className: 'grid' },
      el('button', { textContent: 'Leer (es)', onclick: () => audio.say(ta.value, 'es', { onEnd: () => { voiceInfo.textContent = 'fin de lectura'; } }) }),
      el('button', { textContent: 'Read (en)', onclick: () => audio.say('Hello! The cat is under the table. Can you find the red ball?', 'en') }),
      el('button', { textContent: 'Callar', onclick: () => audio.stopSay() }),
    ),
    voiceInfo,
  );

  root.append(el('h2', { textContent: 'Medición (render offline)' }));
  const table = el('table');
  root.append(
    el('button', { textContent: 'Medir todo', onclick: async () => {
      table.textContent = '';
      table.append(el('tr', {}, el('th', { textContent: 'nombre' }), el('th', { textContent: 'pico' }), el('th', { textContent: 'rms' }), el('th', { textContent: 's' })));
      const row = (n: string, r: Render): void => {
        table.append(el('tr', {}, el('td', { textContent: n }), el('td', { textContent: r.peak.toFixed(3) }), el('td', { textContent: r.rms.toFixed(4) }), el('td', { textContent: r.seconds.toFixed(2) })));
      };
      for (const n of SFX_NAMES) row(n, await renderSfx(n));
      for (const t of MUSIC_TRACKS) row(`♪ ${t}`, await renderMusic(t, 24));
    } }),
    table,
  );
}

interface AudioLabApi {
  renderSfx(name: SfxName, opts?: { pitch?: number; gain?: number }): Promise<Render>;
  renderMusic(track: MusicTrack, seconds: number): Promise<Render>;
  renderCrystals(notes: [number, number, number?][], seconds?: number): Promise<Render>;
  renderWater(levels: [number, number][], lift: number): Promise<Render>;
  renderReyes(notes: [ReyesSfx, number, number?][], seconds?: number): Promise<Render>;
  renderUvas(what: UvasSfx, hard?: number): Promise<Render>;
  toPcm16Base64(samples: Float32Array): string;
  sfxNames: readonly SfxName[];
  tracks: readonly MusicTrack[];
  trackInfo: typeof trackInfo;
}

buildPage();
const w = window as unknown as { __audioLab: AudioLabApi; __ready: boolean };
w.__audioLab = { renderSfx, renderMusic, renderCrystals, renderWater, renderReyes, renderUvas, toPcm16Base64, sfxNames: SFX_NAMES, tracks: MUSIC_TRACKS, trackInfo };
w.__ready = true;
