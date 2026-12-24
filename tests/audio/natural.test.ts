/** The natural voice with a stand-in for the program: who says a line, once; when it steps aside; its download. The real one: tools/voz/check.mjs. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { piecesOf, readable, voiced, wordStarts } from '../../src/audio/naturalLine';
import type { NaturalDeps, Synth } from '../../src/audio/natural';
import { clipId } from '../../src/audio/clipId';
import { createVozFiles, VOZ_CACHE, type VozFiles, type VozIndex } from '../../src/audio/vozFiles';

// ───────────── stand-ins ─────────────

class FakeAudio {
  static last: FakeAudio;
  src = ''; preload = ''; currentTime = 0; playbackRate = 1; defaultPlaybackRate = 1; ended = false; paused = true; preservesPitch = false; plays = 0;
  onplaying: (() => void) | null = null; onended: (() => void) | null = null; onerror: (() => void) | null = null; onpause: (() => void) | null = null;
  constructor() { FakeAudio.last = this; }
  play(): Promise<void> { if (this.src.startsWith('blob:')) this.plays++; this.paused = false; this.ended = false; this.currentTime = 0; return Promise.resolve(); }
  pause(): void { if (!this.paused) { this.paused = true; this.onpause?.(); } }
  finish(): void { this.ended = true; this.paused = true; this.onpause?.(); this.onended?.(); }
}
class FakeUtterance { onend: (() => void) | null = null; onerror: unknown; onboundary: ((e: { charIndex: number }) => void) | null = null; constructor(public text: string) { } }
const device = { spoken: [] as string[], now: null as FakeUtterance | null, speaking: false, pending: false, paused: false, getVoices: () => [], cancel() { device.speaking = false; device.now = null; }, resume() { /* */ }, speak(u: FakeUtterance) { device.spoken.push(u.text); device.now = u; device.speaking = true; } };
const deviceEnds = () => { const u = device.now; device.now = null; device.speaking = false; u?.onend?.(); };

const RATE = 1000;
/** Sound of `s` seconds: a tone with a little silence around it. */
const tone = (s: number): Float32Array => Float32Array.from({ length: Math.round(s * RATE) }, (_, i) => (i < 100 || i > s * RATE - 100 ? 0 : i % 2 ? 0.5 : -0.5));
const IX: VozIndex = { version: 'a', files: {}, voices: [['ximena', 'es'], ['leonel', 'es'], ['nico', 'es'], ['lalo', 'es'], ['zoey', 'en'], ['harper', 'en']].map(([id, lang]) => ({ id, name: id, lang: lang as 'es' | 'en' })) };

/** How long a text takes to be made (ms), or an error. */
let cost: (text: string) => number | Error;
let long: (text: string) => number;
/** How long each sound was when it was handed over. */
let made: number[];
let asked: string[], stopped: string[], closed: number, opens: number, memory: string | null, open: NaturalDeps['open'];
const program = (): Synth => ({
  rate: RATE,
  make: (text, voice, stop) => new Promise((ok, no) => {
    asked.push(`${voice}: ${text}`);
    const c = cost(text);
    if (c instanceof Error) { no(c); return; }
    const t = setTimeout(() => ok({ pcm: tone(long(text)), ms: c }), c);
    stop.addEventListener('abort', () => { clearTimeout(t); stopped.push(text); no(new Error('stopped')); });
  }),
  wav: pcm => { made.push(pcm.length); return new Blob(['x'.repeat(100)]); },
  close: () => { closed++; },
});

type Tts = typeof import('../../src/audio/tts');
let tts: Tts, natural: ReturnType<typeof import('../../src/audio/natural').createNatural>, page: { visibilityState: string; on: Record<string, (() => void)[]> };
const files = { kept: async () => IX, remove: async () => undefined } as unknown as VozFiles;
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const fire = (e: string) => { for (const f of page.on[e] ?? []) f(); };

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  asked = []; stopped = []; made = []; closed = 0; opens = 0; cost = () => 100; long = () => 1; open = async () => { opens++; return program(); };
  memory = JSON.stringify({ here: true, on: true, voice: 'ximena', starting: 0, slow: false });
  Object.assign(device, { spoken: [], now: null, speaking: false });
  page = { visibilityState: 'visible', on: {} };
  const listen = (e: string, f: () => void): void => { (page.on[e] ??= []).push(f); };
  vi.stubGlobal('Audio', FakeAudio);
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
  vi.stubGlobal('window', { speechSynthesis: device, addEventListener: listen, removeEventListener: () => undefined });
  vi.stubGlobal('document', { get visibilityState() { return page.visibilityState; }, addEventListener: listen, removeEventListener: (e: string, f: () => void) => { page.on[e] = (page.on[e] ?? []).filter(x => x !== f); } });
  vi.doMock('../../src/audio/natural', async original => {
    const real = await original<typeof import('../../src/audio/natural')>();
    return { ...real, natural: natural = real.createNatural({ files, able: () => true, open: (a, b) => open(a, b), memory: { read: () => memory, write: v => { memory = v; } } }) };
  });
  tts = await import('../../src/audio/tts');
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.doUnmock('../../src/audio/natural'); });

const see = (v: 'visible' | 'hidden') => { page.visibilityState = v; fire('visibilitychange'); };
const begin = async () => { natural.start(); await pass(4000); asked = []; };
const say = (text: string, opts = {}) => { const onEnd = vi.fn(), onWord = vi.fn(); tts.speak(text, 'es', { onEnd, onWord, ...opts }); return { onEnd, onWord }; };
const LONG = 'Había una vez un sapo. Vivía en un lago muy azul. Le gustaba cantar de noche.';

// ───────────── speaking ─────────────

describe('who says a line', () => {
  it('without the download nothing is opened and the device says it', async () => {
    memory = null;
    natural.start(); await pass(10000);
    expect([opens, natural.status().state]).toEqual([0, 'none']);
    const { onEnd } = say('Hola, Mar.');
    expect(device.spoken).toEqual(['Hola, Mar.']);
    deviceEnds();
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('the natural voice, piece by piece, and the device says nothing', async () => {
    await begin();
    const { onEnd, onWord } = say(LONG);
    await pass(150);
    const a = FakeAudio.last;
    expect(a.plays).toBe(1);
    a.currentTime = 0.6; await pass(300); // (the next one is made while this one sounds)
    expect(asked).toHaveLength(2);
    a.finish(); await pass(5);
    expect(a.plays).toBe(2);
    a.currentTime = 0.75; await pass(300);
    a.finish(); await pass(5);
    expect(onEnd).toHaveBeenCalledTimes(1);
    await pass(30000);
    expect([onEnd.mock.calls.length, device.spoken.length, tts.isSpeaking()]).toEqual([1, 0, false]);
    const words = onWord.mock.calls.map(c => c[0]);
    expect(words[0]).toBe(0);
    expect(words).toEqual([...words].sort((x, y) => x - y));
    expect(words.at(-1)).toBeGreaterThan(9);
  });

  it('a recording goes first; and the device while the voice is still starting', async () => {
    natural.start(); await pass(1000);
    say('Hola, Mar.');
    expect(device.spoken).toEqual(['Hola, Mar.']);
    await begin();
    const voices = await import('../../src/audio/voices'), id = clipId('es', 'Hola.');
    voices.addClipSource({ size: 1, find: x => (x === id ? { file: 'f', bytes: 1 } : null), load: async () => ({ blob: new Blob(['x']), starts: [] }) });
    say('Hola.', { who: 'cuento' }); await pass(50);
    expect([asked.length, FakeAudio.last.plays]).toEqual([0, 1]);
  });

  it('a chat was recorded without the name: where the natural voice lives it says the line whole; a recording of somebody else is kept', async () => {
    const voices = await import('../../src/audio/voices'), have = new Set([clipId('en', 'Hello!', 'robin'), clipId('es', '¡Hola!', 'lumi')]);
    voices.addClipSource({ size: 2, find: x => (have.has(x) ? { file: x, bytes: 1 } : null), load: async () => ({ blob: new Blob(['x']), starts: [] }) });
    const hello = async (): Promise<void> => { tts.speak('Hello, Sol!', 'en', { who: 'robin', plain: 'Hello!' }); await pass(200); };
    await hello();
    expect([FakeAudio.last.plays, device.spoken.length]).toEqual([1, 0]);
    await begin();
    await hello();
    expect(asked).toEqual(['harper: Hello, Sol!']);
    asked = [];
    tts.speak('¡Hola, Sol!', 'es', { who: 'lumi', plain: '¡Hola!' }); await pass(200);
    expect([asked.length, FakeAudio.last.plays, device.spoken.length]).toEqual([0, 3, 0]);
    // and what comes next is made ahead whole too
    tts.prepareSpeech([{ text: 'Goodbye, Sol!', plain: 'Hello!', lang: 'en', who: 'robin' }, { text: 'Hello!', lang: 'en', who: 'robin' }]); await pass(300);
    expect(asked).toEqual(['harper: Goodbye, Sol!']);
  });

  it('each friend with their own voice, English in English, and the chosen one for the rest', async () => {
    await begin();
    natural.choose('lalo');
    for (const [who, lang] of [['castor', 'es'], ['cuento', 'es'], ['nobody', 'es'], [undefined, 'es'], ['robin', 'en'], ['tula', 'en']] as const) { tts.speak('Hola, Sol.', lang, { who }); await pass(200); }
    expect(asked.map(a => a.split(':')[0])).toEqual(['leonel', 'nico', 'lalo', 'harper', 'zoey']); // (lalo had it made already)
  });

  it('a small friend is played higher, at the same speed; with a download from before, by a voice it has', async () => {
    await begin();
    tts.speak('Hello, Sol.', 'en', { who: 'nobody' }); await pass(200);
    const plain = { rate: FakeAudio.last.playbackRate, sound: made.at(-1)! };
    tts.speak('Hello, Sol.', 'en', { who: 'mimi' }); await pass(200); // (hadley is not in this list)
    expect(asked).toEqual(['zoey: Hello, Sol.', 'zoey: Hello, Sol.']);
    const higher = plain.sound / made.at(-1)!;
    expect(higher).toBeCloseTo(1.2, 1);
    expect(plain.rate / FakeAudio.last.playbackRate).toBeCloseTo(1.2, 5);
  });

  it('a few new voices come by themselves, once; not what is large, nor what would change the ones here', async () => {
    const had = { ...IX, files: { 'voice-zoey': ['z.1.bin', 9] } } as unknown as VozIndex, news = (files: object) => ({ ...IX, version: 'b', files }) as unknown as VozIndex;
    for (const [files2, left, times] of [[{ ...had.files, 'voice-micah': ['m.1.bin', 9] }, 2e6, 1], [{ ...had.files, 'voice-micah': ['m.1.bin', 9] }, 9e6, 0], [{ 'voice-zoey': ['z.2.bin', 9] }, 9, 0]] as const) {
      const save = vi.fn(async () => 'ok' as const);
      const { createNatural } = await vi.importActual<typeof import('../../src/audio/natural')>('../../src/audio/natural');
      const n = createNatural({ files: { kept: async () => had, list: async () => news(files2), size: async () => ({ have: 5, total: 5 + left }), save } as unknown as VozFiles, able: () => true, open: async () => program(), memory: { read: () => memory, write: () => undefined } });
      n.start(); await pass(120000);
      expect([save.mock.calls.length, n.status().state]).toEqual([times, 'ready']);
    }
  });
});

describe('when it goes wrong the device says it, once', () => {
  const failures: [string, () => void][] = [
    ['it takes too long', () => { cost = () => 60000; }],
    ['it fails', () => { cost = () => new Error('no'); }],
  ];
  it.each(failures)('%s', async (_, before) => {
    await begin(); before();
    const { onEnd } = say('Hola, Mar.');
    await pass(2700);
    expect(device.spoken).toEqual(['Hola, Mar.']);
    expect(FakeAudio.last?.plays ?? 0).toBe(0);
    deviceEnds(); await pass(90000);
    expect([onEnd.mock.calls.length, device.spoken.length]).toEqual([1, 1]);
  });

  it('half way: the device goes on from there, and the words too', async () => {
    await begin();
    cost = t => (t.startsWith('Le gustaba') ? new Error('no') : 100);
    const { onEnd, onWord } = say('Había 21 sapos en el lago azul. «Le gustaba cantar».');
    await pass(150); FakeAudio.last.finish(); await pass(300);
    expect(device.spoken).toEqual(['«Le gustaba cantar».']);
    device.now!.onboundary!({ charIndex: 4 });
    expect(onWord.mock.calls.at(-1)).toEqual([8]);
    deviceEnds();
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('a silent sound is no voice; two failures and it is not asked again', async () => {
    await begin();
    cost = () => new Error('crashed');
    say('Uno.'); await pass(100); deviceEnds(); say('Dos.'); await pass(100); deviceEnds();
    expect([closed, natural.status().state]).toEqual([1, 'failed']);
    asked = []; say('Tres.');
    expect([asked.length, device.spoken]).toEqual([0, ['Uno.', 'Dos.', 'Tres.']]);
  });

  it('a number nobody can say goes to the device', async () => {
    await begin();
    say('Son 12345678 estrellas.');
    expect(device.spoken).toEqual(['Son 12345678 estrellas.']);
  });

  it('cut from outside (a call, the headphones): the line ends there', async () => {
    await begin();
    const { onEnd } = say(LONG); await pass(150);
    FakeAudio.last.pause(); await pass(5000);
    expect([onEnd.mock.calls.length, FakeAudio.last.plays, device.spoken.length]).toEqual([1, 1, 0]);
  });
});

describe('out of sight', () => {
  it('a line asked for just before leaving waits for the page, and so does its next piece', async () => {
    await begin();
    cost = () => 1000;
    const { onEnd } = say(LONG); await pass(300);
    see('hidden'); await pass(20000);
    expect([FakeAudio.last?.plays ?? 0, device.spoken.length, onEnd.mock.calls.length]).toEqual([0, 0, 0]);
    see('visible'); await pass(5);
    expect(FakeAudio.last.plays).toBe(1);
    FakeAudio.last.finish(); see('hidden'); await pass(5000);
    expect([FakeAudio.last.plays, device.spoken.length]).toEqual([1, 0]);
    see('visible'); await pass(5); FakeAudio.last.finish(); await pass(5);
    expect([FakeAudio.last.plays, device.spoken.length, onEnd.mock.calls.length]).toEqual([2, 0, 1]);
  });

  it('left between the order to play and the sound: it is paused at once', async () => {
    await begin();
    const play = vi.spyOn(FakeAudio.prototype, 'play').mockImplementation(function (this: FakeAudio) { this.paused = false; return new Promise(r => setTimeout(r, 50)); });
    say('Hola, Mar.'); await pass(110);
    see('hidden'); await pass(100);
    expect([FakeAudio.last.paused, device.spoken.length]).toEqual([true, 0]);
    play.mockRestore(); see('visible'); await pass(5);
    expect(FakeAudio.last.paused).toBe(false);
  });

  it('nothing comes while it is away: the device says it when the page is back, not before', async () => {
    await begin();
    cost = () => 1e9;
    say('Hola, Mar.'); await pass(100); see('hidden'); await pass(70000); // (freed after a minute)
    expect([closed, device.spoken.length]).toEqual([1, 0]);
    see('visible');
    expect(device.spoken).toEqual(['Hola, Mar.']);
  });
});

describe('what is made first', () => {
  it('stopped or replaced: it ends once, and the rest of the old line is not made', async () => {
    await begin();
    cost = () => 1000;
    const a = say(LONG); await pass(100);
    const b = say('Hola, Sol.'); await pass(1100);
    expect(a.onEnd).toHaveBeenCalledTimes(1);
    expect(asked).toEqual(['ximena: Había una vez un sapo. Vivía en un lago muy azul.', 'ximena: Hola, Sol.']);
    expect(FakeAudio.last.plays).toBe(1);
    tts.stopSpeaking(); await pass(5000);
    expect([b.onEnd.mock.calls.length, FakeAudio.last.paused, device.spoken.length]).toEqual([1, true, 0]);
  });

  it('the line asked for passes before what was only being prepared, which is made later', async () => {
    await begin();
    cost = () => 1000;
    tts.prepareSpeech([{ text: 'Primera.', lang: 'es' }, { text: 'Segunda.', lang: 'es' }]);
    await pass(100);
    say('Ahora.'); await pass(1050);
    expect(stopped).toEqual(['Primera.']);
    expect(FakeAudio.last.plays).toBe(1);
    await pass(2100);
    expect(asked.map(a => a.slice(8))).toEqual(['Primera.', 'Ahora.', 'Segunda.', 'Primera.']);
    asked = []; say('Segunda.'); await pass(5);
    expect([asked.length, FakeAudio.last.plays]).toEqual([0, 2]);
  });
});

describe('starting', () => {
  it('too slow here: it is left off, says so, and can be tried again', async () => {
    cost = () => 900;
    await begin(); await pass(6000);
    expect([natural.status().state, closed, JSON.parse(memory!).slow]).toEqual(['slow', 1, true]);
    say('Hola.');
    expect(device.spoken).toEqual(['Hola.']);
    cost = () => 100; natural.retry(); await pass(4000);
    expect(natural.status().state).toBe('ready');
  });

  it('slower and slower while it is used: also', async () => {
    await begin();
    cost = () => 900;
    for (let i = 0; i < 27; i++) { say(`Línea ${i}.`); await pass(1000); }
    expect(natural.status().state).toBe('slow');
  });

  it('a sentence in hand while the device slept does not make it slow', async () => {
    await begin();
    for (let i = 0; i < 60; i++) { cost = () => (i % 20 === 5 ? 40000 : 200); tts.prepareSpeech([{ text: `Línea ${i}.`, lang: 'es' }]); await pass(41000); }
    expect([natural.status().state, natural.speed]).toEqual(['ready', 5]);
  });

  it('closed in the middle of a line: the device goes on at once', async () => {
    await begin();
    say(LONG); await pass(150);
    natural.choose(null);
    FakeAudio.last.finish(); await pass(5);
    expect(device.spoken).toEqual(['Le gustaba cantar de noche.']);
  });

  it('turned off and on while it starts: there is never a second one beside it', async () => {
    let now = 0, most = 0;
    open = () => { opens++; most = Math.max(most, ++now); return new Promise(r => setTimeout(() => r({ ...program(), close: () => { now--; } }), 5000)); };
    natural.start(); await pass(3000);
    for (let i = 0; i < 2; i++) { natural.choose(null); await pass(300); natural.choose('lalo'); await pass(700); }
    for (let i = 0; i < 2; i++) { tts.setTtsSettings(false); await pass(300); tts.setTtsSettings(true); await pass(700); }
    await pass(10000);
    expect([most, opens, now, natural.ready]).toEqual([1, 1, 1, true]);
    natural.choose(null); expect(now).toBe(0);
    natural.choose('lalo'); await pass(700); natural.choose(null); await pass(10000); // (not wanted any more when it is there)
    expect([most, now, natural.status().state, JSON.parse(memory!).starting]).toEqual([1, 0, 'off', 0]);
  });

  it('a mark before it starts, gone when it is ready; two left behind and it stays off', async () => {
    open = () => new Promise(() => undefined); // (the page dies here)
    natural.start(); await pass(4000);
    expect(JSON.parse(memory!).starting).toBe(1);
    fire('pagehide'); // closed by hand: not a failure
    expect(JSON.parse(memory!).starting).toBe(0);
  });
  it.each([[1, 'ready', 0], [2, 'failed', 2]] as const)('%i starts without an end: %s', async (starting, state, after) => {
    memory = JSON.stringify({ here: true, on: true, voice: 'ximena', starting, slow: false });
    await begin();
    expect([natural.status().state, JSON.parse(memory!).starting]).toEqual([state, after]);
    if (state === 'failed') { expect(opens).toBe(0); natural.retry(); await pass(4000); expect(natural.status().state).toBe('ready'); }
  });

  it('a minute out of sight frees it, and it comes back with the page', async () => {
    await begin();
    page.visibilityState = 'hidden'; fire('visibilitychange'); await pass(30000);
    page.visibilityState = 'visible'; fire('visibilitychange'); await pass(60000);
    expect(closed).toBe(0);
    page.visibilityState = 'hidden'; fire('visibilitychange'); await pass(61000);
    expect([closed, natural.ready]).toEqual([1, false]);
    page.visibilityState = 'visible'; fire('visibilitychange'); await pass(5000);
    expect([opens, natural.ready]).toEqual([2, true]);
  });

  it('reading aloud turned off: it takes no memory until it is on again', async () => {
    tts.setTtsSettings(false); await begin();
    expect([opens, natural.ready]).toEqual([0, false]);
    tts.setTtsSettings(true); await pass(4000);
    expect(natural.ready).toBe(true);
    tts.setTtsSettings(false);
    expect([closed, natural.ready]).toEqual([1, false]);
  });

  it('turned off or taken away: freed, and forgotten', async () => {
    await begin();
    natural.choose(null);
    expect([closed, natural.status().state, JSON.parse(memory!).on]).toEqual([1, 'off', false]);
    natural.choose('lalo'); await pass(4000);
    expect([natural.ready, natural.status().voice]).toEqual([true, 'lalo']);
    await natural.remove();
    expect([closed, memory, natural.status().state]).toEqual([2, null, 'none']);
  });
});

// ───────────── the line ─────────────

describe('a line for the voice', () => {
  it('keeps every word and drops what is stumbled on', () => {
    expect(readable('La luna —tan redonda— brillaba (mucho) ★')).toBe('La luna, tan redonda, brillaba, mucho');
    expect(readable('—Hola —dijo Mar—. «¿Qué es?»')).toBe('Hola, dijo Mar. ¿Qué es?');
    expect(readable('El ___ ladra... TIENDE la cama / ya')).toBe('El… ladra… tiende la cama, ya');
    expect(readable("Don't 'stop' it's Mar's")).toBe("Don't stop it's Mar's");
  });
  it('says numbers, prices and lists, and knows which word is which', () => {
    const [a, b] = piecesOf('1. Guarda $20 🌸\n2. Lava 1 taza y 3 platos con mucho cuidado', 'es', 160);
    expect(a.text).toBe('Uno: Guarda veinte pesos.');
    expect(a.from).toEqual([0, 1, 2, 2]);
    expect(b.text).toBe('Dos: Lava una taza y tres platos con mucho cuidado.');
    expect([b.words, b.rest]).toEqual([3, '2. Lava 1 taza y 3 platos con mucho cuidado']);
  });
  it.each([
    ['Resolviste 7+5=12 y 20-4=16', 'Resolviste siete más cinco es igual a doce y veinte menos cuatro es igual a dieciséis.'],
    ['Te quiero <3 :)', 'Te quiero.'], ['¿5<3 o 5>3?', '¿Cinco es menor que tres o cinco es mayor que tres?'],
    ['a las 5pm, 20min', 'a las cinco pm, veinte min.'], ['mamá+papá', 'mamá más papá.'], ['mamá&papá', 'mamá papá.'], ['3x4', 'Tres por cuatro.'],
    ['2do y 3er lugar, 1a vez', 'segundo y tercer lugar, primera vez.'], ['1° de primaria, 1° lugar, 25°C', 'primero de primaria, primer lugar, veinticinco grados.'],
    ['1.5 km y 1.05', 'uno punto cinco km y uno punto cero cinco.'], ['$1,250.50 y $20 pesos', 'Mil doscientos cincuenta pesos con cincuenta centavos y veinte pesos.'],
    ['El 24/12 y el 3/4', 'El veinticuatro de diciembre y el tres cuartos.'], ['páginas 14-16', 'páginas catorce a dieciséis.'], ['¡10/10!', '¡Diez de diez!'],
  ])('typed without spaces: %s', (line, said) => { expect(piecesOf(line, 'es', 200).map(p => p.text).join(' ')).toBe(said); });
  it('and the light is on the right word', () => {
    const [p] = piecesOf('Te quiero <3 y el 2do día 7+5=12 cosas', 'es', 200);
    expect(p.text).toBe('Te quiero y el segundo día siete más cinco es igual a doce cosas.');
    expect(p.from).toEqual([0, 1, 3, 4, 5, 6, 7, -1, 8, -1, -1, -1, 9, 10]);
    expect(piecesOf('We won $3.50 on the 21st, 50%!', 'en', 200)[0].text).toBe('We won three dollars and fifty cents on the twenty-first, fifty percent!');
  });
  it.each([
    ['1/2, 3/4 and 1/12', 'One half, three quarters and one twelfth.'], ['It is 10:05.', "It is ten oh five."],
    // spelled the way the voice says them right; what is seen and the light do not change
    ["Lupe's kite is in the closet, says Ana.", "Loopay's kyte is in the closset, says Ana."], ['She has two pears.', 'She has two pairs.'],
    ['Can a fish read?', 'Can a fish reed?'], ['Yesterday I read a book.', 'Yesterday I read a book.'],
    ['The answer is No. Why?', 'The answer is Noh. Why?'], ['No. Come here.', 'No. Come here.'], ['Look: it is red!', 'Look, it is red!'], ['says Leo.', 'sez Leo.'], ['Soup? I like soup.', 'Soupe? I like soup.'], ['Oh! Soup on my nose!', 'Oh! soup on my nose!'], ['p … n', 'p… en.'], ['the', 'thee.'], ['the cat', 'the cat.'], ['The sky is …', 'The sky is.'],
  ])('in English: %s', (line, said) => {
    const [p] = piecesOf(line, 'en', 200);
    expect(p.text).toBe(said);
    expect(p.from).toHaveLength(said.match(/[\p{L}\p{N}]+/gu)!.length);
  });
  it('and those spellings are only for English', () => { expect(piecesOf('Ana dice: no. Los tacos…', 'es', 200)[0].text).toBe('Ana dice: no. Los tacos…'); });
  it('on a slow device each piece can be made while the one before sounds', () => {
    const text = 'Una mañana salieron. Encontraron una caja llena de piedras de colores y las llevaron con la doctora Luna para que les explicara de dónde venían y por qué brillaban tanto por la noche.';
    const slow = piecesOf(text, 'es', 40, 1.4);
    slow.slice(1).forEach((p, i) => expect(p.text.length).toBeLessThanOrEqual(Math.max(40, 1.4 * (slow[i].text.length + 14))));
    expect(slow.map(p => p.text).join(' ')).toBe(piecesOf(text, 'es', 40).map(p => p.text).join(' '));
    expect(slow.length).toBeGreaterThan(piecesOf(text, 'es', 40).length);
  });
  it('a long beginning is cut where one can breathe', () => {
    const p = piecesOf('El sapo saltó por encima de la piedra grande y luego se fue corriendo hasta la orilla.', 'es', 60);
    expect(p.map(x => x.text)).toEqual(['El sapo saltó por encima de la piedra grande', 'y luego se fue corriendo hasta la orilla.']);
    expect(piecesOf('🌸 …', 'es', 60)).toEqual([]);
  });
  it('finds the words in the sound: by the rests when they match, by length when not', () => {
    const pcm = new Float32Array(3000);
    for (const [s, e] of [[200, 700], [1200, 2200]]) for (let i = s; i < e; i++) pcm[i] = i % 2 ? 0.4 : -0.4;
    const sound = voiced(pcm, RATE);
    expect(sound.map(x => x.map(t => +t.toFixed(2)))).toEqual([[0.2, 0.7], [1.2, 2.2]]);
    const at = wordStarts('Mar, vamos a jugar.', sound);
    expect(at[0]).toBeCloseTo(0.2); expect(at[1]).toBeCloseTo(1.2); expect(at[3]).toBeGreaterThan(1.7);
    const loose = wordStarts('Mar vamos jugar', sound);
    expect(loose).toHaveLength(3); expect(loose[2]).toBeGreaterThan(1.2);
  });
});

// ───────────── the download ─────────────

describe('its files', () => {
  const list: VozIndex = { version: 'b', voices: [], files: { phonon: ['phonon.1.js', 10], relaxed: ['relaxed.1.wasm', 40], simd: ['simd.1.wasm', 30], 'model-1': ['model-1.1.bin', 50] } };
  const make = (answer: (u: string) => Response | Promise<Response>, quota = 1e9, wasm: 'simd' | 'relaxed' = 'simd') => {
    const box = new Map<string, Map<string, Response>>(), got: string[] = [];
    const open = async (n: string) => {
      if (!box.has(n)) box.set(n, new Map());
      const m = box.get(n)!;
      return { keys: async () => [...m.keys()].map(url => ({ url })), match: async (u: string) => m.get(u)?.clone(), put: async (u: string, r: Response) => { m.set(u, r); }, delete: async (r: { url: string } | string) => m.delete(typeof r === 'string' ? r : r.url) };
    };
    const caches = { open, has: async (n: string) => box.has(n), delete: async (n: string) => box.delete(n) } as unknown as CacheStorage;
    const f = createVozFiles({ base: 'http://x/voz/', wasm, caches: () => caches, estimate: async () => ({ quota, usage: 0 }), fetch: async u => { if (u.endsWith('index.json')) return Response.json(list); got.push(u.slice(13)); return answer(u); } });
    return { f, box, got, caches };
  };
  const whole = (u: string): Response => new Response(new Uint8Array(Object.values(list.files).find(([n]) => u.endsWith(n))![1]), { headers: { 'content-encoding': 'identity' } });

  it('goes on after a cut with what is missing, and is only here when it is whole', async () => {
    let up = false;
    const { f, got, box } = make(u => (u.includes('model') && !up ? new Response(new Uint8Array(20)) : whole(u)));
    const seen: number[] = [], bar = (have: number, total: number) => { expect(total).toBe(90); seen.push(have); };
    expect(await f.save(bar, new AbortController().signal)).toBe('network'); // (it came short)
    expect([await f.kept(), await f.size(list)]).toEqual([null, { have: 40, total: 90 }]);
    up = true; got.length = 0;
    expect(await f.save(bar, new AbortController().signal)).toBe('ok');
    expect(got).toEqual(['model-1.1.bin']);
    expect(seen.at(-1)).toBe(90);
    expect(await f.kept()).toEqual(list);
    expect((await f.get(list, 'model-1')).size).toBe(50);
    box.get(VOZ_CACHE)!.delete('http://x/voz/simd.1.wasm'); // the browser made room
    expect(await f.kept()).toBeNull();
    await f.remove();
    expect(box.size).toBe(0);
  });
  it('a browser that runs the faster program keeps the plain one it had', async () => {
    const { f, box } = make(whole, 1e9, 'relaxed');
    await f.save(() => undefined, new AbortController().signal);
    expect(await f.size(list)).toEqual({ have: 100, total: 100 });
    const m = box.get(VOZ_CACHE)!;
    m.delete('http://x/voz/relaxed.1.wasm'); m.set('http://x/voz/simd.1.wasm', new Response('old'));
    expect(await f.kept()).toEqual(list);
  });
  it('a new version brings only what changed and leaves nothing old', async () => {
    const { f, box, got } = make(whole);
    await f.save(() => undefined, new AbortController().signal);
    box.get(VOZ_CACHE)!.set('http://x/voz/model-1.0.bin', new Response('old'));
    got.length = 0;
    expect(await f.save(() => undefined, new AbortController().signal)).toBe('ok');
    expect([got, box.get(VOZ_CACHE)!.has('http://x/voz/model-1.0.bin')]).toEqual([[], false]);
  });
  it('knows when a part of it stayed, and when the browser keeps nothing', async () => {
    const { f, caches } = make(u => (u.includes('model') ? Promise.reject(new TypeError('cut')) : whole(u)));
    expect(await f.some()).toBe(false);
    await f.save(() => undefined, new AbortController().signal);
    expect(await f.some()).toBe(true);
    await f.remove();
    expect(await f.some()).toBe(false);
    caches.has = () => Promise.reject(new DOMException('insecure', 'SecurityError'));
    expect(await f.some()).toBeNull();
  });
  it('leaves no second copy among the game\'s files (the worker of an older version makes one)', async () => {
    const { f, box } = make(u => { box.get('shimu-v1')!.set(u, new Response('copy')); return whole(u); });
    box.set('shimu-v1', new Map([['http://x/index.html', new Response('game')]]));
    expect(await f.save(() => undefined, new AbortController().signal)).toBe('ok');
    expect([...box.get('shimu-v1')!.keys()]).toEqual(['http://x/index.html']);
  });
  it('says when there is no room, no connection, or it was stopped', async () => {
    expect(await make(whole, 80).f.save(() => undefined, new AbortController().signal)).toBe('space');
    expect(await make(() => { throw new TypeError('cut'); }).f.save(() => undefined, new AbortController().signal)).toBe('network');
    const ac = new AbortController(), { f } = make(u => { ac.abort(); return whole(u); });
    expect(await f.save(() => undefined, ac.signal)).toBe('stopped');
  });
});
