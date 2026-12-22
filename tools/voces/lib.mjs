/** Small things the voice tools share: options, sound in and out through ffmpeg, words, loudness. */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { numberEn, numberEs } from '../../src/audio/say.ts';

export const HERE = dirname(fileURLToPath(import.meta.url));
export const VOICES_DIR = resolve(HERE, '../../public/voces');
/** What a recording is worked on in, and what comes out. */
export const RATE = 24000, KBPS = 48;

/** `--name value` options, and the usage text: the comment at the top of the tool. */
export function options(metaUrl) {
  const args = process.argv.slice(2);
  const opt = (name, def) => { const i = args.indexOf('--' + name); if (i < 0) return def; const v = args[i + 1]; return v === undefined || v.startsWith('--') ? true : v; };
  const rest = args.filter((a, i) => !a.startsWith('--') && !(args[i - 1] ?? '').startsWith('--'));
  const usage = () => {
    const doc = readFileSync(fileURLToPath(metaUrl), 'utf8').match(/\/\*\*([\s\S]*?)\*\//)[1];
    console.error(doc.replace(/^ \* ?/gm, '').trim());
    process.exit(2);
  };
  if (args.includes('--help')) usage();
  return { opt, rest, usage };
}

export function run(cmd, args, input) {
  const r = spawnSync(cmd, args, { input, maxBuffer: 1 << 30 });
  if (r.error || r.status !== 0) throw new Error(`${cmd}: ${r.error?.message ?? String(r.stderr).split('\n').slice(-4).join(' ')}`);
  return r.stdout;
}

/** Any sound file as mono samples (−1…1). */
export function decode(file, rate = RATE) {
  const b = run('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(rate), '-f', 'f32le', '-']);
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~3)));
}

/** Samples → mono MP3, with the start of every word (seconds) inside (src/audio/clipSet.ts `readStarts`). */
export function encode(pcm, starts) {
  let at = 0;
  const gaps = starts.map(s => { const c = Math.max(at, Math.round(s * 100)), g = c - at; at = c; return g; });
  return run('ffmpeg', ['-v', 'error', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', `${KBPS}k`,
    ...(gaps.length > 1 ? ['-metadata', `w=${gaps.join(',')}`] : []), '-id3v2_version', '4', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-f', 'mp3', '-'],
  Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength));
}

/** The words of a line, as the game counts them (src/audio/tts.ts `countWords`). */
export const wordsOf = text => text.match(/[\p{L}\p{N}]+/gu) ?? [];
/** A word to compare by its sound: no accents, no capitals. */
export const bare = w => w.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/** The words of what a recogniser wrote, one by one ("«Hola,»" → "hola"). */
export const bareWords = text => wordsOf(text).map(bare);

/** What a recogniser writes with figures and signs ("49 + 11 = 60"), as words: the way src/audio/say.ts says them. */
const SIGN = { es: { '=': 'es igual a', '+': 'mas', '×': 'por', x: 'por', '−': 'menos', '-': 'menos', '÷': 'entre' }, en: { '=': 'equals', '+': 'plus', '×': 'times', x: 'times', '−': 'minus', '-': 'minus', '÷': 'divided by' } };
const number = { es: n => numberEs(n), en: n => numberEn(n) };
export const plainWords = (text, lang) => bareWords(text.replace(/(\d)[,.](\d{3})(?!\d)/g, '$1$2')
  .replace(/(^|[\d\s])([=+×−÷x-])(?=\s*\d|$)/g, (m, before, sign) => `${before} ${SIGN[lang][sign]} `)
  .replace(/\d+/g, m => (Number(m) < 1e6 ? ` ${number[lang](Number(m))} ` : m)));

export const db = x => 20 * Math.log10(Math.max(1e-9, x));
export const peakOf = pcm => { let p = 0; for (const x of pcm) p = Math.max(p, Math.abs(x)); return p; };
/** How loud the speech is: the mean over the 50 ms pieces that are not a pause. */
export function speechLevel(pcm) {
  const n = Math.round(RATE * 0.05), rms = [];
  for (let i = 0; i + n <= pcm.length; i += n) { let s = 0; for (let k = i; k < i + n; k++) s += pcm[k] * pcm[k]; rms.push(s / n); }
  if (!rms.length) return 0;
  const top = Math.max(...rms), said = rms.filter(x => x > top * 0.003);
  return Math.sqrt(said.reduce((a, x) => a + x, 0) / said.length);
}

/**
 * The cheapest way to turn one list of words into another. Returns, for each word of `want`, the index of
 * its word in `got` (or −1), and how many words differ. Two words that are nearly the same count as half a
 * mistake, so a name the recogniser wrote its own way still keeps its place.
 */
export function align(want, got) {
  const n = want.length, m = got.length, W = m + 1, cost = new Float64Array((n + 1) * W), step = new Uint8Array((n + 1) * W);
  for (let i = 1; i <= n; i++) { cost[i * W] = i; step[i * W] = 1; }
  for (let j = 1; j <= m; j++) { cost[j] = j; step[j] = 2; }
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    const same = cost[(i - 1) * W + j - 1] + unlike(want[i - 1], got[j - 1]), del = cost[(i - 1) * W + j] + 1, ins = cost[i * W + j - 1] + 1;
    const best = Math.min(same, del, ins);
    cost[i * W + j] = best; step[i * W + j] = best === same ? 0 : best === del ? 1 : 2;
  }
  const at = new Array(n).fill(-1);
  for (let i = n, j = m; i > 0 || j > 0;) {
    const s = step[i * W + j];
    if (s === 0) { at[i - 1] = j - 1; i--; j--; } else if (s === 1) i--; else j--;
  }
  return { at, errors: cost[n * W + m] };
}

/**
 * What was heard, with the words put together and taken apart as they had to be said: "sail fish" is the
 * "sailfish" of the line, and "trajotito" its "trajo Tito". `heard`: [{ w, s, e }] (seconds).
 */
export function asSaid(want, heard) {
  const known = new Set(want), pairs = new Map(want.slice(1).map((w, i) => [want[i] + w, [want[i], w]])), out = [];
  for (let j = 0; j < heard.length; j++) {
    const a = heard[j], b = heard[j + 1], both = b && a.w + b.w, two = !known.has(a.w) && pairs.get(a.w);
    if (both && known.has(both) && !pairs.has(both)) { out.push({ w: both, s: a.s, e: b.e }); j++; }
    else if (two) { const m = a.s + ((a.e - a.s) * two[0].length) / a.w.length; out.push({ w: two[0], s: a.s, e: m }, { w: two[1], s: m, e: a.e }); }
    else out.push(a);
  }
  return out;
}

/**
 * Where the lines of a recording end, by its pauses alone: of the pauses (`[from, to]`, in order), as many as
 * there are edges, so that every line lasts what its letters ask for and the pauses taken are the long ones.
 * It knows nothing of the words, so it still works where the recogniser gets lost (two languages in a line).
 * `chars`: how long each line is. Returns the index of the pause after each line but the last, or null.
 */
export function edgesByPauses(chars, pauses, from, to) {
  const n = chars.length, m = pauses.length;
  if (m < n - 1) return null;
  const still = pauses.reduce((a, [x, y]) => a + y - x, 0), rate = (to - from - still) / chars.reduce((a, c) => a + c + 4, 0);
  const long = pauses.map(([x, y]) => y - x).sort((a, b) => b - a)[Math.min(m, n) - 1] || 1;
  const quiet = [0];
  for (const [x, y] of pauses) quiet.push(quiet[quiet.length - 1] + y - x);
  /** Line `i` said between the pauses `a` and `b` (−1 and m: the ends of the recording). */
  const odd = (i, a, b) => {
    const s = a < 0 ? from : pauses[a][1], e = b >= m ? to : pauses[b][0], said = e - s - (quiet[Math.min(b, m)] - quiet[a + 1]);
    return said <= 0 ? 99 : Math.log(said / ((chars[i] + 4) * rate)) ** 2 * 6;
  };
  const short = p => Math.max(0, 1 - (pauses[p][1] - pauses[p][0]) / long) * 2;
  let best = Array.from({ length: m }, (_, p) => odd(0, -1, p) + short(p));
  const back = [];
  for (let i = 1; i < n - 1; i++) {
    const next = new Array(m).fill(Infinity), whence = new Array(m).fill(-1);
    for (let p = i; p < m; p++) for (let q = p - 1; q >= i - 1 && q >= p - 40; q--) {
      const c = best[q] + odd(i, q, p) + short(p);
      if (c < next[p]) { next[p] = c; whence[p] = q; }
    }
    best = next; back.push(whence);
  }
  if (n < 2) return [];
  let p = -1, low = Infinity;
  for (let q = n - 2; q < m; q++) { const c = best[q] + odd(n - 1, q, m); if (c < low) { low = c; p = q; } }
  if (p < 0) return null;
  const out = [p];
  for (let i = back.length - 1; i >= 0; i--) out.unshift(p = back[i][p]);
  return out;
}

/** 0 = the same word, 0.5 = nearly, 1.1 = another one (a little dearer than leaving one out, so far words are not paired). */
function unlike(a, b) {
  if (a === b) return 0;
  const l = Math.max(a.length, b.length);
  return l > 2 && letters(a, b) <= l * 0.4 ? 0.5 : 1.1;
}
export function letters(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** The longest pause inside a clip (seconds). */
export function longestPause(pcm) {
  const level = speechLevel(pcm);
  let still = 0, longest = 0;
  for (let i = 0; i < pcm.length; i++) { if (Math.abs(pcm[i]) < level * 0.03) longest = Math.max(longest, ++still); else still = 0; }
  return longest / RATE;
}

/** Seconds for each character: outside this it is cut short or has something else in it. (A short line has its edges on top.) */
const PER_CHAR = [0.03, 0.14], EDGES = 0.9, MAX_PAUSE = 1.6;
/** Of a line, how much may be heard differently: by words, and by letters when it has up to SHORT of them. */
export const SHORT = 3, LIMIT = 0.25, WORD_LIMIT = 0.5;

/** How differently a line was heard: 0 = as it had to be said. (Loose words are compared letter by letter: "sea" / "see".) */
export function howFar(said, got) {
  const a = said.join(''), b = got.join('');
  return said.length <= SHORT ? letters(a, b) / Math.max(1, a.length) : align(said, got).errors / said.length;
}
/** Why a clip should be listened to again: an empty list when all is well. */
export function doubts({ said, got, chars, seconds, still = 0, sharp = false, limit = LIMIT, wordLimit = WORD_LIMIT }) {
  const why = [], far = howFar(said, got);
  if (far > (said.length <= SHORT ? wordLimit : limit)) why.push(`${Math.round(far * 100)}% heard differently`);
  if (seconds < chars * PER_CHAR[0] || seconds > chars * PER_CHAR[1] + EDGES) why.push(`${seconds.toFixed(1)} s for ${chars} characters`);
  if (still > MAX_PAUSE) why.push(`${still.toFixed(1)} s of silence`);
  if (sharp) why.push('cut in the middle of a sound');
  return why;
}
