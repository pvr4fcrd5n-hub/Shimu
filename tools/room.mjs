#!/usr/bin/env node
/**
 * Room look-dev: shows the inside of a casita ('room' mode) in the running dev server, without the
 * game UI, and saves a picture. Built on the real app page and the debug API
 * (`__shimu.world.setRoom(scene)` + `setMode('room')`). Furniture modellers: use it to see your
 * pieces in a room.
 *
 *   node tools/room.mjs --port 5173 --out room.png
 *     [--preset phone|tablet]          screen (default phone 390x844)
 *     [--time 11]                      hour (11 day, 18 sunset, 21.5 night)
 *     [--size 8|10|12]                 cells per side (default 8)
 *     [--room starter|full|empty|<file.json>]
 *                                      starter = the five starter pieces (the catalog's starterRoom if
 *                                      it exists); full = a generous varied room; a JSON file holds
 *                                      { "pieces": [[shape, [colours], x, z, rot, wall?], ...],
 *                                        "wall": [pattern, [colours]], "floor": [pattern, [colours]] }
 *                                      (shape = a FURNITURE_MODELS id or a furniture item id; pieces that
 *                                      do not fit where asked go to the nearest free spot)
 *     [--wall stars:#FFF0E0,#FFD8E4]   wallpaper pattern and colours (overrides the room's)
 *     [--floor tiles:#F6E2C6,#E8C9A2]  floor pattern and colours
 *     [--edit]                         decorating mode (grid, the owner steps aside)
 *     [--select 3]                     select the 4th piece (edit mode)
 *     [--drag 3:5,2 | 3:w1,4]          hold a finger mid-drag: piece 3 over cell (5,2) / wall 1 cell 4
 *     [--guest]                        a visit: the guest stands by the door, both wave
 *     [--standins]                     plain stand-ins for shapes nobody has modelled yet
 *     [--quality low|medium|high] [--stats]   prints draw calls, triangles, frame times
 *     [--dpr 1] [--wait 600]
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? (argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[i + 1]) : d; };
if (argv.includes('--help') || argv.includes('-h')) { console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0]); process.exit(0); }

const W = '#FFF6E4';
/** The five starter pieces. */
const STARTER = {
  starter: true,
  pieces: [
    ['fu_bed', ['#E3B68A', '#FF9CC0', W], 0, 0, 0],
    ['fu_rug_round', ['#B6ECC4', '#FFF6E4'], 2, 3, 0],
    ['fu_table', ['#E9C08F', '#FFE9B8'], 3, 4, 0],
    ['fu_lamp_floor', ['#9A6B4F', '#FFE27A'], 2, 0, 0],
    ['fu_plant', ['#FF9E8A', '#7FD494'], 4, 4, 0],
  ],
};
/** A generous room (laid out for 10 cells; smaller rooms move what does not fit). */
const FULL = {
  wall: ['stars', ['#FFF1E2', '#FFD6E2', '#FFE7A6']],
  floor: ['planks', ['#F3CF9F', '#D7A774', '#EBC08A']],
  pieces: [
    ['fu_bed', ['#E3B68A', '#C9B4F4', W], 0, 0, 0],
    ['fu_nightstand', ['#E3B68A', '#FFC9A3'], 2, 0, 0],
    ['fu_lamp_table', ['#FFE9B8', '#FFB8D2'], 2, 0, 0],
    ['fu_desk', ['#F2D2A8', '#B6ECC4', '#FF9CC0'], 4, 0, 0],
    ['fu_chair', ['#F2D2A8', '#FF9CC0'], 5, 2, 2],
    ['fu_globe', ['#8FD3F4', '#7FD494', '#F7B94C'], 4, 0, 0],
    ['fu_books', ['#FF9E8A', '#8FD3F4', '#FFE27A'], 6, 1, 0],
    ['fu_star_jar', ['#DFF4FB', '#FFE27A'], 6, 0, 0],
    ['fu_bookshelf', ['#E9C08F', '#FF9CC0', '#8FD3F4'], 7, 0, 0],
    ['fu_plant_big', ['#FFC9A3', '#7FD494'], 9, 0, 0],
    ['fu_fiesta_tree', ['#6FCF8E', '#FF9CC0', '#FFE27A'], 0, 3, 1],
    ['fu_dresser', ['#FFD6E2', '#FFF6E4', '#F7B94C'], 0, 5, 1],
    ['fu_vase', ['#8FD3F4', '#FF9CC0', '#FFE27A'], 0, 5, 0],
    ['fu_fishbowl', ['#BDEBFA', '#FF9E8A', '#C9B4F4'], 0, 6, 0],
    ['fu_rug_rect', ['#FFE9B8', '#FFC9A3'], 3, 4, 0],
    ['fu_table_round', ['#E3B68A', '#FFF6E4'], 4, 5, 0],
    ['fu_tea_set', ['#FFFFFF', '#FF9CC0'], 4, 5, 0],
    ['fu_cushion', ['#C9B4F4', '#FFF6E4'], 6, 5, 0],
    ['fu_cushion', ['#B6ECC4', '#FFF6E4'], 3, 6, 0],
    ['fu_armchair', ['#A8DDF5', '#FFF6E4', '#9A6B4F'], 8, 3, 3],
    ['fu_rug_round', ['#C9B4F4', '#FFF6E4'], 6, 7, 0],
    ['fu_beanbag', ['#FFC9A3'], 7, 7, 0],
    ['fu_doormat', ['#F7B94C', '#FF9CC0'], 0, 7, 1],
    ['fu_toy_chest', ['#8FD3F4', '#FFE27A', '#F7B94C'], 8, 9, 0],
    ['fu_teddy', ['#E3B68A', '#FFE9D2', '#FF9CC0'], 2, 7, 0],
    ['fu_ball', ['#FF9E8A', '#FFF6E4'], 5, 8, 0],
    ['fu_blocks', ['#FF9CC0', '#8FD3F4', '#FFE27A'], 6, 4, 0],
    ['fu_poster_rainbow', ['#E8F6FF', '#FFFFFF', '#F2D2A8'], 0, 0, 0, 0],
    ['fu_clock', ['#FF9CC0', '#FFF6E4', '#4A3B5C'], 2, 0, 0, 0],
    ['fu_lights', ['#7FD494', '#FFE27A', '#FF9CC0'], 6, 0, 0, 0],
    ['fu_shelf_wall', ['#E3B68A', '#7FD494', '#FF9E8A'], 1, 0, 0, 1],
    ['fu_frame', ['#F7B94C', '#A8DDF5', '#7FD494'], 3, 0, 0, 1],
    ['fu_plant_hang', ['#FFC9A3', '#7FD494'], 4, 0, 0, 1],
    ['fu_mirror', ['#FFD6E2', '#DDF2FA'], 5, 0, 0, 1],
    ['fu_mobile', ['#FFFFFF', '#FFE27A'], 9, 0, 0, 1],
  ],
};

const roomArg = arg('room', 'starter');
let room = roomArg === 'full' ? FULL : roomArg === 'empty' ? { pieces: [] } : roomArg === 'starter' ? STARTER : JSON.parse(readFileSync(roomArg, 'utf8'));
room = { ...room };
const style = v => { const [p, c] = String(v).split(':'); return [p, c ? c.split(',') : []]; };
if (arg('wall')) room.wall = style(arg('wall'));
if (arg('floor')) room.floor = style(arg('floor'));

const cfg = {
  room, size: +arg('size', 8), time: +arg('time', 11), edit: !!arg('edit'), guest: !!arg('guest'), standins: !!arg('standins'),
  select: arg('select') !== undefined ? +arg('select') : null, drag: arg('drag') || null, quality: arg('quality') || null,
  stats: !!arg('stats'), noui: true,
};
const port = arg('port', '5173');
const out = arg('out', join(tmpdir(), 'room.png'));
const script = join(mkdtempSync(join(tmpdir(), 'room-')), 'eval.js');
writeFileSync(script, `window.__roomCfg = ${JSON.stringify(cfg)};\n` + readFileSync(join(here, 'dev/room-common.js'), 'utf8'));
const params = new URLSearchParams({ fresh: '1', debug: '1', nosound: '1', noui: '1', time: String(cfg.time) });
const r = spawnSync('node', [join(here, 'shot.mjs'), '--url', `http://127.0.0.1:${port}/?${params}`, '--out', out, '--preset', arg('preset', 'phone'), '--dpr', arg('dpr', '1'), '--wait', arg('wait', '600'), '--eval-file', script, '--timeout', '120000'], { encoding: 'utf8' });
const line = (r.stdout + r.stderr).split('\n').find(l => l.startsWith('[eval] '));
if (!line) { console.error(r.stdout + r.stderr); process.exit(1); }
console.log(JSON.stringify(JSON.parse(line.slice(7)), null, 1), '\nsaved', out);
