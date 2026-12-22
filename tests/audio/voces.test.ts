/** The recorded voice: ids, which recording says a line, and that a line is always said once and ends once. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clipId, normalizeLine } from '../../src/audio/clipId';
import { CLIP_CACHE, ClipGone, createSiteClips, readStarts, type Clip, type ClipSource, type LoadedClip } from '../../src/audio/clipSet';
import { keptOffline } from '../../src/app/offlineFiles';

// ───────────── stand-ins for the browser ─────────────

class FakeAudio {
  static last: FakeAudio;
  static refuse: string | null = null;
  static slow = false;
  src = ''; preload = ''; currentTime = 0; playbackRate = 1; defaultPlaybackRate = 1; ended = false; paused = true;
  preservesPitch = false;
  onplaying: (() => void) | null = null; onended: (() => void) | null = null; onerror: (() => void) | null = null; onpause: (() => void) | null = null;
  plays = 0;
  constructor() { FakeAudio.last = this; }
  play(): Promise<void> {
    this.plays++; this.paused = false; this.ended = false; this.currentTime = 0;
    if (FakeAudio.refuse) return Promise.reject(Object.assign(new Error('no'), { name: FakeAudio.refuse }));
    if (FakeAudio.slow) return new Promise(() => undefined);
    return Promise.resolve();
  }
  pause(): void { if (!this.paused) { this.paused = true; this.onpause?.(); } }
  finish(): void { this.ended = true; this.paused = true; this.onpause?.(); this.onended?.(); }
}
class FakeUtterance { onend: (() => void) | null = null; onerror: unknown; onboundary: unknown; constructor(public text: string) { } }
const device = { spoken: [] as string[], now: null as FakeUtterance | null, speaking: false, pending: false, paused: false, getVoices: () => [], cancel() { device.speaking = false; device.now = null; }, resume() { /* */ }, speak(u: FakeUtterance) { device.spoken.push(u.text); device.now = u; device.speaking = true; } };
const deviceEnds = () => { const u = device.now; device.now = null; device.speaking = false; u?.onend?.(); };

/** A set of recordings by line. */
function set(lines: [string, string, string?][], load: (c: Clip) => Promise<LoadedClip> = async () => ({ blob: new Blob(['x']), starts: [0, 0.4, 0.8, 1.2] })) {
  const by = new Map(lines.map(([lang, text, who]) => [clipId(lang, text, who), { file: `${who ?? 'narrator'}:${text}`, bytes: 10 }]));
  const s = { size: by.size, find: (id: string) => by.get(id) ?? null, load: vi.fn(load) } satisfies ClipSource;
  return s;
}
const settle = () => vi.advanceTimersByTimeAsync(1);

type Tts = typeof import('../../src/audio/tts');
type Voices = typeof import('../../src/audio/voices');
let tts: Tts, voices: Voices, Gone: typeof ClipGone;

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  FakeAudio.refuse = null; FakeAudio.slow = false;
  device.spoken = []; device.now = null; device.speaking = false;
  vi.stubGlobal('Audio', FakeAudio);
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
  vi.stubGlobal('window', { speechSynthesis: device, addEventListener: () => undefined, removeEventListener: () => undefined });
  tts = await import('../../src/audio/tts');
  voices = await import('../../src/audio/voices');
  Gone = (await import('../../src/audio/clipSet')).ClipGone; // (this run's own)
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('the id of a line', () => {
  it('does not mind white space or how an accent is written, and minds everything else', () => {
    expect(clipId('es', ' Había\n una  vez ')).toBe(clipId('es', 'Habi\u0301a una vez'));
    expect(normalizeLine('a\n\nb')).toBe('a b');
    expect(new Set([clipId('es', 'sol'), clipId('es', 'Sol'), clipId('es', 'sol.'), clipId('en', 'sol'), clipId('es', 'sol', 'tula')]).size).toBe(5);
  });
  it('never changes: every recording made so far is called by it', () => {
    expect(clipId('es', '¡Hola! Soy Lumi.')).toBe('0oxc72a6qm0');
    expect(clipId('en', 'moon', 'tula')).toBe('0ej530vc0po');
  });
});

describe('which recording says a line', () => {
  it('the friend\'s own, then the narrator\'s, then the line without the name', () => {
    voices.addClipSource(set([['es', 'Hola.'], ['es', 'Hola.', 'tula'], ['es', '¡Hola! Soy Lumi.', 'lumi']]));
    expect(voices.findClip({ text: 'Hola.', lang: 'es', who: 'tula' })?.clip.file).toBe('tula:Hola.');
    expect(voices.findClip({ text: 'Hola.', lang: 'es', who: 'coco' })?.clip.file).toBe('narrator:Hola.');
    expect(voices.findClip({ text: 'Hola.', lang: 'en' })).toBeNull();
    const f = voices.findClip({ text: '¡Hola, Zutana! Soy Lumi.', plain: '¡Hola! Soy Lumi.', lang: 'es', who: 'lumi' });
    expect(f?.words).toEqual([0, 2, 3]);
  });
});

describe('speaking', () => {
  const line = 'Uno dos tres cuatro.';
  const say = (opts = {}) => { const onEnd = vi.fn(), onWord = vi.fn(); tts.speak(line, 'es', { onEnd, onWord, ...opts }); return { onEnd, onWord }; };

  it('plays the recording and not the device, at the speed asked, and follows its words', async () => {
    voices.addClipSource(set([['es', line]]));
    const { onEnd, onWord } = say({ rate: 1.14 });
    await settle();
    const a = FakeAudio.last;
    expect(a.playbackRate).toBeCloseTo(1.2);
    expect(a.preservesPitch).toBe(true);
    expect(onWord.mock.calls).toEqual([[0]]);
    a.currentTime = 0.85; await vi.advanceTimersByTimeAsync(400);
    expect(onWord.mock.calls.at(-1)).toEqual([2]);
    expect(tts.isSpeaking()).toBe(true);
    a.finish();
    expect(onEnd).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(20000);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(device.spoken).toEqual([]);
    expect(tts.isSpeaking()).toBe(false);
  });

  it('without recordings the device says it, as always', async () => {
    const { onEnd } = say();
    expect(device.spoken).toEqual([line]);
    deviceEnds();
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  const failures: [string, () => void, (() => Promise<LoadedClip>)?][] = [
    ['the file is gone', () => undefined, async () => { throw new Gone('x'); }],
    ['there is no network', () => undefined, async () => { throw new TypeError('fetch'); }],
    ['the network is too slow', () => undefined, () => new Promise<LoadedClip>(() => undefined)],
    ['the browser refuses to play', () => { FakeAudio.refuse = 'NotAllowedError'; }],
    ['the browser cannot play the file', () => { FakeAudio.refuse = 'NotSupportedError'; }],
    ['the element never starts', () => { FakeAudio.slow = true; }],
  ];
  it.each(failures)('%s: the device says it, once', async (_, before, load) => {
    before();
    voices.addClipSource(set([['es', line]], load));
    const { onEnd } = say();
    await vi.advanceTimersByTimeAsync(1400);
    expect(device.spoken).toEqual([line]);
    expect(FakeAudio.last.paused || FakeAudio.last.plays === 0).toBe(true);
    expect(onEnd).not.toHaveBeenCalled();
    deviceEnds();
    await vi.advanceTimersByTimeAsync(30000);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(device.spoken).toEqual([line]);
  });

  it('a recording that will never play is not tried again', async () => {
    const s = set([['es', line]], async () => { throw new Gone('x'); });
    voices.addClipSource(s);
    say(); await vi.advanceTimersByTimeAsync(100);
    say(); await vi.advanceTimersByTimeAsync(100);
    expect(s.load).toHaveBeenCalledTimes(1);
  });

  it('stopped, replaced or turned off: it ends once and nothing sounds after', async () => {
    voices.addClipSource(set([['es', line]]));
    const a = say(); await settle();
    tts.stopSpeaking();
    expect(a.onEnd).toHaveBeenCalledTimes(1);
    expect(FakeAudio.last.paused).toBe(true);
    const b = say(); tts.stopSpeaking(); await vi.advanceTimersByTimeAsync(3000); // before it came
    expect(b.onEnd).toHaveBeenCalledTimes(1);
    expect(FakeAudio.last.paused).toBe(true);
    const c = say(); await settle(); const d = say(); await settle();
    expect([c.onEnd.mock.calls.length, d.onEnd.mock.calls.length]).toEqual([1, 0]);
    tts.setTtsSettings(false);
    expect(d.onEnd).toHaveBeenCalledTimes(1);
    const e = say(); await settle();
    expect(e.onEnd).toHaveBeenCalledTimes(1);
    expect(device.spoken).toEqual([]);
  });

  it('cut from outside or stuck half way: it ends, and the device does not start over', async () => {
    voices.addClipSource(set([['es', line]]));
    const a = say(); await settle(); FakeAudio.last.pause();
    expect(a.onEnd).toHaveBeenCalledTimes(1);
    const b = say(); await settle(); await vi.advanceTimersByTimeAsync(6000);
    expect(b.onEnd).toHaveBeenCalledTimes(1);
    expect(device.spoken).toEqual([]);
  });

  it('what was prepared is not fetched again', async () => {
    const s = set([['es', line], ['es', 'Otra.']]);
    voices.addClipSource(s);
    tts.prepareSpeech([{ text: line, lang: 'es' }, { text: 'Sin voz.', lang: 'es' }, { text: 'Otra.', lang: 'es' }]);
    await settle();
    expect(s.load).toHaveBeenCalledTimes(2);
    say(); await settle();
    expect(s.load).toHaveBeenCalledTimes(2);
    expect(FakeAudio.last.plays).toBe(1);
  });
});

// ───────────── the site's set and its cache ─────────────

function fakeCaches() {
  const boxes = new Map<string, Map<string, Response>>();
  const open = async (n: string) => {
    if (!boxes.has(n)) boxes.set(n, new Map());
    const m = boxes.get(n)!;
    return { keys: async () => [...m.keys()].map(url => ({ url })), match: async (u: string) => m.get(u), put: async (u: string, r: Response) => { m.set(u, r); }, delete: async (r: { url: string }) => m.delete(r.url) };
  };
  return { boxes, api: { open, has: async (n: string) => boxes.has(n) } as unknown as CacheStorage };
}
const mp3 = () => new Response(new Uint8Array(10), { headers: { 'content-type': 'audio/mpeg' } });

describe('the site\'s recordings', () => {
  const list = { v: 1, clips: { aa: ['t1', 100], bb: ['t2', 50], 'no/good': ['x', 1] } };
  const make = (files: (u: string) => Response, quota = 1e9) => {
    const c = fakeCaches(), asked: string[] = [];
    const s = createSiteClips({ base: 'http://x/voces/', caches: () => c.api, estimate: async () => ({ quota, usage: 0 }), fetch: async u => { asked.push(u); return u.endsWith('index.json') ? Response.json(list) : files(u); } });
    return { s, c, asked };
  };

  it('keeps them all, goes on after a cut, and forgets the old ones', async () => {
    let up = false;
    const { s, c, asked } = make(u => { if (u.includes('bb') && !up) throw new TypeError('cut'); return mp3(); });
    await s.start();
    expect([s.size, s.bytes, s.find('aa')]).toEqual([2, 150, { file: 'aa.t1.mp3', bytes: 100 }]);
    expect(await s.saved()).toEqual({ clips: 0, bytes: 0 });
    expect(await s.saveAll()).toBe('network');
    expect(await s.saved()).toEqual({ clips: 1, bytes: 100 });
    up = true; asked.length = 0;
    const seen: number[] = [];
    expect(await s.saveAll(b => seen.push(b))).toBe('ok');
    expect(asked).toEqual(['http://x/voces/bb.t2.mp3']);
    expect(seen).toEqual([100, 150]);
    c.boxes.get(CLIP_CACHE)!.set('http://x/voces/aa.old.mp3', mp3());
    expect(await s.tidy()).toBe(1);
    expect(await s.saved()).toEqual({ clips: 2, bytes: 150 });
  });

  it('says when there is no room, and lives without a list', async () => {
    const { s } = make(mp3, 100);
    await s.start();
    expect(await s.saveAll()).toBe('space');
    const none = createSiteClips({ base: 'http://x/voces/', fetch: async () => new Response('', { status: 404 }) });
    await none.start();
    expect([none.size, none.find('aa'), await none.saved()]).toEqual([0, null, null]);
  });

  it('a page in place of a sound is no recording', async () => {
    const { s } = make(() => new Response('<html>', { headers: { 'content-type': 'text/html' } }));
    await s.start();
    await expect(s.load(s.find('aa')!)).rejects.toBeInstanceOf(ClipGone);
    expect(s.find('aa')).toBeNull();
  });

  it('reads the words from the file', () => {
    const body = [...new TextEncoder().encode('w\0' + '6,31,22')], frame = [0x54, 0x58, 0x58, 0x58, 0, 0, 0, body.length + 1, 0, 0, 3, ...body];
    const buf = new Uint8Array([0x49, 0x44, 0x33, 4, 0, 0, 0, 0, 0, frame.length, ...frame, 0xff, 0xfb, 0, 0, 0, 0]);
    expect(readStarts(buf.buffer)).toEqual([0.06, 0.37, 0.59]);
    expect(readStarts(new Uint8Array(40).buffer)).toEqual([]);
  });
});

it('the recordings are not in the list of files an update downloads', () => {
  expect(['voces/index.json', 'voces/aa.t1.mp3', 'voz/index.json', 'voz/model-1.a.bin', 'voz/phonon.a.js', 'sw.js', 'index.html', '_headers', 'assets/a.js', 'content/index.json'].filter(keptOffline)).toEqual(['assets/a.js', 'content/index.json']);
});
