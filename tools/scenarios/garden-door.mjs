// Mi jardín under a finger: walk to a tap, sit on the garden's things and get off, in and out through the
// 3D door, and the English word of a piece.
//   node tools/play.mjs --port <p> --scenario tools/scenarios/garden-door.mjs --out <dir> [--preset tablet] [--time 21]
import { roomHelpers } from './casita-lib.mjs';

export default async function (api) {
  const { page, shot, tap, s, wait, log } = api;
  const R = roomHelpers(api);
  const ok = (name, cond, detail = '') => { log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); if (!cond) R.fails.push(name); };
  const at = async place => ok(`now in the ${place}`, await R.waitPlace(place));

  await wait(600);
  await s(x => x.dev.newGame({ profiles: 2, names: ['Luna', 'Sol'], stages: ['peque', 'peque'] }));
  await R.clearCards();

  // the first garden, as every child finds it
  await s(x => x.ui.open('room', { place: 'garden' }));
  await at('garden');
  await R.clearCards();
  // a tap on the grass walks there; a tap on something to play on: up it goes, and down with another tap
  const me = () => s(x => x.world.debug.room().debugInfo().owner);
  const goal = await s(x => { const v = x.world.debug.room(); return v.screenOf(3.6, 0, 3.6); });
  await R.fingerTap(goal);
  // (software rendering runs in slow motion: wait for the arrival, not for a time)
  const until = async f => { for (let i = 0; i < 60; i++) { const o = await me(); if (f(o)) return o; await wait(200); } return me(); };
  const o = await until(q => Math.hypot(q.x - 3.6, q.z - 3.6) < 0.6);
  ok('walks to the tap', Math.hypot(o.x - 3.6, o.z - 3.6) < 0.6, JSON.stringify(o));
  const seat = (await R.pieces()).find(p => ['ga_swing', 'ga_trampoline', 'ga_bench'].some(k => p.item.startsWith(k)));
  await R.fingerTap(await R.pieceAt(seat.uid));
  ok('sits on ' + seat.item, (await until(q => q.sitting)).sitting);
  await wait(500);
  await shot('ride');
  await R.fingerTap(await R.pieceAt(seat.uid));
  ok('and gets off', !(await until(q => !q.sitting)).sitting);
  await R.fingerTap(await R.door());
  await at('house');
  await R.fingerTap(await R.door());
  await at('garden');
  // a piece tapped says its name in English
  const piece = (await R.pieces()).find(p => p.item.startsWith('ga_'));
  await R.fingerTap(await R.pieceAt(piece.uid));
  await wait(700);
  await shot('word');
  await tap('Salir');
  await R.waitIsland();
  R.report();
}
