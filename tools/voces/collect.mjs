#!/usr/bin/env node
/**
 * Lists every line the game can say, for recording (docs/VOICES.md).
 *
 *   node tools/voces/collect.mjs --out <dir>/lines.json
 *
 * Writes `{ lines: [{ id, lang, who, group, from, text }], named: [{ group, from, text, reason, plain? }] }`
 * and prints how much there is of each group. `named` are the lines with a family or player name: they are
 * never recorded (this repository is public and names differ in every family); `plain` is what is
 * recorded in their place, when the line can be said without the name. The list itself is made by
 * tools/voces/lines.ts with the game's own functions.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { options } from './lib.mjs';

const { opt, usage } = options(import.meta.url);
const out = opt('out');
if (!out) usage();
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

// (only to read the game's TypeScript: no port is opened)
const vite = await createServer({
  root, configFile: false, logLevel: 'error', appType: 'custom', cacheDir: resolve(root, 'node_modules/.vite-voces-tools'),
  server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] },
});
let got;
try {
  const { collectLines } = await vite.ssrLoadModule('/tools/voces/lines.ts');
  const dir = resolve(root, 'public/content'), index = JSON.parse(readFileSync(`${dir}/index.json`, 'utf8'));
  got = collectLines(index.packs.map(p => JSON.parse(readFileSync(`${dir}/${p.file}`, 'utf8'))));
} finally { await vite.close(); }

mkdirSync(dirname(resolve(out)), { recursive: true });
writeFileSync(out, JSON.stringify(got, null, 1));
const row = (name, list) => console.log(`  ${name.padEnd(26)} ${String(list.length).padStart(5)} lines ${String(list.reduce((a, l) => a + l.text.length, 0)).padStart(7)} characters`);
const by = f => [...Map.groupBy(got.lines, f)];
for (const [g, list] of by(l => l.group)) row(g, list);
row('  (cuentos without lu_*)', got.lines.filter(l => l.group === 'cuentos' && !l.from.startsWith('lu_')));
row('  (lecciones without calc)', got.lines.filter(l => l.group === 'lecciones' && !l.from.includes(':calc:')));
row('all', got.lines);
row('never recorded (a name)', got.named);
for (const [r, list] of Map.groupBy(got.named, n => n.reason.replace(/ \(.*/, ''))) console.log(`    ${list.length} × ${r}`);
console.log(`→ ${out}`);
