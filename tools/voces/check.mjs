#!/usr/bin/env node
/**
 * Listens to every recording and compares it with its line.
 *
 *   node tools/voces/check.mjs --lines <lines.json | batch-NN.json> [--dir public/voces] [--python <python>]
 *        [--limit 0.25] [--word-limit 0.5] [--quick]
 *
 *   --limit       how much of a line may be heard differently (word error rate)
 *   --word-limit  the same for a line of one to three words, letter by letter
 *   --quick       only what needs no recogniser: the files, their length, loudness and silences
 *
 * Prints the suspicious ones with the reason and what was heard, and the recordings that no line asks for
 * any more. Exit code 1 when there is any suspicious one: listen to it, and record it again or leave it out.
 */
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { sayLine } from '../../src/audio/say.ts';
import { HERE, RATE, VOICES_DIR, align, db, decode, letters, options, peakOf, plainWords, run, speechLevel, wordsOf } from './lib.mjs';

const { opt, usage } = options(import.meta.url);
const file = opt('lines');
if (!file) usage();
const dir = resolve(opt('dir', VOICES_DIR)), python = opt('python', process.env.VOCES_PYTHON ?? 'python3');
const LIMIT = +opt('limit', 0.25), WORD_LIMIT = +opt('word-limit', 0.5);
/** Seconds for each character: outside this it is cut short or has something else in it. (A short line has its edges on top.) */
const PER_CHAR = [0.03, 0.14], EDGES = 0.9, MAX_PAUSE = 1.6, SHORT = 3;

const list = JSON.parse(readFileSync(file, 'utf8')), byId = new Map(list.lines.map(l => [l.id, { lang: list.lang, ...l, said: sayLine(l.text, l.lang ?? list.lang).said }]));
const clips = JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')).clips, files = new Set(readdirSync(dir).filter(f => f.endsWith('.mp3')));
const bad = new Map(), orphans = [], todo = [];
const say = (l, why, heard) => bad.set(l.id, { l, why: [bad.get(l.id)?.why, why].filter(Boolean).join(', '), heard });

for (const [id, [tag, bytes]] of Object.entries(clips)) {
  const l = byId.get(id), name = `${id}.${tag}.mp3`;
  if (!files.delete(name)) { say(l ?? { id, from: '?', text: '?' }, `the file ${name} is not there`); continue; }
  if (!l) { orphans.push(name); continue; }
  const path = join(dir, name), pcm = decode(path), s = pcm.length / RATE, why = [];
  if (readFileSync(path).length !== bytes) why.push('its size is not the one in the list');
  const n = [...l.said].length;
  if (s < n * PER_CHAR[0] || s > n * PER_CHAR[1] + EDGES) why.push(`${s.toFixed(1)} s for ${n} characters`);
  if (peakOf(pcm) >= 0.999) why.push('clipped');
  const level = speechLevel(pcm);
  if (db(level) < -34) why.push(`too quiet (${db(level).toFixed(0)} dB)`);
  let still = 0, longest = 0;
  for (let i = 0; i < pcm.length; i++) { if (Math.abs(pcm[i]) < level * 0.03) longest = Math.max(longest, ++still); else still = 0; }
  if (longest / RATE > MAX_PAUSE) why.push(`${(longest / RATE).toFixed(1)} s of silence`);
  if (why.length) say(l, why.join(', '));
  todo.push({ l, path, short: wordsOf(l.said).length <= SHORT, pcm: wordsOf(l.said).length <= SHORT ? pcm : null });
}
for (const f of files) orphans.push(f);

/** What is heard in each file: `[{ text, words }]`. */
const listen = (lang, files) => (files.length ? run(python, [join(HERE, 'recognise.py')], JSON.stringify({ lang, files })).toString().trim().split('\n').map(x => JSON.parse(x)) : []);

/** Loose words are listened to in a row, with a rest between them: one alone is too little to go by. */
const ROW = 40, REST = 0.6;
function listenShort(lang, some, tmp) {
  const rows = [];
  for (let i = 0; i < some.length; i += ROW) {
    const row = some.slice(i, i + ROW), sound = new Float32Array(row.reduce((n, t) => n + t.pcm.length + REST * RATE, REST * RATE));
    let at = REST * RATE;
    for (const t of row) { sound.set(t.pcm, at); at += t.pcm.length + REST * RATE; }
    const file = join(tmp, `row-${lang}-${i}.wav`);
    writeFileSync(file, run('ffmpeg', ['-v', 'error', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', '-', '-f', 'wav', '-'], Buffer.from(sound.buffer)));
    rows.push({ file, row });
  }
  return listen(lang, rows.map(r => r.file)).flatMap(({ text }, i) => {
    const got = plainWords(text, lang), { at } = align(rows[i].row.flatMap(t => plainWords(t.l.said, lang)), got);
    let k = 0;
    return rows[i].row.map(t => plainWords(t.l.said, lang).map(() => got[at[k++]] ?? '').join(' ').trim());
  });
}
let words = 0, wrong = 0;
if (!opt('quick')) {
  const tmp = mkdtempSync(join(tmpdir(), 'voces-'));
  for (const [lang, some] of Map.groupBy(todo, t => t.l.lang)) {
    const short = some.filter(t => t.short), long = some.filter(t => !t.short);
    const heard = [...listenShort(lang, short, tmp), ...listen(lang, long.map(t => t.path)).map(h => h.text)];
    [...short, ...long].forEach(({ l, short: few }, i) => {
      const want = plainWords(l.said, lang), got = plainWords(heard[i], lang), errors = align(want, got).errors, a = want.join(''), b = got.join('');
      const rate = few ? letters(a, b) / Math.max(1, a.length) : errors / want.length;
      words += want.length; wrong += Math.min(want.length, errors);
      if (rate > (few ? WORD_LIMIT : LIMIT)) say(l, `${Math.round(rate * 100)}% heard differently`, heard[i]);
    });
  }
  rmSync(tmp, { recursive: true });
}

for (const { l, why, heard } of bad.values()) console.log(`? ${l.from}  ${l.id}  ${why}\n    line:  ${l.text.replace(/\s+/g, ' ')}${heard === undefined ? '' : `\n    heard: ${heard}`}`);
if (orphans.length) console.log(`${orphans.length} recordings that no line asks for: ${orphans.slice(0, 6).join(', ')}${orphans.length > 6 ? '…' : ''}`);
console.log(`${todo.length} recordings, ${bad.size} suspicious${words ? `, ${((wrong / words) * 100).toFixed(1)}% of ${words} words heard differently` : ''}`);
process.exit(bad.size ? 1 : 0);
