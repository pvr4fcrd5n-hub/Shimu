#!/usr/bin/env node
/**
 * Cuts the recording of a batch into its lines and puts them in the game.
 *
 *   node tools/voces/cut.mjs <dir>/batch-01.json [<dir>/batch-02.json …] [--python <python>] [--out public/voces]
 *
 * Next to batch-NN.json there must be batch-NN.mp3 or batch-NN.wav, and there may be batch-NN.words.json
 * with the time of every word, in seconds: [{"w":"Había","s":0.31,"e":0.62}, …]. Without it the words are
 * found by the local recogniser (recognise.py; --python or VOCES_PYTHON says which python has it).
 *
 * Each line is cut in the middle of the pause round it (found by the words; where those are in doubt, by the
 * length of the lines and of the pauses alone, which is how a voice that mixes two languages is cut), trimmed, made as loud as the rest and
 * written as `<id>.<hash>.mp3` (mono, 24 kHz, 48 kbps) with the start of every word inside; index.json is
 * brought up to date. Cutting a batch again replaces only its own lines. What was heard is compared with what
 * had to be said, and the lines that are in doubt go to batch-NN.doubts.json, for check.mjs.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { HERE, RATE, VOICES_DIR, align, asSaid, bareWords, db, decode, doubts, edgesByPauses, encode, howFar, longestPause, options, peakOf, plainWords, run, speechLevel, wordsOf } from './lib.mjs';

/** Kept before the first sound and after the last one, and how soft the edges are (seconds). */
const LEAD = 0.06, TAIL = 0.18, FADE_IN = 0.008, FADE_OUT = 0.05;
/** How loud the speech ends up, and the highest peak (dBFS). */
const LEVEL = -20, PEAK = -1.5;
/** So far under the speech it is silence (dB); in a room with some noise, a little over that noise, but never so near the speech. */
const QUIET = 38, OVER_NOISE = 6, NEAREST = 22;
/** A line of up to this many words is levelled on its own; the longer ones share the gain of their batch. */
const SHORT = 3;

const { opt, rest, usage } = options(import.meta.url);
if (!rest.length) usage();
const python = opt('python', process.env.VOCES_PYTHON ?? 'python3'), out = resolve(opt('out', VOICES_DIR));

/** Loudness of 10 ms pieces, in dB. */
const FRAME = RATE / 100;
function curve(pcm) {
  const c = new Float32Array(Math.floor(pcm.length / FRAME));
  for (let i = 0; i < c.length; i++) { let s = 0; for (let k = i * FRAME; k < (i + 1) * FRAME; k++) s += pcm[k] * pcm[k]; c[i] = db(Math.sqrt(s / FRAME)); }
  return c;
}
/** The silences between two frames, of 40 ms or more. */
function silences(c, from, to, floor) {
  const out = [];
  for (let i = Math.max(0, Math.floor(from)), end = Math.min(c.length - 1, Math.ceil(to)), open = -1; i <= end + 1; i++) {
    const quiet = i <= end && c[i] < floor;
    if (quiet && open < 0) open = i;
    if (!quiet && open >= 0) { if (i - open >= 4) out.push([open, i]); open = -1; }
  }
  return out;
}
/** The middle of the longest silence between two frames; without one, the quietest of them. */
function quietest(c, from, to, floor) {
  from = Math.max(0, Math.floor(from)); to = Math.min(c.length - 1, Math.max(from, Math.ceil(to)));
  const best = silences(c, from, to, floor).reduce((a, b) => (!a || b[1] - b[0] > a[1] - a[0] ? b : a), null);
  if (best) return (best[0] + best[1]) / 2;
  let low = from;
  for (let i = from; i <= to; i++) if (c[i] < c[low]) low = i;
  return low;
}

function cut(path) {
  const base = path.replace(/\.json$/, ''), batch = JSON.parse(readFileSync(path, 'utf8'));
  const sound = ['.wav', '.mp3'].map(e => base + e).find(existsSync);
  if (!sound) throw new Error(`there is no ${base}.mp3 or .wav`);
  const words = existsSync(`${base}.words.json`) ? JSON.parse(readFileSync(`${base}.words.json`, 'utf8'))
    : JSON.parse(run(python, [join(HERE, 'recognise.py')], JSON.stringify({ lang: batch.lang, files: [sound] }))).words;
  const pcm = decode(sound), c = curve(pcm), level = speechLevel(pcm), noise = Float32Array.from(c).sort()[Math.floor(c.length * 0.05)];
  const floor = Math.min(db(level) - NEAREST, Math.max(db(level) - QUIET, noise + OVER_NOISE));

  // what was heard, word by word (one entry may be several: "2,000" or "ma-ri-po-sa")
  let heard = [];
  const joined = [];
  for (const x of words) { const p = joined.at(-1); if (p && /\d$/.test(p.w) && /^[.,]\d{3}/.test(x.w)) joined[joined.length - 1] = { w: p.w + x.w, s: p.s, e: x.e }; else joined.push(x); }
  for (const x of joined) { const p = plainWords(x.w, batch.lang); p.forEach((w, i) => heard.push({ w, s: x.s + ((x.e - x.s) * i) / p.length, e: x.s + ((x.e - x.s) * (i + 1)) / p.length })); }
  // what was read: the line as it is said (src/audio/say.ts), with its numbers in words
  const want = batch.lines.flatMap((l, line) => bareWords(l.said ?? l.text).map(w => ({ w, line })));
  heard = asSaid(want.map(x => x.w), heard);
  const { at } = align(want.map(x => x.w), heard.map(x => x.w));
  // a word that was not heard is somewhere between its neighbours
  const time = at.map(j => (j < 0 ? null : { s: heard[j].s, e: heard[j].e }));
  for (let i = 0; i < time.length; i++) if (!time[i]) {
    let j = i; while (j < time.length && !time[j]) j++;
    const a = i ? time[i - 1].e : 0, b = j < time.length ? time[j].s : pcm.length / RATE, n = j - i;
    for (let k = 0; k < n; k++) time[i + k] = { s: a + ((b - a) * k) / n, e: a + ((b - a) * (k + 1)) / n };
    i = j - 1;
  }

  // where each line ends: the longest silence between the last word heard of one line and the first of the
  // next. When whole lines in between were not heard, as many of the longest silences as edges are missing.
  const first = [], last = [], heardFirst = [], heardLast = [];
  want.forEach((x, i) => { first[x.line] ??= i; last[x.line] = i; if (at[i] >= 0) { heardFirst[x.line] ??= i; heardLast[x.line] = i; } });
  const mid = t => ((t.s + t.e) / 2) * 100, edges = [0], n = batch.lines.length;
  for (let i = 0; i < n - 1;) {
    let j = i + 1;
    while (j < n && heardFirst[j] === undefined) j++;
    const from = heardLast[i] === undefined ? 0 : mid(time[heardLast[i]]), to = j < n ? mid(time[heardFirst[j]]) : c.length - 1;
    const need = Math.min(j, n - 1) - i;
    if (need === 1 && j < n) edges.push(quietest(c, from, to, floor));
    else {
      const some = silences(c, from, to, floor).sort((a, b) => (b[1] - b[0]) - (a[1] - a[0])).slice(0, need).map(([a, b]) => (a + b) / 2).sort((a, b) => a - b);
      for (let k = 0; k < need; k++) edges.push(some[k] ?? Math.min(to, (some.at(-1) ?? from) + k + 1));
    }
    i = Math.min(j, n - 1);
  }
  edges.push(c.length);

  // The same edges found without the words. Where the two do not agree, the way that leaves fewer lines in doubt.
  const heardIn = (i, e) => heard.filter(h => mid(h) > e[i] && mid(h) <= e[i + 1]).map(h => h.w), saidIn = i => want.slice(first[i], last[i] + 1).map(x => x.w);
  const charsOf = l => [...(l.said ?? l.text)].length, pauses = silences(c, 0, c.length - 1, floor), inside = pauses.filter(([a, b]) => a > 0 && b < c.length);
  const from = pauses[0]?.[0] === 0 ? pauses[0][1] : 0, to = pauses.at(-1)?.[1] >= c.length ? pauses.at(-1)[0] : c.length;
  const alt = edgesByPauses(batch.lines.map(charsOf), inside, from, to)?.map(p => (inside[p][0] + inside[p][1]) / 2);
  let moved = 0;
  if (alt) {
    alt.unshift(0); alt.push(c.length);
    const odd = (e, i) => {
      const got = heardIn(i, e), said = saidIn(i), seconds = (Math.min(e[i + 1], to) - Math.max(e[i], from)) / 100;
      return doubts({ said, got, chars: charsOf(batch.lines[i]), seconds, sharp: [e[i], e[i + 1]].some(x => x > 0 && x < c.length && c[Math.floor(x)] > floor) }).length + howFar(said, got) / 10;
    };
    for (let k = 1; k < n; k++) {
      let end = k;
      while (end < n && Math.abs(edges[end] - alt[end]) >= 15) end++;
      if (end === k) continue;
      const sum = e => { let t = 0; for (let i = k - 1; i < end; i++) t += odd(e, i); return t; };
      const mixed = edges.map((x, i) => (i >= k && i < end ? alt[i] : x));
      if (sum(mixed) < sum(edges) - 0.01) for (let i = k; i < end; i++) { edges[i] = alt[i]; moved++; }
      k = end;
    }
  }

  const roof = 10 ** (PEAK / 20), gainOf = (lv, pk) => Math.min(10 ** (LEVEL / 20) / Math.max(1e-6, lv), roof / Math.max(1e-6, pk));
  const shared = gainOf(level, peakOf(pcm)), done = [];
  batch.lines.forEach((l, i) => {
    let a = Math.ceil(edges[i]), b = Math.floor(edges[i + 1]);
    while (a < b && c[a] < floor) a++;
    while (b > a && c[b - 1] < floor) b--;
    const start = Math.max(0, edges[i] * FRAME, a * FRAME - LEAD * RATE) | 0, end = Math.min(pcm.length, edges[i + 1] * FRAME, b * FRAME + TAIL * RATE) | 0;
    const clip = pcm.slice(start, end);
    const n = last[i] - first[i] + 1, gain = n <= SHORT ? gainOf(speechLevel(clip), peakOf(clip)) : shared;
    const fi = FADE_IN * RATE, fo = Math.min(FADE_OUT * RATE, clip.length / 2);
    for (let k = 0; k < clip.length; k++) clip[k] *= gain * Math.min(1, k / fi, (clip.length - 1 - k) / fo);
    // each word of the line starts where the first word that stands for it is said ("49": "cuarenta y nueve")
    const saidAt = time.slice(first[i], last[i] + 1).map(t => Math.max(0, t.s - start / RATE)), of = l.words ?? saidAt.map((_, k) => k);
    const starts = [];
    for (let k = 0, at = 0; k < wordsOf(l.text).length; k++) { const j = of.indexOf(k); if (j >= 0) at = saidAt[j]; starts.push(at); }
    // what was heard between its two edges, against what had to be said
    const got = heardIn(i, edges), said = saidIn(i);
    const why = doubts({ said, got, chars: [...(l.said ?? l.text)].length, seconds: clip.length / RATE, still: longestPause(clip), sharp: [edges[i], edges[i + 1]].some(e => e > 0 && e < c.length && c[Math.floor(e)] >= floor) });
    done.push({ l, mp3: clip.length > RATE / 20 ? encode(clip, starts) : null, seconds: clip.length / RATE, why, got: got.join(' ') });
  });
  return { batch, done, moved };
}

mkdirSync(out, { recursive: true });
const indexFile = join(out, 'index.json');
let doubtful = 0;
for (const path of rest) {
  const { batch, done, moved } = cut(resolve(path));
  const index = existsSync(indexFile) ? JSON.parse(readFileSync(indexFile, 'utf8')) : { v: 1, clips: {} }, files = readdirSync(out);
  let bytes = 0, seconds = 0;
  for (const { l, mp3, seconds: s } of done) {
    const tag = mp3 && createHash('sha256').update(mp3).digest('hex').slice(0, 8);
    for (const f of files) if (f.startsWith(`${l.id}.`) && f !== `${l.id}.${tag}.mp3`) unlinkSync(join(out, f));
    delete index.clips[l.id];
    if (!mp3) continue;
    writeFileSync(join(out, `${l.id}.${tag}.mp3`), mp3);
    index.clips[l.id] = [tag, mp3.length];
    bytes += mp3.length; seconds += s;
  }
  index.clips = Object.fromEntries(Object.entries(index.clips).sort(([a], [b]) => (a < b ? -1 : 1)));
  writeFileSync(indexFile, JSON.stringify(index) + '\n');
  // the lines to listen to again (check.mjs --lines <this file>)
  const again = done.filter(d => d.why.length);
  writeFileSync(path.replace(/\.json$/, '.doubts.json'), JSON.stringify({ lang: batch.lang, lines: again.map(({ l, why, got }) => ({ id: l.id, from: l.from, who: batch.who, group: batch.group, lang: batch.lang, text: l.text, why, got })) }, null, 1));
  doubtful += again.length;
  console.log(`${batch.batch}: ${done.length} clips, ${seconds.toFixed(0)} s, ${(bytes / 1e6).toFixed(2)} MB${moved ? `, ${moved} edges by the pauses` : ''}${again.length ? `, ${again.length} to listen to again` : ''}`);
}
if (doubtful) console.log(`${doubtful} in all to listen to again: node tools/voces/check.mjs --lines <batch-NN.doubts.json>`);
