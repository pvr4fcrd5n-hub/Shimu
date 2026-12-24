/**
 * The natural voice: a small neural voice (Phonon, by Gradium) that a parent downloads once and that then reads,
 * on the device and without a connection, every line that has no recording (docs/VOICES.md). `speak()` (./tts.ts)
 * asks here before it uses the device's voice; `say` answers null when it cannot, and whatever goes wrong later
 * ends in `onFail`, so the device always has the last word.
 *
 * A device without the download pays nothing: its own mark in localStorage is looked at, and that is all.
 */
import { playClip } from './clipPlayer';
import type { SaveEnd } from './clipSet';
import { piecesOf, type Piece, voiced, wordStarts } from './naturalLine';
import { armPlayer, betterWhole, findClip, type Line, NORMAL_RATE, type VoiceLang } from './voices';
import { createVozFiles, hasRelaxedSimd, hasSimd, type VozFiles, type VozIndex, type VozVoice } from './vozFiles';

/** The voice that reads what nobody in particular says, until a parent chooses another. */
const FIRST_VOICE = 'ximena', ENGLISH = 'zoey';
/**
 * Each friend, with the voice nearest to their recorded one and, after the star, how much higher (or lower) it is played:
 * these are the voices of grown people, and a hummingbird is smaller. `cuento`: who tells a story or a film.
 */
const WHO: Record<string, string> = {
  tula: 'ximena*0.9', robin: 'rebeca*1.16', castor: 'leonel*1.05', luna: 'danae*1.16', coco: 'jimena*0.92', tito: 'lalo', brisa: 'aldo*1.05', mimi: 'rebeca*1.2',
  olita: 'danae*1.14', pino: 'ulises', estela: 'ximena*1.12', mora: 'rebeca*1.18', cuarzo: 'nico', lumi: 'danae*1.14', cuento: 'nico',
  // El secreto del Faro: the seven colours, and Bruma
  rojo: 'lalo', naranja: 'jimena', amarillo: 'nico', verde: 'ulises', azul: 'danae', anil: 'leonel', violeta: 'rebeca', ultra: 'jimena', bruma: 'ximena',
};
/** In English, too, each has their own (`you`: what the player says in a chat). After the space: who does it on a device whose download is from before. */
const WHO_ENGLISH: Record<string, string> = {
  robin: 'harper*1.08', mimi: 'hadley*1.24 zoey*1.2', luna: 'everly*1.18 harper*1.16', olita: 'zoey*1.2', estela: 'juniper*1.15 zoey*1.1', mora: 'delia*1.22 harper*1.2',
  tula: 'delia*0.94 zoey*0.92', coco: 'hadley*0.98 harper*0.94', castor: 'micah*1.1 easton', tito: 'easton*1.14', brisa: 'miles*1.12 easton*1.08', pino: 'russell*0.94 easton*0.88',
  cuarzo: 'trevor easton*1.04', you: 'zoey*1.06',
};
/** 'harper*1.08' → its file and its tone. */
const toned = (voice: string): { id: string; tone: number } => { const [id, tone] = voice.split('*'); return { id, tone: Number(tone) || 1 }; };
/** The same sound out of a smaller body (`tone` over 1: higher, and shorter by as much) or a larger one. Its speed is put right when it is played. */
function sized(pcm: Float32Array, tone: number): Float32Array {
  if (tone === 1 || pcm.length < 8) return pcm;
  const out = new Float32Array(Math.floor((pcm.length - 3) / tone));
  for (let i = 0; i < out.length; i++) {
    const at = 1 + i * tone, k = Math.min(Math.floor(at), pcm.length - 3), f = at - k, a = pcm[k - 1], b = pcm[k], c = pcm[k + 1], d = pcm[k + 2];
    out[i] = b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
  }
  return out;
}

/** What the voice must reach to be used. An object: the tools that try it on a slow machine loosen it. */
export const LIMITS = {
  /** Seconds of voice made in a second. */
  speed: 1.3,
  /** A sentence that does not sound after this long is said by the device. */
  startMs: 2500,
};
const HIDDEN_MS = 60_000, KEEP_BYTES = 12e6, AHEAD = 6, FULL_START = 2, LATE = 3;
/** New voices up to this size come by themselves, this long after the start. */
const LITTLE = 6e6, LITTLE_MS = 45_000;
const WARM_UP = 'Hola, vamos a leer un cuento.';

/** The program, once it runs. */
export interface Synth {
  readonly rate: number;
  /** The sound of a text, and how long it took. Rejects when it is stopped. */
  make(text: string, voice: string, stop: AbortSignal): Promise<{ pcm: Float32Array; ms: number }>;
  wav(pcm: Float32Array): Blob;
  close(): void;
}

export interface NaturalDeps {
  files: VozFiles;
  /** Can this browser run it at all? */ able: () => boolean;
  /** Starts the program. Only called on a device that has the download. */ open: (ix: VozIndex, files: VozFiles) => Promise<Synth>;
  /** What this device remembers (never in the game's save). */ memory: { read(): string | null; write(v: string | null): void };
}

/** `starting`: marks of starts that did not get to their end; two of them and the voice stays off. */
interface Memory { here: boolean; on: boolean; voice: string; starting: number; slow: boolean }

export type NaturalState = 'none' | 'saving' | 'off' | 'loading' | 'ready' | 'slow' | 'failed';
export interface NaturalStatus {
  readonly state: NaturalState;
  /** The Spanish voices to choose from, and the chosen one. */
  readonly voices: readonly VozVoice[]; readonly voice: string;
  /** Bytes, while it is being downloaded. */
  readonly have: number; readonly total: number;
  /** How the last download ended. */
  readonly end: SaveEnd | null;
}

interface Made { readonly blob: Blob; readonly starts: readonly number[] }
interface Job { readonly key: string; readonly text: string; readonly voice: string; /** Of the line being said. */ now: boolean; again: boolean; readonly got: Promise<Made>; ok(m: Made): void; no(e: unknown): void }

export interface SayOpts {
  rate: number; voice?: string;
  onWord?: (i: number) => void;
  onEnd: () => void;
  /** It could not go on: the line from there, and how many of its words were said. */
  onFail: (rest: string, words: number) => void;
}

export function createNatural(d: NaturalDeps) {
  let mem: Memory = { here: false, on: false, voice: FIRST_VOICE, starting: 0, slow: false };
  let index: VozIndex | null = null, synth: Synth | null = null, opening = false, broke = false, allowed = true, turn = 0;
  let saving: { ac: AbortController; have: number; total: number } | null = null, end: SaveEnd | null = null;
  const heard = new Set<() => void>();
  const tell = (): void => { for (const f of [...heard]) f(); };
  const remember = (p: Partial<Memory>): void => { mem = { ...mem, ...p }; try { d.memory.write(mem.here ? JSON.stringify(mem) : null); } catch { /* it is only asked again */ } };

  const state = (): NaturalState => saving ? 'saving' : !index ? 'none' : !mem.on ? 'off' : mem.slow ? 'slow' : synth ? 'ready' : broke || (mem.starting >= FULL_START && !opening) ? 'failed' : 'loading';

  // ───────────── making the sound, one piece at a time ─────────────

  let jobs: Job[] = [], busy: { job: Job; ac: AbortController } | null = null;
  /** What was made, the oldest first. */
  const made = new Map<string, Made>();
  let firstMax = 80, speed = 0, late = 0, wrong = 0, paces: { sound: number; speed: number }[] = [];

  /** A sentence that was made, and how long it took. After a while of them it is known again how fast the voice is here. */
  const timed = (sound: number, ms: number): void => {
    if (hidden()) return; // (out of sight everything goes slowly)
    paces.push({ sound, speed: sound / (Math.max(1, ms) / 1000) });
    let half = paces.reduce((a, p) => a + p.sound, 0) / 2;
    if (half < 12.5) return;
    // the one in the middle, not the average: the time a device slept with a sentence in hand counts as work
    speed = paces.sort((a, b) => a.speed - b.speed).find(p => (half -= p.sound) <= 0)!.speed;
    paces = [];
    if (speed < LIMITS.speed) tooSlow();
  };

  const keep = (key: string, m: Made): void => {
    made.set(key, m);
    let sum = 0;
    for (const x of made.values()) sum += x.blob.size;
    for (const [k, x] of made) { if (sum <= KEEP_BYTES || k === key) break; made.delete(k); sum -= x.blob.size; }
  };
  /** The sound as it is played: without the silence around it, and with the start of each word (its light a little before). */
  const finish = (s: Synth, text: string, pcm: Float32Array, tone: number): Made => {
    const sound = voiced(pcm, s.rate), long = pcm.length / s.rate;
    if (!sound.length || sound.at(-1)![1] - sound[0][0] < 0.08) throw new Error('nothing is heard');
    const from = Math.max(0, sound[0][0] - 0.04), to = Math.min(long, sound.at(-1)![1] + 0.2);
    return { blob: s.wav(sized(pcm.slice(Math.round(from * s.rate), Math.round(to * s.rate)), tone)), starts: wordStarts(text, sound).map(t => Math.max(0, t - from - 0.04) / tone) };
  };
  const work = (): void => {
    const job = busy || !synth ? undefined : jobs.shift();
    if (!job || !synth) return;
    const s = synth, ac = new AbortController(), mine = busy = { job, ac }, { id, tone } = toned(job.voice);
    void s.make(job.text, id, ac.signal).then(({ pcm, ms }) => {
      const m = finish(s, job.text, pcm, tone);
      keep(job.key, m);
      wrong = 0;
      job.ok(m);
      timed(pcm.length / s.rate, ms);
    }).catch((e: unknown) => {
      if (s !== synth) { job.no(e); return; }
      if (ac.signal.aborted && job.again) { jobs.push(job); order(); return; }
      job.no(e);
      if (!ac.signal.aborted && ++wrong >= 2) { broke = true; close(); }
    }).finally(() => {
      if (busy !== mine) return;
      busy = null;
      work();
    });
  };
  /** What is being said goes first (the order of each kind stays). */
  const order = (): void => { jobs = [...jobs.filter(j => j.now), ...jobs.filter(j => !j.now)]; };
  const want = (text: string, voice: string, now: boolean): Promise<Made> => {
    const key = `${voice}\n${text}`, old = made.get(key);
    if (old) { made.delete(key); made.set(key, old); return Promise.resolve(old); }
    // closed in the middle of a line: the device goes on at once
    if (!synth) { const no = Promise.reject<Made>(new Error('closed')); no.catch(() => undefined); return no; }
    let job = busy?.job.key === key && !busy.ac.signal.aborted ? busy.job : jobs.find(j => j.key === key);
    if (job) { if (now) job.now = job.again = true; } else {
      let ok!: Job['ok'], no!: Job['no'];
      const got = new Promise<Made>((a, b) => { ok = a; no = b; });
      got.catch(() => undefined);
      job = { key, text, voice, now, again: true, got, ok, no };
      jobs.push(job);
    }
    order();
    if (busy && !busy.job.now && jobs[0]?.now) busy.ac.abort(); // (it goes back to the queue)
    work();
    return job.got;
  };
  /** The line is over or was cut: what was left of it is not made. The piece in hand is, unless something else is asked for. */
  const calm = (): void => {
    for (const j of jobs) if (j.now) j.no(new Error('not wanted'));
    jobs = jobs.filter(j => !j.now);
    if (busy) busy.job.now = busy.job.again = false;
  };

  // ───────────── starting it and freeing it ─────────────

  function close(): void {
    turn++;
    if (opening) { opening = false; remember({ starting: Math.max(0, mem.starting - 1) }); }
    const s = synth, left = [...jobs, ...(busy ? [busy.job] : [])];
    synth = null; jobs = []; busy = null;
    for (const j of left) j.no(new Error('closed'));
    try { s?.close(); } catch { /* it is gone anyway */ }
    tell();
  }
  function tooSlow(): void { remember({ slow: true }); close(); }

  /** The program that is starting. It cannot be stopped half way and takes a lot of memory, so there is never a second
   * one beside it: turned off and on again meanwhile, the same one is waited for. */
  let coming: { version: string; got: Promise<Synth> } | null = null;
  const begin = (ix: VozIndex): Promise<Synth> => {
    if (coming?.version === ix.version) return coming.got;
    const free = coming ? coming.got.then(s => s.close(), () => undefined) : Promise.resolve();
    const got = free.then(() => d.open(ix, d.files));
    coming = { version: ix.version, got };
    return got;
  };

  const load = async (): Promise<void> => {
    if (!index || synth || opening || !allowed || state() !== 'loading' || hidden()) return;
    const mine = ++turn, ix = index;
    // a device with little memory may close the page here: the mark stays, and is seen at the next start
    opening = true; broke = false;
    remember({ starting: mem.starting + 1 });
    tell();
    const got = begin(ix);
    let s: Synth | null = null;
    /** Not wanted, unless a later start waits for it. */
    const drop = (): void => { if (coming?.got === got) { coming = null; s?.close(); } };
    try {
      s = await got;
      // a short sentence that nobody hears: how fast is it here? (twice when it was slow: the game may be busy starting)
      for (let k = 0; k < 2 && mine === turn; k++) {
        if (k) await new Promise(r => setTimeout(r, 2500));
        if (mine !== turn) break;
        const { pcm, ms } = await s.make(WARM_UP, toned(voiceFor('es')).id, new AbortController().signal);
        speed = pcm.length / s.rate / (Math.max(1, ms) / 1000);
        if (speed >= LIMITS.speed) break;
      }
      if (mine !== turn) { if (!opening) drop(); return; }
      opening = false; late = wrong = 0; paces = [];
      firstMax = Math.min(160, Math.max(40, Math.floor(speed * 22)));
      remember({ starting: 0 });
      // (out of sight everything goes slowly: it is tried again when the page is back)
      if (speed < LIMITS.speed) { drop(); if (hidden()) tell(); else tooSlow(); return; }
      synth = s; coming = null;
      tell();
      if (wanted) prepare(wanted);
    } catch {
      if (mine === turn) { opening = false; broke = true; }
      if (!opening) { try { drop(); } catch { /* it is gone anyway */ } }
      tell();
    }
  };

  const hidden = (): boolean => typeof document !== 'undefined' && document.visibilityState === 'hidden';
  let soon: ReturnType<typeof setTimeout> | undefined, away: ReturnType<typeof setTimeout> | undefined;
  /** Loads it in a quiet moment. */
  const wake = (ms: number): void => {
    clearTimeout(soon);
    soon = setTimeout(() => { if (typeof requestIdleCallback === 'function') requestIdleCallback(() => void load(), { timeout: 3000 }); else void load(); }, ms);
  };
  let watched = false;
  /** The voice is on this device: from now on it follows the page. */
  const live = (): void => {
    armPlayer();
    if (watched || typeof document === 'undefined') return;
    watched = true;
    document.addEventListener('visibilitychange', () => {
      clearTimeout(away);
      if (hidden()) away = setTimeout(() => { if (hidden() && (synth || opening)) close(); }, HIDDEN_MS);
      else if (!synth) wake(500);
    });
    // closed by hand while it was starting: that is not a start that failed
    window.addEventListener('pagehide', () => { if (opening) remember({ starting: Math.max(0, mem.starting - 1) }); });
  };

  // ───────────── saying a line ─────────────

  const voiceFor = (lang: VoiceLang, who = '', asked?: string): string => {
    const all = index?.voices.filter(v => v.lang === lang) ?? [], has = (voice?: string): voice is string => !!voice && all.some(v => v.id === toned(voice).id);
    return [asked, ...((lang === 'es' ? WHO : WHO_ENGLISH)[who]?.split(' ') ?? []), lang === 'es' ? mem.voice : ENGLISH, all[0]?.id].find(has) ?? '';
  };
  const plan = (l: Line, rate = 1): Piece[] => { try { return piecesOf(l.text, l.lang, firstMax, speed / rate); } catch { return []; } }; // (a number too large to say)

  function say(l: Line, o: SayOpts): (() => void) | null {
    const rate = Math.min(1.6, Math.max(0.6, o.rate / NORMAL_RATE)), voice = synth ? voiceFor(l.lang, l.who, o.voice) : '', pieces = voice ? plan(l, rate) : [];
    if (!pieces.length) return null;
    // it would not be ready in time (about 14 letters are a second of voice): the device says it, without a wait
    if (!made.has(`${voice}\n${pieces[0].text}`) && pieces[0].text.length / 14 / speed > LIMITS.startMs / 1000) return null;
    let stop: (() => void) | null = null, over = false, word = -1;
    const next = (k: number): void => {
      const p = pieces[k];
      let came = false;
      for (const x of pieces.slice(k, k + 2)) void want(x.text, voice, true);
      stop = playClip(() => want(p.text, voice, true).then(m => { came = true; return m; }), {
        rate: rate / toned(voice).tone,
        startMs: LIMITS.startMs,
        ...(o.onWord ? { onWord: (i: number) => { const w = p.from[i]; if (w >= 0 && w !== word) o.onWord!(word = w); } } : {}),
        onEnd: cut => {
          if (over) return;
          late = 0;
          if (!cut && k + 1 < pieces.length) { next(k + 1); return; }
          over = true; calm(); o.onEnd();
        },
        onFail: () => {
          if (over) return;
          over = true; calm(); o.onFail(p.rest, p.words);
          if (!came && synth && ++late >= LATE) tooSlow();
        },
      });
    };
    next(0);
    return () => { over = true; stop?.(); calm(); };
  }

  /**
   * A parent asked for the voice once: a few voices more come without asking again, in a quiet moment. Only when they add to
   * what is here (what is being used stays), and they speak from the next start on.
   */
  const topUp = async (here: VozIndex): Promise<void> => {
    if (typeof navigator !== 'undefined' && (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const ix = await d.files.list(), names = new Set(Object.values(ix?.files ?? {}).map(([name]) => name));
    if (!ix || ix.version === here.version || !Object.values(here.files).every(([name]) => names.has(name))) return;
    const { have, total } = await d.files.size(ix);
    if (total - have <= LITTLE && !saving && index === here) await d.files.save(() => undefined, new AbortController().signal);
  };

  let wanted: Line[] | null = null;
  /** Makes ahead how the next lines begin (the ones without a recording). A new call forgets the last one. */
  function prepare(lines: Line[]): void {
    wanted = lines;
    if (!synth) return;
    jobs = jobs.filter(j => { if (!j.now) j.no(new Error('not wanted')); return j.now; });
    for (const l of lines.filter(x => { const f = x.text ? findClip(x) : null; return !!x.text && (!f || betterWhole(x, f)); }).slice(0, AHEAD)) {
      const voice = voiceFor(l.lang, l.who), first = plan(l)[0];
      if (voice && first) void want(first.text, voice, false);
    }
  }

  return {
    /** Once, after the first screen. Does nothing on a device without the download. */
    start(): void {
      try {
        const j = JSON.parse(d.memory.read() ?? 'null') as Partial<Memory> | null;
        if (!j?.here || !d.able()) return;
        mem = { here: true, on: j.on !== false, voice: typeof j.voice === 'string' ? j.voice : FIRST_VOICE, starting: Number(j.starting) || 0, slow: j.slow === true };
      } catch { return; }
      void d.files.kept().then(ix => {
        // (the browser may have thrown it away to make room)
        if (!ix) { remember({ here: false }); return; }
        index = ix;
        live(); tell(); wake(2500);
        setTimeout(() => void topUp(ix).catch(() => undefined), LITTLE_MS);
      });
    },
    say, prepare,
    /** Reading aloud is on or off (Ajustes): off, it takes no memory. */
    allow(on: boolean): void {
      if (on === allowed) return;
      allowed = on;
      if (!on) close(); else if (index) wake(500);
    },
    get ready(): boolean { return !!synth; },
    get able(): boolean { return d.able(); },
    get speed(): number { return speed; },
    limits: LIMITS,

    // ───────────── the parents' page ─────────────

    status: (): NaturalStatus => ({ state: state(), voices: index?.voices.filter(v => v.lang === 'es') ?? [], voice: mem.voice, have: saving?.have ?? 0, total: saving?.total ?? 0, end }),
    onChange(f: () => void): () => void { heard.add(f); return () => { heard.delete(f); }; },
    /** How many bytes are still to come (null: the site has none, or no connection), and whether something of it is
     * already here. null: this browser cannot keep it. */
    async offer(): Promise<{ left: number | null; some: boolean } | null> {
      const some = d.able() ? await d.files.some() : null, ix = some === null ? null : await d.files.list();
      if (some === null) return null;
      const size = ix && await d.files.size(ix);
      return { left: size && size.total - size.have, some };
    },
    /** Goes on if the page of the parents is left. */
    async save(): Promise<void> {
      if (saving) return;
      const now = saving = { ac: new AbortController(), have: 0, total: 0 };
      let told = 0;
      end = null; tell();
      const how = await d.files.save((have, total) => {
        now.have = have; now.total = total;
        if (have - told > 4e5 || have === total || have < told) { told = have; tell(); }
      }, now.ac.signal);
      const ix = how === 'ok' ? await d.files.kept() : null;
      saving = null; end = how;
      if (ix) {
        close();
        index = ix; broke = false;
        remember({ here: true, on: true, slow: false, starting: 0 });
        live(); wake(0);
      }
      tell();
    },
    stopSaving(): void { saving?.ac.abort(); },
    /** null: the device's own voice. */
    choose(voice: string | null): void {
      if (voice) { remember({ on: true, voice }); if (!synth) wake(0); } else { remember({ on: false }); close(); }
      tell();
    },
    /** Again, after it was too slow or did not start. */
    retry(): void { broke = false; remember({ slow: false, starting: 0 }); tell(); wake(0); },
    async remove(): Promise<void> {
      close();
      index = null; made.clear(); end = null;
      remember({ here: false });
      mem = { here: false, on: false, voice: FIRST_VOICE, starting: 0, slow: false };
      await d.files.remove();
      tell();
    },
  };
}
export type Natural = ReturnType<typeof createNatural>;

// ───────────── the real one ─────────────

/** Loads the program from this device's copy, by blob addresses: nothing is asked for twice, with or without a service worker. */
async function openPhonon(ix: VozIndex, files: VozFiles): Promise<Synth> {
  const urls: string[] = [], address = (b: Blob): string => { const u = URL.createObjectURL(b); urls.push(u); return u; };
  const kind = (await files.get(ix, 'relaxed').then(() => 'relaxed', () => 'simd'));
  try {
    const [m1, m2, m3, tokenizer, config, program] = await Promise.all(['model-1', 'model-2', 'model-3', 'tokenizer', 'config', kind].map(k => files.get(ix, k)));
    const { PhononTTS, encodeWav } = await import(/* @vite-ignore */ files.url(ix, 'phonon')) as typeof import('phonon-tts');
    const wasm = address(new Blob([program], { type: 'application/wasm' }));
    const tts = await PhononTTS.load({
      lang: 'none', device: 'cpu', threads: 1, cache: false,
      model: { weights: { q8: address(new Blob([m1, m2, m3])) }, tokenizer: address(tokenizer), config: address(config) },
      workerUrl: files.url(ix, 'worker'), wasmUrl: wasm, simdWasmUrl: wasm,
    });
    const voices = new Map<string, Promise<void>>();
    return {
      rate: tts.sampleRate,
      async make(text, voice, stop) {
        let v = voices.get(voice);
        if (!v) voices.set(voice, v = files.get(ix, `voice-${voice}`).then(b => tts.addVoice(voice, b)));
        await v.catch((e: unknown) => { voices.delete(voice); throw e; });
        const stream = tts.stream(text, { voice, signal: stop }), parts: Float32Array[] = [];
        // (a voice that rambles on is cut: no line takes this long)
        const most = tts.sampleRate * (6 + text.length * 0.25);
        let n = 0;
        for await (const p of stream) { parts.push(p); if ((n += p.length) > most) throw new Error('it does not end'); }
        const { cancelled, totalMs = 0 } = await stream.done;
        if (cancelled || stop.aborted) throw new Error('stopped');
        const pcm = new Float32Array(n);
        n = 0;
        for (const p of parts) { pcm.set(p, n); n += p.length; }
        return { pcm, ms: totalMs };
      },
      wav: pcm => encodeWav(pcm, tts.sampleRate),
      close: () => tts.dispose(),
    };
  } finally { for (const u of urls) URL.revokeObjectURL(u); }
}

const MEMORY = 'shimu.voz';
export const natural: Natural = createNatural({
  able: () => { try { return typeof Worker !== 'undefined' && typeof caches !== 'undefined' && hasSimd(); } catch { return false; } },
  files: createVozFiles({
    base: 'voz/',
    fetch: (url, init) => fetch(url, init),
    caches: () => (typeof caches === 'undefined' ? null : caches),
    estimate: async () => navigator.storage?.estimate?.(),
    wasm: hasRelaxedSimd() ? 'relaxed' : 'simd',
  }),
  open: openPhonon,
  memory: {
    read: () => window.localStorage.getItem(MEMORY),
    write: v => { if (v === null) window.localStorage.removeItem(MEMORY); else window.localStorage.setItem(MEMORY, v); },
  },
});
