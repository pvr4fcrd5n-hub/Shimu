#!/usr/bin/env node
/**
 * Island layout helper: looks at an island in the running dev server.
 *
 *   node tools/island.mjs map  --island coral [--port 5173]            text map of ground kinds
 *   node tools/island.mjs over --island coral --out over.png           bird's-eye picture + budget
 *   node tools/island.mjs walk --island coral --at 3,-4 --out a.png    the game view at a point
 *        [--preset phone|tablet] [--time 11] [--ui]                    (--ui keeps the HUD)
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const [mode, ...rest] = process.argv.slice(2);
const arg = (k, d) => { const i = rest.indexOf('--' + k); return i >= 0 ? (rest[i + 1]?.startsWith('--') || rest[i + 1] === undefined ? '1' : rest[i + 1]) : d; };
if (!['map', 'over', 'walk'].includes(mode)) { console.error(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0]); process.exit(1); }

const island = arg('island', 'shimu'), port = arg('port', '5173'), time = arg('time', '11');
const out = arg('out', join(tmpdir(), `island-${mode}.png`));
const script = join(mkdtempSync(join(tmpdir(), 'island-')), 'eval.js');
writeFileSync(script, readFileSync(join(here, 'dev/island-common.js'), 'utf8') + '\n' + readFileSync(join(here, `dev/island-${mode}.js`), 'utf8'));
const params = new URLSearchParams({ fresh: '1', debug: '1', nosound: '1', time, island });
if (arg('at')) params.set('at', arg('at'));
if (!arg('ui') || mode !== 'walk') params.set('noui', '1');
const preset = arg('preset', mode === 'walk' ? 'phone' : 'tablet');
const r = spawnSync('node', [join(here, 'shot.mjs'), '--url', `http://127.0.0.1:${port}/?${params}`, '--out', out, '--preset', preset, '--dpr', arg('dpr', '1'), '--wait', '300', '--eval-file', script], { encoding: 'utf8' });
const line = (r.stdout + r.stderr).split('\n').find(l => l.startsWith('[eval] '));
if (!line) { console.error(r.stdout + r.stderr); process.exit(1); }
const data = JSON.parse(line.slice(7));
if (mode === 'map') console.log(data.map);
else console.log(JSON.stringify(data, null, 1), '\nsaved', out);
