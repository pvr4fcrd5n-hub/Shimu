#!/usr/bin/env node
/**
 * Puts lines together to be recorded in one go: long recordings are bought by the batch, not by the line.
 *
 *   node tools/voces/pack.mjs --lines <lines.json> --out <dir> [--group cuentos,cine] [--lang es|en]
 *        [--who narrator|<friend>] [--only farolito,film_gota] [--ids 1ab…,2cd…] [--skip lu_,ajustes] [--missing] [--natural] [--limit 15] [--max 4500]
 *
 *   --only, --skip  what the lines come from (the start of their `from`; ":calc:" = the sums made up by the game)
 *   --ids           only these lines (the ids of cut.mjs, for those to be made again)
 *   --missing       only what has no recording in public/voces yet
 *   --natural       for natural_voice.py: also how each English line is spelled for that voice, where it says a word wrong
 *   --limit         only the first so many lines
 *   --max           characters in a batch
 *
 * Writes batch-NN.txt (what is read: lines with a blank line between them, numbers and signs in words) and
 * batch-NN.json (which line is where, and which word of the line each word read stands for; cut.mjs needs
 * it). A batch has one voice, one language and one group; a story or a film stays whole if it fits. Numbers
 * go on after the batches that <dir> already has.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { VOICES_DIR, options } from './lib.mjs';
import { chunkText, sayLine } from '../../src/audio/say.ts';
import { englishFor } from '../../src/audio/spellEnglish.ts';

const { opt, usage } = options(import.meta.url);
const file = opt('lines'), out = opt('out');
if (!file || !out) usage();
const list = name => (typeof opt(name) === 'string' ? opt(name).split(',') : null);
const groups = list('group'), only = list('only'), ids = list('ids'), skip = list('skip'), who = opt('who'), lang = opt('lang');
const comes = (l, p) => l.from.startsWith(p) || (p.startsWith(':') && l.from.includes(p));
const max = +opt('max', 4500), limit = +opt('limit', 1e9);
const have = opt('missing') && existsSync(join(VOICES_DIR, 'index.json')) ? JSON.parse(readFileSync(join(VOICES_DIR, 'index.json'), 'utf8')).clips : {};

const lines = JSON.parse(readFileSync(file, 'utf8')).lines.filter(l =>
  (!groups || groups.includes(l.group)) && (!lang || l.lang === lang) && (!who || (l.who ?? 'narrator') === who)
  && (!only || only.some(p => comes(l, p))) && (!ids || ids.includes(l.id)) && !skip?.some(p => comes(l, p)) && !have[l.id]).slice(0, limit);
if (!lines.length) { console.error('no lines like that'); process.exit(1); }

mkdirSync(resolve(out), { recursive: true });
let n = Math.max(0, ...readdirSync(out).map(f => Number(f.match(/^batch-(\d+)\.json$/)?.[1] ?? 0)));
const spelled = (said, l) => { const v = opt('natural') && l.lang === 'en' ? chunkText(said).map(englishFor).join(' ') : said; return v === said ? {} : { voice: v }; };
const GAP = '\n\n';
let chars = 0, bytes = 0, made = 0;
for (const some of Map.groupBy(lines, l => `${l.who}|${l.lang}|${l.group}`).values()) {
  let batch = [], size = 0;
  const flush = () => {
    if (!batch.length) return;
    let at = 0;
    const placed = batch.map(({ l, said, from }) => { const start = at; at += said.length + GAP.length; return { id: l.id, from: l.from, text: l.text, said, ...spelled(said, l), words: from, start, end: start + said.length }; });
    const name = `batch-${String(++n).padStart(2, '0')}`, text = batch.map(b => b.said).join(GAP), { who: w, lang: g, group } = batch[0].l;
    writeFileSync(join(out, `${name}.txt`), text + '\n');
    writeFileSync(join(out, `${name}.json`), JSON.stringify({ batch: name, who: w, lang: g, group, lines: placed }, null, 1));
    console.log(`${name}  ${w ?? 'narrator'}  ${g}  ${group.padEnd(9)} ${String(batch.length).padStart(4)} lines ${String(text.length).padStart(6)} characters`);
    chars += text.length; bytes += Buffer.byteLength(text); made++; batch = []; size = 0;
  };
  // (the lines of one story, or of one film, go together)
  const whole = group => group === 'cuentos' || group === 'cine';
  const parts = whole(some[0].group) ? [...Map.groupBy(some, l => l.from.split(':')[0]).values()] : some.map(l => [l]);
  for (const part of parts) {
    const read = part.map(l => ({ l, ...sayLine(l.text, l.lang) }));
    const length = read.reduce((n, r) => n + r.said.length + GAP.length, 0);
    if (size && size + length > max) flush();
    for (const r of read) {
      if (size && size + GAP.length + r.said.length > max) flush();
      if (r.said.length > max) console.log(`  (longer than a batch: ${r.l.from}, ${r.said.length} characters)`);
      size += (batch.length ? GAP.length : 0) + r.said.length;
      batch.push(r);
    }
  }
  flush();
}
console.log(`${made} batches, ${lines.length} lines, ${chars} characters (${bytes} bytes), about ${Math.round(chars / 14 / 60)} min → ${out}`);
